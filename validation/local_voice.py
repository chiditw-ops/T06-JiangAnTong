"""Windows end-to-end test with synthetic Mandarin audio. Does not open a physical microphone."""
import os, socket, subprocess, sys, tempfile, threading, time, wave, base64, json
from pathlib import Path
from types import SimpleNamespace

root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root))
import local_speech
if not local_speech.available():
    raise SystemExit("Requires Windows with the zh-CN desktop speech recognizer and dictation grammar.")
synthesize=r"""
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Speech
$zh=[System.Globalization.CultureInfo]::GetCultureInfo('zh-CN')
$v=New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
    $v.SelectVoiceByHints([System.Speech.Synthesis.VoiceGender]::Female,[System.Speech.Synthesis.VoiceAge]::Adult,0,$zh)
    $fmt=New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000,[System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,[System.Speech.AudioFormat.AudioChannel]::Mono)
    $v.SetOutputToWaveFile($env:JAT_SYNTHETIC_WAV,$fmt)
    $v.Speak('请问早餐几点开始')
    $v.SetOutputToNull()
} finally {$v.Dispose()}
"""
with tempfile.TemporaryDirectory() as folder:
    wav=Path(folder)/'sample.wav'
    os.environ['JAT_SYNTHETIC_WAV']=str(wav)
    subprocess.run(['powershell.exe','-NoProfile','-NonInteractive','-Command',synthesize],check=True,timeout=15)
    with wave.open(str(wav),'rb') as w:
        assert (w.getnchannels(),w.getframerate(),w.getsampwidth())==(1,16000,2)
        raw=w.readframes(w.getnframes())
    msg={'pcm':base64.b64encode(raw).decode('ascii')}
    ctx=SimpleNamespace(ip='127.0.0.1',local_speech=True)
    text=local_speech.transcribe(ctx,msg)['text']
    print('Windows local transcription:',json.dumps(text,ensure_ascii=True),flush=True)
    assert '早餐' in text or '几点' in text
    for data,local in [(msg,False),({'pcm':'!!!!'},True),({'pcm':'abcd'},True),({'pcm':'a'*768004},True)]:
        try:local_speech.transcribe(SimpleNamespace(ip=ctx.ip,local_speech=local),data)
        except (PermissionError,ValueError):continue
        raise AssertionError('invalid audio or remote request accepted')
    print('PASS invalid payloads and loopback boundary',flush=True)
    if '--ui' not in sys.argv:sys.exit(0)
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port=sock.getsockname()[1]
    # Pad both ends to tolerate device startup. No microphone hardware is selected.
    with wave.open(str(wav),'wb') as w:
        w.setparams((1,2,16000,0,'NONE','not compressed'))
        w.writeframes(b'\0'*16000+raw+b'\0'*160000)
    os.environ.update(T06_PORT=str(port),T06_NO_AI='1',T06_DATA_DIR=folder,T06_PUBLIC_URL='',
                      JAT_TEST_BASE='http://127.0.0.1:'+str(port),JAT_AUDIO_MS=str(len(raw)//32+1900))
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
        subprocess.run(['node',str(root/'validation/local_voice.cjs')],check=True,timeout=65)
    finally:
        svc.should_exit=True
        thread.join(8)
