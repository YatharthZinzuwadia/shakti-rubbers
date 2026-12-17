// Geometry for the half sections through a rubber expansion joint wall (src/components/drawings). Not to scale
// across the bore: one SVG unit is about a millimetre of a mid-size joint's wall.
//
// The wall's inner (bore) surface runs flat from the left rubber flange, turns up through a concave root fillet,
// rises over a round crown and comes down the same way. Every layer boundary is the same curve offset outward by
// its depth d, built from lines and arcs so the offsets are exact: a flat moves up by d, the concave fillet's
// radius shrinks by d (it stays larger than the wall is thick, so no offset ever folds over), the crown's grows by d.

export const G = {
  X0: 112, X1: 528, // the flanges' inner faces
  FL: 70, // the flange's outer (sealing) face, left; the right one mirrors it
  TOP: 60, // the flanges' top edge
  B: 300, // the bore surface on the straight
  c: 320, // the arch's centre line
  a: 46, // the crown's inner radius
  rf: 90, // the root fillets' inner radius
  Hc: 100, // the crown centre's height above the bore surface
  T: 64, // the wall: tube 0-10, body 10-54, cover 54-64
  AXIS: 372, // the pipe's centre line
}

const f = (n) => Math.round(n * 10) / 10

/** The surface at depth d from the bore, left to right, as path commands without the leading move. */
function run(d) {
  const { X1, B, c, a, rf, Hc } = G
  const y0 = B - d, rF = rf - d, rC = a + d, xl = c - a - d, xr = c + a + d
  return [
    `L ${c - a - rf} ${f(y0)}`,
    `A ${f(rF)} ${f(rF)} 0 0 0 ${f(xl)} ${B - rf}`,
    `L ${f(xl)} ${B - Hc}`,
    `A ${f(rC)} ${f(rC)} 0 0 1 ${f(xr)} ${B - Hc}`,
    `L ${f(xr)} ${B - rf}`,
    `A ${f(rF)} ${f(rF)} 0 0 0 ${c + a + rf} ${f(y0)}`,
    `L ${X1} ${f(y0)}`,
  ].join(' ')
}

/** The same surface right to left (the arcs swept the other way), to close a band between two depths. */
function back(d) {
  const { X0, B, c, a, rf, Hc } = G
  const y0 = B - d, rF = rf - d, rC = a + d, xl = c - a - d, xr = c + a + d
  return [
    `L ${c + a + rf} ${f(y0)}`,
    `A ${f(rF)} ${f(rF)} 0 0 1 ${f(xr)} ${B - rf}`,
    `L ${f(xr)} ${B - Hc}`,
    `A ${f(rC)} ${f(rC)} 0 0 0 ${f(xl)} ${B - Hc}`,
    `L ${f(xl)} ${B - rf}`,
    `A ${f(rF)} ${f(rF)} 0 0 1 ${c - a - rf} ${f(y0)}`,
    `L ${X0} ${f(y0)}`,
  ].join(' ')
}

/** An open line along the wall at depth d (a ply, the outline). */
export const line = (d) => `M ${G.X0} ${f(G.B - d)} ${run(d)}`

/** The band of the wall between depths d1 and d2 (a layer), closed. */
export const band = (d1, d2) => `M ${G.X0} ${f(G.B - d1)} ${run(d1)} L ${G.X1} ${f(G.B - d2)} ${back(d2)} Z`

/** The space under the arch, between the bore line and the arch's inner surface (where a filled arch has its filler). */
export function archSpace(base = G.B) {
  const { B, c, a, rf, Hc } = G
  return `M ${c - a - rf} ${base} L ${c - a - rf} ${B} A ${rf} ${rf} 0 0 0 ${c - a} ${B - rf} L ${c - a} ${B - Hc} ` +
    `A ${a} ${a} 0 0 1 ${c + a} ${B - Hc} L ${c + a} ${B - rf} A ${rf} ${rf} 0 0 0 ${c + a + rf} ${B} L ${c + a + rf} ${base} Z`
}
