// The home hero's product: a Shakti Rubbers expansion joint assembly, modelled in three.js at its real
// proportions (two double-arch rubber joints with split backing flanges, a centre spool, end flanges, bolts and
// four tie rods), lit like a studio shot and drawn on a transparent canvas over the page's own ground.
//
// Behaviour (pro polish + the design kit's product-render limits):
// - the poster still shows first; the live canvas fades in once the first frame is drawn
// - pointer parallax on desktop (yaw ±14°, pitch ±5°), drag to turn with inertia on every device
// - a slow idle sway on desktop only, with a pause button; nothing moves under reduced motion
// - renders only while something changes, stops off screen and in a hidden tab, pixel ratio capped at 2 (1.5 on touch)
// - ?poster renders one transparent frame for the build's poster image and exposes it as a data URL
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, LatheGeometry, CylinderGeometry, PlaneGeometry,
  Vector2, Vector3, Matrix4, Quaternion, MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial,
  CanvasTexture, DirectionalLight, HemisphereLight, PMREMGenerator, ACESFilmicToneMapping, SRGBColorSpace, RepeatWrapping,
  NoColorSpace, MathUtils,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// ---------------------------------------------------------------- dimensions (mm, a 300 NB assembly)
const BORE = 150 // inner radius of the rubber tube and the pipe
const BODY = 168 // outer radius of the joint body between the arches
const ARCH = 198 // outer radius at an arch's crown
const FLANGE = 235 // outer radius of every flange (rubber, steel, backing)
const BOLT_R = 214 // bolt circle radius
const SPOOL_R = 162 // outer radius of the centre spool pipe
const T_STEEL = 24 // steel flange thickness
const T_RUB = 20 // integral rubber flange thickness
const T_RING = 16 // split backing flange thickness
const BODY_L = 250 // rubber body length between the backing flanges (two arches)
const SPOOL_L = 110 // spool pipe length between its flanges
const BOLTS = 16 // bolt-circle positions; four of them carry the tie rods
const ROD_AT = [2, 6, 10, 14] // positions (of 16) that carry tie rods, 90° apart

// ---------------------------------------------------------------- the stack along the axis (lathe Y)
// Each entry: kind and length. The assembly is centred on 0 afterwards.
const STACK = [
  ['steel', T_STEEL], ['rubberFlange', T_RUB], ['ring', T_RING], ['body', BODY_L], ['ring', T_RING], ['rubberFlange', T_RUB],
  ['steel', T_STEEL], ['spool', SPOOL_L], ['steel', T_STEEL],
  ['rubberFlange', T_RUB], ['ring', T_RING], ['body', BODY_L], ['ring', T_RING], ['rubberFlange', T_RUB], ['steel', T_STEEL],
]
const LENGTH = STACK.reduce((n, [, l]) => n + l, 0)

// ---------------------------------------------------------------- small helpers
// A solid ring (a flange, a pipe) with crisp edges: each face is its own one-segment lathe, so the flat faces and
// the cylinders keep their own normals instead of being averaged round the corners.
function ring(r0, r1, y0, y1, seg = 128, phiStart = 0, phiLength = Math.PI * 2) {
  const face = (a, b) => new LatheGeometry([a, b], seg, phiStart, phiLength)
  return mergeGeometries([
    face(new Vector2(r1, y0), new Vector2(r1, y1)), // outer cylinder
    face(new Vector2(r1, y1), new Vector2(r0, y1)), // the +y face
    face(new Vector2(r0, y1), new Vector2(r0, y0)), // the bore
    face(new Vector2(r0, y0), new Vector2(r1, y0)), // the -y face
  ])
}

// A rubber body with two arches: the outer profile runs flat, rises into two rounded crowns with a short
// valley between them, and runs flat again. The bore is a separate face (below), so both keep clean normals.
function bodyProfile(y0) {
  const pts = []
  const straight = 18 // flat land at each end before the first arch
  const archW = (BODY_L - 2 * straight - 10) / 2 // two arches with a 10 mm valley between them
  const crown = (c) => { // a smooth crown centred at c: cosine bump from BODY to ARCH
    for (let i = 0; i <= 24; i++) {
      const t = i / 24
      const y = c - archW / 2 + t * archW
      const r = BODY + (ARCH - BODY) * Math.sin(Math.PI * t) ** 0.8
      pts.push(new Vector2(r, y0 + y))
    }
  }
  pts.push(new Vector2(BODY, y0), new Vector2(BODY, y0 + straight))
  crown(straight + archW / 2)
  crown(straight + archW + 10 + archW / 2)
  pts.push(new Vector2(BODY, y0 + BODY_L - straight), new Vector2(BODY, y0 + BODY_L))
  return { pts, archW, straight }
}

// Fine circumferential lines like the cloth-wrap marks on a vulcanised joint, as a bump map.
function wrapTexture() {
  const c = document.createElement('canvas')
  c.width = 8; c.height = 512
  const g = c.getContext('2d')
  for (let y = 0; y < 512; y++) {
    const v = 128 + Math.sin(y * 0.9) * 26 + (Math.random() - 0.5) * 40
    g.fillStyle = `rgb(${v},${v},${v})`
    g.fillRect(0, y, 8, 1)
  }
  const t = new CanvasTexture(c)
  t.wrapS = t.wrapT = RepeatWrapping
  t.colorSpace = NoColorSpace
  return t
}

// The orange label moulded onto every Shakti joint: name and town, drawn into a canvas texture.
function labelTexture() {
  const c = document.createElement('canvas')
  c.width = 512; c.height = 768
  const g = c.getContext('2d')
  g.fillStyle = '#d8582c'
  g.fillRect(0, 0, 512, 768)
  g.strokeStyle = '#1a1a1a'; g.lineWidth = 8
  g.strokeRect(26, 26, 460, 716)
  // text runs around the circumference, like the real labels
  g.save()
  g.translate(256, 384); g.rotate(-Math.PI / 2)
  g.fillStyle = '#141414'
  g.textAlign = 'center'; g.textBaseline = 'middle'
  g.font = '600 92px Archivo, Arial, sans-serif'
  g.fillText('SHAKTI RUBBERS', 0, -70, 680)
  g.font = '500 50px Archivo, Arial, sans-serif'
  g.fillText('AHMEDABAD \u00b7 INDIA', 0, 60, 680)
  g.fillRect(-300, 130, 600, 6)
  g.restore()
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

// A soft contact shadow under the assembly: an elliptical alpha falloff on a plane.
function shadowTexture() {
  const c = document.createElement('canvas')
  c.width = 512; c.height = 128
  const g = c.getContext('2d')
  const grd = g.createRadialGradient(256, 64, 4, 256, 64, 256)
  grd.addColorStop(0, 'rgba(38,32,24,0.34)')
  grd.addColorStop(0.5, 'rgba(38,32,24,0.12)')
  grd.addColorStop(1, 'rgba(38,32,24,0)')
  g.setTransform(1, 0, 0, 0.25, 0, 48)
  g.fillStyle = grd
  g.fillRect(0, -192, 512, 512)
  return new CanvasTexture(c)
}

// ---------------------------------------------------------------- the model
function buildModel(anisotropy) {
  const model = new Group() // built along Y, turned to lie along X below
  const bump = wrapTexture()
  bump.repeat.set(1, 6)

  const rubber = new MeshPhysicalMaterial({
    color: 0x1b1c1e, roughness: 0.58, metalness: 0, clearcoat: 0.22, clearcoatRoughness: 0.45,
    sheen: 0.35, sheenRoughness: 0.6, sheenColor: 0x3a4250, bumpMap: bump, bumpScale: 0.6,
  })
  const rubberFlat = new MeshPhysicalMaterial({ color: 0x1d1e20, roughness: 0.66, metalness: 0, clearcoat: 0.12, clearcoatRoughness: 0.6 })
  const paint = new MeshStandardMaterial({ color: 0x23262b, roughness: 0.42, metalness: 0.35 })
  const galv = new MeshStandardMaterial({ color: 0xb9bec4, roughness: 0.3, metalness: 0.95 })
  const steelDark = new MeshStandardMaterial({ color: 0x8d939a, roughness: 0.38, metalness: 0.9 })
  const labelMat = new MeshStandardMaterial({ map: labelTexture(), roughness: 0.55, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 })
  labelMat.map.anisotropy = anisotropy

  const joints = [] // y positions of flange-to-flange faces that get a bolt set
  let y = 0
  STACK.forEach(([kind, len], i) => {
    const y0 = y, y1 = y + len
    if (kind === 'steel') model.add(new Mesh(ring(BORE, FLANGE, y0, y1), paint))
    if (kind === 'rubberFlange') model.add(new Mesh(ring(BORE, FLANGE - 1, y0, y1), rubberFlat))
    if (kind === 'ring') {
      // split backing flange: two halves with a 3 mm gap, galvanised
      const half = (start) => new Mesh(ring(BODY + 6, FLANGE - 1, y0, y1, 64, start, Math.PI - 0.012), galv)
      model.add(half(Math.PI / 2 + 0.006), half(-Math.PI / 2 + 0.006))
      // the rubber tube runs on under the backing flange
      model.add(new Mesh(ring(BORE, BODY + 5.5, y0, y1, 96), rubberFlat))
    }
    if (kind === 'spool') model.add(new Mesh(ring(BORE, SPOOL_R, y0, y1), paint))
    if (kind === 'body') {
      const { pts, archW, straight } = bodyProfile(y0)
      model.add(new Mesh(new LatheGeometry(pts, 160), rubber))
      model.add(new Mesh(new LatheGeometry([new Vector2(BORE, y0 + BODY_L), new Vector2(BORE, y0)], 96), rubberFlat))
      // the label on the first arch's crown, facing the front (phi 0 is +Z)
      const lp = []
      const c = y0 + straight + archW / 2
      for (let k = 0; k <= 16; k++) {
        const t = 0.12 + (k / 16) * 0.76
        const yy = c - archW / 2 + t * archW
        const r = BODY + (ARCH - BODY) * Math.sin(Math.PI * t) ** 0.8 + 0.6
        lp.push(new Vector2(r, yy))
      }
      const label = new Mesh(new LatheGeometry(lp, 24, -0.15, 0.3), labelMat)
      model.add(label)
    }
    // a bolted face sits wherever a steel flange meets a rubber flange
    const next = STACK[i + 1]
    if (next && ((kind === 'steel' && next[0] === 'rubberFlange') || (kind === 'rubberFlange' && next[0] === 'steel'))) joints.push({ y: y1, dir: kind === 'steel' ? 1 : -1 })
    y = y1
  })

  // bolts: a hex head on the steel side, the shank through steel, rubber and backing flange, a nut and washer
  const grip = T_STEEL + T_RUB + T_RING
  const headG = new CylinderGeometry(15, 15, 12, 6)
  const nutG = new CylinderGeometry(15, 15, 14, 6)
  const washerG = new CylinderGeometry(19, 19, 3, 24)
  const shankG = new CylinderGeometry(8, 8, grip + 40, 12)
  const count = joints.length * (BOLTS - ROD_AT.length)
  const heads = new InstancedMesh(headG, galv, count)
  const nuts = new InstancedMesh(nutG, galv, count)
  const washers = new InstancedMesh(washerG, steelDark, count)
  const shanks = new InstancedMesh(shankG, steelDark, count)
  const m = new Matrix4(), q = new Quaternion(), s = new Vector3(1, 1, 1), p = new Vector3()
  const hexTurn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 6)
  let n = 0
  for (const j of joints) {
    // the steel face is at j.y; the head sits outside the steel, the nut outside the backing ring
    const steelOut = j.dir > 0 ? j.y - T_STEEL : j.y + T_STEEL
    const ringOut = j.dir > 0 ? j.y + T_RUB + T_RING : j.y - T_RUB - T_RING
    for (let b = 0; b < BOLTS; b++) {
      if (ROD_AT.includes(b)) continue
      const a = (b / BOLTS) * Math.PI * 2 + Math.PI / BOLTS
      const x = Math.sin(a) * BOLT_R, z = Math.cos(a) * BOLT_R
      q.copy(hexTurn)
      m.compose(p.set(x, steelOut - j.dir * 6, z), q, s); heads.setMatrixAt(n, m)
      m.compose(p.set(x, ringOut + j.dir * 1.5, z), q, s); washers.setMatrixAt(n, m)
      m.compose(p.set(x, ringOut + j.dir * 10, z), q, s); nuts.setMatrixAt(n, m)
      m.compose(p.set(x, (steelOut + ringOut) / 2 + j.dir * 8, z), q, s); shanks.setMatrixAt(n, m)
      n++
    }
  }
  model.add(heads, nuts, washers, shanks)

  // four tie rods through every flange, with double nuts and washers outside the end flanges
  const rodLen = LENGTH + 2 * 52
  const rodG = new CylinderGeometry(10, 10, rodLen, 16)
  const rodNutG = new CylinderGeometry(19, 19, 18, 6)
  const rods = new InstancedMesh(rodG, galv, ROD_AT.length)
  const rodNuts = new InstancedMesh(rodNutG, galv, ROD_AT.length * 4)
  const rodWashers = new InstancedMesh(new CylinderGeometry(24, 24, 4, 24), steelDark, ROD_AT.length * 2)
  ROD_AT.forEach((b, i) => {
    const a = (b / BOLTS) * Math.PI * 2 + Math.PI / BOLTS
    const x = Math.sin(a) * BOLT_R, z = Math.cos(a) * BOLT_R
    m.compose(p.set(x, LENGTH / 2, z), q.identity(), s); rods.setMatrixAt(i, m)
    const ends = [[-1, 0], [1, LENGTH]]
    ends.forEach(([d, yy], e) => {
      m.compose(p.set(x, yy + d * 2, z), q.identity(), s); rodWashers.setMatrixAt(i * 2 + e, m)
      m.compose(p.set(x, yy + d * 13, z), hexTurn, s); rodNuts.setMatrixAt(i * 4 + e * 2, m)
      m.compose(p.set(x, yy + d * 32, z), hexTurn, s); rodNuts.setMatrixAt(i * 4 + e * 2 + 1, m)
    })
  })
  model.add(rods, rodNuts, rodWashers)
  for (const im of [heads, nuts, washers, shanks, rods, rodNuts, rodWashers]) { im.instanceMatrix.needsUpdate = true; im.computeBoundingBox(); im.computeBoundingSphere() }

  // silhouette samples for framing: every rim edge and the tie-rod ends (in this group's own space)
  const samples = []
  let yy = 0
  for (const [kind, len] of STACK) {
    if (kind !== 'body' && kind !== 'spool') for (const ry of [yy, yy + len]) for (let k = 0; k < 48; k++) { const a = (k / 48) * Math.PI * 2; samples.push(new Vector3(Math.sin(a) * FLANGE, ry, Math.cos(a) * FLANGE)) }
    yy += len
  }
  ROD_AT.forEach((b) => {
    const a = (b / BOLTS) * Math.PI * 2 + Math.PI / BOLTS
    for (const ry of [-52, LENGTH + 52]) for (let k = 0; k < 12; k++) { const t = (k / 12) * Math.PI * 2; samples.push(new Vector3(Math.sin(a) * BOLT_R + Math.sin(t) * 19, ry, Math.cos(a) * BOLT_R + Math.cos(t) * 19)) }
  })

  // centre on the origin and lay the axis along X
  model.position.y = -LENGTH / 2
  const axis = new Group()
  axis.add(model)
  axis.rotation.z = -Math.PI / 2
  axis.userData = { inner: model, samples }
  return axis
}

// ---------------------------------------------------------------- mount
export function mountJoint(frame, { poster = false } = {}) {
  const coarse = matchMedia('(pointer: coarse)').matches
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  let renderer
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: poster, powerPreference: 'high-performance' })
  } catch (e) {
    frame.dataset.productError = 'webgl'
    return null
  }
  // A GPU that rejects one of the shaders draws nothing at all. three.js reports the failed compile or link here
  // (set before the environment map is built, which compiles shaders of its own); the frame then keeps its poster.
  let broken = false
  renderer.debug.onShaderError = () => { broken = true }
  const canvas = renderer.domElement
  canvas.setAttribute('aria-hidden', 'true')
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.setClearColor(0x000000, 0)
  renderer.setPixelRatio(poster ? 1 : Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2))

  const scene = new Scene()
  const pmrem = new PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.85
  const key = new DirectionalLight(0xffffff, 1.6)
  key.position.set(-600, 900, 900)
  const rim = new DirectionalLight(0xdfe7ff, 1.2)
  rim.position.set(700, 300, -800)
  scene.add(key, rim, new HemisphereLight(0xffffff, 0x3a3020, 0.35))

  const pivot = new Group() // yaw turns the assembly on the vertical axis, like a turntable
  const model = buildModel(renderer.capabilities.getMaxAnisotropy())
  pivot.add(model)
  scene.add(pivot)

  const shadow = new Mesh(new PlaneGeometry(LENGTH * 1.5, FLANGE * 1.6), new MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }))
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = -FLANGE - 28
  pivot.add(shadow) // the shadow turns with the assembly, so it stays under it at any yaw

  const camera = new PerspectiveCamera(16, 2, 10, 40000)
  // A wide stage shows the assembly nearly side on (its widest view). A tall phone stage looks down on it from
  // a higher three-quarter angle, so the joint runs corner to corner and fills the frame instead of a thin strip.
  // Stages in between blend smoothly from one view to the other.
  let BASE_YAW = MathUtils.degToRad(-16)
  let BASE_PITCH = MathUtils.degToRad(9)
  const viewFor = (aspect) => {
    const t = MathUtils.smoothstep(aspect, 0.9, 1.9) // 0 on a tall stage, 1 on a wide one
    BASE_YAW = MathUtils.degToRad(MathUtils.lerp(-46, -16, t))
    BASE_PITCH = MathUtils.degToRad(MathUtils.lerp(28, 9, t))
  }
  const FILL = 0.86 // the share of the frame the product's own bounds fill (the kit's `stage` place; the frame is 5% shorter than the kit's)

  // Place the camera on its orbit at the base view and pull it back until the assembly's projected bounds fill
  // FILL of the frame on the tighter side. Done once per size, at the base yaw, so turning never refits.
  const tmp = new Vector3()
  let dist = 3000
  function orbit(pitch) {
    camera.position.set(0, Math.sin(pitch) * dist, Math.cos(pitch) * dist)
    camera.lookAt(0, 0, 0)
  }
  // the projected silhouette (rims and rod ends) at the base view: half-width, half-height and centre, in NDC
  function bounds() {
    camera.updateMatrixWorld()
    const { inner, samples } = model.userData
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const p of samples) {
      tmp.copy(p).applyMatrix4(inner.matrixWorld).project(camera)
      if (tmp.x < x0) x0 = tmp.x; if (tmp.x > x1) x1 = tmp.x; if (tmp.y < y0) y0 = tmp.y; if (tmp.y > y1) y1 = tmp.y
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
      const b = bounds()
      if (Math.max(b.hw, b.hh) > FILL) lo = dist; else hi = dist
    }
    orbit(BASE_PITCH)
    // shift the projection so the silhouette sits in the middle of the frame (perspective makes it lopsided)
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

  // ---------------------------------------------------------------- motion state
  const state = { yaw: 0, pitch: 0, tYaw: 0, tPitch: 0, drag: 0, vel: 0, sway: 0, swayT: 0 }
  let paused = calm.matches || coarse
  let dragging = false, lastX = 0, lastT = 0, idleSince = performance.now()
  let raf = 0, visible = true, last = performance.now()

  function frameStep(now) {
    raf = 0
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    // inertia after a drag, decaying in about half a second
    if (!dragging && Math.abs(state.vel) > 0.0001) { state.drag += state.vel * dt; state.vel *= Math.pow(0.04, dt) }
    // the slow sway, only on a fine pointer, when idle for 2.5 s and not paused
    const swaying = !paused && !dragging && now - idleSince > 2500
    if (swaying) state.swayT += dt
    const swayTarget = swaying ? Math.sin(state.swayT * 0.32) * MathUtils.degToRad(9) : state.sway
    state.sway += (swayTarget - state.sway) * (1 - Math.pow(0.002, dt))
    // ease the pointer parallax toward its target
    const k = 1 - Math.pow(0.0008, dt)
    state.yaw += (state.tYaw - state.yaw) * k
    state.pitch += (state.tPitch - state.pitch) * k
    pivot.rotation.y = BASE_YAW + state.yaw + state.drag + state.sway
    orbit(BASE_PITCH + state.pitch)
    renderer.render(scene, camera)
    if (broken) return fail('shader')
    if (frame.dataset.productState !== 'live') frame.dataset.productState = 'live'
    const settling = Math.abs(state.tYaw - state.yaw) > 0.0005 || Math.abs(state.tPitch - state.pitch) > 0.0005 || Math.abs(state.vel) > 0.0005 || Math.abs(swayTarget - state.sway) > 0.0005
    if (visible && (swaying || dragging || settling)) want()
  }
  function want() { if (!raf && visible && !broken) raf = requestAnimationFrame(frameStep) }
  // the still stays: the canvas and its context go, the pause button with them (nothing moves any more)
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

  // pointer parallax over the whole window (fine pointers only, not under reduced motion)
  const onMove = (e) => {
    if (dragging || calm.matches || coarse || paused) return
    const nx = (e.clientX / window.innerWidth) * 2 - 1
    const ny = (e.clientY / window.innerHeight) * 2 - 1
    state.tYaw = nx * MathUtils.degToRad(14)
    state.tPitch = ny * MathUtils.degToRad(5)
    idleSince = performance.now()
    want()
  }
  // drag to turn: horizontal drags turn it, vertical drags still scroll the page (touch-action: pan-y)
  const onDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return
    dragging = true; lastX = e.clientX; lastT = performance.now(); state.vel = 0
    frame.classList.add('is-dragging')
    frame.setPointerCapture?.(e.pointerId)
    idleSince = performance.now()
    want()
  }
  const onDrag = (e) => {
    if (!dragging) return
    const now = performance.now()
    const dx = e.clientX - lastX
    const turn = (dx / Math.max(320, w)) * Math.PI * 1.4
    state.drag += turn
    state.vel = turn / Math.max(0.008, (now - lastT) / 1000)
    lastX = e.clientX; lastT = now
    want()
  }
  const onUp = () => {
    if (!dragging) return
    dragging = false
    frame.classList.remove('is-dragging')
    if (performance.now() - lastT > 80) state.vel = 0
    idleSince = performance.now()
    want()
  }
  frame.addEventListener('pointerdown', onDown)
  frame.addEventListener('pointermove', onDrag)
  frame.addEventListener('pointerup', onUp)
  frame.addEventListener('pointercancel', onUp)
  window.addEventListener('pointermove', onMove, { passive: true })

  // stop drawing off screen and in a hidden tab
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) want() })
  io.observe(frame)
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible) { last = performance.now(); want() } })
  const ro = new ResizeObserver(resize)
  ro.observe(frame)
  calm.addEventListener('change', () => { paused = calm.matches || coarse; want() })

  frame.prepend(canvas)
  resize()

  // the pause button (desktop only: the sway never runs on touch or under reduced motion)
  const btn = frame.parentElement.querySelector('.p3d__pause')
  if (btn && !coarse && !calm.matches) {
    btn.hidden = false
    const icon = (p) => p
      ? '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.5v9l7-4.5z"/></svg>'
      : '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 3h2.5v10H4.5zM9 3h2.5v10H9z"/></svg>'
    const sync = () => { btn.innerHTML = icon(paused); btn.setAttribute('aria-label', paused ? 'Play the turning joint' : 'Pause the turning joint'); btn.setAttribute('aria-pressed', String(paused)) }
    btn.addEventListener('click', () => { paused = !paused; if (paused) { state.tYaw = 0; state.tPitch = 0 } idleSince = 0; sync(); want() })
    sync()
  }

  // first frame, then the poster fades out (CSS keys off data-product-state="live")
  last = performance.now()
  frameStep(last)
  if (poster) return { renderer, dataURL: () => canvas.toDataURL('image/png') }
  return { renderer }
}
