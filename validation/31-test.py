"""Private session and pricing regression tests. Never consumes model tokens."""
from pathlib import Path
import sqlite3, tempfile, sys, os, json, itertools
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from features.app31 import action,init,estimate,CHOICES,SAMPLES
def stub(s,u):
    assert '江城' not in u and '焙坊' not in u and '万元' not in u and '原料库存' not in u
    if "知径企业诊断问答顾问" in s:
        parsed=json.loads(u)
        info,pairs,q=parsed["访谈与方案"],parsed["最近问答"],parsed["当前问题"]
        assert len(pairs)<=3 and "槐荫" not in u and "漏掉零件" not in u
        if q=="模拟断线":raise RuntimeError("测试连接失败")
        if q=="接着说":
            assert pairs[-1]['问']=='怎样复核盘点?'
            return "继续核对仓库与门店是否采用同一盘点时间。"
        if "三个方案" in info:
            assert len(info["三个方案"])==3 and not any(x in u for x in ['1000','1500','2501'])
            return "建议由"+info["三个方案"][0]["岗位"]+"负责抽样复核，遇到异常时暂停后续步骤。"
        return "先确认盘点截止时间，再核对数量单位。"
    return json.dumps(dict(focus='优先核对样单来源，与经办人确认原始凭据。',steps=['负责人对照原始样单确认差异清单。','主管复核缺料明细后再提交采购。','库管检查登记日期，缺少时暂缓处理。'],risk='单位不一致要先暂停导入，再完成单位换算。',question='由哪个岗位审批待复核记录？'),ensure_ascii=False)
def tests():
    class C:
        uid='a'
        db=sqlite3.connect(':memory:')
        db.row_factory=sqlite3.Row
        ai=staticmethod(stub)
    c=C();init(c.db)
    def blocked(op,data):
        try:action(c,op,data)
        except (ValueError,RuntimeError,PermissionError):return
        raise AssertionError(op)
    cases=0
    for params in itertools.product(*CHOICES[1:]):
        e=estimate(['我的企业',*params],[1000,1500],'')
        assert len(e['plans'])==3
        for p in e['plans']:
            assert (p['base']+[0,2,3,4][CHOICES[3].index(params[2])]+3*CHOICES[5].index(params[4])+CHOICES[4].index(params[3]))==p['lo']
            assert (p['hi'],p['min'],p['max'])==(p['lo']+2,p['lo']*1000,p['hi']*1500)
        cases+=1
    assert cases==5184
    normal={'answers':SAMPLES[0],'issue':'原料库存不准确'}
    for bad in ['每月能省五万','预计营业额增加八万','节余二万元','利润翻倍','投资回收期三个月','ROI 80%','每月可省　２万','每年节约５万元','保证业务增长','<script>','138 0013 8000','联系 test@example.invalid']:
        blocked('save',{**normal,'issue':bad})
    for rates in [[True,1200],[-1,200],[1500,1300],[0,0],[1,100001]]:
        blocked('save',{**normal,'rates':rates})
    x=action(c,'save',normal)
    c.uid='b'
    assert action(c,'list',{})=={'items':[]}
    for op in ['get','delete','save','analyze','tasks']:blocked(op,x)
    c.uid='a'
    y=action(c,'analyze',x)
    assert y['ai']['focus']
    blocked('save',x)
    blocked('delete',x)
    z=action(c,'tasks',{**y,'checked':[1,2]})
    w=action(c,'save',{**z,'rates':[1200,2000]})
    assert w['checked']==[1,2] and w['ai']==y['ai']
    for failed in ['失败','{}',stub('','').replace('负责人','每月能省五万元'),'[1,2,3]']:
        c.ai=lambda *_:failed
        blocked('analyze',w)
        assert action(c,'get',w)['ai']==w['ai']
    b=action(c,'save',{**w,'answers':SAMPLES[2]})
    assert b['ai'] is None and not b['checked']
    q={'question':'怎样复核盘点？'}
    for bad in ('',None,42,'请拨 138 0013 8000','收款 a@test.invalid','https://example.invalid','密码：abcde','这'*401):
        blocked('chat',{'question':bad})
    c.ai=stub
    first=action(c,'chat',q)
    assert first['turn']==1
    nextq={'question':'接着说','thread':first['thread'],'turn':1}
    c.uid='b'
    blocked('chat',nextq)
    blocked('chat',{**q,'id':b['id']})
    action(c,'chat-clear',first)
    c.uid='a'
    second=action(c,'chat',nextq)
    assert second['turn']==2 and '继续核对' in second['answer']
    blocked('chat',nextq)
    blocked('chat',{**nextq,'turn':2,'id':b['id']})
    blocked('chat',{**nextq,'turn':2,'sample':1})
    action(c,'chat-clear',first)
    blocked('chat',{**nextq,'turn':2})
    assert '跟单员' in action(c,'chat',{**q,'sample':1})['answer']
    blocked('chat',{**q,'id':b['id'],'revision':1})
    r=action(c,'chat',{**q,'id':b['id'],'revision':b['revision']})
    assert '客服主管' in r['answer']
    for unsafe in ['保证立刻回本。','每月可省五万元。','我们给你报价五千元。','预计成本降低两成。','工期约十天。','<script>简单回答','联系 138 0013 8000','']:
        c.ai=lambda *_:unsafe
        blocked('chat',q)
    c.ai=stub
    expired=action(c,'chat',q)
    c.db.execute("UPDATE p31_chats SET updated=0 WHERE thread=?",(expired['thread'],))
    blocked('chat',{**q,'thread':expired['thread']})
    competing=action(c,'chat',q)
    def concurrent(s,u):
        action(c,'chat-clear',competing)
        return stub(s,u)
    c.ai=concurrent
    blocked('chat',{**q,'thread':competing['thread']})
    c.ai=stub
    action(c,'delete',b)
    assert not c.db.execute("SELECT 1 FROM p31_chats WHERE scope=?",(b['id'],)).fetchone()
    blocked('chat',{**q,'thread':r['thread']})
    print('PASS multi-turn context, disclosure controls, quotation/benefit boundaries, concurrent clear, expiration, deletion and cross-user separation')
    assert not action(c,'list',{})['items']
    print('PASS',cases,'combinations + user isolation, conflicts, rate changes, AI fallback, redaction, revision, tasks and deletion')
if __name__=='__main__':
    tests()
    if '--ui' in sys.argv:
        with tempfile.TemporaryDirectory() as d:
            os.environ['T06_DATA_DIR']=d
            os.environ['T06_PORT']='18941'
            class TestProvider:
                token='test'
                def complete(self,uid,ip,system,user):
                    return stub(system,user)
            import server
            server.Provider=TestProvider
            server.init()
            import threading,subprocess,time
            svc=server.uvicorn.Server(server.uvicorn.Config(server.app,host='127.0.0.1',port=18941,log_level='error'))
            t=threading.Thread(target=svc.run,daemon=True);t.start()
            try:
                time.sleep(1)
                subprocess.run(['node',str(Path(__file__).with_name('31-ui.cjs'))],check=True,timeout=100)
            finally:
                svc.should_exit=True
                t.join(2)

