/*!
MIT License

Copyright (c) 2026 Leonxlnx and Strada contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
Additional notices: /licenses/terrain.txt, /licenses/three.txt, /strada/fflate-LICENSE.txt, /licenses/barlow.txt, /licenses/manrope.txt
*/
import {recommendations} from './recommendations.js'
import {spots} from './spots.js'
import {stations as presets} from './radio.js'
import {createCoach} from './coach.js'
import {locale,t,sideText,updateLanguages,localizeDrive,distance} from './locale.js'
import {bindDrive,sampleCadence} from './touch-drive.js'
import {watchDrive} from './drive-insights.js'
import {measure} from './analytics.js'
import {createFeedback} from './feedback.js'
import {medallion,finishCard} from './medals.js'
import {parseTrial,utcDay,lengths,prizes,schedule,medalKey,medalRecord,trialHash,stages,stageAt,stageBonus,stageKey} from './challenge.js'
import {graphicsChip,memoryTier} from './device.js'
// Standalone launcher, engine bridge, garage and passport.
const $=id=>document.getElementById(id)
const root='/strada/tour-24-v5/'
const start=t('Drive'),loading=t('Loading…'),again=t('Retry'),lightRetry=t('Retry · Standard')
const easy=$('easy'),assist=$('assist'),steering=$('steering')
const assisted=()=>pad.checked&&assist.checked&&!challenge
const easyDrive=()=>pad.checked&&easy.checked&&!challenge
const tip=()=> (assisted()?t('Steer to start'):t('Tap AUTO GAS'))+' · '+(steering.value==='buttons'?t('Hold ◀ or ▶'):t('Drag wheel'))+' · '+t('Brake to stop')
const pad=$('pad'),retry=$('retry'),change=$('changeRoute'),menu=document.querySelector('main')
const touch=navigator.maxTouchPoints>0||matchMedia('(any-pointer: coarse)').matches
const weather=$('weather'),music=$('music'),graphics=$('graphics'),quickDrive=$('quickDrive')
const isHD=()=>graphics.value==='hd'
let game,timer,round=0,route,originURL,runId=0
// ?diag=1&lab=… holds one render profile on the full texture set for device comparisons.
const lab=new URLSearchParams(location.search).get('lab')
if(new URLSearchParams(location.search).has('diag'))import('./diag.js').then(m=>m.watchDiag(()=>game)).catch(()=>{})
function notify(type,extra={}){
  window.dataLayer??=[]
  const data={event:type,site_language:locale,road:route==='play'?'italy':route||null,run_id:runId,
    controls:pad.checked?steering.value:'keyboard',orientation:driveOrientation(),
    drive_mode:easyDrive()?'easy':'classic',graphics_mode:smooth?'smooth':isHD()?'hd':lite?'lite':'auto',
    assist_mode:assisted()?'enabled':'disabled',trial_km:challenge?.km,trial:challenge?.target?'friend':challenge?'daily':'free',...extra}
  window.dataLayer.push(data)
  measure(data)
}
const feedback=createFeedback({
  report:(event,extra={})=>notify(event,extra),
  context:()=>({app:'web',road:routeKey(),graphics_mode:smooth?'smooth':isHD()?'hd':lite?'lite':'auto',
    controls:pad.checked?steering.value:'keyboard',orientation:driveOrientation(),
    touch,language:locale,weather:weather.value,music:music.value,easy:assisted(),assist:assist.checked}),
  snapshot:()=>({...loadStats()})
})
retry.textContent=again
change.textContent='⇄  '+t('Routes')
import {roads as catalog,publicRoads,publicDistanceKm,routeKm,preview,unlisted,inlineRoutePages} from './catalog.js'
const inlinePic=(()=>{
  const pic=new URLSearchParams(location.search).get('inline-route')
  if(!Object.hasOwn(inlineRoutePages,pic)||window.parent===window)return null
  try{
    return window.parent.location.origin===location.origin&&
      window.parent.location.pathname===inlineRoutePages[pic]&&
      window.frameElement?.dataset.inlineRoute===pic&&location.hash==='#drive-'+pic?pic:null
  }catch{return null}
})()
function inlineStatus(state){
  if(inlinePic)window.parent.postMessage({type:'strada-inline-status',route:inlinePic,state},location.origin)
}
if(inlinePic){
  menu.hidden=true
  change.textContent='Back to route details'
}
const roads=catalog.map(([id,title,country,key,side])=>({id,title:t(title),country:t(country),key,side,pic:id==='play'?'italy':id}))
const listed=publicRoads.map(road=>roads[catalog.indexOf(road)])
const defaultRoad=listed[0]??roads[0]
const roadNumber=index=>index<0?'—':String(index+1).padStart(2,'0')
const routeTotal=String(listed.length).padStart(2,'0')
let selected=defaultRoad
const radioText='Car radio|Local first|World|Favorites|Radio off · Resume music|Device volume · Tap ▶ to play or change stations if offline|Collapse|Previous|Next|Station|Region / style|Player timed out · Music restored|Pop|Rock|Chill|DJ & dance|Station offline · Music restored'.split('|').map(t)
music.add(new Option(radioText[0],'radio'),1)
// Self-hosted radio: our <audio> plays each station's own public stream (radio.js), with no third-party embed.
const fm=$('fm'),deck=$('deck'),band=$('band'),station=$('station'),radio=$('radio')
for(const [id,i] of Object.entries({fm:0,deck:0,star:3,fold:6,prev:7,next:8,station:9,band:10})){
  $(id).title=radioText[i]
  $(id).setAttribute('aria-label',radioText[i])
}
$('restore').textContent=radioText[4]
const favorites=new Set()
try{
  const saved=JSON.parse(localStorage.getItem('strada.fm.likes'))
  for(const [id] of presets)if(Array.isArray(saved)&&saved.includes(id))favorites.add(id)
}catch{}
let country='',active=false,deadline
const regions=[...new Set(presets.map(p=>p[0].slice(0,2)))]
const regionNames=typeof Intl.DisplayNames==='function'?new Intl.DisplayNames([document.documentElement.lang],{type:'region'}):null
function listBands(value){
  band.replaceChildren(new Option(country?radioText[1]+' · '+country:radioText[2],'auto'))
  if(favorites.size)band.add(new Option('★ '+radioText[3],'likes'))
  for(let i=12;i<=15;i++)band.add(new Option(radioText[i],String(i)))
  for(const code of regions.sort())band.add(new Option(regionNames?.of(code)||code,code))
  band.value=value==='likes'&&!favorites.size?'auto':value
}
function listStations(preferred){
  const key=band.value
  const rows=key==='auto'?[...presets].sort((a,b)=>Number(b[0].startsWith(country))-Number(a[0].startsWith(country)))
    :presets.filter(([id,,style])=>key==='likes'?favorites.has(id):id.startsWith(key)||String(style)===key)
  station.replaceChildren(...rows.map(([id,name])=>new Option(id.slice(0,2)+' · '+name,id)))
  if(rows.some(p=>p[0]===preferred))station.value=preferred
}
function favoriteIcon(){
  const liked=favorites.has(station.value)
  $('star').textContent=liked?'★':'☆'
  $('star').setAttribute('aria-pressed',String(liked))
}
function signalRadio(){
  game?.contentWindow?.postMessage({type:'strada-radio',active},originURL)
  fm.classList.toggle('live',active)
}
let tuned='',started=''
const radioAction=(action,id=tuned)=>notify('strada-fm',{action,station:id})
function tune(){
  clearTimeout(deadline)
  const chosen=presets.find(p=>p[0]===station.value)
  if(!chosen)return
  $('star').disabled=false
  if(tuned&&tuned!==chosen[0])radioAction('switch',chosen[0])
  tuned=chosen[0]
  started=''
  radioAction('tune')
  active=true
  signalRadio()
  favoriteIcon()
  $('hint').textContent=radioText[5]
  radio.src=chosen[3]
  // A blocked autoplay needs the listener to tap play; errors and timeouts are handled below.
  radio.play().catch(()=>{clearTimeout(deadline)})
  deadline=setTimeout(()=>{
    radioAction('timeout')
    stopRadio()
    reveal(true)
    $('hint').textContent=radioText[11]
  },15000)
}
radio.addEventListener('playing',()=>{
  clearTimeout(deadline)
  if(active&&started!==tuned){started=tuned;radioAction('playing')}
})
radio.addEventListener('error',()=>{
  if(!active||!tuned)return
  radioAction('error')
  stopRadio()
  reveal(true)
  $('hint').textContent=radioText[16]
})
function reveal(open){
  if(!open&&!deck.hidden&&active)radioAction('fold')
  deck.hidden=!open
  fm.setAttribute('aria-expanded',String(open))
  if(!open)game?.focus()
}
function stopRadio(){
  if(active)radioAction('stop')
  tuned=''
  started=''
  active=false
  clearTimeout(deadline)
  radio.pause()
  radio.removeAttribute('src')
  radio.load()
  signalRadio()
  reveal(false)
}
function openRadio(preset=false){
  radioAction(preset?'preset':'open')
  guide.hidden=true
  reveal(true)
  if(active)return
  $('star').disabled=true
  $('hint').textContent=loading
  country={play:'IT',india:'IN',fuji:'JP',swiss:'CH',ranwu:'CN',route66:'US',highlands:'GB',norway:'NO',atacama:'CL',iceland:'IS',madeira:'PT',greatocean:'AU',hokkaido:'JP',blyde:'ZA',ladakh:'IN',srilanka:'LK',yosemite:'US'}[route]||''
  listBands(band.value||'auto')
  listStations()
  tune()
}
band.onchange=()=>{listStations();tune()}
station.onchange=()=>{tune()}
function step(delta){
  if(station.length===1){band.value='auto';listStations(station.value)}
  station.selectedIndex=(station.selectedIndex+delta+station.length)%station.length
  tune()
}
$('prev').onclick=()=>step(-1)
$('next').onclick=()=>step(1)
$('star').onclick=()=>{
  const id=station.value
  if(favorites.has(id))favorites.delete(id)
  else favorites.add(id)
  radioAction(favorites.has(id)?'favorite':'unfavorite',id)
  try{localStorage.setItem('strada.fm.likes',JSON.stringify([...favorites]))}catch{}
  const filtered=band.value==='likes'
  listBands(band.value)
  if(filtered){listStations(id);if(station.value!==id)tune()}
  favoriteIcon()
}
$('fold').onclick=()=>reveal(false)
$('restore').onclick=()=>{if(active)radioAction('close');stopRadio()}
fm.onclick=()=>deck.hidden?openRadio():reveal(false)
document.addEventListener('keydown',e=>{if(!deck.hidden&&e.key==='Escape')reveal(false)})
// Only count a menu once it is on screen. A return from a trip is a new view.
let menuSeen=false,menuVisible=false
function reportMenu(){
  if(menuSeen||menu.hidden||document.hidden||!menuVisible)return
  menuSeen=true
  notify('strada-menu',{action:'view',road:selected.pic})
}
const menuObserver=new IntersectionObserver(([entry])=>{
  menuVisible=entry.isIntersecting
  reportMenu()
})
menuObserver.observe(quickDrive)
document.addEventListener('visibilitychange',reportMenu)
const tripWords='Daily 3 km|Passport|Resume|Personal best|Save postcard|On this device • Cover all 24 km for a stamp|Back|Time trial finished|Local storage unavailable|Changed car, mode or weather · Daily run ended|Graphics'.split('|').map(t)
let challenge=null,continuing=false,previousStep=null,phase='boot',closing=0,canSave=true
const book=$('book'),memory=new Map()
function recall(key){
  try{return (canSave?localStorage.getItem(key):memory.get(key))||''}catch{canSave=false;return memory.get(key)||''}
}
function storeTrip(key,value){
  memory.set(key,String(value))
  try{localStorage.setItem(key,value)}catch{canSave=false}
}

const news=$('news')
function updateBadge(){
  news.querySelector('i').hidden=recall('strada:updates')===news.dataset.edition
}
updateBadge()
addEventListener('pageshow',updateBadge)
addEventListener('storage',updateBadge)
for(const link of document.querySelectorAll('.resources a,.handbook a[href^="/"]')){
  if(new URLSearchParams(location.search).has('qa'))link.search='?qa=1'
}
document.querySelector('.handbook').addEventListener('click',event=>{
  const target=event.target.closest('button,a')
  if(!target)return
  const {open,spot,road}=target.dataset
  const stop=spots.find(s=>s.id===spot)
  const action=open||spot||(road?'drive':target.pathname.split('/').at(-2))
  notify('home_guide_action',{action,road:road||stop?.road||null})
  if(open)$(open).click()
  if(stop)visitSpot(stop)
})
function fromGuide(){
  try{
    const info=JSON.parse(sessionStorage.getItem('strada:from-guide'))
    sessionStorage.removeItem('strada:from-guide')
    if(info&&Date.now()-info.at<900000&&['how-to-play','routes','daily-challenge','cars','updates','faq'].includes(info.section))return info.section
  }catch{}
}
let guideSource=fromGuide()
function today(day=utcDay(),km=3){
  const {period,index,key}=schedule(day,km)
  const road=roads[index]
  const wx=['rain','dry','snow','fog'][period%4]
  return {road,wx,day,period,key,km,label:road.title+' · '+[...weather.options].find(o=>o.value===wx).text}
}
function readMedal(road,km){
  try{
    const data=JSON.parse(recall(medalKey(road.pic,km))||'null')
    if(data?.best>0&&[1,2,3].includes(data.stars))return data
  }catch{}
}
function earnedStage(road){
  const stage=Number(recall(stageKey(road.pic)))
  return stages.includes(stage)?stage:0
}
function medalBalance(){
  let coins=roads.filter(earnedStage).length*stageBonus
  for(const road of roads)for(const km of lengths){
    if(prizes[km]&&readMedal(road,km)?.paid)coins+=prizes[km]
  }
  return coins
}
let medalCoins=medalBalance()
addEventListener('storage',e=>{
  if(!e.key||e.key.startsWith('strada:medal:')||e.key.startsWith('strada:stage24:')){
    medalCoins=medalBalance()
    updateGarage()
  }
})
function clockText(ms){
  return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')
}
function bookmark(road){
  const d=Number(recall(road.key+'-road-bookmark'))
  return Number.isInteger(d)&&d>=100&&d<23960?d:0
}
function coverage(road){
  const s=recall('strada:map:'+road.id)
  return /^[01]{240}$/.test(s)?s:'0'.repeat(240)
}
function progress(road){return coverage(road).split('1').length-1}
// Each section counts once, including across sessions. A restart or a jump
// to a checkpoint cannot earn the missing sections.
const goals=[5,15,30,60,120,240]
const [cardName,keys]=[t('Postcard'),t('Hold ↑ or W to drive · ← → to steer')]
const goal=$('goal')
let awardTimer
// The three timed paints use the engine's moving milestones for one run.
const paintWords='Garage|Drive in one run|3 routes|Factory|Equipped|Equip|Unlocked|Next'.split('|').map(t)
const [garageName,runLabel,threeRoads,factory,equipped,equip,unlocked,nextLabel]=paintWords
const finishes=[
 {id:'stock',name:factory,color:'#acbdc6'},
 {id:'sun',name:'Solar',color:'#ffb119',seconds:10},
 {id:'sea',name:'Laguna',color:'#00e2bd',seconds:60},
 {id:'rose',name:'Neon Rose',color:'#ff347d',seconds:180},
 {id:'sky',name:'Glacier',color:'#47baff'},
 {id:'iris',name:'Iris',color:'#ac75ff'},
 {id:'aurora',name:'Aurora',color:'#55ffb7'}
]
const garage=$('garage'),reward=$('reward'),paintKey='strada:paint',awardKey='strada:award:'
const hasPaint=f=>f.id==='stock'||recall(awardKey+f.id)==='1'
const selectedPaint=()=>finishes.find(f=>f.id===recall(paintKey)&&hasPaint(f))||finishes[0]
const coveredRoads=()=>roads.filter(r=>progress(r)>=5).length
const nextPaint=()=>finishes.find(f=>f.seconds&&!hasPaint(f))
const paintCount=()=>finishes.filter(hasPaint).length-1
const paintEvent=action=>notify('strada-action',{action})
const [carsLabel,paintLabel,buy,stockName,earnHint,apexHint,pulseHint,stormHint,freeOnly]='Cars|Paint|Buy|Factory car|+5 per new 100 m · First paint unlocks give bonus coins|Up to 12% more grip while turning|Extra acceleration below 80 km/h|Up to 18% more grip on wet roads|Auto skills · Free drive only'.split('|').map(t)
const fleet=[
 {id:'stock',name:stockName,cost:0,color:'#acbdc6',skill:freeOnly},
 {id:'apex',name:'Corsa 6S · Apex',cost:40,color:'#15dfc4',skill:apexHint},
 {id:'pulse',name:'Strale 82 · Pulse',cost:125,color:'#ffae24',skill:pulseHint},
 {id:'storm',name:'Falco R · Storm',cost:260,color:'#9184ff',skill:stormHint}
]
const bonus={sun:20,sea:40,rose:80,sky:60,iris:50}
const [firstCar,offerLabel,reviewLabel,shortLabel,moreLabel]='First car available|Save & visit garage|Leave feedback|Trip|Still needed'.split('|').map(t)
const recap=$('recap')
let tripGain=0,tripSteps=0,tripSeconds=0,garageAfterSave=false,offerPending=false,offerShown=false
function affordable(){
  const {cars,coins}=fleetState()
  return fleet.find(c=>!cars.includes(c)&&coins>=c.cost)
}
const fleetKey='strada:fleet'
function fleetState(){
  const [active,...owned]=recall(fleetKey).split(',')
  const cars=fleet.filter(c=>!c.cost||owned.includes(c.id))
  const total=medalCoins+roads.reduce((sum,r)=>sum+progress(r)*5,0)+finishes.reduce((sum,f)=>sum+(hasPaint(f)?bonus[f.id]||0:0),0)
  return {cars,active:cars.find(c=>c.id===active)||fleet[0],coins:Math.max(0,total-cars.reduce((sum,c)=>sum+c.cost,0))}
}
function chooseCar(car){
  const {cars,active,coins}=fleetState()
  if(active===car)return
  const purchase=!cars.includes(car)
  if(purchase&&coins<car.cost)return
  if(purchase)cars.push(car)
  storeTrip(fleetKey,[car.id,...cars.filter(c=>c.cost).map(c=>c.id)].join(','))
  paintEvent((purchase?'buy_':'select_')+car.id)
  if(!recap.hidden){
    const next=affordable()
    recap.querySelector('.recapGarage').textContent=garageName+(next?' · '+next.name.split(' · ').pop():'')+' →'
  }
  updateGarage()
  drawGarage()
}
function carShop(){
  const {cars,active,coins}=fleetState()
  line('p',earnHint,book).className='earn'
  const grid=line('div','')
  grid.className='fleet'
  for(const c of fleet){
    const row=line('article','',grid),owned=cars.includes(c)
    row.style.setProperty('--accent',c.color)
    row.innerHTML=preview(c)
    line('strong',c.name,row)
    line('small',c.skill,row)
    const button=line('button',active===c?'✓ '+equipped:owned?equip:buy+' ◉ '+c.cost,row)
    button.dataset.car=c.id
    button.disabled=!owned&&coins<c.cost
    button.classList.toggle('available',!owned&&!button.disabled)
    if(button.disabled)line('small',moreLabel+' ◉ '+(c.cost-coins),row).className='missing'
    button.setAttribute('aria-pressed',String(active===c))
    button.onclick=()=>chooseCar(c)
  }
}
function checkOffer(){
  // On touch devices the recap already links to the affordable car.
  if(inlinePic||pad.checked||offerShown||!game||book.open||challenge||phase!=='ready'||fleetState().cars.length!==1||!affordable())return
  if(!reward.hidden){offerPending=true;return}
  offerShown=true
  flashPaint(fleet[1],firstCar+' · Apex ◉ 40',offerLabel,()=>{
    if(!game||closing)return
    garageAfterSave=true
    paintEvent('offer_click')
    change.click()
  })
  paintEvent('offer_view')
}
function recordGain(amount){
  if(!game)return
  tripGain+=amount
  if(fleetState().coins>=40)checkOffer()
}
function tripText(){
  const distance=tripSteps?(tripSteps/10).toFixed(1)+' km':'< 100 m'
  return shortLabel+' · '+distance+' · +'+tripGain+' ◉'
}
async function shareRoad(road,button){
  const link=new URL(location.origin+location.pathname)
  link.searchParams.set('utm_source','road')
  link.searchParams.set('utm_medium','share')
  link.hash='drive-'+road.pic
  const url=link.href
  notify('strada-action',{action:'share_road',road:road.pic})
  try{
    if(navigator.share)await navigator.share({title:'Strada · '+road.title,text:road.title+' · '+road.country,url})
    else await navigator.clipboard.writeText(url)
    if(!navigator.share&&button)button.textContent=t('Link copied ✓')
  }catch(error){
    if(error.name==='AbortError')return
    try{await navigator.clipboard.writeText(url);if(button)button.textContent=t('Link copied ✓')}catch{}
  }
}
const visitedKey=id=>'strada:driven:'+id
const renderPicks=recommendations({
  roads:listed,t,report:notify,
  visited:()=>new Set(listed.filter(r=>recall(visitedKey(r.id))||progress(r)).map(r=>r.id)),
  start:(road,source)=>{
    selectRoad(road)
    drive(road.id,source)
  }
})
let pickSource
const drivenHere=new Set()
function showRecap(){
  if(!tripSteps&&!tripGain&&!tripSeconds&&!tripPhotos?.hasFrame)return
  recap.replaceChildren()
  const car=affordable()
  line('strong',tripText(),recap)
  const open=line('button',car?garageName+' · '+car.name.split(' · ').pop()+' →':garageName+' →',recap)
  open.className='recapGarage'
  open.onclick=()=>{paintEvent('recap_garage');garage.click()}

  line('button',reviewLabel+' →',recap).onclick=()=>feedback.open('recap')
  const share=line('button',t('Share this road')+' →',recap)
  share.onclick=()=>shareRoad(selected,share)
  line('button',t('Race a friend')+' →',recap).onclick=()=>trialDialog(today(),'recap')
  const {coins,cars}=fleetState()
  const next=fleet.find(c=>!cars.includes(c))
  if(next&&!car)line('small', (next.cost-coins)+' '+t('coins to')+' '+next.name.split(' · ').pop(),recap)
  recap.hidden=false
  paintEvent('recap_view')
}
let rewardTimer
function hideReward(){
  clearTimeout(rewardTimer)
  reward.hidden=true
}
function flashPaint(f,text,label,action){
  hideReward()
  reward.style.setProperty('--paint',f.color)
  reward.textContent=text
  reward.hidden=false
  if(action){
    const button=line('button',label,reward)
    button.onclick=()=>{
      hideReward()
      action()
      game?.focus()
    }
  }
  rewardTimer=setTimeout(()=>{
    hideReward()
    if(offerPending){offerPending=false;checkOffer()}
  },action?7000:3400)
}
function updateGarage(){
  $('balance').textContent=fleetState().coins
  garage.classList.toggle('fresh',paintCount()>Number(recall('strada:seen')))
}
function unlockPaint(f,announce=true){
  if(hasPaint(f))return false
  storeTrip(awardKey+f.id,'1')
  updateGarage()
  if(announce){
    paintEvent('unlock_'+f.id)
    const next=nextPaint()
    if(!book.open){
      flashPaint(f,'✓ '+f.name+' +'+bonus[f.id]+' ◉'+(next?' · '+nextLabel+' '+next.seconds+' s':''),equip,()=>{
        storeTrip(paintKey,f.id)
        game?.contentWindow?.applyStradaPaint?.(f.color)
        paintEvent('equip_'+f.id)
        paintEvent('quick_paint')
        if(offerPending){offerPending=false;checkOffer()}
      })
      paintEvent('paint_view')
    }
    recordGain(bonus[f.id])
  }
  return true
}
// Credit existing local progress without fabricating new gameplay events.
if(coveredRoads()>=3)unlockPaint(finishes[4],false)
updateGarage()
function drawGarage(paints=false){
  bookStart(garageName+' · ◉ '+fleetState().coins)
  if(!canSave)line('p',tripWords[8])
  const tabs=line('div','')
  tabs.className='garageTabs'
  for(const [i,text] of [carsLabel,paintLabel+' '+paintCount()+'/'+(finishes.length-1)].entries()){
    const tab=line('button',text,tabs)
    tab.setAttribute('aria-selected',String(Boolean(i)===paints))
    tab.onclick=()=>drawGarage(Boolean(i))
  }
  if(paints)paintShop()
  else carShop()
  const last=selected
  line('button',start+' · '+last.title+' →').onclick=()=>{book.close();drive(last.id)}
}
function paintShop(){
  const grid=line('div','')
  grid.className='paints'
  const active=selectedPaint()
  for(const f of finishes){
    const owned=hasPaint(f),on=f===active
    const btn=line('button','',grid)
    btn.disabled=!owned
    btn.setAttribute('aria-pressed',String(on))
    btn.innerHTML=preview({...fleetState().active,color:f.color})
    line('strong',f.name,btn)
    line('small',on?'✓ '+equipped:owned?equip:f.seconds?runLabel+' '+f.seconds+' s':
      f.id==='sky'?threeRoads+' × 500 m · '+coveredRoads()+'/3':f.id==='aurora'?t('Weekly')+' · 24 km':tripWords[0],btn)
    btn.onclick=()=>{
      if(on||!hasPaint(f))return
      storeTrip(paintKey,f.id)
      paintEvent('equip_'+f.id)
      drawGarage(true)
      book.querySelector('.paints [aria-pressed=true]').focus()
    }
  }
}
garage.onclick=()=>{
  storeTrip('strada:seen',paintCount())
  updateGarage()
  drawGarage()
  paintEvent('garage_open')
}
function goalText(n){
  const next=goals.find(g=>g>n)
  return next?cardName+' · '+n/10+' / '+next/10+' km':'✓ '+tripWords[1]+' · 24 km'
}
function showGoal(n,won=false){
  if(challenge||phase!=='ready'||!game||visiting&&!won&&!tripSteps)return
  if(won){
    clearTimeout(awardTimer)
    goal.classList.add('won')
    goal.textContent='✓ '+cardName+' · '+n/10+' km'
    goal.style.setProperty('--filled','100%')
    notify('strada-action',{action:'card_'+n*100+'m'})
    awardTimer=setTimeout(()=>{
      awardTimer=null
      goal.classList.remove('won')
      showGoal(progress(roads.find(r=>r.id===route)))
    },2600)
  }else{
    if(awardTimer)return
    if(n===240){goal.hidden=true;return}
    const i=goals.findIndex(g=>g>n),start=goals[i-1]||0
    goal.textContent=goalText(n)
    line('span','◉ '+fleetState().coins,goal).className='coins'
    goal.style.setProperty('--filled',100*(n-start)/(goals[i]-start)+'%')
  }
  goal.hidden=false
}
function clearGoal(){
  clearTimeout(awardTimer)
  awardTimer=null
  goal.hidden=true
  goal.classList.remove('won','repair')
}
function credit(step){
  const road=roads.find(r=>r.id===route)
  if(!road)return
  if(Number.isInteger(step)&&step>0&&step<=240&&step===previousStep+1&&previousStep!==null){
    if(game)tripSteps++
    const mask=coverage(road)
    if(mask[step-1]==='0'){
      const updated=mask.slice(0,step-1)+'1'+mask.slice(step)
      storeTrip('strada:map:'+route,updated)
      const n=updated.split('1').length-1
      updateGarage()
      recordGain(5)
      showGoal(n,goals.includes(n))
      if(!pad.checked&&!challenge&&n===1&&fleetState().cars.length===1)coach.queue('coinHint')
      if(!pad.checked&&!challenge&&n===5)coach.queue('postHint')
      if(n===5&&coveredRoads()>=3)unlockPaint(finishes[4])
      if(!updated.includes('0'))notify('strada-action',{action:'stamp'})
    }
  }
  previousStep=step
}
function stageLabel(km){
  return km===3?'+'+stageBonus+' ◉':medalName({6:3,12:6,18:12}[km])
}
function stageStrip(parent,road){
  const reached=earnedStage(road)
  const strip=line('div','',parent)
  strip.className='stageStrip'
  for(const km of stages){
    const cell=line('div','',strip)
    cell.dataset.km=km
    cell.dataset.won=String(km<=reached)
    line('strong',(km<=reached?'✓ ':'')+km+' km',cell)
    line('small',stageLabel(km),cell)
  }
  return strip
}
function weeklyProgress(run,step){
  const km=stageAt(step)
  if(!km||km<=(run.reached||0))return
  run.reached=km
  const before=earnedStage(run.road)
  notify('trial_stage',{...trialInfo(run),action:'km_'+km})
  if(km<=before)return
  storeTrip(stageKey(run.road.pic),km)
  if(!before){
    medalCoins=medalBalance()
    recordGain(stageBonus)
    updateGarage()
  }
  flashPaint({color:({3:'#ffda76',6:'#e7a572',12:'#d5e3f1',18:'#ffd257'})[km]},
    '✓ '+km+' / 24 km · '+stageLabel(km))
  notify('trial_stage_award',{...trialInfo(run),action:'km_'+km})
}
function trialMeter(step){
  if(!challenge)return
  const km=challenge.km
  let text=(step/10).toFixed(1)+' / '+km+' km'
  if(km===24){
    weeklyProgress(challenge,step)
    const next=stages.find(n=>n*10>step)
    if(next)text+='  ·  '+next+' km → '+stageLabel(next)
  }
  $('dailyCount').textContent=text
}
function challengePreview(){
  const day=utcDay()
  const daily=today(day),weekly=today(day,24)
  const home=$('daily')
  home.title=daily.label+' · '+t('Race a friend')
  let promo=$('trialPreview')
  if(!promo){
    promo=document.createElement('div')
    promo.id='trialPreview'
    home.parentElement.before(promo)
  }
  promo.dataset.day=String(day)
  promo.replaceChildren()
  for(const run of [daily,weekly]){
    const {road,km}=run
    const record=readMedal(road,km)
    const button=line('button','',promo)
    button.type='button'
    button.dataset.distance=km
    const reward=record?'★'.repeat(record.stars)+' '+clockText(record.best):
      km===3?'+'+prizes[km]+' ◉':hasPaint(finishes[6])?medalName(km):'Aurora · '+paintLabel
    const header=(km===3?t('Daily'):t('Weekly'))+' · '+km+' km'
    button.title=road.title+' · '+header+' · '+reward
    button.setAttribute('aria-label',button.title)
    const medal=medallion(road,km,record?.stars,true)
    medal.setAttribute('aria-hidden','true')
    button.append(medal)
    const info=line('span','',button)
    line('small',header,info)
    line('strong',road.title,info)
    line('em',reward,info)
    button.onclick=()=>trialDialog(today(utcDay(),km),'preview')
  }
}

document.addEventListener('visibilitychange',()=>{
  const promo=$('trialPreview')
  if(!document.hidden&&!game&&promo&&Number(promo.dataset.day)!==utcDay())challengePreview()
})
function refreshTrip(){
  const last=recall('strada:last')
  const selected=roads.find(r=>r.id===last&&bookmark(r))||roads.find(bookmark)
  $('resume').hidden=!selected
  if(selected){
    $('resume').textContent=tripWords[2]+' '+selected.title+' · '+distance(bookmark(selected)/1000)+' km'
    $('resume').title=selected.title
    $('resume').onclick=()=>drive(selected.id,'resume')
  }
  $('passport').title=t('Stamps')+' · '+listed.filter(r=>progress(r)===240).length+'/'+listed.length
  const earned=roads.some(r=>progress(r)>=goals[0])
  $('passport').classList.toggle('earned',earned)


  challengePreview()
}
function line(tag,text,parent=book){
  const el=document.createElement(tag)
  el.textContent=text
  parent.append(el)
  return el
}
function bookStart(title){
  book.replaceChildren()
  const close=line('button','×')
  close.className='dismiss'
  close.setAttribute('aria-label',tripWords[6])
  close.onclick=()=>book.close()
  line('h2',title)
  book.setAttribute('aria-label',title)
  book.scrollTop=0
  if(!book.open)book.showModal()
}
function postcard(road,score,row=book,badge=0){
  const img=new Image()
  const save=line('button',tripWords[4]+' · JPG'+(badge?' · '+badge/10+' km':''),row)
  save.className='postcard'
  save.disabled=true
  img.onload=()=>{
    save.disabled=false
    save.onclick=()=>{
      const c=document.createElement('canvas'),ctx=c.getContext('2d')
      c.width=1200;c.height=800
      ctx.drawImage(img,0,0,1200,675)
      const shade=ctx.createLinearGradient(0,280,0,675)
      shade.addColorStop(0,'transparent');shade.addColorStop(1,'#0b1923')
      ctx.fillStyle=shade;ctx.fillRect(0,280,1200,395)
      ctx.fillStyle='#0b1923';ctx.fillRect(0,675,1200,125)
      if(badge){
        ctx.save()
        ctx.translate(1050,140);ctx.rotate(.16)
        ctx.fillStyle='#102329e6';ctx.strokeStyle='#ffdf97';ctx.lineWidth=5
        ctx.beginPath();ctx.arc(0,0,103,0,2*Math.PI);ctx.fill();ctx.stroke()
        ctx.textAlign='center';ctx.fillStyle='#ffdf97';ctx.font='700 23px system-ui'
        ctx.fillText('STRADA',0,-39);ctx.font='bold 41px Georgia'
        ctx.fillText(badge/10+' km',0,13)
        ctx.font='600 22px system-ui';ctx.fillText((goals.indexOf(badge)+1)+' / '+goals.length,0,58)
        ctx.restore()
      }
      ctx.fillStyle='#fff';ctx.font='bold 80px Georgia,serif';ctx.fillText(road.title,55,598,1080)
      ctx.fillStyle='#ade7db';ctx.font='bold 36px system-ui';ctx.fillText(score,55,664,1080)
      ctx.font='27px system-ui';ctx.fillStyle='#fff';ctx.fillText('STRADAGAME.COM',55,754)
      ctx.textAlign='right';ctx.fillText(new Date().toISOString().slice(0,10),1145,754)
      const link=document.createElement('a')
      link.href=c.toDataURL('image/jpeg',.9)
      link.download='Strada-'+road.pic+(badge?'-'+badge*100+'m':'')+'.jpg'
      link.click()
      notify('strada-action',{action:'postcard'})
    }
  }
  img.src='/covers/strada-'+road.pic+'.webp'
}
let visiting=null,partialSection=null,tripPhotos=null
const autoPhotos=$('autoPhotos')
function resetPhotos(){
  tripPhotos?.dispose()
  tripPhotos=null
}
function grabFrame(canvas){
  // Copy immediately in the parent. The WebGL buffer is transient and
  // the player can exit (and destroy the iframe) while the JPEG encodes.
  const copy=document.createElement('canvas')
  const scale=Math.min(1,1200/canvas.width,Math.sqrt(1200000/(canvas.width*canvas.height)))
  copy.width=Math.round(canvas.width*scale)
  copy.height=Math.round(canvas.height*scale)
  copy.getContext('2d',{alpha:false}).drawImage(canvas,0,0,copy.width,copy.height)
  return copy
}
const reportCard=(event,spot)=>notify(event,{road:spot.road,action:spot.id})
function visitSpot(spot){
  const road=roads.find(r=>r.pic===spot.road)
  selectRoad(road)
  drive(road.id,'spot',null,spot)
}
// Invite and reply links land on a light card first; the heavy engine only
// loads after the visitor chooses to start.
function inviteSpot(spot){
  bookStart(t(spot.place))
  const cover=line('img','')
  cover.className='invitationView'
  cover.alt=t(spot.place)
  cover.onerror=()=>{cover.onerror=null;cover.src='/covers/strada-'+spot.road+'.webp'}
  cover.src='/s/'+spot.id+'/preview.jpg'
  reportCard('postcard_invitation_view',spot)
  line('p',t(spot.region)+' · '+t(spot.country))
  line('p',t(spot.via==='reply'
    ?'A friend replied from this spot. Take your own photo and send one back.'
    :'A friend invites you to this spot to take your own postcard.'))
  const go=line('button',t('Start driving')+' · '+t(spot.place)+' →')
  go.className='tripOffer'
  go.onclick=()=>{
    book.close()
    reportCard('postcard_'+spot.via+'_start',spot)
    visitSpot(spot)
  }
  line('button',t('Routes')).onclick=()=>{book.close();change.click()}
}
const camera=document.createElement('button')
camera.id='spotCamera'
camera.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h4l2-3h6l2 3h4a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4.5"/></svg><span></span>'
camera.hidden=true
document.body.append(camera)
function bindSpot(frame){
  let spot
  const api=frame.contentWindow.__stradaSpot
  if(!api||challenge)return
  // The invitation belongs to this drive and this spot only.
  const invited=visiting?.via?visiting:null
  const resolveSpot=id=>invited&&invited.id===id?invited:spots.find(s=>s.id===id&&s.road===routeKey())
  const trip=tripPhotos={
    hasFrame:false,closed:false,photos:null,
    dispose(){this.closed=true;this.photos?.dispose()},
    end(target){this.target=target;this.photos?.end(target)}
  }
  const ready=import('./postcards.js').then(module=>{
    if(trip.closed)return
    trip.photos=module.createTripPhotos(reportCard,()=>{
      if(frame!==game||closing||camera.disabled||trip.closed||!api.pausePreview?.())return
      return ()=>{
        api.release()
        if(frame===game)frame.focus()
      }
    })
    if(trip.target)trip.photos.end(trip.target)
    return module
  }).catch(()=>null)
  function automatic(id,canvas,stats){
    if(game!==frame||closing||camera.disabled||trip.closed||!canvas.width||!canvas.height)return
    const place=resolveSpot(id)
    if(!place)return
    try{
      const image=grabFrame(canvas)
      trip.hasFrame=true
      ready.then(()=>{
        if(trip.closed)return
        if(!trip.photos)throw Error('Postcards unavailable')
        return trip.photos.automatic(place,image,stats)
      }).catch(()=>{if(!trip.closed)reportCard('postcard_auto_error',place)})
    }catch{reportCard('postcard_auto_error',place)}
  }
  api.watch(id=>{
    if(frame!==game)return
    spot=resolveSpot(id)
    camera.hidden=!spot
    if(spot){
      camera.classList.toggle('reply',!!spot.via)
      camera.title=t(spot.via?'Take a photo to reply':'Take a photo')+' · '+t(spot.place)
      camera.setAttribute('aria-label',camera.title)
      camera.lastElementChild.textContent=t(spot.via?'Reply':'Take a photo')
      if(spot.id==='whale-bay'&&!recall('strada:whale')){
        camera.classList.add('stamp')
        camera.onanimationend=()=>camera.classList.remove('stamp')
        storeTrip('strada:whale','1')
        reportCard('whale_stamp',spot)
      }
      reportCard('postcard_available',spot)
    }
  },autoPhotos?.checked?automatic:null)
  camera.onclick=async()=>{
    if(frame!==game||!spot||camera.disabled)return
    camera.disabled=true
    const release=()=>{
      api.release()
      if(frame===game){
        camera.disabled=false
        frame.focus()
      }
    }
    try{
      const photo=api.capture()
      if(!photo)return release()
      const place=spot,stats=api.recap?.()
      const {takePhoto}=await ready
      const record=await takePhoto(place,photo,reportCard,release,stats)
      if(!trip.closed){
        trip.hasFrame=true
        trip.photos.keep(place,record)
      }
    }catch{
      release()
      camera.lastElementChild.textContent=t('Photo unavailable. Try again.')
      reportCard('postcard_error',spot)
    }
  }
}
$('passport').onclick=()=>{
  bookStart(tripWords[1])
  if(recall('strada:whale'))line('strong','🐋 Hvalvika · 🇳🇴')
  const total=listed.reduce((n,r)=>n+progress(r),0)
  line('strong',distance(total/10)+' / '+publicDistanceKm+' km')
  line('p',canSave?tripWords[5]:tripWords[8])
  const won=[]
  for(const road of listed)for(const km of lengths){
    const record=readMedal(road,km)
    if(record)won.push({road,km,record})
  }
  const collection=line('details','')
  collection.className='trialCollection'
  line('summary',t('Medals')+' · '+won.length+' / '+(7+17*3),collection)
  if(won.length){
    const grid=line('div','',collection)
    for(const {road,km,record} of won){
      const item=line('div','',grid)
      item.append(medallion(road,km,record.stars))
      line('strong',road.title,item)
      line('small',km+' km · '+clockText(record.best),item)
    }
    collection.open=true
  }else line('button',t('Race a friend')+' →',collection).onclick=()=>trialDialog(today(),'passport')
  const staged=listed.filter(earnedStage)
  if(staged.length){
    const shelf=line('details','')
    shelf.className='trialCollection'
    line('summary',t('Weekly')+' · 24 km · '+t('Medals'),shelf)
    for(const road of staged){
      line('strong',road.title,shelf)
      stageStrip(shelf,road)
    }
  }
  const album=line('section','')
  album.id='travelAlbum'
  import('./postcards.js').then(({gallery})=>gallery(album,spot=>{book.close();visitSpot(spot)},reportCard)).catch(()=>album.remove())
  for(const road of roads){
    const n=progress(road)
    if(unlisted.has(road.id)&&!n)continue
    const row=line('section','')
    line('strong',(n===240?'✓ ':'')+road.title+' · '+distance(n/10)+' / 24 km',row)
    const bar=line('progress','',row)
    bar.max=240;bar.value=n;bar.setAttribute('aria-label',road.title)
    if(n<240)line('small',goalText(n),row)
    const badge=goals.filter(g=>g<=n).pop()
    if(badge)postcard(road,tripWords[1]+' · '+distance(n/10)+' / 24 km',row,badge)
    if(bookmark(road)){
      const resume=line('button',tripWords[2]+' · '+distance(bookmark(road)/1000)+' km',row)
      resume.onclick=()=>{book.close();drive(road.id,'resume')}
    }
  }
  postcard(roads.find(r=>r.id===recall('strada:last'))||today().road,distance(total/10)+' / '+publicDistanceKm+' km · '+tripWords[1])
  notify('strada-action',{action:'passport'})
}
refreshTrip()

const routeKey=()=>route==='play'?'italy':route
const guide=$('guide')
// A portrait-locked browser can show a landscape viewport without fullscreen
// or a new iframe. Real landscape always takes precedence.
const rotateDrive=document.createElement('button')
rotateDrive.id='rotateDrive'
rotateDrive.hidden=true
rotateDrive.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="9" width="18" height="11" rx="2"/><path d="M5 6q6-6 13-1m-4 1 5-.5-1-4M18 14v1"/></svg>'
document.body.append(rotateDrive)
function driveOrientation(){
  return innerWidth>innerHeight||document.body.classList.contains('driveWide')?'landscape':'portrait'
}
function setWide(wide){
  document.body.classList.toggle('driveWide',wide)
  rotateDrive.setAttribute('aria-pressed',String(wide))
  rotateDrive.title=t(wide?'Rotate to portrait':'Rotate to landscape')
  rotateDrive.setAttribute('aria-label',rotateDrive.title)
}
setWide(false)
// The engine cancels cruise on blur. A pointer tap here only changes layout.
rotateDrive.addEventListener('pointerdown',event=>event.preventDefault())
rotateDrive.onclick=()=>{
  if(!game||closing)return
  setWide(!document.body.classList.contains('driveWide'))
  notify('drive_rotate',{action:driveOrientation()})
  if(challenge&&!guide.hidden&&phase==='ready')showHelp()
  game.focus()
}
const connection=navigator.connection
function slowConnection(){
  return connection?.saveData || ['slow-2g','2g','3g'].includes(connection?.effectiveType) ||
    (connection?.downlink>0 && connection.downlink<1.5)
}
// Warm at most one selected engine. Never download models before a player starts.
function canWarm(){
  return !inlinePic&&!game&&!document.hidden&&!slowConnection()&&connection?.effectiveType==='4g'&&connection.downlink>=5
}
window.addEventListener('load',()=>setTimeout(async()=>{
  if(!canWarm())return
  try{
    const files=await (await fetch('/engines.json',{priority:'low'})).json()
    const trial=parseTrial(location.hash)
    const key=trial?today(trial.date,trial.km).road.pic:selected.pic
    if(canWarm()&&files[key]?.startsWith(root+key+'/assets/')){
      const link=document.createElement('link')
      link.rel='prefetch'
      link.as='script'
      link.href=files[key]
      link.crossOrigin='anonymous'
      link.fetchPriority='low'
      document.head.append(link)
    }
  }catch{} // Optional hint, never block the normal launch.
},800),{once:true})
const slowNetwork=slowConnection()
// Safari reports no memory and clamps every iPhone to 4 cores, so core counts only count beside a memory figure.
const ram=navigator.deviceMemory,cores=ram?navigator.hardwareConcurrency:undefined
const weak=slowNetwork||touch&&((ram||8)<=4||(cores||8)<=6||
  (ram<=8&&Math.min(screen.width,screen.height)<=480&&connection?.downlink<4)||
  (!ram&&Math.min(screen.width,screen.height)<=480))
let smooth=false,preferSmooth=touch&&((ram||8)<=2||(cores||8)<=4)
try{preferSmooth ||= sessionStorage.getItem('strada:smooth')==='1'}catch{}
let preferLite=weak
try{preferLite ||= sessionStorage.getItem('strada:lite')==='1'}catch{}
function downgrade(){
  if(!smooth)graphics.value='lite'
  preferLite=lite=true
  try{sessionStorage.setItem('strada:lite','1')}catch{}
}
const liteText=()=>smooth?t('Smooth'):t('Lite')
let autoRecovery = false
let attempt=0,startedAt=0,readyReported=false
let insights,finished=false
function driveSnapshot(){
  const doc=game?.contentDocument
  return {ready:readyReported,phase,finished,load:loadStats(),
    seconds:doc?.defaultView?.__stradaMoving||0,
    overlay:doc?.getElementById('overlay')?.hidden===false||!!document.querySelector('.travelCard[open]'),
    auto:doc?.getElementById('autoGas')?.getAttribute('aria-pressed')==='true'}
}
function loadStats(){
  const load_ms=Math.round(performance.now()-startedAt)
  const load_band=load_ms<3000?'under_3s':load_ms<8000?'3_8s':load_ms<15000?'8_15s':'15s_plus'
  return {attempt,load_ms,load_band,lite:lite?'yes':'no'}
}
// Probe only after a graphics failure to avoid allocating an extra context on healthy devices.
function hasWebGL(){
  try{
    const gl=document.createElement('canvas').getContext('webgl2')
    if(!gl)return false
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  }catch{return false}
}
let failedPack='',errorReported=false,lite=false,hintTimer,contextTimer
const coach=createCoach({recall,storeTrip,notify,available:()=>game&&phase==='ready'&&!closing&&!document.hidden&&
  !book.open&&!challenge&&reward.hidden&&!awardTimer,onSkip:id=>feedback.askSkipReason(id)})
function clearHelp(){
  coach.clear()
  hideReward()
  clearGoal()
  delete guide.dataset.lesson
  clearTimeout(hintTimer)
  clearTimeout(contextTimer)
  guide.hidden=true
}
function showHelp(){
  if(!challenge){
    coach.welcome(game,pad.checked?tip():keys,pad.checked,assisted(),steering.value==='wheel')
    return
  }
  if(!pad.checked)return
  try{if(driveOrientation()==='landscape'&&recall('strada:lesson')===tip()){guide.hidden=true;return}}catch{}
  const rotate=t('Rotate to landscape')
  guide.textContent=(driveOrientation()==='portrait'?rotate+' · ':'')+tip()
  guide.hidden=false
  clearTimeout(hintTimer)
  hintTimer=setTimeout(()=>{guide.hidden=true},6500)
}
matchMedia('(orientation: portrait)').addEventListener?.('change',event=>{
  if(!event.matches)setWide(false)
  if(game&&!guide.hidden&&phase==='ready')showHelp()
})
function fail(reason,noWebGL=false,recovering=false){
  clearHelp()
  const stats=loadStats()
  if(['graphics','range'].includes(reason))downgrade()
  if(noWebGL){
    if(game&&phase!=='ready')game.hidden=true
    guide.textContent=t('This drive needs WebGL 2. Use a browser with graphics acceleration enabled.')
    guide.hidden=false
  }
  $('dailyCount').hidden=true
  fm.hidden=true
  stopRadio()
  retry.hidden=noWebGL
  retry.textContent=lite?again+' · '+liteText():isHD()?lightRetry:again
  if(errorReported)return
  errorReported=true
  const detail={reason,phase,action:phase,pack:failedPack,...stats}
  feedback.showError(detail)
  notify('minigames-player-error',detail)
  if(!recovering&&!readyReported){
    notify('drive_load_failed',detail)
    inlineStatus(noWebGL?'unsupported':'failed')
  }
}
// Retire the outgoing WebGL context before allocating the next route.
function releaseFrame(){
  const old=game
  if(!old)return
  game=null
  try{
    const canvas=old.contentDocument?.querySelector('#world[data-engine]')
    const gl=canvas?.getContext('webgl2')
    if(gl&&!gl.isContextLost())gl.getExtension('WEBGL_lose_context')?.loseContext()
  }catch{} // The browser may already have discarded the frame.
  old.remove()
}
let reconnect=null,safeGraphics=false,initialBookmark=0
function protectGraphics(){
  if(!pad.checked)return
  safeGraphics=true
  preferSmooth=smooth=lite=true
  try{sessionStorage.setItem('strada:graphicsInterrupted','1')}catch{}
}
function recoverLaunch(fullTextures=false){
  downgrade()
  if(navigator.onLine!==false)return mount(true,fullTextures)
  // Do not spend the one automatic retry while disconnected.
  reconnect={frame:game,fullTextures}
  guide.textContent=t('Offline. Reconnecting when your network returns…')
  guide.hidden=false
}
window.addEventListener('online',()=>{
  if(reconnect?.frame===game&&game&&phase!=='ready'&&!closing)mount(true,reconnect.fullTextures)
})
function mount(retrying=false,fullTextures=false){
  reconnect=null
  feedback.hideError()
  clearHelp()
  attempt++
  autoRecovery = !retrying
  errorReported=false
  phase='boot'
  failedPack=''
  $('dailyCount').hidden=true
  stopRadio()
  const wx=challenge?.wx||weather.value
  const car=fleetState().active
  notify('strada-load',{attempt,lite:lite?'yes':'no',hd:isHD(),weather:wx,route:routeKey(),retrying,daily:!!challenge,continuing,edition:challenge?'stock':car.id})
  clearTimeout(timer)
  fm.hidden=true
  releaseFrame()
  retry.hidden=true
  originURL=location.origin
  const query=new URLSearchParams({wx,music:music.value})
  // The Italian engine defaults to English and metric without a lang override.
  // Its saved Speed units setting still takes precedence.
  const paint=selectedPaint()
  if(!challenge&&car.cost){
    query.set('edition',car.id)
    if(paint.id==='stock')query.set('finish',car.color.slice(1))
  }
  if(!challenge&&paint.id!=='stock')query.set('finish',paint.color.slice(1))
  if(challenge){query.set('daily','1');query.set('km',challenge.km)}
  if(visiting)query.set('spot',visiting.id)
  if(continuing)query.set('resume','1')
  // Retry with the full local model packs. Only texture failures need to
  // bypass the compact texture set too. Both paths stay on this origin.
  if(retrying&&(!safeGraphics||fullTextures))query.set('backup',fullTextures?'1':'lite')
  if(safeGraphics)query.set('safe','1')
  if(lite)query.set('lite','1')
  else if(isHD())query.set('hd','1')
  if(smooth)query.set('smooth','1')
  else if(pad.checked&&!isHD())query.set('adaptiveMobile','1')
  if(pad.checked)query.set('touch','1')
  if(lab)query.set('lab',lab)
  if(!safeGraphics&&!retrying&&graphics.value==='auto'&&!smooth&&!slowConnection()&&
    (!lite||!preferSmooth&&(ram||8)>=4)){
    query.set('detail','auto')
  }
  if(easyDrive()){
    query.set('easy','1')
    if(steering.value==='buttons')query.set('arrows','1')
  }
  const path=root+routeKey()+'/'
  game=document.createElement('iframe')
  const currentRoad=roads.find(r=>r.id===route)
  game.title=currentRoad.title
  game.allow='fullscreen; gamepad; autoplay'
  if(typeof WebGL2RenderingContext==='undefined'){
    fail('graphics',true)
    insights?.end('unsupported')
    insights=null
    return
  }
  game.addEventListener('load',event=>localizeDrive(event.currentTarget,currentRoad))
  game.src=originURL+path+'?'+query
  document.body.insertBefore(game,retry)
  // Give immediate feedback while switching mirrors, including before the
  // replacement frame has loaded any HTML. Never cover a running drive.
  guide.dataset.lesson=(pad.checked?tip():keys)+(challenge?'':' · '+goalText(progress(roads.find(r=>r.id===route))))
  if(!retrying){
    guide.textContent=game.title+' · '+loading+(lite?' · '+liteText():'')
    guide.hidden=false
  }else{
    guide.textContent=smooth?again+' · '+liteText():t('Retrying in Lite mode…')
    guide.hidden=false
  }
  // Give progressing downloads more time. Background time does not count.
  let idle=0,loadProgress=-1,last=performance.now(),lastPhase=phase
  const frame=game
  let background=document.hidden,visibleMs=0,slowReported=false
  let resources=0,received=0
  function check(){
    if(frame!==game||errorReported||phase==='ready')return
    const now=performance.now()
    const delta=document.hidden||background?0:Math.min(now-last,2000)
    if(delta>0){
      idle+=delta
      visibleMs+=delta
      if(!slowReported&&visibleMs>=10000){
        slowReported=true
        notify('strada-action',{action:'wait_'+phase.replace('-','_')})
      }
    }
    background=document.hidden
    if(phase!==lastPhase){lastPhase=phase;idle=0}
    last=now
    // Whole model packs may finish while the visual progress bar is waiting
    // for a different asset. Count completions only during the download phase.
    const doc=frame.contentDocument
    // A slow pack may still be streaming long after the last file finished.
    // Count bytes only during startup, never during shader compilation.
    if(doc&&(phase==='assets'||phase==='boot')){
      const bytes=doc.defaultView?.__stradaPackBytes||0
      if(bytes>received){received=bytes;idle=0}
    }
    if(phase==='assets'&&doc){
      const count=doc.defaultView.performance.getEntriesByType('resource').length
      if(count>resources){resources=count;idle=0}
    }
    const loader=doc?.getElementById('load')
    const next=parseFloat(loader?.style.getPropertyValue('--loaded'))||0
    if(next>loadProgress){loadProgress=next;idle=0}
    // The engine exposes a fraction, not an estimate based on elapsed time.
    if(!document.hidden && !guide.hidden && !reconnect){
      const status=next>0&&next<1 ? Math.floor(next*100)+'%' :
        received>0&&phase==='assets' ? (received/1048576).toFixed(1)+' MB' : ''
      const label=[game.title,idle>=8000?t('Still loading'):retrying?t('Retrying…'):loading,status,lite?liteText():''].filter(Boolean).join(' · ')
      if(guide.textContent!==label)guide.textContent=label
    }
    if(delta>0)insights?.loading(delta,idle)
    // Give compiling shaders more time than a stalled download.
    const limit=retrying?35000:phase==='warmup'||phase==='scene'?24000:phase==='assets'?20000:15000
    if(idle>=limit){
      fail('stalled',false,autoRecovery)
      if(autoRecovery)recoverLaunch()
      return
    }
    timer=setTimeout(check,1000)
  }
  timer=setTimeout(check,1000)
}
retry.onclick=()=>{
  if(readyReported){
    // A replacement iframe needs new input, camera and telemetry bindings.
    if(!challenge&&!visiting){
      const saved=bookmark(roads.find(r=>r.id===route))
      continuing=!!saved&&(continuing||saved!==initialBookmark)
    }
    if(challenge)challenge.reached=0
    readyReported=false
    startedAt=performance.now()
    resetPhotos()
    camera.hidden=true
    camera.disabled=false
    camera.onclick=null
  }
  downgrade()
  mount(true,!safeGraphics||!!failedPack)
}
if(inlinePic)window.addEventListener('message',e=>{
  if(e.source!==window.parent||e.origin!==location.origin||e.data?.route!==inlinePic)return
  if(e.data.type==='strada-inline-focus'){
    if(game?.dataset.ready)game.focus()
    return
  }
  if(e.data.type!=='strada-inline-close')return
  if(game)change.click()
  else inlineStatus('exited')
})
change.onclick=()=>{
  if(!game||closing)return
  if(phase!=='ready')return leave()
  closing=setTimeout(leave,180)
  game.contentWindow.postMessage({type:'save-trip'},originURL)
}
function leave(reason='routes'){
  reconnect=null
  feedback.hideError()
  stopRadio()
  const moving=game?.contentWindow?.__stradaMoving||0
  tripSeconds=Math.max(tripSeconds,moving)
  if(!readyReported&&!errorReported)notify('drive_load_cancel',{phase,action:phase,...loadStats()})
  const exit=insights?.end(garageAfterSave?'garage':reason)
  insights=null
  notify('strada-leave',{...exit,seconds:moving})
  clearTimeout(closing)
  closing=0
  challenge=null
  $('dailyCount').hidden=true
  refreshTrip()
  clearHelp()
  clearTimeout(timer)
  fm.hidden=true
  camera.hidden=true
  camera.onclick=null
  visiting=null
  releaseFrame()
  rotateDrive.hidden=true
  setWide(false)
  if(inlinePic){
    retry.hidden=change.hidden=true
    resetPhotos()
    inlineStatus('exited')
    return
  }
  menu.hidden=false
  retry.hidden=change.hidden=true
  selectRoad(roads.find(r=>r.id===route))
  quickDrive.focus({preventScroll:true})
  showRecap()
  renderPicks(recap.hidden?null:route)
  tripPhotos?.end(recap)
  requestAnimationFrame(reportMenu)
  if(garageAfterSave){garageAfterSave=false;garage.click()}
}
function drive(id,mode='drive',run=null,spot=null){
  if(game)return
  resetPhotos()
  pickSource=mode==='featured'||mode==='recap'?mode:null
  visiting=spot
  camera.disabled=false
  recap.hidden=true
  round=tripGain=tripSteps=tripSeconds=0
  offerShown=offerPending=garageAfterSave=false
  challenge=run?{...run,reached:0}:null
  continuing=mode==='resume'
  initialBookmark=bookmark(roads.find(r=>r.id===id))
  previousStep=null
  if(!challenge&&!visiting)storeTrip('strada:last',id)
  if(!challenge&&location.hash)history.replaceState(null,'','#road-'+roads.find(r=>r.id===id).pic)
  route=id
  runId++
  attempt=0
  startedAt=performance.now()
  readyReported=false
  safeGraphics=false
  try{safeGraphics=pad.checked&&graphics.value==='auto'&&sessionStorage.getItem('strada:graphicsInterrupted')==='1'}catch{}
  smooth=safeGraphics||graphics.value==='smooth'||(pad.checked&&graphics.value==='auto'&&preferSmooth)
  lite=!lab&&(smooth||Boolean((graphics.value==='lite'||preferLite||slowConnection())&&!isHD()))
  finished=false
  insights=watchDrive((event,details)=>{
    notify(event,details)
    if(spot?.via&&event==='drive_run_60s')reportCard('postcard_friend_60s',spot)
  },driveSnapshot,pad.checked?done=>sampleCadence(game.contentWindow,done):null)
  notify('drive_request',{action:mode})
  window.scrollTo(0,0)
  notify('strada-menu',{action:challenge?'daily':continuing?'resume':mode==='quick'?'quick':'card',route:routeKey()})
  menuSeen=false
  menu.hidden=true
  change.hidden=false
  rotateDrive.hidden=!(touch||pad.checked)||!!inlinePic
  mount()
}
window.addEventListener('message',e=>{
  if(!game||e.source!==game.contentWindow||e.origin!==originURL)return
  const event=e.data?.strada
  if(event==='saved'&&closing)return leave()
  if(closing)return
  if(event==='stage'||event==='ready')localizeDrive(game,roads.find(r=>r.id===route))
  if(event==='stage'){if(phase!=='ready')phase=e.data.phase;return}
  if(event==='detail')return notify('drive_quality_change',{action:e.data.action})
  if(event==='mobile-smooth'&&pad.checked&&!smooth&&!isHD()){
    smooth=preferSmooth=true
    try{sessionStorage.setItem('strada:smooth','1')}catch{}
    return notify('drive_quality_change',{action:'smooth',frame_band:'under_24'})
  }
  if(event==='smooth-sample'&&smooth&&['under_24','24_44','45_plus'].includes(e.data.band)){
    return notify('drive_smooth_sample',{frame_band:e.data.band})
  }
  if(event==='mobile-tier'&&smooth&&['reconstruct','recover','reconstruct_off'].includes(e.data.action)){
    return notify('drive_quality_change',{action:e.data.action})
  }
  if(event==='reconstruct-sample'&&smooth&&['under_24','24_44','45_plus'].includes(e.data.band)){
    return notify('drive_reconstruct_sample',{frame_band:e.data.band})
  }
  if(event==='mobile-compact'&&smooth)return notify('drive_quality_change',{action:'compact',frame_band:'under_24'})
  if(event==='compact-sample'&&smooth&&['under_24','24_44','45_plus'].includes(e.data.band)){
    return notify('drive_compact_sample',{frame_band:e.data.band})
  }
  if(event==='pack-recovered')return notify('strada-action',{action:'pack_recovered'})
  if(event==='origin'){
    if(finished&&tripPhotos){
      resetPhotos()
      camera.hidden=true
      bindSpot(game)
    }
    finished=false
    insights?.restart()
    previousStep=Math.floor(e.data.distance/100)
    partialSection=visiting&&e.data.distance%100?previousStep+1:null
    if(e.data.compat)notify('strada-action',{action:'compat_decode'})
    return
  }
  if(event==='distance'){
    // A link can place the car partway through a 100 m section.
    if(partialSection!==null&&e.data.step===partialSection){
      previousStep=partialSection
      partialSection=null
    }else credit(e.data.step)
    if(challenge)trialMeter(e.data.step)
    return
  }
  if(event==='daily-finish'){
    if(!challenge||(e.data.km??3)!==challenge.km)return
    finished=true
    $('dailyCount').hidden=true
    return result(e.data.ms)
  }
  if(event==='daily-cancel'){
    if(challenge)notify('trial_cancel')
    challenge=null
    $('dailyCount').textContent=tripWords[9]
    setTimeout(()=>{if(!challenge)$('dailyCount').hidden=true},3500)
    return
  }
  if(event==='context-lost'){
    delete game.dataset.ready
    clearHelp()
    const frame=game
    if(readyReported&&!challenge&&!finished)frame.contentWindow.postMessage({type:'save-trip'},originURL)
    notify('strada-context',{action:'lost',phase,lost:true,seconds:Math.floor(frame.contentWindow.__stradaMoving||0)})
    protectGraphics()
    contextTimer=setTimeout(()=>{
      if(frame!==game||closing||errorReported)return
      const recover=autoRecovery&&!readyReported
      fail('graphics',false,recover)
      if(recover)recoverLaunch()
    },8000)
    return
  }
  if(event==='context-restored'){
    notify('strada-context',{action:'restored',phase,lost:false})
    clearTimeout(contextTimer)
    if(!readyReported)return
    clearHelp()
    retry.hidden=true
    feedback.hideError()
    errorReported=false
    game.dataset.ready='true'
    fm.hidden=false
    showGoal(progress(roads.find(r=>r.id===route)))
    if(challenge)$('dailyCount').hidden=false
    return
  }
  if(['moving-10','moving-60','moving-180','moving-300','moving-600'].includes(event)){
    const seconds=Number(event.slice(7))
    tripSeconds=Math.max(tripSeconds,seconds)
    const f=finishes.find(item=>item.seconds===seconds)
    if(f&&phase==='ready')unlockPaint(f)
    if(!challenge&&phase==='ready'){
      if(seconds===10&&!pad.checked)coach.queue('camera',' · C')
      if(seconds===180&&!pad.checked)coach.queue('raceHint')
    }
    if(pickSource&&(seconds===60||seconds===180))notify('route_pick_'+seconds+'s',{action:pickSource})
    return notify('strada-moving',{seconds,lite:lite?'yes':'no'})
  }
  if(event==='radio-stop')return stopRadio()
  if(event==='error'||event==='ready'){
    clearTimeout(timer)
    retry.hidden=event==='ready'
    if(event==='error'){
      const message=game.contentDocument?.getElementById('loadMessage')?.textContent||''
      if(errorReported)return
      failedPack=e.data.pack
      phase=e.data.phase||phase
      const reason=e.data.reason||(/WebGL|graphics acceleration/i.test(message)?'graphics':/fetch|network|download|load .+[(]/i.test(message)?'network':'runtime')
      // A single automatic recovery during startup. Never reset a live drive.
      const unsupported=reason==='graphics'&&!readyReported&&(!autoRecovery||!pad.checked)&&!hasWebGL()
      if(readyReported&&!challenge&&!finished)game.contentWindow.postMessage({type:'save-trip'},originURL)
      if(!unsupported&&['graphics','runtime','range'].includes(reason))protectGraphics()
      const recover=autoRecovery && !unsupported && ['graphics','network','decode','integrity','texture','range','runtime','timeout_45s','stalled'].includes(reason)
      fail(reason,unsupported,recover)
      if(recover)recoverLaunch(reason==='texture')
    }
    if(event==='ready'){
      if(!readyReported){
        if(pad.checked)bindDrive(game,{assist:assisted(),buttons:steering.value==='buttons',report:notify})
        const doc=game.contentDocument
        const hudStyle=doc.createElement('style')
        hudStyle.textContent='#hud #signal{top:max(56px,8vh);padding:3px 9px;border-radius:8px;background:#101820da}@media(max-width:750px){#hud #signal{top:102px}}'
        doc.head.append(hudStyle)
        const signal=doc.getElementById('signal')
        if(signal){
          const sync=()=>{if(game?.contentDocument===doc)goal.classList.toggle('repair',!signal.hidden)}
          new MutationObserver(sync).observe(signal,{attributes:true,attributeFilter:['hidden']})
          sync()
        }
        bindSpot(game)
        if(visiting)reportCard('postcard_visit_ready',visiting)
        if(visiting?.via)reportCard('postcard_friend_ready',visiting)
        readyReported=true
        insights?.ready()
        notify('minigames-player-ready',{...loadStats(),gpu:graphicsChip(game.contentDocument?.querySelector('canvas')?.getContext('webgl2')),device_memory:memoryTier()})
        if(attempt>1)notify('drive_recovered',loadStats())
      }
      errorReported=false
      clearHelp()
      reconnect=null
      autoRecovery=false
      phase='ready'
      if(challenge){
        trialMeter(0)
        $('dailyCount').hidden=false
      }
      showGoal(progress(roads.find(r=>r.id===route)))
      game.focus()
      game.dataset.ready='true'
      inlineStatus('ready')
      fm.hidden=false
      if(music.value==='radio')openRadio(true)
      else showHelp()
    }
  }
  if(event==='finish'){
    const panel=game.contentWindow.__stradaSpot?.finishPanel?.()
    if(panel)tripPhotos?.end(panel)
    finished=true
    credit(240)
    coach.clear()
    clearGoal()
    offerPending=false
    const car=inlinePic?null:affordable()
    flashPaint(car||fleet[0],tripText(),car?garageName+' · '+car.name.split(' · ').pop():t('Routes'),()=>{
      garageAfterSave=!!car
      change.click()
    })
  }
  if(event==='drive'||event==='finish'){
    if(event==='drive'){
      if(round===0){
        storeTrip(visitedKey(route),'1')
        if(drivenHere.size===1&&!drivenHere.has(route))notify('drive_other_route',{action:pickSource||'other'})
        drivenHere.add(route)
        if(pickSource)notify('route_pick_start',{action:pickSource})
        notify('drive_start',{lite:lite?'yes':'no'})
        if(visiting?.via)reportCard('postcard_friend_start',visiting)
        insights?.start()
        if(!challenge)coach.started()
        if(guideSource){
          notify('guide_drive_start',{action:guideSource})
          guideSource=null
        }
        const current=game
        if(pad.checked)sampleCadence(current.contentWindow,frame_band=>{
          if(game!==current||closing)return
          insights?.cadence(frame_band)
          const fallback=frame_band==='under_24'&&!smooth&&!lite&&graphics.value==='auto'
          notify('drive_performance',{frame_band,lite:lite?'yes':'no',action:fallback?'lite_next':'keep'})
          if(fallback){
            preferLite=true
            try{sessionStorage.setItem('strada:lite','1')}catch{}
          }
        })
        if(challenge){
          notify('trial_start')
          storeTrip('strada:trialDay:'+challenge.km,utcDay())
        }
      }
      round++
      // Touch players see garage progress in the recap instead of over the road.
      if(!pad.checked||challenge){
        const next=nextPaint()
        const car=fleetState().active
        if(car.cost&&!challenge)flashPaint(car,car.name+' · '+car.skill)
        else if(!challenge&&fleetState().cars.length===1&&affordable())checkOffer()
        else if(next)flashPaint(next,garageName+' · '+next.name+' · '+runLabel+' '+next.seconds+' s')
      }
      clearTimeout(hintTimer)
      guide.hidden=true
      if(pad.checked&&challenge)storeTrip('strada:lesson',tip())
    }
    if(event==='finish')notify('drive_finish',{round})
  }
})


function medalName(km){return t({3:'Bronze medal',6:'Silver medal',12:'Gold medal',24:'Legend medal'}[km])}
const trialInfo=run=>({road:run.road.pic,trial:run.target?'friend':'daily',trial_km:run.km})
function trialDialog(run,source='invite'){
  notify('trial_open',{action:source,...trialInfo(run)})
  bookStart(t('Race a friend'))
  const lengthsBar=line('div','')
  lengthsBar.className='trialLengths'
  const panel=line('div','')
  panel.className='trialPanel'
  const cover=line('img','',panel)
  cover.alt=''
  const badge=line('div','',panel)
  const label=line('h3','')
  const stat=line('small','')
  stat.setAttribute('aria-live','polite')
  if(run.target){
    const target=line('div','',book)
    target.className='friendTime'
    line('small',t('Time to beat'),target)
    line('strong',clockText(run.target),target)
  }
  const prize=line('p','')
  prize.className='earn'
  const milestones=line('div','')
  const rules=line('small',t('Same car and weather. Changing car, mode or weather ends the trial.'))
  rules.className='trialRules'
  const startButton=line('button',t('Start trial →'))
  startButton.className='trialStart'
  startButton.onclick=()=>{book.close();drive(run.road.id,'daily',run)}
  function show(){
    const {km,road,period,key}=run
    const record=readMedal(road,km)
    milestones.replaceChildren()
    if(km===24)stageStrip(milestones,road)
    for(const b of lengthsBar.children)b.setAttribute('aria-pressed',String(Number(b.dataset.km)===km))
    cover.src='/covers/strada-'+road.pic+'.webp'
    badge.replaceChildren(medallion(road,km,record?.stars))
    label.textContent=run.label+' · '+km+' km'
    stat.textContent=(km===24?t('Weekly'):t('Daily'))+' · '+new Date(period*86400000).toISOString().slice(0,10)+' UTC · '+tripWords[3]+' '+(recall(key)?clockText(Number(recall(key))):'—')
    const reward=km===24?'Aurora · '+paintLabel:'+'+prizes[km]+' ◉'
    prize.textContent=record?'★'.repeat(record.stars)+' · '+clockText(record.best)+' · '+medalName(km):
      t('First finish')+' · '+medalName(km)+(km!==24||!hasPaint(finishes[6])?' · '+reward:'')
    startButton.textContent=t('Start trial →')+'  '+km+' km'
  }
  if(!run.target){
    for(const km of lengths){
      const b=line('button',km+' km',lengthsBar)
      b.dataset.km=km
      b.onclick=()=>{
        run=today(utcDay(),km)
        notify('trial_select',trialInfo(run))
        show()
      }
    }
    const share=line('button',t('Share this road'))
    share.onclick=()=>shareRoad(run.road,share)
  }else lengthsBar.remove()
  show()
}
$('daily').onclick=()=>trialDialog(today(),'home')
function trialPicture(run,ms,medal,inviteLink){
  const source=game.contentWindow
  const preview=line('div','')
  preview.className='trialPhoto'
  const save=line('button',tripWords[4]+' · JPG')
  save.className='postcard'
  save.disabled=true
  const name='Strada-'+run.road.pic+'-'+run.km+'km.jpg'
  const score=run.km+' km · '+clockText(ms)
  function prepare(photo,action){
    if(!preview.isConnected)return
    const card=finishCard(photo,run.road,score,medal,inviteLink?t('Beat my time'):'')
    card.setAttribute('aria-label',run.label+' · '+score)
    preview.append(card)
    save.disabled=false
    save.onclick=()=>{
      const link=document.createElement('a')
      link.href=card.toDataURL('image/jpeg',.92)
      link.download=name
      link.click()
      notify('trial_postcard',{...trialInfo(run),action})
    }
    if(!navigator.canShare||!navigator.share||!inviteLink)return
    card.toBlob(blob=>{
      if(!blob||!preview.isConnected)return
      const file=new File([blob],name,{type:'image/jpeg'})
      const data={files:[file],text:run.label+' · '+score+' #StradaGame '+inviteLink}
      if(!navigator.canShare(data))return
      const share=document.createElement('button')
      share.textContent=t('Share postcard')
      share.onclick=async()=>{
        try{
          notify('trial_postcard_share_click',trialInfo(run))
          await navigator.share(data)
          notify('trial_postcard_share',trialInfo(run))
        }catch(e){
          notify(e.name==='AbortError'?'trial_postcard_share_cancel':'trial_postcard_share_error',trialInfo(run))
          if(e.name!=='AbortError')share.remove()
        }
      }
      save.after(share)
    },'image/jpeg',.92)
  }
  // Finish may be reported just before a throttled renderer presents its next frame.
  const deadline=performance.now()+900
  function capture(){
    if(!preview.isConnected||game?.contentWindow!==source)return
    if(source.stradaFinishFrame?.width)return prepare(source.stradaFinishFrame,'finish')
    if(performance.now()<deadline)return requestAnimationFrame(capture)
    const fallback=new Image()
    fallback.onload=()=>prepare(fallback,'cover')
    fallback.src='/covers/strada-'+run.road.pic+'.webp'
  }
  medal.ready.then(capture)
}
function result(ms){
  if(!challenge||!Number.isInteger(ms)||ms<=0)return
  const run=challenge
  const {km,road,key}=run
  notify('strada-action',{action:'trial_finish',ms,target:run.target||null})
  challenge=null
  const best=Math.min(Number(recall(key))||ms,ms)
  storeTrip(key,best)
  const old=readMedal(road,km),record=medalRecord(old,ms)
  record.paid=old?old.paid:!!prizes[km]&&(km!==3||hasPaint(finishes[5]))
  storeTrip(medalKey(road.pic,km),JSON.stringify(record))
  medalCoins=medalBalance()
  bookStart(t('Time trial finished'))
  const podium=line('div','')
  podium.className='trialPodium'
  const medal=medallion(road,km,record.stars)
  podium.append(medal)
  const summary=line('div','',podium)
  line('small',medalName(km)+' · '+run.label,summary)
  line('strong',km+' km · '+clockText(ms),summary)
  line('small',canSave?t('Personal best')+' · '+clockText(best):tripWords[8],summary)
  if(!old||record.stars>old.stars)notify('trial_medal',{...trialInfo(run),action:old?'star':'earned'})
  if(!old&&prizes[km]){
    recordGain(prizes[km])
    line('p',t('First finish')+' · +'+prizes[km]+' ◉').className='earn'
  }
  if(km===3&&unlockPaint(finishes[5],false)){
    // The 3 km medal pays the existing Iris bonus, never both on the same run.
    line('small','Iris · '+unlocked)
  }
  if(km===24&&unlockPaint(finishes[6],false))line('p','Aurora · '+unlocked).className='earn'
  updateGarage()
  if(run.target){
    const diff=ms-run.target
    line('p',diff===0?t('Dead heat!'):(Math.abs(diff)/1000).toFixed(3)+' s '+t(diff<0?'faster than your friend':'slower than your friend'))
  }
  const hash=trialHash(run,ms)
  let inviteLink
  if(parseTrial(hash)){
    const link=new URL(location.origin+location.pathname)
    link.searchParams.set('utm_source','challenge')
    link.searchParams.set('utm_medium','share')
    link.hash=hash
    const url=link.href
    inviteLink=url
    const words=()=>t('Beat my time')+' · '+clockText(ms)+' · '+km+' km · '+run.label
    function manualCopy(button){
      const input=line('input','')
      button.after(input)
      input.readOnly=true
      input.value=url
      input.setAttribute('aria-label',t('Copy challenge link'))
      input.focus()
      input.select()
      button.disabled=true
      notify('trial_copy_manual',trialInfo(run))
    }
    async function copyLink(button){
      notify('trial_copy_click',trialInfo(run))
      try{
        await navigator.clipboard.writeText(url)
        button.textContent=t('Link copied ✓')
        notify('trial_copy',trialInfo(run))
        return true
      }catch{
        notify('trial_copy_error',trialInfo(run))
        if(button.isConnected)manualCopy(button)
        return false
      }
    }
    const share=line('button',t(navigator.share?'Beat my time':'Copy challenge link')+' · '+clockText(ms))
    share.className='tripOffer'
    share.onclick=async()=>{
      const action=navigator.share?'native':'copy'
      notify('trial_share_click',{...trialInfo(run),action})
      try{
        if(navigator.share)await navigator.share({title:'Strada · '+km+' km',text:words(),url})
        else if(!await copyLink(share))return
        if(action==='native')notify('trial_native_success',trialInfo(run))
        notify('strada-action',{action:'trial_share',...trialInfo(run),day:run.day})
      }catch(error){
        const cancelled=error.name==='AbortError'
        notify(cancelled?'trial_share_cancel':'trial_share_error',{...trialInfo(run),action:'native'})
        // A dismissal never writes to the clipboard or opens another share sheet.
        if(share.isConnected&&copy){
          copy.classList.add('suggestCopy')
          copy.scrollIntoView({block:'nearest'})
          copy.focus({preventScroll:true})
        }
      }
    }
    let copy
    if(navigator.share){
      copy=line('button',t('Copy challenge link'))
      copy.className='trialCopy'
      copy.onclick=()=>copyLink(copy)
    }
    const wa=line('a','WhatsApp')
    wa.className='tripWa'
    wa.target='_blank'
    wa.rel='noopener'
    wa.href='https://wa.me/?text='+encodeURIComponent(words()+'\n'+url)
    wa.onclick=()=>notify('strada-action',{action:'trial_whatsapp',...trialInfo(run),day:run.day})
  }
  trialPicture(run,ms,medal,inviteLink)
  if(inviteLink)line('button',t('Share not working?')).onclick=()=>feedback.open('trial_share',{category:'share'})
  line('button',t('Try again')).onclick=()=>{notify('trial_retry',trialInfo(run));book.close();leave('trial_retry');drive(run.road.id,'daily',run)}
  line('button',t('Routes')).onclick=()=>{book.close();change.click()}

}
function invite(){
  if(game||!location.hash.startsWith('#trial='))return
  const data=parseTrial(location.hash)
  if(!data){
    bookStart(t('This trial has expired or is invalid'))
    line('button',t('Try today’s road')).onclick=()=>trialDialog(today())
    return
  }
  const run={...today(data.date,data.km),target:data.target}
  selectRoad(run.road)
  trialDialog(run)
  notify('strada-action',{action:'trial_arrive',day:data.date,...trialInfo(run)})
}
// Reserve the guide image space, but keep offscreen routes off the network.
const guideObserver=window.IntersectionObserver&&new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
    if(!isIntersecting)continue
    guideObserver.unobserve(target)
    target.src=target.dataset.src
  }
},{rootMargin:'240px 0px'})
for(const img of document.querySelectorAll('.atlas img[data-src]')){
  img.hidden=false
  if(guideObserver)guideObserver.observe(img)
  else img.src=img.dataset.src
}
const rail=document.querySelector('.roads')
// Native lazy loading can fetch the entire horizontal rail before a drive.
const cardObserver=window.IntersectionObserver&&new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
    if(!isIntersecting)continue
    cardObserver.unobserve(target)
    target.src=target.dataset.src
  }
},{root:rail,rootMargin:'0px 100px'})
const selectorNumber=$('number'),selectorTotal=$('roadTotal')
if(selectorTotal)selectorTotal.textContent=routeTotal
else if(selectorNumber.nextSibling)selectorNumber.nextSibling.textContent=' / '+routeTotal // older cached HTML
for(const road of roads){
  const btn=line('button','',rail)
  btn.id=road.id
  btn.setAttribute('aria-label',road.title+', '+road.country+', '+routeKm+' km, '+sideText(road.side))
  const img=line('img','',btn)
  img.alt=''
  img.decoding='async'
  img.fetchPriority='low'
  img.dataset.src='/covers/thumb/strada-'+road.pic+'.webp'
  img.onerror=()=>{img.onerror=null;img.src='/covers/strada-'+road.pic+'.webp'}
  if(cardObserver)cardObserver.observe(img)
  else img.src=img.dataset.src
  line('small',roadNumber(listed.indexOf(road)),btn)
  line('strong',road.title,btn)
  line('span',routeKm+' km  ·  '+sideText(road.side),btn)
  btn.onclick=()=>selectRoad(road,true)
  btn.hidden=unlisted.has(road.id)
}
function selectRoad(road,manual=false){
  selected=road
  document.querySelector('.hero h1 em').textContent=road.title
  $('landscape').src='/covers/strada-'+road.pic+'.webp'
  $('landscape').alt=road.title+', '+road.country
  $('placeName').textContent=road.title+', '+road.country
  $('side').textContent=sideText(road.side)
  selectorNumber.textContent=roadNumber(listed.indexOf(road))
  quickDrive.title=t('Drive')+' · '+road.title
  for(const el of rail.children)el.setAttribute('aria-pressed',String(el.id===road.id))
  const card=$(road.id)
  if(document.documentElement.dir==='rtl'){
    const track=rail.getBoundingClientRect(),tile=card.getBoundingClientRect()
    rail.scrollLeft+=(tile.left+tile.width/2)-(track.left+track.width/2)
  }else rail.scrollLeft=card.offsetLeft-(rail.clientWidth-card.clientWidth)/2
  if(manual){
    resetPhotos()
    recap.hidden=true
    renderPicks()
    history.replaceState(null,'','#road-'+road.pic)
    notify('strada-action',{action:'select_route',road:road.pic})
  }
  updateLanguages(road.pic)
}
function browseRoad(step){
  if(!listed.length)return
  const current=listed.indexOf(selected)
  const next=current<0?(step>0?0:listed.length-1):(current+step+listed.length)%listed.length
  selectRoad(listed[next],true)
}
$('previous').onclick=()=>browseRoad(-1)
$('forward').onclick=()=>browseRoad(1)
quickDrive.onclick=()=>drive(selected.id,'quick')
$('settings').onclick=()=>$('options').showModal()
$('feedbackFromSettings')?.addEventListener('click',()=>{$('options').close();feedback.open('settings')})
$('footerFeedback')?.addEventListener('click',()=>feedback.open('footer'))
pad.checked=touch
for(const item of [weather,music,pad,graphics,easy,assist,steering,autoPhotos]){
  if(!item)continue
  const key='drive:'+item.id
  const saved=recall(key)
  if(item.type==='checkbox'){if(saved)item.checked=saved==='true'}
  else if([...item.options].some(opt=>opt.value===saved))item.value=saved
  item.onchange=()=>storeTrip(key,item.type==='checkbox'?item.checked:item.value)
}
if(inlinePic)music.value='off' // The inline drive starts silent; do not change the saved music preference.
const showEasy=()=>{$('easyOption').hidden=!pad.checked}
pad.addEventListener('change',showEasy)
showEasy()
const full=$('full')
full.hidden=!document.fullscreenEnabled
full.onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{full.hidden=true}
}
function navigate(){
  if(game)return
  if(inlinePic){
    const road=listed.find(r=>r.pic===inlinePic)
    if(road){selectRoad(road);drive(road.id,'quick')}
    else inlineStatus('failed')
    return
  }
  selectRoad(roads.find(r=>location.hash==='#road-'+r.pic)||roads.find(r=>r.id===recall('strada:last'))||defaultRoad)
  const destination=location.hash.slice(1)
  if(['daily','settings','garage','passport'].includes(destination)){
    history.replaceState(null,'',location.pathname+location.search)
    $(destination).click()
    return
  }
  const match=/^spot=([a-z0-9-]+)(?:&via=(invite|reply))?$/.exec(destination)
  const spot=match&&spots.find(s=>s.id===match[1])
  if(spot){
    reportCard('postcard_arrive',spot)
    if(match[2]){
      reportCard('postcard_'+match[2]+'_arrive',spot)
      return inviteSpot({...spot,via:match[2]})
    }
    return visitSpot(spot)
  }
  const direct=roads.find(r=>destination==='drive-'+r.pic)
  if(direct){
    selectRoad(direct)
    drive(direct.id,'quick')
    return
  }
  invite()
}
addEventListener('hashchange',()=>{
  // Reading another chapter should keep the route picked in the launcher.
  if(!document.getElementById(location.hash.slice(1))?.closest('.handbook'))navigate()
})
navigate()

// One D1 signal per device and distance attempted yesterday, including free-drive returns.
for(const km of lengths){
  const day=utcDay()
  if(Number(recall('strada:trialDay:'+km))===day-1&&Number(recall('strada:trialReturn:'+km))!==day){
    notify('trial_return_d1',{trial_km:km})
    storeTrip('strada:trialReturn:'+km,day)
  }
}
