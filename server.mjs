// Zero-dependency static server for Prajwal's Timepass World.
// Run: npm start  (or: node server.mjs)
import http from 'node:http'
import { readFile, readdir, stat } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { extname, join, normalize } from 'node:path'

const root = fileURLToPath(new URL('.', import.meta.url))
const port = Number(process.env.PORT) || 8123

// Keep the library local. Index names only; stream the selected file on demand.
const library=[]
for(const range of ['1_10','11_20','21_30','31_36']){
  const folder=join(root,`Truck_driver_playlist-192-mp3-(${range})`)
  const entries=await readdir(folder,{withFileTypes:true}).catch(err=>{
    if(err.code==='ENOENT')return []
    throw err
  })
  for(const entry of entries.sort((a,b)=>a.name.localeCompare(b.name))){
    if(entry.isFile()&&/\.mp3$/i.test(entry.name)){
      library.push({name:entry.name,path:join(folder,entry.name)})
    }
  }
}

async function streamTrack(req,res,track){
  const {size}=await stat(track.path)
  const range=req.headers.range
  let start=0,end=size-1
  if(range){
    const match=/^bytes=(\d*)-(\d*)$/.exec(range)
    if(match?.[1]){
      start=Number(match[1])
      if(match[2])end=Math.min(end,Number(match[2]))
    }else if(match?.[2])start=Math.max(0,size-Number(match[2]))
    else start=size
    if(start>end){
      res.writeHead(416,{'Content-Range':`bytes */${size}`}).end()
      return
    }
    res.setHeader('Content-Range',`bytes ${start}-${end}/${size}`)
  }
  res.writeHead(range?206:200,{'Content-Type':'audio/mpeg','Accept-Ranges':'bytes',
    'Cache-Control':'private, no-cache','Content-Length':end-start+1})
  if(req.method==='HEAD')return res.end()
  await pipeline(createReadStream(track.path,{start,end}),res)
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
}

function safePath(urlPath) {
  const clean = decodeURIComponent(urlPath.split('?')[0]).replace(/\+/g, ' ')
  const rel = normalize(clean).replace(/^([/\\])+/, '')
  if (rel.split(/[/\\]/).includes('..')) return null
  return join(root, rel)
}

const server = http.createServer(async (req, res) => {
  try {
    if(req.url==='/playlist.json'){
      res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
      res.end(JSON.stringify(library.map(({name},i)=>({name,url:`/tracks/${i}.mp3`}))))
      return
    }
    const track=/^\/tracks\/(\d+)\.mp3$/.exec(req.url)
    if(track){
      if(!library[track[1]])return res.writeHead(404).end()
      await streamTrack(req,res,library[track[1]])
      return
    }
    let file = safePath(req.url || '/')
    if (!file) { res.writeHead(403).end('Forbidden'); return }
    let info = await stat(file).catch(() => null)
    if (!info || info.isDirectory()) {
      file = join(root, 'index.html')
      info = await stat(file)
    }
    const body = await readFile(file)
    res.writeHead(200, {
      'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-cache',
      'x-content-type-options': 'nosniff',
    })
    res.end(body)
  } catch (err) {
    if(res.headersSent||res.destroyed)return
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
    res.end('Not found')
  }
})

server.listen(port, () => {
  console.log(`Prajwal's Timepass World is running at http://localhost:${port}/`)
})
