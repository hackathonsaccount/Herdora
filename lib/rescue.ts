// Given a volume, replay every day it could arrive. No silent change to demand or reserve.
import type { Row } from './common.ts'
import { tryDelivery } from './learning.ts'
import { r2 } from './whole.ts'
import { moveDay } from './resources.ts'
export function deliveryWindow(flow:Row, day:string, volume:number, keep:boolean, current:boolean, lag:number, quote:number|null, limit:number|null) {
  const extra=limit!==null&&quote!==null?Math.max(0,r2(quote-limit)):0
  const slots=flow.daily.map((d:Row,i:number)=>{
    const r=tryDelivery(flow,day,volume,i)!
    return {day:d.day, ok:current&&!r.blocked&&!r.short&&(!keep||!r.below)}
  })
  const offset=slots.findLastIndex((r:{ok:boolean})=>r.ok)
  const deadline=volume&&offset>=0?moveDay(day,offset):''
  const earlier=deadline?Math.max(0,lag-offset):0
  return {deadline,offset:deadline?offset:null,earlier,extra,slots,
    reason:!current?'count':flow.blocked?'pump':!volume?'none':offset<0?'unresolved':
      limit!==null&&quote===null?'unpriced':earlier&&extra?'both':earlier?'late':extra?'budget':'ok'}
}
export function rescueText(plan:Row,ar=false) {
  const tr=(e:string,a:string)=>ar?a:e
  if(!plan.current)return tr('Recount this tank first. Its last reading is out of date.','حدّث قراءة الخزان أولاً.')
  if(plan.blocked)return tr('A delivery cannot restore pump access. Check the pump and a backup source first.','تحقق من المضخة ومصدر بديل أولاً.')
  return plan.choices.map((c:Row)=>{
    const w=c.window,p= c.strategy?tr('Current irrigation','الري الحالي'):tr('10% less irrigation','خفض الري ١٠٪')
    const a=[]
    if(w.deadline)a.push(tr('arrive by ','يصل قبل أو في ')+w.deadline+(w.earlier?tr(' ('+w.earlier+(w.earlier===1?' day earlier)':' days earlier)'),' (أبكر بـ '+w.earlier+' أيام)'):''))
    if(w.extra)a.push(tr('raise the order limit by ','زد حد الشراء بمقدار ')+plan.currency+' '+w.extra.toFixed(2))
    if(w.reason==='unpriced')a.push(tr('get a supplier price','تحقق من السعر'))
    if(w.reason==='none')a.push(tr('no delivery needed','لا حاجة لشحنة'))
    if(w.reason==='unresolved')a.push(tr('check another source','تحقق من مصدر آخر'))
    return p+' · '+a.join(tr(' and ',' و '))
  }).join('\n')
}
export function whyPlan(plan:Row,ar=false){
  const tr=(e:string,a:string)=>ar?a:e
  const [a,b]=plan.choices
  if(!plan.current||plan.blocked||!b)return rescueText(plan,ar)
  if(a.quote===null||b.quote===null)return tr('Check both prices before comparing orders.','تحقق من الأسعار أولاً.')
  if (a.quote===b.quote&&a.operating===b.operating)return tr('These plans have the same estimated costs.','التكلفة متطابقة للخيارين.')
  const q=r2(a.quote-b.quote), op=r2(b.operating-a.operating),money=(n:number)=>plan.currency+' '+Math.abs(n).toFixed(2)
  return tr('With 10% less irrigation, the order costs '+(q?money(q)+(q<0?' more':' less'):'the same')+' and the week costs '+(op?money(op)+(op<0?' less':' more'):'the same')+'. The scenario also removes the 5% feed discount. Check field needs first.',
    'مع خفض الري ١٠٪ يصبح فرق الطلب '+money(q)+' وفرق تكلفة الأسبوع '+money(op)+'. تفترض المقارنة فقدان خصم العلف ٥٪. تحقق من احتياجات الحقل.')
}
export function answerKind(q:string) {
 return /minimum (?:spend|budget|order)|how little|cheapest|ما أقل/i.test(q)?'minimum':/deadline|latest|last (?:safe )?day|how (?:soon|early|late)|when (?:must|should|do|can)|rescue|fix (?:it|this)|what (?:needs|has) to change|what would (?:work|fix)|آخر موعد|متى يجب/i.test(q)?'deadline'
 :/why|trade.?off|difference|compare costs|cheaper|لماذا|قارن التكلفة/i.test(q)?'why':'plan'
}

// Compare corrections on exactly the same unseen dates. Baseline is the fallback.
export function farmFit(points:Row[]) {
  const trim=(x:number)=>Math.min(.25,Math.max(-.25,x))
  function fit(prev:Row[]){
    const errs=prev.slice(-7).map(p=>p.error/p.demand)
    const ordered=[...errs].sort((a,b)=>a-b)
    const mid=ordered.length>>1
    const weights=errs.map((_,i)=>i+1)
    return [0,trim((ordered[mid]+ordered[(ordered.length-1)>>1])/2),trim(errs.reduce((sum,e,i)=>sum+e*weights[i],0)/weights.reduce((a,b)=>a+b,0))]
  }
  if(points.length<6)return null
  const tests=points.slice(3).map((p,i)=>fit(points.slice(0,i+3)).map(rate=>Math.abs(Math.max(0,p.expected-rate*p.demand)-p.actual)))
  const scores=[0,1,2].map(j=>r2(tests.reduce((a,t)=>a+t[j],0)/tests.length))
  const best=scores.indexOf(Math.min(...scores))
  const wins=tests.filter(t=>t[best]<t[0]).length
  const chosen=best>0&&scores[0]>0&&scores[best]<=scores[0]*.9&&wins>tests.length/2?best:0
  return {scores,chosen,count:tests.length,wins,change:r2(fit(points)[chosen]*100)}
}

export function clinicCase(q:{count:number;fee:number;wage:number;fixed:number;perAccount:number;before:number[];after:number[]}) {
  const numbers=[q.count,q.fee,q.wage,q.fixed,q.perAccount,...q.before,...q.after]
  if([...q.before,...q.after].some(n=>n>1440)||numbers.some(n=>!Number.isFinite(n)||n<0||n>1e6)||!Number.isInteger(q.count)||q.before.length!==10||q.after.length!==10)return null
  const times=q.before.map((n,i)=>n-q.after[i])
  const avg=times.reduce((x,y)=>x+y,0)/10
  const value=q.count*q.wage*avg/60, target=q.wage*q.count>0?q.fee*60/(q.wage*q.count):null
  const margin=q.fee*.95-q.perAccount
  return {avg:r2(avg),wins:times.filter(n=>n>0).length,target:target==null?null:Math.ceil(target*60),value:r2(value),balance:r2(value-q.fee),downside:r2(value*.5-q.fee),margin:r2(margin),accounts:margin>0?Math.ceil(q.fixed/margin):null}
}

// Show the smallest order that is deliverable at the current lead time.
// Keep irrigation changes explicit and never manufacture a price or order.
export function minimumSpend(p:Row,ar=false){
  const t=(e:string,a:string)=>ar?a:e
  if (!p.current||p.blocked) return rescueText(p,ar)
  const timed=p.choices.filter((o:Row)=>!o.short&&(!p.input.reserve||!o.below))
  if(!timed.length)return t('A bigger budget alone cannot fix this. ','لا تكفي زيادة الميزانية. ')+rescueText(p,ar)
  if(timed.some((c:Row)=>c.quote===null))return t('Ask the supplier for a price before setting a minimum.','تحقق من السعر قبل تحديد الميزانية.')
  const best=timed.sort((a:Row,b:Row)=>a.quote-b.quote||a.operating-b.operating)[0]
  const amount=(n:number)=>p.currency+' '+n.toFixed(2)
  return t('Lowest order estimate for this timing is ','أقل طلب لهذا الموعد ')+amount(best.quote)+
    (best.strategy?t(' with current irrigation.',' مع الري الحالي.'):t(' with 10% less irrigation. Confirm that change with the field team.',' مع خفض الري ١٠٪. تحقق من ملاءمة ذلك للحقل.'))+
    (best.window.extra?t(' The cap is short by ',' ينقص الحد ')+amount(best.window.extra)+'.':'')+
    t(' Weekly cost is ',' تكلفة الأسبوع ')+amount(best.operating)+'.'
}
