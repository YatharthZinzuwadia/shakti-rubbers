// The footer's Motion switch, and a one-time note for visitors whose system asks for reduced motion: the site
// honours that by default and says so, with a way to turn the motion on for this browser.
import { isCalm, pref, setMotion } from './motion-pref.js'

export function initMotionSwitch() {
  const calm = isCalm()
  document.querySelectorAll('[data-motion-switch]').forEach((b) => {
    b.setAttribute('aria-pressed', String(!calm))
    b.querySelector('b').textContent = calm ? 'off' : 'on'
    b.addEventListener('click', () => setMotion(calm))
  })
  // the note: only when the system asks for reduced motion and the visitor has not chosen yet
  if (!calm || pref() || sessionStorage.getItem('sr-motion-note')) return
  const note = document.createElement('div')
  note.className = 'motion-note'
  note.setAttribute('role', 'status')
  note.innerHTML = '<span>Animations are reduced on this device.</span><button type="button" class="motion-note__on">Turn them on</button><button type="button" class="motion-note__x" aria-label="Keep them off">\u00d7</button>'
  document.body.append(note)
  note.querySelector('.motion-note__on').addEventListener('click', () => setMotion(true))
  note.querySelector('.motion-note__x').addEventListener('click', () => { sessionStorage.setItem('sr-motion-note', '1'); note.remove() })
}
