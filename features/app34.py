"""同班咖啡. Weekly availability, matching, training and server-clock timekeeping.
Only display aliases are used on the roster. The authenticated principal owns
learning and time records. A seat can change owners without handing over records.
"""
import datetime as dt
from copy import copy
import hashlib
import json
import re
import secrets
import time
import unicodedata

ZONE=dt.timezone(dt.timedelta(hours=8))
NAMES='小禾 小满 青柠 松露 栗子 可可 小麦 夏至 小树 远帆 雨果 白桃 七月 星野 木槿 青山 流萤 晨光 云朵 岩松'.split()
LESSONS=[
    ('连接与交接','接班后先核对机器人编号、画面和应急停止状态。与现场伙伴完成双向通话，确认台面没有障碍，再开始工作。','连接后第一件事是什么？',['先测试出杯','核对设备并与现场伙伴确认'],1),
    ('运行中断','画面冻结或连接中断时，立即停止远程操作并呼叫现场伙伴检查。恢复画面、确认现场安全后再继续。','画面冻结时怎么做？',['停止操作，联系现场伙伴','凭记忆完成当前操作'],0),
    ('休息与下班','需要休息时，先与现场伙伴交接并暂停计时。返回时确认可以接班再继续。下班后结束计时，核对工时单。','中途休息前应怎么做？',['直接离开，不用交接','完成交接并暂停计时'],1)
]
def now():
    return time.time_ns()//1_000_000

def schedule(avail):
    """Maximum-cardinality daily bipartite matching; favor lighter weekly loads."""
    plan=[-1]*28
    loads={i:0 for i in avail}
    for day in range(7):
        owner={}
        choices={k:[i for i in avail if avail[i][k]] for k in range(day*4,day*4+4)}
        def find(k,visited):
            for i in sorted(choices[k],key=lambda i:(i in owner,loads[i],i)):
                if i in visited:continue
                visited.add(i)
                if i not in owner or find(owner[i],visited):
                    owner[i]=k
                    plan[k]=i
                    return True
            return False
        for k in sorted(choices,key=lambda slot:len(choices[slot])):
            find(k,set())
        for i in owner:loads[i]+=1
    return plan

def init(db):
    for sql in (
        'CREATE TABLE IF NOT EXISTS p34_people(id INTEGER PRIMARY KEY AUTOINCREMENT, alias TEXT NOT NULL UNIQUE, avail TEXT NOT NULL, uid TEXT UNIQUE, invite TEXT UNIQUE, expires INTEGER NOT NULL DEFAULT 0, enabled INTEGER NOT NULL DEFAULT 1, rate INTEGER NOT NULL DEFAULT 3600)',
        'CREATE TABLE IF NOT EXISTS p34_roster(id INTEGER PRIMARY KEY CHECK(id=1), version INTEGER NOT NULL, plan TEXT NOT NULL)',
        'CREATE TABLE IF NOT EXISTS p34_training(uid TEXT PRIMARY KEY, stage INTEGER NOT NULL DEFAULT 0, passed INTEGER)',
        'CREATE TABLE IF NOT EXISTS p34_active(uid TEXT PRIMARY KEY, person INTEGER NOT NULL UNIQUE, sid TEXT NOT NULL, at INTEGER NOT NULL, start INTEGER, ms INTEGER NOT NULL, pauses INTEGER NOT NULL, changed INTEGER NOT NULL, kind TEXT NOT NULL, rate INTEGER NOT NULL, revision INTEGER NOT NULL DEFAULT 1)',
        'CREATE TABLE IF NOT EXISTS p34_times(id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL, person INTEGER NOT NULL, alias TEXT NOT NULL, at INTEGER NOT NULL, end INTEGER NOT NULL, pauses INTEGER NOT NULL, sec INTEGER NOT NULL, rate INTEGER NOT NULL, cents INTEGER NOT NULL, kind TEXT NOT NULL, approved INTEGER, reviewer TEXT)',
        'CREATE INDEX IF NOT EXISTS p34_times_uid ON p34_times(uid,id DESC)',
    ):
        db.execute(sql)
    # Previous releases left the original alias on archived positions. Reserve
    # an internal name by ID to free the public alias without reusing an ID.
    db.execute("""UPDATE p34_people SET alias='#removed:'||id,uid=NULL,invite=NULL,expires=0
                  WHERE enabled=0 AND alias!='#removed:'||id""")
    if db.execute('SELECT 1 FROM p34_roster').fetchone():return
    for i,name in enumerate(NAMES):
        avail=[(i+(k//4)*2)%7<5 and k%4 in (i%4,(i+1)%4) for k in range(28)]
        db.execute('INSERT OR IGNORE INTO p34_people(id,alias,avail) VALUES(?,?,?)',(i+1,name,json.dumps(avail)))
    db.execute('INSERT OR IGNORE INTO p34_roster VALUES (1,1,?)',(json.dumps(schedule(availability(db))),))

def availability(db):
    return {r['id']:json.loads(r['avail']) for r in db.execute('SELECT id,avail FROM p34_people WHERE enabled=1 ORDER BY id')}

def roster(db):
    return db.execute('SELECT * FROM p34_roster WHERE id=1').fetchone()

def reschedule(db):
    plan=schedule(availability(db))
    db.execute('UPDATE p34_roster SET plan=?,version=version+1 WHERE id=1',(json.dumps(plan),))

def member(ctx):
    if not ctx.user:return None
    return ctx.db.execute('SELECT * FROM p34_people WHERE enabled=1 AND uid=?',(ctx.uid,)).fetchone()

def live(ctx):
    return ctx.db.execute('SELECT * FROM p34_active WHERE uid=?',(ctx.uid,)).fetchone()

def current_slot(timestamp):
    t=dt.datetime.fromtimestamp(timestamp/1000,ZONE)
    return (t.weekday()*4+(t.hour-8)//3) if 8<=t.hour<20 else -1

def snapshot(ctx,all_logs=False):
    db=ctx.db
    me=member(ctx)
    stamp=now()
    state={'admin':bool(ctx.admin),'member':me['id'] if me else None,'logged':bool(ctx.user),
        'lessons':[l[:4] for l in LESSONS],'stamp':stamp,'slot':current_slot(stamp),
        'people':[],'plan':[],'logs':[],'stage':0,'passed':None,'live':None,'version':0}
    if not ctx.user:return state
    if me or ctx.admin:
        r=roster(db)
        state.update(plan=json.loads(r['plan']),version=r['version'])
        rows=db.execute('''SELECT p.*, a.uid IS NOT NULL AS active, t.passed FROM p34_people p
            LEFT JOIN p34_active a ON a.uid=p.uid LEFT JOIN p34_training t ON t.uid=p.uid
            WHERE p.enabled=1 ORDER BY p.id''')
        for row in rows:
            person={'id':row['id'],'alias':row['alias']}
            if ctx.admin or row['uid']==ctx.uid:
                person.update(avail=json.loads(row['avail']),rate=row['rate'])
            if ctx.admin:
                person.update(linked=bool(row['uid']),invited=row['expires']>stamp,
                              active=bool(row['active']),trained=bool(row['passed']))
            state['people'].append(person)
    training=db.execute('SELECT stage,passed FROM p34_training WHERE uid=?',(ctx.uid,)).fetchone()
    if training:state.update(dict(training))
    job=live(ctx)
    if job:state['live']={k:v for k,v in dict(job).items() if k!='uid'}
    sql='SELECT id,person,alias,at,end,pauses,sec,rate,cents,kind,approved FROM p34_times '
    if all_logs and ctx.admin:rs=db.execute(sql+'ORDER BY id DESC')
    else:rs=db.execute(sql+'WHERE uid=? ORDER BY id DESC',(ctx.uid,))
    state['logs']=[dict(row) for row in rs]
    return state

def require_admin(ctx):
    if not ctx.admin:raise PermissionError('请使用店长账户操作。')

def check_version(db,d):
    if type(d.get('version')) is not int or d['version']!=roster(db)['version']:
        raise ValueError('班表有更新，请刷新后核对。')

def get_person(db,ident):
    if type(ident) is not int or not 0<ident<2**63:raise ValueError('请选择岗位。')
    row=db.execute('SELECT * FROM p34_people WHERE id=? AND enabled=1',(ident,)).fetchone()
    if not row:raise ValueError('这个岗位已变更或已移除。')
    return row

def validate_avail(avail):
    if type(avail) is not list or len(avail)!=28 or any(type(t) is not bool for t in avail):
        raise ValueError('请按每周 28 个时段设置。')
    return json.dumps(avail)

def valid_rate(rate):
    if type(rate) is not int or not 1<=rate<=1000000:
        raise ValueError('时薪请填写 0.01 至 10,000 元。')
    return rate

def alias_key(alias):
    return ''.join(unicodedata.normalize('NFKC',alias).casefold().split())

def valid_alias(db,data,person_id=None):
    # Checked in the same immediate transaction as the eventual write. The
    # active list is limited to 100 people. SQLite NOCASE alone misses width
    # differences, internal spaces and non-ASCII case variants.
    used={alias_key(row['alias']) for row in db.execute('SELECT id,alias FROM p34_people WHERE enabled=1')
          if row['id']!=person_id}
    if person_id is None and 'alias' not in data:
        number=db.execute('SELECT COALESCE(MAX(id),0)+1 FROM p34_people').fetchone()[0]
        while alias_key('伙伴'+str(number)) in used:
            number+=1
        return '伙伴'+str(number)
    raw=data.get('alias')
    if not isinstance(raw,str) or len(raw)>100 or any(unicodedata.category(c)[0]=='C' for c in raw):
        raise ValueError('请填写 1 至 20 个字符的员工代号或昵称。')
    value=' '.join(unicodedata.normalize('NFKC',raw).split())
    if (not 1<=len(value)<=20 or value.startswith('-') or
            not re.fullmatch(r'[a-zA-Z0-9\u3400-\u9fff _·-]+',value) or not any(c.isalpha() for c in value)):
        raise ValueError('昵称限 1 至 20 个字符，须含中文或英文字母，可加数字、空格、中点、下划线或非开头的短横线。')
    if sum(c.isdigit() for c in value)>=7:
        raise ValueError('请使用昵称，不要填写联系方式或证件号码。')
    if alias_key(value) in used:
        raise ValueError('该员工昵称已使用，请更换。')
    return value

def admin_action(ctx,op,d):
    db=ctx.db
    check_version(db,d)
    if op=='auto':
        reschedule(db)
        return {}
    if op=='add':
        if db.execute('SELECT COUNT(*) FROM p34_people WHERE enabled=1').fetchone()[0]>=100:
            raise ValueError('单店最多支持 100 名在岗员工。')
        alias=valid_alias(db,d)
        rate=valid_rate(d.get('rate',3600))
        pid=db.execute('INSERT INTO p34_people (alias,avail,rate) VALUES (?,?,?)',
                       (alias,json.dumps([False]*28),rate)).lastrowid
        reschedule(db)
        return {'newId':pid}
    p=get_person(db,d.get('id'))
    pid=p['id']
    if op=='rate':
        rate=valid_rate(d.get('rate'))
        db.execute('UPDATE p34_people SET rate=? WHERE id=?',(rate,pid))
    elif op=='rename':
        alias=valid_alias(db,d,pid)
        db.execute('UPDATE p34_people SET alias=? WHERE id=?',(alias,pid))
    elif op in ('remove','disconnect'):
        if db.execute('SELECT 1 FROM p34_active WHERE person=?',(pid,)).fetchone():
            raise ValueError('该员工仍在计时或暂停中，请先结束本次计时。')
        if op=='remove':
            if p['uid'] and d.get('confirmLinked') is not True:
                raise ValueError('该员工已绑定账号，请确认删除员工并解除绑定。')
            # Historical timesheets keep the original ID and the alias at
            # settlement. The account, training and approvals remain intact.
            db.execute("""UPDATE p34_people SET enabled=0,alias='#removed:'||id,
                          uid=NULL,invite=NULL,expires=0 WHERE id=?""",(pid,))
            reschedule(db)
            return {}
        db.execute('UPDATE p34_people SET uid=NULL,invite=NULL,expires=0 WHERE id=?',(pid,))
    elif op in ('invite','assign'):
        if p['uid']:raise ValueError('该岗位已有人领取。')
        if op=='assign':
            if member(ctx):raise ValueError('当前账户已经绑定岗位。')
            db.execute('UPDATE p34_people SET uid=?,invite=NULL,expires=0 WHERE id=?',(ctx.uid,pid))
        else:
            token=secrets.token_hex(12).upper()
            db.execute('UPDATE p34_people SET invite=?,expires=? WHERE id=?',(hashlib.sha256(token.encode()).hexdigest(),now()+30*60000,pid))
            db.execute('UPDATE p34_roster SET version=version+1 WHERE id=1')
            return {'invitation':token}
    else:raise ValueError('未知的管理操作。')
    db.execute('UPDATE p34_roster SET version=version+1 WHERE id=1')
    return {}

def claim(ctx,d):
    if member(ctx):raise ValueError('一个账户只能绑定一个岗位。')
    token=d.get('token')
    if not isinstance(token,str) or not re.fullmatch('[A-Fa-f0-9]{24}',token.strip()):raise ValueError('请核对 24 位邀请码。')
    result=ctx.db.execute('UPDATE p34_people SET uid=?,invite=NULL, expires=0 WHERE enabled=1 AND uid IS NULL AND invite=? AND expires>?',
        (ctx.uid,hashlib.sha256(token.strip().upper().encode()).hexdigest(),now()))
    if result.rowcount!=1:raise ValueError('邀请码无效或已过期，请联系店长重新邀请。')
    ctx.db.execute('UPDATE p34_roster SET version=version+1 WHERE id=1')

def training(ctx,d):
    db=ctx.db
    train=db.execute('SELECT * FROM p34_training WHERE uid=?',(ctx.uid,)).fetchone()
    stage=train['stage'] if train else 0
    if stage>=len(LESSONS):raise ValueError('岗前培训已完成。')
    if type(d.get('stage')) is not int or d['stage']!=stage:raise ValueError('学习进度已更新，请刷新后再试。')
    if type(d.get('choice')) is not int or d['choice']!=LESSONS[stage][4]:raise ValueError('请再读一遍本节操作要求，然后重新选择。')
    stage+=1
    passed=now() if stage==len(LESSONS) else None
    db.execute('INSERT OR REPLACE INTO p34_training (uid,stage,passed) VALUES(?,?,?)',(ctx.uid,stage,passed))

def clock_action(ctx,op,d,p):
    db=ctx.db
    uid=ctx.uid
    t=now()
    job=live(ctx)
    if op=='start':
        if job:raise ValueError('已有计时任务，请刷新查看。')
        if not db.execute('SELECT 1 FROM p34_training WHERE uid=? AND passed IS NOT NULL',(uid,)).fetchone():
            raise PermissionError('完成全部岗前培训后才能上岗。')
        check_version(db,d)
        k=current_slot(t)
        regular=k!=-1 and json.loads(roster(db)['plan'])[k]==p['id']
        if not regular and d.get('support') is not True:raise ValueError('当前是排班外时段，请与现场伙伴确认临时支援。')
        db.execute('INSERT INTO p34_active (uid,person,sid,at,start,ms,pauses,changed,kind,rate) VALUES(?,?,?,?,?,0,0,?,?,?)',
             (uid,p['id'],secrets.token_hex(12),t,t,t,'排班' if regular else '临时支援',p['rate']))
        return
    if not job or job['sid']!=d.get('sid') or job['revision']!=d.get('revision'):
        raise ValueError('计时记录有更新，请刷新后核对。')
    if t<job['changed']:raise ValueError('服务器时钟异常，暂不能写入倒序工时。')
    ms=job['ms']+(t-job['start'] if job['start'] is not None else 0)
    if op=='pause' and job['start'] is not None:
        db.execute('UPDATE p34_active SET ms=?,start=NULL,pauses=pauses+1,changed=?,revision=revision+1 WHERE uid=?',(ms,t,uid))
    elif op=='resume' and job['start'] is None:
        db.execute('UPDATE p34_active SET start=?,changed=?,revision=revision+1 WHERE uid=?',(t,t,uid))
    elif op=='settle':
        seconds=ms//1000
        cents=(seconds*job['rate']+1800)//3600
        db.execute('INSERT INTO p34_times (uid,person,alias,at,end,pauses,sec,rate,cents,kind) VALUES(?,?,?,?,?,?,?,?,?,?)',
            (uid,p['id'],p['alias'],job['at'],t,job['pauses'],seconds,job['rate'],cents,job['kind']))
        db.execute('DELETE FROM p34_active WHERE uid=?',(uid,))
    else:raise ValueError('计时状态已改变，请刷新后检查。')


def coach(ctx,d):
    mode=d.get('topic')
    if mode=='staffing':
        require_admin(ctx)
        avail=availability(ctx.db)
        plan=json.loads(roster(ctx.db)['plan'])
        by_day=[]
        for day in range(7):
            k=day*4
            by_day.append(['周'+'一二三四五六日'[day],*[sum(row[i] for row in avail.values()) for i in range(k,k+4)]])
        vacant=['周'+'一二三四五六日'[i//4]+str(i%4*3+8)+'点' for i,p in enumerate(plan) if p<0]
        workload=[plan.count(i) for i in avail]
        facts={'班次起点':['8点','11点','14点','17点'],'各班候选人数':by_day,'实际空缺':vacant,
               '每人每周班数分布':{str(i)+'班':workload.count(i) for i in range(8)}}
        instruction='你是咖啡店调度顾问。根据每周固定班表的聚合数据，用三句简体中文给出覆盖情况、替补风险、具体沟通行动，单个候选不等于空缺。每天每人最多一班，仅在可用时段内排班，不承诺执行或更改班表，不虚构人名与事实。最多170字。'
        user=json.dumps(facts,ensure_ascii=False)
    elif mode=='lesson':
        i=d.get('lesson')
        if type(i) is not int or not 0<=i<len(LESSONS):raise ValueError('请选择课程。')
        instruction='你是远程机器人咖啡厅的岗前陪练。仅基于给出的培训制度，用口语简体中文写一个交接练习和一段可以照读的沟通范例，共120字以内。不得添加设备操作细节、承诺代办或要求提供身份信息，不输出选项答案。'
        user=LESSONS[i][0]+'。'+LESSONS[i][1]
    else:raise ValueError('请选择指导主题。')
    txt=ctx.ai(instruction+' 只返回纯文本，无标题、链接、代码或Markdown。',user).strip()
    if not 8<=len(txt)<=520 or re.search(r'http|[<>]|跳过培训|绕过|我已.{0,5}(?:操作|调整|执行)|已为您',txt):raise RuntimeError('本次建议需要核实，请重新生成。')
    return {'text':txt}

def action(ctx,op,data):
    # An administrator can use the employee page. Restrict that request to
    # personal data and employee actions, preserving the real login session.
    if ctx.admin and data.get('employeeView') is True:
        ctx=copy(ctx)
        ctx.admin=False
    db=ctx.db
    if op=='state':return snapshot(ctx)
    if op=='coach':return coach(ctx,data)
    if not ctx.user:raise PermissionError('请先登录，再继续操作。')
    if op=='team':
        require_admin(ctx)
        return {'logs':snapshot(ctx,True)['logs']}
    if not db.in_transaction:db.execute('BEGIN IMMEDIATE')
    extras={}
    if op=='claim':claim(ctx,data)
    elif op in {'auto','add','rename','remove','disconnect','rate','invite','assign'}:
        require_admin(ctx)
        extras=admin_action(ctx,op,data)
    elif op=='availability':
        p=get_person(db,data.get('id'))
        if not ctx.admin and p['uid']!=ctx.uid:raise PermissionError('只能修改自己的可用时段。')
        check_version(db,data)
        db.execute('UPDATE p34_people SET avail=? WHERE id=?',(validate_avail(data.get('avail')),p['id']))
        reschedule(db)
    elif op=='approve':
        require_admin(ctx)
        if type(data.get('id')) is not int:raise ValueError('请选择工时记录。')
        changed=db.execute('UPDATE p34_times SET approved=?,reviewer=? WHERE id=? AND approved IS NULL',(now(),ctx.uid,data['id']))
        if changed.rowcount!=1:raise ValueError('工时已核对，或记录已变更。')
    elif op in {'lesson','start','pause','resume','settle'}:
        p=member(ctx)
        if p is None:raise PermissionError('请先绑定自己的岗位。')
        if op=='lesson':training(ctx,data)
        else:clock_action(ctx,op,data,p)
    else:raise ValueError('无此操作。')
    return {**snapshot(ctx),**extras}

