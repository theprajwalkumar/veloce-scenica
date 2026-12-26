import * as T from '../vendor/three.module.js'
import { rightOf, ROUTE_KM } from './routes.js'
import { streetCar, loft } from './sport.js'

// A repeating stream on each carriageway. Position is calculated in road metres
// rather than world Z, so adjacent switchbacks cannot swap lanes or teleport cars.
const LEVELS = { off: 0, light: 3, normal: 6, heavy: 10 }

export function createTraffic(route, sample, level = 'normal',kind) {
  const halfLength=kind==='truck'?3.4:kind==='bike'?1.05:2.3
  const halfWidth=kind==='truck'?1.14:kind==='bike'?.33:.98
  const group = new T.Group()
  group.name = 'Road traffic'
  const drivingSide = route.side === 'left' ? 1 : -1
  const colors = ['#235fa4','#a63329','#eee9df','#325048','#c0c6ce','#282e39','#c99854','#497288']
  const maxPerLane = LEVELS.heavy
  const spacing = 52
  const fleet = []
  let activePerLane = LEVELS[level] ?? LEVELS.normal

  // Far cars share four draws. Keep the moving light pairs visible beyond
  // the distance where individual rims, badges and glass stop being readable.
  const cube=new T.BoxGeometry()
  const batch=(size,material,geometry=cube)=>{
    const mesh=new T.InstancedMesh(geometry,material,size)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.count=0
    group.add(mesh)
    return mesh
  }
  const bodies=batch(maxPerLane*2,new T.MeshStandardMaterial({metalness:.42,roughness:.32}),
    loft([[-.5,.43,-.4,.1,.41],[-.4,.5,-.46,.16,.52],[.36,.5,-.46,.1,.42],[.5,.43,-.38,.05,.23]],8,12))
  const windows=batch(maxPerLane*2,new T.MeshStandardMaterial({color:0x14202b}),
    loft([[-.5,.48,-.5,-.2,.02],[-.3,.5,-.48,.21,.5],[.21,.5,-.48,.21,.48],[.5,.47,-.5,-.34,-.24]],8,12))
  const headlights=batch(maxPerLane*2,new T.MeshBasicMaterial({color:new T.Color(3,3,2.5)}))
  const tails=batch(maxPerLane*2,new T.MeshBasicMaterial({color:new T.Color(3,.01,.01)}))
  const piece=new T.Object3D(),matrix=new T.Matrix4()
  function put(mesh,car,x,y,z,w,h,l){
    piece.position.set(x,y,z)
    piece.scale.set(w,h,l)
    piece.updateMatrix()
    mesh.setMatrixAt(mesh.count++,matrix.multiplyMatrices(car.matrix,piece.matrix))
  }
  for (const direction of [1,-1]) {
    for (let i=0;i<maxPerLane;i++) {
      const index = i*2 + (direction<0 ? 1 : 0)
      const car = streetCar(index%3===1,colors[index%colors.length],`SL ${231+index*37} GT`)
      car.name = direction===1 ? 'Local traffic' : 'Oncoming traffic'
      car.visible = false
      group.add(car)
      fleet.push({
        car,direction,suv:index%3===1,
        color:new T.Color(colors[index%colors.length]),
        phase:i*spacing + (direction===1 ? 19 : 33),
        index:i,active:false,d:0,speed:direction===1?11.8:13.4,
        lateral:0,length:4.8,width:2.1,hitCooldown:0
      })
    }
  }
  // A pedestrian crossing in each town. The same clock drives lamp lenses,
  // each lane's following distance and the optional automatic accelerator.
  const signals=new T.Group()
  const steel=new T.MeshStandardMaterial({color:0x222b30,metalness:.51,roughness:.42})
  const bulbs=[0xff1205,0xff9d00,0x1fff92].map(color=>new T.MeshStandardMaterial({color:0x17191a,emissive:color}))
  for(const side of [-1,1]){
    const pole=new T.Mesh(new T.CylinderGeometry(.054,.089,4.45,12),steel)
    pole.position.set(side*5.79,2.29,0)
    const box=new T.Mesh(new T.BoxGeometry(.48,1.28,.36),steel)
    box.position.set(side*5.79,4.15,0)
    signals.add(pole,box)
    bulbs.forEach((mat,i)=>{
      const lens=new T.Mesh(new T.SphereGeometry(.162,16,10),mat)
      lens.position.set(side*5.79,4.55-i*.4,0)
      lens.scale.z=1.52
      signals.add(lens)
    })
  }
  group.add(signals)
  let previous=0,gap=Infinity,previousD,impact=null,resolving=false

  function isActive(f){ return f.index < activePerLane }

  let forceReset=false
  function setLevel(name){
    const next = LEVELS[name] ?? LEVELS.normal
    const was = activePerLane
    activePerLane = next
    for(const f of fleet){
      f.active=isActive(f)
      if(!f.active){ f.car.visible=false; f.hitCooldown=0; f.d=undefined; f.speed=undefined }
    }
    if(activePerLane===0){ gap=Infinity; signals.visible=false }
    if(was===0 && next>0) forceReset=true
  }
  setLevel(level)

  function update(state) {
    const t=state.elapsed,dt=Math.max(0,Math.min(.1,t-previous))
    previous=t
    impact=null
    resolving=false
    gap=Infinity
    bodies.count=windows.count=headlights.count=tails.count=0

    const crossing=Math.round((state.d-276)/1440)*1440+276
    const clock=t%28,light=clock<17?2:clock<20?1:0
    const q=sample(crossing)
    signals.visible=activePerLane>0 && Math.abs(crossing-state.d)<250
    signals.position.set(q.x,q.y,q.z)
    signals.rotation.y=q.h
    bulbs.forEach((m,i)=>m.emissiveIntensity=i===light?4:.035)
    if(activePerLane>0 && light===0 && crossing>state.d) gap=crossing-state.d

    const reset=forceReset||previousD===undefined||Math.abs(previousD-state.d)>120
    forceReset=false
    previousD=state.d
    for(const f of fleet){
      f.active=isActive(f)
      if(!f.active){ f.car.visible=false; continue }
      if(reset){f.d=state.d+f.phase;f.speed=undefined;f.hitCooldown=0}
      f.d??=state.d+f.phase
      f.speed??=f.direction===1?11.8:13.4
      f.hitCooldown=Math.max(0,(f.hitCooldown||0)-dt)
    }

    // Recycle beyond the camera and place behind the last vehicle in the lane.
    for(const dir of [-1,1]){
      const lane=fleet.filter(f=>f.direction===dir&&f.active).sort((a,b)=>dir*(b.d-a.d))
      if(!lane.length) continue
      const leader=lane[0],last=lane.at(-1)
      if(dt===0)continue
      const rear=Math.max(28,spacing*LEVELS.normal/Math.max(1,activePerLane))
      const front=Math.max(180,252-(LEVELS.normal-activePerLane)*8)
      if(dir===1&&leader.d>state.d+286)leader.d=Math.min(state.d-rear,last.d-rear)
      else if(dir===1&&last.d<state.d-62)last.d=Math.max(state.d+front,leader.d+rear)
      if(dir===-1&&leader.d<state.d-62)leader.d=Math.max(state.d+front,last.d+rear)
      if(dir===-1&&last.d>state.d+286)last.d=Math.min(state.d-rear,leader.d-rear)
    }

    for (const f of fleet) {
      if(!f.active) continue
      const {car,direction,phase,color,suv}=f
      let limit=(direction===1?12:13.5)+1.6*Math.sin(.46*t+phase)
      const stop=direction*(crossing-f.d)
      if(light!==2&&stop>0&&(light===0||stop>f.speed*.9))limit=Math.min(limit,Math.sqrt(8*Math.max(0,stop-4)))
      for(const other of fleet){
        if(!other.active||other===f) continue
        const ahead=(other.d-f.d)*direction
        if(other.direction===direction&&ahead>0)
          limit=Math.min(limit,Math.max(0,(ahead-6)*.85))
      }
      const braking=limit<f.speed-.15
      f.speed+=T.MathUtils.clamp(limit-f.speed,-6*dt,2.7*dt)
      f.d+=direction*f.speed*dt
      const d=f.d,relative=d-state.d
      const laneOffset = drivingSide * direction * 2.22
      f.lateral = laneOffset

      if(direction===1&&relative>0&&Math.abs(state.lateral-laneOffset-(f.hitShift||0))<halfWidth+1.07)
        gap=Math.min(gap,relative-halfLength+2.3)

      // Road-frame box overlap against the player. Resolve the minimum
      // translation axis immediately so the two bodies never stay merged.
      const long = d - state.d
      const lat = (laneOffset + (f.hitShift||0)) - state.lateral
      const penLong = (f.length*.5 + halfLength + .12) - Math.abs(long)
      // Nominal lane offset is 2.22 m against combined body half-widths
      // ~2.03 m. Keep the contact margin below that clearance so simply
      // passing oncoming traffic never registers a phantom collision.
      const penLat = (f.width*.5 + halfWidth + .02) - Math.abs(lat)
      if(dt>0 && penLong > 0 && penLat > 0){
        const sameDir = direction===1
        const sepDir = Math.sign(lat || state.lateral || (laneOffset>0?1:-1)) || 1
        const lateralHit = penLat < penLong * .82
        if(f.hitCooldown<=0 && !impact && !(state.collisionCooldown>0)){
          const closing = sameDir ? Math.max(0, state.speed - f.speed) : state.speed + f.speed
          const severity = Math.max(.35, Math.min(1.25, .28 + closing / 26))
          f.hitCooldown = 1.9
          f.speed = Math.max(0, f.speed * (sameDir ? .58 : .22))
          f.hitYaw = sepDir * (lateralHit ? -.36 : (sameDir ? .34 : .62))
          f.hitJolt = 1
          f.hitFlash = 1
          let dNudge = 0, push = 0, fLateral = 0
          if(lateralHit){
            push = -sepDir * (penLat * .55 + .55)
            fLateral = sepDir * (penLat * .45 + .85)
          } else {
            // Separate along the road with a visible mutual recoil, then
            // swerve the struck car off the player's line.
            const dir = long >= 0 ? 1 : -1
            const total = penLong + 1.6
            dNudge = -dir * total * .38
            f.d += dir * total * .62
            f.speed *= .65
            fLateral = sepDir * (sameDir ? 1.15 : penLat + .45)
          }
          f.hitShift = T.MathUtils.clamp((f.hitShift||0) + fLateral, -3.4, 3.4)
          const cp = sample(Math.max(0, state.d + long * .5))
          const cr = rightOf(cp.h)
          const contactLat = state.lateral + lat * .5
          impact = {
            severity, lateralHit, sameDir, d, long, lat, direction,
            push, dNudge,
            speed: Math.max(0, state.speed * (lateralHit ? .62 : .24) - severity * 2.5),
            yaw: lateralHit ? -sepDir * .28 : sepDir * (sameDir ? .34 : .62),
            contactWorld: [cp.x + cr.x * contactLat, cp.y + .62, cp.z + cr.z * contactLat],
          }
          resolving = true
        } else {
          // During cooldown, keep separating without firing another crash.
          resolving = true
          if(lateralHit || !sameDir){
            f.hitShift = T.MathUtils.clamp((f.hitShift||0) + sepDir * (penLat + .16), -3.4, 3.4)
          } else {
            f.d += (long >= 0 ? 1 : -1) * (penLong + .16)
          }
        }
      }

      const placedD = f.d, placedRelative = placedD - state.d
      car.visible = placedRelative < 260 && placedRelative > -30 && placedD < ROUTE_KM*1000 && placedD > -20
      if (!car.visible) continue
      const p = sample(Math.max(0,placedD)), r = rightOf(p.h)
      const grade = (sample(placedD+2).y - sample(placedD-2).y)/4
      // Visible collision reaction: braked swerve, yaw kick, suspension jolt.
      f.hitJolt=Math.max(0,(f.hitJolt||0)-dt*2.1)
      f.hitFlash=Math.max(0,(f.hitFlash||0)-dt*1.5)
      f.hitYaw=(f.hitYaw||0)*Math.exp(-2.8*dt)
      // Let oncoming cars pass before steering them back into their lane.
      if(direction===1 || placedRelative < -5 || !f.hitCooldown)
        f.hitShift=(f.hitShift||0)*Math.exp(-.72*dt)
      const shove=(f.hitJolt||0)*0.18*Math.sign(f.hitYaw||1)
      const placeLat=laneOffset+f.hitShift+shove
      car.position.set(p.x+r.x*placeLat,p.y+.025+Math.sin((f.hitJolt||0)*Math.PI)*.07,p.z+r.z*placeLat+Math.min(placedD,0))
      car.rotation.set(-direction*Math.atan(grade),p.h+(direction<0 ? Math.PI : 0)+(f.hitYaw||0),(f.hitYaw||0)*.14,'YXZ')
      if(relative>58){
        car.visible=false
        car.updateMatrix()
        bodies.setColorAt(bodies.count,color)
        put(bodies,car,0,.56,0,1.96,.9,4.4)
        put(windows,car,0,1.17,-.24,1.56,suv?.92:.57,2.76)
        for(const side of [-1,1]) put(direction>0?tails:headlights,car,side*.64,.76,-direction*2.24,.44,.14,.09)
      }else{
        const flash=f.hitFlash>.1
        car.userData.tail.color.setRGB(braking||flash?6:1.3, flash?1.4:.01, flash?.2:.008)
        car.userData.lights.color.setRGB(flash?5:2.4,flash?4:2.5,2.2)
        for(const wheel of car.userData.wheels) wheel.rotation.x=direction*d/.38
      }
    }
    for(const mesh of [bodies,windows,headlights,tails]) mesh.instanceMatrix.needsUpdate=true
    if(bodies.instanceColor)bodies.instanceColor.needsUpdate=true
  }
  return {group,update,setLevel,get gap(){return gap},get impact(){return impact},get resolving(){return resolving},get level(){return activePerLane}}
}
