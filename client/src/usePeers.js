import { useEffect, useRef, useState } from 'react'
import { roomAt } from './world'

const CONNECT_RANGE = 150 // px: get this close and the call opens
const DROP_RANGE = 210    // px: walk past this and it tears down (hysteresis)
const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

// Manages mesh WebRTC keyed by proximity. myPosRef holds my live (predicted)
// position; players holds everyone else (server-fresh ~20Hz).
export function usePeers({ players, myId, myPosRef, sendSignal }) {
  const localRef = useRef(null)
  const pcs = useRef({})              // id -> RTCPeerConnection
  const [remote, setRemote] = useState({})   // id -> MediaStream
  const [volumes, setVolumes] = useState({})  // id -> 0..1 playback gain
  const [ready, setReady] = useState(false)
  const [micOn, setMicOn] = useState(true)
  const [camOn, setCamOn] = useState(true)

  // latest players/myId read by the interval without resetting its timer
  const liveRef = useRef({ players, myId })
  liveRef.current = { players, myId }

  // grab camera + mic once
  useEffect(() => {
    let cancelled = false
    navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      .then((s) => { if (!cancelled) { localRef.current = s; setReady(true) } })
      .catch(() => { setReady(true) }) // denied: still receive others, just send nothing
    return () => { cancelled = true; localRef.current?.getTracks().forEach((t) => t.stop()) }
  }, [])

  const closePeer = (id) => {
    pcs.current[id]?.close()
    delete pcs.current[id]
    setRemote((r) => { const n = { ...r }; delete n[id]; return n })
  }

  const ensurePeer = (id, initiator) => {
    if (pcs.current[id]) return pcs.current[id]
    const pc = new RTCPeerConnection(ICE)
    pcs.current[id] = pc
    pc.onicecandidate = (e) => { if (e.candidate) sendSignal(id, { candidate: e.candidate }) }
    pc.ontrack = (e) => setRemote((r) => ({ ...r, [id]: e.streams[0] }))
    pc.onconnectionstatechange = () => {
      if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) closePeer(id)
    }
    if (initiator) {
      pc.onnegotiationneeded = async () => {
        try {
          await pc.setLocalDescription(await pc.createOffer())
          sendSignal(id, { sdp: pc.localDescription })
        } catch {}
      }
    }
    localRef.current?.getTracks().forEach((t) => pc.addTrack(t, localRef.current))
    return pc
  }

  // handle inbound signaling (offer / answer / ice). Called directly by the
  // net hook so fast bursts of ICE candidates aren't coalesced by React state.
  const handleSignal = async (from, data) => {
    const pc = pcs.current[from] || ensurePeer(from, false)
    try {
      if (data.sdp) {
        await pc.setRemoteDescription(data.sdp)
        if (data.sdp.type === 'offer') {
          await pc.setLocalDescription(await pc.createAnswer())
          sendSignal(from, { sdp: pc.localDescription })
        }
      } else if (data.candidate) {
        await pc.addIceCandidate(data.candidate)
      }
    } catch {}
  }

  // proximity tick: open/close calls based on distance
  useEffect(() => {
    if (!ready) return
    const tick = () => {
      const { players, myId } = liveRef.current
      if (myId == null) return
      const me = myPosRef.current
      const myRoom = roomAt(me.x, me.y)
      const vol = {}
      for (const p of Object.values(players)) {
        if (p.id === myId) continue
        const has = !!pcs.current[p.id]
        const theirRoom = roomAt(p.x, p.y)
        let want, v
        if (myRoom && theirRoom === myRoom) {
          // same room = same channel: full volume, distance irrelevant
          want = true; v = 1
        } else if (!myRoom && !theirRoom) {
          // both on open floor: proximity with hysteresis + distance falloff
          const gap = dist(me, p)
          want = has ? gap <= DROP_RANGE : gap < CONNECT_RANGE
          v = Math.max(0, Math.min(1, 1 - gap / DROP_RANGE))
        } else {
          // different channels (room<->floor, or different rooms): isolated
          want = false; v = 0
        }
        if (want && !has && myId < p.id) ensurePeer(p.id, true)
        if (!want && has) closePeer(p.id)
        if (want) vol[p.id] = v
      }
      for (const id of Object.keys(pcs.current)) if (!players[id]) closePeer(Number(id))
      setVolumes(vol)
    }
    const iv = setInterval(tick, 400)
    return () => clearInterval(iv)
  }, [ready])

  // toggling track.enabled mutes outgoing media instantly — tracks stay
  // attached to every peer, so no renegotiation is needed.
  const toggleMic = () => {
    const s = localRef.current; if (!s) return
    const on = !micOn; s.getAudioTracks().forEach((t) => (t.enabled = on)); setMicOn(on)
  }
  const toggleCam = () => {
    const s = localRef.current; if (!s) return
    const on = !camOn; s.getVideoTracks().forEach((t) => (t.enabled = on)); setCamOn(on)
  }

  const localStream = localRef
  return { remote, volumes, ready, handleSignal, handleLeft: closePeer, localStream, micOn, camOn, toggleMic, toggleCam }
}
