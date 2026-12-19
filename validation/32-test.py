import sys,tempfile,os,threading,subprocess,socket,time
from pathlib import Path
this=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(this))
with tempfile.TemporaryDirectory(dir=this/"validation") as p:
 with socket.socket() as sock:
  sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
 os.environ.update(T06_NO_AI='1',T06_PUBLIC_URL='',T06_ADMIN_PASSWORD=__import__('secrets').token_urlsafe(20),T06_DATA_DIR=p,T06_PORT=str(port),HOTEL_TEST_ORIGIN=f'http://127.0.0.1:{port}')
 import server,uvicorn
 server.init()
 srv=uvicorn.Server(uvicorn.Config(server.app,host='127.0.0.1',port=port,log_level='warning'))
 t=threading.Thread(target=srv.run,daemon=True);t.start()
 for _ in range(100):
  if srv.started:break
  time.sleep(.05)
 assert srv.started
 try:subprocess.run(['node',str(this/'validation/32-qa.cjs')],check=True)
 finally:srv.should_exit=True;t.join(5)
