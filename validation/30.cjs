// Run only against a disposable T06 store with T06_NO_AI=1, e.g. BASE=http://127.0.0.1:18830.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('fs')
const base=process.env.BASE||'http://127.0.0.1:18830',dir=process.env.OUT30
if(dir)fs.mkdirSync(dir,{recursive:true})
const shot=async(p,n)=>{if(dir){await p.waitForTimeout(180);await p.screenshot({path:path.join(dir,n+'.jpg'),quality:91,fullPage:true})}}
const check=async p=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Viewport overflow')
;(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME_EXE,headless:true})
try{
 const owner=await b.newContext({viewport:{width:1366,height:900},locale:'zh-CN',reducedMotion:'reduce',acceptDownloads:true})
 const p=await owner.newPage()
 p.setDefaultTimeout(4500)
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 await p.goto(base+'/30/')
 await p.waitForSelector('#samples button')
 await p.locator('#market').waitFor()
 assert.equal(await p.inputValue('#name'),'')
 for(const id of ['ask','openShare','share','print'])assert.equal(await p.locator('#'+id).isVisible(),false)
 console.log('Blank merchant, actions hidden before setup PASS')
 await check(p);await shot(p,'01')
 assert.equal(await p.locator('#samples button').count(),5)
 for(let i=0;i<5;i++){
  await p.locator('#samples button').nth(i).click()
  assert.equal(await p.locator('.item').count(),3)
  const ok=await p.evaluate(()=>formDoc().products.every(({name,cents})=>answer(parse([$('name').value,$('goods').value,$('where').value,0]),name+'多少钱').includes((cents/100)+' 元')))
  assert(ok)
 }
 console.log('5 samples, 15 unit prices')
 const riskWords=['全网最便宜的拿铁','喝完保证瘦十斤的咖啡','销量第一的美式','喝一杯就能告别失眠的咖啡','全宇宙仅此一家的咖啡','一杯永葆青春的咖啡','全球销量冠军拿铁','全城无人能比的咖啡']
 for(const claim of riskWords){
  await p.fill('#goods',claim+'15元');await p.click('#publish')
  assert.match(await p.innerText('#notice'),/夸大/)
 }
 assert.equal(await p.evaluate(async()=> (await T06.api('list')).stores.length),0)
 await p.fill('#goods','低因拿铁15元')
 // Mock only the model response. Real price calculations still go through the running backend.
 const capture='我的店叫弦月咖啡。冰美式十五元，桂花拿铁二十二块五。江滩北门，周六上午九点到下午五点。'
 const place='江滩北门，周六上午九点到下午五点'
 const receipt={shop:{name:'弦月咖啡',where:place,products:[{name:'冰美式',cents:1500},{name:'桂花拿铁',cents:2250}]},
  checks:[['店名','弦月咖啡','弦月咖啡'],['商品 1','冰美式十五元','冰美式 · 15 元'],['商品 2','桂花拿铁二十二块五','桂花拿铁 · 22.5 元'],['地点与时间',place,place]].map(([field,source,candidate])=>({field,source,candidate,ok:true}))}
 let result
 await p.route('**/extract',r=>r.fulfill({json:result}))
 await p.setViewportSize({width:320,height:760});await p.locator('#hub #theme').click()
 await p.click('#paste');await p.fill('#raw',capture)
 result={shop:null,checks:[{field:'商品 1',source:'冰美式十五元',candidate:'冰美式 · 150 元',ok:false}]}
 await p.click('#extract');await p.waitForSelector('#proofHint.error')
 assert(await p.locator('#applyAI').isDisabled())
 assert.match(await p.innerText('#proofRows'),/150 元/)
 assert(await p.locator('#pasteDlg').evaluate(e=>e.scrollWidth<=e.clientWidth+1))
 result=receipt
 await p.click('#extract');await p.waitForSelector('#proofHint:not(.error)')
 assert(await p.locator('#applyAI').isEnabled())
 await p.fill('#raw',capture+' ');assert(!(await p.isVisible('#proof')))
 await p.click('#extract');await p.waitForSelector('#proofHint:not(.error)');await p.click('#applyAI')
 assert.equal(await p.inputValue('#name'),'弦月咖啡')
 assert.equal(await p.evaluate(async()=> (await T06.api('list')).stores.length),0)
 await p.locator('#sourceNote summary').click();await p.fill('#goods','冰美式15元，桂花拿铁23元')
 assert.match(await p.innerText('#liveProof'),/已修改/)
 await check(p);await p.unroute('**/extract')
 await p.setViewportSize({width:1366,height:900});await p.locator('#hub #theme').click()
 console.log('8 claims blocked, mocked AI evidence, explicit owner confirmation, source edit diff, narrow dark mode')
 await p.click('#paste');await p.fill('#raw','我的店叫小榆茶铺。茉莉绿茶12元，蜜桃乌龙16元，桂花米酿19.5元。江滩北门，周六下午三点到八点。')
 await p.click('#split [type=submit]');assert.equal(await p.locator('#title').textContent(),'小榆茶铺')
 await p.fill('#goods','喝完保证瘦十斤的茉莉绿茶12元');await p.click('#publish')
 assert.match(await p.innerText('#notice'),/夸大/)
 assert.equal(await p.evaluate(async()=> (await T06.api('list')).stores.length),0)
 await p.fill('#goods','茉莉绿茶12元，蜜桃乌龙16元，桂花米酿19.5元')
 await p.click('#manage')
 await p.click('#addItem');assert.equal(await p.locator('.stockItem').count(),4)
 await p.locator('.stockItem .danger').last().click()
 await p.locator('.stockItem input[type=file]').first().setInputFiles(path.join(__dirname,'../public/img/tea.webp'))
 await p.waitForFunction(()=>document.querySelector('.stockItem').dataset.photo?.startsWith('data:image/jpeg'))
 await p.click('#stockSave')
 await p.click('#draft');await p.waitForFunction(()=>document.querySelector('#mode').textContent==='已下架')
 await p.reload();await p.waitForSelector('#switch')
 assert.equal(await p.locator('#name').inputValue(),'小榆茶铺')
 assert.match(await p.locator('.item img').first().getAttribute('src'),/^data:image\/jpeg/)
 await p.click('#publish');await p.waitForFunction(()=>document.querySelector('#mode').textContent==='已发布')
 console.log('Guard, edit, photo compression, draft, reload, publish')
 await p.click('#openShare');await p.locator('#modal').waitFor()
 await shot(p,'02')
 const link=await p.inputValue('#link'),id=new URL(link).searchParams.get('s');assert.equal(id.length,16)
 await p.keyboard.press('Escape')
 const mine=await p.context().newPage()
 await mine.goto(base+'/30/#mine='+id);await mine.waitForSelector('#switch',{timeout:5500})
 assert.equal(await mine.inputValue('#name'),'小榆茶铺');await mine.close()
 const stranger=await b.newPage()
 await stranger.goto(base+'/30/#mine='+id);await stranger.waitForSelector('#notice.error',{timeout:5500})
 assert.equal(await stranger.inputValue('#name'),'');await stranger.close()
 console.log('Store search deep links respect ownership')
 const guest=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'zh-CN'})
 let quotes=0
 guest.on('response',r=>{if(r.url().endsWith('/quote')&&r.ok())quotes++})
 guest.on('pageerror',e=>errors.push(e.message));guest.setDefaultTimeout(5000)
 await guest.goto(link);await guest.locator('#title').waitFor();await check(guest)
 assert.equal(await guest.isVisible('#editor'),false)
 assert.equal(await guest.locator('#title').innerText(),'小榆茶铺')
 await shot(guest,'03')
 for(const op of ['delete','get','set-status']){
  const blocked=await guest.evaluate(async([op,id])=>{try{await T06.api(op,{id,rev:2,active:false});return false}catch(e){return e.status===403}},[op,id])
  assert(blocked)
 }
 const cases=[
  ['32块钱够不够喝2杯蜜桃乌龙？','刚好够'],
  ['帮忙算下，两杯蜜桃乌龙加一杯桂花米酿一共多少钱？','51.5 元'],
  ['桂花米酿和茉莉绿茶，各要两杯，得多少钱？','63 元'],
  ['我有二十块，够买两杯茉莉绿茶吗？','差 4 元'],
  ['买两杯桂花米酿，四十元够吗？','还剩 1 元'],
  ['你们有柠檬红茶吗？多少钱一杯呀？','确认'],
  ['周六在哪里摆摊呀，几点能过去？','江滩北门'],
  ['请问蜜桃乌龙可以不要冰吗？','确认'],
 ]
 for(let [q,a] of cases){
   await guest.fill('#query',q);await guest.click('#question button')
   await guest.waitForFunction(t=>document.querySelector('#thread p:last-child')?.innerText.includes(t),a)
 }
 assert(quotes>=4,quotes+' successful backend quotes')
 await guest.fill('#query','预算20元想买茶饮，哪款适合？');await guest.click('#question button')
 await guest.waitForFunction(()=>document.querySelector('#thread p:last-child')?.innerText.includes('AI 服务未配置'))
 console.log('Guest separation, backend prices, budgets, unavailable facts, AI disabled')
 await p.fill('#goods','茉莉绿茶13元，蜜桃乌龙16元，桂花米酿19.5元')
 await p.click('#publish');await p.waitForFunction(()=>!document.querySelector('#publish').disabled===false)
 await guest.click('#refresh')
 await guest.waitForFunction(()=>document.querySelector('.item strong').textContent.includes('13'))
 await p.click('#switch');await p.click('#yes');await p.waitForFunction(()=>$('mode').textContent==='已下架')
 await guest.reload();await guest.waitForSelector('#loading h2')
 await p.click('#switch');await p.click('#yes');await p.waitForFunction(()=>$('mode').textContent==='已发布')
 await guest.reload();await guest.locator('#title').waitFor()
 console.log('Live reprice and de-list/reopen via same QR')
 await p.click('#remove');await p.click('#yes');await p.waitForFunction(()=>document.querySelector('#stage').textContent==='创建店铺')
 await guest.reload();await guest.waitForSelector('#loading h2')
 assert.equal((await p.evaluate(async()=>await T06.api('list'))).stores.length,0)
 await p.locator('#samples button').nth(1).click()
 for(let width of [320,360,390,768,1280]){
  await p.setViewportSize({width,height:830});await check(p)
  if(width===390){await shot(p,'04');await p.locator('#hub #theme').click();await shot(p,'05');await p.locator('#hub #theme').click()}
  for(const [button,modal] of [['#manage','#stock'],['#paste','#pasteDlg'],['#review','#helper'],['#stores','#library']]){
   await p.click(button);await p.waitForSelector(modal);assert(await p.locator(modal).evaluate(e=>e.scrollWidth<=e.clientWidth+1),modal+' width '+width)
   await p.keyboard.press('Escape')
  }
 }
 assert.deepEqual(errors,[])
 console.log('Delete, 5 widths, mobile and dark mode passed')
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

