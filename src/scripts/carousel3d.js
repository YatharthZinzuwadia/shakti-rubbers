// The home hero: a 3D catalogue carousel of the six product families, each a light lathe model (a few thousand
// triangles), standing on a turning ring. It moves on its own: the ring turns slowly, the front piece spins on its
// axis, the expansion joint breathes. Scroll turns the ring, drag flicks it with momentum and it snaps to the
// nearest piece; arrow buttons and keys step it. The front piece's index is reported to the page (onFront).
// Renders only while on screen and the tab is visible; pixel ratio capped (1.5 on touch); reduced motion: no
// auto turn, stepping still works.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, LatheGeometry, TorusGeometry, Vector2, DirectionalLight,
  HemisphereLight, PMREMGenerator, ACESFilmicToneMapping, SRGBColorSpace, MeshPhysicalMaterial, MeshStandardMaterial,
  CircleGeometry, MeshBasicMaterial, CanvasTexture, MathUtils,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

const V = (pts) => pts.map(([r, y]) => new Vector2(r, y))
const lathe = (pts, mat, seg = 64) => new Mesh(new LatheGeometry(V(pts), seg), mat)

function materials() {
  return {
    rubber: new MeshPhysicalMaterial({ color: 0x17181a, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4, sheen: 0.5, sheenColor: 0x4a5566 }),
    zinc: new MeshStandardMaterial({ color: 0xc3c8ce, roughness: 0.3, metalness: 0.95 }),
    brass: new MeshStandardMaterial({ color: 0xc9a24f, roughness: 0.3, metalness: 1 }),
    signal: new MeshPhysicalMaterial({ color: 0xd8582c, roughness: 0.45, clearcoat: 0.4 }),
    ptfe: new MeshPhysicalMaterial({ color: 0xe9e6df, roughness: 0.42, clearcoat: 0.2 }),
  }
}

// each model about 1 unit across, standing on its axis (Y)
function arches(r0, h, y0, len, n, steps = 14) {
  const pts = []
  const w = len / n
  for (let a = 0; a < n; a++) for (let k = a ? 1 : 0; k <= steps; k++) { const t = k / steps; pts.push([r0 + (h * (1 - Math.cos(2 * Math.PI * t))) / 2, y0 + a * w + t * w]) }
  return pts
}
const models = {
  joint(m) { // double-arch expansion joint between galvanised flanges
    const g = new Group()
    const body = lathe([[0.3, -0.3], [0.36, -0.3], ...arches(0.36, 0.1, -0.26, 0.52, 2), [0.36, 0.3], [0.3, 0.3]], m.rubber, 72)
    g.add(body)
    for (const s of [-1, 1]) {
      const f = lathe([[0.3, s * 0.3], [0.52, s * 0.3], [0.52, s * 0.38], [0.3, s * 0.38], [0.3, s * 0.3]], m.zinc, 64)
      g.add(f)
      for (let b = 0; b < 12; b++) { const a = (b / 12) * Math.PI * 2; const bolt = new Mesh(new LatheGeometry(V([[0, 0], [0.028, 0], [0.028, 0.05], [0, 0.05]]), 6), m.zinc); bolt.position.set(Math.sin(a) * 0.45, s * 0.38 + (s > 0 ? 0 : -0.05), Math.cos(a) * 0.45); g.add(bolt) }
    }
    g.userData.body = body
    return g
  },
  sleeve(m) { // butterfly valve sleeve: a short rubber ring with a lip each side
    return lathe([[0.36, -0.2], [0.5, -0.2], [0.5, -0.16], [0.44, -0.14], [0.44, 0.14], [0.5, 0.16], [0.5, 0.2], [0.36, 0.2], [0.34, 0], [0.36, -0.2]], m.rubber, 72)
  },
  diaphragm(m) { // a moulded diaphragm: flat rim, rolling convolution, dome, metal insert
    const g = new Group()
    g.add(lathe([[0.001, 0.12], [0.18, 0.1], [0.3, 0.02], [0.36, -0.04], [0.42, 0.0], [0.5, 0.0], [0.5, -0.03], [0.42, -0.03], [0.36, -0.07], [0.3, -0.01], [0.18, 0.07], [0.001, 0.09]], m.rubber, 72))
    g.add(lathe([[0.001, 0.14], [0.08, 0.135], [0.08, 0.11], [0.001, 0.11]], m.zinc, 24))
    return g
  },
  seal(m) { // an O-ring and a gasket ring in the signal orange
    const g = new Group()
    const o = new Mesh(new TorusGeometry(0.36, 0.08, 24, 72), m.rubber); o.rotation.x = Math.PI / 2
    const ring = lathe([[0.2, -0.04], [0.28, -0.04], [0.28, 0.04], [0.2, 0.04], [0.2, -0.04]], m.signal, 64)
    g.add(o, ring)
    return g
  },
  bearing(m) { // cutless bearing: brass shell, fluted rubber lining
    const g = new Group()
    g.add(lathe([[0.36, -0.42], [0.42, -0.42], [0.42, 0.42], [0.36, 0.42], [0.36, -0.42]], m.brass, 64))
    const flutes = []
    for (let k = 0; k <= 48; k++) { const t = k / 48; flutes.push([0.3 + 0.025 * Math.cos(t * Math.PI * 16) * 0, -0.42 + t * 0.84]) }
    const lining = new Mesh(new LatheGeometry(V([[0.36, -0.42], [0.28, -0.42], [0.28, 0.42], [0.36, 0.42]]), 12), m.rubber)
    g.add(lining)
    return g
  },
  hose(m) { // a ribbed hose length on a coil of sheet
    const g = new Group()
    const pts = []
    for (let k = 0; k <= 60; k++) { const t = k / 60; pts.push([0.2 + 0.018 * Math.max(0, Math.sin(t * Math.PI * 20)), -0.45 + t * 0.9]) }
    g.add(lathe([[0.14, -0.45], ...pts, [0.14, 0.45]], m.rubber, 48))
    const roll = lathe([[0.1, -0.22], [0.48, -0.22], [0.48, 0.22], [0.1, 0.22], [0.1, -0.22]], m.ptfe, 64)
    roll.rotation.z = Math.PI / 2; roll.position.set(0, -0.2, 0); roll.scale.setScalar(0.7)
    g.add(roll)
    return g
  },
}
// family order matches products.js: expansion-joints, valve-parts, diaphragms, seals, bearings, sheets
const ORDER = ['joint', 'sleeve', 'diaphragm', 'seal', 'bearing', 'hose']
// how each piece is best seen: tilt toward the camera
const TILT = { joint: [0, 0, Math.PI / 2], sleeve: [1.05, 0, 0], diaphragm: [0.95, 0, 0], seal: [1.0, 0, 0], bearing: [0.35, 0, Math.PI / 2], hose: [0.2, 0, 0.35] }

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d'), grd = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grd.addColorStop(0, 'rgba(255,106,61,0.55)'); grd.addColorStop(0.45, 'rgba(255,106,61,0.12)'); grd.addColorStop(1, 'rgba(255,106,61,0)')
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128)
  return new CanvasTexture(c)
}

export function mountCarousel(frame, { onFront, onTap, poster = false } = {}) {
  const coarse = matchMedia('(pointer: coarse)').matches
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  let renderer
  try { renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: poster }) } catch (e) { frame.dataset.productError = 'webgl'; return null }
  let broken = false
  renderer.debug.onShaderError = () => { broken = true }
  const canvas = renderer.domElement
  canvas.setAttribute('aria-hidden', 'true')
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.15
  renderer.setClearColor(0, 0)
  renderer.setPixelRatio(poster ? 2 : Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2))

  const scene = new Scene()
  scene.environment = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.6
  const key = new DirectionalLight(0xfff3e6, 2.2); key.position.set(-3, 5, 5)
  const rim = new DirectionalLight(0xcfdcff, 2.4); rim.position.set(4, 3, -5)
  const kick = new DirectionalLight(0xff7a45, 1.6); kick.position.set(-5, -1, -3)
  scene.add(key, rim, kick, new HemisphereLight(0xffffff, 0x101216, 0.35))

  const m = materials()
  const N = ORDER.length, R = 2.1 // ring radius
  const ring = new Group()
  scene.add(ring)
  const items = ORDER.map((id, i) => {
    const holder = new Group(), spin = new Group(), model = models[id](m)
    model.rotation.set(...TILT[id])
    spin.add(model); holder.add(spin)
    const a = (i / N) * Math.PI * 2
    holder.position.set(Math.sin(a) * R, 0, Math.cos(a) * R)
    ring.add(holder)
    return { holder, spin, model, id }
  })
  // a soft signal-orange glow on the floor under the front piece
  const glow = new Mesh(new CircleGeometry(1.1, 48), new MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false }))
  glow.rotation.x = -Math.PI / 2; glow.position.set(0, -0.62, R)
  scene.add(glow)

  const camera = new PerspectiveCamera(30, 1, 0.1, 100)
  function frameCamera(aspect) {
    // the front piece fills about half the stage height; the side pieces stay in view on wide stages
    const d = aspect < 1 ? 8.4 : 6
    camera.position.set(0, 1.25, R + d)
    camera.lookAt(0, -0.05, R - 0.6)
  }

  let w = 0, h = 0
  function resize() {
    const r = frame.getBoundingClientRect()
    if (!r.width || !r.height || (Math.round(r.width) === w && Math.round(r.height) === h)) return
    w = Math.round(r.width); h = Math.round(r.height)
    renderer.setSize(w, h, false)
    camera.aspect = w / h; camera.updateProjectionMatrix()
    frameCamera(w / h)
    want()
  }

  // ---------------------------------------------------------------- motion
  // pos is the ring's position in items (0 = family 0 in front). It eases toward target; a drag sets it directly
  // with momentum; idle, the target creeps forward on its own and snaps to whole items when it stops.
  const S = { pos: 0, target: 0, vel: 0, t: 0, scroll: 0 }
  let paused = false, downX = 0, downT = 0, dragging = false, lastX = 0, lastT = 0, raf = 0, visible = true, last = 0, front = -1, idleAt = performance.now()
  const still = () => calm.matches || paused
  const auto = () => !still() && !dragging && performance.now() - idleAt > 4200
  function step(now) {
    raf = 0
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016)
    last = now
    S.t += dt
    if (!dragging) {
      if (Math.abs(S.vel) > 0.01) { S.target += S.vel * dt; S.vel *= Math.pow(0.02, dt) } else if (S.vel) { S.vel = 0; S.target = Math.round(S.target) }
      if (auto()) { S.target = Math.round(S.target) + 1; idleAt = performance.now() } // a step to the next family every four seconds
    }
    const goal = S.target + S.scroll
    S.pos += (goal - S.pos) * (1 - Math.exp(-dt * (dragging ? 30 : 5)))
    ring.rotation.y = -(S.pos / N) * Math.PI * 2
    items.forEach((it, i) => {
      // how close this piece is to the front (1 in front, 0 at the back)
      let d = ((i - S.pos) % N + N) % N; if (d > N / 2) d -= N
      const near = Math.max(0, 1 - Math.abs(d) / 1.4)
      it.holder.rotation.y = -ring.rotation.y // keep facing the camera
      it.spin.rotation.y += dt * (0.25 + near * 0.55) * (still() ? 0 : 1)
      const s = 0.5 + near * 0.8
      it.holder.scale.setScalar(s)
      it.holder.position.y = near * 0.22 + Math.sin(S.t * 1.2 + i) * 0.03 * (still() ? 0 : 1)
      if (it.model.userData.body) { const b = 1 + Math.sin(S.t * 2.4) * 0.035 * near; it.model.userData.body.scale.set(b, 1 / b, b) }
    })
    renderer.render(scene, camera)
    if (broken) return fail()
    if (frame.dataset.productState !== 'live') frame.dataset.productState = 'live'
    const f = ((Math.round(S.pos) % N) + N) % N
    if (f !== front) { front = f; onFront && onFront(f) }
    if (visible && !poster) want()
  }
  function want() { if (!raf && visible && !broken) raf = requestAnimationFrame(step) }
  function fail() {
    frame.dataset.productError = 'shader'; frame.dataset.productState = 'poster'; canvas.remove()
    try { renderer.dispose(); renderer.forceContextLoss() } catch (e) { /* gone */ }
  }

  // drag (horizontal; vertical drags still scroll the page: touch-action pan-y)
  frame.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('a, button')) return
    dragging = true; downX = lastX = e.clientX; downT = performance.now(); lastT = performance.now(); S.vel = 0; S.target = S.pos - S.scroll
    frame.classList.add('is-dragging')
  })
  addEventListener('pointermove', (e) => {
    if (!dragging) return
    const now = performance.now(), dx = (lastX - e.clientX) / Math.max(260, w * 0.32)
    S.target += dx
    S.vel = dx / Math.max(0.008, (now - lastT) / 1000)
    lastX = e.clientX; lastT = now
  }, { passive: true })
  const up = () => {
    if (!dragging) return
    dragging = false; idleAt = performance.now()
    frame.classList.remove('is-dragging')
    // a tap (no travel) on the stage opens the front family
    if (Math.abs(lastX - downX) < 6 && performance.now() - downT < 350) { S.vel = 0; S.target = Math.round(S.target); onTap && onTap(front); return }
    if (performance.now() - lastT > 90) S.vel = 0
    if (!S.vel) S.target = Math.round(S.target)
  }
  addEventListener('pointerup', up); addEventListener('pointercancel', up)
  // scroll through the hero turns the ring by up to one and a half families
  const hero = frame.closest('section')
  addEventListener('scroll', () => { const r = hero.getBoundingClientRect(); S.scroll = calm.matches ? 0 : MathUtils.clamp(-r.top / r.height, 0, 1) * 1.5; want() }, { passive: true })

  new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; if (visible) { last = 0; want() } }).observe(frame)
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible) { last = 0; want() } })
  new ResizeObserver(resize).observe(frame)

  frame.prepend(canvas)
  resize()
  step(performance.now())
  const go = (k) => { S.vel = 0; S.target = Math.round(S.target) + k; idleAt = performance.now(); want() }
  return {
    next: () => go(1), prev: () => go(-1),
    to: (i) => { const cur = Math.round(S.pos - S.scroll); let d = ((i - cur) % N + N) % N; if (d > N / 2) d -= N; go(0); S.target += d },
    pause: (p) => { paused = p; idleAt = performance.now(); want() },
    dataURL: () => canvas.toDataURL('image/png'),
  }
}
