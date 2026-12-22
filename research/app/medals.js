// A minted rim around each road's own landscape. Same drawing for the passport and JPG.
const metal={
  3:['#7e391e','#ffc89a','#db834b'],
  6:['#506575','#f5fbff','#9baebe'],
  12:['#95601a','#fff3ac','#ffbc39'],
  24:['#574685','#fff2c1','#b9a4ff']
}
export function medallion(road,km,stars=0,preview=false){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=320
  canvas.className='medallion'
  canvas.role='img'
  canvas.setAttribute('aria-label',road.title+' · '+km+' km'+(stars?' · '+'★'.repeat(stars):''))
  const c=canvas.getContext('2d'),[dark,light,mid]=metal[km]
  c.translate(160,160)
  const rim=c.createLinearGradient(-100,-130,105,130)
  ;[dark,light,mid,dark,light,mid,dark].forEach((color,i)=>rim.addColorStop(i/6,color))
  function disc(r,color){
    c.fillStyle=color
    c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill()
  }
  function paint(img){
    disc(157,dark);disc(154,rim);disc(146,dark);disc(144,rim);disc(130,'#101c24')
    c.save()
    for(let i=0;i<96;i++){
      c.rotate(Math.PI/48)
      c.fillStyle=i%4?dark:light;c.fillRect(-1,133,2,8)
    }
    c.restore()
    c.save()
    c.beginPath();c.arc(0,0,123,0,Math.PI*2);c.clip()
    if(img)cover(c,img,-124,-124,248,248)
    const shade=c.createLinearGradient(0,-124,0,124)
    shade.addColorStop(0,'#06121dda');shade.addColorStop(.34,'#06121d00')
    shade.addColorStop(.52,'#06121d55');shade.addColorStop(.8,'#08151b')
    c.fillStyle=shade;c.fillRect(-124,-124,248,248)
    c.textAlign='center';c.fillStyle=light;c.shadowColor='#07131c';c.shadowBlur=6
    c.font='900 19px system-ui';c.fillText(road.pic.toUpperCase(),0,-73,150)
    c.font='900 51px system-ui';c.fillText(km+' KM',0,53,203)
    c.font='bold 30px system-ui';c.fillText('★'.repeat(stars)+'☆'.repeat(3-stars),0,92)
    c.restore()
  }
  paint()
  const img=new Image()
  canvas.ready=new Promise(resolve=>{
    img.onload=()=>{paint(img);resolve()}
    img.onerror=()=>resolve()
  })
  if(preview)img.fetchPriority='low'
  img.src=(preview?'/covers/thumb/':'/covers/')+'strada-'+road.pic+'.webp'
  return canvas
}
function cover(ctx,img,x,y,w,h){
  const scale=Math.max(w/img.width,h/img.height)
  ctx.drawImage(img,(img.width-w/scale)/2,(img.height-h/scale)/2,w/scale,h/scale,x,y,w,h)
}
export function finishCard(frame,road,score,medal,prompt){
  const canvas=document.createElement('canvas')
  const w=canvas.width=1200,h=canvas.height=frame.height>frame.width?1500:800
  const c=canvas.getContext('2d')
  cover(c,frame,0,0,w,h)
  const fade=c.createLinearGradient(0,h-390,0,h)
  fade.addColorStop(0,'#07141c00');fade.addColorStop(.7,'#07141cec');fade.addColorStop(1,'#07141c')
  c.fillStyle=fade;c.fillRect(0,h-390,w,390)
  const [distance,time]=score.split(' · ')
  c.fillStyle='#ffda7b';c.font='bold 32px system-ui'
  c.fillText(road.title+'   /   '+distance,55,h-202,785)
  c.fillStyle='#fff';c.font='800 106px Manrope,system-ui'
  c.fillText(time,48,h-89,785)
  c.font='bold 31px system-ui';c.fillStyle='#b6ecda'
  c.fillText([prompt,'stradagame.com'].filter(Boolean).join('   ·   '),55,h-36,785)
  c.drawImage(medal,876,h-300,270,270)
  return canvas
}
