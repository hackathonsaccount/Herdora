import type { Row } from './common.ts'
import { moveDay } from './resources.ts'

// One latest closure per visible appointment. Reopened work remains open.
export function handoffs(rows: Row[], day: string) {
  const since = moveDay(day, -29)
  const result = (owner: string) => {
    const closed = rows.filter(
      (x) =>
        x.done &&
        (!owner || x.owner === owner) &&
        x.trail[0].created.slice(0, 10) >= since &&
        x.trail[0].created.slice(0, 10) <= day,
    )
    const reached = closed.filter((x) => x.outcome === 'Reached')
    const timely = reached.filter((x) => x.trail[0].created.slice(0, 10) <= x.due).length
    const retry = closed.filter((x) => x.trail.some((row: Row) => row.outcome === 'Retry'))
    return {
      closed: closed.length,
      reached: reached.length,
      timely,
      retry: retry.length,
      recovered: retry.filter((x) => x.outcome === 'Reached').length,
    }
  }
  const unplanned = rows.filter((x) => x.visit.status === 'Completed' && !x.revision).length
  const overdue = rows.filter((x) => x.group === 'Overdue').length
  const pending = rows.filter((x) => !x.done && x.revision && x.outcome === 'Retry').length
  return {
    since,
    all: result(''),
    desk: result('Desk'),
    vet: result('Vet'),
    unplanned,
    overdue,
    pending,
  }
}
