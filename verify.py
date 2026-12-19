from pathlib import Path
import sqlite3,os,socket,subprocess,sys,tempfile,time,json,http.client,hashlib,secrets
from contextlib import contextmanager
os.chdir(Path(__file__).resolve().parent)
sums=Path("SHA256SUMS.txt").read_text('utf-8-sig').strip().splitlines()
bad=[f for h,f in (l.split('  ',1) for l in sums) if not Path(f).is_file() or hashlib.sha256(Path(f).read_bytes()).hexdigest()!=h]
assert not bad,bad
print('SHA256', len(sums),'entries OK')
with socket.socket() as sk:
    sk.bind(('127.0.0.1',0));port=sk.getsockname()[1]
sandbox=tempfile.TemporaryDirectory(prefix='T06-qa-')
path=sandbox.name
pw=secrets.token_hex(18)
env={**os.environ,'T06_DATA_DIR':path,'T06_NO_AI':'1','T06_PUBLIC_URL':'','T06_ADMIN_PASSWORD':pw}
cookie=''
def call(api,o=None):
    global cookie
    c=http.client.HTTPConnection('127.0.0.1',port,timeout=18)
    c.request('POST' if o is not None else 'GET','/api/'+api if o is not None else api,json.dumps(o).encode() if o is not None else None,{'Origin':f'http://127.0.0.1:{port}','Content-Type':'application/json','Cookie':cookie})
    r=c.getresponse()
    cookie=r.getheader('Set-Cookie',cookie).split(';')[0]
    b=r.read()
    assert r.status==200,(api,r.status,b.decode()[:200])
    return json.loads(b) if o is not None or api=='/healthz' else len(b)
@contextmanager
def start():
    p=subprocess.Popen([sys.executable,'-B','server.py','--no-browser','--port',str(port)],env=env,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
    try:
        for k in range(55):
            if p.poll() is not None: raise Exception('startup error')
            try:
                health=call('/healthz');assert health['release']=='4.6';print(health);break
            except OSError:time.sleep(.15)
        else:raise Exception('over time')
        yield
    finally:
        if p.poll() is None:p.terminate();p.wait(timeout=6)
with start():
    for idx in ['/', '/admin/', '/34/handoff.js', '/30/', '/31/', '/32/', '/33/', '/34/']:
        print(idx,call(idx))
    response = http.client.HTTPConnection('127.0.0.1',port,timeout=18)
    response.request('GET','/33/NFC-Writer.apk')
    pkg = response.getresponse()
    assert pkg.status == 200 and pkg.read()==Path('android/NFC-Writer.apk').read_bytes()
    response.close()
    print('Android package download OK')
    me=call('auth/login',dict(user='admin',password=pw)); assert me['admin'] and not me['ai']
    shop=call('30/save',dict(name='审查测试摊',where='公园北门下午三点',category='tea',products=[dict(name='红茶',cents=600)]))['shop']
    sample={'answers':['','餐饮零售','库存与备料','标准表格','每天 50–200 条','表格导入','1 万以上至 3 万元']}
    report=call('31/save',dict(answers=['测试烘焙坊']+sample['answers'][1:]))
    topic=next(k for k in call('32/book',{})['book'] if k!='private')
    req=call('32/request',dict(topic=topic,lang='en'))
    packet='M1.'+secrets.token_urlsafe(112)
    letter=call('33/put',dict(owner=me['uid'],consent=True,envelope=packet))
    role=call('34/add',dict(version=call('34/state',{})['version']))['newId']
    assert call('admin/summary',{})['readySlots']==0
    print('5 writes ok')
with start():
    assert call('auth/me',{})['uid']==me['uid']
    assert call('30/get',{'id':shop['id']})['shop']['products'][0]['cents']==600
    assert call('31/get',{'id':report['id']})['answers']==report['answers']
    assert req['id']==call('32/mine',{})['tickets'][0]['id']
    assert call('33/get',dict(owner=me['uid'],id=letter['id']))['envelope']==packet
    assert role in [r['id'] for r in call('34/state',{})['people']]
    print('5 reads ok')
con=sqlite3.connect(Path(path)/'jiang.db')
try:
    assert con.execute('PRAGMA integrity_check').fetchone()[0]=='ok'
    print('SQLite integrity OK')
finally:
    con.close()
    sandbox.cleanup()
