"""Optional on-device Mandarin dictation for a Windows loopback session.

The input is raw, little-endian 16-bit mono PCM at 16 kHz. No browser data
is interpolated into PowerShell source. Audio is read from stdin into RAM.
"""
import base64
import binascii
from functools import lru_cache
import os
from pathlib import Path
import subprocess
import threading

from engine import allow

_LIMIT = 18 * 16000 * 2
_slot = threading.BoundedSemaphore(1)
_INIT = r"""
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$zh = [System.Globalization.CultureInfo]::GetCultureInfo('zh-CN')
$engine = New-Object System.Speech.Recognition.SpeechRecognitionEngine($zh)
$engine.LoadGrammar((New-Object System.Speech.Recognition.DictationGrammar))
"""
_TRANSCRIBE = r"""
try {
    $data = [Convert]::FromBase64String([Console]::In.ReadToEnd())
    $stream = New-Object System.IO.MemoryStream
    $stream.Write($data,0,$data.Length)
    $padding = New-Object byte[] 16000
    $stream.Write($padding,0,$padding.Length)
    $stream.Position = 0
    $fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000,[System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,[System.Speech.AudioFormat.AudioChannel]::Mono)
    $engine.SetInputToAudioStream($stream,$fmt)
    $engine.InitialSilenceTimeout = [TimeSpan]::FromSeconds(18)
    $variants = @('')
    for ($i = 0; $i -lt 16; $i++) {
        $result = $engine.Recognize()
        if ($null -eq $result) {break}
        if (!$result.Text) {continue}
        $next = @()
        foreach ($prefix in $variants) {$next += $prefix + $result.Text}
        foreach ($alternate in $result.Alternates) {
            if ($next.Count -ge 10) {break}
            $candidate = $variants[0] + $alternate.Text
            if ($next -notcontains $candidate) {$next += $candidate}
        }
        $variants = $next
    }
    [Console]::Write([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($variants -join [char]10))))
} finally {
    $engine.Dispose()
    if ($stream) {$stream.Dispose()}
}
"""


def _run(program, payload, timeout):
    executable = Path(os.environ['SystemRoot']) / 'System32/WindowsPowerShell/v1.0/powershell.exe'
    proc = subprocess.run([str(executable), '-NoProfile', '-NonInteractive', '-Command', _INIT + program],
                          input=payload, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                          timeout=timeout, creationflags=subprocess.CREATE_NO_WINDOW, check=True)
    return proc.stdout.strip()


@lru_cache(maxsize=1)
def available():
    if os.name != 'nt' or os.getenv('T06_LOCAL_SPEECH') == '0':
        return False
    try:
        return _run("\n$engine.Dispose()\n[Console]::Write('OK')", b'', 6) == b'OK'
    except (OSError, subprocess.SubprocessError, KeyError):
        return False


def transcribe(ctx, data):
    if not ctx.local_speech:
        raise PermissionError('本机离线识别仅在已启用该功能的 Windows 本机使用。')
    pcm = data.get('pcm')
    if set(data) != {'pcm'} or not isinstance(pcm, str) or len(pcm) > 4 * ((_LIMIT + 2) // 3):
        raise ValueError('每次录音最长 18 秒，请分段录入。')
    try:
        audio = base64.b64decode(pcm, validate=True)
    except (ValueError, binascii.Error):
        raise ValueError('无法读取这段录音，请重试。') from None
    if not 3200 <= len(audio) <= _LIMIT or len(audio) % 2:
        raise ValueError('录音过短或格式无效，请重试。')
    if not allow(('speech', ctx.ip), 36, 60) or not _slot.acquire(False):
        raise RuntimeError('本机识别正忙，请稍后再试。')
    try:
        encoded = _run(_TRANSCRIBE, pcm.encode('ascii'), 25)
        result = base64.b64decode(encoded, validate=True).decode('utf-8').strip()
    except (OSError, subprocess.SubprocessError, ValueError, binascii.Error, KeyError):
        raise RuntimeError('本机识别暂不可用，请切换至浏览器识别或改用键盘。') from None
    finally:
        _slot.release()
    if not result:
        raise ValueError('本机没有听清，请靠近麦克风重说。')
    candidates = [v.strip()[:1200] for v in result.splitlines() if v.strip()]
    # Present close matches first so a single homophone can be corrected quickly.
    primary = candidates[0]
    def difference(line):
        return abs(len(primary)-len(line)) + sum(a!=b for a,b in zip(primary,line))
    return {'text': primary, 'alternatives': sorted(candidates[1:10], key=difference)}
