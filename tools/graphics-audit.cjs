const {chromium}=require('playwright')
const fs=require('node:fs')
const folder='artifacts/graphics-audit'
fs.mkdirSync(folder,{recursive:true})
const label=process.argv[2]||'after'
const quality=process.env.QUALITY||'cinematic'
const origin=process.env.URL||'http://localhost:8123'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--disable-frame-rate-limit','--disable-gpu-vsync']})
  try{
    const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
    const errors=[],assets={}
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,800))})
    page.on('response',r=>{if(r.url().includes('public/assets/'))assets[new URL(r.url()).pathname]=r.status()})
    await page.goto(origin+(process.env.DEBUG||''))
    await page.evaluate(async({quality,d})=>{
      const {Drive}=await import('/src/game.js')
      const start=Drive.prototype.start
      Drive.prototype.start=function(){window.ride=this;start.call(this);this.pause()}
      localStorage.setItem('veloce:resume:india',String(d))
      const g=document.querySelector('#setGraphics')
      g.value=quality;g.dispatchEvent(new Event('change'))
      document.querySelector('.route-chip[data-route="india"]').click()
    },{quality,d:Number(process.env.D||0)})
    await page.click('#btnFree')
    await page.waitForFunction(()=>window.ride&&ride.world.car)
    await page.evaluate(()=>ride.world.ready)
    await page.waitForLoadState('networkidle')
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('#toast')).opacity==='0')
    const info=await page.evaluate(async()=>{
      const {world:w,state:s,route:r}=ride,c=w.camera,gl=w.renderer.getContext()
      return {route:r.id,car:ride.car.id,d:s.d,lateral:s.lateral,elapsed:s.elapsed,
        position:w.car.position.toArray(),camera:c.position.toArray(),quaternion:c.quaternion.toArray(),
        fov:c.fov,mode:w.cameraName,weather:w.weather,time:r.time,quality:ride.settings.graphics,
        viewport:[innerWidth,innerHeight],render:[gl.drawingBufferWidth,gl.drawingBufferHeight],
        workers:(await navigator.serviceWorker.getRegistrations()).length,diagnostics:w.diagnostics?.()}
    })
    await page.screenshot({path:`${folder}/${label}.png`})
    if(process.env.EXTRA){
      for(const [view,d,mode,weather] of [['road',44,4,'rain'],['buildings',65,2,'overcast'],['vegetation',230,2,'clear'],['terrain',392,7,'clear'],['car',532,8,'golden'],['hills',740,0,'rain'],['estate',901,0,'clear']]){
        await page.evaluate(async([d,mode,weather])=>{
          const {world:w,state:s}=ride
          s.d=d;w.setWeather(weather);w.setCameraMode(mode)
          for(let i=0;i<7;i++)w.update(s,1)
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
        },[d,mode,weather])
        await page.screenshot({path:`${folder}/${label}-${view}.jpg`,quality:93})
      }
    }
    if(process.env.PERF){
      info.performance=await page.evaluate(async()=>{
        const w=ride.world,frame=()=>new Promise(r=>requestAnimationFrame(r))
        ride.settings.autoGas=true;ride.resume()
        for(let i=0;i<24;i++)await frame()
        const start=await frame()
        let end=start,n=0
        while(end-start<6000){end=await frame();n++}
        return {...w.diagnostics?.(),fps:1000*n/(end-start),ms:(end-start)/n,d:ride.state.d}
      })
    }
    console.log(info,errors)
    fs.writeFileSync(`${folder}/${label}.json`,JSON.stringify({...info,assets,errors},null,2))
    if(errors.length)process.exitCode=1
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
