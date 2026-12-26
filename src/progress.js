// Persistent player state. Everything stays in this browser, like the original.
import { ROUTES, ALL_ROUTES, ROUTE_KM } from './routes.js'

const KEY = 'veloce:save:v2'

export const CARS = [
  { id: 'stock', name: 'Factory', model: 'M6 Sera', cost: 0, top: 56, accel: 5.2, brake: 13, grip: 1, perk: 'A balanced starting car.' },
  { id: 'apex', name: 'Apex', model: 'Corsa 6S', cost: 40, top: 59, accel: 5.4, brake: 14, grip: 1.12, perk: '12% more grip while cornering.' },
  { id: 'pulse', name: 'Pulse', model: 'Strale 82', cost: 125, top: 63, accel: 6.6, brake: 14, grip: 1.04, perk: 'Strong acceleration below 80 km/h.' },
  { id: 'storm', name: 'Storm', model: 'Falco R', cost: 260, top: 61, accel: 5.8, brake: 15, grip: 1.18, perk: '18% more grip on wet roads.' },
  { id: 'aurora', name: 'Aurora', model: 'Veloce GT', cost: 900, top: 69, accel: 7.2, brake: 16, grip: 1.2, perk: 'Bonus car: highest top speed.' },
  { id:'freight', kind:'truck', name:'Atlas', model:'Box truck', cost:0, top:35, accel:3.2, brake:10, grip:.84, perk:'High cab and steady cruising.' },
  { id:'rang', kind:'truck', name:'Rangila', model:'Indian goods carrier', cost:0, top:30, accel:2.8, brake:9, grip:.8, perk:'Painted cargo bed and tandem rear axles.' },
  { id:'dart', kind:'bike', name:'Dart', model:'Sport 600', cost:0, top:61, accel:7.6, brake:15, grip:1.19, perk:'Quick cornering on narrow roads.' },
  { id:'vortex', kind:'bike', name:'Vortex', model:'Sport 1000', cost:0, top:68, accel:8, brake:16, grip:1.14, perk:'Full fairing and fast launches.' },
]

export const PAINTS = [
  { id: 'factory', name: 'Factory', color: '#61798f', cost: 0, need: null },
  { id: 'solar', name: 'Solar', color: '#ffb43b', cost: 20, need: 'Keep moving for 10 s in one drive.' },
  { id: 'laguna', name: 'Laguna', color: '#31c6b0', cost: 40, need: 'Keep moving for 60 s in one drive.' },
  { id: 'rose', name: 'Neon Rose', color: '#ff5f8d', cost: 80, need: 'Keep moving for 180 s in one drive.' },
  { id: 'glacier', name: 'Glacier', color: '#bfe9ff', cost: 60, need: 'Explore 500 m on each of 3 roads.' },
  { id: 'iris', name: 'Iris', color: '#a98cff', cost: 50, need: 'Finish a 3 km daily challenge.' },
  { id: 'ember', name: 'Ember', color: '#ff5638', cost: 120, need: 'Earn a 3-star medal.' },
]

export const DEFAULT_SETTINGS = {
  graphics: 'auto',      // auto | lite | smooth | hd
  weather: 'route',      // route | clear | rain | snow | fog | changing
  traffic: 'normal',     // off | light | normal | heavy
  music: 'afterglow',    // afterglow | highline | off
  steering: 'wheel',     // wheel | arrows | tilt
  assist: true,          // Easy drive
  autoGas: false,
  reduceMotion: false,
  autoPhoto: true,
  volume: 0.5,
}

function fresh() {
  return {
    coins: 0,
    distance: 0,
    car: 'stock',
    paint: 'factory',
    cars: CARS.filter(c=>!c.cost).map(c=>c.id),
    paints: ['factory'],
    roads: {},          // id -> { seen:[chunk numbers], best:{}, stamps:[], stars:{}, stage:0 }
    settings: { ...DEFAULT_SETTINGS },
    ghosts: {},         // `${road}:${km}` -> { ms, samples:[[d,l,t],...] }
    daily: {},          // `${day}:${km}` -> ms
    photos: [],         // data URLs (capped)
    seenHelp: false,
  }
}

let state = load()

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return fresh()
    const saved = JSON.parse(raw)
    const base = fresh()
    const merged = { ...base, ...saved, settings: { ...base.settings, ...(saved.settings || {}) } }
    merged.cars = [...new Set([...base.cars,...(Array.isArray(saved.cars)?saved.cars:[])])]
    if (!Array.isArray(merged.paints) || !merged.paints.includes('factory')) merged.paints = ['factory']
    merged.roads = merged.roads || {}
    merged.ghosts = merged.ghosts || {}
    merged.daily = merged.daily || {}
    merged.photos = Array.isArray(merged.photos) ? merged.photos.slice(-12) : []
    return merged
  } catch {
    return fresh()
  }
}

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* storage full or blocked */ }
}

export function get() { return state }
export function set(patch) { Object.assign(state, patch); save() }

export function roadState(id) {
  if (!state.roads[id]) state.roads[id] = { seen: [], best: {}, stamps: [], stars: {}, stage: 0 }
  const r = state.roads[id]
  r.seen = r.seen || []
  r.best = r.best || {}
  r.stamps = r.stamps || []
  r.stars = r.stars || {}
  return r
}

// Five coins for every new 100 m, on each road. Repeating a stretch pays again
// only on a different road, matching the original's rule.
export function claimDistance(id, metres) {
  const rs = roadState(id)
  let earned = 0
  const end = Math.floor(metres / 100)
  for (let chunk = 0; chunk <= end; chunk++) {
    if (!rs.seen.includes(chunk)) {
      rs.seen.push(chunk)
      earned += 5
      state.coins += 5
      state.distance += 100
    }
  }
  if (earned) save()
  return earned
}

export function exploredMetres(id) {
  return roadState(id).seen.length * 100
}

export function claimCityBlock(id,{x,z}){
  const seen=roadState(id).seen
  const key=`${Math.floor(x/100)}:${Math.floor(z/100)}`
  if(seen.includes(key))return 0
  seen.push(key)
  state.coins+=5
  state.distance+=100
  save()
  return 5
}

export function canAfford(cost) { return state.coins >= cost }

export function buyCar(id) {
  const car = CARS.find((c) => c.id === id)
  if (!car || state.cars.includes(id) || state.coins < car.cost) return false
  state.coins -= car.cost
  state.cars.push(id)
  state.car = id
  save()
  return true
}

export function equipCar(id) {
  if (!state.cars.includes(id)) return false
  state.car = id
  save()
  return true
}

export function buyPaint(id) {
  const paint = PAINTS.find((p) => p.id === id)
  if (!paint || state.paints.includes(id) || state.coins < paint.cost) return false
  state.coins -= paint.cost
  state.paints.push(id)
  state.paint = id
  save()
  return true
}

export function equipPaint(id) {
  if (!state.paints.includes(id)) return false
  state.paint = id
  save()
  return true
}

// Achievements that unlock paint for free, with the original's coin bonuses.
export function checkUnlocks(ctx) {
  const unlocked = []
  const grant = (id) => {
    if (!state.paints.includes(id)) {
      state.paints.push(id)
      const bonus = PAINTS.find((p) => p.id === id)?.cost || 0
      state.coins += bonus
      unlocked.push({ id, bonus })
    }
  }
  if (ctx.movingSeconds >= 10) grant('solar')
  if (ctx.movingSeconds >= 60) grant('laguna')
  if (ctx.movingSeconds >= 180) grant('rose')
  const full = ALL_ROUTES.filter((r) => exploredMetres(r.id) >= 500)
  if (full.length >= 3) grant('glacier')
  if (ctx.dailyFinish && ctx.dailyKm === 3) grant('iris')
  if (ctx.stars >= 3) grant('ember')
  if (unlocked.length) save()
  return unlocked
}

export function medalFor(ms, km) {
  // Par times tuned to a scenic pace; faster = more stars.
  const par = { 3: [135, 112, 95], 6: [270, 224, 190], 12: [540, 448, 380], 24: [1080, 896, 760] }[km] || [180, 150, 125]
  if (ms <= par[2]) return 3
  if (ms <= par[1]) return 2
  return 1
}

export function recordFinish({ road, km, ms, samples }) {
  const rs = roadState(road)
  const prev = rs.best[km]
  const best = prev ? Math.min(prev, ms) : ms
  const stars = Math.max(rs.stars[km] || 0, medalFor(ms, km))
  rs.best[km] = best
  rs.stars[km] = stars
  const isBest = !prev || ms < prev
  if (isBest && samples && samples.length) {
    state.ghosts[`${road}:${km}`] = { ms, samples }
  }
  save()
  return { best, stars, isBest }
}

export function recordStage(road, step) {
  const rs = roadState(road)
  if (step > (rs.stage || 0)) {
    rs.stage = step
    state.coins += 10
    save()
    return true
  }
  return false
}

export function recordStamp(road, stamp) {
  const rs = roadState(road)
  if (!rs.stamps.includes(stamp)) {
    rs.stamps.push(stamp)
    save()
    return true
  }
  return false
}

export function recordDaily(day, km, ms) {
  const key = `${day}:${km}`
  const prev = state.daily[key]
  if (!prev || ms < prev) { state.daily[key] = ms; save() }
  return state.daily[key]
}

export function getGhost(road, km) { return state.ghosts[`${road}:${km}`] || null }

export function addPhoto(dataUrl) {
  state.photos.push(dataUrl)
  if (state.photos.length > 12) state.photos = state.photos.slice(-12)
  save()
}

export function setSetting(key, value) {
  state.settings[key] = value
  save()
}

export function bonusUnlocked(id) {
  if (id === 'midnight') return state.coins >= 2000 || state.cars.includes('aurora')
  if (id === 'sakura') return state.coins >= 5000 || state.distance >= 100000
  return true
}

export function resetProgress() {
  state = fresh()
  try{
    for(const route of ALL_ROUTES)localStorage.removeItem(`veloce:resume:${route.id}`)
    localStorage.removeItem('veloce:delhi:pose')
  }catch{}
  save()
}

export function totalStars() {
  return ALL_ROUTES.reduce((sum, r) => {
    const stars = state.roads[r.id]?.stars || {}
    return sum + Object.values(stars).reduce((a, b) => a + b, 0)
  }, 0)
}

export function exportSave() { return JSON.stringify(state) }
export function importSave(json) {
  const parsed = JSON.parse(json)
  if (!parsed || typeof parsed !== 'object') throw new Error('Invalid save file')
  state = { ...fresh(), ...parsed }
  save()
}

export { ROUTES, ROUTE_KM }
