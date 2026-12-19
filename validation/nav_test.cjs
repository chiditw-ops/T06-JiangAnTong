const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path')
;(async()=>{
 assert(/^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.NAV_ORIGIN || "") && process.env.T06_NO_AI==="1","Use validation/nav_test.py")
 const browser=await chromium.launch({executablePath:process.env.CHROME_EXE,headless:true,args:['--disable-crash-reporter','--disable-crashpad-for-testing']})
 try{
 const origin=process.env.NAV_ORIGIN,errors=[]
 const p=await browser.newPage({viewport:{width:390,height:844},locale:'zh-CN',isMobile:true,hasTouch:true,deviceScaleFactor:1})
 await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
 p.on('pageerror',e=>errors.push(String(e)))
 p.setDefaultTimeout(8500)
 const shot=async id=>p.screenshot({path:path.join(process.env.NAV_SHOTS,'nav-'+id+'.jpg'),quality:83,type:'jpeg'})
 const quick=process.argv.includes('--quick')
 await p.goto(origin+'/');await p.waitForSelector('#stats .metric')
 if(!quick){
   await p.locator('#hub #account').click();await p.waitForSelector('#hub #save')
   await p.locator('#hub [name=user]').fill('admin');await p.locator('#hub [name=password]').fill(process.env.T06_ADMIN_PASSWORD)
   await p.locator('#hub #save').click();await p.waitForSelector('#hub #switchView:not([hidden])')
 }
 for(const area of (quick?['']:['','30','31','32','33','34','admin'])){
  if(area)await p.goto(origin+'/'+area+'/')
  await p.waitForSelector('#hub nav a')
  const icons = p.locator('#hub nav img.jat-symbol')
  assert.equal(await icons.count(), 6)
  await icons.evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())))
  if(!area){
   for(let i=0;i<5;i++){
    await p.locator('#dots button').nth(i).click()
    const selector='img[src="/img/project-'+(30+i)+'.webp"]'
    await p.locator('#category '+selector).evaluate(el=>el.decode())
    assert.equal(await p.locator('#directory h3 '+selector).count(),1)
   }
   await p.locator('#dots button').first().click()
  } else if(area==='admin'){
   await p.locator('#rail img.jat-symbol').first().waitFor()
   assert.equal(await p.locator('#rail img.jat-symbol').count(),5)
  } else {
   const title=area==='34'?'.brandbar .identity':'.brand'
   await p.locator(title+' img[src="/img/project-'+area+'.webp"]').first().waitFor()
  }
  for(const theme of (quick?['light']:['light','dark'])){
   await p.evaluate(s=>window.T06.setTheme(s),theme)
   for(const width of (quick?[390,320]:[320,360,390,430,768,870,871,1366])){
    await p.setViewportSize({width,height:width<340?650:844})
    await p.evaluate(async()=>{window.scrollTo(0,0);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})
    const measures=await p.evaluate(()=>{
     const h=document.querySelector('#hub').shadowRoot,n=h.querySelector('nav'),b=n.getBoundingClientRect(),a=[...n.querySelectorAll('a')],r=a.map(e=>e.getBoundingClientRect())
     const brand=h.querySelector('.brand').getBoundingClientRect(),controls=h.querySelector('.buttons').getBoundingClientRect()
     const visible=[...n.querySelectorAll('img.jat-symbol'),...document.querySelectorAll('#category .jat-symbol,#directory .jat-symbol,.brand .jat-symbol,.brandbar .jat-symbol,#rail .navlink .jat-symbol')]
     if(innerWidth>870)visible.push(...document.querySelectorAll('#rail .entry .jat-symbol'))
     const bad=visible.filter(img=>{
      const r=img.getBoundingClientRect(),parent=img.parentElement.getBoundingClientRect()
      return r.width<19 || r.width>55 || Math.abs(r.width-r.height)>1 || r.left<parent.left-1 || r.right>parent.right+1
     })
     return {iconErrors:bad.map(e=>e.src),width:window.innerWidth,doc:document.documentElement.scrollWidth,bottom:b.bottom,top:b.top,left:b.left,right:b.right,scroll:n.scrollWidth,width2:n.clientWidth,buttons:a.length,btnWidth:Math.min(...r.map(b=>b.width)),active:n.querySelector('[aria-current]')?.pathname||'',pad:getComputedStyle(document.body).paddingBottom,brand:brand.right,controls:controls.left}
    })
    if(quick||width===390&&theme==='light'&&['','33'].includes(area))await shot((area||'home')+width)
    const fail=(message)=>{throw Error(JSON.stringify({area,width,theme,message,measures}))}
    if(measures.iconErrors.length)fail('oversize, hidden or clipped project icon')
    if(measures.doc>width||measures.width!==width||measures.brand>measures.controls+0.5)fail('horizontal overflow')
    if(area!=='admin'&&measures.active!==(area?'/'+area+'/':'/'))fail('active route')
    if(width<=870){
     if(measures.buttons!==6||measures.btnWidth<44||measures.pad!=='64px'||Math.abs(measures.bottom-(width<340?650:844))>0.5||measures.scroll>measures.width2+1)fail('navigation dimensions')
     const end=await p.evaluate(()=>{window.scrollTo(0,document.documentElement.scrollHeight);const nav=document.querySelector('#hub').shadowRoot.querySelector('nav').getBoundingClientRect();const links=[...document.querySelectorAll('main a,main button,footer button')].filter(e=>e.getBoundingClientRect().height>1&&getComputedStyle(e).position!=='fixed');return {screen:innerHeight,nav:nav.top,end:Math.max(...links.map(e=>e.getBoundingClientRect().bottom))}})
     if(end.end>end.nav+0.5)fail('content covered '+JSON.stringify(end))
    }else if(measures.bottom>100||measures.pad!=='0px')fail('desktop')
   }
  }
  console.log('PASS',area||'home')
 }
 if(!quick){
  await p.setViewportSize({width:390,height:844})
  for(const n of ['','30','31','32','33','34','']){
   let route=n?'/'+n+'/':'/'
   await p.locator('#hub nav a[href="'+route+'"]').tap()
   await p.waitForURL(origin+route+'*');await p.locator('#hub nav [aria-current]').waitFor()
  }
  await p.locator('#hub #account').tap();assert(await p.locator('#hub dialog[open]').isVisible());await p.locator('#hub #close').tap()
  await p.fill('#query','咖啡排班');await p.click('#localOnly');await p.waitForSelector('.hitLink')
  assert.equal(await p.locator('#hub nav a:visible').count(),6);await p.click('#dismiss')
 }
 if(quick){
   const cdp=await p.context().newCDPSession(p)
   await cdp.send("Emulation.setSafeAreaInsetsOverride",{insets:{bottom:34,top:44}})
   const nav=p.locator('#hub nav')
   assert.equal((await nav.boundingBox()).height,98)
   await p.locator('#query').focus();assert(await nav.isVisible())
   await p.evaluate(()=>{Object.defineProperty(visualViewport,"height",{value:295,configurable:true});visualViewport.dispatchEvent(new Event('resize'))})
   assert.equal(await nav.isVisible(),false)
   assert.equal(await p.evaluate(()=>getComputedStyle(document.body).paddingBottom),'0px')
   await p.evaluate(()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'))})
   assert(await nav.isVisible());assert.equal((await nav.boundingBox()).height,98)
   console.log("PASS emulated safe area and visual viewport")
 }
 assert.deepEqual(errors,[])
 console.log('PASS first/last nav, dialog, search',errors)
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1})
