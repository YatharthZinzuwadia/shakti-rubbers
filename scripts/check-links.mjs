// Every internal link in the build lands: the page exists (dist/<path>/index.html or the file itself), and a #anchor
// names an id on that page. Run after `npm run build`. Exits 1 and lists each broken link.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = new URL('../dist/', import.meta.url).pathname
const pages = []
;(function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f)
    if (statSync(p).isDirectory()) walk(p)
    else if (f.endsWith('.html')) pages.push(p)
  }
})(root)

const ids = new Map()
const html = new Map()
for (const p of pages) {
  const s = readFileSync(p, 'utf8')
  html.set(p, s)
  ids.set(p, new Set([...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])))
}
const target = (path) => {
  const clean = decodeURIComponent(path.split('?')[0])
  const file = join(root, clean)
  if (clean.endsWith('/')) return existsSync(join(file, 'index.html')) ? join(file, 'index.html') : null
  return existsSync(file) ? file : null
}

let broken = 0, checked = 0
for (const [p, s] of html) {
  for (const m of s.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const url = m[1]
    if (/^(https?:|mailto:|tel:|data:|\/\/)/.test(url)) continue
    checked++
    const [path, hash] = url.split('#')
    const page = path ? target(path) : p
    if (!page) { broken++; console.log(`${relative(root, p)}: ${url} (no such page)`); continue }
    if (hash && page.endsWith('.html') && !ids.get(page)?.has(hash)) { broken++; console.log(`${relative(root, p)}: ${url} (no #${hash} there)`) }
  }
}
console.log(`${pages.length} pages, ${checked} internal links, ${broken} broken`)
process.exit(broken ? 1 : 0)
