// Tiny procedural soundtrack and engine notes. No external audio files.
import { get } from './progress.js'

let ctx = null
let master = null
let engine = null
let engineGain = null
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

export function startEngine() {
  const c = ensure()
  if (!c || engine) return
  engine = c.createOscillator()
  engine.type = 'sawtooth'
  engine.frequency.value = 60
  const filter = c.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 340
  engineGain = c.createGain()
  engineGain.gain.value = 0
  engine.connect(filter).connect(engineGain).connect(master)
  engine.start()
}

export function updateEngine(speed, throttle, brake) {
  if (!engine || !ctx) return
  const t = ctx.currentTime
  engine.frequency.setTargetAtTime(48 + speed * 2.6 + (throttle ? 12 : 0), t, 0.14)
  engineGain.gain.setTargetAtTime(0.012 + Math.min(0.045, speed * 0.0008), t, 0.2)
}

export function stopEngine() {
  if (engine) { try { engine.stop() } catch {} engine = null; engineGain = null }
}

export function blip(kind) {
  const c = ensure()
  if (!c) return
  const now = c.currentTime + 0.02
  if (kind === 'coin') { tone(880, now, 0.09, 0.05, 'square'); tone(1320, now + 0.08, 0.12, 0.04, 'square') }
  else if (kind === 'camera') { tone(520, now, 0.05, 0.05, 'square'); tone(760, now + 0.05, 0.07, 0.03, 'square') }
  else if (kind === 'finish') { [523, 659, 784, 1046].forEach((f, i) => tone(f, now + i * 0.12, 0.4, 0.045, 'triangle')) }
  else if (kind === 'horn') { tone(392, now, .32, .05, 'sawtooth'); tone(494, now, .32, .04, 'sawtooth') }
  else if (kind === 'click') tone(440, now, 0.04, 0.025, 'sine')
  else tone(300, now, 0.12, 0.03, 'sine')
}

export function initFromSettings() {
  const s = get().settings
  station = s.music
  if (master) master.gain.value = s.volume
}
