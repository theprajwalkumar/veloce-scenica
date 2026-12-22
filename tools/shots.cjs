// NODE_PATH pointing at an existing Playwright install; run the local server first.
const {chromium}=require('playwright')
const fs=require('node:fs')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const page=await browser.newPage({viewport:{width:1920,height:1080}})
    page.on('pageerror',e=>{console.error(e);process.exitCode=1})
    page.on('console',e=>{if(['error','warning'].includes(e.type())) console.log(e.text().slice(0,500))})
    await page.goto(process.env.URL||'http://localhost:8124')
    await page.evaluate(async()=>{
      const {createWorld}=await import('/src/world.js')
      const {ALL_ROUTES}=await import('/src/routes.js')
      window.world=createWorld(ALL_ROUTES[0],document.createElement('canvas'),'hd')
      world.renderer.domElement.width=1920
      world.renderer.domElement.height=1080
      world.resize()
      await world.ready
      if(!world.scene.getObjectByName('rim'))throw Error('Missing Blender assets')
    })
    await page.waitForFunction(()=>world.scene.children.some(m=>m.material?.map?.isCompressedTexture))
    for(const [name,d,mode,weather] of [
      ['village',0,0,'clear'],['close',16,1,'clear'],['orbit',8,8,'clear'],
      ['cockpit',22,3,'overcast'],['wet',84,0,'rain'],['golden',910,5,'golden'],
      ['mountain',1040,0,'clear'],['arcade',1110,0,'mist'],['night',237,0,'night'],
      ['drone',944,7,'sunset'],['hood',200,2,'clear'],['bumper',55,4,'clear'],
      ['roadside',46,6,'clear'],['director',322,9,'golden']
    ]){
      if(process.argv.length>2&&!process.argv.slice(2).includes(name))continue
      const data=await page.evaluate(([d,mode,weather])=>{
        world.setWeather(weather)
        world.setCameraMode(mode)
        const state={d,elapsed:0,speed:weather==='rain'?18:0,lateral:0,headingError:0,throttle:false,braking:false,steer:0}
        for(let i=0;i<9;i++)world.update(state,i<4?2:1/60)
        return world.renderer.domElement.toDataURL('image/jpeg',.93)
      },[d,mode,weather])
      fs.mkdirSync('research/tour',{recursive:true})
      fs.writeFileSync(`research/tour/${name}.jpg`,Buffer.from(data.split(',')[1],'base64'))
    }
    await page.evaluate(()=>world.dispose())
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
