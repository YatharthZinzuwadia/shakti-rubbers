// The industries band: two rows of huge words that slide in opposite directions, faster while the page
// scrolls (in the scroll's direction) and leaning with its speed, then easing back to a slow drift.
// Runs only while the band is on screen; still under reduced motion.
import { isCalm } from './motion-pref.js'

export function initMarquee() {
  const band = document.querySelector('[data-mq]')
  if (!band || isCalm()) return
  const rows = [...band.querySelectorAll('.mq__row')].map((row) => ({ track: row.firstElementChild, dir: Number(row.dataset.dir), x: 0, w: 0 }))
  const measure = () => rows.forEach((r) => { r.w = r.track.firstElementChild.getBoundingClientRect().width })
  let on = false, raf = 0, last = 0, lastY = scrollY, vel = 0, skew = 0
  function frame(now) {
    raf = 0
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016)
    last = now
    // scroll speed in px/s, smoothed; it pushes the rows and leans them
    const y = scrollY, v = (y - lastY) / Math.max(dt, 0.001)
    lastY = y
    vel += (v - vel) * Math.min(1, dt * 8)
    skew += (Math.max(-9, Math.min(9, vel * -0.006)) - skew) * Math.min(1, dt * 10)
    const push = 46 + Math.min(1400, Math.abs(vel)) * 0.9
    const sign = vel < -2 ? -1 : 1
    for (const r of rows) {
      if (!r.w) continue
      r.x = (r.x + r.dir * sign * push * dt) % r.w
      if (r.x > 0) r.x -= r.w
      r.track.style.transform = `translate3d(${r.x.toFixed(1)}px, 0, 0) skewX(${(skew * r.dir * -1).toFixed(2)}deg)`
    }
    if (on) raf = requestAnimationFrame(frame)
  }
  new IntersectionObserver((es) => {
    on = es[es.length - 1].isIntersecting
    if (on && !raf) { last = 0; lastY = scrollY; raf = requestAnimationFrame(frame) }
  }, { rootMargin: '10% 0px' }).observe(band)
  addEventListener('resize', measure)
  document.fonts?.ready.then(measure)
  measure()
}
