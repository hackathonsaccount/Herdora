'use client'
import { practiceLink } from './practice-links'
import { useEffect, useRef, useState } from 'react'
import { Btn, Sprite, useApp } from './ui'
import type { Row } from '../lib/common'
type Connection = { local?: MediaStream; peer?: RTCPeerConnection; room?: string; timer?: number }
export function VideoRoom({ appointment: a }: { appointment: Row }) {
  const { role } = useApp()
  const local = useRef<HTMLVideoElement>(null),
    remote = useRef<HTMLVideoElement>(null)
  const current = useRef<Connection | null>(null)
  const [status, show] = useState(''),
    [on, setOn] = useState(false),
    [mic, M] = useState(true),
    [camera, C] = useState(true),
    [live, connected] = useState(false)
  const demo = !!a.demo,
    farmer = role === 'farmer'
  async function signal(mode: string, data: Row = {}) {
    const r = await fetch(practiceLink('/api'), {
      method: 'POST',
      keepalive: mode === 'end',
      signal: AbortSignal.timeout(12000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'call', id: a.id, mode, ...data }),
    })
    if (!r.ok) throw Error()
    return (await r.json()) as Row
  }
  function close(reason = 'Call ended.') {
    const s = current.current
    current.current = null
    if (!s) return
    clearTimeout(s.timer)
    s.peer?.close()
    s.local?.getTracks().forEach((t) => t.stop())
    if (s.room) signal('end', { room: s.room }).catch(() => {})
    if (local.current) local.current.srcObject = null
    if (remote.current) remote.current.srcObject = null
    show(reason)
    connected(false)
    setOn(false)
  }
  useEffect(() => {
    const exit = () => close()
    window.addEventListener('pagehide', exit)
    return () => {
      window.removeEventListener('pagehide', exit)
      exit()
    }
  }, [])
  async function join() {
    if (current.current) return
    const s: Connection = {}
    current.current = s
    const active = () => current.current === s
    const failed = () => {
      if (active()) close('Could not connect. Check your permissions and network, or use messages.')
    }
    setOn(true)
    M(true)
    C(true)
    show('Waiting for camera and microphone permission…')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      if (!active()) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      s.local = stream
      local.current!.srcObject = stream
      if (demo) {
        show('Local preview only. No one else is connected.')
        return
      }
      const { iceServers } = await signal('config')
      if (!active()) return
      const pc = (s.peer = new RTCPeerConnection({ iceServers }))
      for (const track of stream.getTracks()) pc.addTrack(track, stream)
      pc.ontrack = (e) => {
        if (active() && remote.current) remote.current.srcObject = e.streams[0]
      }
      pc.onconnectionstatechange = () => {
        if (!active()) return
        if (pc.connectionState === 'connected') {
          show('Connected')
          connected(true)
        }
        if (pc.connectionState === 'disconnected') show('Connection interrupted…')
        if (pc.connectionState === 'failed') failed()
      }
      async function send(kind: 'offer' | 'answer') {
        await pc.setLocalDescription(
          kind === 'offer' ? await pc.createOffer() : await pc.createAnswer(),
        )
        for (let i = 0; i < 100 && pc.iceGatheringState !== 'complete' && active(); i++)
          await new Promise((r) => setTimeout(r, 100))
        if (!active()) return
        const data = await signal(kind, { sdp: pc.localDescription!.sdp, room: s.room })
        if (kind === 'offer') {
          s.room = data.room
          if (!active()) signal('end', { room: s.room }).catch(() => {})
        }
      }
      show(farmer ? 'Waiting for the vet…' : 'Waiting for the farmer to start the call…')
      if (farmer) await send('offer')
      const deadline = Date.now() + 180000
      async function poll() {
        if (!active()) return
        try {
          const state = await signal('poll')
          if (!active()) return
          if (s.room && s.room !== state.room) {
            close('Call closed.')
            return
          }
          if (!pc.remoteDescription && Date.now() > deadline) {
            close('No answer. Try again when both participants are ready.')
            return
          }
          if (!farmer && state.offer && !pc.remoteDescription) {
            s.room = state.room
            await pc.setRemoteDescription({ type: 'offer', sdp: state.offer })
            await send('answer')
          }
          if (farmer && state.answer && !pc.remoteDescription)
            await pc.setRemoteDescription({ type: 'answer', sdp: state.answer })
          if (active())
            s.timer = window.setTimeout(poll, pc.connectionState === 'connected' ? 9000 : 2200)
        } catch {
          failed()
        }
      }
      await poll()
    } catch {
      failed()
    }
  }
  function toggle(audio: boolean) {
    const stream = current.current?.local
    if (!stream) return
    const enabled = audio ? !mic : !camera
    for (const t of audio ? stream.getAudioTracks() : stream.getVideoTracks()) t.enabled = enabled
    if (audio) M(enabled)
    else C(enabled)
  }
  return (
    <section className="video">
      {!on && <Sprite n={farmer ? 6 : 3} size={74} />}
      <h2>{demo ? 'Camera preview' : 'Private video visit'}</h2>
      <p>
        {demo
          ? 'This fictional visit stays on this device.'
          : 'Only join when ready to share video, audio and peer connection details with the other participant. HERDORA does not record calls.'}
      </p>
      <video
        autoPlay
        playsInline
        hidden={!live}
        ref={remote}
        controls
        aria-label="Other participant"
      />
      <video
        autoPlay
        playsInline
        muted
        hidden={!on}
        ref={local}
        className="local"
        aria-label="Your preview"
      />
      <p role="status">{status}</p>
      {on ? (
        <div className="row">
          <Btn cls="secondary small" click={() => toggle(true)}>
            Mic {mic ? 'on' : 'off'}
          </Btn>
          <Btn cls="secondary small" click={() => toggle(false)}>
            Camera {camera ? 'on' : 'off'}
          </Btn>
          <Btn cls="danger small" click={() => close(demo ? 'Preview stopped.' : 'Call ended.')}>
            {demo ? 'Stop preview' : 'Hang up'}
          </Btn>
        </div>
      ) : (
        <Btn cls="secondary" click={join}>
          {demo ? 'Test camera and mic' : farmer ? 'Start video call' : 'Join video call'}
        </Btn>
      )}
    </section>
  )
}
