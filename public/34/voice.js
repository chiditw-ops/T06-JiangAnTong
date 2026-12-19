let recognition=null,utterance,readingTimer,micTimer,activeTest='',pendingAction=null
const diagnostics={speaker:'未测试',mic:'未测试',reader:'未核对'}
const speechEngine=()=>window.SpeechRecognition||window.webkitSpeechRecognition
const canSpeak=()=>!!(window.speechSynthesis&&window.SpeechSynthesisUtterance)
function voiceStatus(t,problem=false){
 const zone=pop.open&&$('#result')
 if(zone){zone.textContent=t;zone.classList.toggle('issue',problem)}
 else message(t)
}
function mark(part,value){
 diagnostics[part]=value
 const label=$('#diag-'+part)
 if(label)label.textContent=value
}
function stopReading(){
 clearTimeout(readingTimer)
 if(utterance){utterance=null;try{window.speechSynthesis.cancel()}catch{}}
 if(diagnostics.speaker==='正在试读')mark('speaker','已停止，未确认')
 const b=$('[data-act=read]')
 if(b){b.innerHTML=svg('audio')+'朗读';b.setAttribute('aria-pressed','false')}
}
function narrate(test=false){
 if(utterance){stopReading();if(test)mark('speaker','已停止，未确认');voiceStatus('已停止朗读');return}
 const failure=()=>{stopReading();if(test)mark('speaker','试读未完成');voiceStatus('朗读不可用，请检查中文语音包和音量，或使用系统读屏。',true)}
 if(!canSpeak())return failure()
 let parts=(test?'同班咖啡。欢迎使用远程工作台。':describe()).match(/[^。！？]+[。！？]?/g)||[]
 const play=()=>{
  if(!parts.length){
   stopReading()
   if(test&&$('#heard')){
    $('#heard').disabled=false;mark('speaker','等待本人核对')
    voiceStatus('试读结束。请按实际听到的声音确认。')
   }else message('朗读结束')
   return
  }
  try{
   const u=utterance=new SpeechSynthesisUtterance(parts.shift())
   u.lang='zh-CN';u.rate=.95
   u.onend=()=>{if(u!==utterance)return;clearTimeout(readingTimer);play()}
   u.onerror=()=>{if(u===utterance)failure()}
   readingTimer=setTimeout(()=>{if(u===utterance)failure()},35000)
   window.speechSynthesis.speak(u)
  }catch{failure()}
 }
 if(test){$('#heard').disabled=true;mark('speaker','正在试读')}
 else{
  const b=$('[data-act=read]');b.innerHTML=svg('audio')+'停止朗读';b.setAttribute('aria-pressed','true')
 }
 play()
}
const commands=[['开始培训','nav2'],['查看班次','nav1'],['查看工时','nav3'],['开始计时','start'],['暂停计时','pause'],['继续计时','resume'],['结束计时','end'],['可用时段','edit'],['自动排班','auto'],['返回工作台','nav0'],['大字模式','big'],['标准字号','normal'],['朗读','read'],['选第一项','pick0'],['选第二项','pick1']]
const voiceNotice='<p class="small">每次只听一句。本页不保存录音或识别原文，浏览器可能联网处理语音。请勿说出个人信息。</p>'
const staffCommands=[['员工管理','nav4'],['新增员工','add'],['查看班次','nav1'],['查看工时','nav3'],['可用时段','edit'],['自动排班','auto'],['大字模式','big'],['标准字号','normal'],['朗读','read']]
commands.push(['查看替班','nav5'],['接受替班','swapAccept'],['拒绝替班','swapDecline'])
staffCommands.push(['查看替班','nav5'],['发起替班','offer'],['撤回邀请','swapWithdraw'])
function voice(){
 const offered=state.admin?staffCommands:commands.filter(([,a])=>a!=='auto'&&(!a.startsWith('pick')||tab===2))
 popup('语音操作','<div class="voicePanel"><div class="micGrid">'+btn('listen',svg('mic')+'开始聆听','primary','aria-pressed="false" aria-describedby="voiceHelp"')+btn('checkDevice','设备自检')+'</div><div id="result" role="status" aria-atomic="true">'+(speechEngine()?'例如，说“查看班次”。':'当前浏览器未提供语音识别，请使用系统听写或点选。')+'</div><div id="voiceHelp">'+voiceNotice+'</div></div><form id="voiceForm"><div class="row"><label for="command"><b>输入指令</b></label><button type="button" class="link" data-act="dictate">系统听写</button></div><div class="voicebar"><input autocomplete="off" id="command" maxlength="50" placeholder="例如，查看班次"><button class="primary">执行指令</button></div><p class="small" id="dictationHelp" hidden>用 Windows + H 或手机键盘的麦克风听写。核对文字后按回车。系统听写可能联网，可随时改用键盘。</p></form><h3>可直接点选的指令</h3><div class="instructions">'+offered.map(([label,act])=>btn('say'+act,label,'soft')).join('')+'</div><p class="small">Alt + Shift + V 打开语音操作，Alt + Shift + R 朗读或停止。浏览器快捷键可能与系统设置冲突。</p>')
 $('#voiceForm').onsubmit=e=>{e.preventDefault();stopListening();interpret($('#command').value)}
 $('[data-act=listen]').focus()
}
function checkDevice(){
 const section=(key,title,help,controls)=>'<section class="diag"><div class="deviceLine"><h3>'+title+'</h3><span id="diag-'+key+'" role="status" aria-atomic="true">'+diagnostics[key]+'</span></div><p class="small">'+help+'</p><div class="actions">'+controls+'</div></section>'
 popup('设备自检','<div class="voicePanel"><div class="small" id="deviceInfo"></div><div id="result" role="status" aria-atomic="true">接口可用不代表已通过。按实际体验记录，刷新后清除。</div></div>'+
 section('speaker','1　中文试读','点试读，听完“同班咖啡，欢迎使用远程工作台”后据实选择。',btn('sample','试读','primary')+btn('heard','听清了','','id="heard" disabled')+btn('notHeard','未听清'))+
 section('mic','2　麦克风识别','点测试后说“查看班次”。只比对结果，不会切换页面。每次听一句，浏览器可能联网处理。本页不保存语音，请勿说个人信息。',btn('testMic',svg('mic')+'测试聆听','primary','aria-pressed="false"'))+
 section('reader','3　系统读屏','开启系统读屏，使用 Tab 找到下方按钮。必须实际听见“核对班次，周一上午八点至十一点”和“按钮”后再确认。',btn('readerPass','已听见','', 'aria-label="核对班次，周一上午八点至十一点。已听见"')+btn('readerFail','未听见'))+
 '<div class="diag actions">'+btn('deviceReport','导出自检记录')+btn('voice','返回语音操作','soft')+'</div>')
 const info=$('#deviceInfo')
 info.textContent='中文试读接口'+(canSpeak()?'可调用':'不可用')+' · 识别接口'+(speechEngine()?'可调用':'不可用')+' · '+(window.isSecureContext?'安全上下文':'非安全上下文，建议改用 HTTPS 或本机地址')
 try{navigator.permissions?.query({name:'microphone'}).then(x=>{if(info.isConnected)info.textContent+=' · 麦克风'+({granted:'已授权',prompt:'待授权',denied:'被拒绝'}[x.state]||'状态未知')}).catch(()=>{})}catch{}
 $('[data-act=sample]').focus()
}
function deviceReport(){
 const lines=['同班咖啡 · 本次设备自检',date(now()),$('#deviceInfo').textContent,'中文试读（本人反馈）　'+diagnostics.speaker,'麦克风（识别回调比对）　'+diagnostics.mic,'系统读屏（本人反馈）　'+diagnostics.reader,'仅记录本页面本次测试。不能单独证明物理设备正常或全流程可用，需搭配实际演示。']
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/plain;charset=utf-8'}));a.download='同班咖啡-设备自检.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
}
function resolveCommand(t){
 let words=t.normalize('NFKC').replace(/[\s，。,.！!？?、]/g,'').replace(/记时|即时/g,'计时').replace(/^(?:请)?(?:帮我|给我)?/,'').replace(/(?:一下|吧|谢谢)$/,'')
 const map={'岗位管理':'nav4','添加员工':'add','上岗':'start','下班':'end','排班表':'nav1','培训':'nav2','查看排班':'nav1','工作台':'nav0','工时单':'nav3','暂停':'pause','继续':'resume','恢复计时':'resume','结束':'end','开始上岗':'start','我的工时':'nav3','上岗计时':'start','打开大字模式':'big','关闭大字模式':'normal','恢复标准字号':'normal','我的班次':'nav1','查看我的班次':'nav1','看一下班次':'nav1','看看班表':'nav1','打开培训室':'nav2','开始学习':'nav2','查看工时单':'nav3','查看我的工时':'nav3','回到工作台':'nav0','朗读页面':'read','读一下':'read','放大字体':'big'}
 const pick=words.match(/^(?:选择?|答案是)?第?([一二12])(?:个|项|个选项)$/)
 if(pick)return '一1'.includes(pick[1])?'pick0':'pick1'
 if(/^(查看|打开|我的)?(替班|替班记录|替班邀请|替班交接|交接记录)$/.test(words))return 'nav5'
 return [...commands,...staffCommands].find(([k])=>k===words)?.[1]||(Object.prototype.hasOwnProperty.call(map,words)?map[words]:null)
}
function interpret(t){
 const act=resolveCommand(t)
 if(!act)return voiceStatus('未匹配指令，请按面板用语重试。未执行任何操作。',true)
 executeCommand(act)
}
function executeCommand(act){
 if(state.admin&&act==='nav0')act='nav4'
 if(state.admin&&!staffCommands.some(([,a])=>a===act))return voiceStatus('请切换到员工端，再进行个人培训或计时。',true)
 if(['auto','nav4','add','offer','swapWithdraw'].includes(act)&&!state.admin)return voiceStatus('请在店长后台操作。',true)
 if(!state.admin&&!mine()&&(act==='nav5'||swapCommands[act]))return voiceStatus('请先绑定员工岗位。',true)
 if(swapCommands[act]){
  const choice=needsAnswer()
  if(!choice.length)return voiceStatus('暂无可处理的替班邀请。')
  if(choice.length!==1){pop.close();action('nav5');return message('有多条邀请，请核对班次后逐条选择。')}
  return confirmSwap(act,choice[0].id)
 }
 if(act.startsWith('pick')){
  const el=tab===2&&$('input[name=answer][value="'+act[4]+'"]')
  if(!el||el.disabled)return voiceStatus('请先进入培训室。',true)
  pop.close();el.checked=true;el.focus();$('#hint').textContent='';return message('已选第'+(+el.value+1)+'项，请核对后再确认作答。')
 }
 if(['auto','pause','resume'].includes(act)||(act==='start'&&state.passed&&!state.live)){
  const what=commands.find(x=>x[1]===act)[0]
  pendingAction={act,employee:current,job:JSON.stringify(state.live)}
  popup('确认'+what+'？','<p>当前伙伴为'+esc(mine()?.alias||'未绑定')+'。'+(act==='auto'?'确认后按所有伙伴已保存的时段重新排班。':'请核对当前班次。计时以实际确认时刻为准。')+'</p>'+btn('confirmVoice','确认'+what,'primary'))
  return
 }
 pop.close()
 if(act==='normal'||act==='big'){
  if(big===(act==='big'))return message(big?'已是大字模式。':'已是标准字号。')
  return action('big')
 }
 action(act)
}
function stopListening(report=''){
 const old=recognition,kind=activeTest
 recognition=null;activeTest='';clearTimeout(micTimer)
 if(!old)return
 try{old.abort()}catch{}
 const b=$(kind==='mic'?'[data-act=testMic]':'[data-act=listen]')
 if(b){b.setAttribute('aria-pressed','false');b.innerHTML=svg('mic')+(kind==='mic'?'测试聆听':'开始聆听')}
 if(kind==='mic')mark('mic','已停止，未完成')
 if(report)voiceStatus(report)
}
function listen(test=false){
 if(recognition)return stopListening('已停止聆听。')
 const failed=reason=>{
  stopListening()
  if(test)mark('mic','未完成')
  const why={'not-allowed':'麦克风授权未获允许。请在浏览器站点设置和系统隐私设置中允许麦克风。','service-not-allowed':'语音服务未获授权，请检查浏览器设置。','network':'连接语音服务失败，请检查网络后重试。','audio-capture':'没有可用麦克风，请检查输入设备和占用状态。','no-speech':'未听到指令，请靠近麦克风再试。','language-not-supported':'本设备不支持普通话识别。','aborted':'本次聆听已取消。','missing':'浏览器不支持语音识别。','timeout':'本次聆听已超时，已停止。'}
  voiceStatus((why[reason]||'无法开始聆听，请检查授权。')+' 可使用系统听写、键盘或点选。',true)
 }
 const R=speechEngine()
 if(!R)return failed('missing')
 try{
  const r=recognition=new R()
  activeTest=test?'mic':'command'
  r.lang='zh-CN';r.continuous=false;r.interimResults=false
  const alive=()=>r===recognition&&pop.open&&!!$('#result')
  r.onstart=()=>{if(alive())voiceStatus(test?'正在聆听，请说“查看班次”。':'正在聆听，请说一条指令。')}
  r.onresult=e=>{
   if(!alive())return
   const result=e.results?.[e.resultIndex||0],t=result?.[0]?.transcript
   if(result?.isFinal===false)return
   if(typeof t!=='string'||!t.trim())return failed('no-speech')
   stopListening()
   if(!test)return interpret(t)
   const ok=resolveCommand(t)==='nav1'
   mark('mic',ok?'已匹配班次指令':'未匹配')
   voiceStatus(ok?'已识别班次指令。返回语音操作后可实际导航。':'收到的指令未匹配，请再说“查看班次”。',!ok)
  }
  r.onnomatch=()=>{if(alive())failed('no-speech')}
  r.onerror=e=>{if(alive())failed(e.error)}
  r.onend=()=>{if(alive())failed('no-speech')}
  const b=$(test?'[data-act=testMic]':'[data-act=listen]')
  b.setAttribute('aria-pressed','true');b.innerHTML=svg('mic')+'停止聆听'
  if(test)mark('mic','测试中')
  voiceStatus('正在准备麦克风，请按浏览器提示授权。')
  micTimer=setTimeout(()=>{if(alive())failed('timeout')},20000)
  r.start()
 }catch(e){failed(e.name==='NotAllowedError'?'not-allowed':'unavailable')}
}

