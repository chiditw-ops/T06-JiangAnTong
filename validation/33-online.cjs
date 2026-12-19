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
  // Quota, short version and reversible suggestions: no real card, address or model.
 const v=stranger,sampleURL='https://example.invalid/33/';
 v.setDefaultTimeout(12000);
 await v.goto(base);await v.evaluate(()=>T06.setTheme('dark'));await v.waitForSelector('#chooseCard');
 const fits=async()=>assert(await v.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('dialog[open]')].every(d=>d.scrollWidth<=d.clientWidth+1)));
 await fits();await v.click('#chooseCard');await v.click('[data-size="504"]');await fits();
 await v.fill('#planAddress','http://example.invalid/33/');assert(await v.isDisabled('#confirm'));
 await v.fill('#planAddress',sampleURL);await v.click('#confirm');
 const before=await v.textContent('#cardBudget');
 const sentences=['黄昏后吹过田野的风提醒我停下来看看沿途的风景。','愿你十年后还记得那一班早航的渡轮。','别忘了曾经一起栽种的那棵小树。'];
 for(const phrase of sentences){await v.fill('#answer',phrase.repeat(4));await v.click('#next')}
 assert.notEqual(await v.textContent('#cardBudget'),before);assert.match(await v.textContent('#cardBudget'),/超出/);
 const full=await v.inputValue('#draft');await v.click('#shorten');await fits();const short=await v.textContent('#shortDraft');
 assert(short.length<full.length&&sentences.every(x=>short.includes(x)));await v.click('#keepFull');assert.equal(await v.inputValue('#draft'),full);
 await v.click('#shorten');await v.click('#confirm');assert.equal(await v.inputValue('#draft'),short);
 assert.match(await v.textContent('#cardBudget'),/余/);await v.click('#undoAI');assert.equal(await v.inputValue('#draft'),full);
 await v.click('#shorten');await v.click('#confirm');await v.click('#orig');await v.click('#confirm');assert.equal(await v.inputValue('#draft'),full);
 await v.click('#undoAI');assert.equal(await v.inputValue('#draft'),short);
 const excerpt=sentences[2],suggestion='请记得那棵一同栽下的小树。';let modelRequests=[];
 await v.route('**/api/33/coach',r=>{modelRequests.push(r.request().postDataJSON());return r.fulfill({json:{text:suggestion}})});
 await v.click('#polish');await v.getByRole('button',{name:excerpt,exact:true}).click();assert(await v.isDisabled('#sendAI'));assert.equal(modelRequests.length,0);
 await v.check('#approve');await v.click('#sendAI');await v.waitForSelector('#adopt');
 assert.deepEqual(modelRequests,[{fragment:excerpt,mode:'polish',consent:true}]);assert.equal(await v.inputValue('#draft'),short);
 const comparison=await v.textContent('#result');assert(comparison.includes(excerpt)&&comparison.includes(suggestion));await fits();
 await v.click('#adopt');assert.equal(await v.inputValue('#draft'),short.replace(excerpt,suggestion));await v.click('#undoAI');assert.equal(await v.inputValue('#draft'),short);
 const revised=short+'\n☕ “愿望” ✨';await v.fill('#draft',revised);await v.click('#next');
 const estimated=parseInt(await v.textContent('#cardBudget'));assert(estimated<=504);
 await v.fill('#pass',pwd+'-separate');await v.fill('#again',pwd+'-separate');await v.click('#submit');assert.match(await v.textContent('#err'),/本人确认/);
 await v.check('#consent');await v.click('#submit');await v.waitForSelector('#save');await fits();
 assert.equal(await v.inputValue('#base'),sampleURL);assert.equal(await v.inputValue('#capacity'),'504');
 await v.fill('#capacity',String(estimated-1));assert(await v.isDisabled('#binary'));
 await v.fill('#capacity',String(estimated));const [record]=await Promise.all([v.waitForEvent('download'),v.click('#binary')]);
 assert.equal(fs.statSync(await record.path()).size,estimated);
 const [file]=await Promise.all([v.waitForEvent('download'),v.click('#save')]);
 const offline=await b.newPage();await offline.context().setOffline(true);
 const temp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'t06-33-')),f=path.join(temp,'letter.html');
 try{
  await file.saveAs(f);await offline.goto(require('node:url').pathToFileURL(f).href);
  await offline.fill('#pass',pwd+'-separate');await offline.click('#submit');await offline.waitForSelector('.letter');
  assert.equal(await offline.textContent('.letter'),revised);
 }finally{await offline.close();if(fs.existsSync(f))fs.unlinkSync(f);fs.rmdirSync(temp)}
 console.log('PASS 320px dark, exact NDEF estimate and 1B boundary, whole sentences, restore, selected-fragment consent and AI preview (stub), offline reread.',estimated,'B');
 const old=process.env.OLD33;
 if(old){
  const sample=fs.readFileSync(path.join(old,'03-加密示例信.html')),pass=fs.readFileSync(path.join(old,'04-仅供示例的口令.txt'),'utf8').trim().split('\n').at(-1).trim();
  await p.goto(base);await p.click('#restart');await p.setInputFiles('#importFile',{name:'old.html',mimeType:'text/html',buffer:sample});await p.fill('#pass',pass);await p.click('#submit');await p.waitForSelector('.letter');console.log('V3 encrypted letter read in V4')
 }
 assert.deepEqual(errors,[]);console.log('Cross-account privacy, same-account recovery across browsers, deletion, unavailable AI fallback and real hub passed')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})


