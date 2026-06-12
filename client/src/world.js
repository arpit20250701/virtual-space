// Static office layout. Coordinates are world-space pixels.
export const WORLD = { w: 960, h: 640, tile: 32 }
export const AVATAR_R = 14

const T = 10   // wall thickness
const DOOR = 80 // doorway gap (must exceed 2*AVATAR_R so people fit through)

// Rooms are channels (see roomAt) AND enclosures. Each has one doorway facing
// the central corridor so avatars can walk in and out.
export const ROOMS = [
  { label: 'Meeting Room', x: 60, y: 60, w: 300, h: 200, door: 'bottom', fill: '#13233b' },
  { label: 'Lounge', x: 600, y: 60, w: 300, h: 200, door: 'bottom', fill: '#13301f' },
  { label: 'Focus Pods', x: 60, y: 400, w: 240, h: 180, door: 'top', fill: '#101f3e' },
  { label: 'Game Corner', x: 660, y: 400, w: 240, h: 180, door: 'top', fill: '#2c1228' },
]

// build wall segments for one edge, splitting in two when it holds the door
const hedge = (x, y, w, door) => door
  ? [{ x: x - T / 2, y: y - T / 2, w: (w - DOOR) / 2 + T / 2, h: T },
     { x: x + (w + DOOR) / 2, y: y - T / 2, w: (w - DOOR) / 2 + T / 2, h: T }]
  : [{ x: x - T / 2, y: y - T / 2, w: w + T, h: T }]
const vedge = (x, y, h, door) => door
  ? [{ x: x - T / 2, y: y - T / 2, w: T, h: (h - DOOR) / 2 + T / 2 },
     { x: x - T / 2, y: y + (h + DOOR) / 2, w: T, h: (h - DOOR) / 2 + T / 2 }]
  : [{ x: x - T / 2, y: y - T / 2, w: T, h: h + T }]

const roomWalls = (r) => [
  ...hedge(r.x, r.y, r.w, r.door === 'top'),
  ...hedge(r.x, r.y + r.h, r.w, r.door === 'bottom'),
  ...vedge(r.x, r.y, r.h, r.door === 'left'),
  ...vedge(r.x + r.w, r.y, r.h, r.door === 'right'),
]

export const WALLS = ROOMS.flatMap(roomWalls)

// furniture you collide with (desks, tables, couch)
export const FURNITURE = [
  { x: 150, y: 130, w: 120, h: 55, type: 'table' }, // meeting table
  { x: 690, y: 110, w: 130, h: 45, type: 'couch' }, // lounge couch
  { x: 110, y: 460, w: 55, h: 38, type: 'desk' },   // focus desks
  { x: 195, y: 460, w: 55, h: 38, type: 'desk' },
  { x: 745, y: 465, w: 105, h: 55, type: 'pool' },  // pool table
]

// decorative, non-colliding (plants, rug)
export const DECOR = [
  { x: 330, y: 90, type: 'plant' },
  { x: 870, y: 90, type: 'plant' },
  { x: 90, y: 560, type: 'plant' },
  { x: 875, y: 560, type: 'plant' },
]

// everything solid the avatar must not pass through
export const SOLIDS = [...WALLS, ...FURNITURE]

// Which room a world-point sits in, or null for the open floor.
// The single source of truth for call channels and chat scoping.
export function roomAt(x, y) {
  for (const r of ROOMS) {
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r.label
  }
  return null
}
