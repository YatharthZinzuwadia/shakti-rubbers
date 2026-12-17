// The products gallery on wide screens: the section pins for as long as its track is wide, and scrolling
// down slides the six family cards sideways (each card's photo drifts a little slower than its card, for
// depth). Phones, tablets and reduced motion keep a native sideways swipe row with snap points.
import { isCalm } from './motion-pref.js'

export function initHScroll() {
  const vp = document.querySelector('[data-hx]')
  if (!vp) return
  const section = vp.closest('section'), track = vp.firstElementChild
  const bar = section.querySelector('.hx__progress i')
  const pics = [...track.querySelectorAll('.hx__media img')]
  const wide = matchMedia('(min-width: 1024px)')
  let travel = 0, raf = 0, live = false

  function layout() {
    live = wide.matches && !isCalm()
    section.classList.toggle('is-live', live)
    if (!live) { section.style.height = ''; track.style.transform = ''; pics.forEach((p) => { p.style.translate = '' }); return }
    travel = Math.max(0, track.scrollWidth - vp.clientWidth)
    section.style.height = `${innerHeight + travel}px`
    update()
  }
  function update() {
    raf = 0
    if (!live) return
    const r = section.getBoundingClientRect()
    const p = Math.min(1, Math.max(0, -r.top / (travel || 1)))
    track.style.transform = `translate3d(${(-p * travel).toFixed(1)}px, 0, 0)`
    if (bar) bar.style.transform = `scaleX(${p.toFixed(4)})`
    // each photo lags its card a little, more the further it is from the middle of the screen
    const mid = innerWidth / 2
    for (const img of pics) {
      const c = img.parentElement.getBoundingClientRect()
      if (c.right < -100 || c.left > innerWidth + 100) continue
      img.style.translate = `${(((c.left + c.width / 2) - mid) / innerWidth * -8).toFixed(2)}% 0`
    }
  }
  addEventListener('scroll', () => { if (live && !raf) raf = requestAnimationFrame(update) }, { passive: true })
  addEventListener('resize', layout)
  wide.addEventListener('change', layout)
  // fonts and photos change the track's width: measure again once they are in
  document.fonts?.ready.then(layout)
  addEventListener('load', layout, { once: true })
  layout()
}
