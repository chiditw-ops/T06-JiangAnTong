"""Search acceptance checks. Requires Playwright for Python and Chromium. Test data only."""
import os, sys, time, socket, threading, tempfile, json
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import uvicorn
def main():
    with tempfile.TemporaryDirectory() as tmp:
        with socket.socket() as sock:
            sock.bind(('127.0.0.1',0))
            port=sock.getsockname()[1]
        os.environ.update(T06_PORT=str(port),T06_DATA_DIR=tmp,T06_NO_AI='1',T06_PUBLIC_URL='')
        import server
        server.init()
        sent=[]
        def test_provider(uid,ip,system,prompt):
            sent.append(prompt)
            if prompt=='离线':raise RuntimeError('AI 暂时无法连接')
            return json.dumps({'keys':['hours','letter'],'reason':'查看工时单，写一封未来的信。'},ensure_ascii=False)
        server.PROVIDER.complete=test_provider
        app=uvicorn.Server(uvicorn.Config(server.app,host='127.0.0.1',port=port,access_log=False,log_level='error'))
        th=threading.Thread(target=app.run,daemon=True)
        th.start()
        try:
            for _ in range(100):
                if app.started:break
                time.sleep(.1)
            url=server.LOCAL
            assert app.started
            with sync_playwright() as pw:
                b=pw.chromium.launch(executable_path=os.environ.get('CHROME_EXE'),headless=True)
                p=b.new_page(viewport={'width':320,'height':790})
                q=b.new_page()
                errors=[]
                for pg in (p,q):
                    pg.on('pageerror',lambda e:errors.append(str(e)))
                    pg.set_default_timeout(8000)
                    pg.goto(url)
                    pg.wait_for_selector('#stats a')
                def api(p,area,op,d):
                    return p.evaluate("([a,op,d])=>T06.request(a,op,d)",[area,op,d])
                store=api(p,'30','save',dict(name='杏溪杂货',where='门口，周六上午',category='market',products=[dict(name='柚子茶',cents=1300)],active=False))['shop']
                sample=api(p,'31','sample',dict(index=0))
                sample['answers'][0]='杏溪小馆'
                doc=api(p,'31','save',{k:sample[k] for k in ['answers','rates','issue']})
                for t in ['杏溪','柚子茶','我的报告','我的店铺']:
                    assert not api(q,'auth','search',dict(q=t))['personal']
                    assert api(p,'auth','search',dict(q=t))['personal']
                print('PASS private result isolation, shop and report name, product lookup')
                def search(t,ai=False):
                    p.fill('#query',t)
                    p.click('#ask' if ai else '#localOnly')
                    p.wait_for_selector('#result[aria-busy=false]')
                    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
                search('杏溪')
                assert p.locator('#matches a').count()==2
                assert p.locator('#matches a[href="/30/#mine='+store['id']+'"]').count()
                assert p.locator('#matches a[href="/31/#report/'+doc['id']+'"]').count()
                assert not sent
                search('13800000000',True)
                assert not sent and '未发给 AI' in p.inner_text('#answer')
                search('想查工时再写信',True)
                assert sent==['想查工时再写信']
                assert p.locator('.primaryHit').count()==2
                search('离线',True)
                assert 'AI 未完成' in p.inner_text('#rtitle')
                print('PASS keyword-only, sensitive-input block, no saved records in prompt, fallback and multi-target search')
                search('行李寄存')
                p.locator('a[href*="guide=bags"]').click()
                p.wait_for_selector('[data-key=bags]')
                p.goto(url+'/33/?view=mail')
                p.wait_for_selector('#mailList',state='attached')
                for key in ['rota','learn','hours']:
                    p.goto(url+'/34/?from='+key+'#'+key)
                    p.wait_for_function("()=>!location.hash")
                    p.wait_for_selector('#view h1')
                assert not errors,errors
                print('PASS 320px, handbook, encrypted mailbox and 3 roster routes')
                b.close()
        finally:
            app.should_exit=True
            th.join(5)
if __name__=='__main__':main()

