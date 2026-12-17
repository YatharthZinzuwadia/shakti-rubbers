// Render the home hero's poster still from the live three.js scene, so the first paint matches the 3D joint.
// Needs a running preview (npm run build && npm run preview) and Playwright with Chromium.
// usage: node scripts/make-poster.cjs [http://127.0.0.1:4321]
const { chromium } = require('playwright')
const fs = require('node:fs')
const path = require('node:path')
const base = process.argv[2] || 'http://127.0.0.1:4321'
;(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  // desktop stage (wide, side view) and phone stage (tall, three-quarter view)
  for (const [w, h, file] of [[1440, 900, 'joint-poster.png'], [390, 844, 'joint-poster-phone.png']]) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
    await page.goto(`${base}/?poster`, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => typeof window.__posterDataURL === 'string', null, { timeout: 60000 })
    const url = await page.evaluate(() => window.__posterDataURL)
    const out = path.resolve(__dirname, '../src/assets/hero', file)
    fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'))
    console.log('poster written', out, fs.statSync(out).size, 'bytes')
    await page.close()
  }
  await browser.close()
})()
