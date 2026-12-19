const samples=[
['花艺','春日花房','雏菊小束 18 元，向日葵 25 元，混色花束 45 元','黎黄陂路 06 号摊，周末 10:00–17:00','#b54522'],
['咖啡','岸边咖啡','冰美式 15 元，燕麦拿铁 22 元，桂花冷萃 24 元','黎黄陂路 12 号摊，周五至周日 11:00–19:00','#754431'],
['手作','小满陶社','山茶杯 68 元，小碟 32 元，陶土花插 48 元','黎黄陂路 08 号摊，周六 13:00–18:00','#275c53'],
['烘焙','半月面包','盐卷 8 元，可颂 12 元，蔓越莓贝果 13.5 元','黎黄陂路 17 号摊，周末 09:00–15:00','#93415a'],
['文创','江城来信','长江明信片 5 元，街景贴纸 9 元，城市手账 36 元','黎黄陂路 21 号摊，周日 12:00–20:00','#344e88']]
const palette=['#235743','#72432b','#205d61','#963e32','#294773'],reject=/全网最|全市最|全国最|世界最|最便宜|最好|最强|最优|第一名|全国第一|全市第一|顶级|绝对|包治|保证治|包好|疗效|包瘦|治病|神药|百分百|100%|无敌|独家秘方|世界级|极品|零风险|销量第一|全网第一|根治|治愈|特效|最佳|最正宗|抗癌|药到病除|武汉第一|功效|全球首创|最棒|首屈一指/;
function cn(s){
 if(/^\d+(?:\.\d+)?$/.test(s))return Number(s)
 let a=0,b=null
 for(const c of s.replaceAll('两','二').replaceAll('〇','零')){
  let d='零一二三四五六七八九'.indexOf(c)
  if(d>=0){if(b!==null&&b!==0)return NaN;b=d}
  else{let m={十:10,百:100,千:1000}[c];if(!m||(a&&a<=m))return NaN;a+=(b??1)*m;b=null}
 }
 return a+(b??0)
}
// 展示、导出和扫码进入时共用同一套输入检查。
function riskyClaim(s){
 const compact=s.normalize('NFKC').replace(/[\s\p{P}\p{Cf}\p{M}\p{S}]/gu,'')
  .replace(/[僅敵別擺脫遠離頭終結壓緩網國獨無輕萬]/g,c=>'仅敌别摆脱远离头终结压缓网国独无轻万'['僅敵別擺脫遠離頭終結壓緩網國獨無輕萬'.indexOf(c)])
 return compact.match(/(?:一[口杯次颗粒袋瓶盒]|喝[完了]|吃[完了]|立即|马上|轻松|彻底|永久|快速|从此|就能|帮你|让你|告别|摆脱|远离|消除|终结|改善|缓解|解决).{0,6}(?:失眠|睡眠问题|便秘|脱发|疼痛|头痛|头疼|痘痘|色斑|高血压|糖尿病|疲劳)|永葆(?:青春|年轻|活力)|青春永驻|返老还童|逆转衰老|长生不老|永不衰老|包治百病|百病全消|(?:全(?:宇宙|世界|天下|城|市|网|省|国|球|区)|全球|全国|世界|宇宙).{0,5}(?:仅此一家|独一份|独家|唯一|无对手|无可匹敌|无与伦比|无人能[敌比及]|无人可[及比]|无出其右)|无人能[敌比及]|举世无双|天下无双|天下无敌|冠绝全球|独步全球|onlyoneintheworld|curesall/i)?.[0]
}
function exaggerated(s){
 if(riskyClaim(s))return true
 const normalized=s.normalize('NFKC').replace(/[證網國價強鮮優減輕療藥癒絕銷獨見級養帶漢華萬贏軍額無效]/g,c=>'证网国价强鲜优减轻疗药愈绝销独见级养带汉华万赢军额无效'['證網國價強鮮優減輕療藥癒絕銷獨見級養帶漢華萬贏軍額無效'.indexOf(c)])
 const compact=normalized.replace(/[\s\p{P}\p{Cf}\p{M}\p{S}]/gu,'')
 const claims=/保证|保准|包你|包您|承诺|百分之百|百分之[一壹]百|百分百|永远有效|持久有效|立竿见影|药到病除|见效|有效果|必见奇效|保你满意|包满意|无效退款|买贵必赔|假一赔|不反弹|无副作用|安全无害|零副作用|绝无副作用|永久有效/
 const health=/减肥|瘦身|瘦腰|瘦腿|减脂|燃脂|溶脂|减重|变瘦|排毒|降三高|抗衰|抗癌|抗肿瘤|祛斑|治病|治疗|治好|治愈|治百病|治感冒|治失眠|有奇效|消炎|降血[糖压脂]|包治|根治|药效|预防疾病|提升免疫|增强免疫|(?:瘦|减掉?|轻|掉秤|增高|长高|变白|增重|暴瘦|净瘦|狂瘦)(?:了|掉|足足|超过|至少)?[数几百千万两零一二三四五六七八九十半\d]+(?:多|个|公)?(?:斤|公斤|码|厘米|度|kg|cm)|(?:一[口喝吃]|喝完|喝了|吃完|吃了|喝就|越喝越|越吃越|立刻|马上|快速|速|必|就|能|会|可|天|周|月)瘦/i
 const ranking=/最[好佳强优牛便宜贵低高鲜正香美棒值火绝受辣快甜纯省划大顶安全畅热有具耐]|第[一壹1](?!单|次|天|杯|口|号|路|街|巷|站|层|楼|排|区|场)|全[网国球市城省]首|全国唯一|宇宙无敌|全网唯一|独一无二|(?:全[城国球网市省]|[销产]量|人气|口碑|排名|卖得|销量榜).{0,5}(?:首位|冠军|榜首|首选|唯一|领先|之王|无双)|遥遥领先|永不[变坏]|纯天然无添加|[0零]添加|(?:no|top)1(?!\d)|numberone|guaranteed|worldsbest|bestintheworld/i
 return reject.test(normalized)||reject.test(compact)||/1\s*0\s*0\s*%/.test(normalized)||/无效.{0,5}退[款钱费]/.test(compact)||claims.test(compact)||health.test(compact)||ranking.test(compact)
}
function claimWarning(fields){
 const i=fields.findIndex(exaggerated)
 if(i<0)return ''
 const word=riskyClaim(fields[i])||fields[i].match(reject)?.[0]
 return ['店名','商品','出摊信息'][i]+(word?'中的「'+word+'」':'中')+'可能有夸大宣传。请删除排名、效果承诺或绝对化用语，仅填写可核实的事实。'
}
function parse(v){
 if(!Array.isArray(v)||v.length!==4||!Number.isInteger(v[3])||!samples[v[3]]||v.slice(0,3).some((x,i)=>typeof x!=='string'||!x.trim()||x.length>[48,320,140][i]))throw Error('请填好店名、商品和出摊信息，注意长度。')
 let [name,goods,where,k]=v.map(x=>typeof x==='string'?x.trim().normalize('NFKC').replace(/[。!]+$/,''):x)
 where=where.replace(/,\s*/g,'，')
 name=name.replace(/^(?:(?:我们?|咱们?)(?:家)?的?)?(?:(?:小?摊(?:位|子|儿)?|小店|店铺|店|铺子|小铺)?(?:叫做?|名叫|名是|名为|取名)|(?:店|摊)名(?:是|叫|为|:)?|这里是|开了(?:一家|个)(?:名叫|叫)?)\s*[: ]*/,'').trim().replace(/^[「“"]|[」”"]$/g,'')
 if(!name||!where||/[<>\u202a-\u202e\u2066-\u2069]/.test(name+goods+where))throw Error('请填写完整信息并去掉特殊符号。')
 const warning=claimWarning([name,goods,where])
 if(warning)throw Error(warning)
 if(!/[\p{L}\d]/u.test(name)||/^(暂无|没有|不清楚|待定|不知道|无)$/.test(name))throw Error('请说出小店的名称。')
 const digit='[零〇一二两三四五六七八九十百千\\d]+'
 const hours=new RegExp(digit+'(?::\\d{1,2}|点|时)|'+digit+'(?:-|—|–|至|到)'+digit+'(?:点|时|$)|全天|通宵|早上|上午|下午|傍晚|晚上|中午|早市|夜市|清晨')
 if(!hours.test(where))throw Error('请补充具体的出摊时间，例如周六 10:00–17:00。')
 if([...where.matchAll(/(\d+):(\d+)/g)].some(([,h,m])=>+h>24||+m>59||+h===24&&+m>0))throw Error('请检查出摊时间，使用 00:00 至 24:00。')
 if(!/(路|馆|铺|街|摊|市场|号|巷|场|园|店|门|区|桥|站|口|坊|厅|弄|楼|弄|道|江滩|校园|地铁|商圈|校内|边|里|市集|广场|城|中心|码头|港|湾|大厦|广埠屯|广场|公园)/.test(where)&&!/[a-z]{3,}/i.test(where))throw Error('请补充出摊地点，例如黎黄陂路 06 号摊。')
 goods=goods.replace(/^(?:(?:我们?|咱们?)(?:家)?|本摊|小店|店里)?(?:主要售卖|主打|专卖|提供|卖的有|卖了|主要是|这边卖|贩卖|还卖|卖的是|卖)[:\s]*/,'')
  .replace(/(\d+|[零一二两三四五六七八九十百千]+)(?:块|元)([一二两三四五六七八九\d])(?:毛|角)?(?=钱?(?:$|[\s,、;。]|一[杯件份瓶斤盒只张袋个串碗包支]|和|还有))/g,(_,r,d)=>cn(r)+'.'+cn(d)+'元')
  .replace(/(\d+|[零一二两三四五六七八九十百千]+)点([零一二两三四五六七八九\d]{1,2})(?=元|块)/g,(_,r,d)=>cn(r)+'.'+[...d].map(c=>cn(c)).join(''))
  .replace(/([元块]钱?(?:一[杯件份瓶斤盒只张袋个串碗包支条套对罐枚束枝盘块])?)\s*(?:还有|以及|再来|另有|另外|跟|和|、|及)/g,'$1,')
  .replace(/(?:^|[,、;。])\s*(?:另外还有|还有|另有|还卖|再来|以及|另外|也卖|再卖)\s*/g,',')
  .replace(/(?:每|一)[瓶串碗包条套对罐枚枝盘块](?=[零一二两三四五六七八九十百千\d ])/g,'')
  .replace(/([元块]钱?)\s*(?:一|\/)[瓶串碗包条套对罐枚枝盘块]/g,'$1')
 const items=goods.replace(/^(?:我们?|本店)?(?:主要卖|主要有|卖的是|卖|主卖|主营|出售|有|售卖|在卖)[:\s]*/,'').replace(/([元块]钱?(?:一[杯份件束个张盒只袋本支朵斤])?)\s*(?:还有|和|以及|及|、)/g,'$1,').split(/[,、;\n。]+/).filter(x=>x.trim()).map(x=>{
  let m=x.trim().match(/^(.+?)\s*(?:(?:每|一)[杯份件束个张盒只袋本支朵斤]|售价|价格是|卖|为|是)?\s*[:¥]?\s*(\d+(?:\.\d+)?|[零一二两三四五六七八九十百千]+)\s*(?:元|块钱?|人民币)?(?:\s*(?:一|\/)[杯份件束个张盒只袋本支朵斤])?$/)
  const bad=()=>{throw Error('请为每件商品标一个正数价格，用逗号分开。小数请写成 12.5 元。')}
  if(!m||/[\d一二两三四五六七八九十百千]\s*(?:至|到|~|～|—|–|\/|起|起价|或)\s*$/.test(m[1]))bad()
  let n=m[1].trim().replace(/^一[杯份件束个张盒只袋本支朵斤](?=.{2,})/,''),p=cn(m[2])
  if(!n||n.length>36||!(p>0&&p<=999999)||/\.\d{3}/.test(m[2])||/[.。¥￥+−—-]$|^\d+$|[\d零一二两三四五六七八九十百千]\s*(元|块|角|点)|^(?:商品|仅|价格|一杯|一份|一件|一瓶|一个|一碗|每件|售价|一斤|一袋|¥)$/.test(n))bad()
  return [n,p]
 })
 if(items.some(([n])=>exaggerated(n)))throw Error('商品中可能有夸大宣传，请仅填写品名及价格。')
 if(!items.length||new Set(items.map(i=>i[0].toLowerCase().replace(/\s/g,''))).size!==items.length)throw Error('请至少填写一件商品，同名商品请标明规格。')
 return {name,items,where,k}
}
// 分开解析钱数、品名、数量。任何未能解释的商品或数量都不能悄悄忽略。
function answer(shop,q,basket){
 const {items,where,name}=shop,menu=a=>a.map(([n,p])=>n+' '+p+' 元').join('，')
 const unknown='摊主没有提供这项信息，请直接向摊主确认。'
 const clarify='有商品或数量未能确认，请按菜单上的完整品名和数量询价。已标价的商品有'+menu(items)+'。其他细节请向摊主核实。'
 const money=n=>n/100+' 元',cents=p=>Math.round(p*100)
 q=q.normalize('NFKC').replace(/[\s\p{Cf}]/gu,'').replace(/[?。!]+$/,'').toLowerCase()
 if(/过敏|配送|外卖|快递|发货|加糖|包邮|打折|折扣|优惠|库存|有货|卖完|材料|成分|保质|退款|预订|预定|预约|支付|付款方式|电话|微信|团购|产地|正品|还卖吗|今天开|明天开|送货|送到|送上门|颜色|保鲜|营业吗|现在|质量|做法|配料|定制|便宜点|预留|预购|好喝|好吃|还剩几|现货|预售|能送|可以送|打包|能寄|邮寄|现做|味道|口味|几折|半价|能便宜|能优惠|要不要|不要|有奶|有咖啡因|有糖|是否含|去冰|少冰|加冰|少糖|多糖|去糖|不加|还能买到/.test(q))return unknown
 const when=/几点钟|哪天|哪条路|什么时候来|哪摆|何时|何地|几点|时间|哪里|哪儿|地址|位置|出摊|营业|在哪|几号摊|开门|收摊|怎么走|摊位|周几|星期|周[一二三四五六日天末]|关门|多久|开到|什么时候|在哪边|找你|摆摊|怎么去|怎么找|几号位|坐标|卖到|开摊/
 const hasTime=when.test(q),time=hasTime?' 出摊信息为'+where+'。':''
 if(/店名|叫什么|什么店/.test(q))return name+time
 if(/机洗|承重|年代|哪年|年份|几成新|材质|[零一二两三四五六七八九十\d]折/.test(q))return unknown
 if(hasTime){
  if(!/多少|怎么卖|单价|合计|总价|预算|几块钱/.test(q))return '摊主填写的出摊信息为'+where+'。'
  q=q.split(/[,;?。!]/).filter(s=>!when.test(s)||/多少|怎么卖|单价|合计|总价|预算|几块钱/.test(s)).join(',').replace(/(?:还有|另外|以及|顺便问下|和)?(?:请问)?(?:几点|在哪里|在哪儿|在哪)(?:钟|开门|关门|出摊|收摊|摆摊|营业|呢|呀|啊)*/g,'')
 }
 if(/[-−负]\d|[-−负][零一二两三四五六七八九十百千]/.test(q))return unknown
 // “两块蛋糕”是数量，“二十块够买两杯吗”才是预算。
 const amount=/(?:\d+(?:\.\d+)?|[零一二两三四五六七八九十百千]+(?:点[零一二三四五六七八九]+)?)(元|块钱?)(?:([零一二三四五六七八九\d])(?:角|毛)(?:([零一二三四五六七八九\d])分)?|([零一二三四五六七八九\d])(?![零一二三四五六七八九\d个杯件朵份束本盒只袋张支斤瓶串碗包条套对罐枚枝盘块]))?/g
 let limit=null
 q=q.replace(amount,(raw,currency,mao,fen,short,pos,src)=>{
  if(currency==='块'&&!mao&&!short&&!/^(?:[，,。?!]|$|钱|预算|够|能|可|买|想|有|还|以|找|要|来|总|能否|正好)/.test(src.slice(pos+raw.length))&&!/预算|只有|带了|手里有|我有/.test(src.slice(0,pos)))return raw
  if(limit!==null){limit=NaN;return ''}
  const [r,dec='']=raw.split(currency)[0].replace('点','.').split('.')
  limit=dec.length>2||dec&&(mao||short)?NaN:cn(r)*100+(dec?Number([...dec].map(c=>cn(c)).join('').padEnd(2,'0')):cn(mao||short||'零')*10+cn(fen||'零'))
  return ''
 })
 if(limit!==null&&(!Number.isSafeInteger(limit)||limit<0))return unknown
 q=q.replace(/每款|每样|所有商品各?|所有款各?|全部各|每件都/g,'每种').replace(/各自|分别都要/g,'各').replace(/[x×*](\d+)(?![\d个杯件份瓶])/g,'$1件').replace(/(\d+)(?=和|以及|加|、|,|总计|合计|一共|多少钱|$)/g,'$1件')
 if(/[\d一二两三四五六七八九十][.点][\d一二两三四五六七八九十]|半[杯个份斤瓶]/.test(q))return unknown
 const unit='(\\d+|[零〇一二两三四五六七八九十百千]+)[个杯件朵份束本盒只袋张支斤瓶串碗包条套对罐枚枝盘块款壶缸片打]'
 const names=new Map(),aliases=new Map(),hits=[]
 for(const item of items){
  const n=item[0].toLowerCase().replace(/\s/g,'');names.set(n,[item])
  for(let l=2;l<n.length;l++)for(let i=0;i+l<=n.length;i++){
   const key=n.slice(i,i+l)
   if(!aliases.has(key))aliases.set(key,[])
   if(!aliases.get(key).includes(item))aliases.get(key).push(item)
  }
 }
 let expr=''
 if(q.includes('@'))return clarify
 for(let i=0;i<q.length;){
  let found=false
  for(let l=Math.min(36,q.length-i);l>0;l--){
   const alias=q.slice(i,i+l),opts=names.get(alias)||aliases.get(alias)
   if(!opts)continue
   if(opts.length>1)return '与「'+alias+'」相符的商品有'+menu(opts)+'。请写完整商品名确认，我再帮你算。'
   hits.push({item:opts[0],alias,fuzzy:!names.has(alias)})
   expr+='@';i+=l;found=true;break
  }
  if(!found)expr+=q[i++]
 }
 const all=expr.includes('每种')&&!hits.length
 const common=new RegExp('(?:每种|各)(?:都|来|要|买|点|给我|拿|给|算|选|取)*'+unit,'g')
 let each=null
 expr=expr.replace(common,(_,n)=>{each=each===null?cn(n):NaN;return ''})
 if(each!==null&&!(each>=1&&each<=9999))return unknown
 const extra='(?:再来|来|买|要|点|拿|选|给我|加上|加|以及|然后|跟|还有|和|与|及|[,+、;])'
 const qtyRE=new RegExp(unit,'g')
 // Remove spoken buying verbs only after matching product names.
 expr=expr.replace(/(?:够不够|够不|够|能不能|可以|能|想|要|打算)?(?:喝|吃|购买|买下|买到|点上)(?=[零〇一二两三四五六七八九十百千\d@])/g,'')
 const rest=expr.replace(qtyRE,'').replace(/什么|选择/g,'')
  .replace(/您好|你好|老板|老板娘|麻烦|帮忙|帮我|请问|想问下|问下|咨询|请|能不能|可不可以|可以|看一下|看下|算一下|算算|算下|计算|算一算|总共|一共|总计|合在一起|合起来|一起|加起来|合计|共计|多少|几块|几元|多贵|几多|多少钱|怎么卖|怎么|总价|单价|价位|标价|卖价|价格|价钱|花费|人民币|分别|每种|各自|各|每杯|每份|手里有|预算|以内|以下|不超过|低于|少于|带了|带着|带|还差|剩下|还剩|还找|找零|找回|剩余|够不够|不够|足够|够|只有|仅有|手头|现金|现有|刚好|正好|真是|是不是|应该|应付|需要|打算|再来|加上|给我|另加|另外|以及|然后|还有|你们|你家|咱们|这两种|这两样|这几样|这几种|下单|一共|这些|两种|两样|付款|结账|结算/g,'')
  .replace(/[你我家是有就想买点拿选给再加跟和与及还都各共来卖要只另算带需要得花用收付找差省值够吗嘛咯哈么呢啊呀啦吧了的能可钱元总块应@,、+;?。!~]/g,'')
 if(!hits.length&&!all){
  if(limit!==null){
   const counts=[...expr.matchAll(qtyRE)],qty=counts.length?cn(counts[0][1]):1
   if(counts.length>1||!(qty>=1&&qty<=9999)||rest.replace(/什么|啥|哪些|哪款|哪种|几个|哪几种|哪几款|哪样|几杯|商品|饮品|选择|推荐|点什么|杯|种|款|件|份|瓶|便宜/g,''))return clarify
   const options=items.filter(([,p])=>/低于|少于/.test(q)?cents(p)*qty<limit:cents(p)*qty<=limit)
   return (options.length?(qty===1?'按单件价格，可选'+menu(options):'按同款 '+qty+' 件计算，可选'+options.map(([n,p])=>n+'合计 '+money(cents(p)*qty)).join('，'))+'。':'当前价目里没有符合这个预算的商品。')+time
  }
  if(/最便宜|最贵|最低|最高/.test(q)){
   let p=(/最贵|最高/.test(q)?Math.max:Math.min)(...items.map(x=>x[1]))
   return '按标价，'+menu(items.filter(x=>x[1]===p))+'。'+time
  }
  if(hasTime)return '摊主填写的出摊信息为'+where+'。'
  if(/哪些|商品|卖什么|有啥|菜单|价目|价格表|^多少钱$|^怎么卖$|有什么|推荐|都卖|^价格多少$|价格如何|^价格$|卖啥|卖些啥|卖点什么/.test(q))return '本店有'+menu(items)+'。'
  if(/^(你好|您好|在吗|嗨|hello)[啊呀吗!]?$/i.test(q))return '你好，我是'+name+'的小助手。可以问我商品价格、预算和出摊信息。'
  return unknown
 }
 if(rest.length)return clarify+time
 const qtys=[]
 if(all){
  if(qtyRE.test(expr))return clarify
  for(const item of items)hits.push({item})
 }else{
  // 优先按连接词断开，兼容“茶两杯加一瓶水”“两杯茶一瓶水”“茶两杯水一瓶”。
  const gaps=expr.split('@'),connector=new RegExp(extra)
  for(let i=0;i<gaps.length;i++){
   const gap=gaps[i],counts=[...gap.matchAll(qtyRE)]
   for(const m of counts){
    const left=gap.slice(0,m.index),right=gap.slice(m.index+m[0].length)
    let index=i===0?0:i===hits.length?i-1:connector.test(left)?i:connector.test(right)?i-1:qtys[i-1]===undefined?i-1:i
    if(each!==null||qtys[index]!==undefined)return clarify
    qtys[index]=cn(m[1])
   }
  }
 }
 let sum=0,calc=all||limit!==null||/合计|一起|总共|共计|一共|加起来|总价|总计/.test(q)||hits.length>1&&!/分别/.test(q)
 const parts=hits.map(({item:[n,p]},idx)=>{
  const qty=each??qtys[idx]??1
  if(!(qty>=1&&qty<=9999))return null
  if(qty!==1)calc=true
  sum+=cents(p)*qty
  return n+' '+p+' 元'+(qty!==1?' × '+qty:'')
 })
 if(parts.some(x=>x===null))return unknown
 if(basket)Object.assign(basket,{lines:hits.map(({item},idx)=>[items.indexOf(item),each??qtys[idx]??1]),budget:limit,alias:hits.some(h=>h.fuzzy),sum:calc,strict:/低于|少于/.test(q),where:hasTime})
 let result=(hits.some(h=>h.fuzzy)?'按相近商品名匹配，':'')+parts.join('，')+(calc?'，按标价合计 '+money(sum)+'。':'。')
 if(limit!==null)result+='按 '+money(limit)+' 预算，'+(sum>limit?'还差 '+money(sum-limit):sum===limit?/低于|少于/.test(q)?'刚好相等，不低于预算':'刚好够':'够买，还剩 '+money(limit-sum))+'。'
 return result+time
}
