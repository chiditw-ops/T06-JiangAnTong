// Requires a new isolated test server with AI disabled. Use a per-run temporary database.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.TEST33;
if(!/^http:\/\/127\.0\.0\.1:\d+\/33\/$/.test(base||'')||process.env.T06_NO_AI!=='1')throw Error('Please start a test instance with AI disabled.');
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_EXE||undefined});
 try{
 const p=await b.newPage({viewport:{width:1320,height:880}}),other=await b.newPage({viewport:{width:390,height:850}}),stranger=await b.newPage({viewport:{width:320,height:660}});
 const errors=[];for(const v of [p,other,stranger]){v.setDefaultTimeout(5000);v.on("pageerror",e=>errors.push(e.message));v.on("dialog",d=>d.accept());await v.goto(base)}
 const snap=async(v,n)=>{if(process.env.SHOTS33){await v.waitForTimeout(400);await v.screenshot({path:path.join(process.env.SHOTS33,'33-'+n+'.jpg'),type:'jpeg',quality:88,fullPage:true})}}
 const user='letter'+Math.random().toString(36).substring(2,10),pwd='P'+Math.random().toString(36).substring(2,20)+'good',letter='走过长桥时我看到了云朵。';
 const signin=async(v,op)=>{await v.evaluate(async args=>{await T06.request('auth',args[0],{user:args[1],password:args[2]})},[op,user,pwd]);await v.reload();assert.equal(await v.evaluate(async()=>(await T06.ready).user),user)}
 await signin(p,'register');await snap(p,'online');await p.evaluate(()=>T06.setTheme('dark'));await snap(p,'dark')
 await p.fill('#answer',letter);await p.click('#inspire');await p.click('.entry');await p.check('#approve');await p.click('#sendAI');await p.waitForFunction(()=>document.querySelector('#aiStatus').textContent.includes('保留'));await p.click('#envelope .close');
 assert.equal(await p.inputValue('#answer'),letter);await p.click('#next');await p.fill('#answer','希望有余闲。');await p.click('#next');await p.fill('#answer','记得慢下来。');await p.click('#next');await p.click('#next');
 await p.fill('#pass',pwd+'-separate');await p.fill('#again',pwd+'-separate');await p.check('#consent');await p.click('#submit');await p.click('#cloudBtn');await p.click('#confirm');await p.waitForSelector('#cloudMsg.success')
 await stranger.click('#mailBox');await stranger.waitForFunction(()=>document.querySelector('#boxState')?.textContent.includes('空的'))
 await signin(other,'login');await other.click('#mailBox');await other.click('.openMail');await other.fill('#pass',pwd+'-separate');await other.click('#submit');await other.waitForSelector('.letter');assert((await other.textContent('.letter')).includes(letter));await snap(other,'recover');
 await other.click('#relock');await other.click('#mailBox');await other.click('.removeMail');await other.click('#confirm');await other.waitForFunction(()=>document.querySelector('#boxState')?.textContent.includes('空的'))
 await p.click('#mailBox');await p.waitForFunction(()=>document.querySelector('#boxState')?.textContent.includes('空的'))
 const old=process.env.OLD33;
 if(old){
  const sample=fs.readFileSync(path.join(old,'03-加密示例信.html')),pass=fs.readFileSync(path.join(old,'04-仅供示例的口令.txt'),'utf8').trim().split('\n').at(-1).trim();
  await p.goto(base);await p.click('#restart');await p.setInputFiles('#importFile',{name:'old.html',mimeType:'text/html',buffer:sample});await p.fill('#pass',pass);await p.click('#submit');await p.waitForSelector('.letter');console.log('V3 encrypted letter read in V4')
 }
 assert.deepEqual(errors,[]);console.log('Cross-account privacy, same-account recovery across browsers, deletion, unavailable AI fallback and real hub passed')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})


