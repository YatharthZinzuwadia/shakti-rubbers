// The visitor's motion choice. By default the site follows the system "reduce motion" setting; the footer's
// Motion switch overrides it for this browser (stored as sr-motion = on | off). An inline script in Base sets
// html.calm before first paint from the same rule, so the CSS and every script agree.
const KEY = 'sr-motion'
const mq = matchMedia('(prefers-reduced-motion: reduce)')
export function pref() { try { return localStorage.getItem(KEY) } catch (e) { return null } }
export function isCalm() { const p = pref(); return p === 'off' || (p !== 'on' && mq.matches) }
// a live object for code that re-reads it every frame
export const calmQuery = { get matches() { return isCalm() } }
export function setMotion(on) { try { localStorage.setItem(KEY, on ? 'on' : 'off') } catch (e) { /* private mode: no memory */ } location.reload() }
