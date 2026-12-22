import * as THREE from '../vendor/three.module.js'
import { sampleAt, rightOf, mulberry32, hashRoute } from './routes.js'

const textureLoader = new THREE.TextureLoader()

function loadTexture(file) {
  const tex = textureLoader.load(`public/assets/textures/${file}`)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 8
  if (/\.(png|jpg)$/i.test(file)) tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function addBox(group, geometry, material, position, scale = [1, 1, 1]) {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(...position)
  mesh.scale.set(...scale)
  group.add(mesh)
  return mesh
}

function addPlane(group, geometry, material, position, rotation) {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(...position)
  mesh.rotation.set(...rotation)
  group.add(mesh)
  return mesh
}

export function createTown(route, centerline, quality = 'auto') {
  const stuccoMap = loadTexture('plaster.jpg')
  const awningMap = loadTexture('awning.png')
  const alberoMap = loadTexture('albero.png')
  const villalbaMap = loadTexture('villalba.png')

  const walls = ['#ddbf94','#c88265','#d4c9ac','#e4ad75'].map(color =>
    new THREE.MeshStandardMaterial({color, map:stuccoMap,bumpMap:stuccoMap,bumpScale:.028,roughness:.9}))
  const windowMat = new THREE.MeshStandardMaterial({ color: '#514137', emissive: '#ffb66d', emissiveIntensity: .32, roughness: 0.4 })
  const pane = new THREE.MeshStandardMaterial({color:'#25353b',roughness:.18,metalness:.35})
  const shutterMat = new THREE.MeshStandardMaterial({ color: '#3a2f28', roughness: 0.7 })
  const balconyMat = new THREE.MeshStandardMaterial({ color: '#8a7f72', roughness: 0.8 })
  const flowerMat = new THREE.MeshStandardMaterial({ color: '#a34b32', roughness: 0.8 })
  const stone = new THREE.MeshStandardMaterial({color:'#d9c8b2',map:stuccoMap,roughness:.84})
  const iron = new THREE.MeshStandardMaterial({color:'#272722',metalness:.42})
  const glow = new THREE.MeshStandardMaterial({emissive:'#ffbb64',emissiveIntensity:3})
  const bloom = new THREE.MeshStandardMaterial({color:'#ce3149'})
  const foliage = new THREE.MeshStandardMaterial({color:'#344821'})
  const ball = new THREE.IcosahedronGeometry(1,1)
  const arc = new THREE.TorusGeometry(.56,.057,8,24,Math.PI)
  const post = new THREE.CylinderGeometry(.042,.065,1,12)
  const pot = new THREE.CylinderGeometry(.15,.1,.18,12)
  const roofMat = new THREE.MeshStandardMaterial({ color: '#7a3b2a', roughness: 0.85 })
  const awningMat = new THREE.MeshStandardMaterial({ map: awningMap, side: THREE.DoubleSide, roughness: 0.9 })
  const alberoMat = new THREE.MeshStandardMaterial({ map: alberoMap, side: THREE.DoubleSide })
  const villalbaMat = new THREE.MeshStandardMaterial({ map: villalbaMap, side: THREE.DoubleSide })

  const cube = new THREE.BoxGeometry()
  function makeFacade(sign, index) {
    const group = new THREE.Group()
    const box = (mat,x,y,z,w,h,d) => addBox(group,cube,mat,[x,y,z],[w,h,d])
    box(walls[(index+Math.floor(index/5))%4],0,1.4,0,4.06,2.8,4)
    box(stone,0,2.713,2.01,4.08,.075,.19)
    box(iron,1.96,1.42,2.09,.039,2.77,.04)
    if(index%3)box(stone,index%2?1:-1,2.98,.1,.29,.54,.32)
    box(roofMat,0,2.8,0,4.22,.1,4.22)
    box(balconyMat,0,1,2,4,.055,.16)
    for (const x of [-1.25, 0, 1.25]) {
      addBox(group,arc,stone,[x,.58,2.45],[1,.78,1])
      box(stone,x,.998,2.24,1.25,.09,.56)
      box(x === 0 ? shutterMat : pane,x,.52,2,.94,.84,.05)
      box(windowMat,x,.83,2.03,.85,.1,.03)
      for(const y of [1.44,2.29]) {
        box((index+Math.round(x*4))%3 ? pane : windowMat,x,y,2,.52,.57,.05)
        box(shutterMat,x,y,2.04,.026,.59,.04)
        box(shutterMat,x,y+.1,2.04,.54,.025,.04)
        for(const s of [-1,1]){
          box(shutterMat,x+s*.4,y,2.04,.22,.6,.06)
          for(let j=-3;j<=3;j++)box(iron,x+s*.4,y+j*.07,2.078,.182,.017,.018)
        }
        box(balconyMat,x,y-.31,2.06,.72,.05,.18)
      }
    }
    for (const x of [-1.875,-.625,.625,1.875]) {
      box(stone,x,.31,2.45,.14,.64,.17)
      box(stone,x,.57,2.45,.22,.066,.24)
      box(stone,x,.09,2.45,.21,.15,.24)
    }
    box(balconyMat,0,1.12,2.2,1.25,.075,.45)
    box(shutterMat,0,1.4,2.42,1.25,.035,.035)
    for(let i=-4;i<=4;i++) box(shutterMat,i*.15,1.26,2.42,.022,.28,.023)
    box(flowerMat,0,1.32,2.45,.65,.13,.16)
    for(let j=-3;j<=3;j++){
      addBox(group,ball,foliage,[j*.1,1.4,2.46],[.09,.07,.1])
      addBox(group,ball,bloom,[j*.1,1.44,2.54],[.046,.04,.046])
    }
    addBox(group,pot,flowerMat,[-1.55,.2,2.58])
    addBox(group,ball,foliage,[-1.55,.38,2.58],[.18,.18,.18])
    if(index%3===0){
      box(shutterMat,.94,.27,2.67,.36,.35,.04).rotation.x=-.17
      box(iron,.94,.27,2.7,.31,.3,.02).rotation.x=-.17
      for(let j=0;j<4;j++)box(stone,.94,.24+j*.04,2.74-j*.008,.2-j*.017,.009,.01)
    }
    // Terracotta roof
    addBox(group, new THREE.ConeGeometry(2.4, 0.9, 4), roofMat, [0, 3.0, 0], [1, 1, 1])
    // Striped awning
    if(index%5<2) addPlane(group, new THREE.PlaneGeometry(3, 0.5), awningMat, [0, 1.04, 2.63], [-1, 0, 0])
    // Name sign
    const signMat = sign === 'ALBERGO' ? alberoMat : villalbaMat
    if(index%6<2) addPlane(group, new THREE.PlaneGeometry(1.4, 0.29), signMat, [0, 1.83, 2.1], [0, 0, 0])
    return group
  }

  function makeGate() {
    const group = new THREE.Group()
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#aaa08e', map:loadTexture('pavers.jpg'),roughness: 0.85 })
    const redMat = new THREE.MeshStandardMaterial({ color: '#9d2023' })
    // Base
    addBox(group, new THREE.BoxGeometry(6, 1.2, 2), stoneMat, [0, 0.6, 0], [1, 1, 1])
    // Pillars
    for (const x of [-2, 2]) {
      addBox(group, new THREE.BoxGeometry(0.8, 2.6, 0.8), stoneMat, [x, 1.3, 0], [1, 1, 1])
    }
    // Lintel
    addBox(group, new THREE.BoxGeometry(5.2, 0.8, 2), stoneMat, [0, 2.8, 0], [1, 1, 1])
    // Crenellations
    for (const x of [-2, -0.7, 0.7, 2]) {
      addBox(group, new THREE.BoxGeometry(0.5, 0.5, 0.8), stoneMat, [x, 3.1, 0], [1, 1, 1])
    }
    // Red banners
    for (const x of [-2, 2]) {
      addPlane(group, new THREE.PlaneGeometry(.45, 1.15), redMat, [x, 2.5, -1.01], [0, Math.PI, 0])
    }
    return group
  }

  const rng = mulberry32(hashRoute(route.id) ^ 0x7a91)
  const variants = ['ALBERGO', 'VILLA ALBA', 'ALBERGO', 'VILLA ALBA', 'ALBERGO', 'VILLA ALBA', 'ALBERGO', 'VILLA ALBA']
  const town = []
  const italian = route.id === 'italy'
  const cables = []
  for (let i = 0; i < (italian ? 36 : variants.length); i++) {
    const s = italian ? 2 + Math.floor(i/2)*8 : 250 + i * 620
    const p = sampleAt(centerline, s)
    const r = rightOf(p.h)
    const off = (i % 2 ? -1 : 1) * (11.45 + rng()*.35)
    const x = p.x + r.x * off
    const z = p.z + r.z * off
    const g = makeFacade(variants[i%2], i)
    g.position.set(x, p.y - .25, z)
    g.scale.set(2, 2.6 + rng(), 1.85)
    g.rotation.set(0, p.h - Math.sign(off)*Math.PI/2, 0)
    town.push(g)
    if(!italian) continue
    const street = new THREE.Group()
    street.position.set(p.x+r.x*Math.sign(off)*5.94,p.y+.14,p.z+r.z*Math.sign(off)*5.94)
    street.rotation.y=p.h
    town.push(street)
    addBox(street,post,iron,[0,.4,2],[1.45,.8,1.45])
    addBox(street,ball,stone,[0,.81,2],[.09,.09,.09])
    if(i%4<2){
      addBox(street,post,iron,[0,1.9,0],[1,3.8,1])
      addBox(street,post,iron,[0,.48,0],[2.7,.96,2.7])
      addBox(street,new THREE.TorusGeometry(.29,.029,6,16),iron,[.25,3.48,0])
      addBox(street,cube,iron,[.27,3.78,0],[.74,.065,.08])
      addBox(street,new THREE.CylinderGeometry(.19,.115,.47,6),glow,[.59,3.47,0])
      addBox(street,new THREE.ConeGeometry(.31,.24,6),iron,[.59,3.83,0])
      addBox(street,ball,iron,[.59,3.2,0],[.12,.1,.12])
    }
    if(i%6===3){
      addBox(street,post,shutterMat,[0,3.6,0],[2,7.2,2])
      addBox(street,cube,shutterMat,[0,7,0],[1.9,.12,.12])
      const end = street.position.clone().add(new THREE.Vector3(0,7,0))
      if(cables.length){
        const a=cables.at(-1),mid=a.clone().lerp(end,.5)
        mid.y-=1.25
        town.push(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a,mid,end]),20,.025,5),iron))
      }
      cables.push(end)
    }
  }
  // Gate on a plaza point
  const gp = sampleAt(centerline, italian ? 150 : 2000)
  const gate = makeGate()
  gate.scale.set(3.6,3.7,1.8)
  gate.position.set(gp.x, gp.y - 4.5, gp.z)
  gate.rotation.set(0, gp.h, 0)
  town.push(gate)

  // Static kit: one instanced draw per geometry/material within each 48 m block.
  const batches = new Map(), result = []
  for(const root of town){
    if(root.isMesh || root===gate){result.push(root);continue}
    root.updateMatrixWorld()
    for(const mesh of root.children){
      const key = [Math.floor(root.position.z/48),mesh.material.id,mesh.geometry.type,JSON.stringify(mesh.geometry.parameters)].join(':')
      if(!batches.has(key)) batches.set(key,[])
      batches.get(key).push(mesh)
    }
  }
  for(const list of batches.values()){
    const first=list[0], batch=new THREE.InstancedMesh(first.geometry,first.material,list.length)
    if(italian && [flowerMat,foliage,bloom,iron].includes(first.material)){
      batch.userData.detailAt=Math.floor(first.matrixWorld.elements[14]/48)*48+24
    }
    list.forEach((mesh,i)=>batch.setMatrixAt(i,mesh.matrixWorld))
    result.push(batch)
  }
  return result
}
