# Virtual Office

A Kumospace-style spatial video office. Walk an avatar around a 2D floor and
your camera/mic connect automatically with the people near you — so meetings
and hangouts feel like sharing a space, not staring at a grid of tiles.

Runs fully locally. No paid services.

## Quick start

```bash
npm install
npm run dev
```

Open <http://localhost:5173> and enter a name. Open a **second browser** (e.g.
Chrome + Firefox) with another name to test proximity calls — two tabs in the
same browser fight over the webcam.

## Controls

- **Move:** WASD / arrow keys, or **click** anywhere, or **click-and-drag**.
- **Talk:** walk near someone on the open floor, or share a room with them.
- **Mic / Camera:** toggle buttons under the world.
- **Chat:** panel on the right, scoped to your current room (or "Lobby").

## How it works

- **State sync** — a Node WebSocket server holds the authoritative world
  (who's where) and broadcasts updates. Your own avatar is predicted locally
  for instant response.
- **Proximity media** — peer-to-peer mesh WebRTC. A shared room = full-volume
  group call; the open floor = volume that fades with distance. The same server
  relays WebRTC signaling.
- **Rooms as channels** — the room you stand in decides both who you hear and
  which chat thread you see.

## Project structure

```
server/index.js      authoritative state + WebRTC signaling relay
client/
  src/
    App.jsx          join screen + room wiring
    Office.jsx       canvas world, movement, collision, rendering
    world.js         floor layout, rooms, walls, furniture, roomAt()
    useOffice.js     WebSocket: state sync + signaling + chat
    usePeers.js      mesh WebRTC, proximity, mic/cam
    VideoBar.jsx     local + remote video tiles
    ChatPanel.jsx    channel-scoped text chat
vite.config.js       client root + /ws proxy to the server
docs/FEATURES.md     full feature list, limitations, roadmap
```

## Limitations

Mesh WebRTC tops out around 6 people; STUN-only (no strict-NAT traversal);
single local server, no HTTPS/auth/persistence. See
[docs/FEATURES.md](docs/FEATURES.md) for the full list and next steps.
