const faq={
river:[/江滩|看江|江景|江边|江畔|滨江|沿江|长江|river.?side|river.?front|river.?bank|yangtze|by the river|river view/],
airportMetro:[/(?=.*(?:机场|飞机|airport|tianhe|flight))(?=.*(?:地铁|轨道|metro|subway|underground|transit))/],
breakfast:[/早餐|早饭|过早|早點|早点|含早|breakfast|brunch|morning meal/],
early:[/早到|提前.{0,6}(?:到店|拿房|入住|领房卡|进房|登记)|(?:上午|中午|早上|清晨|一早).{0,12}(?:到[店达]?|入住|进房|拿房|领房卡)|早.{0,3}入住|(?:arriv|check.?in|key|train|access .{0,8}room).{0,50}(?:at noon|before (?:noon|lunch|midday)|in the morning|[789]\s*a\.?m)|early.{0,12}(arrival|check.?in)|arriv.*early|check.?in early|before.*check.?in/],
late:[/延[时迟长后].{0,6}(?:退|离|住|房)|(?:下午|晚一点).{0,8}退房|退房.{0,12}(?:下午|延迟|晚一点)|(?:check.?out|keep .{0,12}room|stay .{0,12}room|vacate|leave the room).{0,25}(?:past|after|instead|later|[1-9]\s*(?:pm|p\.m)|this afternoon)|晚[点些]?(退|离)|推迟.{0,6}(?:退|离)|late.{0,5}check.?out|check.?out.*late|stay.*(?:past|after|beyond) (?:noon|midday)|推后退|迟退/],
checkout:[/退房|离店|退室|退间|还房卡|check.?out|vacate|have to leave/],
bags:[/寄存|行李|箱子|寄放|存包|luggage|suitcase|bags?\b|baggage/],
checkin:[/入住|登記|登记|身份证|护照|房卡|拿房|进房|到店|check.?in|arrival|arrive|passport|documents?|identification|id card|room key/],
wifi:[/无线|联网|网络|上网|连网|密码|wifi|wi.fi|(?:get(?:ting)?|go(?:ing)?|connect(?:ing)?) online|connect to the web|internet|network|password/],
lift:[/电梯|升降梯|轮椅|无障碍|楼梯|台阶|坡道|拐杖|助行器|行[走动]不便|不方便.{0,5}(?:上楼|爬楼|下楼)|爬不了楼|免爬楼|(?:上|爬|下)不[去动了]楼|\b(?:elevators?|lifts?|wheel[ -]?chairs?|walkers?|crutches|ramps?|stairs?|staircases?|accessibility|step[ -]?free|barrier[ -]?free|mobility (?:scooter|aid|issues?|problems?))\b|(?:without|avoid|no|any) (?:using |taking |climbing )?(?:the |any )?steps|(?:hotel|building|entrance|room|floor|it) (?:is |are )?accessible|accessible (?:route|rooms?|entrance|access)|difficulty (?:walking|climbing)/],
parking:[/停车|车位|泊车|自驾|car park|\bpark(ing)?\b.*(car|vehicle)|parking|park my|park here/],
metro:[/地铁|轻轨|轨道交通|大智路|[一二三四五六七八九十\d]+号线|metro|subway|underground|dazhi|transit|\bline\s*(?:one|six|\d{1,2})\b/],
ride:[/机场|火车|高铁|车站|打车|出租|交通|怎么(来|去|到|走)|接送|网约|的士|飞机|airport|taxi|railway|train station|cab\b|how.*get (?:to|there|here)|transport|shuttle|directions/],
walk:[/周边|景点|散步|好玩|逛|附近|黎黄陂|咖啡|打卡|街区|游玩|附近|推荐路线|哪些地方|nearby|neighbou?rhood|around|sights?|attractions?|walk|lihuangpi|places? to|explore|coffee|caf[eé]/],
restore:[/修缮|改造|修复|修葺|开业|焕新|翻新|变成酒店|reopen|renovat|restor|open(ed)?.*hotel|become.*hotel/],
architecture:[/风格|几层|红砖|建筑特色|外形|三角|砖木|architect|style|brick|shape|triang|floors|storeys/],
history:[/历史|为什么叫|为何叫|得名|故事|谁建|谁盖|哪年|建[于成造好]|年代|始建|过去|以前|巴公是谁|来历|由来|原来|多久了|多久历史|当年|出资|几年|茶商|建的|万里茶道|介绍.*巴公|介绍.*房子|巴公房子.*介绍|巴公.*名字|何时建|何年|什么时候建|多老|多少年|history|historic|built|when.*(construct|build)|who.*(banov|build|fund)|how old|origin|story|tea trade|named|formerly/],
laundry:[/洗衣|洗烘|洗熨|洗烫|烘干|烘衣|干洗|自助洗|送洗|熨烫|衣物清洗|洗涤|\b(?:laundry|laundrette|launderette|laundromats?|dry[ -]?clean(?:er(?:s)?|ing|ed)?|washers?|dryers?|washing machines?|ironing|launder(?:ed|ing)?)\b/],
invoice:[/发票|開票|开票|收据|报销|invoice|receipt/],
room:[/打扫|清扫|毛巾|客房服务|床单|枕头|保洁|towel|housekeeping|clean.*room|pillow|room service/],
pet:[/宠物|狗|猫|\bpets?\b|\bdogs?\b|\bcats?\b/],
desk:[/人工|前台|联系|求助|电话|客服|真人|号码|human|reception|front.?desk|contact|phone|call|speak|talk to|staff/],
facilities:[/设施|配套|amenit|facilit/],
addr:[/在哪里|在哪|地址|位置|地点|address|location|where.*(hotel|banov|located)|where are you/],
other:[/$^/],
private:[/$^/],
}
function match(raw){
 const q=raw.normalize('NFKC').toLowerCase().trim().replace(/[‐‑‒–—]/g,'-');
 if(/(?:\d[\s.()_-]*){6}|[a-z]{1,3}[\s.-]*\d{4,}|@|\b(?=[a-z0-9]{7,}\b)(?=(?:[a-z]*\d){3})[a-z0-9]+|(?:证件号|身份证号|护照号|passport\s*(?:number|no|id)|id\s*(?:number|no))[\s:：#.-]*[a-z\d]{3,}/i.test(q))return ['private'];
 if(/^(巴公房子|banov house)[?？。!！]*$/.test(q))return ['history'];
 // The guide has no confirmed directions to these facilities. Do not substitute a taxi route.
 if(/洗手间|卫生间|厕所|盥洗室|泳池|游泳馆|健身房|\b(?:washrooms?|restrooms?|toilets?|bathrooms?|pools?|gyms?)\b/.test(q)&&!/地铁|机场|车站|airport|metro|subway|train station/.test(q))return [faq.desk[0].test(q)?'desk':'other'];
 // Match the garment on either side of the verb. A washroom or hand washing is not laundry.
 const clothes=/衣服|衣物|上衣|衬[衫衣]|外套|裙子|西装|裤子|袜子|毛衣|衣裤|\b(?:shirts?|blouses?|garments?|clothing|clothes|dresses|dress|suits?|trousers|jeans|pants|skirts?|coats?|jackets?|uniforms?|socks?|sweaters?|hoodies?)\b/.test(q);
 const cleaning=/洗|烘|熨|脏了|去渍|\b(?:wash(?:ed|ing)?|clean(?:ed|ing)?|press(?:ed|ing)?|iron(?:ed|ing)?|dry|dried|dirty|stained|stains?)\b/.test(q);
 const keys=Object.keys(faq).filter(k=>faq[k][0].test(q)||(k==='laundry'&&clothes&&cleaning));
 // A ride to the station and an accessible lift have different meanings in English.
 if(keys.includes('lift')&&/(?:give|need|want|get|offer|book|arrange|catch|have|take).{0,16}a lift (?:to|from|back|into|home)|a lift (?:to|from) (?:the )?(?:airport|station|hotel|city cent(?:re|er))/.test(q)&&!/wheel[ -]?chair|step[ -]?free|(?:floor|room|lobby|stairs?|elevator)\b/.test(q)){
  keys.splice(keys.indexOf('lift'),1);
  if(!keys.includes('ride'))keys.unshift('ride')
 }
 if(!keys.length)return ['other'];
 const omit=new Set();
 if(keys.includes('laundry')||keys.includes('lift')){
  // Generic "how to get to" and "nearby" should not eclipse a service request.
  if(!/机场|地铁|车站|打车|出租车|高铁|airport|taxi|cab\b|railway|train station|directions to the hotel/.test(q))omit.add('ride');
  if(!/景点|逛街|漫步|老街|散步|sightseeing|attractions?|walk around town/.test(q))omit.add('walk');
  if(!/酒店地址|酒店在哪|酒店位置|hotel address|address of (?:the |your )?hotel/.test(q))omit.add('addr');
  if(!/wifi|wi.fi|上网|无线|网络|password|internet/.test(q))omit.add('wifi');
  if(!/入住|房卡|护照|拿房|登记|check.?in|room key|identification/.test(q))omit.add('checkin');
  if(keys.includes('laundry')&&/洗衣袋|laundry bags?/.test(q)&&!/luggage|suitcase|行李/.test(q))omit.add('bags');
 }
 if(keys.includes('airportMetro')){omit.add('metro');omit.add('ride')}
 if(keys.includes('river'))omit.add('walk')
 if(keys.includes('history')&&keys.includes('architecture')&&!/造型|风格|建筑特色|几层|architect|style|shape/.test(q))omit.add('architecture')
 if(keys.includes('bags')&&!/附近|推荐|去哪|周边|where.*walk/.test(q))omit.add('walk')
 if(keys.includes('late'))omit.add('checkout');
 if(keys.includes('early'))omit.add('checkin');
 if(keys.includes('bags')&&/(before|after|之前|之后|退房后|入住前)/.test(q))['early','checkin','checkout'].forEach(x=>omit.add(x));
 if(keys.includes('metro'))omit.add('ride');
 if(keys.length>1){
  if(!/地址|酒店在哪|具体位置|address|where.*hotel/.test(q))omit.add('addr')
  if(!/人工|真人|联系前台|speak|talk to|contact/.test(q))omit.add('desk')
  if(!/设施|配套|facilit|amenit/.test(q))omit.add('facilities')
 }
 if(keys.some(x=>['metro','parking','ride'].includes(x))&&!/散步|逛|sight|attraction/.test(q))omit.add('walk');
 if(keys.includes('invoice')&&!/几点退房|退房时间|what time.*check.?out/.test(q))omit.add('checkout');
 if(keys.includes('invoice')&&!/几点入住|入住时间|何时入住|什么时候入住|when.*check.?in/.test(q))omit.add('checkin');
 if(keys.some(x=>['wifi','pet','lift','ride','parking','metro','airportMetro'].includes(x))&&!/几点入住|入住时间|何时入住|什么时候入住|when.*check.?in|what time.*check.?in|documents?|passport|身份证|护照/.test(q))omit.add('checkin')
 if(keys.includes('history')&&keys.includes('restore')&&!/建造|建成|何时建|什么时候建|始建|建于|谁建|来历|出资|when.*built|history|when.*construct/.test(q))omit.add('history')
 if(keys.includes('metro')&&/号线|\bline\s*(?:one|six|\d{1,2})\b/.test(q)&&!/酒店地址|address/.test(q))omit.add('addr')
 const result=keys.filter(k=>!omit.has(k));return result.length?result.slice(0,3):[keys[0]]
}
