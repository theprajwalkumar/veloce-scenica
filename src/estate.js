import * as T from '../vendor/three.module.js'
import {mulberry32,STEP,rightOf} from './routes.js'

const {sin,cos,abs,PI}=Math
const smooth=T.MathUtils.smoothstep
const lateral=[0,5.5,7.92,8.2,9,10,11,12,14,16,18,21,24,28,33,39,46,54,64,76,90,107,128]
export const sections=[...lateral.slice(1).reverse().map(x=>-x),...lateral]
// Verandas and loading yards get a level cut. Keep this same mask for scatter.
export function village(d,side){
  const s=d%1440
  return side>0?(s>=48&&s<=96)||(s>=510&&s<=576):(s>=84&&s<=108)||(s>=552&&s<=624)
}
export function elevation(d,x){
  const w=abs(x),s=Math.sign(x)
  if(w<=5.5)return -.13
  if(w<8)return .127
  const yard=village(d,s)
  const bank=smooth(w,8,24)
  const cut=yard?smooth(w,20,38):1
  const undulation=sin(d*.021+s*2.3+w*.027)*.18+sin(w*.057-d*.015)*.115
  const rise=(.315+.091*s+undulation)*(w-8)
  const outcrop=sin(d*.097+w*.18)*sin(d*.033+w*.32)*1.8
  return .125+cut*(bank*(rise+outcrop*.61)+smooth(w,8,12)*(.63+.48*sin(d*.078+s)))
}

// Project into the same a,c,b / b,c,d triangles that the renderer indexed.
// Interpolating XYZ rather than just height also accounts for rotating cross sections.
export function survey(geo){
  const p=geo.attributes.position,n=sections.length
  return (d,x)=>{
    const row=Math.floor(d/STEP)+1
    let j=1
    while(sections[j]<x)j++
    const a=row*n+j-1,b=a+1,c=a+n
    const f=d/STEP+1-row,t=(x-sections[j-1])/(sections[j]-sections[j-1])
    const k=t+f<=1?a:c+1,u=k===a?t:1-f,v=k===a?f:1-t
    const read=channel=>channel(k)*(1-u-v)+channel(b)*u+channel(c)*v
    return new T.Vector3(read(i=>p.getX(i)),read(i=>p.getY(i)),read(i=>p.getZ(i)))
  }
}

function ridges(){
  const group=new T.Group()
  for(let layer=0;layer<3;layer++){
    const g=new T.PlaneGeometry(1,1,320,14),pos=g.attributes.position,colors=[]
    for(let i=0;i<pos.count;i++){
      const a=pos.getX(i)*PI*2, t=pos.getY(i)+.5
      const r=310+layer*170+t*98
      let h=56+layer*54+31*sin(a*5+layer*5)+17*cos(a*8+layer)
      for(let k=11;k<152;k*=2)h+=166/k*sin(a*k+layer*3+t*.8)*cos(a*(k-2)+t)
      pos.setXYZ(i,r*sin(a),-46+t*(h+46),r*cos(a))
      const tint=new T.Color(['#274d37','#355750','#456069'][layer]).multiplyScalar(.76+.17*cos(a*42)+.14*t)
      colors.push(tint.r,tint.g,tint.b)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.computeVertexNormals()
    const m=new T.Mesh(g,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:1}))
    m.userData.backdrop=true
    group.add(m)
  }
  return group
}

function trunk(){
  const vertices=[],uv=[],indices=[]
  function limb(a,b,r,end){
    const dir=b.clone().sub(a).normalize()
    const u=new T.Vector3(0,0,1).cross(dir).normalize(),v=dir.clone().cross(u)
    const first=vertices.length/3
    for(let j=0;j<=7;j++){
      const t=2*PI*j/7
      for(const [p,size] of [[a,r],[b,end]]){
        const point=p.clone().addScaledVector(u,cos(t)*size).addScaledVector(v,sin(t)*size)
        vertices.push(...point.toArray());uv.push(j/7,point.y*.3)
      }
      const i=first+j*2
      if(j<7)indices.push(i,i+2,i+1,i+1,i+2,i+3)
    }
  }
  const V=T.Vector3
  limb(new V(0,-.68,0),new V(.1,2,0),.38,.21)
  limb(new V(.1,1.92,0),new V(-.18,6,.12),.22,.14)
  limb(new V(-.18,5.9,.12),new V(.35,10,0),.15,.04)
  for(let j=0;j<9;j++){
    const a=j*2.4,h=4+j*.55
    const joint=new V(cos(a)*1.26,h+1.26,sin(a)*1.26)
    limb(new V(-.08,h,0),joint,.11,.064)
    limb(joint,new V(cos(a)*2.1,h+2.5,sin(a)*2.1),.067,.016)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}

// Join neighbouring survey stations into a continuous clipped hedge. The outer
// skirt extends into the ground; colour at its foot bakes in local occlusion.
function hedges(scene,ground,texture){
  const g=new T.BufferGeometry(),max=44000
  const position=new T.BufferAttribute(new Float32Array(max*3),3)
  const uv=new T.BufferAttribute(new Float32Array(max*2),2)
  const tint=new T.BufferAttribute(new Float32Array(max*3),3)
  const index=new T.BufferAttribute(new Uint16Array(max*6),1)
  g.setAttribute('position',position);g.setAttribute('uv',uv)
  g.setAttribute('color',tint);g.setIndex(index)
  const map=texture('tea.png')
  // Only the opaque centre of the leafy swatch is used on solid hedge geometry.
  const mat=new T.MeshStandardMaterial({map,vertexColors:true,bumpMap:map,bumpScale:.043,side:T.DoubleSide})
  const mesh=new T.Mesh(g,mat)
  mesh.name='Contour tea beds';mesh.frustumCulled=false
  scene.add(mesh)
  const profile=[[-1,-.36],[-.98,.54],[-.72,.92],[0,1],[.73,.93],[.98,.52],[1,-.36]]
  return (begin,end,center,density)=>{
    let count=0,cursor=0
    for(const side of [-1,1])for(let row=0;row<(density>4?17:12);row++){
      if(row%9===8)continue
      let joined=false
      for(let d=begin;d<end;){
        const s=d
        d+=s-center>120?6:s-center>60||density<8?3:2
        const off=11.5+row*2.73+1.24*sin(s*.037+row*.19)+.48*sin(s*.087+row*.35)
        if((village(s,side)&&off<23)||((s+row*2)%107<3)){
          joined=false;continue
        }
        const top=ground(s,side*off).y+1.02+.16*sin(s*2.11+row)+.08*cos(s*.71)
        const width=.94+.16*sin(s*.62+row)
        const shade=(.68+.13*sin(s*.48+row*11)+.07*cos(row*15))
        for(let j=0;j<profile.length;j++){
          const [x,y]=profile[j],pt=ground(s,side*off+width*x)
          const h=y<0?pt.y+y:Math.max(pt.y+.14,top+(y-1)*1.33)
          const k=count++
          position.setXYZ(k,pt.x,h,pt.z)
          const light=shade*(y<0?.13:.28+.76*y)
          tint.setXYZ(k,light*.76,light*.94,light*1.18)
          uv.setXY(k,.5+.28*sin(s*.73+row),.21+j*.091)
          if(joined&&j){
            const b=k-profile.length
            index.array.set([b-1,k-1,b,b,k-1,k],cursor)
            cursor+=6
          }
        }
        joined=true
      }
    }
    g.setDrawRange(0,cursor)
    // computeVertexNormals reads the full index buffer, not its draw range.
    index.array.fill(0,cursor)
    for(const attr of [position,uv,tint,index])attr.needsUpdate=true
    g.computeVertexNormals()
    return count/profile.length
  }
}

export function plantation(scene,terrain,sample,texture){
  const ground=survey(terrain.geometry),mountains=ridges()
  scene.add(mountains)
  terrain.name='Nilgiri surveyed slopes'
  const stone=texture('rock_face_03_diff_1k.jpg'),grass=texture('aerial_grass_rock_diff_1k.jpg')
  const soil=texture('forest_ground_04_diff_1k.jpg')
  const mat=terrain.material
  mat.map=soil;mat.bumpMap=soil;mat.bumpScale=.055
  // Keep secondary samplers visible to the world's texture disposal pass.
  mat.rockMap=stone;mat.grassMap=grass
  const batches=[],sway={value:0},wind=new Set()
  function batch(name,g,m,max){
    const mesh=new T.InstancedMesh(g,m,max)
    mesh.name=name;mesh.count=0
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh);batches.push(mesh)
    return mesh
  }
  const card=new T.PlaneGeometry().translate(0,.5,0)
  function plant(name,file,max,bend){
    const map=texture(file)
    map.wrapS=map.wrapT=T.ClampToEdgeWrapping
    const material=new T.MeshStandardMaterial({map,side:T.DoubleSide,alphaTest:.38,roughness:.87})
    material.userData.bend=bend;wind.add(material)
    return batch(name,card,material,max)
  }
  const trunks=batch('Eucalyptus limbs',trunk(),new T.MeshStandardMaterial({map:stone,color:'#ddd9c3'}),100)
  const crowns=plant('Gum crowns','gum.png',1500,.035)
  const native=plant('Broadleaf canopy','copse.png',480,.044)
  const tea=hedges(scene,ground,texture)
  const grasses=plant('Grass verge','grass.png',1200,.073)
  const boulders=new T.IcosahedronGeometry(1,2)
  const pos=boulders.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const f=1+.14*sin(x*6+z*3)*cos(y*8)
    pos.setXYZ(i,x*f,Math.min(.76,y*f)+.16*x,z*f)
  }
  boulders.computeVertexNormals()
  const rocks=batch('Gneiss outcrops',boulders,new T.MeshStandardMaterial({map:stone,bumpMap:stone,bumpScale:.12}),150)
  const post=batch('Estate posts',new T.CylinderGeometry(.064,.082,1,9),new T.MeshStandardMaterial({color:0x635646,map:soil}),220)
  const steel=batch('Road barrier',new T.BoxGeometry(),new T.MeshStandardMaterial({metalness:.57,roughness:.42}),240)
  const wire=batch('Power lines',new T.CylinderGeometry(.014,.014,1,5),new T.MeshBasicMaterial({color:0x242525}),260)
  const dummy=new T.Object3D(),axis=new T.Vector3(0,1,0),color=new T.Color()
  function put(mesh,p,w,h,l,angle=0,shade=1,tilt=0){
    if(mesh.count>=mesh.instanceMatrix.count)return
    dummy.position.copy(p);dummy.rotation.set(tilt,angle,0,'YXZ')
    dummy.scale.set(w,h,l);dummy.updateMatrix()
    mesh.setMatrixAt(mesh.count,dummy.matrix)
    mesh.setColorAt(mesh.count++,typeof shade==='string'?color.set(shade):color.setScalar(shade))
  }
  function span(mesh,a,b,w,l,shade){
    dummy.position.lerpVectors(a,b,.5)
    dummy.quaternion.setFromUnitVectors(axis,b.clone().sub(a).normalize())
    dummy.scale.set(w,a.distanceTo(b),l)
    dummy.updateMatrix()
    mesh.setMatrixAt(mesh.count,dummy.matrix);mesh.setColorAt(mesh.count++,color.set(shade))
  }
  let key,close=0,distant=0,stations=0
  function update(d,density,time){
    sway.value=time
    const center=Math.floor(d/24)*24
    const p=sample(d)
    mountains.position.set(p.x,p.y,p.z)
    if(key===center+':'+density)return
    key=center+':'+density
    for(const m of batches)m.count=0
    close=distant=0
    const far=density>8?360:density>4?288:216
    const begin=Math.max(0,center-72),end=Math.min(23999,center+far)
    stations=tea(begin,end,center,density)
    for(let s=begin;s<end;s+=3){
      for(const side of [-1,1]){
        const rand=mulberry32(97531+side*s+side*17)
        const yard=village(s,side),near=s-center<88
        const tree=(s%18===0&&side>0||s%21===6&&side<0||s%39===9)
        if(tree){
          const off=side*(yard?25:8.8+rand()*3.6)
          const base=ground(s,off),a=rand()*PI*2
          const gum=rand()>.24,scale=(gum?1:.71)*(.93+rand()*.64)
          const crown=gum?crowns:native
          put(trunks,base,scale,scale,scale,a,.76+rand()*.46)
          if(near)close++;else distant++
          for(let j=0;j<(near?22:8);j++){
            const yaw=j*2.4-a
            const r=j<9?2.12:.85+rand()*.61
            const q=base.clone().add(new T.Vector3(cos(yaw)*r,5.18+(j%9)*.54,sin(yaw)*r).multiplyScalar(scale))
            const size=(near?4.68:6.2)*scale
            put(crown,q,size*1.31,size,1,-yaw+PI/2,.74+rand()*.66,.08+rand()*1.08)
          }
        }
        if(!yard){
          if(near){
            for(let j=0;j<density;j++){
              const x=side*(8+rand()*1.84),b=ground(s+rand()*3,x)
              b.y-=.085
              put(grasses,b,1.1,.32+rand()*.69,1,rand()*PI,.5+rand()*.5)
            }
          }
          if(rand()<.32){
            const b=ground(s,side*(9.3+rand()*3.5)),k=.47+rand()*1.28
            b.y-=.22*k
            put(rocks,b,k*1.28,k,k*.94,rand()*PI,.55+rand()*.4)
          }
        }
        if(s%6===0&&!yard&&s+6<24000&&!village(s+6,side)){
          const a=ground(s,side*7.81),b=ground(s+6,side*7.81)
          a.y+=.38
          put(post,a,1.48,1.04,1.48)
          a.y+=.23;b.y+=.61
          span(steel,a,b,.095,.205,'#adaea6')
          a.y-=.125;b.y-=.125
          span(steel,a,b,.084,.084,'#686964')
        }
      }
      if(s%36===0&&s+36<24000){
        const a=ground(s,7.23),b=ground(s+36,7.23)
        a.y+=3.79
        put(post,a,1.76,7.97,1.76)
        a.y+=3.66;b.y+=7.45
        put(steel,a,1.88,.114,.13,sample(s).h,'#45413b')
        for(const offset of [-.74,.74]){
          let prev=a.clone();prev.x+=offset
          for(let j=1;j<=7;j++){
            const next=a.clone().lerp(b,j/7)
            next.x+=offset;next.y-=sin(j*PI/7)*.74
            span(wire,prev,next,1,1,'#ffffff');prev=next
          }
        }
      }
    }
    for(const m of batches){
      m.instanceMatrix.needsUpdate=true
      if(m.instanceColor)m.instanceColor.needsUpdate=true
      m.computeBoundingSphere()
    }
  }
  function bind(){
    for(const m of [mat,...wind]){
      const previous=m.defines?.USE_CSM?m.onBeforeCompile:T.Material.prototype.onBeforeCompile
      m.customProgramCacheKey=()=>`estate:${m.userData.bend||0}`
      m.onBeforeCompile=(shader,gl)=>{
        previous.call(m,shader,gl)
        if(m===mat){
          shader.uniforms.scree={value:stone};shader.uniforms.turf={value:grass}
          shader.fragmentShader='uniform sampler2D scree,turf;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
            vec3 dirt=texture2D(map,vMapUv*1.65).rgb;
            vec3 grassland=texture2D(turf,vMapUv*.44).rgb*vec3(.58,1.22,.78);
            vec3 rock=texture2D(scree,vMapUv*.71).rgb;
            vec3 n=inverseTransformDirection(normalize(vNormal),viewMatrix);
            float cliff=smoothstep(.18,.47,1.-abs(n.y)+dirt.g*.44);
            diffuseColor.rgb*=mix(mix(grassland,dirt,smoothstep(.09,.33,dirt.r)*.65),rock,cliff);`)
        }else{
          shader.uniforms.gust=sway
          shader.vertexShader='uniform float gust;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
            #include <begin_vertex>
            transformed.x+=${m.userData.bend}*uv.y*uv.y*sin(gust*1.73+instanceMatrix[3].x*.52+uv.y);`)
        }
      }
    }
  }
  return {update,bind,ground,cards:[crowns,native,grasses],get lod(){return `trees ${close} near / ${distant} far · tea stations ${stations}`}}
}
