(() => {
'use strict'
const $ = id => document.getElementById(id)
const api = T06.api
const meta = {
 overview:['运营概览','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
 30:['市集店铺','M3 11v10h18V11M2 9l3-6h14l3 6a3.33 3.33 0 0 1-6.66 0 3.34 3.34 0 0 1-6.68 0A3.33 3.33 0 0 1 2 9ZM10 21v-5h4v5'],
 31:['企业咨询','M3 3h18v14H9l-6 4zM8 8h8m-8 4h5'],
 32:['住客接待','M3 17v-4a9 9 0 0 1 18 0v4M2 18h20M12 4V2M4 21h16'],
 33:['胶囊支持','M3 5h18v14H3zM3 6l9 7 9-7'],
 34:['咖啡排班','M3 8h14v7a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5ZM17 9h2a3 3 0 0 1 0 6h-2M7 2v3m5-3v3'],
 audit:['操作记录','M4 6v5H0M3 11a9 9 0 1 1 2 7M12 7v6l3 2']
}
const icon = id => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+meta[id][1]+'"/></svg>'
const safe = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const stamp = value => new Date(value).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Shanghai'})
const fmt = num => Number(num).toLocaleString('zh-CN')
const order = ['overview','30','31','32','33','34','audit']
const modes = {all:'全部',active:'营业中',blocked:'后台暂停',inactive:'未公开',open:'待回复',answered:'已回复',cancelled:'已撤回'}
const LIMIT=12
let section, profile, seq=0, filter, data, updated, busy=false, saving=false, noticeTimer
const link = (url,text,cls='jump') => '<a href="'+url+'" class="'+cls+'">'+text+'</a>'
const badge = state => '<span class="badge '+state+'">'+modes[state]+'</span>'
const kpi = (label,n,href,detail) => link(href,'<span>'+label+'</span><b>'+fmt(n)+'</b><small>'+detail+'</small>','kpi')
const empty = (headline,note) => '<div class="empty"><div class="stamp">'+icon(section)+'</div><h3>'+headline+'</h3><p>'+note+'</p></div>'
function message(txt) {
 $('toast').textContent=txt;$('toast').hidden=false;clearTimeout(noticeTimer)
 noticeTimer=setTimeout(()=>$('toast').hidden=true,3500)
}
function gate(msg) {
 ++seq
 $('editor').close();$('desk').hidden=true;$('view').replaceChildren();data=null;$('gate').hidden=false
 $('gate').innerHTML='<h1>管理后台</h1><p>'+safe(msg)+'</p><div class="actions"><button class="primary" id="signIn">'+(profile?.user?'切换账号':'管理员登录')+'</button>'+link('/','返回前台','subtle')+'</div>'
 $('signIn').onclick=()=>T06.login('login')
}
function highlight(s) {
 const counts={'31':s.open31,'32':s.hotelOpen,'33':s.open33,'34':s.pending}
 for(const nav of $('rail').querySelectorAll('a')) {
  const id=nav.hash.slice(1),n=counts[id]
  nav.querySelector('em').textContent=n?fmt(n):''
  if(id===section)nav.setAttribute('aria-current','page')
  else nav.removeAttribute('aria-current')
 }
 $('time').textContent='更新于 '+stamp(s.updated).slice(-5)
}
function history(logs) {
 return logs.map(r=>'<article class="log"><b>'+safe(meta[r.area]?.[0]||r.area)+'</b><div>'+safe(r.action)+'<small>'+safe(r.actor)+' · '+safe(r.target)+'</small></div><time>'+stamp(r.created)+'</time></article>').join('')
}
function overview(s,d) {
 const n=s.open31+s.open33+s.hotelOpen
 const tasks=[['31','企业咨询',s.open31],['32','住客请求',s.hotelOpen],['33','胶囊工具求助',s.open33],['34','工时审批',s.pending]].sort((a,b)=>b[2]-a[2])
 const metrics=kpi('待回复',n,'#'+tasks.find(t=>t[0]!=='34')[0],'咨询、住客及工具支持')+kpi('营业中店铺',s.active,'#30','共 '+fmt(s.stores)+' 家 · 暂停 '+fmt(s.blocked)+' 家')+kpi('值班计时中',s.working,'#34','已认领 '+fmt(s.linked)+' / '+fmt(s.people)+' 个岗位')+kpi('待核工时',s.pending,'/34/?manage=1#hours','前往核对工时单 ↗')
 const todo=tasks.map(([i,t,c])=>link('#'+i,'<span class="stamp">'+icon(i)+'</span><b>'+t+'</b><span class="count '+(c?'hot':'')+'">'+(c?fmt(c)+' 项待处理':'暂无待办')+'</span><i>›</i>','task')).join('')
 const shortcut=(i,txt)=>link('#'+i,'<span>'+meta[i][0]+'</span><b>'+txt+'</b><i>›</i>','quick')
 const countLinks=shortcut('31',fmt(s.reports)+' 份诊断记录')+shortcut('33',fmt(s.letters)+' 封已存密信')+shortcut('34',fmt(s.readySlots)+' / '+fmt(s.slots)+' 班具备上岗资格')
 return '<div class="metrics">'+metrics+'</div><div class="cols"><section class="panel"><h3>待办事项</h3>'+todo+'</section><section class="panel"><h3>服务概况</h3>'+countLinks+'<p>诊断记录含草稿。后台仅统计报告与密信数量，不显示正文。</p></section></div>'+
 '<section class="panel"><div class="split"><h3>最近操作</h3>'+link('#audit','查看全部 ›')+'</div>'+(history(d.logs)||'<p class="quiet">暂无操作记录。处理工单、管理店铺或调整班次后，这里会显示操作时间和经办人。</p>')+'</section>'
}
function shift(s) {
 const choices=[['','员工管理','新增员工、编辑名字或删除员工，安排可用时段与时薪。'],['#rota','周班表','查看上岗资格，邀请已培训员工替班，跟进交接。'],['#hours','团队工时','核对计时、休息时长与待审批金额。']]
 return '<div class="metrics">'+kpi('员工人数',s.people,'/34/?manage=1',s.linked+' 人已绑定 · '+s.readyPeople+' 人已培训')+kpi('具备上岗资格的班次',s.readySlots,'/34/?manage=1#rota',s.scheduled+' 班已排 · 共 '+s.slots+' 班')+kpi('值班计时中',s.working,'/34/?manage=1#hours','已排除暂停计时')+kpi('待核工时',s.pending,'/34/?manage=1#hours','待审批记录')+'</div><section class="panel"><h3>店长工作台</h3>'+link('/34/?manage=1#swaps','<div><b>替班与交接</b><small>'+fmt(s.swapPending)+' 份邀请等待回应 · '+fmt(s.slots-s.scheduled)+' 班空缺 · '+fmt(s.scheduled-s.readySlots)+' 班待绑定或培训</small></div><i>↗</i>','task')+choices.map(([hash,t,desc])=>link('/34/?manage=1'+hash,'<div><b>'+t+'</b><small>'+desc+'</small></div><i>↗</i>','task')).join('')+'</section>'
}
function intro(s) {
 if(section==='30')return '共 '+s.stores+' 家店铺，'+s.active+' 家营业中，'+s.blocked+' 家由后台暂停。仅展示已公开过的资料。'
 if(section==='31')return '有 '+s.open31+' 条咨询待回复。'+s.reports+' 份诊断记录归用户所有，后台仅接收用户主动发来的问题。'
 if(section==='33')return '有 '+s.open33+' 条求助待回复。信箱共保存 '+s.letters+' 封加密信件，请勿索取原文、密文或口令。'
 if(section==='32')return '最近 7 天的住客请求 · '+s.hotelOpen+' 条待回复'
 return '记录店铺管理、工单回复、手册维护和排班操作。'
}
function searchBar() {
 const market=section==='30'
 const options=market?['all','active','blocked','inactive']:['open','all','answered','cancelled']
 const prompt=market?'店名、地点或店号':section==='32'?'主题、单号或回复':'问题、单号或回复'
 return '<form id="filter"><div class="row"><input id="keyword" type="search" aria-label="搜索'+meta[section][0]+'" maxlength="120" autocomplete="off" placeholder="'+prompt+'" value="'+safe(filter.q)+'"><button type="submit" class="primary">搜索</button></div>'+
 '<div class="tabs">'+options.map(k=>'<button type="button" data-state="'+k+'" aria-pressed="'+(k===filter.state)+'">'+modes[k]+'</button>').join('')+'</div></form>'
}
function pager(n) {
 const left=filter.offset>0,right=filter.offset+LIMIT<n
 return '<div class="pager"><span>共 '+fmt(n)+' 条</span>'+(left||right?'<button class="subtle" data-step="-1" '+(left?'':'disabled')+'>上一页</button><span>'+ (1+filter.offset/LIMIT)+' / '+Math.ceil(n/LIMIT)+'</span><button class="subtle" data-step="1" '+(right?'':'disabled')+'>下一页</button>':'')+'</div>'
}
function shop(r,i) {
 const key=r.blocked?'blocked':r.active?'active':'inactive'
 const goods=r.products.map(p=>'<span>'+safe(p.name)+' <b>¥'+(p.cents/100).toFixed(2)+'</b></span>').join('')
 return '<article class="record"><div class="split"><h3>'+safe(r.name)+'</h3>'+badge(key)+'</div>'+
 '<small>店号 '+safe(r.id)+' · '+stamp(r.changed)+' 更新</small><p>'+safe(r.where)+'</p>'+
 (goods?'<div class="goods">'+goods+'</div>':'')+
 (r.blocked?'<div class="reason">暂停原因　'+safe(r.reason)+(r.restore?'':'<br>商家已保存新草稿。解除限制后，需要商家自行确认发布。')+'</div>':'')+
 (r.active||r.blocked?'<div class="actions">'+(r.active?'<a class="jump" href="/30/?s='+encodeURIComponent(r.id)+'" target="_blank" rel="noopener">查看顾客页 ↗</a>':'')+
 '<button class="'+(r.blocked?'primary':'danger')+'" data-index="'+i+'">'+(r.blocked?(r.restore?'恢复营业':'解除限制'):'暂停展示')+'</button></div>':'')+'</article>'
}
function ticket(t,i) {
 const kind=t.lang?(t.lang==='en'?'英文住客':'中文住客'):meta[section][0]
 return '<article class="record"><div class="split"><b>'+kind+'</b>'+badge(t.state)+'</div><small>'+stamp(t.created)+' · '+safe(t.id)+'</small><p class="question">'+safe(t.message||t.title)+'</p>'+
 (t.reply?'<div class="answer"><b>已回复 · '+stamp(t.changed)+'</b><p>'+safe(t.reply)+'</p></div>':'')+
 (t.state==='open'?'<div class="actions"><button class="primary" data-index="'+i+'">回复</button></div>':'')+'</article>'
}
function listing(s,d) {
 const market=section==='30',audit=section==='audit'
 const actions=section==='32'?'<div class="actions">'+link('/32/?manage=1&tab=book','双语手册 ↗','subtle')+link('/32/?manage=1','接待台 ↗','primary')+'</div>':''
 const rows=audit?history(d.logs):market?d.stores.map(shop).join(''):d.tickets.map(ticket).join('')
 const nothing=filter.q?'没有匹配的记录':filter.state==='open'?'没有待回复的请求':market?'暂无符合条件的店铺':audit?'还没有管理操作':'暂无相关请求'
 return '<div class="intro split"><p>'+intro(s)+'</p>'+actions+'</div>'+(audit?'':searchBar())+
 '<section id="records" class="'+(audit?'panel':'')+'">'+(rows||empty(nothing,filter.q?'请更换关键词，或清空搜索框后重试。':audit?'新的管理操作会按时间显示在这里。':market?'商家发布店铺后，可在这里查看并管理。':'用户提交请求后，可在这里查看处理状态。'))+'</section>'+pager(d.total)
}
async function loadRows() {
 if(section==='overview')return api('audit',{limit:4})
 if(section==='34')return {}
 if(section==='audit')return api('audit',{offset:filter.offset,limit:LIMIT})
 if(section!=='32')return api(section==='30'?'stores':'tickets',{...filter,area:section,limit:LIMIT})
 const {tickets}=await T06.request('32','queue')
 const q=filter.q.toLowerCase()
 const rows=tickets.filter(t=>(filter.state==='all'||t.state===filter.state)&&[t.id,t.title,t.reply].some(v=>v.toLowerCase().includes(q)))
 return {total:rows.length,tickets:rows.slice(filter.offset,filter.offset+LIMIT)}
}
async function load(quiet=false) {
 if(!profile?.admin||$('desk').hidden||quiet&&(busy||$('editor').open))return
 const id=++seq
 busy=true;$('refresh').disabled=true;$('view').setAttribute('aria-busy','true')
 try {
  const [s,d]=await Promise.all([api('summary'),loadRows()])
  if(seq!==id)return
  if(filter.offset&&d.total<=filter.offset){filter.offset=0;return load()}
  $('warn').hidden=true
  highlight(s)
  const digest=JSON.stringify([section,filter,{...s,updated:0},d])
  if(quiet&&(digest===updated||$('view').matches(':focus-within')||$('editor').open||window.JATDictation?.active||$('keyword')?.value!==undefined&&$('keyword').value!==filter.q))return
  data=d;updated=digest
  $('view').innerHTML=section==='overview'?overview(s,d):section==='34'?shift(s):listing(s,d)
 }catch(err){
  if(seq!==id)return
  if(err.status===403)return gate('请重新登录管理员账号后继续。')
  $('warn').textContent=err.message+' 请点刷新重试。';$('warn').hidden=false
 }finally{if(seq===id){busy=false;$('refresh').disabled=false;$('view').setAttribute('aria-busy','false')}}
}
function route(){
 if(!profile?.admin||$('desk').hidden)return
 $('toast').hidden=true
 section=order.includes(location.hash.slice(1))?location.hash.slice(1):'overview'
 filter={q:'',state:section==='30'?'all':'open',offset:0}
 $('title').textContent=meta[section][0];document.title=meta[section][0]+' · 江岸通管理后台'
 $('view').replaceChildren();$('warn').hidden=true;updated=null
 $('rail').querySelector('[href="#'+section+'"]').scrollIntoView({block:'nearest',inline:'nearest'})
 window.scrollTo(0,0);load()
}
function openEditor(row){
 const market=section==='30',restore=market&&row.blocked,hotel=section==='32'
 const dlg=$('editor'),field=$('response'),commit=$('commit')
 const act=market?(restore?(row.restore?'恢复营业':'解除限制'):'暂停展示'):'发送回复'
 $('dlgTitle').textContent=market?act:'回复'+meta[section][0].replace('住客接待','住客')
 $('excerpt').textContent=market?row.name+' · '+row.where:row.message||row.title
 $('inputLabel').hidden=field.hidden=restore;field.required=!restore;field.value=''
 $('inputLabel').textContent=market?'暂停原因（商家可见）':row.lang==='en'?'用英文回复住客':'回复内容'
 field.lang=row.lang==='en'?'en-US':'zh-CN'
 field.maxLength=market?160:500;field.minLength=market?2:1
 field.placeholder=market?'请说明商家需要更正的内容':'请写明下一步如何处理'
 $('hint').textContent=market?(restore?row.restore?'店铺将重新公开，原二维码立即恢复可用。':'解除限制后仍保留草稿，商家确认发布后才公开。':'暂停后，顾客将无法通过原链接和二维码访问店铺。'):'回复后工单结束，用户可在原服务内查看。请勿填写口令或个人联系方式。'
 $('editErr').textContent='';commit.textContent=act;commit.disabled=false;commit.className=market&&!restore?'danger':'primary'
 dlg.showModal()
 if(restore)$('cancel').focus();else field.focus()
 $('editForm').onsubmit=async e=>{
  e.preventDefault();if(saving)return
  const txt=field.value.trim()
  if(!restore&&txt.length<field.minLength){$('editErr').textContent='请填写完整内容。';return}
  saving=true;commit.disabled=true;field.disabled=true
  try{
   if(market)await api('moderate',{id:row.id,rev:row.rev,blocked:!restore,reason:txt})
   else await T06.request(hotel?'32':'admin','reply',{id:row.id,reply:txt})
   dlg.close();message(market?'店铺状态已更新':'已发送回复');load()
  }catch(err){$('editErr').textContent=err.message;if(err.status===403)gate('请重新登录管理员账号。')}
  finally{saving=false;commit.disabled=false;field.disabled=false}
 }
}
$('editor').oncancel=e=>{if(saving)e.preventDefault()}
$('cancel').onclick=$('cross').onclick=()=>{if(!saving)$('editor').close()}
$('editor').onclose=()=>{$('response').value='';$('excerpt').textContent='';$('editForm').onsubmit=null}
$('view').addEventListener('submit',e=>{
 if(e.target.id!=='filter')return
 e.preventDefault();filter.q=$('keyword').value.trim();filter.offset=0;load()
})
$('view').addEventListener('search',e=>{if(e.target.id==='keyword'&&!e.target.value){filter.q='';filter.offset=0;load()}},true)
$('view').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return
 if(b.dataset.index!==undefined)openEditor((data.stores||data.tickets)[Number(b.dataset.index)])
 if(b.dataset.state){filter.state=b.dataset.state;filter.q=$('keyword').value.trim();filter.offset=0;load()}
 if(b.dataset.step){filter.offset=Math.max(0,filter.offset+LIMIT*Number(b.dataset.step));load();window.scrollTo(0,0)}
})
$('refresh').onclick=()=>{if($('keyword'))filter.q=$('keyword').value.trim();load()}
$('settings').onclick=()=>T06.login()
T06.ready.then(me=>{
 profile=me
 if(!me.admin)return gate('当前账号没有管理权限。请使用管理员账号登录。')
 $('gate').hidden=true;$('desk').hidden=false
 if(location.hostname==='127.0.0.1'&&location.protocol==='http:'){
  $('front').href='http://localhost:'+location.port+'/';$('front').textContent='独立前台 ↗'
  $('front').title='在另一个本机地址使用独立会话，可单独登录普通账号'
 }
 $('rail').innerHTML=order.map(k=>link('#'+k,icon(k)+meta[k][0]+'<em></em>','navlink')).join('')
 window.addEventListener('hashchange',route);route()
 const sync=()=>{if(!document.hidden)load(true)}
 setInterval(sync,15000);document.addEventListener('visibilitychange',sync)
}).catch(err=>{$('gate').textContent=err.message+' ';const retry=document.createElement('button');retry.textContent='重新连接';retry.onclick=()=>location.reload();$('gate').append(retry)})
})()
