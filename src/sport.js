import * as T from '../vendor/three.module.js'
import { mulberry32 } from './routes.js'

export function lettering(text, plate=false) {
  const c=document.createElement('canvas')
  c.width=512;c.height=128
  const g=c.getContext('2d')
  g.fillStyle=plate?'#f4f3df':'#11131a'
  g.fillRect(0,0,512,128)
  g.textAlign='center'
  if(plate){
    g.fillStyle='#14479c'
    g.fillRect(0,0,56,128);g.fillRect(476,0,36,128)
    g.fillStyle='white';g.font='bold 50px Arial';g.fillText('I',28,98)
  }
  g.fillStyle=plate?'#151821':'#f4f5ec'
  g.font='bold 94px Arial'
  g.fillText(text,plate?266:256,98,plate?400:482)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  return map
}

function droplets(){
  const rng=mulberry32(711)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const g=canvas.getContext('2d')
  g.fillStyle='#303030';g.fillRect(0,0,512,512)
  for(let i=0;i<1900;i++){
    const x=rng()*512,y=rng()*512
    g.fillStyle=i<1800?'#bcbcbc':'#414141'
    g.beginPath();g.arc(x,y,i<1800?.35+rng()*1.3:3+rng()*6,0,Math.PI*2);g.fill()
  }
  return new T.CanvasTexture(canvas)
}

function ventTexture(){
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=64
  const g=canvas.getContext('2d')
  g.fillStyle='#111419';g.fillRect(0,0,512,64)
  g.strokeStyle='#59616a';g.lineWidth=1.1
  for(let j=0;j<=8;j++)for(let i=0;i<=51;i++){
    g.beginPath()
    for(let k=0;k<6;k++){
      const a=(k+.5)*Math.PI/3
      g.lineTo(i*10+(j%2)*5+5.3*Math.cos(a),j*8+5.3*Math.sin(a))
    }
    g.closePath();g.stroke()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}

function contact(){
  const c=document.createElement('canvas')
  c.width=128;c.height=256
  const g=c.getContext('2d')
  g.filter='blur(7px)'
  g.fillStyle='black'
  g.fillRect(22,29,84,198)
  g.filter='blur(2px)'
  for(const x of [18,110])for(const y of [58,198]){
    g.beginPath();g.ellipse(x,y,10,14,0,0,Math.PI*2);g.fill()
  }
  return new T.CanvasTexture(c)
}

// Local glossy reflections complement the diffuse HDR environment. Capture
// one cube face per moving frame; a stopped car doesn't need six extra views.
export function bodyReflections(renderer,scene,car){
  const target=new T.WebGLCubeRenderTarget(160,{type:T.HalfFloatType})
  const probe=new T.CubeCamera(.17,1800,target)
  probe.coordinateSystem=renderer.coordinateSystem
  probe.updateCoordinateSystem()
  const {paint,glass}=car.userData
  const intensity={value:0}
  const anchor=new T.Vector3()
  const initial=T.Material.prototype.onBeforeCompile
  let face=0
  function bind(){
    for(const material of [paint,glass]){
      const previous=material.defines.USE_CSM ? material.onBeforeCompile : initial
      material.onBeforeCompile=(shader,gl)=>{
        previous.call(material,shader,gl)
        shader.uniforms.streetCube={value:target.texture}
        shader.uniforms.reflectionStrength=intensity
        shader.fragmentShader=`uniform samplerCube streetCube;
          uniform float reflectionStrength;
        `+shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 eye=normalize(vViewPosition);
          vec3 bounce=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
          float fresnel=pow(1.-max(dot(normal,eye),0.),3.);
          vec3 cityLight=textureCube(streetCube,bounce).rgb;
          outgoingLight=mix(outgoingLight,cityLight,reflectionStrength*(.042+.31*fresnel));
          #include <opaque_fragment>`)
      }
    }
  }
  function update(enabled){
    intensity.value=enabled?1:0
    if(!enabled || (face>=18 && face%6===0 && anchor.distanceToSquared(car.position)<.64))return
    const previous=renderer.getRenderTarget()
    const visible=car.visible
    car.visible=false
    try{
      if(face%6===0){
        anchor.copy(car.position)
        probe.position.copy(car.position)
        probe.position.y+=1.15
        probe.updateMatrixWorld()
      }
      const end=face===0?6:face+1
      while(face<end){
        renderer.setRenderTarget(target,face%6)
        renderer.render(scene,probe.children[face%6])
        face++
      }
    }finally{
      renderer.setRenderTarget(previous)
      car.visible=visible
    }
  }
  return {bind,update,dispose:()=>target.dispose()}
}

// Longitudinal stations: distance, half beam, sill, shoulder, crown.
// Interpolate each contour independently to keep the haunches and roof smooth.
export function loft(stations, steps, sides = 48, arches=false) {
  const vertices = [], indices = []
  const uv = []
  const curves = Array.from({ length: sides }, (_, i) => {
    const a = 2 * Math.PI * i / sides
    const signed = (x, k) => Math.sign(x) * Math.abs(x) ** k
    const u = signed(Math.cos(a), .58), v = signed(Math.sin(a), .6)
    return new T.CatmullRomCurve3(stations.map(([z, w, bottom, belt, top]) =>
      new T.Vector3(w * u * (1 - .09 * Math.abs(v)), belt + v * (v > 0 ? top - belt : belt - bottom), z)
    ), false, 'catmullrom', .38)
  })
  for (let j = 0; j <= steps; j++) {
    for (let i = 0; i < sides; i++) {
      const p=curves[i].getPoint(j / steps)
      if(arches){
        const dz=Math.min(Math.abs(p.z+1.4),Math.abs(p.z-1.39))
        const relief=Math.sqrt(Math.max(0,.418**2-dz**2))
        const inset=T.MathUtils.smoothstep(relief,0,.08)*(1-T.MathUtils.smoothstep(p.y,.34+relief,.4+relief))
        p.x*=1-.31*inset
      }
      vertices.push(...p.toArray())
      uv.push(i/sides,j/steps)
      const a = j * sides + i, b = j * sides + (i + 1) % sides
      if (j < steps) indices.push(a, b, a + sides, b, b + sides, a + sides)
      if (i && i < sides - 1 && j === 0) indices.push(0, b, a)
      if (i && i < sides - 1 && j === steps) indices.push(j * sides, a, b)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

export function sportCar(color, plateTexture,model='stock') {
  const car = new T.Group()
  const paint = new T.MeshPhysicalMaterial({ color, roughness:.31, metalness:.72, clearcoat:.87, clearcoatRoughness:.105,
    iridescence:.055,iridescenceIOR:1.33,iridescenceThicknessRange:[220,360] })
  const drops= droplets()
  const glass = new T.MeshPhysicalMaterial({ color:0x0a1820, roughness:.33, metalness:.09, clearcoat:1,
    transparent:true,opacity:.82,bumpMap:drops,bumpScale:.003,roughnessMap:drops })
  const alloy = new T.MeshStandardMaterial({ color:0xbecad0, metalness:.85, roughness:.26 })
  const grille = new T.MeshStandardMaterial({map:ventTexture(),roughness:.62,metalness:.29})
  const black = new T.MeshStandardMaterial({ color:0x11151c, roughness:.42 })
  const rubber = new T.MeshStandardMaterial({ color:0x121315, roughness:.9 })
  const tail = new T.MeshStandardMaterial({ color:0xf41520, emissive:0xff0511 })
  const lamps = new T.MeshBasicMaterial({ color:new T.Color(2,2.3,2.5) })
  function part(geometry, material, x=0, y=0, z=0, parent=car) {
    const mesh = new T.Mesh(geometry, material)
    mesh.position.set(x,y,z)
    parent.add(mesh)
    return mesh
  }
  const cube = new T.BoxGeometry()
  function block(mat,x,y,z,w,h,l,parent) {
    const m = part(cube,mat,x,y,z,parent)
    m.scale.set(w,h,l)
    return m
  }
  function strip(material, radius, points) {
    const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)))
    return part(new T.TubeGeometry(curve,32,radius,8),material)
  }
  part(loft([
    [-2.24,.83,.28,.56,.79],[-2.18,.96,.21,.62,.86],[-1.92,1.04,.18,.65,.91],
    [-1.4,1.07,.17,.66,.99],[-.75,1.01,.16,.63,.91],[0,.94,.16,.59,.82],
    [.87,.99,.16,.56,.8],[1.39,1.04,.16,.59,.86],[1.94,.97,.17,.46,.66],
    [2.23,.79,.19,.34,.47],[2.29,.63,.21,.3,.4]
  ],240,96,true),paint)
  part(loft([
    [-1.77,.57,.8,.87,.9],[-1.32,.7,.8,.93,1.09],[-.72,.77,.76,.98,1.31],
    [-.25,.78,.74,.98,1.36],[.24,.76,.73,.94,1.31],[1.05,.72,.7,.79,.86],[1.21,.63,.7,.75,.78]
  ],54),glass)
  const roof=part(loft([[-.86,.58,1.21,1.25,1.29],[-.42,.66,1.26,1.33,1.37],
    [.1,.64,1.24,1.31,1.35],[.27,.57,1.23,1.27,1.3]],18),paint)
  part(loft([[-2.31,.84,.18,.31,.43],[-2.21,.95,.13,.32,.48],[-1.83,.94,.14,.28,.41]],12),black)
  part(loft([[-2.28,.83,.55,.66,.75],[-2.22,.92,.52,.65,.78],[-2.09,.97,.56,.66,.75]],12),black)
  part(loft([[1.81,.96,.123,.15,.17],[2.19,.89,.117,.147,.195],[2.34,.61,.121,.159,.182]],18),black)
  const intake=part(new T.PlaneGeometry(.92,.192),grille,0,.278,2.304)
  intake.rotation.x=.09
  strip(black,.022,[[-.53,.202,2.31],[-.45,.38,2.31],[0,.393,2.328],[.45,.38,2.31],[.53,.202,2.31]])
  for(let i=-3;i<=3;i++)block(black,i*.12,.278,2.318,.015,.18,.029)
  strip(tail,.019,[[-.86,.71,-2.252],[-.54,.65,-2.294],[0,.65,-2.3],[.54,.65,-2.294],[.86,.71,-2.252]])
  const wheels = [], indicators=[]
  const cockpit=new T.Group()
  car.add(cockpit)
  const fascia=part(new T.SphereGeometry(1,36,16),black,0,.72,.527,cockpit)
  fascia.scale.set(.99,.26,.31)
  block(black,0,.645,.15,1.89,.36,.29,cockpit)
  block(alloy,0,.84,.227,1.72,.009,.023,cockpit)
  for(const x of [-.51,.016,.674]){
    block(black,x,.94,.351,.165,.075,.06,cockpit)
    for(let i=-2;i<=2;i++)block(alloy,x,.94+i*.014,.318,.14,.003,.014,cockpit)
  }
  const steering=new T.Group()
  steering.position.set(.335,1.005,.29)
  car.add(steering)
  part(new T.TorusGeometry(.155,.018,10,48),black,0,0,0,steering)
  block(black,0,0,0,.118,.09,.06,steering)
  block(alloy,0,0,0,.286,.024,.018,steering)
  block(alloy,0,-.083,0,.028,.13,.018,steering)
  const badge=part(new T.CircleGeometry(.034,24),alloy,0,0,-.036,steering)
  badge.rotation.y=Math.PI
  block(black,.009,0,-.039,.006,.042,.006,steering).rotation.z=-.44
  block(black,-.009,0,-.039,.006,.042,.006,steering).rotation.z=.44
  const dash=part(new T.SphereGeometry(1,40,16),black,0,.855,.67)
  dash.scale.set(.78,.135,.35)
  const dials=[]
  for(const x of [.24,.43]){
    const dial=part(new T.CircleGeometry(.088,40),black,x,.987,.486)
    dial.rotation.y=Math.PI
    part(new T.TorusGeometry(.088,.005,6,36),alloy,x,.987,.484)
    for(let i=0;i<12;i++){
      const a=i*.42-.72
      block(lamps,x+.071*Math.cos(a),.987+.071*Math.sin(a),.481,.012,.003,.002).rotation.z=a
    }
    const needle=new T.Group()
    needle.position.set(x,.987,.477)
    car.add(needle)
    block(tail,.036,0,0,.072,.004,.003,needle)
    dials.push(needle)
  }
  for (const side of [-1,1]) {
    block(black,side*.33,1.04,-.55,.42,.36,.16).rotation.x=-.15
    block(black,side*.33,1.22,-.56,.24,.14,.13)
    const line = (mat,r,points) => strip(mat,r,points.map(([x,y,z])=>[side*x,y,z]))
    const duct=part(new T.PlaneGeometry(.314,.204),grille,side*.697,.305,2.262)
    duct.rotation.y=side*.46
    line(black,.025,[[.527,.192,2.335],[.54,.408,2.327],[.81,.448,2.19],[.882,.192,2.123]])
    line(black,.007,[[.46,.44,2.27],[.525,.628,1.98],[.59,.798,1.38],[.64,.8,1.07]])
    const indicator=new T.MeshBasicMaterial({color:new T.Color(4,.8,.01)})
    const signal=line(indicator,.016,[[.63,.588,-2.292],[.815,.619,-2.27],[.896,.64,-2.238]])
    signal.visible=false
    indicators.push(signal)
    line(black,.008,[[.82,.81,-.82],[.98,.65,-.85],[.974,.28,-.81],[.94,.246,.78],[.99,.61,.88],[.86,.78,.88]])
    // Buttresses, a recessed rear cooling slot and the surrounding shoulder.
    line(paint,.061,[[.83,.76,-2.13],[.85,.88,-1.84],[.81,.94,-1.45],[.73,1.04,-1.22],[.65,1.23,-.78]])
    line(black,.008,[[.21,.82,-2.206],[.52,.82,-2.2],[.75,.84,-2.12],[.8,.92,-1.88]])
    line(black,.013,[[.67,1.18,-.93],[.76,1.01,-1.21],[.8,.93,-1.6]])
    line(black,.018,[[.3,.3,-2.313],[.59,.24,-2.312],[.88,.28,-2.25],[1,.38,-2.06]])
    const vent=part(new T.PlaneGeometry(.51,.112),grille,side*.585,.458,-2.286)
    vent.rotation.y=Math.PI+side*.058
    block(black,side*.56,.4,-2.288,.57,.018,.041)
    block(black,side*.87,.47,-2.24,.047,.158,.044).rotation.z=side*.29
    block(black,side*.974,1.164,-2.05,.024,.105,.32).rotation.x=.16
    block(paint,side*.99,1.16,-2.05,.012,.04,.31).rotation.x=.16
    block(alloy,side*.531,1.058,-2.036,.055,.018,.09)
    line(paint,.048,[[.84,.79,-1.73],[.74,1.09,-1.2],[.61,1.27,-.76],[.61,1.31,-.25],[.61,1.26,.25],[.76,.77,1.13]])
    line(tail,.024,[[.53,.72,-2.287],[.78,.74,-2.28],[.91,.72,-2.209],[.99,.68,-2.045]])
    line(lamps,.025,[[.6,.49,2.21],[.82,.57,2.04],[.94,.64,1.82]])
    line(black,.038,[[.73,.88,.55],[.94,.95,.51],[1.03,.98,.5]])
    part(new T.SphereGeometry(1,24,12),paint,side*1.065,1,.5).scale.set(.14,.066,.097)
    block(black,side*.98,.19,0,.13,.1,2.13)
    block(black,side*.53,1,-1.98,.048,.35,.14).rotation.x = -.29
    for (const x of [.54,.713]) {
      const tip=part(new T.CylinderGeometry(.077,.073,.15,32,1,true),alloy,side*x,.308,-2.314)
      tip.rotation.x=-Math.PI/2
      tip.scale.z=.78
      const throat=part(new T.CircleGeometry(.071,32),rubber,side*x,.308,-2.385)
      throat.rotation.y=Math.PI;throat.scale.y=.78
      const lip=part(new T.TorusGeometry(.075,.005,6,36),alloy,side*x,.308,-2.389)
      lip.scale.y=.78
    }
    for (const z of [-1.4,1.39]) {
      line(paint,.02,Array.from({length:21},(_,i)=>{
        const a=i*Math.PI/20
        return [z<0?1.05:1.022,.37+.421*Math.sin(a),z+.421*Math.cos(a)]
      }))
      const wheel = new T.Group()
      wheel.position.set(side*.92,.37,z)
      car.add(wheel)
      wheels.push(wheel)
      part(new T.CylinderGeometry(.37,.37,.32,48),rubber,0,0,0,wheel).rotation.z = Math.PI/2
      part(new T.TorusGeometry(.265,.016,8,48),alloy,side*.165,0,0,wheel).rotation.y = Math.PI/2
      for(let i=0;i<5;i++) block(alloy,side*.17,0,0,.02,.51,.024,wheel).rotation.x = i*Math.PI/5
    }
  }
  strip(black,.03,[[-1.01,1.18,-2.09],[-.73,1.139,-2.06],[0,1.12,-2.04],[.73,1.139,-2.06],[1.01,1.18,-2.09]])
  part(loft([[-2.17,.96,1.134,1.141,1.15],[-2.09,.984,1.112,1.134,1.148],
    [-1.944,.956,1.101,1.119,1.134],[-1.91,.919,1.112,1.119,1.125]],18),black)
  block(paint,0,1.15,-2.145,1.94,.014,.039)
  block(tail,0,1.155,-2.173,.34,.012,.016)
  for(let i=-2;i<=2;i++) block(black,i*.202,.19,-2.24,.023,.16,.31).rotation.x=.24
  for(let i=0;i<6;i++) block(black,0,.935+i*.036,-1.69+i*.095,1.05,.019,.055)
  const plate = part(new T.PlaneGeometry(.56,.134),new T.MeshBasicMaterial({map:plateTexture}),0,.425,-2.315)
  plate.rotation.y = Math.PI
  const badgeName={pulse:'STRALE 82',storm:'FALCO R',aurora:'VELOCE GT'}[model]||'CORSA 6S'
  for(const [text,y,w,h] of [['V E R O N A',.663,.44,.065],[badgeName,.55,.27,.049]]){
    part(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:lettering(text)}),0,y,-2.326).rotation.y=Math.PI
  }
  const shadow = part(new T.PlaneGeometry(2.72,5.44),new T.MeshBasicMaterial({
    color:0,map:contact(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
  }),0,.024)
  shadow.rotation.x = -Math.PI/2
  if(['apex','pulse','storm','aurora'].includes(model)){
    const gt=model==='aurora',rally=model==='storm'
    const width=gt?1.1:rally?1.035:1.064
    car.scale.set(width,gt?.935:rally?1.08:.98,model==='pulse'?.96:1.03)
    for(const side of [-1,1]){
      const scoop=part(loft([[-1.07,.028,.28,.55,.76],[-.83,.087,.215,.48,.71],
        [-.61,.066,.21,.37,.55],[.46,.012,.208,.257,.29]],28),black,side*.98)
      scoop.rotation.z=side*.097
      strip(paint,.038,[[side*1.053,.28,-.91],[side*1.025,.195,-.28],[side*1.035,.191,.81]])
      if(gt||rally){
        strip(black,.022,[[side*.98,.82,-2.18],[side*.97,1.17,-2.16],[side*.855,1.3,-2.18]])
        for(let j=0;j<3;j++)block(black,side*.91,.221+j*.049,1.97,.175,.018,.376).rotation.y=-side*.38
      }
    }
    if(gt||rally)part(loft([[-2.37,1.14,1.31,1.329,1.35],[-2.19,1.16,1.26,1.3,1.314],
      [-2.01,1.09,1.265,1.28,1.29]],16),black)
    if(rally)for(let i=-1;i<=1;i++)block(black,i*.21,.829,1.44,.174,.028,.18)
  }
  car.userData = {paint,glass,tail,wheels,shadow,indicators,steering,dials,roof,cockpit}
  return car
}

export function streetCar(suv,color,registration='RO825LP'){
  const group=new T.Group()
  const paint=new T.MeshPhysicalMaterial({color:color || (suv?'#a7b1bb':'#2256a4'),metalness:.66,roughness:.25,clearcoat:1})
  const wheels=[]
  const tail=new T.MeshBasicMaterial({color:new T.Color(1.3,.012,.008)})
  group.userData={wheels,tail}
  const rim=new T.MeshStandardMaterial({color:0xb9bcbf,metalness:.79,roughness:.25})
  const dark=new T.MeshStandardMaterial({color:'#121b23',roughness:.22})
  const add=(geo,mat,x,y,z)=>{
    const m=new T.Mesh(geo,mat)
    m.position.set(x,y,z);group.add(m);return m
  }
  const h=suv?1.78:1.42
  add(loft([[-2.28,.87,.24,.64,.98],[-2.08,1,.18,.74,1.06],[-1.38,.995,.18,.68,1.02],
    [0,.96,.17,.65,.96],[1.38,.99,.17,.64,.98],[1.8,.99,.19,.63,.95],[2.24,.87,.25,.57,.84]],56,28,true),paint,0,0,0)
  add(loft([[-2,.84,.83,.94,1.02],[-1.63,.87,.87,1.28,h],[.16,.85,.82,1.26,h],[.46,.84,.82,1.26,h],[1.38,.82,.78,.9,.98]],24),dark,0,0,0)
  add(loft([[-1.66,.64,h-.045,h-.02,h],[-1,.78,h-.035,h,h+.045],[.15,.771,h-.038,h,h+.045],[.47,.68,h-.06,h-.025,h]],12),paint,0,0,0)
  for(const s of [-1,1]){
    for(const z of [-1.38,1.38]) {
      add(new T.CylinderGeometry(.38,.38,.27,24),dark,s*.91,.38,z).rotation.z=Math.PI/2
      const hub=add(new T.CylinderGeometry(.24,.24,.025,12),rim,s*1.05,.38,z)
      hub.rotation.z=Math.PI/2
      wheels.push(hub)
      for(let i=0;i<3;i++){
        const spoke=new T.Mesh(new T.BoxGeometry(.43,.03,.046),dark)
        spoke.rotation.y=i*Math.PI/3
        hub.add(spoke)
      }
    }
    add(new T.BoxGeometry(.09,h-.91,.12),paint,s*.85,(h+.91)/2,-.39)
    add(new T.SphereGeometry(1,12,8),paint,s*.98,1.17,.94).scale.set(.14,.063,.09)
    add(new T.BoxGeometry(.086,.11,2.11),dark,s*.974,.285,0)
    const pillar=add(new T.BoxGeometry(.065,Math.hypot(.93,h-.94),.08),paint,s*.755,(h+.94)/2,.92)
    pillar.rotation.x=-Math.atan2(.93,h-.94)
    add(new T.BoxGeometry(.44,.107,.06),new T.MeshBasicMaterial({color:new T.Color(2.2,2.2,2)}),s*.62,.73,2.24)
    add(new T.BoxGeometry(.44,.1,.06),tail,s*.62,.82,-2.28)
    add(new T.BoxGeometry(.08,.1,2.1),dark,s*.6,h+.025,-.57)
  }
  add(new T.BoxGeometry(.84,.28,.06),dark,0,.66,2.24)
  for(let i=0;i<4;i++) add(new T.BoxGeometry(.82,.019,.03),paint,0,.56+i*.065,2.276)
  add(new T.BoxGeometry(1.59,.13,.08),dark,0,.327,2.21)
  const plate=new T.MeshBasicMaterial({map:lettering(registration,true)})
  add(new T.PlaneGeometry(.59,.15),plate,0,.465,2.29)
  const rear=add(new T.PlaneGeometry(.55,.14),plate,0,.6,-2.293)
  rear.rotation.y=Math.PI
  add(loft([[-2.327,.762,.2,.29,.38],[-2.29,.89,.16,.28,.41],[-2.007,.95,.164,.32,.43]],8,20),dark,0,0,0)
  add(new T.BoxGeometry(1.59,.029,.031),rim,0,.396,-2.301)
  add(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({color:0,transparent:true,opacity:.32,depthWrite:false}),0,.04,0).rotation.x=-Math.PI/2
  group.children.at(-1).scale.set(1.19,2.48,1)
  return group
}
