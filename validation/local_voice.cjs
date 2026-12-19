const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {JAT_SYNTHETIC_WAV:wav,JAT_TEST_BASE:base,CHROME_EXE:exe,JAT_AUDIO_MS:duration}=process.env
if(!wav||!/^http:\/\/127\.0\.0\.1:\d+$/.test(base)||process.env.T06_NO_AI!=='1')throw Error('Use local_voice.py --ui')
;(async()=>{
const browser=await chromium.launch({executablePath:exe,headless:true,args:[
 '--disable-crash-reporter','--disable-crashpad-for-testing','--use-fake-ui-for-media-stream',
 '--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+wav]})
try{
 const page=await browser.newPage({locale:'zh-CN'})
 page.setDefaultTimeout(12000)
 const events=[]
 page.on('pageerror',e=>events.push(e.message))
 page.on('request',r=>{const u=new URL(r.url());if(r.method()==='POST')events.push(u.pathname)})
 await page.goto(base+'/')
 assert(await page.evaluate(async()=>(await T06.ready).localSpeech))
 await page.locator('#search [data-dictate]').click()
 const box=page.locator('jat-dictation')
 await box.locator('[data-source=local]').click()
 await box.locator('[data-action=start]').click()
 await box.locator('.status[data-live=true]').waitFor()
 await page.waitForTimeout(Number(duration))
 await box.locator('[data-action=stop]').click()
 await box.locator('[data-action=fill]:visible, .status[data-error=true]').first().waitFor({timeout:30000})
 console.log('Recognition status',await box.locator('#feedback').textContent())
 assert.equal(await page.inputValue('#query'),'')
 console.log('Candidates',await box.locator('#choices button').allTextContents())
 const alt=box.locator('#choices button').filter({hasText:'请问早餐几点开始'})
 if(await alt.count()&&await alt.first().isVisible()){
  await alt.first().click()
  console.log('Selected alternative')
  assert.equal(await box.locator('#transcript').textContent(),'请问早餐几点开始')
 }
 await box.locator('[data-action=fill]').click()
 const value=await page.inputValue('#query')
 console.log('Browser result',value)
 assert(/早餐|几点/.test(value))
 assert.deepEqual(events.filter(e=>!['/api/auth/me','/api/auth/summary'].includes(e)),['/api/auth/transcribe'])
 assert(await page.isHidden('#result'))
 console.log('PASS synthetic speech -> Web Audio -> server -> Windows -> confirmation -> field')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
