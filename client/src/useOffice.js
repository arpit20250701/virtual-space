import { useEffect, useRef, useState } from 'react'

// Connects to the authoritative server, keeps the players map in sync, exposes
// a throttled move sender, and relays WebRTC signaling. Self-movement is
// predicted locally in the canvas; this hook is the truth for everyone else.
// handlers = { onSignal(from, data), onLeft(id) } — stashed in a ref so the
// socket never reconnects just because a callback identity changed.
export function useOffice(name, handlers) {
  const [players, setPlayers] = useState({})
  const [myId, setMyId] = useState(null)
  const wsRef = useRef(null)
  const lastSent = useRef(0)
  const cbRef = useRef(handlers)
  cbRef.current = handlers

  useEffect(() => {
    // In dev, Vite proxies /ws to the local server. In production, point the
    // client at a separately-hosted server via VITE_WS_URL (e.g. wss://api.example.com).
    const proto = location.protocol === 'https:' ? 'wss' : 'ws'
    const url = import.meta.env.VITE_WS_URL || `${proto}://${location.host}/ws`
    const ws = new WebSocket(url)
    wsRef.current = ws

    ws.onopen = () => ws.send(JSON.stringify({ type: 'join', name }))
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data)
      if (msg.type === 'welcome') {
        setMyId(msg.id)
        setPlayers(Object.fromEntries(msg.players.map((p) => [p.id, p])))
      } else if (msg.type === 'players') {
        setPlayers(Object.fromEntries(msg.players.map((p) => [p.id, p])))
      } else if (msg.type === 'signal') {
        cbRef.current?.onSignal?.(msg.from, msg.data)
      } else if (msg.type === 'left') {
        cbRef.current?.onLeft?.(msg.id)
      } else if (msg.type === 'chat') {
        cbRef.current?.onChat?.(msg)
      }
    }
    ws.onclose = () => { wsRef.current = null }
    return () => ws.close()
  }, [name])

  const send = (obj) => {
    const ws = wsRef.current
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj))
  }

  // throttle outbound moves to ~20Hz so the network isn't flooded at 60fps
  const sendMove = (x, y, dir) => {
    const now = performance.now()
    if (now - lastSent.current < 50) return
    lastSent.current = now
    send({ type: 'move', x, y, dir })
  }

  const sendSignal = (to, data) => send({ type: 'signal', to, data })
  const sendState = (micOn, camOn) => send({ type: 'state', micOn, camOn })
  const sendChat = (text, channel) => send({ type: 'chat', text, channel })

  return { players, myId, sendMove, sendSignal, sendState, sendChat }
}
