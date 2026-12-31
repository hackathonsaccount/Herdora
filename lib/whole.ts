import type { Row } from './common.ts'
import { moveDay, deltaDays, project, type Resource } from './resources.ts'
export const tabs = [
  'overview',
  'map',
  'lab',
  'risks',
  'plan',
  'records',
  'finance',
  'report',
] as const
export const text = (s: string, ar = false) => s.split('|')[ar ? 1 : 0] || s.split('|')[0]
export const fmt = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 })
export const r2 = (n: number) => Math.round(n * 100) / 100
// One schema drives the editor and the server's strict input allowlist.
export const catalog: Record<string, [string, Record<string, string>]> = {
  field: [
    'Fields & crops|الحقول والمحاصيل',
    {
      name: 'Field name|اسم الحقل',
      location: 'Location or boundary|الموقع أو الحدود',
      acres: '#Area in acres|المساحة بالفدان',
      crop: 'Crop|المحصول',
      planted: '@Planted|تاريخ الزراعة',
      harvest: '@Target harvest|الحصاد المتوقع',
      water: '%water:Water source|مصدر المياه',
      asset: '%asset:Pump or equipment|مضخة أو معدة',
      litres: '#Litres per cycle|لترات لكل دورة',
      interval: '#Days between cycles|الأيام بين الدورات',
      next: '@Next irrigation|الري القادم',
      yieldKg: '#Harvested kg|الحصاد كجم',
      soil: '?Soil observations|ملاحظات التربة',
    },
  ],
  water: [
    'Water systems|شبكات المياه',
    {
      name: 'Source name|اسم المصدر',
      resource: '%L:Tank in inventory|الخزان في المخزون',
      asset: '%asset:Pump|المضخة',
      price: '#Cost per 1,000 L|تكلفة ألف لتر',
      limit: '#Heat flag °C|حد الحرارة',
      note: '?Location and supply notes|ملاحظات المصدر',
    },
  ],
  feeding: [
    'Livestock inputs|مدخلات القطيع',
    {
      name: 'Group or ration|القطيع أو العليقة',
      group: '%herd:Herd|القطيع',
      resource: '%kg:Feed stock|مخزون العلف',
      price: '#Cost per kg|تكلفة الكيلو',
      note: '?Supplier or notes|المورد',
    },
  ],
  asset: [
    'Equipment & buildings|المعدات والمباني',
    {
      name: 'Asset name|اسم الأصل',
      type: '!Pump,Tractor,Vehicle,Machinery,Greenhouse,Barn,Store,Energy,Other:Type|النوع',
      state: '!Available,Offline,Repair:Availability|الحالة',
      due: '@Service due|موعد الصيانة',
      repair: '#Estimated repair|تكلفة الإصلاح المقدرة',
      hours: '#Downtime hours|ساعات التوقف',
      person: '%staff:Responsible person|المسؤول',
      note: '?Location and notes|الموقع والملاحظات',
    },
  ],
  staff: [
    'Farm team|الفريق',
    {
      name: 'Name or initials|الاسم',
      role: 'Role|الدور',
      capacity: '#Hours available daily|الساعات اليومية',
      note: '?Schedule|الجدول',
    },
  ],
  work: [
    'Assignments|المهام',
    {
      name: 'Task|المهمة',
      day: '@Due|الموعد',
      person: '%staff:Assigned to|المسؤول',
      field: '%field:Field|الحقل',
      asset: '%asset:Asset|الأصل',
      before: '%work:Depends on|يعتمد على',
      hours: '#Work hours|الساعات',
      state: '!Planned,In progress,Done:Progress|الحالة',
      note: '?Instructions|التعليمات',
    },
  ],
  log: [
    'Field & service log|سجل العمليات',
    {
      name: 'Entry title|العنوان',
      day: '@Date|التاريخ',
      type: '!Soil,Nutrients,Irrigation,Pest,Crop stress,Maintenance,Repair,Fuel,Harvest,Water use,Storage,Animal,Knowledge:Category|الفئة',
      field: '%field:Field|الحقل',
      asset: '%asset:Asset|الأصل',
      amount: '#Quantity|الكمية',
      unit: '!L,kg,kWh,h,units:Unit|الوحدة',
      note: 'Observation or reference|الملاحظة',
      state: '!Review,Recorded,Resolved:Status|الحالة',
    },
  ],
  weather: [
    'Weather log|الطقس',
    {
      name: 'Place or station|الموقع',
      day: '@Observation date|تاريخ الرصد',
      temp: '~Air °C|درجة الحرارة',
      rain: '#Rain mm|المطر مم',
      note: 'Source and local time|المصدر والوقت',
    },
  ],
  budget: [
    'Budget & expansion|الميزانية والتوسع',
    {
      name: 'Plan name|اسم الخطة',
      budget: '#Monthly operating limit|الميزانية الشهرية',
      newHeads: '#Additional animals|حيوانات إضافية',
      newArea: '#Additional acres|مساحة إضافية',
      revenue: '#Expected extra weekly revenue|الدخل الأسبوعي الإضافي',
      hours: '#Extra work hours per week|ساعات عمل إضافية أسبوعيا',
      cost: '#Other weekly expansion costs|تكاليف توسع أخرى',
    },
  ],
  purchase: [
    'Purchase drafts|مسودات الشراء',
    {
      name: 'Requested item|الصنف',
      day: '@Delivery due|تاريخ التوصيل',
      resource: '%any:Stock item|صنف المخزون',
      quantity: '#Quantity|الكمية',
      supplier: '?Preferred supplier|المورد',
      price: '#Estimated total|إجمالي التكلفة المقدرة',
      state: '!Draft,Requested,Dispatched,Received,Cancelled:Delivery status|حالة الشحنة',
      note: '?Budget reference|مرجع الميزانية',
    },
  ],
  lot: [
    'Harvest lots|دفعات الإنتاج',
    {
      name: 'Lot code|رمز الدفعة',
      day: '@Harvest date|تاريخ الحصاد',
      field: '%field:Source field|الحقل',
      amount: '#Harvest kg|وزن الحصاد',
      asset: '%asset:Stored at|المخزن',
      note: 'Destination or handoff|الوجهة',
    },
  ],
  cycle: [
    'Reuse & carbon|التدوير والكربون',
    {
      name: 'Material or activity|المادة أو النشاط',
      day: '@Date|التاريخ',
      field: '%field:Recipient field|الحقل',
      type: '!Manure,Crop residue,Compost,Fuel,Electricity:Material|المادة',
      amount: '#Quantity|الكمية',
      unit: '!kg,L,kWh:Unit|الوحدة',
      factor: '#kg CO₂e per unit|معامل الانبعاثات',
      saved: '#Estimated fertiliser cost avoided|توفير السماد المقدر',
      note: 'Source of factor and notes|مصدر المعامل والملاحظات',
    },
  ],
}
export function descriptor(s: string) {
  const mode = s[0],
    ix = mode === '%' || mode === '!' ? s.indexOf(':') : -1
  return {
    mode,
    label: ix > 0 ? s.slice(ix + 1) : '#@?~'.includes(mode) ? s.slice(1) : s,
    options: s.slice(1, ix),
  }
}
export function demoItems(day: string): Row[] {
  const d = (n: number) => moveDay(day, n)
  return [
    {
      id: 'operator',
      kind: 'staff',
      name: 'Noor',
      role: 'Field lead',
      capacity: 7,
      note: '06:00–13:00',
    },
    {
      id: 'stock',
      kind: 'staff',
      name: 'Sam',
      role: 'Herd manager',
      capacity: 6,
      note: 'Morning rounds',
    },
    {
      id: 'pump',
      kind: 'asset',
      name: 'East pump',
      type: 'Pump',
      state: 'Available',
      due: d(1),
      repair: 165,
      hours: 6,
      person: 'operator',
    },
    {
      id: 'store',
      kind: 'asset',
      name: 'Hay barn',
      type: 'Barn',
      state: 'Available',
      due: d(17),
      repair: 0,
      hours: 0,
    },
    {
      id: 'tank',
      kind: 'water',
      name: 'North reservoir',
      resource: 'water',
      asset: 'pump',
      price: 2.4,
      limit: 35,
      note: 'Tank daily rate covers the herd and yard only.',
    },
    {
      id: 'ration',
      kind: 'feeding',
      name: 'Pasture ration',
      group: 'Dairy herd',
      resource: 'hay',
      price: 0.32,
      note: 'Budget assumption per kg',
    },
    {
      id: 'east',
      kind: 'field',
      name: 'East meadow',
      location: 'East of pump house',
      crop: 'Alfalfa',
      acres: 2.5,
      planted: d(-45),
      harvest: d(22),
      water: 'tank',
      asset: 'pump',
      litres: 1800,
      interval: 2,
      next: d(1),
      soil: 'Sandy loam · dry top layer',
      yieldKg: 0,
    },
    {
      id: 'orchard',
      kind: 'field',
      name: 'Orchard row',
      location: 'North terrace',
      crop: 'Dates',
      acres: 1.5,
      planted: d(-420),
      harvest: d(47),
      water: 'tank',
      asset: 'pump',
      litres: 1200,
      interval: 3,
      next: d(2),
      soil: 'Mulched beds',
      yieldKg: 0,
    },
    {
      id: 'briefing',
      kind: 'work',
      name: 'Check pump pressure',
      day: d(0),
      person: 'operator',
      asset: 'pump',
      before: '',
      hours: 1,
      state: 'Planned',
    },
    {
      id: 'round',
      kind: 'work',
      name: 'Inspect east drip lines',
      day: d(1),
      person: 'operator',
      asset: 'pump',
      field: 'east',
      before: 'briefing',
      hours: 2,
      state: 'Planned',
    },
    {
      id: 'condition',
      kind: 'log',
      name: 'Dry edges',
      day: d(-1),
      type: 'Crop stress',
      field: 'east',
      amount: 0,
      unit: 'units',
      note: 'Leaf edges curling in the east row. Cause unknown.',
      state: 'Review',
    },
    {
      id: 'weather',
      kind: 'weather',
      name: 'Farm yard',
      day: d(0),
      temp: 31,
      rain: 0,
      note: 'Simulated · 06:30',
    },
    {
      id: 'budget',
      kind: 'budget',
      name: 'Farm budget',
      budget: 3400,
      newHeads: 10,
      newArea: 1,
      revenue: 360,
      hours: 14,
      cost: 110,
    },
    {
      id: 'order',
      kind: 'purchase',
      name: 'Pasture hay',
      day: d(5),
      resource: 'hay',
      quantity: 3600,
      price: 1152,
      supplier: 'Maple Field Supply',
      state: 'Dispatched',
      note: 'Scheduled load in inventory',
    },
  ].map((x) => ({ ...x, revision: 0 }))
}
export const presets: Record<string, Row> = {
  normal: { heat: 0, drought: 0, feed: 0, down: false, crop: false, expansion: false },
  heat: { heat: 20, drought: 0, feed: 15, down: false, crop: false, expansion: false },
  dry: { heat: 10, drought: 30, feed: 0, down: false, crop: false, expansion: false },
  price: { heat: 0, drought: 0, feed: 25, down: false, crop: false, expansion: false },
  repair: { heat: 0, drought: 0, feed: 0, down: true, crop: false, expansion: false },
  stress: { heat: 0, drought: 0, feed: 0, down: false, crop: true, expansion: false },
  grow: { heat: 0, drought: 0, feed: 0, down: false, crop: false, expansion: true },
}
export function validScenario(v: Row) {
  return (
    !!v &&
    ['heat', 'feed', 'drought'].every((k) => Number.isInteger(v[k]) && v[k] >= 0 && v[k] <= 100) &&
    ['expansion', 'down', 'crop'].every((k) => typeof v[k] === 'boolean') &&
    Object.keys(v).length === 6
  )
}
export type Snapshot = {
  day: string
  items: Row[]
  resources: Resource[]
  resourceRevision?: number
  animals: Row[]
  cash: Row[]
  currency: string
  tasks: Row[]
  gaps: Row[]
  demo: boolean
}
const sum = (items: Row[], fn: (r: Row) => number) => items.reduce((a, x) => a + fn(x), 0)
export function finance(s: Snapshot) {
  const accounts = s.cash.filter((c) => c.currency === s.currency)
  const month = s.day.slice(0, 7),
    prior = moveDay(month + '-01', -1).slice(0, 7)
  const ledger = (period: string) => {
    const rows = accounts.filter((x) => x.day.startsWith(period) && x.day <= s.day)
    const income =
      sum(
        rows.filter((x) => x.direction === 'Income'),
        (x) => x.amount,
      ) / 100
    const expenses: Record<string, number> = {}
    const margin = { crops: 0, livestock: 0 }
    for (const r of rows) {
      const amt = r.amount / 100
      if (r.direction === 'Expense') expenses[r.category] = r2((expenses[r.category] || 0) + amt)
      const zone =
        r.animal || ['Livestock', 'Feed', 'Veterinary'].includes(r.category)
          ? 'livestock'
          : ['Crops', 'Seed', 'Fertiliser', 'Irrigation'].includes(r.category)
            ? 'crops'
            : null
      if (zone) margin[zone] += r.direction === 'Income' ? amt : -amt
    }
    const spent = r2(Object.values(expenses).reduce((a, b) => a + b, 0))
    return {
      income: r2(income),
      spent,
      net: r2(income - spent),
      margin,
      expenses,
      largest: Object.entries(expenses).sort((a, b) => b[1] - a[1])[0],
      count: rows.length,
    }
  }
  return { now: ledger(month), then: ledger(prior), other: s.cash.length - accounts.length }
}
export function calculate(s: Snapshot, v: Row, strategy = 1) {
  const get = (k: string) => s.items.filter((i) => i.kind === k),
    fields = get('field'),
    assets = get('asset'),
    budget = get('budget')[0] || {},
    staff = get('staff')
  const acres = sum(fields, (f) => f.acres),
    heads = s.animals.length
  const fraction = v.expansion ? [0, 0.5, 1][strategy] : 0
  const extraHeads = Math.round((budget.newHeads || 0) * fraction)
  const extraArea = (budget.newArea || 0) * fraction
  const waterSaving = [0.1, 0, 0][strategy],
    feedSaving = [0, 0.05, 0][strategy]
  const missing: string[] = []
  if (!fields.length) missing.push('Field sizes and irrigation schedules')
  if (!get('water').length) missing.push('A water source linked to inventory')
  if (!get('feeding').length) missing.push('A feed price linked to inventory')
  if (!budget.budget) missing.push('Monthly operating limit')
  if (extraArea && !acres) missing.push('Baseline acreage for expansion')
  if (extraHeads && !heads) missing.push('Herd size for expansion')
  if (!staff.length) missing.push('Team capacity')
  const flows: Row[] = [],
    days = Array.from({ length: 7 }, (_, i) => ({
      day: moveDay(s.day, i),
      use: 0,
      stock: 0,
      short: 0,
      supplyGap: 0,
      blocked: 0,
      incoming: 0,
      irrigation: 0,
    }))
  let waterCost = 0,
    feedCost = 0,
    feedKg = 0,
    feedGap = 0,
    short = 0,
    water = 0
  const repair = v.down ? assets.find((a) => a.type === 'Pump') || assets[0] : null
  if (v.down && !repair) missing.push('Equipment register')
  // A saved outage and its simulation are the same event. Don't charge twice.
  const offline = assets.filter(
    (a) => a.id === repair?.id || ['Offline', 'Repair'].includes(a.state),
  )
  for (const a of offline)
    if (!a.hours) missing.push(a.name + ' · downtime unknown, full week assumed')
  const loss = (id: string, i: number) => {
    const a = offline.find((a) => a.id === id)
    return a ? Math.max(0, Math.min(1, ((a.hours || 168) - i * 24) / 24)) : 0
  }
  const linkedIds = new Set<string>()
  for (const item of [...get('water'), ...get('feeding')]) {
    const irrigation = item.kind === 'water'
    const res = s.resources.find((x) => x.id === item.resource)
    if (!res || res.unit !== (irrigation ? 'L' : 'kg') || linkedIds.has(res.id)) {
      missing.push(item.name + ' · check stock link and unit')
      continue
    }
    linkedIds.add(res.id)
    const supply = project(res, s.day, { days: 7, change: 0, delay: 0 })
    const linked = fields.filter((f) => f.water === item.id)
    if (supply.age && linked.length) missing.push(res.name + ' · recount after irrigation')
    if (supply.unconfirmed) missing.push(res.name + ' · reconcile past deliveries')
    const factor = irrigation ? 1 - v.drought / 100 : 1
    const opening = r2(supply.opening * factor)
    const reserve = r2(res.daily * res.reserve)
    let available = opening,
      need = 0,
      gap = 0,
      supplyGap = 0,
      blocked = 0
    let first = '',
      firstSupply = '',
      firstBlocked = '',
      below = ''
    const daily = []
    for (let i = 0; i < 7; i++) {
      const day = days[i].day
      const due = linked.filter((f) => day >= f.next && deltaDays(day, f.next) % f.interval === 0)
      const rate = (1 + (acres ? extraArea / acres : 0)) * (1 - waterSaving)
      const planned = sum(due, (f) => f.litres) * rate
      const routine = res.daily * (1 + (heads ? extraHeads / heads : 0))
      const raw = ((routine + planned) * (100 + v.heat)) / 100
      // Round physical litres up, tolerating only binary representation noise.
      const demand = irrigation ? Math.ceil(raw - Number.EPSILON * raw * 4) : r2(routine)
      const incoming = r2(supply.days[i].incoming * factor)
      available = r2(available + incoming)
      // A source pump affects the whole flow. A field-only fault affects that field alone.
      const sourceLoss = loss(item.asset, i)
      const affected =
        routine * sourceLoss +
        sum(due, (f) => f.litres * Math.max(sourceLoss, loss(f.asset, i))) * rate
      const unavailable =
        irrigation && routine + planned > 0
          ? Math.min(demand, r2((demand * affected) / (routine + planned)))
          : 0
      const delivered = Math.min(available, r2(demand - unavailable))
      const shortage = r2(demand - unavailable - delivered)
      const unmet = r2(shortage + unavailable)
      if (unmet > 0 && !first) first = day
      if (shortage > 0 && !firstSupply) firstSupply = day
      if (unavailable > 0 && !firstBlocked) firstBlocked = day
      gap = r2(gap + unmet)
      blocked = r2(blocked + unavailable)
      supplyGap = r2(supplyGap + shortage)
      available = r2(available - delivered)
      if (available < reserve && !below) below = day
      need += demand
      const fieldUse = irrigation ? r2((planned * (100 + v.heat)) / 100) : 0
      daily.push({
        day,
        demand,
        incoming,
        delivered,
        stock: available,
        shortage,
        blocked: unavailable,
        irrigation: fieldUse,
      })
      if (irrigation) {
        days[i].use += demand
        days[i].short = r2(days[i].short + unmet)
        days[i].supplyGap = r2(days[i].supplyGap + shortage)
        days[i].blocked = r2(days[i].blocked + unavailable)
        days[i].stock = r2(days[i].stock + available)
        days[i].incoming = r2(days[i].incoming + incoming)
        days[i].irrigation = r2(days[i].irrigation + fieldUse)
      }
    }
    if (irrigation) {
      water += need
      short += gap
      waterCost += (need * item.price) / 1000
    } else {
      feedKg += need
      feedGap += gap
      feedCost += need * item.price * (1 + v.feed / 100) * (1 - feedSaving)
    }
    flows.push({
      id: item.id,
      resource: res.id,
      name: item.name,
      unit: res.unit,
      opening,
      need: r2(need),
      gap,
      supplyGap,
      blocked,
      first,
      firstSupply,
      firstBlocked,
      below,
      reserve,
      lead: res.lead,
      available,
      daily,
    })
  }
  for (const f of fields)
    if (!get('water').find((x) => x.id === f.water)) missing.push(f.name + ' · irrigation link')
  const repairs = sum(offline, (a) => a.repair || 0)
  const operating = r2(waterCost + feedCost + repairs + (budget.cost || 0) * fraction)
  const revenue = r2((budget.revenue || 0) * fraction)
  const work =
    sum(
      get('work').filter((x) => x.state !== 'Done' && x.day <= days[6].day),
      (w) => w.hours,
    ) +
    (budget.hours || 0) * fraction
  const capacity = sum(staff, (p) => p.capacity) * 7
  return {
    days,
    acres,
    heads,
    extraArea,
    extraHeads,
    feedKg: r2(feedKg),
    water,
    feedCost: r2(feedCost),
    waterCost: r2(waterCost),
    feedGap: r2(feedGap),
    short: r2(short),
    operating,
    repair,
    repairs,
    work,
    capacity,
    revenue,
    net: r2(revenue - operating),
    flows,
    missing,
    budget: budget.budget,
    weather: get('weather')
      .filter((x) => x.day <= s.day)
      .sort((a, b) => b.day.localeCompare(a.day))[0],
    fields,
    assets,
    staff,
  }
}
export function radar(s: Snapshot, v: Row, strategy = 1) {
  const f = calculate(s, v, strategy),
    ledger = finance(s),
    r: Row[] = []
  function add(
    type: string,
    name: string,
    evidence: string,
    impact: string,
    action: string,
    missing: string,
    item = '',
    animal = '',
    quantity = 0,
  ) {
    r.push({
      key: type + '-' + (item || animal || type),
      type,
      name,
      evidence,
      impact,
      action,
      missing,
      item,
      animal,
      quantity,
    })
  }
  for (const x of f.flows) {
    if (x.supplyGap > 0) {
      const order = moveDay(x.firstSupply, -x.lead)
      add(
        'shortage',
        x.name,
        fmt(x.supplyGap) +
          ' ' +
          x.unit +
          ' needed by ' +
          x.firstSupply +
          (order < s.day ? ' · normal lead time is too long' : ' · arrange by ' + order),
        'The accessible stock may fall short.',
        'Check supply for ' + x.name,
        'Delivery timing, accessible quantity and reserves',
        x.id,
        '',
        x.supplyGap,
      )
      Object.assign(r[r.length - 1], { due: x.firstSupply, order })
    } else if (x.below) {
      add(
        'reserve',
        x.name,
        'Below ' + fmt(x.reserve) + ' ' + x.unit + ' on ' + x.below,
        'Routine reserve may be depleted.',
        'Review reserve for ' + x.name,
        'Actual stock and delivery dates',
        x.id,
      )
    }
    if (x.blocked > 0) {
      add(
        'access',
        x.name,
        fmt(x.blocked) + ' ' + x.unit + ' blocked from ' + x.firstBlocked,
        'Equipment limits delivery even with stock on hand.',
        'Check water access for ' + x.name,
        'Pump status and alternative supply routes',
        x.id,
      )
      r[r.length - 1].due = x.firstBlocked
    }
  }
  for (const g of s.gaps)
    add(
      'care',
      g.name,
      g.tag + ' · no follow-up on file for recent observations',
      'A follow-up could be missed.',
      'Review follow-up for ' + g.tag,
      'Confirmation from the care team',
      '',
      g.id,
    )
  if (
    v.heat ||
    f.weather?.temp >= Math.min(...s.items.filter((i) => i.kind === 'water').map((i) => i.limit))
  )
    add(
      'heat',
      'Heat exposure',
      v.heat ? 'Modelled water uplift +' + v.heat + '%' : f.weather.temp + ' °C · ' + f.weather.day,
      'Water needs may rise for livestock and crops.',
      'Check troughs, shade and irrigation',
      'Current conditions at animal and field level',
    )
  if (v.drought)
    add(
      'drought',
      'Water access',
      'Modelled supply reduction ' + v.drought + '%',
      'Reserves may be insufficient.',
      'Confirm available water',
      'Actual reservoir level',
    )
  for (const a of f.assets)
    if (a.due <= moveDay(s.day, 1) || a.state !== 'Available' || a.id === f.repair?.id)
      add(
        'service',
        a.name,
        a.id === f.repair?.id
          ? 'Simulated outage · ' + a.hours + ' h'
          : a.state + ' · service ' + a.due,
        'Dependent operations may be delayed.',
        'Check service for ' + a.name,
        'Return-to-service time',
        a.id,
      )
  for (const x of s.items) {
    if (x.kind === 'log' && x.state === 'Review')
      add(
        'observation',
        x.name,
        x.day + ' · ' + x.type + ' · ' + x.note,
        'A field issue may need attention.',
        'Review ' + x.name,
        'A qualified assessment',
        x.id,
      )
    if (x.kind === 'field') {
      if (
        !x.soil &&
        !s.items.some((l) => l.kind === 'log' && l.type === 'Soil' && l.field === x.id)
      )
        add(
          'soil',
          x.name,
          'No soil entry on file',
          'Nutrient planning lacks a baseline.',
          'Record soil condition for ' + x.name,
          'Dated soil observation',
          x.id,
        )
      if (v.crop)
        add(
          'crop',
          x.name,
          'Simulated concern · ' + x.crop,
          'Harvest timing may be affected.',
          'Inspect ' + x.name + ' and document signs',
          'Cause and extent remain unknown',
          x.id,
        )
      if (x.next <= moveDay(s.day, 1))
        add(
          'irrigation',
          x.name,
          x.next + ' · ' + fmt(x.litres) + ' L per cycle',
          'The next irrigation window is due.',
          'Check irrigation at ' + x.name,
          'Actual soil moisture and last run',
          x.id,
        )
    }
    if (x.kind === 'purchase' && x.day < s.day && !['Received', 'Cancelled'].includes(x.state))
      add(
        'late',
        x.name,
        'Due ' + x.day + ' · ' + x.state,
        'Stock may arrive late.',
        'Check delivery of ' + x.name,
        'The supplier’s revised ETA',
        x.id,
      )
    if (x.kind === 'work' && x.state !== 'Done' && x.day < s.day)
      add(
        'overdue',
        x.name,
        'Due ' + x.day,
        'Dependent work may slip.',
        'Review overdue task ' + x.name,
        'Current completion status',
        x.id,
      )
  }
  for (const task of s.tasks.filter((t) => !t.done && t.due < s.day))
    add(
      'task',
      task.title,
      'Due ' + task.due,
      'An open task has passed its due date.',
      'Review existing task ' + task.title,
      'Completion status',
      task.id,
    )
  for (const res of s.resources) {
    const p = project(res, s.day)
    if (p.unconfirmed)
      add(
        'delivery',
        res.name,
        p.unconfirmed + ' past loads excluded',
        'The count may be outdated.',
        'Reconcile ' + res.name,
        'Receipt dates',
        res.id,
      )
    if (p.press && !f.flows.some((x) => x.resource === res.id))
      add(
        'reserve',
        res.name,
        'Base reserve breached ' + p.press + ' · ' + p.daily + ' ' + p.unit + '/day',
        'The buffer may run out.',
        'Review reorder for ' + res.name,
        'Actual lead time',
        res.id,
        '',
        p.bridge || Math.ceil(p.daily * res.reserve),
      )
  }
  for (const person of f.staff) {
    for (const day of f.days) {
      const load = sum(
        s.items.filter(
          (i) =>
            i.kind === 'work' && i.state !== 'Done' && i.day === day.day && i.person === person.id,
        ),
        (i) => i.hours,
      )
      if (load > person.capacity) {
        add(
          'shift',
          person.name,
          day.day + ' · ' + fmt(load) + ' h assigned vs ' + fmt(person.capacity) + ' h available',
          'Some work may slip.',
          'Review assignments for ' + person.name,
          'Other duties and availability',
          person.id,
        )
        break
      }
    }
  }
  for (const field of fieldStats(s))
    if (!field.kg && field.remaining <= 3)
      add(
        'harvest',
        field.name,
        field.remaining + ' days to target · ' + field.crop,
        'Harvest or storage work may be due.',
        'Check harvest readiness at ' + field.name,
        'Actual maturity and storage capacity',
        field.id,
      )
  if (v.feed)
    add(
      'price',
      'Feed prices',
      'Modelled +' + v.feed + '% · ' + s.currency + ' ' + fmt(f.feedCost) + ' this week',
      'Operating costs could rise.',
      'Compare delivered feed quotes',
      'Current offer terms',
    )
  if (f.budget && ledger.now.spent + f.operating > f.budget)
    add(
      'budget',
      'Budget pressure',
      s.currency +
        ' ' +
        fmt(ledger.now.spent) +
        ' recorded + ' +
        fmt(f.operating) +
        ' modelled vs ' +
        fmt(f.budget),
      'A week of inputs would exceed the remaining budget.',
      'Review monthly budget',
      'Unrecorded costs and month-end timing',
    )
  if (f.work > f.capacity)
    add(
      'capacity',
      'Staff hours',
      f.work + ' h planned · ' + f.capacity + ' h available',
      'There may be a scheduling conflict.',
      'Review team capacity',
      'Shift and absence details',
    )
  return r
}
export function suggestions(s: Snapshot, v: Row, strategy = 1) {
  const risks = radar(s, v, strategy)
  const drafts = risks
    .filter((r) => r.type !== 'task' && r.type !== 'overdue')
    .map((r) => {
      const ref = s.items.find((x) => x.id === r.item)
      const asset = ref?.kind === 'asset' ? ref : s.items.find((x) => x.id === ref?.asset)
      const res = s.resources.find((x) => x.id === (ref?.resource || r.item))
      const open =
        r.type === 'shortage' &&
        res &&
        s.items.find(
          (x) =>
            x.kind === 'purchase' &&
            x.resource === res.id &&
            ['Draft', 'Requested'].includes(x.state),
        )
      const buy = !open && r.type === 'shortage' && r.quantity > 0
      return {
        ...r,
        ...(open
          ? {
              key: 'verify-' + open.id,
              evidence:
                r.evidence +
                ' · ' +
                open.state +
                ' ' +
                fmt(open.quantity) +
                ' ' +
                res!.unit +
                ' due ' +
                open.day,
            }
          : {}),
        buy,
        resource: res?.id || '',
        unit: res?.unit || '',
        title: open
          ? 'Review open request · ' + r.name
          : buy
            ? 'Draft request · ' + r.name
            : r.action,
        person: ref?.kind === 'staff' ? ref.id : asset?.person || '',
        asset: asset?.id || '',
        field: ref?.kind === 'field' ? ref.id : '',
        due: open
          ? s.day
          : r.due ||
            (r.type === 'service' && (ref?.state !== 'Available' || v.down)
              ? s.day
              : moveDay(s.day, 1)),
      }
    })
  if (!drafts.length && s.items.length)
    drafts.push({
      key: 'review',
      buy: false,
      title: 'Review weekly farm records',
      type: 'review',
      evidence: s.day,
      due: moveDay(s.day, 1),
      animal: '',
      person: '',
      asset: '',
      field: '',
      resource: '',
      unit: '',
    } as any)
  return drafts.slice(0, 36)
}
export function report(s: Snapshot, v: Row, strategy: number, ar = false) {
  const f = calculate(s, v, strategy),
    b = calculate(s, presets.normal),
    fin = finance(s),
    alerts = radar(s, v, strategy)
  return [
    ar ? 'هيردورا · تقرير المزرعة' : 'HERDORA ONE · Whole-farm report',
    s.day +
      ' – ' +
      moveDay(s.day, 6) +
      (s.demo ? ' · Fictional farm' : '') +
      ' · ' +
      ['Conservative', 'Balanced', 'Growth'][strategy],
    '',
    'Scenario assumptions',
    'Water demand +' +
      v.heat +
      '% · accessible supply −' +
      v.drought +
      '% · feed price +' +
      v.feed +
      '% · outage ' +
      (v.down ? 'on' : 'off') +
      ' · crop concern ' +
      (v.crop ? 'on' : 'off') +
      ' · expansion ' +
      (v.expansion ? 'on' : 'off'),
    [
      '10% irrigation efficiency target. No expansion.',
      '5% target feed discount. Half of requested expansion.',
      'List prices and full requested expansion.',
    ][strategy],
    'Herd and yard use comes from tank daily rates. Scheduled cycles add irrigation. Future deliveries are estimates. A simulated outage reduces throughput in proportion to hours offline.',
    'Water ' + fmt(f.water) + ' L vs ' + fmt(b.water) + ' L · unmet ' + fmt(f.short) + ' L',
    'Feed ' + fmt(f.feedKg) + ' kg · unmet ' + fmt(f.feedGap) + ' kg',
    'Modelled inputs and repairs ' +
      s.currency +
      ' ' +
      fmt(f.operating) +
      ' · change ' +
      fmt(r2(f.operating - b.operating)) +
      ' · extra revenue assumption ' +
      fmt(f.revenue),
    'Planned hours ' +
      f.work +
      ' / ' +
      f.capacity +
      ' · added animals ' +
      f.extraHeads +
      ' · extra acres ' +
      fmt(f.extraArea),
    'Recorded month-to-date cash flow ' +
      s.currency +
      ' ' +
      fmt(fin.now.net) +
      ' · ' +
      fin.now.count +
      ' entries',
    '',
    'Fields and inputs',
    ...fieldStats(s).map(
      (x) =>
        x.name +
        ' · ' +
        x.crop +
        ' · target in ' +
        x.remaining +
        ' days · ' +
        (x.perAcre ?? '—') +
        ' kg/acre · ' +
        (x.perM3 ?? '—') +
        ' kg/m³',
    ),
    ...f.flows.map(
      (x) =>
        x.name +
        ' · ' +
        fmt(x.need) +
        ' ' +
        x.unit +
        ' · stock shortfall ' +
        fmt(x.supplyGap) +
        ' ' +
        x.unit +
        ' · blocked ' +
        fmt(x.blocked) +
        ' ' +
        x.unit +
        ' · closing stock ' +
        fmt(x.available) +
        ' ' +
        x.unit,
    ),
    '',
    'Daily balance · demand / arrivals / closing stock / stock shortfall / blocked',
    ...f.flows.flatMap((x) =>
      x.daily.map((d: Row) =>
        [
          d.day,
          x.name,
          x.unit,
          ...[d.demand, d.incoming, d.stock, d.shortage, d.blocked].map(fmt),
        ].join(' · '),
      ),
    ),
    '',
    ...s.tasks.filter((x) => !x.done).map((x) => x.due + ' · ' + x.title),
    '',
    'Evidence and follow-up',
    ...alerts.map(
      (a) => a.name + ' · ' + a.evidence + ' — ' + a.action + '. Verify ' + a.missing + '.',
    ),
    ...s.items
      .filter((x) => ['work', 'purchase'].includes(x.kind))
      .map((x) =>
        [
          x.day,
          x.name,
          x.state,
          x.quantity
            ? fmt(x.quantity) + ' ' + (s.resources.find((r) => r.id === x.resource)?.unit || '')
            : '',
          x.note,
        ]
          .filter(Boolean)
          .join(' · '),
      ),
    '',
    'Inputs to check',
    ...f.missing,
    'Estimates cover linked inputs only. Check conditions and supplier quotes before acting.',
  ].join('\n')
}

// Use dated field observations only. A blank yield is a missing observation.
export function fieldStats(s: Snapshot) {
  return s.items
    .filter((x) => x.kind === 'field')
    .map((x) => {
      const logs = s.items.filter(
        (r) => r.kind === 'log' && r.field === x.id && r.day >= x.planted && r.day <= s.day,
      )
      const irrigated = sum(
        logs.filter((r) => r.type === 'Irrigation' && r.unit === 'L'),
        (r) => r.amount,
      )
      const lots = sum(
        s.items.filter(
          (r) => r.kind === 'lot' && r.field === x.id && r.day >= x.planted && r.day <= s.day,
        ),
        (r) => r.amount,
      )
      const kg = lots || x.yieldKg
      const remaining = deltaDays(x.harvest, s.day)
      return {
        id: x.id,
        name: x.name,
        crop: x.crop,
        remaining,
        kg,
        irrigated,
        perAcre: kg ? r2(kg / x.acres) : null,
        perM3: kg && irrigated ? r2((1000 * kg) / irrigated) : null,
        source: lots ? 'Harvest lots' : 'Field total',
        soil: x.soil || logs.find((r) => r.type === 'Soil')?.note,
      }
    })
}
