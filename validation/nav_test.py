import os,socket,sys,threading,time,subprocess,secrets,tempfile,shutil, pathlib
cwd=pathlib.Path(__file__).resolve().parent
root=cwd.parent
sys.path.insert(0,str(root))
with tempfile.TemporaryDirectory(prefix="t06-layout-") as tmp, socket.socket() as s:
 s.bind(('127.0.0.1',0));port=s.getsockname()[1];s.close()
 os.environ.update(T06_PORT=str(port),T06_DATA_DIR=tmp,T06_PUBLIC_URL='',T06_ADMIN_PASSWORD=secrets.token_urlsafe(18),T06_NO_AI='1',T06_LOCAL_SPEECH='0',NAV_SHOTS=tmp,NAV_ORIGIN='http://127.0.0.1:'+str(port))
 import server
 server.init()
 svc=server.uvicorn.Server(server.uvicorn.Config(server.app,host='127.0.0.1',port=port,log_level='error',access_log=False))
 t=threading.Thread(target=svc.run,daemon=True);t.start()
 try:
  for _ in range(200):
   if svc.started:break
   time.sleep(.05)
  assert svc.started
  subprocess.run(['node',str(cwd/'nav_test.cjs'),*sys.argv[1:]],check=True,timeout=140)
 finally:svc.should_exit=True;t.join(5)
