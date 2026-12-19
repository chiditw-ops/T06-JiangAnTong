"""Real server test, private ephemeral database; AI disabled. Run from any directory."""
from pathlib import Path
import sys,os,tempfile,threading,subprocess,socket,time
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root))
with tempfile.TemporaryDirectory() as folder:
    with socket.socket() as s:
        s.bind(('127.0.0.1',0))
        port=s.getsockname()[1]
    os.environ.update(T06_NO_AI='1',T06_DATA_DIR=folder,T06_PORT=str(port),TEST33='http://127.0.0.1:'+str(port)+'/33/',T06_PUBLIC_URL='')
    import server,uvicorn
    server.init()
    instance=uvicorn.Server(uvicorn.Config(server.app,host='127.0.0.1',port=port,log_level='warning',access_log=False))
    thread=threading.Thread(target=instance.run,daemon=True);thread.start()
    try:
        for n in range(80):
            if instance.started:break
            time.sleep(.1)
        subprocess.run(['node',str(root/'validation/33-online.cjs')],check=True)
    finally:
        instance.should_exit=True;thread.join(timeout=10)

