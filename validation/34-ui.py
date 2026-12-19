"""Isolated browser test. Python, FastAPI, uvicorn, Node.js, Playwright. No external model calls."""
from pathlib import Path
from tempfile import TemporaryDirectory
import os,socket,sys,threading,time,subprocess,secrets
from types import SimpleNamespace
base=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(base))
import uvicorn
def main():
    with TemporaryDirectory() as temp:
        with socket.socket() as s:
            s.bind(('127.0.0.1',0))
            port=s.getsockname()[1]
        pw=secrets.token_urlsafe(18)
        os.environ.update(T06_NO_AI='1',T06_DATA_DIR=temp,T06_PUBLIC_URL='',T06_PORT=str(port),T06_ADMIN_PASSWORD=pw)
        import server
        # Keep the browser test inside Monday's opening shift. Real elapsed
        # seconds advance normally, independent of the tester's local timezone.
        from datetime import datetime
        cafe=server.APPS['34']
        monday=int(datetime(2026,12,14,8,30,tzinfo=cafe.ZONE).timestamp()*1000)
        start=time.monotonic()
        cafe.now=lambda:monday+int((time.monotonic()-start)*1000)
        server.Provider=lambda: SimpleNamespace(token=True,complete=lambda uid,ip,sys_,user:'交接前确认画面，接班后请使用双向通话。')
        server.init()
        config=uvicorn.Config(server.app,host='127.0.0.1',port=port,access_log=False,log_level='warning')
        app=uvicorn.Server(config)
        worker=threading.Thread(target=app.run,daemon=True)
        worker.start()
        for _ in range(80):
            if app.started:break
            time.sleep(.1)
        try:subprocess.run(['node',str(base/'validation/34-ui.cjs')],check=True,env={**os.environ,'BASE':server.LOCAL,'PASS34':pw})
        finally:
            app.should_exit=True
            worker.join(5)
if __name__=='__main__':main()
