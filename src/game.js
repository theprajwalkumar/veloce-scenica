import { sampleAt } from './routes.js'
import { CARS, get, claimDistance, recordFinish, recordStage, recordDaily, recordStamp, checkUnlocks, setSetting } from './progress.js'
import * as audio from './audio.js'

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export class Drive {
  constructor(world, route, opts = {}) {
    this.world = world
    this.route = route
    this.mode = opts.mode || 'free'       // free | trial | daily
    this.km = opts.km || 24
    this.dailyDay = opts.day || 0
    this.onEvent = opts.onEvent || (() => {})
    this.onUpdate = opts.onUpdate || (() => {})
    this.goal = this.km * 1000
    this.car = CARS.find((c) => c.id === get().car) || CARS[0]
    this.settings = get().settings
    this.ghostData = opts.ghost || null

    this.input = { accel: false, brake: false, left: false, right: false, touchSteer: 0, touchThrottle: false, touchBrake: false }
    this.state = {
      d: opts.startD || 0, lateral: 0, headingError: 0, speed: 0,
      steer: 0, throttle: false, braking: false, offroad: false,
      elapsed: 0, movingSeconds: 0, ghost: null,
    }
    this.started = false
    this.paused = false
    this.finished = false
    this.lastChunk = Math.floor(this.state.d / 100)
    this.record = []
    this.recordClock = 0
    this.stageIndex = 0
    this.raf = 0
    this.lastTime = 0
    this.accum = 0
    this._keys = this._keys.bind(this)
    this._keyup = this._keyup.bind(this)
    this._tilt = this._tilt.bind(this)
  }

  attach() {
    window.addEventListener('keydown', this._keys)
    window.addEventListener('keyup', this._keyup)
    if (this.settings.steering === 'tilt') {
      window.addEventListener('deviceorientation', this._tilt)
    }
  }

  detach() {
    window.removeEventListener('keydown', this._keys)
    window.removeEventListener('keyup', this._keyup)
    window.removeEventListener('deviceorientation', this._tilt)
  }

  _keys(e) {
    const k = e.key.toLowerCase()
    const map = { w: 'accel', arrowup: 'accel', s: 'brake', arrowdown: 'brake', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right' }
    if (map[k]) { this.input[map[k]] = true; e.preventDefault() }
    if (k === ' ' || k === 'enter') { this.input.accel = true; e.preventDefault() }
  }

  _keyup(e) {
    const k = e.key.toLowerCase()
    const map = { w: 'accel', arrowup: 'accel', s: 'brake', arrowdown: 'brake', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right' }
    if (map[k]) { this.input[map[k]] = false; e.preventDefault() }
    if (k === ' ' || k === 'enter') this.input.accel = false
  }

  _tilt(e) {
    if (e.gamma == null) return
    // The chase camera looks along +Z, so screen-right is world -X. Inverting
    // here keeps tilt input consistent with the visible car direction.
    this.input.touchSteer = -clamp(e.gamma / 26, -1, 1)
  }

  setTouch(name, value) {
    if (name === 'steer') this.input.touchSteer = clamp(value, -1, 1)
    else if (name in this.input) this.input[name] = !!value
  }

  toggleAutoGas() {
    const next = !this.settings.autoGas
    setSetting('autoGas', next)
    this.settings = get().settings
    this.onEvent('autoGas', { on: next })
    return next
  }

  start() {
    if (this.started) return
    this.started = true
    audio.unlock()
    audio.startEngine()
    audio.setStation(get().settings.music)
    this.lastTime = performance.now()
    this.raf = requestAnimationFrame(this._frame)
  }

  pause() { this.paused = true }
  resume() { if (this.started) { this.paused = false; this.lastTime = performance.now() } }

  stop() {
    cancelAnimationFrame(this.raf)
    this.detach()
    audio.stopEngine()
    this.started = false
    this.paused = false
  }

  saveProgress() {
    try { localStorage.setItem(`veloce:resume:${this.route.id}`, String(Math.floor(this.state.d))) } catch {}
  }

  static clearResume(routeId) {
    try { localStorage.removeItem(`veloce:resume:${routeId}`) } catch {}
  }

  static resumeDistance(routeId) {
    try { return Number(localStorage.getItem(`veloce:resume:${routeId}`)) || 0 } catch { return 0 }
  }

  _frame = (now) => {
    if (!this.started) return
    const dt = clamp((now - this.lastTime) / 1000, 0, 0.05)
    this.lastTime = now
    if (!this.paused && !this.finished) this.step(dt)
    this.world.update(this.state, this.paused ? 0 : dt)
    this.onUpdate(this.state, this)
    this.raf = requestAnimationFrame(this._frame)
  }

  step(dt) {
    const st = this.state
    const s = sampleAt(this.world.centerline, st.d)
    const wetFactor = ['clear','fog','overcast','golden','sunset','night'].includes(this.world.weather) ? 1 : (this.car.id === 'storm' ? 1.18 : 0.82)
    const grip = 9.6 * this.car.grip * wetFactor
    const assist = this.settings.assist
    const auto = this.settings.autoGas

    // Auto Gas looks down the road and eases off before hard bends.
    let targetThrottle = this.input.accel || this.input.touchThrottle
    let targetBrake = this.input.brake || this.input.touchBrake
    if (targetBrake) targetThrottle = false
    else if (auto) {
      let peak = 0
      for (let ahead = 20; ahead <= 90; ahead += 14) {
        const q = sampleAt(this.world.centerline, Math.min(this.goal, st.d + ahead))
        peak = Math.max(peak, Math.abs(q.k))
      }
      const safe = clamp(Math.sqrt(grip / (peak + 0.0006)) * 0.86, 10, this.car.top)
      if (st.speed < safe - 1) { targetThrottle = true; targetBrake = false }
      else if (st.speed > safe + 2) { targetBrake = true; targetThrottle = false }
      else { targetThrottle = true; targetBrake = false }
      if(this.world.trafficGap < 5+st.speed*.55+st.speed**2/(2*this.car.brake)){
        targetThrottle=false
        targetBrake=true
      }
    }

    // Steering: keyboard, wheel, tilt or assist. Positive steer turns the car
    // toward screen-left (+X under the chase camera), so visible right input
    // must produce a negative steer target.
    let steerTarget = (this.input.left ? 1 : 0) - (this.input.right ? 1 : 0)
    if (Math.abs(this.input.touchSteer) > Math.abs(steerTarget)) steerTarget = -this.input.touchSteer
    if (assist && !steerTarget) steerTarget = clamp(-st.lateral * 0.055 - st.headingError * 1.7, -0.38, 0.38)
    st.steer += (steerTarget - st.steer) * Math.min(1, dt * 9)
    st.throttle = targetThrottle
    st.braking = targetBrake

    // Road turns beneath a straight car; steering rotates it back.
    st.headingError -= s.k * st.speed * dt
    st.headingError += st.steer * (2.05 - Math.min(1.05, st.speed * 0.011)) * dt
    st.headingError *= Math.exp(-(assist ? 1.45 : 0.22) * dt)
    st.lateral += st.speed * Math.sin(st.headingError) * dt
    st.lateral = clamp(st.lateral, -46, 46)

    // Tyre limit: excessive cornering speed washes out and scrubs speed.
    const lateralLoad = st.speed * st.speed * Math.abs(s.k)
    if (lateralLoad > grip) {
      const excess = lateralLoad - grip
      st.headingError += Math.sign(s.k || 1) * excess * 0.000045 * dt * 12
      st.speed -= excess * 0.0009 * dt
    }

    st.offroad = Math.abs(st.lateral) > this.world.halfWidth - 0.15
    if (st.offroad) {
      st.speed -= st.speed * 1.15 * dt
      st.headingError += Math.sign(st.lateral) * 0.12 * dt
    }

    const boost = this.car.id === 'pulse' && st.speed < 22.2 ? 1.45 : 1
    if (st.throttle) st.speed += this.car.accel * boost * (1 - st.speed / this.car.top) * dt
    if (st.braking) st.speed -= this.car.brake * dt
    st.speed -= (0.0023 * st.speed * st.speed + 0.42) * dt * (st.offroad ? 3.2 : 1)
    st.speed = clamp(st.speed, 0, this.car.top)

    st.d += st.speed * Math.cos(st.headingError) * dt
    st.elapsed += dt
    if (st.speed > 2) st.movingSeconds += dt

    audio.updateEngine(st.speed, st.throttle, st.braking)

    // Coins for newly discovered 100 m stretches.
    const chunk = Math.floor(st.d / 100)
    if (chunk > this.lastChunk) {
      const earned = claimDistance(this.route.id, st.d)
      this.lastChunk = chunk
      if (earned) this.onEvent('coin', { amount: earned, total: get().coins })
    }

    // Stage awards during the full 24 km.
    if (this.mode !== 'free') {
      const stages = [3, 6, 12, 18]
      if (this.stageIndex < stages.length && st.d >= stages[this.stageIndex] * 1000) {
        const step = stages[this.stageIndex] * 10
        this.stageIndex++
        if (recordStage(this.route.id, step)) this.onEvent('stage', { step, coins: 10 })
      }
    }

    // Photo-stop stamps.
    if (!this._stamps) this._stamps = []
    const stops = [1200, 4800, 9600, 15000, 21000]
    stops.forEach((at, i) => {
      if (st.d >= at && !this._stamps.includes(i)) {
        this._stamps.push(i)
        if (recordStamp(this.route.id, `${this.route.id}-stop-${i + 1}`)) this.onEvent('stamp', { index: i + 1 })
      }
    })

    // Ghost recording and playback.
    this.recordClock += dt
    if (this.recordClock >= 0.2) {
      this.recordClock = 0
      this.record.push([Math.round(st.d), +st.lateral.toFixed(2), +st.elapsed.toFixed(2)])
      if (this.record.length > 4000) this.record.shift()
    }
    if (this.ghostData?.samples?.length) {
      const arr = this.ghostData.samples
      let i = 0
      while (i < arr.length - 1 && arr[i + 1][2] < st.elapsed) i++
      const a = arr[i], b = arr[Math.min(i + 1, arr.length - 1)]
      const span = Math.max(0.001, b[2] - a[2])
      const t = clamp((st.elapsed - a[2]) / span, 0, 1)
      st.ghost = { active: true, d: a[0] + (b[0] - a[0]) * t, lateral: a[1] + (b[1] - a[1]) * t, headingError: 0 }
    }

    if (st.d >= this.goal) this.finish()
  }

  finish() {
    if (this.finished) return
    this.finished = true
    audio.blip('finish')
    const st = this.state
    const result = recordFinish({ road: this.route.id, km: this.km, ms: Math.round(st.elapsed * 1000), samples: this.record })
    if (this.mode === 'daily') recordDaily(this.dailyDay, this.km, Math.round(st.elapsed * 1000))
    const unlocks = checkUnlocks({
      movingSeconds: st.movingSeconds,
      dailyFinish: this.mode === 'daily',
      dailyKm: this.km,
      stars: result.stars,
    })
    this.saveProgress()
    this.onEvent('finish', { ...result, ms: Math.round(st.elapsed * 1000), unlocks, km: this.km, mode: this.mode })
  }

  get speedKmh() { return Math.round(this.state.speed * 3.6) }
  get progress() { return clamp(this.state.d / this.goal, 0, 1) }
}
