import { useState } from 'react'
import { AlarmClock, ArrowRight, Droplets, RotateCcw, Undo2, Check, Download, TrendingUp } from 'lucide-react'
import { A } from './ui'
import type { Row } from '../lib/common'
import { calculate, demoItems, fmt, presets } from '../lib/whole'
import { examples } from '../lib/resources'
import { illustration } from '../lib/learning'
import { comparePlans, parsePlan } from '../lib/decision'
import { clinicCase } from '../lib/rescue'
import './v14.css'

function Timing({o,ar=false}:{o:Row;ar?:boolean}) {
  const t=(a:string,b:string)=>ar?b:a, w=o.window
  if (!w?.deadline) return null
  return <div className="timing14">
    <div dir="ltr" className="slots14">
      {w.slots.map((d:Row,i:number)=><span key={i} title={d.day}
       aria-label={d.day+' '+(d.ok?t('Possible','ممكن'):t('Late','متأخر'))}
       className={(d.ok?'ok14':'late14')+(o.arrival===d.day?' now14':'')}>{i+1}{d.ok?' ✓':' ×'}</span>)}
    </div>
    <div>{t('Last arrival before daily use','آخر وصول قبل الاستهلاك اليومي')} · <bdi>{w.deadline}</bdi></div>
    {w.earlier>0 && <strong>{t('Move delivery earlier by ','قدّم موعد التوصيل بمقدار ')}{w.earlier} {ar?'أيام':w.earlier===1?'day':'days'}</strong>}
  </div>
}

export function Deadline14({o,ar,currency}:{o:Row;ar:boolean;currency:string}){
  return <><Timing o={o} ar={ar}/>{o.window?.extra>0&&<div>{ar?'فوق الحد':'Over cap'} · {currency} {o.window.extra.toFixed(2)}</div>}</>
}
export function Replay14({fit,ar=false}:{fit:Row;ar?:boolean}){
  const t=(a:string,b:string)=>ar?b:a
  const methods=ar?['الأساس','الوسيط','ترجيح الأحدث']:['Original','Median error','Recent days weighted']
  if(!fit)return null
  return <details className="fit14">
    <summary><TrendingUp size={17}/> {t('Which forecast held up?', 'ما أدق توقع؟')} · {fit.count} {t('test days','أيام اختبار')}</summary>
    <p>{t('Average absolute error in litres. Each test uses only earlier readings. Lower is better.','متوسط الخطأ المطلق باللترات باستخدام القراءات السابقة فقط. الأقل أفضل.')}</p>
    {methods.map((method,i)=><div key={method}><span>{method}</span><meter min={0} max={Math.max(1,...fit.scores)} value={fit.scores[i]} aria-label={method}/><b>{fmt(fit.scores[i])} L</b></div>)}
    <p>{fit.chosen ? methods[fit.chosen]+' · '+fit.wins+'/'+fit.count+' '+t('days closer. Try a demand adjustment of ','أيام أدق. تعديل مقترح للطلب ')+(fit.change>0?'+':'')+fit.change+'%.' : t('Keep the original estimate.','احتفظ بالتقدير الأصلي.')} {t('A change needs 10% less average error and a win on most test days. No adjustment has been applied.','يتطلب التعديل تحسناً ١٠٪ وأغلبية الأيام. لم يتغير الطلب.')}</p>
  </details>
}

const stages=[
  ['Heatwave','Compare water plans for a heatwave'],
  ['Protect reserve','Protect the reserve'],
  ['Make the truck late','What if the truck is six days late?'],
  ['On time, $8 cap','On time with a budget of 8'],
] as const
export function Week14({portable=false}:{portable?:boolean}={}){
 const [stage,set]=useState(0),[day]=useState(()=>new Date().toISOString().slice(0,10))
 const s={day,items:demoItems(day),resources:examples(day),animals:[],cash:[],tasks:[],currency:'USD',gaps:[],demo:true}
 let x:Row|undefined
 for(const [,q] of stages.slice(0,stage+1))x=parsePlan(q,x)!
 const history=illustration(calculate(s,presets.normal).flows[0],day,'Water tank')
 const p=comparePlans(s,x!,history)!
 const [a,b]=p.choices
 const best=p.recommended===0?b:a
 const headlines=[fmt(p.short)+' L short',fmt(a.litres)+' L to order','Day '+(a.window.offset!+1)+' is the limit','$'+best.quote!.toFixed(2)+' fits the cap']
 const info=[
   'A heatwave lifts demand 20%. The tank starts with '+fmt(p.opening)+' L. This week the farm needs '+fmt(p.need)+' L.',
   'Keep '+fmt(p.reserve)+' L in reserve, even after the last withdrawal. The order covers the gap and leaves that buffer intact.',
   'The truck would arrive on day '+(p.lead+x!.delay+1)+'. Both plans miss the reserve. Ask for delivery '+a.window.earlier+' days earlier.',
   'Only the smaller order fits. This scenario loses a 5% feed discount, raising weekly costs by $'+(b.operating-a.operating).toFixed(2)+'. Check the field before cutting irrigation.'
 ]
 return <section className="week14" id="try-one" aria-labelledby="try-title">
   <div className="wrap">
    <div className="intro14"><span><Droplets size={20}/> HERDORA ONE &nbsp; / &nbsp; V14</span><small>Fictional farm · No orders sent</small></div>
    <h2 id="try-title">Will the tank last?</h2>
    <div className="stages14" role="group" aria-label="Test a scenario">
      {stages.map(([title],i)=><button type="button" key={title} aria-pressed={i===stage} onClick={()=>set(i)}><span>{i+1}</span>{title}</button>)}
    </div>
    <div className="split14" aria-live="polite" aria-atomic="true">
      <div className="story14">
        <div><small>{p.name} / Seven days</small>
        <h3>{headlines[stage]}</h3><p>{info[stage]}</p></div>
        <div><small><AlarmClock size={16}/> Delivery window · day of arrival</small>
          <Timing o={best}/></div>
      </div>
      <div className="plans14">
        {p.choices.map(o=><article key={o.strategy} className={o.strategy===p.recommended?'chosen14':''}>
          <div><b>{o.strategy?'Current irrigation':'10% less irrigation'}</b>
          <strong>{o.strategy===p.recommended?<><Check size={16}/> Best fit</>:o.over?'Over cap':o.possible?'Alternative':'Too late'}</strong></div>
          <div><span>{fmt(o.litres)} L · ${o.quote!.toFixed(2)} order</span><span>${o.operating.toFixed(2)} / week</span></div>
        </article>)}
        <small>USD estimates. Weekly costs already include water used. Check prices and delivery fees with a supplier.</small>
      </div>
    </div>
    <div className="after14">
      <button type="button" className="btn primary" onClick={()=>set((stage+1)%4)}>{stage===3?<><RotateCcw size={18}/> Start over</>:<>{stages[stage+1][0]} <ArrowRight size={18}/></>}</button>
      {stage>0&&<button type="button" className="back14" onClick={()=>set(stage-1)}><Undo2 size={16}/> Back</button>}
      {portable?<a href="#start">Run the full farm →</a>:<A href="/demo?whole=1&case=heat">Open the practice farm →</A>}
    </div>
    <div className="sample14"><small>Try a forecast check with fictional readings</small><Replay14 fit={p.risk.fit!}/></div>
   </div>
 </section>
}

export function Trial14(){
 const presets=['60','79','25','500','12']
 const titles=['Calls per month','Monthly fee ($)','Staff cost ($/h)','Fixed costs ($/mo)','Service cost ($/clinic)']
 const [inputs,set]=useState(presets)
 const seed=()=>Array.from({length:10},(_,i)=>[String(9+i%3+(i===9?1:0)),String(3+(i+1)%3)])
 const [pairs,edit]=useState(seed),[example,flag]=useState(true)
 const num=(s:string)=>s.trim()===''?NaN:Number(s)
 const [count,fee,wage,fixed,perAccount]=inputs.map(num)
 const result=clinicCase({count,fee,wage,fixed,perAccount,before:pairs.map(r=>num(r[0])),after:pairs.map(r=>num(r[1]))})
 const cash=(n:number)=>(n<0?'−':'')+'$'+Math.abs(n).toFixed(2)
 function exportData(){
   if(!result)return
   const rows=[['Timing sheet',example?'Fictional example':'User scenario'],['Case','Before minutes','HERDORA minutes','Difference'],...pairs.map(([b,a],i)=>[i+1,num(b),num(a),+(num(b)-num(a)).toFixed(3)]),...titles.map((t,i)=>[t,+inputs[i]]),['Overhead rate',0.05],['Average minutes saved',result.avg],['Calls quicker',result.wins],['Value USD',result.value],['Value after fee USD',result.balance],['Half time gain after fee USD',result.downside],['Contribution USD',result.margin],['Clinics to cover fixed costs',result.accounts??'No positive margin']]
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([rows.map(r=>r.join(',')).join('\r\n')],{type:'text/csv'}))
   a.download='HERDORA-clinic-comparison.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }
 return <section className="trial14" id="clinic-value">
   <div className="intro14"><span><AlarmClock size={18}/> Clinic pilot · USD</span><small>{example?'Fictional example':'Your scenario'} · Stays in this tab</small></div>
   <h2>Time ten callbacks.</h2>
   <p>Use the same ten cases twice. Start when the team opens the follow-up and stop when the outcome is recorded. Alternate which method goes first. Record minutes only, without names.</p>
   <div className="fields14">{titles.map((title,i)=><label key={title}>{title}<input type="number" min={0} max={1000000} step={i?0.01:1} value={inputs[i]} onChange={e=>{set(inputs.map((n,j)=>i===j?e.target.value:n))}}/></label>)}</div>
   <div className="pair14">
    <div><div className="time14"><b>Case</b><b>Before</b><b>HERDORA</b><b>Saved</b></div>
    {pairs.map((r,i)=><div key={i} className="time14">
      <b>{i+1}</b>{r.map((v,j)=><input aria-label={'Case '+(i+1)+(j?' HERDORA':' before')+' minutes'} key={j} type="number" step="0.1" min="0" max="1440" value={v} onChange={e=>{edit(pairs.map((p,k)=>k===i?p.map((value,l)=>l===j?e.target.value:value):p));flag(false)}}/>)}
      <span>{r.every(n=>n!=='')?(num(r[0])-num(r[1])).toFixed(1):'—'}</span></div>)}
      <div className="after14"><button type="button" onClick={()=>{edit(pairs.map(()=>['','']));flag(false)}}>Clear times</button><button type="button" onClick={()=>{set(presets);edit(seed());flag(true)}}>Load example</button></div>
    </div>
    <div className="story14" aria-live="polite">
     {result?<><div><small>Monthly time value after fee</small><h3>{cash(result.balance)}</h3>
       <p>{result.wins} of 10 faster · {result.avg} minutes saved per call on average. Staff time is worth {cash(result.value)} per month under these assumptions. Actual payroll may stay the same.</p>
       <p>{result.target===null?'No staff time value at this volume or wage.':'Covering the fee takes '+result.target+' seconds saved per call.'} At half the time difference, the balance is {cash(result.downside)}.</p></div>
       <div><small>HERDORA operating model</small>
       <p>{cash(result.margin)} monthly contribution per clinic after service costs and a 5% allowance for overhead. {result.accounts===null?'No positive contribution.':result.accounts+' paying clinics would cover fixed costs.'} Acquisition and tax excluded.</p></div>
       <button type="button" onClick={exportData}><Download size={17}/> Export comparison · CSV</button></>:<p>Enter all ten pairs in minutes from 0 to 1,440, a whole number of calls and nonnegative costs up to $1 million.</p>}
    </div>
   </div>
 </section>
}
