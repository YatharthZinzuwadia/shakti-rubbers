// Small touches that make the pages feel made, all off on touch screens and under reduced motion except the nav:
// - the nav turns light over dark sections ([data-theme="dark"])
// - a ring that trails the pointer and stretches with its speed like rubber, grows over links, and shows a word
//   over the 3D stage ([data-cursor])
// - magnetic buttons ([data-magnetic]) that lean toward the pointer and spring back
// - the elastic SHAKTI word ([data-elastic]): letters near the pointer widen and thicken, the rest give way
export function initFx() {
  navTheme()
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!fine || calm) return
  cursor()
  magnetic()
  elastic()
}

function navTheme() {
  const darks = document.querySelectorAll('[data-theme="dark"]')
  const root = document.documentElement
  if (!darks.length) { root.classList.remove('nav-dark'); return }
  const on = new Set()
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) en.isIntersecting ? on.add(en.target) : on.delete(en.target)
    root.classList.toggle('nav-dark', on.size > 0)
  }, { rootMargin: '0px 0px -96% 0px' })
  darks.forEach((d) => io.observe(d))
}

function cursor() {
  const el = document.createElement('div')
  el.className = 'cursor'
  el.setAttribute('aria-hidden', 'true')
  el.innerHTML = '<span class="cursor__shape"></span><span class="cursor__label"></span>'
  document.body.append(el)
  document.documentElement.classList.add('has-cursor')
  const shape = el.firstChild, label = el.lastChild
  let x = 0, y = 0, rx = 0, ry = 0, raf = 0, on = false
  const loop = () => {
    raf = 0
    const dx = x - rx, dy = y - ry
    rx += dx * 0.22; ry += dy * 0.22
    // stretch along the direction of travel, thinner across it: a rubber band, not a bubble
    const s = Math.min(Math.hypot(dx, dy) / 90, 0.45)
    el.style.transform = `translate3d(${rx}px, ${ry}px, 0)`
    shape.style.transform = `rotate(${Math.atan2(dy, dx)}rad) scale(${1 + s}, ${1 - s * 0.55})`
    if (Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1) raf = requestAnimationFrame(loop)
  }
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return
    x = e.clientX; y = e.clientY
    if (!on) { on = true; rx = x; ry = y; el.classList.add('is-on') }
    if (!raf) raf = requestAnimationFrame(loop)
  }, { passive: true })
  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest('[data-cursor], a, button, label, input, select, textarea, summary')
    const word = t && t.dataset.cursor
    el.classList.toggle('is-label', !!word)
    el.classList.toggle('is-link', !!t && !word)
    if (word) label.textContent = word
  })
  document.documentElement.addEventListener('pointerleave', () => { on = false; el.classList.remove('is-on') })
  addEventListener('pointerdown', () => el.classList.add('is-down'))
  addEventListener('pointerup', () => el.classList.remove('is-down'))
}

function magnetic() {
  for (const btn of document.querySelectorAll('[data-magnetic]')) {
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0
    const tick = () => {
      raf = 0
      cx += (tx - cx) * 0.18; cy += (ty - cy) * 0.18
      const done = Math.abs(tx - cx) < 0.05 && Math.abs(ty - cy) < 0.05
      btn.style.translate = done && !tx && !ty ? '' : `${cx.toFixed(2)}px ${cy.toFixed(2)}px`
      if (!done) raf = requestAnimationFrame(tick)
    }
    btn.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return
      const r = btn.getBoundingClientRect()
      tx = (e.clientX - (r.left + r.width / 2)) * 0.22
      ty = (e.clientY - (r.top + r.height / 2)) * 0.32
      if (!raf) raf = requestAnimationFrame(tick)
    })
    btn.addEventListener('pointerleave', () => { tx = 0; ty = 0; if (!raf) raf = requestAnimationFrame(tick) })
  }
}

function elastic() {
  const word = document.querySelector('[data-elastic]')
  if (!word) return
  const zone = word.closest('section') || document.body
  const letters = [...word.children]
  const wdth = letters.map(() => 100), wght = letters.map(() => 800)
  let px = null, raf = 0
  const tick = () => {
    raf = 0
    let moving = false
    const reach = innerWidth * 0.16
    letters.forEach((l, i) => {
      const r = l.getBoundingClientRect()
      const near = px === null ? 0 : Math.exp(-(((r.left + r.width / 2 - px) / reach) ** 2))
      const tw = px === null ? 100 : 82 + 43 * near // stretch toward the pointer, give way elsewhere
      const tg = px === null ? 800 : 640 + 260 * near
      wdth[i] += (tw - wdth[i]) * 0.12; wght[i] += (tg - wght[i]) * 0.12
      if (Math.abs(tw - wdth[i]) > 0.2 || Math.abs(tg - wght[i]) > 1) moving = true
      l.style.fontStretch = `${wdth[i].toFixed(1)}%`
      l.style.fontWeight = String(Math.round(wght[i]))
    })
    if (moving) raf = requestAnimationFrame(tick)
  }
  zone.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; px = e.clientX; if (!raf) raf = requestAnimationFrame(tick) }, { passive: true })
  zone.addEventListener('pointerleave', () => { px = null; if (!raf) raf = requestAnimationFrame(tick) })
}
