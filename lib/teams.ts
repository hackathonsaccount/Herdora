import type { Actions } from './one.ts'
import type { Row } from './common.ts'
export async function farmsFor(c: Pick<Actions, 'uid' | 'actor' | 'access' | 'all'>) {
  const { uid, actor, access, all } = c
  const farms = await all(
    "SELECT f.name,f.owner,CASE WHEN f.owner=? THEN 'Owner' ELSE a.access END access,COALESCE(a.status,'Active') status FROM farms f JOIN users u ON u.id=f.owner LEFT JOIN farm_members a ON a.farm=f.owner AND a.actor=? WHERE u.state='Active' AND (f.owner=? OR a.status IN ('Active','Invited')) ORDER BY f.rowid",
    actor,
    actor,
    actor,
  )
  const members =
    access === 'Owner'
      ? await all(
          "SELECT m.actor,m.status,m.access,u.name FROM farm_members m JOIN users u ON u.id=m.actor WHERE m.farm=? AND m.access<>'Owner' AND m.status<>'Revoked'",
          uid,
        )
      : []
  return { farms, members, access }
}
export async function teamActions(c: Actions, p: Row, select: (farm: string) => Promise<Response>) {
  const { first, q, add, commit, event, id, uid, actor, access, role, scope, required, one, me } = c
  const check: Actions['check'] = c.check
  check(role === 'farmer' && !scope, 'Use a registered farmer account.')
  if (p.action === 'farmSelect' || p.action === 'farmAccept') {
    const farm = required(p.farm),
      accept = p.action === 'farmAccept'
    if (farm !== actor) {
      const member = await first(
        "SELECT m.* FROM farm_members m JOIN users u ON u.id=m.farm WHERE m.actor=? AND m.farm=? AND u.state='Active'",
        actor,
        farm,
      )
      check(member && member.status === (accept ? 'Invited' : 'Active'))
      if (accept) {
        add(
          q(
            "UPDATE farm_members SET status='Active' WHERE actor=? AND farm=? AND status='Invited'",
            actor,
            farm,
          ),
          event('Farm invitation accepted', farm),
        )
        return commit()
      }
    } else check(!accept)
    await event('Selected farm', farm).run()
    return select(farm)
  }
  check(access === 'Owner', 'Only the farm owner can manage members.')
  if (p.action === 'farmCreate') {
    const key = id(),
      title = required(p.name, 90)
    const count = await first(
      "SELECT count(*) n FROM farm_members WHERE actor=? AND access='Owner'",
      actor,
    )
    check(count && count.n < 20, 'Farm limit reached.')
    add(
      q(
        "INSERT INTO users(id,name,role,profile) VALUES(?,?,'farmer',?)",
        key,
        title,
        JSON.stringify({
          additionalFarm: true,
          zone: me.profile.zone || 'UTC',
          currency: me.profile.currency || 'USD',
        }),
      ),
      q(
        'INSERT INTO farms VALUES(?,?,?,?,?,0)',
        key,
        title,
        required(p.location, 100),
        required(p.country, 80),
        one(p.species, ['Cattle', 'Sheep', 'Cattle & Sheep', 'Goats', 'Poultry', 'Mixed']),
      ),
      q("INSERT INTO groups_(owner,name) VALUES(?,'Main herd')", key),
      q("INSERT INTO farm_members VALUES(?,?,'Owner','Active')", key, actor),
      event('Farm created', key),
    )
    return commit({ id: key })
  }
  if (p.action === 'farmInvite') {
    const target = await first(
      "SELECT id FROM users WHERE email=? COLLATE NOCASE AND role='farmer' AND scope='' AND state='Active'",
      required(p.email),
    )
    check(
      target && target.id !== actor && target.id !== uid,
      'Use another registered farmer’s email.',
    )
    const prior = await first(
      'SELECT status FROM farm_members WHERE farm=? AND actor=?',
      uid,
      target.id,
    )
    check(!prior || prior.status === 'Revoked', 'This account has already been invited.')
    add(
      q(
        "INSERT INTO farm_members VALUES(?,?,?,'Invited') ON CONFLICT(farm,actor) DO UPDATE SET status='Invited',access=excluded.access WHERE status='Revoked'",
        uid,
        target.id,
        one(p.access, ['Manager', 'Worker']),
      ),
      event('Farm invitation created', uid + ' / ' + target.id),
    )
    return commit()
  }
  const member = await first(
    "SELECT * FROM farm_members WHERE farm=? AND actor=? AND access!='Owner' AND status!='Revoked'",
    uid,
    required(p.member),
  )
  check(member)
  const level = one(p.access, ['Worker', 'Manager', 'Revoke'])
  add(
    q(
      "UPDATE farm_members SET status=?,access=? WHERE actor=? AND farm=? AND access!='Owner'",
      level === 'Revoke' ? 'Revoked' : member.status,
      level === 'Revoke' ? member.access : level,
      member.actor,
      uid,
    ),
    q(
      'DELETE FROM sessions WHERE principal=? AND id IN (SELECT session FROM farm_focus WHERE farm=?)',
      member.actor,
      uid,
    ),
    event('Farm access · ' + level, uid + ' / ' + member.actor),
  )
  return commit()
}
