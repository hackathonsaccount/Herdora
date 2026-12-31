import type { Point } from './insights.ts'
import type { Row } from './common.ts'
export const nearby = [
  'Veterinary clinic',
  'Animal hospital',
  'Feed supplier',
  'Farm supply store',
  'Livestock market',
  'Veterinary laboratory',
  'Agricultural equipment',
]
export async function mapbox(token: string | undefined, p: Row, point: Point) {
  if (!token?.startsWith('pk.')) return { status: 'unconfigured' }
  if (p.service === 'open') return { status: 'ready', token }
  const at = [point[1], point[0]].join(',')
  let path = ''
  if (p.service === 'still') {
    const style = (
      {
        Satellite: 'satellite-streets-v12',
        Outdoors: 'outdoors-v12',
        Streets: 'streets-v12',
      } as Record<string, string>
    )[p.mode]
    if (
      typeof style !== 'string' ||
      ![p.width, p.height, p.zoom].every(Number.isInteger) ||
      p.width < 60 ||
      p.height < 60 ||
      p.width > 1280 ||
      p.height > 1280 ||
      p.zoom < 2 ||
      p.zoom > 19
    )
      return { status: 'invalid' }
    path =
      'styles/v1/mapbox/' +
      style +
      '/static/' +
      at +
      ',' +
      p.zoom +
      '/' +
      p.width +
      'x' +
      p.height +
      '?attribution=true'
  } else if (p.service === 'places' && nearby.includes(p.query))
    path =
      'search/searchbox/v1/forward?' +
      new URLSearchParams({ q: p.query, limit: '6', types: 'poi', proximity: at })
  else if (p.service === 'find' && typeof p.query === 'string' && p.query.trim().length >= 2)
    path =
      'search/geocode/v6/forward?' +
      new URLSearchParams({ q: p.query.slice(0, 130), limit: '5', autocomplete: 'false' })
  else if (
    p.service === 'directions' &&
    Array.isArray(p.to) &&
    p.to.length === 2 &&
    p.to.every(Number.isFinite) &&
    Math.abs(p.to[0]) <= 85 &&
    Math.abs(p.to[1]) <= 180
  )
    path =
      'directions/v5/mapbox/driving/' +
      at +
      ';' +
      p.to[1] +
      ',' +
      p.to[0] +
      '?geometries=geojson&overview=simplified&steps=true'
  else return { status: 'invalid' }
  try {
    const r = await fetch(
      'https://api.mapbox.com/' + path + '&access_token=' + encodeURIComponent(token),
      { redirect: 'error', signal: AbortSignal.timeout(10500) },
    )
    if (!r.ok)
      return {
        status:
          r.status === 429
            ? 'quota'
            : r.status === 401 || r.status === 403
              ? 'access_denied'
              : 'unavailable',
      }
    if (p.service === 'still') {
      const type = r.headers.get('Content-Type')?.split(';')[0]
      if (type !== 'image/png' && type !== 'image/jpeg') return { status: 'unavailable' }
      const bytes = new Uint8Array(await r.arrayBuffer())
      if (bytes.length > 2400000) return { status: 'unavailable' }
      let buf = ''
      for (let i = 0; i < bytes.length; i += 8192)
        buf += String.fromCharCode(...bytes.subarray(i, i + 8192))
      return { status: 'ready', image: 'data:' + type + ';base64,' + btoa(buf) }
    }
    const j = await r.json()
    if (p.service === 'directions') {
      const t = j.routes?.[0]
      if (!t) return { status: 'no_results' }
      return {
        status: 'ready',
        route: {
          km: Math.round(t.distance / 100) / 10,
          minutes: Math.ceil(t.duration / 60),
          points: t.geometry.coordinates.map(([x, y]: number[]) => [y, x]),
          steps: t.legs[0]?.steps?.map((s: Row) => s.maneuver.instruction).slice(0, 80),
        },
      }
    }
    return {
      status: 'ready',
      places: (j.features || []).map((v: Row) => ({
        name: v.properties.name,
        address: v.properties.full_address || v.properties.place_formatted,
        point: [v.geometry.coordinates[1], v.geometry.coordinates[0]],
      })),
    }
  } catch {
    return { status: 'unavailable' }
  }
}
export async function weather(point: Point) {
  const q = new URLSearchParams({ lat: point[0].toFixed(2), lon: point[1].toFixed(2) })
  try {
    const r = await fetch('https://api.met.no/weatherapi/locationforecast/2.0/compact?' + q, {
      headers: {
        'User-Agent': 'HerdoraAtlas/11 https://herdora.muhammad-har-7613.chatgpt.site/contact',
      },
      redirect: 'error',
      signal: AbortSignal.timeout(8500),
    })
    if (!r.ok) return
    const j = await r.json(),
      p = j.properties
    const hours = p.timeseries
      .filter(
        (t: Row) =>
          Date.parse(t.time) > Date.now() - 3600000 &&
          Date.parse(t.time) < Date.now() + 24 * 3600000 &&
          t.data.next_1_hours,
      )
      .slice(0, 24)
    if (!hours.length || !Number.isFinite(Date.parse(p.meta.updated_at))) return
    const temps = hours.map((x: Row) => x.data.instant.details.air_temperature)
    const rain = hours.reduce(
      (n: number, x: Row) => n + x.data.next_1_hours.details.precipitation_amount,
      0,
    )
    if (!temps.every(Number.isFinite) || !Number.isFinite(rain)) return
    return {
      min: Math.min(...temps),
      max: Math.max(...temps),
      rain: Math.round(rain * 10) / 10,
      hours: hours.length,
      at: p.meta.updated_at,
      start: hours[0].time,
      expires: Math.max(Date.parse(r.headers.get('Expires') || '') || 0, Date.now() + 3600000),
    }
  } catch {
    return
  }
}
