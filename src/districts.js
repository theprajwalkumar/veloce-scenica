import * as T from '../vendor/three.module.js'
import {village} from './estate.js'
import { hashRoute, mulberry32, rightOf, ROUTE_KM } from './routes.js'

// Fictional districts. Building heights, roof construction, trim and storefronts
// belong to the route, not to the player's save or the order of streamed tiles.
const profiles = {
  delhi:['Paharganj'],
  italy: ['San Luca','piazza',5,'e7bd85 b56449 f0d6aa d7a47b','CAFFÈ ROMA|FARMACIA|PANETTERIA|TRATTORIA'],
  india: ['Nilgiri','veranda',5,'edba58 78b7aa efab94 f0e1c6','TEA HOUSE|நீலகிரி|BAKERY|SPICE MARKET'],
  swiss: ['Seeburg','chalet',4,'934d32 e1c7a5 774430 f5e6ce','BÄCKEREI|APOTHEKE|SEEHOF|RÖSTEREI'],
  fuji: ['Asahimachi','metro',10,'d0cdc1 8998a7 b4b3b2 866457','東京堂|珈琲店|ラーメン|青空ホテル'],
  ranwu: ['Ranwu','terrace',3,'e9d9c2 c38560 f2eade 9f4e36','然乌湖|旅馆|茶馆|湖畔餐厅'],
  route66: ['Copper Mesa','motel',3,'c3936c b36a4c dac8a5 76998e','MOTEL 66|DINER|GAS & OIL|ARIZONA INN'],
  highlands: ['Locharden','gable',4,'817a70 b8ad96 998477 d5cab2','THE STAG|BAKEHOUSE|LOCH INN|GROCER'],
  norway: ['Fjordvik','gable',4,'9d3c30 d4a25d e8e2d5 506c7c','BRYGGE|KAFÉ|FISK|FJORDHOTELL'],
  atacama: ['Sol de Sal','terrace',3,'df905e e4c09b b47254 ebd6aa','ALMACÉN|CAFÉ SOL|HOSTAL|MERCADO'],
  iceland: ['Hafn','gable',3,'547386 b54938 e1dfce 53615e','KAFFI|BAKARÍ|HÖFN|VERSLUN'],
  madeira: ['Porto Claro','piazza',5,'fff1d3 e4ad63 97b2bf f4efdf','PADARIA|MERCADO|CAFÉ DO MAR|HOTEL'],
  greatocean: ['Cape Bay','veranda',4,'d9d3bc 7faaaa d7ad84 f0ece6','SURF CO.|FISH BAR|BAY HOTEL|BEACH CAFÉ'],
  hokkaido: ['Kita','gable',5,'a07a61 dad0be 7f999e 896454','北の宿|食堂|喫茶店|駅前市場'],
  blyde: ['Kloof','veranda',4,'c07950 bca479 dfccac ad866f','CURIO SHOP|KOFFIE|MARKET|LODGE'],
  ladakh: ['Zanskar','terrace',4,'faf1d9 c58f59 d9bc86 b97553','HIMALAYA|BAZAAR|CHAI|MOUNTAIN INN'],
  srilanka: ['Palm Bay','veranda',4,'dab584 f0cc91 92bfb3 de876a','CEYLON TEA|කඩේ|OCEAN INN|BAKERS'],
  yosemite: ['Cedar Grove','chalet',3,'945538 b09472 6a4b3c c2aa84','PINES LODGE|TRAIL SUPPLY|RANGER POST|COFFEE'],
  midnight: ['Neon Bay','metro',14,'547387 9ca6b5 48556e 555e63','PACIFIC|LUX|NIGHT MARKET|CLUB 24'],
  sakura: ['Hanami','metro',6,'ded0bf b98574 888d99 d1c9bc','花見|さくら|茶屋|和菓子']
}

export const districtName = route => profiles[route.id][0]

function shopTexture(text, accent) {
  const c=document.createElement('canvas')
  c.width=512;c.height=96
  const g=c.getContext('2d')
  g.fillStyle=accent;g.fillRect(0,0,512,96)
  g.strokeStyle='#ffe9bc';g.lineWidth=2;g.strokeRect(6,6,500,84)
  g.fillStyle='#fff1cf';g.font='bold 52px sans-serif';g.textAlign='center'
  g.fillText(text,256,67,466)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  return map
}

// Bake fine-scale joinery, shade under the eaves and interior depth into
// shared textures. Silhouettes, recessed bays, balconies and posts stay 3D.
function elevation(kind,style) {
  const c=document.createElement('canvas')
  c.width=c.height=512
  const g=c.getContext('2d'),rand=mulberry32(145)
  const rect=(color,...bounds)=>{g.fillStyle=color;g.fillRect(...bounds)}
  if(kind==='glass'){
    const sky=g.createLinearGradient(0,0,0,512)
    sky.addColorStop(0,'#83939c');sky.addColorStop(.48,'#faf3e4');sky.addColorStop(1,'#605e5a')
    rect(sky,0,0,512,512)
    for(let i=0;i<36;i++)rect('#141b2120',rand()*512,0,rand()*22,512)
    for(let i=0;i<6;i++){
      rect('#201b1e66',0,260+i*38,512,7)
      for(let j=0;j<28;j++)rect(rand()>.5?'#fff4c430':'#23252a55',j*19,233+i*38,15,26)
    }
    rect('#1212119f',0,103,512,12)
    rect('#fff2c6cc',36,50,152,6);rect('#fff2c6cc',310,50,152,6)
  }else{
    rect('#edece7',0,0,512,512)
    const courses=style==='gable'||style==='chalet'?54:26
    for(let i=0;i<courses;i++){
      const y=i*512/courses
      rect('#1c1c1918',0,y,512,1.2)
      if(courses===26)for(let j=0;j<13;j++)rect('#1e171614',j*42+(i%2)*21,y,1,20)
    }
    const shade=g.createLinearGradient(0,0,0,512)
    shade.addColorStop(0,'#100d0b88');shade.addColorStop(.055,'#1e171400')
    shade.addColorStop(.86,'#17131400');shade.addColorStop(1,'#211f1c77')
    rect(shade,0,0,512,512)
    if(kind==='side')for(let j=0;j<4;j++)for(let i=0;i<4;i++){
      const x=26+121*i,y=26+123*j
      rect('#332b2866',x+5,y+8,84,85)
      rect('#f7efdc',x,y,84,85)
      rect(rand()>.8?'#ffc379':'#23303d',x+4,y+4,76,77)
      rect('#65707c',x+5,y+30,74,48)
      rect('#241c1b',x+40,y,4,85)
      rect('#342922',x,y+29,83,4)
      rect('#f4eee2',x-4,y+83,92,6)
    }
  }
  const pixels=g.getImageData(0,0,512,512)
  for(let i=0;i<pixels.data.length;i+=4){
    const grain=(rand()-.5)*20
    for(let j=0;j<3;j++)pixels.data[i+j]+=grain
  }
  g.putImageData(pixels,0,0)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return map
}

export function createDistricts(route,sample,lite,estate,texture) {
  const [,style,maxFloors,colors,names]=profiles[route.id]
  const palette=colors.split(' ').map(s=>'#'+s)
  const metro=style==='metro', timber=['chalet','gable'].includes(style)
  const canopy=['veranda','motel','piazza'].includes(style)
  const root=new T.Group()
  root.name=districtName(route)
  const cube=new T.BoxGeometry()
  const roof=new T.ConeGeometry(1,1,4).rotateY(Math.PI/4)
  const batches=[]
  function batch(size,mat,geo=cube) {
    const mesh=new T.InstancedMesh(geo,mat,size)
    mesh.count=0
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    batches.push(mesh)
    root.add(mesh)
    return mesh
  }
  const stone=new T.MeshStandardMaterial({roughness:.84})
  const plaster=estate?texture('painted_plaster_wall_diff_1k.jpg'):elevation('wall',style)
  const shell=batch(600,new T.MeshStandardMaterial({map:plaster,bumpMap:plaster,bumpScale:.021,roughness:.85}))
  const flank=batch(300,new T.MeshStandardMaterial({map:elevation('side',style),roughness:.76,side:T.DoubleSide}),new T.PlaneGeometry().rotateY(Math.PI/2))
  const detail=batch(6500,stone)
  const caps=batch(180,stone,roof)
  const windows=batch(4100,new T.MeshStandardMaterial({map:elevation('glass',style),metalness:.31,roughness:.22}))
  const warm=batch(1500,new T.MeshStandardMaterial({emissive:'#ffad56',emissiveIntensity:route.time==='n'?1.2:.28}))
  const signs=names.split('|').map((text,i)=>{
    const map=shopTexture(text,['#183a3c','#922b21','#29324d','#73492c'][i])
    return batch(100,new T.MeshStandardMaterial({map,emissiveMap:map,emissive:'#fff2de',emissiveIntensity:metro?1.1:.46}),new T.PlaneGeometry())
  })
  const color=new T.Color(),local=new T.Object3D(),base=new T.Object3D()
  const matrix=new T.Matrix4()
  function put(mesh,x,y,z,w,h,d,tint) {
    local.position.set(x,y,z)
    local.scale.set(w,h,d)
    local.updateMatrix()
    const index=mesh.count++
    mesh.setMatrixAt(index,matrix.multiplyMatrices(base.matrix,local.matrix))
    if(tint) mesh.setColorAt(index,color.set(tint))
  }
  function building(s,side,row,near) {
    const random=mulberry32(hashRoute(route.id)^Math.imul(s+side*73+row*107,2654435761))
    const p=sample(s),r=rightOf(p.h)
    const depth=row?13:8+random()*4
    const setback=row?26+random()*7:8.2+random()*(style==='motel'?5:1.5)
    const off=side*(setback+depth/2)
    base.position.set(p.x+r.x*off,p.y,p.z+r.z*off)
    if(estate)base.position.copy(estate.ground(s,off))
    base.rotation.y=p.h-side*Math.PI/2
    base.updateMatrix()
    const width=(row?21:11.6)-random()*(timber?2.4:1)
    const floors=estate?1+Math.floor(random()*2):2+Math.floor(random()*(maxFloors-1))+(row?2:0)
    const height=floors*3.28,z=depth/2
    const wall=palette[Math.floor(random()*palette.length)]
    const trim=timber?'#422e27':metro?'#424d57':'#e9deca'
    const roofColor=style==='piazza'?'#914834':style==='veranda'?'#6f4034':'#3f484b'
    put(shell,0,height/2-.8,0,width,height+1.6,depth,wall)
    if(!row)for(const end of [-1,1])put(flank,end*(width/2+.015),height/2,0,1,height,depth,wall)
    put(shell,0,height,0,width+.46,.36,depth+.55,trim)
    if(timber||style==='piazza'||style==='veranda'){
      const rise=timber?3.8:1.95
      put(caps,0,height+rise/2,0,width*.79,rise,depth*.79,roofColor)
      put(shell,width*.31,height+1.1,-1,.83,3,.9,trim)
    }else{
      put(shell,-width*.21,height+.88,-1,width*.34,1.7,depth*.34,trim)
      put(detail,width*.38,height+1,1,.09,2.6,.09,'#25272c')
    }
    const shop=Math.floor(random()*4)
    if(estate&&near){
      put(detail,0,-.18,z+.88,width+.17,.62,2.1,'#797364')
      put(detail,0,.02,z+1.96,width+.15,.13,.3,'#b2a188')
      for(let j=0;j<26;j++){
        put(detail,width*((j+.5)/26-.5),3.12,z+.87,.061,.063,1.78,'#ad6042')
      }
      put(detail,0,3.05,z+1.78,width,.12,.12,'#563a31')
      for(const side of [-1,1]){
        put(detail,side*(width*.5-.22),1.56,z+1.55,.19,3.12,.19,'#614630')
        put(detail,side*(width*.5-.22),.3,z+1.55,.31,.54,.31,'#8f8579')
      }
    }
    for(let floor=0;floor<floors;floor++){
      const y=floor*3.28
      const panes=near?(metro?5:4):1
      const pitch=(width-1.1)/panes
      const balcony=near && floor>0 && (style==='veranda'||style==='chalet'||(floor+shop)%3===0)
      put(detail,0,y+3.15,z,width+.14,.18,balcony?1.85:.32,trim)
      if(balcony){
        put(detail,0,y+.22,z+.35,width,.19,1.07,trim)
        put(detail,0,y+.8,z+.85,width,estate?.08:timber?.85:.48,.09,timber?'#603d29':'#414c51')
        if(estate)for(let i=0;i<42;i++)put(detail,width*(i/41-.5),y+.51,z+.85,.043,.63,.048,'#3e322c')
      }
      for(let j=0;j<panes;j++){
        const x=pitch*(j+.5-panes/2)
        const glassWidth=pitch*((floor===0||metro||!near) ? .94 : .63)
        const lit=random()<(route.time==='n'?.56:.16)
        const glass=lit?warm:windows
        const shade=lit?'#bb8c60':random()<.5?'#53677a':'#8296ac'
        put(glass,x,y+1.55,z+.04,glassWidth,floor===0?2.65:1.85,.09,shade)
        if(!near) continue
        put(detail,x,y+1.55,z+.12,.07,2.06,.09,trim)
        put(detail,x,y+.56,z+.13,glassWidth+.27,.13,.33,trim)
        if(floor===0){
          put(detail,x+pitch*.47,1.58,z+.15,.25,3.2,.41,trim)
          if(canopy) put(detail,x+pitch*.47,1.5,z+1.5,.13,3,.13,trim)
        }
      }
    }
    if(!near)return
    if(s%24===0){
      const x=side*3.1,kerb=setback-6.05
      put(detail,x,2.9,z+kerb,.105,5.8,.105,'#2a3336')
      put(detail,x,.53,z+kerb,.24,1.06,.24,'#353739')
      put(detail,x,5.82,z+kerb+.85,.1,.1,1.8,'#232832')
      put(detail,x,5.77,z+kerb+1.74,.48,.18,.91,'#3a4143')
      put(warm,x,5.64,z+kerb+1.74,.4,.1,.84,'#ffdf9c')
    }
    put(detail,0,3,z+.45,width,.15,canopy?2.55:1.35,roofColor)
    put(signs[shop],0,2.83,z+(canopy?1.74:1.14),width*.55,.99,1)
    if(metro){
      put(detail,side*width*.4,6.5,z+.64,.84,5.8,.75,shop%2?'#9b302d':'#1d395e')
      put(warm,side*width*.4,6.5,z+1.04,.35,5.36,.07,'#fcb643')
    }
    if(style==='terrace') for(let k=-2;k<=2;k++)put(detail,k*2,height+.43,z,.34,1,.33,'#77352a')
  }
  let last=-1
  function update(distance){
    const tile=Math.floor(distance/36)
    if(tile===last)return
    last=tile
    for(const mesh of batches)mesh.count=0
    const start=tile*36
    for(let s=Math.max(0,start-72);s<=Math.min(ROUTE_KM*1000,start+(lite?288:480));s+=12){
      // City centres alternate with scenic stretches and low-density outskirts.
      const block=s%1440
      if(block>840 && block<1280)continue
      for(const side of [-1,1]){
        if(estate){
          if(village(s,side))building(s,side,0,Math.abs(s-start)<180)
          continue
        }
        if(s%24===0 && block<630)building(s,side,1,false)
        if(route.id==='italy' && s<162)continue
        if((s/12+side*2)%9===0 || (block>630 && s%36!==0))continue
        building(s,side,0,Math.abs(s-start)<(lite?84:144))
      }
    }
    for(const mesh of batches){
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
      mesh.computeBoundingSphere()
    }
  }
  update(0)
  return {root,update}
}
