(()=>{
'use strict'
const titles=['市集开店','企业诊断','住客服务','时间胶囊','咖啡排班'],area=location.pathname.split('/')[1],current=Number(area),root=document.getElementById('hub');
if(window.T06)return;
let theme='light',profile=null
try{theme=localStorage.getItem('jat.theme')==='dark'?'dark':'light'}catch{}
function setTheme(n){theme=n;document.documentElement.dataset.theme=n;try{localStorage.setItem('jat.theme',n)}catch{};if(q('#theme')){q('#theme').innerHTML=theme==='light'?moon:sun;q('#theme').title=q('#theme').ariaLabel=theme==='light'?'切换深色模式':'切换浅色模式'}window.dispatchEvent(new CustomEvent('jat-theme',{detail:n}))}
const icon=s=>'<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round">'+s+'</svg>'
const moon=icon('<path d="M21 12.3A9 9 0 1 1 11.7 3 7 7 0 0 0 21 12.3Z"/>'),sun=icon('<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>')
const dictation=document.createElement('script')
dictation.src='/dictation.js'
document.head.append(dictation)
const shadow=(root||document.createElement('div')).attachShadow({mode:'open'}),q=s=>shadow.querySelector(s)
const brand='<svg viewBox="0 0 43 39" width="43" height="39" aria-hidden="true"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#9847fc"/><stop offset="1" stop-color="#4b03c0"/></linearGradient></defs><path fill="url(#g)" d="M1 21C8 18 12 7 18 3Q24-1 31 4L25 11Q21 8 18 14L11 24Q8 28 1 26Z"/><path fill="url(#g)" d="M2 31Q11 33 16 26L25 13Q34 2 42 10L41 17Q37 13 33 19L24 32Q17 42 2 36Z"/><circle fill="#12baa3" cx="36.4" cy="30.2" r="5.3"/></svg>'
// Reuse one set of six links at both breakpoints, preserving route and accessible names.
const services=[
 ['首页','<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>'],
 ['市集','<path d="M3 10v10h18V10M2 9l2-6h16l2 6a3.3 3.3 0 0 1-6.65 0 3.35 3.35 0 0 1-6.7 0A3.3 3.3 0 0 1 2 9ZM9 20v-5h6v5"/>'],
 ['诊断','<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 16v-3m4 3V8m4 8v-5"/>'],
 ['住客','<path d="M3 20V5m0 12h18v3m-18-7h18v4m-10-4V8h7a3 3 0 0 1 3 3v2"/><circle cx="7" cy="9" r="1.8"/>'],
 ['胶囊','<rect x="2" y="5" width="20" height="14" rx="3"/><path d="m3 7 9 6 9-6"/>'],
 ['排班','<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-12 5 2 2 4-4"/>']
]
const serviceLinks=services.map(([short,path],i)=>{
 const name=i?titles[i-1]:'首页',href=i?'/'+(i+29)+'/':'/'
 const selected=i?current===i+29:!area
 return '<a href="'+href+'" aria-label="'+name+'"'+(selected?' aria-current="page"':'')+'>'+icon(path)+'<span class="full">'+name+'</span><span class="compact">'+short+'</span></a>'
}).join('')
shadow.innerHTML='<style>@import url(/nav.css);</style><header><div class="bar"><a class="brand" href="/" aria-label="江岸通首页">'+brand+'<b>江岸通</b></a><nav aria-label="主要服务">'+serviceLinks+'</nav><div class="buttons"><a id="switchView" href="/admin/" hidden>管理后台</a><button id="theme"></button><button id="account">我的账号</button></div></div></header><dialog id="dialog" aria-labelledby="cap"><div class="row"><h2 id="cap">登录</h2><button aria-label="关闭" id="close">×</button></div><div id="body"></div><p id="notice" role="alert"></p></dialog>'
setTheme(theme)
// A soft keyboard reduces the visual viewport on iOS and Android. Do not hide
// the bar simply because a hardware keyboard or screen reader focused a field.
function updateKeyboard(){
 const vv=window.visualViewport,el=shadow.activeElement||document.activeElement
 const editing=el?.matches('textarea,input:not([type=checkbox]):not([type=radio]):not([type=button]),[contenteditable=true]')
 const keyboard=editing&&vv&&vv.scale<1.1&&window.innerHeight-vv.height>110
 document.documentElement.toggleAttribute('data-t06-keyboard',!!keyboard)
 q('nav').hidden=!!keyboard&&matchMedia('(max-width:870px)').matches
}
window.visualViewport?.addEventListener('resize',updateKeyboard)
window.addEventListener('focusin',updateKeyboard)
window.addEventListener('focusout',()=>requestAnimationFrame(updateKeyboard))
window.addEventListener('pageshow',updateKeyboard)
window.addEventListener('storage',e=>{if(e.key==='jat.theme')setTheme(e.newValue==='dark'?'dark':'light')})
q('#theme').onclick=()=>setTheme(theme==='dark'?'light':'dark')
q('#close').onclick=()=>q('#dialog').close()
async function post(a,op,body={}){
 const headers={'Content-Type':'application/json'}
 if(profile)headers['X-Profile']=profile.uid
 let res,json
 try{res=await fetch('/api/'+a+'/'+op,{method:'POST',headers,body:JSON.stringify(body),credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(a==='33'&&op==='art'?195000:(a==='31'||a==='32')?95000:65000)});json=await res.json()}
 catch(err){throw new Error(err.name==='TimeoutError'?'服务响应较慢。请先刷新记录，确认操作是否已完成。':'连接中断，请检查服务后重试。')}
 if(!res.ok){const err=Error(json.error||'请求没有完成。');err.status=res.status;throw err}return json
}
async function session(){
 const match=location.hash.match(/^#desk=([a-zA-Z0-9_-]+)$/)
 if(match){history.replaceState(null,'',location.pathname+location.search);try{profile=await post('auth','desktop',{ticket:match[1]})}catch{}}
 if(!profile)profile=await post('auth','me')
 const view=q('#switchView')
 view.hidden=!profile.admin&&area!=='admin'
 if(area==='admin'){view.href='/';view.textContent='返回前台'}
 const name=profile.admin?'管理员':profile.user||'注册 / 登录'
 q('#account').textContent=name;q('#account').title=name
 return profile
}
const ready=session();ready.catch(()=>{q('#account').textContent='重新连接'})
const api=async(op,data={})=>{await ready;return post(area||'auth',op,data)}
async function login(mode){
 let me;try{me=await ready}catch{location.reload();return}
 if(!mode||typeof mode!=='string')mode=me.user?'account':'login'
 const account=mode==='account',register=mode==='register',password=mode==='password'
 const form=account?'':('<form id="form">'+(!password?'<label>用户名<input name="user" required minlength="3" maxlength="32" autocomplete="username" placeholder="3 至 32 位名称"></label>':me.admin&&!me.passwordSet?'':'<label>当前密码<input name="old" required type="password" autocomplete="current-password"></label>')+'<label>'+(password?'新密码':'密码')+'<input type="password" name="password" required minlength="10" maxlength="120" autocomplete="'+(mode==='login'?'current-password':'new-password')+'" placeholder="至少 10 位"></label>'+(register||password?'<label>再输入一次<input type="password" required name="repeat" autocomplete="new-password"></label>':'')+'<button class="primary" id="save">'+(register?'注册并保存当前资料':password?'保存新密码':'登录')+'</button></form>')
 q('#cap').textContent=account?(me.admin?'管理中心':'我的账号'):register?'创建账号':password?'设置密码':'登录江岸通'
 q('#notice').textContent=''
 q('#body').innerHTML=account?'<div class="person"><span id="who"></span><small>'+(me.admin?'管理员':'个人账号')+'</small></div>'+(me.admin?'<div class="links"><a href="/admin/">管理后台 ↗</a><a href="/32/?manage=1">住客接待与手册管理 ↗</a><a href="/34/?manage=1">排班与员工管理 ↗</a></div><p id="status"></p>':'')+'<div class="stack"><button id="password">'+(me.admin&&!me.passwordSet?'设置管理员密码':'修改密码')+'</button><button id="logout">退出账号</button></div>':form+(password?'':'<p>'+(register?'注册可保留此浏览器当前访客资料。请勿用证件号或手机号注册。':'新用户请先注册以保留访客资料。登录其他账号不会合并当前访客资料。')+'</p><button id="switch">'+(register?'已有账号，去登录':'创建账号')+'</button>')
 const error=e=>{q('#notice').textContent=e.message}
 if(account){
  q('#who').textContent=me.user
  if(me.admin)q('#status').textContent=(me.ai?'已配置模型服务':'请在服务端配置模型授权')+(me.lan?.length?' · 同网地址 '+me.lan.join('   '):'')+(me.passwordSet?'':'。如需另开浏览器登录，请设置管理员密码。')
  q('#password').onclick=()=>login('password')
  q('#logout').onclick=async()=>{try{await post('auth','logout');notifyAccount();location.replace('/')}catch(e){error(e)}}
 }else{
  if(q('#switch'))q('#switch').onclick=()=>login(register?'login':'register')
  q('#form').onsubmit=async e=>{
   e.preventDefault()
   let val=Object.fromEntries(new FormData(e.target))
   if((register||password)&&val.repeat!==val.password)return error(Error('两次输入的密码不一致。'))
   delete val.repeat
   const btn=q('#save');btn.disabled=true
   try{await post('auth',mode,val);notifyAccount();location.reload()}catch(ex){error(ex);btn.disabled=false}
  }
 }
 if(!q('#dialog').open)q('#dialog').showModal()
 q('input')?.focus()
}
function notifyAccount(){try{localStorage.setItem('jat.sessionChanged',String(Date.now()))}catch{}}
window.addEventListener('storage',e=>{if(e.key==='jat.sessionChanged'&&(area==='admin'||profile?.admin))location.reload()})
window.addEventListener('pageshow',e=>{if(e.persisted&&(area==='admin'||profile?.admin))location.reload()})
q('#account').onclick=()=>login()
window.T06={ready,api,login,setTheme,request:async(a,op,data={})=>{await ready;return post(a,op,data)}}
})()

