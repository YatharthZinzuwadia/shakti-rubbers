// Site-wide scroll and hover language (v2). One rAF loop, driven by scroll, touches only what is on screen.
// - headings: every section heading rises word by word out of a mask the first time it comes into view
// - photographs: each frame unclips from its centre as it enters, the photo settles from 1.14x; framed photos
//   then drift against the scroll (parallax) inside their frame
// - [data-parallax="k"]: an element drifts at k times the scroll (the hero's SHAKTI word)
// - a thin signal-orange progress line along the top
// - the nav turns to frosted glass once the page moves, hides while you read down and returns when you scroll up
// - buttons and nav words roll their label on hover (a second copy rolls up from below)
// Reduced motion: no reveals, no parallax, no rolling; everything is simply there.
import { isCalm } from './motion-pref.js'

export function initScrollFx() {
  const root = document.documentElement
  const calm = isCalm() || new URLSearchParams(location.search).has('poster')
  navGlass(root, calm)
  if (calm) return
  root.classList.add('sfx')
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches
  if (fine) roll()

  // ---- reveals (once each)
  const reveal = new IntersectionObserver((es) => {
    for (const en of es) if (en.isIntersecting) { en.target.classList.add('is-in'); reveal.unobserve(en.target) }
  }, { rootMargin: '0px 0px -12% 0px' })

  document.querySelectorAll('main section:not(.hero) h2').forEach((h) => {
    if (h.closest('[data-moment], .hero, dialog') || h.dataset.split) return
    splitWords(h)
    // a heading already on screen at load shows at once (no flash of hidden text above the fold)
    if (h.getBoundingClientRect().top < innerHeight * 0.9) h.classList.add('is-in')
    else reveal.observe(h)
  })

  // photographs: tied to the scroll, both ways. As a frame rises from the bottom of the screen it opens from
  // an inset rounded window to its full size and the photo settles from 1.16x; frames whose photo fills them
  // (cover-cropped) keep drifting against the scroll while on screen
  const frames = []
  document.querySelectorAll('main img').forEach((img) => {
    const frame = img.parentElement
    if (!frame || img.closest('.hero, .p3d, dialog, [data-moment], .nav, .footer, picture, .hx, .trades__alt') || frame.classList.contains('rv')) return
    const fr = frame.getBoundingClientRect(), ir = img.getBoundingClientRect()
    if (fr.width < 120) return
    frame.classList.add('rv')
    const drift = Math.abs(fr.width - ir.width) < 3 && Math.abs(fr.height - ir.height) < 3 && getComputedStyle(img).objectFit === 'cover'
    if (drift) frame.classList.add('rv--drift')
    frames.push({ img, frame, drift, on: true })
  })
  // [data-drift="k"]: a frame drifts k x 60px against the scroll while it crosses the screen (the works wall)
  const drifts = [...document.querySelectorAll('[data-drift]')].map((el) => ({ el, k: parseFloat(el.dataset.drift) || 0 }))
  // page heroes with a photograph behind the words: the photo sinks slower than the page
  const heroBg = [...document.querySelectorAll('.hero img.hero__bg, .hero--photo > img, .hero--photo picture img')]
  const near = new IntersectionObserver((es) => { for (const en of es) { const d = frames.find((x) => x.frame === en.target); if (d) d.on = en.isIntersecting } want() }, { rootMargin: '10% 0px' })
  frames.forEach((d) => near.observe(d.frame))

  const para = [...document.querySelectorAll('[data-parallax]')].map((el) => ({ el, k: parseFloat(el.dataset.parallax) || 0.2 }))

  const bar = document.createElement('div')
  bar.className = 'sfx-progress'; bar.setAttribute('aria-hidden', 'true')
  document.body.append(bar)

  let raf = 0
  const frameFn = () => {
    raf = 0
    const y = scrollY, vh = innerHeight
    const max = Math.max(1, document.documentElement.scrollHeight - vh)
    bar.style.transform = `scaleX(${(y / max).toFixed(4)})`
    for (const d of frames) {
      if (!d.on) continue
      const r = d.frame.getBoundingClientRect()
      const open = Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.8))), k = 1 - open * open * (3 - 2 * open) // smoothstep
      d.frame.style.clipPath = k > 0.001 ? `inset(${(k * 10).toFixed(2)}% ${(k * 8).toFixed(2)}% ${(k * 10).toFixed(2)}% ${(k * 8).toFixed(2)}% round ${(k * 28).toFixed(1)}px)` : ''
      if (d.drift) {
        const p = (r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2) // -1 .. 1 across the screen
        d.img.style.translate = `0 ${(p * -4.5).toFixed(2)}%`
        d.img.style.scale = (1.14 + k * 0.12).toFixed(3)
      } else d.img.style.scale = (1 + k * 0.16).toFixed(3)
    }
    for (const { el, k } of drifts) {
      const r = el.getBoundingClientRect()
      if (r.bottom < -100 || r.top > vh + 100) continue
      const p = (r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2)
      el.style.translate = `0 ${(p * k * 60).toFixed(1)}px`
    }
    for (const img of heroBg) if (y < vh * 1.2) { img.style.translate = `0 ${(y * 0.28).toFixed(1)}px`; img.style.scale = (1 + Math.min(1, y / vh) * 0.08).toFixed(4) }
    for (const { el, k } of para) if (y < vh * 1.5) el.style.transform = `translate3d(0, ${(y * k).toFixed(1)}px, 0)`
  }
  const want = () => { if (!raf) raf = requestAnimationFrame(frameFn) }
  addEventListener('scroll', want, { passive: true })
  addEventListener('resize', want)
  want()
}

// wrap each word of a heading (inside nested spans too) in a mask, with its index for the stagger
function splitWords(h) {
  h.dataset.split = '1'
  h.setAttribute('aria-label', h.textContent.replace(/\s+/g, ' ').trim())
  let i = 0
  const walk = (node) => {
    for (const ch of [...node.childNodes]) {
      if (ch.nodeType === 3) {
        const parts = ch.textContent.split(/(\s+)/)
        const frag = document.createDocumentFragment()
        for (const part of parts) {
          if (!part) continue
          if (/^\s+$/.test(part)) { frag.append(document.createTextNode(part)); continue }
          const w = document.createElement('span'); w.className = 'sw'; w.setAttribute('aria-hidden', 'true')
          const inner = document.createElement('span'); inner.textContent = part
          inner.style.transitionDelay = `${Math.min(i++, 14) * 38}ms`
          w.append(inner); frag.append(w)
        }
        ch.replaceWith(frag)
      } else if (ch.nodeType === 1) walk(ch)
    }
  }
  walk(h)
}

// a label that rolls: the words slide up and an identical copy follows from below (text-shadow carries the copy)
function roll() {
  document.querySelectorAll('.btn, .nav__links .nav__link, .footer a').forEach((el) => {
    const t = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim())
    if (!t || el.querySelector('.roll')) return
    const r = document.createElement('span'); r.className = 'roll'
    const inner = document.createElement('span'); inner.textContent = t.textContent.trim()
    r.append(inner)
    const lead = /^\s/.test(t.textContent) ? ' ' : '', tail = /\s$/.test(t.textContent) ? ' ' : ''
    t.replaceWith(document.createTextNode(lead), r, document.createTextNode(tail))
  })
}

function navGlass(root, calm) {
  const nav = document.querySelector('.nav')
  if (!nav) return
  let lastY = scrollY, raf = 0
  const update = () => {
    raf = 0
    const y = scrollY
    root.classList.toggle('nav-glass', y > 24)
    // hide on the way down (past the first screen), show on the way up; never while a menu is open
    if (!calm && !nav.matches(':focus-within, :hover') && !nav.classList.contains('is-open')) {
      if (y > innerHeight * 0.8 && y > lastY + 4) root.classList.add('nav-away')
      else if (y < lastY - 4 || y < innerHeight * 0.8) root.classList.remove('nav-away')
    }
    lastY = y
  }
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update) }, { passive: true })
  update()
}
