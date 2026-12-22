// Fixed path rather than keyboard input: every run sees the same scenery.
const {chromium}=require('playwright')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--disable-frame-rate-limit','--disable-gpu-vsync']})
  try {
    const page=await browser.newPage({viewport:{width:1920,height:1080}})
    page.on('pageerror',err=>{console.error(err);process.exitCode=1})
    page.on('console',msg=>{if(msg.type()==='error'){console.error(msg.text());process.exitCode=1}})
    await page.goto(process.env.URL||'http://localhost:8124')
    console.log(await page.evaluate(async()=>{
      const {createWorld}=await import('/src/world.js')
      const {ALL_ROUTES}=await import('/src/routes.js')
      const canvas=document.createElement('canvas')
      canvas.width=1920;canvas.height=1080
      const world=createWorld(ALL_ROUTES[0],canvas,'hd')
      const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
      const state={d:862,elapsed:0,headingError:0,lateral:0,steer:0,speed:22,throttle:true,braking:false}
      await world.ready
      if(!world.scene.getObjectByName('rim'))throw Error('Asset load failed')
      for(let i=0;i<30;i++){world.update(state,1/60);await frame()}
      const start=await frame()
      let now=start,dt=1/60,n=0
      while(now-start<15000){
        state.elapsed=(now-start)/1000
        state.d=862+22*state.elapsed
        world.update(state,Math.min(.05,dt))
        const next=await frame()
        dt=(next-now)/1000
        now=next
        n++
      }
      const result={fps:n*1000/(now-start),width:canvas.width,height:canvas.height,d:state.d}
      world.dispose()
      return result
    }))
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
