import { useEffect, useRef, useState } from 'react'
import type { Map as Leaf } from 'leaflet'
import 'mapbox-gl/dist/mapbox-gl.css'
import type { Row } from '../lib/common'
import type { Point } from '../lib/insights'
import { distance } from '../lib/insights'
import { nearby } from '../lib/location'
import { useApp } from './ui'
import { Map, Route, Satellite, Search } from 'lucide-react'

const styles: Record<string, string> = {
  Satellite: 'satellite-streets-v12',
  Outdoors: 'outdoors-v12',
  Streets: 'streets-v12',
}
export function MapLayer({
  leaf,
  token,
  mode,
  load,
}: {
  leaf: Leaf
  token: string
  mode: string
  load: (v: Row) => Promise<Row | undefined>
}) {
  const box = useRef<HTMLDivElement>(null),
    ref = useRef<any>(null)
  const [error, set] = useState(false),
    initial = useRef(mode)
  const [picture, setPicture] = useState(''),
    [manual, toggle] = useState(false),
    active = useRef(0)
  const { busy } = useApp()
  const fallback = useRef(false)
  useEffect(() => {
    if (error && !busy && !manual && !picture && !fallback.current) {
      fallback.current = true
      void image()
    }
  }, [error, busy, manual, picture])
  useEffect(() => {
    const invalidate = () => {
      active.current++
      setPicture('')
    }
    invalidate()
    leaf.on('movestart resize', invalidate)
    return () => {
      leaf.off('movestart resize', invalidate)
    }
  }, [leaf, mode])
  async function image() {
    const at = leaf.getCenter(),
      size = leaf.getSize(),
      id = ++active.current
    const r = await load({
      service: 'still',
      point: [at.lat, at.lng],
      zoom: leaf.getZoom() - 1,
      width: size.x,
      height: size.y,
      mode,
    })
    if (id === active.current && r?.image) setPicture(r.image)
  }
  useEffect(() => {
    let exit = false
    const update = () => {
      const p = leaf.getCenter()
      ref.current?.jumpTo({ center: [p.lng, p.lat], zoom: leaf.getZoom() - 1 })
    }
    const resize = () => {
      ref.current?.resize()
      update()
    }
    const begin = async () => {
      const gl = (await import('mapbox-gl')).default
      if (exit || !box.current) return
      if (!gl.supported()) {
        set(true)
        return
      }
      const p = leaf.getCenter()
      const m = (ref.current = new gl.Map({
        container: box.current,
        accessToken: token,
        interactive: false,
        projection: 'mercator',
        fadeDuration: 0,
        style: 'mapbox://styles/mapbox/' + styles[initial.current],
        center: [p.lng, p.lat],
        zoom: leaf.getZoom() - 1,
        attributionControl: false,
        logoPosition: 'bottom-left',
        renderWorldCopies: false,
      }))
      m.on('error', () => {
        if (!exit) set(true)
      })
      m.on('load', () => {
        if (!exit) set(false)
      })
      leaf.on('move zoom', update)
      leaf.on('resize', resize)
      resize()
    }
    begin().catch(() => {
      if (!exit) set(true)
    })
    return () => {
      exit = true
      leaf.off('move zoom', update)
      leaf.off('resize', resize)
      ref.current?.remove()
      ref.current = null
    }
  }, [leaf, token])
  useEffect(() => {
    initial.current = mode
    ref.current?.setStyle('mapbox://styles/mapbox/' + styles[mode])
  }, [mode])
  return (
    <>
      <div ref={box} className="mapgl11" style={{ visibility: picture ? 'hidden' : 'visible' }} />
      {picture && <img className="mapgl11" alt="Mapbox imagery of this view" src={picture} />}
      {(error || manual) && !picture && (
        <div className="nogl">
          <small>Load a Mapbox image for this view. Pan or zoom to clear it.</small>
          <button disabled={busy} className="btn secondary small" onClick={image}>
            Load image · 1 request
          </button>
        </div>
      )}
      {!error && (
        <button
          className="nstatic"
          onClick={() => {
            toggle(!manual)
            setPicture('')
          }}
        >
          {manual ? 'Live layer' : 'Image mode'}
        </button>
      )}
      <div className="osmcredit">
        <a href="https://www.mapbox.com/about/maps/" target="_blank" rel="noreferrer">
          © Mapbox
        </a>{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          © OpenStreetMap
        </a>{' '}
        {mode === 'Satellite' && '© Maxar '}
        <a href="https://apps.mapbox.com/feedback/" target="_blank" rel="noreferrer">
          Improve this map
        </a>
      </div>
    </>
  )
}
export function LayerPicker({
  base,
  setBase,
  load,
}: {
  base: Row
  setBase: (x: Row) => void
  load: (v: Row) => Promise<Row | undefined>
}) {
  const { busy, d } = useApp()
  if (!d.whole.owner) return null
  return (
    <div className="nrow">
      {['Private plan', ...Object.keys(styles)].map((x) => (
        <button
          key={x}
          className={'btn small ' + ((base.mode || 'Private plan') === x ? 'primary' : 'secondary')}
          disabled={busy}
          onClick={async () => {
            if (x === 'Private plan') return setBase({})
            if (base.token) return setBase({ ...base, mode: x })
            const r = await load({ service: 'open' })
            if (r?.token) setBase({ mode: x, token: r.token })
          }}
        >
          {x === 'Satellite' ? <Satellite size={15} /> : <Map size={15} />}
          {x}
        </button>
      ))}
    </div>
  )
}
export function Directory({
  point,
  load,
  preview,
  shown,
}: {
  point: Point
  load: (x: Row) => Promise<Row | undefined>
  preview: (x?: Row) => void
  shown?: Row
}) {
  const [q, setQ] = useState(''),
    [service, choose] = useState(nearby[0]),
    [results, set] = useState<Row[]>(),
    [label, mark] = useState('')
  const { busy } = useApp()
  async function lookup(type: string) {
    const r = await load({ service: type, query: type === 'find' ? q : service })
    if (r?.places) {
      set(r.places)
      mark(type === 'find' ? 'Address results' : 'Closest results first')
      preview(undefined)
    }
  }
  return (
    <section className="ncard">
      <span className="nlabel">Mapbox search</span>
      <h2>What’s near the farm?</h2>
      <div className="nrow">
        <select aria-label="Service" value={service} onChange={(e) => choose(e.target.value)}>
          {nearby.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <button className="btn primary" disabled={busy} onClick={() => lookup('places')}>
          <Search size={16} />
          Find services
        </button>
      </div>
      <form
        className="nrow"
        onSubmit={(e) => {
          e.preventDefault()
          lookup('find')
        }}
      >
        <input
          value={q}
          aria-label="Address or city"
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search an address or town"
          required
          minLength={2}
        />
        <button className="btn secondary" disabled={busy}>
          Find address
        </button>
      </form>
      <small>
        Shares your search with Mapbox. Straight-line distances from the farm centre. Results are
        temporary and coverage varies. Confirm opening hours and access before travelling.
      </small>
      {results && (
        <b>{results.length ? label : 'No matches. Try a different service or nearby town.'}</b>
      )}
      {results
        ?.slice()
        .sort((a, b) => distance(point, a.point) - distance(point, b.point))
        .map((x, i) => (
          <div className="nline" key={i}>
            <div>
              <strong>{x.name}</strong>
              <p>
                {x.address} · {distance(point, x.point).toFixed(1)} km
              </p>
            </div>
            <div className="nrow">
              <button className="nlink" onClick={() => preview(x)}>
                View on map
              </button>
              <button
                disabled={busy}
                className="btn secondary small"
                onClick={async () => {
                  const r = await load({ service: 'directions', to: x.point })
                  if (r?.route) preview({ ...x, route: r.route })
                }}
              >
                <Route size={16} />
                Drive
              </button>
            </div>
          </div>
        ))}
      {shown && (
        <div className="nfocus">
          <strong>{shown.name}</strong>
          {shown.route && (
            <>
              <p>
                {shown.route.km} km by road · about {shown.route.minutes} min, excluding live
                traffic
              </p>
              <details>
                <summary>Route directions</summary>
                <ol>
                  {shown.route.steps.map((s: string, i: number) => (
                    <li key={i}>{s}</li>
                  ))}
                </ol>
              </details>
            </>
          )}
          <button className="nlink" onClick={() => preview(undefined)}>
            Return to farm
          </button>
        </div>
      )}
    </section>
  )
}
