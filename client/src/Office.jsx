import { useEffect, useRef } from 'react'
import { WORLD, ROOMS, WALLS, FURNITURE, DECOR, SOLIDS, AVATAR_R, roomAt } from './world'

const SPEED = 220 // px/sec

// circle (cx,cy,r) vs axis-aligned rect overlap, against every solid
function hitsWall(cx, cy) {
  for (const w of SOLIDS) {
    const nx = Math.max(w.x, Math.min(cx, w.x + w.w))
    const ny = Math.max(w.y, Math.min(cy, w.y + w.h))
    if ((cx - nx) ** 2 + (cy - ny) ** 2 < AVATAR_R ** 2) return true
  }
  return false
}

export default function Office({ players, myId, sendMove, posRef, onRoom }) {
  const canvasRef = useRef(null)
  const keys = useRef({})
  const pos = posRef // shared with the proximity layer
  const seeded = useRef(false)
  const lastRoom = useRef(null)
  const target = useRef(null)   // mouse destination in world coords, or null
  const dragging = useRef(false)

  // seed my predicted position from the server's spawn once
  useEffect(() => {
    if (!seeded.current && myId && players[myId]) {
      pos.current = { x: players[myId].x, y: players[myId].y, dir: players[myId].dir }
      seeded.current = true
    }
  }, [myId, players])

  useEffect(() => {
    const typing = (e) => ['INPUT', 'TEXTAREA'].includes(e.target?.tagName)
    const down = (e) => { if (!typing(e)) keys.current[e.key.toLowerCase()] = true }
    const up = (e) => { keys.current[e.key.toLowerCase()] = false }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [])

  useEffect(() => {
    const ctx = canvasRef.current.getContext('2d')
    let raf, last = performance.now()

    const step = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now

      // integrate input -> direction. Keyboard wins; else steer toward mouse target.
      const k = keys.current
      const p = pos.current
      let dx = 0, dy = 0
      if (k['arrowleft'] || k['a']) dx -= 1
      if (k['arrowright'] || k['d']) dx += 1
      if (k['arrowup'] || k['w']) dy -= 1
      if (k['arrowdown'] || k['s']) dy += 1
      if (dx || dy) target.current = null // any key cancels the mouse destination
      else if (target.current) {
        const vx = target.current.x - p.x, vy = target.current.y - p.y
        const dl = Math.hypot(vx, vy)
        if (dl < 4) target.current = null
        else { dx = vx / dl; dy = vy / dl }
      }
      if (dx || dy) {
        const len = Math.hypot(dx, dy)
        let nx = p.x + (dx / len) * SPEED * dt
        let ny = p.y + (dy / len) * SPEED * dt
        nx = Math.max(AVATAR_R, Math.min(WORLD.w - AVATAR_R, nx))
        ny = Math.max(AVATAR_R, Math.min(WORLD.h - AVATAR_R, ny))
        const ox = p.x, oy = p.y
        if (!hitsWall(nx, p.y)) p.x = nx // resolve axes separately so we slide along walls
        if (!hitsWall(p.x, ny)) p.y = ny
        if (p.x === ox && p.y === oy) target.current = null // wedged against a wall: give up the target
        p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')
        sendMove(Math.round(p.x), Math.round(p.y), p.dir)
        const room = roomAt(p.x, p.y)
        if (room !== lastRoom.current) { lastRoom.current = room; onRoom?.(room) }
      }

      draw(ctx, players, myId, pos.current, target.current)
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [players, myId, sendMove])

  const worldPos = (e) => {
    const r = canvasRef.current.getBoundingClientRect()
    return {
      x: (e.clientX - r.left) * (WORLD.w / r.width),
      y: (e.clientY - r.top) * (WORLD.h / r.height),
    }
  }
  const onDown = (e) => { dragging.current = true; target.current = worldPos(e) }
  const onMove = (e) => { if (dragging.current) target.current = worldPos(e) }
  const onUp = () => { dragging.current = false } // keep target so it walks to the release point

  return (
    <canvas
      ref={canvasRef}
      width={WORLD.w}
      height={WORLD.h}
      onMouseDown={onDown}
      onMouseMove={onMove}
      onMouseUp={onUp}
      onMouseLeave={onUp}
      style={{ display: 'block', background: '#0f172a', borderRadius: 12, boxShadow: '0 10px 40px rgba(0,0,0,.5)', cursor: 'pointer' }}
    />
  )
}

function draw(ctx, players, myId, me, tgt) {
  ctx.clearRect(0, 0, WORLD.w, WORLD.h)

  // floor grid
  ctx.strokeStyle = 'rgba(255,255,255,.04)'
  ctx.lineWidth = 1
  for (let x = 0; x <= WORLD.w; x += WORLD.tile) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, WORLD.h); ctx.stroke() }
  for (let y = 0; y <= WORLD.h; y += WORLD.tile) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WORLD.w, y); ctx.stroke() }

  // room floors + labels
  ctx.font = '600 13px system-ui'
  for (const r of ROOMS) {
    ctx.fillStyle = r.fill
    ctx.fillRect(r.x, r.y, r.w, r.h)
    ctx.fillStyle = 'rgba(226,232,240,.55)'
    ctx.fillText(r.label, r.x + 12, r.y + 24)
  }

  // decorative plants (non-colliding)
  for (const d of DECOR) {
    if (d.type === 'plant') {
      ctx.fillStyle = '#0f172a'; ctx.fillRect(d.x - 7, d.y + 6, 14, 10) // pot
      ctx.fillStyle = '#15803d'; ctx.beginPath(); ctx.arc(d.x, d.y, 12, 0, Math.PI * 2); ctx.fill()
    }
  }

  // furniture (colliding)
  for (const f of FURNITURE) drawFurniture(ctx, f)

  // walls last so they sit above floors
  ctx.fillStyle = '#64748b'
  for (const w of WALLS) ctx.fillRect(w.x, w.y, w.w, w.h)

  // destination marker
  if (tgt) {
    ctx.strokeStyle = 'rgba(96,165,250,.8)'
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.arc(tgt.x, tgt.y, 9, 0, Math.PI * 2); ctx.stroke()
    ctx.beginPath(); ctx.arc(tgt.x, tgt.y, 2.5, 0, Math.PI * 2); ctx.fillStyle = 'rgba(96,165,250,.9)'; ctx.fill()
  }

  // avatars: everyone from server, but self from predicted pos
  const list = Object.values(players).map((p) => (p.id === myId ? { ...p, x: me.x, y: me.y, dir: me.dir } : p))
  for (const p of list) drawAvatar(ctx, p, p.id === myId)
}

function drawFurniture(ctx, f) {
  const round = (col, r = 8) => {
    ctx.fillStyle = col
    ctx.beginPath(); ctx.roundRect(f.x, f.y, f.w, f.h, r); ctx.fill()
  }
  if (f.type === 'table') { round('#7c5e3b'); }       // wood meeting table
  else if (f.type === 'desk') { round('#6b7280', 6); } // desk
  else if (f.type === 'couch') { round('#475569', 12); } // couch
  else if (f.type === 'pool') {                          // pool table
    round('#0e5a34', 6)
    ctx.fillStyle = '#0a3d23'
    ctx.fillRect(f.x + 8, f.y + 8, f.w - 16, f.h - 16)
  } else round('#6b7280')
}

function drawAvatar(ctx, p, isMe) {
  ctx.beginPath()
  ctx.arc(p.x, p.y, AVATAR_R, 0, Math.PI * 2)
  ctx.fillStyle = p.color
  ctx.fill()
  if (isMe) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke() }
  // facing tick
  const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[p.dir] || [0, 1]
  ctx.beginPath()
  ctx.moveTo(p.x, p.y)
  ctx.lineTo(p.x + d[0] * AVATAR_R, p.y + d[1] * AVATAR_R)
  ctx.strokeStyle = 'rgba(0,0,0,.5)'
  ctx.lineWidth = 3
  ctx.stroke()
  // name
  ctx.fillStyle = '#e2e8f0'
  ctx.font = '12px system-ui'
  ctx.textAlign = 'center'
  ctx.fillText(p.name, p.x, p.y - AVATAR_R - 6)
  ctx.textAlign = 'left'
  // muted badge: red dot at top-right
  if (p.micOn === false) {
    ctx.beginPath()
    ctx.arc(p.x + AVATAR_R - 2, p.y - AVATAR_R + 2, 5, 0, Math.PI * 2)
    ctx.fillStyle = '#ef4444'
    ctx.fill()
    ctx.strokeStyle = '#0f172a'
    ctx.lineWidth = 1.5
    ctx.stroke()
  }
}
