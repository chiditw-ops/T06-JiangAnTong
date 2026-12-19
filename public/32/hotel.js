'use strict';
const $=id=>document.getElementById(id), $el=(name,text,css)=>{let el=document.createElement(name);if(text!==undefined)el.textContent=text;if(css)el.className=css;return el};
const glyph={
  mic:'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 11a7 7 0 0 0 14 0M12 18v4M9 22h6',
  arrow:'M3 12h17M13 5l7 7-7 7',angle:'M9 6l6 6-6 6',
  bell:'M2 18h20M4 18a8 8 0 0 1 16 0M12 10V6M10 6h4M2 21h20',
  globe:'M2 12a10 10 0 1 1 20 0 10 10 0 1 1-20 0M2 12h20M12 2c-6 4-6 16 0 20 6-4 6-16 0-20',
  speaker:'M3 9h4l6-5v16l-6-5H3ZM17 8q4 4 0 8M20 5q6 7 0 14',
  stop:'M6 6h12v12H6Z',pin:'M12 22Q3 14 3 10a9 9 0 0 1 18 0q0 4-9 12M9 10a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  time:'M2 12a10 10 0 1 1 20 0 10 10 0 1 1-20 0M12 6v6l4 2',
  mug:'M3 8h14v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6ZM17 9h2a3 3 0 1 1 0 6h-2M7 3v2M13 3v2',
  wifi:'M2 9Q12 1 22 9M5 13q7-6 14 0M9 17q3-3 6 0M12 20h.1'
};
function icon(k){
 const ns='http://www.w3.org/2000/svg',v=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
 v.setAttribute('aria-hidden','true');v.setAttribute('viewBox','0 0 24 24');p.setAttribute('d',glyph[k]);v.append(p);return v
}
function label(id,txt,k,only=false){let b=typeof id==='string'?$(id):id;b.replaceChildren();if(k)b.append(icon(k));if(!only)b.append(txt);b.title=txt;b.setAttribute('aria-label',txt);return b}
const button=(name,fn,kind)=>{let b=$el('button');b.type='button';label(b,name,kind);b.onclick=fn;return b};
const enFirst= !/^zh/i.test(navigator.language)&&/^en/i.test(navigator.language);
const viewParams=new URLSearchParams(location.search), wantsDesk=viewParams.get('manage')==='1';
let managing=false;
if(wantsDesk)$('guest').hidden=true;
let en=enFirst,lang=()=>en?'en':'zh',tr=(zh,enText)=>en?enText:zh,book={},admin=false,live=false;
let context=[],reply='';
let chosen=['history'],mode='guide',related='',group=0,limit=6,requestNo=0,tickets=[],myTicket='',pollId=0,working=false,workingSeq=0,staffView=0,toastId,spk,rec,ready=false;
let api=(op,d={})=>T06.api(op,d),topic=k=>book[k]?.['title_'+lang()]||'';
const title=(id,z,e)=>{$(id).textContent=tr(z,e)};
const sections=[['住宿','Your stay','checkin early checkout late breakfast wifi lift parking bags laundry room invoice pet facilities desk'],['出行','Travel','addr metro airportMetro ride walk river'],['建筑故事','The building','history architecture restore']];
function toast(msg){clearTimeout(toastId);$('toast').textContent=msg;$('toast').hidden=false;toastId=setTimeout(()=>$('toast').hidden=true,3900)}
function getTxt(k){const r=book[k];return r?.['answer_'+lang()]||r?.[lang()]||''}
function privateText(s){
 const input=s.normalize('NFKC').replace(/(?<!\d)(?:[01]?\d|2[0-3]):[0-5]\d(?!\d)/g,'TIME').replace(/[\u200b-\u200f\ufeff]+/g,'')
 return match(input)[0]==='private'||/(?:\d\D{0,2}){8}/.test(input)||/\d{6}/.test(input.replace(/[\s.()/_·‐‑‒–—:\-#]/g,''))||/(?:护照号|身份证号|证件号码|passport\s*(?:number|id|no)|id\s*(?:number|no))[^a-z0-9]{0,4}[a-z0-9]{3,}/i.test(input)
}
function detect(q){
 if(privateText(q))return ['private']
 const x=Object.values(book).filter(v=>v.id.startsWith('x_')&&(q.includes(v.title_zh)||q.toLowerCase().includes(v.title_en.toLowerCase())))
 return x.length?x.slice(0,3).map(v=>v.id):match(q)
}
function chrome(){
 document.documentElement.lang=en?'en':'zh-CN';document.title=tr('巴公房子 · 住客服务','Banov House · Guest services');
 title('brandTitle','巴公房子','Banov House');title('place','BANOV HOUSE · WUHAN','WUHAN · HANKOU');
 label('lang',tr('English','中文'),'globe');label('connect',tr('转前台','Reception'),'bell');
 title('eyebrow','武汉 · 汉口历史街区','THE HANKOU QUARTER');title('headline','从一栋红砖老楼，走进汉口','Discover historic Hankou');
 label('story',tr('建筑故事','History'),'time');label('map',tr('地图导航','Map'),'pin');
 title('mark','AI 生成示意图','AI illustration');
 title('serviceLabel','住客服务  /  GUEST SERVICES','GUEST SERVICES');title('aiName','AI 问答','Ask AI');
 title('greeting','您好，今天想了解什么？','How can we help?');
 const ph=tr('退房后能寄存行李吗？','Can I leave my bags?');$('question').placeholder=ph;$('question').setAttribute('aria-label',tr('向住客助手提问','Ask a question'));
 label('mic',tr('语音输入','Voice input'),'mic',true);label('send',tr('发送','Send'),'arrow',true);
 title('dirTitle','服务目录','Guest directory');title('inboxTitle','我的前台请求','My requests');
 title('ticketNote','仅向接待台发送服务主题和语言。请求七天后过期，急事请直接联系酒店。','Only your topic and language go to reception. Requests expire after seven days. For urgent help, contact the hotel directly.');
 title('address','武汉市江岸区洞庭街 73 号','73 Dongting Street, Jiang’an, Wuhan');
 label('refresh',tr('刷新','Refresh'));label('staff',tr('接待工作台 →','Staff desk →'));
 title('adminNav','← 返回管理后台','← Back to administration');info();
}
function info(){
 $('notice').textContent=($('useAI').checked?tr('AI 会根据手册回答您的问题。','AI answers using the guest guide. '):tr('当前只使用手册。','Guide search only. '))+tr('请勿输入证件或联系方式。','Do not enter ID or contact details.')
}
function paint(){
 chrome();if(!ready)return;
 $('topics').replaceChildren();
 for(const [k,g] of [['checkin','time'],['breakfast','mug'],['wifi','wifi'],['metro','pin']]){
  $('topics').append(button(topic(k),()=>select(k),g));
 }
 paintAnswers();directory();paintTickets();
}
function serviceKeys(){
 const focused=chosen.filter(k=>book[k]&&!['private','other','desk','facilities'].includes(k))
 return focused.length?focused.filter(k=>!(k==='checkin'&&focused.includes('early'))&&!(k==='checkout'&&focused.includes('late'))):chosen.filter(k=>book[k]&&k!=='private')
}
function chooseService(){
 const keys=serviceKeys(),pick=$('deskTopic'),prior=pick.value
 $('handoffChoice').hidden=keys.length<2
 $('deskLabel').textContent=tr('要转给前台的是哪一项？','Which topic should we send to reception?')
 pick.replaceChildren(new Option(tr('选择服务主题','Select a topic'),''),...keys.map(k=>new Option(topic(k),k)))
 if(keys.includes(prior))pick.value=prior
}
function paintAnswers(){
 $('answers').replaceChildren();
 const visibleSources=$('citationStrip'),cited=new Set()
 visibleSources.replaceChildren()
 const messages={
 guide:tr('住客手册','Guest guide'),lookup:tr('正在查阅手册并组织答复…','AI is checking the guest guide…'),
 ai:tr('AI 答复 · 依据住客手册','AI answer · From the guest guide'),private:tr('隐私提醒','Privacy notice'),
 failed:tr('AI 暂不可用 · 以下为住客手册原文','AI is unavailable · Guest guide excerpts'),
 manual:tr('AI 答复未通过核验 · 以下为住客手册原文','AI answer could not be verified · Guest guide excerpts'),
 stale:tr('暂时无法更新手册，请向前台核实','The guide could not be refreshed. Check with reception.'),
 changed:tr('手册刚刚更新，请按新内容确认或重新提问。','The guide changed. Review the new details or ask again.'),
 uncertain:tr('AI 未能确认，请向前台核实','AI couldn’t confirm this. Please check with reception.'),
 verify:tr('AI 答复 · 详情请与前台确认','AI answer · Confirm details with reception')
 };
 $('status').textContent=messages[mode];
 $('status').dataset.mode=mode
 chooseService()
 $('aiReply').textContent=reply;$('aiReply').hidden=!reply;
 $('policyNote').hidden=!reply||!chosen.some(k=>book[k]?.version&&(!book[k].updated||book[k].unconfirmed));
 $('policyNote').textContent=tr('含示例须知，请向酒店确认后再安排行程。','Includes a sample policy. Confirm with the hotel before making plans.');
 $('sourceTitle').hidden=!reply;
 $('sourceTitle').textContent=tr('查看依据 · ','View sources · ')+chosen.map(topic).join(tr('、',', '));
 $('guideSource').open=!reply;
 for(let k of chosen){
  let r=book[k];if(!r)continue;
  let block=$el('article',undefined,'answer');block.dataset.key=k;
  block.append($el('h3',topic(k)),$el('p',getTxt(k)));
  if(r.refs)for(const ref of r.refs){
   const a=$el('a',ref[en?1:0]+' ↗','source');a.target='_blank';a.rel='noopener noreferrer';a.href=ref[2]
   if(reply&&!cited.has(a.href)){visibleSources.append(a.cloneNode(true));cited.add(a.href)}
   block.append(a)
  }
  else if(r.version)block.append($el('div',!r.updated||r.unconfirmed?tr('示例须知 · 请以酒店确认为准','Sample policy · Confirm with the hotel'):tr('前台发布 · ','Reception · ')+format(r.updated),'mini'));
  $('answers').append(block)
 }
 visibleSources.hidden=!cited.size
 $('listen').hidden=!chosen.length;label('listen',spk?tr('停止朗读','Stop reading'):tr('朗读','Listen'),spk?'stop':'speaker')
 $('quickDesk').hidden=chosen.includes('private');label('quickDesk',tr('转前台','Reception'),'bell');
 $('suggest').hidden=!related||!book[related];if(!$('suggest').hidden)label('suggest',topic(related)+' →');
}
function viewAnswers(){
 if(innerWidth<781){let r=$('results').getBoundingClientRect();if(r.bottom>innerHeight-50||r.top<0)$('askBlock').scrollIntoView({block:'start'})}
}
function select(k){
 stopSpeech();stopMic();requestNo++;context=[k];reply='';chosen=[k];related='';mode='guide';$('question').value='';paintAnswers();viewAnswers()
 if(innerWidth>=781&&$('results').getBoundingClientRect().top<0)$('askBlock').scrollIntoView({block:'start'})
}
function directory(){
 const custom=Object.keys(book).filter(k=>k.startsWith('x_'));
 const groups=sections.concat(custom.length?[['更多','More',custom.join(' ')]]:[]);
 if(group>=groups.length)group=0;
 $('groups').replaceChildren();
 groups.forEach((row,i)=>{const b=button(row[en?1:0],()=>{group=i;limit=6;directory()});b.setAttribute('aria-pressed',String(group===i));$('groups').append(b)})
 const keys=groups[group][2].split(' ');$('catalog').replaceChildren();
 for(const k of keys.slice(0,limit)){let b=button(topic(k),()=>select(k));b.append(icon('angle'));$('catalog').append(b)}
 $('all').hidden=keys.length<=6;label('all',limit===6?tr('全部主题','Show all'):tr('收起','Show less'))
}
function updateContext(keys){
 context=Array.from(new Set([...keys,...context])).filter(k=>book[k]&&!['other','private'].includes(k)).slice(0,4);
}
function setQuestion(q){
 $('deskTopic').value=''
 stopSpeech();stopMic();related='';reply='';if(/[\u3400-\u9fff]/.test(q))en=false;else if(/[a-z]/i.test(q))en=true
 $('question').value='';$('question').blur();const local=detect(q);
 chosen=local;mode=local[0]==='private'?'private':'guide';
 if(mode==='private')context=[];
 else if(!$('useAI').checked)updateContext(local);
 else mode='lookup';
 paint();viewAnswers();return local
}
async function currentGuide(q,id,status,override=[]){
 try{
  const fresh=(await api('book')).book
  if(id!==requestNo||managing)return
  book=fresh;context=context.filter(k=>book[k])
  const freshKeys=detect(q)
  if(freshKeys.includes('private')){chosen=['private'];mode='private';context=[]}
  else{
   const known=override.filter(k=>k in book&&k!=='private'&&k!=='other')
   chosen=freshKeys[0]==='other'&&known.length?known:freshKeys
   mode=status==='manual'&&chosen[0]==='other'?'uncertain':status
   updateContext(chosen)
  }
  reply='';related='';paint()
 }catch{
  if(id!==requestNo)return
  mode='stale';reply='';chosen=['other'];related='';paintAnswers()
 }
}
$('ask').onsubmit=async e=>{
 e.preventDefault();if(!ready)return;const q=$('question').value.trim();if(!q)return;
 const previous=context[0]||'',id=++requestNo,local=setQuestion(q);
 if(local[0]==='private')return
 if(!$('useAI').checked){await currentGuide(q,id,'guide');return}
 let timer;
 try{
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('timeout')),62000)});
  const response=await Promise.race([api('ask',{lang:lang(),q,previous,context}),timeout]);
  if(id!==requestNo)return
  const keys=response.topics.filter(k=>book[k]||response.articles[k]);
  if(!response.verified&&response.reason!=='changed'){
   await currentGuide(q,id,'manual',keys);return
  }
  if(keys.length){
   Object.assign(book,response.articles);chosen=keys;updateContext(keys);
   if(response.verified===true&&typeof response.answer==='string'&&response.answer.trim()){
    reply=response.answer;related=response.next||'';mode=response.desk?'verify':'ai'
   }else mode=response.reason==='changed'?'changed':'uncertain'
  }else{
   mode=response.reason==='changed'?'changed':'uncertain';
   chosen=['other'];context=[]
  }
 }catch{
  if(id!==requestNo)return;
  await currentGuide(q,id,'failed');return
 }finally{clearTimeout(timer)}
 if(id===requestNo){stopSpeech();paintAnswers();directory();viewAnswers()}
}
$('useAI').onchange=()=>{info();if(!$('useAI').checked&&(mode==='lookup'||reply)){stopSpeech();requestNo++;reply='';mode='guide';paintAnswers()}};
$('story').onclick=()=>select('history');$('suggest').onclick=()=>select(related);
$('all').onclick=()=>{limit=limit===6?99:6;directory()}
$('lang').onclick=()=>{stopSpeech();stopMic();requestNo++;reply='';mode='guide';en=!en;paint()}
function stopSpeech(){
 if(!spk)return
 spk.onend=spk.onerror=null;spk=null;window.speechSynthesis.cancel();
 label('listen',tr('朗读','Listen'),'speaker')
}
$('listen').onclick=()=>{
 if(spk){stopSpeech();return}
 stopMic()
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){toast(tr('浏览器不支持朗读','Speech playback is not supported.'));return}
 const u=spk=new SpeechSynthesisUtterance(reply?($('policyNote').hidden?'':$('policyNote').textContent+' ')+reply:chosen.map(k=>(book[k].version&&(!book[k].updated||book[k].unconfirmed)?tr('示例须知，请以酒店确认为准。','Sample policy. Confirm with the hotel. '):'')+getTxt(k)).join(' '));
 u.lang=en?'en-US':'zh-CN'
 const list=speechSynthesis.getVoices(),voices=list.filter(v=>v.lang.toLowerCase().startsWith(en?'en':'zh'));
 const v=voices.find(v=>v.lang===u.lang&&v.localService)||voices.find(v=>v.lang===u.lang)||voices[0];if(v)u.voice=v
 label('listen',tr('停止朗读','Stop reading'),'stop')
 u.onend=()=>{if(spk===u)stopSpeech()}
 u.onerror=()=>{if(spk===u){stopSpeech();toast(tr('请检查系统语音包及音量','Check your language pack and volume.'))}}
 try{speechSynthesis.speak(u)}catch{u.onerror()}
};
function stopMic(){
 if(!rec)return
 const r=rec;rec=null;r.onresult=r.onend=r.onerror=null;clearTimeout(r.timer);try{r.abort()}catch{}
 label('mic',tr('语音输入','Voice input'),'mic',true);$('speechInfo').textContent='';
}
$('mic').onclick=()=>{
 if(rec){stopMic();return}stopSpeech();
 const API=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!API||!window.isSecureContext){$('speechInfo').textContent=tr('请用手机键盘听写，或在 HTTPS 下使用支持语音的浏览器。','Use keyboard dictation, or a compatible browser over HTTPS.');$('question').focus();return}
 try{
  const r=rec=new API();r.lang=en?'en-US':'zh-CN';r.continuous=false;r.interimResults=false;
  $('speechInfo').textContent=tr('请说话，浏览器语音服务可能处理音频。识别后请确认，再发送。','Listening. Your browser may process audio online. Review the transcript before sending.');
  label('mic',tr('停止收音','Stop listening'),'stop',true);
  r.onresult=e=>{
   if(rec!==r)return;const text=e.results[0][0].transcript.trim().slice(0,220);stopMic();
   if(privateText(text)){requestNo++;setQuestion(text);return}
   $('question').value=text;$('question').focus()
  };
  r.onerror=()=>{if(rec!==r)return;stopMic();$('speechInfo').textContent=tr('识别失败，请检查麦克风权限与网络，或使用键盘听写。','Check microphone permission and connectivity, or use keyboard dictation.')};
  r.onend=()=>{if(rec===r)stopMic()};r.timer=setTimeout(()=>{if(rec===r)stopMic()},18000);r.start()
 }catch{stopMic();toast(tr('语音不可用，请用键盘输入','Voice input unavailable. Use the keyboard.'))}
};
window.addEventListener('pagehide',()=>{stopMic();stopSpeech()})
window.addEventListener('jat-dictation-open',()=>{stopMic();stopSpeech()})


function format(n){return new Date(n).toLocaleString(en?'en-GB':'zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}
function paintTickets(){
 const list=$('handoff');list.replaceChildren();
 if(!tickets.length){list.append($el('p',tr('暂无请求。选好服务主题后点「转前台」，回复会在这里显示。','No requests yet. Choose a topic, then tap Reception to get a reply here.')));return}
 const ordered=[...tickets].sort((a,b)=>Number(b.id===myTicket)-Number(a.id===myTicket));
 for(const t of ordered){
  const row=$el('article',undefined,'ticket'),open=t.state==='open'
  const name=open?tr('待回复','Pending'):t.state==='answered'?tr('前台回复','Reception'):tr('已撤回','Cancelled');
  row.append($el('b',name+' · '+(topic(t.topic)||t.title)),$el('small','#'+t.id+' · '+format(t.changed)));
  if(t.reply)row.append($el('p',t.reply));
  const act=button(open?tr('撤回请求','Cancel request'):tr('删除记录','Delete record'),async()=>{
   if(!confirm(open?tr('撤回此请求？','Cancel this request?'):tr('从双方的列表中删除这条记录？','Delete this record for both parties?')))return;
   const num=++pollId;act.disabled=true
   try{let r=await api(open?'cancel':'clear',{id:t.id});if(pollId===num){tickets=r.tickets;paintTickets()}}
   catch(e){$('ticketStatus').textContent=e.message}
   finally{act.disabled=false}
  });
  row.append(act);list.append(row)
 }
}
async function refresh(silent=false){
 if(!ready||working||managing)return
 const num=++pollId
 try{
  const r=await api('mine');if(num!==pollId)return;
  const arrived=r.tickets.find(x=>x.state==='answered'&&tickets.some(y=>y.id===x.id&&y.state==='open'));
  if(arrived){myTicket=arrived.id;toast(tr('收到前台回复，请查看我的请求。','Reception replied. Check My requests.'))}
  if(!silent||JSON.stringify(tickets)!==JSON.stringify(r.tickets)){tickets=r.tickets;paintTickets()}
  $('ticketStatus').textContent=''
 }catch{$('ticketStatus').textContent=tr('暂时无法同步前台，点刷新重试。','Can’t sync requests. Tap Refresh to retry.')}
}
async function contact(){
 if(working||!ready)return
 const q=$('question').value.trim()
 requestNo++
 if(q)setQuestion(q)
 if(chosen[0]==='private')return;
 if(mode==='lookup'){mode='guide';paintAnswers()}
 const keys=serviceKeys(),target=keys.length>1?$('deskTopic').value:keys[0]
 if(keys.length>1&&!keys.includes(target)){
  $('deskTopic').focus();$('deskTopic').scrollIntoView({block:'nearest'})
  toast(tr('请先选择转接主题。','Choose a topic for reception first.'));return
 }
 working=true;$('quickDesk').disabled=$('connect').disabled=true;++pollId;
 try{
 const r=await api('request',{lang:lang(),topic:target||'other'})
 tickets=r.tickets;myTicket=r.id;paintTickets();$('ticketStatus').textContent='';$('handoff').scrollTop=0
 $('inbox').scrollIntoView({block:'nearest'});toast(tr('已送达接待工作台。','Sent to the reception desk.'))
 }catch(e){toast(e.message);$('ticketStatus').textContent=e.message}
 finally{working=false;$('quickDesk').disabled=$('connect').disabled=false}
}
$('connect').onclick=$('quickDesk').onclick=contact
$('refresh').onclick=async()=>{ $('refresh').disabled=true;try{await refresh();await loadBook();paint()}catch{toast(tr('暂时无法更新手册','Could not refresh the guide.'))}finally{$('refresh').disabled=false}}
const drafts=new Map();let lastQueue='',editVersion=0
function queueDisplay(rows){
 const signature=JSON.stringify(rows)
 if(signature===lastQueue)return
 lastQueue=signature
 $('queueCount').textContent=rows.filter(t=>t.state==='open').length+' 待回复 · '+rows.length+' 条请求'
 const box=$('queue'),order=rows.map(x=>x.id)
 for(const old of [...box.children])if(!order.includes(old.dataset.id)){drafts.delete(old.dataset.id);old.remove()}
 if(!rows.length){box.append($el('p','暂无服务请求。','ticket'));return}
 rows.forEach((t,i)=>{
  let row=box.querySelector('[data-id="'+t.id+'"]')
  if(!row){
   row=$el('article',undefined,'ticket');row.dataset.id=t.id;box.insertBefore(row,box.children[i]||null)
  }
  if(row!==box.children[i]&&!row.contains(document.activeElement))box.insertBefore(row,box.children[i]||null)
  if(row.dataset.state===t.state)return
  row.dataset.state=t.state
  row.replaceChildren($el('b',t.title+' · '+(t.lang==='zh'?'中文':'English')),$el('small','#'+t.id+' · '+format(t.changed)))
  if(t.state==='open'){
   const f=$el('form',undefined,'reply'),inp=$el('textarea');inp.rows=2;inp.required=true;inp.maxLength=500;inp.dataset.ticket=t.id
   inp.setAttribute('aria-label','回复 '+t.title+' '+t.id);inp.lang=t.lang==='zh'?'zh-CN':'en-US'
   inp.placeholder=t.lang==='zh'?'填写答复，不含证件或联系方式':'Reply in English without ID or contact details.'
   inp.value=drafts.get(t.id)||'';inp.oninput=()=>drafts.set(t.id,inp.value)
   const send=$el('button','回复','accent');send.type='submit';f.append(inp,send);row.append(f)
   f.onsubmit=async e=>{
    e.preventDefault()
    if(!inp.value.trim()||privateText(inp.value)){deskNote('请填写服务答复，勿包含证件、电话或邮箱。');return}
    send.disabled=true;workingSeq++;
    try{const r=await api('reply',{id:t.id,reply:inp.value});workingSeq++;drafts.delete(t.id);queueDisplay(r.tickets);deskNote('回复已送达。');refresh(true)}
    catch(e){deskError(e);send.disabled=false}
   }
  }else{drafts.delete(t.id);row.append($el('p',t.state==='answered'?t.reply:'住客已撤回'))}
 })
}
function deskNote(msg){$('deskNote').textContent=msg}
function deskError(e){
 if(e.status===403){
  $('desk').hidden=true;drafts.clear();$('queue').replaceChildren();location.replace('/32/');return
 }
 deskNote(e.message)
}
async function syncDesk(){
 if(!admin||!managing||staffView)return
 const turn=++workingSeq
 try{const r=await api('queue');if(turn===workingSeq)queueDisplay(r.tickets)}
 catch(e){if(turn===workingSeq)deskError(e)}
}
function editTitles(key){
 const entries=Object.values(book).filter(x=>x.version);
 $('entry').replaceChildren(...entries.map(x=>new Option((x.updated?'已发布':'示例')+' · '+x.title_zh,x.id)),new Option('新增主题',''))
 $('entry').value=key===undefined||key&&!book[key]?'checkin':key;editItem()
}
function editItem(){
 const k=$('entry').value,custom=!k||k.startsWith('x_'),r=book[k]
 editVersion=r?.version||0;$('titles').hidden=!custom
 $('titleZh').value=r?.title_zh||'';$('titleEn').value=r?.title_en||''
 $('descZh').value=r?.zh||'';$('descEn').value=r?.en||''
 $('removeEntry').hidden=!k||(!custom&&!r.updated)
 $('removeEntry').textContent=custom?'删除主题':'恢复示例'
 $('titleZh').required=$('titleEn').required=custom
}
$('newEntry').onclick=()=>{$('entry').value='';editItem();$('titleZh').focus()}
$('entry').onchange=()=>{deskNote('');editItem()}
async function writeEntry(op){
 const id=$('entry').value,d={id,version:editVersion}
 if(op==='save'){
  Object.assign(d,{title_zh:$('titleZh').value,title_en:$('titleEn').value,zh:$('descZh').value,en:$('descEn').value})
  if([d.zh,d.en,d.title_zh,d.title_en].some(privateText)){deskNote('请勿在手册发布联系方式或证件。');return}
 }
 $('publish').disabled=$('removeEntry').disabled=true
 try{
  const r=await api(op,d);setBook(r.book)
  if(chosen.some(k=>!book[k])){chosen=['history'];mode='guide';related=''}
  editTitles(r.id);deskNote(op==='save'?'已发布，住客下次检索或刷新即可读取。':op==='delete'?'主题已删除。':'已恢复为示例须知。')
 }catch(e){deskError(e)}
 finally{$('publish').disabled=$('removeEntry').disabled=false}
}
$('editForm').onsubmit=e=>{e.preventDefault();writeEntry('save')}
$('removeEntry').onclick=()=>{if(confirm('确认'+$('removeEntry').textContent+'？'))writeEntry($('entry').value.startsWith('x_')?'delete':'reset')}
function openPane(n){
 if(!managing||!admin)return
 if(n===staffView&&$('workBook').hasAttribute('aria-pressed'))return
 staffView=n;deskNote('');$('requests').hidden=!!n;$('manage').hidden=!n;$('queueCount').hidden=!!n
 history.replaceState(null,'','/32/?manage=1'+(n?'&tab=book':''))
 $('workQueue').setAttribute('aria-pressed',String(!n));$('workBook').setAttribute('aria-pressed',String(!!n))
 if(n){if(!$('entry').options.length)editTitles()}else syncDesk()
}
$('workQueue').onclick=()=>openPane(0);$('workBook').onclick=()=>openPane(1)
$('workRefresh').onclick=async()=>{deskNote('');if(!staffView){lastQueue='';await syncDesk();return}
 if(!confirm('刷新将放弃未发布的更改，是否继续？'))return;
 try{await loadBook();editTitles($('entry').value)}catch(e){deskError(e)}
}
async function loadBook(){
 const response=await api('book');setBook(response.book);admin=response.admin
 if(chosen.some(k=>!book[k])){chosen=['history'];mode='guide';related=''}
}
function homeQuestion(){
 const params=new URLSearchParams(location.search),entry=params.get('guide');
 if(entry&&Object.prototype.hasOwnProperty.call(book,entry)&&!['other','private'].includes(entry)){
  en=params.get('lang')==='en';history.replaceState(null,'',location.pathname);paint();select(entry);return
 }
 if(location.hash!=='#ask')return;
 try{
  const key='jat.search.32',raw=sessionStorage.getItem(key);sessionStorage.removeItem(key);
  history.replaceState(null,'',location.pathname+location.search);
  const data=JSON.parse(raw),q=data?.q,age=Date.now()-data?.time;
  if(!Number.isFinite(age)||age<0||age>90000||typeof q!=='string'||!q.trim()||q.length>220)return;
  $('question').value=q.trim();
  $('ask').requestSubmit()
 }catch{}
}
function setBook(fresh){
 if(chosen.some(k=>JSON.stringify(book[k])!==JSON.stringify(fresh[k]))){
  stopSpeech();requestNo++;reply='';mode=ready?'changed':'guide';related='';
  if(chosen.some(k=>!fresh[k]))chosen=['other'];
 }
 book=fresh;context=context.filter(k=>book[k])
}
async function boot(){
 chrome()
 try{
  const state=await T06.ready;live=!!state.ai
  await loadBook();ready=true;$('loadError').hidden=true
  managing=admin&&state.admin&&wantsDesk
  $('workspaceNav').hidden=!admin;$('staff').hidden=managing;$('guestLink').hidden=!managing
  $('guest').hidden=managing;$('desk').hidden=!managing
  if(managing){
   en=false;document.documentElement.lang='zh-CN';title('adminNav','← 返回管理后台','← Back to administration')
   document.title='接待工作台 · 巴公房子';$('guest').remove()
   openPane(viewParams.get('tab')==='book'?1:0)
   setInterval(()=>{if(!document.hidden&&!staffView)syncDesk()},4400)
   document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncDesk()})
   return
  }
  $('desk').remove()
  if(wantsDesk){
   history.replaceState(null,'','/32/')
   toast(tr('请使用管理员账号登录接待工作台。','Sign in as an administrator for staff access.'))
  }
  for(const id of ['question','connect','story','send','mic','all','refresh'])$(id).disabled=false
  paint();homeQuestion();await refresh()
  setInterval(()=>{if(!document.hidden&&tickets.some(t=>t.state==='open'))refresh(true)},4400);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh(true)})
 }catch{
  $('loadError').hidden=false;$('loadError').replaceChildren(tr('住客服务连接失败，请检查服务后重试。','Can’t reach guest services. Please try again. '),button(tr('重新连接','Retry'),()=>location.reload()))
 }
}
boot()

