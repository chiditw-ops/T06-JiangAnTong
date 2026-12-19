"""Offline unit and integration checks with isolated synthetic records. No API access."""
from pathlib import Path
import datetime,itertools,json
import tempfile,sqlite3,random,os,sys
from types import SimpleNamespace
from unittest.mock import patch
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from features import app34 as app

def test_stability():
    db=sqlite3.connect(':memory:')
    db.row_factory=sqlite3.Row
    app.init(db)
    before=json.loads(app.roster(db)['plan'])
    avail=app.availability(db)
    assert len(set(before))==len(avail)==20
    for slot,person in enumerate(before):
        updated={p:bits.copy() for p,bits in avail.items()}
        updated[person][slot]=False
        after=app.stable_schedule(updated,before,{},set())
        assert -1 not in after and all(updated[p][k] for k,p in enumerate(after))
        assert [i for i in range(28) if before[i]!=after[i]]==[slot]
    db.close()
    rng=random.Random(3434)
    for run in range(100):
        old={i:[rng.random()<.60 for _ in range(28)] for i in range(1,5)}
        previous=app.schedule(old)
        avail={i:[rng.random()<.45 for _ in range(28)] for i in old}
        # Compare with exhaustive enumeration on a four-person test shop.
        pinned={k:i for k,i in enumerate(previous) if i in avail and avail[i][k] and rng.random()<.4}
        after=app.stable_schedule(avail,previous,pinned,{1,4})
        for start in range(0,28,4):
            options=[[pinned[k]] if k in pinned else [-1]+[i for i in avail if avail[i][k]]
                     for k in range(start,start+4)]
            def score(day):
                return sum(p!=-1 for p in day),sum(p!=-1 and p==previous[start+j] for j,p in enumerate(day))
            legal=[day for day in itertools.product(*options) if len(set(day)-{-1})==sum(p!=-1 for p in day)]
            actual=tuple(after[start:start+4])
            assert actual in legal and score(actual)==max(map(score,legal))
    print('PASS 28/28 one-slot absences change one shift only; 700 daily comparisons with exhaustive constrained optimum')

def test_handover():
    monday=int(datetime.datetime(2026,12,21,8,10,tzinfo=app.ZONE).timestamp()*1000)
    with tempfile.TemporaryDirectory() as d,patch.object(app,'now',return_value=monday) as wall:
        path=Path(d)/'isolated.db'
        def connect():
            db=sqlite3.connect(path)
            db.row_factory=sqlite3.Row
            return db
        def req(who,op='state',**data):
            db=connect()
            try:
                with db:
                    if 'version' not in data:data['version']=app.roster(db)['version']
                    return app.action(SimpleNamespace(db=db,user=who,uid=who,admin=who=='boss'),op,data)
            finally:db.close()
        def denied(*a,**kw):
            try:req(*a,**kw)
            except (PermissionError,ValueError):return
            raise AssertionError((a,kw))
        def link(who,pid,train=True):
            token=req('boss','invite',id=pid)['invitation']
            req(who,'claim',token=token)
            if train:
                for i,answer in enumerate([1,0,1]):req(who,'lesson',stage=i,choice=answer)
        def offer(slot=0,target=5):
            shift=req('boss')['shiftAt'][slot]
            s=req('boss','swapInvite',slot=slot,target=target,shiftAt=shift)
            assert s['swapId']==s['swaps'][0]['id'] and s['swaps'][0]['shiftAt']==shift
            return s['swapId']
        db=connect()
        with db:
            app.init(db)
            db.execute('DROP TABLE p34_swaps')  # synthetic database without the new table
            prior=app.roster(db)['plan']
            app.init(db)
            assert app.roster(db)['plan']==prior
        db.close()
        state=req('boss')
        assert state['slotStatus']==['draft']*28 and not state['ready']
        original=state['plan']
        assert original[0]==4 and all(not ids for ids in state['candidates'])
        link('a',4)
        link('b',5,False)
        link('c',1)
        denied('boss','swapInvite',slot=0,target=5)
        denied('boss','swapInvite',slot=0,target=1)
        for i,answer in enumerate([1,0,1]):req('b','lesson',stage=i,choice=answer)
        s=req('boss')
        assert 0 in s['ready'] and s['candidates'][0]==[5]
        assert 'candidates' not in req('a') and req('a')['slotStatus'][1]=='scheduled'
        denied('a','swapInvite',slot=0,target=5)
        denied('boss','swapInvite',slot=0,target=5,employeeView=True)
        for bad in (False,None,'0',28,-1):denied('boss','swapInvite',slot=bad,target=5)
        sid=offer()
        denied('boss','swapInvite',slot=0,target=5)
        denied('a','swapAccept',id=sid)
        denied('boss','swapAccept',id=sid)
        denied('b','swapWithdraw',id=sid)
        assert not req('c')['swaps'] and req('a')['swaps']==req('b')['swaps']
        assert all(not k.endswith('uid') for k in req('a')['swaps'][0])
        declined=req('b','swapDecline',id=sid)
        assert declined['plan']==original and declined['swaps'][0]['status']=='declined'
        denied('b','swapAccept',id=sid)
        sid=offer()
        req('boss','swapWithdraw',id=sid)
        assert req('b')['swaps'][0]['status']=='withdrawn' and req('boss')['plan']==original
        denied('b','swapAccept',id=sid)
        sid=offer()
        live=req('a','start')['live']
        assert req('b')['swaps'][0]['status']=='expired'
        ref={'sid':live['sid'],'revision':live['revision']}
        slots=next(p['avail'] for p in req('a')['people'] if p['id']==4)
        slots[0]=False
        for phase in ('working','paused'):
            denied('a','availability',id=4,avail=slots)
            denied('boss','availability',id=4,avail=slots)
            denied('boss','swapInvite',slot=0,target=5)
            locked=req('boss','auto')
            assert locked['locked']==[0] and locked['slotStatus'][0]=='active' and locked['plan']==original
            if phase=='working':
                ref['revision']=req('a','pause',**ref)['live']['revision']
        req('a','settle',**ref)
        sid=offer()
        prior=req('b')['version']
        req('boss','auto')
        denied('b','swapAccept',id=sid,version=prior)
        version=req('b')['version']
        def accept(n):
            try:req('b','swapAccept',id=sid,version=version);return True
            except ValueError:return False
        with ThreadPoolExecutor(max_workers=4) as pool:
            assert sum(pool.map(accept,range(4)))==1
        assigned=req('boss')['plan']
        assert assigned[0]==5 and assigned[1:]==original[1:]
        assert req('b')['confirmed']==[0] and req('a')['swaps'][0]['status']=='accepted'
        assert req('boss')['template']==original
        assert req('boss','auto')['plan']==assigned
        db=connect()
        with db:app.init(db)
        db.close()
        assert req('boss')['confirmed']==[0]
        # Cover is for this occurrence only. A running / paused shift retains
        # the assigned owner after 11:00 until settlement, even the next day.
        week=7*86400000
        start=monday-10*60000
        for k in range(28):
            base=start+k//4*86400000+k%4*app.SHIFT_MS
            assert app.shift_at(k,base-1)==base==app.shift_at(k,base+app.SHIFT_MS-1)
            assert app.shift_at(k,base+app.SHIFT_MS)==base+week
        denied('a','start')
        job=req('b','start')['live']
        assert job['kind']=='排班'
        wall.return_value=monday+500
        req('b','pause',sid=job['sid'],revision=1)
        wall.return_value=monday+86400000
        state=req('boss','auto')
        assert state['plan']==assigned and state['template']==original
        assert state['shiftAt'][0]==start and state['locked']==[0] and state['confirmed']==[0]
        denied('boss','availability',id=5,avail=[False]*28)
        req('b','resume',sid=job['sid'],revision=2)
        wall.return_value+=1600
        s=req('b','settle',sid=job['sid'],revision=3)
        assert s['logs'][0]['sec']==2 and s['logs'][0]['cents']==2
        assert s['plan']==original and not s['confirmed'] and not s['swaps'][0]['pinned']
        assert s['swaps'][0]['status']=='accepted' and s['shiftAt'][0]==start+week
        denied('boss','swapInvite',slot=0,target=5,shiftAt=start)
        sid=offer()
        wall.return_value=start+week+app.SHIFT_MS
        db=connect()
        assert not app.pending_count(db) and app.effective_plan(db)==original
        db.close()
        denied('b','swapAccept',id=sid)
        assert req('b')['swaps'][0]['status']=='expired'
        sid=offer()
        wall.return_value=start+2*week+app.SHIFT_MS-1
        assert req('b','swapAccept',id=sid)['plan']==assigned
        wall.return_value+=1
        assert req('boss')['plan']==original and not req('boss')['confirmed']
        sid=offer()
        assert req('b','swapAccept',id=sid)['plan']==assigned
        sid=offer(target=4)
        req('boss','disconnect',id=4)
        assert req('boss')['swaps'][0]['status']=='expired'
        link('new',4)
        assert not req('new')['swaps']
        denied('new','swapAccept',id=sid)
        s=req('boss','availability',id=5,avail=[False]*28)
        assert 0 not in s['confirmed'] and 5 not in s['plan']
        assert req('b')['swaps'][1]['status']=='accepted'
    print('PASS training, eligibility, dual-party records, decline, withdraw, expiry, lock during work/pause, concurrency, pinning, restart and account transfer')
    print('PASS one-time cover, unmodified recurring template, 28 shift boundaries, stale-date rejection and next-day paused settlement')

def test():
    test_stability()
    test_handover()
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
        facts=json.loads(calls[0])
        assert facts['仅预排数']==28 and facts['具备上岗条件数（含已开工）']==0
        assert facts['实际空缺数']==0 and facts['没有合格替班人选的已安排班次数']==28
        assert not any(facts['未开工且已安排班次的合格替班人数'].values())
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

