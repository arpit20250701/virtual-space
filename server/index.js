import { WebSocketServer } from 'ws'
import { createServer } from 'http'
import { readFile } from 'fs/promises'
import { fileURLToPath } from 'url'
import { dirname, join, extname, normalize } from 'path'

const PORT = process.env.PORT || 8787
const DIST = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.json': 'application/json', '.map': 'application/json', '.woff2': 'font/woff2',
}

// Serve the built client (dist/) and fall back to index.html for SPA routes.
const httpServer = createServer(async (req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0])
  let filePath = join(DIST, normalize(urlPath))
  if (!filePath.startsWith(DIST)) { res.writeHead(403); return res.end() } // traversal guard
  let body
  try { body = await readFile(filePath) }
  catch { try { body = await readFile(join(DIST, 'index.html')); filePath = 'index.html' } catch { res.writeHead(404); return res.end('not built') } }
  res.writeHead(200, { 'content-type': MIME[extname(filePath)] || 'application/octet-stream' })
  res.end(body)
})

// WebSocket shares the HTTP server on the /ws path — same origin, same port.
const wss = new WebSocketServer({ server: httpServer, path: '/ws' })

// --- authoritative world state -------------------------------------------
// id -> { id, name, x, y, dir, color, ws }
const players = new Map()

const COLORS = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316']
const SPAWN = { x: 400, y: 300 }
let nextId = 1

// public view of a player (no ws handle)
const pub = (p) => ({ id: p.id, name: p.name, x: p.x, y: p.y, dir: p.dir, color: p.color, micOn: p.micOn, camOn: p.camOn })
const snapshot = () => [...players.values()].map(pub)

function broadcast(msg, exceptId) {
  const data = JSON.stringify(msg)
  for (const p of players.values()) {
    if (p.id === exceptId) continue
    if (p.ws.readyState === p.ws.OPEN) p.ws.send(data)
  }
}

wss.on('connection', (ws) => {
  const id = nextId++
  const color = COLORS[(id - 1) % COLORS.length]
  const player = { id, name: `Guest${id}`, x: SPAWN.x, y: SPAWN.y, dir: 'down', color, micOn: true, camOn: true, ws }
  players.set(id, player)

  // tell the newcomer who they are + the current world
  ws.send(JSON.stringify({ type: 'welcome', id, players: snapshot() }))
  // tell everyone else someone arrived
  broadcast({ type: 'players', players: snapshot() }, id)

  ws.on('message', (raw) => {
    let msg
    try { msg = JSON.parse(raw) } catch { return }
    const me = players.get(id)
    if (!me) return

    switch (msg.type) {
      case 'join':
        if (typeof msg.name === 'string' && msg.name.trim()) {
          me.name = msg.name.trim().slice(0, 24)
        }
        broadcast({ type: 'players', players: snapshot() })
        break
      case 'move':
        if (Number.isFinite(msg.x) && Number.isFinite(msg.y)) {
          me.x = msg.x
          me.y = msg.y
          if (typeof msg.dir === 'string') me.dir = msg.dir
          broadcast({ type: 'players', players: snapshot() }, id)
        }
        break
      case 'state':
        if (typeof msg.micOn === 'boolean') me.micOn = msg.micOn
        if (typeof msg.camOn === 'boolean') me.camOn = msg.camOn
        broadcast({ type: 'players', players: snapshot() })
        break
      case 'chat': {
        const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 500) : ''
        if (!text) break
        const channel = typeof msg.channel === 'string' ? msg.channel : 'Lobby'
        // broadcast to everyone; each client shows only its own channel's msgs
        broadcast({ type: 'chat', from: id, name: me.name, text, channel })
        break
      }
      case 'signal': {
        // relay a WebRTC offer/answer/ice candidate to one specific peer
        const target = players.get(msg.to)
        if (target && target.ws.readyState === target.ws.OPEN) {
          target.ws.send(JSON.stringify({ type: 'signal', from: id, data: msg.data }))
        }
        break
      }
    }
  })

  ws.on('close', () => {
    players.delete(id)
    broadcast({ type: 'left', id })
    broadcast({ type: 'players', players: snapshot() })
  })
})

httpServer.listen(PORT, () => console.log(`[server] http + ws listening on :${PORT}`))
