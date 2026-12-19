// End-to-end with a real server and 2 isolated browser contexts. No business data or live audio.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path')
const base=process.env.JAT_TEST_BASE
if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(base)||process.env.T06_NO_AI!=='1')throw Error('Start with admin_voice.py')
const errors=[]
const shot=async(p,n)=>{if(process.env.JAT_SHOTS)await p.screenshot({path:path.join(process.env.JAT_SHOTS,n+'.png')})}
const call=(p,a,o,d={})=>p.evaluate(async([a,o,d])=>T06.request(a,o,d),[a,o,d])
async function say(p,selector,text,language='zh-CN',fail=false) {
 const field=p.locator(selector).first()
 await field.waitFor()
 await p.waitForFunction(s=>!!document.querySelector(s)?.dataset.dictationId,selector)
 const id=await field.getAttribute('data-dictation-id'),orig=await field.inputValue()
 await p.locator('[data-dictate="'+id+'"]').click()
 const dialog=p.locator('jat-dictation')
 await dialog.locator('[data-action=start]').click()
 assert.equal(await p.evaluate(()=>window.speech.lang),language)
 if(fail){
  await p.evaluate(()=>window.speech.onerror({error:'not-allowed'}))
  await dialog.locator('.status[data-error=true]').waitFor()
  await dialog.locator('[data-action=keyboard]').click()
  assert.equal(await field.inputValue(),orig);return
 }
 await p.evaluate(t=>window.speech.onresult({results:[{isFinal:true,0:{transcript:t}}]}),text)
 assert.equal(await field.inputValue(),orig)
 if(selector==='#response')await shot(p,'review')
 await dialog.locator('[data-action=fill]').click()
 assert.equal(await field.inputValue(),text)
}
async function main(){
const b=await chromium.launch({executablePath:process.env.CHROME_EXE,headless:true,args:['--disable-crash-reporter','--disable-crashpad-for-testing']})
try{
 const pages=await Promise.all([0,1].map(async()=>{
  const p=await b.newPage({viewport:{width:1366,height:896},locale:'zh-CN',reducedMotion:'reduce'})
  p.setDefaultTimeout(7000)
  await p.addInitScript(()=>{window.SpeechRecognition=class {start(){window.speech=this;this.onstart?.()}stop(){}abort(){}}})
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(base+'/admin/');await p.waitForSelector('#signIn')
  return p
 }))
 const [a,u]=pages
 assert.equal(await u.evaluate(async()=>{try{await T06.api('summary')}catch(e){return e.status}}),403)
 await a.click('#signIn')
 await a.locator('#hub input[name=user]').fill('admin')
 await a.locator('#hub input[type=password]').fill(process.env.T06_ADMIN_PASSWORD)
 assert.equal(await a.locator('#hub input[type=password][data-dictation-id]').count(),0)
 await a.locator('#hub #save').click()
 await a.waitForSelector('.metrics')
 const frontPromise=a.waitForEvent('popup');await a.click('#front');const front=await frontPromise
 await front.waitForSelector('#stats .metric');assert.equal(await front.evaluate(async()=>(await T06.ready).admin),false);await front.close()
 await u.goto(base+'/');await u.waitForSelector('#stats .metric')
 await say(u,'#query','', 'zh-CN',true);await say(u,'#query','咖啡排班');await u.click('#localOnly');await u.locator('.hitLink').first().waitFor()
 await shot(u,'front')
 await u.goto(base+'/30/');await u.waitForSelector('#create')
 await say(u,'#name','江岸小铺');await say(u,'#goods','茉莉花茶12元');await say(u,'#where','江滩北口，周六下午三点到八点')
 await u.click('#publish');await u.waitForSelector('#share')
 const sid=(await call(u,'30','list')).stores[0].id
 const nav=async id=>{await a.click('#rail a[href="#'+id+'"]');await a.waitForSelector('#rail [aria-current][href="#'+id+'"]');await a.waitForSelector('#view[aria-busy=false]')}
 await nav('30');await say(a,'#keyword','江岸小铺');await a.click('#filter button[type=submit]');await a.waitForSelector('#view[aria-busy=false]')
 await a.locator('[data-index="0"]').click();await say(a,'#response','请核对营业信息');await a.click('#commit')
 await a.waitForSelector('.badge.blocked')
 await u.reload();await u.locator('#moderation').waitFor();assert.match(await u.innerText('#moderation'),/请核对营业信息/)
 assert(await u.isDisabled('#publish'))
 assert.equal(await u.evaluate(async id=>{try{await T06.api('view',{id})}catch(e){return !!e.status}},sid),true)
 await a.click('[data-index="0"]');await a.click('#commit');await a.waitForSelector('.badge.active')
 assert.equal((await call(u,'30','view',{id:sid})).shop.name,'江岸小铺')
 console.log('PASS admin login, session isolation, home search, microphone denial, voice shop creation, takedown and recovery')
 const submit=async(id,txt)=>{
  await u.goto(base+'/'+id+'/');await u.click('#supportOpen');await say(u,'#supportMessage',txt);await u.click('#supportSend');await u.waitForSelector('.support-ticket[data-state=open]');await u.click('#supportClose')
 }
 await submit('31','如何确认盘点周期？')
 await submit('33','怎样确认卡片容量？')
 await call(u,'32','request',{topic:'breakfast',lang:'en'})
 await nav('overview');await shot(a,'overview')
 for(const id of ['31','33','32']){
  await nav(id)
  if(id==='31')await shot(a,'consult')
  await a.click('[data-index="0"]')
  const answer=id==='32'?'Please check at reception.':id==='31'?'请先核对最近一次盘点记录。':'请查看卡片标注的可用容量。'
  await say(a,'#response',answer,id==='32'?'en-US':'zh-CN')
  await a.click('#commit');await a.waitForSelector('#records .empty')
  await a.click('button[data-state=answered]');await a.waitForSelector('.answer')
  if(id==='32')assert.equal((await call(u,'32','mine')).tickets[0].reply,answer)
  else {
   await u.goto(base+'/'+id+'/');await u.click('#supportOpen');await u.waitForSelector('.support-reply')
   assert.match(await u.innerText('.support-reply'),new RegExp(answer));await u.click('#supportClose')
  }
 }
 await nav('audit');assert.equal(await a.locator('.log').count(),5)
 await nav('34');await a.locator('a.task[href*="#hours"]').click();await a.waitForSelector('#view button')
 await a.goto(base+'/admin/');await a.waitForSelector('.metrics')
 console.log('PASS verified front-office requests and speech input in all 3 queues, audit log and scheduling links')
 for (const w of [320,390,768,910,1030,1366]){
  await a.setViewportSize({width:w,height:850});await a.evaluate(d=>T06.setTheme(d),w===390?'dark':'light')
  for (const id of ['30','31','32','33','34','audit','overview']){
   await nav(id)
   const size=await a.evaluate(()=>[document.documentElement.scrollWidth,innerWidth])
   assert(size[0]<=size[1]+1,'overflow '+id+' '+size.join('/'))
   if(w===390&&['overview','30','31'].includes(id))await shot(a,'mobile-'+id)
  }
 }
 assert.deepEqual(errors,[])
 console.log('PASS 42 admin viewports, dark mode, no script errors')
}finally{await b.close()}
}
main().catch(err=>{console.error(err);process.exitCode=1})
