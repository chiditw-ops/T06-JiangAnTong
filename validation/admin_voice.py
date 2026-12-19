"""Isolated browser integration. Browser speech callbacks are simulated, audio hardware is not used."""
import os, secrets, socket, subprocess, sys, tempfile, threading, time
from pathlib import Path
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root))
with tempfile.TemporaryDirectory() as data:
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port=sock.getsockname()[1]
    os.environ.update(T06_PORT=str(port),T06_NO_AI='1',T06_DATA_DIR=data,T06_PUBLIC_URL='',
                      T06_ADMIN_PASSWORD=secrets.token_urlsafe(24),JAT_TEST_BASE='http://127.0.0.1:'+str(port))
    import server
    server.init()
    svc=server.uvicorn.Server(server.uvicorn.Config(server.app,host='127.0.0.1',port=port,log_level='error',access_log=False))
    thread=threading.Thread(target=svc.run,daemon=True)
    thread.start()
    try:
        for _ in range(100):
            if svc.started:break
            time.sleep(.05)
        assert svc.started
        subprocess.run(['node',str(root/'validation/admin_voice.cjs')],check=True,timeout=145)
    finally:
        svc.should_exit=True
        thread.join(10)
