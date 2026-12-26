// Original route catalog for Prajwal's Timepass World.
// Mechanics were reconstructed from the public Strada client (17 roads x 24 km,
// left/right traffic, weather presets, progression), but every asset, palette,
// road shape and line of game code here is independently authored.

export const ROUTE_KM = 24
export const STEP = 8 // metres between centreline samples

// h = south, m = morning, d = day, s = sunset, n = night
export const ROUTES = [
  {
    id: 'italy', name: 'Passo Sera', country: 'Italy', side: 'right',
    theme: 'lake', time: 's', weather: 'clear', curve: 0.62, hills: 0.55,
    tagline: 'Lakeside bends in the last light.',
    colors: { top: '#173a5c', bottom: '#f6b47b', sun: '#ffe1a8', grass: '#55735a', hill: '#3d5c49', rock: '#9a9183', tree: '#2c5138', water: '#3f839c', road: '#3b4046' },
  },
  {
    id: 'india', name: 'Tea Hills', country: 'India', side: 'left',
    theme: 'tea', time: 'm', weather: 'rain', curve: 0.85, hills: 0.8,
    tagline: 'Narrow lanes through high-green gardens.',
    colors: { top: '#5e8fa6', bottom: '#d9e7c9', sun: '#fff4d2', grass: '#3f7a43', hill: '#2c5c37', rock: '#8c8068', tree: '#1f4d2c', water: '#5a9aa2', road: '#3a3f42' },
  },
  {
    id: 'swiss', name: 'Swiss Alps', country: 'Switzerland', side: 'right',
    theme: 'alpine', time: 'd', weather: 'clear', curve: 0.95, hills: 1,
    tagline: 'A technical climb above the glacial lake.',
    colors: { top: '#2e6fa8', bottom: '#cfe4f2', sun: '#fff9e6', grass: '#76907a', hill: '#6d7f85', rock: '#a9a39a', tree: '#31513f', water: '#4a93b5', road: '#41464c' },
  },
  {
    id: 'fuji', name: 'Mount Fuji', country: 'Japan', side: 'left',
    theme: 'shrine', time: 's', weather: 'clear', curve: 0.7, hills: 0.5,
    tagline: 'Red gates and blossom beside the lake.',
    colors: { top: '#2a4a75', bottom: '#f3c5b6', sun: '#ffe0c2', grass: '#617a58', hill: '#526173', rock: '#8b827c', tree: '#35543d', water: '#638fa8', road: '#3d4148' },
  },
  {
    id: 'ranwu', name: 'Ranwu Lake', country: 'Tibet, China', side: 'right',
    theme: 'plateau', time: 'd', weather: 'clear', curve: 0.6, hills: 0.9,
    tagline: 'The G318 along a turquoise plateau lake.',
    colors: { top: '#2c6fa3', bottom: '#d7e8ee', sun: '#fffbe8', grass: '#7d8d70', hill: '#6a7b76', rock: '#9a958a', tree: '#3c5a44', water: '#4ba6b0', road: '#43474a' },
  },
  {
    id: 'route66', name: 'Route 66', country: 'Arizona, USA', side: 'right',
    theme: 'mesa', time: 'h', weather: 'clear', curve: 0.35, hills: 0.3,
    tagline: 'Long views, mesas and roadside motels.',
    colors: { top: '#3f6ea0', bottom: '#f3c58c', sun: '#ffe3ad', grass: '#a9835d', hill: '#a76a4c', rock: '#bc7c58', tree: '#5f6a45', water: '#6fa4ad', road: '#46474a' },
  },
  {
    id: 'highlands', name: 'Highlands', country: 'Scotland', side: 'left',
    theme: 'loch', time: 'm', weather: 'rain', curve: 0.8, hills: 0.85,
    tagline: 'Blind bends between stone walls and loch.',
    colors: { top: '#4c6679', bottom: '#cfd8cf', sun: '#eef2e2', grass: '#4c6b4a', hill: '#59665f', rock: '#8a8b84', tree: '#2f4837', water: '#4d7385', road: '#3b4043' },
  },
  {
    id: 'norway', name: 'Atlantic Road', country: 'Norway', side: 'right',
    theme: 'bridges', time: 's', weather: 'clear', curve: 0.75, hills: 0.4,
    tagline: 'Island bridges under a long sunset.',
    colors: { top: '#22456e', bottom: '#f7b98e', sun: '#ffd8a6', grass: '#4d6b57', hill: '#3f5563', rock: '#868c88', tree: '#2b4a3a', water: '#3c7793', road: '#3f454b' },
  },
  {
    id: 'atacama', name: 'Atacama Salt Flats', country: 'Chile', side: 'right',
    theme: 'salt', time: 'd', weather: 'clear', curve: 0.28, hills: 0.25,
    tagline: 'Long straights on the edge of the salt basin.',
    colors: { top: '#3a79ad', bottom: '#e8d6b5', sun: '#fff3d5', grass: '#b9a382', hill: '#a98a6b', rock: '#c6a984', tree: '#6c7557', water: '#78aeb6', road: '#4b4b49' },
  },
  {
    id: 'iceland', name: 'Iceland Lava Fields', country: 'Iceland', side: 'right',
    theme: 'lava', time: 'm', weather: 'changing', curve: 0.5, hills: 0.45,
    tagline: 'Moss-covered lava under a shifting sky.',
    colors: { top: '#3c536b', bottom: '#c9d3cf', sun: '#e9eee5', grass: '#536a52', hill: '#4a4f50', rock: '#5d5c58', tree: '#3b5240', water: '#638c93', road: '#3d4143' },
  },
  {
    id: 'madeira', name: 'Madeira Cloud Road', country: 'Portugal', side: 'right',
    theme: 'cloud', time: 'm', weather: 'fog', curve: 1, hills: 1,
    tagline: 'ER105 above the clouds, from Porto Moniz.',
    colors: { top: '#68879b', bottom: '#dbe6df', sun: '#f4f6e8', grass: '#4e7a4d', hill: '#5b7265', rock: '#989185', tree: '#2e5237', water: '#6b9ba5', road: '#3e4449' },
  },
  {
    id: 'greatocean', name: 'Great Ocean Road', country: 'Australia', side: 'left',
    theme: 'coast', time: 's', weather: 'clear', curve: 0.8, hills: 0.6,
    tagline: 'Above Bass Strait from Lorne to Kennett River.',
    colors: { top: '#285684', bottom: '#f6c9a0', sun: '#ffe2b4', grass: '#5d7a4f', hill: '#526a55', rock: '#9d8e79', tree: '#31523b', water: '#3e87a3', road: '#404549' },
  },
  {
    id: 'hokkaido', name: 'Hokkaido Autumn Pass', country: 'Japan', side: 'left',
    theme: 'autumn', time: 'h', weather: 'clear', curve: 0.9, hills: 0.9,
    tagline: 'Birch and maple down the 273.',
    colors: { top: '#416c92', bottom: '#f0cf9f', sun: '#ffe6b8', grass: '#7d7d4d', hill: '#8b6b45', rock: '#9b8d79', tree: '#a85a30', water: '#5f8d9a', road: '#42464a' },
  },
  {
    id: 'blyde', name: 'Blyde Canyon', country: 'South Africa', side: 'left',
    theme: 'canyon', time: 'h', weather: 'clear', curve: 0.7, hills: 0.8,
    tagline: 'The R532 through escarpment country.',
    colors: { top: '#3b6f9b', bottom: '#e9c79d', sun: '#ffe3b5', grass: '#6f8355', hill: '#9a6c4e', rock: '#b07b58', tree: '#436039', water: '#6595a0', road: '#454849' },
  },
  {
    id: 'ladakh', name: 'Ladakh Indus Valley', country: 'India', side: 'left',
    theme: 'indus', time: 'd', weather: 'clear', curve: 0.55, hills: 1,
    tagline: 'Down NH1 past Magnetic Hill and Basgo.',
    colors: { top: '#286aa5', bottom: '#dbe7e6', sun: '#fff6df', grass: '#8a8f6c', hill: '#8d8270', rock: '#a89a82', tree: '#4a6343', water: '#5a9ba8', road: '#44484b' },
  },
  {
    id: 'srilanka', name: 'Sri Lanka South Coast', country: 'Sri Lanka', side: 'left',
    theme: 'tropical', time: 'h', weather: 'changing', curve: 0.6, hills: 0.3,
    tagline: 'The A2 past Koggala Lagoon.',
    colors: { top: '#3b7ba6', bottom: '#f1d3a8', sun: '#ffedc6', grass: '#4e8650', hill: '#4a6b4a', rock: '#9a927b', tree: '#256b3c', water: '#4b9aa4', road: '#3f4446' },
  },
  {
    id: 'yosemite', name: 'Yosemite Valley', country: 'United States', side: 'right',
    theme: 'valley', time: 'd', weather: 'clear', curve: 0.65, hills: 0.9,
    tagline: 'Along the Merced and Southside Drive.',
    colors: { top: '#3976a8', bottom: '#dce9e4', sun: '#fff5d9', grass: '#5e7c58', hill: '#77806f', rock: '#a89b8c', tree: '#35573c', water: '#5b96a3', road: '#414549' },
  },
]

// Bonus roads: unlocked through progression, not present in the original.
export const BONUS_ROUTES = [
  {
    id: 'midnight', name: 'Midnight Coast', country: 'Bonus · Night Run', side: 'right',
    theme: 'coast', time: 'n', weather: 'clear', curve: 0.9, hills: 0.5, bonus: true,
    tagline: 'A moonlit coastal road. Unlock with 2,000 coins.',
    colors: { top: '#070e24', bottom: '#243456', sun: '#cbd8ff', grass: '#233b3f', hill: '#1b2a3d', rock: '#4b5564', tree: '#17322f', water: '#183a5c', road: '#2b3038' },
  },
  {
    id: 'sakura', name: 'Sakura Ridge', country: 'Bonus · Dawn', side: 'left',
    theme: 'shrine', time: 'd', weather: 'changing', curve: 1.0, hills: 0.75, bonus: true,
    tagline: 'Cherry blossom switchbacks at first light. Unlock with 5,000 coins.',
    colors: { top: '#6a8fb8', bottom: '#f6d6d8', sun: '#fff0e6', grass: '#6e8a5d', hill: '#7a7080', rock: '#a29390', tree: '#c67f92', water: '#79a6bb', road: '#41464c' },
  },
]

export const DELHI = {
  id:'delhi',name:'Delhi',country:'India',side:'left',theme:'city',time:'m',weather:'clear',
  city:true,curve:0,hills:0,tagline:'Free roam through Paharganj, from Deshbandhu Gupta Road to the bazaar.',
  colors:{top:'#5484b0',bottom:'#eed8bf',sun:'#ffe4bd',grass:'#636554',hill:'#856e55',rock:'#99785b',tree:'#45633c',water:'#486a74',road:'#444343'},
}
export const ALL_ROUTES = [DELHI, ...ROUTES, ...BONUS_ROUTES]
export const routeById = (id) => ALL_ROUTES.find((r) => r.id === id) || ROUTES[0]

export function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hashRoute(id) {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

// Deterministic centreline for a whole 24 km road.
// Returns evenly spaced samples: { x, y, z, h, k, s }.
export function buildCenterline(route) {
  const rng = mulberry32(hashRoute(route.id))
  const length = ROUTE_KM * 1000
  const count = Math.floor(length / STEP) + 1
  const samples = new Array(count)
  const phase = [rng() * 9, rng() * 9, rng() * 9, rng() * 9]
  const freq = [0.00042, 0.00113, 0.00261, 0.00517]
  const amp = [0.0026, 0.0031, 0.0022, 0.0011]
  let x = 0, y = 0, z = 0, h = 0
  for (let i = 0; i < count; i++) {
    const s = i * STEP
    let k = 0
    for (let n = 0; n < freq.length; n++) k += amp[n] * route.curve * Math.sin(s * freq[n] + phase[n])
    // Long sweepers and tighter hairpins both occur, but never a wall.
    k = Math.max(-0.012, Math.min(0.012, k))
    samples[i] = { x, y, z, h, k, s }
    const slope = route.hills * (0.021 * Math.sin(s * 0.00071 + phase[1]) + 0.012 * Math.sin(s * 0.00193 + phase[3]))
    x += Math.sin(h) * STEP
    z += Math.cos(h) * STEP
    y += slope * STEP
    h += k * STEP
  }
  return samples
}

// Sample the centreline at any distance with linear interpolation.
export function sampleAt(samples, d) {
  const n = samples.length - 1
  const i = Math.max(0, Math.min(n - 1, Math.floor(d / STEP)))
  const t = Math.max(0, Math.min(1, (d - i * STEP) / STEP))
  const a = samples[i], b = samples[i + 1]
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
    h: a.h + (b.h - a.h) * t,
    k: a.k + (b.k - a.k) * t,
    s: d,
  }
}

// Right-hand vector for a heading where forward = (sin h, 0, cos h).
export function rightOf(h) {
  return { x: Math.cos(h), z: -Math.sin(h) }
}
