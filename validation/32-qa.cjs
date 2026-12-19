const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path')
const cases=[
'我明天下午一点就到，能提前办入住吗？',
'离店那天最迟几点要把房间交出来？',
'早上七点半去吃早餐，应该去哪里？',
'我有两个大箱子，退了房能先放在你们这儿吗？',
'房间里连无线网的密码在哪找？',
'我爸出行用轮椅，去客房能坐电梯吗？',
'附近有什么适合拍老建筑的地方？',
'坐几号线地铁来？在哪一站下？',
'这座红砖房子当初是做什么用的，谁出钱修建的？',
'酒店是在哪一年翻新后对外开放的？',
'Can we pick up our room keys at three in the afternoon?',
'Do you serve breakfast until 11 am?',
'Could you have someone bring us a couple more towels?',
'Is there a place where I can get my shirts washed?',
'Can I leave my bags with you until this evening after I check out?',
'Could you suggest a short walk to see the old streets of Hankou?',
'Which subway station should I use and what line is it on?',
'What should I tell the taxi driver at the airport?',
'When was this building put up and who built it?',
'What makes the architecture of Banov House special?'
];

const thirty=[["下了飞机，怎么到酒店？", "ride"], ["我明天几点退房？", "checkout"], ["早餐厅在几楼？", "breakfast"], ["想提前两小时入住，可以吗？", "early"], ["住客能上网吗？", "wifi"], ["行李可以放一下吗？", "bags"], ["附近哪里好逛？", "walk"], ["巴公房子是谁建的？", "history"], ["怎么联系前台？", "desk"], ["有停车位吗？", "parking"], ["请问地铁怎么走？", "metro"], ["我住轮椅，能走无障碍通道吗？", "lift"], ["房子是什么建筑风格？", "architecture"], ["酒店什么时候开业的？", "restore"], ["想加两条毛巾", "room"], ["Where can I find the Wi-Fi password?", "wifi"], ["Can we bring our dog?", "pet"], ["What time do you serve breakfast?", "breakfast"], ["Could I check out late today?", "late"], ["Where can I leave my suitcase after checkout?", "bags"], ["How old is Banov House?", "history"], ["What is your address?", "addr"], ["How do I get there by subway?", "metro"], ["Can you issue a receipt?", "invoice"], ["What time can I check in?", "checkin"], ["Does the building have a lift?", "lift"], ["Where should we go for a walk?", "walk"], ["Tell me about the restoration.", "restore"], ["Can I get fresh towels?", "room"], ["Is there a laundry service?", "laundry"]]
const expect=[
 ['early',/下午 2 点/,/空房/],['checkout',/12 点/],['breakfast',/一楼/,/7:00/,/10:00/],
 ['bags',/当日/,/寄存/],['wifi',/房卡套/,/密码/],['lift',/无障碍电梯/,/轮椅/,/客房楼层/,/确认/],
 ['walk',/黎黄陂路/,/旧址/],['metro',/1 号线/,/6 号线/,/大智路/],['history',/公寓/,/巴诺夫/],['restore',/2024 年 12 月/],
 ['checkin',/2 pm/],['breakfast',/10 am/],['room',/towels/,/reception/],
 ['laundry',/shirts/,/reception/,/washing/,/cost/],['bags',/same day only/,/after you check out/],['walk',/Lihuangpi/,/street/i],
 ['metro',/Line 1 or 6/,/Dazhi Road/],['ride',/driver/,/洞庭街73号/],['history',/1901/,/1910/,/Banov/],['architecture',/triangular/,/red brick/]
];
const more=[
 ['Where is the hotel restroom?','other'],['请问健身房怎么走？','other'],['How do I get to the washroom?','other'],
 ['洗衣服去哪儿办？','laundry'],['能把这件脏衬衣交前台洗一下吗？','laundry'],['这儿有自助洗烘机吗？','laundry'],
 ['外套能干洗吗？','laundry'],['酒店的洗衣房怎么走？','laundry'],['想熨一下这件西装','laundry'],['我的裤子能拿去洗么','laundry'],
 ['Where can I get my jeans washed?','laundry'],['Would you press a shirt for me?','laundry'],['Is there a laundromat nearby?','laundry'],['Could I get a laundry bag?','laundry'],['Do you provide a washer and dryer?','laundry'],['Can you clean this blouse?','laundry'],['Can you dry-clean this coat?','laundry'],
 ['长辈行动不便能不能上楼？','lift'],['推着轮椅怎么到客房？','lift'],['有无台阶的入口吗？','lift'],['能不能不爬楼梯？','lift'],['坐轮椅怎么去前台？','lift'],
 ['Is there a passenger elevator?','lift'],['Are there any steps to the rooms?','lift'],['Do you have a step-free route?','lift'],['I use a walker. How do I get to my room?','lift'],['Can I take a wheel chair up to the guest floor?','lift'],
 ['Could you give me a lift to the airport?','ride'],['Can I wash my hands here?','other'],['What time does the pool open?','other'],['Can I wash my face here?','other'],['请问洗手间怎么走？','other'],['我的证件号是 0000-0000-00','private'],['Passport number ZX8Q3P12','private'],['contact example@invalid.test for laundry','private'],['护照号码 000000000 和衬衫送洗','private']
];
const questions=[
 ['第一组',thirty],['第二组',cases.map((q,i)=>[q,...expect[i]])],['口语和边界',more]
];

const base=process.env.HOTEL_TEST_ORIGIN||'http://127.0.0.1:19232',url=base+'/32/';
if(!base.startsWith('http://127.0.0.1:'))throw Error('Use a private loopback test server and an empty test database')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_EXE,headless:true}),errors=[]
 const out=process.env.T06_TEST_SHOTS
 try{
 const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true}), staff=await b.newPage({viewport:{width:1400,height:950}}),third=await b.newPage();
 for(let pg of [p,staff,third]){
 pg.setDefaultTimeout(7500);pg.on('pageerror',err=>errors.push(err.message));pg.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,110))});
 await pg.goto(url);await pg.waitForSelector('.answer')
 }
 const fits=async pg=>assert(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 await third.goto(url+'?manage=1');await third.waitForSelector('.answer')
 assert.equal(await third.locator('#desk').count(),0);assert(!await third.locator('#staff').isVisible())
 assert.equal(await third.evaluate(async()=>{try{await T06.api('queue');return 200}catch(e){return e.status}}),403)
 for(let w of [320,390,480,768,815,980,1300]){
 await p.setViewportSize({width:w,height:844});await fits(p)
 await p.click('#lang');await fits(p);await p.click('#lang')
 if(out&&[390,1300].includes(w)){await p.evaluate(()=>{T06.setTheme('light');scrollTo(0,0)});await p.screenshot({path:path.join(out,'32-'+w+'.jpg'),quality:86})}
 await p.evaluate(()=>T06.setTheme('dark'));await fits(p)
 if(out&&[320].includes(w)){await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:path.join(out,'32-dark.jpg'),quality:86})}
 }
 await p.setViewportSize({width:390,height:844});await p.evaluate(()=>T06.setTheme('light'))
 await p.locator('.toggle').click()
 let allPass=0;
 for(const [group,list] of questions){
  let ok=0
  for(let [q,want,...refs] of list){
   await p.fill('#question',q);await p.click('#send')
   const result=await p.locator('.answer').first().evaluate(el=>[el.dataset.key,el.querySelector('p').textContent,el.querySelector('a')?.href||''])
   if(result[0]===want&&refs.every(r=>r.test(result[1]))&&(!['restore','history','architecture'].includes(want)||result[2].includes('www.wuhan.gov.cn'))){ok++;allPass++}
   else errors.push([q,want,...result])
  }
  console.log(group,ok,list.length)
 }
 assert.equal(allPass,86,JSON.stringify(errors))
 const phrasing=[
  ['一早抵达能不能进房？','early',/空房/],['早上九点到店能领房卡吗？','early',/空房/],
  ['出差的发票需要找谁办理？','invoice',/离店前/],['到店时能否停车？','parking',/收费/],
  ['哪里适合看江景？','river',/汉口江滩/],['可以带宠物入住吗？','pet',/确认/],
  ['刷房卡之前在哪里找无线密码？','wifi',/房卡套/],['坐六号线去酒店在哪站下？','metro',/大智路/],
  ['巴公改造后哪年重新对外开放？','restore',/2024/],['俄国茶商盖的楼建成于哪年？','history',/1910/],
  ['May I keep the room until 3 pm?','late',/availability/],
  ['Getting online in my room is tricky. Any tips?','wifi',/key card sleeve/],
  ['Which stop should we use on line six?','metro',/Dazhi/],
  ['Our room key is here. Are there stairs to the floor?','lift',/lift/],
  ['Is it possible to come by cab from the railway station?','ride',/73/],
  ['I want to see the riverfront. Where should I start?','river',/Hankou River Beach/],
  ['Are there any restrictions on pets at check-in?','pet',/check with reception/],
  ['Would you keep our luggage while we explore?','bags',/same day only/],
  ['What should I do about parking fees?','parking',/rates/],
  ['When did Banov House reopen after renovation?','restore',/December 2024/]
 ]
 for(const [q,k,expect] of phrasing){
  await p.fill('#question',q);await p.click('#send')
  const row=p.locator('.answer').first()
  assert.equal(await row.getAttribute('data-key'),k,q)
  assert.match(await row.innerText(),expect,q)
 }
 console.log('Additional guide paraphrases passed',phrasing.length)
 await p.locator('.toggle').click()
 let received=[];
 await p.route('**/api/32/ask',async r=>{
  const req=r.request().postDataJSON();received.push(req)
  if(req.q==='没有依据的问题')return r.fulfill({json:{topics:[],articles:{},verified:false,answer:'',desk:true,reason:'unknown'}})
  if(req.q==='Offline test')return r.abort()
  await r.fulfill({json:{topics:['laundry'],articles:{},next:'bags',desk:false,verified:true,answer:req.lang==='zh'?'请在交件前向前台确认费用。':'Drop your shirt off at reception. Check the cost first.'}})
 })
 await p.evaluate(()=>{window.speechSynthesis.speak=u=>{window.readerLang=u.lang;window.readText=u.text;u.onend()}})
 await p.fill('#question','Is there a way to get help with my shirts?');await p.click('#send');await p.waitForSelector('#aiReply')
 assert.equal(received[0].lang,'en');assert((await p.innerText('#status')).includes('AI answer'))
 assert((await p.innerText('#aiReply')).includes('Check the cost first'))
 await p.click('#listen');assert((await p.evaluate(()=>window.readText)).includes('Check the cost first'))
 await p.click('#sourceTitle');await p.waitForSelector('[data-key=laundry]')
 await p.fill('#question','那费用呢？');await p.click('#send');await p.waitForSelector('#aiReply')
 assert.equal(received[1].previous,'laundry');assert(received[1].context.includes('laundry'));assert.equal(received[1].lang,'zh')
 await p.click('#listen');assert((await p.evaluate(()=>window.readText)).includes('交件前向前台确认费用'))
 await p.evaluate(()=>T06.setTheme('dark'));await fits(p)
 await p.fill('#question','没有依据的问题');await p.click('#send');await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('未能确认'))
 assert(!await p.locator('#aiReply').isVisible())
 await p.fill('#question','Offline test');await p.click('#send');await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('unavailable'))
 assert(!await p.locator('#aiReply').isVisible())
 for(const [q,age] of [['Example@invalid.test',2],['Should not send',92000],['Can you help with laundry?',1]]){
  await p.evaluate(([q,age])=>sessionStorage.setItem('jat.search.32',JSON.stringify({q,time:Date.now()-age})),[q,age])
  await p.goto(url+'#ask');await p.reload();await p.waitForFunction(()=>!location.hash&&!sessionStorage.getItem('jat.search.32'))
  if(q.includes('Example'))await p.waitForSelector('[data-key=private]')
 }
 await p.waitForSelector('#aiReply');assert.equal(received.length,5);assert.equal(received[4].lang,'en')
 assert.equal(await p.evaluate(()=>sessionStorage.getItem('jat.search.32')),null)
 await p.route('**/api/32/ask',async r=>{
  const lang=r.request().postDataJSON().lang
  if(lang==='en')return r.fulfill({json:{topics:['history'],articles:{},verified:true,answer:'The building was completed in 1910.'}})
  return r.fulfill({json:{topics:['parking'],articles:{},verified:false,answer:'保证有停车位。',desk:true,reason:'unsupported'}})
 })
 await p.fill('#question','When was it built?');await p.click('#send')
 await p.waitForSelector('#citationStrip .source');assert.match(await p.locator('#citationStrip .source').first().getAttribute('href'),/www.wuhan.gov.cn/)
 await p.fill('#question','停车费怎么算？');await p.click('#send')
 await p.waitForSelector('#status[data-mode="manual"]')
 assert(!await p.locator('#aiReply').isVisible())
 assert.match(await p.locator('#status').innerText(),/手册原文/);assert.match(await p.locator('#answers').innerText(),/车位有限/)
 assert(!(await p.locator('#results').innerText()).includes('保证'))
 assert(!await p.locator('#citationStrip').isVisible())
 await p.locator('.toggle').click()
 await p.fill('#question','我想开票，也想问停车收费。');await p.click('#send')
 await p.waitForSelector('#deskTopic');await fits(p)
 await p.click('#quickDesk')
 assert.equal((await p.evaluate(async()=>(await T06.api('mine')).tickets)).length,0)
 await p.selectOption('#deskTopic','invoice');await p.click('#quickDesk');await p.waitForSelector('.ticket b')
 const one=(await p.evaluate(async()=>(await T06.api('mine')).tickets))[0]
 assert.equal(one.topic,'invoice')
 await p.evaluate(async id=>{await T06.api("cancel",{id});await T06.api("clear",{id})},one.id)
 await p.click('#refresh');await p.locator('.ticket b').waitFor({state:'detached'})
 await p.fill('#question','Can I get my shirt washed?');await p.click('#send')
 await p.locator('.toggle').click()
 console.log("Source links, guide fallback and explicit multi-topic handoff verified.")
 console.log('Bilingual AI UI, context, voice, source review, unsupported / offline handling and private home handoff passed.')
 await p.unroute('**/api/32/ask')
 await p.click('#quickDesk');await p.waitForSelector('.ticket b')
 assert(!(await third.evaluate(async()=>(await T06.api('mine')).tickets)).length)
 const admin=await staff.evaluate(async pwd=>{return (await T06.request('auth','login',{user:'admin',password:pwd})).admin},process.env.T06_ADMIN_PASSWORD)
 assert(admin);await staff.reload();await staff.waitForSelector('.answer')
 assert.equal(await staff.locator('#desk').count(),0)
 await staff.click('#staff');await staff.waitForSelector('.reply textarea');const reply='Please bring your shirt to reception.'
 assert.equal(await staff.locator('#guest').count(),0)
 assert.equal(await staff.locator('.reply textarea').first().getAttribute('lang'),'en-US')
 await staff.setViewportSize({width:320,height:780});await fits(staff)
 if(out)await staff.screenshot({path:path.join(out,'32-desk.jpg'),quality:87})
 const speak=async(pg,field,text,language)=>{
  await pg.evaluate(t=>{window.mockSentence=t;window.SpeechRecognition=class {start(){window.language=this.lang;this.onresult({results:[[{transcript:window.mockSentence}]]})}abort(){}}},text)
  await pg.waitForFunction(s=>!!document.querySelector(s)?.dataset.dictationId,field)
  const target=pg.locator(field).first(),id=await target.getAttribute('data-dictation-id'),previous=await target.inputValue()
  await pg.locator('[data-dictate="'+id+'"]').click()
  await pg.locator('jat-dictation [data-action=start]').click()
  assert.equal(await target.inputValue(),previous)
  assert.equal(await pg.evaluate(()=>window.language),language)
  await pg.locator('jat-dictation [data-action=fill]').click()
  assert.equal(await target.inputValue(),text)
 }
 await speak(staff,'.reply textarea',reply,'en-US')
 await staff.locator('.reply button[type=submit]').first().click();await p.getByText(reply,{exact:true}).waitFor()
 console.log('Handoff from independent sessions, privacy, staff response verified')
 await staff.click('#workBook');await fits(staff);await staff.reload();await staff.waitForSelector('#entry')
 await staff.setViewportSize({width:1366,height:920});await staff.selectOption('#entry','breakfast')
 await staff.fill('#descZh','');await speak(staff,'#descZh','早餐每天 07:00–10:00，地点一楼餐厅。','zh-CN')
 await staff.fill('#descEn','');await speak(staff,'#descEn','Breakfast at 07:00–10:00.','en-US')
 if(out)await staff.screenshot({path:path.join(out,'32-book.jpg'),quality:87})
 await staff.click('#publish');await staff.getByText('已发布，住客下次检索或刷新即可读取。',{exact:true}).waitFor()
 await p.locator('.toggle').click()
 await p.fill('#question','Where can I have breakfast?');await p.click('#send')
 await p.getByText('Breakfast at 07:00–10:00.',{exact:true}).waitFor()
 await p.locator('.toggle').click()
 staff.on('dialog',d=>d.accept());await staff.click('#removeEntry');await staff.getByText('已恢复为示例须知。',{exact:true}).waitFor()
 await staff.click('#newEntry');await staff.fill('#titleZh','热水');await staff.fill('#titleEn','Hot water');await staff.fill('#descZh','请至大堂。');await staff.fill('#descEn','Please ask in the lobby.');await staff.click('#publish');await staff.getByText('已发布，住客下次检索或刷新即可读取。',{exact:true}).waitFor()
 await staff.click('#removeEntry');await staff.getByText('主题已删除。',{exact:true}).waitFor()
 console.log('Published zh/en guide, hot refresh, reset, addition and deletion verified')
 await p.evaluate(()=>{window.speechSynthesis.speak=u=>{window.readerLang=u.lang;u.onend()}})
 await speak(p,'#question','When does breakfast start?','en-US')
 await p.click('#send');await p.click('#listen');assert.deepEqual(await p.evaluate(()=>[window.language,window.readerLang]),['en-US','en-US'])
 await p.click('#lang');await speak(p,'#question','早餐几点开始？','zh-CN');await p.click('#listen');assert.deepEqual(await p.evaluate(()=>[window.language,window.readerLang]),['zh-CN','zh-CN'])
 console.log('Voice interface simulated callbacks passed en-US/zh-CN. No microphone or speaker operated.')
 assert.deepEqual(errors,[])
 } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

