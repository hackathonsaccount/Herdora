// Keep stable draft IDs across retries, including the lost-acknowledgement case.
export function queuedStatus(item, roster) {
  const current = roster.find((r) => r.id === item.animal)
  if (!current) return 'Missing animal'
  if (item.fieldTag && current.tag !== item.fieldTag) return 'Tag changed'
  if (!item.fieldTag && item.label !== current.label) return 'Check original label'
  return ''
}
export function sameAccount(saved, remote) {
  return remote.me.id === saved.owner && (!saved.actor || remote.me.actor === saved.actor)
}
export function retryDelay(n) {
  return Math.min(90000, 2000 * Math.pow(2, Math.max(0, n)))
}
export async function flushQueue(session, data, submit, persist) {
  if (!sameAccount(session, data))
    throw Error('Sign in with the original account and farm to sync.')
  let current = session,
    sent = 0
  for (const item of session.queue) {
    if (queuedStatus(item, data.roster)) continue
    const { label, ...note } = item
    const ack = await submit({
      ...note,
      owner: session.owner,
      fieldActor: session.actor || data.me.actor,
      action: 'record',
      kind: 'Observation',
    })
    if (!ack?.ok || !ack.id) throw Error('Waiting for confirmation from the farm.')
    current = { ...current, queue: current.queue.filter((x) => x.draft !== item.draft) }
    await persist(current)
    sent++
  }
  const final = {
    ...current,
    actor: data.me.actor,
    roster: data.roster,
    farm: data.farm.name,
    synced: Date.now(),
  }
  await persist(final)
  return { sent, pending: final.queue.length }
}
