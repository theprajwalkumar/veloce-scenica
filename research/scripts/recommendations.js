// Editorial order only. Never change the catalog indices, daily trial or saved route.
const picks=['norway','ranwu','iceland','atacama']
export function suggestions(roads,current,visited){
  const rank=road=>picks.includes(road.pic)?picks.indexOf(road.pic):picks.length
  return roads.filter(r=>r.id!==current)
    .sort((a,b)=>Number(visited.has(a.id))-Number(visited.has(b.id))||rank(a)-rank(b))
    .slice(0,3)
}

export function recommendations({roads,t,report,start,visited}){
  const section=document.createElement('section')
  section.className='drivePicks'
  const title=document.createElement('h2')
  title.id='drivePicksTitle'
  section.setAttribute('aria-labelledby',title.id)
  const cards=document.createElement('div')
  section.append(title,cards)
  const selector=document.querySelector('.stage .selector')
  const stage=selector.closest('.stage')
  const observer=window.IntersectionObserver&&new IntersectionObserver(entries=>{
    for(const {target,intersectionRatio} of entries){
      if(intersectionRatio<.5||!cards.contains(target)||document.hidden)continue
      observer.unobserve(target)
      report('route_pick_view',{road:target.dataset.pic,action:section.dataset.source})
    }
  },{threshold:.5})
  function render(current){
    const source=current?'recap':'featured'
    if(!current&&section.dataset.source===source)return
    observer?.disconnect()
    cards.replaceChildren()
    section.dataset.source=source
    title.textContent=t(current?'Where to next?':'Featured drives')
    const options=current?suggestions(roads,current,visited()):
      picks.map(pic=>roads.find(r=>r.pic===pic)).filter(Boolean)
    section.hidden=!options.length
    if(current)selector.before(section)
    else stage.after(section)
    for(const road of options){
      const card=document.createElement('button')
      card.type='button'
      card.dataset.pic=road.pic
      card.setAttribute('aria-label',t('Drive')+' · '+road.title+', '+road.country)
      const image=document.createElement('img')
      image.loading='lazy'
      image.decoding='async'
      image.alt=''
      image.fetchPriority='low'
      image.onerror=()=>{image.onerror=null;image.src='/covers/strada-'+road.pic+'.webp'}
      image.src='/covers/thumb/strada-'+road.pic+'.webp'
      const country=document.createElement('small')
      country.textContent=road.country
      const name=document.createElement('strong')
      name.textContent=road.title
      const play=document.createElement('i')
      play.setAttribute('aria-hidden','true')
      card.append(image,country,name,play)
      card.onclick=()=>{
        report('route_pick_click',{road:road.pic,action:source})
        start(road,source)
      }
      cards.append(card)
      observer?.observe(card)
    }
  }
  render()
  return render
}
