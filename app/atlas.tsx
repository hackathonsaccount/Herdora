import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  LocateFixed,
  MapPin,
  Plus,
  Undo2,
  ChevronRight,
  CloudSun,
  ExternalLink,
  Check,
} from 'lucide-react'
import { A, useApp } from './ui'
import {
  areas,
  cities,
  colour,
  goals,
  hectares,
  markers,
  selected,
  validPoint,
  validPolygon,
  distance,
  regions,
  type Point,
  type Feature,
  type Profile,
  type Place,
} from '../lib/insights'
import { MapLayer, LayerPicker, Directory } from './map-layers'
import type { Row } from '../lib/common'

const pair = (ll: L.LatLng): Point => [+ll.lat.toFixed(6), +ll.lng.toFixed(6)]
const color = (k: string) => colour[markers.indexOf(k)]
const areaLabel = (f: Feature, imperial: boolean) =>
  f.points.length < 3
    ? ''
    : (hectares(f.points) * (imperial ? 2.47105 : 1)).toFixed(2) + (imperial ? ' acres' : ' ha')
function Plot({
  site,
  draw,
  hide,
  base,
  load,
  shown,
  move,
  pick,
  add,
  imperial,
  focus,
  recenter,
}: {
  site: Place
  draw?: Feature
  hide: string[]
  base: Row
  load: (v: Row) => Promise<Row | undefined>
  shown?: Row
  move?: (p: Point) => void
  pick: (f: Feature) => void
  add: (p: Point) => void
  imperial: boolean
  focus?: Feature
  recenter: number
}) {
  const el = useRef<HTMLDivElement>(null),
    map = useRef<L.Map | null>(null),
    refs = useRef({ add, pick, draw })
  refs.current = { add, pick, draw }
  const [level, setLevel] = useState(16)
  useEffect(() => {
    const m = (map.current = L.map(el.current!, {
      zoomAnimation: false,
      markerZoomAnimation: false,
      scrollWheelZoom: false,
      minZoom: 3,
      maxZoom: 20,
      attributionControl: false,
    }).setView(site.center, 16))
    const resize = new ResizeObserver(() => m.invalidateSize())
    resize.observe(el.current!)
    m.on('click', (e) => {
      if (refs.current.draw) refs.current.add(pair(e.latlng))
    })
    m.on('zoomend', () => setLevel(m.getZoom()))
    L.control.scale({ imperial: true, metric: true }).addTo(m)
    return () => {
      resize.disconnect()
      m.remove()
      map.current = null
    }
  }, [])
  useEffect(() => {
    const m = map.current!
    if (site.features.length && recenter === 0)
      m.fitBounds(L.latLngBounds([site.center, ...site.features.flatMap((f) => f.points)]), {
        padding: [32, 38],
        maxZoom: 17,
      })
    else m.setView(site.center, 16)
  }, [site.id, site.center.join(','), recenter])

  useEffect(() => {
    const m = map.current!
    if (!shown) return
    const group = L.layerGroup().addTo(m)
    const title = document.createElement('span')
    title.textContent = shown.name
    L.circleMarker(shown.point, { color: '#fff', radius: 10, fillOpacity: 1, fillColor: '#bf4228' })
      .bindTooltip(title, { permanent: true, direction: 'top' })
      .addTo(group)
    if (shown.route)
      L.polyline(shown.route.points, { color: '#3656cf', weight: 5, interactive: false }).addTo(
        group,
      )
    m.fitBounds(L.latLngBounds(shown.route?.points || [shown.point]), {
      maxZoom: 16,
      padding: [30, 60],
    })
    return () => {
      group.remove()
    }
  }, [shown])
  useEffect(() => {
    const m = map.current!,
      layers = L.layerGroup().addTo(m)
    L.circleMarker(site.center, {
      color: '#fff',
      radius: 6,
      fillColor: '#133e31',
      fillOpacity: 1,
      interactive: false,
    }).addTo(layers)
    for (const f of [
      ...site.features.filter((f) => f.id !== draw?.id && !hide.includes(f.kind)),
      ...(draw ? [draw] : []),
    ]) {
      if (!f.points.length) continue
      const active = f.id === focus?.id || f.id === draw?.id
      const base = {
        color: color(f.kind),
        weight: active ? 4 : 2,
        fillOpacity: f.points.length === 1 ? 1 : 0.24,
        bubblingMouseEvents: false,
        interactive: !draw,
      }
      const poly = markers.indexOf(f.kind) < 2
      const layer = poly
        ? L.polygon(f.points, { ...base, dashArray: f.kind === 'Boundary' ? '8 5' : '' })
        : L.circleMarker(f.points[0], {
            ...base,
            weight: active ? 5 : 3,
            radius: active ? 11 : 8,
            color: '#fff',
            fillColor: base.color,
          })
      layer.addTo(layers)
      if (!draw) layer.on('click', () => refs.current.pick(f))
      if (draw === f && poly)
        for (const pt of f.points)
          L.circleMarker(pt, { ...base, radius: 4, fillOpacity: 1 }).addTo(layers)
      const label = document.createElement('span')
      label.textContent = (f.name || f.kind) + ' ' + areaLabel(f, imperial)
      if (f.kind !== 'Boundary' || active)
        layer.bindTooltip(label, {
          permanent: active || (!draw && level >= 15 && site.features.length < 12),
          direction: poly ? 'center' : 'top',
          offset: [0, poly ? 0 : -10],
        })
    }
    return () => {
      layers.remove()
    }
  }, [site, draw, hide, focus, level, imperial])
  return (
    <div className={'plotbox ' + (base.token ? 'withgl' : '')}>
      {base.token && map.current && (
        <MapLayer load={load} token={base.token} leaf={map.current} mode={base.mode} />
      )}
      <div
        className={'fieldplot ' + (draw ? 'plotedit' : '')}
        ref={el}
        role="region"
        aria-label="Farm map. Pan to explore, plus and minus to zoom. Use the centre button to place a point."
      />
      <b className="plotbadge">
        {base.mode || 'Private plan'} · z{level}
      </b>
      {move && !draw && !shown && (
        <>
          <i className="crosspin" aria-hidden="true">
            +
          </i>
          <button
            className="btn primary pointbtn"
            onClick={() => move(pair(map.current!.getCenter()))}
          >
            Set farm centre here
          </button>
        </>
      )}
      {draw && (
        <>
          <i className="crosspin" aria-hidden="true">
            +
          </i>
          <button
            className="btn primary pointbtn"
            onClick={() => add(pair(map.current!.getCenter()))}
          >
            Place at centre
          </button>
        </>
      )}
    </div>
  )
}
const external = { target: '_blank', rel: 'noreferrer' }
export function WeatherSource({ wx }: { wx: Row }) {
  return (
    <small>
      Forecast summary from{' '}
      <a {...external} href="https://www.met.no/en">
        MET Norway
      </a>{' '}
      ·{' '}
      <a {...external} href="https://creativecommons.org/licenses/by/4.0/">
        CC BY 4.0
      </a>{' '}
      · issued {new Date(wx.at).toLocaleString()}
    </small>
  )
}
function Regional({ site, imperial }: { site: Place; imperial: boolean }) {
  const { d, run, busy, flash } = useApp(),
    wx = d.v11.weather
  const temp = (n: number) => (imperial ? Math.round(n * 1.8 + 32) + '°F' : n + '°C')
  return (
    <section className="ncard regional">
      <span className="nlabel">
        <CloudSun size={17} /> {areas[site.region][0]} · {site.area}
      </span>
      <h2>{wx ? temp(wx.min) + ' to ' + temp(wx.max) : 'Plan for your area'}</h2>
      {wx && (
        <>
          <b>
            {imperial ? (wx.rain / 25.4).toFixed(2) + ' in' : wx.rain + ' mm'} rain · {wx.hours}{' '}
            hours from {new Date(wx.start).toLocaleString()}
          </b>
          <WeatherSource wx={wx} />
        </>
      )}
      <p>
        {wx?.max >= 32
          ? 'Warm conditions forecast. Check shade, water access and timing of outdoor work.'
          : wx?.rain >= 10
            ? 'Check access routes and drainage before outdoor work.'
            : areas[site.region][5]}
      </p>
      {!wx && d.whole.owner && (
        <>
          <small>
            Send coordinates rounded to two decimals to MET Norway. Forecasts are cached for at
            least an hour.
          </small>
          <button
            className="btn secondary"
            disabled={busy}
            onClick={async () => {
              const r = await run('forecast11', {
                site: site.id,
                point: site.center,
                share: true,
                confirm: true,
              })
              if (r && !r.weather)
                flash(
                  r.status === 'quota'
                    ? 'Daily limit reached.'
                    : 'Forecast unavailable. Try again later.',
                )
            }}
          >
            Share area & get forecast
          </button>
        </>
      )}
    </section>
  )
}
const options = (list: string[]) => list.map((x) => <option key={x}>{x}</option>)
const uid = () => crypto.randomUUID()
export default function Atlas() {
  const { d, run, busy, flash } = useApp(),
    saved: Profile = d.v11.atlas,
    owner = d.whole.owner
  const [p, set] = useState(saved),
    [draw, edit] = useState<Feature>(),
    [focus, pick] = useState<Feature>(),
    [hide, filter] = useState<string[]>([]),
    [base, setBase] = useState<Row>({}),
    [shown, preview] = useState<Row>(),
    [count, plus] = useState(
      Number(d.v11.usage.find((x: Row) => x.service === 'maps')?.total || 0),
    ),
    [query, find] = useState(''),
    [centre, reset] = useState(0),
    [lat, x] = useState(''),
    [lng, y] = useState(''),
    [editing, configure] = useState(!saved.sites.length)
  const [baseline, setBaseline] = useState(() => JSON.stringify(saved))
  const site = selected(p),
    imperial = p.units === 'Imperial',
    dirty = JSON.stringify(p) !== baseline
  const groups: string[] = d.groups,
    items: Row[] = d.whole.items
  function change(v: Partial<Place>) {
    set({ ...p, sites: p.sites.map((a) => (a === site ? { ...a, ...v } : a)) })
  }
  function clear() {
    pick(undefined)
    edit(undefined)
    setBase({})
    preview(undefined)
    reset(0)
    find('')
    x('')
    y('')
  }
  function locate(c: Point, area?: string, region?: string) {
    if (!validPoint(c))
      return flash('Enter latitude from −85 to 85 and longitude from −180 to 180.')
    if (site?.features.some((f) => f.points.some((v) => distance(v, c) >= 100)))
      return flash('Add a separate site for a distant location.')
    change({ center: c, ...(area ? { area, region } : {}) })
    x('')
    y('')
    reset((n) => n + 1)
    preview(undefined)
  }
  async function load(v: Row) {
    const r = await run('atlasMap', { point: site?.center, ...v, share: true, confirm: true })
    if (r && r.status !== 'quota') plus((n) => n + 1)
    if (r && r.status !== 'ready')
      flash(
        r.status === 'quota'
          ? 'Map request limit reached. Private plan still works.'
          : r.status === 'no_results'
            ? 'No driving route found.'
            : 'Mapbox unavailable. Try the private plan.',
      )
    return r
  }
  function layers(x: Row) {
    setBase(x)
    if (!x.token) {
      preview(undefined)
      reset((n) => n + 1)
    }
  }
  function display(x?: Row) {
    preview(x)
    if (!x) reset((n) => n + 1)
    document.querySelector('.plotbox')?.scrollIntoView({ block: 'center' })
  }
  function create() {
    const town =
      !p.sites.length &&
      Object.keys(cities).find((k) => k.toLowerCase() === d.farm.location?.trim().toLowerCase())
    const region =
      (town && cities[town][2]) ||
      regions[
        String(d.farm.country || '')
          .trim()
          .toLowerCase()
      ] ||
      'Other'
    const a = areas[region],
      id = uid()
    clear()
    configure(true)
    set({
      ...p,
      selected: id,
      sites: [
        ...p.sites,
        {
          id,
          name: p.sites.length ? 'Site ' + (p.sites.length + 1) : d.farm.name,
          area: town || '',
          region,
          center: town ? [cities[town][0], cities[town][1]] : [a[1], a[2]],
          features: [],
        },
      ],
    })
  }
  function add(q: Point) {
    if (!draw || !site) return
    if (!validPoint(q) || distance(q, site.center) >= 100)
      return flash('Place the point within 100 km of the farm centre.')
    edit({ ...draw, points: markers.indexOf(draw.kind) < 2 ? [...draw.points, q] : [q] })
  }
  function finish() {
    if (!site || !draw) return
    if (!draw.name.trim() || !draw.points.length)
      return flash('Name your feature and place it on the map.')
    if (markers.indexOf(draw.kind) < 2 && !validPolygon(draw.points))
      return flash('Use three or more corners without crossing the boundary.')
    change({ features: [...site.features.filter((x) => x.id !== draw.id), draw] })
    pick(draw)
    edit(undefined)
  }
  async function save() {
    if (p.sites.some((s) => !s.area.trim() || !s.name.trim()))
      return flash('Enter a site name and area, then confirm its centre.')
    const r = await run('saveAtlas', { profile: p, confirm: true }, undefined, 'Farm plan saved')
    if (r) {
      const committed = { ...p, revision: p.revision + 1 }
      set(committed)
      setBaseline(JSON.stringify(committed))
      configure(false)
    }
  }
  return (
    <div className="h11">
      <div className="spread">
        <div>
          <span className="nlabel">HERDORA Atlas</span>
          <h1>Farm map</h1>
        </div>
        <div className="nrow">
          {p.sites.length > 0 && (
            <select
              aria-label="Selected site"
              disabled={!!draw}
              value={p.selected}
              onChange={(e) => {
                clear()
                configure(false)
                set({ ...p, selected: e.target.value })
              }}
            >
              {p.sites.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          )}
          {owner && p.sites.length < 8 && (
            <button className="btn secondary" disabled={!!draw} onClick={create}>
              <Plus size={16} />
              Add site
            </button>
          )}
        </div>
      </div>
      {owner && (
        <details open={editing} onToggle={(e) => configure(e.currentTarget.open)} className="ncard">
          <summary>{site ? 'Site details & preferences' : 'Set up your farm'}</summary>
          <div className="nfields">
            <label>
              Main goal
              <select value={p.goal} onChange={(e) => set({ ...p, goal: e.target.value })}>
                {options(goals)}
              </select>
            </label>
            <label>
              Home view
              <select value={p.mode} onChange={(e) => set({ ...p, mode: e.target.value })}>
                {options(['Simple', 'Advanced'])}
              </select>
            </label>
            <label>
              Map & forecast units
              <select value={p.units} onChange={(e) => set({ ...p, units: e.target.value })}>
                {options(['Metric', 'Imperial'])}
              </select>
            </label>
          </div>
          {!site ? (
            <>
              <p>
                Add a site to place resources, draw pastures and plan around local weather. Your
                farm works without a saved location.
              </p>
              <button className="btn primary" onClick={create}>
                Set a location <ChevronRight size={15} />
              </button>
            </>
          ) : (
            <>
              <div className="nfields">
                <label>
                  Site name
                  <input
                    maxLength={60}
                    value={site.name}
                    onChange={(e) => change({ name: e.target.value })}
                  />
                </label>
                <label>
                  Area label
                  <input
                    placeholder="Town or district"
                    value={site.area}
                    maxLength={80}
                    onChange={(e) => change({ area: e.target.value })}
                  />
                </label>
                <label>
                  Regional planning
                  <select value={site.region} onChange={(e) => change({ region: e.target.value })}>
                    {Object.keys(areas).map((k) => (
                      <option value={k} key={k}>
                        {areas[k][0]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <p>
                Starting coordinates are approximate. Choose a town, enter a point or use your
                device. You can also pan the map and tap Set farm centre here. Confirm your regional
                planning area before saving.
              </p>
              <div className="nrow">
                <input
                  list="towns11"
                  value={query}
                  aria-label="Local town search"
                  placeholder="Try Al Ain, Lahore or York"
                  onChange={(e) => find(e.target.value)}
                />
                <datalist id="towns11">{options(Object.keys(cities))}</datalist>
                <button
                  className="btn secondary"
                  onClick={() => {
                    const k = Object.keys(cities).find(
                      (x) => x.toLowerCase() === query.trim().toLowerCase(),
                    )
                    if (!k) return flash('Choose a suggested town or enter coordinates.')
                    const [a, b, r] = cities[k]
                    locate([a, b], k, r)
                  }}
                >
                  Find town
                </button>
                <button
                  className="btn secondary"
                  onClick={() =>
                    navigator.geolocation
                      ? navigator.geolocation.getCurrentPosition(
                          (z) => locate([z.coords.latitude, z.coords.longitude]),
                          () => flash('Location unavailable. Enter coordinates below.'),
                          { timeout: 9500 },
                        )
                      : flash('Use manual coordinates.')
                  }
                >
                  <LocateFixed size={16} />
                  Use my position
                </button>
              </div>
              <form
                className="nrow"
                onSubmit={(e) => {
                  e.preventDefault()
                  locate([Number(lat), Number(lng)])
                }}
              >
                <input
                  aria-label="Latitude"
                  required
                  placeholder={'Lat ' + site.center[0]}
                  value={lat}
                  type="number"
                  step="any"
                  onChange={(e) => x(e.target.value)}
                />
                <input
                  aria-label="Longitude"
                  required
                  placeholder={'Lng ' + site.center[1]}
                  value={lng}
                  type="number"
                  step="any"
                  onChange={(e) => y(e.target.value)}
                />
                <button className="btn secondary">Move centre</button>
              </form>
              <button
                className="nlink"
                onClick={() => {
                  if (
                    confirm(
                      'Remove this site and its map features from your plan? Save to confirm.',
                    )
                  ) {
                    const list = p.sites.filter((a) => a !== site)
                    clear()
                    set({ ...p, selected: list[0]?.id || '', sites: list })
                  }
                }}
              >
                Remove site
              </button>
            </>
          )}
        </details>
      )}
      {site && (
        <>
          <div className="nmaplayout">
            <section className="ncard plotcard">
              <div className="spread">
                <b>{site.name}</b>
                <button className="nlink" onClick={() => reset((n) => n + 1)}>
                  <LocateFixed size={14} /> Centre {site.center.map((v) => v.toFixed(5)).join(', ')}
                </button>
              </div>
              <LayerPicker base={base} setBase={layers} load={load} />
              {owner && (
                <small>
                  Mapbox receives the visible area. If live rendering fails, Atlas requests one
                  image. {count} / {d.v11.tier.map} map opens and lookups today.
                </small>
              )}
              <Plot
                site={site}
                draw={draw}
                focus={focus}
                hide={hide}
                base={base}
                load={load}
                shown={shown}
                move={editing && owner ? (point) => locate(point) : undefined}
                pick={pick}
                add={add}
                imperial={imperial}
                recenter={centre}
              />
              <div className="nrow">
                {markers
                  .filter((k) => site.features.some((x) => x.kind === k))
                  .map((k) => (
                    <button
                      className="nchip"
                      key={k}
                      aria-pressed={!hide.includes(k)}
                      onClick={() =>
                        filter(hide.includes(k) ? hide.filter((x) => x !== k) : [...hide, k])
                      }
                    >
                      <i style={{ background: color(k) }} />
                      {k}
                    </button>
                  ))}
              </div>
              {shown && (
                <button className="btn secondary" onClick={() => display()}>
                  Return to farm
                </button>
              )}
            </section>
            <section className="ncard pins11">
              {draw ? (
                <>
                  <b>
                    {draw.kind} · {draw.points.length} points {areaLabel(draw, imperial)}
                  </b>
                  <p>
                    {markers.indexOf(draw.kind) < 2
                      ? 'Tap each corner on the map. The shape closes automatically.'
                      : 'Tap the map to position this pin.'}
                  </p>
                  <input
                    placeholder="Feature name"
                    aria-label="Feature name"
                    value={draw.name}
                    maxLength={64}
                    onChange={(e) => edit({ ...draw, name: e.target.value })}
                  />
                  <label>
                    Link herd
                    <select
                      value={draw.group}
                      onChange={(e) => edit({ ...draw, group: e.target.value })}
                    >
                      <option value="">None</option>
                      {options(groups)}
                    </select>
                  </label>
                  <label>
                    Link a farm record
                    <select
                      value={draw.link}
                      onChange={(e) => edit({ ...draw, link: e.target.value })}
                    >
                      <option value="">None</option>
                      {items.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} · {a.kind}
                        </option>
                      ))}
                    </select>
                  </label>
                  <input
                    aria-label="Map note"
                    placeholder="Optional note"
                    value={draw.note}
                    maxLength={200}
                    onChange={(e) => edit({ ...draw, note: e.target.value })}
                  />
                  <div className="nrow">
                    <button className="btn primary" onClick={finish}>
                      <Check size={16} />
                      Keep
                    </button>
                    <button
                      className="btn secondary"
                      onClick={() => edit({ ...draw, points: draw.points.slice(0, -1) })}
                    >
                      <Undo2 size={15} /> Undo
                    </button>
                    <button className="nlink" onClick={() => edit(undefined)}>
                      Cancel
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <span className="nlabel">Map a feature</span>
                  {owner && (
                    <div className="nrow">
                      {markers.map((k) => (
                        <button
                          className="nchip"
                          key={k}
                          onClick={() => {
                            pick(undefined)
                            edit({
                              id: uid(),
                              kind: k,
                              name: '',
                              points: [],
                              note: '',
                              link: '',
                              group: '',
                            })
                          }}
                        >
                          <Plus size={13} />
                          {k}
                        </button>
                      ))}
                    </div>
                  )}
                  {focus && (
                    <div className="nfocus">
                      <b>
                        {focus.name} · {focus.kind}
                      </b>
                      <p>
                        {areaLabel(focus, imperial)} {focus.note}
                      </p>
                      {focus.group && (
                        <A href="/farmer/herd">
                          {focus.group} ·{' '}
                          {d.animals.filter((a: Row) => a.herd === focus.group).length} animals ↗
                        </A>
                      )}
                      {focus.link && (
                        <A href="/farmer/dashboard?view=overview">
                          {items.find((x) => x.id === focus.link)?.name || 'Farm record'} ↗
                        </A>
                      )}
                      {owner && (
                        <div className="nrow">
                          <button className="nlink" onClick={() => edit(focus)}>
                            Edit
                          </button>
                          <button
                            className="nlink"
                            onClick={() => {
                              change({ features: site.features.filter((x) => x.id !== focus.id) })
                              pick(undefined)
                            }}
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                  <small>Manual positions · approximate areas</small>
                  <div className="pinlist">
                    {site.features.map((f) => (
                      <button key={f.id} onClick={() => pick(f)}>
                        <MapPin size={16} color={color(f.kind)} />
                        {f.name}
                        <ChevronRight size={14} />
                      </button>
                    ))}
                  </div>
                </>
              )}
            </section>
          </div>
        </>
      )}
      {owner && dirty && (
        <div className="nsave spread">
          <b>Unsaved changes · {site?.features.length || 0} features here</b>
          <div className="nrow">
            <button
              className="nlink"
              onClick={() => {
                set(saved)
                setBaseline(JSON.stringify(saved))
                clear()
              }}
            >
              Discard
            </button>
            <button className="btn primary" disabled={busy || !!draw} onClick={save}>
              Confirm & save plan
            </button>
          </div>
        </div>
      )}
      {site && base.token && (
        <Directory key={site.id} point={site.center} load={load} preview={display} shown={shown} />
      )}
      {site && !base.token && owner && (
        <small>
          Choose Satellite, Outdoors or Streets to find nearby vets, suppliers and directions.
        </small>
      )}
      {site && !dirty && (
        <>
          <Regional site={site} imperial={imperial} />
        </>
      )}
      <A cls="btn secondary" href="/farmer/dashboard?view=overview">
        Open the farm digital twin →
      </A>
    </div>
  )
}
