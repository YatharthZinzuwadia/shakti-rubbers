// The home hero's product: a Shakti double-arch rubber expansion joint in a dark studio, whose rubber body really
// moves. The pointer's height pushes the free flange sideways (lateral), its side tilts it (angular) and turns the
// joint; pressing and holding squashes it (axial), and letting go springs it back with a rubbery wobble.
// - the poster still shows first; the live canvas fades in once the first frame is drawn
// - springs, not tweens: every movement is interruptible and settles on its own
// - renders only while something moves, stops off screen and in a hidden tab, pixel ratio capped at 2 (1.5 on touch)
// - nothing moves by itself under reduced motion; the idle sway has a pause button
// - ?poster renders one transparent frame for the build's poster image
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Vector3, DirectionalLight, HemisphereLight, PMREMGenerator,
  ACESFilmicToneMapping, SRGBColorSpace, MathUtils,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { buildFlexJoint, materials } from './joint-model.js'

const LIMITS = { lat: 26, ang: MathUtils.degToRad(5), axial: -42 } // mm, rad, mm (the squash)

export function mountJoint(frame, { poster = false, onFlex } = {}) {
  const coarse = matchMedia('(pointer: coarse)').matches
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  let renderer
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: poster, powerPreference: 'high-performance' })
  } catch (e) {
    frame.dataset.productError = 'webgl'
    return null
  }
  let broken = false
  renderer.debug.onShaderError = () => { broken = true }
  const canvas = renderer.domElement
  canvas.setAttribute('aria-hidden', 'true')
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12
  renderer.setClearColor(0x000000, 0)
  renderer.setPixelRatio(poster ? 1 : Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2))

  // a dark studio: soft room reflections kept low, a warm key, a cool rim behind and a signal-orange kicker
  const scene = new Scene()
  const pmrem = new PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.55
  const key = new DirectionalLight(0xfff3e6, 2.1); key.position.set(-700, 900, 900)
  const rim = new DirectionalLight(0xcfdcff, 2.4); rim.position.set(600, 500, -900)
  const kick = new DirectionalLight(0xff7a45, 1.5); kick.position.set(-900, -200, -600)
  scene.add(key, rim, kick, new HemisphereLight(0xffffff, 0x101216, 0.3))

  const m = materials(renderer.capabilities.getMaxAnisotropy())
  const joint = buildFlexJoint(m)
  const pivot = new Group()
  pivot.add(joint.group)
  scene.add(pivot)

  const camera = new PerspectiveCamera(16, 2, 10, 40000)
  let BASE_YAW = MathUtils.degToRad(-14), BASE_PITCH = MathUtils.degToRad(8)
  const viewFor = (aspect) => {
    const t = MathUtils.smoothstep(aspect, 0.9, 1.9) // 0 on a tall phone stage, 1 on a wide one
    BASE_YAW = MathUtils.degToRad(MathUtils.lerp(-42, -14, t))
    BASE_PITCH = MathUtils.degToRad(MathUtils.lerp(24, 8, t))
  }
  const FILL = 0.8
  const tmp = new Vector3()
  let dist = 3000
  const orbit = (pitch) => { camera.position.set(0, Math.sin(pitch) * dist, Math.cos(pitch) * dist); camera.lookAt(0, 0, 0) }
  function bounds() {
    camera.updateMatrixWorld()
    const { inner, samples } = joint.group.userData
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const p of samples) {
      tmp.copy(p).applyMatrix4(inner.matrixWorld).project(camera)
      x0 = Math.min(x0, tmp.x); x1 = Math.max(x1, tmp.x); y0 = Math.min(y0, tmp.y); y1 = Math.max(y1, tmp.y)
    }
    return { hw: (x1 - x0) / 2, hh: (y1 - y0) / 2, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 }
  }
  function fit() {
    pivot.rotation.y = BASE_YAW
    pivot.updateMatrixWorld(true)
    camera.clearViewOffset()
    let lo = 300, hi = 60000
    for (let i = 0; i < 30; i++) {
      dist = (lo + hi) / 2
      orbit(BASE_PITCH)
      if (Math.max(bounds().hw, bounds().hh) > FILL) lo = dist; else hi = dist
    }
    orbit(BASE_PITCH)
    const b = bounds()
    const pw = renderer.domElement.width, ph = renderer.domElement.height
    camera.setViewOffset(pw, ph, (b.cx * pw) / 2, (-b.cy * ph) / 2, pw, ph)
  }

  let w = 0, h = 0
  function resize() {
    const r = frame.getBoundingClientRect()
    if (!r.width || !r.height) return
    if (Math.round(r.width) === w && Math.round(r.height) === h) return
    w = Math.round(r.width); h = Math.round(r.height)
    renderer.setSize(poster ? w * 2 : w, poster ? h * 2 : h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    viewFor(w / h)
    fit()
    want()
  }

  // ---------------------------------------------------------------- springs
  // each value chases its target; low damping on the squash gives the rubber its wobble
  const spring = (k, c) => ({ x: 0, v: 0, t: 0, k, c })
  const S = { lat: spring(120, 11), ang: spring(120, 12), axial: spring(170, 8), yaw: spring(60, 13), pitch: spring(60, 13), drag: 0, vel: 0, sway: 0, swayT: 0 }
  const step = (s, dt) => { s.v += (s.k * (s.t - s.x) - s.c * s.v) * dt; s.x += s.v * dt; return Math.abs(s.t - s.x) > 0.002 || Math.abs(s.v) > 0.002 }
  let paused = calm.matches || coarse
  let held = false, dragging = false, lastX = 0, lastT = 0, idleSince = performance.now()
  let raf = 0, visible = true, last = performance.now()
  const report = { axial: 0, lateral: 0, angular: 0 }

  function frameStep(now) {
    raf = 0
    const dt = Math.min(1 / 30, (now - last) / 1000)
    last = now
    if (!dragging && Math.abs(S.vel) > 0.0001) { S.drag += S.vel * dt; S.vel *= Math.pow(0.04, dt) }
    const swaying = !paused && !dragging && !held && now - idleSince > 2500
    if (swaying) {
      S.swayT += dt
      // idle: a slow turn and a gentle breath of the rubber, as if the line were running
      S.lat.t = Math.sin(S.swayT * 0.9) * LIMITS.lat * 0.35
      S.axial.t = (Math.sin(S.swayT * 0.6) - 1) * 6
    }
    const swayTarget = swaying ? Math.sin(S.swayT * 0.32) * MathUtils.degToRad(9) : S.sway
    S.sway += (swayTarget - S.sway) * (1 - Math.pow(0.002, dt))
    // a few small steps keep the stiff springs stable at low frame rates
    let moving = false
    for (let i = 0; i < 3; i++) for (const s of [S.lat, S.ang, S.axial, S.yaw, S.pitch]) moving = step(s, dt / 3) || moving
    joint.flex({ axial: S.axial.x, lat: S.lat.x, ang: S.ang.x, dir: Math.PI })
    pivot.rotation.y = BASE_YAW + S.yaw.x + S.drag + S.sway
    orbit(BASE_PITCH + S.pitch.x)
    renderer.render(scene, camera)
    if (broken) return fail('shader')
    if (frame.dataset.productState !== 'live') frame.dataset.productState = 'live'
    if (onFlex) {
      report.axial = S.axial.x; report.lateral = S.lat.x; report.angular = MathUtils.radToDeg(S.ang.x)
      onFlex(report)
    }
    if (visible && (swaying || dragging || held || moving || Math.abs(S.vel) > 0.0005 || Math.abs(swayTarget - S.sway) > 0.0005)) want()
  }
  function want() { if (!raf && visible && !broken) raf = requestAnimationFrame(frameStep) }
  function fail(reason) {
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    frame.dataset.productError = reason
    frame.dataset.productState = 'poster'
    canvas.remove()
    const btn = frame.parentElement && frame.parentElement.querySelector('.p3d__pause')
    if (btn) btn.hidden = true
    try { renderer.dispose(); renderer.forceContextLoss() } catch (e) { /* already gone */ }
  }

  // ---------------------------------------------------------------- pointer
  const hero = frame.closest('section') || frame
  const onMove = (e) => {
    if (calm.matches || coarse) return
    const r = hero.getBoundingClientRect()
    const nx = MathUtils.clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1)
    const ny = MathUtils.clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1)
    S.lat.t = -ny * LIMITS.lat
    S.ang.t = nx * LIMITS.ang
    S.yaw.t = nx * MathUtils.degToRad(10)
    S.pitch.t = ny * MathUtils.degToRad(4)
    if (!held) S.axial.t = 0
    idleSince = performance.now()
    want()
  }
  const onLeave = () => { S.lat.t = 0; S.ang.t = 0; S.yaw.t = 0; S.pitch.t = 0; want() }
  // press and hold to squash; drag sideways to turn (vertical drags still scroll the page: touch-action pan-y)
  const onDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return
    if (e.target.closest('a, button')) return
    held = true; dragging = true; lastX = e.clientX; lastT = performance.now(); S.vel = 0
    if (!calm.matches) S.axial.t = LIMITS.axial
    frame.classList.add('is-dragging')
    idleSince = performance.now()
    want()
  }
  const onDrag = (e) => {
    if (!dragging) return
    const now = performance.now()
    const turn = ((e.clientX - lastX) / Math.max(320, w)) * Math.PI * 1.4
    S.drag += turn
    S.vel = turn / Math.max(0.008, (now - lastT) / 1000)
    lastX = e.clientX; lastT = now
    want()
  }
  const onUp = () => {
    if (!held) return
    held = false; dragging = false
    S.axial.t = 0
    frame.classList.remove('is-dragging')
    if (performance.now() - lastT > 80) S.vel = 0
    idleSince = performance.now()
    want()
  }
  frame.addEventListener('pointerdown', onDown)
  window.addEventListener('pointermove', onDrag, { passive: true })
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
  hero.addEventListener('pointermove', onMove, { passive: true })
  hero.addEventListener('pointerleave', onLeave)

  const io = new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; if (visible) want() })
  io.observe(frame)
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible) { last = performance.now(); want() } })
  new ResizeObserver(resize).observe(frame)
  calm.addEventListener('change', () => { paused = calm.matches || coarse; want() })

  frame.prepend(canvas)
  resize()

  const btn = frame.parentElement.querySelector('.p3d__pause')
  if (btn && !coarse && !calm.matches) {
    btn.hidden = false
    const icon = (p) => p
      ? '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.5v9l7-4.5z"/></svg>'
      : '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 3h2.5v10H4.5zM9 3h2.5v10H9z"/></svg>'
    const sync = () => { btn.innerHTML = icon(paused); btn.setAttribute('aria-label', paused ? 'Play the moving joint' : 'Pause the moving joint'); btn.setAttribute('aria-pressed', String(paused)) }
    btn.addEventListener('click', () => { paused = !paused; if (paused) { S.lat.t = 0; S.axial.t = 0 } idleSince = 0; sync(); want() })
    sync()
  }

  last = performance.now()
  frameStep(last)
  if (poster) return { renderer, dataURL: () => canvas.toDataURL('image/png') }
  return { renderer }
}
