// Run against npm start with Playwright and Chrome available.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const p=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.goto('http://localhost:8123/')
    await p.evaluate(async()=>{
      const {Drive}=await import('/src/game.js')
      const start=Drive.prototype.start,impact=Drive.prototype._collide
      window.hits=0
      Drive.prototype.start=function(){window.ride=this;start.call(this)}
      Drive.prototype._collide=function(hit){window.hits++;impact.call(this,hit)}
    })
    await p.click('[data-route=delhi]')
    await p.click('#btnFree')
    await p.waitForFunction(()=>window.ride?.started)
    const levels=await p.evaluate(()=>{
      const w=ride.world
      return ['off','light','normal','heavy','normal'].map(name=>{w.setTraffic(name);return w.trafficLevel})
    })
    assert.deepEqual(levels,[0,4,9,16,9])
    await p.keyboard.down('w')
    await p.waitForFunction(()=>hits>0,null,{timeout:17000})
    const crash=await p.evaluate(()=>ride.state.d)
    await p.waitForFunction(d=>ride.state.d>d+6&&ride.state.speed>6,crash)
    await p.keyboard.up('w')
    const turn=await p.evaluate(()=>{
      ride.pause()
      ride.world.setTraffic('off')
      // Approach the mapped Galli Number 1 junction from the south.
      const s=ride.state
      Object.assign(s,{city:{x:-83.27,z:37,h:-.19},speed:7,steer:0,reverse:false})
      ride.settings.assist=false
      ride.input.right=true
      for(let i=0;i<54;i++)ride.step(1/60)
      ride.input.right=false
      for(let i=0;i<120;i++)ride.step(1/60)
      s.speed=0
      return {...s.city}
    })
    assert.equal(turn.street,'Galli Number 1')
    assert.ok(turn.x< -95)
    await p.click('#hudRoutes')
    await p.click('#btnResume')
    await p.waitForFunction(()=>ride.started)
    const resumed=await p.evaluate(()=>ride.state.city)
    assert.ok(Math.hypot(resumed.x-turn.x,resumed.z-turn.z)<.05)
    await p.click('#resetCity')
    await p.keyboard.down('s')
    await p.waitForFunction(()=>ride.state.reverse&&ride.state.city.x>-12)
    await p.keyboard.up('s')
    await p.click('#hudPlaylist')
    assert.ok(await p.evaluate(()=>ride.paused))
    const library=await p.locator('#trackQueue button').count()
    if(library){
      await p.waitForFunction(()=>document.querySelector('#trackAudio').currentTime>.05)
      assert.equal(await p.getAttribute('#shuffleTracks','aria-pressed'),'true')
      const cycle=await p.evaluate(n=>{
        const titles=[]
        for(let i=0;i<n;i++){
          titles.push(document.querySelector('#trackName').textContent)
          document.querySelector('#nextTrack').click()
        }
        return titles
      },library)
      assert.equal(new Set(cycle).size,library)
      await p.click('#previousTrack')
      assert.equal(await p.textContent('#trackName'),cycle.at(-1))
      await p.locator('#trackQueue button').first().click()
      await p.waitForFunction(()=>document.querySelector('#trackAudio').currentTime>.05)
    }
    await p.click('#shuffleTracks')
    // Two seconds of silent PCM, exercising the real browser decoder offline.
    const buffer=Buffer.alloc(32044)
    buffer.write('RIFF')
    buffer.writeUInt32LE(buffer.length-8,4)
    buffer.write('WAVEfmt ',8)
    buffer.writeUInt32LE(16,16)
    buffer.writeUInt16LE(1,20)
    buffer.writeUInt16LE(1,22)
    buffer.writeUInt32LE(8000,24)
    buffer.writeUInt32LE(16000,28)
    buffer.writeUInt16LE(2,32)
    buffer.writeUInt16LE(16,34)
    buffer.write('data',36)
    buffer.writeUInt32LE(buffer.length-44,40)
    await p.setInputFiles('#trackFiles',['First.wav','Second.wav'].map(name=>({name,mimeType:'audio/wav',buffer})))
    await p.waitForFunction(()=>document.querySelector('#trackAudio').currentTime>.05)
    await p.click('#nextTrack')
    assert.equal(await p.textContent('#trackName'),'Second')
    await p.click('#playlist .primary')
    await p.waitForFunction(()=>!ride.paused&&!document.querySelector('#trackAudio').paused)
    await p.waitForFunction(()=>document.querySelector('#trackName').textContent==='First')
    if(library){
      await p.click('#hudPlaylist')
      await p.selectOption('#trackSource','truck')
      await p.waitForFunction(()=>document.querySelector('#trackAudio').currentTime>.05)
      assert.equal(await p.locator('#trackQueue button').count(),library)
      await p.click('#playlist .primary')
    }
    const playlist={library,personal:true,loop:true}
    await p.click('#hudRoutes')
    assert.ok(await p.evaluate(()=>document.querySelector('#trackAudio').paused))
    assert.deepEqual(errors,[])
    const report={levels,impactMetres:crash,recovered:true,turn,resumed,reverse:true,playlist,errors}
    fs.mkdirSync('artifacts/delhi',{recursive:true})
    fs.writeFileSync('artifacts/delhi/check.json',JSON.stringify(report,null,2))
    console.log(report)
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
