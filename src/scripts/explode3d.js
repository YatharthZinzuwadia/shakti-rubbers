// "Inside the joint": the joint with a quarter cut away, pinned while the page scrolls past its track. Scroll
// builds it the way the works do, on a steel mandrel: for each layer a swarm of particles streams in and the layer
// is laid along the mandrel behind it (tube, then the fabric plies and wire rings, then the cover), the rubber
// flanges slide on, then the joint glows with the cure and the mandrel is drawn out. Each step lights its line in
// the list, its numbered pin and a line of the build log. Scrolling back takes it apart again.
// Renders only while the (eased) scroll position changes; off screen and in a hidden tab it rests. The section
// stays a still drawing with the list (no tall track) without WebGL, without script and under reduced motion.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Vector3, DirectionalLight, HemisphereLight, PMREMGenerator,
  ACESFilmicToneMapping, SRGBColorSpace, MathUtils, Mesh, CylinderGeometry, MeshStandardMaterial, Color,
  BufferGeometry, BufferAttribute, Points, PointsMaterial, AdditiveBlending, CanvasTexture,
} from 'three'
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { buildCutaway, materials, shell, D } from './joint-model.js'

// the steps' windows on the track (0 to 1): tube, body, cover, flanges, cure
const STEPS = [[0.05, 0.25], [0.25, 0.47], [0.47, 0.66], [0.66, 0.8], [0.8, 0.96]]
const smooth = (t) => t * t * (3 - 2 * t)

// points over a set of meshes (in `root`'s space), area-weighted
function sampleOn(root, meshes, n) {
  root.updateMatrixWorld(true)
  const inv = root.matrixWorld.clone().invert(), v = new Vector3()
  const ss = meshes.map((me) => { const s = new MeshSurfaceSampler(me).build(); return { me, s, a: s.distribution[s.distribution.length - 1] } })
  const total = ss.reduce((t, x) => t + x.a, 0), out = new Float32Array(n * 3)
  let i = 0
  ss.forEach(({ me, s, a }, k) => {
    const c = k === ss.length - 1 ? n - i : Math.round((a / total) * n)
    for (let j = 0; j < c && i < n; j++, i++) { s.sample(v); v.applyMatrix4(me.matrixWorld).applyMatrix4(inv); out.set([v.x, v.y, v.z], i * 3) }
  })
  return out
}
const meshesOf = (...gs) => { const m = []; gs.forEach((g) => g.traverse((o) => { if (o.isMesh) m.push(o) })); return m }
function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,0.5)'); r.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = r; g.fillRect(0, 0, 64, 64)
  return new CanvasTexture(c)
}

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
  const mats = materials(renderer.capabilities.getMaxAnisotropy())
  const cut = buildCutaway(mats, { phiStart: facing + Math.PI / 4 })
  pivot.add(cut.group)
  const { cover, plies, wires, tube, flanges } = cut.parts
  const pinAt = [[tube, cut.anchors.tube], [plies[1], cut.anchors.body], [cover, cut.anchors.cover], [flanges[1], cut.anchors.flanges]]
  // the steel mandrel the joint is built on (drawn out after the cure)
  // a hollow steel pipe, cut open like the joint so the section reads through it
  const over = 2 * D.T_RUB + 70
  const steel = new MeshStandardMaterial({ color: 0x6f767e, roughness: 0.38, metalness: 0.9 })
  const steelCut = new MeshStandardMaterial({ color: 0xa9b0b8, roughness: 0.55, metalness: 0.6 })
  const mandrel = shell([[D.BORE - 1, -over], [D.BORE - 1, D.L + over]], [[D.BORE - 22, -over], [D.BORE - 22, D.L + over]], steel, steelCut, 0.35, Math.PI * 1.5)
  cut.model.add(mandrel)
  // the rubber parts glow orange while they cure
  const curing = [...new Set(meshesOf(cover, tube, ...plies, ...flanges).map((me) => me.material))].filter((mt) => mt.emissive)
  const hot = new Color(0xff5a1f)
  // one swarm per build stage, sampled on that stage's surfaces, scattered around the joint to start
  const dot = dotTexture(), coarseN = coarse ? 0.55 : 1
  const swarms = [[tube], [...plies, wires], [cover], flanges].map((gs, k) => {
    const n = Math.round((k === 1 ? 2600 : 1800) * coarseN)
    const to = sampleOn(cut.model, meshesOf(...gs), n), from = new Float32Array(n * 3), lag = new Float32Array(n)
    for (let j = 0; j < n; j++) {
      const a = Math.random() * Math.PI * 2, r = 420 + Math.random() * 520, y = to[j * 3 + 1] + (Math.random() - 0.5) * 700
      from.set([Math.cos(a) * r, y, Math.sin(a) * r], j * 3)
      lag[j] = (to[j * 3 + 1] / D.L) * 0.45 + Math.random() * 0.15 // laid from one end to the other
    }
    const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(from.slice(), 3))
    const mat = new PointsMaterial({ size: 5.5, map: dot, color: k === 1 ? 0xffb38f : 0xff7a45, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending })
    const pts = new Points(geo, mat); pts.frustumCulled = false
    cut.model.add(pts)
    return { pts, from, to, lag, n }
  })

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
  // a layer is laid along the mandrel: it grows from one end (scale along the axis) once its swarm is mostly in
  const lay = (g, e) => { g.visible = e > 0.002; g.scale.y = Math.max(0.002, e) }
  function pose(q) {
    const win = (i, a = 0, b = 1) => { const [s0, s1] = STEPS[i], w = s1 - s0; return MathUtils.clamp((q - (s0 + a * w)) / ((b - a) * w), 0, 1) }
    lay(tube, smooth(win(0, 0.35, 1)))
    lay(plies[0], smooth(win(1, 0.25, 0.6))); lay(plies[1], smooth(win(1, 0.4, 0.8))); lay(plies[2], smooth(win(1, 0.55, 1))); lay(wires, smooth(win(1, 0.3, 0.7)))
    lay(cover, smooth(win(2, 0.35, 1)))
    const f = smooth(win(3, 0.3, 1))
    flanges.forEach((g, i) => { g.visible = f > 0.002; g.position.y = (i ? 1 : -1) * 260 * (1 - f) })
    // the swarms: stream in over most of their step, glow, then fade into the laid layer
    swarms.forEach((sw, i) => {
      const k = win(i, 0, 0.85), pos = sw.pts.geometry.attributes.position.array
      sw.pts.visible = k > 0 && k < 1
      if (!sw.pts.visible) return
      for (let j = 0; j < sw.n; j++) {
        const e = smooth(MathUtils.clamp((k - sw.lag[j]) / 0.4, 0, 1)), j3 = j * 3
        pos[j3] = sw.from[j3] + (sw.to[j3] - sw.from[j3]) * e
        pos[j3 + 1] = sw.from[j3 + 1] + (sw.to[j3 + 1] - sw.from[j3 + 1]) * e
        pos[j3 + 2] = sw.from[j3 + 2] + (sw.to[j3 + 2] - sw.from[j3 + 2]) * e
      }
      sw.pts.geometry.attributes.position.needsUpdate = true
      sw.pts.material.opacity = Math.min(1, k * 6) * (1 - smooth(MathUtils.clamp((k - 0.7) / 0.3, 0, 1)))
    })
    // the cure: the rubber glows and cools, the mandrel is drawn out
    const c = win(4)
    const heat = Math.sin(Math.PI * Math.min(1, c * 1.3)) * 0.55
    for (const mt of curing) mt.emissive.copy(hot).multiplyScalar(Math.max(0, heat))
    mandrel.position.y = smooth(win(4, 0.45, 1)) * (D.L + 600)
    mandrel.visible = mandrel.position.y < D.L * 1.9
    pivot.rotation.y = BASE_YAW + (q - 0.5) * 0.5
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
    const log = p >= 0.97 ? 5 : s + 1 // build-log lines shown
    if (s !== step) { step = s; section.dataset.step = String(s) }
    if (String(log) !== section.dataset.log) section.dataset.log = String(log)
    scene.updateMatrixWorld(true)
    pinAt.forEach(([g, a], i) => {
      pins[i].style.visibility = g.visible && g.scale.y > 0.98 ? '' : 'hidden'
      if (!g.visible) return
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
