// The photo stays in this browser. Keep one JPEG per location.
import {spots} from './spots.js'
import {roads} from './catalog.js'
import {t} from './locale.js'

function album(record){
  return new Promise((resolve,reject)=>{
    const db=indexedDB.open('strada-postcards',1)
    db.onupgradeneeded=()=>db.result.createObjectStore('cards',{keyPath:'id'})
    db.onerror=()=>reject(db.error)
    db.onblocked=()=>reject(Error('Album unavailable'))
    db.onsuccess=()=>{
      const connection=db.result
      const tx=connection.transaction('cards',record?'readwrite':'readonly')
      const store=tx.objectStore('cards')
      // Never replace a player's own shot with a drive-by capture. An old
      // record without a source flag is also a manual photo.
      const request=record?.auto?store.get(record.id):record?store.put(record):store.getAll()
      if(record?.auto)request.onsuccess=()=>{
        if(!request.result||request.result.auto)store.put(record)
      }
      tx.oncomplete=()=>resolve(request.result)
      tx.onabort=()=>reject(tx.error)
      connection.close()
    }
  })
}

const titles=Object.fromEntries(roads.map(([id,title])=>[id==='play'?'italy':id,t(title)]))
const roadTitle=spot=>titles[spot.road]??spot.place
const measured=n=>Number.isFinite(n)&&n>=0
function tripNumbers(stats){
  if(!measured(stats?.metres))return null
  return {
    km:(stats.metres/1000).toFixed(2),
    top:stats.metres>0&&measured(stats.topKmh)&&stats.topKmh>0?Math.max(1,Math.round(stats.topKmh)):null,
    driven:stats.metres>0
  }
}
function recapLine(spot,stats){
  const n=tripNumbers(stats)
  if(!n?.driven)return ''
  return roadTitle(spot)+' · '+(n.km==='0.00'?'<0.01':n.km)+' '+t('km driven')+(n.top===null?'':' · '+n.top+' '+t('km/h top speed'))
}
let fonts
function recapFonts(){
  return fonts??=Promise.allSettled([
    document.fonts?.load('italic 800 100px Barlow'),
    document.fonts?.load('750 24px Manrope')
  ])
}

async function compose(spot,frame,stats){
  const card=document.createElement('canvas')
  card.width=1200;card.height=1500
  const c=card.getContext('2d',{alpha:false})
  const w=1200,h=1500,margin=62,photoH=903
  const paper='#f5f0e3',ink='#111f1c',soft='#c4d3c5',gold='#f5b270'
  c.fillStyle=ink;c.fillRect(0,0,w,h)
  // Subject is normally centred and low in the frame. A landscape crop keeps
  // the bumper and road while giving the photograph most of the shared card.
  const sw=Math.min(frame.width,Math.round(frame.height*w/photoH))
  const sh=Math.min(frame.height,Math.round(frame.width*photoH/w))
  c.drawImage(frame,Math.round((frame.width-sw)*.5),Math.round((frame.height-sh)*.70),sw,sh,0,0,w,photoH)
  frame.width=frame.height=1
  const overlay=c.createLinearGradient(0,0,0,photoH)
  overlay.addColorStop(0,'#07120cc0')
  overlay.addColorStop(.24,'#07120c00')
  overlay.addColorStop(.78,'#111f1c00')
  overlay.addColorStop(1,ink)
  c.fillStyle=overlay;c.fillRect(0,0,w,photoH)
  const panel=c.createLinearGradient(0,photoH,1180,h)
  panel.addColorStop(0,ink);panel.addColorStop(1,'#1b2a24')
  c.fillStyle=panel;c.fillRect(0,photoH,w,h-photoH)
  await recapFonts()

  const rule=(x,y,x2,y2,tone='#748a774d',thickness=2)=>{
    c.strokeStyle=tone;c.lineWidth=thickness;c.beginPath()
    c.moveTo(x,y);c.lineTo(x2,y2);c.stroke()
  }
  const txt=(value,x,y,size,options={})=>{
    const {tone=paper,display=false,align='left',maxWidth}=options
    c.fillStyle=tone;c.textAlign=align;c.textBaseline='alphabetic'
    const setFont=n=>{c.font=display?'italic 800 '+n+'px Barlow, sans-serif':'750 '+n+'px Manrope, sans-serif'}
    setFont(size)
    if(maxWidth&&c.measureText(value).width>maxWidth)setFont(Math.floor(size*maxWidth/c.measureText(value).width))
    c.fillText(value,x,y)
  }
  // Top keystone and discrete corner rules; save the landscape's centre for
  // the actual render instead of repeating controls, an avatar or a large URL.
  c.fillStyle='#0b1711d9';c.fillRect(margin,56,306,64)
  c.fillStyle=gold;c.fillRect(margin,56,7,64)
  txt(t('DRIVE RECAP'),margin+26,98,28,{display:true})
  txt('STRADA',w-margin,99,36,{display:true,align:'right'})
  rule(margin,139,margin+29,139,'#f5f0e378')
  rule(w-margin-29,139,w-margin,139,'#f5f0e378')

  const n=tripNumbers(stats)
  txt(t('THE ROAD'),margin,906,21,{tone:gold})
  txt(roadTitle(spot),margin-4,1004,108,{display:true,maxWidth:1070})
  txt(t(spot.place)+'  /  '+t(spot.country),margin,1058,28,{tone:soft,maxWidth:790})
  if(measured(stats?.station))
    txt(t('PHOTO AT KM')+' '+(stats.station/1000).toFixed(2),w-margin,1057,21,{tone:soft,align:'right'})
  rule(margin,1103,w-margin,1103)
  rule(600,1130,600,1323)

  function metric(label,value,unit,x){
    txt(label,x,1163,24,{tone:soft})
    txt(value,x-3,1284,108,{display:true})
    const offset=c.measureText(value).width
    if(unit)txt(unit,x+offset+15,1280,32,{tone:gold})
  }
  metric(t('DISTANCE DRIVEN'),n?(n.driven&&n.km==='0.00'?'<0.01':n.km):'—',n?'km':'',margin)
  metric(t('TOP SPEED'),n?.top==null?'—':String(n.top),n?.top==null?'':'km/h',648)
  const note=!n?'Trip stats not recorded':!n.driven?'Arrived at the spot · No driving yet':'This drive · Captured with the photo'
  txt(t(note),margin,1351,22,{tone:soft})
  rule(margin,1392,w-margin,1392)
  txt(t('Drive this spot'),margin,1454,30)
  txt('↗',margin+237,1453,30,{tone:gold})
  txt('stradagame.com',w-margin,1454,30,{tone:soft,align:'right'})
  const blob=await new Promise(resolve=>card.toBlob(resolve,'image/jpeg',.93))
  if(!blob)throw Error('Image encoding failed')
  return {id:spot.id,blob,stats:stats??null,index:spot.via?0:Math.floor(Math.random()*spot.lines.length)}
}


const captionFor=(spot,record)=>spot.via&&record.index===0?spot.reply:spot.lines[record.index]

function element(parent,tag,label,style){
  const node=document.createElement(tag)
  if(label)node.textContent=label
  if(style)node.className=style
  parent.append(node)
  return node
}

function cardActions(actions,spot,record,report,src,info,caption){
  const kind=spot.via?'reply':'invite'
  const url=location.origin+'/s/'+spot.id+'/?via='+kind
  const words=()=>[spot.place+' · '+spot.country,spot.via?'':t('Your turn! Send me a photo from this spot.'),caption(),recapLine(spot,record.stats),spot.tags].filter(Boolean).join('\n')
  const save=element(actions,'a',t('Save postcard')+' · JPG')
  save.href=src
  save.download='Strada-'+spot.id+'.jpg'
  save.onclick=()=>report('postcard_download',spot)
  const file=new File([record.blob],save.download,{type:'image/jpeg'})
  const withFile=navigator.canShare?.({files:[file]})??false
  async function copy(){
    const text=words()+'\n'+url
    try{
      await navigator.clipboard.writeText(text)
      info.textContent=t('Link copied ✓')
      report('postcard_copy',spot)
      report('postcard_'+kind+'_copy',spot)
    }catch{
      const field=info.querySelector('textarea')||element(info,'textarea')
      field.readOnly=true;field.value=text;field.select()
    }
  }
  // Copy is always offered next to Share: more players copy than complete
  // the system share sheet, and it works when the sheet is cancelled.
  const copyButton=element(actions,'button',t('Copy caption & link'),'cardCopy')
  copyButton.onclick=copy
  if(!navigator.share)copyButton.classList.add('cardShare')
  const wa=element(actions,'a','WhatsApp','cardWa')
  wa.target='_blank'
  wa.rel='noopener'
  wa.href='https://wa.me/?text='+encodeURIComponent(words()+'\n'+url)
  wa.onclick=()=>{
    wa.href='https://wa.me/?text='+encodeURIComponent(words()+'\n'+url)
    report('postcard_whatsapp',spot)
    report('postcard_'+kind+'_whatsapp',spot)
  }
  actions.prepend(wa)
  if(!navigator.share){actions.prepend(copyButton);return}
  const share=element(actions,'button',t(spot.via?'Share reply':'Invite a friend'),'cardShare')
  actions.prepend(share)
  share.onclick=async()=>{
    const data={title:roadTitle(spot)+' · '+spot.place,text:words(),url}
    if(withFile)data.files=[file]
    report(withFile?'postcard_share_photo':'postcard_share_link',spot)
    report('postcard_'+kind+'_share',spot)
    try{
      await navigator.share(data)
      report('postcard_share_returned',spot)
      report('postcard_'+kind+'_returned',spot)
    }catch(e){
      if(e.name==='AbortError'){report('postcard_share_cancel',spot);report('postcard_'+kind+'_cancel',spot)}
      else{
        report('postcard_share_error',spot)
        info.textContent=t('Save the image and copy the caption to share.')
      }
    }
  }
}

function show(spot,record,report,release,message){
  const dialog=element(document.body,'dialog',null,'travelCard')
  dialog.setAttribute('aria-label',t('Postcard')+' · '+t(spot.place))
  const image=element(dialog,'img')
  image.src=URL.createObjectURL(record.blob)
  const line=recapLine(spot,record.stats)
  image.alt=[roadTitle(spot),t(spot.place),t(spot.country),line].filter(Boolean).join(' · ')
  const body=element(dialog,'div',null,'cardBody')
  const close=element(body,'button','×','dismiss')
  close.setAttribute('aria-label',t('Close'))
  close.onclick=()=>dialog.close()
  element(body,'small',t(spot.via?'Your reply':'Travel postcards')+' · '+t(spot.country))
  const n=tripNumbers(record.stats)
  element(body,'h2',n?roadTitle(spot):t(spot.place))
  if(n)element(body,'p',t(spot.place)+(line?' · '+line.slice(roadTitle(spot).length+3):' · '+t('No driving yet')),'cardRecap')
  else if(!('stats' in record))element(body,'p',t('Trip stats were not recorded for this saved photo.'),'cardRecap')
  const caption=element(body,'p')
  caption.lang=spot.language
  const tags=element(body,'div',spot.tags,'cardTags')
  const next=element(tags,'button','↻','anotherLine')
  next.title=t('Another caption')
  next.setAttribute('aria-label',next.title)
  caption.textContent=captionFor(spot,record)
  next.onclick=()=>{
    record.index=(record.index+1)%spot.lines.length
    caption.textContent=captionFor(spot,record)
  }
  const hint=t('This link takes a friend to the same spot for a photo of their own.')
  const info=element(body,'p',!spot.via&&(!message||message===t('Photo saved in your passport'))?hint:message,'cardStatus')
  info.setAttribute('role','status')
  const actions=element(body,'div',null,'cardActions')
  cardActions(actions,spot,record,report,image.src,info,()=>caption.textContent)
  dialog.onclose=()=>{
    URL.revokeObjectURL(image.src)
    dialog.remove()
    release?.()
  }
  dialog.showModal()
}

export async function takePhoto(spot,frame,report,release,stats){
  const record=await compose(spot,frame,stats)
  const saved=await album(record).then(()=>true,()=>false)
  report('postcard_capture',spot)
  show(spot,record,report,release,t(!saved?'Save this photo before leaving.':
    spot.via&&navigator.share?'Choose the original chat when you share.':'Photo saved in your passport'))
  return record
}

export async function gallery(section,visit,report){
  const records=await album().catch(()=>[])
  if(!section.isConnected)return
  const count=spots.filter(s=>records.some(r=>r.id===s.id)).length
  element(section,'h3',t('Travel postcards')+' · '+count+'/'+spots.length)
  element(section,'small',t('Latest photo per spot on this device'))
  for(const spot of spots){
    const record=records.find(r=>r.id===spot.id)
    const row=element(section,'div',null,'cardRow')
    const open=element(row,'button',t(spot.place))
    const preview=element(open,'img')
    preview.alt=''
    open.prepend(preview)
    if(record){
      preview.src=URL.createObjectURL(record.blob)
      section.closest('dialog').addEventListener('close',()=>URL.revokeObjectURL(preview.src),{once:true})
      open.onclick=()=>show(spot,record,report,null,'')
    }else{
      preview.src='/s/'+spot.id+'/preview.jpg'
      open.onclick=()=>visit(spot)
    }
    element(row,'button',t('Visit spot')+' ↗').onclick=()=>visit(spot)
  }
}

// A trip owns its thumbnail and object URLs. Keep one featured image in
// memory, independently of whether persistent storage is available.
export function createTripPhotos(report,pausePreview){
  let best=null,preview,timer,container,active=true,disposed=false,src
  const manual=new Set()
  function hide(){
    clearTimeout(timer)
    if(preview){
      URL.revokeObjectURL(preview.querySelector('img').src)
      preview.remove()
      preview=null
    }
  }
  function flash(spot,record){
    hide()
    preview=element(document.body,'button',null,'photoFlash')
    const label=t(spot.via?'Reply':'View photo')
    preview.setAttribute('aria-label',label+' · '+t(spot.place))
    const img=element(preview,'img')
    img.alt=''
    img.src=URL.createObjectURL(record.blob)
    element(preview,'span',label)
    preview.onclick=()=>{
      if(!active||disposed||document.querySelector('dialog[open]'))return
      const release=pausePreview?.()
      if(!release)return
      hide()
      try{
        show(spot,record,report,release,spot.via?t('Choose the original chat when you share.'):'')
        report('postcard_preview_open',spot)
      }catch{
        release()
        report('postcard_preview_error',spot)
      }
    }
    timer=setTimeout(hide,6000)
    report('postcard_preview',spot)
  }
  function render(){
    if(!best||!container?.isConnected||disposed)return
    const {spot,record}=best
    const doc=container.ownerDocument
    if(doc!==document&&!doc.getElementById('highlightStyle')){
      const link=doc.createElement('link')
      link.id='highlightStyle'
      link.rel='stylesheet'
      link.href=location.origin+'/highlight.css'
      doc.head.append(link)
    }
    container.querySelector('.tripPhoto')?.remove()
    const row=element(container,'section',null,'tripPhoto')
    container.prepend(row)
    // The finish menu delegates its own input. These controls belong to
    // the parent and use the same actions as the full postcard.
    row.addEventListener('click',event=>event.stopPropagation())
    const open=element(row,'button',null,'tripPrint')
    open.setAttribute('aria-label',t('Postcard')+' · '+t(spot.place))
    open.onclick=()=>{
      report('postcard_highlight_open',spot)
      show(spot,record,report,null,'')
    }
    if(src)URL.revokeObjectURL(src)
    src=URL.createObjectURL(record.blob)
    const img=element(open,'img')
    img.alt=t(spot.place)
    img.src=src
    const body=element(row,'div')
    element(body,'small',t(spot.via?'Your reply':'Invite a friend'))
    element(body,'b',t(spot.place))
    const actions=element(body,'div',null,'quickShare')
    const info=element(body,'div',null,'tripStatus')
    info.setAttribute('role','status')
    cardActions(actions,spot,record,report,src,info,()=>captionFor(spot,record))
    report(doc===document?'postcard_highlight':'postcard_finish_highlight',spot)
  }
  function keep(spot,record){
    if(disposed)return
    if(!record.auto)manual.add(spot.id)
    if(spot.via)report('postcard_friend_shot',spot)
    const priority=!record.auto?5:spot.via?4:spot.id==='whale-bay'?3:spot.id==='atlantic-sunset'?2:1
    if(best&&priority<best.priority)return
    best={spot,record,priority}
    render()
  }
  return {
    keep,
    async automatic(spot,frame,stats){
      if(disposed||manual.has(spot.id))return
      // Give the captured frame back to the compositor before encoding.
      await new Promise(resolve=>window.requestIdleCallback?
        requestIdleCallback(resolve,{timeout:350}):setTimeout(resolve,0))
      if(disposed||manual.has(spot.id))return
      const record=await compose(spot,frame,stats)
      if(disposed||manual.has(spot.id))return
      record.auto=true
      report('postcard_auto_capture',spot)
      album(record).catch(()=>{if(!disposed)report('postcard_auto_store_error',spot)})
      keep(spot,record)
      if(active&&!document.hidden&&!document.querySelector('dialog[open]'))flash(spot,record)
    },
    end(target){
      active=false
      hide()
      container=target
      render()
    },
    dispose(){
      disposed=true
      hide()
      if(src)URL.revokeObjectURL(src)
      container?.querySelector('.tripPhoto')?.remove()
      container=best=null
    }
  }
}
