// Zero-dependency static server for Veloce Scenica.
// Run: npm start  (or: node server.mjs)
import http from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'

const root = new URL('.', import.meta.url).pathname
const port = Number(process.env.PORT) || 8123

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
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
    res.end('Not found')
  }
})

server.listen(port, () => {
  console.log(`Veloce Scenica is running at http://localhost:${port}/`)
})
