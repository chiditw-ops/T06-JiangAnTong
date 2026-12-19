"""Jiang'an local services. Launch with python server.py. See README for deployment."""
import argparse,hashlib,hmac,importlib,ipaddress,json,os,re,secrets,socket,sqlite3,sys,threading,time,unicodedata,webbrowser
from pathlib import Path
from contextlib import contextmanager
from urllib.parse import urlsplit
from fastapi import FastAPI,Request
from fastapi.responses import JSONResponse,FileResponse,RedirectResponse
from starlette.concurrency import run_in_threadpool
import uvicorn
from engine import Provider,allow
from portal import home
import operations
import local_speech
ROOT=Path(__file__).resolve().parent
PUBLIC=ROOT/'public'
DATA=Path(os.getenv('T06_DATA_DIR') or (Path.home()/'AppData/Local'/'JiangAnTong' if os.name=='nt' else Path.home()/'.local/share/jiangantong'))
DATA.mkdir(mode=0o700,parents=True,exist_ok=True)
DB=DATA/'jiang.db'
APPS={str(n):importlib.import_module('features.app'+str(n)) for n in range(30,35)}
PORT=int(os.getenv('T06_PORT','18766'))
LOCAL=f'http://127.0.0.1:{PORT}'
PUBLIC_URL=os.getenv('T06_PUBLIC_URL','').rstrip('/')
if PUBLIC_URL and (not re.fullmatch(r'https://[\w.-]+(?::\d+)?',PUBLIC_URL)):raise ValueError('T06_PUBLIC_URL must be the HTTPS origin')
EXTRA=[];LOCALTOKEN='';TOKEN_LOCK=threading.Lock()
CNAME='jat_'+str(PORT)
PROVIDER=None
@contextmanager
def connect():
    db=sqlite3.connect(DB,timeout=10)
    db.execute('PRAGMA foreign_keys=ON')
    db.row_factory=sqlite3.Row
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:db.close()
def authhash(p,salt=None):
    salt=salt or secrets.token_hex(16)
    return salt+'$'+hashlib.pbkdf2_hmac('sha256',p.encode(),bytes.fromhex(salt),600000).hex()
def newpass(p):
    if not isinstance(p,str) or len(p.strip())<10 or len(p)>120:raise ValueError('密码需为 10 至 120 位，不能只用空格。')
    return authhash(p)
def checkhash(p,digest):
    return hmac.compare_digest(authhash(p,digest.split('$')[0]),digest)
def init():
    global PROVIDER
    PROVIDER=Provider()
    with connect() as db:
        db.execute('PRAGMA journal_mode=WAL')
        db.executescript("""
        CREATE TABLE IF NOT EXISTS principals (uid TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL, password TEXT NOT NULL, role TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS sessions (signature TEXT PRIMARY KEY, uid TEXT NOT NULL, expires INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS sessions_exp ON sessions(expires);
        CREATE TABLE IF NOT EXISTS bookmarks (owner TEXT PRIMARY KEY, pins TEXT NOT NULL);
        """)
        if not db.execute("SELECT 1 FROM principals WHERE name='admin'").fetchone():
            password=os.environ.get('T06_ADMIN_PASSWORD')
            if PUBLIC_URL and not password:raise RuntimeError('Set T06_ADMIN_PASSWORD at first startup')
            db.execute('INSERT INTO principals VALUES(?,?,?,?)',(secrets.token_hex(16),'admin',newpass(password) if password else '', 'admin'))
        db.execute('DELETE FROM sessions WHERE expires<?',(int(time.time()),))
        db.commit()
        for feature in APPS.values():feature.init(db)
        operations.init(db)
def sig(s):return hashlib.sha256(s.encode()).hexdigest()
def lanips():
    result=[]
    try:
        with socket.socket(socket.AF_INET,socket.SOCK_DGRAM) as s:
            s.connect(('192.0.2.1',80));result.append(s.getsockname()[0])
    except OSError:pass
    try:result+=socket.gethostbyname_ex(socket.gethostname())[2]
    except OSError:pass
    return [f'http://{a}:{PORT}' for a in dict.fromkeys(result) if re.match(r'^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)',a)]
class Session:
    def __init__(self,req,db):
        self.db=db;self.ip=req.client.host;self.base=PUBLIC_URL or (EXTRA[0] if EXTRA else LOCAL)
        self._is_local = (not PUBLIC_URL and self.ip=='127.0.0.1' and req.url.hostname in ('127.0.0.1','localhost'))
        self.cookie=req.cookies.get(CNAME,'')[:128];self.changed=False
        row=db.execute('SELECT s.uid,p.name,p.role FROM sessions s LEFT JOIN principals p ON s.uid=p.uid WHERE s.signature=? AND s.expires>?',(sig(self.cookie),int(time.time()))).fetchone()
        if row:self.uid=row[0];self.user=row[1] or '';self.admin=row[2]=='admin'
        else:self.issue()
    def issue(self,uid=None,user='',admin=False):
        if self.cookie:self.db.execute('DELETE FROM sessions WHERE signature=?',(sig(self.cookie),))
        self.uid=uid or secrets.token_hex(16);self.user=user;self.admin=admin
        self.cookie=secrets.token_urlsafe(32);self.changed=True;self.life=43200 if admin else 2592000
        self.db.execute('INSERT INTO sessions VALUES(?,?,?)',(sig(self.cookie),self.uid,int(time.time())+self.life))
    def ai(self,system,user):return PROVIDER.complete(self.uid,self.ip,system,user)
    def illustration(self,description,style):
        from features.art33 import generate
        return generate(PROVIDER,self.uid,self.ip,description,style)
    @property
    def local_speech(self):return self._is_local and local_speech.available()
    def info(self):
        bm=self.db.execute('SELECT pins FROM bookmarks WHERE owner=?',(self.uid,)).fetchone()
        haspw=bool(self.db.execute("SELECT password FROM principals WHERE name='admin'").fetchone()[0]) if self.admin else False
        return dict(user=self.user,admin=self.admin,localSpeech=self.local_speech,uid=self.uid,ai=bool(PROVIDER.token),base=self.base,pins=json.loads(bm[0]) if bm else [],passwordSet=haspw,lan=EXTRA if self.admin else [])
def do_auth(ctx,op,data):
    global LOCALTOKEN
    db=ctx.db
    if op=='me':return ctx.info()
    if op=='transcribe':return local_speech.transcribe(ctx,data)
    if op in ('summary','find','search'):return home(ctx,op,data)
    if op=='logout':ctx.issue();return ctx.info()
    if op=='pins':
        values=data.get('pins',[])
        if type(values)!=list or len(values)>5 or any(type(x)!=int or str(x) not in APPS for x in values):raise ValueError('请重新选择。')
        db.execute('INSERT OR REPLACE INTO bookmarks VALUES(?,?)',(ctx.uid,json.dumps(list(dict.fromkeys(values)))))
        return ctx.info()
    if op=='desktop':
        val=str(data.get('ticket',''))
        with TOKEN_LOCK:
            if PUBLIC_URL or ctx.ip!='127.0.0.1' or not LOCALTOKEN or not hmac.compare_digest(LOCALTOKEN,val):raise PermissionError('启动凭证失效，请重新打开应用。')
            LOCALTOKEN=''
        row=db.execute("SELECT * FROM principals WHERE name='admin'").fetchone()
        ctx.issue(row['uid'],'admin',True);return ctx.info()
    if op not in ('login','register','password'):raise ValueError('未知操作。')
    if not allow(('auth',ctx.ip),25,120):raise ValueError('尝试过于频繁，请稍后再试。')
    user=unicodedata.normalize('NFKC',str(data.get('user','')).strip()).casefold()
    pwd=data.get('password')
    if type(pwd)!=str or len(pwd)>120:raise ValueError('请输入有效密码。')
    if op=='password':
        if not ctx.user:raise PermissionError('请先登录。')
        old=db.execute("SELECT password FROM principals WHERE uid=?",(ctx.uid,)).fetchone()[0]
        if old and not checkhash(str(data.get('old','')),old):raise ValueError('当前密码不正确。')
        db.execute('UPDATE principals SET password=? WHERE uid=?',(newpass(pwd),ctx.uid))
        db.execute('DELETE FROM sessions WHERE uid=?',(ctx.uid,));ctx.issue(ctx.uid,ctx.user,ctx.admin);return ctx.info()
    if not re.fullmatch(r'[\w.-]{3,32}',user) or re.search(r'\d{8}',user):raise ValueError('使用 3–32 位名称，不要填写手机或证件号码。')
    if op=='register':
        if ctx.user:raise ValueError('请先退出当前账号。')
        if not allow(('signup',ctx.ip),10,600):raise ValueError('请稍后再注册。')
        try:db.execute('INSERT INTO principals VALUES(?,?,?,?)',(ctx.uid,user,newpass(pwd),'member'))
        except sqlite3.IntegrityError:raise ValueError('此名称已使用，请换一个或直接登录。')
        ctx.issue(ctx.uid,user);return ctx.info()
    entry=db.execute('SELECT * FROM principals WHERE name=?',(user,)).fetchone()
    if not entry or not entry['password'] or not checkhash(pwd,entry['password']):raise PermissionError('用户名或密码不正确。')
    ctx.issue(entry['uid'],entry['name'],entry['role']=='admin');return ctx.info()

app=FastAPI(docs_url=None,redoc_url=None,openapi_url=None)
def error(msg,code):return JSONResponse({'error':msg},status_code=code)
def dispatch(req,area,op,data):
    try:
        with connect() as db:
            ctx=Session(req,db)
            if ctx.changed:db.commit()
            expected=req.headers.get('x-profile')
            if expected and expected!=ctx.uid and (area!='auth' or op in ('summary','find','search','transcribe')):raise PermissionError('账号已在其他页面切换。请刷新后继续。')
            if area=='auth':obj=do_auth(ctx,op,data)
            elif area=='admin':obj=operations.action(ctx,op,data)
            else:
                obj=APPS[area].action(ctx,op,data)
                if ctx.admin and area in ('32','34'):operations.record(ctx,area,op,data,obj)
            response=JSONResponse(obj)
            if ctx.changed:response.set_cookie(CNAME,ctx.cookie,max_age=ctx.life,httponly=True,samesite='lax',secure=bool(PUBLIC_URL),path='/')
            return response
    except PermissionError as e:return error(str(e)[:220],403)
    except (KeyError,TypeError,OverflowError,AttributeError):return error('请检查输入内容和必填项。',400)
    except ValueError as e:return error(str(e)[:220] or '请核对输入。',400)
    except RuntimeError as e:return error(str(e)[:200],503)
    except sqlite3.IntegrityError:return error('数据已变化，请刷新重试。',409)
    except sqlite3.OperationalError:return error('数据暂时繁忙，请稍后重试。',503)
    except Exception:return error('本次操作没有完成，请稍后重试。',500)
@app.middleware('http')
async def guard(req,call_next):
    host=req.headers.get('host','')
    if host not in [urlsplit(u).netloc for u in [LOCAL,f'http://localhost:{PORT}',*EXTRA,PUBLIC_URL] if u]:return error('请使用启动时显示的地址。',403)
    if req.method=='POST':
        if req.headers.get('origin')!=('https://' if PUBLIC_URL else 'http://')+host:return error('请从本应用提交。',403)
        if req.headers.get('content-type','').split(';')[0].strip().lower()!='application/json':return error('无效内容类型。',415)
        length=req.headers.get('content-length','0')
        if not length.isdigit() or not 1<=int(length)<=1048576:return error('请求过大，请缩小图片或文本。',413)
        if not allow(('calls',req.client.host),800,60):return error('操作过于频繁，请稍候。',429)
    resp=await call_next(req)
    resp.headers.update({'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'SAMEORIGIN','Cache-Control':'private, max-age=3600' if req.url.path.startswith('/img/') else 'no-store','Content-Security-Policy':"default-src 'self'; img-src 'self' data: blob:; frame-src 'self' blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; connect-src 'self'; media-src 'self' blob:; object-src 'none'; form-action 'self'; base-uri 'none'; frame-ancestors 'self'"})
    return resp
@app.post('/api/{area}/{op}')
async def handle(req:Request,area:str,op:str):
    if area not in APPS and area not in ('auth','admin'):return error('未知服务。',404)
    swap=area=='34' and op in {'swapInvite','swapWithdraw','swapAccept','swapDecline'}
    if not swap and not re.fullmatch('[a-z0-9_-]{1,32}',op):return error('未知服务。',404)
    try:data=await req.json()
    except Exception:return error('无法读取数据。',400)
    if not isinstance(data,dict):return error('请检查输入。',400)
    return await run_in_threadpool(dispatch,req,area,op,data)
@app.get('/healthz')
def health():return {'product':'JiangAnTong','version':4,'release':'4.6'}
@app.get('/33/NFC-Writer.apk')
def nfc_android():
    installer=ROOT/'android'/'NFC-Writer.apk'
    if not installer.is_file() or installer.is_symlink():
        return error('未安装写卡助手，请使用完整交付包。',404)
    return FileResponse(installer,filename='NFC-Writer.apk',media_type='application/vnd.android.package-archive')
@app.get('/{name:path}')
def public(name:str):
    if name in APPS or name=='admin':return RedirectResponse('/'+name+'/')
    if not name or name.endswith('/'):name+='index.html'
    path=(PUBLIC/name).resolve()
    if not path.is_relative_to(PUBLIC) or path.suffix not in ('.html','.js','.css','.webp','.svg','.png','.ico','.woff2','.jpg','.csv','.json') or not path.is_file():return error('页面不存在。',404)
    return FileResponse(path)
def main():
    global PORT,LOCAL,EXTRA,LOCALTOKEN,CNAME
    p=argparse.ArgumentParser()
    p.add_argument('--port',type=int,default=PORT);p.add_argument('--lan',action='store_true')
    p.add_argument('--no-browser',action='store_true');p.add_argument('--backup')
    args=p.parse_args()
    PORT=args.port;LOCAL=f'http://127.0.0.1:{PORT}';CNAME='jat_'+str(PORT)
    if args.backup:
        dest=Path(args.backup)
        if dest.exists() or dest.resolve().is_relative_to(PUBLIC) or not DB.is_file():raise RuntimeError('Choose a new backup outside public after first startup')
        with connect() as db,sqlite3.connect(dest) as target:db.backup(target)
        return
    init()
    EXTRA=lanips() if args.lan and not PUBLIC_URL else []
    print('JiangAnTong v4.6  '+LOCAL+'   AI '+('configured' if PROVIDER.token else 'unavailable'),flush=True)
    for s in EXTRA:print('Wi-Fi   '+s,flush=True)
    print('Front  '+LOCAL+'    Admin  '+LOCAL+'/admin/',flush=True)
    if not args.no_browser and not PUBLIC_URL:
        LOCALTOKEN=secrets.token_urlsafe(34)
        @app.on_event('startup')
        async def opened():
            threading.Timer(.7,lambda:webbrowser.open(LOCAL+'/#desk='+LOCALTOKEN)).start()
    uvicorn.run(app,host='0.0.0.0' if args.lan and not PUBLIC_URL else '127.0.0.1',port=PORT,log_level='warning',access_log=False,proxy_headers=False)
if __name__=='__main__':main()

