// Smooth wheel scrolling with Lenis, only where it helps: a fine pointer (mouse or trackpad) and no
// reduced-motion preference. Touch keeps the phone's own native scrolling. Anchor links, the keyboard,
// find-in-page and focus scrolling all still work, because Lenis only eases the wheel and never holds the page.
import Lenis from 'lenis'

export function initSmoothScroll() {
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)')
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
  if (!fine.matches || calm.matches) return null

  const lenis = new Lenis({
    lerp: 0.1, // ease toward the target each frame: smooth but never sluggish
    wheelMultiplier: 1,
    smoothWheel: true,
    syncTouch: false, // phones and tablets scroll natively
    anchors: { offset: 0 }, // in-page links glide; the section's own padding clears the fixed header
    autoRaf: true,
  })
  window.__lenis = lenis

  // the moments and the 3D stage read the real scroll position; Lenis moves the real scroll, so nothing to sync
  calm.addEventListener('change', (e) => { if (e.matches) lenis.destroy() })
  return lenis
}
