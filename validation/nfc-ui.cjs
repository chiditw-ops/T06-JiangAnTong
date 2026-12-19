// Run only via python validation/nfc-ui.py. No physical card or model is contacted.
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const path=require('node:path');
const {chromium}=require('playwright');
const base=process.env.TEST_NFC33;
if (!/^http:\/\/127\.0\.0\.1:\d+\/33\/$/.test(base||'') || process.env.T06_NO_AI!=='1')
  throw Error('Run with validation/nfc-ui.py');
const origin=new URL(base).origin;
const address='https://capsule.example.org/33/';
const pass=randomBytes(16).toString('hex');
const long='我在公园的花坛边等你'.repeat(12)+'。';
const excerpt='愿你依然每天都能开开心心地生活。';
const original=long+excerpt+'想你。';
const shorter='要开心。';
const errors=[],requests=[],suggestions=[];
const screenshot=async(p,name)=>{
  if(process.env.T06_NFC_SHOTS)
    await p.screenshot({path:path.join(process.env.T06_NFC_SHOTS,'nfc46-'+name+'.jpg'),quality:87});
};
async function layout(p){
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 &&
    [...document.querySelectorAll('dialog[open]')].every(d=>d.scrollWidth<=d.clientWidth+1)),
    'Unexpected horizontal scrolling');
}
const budget=async p=>Number((await p.textContent('#cardBudget')).match(/\d+/)?.[0]);
function simulateCard(){
  const sim=window.sim={mode:'ok',writes:[],scans:0,live:0,policy:true};
  class TestReader{
    async write(message,options){
      if(options.overwrite!==false || !options.signal || options.signal.aborted ||
         message.records.length!==1 || message.records[0].recordType!=='url')sim.policy=false;
      sim.writes.push(message.records[0].data);
      if(sim.mode==='deny')throw new DOMException('','NoModificationAllowedError');
    }
    async scan({signal}){
      sim.scans++;sim.live++;
      signal.addEventListener('abort',()=>sim.live--,{once:true});
      setTimeout(()=>{
        if(signal.aborted)return;
        let link=sim.writes.at(-1);
        if(sim.mode==='wrong')link=link.slice(0,-5)+'wrong';
        const bytes=new TextEncoder().encode(link);
        this.onreading?.({message:{records:[{recordType:'url',data:new DataView(bytes.buffer)}]}});
      },45);
    }
  }
  Object.defineProperty(window,'NDEFReader',{configurable:true,value:TestReader});
}
async function cardWrite(p,mode){
  const start=await p.evaluate(m=>{sim.mode=m;return {n:sim.writes.length,s:sim.scans}},mode);
  await p.click('#write');
  await p.waitForFunction(n=>sim.writes.length>n,start.n);
  await p.waitForFunction(()=>{
    const status=document.querySelector('#notice')?.dataset.good;
    return status==='yes'||status==='no';
  });
  const state=await p.evaluate(()=>({writes:sim.writes.length,scans:sim.scans,policy:sim.policy,
    live:sim.live,good:document.querySelector('#notice').dataset.good}));
  assert.equal(state.writes,start.n+1);
  assert.equal(state.scans,start.s+(mode==='deny'?0:1));
  assert.equal(state.live,0);
  assert.equal(state.policy,true);
  assert.equal(state.good,mode==='ok'?'yes':'no');
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_EXE||undefined,
    args:['--disable-crash-reporter','--disable-crashpad-for-testing']});
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},locale:'zh-CN'});
    p.setDefaultTimeout(16000);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('dialog',dlg=>dlg.accept());
    await p.route('**/*',r=>{
      const req=r.request();
      if(!req.url().startsWith(origin+'/'))return r.abort();
      if(req.url()===origin+'/api/33/coach'){
        suggestions.push(req.postDataJSON());
        return r.fulfill({json:{text:shorter}});
      }
      if(req.postData())requests.push(req.postData());
      return r.continue();
    });
    await p.addInitScript(simulateCard);
    await p.goto(base);
    for(const text of ['老照片里的桥。','继续拍照。','常回家。']){
      assert.equal(await p.locator('#chooseCard,#base,#write').count(),0);
      await p.fill('#answer',text);
      await p.click('#next');
    }
    await p.fill('#draft',original);
    for(let i=0;i<3;i++){
      assert.equal(await p.locator('#chooseCard,#base,#write').count(),0);
      await p.click('#next');
    }
    await p.fill('#pass',pass);await p.fill('#again',pass);await p.check('#consent');
    await p.click('#submit');await p.waitForSelector('#chooseCard');
    assert.equal(await p.locator('#base,#write').count(),0);
    await screenshot(p,'sealed');
    await p.click('#chooseCard');
    await p.fill('#base',address);await p.fill('#capacity','160');
    const full=await budget(p);
    assert(full>160);
    assert(await p.isDisabled('#write'));
    await layout(p);
    await screenshot(p,'over');
    await p.click('#shorten');await p.fill('#copyPass',pass);await p.click('#confirm');
    await p.waitForSelector('#shortDraft');
    await p.click('#shortRestore');
    assert.equal(await p.inputValue('#shortDraft'),original);
    assert(await p.isDisabled('#confirm'));
    await p.fill('#shortDraft',excerpt+'想你。');
    await p.locator('#shortDraft').evaluate((el,n)=>el.setSelectionRange(0,n),excerpt.length);
    await p.click('#shortAsk');
    assert.equal(await p.textContent('#shortClip'),excerpt);
    assert(!await p.isChecked('#shortAgree'));
    assert(await p.isDisabled('#shortSend'));
    assert.equal(suggestions.length,0);
    await p.check('#shortAgree');await p.click('#shortSend');await p.waitForSelector('#shortAdopt');
    assert.deepEqual(suggestions,[{mode:'shorten',fragment:excerpt,consent:true}]);
    assert.equal(await p.inputValue('#shortDraft'),excerpt+'想你。');
    await layout(p);
    await screenshot(p,'proposal');
    await p.click('#shortAdopt');assert.equal(await p.inputValue('#shortDraft'),shorter+'想你。');
    await p.click('#shortUndo');
    assert.equal(await p.inputValue('#shortDraft'),excerpt+'想你。');
    await p.fill('#shortDraft',shorter);
    await p.click('#confirm');
    await p.waitForSelector('#write:enabled');
    const compact=await budget(p);
    assert(compact>0 && compact<full && compact<=160);
    assert.equal(await p.evaluate(()=>sim.writes.length),0);
    await p.fill('#capacity',String(compact-1));assert(await p.isDisabled('#write'));
    await p.fill('#capacity',String(compact));assert(!await p.isDisabled('#write'));
    await layout(p);
    await cardWrite(p,'deny');
    await cardWrite(p,'wrong');
    await cardWrite(p,'ok');
    await screenshot(p,'verified');
    const link=await p.evaluate(()=>sim.writes.at(-1));
    assert(link.startsWith(address+'#M1.')&&!link.includes(pass)&&!link.includes(shorter));
    const card=await browser.newPage({viewport:{width:320,height:760}});
    await card.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
    await card.goto(base+'#'+link.split('#')[1]);
    await card.fill('#pass',pass);await card.click('#submit');await card.waitForSelector('.letter');
    const cardText=await card.textContent('.letter');
    assert(cardText.includes(shorter)&&!cardText.includes('花坛边'));
    await layout(card);await card.close();
    await p.click('#restoreLong');
    assert.equal(await budget(p),full);
    assert(await p.isDisabled('#write'));
    await p.click('#test');await p.fill('#pass',pass);await p.click('#submit');
    await p.waitForSelector('.letter');
    assert((await p.textContent('.letter')).includes(original));
    assert(!requests.some(body=>body.includes(original)||body.includes(pass)||body.includes(shorter)));
    assert.deepEqual(errors,[]);
    console.log('PASS original retained, excerpt consent, AI preview + undo, copied text, byte limits, blank-only write, refusal, mismatch, automatic readback and independent opening.',full,'->',compact,'B. NFC and AI simulated.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
