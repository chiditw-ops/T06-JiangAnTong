"""Real capsule UI, temporary database and no physical NFC or model access."""
import os
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import threading
import time

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
with tempfile.TemporaryDirectory(prefix="t06-nfc-") as folder:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    os.environ.update(T06_DATA_DIR=folder, T06_NO_AI="1", T06_PORT=str(port),
                      T06_PUBLIC_URL="", T06_LOCAL_SPEECH="0",
                      TEST_NFC33=f"http://127.0.0.1:{port}/33/")
    import server
    import uvicorn
    server.init()
    service = uvicorn.Server(uvicorn.Config(server.app, host="127.0.0.1", port=port,
                                            log_level="warning", access_log=False))
    worker = threading.Thread(target=service.run, daemon=True)
    worker.start()
    try:
        for _ in range(180):
            if service.started:
                break
            time.sleep(.05)
        if not service.started:
            raise RuntimeError("Isolated test service failed to start.")
        subprocess.run(["node", str(root / "validation/nfc-ui.cjs")],
                       cwd=root, check=True, timeout=210)
    finally:
        service.should_exit = True
        worker.join(timeout=10)
