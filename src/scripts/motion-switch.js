// The footer's Motion switch: motion is on by default; this turns it off (or back on) for this browser.
import { isCalm, setMotion } from './motion-pref.js'

export function initMotionSwitch() {
  const calm = isCalm()
  document.querySelectorAll('[data-motion-switch]').forEach((b) => {
    b.setAttribute('aria-pressed', String(!calm))
    b.querySelector('b').textContent = calm ? 'off' : 'on'
    b.addEventListener('click', () => setMotion(calm))
  })
}
