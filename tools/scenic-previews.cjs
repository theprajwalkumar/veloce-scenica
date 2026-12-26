// Capture local, HUD-free route artwork from the playable renderer.
const {chromium}=require('playwright')
const fs=require('node:fs')
const shots={india:[512,7],swiss:[960,0],ranwu:[1012,7],route66:[1102,2],ladakh:[932,0],
  greatocean:[1190,7],atacama:[935,2],iceland:[1074,7],norway:[940,0],srilanka:[1030,7]}
;(async()=>{
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const page=await browser.newPage({viewport:{width:1440,height:810}})
    await page.goto(process.env.URL||'http://localhost:8123/')
    for(const [id,[d,view]] of Object.entries(shots)){
      const jpg=await page.evaluate(async({id,d,view})=>{
        const {createWorld}=await import('/src/world.js')
        const {routeById}=await import('/src/routes.js')
        const canvas=document.createElement('canvas')
        canvas.style.cssText='position:fixed;inset:0;width:100vw;height:100vh'
        document.body.append(canvas)
        const w=createWorld(routeById(id),canvas,'hd',{traffic:'light'})
        const state={d,elapsed:0,steer:0,speed:0,headingError:0,lateral:0,throttle:false}
        w.setCameraMode(view)
        await w.warmup(state)
        const data=w.capture()
        w.dispose()
        canvas.remove()
        return data
      },{id,d,view})
      fs.writeFileSync(`public/assets/previews/${id}.jpg`,Buffer.from(jpg.split(',')[1],'base64'))
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
