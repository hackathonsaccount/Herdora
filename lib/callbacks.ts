import type { Row } from './common.ts'

// Both reading and writing require an explicit office assignment and an active
// scheduling membership. Never read the clinical record to populate this list.
export const officeVisits = `
FROM appointments a
JOIN appointment_practices l ON l.appointment=a.id
JOIN staff s ON s.practice=l.practice AND s.vet=a.vet AND s.permission='Scheduling'
JOIN users p ON p.id=l.practice AND p.state IN ('Active','Demo')
JOIN users v ON v.id=a.vet AND v.state IN ('Verified','Demo') AND v.scope=p.scope
WHERE (l.practice=? OR a.vet=?)
AND a.status IN ('Requested','Rescheduled','Confirmed','Completed')
AND NOT EXISTS (SELECT 1 FROM access_withdrawals w WHERE w.appointment=a.id)
AND NOT EXISTS (SELECT 1 FROM consent_limits t WHERE t.appointment=a.id AND t.until_day<date('now'))`

export function callbackRows(appointments: Row[], access: Row[], history: Row[], day: string) {
  const visits = new Map(appointments.map((a) => [a.id, a]))
  const events = new Map<string, Row[]>()
  for (const row of history) {
    const list = events.get(row.appointment) || []
    list.push(row)
    events.set(row.appointment, list)
  }
  return access
    .flatMap(({ appointment }) => {
      const visit = visits.get(appointment)
      if (!visit) return []
      const trail = events.get(appointment) || []
      const last = trail[0]
      const done = ['Reached', 'Closed'].includes(last?.outcome)
      const due = last?.due || ''
      const group = !last
        ? 'Unplanned'
        : done
          ? 'Done'
          : due < day
            ? 'Overdue'
            : due === day
              ? 'Today'
              : 'Later'
      return [
        {
          visit,
          trail,
          revision: last?.revision || 0,
          owner: last?.owner || 'Desk',
          due,
          group,
          done,
          outcome: last?.outcome || '',
        },
      ]
    })
    .sort((a, b) => {
      const rank = ['Overdue', 'Today', 'Later', 'Unplanned', 'Done']
      return (
        rank.indexOf(a.group) - rank.indexOf(b.group) ||
        a.due.localeCompare(b.due) ||
        a.visit.start.localeCompare(b.visit.start)
      )
    })
}
