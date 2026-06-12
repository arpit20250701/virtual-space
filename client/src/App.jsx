import { useEffect, useRef, useState } from 'react'
import { useOffice } from './useOffice'
import { usePeers } from './usePeers'
import Office from './Office'
import VideoBar from './VideoBar'
import ChatPanel from './ChatPanel'

export default function App() {
  const [name, setName] = useState('')
  const [joined, setJoined] = useState(false)
  return joined ? <Room name={name} /> : <Join name={name} setName={setName} onJoin={() => setJoined(true)} />
}

function Room({ name }) {
  const posRef = useRef({ x: 480, y: 320, dir: 'down' })
  const peerCb = useRef({}) // breaks the useOffice <-> usePeers dependency cycle
  const [room, setRoom] = useState(null)
  const [messages, setMessages] = useState([])
  const channel = room ?? 'Lobby'

  const { players, myId, sendMove, sendSignal, sendState, sendChat } = useOffice(name, {
    onSignal: (from, data) => peerCb.current.onSignal?.(from, data),
    onLeft: (id) => peerCb.current.onLeft?.(id),
    onChat: (m) => setMessages((prev) => [...prev.slice(-199), m]),
  })

  const peers = usePeers({ players, myId, myPosRef: posRef, sendSignal })
  peerCb.current.onSignal = peers.handleSignal
  peerCb.current.onLeft = peers.handleLeft

  // broadcast my mic/cam state to everyone whenever it changes
  useEffect(() => { sendState(peers.micOn, peers.camOn) }, [peers.micOn, peers.camOn])

  const count = Object.keys(players).length
  return (
    <div style={wrap}>
      <div style={{ display: 'flex', justifyContent: 'space-between', width: 1256, marginBottom: 12, color: '#94a3b8' }}>
        <strong style={{ color: '#e2e8f0' }}>Virtual Office</strong>
        <span>{count} online · you're in <b style={{ color: '#e2e8f0' }}>{channel}</b></span>
      </div>
      <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
        <div>
          <Office players={players} myId={myId} sendMove={sendMove} posRef={posRef} onRoom={setRoom} />
          <Controls micOn={peers.micOn} camOn={peers.camOn} toggleMic={peers.toggleMic} toggleCam={peers.toggleCam} hasMedia={!!peers.localStream.current} />
          <VideoBar
            players={players}
            myId={myId}
            localStream={peers.localStream}
            remote={peers.remote}
            volumes={peers.volumes}
            ready={peers.ready}
            camOn={peers.camOn}
          />
        </div>
        <ChatPanel channel={channel} messages={messages} myId={myId} onSend={(t) => sendChat(t, channel)} />
      </div>
    </div>
  )
}

function Controls({ micOn, camOn, toggleMic, toggleCam, hasMedia }) {
  if (!hasMedia) return null
  const btn = (active, onClick, on, off) => (
    <button onClick={onClick} style={{ ...ctrlBtn, background: active ? '#1e293b' : '#7f1d1d' }}>
      {active ? on : off}
    </button>
  )
  return (
    <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
      {btn(micOn, toggleMic, 'Mic on', 'Mic off')}
      {btn(camOn, toggleCam, 'Camera on', 'Camera off')}
    </div>
  )
}

const ctrlBtn = { padding: '10px 18px', fontSize: 14, borderRadius: 8, border: '1px solid #334155', color: '#e2e8f0', cursor: 'pointer' }

function Join({ name, setName, onJoin }) {
  const go = () => name.trim() && onJoin()
  return (
    <div style={{ ...wrap, gap: 16 }}>
      <h1 style={{ color: '#e2e8f0', margin: 0 }}>Join the office</h1>
      <input
        autoFocus
        value={name}
        placeholder="Your name"
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && go()}
        style={{ padding: '12px 16px', fontSize: 16, borderRadius: 8, border: '1px solid #334155', background: '#1e293b', color: '#e2e8f0', width: 280 }}
      />
      <button onClick={go} style={{ padding: '12px 28px', fontSize: 16, borderRadius: 8, border: 'none', background: '#3b82f6', color: '#fff', cursor: 'pointer' }}>
        Enter
      </button>
    </div>
  )
}

const wrap = {
  minHeight: '100vh',
  background: '#020617',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  fontFamily: 'system-ui',
}
