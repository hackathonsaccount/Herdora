import assert from 'node:assert/strict'
import {comparePlans,parsePlan} from '../lib/decision.ts'
import {demoItems, calculate, presets} from '../lib/whole.ts'
import {examples} from '../lib/resources.ts'
import {illustration,tryDelivery} from '../lib/learning.ts'
import {answerKind,clinicCase,farmFit,minimumSpend,rescueText,whyPlan} from '../lib/rescue.ts'
import {planCard} from '../lib/plan-card.ts'
const day='2026-12-30'
const s={day,items:demoItems(day),resources:examples(day),animals:[],cash:[],tasks:[],gaps:[],currency:'USD',demo:true}
const run=(x,h=[])=>comparePlans(s,x,h)
const x=run(parsePlan('Will the water last in a heatwave?'))
const y=run(parsePlan('Protect the reserve',x.input))
const z=run(parsePlan('What if the truck is six days late?',y.input))
assert.equal(x.short,480)
assert.equal(y.choices[0].litres,4080)
assert.equal(z.recommended,null)
assert.deepEqual(z.choices[0].window.slots.map(d=>d.ok),[true,true,true,true,true,true,false])
assert.match(rescueText(z),/3 days earlier/)
assert.match(minimumSpend(z),/cannot fix/)
assert.match(planCard(z),/2027-01-04/)
assert.match(planCard(y),/4,080 L extra/)
const b=run(parsePlan('On time with a budget of 8',z.input))
assert.equal(b.recommended,0)
assert.equal(b.choices[0].window.extra,1.79)
assert.equal(b.choices[1].quote,7.55)
assert.match(whyPlan(b),/2.24 less.*28.67 more/)
assert.match(minimumSpend(b),/7.55/)
assert.equal(answerKind('Minimum budget?'),'minimum')
assert.equal(parsePlan('Can I get away with $8?',y.input).cap,8)
assert.equal(parsePlan('What if the tanker is delayed by two days?',y.input).delay,2)
assert.equal(parsePlan('في الموعد مع ميزانية ٨',z.input).cap,8)
assert.equal(parsePlan('بدون حد للميزانية',b.input).cap,null)
assert.equal(parsePlan('Remove the budget',b.input).cap,null)
for(const q of ['under -8','budget of $-12','budget of 8 or 9','two days late or three days late','budget of 8 with a limit of 12','on time but two days late','budget of xyz 12','fee of 1 and fee of 2','budget 1000000000','delivery in 2.4 days','under 12.456','delivery delayed','water 120%'])assert.equal(parsePlan(q,y.input),null,q)
const pump=run(parsePlan('What if the pump fails?',y.input))
assert.equal(pump.recommended,null)
assert.match(rescueText(pump),/pump access/)
assert.equal(run(parsePlan('What if the pump works?',pump.input)).recommended,1)
const hist=illustration(calculate(s,presets.normal).flows[0],day,'Water tank')
const risk=run(x.input,hist).risk
assert.ok(risk.fit&&risk.band)
assert.deepEqual(run(x.input,[...hist].reverse()).risk,risk)
const uniform=Array.from({length:10},()=>({actual:90,expected:100,demand:100,error:10}))
assert.equal(farmFit(uniform.slice(0,5)),null)
assert.equal(farmFit(uniform).change,10)
assert.deepEqual(farmFit(uniform).scores,[10,0,0])
assert.equal(farmFit(uniform.map(r=>({...r,error:0,actual:100}))).chosen,0)
const example={count:60,fee:79,wage:25,fixed:500,perAccount:12,before:Array(10).fill(10),after:Array(10).fill(4)}
assert.deepEqual(clinicCase(example),{avg:6,wins:10,target:190,value:150,balance:71,downside:-4,margin:63.05,accounts:8})
assert.equal(clinicCase({...example,perAccount:79}).accounts,null)
assert.equal(clinicCase({...example,wage:0}).target,null)
assert.equal(clinicCase({...example,after:[4]}),null)
assert.equal(clinicCase({...example,before:Array(10).fill(1500)}),null)
assert.equal(clinicCase({...example,count:1.5}),null)
assert.equal(clinicCase({...example,after:Array(10).fill(12)}).balance,-129)
// Check every proposed arrival against the separate stock replay for both strategies.
let fixtures=0
for(const heat of [0,10,20,35,50,100])for(const drought of [0,15,45])for(const reserve of [false,true])for(const delay of [0,3,6,30]){
 const plan=run({...y.input,scenario:{...y.input.scenario,heat,drought},reserve,delay})
 for(const c of plan.choices){
  const flow=calculate(s,plan.input.scenario,c.strategy).flows.find(f=>f.id===plan.source)
  for(const [i,d] of c.window.slots.entries()){
   const out=tryDelivery(flow,day,c.litres,i)
   assert.equal(d.ok,!out.blocked&&!out.short&&(!reserve||!out.below))
   fixtures++
  }
 }
}
console.log('PASS V14 planner, deadlines, multilingual follow-ups, backtests, ten-case clinic trial and '+fixtures+' arrival checks')
