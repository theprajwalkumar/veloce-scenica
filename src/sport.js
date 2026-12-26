import * as T from '../vendor/three.module.js'
import { mulberry32 } from './routes.js'
import {RoundedBoxGeometry} from '../vendor/addons/RoundedBoxGeometry.js'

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
  map.anisotropy=4
  return map
}

function texture(w,h,draw,srgb=true){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  draw(c.getContext('2d'),w,h)
  const tex=new T.CanvasTexture(c)
  if(srgb)tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}

// Fine metallic flake + subtle orange peel in the clearcoat normal map.
function flakeNormal(){
  const rng=mulberry32(9137)
  return texture(256,256,g=>{
    const img=g.createImageData(256,256),d=img.data
    for(let i=0;i<d.length;i+=4){
      const n=(rng()-.5)*22
      d[i]=128+n*.35;d[i+1]=128+n*.35;d[i+2]=250;d[i+3]=255
    }
    g.putImageData(img,0,0)
    g.globalAlpha=.14;g.filter='blur(1.1px)'
    for(let i=0;i<380;i++){
      const x=rng()*256,y=rng()*256
      g.fillStyle=rng()>.5?'#ffffff':'#8080ff'
      g.fillRect(x,y,1.5,1.5)
    }
  },false)
}

function carbonWeave(){
  return texture(128,128,g=>{
    g.fillStyle='#1b1f24';g.fillRect(0,0,128,128)
    for(let y=0;y<128;y+=8)for(let x=0;x<128;x+=8){
      const alt=((x+y)/8)%2===0
      g.fillStyle=alt?'#30363d':'#242a30'
      g.fillRect(x+1,y+1,6,6)
      g.fillStyle=alt?'rgba(255,255,255,.08)':'rgba(0,0,0,.28)'
      g.fillRect(x+1,y+1,6,2)
    }
  })
}

function tyreBump(){
  return texture(256,256,g=>{
    g.fillStyle='#606060';g.fillRect(0,0,256,256)
    g.strokeStyle='#1e1e1e';g.lineWidth=5
    for(let y=0;y<256;y+=24){
      g.beginPath();g.moveTo(0,y);g.lineTo(256,y+8);g.stroke()
      g.beginPath();g.moveTo(0,y+12);g.lineTo(256,y+4);g.stroke()
    }
    g.strokeStyle='#333';g.lineWidth=2
    for(let x=0;x<256;x+=32){g.beginPath();g.moveTo(x,0);g.lineTo(x,256);g.stroke()}
  },false)
}

function brakeDisc(){
  return texture(256,256,g=>{
    g.fillStyle='#8a8f93';g.fillRect(0,0,256,256)
    g.strokeStyle='#5c6266';g.lineWidth=1
    for(let r=18;r<124;r+=5){g.beginPath();g.arc(128,128,r,0,7);g.stroke()}
    g.fillStyle='#2b3033'
    for(let i=0;i<48;i++){
      const a=i*.1309,r=72+(i%3)*17
      g.beginPath();g.arc(128+Math.cos(a)*r,128+Math.sin(a)*r,2.7,0,7);g.fill()
    }
    g.fillStyle='#3c4145';g.beginPath();g.arc(128,128,42,0,7);g.fill()
  })
}

function honeycomb(){
  return texture(128,64,g=>{
    g.fillStyle='#0c0f13';g.fillRect(0,0,128,64)
    g.strokeStyle='#434b52';g.lineWidth=1.4
    for(let j=0;j<=10;j++)for(let i=0;i<=16;i++){
      g.beginPath()
      for(let k=0;k<6;k++){
        const a=(k+.5)*Math.PI/3
        g.lineTo(i*8+(j%2)*4+4.2*Math.cos(a),j*6+3.5*Math.sin(a))
      }
      g.closePath();g.stroke()
    }
  })
}

function droplets(){
  const rng=mulberry32(711)
  return texture(512,512,g=>{
    g.fillStyle='#303030';g.fillRect(0,0,512,512)
    for(let i=0;i<1500;i++){
      const x=rng()*512,y=rng()*512
      g.fillStyle=i<1450?'#bcbcbc':'#414141'
      g.beginPath();g.arc(x,y,i<1450?.3+rng()*1.1:3+rng()*5,0,Math.PI*2);g.fill()
    }
  },false)
}

export function contact(shadowWidth=1,shadowLength=1,bike=false){
  return texture(256,512,g=>{
    const grad=g.createRadialGradient(128,256,14,128,256,126)
    grad.addColorStop(0,'rgba(0,0,0,.95)')
    grad.addColorStop(.55,'rgba(0,0,0,.72)')
    grad.addColorStop(1,'rgba(0,0,0,0)')
    g.fillStyle=grad
    g.save();g.translate(128,256);g.scale(shadowWidth,shadowLength);g.translate(-128,-256)
    g.fillRect(0,0,256,512)
    g.restore()
    g.filter='blur(6px)'
    for(const x of bike?[128]:[40,216])for(const y of [132,380]){
      g.fillStyle='rgba(0,0,0,.95)'
      g.beginPath();g.ellipse(x,y,16,34,0,0,Math.PI*2);g.fill()
    }
  },false)
}

// Local glossy reflections complement the diffuse HDR environment. One cube
// face per moving frame keeps roadside trees, buildings and sky alive in the
// clearcoat without the cost of six full scene renders.
export function bodyReflections(renderer,scene,car){
  const target=new T.WebGLCubeRenderTarget(192,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  const probe=new T.CubeCamera(.17,1800,target)
  probe.coordinateSystem=renderer.coordinateSystem
  probe.updateCoordinateSystem()
  const {paint,glass}=car.userData
  const intensity={value:0}
  const anchor=new T.Vector3()
  const initial=T.Material.prototype.onBeforeCompile
  let face=0,tick=0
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
          outgoingLight=mix(outgoingLight,cityLight,reflectionStrength*(.085+.36*fresnel));
          #include <opaque_fragment>`)
      }
      material.needsUpdate=true
    }
  }
  function update(enabled){
    intensity.value=enabled?1:0
    if(!enabled)return
    const settled=face>=18&&anchor.distanceToSquared(car.position)<.64
    if(settled && face>=24)return
    if(face>=18 && (tick++ & 1))return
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
      renderer.setRenderTarget(target,face%6)
      renderer.render(scene,probe.children[face%6])
      face++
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
        const radius=Math.hypot(dz,Math.max(0,p.y-.37))
        const inset=1-T.MathUtils.smoothstep(radius,.385,.435)
        const flare=1-T.MathUtils.smoothstep(radius,.435,.53)
        p.x*=1+.04*flare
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

// Distinct silhouettes and aero signatures for each garage car.
export const MODELS = {
  stock: {
    label: 'M6 Sera', badge: 'M6 SERA', ride: .37, wheelR: .37, track: .92,
    body: [[-2.24,.83,.28,.56,.79],[-2.18,.96,.21,.62,.86],[-1.92,1.04,.18,.65,.91],
      [-1.4,1.07,.17,.66,.99],[-.75,1.01,.16,.63,.91],[0,.94,.16,.59,.82],
      [.87,.99,.16,.56,.8],[1.39,1.04,.16,.59,.86],[1.94,.97,.17,.46,.66],
      [2.23,.79,.19,.34,.47],[2.29,.63,.21,.3,.4]],
    glass: [[-1.77,.57,.8,.87,.9],[-1.32,.7,.8,.93,1.09],[-.72,.77,.76,.98,1.31],
      [-.25,.78,.74,.98,1.36],[.24,.76,.73,.94,1.31],[1.05,.72,.7,.79,.86],[1.21,.63,.7,.75,.78]],
    roof: [[-.86,.58,1.21,1.25,1.29],[-.42,.66,1.26,1.33,1.37],[.1,.64,1.24,1.31,1.35],[.27,.57,1.23,1.27,1.3]],
    wing: 'lip', splitter: .14, diffuser: 5, exhausts: [.54,.713], spokes: 5, caliper: '#c8392b',
    wheelColor: 0xbecad0, drl: 'swoosh', scale: [1,1,1],
  },
  apex: {
    label: 'Corsa 6S', badge: 'CORSA 6S', ride: .35, wheelR: .375, track: .96,
    body: [[-2.26,.88,.25,.53,.76],[-2.2,1.02,.18,.62,.84],[-1.9,1.11,.16,.67,.92],
      [-1.4,1.13,.15,.69,1.01],[-.75,1.05,.14,.66,.92],[0,.97,.14,.61,.82],
      [.87,1.03,.14,.58,.79],[1.4,1.09,.14,.61,.86],[1.95,1.02,.15,.46,.65],
      [2.24,.84,.17,.32,.46],[2.31,.68,.19,.27,.38]],
    glass: [[-1.72,.6,.76,.87,.9],[-1.29,.73,.76,.94,1.08],[-.7,.8,.72,.99,1.3],
      [-.24,.81,.71,.99,1.34],[.25,.79,.7,.95,1.3],[1.04,.75,.67,.79,.85],[1.2,.65,.67,.75,.77]],
    roof: [[-.84,.6,1.2,1.24,1.28],[-.4,.68,1.25,1.32,1.36],[.11,.66,1.23,1.3,1.34],[.28,.59,1.22,1.26,1.29]],
    wing: 'gt', splitter: .32, diffuser: 7, exhausts: [.48,.7], spokes: 10, caliper: '#e32f28',
    wheelColor: 0x9ea8b0, drl: 'blade', louvers: true, canards: true, scale: [1.02,.97,1.01],
  },
  pulse: {
    label: 'Strale 82', badge: 'STRALE 82', ride: .33, wheelR: .36, track: .93,
    body: [[-2.32,.8,.24,.48,.68],[-2.25,.94,.18,.57,.78],[-1.94,1.04,.16,.63,.86],
      [-1.42,1.09,.15,.66,.95],[-.72,1.04,.15,.64,.87],[0,.93,.14,.58,.78],
      [.84,.98,.14,.54,.77],[1.42,1.05,.14,.58,.85],[1.98,1.0,.15,.44,.6],
      [2.27,.82,.17,.3,.42],[2.34,.66,.19,.26,.35]],
    glass: [[-1.66,.56,.74,.82,.86],[-1.22,.68,.72,.89,1.03],[-.64,.75,.68,.94,1.22],
      [-.18,.76,.67,.94,1.26],[.3,.73,.65,.89,1.2],[.99,.68,.64,.75,.8],[1.16,.58,.64,.7,.72]],
    roof: [[-.78,.55,1.12,1.16,1.2],[-.36,.63,1.17,1.24,1.27],[.12,.6,1.15,1.22,1.25],[.28,.54,1.14,1.18,1.2]],
    wing: 'ducktail', splitter: .22, diffuser: 5, exhausts: [.58,.8], spokes: 8, caliper: '#d4932a',
    wheelColor: 0xc7a466, drl: 'wedge', strakes: true, scale: [1,.94,1.03],
  },
  storm: {
    label: 'Falco R', badge: 'FALCO R', ride: .43, wheelR: .39, track: .95,
    body: [[-2.16,.86,.32,.58,.82],[-2.1,.99,.24,.66,.9],[-1.84,1.07,.21,.7,.97],
      [-1.38,1.11,.19,.72,1.04],[-.72,1.05,.18,.68,.97],[0,.99,.18,.64,.91],
      [.88,1.02,.18,.62,.9],[1.4,1.07,.18,.64,.95],[1.92,1.02,.2,.5,.74],
      [2.18,.85,.22,.36,.54],[2.25,.68,.24,.3,.44]],
    glass: [[-1.86,.64,.9,.96,1.04],[-1.44,.75,.87,1.02,1.26],[-.78,.8,.84,1.06,1.44],
      [-.18,.81,.83,1.06,1.48],[.42,.79,.82,1.02,1.42],[1.06,.75,.79,.9,1.02],[1.24,.66,.79,.85,.94]],
    roof: [[-1.1,.65,1.36,1.4,1.44],[-.5,.72,1.4,1.47,1.51],[.18,.7,1.39,1.46,1.5],[.55,.62,1.37,1.41,1.44]],
    wing: 'rally', splitter: .18, diffuser: 3, exhausts: [.62], spokes: 6, caliper: '#d9a324',
    wheelColor: 0xdce2e5, drl: 'round', roofScoop: true, mudflaps: true, lightBar: true, scale: [1.01,1.04,.98],
  },
  aurora: {
    label: 'Veloce GT', badge: 'VELOCE GT', ride: .33, wheelR: .38, track: .99,
    body: [[-2.38,.86,.24,.49,.72],[-2.3,1.02,.18,.59,.84],[-1.96,1.12,.16,.66,.94],
      [-1.42,1.16,.15,.7,1.03],[-.74,1.08,.14,.67,.94],[0,.98,.14,.6,.82],
      [.88,1.02,.14,.56,.79],[1.42,1.1,.14,.6,.87],[1.98,1.05,.15,.45,.65],
      [2.3,.85,.17,.3,.44],[2.37,.66,.19,.25,.36]],
    glass: [[-1.62,.53,.72,.83,.88],[-1.18,.66,.7,.9,1.04],[-.62,.73,.67,.94,1.22],
      [-.14,.74,.65,.94,1.25],[.32,.71,.64,.89,1.18],[1.0,.66,.62,.75,.8],[1.16,.56,.62,.7,.72]],
    roof: [[-.76,.52,1.12,1.16,1.2],[-.34,.6,1.17,1.24,1.27],[.14,.58,1.15,1.22,1.25],[.3,.5,1.13,1.17,1.19]],
    wing: 'active', splitter: .36, diffuser: 9, exhausts: [.46,.6,.74,.88], spokes: 10, caliper: '#38a9d8',
    wheelColor: 0x7f8991, drl: 'blade', buttresses: true, canards: true, scale: [1.03,.95,1.03],
  },
}

export function sportCar(color, plateTexture, model='stock') {
  const spec = MODELS[model] || MODELS.stock
  const car = new T.Group()
  const flake = flakeNormal()
  const paint = new T.MeshPhysicalMaterial({ color, roughness:.2, metalness:.54, clearcoat:1,
    clearcoatRoughness:.05, envMapIntensity:1.4, normalMap:flake, normalScale:new T.Vector2(.028,.028),
    sheen:.14, sheenRoughness:.32, sheenColor:new T.Color(color).lerp(new T.Color(0xffffff),.45),
    iridescence:.04,iridescenceIOR:1.33,iridescenceThicknessRange:[220,360] })
  const drops = droplets()
  const glass = new T.MeshPhysicalMaterial({ color:0x08141c, roughness:.055, metalness:.04,
    clearcoat:1, clearcoatRoughness:.025, envMapIntensity:1.85, ior:1.52, reflectivity:1,
    transparent:true,opacity:.62,depthWrite:false,bumpMap:drops,bumpScale:.0014 })
  const carbon = new T.MeshPhysicalMaterial({ map:carbonWeave(), color:0x2a3138, metalness:.25,
    roughness:.36, clearcoat:.9, clearcoatRoughness:.12, envMapIntensity:1.1 })
  const grille = new T.MeshStandardMaterial({map:honeycomb(),roughness:.68,metalness:.25})
  const alloy = new T.MeshStandardMaterial({ color:spec.wheelColor, metalness:.9, roughness:.2, envMapIntensity:1.35 })
  const chrome = new T.MeshStandardMaterial({ color:0xe2e8ec, metalness:1, roughness:.09, envMapIntensity:1.6 })
  const black = new T.MeshStandardMaterial({ color:0x10141a, roughness:.45, metalness:.14 })
  const rubber = new T.MeshStandardMaterial({ color:0x131517, roughness:.92, bumpMap:tyreBump(), bumpScale:.016 })
  const rotor = new T.MeshStandardMaterial({ map:brakeDisc(), metalness:.82, roughness:.36 })
  const caliper = new T.MeshStandardMaterial({ color:spec.caliper, metalness:.35, roughness:.3 })
  const tail = new T.MeshStandardMaterial({ color:0xb0141e, emissive:0xff0a14, emissiveIntensity:2.15, roughness:.18, metalness:.1 })
  const lamps = new T.MeshBasicMaterial({ color:new T.Color(2.6,2.9,3.2) })
  const lens = new T.MeshPhysicalMaterial({ color:0xdde8f0, roughness:.06, metalness:0,
    clearcoat:1, transparent:true, opacity:.42, envMapIntensity:1.7 })
  const leather = new T.MeshStandardMaterial({ color:0x1b1d21, roughness:.78 })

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
  function strip(material, radius, points, parent=car, segments=32) {
    const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)))
    return part(new T.TubeGeometry(curve,segments,radius,8),material,0,0,0,parent)
  }
  const mirrorPoints = (mat,r,points,side) => strip(mat,r,points.map(([x,y,z])=>[side*x,y,z]),car,18)

  // Main body shell, glasshouse and painted roof panel.
  part(loft(spec.body,200,88,true),paint)
  // Follow the same superellipse as the painted shell at each door seam.
  const contours=[1,2,3,4].map(i=>new T.CatmullRomCurve3(
    spec.body.map(row=>new T.Vector3(row[0],row[i],0)),false,'catmullrom',.38))
  function panel(y,z){
    let lo=0,hi=1
    for(let j=0;j<13;j++){
      const t=(lo+hi)/2
      if(contours[0].getPoint(t).x<z)lo=t
      else hi=t
    }
    const [width,low,belt,top]=contours.map(c=>c.getPoint(lo).y)
    const v=Math.abs(y-belt)/(y>belt?top-belt:belt-low)
    return [width*Math.pow(Math.max(0,1-v**(2/.6)),.29)*(1-.09*v),y,z]
  }
  part(loft(spec.glass,60,64),glass)
  const roof = part(loft(spec.roof,20,48),paint)
  // Dark floor pan and rocker sills ground the body visually.
  block(black,0,.19,0,1.62,.1,4.08)
  for(const side of [-1,1]){
    block(carbon,side*.94,.205,0,.14,.1,2.26)
    // Wheel-well liners prevent seeing daylight through the arches.
    for(const z of [-1.4,1.39]){
      const well=part(new T.CircleGeometry(.421,40),black,side*.735,.37,z)
      well.rotation.y=side*Math.PI/2
    }
  }

  // --- Front fascia: recessed grille, twin intakes, projector lamps & DRL ---
  const noseZ = spec.body.at(-1)[0]
  part(loft([[noseZ-.24,.94,.14,.27,.42],[noseZ-.06,.86,.17,.28,.4],[noseZ+.02,.96,.13,.3,.46]],12),black)
  const intake = part(new T.PlaneGeometry(.9,.19),grille,0,.275,noseZ+.005)
  intake.rotation.x=.09
  strip(black,.02,[[-.52,.2,noseZ],[ -.44,.38,noseZ],[0,.393,noseZ+.03],[.44,.38,noseZ],[.52,.2,noseZ]])
  for(let i=-3;i<=3;i++)block(black,i*.12,.275,noseZ+.018,.015,.18,.025)
  const splitter = part(loft([[noseZ-.56,.94,.11,.13,.16],[noseZ-.32,1.0,.11,.13,.15],
    [noseZ+.08,.95,.095,.115,.14]],10),carbon)
  if(spec.splitter>.2){
    for(const side of [-1,1])block(carbon,side*.86,.135,1.9,.28,.02,.62).rotation.y=-side*.24
  }
  const wheels = [], indicators = []
  for(const side of [-1,1]){
    const duct=part(new T.PlaneGeometry(.32,.21),grille,side*.69,.3,noseZ-.04)
    duct.rotation.y=side*.46
    // Projector headlamp housing, glass cover and LED daytime-running signature.
    block(black,side*.72,.51,noseZ-.19,.34,.14,.26).rotation.y=side*.24
    const projector=part(new T.SphereGeometry(.068,20,12),lamps,side*.7,.515,noseZ-.12)
    projector.scale.set(1,.72,1)
    part(new T.SphereGeometry(.082,20,12),lens,side*.7,.515,noseZ-.105).scale.set(1,.85,.55)
    if(spec.drl==='blade'){
      mirrorPoints(lamps,.018,[[.56,.58,noseZ-.1],[.82,.62,noseZ-.26],[.96,.68,noseZ-.48]],side)
    } else if(spec.drl==='wedge'){
      mirrorPoints(lamps,.02,[[.53,.48,noseZ-.06],[.78,.55,noseZ-.24],[.95,.62,noseZ-.45]],side)
    } else if(spec.drl==='round'){
      const ring=part(new T.TorusGeometry(.082,.014,8,24),lamps,side*.72,.52,noseZ-.11)
      ring.rotation.y=side*.28
    } else {
      mirrorPoints(lamps,.019,[[.58,.49,noseZ-.08],[.81,.57,noseZ-.26],[.94,.64,noseZ-.48]],side)
    }
    const indicator = new T.MeshBasicMaterial({color:new T.Color(4,.8,.01)})
    const signal = mirrorPoints(indicator,.016,[[.63,.588,-2.292],[.815,.619,-2.27],[.896,.64,-2.238]],side)
    signal.visible=false
    indicators.push(signal)
    // Body character line, door shutlines, flush handle and intake vent.
    const seam=[[.78,-.65],[.68,-.67],[.51,-.68],[.35,-.63],[.29,-.55],
      [.28,-.29],[.28,0],[.28,.3],[.28,.6],[.31,.71],[.45,.75],[.6,.77],[.74,.75]]
    strip(black,.005,seam.map(([y,z])=>{const [x]=panel(y,z);return [side*x,y,z]}),car,50)
    block(chrome,side*panel(.66,-.45)[0],.66,-.45,.026,.021,.16).rotation.y=-side*.12
    if(spec.strakes)mirrorPoints(carbon,.028,[[.95,.44,-.62],[1.02,.42,-.15],[1.01,.4,.45]],side)
    if(spec.canards)block(carbon,side*.98,.3,2.08,.24,.018,.34).rotation.y=-side*.3
    // Aerodynamic mirror with reflective glass and a painted cap.
    mirrorPoints(black,.028,[[.79,.79,.65],[.92,.91,.56],[1.05,1,.52]],side)
    const cap=part(new T.SphereGeometry(1,20,12),paint,side*1.06,1.01,.52)
    cap.scale.set(.14,.07,.11)
    part(new T.PlaneGeometry(.1,.06),chrome,side*1.07,.99,.42).rotation.y=Math.PI+side*.3
    // Wheel arch lip, side skirt trim and a lower intake ahead of the wheel.
    for(const z of [-1.4,1.39]){
      mirrorPoints(paint,.023,Array.from({length:21},(_,i)=>{
        const a=i*Math.PI/20
        return [z<0?1.055:1.025,.37+.421*Math.sin(a),z+.421*Math.cos(a)]
      }),side)
      const wheel = makeWheel(side,spec)
      wheel.position.z = z
      wheels.push(wheel)
    }
    if(spec.mudflaps){
      block(rubber,side*.92,.22,-1.86,.28,.3,.018).rotation.x=.15
      block(rubber,side*.92,.22,1.85,.28,.3,.018).rotation.x=-.15
    }
  }

  function makeWheel(side, sp) {
    const wheel = new T.Group()
    wheel.position.set(side*sp.track, sp.wheelR, 0)
    wheel.userData.baseY = sp.wheelR
    car.add(wheel)
    const r = sp.wheelR, width = .32
    const tire = part(new T.CylinderGeometry(r,r,width,48),rubber,0,0,0,wheel)
    tire.rotation.z = Math.PI/2
    for(const offset of [-width*.45,width*.45]){
      const shoulder=part(new T.TorusGeometry(r-.045,.046,10,48),rubber,offset,0,0,wheel)
      shoulder.rotation.y=Math.PI/2
    }
    const barrel=part(new T.CylinderGeometry(r*.66,r*.66,width*.88,40,1,true),alloy,0,0,0,wheel)
    barrel.rotation.z=Math.PI/2
    const outer = side*width*.46
    const lip=part(new T.TorusGeometry(r*.67,.014,8,44),chrome,outer,0,0,wheel)
    lip.rotation.y=Math.PI/2
    // Brake rotor and caliper sit behind the spokes and rotate with the hub.
    const disc=part(new T.CylinderGeometry(r*.56,r*.56,.024,40),rotor,side*.045,0,0,wheel)
    disc.rotation.z=Math.PI/2
    block(caliper,side*.075,r*.34,-r*.18,.07,.16,.11,wheel)
    const hub=part(new T.CylinderGeometry(r*.15,r*.15,.045,24),alloy,outer,0,0,wheel)
    hub.rotation.z=Math.PI/2
    for(let i=0;i<sp.spokes;i++){
      const a=i*Math.PI*2/sp.spokes
      const spoke=part(new T.BoxGeometry(.022,r*.54,.032),alloy,outer-side*.01,0,0,wheel)
      spoke.position.y=Math.sin(a)*r*.29
      spoke.position.z=Math.cos(a)*r*.29
      spoke.rotation.x=-a
      if(sp.spokes===5){
        const twin=part(new T.BoxGeometry(.022,r*.54,.032),alloy,outer-side*.01,0,0,wheel)
        twin.position.y=Math.sin(a+.09)*r*.29
        twin.position.z=Math.cos(a+.09)*r*.29
        twin.rotation.x=-(a+.09)
      }
    }
    for(let i=0;i<5;i++){
      const a=i*Math.PI*2/5
      const lug=part(new T.CylinderGeometry(.012,.012,.02,8),chrome,outer+side*.016,Math.sin(a)*r*.11,Math.cos(a)*r*.11,wheel)
      lug.rotation.z=Math.PI/2
    }
    const cap=part(new T.CircleGeometry(.042,20),black,outer+side*.028,0,0,wheel)
    cap.rotation.y=side>0?Math.PI/2:-Math.PI/2
    return wheel
  }

  // --- Interior: dashboard, seats, dials and steering wheel ---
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
  for(const side of [-1,1]){
    block(leather,side*.33,1.04,-.55,.42,.36,.16,cockpit).rotation.x=-.15
    block(leather,side*.33,1.22,-.56,.24,.14,.13)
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
  // Windshield wipers.
  for(const x of [-.35,.24])block(black,x,.82,1.17,.56,.012,.018).rotation.z=x<0?.16:-.16

  // --- Rear: lamps, diffuser, exhausts, deck spoiler and aero ---
  strip(tail,.019,[[-.86,.71,-2.252],[-.54,.65,-2.294],[0,.65,-2.3],[.54,.65,-2.294],[.86,.71,-2.252]])
  for(const side of [-1,1]){
    const housing=part(new RoundedBoxGeometry(.48,.145,.175,3,.05),black,side*.69,.69,-2.187)
    housing.rotation.y=-side*.18
    for(let i=0;i<5;i++){
      const x=.515+i*.081
      part(new RoundedBoxGeometry(.044,.069,.026,2,.012),tail,side*x,.693,-2.28+(x-.69)*.18).rotation.y=-side*.18
    }
    block(black,side*.98,.19,0,.13,.1,2.13)
    mirrorPoints(black,.008,[[.46,.44,2.27],[.525,.628,1.98],[.59,.798,1.38],[.64,.8,1.07]],side)
    mirrorPoints(tail,.012,[[.49,.742,-2.306],[.78,.742,-2.264],[.91,.72,-2.209],[.99,.68,-2.045]],side)
    mirrorPoints(black,.018,[[.3,.3,-2.313],[.59,.24,-2.312],[.88,.28,-2.25],[1,.38,-2.06]],side)
    const vent=part(new T.PlaneGeometry(.51,.112),grille,side*.585,.458,-2.286)
    vent.rotation.y=Math.PI+side*.058
    for(const x of spec.exhausts){
      if(x<.4)continue
      const tip=part(new T.CylinderGeometry(.072,.068,.16,28,1,true),chrome,side*x,.308,-2.325)
      tip.rotation.x=-Math.PI/2;tip.scale.y=.78
      const throat=part(new T.CircleGeometry(.066,28),black,side*x,.308,-2.395)
      throat.rotation.y=Math.PI;throat.scale.y=.78
      part(new T.TorusGeometry(.07,.006,6,28),chrome,side*x,.308,-2.395).rotation.y=Math.PI
    }
  }
  block(carbon,0,.207,-2.23,1.84,.066,.23)
  for(let i=0;i<spec.diffuser;i++){
    const x=(i-(spec.diffuser-1)/2)*(1.72/Math.max(1,spec.diffuser-1))
    block(carbon,x,.21,-2.265,.018,.17,.28).rotation.x=.2
  }
  if(spec.louvers)for(const side of [-1,1])for(let i=0;i<4;i++)
    block(carbon,side*.42,.92,1.32+i*.14,.52,.016,.055).rotation.x=-.12
  if(spec.roofScoop){
    const scoop=part(loft([[-.95,.2,1.4,1.46,1.53],[-.3,.24,1.42,1.49,1.57],[.35,.12,1.4,1.45,1.5]],16),carbon,0,0,-.2)
    strip(black,.03,[[-.55,1.52,-1.05],[0,1.56,-1.08],[.55,1.52,-1.05]])
  }
  if(spec.lightBar){
    block(black,0,1.44,1.05,1.16,.09,.1)
    for(const x of [-.44,-.15,.15,.44])part(new T.SphereGeometry(.045,14,8),lamps,x,1.44,1.11)
  }
  const plate = part(new T.PlaneGeometry(.56,.134),new T.MeshBasicMaterial({map:plateTexture}),0,.425,-2.315)
  plate.rotation.y = Math.PI
  for(const [text,y,w,h] of [['V E R O N A',.663,.44,.065],[spec.badge,.55,.27,.049]]){
    part(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:lettering(text)}),0,y,-2.326).rotation.y=Math.PI
  }

  // Distinct rear aero per model.
  if(spec.wing==='gt'||spec.wing==='active'){
    const high = spec.wing==='active'
    const wingY = high ? 1.38 : 1.26
    block(carbon,0,wingY,-2.08,1.9,.045,.34).rotation.x=.07
    for(const side of [-1,1]){
      block(carbon,side*.92,wingY-.13,-2.06,.025,.24,.34)
      block(carbon,side*.62,(wingY+.74)/2,-2.08,.044,wingY-.74,.14).rotation.x=-.17
    }
    block(tail,0,wingY+.01,-2.245,1.64,.012,.02)
  } else if(spec.wing==='rally'){
    block(paint,0,1.5,-2.08,1.62,.05,.28).rotation.x=.12
    for(const side of [-1,1]){
      block(paint,side*.78,1.15,-2.06,.065,.7,.28)
    }
  } else if(spec.wing==='ducktail'||spec.wing==='lip'){
    const y=spec.body[1][4]
    part(loft([[-2.22,.83,y-.13,y-.02,y+.056],[-2.14,.91,y-.12,y,y+.034],[-2,.92,y-.1,y,y+.02]],16),paint)
  }

  const shadow = part(new T.PlaneGeometry(2.92,5.56),new T.MeshBasicMaterial({
    color:0,map:contact(),transparent:true,opacity:.86,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
  }),0,.022)
  shadow.rotation.x = -Math.PI/2

  car.scale.set(...spec.scale)
  car.userData = {paint,glass,tail,wheels,shadow,indicators,steering,dials,roof,cockpit,spec}
  return car
}

export function streetCar(suv,color,registration='RO825LP'){
  const group=new T.Group()
  const paint=new T.MeshPhysicalMaterial({color:color || (suv?'#a7b1bb':'#2256a4'),metalness:.55,
    roughness:.24,clearcoat:1,clearcoatRoughness:.06,envMapIntensity:1.2})
  const glass=new T.MeshPhysicalMaterial({color:0x0b1820,metalness:.05,roughness:.07,clearcoat:1,
    transparent:true,opacity:.72})
  const alloy=new T.MeshStandardMaterial({color:0xb3bdc4,metalness:.88,roughness:.25})
  const black=new T.MeshStandardMaterial({color:0x12161c,roughness:.5})
  const rubber=new T.MeshStandardMaterial({color:0x141618,roughness:.9})
  const tail=new T.MeshStandardMaterial({color:0xd01820,emissive:0xff1010,emissiveIntensity:1.3})
  const lights=new T.MeshBasicMaterial({color:new T.Color(2.4,2.5,2.2)})
  const wheels=[]
  const part=(geometry,material,x=0,y=0,z=0,parent=group)=>{
    const m=new T.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m
  }
  const cube=new T.BoxGeometry()
  const block=(mat,x,y,z,w,h,l,parent=group)=>{
    const m=part(cube,mat,x,y,z,parent);m.scale.set(w,h,l);return m
  }
  part(loft(suv?[
    [-2.4,.87,.28,.62,.84],[-2.28,.96,.22,.68,.92],[-1.8,1.0,.2,.72,1.0],
    [-.9,1.0,.19,.72,1.02],[0,.98,.19,.71,1.0],[.95,1.0,.19,.71,1.0],
    [1.8,.98,.2,.68,.95],[2.28,.9,.23,.58,.8],[2.4,.76,.26,.48,.66]
  ]:[
    [-2.3,.82,.24,.5,.72],[-2.2,.94,.19,.58,.82],[-1.6,1.0,.17,.62,.9],
    [-.7,.98,.16,.62,.91],[.2,.96,.16,.6,.88],[1.2,.98,.16,.58,.84],
    [1.9,.94,.18,.48,.7],[2.28,.8,.2,.36,.5],[2.34,.66,.22,.3,.42]
  ],64,44,true),paint)
  part(loft(suv?[
    [-1.5,.68,.88,.95,1.02],[-1.0,.8,.86,1.02,1.4],[-.3,.82,.84,1.05,1.48],
    [.6,.8,.84,1.04,1.46],[1.42,.74,.84,.96,1.06],[1.56,.66,.84,.9,.98]
  ]:[
    [-1.35,.66,.76,.88,.96],[-.8,.78,.74,.96,1.28],[-.2,.8,.72,.98,1.32],
    [.45,.76,.72,.94,1.26],[1.1,.72,.72,.82,.9],[1.24,.62,.72,.76,.82]
  ],32,36),glass)
  const plate=part(new T.PlaneGeometry(.5,.12),new T.MeshBasicMaterial({map:lettering(registration,true)}),0,.46,suv?-2.42:-2.32)
  plate.rotation.y=Math.PI
  block(black,0,.26,suv?-2.4:-2.31,1.5,.14,.06)
  for(const side of [-1,1]){
    block(tail,side*.72,.66,suv?-2.4:-2.3,.32,.14,.05)
    block(lights,side*.7,.62,suv?2.38:2.3,.34,.13,.05)
    part(new T.SphereGeometry(1,16,10),paint,side*.98,.98,.56).scale.set(.12,.065,.09)
    for(const z of [-1.4,1.4]){
      const pivot=new T.Group()
      pivot.position.set(side*.88,.35,z)
      group.add(pivot)
      const tyre=part(new T.CylinderGeometry(.35,.35,.26,28),rubber,0,0,0,pivot)
      tyre.rotation.z=Math.PI/2
      const rim=part(new T.CylinderGeometry(.23,.23,.275,24),alloy,0,0,0,pivot)
      rim.rotation.z=Math.PI/2
      for(let i=0;i<5;i++)block(black,side*.145,0,0,.015,.42,.028,pivot).rotation.x=i*Math.PI/5
      wheels.push(pivot)
    }
  }
  const shadow=part(new T.PlaneGeometry(2.5,5.1),new T.MeshBasicMaterial({
    color:0,map:contact(),transparent:true,opacity:.7,depthWrite:false
  }),0,.02)
  shadow.rotation.x=-Math.PI/2
  // Keep the scene light count stable when traffic switches LOD.
  group.userData={wheels,tail,shadow,paint,glass,lights}
  return group
}
