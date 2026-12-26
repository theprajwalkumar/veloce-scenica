import * as T from '../vendor/three.module.js'
import {rightOf} from './routes.js'

let archive
async function readArchive(){
  const response=await fetch('public/assets/tour.mesh.gz')
  if(!response.ok) throw Error(`Mesh archive ${response.status}`)
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json()
}

function decode({vertices,indices,bounds}){
  const g=new T.BufferGeometry(), c=new T.Color()
  const data=new Float32Array(vertices.length*11)
  vertices.forEach((v,i)=>{
    for(let k=0;k<8;k++) data[11*i+k]=v[k]/10000
    c.setHex(v[8]).toArray(data,11*i+8)
  })
  const buffer=new T.InterleavedBuffer(data,11)
  for(const [name,size,start] of [['position',3,0],['normal',3,3],['uv',2,6],['color',3,8]])
    g.setAttribute(name,new T.InterleavedBufferAttribute(buffer,size,start))
  g.setIndex(indices)
  g.boundingBox=new T.Box3(...bounds.map(p=>new T.Vector3(...p)))
  return g
}

export async function loadTour(scene,car,route,sample,width,disposed){
  archive ??= readArchive().catch(err=>{archive=null;throw err})
  const raw=await archive
  if(disposed())return
  for(const key of ['rim','rimLow','tyre','tyreLow','brake','bench','drain','inn0','inn1','arch','archLow','viaduct']){
    const mesh=raw[key]
    if(!mesh?.vertices.length||!mesh.indices.length||mesh.indices.some(i=>i<0||i>=mesh.vertices.length))
      throw Error(`Invalid mesh ${key}`)
  }
  const meshes=Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,decode(v)]))
  const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.29,metalness:.75})
  const rubber=new T.MeshStandardMaterial({vertexColors:true,roughness:.84})
  const stone=new T.MeshStandardMaterial({vertexColors:true,roughness:.81})
  const brakes=[]
  const wheels=car.userData.kind ? [] : car.userData.wheels
  for(const wheel of wheels){
    wheel.children.forEach(m=>m.visible=false)
    const hub=new T.Group()
    hub.rotation.y=Math.sign(wheel.position.x)*Math.PI/2
    wheel.add(hub)
    const disc=new T.Mesh(meshes.brake,metal)
    disc.rotation.y=hub.rotation.y
    car.add(disc)
    brakes.push(disc)
    for(const [name,mat] of [['tyre',rubber],['rim',metal]]){
      const part=new T.Mesh(meshes[name],mat)
      part.name=name
      part.castShadow=part.receiveShadow=true
      hub.add(part)
    }
    wheel.userData.hub=hub
  }
  const batches={}
  for(const name of ['bench','drain','inn0','inn1','arch','archLow','viaduct']){
    const m=new T.InstancedMesh(meshes[name],stone,32)
    m.name=name
    m.castShadow=name!=='drain'
    m.receiveShadow=true
    m.count=0
    batches[name]=m
    scene.add(m)
  }
  const dummy=new T.Object3D()
  function place(name,d,off,y,angle=0){
    const p=sample(d),r=rightOf(p.h),m=batches[name]
    dummy.position.set(p.x+r.x*off,p.y+y,p.z+r.z*off)
    dummy.rotation.set(-Math.atan((sample(d+2).y-sample(d-2).y)/4),p.h,0,'YXZ')
    dummy.rotateY(angle)
    dummy.updateMatrix()
    m.setMatrixAt(m.count++,dummy.matrix)
  }
  const alpine=['italy','swiss','highlands','norway','yosemite'].includes(route.id)
  let tile,detail
  return {
    modelCount:Object.keys(meshes).length,
    get lod(){return detail?'full':'reduced'},
    dispose(){Object.values(meshes).forEach(g=>g.dispose())},
    update(d,high){
      wheels.forEach((w,i)=>{
        brakes[i].position.copy(w.position)
        brakes[i].rotation.y=w.rotation.y+w.userData.hub.rotation.y
        if(high!==detail)for(const m of w.userData.hub.children)m.geometry=meshes[m.name+(high?'':'Low')]
      })
      if(route.city||tile===Math.floor(d/24)&&detail===high)return
      tile=Math.floor(d/24);detail=high
      for(const m of Object.values(batches))m.count=0
      for(let s=Math.max(0,tile*24-48);s<Math.min(24000,tile*24+264);s+=24){
        const at=s%1440
        if(at<840)for(const side of [-1,1]){
          if(s<d+85)place('drain',s+3,side*(width-.24),.026)
          if(s%72===24)place('bench',s+6,side*(width+1.94),.14,-side*Math.PI/2)
        }
        if(!alpine)continue
        if(at===1032||at===1056)for(let j=0;j<3;j++)place('viaduct',s+j*8,0,0)
        if(at>=888&&at<=984)place('inn'+(s%48?1:0),s,s%48?-14:14,0,s%48?Math.PI/2:-Math.PI/2)
        if(at===1128)for(let j=0;j<9;j++)place(high&&s-d<55?'arch':'archLow',s+j*2.23,0,0)
      }
      for(const m of Object.values(batches)){
        m.instanceMatrix.needsUpdate=true
        m.computeBoundingSphere()
      }
    }
  }
}
