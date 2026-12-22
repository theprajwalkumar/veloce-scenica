import * as T from '../vendor/three.module.js'
import { rightOf, ROUTE_KM } from './routes.js'
import { streetCar, loft } from './sport.js'

// A repeating stream on each carriageway. Position is calculated in road metres
// rather than world Z, so adjacent switchbacks cannot swap lanes or teleport cars.
export function createTraffic(route, sample) {
  const group = new T.Group()
  group.name = 'Road traffic'
  const drivingSide = route.side === 'left' ? 1 : -1
  const colors = ['#235fa4','#a63329','#eee9df','#325048','#c0c6ce','#282e39','#c99854','#497288']
  const count = 6, spacing = 52
  const fleet = []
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
  const bodies=batch(count*2,new T.MeshStandardMaterial({metalness:.42,roughness:.32}),
    loft([[-.5,.43,-.4,.1,.41],[-.4,.5,-.46,.16,.52],[.36,.5,-.46,.1,.42],[.5,.43,-.38,.05,.23]],8,12))
  const windows=batch(count*2,new T.MeshStandardMaterial({color:0x14202b}),
    loft([[-.5,.48,-.5,-.2,.02],[-.3,.5,-.48,.21,.5],[.21,.5,-.48,.21,.48],[.5,.47,-.5,-.34,-.24]],8,12))
  const headlights=batch(count*2,new T.MeshBasicMaterial({color:new T.Color(3,3,2.5)}))
  const tails=batch(count*2,new T.MeshBasicMaterial({color:new T.Color(3,.01,.01)}))
  const piece=new T.Object3D(),matrix=new T.Matrix4()
  function put(mesh,car,x,y,z,w,h,l){
    piece.position.set(x,y,z)
    piece.scale.set(w,h,l)
    piece.updateMatrix()
    mesh.setMatrixAt(mesh.count++,matrix.multiplyMatrices(car.matrix,piece.matrix))
  }
  for (const direction of [1,-1]) {
    for (let i=0;i<count;i++) {
      const index = i*2 + (direction<0 ? 1 : 0)
      const car = streetCar(index%3===1,colors[index%colors.length],`SL ${231+index*37} GT`)
      car.name = direction===1 ? 'Local traffic' : 'Oncoming traffic'
      group.add(car)
      fleet.push({car,direction,suv:index%3===1,color:new T.Color(colors[index%colors.length]),phase:i*spacing + (direction===1 ? 19 : 33)})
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
  let previous=0,gap=Infinity,previousD
  function update(state) {
    const t=state.elapsed,dt=Math.max(0,Math.min(.1,t-previous))
    previous=t
    const crossing=Math.round((state.d-276)/1440)*1440+276
    const clock=t%28,light=clock<17?2:clock<20?1:0
    const q=sample(crossing)
    signals.visible=Math.abs(crossing-state.d)<250
    signals.position.set(q.x,q.y,q.z)
    signals.rotation.y=q.h
    bulbs.forEach((m,i)=>m.emissiveIntensity=i===light?4:.035)
    gap=light===0&&crossing>state.d?crossing-state.d:Infinity
    const reset=previousD===undefined||Math.abs(previousD-state.d)>120
    previousD=state.d
    for(const f of fleet){
      if(reset){f.d=state.d+f.phase;f.speed=undefined}
      f.d??=state.d+f.phase
      f.speed??=f.direction===1?11.8:13.4
    }
    // Recycle beyond the camera and place behind the last vehicle in the lane.
    for(const dir of [-1,1]){
      const lane=fleet.filter(f=>f.direction===dir).sort((a,b)=>dir*(b.d-a.d))
      const leader=lane[0],last=lane.at(-1)
      if(dt===0)continue
      if(dir===1&&leader.d>state.d+286)leader.d=Math.min(state.d-28,last.d-spacing)
      else if(dir===1&&last.d<state.d-62)last.d=Math.max(state.d+252,leader.d+spacing)
      if(dir===-1&&leader.d<state.d-62)leader.d=Math.max(state.d+252,last.d+spacing)
    }
    bodies.count=windows.count=headlights.count=tails.count=0
    for (const f of fleet) {
      const {car,direction,phase,color,suv}=f
      let limit=(direction===1?12:13.5)+1.6*Math.sin(.46*t+phase)
      const stop=direction*(crossing-f.d)
      if(light!==2&&stop>0&&(light===0||stop>f.speed*.9))limit=Math.min(limit,Math.sqrt(8*Math.max(0,stop-4)))
      for(const other of fleet){
        const ahead=(other.d-f.d)*direction
        if(other.direction===direction&&ahead>0)
          limit=Math.min(limit,Math.max(0,(ahead-6)*.85))
      }
      const braking=limit<f.speed-.15
      f.speed+=T.MathUtils.clamp(limit-f.speed,-6*dt,2.7*dt)
      f.d+=direction*f.speed*dt
      const d=f.d,relative=d-state.d
      if(direction===1&&relative>0&&Math.abs(state.lateral-drivingSide*2.22)<1.96)
        gap=Math.min(gap,relative)
      car.visible = relative < 240 && relative > -23 && d < ROUTE_KM*1000 && d > -20
      if (!car.visible) continue
      const p = sample(Math.max(0,d)), r = rightOf(p.h)
      const offset = drivingSide * direction * 2.22
      const grade = (sample(d+2).y - sample(d-2).y)/4
      car.position.set(p.x+r.x*offset,p.y+.025,p.z+r.z*offset+Math.min(d,0))
      car.rotation.set(-direction*Math.atan(grade),p.h+(direction<0 ? Math.PI : 0),0,'YXZ')
      if(relative>58){
        car.visible=false
        car.updateMatrix()
        bodies.setColorAt(bodies.count,color)
        put(bodies,car,0,.56,0,1.96,.9,4.4)
        put(windows,car,0,1.17,-.24,1.56,suv?.92:.57,2.76)
        for(const side of [-1,1]) put(direction>0?tails:headlights,car,side*.64,.76,-direction*2.24,.44,.14,.09)
      }else{
        car.userData.tail.color.r=braking?6:1.3
        for(const wheel of car.userData.wheels) wheel.rotation.x=direction*d/.38
      }
    }
    for(const mesh of [bodies,windows,headlights,tails]) mesh.instanceMatrix.needsUpdate=true
    if(bodies.instanceColor)bodies.instanceColor.needsUpdate=true
  }
  return {group,update,get gap(){return gap}}
}
