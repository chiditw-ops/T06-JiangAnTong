"""Offline unit and integration checks with isolated synthetic records. No API access."""
from pathlib import Path
import tempfile,sqlite3,random,os,sys
from types import SimpleNamespace
from unittest.mock import patch
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from features import app34 as app

def test():
    rng=random.Random(34)
    for run in range(240):
        avail={k:[rng.random() < (.2 if run>1 else run) for j in range(28)] for k in range(1,21)}
        plan=app.schedule(avail)
        assert len(plan)==28
        for day in range(7):
            feasible={0}
            for row in avail.values():
                feasible|={bits|1<<k for bits in feasible for k in range(4) if row[4*day+k]}
            hits=[p for p in plan[day*4:day*4+4] if p!=-1]
            assert len(hits)==len(set(hits))==max(bin(b).count('1') for b in feasible)
        assert all(i==-1 or avail[i][k] for k,i in enumerate(plan))
    print('PASS daily maximum matching for 240 availability sets')
    with tempfile.TemporaryDirectory() as d:
        dbpath=Path(d)/'cafe.db'
        db=sqlite3.connect(dbpath);db.row_factory=sqlite3.Row;app.init(db);db.commit();app.init(db);db.commit();db.close()
        calls=[]
        def ai(system,user):
            calls.append(user)
            return '请先检查画面，再与现场伙伴完成双向通话。'
        def request(user,op,**data):
            db=sqlite3.connect(dbpath);db.row_factory=sqlite3.Row
            ctx=SimpleNamespace(uid=user or 'visit',user=user,admin=user=='boss',db=db,ai=ai)
            try:
                with db:return app.action(ctx,op,data)
            finally:db.close()
        def deny(*a,**kw):
            try:request(*a,**kw)
            except (ValueError,PermissionError):return
            raise AssertionError((a,kw))
        assert not request('','state')['people']
        admin=request('boss','state')
        assert len(admin['people'])==20 and len(set(admin['plan']))==20
        v=admin['version']
        for op in ('add','rename','remove'):
            for user,extra in [('a',{}),('boss',{'employeeView':True})]:
                deny(user,op,id=1,version=v,alias='晴天',confirmLinked=True,**extra)
        for invalid in (None,False,[],{},1,'   ','天'*21,'小 禾','  -晴天','@SUM','＝Ａ１','+A1','a\tb',
                        'x\ry','a\u200bb','<img>','号码1 38-0000-0000','13800000000','卡号１２３４５６７'):
            deny('boss','add',version=v,alias=invalid)
            deny('boss','rename',id=2,version=v,alias=invalid)
        for rate in (None,True,0,1.2,'3600',-1,1000001):
            deny('boss','add',version=v,rate=rate)
        deny('boss','add',version=True)
        deny('boss','rename',version=v,id=2**70,alias='晴天')
        personal=request('boss','state',employeeView=True)
        assert not personal['admin'] and not personal['people']
        deny('boss','team',employeeView=True)
        deny('boss','invite',employeeView=True,id=1,version=v)
        deny('boss','coach',employeeView=True,topic='staffing')
        deny('a','team',employeeView=False)
        deny('a','team')
        deny('a','invite',id=1,version=v)
        deny('a','claim',token='bad')
        s=request('boss','invite',id=2,version=v)
        token=s['invitation']
        b=request('b','claim',token=token)
        deny('a','claim',token=token)
        deny('b','availability',avail=[True]*28,id=1,version=b['version'])
        other=next(p for p in b['people'] if p['id']!=2);assert set(other)=={'alias','id'}
        deny('b','start',support=True,version=b['version'])
        deny('boss','rate',id=2,version=v,rate=3300)
        deny('b','lesson',stage=0,choice=0)
        for i,answer in enumerate([1,0,1]):request('b','lesson',stage=i,choice=answer)
        assert request('b','state')['passed']
        b=request('b','availability',id=2,version=b['version'],avail=[False]*28)
        assert 2 not in b['plan']
        v=b['version']
        deny('b','start',version=v)
        tm=1760000000000
        with patch.object(app,'now',return_value=tm):
            def start(n):
                try:return request('b','start',version=v,support=True,rate=9999,at=1,ms=3000)['live']
                except ValueError:return False
            with ThreadPoolExecutor(max_workers=3) as pool:starts=list(pool.map(start,range(3)))
            assert len([s for s in starts if s])==1
            job=next(s for s in starts if s)
            assert job['rate']==3600 and job['at']==tm
        sid=job['sid']
        deny('boss','disconnect',id=2,version=v)
        deny('boss','remove',id=2,version=v,confirmLinked=True)
        deny('a','settle',sid=sid,revision=1)
        with patch.object(app,'now',return_value=tm+15750):
            request('b','pause',sid=sid,revision=1)
            deny('boss','remove',id=2,version=v,confirmLinked=True)
            deny('b','resume',sid=sid,revision=1)
            before=request('b','state')
            renamed=request('boss','rename',id=2,version=v,alias='  雪　 松Ｂ   ')
            assert renamed['people'][1]['alias']=='雪 松B'
            deny('boss','rename',id=2,version=v,alias='旧版本')
            v=renamed['version']
            for dup in ('雪松b','雪 松 b','雪　松Ｂ'):
                deny('boss','add',version=v,alias=dup)
                deny('boss','rename',version=v,id=1,alias=dup)
            after=request('b','state')
            assert all(before[k]==after[k] for k in ('plan','member','live','passed','logs'))
            assert after['people'][1]['alias']=='雪 松B'
        with patch.object(app,'now',return_value=tm+12000):deny('b','resume',sid=sid,revision=2)
        with patch.object(app,'now',return_value=tm+125750):request('b','resume',sid=sid,revision=2)
        v=request('boss','rate',id=2,version=v,rate=5100)['version']
        with patch.object(app,'now',return_value=tm+186400):
            s=request('b','settle',sid=sid,revision=3,sec=2000,cents=50000)
            rec=s['logs'][0]
            assert rec['sec']==76 and rec['pauses']==1 and rec['cents']==76
            deny('b','settle',sid=sid,revision=3)
        deny('b','approve',id=rec['id'])
        request('boss','approve',id=rec['id'])
        assert request('b','state')['logs'][0]['approved']
        assert not request('a','state')['logs']
        assert request('boss','team')['logs'][0]['approved']
        assert rec['alias']=='雪 松B'
        v=request('boss','rename',id=2,version=v,alias='新芽')['version']
        assert request('boss','team')['logs'][0]['alias']=='雪 松B'
        assert request('b','state')['people'][1]['alias']=='新芽'
        request('boss','coach',topic='staffing',question='NEVER_SEND_THIS')
        request('b','coach',topic='lesson',lesson=0)
        assert len(calls)==2 and not any(s in ''.join(calls) for s in ['NEVER_SEND_THIS','小禾','小满','新芽','雪 松B','C01','C02',sid,token])
        deny('b','coach',topic='staffing')
        v=request('boss','disconnect',id=2,version=v)['version']
        inv=request('boss','invite',id=2,version=v)['invitation']
        a=request('a','claim',token=inv);assert not a['logs'] and not a['passed']
        assert request('b','state')['logs'][0]['sec']==76
        v=a['version']
        added=request('boss','add',version=v)
        s=request('boss','remove',id=added['newId'],version=added['version'])
        assert len(s['people'])==20
        created=request('boss','add',alias='晴空·C-01',rate=4201,version=s['version'])
        staff=created['people'][-1]
        assert staff['id']==created['newId'] and staff['id']>added['newId']
        assert staff['alias']=='晴空·C-01' and staff['rate']==4201 and not any(staff['avail'])
        invite=request('boss','invite',id=staff['id'],version=created['version'])
        removed=request('boss','remove',id=staff['id'],version=invite['version'])
        deny('c','claim',token=invite['invitation'])
        deny('boss','rename',version=removed['version'],id=staff['id'],alias='不可恢复')
        v=removed['version']
        deny('boss','remove',id=2,version=v)
        for invalid in (False,1,'true',None):
            deny('boss','remove',id=2,version=v,confirmLinked=invalid)
        removed=request('boss','remove',id=2,version=v,confirmLinked=True)
        assert len(removed['people'])==19 and 2 not in removed['plan']
        assert not request('a','state')['member']
        assert request('b','state')['logs'][0]['alias']=='雪 松B'
        assert request('boss','team')['logs'][0]['approved']
        reused=request('boss','add',alias='新芽',version=removed['version'])
        assert reused['people'][-1]['rate']==3600 and reused['newId']>staff['id']
        assert reused['people'][-1]['alias']=='新芽' and not reused['people'][-1]['linked']
        assert reused['newId'] not in reused['plan']
        one=request('boss','invite',id=reused['newId'],version=reused['version'])
        assert request('a','claim',token=one['invitation'])['member']==reused['newId']
        v=request('boss','state')['version']
        def concurrent_add(index):
            try:return request('boss','add',alias=['蓝海','蓝 海'][index],version=v)['newId']
            except ValueError:return None
        with ThreadPoolExecutor(max_workers=2) as pool:
            assert len([r for r in pool.map(concurrent_add,range(2)) if r])==1
        # Startup frees display names left on disabled rows from older releases.
        db=sqlite3.connect(dbpath)
        db.row_factory=sqlite3.Row
        try:
            with db:
                db.execute("UPDATE p34_people SET alias='归来' WHERE id=2")
                app.init(db)
        finally:db.close()
        back=request('boss','add',version=request('boss','state')['version'],alias='归来')
        assert back['people'][-1]['alias']=='归来' and back['newId']>reused['newId']
    print('PASS alias validation, custom pay, rename during pause, single-step staff removal, invitation invalidation, archived logs, stale writes, name reuse and upgrade')
    print('PASS claims, role boundaries, stale state, consent, training, duplicate starts, pause, rate snapshot, 76s = CNY 0.76, confirmation, account isolation, removal, masked AI context')
if __name__=='__main__':test()

