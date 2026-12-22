export const roads=[
 ['play','Passo Sera','Italy','strada-passo-sera','right'],
 ['india','Tea Hills','India','strada-tea-hills','left'],
 ['swiss','Swiss Alps','Switzerland','strada-swiss-alps','right'],
 ['fuji','Mount Fuji','Japan','strada-mount-fuji','left'],
 ['ranwu','Ranwu Lake','Tibet, China','ranwu-drive','right'],
 ['route66','Route 66','Arizona, USA','strada-route66','right'],
 ['highlands','Highlands','Scotland','strada-highlands','left'],
 ['norway','Atlantic Road','Norway','strada-atlantic-road','right'],
 ['atacama','Atacama Salt Flats','Chile','strada-atacama','right'],
 ['iceland','Iceland Lava Fields','Iceland','strada-iceland','right'],
 ['madeira','Madeira Cloud Road','Portugal','strada-madeira','right'],
 ['greatocean','Great Ocean Road','Australia','strada-greatocean','left'],
 ['hokkaido','Hokkaido Autumn Pass','Japan','strada-hokkaido','left'],
 ['blyde','Blyde Canyon','South Africa','strada-blyde','left'],
 ['ladakh','Ladakh Indus Valley','India','strada-ladakh','left'],
 ['srilanka','Sri Lanka South Coast','Sri Lanka','strada-srilanka','left'],
 ['yosemite','Yosemite Valley','United States','strada-yosemite','right']
]
// Roads kept off the menus; direct links and saved progress keep working.
export const unlisted=new Set()
export const publicRoads=roads.filter(([id])=>!unlisted.has(id))
// Only these English detail pages opt into the click-to-load embedded player.
export const inlineRoutePages=Object.freeze({
  india:'/routes/kerala-tea-hills/',
  route66:'/routes/route-66-arizona/',
  yosemite:'/routes/yosemite-valley-ca140/'
})
export const routeKm=24
export const publicDistanceKm=publicRoads.length*routeKm
export function preview(c){
  // Separate silhouettes for the fastback, high-tail coupe and wedge.
  const body={
    stock:'M6 39L9 25 37 20 57 9Q66 5 90 8L116 21 145 27 155 36V43H7Z',
    apex:'M6 39L9 25Q25 24 48 12Q75 -1 108 20L145 27Q157 29 155 43H6Z',
    pulse:'M5 40V19H35L57 6H86L111 21 149 25 156 34V43H5Z',
    storm:'M4 40L10 20 43 18 61 11 91 11 119 23 151 31 157 42H4Z'
  }[c.id]
  return `<svg aria-hidden="true" viewBox="0 0 160 58">
    <ellipse cx="80" cy="49" rx="74" ry="5" fill="#07151a"/>
    <path fill="${c.color}" d="${body}"/>
    <path fill="#13232c" d="M46 21L62 12H73V21ZM77 12H88L108 21H77Z"/>
    <path stroke="#fff" opacity=".7" fill="none" d="M12 27L48 24 133 27"/>
    <path fill="#061518" opacity=".38" d="M48 40L111 28 101 40Z"/>
    ${c.id==='pulse'?'<path d="M6 21V12H27M49 32H106" stroke="#fff" stroke-width="4"/>':c.id==='storm'?'<path d="M88 36L108 24 101 37Z" fill="#061518"/>':''}
    <path stroke="#fff8d1" stroke-width="3" d="M141 32l9 2"/>
    <path stroke="#ff6266" stroke-width="4" d="M8 30h9"/>
    ${[33,128].map(x=>`<circle cx="${x}" cy="40" r="12" fill="#071218"/><circle cx="${x}" cy="40" r="7" stroke="#aec1c8" stroke-width="3" fill="#435865"/>`).join('')}
  </svg>`
}
