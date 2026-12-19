const {chromium}=require('playwright'), assert=require('node:assert/strict'), path=require('path')
const out=process.env.T06_TEST_SHOTS,base=process.env.BASE,pw=process.env.PASS34
if(!pw||!/^http:\/\/127\.0\.0\.1:\d+$/.test(base))throw Error('Run with 34-ui.py')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_EXE,headless:true})
 let p
 try{
 const errors=[]
 const open=async(width=1366)=>{
  const p=await browser.newPage({viewport:{width,height:900},locale:'zh-CN',reducedMotion:'reduce'})
  p.setDefaultTimeout(6000)
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await p.goto(base+'/34/');await p.waitForSelector('#view h1');return p
 }
 const a=async act=>{
  const modal=p.locator('dialog[open]')
  const ctx=(await modal.count()) ? modal : p
  await ctx.locator('[data-act="'+act+'"]:visible').first().click()
 }
 const shot=async suffix=>out&&p.screenshot({path:path.join(out,'34-'+suffix+'.jpg'),quality:87})
 const fit=async()=>{
  // ResizeObserver and the mic controls need a layout frame after a simulated resize.
  await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&(!document.querySelector('dialog').open||document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth+1)))
 }
 p=await open()
 await shot('guest')
 await p.goto(base+'/34/?manage=1');await p.waitForSelector('#view h1')
 assert.equal(await p.locator('[data-act=nav4]').count(),0)
 assert.equal(await p.evaluate(async()=>{try{await T06.api('team',{employeeView:false});return 200}catch(e){return e.status}}),403)
 await a('nav2');await a('aiLesson0');await p.waitForFunction(()=>document.querySelector('#aiOutput').textContent.includes('交接前确认'))
 await p.evaluate(async pwd=>T06.request('auth','login',{user:'admin',password:pwd}),pw)
 await p.reload();await p.waitForSelector('#managerView')
 await p.waitForSelector('#view h1');assert(await p.evaluate(()=>!state.admin&&!state.people.length))
 assert.equal(await p.evaluate(async()=>{try{await T06.api('team',{employeeView:true});return 200}catch(e){return e.status}}),403)
 await p.click('#managerView');await p.waitForSelector('[data-act="assign1"]');await shot('admin')
 assert.equal(await p.locator('[data-act=nav2]').count(),0)
 const speak=async(id,text)=>{
  await p.evaluate(t=>{window.sentence=t;window.SpeechRecognition=class{start(){this.onresult({results:[[{transcript:window.sentence}]]})}abort(){}}},text)
  await p.waitForFunction(s=>!!document.getElementById(s)?.dataset.dictationId,id)
  const target=p.locator('#'+id),key=await target.getAttribute('data-dictation-id'),initial=await target.inputValue()
  await p.locator('[data-dictate="'+key+'"]').click()
  await p.locator('jat-dictation [data-action=start]').click()
  assert.equal(await target.inputValue(),initial)
  await p.locator('jat-dictation [data-action=fill]').click()
 }
 await speak('rate','三十六点零零元');assert.equal(await p.inputValue('#rate'),'36.00')
 await a('assign1');await a('ok_assign1')
 await p.waitForSelector('[data-act="disconnect1"]')
 await a('nav1');await a('aiStaff');await p.waitForFunction(()=>document.querySelector('#aiOutput').textContent.includes('交接前确认'))
 await a('edit');await a('clear');await a('commit')
 await p.waitForSelector('#pop',{state:'hidden'});await shot('plan')
 assert.equal(await p.locator('td .me').count(),0)
 await p.click('#employeeView');await p.waitForSelector('[data-act="edit"]')
 assert(await p.evaluate(()=>state.member===1&&!state.admin&&state.people[1].rate===undefined))
 await a('nav2');await a('answer');assert((await p.innerText('#hint')).includes('选择'))
 await p.locator('input[name=answer]').first().check();await a('answer');await p.waitForFunction(()=>document.querySelector('#hint').textContent.includes('重新选择'))
 for(const [i,option] of [1,0,1].entries()){
  await a('voice');await speak('command',option?'选第二项':'选第一项');await p.press('#command','Enter')
  assert(await p.locator('input[name=answer]').nth(option).isChecked())
  await a('answer')
  await p.waitForFunction(i=>state.stage===i,i+1)
 }
 await a('start');await a('extra');await p.waitForSelector('[data-act="pause"]');await p.waitForTimeout(1150)
 await p.reload();await p.waitForSelector('[data-act="pause"]')
 await shot('time')
 await a('pause');await p.waitForSelector('[data-act="resume"]')
 const t=await p.innerText('#clock');await p.waitForTimeout(1100);assert.equal(await p.innerText('#clock'),t)
 await a('resume');await p.waitForSelector('[data-act="pause"]');await a('end');await a('settle');await p.waitForSelector('[data-act="csv"]')
 const rec=await p.evaluate(()=>state.logs[0])
 assert(rec.sec>=1&&rec.cents===rec.sec&&rec.pauses===1);console.log('PASS timer',rec.sec,rec.cents)
 const dl=p.waitForEvent('download');await a('csv');assert((await dl).suggestedFilename().endsWith('.csv'))
 assert.equal(await p.locator('[data-act=team]').count(),0)
 await p.goto(base+'/34/?manage=1#hours');await a('approve1');await a('ok_approve1');await p.waitForFunction(()=>!!state.logs[0].approved)
 await a('nav4');await p.selectOption('#person','2');await a('invite2');await a('ok_invite2');await p.waitForSelector('#token');const token=await p.inputValue('#token');await a('close')
 const admin=p
 p=await open(390)
 await p.evaluate(async pwd=>T06.request('auth','register',{user:'cafe.member',password:pwd}),pw)
 await p.reload();await p.waitForSelector('[data-act="join"]')
 await a('join');await p.fill('#invite',token);assert.equal(await p.locator('#invite[data-dictation-id]').count(),0);await a('claim');await p.waitForSelector('[data-act="edit"]');await shot('member')
 assert(await p.evaluate(()=>state.member===2&&!state.logs.length&&!state.admin))
 await a('nav1');await a('edit');assert.equal(await p.locator('#editId').count(),0);await a('close')
 console.log('PASS account isolation, invitation, personal editing, dashboard, training, AI stub, settlement, CSV')
 await p.evaluate(()=>{window.SpeechRecognition=class{start(){this.onresult({results:[[{transcript:'查看班次。'}]]})}abort(){}}})
 await a('voice');await a('checkDevice');await a('testMic')
 assert.equal(await p.innerText('#diag-mic'),'已匹配班次指令')
 await p.keyboard.press('Escape');await a('voice');await a('listen');assert.equal(await p.evaluate(()=>tab),1)
 await p.evaluate(()=>{window.SpeechRecognition=class{start(){this.onerror({error:'not-allowed'})}abort(){}}})
 await a('voice');await a('listen');assert.match(await p.innerText('#result'),/授权/)
 await p.keyboard.press('Escape')
 const employee=p
 for(const workspace of [admin,employee]){
 p=workspace
 for(let b of [false,true]){
  if(b)await a('big')
  await p.evaluate(d=>T06.setTheme(d?'dark':'light'),b)
  for(const width of [320,360,390,768,1366]){
   await p.setViewportSize({width,height:860})
   for(let i of (p===admin?[4,1,5,3]:[0,1,5,2,3])){await a('nav'+i);await p.waitForFunction(i=>tab===i,i);await fit();if([0,1,4].includes(i)&&[320,390].includes(width))await shot(i+'-'+width+'-'+b)}
   await a('nav1');await a('edit');await fit();await a('close')
   await a('voice');await fit();await a('checkDevice');await fit();await a('close')
  }
 }
 }
 // Use the same isolated store as the shift lifecycle above. A real, approved
 // settlement now exists for C01. The first new employee must receive C21.
 p=admin
 const manager=base+'/34/?manage=1'
 const resize=async width=>{await p.setViewportSize({width,height:860});await fit()}
 const staffCard=async id=>{
  await p.waitForFunction(id=>document.querySelector('#person')?.value===String(id),id)
  return p.locator('#person option:checked').innerText()
 }
 const closeComplete=()=>p.locator('#pop').waitFor({state:'hidden'})
 const search=async text=>{
  await p.fill('#staffSearch',text)
  await p.locator('.rosterList [data-act="manage21"]').waitFor()
  await p.waitForFunction(()=>Array.from(document.querySelectorAll('.rosterList [data-act^=manage]')).filter(x=>x.getClientRects().length).length===1)
 }
 await p.goto(manager);await p.waitForSelector('#staffSearch')
 assert(await p.evaluate(()=>state.people.length===20&&state.member===1))
 await resize(320)
 await a('add');await p.waitForSelector('#staffAlias');await fit()
 await p.fill('#staffAlias','')
 await speak('staffAlias','沐风');assert.equal(await p.inputValue('#staffAlias'),'沐风')
 await speak('staffRate','四十二点五元');assert.equal(Number(await p.inputValue('#staffRate')),42.5)
 await fit();await shot('new-staff-small')
 await resize(1366);await shot('new-staff-desktop')
 await p.click('#staffSubmit');await closeComplete()
 assert.match(await staffCard(21),/沐风/)
 assert(await p.evaluate(()=>state.people.length===21&&state.people.find(s=>s.id===21)?.rate===4250))
 await a('add');await p.fill('#staffAlias','沐风');await p.fill('#staffRate','40')
 await p.click('#staffSubmit');await p.locator('#popError').filter({hasText:/重复|已用|已有|同名|已存在|占用|已被|使用|重名|相同|换一个/}).waitFor()
 assert.equal(await p.inputValue('#staffAlias'),'沐风');assert.equal(await p.evaluate(()=>state.people.length),21)
 await a('close');await closeComplete()
 if(await p.locator('[data-act=big]').getAttribute('aria-pressed')==='true')await a('big')
 await p.evaluate(()=>T06.setTheme('light'));await resize(390)
 await p.reload();await p.waitForSelector('#staffSearch')
 await speak('staffSearch','沐风');await p.locator('.rosterList [data-act="manage21"]').waitFor()
 await p.waitForFunction(()=>!document.querySelector('.rosterList [data-act="manage1"]')?.getClientRects().length)
 await fit();await shot('staff-search')
 await a('manage21');assert.match(await staffCard(21),/沐风/)
 await a('rename21');await p.waitForSelector('#staffAlias')
 assert.equal(await p.locator('#staffAlias').evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),'沐风')
 await speak('staffAlias','星澜');assert.equal(await p.inputValue('#staffAlias'),'星澜')
 await fit();await p.click('#staffSubmit');await closeComplete()
 await p.reload();await p.waitForSelector('#staffSearch');await search('C21')
 await a('manage21');assert.match(await staffCard(21),/星澜/);assert.equal(Number(await p.inputValue('#rate')),42.5)
 await resize(1366);await shot('renamed-staff')
 await search('星澜');await a('remove21');await p.waitForSelector('[data-act=ok_remove21]')
 await resize(320);await a('close');await closeComplete()
 await p.reload();await p.waitForSelector('#staffSearch');await search('星澜');await a('manage21')
 assert.match(await staffCard(21),/星澜/)
 await a('remove21');await a('ok_remove21');await closeComplete()
 await p.reload();await p.waitForSelector('#staffSearch')
 assert(await p.evaluate(()=>state.people.length===20&&!state.people.some(s=>s.id===21)&&!state.plan.includes(21)))
 await p.selectOption('#person','1');await a('remove1');await fit();await a('ok_remove1');await closeComplete()
 await p.reload();await p.waitForSelector('#staffSearch')
 assert(await p.evaluate(()=>state.member===null&&!state.people.some(s=>s.id===1)&&!state.plan.includes(1)))
 await a('nav3');await p.waitForFunction(()=>tab===3&&teamMode)
 const saved=await p.evaluate(()=>records().find(r=>r.person===1))
 assert(saved.approved&&saved.id===rec.id&&saved.alias===rec.alias&&saved.cents===rec.cents&&saved.sec===rec.sec)
 await p.goto(base+'/34/#hours');await p.waitForFunction(()=>tab===3&&!state.admin&&!state.member)
 assert(await p.evaluate(id=>state.logs.some(r=>r.id===id&&!!r.approved),rec.id))
 await fit()
 console.log('PASS voice employee creation, exact hourly rate, duplicate rejection, name and code lookup, rename persistence, cancel/delete, retention of approved hours after removal')
 // Invite two independent, freshly registered employees and train them through
 // the same UI as a real shift. Derive the names from the persisted roster.
 p=admin
 await p.goto(manager+'#rota');await p.waitForFunction(()=>tab===1&&state.admin)
 const pair=await p.evaluate(()=>{
  const k=state.slot,src=state.plan[k],start=k>>2<<2
  const candidate=state.people.find(x=>!x.linked&&x.avail[k]&&!state.plan.slice(start,start+4).includes(x.id))
  return {k,src,to:candidate?.id}
 })
 assert(pair.k===0&&pair.to&&pair.src)
 await a('offer'+pair.k);await p.waitForSelector('#noCandidate');await fit();await a('close')
 const onboard=async(id,width)=>{
  p=admin;await p.goto(manager);await p.waitForSelector('#person');await p.selectOption('#person',String(id))
  await a('invite'+id);await a('ok_invite'+id);await p.waitForSelector('#token')
  const secret=await p.inputValue('#token');await a('close')
  p=await open(width)
  await p.evaluate(async d=>T06.request('auth','register',d),{user:'barista.'+id,password:pw})
  await p.reload();await a('join');await p.fill('#invite',secret);await a('claim')
  await p.waitForFunction(id=>state.member===id,id)
  assert(!await p.evaluate(()=>state.candidates))
  await a('nav2')
  for(const [stage,ans] of [1,0,1].entries()){
   await p.locator('input[name=answer]').nth(ans).check()
   await a('answer');await p.waitForFunction(stage=>state.stage===stage,stage+1)
  }
  return p
 }
 const source=await onboard(pair.src,390),target=await onboard(pair.to,320)
 const rota=base+'/34/#rota',swapsPath=base+'/34/#swaps'
 p=admin;await resize(1366);await p.goto(manager+'#rota');await p.waitForSelector('.rotaCell.ready')
 const before=await p.evaluate(()=>state.plan)
 assert(await p.evaluate(({k,to})=>state.candidates[k].includes(to)&&state.slotStatus[k]==='ready',pair))
 await shot('manager-week')
 const offer=async()=>{
  p=admin;await p.goto(manager+'#rota');await a('offer'+pair.k);await p.selectOption('#swapTarget',String(pair.to))
  await fit();await a('proposeSwap');await a('sendSwap'+pair.k+'_'+pair.to)
  await p.waitForFunction(()=>tab===5&&state.swaps[0]?.status==='pending')
  assert.deepEqual(await p.evaluate(()=>state.plan),before)
  return p.evaluate(()=>state.swaps[0].id)
 }
 const invite1=await offer()
 await a('swapWithdraw'+invite1);await a('confirm_swapWithdraw'+invite1)
 await p.waitForSelector('[data-status=withdrawn]');assert.deepEqual(await p.evaluate(()=>state.plan),before)
 const invite2=await offer()
 p=target;await p.goto(swapsPath);await p.waitForSelector('[data-status=pending]');await fit()
 await a('swapDecline'+invite2);await a('confirm_swapDecline'+invite2)
 await p.waitForSelector('[data-status=declined]');assert.deepEqual(await p.evaluate(()=>state.plan),before)
 const invite3=await offer()
 p=source;await p.goto(swapsPath);await p.waitForSelector('[data-status=pending]')
 assert.equal(await p.locator('[data-act^=swapAccept]').count(),0)
 assert.equal(await p.evaluate(async id=>{try{await T06.api('swapAccept',{id,version:state.version});return 200}catch(e){return e.status}},invite3),403)
 p=target;await p.goto(base+'/34/');await p.waitForSelector('.swapNote')
 await a('voice');await speak('command','查看替班');await p.press('#command','Enter');await p.waitForFunction(()=>tab===5)
 await fit();await shot('cover-mobile')
 await a('voice');await speak('command','接受替班');await p.press('#command','Enter')
 assert.deepEqual(await p.evaluate(()=>state.plan),before)
 await a('confirm_swapAccept'+invite3);await p.waitForSelector('[data-status=accepted]')
 const after=before.slice();after[pair.k]=pair.to
 assert.deepEqual(await p.evaluate(()=>state.plan),after)
 assert.deepEqual(await p.evaluate(()=>state.template),before)
 assert.match(await p.innerText('[data-status=accepted]'),/2026年12月14日/)
 assert.match(await p.innerText('#planChange'),/其余 27 班未变/)
 for(const other of [admin,source,target]){
  p=other;await p.goto(other===admin?manager+'#swaps':swapsPath)
  await p.waitForSelector('[data-status=accepted]');assert.deepEqual(await p.evaluate(()=>state.plan),after);await fit()
 }
 p=target;await a('nav0')
 assert.match(await p.innerText('#view'),/单次替班/)
 assert.match(await p.evaluate(()=>describe()),/仅2026年12月14日替班/)
 await a('start');await a('regular');await p.waitForSelector('[data-act=pause]');await a('pause')
 await p.waitForSelector('[data-act=resume]');await a('nav1');await p.waitForSelector('.rotaCell.active')
 await a('edit');assert(await p.isDisabled('[data-act=toggle0]'));await a('close')
 p=admin;await p.goto(manager+'#rota');await p.waitForSelector('.rotaCell.active')
 await a('offer0');assert.match(await p.innerText('#swapChoice'),/开工/);await a('close')
 p=target;await a('nav0');await a('end');await a('settle');await p.waitForSelector('[data-act=csv]')
 await p.goto(rota);await p.waitForSelector('.rotaCell.ready')
 const extra=await p.evaluate(()=>mine().avail.findIndex((available,i)=>!available&&state.plan[i]!==current))
 assert(extra>=0)
 await a('edit');await a('toggle'+extra);await a('commit');await closeComplete()
 assert.deepEqual(await p.evaluate(()=>state.plan),after)
 assert.match(await p.innerText('#planChange'),/原班表未变/)
 console.log('PASS 3 sessions, eligibility, withdraw, decline, voice with explicit confirmation, acceptance, scheduled clock lock, preserving 27 other shifts and history')
 assert.deepEqual(errors,[])
 console.log('PASS employee and admin separation, voice callbacks, mic denial, self-test, 90 layouts, 60 dialog widths, no JS errors')
 }catch(e){
  if(p)console.error((await p.locator('body').innerText()).slice(0,700))
  throw e
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
