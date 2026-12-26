import * as T from '../vendor/three.module.js'
import {rightOf} from './routes.js'
import {village} from './estate.js'

let archive
async function load(){
  const response=await fetch('public/assets/people.mesh.gz')
  if(!response.ok)throw Error('Pedestrian mesh unavailable')
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json()
}

const shirts=[0x9f4d24,0x226454,0x922e41,0xebdfc3,0x375886,0x975047,0x485539]
const skin=[0x995334,0x6e412c,0xd28a5b,0xb7774f,0x8a5031]
function body(data,i,riding=false){
  const geo=new T.BufferGeometry()
  geo.setIndex(data.index)
  const pose=n=>new T.Float32BufferAttribute(data.poses[n].map(v=>v*.001),3)
  geo.setAttribute('position',pose(riding?12:0))
  geo.computeVertexNormals()
  if(!riding){
    geo.morphAttributes.position=[]
    geo.morphAttributes.normal=[]
    const tmp=new T.BufferGeometry()
    tmp.setIndex(geo.index)
    for(let k=0;k<12;k++){
      const coords=pose(k)
      tmp.setAttribute('position',coords)
      tmp.computeVertexNormals()
      geo.morphAttributes.position.push(coords)
      geo.morphAttributes.normal.push(tmp.attributes.normal.clone())
    }
  }
  const palette=[riding?0x15171c:skin[i%5],riding?0x282b34:shirts[i%7],0x26211d,
    riding?0x15171e:i%3?0x263345:0x695747,0x1d1e24,0x978c7f,0x231913,0x693834].map(n=>new T.Color(n))
  geo.setAttribute('color',new T.Float32BufferAttribute(data.palette.flatMap(k=>palette[k].toArray()),3))
  return geo
}

export function walkers(scene,sample,estate,city,car,audit,disposed){
  const group=new T.Group(),pool=[],geos=[[],[]],spots=[]
  group.name='Sidewalk pedestrians'
  scene.add(group)
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,side:T.DoubleSide})
  let loaded=false
  const file='people.mesh.gz'
  audit.loading(file)
  archive??=load().catch(e=>{archive=null;throw e})
  archive.then(data=>{
    if(disposed())return
    for(let lod=0;lod<2;lod++)for(let i=0;i<7;i++)geos[lod].push(body(data[lod],i))
    if(car.userData.kind==='bike'){
      const rider=new T.Mesh(body(data[0],0,true),mat)
      rider.castShadow=rider.receiveShadow=true
      car.userData.roof.add(rider)
    }
    for(let i=0;i<22;i++){
      const mesh=new T.Mesh(geos[1][i%7],mat)
      mesh.visible=false;mesh.receiveShadow=true
      group.add(mesh);pool.push(mesh)
    }
    loaded=true
    audit.loaded(file)
  }).catch(e=>audit.error(file,e))
  function update({d,elapsed,city:pos}){
    if(!loaded)return
    spots.length=0
    const end=city?city.paths.length-1:(d+115)/10
    for(let i=city?0:Math.max(0,Math.floor((d-42)/10));i<=end;i++){
      const side=i%2?1:-1,base=i*10+6,path=city?.paths[i]
      const dist=path?(path.x-pos.x)**2+(path.z-pos.z)**2:(base-d)**2
      if(path?dist>95**2:estate?!village(base,side):base%1440>824)continue
      spots.push({dist,i,base,path,side})
    }
    spots.sort((a,b)=>a.dist-b.dist)
    for(const [j,mesh] of pool.entries()){
      const spot=spots[j]
      mesh.visible=!!spot
      if(!spot)continue
      const {dist,i,base,path,side}=spot
      const speed=1.05+(i%4)*.12,cycle=(elapsed*speed+i*4.31)%18
      const delta=4.5-Math.abs(cycle-9)
      let heading
      if(path){
        mesh.position.set(path.x+path.dx*delta,.135,path.z+path.dz*delta)
        heading=path.h
      }else{
        const p=sample(base+delta),r=rightOf(p.h),offset=side*(6.36+(i%3)*.25)
        mesh.position.set(p.x+r.x*offset,p.y+.14,p.z+r.z*offset)
        heading=p.h
      }
      mesh.rotation.y=heading+Math.PI*(T.MathUtils.smoothstep(cycle,8.78,9.22)+T.MathUtils.smoothstep(cycle,17.56,18))
      const size=.98+(i%5)*.027
      mesh.scale.set(size*(i%2?1.03:.92),size,size)
      mesh.geometry=geos[dist<30**2?0:1][i%7]
      mesh.castShadow=dist<45**2
      const phase=(elapsed*speed*9.6/size+i)%12,index=Math.floor(phase)
      mesh.morphTargetInfluences.fill(0)
      mesh.morphTargetInfluences[index]=1-(phase-index)
      mesh.morphTargetInfluences[(index+1)%12]=phase-index
    }
  }
  update.dispose=()=>{for(const g of geos.flat())g.dispose();mat.dispose()}
  return update
}
