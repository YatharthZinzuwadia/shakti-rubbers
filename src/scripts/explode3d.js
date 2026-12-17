// "Inside the joint": the joint with a quarter cut away, pinned while the page scrolls past its tall track. Scroll
// parts the layers in the order they are built: the cover lifts, the fabric plies and steel wire rings spread, the
// tube is left bare, the rubber flanges slide off. Each step lights its line in the list and its numbered pin.
// Renders only while the (eased) scroll position changes; off screen and in a hidden tab it rests. The section
// stays a still drawing with the list (no tall track) without WebGL, without script and under reduced motion.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Vector3, DirectionalLight, HemisphereLight, PMREMGenerator,
  ACESFilmicToneMapping, SRGBColorSpace, MathUtils,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { buildCutaway, materials, D } from './joint-model.js'

const easeOut = (t) => 1 - Math.pow(1 - t, 3)
const part = (p, a, b) => easeOut(MathUtils.clamp((p - a) / (b - a), 0, 1))
// the steps' windows on the track (0 to 1): cover, body, tube, flanges
const STEPS = [[0.1, 0.3], [0.3, 0.52], [0.52, 0.72], [0.72, 0.9]]

export function mountCutaway(section) {
  const view = section.querySelector('#cutaway')
  const track = section.querySelector('.inside__track')
  const pins = [...section.querySelectorAll('.inside__pin')]
  const bar = section.querySelector('.inside__bar > span')
  if (!view || !track) return null
  const coarse = matchMedia('(pointer: coarse)').matches
  let renderer
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  } catch (e) { return null }
  let broken = false
  renderer.debug.onShaderError = () => { broken = true }
  section.classList.add('is-live')
  dispatchEvent(new Event('resize')) // the track just grew: the moments further down re-measure their place
  const canvas = renderer.domElement
  canvas.setAttribute('aria-hidden', 'true')
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.15
  renderer.setClearColor(0x000000, 0)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2))

  const scene = new Scene()
  const pmrem = new PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.6
  const key = new DirectionalLight(0xfff3e6, 2.2); key.position.set(-500, 900, 1000)
  const rim = new DirectionalLight(0xcfdcff, 2.2); rim.position.set(700, 400, -900)
  const kick = new DirectionalLight(0xff7a45, 1.2); kick.position.set(-900, -300, -500)
  scene.add(key, rim, kick, new HemisphereLight(0xffffff, 0x101216, 0.45))

  const camera = new PerspectiveCamera(18, 1, 10, 40000)
  const BASE_YAW = MathUtils.degToRad(-28), PITCH = MathUtils.degToRad(22)
  let dist = 3000
  const orbit = () => { camera.position.set(0, Math.sin(PITCH) * dist, Math.cos(PITCH) * dist); camera.lookAt(0, 0, 0) }
  const pivot = new Group()
  pivot.rotation.y = BASE_YAW
  scene.add(pivot)
  orbit()
  // cut the quarter that faces the camera at the base view
  const probe = new Group()
  probe.rotation.z = -Math.PI / 2
  pivot.add(probe)
  scene.updateMatrixWorld(true)
  const local = probe.worldToLocal(camera.position.clone())
  pivot.remove(probe)
  const facing = Math.atan2(local.x, local.z)
  const cut = buildCutaway(materials(renderer.capabilities.getMaxAnisotropy()), { phiStart: facing + Math.PI / 4 })
  pivot.add(cut.group)
  const { cover, plies, wires, tube, flanges } = cut.parts
  const pinAt = [[cover, cut.anchors.cover], [plies[1], cut.anchors.body], [tube, cut.anchors.tube], [flanges[1], cut.anchors.flanges]]

  // framing: the fully parted joint fills the view, so nothing leaves the frame at the end of the track
  const tmp = new Vector3()
  const samples = []
  const R = (D.BODY + D.ARCH_H) * 1.36
  for (const y of [-D.L / 2, 0, D.L / 2]) for (let k = 0; k < 36; k++) { const a = (k / 36) * Math.PI * 2; samples.push(new Vector3(Math.sin(a) * R, y, Math.cos(a) * R)) }
  for (const y of [-D.L / 2 - D.T_RUB - 52, D.L / 2 + D.T_RUB + 52]) for (let k = 0; k < 36; k++) { const a = (k / 36) * Math.PI * 2; samples.push(new Vector3(Math.sin(a) * D.FLANGE, y, Math.cos(a) * D.FLANGE)) }
  const frame = new Group()
  frame.rotation.z = -Math.PI / 2
  pivot.add(frame)
  function fit() {
    camera.clearViewOffset()
    let lo = 300, hi = 60000, b
    const measure = () => {
      orbit(); scene.updateMatrixWorld(true); camera.updateMatrixWorld()
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
      for (const p of samples) { tmp.copy(p).applyMatrix4(frame.matrixWorld).project(camera); x0 = Math.min(x0, tmp.x); x1 = Math.max(x1, tmp.x); y0 = Math.min(y0, tmp.y); y1 = Math.max(y1, tmp.y) }
      return { hw: (x1 - x0) / 2, hh: (y1 - y0) / 2, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 }
    }
    for (let i = 0; i < 28; i++) { dist = (lo + hi) / 2; b = measure(); if (Math.max(b.hw, b.hh) > 0.9) lo = dist; else hi = dist }
    b = measure()
    const pw = renderer.domElement.width, ph = renderer.domElement.height
    camera.setViewOffset(pw, ph, (b.cx * pw) / 2, (-b.cy * ph) / 2, pw, ph)
  }

  let w = 0, h = 0
  function resize() {
    const r = view.getBoundingClientRect()
    if (!r.width || !r.height || (Math.round(r.width) === w && Math.round(r.height) === h)) return
    w = Math.round(r.width); h = Math.round(r.height)
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    fit()
    want()
  }

  // ---------------------------------------------------------------- scroll
  let target = 0, p = -1, raf = 0, visible = true, step = -2, last = 0
  const read = () => {
    const r = track.getBoundingClientRect()
    target = MathUtils.clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1)
  }
  function pose(q) {
    const e0 = part(q, ...STEPS[0]), e1 = part(q, ...STEPS[1]), e3 = part(q, ...STEPS[3])
    const sc = (g, s) => g.scale.set(s, 1, s)
    sc(cover, 1 + 0.14 * e0 + 0.2 * e1)
    sc(plies[0], 1 + 0.2 * e1); sc(plies[1], 1 + 0.13 * e1); sc(plies[2], 1 + 0.065 * e1); sc(wires, 1 + 0.13 * e1)
    flanges[0].position.y = -52 * e3; flanges[1].position.y = 52 * e3
    pivot.rotation.y = BASE_YAW + (q - 0.5) * 0.3
  }
  function render(now) {
    raf = 0
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 0.016)
    last = now
    if (p < 0) p = target
    p += (target - p) * (1 - Math.exp(-dt * 9)) // eased toward the scroll position, the same at any frame rate
    if (Math.abs(target - p) < 0.0004) p = target
    pose(p)
    orbit()
    renderer.render(scene, camera)
    if (broken) return fail()
    // the lit step and its pin
    const s = p < STEPS[0][0] ? -1 : STEPS.findLastIndex(([a]) => p >= a)
    if (s !== step) { step = s; section.dataset.step = String(s) }
    scene.updateMatrixWorld(true)
    pinAt.forEach(([g, a], i) => {
      tmp.copy(a).applyMatrix4(g.matrixWorld).project(camera)
      pins[i].style.transform = `translate(${((tmp.x + 1) / 2) * w}px, ${((1 - tmp.y) / 2) * h}px)`
    })
    if (bar) bar.style.transform = `scaleX(${p})`
    if (p !== target) want(); else last = 0
  }
  function want() { if (!raf && visible && !broken) raf = requestAnimationFrame(render) }
  function fail() {
    section.classList.remove('is-live')
    dispatchEvent(new Event('resize'))
    canvas.remove()
    try { renderer.dispose(); renderer.forceContextLoss() } catch (e) { /* gone */ }
  }

  addEventListener('scroll', () => { read(); want() }, { passive: true })
  // the newest record decides: a fast scroll can queue an old 'out' behind a new 'in'
  new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; if (visible) { read(); want() } }).observe(section)
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible) want() })
  new ResizeObserver(() => { resize(); read(); want() }).observe(view)

  view.prepend(canvas)
  resize()
  read()
  render(performance.now())
  return { renderer }
}
