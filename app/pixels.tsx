'use client'
import { useEffect, useState } from 'react'

export function PixelHeart() {
  return (
    <svg viewBox="0 0 16 14" width="27" height="24" shapeRendering="crispEdges" aria-hidden="true">
      <path
        fill="#51292c"
        d="M2 0h4v1h1v1h2V1h1V0h4v1h1v1h1v5h-1v1h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H7v-1H6v-1H5v-1H4v-1H3V9H2V8H1V7H0V2h1V1h1Z"
      />
      <path
        fill="#d22f42"
        d="M2 1h4v1h1v1h2V2h1V1h4v1h1v5h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H7v-1H6v-1H5v-1H4V9H3V8H2V7H1V2h1Z"
      />
      <path fill="#ff6250" d="M2 1h4v1h1v1h2V2h1V1h4v4h-1v2h-2v2H9v2H6V9H4V8H3V7H2V6H1V2h1Z" />
      <path fill="#fff7e4" d="M3 2h2v1H4v1H3v1H2V3h1Z" />
    </svg>
  )
}
export function PixelPlay() {
  return (
    <svg aria-hidden="true" width="16" height="18" viewBox="0 0 9 11" shapeRendering="crispEdges">
      <path fill="currentColor" d="M0 0h2v1h2v1h1v1h2v1h1v1h1v1H8v1H7v1H5v1H4v1H2v1H0Z" />
    </svg>
  )
}
export function Moth() {
  return (
    <span className="moth" aria-hidden="true">
      <svg viewBox="0 0 21 16" shapeRendering="crispEdges">
        <path
          fill="#3d3521"
          d="M1 0h4v1h2v1h1v2h1v2h1V4h1v2h1V4h1V3h1V2h2V1h4v1h1v5h-1v2h-2v1h1v4h-1v1h-4v-1h-2v-2h-1v2h-1v-2H9v2H7v1H3v-1H2v-4h1V9H1V7H0V1h1Z"
        />
        <path
          fill="#ef862e"
          d="M2 2h3v1h2v2h1v2h1v2H5V8H3V6H2Zm11 5h1V5h2V4h3v3h-2v1h-2v1h-3V7ZM4 10h4v2H7v1H4Zm9 0h4v3h-3v-1h-1Z"
        />
        <path fill="#ffd24e" d="M4 4h2v2H4Zm12 1h2v2h-2ZM6 7h2v1H6Zm7 4h2v1h-2Z" />
      </svg>
    </span>
  )
}
export function LightSwitch() {
  const [night, change] = useState(false)
  useEffect(() => {
    try {
      const on = localStorage.getItem('herdora.appearance') === 'night'
      document.documentElement.dataset.light = on ? 'night' : 'day'
      change(on)
    } catch {}
  }, [])
  const label = night ? 'Switch to daylight' : 'Switch to night mode'
  return (
    <button
      type="button"
      className="icon lightSwitch"
      aria-label={label}
      title={label}
      onClick={() => {
        const mode = night ? 'day' : 'night'
        document.documentElement.dataset.light = mode
        change(!night)
        try {
          localStorage.setItem('herdora.appearance', mode)
        } catch {}
      }}
    >
      <svg
        viewBox="0 0 20 20"
        aria-hidden="true"
        width="24"
        height="24"
        shapeRendering="crispEdges"
      >
        {night ? (
          <>
            <path
              fill="#ffd062"
              d="M9 0h2v3H9zM9 17h2v3H9zM0 9h3v2H0zM17 9h3v2h-3zM3 3h2v2H3zm12 0h2v2h-2zM3 15h2v2H3zm12 0h2v2h-2zM8 4h4v1h2v1h1v2h1v4h-1v2h-1v1h-2v1H8v-1H6v-1H5v-2H4V8h1V6h1V5h2Z"
            />
            <path fill="#fff3ad" d="M8 6h4v1h2v4h-1v2H7v-2H6V8h2Z" />
          </>
        ) : (
          <>
            <path
              fill="currentColor"
              fillRule="evenodd"
              d="M7 1h5v2h-2v2H9v4h1v1h1v1h4v-1h2V8h2v5h-1v2h-2v2h-2v1h-2v1H7v-1H5v-1H3v-2H2v-2H1V7h1V5h1V4h1V3h1V2h2ZM7 4H5v2H4v2H3v4h1v2h2v2h2v1h4v-1h2v-1h1v-2h-5v-1H9v-1H8V9H7Z"
            />
            <path fill="#e8a133" d="M14 1h2v2h2v2h-2v2h-2V5h-2V3h2Z" />
          </>
        )}
      </svg>
    </button>
  )
}
