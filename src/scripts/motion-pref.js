// The visitor's motion choice. Motion is ON by default for everyone (the owner's decision), whatever the
// system's reduce-motion setting says; the footer's Motion switch turns it off for this browser
// (stored as sr-motion = off). An inline script in Base sets html.calm before first paint from the same rule,
// and answers the kit's own reduce-motion queries the same way, so CSS and every script agree.
const KEY = 'sr-motion'
export function pref() { try { return localStorage.getItem(KEY) } catch (e) { return null } }
export function isCalm() { return pref() === 'off' }
// a live object for code that re-reads it every frame
export const calmQuery = { get matches() { return isCalm() } }
export function setMotion(on) { try { localStorage.setItem(KEY, on ? 'on' : 'off') } catch (e) { /* private mode: no memory */ } location.reload() }
