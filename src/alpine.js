import * as T from '../vendor/three.module.js'
import {mulberry32,rightOf} from './routes.js'

export function hillside(d,off,lake){
  const x=Math.abs(off)
  if(x<9)return -.12
  if(lake&&off<0)return -Math.min(4,(x-8)*.16)
  const edge=T.MathUtils.smoothstep(x,10,54)
  const relief=1+.32*Math.cos(d*.018+x*.08)+.24*Math.sin(d*.041-x*.19)
  const crags=Math.abs(Math.sin(d*.084+x*.21)+Math.cos(d*.12+x*.32))
  return -.12+edge*((x-9)*.46*relief+crags*2.4)
}

// Build irregular whorls of hanging boughs around a tapered trunk. Each tree
// shares its geometry, but not its orientation, height or needle tint.
function spruce(){
  const v=[],colors=[],rng=mulberry32(211)
  const tri=(a,b,c,tint)=>{
    v.push(...a,...b,...c)
    for(const shade of [.58,1,.83])colors.push(tint*shade,tint*shade,tint*shade)
  }
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,b=a+Math.PI/4
    tri([.18*Math.cos(a),-1,.18*Math.sin(a)],[.18*Math.cos(b),-1,.18*Math.sin(b)],[0,8,0],.4)
  }
  for(let i=0;i<94;i++){
    const a=i*2.4+rng()*.25,h=1.5+i*.09,r=(10.4-h)*(.17+rng()*.14)
    const point=(length,y,angle)=>[Math.cos(a+angle)*length,h+y,Math.sin(a+angle)*length]
    const root=point(0,.43,0),tip=point(r,-r*.35,0)
    const tone=.55+rng()*.55
    for(const s of [-1,1]){
      const mid=point(r*.6,-r*.4,s*.34)
      tri(root,mid,tip,tone)
      for(let j=1;j<=3;j++){
        const t=j*.22
        tri(point(r*t,-r*t*.34,0),point(r*(t+.25),-r*t*.38,0),
          point(r*(t+.31),-r*(t*.45+.23),s*(.52-t*.47)),tone*.93)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(v,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}

export function woodland(scene,sample,lake,foliage){
  const near=new T.InstancedMesh(spruce(),new T.MeshStandardMaterial({
    vertexColors:true,roughness:.94,side:T.DoubleSide}),320)
  const far=new T.InstancedMesh(pineGeometry(),new T.MeshStandardMaterial({roughness:1}),1900)
  const rock=new T.InstancedMesh(new T.DodecahedronGeometry(1,1),new T.MeshStandardMaterial({
    flatShading:true,roughness:1}),300)
  const brush=new T.InstancedMesh(new T.PlaneGeometry(1,1).translate(0,.5,0),
    new T.MeshStandardMaterial({map:foliage,side:T.DoubleSide,alphaTest:.38,roughness:.9}),1400)
  const batches=[near,far,rock,brush],dummy=new T.Object3D(),color=new T.Color()
  scene.add(...batches)
  let previous
  return (distance,density)=>{
    const tile=Math.floor(distance/32)
    const key=`${tile}:${density}`
    if(key===previous)return
    previous=key
    for(const mesh of batches)mesh.count=0
    for(let s=Math.max(0,tile*32-96);s<Math.min(24000,tile*32+512);s+=4){
      const hedge=mulberry32(s+24576)
      if(s%1440>840&&s%1440<1280&&s<tile*32+180){
        for(let i=0;i<density;i++){
          const d=s+4*hedge(),p=sample(d),r=rightOf(p.h)
          const off=(i%4?1:-1)*(8.15+hedge()*(i%4?5:1.1))
          const scale=.6+hedge()*2.7
          dummy.position.set(p.x+r.x*off,p.y+hillside(d,off,lake)-.14,p.z+r.z*off)
          dummy.scale.set(scale*1.32,scale,1)
          const angle=hedge()*Math.PI
          color.setHSL(.21+hedge()*.1,.18,.58+hedge()*.34)
          for(let j=0;j<2;j++){
            dummy.rotation.set(.18,angle+j*Math.PI/2,0)
            dummy.updateMatrix()
            if(brush.count>=brush.instanceMatrix.count)break
            brush.setMatrixAt(brush.count,dummy.matrix)
            brush.setColorAt(brush.count++,color)
          }
        }
      }
      const rng=mulberry32(s+473)
      for(let j=0;j<12;j++){
        const d=s+4*rng(),p=sample(d),r=rightOf(p.h)
        const off=j<3?9+rng()*17:26+rng()*72
        const size=.6+rng()*1.14,rotation=rng()*6.28,shade=.58+.58*rng()
        const block=d%1440
        if(j>=density || (block<840||block>1280)&&off<38 || block<986&&off<20)continue
        const stone=j===0
        const m=stone?rock:Math.hypot(d-tile*32,off)<82?near:far
        if(m.count>=m.instanceMatrix.count)continue
        const scale=m===far?size*2.2:size
        dummy.position.set(p.x+r.x*off,p.y+hillside(d,off,lake)+(m===far?scale*1.6:-.28),p.z+r.z*off)
        dummy.rotation.set(0,rotation,stone?rotation:0)
        if(stone)dummy.scale.set(size*2,size*3.2,size*1.5)
        else dummy.scale.set(scale,scale*(.75+shade*.33),scale)
        dummy.updateMatrix()
        m.setMatrixAt(m.count,dummy.matrix)
        m.setColorAt(m.count++,color.set(stone?'#847f74':'#34553e').multiplyScalar(shade))
      }
    }
    for(const m of batches){
      m.instanceMatrix.needsUpdate=true
      if(m.instanceColor)m.instanceColor.needsUpdate=true
      m.computeBoundingSphere()
    }
  }
}

// A distant range in camera-relative coordinates. The irregular triangular
// height field has real normals, so sunset and overcast use the same geometry.
export function peak(lite) {
  const geo = new T.PlaneGeometry(1400,650,lite?128:384,lite?48:144)
  const pos = geo.attributes.position, colors = []
  const hash = (i,j) => {
    const v = Math.sin(i*123.4+j*73.5)*43758.545
    return v-Math.floor(v)
  }
  function noise(x,y) {
    const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j
    return T.MathUtils.lerp(T.MathUtils.lerp(hash(i,j),hash(i+1,j),a),
      T.MathUtils.lerp(hash(i,j+1),hash(i+1,j+1),a),b)
  }
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i), z=pos.getY(i)
    let rough=0
    for(let scale=92;scale>2;scale*=.5){
      rough+=scale*(.35-Math.abs(noise((x+z*.35)/scale,z/scale)-.5)*1.6)
    }
    const crest=278-Math.hypot(x*.56,(z-80)*.96)
    const y=Math.max(50-.32*Math.abs(z),crest)+rough
    pos.setXYZ(i,x,y,z+865)
  }
  geo.computeVertexNormals()
  const color = new T.Color(),snow=new T.Color('#f3f8ff')
  const mist = new T.Color('#96acba')
  const trees = []
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i),slope=Math.abs(geo.attributes.normal.getY(i))
    color.set(y<64?'#2e5044':'#49576a')
    color.lerp(snow,T.MathUtils.smoothstep(y+68*slope+hash(i,1)*18,214,240))
    color.lerp(mist,.45*(1-T.MathUtils.smoothstep(y,0,125)))
    if (y>8 && y<92 && pos.getZ(i)<860 && Math.abs(pos.getX(i))<340 && hash(i,2)<(lite?.7:.22)) trees.push(i)
    colors.push(color.r,color.g,color.b)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1}))
  mesh.name='Alpine backdrop'
  const forest=new T.InstancedMesh(pineGeometry(true),new T.MeshStandardMaterial({color:'#294542'}),trees.length)
  const transform=new T.Object3D()
  trees.forEach((i,j)=>{
    transform.position.fromBufferAttribute(pos,i)
    transform.scale.setScalar(1+hash(i,3)*2)
    transform.rotation.y=i
    transform.updateMatrix()
    forest.setMatrixAt(j,transform.matrix)
  })
  mesh.add(forest)
  return mesh
}

export function pineGeometry(distant=false) {
  const vertices=[]
  const sides=distant?5:10
  for(let tier=0;tier<7;tier+=distant?2:1){
    const y=tier*.54-2, radius=1.48-tier*.16
    for(let i=0;i<sides;i++){
      const a=i*2*Math.PI/sides+tier*1.2,b=a+2*Math.PI/sides
      vertices.push(0,y+1.45,0,Math.cos(b)*radius,y+.18*Math.cos(i),Math.sin(b)*radius,
        Math.cos(a)*radius,y-.22,Math.sin(a)*radius)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.computeVertexNormals()
  return geo
}
