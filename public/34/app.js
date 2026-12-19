const icons={home:'M3 10L12 3l9 7v11h-7v-7h-4v7H3Z',calendar:'M3 5h18v16H3Z M3 10h18M8 3v4M16 3v4M7 14h2M13 14h2M7 17h2',book:'M3 5q4-3 9 0 4-3 9 0v15q-5-3-9 0-5-3-9 0ZM12 5v15',bill:'M5 3h14v18l-3-2-4 2-4-2-3 2ZM9 8h6M9 12h6',mic:'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10a7 7 0 0 0 14 0M12 17v5M8 22h8',audio:'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8M19 5q7 7 0 14',font:'M3 19l6-15 6 15M5 14h8M16 9h6M19 6v6',arrow:'M3 12h18m-7-7 7 7-7 7'}
function svg(k){return '<svg aria-hidden="true" width="1.22em" height="1.22em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[k]+'"/></svg>'}

const $=s=>document.querySelector(s),main=$('#view'),pop=$('#pop')
const wantsManager=new URLSearchParams(location.search).get('manage')==='1'
let managing=false
const request=(op,data={})=>T06.api(op,{...data,employeeView:!managing})
const days=[...'一二三四五六日'],times=['08–11','11–14','14–17','17–20'],nav=['工作台','排班表','培训室','工时单','员工管理','替班交接']
const code=i=>'C'+String(i).padStart(2,'0'),pad=i=>String(i).padStart(2,'0')
const clock=s=>[Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(pad).join(':')
const money=c=>'¥'+(c/100).toFixed(2)
const slot=k=>'周'+days[k>>2]+' '+times[k%4].replace('–',':00–')+':00'
const date=t=>new Date(t).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hourCycle:'h23'})
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const now=()=>Math.round(syncStamp+performance.now()-syncAt)
const day=()=>((new Date(now()+8*3600000).getUTCDay()+6)%7)
const person=i=>state.people.find(p=>p.id===i),mine=()=>person(current)
let current=null,tab=0,stage=0,draft=[],editing,nt,syncStamp=Date.now(),syncAt=performance.now(),state=null,big=false,activeCall=false,team=null,teamMode=false,focusRow=null,session=null,seenResponse=0
try{big=localStorage.getItem('tongban.large')==='on'}catch{}
const elapsed=()=>state.live?Math.floor((state.live.ms+(state.live.start==null?0:Math.max(0,now()-state.live.start)))/1000):0
const cost=()=>Math.floor((elapsed()*state.live.rate+1800)/3600)
const shifts=()=>state.plan.map((_,k)=>k).filter(k=>state.plan[k]===current).sort((a,b)=>state.shiftAt?.[a]-state.shiftAt?.[b])
const badge=(s,cls='')=>'<span class="badge '+cls+'">'+s+'</span>'
function btn(act,txt,cl='',attrs=''){return '<button class="'+cl+'" data-act="'+act+'" '+attrs+'>'+txt+'</button>'}
function message(text){
 clearTimeout(nt);$('#notice').textContent=text
 nt=setTimeout(()=>$('#notice').textContent='',4300)
}
function popup(title,html){
 pop.innerHTML='<div class="row popTitle"><h2 tabindex="-1" id="title">'+title+'</h2>'+btn('close','关闭')+'</div><div role="alert" id="popError"></div><div class="stack">'+html+'</div>'
 if(!pop.open)pop.showModal()
 pop.scrollTop=0;$('#title').focus({preventScroll:true})
}
function problem(err){
 const txt=String(err?.message||'操作未完成，请重新尝试。')
 if(pop.open&&$('#popError')){$('#popError').textContent=txt;pop.scrollTop=0;return}
 $('#err').innerHTML='<div class="alert">'+esc(txt)+' '+btn('refresh','重新读取')+'</div>'
}
function applyState(s){
 if(!s||!s.people||!s.lessons)throw Error('未能读取岗位数据。')
 if(managing&&!s.admin){location.replace('/34/');throw Error('管理员身份已变更，请重新登录。')}
 s.admin=!!(s.admin&&managing)
 syncStamp=s.stamp;syncAt=performance.now();current=s.member;state=s
 stage=Math.min(s.stage,2)
 $('#err').textContent=''
}
async function pull(initial=false){
 if(activeCall||!window.T06)return
 const seq=++seenResponse
 try{
 const next=await request('state')
 if(seq!==seenResponse||activeCall)return
 const previous=state
 if(previous&&(pop.open||document.hidden||window.JATDictation?.active)&&!initial)return
 const changed=!previous||JSON.stringify({...previous,stamp:0,invitation:null,newId:null})!==JSON.stringify({...next,stamp:0,invitation:null,newId:null})
 const selected=$('input[name=answer]:checked')?.value,focus=document.activeElement?.dataset?.act
 if(changed)trackPlan(previous,next,'sync')
 applyState(next)
 if(changed||initial){
  if(!state.admin&&tab===4)tab=0
  if(teamMode&&!state.admin){teamMode=false;team=null}
  if(initial||previous?.stage!==state.stage)stage=state.passed?0:Math.min(state.stage,2)
  render(false)
  if(previous?.stage===state.stage&&selected&&$('input[name=answer][value="'+selected+'"]'))$('input[name=answer][value="'+selected+'"]').checked=true
  if(focus&&!initial)Array.from(document.querySelectorAll('[data-act]')).find(x=>x.dataset.act===focus)?.focus({preventScroll:true})
 }
 }catch(e){
 if(e.status===403){location.replace('/34/');return}
 if(!state)main.innerHTML='<h1 id="pageTitle">暂时无法读取岗位</h1>'
 problem(e)
 }
}
async function save(op,data,target,tip){
 if(activeCall)return
 activeCall=true;++seenResponse
 const trigger=document.activeElement
 if(trigger?.tagName==='BUTTON')trigger.disabled=true
 if($('#popError'))$('#popError').textContent=''
 main.setAttribute('aria-busy','true')
 try{
 const result=await request(op,{version:state.version,...data})
 if(pop.open)pop.close()
 trackPlan(state,result,op)
 applyState(result)
 if(target!=null)tab=managing&&target===0?4:target
 if(op==='add')focusRow=result.newId
 if(op==='rename')focusRow=data.id
 if(op==='remove')focusRow=null
 if(op!=='approve')teamMode=false
 render()
 if(tip)message(tip)
 return result
 }catch(e){
 if(op==='lesson'&&$('#hint')){$('#hint').textContent=e.message;return}
 problem(e)
 }finally{activeCall=false;main.removeAttribute('aria-busy');if(trigger?.isConnected&&trigger.tagName==='BUTTON')trigger.disabled=false}
}
function access(){
 document.documentElement.classList.toggle('large',big)
 $('#access').innerHTML=btn('big',svg('font')+(big?'标准字号':'大字'),'','aria-pressed="'+big+'"')+
  btn('read',svg('audio')+'朗读','','aria-pressed="false" aria-keyshortcuts="Alt+Shift+R"')+
  btn('voice',svg('mic')+'语音操作','primary','aria-haspopup="dialog" aria-keyshortcuts="Alt+Shift+V"')+
  btn('checkDevice','设备自检','soft','aria-haspopup="dialog"')
}
function render(focus=true){
 stopReading()
 access()
 const views=state.admin?[4,1,5,3]:mine()?[0,1,5,2,3]:[0,1,2,3]
 if(!views.includes(tab))tab=views[0]
 $('#tabs').innerHTML=views.map(i=>btn('nav'+i,state.admin&&i===3?'团队工时':nav[i]+(i===5&&pendingCount()?' · '+pendingCount():''),'tab',i===tab?'aria-current="page"':'')).join('')+
 '<div class="identitySmall">'+(state.admin?'已排 '+state.plan.filter(i=>i>0).length+' / 28 班':mine()?code(current)+' · '+esc(mine().alias):state.logged?'待绑定岗位':'访客')+'</div>'
 main.innerHTML=(tab===0||tab===4?pendingNotice():'')+[home,plan,learn,bill,admin,handoff][tab]()
 const h=main.querySelector('h1');h.id='pageTitle';h.tabIndex=-1
 document.title=nav[tab]+' · '+(state.admin?'店长后台':'员工端')+' · 同班咖啡'
 if(managing)history.replaceState(null,'','/34/?manage=1'+(tab===1?'#rota':tab===3?'#hours':tab===5?'#swaps':''))
 else if(tab===5||location.hash==='#swaps')history.replaceState(null,'','/34/'+(tab===5?'#swaps':''))
 if(focus){h.focus({preventScroll:true});window.scrollTo(0,0)}
}
function accessButton(){
 return state.logged?btn('join','输入邀请码','primary')+(session.admin?'<a class="manageLink" href="/34/?manage=1">前往后台绑定自己的岗位 →</a>':''):btn('login','登录并绑定岗位','primary')
}
function hero(){
 const p=mine(),live=state.live
 let greeting='在家也能做好交接'
 let desc='使用店长发来的邀请码绑定岗位，选择可工作时段，完成三节培训后开始计时。'
 let actions=accessButton()
 if(p){
 greeting='你好，'+esc(p.alias)
 desc=live?(live.start===null?'当前已暂停，休息时间不计入工时。':'班次进行中。交接后再暂停或结束计时。'):state.passed?'培训已通过，开始前请和现场伙伴完成交接。':'先完成三节岗前小课，再开始本次工作。'
 actions=btn(state.passed?'nav1':'nav2',state.passed?'查看班次':state.stage?'继续培训':'开始培训','primary')+btn('edit','设置可用时段')
 }
 return '<section class="hero"><figure><img src="/img/34.webp" alt="机器人搭档在咖啡吧台旁准备接班"><figcaption>AI 生成</figcaption></figure><div class="heroIntro"><div class="eyebrow">远程吧台　 /　 周'+days[day()]+'</div><h1>'+greeting+'</h1><p>'+desc+'</p><div class="actions">'+actions+'</div></div></section>'
}
function clockCard(){
 const p=mine(),live=state.live
 if(!p){
 return '<article class="side stack"><div class="row"><h2>上岗前准备</h2>'+badge('远程伙伴')+'</div>'+
 '<p>可以先预习课程、测试声音，再登录领取自己的岗位。</p><div class="actions">'+btn('nav2','预习培训','primary')+btn('checkDevice','设备自检')+'</div></article>'
 }
 return '<article class="side stack"><div class="row"><h2>上岗计时</h2>'+badge(live?live.start==null?'已暂停':live.kind+' · 计时中':state.passed?'已就绪':'待培训',live?'good':'')+'</div>'+
 '<div id="clock" role="timer" class="clock" aria-label="上岗有效时长">'+clock(elapsed())+'</div><div class="row"><span class="muted">'+money(live?.rate??p.rate)+' / 小时</span><strong id="amt">'+money(live?cost():0)+'</strong></div>'+
 '<div class="actions">'+(live?btn(live.start==null?'resume':'pause',live.start==null?'继续计时':'暂停计时')+btn('end','结束并结算','primary'):btn(state.passed?'start':'nav2',state.passed?'开始计时':'先完成培训','primary')+btn('nav3','工时单'))+'</div><p class="small">按服务器记录的有效整秒计费，暂停时间不计入。</p></article>'
}
function home(){
 const p=mine(),my=shifts()
 let summary='<h2>加入工作区</h2><p>登录后点「输入邀请码」，填写从店长处领取的 24 位邀请码。每位伙伴使用独立账户，看到自己的工时单。</p>'
 if(p)summary='<div class="row"><h2>我的近期班次</h2>'+btn('nav1','团队班表 '+svg('arrow'))+'</div><div class="list">'+(my.map(k=>'<div class="line"><b>'+dutyDate(state.shiftAt?.[k],true)+'</b><div class="grow"><strong>'+slot(k)+'</strong><div class="small">'+(singleCover(k)?'单次替班 · 原班 '+esc(originalName(k)):'固定排班')+' · '+['开店','午间','午后','晚间'][k%4]+'班</div></div>'+badge(dutyText(k),duty(k)==='draft'?'':'good')+'</div>').join('')||'<p>暂时没有安排班次，可更新可用时段。</p>')+'</div>' 
 return '<div class="columns opening">'+hero()+clockCard()+'</div><div class="columns below"><article class="stack">'+summary+'</article><aside class="stack"><h2>岗前陪练</h2><p>把操作要点换成一段能直接照读的交接对话。</p>'+aiBox('lesson',Math.min(state.stage,2))+'</aside></div>'
}
function aiBox(topic,i){
 const staffing=topic==='staffing'
 return '<div class="aiBox stack">'+btn(staffing?'aiStaff':'aiLesson'+i,staffing?'AI 分析班次缺口':'AI 生成交接练习','soft')+'<div id="aiOutput" role="status" aria-live="polite"></div><p class="small">'+(staffing?'仅发送各班人数、空缺和工作量分布。建议不会改动班表。':'仅发送本节培训要点。现场操作请遵循店内制度。')+'</p></div>'
}
async function analyze(topic,lesson){
 let out=$('#aiOutput')
 if(!out||out.dataset.busy)return
 const button=out.previousElementSibling;button.disabled=true;out.dataset.busy='1'
 out.textContent='正在生成，请稍候…'
 try{const r=await request('coach',{topic,lesson});out.textContent='AI 建议\n'+r.text}
 catch(e){out.textContent='未获取 AI 建议。'+e.message}
 finally{button.disabled=false;delete out.dataset.busy}
}
function matrix(a){
 let rows=''
 for(let d=0;d<7;d++){
  rows+='<tr><th scope="row">周'+days[d]+'</th>'
  for(let k=d*4;k<d*4+4;k++){
   const i=state.plan[k]
   rows+='<td>'+(a?btn('toggle'+k,ownedLock(k)?'锁定':a[k]?'可用':'—','cell','aria-pressed="'+a[k]+'" aria-label="'+slotVoice(k)+(ownedLock(k)?'正在计时，已锁定" disabled':'可工作"')):dutyCell(k))+'</td>'
  }
  rows+='</tr>'
 }
 return '<table><caption>'+(a?'点选可工作时段，选中后显示「可用」。':'每班 3 小时，每人每天最多一班。')+'</caption><thead><tr><th scope="col">星期</th>'+times.map(t=>'<th scope="col">'+t+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table>'
}
function restricted(title){
 return '<div class="columns opening"><article class="stack"><h1>'+title+'</h1><p>绑定岗位后可以查看团队排班、提交可用时段、查询自己的工时。</p><div class="actions">'+accessButton()+'</div></article>'+clockCard()+'</div>'
}
function plan(){
 if(!state.admin&&!mine())return restricted('团队排班表')
 const valid=state.plan.filter((_,k)=>['active','ready'].includes(duty(k))).length
 return '<div class="row heading"><h1>团队排班表</h1><div class="actions">'+(state.admin?btn('offer','发起替班','primary')+btn('auto','自动排班'):'')+btn('edit','编辑可用时段',state.admin?'':'primary',state.people.length?'':'disabled')+btn('roster','导出班表')+btn('refresh','刷新')+'</div></div>'+
 pendingNotice()+changesBox()+singleCoverList()+'<div class="columns"><article class="rotaGrid">'+matrix()+'</article><aside class="stack"><h2>'+(state.admin?'团队上岗准备':'我的上岗准备')+'</h2>'+dutySummary()+
 (state.admin?'<div><b>'+valid+' / 28 班已具备上岗条件</b><progress aria-label="可上岗及已开工班次" max="28" value="'+valid+'"></progress></div><p class="small">预排员工尚未绑定账号或未通过培训。点班表查看可替班员工。已开工班次在结算前锁定。</p>'+aiBox('staffing'): '<p class="small">高亮格为你的班次。培训通过后才可上岗，已开工班次在结算前锁定。其他员工仅显示昵称。</p>'+btn('nav5','查看替班邀请','soft'))+'</aside></div>'
}


function editor(id){
 const target=person(id)
 if(!target?.avail)return message('请先绑定自己的岗位。')
 editing=id;draft=target.avail.slice()
 popup('编辑每周时段', (state.admin?'<select id="editId" aria-label="选择伙伴">'+state.people.map(p=>'<option value="'+p.id+'" '+(id===p.id?'selected':'')+'>'+code(p.id)+' · '+esc(p.alias)+'</option>').join('')+'</select>':'')+
 '<div class="actions">'+btn('all','全选')+btn('clear','清空')+'</div><div id="gridEditor">'+matrix(draft)+'</div><p class="small">保留其他已排班次，已开工时段不可调整。取消可用时段会释放该班次，包含已接受的替班。</p><p id="draftInfo" role="status" class="small"></p>'+btn('commit','保存可用时段','primary'))
}
function learn(){
 const l=state.lessons[stage],personal=!!mine()&&!state.passed
 return '<div class="row heading"><h1>远程吧台入门</h1>'+badge(state.passed?'通过 · '+date(state.passed):personal?'完成三节课即可上岗':'课程预习')+'</div><div class="columns"><article class="stack"><div class="eyebrow">第 '+(stage+1)+' 课　 /　 共 3 课</div><h2>'+l[0]+'</h2><p class="content">'+l[1]+'</p>'+
 (personal?'<fieldset><legend>'+l[2]+'</legend>'+l[3].map((a,i)=>'<label class="option"><input type="radio" name="answer" value="'+i+'">'+a+'</label>').join('')+'</fieldset><p role="alert" class="warn" id="hint"></p>'+btn('answer',stage===2?'提交并打卡':'确认，下一节','primary'):'<div class="actions">'+(stage<2?btn('preview'+(stage+1),'阅读下一节','primary'):btn('nav0','返回工作台','primary'))+'</div>'+(mine()?'':'<p>绑定岗位后可答题打卡。</p><div class="actions">'+accessButton()+'</div>'))+
 '</article><aside class="stack"><h2>课程进度</h2><progress max="3" value="'+state.stage+'" aria-label="已通过课程数"></progress>'+state.lessons.map((l,i)=>'<div class="row">'+(personal?'<b>'+l[0]+'</b>':btn('preview'+i,l[0]))+badge(i<state.stage?'已通过':i===stage?'学习中':'待学习',i<state.stage?'good':'')+'</div>').join('')+aiBox('lesson',stage)+'</aside></div>'
}
function records(){return teamMode&&state.admin?team||[]:state.logs}
function bill(){
 if(!state.logged)return restricted('我的工时单')
 const logs=records(),sum=logs.reduce((n,r)=>n+r.sec,0),amount=logs.reduce((n,r)=>n+r.cents,0)
 return '<div class="row heading"><h1>'+(teamMode?'团队工时单':'我的工时单')+'</h1><div class="actions">'+(state.admin?btn('team','刷新团队工时'):'')+btn('csv','导出 CSV','primary',logs.length?'':'disabled')+'</div></div>'+
 '<article class="stack"><div class="row"><div><strong class="stat">'+money(amount)+'</strong><p class="small">累计应计金额 · 未执行转账</p></div><p>'+logs.length+' 笔 · '+clock(sum)+'<br><small>待核对 '+logs.filter(x=>!x.approved).length+' 笔</small></p></div>'+
 '<p class="small">有效时长按每笔累计的整秒计费，金额按分四舍五入。时薪采用开始计时当刻的岗位费率。'+(state.live?'正在进行的班次不计入。':'')+'</p><div class="list">'+(logs.length?logs.map(l=>'<div class="line"><div class="grow"><b>'+code(l.person)+' · '+esc(l.alias)+'　'+l.kind+'</b><div class="small">'+date(l.at)+' 至 '+date(l.end)+'</div><div class="small">有效 '+l.sec+' 秒 · 暂停 '+l.pauses+' 次 · '+money(l.rate)+' / 小时</div></div><div><strong>'+money(l.cents)+'</strong><br>'+badge(l.approved?'已核对':'待核对',l.approved?'good':'')+'</div>'+(state.admin&&!l.approved&&teamMode?btn('approve'+l.id,'核对'):'')+'</div>').join(''):'<p>还没有已结束的班次。</p>')+'</div></article>'
}
function staffStatus(p){
 return p.active?'计时中':p.linked?(p.trained?'已培训':'待培训'):p.invited?'已邀请':'未绑定'
}
function rosterRows(list,selected){
 return list.map(p=>'<div class="line staffRow'+(p.id===selected?' selected':'')+'"><div class="grow"><b>'+esc(p.alias)+'</b><small>'+code(p.id)+' · '+state.plan.filter(id=>id===p.id).length+' 班</small></div>'+badge(staffStatus(p),p.active||p.trained?'good':'')+btn('manage'+p.id,'管理','','aria-label="管理 '+code(p.id)+' '+esc(p.alias)+'"')+'</div>').join('')||'<p class="small">没有匹配的员工。</p>'
}
function admin(){
 const selected=person(focusRow)||state.people[0]
 const options=state.people.map(p=>'<option value="'+p.id+'" '+(p.id===selected?.id?'selected':'')+'>'+code(p.id)+' · '+esc(p.alias)+'　'+staffStatus(p)+'</option>').join('')
 const metrics=[['已绑定',state.people.filter(u=>u.linked).length],['已培训',state.people.filter(u=>u.trained).length],['上岗中',state.people.filter(u=>u.active).length],['空缺班次',state.plan.filter(i=>i<0).length]]
 const n=selected?.id
 const card=selected?
 '<label for="person" class="small">选择员工</label><select id="person">'+options+'</select>'+
 '<div class="row staffHeading"><div class="staffIdentity"><span class="employeeCode">'+code(n)+'</span><h2>'+esc(selected.alias)+'</h2>'+badge(staffStatus(selected),selected.trained?'good':'')+'</div>'+btn('rename'+n,'编辑名字','soft','aria-haspopup="dialog"')+'</div>'+
 '<div class="row"><span>每周可用 '+selected.avail.filter(Boolean).length+' 个时段 · 已排 '+state.plan.filter(x=>x===n).length+' 班</span>'+btn('edit'+n,'编辑可用时段')+'</div>'+
 '<label for="rate">时薪（元）</label><div class="inlineEdit"><input id="rate" inputmode="decimal" maxlength="8" value="'+(selected.rate/100).toFixed(2)+'">'+btn('rate'+n,'保存时薪')+'</div><div class="rule"></div>'+
 '<div class="actions staffActions">'+(selected.linked?btn('disconnect'+n,'解除绑定','',selected.active?'disabled':''):btn('invite'+n,selected.invited?'重新生成邀请码':'生成邀请码','primary')+(!mine()?btn('assign'+n,'绑定我的岗位'):''))+
 btn('remove'+n,'删除员工','danger',selected.active?'disabled aria-describedby="activeGuard"':'aria-haspopup="dialog"')+'</div>'+
 (selected.active?'<p class="small" id="activeGuard">请等员工结束计时并结算后，再解绑或删除。</p>':'')+
 '<p class="small">请使用昵称，班表对团队可见。邀请码只交给对应员工。解绑保留名册位置，删除会移出名册并重新排班。两种操作都保留历史工时。</p>':
 '<h2>名册还是空的</h2><p>点击「新增员工」填写昵称和时薪，再设置可用时段。</p>'
 return '<div class="heading row"><h1>员工管理</h1><div class="actions">'+btn('add','新增员工','primary','aria-haspopup="dialog"')+btn('team','核对团队工时')+btn('refresh','刷新')+'</div></div>'+
 '<div class="metrics">'+metrics.map(([label,value])=>'<div><strong>'+value+'</strong><span>'+label+'</span></div>').join('')+'</div>'+
 '<div class="columns admin"><article class="stack employeeCard">'+card+'</article>'+
 '<aside class="stack"><div class="row"><h2>员工名册</h2><span id="staffTotal" role="status" class="small">'+state.people.length+' 人</span></div>'+
 (selected?'<div class="staffSearch"><input type="search" aria-label="搜索员工昵称或编号" id="staffSearch" placeholder="搜索昵称或编号" maxlength="40" autocomplete="off"></div><div class="list rosterList">'+rosterRows(state.people,n)+'</div>':'<p class="small">还没有在排班的员工。</p>')+'</aside></div>'
}
function payRate(raw){
 const text=raw.normalize('NFKC').trim()
 if(!/^\d{1,5}(?:\.\d{1,2})?$/.test(text))throw Error('请填写时薪，最多两位小数。')
 const cents=Math.round(Number(text)*100)
 if(cents<1||cents>1000000)throw Error('时薪请填写 0.01 至 10,000 元。')
 return cents
}
function staffEditor(p){
 if(!state.admin)return
 const add=!p
 const title=add?'新增员工':'编辑名字'
 popup(title,'<form id="staffForm" class="stack" autocomplete="off">'+
 (add?'':'<div class="staffIdentity"><span class="employeeCode">'+code(p.id)+'</span><b>'+esc(p.alias)+'</b></div>')+
 '<div class="staffField"><label for="staffAlias">员工昵称</label><input id="staffAlias" aria-describedby="staffHint" required maxlength="20" placeholder="例如，青禾" value="'+esc(p?.alias||'')+'"></div>'+
 '<p class="small" id="staffHint">1 至 20 个字符，团队内不可重名。请使用虚构昵称，勿填真实姓名或联系方式。</p>'+
 (add?'<div class="staffField"><label for="staffRate">时薪（元）</label><input id="staffRate" required inputmode="decimal" maxlength="8" value="36.00"></div><p class="small">新员工暂不排班。添加后点「编辑可用时段」即可安排班次。</p>':
 '<p class="small">新昵称会显示在班表和员工端。登录账号、班次和历史工时单保持不变。</p>')+
 '<div class="actions staffSubmit"><button type="button" data-act="close">取消</button><button class="primary" id="staffSubmit" type="submit">'+(add?'确认新增':'保存名字')+'</button></div></form>')
 const form=$('#staffForm'),aliasInput=$('#staffAlias')
 aliasInput.focus();aliasInput.select()
 form.onsubmit=async event=>{
  event.preventDefault()
  if(activeCall||!pop.open||!form.isConnected)return
  try{
   const alias=aliasInput.value.normalize('NFKC').trim().replace(/\s+/g,' ')
   if(!alias)throw Error('请填写员工昵称。')
   if(!add&&alias===p.alias){pop.close();return}
   const rate=add?payRate($('#staffRate').value):null
   await save(add?'add':'rename',add?{alias,rate}:{alias,id:p.id},4,add?'已新增员工，请设置可用时段。':'员工昵称已更新。')
  }catch(error){problem(error)}
 }
}
main.addEventListener('input',e=>{
 if(e.target.id!=='staffSearch'||!state.admin)return
 const fold=t=>t.normalize('NFKC').replace(/\s/g,'').toLocaleLowerCase()
 const q=fold(e.target.value)
 const filtered=state.people.filter(p=>fold(p.alias).includes(q)||fold(code(p.id)).includes(q))
 $('.rosterList').innerHTML=rosterRows(filtered,Number($('#person').value))
 $('#staffTotal').textContent=(q?filtered.length+' / ':'')+state.people.length+' 人'
})
function download(name,rows){
 const csv=rows.map(line=>line.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}))
 a.download='同班咖啡-'+name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function exportRoster(){
 download('每周班表',[['星期','时间','员工编号','员工昵称','上岗状态','本次日期（北京时间）','单次替班','固定排班员工'],...state.plan.map((id,k)=>['周'+days[k>>2],slot(k).slice(3),id<0?'':code(id),id<0?'空缺':person(id).alias,dutyText(k),dutyDate(state.shiftAt?.[k]),singleCover(k)?'已确认':pendingFor(k)?'待答复':'',originalName(k)])])
}
function exportTimes(){
 download((teamMode?'团队':'个人')+'工时单',[['编号','员工编号','员工昵称','类别','上岗时间','结束时间','暂停次数','有效整秒','时薪元','应计元','核对时间'],...records().map(l=>[l.id,code(l.person),l.alias,l.kind,date(l.at),date(l.end),l.pauses,l.sec,(l.rate/100).toFixed(2),(l.cents/100).toFixed(2),l.approved?date(l.approved):'待核对'])])
}
function describe(){
 const info=nav[tab]+'。'+(mine()?mine().alias+'。':'')
 if(tab===0&&mine())return info+(state.passed?'培训已通过。':'请先完成培训。')+'我的班次。'+(shifts().map(k=>dutyDate(state.shiftAt?.[k])+describer(k)).join('，')||'暂无固定班次')+'。'+(state.live?'有效时长 '+elapsed()+' 秒，应计金额 '+money(cost())+'。':'当前没有计时。')+(pendingCount()?readHandoff():'')
 if(tab===4&&state.admin){
  const p=person(focusRow)||state.people[0]
  return '员工管理。共 '+state.people.length+' 人。'+(p?'当前选择 '+code(p.id)+'，'+p.alias+'。'+staffStatus(p)+'。每周可用 '+p.avail.filter(Boolean).length+' 个时段。已排 '+state.plan.filter(i=>i===p.id).length+' 班。可编辑名字或时段。':'可以新增员工。')
 }
 if(tab===5)return info+readHandoff()
 if(tab===1&&state.plan.length)return info+(state.admin?state.plan.map((_,k)=>k):shifts()).map(k=>describer(k)+'。').join('')+readHandoff()
 if(tab===2){const l=state.lessons[stage];return info+l[0]+'。'+l[1]+l[2]+l[3].map((a,i)=>'选项'+(i+1)+'。'+a+'。').join('')}
 return info+main.innerText.slice(0,440).replace(/\n+/g,'。')
}
async function showTeam(){
 if(!state.admin)return
 const seq=++seenResponse
 try{
  const result=await request('team')
  if(seq!==seenResponse)return
  team=result.logs;tab=3;teamMode=true;render()
 }catch(e){if(e.status===403)location.replace('/34/');else problem(e)}
}
function join(){
 if(!state.logged)return T06.login()
 popup('输入邀请码','<label for="invite">店长提供的 24 位一次性邀请码</label><input id="invite" autocomplete="off" maxlength="24" autocapitalize="characters">'+btn('claim','确认绑定','primary'))
 $('#invite').focus()
}
async function action(a){
 if(!state||activeCall)return
 if(!['read','sample'].includes(a))stopReading()
 if(!['listen','testMic'].includes(a))stopListening()
 if(a.startsWith('nav')){
  const next=Number(a[3])
  if(state.admin&&next===3)return showTeam()
  if(!state.admin&&next===4)return
  ++seenResponse;tab=next;teamMode=false;stage=state.passed?0:Math.min(state.stage,2);render();return
 }
 if(a.startsWith('say'))return executeCommand(a.slice(3))
 if(a==='dismissPlan'){planChange=null;$('#planChange')?.remove();$('#pageTitle')?.focus();return}
 if(/^(offer|proposeSwap|sendSwap|swap|confirm_swap)/.test(a))return swapAction(a)
 if(a.startsWith('toggle')||a==='all'||a==='clear'){
  if(a.startsWith('toggle')){let k=+a.slice(6);if(!ownedLock(k))draft[k]=!draft[k]}else draft=draft.map((v,k)=>ownedLock(k)?v:a==='all')
  const release=draft.map((_,k)=>k).filter(k=>!draft[k]&&(state.plan[k]===editing||templateStaff(k)===editing))
  $('#draftInfo').textContent='已选 '+draft.filter(Boolean).length+' 个时段。'+(release.length?'将释放 '+release.map(slot).join('、')+'。':'当前已排班次全部保留。')
  $('#gridEditor').innerHTML=matrix(draft);pop.querySelector('[data-act="'+a+'"]').focus({preventScroll:true});return
 }
 const job=state.live,ref=job?{sid:job.sid,revision:job.revision}:{}
 const id=Number(a.match(/\d+$/)?.[0]||0)
 let target=person(id)
 if(a.startsWith('ok_')){
  const op=a.slice(3).replace(/\d+$/,'')
  if(op==='approve'){if(await save(op,{id},3,'已核对工时。'))await showTeam();return}
  if(op==='remove'){
   if(!target||!pop.open||!pop.querySelector('[data-act="ok_remove'+id+'"]'))return
   return save(op,{id,confirmLinked:target.linked===true},4,'已从名册移除，排班表已更新。')
  }
  let res=await save(op,{id},op==='auto'?1:4,op==='assign'?'岗位已绑定。请切换到员工端完成培训和上岗计时。':'已保存。')

  if(res?.invitation)popup('一次性邀请码','<p>仅交给 '+code(id)+' 对应伙伴。30 分钟内有效，领取后失效。</p><input id="token" aria-label="一次性邀请码" value="'+res.invitation+'" readonly>'+btn('copy','复制邀请码','primary'))
  return
 }
 if(a==='add')return staffEditor()
 if(/^rename\d+$/.test(a)&&target)return staffEditor(target)
 if(/^remove\d+$/.test(a)&&target&&state.admin){
  if(target.active)return message('请等员工完成计时结算。')
  const count=state.plan.filter(id=>id===target.id).length
  popup('确认删除员工？','<div class="staffIdentity"><span class="employeeCode">'+code(id)+'</span><b>'+esc(target.alias)+'</b></div>'+
   '<p>将从员工名册中移除，'+(target.linked?'同时解除登录账号与岗位的绑定，':target.invited?'未使用的邀请码将失效，':'')+'并按剩余员工的可用时段重新排班。</p>'+
   '<p class="small">当前每周排班 '+count+' 班。登录账号、培训记录和历史工时单保留。</p>'+
   '<div class="actions staffSubmit">'+btn('close','取消','','id="cancelRemove"')+btn('ok_'+a,'确认删除','danger')+'</div>')
  $('#cancelRemove').focus();return
 }
 if(/^(invite|disconnect|assign|approve)\d+$/.test(a)||a==='auto'){
  const label={invite:'生成邀请码',disconnect:'解除岗位绑定',assign:'绑定我的岗位',approve:'确认工时',auto:'自动排班'}[a.replace(/\d+$/,'')]
  const desc={invite:'新邀请码生成后，先前的邀请码将失效。',disconnect:'解绑后原账户不能继续用该岗位上岗。',assign:'确认仅为自己绑定此岗位。',approve:'核对记录后标记已确认，不执行转账。',auto:'按所有岗位的可用时段重新排班。'}[a.replace(/\d+$/,'')]
  const log=a.startsWith('approve')?team?.find(x=>x.id===id):null
  popup(label,'<p>'+(log?code(log.person)+' · '+date(log.at)+' · '+log.sec+' 秒 · '+money(log.cents)+'。':target?code(id)+' · '+esc(target.alias)+'。':'')+desc+'</p>'+btn('ok_'+a,'确认'+label,'primary'));return
 }
 if(a.startsWith('manage')){focusRow=id;render();return}
 if(a.startsWith('preview')){stage=id;render();return}
 if(a.startsWith('aiLesson'))return analyze('lesson',id)
 if(a.startsWith('edit'))return editor(id||current||state.people[0]?.id)
 if(a.startsWith('rate')){
  return save('rate',{id,rate:payRate($('#rate').value)},4,'已保存，下一次计时生效。')
 }
 switch(a){
 case 'login':T06.login();break
 case 'refresh':await pull(true);break
 case 'join':join();break
 case 'claim':await save('claim',{token:$('#invite').value.trim()},0,'岗位绑定成功。');break
 case 'copy':
  try{await navigator.clipboard.writeText($('#token').value);pop.querySelector('[data-act=copy]').textContent='已复制'}catch{$('#token').select();pop.querySelector('[data-act=copy]').textContent='已选中，请复制'}
  break
 case 'close':pop.close();break
 case 'big':big=!big;try{localStorage.setItem('tongban.large',big?'on':'off')}catch{}access();$('[data-act=big]').focus();message(big?'已开启大字模式':'已恢复标准字号');break
 case 'read':narrate();break
 case 'voice':voice();break
 case 'listen':listen();break
 case 'dictate':$('#dictationHelp').hidden=false;$('#command').setAttribute('aria-describedby','dictationHelp');$('#command').focus();break
 case 'checkDevice':checkDevice();break
 case 'sample':narrate(true);break
 case 'heard':mark('speaker','本人确认听清');voiceStatus('已记录试读结果。');break
 case 'notHeard':mark('speaker','未听清');voiceStatus('请检查音量、输出设备和中文语音包。',true);break
 case 'testMic':listen(true);break
 case 'readerPass':case 'readerFail':mark('reader',a==='readerPass'?'本人确认听见':'未听见');voiceStatus(a==='readerPass'?'已记录读屏反馈，请继续核对培训流程。':'请检查系统读屏是否开启，再用 Tab 定位按钮。');break
 case 'deviceReport':deviceReport();break
 case 'confirmVoice':{
  const proposal=pendingAction;pendingAction=null;pop.close()
  if(!proposal||proposal.employee!==current||proposal.job!==JSON.stringify(state.live))return message('岗位或班次状态已变更，请重新发出指令。')
  await action(proposal.act);break
 }
 case 'commit':await save('availability',{id:editing,avail:draft},1,'时段已保存，班表已更新。');break
 case 'answer':{
  let ans=$('input[name=answer]:checked')
  if(!ans){$('#hint').textContent='请选择一项。';return}
  await save('lesson',{stage,choice:Number(ans.value)},stage===2?0:2,stage===2?'培训打卡成功，可以上岗。':'已通过本节。');break
 }
 case 'start':
  if(job)return message('当前有计时任务。')
  if(!mine()){tab=0;render();return message('请先绑定自己的岗位。')}
  if(!state.passed){tab=2;render();return message('请先完成培训。')}
  popup('确认开始计时','<p>'+code(current)+' · '+esc(mine().alias)+' · '+money(mine().rate)+' / 小时。</p>'+
   (shifts().includes(state.slot)?'<p>请确认已和现场伙伴交接。</p>'+btn('regular','确认开始','primary'):'<p>现在不在固定班次内，仅在与现场伙伴确认后开始临时支援。</p>'+btn('extra','已确认，开始临时计时','primary')));break
 case 'regular':case 'extra':await save('start',{support:a==='extra'},0,'已开始计时。');break
 case 'pause':case 'resume':
  if(!job)return message('当前没有计时任务。')
  await save(a,ref,0,a==='pause'?'已暂停。':'已继续计时。');break
 case 'end':
  if(!job)return message('当前没有计时任务。')
  popup('结束并结算？','<p>请确认已经交接。当前 <b id="estimate">'+clock(elapsed())+' · '+money(cost())+'</b>，按服务器收到确认时刻结算。</p>'+btn('settle','确认结束','primary'));break
 case 'settle':await save(a,ref,3,'工时已保存。');break
 case 'team':await showTeam();break
 case 'roster':exportRoster();break
 case 'csv':exportTimes();break
 case 'aiStaff':await analyze('staffing');break
 }
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b)action(b.dataset.act).catch(problem)})
document.addEventListener('change',e=>{
 if(e.target.id==='editId'){editor(Number(e.target.value));$('#editId').focus()}
 if(e.target.id==='person'){focusRow=Number(e.target.value);render(false);$('#person').focus()}
})
pop.onclose=()=>{if(!pop.open){stopListening();pendingAction=null;if($('#diag-speaker'))stopReading();pop.innerHTML=''}}
document.addEventListener('keydown',e=>{
 if(window.JATDictation?.active||!e.altKey||!e.shiftKey||e.ctrlKey||e.metaKey||e.repeat||pop.open||!['KeyV','KeyR'].includes(e.code))return
 e.preventDefault();action(e.code==='KeyV'?'voice':'read')
})
function haltAudio(){stopReading();stopListening('页面切至后台，已停止聆听。')}
window.addEventListener('pagehide',haltAudio)
window.addEventListener('hashchange',()=>{if(['','#swaps','#hours','#rota','#learn'].includes(location.hash))location.reload()})
window.addEventListener('jat-dictation-open',()=>{stopReading();stopListening()})
document.addEventListener('visibilitychange',()=>{if(document.hidden)haltAudio();else if(!pop.open)pull()})
setInterval(()=>{
 if(!state?.live)return
 if($('#clock'))$('#clock').textContent=clock(elapsed())
 if($('#amt'))$('#amt').textContent=money(cost())
 if(pop.open&&$('#estimate'))$('#estimate').textContent=clock(elapsed())+' · '+money(cost())
},300)
setInterval(()=>{if(state&&!document.hidden&&!pop.open&&!activeCall&&!$('#aiOutput')?.dataset.busy&&![4,2].includes(tab)&&!teamMode)pull()},6000)
async function boot(){
 try{
  session=await T06.ready
  managing=!!(session.admin&&wantsManager)
  $('#workspaceNav').hidden=!session.admin
  $('#managerView').hidden=managing;$('#employeeView').hidden=!managing
  $('.brandhint').textContent=managing?'店长后台':'员工工作台'
  if(wantsManager&&!managing){
   history.replaceState(null,'',location.pathname);message('请使用店长账号登录后台。')
  }
  const dest=new Map([['#rota',1],['#learn',2],['#hours',3],['#swaps',5]]).get(location.hash)
  tab=managing?([1,5].includes(dest)?dest:4):dest||0
  await pull(true)
  if(managing&&dest===3)await showTeam()
  else if(!managing&&dest&&dest!==5)history.replaceState(null,'',location.pathname)
 }catch(e){problem(e)}
}
boot()

