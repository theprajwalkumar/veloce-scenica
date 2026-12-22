// A request may retry loading or restart a route. Keep one clock per request,
// independent of the engine's per-round milestones and the garage rewards.
export function watchDrive(report,read,sampleLate){
  const milestones=[60,90,120,150,180]
  let moving=0,prior=0,next=0,wait=0,idleAt=null,hidden,frameBand,initialLoad
  let paused=false,playing=false,closed=false,interval,late=false
  const sent=new Set()
  const once=(name,data)=>{
    if(closed||sent.has(name))return
    sent.add(name)
    report(name,data)
  }
  function observe(){
    const s=read()
    const seconds=s.seconds||0
    // Retry can replace the iframe. A restart in the same frame keeps its total.
    moving+=Math.max(0,seconds-prior)
    prior=seconds
    if(s.ready&&!initialLoad)initialLoad=s.load
    const load=initialLoad||s.load
    const action=!s.ready?s.phase:!playing?'before_start':moving<60?'under_60s':
      moving<90?'60_89s':moving<120?'90_119s':moving<150?'120_149s':moving<180?'150_179s':'180s_plus'
    const detail={...load,action,frame_band:frameBand,seconds:Math.floor(moving)}
    while(playing&&next<milestones.length&&moving>=milestones[next]){
      const at=milestones[next++]
      once('drive_run_'+at+'s',{...detail,action:s.auto?'auto':'manual',seconds:at})
    }
    if(next===milestones.length)clearInterval(interval)
    return {s,detail,prefix:s.ready?'drive_play_':'drive_load_'}
  }
  function tick(){
    if(closed||hidden||document.hidden)return
    const before=moving
    const {s,detail}=observe()
    if(!late&&moving>=60&&moving<180&&sampleLate){
      late=true
      sampleLate(band=>{
        if(closed)return
        once('drive_performance_late',{frame_band:band,action:frameBand||'unknown'})
        frameBand=band
      })
    }
    if(moving>before){
      if(paused)once('drive_play_resumed',detail)
      idleAt=null
      paused=false
    }else if(s.ready&&playing&&!s.finished&&moving<180){
      idleAt??=performance.now()
      if(!paused&&performance.now()-idleAt>=10000){
        paused=true
        once('drive_play_idle',{...detail,reason:s.overlay?'menu':s.auto?'auto_on':'auto_off'})
      }
    }
  }
  function hide(){
    if(hidden||closed)return
    hidden=observe()
    idleAt=null
    const {prefix,detail}=hidden
    if(!sent.has(prefix+'hidden')){
      hidden.tracked=true
      once(prefix+'hidden',detail)
    }
  }
  function show(){
    if(!hidden||document.hidden||closed)return
    const {prefix,detail,tracked}=hidden
    hidden=null
    if(tracked)once(prefix+'return',detail)
  }
  function pagehide(e){
    hide()
    if(hidden&&!e.persisted)once(hidden.prefix+'pagehide',hidden.detail)
  }
  const visibility=()=>document.hidden?hide():show()
  document.addEventListener('visibilitychange',visibility)
  window.addEventListener('pagehide',pagehide)
  window.addEventListener('pageshow',show)
  return {
    loading(delta,idle){
      if(hidden||document.hidden)return
      wait+=delta
      for(const sec of [5,15]){
        const name='drive_wait_'+sec+'s'
        if(wait>=sec*1000&&!sent.has(name)){
          const {detail}=observe()
          once(name,{...detail,reason:idle>=4000?'no_progress':'progress'})
        }
      }
    },
    ready(){observe()},
    start(){
      if(playing)return
      playing=true
      interval=setInterval(tick,1000)
    },
    cadence(band){frameBand=band},
    restart(){
      if(playing)once('drive_play_restart',observe().detail)
    },
    end(reason){
      const {detail}=observe()
      closed=true
      clearInterval(interval)
      document.removeEventListener('visibilitychange',visibility)
      window.removeEventListener('pagehide',pagehide)
      window.removeEventListener('pageshow',show)
      return {...detail,reason}
    }
  }
}
