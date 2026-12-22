// On-device readout for ?diag=1: launch tier, live quality steps, render scale and frame rate.
import {graphicsChip,memoryTier} from './device.js'

export function watchDiag(currentGame){
  const panel=document.createElement('pre')
  panel.style.cssText='position:fixed;z-index:9;left:8px;top:96px;margin:0;padding:6px 8px;border-radius:8px;background:#000c;color:#9f9;font:11px/1.35 ui-monospace,monospace;pointer-events:none;white-space:pre'
  document.body.append(panel)
  const steps=[]
  let gpu=''
  let frame=null,frames=0,fps=0,mark=performance.now()
  window.addEventListener('message',e=>{
    const step=e.data?.strada
    if(step==='lab-gpu')return void(gpu=e.data.text)
    if(/detail|mobile|sample/.test(step||''))steps.push([step,e.data.action||e.data.band].filter(Boolean).join(':'))
  })
  // Same-origin frames share one main thread, so the page's own frames track the engine.
  function count(){
    frames++
    requestAnimationFrame(count)
  }
  requestAnimationFrame(count)
  // Long tasks (50 ms+) on the shared main thread: a high share means script, not the GPU, limits frames.
  let busy=0
  try{new PerformanceObserver(list=>{for(const task of list.getEntries())busy+=task.duration}).observe({type:'longtask',buffered:false})}catch{busy=-1}
  const brands=navigator.userAgentData?.brands?.filter(b=>!/not.?a.?brand|chromium/i.test(b.brand)).map(b=>b.brand+' '+b.version).join(', ')
  const browser=(/; wv\)/.test(navigator.userAgent)?'Android WebView':brands||navigator.userAgent.match(/(Firefox|SamsungBrowser|EdgA|OPR|Version)\/[\d.]+/)?.[0]||'unknown')
  setInterval(()=>{
    const game=currentGame(),win=game?.contentWindow,canvas=game?.contentDocument?.querySelector('canvas')
    if(win!==frame){frame=win;steps.length=0;gpu=''}
    const now=performance.now()
    fps=Math.round(frames*1000/(now-mark))
    const load=busy<0?'n/a':Math.min(100,Math.round(busy*100/(now-mark)))+'%'
    if(busy>0)busy=0
    frames=0
    mark=now
    const query=game?new URL(game.src).searchParams:new URLSearchParams()
    const tier=['hd','smooth','lite','adaptiveMobile','detail','lab'].filter(key=>query.has(key)).map(key=>key==='lab'?'lab:'+query.get(key):key).join(' ')||'-'
    const scale=canvas?.clientWidth?canvas.width/(canvas.clientWidth*devicePixelRatio):0
    panel.textContent=[
      'gpu '+(canvas?graphicsChip(canvas.getContext('webgl2')):'-')+' · ram '+memoryTier()+' · cores '+(navigator.hardwareConcurrency||'-'),
      'browser '+browser,
      'screen '+screen.width+'x'+screen.height+' @'+devicePixelRatio+'x',
      'launch '+tier,
      'render '+(canvas?canvas.width+'x'+canvas.height+' · '+Math.round(scale*100)+'% of screen':'-'),
      'fps '+(canvas?fps:'-')+' · main thread busy '+load,
      'steps '+(steps.slice(-4).join(' > ')||'-'),
      gpu
    ].filter(Boolean).join('\n')
  },1000)
}
