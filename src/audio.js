// Tiny procedural soundtrack and engine notes. No external audio files.
import { get } from './progress.js'

let ctx = null
let master = null
let engine = null
let musicTimer = null
let step = 0
let station = 'afterglow'
let musicStarted = false

const SCALES = {
  afterglow: [0, 3, 7, 10, 12, 15, 19, 22],
  highline: [0, 5, 7, 12, 14, 17, 19, 24],
}

function ensure() {
  if (ctx) return ctx
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return null
  ctx = new AC()
  master = ctx.createGain()
  master.gain.value = get().settings.volume ?? 0.5
  master.connect(ctx.destination)
  return ctx
}

export function unlock() {
  const c = ensure()
  if (!c) return
  if (c.state === 'suspended') c.resume()
  // Browsers block Web Audio until a real gesture; start the station here.
  if (!musicStarted && station !== 'off') {
    musicStarted = true
    tick()
    musicTimer = setInterval(tick, 310)
  }
}

export function setVolume(v) {
  if (master) master.gain.value = v
  else if (get()) get().settings.volume = v
}

export function connectPlaylist(element){
  unlock()
  const gain=ctx.createGain()
  ctx.createMediaElementSource(element).connect(gain).connect(master)
  return gain.gain
}

function tone(freq, when, dur, gain, type = 'sine', detune = 0) {
  if (!ctx || !master) return
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.value = freq
  o.detune.value = detune
  g.gain.setValueAtTime(0.0001, when)
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), when + 0.02)
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur)
  o.connect(g).connect(master)
  o.start(when)
  o.stop(when + dur + 0.02)
}

function bass(freq, when, dur, gain) {
  if (!ctx || !master) return
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  const f = ctx.createBiquadFilter()
  o.type = 'triangle'
  o.frequency.value = freq
  f.type = 'lowpass'
  f.frequency.value = 420
  g.gain.setValueAtTime(0.0001, when)
  g.gain.linearRampToValueAtTime(gain, when + 0.03)
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur)
  o.connect(f).connect(g).connect(master)
  o.start(when)
  o.stop(when + dur + 0.02)
}

function tick() {
  if (!ctx || station === 'off') return
  const now = ctx.currentTime + 0.05
  const scale = SCALES[station] || SCALES.afterglow
  const root = station === 'highline' ? 196 : 164.81
  const n = scale[step % scale.length]
  const freq = root * Math.pow(2, n / 12)
  tone(freq * 2, now, 0.42, 0.035, 'sine')
  tone(freq * 3, now + 0.08, 0.22, 0.012, 'triangle')
  if (step % 4 === 0) bass(root / 2 * Math.pow(2, scale[(step / 4) % 4] / 12), now, 0.7, 0.055)
  if (step % 8 === 5) tone(freq * 4, now + 0.18, 0.16, 0.01, 'sine')
  step++
}

export function setStation(name) {
  station = name
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null }
  musicStarted = false
  // Do not create an AudioContext outside a gesture. unlock() starts it later.
  if (!ctx || station === 'off') return
  musicStarted = true
  tick()
  musicTimer = setInterval(tick, 310)
}

export const rpmLimit=car=>car.id==='rang'?2600:car.kind==='bike'?14000:car.kind==='truck'?3500:8000
const ratios=[.19,.29,.39,.49,.58,.69]
const haulRatios=[.115,.19,.285,.39,.51,.66]
// One cycle spans two crank revolutions. Uneven exhaust bank pulses
// generate the lower orders of a cross-plane V8 as well as its firing tone.
function exhaustWave(c,pulses){
  const real=new Float32Array(97),imag=new Float32Array(97)
  for(let n=1;n<real.length;n++){
    const rolloff=1/(1+(n/17)**1.6)
    pulses.forEach((strength,i)=>{
      const a=2*Math.PI*n*i/pulses.length
      real[n]+=strength*Math.cos(a)*rolloff
      imag[n]+=strength*Math.sin(a)*rolloff
    })
  }
  return c.createPeriodicWave(real,imag)
}

export function startEngine(car) {
  const c = ensure()
  if (!c || engine) return
  const bike=car.kind==='bike',truck=car.kind==='truck',rang=car.id==='rang'
  const pulses=rang?[1,.68,.86,.93,.71,.81]:bike?[1,.78,.94,.84]:truck?[1,.85,.72,.98,.8,.74]:[1,.25,.32,.91,.3,.84,.92,.26]
  const bus=c.createGain(),sources=[]
  bus.gain.value=0
  bus.connect(master)
  const noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate)
  const data=noise.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  function layer(type,frequency,q,pattern){
    const source=pattern?c.createOscillator():c.createBufferSource()
    if(pattern){
      source.setPeriodicWave(exhaustWave(c,pattern))
      source.frequency.value=(truck?700:bike?1450:860)/120
    }else{source.buffer=noise;source.loop=true}
    const filter=c.createBiquadFilter(),volume=c.createGain()
    filter.type=type;filter.frequency.value=frequency;filter.Q.value=q
    volume.gain.value=0
    source.connect(filter).connect(volume).connect(bus)
    sources.push(source)
    return {source,cutoff:filter.frequency,gain:volume.gain}
  }
  const exhaust=layer('lowpass',380,.65,pulses)
  const intake=layer('bandpass',850,1.25,pulses.map(v=>1.3-v))
  const air=layer('bandpass',1200,.8)
  const wobble=c.createBiquadFilter(),depth=c.createGain()
  wobble.frequency.value=14
  depth.gain.value=650
  air.source.connect(wobble).connect(depth)
  depth.connect(exhaust.source.detune)
  depth.connect(intake.source.detune)
  let diesel
  if(rang){
    // Gate filtered mechanical noise with the firing cycle. The six short
    // injection knocks remain audible on speakers that can't reproduce idle bass.
    const knock=layer('bandpass',1650,1.8)
    const gate=c.createOscillator(),amount=c.createGain()
    amount.gain.value=.17
    gate.setPeriodicWave(exhaustWave(c,pulses))
    gate.frequency.value=620/120
    depth.connect(gate.detune)
    gate.connect(amount).connect(knock.gain)
    sources.push(gate)
    diesel={gate,amount,knock,turbo:layer('bandpass',960,13),brake:layer('bandpass',3100,.8),pressure:0}
  }
  const now=c.currentTime
  for(const source of sources)source.start(now)
  engine={bus,sources,exhaust,intake,air,depth,diesel,last:now,shiftUntil:0,loaded:false}
}

export function updateEngine(st,car,dt) {
  const bike=car.kind==='bike',truck=car.kind==='truck'
  const rang=car.id==='rang',idle=rang?620:truck?700:bike?1450:860,limit=rpmLimit(car)
  const gears=rang?haulRatios:ratios
  const speed=st.speed/car.top,prev=st.gear||1
  let gear=prev
  while(gear<gears.length&&speed>=gears[gear-1])gear++
  while(gear>1&&speed<gears[gear-2]*.8)gear--
  st.gear=st.reverse?1:gear
  const load=st.reverse?st.braking:st.throttle&&!st.braking
  const launch=load?Math.max(0,1-speed/(rang?.055:.12))*limit*(rang?.11:.17):0
  const target=Math.min(limit*.98,Math.max(idle,limit*.94*speed/gears[st.gear-1])+launch)
  st.rpm=(st.rpm||idle)+(target-(st.rpm||idle))*(1-Math.exp(-dt*(rang?6:bike?20:truck?8:13)))
  if(!engine||!ctx)return
  const t=ctx.currentTime,e=engine
  if(st.gear>prev&&load)e.shiftUntil=t+(rang?.32:bike?.075:.135)
  if(e.loaded&&!load&&st.rpm>limit*.53&&!truck)e.burbleUntil=t+.32
  e.loaded=load
  if(t-e.last<.012)return
  e.last=t
  const rev=st.rpm/limit,cut=t<e.shiftUntil
  const burble=t<e.burbleUntil&&!load?Math.max(0,Math.sin(t*64)*Math.sin(t*31)):0
  const power=cut?.09:load?1:.17+burble*.65
  const set=(param,value,time=.024)=>param.setTargetAtTime(value,t,time)
  set(e.bus.gain,1)
  set(e.depth.gain,300+720*(1-rev)**3)
  for(const layer of [e.exhaust,e.intake])set(layer.source.frequency,st.rpm/120,.016)
  if(e.diesel){
    const d=e.diesel
    set(d.gate.frequency,st.rpm/120,.016)
    set(d.amount.gain,.17+.32*power)
    set(d.knock.cutoff,1100+rev*750)
    set(e.depth.gain,420+1450*(1-rev)**3)
    set(e.exhaust.cutoff,165+rev*(220+power*460))
    set(e.exhaust.gain,.22+.24*power,.045)
    set(e.intake.cutoff,185+rev*425)
    set(e.intake.gain,.06+.21*power)
    set(e.air.cutoff,280+rev*480)
    set(e.air.gain,.035+power*.13)
    set(d.turbo.cutoff,690+rev*1450,.29)
    set(d.turbo.gain,power*Math.max(0,rev-.36)*.24,.21)
    if(st.braking&&!st.reverse&&st.speed>1)d.pressure=Math.max(d.pressure,Math.min(1,st.speed/8))
    if(d.pressure&&(!st.braking||st.speed<.35)){
      d.brake.gain.cancelScheduledValues(t)
      d.brake.gain.setTargetAtTime(.27*d.pressure,t,.009)
      d.brake.gain.setTargetAtTime(0,t+.05,.12)
      d.pressure=0
    }
    return
  }
  set(e.exhaust.cutoff,(truck?240:380)+rev*(420+power*1250))
  set(e.exhaust.gain,.105+power*.22+rev*.07,.014)
  set(e.intake.cutoff,(bike?920:truck?310:560)+rev*(bike?1850:1100))
  set(e.intake.gain,power*(.075+rev*.17))
  set(e.air.cutoff,440+rev*1500)
  set(e.air.gain,.009+power*rev*.16+burble*.13)
}

export function pauseEngine(){
  if(engine)engine.bus.gain.setTargetAtTime(0,ctx.currentTime,.026)
}

export function stopEngine() {
  if(!engine)return
  pauseEngine()
  for(const source of engine.sources)source.stop(ctx.currentTime+.14)
  engine=null
}

export function blip(kind) {
  const c = ensure()
  if (!c) return
  const now = c.currentTime + 0.02
  if (kind === 'coin') { tone(880, now, 0.09, 0.05, 'square'); tone(1320, now + 0.08, 0.12, 0.04, 'square') }
  else if (kind === 'camera') { tone(520, now, 0.05, 0.05, 'square'); tone(760, now + 0.05, 0.07, 0.03, 'square') }
  else if (kind === 'finish') { [523, 659, 784, 1046].forEach((f, i) => tone(f, now + i * 0.12, 0.4, 0.045, 'triangle')) }
  else if (kind === 'horn'&&engine?.diesel) {
    for(const hz of [245,310])tone(hz,now,.56,.084,'sawtooth')
  }
  else if (kind === 'horn') { tone(392, now, .32, .05, 'sawtooth'); tone(494, now, .32, .04, 'sawtooth') }
  else if (kind === 'hit') {
    tone(92, now, .16, .095, 'square')
    tone(58, now + .02, .26, .075, 'sawtooth')
    tone(220, now, .06, .03, 'triangle')
    // Short band-limited crash burst for sheet-metal crunch.
    const len = Math.floor(c.sampleRate * .22), buf = c.createBuffer(1, len, c.sampleRate)
    const samples = buf.getChannelData(0)
    for (let i = 0; i < len; i++) samples[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * .24))
    const noise = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain()
    noise.buffer = buf; filter.type = 'bandpass'; filter.frequency.value = 1100; filter.Q.value = .7
    gain.gain.value = .11
    noise.connect(filter).connect(gain).connect(master)
    noise.start(now); noise.stop(now + .24)
  }
  else if (kind === 'click') tone(440, now, 0.04, 0.025, 'sine')
  else tone(300, now, 0.12, 0.03, 'sine')
}

export function initFromSettings() {
  const s = get().settings
  station = s.music
  if (master) master.gain.value = s.volume
}
