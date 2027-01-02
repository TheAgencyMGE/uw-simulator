/** Red Square: Kane Hall, the three brick shafts over the garage, the plinth of the Broken Obelisk and the low concrete seats.
 *  Sizes come from the lidar survey and the mapped footprints; everything else is read off photographs. The bands in the paving are traced from aerials and live in the chunk data. */
import * as THREE from 'three';
import { still } from '../core/shed';
import { Geo, Col, type V3 } from './geo';
import { PLAIN, layer, type LAYERS } from './spec';
import type { Terrain } from './types';

type P2 = [number, number];
const P = (l: typeof LAYERS[number]) => PLAIN + layer(l);
/** Poured concrete with the marks of its boards, its shaded faces, the brick of 1969, coping, bronze window frames, glass, drawn blinds. */
const CO: V3 = [136, 125, 105], CD: V3 = [114, 105, 88], CS: V3 = [84, 78, 68], BR: V3 = [146, 90, 64], CAP: V3 = [164, 153, 134], FR: V3 = [46, 41, 36], GL: V3 = [30, 35, 40], BL: V3 = [96, 82, 64], WOOD: V3 = [150, 84, 44], IRON: V3 = [34, 34, 36];
/** The map's outline of Kane Hall, in its own order. */
const KANE: P2[] = [[-260.9, 196.8], [-254.7, 184.4], [-259.1, 182.4], [-258.3, 181], [-251.6, 184.7], [-252.9, 192.6], [-245.7, 193.9], [-243.7, 181.7], [-236.7, 174.6], [-240.3, 171], [-231.7, 162.2], [-231.7, 150.7], [-236.1, 146.2], [-235.7, 141.7], [-250.4, 127.5], [-254.9, 127.3], [-259.6, 122.8], [-280.9, 117.1], [-285.9, 119], [-296.4, 119], [-296, 144.2], [-301.5, 144.1], [-301.5, 159.1], [-292.1, 164], [-292.6, 164.9], [-297, 162.6], [-303.5, 175.3], [-283.2, 185.8]];
const REST = [[-255.31, 180.06], [-255.26, 175.58], [-263.25, 169.25], [-262.34, 167.47], [-264.12, 166.55], [-265.95, 170.11], [-271.28, 167.38], [-271.24, 162.91], [-274.8, 161.08], [-278.41, 163.73], [-290, 160.04], [-290.04, 164.51], [-258, 180.92]] as P2[];
export const KANE_IDS = [0, 3886, 3887, 3888];

/** A frame along one face of a building: t runs along it, o stands out from it, y is up. */
class Bay {
  u: P2; n: P2; L: number;
  constructor(public g: Geo, public col: Col, public a: P2, b: P2, s: 1 | -1 = 1) { this.L = Math.hypot(b[0] - a[0], b[1] - a[1]); this.u = [(b[0] - a[0]) / this.L, (b[1] - a[1]) / this.L]; this.n = [-this.u[1] * s, this.u[0] * s]; }
  at(t: number, o: number): P2 { return [this.a[0] + this.u[0] * t + this.n[0] * o, this.a[1] + this.u[1] * t + this.n[1] * o]; }
  v(t: number, y: number, o: number): V3 { const q = this.at(t, o); return [q[0], y, q[1]]; }
  /** A block from t0 to t1, y0 to y1, o0 to o1. hit: it can be walked into. */
  box(t0: number, t1: number, y0: number, y1: number, o0: number, o1: number, hit = false, under = true) { const q = this.at((t0 + t1) / 2, (o0 + o1) / 2); this.g.box(q[0], y0, q[1], t1 - t0, y1 - y0, Math.abs(o1 - o0), this.u[0], this.u[1], under); if (hit) this.col.box(q[0], y0, q[1], t1 - t0, y1 - y0, Math.abs(o1 - o0), this.u[0], this.u[1]); }
  /** An upright pane facing out (or in, with k -1). */
  pane(t0: number, t1: number, y0: number, y1: number, o: number, k = 1) { const w = t1 - t0, h = y1 - y0; this.g.quad(this.v(t0, y0, o), this.v(t1, y0, o), this.v(t1, y1, o), this.v(t0, y1, o), [this.n[0] * k, 0, this.n[1] * k], [t0, y0, t0 + w, y0, t0 + w, y0 + h, t0, y0 + h]); }
  /** A sloping panel between two lines along the face. */
  slope(t0: number, t1: number, y0: number, o0: number, y1: number, o1: number) { const h = Math.hypot(y1 - y0, o1 - o0), a = (y1 - y0) / h, b = -(o1 - o0) / h, s = a < 0 ? -1 : 1; this.g.quad(this.v(t0, y0, o0), this.v(t1, y0, o0), this.v(t1, y1, o1), this.v(t0, y1, o1), [this.n[0] * a * s, b * s, this.n[1] * a * s], [t0, 0, t1, 0, t1, h, t0, h]); }
}
const cap = (g: Geo, a: P2, b: P2, y: number, h = .16, d = .5) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); g.set(P('concrete'), CAP); g.box((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, L + d * .8, h, d, (b[0] - a[0]) / L, (b[1] - a[1]) / L, true); };
const inside = (p: P2, R: P2[]) => { let k = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) if ((R[i][1] > p[1]) !== (R[j][1] > p[1]) && p[0] < (R[j][0] - R[i][0]) * (p[1] - R[i][1]) / (R[j][1] - R[i][1]) + R[i][0]) k = !k; return k; };

/** A blind brick volume: walls, a parapet with a pale coping, a gravel roof. skip: edges left open. */
function brick(g: Geo, col: Col, R: P2[], y0: number, top: number, skip: number[] = [], roof = top - .55) {
  R.forEach((a, i) => {
    if (skip.includes(i)) return; const b = R[(i + 1) % R.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) return; let nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; if (inside([(a[0] + b[0]) / 2 + nx * .05, (a[1] + b[1]) / 2 + nz * .05], R)) { nx = -nx; nz = -nz; }
    g.set(P('brick'), BR); g.wall(a[0], a[1], b[0], b[1], y0, top, nx, nz, y0); g.wall(b[0] - nx * .3, b[1] - nz * .3, a[0] - nx * .3, a[1] - nz * .3, roof, top, -nx, -nz, roof); col.wall(a[0], a[1], b[0], b[1], y0, top); cap(g, [a[0] - nx * .15, a[1] - nz * .15], [b[0] - nx * .15, b[1] - nz * .15], top);
  });
  g.set(P('gravelroof'), [150, 146, 138]); g.flat(R.flat(), undefined, roof); col.flat(R.flat(), undefined, roof);
}
/** Doors in a wooden frame, two leaves each, with narrow glass. */
function doors(B: Bay, t: number, w: number, y: number, h: number, o: number) {
  const g = B.g, n = Math.max(1, Math.round(w / 2)), s = w / n; g.set(P('planks'), WOOD); B.box(t - w / 2 - .12, t + w / 2 + .12, y + h, y + h + .16, o, o + .14); for (let i = 0; i <= n; i++) { const c = t - w / 2 + i * s; B.box(c - .07, c + .07, y, y + h, o, o + .14); }
  for (let i = 0; i < n * 2; i++) { const a = t - w / 2 + i * s / 2 + .05, b = a + s / 2 - .1, m = (a + b) / 2; g.set(P('planks'), [WOOD[0] * .86, WOOD[1] * .84, WOOD[2] * .8]); B.pane(a, b, y, y + h, o + .06); g.set(P('metal'), GL); B.pane(m - .1, m + .1, y + .9, y + h - .25, o + .07); g.set(P('metal'), [120, 104, 70]); const e = i % 2 ? a + .1 : b - .1; B.box(e - .015, e + .015, y + .85, y + 1.3, o + .07, o + .13, false, false); }
}

export function kane(T: Terrain) {
  const g = new Geo(-270, 158), col = new Col(), A = KANE[26], Z = KANE[0], F = new Bay(g, col, A, Z), L = F.L, gy = T.at(...F.at(L / 2, 2)), fl = gy + .52, base = gy - 2, top = 65.1, H = top - 1.3, D = 14.3;
  const con = (c = CO) => g.set(P('concrete'), c), N = 9, PW = .95, step = (L - PW) / N, pier = (k: number) => PW / 2 + k * step, sill = fl + 6.15, low = fl + 3.55;
  if (F.at(1, 1)[1] < F.at(1, 0)[1]) throw new Error('Kane Hall faces the wrong way');
  // the floor of the arcade and the flight of wide steps along the front and round both ends
  for (let k = 0; k < 6; k++) { const e = .7 + k * .46; con(k ? CD : [132, 122, 104]); F.box(-e, L + e, fl - (k + 1) * .15 - (k === 5 ? .8 : 0), fl - k * .15, -D + .1, 1 + k * .46, true, false); }
  // ten square piers, the full height of the front
  for (let k = 0; k <= N; k++) { con(); F.box(pier(k) - PW / 2, pier(k) + PW / 2, fl - .05, H + .02, -1.25, 0, true, false); con(CS); F.box(pier(k) - PW / 2 - .012, pier(k) + PW / 2 + .012, sill - .02, sill + .02, -1.262, .012); }
  // roof beam with its thin metal edge, and the soffit behind it
  con(); F.box(0, L, H, top, -D, 0, false, true); g.set(P('metal'), [150, 146, 138]); F.box(-.05, L + .05, top, top + .07, -D, .05, false, true); con(CD); for (let k = 0; k <= N; k++) F.box(pier(k) - .2, pier(k) + .2, H - .42, H, -5.2, -1.25); { const q = F.at(L / 2, -D / 2); col.box(q[0], H, q[1], L, top - H + .07, D, F.u[0], F.u[1]); }
  g.set(P('metal'), [74, 72, 68]); for (const [t, s] of [[1.2, .5], [2.1, .38]]) { F.box(t - .04, t + .04, top, top + .9, -.6, -.52); F.box(t - s / 2, t + s / 2, top + .75, top + 1, -.75, -.4); }
  for (let k = 0; k < N; k++) {
    const a = pier(k) + PW / 2, b = pier(k + 1) - PW / 2, m = (a + b) / 2, end = k === 0 || k === N - 1;
    if (!end) {
      // a leaning concrete spandrel under two tall panes; the fin between them hangs a little below the sill
      con(); F.slope(a, b, low, -1.12, sill, -.34); con(CD); F.box(a, b, sill - .14, sill, -1.2, -.3); con(CS); F.box(a, b, low - .24, low, -1.7, -1.08); con(); F.box(m - .17, m + .17, sill - .62, H, -.98, -.3);
      for (const [p, q, s] of [[a, m - .17, 0], [m + .17, b, 1]] as const) {
        const r = (k * 5 + s * 3) % 7, shade = [.0, .62, .3, .62, .0, .44, .62][r], y1 = sill + (H - sill) * .24, y2 = sill + (H - sill) * .64; g.set(P('metal'), GL); F.pane(p, q, sill, H, -1.02); if (shade) { g.set(P('panel'), BL); F.pane(p + .05, q - .05, H - (H - sill) * shade, H, -1); }
        g.set(P('metal'), FR); for (const y of [sill, y1, y2, H - .09]) F.box(p, q, y, y + .09, -1.04, -.93); for (const t of [p, q - .07]) F.box(t, t + .07, sill, H, -1.04, -.93);
      }
    } else {
      // the end bays are open balconies
      con(CD); F.box(a, b, sill - .34, sill, -5.4, -.3); con(); F.slope(a, b, low, -1.12, sill - .3, -.34); con(CS); F.box(a, b, low - .24, low, -1.7, -1.08); rail(F, a, b, sill, -.62, true); const w = k ? a - PW + .1 : b + PW - .1; con(CD); F.box(w - .12, w + .12, sill, H, -5.4, -1.2, true); g.set(P('metal'), GL); { const q = F.at(w + (k ? .13 : -.13), -3.4); g.box(q[0], sill, q[1], .02, 5.4, 1.5, F.u[0], F.u[1]); } con(CD); F.pane(a - .4, b + .4, sill, H, -5.4); g.set(P('metal'), GL); F.pane(m - .8, m + .8, sill, sill + 5.6, -5.38); g.set(P('metal'), FR); F.box(m - .85, m - .78, sill, sill + 5.6, -5.4, -5.3); F.box(m + .78, m + .85, sill, sill + 5.6, -5.4, -5.3); { const q = F.at(m, -2.9); col.box(q[0], sill - .34, q[1], b - a + PW, .34, 5, F.u[0], F.u[1]); } { const p0 = F.at(a - .5, -5.4), p1 = F.at(b + .5, -5.4); col.wall(p0[0], p0[1], p1[0], p1[1], sill, H); }
    }
    // the arcade behind: dark, with wood doors along its back wall
    con(CS); F.pane(pier(k), pier(k + 1), fl, low + .3, -7.6); if (k % 2 === 1 || k === 4) doors(F, m, 4, fl, 2.35, -7.6); con([92, 87, 78]); F.box(pier(k) - .22, pier(k) + .22, low - .1, low + .3, -7.6, -1.2);
  }
  { const a = F.at(0, -7.6), b = F.at(L, -7.6); col.wall(a[0], a[1], b[0], b[1], fl, low + .3); con([96, 91, 82]); const c = [F.at(0, -1.1), F.at(L, -1.1), F.at(L, -7.6), F.at(0, -7.6)].flat(); g.flat(c, undefined, low + .3, -1); con(CD); g.flat([F.at(0, -1.1), F.at(L, -1.1), F.at(L, -7.6), F.at(0, -7.6)].flat(), undefined, low + .42); }
  // columns inside the arcade
  for (let k = 1; k < N; k++) { con(CS); F.box(pier(k) - .3, pier(k) + .3, fl, low + .3, -5.2, -4.6, true, false); }
  // the two concrete ends: an opening on each floor, a rail across the upper one
  for (const [E, west] of [[new Bay(g, col, F.at(L, 0), F.at(L, -D), -1), false], [new Bay(g, col, F.at(0, 0), F.at(0, -D)), true]] as const) {
    const d0 = 4.4, d1 = 7.5, u0 = 1.55, u1 = 10.4, W = .4, up = sill, uh = H - .25; const part = (t0: number, t1: number, y0: number, y1: number) => { con(); E.box(t0, t1, y0, y1, -W, 0, true); };
    part(0, u0, base, H); part(u0, d0, base, up - .1); part(d1, D, base, up - .1); part(d0, d1, fl + 3.5, up - .1); part(d0, d1, base, fl); part(u1, D, up - .1, H); part(u0, u1, uh, H); con(CD); for (const t of [d0 - .01, d1 - .29]) E.box(t, t + .3, fl, fl + 3.5, -1.3, .012); E.box(d0, d1, fl + 3.4, fl + 3.52, -1.3, .012); rail(E, u0, u1, up - .1, -.2, false);
    // joints between the pours, and the holes of the ties
    con(CS); for (const y of [fl + 3.52, up - .1, H]) E.box(0, D, y - .012, y + .012, -.05, .006, false, false); for (let t = .45; t < D; t += 1.3) for (const y of [gy + 1.1, gy + 2.6, low + .9, H + .5]) { if (t > d0 - .2 && t < d1 + .2 && y < fl + 3.6) continue; E.box(t - .03, t + .03, y - .03, y + .03, -.02, .008, false, false); } void west;
    con(CD); E.pane(u0, u1, up - .1, H, -4.6); g.set(P('metal'), GL); for (const t of [3.4, 7.8]) { E.pane(t, t + 1.3, up, up + 5.6, -4.58); } con(CS); { const c = [E.at(u0 - .4, -W), E.at(u1 + .3, -W), E.at(u1 + .3, -4.6), E.at(u0 - .4, -4.6)].flat(); g.flat(c, undefined, up - .1); col.flat(c, undefined, up - .1); }
  }
  // behind the concrete front everything is blind brick, turned to follow the rows of the lecture halls inside
  const body: P2[] = [KANE[25], ...[24, 23, 22, 21, 20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8].map(i => KANE[i]), [-247.5, 178.9], KANE[3], KANE[2], KANE[1]]; const EY = 64.76;
  brick(g, col, body, 47, EY, [3, 6]); brick(g, col, [...REST].reverse(), EY - .6, 68.04);
  // stair tower: taller than the rest, nothing on it but brick
  brick(g, col, [KANE[4], KANE[5], KANE[6], KANE[7], [-247.5, 178.9]], 47, 67.3);
  west(T, g, col, EY); north(T, g, col, EY); bells(g, -248.6, 187.6, 67);
  return { g, col };
}
/** A low concrete balustrade: stubby posts under a square rail. */
function rail(B: Bay, t0: number, t1: number, y: number, o: number, long: boolean) { const g = B.g, n = Math.round((t1 - t0) / .36); g.set(P('concrete'), CD); B.box(t0, t1, y, y + .16, o - .2, o + .2); g.set(P('concrete'), CO); B.box(t0, t1, y + .72, y + .94, o - .2, o + .2); for (let i = 0; i < n; i++) { const c = t0 + (i + .5) * (t1 - t0) / n; g.set(P('concrete'), i % 2 ? CO : CD); B.box(c - .075, c + .075, y + .16, y + .72, o - .11, o + .11, false, false); } const a = B.at(t0, o), b = B.at(t1, o); B.col.wall(a[0], a[1], b[0], b[1], y, y + (long ? 1 : 1.05)); }
/** West side: a brick bay with one tall dark opening framed in concrete, over a brick terrace with lamps. */
function west(T: Terrain, g: Geo, col: Col, top: number) {
  const B = new Bay(g, col, KANE[21], KANE[22], 1), y = T.at(-303, 150), L = B.L; const a = 4.6, b = 10.4, sl = y + 2.3, hd = top - 2.1;
  g.set(P('brick'), BR); for (const [t0, t1, y0, y1] of [[0, a, 47, top], [b, L, 47, top], [a, b, 47, sl], [a, b, hd, top]] as const) { B.box(t0, t1, y0, y1, -.4, 0, true, false); } cap(g, B.at(0, -.15), B.at(L, -.15), top);
  g.set(P('concrete'), CO); B.box(a, a + .4, sl, hd, -1.6, .06); B.box(b - .4, b, sl, hd, -1.6, .06); B.box(a, b, hd - .7, hd + .05, -1.6, .08); B.box(a, b, sl - .16, sl + .02, -1.9, .1); B.box(a + .4, b - .4, sl + 5, sl + 6.1, -1.6, -.9); g.set(P('brick'), [BR[0] * .62, BR[1] * .6, BR[2] * .58]); B.pane(a, b, sl, hd, -3.4); doors(B, (a + b) / 2, 2, sl, 2.4, -3.4); g.set(P('concrete'), CS); { const c = [B.at(a, 0), B.at(b, 0), B.at(b, -3.4), B.at(a, -3.4)].flat(); g.flat(c, undefined, sl); g.flat(c, undefined, hd - .1, -1); col.flat(c, undefined, sl); } for (const [t, k] of [[a, 1], [b, -1]] as const) { const p = B.at(t, -.4), q = B.at(t, -3.4); g.set(P('brick'), [BR[0] * .7, BR[1] * .68, BR[2] * .66]); g.wall(p[0], p[1], q[0], q[1], sl, hd, B.u[0] * k, B.u[1] * k, sl); col.wall(p[0], p[1], q[0], q[1], sl, hd); }
  // terrace and its steps down to the walk
  const o = 3.2; g.set(P('brick'), BR); const wall = (t0: number, t1: number, o0: number, o1: number, h: number) => { g.set(P('brick'), BR); B.box(t0, t1, 47, h, o0, o1, true, false); g.set(P('concrete'), CAP); B.box(t0 - .04, t1 + .04, h, h + .1, o0 - .04, o1 + .04); }; wall(a - 1.2, L + .2, o - .32, o, sl + .85); wall(L - .1, L + .2, 0, o - .3, sl + .85); g.set(P('concrete'), CD); { const c = [B.at(a - 1.2, 0), B.at(L, 0), B.at(L, o - .3), B.at(a - 1.2, o - .3)].flat(); g.flat(c, undefined, sl - .02); col.flat(c, undefined, sl - .02); }
  const n = 14; for (let i = 0; i < n; i++) { const t1 = a - 1.2 - i * .3, h = sl - .02 - (i + 1) * (sl - y) / n; g.set(P('concrete'), CD); B.box(t1 - .3, t1, h - .6, h, .02, o - .3, true, false); } bar(B, a - 1.2, sl + .9, a - 1.2 - n * .3, y + .9, o - .1);
  for (const t of [a - .9, (a + L) / 2, L]) { const q = B.at(t, o - .16); lantern(g, q[0], sl + .95, q[1], 2.2); }
}
/** North side: brick piers with sloping concrete beams between them, open to a stair. */
function north(T: Terrain, g: Geo, col: Col, top: number) {
  const B = new Bay(g, col, KANE[18], KANE[19], 1), L = B.L, y = T.at(-291, 116.5), n = 3, w = 1.5, s = (L - w) / n, hi = top - 1.5, mid = y + 4.3;
  for (let k = 0; k <= n; k++) { const t = w / 2 + k * s; g.set(P('brick'), BR); B.box(t - w / 2, t + w / 2, 47, top, -1.8, 0, true, false); }
  g.set(P('concrete'), CO); B.box(0, L, hi, top - .02, -1.5, -.1); for (let k = 0; k < n; k++) { const a = w + k * s, b = a + s - w; g.set(P('concrete'), CO); B.slope(a, b, mid, -.9, mid + 1.7, -.25); g.set(P('concrete'), CD); B.box(a, b, mid + 1.6, mid + 1.75, -1.4, -.22); B.box(a, b, mid - .1, mid, -1.4, -.86); B.slope(a, b, hi - 1.1, -1.3, hi, -.3); }
  g.set(P('brick'), [BR[0] * .6, BR[1] * .58, BR[2] * .56]); B.pane(0, L, y, hi, -4.6); doors(B, w + s * .5, 2, y, 2.4, -4.6); doors(B, w + s * 1.5 - w / 2, 2, y, 2.4, -4.6); g.set(P('concrete'), CS); { const c = [B.at(0, 0), B.at(L, 0), B.at(L, -4.6), B.at(0, -4.6)].flat(); g.flat(c, undefined, y + .02); col.flat(c, undefined, y + .02); g.flat(c, undefined, hi, -1); } { const p = B.at(0, -4.6), q = B.at(L, -4.6); col.wall(p[0], p[1], q[0], q[1], y - 1, hi); } for (const [t, k] of [[0, 1], [L, -1]] as const) { const p = B.at(t, 0), q = B.at(t, -4.6); g.set(P('brick'), [BR[0] * .7, BR[1] * .68, BR[2] * .66]); g.wall(p[0], p[1], q[0], q[1], y - 1, hi, B.u[0] * k, B.u[1] * k, y); }
  // the stair in the last bay, behind a stepped brick parapet
  const a = w + 2 * s, b = a + s - w, m = 16; for (let i = 0; i < m; i++) { g.set(P('concrete'), CD); B.box(a, b, y + i * .27, y + (i + 1) * .27, -1 - (i + 1) * .22, -1 - i * .22, i < 9, false); } bar(B, a + .15, y + 1, a + .15, y + 4.6, -.9, -4.4); bar(B, b - .15, y + 1, b - .15, y + 4.6, -.9, -4.4);
  cap(g, B.at(0, -.15), B.at(L, -.15), top);
}
const bar = (B: Bay, t0: number, y0: number, t1: number, y1: number, o0: number, o1 = o0) => { B.g.set(P('metal'), IRON); B.g.beam(B.v(t0, y0, o0), B.v(t1, y1, o1), .055); for (const f of [.04, .35, .66, .96]) { const y = y0 + (y1 - y0) * f, p = B.v(t0 + (t1 - t0) * f, y, o0 + (o1 - o0) * f); B.g.beam([p[0], y - .9, p[2]], p, .045); } };
/** A black post with a glass lantern. */
function lantern(g: Geo, x: number, y: number, z: number, h: number) { g.set(P('metal'), IRON); prism(g, x, y, z, .075, .05, h, 8); prism(g, x, y, z, .13, .1, .18, 8); prism(g, x, y + h, z, .1, .19, .08, 6); g.set(P('plaster'), [236, 226, 196]); prism(g, x, y + h + .08, z, .15, .2, .4, 6); g.set(P('metal'), IRON); prism(g, x, y + h + .48, z, .26, .03, .2, 6); prism(g, x, y + h + .68, z, .03, .01, .12, 6); }
function prism(g: Geo, x: number, y: number, z: number, r0: number, r1: number, h: number, n: number, a0 = 0, cx = x, cz = z) { for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.28319, b = a0 + (i + 1) / n * 6.28319, m = (a + b) / 2, q = Math.hypot(h, r0 - r1), w = 2 * r0 * Math.sin(Math.PI / n); g.quad([x + Math.cos(a) * r0, y, z + Math.sin(a) * r0], [x + Math.cos(b) * r0, y, z + Math.sin(b) * r0], [cx + Math.cos(b) * r1, y + h, cz + Math.sin(b) * r1], [cx + Math.cos(a) * r1, y + h, cz + Math.sin(a) * r1], [Math.cos(m) * h / q, (r0 - r1) / q, Math.sin(m) * h / q], [0, 0, w, 0, w, h, 0, h]); if (r1 > .02) g.tri([cx + Math.cos(a) * r1, y + h, cz + Math.sin(a) * r1], [cx + Math.cos(b) * r1, y + h, cz + Math.sin(b) * r1], [cx, y + h, cz], [0, 1, 0], [0, 0, w, 0, w / 2, r1]); } }
/** The carillon on the stair tower: an open steel frame with its bells in rows. */
function bells(g: Geo, x: number, z: number, y: number) {
  const a = .17, c = Math.cos(a), s = Math.sin(a), at = (u: number, w: number): P2 => [x + c * u - s * w, z + s * u + c * w], S: V3 = [58, 60, 62], R = 1.75, h = 3.7;
  g.set(P('metal'), S); for (const u of [-R, 0, R]) for (const w of [-R, R]) { const q = at(u, w); g.box(q[0], y, q[1], .13, h, .13, c, s); } for (let i = 0; i < 4; i++) { const Y = y + .7 + i * .95; g.set(P('metal'), S); for (const w of [-R, 0, R]) { const q = at(0, w); g.box(q[0], Y, q[1], R * 2, .1, .1, c, s, true); } for (const u of [-R, R]) { const q = at(u, 0); g.box(q[0], Y, q[1], .1, .1, R * 2, c, s, true); } g.set(P('metal'), [104, 90, 60]); for (const w of [-R, 0, R]) for (let j = 0; j < 4; j++) { const r = .27 - i * .045, q = at(-1.25 + j * .83, w); prism(g, q[0], Y - r * 1.7, q[1], r, r * .72, r * .5, 10); prism(g, q[0], Y - r * 1.2, q[1], r * .72, r * .5, r * 1.1, 10); } }
}

/** The three shafts that breathe for the garage under the square: solid brick from the paving to the top, close together with dark slots between them. */
export function shafts(T: Terrain) {
  const g = new Geo(-315, 198), col = new Col(), S: [P2[], number][] = [[[[-320.5, 193.5], [-320.5, 196.6], [-315.8, 196.6], [-315.8, 193.4]], 90.6], [[[-310.3, 196.5], [-315.1, 195.3], [-315, 199], [-310.2, 198.9]], 87.5], [[[-318.5, 198.1], [-318.4, 201.7], [-315.8, 201.6], [-315.9, 198]], 84.5]];
  for (const [R, top] of S) {
    const y0 = Math.min(...R.map(p => T.at(...p))) - .8; R.forEach((a, i) => { const b = R[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; if (inside([(a[0] + b[0]) / 2 + nx * .05, (a[1] + b[1]) / 2 + nz * .05], R)) { nx = -nx; nz = -nz; } g.set(P('brick'), BR); g.wall(a[0], a[1], b[0], b[1], y0, top, nx, nz, y0); cap(g, [a[0] - nx * .12, a[1] - nz * .12], [b[0] - nx * .12, b[1] - nz * .12], top, .2, .42); col.wall(a[0], a[1], b[0], b[1], y0, top); g.set(P('metal'), [92, 88, 80]); g.box((a[0] + b[0]) / 2 + nx * .02, y0, (a[1] + b[1]) / 2 + nz * .02, L, .95, .05, (b[0] - a[0]) / L, (b[1] - a[1]) / L); });
    g.set(P('gravelroof'), [70, 66, 60]); g.flat(R.flat(), undefined, top - .5); col.flat(R.flat(), undefined, top);
  }
  // black joints where the shafts nearly touch
  g.set(P('metal'), [12, 11, 11]); for (const [x, z, w, d] of [[-315.45, 196, .55, .5], [-317, 197.35, 2.2, 1.2], [-315.4, 198.6, .7, .6]]) g.box(x, 46.5, z, w, 37.6, d); return { g, col };
}
/** The long cloth banners on the south faces of the shafts. */
export function banners(): THREE.Object3D {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 2048; const x = cv.getContext('2d')!; const cloth = (X: number, word: string, bg: string, fg: string) => { x.fillStyle = bg; x.fillRect(X, 0, 256, 2048); x.fillStyle = fg; x.fillRect(X + 14, 14, 228, 200); x.fillStyle = bg; x.font = '900 170px Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('W', X + 128, 122); x.fillStyle = fg; x.font = '800 150px sans-serif'; const n = word.length; [...word].forEach((c, i) => x.fillText(c, X + 128, 330 + i * 1600 / Math.max(1, n - 1) * .97)); for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(0,0,0,${.02 + (i % 5) * .008})`; x.fillRect(X, i * 52, 256, 22); } }; cloth(0, 'HUSKIES', '#4b2e83', '#e8d3a2'); cloth(256, 'SEATTLE', '#e8d3a2', '#4b2e83');
  const t = still(new THREE.CanvasTexture(cv)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map: t, roughness: .85, side: THREE.DoubleSide }), o = new THREE.Group();
  for (const [a, b, u, y0, y1] of [[[-318.25, 201.76], [-316.05, 201.68], 0, 52, 66], [[-314.2, 199.05], [-311.6, 198.99], .5, 52.6, 68]] as [P2, P2, number, number, number][]) {
    const n = 14, k = 3, p: number[] = [], uv: number[] = [], ix: number[] = [], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L; for (let j = 0; j <= n; j++) for (let i = 0; i <= k; i++) { const f = i / k, v = j / n, d = .06 + Math.sin(v * 9 + f * 2) * .03 + Math.sin(f * Math.PI) * .05; p.push(a[0] + (b[0] - a[0]) * f + nx * d, y0 + (y1 - y0) * v, a[1] + (b[1] - a[1]) * f + nz * d); uv.push(u + f * .5, v); if (j < n && i < k) { const c = j * (k + 1) + i; ix.push(c, c + 1, c + k + 2, c, c + k + 2, c + k + 1); } }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(ix); q.computeVertexNormals(); const e = new THREE.Mesh(q, m); e.receiveShadow = true; o.add(e);
  } return o;
}

/** Low angular seats of exposed aggregate round brick beds, where the bands in the paving bend. */
const SEATS: [P2[], number][] = [
  [[[-309.4, 234.8], [-305.6, 238.7], [-299.2, 235.2], [-289.6, 227.4]], 1], [[[-322.5, 233], [-313.2, 238.4], [-311.4, 243.2], [-314.2, 249.4]], 1], [[[-279.5, 235.6], [-291.2, 238.3], [-295.2, 241.2], [-294.3, 246.4]], -1], [[[-297.4, 251.6], [-284.6, 257.2]], 1],
];
export function square(T: Terrain, ob: P2) {
  const g = new Geo(-290, 230), col = new Col(), AG: V3 = [126, 116, 99], W = .62;
  for (const [R, s] of SEATS) {
    // each run is mitred into the next, sits level and is let into the slope
    const y = Math.max(...R.map(p => T.at(...p))) + .44, n = R.length, off = R.map((p, i): P2 => { const a = R[Math.max(0, i - 1)], b = R[Math.min(n - 1, i + 1)]; const d = (u: P2, v: P2): P2 => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [(v[0] - u[0]) / l, (v[1] - u[1]) / l]; }, e = i ? d(a, p) : d(p, b), f = i < n - 1 ? d(p, b) : e, m: P2 = [-(e[1] + f[1]) * s, (e[0] + f[0]) * s], l = Math.hypot(...m), c = (m[0] * -e[1] + m[1] * e[0]) / l * s; return [p[0] + m[0] / l * W / Math.max(.5, c), p[1] + m[1] / l * W / Math.max(.5, c)]; });
    for (let i = 0; i < n - 1; i++) { const a = R[i], b = R[i + 1], A = off[i], B = off[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / L * s, nz = -(b[0] - a[0]) / L * s, lo = Math.min(T.at(...a), T.at(...b)) - .5; g.set(P('concrete'), AG); g.wall(a[0], a[1], b[0], b[1], lo, y, nx, nz, lo); g.wall(B[0], B[1], A[0], A[1], lo, y, -nx, -nz, lo); g.set(P('concrete'), [140, 130, 112]); g.quad([a[0], y, a[1]], [b[0], y, b[1]], [B[0], y, B[1]], [A[0], y, A[1]], [0, 1, 0], [0, 0, L, 0, L, W, 0, W]); g.set(P('concrete'), CS); g.wall(a[0] + nx * .004, a[1] + nz * .004, b[0] + nx * .004, b[1] + nz * .004, y - .13, y - .105, nx, nz); col.wall(a[0], a[1], b[0], b[1], lo, y); col.wall(A[0], A[1], B[0], B[1], lo, y); col.quad([a[0], y, a[1]], [b[0], y, b[1]], [B[0], y, B[1]], [A[0], y, A[1]]); }
    for (const [p, q, r] of [[R[0], off[0], R[1]], [R[n - 1], off[n - 1], R[n - 2]]]) { const l = Math.hypot(p[0] - r[0], p[1] - r[1]); g.set(P('concrete'), AG); g.wall(p[0], p[1], q[0], q[1], y - 1.2, y, (p[0] - r[0]) / l, (p[1] - r[1]) / l, y - 1.2); col.wall(p[0], p[1], q[0], q[1], y - 1.2, y); }
  }
  // the obelisk stands on a wide, low, uneven polygon with a kerb, sloping up to the pyramid
  const y = T.at(...ob), K: P2[] = [[-6.1, -1.2], [-3.4, -4.7], [2.2, -5.2], [6.3, -2.4], [5.4, 2.9], [.6, 5.6], [-4.4, 3.9]].map(([a, b]) => [ob[0] + a, ob[1] + b]), kr = K.map(p => T.at(...p) + .3), pt = y + .5; g.set(P('concrete'), AG);
  K.forEach((a, i) => { const b = K[(i + 1) % K.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ka = kr[i], kb = kr[(i + 1) % K.length], f = (p: P2, k: number): P2 => [ob[0] + (p[0] - ob[0]) * k, ob[1] + (p[1] - ob[1]) * k], n: P2 = [(a[0] + b[0]) / 2 - ob[0], (a[1] + b[1]) / 2 - ob[1]], l = Math.hypot(...n); const a1 = f(a, .93), b1 = f(b, .93), a2 = f(a, .42), b2 = f(b, .42), q = (p: P2, h: number): V3 => [p[0], h, p[1]]; g.set(P('concrete'), AG); g.quad(q(a, y - 2), q(b, y - 2), q(b, kb), q(a, ka), [n[0] / l, 0, n[1] / l], [0, 0, L, 0, L, 2, 0, 2]); g.set(P('concrete'), [140, 130, 112]); g.quad(q(a, ka), q(b, kb), q(b1, kb), q(a1, ka), [0, 1, 0], [0, 0, L, 0, L, .4, 0, .4]); g.set(P('concrete'), [118, 109, 93]); g.quad(q(a1, ka - .04), q(b1, kb - .04), q(b2, pt), q(a2, pt), [n[0] / l * .1, .995, n[1] / l * .1], [0, 0, L, 0, L * .5, 2.6, 0, 2.6]); g.tri(q(a2, pt), q(b2, pt), q(ob, pt), [0, 1, 0], [0, 0, L * .4, 0, L * .2, 2]); col.quad(q(a, y - 2), q(b, y - 2), q(b, kb), q(a, ka)); col.quad(q(a, ka), q(b, kb), q(b2, pt), q(a2, pt)); col.tri(q(a2, pt), q(b2, pt), q(ob, pt)); });
  return { g, col };
}
