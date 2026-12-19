// The server owns eligibility, accepted assignments and timekeeping locks.
const dutyLabels={empty:'空缺',draft:'预排',ready:'可上岗',active:'已开工',scheduled:'已排班'}
const swapLabels={pending:'待答复',accepted:'已接受',declined:'已拒绝',withdrawn:'已撤回',expired:'已失效'}
const swapCommands={swapAccept:'接受替班',swapDecline:'拒绝替班',swapWithdraw:'撤回邀请'}
const availableFor=k=>state.candidates?.[k]||[]
const lockedSlot=k=>!!state.locked?.includes(k)
const ownedLock=k=>state.plan[k]===editing&&lockedSlot(k)
const onShift=k=>state.plan[k]===current
const swaps=()=>state.swaps||[]
const outstanding=()=>swaps().filter(s=>s.status==='pending')
const needsAnswer=()=>outstanding().filter(s=>state.admin||s.target===current)
const pendingFor=k=>outstanding().find(s=>s.slot===k)
const staffName=id=>person(id)?.alias||code(id)
const pendingCount=()=>needsAnswer().length
const duty=k=>state.plan[k]<0?'empty':(!state.admin&&!onShift(k))?'scheduled':
 lockedSlot(k)?'active':state.slotStatus?.[k]||(state.admin?'draft':state.passed?'ready':'draft')
const dutyText=k=>dutyLabels[duty(k)]||'已排班'
const confirmedAt=k=>!!state.confirmed?.includes(k)
const slotVoice=k=>slot(k).replace('–','至')
function dutyDate(stamp,compact=false){
 if(!stamp)return ''
 const d=new Date(stamp+8*3600000)
 return (compact?'':d.getUTCFullYear()+'年')+(d.getUTCMonth()+1)+'月'+d.getUTCDate()+'日'
}
const occurrence=(k,stamp=state.shiftAt?.[k])=>[dutyDate(stamp),slot(k)].filter(Boolean).join(' ')
const templateStaff=k=>state.template?.[k]??state.plan[k]
const originalName=k=>templateStaff(k)<0?'空缺':staffName(templateStaff(k))
const activeOffer=k=>swaps().find(s=>s.slot===k&&s.status==='accepted'&&s.pinned)
const singleCover=k=>confirmedAt(k)||templateStaff(k)!==state.plan[k]
const describer=k=>slotVoice(k)+'，'+(state.plan[k]<0?'空缺':staffName(state.plan[k])+'，'+dutyText(k))+
 (singleCover(k)?'，仅'+dutyDate(activeOffer(k)?.shiftAt||state.shiftAt?.[k])+'替班，固定班次仍由'+originalName(k)+'负责':'')+(pendingFor(k)?'，等待替班答复':'')
let planChange=null
function trackPlan(before,after,op){
 if(!before||before.member!==after.member&&!after.admin||before.plan.length!==28||after.plan.length!==28){planChange=null;return}
 const changed=[]
 for(let k=0;k<28;k++)if(before.plan[k]!==after.plan[k]){
  const name=s=>s.people.find(p=>p.id===s.plan[k])?.alias||'空缺'
  changed.push([k,name(before),name(after)])
 }
 if(changed.length||['availability','auto','swapAccept','swapDecline','swapWithdraw','swapInvite'].includes(op)){
  planChange={changed,op}
 }
}
function changesBox(){
 if(!planChange)return ''
 const {changed,op}=planChange
 const lead=({availability:'已保存可用时段',swapAccept:'已接受替班',swapDecline:'已拒绝替班',swapWithdraw:'已撤回邀请',swapInvite:'已发送邀请',auto:'已完成自动排班',remove:'已删除员工'})[op]||'班表已同步'
 const line=changed.length?changed.length+' 个班次调整，其余 '+(28-changed.length)+' 班未变':'原班表未变'
 const rows=changed.map(([k,old,next])=>'<li><b>'+slot(k)+'</b>　'+esc(old)+' → '+esc(next)+'</li>').join('')
 return '<section class="swapNote" id="planChange"><div class="row"><strong role="status">'+lead+' · '+line+'</strong>'+btn('dismissPlan','关闭','','aria-label="关闭变动提示"')+'</div>'+
  (rows?'<details '+(changed.length<=3?'open':'')+'><summary>查看调班明细</summary><ul>'+rows+'</ul></details>':'')+'</section>'
}
function pendingNotice(){
 const count=pendingCount()
 if(!count)return ''
 const first=needsAnswer()[0]
 return '<div class="swapNote row"><div><strong>'+(state.admin?count+' 个替班邀请待员工答复':count+' 个替班邀请等你答复')+'</strong><div class="small">'+occurrence(first.slot,first.shiftAt)+' · '+esc(first.sourceAlias)+' → '+esc(first.targetAlias)+'</div></div>'+btn('nav5','查看交接 '+svg('arrow'),'soft')+'</div>'
}
function dutyCell(k){
 const id=state.plan[k],kind=duty(k),offered=pendingFor(k)
 const name=id<0?'空缺':esc(staffName(id))
 const cls='cell rotaCell '+kind+(onShift(k)?' me':'')
 const title=describer(k)+(onShift(k)?'，我的班次':'')
 const status=kind==='empty'||kind==='scheduled'?'':'<small>'+dutyText(k)+'</small>'
 const content='<b>'+name+'</b>'+status+(offered?'<small>待答复</small>':'')+(singleCover(k)?'<small>单次替班</small>':'')
 if(state.admin&&id>0)return btn('offer'+k,content,cls,'aria-haspopup="dialog" aria-label="'+esc(title)+'，查看替班"')
 return '<span class="'+cls+'" aria-label="'+esc(title)+'">'+content+'</span>'
}
function singleCoverList(){
 const keys=state.plan.map((_,k)=>k).filter(singleCover)
 if(!keys.length)return ''
 return '<section class="swapNote"><strong>单次替班 · 北京时间</strong>'+keys.map(k=>'<p>'+occurrence(k,activeOffer(k)?.shiftAt)+'　'+esc(staffName(state.plan[k]))+' 替班，固定排班为 '+esc(originalName(k))+'。</p>').join('')+'</section>'
}
function dutySummary(){
 const keys=state.plan.map((_,k)=>k).filter(k=>state.admin||onShift(k))
 const groups=['active','ready','draft',...(state.admin?['empty']:[])]
 return '<div class="dutyStats">'+groups.map(key=>'<div class="'+key+'"><strong>'+keys.filter(k=>duty(k)===key).length+'</strong> '+dutyLabels[key]+'</div>').join('')+'</div>'
}
function swapNames(s){
 return '<b>'+esc(s.sourceAlias)+'</b> <span aria-hidden="true">→</span><span class="sr">交给</span> <b>'+esc(s.targetAlias)+'</b>'
}
function swapRow(s){
 const waiting=s.status==='pending'
 const actions=waiting?(state.admin?['swapWithdraw']:s.target===current?['swapAccept','swapDecline']:[]):[]
 const status=s.status==='accepted'?(s.pinned?'已接受 · 生效中':s.shiftAt+10800000<=now()?'已接受 · 已结束':'已接受 · 已解除'):swapLabels[s.status]
 return '<section class="swapRow" data-swap="'+s.id+'" data-status="'+s.status+'"><div class="row"><strong>'+occurrence(s.slot,s.shiftAt)+'</strong>'+badge(status,s.status==='accepted'?'good':waiting?'waiting':'')+'</div>'+
  '<p>'+swapNames(s)+'</p><div class="small">仅本班次 · 单号 '+s.id+' · 更新于 '+date(s.updated||s.created)+'</div>'+
  (actions.length?'<div class="actions">'+actions.map(op=>btn(op+s.id,swapCommands[op],op==='swapAccept'?'primary':'','aria-haspopup="dialog" aria-label="'+swapCommands[op]+'，'+slotVoice(s.slot)+'，单号 '+s.id+'"')).join('')+'</div>':'')+'</section>'
}
function handoff(){
 if(!state.admin&&!mine())return restricted('替班交接')
 const pending=outstanding(),past=swaps().filter(s=>s.status!=='pending')
 return '<div class="row heading"><h1>替班交接</h1><div class="actions">'+(state.admin?btn('offer','发起替班','primary','aria-haspopup="dialog"'):'')+btn('nav1','查看班表')+btn('refresh','刷新')+'</div></div>'+
  changesBox()+'<div class="columns exchanges"><article><div class="row"><h2>等待答复</h2>'+badge(pending.length+' 项')+'</div>'+
  '<p class="small">北京时间，仅当次替班。员工接受后生效，班次结束后恢复固定班表。若计时尚未结算，原班表在结算后恢复。</p>'+
  (pending.length?pending.map(swapRow).join(''):'<p class="noOffers">暂无待答复的替班邀请。</p>')+'</article>'+
  '<aside><h2>交接记录</h2><p class="small">'+(state.admin?'本店的替班处理记录':'与你相关的替班处理记录')+'，按更新时间排列。</p>'+
  (past.length?past.sort((a,b)=>b.updated-a.updated||b.id-a.id).map(swapRow).join(''):'<p class="noOffers">暂无已处理的邀请。</p>')+'</aside></div>'
}
function swapInfo(k){
 const offer=pendingFor(k),eligible=availableFor(k)
 if(lockedSlot(k))return '<p class="warn">已经开工，暂停时也会锁定。请等结算后再调整。</p>'
 if(offer)return '<p>已邀请 '+esc(offer.targetAlias)+'，等待本人答复。</p>'+btn('swapWithdraw'+offer.id,'撤回邀请')
 if(!eligible.length)return '<p class="warn" id="noCandidate">该班次暂无符合条件的替班员工。</p><p class="small">请确认候选人已绑定、已培训、此时段可用，当天没有其他班次且未在计时。</p>'
 return '<label for="swapTarget"><b>选择替班员工</b> · '+eligible.length+' 人符合条件</label>'+
  '<select id="swapTarget">'+eligible.map(id=>'<option value="'+id+'">'+code(id)+' · '+esc(staffName(id))+'</option>').join('')+'</select>'+
  '<p class="small">仅列出已绑定、通过培训、此时段可用、当天未排班且未在计时的员工。员工接受后仅替这一次班，固定班表不变。</p>'+
  btn('proposeSwap','核对邀请','primary')
}
function openOffer(which){
 if(!state.admin)return
 const keys=state.plan.map((_,k)=>k).filter(k=>state.plan[k]>0)
 if(!keys.length)return popup('发起替班','<p>暂无已排班次。请先设置员工可用时段并排班。</p>')
 const selected=keys.includes(which)?which:keys.find(k=>!lockedSlot(k)&&!pendingFor(k)&&availableFor(k).length)||0
 const chosen=keys.includes(selected)?selected:keys[0]
 popup('发起替班','<label for="swapSlot"><b>单次替班 · 北京时间</b></label><select id="swapSlot">'+keys.map(k=>'<option value="'+k+'" '+(chosen===k?'selected':'')+'>'+occurrence(k)+' · '+esc(staffName(state.plan[k]))+' · '+(lockedSlot(k)?'已开工':pendingFor(k)?'待答复':availableFor(k).length+' 人可替')+'</option>').join('')+'</select>'+
  '<div class="stack" id="swapChoice" aria-live="polite">'+swapInfo(chosen)+'</div>')
 $('#swapSlot').onchange=e=>{$('#swapChoice').innerHTML=swapInfo(Number(e.target.value))}
}
function verifyOffer(){
 const k=Number($('#swapSlot')?.value),target=Number($('#swapTarget')?.value)
 if(!state.admin||!availableFor(k).includes(target))return problem(Error('请刷新班表后重新选择。'))
 popup('确认发送替班邀请？','<p><b>'+occurrence(k)+'</b> · 北京时间</p><p>'+esc(staffName(state.plan[k]))+' → '+esc(staffName(target))+'</p><p class="small">对方接受后仅此班次生效。班次结束后按固定排班恢复为 '+esc(originalName(k))+'。未答复的邀请到班次结束自动失效。</p>'+
 btn('sendSwap'+k+'_'+target,'发送邀请','primary'))
}
function confirmSwap(op,id){
 const s=outstanding().find(item=>item.id===id)
 if(!s||!swapCommands[op]||(op==='swapWithdraw'?!state.admin:state.admin||s.target!==current))return message('请选择本人可处理的邀请。')
 popup('确认'+swapCommands[op]+'？','<p><b>'+occurrence(s.slot,s.shiftAt)+'</b> · 北京时间</p><p>'+swapNames(s)+'</p>'+
  '<p class="small">'+(op==='swapAccept'?'确认后，仅这个班次由你负责。固定班表仍由 '+esc(originalName(s.slot))+' 负责，其他班次保持不变。':'本次邀请将结束，原班表保持不变。')+'</p>'+
  btn('confirm_'+op+id,'确认'+swapCommands[op],op==='swapAccept'?'primary':'danger'))
}
async function swapAction(a){
 const send=a.match(/^sendSwap(\d+)_(\d+)$/)
 if(send&&pop.open&&state.admin)return save('swapInvite',{slot:+send[1],target:+send[2],shiftAt:state.shiftAt?.[+send[1]]},5,'邀请已发出，等待对方答复。')
 if(a==='proposeSwap')return verifyOffer()
 if(a.startsWith('offer'))return openOffer(a==='offer'?undefined:Number(a.slice(5)))
 const m=a.match(/^(confirm_)?(swapAccept|swapDecline|swapWithdraw)(\d+)$/)
 if(!m)return
 if(!m[1])return confirmSwap(m[2],Number(m[3]))
 if(!pop.open||!pop.querySelector('[data-act="'+a+'"]'))return
 return save(m[2],{id:Number(m[3])},5,'邀请已处理。')
}
function readHandoff(){
 const waiting=outstanding()
 const summary='有 '+waiting.length+' 项等待答复。'
 return summary+(waiting.length?waiting:swaps().slice(0,3)).map(s=>'仅本次，北京时间'+occurrence(s.slot,s.shiftAt).replace('–','至')+'，'+s.sourceAlias+' 交给 '+s.targetAlias+'，'+swapLabels[s.status]+'。').join('')
}
