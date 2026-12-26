import { ALL_ROUTES, ROUTES, ROUTE_KM, routeById, mulberry32, hashRoute, sampleAt } from './routes.js'
import * as P from './progress.js'
import { createWorld } from './world.js'
import { Drive } from './game.js'
import * as audio from './audio.js'
import { bindPlaylist } from './playlist.js'
import { districtName } from './districts.js'

const $ = (s, root = document) => root.querySelector(s)
const $$ = (s, root = document) => [...root.querySelectorAll(s)]
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const fmt = (ms) => {
  if (!ms && ms !== 0) return '—'
  const s = ms / 1000
  const m = Math.floor(s / 60)
  const sec = (s - m * 60).toFixed(2).padStart(5, '0')
  return m ? `${m}:${sec}` : `${sec}s`
}
const today = () => Math.floor(Date.now() / 86400000)

let selectedIndex = 0
let trialKm = 3
let dailyKm = 3
let world = null
let drive = null
let session = null
let weatherStage = 0
let toastTimer = null
let postcardShouldResume = false

// ── Original artwork, generated locally ──────────────────────────────────
function heroArt(route) {
  const c = document.createElement('canvas')
  c.width = 1200; c.height = 620
  const g = c.getContext('2d')
  const col = route.colors
  const sky = g.createLinearGradient(0, 0, 0, 420)
  sky.addColorStop(0, col.top); sky.addColorStop(1, col.bottom)
  g.fillStyle = sky; g.fillRect(0, 0, 1200, 620)
  // sun
  const sx = 880, sy = route.time === 'n' ? 120 : 190
  const glow = g.createRadialGradient(sx, sy, 8, sx, sy, 280)
  glow.addColorStop(0, col.sun + 'ee'); glow.addColorStop(1, col.sun + '00')
  g.fillStyle = glow; g.fillRect(0, 0, 1200, 500)
  g.fillStyle = col.sun; g.beginPath(); g.arc(sx, sy, route.time === 'n' ? 26 : 44, 0, 7); g.fill()
  const rng = mulberry32(hashRoute(route.id))
  // mountain layers
  for (let layer = 0; layer < 3; layer++) {
    const base = 300 + layer * 48
    g.fillStyle = [col.hill, col.rock, col.tree][layer]
    g.globalAlpha = [0.5, 0.72, 0.9][layer]
    g.beginPath(); g.moveTo(0, 620)
    for (let x = 0; x <= 1200; x += 70) {
      const y = base - Math.abs(Math.sin(x * 0.004 + layer * 2 + rng() * 0.3)) * (70 + rng() * 90)
      g.lineTo(x, y)
    }
    g.lineTo(1200, 620); g.closePath(); g.fill()
  }
  g.globalAlpha = 1
  // water or ground
  const hasWater = ['lake', 'tea', 'alpine', 'shrine', 'plateau', 'loch', 'bridges', 'coast', 'indus', 'tropical'].includes(route.theme)
  if (hasWater) {
    const w = g.createLinearGradient(0, 400, 0, 620)
    w.addColorStop(0, col.water); w.addColorStop(1, '#10222c')
    g.fillStyle = w; g.fillRect(0, 440, 1200, 180)
    for (let i = 0; i < 22; i++) {
      g.fillStyle = 'rgba(255,255,255,.10)'
      g.fillRect(rng() * 1200, 450 + rng() * 160, 40 + rng() * 120, 2)
    }
  } else {
    g.fillStyle = col.grass; g.fillRect(0, 440, 1200, 180)
  }
  // road perspective
  g.fillStyle = col.road
  g.beginPath(); g.moveTo(430, 620); g.lineTo(560, 420); g.lineTo(650, 420); g.lineTo(880, 620); g.closePath(); g.fill()
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3
  g.beginPath(); g.moveTo(470, 620); g.lineTo(580, 424); g.moveTo(845, 620); g.lineTo(631, 424); g.stroke()
  g.fillStyle = 'rgba(255,255,255,.7)'
  for (let i = 0; i < 6; i++) {
    const t = i / 6
    const y = 430 + t * 190
    const x = 605 + t * 70
    g.fillRect(x - 2, y, 4 + t * 6, 6 + t * 12)
  }
  // foreground trees
  for (let i = 0; i < 16; i++) {
    const x = rng() * 1200
    if (x > 400 && x < 900) continue
    const h = 40 + rng() * 90
    g.fillStyle = col.tree
    g.beginPath(); g.moveTo(x, 620); g.lineTo(x - h * 0.28, 620 - h); g.lineTo(x + h * 0.28, 620 - h); g.closePath(); g.fill()
  }
  const v = g.createLinearGradient(0, 0, 0, 620)
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(3,10,14,.45)')
  g.fillStyle = v; g.fillRect(0, 0, 1200, 620)
  return c.toDataURL('image/jpeg', 0.8)
}

const CAR_ART = {
  stock: '<svg viewBox="0 0 220 70"><path d="M10 52h200l-8-16-30-6-22-14H82L60 28 28 34Z" fill="#d8dde0"/><path d="M86 18h44l18 14H68Z" fill="#21323c"/><circle cx="58" cy="53" r="12" fill="#0a1116" stroke="#8fa3aa" stroke-width="4"/><circle cx="164" cy="53" r="12" fill="#0a1116" stroke="#8fa3aa" stroke-width="4"/></svg>',
  apex: '<svg viewBox="0 0 220 70"><path d="M8 52q38-4 66-24 30-18 68 2l34 14 36 8v0Z" fill="#d8dde0"/><path d="M92 20q24-14 52 0l22 10H74Z" fill="#21323c"/><circle cx="58" cy="53" r="12" fill="#0a1116" stroke="#8fa3aa" stroke-width="4"/><circle cx="164" cy="53" r="12" fill="#0a1116" stroke="#8fa3aa" stroke-width="4"/></svg>',
  pulse: '<svg viewBox="0 0 220 70"><path d="M8 52V28h30l22-14h32l26 14h38l10 10 46 4v10Z" fill="#d8dde0"/><path d="M64 18h28l22 12H50Z" fill="#21323c"/><circle cx="58" cy="53" r="12" fill="#0a1116" stroke="#8fa3aa" stroke-width="4"/><circle cx="164" cy="53" r="12" fill="#0a1116" stroke="#8fa3aa" stroke-width="4"/></svg>',
  storm: '<svg viewBox="0 0 220 70"><path d="M8 52 14 30l34-4 18-10h34l30 14 32 6 50 12v4Z" fill="#d8dde0"/><path d="M70 18h30l28 12H56Z" fill="#21323c"/><circle cx="58" cy="53" r="12" fill="#0a1116" stroke="#8fa3aa" stroke-width="4"/><circle cx="164" cy="53" r="12" fill="#0a1116" stroke="#8fa3aa" stroke-width="4"/></svg>',
  aurora: '<svg viewBox="0 0 220 70"><path d="M6 52h208l-10-18-34-8-24-14H82L58 28 26 36Z" fill="#d8dde0"/><path d="M84 16h46l26 16H62Z" fill="#21323c"/><path d="M36 40h148" stroke="#ffc46b" stroke-width="3"/><circle cx="58" cy="53" r="12" fill="#0a1116" stroke="#8fa3aa" stroke-width="4"/><circle cx="164" cy="53" r="12" fill="#0a1116" stroke="#8fa3aa" stroke-width="4"/></svg>',
}
function carArt(id, color = '#d8dde0') {
  const kind=P.CARS.find(c=>c.id===id)?.kind
  let svg=CAR_ART[id]||CAR_ART.stock
  if(kind){
    const truck=kind==='truck',indian=id==='rang'
    const body=truck?`<path fill="${indian?'#c44827':'#d8dde0'}" d="M24 10h110v41H24z"/>
      <path stroke="${indian?'#ffc46b':'#358aab'}" stroke-width="5" d="M24 20h110M24 38h110"/>
      <path fill="#d8dde0" d="M138 13h33l15 22v19h-48z"/><path fill="#152b37" d="M145 17h24l10 17h-34z"/>`:
      `<path stroke="#c2d4dd" stroke-width="5" fill="none" d="M65 49l41-8 30-26 19 34"/>
      <path fill="#d8dde0" d="M42 20l54 8q18-21 39-5l-6-16 25 18-19 8-13 20H92L81 35z"/>
      <path stroke="${id==='dart'?'#f29943':'#46b6c6'}" stroke-width="5" d="M94 40l34-10"/>`
    svg=`<svg viewBox="0 0 220 70">${body}${(truck?(indian?[46,72,163]:[50,163]):[65,155]).map(x=>`<circle cx="${x}" cy="51" r="${truck?11:15}" fill="#101820" stroke="#8395a2" stroke-width="4"/><circle cx="${x}" cy="51" r="5" fill="#bac4ca"/>`).join('')}</svg>`
  }
  return 'data:image/svg+xml,'+encodeURIComponent(svg.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ').replaceAll('#d8dde0',color))
}

function toast(text) {
  const el = $('#toast')
  el.textContent = text
  el.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400)
}

// ── navigation ────────────────────────────────────────────────────────────
function showScreen(id) {
  $$('.screen').forEach((s) => s.classList.toggle('active', s.id === id))
  $$('.nav-link').forEach((b) => b.classList.toggle('active', b.dataset.nav === id))
  if (id !== 'drive') $('#loadingOverlay').hidden = true
  if (id === 'home') renderHome()
  if (id === 'garage') renderGarage()
  if (id === 'passport') renderPassport()
  if (id === 'daily') renderDaily()
  if (id === 'settings') syncSettings()
  updateWallets()
}
function updateWallets() {
  const coins = P.get().coins
  $$('.wallet span:last-child').forEach((e) => { e.textContent = coins })
}

function routeAvailable(r) { return !r.bonus || P.bonusUnlocked(r.id) }

function renderHome() {
  const route = ALL_ROUTES[selectedIndex]
  const rs = P.roadState(route.id)
  $('#routeCountry').textContent = `${route.country.toUpperCase()} · ROUTE ${String(selectedIndex + 1).padStart(2, '0')} / ${ALL_ROUTES.length}`
  $('#routeTitle').textContent = route.name
  $('#routeTagline').textContent = route.tagline
  $('#routeKm').textContent = route.city?'Free roam':`${ROUTE_KM} km`
  $('#trialPicker').hidden=$('#btnTrial').hidden=!!route.city
  $('#btnFree span').textContent=route.city?'Explore Delhi':'Free drive'
  $('#btnFree small').textContent=route.city?'Turn at any junction':'No clock · save & return'
  $('#statBest').parentElement.hidden=!!route.city
  $('#statMedals').parentElement.hidden=!!route.city
  $('#statStamps').parentElement.hidden=!!route.city
  $('#routeSide').textContent = route.side === 'right' ? 'Keep right' : 'Keep left'
  const wx = P.get().settings.weather
  $('#routeWeather').textContent = wx === 'route' ? (route.weather === 'clear' ? 'Clear' : route.weather[0].toUpperCase() + route.weather.slice(1)) : wx
  const preview = new Image()
  preview.onerror = () => {
    if (route === ALL_ROUTES[selectedIndex]) $('#heroArt').style.backgroundImage = `url("${heroArt(route)}")`
  }
  preview.src = `public/assets/previews/${route.id}.jpg`
  $('#heroArt').style.backgroundImage = `url("${preview.src}")`
  const strip = $('#routeStrip')
  if(!strip.children.length)strip.innerHTML=ALL_ROUTES.map((r,i)=>`<button class="route-chip" data-i="${i}" data-route="${r.id}" style="background-image:linear-gradient(0deg,#030d16f5,transparent 95%),url(public/assets/previews/${r.id}.jpg)">
    <small>${String(i+1).padStart(2,'0')} / ${r.country}</small>${r.name}</button>`).join('')
  for(const [i,button] of [...strip.children].entries()){
    button.classList.toggle('active',i===selectedIndex)
    button.classList.toggle('locked',!routeAvailable(ALL_ROUTES[i]))
    button.setAttribute('aria-pressed',String(i===selectedIndex))
  }
  const active=strip.children[selectedIndex]
  strip.scrollLeft=active.offsetLeft-(strip.clientWidth-active.offsetWidth)/2
  $('#trialLabel').textContent = `${trialKm} km · beat your best`
  const explored = P.exploredMetres(route.id)
  $('#statExplored').textContent = route.city?`${rs.seen.length} blocks`:`${(explored / 1000).toFixed(1)} km`
  $('#statBest').textContent = rs.best[3] ? fmt(rs.best[3]) : '—'
  $('#statStamps').textContent = rs.stamps.length
  $('#statMedals').textContent = Object.values(rs.stars).reduce((a, b) => a + b, 0)
  const resumed = Drive.resumeDistance(route.id)
  $('#btnResume').disabled = resumed < (route.city?1:100)
  $('#btnResume').textContent = !$('#btnResume').disabled ? `Resume · ${(resumed / 1000).toFixed(1)} km` : 'Resume saved drive'
  const car = P.CARS.find((c) => c.id === P.get().car) || P.CARS[0]
  const paint = P.PAINTS.find((p) => p.id === P.get().paint) || P.PAINTS[0]
  $('#homeCarArt').style.backgroundImage = `url("${carArt(car.id, paint.color)}")`
  $('#homeCarName').textContent = `${car.model} · ${paint.name}`
}

function selectRoute(i) {
  const next = (i + ALL_ROUTES.length) % ALL_ROUTES.length
  const r = ALL_ROUTES[next]
  if (!routeAvailable(r)) {
    toast(r.id === 'midnight' ? 'Reach 2,000 coins to unlock Midnight Coast' : 'Explore 100 km to unlock Sakura Ridge')
    return
  }
  selectedIndex=next
  renderHome()
}

// ── garage ────────────────────────────────────────────────────────────────
function renderGarage() {
  const s = P.get()
  const kind=$('#vehicleFilter .active').dataset.kind
  $('#carGrid').innerHTML = P.CARS.filter(c=>kind==='all'||(c.kind||'car')===kind).map((c) => {
    const owned = s.cars.includes(c.id)
    const equipped = s.car === c.id
    const stat = (label, v, max) => `<div class="barline">${label}<i><b style="width:${Math.round(v / max * 100)}%"></b></i></div>`
    return `<div class="car-card ${equipped ? 'equipped' : ''}" data-car="${c.id}">
      <div class="art" style="background-image:url('${carArt(c.id)}')"></div>
      <h4>${c.name}</h4><span class="model">${c.model}</span>
      <span class="perk">${c.perk}</span>
      <div class="bars">${stat('TOP', c.top, 70)}${stat('ACCEL', c.accel, 8)}${stat('GRIP', c.grip, 1.3)}</div>
      <button class="${equipped ? 'ghost-btn' : 'primary'}" data-action="${equipped ? 'equipped' : owned ? 'equip' : 'buy'}" ${equipped ? 'disabled' : ''}>${equipped ? 'Equipped ✓' : owned ? 'Equip' : `◉ ${c.cost}`}</button>
    </div>`
  }).join('')
  $('#paintGrid').innerHTML = P.PAINTS.map((p) => {
    const owned = s.paints.includes(p.id)
    const equipped = s.paint === p.id
    return `<button class="paint ${equipped ? 'equipped' : ''}" data-paint="${p.id}" ${equipped ? 'disabled' : ''}>
      <span class="swatch" style="background:${p.color}"></span>
      <span><b>${p.name}</b><small>${equipped ? 'Equipped' : owned ? 'Owned · equip' : `◉ ${p.cost} · ${p.need || ''}`}</small></span>
    </button>`
  }).join('')
}

// ── passport ──────────────────────────────────────────────────────────────
function renderPassport() {
  const s = P.get()
  const explored = ALL_ROUTES.reduce((a, r) => a + P.exploredMetres(r.id), 0)
  $('#passportSummary').textContent = `${(explored / 1000).toFixed(0)} km across ${ALL_ROUTES.filter((r) => P.exploredMetres(r.id) > 0).length} roads`
  $('#stampGrid').innerHTML = ALL_ROUTES.map((r) => {
    const rs = s.roads[r.id] || {}
    const stars = Object.values(rs.stars || {}).reduce((a, b) => a + b, 0)
    const open = P.exploredMetres(r.id) > 0
    return `<div class="stamp ${open ? '' : 'locked'}">
      <div class="medal" style="background:linear-gradient(135deg,${r.colors.hill},${r.colors.rock})">${open ? (stars ? '★'.repeat(Math.min(3, stars)) : r.id.slice(0, 2).toUpperCase()) : '?'}</div>
      <b>${r.name}</b><small>${r.city?`${rs.seen?.length||0} blocks`:`${(P.exploredMetres(r.id) / 1000).toFixed(1)} km · ${rs.stamps?.length || 0} stops`}</small>
    </div>`
  }).join('')
  $('#photoGrid').innerHTML = s.photos.length
    ? s.photos.map((src, i) => `<img src="${src}" alt="Postcard ${i + 1}">`).join('')
    : '<p class="empty">No postcards yet. Tap the camera while driving.</p>'
}

// ── daily ─────────────────────────────────────────────────────────────────
function dailyRoute() { return ROUTES[(today() + 3) % ROUTES.length] }
function renderDaily() {
  const d = today(), r = dailyRoute()
  $('#dailyDate').textContent = `DAY ${d} · UTC`
  $('#dailyRoute').textContent = `${r.name} · ${r.country}`
  $('#dailyDesc').textContent = `Stock car · ${r.weather === 'clear' ? 'clear' : r.weather} weather · ${dailyKm} km. Changing car or weather ends the attempt.`
  $('#dailyBest').textContent = fmt(P.get().daily[`${d}:${dailyKm}`])
}
function startDaily() {
  audio.unlock()
  const r = dailyRoute()
  selectedIndex = ALL_ROUTES.findIndex((x) => x.id === r.id)
  startDrive({ mode: 'daily', km: dailyKm, route: r, day: today(), startD: 0 })
}
function shareLink(ms) {
  return `${location.origin}${location.pathname}#trial=${today()}.${session?.km || trialKm}.${ms}.${session?.route.id || ALL_ROUTES[selectedIndex].id}`
}
function checkFriend() {
  const raw = $('#friendLink').value.trim()
  const m = /trial=(\d+)\.(\d+)\.(\d+)\.([a-z0-9-]+)/.exec(raw)
  if (!m) { $('#friendResult').textContent = 'That link does not look like a challenge.'; return }
  const [, day, km, ms, id] = m
  const rs = P.get().roads[id] || {}
  const mine = rs.best?.[km]
  if (!mine) { $('#friendResult').textContent = `They ran ${fmt(+ms)} on ${routeById(id).name}. Drive it to set your time.`; return }
  const gap = mine - +ms
  const road = routeById(id)
  $('#friendResult').textContent = `${road.name} · ${km} km — their ${fmt(+ms)} vs your ${fmt(mine)} · ${gap > 0 ? 'you are ' + fmt(gap) + ' behind' : 'you are ' + fmt(-gap) + ' ahead'}. (Day ${day})`
}

// ── settings ──────────────────────────────────────────────────────────────
function syncSettings() {
  const s = P.get().settings
  for(const select of document.querySelectorAll('#fineTune select'))select.value=s[select.name]||'preset'
  for (const [id, key] of [['setGraphics', 'graphics'], ['setWeather', 'weather'], ['setTraffic', 'traffic'], ['setMusic', 'music'], ['setSteering', 'steering']]) {
    const el = $('#' + id); if (el) el.value = s[key]
  }
  $('#setVolume').value = s.volume
  $('#setAssist').checked = s.assist
  $('#setAuto').checked = s.autoGas
  $('#setAutoPhoto').checked = s.autoPhoto
  $('#setReduce').checked = s.reduceMotion
  $('#homeWeather').value = s.weather
  $('#homeMusic').value = s.music
}
function bindSettings() {
  for(const [key,label,values] of [
    ['resolution','Render scale',{'0.75':'75%',1:'100%',1.25:'125%'}],
    ['textures','Texture filtering',{2:'2×',8:'8×',16:'16×'}],
    ['distance','Draw distance',{64:'512 m',90:'720 m',108:'864 m'}],
    ['vegetation','Tree density',{4:'Sparse',8:'Full',12:'Dense'}],
    ['shadows','Shadows'],['reflections','Reflections'],['ao','Ambient occlusion'],
    ['terrain','Detailed peaks'],['aa','SMAA'],['particles','Weather particles'],
    ['post','Film and bloom'],['vehicle','Wheel detail'],['dynamic','Dynamic resolution']
  ]){
    const row=document.createElement('label'),select=document.createElement('select')
    row.className='field'
    row.textContent=label
    select.name=key
    select.add(new Option('Preset','preset'))
    for(const [value,text] of Object.entries(values||{on:'On',off:'Off'}))select.add(new Option(text,value))
    select.onchange=()=>P.setSetting(key,select.value)
    row.append(select)
    $('#fineTune').append(row)
  }
  for(const id of ['setWeather','homeWeather']){
    for(const [key,label] of Object.entries({overcast:'Overcast',mist:'Mountain mist',golden:'Golden hour',sunset:'Sunset',night:'Night'}))
      $('#'+id).add(new Option(label,key))
  }
  const map = [['setGraphics', 'graphics'], ['setWeather', 'weather'], ['setTraffic', 'traffic'], ['setMusic', 'music'], ['setSteering', 'steering']]
  map.forEach(([id, key]) => $('#' + id).addEventListener('change', (e) => {
    P.setSetting(key, e.target.value)
    const s = P.get().settings
    if (key === 'music') audio.setStation(s.music)
    if (key === 'weather' && world) world.setWeather(s.weather === 'route' ? session.route.weather : s.weather)
    if (key === 'graphics' && world) world.setQuality(s.graphics)
    if (key === 'traffic' && world?.setTraffic) world.setTraffic(s.traffic)
    syncSettings(); toast(`${key} saved`)
  }))
  $('#setVolume').addEventListener('input', (e) => { P.setSetting('volume', +e.target.value); audio.setVolume(+e.target.value) })
  $('#setAssist').addEventListener('change', (e) => P.setSetting('assist', e.target.checked))
  $('#setAuto').addEventListener('change', (e) => P.setSetting('autoGas', e.target.checked))
  $('#setAutoPhoto').addEventListener('change', (e) => P.setSetting('autoPhoto', e.target.checked))
  $('#setReduce').addEventListener('change', (e) => P.setSetting('reduceMotion', e.target.checked))
  $('#homeWeather').addEventListener('change', (e) => { P.setSetting('weather', e.target.value); syncSettings(); renderHome() })
  $('#homeMusic').addEventListener('change', (e) => { P.setSetting('music', e.target.value); audio.setStation(e.target.value); syncSettings() })
}

// ── driving session ───────────────────────────────────────────────────────
async function startDrive(opts) {
  stopDrive(false)
  const s = P.get().settings
  session = { mode: opts.mode, km: opts.km, route: opts.route, day: opts.day || today() }
  const localSession = session
  showScreen('drive')
  const canvas = $('#view')
  const vehicle=P.CARS.find(c=>c.id===P.get().car)||P.CARS[0]
  $('#loadingOverlay').textContent = `Loading ${districtName(opts.route)}…`
  $('#loadingOverlay').hidden = false
  $('#cityTools').hidden=!opts.route.city
  try{
    let mapData
    if(opts.route.city){
      const response=await fetch('public/assets/delhi.json')
      if(!response.ok)throw Error('Delhi map unavailable')
      mapData=await response.json()
      if(session!==localSession)return
    }
    world=createWorld(opts.route,canvas,s.graphics,{...s,model:vehicle.id,kind:vehicle.kind,mapData})
  }catch(err){
    console.error(err)
    if(session===localSession){stopDrive();toast('Could not load this map. Please try again.')}
    return
  }
  const localWorld = world
  const paint = P.PAINTS.find((p) => p.id === P.get().paint) || P.PAINTS[0]
  world.setCarColor(paint.color)
  buildTach(audio.rpmLimit(vehicle))
  const wx = s.weather === 'route' ? (opts.route.weather === 'changing' ? 'changing' : opts.route.weather) : s.weather
  world.setWeather(wx)
  weatherStage = 0
  $('#hudPlace').textContent = districtName(opts.route)
  $('#autoGasPill').setAttribute('aria-pressed', String(s.autoGas))
  $('#driveModeLabel').textContent = opts.mode === 'free' ? 'TOUR' : opts.mode.toUpperCase()
  $('#hudDistance').textContent = '0.00 km'
  $('#hudPostcardText').textContent = `Postcard · 0 / ${opts.km} km ◉ 0`
  const ghost = P.getGhost(opts.route.id, opts.km)
  drive = new Drive(world, opts.route, {
    mode: opts.mode, km: opts.km, day: session.day, startD: opts.startD || 0, ghost,
    onEvent, onUpdate,
  })
  try {
    await localWorld.warmup(drive.state)
  } catch (error) {
    console.error('Drive preparation failed', error)
    if (world === localWorld) stopDrive()
    return
  }
  if (world !== localWorld || session !== localSession) return
  $('#loadingOverlay').hidden = true
  drive.attach()
  drive.start()
  if(opts.route.city)toast('Free roam · Hold brake at rest to reverse')
}

function stopDrive(goHome = true) {
  playlist.stop()
  if (drive) { drive.stop(); drive = null }
  if (world) { world.dispose(); world = null }
  session = null
  if (goHome) showScreen('home')
}


const startAngle = -130, sweep = 260
function buildTach(limit) {
  const ticks = $('#tachTicks')
  const nums = $('#tachNums')
  if (!ticks || !nums || ticks.dataset.built===String(limit)) return
  ticks.dataset.built = String(limit)
  const tcount=limit/100
  const stop = startAngle + sweep
  const warning = limit*0.89/100
  const wAngle = startAngle + warning*sweep/tcount
  const arc = (angle,r)=>{const t=(angle-90)*Math.PI/180; return [132+r*Math.cos(t),132+r*Math.sin(t)]}
  const path=(a,b,r)=>`M${arc(a,r)[0].toFixed(2)} ${arc(a,r)[1].toFixed(2)}A${r} ${r} 0 ${b-a>180?1:0} 1 ${arc(b,r)[0].toFixed(2)} ${arc(b,r)[1].toFixed(2)}`
  const line=(a,r1,r2)=>{const p1=arc(a,r1),p2=arc(a,r2); return `<line x1="${p1[0].toFixed(2)}" y1="${p1[1].toFixed(2)}" x2="${p2[0].toFixed(2)}" y2="${p2[1].toFixed(2)}" />`}
  let major='', mid='', minor='', red='', labels=''
  for(let i=0;i<=tcount;i++){
    const a = startAngle + i*sweep/tcount
    const l=i%10===0, m=i%5===0
    const d=line(a,116.3,l?105.25:m?109.35:112.93)
    if(i>warning) red+=d; else if(l) major+=d; else if(m) mid+=d; else minor+=d
    if(l){const xy=arc(a,92.9); labels+=`<text x="${xy[0].toFixed(1)}" y="${(xy[1]+4.9).toFixed(1)}" fill="${i>warning?'#ff8575':'#f9faf9'}">${i/10}</text>`}
  }
  $('#tachArc').setAttribute('d', path(startAngle, wAngle, 122))
  $('#tachRedArc').setAttribute('d', path(wAngle, stop, 122))
  ticks.innerHTML = `<g stroke="#f9f9f7a8" stroke-width=".85">${minor}</g><g stroke="#fcfcfbd4" stroke-width="1.13">${mid}</g><g stroke="#fff" stroke-width="1.85">${major}</g><g stroke="#ff7461" stroke-width="1.28">${red}</g>`
  nums.innerHTML = labels
}

function updateTach(st,limit){
  const rpm=st.rpm||0
  const angle = startAngle + (rpm/limit)*sweep
  const needle = $('#tachNeedle')
  if (needle) needle.setAttribute('transform', `rotate(${angle} 132 132)`)
  const gear = $('#gearBox')
  if (gear) gear.textContent = st.reverse?'R':String(st.gear||1)
}
function onEvent(name, data) {
  if (name === 'coin') toast(`+${data.amount} coins · new road discovered`)
  if (name === 'stage') toast(`${data.step / 10} km split · +10 coins`)
  if (name === 'stamp') {
    toast(`Photo stop ${data.index} added to your passport`)
    if (P.get().settings.autoPhoto && world) {
      try { P.addPhoto(world.capture()) } catch {}
    }
  }
  if (name === 'autoGas') { $('#autoGasPill').setAttribute('aria-pressed', String(data.on)); toast(data.on ? 'Auto Gas on' : 'Auto Gas off') }
  if (name === 'hit') {
    const sev = data?.severity || .6
    toast(sev > .85 ? 'Heavy impact · regaining control' : data?.lateralHit ? 'Sideswipe · traffic contact' : 'Traffic collision')
    const el = $('#impactFlash')
    if (el && P.get().settings.reduceMotion !== true) {
      el.classList.add('show')
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('show')))
    }
  }
  if (name === 'finish') {
    Drive.clearResume(session.route.id)
    showResult(data)
  }
}

function onUpdate(st, d) {
  if (!world) return
  $('#tachSpeed').textContent = d.speedKmh
  updateTach(st,audio.rpmLimit(d.car))
  const firstLeg = session.route.id === 'italy' && d.goal >= 3700 && st.d < 3700
  $('#hudWaypointName').textContent = firstLeg ? 'Val di Rocca' : session.route.name
  const remaining = Math.max(0,(firstLeg ? 3700 : d.goal)-st.d)
  $('#hudDistance').textContent = session.mode === 'free' ? (remaining<1000 ? `${Math.round(remaining)} m` : `${(remaining/1000).toFixed(1)} km`) : fmt(st.elapsed * 1000)
  const bar = $('#hudBar'); if (bar) bar.style.width = `${(d.progress * 100).toFixed(1)}%`
  const pbar = $('#hudPostcardBar'); if (pbar) pbar.style.width = `${(d.progress * 100).toFixed(1)}%`
  $('#hudPostcardText').textContent = `Postcard · ${(st.d / 1000).toFixed(1)} / ${session.km} km  ◉ ${P.get().coins}`
  if(st.city){
    $('#hudWaypointName').textContent=st.city.edge?'Map edge · reverse':st.city.street||'Deshbandhu Gupta Road'
    $('#hudDistance').textContent=''
    $('#driveModeLabel').textContent=st.reverse?'REVERSE':'CITY'
    $('#hudPostcardText').textContent=`Delhi · ${(st.d/1000).toFixed(1)} km  ◉ ${P.get().coins}`
  }
  if (st.ghost?.active) {
    const delta = st.d - st.ghost.d
    $('#ghostReadout').hidden = false
    $('#ghostReadout').textContent = `${delta >= 0 ? '+' : ''}${(delta / 1000).toFixed(2)} km vs best`
  } else $('#ghostReadout').hidden = true
  // Changing weather cycles through conditions.
  const selected=P.get().settings.weather
  if ((selected==='route'?session.route.weather:selected)==='changing') {
    const stage=Math.floor(st.elapsed/22)%3
    if (weatherStage!==stage) {
      weatherStage=stage
      world.setWeather(['clear', 'rain', 'fog'][weatherStage])
      toast(['Clearing skies', 'Rain arriving', 'Fog rolling in'][weatherStage])
    }
  }
  if (st.offroad && !onUpdate._off) { toast('Off the road — ease back gently'); onUpdate._off = true }
  if (!st.offroad) onUpdate._off = false
  // minimap + steering visual
  const heading=st.city?.h??st.headingError
  if (onUpdate.mapState !== st || Math.abs(st.d-onUpdate.mapD)>.4 || Math.abs(heading-onUpdate.mapHeading)>.005) {
    drawMinimap(st, d)
    onUpdate.mapState=st
    onUpdate.mapD=st.d
    onUpdate.mapHeading=heading
  }
  const wheel = $('#steeringWheel')
  wheel.style.transform = `rotate(${-st.steer * 95}deg)`
  $('#touchBrake').classList.toggle('active', !!st.braking)
  $('#touchGas').classList.toggle('active', st.throttle > .1)
}

function drawMinimap(st, d) {
  const el = $('#minimap'); if (!el || !world) return
  const g = el.getContext('2d')
  const w = el.width, h = el.height
  const cx=w/2, cy=h/2, R=w*0.47
  g.clearRect(0, 0, w, h)
  g.save()
  g.beginPath(); g.arc(cx,cy,R,0,Math.PI*2); g.clip()
  // background / terrain
  g.fillStyle = '#394643'
  g.fillRect(0,0,w,h)
  if(st.city){
    world.cityMap.draw(g,st.city,cx,cy)
    $('.minimap-n').style.transform=`translate(-50%,-50%) rotate(${st.city.h}rad) translateY(calc(var(--map) * -.43)) rotate(${-st.city.h}rad)`
  }else{
  // water wedge like Strada map
  g.fillStyle = 'rgba(54,132,146,0.92)'
  g.beginPath()
  g.moveTo(0, h*0.18); g.quadraticCurveTo(w*0.35, h*0.35, w*0.28, h*0.72); g.quadraticCurveTo(w*0.18, h*0.92, 0, h); g.closePath(); g.fill()
  // soft contours
  g.strokeStyle = '#162727aa'; g.lineWidth = 1.5
  for (let i=0;i<15;i++){
    g.beginPath()
    for(let y=0;y<=h;y+=3) g.lineTo(40+i*15+14*Math.sin(y*.036+i*.47)+6*Math.cos(y*.08),y)
    g.stroke()
  }
  const origin = sampleAt(world.centerline, st.d)
  const heading = origin.h + st.headingError
  const sin = Math.sin(heading), cos = Math.cos(heading)
  g.beginPath()
  for (let ahead = -300; ahead <= 300; ahead += 6) {
    const p = sampleAt(world.centerline, st.d + ahead)
    const x = p.x - origin.x - st.lateral * Math.cos(origin.h)
    const z = p.z - origin.z + st.lateral * Math.sin(origin.h)
    g.lineTo(cx - (x*cos - z*sin)*.65, cy - (x*sin + z*cos)*.65)
  }
  g.strokeStyle = '#243842'; g.lineWidth = 11; g.stroke()
  g.strokeStyle = '#ffcc57'; g.lineWidth = 5; g.stroke()
  $('.minimap-n').style.transform = `translate(-50%,-50%) rotate(${heading}rad) translateY(calc(var(--map) * -.43)) rotate(${-heading}rad)`
  }
  // player arrow
  g.fillStyle = '#f7f7f5'
  g.beginPath(); g.moveTo(cx, cy-8); g.lineTo(cx+7, cy+7); g.lineTo(cx, cy+4); g.lineTo(cx-7, cy+7); g.closePath(); g.fill()
  g.restore()
  // ring
  g.strokeStyle='rgba(255,255,255,0.18)'; g.lineWidth=2; g.beginPath(); g.arc(cx,cy,R,0,Math.PI*2); g.stroke()
}

function showResult(data) {
  const cm = $('#resultOverlay')
  $('#resultEyebrow').textContent = data.mode === 'daily' ? 'DAILY CHALLENGE' : 'TIME TRIAL'
  $('#resultTitle').textContent = data.isBest ? 'A new personal best.' : 'Route complete.'
  $('#resultTime').textContent = fmt(data.ms)
  $('#resultStars').textContent = '★'.repeat(data.stars) + '☆'.repeat(3 - data.stars)
  const unlocks = data.unlocks.map((u) => `${P.PAINTS.find((p) => p.id === u.id)?.name}: +${u.bonus} coins`).join(' · ')
  $('#resultDetail').textContent = `${data.km} km · ${data.mode === 'daily' ? 'recorded for today' : 'saved to your passport'}${unlocks ? ' · Unlocked ' + unlocks : ''}`
  cm.hidden = false
  drive.pause()
}

// ── postcards ─────────────────────────────────────────────────────────────
const CAPTIONS = ['Golden hour on the lakeside', 'A quiet bend, just for a moment', 'Somewhere between here and the coast', 'The road opens up', 'One more corner before sunset']
function takePostcard(open = true) {
  if (!world) return
  const src = world.capture()
  const c = $('#postcardCanvas'), g = c.getContext('2d')
  const img = new Image()
  img.onload = () => {
    const scale = Math.max(c.width / img.width, c.height / img.height)
    const w = img.width * scale, h = img.height * scale
    g.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h)
    const fade = g.createLinearGradient(0, 360, 0, 600)
    fade.addColorStop(0, 'rgba(4,14,20,0)'); fade.addColorStop(1, 'rgba(4,14,20,.95)')
    g.fillStyle = fade; g.fillRect(0, 300, c.width, 300)
    const st = drive?.state
    const caption = CAPTIONS[Math.floor(Math.random() * CAPTIONS.length)]
    g.fillStyle = '#ffc46b'; g.font = '800 22px system-ui'; g.fillText(`${session.route.name.toUpperCase()} · ${session.route.country}`, 36, 500)
    g.fillStyle = '#fff'; g.font = '900 44px system-ui'; g.fillText(caption, 34, 552)
    g.font = '700 18px system-ui'; g.fillText(`${document.title}  #${session.route.id}  ${st ? (st.d / 1000).toFixed(1) + ' km' : ''}`, 36, 586)
    $('#postcardCaption').textContent = `${caption} · share from your passport later.`
    try { P.addPhoto(c.toDataURL('image/jpeg', 0.82)) } catch {}
    if (open) {
      // Only resume when the postcard itself paused a live drive. If it was
      // opened from the result or pause overlay, leave that overlay in charge.
      postcardShouldResume = !drive.paused && $('#resultOverlay').hidden && $('#pauseOverlay').hidden
      $('#postcardOverlay').hidden = false
      if (postcardShouldResume) drive?.pause()
    }
    audio.blip('camera')
  }
  img.src = src
}

// ── input ─────────────────────────────────────────────────────────────────
function bindInput() {
  document.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-nav]')
    if (nav) { if (drive) stopDrive(false); showScreen(nav.dataset.nav); audio.blip('click') }
    const chip = e.target.closest('.route-chip')
    if (chip) selectRoute(+chip.dataset.i)
    const kmBtn = e.target.closest('#trialPicker button')
    if (kmBtn) { trialKm = +kmBtn.dataset.km; $$('#trialPicker button').forEach((b) => b.classList.toggle('active', b === kmBtn)); renderHome() }
    const dKm = e.target.closest('#dailyLength button')
    if (dKm) { dailyKm = +dKm.dataset.km; $$('#dailyLength button').forEach((b) => b.classList.toggle('active', b === dKm)); renderDaily() }
  })

  function moveRoute(delta){
    let i=selectedIndex
    do {i=(i+delta+ALL_ROUTES.length)%ALL_ROUTES.length}while(!routeAvailable(ALL_ROUTES[i]))
    selectRoute(i)
  }
  $('#prevRoute').onclick = () => moveRoute(-1)
  $('#nextRoute').onclick = () => moveRoute(1)
  $('#vehicleFilter').onclick = e=>{
    if(!e.target.dataset.kind)return
    for(const btn of $$('#vehicleFilter button')){
      btn.classList.toggle('active',btn===e.target)
      btn.setAttribute('aria-pressed',String(btn===e.target))
    }
    renderGarage()
  }
  $('#btnFree').onclick = () => {
    audio.unlock()
    const route=ALL_ROUTES[selectedIndex]
    startDrive({mode:'free',km:ROUTE_KM,route,startD:route.city?0:Drive.resumeDistance(route.id)})
  }
  $('#btnTrial').onclick = () => { audio.unlock(); Drive.clearResume(ALL_ROUTES[selectedIndex].id); startDrive({ mode: 'trial', km: trialKm, route: ALL_ROUTES[selectedIndex], startD: 0 }) }
  $('#btnDaily').onclick = () => showScreen('daily')
  $('#btnStartDaily').onclick = startDaily
  $('#btnResume').onclick = () => { audio.unlock(); startDrive({ mode: 'free', km: ROUTE_KM, route: ALL_ROUTES[selectedIndex], startD: Drive.resumeDistance(ALL_ROUTES[selectedIndex].id) }) }
  $('#settingsBtn').onclick = () => showScreen('settings')
  $('#checkFriend').onclick = checkFriend

  $('#carGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]'); if (!btn) return
    const card = btn.closest('[data-car]'), id = card.dataset.car
    const action = btn.dataset.action
    const ok = action === 'buy' ? P.buyCar(id) : action === 'equip' ? P.equipCar(id) : false
    if (ok) { toast(`${P.CARS.find((c) => c.id === id).name} ${action === 'buy' ? 'unlocked' : 'equipped'}`); audio.blip('coin') }
    else if (action === 'buy') toast('Not enough coins yet — keep exploring')
    renderGarage(); updateWallets()
  })
  $('#paintGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-paint]'); if (!btn) return
    const id = btn.dataset.paint, owned = P.get().paints.includes(id)
    const ok = owned ? P.equipPaint(id) : P.buyPaint(id)
    if (ok) toast(`${P.PAINTS.find((p) => p.id === id).name} paint equipped`)
    else toast('Not enough coins for that paint')
    renderGarage(); updateWallets()
  })

  $('#exportSave').onclick = () => {
    const blob = new Blob([P.exportSave()], { type: 'application/json' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'prajwals-timepass-world-save.json'; a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  $('#importSave').onclick = () => {
    const input = document.createElement('input'); input.type = 'file'; input.accept = '.json'
    input.onchange = async () => {
      try { P.importSave(await input.files[0].text()); toast('Save imported'); showScreen('home') } catch { toast('Could not read that save') }
    }
    input.click()
  }
  $('#resetSave').onclick = () => {
    if (confirm('Reset all coins, cars, medals and progress?')) { P.resetProgress(); toast('Progress reset'); showScreen('home') }
  }

  // Drive HUD
  $('#resetCity').onclick=()=>{
    if(!drive?.state.city)return
    Object.assign(drive.state,{city:world.cityMap.spawn(),speed:0,steer:0,reverse:false,offroad:false})
    world.setCameraMode(0)
    onUpdate.mapState=null
  }
  $('#hudPhoto').onclick = () => takePostcard(true)
  $('#hudRoutes').onclick = () => { drive?.saveProgress(); stopDrive(true) }
  $('#hudPlaylist').onclick=()=>playlist.open(drive)
  $('#autoGasPill').onclick = () => drive?.toggleAutoGas()
  $('#hudPause').onclick = () => { if (drive && !drive.finished) { drive.pause(); $('#pauseOverlay').hidden = false } }
  $('#btnHorn').onclick = () => audio.blip('horn')
  $('#hudSound').onclick = (e) => {
    const muted = e.currentTarget.getAttribute('aria-pressed') !== 'true'
    audio.setVolume(muted ? 0 : P.get().settings.volume)
    e.currentTarget.setAttribute('aria-pressed', String(muted))
    toast(muted ? 'Sound off' : 'Sound on')
  }
  $('#btnResumeDrive').onclick = () => {
    $('#pauseOverlay').hidden = true
    if(world?.cameraMode===8)world.setCameraMode(0)
    drive?.resume()
  }
  $('#btnSaveExit').onclick = () => { drive?.saveProgress(); stopDrive(true) }
  $('#btnRestart').onclick = () => {
    const s = session
    if (s) startDrive({ mode: s.mode, km: s.km, route: s.route, day: s.day, startD: 0 })
  }
  $('#btnSettingsFromDrive').onclick = () => { if (drive) { drive.saveProgress(); stopDrive(false) } showScreen('settings') }
  $('#btnShare').onclick = async () => {
    const ms = Math.round(drive?.state.elapsed * 1000) || 0
    const link = shareLink(ms)
    try { await navigator.clipboard.writeText(`Beat my ${fmt(ms)} on ${session.route.name}: ${link}`); toast('Challenge link copied') }
    catch { toast(link) }
  }
  $('#btnAgain').onclick = () => { const s = session; if (s) startDrive({ mode: s.mode, km: s.km, route: s.route, day: s.day, startD: 0 }) }
  $('#btnResultHome').onclick = () => stopDrive(true)
  $('#btnResultPhoto').onclick = () => takePostcard(true)
  $('#btnClosePhoto').onclick = () => {
    const resume = postcardShouldResume
    postcardShouldResume = false
    $('#postcardOverlay').hidden = true
    if (resume) drive?.resume()
  }
  $('#btnDownload').onclick = () => {
    const a = document.createElement('a'); a.href = $('#postcardCanvas').toDataURL('image/jpeg', 0.92); a.download = 'prajwals-timepass-world-postcard.jpg'; a.click()
  }
  $('#btnSharePhoto').onclick = async () => {
    const text = `Postcard from ${session.route.name} · ${session.route.country} — ${document.title} #${session.route.id}`
    try { await navigator.clipboard.writeText(text); toast('Caption copied') } catch { toast(text) }
  }

  // Keyboard shortcuts while driving
  window.addEventListener('keydown', (e) => {
    if($('#playlist').open)return
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return
    if (!drive || !$('#drive').classList.contains('active')) return
    const k = e.key.toLowerCase()
    if (k === 'c' && !e.repeat && $('#pauseOverlay').hidden && $('#postcardOverlay').hidden && !drive.finished) {
      if(world.cameraMode===8)drive.resume()
      world.setCameraMode(world.cameraMode + 1)
      if(world.cameraMode===8)drive.pause()
      toast(world.cameraName+(world.cameraMode===8?' · [ ] orbit · F save · C resume':''))
      e.preventDefault()
    }
    if(world.cameraMode===8 && (k==='['||k===']'))world.rotatePhoto(k==='['?-.08:.08)
    if (k === 'v') { drive.toggleAutoGas(); e.preventDefault() }
    if (k === 'f') { takePostcard(true); e.preventDefault() }
    if (k === 'escape' || k === 'p') { if (!drive.finished) { drive.pause(); $('#pauseOverlay').hidden = false } e.preventDefault() }
  })

  // Touch steering wheel and pedals
  const zone = $('#steerZone')
  for (const [id,value] of [['steerLeft',-1],['steerRight',1]]) {
    const btn = $('#'+id)
    btn.onpointerdown = e => { btn.setPointerCapture(e.pointerId); drive?.setTouch('steer',value) }
    btn.onlostpointercapture = () => drive?.setTouch('steer',0)
  }
  let dragging = false
  const steerAt = (e) => {
    const r = zone.getBoundingClientRect()
    const dx = (e.clientX - (r.left + r.width / 2)) / (r.width * 0.36)
    const v = clamp(dx, -1, 1)
    drive?.setTouch('steer', v)
  }
  zone.addEventListener('pointerdown', (e) => { dragging = true; zone.setPointerCapture(e.pointerId); steerAt(e) })
  zone.addEventListener('pointermove', (e) => { if (dragging) steerAt(e) })
  zone.addEventListener('lostpointercapture', () => { dragging = false; drive?.setTouch('steer', 0) })
  for (const [id, name] of [['touchGas', 'touchThrottle'], ['touchBrake', 'touchBrake']]) {
    const el = $('#' + id)
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); drive?.setTouch(name, true) })
    el.addEventListener('pointerup', () => drive?.setTouch(name, false))
    el.addEventListener('pointercancel', () => drive?.setTouch(name, false))
  }

  window.addEventListener('resize', () => { world?.resize(); if (drive) drawMinimap(drive.state, drive) })
}

// ── boot ──────────────────────────────────────────────────────────────────
const playlist=bindPlaylist()
bindSettings()
bindInput()
audio.initFromSettings()
showScreen('home')

function applyChallengeHash() {
  const hash = /trial=(\d+)\.(\d+)\.(\d+)\.([a-z0-9-]+)/.exec(location.hash)
  if (!hash) return false
  showScreen('daily')
  $('#friendLink').value = location.href
  checkFriend()
  return true
}
applyChallengeHash()
window.addEventListener('hashchange', applyChallengeHash)
