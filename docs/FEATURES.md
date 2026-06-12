# Virtual Office — Features

A Kumospace-style spatial video office: walk an avatar around a 2D floor, and
audio/video connects with the people near you. Runs fully locally, no paid
services.

## Stack

- **Client:** React + Vite, HTML5 Canvas for the world
- **Server:** Node + `ws` — one WebSocket server for both state sync and WebRTC signaling
- **Media:** hand-rolled mesh WebRTC (peer-to-peer), proximity-gated

---

## Movement & Space

- **Keyboard movement** — WASD or arrow keys; diagonals supported.
- **Click-to-move** — click anywhere to walk there; a blue ring marks the destination.
- **Drag-to-move** — hold and drag; the avatar follows the cursor and settles where you release.
- **Keyboard overrides mouse** — pressing any movement key cancels the current click/drag target.
- **Client-side prediction** — your own avatar moves instantly at ~60fps; positions sync to others at ~20Hz.
- **Walled rooms with doorways** — four enclosed rooms (Meeting Room, Lounge, Focus Pods, Game Corner), each entered through a single doorway off the central corridor.
- **Collision** — solid walls and furniture; the avatar slides along obstacles instead of sticking. Plants are decorative (non-colliding).

## Proximity Audio/Video (the core)

- **Mesh WebRTC** — each nearby pair holds a direct peer connection; no media server.
- **Room channels** — two people in the same room are connected at full volume regardless of distance (walkie-talkie model).
- **Open-floor proximity** — on the open floor, volume scales with distance and fades to silent past the drop range (campfire model).
- **Audio isolation** — different channels don't hear each other (room vs. floor, or two different rooms).
- **Auto connect / disconnect** — calls open on approach and tear down on departure, with hysteresis to avoid flicker at the boundary.
- **Glare-free signaling** — the lower player id always initiates the offer; the higher id answers.

## Camera & Mic Controls

- **Toggle mic / camera** — instant on/off (flips `track.enabled`, no renegotiation).
- **Local preview** — your own tile shows a "camera off" panel instead of a black box.
- **Status broadcast to everyone** — a muted mic shows a red badge on the person's video tile *and* a red dot on their avatar in the world, visible to all.

## Text Chat

- **Channel-scoped** — messages are tagged with your current channel (your room, or "Lobby" on the open floor).
- **Follows you** — walk into a room and you see that room's thread; step out and you're back in the Lobby thread.
- **Panel UI** — message list with sender names (your own messages highlighted) and an input box.
- Typing in chat does not move your avatar.

## UI / HUD

- **Join screen** — enter a name to spawn.
- **Live presence** — "N online" count and your current channel shown in the top bar.
- **Video bar** — your tile plus a tile per connected peer, each showing live volume %, mute, and camera state.
- **Error boundary** — runtime crashes render the error on-screen instead of a blank page.

---

## Known Limitations (by MVP design)

- **Mesh scaling** — peer-to-peer mesh is ~6 people max (N² connections). Beyond that needs an SFU (LiveKit/Daily).
- **NAT traversal** — STUN-only; strict/corporate NATs need a TURN server.
- **No pathfinding** — click-to-move walks in a straight line and slides along walls; it does not route around them to a far-side destination.
- **Local only** — single server instance, no HTTPS, no persistence, no auth. Two real devices/people need HTTPS (for `getUserMedia`) + TURN.
- **Camera contention** — two tabs in the same browser fight over the webcam; test proximity calls across two different browsers or devices.

## Possible Next Steps

- Screen sharing (add a screen track to peer connections)
- A* pathfinding for click-to-move
- Emoji reactions / "knock to enter" a room
- Sprite-art avatars and tileset floor
- Deploy: HTTPS + TURN so it works off localhost
- Swap mesh → SFU for larger rooms

---

## Run

```
npm run dev
```

Open http://localhost:5173, enter a name. Open a second browser with another
name to test proximity calls and chat. WASD/arrows or click/drag to move.
