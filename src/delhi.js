import * as T from '../vendor/three.module.js'
import {mulberry32} from './routes.js'
import {streetCar} from './sport.js'

const {sin,cos,hypot,atan2}=Math
const clamp=T.MathUtils.clamp
const start={x:-13,z:18,h:-1.77}
const bounds=[-590,-650,550,650]
const angle=a=>atan2(sin(a),cos(a))

// +X is west, +Z is north. Look up nearby street segments in 40 m cells.
export function streetNetwork(data){
  const grid=new Map(),links=new Map(),segments=[]
  const cell=n=>Math.floor(n/40)
  function register(key,s){
    if(!links.has(key))links.set(key,[])
    links.get(key).push(s)
  }
  for(const [name,w,oneway,path] of data.roads)for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[u,v]=path[i],length=hypot(u-x,v-z)
    if(length<.1)continue
    const dx=(u-x)/length,dz=(v-z)/length,h=atan2(dx,dz)
    const s={x,z,u,v,dx,dz,h,w,length,name,oneway,end:path[i].join()}
    segments.push(s)
    register(path[i-1].join(),s)
    if(!oneway)register(s.end,{...s,x:u,z:v,u:x,v:z,dx:-dx,dz:-dz,h:h+Math.PI,end:path[i-1].join()})
    for(let a=cell(Math.min(x,u)-14);a<=cell(Math.max(x,u)+14);a++)
      for(let b=cell(Math.min(z,v)-14);b<=cell(Math.max(z,v)+14);b++){
        const key=a*100+b
        if(!grid.has(key))grid.set(key,[])
        grid.get(key).push(s)
      }
  }
  function nearest(x,z){
    let best=Infinity,road
    for(const s of grid.get(cell(x)*100+cell(z))||[]){
      const d=clamp((x-s.x)*s.dx+(z-s.z)*s.dz,0,s.length)
      const a=s.x+d*s.dx,b=s.z+d*s.dz,dist=hypot(x-a,z-b)-s.w
      if(dist<best){best=dist;road={s,a,b,dist}}
    }
    return road
  }
  function spawn(saved){
    if(saved&&[saved.x,saved.z,saved.h].every(Number.isFinite)&&nearest(saved.x,saved.z)?.dist<0)
      return {x:saved.x,z:saved.z,h:saved.h}
    return {...start}
  }
  function move(st,dt,car,assist){
    const p=st.city
    const road=nearest(p.x,p.z)
    if(!road){Object.assign(p,start);st.speed=0;return}
    const {s}=road
    const dir=st.reverse?-1:1
    const turning=car.kind==='truck'?1.22:car.kind==='bike'?2.45:1.94
    p.h+=dir*st.steer*turning*Math.min(1,st.speed/3.5)*dt
    if(assist&&!st.reverse&&Math.abs(st.steer)<.03&&st.speed>1){
      const diff=angle(s.h-p.h)
      if(Math.abs(diff)<.42)p.h+=diff*Math.min(1,dt*2)
    }
    const step=dir*st.speed*dt
    const x=p.x+sin(p.h)*step,z=p.z+cos(p.h)*step
    const next=nearest(x,z)
    const margin=car.kind==='bike'?.42:car.kind==='truck'?1.23:1
    const edge=x<bounds[0]+4||x>bounds[2]-4||z<bounds[1]+4||z>bounds[3]-4
    p.edge=edge
    if(edge||!next){st.speed=0;return}
    st.offroad=next.dist>-.18-margin
    if(next.dist>-margin){
      // Slide along the curb instead of passing through buildings.
      const scale=(next.s.w-margin)/(next.dist+next.s.w)
      p.x=next.a+(x-next.a)*scale
      p.z=next.b+(z-next.b)*scale
      st.speed*=Math.exp(-dt*4)
    }else{p.x=x;p.z=z}
    p.street=next.s.name||'Paharganj'
    st.d+=hypot(x-step*sin(p.h)-p.x,z-step*cos(p.h)-p.z)
  }
  function draw(g,p,cx,cy){
    g.save()
    g.translate(cx,cy);g.rotate(p.h);g.scale(-.68,-.68);g.translate(-p.x,-p.z)
    g.fillStyle='#303a3d';g.fillRect(...bounds.slice(0,2),1140,1300)
    g.lineCap='round'
    for(const major of [false,true]){
      g.beginPath()
      for(const s of segments){
        if((s.w>=4)!==major)continue
        if(Math.abs((s.x+s.u)/2-p.x)>220+s.length/2||Math.abs((s.z+s.v)/2-p.z)>220+s.length/2)continue
        g.moveTo(s.x,s.z);g.lineTo(s.u,s.v)
      }
      g.strokeStyle=major?'#ffcb69':'#96a7a6';g.lineWidth=major?7:4;g.stroke()
    }
    g.strokeStyle='#ff8e6c';g.lineWidth=6;g.strokeRect(-590,-650,1140,1300)
    g.restore()
  }
  // Walk on actual curb runs, keeping away from the junctions at each end.
  const paths=[]
  for(const line of data.edges)for(let i=1;i<line.length;i++){
    const [x,z]=line[i-1],[u,v]=line[i],len=hypot(u-x,v-z)
    if(len<14)continue
    const dx=(u-x)/len,dz=(v-z)/len
    const sign=(nearest((x+u)/2+dz,(z+v)/2-dx)?.dist>0?1:-1)
    for(let d=6;d<len-5;d+=16)paths.push({x:x+dx*d+dz*sign*.92,z:z+dz*d-dx*sign*.92,h:atan2(dx,dz),dx,dz})
  }
  return {segments,links,nearest,move,spawn,draw,paths}
}

export function cityTraffic(net,level,kind){
  const group=new T.Group(),rng=mulberry32(7455)
  const cars=Array.from({length:16},(_,i)=>{
    const car=streetCar(i%4===2,['#f0eae3','#68829a','#c8c4bb','#9b2e1b','#303743'][i%5],`DL ${i+10} C ${3010+i*41}`)
    group.add(car)
    return {car,speed:6+rng()*5,cool:0}
  })
  let limit,gap,impact,resolving,previous=0,anchor
  function setLevel(name){
    limit=({off:0,light:4,normal:9,heavy:16})[name]??9
    for(const f of cars.slice(limit)){f.s=null;f.car.visible=false}
  }
  setLevel(level)
  function update(st){
    const p=st.city,dt=clamp(st.elapsed-previous,0,.1)
    previous=st.elapsed;impact=null;gap=Infinity;resolving=false
    if(!anchor||hypot(p.x-anchor.x,p.z-anchor.z)>60){
      anchor={...p,roads:net.segments.filter(s=>s.w>=3.55&&s.length>15&&hypot(s.x-p.x,s.z-p.z)<205)}
    }
    for(const [index,f] of cars.entries()){
      const car=f.car
      car.visible=false
      if(index>=limit)continue
      if(!f.s){
        for(let tries=0;tries<16;tries++){
          // Seed the outbound lanes too, even when there are dozens of
          // intersecting side streets in the local pool.
          const ahead=32+index*23
          const front=index<3&&!tries&&net.nearest(p.x+sin(p.h)*ahead,p.z+cos(p.h)*ahead)
          const lane=front?.dist<0&&front.s.w>=3.55&&cos(front.s.h-p.h)>.8
          const s=lane?front.s:anchor.roads[Math.floor(rng()*anchor.roads.length)]
          if(!s)break
          const d=lane?hypot(front.a-s.x,front.b-s.z):rng()*s.length,x=s.x+d*s.dx,z=s.z+d*s.dz
          if(hypot(x-p.x,z-p.z)<30||cars.some(o=>o.s&&hypot(x-o.car.position.x,z-o.car.position.z)<14))continue
          f.s=s;f.d=d;f.cool=0;f.shove=0;break
        }
        if(!f.s)continue
      }
      f.cool=Math.max(0,f.cool-dt)
      f.d+=f.speed*dt
      while(f.s&&f.d>f.s.length){
        const exits=(net.links.get(f.s.end)||[]).filter(s=>s.w>=3.55&&Math.abs(angle(s.h-f.s.h))<2.4)
        f.d-=f.s.length
        f.s=exits[Math.floor(rng()*exits.length)]
      }
      if(!f.s)continue
      const s=f.s,lane=s.oneway?(index%2?-1:1)*s.w*.4:s.w*.45
      const lateral=clamp(lane+f.shove,1-s.w,s.w-1)
      const x=s.x+s.dx*f.d+s.dz*lateral,z=s.z+s.dz*f.d-s.dx*lateral
      const dx=x-p.x,dz=z-p.z
      if(dx*dx+dz*dz>225**2){f.s=null;continue}
      car.position.set(x,.025,z)
      car.rotation.y=s.h+f.shove*.12
      car.visible=dx*dx+dz*dz<125**2
      if(f.cool<1.25)f.shove*=Math.exp(-dt*2)
      if(!car.visible)continue
      for(const wheel of car.userData.wheels)wheel.rotation.x+=f.speed*dt/.35
      const lat=dx*cos(p.h)-dz*sin(p.h),long=dx*sin(p.h)+dz*cos(p.h)
      const dir=Math.cos(s.h-p.h),side=Math.abs(Math.sin(s.h-p.h))
      const width=(kind==='bike'?.34:kind==='truck'?1.2:.99)+Math.abs(dir)+2.25*side
      const length=(kind==='bike'?1.05:kind==='truck'?3.4:2.3)+2.25*Math.abs(dir)+side
      if(Math.abs(lat)>=width)continue
      if(long>0&&dir>.6)gap=Math.min(gap,long)
      if(!dt||Math.abs(long)>length||f.cool>0||st.collisionCooldown>0||impact)continue
      const severity=clamp(Math.abs(st.speed-dir*f.speed)/22,.32,1.2)
      f.cool=2
      f.shove=(lane<0?1:-1)*Math.min(3.1,s.w-1)
      resolving=true
      impact={severity,speed:st.speed*.28,yaw:-Math.sign(lat)*.18,contactWorld:[p.x+dx*.5,.69,p.z+dz*.5]}
    }
  }
  return {group,update,setLevel,get level(){return limit},get gap(){return gap},get impact(){return impact},get resolving(){return resolving}}
}
