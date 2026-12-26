import * as T from '../vendor/three.module.js'
import {contact,lettering} from './sport.js'
import {RoundedBoxGeometry} from '../vendor/addons/RoundedBoxGeometry.js'

// Local +Z is the direction of travel. Dimensions are in road metres.
export function utilityVehicle(model,kind){
  const car=new T.Group(), bike=kind==='bike', indian=model==='rang', race=model==='vortex'
  const paint=new T.MeshPhysicalMaterial({color:0x61798f,metalness:.43,roughness:.24,clearcoat:1})
  const glass=new T.MeshPhysicalMaterial({color:0x183242,roughness:.1,transparent:true,opacity:.65})
  const mat=(color,metalness=.15)=>new T.MeshStandardMaterial({color,metalness,roughness:.42})
  const dark=mat(0x171b20),rubber=mat(0x111315,0),silver=mat(0xbec7cd,.8)
  const gold=mat(0xffae21),blue=mat(0x058e99),red=mat(0xb32d20),white=mat(0xeee6cb)
  const tail=mat(0xbd1010),lamp=new T.MeshBasicMaterial({color:0xffffde})
  tail.emissive.setHex(0xff1505)
  const wheels=[],indicators=[],roof=new T.Group(),cockpit=new T.Group(),steering=new T.Group()
  car.add(roof,cockpit)
  cockpit.add(steering)
  const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,20,14)
  function mesh(g,m,x,y,z,parent=car){
    const o=new T.Mesh(g,m)
    o.position.set(x,y,z);parent.add(o)
    return o
  }
  function box(m,x,y,z,w,h,l,parent){
    if(Math.min(w,h,l)>.13)return mesh(new RoundedBoxGeometry(w,h,l,2,.065),m,x,y,z,parent)
    const o=mesh(cube,m,x,y,z,parent);o.scale.set(w,h,l);return o
  }
  function oval(m,x,y,z,w,h,l,parent){
    const o=mesh(sphere,m,x,y,z,parent);o.scale.set(w,h,l);return o
  }
  function rod(m,a,b,r,parent){
    const start=new T.Vector3(...a),end=new T.Vector3(...b),axis=end.clone().sub(start)
    const o=mesh(new T.CylinderGeometry(r,r,axis.length(),12),m,...start.lerp(end,.5).toArray(),parent)
    o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize())
  }
  function sign(text,y,z,w,h){
    const o=mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:lettering(text)}),0,y,z)
    if(z<0)o.rotation.y=Math.PI
  }
  const r=bike?.33:.5
  for(const z of bike?[-.72,.72]:indian?[-2.42,-1.3,2.24]:[-2.1,2.24]){
    for(const x of bike?[0]:[-.98,.98]){
      const w=new T.Group()
      w.position.set(x,r,z);w.userData.baseY=r;car.add(w);wheels.push(w)
      const width=bike?(z<0?.21:.14):.39
      if(bike)mesh(new T.TorusGeometry(.25,.08,12,36),rubber,0,0,0,w).rotation.y=Math.PI/2
      else rod(rubber,[-width/2,0,0],[width/2,0,0],r,w)
      const face=width/2+.008
      for(const s of bike?[-1,1]:[Math.sign(x)]){
        mesh(new T.TorusGeometry(r*.64,.024,8,32),indian?gold:silver,s*face,0,0,w).rotation.y=Math.PI/2
        rod(silver,[0,0,0],[s*face,0,0],bike?.09:.27,w)
        for(let i=0;i<5;i++)box(bike?dark:silver,s*face,0,0,.025,r*1.25,.035,w).rotation.x=i*Math.PI/5
      }
    }
  }
  if(bike){
    box(dark,0,.55,0,.38,.45,.64)
    oval(paint,0,.91,.12,.25,.2,.39)
    oval(dark,0,.86,-.4,.2,.08,.38)
    oval(paint,0,.87,-.68,.18,.09,.29).rotation.x=.22
    oval(paint,0,.88,.59,race?.32:.24,.21,.28)
    oval(glass,0,1.06,.52,.22,.22,.13).rotation.x=-.48
    oval(lamp,0,.89,.83,.14,.05,.04)
    oval(tail,0,.91,-.92,.14,.035,.045)
    if(race){
      oval(paint,0,.84,-.62,.235,.105,.31)
      for(const s of [-1,1])rod(tail,[s*.038,.89,-.95],[s*.195,.95,-.83],.022)
    }
    for(const s of [-1,1]){
      rod(gold,[s*.13,.33,.72],[s*.13,1,.42],.035)
      rod(silver,[s*.13,.33,-.72],[s*.13,.45,0],.043)
      oval(race?paint:dark,s*.19,.61,.25,.09,.31,.36)
      if(race||s===1)rod(silver,[s*.21,.33,-.1],[s*.24,.57,-.84],.065)
      rod(dark,[0,1,.35],[s*.36,.99,.3],.025)
      rod(silver,[s*.19,.31,-.21],[s*.32,.31,-.21],.018)
      rod(dark,[s*.17,1,.56],[s*.36,1.14,.53],.014)
      oval(dark,s*.38,1.14,.53,.079,.046,.045)
      oval(silver,s*.38,1.14,.513,.067,.037,.036)
      rod(rubber,[s*.25,.99,.3],[s*.38,.99,.3],.033)
      rod(gold,[s*.135,.48,-.45],[s*.135,.78,-.18],.036)
      for(let k=0;k<5;k++)box(silver,s*.199,.46+k*.034,-.04,.023,.013,.19)
      if(race||s===1)rod(dark,[s*.24,.57,-.84],[s*.241,.58,-.86],.052)
    }
    oval(paint,0,1.495,.067,.17,.185,.21,roof)
    oval(dark,0,1.43,.077,.17,.11,.21,roof)
    oval(glass,0,1.51,.18,.174,.098,.147,roof)
    for(const s of [-1,1])oval(race?red:white,s*.079,1.54,-.049,.024,.116,.078,roof).rotation.x=-.43
  }else{
    box(dark,0,.67,0,1.63,.45,6.55)
    box(paint,0,1.35,2.28,2.36,.85,2.04)
    box(paint,0,2.21,1.35,2.36,1,.15)
    box(glass,0,2.2,3.24,2.22,.88,.05)
    box(paint,0,2.71,2.3,2.44,.15,2.14)
    box(dark,0,1.32,3.31,1.5,.73,.08)
    for(let i=0;i<5;i++)box(silver,0,1.04+i*.135,3.36,1.42,.04,.03)
    box(silver,0,.69,3.31,2.41,.25,.17)
    box(indian?red:white,0,1.89,-1.1,2.38,1.85,4.36)
    box(dark,0,.62,-3.29,2.35,.19,.15)
    sign('DL 1L 4528',.63,-3.38,.65,.14)
    if(indian){
      oval(blue,0,2.74,-1.1,1.18,.44,2.15)
      sign('ALL INDIA',2.77,3.39,1.51,.25)
      sign('HORN OK PLEASE',1.84,-3.35,2.04,.36)
      for(let i=0;i<6;i++)box(i%2?gold:blue,0,1.08+i*.32,-3.3,2.38,.075,.03)
      for(let i=-4;i<=4;i++)oval(i%2?red:gold,i*.25,1.4,-3.32,.09,.1,.03)
    }else{
      box(blue,0,2.35,-3.3,2.36,.34,.04)
      sign('ATLAS',2.34,-3.34,1.02,.25)
      box(dark,0,1.87,-3.31,.03,1.79,.02)
    }
    for(const s of [-1,1]){
      for(const y of [1.21,1.6,2.16,2.64]){
        box(silver,s*1.05,y,-3.335,.23,.063,.043)
        box(dark,s*1.12,y,-3.364,.042,.095,.028)
      }
      box(silver,s*.54,1.29,-3.36,.28,.038,.048)
      box(white,s*.87,.62,-3.37,.49,.06,.025)
      box(gold,s*1.08,.89,-3.37,.087,.16,.03)
      box(dark,s*1.18,1.53,1.79,.044,.067,.31)
      rod(silver,[s*.94,.58,-.59],[s*.94,.58,1.06],.28)
      for(const z of [-.38,.85])rod(dark,[s*.94,.58,z],[s*.94,.58,z+.08],.289)
      for(const z of [1.43,3.22])box(paint,s*1.13,2.2,z,.11,1,.12)
      box(glass,s*1.13,2.2,2.34,.04,.88,1.62)
      box(silver,s*1.23,2.42,3,.37,.04,.05)
      box(dark,s*1.4,2.24,3,.19,.42,.08)
      box(lamp,s*.98,1.14,3.32,.32,.19,.06)
      box(tail,s*.91,.89,-3.32,.4,.18,.08)
      box(dark,s*.96,.46,-2.99,.45,.53,.05)
      box(indian?gold:silver,s*.63,1.87,-3.31,.04,1.76,.04)
      for(let i=0;i<8;i++)box(indian?blue:silver,s*1.2,1.9,-3.21+i*.6,.04,1.8,.063)
      if(indian)for(let i=0;i<4;i++)box(gold,s*1.22,1.22+i*.44,-1.1,.04,.06,4.34)
    }
    steering.position.set(.335,1.96,2.82)
    mesh(new T.TorusGeometry(.22,.025,8,24),dark,0,0,0,steering)
    box(silver,0,0,0,.41,.035,.04,steering)
  }
  const shadow=mesh(new T.PlaneGeometry(bike?1.04:3.1,bike?2.85:8.2),new T.MeshBasicMaterial({map:contact(1,2,bike),color:0,transparent:true,depthWrite:false}),0,.025,0)
  shadow.rotation.x=-Math.PI/2
  car.userData={kind,paint,glass,wheels,tail,indicators,roof,cockpit,steering,shadow,dials:[new T.Group(),new T.Group()]}
  return car
}
