import { sampleAt, rightOf } from './routes.js'
import { CARS, get, claimDistance, claimCityBlock, recordFinish, recordStage, recordDaily, recordStamp, checkUnlocks, setSetting } from './progress.js'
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
    if(world.cityMap){
      let saved
      try{if(opts.startD)saved=JSON.parse(localStorage.getItem('veloce:delhi:pose'))}catch{}
      this.state.city=world.cityMap.spawn(saved)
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
    if(document.querySelector('dialog[open]'))return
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
    // Use the same sign as the touch wheel, with a small neutral zone.
    this.input.touchSteer = Math.sign(e.gamma)*clamp((Math.abs(e.gamma)-2)/24,0,1)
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
    audio.startEngine(this.car)
    audio.setStation(get().settings.music)
    this.lastTime = performance.now()
    this.raf = requestAnimationFrame(this._frame)
  }

  pause() { this.paused = true; audio.pauseEngine() }
  resume() { if (this.started) { this.paused = false; this.lastTime = performance.now() } }

  stop() {
    cancelAnimationFrame(this.raf)
    this.detach()
    audio.stopEngine()
    this.started = false
    this.paused = false
  }

  saveProgress() {
    if(this.state.city)try{localStorage.setItem('veloce:delhi:pose',JSON.stringify(this.state.city))}catch{}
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
    try {
      const dt = clamp((now - this.lastTime) / 1000, 0, 0.05)
      this.lastTime = now
      // A short, decaying slow-motion beat makes the impact readable.
      const slow = this.state.slowMo > 0 ? 1 - .35 * Math.min(1, this.state.slowMo / .18) : 1
      if (!this.paused) this.state.slowMo = Math.max(0, (this.state.slowMo || 0) - dt)
      const simDt = dt * slow
      if (!this.paused && !this.finished) this.step(simDt)
      this.world.update(this.state, this.paused ? 0 : dt)
      const hit = this.world.trafficImpact
      if (hit && !this.paused && !this.finished) this._collide(hit)
      this.onUpdate(this.state, this)
    } finally {
      // Never let a presentation error freeze the drive loop.
      if (this.started) this.raf = requestAnimationFrame(this._frame)
    }
  }

  _collide(hit) {
    const st = this.state
    // Penetration-safe separation: traffic.js already moved the other car out
    // of the overlap; apply the player's matching displacement in the same frame.
    const severity = clamp(hit.severity ?? 0.7, 0.2, 1.3)
    st.speed = clamp(Math.min(st.speed, hit.speed ?? st.speed * .4), 0, this.car.top)
    if(!st.city)st.d = clamp(st.d + (hit.dNudge || 0), 0, this.goal + 2)
    st.lateral = clamp(st.lateral + (hit.push || 0), -46, 46)
    if(st.city)st.city.h+=hit.yaw||0
    else st.headingError += hit.yaw || 0
    st.throttle = false
    st.braking = true
    st.collisionCooldown = Math.max(st.collisionCooldown || 0, .65)
    st.slowMo = this.settings.reduceMotion ? 0 : .18
    if (this.world.hit) this.world.hit(severity, hit)
    if (this.world.car) {
      this.world.car.userData.tail.color.setRGB(8, .7, .2)
      this.world.car.position.y += 0.06
    }
    audio.blip('hit')
    this.onEvent?.('hit', { severity, speed: st.speed, lateralHit: hit.lateralHit })
  }

  step(dt) {
    const st = this.state
    const wetFactor = ['clear','fog','overcast','golden','sunset','night'].includes(this.world.weather) ? 1 : (this.car.id === 'storm' ? 1.18 : 0.82)
    const grip = 9.6 * this.car.grip * wetFactor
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
      const safe = st.city?14:clamp(Math.sqrt(grip / (peak + 0.0006)) * 0.86, 10, this.car.top)
      if (st.speed < safe - 1) { targetThrottle = true; targetBrake = false }
      else if (st.speed > safe + 2) { targetBrake = true; targetThrottle = false }
      else { targetThrottle = true; targetBrake = false }
      const gap = this.world.trafficGap
      if(this.world.trafficResolving || (Number.isFinite(gap) && gap < 5+st.speed*.55+st.speed**2/(2*this.car.brake))){
        targetThrottle=false
        targetBrake=true
      }
    }

    // Steering: keyboard, wheel or tilt. Positive steer turns the car
    // toward screen-left (+X under the chase camera), so visible right input
    // must produce a negative steer target.
    let steerTarget = (this.input.left ? 1 : 0) - (this.input.right ? 1 : 0)
    if (Math.abs(this.input.touchSteer) > Math.abs(steerTarget)) steerTarget = -this.input.touchSteer
    st.collisionCooldown = Math.max(0, (st.collisionCooldown || 0) - dt)
    // Easy Drive only softens the driver's input at speed. Releasing the
    // controls stops yaw immediately, without changing the car's heading.
    if(this.settings.assist)steerTarget/=1+Math.max(0,st.speed-10)*.045
    if(st.steer*steerTarget<=0)st.steer=0
    st.steer += (steerTarget - st.steer) * Math.min(1, dt * 9)
    st.throttle = targetThrottle
    st.braking = targetBrake

    if(st.city){
      const brake=this.input.brake||this.input.touchBrake
      st.reverseHold=brake&&st.speed<.1?(st.reverseHold||0)+dt:0
      if(st.reverseHold>.32)st.reverse=true
      if(st.reverse){
        st.speed=clamp(st.speed+(brake?4:-this.car.brake)*dt,0,5)
        if(!st.speed&&!brake)st.reverse=false
      }else{
        const accel=targetThrottle?this.car.accel*(1-st.speed/this.car.top):0
        st.speed=clamp(st.speed+(accel-(targetBrake?this.car.brake:0)-.42-.0023*st.speed**2)*dt,0,this.car.top)
      }
      this.world.cityMap.move(st,dt,this.car)
      st.elapsed+=dt
      audio.updateEngine(st,this.car,dt)
      if(st.d>=100){
        const earned=claimCityBlock(this.route.id,st.city)
        if(earned)this.onEvent('coin',{amount:earned,total:get().coins})
      }
      return
    }

    const turning=this.car.kind==='truck'?.73:this.car.kind==='bike'?1.12:1
    const yawRate=st.steer*turning*(2.05-Math.min(1.05,st.speed*.011))*Math.min(1,st.speed/3.5)
    // Tyre scrub depends on the actual turn, not the road beneath the car.
    st.speed-=Math.max(0,st.speed*Math.abs(yawRate)-grip)*.0009*dt
    st.offroad = Math.abs(st.lateral) > this.world.halfWidth - 0.15
    if (st.offroad) st.speed -= st.speed * 1.15 * dt

    const boost = this.car.id === 'pulse' && st.speed < 22.2 ? 1.45 : 1
    if (st.throttle) st.speed += this.car.accel * boost * (1 - st.speed / this.car.top) * dt
    if (st.braking) st.speed -= this.car.brake * dt
    st.speed -= (0.0023 * st.speed * st.speed + 0.42) * dt * (st.offroad ? 3.2 : 1)
    st.speed = clamp(st.speed, 0, this.car.top)

    // Move in world space, then project onto the route for rendering, traffic
    // and progress. Changing road tangents must not turn the vehicle.
    const line=this.world.centerline
    const p=sampleAt(line,st.d),r=rightOf(p.h)
    const heading=p.h+st.headingError+yawRate*dt
    const step=st.speed*dt
    const x=p.x+r.x*st.lateral+Math.sin(heading)*step
    const z=p.z+r.z*st.lateral+Math.cos(heading)*step
    let road=p
    for(let i=0;i<4;i++){
      const along=(x-road.x)*Math.sin(road.h)+(z-road.z)*Math.cos(road.h)
      if(Math.abs(along)<1e-6)break
      st.d=clamp(st.d+along/Math.max(.4,1-road.k*st.lateral),0,this.goal)
      road=sampleAt(line,st.d)
    }
    const side=rightOf(road.h)
    st.lateral=clamp((x-road.x)*side.x+(z-road.z)*side.z,-46,46)
    st.headingError=heading-road.h
    st.elapsed += dt
    if (st.speed > 2) st.movingSeconds += dt

    audio.updateEngine(st,this.car,dt)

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
