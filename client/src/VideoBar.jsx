import { useEffect, useRef } from 'react'

export default function VideoBar({ players, myId, localStream, remote, volumes, ready, camOn }) {
  const remoteIds = Object.keys(remote)
  const local = localStream.current

  return (
    <div style={bar}>
      {local && <Tile stream={local} label="You" muted me camOff={!camOn} />}
      {remoteIds.map((id) => (
        <Tile
          key={id}
          stream={remote[id]}
          label={players[id]?.name ?? '…'}
          volume={volumes[id] ?? 0}
          camOff={players[id]?.camOn === false}
          micOff={players[id]?.micOn === false}
        />
      ))}
      {!local && ready && <span style={hint}>camera off — you can still hear others nearby</span>}
      {!ready && <span style={hint}>requesting camera & mic…</span>}
      {remoteIds.length === 0 && ready && <span style={hint}>walk up to someone to start a call</span>}
    </div>
  )
}

function Tile({ stream, label, muted, volume, me, camOff, micOff }) {
  const ref = useRef(null)
  useEffect(() => { if (ref.current) ref.current.srcObject = stream }, [stream])
  useEffect(() => { if (ref.current && volume != null) ref.current.volume = volume }, [volume])
  return (
    <div style={{ ...tile, outline: me ? '2px solid #3b82f6' : 'none' }}>
      <video ref={ref} autoPlay playsInline muted={muted} style={video} />
      {camOff && <div style={camOffBox}>camera off</div>}
      {micOff && <div style={micBadge}>muted</div>}
      <span style={tag}>
        {label}{volume != null && <span style={{ opacity: 0.6 }}> · {Math.round(volume * 100)}%</span>}
      </span>
    </div>
  )
}

const bar = { display: 'flex', gap: 10, marginTop: 14, width: 960, flexWrap: 'wrap', alignItems: 'center', minHeight: 100 }
const tile = { position: 'relative', width: 160, height: 120, borderRadius: 10, overflow: 'hidden', background: '#000' }
const video = { width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }
const tag = { position: 'absolute', left: 6, bottom: 6, fontSize: 12, color: '#fff', background: 'rgba(0,0,0,.55)', padding: '2px 6px', borderRadius: 6 }
const camOffBox = { position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', background: '#0f172a', fontSize: 13 }
const micBadge = { position: 'absolute', right: 6, top: 6, fontSize: 11, color: '#fff', background: '#ef4444', padding: '2px 6px', borderRadius: 6 }
const hint = { color: '#64748b', fontSize: 14 }
