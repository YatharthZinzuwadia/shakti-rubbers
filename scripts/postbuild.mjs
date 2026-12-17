// After `astro build`: write the host config files that carry what a <meta> CSP cannot (frame-ancestors) and
// the other security headers, plus 301 redirects from every old shakti.net.in URL to its new page.
// Netlify and Cloudflare Pages read dist/_headers and dist/_redirects; Vercel reads vercel.json at the root.
import fs from 'node:fs'
import path from 'node:path'
import { products } from '../src/data/products.js'
import { industries } from '../src/data/industries.js'

const dist = path.resolve('dist')
const headers = {
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=(), interest-cohort=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  // the page's own <meta> CSP carries script-src and style-src hashes; this header adds what a meta tag cannot
  'Content-Security-Policy': "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self' mailto:",
}
const cache = [
  ['/_astro/*', 'public, max-age=31536000, immutable'],
  ['/fonts/*', 'public, max-age=31536000, immutable'],
  ['/assets/*', 'public, max-age=86400'],
  ['/brand/*', 'public, max-age=86400'],
]

// old path -> new path, exactly as the old site spelled them (commas and typos included)
const redirects = [
  ['/about-us', '/about/'],
  ['/all-product', '/products/'],
  ['/contact-us', '/contact/'],
  ['/industries-and-applications', '/industries/'],
  ...industries.map((i) => [`/industries-and-applications/${i.old}`, `/industries/${i.slug}/`]),
  ...products.map((p) => [`/product/${p.old}`, `/products/${p.slug}/`]),
  ['/assets/certificate/ISO_CERT.pdf', '/quality/'],
]

let h = '/*\n' + Object.entries(headers).map(([k, v]) => `  ${k}: ${v}`).join('\n') + '\n'
for (const [p, v] of cache) h += `\n${p}\n  Cache-Control: ${v}\n`
fs.writeFileSync(path.join(dist, '_headers'), h)
fs.writeFileSync(path.join(dist, '_redirects'), redirects.map(([a, b]) => `${a} ${b} 301`).join('\n') + '\n')

const vercel = {
  $schema: 'https://openapi.vercel.sh/vercel.json',
  trailingSlash: true,
  cleanUrls: false,
  headers: [
    { source: '/(.*)', headers: Object.entries(headers).map(([key, value]) => ({ key, value })) },
    ...cache.map(([p, v]) => ({ source: p.replace('*', '(.*)'), headers: [{ key: 'Cache-Control', value: v }] })),
  ],
  redirects: redirects.map(([source, destination]) => ({ source: source.replace(/,/g, '%2C'), destination, permanent: true })),
}
fs.writeFileSync(path.resolve('vercel.json'), JSON.stringify(vercel, null, 2) + '\n')
console.log(`postbuild: _headers, _redirects (${redirects.length}) and vercel.json written`)
