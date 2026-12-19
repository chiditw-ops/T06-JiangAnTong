(()=>{
const $=id=>document.getElementById(id),api=T06.api
const menu=[
 ['市集开店','三句话，开一家街角小店','核对 AI 整理的商品和标价，检查宣传用语，顾客扫码就能询价。','巷里集','开店 摊主 摊位 问价格 询价 花摊 专卖 商品 定价 市集 分享 营业 扫码 二维码 店铺','<path d="M3 10 5 4h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM5 13v7h14v-7m-9 7v-5h4v5"/>'],
 ['企业诊断','预算有限，哪个流程先改？','从一张业务样单出发，按问题和预算比较三种 AI 方案。','知径','诊断 报价 经营 盘点 管理 AI 流程 库存 对账 制造 提效 预算 改造 样单 质检 整改 报告 成本 企业','<path d="M4 3v17h17M9 15v-3m5 3V9m5 6V5"/>'],
 ['住客服务','入住巴公房子，先读这份指南','中英文询问早餐、出行和建筑故事，也可以直接联系接待台。','巴公房子','住宿 酒店 客房 住客 问答 翻译 交通 景点 入住 退房 早餐 前台 洗衣 历史 接待 房子 guest hotel reception breakfast','<path d="M4 21v-9a8 8 0 0 1 16 0v9M2 21h20M9 21v-9a3 3 0 1 1 6 0v9M5 4l2 2m10 0 2-2"/>'],
 ['时间胶囊','寄给十年后的自己，写点什么？','写一封信，用 AI 绘制信笺，随信加密保存。可选 NFC 读信。','Mark 印','加密 信箱 写信 AI绘图 AI生成 信笺 图案 插画 配图 画风 胶囊 未来 十年 寄信 隐私 密信 余量 容量 nfc 写作 封存 卡片','<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>'],
 ['咖啡排班','远程上岗，从确认班次开始','确认上岗资格，按可用时段排班，临时替班由接班人亲自确认。','同班咖啡','机器人 排班 临时 替班 请假 培训 工时 团队 无障碍 读屏 远程 打卡 考勤 上岗 咖啡 工作 计时 结算 员工','<path d="M4 9h13v4a6.5 6.5 0 0 1-13 0ZM17 10h2a2.5 2.5 0 0 1 0 5h-2M3 21h17M8 3v2m5-2v2"/>']
]
const icon=i=>'<span class="icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+menu[i][5]+'</svg></span>'
const fav=i=>'<a class="fav" href="/'+(i+30)+'/">'+icon(i)+menu[i][0]+'</a>'
let idx=0,user,request=0
$('date').textContent=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'long',day:'numeric',weekday:'short'}).format(new Date())
function feature(n){
 idx=(n+5)%5;const [title,head,sub,brand]=menu[idx];$('category').textContent=brand+'　 /　'+title;$('head').textContent=head;$('sub').textContent=sub;$('picture').src='/img/'+(30+idx)+'.webp';$('picture').alt=title;$('focus').href='/'+(idx+30)+'/'
 Array.from($('dots').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===idx)))
 $('rail').innerHTML=menu.map(([t,h,s,b],i)=>i===idx?'':'<a class="entry" href="/'+(30+i)+'/"><div class="mini"><img src="/img/'+(30+i)+'.webp" alt=""><span class="flag">AI 生成</span></div><div><small>'+t+'</small><b>'+h+'</b></div></a>').join('')
}
menu.forEach(([name,head,sub,label],i)=>{const btn=document.createElement('button');btn.ariaLabel='查看'+name;btn.onclick=()=>feature(i);$('dots').append(btn)})
$('prev').onclick=()=>feature(idx-1);$('next').onclick=()=>feature(idx+1);feature(0)
$('directory').innerHTML=menu.map(([name,head,sub,label],i)=>'<a class="dir" href="/'+(30+i)+'/"><div class="mini"><img loading="lazy" alt="" src="/img/'+(30+i)+'.webp"><span class="flag">AI 生成</span></div><small>'+label+'</small><h3>'+name+'</h3><p>'+sub+'</p><span class="directoryLink">进入服务　↗</span></a>').join('')
let tx=0,ty=0
$('hero').addEventListener('touchstart',e=>{tx=e.touches[0].clientX;ty=e.touches[0].clientY},{passive:true})
$('hero').addEventListener('touchend',e=>{let dx=e.changedTouches[0].clientX-tx,dy=e.changedTouches[0].clientY-ty;if(Math.abs(dx)>50&&Math.abs(dx)>1.7*Math.abs(dy))feature(idx+(dx<0?1:-1))},{passive:true})
const submit=$('search').querySelector('.go'),manual=$('localOnly')
function resetSearch(){
 request++;$('result').hidden=true;$('matches').replaceChildren();$('links').replaceChildren()
 submit.disabled=manual.disabled=false;$('result').setAttribute('aria-busy','false')
}
$('dismiss').onclick=()=>{resetSearch();$('query').focus()}
$('query').oninput=resetSearch
$('query').onkeydown=e=>{if(e.key==='Escape')resetSearch()}
function block(tag,kind,txt){
 const b=document.createElement(tag);b.className=kind;if(txt)b.textContent=txt;return b
}
function rankNow(q){
 const words=q.toLowerCase().split(/[\s，。!?、]+/).filter(Boolean)
 return menu.map((x,i)=>[i,words.reduce((sum,w)=>sum+Number(x.slice(0,5).join(' ').toLowerCase().includes(w))+(x[4]+' '+x[0]+' '+x[3]).toLowerCase().split(' ').filter(t=>t&&w.includes(t)).length,0)]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).map(r=>r[0])
}
function shortcut(id,q){
 const c=block('button','pill relay',id===32?'向住客助手提问':'带入企业问答')
 c.type='button'
 c.onclick=()=>{
  try{sessionStorage.setItem('jat.search.'+id,JSON.stringify({q,time:Date.now()}));location.assign('/'+id+'/#ask')}
  catch{$('answer').textContent='浏览器不允许暂存问题，请点选服务并在对应页面输入。'}
 }
 return c
}
async function search(useModel){
 const q=$('query').value.trim()
 resetSearch()
 const seq=request
 const current=()=>request===seq
 const area=$('matches'),result=$('result')
 result.hidden=false
 let quick=rankNow(q)
 if(!q){
  $('rtitle').textContent='你想办什么事？';$('answer').textContent='试试“上月工时”“我想存一封十年后读的信”或“退房后能寄存行李吗”。'
  $('links').innerHTML=menu.map((_,i)=>fav(i)).join('');$('query').focus();return
 }
 result.setAttribute('aria-busy','true')
 const ai=useModel&&q.length>=2
 submit.disabled=ai;manual.disabled=!ai
 $('rtitle').textContent=ai?'AI 正在查找站内服务…':'关键词搜索'
 $('answer').textContent=ai?'可以先查看匹配的记录与服务。':'正在查询服务、住客手册和我的记录…'
 $('links').innerHTML=quick.map(fav).join('')
 let model,local,aiIssue='',localIssue=''
 function draw(){
  if(!current())return
  const cards=[],seen=new Set()
  const append=(items,category)=>{
   for(const it of items||[]){
    if(!it||!Number.isInteger(it.id)||it.id<30||it.id>34||!it.path?.startsWith('/'+it.id+'/'))continue
    const key=it.source==='服务'?it.path:it.source+it.title+it.path
    if(seen.has(key))continue
    seen.add(key);cards.push({...it,category:category||it.source})
   }
  }
  append(model?.hits,'AI 推荐');append(local?.personal);append(local?.articles);append(local?.services)
  if(aiIssue||model||!ai){
   $('rtitle').textContent=model?.hits?.length?'AI 搜索结果':aiIssue?'关键词结果 · AI 未完成':!cards.length?'没有匹配的结果':'关键词结果'
   $('answer').textContent=aiIssue||model?.reason||(cards.length?'仅匹配站内资料，搜索词没有发送给模型。':'试试“盘点”“早餐”或输入已保存的店铺和报告名称。')
  }
  if(localIssue)$('answer').textContent+=' '+localIssue
  area.replaceChildren()
  if(cards.length||model)$('links').replaceChildren()
  const offered=new Set()
  for(const it of cards){
   const b=block('article','hit'+(it.category==='AI 推荐'?' primaryHit':''))
   const a=block('a','hitLink');a.href=it.path
   const lead=block('div','hitTop')
   lead.append(block('small','',it.category),block('span','',menu[it.id-30][0]+' ↗'))
   a.append(lead,block('strong','',it.title),block('span','hitNote',it.summary));b.append(a)
   if(ai&&it.category==='AI 推荐'&&['hotel','consult'].includes(it.key)&&!offered.has(it.id)&&!aiIssue){
    b.append(shortcut(it.id,q));offered.add(it.id)
   }
   area.append(b)
  }
 }
 const tasks=[api('search',{q}).then(d=>local=d,e=>localIssue=e.message).then(draw)]
 if(ai)tasks.push(api('find',{q}).then(d=>model=d,e=>aiIssue=e.message).then(draw))
 try{await Promise.all(tasks)}
 finally{if(current()){result.setAttribute('aria-busy','false');submit.disabled=manual.disabled=false}}
}
$('search').onsubmit=e=>{e.preventDefault();if(!submit.disabled)search(true)}
manual.onclick=()=>search(false)
function pins(){const items=user?.pins||[];$('pins').innerHTML=items.length?items.map(n=>fav(n-30)).join(''):'<p class="hint">点击「管理」把常用服务放在这里。</p>'}
async function summary(){
 const btn=$('refresh');btn.disabled=true
 try{user=await T06.ready
 const r=await api('summary')
 $('connection').textContent='已同步 '+new Date().toLocaleTimeString('zh-CN',{hour12:false,hour:'2-digit',minute:'2-digit'})
 $('avatar').textContent=user.admin?'管':Array.from(user.user||'访')[0].toUpperCase()
 $('accountTitle').textContent=user.admin?'管理员':user.user||'访客空间'
 $('tips').textContent=user.admin?'前台视角 · 管理后台在右上角':user.user?'管理我的服务':'注册后可跨设备使用'
 let names=['营业中店铺','诊断报告',r.admin?'待回复工单':'待处理请求','加密信件',r.admin?'待审工时单':'我的工时单']
 const shortNames=['营业店铺','诊断报告',r.admin?'待回复':'待处理','已存密信',r.admin?'待审工时':'工时单']
 $('stats').innerHTML=names.map((n,i)=>'<a class="metric" href="/'+(30+i)+'/'+(r.admin&&(i===2||i===4)?'?manage=1'+(i===4?'#hours':''):'')+'" aria-label="'+n+' '+r.counts[i]+'">'+icon(i)+'<span class="fullName">'+n+'</span><span class="shortName">'+shortNames[i]+'</span><em>'+r.counts[i]+'</em><i>›</i></a>').join('')
 pins()
 }catch(e){$('connection').textContent='同步失败';$('stats').textContent=e.message;$('tips').textContent='请检查服务状态';$('avatar').textContent='江';pins()}
 finally{btn.disabled=false}
}
$('refresh').onclick=summary;$('profile').onclick=()=>T06.login();summary();window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
$('close').onclick=()=>$('box').close()
$('edit').onclick=()=>{
 if(!user)return summary()
 $('modalTitle').textContent='编辑常用服务'
 $('inside').innerHTML=menu.map((m,i)=>'<label class="selectRow">'+m[0]+'<input type="checkbox" value="'+(30+i)+'" '+(user.pins.includes(30+i)?'checked':'')+'></label>').join('')+'<button class="pill" id="save">保存</button><p id="err" role="alert"></p>';$('box').showModal()
 $('save').onclick=async()=>{try{user=await api('pins',{pins:Array.from(document.querySelectorAll('#inside :checked'),e=>Number(e.value))});Object.assign(await T06.ready,user);pins();$('box').close()}catch(e){$('err').textContent=e.message}}
}
$('privacy').onclick=()=>{$('modalTitle').textContent='隐私与使用说明';$('inside').innerHTML='<p>访客资料与当前浏览器的会话关联。首次注册可保留访客资料。清理浏览器数据或退出前，请先保存需要的文件。</p><p>使用 AI 功能时，相应问题或经确认的内容将交由服务方配置的模型处理。请勿输入证件、密码和其他敏感资料。金额、库存与服务条件以业务页面核对的记录为准。</p><p>顾客店铺页对持有分享地址的人开放。密信只在本机解锁，请单独妥善保管口令。登录用户在共用电脑上使用后请退出。</p><p>站内配图均为 AI 生成的视觉示意，实际服务请向经营者确认。</p>';$('box').showModal()}
})()
