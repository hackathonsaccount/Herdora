export type Row = Record<string, any>
export const today = (delta = 0) =>
  new Date(Date.now() + delta * 86400000).toISOString().slice(0, 10)
export const dateLabel = (day: string) =>
  day
    ? new Date(day.slice(0, 10) + 'T12:00Z').toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : '—'
export const timeLabel = (start: string) =>
  new Date(start).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  })
export const prices: Row = {
  Starter: 19,
  Growth: 49,
  Professional: 99,
  Practice: 79,
  Commission: 10,
  Supplier: 59,
  Vet: 29,
  MarketFee: 3,
}
export const productTypes = ['Feed', 'Equipment', 'Farm supplies', 'Services']
export const defaultHours = {
  hours: '08:00, 09:00, 11:00, 13:00, 16:00',
  days: '1,2,3,4,5',
  blocked: '',
  capacity: 5,
}
export const statuses = ['Healthy', 'Needs attention', 'Monitoring', 'Unassessed']
export const types = [
  'Observation',
  'Vaccination',
  'Treatment',
  'Breeding',
  'Weight',
  'Feeding',
  'Intake',
]
export function slots(v: Row, busy: string[]) {
  const p = { ...defaultHours, ...v.profile },
    list: string[] = []
  for (let i = 0; i < 31; i++) {
    const day = today(i)
    if (!p.days.includes(String(new Date(day).getUTCDay())) || p.blocked.includes(day)) continue
    if (busy.filter((s) => s.startsWith(day)).length >= Number(p.capacity)) continue
    for (const hour of p.hours
      .split(',')
      .map((h: string) => h.trim())
      .sort()) {
      const slot = day + 'T' + hour + ':00.000Z'
      if (Date.parse(slot) > Date.now() && !busy.includes(slot)) list.push(slot)
    }
  }
  return [...new Set(list)]
}
export const dueRecords = (records: Row[]) =>
  records
    .filter((r) => r.due && !records.some((s) => s.notes.closes === r.id))
    .sort((a, b) => a.due.localeCompare(b.due))
export const intakeQuestions = [
  'What have you noticed?',
  'When did you first notice the change?',
  'Has appetite or behaviour changed?',
  'Has water intake changed?',
  'Can the animal move normally?',
  'Have you noticed any other symptoms?',
  'Have you contacted a vet or taken any action?',
]
export function intakeSummary(animal: Row, answers: string[]) {
  return [
    animal.name + ' · ' + animal.tag,
    ...[
      'Concern',
      'Onset',
      'Appetite or behaviour',
      'Water intake',
      'Movement',
      'Other signs',
      'Actions taken',
    ].map((label, i) => label + ': ' + answers[i]),
    'For professional veterinary review.',
  ].join('\n')
}
export const agendaStatuses = ['Requested', 'Confirmed', 'Rescheduled']
export const ended = ['Cancelled', 'Declined', 'No-show']
