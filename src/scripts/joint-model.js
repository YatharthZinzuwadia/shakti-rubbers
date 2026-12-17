// The Shakti rubber expansion joint as geometry, shared by the two 3D scenes on the home page:
// - the hero's joint, whose rubber body really bends, squashes and springs back (FlexLathe + bodyFlex below)
// - the "inside the joint" cutaway, whose layers (cover, fabric plies, steel rings, tube, flanges) part on scroll
// Dimensions are millimetres for a 300 NB double-arch joint. Every surface is a lathe round the Y axis; the scenes
// turn the model to lie along X.
import {
  BufferGeometry, Float32BufferAttribute, Vector2, Vector3, Quaternion, Matrix4, Group, Mesh, InstancedMesh,
  CylinderGeometry, MeshPhysicalMaterial, MeshStandardMaterial, CanvasTexture, RepeatWrapping, NoColorSpace,
  SRGBColorSpace, ShapeUtils, DoubleSide,
} from 'three'

// ---------------------------------------------------------------- dimensions (mm)
export const D = {
  BORE: 150, // inner radius of the tube
  WALL: 16, // wall thickness of the body
  BODY: 166, // outer radius of the body between the arches (BORE + WALL)
  ARCH_H: 30, // height of each arch above the body
  LAND: 25, // flat land at each end of the body, before the first arch
  L: 260, // body length between the flanges
  FLANGE: 235, // outer radius of every flange
  BOLT_R: 212, // bolt circle
  T_STEEL: 24, // steel companion flange
  T_RUB: 20, // integral rubber flange
  T_RING: 14, // split retaining ring
  BOLTS: 16,
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)

// ---------------------------------------------------------------- the profile
// The outer meridian of the body as [r, y] from y = 0 to L: a flat land, two raised-cosine arches (smooth at their
// feet, so the inner layers offset cleanly), a flat land. Extra points on the lands keep a bend smooth.
export function outerProfile(perArch = 40) {
  const { BODY, ARCH_H, LAND, L } = D
  const W = (L - 2 * LAND) / 2
  const pts = [[BODY, 0]]
  for (let k = 1; k <= 5; k++) pts.push([BODY, (LAND * k) / 5])
  for (let a = 0; a < 2; a++) {
    for (let k = 1; k <= perArch; k++) {
      const t = k / perArch
      pts.push([BODY + (ARCH_H * (1 - Math.cos(2 * Math.PI * t))) / 2, LAND + a * W + t * W])
    }
  }
  for (let k = 1; k <= 5; k++) pts.push([BODY, L - LAND + (LAND * k) / 5])
  return pts
}

// unit normals of a meridian, (dy, -dr): outward for a meridian that runs up the axis, inward for one that runs down
export function meridianNormals(pts) {
  const out = []
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]
    const dr = b[0] - a[0], dy = b[1] - a[1]
    const len = Math.hypot(dr, dy) || 1
    out.push([dy / len, -dr / len])
  }
  return out
}

// the meridian moved d mm inward along its normals (a layer's face inside the wall)
export function inset(pts, d) {
  const n = meridianNormals(pts)
  return pts.map(([r, y], i) => [r - d * n[i][0], y - d * n[i][1]])
}

const straight = (r, y0, y1, n = 12) => Array.from({ length: n + 1 }, (_, k) => [r, y0 + ((y1 - y0) * k) / n])

// ---------------------------------------------------------------- a lathe that can bend
// A surface of revolution whose vertices are recomputed from its meridian on demand, so the hero's body can
// squash (axial), bulge at the arches, and bend sideways (lateral and angular) like real rubber, with exact normals.
export class FlexLathe {
  constructor(profile, { segments = 128, phiStart = 0, phiLength = Math.PI * 2 } = {}) {
    this.profile = profile
    const P = profile.length, S = segments
    Object.assign(this, { P, S })
    this.sin = new Float32Array(S + 1)
    this.cos = new Float32Array(S + 1)
    for (let i = 0; i <= S; i++) {
      const phi = phiStart + (i / S) * phiLength
      this.sin[i] = Math.sin(phi); this.cos[i] = Math.cos(phi)
    }
    const uv = new Float32Array((S + 1) * P * 2)
    for (let i = 0; i <= S; i++) for (let j = 0; j < P; j++) { const k = i * P + j; uv[k * 2] = i / S; uv[k * 2 + 1] = j / (P - 1) }
    const idx = []
    for (let i = 0; i < S; i++) for (let j = 0; j < P - 1; j++) {
      const a = j + i * P, b = j + (i + 1) * P, c = j + 1 + (i + 1) * P, d = j + 1 + i * P
      idx.push(a, b, d, c, d, b)
    }
    const g = new BufferGeometry()
    g.setIndex(idx)
    g.setAttribute('position', new Float32BufferAttribute(new Float32Array((S + 1) * P * 3), 3))
    g.setAttribute('normal', new Float32BufferAttribute(new Float32Array((S + 1) * P * 3), 3))
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    this.geometry = g
    this.mr = new Float32Array(P); this.my = new Float32Array(P); this.mt = new Float32Array(P)
    this.update(null)
  }

  // f: null (at rest) or { y0, L, axial, bulge, base, lat, ang, ux, uz } (see bodyFlex)
  update(f) {
    const { P, S, profile, mr, my, mt, sin, cos } = this
    const pos = this.geometry.attributes.position.array
    const nor = this.geometry.attributes.normal.array
    // 1. the deformed meridian: the body shortens or lengthens, and the arches swell as it is squashed
    for (let j = 0; j < P; j++) {
      let r = profile[j][0], y = profile[j][1]
      let t = 0
      if (f) {
        t = clamp01((y - f.y0) / f.L)
        y = f.y0 + t * (f.L + f.axial) + (y > f.y0 + f.L ? f.axial : 0)
        if (r > f.base) r = f.base + (r - f.base) * (1 + f.bulge)
      }
      mr[j] = r; my[j] = y; mt[j] = t
    }
    // 2. its normals
    for (let j = 0; j < P; j++) {
      const a = Math.max(0, j - 1), b = Math.min(P - 1, j + 1)
      const dr = mr[b] - mr[a], dy = my[b] - my[a]
      const len = Math.hypot(dr, dy) || 1
      const nr = dy / len, ny = -dr / len
      // 3. the bend: the centreline moves sideways along u, and each ring of the meridian turns to stay square to it
      let d = 0, cp = 1, sp = 0, ux = 1, uz = 0
      if (f) {
        const t = mt[j], Lp = f.L + f.axial
        d = f.lat * (3 * t * t - 2 * t * t * t) + (f.ang * Lp * t * t) / 2
        const dd = f.lat * (6 * t - 6 * t * t) + f.ang * Lp * t
        const phi = Math.atan2(dd, Lp)
        cp = Math.cos(phi); sp = Math.sin(phi); ux = f.ux; uz = f.uz
      }
      const r = mr[j], y = my[j]
      for (let i = 0; i <= S; i++) {
        const k = (i * P + j) * 3
        const vx = r * sin[i], vz = r * cos[i]
        const w = vx * ux + vz * uz // the part of the radius along the bend
        const px = vx - w * ux, pz = vz - w * uz
        pos[k] = ux * d + px + w * ux * cp
        pos[k + 1] = y - w * sp
        pos[k + 2] = uz * d + pz + w * uz * cp
        const nx0 = nr * sin[i], nz0 = nr * cos[i]
        const nw = nx0 * ux + nz0 * uz
        const qx = nx0 - nw * ux, qz = nz0 - nw * uz
        nor[k] = qx + nw * ux * cp + ny * ux * sp
        nor[k + 1] = -nw * sp + ny * cp
        nor[k + 2] = qz + nw * uz * cp + ny * uz * sp
      }
    }
    this.geometry.attributes.position.needsUpdate = true
    this.geometry.attributes.normal.needsUpdate = true
    this.geometry.computeBoundingSphere()
  }
}

// The flex state of the body (mm and radians) turned into FlexLathe's terms, and the matching pose of the free end.
// axial < 0 squashes, lat moves the free end sideways along (ux, uz), ang tilts it.
const qTmp = new Quaternion(), axisTmp = new Vector3()
export function bodyFlex({ axial = 0, lat = 0, ang = 0, dir = 0 } = {}) {
  const ux = Math.cos(dir), uz = Math.sin(dir)
  return { y0: 0, L: D.L, axial, bulge: Math.max(-0.35, (-axial / D.L) * 2.2), base: D.BODY, lat, ang, ux, uz }
}
export function endPose(f, out = { position: new Vector3(), quaternion: new Quaternion() }) {
  const Lp = f.L + f.axial
  const d = f.lat + (f.ang * Lp) / 2
  const phi = Math.atan2(f.ang * Lp, Lp)
  out.position.set(f.ux * d, f.y0 + Lp, f.uz * d)
  axisTmp.set(f.uz, 0, -f.ux).normalize()
  out.quaternion.copy(qTmp.setFromAxisAngle(axisTmp, phi))
  return out
}

// ---------------------------------------------------------------- textures
// Fine circumferential lines like the cloth-wrap marks on a vulcanised joint, as a bump map.
export function wrapTexture() {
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

// The orange label moulded onto every Shakti joint: name and town.
export function labelTexture() {
  const c = document.createElement('canvas')
  c.width = 512; c.height = 768
  const g = c.getContext('2d')
  g.fillStyle = '#d8582c'
  g.fillRect(0, 0, 512, 768)
  g.strokeStyle = '#1a1a1a'; g.lineWidth = 8
  g.strokeRect(26, 26, 460, 716)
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
  return t
}

// Rubberised cord fabric: warm threads on a darker ground, for the plies.
function cordTexture() {
  const c = document.createElement('canvas')
  c.width = 256; c.height = 64
  const g = c.getContext('2d')
  g.fillStyle = '#8a6a3f'
  g.fillRect(0, 0, 256, 64)
  for (let x = 0; x < 256; x += 4) {
    const v = 160 + Math.random() * 40
    g.fillStyle = `rgb(${v},${v * 0.8},${v * 0.52})`
    g.fillRect(x, 0, 2.4, 64)
  }
  const t = new CanvasTexture(c)
  t.wrapS = t.wrapT = RepeatWrapping
  t.colorSpace = SRGBColorSpace
  return t
}

// ---------------------------------------------------------------- materials
export function materials(anisotropy = 4) {
  const bump = wrapTexture()
  bump.repeat.set(1, 6)
  const label = labelTexture()
  label.anisotropy = anisotropy
  const cord = cordTexture()
  cord.repeat.set(24, 1)
  cord.anisotropy = anisotropy
  return {
    rubber: new MeshPhysicalMaterial({ color: 0x18191b, roughness: 0.52, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.42, sheen: 0.45, sheenRoughness: 0.55, sheenColor: 0x4a5566, bumpMap: bump, bumpScale: 0.6 }),
    rubberFlat: new MeshPhysicalMaterial({ color: 0x1b1c1e, roughness: 0.62, metalness: 0, clearcoat: 0.14, clearcoatRoughness: 0.6, sheen: 0.3, sheenColor: 0x3d4654 }),
    zinc: new MeshStandardMaterial({ color: 0xc3c8ce, roughness: 0.3, metalness: 0.95 }),
    zincDark: new MeshStandardMaterial({ color: 0x9aa1a9, roughness: 0.36, metalness: 0.92 }),
    label: new MeshStandardMaterial({ map: label, roughness: 0.55, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 }),
    // the cutaway's layers: cover and tube in two blacks, the plies as rubberised cord, the cut faces flat colour
    cover: new MeshPhysicalMaterial({ color: 0x17181a, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4, sheen: 0.45, sheenColor: 0x4a5566, side: DoubleSide }),
    ply: new MeshStandardMaterial({ map: cord, roughness: 0.78, metalness: 0, side: DoubleSide }),
    tube: new MeshPhysicalMaterial({ color: 0x2a2d33, roughness: 0.6, sheen: 0.3, sheenColor: 0x56606e, side: DoubleSide }),
    wire: new MeshStandardMaterial({ color: 0xd2d6db, roughness: 0.22, metalness: 1, side: DoubleSide }),
    cutRubber: new MeshStandardMaterial({ color: 0x24262a, roughness: 0.85, metalness: 0, side: DoubleSide }),
    cutPly: new MeshStandardMaterial({ color: 0xb9925c, roughness: 0.8, metalness: 0, side: DoubleSide }),
    cutTube: new MeshStandardMaterial({ color: 0x3a3e46, roughness: 0.85, metalness: 0, side: DoubleSide }),
  }
}

// ---------------------------------------------------------------- rigid parts
// A solid ring (flange, retaining ring) with crisp edges: each face its own lathe, so flat faces keep flat normals.
function ringGeo(r0, r1, y0, y1, segments = 128, phiStart = 0, phiLength = Math.PI * 2) {
  const faces = [
    [[r1, y0], [r1, y1]], [[r1, y1], [r0, y1]], [[r0, y1], [r0, y0]], [[r0, y0], [r1, y0]],
  ].map((m) => new FlexLathe(m, { segments, phiStart, phiLength }).geometry)
  return faces
}
function ringMesh(mat, ...args) {
  const g = new Group()
  for (const geo of ringGeo(...args)) g.add(new Mesh(geo, mat))
  return g
}

// Bolts through steel flange, rubber flange and retaining ring at one end. dir +1: the steel face is at y and the
// ring sits above it; -1: mirrored.
function boltSet(m, yFace, dir) {
  const { T_STEEL, T_RUB, T_RING, BOLTS, BOLT_R } = D
  const steelOut = yFace - dir * T_STEEL, ringOut = yFace + dir * (T_RUB + T_RING)
  const heads = new InstancedMesh(new CylinderGeometry(15, 15, 12, 6), m.zinc, BOLTS)
  const nuts = new InstancedMesh(new CylinderGeometry(15, 15, 14, 6), m.zinc, BOLTS)
  const washers = new InstancedMesh(new CylinderGeometry(19, 19, 3, 24), m.zincDark, BOLTS)
  const shanks = new InstancedMesh(new CylinderGeometry(8, 8, T_STEEL + T_RUB + T_RING + 34, 12), m.zincDark, BOLTS)
  const mat = new Matrix4(), q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 6), s = new Vector3(1, 1, 1), p = new Vector3()
  for (let b = 0; b < BOLTS; b++) {
    const a = (b / BOLTS) * Math.PI * 2 + Math.PI / BOLTS
    const x = Math.sin(a) * BOLT_R, z = Math.cos(a) * BOLT_R
    mat.compose(p.set(x, steelOut - dir * 6, z), q, s); heads.setMatrixAt(b, mat)
    mat.compose(p.set(x, ringOut + dir * 1.5, z), q, s); washers.setMatrixAt(b, mat)
    mat.compose(p.set(x, ringOut + dir * 10, z), q, s); nuts.setMatrixAt(b, mat)
    mat.compose(p.set(x, (steelOut + ringOut) / 2 + dir * 6, z), q, s); shanks.setMatrixAt(b, mat)
  }
  const g = new Group()
  for (const im of [heads, nuts, washers, shanks]) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); g.add(im) }
  return g
}

// One end of the joint, built from the body's end face outward: retaining ring, rubber flange, steel flange, bolts.
// dir -1 builds below y = 0 (the fixed end), +1 above y = 0 (the free end, placed at the body's far end).
function endStack(m, dir) {
  const { BORE, BODY, FLANGE, T_STEEL, T_RUB, T_RING } = D
  const g = new Group()
  const y1 = dir * T_RING, y2 = dir * (T_RING + T_RUB), y3 = dir * (T_RING + T_RUB + T_STEEL)
  const lo = (a, b) => [Math.min(a, b), Math.max(a, b)]
  // split retaining ring: two galvanised halves with a 3 mm gap, over the rubber neck of the flange
  for (const start of [Math.PI / 2 + 0.006, -Math.PI / 2 + 0.006]) g.add(ringMesh(m.zincDark, BODY + 6, FLANGE - 1, ...lo(0, y1), 64, start, Math.PI - 0.012))
  g.add(ringMesh(m.rubberFlat, BORE, BODY + 5.5, ...lo(0, y1), 96))
  g.add(ringMesh(m.rubberFlat, BORE, FLANGE - 1, ...lo(y1, y2), 128))
  g.add(ringMesh(m.zinc, BORE, FLANGE, ...lo(y2, y3), 128))
  g.add(boltSet(m, y2, -dir))
  return g
}

// ---------------------------------------------------------------- the hero's joint
// A double-arch joint between two companion flanges. The fixed end stays put; the body (and its label) bends; the
// free end rides on the body's end. Returns the group (lying along X) and flex(state) to move it.
export function buildFlexJoint(m) {
  const { L, BORE } = D
  const model = new Group()
  const prof = outerProfile()
  const body = new FlexLathe(prof, { segments: 160 })
  const bore = new FlexLathe(straight(BORE, L, 0, 24), { segments: 96 })
  // the label on the first arch's crown, facing the camera (phi 0 is +Z), a hair proud of the rubber
  const W = (L - 2 * D.LAND) / 2
  const lp = []
  for (let k = 0; k <= 16; k++) {
    const t = 0.14 + (k / 16) * 0.72
    lp.push([D.BODY + (D.ARCH_H * (1 - Math.cos(2 * Math.PI * t))) / 2 + 0.7, D.LAND + t * W])
  }
  const label = new FlexLathe(lp, { segments: 24, phiStart: -0.16, phiLength: 0.32 })
  model.add(new Mesh(body.geometry, m.rubber), new Mesh(bore.geometry, m.rubberFlat), new Mesh(label.geometry, m.label))
  model.add(endStack(m, -1))
  const free = new Group()
  free.add(endStack(m, 1))
  model.add(free)
  const lathes = [body, bore, label]
  const pose = { position: new Vector3(), quaternion: new Quaternion() }
  function flex(state) {
    const f = bodyFlex(state)
    for (const l of lathes) l.update(f)
    endPose(f, pose)
    free.position.copy(pose.position)
    free.quaternion.copy(pose.quaternion)
  }
  flex({})
  // silhouette samples for framing: the rims of every flange at rest
  const samples = []
  const end = D.T_RING + D.T_RUB + D.T_STEEL
  for (const y of [-end, -D.T_RING, L + D.T_RING, L + end]) for (let k = 0; k < 48; k++) { const a = (k / 48) * Math.PI * 2; samples.push(new Vector3(Math.sin(a) * D.FLANGE, y, Math.cos(a) * D.FLANGE)) }
  model.position.y = -L / 2
  const axis = new Group()
  axis.add(model)
  axis.rotation.z = -Math.PI / 2 // lie along X
  axis.userData = { inner: model, samples }
  return { group: axis, flex }
}

// ---------------------------------------------------------------- the cutaway
// The joint with a quarter cut away (facing the camera), each layer its own group so a scene can part them:
// cover, three fabric plies with the steel wire rings, the tube, and the two rubber flanges.
export function shell(outerPts, innerPts, faceMat, cutMat, phiStart, phiLength, segments = 96) {
  const g = new Group()
  const inner = innerPts.slice().reverse()
  g.add(new Mesh(new FlexLathe(outerPts, { segments, phiStart, phiLength }).geometry, faceMat))
  g.add(new Mesh(new FlexLathe(inner, { segments, phiStart, phiLength }).geometry, faceMat))
  const o0 = outerPts[0], i0 = innerPts[0], o1 = outerPts[outerPts.length - 1], i1 = innerPts[innerPts.length - 1]
  g.add(new Mesh(new FlexLathe([i0, o0], { segments, phiStart, phiLength }).geometry, faceMat))
  g.add(new Mesh(new FlexLathe([o1, i1], { segments, phiStart, phiLength }).geometry, faceMat))
  // the two cut faces: the closed section (outer meridian up, inner meridian down), triangulated, at each cut
  const contour = [...outerPts, ...inner].map(([r, y]) => new Vector2(r, y))
  const tris = ShapeUtils.triangulateShape(contour, [])
  for (const phi of [phiStart, phiStart + phiLength]) {
    const s = Math.sin(phi), c = Math.cos(phi)
    const pos = []
    for (const v of contour) pos.push(v.x * s, v.y, v.x * c)
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
    geo.setIndex(tris.flat())
    geo.computeVertexNormals()
    g.add(new Mesh(geo, cutMat))
  }
  return g
}

function circle(rc, yc, rr, n = 20) {
  const pts = []
  for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2; pts.push([rc + rr * Math.cos(a), yc + rr * Math.sin(a)]) }
  return pts
}

export function buildCutaway(m, { phiStart = 0.35, phiLength = Math.PI * 1.5 } = {}) {
  const { L, BORE, FLANGE, T_RUB, LAND, BODY } = D
  const outer = outerProfile(28)
  // depths below the outer face: cover 0-3.5, plies 3.5-6, 6-8.5, 8.5-11, tube 11-16 (the bore)
  const at = (d) => (d === 0 ? outer : inset(outer, d))
  const layer = (d0, d1, face, cut) => shell(at(d0), at(d1), face, cut, phiStart, phiLength)
  const cover = layer(0, 3.5, m.cover, m.cutRubber)
  const plies = [layer(3.6, 6, m.ply, m.cutPly), layer(6.1, 8.5, m.ply, m.cutPly), layer(8.6, 11, m.ply, m.cutPly)]
  const tube = layer(11.1, 16, m.tube, m.cutTube)
  // steel wire rings in the lands at each end, between the plies, cut like the rest
  const wires = new Group()
  for (const y of [LAND * 0.5, L - LAND * 0.5]) {
    const prof = circle(BODY - 8.5, y, 2.8)
    wires.add(new Mesh(new FlexLathe(prof, { segments: 96, phiStart, phiLength }).geometry, m.wire))
  }
  // the integral rubber flanges, as solid rings at each end
  const flangeAt = (y0, y1) => shell([[FLANGE, y0], [FLANGE, y1]], [[BORE, y0], [BORE, y1]], m.cover, m.cutRubber, phiStart, phiLength)
  const flanges = [flangeAt(-T_RUB, 0), flangeAt(L, L + T_RUB)]
  const model = new Group()
  model.add(cover, ...plies, wires, tube, ...flanges)
  model.position.y = -L / 2
  const axis = new Group()
  axis.add(model)
  axis.rotation.z = -Math.PI / 2
  // points to pin each callout to (in the model's own space): on the cut face, by the first arch's crown
  const crownY = LAND + (L - 2 * LAND) / 4
  const cutDir = (r, y) => new Vector3(Math.sin(phiStart) * r, y, Math.cos(phiStart) * r)
  const anchors = {
    cover: cutDir(BODY + D.ARCH_H - 1, crownY),
    body: cutDir(BODY + D.ARCH_H - 8, crownY),
    tube: cutDir(BORE + 2, LAND * 0.5),
    flanges: cutDir(FLANGE - 20, L + T_RUB),
  }
  return { group: axis, model, parts: { cover, plies, wires, tube, flanges }, anchors }
}
