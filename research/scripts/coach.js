// Short hints share one space; rewards and postcard milestones take priority.
export function createCoach({recall,storeTrip,notify,available,onSkip}){
  const tips=JSON.parse(document.querySelector('#language-pack').textContent).tips
  const panel=document.querySelector('#coach')
  const reset=document.querySelector('#resetTips')
  const key='strada:tips:v1'
  const done=new Set(recall(key).split(',').filter(Boolean))
  let current='',highlight,timer
  const pending=[]
  function save(){storeTrip(key,[...done].join(','))}
  function hide(){
    clearTimeout(timer)
    highlight?.remove()
    highlight=null
    panel.hidden=true
    current=''
  }
  function clear(){
    pending.length=0
    hide()
  }
  function show(id,text){
    current=id
    panel.querySelector('span').textContent=text
    panel.hidden=false
    notify('tutorial_view',{action:id})
  }
  function advance(){
    if(current||!pending.length)return
    clearTimeout(timer)
    if(!available()){
      timer=setTimeout(advance,800)
      return
    }
    const [id,text]=pending.shift()
    show(id,text)
    done.add(id)
    save()
    timer=setTimeout(()=>{hide();advance()},4400)
  }
  function queue(id,extra=''){
    if(done.has('skip')||done.has(id)||pending.some(([k])=>k===id))return
    pending.push([id,tips[id]+extra])
    advance()
  }
  function welcome(frame,text,touch,assist,wheel){
    if(done.has('skip')||done.has('start')||current)return
    show('start',text)
    if(touch&&frame.contentDocument?.head){
      highlight=frame.contentDocument.createElement('style')
      const target=assist?'#touch .touchSteer':'#touch #autoGas,#touch [data-hold=throttle]'
      highlight.textContent=`
        ${target}{outline:2px solid #ffcc40;outline-offset:3px}
        ${assist&&wheel?'#touch .touchSteer{border-radius:50%}':''}
        @media(prefers-reduced-motion:no-preference){
          ${target}{animation:coachPulse 1s ease-in-out infinite alternate}
          @keyframes coachPulse{to{outline-offset:7px;outline-color:#ffeb93}}
        }`
      frame.contentDocument.head.append(highlight)
    }
    timer=setTimeout(()=>{hide();advance()},7500)
  }
  function started(){
    if(done.has('skip')||done.has('start'))return
    done.add('start')
    save()
    if(current==='start')hide()
    notify('tutorial_complete',{action:'start'})
    advance()
  }
  panel.querySelector('button').onclick=()=>{
    const skipped=current
    notify('tutorial_skip',{action:skipped})
    done.add('skip')
    save()
    clear()
    onSkip?.(skipped)
    document.querySelector('body>iframe')?.focus()
  }
  reset.onclick=()=>{
    done.clear()
    save()
    reset.textContent=tips.ready
    notify('tutorial_reset')
  }
  return {welcome,started,queue,clear}
}
