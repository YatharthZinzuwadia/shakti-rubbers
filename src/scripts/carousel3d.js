// The home hero: a 3D showcase of the six product families, one big piece at a time.
// Each change of family is an "agentic build": the piece breaks into a swarm of particles, the swarm streams
// across and assembles the next piece from the bottom up, layer by layer, and the solid piece appears as the
// swarm settles (like a joint built up on the mandrel). On first load the swarm assembles the joint out of a
// scattered cloud. Between changes the piece turns on its own, a ring of dust orbits it, and the showcase moves
// on by itself every few seconds (the "auto scroll"). Drag spins the piece with momentum, scroll turns and lifts
// it, buttons and arrow keys step families, a tap opens the family (onTap). Renders only while on screen;
// pixel ratio capped; reduced motion: no swarm, no auto turn, families swap with a fade.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, LatheGeometry, TorusGeometry, CylinderGeometry, Vector2,
  Vector3, DirectionalLight, HemisphereLight, PMREMGenerator, ACESFilmicToneMapping, SRGBColorSpace,
  MeshPhysicalMaterial, MeshStandardMaterial, CircleGeometry, MeshBasicMaterial, CanvasTexture, RepeatWrapping,
  BufferGeometry, BufferAttribute, Points, PointsMaterial, AdditiveBlending, MathUtils, Box3,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js'
import { calmQuery } from './motion-pref.js'

// ---------------------------------------------------------------- geometry helpers
// round every corner of a closed profile with a small arc, so the lathed edges catch a highlight (no knife edges)
function fillet(pts, r = 0.012, n = 3) {
  const out = []
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], a = pts[i - 1], b = pts[i + 1]
    if (!a || !b) { out.push(p); continue }
    const da = Math.hypot(a[0] - p[0], a[1] - p[1]), db = Math.hypot(b[0] - p[0], b[1] - p[1])
    const ua = [(a[0] - p[0]) / da, (a[1] - p[1]) / da], ub = [(b[0] - p[0]) / db, (b[1] - p[1]) / db]
    if (Math.abs(ua[0] * ub[0] + ua[1] * ub[1]) > 0.97) { out.push(p); continue } // nearly straight: no corner
    const rr = Math.min(r, da / 2.2, db / 2.2)
    const p0 = [p[0] + ua[0] * rr, p[1] + ua[1] * rr], p1 = [p[0] + ub[0] * rr, p[1] + ub[1] * rr]
    for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; out.push([u * u * p0[0] + 2 * u * t * p[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * p[1] + t * t * p1[1]]) }
  }
  return out.map(([x, y]) => new Vector2(Math.max(0.0005, x), y))
}
const lathe = (pts, mat, seg = 128, r) => new Mesh(new LatheGeometry(fillet(pts, r), seg), mat)
function arches(r0, h, y0, len, n, steps = 20) {
  const pts = []
  const w = len / n
  for (let a = 0; a < n; a++) for (let k = a ? 1 : 0; k <= steps; k++) { const t = k / steps; pts.push([r0 + (h * (1 - Math.cos(2 * Math.PI * t))) / 2, y0 + a * w + t * w]) }
  return pts
}
// a ring of bolts or holes around an axis
function boltRing(g, mat, n, rad, y, h, r = 0.026) {
  const geo = new CylinderGeometry(r, r, h, 6)
  for (let b = 0; b < n; b++) {
    const a = ((b + 0.5) / n) * Math.PI * 2
    const bolt = new Mesh(geo, mat); bolt.position.set(Math.sin(a) * rad, y, Math.cos(a) * rad); bolt.rotation.y = a
    g.add(bolt)
  }
}

// rubber gets a fine moulded grain (a noise roughness map), so it reads as rubber, not plastic
function grain() {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d'), d = g.createImageData(128, 128)
  for (let i = 0; i < d.data.length; i += 4) { const v = 150 + Math.random() * 90; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255 }
  g.putImageData(d, 0, 0)
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(6, 3)
  return t
}
function materials(rough) {
  // one set per piece, so each piece can fade on its own while the swarm builds it
  return {
    rubber: new MeshPhysicalMaterial({ color: 0x1a1b1e, roughness: 0.55, roughnessMap: rough, clearcoat: 0.35, clearcoatRoughness: 0.35, sheen: 0.6, sheenColor: 0x56657a, sheenRoughness: 0.5 }),
    zinc: new MeshStandardMaterial({ color: 0xc9ced4, roughness: 0.26, metalness: 0.95 }),
    brass: new MeshStandardMaterial({ color: 0xcfa654, roughness: 0.28, metalness: 1 }),
    signal: new MeshPhysicalMaterial({ color: 0xe0602f, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 }),
    ptfe: new MeshPhysicalMaterial({ color: 0xeceae4, roughness: 0.38, clearcoat: 0.25 }),
  }
}

// each piece about 1 unit tall, standing on its axis (Y); `body` breathes
const models = {
  joint(m) { // double-arch expansion joint between galvanised flanges, bolted, with the orange band
    const g = new Group()
    const body = lathe([[0.3, -0.31], [0.37, -0.31], ...arches(0.37, 0.11, -0.27, 0.54, 2), [0.37, 0.31], [0.3, 0.31]], m.rubber)
    g.add(body)
    g.add(lathe([[0.372, -0.012], [0.392, -0.012], [0.392, 0.012], [0.372, 0.012]], m.signal, 128, 0.004))
    for (const s of [-1, 1]) {
      g.add(lathe([[0.3, s * 0.31], [0.54, s * 0.31], [0.54, s * 0.39], [0.3, s * 0.39]], m.zinc, 128, 0.01))
      boltRing(g, m.zinc, 12, 0.47, s * 0.35 + s * 0.035, 0.1, 0.02)
      boltRing(g, m.zinc, 12, 0.47, s * 0.39 + s * 0.012, 0.024, 0.036) // nuts on the outer face
    }
    g.userData.body = body
    return g
  },
  sleeve(m) { // butterfly valve sleeve: a rubber ring with moulded lips and two stem holes' bosses
    const g = new Group()
    g.add(lathe([[0.36, -0.2], [0.52, -0.2], [0.52, -0.155], [0.46, -0.14], [0.46, 0.14], [0.52, 0.155], [0.52, 0.2], [0.36, 0.2], [0.34, 0.1], [0.34, -0.1]], m.rubber))
    for (const s of [-1, 1]) { const boss = new Mesh(new CylinderGeometry(0.05, 0.05, 0.05, 24), m.rubber); boss.rotation.z = Math.PI / 2; boss.position.set(s * 0.47, 0, 0); g.add(boss) }
    g.add(lathe([[0.339, -0.004], [0.345, -0.004], [0.345, 0.004], [0.339, 0.004]], m.signal, 128, 0.002))
    return g
  },
  diaphragm(m) { // moulded diaphragm: bolted rim, rolling convolution, dome, metal insert with a stud
    const g = new Group()
    g.add(lathe([[0.001, 0.13], [0.16, 0.115], [0.28, 0.04], [0.35, -0.05], [0.41, -0.005], [0.52, -0.005], [0.52, -0.035], [0.41, -0.035], [0.35, -0.085], [0.28, 0.0], [0.16, 0.085], [0.001, 0.1]], m.rubber))
    g.add(lathe([[0.001, 0.16], [0.1, 0.155], [0.1, 0.12], [0.001, 0.12]], m.zinc, 64, 0.008))
    g.add(lathe([[0.001, 0.3], [0.022, 0.3], [0.022, 0.15], [0.001, 0.15]], m.zinc, 24, 0.004))
    boltRing(g, m.zinc, 10, 0.47, -0.02, 0.04, 0.02)
    return g
  },
  seal(m) { // an O-ring around an orange gasket, a music-note seal profile between
    const g = new Group()
    const o = new Mesh(new TorusGeometry(0.4, 0.075, 40, 128), m.rubber); o.rotation.x = Math.PI / 2
    g.add(o)
    g.add(lathe([[0.17, -0.04], [0.29, -0.04], [0.29, 0.04], [0.17, 0.04]], m.signal, 128, 0.012))
    g.add(lathe([[0.08, -0.03], [0.13, -0.03], [0.15, 0.0], [0.13, 0.03], [0.08, 0.03], [0.09, 0.0]], m.rubber, 96, 0.006))
    boltRing(g, m.signal, 8, 0.23, 0, 0.09, 0.015)
    return g
  },
  bearing(m) { // cutless bearing: brass shell, fluted rubber lining (lathe of a star-shaped bore)
    const g = new Group()
    g.add(lathe([[0.38, -0.42], [0.44, -0.42], [0.44, 0.42], [0.38, 0.42]], m.brass, 128, 0.012))
    g.add(lathe([[0.3, -0.42], [0.38, -0.42], [0.38, 0.42], [0.3, 0.42]], m.rubber, 128, 0.008))
    // the water grooves: thin brass-dark bars along the bore
    const bar = new CylinderGeometry(0.02, 0.02, 0.84, 8)
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; const b = new Mesh(bar, m.rubber); b.position.set(Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3); g.add(b) }
    return g
  },
  hose(m) { // a ribbed hose on a roll of sheet
    const g = new Group()
    const pts = []
    for (let k = 0; k <= 120; k++) { const t = k / 120; pts.push([0.19 + 0.02 * Math.pow(Math.abs(Math.sin(t * Math.PI * 18)), 0.6), -0.46 + t * 0.92]) }
    g.add(new Mesh(new LatheGeometry([new Vector2(0.14, -0.46), ...pts.map(([x, y]) => new Vector2(x, y)), new Vector2(0.14, 0.46)], 96), m.rubber))
    const roll = lathe([[0.1, -0.24], [0.5, -0.24], [0.5, 0.24], [0.1, 0.24]], m.ptfe, 128, 0.02)
    roll.rotation.z = Math.PI / 2; roll.position.set(0, -0.22, 0); roll.scale.setScalar(0.7)
    g.add(roll)
    return g
  },
}
// family order matches products.js: expansion-joints, valve-parts, diaphragms, seals, bearings, sheets
const ORDER = ['joint', 'sleeve', 'diaphragm', 'seal', 'bearing', 'hose']
// how each piece is best seen
const TILT = { joint: [0.12, 0, Math.PI / 2], sleeve: [1.0, 0, 0], diaphragm: [0.9, 0, 0], seal: [1.0, 0, 0], bearing: [0.3, 0, Math.PI / 2], hose: [0.25, 0, 0.35] }

function radial(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d'), grd = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [o, col] of stops) grd.addColorStop(o, col)
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128)
  return new CanvasTexture(c)
}

// sample points over a piece's surfaces (in the piece's own space), area-weighted across its meshes
function sample(model, n) {
  model.updateMatrixWorld(true)
  const meshes = []
  model.traverse((o) => { if (o.isMesh) meshes.push(o) })
  const samplers = meshes.map((me) => { const s = new MeshSurfaceSampler(me).build(); return { me, s, area: s.distribution[s.distribution.length - 1] } })
  const total = samplers.reduce((a, b) => a + b.area, 0)
  const out = new Float32Array(n * 3), v = new Vector3(), inv = model.matrixWorld.clone().invert()
  let i = 0
  for (const { me, s, area } of samplers) {
    const k = samplers[samplers.length - 1].me === me ? n - i : Math.round((area / total) * n)
    for (let j = 0; j < k && i < n; j++, i++) {
      s.sample(v); v.applyMatrix4(me.matrixWorld).applyMatrix4(inv)
      out.set([v.x, v.y, v.z], i * 3)
    }
  }
  return out
}

export function mountCarousel(frame, { onFront, onTick, onTap, poster = false } = {}) {
  const coarse = matchMedia('(pointer: coarse)').matches
  const calm = calmQuery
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
  scene.environmentIntensity = 0.65
  const key = new DirectionalLight(0xfff3e6, 2.4); key.position.set(-3, 5, 5)
  const rim = new DirectionalLight(0xcfdcff, 2.8); rim.position.set(4, 3, -5)
  const kick = new DirectionalLight(0xff7a45, 0.9); kick.position.set(-5, -1, -3)
  scene.add(key, rim, kick, new HemisphereLight(0xffffff, 0x101216, 0.35))

  // the pieces: all built once, one shown at a time; each with its own materials so it can fade
  const rough = grain()
  const stage = new Group() // turned by drag, scroll and the idle spin
  scene.add(stage)
  const P = coarse ? 4200 : 7000 // swarm size
  const pieces = ORDER.map((id) => {
    const m = materials(rough)
    const model = models[id](m)
    model.rotation.set(...TILT[id])
    const wrap = new Group(); wrap.add(model)
    // centre and size every piece to the same height so the swarm builds them at one scale
    const box = new Box3().setFromObject(wrap), size = box.getSize(new Vector3()), c = box.getCenter(new Vector3())
    const k = 1.15 / Math.max(size.x, size.y, size.z)
    model.position.sub(c); wrap.scale.setScalar(k)
    wrap.visible = false
    stage.add(wrap)
    const mats = Object.values(m)
    return { id, wrap, model, mats, pts: null }
  })
  const pointsOf = (i) => {
    const pc = pieces[i]
    if (!pc.pts) { pc.wrap.updateMatrixWorld(true); const local = sample(pc.model, P); const v = new Vector3(); for (let j = 0; j < P; j++) { v.fromArray(local, j * 3).applyMatrix4(pc.model.matrix).multiplyScalar(pc.wrap.scale.x); local.set([v.x, v.y, v.z], j * 3) } pc.pts = local }
    return pc.pts
  }
  const setOpacity = (pc, o) => {
    pc.wrap.visible = o > 0.001
    for (const mt of pc.mats) { const t = o < 0.999; if (mt.transparent !== t) { mt.transparent = t; mt.needsUpdate = true } mt.opacity = o; mt.depthWrite = !t || o > 0.6 }
  }

  // the swarm: one Points cloud; positions are tweened in JS between surface samples (a few thousand points)
  const dot = radial([[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']])
  const sg = new BufferGeometry()
  const pos = new Float32Array(P * 3), col = new Float32Array(P * 3)
  const from = new Float32Array(P * 3), to = new Float32Array(P * 3), delay = new Float32Array(P), seed = new Float32Array(P)
  for (let j = 0; j < P; j++) {
    seed[j] = Math.random()
    const hot = Math.random() < 0.22 // about a fifth of the swarm in signal orange, the rest warm steel
    col.set(hot ? [1, 0.42, 0.24] : [0.78, 0.82, 0.88], j * 3)
  }
  sg.setAttribute('position', new BufferAttribute(pos, 3))
  sg.setAttribute('color', new BufferAttribute(col, 3))
  const swarmMat = new PointsMaterial({ size: coarse ? 0.026 : 0.022, map: dot, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending })
  const swarm = new Points(sg, swarmMat)
  swarm.frustumCulled = false
  stage.add(swarm)

  // dust: a slow ring of motes orbiting the piece, always on (the showcase never looks still)
  const D = coarse ? 260 : 420
  const dg = new BufferGeometry(), dpos = new Float32Array(D * 3)
  for (let j = 0; j < D; j++) { const a = Math.random() * Math.PI * 2, r = 0.85 + Math.random() * 0.55, y = (Math.random() - 0.5) * 0.5 * (1.4 - r + 0.6); dpos.set([Math.sin(a) * r, y, Math.cos(a) * r], j * 3) }
  dg.setAttribute('position', new BufferAttribute(dpos, 3))
  const dust = new Points(dg, new PointsMaterial({ size: 0.012, map: dot, color: 0xffa27f, transparent: true, opacity: 0.5, depthWrite: false, blending: AdditiveBlending }))
  dust.rotation.z = 0.18
  scene.add(dust)

  // the glow on the floor under the piece
  const glow = new Mesh(new CircleGeometry(1.15, 48), new MeshBasicMaterial({ map: radial([[0, 'rgba(255,106,61,0.5)'], [0.45, 'rgba(255,106,61,0.1)'], [1, 'rgba(255,106,61,0)']]), transparent: true, depthWrite: false }))
  glow.rotation.x = -Math.PI / 2; glow.position.y = -0.78
  scene.add(glow)

  const camera = new PerspectiveCamera(30, 1, 0.1, 100)
  function frameCamera(aspect) {
    // fill about two thirds of the frame's shorter side, whatever its shape
    const d = 4.1 / Math.min(1, aspect)
    camera.position.set(0, 0.5, d)
    camera.lookAt(0, -0.02, 0)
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

  // ---------------------------------------------------------------- the build (a change of family)
  // phase 0-0.22: the old piece fades and the swarm appears on its surface; 0.22-0.82: the swarm streams to the
  // new piece's surface, bottom points first (built up in layers) with a swirl; 0.7-1: the new piece fades in
  // and the swarm fades out. Duration 1.9 s (2.6 s for the first build out of a scattered cloud).
  const B = { t: 1, dur: 1.9, a: -1, b: 0 }
  let cur = 0
  function build(next, first = false) {
    next = ((next % ORDER.length) + ORDER.length) % ORDER.length
    if (next === cur && !first) return
    const a = first ? -1 : cur
    cur = next
    onFront && onFront(cur)
    if (calm.matches || poster) { pieces.forEach((pc, i) => setOpacity(pc, i === cur ? 1 : 0)); B.t = 1; want(); return }
    const src = a < 0 ? null : (B.t < 1 ? pos.slice() : pointsOf(a)), dst = pointsOf(cur)
    let minY = Infinity, maxY = -Infinity
    for (let j = 0; j < P; j++) { const y = dst[j * 3 + 1]; if (y < minY) minY = y; if (y > maxY) maxY = y }
    for (let j = 0; j < P; j++) {
      if (src) from.set(src.subarray(j * 3, j * 3 + 3), j * 3)
      else { const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, r = 2.2 + Math.random() * 2.4, s = Math.sqrt(1 - u * u); from.set([Math.cos(th) * s * r, u * r * 0.6, Math.sin(th) * s * r], j * 3) }
      to.set(dst.subarray(j * 3, j * 3 + 3), j * 3)
      delay[j] = 0.55 * (dst[j * 3 + 1] - minY) / (maxY - minY || 1) + 0.12 * seed[j] // bottom layers first
    }
    B.a = a; B.b = cur; B.t = 0; B.dur = first ? 2.6 : 1.9
    want()
  }
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
  function stepBuild(dt) {
    if (B.t >= 1) return
    B.t = Math.min(1, B.t + dt / B.dur)
    const t = B.t
    // swarm travel window per point: [0.18 + delay*0.55, +0.38]
    for (let j = 0; j < P; j++) {
      const k = MathUtils.clamp((t - 0.16 - delay[j] * 0.62) / 0.36, 0, 1), e = ease(k)
      const i3 = j * 3, sw = Math.sin(k * Math.PI) // swirl strongest mid-flight
      const ang = sw * (1.1 + seed[j]) * 1.2, ca = Math.cos(ang), sa = Math.sin(ang)
      const x = from[i3] + (to[i3] - from[i3]) * e, y = from[i3 + 1] + (to[i3 + 1] - from[i3 + 1]) * e, z = from[i3 + 2] + (to[i3 + 2] - from[i3 + 2]) * e
      pos[i3] = x * ca - z * sa; pos[i3 + 1] = y + sw * 0.16 * (seed[j] - 0.3); pos[i3 + 2] = x * sa + z * ca
    }
    sg.attributes.position.needsUpdate = true
    swarmMat.opacity = Math.min(1, t / 0.12) * (1 - MathUtils.smoothstep(t, 0.82, 1))
    if (B.a >= 0) setOpacity(pieces[B.a], 1 - MathUtils.smoothstep(t, 0, 0.2))
    setOpacity(pieces[B.b], MathUtils.smoothstep(t, 0.68, 0.98))
    if (t >= 1) { shownAt = performance.now(); pieces.forEach((pc, i) => { if (i !== cur) setOpacity(pc, 0) }); swarmMat.opacity = 0 }
  }

  // ---------------------------------------------------------------- motion
  const S = { yaw: -0.5, vel: 0, t: 0, scroll: 0, lift: 0 }
  let paused = false, dragging = false, downX = 0, downT = 0, lastX = 0, lastT = 0, raf = 0, visible = true, last = 0
  let shownAt = performance.now(), lastTick = 0
  const still = () => calm.matches || paused
  const HOLD = 5200 // ms each family stays before the showcase moves on
  function step(now) {
    raf = 0
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016)
    last = now
    S.t += dt
    if (!dragging) {
      S.yaw += S.vel * dt; S.vel *= Math.pow(0.08, dt) // momentum after a flick
      if (!still()) S.yaw += dt * 0.38 // the idle turn
      if (!still() && B.t >= 1 && visible && now - shownAt > HOLD) { shownAt = now; build(cur + 1) }
    }
    stage.rotation.y = S.yaw + S.scroll * 2.4
    stage.position.y = (still() ? 0 : Math.sin(S.t * 1.1) * 0.03) + S.scroll * 0.35
    stage.rotation.x = S.scroll * 0.35
    dust.rotation.y += dt * (still() ? 0 : 0.12)
    const pc = pieces[cur], body = pc.model.userData.body
    if (body && !still()) { const b = 1 + Math.sin(S.t * 2.4) * 0.03; body.scale.set(b, 1 / b, b) }
    stepBuild(dt)
    // the page's timer line: how far through its stay the piece in front is (0 while building or held)
    if (onTick) { const p = B.t < 1 || still() || dragging ? (B.t < 1 ? 0 : lastTick) : MathUtils.clamp((now - shownAt) / HOLD, 0, 1); if (Math.abs(p - lastTick) > 0.002 || (p === 0 && lastTick)) { lastTick = p; onTick(p) } }
    renderer.render(scene, camera)
    if (broken) return fail()
    if (frame.dataset.productState !== 'live') frame.dataset.productState = 'live'
    if (visible && !poster) want()
  }
  function want() { if (!raf && visible && !broken) raf = requestAnimationFrame(step) }
  function fail() {
    frame.dataset.productError = 'shader'; frame.dataset.productState = 'poster'; canvas.remove()
    try { renderer.dispose(); renderer.forceContextLoss() } catch (e) { /* gone */ }
  }

  // drag spins the piece (horizontal; vertical drags still scroll the page: touch-action pan-y)
  frame.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('a, button')) return
    dragging = true; downX = lastX = e.clientX; downT = lastT = performance.now(); S.vel = 0
    frame.classList.add('is-dragging')
  })
  addEventListener('pointermove', (e) => {
    if (!dragging) return
    const now = performance.now(), dx = (e.clientX - lastX) / Math.max(220, w * 0.28) * Math.PI
    S.yaw += dx
    S.vel = dx / Math.max(0.008, (now - lastT) / 1000)
    lastX = e.clientX; lastT = now
  }, { passive: true })
  const up = () => {
    if (!dragging) return
    dragging = false; shownAt = performance.now()
    frame.classList.remove('is-dragging')
    if (performance.now() - lastT > 90) S.vel = 0
    S.vel = MathUtils.clamp(S.vel, -9, 9)
    if (Math.abs(lastX - downX) < 6 && performance.now() - downT < 350) { S.vel = 0; onTap && onTap(cur) }
  }
  addEventListener('pointerup', up); addEventListener('pointercancel', up)
  // scrolling through the hero turns the piece and lifts it away
  const hero = frame.closest('section')
  addEventListener('scroll', () => { const r = hero.getBoundingClientRect(); S.scroll = calm.matches ? 0 : MathUtils.clamp(-r.top / r.height, 0, 1); want() }, { passive: true })

  new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; if (visible) { last = 0; shownAt = performance.now(); want() } }).observe(frame)
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible) { last = 0; want() } })
  new ResizeObserver(resize).observe(frame)

  frame.prepend(canvas)
  resize()
  build(0, true)
  if (poster) { S.yaw = -0.5; pieces.forEach((pc, i) => setOpacity(pc, i === 0 ? 1 : 0)) }
  step(performance.now())
  const go = (i) => { shownAt = performance.now(); build(i) }
  return {
    next: () => go(cur + 1), prev: () => go(cur - 1), to: (i) => go(i),
    pause: (p) => { paused = p; shownAt = performance.now(); want() },
    dataURL: () => canvas.toDataURL('image/png'),
  }
}
