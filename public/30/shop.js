'use strict'
const $=id=>document.getElementById(id), els=q=>[...document.querySelectorAll(q)]
const fieldIds=['name','goods','where'], sid=new URLSearchParams(location.search).get('s'),guest=sid!==null
const kinds=['flower','coffee','pottery','bread','postcard','market','tea'],labels=['花艺','咖啡','手作','烘焙','文创','综合市集','茶饮']
const money=cents=>String(cents/100)
const pic=category=>'/img/'+(category==='market'?'30':kinds.includes(category)?category:'general')+'.webp'
const node=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el}
function btn(title,fn,cls){const el=node('button',title,cls);el.type='button';el.onclick=fn;return el}
function photo(src,alt=''){const im=node('img');im.src=src;im.alt=alt;return im}
function go(id){$(id).scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})}
function visibleOnPhone(id){if(innerWidth<=820)go(id)}
function cleanKey(s){return s.toLowerCase().normalize('NFKC').replace(/\s/g,'')}
function note(msg='',bad=false){$('notice').textContent=msg;$('notice').classList.toggle('error',bad)}
let timer
function toast(text){clearTimeout(timer);$('toast').textContent=text;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,4200)}
function showError(error){let message=error?.message||'网络连接失败，请稍后重试。';if(!guest)note(message,true);toast(message)}
const localWarn='浏览器预览只使用店铺标价。发布后，顾客可以向 AI 询问选品和商品信息。'
const liveWarn='算价使用店铺现价。选品和开放问题会交由 AI 匹配，勿输入私人资料。'
const initial='请核对店名、标价和营业时间。'
let me, saved=null, doc=null, collection=[], dirty=false, picked=-1, busy=false, threadId=0, recognizer
let custom=new Map(),coverKind='market'
for(const e of els('dialog')){
 const h=e.querySelector('h2');if(!h.id)h.id=e.id+'Title'
 e.setAttribute('aria-labelledby',h.id);e.querySelector('.close').onclick=()=>e.close()
}
function confirmAction(title,text,yes='确认'){
 const dialog=$('confirm');$('confirmTitle').textContent=title;$('confirmText').textContent=text;$('yes').textContent=yes
 return new Promise(resolve=>{dialog.returnValue='';dialog.addEventListener('close',()=>resolve(dialog.returnValue==='yes'),{once:true})
 $('yes').onclick=()=>dialog.close('yes');$('no').onclick=()=>dialog.close();dialog.showModal();$('no').focus()})
}
async function canChange(){return !busy&&(!dirty||await confirmAction('放弃还未保存的修改？','当前店铺有新修改。关闭后将恢复到最近保存的版本。','放弃修改'))}
function autoStyle(name,fallback='market'){
 const t=name.toLowerCase()
 if(/咖啡|美式|拿铁|卡布|浓缩|冷萃|摩卡|玛奇朵|澳白|豆乳|玛奇|espresso|latte/.test(t))return 'coffee'
 if(/茶|奶盖|乌龙|茉莉|米酿|冰饮|果汁|汽水|柠檬|西瓜汁|青梅汁|桃子冰|果饮|气泡水|可乐/.test(t))return 'tea'
 if(/陶|杯|小碟|花插|碗|盘|瓷|瓦罐/.test(t))return 'pottery'
 if(/盐卷|可颂|面包|贝果|曲奇|奶酪|可丽露|蛋糕|吐司|法棍|饼干/.test(t))return 'bread'
 if(/贴纸|手账|明信片|贺卡|卡片|地图|相册|邮票/.test(t))return 'postcard'
 if(/花束|雏菊|向日葵|玫瑰|郁金香|洋桔梗|满天星|绣球|康乃馨/.test(t))return 'flower'
 return fallback
}
function toDoc(parsed){
 const products=parsed.items.map(([name,price])=>{
  const existing=custom.get(cleanKey(name))
  return {name,cents:Math.round(price*100),photo:existing?.photo||'',style:existing?.style||autoStyle(name,coverKind)}
 })
 if(products.length>16)throw Error('每家店铺最多展示 16 件商品。')
 return {name:parsed.name,where:parsed.where,category:coverKind,products}
}
function formDoc(){return toDoc(parse([...fieldIds.map(k=>$(k).value),0]))}
function asLine(products){return products.map(x=>x.name+' '+money(x.cents)+' 元').join('，')}
function authFields(shop){return {id:shop?.id,rev:shop?.rev}}
function base64QR(text){
 const qr=new QR(0,0);qr.addData(binary(text));qr.make()
 const cnv=$('code'),ctx=cnv.getContext('2d');cnv.width=cnv.height=(qr.moduleCount+8)*8
 ctx.fillStyle='#fff';ctx.fillRect(0,0,cnv.width,cnv.height);ctx.fillStyle='#130f21'
 qr.modules.forEach((row,y)=>row.forEach((v,x)=>{if(v)ctx.fillRect((x+4)*8,(y+4)*8,8,8)}))
 return cnv.toDataURL()
}
function binary(s){return String.fromCharCode(...new TextEncoder().encode(s))}
function say(text,cls=''){const p=node('p',text,cls);$('thread').append(p);$('thread').scrollTop=$('thread').scrollHeight;return p}
function refreshState(){
 if(guest)return
 $('openShare').hidden=$('share').hidden=!saved?.active||dirty
 $('print').hidden=!saved||dirty
 const held=!!saved?.blocked
 $('moderation').hidden=!held
 $('moderation').textContent=held?'后台已暂停这家店铺。原因是「'+saved.reason+'」。可先保存整改草稿，待管理员解除限制后重新发布。':''
 $('switch').disabled=held
 const live=saved?.active, caption=held?'暂停展示':live?'已发布':saved?'已下架':picked>=0?'示例':'新建'
 $('stage').textContent=live?'营业中':saved?'未公开':'创建店铺'
 $('heading').textContent=saved?'编辑店铺':'三句话，开个小店'
 $('mode').textContent=dirty?'未保存':caption
 $('mode').classList.toggle('active',live&&!dirty)
 $('lifecycle').hidden=!saved
 $('switch').textContent=live?'暂停营业':'重新上架'
 $('draft').hidden=!!live
 $('publish').querySelector('span').textContent=live?'更新店铺':'发布店铺'
 $('publish').disabled=held||!!live&&!dirty
 for(const [i,b] of els('#samples button').entries()){
  b.setAttribute('aria-pressed',String(i===picked));b.classList.toggle('active',i===picked)
 }
}
function display(shop,reset=true){
 $('ask').hidden=!shop.products.length
 document.querySelector('.rightTools').hidden=!shop.products.length
 doc=shop
 $('cover').src=pic(shop.category);$('title').textContent=shop.name;$('hours').textContent=shop.where
 $('category').textContent=labels[kinds.indexOf(shop.category)]+'　/　'+(guest?'巷里集':picked>=0?'示例店铺':'巷里集')
 $('count').textContent=shop.products.length+' 件商品'
 $('items').replaceChildren()
 shop.products.forEach(p=>{
  const card=btn('',()=>detail(p),'item'),image=node('span',undefined,'imgWrap')
  image.append(photo(p.photo||pic(p.style)));if(!p.photo)image.append(node('small','AI 生成','credit'))
  card.append(image,node('b',p.name),node('strong','¥'+money(p.cents)))
  $('items').append(card)
 })
 const live=saved?.active&&!dirty
 $('chatMode').textContent=live?(me.ai?'实时价目 · AI 选品':'实时价目 · AI 未配置'):'标价问答'
 $('aiHint').textContent=live?(me.ai?liveWarn:'AI 服务暂未配置，仍可按店铺现价询价和核算预算。'):localWarn
 if(reset){
  threadId++;$('thread').replaceChildren();$('query').value='';$('question').querySelector('button.violet').disabled=false
  if(shop.products.length)say('你好，这里是'+shop.name+'。想问哪件商品？')
 }
 if(guest)document.title=shop.name+' · 巷里集'
 refreshState()
}
function fill(shop,opts={}){
 if(!guest){
  if(!opts.keep){saved=shop.id?shop:null;custom.clear();clearSource()}
  picked=opts.example??-1
  coverKind=shop.category||'market';custom=new Map(shop.products.map(p=>[cleanKey(p.name),p]))
  $('name').value=shop.name;$('where').value=shop.where;$('goods').value=asLine(shop.products)
  dirty=!!opts.dirty;note(opts.note||initial)
 }else saved=shop
 display(shop)
}
function sample(i){
 coverKind='market';custom.clear()
 const parsed=parse([...samples[i].slice(1,4),i])
 const shop=toDoc(parsed)
 for(const p of shop.products)p.style=kinds[i]
 fill(shop,{example:i,note:'已载入示例，替换为自己的信息后即可发布。'})
}
function detail(p){
 $('detailName').textContent=p.name;$('detailPrice').textContent='¥'+money(p.cents)
 $('picture').src=p.photo||pic(p.style);$('place').textContent=doc.where
 $('artNote').textContent=p.photo?'摊主提供':'AI 生成示意图，以实物为准'
 $('toAsk').onclick=()=>{$('product').close();$('query').value=p.name+'多少钱？';$('query').focus();visibleOnPhone('ask')}
 $('product').showModal()
}
async function api(op,body={}){return T06.api(op,body)}
function sharedUrl(id){return new URL('/30/?s='+encodeURIComponent(id),me.base||location.origin).href}
async function loadList(){
 const res=await api('list')
 collection=res.stores;$('storeCount').textContent=collection.length?String(collection.length):''
}
async function openLibrary(){
 try{
  await loadList();const root=$('list');root.replaceChildren()
  if(!collection.length)root.append(node('p','还没有保存的店铺。您可以先保存草稿，再随时回来编辑。','desc'))
  for(const s of collection){
   const row=node('div',undefined,'row'),copy=node('div')
   copy.append(node('h3',s.name),node('p',(s.blocked?'后台已暂停':s.active?'已发布':'未公开')+' · '+new Date(s.changed).toLocaleString('zh-CN',{hour12:false})))
   row.append(copy,btn('打开',async()=>{
    if(!await canChange())return
    try{const r=await api('get',{id:s.id});$('library').close();fill(r.shop,{note:'上次保存于 '+new Date(r.shop.changed).toLocaleString('zh-CN',{hour12:false})});visibleOnPhone('editor')}
    catch(e){$('library').close();showError(e)}
   }));root.append(row)
  }
  $('library').showModal()
 }catch(e){showError(e)}
}
function blank(focusName=true){
 clearSource()
 picked=-1;custom.clear();coverKind='market';saved=null;dirty=false;$('create').reset();refreshState()
 display({name:'你的小店将在这里展示',category:'market',where:'填写出摊地点和营业时间，让顾客更容易找到你。',products:[]})
 $('items').append(node('small','填好店名、商品和出摊信息后，可预览商品并试问价格。发布后即可分享二维码。'));note('先填三句话，或点「AI 整段录入」。');if(focusName)$('name').focus()
}
function edit(){
 picked=-1;dirty=true;refreshState()
 try{const preview=formDoc();display(preview);refreshSource(preview);note('已更新预览，保存后生效。')}
 catch(e){if(sourceDoc)$('liveProof').replaceChildren(node('p',e.message,'error'));note(e.message,true);$('mode').textContent='上次预览'}
}
function pending(value){
 busy=value
 for(const el of els('#editor input,#editor textarea,#editor button, .bar button,#openShare,#share'))el.disabled=value
 if(!value)refreshState()
}
async function persist(op,active){
 if(busy||active&&saved?.blocked)return
 try{
  const body={...authFields(saved),active}
  if(op==='save')Object.assign(body,formDoc())
  pending(true)
  const response=await api(op,body)
  if(op==='delete'){blank();toast('店铺已删除，原链接已失效。')}
  else {
   const msg=active?'已发布。顾客打开原二维码即可查看最新价目。':op==='save'?'已保存，当前仅您可见。':'已下架，顾客暂时不能访问。'
   fill(response.shop,{note:msg});toast(msg);if(active)visibleOnPhone('preview')
  }
  await loadList().catch(()=>{})
 }catch(e){showError(e)}finally{pending(false)}
}
async function ensureCurrent(){
 const current=await api('view',{id:saved.id})
 if(current.shop.rev!==saved.rev){
  if(guest){fill(current.shop);toast('已同步摊主更新的价目。')}
  else throw Error('资料已在其他页面更新，请从「我的店铺」重新打开。')
 }
}
async function share(){
 if(!saved?.active||dirty){showError(Error('请先发布并保存最新资料，再分享二维码。'));if(!guest)visibleOnPhone('editor');return}
 try{
  await ensureCurrent()
  const url=sharedUrl(saved.id),local=['127.0.0.1','localhost','[::1]'].includes(new URL(url).hostname)
  $('qrname').textContent=saved.name;$('link').value=url;$('visit').href=url
  $('save').href=base64QR(url)
  $('tip').textContent=local?'当前地址仅本机可用。请通过同网服务或正式域名打开，再分享给手机。':'扫码查看实时价目。更新不必换码，下架即暂停访问。局域网地址需连接同一网络。'
  $('copy').textContent='复制链接';$('modal').showModal()
 }catch(e){if(guest)unavailable(e);else showError(e)}
}
async function query(text){
 text=text.trim();if(!text||!doc?.products?.length||$('question').querySelector('button.violet').disabled)return
 if(/\d{7}|[<>@]|身份证号|护照号|手机号|电话号|https?:/i.test(text.replace(/[\s\-]/g,''))){toast('请不要输入个人联系方式、证件资料或外部链接。');return}
 const send=$('question').querySelector('button.violet')
 send.disabled=true
 let token=threadId
 try{
  const live=saved?.active&&!dirty
  if(live){
   try{await ensureCurrent()}catch(e){if(guest)unavailable(e);else showError(e);return}
   if(!guest&&token!==threadId)return
   token=threadId
  }
  $('query').value='';say(text,'q')
  const basket={}
  const quoted=answer({name:doc.name,where:doc.where,items:doc.products.map(p=>[p.name,p.cents/100])},text,basket)
  const flexible=/推荐|怎么选|送给|适合|建议|帮我挑|偏好|喜欢|搭配|送人|礼物|能挑|哪一?款|想找|怎么挑|想选|怎么搭|第一次来|选啥|挑个|哪种好|买点|喝点|想喝|随便来|哪样好|想买.+[茶饮花食]|哪种合适|合适的|帮.*选|帮.*挑|伴手礼|来点|recommend|suggest/i.test(text)
  const price=/多少|合计|总价|预算|够买|\d+元|[零一二三四五六七八九十\d]+[块元杯瓶朵份件]/.test(text)
  const ambiguous=/没有提供|未能确认/.test(quoted)
  const exact=!!basket.lines&&(!flexible||/总价|一共|合计|多少钱|够买/.test(text))
  if(!live||(!exact&&!flexible&&(price||!ambiguous))){say(quoted);visibleOnPhone('ask');return}
  if(!exact&&!me.ai){say('AI 服务未配置。'+quoted);visibleOnPhone('ask');return}
  const think=say(exact?'正在核对店铺标价…':'AI 正在按店内资料匹配…')
  visibleOnPhone('ask')
  try{
   const res=exact?await api('quote',{...authFields(saved),...basket}):await api('ask',{id:saved.id,q:text})
   if(token!==threadId)return
   if(res.rev!==saved.rev){think.textContent='店铺已更新，请刷新后重新提问。';return}
   think.remove()
   say(res.answer,res.via==='ai'?'ai':'')
  }catch(e){
   if(token!==threadId)return
   think.remove();say(exact?'暂时无法核对最新标价，请刷新后再试。':'AI 暂未返回可核对的结果。'+quoted)
  }
 }finally{if(token===threadId)send.disabled=false}
}
function unavailable(e){
 $('market').hidden=true;const root=$('loading');root.hidden=false
 root.replaceChildren(node('h2','暂时无法访问店铺'),node('p',e.message||'请核对链接或联系摊主。'),btn('重新加载',()=>location.reload()))
 if(guest){$('items').replaceChildren();$('thread').replaceChildren();saved=null;doc=null;document.title='巷里集'}
}


function prepareRows(select,current){select.replaceChildren();kinds.forEach((k,i)=>select.add(new Option(labels[i],k,false,k===current)))}
async function compress(file){
 if(!file||!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>8*1024*1024)throw Error('请选择不超过 8 MB 的 JPG、PNG 或 WebP 图片。')
 const img=await createImageBitmap(file)
 try{
  if(img.width*img.height>35000000)throw Error('图片像素过大，请缩小后重试。')
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  for(const max of [620,480,360,280]){
   const k=Math.min(1,max/Math.max(img.width,img.height))
   canvas.width=Math.max(1,Math.round(img.width*k));canvas.height=Math.max(1,Math.round(img.height*k))
   ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height)
   const data=canvas.toDataURL('image/jpeg',.81)
   if(data.length<48000)return data
  }
  throw Error('图片体积过大，请缩小后重试。')
 }finally{img.close()}
}
let uploads=0
function addRow(p={}){
 const row=node('div',undefined,'stockItem'),upload=node('input'),title=node('input'),price=node('input')
 upload.type='file';upload.hidden=true;upload.accept='image/jpeg,image/png,image/webp'
 const style=node('select'),label=node('span',p.photo?'换实拍':'换图'),image=photo(p.photo||pic(p.style||'market'))
 const choose=btn('',()=>upload.click(),'thumb')
 choose.setAttribute('aria-label','上传商品照片');choose.append(image,label)
 title.required=true;title.maxLength=36;title.placeholder='商品名称';title.value=p.name||'';title.className='skuName';title.setAttribute('aria-label','商品名称')
 price.required=true;price.inputMode='decimal';price.placeholder='元';price.value=p.cents?money(p.cents):'';price.className='skuPrice';price.setAttribute('aria-label','单价，元')
 style.setAttribute('aria-label','选择商品配图');prepareRows(style,p.style||'market')
 const refresh=()=>{
  if(row.dataset.photo){label.textContent='换实拍';image.src=row.dataset.photo}
  else{label.textContent='换图';image.src=pic(style.value)}
 }
 row.dataset.photo=p.photo||''
 style.onchange=()=>{delete row.dataset.photo;refresh()}
 if(p.photo){style.add(new Option('实拍图','photo',true,true))}
 upload.onchange=async()=>{
  if(!upload.files?.[0])return
  uploads++;$('stockSave').disabled=true;choose.disabled=style.disabled=true
  try{
   row.dataset.photo=await compress(upload.files[0])
   if(![...style.options].find(x=>x.value==='photo'))style.add(new Option('实拍图','photo'))
   style.value='photo';refresh();$('stockError').textContent=''
  }catch(e){$('stockError').textContent=e.message}
  finally{uploads--;choose.disabled=style.disabled=false;$('stockSave').disabled=uploads>0;upload.value=''}
 }
 const erase=btn('移除',()=>{row.remove();$('stockError').textContent='已从本次编辑中移除，取消可恢复。'},'danger')
 const select=node('div',undefined,'selectStyle');select.append(style,upload)
 row.append(choose,title,price,select,erase);$('stockRows').append(row)
}
function stockOpen(){
 try{
  const p=fieldIds.every(x=>$(x).value.trim())?formDoc():$('goods').value.trim()?toDoc(parse(['市集',$('goods').value,'江滩 10:00–12:00',0])):null
  $('stockRows').replaceChildren();$('stockError').textContent=''
  for(const item of p?.products||[{}])addRow(item)
  prepareRows($('stockCategory'),coverKind)
  $('stock').showModal()
 }catch(e){showError(e)}
}
function updateRows(e){
 e.preventDefault();if(uploads)return
 try{
  const list=els('.stockItem').map(row=>{
   let name=row.querySelector('.skuName').value.trim(),raw=row.querySelector('.skuPrice').value.trim()
   if(!/^\d{1,6}(?:\.\d{1,2})?$/.test(raw)||Number(raw)<=0)throw Error('请填写正数单价，最多保留两位小数。')
   if(!name||/[,，、;；\n]/.test(name))throw Error('请逐件填写品名，不要使用分隔符。')
   const style=row.querySelector('select').value
   return {name,cents:Math.round(Number(raw)*100),style:style==='photo'?autoStyle(name):style,photo:row.dataset.photo||''}
  })
  if(!list.length)throw Error('请至少保留一件商品，或选择暂停营业。')
  const line=asLine(list)
  if(line.length>320)throw Error('商品信息过长，请简化品名。')
  const check=parse(['市集',line,'江滩 10:00–12:00',0])
  if(check.items.length!==list.length||list.some((p,i)=>cleanKey(p.name)!==cleanKey(check.items[i][0])||p.cents!==Math.round(check.items[i][1]*100)))throw Error('部分品名与规格或价格存在歧义，请分开填写。')
  custom=new Map(list.map(p=>[cleanKey(p.name),p]));coverKind=$('stockCategory').value
  $('goods').value=line;$('stock').close();edit()
 }catch(e){$('stockError').textContent=e.message}
}
let sourceDoc=null,proposal=null,captureId=0
function clearSource(){
 sourceDoc=null;$('sourceNote').hidden=true;$('sourceNote').open=false
 $('originalSpeech').textContent='';$('liveProof').replaceChildren()
}
function evidenceRows(container,checks,ai=false){
 container.replaceChildren()
 for(const test of checks){
  const row=node('section'),head=node('header')
  head.append(node('b',test.field),node('strong',test.ok?(ai?'已匹配':'一致'):(ai?'请修正':'已修改'),test.ok?'':'error'))
  row.append(head,node('span',(ai?'原话　':'录入　')+test.source),node('p',(ai?'AI　':'当前　')+test.candidate))
  container.append(row)
 }
}
function compareDocs(a,b){
 const keys=[['店名',a.name,b.name],['商品与标价',asLine(a.products),asLine(b.products)],['地点与时间',a.where,b.where]]
 const canonical=s=>cleanKey(s.normalize('NFKC')).replace(/[–—]/g,'-').replace(/[。!]+$/,'')
 return keys.map(([field,source,candidate])=>({field,source,candidate,ok:canonical(source)===canonical(candidate)}))
}
function refreshSource(current){
 if(!sourceDoc)return
 const rows=compareDocs(sourceDoc,current),count=rows.filter(x=>!x.ok).length
 $('sourceNote').querySelector('summary').textContent=count?'核对录入原话 · '+count+' 项已修改':'核对录入原话 · 3 项一致'
 evidenceRows($('liveProof'),rows)
}
function resetProof(){
 proposal=null;$('proof').hidden=true;$('proofRows').replaceChildren()
 $('applyAI').disabled=true;$('invalid').textContent=''
}
function useCapture(next,raw,ai){
 $('pasteDlg').close()
 fill(next,{keep:true,dirty:true,note:ai?'已确认 AI 录入结果，发布前仍可调整。':'已拆分，请核对后发布。'})
 sourceDoc=next;$('sourceNote').hidden=false;$('sourceNote').open=false
 $('originalSpeech').textContent=raw;refreshSource(next);$('name').focus()
}
function showProof(result,raw){
 if(!Array.isArray(result.checks)||!result.checks.length)throw Error('缺少原话核对结果，请重试或直接拆分。')
 const checks=[...result.checks],aiDoc=result.shop
 let next
 if(aiDoc&&checks.every(row=>row.ok)){
  next=toDoc(parse([aiDoc.name,asLine(aiDoc.products),aiDoc.where,0]))
  // The local parser is an independent cross-check on structured three-sentence input.
  let receipt
  try{receipt=splitLocal()}catch{}
  if(receipt)checks.push(...compareDocs(receipt,next).filter(row=>!row.ok))
  checks.push(...compareDocs(aiDoc,next).filter(row=>!row.ok))
 }
 const matched=!!next&&checks.every(row=>row.ok)
 proposal=matched?{next,raw}:null
 $('proof').hidden=false;$('invalid').textContent=''
 $('proofHint').classList.toggle('error',!matched)
 $('proofHint').textContent=matched?'已找到对应原话，请逐项确认后填入。此操作不会发布店铺。':'有信息与原话不一致，已阻止填入。请修正后重试，或分成三句直接拆分。'
 evidenceRows($('proofRows'),checks,true)
 $('applyAI').disabled=!matched
 $('proofTitle').focus();$('proofTitle').scrollIntoView({block:'start'})
}
function openCapture(){
 captureId++;resetProof()
 $('raw').value='';$('invalid').textContent='';$('voiceState').textContent='';$('pasteDlg').showModal();$('raw').focus()
}
function splitLocal(){
 const values=$('raw').value.split(/[。！!；;\n]+|(?<!\d)\.|\.(?!\d)/).map(v=>v.trim()).filter(Boolean)
 if(values.length!==3)throw Error('请说三句话，用句号或换行分隔。也可以选择 AI 整理并预览。')
 return toDoc(parse([...values,0]))
}
async function split(useAI){
 const raw=$('raw').value.trim(),dlg=$('pasteDlg')
 const request=++captureId
 resetProof()
 try{
  if(!raw)throw Error('请先输入店铺介绍。')
  if(exaggerated(raw))throw Error(claimWarning([raw]).replace(/^店名/,'介绍'))
  if(useAI){
   $('extract').disabled=$('raw').disabled=$('voice').disabled=$('split').querySelector('[type=submit]').disabled=true
   $('invalid').textContent='AI 正在核对店名、标价与营业信息…'
   const result=await api('extract',{raw})
   if(request!==captureId||!dlg.open||raw!==$('raw').value.trim())return
   showProof(result,raw)
  }else useCapture(splitLocal(),raw,false)
 }catch(e){if(request===captureId)$('invalid').textContent=e.message}
 finally{if(request===captureId)unlockCapture()}
}
function unlockCapture(){
 $('extract').disabled=$('raw').disabled=$('voice').disabled=$('split').querySelector('[type=submit]').disabled=false
}
function listen(){
 if(recognizer){recognizer.stop();return}
 const Engine=window.SpeechRecognition||window.webkitSpeechRecognition
 if(!Engine){$('raw').focus();$('voiceState').textContent='可使用系统听写或键入。';return}
 try{
  const rec=new Engine();recognizer=rec;rec.lang='zh-CN';rec.interimResults=false
  rec.onresult=e=>{if(recognizer!==rec)return;const t=e.results[0][0].transcript.trim()
   resetProof()
   $('raw').value=[$('raw').value.trim(),t].filter(Boolean).join('\n').slice(0,520);$('voiceState').textContent='已录入，请核对。'}
  rec.onerror=()=>{if(recognizer===rec)$('voiceState').textContent='语音不可用，请键入或系统听写。'}
  rec.onend=()=>{if(recognizer===rec){recognizer=null;$('voice').textContent='语音输入'}}
  rec.start();$('voice').textContent='结束录入';$('voiceState').textContent='正在聆听，语音由浏览器处理。'
 }catch{recognizer=null;$('voiceState').textContent='语音不可用，请键入。'}
}
function review(){
 try{
  const data=formDoc()
  $('checked').textContent=[data.name,asLine(data.products),data.where].join('。')
  $('feedback').textContent='';$('helper').showModal()
  $('request').onclick=async()=>{
   $('request').disabled=true;$('feedback').textContent='AI 正在核对营业信息…'
   try{
    const res=await api('review',{...data,products:data.products.map(p=>({...p,photo:''}))})
    $('feedback').textContent=res.questions.map((s,i)=>(i+1)+'　'+s).join('\n')
   }catch(e){$('feedback').textContent=e.message}
   finally{$('request').disabled=false}
  }
 }catch(e){showError(e)}
}
function merchantControls(){
 $('account').textContent=me.user?'资料保存在当前账户，可跨设备管理。':'当前为访客空间。注册可保留店铺，清除浏览器数据可能失去访问权。'
 samples.forEach(([title],i)=>{
  const b=btn('',async()=>{if(await canChange())sample(i)})
  b.append(photo(pic(kinds[i])),node('span','AI 生成','credit'),node('b',title));$('samples').append(b)
 })
 $('stores').onclick=openLibrary
 $('clear').onclick=async()=>{if(await canChange())blank()}
 $('create').oninput=edit
 $('create').onsubmit=e=>{e.preventDefault();persist('save',true)}
 $('draft').onclick=()=>persist('save',false)
 $('switch').onclick=async()=>{
  if(dirty){showError(Error('请先保存修改，或从「我的店铺」重新打开。'));return}
  if(!saved)return
  if(await confirmAction(saved.active?'暂停营业？':'重新上架？',saved.active?'暂停后顾客无法打开当前店铺。再次上架可使用原二维码。':'原有二维码将立即恢复访问，顾客可看到已保存的店铺资料。'))await persist('set-status',!saved.active)
 }
 $('remove').onclick=async()=>{if(saved&&await confirmAction('删除「'+saved.name+'」？','永久删除商品、照片和店铺资料，原二维码会失效。','确认删除'))await persist('delete')}
 $('backEdit').onclick=()=>go('editor')
 $('openShare').onclick=share
 $('paste').onclick=openCapture
 $('split').onsubmit=e=>{e.preventDefault();split(false)}
 $('extract').onclick=()=>split(true)
 $('voice').onclick=listen
 $('raw').addEventListener('input',resetProof)
 $('applyAI').onclick=()=>{
  if(!proposal||proposal.raw!==$('raw').value.trim()){resetProof();$('invalid').textContent='原话已更改，请重新核对。';return}
  useCapture(proposal.next,proposal.raw,true)
 }
 $('backRaw').onclick=()=>{resetProof();$('raw').focus()}
 $('pasteDlg').addEventListener('close',()=>{
  captureId++;resetProof();unlockCapture();$('raw').value=''
  if(recognizer){recognizer.abort();recognizer=null;$('voice').textContent='语音输入'}
 })
 $('review').onclick=review
 $('manage').onclick=stockOpen
 $('stockForm').onsubmit=updateRows
 $('addItem').onclick=()=>{
  if($('stockRows').children.length>=16){$('stockError').textContent='每家店铺最多展示 16 件商品。';return}
  addRow();$('stockRows').lastChild.querySelector('.skuName').focus()
 }
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}})
}
async function start(){
 document.body.classList.toggle('guest',guest)
 try{
  if(location.protocol==='file:')throw Error('请从江岸通服务入口打开店铺。')
  me=await T06.ready
  if(guest){
   const response=await api('view',{id:sid})
   fill(response.shop)
   $('refresh').onclick=async()=>{try{await ensureCurrent();toast('已核对最新价目。')}catch(e){unavailable(e)}}
   document.addEventListener('visibilitychange',()=>{if(!document.hidden&&saved)ensureCurrent().catch(unavailable)})
  }else{
   merchantControls();await loadList()
   async function fromStoreLink(){
    const params=new URLSearchParams(location.hash.slice(1)),mine=params.get('mine')
    if(params.has('mine')&&!collection.some(s=>s.id===mine)){
     blank(false);note('未找到属于当前账户的店铺，请确认登录账户或从「我的店铺」打开。',true);return
    }
    if(collection.length)fill((await api('get',{id:mine||collection[0].id})).shop)
    else blank(false)
   }
   await fromStoreLink()
   window.addEventListener('hashchange',async()=>{if(await canChange()){try{await loadList();await fromStoreLink()}catch(e){showError(e)}}})
  }
  $('share').onclick=share
  $('print').onclick=async()=>{
   try{
    if(!guest&&(!saved||dirty))throw Error('请先保存店铺资料再打印。')
    if(saved?.active)await ensureCurrent()
    window.print()
   }catch(e){showError(e)}
  }
  $('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('link').value);$('copy').textContent='已复制'}
   catch{$('link').select();$('copy').textContent=document.execCommand('copy')?'已复制':'已选中，请手动复制'}}
  $('question').onsubmit=e=>{e.preventDefault();query($('query').value).catch(showError)}
  els('.chip').forEach(b=>b.onclick=()=>query(b.textContent).catch(showError))
  $('market').hidden=false;$('loading').hidden=true
 }catch(e){unavailable(e)}
}
start()

