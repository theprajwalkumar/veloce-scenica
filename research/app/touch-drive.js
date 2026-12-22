// Installed once per ready iframe. Keep the engine in charge of pedals and steering.
export function bindDrive(frame,{assist,buttons,report}){
  const doc=frame.contentDocument
  const gas=doc.getElementById('autoGas')
  const wheel=doc.querySelector('.touchSteer')
  if(!gas||!wheel)return
  if(buttons){
    const style=doc.createElement('style')
    style.textContent=`
      #touch .touchSteer svg{display:none}
      #touch .touchSteer button[data-hold]::before{
        inset:20% 4%;width:auto;aspect-ratio:auto;border-radius:22%;
        background:#101821c9;border:2px solid #ffffff93}
      #touch .touchSteer button[data-hold]::after{left:42%;width:17%;top:44%}
      #touch .touchSteer button[data-hold].pressed::before{background:#edaa24;border-color:white}
    `
    doc.head.append(style)
  }
  const on=()=>gas.getAttribute('aria-pressed')==='true'
  let armed=assist,steered=false
  doc.addEventListener('pointerdown',e=>{
    const control=e.target.closest('[data-hold],#autoGas')
    if(!control)return
    const start=armed
    armed=false
    if(!wheel.contains(control)||steered)return
    steered=true
    if(start&&e.pointerType==='touch'&&!on())gas.click()
    report('drive_steer',{action:start&&on()?'assisted':'manual'})
  },true)
  new MutationObserver(([change])=>{
    if(change.oldValue===gas.getAttribute('aria-pressed'))return
    armed=false
    report('drive_cruise',{action:on()?'on':'off'})
  }).observe(gas,{attributes:true,attributeFilter:['aria-pressed'],attributeOldValue:true})
}

// Browser frame cadence is a proxy for responsiveness, not rendered GPU FPS.
// Only count visible, moving intervals. Finish after two independent windows.
export function sampleCadence(win,done){
  let last,elapsed=0,frames=0
  const samples=[]
  function tick(now){
    const moving=win.__stradaMoving
    if(last&&!win.document.hidden&&moving>last.moving&&now-last.now<1000){
      elapsed+=now-last.now
      frames++
      if(elapsed>=5000){
        samples.push(frames*1000/elapsed)
        frames=elapsed=0
        if(samples.length===2){
          const rate=Math.max(...samples)
          done(rate<24?'under_24':rate<45?'24_44':'45_plus')
          return
        }
      }
    }
    last=win.document.hidden?null:{now,moving}
    win.requestAnimationFrame(tick)
  }
  win.requestAnimationFrame(tick)
}
