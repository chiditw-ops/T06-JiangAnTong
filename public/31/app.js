const branches={"客服咨询":"重复答疑、工单错分","订单处理":"手工录单、错价、漏发","库存与备料":"库存不准、补货没依据","销售跟进":"漏跟进、商机难追踪","文档与知识":"制度难查、版本混乱","排班与交接":"班次冲突、漏交接","质检与异常":"漏检、返工、复检跟踪","对账与核销":"流水不符、收款难核对","其他流程":"现有类别不适用，先梳理流程"}
const samples=[
['江城焙坊','餐饮零售','库存与备料','标准表格','每天 50–200 条','表格导入','1 万以上至 3 万元'],
['青岚机电','生产制造','订单处理','纸单或图片','每天超过 200 条','系统接口','超过 3 万元'],
['澄光旅舍','生活服务','客服咨询','聊天或文档','每天不足 50 条','表格导入','1 万元以内']]
const questions=[
['报告上怎么称呼您的企业？',null,'可以用简称。名称仅用于报告标题，不会发送给 AI。'],
['主要经营哪类业务？',['餐饮零售','生产制造','生活服务','商贸物流','专业服务','其他行业']],
['最想先解决哪项工作？',Object.keys(branches),'说一句困扰后点「帮我匹配」，再点一下建议确认。也可以直接选下方场景。'],
['这项工作的资料目前存在哪里？',['标准表格','聊天或文档','纸单或图片','尚未留存']],
['每天大约处理多少条相关记录？',['每天不足 50 条','每天 50–200 条','每天超过 200 条']],
['试点希望如何接入现有业务？',['表格导入','系统接口'],'表格导入适合验证流程。接口方案假设现有系统有可用的只读接口。'],
['首轮试点的预算大约是多少？',['1 万元以内','1 万以上至 3 万元','超过 3 万元','还没确定'],'预算只用于判断试点范围，不会改变单价。']]
const labels=['企业','行业','瓶颈','资料','日量','接入','预算'],descriptions=[
['每天关店前，原料还剩多少总是对不上。','盘点核对','<path d="M4 14c-3-2-2-7 2-7 2-5 10-5 12 0 4 0 5 5 2 7v6H4zM9 9l-2 3m7-3-2 3"/>'],
['业务员照着照片抄订单，常漏掉零件规格。','订单录入','<path d="M3 7l9-5 9 5v10l-9 5-9-5zm0 0 9 5 9-5M12 12v10M8 4l9 5"/>'],
['前台天天重复回答入住和退房时间。','知识问答','<path d="M2 20h20M5 20V5h14v15M9 20v-5h6v5M9 8h1m4 0h1M9 11h1m4 0h1"/>']
]
const intents=[/客服|咨询|顾客问|客户问|投诉|政策|售后|工单|答疑|回复|退房|入住|问答|老是问|总有人问|重复回答|退换货/,/订单|单据|抄单|录单|跟单|发货|漏发|履约|抄写|错价|下单|接单|交期/,/库存|盘点|原材料|食材|补货|过期|临期|备料|缺货|账实不符|仓库|原料|进货|损耗/,/销售|客户跟进|销售信息|潜客|客资|回访|线索|商机|跟进|意向|客户管理|crm/i,/文档|知识库|文件|会议|纪要|制度|合同|归档|检索|版本|查资料/]
intents.push(/排班|考勤|班表|轮班|倒班|交接班|排课|值班|换班|班次/,/质检|品控|抽检|检验单|瑕疵|复检|返工|质量异常/,/对账|对帐|核销|银行流水|报销|收款|账款|应收|财务流水|结算/,/(?!)^/)
const spoken=[
 /(?:客人|客戶|客人们|顾客|客户|住客|买家|用户|游客|外宾|业主|家长).{0,9}(?:问|询|打听)|反复问|经常问|每天.{0,5}问|都在问|几点开门|答复|接待咨询|退换|退订|退改|在线接待|常见问题|FAQ\b/i,
 /(?:单子|銷貨單|销售单|采购单|订货单|出货单|送货单).{0,9}(?:填|录|输|抄|错|少|重复|丢|漏|转)|(?:填|录|输|抄|转|导入).{0,6}(?:单子|销售单|采购单|订货单|出货单|送货单)|漏单|错单|漏录|打单|催单|订货|出货|错发|少发|交付日期|订单号|訂單/,
 /断货|缺料|备货|备菜|存货|库房|仓管|庫存|盤點|入库|出库|账面.{0,4}实物|货架.{0,5}剩|余料|积压.{0,3}货|保质期|进销存|补料|采购数量/,
 /客户.{0,12}(?:忘.{0,4}联系|漏掉|漏了|没再联系|跟丢)|跟客|潜在客户|意向客户|联系记录|询盘|询价|咨询转化|回电提醒|客戶跟進|销售漏斗/,
 /找.{0,5}(?:条款|规定|资料|旧档|文献|手册|说明书)|(?:条款|规定|手册|说明书).{0,4}(?:难找|查不到|查找|找不到)|档案|文献|作业指导书|查条文|规章|在效文件|\bSOP\b/i,
 /排人|调班|替班|早晚班|早班|夜班|上岗时段|排值|工时表|请假|交班|换岗|班次|交接记录|排期冲突|排班表|排課|調班/,
 /品检|验货|不良品|不合格品|漏检|漏测|复测|抽查报告|抽样检验|质量问题|质量检查|成品检验|来料检验|检验记录|检测表|质控|整改台账|質檢/,
 /账单|帐单|差旅费|回款|付款记录|货款|应付账|应付帐|交易流水|核账|冲账|凭证|回单|票据|对公流水|销账|销帐|账目|對帳|核銷|(?:发票|微信|支付宝|银行).{0,8}(?:核对|对不上|确认到账|金额不符|差额|不一致)/,
 /(?!)^/
]
function risky(t){
 if(moneyClaim(t))return true
 const s=t.normalize('NFKC').replace(/[\s\p{Cf}·•_]/gu,'')
 if(/收益|回报|投资回收|营收|创收|利润|毛利|增长|翻倍|百分之|百分百|稳赚|回本|保底|保证|承诺|赚|盈利|增收|降本|提效|节省|[％%]|ROI|profit|revenue|guarantee|回報|保證|賺|利潤|獲利|營收|翻番|回收期|保本/i.test(s))return true
 const amount='[0-9一二三四五六七八九十百千万亿两零〇]+(?:[.点,，][0-9一二三四五六七八九]+)*[千万亿]?'
 const gain='(?:能省|可省|省下|省掉|節省|节约|节余|多收|创利|增益|净赚|净利|获利|减支|效率(?:提升|提高)|(?:营业额|销售额|收入|产值|成本|费用|效益).{0,6}(?:多|少|提升|提高|增|涨|降低|减少|降|减|省|翻|达到))'
 return new RegExp(gain+'[^。！？]{0,6}'+amount+'|(?:^|每[天月年周]|预计|预估|至少|最多|大概|大约|合计)省.{0,4}'+amount+'|'+amount+'(?:元|块|万|亿|成|倍)?(?:的)?(?:成本节约|净利|收入提升|销售额提升|人力节约)').test(s)
}
function matches(value){
 const parts=value.normalize('NFKC').replace(/[\s\p{Cf}]/gu,'').split(/[，,。；;！!？?]|而是|只想|只要|只需|但是|重点是|主要想|需要解决|优先处理|希望先|实际想做|想先做/).map(x=>x.replace(/(?:不是|不需要|不要|不想|无需|不用|不做|不考虑|不涉及|排除|暂不处理|先不管|暂时不管).*/,'')).filter(x=>x&&!/(?:没有问题|没问题|已解决|已处理|很顺利|无需改动|不用改|不用管|暂不需要)$/.test(x))
 const ids=intents.map((re,i)=>parts.some(s=>re.test(s)||spoken[i].test(s))?i:-1).filter(i=>i>=0)
 if(!ids.includes(3)&&/(?:客戶|客户|买家|意向者|线索).{0,16}(?:忘.{0,4}联系|跟丢|没再联系|漏了回电)/.test(parts.join('')))ids.push(3)
 return ids.length?ids:[intents.length-1]
}
const explain={
'标准表格':'Excel、CSV 或规范的系统导出','聊天或文档':'聊天记录、邮件、Word 等','纸单或图片':'需要文字识别与人工校对','尚未留存':'需要先从零收集样本',
'表格导入':'用脱敏文件完成独立试点','系统接口':'需要可用的只读接口与授权',
'餐饮零售':'餐厅、烘焙店、零售门店','生产制造':'工厂、零部件加工','生活服务':'酒店、维修、到家服务','商贸物流':'批发、仓储、配送','专业服务':'咨询、设计、技术服务','其他行业':'按通用业务小组估算'}
const icon=(path,size=22)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+path+'</svg>'
const arrow=icon('<path d="M4 12h16m-7-7 7 7-7 7"/>',19),back=icon('<path d="M19 12H4m6-6-6 6 6 6"/>',18),down=icon('<path d="M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5"/>',17)

const byId=id=>document.getElementById(id)
const intake=byId('main'),tools=byId('tools'),alertBox=byId('alert'),dialog=byId('remove')
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const money=n=>'¥'+n.toLocaleString('en-US'), days=x=>x.lo+'–'+x.hi+' 个工作日', range=x=>money(x.min)+' – '+money(x.max)
const date=x=>new Date(x).toLocaleString('zh-CN',{month:'numeric',day:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})
const btn=(act,label,cls='mini',key='')=>`<button type="button" class="${cls}" data-do="${act}" data-key="${esc(key)}">${label}</button>`
const goHome=()=>btn('home',back+' 首页'),goLibrary=()=>btn('library','我的报告')
const newBtn=()=>btn('new','新建诊断','primary mini')
const spinner='<span class="pending" aria-hidden="true"></span>'
let current=null,historyItems=[],screen='',loadId=0,selected=null,who={},inFlight=false,autoAI=true,analyzing='',aiError='',lastSample=0
const cssSource=fetch('/31/style.css').then(r=>r.ok?r.text():'').catch(()=>'')
function showError(err){
 alertBox.hidden=false
 alertBox.innerHTML=`<div class="row"><span>${esc(err.message||'暂时无法访问服务，请重试。')}</span>${btn('dismiss','知道了')}</div>`
 alertBox.scrollIntoView({block:'nearest'})
}
function clearError(){alertBox.hidden=true;alertBox.replaceChildren()}
function view(name,actions,html,scroll=false){
 screen=name;clearError();loadId++;tools.innerHTML=(name==='offline'?'':'<button id="open31Chat" data-do="chat" class="mini ask31btn">'+bubble31+' AI 问答</button>')+actions
 const pos=window.scrollY;intake.innerHTML=html
 if(!scroll){window.scrollTo(0,0);intake.focus({preventScroll:true})}
 else window.scrollTo(0,pos)
}
async function request(op,payload={},quiet=false){
 if(inFlight&&!quiet)return
 if(!quiet){inFlight=true;intake.setAttribute('aria-busy','true')}
 const id=loadId
 try{
   const data=await T06.api(op,payload)
   if(loadId===id)return data
 }catch(e){if(loadId===id)showError(e)}
 finally{if(!quiet){inFlight=false;intake.removeAttribute('aria-busy')}}
}
function keyOf(doc=current){return doc?.id?{id:doc.id,revision:doc.revision}:{}}
function recent(x,full){
 const title=esc(x.answers[0]),what=x.answered<7?'已答 '+x.answered+' / 7 问':esc(x.answers[2])
 return `<div class="historyRow"><div><div class="row"><strong>${title}</strong><span class="badge ${x.answered===7?'ok':''}">${x.answered===7?(x.ai?'含 AI 建议':'已成稿'):'草稿'}</span></div>
 <small>${what}　·　${date(x.updated)}</small>${full&&x.answered===7?'<small>首项启动清单　'+x.progress+'/4 已完成</small>':''}</div>
 <div class="row">${btn('open',x.answered===7?'查看报告':'继续访谈','mini',x.id)}${full?(btn('remove','删除','mini',x.id)):''}</div></div>`
}
const empty=()=>`<div class="empty"><b>还没有访谈记录</b><p>从一件反复手工处理的工作开始。答完一问就会存为草稿，下次可从这里接着填写。</p><small>${ownerHint()}</small></div>`
function ownerHint(){return who.user?'仅当前账户可访问自己的报告。':'当前为访客，记录只跟随此浏览器会话。长期保存请先登录，再开始访谈。'}
async function home(){
 current=null;aiError=''
 const cases=samples.map(([title,industry],i)=>`<button class="case" data-do="sample" data-key="${i}"><span class="row"><span class="ico">${icon(descriptions[i][2],24)}</span><span><strong>${title}</strong><small>${industry}</small></span></span><p>${descriptions[i][0]}</p><span class="action row">看${descriptions[i][1]}方案 ${arrow}</span></button>`).join('')
 view('home',goLibrary()+newBtn(),
 `<section class="hero"><figure><img src="/img/31.webp" alt="门店经营者正在核对经营报表"><figcaption>AI 生成示意图</figcaption></figure>
 <div><div class="label">企业 AI 诊断　 /　业务访谈</div><h1>哪项工作，<br><span>先交给 AI？</span></h1>
 <p>回答 7 个问题，比较 3 套智能体方案。按业务难点和预算选择试点，还可以导入脱敏样单，在本机复核排序。</p>
 <div class="row">${btn('new','开始诊断 '+arrow,'primary')}${btn('chat',bubble31+' 问 AI 顾问','ask31btn')}</div><small>约 2 分钟完成诊断 · 可下载报告</small></div></section>
 <div class="columns"><section><div class="row split"><h2>从同行的难题看方案</h2><small>3 份示例报告</small></div><div class="examples">${cases}</div></section>
 <aside class="timeline"><div class="row split"><h2>最近的诊断</h2>${btn('library','全部报告 '+arrow)}</div><div id="recent" role="status">正在查询…</div></aside></div>`)
 const res=await request('list',{},true)
 if(!res){if(byId('recent'))byId('recent').innerHTML=btn('home','重新加载');return}
 historyItems=res.items
 byId('recent').innerHTML=historyItems.length?historyItems.slice(0,3).map(x=>recent(x,false)).join(''):empty()
}
async function library(){
 view('library',goHome()+newBtn(),`<section class="library"><div class="row split"><h1>我的报告</h1></div><p>${ownerHint()}</p><div class="row filterbar"><input aria-label="搜索报告" type="search" id="find" placeholder="企业简称、行业或业务环节"><div class="row">${['全部','已完成','草稿'].map((v,i)=>btn('filter',v,'mini',i)).join('')}</div></div><div id="results" aria-live="polite">正在查询…</div></section>`)
 const res=await request('list')
 if(!res){if(byId('results'))byId('results').innerHTML=btn('library','重新加载');return}
 historyItems=res.items
 byId('find').oninput=()=>filter()
 filter(0)
}
let filterType=0
function filter(type=filterType){
 filterType=type;const word=byId('find').value.trim().toLowerCase()
 document.querySelectorAll('[data-do=filter]').forEach(el=>el.setAttribute('aria-pressed',Number(el.dataset.key)===type))
 const filtered=historyItems.filter(x=>(!type||(x.answered===7)===(type===1))&&x.answers.join(' ').toLowerCase().includes(word))
 byId('results').innerHTML=filtered.length?filtered.map(x=>recent(x,true)).join(''):historyItems.length?'<div class="empty">未找到对应记录。请换一个关键词或筛选条件。</div>':empty()
}
async function openDoc(id,example=false){
 const doc=await request(example?'sample':'get',example?{index:id}:{id})
 if(!doc)return
 current=doc;aiError='';if(example)lastSample=id
 current.answers.length===7?showReport():ask(current.answers.length)
}
function newDoc(){current={answers:[],rates:[1000,1500],checked:[],issue:''};autoAI=true;aiError='';ask(0)}
function ask(n){
 const a=current.answers,[question,opts,hint]=questions[n]
 const help=hint||[null,'选最接近的行业，我们据此确定试点规模。',null,'这决定了是否需要识别图片、统一字段或先建立样本。','按平日处理量估算数据核验难度。'][n]
 const field=n===2?`<form class="utterance" id="match"><input id="issue" aria-label="描述业务困扰" maxlength="100" autocomplete="off" placeholder="例如，原料库存总对不上" value="${esc(current.issue)}"><button>帮我匹配</button></form><div id="matching" role="status"></div>`:''
 const choices=opts?`<div class="answer">${opts.map((s,i)=>`<button data-do="choice" data-key="${n},${i}" aria-pressed="${a[n]===s}"><span>${s}${explain[s]||branches[s]?'<small>'+(explain[s]||branches[s])+'</small>':''}</span>${arrow}</button>`).join('')}</div>`:
 `<form class="enter" id="nameForm"><input id="biz" aria-label="企业简称" maxlength="30" autocomplete="off" value="${esc(a[0])}" placeholder="例如　江城焙坊"><button class="primary">下一步 ${arrow}</button></form>${btn('skip','使用「我的企业」')}`
 const editing=a.length===7
 const aside=labels.map((label,j)=>`<button data-do="ask" data-key="${j}" class="crumb" ${j===n?'aria-current="step"':''} ${j>a.length?'disabled':''}><small>${label}</small><span>${esc(a[j]||(j===n?'回答中':'待填写'))}</span>${j<a.length?arrow:''}</button>`).join('')
 view('ask',goHome()+goLibrary(),`<div class="intake"><section class="panel chat"><div class="row split"><div class="label">经营访谈</div><b>第 ${n+1} / 7 问</b></div>
 <div class="progress">${labels.map((_,j)=>`<i class="${j<=n?'done':''}"></i>`).join('')}</div>
 ${n?'<small>上一项　'+esc(a[n-1])+'</small>':''}<h1>${n===3?'关于「'+esc(a[2])+'」，':''}${question}</h1><p>${help}</p>
 ${field}${n===6&&!editing?`<label class="aitoggle"><input type="checkbox" id="autoAI" ${autoAI?'checked':''}><span><b>请 AI 补充具体执行建议</b><small>选择预算后，仅将行业、业务类别、资料形式、分档工作量和接入方式发送模型。不会发送企业名、原话或金额。</small></span></label><br>`:''}
 ${choices}<div class="subbar">${n?btn('ask',back+' 上一问','mini',n-1):'<small>'+ownerHint()+'</small>'}
 ${editing?btn('report','返回报告'):n===6?'<small>选好后生成报告</small>':''}</div>
 <small id="saving" role="status">${editing?'调整业务信息会重置启动清单与 AI 诊断。':n?'已保存至我的报告。':'访谈内容会保存至服务器。请勿录入个人或敏感资料。'}</small></section>
 <aside><h2>访谈记录</h2>${aside}<small>点击已答内容可修改。${current.id?'可在「我的报告」中删除这份记录。':''}</small></aside></div>`)
 if(n===0)byId('nameForm').onsubmit=e=>{e.preventDefault();reply(0,byId('biz').value.trim()||'我的企业')}
 if(n===2){byId('match').onsubmit=matchIssue;byId('issue').oninput=()=>byId('matching').replaceChildren()}
 if(byId('autoAI'))byId('autoAI').onchange=e=>autoAI=e.target.checked
}
function matchIssue(e){
 e.preventDefault()
 const v=byId('issue').value.trim(),box=byId('matching')
 if(!v||risky(v)){box.textContent=!v?'写一句业务困扰，或选择下方的环节。':'请只描述业务困难，去掉预期收益或承诺。';return}
 const ids=matches(v)
 box.innerHTML=(ids[0]===intents.length-1?'请先确认是否适合梳理通用流程。':ids.length>1?'涉及多个环节，先选最紧急的。':'建议先看这个方向，点击确认。')+ids.map(i=>btn('choice',Object.keys(branches)[i]+arrow,'mini primary','2,'+i)).join('')
}
async function reply(n,v){
 if(inFlight)return
 const issue=n===2?byId('issue').value.trim():current.issue
 if((n===0&&risky(v))||risky(issue)){if(n===2)byId('matching').textContent='请去掉预期收益或承诺。';else showError(new Error('请只填写企业简称，不写业绩目标。'));return}
 const started=current.answers.length<7
 const a=[...current.answers];a[n]=v
 byId('saving').textContent='正在保存…'
 const doc=await request('save',{...keyOf(),answers:a,rates:current.rates,issue})
 if(!doc){if(byId('saving'))byId('saving').textContent='本次更改未保存，请检查后再试。';return}
 current=doc;aiError=''
 if(a.length===7){showReport();if(started&&autoAI)analyze(true)}
 else ask(n+1)
}


function moneyClaim(input){
 const text=String(input).normalize('NFKC').replace(/[\s\p{Cf}\p{P}_]/gu,'')
 return /[¥￥$€£%]|净增|淨增|增利|净利|淨利|净入|净得|毛利|创利|增益|扭亏|翻两番|翻一番|保本|獲利|挣[到得取钱錢\d一二三四五六七八九十百千万亿两]|掙[到得取钱錢\d一二三四五六七八九十百千萬億兩]|(?:多收|多入|进账|入账|創收|效率|创效|减支|多卖|业绩|省钱|营业额|销售额|收入|产值|成本|费用|效益|销量|到账|现金流|创汇|利率).{0,8}[\d一二三四五六七八九十百千万亿两零〇壹贰叁肆伍陆柒捌玖拾佰仟萬億]+(?:元|块|万|萬|亿|千|百|成|倍|个百分点)|[\d一二三四五六七八九十百千万亿两零〇壹贰叁肆伍陆柒捌玖拾佰仟萬億]+(?:元|块钱|萬元|美金|人民币|美元|个百分点)|earn(?:ing|s)?\d|save\d|savings|returnoninvestment/i.test(text)
}
function canExport(){
 const d=current
 const text=[d.answers[0],d.issue,...(d.ai?[d.ai.focus,d.ai.risk,d.ai.question,...d.ai.steps]:[])]
 if(text.some(v=>risky(v||''))){showError(new Error('内容含待核对的经营承诺，请修改访谈并重新分析后导出。'));return false}
 return ratesReady()
}
function compare31(e,proof,interactive){
 const rows=e.plans.map((p,i)=>{
  const limit=e.cap||Math.max(...e.plans.map(t=>t.max))
  const scale=Math.max(limit,...e.plans.map(t=>t.max))
  return '<div class="compareLine"><div><b>'+esc(p.title)+'</b> · '+esc(p.owner)+'<small>'+
   (p.tags.length?'访谈提及 '+p.tags.map(esc).join('、'):'未直接提及')+
   (proof?' · 样单 '+p.hits+' 条':'')+'</small></div><div><b>'+range(p)+'</b>'+
   '<div aria-hidden="true" class="bar31"><i style="width:'+p.max/scale*100+'%"></i><b style="width:'+p.min/scale*100+'%"></b>'+
   (e.cap?'<em style="left:'+limit/scale*100+'%"></em>':'')+'</div></div><div><span class="badge '+(p.budgetBand===2?'ok':p.budgetBand===-1?'':'over31')+'">'+esc(p.budgetLabel)+'</span><small>'+days(p)+'</small></div></div>'
 }).join('')
 const hits=proof?proof.hits.reduce((a,b)=>a+b,0):0
 return '<section class="compare31" id="compare31"><div class="row split"><h2>试点对照</h2><small>'+
  (e.cap?'预算上限 '+money(e.cap)+' · 竖线标出上限':'未设预算上限')+' · 深浅色表示费用下限和上限</small></div>'+
  '<p>优先考虑访谈或样单提及的问题。同等相关时，依次比较预算是否足够、样单匹配数、访谈关键词数，最后按流程顺序排列。</p>'+
  rows+'<div class="row split proofTools"><div><b>'+(proof?'已确认 '+proof.total+' 条样单':'用脱敏样单复核排序')+'</b>'+
  '<small>'+(proof?'单一匹配 '+hits+' 条，未归类 '+(proof.total-hits)+' 条。仅作为问题线索，需人工复核。':'尚未纳入样单，当前依据访谈和预算排序。')+'</small></div>'+
  (interactive?'<div class="row interactive">'+btn('proof',proof?'更换样单':'导入脱敏样单','mini primary')+(proof?btn('unproof','移除摘要'):'')+'</div>':'')+
  '</div><div id="proofPanel" class="interactive" hidden></div></section>'
}
function template31(){
 const list=current.estimate.plans.slice().sort((x,y)=>x.slot-y.slot)
 const rows=list.map((p,i)=>'A0'+(i+1)+','+p.signals[0]+'待核实')
 const csv='\ufeff编号,异常描述\r\n'+rows.join('\r\n')+'\r\n'
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),link=document.createElement('a')
 link.download='虚构样单模板-'+current.answers[2]+'.csv'
 link.href=url;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
// One case per physical line. Never upload source bytes, row IDs, names or filenames.
function readRows31(text,csv,plans){
 const lines=text.normalize('NFKC').replace(/^\uFEFF/,'').split(/\r\n?|\n/)
 let header=true,rows=[],bins=[[],[],[]],other=[]
 for(let index=0;index<lines.length;index++){
  let item=lines[index].trim()
  if(!item)continue
  if(item.length>500||/[\x00-\x08\x0B-\x1F\uFFFD]/.test(item))throw Error('第 '+(index+1)+' 行过长或含无效字符，请导出 UTF-8 纯文本。')
  if(header&&/^(?:(?:编号|单号|id|序号)[,\t])?(?:异常描述|问题|描述|说明|问题描述|事件|业务描述|异常|备注)$/i.test(item.replace(/["\s]/g,''))){header=false;continue}
  header=false
  if(/@|https?:\/\/|[0-9]{7}|身份证|银行卡|手机号|联系方式|联系地址|姓名|护照号|微信号|sk-[a-z0-9-]{8}/i.test(item.replace(/[\s-]/g,''))||risky(item))throw Error('第 '+(index+1)+' 行可能含隐私或经营承诺，请本地脱敏、去除承诺后重试。')
  if(csv){
   const found=item.match(/^(?:(?:"[^",]*"|[^",]*),)?(?:"((?:[^"]|"")*)"|([^",]*))$/)
   if(!found)throw Error('第 '+(index+1)+' 行格式有误。CSV 只保留编号和异常描述，描述中有逗号时请用双引号包住。')
   item=(found[1]??found[2]).trim()
  }
  if(!item)throw Error('第 '+(index+1)+' 行缺少异常描述。')
  rows.push(index+1)
  if(rows.length>500)throw Error('每次最多分析 500 条，请分批处理。')
  const words=item.split(/[，。！？；,;!?]|而是|只需要|只需|重点是|但是|只想|先解决|主要想/).filter(s=>!/(?:没问题|没有问题|正常|不需要|无需|已解决|已处理|没难度|不用|不想|不考虑|不涉及|很顺利|不做|不是|排除|已完成|不必|暂不)/.test(s))
  const match=plans.filter(p=>p.signals.some(t=>words.some(s=>s.includes(t))))
  if(match.length===1)bins[match[0].slot].push(index+1)
  else other.push(index+1)
 }
 if(!rows.length)throw Error('没有找到样单。每行写一条异常描述。')
 return {total:rows.length,bins,other}
}
function openProof31(remove=false){
 if(!ratesReady()||inFlight||analyzing===current.id)return
 const box=byId('proofPanel'),doc=current,plans=doc.estimate.plans
 box.hidden=false
 box.innerHTML='<div class="row split"><h3>'+(remove?'移除已确认的样单摘要？':'在本机分析样单')+'</h3>'+btn('closeproof','取消')+'</div>'+
  (remove?'<p>将恢复为只按访谈和预算排序。</p>':
  '<p>只选择已获授权、已脱敏的 UTF-8 文件。TXT 每行一条异常，CSV 使用「编号,异常描述」。最多 500 条，文件不超过 256 KB。原文和文件名均留在本机。</p>'+
  '<div class="row">'+btn('template','下载虚构样单模板')+'<input id="proofFile" type="file" accept=".csv,.txt" aria-label="选择脱敏样单"></div>'+
  '<small>仅统计匹配一项方案的记录。多项匹配或未命中都不归类。请对照本机行号核实后再确认。</small>')+
  '<div id="proofPreview" role="status"></div><small>仅在确认后保存业务类别和计数。替换摘要会重排方案、清空原 AI 建议和启动进度。'+(doc.sample?'此示例将存为个人副本。':'')+'</small>'+
  '<button id="confirmProof" type="button" class="primary mini" '+(remove?'':'disabled')+'>'+(remove?'确认移除':'确认摘要并重排')+'</button>'
 const confirm=byId('confirmProof'),preview=byId('proofPreview'),file=byId('proofFile')
 box.scrollIntoView({block:'nearest'})
 let proof=null,nonce=0
 if(file){
  file.focus({preventScroll:true})
  file.onchange=async()=>{
   proof=null;confirm.disabled=true;preview.replaceChildren()
   const input=file.files[0],token=++nonce
   if(!input)return
   try{
    if(input.size>262144||!/\.(csv|txt)$/i.test(input.name))throw Error('请选择 256 KB 以内的 CSV 或 TXT 文件。')
    const text=await input.text()
    if(token!==nonce||!file.isConnected||doc!==current)return
    const result=readRows31(text,/\.csv$/i.test(input.name),plans)
    const line=(title,ids)=>'<div><b>'+esc(title)+' '+ids.length+' 条</b><small>'+(ids.length?'行号 '+ids.join('、'):'无匹配')+'</small></div>'
    preview.innerHTML='<b>本机预览 · 共 '+result.total+' 条，尚未保存</b><div class="proofCounts">'+plans.map(p=>line(p.title,result.bins[p.slot])).join('')+line('未归类',result.other)+'</div>'
    if(result.total===result.other.length){preview.insertAdjacentHTML('beforeend','请检查业务环节或补充异常描述后重新导入。');return}
    proof={topic:doc.answers[2],total:result.total,hits:result.bins.map(x=>x.length)}
    confirm.disabled=false
   }catch(e){preview.textContent=e.message||'读取失败，请重新选择文件。'}
  }
 }
 confirm.onclick=async()=>{
  if(inFlight||!ratesReady()||(!remove&&!proof))return
  if(current!==doc){openProof31(remove);return}
  confirm.disabled=true;if(file)file.disabled=true
  const next=await request('save',{...keyOf(doc),answers:doc.answers,rates:doc.rates,issue:doc.issue,proof,confirmProof:true})
  if(!next){confirm.disabled=false;if(file)file.disabled=false;return}
  current=next;aiError=''
  showReport()
  document.querySelector('.summary').scrollIntoView({block:'start'})
 }
}
function report(interactive){
 const {answers:a,rates,estimate:e,issue,ai,checked,sample}=current
 const [name,sector,goal,src,volume,conn,budget]=a
 const p=e.plans[0], busy=interactive&&analyzing===current.id&&!sample
 const source=sample?'示例报告':ai?'含 AI 试点建议':'基础诊断'
 const quote=interactive?`<form id="quote" class="row interactive">
 <label>最低日费率（元）<input aria-label="最低日费率" id="rate1" type="number" inputmode="numeric" min="1" max="100000" step="1" value="${rates[0]}" required></label>
 <label>最高日费率（元）<input aria-label="最高日费率" id="rate2" type="number" inputmode="numeric" min="1" max="100000" step="1" value="${rates[1]}" required></label>
 <button class="primary">应用费率</button>${btn('default','恢复默认')}<span role="status" id="feedback"></span></form>`:''
 const plans=e.plans.map((x,i)=>`<section class="plan"><div class="row split"><h3><span>0${i+1}</span>${x.title}智能体</h3><div class="result">${days(x)}　${range(x)}</div></div>
 <dl><dt>工作内容</dt><dd>${x.how}</dd>
 <dt>输出示例</dt><dd>${x.output}</dd>${ai?`<dt class="stepAI">AI 建议</dt><dd class="stepAI">${esc(ai.steps[i])}</dd>`:''}
 <dt>验收方法</dt><dd><b>${x.owner}</b>　${x.check}</dd>
 <dt>试点指标</dt><dd>${esc(x.metric)} ÷ 对应人工标注总数。保留错误样单编号，复核后记录实测值。</dd></dl>
 <small>基础 ${x.base} ＋ 资料 ${e.ds} ＋ 接入 ${e.api} ＋ 批量核验 ${e.load} ＋ 联调 0–2 ＝ ${x.lo}–${x.hi} 人日</small></section>`).join('')
 const suggestion=ai?`<div id="additional"><b>先从这里开始</b><p>${esc(ai.focus)}</p><b>需防范的情况</b><p>${esc(ai.risk)}</p><b>追问负责岗位</b><p>${esc(ai.question)}</p><small>每个方案附有具体建议。AI 生成内容，请结合实情复核。</small></div>`:interactive?'<p>生成三项工作细节、风险处理办法和一个关键追问。</p>':''
 const process=interactive?`<div class="interactive"><small>生成试点建议时仅发送行业、业务类别、资料形式、分档工作量和接入方式。不会发送企业名、原话或金额。</small>
 ${aiError?'<div role="alert" class="aiError">'+esc(aiError)+'</div>':''}
 <button class="primary" data-do="analyze" ${busy?'disabled':''}>${busy?spinner+' 正在分析…':sample?'保存副本并分析':ai?'重新生成 AI 建议':'生成 AI 试点建议'}</button> ${btn('chat',bubble31+' 追问这份报告','ask31btn')}</div>`:''
 const tasks=e.checklist.map((t,i)=>interactive&&!sample?`<label class="task"><input type="checkbox" data-task="${i}" ${checked.includes(i)?'checked':''}><span>${esc(t)}</span></label>`:
 `<div class="task"><b>${checked.includes(i)?'✓':i+1+'.'}</b><span>${esc(t)}</span></div>`).join('')
 return `<article class="report"><section class="reporttop"><div class="row split">
 <span class="label">知径　 /　企业 AI 转型诊断报告　·　${source}</span>
 ${interactive?btn('modify','修改回答','mini interactive'):''}</div><h1>${esc(name)} · ${goal}</h1>
 <p><b>现状　</b>${issue?'「'+esc(issue)+'」 ':''}${sector}，${volume}，资料${src==='尚未留存'?'尚未留存':'以'+src+'为主'}。计划通过${conn}试点，预算${budget}。</p>
 ${current.redacted?'<small>旧资料中不适合展示的内容已隐藏。请重新核对访谈并生成建议。</small>':''}
 ${interactive&&sample?'<small>这是一份示例。编辑、调整费率或生成试点建议后，会保存到我的报告。</small>':''}</section>
 <section class="summary"><div class="label">优先试点</div><div class="metrics">
 <div><strong>${p.title}智能体</strong><small>验收人 · ${p.owner}</small></div><div><strong>${days(p)}</strong><small>首项工期</small></div>
 <div><strong>${range(p)}</strong><small>首项费用 · 人民币</small></div></div>
 <p><b>为什么先做它　</b>${e.reason}${src==='尚未留存'?'先收集样本，收集期不计入工期。':''}${e.fit}</p></section>
 ${compare31(e,current.proof,interactive)}
 <div class="repbody"><div class="primaryCol"><div class="row split section"><h2>三个智能体建议</h2><small>各项可独立试点，费用无需相加</small></div>
 ${plans}<section class="pricing"><h3>怎么估算工期和费用？</h3>
 <p>按一个数据源、一人全职计算。基础工作为流程梳理 1 天、配置开发 2–4 天与验收 1 天。按资料「${src}」增加 ${e.ds} 天，「${conn}」增加 ${e.api} 天，「${volume}」增加 ${e.load} 天，另留联调 0–2 天。</p>
 ${quote}<p><b>首项费用</b>　${p.lo} 天 × ${money(rates[0])} ＝ ${money(p.min)}　至　${p.hi} 天 × ${money(rates[1])} ＝ ${money(p.max)}</p>
 <small>日费率为规划假设，可按实际供应商费率调整。未含税费、模型调用、硬件、运维和第三方许可。工期不含审批或样本等待时间。多项合并需另核共享成本。估算不构成收益承诺。</small></section></div>
 <aside class="secondary">${interactive||ai?`<section class="ai" aria-live="polite"><div class="label">AI 试点顾问</div>${suggestion}${process}</section>`:''}
 <section class="checklist"><div class="row split"><h3>首项启动清单</h3><b id="taskCount">${checked.length} / 4</b></div>${tasks}
 ${interactive?(sample?btn('copy','保存副本，开始执行','mini interactive'):'<p class="interactive small" id="taskState" role="status">勾选后自动保存至这份报告。</p>'):''}</section>
 <section class="clarify"><h3>再和${p.owner}确认</h3><ol>${e.questions.map(q=>'<li>'+esc(q)+'</li>').join('')}</ol></section></aside></div>
 ${interactive?'<div class="subbar interactive">'+btn('library','返回报告库')+btn('download',down+' 下载完整报告','primary')+'</div>':''}</article>`
}
function showReport(stay=false){
 const actions=goHome()+goLibrary()+btn('print','打印 / PDF')+btn('download',down+' 下载报告','mini primary')
 view('report',actions,report(true),stay)
 byId('quote').onsubmit=e=>{e.preventDefault();price([byId('rate1').valueAsNumber,byId('rate2').valueAsNumber])}
 for(let el of document.querySelectorAll('[data-task]'))el.onchange=saveTasks
 if(analyzing===current.id){
  for(let el of document.querySelectorAll('input,[data-do=modify],[data-do=default],[data-do=proof],[data-do=unproof],#quote button'))el.disabled=true
 }
}
async function saveTasks(){
 const items=[...document.querySelectorAll('[data-task]')]
 const checked=items.filter(x=>x.checked).map(x=>Number(x.dataset.task))
 items.forEach(x=>x.disabled=true)
 const record=current
 byId('taskState').textContent='正在保存…'
 const doc=await request('tasks',{...keyOf(),checked})
 if(current!==record||screen!=='report')return
 if(doc)current=doc
 items.forEach(x=>{x.checked=current.checked.includes(Number(x.dataset.task));x.disabled=false})
 byId('taskCount').textContent=current.checked.length+' / 4'
 byId('taskState').textContent=doc?'进度已保存。':'保存失败，已还原。'
}
async function copyReport(){
 const doc=await request('save',{answers:current.answers,rates:current.rates,issue:current.issue})
 if(!doc)return false
 current=doc;return true
}
async function price(rates){
 if(inFlight||analyzing===current.id)return
 const slot=byId('feedback')
 if(rates.some(v=>!Number.isInteger(v)||v<1||v>100000)||rates[0]>rates[1]){slot.textContent='请填写 1 到 100,000 的整数，最低费率不能高于最高费率。';return}
 slot.textContent='正在更新…'
 const doc=await request('save',{...keyOf(),answers:current.answers,issue:current.issue,rates})
 if(doc){current=doc;showReport();return}
 slot.textContent='费率未更新。'
}
function ratesReady(){
 if(screen!=='report')return true
 if([1,2].every((n,i)=>byId('rate'+n)?.valueAsNumber===current.rates[i]))return true
 const slot=byId('feedback')
 slot.textContent='费率已改动，请先点「应用费率」更新报告，或恢复默认。'
 slot.scrollIntoView({block:'center'})
 return false
}
async function analyze(auto=false){
 if(inFlight||analyzing===current.id||!ratesReady())return
 if(current.sample&&!await copyReport())return
 const record=current
 aiError='';analyzing=record.id;showReport(!auto)
 try{
  const result=await T06.api('analyze',keyOf(record))
  if(current?.id===record.id&&screen==='report')current=result
 }catch(e){
  if(current?.id===record.id&&screen==='report')aiError=e.message||'AI 暂时不可用。基础诊断已保留，请稍后重试。'
 }finally{
  if(analyzing===record.id)analyzing=''
  if(current?.id===record.id&&screen==='report')showReport(true)
 }
}
async function download(){
 if(!canExport())return
 const doc=current
 const css=await cssSource
 if(current!==doc)return
 if(!css){showError(new Error('报告样式暂不可用。请刷新重试，或使用打印 / PDF。'));return}
 const portable=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(current.answers[0])} · 企业 AI 转型诊断报告</title><style>${css}</style></head><body><main class="export">${report(false)}</main></body></html>`
 const url=URL.createObjectURL(new Blob([portable],{type:'text/html;charset=utf-8'})),link=document.createElement('a')
 link.download=current.answers[0].replace(/[<>:"/\\|?*]/g,'_')+'-转型诊断.html'
 link.href=url;link.click();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
function remove(id){
 selected=historyItems.find(x=>x.id===id)
 if(!selected)return
 byId('confirmText').textContent='将同时删除「'+selected.answers[0]+'」的访谈、诊断报告、相关问答和执行进度，无法恢复。已下载的文件不受影响。'
 dialog.showModal()
}
byId('really').onclick=async()=>{
 if(!selected||inFlight)return
 dialog.close()
 if(await request('delete',keyOf(selected))){chat31Sessions.delete(selected.id);library()}
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-do]')
 if(!b)return
 const {do:act,key}=b.dataset
 if(act==='dismiss'){clearError();return}
 if(act==='cancel'){dialog.close();return}
 if(inFlight)return
 switch(act){
 case 'chat':open31ChatBox();break
 case 'home':home();break
 case 'library':library();break
 case 'filter':filter(+key);break
 case 'new':newDoc();break
 case 'sample':openDoc(+key,true);break
 case 'open':openDoc(key);break
 case 'ask':ask(+key);break
 case 'modify':if(ratesReady()&&(!current.sample||await copyReport()))ask(2);break
 case 'copy':if(ratesReady()&&await copyReport())showReport();break
 case 'skip':reply(0,'我的企业');break
 case 'choice':{const [n,i]=key.split(',').map(Number);reply(n,questions[n][1][i]);break}
 case 'report':showReport();break
 case 'download':download();break
 case 'print':if(canExport())window.print();break
 case 'proof':openProof31();break
 case 'unproof':openProof31(true);break
 case 'closeproof':byId('proofPanel').replaceChildren();byId('proofPanel').hidden=true;break
 case 'template':template31();break
 case 'remove':remove(key);break
 case 'analyze':analyze();break
 case 'default':price([1000,1500]);break
 case 'reload':location.reload();break
 }
})
async function boot(){
 try{who=await T06.ready;await home();if(screen==='home')await route31()}catch(e){
  view('offline','',`<div class="empty"><h2>未能打开报告库</h2><p>请从江岸通服务入口打开，并检查连接。</p>${btn('reload','重新连接')}</div>`)
 }
}

const bubble31=icon('<path d="M21 11.5a9 8.5 0 0 1-9 8.5 10 10 0 0 1-4-.8L3 21l1.6-4.5A8.1 8.1 0 0 1 3 11.5a9 8.5 0 0 1 18 0zM8 10h8m-8 4h5"/>',18)
const chat31Sessions=new Map(),chatBox31=byId('chat31'),input31=byId('chat31Input'),log31=byId('chat31Log')
let active31=null
function context31(){
 const doc=['ask','report'].includes(screen)?current:null
 const payload=doc?.sample?{sample:lastSample}:keyOf(doc)
 const key=doc?.sample?'sample'+lastSample:doc?.id||'general'
 const topic=doc?.answers[2]||doc?.answers[1]||''
 const stage=document.querySelector('.crumb[aria-current="step"]')?.dataset.key
 if(stage!==undefined)payload.stage=Number(stage)
 const subject=stage!==undefined?labels[Number(stage)]:''
 const scope=screen==='report'?(doc.sample?'案例':'报告')+' · '+topic:
  subject?'访谈 · '+(topic?topic+' / ':'')+subject:'企业经营咨询'
 return {payload,key,scope,subject,report:screen==='report',topic}
}
function open31ChatBox(prefill=''){
 const info=context31()
 if(!chat31Sessions.has(info.key))chat31Sessions.set(info.key,{draft:'',messages:[],thread:'',turn:0})
 active31=chat31Sessions.get(info.key)
 if(prefill&&!active31.busy)active31.draft=prefill
 if(!chatBox31.open)chatBox31.showModal()
 render31Chat()
 input31.focus({preventScroll:true})
}
function render31Chat(){
 const c=active31,info=context31()
 if(!c||!chatBox31.open)return
 byId('chat31Scope').textContent=info.scope
 const intro=info.report?'可以问我这份报告里该先做哪个方案、由谁负责，或怎样验收。':
  info.subject?'正在填写「'+info.subject+'」。不确定怎么选？说说日常做法，我可以帮你理清。':
  '想试试 AI，但不知道从哪开始？说说每天要重复做的事，我会帮你拆出第一步。'
 const prompts=info.report?['首项怎么验收？','三个方案有何区别？','怎样核对费用？']:
  info.subject?[`访谈中的“${info.subject}”怎么填？`,'要准备哪些资料？']:['库存总对不上怎么办？','客户重复咨询怎么处理？']
 const welcome=`<div class="guide31">${esc(intro)}<div class="row">${prompts.map(v=>`<button type="button" class="mini" data-question="${esc(v)}">${esc(v)}</button>`).join('')}</div></div>`
 const own=q=>`<div class="user31">${esc(q)}</div>`
 log31.innerHTML=(c.messages.length?'':welcome)+c.messages.map(pair=>own(pair.q)+`<div class="ai-answer">${esc(pair.a)}</div>`).join('')+
   (c.busy==='send'?own(c.draft)+`<div role="status" class="row">${spinner} AI 正在分析…</div>`:'')
 const msg=byId('chat31Error')
 msg.textContent=c.error||'';msg.hidden=!c.error
 input31.value=c.busy==='send'?'':c.draft
 input31.readOnly=!!c.busy
 byId('chat31Count').textContent=input31.value.length+' / 400'
 byId('chat31Send').disabled=byId('chat31Clear').disabled=!!c.busy
 byId('chat31Send').textContent=c.busy==='send'?'回答中…':'发送'
 log31.scrollTop=log31.scrollHeight
}
byId('chat31Close').onclick=()=>chatBox31.close()
chatBox31.addEventListener('close',()=>{
 log31.replaceChildren();input31.value='';active31=null
})
input31.oninput=()=>{
 active31.draft=input31.value
 byId('chat31Count').textContent=input31.value.length+' / 400'
 byId('chat31Error').hidden=true
}
log31.onclick=e=>{
 const prompt=e.target.closest('button[data-question]')
 if(!prompt||active31.busy)return
 input31.value=prompt.dataset.question;input31.oninput();input31.focus()
}
input31.onkeydown=e=>{
 if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){
  e.preventDefault()
  if(!active31.busy)byId('chat31Form').requestSubmit()
 }
}
byId('chat31Form').onsubmit=async e=>{
 e.preventDefault()
 const c=active31,q=input31.value.trim(),info=context31()
 if(!c||c.busy)return
 if(!q){c.error='请输入业务问题再发送。';render31Chat();return}
 if(risky(q)&&/[\d一二三四五六七八九十百千万亿两零〇]/.test(q)){c.error='请移除收益数字，再询问流程或验收方法。';render31Chat();return}
 c.draft=q;c.error='';c.busy='send';render31Chat()
 try{
  const r=await T06.api('chat',{...info.payload,question:q,...(c.thread?{thread:c.thread,turn:c.turn}:{})})
  if(!r?.answer||!r.thread||!r.turn)throw new Error('AI 没有返回完整回答，请重试。')
  c.thread=r.thread;c.turn=r.turn;c.messages.push({q,a:r.answer});c.draft=''
  c.messages=c.messages.slice(-12)
 }catch(err){
  c.error=err.message||'AI 暂时无法连接，问题已保留，请重试。'
 }finally{
  c.busy=''
  if(active31===c)render31Chat()
 }
}
byId('chat31Clear').onclick=async()=>{
 const c=active31
 if(!c||c.busy)return
 c.busy='clear';c.error='';render31Chat()
 try{
  if(c.thread)await T06.api('chat-clear',{thread:c.thread})
  Object.assign(c,{draft:'',thread:'',turn:0,messages:[]})
 }catch(err){c.error=err.message||'清空失败，请稍后重试。'}
 finally{c.busy='';if(active31===c)render31Chat()}
}
async function route31(){
 const code=location.hash
 if(!code)return
 const doc=code.match(/^#report\/([0-9a-f]{32})$/)
 if(!doc&&code!=='#ask'&&code!=='#library')return
 history.replaceState(null,'',location.pathname+location.search)
 if(doc)return openDoc(doc[1])
 if(code==='#library')return library()
 let q=''
 try{
  const value=sessionStorage.getItem('jat.search.31')
  sessionStorage.removeItem('jat.search.31')
  const parsed=JSON.parse(value),age=Date.now()-parsed?.time
  if(typeof parsed?.q==='string'&&typeof parsed.time==='number'&&0<=age&&age<=90000)q=parsed.q.slice(0,400)
 }catch{}
 open31ChatBox(q)
}
boot()

