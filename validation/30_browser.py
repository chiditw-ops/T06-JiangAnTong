"""Run an actual isolated app and browser. No credentials, no external calls."""
from pathlib import Path
import os,socket,subprocess,sys,tempfile,time,urllib.request
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory(prefix='v4test30') as folder:
    with socket.socket() as check:
        check.bind(('127.0.0.1',0));port=check.getsockname()[1]
    env={**os.environ,"T06_DATA_DIR":folder,"BASE":f"http://127.0.0.1:{port}","T06_NO_AI":"1","T06_PUBLIC_URL":""}
    server=subprocess.Popen([sys.executable,'-u',str(root/'server.py'),'--no-browser','--port',str(port)],cwd=root,env=env)
    try:
        for _ in range(70):
            if server.poll() is not None:raise RuntimeError('server startup failed')
            try:
                with urllib.request.urlopen(env['BASE']+'/healthz',timeout=.35):break
            except OSError:time.sleep(.25)
        subprocess.run(['node',str(root/'validation/30.cjs')],env=env,check=True)
    finally:
        server.terminate();server.wait(timeout=8)

