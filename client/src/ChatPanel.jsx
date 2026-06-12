import { useEffect, useRef, useState } from 'react'

// Shows only messages on the current channel (your room, or "Lobby" on the
// open floor). Walk into a room and you see that room's conversation; leave
// and you're back in the Lobby thread.
export default function ChatPanel({ channel, messages, myId, onSend }) {
  const [text, setText] = useState('')
  const listRef = useRef(null)
  const shown = messages.filter((m) => m.channel === channel)

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [shown.length])

  const send = () => { const t = text.trim(); if (!t) return; onSend(t); setText('') }

  return (
    <div style={panel}>
      <div style={head}># {channel}</div>
      <div ref={listRef} style={list}>
        {shown.length === 0 && <div style={empty}>No messages here yet.</div>}
        {shown.map((m, i) => (
          <div key={i} style={{ marginBottom: 6 }}>
            <span style={{ color: m.from === myId ? '#60a5fa' : '#a78bfa', fontWeight: 600 }}>{m.name}</span>
            <span style={{ color: '#cbd5e1' }}>: {m.text}</span>
          </div>
        ))}
      </div>
      <input
        value={text}
        placeholder={`Message #${channel}`}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && send()}
        style={input}
      />
    </div>
  )
}

const panel = { display: 'flex', flexDirection: 'column', width: 280, height: 640, background: '#0f172a', borderRadius: 12, overflow: 'hidden', border: '1px solid #1e293b' }
const head = { padding: '12px 14px', color: '#e2e8f0', fontWeight: 700, borderBottom: '1px solid #1e293b', fontFamily: 'system-ui' }
const list = { flex: 1, overflowY: 'auto', padding: 14, fontSize: 13, fontFamily: 'system-ui' }
const empty = { color: '#475569', fontSize: 13 }
const input = { margin: 12, padding: '10px 12px', borderRadius: 8, border: '1px solid #334155', background: '#1e293b', color: '#e2e8f0', fontSize: 14, fontFamily: 'system-ui' }
