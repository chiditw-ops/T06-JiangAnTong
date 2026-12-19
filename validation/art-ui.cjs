// Run via python validation/art-ui.py. The image response is a fixture.
// All saving, unlocking, quota checks and downloads use the actual application.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {randomBytes} = require('node:crypto');
const {chromium} = require('playwright');
const base = process.env.TEST_ART33;
if (!/^http:\/\/127\.0\.0\.1:\d+\/33\/$/.test(base || '') || process.env.T06_NO_AI !== '1') {
  throw Error('Run this test through validation/art-ui.py only.');
}
const fixture = 'data:image/webp;base64,' +
  fs.readFileSync(path.join(__dirname, '../public/img/flower.webp')).toString('base64');
const user = 'artworkguest';
const password = 'Pw' + randomBytes(16).toString('hex');
const passphrase = randomBytes(14).toString('hex');
const description = '纸雕风的白鹭和碧绿的荷塘';
const letter = '毕业那天，我在操场捡到一枚星形的扣子。';
const address = 'https://example.invalid/33/';
const errors = [], sent = [], artRequests = [];
const noCard = async p => {
  assert.equal(await p.locator('#chooseCard,#cardPlan,#cardBudget,#base,#capacity,#binary,#write').count(),0,'NFC controls present before sealing');
};
const download = async (p,id) => {
  const [file] = await Promise.all([p.waitForEvent('download'), p.click(id)]);
  return file;
};
const layout = async p => {
  const fits = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 &&
    [...document.querySelectorAll('dialog[open]')].every(d => d.scrollWidth <= d.clientWidth + 1));
  assert(fits, 'Document or open dialog exceeds available width');
};
const unlock = async p => {
  await p.fill('#pass', passphrase);
  await p.click('#submit');
  await p.waitForSelector('.letter');
  assert((await p.textContent('.letter')).includes(letter));
};
const picture = async p => {
  await p.waitForFunction(() => {
    const image = document.querySelector('.art img');
    return image && image.complete && image.naturalWidth > 0;
  });
  return p.locator('.art img').getAttribute('src');
};
const app = async (browser,width,op) => {
  const p = await browser.newPage({viewport:{width,height:780}, locale:'zh-CN'});
  p.setDefaultTimeout(12000);
  p.on('pageerror', e => errors.push(e.message));
  p.on('dialog', d => d.accept());
  await p.route('**/*', r => r.request().url().startsWith(new URL(base).origin+'/') ? r.continue() : r.abort());
  p.on('request', r => {
    if (r.url().includes('/api/33/')) sent.push([r.url().split('/').at(-1), r.postData()||'']);
  });
  // Observe the real drawing operation; the browser still renders the original text.
  await p.addInitScript(() => {
    const paint = CanvasRenderingContext2D.prototype.fillText;
    window.watermarks = [];
    CanvasRenderingContext2D.prototype.fillText = function(text,...args) {
      if (/AI\s*生成/i.test(text)) window.watermarks.push(String(text));
      return paint.call(this,text,...args);
    };
  });
  await p.goto(base);
  if (op) {
    await p.evaluate(([op,user,password])=>T06.request('auth',op,{user,password}),[op,user,password]);
    await p.reload();
    assert.equal(await p.evaluate(async()=>(await T06.ready).user),user);
  }
  return p;
};
(async()=>{
  const browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_EXE||undefined,
    args:['--disable-crash-reporter','--disable-crashpad-for-testing']});
  try {
    const p=await app(browser,320,'register');
    await p.evaluate(()=>T06.setTheme('dark'));
    await p.route('**/api/33/art', r=>{
      artRequests.push(r.request().postDataJSON());
      return r.fulfill({json:{image:fixture,model:'fixture'}});
    });
    const answers=[letter,'希望还在读诗。','记得好好吃饭。'];
    for(const answer of answers){
      await p.fill('#answer',answer);
      await noCard(p);
      assert(!await p.isVisible('#artLaunch'));
      await p.click('#next');
    }
    const full=await p.inputValue('#draft');
    assert(answers.every(text=>full.includes(text)));
    assert(!await p.isVisible('#artLaunch'));
    await noCard(p);
    await p.click('#next');
    await p.waitForSelector('#artLaunch');
    await noCard(p);
    const original = await picture(p);
    const generate = async () => {
      const count = artRequests.length;
      await p.click('#artLaunch');
      await p.fill('#artDesc',description);
      await p.waitForFunction(()=>{
        const id=document.querySelector('#artDesc')?.dataset.dictationId;
        return !!id && [...document.querySelectorAll('button[data-dictate]')].some(btn=>
          btn.dataset.dictate===id && !btn.hidden);
      });
      await p.selectOption('#artStyle','paper');
      assert.equal(artRequests.length,count);
      assert.equal(await p.isChecked('#artConsent'),false);
      if (!(await p.isDisabled('#artRun'))) await p.click('#artRun');
      assert.equal(artRequests.length,count);
      await layout(p);
      await p.check('#artConsent');
      await p.click('#artRun');
      await p.waitForSelector('#artUse:enabled');
      assert.equal(artRequests.length,count+1);
      assert.deepEqual(artRequests.at(-1),{description,style:'paper',consent:true});
      await p.waitForSelector('#artPreview');
      assert.match(await p.textContent('#artNote'), /AI\s*生成/i);
      assert(await p.evaluate(()=>window.watermarks.length>0),'Canvas watermark not rendered');
      await layout(p);
    };
    await generate();
    await p.click('#artCancel');
    assert((await picture(p))===original);
    await noCard(p);
    await generate();
    let exported;
    if (await p.isVisible('#artDownload')) exported=await download(p,'#artDownload');
    await p.click('#artUse');
    const chosen = await picture(p);
    assert(chosen.startsWith('data:image/webp;base64,') && chosen!==fixture);
    assert.match(await p.getAttribute('.art img','alt'),/AI\s*生成/i);
    if (!exported) exported=await download(p,'#artDownload');
    const pixels=fs.readFileSync(await exported.path());
    assert(pixels.equals(Buffer.from(chosen.split(',')[1],'base64')),'Standalone artwork differs from marked image');
    await p.click('#envelope .modes button[data-i="1"]');
    assert((await picture(p))!==chosen);
    await p.click('#envelope .modes button[data-i="3"]');
    assert((await picture(p))===chosen);
    await layout(p);
    await noCard(p);
    await p.click('#next');
    await p.waitForSelector('#previewLetter');
    assert.equal(await p.textContent('#previewLetter'),full);
    assert((await picture(p))===chosen);
    await layout(p);
    await noCard(p);
    await p.click('#next');
    await p.waitForSelector('#pass');
    await noCard(p);
    await p.fill('#pass',passphrase);
    await p.fill('#again',passphrase);
    await p.check('#consent');
    await p.click('#submit');
    await p.waitForSelector('#save');
    await p.waitForSelector('#chooseCard');
    assert.equal(await p.locator('#base,#capacity,#binary,#write').count(),0,'Unexpected card settings before selection');
    await layout(p);
    assert(!sent.some(([op])=>op==='put'));
    const file=await download(p,'#save');
    const html=fs.readFileSync(await file.path(),'utf8');
    assert(!html.includes(letter)&&!html.includes(description)&&!html.includes(passphrase)&&!html.includes(chosen));
    const encrypted=html.match(/const savedToken="(M2\.[\w-]+\.[\w-]+)";/);
    assert(encrypted,'Missing full sealed image in offline backup');
    const compact=encrypted[1].split('.').slice(0,2).join('.');
    await p.click('#chooseCard');
    await p.fill('#base',address);
    await p.fill('#capacity','888');
    await layout(p);
    const estimate=(await p.textContent('#cardBudget')).match(/(\d+)/);
    assert(estimate && Number(estimate[1])>0 && Number(estimate[1])<=888);
    const ndef=fs.readFileSync(await (await download(p,'#binary')).path());
    assert.equal(ndef.length,Number(estimate[1]));
    const header=ndef[0]===0xd1?5:8;
    assert(ndef.subarray(header).toString()===(address.slice(8)+'#'+compact));
    await p.click('#cloudBtn');
    assert(!sent.some(([op])=>op==='put'));
    await p.click('#confirm');
    await p.waitForSelector('#cloudMsg.success');
    const stores=sent.filter(([op])=>op==='put');
    assert.equal(stores.length,1);
    assert(JSON.parse(stores[0][1]).envelope===encrypted[1]);
    console.log('PASS approval, art-only payload, cancel, watermark, preview, downloaded image, NFC after sealing, verified NDEF size and sealed mailbox save.');
    const copy=await app(browser,390,'login');
    await copy.click('#mailBox');
    await copy.click('.openMail');
    assert((await picture(copy))!==chosen);
    await unlock(copy);
    assert((await picture(copy))===chosen);
    await copy.click('#relock');
    assert((await picture(copy))!==chosen);
    const offline=await browser.newPage({viewport:{width:390,height:820}});
    offline.setDefaultTimeout(10000);
    offline.on('pageerror',e=>errors.push(e.message));
    await offline.context().setOffline(true);
    const location=path.join(process.env.T06_DATA_DIR,'letter.html');
    await file.saveAs(location);
    await offline.goto(pathToFileURL(location).href);
    const logo = offline.locator('.brand img.jat-symbol');
    assert(await logo.evaluate(el=>el.complete && el.naturalWidth>0 && el.src.startsWith('data:image/webp;base64,')), 'Offline project icon is missing');
    await unlock(offline);
    assert((await picture(offline))===chosen);
    await layout(offline);
    await offline.close();
    const visitor=await app(browser,375);
    await visitor.click('#mailBox');
    await visitor.waitForFunction(()=>document.querySelector('#boxState')?.textContent.includes('空的'));
    const fetchCount=()=>sent.filter(([op])=>op==='illustration').length;
    const count=fetchCount();
    await visitor.goto(base+'#'+compact);
    await visitor.waitForSelector('#includePic');
    assert(!await visitor.isChecked('#includePic'));
    await unlock(visitor);
    assert((await picture(visitor))!==chosen);
    assert.equal(fetchCount(),count);
    const linked=await app(browser,430,'login');
    await linked.goto(base+'#'+compact);
    await linked.check('#includePic');
    await unlock(linked);
    assert.equal(fetchCount(),count+1);
    assert((await picture(linked))===chosen);
    await layout(linked);
    const fetchStatus = (page,consent)=>page.evaluate(async ([prefix,consent])=>{
      const {uid:owner}=await T06.ready;
      try{await T06.api('illustration',{owner,prefix,consent});return 200}
      catch(e){return e.status}
    },[compact,consent]);
    assert.equal(await fetchStatus(linked,false),400);
    assert.equal(await fetchStatus(visitor,true),403);
    assert(sent.every(([,body])=>!body.includes(letter)&&!body.includes(passphrase)&&!body.includes(chosen)));
    assert.deepEqual(errors,[]);
    console.log('PASS private mailbox, lock reset, offline archive, compact NFC alone and opt-in same-account artwork. No physical card or online model used.');
  } finally {
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});

