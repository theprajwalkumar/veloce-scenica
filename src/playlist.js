import * as audio from './audio.js'
import { get } from './progress.js'

export function bindPlaylist(){
  const $=id=>document.getElementById(id)
  const dialog=$('playlist'),player=$('trackAudio'),files=$('trackFiles')
  const queue=$('trackQueue'),status=$('trackStatus'),volume=$('trackVolume')
  const source=$('trackSource'),shuffle=$('shuffleTracks')
  const library=[],personal=[]
  let tracks=library,index=-1,url,gain,pausedDrive,shuffled=true
  let remaining=[],history=[],forward=[]
  const name=file=>file.name.replace(/\.[^.]+$/,'').replaceAll('_',' ').replace(/ \)/g,')')

  function refill(){
    remaining=tracks.map((_,i)=>i)
    for(let i=remaining.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1))
      ;[remaining[i],remaining[j]]=[remaining[j],remaining[i]]
    }
    // Avoid repeating the last song across shuffle cycles.
    if(remaining.length>1&&remaining.at(-1)===index)remaining.unshift(remaining.pop())
  }

  function render(){
    source.replaceChildren()
    if(library.length)source.add(new Option(`Truck Driver · ${library.length} songs`,'truck'))
    if(personal.length)source.add(new Option(`My playlist · ${personal.length} songs`,'mine'))
    source.value=tracks===library?'truck':'mine'
    source.hidden=$('trackPlayer').hidden=shuffle.hidden=!tracks.length
    $('clearTracks').hidden=tracks!==personal||!personal.length
    $('queueHint').hidden=!!tracks.length
    $('queueHint').textContent='Add songs from your device to start listening.'
    queue.replaceChildren(...tracks.map((track,i)=>{
      const button=document.createElement('button')
      button.textContent=`${i+1}. ${name(track)}`
      button.onclick=()=>{forward=[];select(i)}
      if(i===index)button.setAttribute('aria-current','true')
      return button
    }))
  }

  function switchTo(list){
    unload()
    tracks=list
    index=-1
    history=[];forward=[];remaining=[]
    render()
    if(tracks.length)next()
    else audio.setStation(get().settings.music)
  }

  fetch('/playlist.json').then(r=>r.json()).then(entries=>{
    if(Array.isArray(entries))library.push(...entries)
  }).catch(()=>{}).finally(()=>{
    render()
    if(dialog.open&&index===-1&&tracks.length)next()
  })

  function unload(){
    player.pause()
    player.removeAttribute('src')
    player.load()
    if(url?.startsWith('blob:'))URL.revokeObjectURL(url)
    url=null
  }

  function select(i,remember=true){
    if(!tracks.length)return
    unload()
    if(remember&&index!==-1){
      history.push(index)
      if(history.length>200)history.shift()
    }
    index=(i+tracks.length)%tracks.length
    remaining=remaining.filter(n=>n!==index)
    status.textContent=''
    $('trackName').textContent=name(tracks[index])
    queue.querySelector('[aria-current]')?.removeAttribute('aria-current')
    queue.children[index].setAttribute('aria-current','true')
    if(dialog.open)queue.children[index].scrollIntoView({block:'nearest'})
    audio.setStation('off')
    gain??=audio.connectPlaylist(player)
    gain.value=+volume.value
    const current=url=tracks[index].url||URL.createObjectURL(tracks[index])
    player.src=current
    player.play().catch(err=>{
      if(url===current)status.textContent=err.name==='NotAllowedError'?'Press play to start.':'Cannot play this file. Choose another song.'
    })
  }
  function next(){
    if(!tracks.length)return
    if(forward.length)return select(forward.pop())
    if(!shuffled)return select(index+1)
    if(!remaining.length)refill()
    select(remaining.pop())
  }
  player.onended=next
  player.onplay=()=>audio.setStation('off')
  player.onplaying=()=>{
    status.textContent=''
    $('hudPlaylist').textContent='♫ Playlist'
    $('hudPlaylist').title=name(tracks[index])
  }
  player.onpause=()=>{$('hudPlaylist').title=''}
  volume.oninput=()=>{if(gain)gain.value=+volume.value}
  $('addTracks').onclick=()=>files.click()
  files.onchange=()=>{
    if(!files.files.length)return
    const first=personal.length
    personal.push(...files.files)
    files.value=''
    if(tracks!==personal)return switchTo(personal)
    for(let i=first;i<personal.length;i++)remaining.splice(Math.floor(Math.random()*(remaining.length+1)),0,i)
    render()
  }
  source.onchange=()=>switchTo(source.value==='mine'?personal:library)
  shuffle.onclick=()=>{
    shuffled=!shuffled
    shuffle.setAttribute('aria-pressed',String(shuffled))
    shuffle.textContent=shuffled?'Shuffle on':'Shuffle off'
    forward=[]
    refill()
    remaining=remaining.filter(i=>i!==index)
  }
  $('previousTrack').onclick=()=>{
    forward.push(index)
    select(history.pop()??index-1,false)
  }
  $('nextTrack').onclick=next
  $('clearTracks').onclick=()=>{
    personal.length=0
    switchTo(library)
  }
  dialog.onclose=()=>{
    pausedDrive?.resume()
    pausedDrive=null
  }
  return {
    open(drive){
      if(!drive||drive.finished)return
      if(!drive.paused){
        pausedDrive=drive
        drive.pause()
        for(const key of Object.keys(drive.input))drive.input[key]=key==='touchSteer'?0:false
      }
      dialog.showModal()
      if(index===-1)next()
      else if(player.paused)player.play().catch(()=>{status.textContent='Press play to resume.'})
    },
    stop(){
      pausedDrive=null
      if(dialog.open)dialog.close()
      if(url){
        player.pause()
        audio.setStation(get().settings.music)
      }
    }
  }
}
