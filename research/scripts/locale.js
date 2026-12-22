export const locale=document.documentElement.lang
const pack=JSON.parse(document.querySelector('#language-pack')?.textContent||'{}')
export const t=key=>pack.ui?.[key]??key
export const sideText=side=>t(side==='right'?'Keep right':'Keep left')
export const distance=n=>n.toLocaleString(locale,{minimumFractionDigits:1,maximumFractionDigits:1})

const picker=document.querySelector('.languages')
export function updateLanguages(road){
  if(!picker)return
  for(const link of picker.querySelectorAll('a')){
    link.search=location.search
    link.hash=location.hash.startsWith('#trial=')?location.hash:'#road-'+road
  }
}
document.addEventListener('click',event=>{
  if(picker?.open&&!picker.contains(event.target))picker.open=false
})
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&picker?.open){
    picker.open=false
    picker.querySelector('summary').focus()
  }
})

// Only observe menu and control text. Never traverse the canvas or per-frame speed readout.
export function localizeDrive(frame,road){
  const doc=frame.contentDocument
  if(!doc?.getElementById('load')||doc.documentElement.dataset.translated)return
  const ranwu=road.id==='ranwu'
  if(!ranwu&&locale==='en')return
  doc.documentElement.dataset.translated='true'
  doc.documentElement.lang=locale
  if(locale==='ar'){
    // Translate menu text, while preserving the physical placement of steering and pedals.
    for(const id of ['load','overlay'])doc.getElementById(id)?.setAttribute('dir','rtl')
  }
  doc.title=road.title+' · Strada'
  const words={...pack.engine,'Touch controls':t('Touch controls'),...(ranwu?{...pack.ranwu,'BRAKE':pack.engine?.BRAKE||'BRAKE','AUTO GAS':pack.engine?.['AUTO GAS']||'AUTO GAS'}:{})}
  const label=doc.querySelector('.routeName')
  if(label)label.textContent=road.title
  const place=doc.getElementById('platePlace')
  if(ranwu)doc.getElementById('plateName').textContent=road.title+' · 24 km'
  else if(place?.firstChild?.nodeType===Node.TEXT_NODE&&place.firstChild.data.includes(' · ')){
    // Keep attributed survey links accessible on every locale, not just English.
    place.firstChild.data=place.firstChild.data.split(' · ')[0]+' · '+road.country+(place.querySelector('a')?' · ':'')
  }
  const world=doc.querySelector('#world')
  world?.setAttribute('aria-label',road.title)
  function translate(root){
    if(!root)return
    const walker=doc.createTreeWalker(root,NodeFilter.SHOW_TEXT)
    for(let node;node=walker.nextNode();){
      const original=node.data.trim()
      let key=original
      // The Ranwu dictionary merges pedal text with the longer accessible labels.
      if(ranwu&&node.parentElement?.closest('#autoGas')&&key==='自动油门')key='AUTO GAS'
      if(ranwu&&node.parentElement?.closest('[data-hold=brake]')&&key==='刹车')key='BRAKE'
      if(Object.hasOwn(words,key)&&words[key]!==original)node.data=node.data.replace(original,words[key])
    }
    for(const item of root.querySelectorAll('[aria-label]')){
      const key=item.getAttribute('aria-label')
      if(Object.hasOwn(words,key)&&words[key]!==key)item.setAttribute('aria-label',words[key])
    }
  }
  function watch(root){
    if(!root)return
    translate(root)
    new MutationObserver(()=>translate(root)).observe(root,{childList:true,subtree:true,characterData:true})
  }
  watch(doc.getElementById('load'))
  watch(doc.getElementById('overlay'))
  const hud=doc.getElementById('hud')
  if(!hud)return
  function controls(){
    const touch=doc.getElementById('touch')
    if(!touch)return
    mount.disconnect()
    const signal=doc.getElementById('signal')
    if(signal){
      const update=()=>{
        const text=signal.textContent
        const label=text.split(/\s+·\s+/).map(key=>words[key]||key).join(' · ')
        if(text!==label)signal.textContent=label
      }
      new MutationObserver(update).observe(signal,{childList:true,characterData:true,subtree:true})
      update()
    }
    translate(hud)
    watch(touch)
    // The renderer owns these labels and refreshes them independently of the menu.
    for(const id of ['cruise','driveMode','discipline','next','remain','place']){
      const el=doc.getElementById(id)
      if(!el)continue
      function update(){
        const raw=el.textContent
        const match=raw.match(/^G318 · (.+)　([0-9.]+ (?:mi|km))$/)
        const label=match?'G318 · '+(words[match[1]]||match[1])+' '+match[2]:words[raw]
        if(label&&label!==raw&&el.firstChild?.nodeType===Node.TEXT_NODE)el.firstChild.data=label
      }
      update()
      new MutationObserver(update).observe(el,{childList:true})
    }
  }
  const mount=new MutationObserver(controls)
  mount.observe(hud,{childList:true})
  controls()
}
