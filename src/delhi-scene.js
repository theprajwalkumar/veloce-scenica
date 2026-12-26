import * as T from '../vendor/three.module.js'
import {mulberry32} from './routes.js'

function canvasMap(w,h,draw){
  const c=document.createElement('canvas')
  c.width=w;c.height=h;draw(c.getContext('2d'))
  const map=new T.CanvasTexture(c)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  return map
}

// Eight distinct shop bays, each with a recessed shutter or glazed shop,
// sun-faded paint, lintels and balcony grilles. One atlas per storey type.
function frontage(shops,rng){
  const names=['चाय घर','DELHI  MOTORS','किताब घर','पंजाबी ढाबा','METRO   SHOES','भारत मेडिकल','शर्मा स्वीट्स','PAHARGANJ  INN']
  return canvasMap(4096,384,g=>{
    function rect(color,x,y,w,h){g.fillStyle=color;g.fillRect(x,y,w,h)}
    for(let i=0;i<8;i++){
      g.save();g.translate(i*512,0)
      rect('#e6e0cf',0,0,512,384)
      for(let n=0;n<320;n++)rect('rgba(62,40,21,.023)',rng()*512,0,rng()*9,rng()*310)
      if(shops){
        rect('#433931',14,60,484,324)
        rect('#232727',28,71,456,309)
        if(i%3===1){
          for(let y=90;y<380;y+=7)rect('#767972',32,y,448,5)
        }else{
          for(let j=0;j<5;j++){
            rect('#9a7950',35,130+j*51,435,4)
            for(let k=0;k<28;k++)rect(`hsl(${rng()*360},48%,${22+rng()*37}%)`,40+k*15,113+j*51,12,17)
          }
          rect('#111d274a',25,100,457,276)
          rect('#161c1e',186,100,150,284)
          rect('#edbe71',200,111,121,5)
          rect('#aab0a6',180,97,7,287)
        }
        rect(['#135852','#a73928','#152f41','#b83514','#343941','#136648','#ad5729','#204259'][i],9,6,494,87)
        rect('#ffcd74',9,87,494,4)
        g.fillStyle='#fff7e1';g.textAlign='center';g.font='bold 49px Arial'
        g.fillText(names[i],256,67,440)
      }else{
        for(const x of [45,279]){
          rect('#978e80',x-11,62,211,210)
          rect('#273339',x,72,190,197)
          for(let k=0;k<3;k++){
            rect(rng()<.12?'#c99660':'#44555c',x+5+k*62,79,55,164)
            rect('#ffffff18',x+5+k*62,79,55,86)
            rect('#23282c',x+5+k*62,166,55,5)
          }
          rect('#bbb2a2',x-15,267,219,15)
        }
        rect('#32363655',0,288,512,38)
        for(let x=0;x<512;x+=19)rect('#353739',x,198,4,94)
        for(const y of [194,234,282])rect('#333738',0,y,512,6)
        if(i%2){
          rect('#a89e8b',299,271,119,87)
          rect('#d6d6c6',310,274,112,71)
          for(let k=0;k<15;k++)rect('#515968',326,281+k*4,68,2)
        }
      }
      const shade=g.createLinearGradient(0,0,0,380)
      shade.addColorStop(0,'#140d08b0');shade.addColorStop(.18,'#2118110a')
      shade.addColorStop(.72,'#27231900');shade.addColorStop(1,shops?'#231e18af':'#24211c51')
      rect(shade,0,0,512,384)
      g.restore()
    }
    for(let i=0;i<160000;i++)rect(rng()<.5?'#fff1':'#19160e18',rng()*4096,rng()*384,1+rng()*3,1+rng()*3)
  })
}

export function delhiScene(data,net,road,texture){
  const root=new T.Group(),rng=mulberry32(28207)
  const geo=road.geometry,xyz=[],uv=[],colors=[]
  for(const [x,z] of data.ground){
    xyz.push(x,0,z);uv.push(x/5,z/5);colors.push(.54,.55,.55)
  }
  geo.setIndex(null)
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.deleteAttribute('normal')
  geo.computeVertexNormals()
  road.material.side=T.DoubleSide
  const floorMap=texture('painted_plaster_wall_diff_1k.jpg')
  floorMap.repeat.set(200,200)
  const base=new T.Mesh(new T.PlaneGeometry(3000,3000),new T.MeshStandardMaterial({map:floorMap,color:0x91877c}))
  base.rotation.x=-Math.PI/2;base.position.y=-.032;root.add(base)
  const facades=[true,false].map(shops=>new T.MeshStandardMaterial({
    map:frontage(shops,rng),vertexColors:true,roughness:.72,side:T.DoubleSide
  }))
  const roof=new T.MeshStandardMaterial({color:0x938577,side:T.DoubleSide})
  const tiles=new Map(),matrix=new T.Matrix4(),item=new T.Object3D(),color=new T.Color()
  const concrete=new T.MeshStandardMaterial({roughness:.83})
  const cube=new T.BoxGeometry(),tank=new T.CylinderGeometry(1,1,1,12)
  const leafMat=new T.MeshStandardMaterial({map:texture('gum.png'),side:T.DoubleSide,alphaTest:.44})
  const foliage=new T.PlaneGeometry()
  const wireMat=new T.LineBasicMaterial({color:0x242120})
  const detail=mulberry32(1177)
  function tileAt(x,z){
    const key=Math.floor(x/115)*100+Math.floor(z/115)
    if(!tiles.has(key)){
      const group=new T.Group()
      root.add(group)
      tiles.set(key,{group,x:Math.floor(x/115)*115+57,z:Math.floor(z/115)*115+57,
        walls:[0,1].map(()=>({v:[],uv:[],c:[]})),tops:[],wires:[],instances:new Map()})
    }
    return tiles.get(key)
  }
  function put(geometry,x,y,z,w,h,l,yaw,tint){
    const {instances}=tileAt(x,z)
    if(!instances.has(geometry))instances.set(geometry,[])
    item.position.set(x,y,z);item.rotation.set(0,yaw,0);item.scale.set(w,h,l);item.updateMatrix()
    instances.get(geometry).push([item.matrix.clone(),tint])
  }
  const box=(...args)=>put(cube,...args)
  const paints=[0xffefca,0xd29a78,0xffefdf,0xd6c99e,0xc1d5ce,0xdab298,0xe6e1db]
  for(const [levels,poly] of data.blocks){
    const tile=tileAt(...poly[0]),floors=levels>0?Math.min(levels,12):2+Math.floor(rng()*4)
    const height=floors*3.35,paint=paints[Math.floor(rng()*paints.length)]
    const triangles=T.ShapeUtils.triangulateShape(poly.map(p=>new T.Vector2(...p)),[])
    for(const tri of triangles)for(const k of tri)tile.tops.push(poly[k][0],height,poly[k][1])
    const [tx,tz]=poly.reduce(([a,b],[x,z])=>[a+x/poly.length,b+z/poly.length],[0,0])
    put(tank,tx,height+.76,tz,.76,1.52,.76,0,0x333336)
    box(tx,height+1,tz+1.9,2.6,2.1,2.6,0,paint)
    for(let j=0;j<poly.length;j++){
      const [x,z]=poly[j],[u,v]=poly[(j+1)%poly.length]
      const length=Math.hypot(u-x,v-z)
      if(length<.05)continue
      const h=Math.atan2(x-u,v-z),mx=(x+u)/2,mz=(z+v)/2
      const bays=Math.max(1,Math.round(length/5.2))
      for(const type of [0,1]){
        if(type&&floors===1)continue
        const {v:pos,uv,c}=tile.walls[type],y=type?3.35:-.1,top=type?height:3.35
        const offset=Math.floor(rng()*8)/8
        color.set(type?paint:0xffffff)
        for(const k of [0,1,2,2,1,3]){
          pos.push(k&1?u:x,k>1?top:y,k&1?v:z)
          uv.push(offset+(k&1?bays/8:0),k>1?(type?floors-1:1):0)
          const shade=k>1?1:type?.77:.6
          c.push(color.r*shade,color.g*shade,color.b*shade)
        }
      }
      for(let f=1;f<=floors;f++)
        box(mx,f*3.35,mz,f===1?1.14:.51,.19,length+.2,-h,0xc5bba7)
      if(length>5)for(let k=0;k<bays;k++){
        const t=k/bays
        box(x+(u-x)*t,1.66,z+(v-z)*t,.43,3.38,.43,0,paint)
        const mid=(k+.5)/bays,ax=x+(u-x)*mid,az=z+(v-z)*mid
        if(detail()<.42&&net.nearest(ax,az)?.dist<6){
          const tint=[0xab3923,0x236754,0xc48938,0x214668][Math.floor(detail()*4)]
          const width=length/bays
          box(ax,2.57,az,2.65,.11,width,-h,tint)
          for(const side of [-1,1]){
            box(ax+side*1.29*Math.cos(h),2.42,az+side*1.29*Math.sin(h),.06,.27,width,-h,tint)
          }
        }
      }
    }
  }
  for(const line of data.edges)for(let i=1;i<line.length;i++){
    const [x,z]=line[i-1],[u,v]=line[i],len=Math.hypot(u-x,v-z)
    if(len<.05)continue
    const h=Math.atan2(u-x,v-z),dx=Math.sin(h),dz=Math.cos(h)
    const side=net.nearest((x+u)/2+dz,(z+v)/2-dx)?.dist>0?1:-1
    const ox=dz*side,oz=-dx*side
    box((x+u)/2+ox*.89,.046,(z+v)/2+oz*.89,1.75,.16,len,h,0xb0a495)
    const pieces=Math.ceil(len/1.36)
    for(let j=0;j<pieces;j++){
      const d=len*(j+.5)/pieces
      box(x+d*dx,.07,z+d*dz,.19,.21,len/pieces,h,j%2?0xe0c9a8:0x323434)
    }
    let pole
    for(let d=7;d<len-3;d+=21){
      const a=x+d*dx+ox*.37,b=z+d*dz+oz*.37
      if(rng()<.35){
        const size=6+rng()*4
        put(tank,a,2.6,b,.16,5.2,.16,h,0x534538)
        for(const angle of [h,h+Math.PI/2])put(foliage,a,2.35+size*.49,b,size*.76,size,1,angle,0xbac086)
      }else{
        put(tank,a,3.75,b,.09,7.5,.09,h,0x49494b)
        box(a-ox,7.43,b-oz,2.1,.09,.09,h,0x49494b)
        box(a-ox*1.96,7.38,b-oz*1.96,.89,.14,.34,h,0xdddac8)
        box(a,6.35,b,1.02,.08,.1,h,0x382e25)
        if(pole){
          const {wires}=tileAt(a,b)
          for(const off of [-.38,0,.38])for(let i=0;i<10;i++)for(const t of [i/10,(i+1)/10]){
            const span=(pole-d)*t
            wires.push(a+span*dx+off*ox,6.4-(.62+off*.42)*4*t*(1-t),b+span*dz+off*oz)
          }
        }
        pole=d
      }
    }
    // Street vendors occupy the outer edge of selected market sidewalks.
    if(len>24&&detail()<.44){
      const awning=detail()>.5?0xca4928:0x1e7265
      function stall(x,y,z,w,height,l,tint){
        box(u-dx*(8-z)+ox*x,y,v-dz*(8-z)+oz*x,w,height,l,h,tint)
      }
      stall(.43,.81,0,.78,.48,2.4,0x635240)
      stall(.47,2.39,0,1.27,.12,2.82,awning)
      for(const k of [-1,1]){
        stall(.19,1.4,k*1.08,.046,1.96,.046,0x494344)
        stall(.4,.37,k*.91,.57,.61,.12,0x282626)
      }
      for(let i=0;i<5;i++){
        stall(.43,1.08,i*.46-.92,.72,.14,.44,0xb58959)
        stall(.43,1.2,i*.46-.92,.59,.11,.37,[0xb83516,0xf7ad16,0x829532][i%3])
      }
    }
  }
  for(const s of net.segments)if(s.w>=4){
    for(let d=4;d<s.length-2;d+=9)box(s.x+s.dx*d,.008,s.z+s.dz*d,.145,.012,3.1,s.h,0xf1e6ce)
  }
  for(const tile of tiles.values()){
    function surface(v,mat,attr){
      if(!v.length)return
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(v,3))
      if(attr){
        g.setAttribute('uv',new T.Float32BufferAttribute(attr.uv,2))
        g.setAttribute('color',new T.Float32BufferAttribute(attr.c,3))
      }
      g.computeVertexNormals()
      tile.group.add(new T.Mesh(g,mat))
    }
    tile.walls.forEach((wall,i)=>surface(wall.v,facades[i],wall))
    surface(tile.tops,roof)
    if(tile.wires.length){
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(tile.wires,3))
      tile.group.add(new T.LineSegments(geo,wireMat))
    }
    for(const [g,list] of tile.instances){
      const mesh=new T.InstancedMesh(g,g===foliage?leafMat:concrete,list.length)
      list.forEach(([transform,tint],i)=>{
        mesh.setMatrixAt(i,matrix.copy(transform));mesh.setColorAt(i,color.set(tint))
      })
      tile.group.add(mesh)
    }
    delete tile.walls;delete tile.instances;delete tile.tops;delete tile.wires
  }
  // Bilingual cantilever direction boards on the main approach.
  for(const [x,z,h,text,sub] of [[-54,8,-1.77,'नई दिल्ली स्टेशन   ↑','New Delhi Station'],[142,35,1.37,'करोल बाग   ↑','Karol Bagh']]){
    const group=new T.Group()
    group.position.set(x,0,z);group.rotation.y=h;root.add(group)
    const map=canvasMap(1024,288,g=>{
      g.fillStyle='#105345';g.fillRect(0,0,1024,288)
      g.strokeStyle=g.fillStyle='#fffbe8';g.lineWidth=9;g.strokeRect(11,11,1002,266)
      g.textAlign='center';g.font='bold 91px Arial';g.fillText(text,512,134,944)
      g.font='bold 69px Arial';g.fillText(sub,512,226)
    })
    const board=new T.Mesh(new T.PlaneGeometry(6.2,1.75),new T.MeshStandardMaterial({map}))
    board.rotation.y=Math.PI;board.position.set(2.9,6.6,-.08);group.add(board)
    for(const [a,b,w,l] of [[6,3.75,.18,7.5],[3,6.6,6.2,.17]]){
      const o=new T.Mesh(cube,concrete);o.scale.set(w,l,.14);o.position.set(a,b,0);group.add(o)
    }
  }
  return {root,update(p){
    for(const t of tiles.values())t.group.visible=(t.x-p.x)**2+(t.z-p.z)**2<355**2
  }}
}
