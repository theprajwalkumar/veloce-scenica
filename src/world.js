import * as THREE from '../vendor/three.module.js'
import { EffectComposer } from '../vendor/addons/postprocessing/EffectComposer.js'
import { RenderPass } from '../vendor/addons/postprocessing/RenderPass.js'
import { ShaderPass } from '../vendor/addons/postprocessing/ShaderPass.js'
import { OutputPass } from '../vendor/addons/postprocessing/OutputPass.js'
import { UnrealBloomPass } from '../vendor/addons/postprocessing/UnrealBloomPass.js'
import { SSAOPass } from '../vendor/addons/postprocessing/SSAOPass.js'
import { SMAAPass } from '../vendor/addons/postprocessing/SMAAPass.js'
import { buildCenterline, sampleAt, rightOf, STEP, ROUTE_KM, mulberry32, hashRoute } from './routes.js'
import { createTown } from './town.js'
import { sportCar, streetCar, lettering, bodyReflections } from './sport.js'
import { createTraffic } from './traffic.js'
import { utilityVehicle } from './vehicles.js'
import { walkers } from './walkers.js'
import {streetNetwork,cityTraffic} from './delhi.js'
import {delhiScene} from './delhi-scene.js'
import { forceCinema,monitor } from './graphics-debug.js'
import { sections,elevation,plantation } from './estate.js'
import { loadTour } from './tour.js'
import { createDistricts } from './districts.js'
import { peak, pineGeometry, woodland, hillside } from './alpine.js'
import { RGBELoader } from '../vendor/addons/loaders/RGBELoader.js'
import { CSM } from '../vendor/addons/csm/CSM.js'
import { Reflector } from '../vendor/addons/objects/Reflector.js'
import { KTX2Loader } from '../vendor/addons/loaders/KTX2Loader.js'

const W = 5.4 // half road width, ~10.8 m across
const WATER_THEMES = new Set(['lake', 'alpine', 'shrine', 'plateau', 'loch', 'bridges', 'coast', 'indus', 'tropical'])

const TIME_SKY = {
  h: { top: '#3d7ab5', bottom: '#f6d4a2', sun: '#fff0c8', dir: [0.25, 0.7, -0.5], power: 1.25 },
  d: { top: '#2f74ad', bottom: '#d6e8ee', sun: '#fff8e2', dir: [0.4, 0.85, -0.3], power: 1.2 },
  m: { top: '#4c7794', bottom: '#f4d7ba', sun: '#ffe6c4', dir: [-0.6, 0.35, 0.4], power: 0.95 },
  s: { top: '#173a5c', bottom: '#f4a86f', sun: '#ffd39a', dir: [0.8, 0.16, -0.35], power: 0.9 },
  n: { top: '#060b1e', bottom: '#1e2c4c', sun: '#c7d5ff', dir: [-0.4, 0.5, 0.6], power: 0.35 },
}

const WEATHER = {
  drizzle: { fog: 0.00095, rain: .38, tint: '#cddae2', wet: .91 },
  clear: { fog: 0.00055, rain: 0, tint: '#ffffff', wet: 1 },
  rain: { fog: 0.0017, rain: 1, tint: '#b9cbd4', wet: 0.84 },
  snow: { fog: 0.0021, rain: 0.55, tint: '#e6f0f5', wet: 0.76 },
  fog: { fog: 0.0042, rain: 0, tint: '#d5dedc', wet: 0.92 },
  changing: { fog: 0.0011, rain: 0.35, tint: '#cfd8d6', wet: 0.88 },
}

// Dampness drives roughness, clearcoat and puddle opacity separately from rain.
const WETNESS = { clear: 0, drizzle: .85, rain: 1, snow: 0.4, fog: 0.88, changing: 0.82,
  overcast:.43, mist:.72, golden:.24, sunset:.45, night:.76 }
WEATHER.overcast={...WEATHER.clear,fog:.0014}
WEATHER.mist={...WEATHER.fog,fog:.0026}
const hours={golden:'m',sunset:'s',night:'n'}

// Renderer tiers. Lite deliberately disables SSAO, bloom and the film pass;
// the higher tiers keep the image restrained rather than "glowy".
const RENDER_PROFILES = {
  lite: { pixelCap: 1, composer: false, shadows: false, shadowMap: 0, ssao: false, bloom: false, smaa: false, film: false, env: 0.45, shake: 0 },
  auto: { pixelCap: 1.25, composer: true, shadows: true, shadowMap: 1024, ssao: false, bloom: true, smaa: true, film: true, env: 0.72, shake: 0.45 },
  smooth: { pixelCap: 1.25, composer: true, shadows: true, shadowMap: 1024, ssao: true, ssaoKernel: 8, bloom: true, smaa: true, film: true, env: 0.78, shake: 0.55 },
  hd: { pixelCap: 1.5, composer: true, shadows: true, shadowMap: 2048, ssao: true, ssaoKernel: 16, dof:true, bloom: true, smaa: true, film: true, env: 0.85, shake: 0.7 },
}

RENDER_PROFILES.ultra={...RENDER_PROFILES.hd,pixelCap:1.8,ssaoKernel:22,env:.9}
RENDER_PROFILES.cinematic={...RENDER_PROFILES.ultra,pixelCap:2,ssaoKernel:28,env:.93}

function graphics(name,settings){
  const p={...(RENDER_PROFILES[name]||RENDER_PROFILES.auto)}
  const premium=name==='ultra'||name==='cinematic'
  const enabled=(key,fallback)=>settings[key]==='on'||(settings[key]!=='off'&&fallback)
  const number=(key,fallback)=>Number(settings[key])||fallback
  p.scale=number('resolution',name==='cinematic'?1.15:1)
  p.dynamic=enabled('dynamic',name==='auto')
  p.aniso=number('textures',premium?16:p.composer?8:2)
  p.ahead=number('distance',premium?108:p.composer?90:64)
  p.density=number('vegetation',premium?12:p.composer?8:4)
  p.terrain=enabled('terrain',name!=='lite')
  p.vehicle=enabled('vehicle',p.composer)
  p.particles=enabled('particles',true)&&!settings.reduceMotion
  p.shadows=enabled('shadows',p.shadows)
  p.csm=p.dof&&p.shadows
  p.shadowSize=premium?2048:1536
  p.mirror=enabled('reflections',p.composer)
  p.interval=premium?1:name==='auto'?3:2
  p.ssao=enabled('ao',p.ssao)
  p.smaa=enabled('aa',p.smaa)
  p.bloom=p.film=enabled('post',p.film)
  p.dof=p.dof&&p.ssao
  p.composer=p.film||p.ssao||p.smaa
  if(settings.reduceMotion)p.shake=0
  return p
}

const AtmosphereShader = {
  name: 'VeloceAtmosphere',
  uniforms: {
    tDiffuse: { value: null },
    depthMap: { value:null },
    focusBlur: { value:0 },
    time: { value: 0 },
    grain: { value: 0.005 },
    vignette: { value: 0.2 },
    impact: { value: 0 },
  },
  vertexShader: `varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time; uniform float grain; uniform float vignette; uniform float impact;
    uniform sampler2D depthMap; uniform float focusBlur;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + time * 11.0) * 43758.5453); }
    void main(){
      vec2 d = vUv - 0.5;
      float edge = dot(d, d);
      vec4 c = texture2D(tDiffuse, vUv);
      if(impact > 0.001){
        // Brief chromatic shock and a warm contact flash around the frame edges.
        vec2 shift = normalize(d + 1e-5) * impact * edge * .012;
        c.r = texture2D(tDiffuse, vUv + shift).r;
        c.b = texture2D(tDiffuse, vUv - shift).b;
        c.rgb += vec3(1.0, .43, .14) * impact * (0.11 + .5 * smoothstep(.06, .55, edge));
        c.rgb *= 1.0 - impact * .12 * edge;
      }
      if(focusBlur>0.){
        float farField=smoothstep(.997,.9995,texture2D(depthMap,vUv).r);
        vec2 r=farField*focusBlur*vec2(.00052,.00093);
        c=(c*2.+texture2D(tDiffuse,vUv+r)+texture2D(tDiffuse,vUv-r)
          +texture2D(tDiffuse,vUv+vec2(r.x,-r.y))+texture2D(tDiffuse,vUv+vec2(-r.x,r.y)))/6.;
      }
      c.rgb *= 1.0 - (vignette + impact * .26) * edge * 1.7;
      c.rgb += (hash(vUv * vec2(1920.0, 1080.0)) - 0.5) * (grain + impact * .022);
      gl_FragColor = c;
    }`,
}

function chevronTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  g.fillStyle = '#ffd21f'
  g.fillRect(0, 0, 128, 128)
  g.fillStyle = '#111418'
  for (let k = 0; k < 2; k++) {
    const y = 18 + k * 54
    g.beginPath()
    g.moveTo(64, y + 6)
    g.lineTo(112, y + 40)
    g.lineTo(96, y + 40)
    g.lineTo(64, y + 18)
    g.lineTo(32, y + 40)
    g.lineTo(16, y + 40)
    g.closePath()
    g.fill()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.anisotropy = 4
  return tex
}

function makePlateTexture() {
  const c = document.createElement('canvas')
  c.width = 256; c.height = 64
  const g = c.getContext('2d')
  g.fillStyle = '#0e1116'
  g.fillRect(0, 0, 256, 64)
  g.fillStyle = '#e8e8e8'
  g.font = 'bold 28px sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText('VR 518 CS', 128, 32)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}
const plateTexture = makePlateTexture()

function makeCar(color, ghost = false) {
  const group = new THREE.Group()
  const paint = new THREE.MeshStandardMaterial({
    color, metalness: 0.55, roughness: 0.38,
    transparent: ghost, opacity: ghost ? 0.35 : 1, depthWrite: !ghost,
  })
  const glass = new THREE.MeshStandardMaterial({
    color: '#0b1a22', metalness: 0.2, roughness: 0.12,
    transparent: ghost, opacity: ghost ? 0.22 : 0.92,
  })
  const dark = new THREE.MeshStandardMaterial({ color: '#10171c', roughness: 0.8, transparent: ghost, opacity: ghost ? 0.3 : 1 })
  const lamp = new THREE.MeshStandardMaterial({ color: '#fff2cf', emissive: '#ffe9b0', emissiveIntensity: ghost ? 0 : 0.8 })
  const tail = new THREE.MeshStandardMaterial({ color: '#8c1410', emissive: '#ff2a1a', emissiveIntensity: 0.25 })

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.62, 4.5), paint)
  body.position.y = 0.72
  group.add(body)
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.26, 1.5), paint)
  hood.position.set(0, 1.0, 1.55)
  group.add(hood)
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.62, 2.2), paint)
  cabin.position.set(0, 1.3, -0.25)
  group.add(cabin)
  // Front wing
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.5), paint)
  wing.position.set(0, 1.12, 0.2)
  group.add(wing)
  // Red LED tail bar
  for (const x of [-0.6, 0.6]) {
    const tb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.12), tail)
    tb.position.set(x, 0.72, -2.2)
    group.add(tb)
  }
  // Quad exhausts
  for (const x of [-0.7, 0.7]) for (const y of [0.28, 0.44]) {
    const ex = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.14), dark)
    ex.position.set(x, y, -2.2)
    group.add(ex)
  }
  // Badges
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.5), tail)
    b.position.set(s * 1.0, 0.75, 0.4)
    group.add(b)
  }
  // Plate
  const plateMat = new THREE.MeshBasicMaterial({ map: plateTexture, side: THREE.DoubleSide })
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.4), plateMat)
  plate.position.set(0, 0.95, 2.26)
  group.add(plate)
  // Interior
  const interior = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.4, 1.8), dark)
  interior.position.set(0, 1.2, -0.2)
  group.add(interior)
  // Droplets and dirt
  for (let i = 0; i < 4; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.06, 4, 4), dark)
    d.position.set((i - 1.5) * 0.5, 1.08 + (i % 2) * 0.03, 1.2 + i * 0.1)
    group.add(d)
  }
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.52, 0.08), glass)
  windshield.position.set(0, 1.32, 0.88)
  windshield.rotation.x = -0.34
  group.add(windshield)
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 1.7), glass)
    side.position.set(s * 0.85, 1.32, -0.28)
    group.add(side)
    for (const z of [1.45, -1.5]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.1), z > 0 ? lamp : tail)
      l.position.set(s * 0.63, 0.82, z * 1.0)
      group.add(l)
    }
  }
  const wheels = []
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.24, 14)
  for (const s of [-1, 1]) {
    for (const z of [1.42, -1.42]) {
      const pivot = new THREE.Group()
      pivot.position.set(s * 0.98, 0.4, z)
      const wheel = new THREE.Mesh(wheelGeo, dark)
      wheel.rotation.z = Math.PI / 2
      pivot.add(wheel)
      group.add(pivot)
      wheels.push(pivot)
    }
  }
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 5.2),
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: ghost ? 0.05 : 0.24, depthWrite: false })
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.015
  group.add(shadow)
  group.userData = { wheels, tail, shadow, paint, glass }
  return group
}

export function createWorld(route, canvas, quality = 'auto', settings={}) {
  if(forceCinema){quality='cinematic';settings={model:settings.model,kind:settings.kind,mapData:settings.mapData}}
  const cityMap=route.city?streetNetwork(settings.mapData):null
  const nilgiri=route.id==='india'
  let profile = graphics(quality,settings)
  let resolution=1,frameSeconds=0,frames=0
  const pixelRatio=()=>Math.min(window.devicePixelRatio||1,profile.pixelCap)*profile.scale*resolution
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true })
  const audit=monitor(renderer)
  renderer.setPixelRatio(pixelRatio())
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.06
  renderer.shadowMap.enabled = profile.shadows
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(57, 1, 0.055, 2600)
  const alpine = route.id === 'italy'
  const skyStyle = alpine ? { ...TIME_SKY.d, bottom:'#c3cfd6',top:'#72889f' } : TIME_SKY[route.time] || TIME_SKY.d
  scene.fog = new THREE.FogExp2(new THREE.Color(skyStyle.bottom), WEATHER.clear.fog)

  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      top: { value: new THREE.Color(alpine ? skyStyle.top : route.colors.top || skyStyle.top) },
      bottom: { value: new THREE.Color(alpine ? skyStyle.bottom : route.colors.bottom || skyStyle.bottom) },
      sunColor: { value: new THREE.Color(route.colors.sun || skyStyle.sun) },
      sunDir: { value: new THREE.Vector3(...skyStyle.dir).normalize() },
      sunPower: { value: skyStyle.power },
    },
    vertexShader: `varying vec3 vDir;
      void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform vec3 sunColor;
      uniform vec3 sunDir; uniform float sunPower; varying vec3 vDir;
      float hash2(vec2 p){return fract(sin(dot(p,vec2(42.17,71.91)))*43215.3);}
      float noise2(vec2 p){
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),
          mix(hash2(i+vec2(0,1)),hash2(i+1.),f.x),f.y);
      }
      float ridge(vec2 p){
        float f=0.;
        for(int i=0;i<6;i++){f+=abs(noise2(p)-.5)*exp2(-float(i));p=p*2.13+7.;}
        return f;
      }
      void main(){
        vec3 d = normalize(vDir);
        float h = smoothstep(-0.22, 0.82, d.y);
        vec3 col = mix(bottom, top, h);
        float g = pow(max(dot(d, normalize(sunDir)), 0.0), 42.0);
        float halo = pow(max(dot(d, normalize(sunDir)), 0.0), 7.0) * 0.16;
        col += sunColor * (g * 1.1 + halo) * sunPower;
        vec2 az=normalize(d.xz+vec2(.00001));
        col*=1.15-.46*ridge(d.xz*2./max(.14,d.y+.2));
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1600, 24, 16), skyMat)
  sky.frustumCulled = false
  scene.add(sky)

  // Procedural overcast environment map. It supplies soft reflections on
  // glass, metal and wet paint without downloading an HDRI at runtime.
  const envScene = new THREE.Scene()
  const envSky = new THREE.Mesh(
    new THREE.SphereGeometry(60, 24, 16),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(skyStyle.bottom).lerp(new THREE.Color(skyStyle.top), 0.62), side: THREE.BackSide, fog: false })
  )
  envScene.add(envSky)
  const envSun = new THREE.Mesh(
    new THREE.SphereGeometry(6, 16, 8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(route.colors.sun || skyStyle.sun), fog: false })
  )
  envSun.position.set(skyStyle.dir[0] * 45, skyStyle.dir[1] * 45, skyStyle.dir[2] * 45)
  envScene.add(envSun)
  const envGround = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 120),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(route.colors.hill).multiplyScalar(0.55), side: THREE.DoubleSide, fog: false })
  )
  envGround.rotation.x = -Math.PI / 2
  envGround.position.y = -12
  envScene.add(envGround)
  const pmrem = new THREE.PMREMGenerator(renderer)
  let envRT = pmrem.fromScene(envScene, 0.035)
  scene.environment = envRT.texture
  envScene.traverse((o) => {
    if (o.geometry) o.geometry.dispose()
    if (o.material) o.material.dispose()
  })
  pmrem.dispose()
  let disposed = false
  const hdrPath='public/assets/hdri/kloppenheim_06_1k.hdr'
  let environment='sky PMREM'
  audit.loading(hdrPath)
  new RGBELoader().load(hdrPath, hdr => {
    if (!disposed) {
      const filter = new THREE.PMREMGenerator(renderer)
      envRT.dispose()
      envRT = filter.fromEquirectangular(hdr)
      scene.environment = envRT.texture
      environment='HDR PMREM'
      audit.loaded(hdrPath)
      filter.dispose()
    }
    hdr.dispose()
  },undefined,e=>audit.error(hdrPath,e,'sky PMREM'))

  // A soft neutral fill keeps the road readable at sunset and in rain without
  // flattening the coloured hemisphere light. Night routes stay intentionally dim.
  const fill = route.time === 'n' ? 0.32 : 0.58 + skyStyle.power * 0.32
  const ambient = new THREE.AmbientLight('#dbe8e6', fill)
  scene.add(ambient)
  const hemi = new THREE.HemisphereLight(new THREE.Color(route.colors.top || skyStyle.top), new THREE.Color(route.colors.hill), skyStyle.power * 1.05)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight(new THREE.Color(route.colors.sun || skyStyle.sun), skyStyle.power * 1.45)
  sun.position.set(skyStyle.dir[0] * 100, skyStyle.dir[1] * 100, skyStyle.dir[2] * 100)
  sun.castShadow = profile.shadows
  const shadowRes = profile.shadowMap || 512
  sun.shadow.mapSize.set(shadowRes, shadowRes)
  sun.shadow.camera.left = -90
  sun.shadow.camera.right = 90
  sun.shadow.camera.top = 90
  sun.shadow.camera.bottom = -90
  sun.shadow.camera.near = 1
  sun.shadow.camera.far = 320
  sun.shadow.bias = -0.00018
  sun.shadow.normalBias = 0.025
  const sunTarget = new THREE.Object3D()
  scene.add(sunTarget)
  sun.target = sunTarget
  scene.add(sun)

  const drivingLine = buildCenterline(route)
  // Extend all rendered strips behind the starting grid without shifting distances.
  const centerline = [{ ...drivingLine[0], s:-24, z:-24 }, ...drivingLine]
  const atDistance = d => sampleAt(drivingLine, d)
  const count = centerline.length
  const textureLoader = new THREE.TextureLoader()
  const maxAnisotropy = Math.min(profile.aniso, renderer.capabilities.getMaxAnisotropy())
  function assetTexture(file, srgb = true) {
    audit.loading(file)
    const tex = textureLoader.load(`public/assets/textures/${file}`,()=>audit.loaded(file),undefined,e=>audit.error(file,e))
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.anisotropy = maxAnisotropy
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }
  const compressor = new KTX2Loader().setTranscoderPath('vendor/addons/libs/basis/').setWorkerLimit(2).detectSupport(renderer)
  function surface(material,name) {
    const apply = tex => {
      if (disposed) { tex.dispose(); return }
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping
      tex.anisotropy = maxAnisotropy
      tex.colorSpace = THREE.SRGBColorSpace
      tex.needsUpdate = true
      material.map.dispose()
      material.map = tex
    }
    const key=name+'.ktx2'
    audit.loading(key)
    compressor.load(`public/assets/textures/${key}`,tex=>{audit.loaded(key);apply(tex)},undefined,e=>{
      if(disposed)return
      audit.error(key,e,name+'.jpg')
      audit.loading(name+'.jpg')
      textureLoader.load(`public/assets/textures/${name}.jpg`,tex=>{audit.loaded(name+'.jpg');apply(tex)},undefined,
        err=>audit.error(name+'.jpg',err,'neutral '+name))
    })
  }
  function neutralMap(){
    const tex = new THREE.DataTexture(new Uint8Array([52,52,52,255]),1,1)
    tex.needsUpdate=true
    return tex
  }
  const asphaltMap = nilgiri||cityMap?assetTexture('asphalt_02_diff_2k.jpg'):neutralMap()
  const asphaltRoughMap = assetTexture('wet.jpg', false)
  const cobbleMap = neutralMap()
  const roadColor = nilgiri?new THREE.Color('#acb2b5'):new THREE.Color(route.colors.road).lerp(new THREE.Color('#697178'), 0.52)
  const white = new THREE.Color('#e8e9e2')
  const gravel = new THREE.Color(route.colors.rock).multiplyScalar(0.8)
  const grass = new THREE.Color(route.colors.grass)
  const hill = new THREE.Color(route.colors.hill)
  const rockC = new THREE.Color(route.colors.rock)
  const waterC = new THREE.Color(route.colors.water)

  // --- Road ribbon -------------------------------------------------------
  const cross = [-W,-W+.24,-W+.25,-W+.39,-W+.4,W-.4,W-.39,W-.25,W-.24,W]
  const crossColor = cross.map(o => Math.abs(o) >= W-.39 && Math.abs(o) <= W-.25 ? white : roadColor)
  const roadPos = new Float32Array(count * cross.length * 3)
  const roadCol = new Float32Array(count * cross.length * 3)
  const roadUv = new Float32Array(count * cross.length * 2)
  const roadIdx = []
  const rngRoad = mulberry32(hashRoute(route.id) ^ 0x1234)
  for (let i = 0; i < count; i++) {
    const s = centerline[i]
    const r = rightOf(s.h)
    const shade = 0.94 + rngRoad() * 0.12
    for (let j = 0; j < cross.length; j++) {
      const o = cross[j]
      const k = (i * cross.length + j) * 3
      roadPos[k] = s.x + r.x * o
      roadPos[k + 1] = s.y + (Math.abs(o) > W ? -0.07 : 0.015)
      roadPos[k + 2] = s.z + r.z * o
      // Edge paint is chipped and patchy; the centre asphalt keeps its shade.
      const wear = crossColor[j] === white ? (nilgiri?3.2:1.6) + rngRoad() * 2 : 1
      const c = crossColor[j].clone().multiplyScalar((j >= 2 && j <= 5 ? shade : 1) * wear)
      roadCol[k] = c.r; roadCol[k + 1] = c.g; roadCol[k + 2] = c.b
      roadUv[(i * cross.length + j) * 2] = o / 5
      roadUv[(i * cross.length + j) * 2 + 1] = s.s / (nilgiri?5:8)
    }
    if (i < count - 1) {
      for (let j = 0; j < cross.length - 1; j++) {
        const a = i * cross.length + j, b = a + 1
        const c = (i + 1) * cross.length + j, d = c + 1
        roadIdx.push(a, c, b, b, c, d)
      }
    }
  }
  const roadGeo = new THREE.BufferGeometry()
  roadGeo.setAttribute('position', new THREE.BufferAttribute(roadPos, 3))
  roadGeo.setAttribute('color', new THREE.BufferAttribute(roadCol, 3))
  roadGeo.setAttribute('uv', new THREE.BufferAttribute(roadUv, 2))
  roadGeo.setIndex(roadIdx)
  roadGeo.computeVertexNormals()
  const roadMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true, map: asphaltMap, roughnessMap: asphaltRoughMap,
    normalMap: assetTexture(nilgiri||cityMap?'asphalt_02_nor_gl_1k.jpg':'tar-n.jpg',false), normalScale:new THREE.Vector2(.38,.38),
    roughness: 0.72, metalness: 0.02, clearcoat: 0.3, clearcoatRoughness: 0.28,
    envMapIntensity: profile.env,
  })
  const roadMesh = new THREE.Mesh(roadGeo, roadMat)
  if(!nilgiri&&!cityMap)surface(roadMat,'tar')
  roadMesh.receiveShadow = true
  scene.add(roadMesh)
  // Project a half-resolution mirror onto the actual curved ribbon. Only the
  // capture plane is flat; it follows the grade at the current axle position.
  const mirror = new Reflector(new THREE.PlaneGeometry(1,1), {textureWidth:768,textureHeight:432,multisample:0})
  const reflection = {value:0}
  const mirrorProjection = {value:new THREE.Matrix4()}
  const baseCompile = roadMat.onBeforeCompile
  const surfaceTime = {value:0}, rainfall = {value:0}
  function shadeRoad() {
    const previous = roadMat.onBeforeCompile
    roadMat.onBeforeCompile = (shader, gl) => {
      previous.call(roadMat,shader,gl)
      shader.uniforms.mirrorMap = mirror.material.uniforms.tDiffuse
      shader.uniforms.projection = mirrorProjection
      shader.uniforms.waterFilm = reflection
      shader.uniforms.surfaceTime = surfaceTime
      shader.uniforms.rainfall = rainfall
      shader.vertexShader = `varying vec3 roadPoint;
      `+shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      roadPoint=position;`)
      shader.fragmentShader = `varying vec3 roadPoint;
        uniform sampler2D mirrorMap; uniform mat4 projection; uniform float waterFilm, surfaceTime, rainfall;
      ` + shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
        float basin=texture2D(roughnessMap,vMapUv*.39+vec2(.21,.73)).g;
        float pool=1.-smoothstep(.22,.41,basin);
        float roughnessFactor=clamp(roughness+.09*(basin-.5)-pool*waterFilm*.14,.22,.94);
      `).replace('#include <opaque_fragment>',`
        float lane=abs(abs(vMapUv.x*5.)-2.63);
        outgoingLight *= 1.-.24*exp(-18.*pow(abs(lane-.82),2.));
        if(waterFilm>0.){
          vec4 q=projection*vec4(roadPoint,1.);
          vec2 uv=q.xy/q.w;
          uv+=mix(.023,.004,pool)*(texture2D(normalMap,vMapUv).xy-.5);
          vec2 cell=roadPoint.xz*3.7;
          float seed=fract(sin(dot(floor(cell),vec2(43.2,78.3)))*1971.);
          vec2 radial=fract(cell)-.5;
          float age=fract(surfaceTime*1.8+seed);
          float ring=length(radial)-age*.48;
          uv+=radial*rainfall*.058*(1.-age)*sin(120.*ring)*exp(-56.*abs(ring));
          vec2 border=min(uv,1.-uv);
          float fade=smoothstep(.0,.07,min(border.x,border.y))*step(.0001,q.w)
            *(1.-smoothstep(12.,64.,length(vViewPosition)));
          float fresnel=.02+.98*pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),5.);
          float spec=waterFilm*fade*(.12+.51*pool)*(.28+.72*fresnel);
          outgoingLight=mix(outgoingLight,texture2D(mirrorMap,uv).rgb,spec);
        }
        #include <opaque_fragment>`)
    }
  }

  // --- Bevelled curbs and cobbled sidewalks -------------------------------
  function buildStrip(offsets, heights, uvScale) {
    const cols = offsets.length
    const pos = new Float32Array(count * cols * 3)
    const uv = new Float32Array(count * cols * 2)
    const idx = []
    for (let i = 0; i < count; i++) {
      const s = centerline[i]
      const r = rightOf(s.h)
      for (let j = 0; j < cols; j++) {
        const o = offsets[j]
        const k = (i * cols + j) * 3
        pos[k] = s.x + r.x * o
        pos[k + 1] = s.y + heights[j]
        pos[k + 2] = s.z + r.z * o
        uv[(i * cols + j) * 2] = j / (cols - 1)
        uv[(i * cols + j) * 2 + 1] = s.s / uvScale
      }
      if (i < count - 1) {
        for (let j = 0; j < cols - 1; j++) {
          const a = i * cols + j, b = a + 1
          const c = (i + 1) * cols + j, d = c + 1
          if (offsets[0] < offsets[1]) idx.push(a, c, b, b, c, d)
          else idx.push(a, b, c, b, d, c)
        }
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    return geo
  }
  const curbMat = new THREE.MeshStandardMaterial({ color: '#b9b7ad', roughness: 0.78, metalness: 0.02 })
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: '#c9c7bd', map: cobbleMap,normalMap:assetTexture('pavers-n.jpg',false),roughness: 0.72 })
  surface(sidewalkMat,'pavers')
  const strips = [[roadGeo,cross.length]]
  for (const side of [-1, 1]) {
    const curb = new THREE.Mesh(buildStrip([W,W+.01,W+.04,W+.16].map(x=>x*side), [.015,.113,.14,.14], 4), curbMat)
    const walk = new THREE.Mesh(buildStrip([side * (W + 0.16), side * (W + 2.6)], [.14,.14], 2.44), sidewalkMat)
    curb.receiveShadow = true
    walk.receiveShadow = true
    scene.add(curb, walk)
    strips.push([curb.geometry,4],[walk.geometry,2])
  }

  // --- Terrain ribbon ----------------------------------------------------
  const highland=['italy','swiss','highlands','norway','yosemite','fuji','hokkaido','sakura'].includes(route.id)
  const tCross = nilgiri?sections:[-190,-100,-42,-22,-12,-W-1.6,W+1.6,10,14,18,22,26,30,36,42,49,56,64,72,80,90,100,124,150,190]
  const tPos = new Float32Array(count * tCross.length * 3)
  const tCol = new Float32Array(count * tCross.length * 3)
  const tIdx = []
  const rngT = mulberry32(hashRoute(route.id) ^ 0xabcd)
  const isWater = WATER_THEMES.has(route.theme)
  for (let i = 0; i < count; i++) {
    const s = centerline[i]
    const r = rightOf(s.h)
    for (let j = 0; j < tCross.length; j++) {
      const o = tCross[j]
      const abs = Math.abs(o)
      const bump = Math.sin(s.s * 0.013 + o * 0.041) * 1.2 + Math.sin(s.s * 0.0041 - o * 0.017) * 2.1
      // Positive drop means the ground sits below the road ribbon. The old
      // negative value raised the terrain over the asphalt and hid it.
      const drop = abs < W + 2 ? 0.12 : Math.min(7, (abs - W) * 0.024)
      const k = (i * tCross.length + j) * 3
      tPos[k] = s.x + r.x * o
      tPos[k + 1] = s.y + (nilgiri?elevation(s.s,o):highland?hillside(s.s,o,isWater):-drop+(abs>W+2?bump*(.35+abs/220):0))
      tPos[k + 2] = s.z + r.z * o
      let c
      if(nilgiri)c=new THREE.Color().setScalar(.84+rngT()*.32)
      else if (isWater && o <= -42) c = waterC.clone().lerp(rockC, 0.08)
      else c = (abs > 100 ? rockC : abs > 42 ? hill : grass).clone().multiplyScalar(0.86 + rngT() * 0.26)
      tCol[k] = c.r; tCol[k + 1] = c.g; tCol[k + 2] = c.b
    }
    if (i < count - 1) {
      for (let j = 0; j < tCross.length - 1; j++) {
        const a = i * tCross.length + j, b = a + 1
        const c = (i + 1) * tCross.length + j, d = c + 1
        tIdx.push(a, c, b, b, c, d)
      }
    }
  }
  const tGeo = new THREE.BufferGeometry()
  tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3))
  tGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3))
  tGeo.setIndex(tIdx)
  tGeo.computeVertexNormals()
  const terrainUV = new Float32Array(tPos.length/3*2)
  for(let i=0;i<tPos.length/3;i++){
    terrainUV[2*i]=tPos[i*3]/6
    terrainUV[2*i+1]=tPos[i*3+2]/6
  }
  tGeo.setAttribute('uv',new THREE.BufferAttribute(terrainUV,2))
  const terrainMesh = new THREE.Mesh(tGeo, new THREE.MeshStandardMaterial({ vertexColors: true,
    bumpMap:asphaltRoughMap,bumpScale:.1,roughness: 1, side: THREE.DoubleSide }))
  const estate=nilgiri?plantation(scene,terrainMesh,atDistance,assetTexture):null
  terrainMesh.receiveShadow = true
  scene.add(terrainMesh)
  strips.push([tGeo,tCross.length])

  // --- Mountains and lake ------------------------------------------------
  const dummy = new THREE.Object3D()
  const isWaterScene = WATER_THEMES.has(route.theme)
  const rngLand = mulberry32(hashRoute(route.id) ^ 0x9c31)
  const mountain=highland ? peak(!profile.terrain) : new THREE.Group()
  if(highland)scene.add(mountain)
  const forest=highland?woodland(scene,atDistance,isWater,assetTexture('copse.png')):null

  if (isWaterScene) {
    const lakeMat = new THREE.MeshStandardMaterial({
      color: '#2f7d8c', roughness: 0.1, metalness: 0.2, envMapIntensity: profile.env,
    })
    const lake = new THREE.Mesh(buildStrip([-186,-14],[-1.26,-1.26],20), lakeMat)
    strips.push([lake.geometry,2])
    scene.add(lake)
  }

  const pineCount = highland||nilgiri?0:profile.density*40
  const pineGeo = pineGeometry()
  const pineMat = new THREE.MeshStandardMaterial({ color: '#2e5d3a', roughness: 0.9 })
  const pines = new THREE.InstancedMesh(pineGeo, pineMat, pineCount)
  for (let i = 0; i < pineCount; i++) {
    const p = atDistance(145 + rngLand()*220)
    const r = rightOf(p.h), off = (i%2 ? -1 : 1)*(11 + rngLand()*62)
    const scale=1+rngLand()*1.9
    dummy.scale.setScalar(scale)
    dummy.position.set(p.x + r.x*off, p.y + scale*1.4, p.z + r.z*off)
    dummy.rotation.set(0, rngLand() * Math.PI * 2, 0)
    dummy.updateMatrix()
    pines.setMatrixAt(i, dummy.matrix)
  }
  pines.instanceMatrix.needsUpdate = true
  pines.frustumCulled = true
  if(!highland&&!nilgiri)scene.add(pines)
  else {pines.dispose();pineMat.dispose()}
  dummy.scale.setScalar(1)

  scene.fog.color.set('#9aa7b0')
  scene.fog.density = isWaterScene ? 0.0032 : 0.0009

  // --- Centre dashes -----------------------------------------------------
  const dashCount = Math.floor(ROUTE_KM * 1000 / 16)
  const dash = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.16, 0.02, 4.2),
    new THREE.MeshStandardMaterial({ color: '#e6e4d8', roughness: 0.72, metalness: 0.01 }), dashCount
  )
  const markColor = new THREE.Color()
  for (let i = 0; i < dashCount; i++) {
    const s = atDistance(i * 16 + 8)
    dummy.position.set(s.x, s.y + 0.035, s.z)
    dummy.rotation.set(-Math.atan((atDistance(s.s+2).y-atDistance(s.s-2).y)/4), s.h, 0,'YXZ')
    dummy.updateMatrix()
    dash.setMatrixAt(i, dummy.matrix)
    const fade = rngRoad() < 0.16 ? 0.28 : 0.65 + rngRoad() * 0.35
    dash.setColorAt(i, markColor.setScalar(fade))
  }
  dash.instanceMatrix.needsUpdate = true
  if (dash.instanceColor) dash.instanceColor.needsUpdate = true
  dash.frustumCulled = false
  scene.add(dash)

  // --- Rain puddles and windblown leaves ---------------------------------
  const rngW = mulberry32(hashRoute(route.id) ^ 0x7f31)
  const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0))
  const yawQ = new THREE.Quaternion()
  const yAxis = new THREE.Vector3(0, 1, 0)

  const leafPalette = ['#8d5a2b', '#b67b36', '#6f4a29', '#c09145', '#4e5a33']
  const leafMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, side: THREE.DoubleSide })
  const leafCount = quality === 'lite' ? 180 : 760
  const leaves = new THREE.InstancedMesh(new THREE.CircleGeometry(0.12, 5), leafMat, leafCount)
  const leafColor = new THREE.Color()
  for (let i = 0; i < leafCount; i++) {
    const s = atDistance(i < 150 ? rngW()*90 : 20 + rngW() * (ROUTE_KM * 1000 - 40))
    const r = rightOf(s.h)
    const lateral = (rngW() < 0.5 ? -1 : 1) * W * (0.4 + rngW() * 0.72)
    dummy.position.set(s.x + r.x * lateral, s.y + (Math.abs(lateral) > W ? 0.15 : 0.029), s.z + r.z * lateral)
    yawQ.setFromAxisAngle(yAxis, rngW() * Math.PI * 2)
    dummy.quaternion.copy(yawQ.multiply(flat))
    dummy.scale.set(0.55 + rngW() * 0.9, 0.8 + rngW() * 0.7, 1)
    dummy.updateMatrix()
    leaves.setMatrixAt(i, dummy.matrix)
    leaves.setColorAt(i, leafColor.set(leafPalette[Math.floor(rngW() * leafPalette.length)]))
  }
  leaves.instanceMatrix.needsUpdate = true
  if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true
  leaves.frustumCulled = false
  scene.add(leaves)

  // --- Guardrails on the tighter bends -----------------------------------
  const railSites = []
  for (let i = 6; i < count - 6; i += 2) {
    const s = centerline[i]
    if (Math.abs(s.k) < 0.0042) continue
    const r = rightOf(s.h)
    for (const side of [-1, 1]) {
      railSites.push({ x: s.x + r.x * side * (W + 0.95), y: s.y + 0.52, z: s.z + r.z * side * (W + 0.95), h: s.h })
    }
  }
  const rail = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.1, 0.24, 8.4),
    new THREE.MeshStandardMaterial({ color: '#b9bec0', metalness: 0.6, roughness: 0.5 }), railSites.length
  )
  railSites.forEach((p, i) => {
    dummy.position.set(p.x, p.y, p.z)
    dummy.rotation.set(0, p.h, 0)
    dummy.scale.set(1, 1, 1)
    dummy.updateMatrix()
    rail.setMatrixAt(i, dummy.matrix)
  })
  rail.instanceMatrix.needsUpdate = true
  rail.frustumCulled = false
  if(!nilgiri)scene.add(rail)

  // --- Roadside scenery --------------------------------------------------
  const rngS = mulberry32(hashRoute(route.id) ^ 0x51a7)
  const treeColor = new THREE.Color(route.colors.tree)
  const conifer = new THREE.InstancedMesh(
    pineGeo,
    new THREE.MeshStandardMaterial({ color: treeColor, roughness: 0.9, flatShading: true }), 700
  )
  const broadleaf = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1.9, 0),
    new THREE.MeshStandardMaterial({ color: treeColor.clone().multiplyScalar(1.14), roughness: 0.9, flatShading: true }), 500
  )
  const rocks = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1.1, 0),
    new THREE.MeshStandardMaterial({ color: rockC, roughness: 1, flatShading: true }), 500
  )
  const countC = { conifer: 0, broadleaf: 0, rocks: 0 }
  for (let s = 30; !highland && !nilgiri && s < ROUTE_KM * 1000 - 30; s += 14) {
    if (rngS() < 0.28) continue
    const p = atDistance(s)
    const r = rightOf(p.h)
    const side = rngS() < 0.5 ? -1 : 1
    const off = side * (W + 5 + Math.pow(rngS(), 1.7) * 78)
    const x = p.x + r.x * off
    const z = p.z + r.z * off
    const bump = Math.sin(s * 0.013 + off * 0.041) * 1.2 + Math.sin(s * 0.0041 - off * 0.017) * 2.1
    const drop = Math.min(7, (Math.abs(off) - W) * 0.024)
    const y = p.y - drop + bump * (0.35 + Math.abs(off) / 220) - 0.2
    const roll = rngS()
    if (isWater && Math.abs(off) > 40 && roll > 0.65) continue
    const scale = 0.65 + rngS() * 1.5
    if (route.theme === 'mesa' || route.theme === 'salt' || route.theme === 'canyon' || roll > 0.74) {
      if (countC.rocks < 500) {
        dummy.position.set(x, y + scale * 0.4, z)
        dummy.rotation.set(rngS(), rngS() * 6.28, rngS() * 0.3)
        dummy.scale.set(scale * 1.3, scale, scale * 1.2)
        dummy.updateMatrix()
        rocks.setMatrixAt(countC.rocks++, dummy.matrix)
      }
    } else if (roll < 0.46) {
      if (countC.conifer < 700) {
        dummy.position.set(x, y + scale * 2.1, z)
        dummy.rotation.set(0, rngS() * 6.28, 0)
        dummy.scale.set(scale, scale, scale)
        dummy.updateMatrix()
        conifer.setMatrixAt(countC.conifer++, dummy.matrix)
      }
    } else if (roll < 0.7) {
      if (countC.broadleaf < 500) {
        dummy.position.set(x, y + scale * 1.6, z)
        dummy.rotation.set(0, rngS() * 6.28, 0)
        dummy.scale.set(scale, scale * (0.8 + rngS() * 0.5), scale)
        dummy.updateMatrix()
        broadleaf.setMatrixAt(countC.broadleaf++, dummy.matrix)
      }
    }
  }
  for (const [mesh, n] of [[conifer, countC.conifer], [broadleaf, countC.broadleaf], [rocks, countC.rocks]]) {
    mesh.count = n
    mesh.instanceMatrix.needsUpdate = true
    mesh.frustumCulled = true
    scene.add(mesh)
  }

  // --- Chevron warning signs --------------------------------------------
  const signSites = []
  for (let i = 20; i < count - 20; i += 8) {
    if (Math.abs(centerline[i].k) < 0.0055) continue
    const s = centerline[i]
    const r = rightOf(s.h)
    const side = s.k > 0 ? -1 : 1
    signSites.push({ x: s.x + r.x * side * (W + 1.2), y: s.y + 1.5, z: s.z + r.z * side * (W + 1.2), h: s.h })
  }
  const signs = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1.6, 1.6),
    new THREE.MeshBasicMaterial({ map: chevronTexture(), side: THREE.DoubleSide }), signSites.length
  )
  signSites.forEach((p, i) => {
    dummy.position.set(p.x, p.y, p.z)
    dummy.rotation.set(0, p.h + Math.PI, 0)
    dummy.scale.set(1, 1, 1)
    dummy.updateMatrix()
    signs.setMatrixAt(i, dummy.matrix)
  })
  signs.instanceMatrix.needsUpdate = true
  signs.frustumCulled = false
  scene.add(signs)

  // --- Town facades and gate ---------------------------------------------
  const town = alpine ? createTown(route, drivingLine, quality) : []
  for (const g of town) scene.add(g)
  if(cityMap){
    // The planar reflector still uses the road mesh, but the baked junction
    // surface replaces the one-dimensional course strips.
    for(const obj of scene.children)if(obj.isMesh&&obj!==sky&&obj!==roadMesh)obj.visible=false
  }
  const city = cityMap?delhiScene(settings.mapData,cityMap,roadMesh,assetTexture):createDistricts(route,atDistance,quality==='lite',estate,assetTexture)
  scene.add(city.root)

  // --- Car and ghost -----------------------------------------------------
  const bike=settings.kind==='bike',truck=settings.kind==='truck'
  const car = bike||truck ? utilityVehicle(settings.model,settings.kind) : sportCar('#61798f', lettering('VR 518 CS',true),settings.model)
  car.name=(settings.kind||'Verona')+' / '+(settings.model||'stock')
  scene.add(car)
  const headlamp=new THREE.SpotLight(0xfff3db,0,82,.48,.65,1.65)
  headlamp.position.set(0,.68,2.35)
  headlamp.target.position.set(0,0,23)
  // Reflection captures hide the body, but must keep the same light count.
  scene.add(headlamp,headlamp.target)
  let tour
  audit.loading('tour.mesh.gz')
  const ready=loadTour(scene,car,route,atDistance,W,()=>disposed)
    .then(kit=>{tour=kit;audit.loaded('tour.mesh.gz')})
    .catch(err=>audit.error('tour.mesh.gz',err,'procedural wheels'))
  async function warmup(state){
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    const deadline=performance.now()+5000
    while(!disposed && audit.report().pending.length && performance.now()<deadline)await frame()
    // Exercise the real render targets and all six probe directions without
    // advancing the car, traffic clock or trial timer.
    for(let i=0;i<(profile.mirror?6:1);i++){
      await frame()
      if(disposed)return
      update(state,0)
      if(i===0){
        impactFX.group.visible=true
        spray.visible=true
        try { renderFrame() } finally {
          impactFX.group.visible=false
          spray.visible=false
        }
      }
    }
    await frame()
  }
  const ghost = makeCar('#7fe3ff', true)
  ghost.visible = false
  scene.add(ghost)
  if(alpine) for(const [distance,offset] of [[5.5,4.39],[59,-4.39]]){
    const p=atDistance(distance),r=rightOf(p.h)
    const parked=streetCar(offset>0)
    parked.position.set(p.x+r.x*offset,p.y+.025,p.z+r.z*offset)
    parked.rotation.y=p.h+Math.PI
    scene.add(parked)
  }

  const walk=walkers(scene,atDistance,estate,cityMap,car,audit,()=>disposed)
  const traffic = cityMap?cityTraffic(cityMap,settings.traffic,settings.kind):createTraffic(route,atDistance,settings.traffic||'normal',settings.kind)
  scene.add(traffic.group)

  // --- Weather particles -------------------------------------------------
  const particleMax = quality === 'lite' ? 300 : 900
  const pPos = new Float32Array(particleMax * 3)
  const pSpeed = new Float32Array(particleMax)
  for (let i = 0; i < particleMax; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 60
    pPos[i * 3 + 1] = Math.random() * 30
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 60
    pSpeed[i] = 12 + Math.random() * 18
  }
  const pGeo = new THREE.BufferGeometry()
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3))
  const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({
    color: '#e8f4ff', size: 0.14, transparent: true, opacity: 0.55, depthWrite: false, sizeAttenuation: true,
  }))
  particles.frustumCulled = false
  scene.add(particles)
  const sprayGeo=new THREE.BufferGeometry()
  const mistPoints=new THREE.BufferAttribute(new Float32Array(216*3),3)
  sprayGeo.setAttribute('position',mistPoints)
  const spray=new THREE.Points(sprayGeo,new THREE.PointsMaterial({
    color:0xc2cbd1,size:.048,transparent:true,depthWrite:false
  }))
  spray.frustumCulled=false
  car.add(spray)

  // Shadows and image-based lighting are applied once the whole scene exists.
  scene.traverse((o) => {
    if (!o.isMesh) return
    const mats = Array.isArray(o.material) ? o.material : [o.material]
    const decorative = mats.some((m) => m && (m.isMeshBasicMaterial || m.isShaderMaterial || m.isPointsMaterial || m.transparent))
    o.castShadow = !o.userData.backdrop && o.parent !== mountain && o !== mountain && o !== sky && o !== roadMesh && o !== terrainMesh && !decorative
    o.receiveShadow = o !== sky && !decorative
    for (const m of mats) {
      if (m && (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial)) m.envMapIntensity = profile.env
    }
  })

  let cascades
  function configureShadows() {
    if (cascades) {
      cascades.lights.forEach(light => light.shadow.dispose())
      cascades.remove()
      cascades.dispose()
      cascades = null
    }
    if (!profile.csm) { scene.add(sun); return }
    scene.remove(sun)
    cascades = new CSM({camera,parent:scene,cascades:2,maxFar:180,shadowMapSize:profile.shadowSize,
      lightDirection:new THREE.Vector3(...skyStyle.dir).normalize().negate(),lightIntensity:sun.intensity})
    const materials = new Set()
    scene.traverse(o => { if (o.material?.isMeshStandardMaterial) materials.add(o.material) })
    materials.forEach(m => cascades.setupMaterial(m))
  }
  configureShadows()
  estate?.bind()
  shadeRoad()
  const reflections=bodyReflections(renderer,scene,car)
  reflections.bind()
  // --- Post-processing ----------------------------------------------------
  const initialW = Math.max(1, canvas.clientWidth || window.innerWidth || 1280)
  const initialH = Math.max(1, canvas.clientHeight || window.innerHeight || 720)
  const composer = new EffectComposer(renderer)
  composer.setPixelRatio(renderer.getPixelRatio())
  const renderPass = new RenderPass(scene, camera)
  const ssaoPass = new SSAOPass(scene, camera, initialW, initialH, profile.ssaoKernel || 8)
  const resizeAO = ssaoPass.setSize.bind(ssaoPass)
  ssaoPass.setSize = (w,h) => resizeAO(Math.ceil(w/2),Math.ceil(h/2))
  ssaoPass.kernelRadius = 8
  ssaoPass.minDistance = 0.002
  ssaoPass.maxDistance = 0.11
  // The sky dome and rain would otherwise be reinterpreted as depth surfaces.
  const ssaoRender = ssaoPass.render.bind(ssaoPass)
  ssaoPass.render = (...args) => {
    const wasSky = sky.visible
    const wasRain = particles.visible
    const wasGhost = ghost.visible
    sky.visible = false
    particles.visible = false
    ghost.visible = false
    if(estate)for(const card of estate.cards)card.visible=false
    ssaoRender(...args)
    if(estate)for(const card of estate.cards)card.visible=true
    sky.visible = wasSky
    particles.visible = wasRain
    ghost.visible = wasGhost
  }
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(initialW, initialH), 0.24, 0.55, 0.86)
  const filmPass = new ShaderPass(AtmosphereShader)
  // Reuse the AO pass depth instead of drawing the whole scene a third time.
  filmPass.uniforms.depthMap.value = ssaoPass.normalRenderTarget.depthTexture
  const outputPass = new OutputPass()
  const smaaPass = new SMAAPass(initialW, initialH)
  composer.addPass(renderPass)
  composer.addPass(ssaoPass)
  filmPass.uniforms.focusBlur.value = profile.dof ? .85 : 0
  composer.addPass(bloomPass)
  composer.addPass(filmPass)
  composer.addPass(outputPass)
  composer.addPass(smaaPass)
  ssaoPass.enabled = profile.ssao
  bloomPass.enabled = profile.bloom
  filmPass.enabled = profile.film
  smaaPass.enabled = profile.smaa

  let mirrorFrame=0
  function diagnostics(){
    const shadow=cascades?.lights[0].shadow||sun.shadow
    return {...audit.report(),quality,dynamic:profile.dynamic,aniso:roadMat.map.anisotropy,
      models:tour?.modelCount||0,vehicle:car.name,environment,
      terrain:cityMap?'Paharganj street grid':terrainMesh.name||route.theme+' ribbon',
      lod:`wheels ${tour?.lod||'base'} · ${cityMap?cityMap.segments.length+' street segments':(estate?.lod||'scatter')+' · road '+roadGeo.drawRange.count/54*STEP+'m'}`,
      shadows:renderer.shadowMap.enabled?`${cascades?.lights.length||1}×${shadow.mapSize.x} PCF soft`:'shadows off',
      reflections:profile.mirror?`cube${reflection.value>.01?' + planar':''}`:'IBL only',
      passes:profile.composer?composer.passes.filter(p=>p.enabled).map(p=>p===filmPass?(filmPass.uniforms.focusBlur.value?'Film+DOF':'Film'):p.constructor.name):['direct ACES']}
  }
  function renderFrame() {
    audit.begin()
    reflection.value = profile.mirror ? damp : 0
    reflections.update(profile.mirror)
    if (reflection.value>.01 && mirrorFrame++%profile.interval===0) {
      const grade = atDistance(lastDistance+4).y - carPos.y + .02
      mirror.position.copy(carPos)
      mirror.rotation.set(-Math.PI/2-Math.atan(grade/4),car.rotation.y,0,'YXZ')
      mirror.updateMatrixWorld()
      camera.updateMatrixWorld()
      roadMesh.visible = false
      mirror.onBeforeRender(renderer,scene,camera)
      mirrorProjection.value.copy(mirror.matrixWorld).invert().premultiply(mirror.material.uniforms.textureMatrix.value)
      roadMesh.visible = true
    }
    renderer.shadowMap.needsUpdate = profile.shadows
    if (profile.composer) {
      filmPass.uniforms.time.value = filmTime
      composer.render()
    } else {
      renderer.render(scene, camera)
    }
    audit.end(diagnostics)
  }

  // --- State -------------------------------------------------------------
  let currentWeather = route.weather === 'route' ? 'clear' : route.weather
  let fogTarget = WEATHER[currentWeather]?.fog ?? 0.00055
  let rainTarget = WEATHER[currentWeather]?.rain ?? 0
  let wetTarget = WETNESS[currentWeather] ?? 0.32
  let damp=wetTarget, night=0, firstLight=true
  const dayTop=skyMat.uniforms.top.value.clone(),dayBottom=skyMat.uniforms.bottom.value.clone()
  const lightColor=new THREE.Color(),skyColor=new THREE.Color(),sunDirection=new THREE.Vector3()
  const illuminated=new Set()
  scene.traverse(o=>{if(o.material?.isMeshStandardMaterial)illuminated.add(o.material)})
  function lightScene(dt){
    const blend=firstLight?1:1-Math.exp(-dt*.85)
    const hour=TIME_SKY[hours[currentWeather]]
    const sky=hour||skyStyle
    const cloud=currentWeather==='overcast'?1:currentWeather==='fog'||currentWeather==='mist'?.8:rainTarget*.84
    const u=skyMat.uniforms
    night+=((hour===TIME_SKY.n||sky===TIME_SKY.n?1:0)-night)*blend
    rainfall.value+=(rainTarget-rainfall.value)*blend
    damp+=(wetTarget-damp)*(firstLight?1:1-Math.exp(-dt*(damp<wetTarget?.68:.19)))
    firstLight=false
    surfaceTime.value=filmTime
    u.top.value.lerp(skyColor.set(hour?hour.top:dayTop).lerp(lightColor.set('#667482'),cloud),blend)
    u.bottom.value.lerp(skyColor.set(hour?hour.bottom:dayBottom).lerp(lightColor.set('#bbc6ca'),cloud),blend)
    scene.fog.color.copy(u.bottom.value)
    u.sunColor.value.lerp(lightColor.set(sky.sun),blend)
    u.sunDir.value.lerp(sunDirection.set(...sky.dir).normalize(),blend).normalize()
    u.sunPower.value+=(sky.power*(1-cloud*.82)-u.sunPower.value)*blend
    ambient.intensity+=((nilgiri||cityMap?.23:.63)*(1-.89*night)-ambient.intensity)*blend
    hemi.color.copy(u.bottom.value)
    hemi.intensity+=(sky.power*.82-hemi.intensity)*blend
    sun.color.copy(u.sunColor.value)
    sun.intensity=u.sunPower.value*(nilgiri||cityMap?2.85:1.55)
    sun.position.copy(carPos).addScaledVector(u.sunDir.value,120)
    if(cascades){
      cascades.lightDirection.copy(u.sunDir.value).negate()
      for(const light of cascades.lights){
        light.color.copy(sun.color)
        light.intensity=sun.intensity
      }
    }
    for(const mat of illuminated){
      const strength=mat===car.userData.paint?1.14:mat===car.userData.glass?1.37:profile.env
      mat.envMapIntensity=strength*(1-.83*night-.24*cloud)
    }
    headlamp.intensity=night*310+rainfall.value*56
    car.userData.glass.bumpScale=.0014*damp
    car.userData.paint.clearcoatRoughness=.06-.035*damp
  }
  scene.fog.density = fogTarget
  let cameraMode = 0
  const cameraModes = [
    { back: 5.15, up: 1.64, look: 10, fov: 55 },
    { back: 4.48, up: 1.37, look: 9, fov: 56 },
    { back: -.98, up: 1.11, look: 16, fov: 71 },
    { back: .18, up: 1.14, look: 15, fov: 74 },
    { back: -2.36, up: .46, look: 17, fov: 73 },
    { back: 4.75, up: 1.13, look: 0, fov: 43 },
    { back: 0, up: 1.24, look: 0, fov: 44 },
    { back: 12, up: 8.7, look: 6, fov: 52 },
    { back: 5.3, up: 1.15, look: 0, fov: 42 },
    { back: 5, up: 1.7, look: 0, fov: 50 },
  ]
  const cameraNames=['Chase','Close chase','Hood','Cockpit','Bumper','Orbit','Roadside','Drone','Photo','Director']
  let shot=-1,photoAngle=.72
  let snapCamera = true
  if(truck){
    for(const i of [0,1,5,8]){cameraModes[i].back*=1.95;cameraModes[i].up+=2.85}
    Object.assign(cameraModes[2],{back:-3.5,up:2.85})
    Object.assign(cameraModes[3],{back:-2.2,up:2.28})
    cameraModes[4].back=-3.6
  }
  if(bike){
    cameraModes[0].back=4
    Object.assign(cameraModes[3],{back:-.35,up:1.47})
  }
  const carPos = new THREE.Vector3()
  const desired = new THREE.Vector3()
  const target = new THREE.Vector3()
  let wheelSpin = 0
  let lastDistance = 0
  let filmTime = 0

  function resize() {
    const w = Math.max(1, canvas.clientWidth || canvas.width || 1280)
    const h = Math.max(1, canvas.clientHeight || canvas.height || 720)
    renderer.setSize(w, h, false)
    composer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    cascades?.updateFrustums()
  }
  resize()

  function setWeather(name) {
    currentWeather = name
    fogTarget = WEATHER[name]?.fog ?? 0.00055
    rainTarget = WEATHER[name]?.rain ?? 0
    wetTarget = alpine&&name==='clear'?.58:WETNESS[name] ?? 0.32
  }

  function setCarColor(hex) {
    car.userData.paint.color.set(hex)
    car.userData.paint.sheenColor.set(hex).lerp(new THREE.Color(0xffffff), .45)
  }

  function setQuality(name) {
    quality=forceCinema?'cinematic':name
    name=quality
    const next = graphics(name,settings)
    const shadowRes = next.shadowMap || 512
    if (shadowRes !== (profile.shadowMap || 512)) {
      sun.shadow.mapSize.set(shadowRes, shadowRes)
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null }
    }
    profile = { ...next }
    roadMat.onBeforeCompile = baseCompile
    configureShadows()
    estate?.bind()
    shadeRoad()
    reflections.bind()
    filmPass.uniforms.focusBlur.value = profile.dof ? .85 : 0
    resolution=1
    renderer.setPixelRatio(pixelRatio())
    renderer.shadowMap.enabled = profile.shadows
    sun.castShadow = profile.shadows
    ssaoPass.enabled = profile.ssao
    bloomPass.enabled = profile.bloom
    filmPass.enabled = profile.film
    smaaPass.enabled = profile.smaa
    scene.traverse((o) => {
      if (!o.isMesh) return
      const mats = Array.isArray(o.material) ? o.material : [o.material]
      for (const m of mats) {
        if (m && (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial)
          && m !== car.userData.paint && m !== car.userData.glass) m.envMapIntensity = profile.env
      }
    })
    composer.setPixelRatio(renderer.getPixelRatio())
    resize()
  }

  function setCameraMode(i) {
    cameraMode = ((i % cameraModes.length) + cameraModes.length) % cameraModes.length
    snapCamera = true
    mirrorFrame=0
    return cameraMode
  }

  function update(st, dt) {
    if(profile.dynamic&&dt>0&&dt<=.05&&st.speed>1){
      frames++
      frameSeconds+=dt
      if(frameSeconds>=2){
        const fps=frames/frameSeconds
        const next=THREE.MathUtils.clamp(resolution+(fps<52?-.14:fps>57?.04:0),.55,1)
        if(Math.abs(next-resolution)>.01){
          resolution=next
          renderer.setPixelRatio(pixelRatio())
          composer.setPixelRatio(renderer.getPixelRatio())
        }
        frames=frameSeconds=0
      }
    }
    filmTime += dt
    lastDistance = st.d
    city.update(st.city||st.d)
    estate?.update(st.d,profile.density,filmTime)
    forest?.(st.d,profile.density)
    traffic.update(st)
    walk(st)
    // Each ribbon is ordered by spline sample, with six indices per quad.
    // A full hairpin can fold the *underside* of the next ridge over the
    // current valley. Clip ribbons in road metres, even at the starting grid.
    const first=Math.max(0,Math.floor(st.d/STEP)-18)
    const end=Math.min(count-1,Math.floor(st.d/STEP)+profile.ahead)
    if(!cityMap)for(const [geo,cols] of strips) geo.setDrawRange(first*(cols-1)*6,(end-first)*(cols-1)*6)
    for(const block of town) {
      const detail = block.userData.detailAt
      block.visible = (!alpine || st.d < 480) && (detail===undefined || Math.abs(st.d-detail)<(profile.composer?85:50))
    }
    particles.visible = profile.particles && rainfall.value > .02
    const p = st.city?{...st.city,y:0}:atDistance(st.d)
    const r = rightOf(p.h)
    carPos.set(p.x + r.x * st.lateral, p.y + 0.02, p.z + r.z * st.lateral)
    const heading = p.h + st.headingError
    car.position.copy(carPos)
    car.rotation.set(0, heading, 0,'YXZ')
    car.rotation.z = -st.steer * (bike?.42*Math.min(1,st.speed/12):.035)
    const slope=cityMap?0:Math.atan((atDistance(st.d+2).y-atDistance(st.d-2).y)/4)
    const dive=st.braking ? Math.min(.018,st.speed*.002) : -Number(st.throttle)*.009
    car.rotation.x = -slope+dive
    headlamp.position.set(0,truck?1.15:.68,truck?3.45:bike?1:2.35).applyQuaternion(car.quaternion).add(carPos)
    headlamp.target.position.set(0,0,23).applyQuaternion(car.quaternion).add(carPos)
    car.userData.tail.emissiveIntensity = st.braking ? 8 : 2.15
    car.userData.steering.rotation.z=st.steer*1.7
    car.userData.dials[0].rotation.z=-.72+st.speed*.069
    car.userData.dials[1].rotation.z=.1+(st.speed%14)*.24
    spray.visible=profile.particles&&damp>.52&&st.speed>6
    if(spray.visible){
      spray.material.opacity=.26*damp*Math.min(1,st.speed/27)
      for(let i=0;i<mistPoints.count;i++){
        const age=(filmTime*2.8+i*.618034)%1
        mistPoints.setXYZ(i,(i%2?1:-1)*(.94+age*.38*Math.sin(i*7)),
          .08+age*(1-age)*(.7+.63*Math.cos(i*2)),-1.76-age*2.6)
      }
      mistPoints.needsUpdate=true
    }
    car.userData.indicators.forEach((lamp,i)=>{
      lamp.visible=st.steer*(i?1:-1)>.65&&st.elapsed%1<.52
    })
    wheelSpin += (st.reverse?-1:1)*st.speed * dt / (truck?.5:bike?.33:.38)
    for (const w of car.userData.wheels) {
      w.rotation.set(wheelSpin,w.position.z>0?st.steer*(truck?.17:.32):0,0,'YXZ')
      w.position.y=(w.userData.baseY??.37)+dive*w.position.z-car.rotation.z*w.position.x
    }
    tour?.update(st.d,profile.vehicle)
    car.userData.shadow.material.opacity = .81
    car.userData.shadow.rotation.set(-Math.PI/2-dive,0,car.rotation.z,'XYZ')
    if (profile.shadows) {
      sun.position.set(carPos.x + skyStyle.dir[0] * 120, carPos.y + skyStyle.dir[1] * 120, carPos.z + skyStyle.dir[2] * 120)
      sunTarget.position.copy(carPos)
      sunTarget.updateMatrixWorld()
    }

    if (st.ghost) {
      const gp = atDistance(st.ghost.d)
      const gr = rightOf(gp.h)
      ghost.visible = st.ghost.active
      ghost.position.set(gp.x + gr.x * st.ghost.lateral, gp.y + 0.03, gp.z + gr.z * st.ghost.lateral)
      ghost.rotation.y = gp.h + (st.ghost.headingError || 0)
    } else ghost.visible = false

    lightScene(dt)
    const view=cameraMode===9?[5,1,6,7,2,0][Math.floor(filmTime/6)%6]:cameraMode
    if(view!==shot){snapCamera=true;shot=view}
    const mode = cameraModes[view]
    car.userData.roof.visible=view!==3
    car.userData.cockpit.visible=view===3
    const impactKick = Math.max(0, hitShake) * (profile.shake > 0 ? 1 : 0)
    const speedFov = Math.min(cameraMode === 0 ? 7 : 9, st.speed * 0.09)
    camera.fov += (mode.fov + speedFov + impactKick * 7 - camera.fov) * (snapCamera ? 1 : Math.min(1, dt * (impactKick > .05 ? 14 : 4)))
    camera.updateProjectionMatrix()
    const fx = Math.sin(heading), fz = Math.cos(heading)
    const portrait=view<2?Math.max(0,Math.min(1.25,1/camera.aspect-1)):0
    const chaseBack=mode.back+portrait*(bike?.75:truck?2.7:1.95)
    desired.set(carPos.x - fx * chaseBack, carPos.y + mode.up+portrait*.86, carPos.z - fz * chaseBack)
    if (impactKick > .001) {
      // Pull back slightly so both cars and the contact point stay in frame.
      desired.x -= fx * mode.back * .26 * impactKick
      desired.z -= fz * mode.back * .26 * impactKick
      desired.y += .62 * impactKick
    }
    if (profile.shake > 0 && st.speed > 3) {
      const amp = profile.shake * Math.min(0.085, st.speed * 0.0015) * (st.offroad ? 2.2 : 1)
      desired.x += Math.sin(filmTime * 17) * amp
      desired.y += Math.cos(filmTime * 13) * amp * 0.6
    }
    const mounted=view>=2&&view<=4
    const lateral=view===3&&!bike?.335*car.scale.x:0
    if(view===3)desired.y+=mode.up*(car.scale.y-1)
    desired.x+=fz*lateral
    desired.z-=fx*lateral
    desired.y-=slope*chaseBack
    target.set(carPos.x+fx*mode.look+fz*lateral,carPos.y+(mounted?mode.up-.38:view<2?.18:.74)+slope*mode.look,carPos.z+fz*mode.look-fx*lateral)
    if(view===3)target.y+=mode.up*(car.scale.y-1)
    if(truck&&!mounted)target.y+=view<2?.45:1.55
    if(impactKick>.001)target.lerp(hitFocusPoint,.26*Math.min(1,impactKick))
    if(view===5||view===8){
      const a=-heading+(view===8?photoAngle:filmTime*.29+.45)
      desired.set(carPos.x+Math.sin(a)*mode.back,carPos.y+mode.up+.24*Math.sin(a),carPos.z-Math.cos(a)*mode.back)
      // Keep the orbit inside the street envelope when the car hugs a façade.
      const offset=(desired.x-p.x)*r.x+(desired.z-p.z)*r.z
      const correction=THREE.MathUtils.clamp(offset,-6.25,6.25)-offset
      desired.x+=correction*r.x;desired.z+=correction*r.z
    }
    if(view===6&&cityMap){
      desired.set(p.x+fx*9+fz*3,1.55,p.z+fz*9-fx*3)
      target.copy(carPos);target.y+=1
    }else if(view===6){
      const q=atDistance(Math.floor(st.d/42)*42+32),side=rightOf(q.h)
      desired.set(q.x+side.x*5.94,q.y+1.24,q.z+side.z*5.94)
    }
    if (snapCamera||mounted||view===6||view===8) { camera.position.copy(desired); camera.lookAt(target); snapCamera = false }
    else {
      const k = 1 - Math.exp(-7 * dt)
      camera.position.lerp(desired, k)
      const q = new THREE.Quaternion()
      const m = new THREE.Matrix4().lookAt(camera.position, target, camera.up)
      q.setFromRotationMatrix(m)
      camera.quaternion.slerp(q, 1 - Math.exp(-9 * dt))
    }
    if(impactKick>.001){
      const t=filmTime, amp=impactKick*impactKick
      camera.position.x+=Math.sin(t*61)*.14*amp
      camera.position.y+=Math.cos(t*79)*.1*amp
      camera.position.z+=Math.sin(t*53+1.7)*.14*amp
      camera.rotateZ(Math.sin(t*68)*.05*amp)
    }
    sky.position.copy(camera.position)
    mountain.position.copy(camera.position)
    mountain.rotation.y=p.h
    if (cascades) {
      camera.updateMatrixWorld()
      cascades.update()
    }

    scene.fog.density += (fogTarget - scene.fog.density) * Math.min(1, dt * 0.8)
    if(cityMap)scene.fog.density=Math.max(.0069,scene.fog.density)
    roadMat.roughness=.84-.34*damp
    roadMat.clearcoat=.02+.22*damp

    if (rainfall.value > 0.02) {
      const arr = pGeo.attributes.position.array
      for (let i = 0; i < particleMax; i++) {
        const j = i * 3
        arr[j + 1] -= pSpeed[i] * dt * (currentWeather === 'snow' ? 0.22 : 1)
        arr[j + 2] -= st.speed * dt * 0.35
        if (arr[j + 1] < camera.position.y - 4) {
          arr[j] = camera.position.x + (Math.random() - 0.5) * 54
          arr[j + 1] = camera.position.y + 14 + Math.random() * 18
          arr[j + 2] = camera.position.z + (Math.random() - 0.5) * 54
        }
        if (Math.abs(arr[j] - camera.position.x) > 40 || Math.abs(arr[j + 2] - camera.position.z) > 40) {
          arr[j] = camera.position.x + (Math.random() - 0.5) * 54
          arr[j + 2] = camera.position.z + (Math.random() - 0.5) * 54
        }
      }
      pGeo.attributes.position.needsUpdate = true
      particles.material.opacity = 0.45 * rainfall.value + (currentWeather === 'snow' ? 0.2 : 0)
      particles.material.size = currentWeather === 'snow' ? 0.28 : 0.09
    } else particles.material.opacity = 0

    renderFrame()
  }

  function capture() {
    renderFrame()
    return renderer.domElement.toDataURL('image/jpeg', 0.86)
  }

  function dispose() {
    disposed = true
    audit.dispose()
    walk.dispose()
    tour?.dispose()
    impactFX.dispose()
    reflections.dispose()
    compressor.dispose()
    mirror.geometry.dispose()
    mirror.dispose()
    cascades?.lights.forEach(light => light.shadow.dispose())
    cascades?.remove()
    cascades?.dispose()
    const resources = new Set()
    scene.traverse((o) => {
      if(o.isInstancedMesh) o.dispose()
      if (o.geometry) resources.add(o.geometry)
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material]
        for(const mat of mats){
          resources.add(mat)
          for(const value of Object.values(mat)) if(value?.isTexture) resources.add(value)
        }
      }
    })
    resources.forEach(r=>r.dispose())
    for (const pass of [ssaoPass, bloomPass, filmPass, outputPass, smaaPass]) pass.dispose?.()
    composer.dispose()
    envRT.dispose()
    renderer.dispose()
  }

  // Cinematic impact presentation: a decaying camera jolt, lens flash and a
  // short-lived spark/smoke burst anchored at the actual contact point.
  const impactFX = (() => {
    const group = new THREE.Group()
    group.visible = false
    scene.add(group)
    const makeLayer = (count, color, size, blending, drag, gravity) => {
      const pos = new Float32Array(count * 3)
      const vel = new Float32Array(count * 3)
      const col = new Float32Array(count * 3)
      const alpha = new Float32Array(count)
      const scale = new Float32Array(count)
      const life = new Float32Array(count)
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
      geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1))
      geo.setAttribute('aSize', new THREE.BufferAttribute(scale, 1))
      const mat = new THREE.ShaderMaterial({
        vertexColors: true, transparent: true, depthWrite: false, blending,
        uniforms: { uScale: { value: size } },
        vertexShader: `attribute float aAlpha; attribute float aSize; varying float vAlpha; varying vec3 vColor;
          uniform float uScale;
          void main(){ vAlpha=aAlpha; vColor=color; vec4 mv=modelViewMatrix*vec4(position,1.);
            gl_PointSize=aSize*uScale/max(1.,-mv.z); gl_Position=projectionMatrix*mv; }`,
        fragmentShader: `varying float vAlpha; varying vec3 vColor;
          void main(){ float d=length(gl_PointCoord-.5)*2.;
            float a=smoothstep(1.,0.,d)*vAlpha;
            if(a<.01)discard; gl_FragColor=vec4(vColor,a); }`,
      })
      const points = new THREE.Points(geo, mat)
      points.frustumCulled = false
      group.add(points)
      return { count, pos, vel, col, alpha, scale, life, geo, mat, drag, gravity }
    }
    const sparks = makeLayer(72, 0xffb760, 28, THREE.AdditiveBlending, 1.6, 11)
    const smoke = makeLayer(36, 0x9aa2a6, 105, THREE.NormalBlending, 2.5, -1.2)
    let active = false
    function burst(origin, severity = 1) {
      active = true
      group.visible = true
      const [ox, oy, oz] = origin
      for (const [layer, baseLife, speed] of [[sparks, .38 + .22 * severity, 4.5 + 3.5 * severity], [smoke, .9 + .5 * severity, 1.1 + .7 * severity]]) {
        for (let i = 0; i < layer.count; i++) {
          const a = (i * 2.3999632) % (Math.PI * 2)
          const up = ((i * 0.6180339) % 1)
          const s = speed * (.35 + ((i * 0.381966) % 1))
          layer.pos[i * 3] = ox + Math.sin(a) * .22
          layer.pos[i * 3 + 1] = oy + .1 + up * .3
          layer.pos[i * 3 + 2] = oz + Math.cos(a) * .22
          layer.vel[i * 3] = Math.sin(a) * s
          layer.vel[i * 3 + 1] = (layer === sparks ? 1.5 + up * 5.5 : 1.1 + up * 1.6) * severity
          layer.vel[i * 3 + 2] = Math.cos(a) * s
          layer.life[i] = baseLife * (.6 + ((i * 0.7548776) % 1) * .6)
          layer.scale[i] = layer === sparks ? .55 + ((i * 0.4142) % 1) * .75 : .6 + ((i * 0.2718) % 1) * .8
          if (layer === sparks) {
            const heat = 1 - ((i * 0.196) % 1)
            layer.col[i * 3] = 1
            layer.col[i * 3 + 1] = .35 + .6 * heat
            layer.col[i * 3 + 2] = .06 + .4 * heat * heat
          } else {
            layer.col[i * 3] = .55
            layer.col[i * 3 + 1] = .58
            layer.col[i * 3 + 2] = .6
          }
          layer.alpha[i] = layer === sparks ? 1 : .34
        }
        layer.geo.attributes.position.needsUpdate = true
        layer.geo.attributes.color.needsUpdate = true
        layer.geo.attributes.aAlpha.needsUpdate = true
        layer.geo.attributes.aSize.needsUpdate = true
      }
    }
    function step(dt) {
      if (!active || dt <= 0) return
      let alive = false
      for (const layer of [sparks, smoke]) {
        const damp = Math.exp(-layer.drag * dt)
        for (let i = 0; i < layer.count; i++) {
          if (layer.life[i] <= 0) { layer.alpha[i] = 0; continue }
          layer.life[i] -= dt
          const k = i * 3
          layer.vel[k] *= damp
          layer.vel[k + 1] = layer.vel[k + 1] * damp - layer.gravity * dt
          layer.vel[k + 2] *= damp
          layer.pos[k] += layer.vel[k] * dt
          layer.pos[k + 1] = Math.max(.03, layer.pos[k + 1] + layer.vel[k + 1] * dt)
          layer.pos[k + 2] += layer.vel[k + 2] * dt
          const t = Math.max(0, layer.life[i] / (.9 + .4 * severityRemember))
          layer.alpha[i] = (layer === sparks ? 1 : .34) * t * t
          if (layer.life[i] > 0) alive = true
        }
        layer.geo.attributes.position.needsUpdate = true
        layer.geo.attributes.aAlpha.needsUpdate = true
      }
      if (!alive) { active = false; group.visible = false }
    }
    let severityRemember = 1
    const originalBurst = burst
    return {
      burst(o, s) { severityRemember = s; originalBurst(o, s) },
      step,group,
      dispose() { for (const l of [sparks, smoke]) { l.geo.dispose(); l.mat.dispose() } },
    }
  })()

  let hitShake = 0, hitFlash = 0
  const hitFocusPoint = new THREE.Vector3()
  function updateWrapped(st, dt) {
    const real = Math.max(0, dt)
    hitShake = Math.max(0, hitShake - real * 1.75)
    hitFlash = Math.max(0, hitFlash - real * 2.7)
    filmPass.uniforms.impact.value = Math.min(1, hitFlash)
    impactFX.step(real)
    update(st, dt)
  }
  return {
    scene, camera, renderer, ready, warmup, diagnostics, centerline: drivingLine, car, ghost, cityMap,
    update:updateWrapped, resize, setQuality, setWeather, setCarColor, setCameraMode, capture, dispose,
    get cameraMode() { return cameraMode },
    get cameraName() { return cameraNames[cameraMode] },
    get trafficGap(){return traffic.gap},
    get trafficImpact(){return traffic.impact},
    get trafficResolving(){return traffic.resolving},
    setTraffic(name){traffic.setLevel(name)},
    get trafficLevel(){return traffic.level},
    hit(severity = 1, info = {}) {
      const s = Math.max(.2, Math.min(1.4, severity))
      hitShake = Math.max(hitShake, .48 + .46 * s)
      hitFlash = Math.max(hitFlash, .38 + .38 * s)
      const origin = info.contactWorld || [carPos.x, carPos.y + .62, carPos.z]
      hitFocusPoint.set(origin[0], origin[1] + .2, origin[2])
      if (impactFX) impactFX.burst(origin, s)
    },
    rotatePhoto(delta){photoAngle+=delta},
    get weather() { return currentWeather },
    get weatherInfo() { return WEATHER[currentWeather] || WEATHER.clear },
    halfWidth: W,
  }
}
