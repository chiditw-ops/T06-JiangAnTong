/* Shared, opt-in voice entry. Choose the browser or a loopback-only speech service.
   Nothing is written to a business field until the user confirms the preview. */
// The same origin script is also the audio worklet, without blob or inline workers.
if (typeof AudioWorkletProcessor !== 'undefined' && typeof registerProcessor === 'function') {
  registerProcessor('jat-mono',class extends AudioWorkletProcessor {
    process(inputs) {
      const mono = inputs[0]?.[0];
      if (mono?.length) this.port.postMessage(mono);
      return true;
    }
  });
} else {
(() => {
  'use strict';
  if (window.JATDictation) return;
  const page = location.pathname.split('/')[1];
  const mic = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M9 22h6"/></svg>';
  const privateFields = new WeakSet();
  const supported = new Set(['text','search','textarea','tel','url','email','number','date','month','time','datetime-local']);
  const fields = new Map();
  let count = 0, scheduled = false;
  const isEnglish = () => /^en/i.test(document.documentElement.lang);
  const tr = (zh,en) => isEnglish() ? en : zh;
  const engine = () => window.SpeechRecognition || window.webkitSpeechRecognition;
  const canRecord = window.isSecureContext && window.top === window &&
    ['localhost','127.0.0.1','[::1]'].includes(location.hostname) &&
    navigator.mediaDevices?.getUserMedia && window.AudioContext && window.OfflineAudioContext;
  const sourceKey = 'jat.dictation.zh.source';
  let localReady = false, preferred = 'browser';
  try { if (localStorage.getItem(sourceKey) === 'local') preferred = 'local'; } catch {}
  const offerLocal = () => localReady && session?.lang === 'zh-CN';
  const useLocal = () => offerLocal() && session.source === 'local';

  function eligible(field) {
    const id = field.id;
    if (field.type === 'password' || /(?:password|one-time-code)/.test(field.autocomplete) ||
        /^(pass|again|invite|token|password|secret|otp|apiKey|api_key|oldPassword|newPassword|confirmPassword)$/i.test(id) ||
        /^(password|secret|otp|apiKey|api_key|invite|token)$/i.test(field.name) ||
        (page === '33' && ['paste','observed'].includes(id))) privateFields.add(field);
    return !privateFields.has(field) && supported.has(field.type) &&
      !field.readOnly && !field.closest('[data-no-dictation]');
  }
  function language(field) {
    if (/En$/.test(field.id) || field.placeholder?.startsWith('Reply in English')) return 'en-US';
    if (/Zh$/.test(field.id) || field.autocomplete === 'username') return 'zh-CN';
    const language = field.closest('[lang]')?.lang || document.documentElement.lang;
    return /^en/i.test(language) ? 'en-US' : 'zh-CN';
  }
  function label(field) {
    const ref = field.getAttribute('aria-labelledby');
    return (field.getAttribute('aria-label') || (ref && field.getRootNode().getElementById(ref)?.textContent)
      || field.labels?.[0]?.textContent || field.placeholder || '').trim().slice(0,56);
  }
  function isNumber(field) {
    return field.type === 'number' || ['decimal','numeric'].includes(field.inputMode);
  }
  function replace(field) {
    return isNumber(field) || ['date','month','time','datetime-local','tel','email','url'].includes(field.type);
  }

  // Chinese digits, units and point notation. Ambiguous formats stay uncommitted.
  function numeric(value) {
    let raw = value.normalize('NFKC').trim().replace(/\s+/g,'').replace(/^[¥￥]/,'')
      .replace(/[。.!！?？]$/,'').replace(/(?:人民币|元钱|元|块钱|块|字节|天|小时)$/,'')
      .replace(/[零〇一二三四五六七八九两幺]/g, c => '0012345678921'['零〇一二三四五六七八九两幺'.indexOf(c)])
      .replace(/点/g,'.');
    if (/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(raw)) raw = raw.replace(/,/g,'');
    if (/^\d+(?:\.\d+)?$/.test(raw)) return raw;
    const match = raw.match(/^([\d十百千万]+)(\.\d+)?$/);
    if (!match) return '';
    let num = '', section = 0, total = 0, previous = Infinity;
    for (const c of match[1]) {
      if (/\d/.test(c)) { num += c; continue; }
      const unit = {十:10,百:100,千:1000,万:10000}[c];
      if (unit === 10000) {
        if (total || !section && !num) return '';
        total = (section + Number(num)) * unit;
        previous = 10000;
        section = 0;
      } else {
        if (unit >= previous || (!num && unit !== 10)) return '';
        section += (num ? Number(num) : 1) * unit;
        previous = unit;
      }
      num = '';
    }
    if (num.length === 1 && previous > 10) return ''; // e.g. 一千二
    return String(total + section + Number(num)) + (match[2] || '');
  }
  function normalize(field, text) {
    const raw = text.trim();
    if (isNumber(field)) {
      const result = numeric(raw);
      if (!result || (field.inputMode === 'decimal' && !/^\d+(\.\d{1,2})?$/.test(result))) return '';
      if (field.type === 'number') {
        const test = field.cloneNode();
        test.value = result;
        if (!test.value || !test.validity.valid) return '';
      }
      return result;
    }
    if (['date','time','month','datetime-local'].includes(field.type)) {
      const x = raw.normalize('NFKC').replace(/年|月(?=\s*[\d一二三四五六七八九十])/g,'-')
        .replace(/[日号]\s*(?=.)/,'T').replace(/[日号月。]$/,'').replace(/点半/,'点30分')
        .replace(/点$/,'点00分').replace(/时|点|：/g,':').replace(/分$/,'')
        .replace(/\//g,'-').replace(/\s+/g,'')
        .replace(/[\d零〇一二三四五六七八九十两]+/g,n => numeric(n).padStart(2,'0'));
      const copy = field.cloneNode();
      copy.value = x;
      return copy.validity.valid ? copy.value : '';
    }
    if (field.type === 'url' || field.type === 'email') return raw.normalize('NFKC')
      .replace(/\s+/g,'').replace(/点/g,'.').replace(/斜杠/g,'/').replace(/冒号/g,':')
      .replace(/艾特/g,'@').replace(/[。.]$/,'');
    if (field.type === 'tel') return raw.normalize('NFKC').replace(/\s+/g,'').replace(/。$/,'');
    if (field.matches('.skuName,#staffAlias,#staffSearch,#biz,#name,#titleEn,#titleZh,[autocomplete=username]'))
      return raw.replace(/[。.]$/,'');
    return raw;
  }

  // Isolate the review UI from module styles, form listeners and nested dialogs.
  const host = document.createElement('jat-dictation');
  const panel = host.attachShadow({mode:'open'});
  panel.innerHTML = [
    '<dialog class="jat-panel" aria-labelledby="voiceTitle" aria-describedby="voiceTarget privacy">',
    '<header><div><h2 id="voiceTitle"></h2><p class="target" id="voiceTarget"></p></div>',
    '<button class="close" type="button" data-action="cancel">×</button></header>',
    '<div class="modes" role="group"><button type="button" data-lang="zh-CN" lang="zh-CN">普通话</button>',
    '<button type="button" data-lang="en-US" lang="en">English</button></div>',
    '<div class="sources" role="group" hidden><button type="button" data-source="browser"></button>',
    '<button type="button" data-source="local"></button></div>',
    '<div class="status"><span class="seal">',mic,'</span><p role="status" aria-atomic="true" id="feedback"></p></div>',
    '<progress id="duration" max="18" value="0" hidden></progress>',
    '<p class="preview" id="transcript" hidden></p><div id="choices" hidden></div><p class="privacy" id="privacy"></p>',
    '<footer><button type="button" data-action="keyboard"></button>',
    '<button type="button" class="primary" data-action="start" autofocus></button>',
    '<button type="button" data-action="stop" hidden></button>',
    '<button type="button" class="primary" data-action="fill" hidden></button></footer></dialog>'
  ].join('');
  document.body.append(host);
  const q = selector => panel.querySelector(selector);
  const button = action => q('[data-action="' + action + '"]');
  const dialog = q('dialog'), preview = q('.preview');
  let session = null, current = null, timer;
  function clearChoices() {
    q('#choices').hidden = true;
    q('#choices').replaceChildren();
  }
  function alternatives(text, others) {
    clearChoices();
    if (!Array.isArray(others) || !others.length) return;
    const choices = [...new Set([text,...others].filter(t => typeof t === 'string' && t.trim()))].slice(0,10);
    if (choices.length < 2) return;
    const container = q('#choices');
    const caption = document.createElement('small');
    caption.textContent = tr('听错了？可直接选择其他结果。','Choose a different transcript if needed.');
    container.append(caption);
    for (const option of choices) {
      const item = document.createElement('button');
      item.type = 'button';
      item.textContent = option;
      item.setAttribute('aria-pressed',String(option === text));
      item.onclick = () => {
        if (!session || current || !available()) return;
        for (const el of container.querySelectorAll('button')) el.setAttribute('aria-pressed',String(el===item));
        session.text = '';
        review(option);
      };
      container.append(item);
    }
    container.hidden = false;
  }
  function show(note, error = false) {
    q('#feedback').textContent = note;
    q('.status').dataset.error = String(error);
  }
  function options() {
    for (const el of panel.querySelectorAll('[data-lang]')) {
      el.setAttribute('aria-pressed', String(el.dataset.lang === session.lang));
      el.disabled = !!current;
    }
    q('.sources').hidden = !offerLocal();
    for (const el of panel.querySelectorAll('[data-source]')) {
      el.setAttribute('aria-pressed', String(el.dataset.source === session.source));
      el.disabled = !!current;
    }
  }
  function endRecognition(abort = true) {
    clearTimeout(timer);
    const rec = current;
    current = null;
    if (rec && abort) { try { rec.abort(); } catch {} }
    q('.status').dataset.live = 'false';
    q('#duration').hidden = true;
  }
  function close(focus = false) {
    if (!session) return;
    const field = session.field;
    session = null;
    endRecognition();
    if (dialog.open) dialog.close();
    clearChoices();
    preview.textContent = q('#voiceTarget').textContent = '';
    window.dispatchEvent(new Event('jat-dictation-close'));
    if (focus && field.isConnected) field.focus();
  }
  function available() {
    const f = session?.field;
    return !!f && f.isConnected && eligible(f) && f.getClientRects().length > 0 &&
      !f.matches(':disabled') && f.value === session.original;
  }
  function actions(mode) {
    const listening = mode === 'live', review = mode === 'review';
    button('start').hidden = listening || mode === 'fallback';
    button('start').textContent = review || mode === 'retry' ? tr('重说','Try again') : tr('开始聆听','Start listening');
    button('stop').hidden = !listening;
    button('stop').disabled = false;
    button('fill').hidden = !review;
    button('keyboard').hidden = review;
    button('keyboard').textContent = listening ? tr('取消','Cancel') : tr('改用键盘','Use keyboard');
    options();
  }
  function failed(reason, detail = '') {
    if (!session) return;
    endRecognition();
    const messages = {
      'missing': tr('此浏览器未提供语音识别。','Speech recognition is unavailable in this browser.'),
      'insecure': tr('麦克风需要 HTTPS 或本机地址。','A secure HTTPS connection or localhost is required.'),
      'not-allowed': tr('请在系统与浏览器设置中允许本站使用麦克风。','Allow microphone access in system and browser settings.'),
      'service-not-allowed': tr('语音服务未获授权，请检查浏览器设置。','Speech service permission denied. Check browser settings.'),
      'no-speech': tr('没有听清，请靠近麦克风再试。','No speech detected. Speak closer to the microphone.'),
      'network': tr('浏览器暂时连不上语音识别服务。麦克风正常时，可点「改用键盘」后按 Win + H 听写。','Cannot reach the speech service. If your microphone works, choose “Use keyboard” and press Win + H on Windows.'),
      'audio-capture': tr('未找到可用麦克风，请检查设备或占用情况。','No microphone is available. Check your input device.'),
      'language-not-supported': tr('当前设备不支持该语种，请切换语言。','Language unavailable. Try a different language.'),
      'timeout': tr('已停止聆听，请再试一次。','Listening timed out. Please try again.'),
      'aborted': tr('已停止聆听。','Listening stopped.')
    };
    actions(['missing','insecure'].includes(reason) ? 'fallback' : 'retry');
    preview.hidden = true;
    if (offerLocal() && !useLocal() && ['missing','network','service-not-allowed','unavailable'].includes(reason))
      return show(tr('浏览器语音暂不可用。可切换到「本机离线」识别普通话。','Browser speech is unavailable. Choose “Offline” for Mandarin.'),true);
    show(detail || messages[reason] || tr('语音服务暂时不可用。','Speech recognition is temporarily unavailable.'), true);
    if (useLocal()) return privacy();
    q('.privacy').textContent = tr('可改用键盘。Windows 可在输入框按 Win + H，手机可点键盘上的麦克风。系统听写也可能联网，请勿口述敏感信息。',
      'Use the keyboard or system dictation (Win + H on Windows, or the microphone on your phone keyboard). Dictation may also use online services. Avoid sensitive information.');
  }
  function privacy() {
    const note = q('.privacy');
    note.textContent = useLocal() ?
      tr('每次最多 18 秒。声音只发给这台电脑上的江岸通服务进行离线识别，不保存录音。核对后点「填入」，内容不会自动提交。',
         'Up to 18 seconds. Audio goes only to the offline service on this computer and is not saved. Review before inserting. Nothing is submitted automatically.') :
      tr('浏览器可能将语音发送至在线识别服务。本站不保存录音。核对后点「填入」，内容不会自动提交。',
      'Your browser may send audio to an online recognition service. This site stores no audio. Review before inserting. Nothing is submitted automatically.');
    if (page === '33' && ['answer','draft'].includes(session.field.id)) {
      const alert = document.createElement('b');
      alert.textContent = '语音识别发生在信件加密前。私密文字请用键盘输入，切勿说出口令。';
      note.prepend(alert);
    }
  }
  function configure() {
    clearChoices();
    session.source = offerLocal() ? preferred : 'browser';
    session.text = '';
    preview.hidden = true;
    preview.textContent = '';
    privacy();
    actions('ready');
    show(isNumber(session.field) ? tr('请说一个数值，如「三十五点五」。','Say one value, such as “35.5”.') :
      useLocal() ? tr('点「开始聆听」说普通话，说完点「停止聆听」。','Start listening, speak Mandarin and stop when done.') :
      tr('选好语言，点「开始聆听」后说话。','Choose your language, then start listening.'));
    if (!window.isSecureContext) failed('insecure');
    else if (!useLocal() && !engine()) failed('missing');
  }
  if (canRecord && window.T06) {
    T06.ready.then(me => {
      localReady = me.localSpeech === true;
      if (localReady && session && !current && !session.text) configure();
    }).catch(() => {});
  }
  function open(field) {
    if (session || !eligible(field) || field.matches(':disabled') || !field.getClientRects().length) return;
    const whole = replace(field), len = field.value.length;
    session = {
      field, original:field.value, lang:language(field), text:'',
      start:whole ? 0 : (field.selectionStart ?? len),
      end:whole ? len : (field.selectionEnd ?? len)
    };
    window.dispatchEvent(new Event('jat-dictation-open'));
    q('#voiceTitle').textContent = tr('语音输入','Voice input');
    q('#voiceTarget').textContent = label(field);
    q('.modes').setAttribute('aria-label', tr('识别语言','Recognition language'));
    q('.sources').setAttribute('aria-label',tr('识别方式','Recognition service'));
    q('[data-source=browser]').textContent = tr('浏览器','Browser');
    q('[data-source=local]').textContent = tr('本机离线','Offline');
    q('#duration').setAttribute('aria-label',tr('已录制秒数','Seconds recorded'));
    button('cancel').setAttribute('aria-label',tr('取消语音输入','Cancel voice input'));
    button('fill').textContent = tr('填入','Insert');
    button('stop').textContent = tr('停止聆听','Stop listening');
    configure();
    try { dialog.showModal(); } catch { close(true); return; }
    (button('start').hidden ? button('keyboard') : button('start')).focus();
  }
  function review(text) {
    endRecognition();
    if (!available()) return close();
    const {field,original,start,end} = session;
    let result = normalize(field,text);
    if (field.id === 'raw' && page === '30' && start === end && start === original.length &&
        start && !/[。！？；\n]$/.test(original)) result = '\n' + result;
    preview.hidden = false;
    preview.textContent = result || text;
    actions('retry');
    if (!result) return show(tr('未识别到符合要求的数值或日期。请重说或使用键盘。','The value or date is invalid. Try again or use the keyboard.'),true);
    if (field.maxLength >= 0 && original.length + result.length - (end - start) > field.maxLength) {
      return show(tr('超出字数限制，原内容已保留。请缩短后重说。','Too long. Original text preserved. Please shorten your message.'),true);
    }
    session.text = result;
    actions('review');
    show(end > start ? tr('请核对，填入将替换选中内容或原数值。','Review before replacing the selection or current value.') :
      tr('请核对，填入后仍可编辑。','Check the transcript. You can still edit it after insertion.'));
    button('fill').focus({preventScroll:true});
  }
  // Resample mono input using the browser's antialiased renderer. No audio file is created.
  async function pcm16(samples, rate) {
    const length = Math.min(18 * 16000, Math.floor(samples.length * 16000 / rate));
    const offline = new OfflineAudioContext(1,length,16000);
    const src = offline.createBufferSource();
    src.buffer = offline.createBuffer(1,samples.length,rate);
    src.buffer.copyToChannel(samples,0);
    src.connect(offline.destination);
    src.start();
    const mono = (await offline.startRendering()).getChannelData(0);
    const pcm = new DataView(new ArrayBuffer(mono.length * 2));
    for (let i = 0; i < mono.length; i++) {
      const value = Math.max(-1,Math.min(1,mono[i]));
      pcm.setInt16(i*2,Math.round(value * (value < 0 ? 32768 : 32767)),true);
    }
    const bytes = new Uint8Array(pcm.buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(binary);
  }
  async function startLocal() {
    let device, context, source, processor, samples, rate, clock;
    let count = 0, recording = false, released = false;
    const rec = current = {abort:release, stop:transcribe};
    const alive = () => current === rec && session && dialog.open && !document.hidden;
    const stopTracks = stream => stream?.getTracks().forEach(t => {
      t.onended = null;
      t.stop();
    });
    function release() {
      if (released) return;
      released = true;
      recording = false;
      clearInterval(clock);
      clearTimeout(timer);
      stopTracks(device);
      if (processor?.port) {
        processor.port.onmessage = null;
        processor.port.close();
      } else if (processor) processor.onaudioprocess = null;
      source?.disconnect();
      processor?.disconnect();
      context?.close().catch(() => {});
      samples = null;
      q('#duration').hidden = true;
      q('.status').dataset.live = 'false';
    }
    function capture(data) {
      if (!recording || !alive()) return;
      const n = Math.min(samples.length - count,data.length);
      samples.set(data.subarray(0,n),count);
      count += n;
      if (count === samples.length) transcribe();
    }
    async function transcribe() {
      if (!recording || !alive()) return;
      const input = samples.subarray(0,count);
      release(); // close the physical device before rendering or contacting the service
      if (count < rate * .25) return failed('no-speech');
      if (!available()) return close();
      button('stop').disabled = true;
      show(tr('已停止聆听，正在本机转写…','Microphone stopped. Transcribing offline…'));
      try {
        const pcm = await pcm16(input,rate);
        if (!alive()) return;
        if (!available()) return close();
        const result = await T06.request('auth','transcribe',{pcm});
        if (!alive()) return;
        const transcript = typeof result?.text === 'string' ? result.text.trim() : '';
        if (transcript) { review(transcript); if (session) alternatives(transcript, result.alternatives); }
        else failed('no-speech');
      } catch (e) {
        if (alive()) failed('local',e.status ? e.message :
          tr('本机转写未完成，请检查本机服务后重试。','Offline transcription failed. Check the local service and try again.'));
      }
    }
    actions('live');
    button('stop').disabled = true;
    show(tr('正在准备麦克风，请按浏览器提示授权。','Preparing microphone. Allow access if prompted.'));
    timer = setTimeout(() => { if (alive()) failed('timeout'); },45000);
    try {
      context = new AudioContext();
      const resume = context.resume();
      resume.catch(() => {});
      // Load the local processor before opening the microphone, including on a cold start.
      if (context.audioWorklet && window.AudioWorkletNode) {
        await context.audioWorklet.addModule('/dictation.js');
        if (!alive()) return;
        processor = new AudioWorkletNode(context,'jat-mono',{
          channelCount:1,channelCountMode:'explicit',numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]
        });
        processor.port.onmessage = event => capture(event.data);
        processor.onprocessorerror = () => { if (alive() && !released) failed('audio-capture'); };
      } else {
        // Older browsers which expose getUserMedia but lack AudioWorklet.
        processor = context.createScriptProcessor(2048,1,1);
        processor.onaudioprocess = event => capture(event.inputBuffer.getChannelData(0));
      }
      await resume;
      if (!alive()) return;
      const stream = await navigator.mediaDevices.getUserMedia({audio:{channelCount:1},video:false});
      if (!alive()) { stopTracks(stream); return; }
      device = stream;
      rate = context.sampleRate;
      samples = new Float32Array(rate * 18);
      device.getAudioTracks()[0].onended = () => { if (alive() && !released) failed('audio-capture'); };
      source = context.createMediaStreamSource(device);
      source.connect(processor);
      processor.connect(context.destination); // output remains silent
      recording = true;
      clearTimeout(timer);
      timer = setTimeout(transcribe,18000);
      button('stop').disabled = false;
      q('.status').dataset.live = 'true';
      q('#duration').hidden = false;
      q('#duration').value = 0;
      const then = performance.now();
      clock = setInterval(() => { q('#duration').value = (performance.now()-then)/1000; },150);
      show(tr('正在聆听普通话，说完点「停止聆听」。','Listening in Mandarin. Stop when finished.'));
    } catch (e) {
      if (alive()) failed(['NotAllowedError','SecurityError'].includes(e.name) ? 'not-allowed' : 'audio-capture');
    }
  }
  function start() {
    if (!session || current) return;
    if (!available()) return close();
    session.text = '';
    preview.hidden = true;
    preview.textContent = '';
    privacy();
    clearChoices();
    if (useLocal()) return startLocal();
    if (!engine()) return failed('missing');
    try {
      const Recognition = engine(), rec = current = new Recognition();
      const alive = () => current === rec && session && dialog.open;
      rec.lang = session.lang;
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 5;
      rec.onstart = () => {
        if (!alive()) return;
        q('.status').dataset.live = 'true';
        show(tr('正在聆听，请说话…','Listening…'));
      };
      rec.onresult = event => {
        if (!alive()) return;
        const final = [], partial = [];
        for (const item of Array.from(event.results || [])) {
          const words = item?.[0]?.transcript?.trim();
          if (words) (item.isFinal === false ? partial : final).push(words);
        }
        const separator = rec.lang === 'en-US' ? ' ' : '';
        if (final.length) {
          const text = final.join(separator);
          const other = final.length === 1 ? Array.from(event.results[0] || []).slice(1).map(x=>x.transcript?.trim()) : [];
          review(text);
          if (session) alternatives(text,other);
          return;
        }
        preview.textContent = partial.join(separator);
        preview.hidden = !partial.length;
      };
      rec.onerror = e => { if (alive()) failed(e.error); };
      rec.onnomatch = rec.onend = () => { if (alive()) failed('no-speech'); };
      actions('live');
      show(tr('正在准备麦克风，请按浏览器提示授权。','Preparing microphone. Allow access if prompted.'));
      timer = setTimeout(() => { if (alive()) failed('timeout'); },45000);
      rec.start();
    } catch (error) {
      failed(error.name === 'NotAllowedError' ? 'not-allowed' : 'unavailable');
    }
  }
  function stop() {
    if (!current) return;
    if (useLocal()) return current.stop();
    button('stop').disabled = true;
    show(tr('正在整理文字…','Finishing…'));
    clearTimeout(timer);
    timer = setTimeout(() => { if (current) failed('timeout'); },5000);
    try { current.stop(); } catch { failed('aborted'); }
  }
  function insert() {
    if (!session?.text || !available()) return close();
    const {field,start,end,text} = session;
    if (replace(field)) field.value = text;
    else field.setRangeText(text,start,end,'end');
    close(true);
    field.dispatchEvent(new Event('input',{bubbles:true,composed:true}));
    field.dispatchEvent(new Event('change',{bubbles:true}));
  }
  button('start').onclick = start;
  button('stop').onclick = stop;
  button('fill').onclick = insert;
  button('cancel').onclick = () => close();
  button('keyboard').onclick = () => close(!current);
  for (const el of panel.querySelectorAll('[data-lang],[data-source]')) {
    el.onclick = () => {
      if (current || !session || el.getAttribute('aria-pressed') === 'true') return;
      if (el.dataset.lang) session.lang = el.dataset.lang;
      else if (offerLocal()) {
        preferred = el.dataset.source;
        try { localStorage.setItem(sourceKey,preferred); } catch {}
      }
      configure();
    };
  }
  dialog.addEventListener('cancel',e => { e.preventDefault(); close(); });
  dialog.addEventListener('close',() => { if (!dialog.open) close(); });
  window.addEventListener('pagehide',() => close());
  document.addEventListener('visibilitychange',() => { if (document.hidden && current) close(); });
  window.JATDictation = Object.freeze({get active(){return !!session;},cancel:() => close()});

  // Do not wrap fields. Several modules depend on their parent/child structure.
  function linkSheet(root) {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = '/dictation.css';
    css.onload = schedule;
    root.append(css);
  }
  function connect(field) {
    const existing = (page === '30' && field.id === 'raw' && document.getElementById('voice')) ||
      (page === '32' && field.id === 'question' && document.getElementById('mic'));
    const control = existing || document.createElement('button');
    let parent = field.parentElement;
    if (!parent) return;
    if (!existing) {
      while (parent.parentElement && (parent.tagName === 'LABEL' || getComputedStyle(parent).display === 'contents'))
        parent = parent.parentElement;
      if (getComputedStyle(parent).position === 'static') parent.setAttribute('data-voice-parent','');
      field.setAttribute('data-voice-gutter','');
      control.type = 'button';
      control.className = 'jat-voice-trigger';
      control.hidden = true;
      control.innerHTML = mic;
      parent.append(control);
    }
    const click = e => { e.preventDefault(); e.stopImmediatePropagation(); open(field); };
    control.addEventListener('click',click,true);
    control.setAttribute('aria-haspopup','dialog');
    field.dataset.dictationId = control.dataset.dictate = 'v' + (++count);
    fields.set(field,{control,parent,existing,click});
    resize.observe(field);
    resize.observe(parent);
  }
  function disconnect(field,{control,parent,existing,click}) {
    if (session?.field === field) close();
    control.removeEventListener('click',click,true);
    delete control.dataset.dictate;
    delete field.dataset.dictationId;
    delete field.dataset.voiceGutter;
    fields.delete(field);
    resize.unobserve(field);
    if (![...fields.values()].some(item => item.parent === parent)) {
      resize.unobserve(parent);
      delete parent.dataset.voiceParent;
    }
    if (!existing) control.remove();
  }
  function position(field,{control,parent,existing}) {
    if (existing) return;
    const {width,height} = field.getBoundingClientRect();
    if (!width || !height || getComputedStyle(field).visibility === 'hidden') {
      if (!control.hidden) control.hidden = true;
      return;
    }
    if (control.hidden) control.hidden = false;
    const disabled = field.matches(':disabled');
    if (control.disabled !== disabled) control.disabled = disabled;
    const title = [tr('语音输入','Voice input'),label(field)].filter(Boolean).join(' · ');
    if (control.title !== title) { control.title = title; control.setAttribute('aria-label',title); }
    const side = width < 120 || window.innerWidth <= 410 ? 31 : 34;
    const top = field.offsetTop + (field.type === 'textarea' ? Math.min(6,(height-side)/2) : (height-side)/2);
    // In Chromium, a text input's clientWidth can exclude its end padding.
    const edge = field.type === 'textarea' ? field.clientLeft + field.clientWidth : field.offsetWidth - 1;
    const left = field.offsetLeft + edge - side - (side === 31 ? 3 : 5);
    const style = control.style;
    style.setProperty('--jat-side',side + 'px');
    style.setProperty('--jat-top',Math.round(top) + 'px');
    style.setProperty('--jat-left',Math.round(left) + 'px');
  }
  const roots = [document,document.querySelector('#hub')?.shadowRoot].filter(Boolean);
  const resize = new ResizeObserver(schedule);
  // Bind new controls before the next interaction, even in a background tab.
  const changes = new MutationObserver(refresh);
  function refresh() {
    scheduled = false;
    for (const [field,item] of fields) {
      if (!field.isConnected || !item.control.isConnected || !eligible(field) ||
          !item.parent.contains(field)) disconnect(field,item);
    }
    for (const root of roots) for (const field of root.querySelectorAll('input,textarea')) {
      if (!fields.has(field) && eligible(field)) connect(field);
    }
    for (const pair of fields) position(...pair);
    if (session && !available()) close();
  }
  function schedule() {
    if (!scheduled) { scheduled = true; requestAnimationFrame(refresh); }
  }
  linkSheet(panel);
  for (const root of roots) {
    linkSheet(root.head || root);
    changes.observe(root,{subtree:true,childList:true,attributes:true,
      attributeFilter:['class','hidden','open','disabled','readonly','type','lang','data-no-dictation','placeholder']});
  }
  addEventListener('resize',schedule);
  addEventListener('pageshow',schedule);
  document.fonts?.ready.then(schedule);
  refresh();
})();
}
