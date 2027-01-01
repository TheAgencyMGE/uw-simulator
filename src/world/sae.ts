/**
 * Sigma Alpha Epsilon (Washington Alpha), 4506 17th Ave NE (building id 2359).
 * 1925 Tudor-Jacobethan brick house by Stuart & Wheatley, 1968 north addition
 * by Walker & McGough, NW courtyard, 45-degree front approach and twin gold seated lions.
 * Aligned to the King County parcel azimuth, 2025 survey (edms_11768805), 1994 drawings
 * (A1.0/A3.0-A3.3), and the in-game sidewalk-to-alley corridor (target: Aug-Sep 2025).
 * Also includes the east alleyway corridor, north parking lot, and east neighbor (#2290)
 * so the full SAE surroundings render in one architecture mesh and one collider.
 */
import { still } from '../core/shed';
import * as THREE from 'three';
import { Geo, Col, type V3 } from './geo';
import { PLAIN, GLASS, layer, type LAYERS } from './spec';
import { Kit, KM, kitMat, type PO } from './kit';
import { U } from './materials';
import { BARE } from './grass';
import { Rng, type Terrain } from './types';

export const SAE_ID = 2359;
export const SAE_SURROUND_IDS = [2290];
export const SAE_CENTER = { x: -257.5, z: -411.5, r: 58 };
let bareAdded = false;
let alleyBareAdded = false;
let eastBareAdded = false;

// Local building frame: t = 0 is the 1925 north-porch north wall (T_NP), e = 0 is the 1925 main west wall.
// +t runs south (left-to-right from 17th Ave NE), +e runs east (into the lot), +y runs up (meters NAVD88).
// Inside localGroup and Kit, local Three.js coordinates map as (x = e, y = worldY, z = t).
const OX = -281.30, OZ = -404.05;
const YAW = -0.001257; // -0.07202 deg; -t (north) = +0.072 deg E of grid N
const UX = Math.sin(YAW), UZ = Math.cos(YAW); // -0.001257000, +0.999999210
const EX = UZ, EZ = -UX;                      // +0.999999210, +0.001257000

const P = (l: typeof LAYERS[number]) => PLAIN + layer(l);
const toW = (t: number, e: number): [number, number] => [OX + UX * t + EX * e, OZ + UZ * t + EZ * e];
const toL = (wx: number, wz: number): [number, number] => [
  (wx - OX) * UX + (wz - OZ) * UZ,
  (wx - OX) * EX + (wz - OZ) * EZ,
];
const toV = (t: number, e: number, y: number): V3 => [OX + UX * t + EX * e, y, OZ + UZ * t + EZ * e];
const toN = (dt: number, de: number, dy = 0): V3 => {
  const l = Math.hypot(dt, de, dy) || 1;
  return [(UX * dt + EX * de) / l, dy / l, (UZ * dt + EZ * de) / l];
};

// 2nd-floor south pavilion deck facing NE 45th St.
const Y_UPPER_DECK = 77.68;
const DJ_E = 7.74, DJ_T = 25.60;
const [djX, djZ] = toW(DJ_T, DJ_E);
/** World-space standing spot and facing yaw (south, toward NE 45th St) for the SAE DJ. */
export const SAE_DJ = { x: djX, y: Y_UPPER_DECK, z: djZ, yaw: YAW };
/** World-space positions for the two beat-synced LED PAR lenses on the DJ booth front corners. */
export const SAE_DJ_LIGHTS: V3[] = [
  toV(26.42, DJ_E - 0.80, Y_UPPER_DECK + 1.055),
  toV(26.42, DJ_E + 0.80, Y_UPPER_DECK + 1.055),
];

// Palette (sRGB 0..255 for the shared architecture shader, calibrated for bright ACES daylight).
// Cast-stone trim uses 'concrete' because the 'stone' layer tints brown and adds 1.15 m ashlar joints.
const BRICK_25: V3 = [108, 79, 57];
const BRICK_25D: V3 = [88, 63, 45];
const BRICK_68: V3 = [104, 72, 56];
const STONE: V3 = [150, 138, 116];
const STONE_D: V3 = [102, 95, 81];
const HOOD_D: V3 = [66, 60, 52];
const FOUND: V3 = [86, 89, 91];
const CONC_68: V3 = [92, 89, 82];
const SLATE: V3 = [72, 73, 76];
const ROOF_68: V3 = [166, 164, 158];
const ROOF_FLAT: V3 = [108, 106, 102];
const FRAME: V3 = [34, 30, 27];
const COPPER_DS: V3 = [66, 48, 36];
const FROST_68: V3 = [188, 190, 186];
const CONC: V3 = [136, 134, 129];
const CONC_D: V3 = [120, 118, 112];
const PED: V3 = [28, 28, 30];
const CURB_PU: V3 = [66, 60, 84];
const WALL_GR: V3 = [94, 93, 85];
const TIMBER: V3 = [72, 58, 46];
const FASCIA_68: V3 = [156, 148, 132];
const DARK_68: V3 = [68, 65, 59];
const SOFFIT_68: V3 = [142, 134, 120];
const DECK: V3 = [126, 86, 50];
const ROCK: V3 = [96, 92, 84];
const WOOD_DOOR: V3 = [140, 92, 48];
const POT: V3 = [144, 80, 52];

// Shared 1925 plan footprint coordinates in local (t, e).
const T_NP = 0.00;       // N porch north wall
const T_1925_N = 2.80;   // N porch depth = 2.80 m
const T_NG = 11.60;      // NW gable = 8.80 m (center T_NW_MID = 7.20)
const T_STAIR_N = 11.60; // E stairwell N edge (= T_NG)
const T_SE = 15.17;      // E stairwell = 3.57 m
const T_SG_SH = 16.94;   // SW gable N kneeler edge (0.76 m behind T_SG return wall)
const T_SG = 17.70;      // W central bay = 6.10 m; exposed SW gable = 5.85 m
const T_1925_S = 23.55;  // SE wing = 8.38 m; main = 20.75 m; full SW gable = 6.61 m
const T_PAV = 26.90;     // S pavilion depth = 3.35 m (11'-0")
const T_NW_MID = 7.20;
const T_SE_MID = 19.36;
const T_SW_MID = 20.245;

const E_NP = 0.00;       // flush with 1925 W wall
const E_NP_E = 7.25;     // N porch E wall = connecting-neck W wall
const E_SG = 0.85;       // SW gable step-back (2'-9")
const E_E25 = 13.40;     // 1925 main width (44'-0")
const E_SE = 14.62;      // SE wing E wall (+1.22 m = 4'-0")
const E_PAV0 = 4.08, E_PAV1 = 11.40; // 7.32 m (24'-0"), center 7.74

// 1925 W features & projecting Stair #2 enclosure.
const T_BAY0 = 11.65, T_BAY1 = 14.85, T_BAY = 13.25; // flat front 12.30..14.20, e = -0.75..0.00
const T_DOOR = 16.00;    // Door 100, F2 window, W-S dormer
const T_ST2_N = 1.72, E_ST2_E = 9.30; // Stair #2: t = 1.72..2.80, e = 7.25..9.30

// Shared 1968 north wing plan coordinates (exact A1.0 closure).
const T_NW = -15.41, T_NE = -12.36; // notch N-S = 3.05 m (10'-0")
const T_SW = -2.56, T_SE68 = 0.49;  // W-half = 12.85 m, E-half = 12.85 m
const E_W = 5.36, E_REC = 8.85;     // F1 overhang = 3.49 m (+0.71 m bay = 4.20 m)
const E_NOTCH = 13.74;              // 5.36 + 8.38 (27'-6")
const E_E68 = 20.09;                // 13.74 + 6.35 (20'-10")

// Site screen wall & Kappa Delta north boundary.
const E_SW = -3.60;      // west screen wall centerline (e = -3.69..-3.51)
const E_SW_IN = -3.51;   // west screen wall inner (east) face
const T_KD = -29.14;     // KD boundary centerline (wall t = -29.26..-29.02)

// Key elevations (meters NAVD88, anchored at Y_F1 = 74.28).
// Reference-only 1925 interior datums omitted for noUnusedLocals: Y_BSMT = 71.08, Y_F2 = 77.56, Y_F3 = 80.38.
const Y_SKIRT = 69.00;
const Y_SD = 71.26;
const Y_S_PLINTH_E = 71.75;
const Y_S_PLINTH_PAV = 72.31;
const Y_COURT = 73.56;
const Y_BF = 73.92;
const Y_DECK = 73.95;
const Y_NW_LAND = 73.96;
const Y_BASE = 74.02;
const Y_W_TERR = 74.10;
const Y_F1 = 74.28;
const Y_N_TERR = 74.28;
const Y_SOFFIT = 76.00;
const Y_BC = 76.00;
const Y_BELT = 76.43;
const Y_NPORCH = 77.70;
const Y_F3_68 = 79.29;
const Y_EAVE_E_STAIR = 81.31;
const Y_ROOF68 = 81.84;
const Y_NECK_ROOF = 81.84;
const Y_EAVE_C = 81.85;
const Y_EAVE_N = 81.85;
const Y_NECK_PAR = 82.08;
const Y_BRK_TOP = 82.15;
const Y_PAR68 = 82.57;
const Y_SH_GABLE = 83.38;
const Y_RIDGE_NW = 86.55;
const Y_RIDGE_SE = 86.55;
const Y_RIDGE_SW = Y_EAVE_C + ((Y_RIDGE_SE - Y_EAVE_C) / (T_1925_S - T_SE_MID)) * (T_1925_S - T_SW_MID); // 85.5573
const Y_PEAK_SW = 85.88;
const Y_CHIM_S = 86.75;
const Y_PEAK_SE = 86.85;
const Y_PEAK_NW = 86.88;
const Y_RIDGE_C = 87.37;
const Y_CHIM_N = 87.98;

// Site boundary centerlines in local (t, e).
// 17th Ave NE east sidewalk (w = 2.5 -> east edge swE(t) + 1.25; max err 0.0007 m)
const swE = (t: number) => -10.986 - 0.00487 * t;
// NE 45th St north sidewalk (w = 2.5 -> north edge sw45T(e) - 1.25; max err 0.0001 m)
const sw45T = (e: number) => 31.576 - 0.01328 * e;
// East alley (w = 4.2 -> west edge alleyE(t) - 2.10; max err 0.0022 m for t >= -22.58)
const alleyE = (t: number) => 26.208 + 0.00260 * t;

// Physical tile dimensions (meters) for piercedBrickTex() and addPiercedBrickPanel().
const PB_TEX_W = 1.28;
const PB_TEX_H = 1.96;

type Pt = [number, number];
type WinStyle = 'stone' | 'quoin' | 'hood' | 'ornate' | 'plain' | 'modern' | 'basement' | 'voussoir' | 'rear';
interface Win {
  s: number; w: number; y0: number; y1: number;
  cols?: number; rows?: number;
  transom?: number;
  transomFrac?: number;
  transomCol?: V3;
  transomH?: number;
  colFrac?: number[];
  rowFrac?: number[];
  upperColsOnly?: boolean;
  fineGrid?: [number, number];
  upperFineGrid?: [number, number];
  cameCol?: V3;
  cameW?: number;
  clearCenter?: boolean;
  blind?: boolean;
  frosted?: boolean;
  glassCol?: V3;
  style?: WinStyle; lit?: boolean;
  stoneMullion?: boolean;
  stoneTransom?: boolean;
  sill?: 'brick' | 'stone' | 'none';
  lintel?: 'brick' | 'flush' | 'none';
  noLintelStops?: boolean;
  rec?: number;
  arch?: number;
}

interface RailingOpts {
  bays?: number;
  subRail?: number;
  roundedEnds?: boolean;
  picketStep?: number;
  skipStartPost?: boolean;
  skipEndPost?: boolean;
  botRailY?: number;
  frieze?: boolean;
  postW?: number;
  picketW?: number;
  collide?: boolean;
}

interface GableOpts {
  bands?: number[];
  ventTouchBand?: boolean;
  yEdge0?: number;
  yEdge1?: number;
}

const rectCCW = (s0: number, s1: number, y0: number, y1: number): Pt[] => [[s0, y0], [s1, y0], [s1, y1], [s0, y1]];
const rectCW = (s0: number, s1: number, y0: number, y1: number): Pt[] => [[s0, y0], [s0, y1], [s1, y1], [s1, y0]];

/** Four-centered / soft Tudor arch outline, CW from bottom-left over crown to bottom-right. */
function archCW(c: number, hw: number, y0: number, ys: number, rise: number, n = 10): Pt[] {
  const out: Pt[] = [[c - hw, y0]];
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * (1 - i / n);
    const x = Math.cos(a) * hw;
    // Slight vertical fullness near the haunches gives a Tudor-round arch silhouette.
    const y = ys + Math.pow(Math.max(0, Math.sin(a)), 0.78) * rise;
    out.push([c + x, y]);
  }
  out.push([c + hw, y0]);
  return out;
}

/** Upright wall plane: s runs left-to-right when viewed from outside, o runs outward. */
class Wall {
  readonly L: number;
  readonly st: number; readonly se: number;
  readonly nt: number; readonly ne: number;
  readonly wn: V3; readonly wux: number; readonly wuz: number;
  constructor(public g: Geo, public t0: number, public e0: number, t1: number, e1: number, public base = Y_F1) {
    const dt = t1 - t0, de = e1 - e0;
    this.L = Math.hypot(dt, de);
    this.st = dt / this.L; this.se = de / this.L;
    // With (e, y, t) right-handed, outward normal = right x up = (se, 0, st) x (0, 1, 0) = (-st, 0, se) in (e, y, t).
    this.nt = this.se; this.ne = -this.st;
    this.wn = toN(this.nt, this.ne);
    this.wux = UX * this.st + EX * this.se;
    this.wuz = UZ * this.st + EZ * this.se;
  }
  pt(s: number, o = 0): [number, number] { return toW(this.t0 + this.st * s + this.nt * o, this.e0 + this.se * s + this.ne * o); }
  p(s: number, y: number, o = 0): V3 { const q = this.pt(s, o); return [q[0], y, q[1]]; }
  face(out: Pt[], holes: Pt[][], o = 0) {
    const v2 = (r: Pt[]) => r.map(q => new THREE.Vector2(q[0], q[1]));
    const all = [...out, ...holes.flat()];
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(v2(out), holes.map(v2))) {
      const A = all[i], B = all[j], C = all[k];
      this.g.tri(this.p(A[0], A[1], o), this.p(B[0], B[1], o), this.p(C[0], C[1], o), this.wn,
        [A[0], A[1] - this.base, B[0], B[1] - this.base, C[0], C[1] - this.base]);
    }
  }
  /** Extrudes a ribbon between depths o0 and o1 along r; side = 1 faces inward (reveal), -1 outward. */
  band(r: Pt[], o0: number, o1: number, side: number, close = false) {
    let cx = 0, cy = 0;
    for (const q of r) { cx += q[0] / r.length; cy += q[1] / r.length; }
    let u = 0;
    const lim = r.length + (close ? 1 : 0);
    for (let i = 0; i + 1 < lim; i++) {
      const A = r[i], B = r[(i + 1) % r.length], l = Math.hypot(B[0] - A[0], B[1] - A[1]);
      if (l < 1e-3) continue;
      let a = -(B[1] - A[1]) / l, b = (B[0] - A[0]) / l;
      if ((a * (cx - A[0]) + b * (cy - A[1])) * side < 0) { a = -a; b = -b; }
      const n: V3 = [a * this.wux, b, a * this.wuz];
      const d = Math.abs(o1 - o0);
      this.g.quad(this.p(A[0], A[1], o0), this.p(B[0], B[1], o0), this.p(B[0], B[1], o1), this.p(A[0], A[1], o1),
        n, [u, 0, u + l, 0, u + l, d, u, d]);
      u += l;
    }
  }
  bar(s: number, y0: number, w: number, h: number, o: number, d: number) {
    const q = this.pt(s, o);
    this.g.box(q[0], y0, q[1], w, h, d, this.wux, this.wuz, true);
  }
  /** Moulded band around an open CW arch outline (bottom-left -> crown -> bottom-right). */
  archTrim(r: Pt[], w: number, o0: number, o1: number) {
    const n = r.length;
    const big = r.map((q, i): Pt => {
      if (i === 0) return [q[0] - w, q[1]];
      if (i === n - 1) return [q[0] + w, q[1]];
      const a = r[i - 1], b = r[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [q[0] - (b[1] - a[1]) / l * w, q[1] + (b[0] - a[0]) / l * w];
    });
    this.face([...r, ...big.slice().reverse()], [], o1);
    this.band(big, o0, o1, -1);
    this.band(r, o0, o1, 1);
  }
  /** Draws a wall polygon with recessed glazed windows, frames, mullions and trim. */
  build(out: Pt[], mat: number, col: V3, wins: Win[], o = 0, depth?: number) {
    const g = this.g;
    const holes = wins.map(w => w.arch
      ? archCW(w.s, w.w / 2, w.y0, w.y1 - w.arch, w.arch, w.style === 'voussoir' ? 10 : 8)
      : rectCW(w.s - w.w / 2, w.s + w.w / 2, w.y0, w.y1));
    g.set(mat, col);
    this.face(out, holes, o);
    wins.forEach((w, idx) => {
      const h = w.y1 - w.y0, hw = w.w / 2, st = w.style ?? 'stone', hole = holes[idx];
      // Explicit w.rec wins, then caller-supplied depth, then per-style default.
      const rec = w.rec ?? depth ?? (st === 'basement' ? 0.14 : 0.2);
      const ys = w.y1 - (w.arch ?? 0);
      const archY = (sx: number) => {
        if (!w.arch) return w.y1;
        const nx = Math.max(-1, Math.min(1, (sx - w.s) / hw));
        return ys + Math.pow(Math.sqrt(Math.max(0, 1 - nx * nx)), 0.78) * w.arch;
      };
      const fracs = w.colFrac && w.colFrac.length > 0 ? w.colFrac : Array.from({ length: w.cols ?? 1 }, () => 1);
      const fSum = fracs.reduce((p, q) => p + q, 0) || 1;
      const edges: number[] = [w.s - hw];
      let acc = 0;
      for (const f of fracs) { acc += f / fSum; edges.push(w.s - hw + w.w * acc); }
      const trY = w.transom ?? (w.transomFrac !== undefined ? w.y0 + (ys - w.y0) * w.transomFrac : undefined);

      // Reveal lining
      if (st === 'stone' || st === 'quoin' || st === 'ornate') g.set(P('concrete'), STONE_D);
      else if (st === 'modern') g.set(P('concrete'), FASCIA_68);
      else g.set(mat, st === 'basement' ? [58, 60, 63] : BRICK_25D);
      this.band(hole, o - rec, o, 1, true);

      // Glazing: matte frosted pane or interior-mapped GLASS
      const go = o - rec + Math.min(0.01, rec * 0.2);
      const a = this.pt(w.s - hw, go), b = this.pt(w.s + hw, go);
      if (w.frosted || w.glassCol) {
        g.set(P('plaster'), w.glassCol ?? FROST_68);
        g.wall(a[0], a[1], b[0], b[1], w.y0, w.y1, this.wn[0], this.wn[2], w.y0);
      } else if (w.w > 1.5 && (edges.length !== 3 || !!w.colFrac || !!w.clearCenter || st === 'voussoir' || !!w.upperColsOnly)) {
        // materials.ts GLASS (sid = 90) inserts a 0.10 m center bar when vA.x > 1.5; clamp vA.x to 1.48 for open wide panes.
        g.set(GLASS, FRAME, 1.48, h, w.lit ? 3 : 2);
        g.quad([a[0], w.y0, a[1]], [b[0], w.y0, b[1]], [b[0], w.y1, b[1]], [a[0], w.y1, a[1]],
          this.wn, [0.06, 0, 1.42, 0, 1.42, h, 0.06, h]);
      } else {
        g.set(GLASS, FRAME, w.w, h, w.lit ? 3 : 2);
        g.wall(a[0], a[1], b[0], b[1], w.y0, w.y1, this.wn[0], this.wn[2], w.y0);
      }
      if (w.blind) {
        const by1 = ys - 0.04, by0 = w.y0 + (by1 - w.y0) * 0.22;
        if (by1 > by0 + 0.08) {
          const bo = o - rec + Math.min(0.022, rec * 0.35);
          g.set(P('concrete'), [168, 166, 158]);
          this.face(rectCCW(w.s - hw + 0.03, w.s + hw - 0.03, by0, by1), [], bo);
          g.set(P('concrete'), [122, 120, 114]);
          this.bar(w.s, by0, w.w - 0.06, 0.028, bo + 0.004, 0.016);
        }
      }

      // Dark outer sash, mullions, transom and row bars (scaled cleanly for shallow recesses)
      const fd = Math.min(0.065, Math.max(0.024, rec * 0.72));
      const fo = o - rec + Math.min(0.045, rec * 0.52);
      g.set(P('concrete'), FRAME);
      const ft = st === 'voussoir' ? 0.038 : 0.05;
      this.bar(w.s, w.y0, w.w, ft, fo, fd);
      if (!w.arch) this.bar(w.s, w.y1 - ft, w.w, ft, fo, fd);
      this.bar(w.s - hw + ft / 2, w.y0, ft, ys - w.y0, fo, fd);
      this.bar(w.s + hw - ft / 2, w.y0, ft, ys - w.y0, fo, fd);
      const my0 = w.upperColsOnly && trY !== undefined ? trY : w.y0;
      const md = Math.min(0.072, fd + 0.008);
      for (let c = 1; c < edges.length - 1; c++) {
        const sx = edges[c], mh = archY(sx) - my0;
        if (mh <= 0.02) continue;
        if (w.stoneMullion) {
          g.set(P('concrete'), STONE_D);
          this.bar(sx, my0, 0.072, mh, o - rec * 0.48, rec * 0.74);
          g.set(P('concrete'), FRAME);
          this.bar(sx - 0.048, my0, 0.028, mh, fo + 0.004, Math.min(0.055, fd));
          this.bar(sx + 0.048, my0, 0.028, mh, fo + 0.004, Math.min(0.055, fd));
          g.set(P('concrete'), FRAME);
        } else {
          this.bar(sx, my0, st === 'voussoir' ? 0.048 : 0.068, mh, fo + 0.006, md);
        }
      }
      if (trY !== undefined) {
        if (w.stoneMullion || w.stoneTransom) {
          const th = w.transomH ?? 0.068;
          g.set(P('concrete'), w.transomCol ?? STONE_D);
          this.bar(w.s, trY - th / 2, w.w, th, o - rec * 0.50, rec * 0.72);
          g.set(P('concrete'), FRAME);
        } else {
          const th = w.transomH ?? 0.06;
          if (w.transomCol) g.set(P('concrete'), w.transomCol);
          this.bar(w.s, trY - th / 2, w.w, th, fo + 0.006, md);
          if (w.transomCol) g.set(P('concrete'), FRAME);
        }
      }
      const topY = trY ?? ys;
      const rFracs = w.rowFrac && w.rowFrac.length > 0
        ? w.rowFrac
        : Array.from({ length: w.rows ?? 1 }, () => 1);
      const rSum = rFracs.reduce((p, q) => p + q, 0) || 1;
      const rEdges: number[] = [w.y0];
      let rAcc = 0;
      for (const f of rFracs) { rAcc += f / rSum; rEdges.push(w.y0 + (topY - w.y0) * rAcc); }
      for (let r = 1; r < rEdges.length - 1; r++) {
        this.bar(w.s, rEdges[r] - 0.016, w.w, 0.032, fo + 0.004, Math.min(0.04, fd));
      }

      // Optional fine leaded-glass muntin grid (subtle light-gray cames by default on 'voussoir')
      const fg = w.fineGrid ?? (st === 'voussoir' ? [3, 4] : undefined);
      if (fg) {
        const [gc, gr] = fg;
        const cw = w.cameW ?? (st === 'voussoir' ? 0.010 : 0.022);
        const cd = st === 'voussoir' ? Math.min(0.014, fd * 0.5) : Math.min(0.026, fd * 0.6);
        const cc: V3 = w.cameCol ?? (st === 'voussoir' ? [118, 122, 126] : FRAME);
        const totalC = (edges.length - 1) * gc;
        const marginC = totalC >= 6 ? 2 : 1;
        const hasClear = !!w.clearCenter && totalC >= 3 && gr >= 2;
        const cx0 = w.s - hw + w.w * (marginC / totalC);
        const cx1 = w.s + hw - w.w * (marginC / totalC);
        const cy0 = w.y0 + (topY - w.y0) / gr;
        const cy1 = gr >= 3 ? w.y0 + ((topY - w.y0) * (gr - 1)) / gr : topY;
        const eps = 1e-3;
        g.set(P('concrete'), cc);
        for (let c = 0; c < edges.length - 1; c++) {
          const x0 = edges[c], x1 = edges[c + 1];
          for (let i = 1; i < gc; i++) {
            const mx = x0 + ((x1 - x0) * i) / gc;
            const yHi = archY(mx) - 0.015;
            if (hasClear && mx > cx0 + eps && mx < cx1 - eps) {
              if (cy0 - w.y0 > 0.04) this.bar(mx, w.y0, cw, cy0 - w.y0, fo + 0.002, cd);
              if (yHi - cy1 > 0.04) this.bar(mx, cy1, cw, yHi - cy1, fo + 0.002, cd);
            } else if (yHi - w.y0 > 0.04) {
              this.bar(mx, w.y0, cw, yHi - w.y0, fo + 0.002, cd);
            }
          }
        }
        const xL = w.s - hw + ft / 2, xR = w.s + hw - ft / 2;
        for (let j = 1; j < gr; j++) {
          const my = w.y0 + ((topY - w.y0) * j) / gr;
          if (hasClear && my > cy0 + eps && my < cy1 - eps) {
            if (cx0 - xL > 0.03) this.bar((xL + cx0) / 2, my - cw / 2, cx0 - xL, cw, fo + 0.002, cd);
            if (xR - cx1 > 0.03) this.bar((cx1 + xR) / 2, my - cw / 2, xR - cx1, cw, fo + 0.002, cd);
          } else {
            this.bar(w.s, my - cw / 2, w.w - ft, cw, fo + 0.002, cd);
          }
        }
        if (trY !== undefined && ys - trY > 0.42) {
          this.bar(w.s, (trY + ys) / 2 - cw / 2, w.w - ft, cw, fo + 0.002, cd);
        }
        if (w.arch) {
          if (trY === undefined || Math.abs(trY - ys) > 0.12) {
            this.bar(w.s, ys - cw / 2, w.w - ft, cw, fo + 0.002, cd);
          }
          const ar = Math.max(1, Math.round(w.arch / 0.32));
          for (let j = 1; j < ar; j++) {
            const sr = Math.pow(j / ar, 1 / 0.78);
            const ahw = hw * Math.sqrt(Math.max(0, 1 - sr * sr)) - ft * 0.5;
            if (ahw > 0.08) this.bar(w.s, ys + (w.arch * j) / ar - cw / 2, ahw * 2, cw, fo + 0.002, cd);
          }
        }
      }

      // Optional upper-sash-only muntin grid (e.g. [3, 2] for 6-over-1 double-hung)
      if (w.upperFineGrid) {
        const [uc, ur] = w.upperFineGrid;
        const uy0 = trY !== undefined && rEdges.length === 2 ? trY
          : rEdges.length >= 3 ? rEdges[rEdges.length - 2] : (w.y0 + ys) / 2;
        const cw = w.cameW ?? 0.018, cd = Math.min(0.024, fd * 0.6);
        g.set(P('concrete'), w.cameCol ?? FRAME);
        for (let c = 0; c < edges.length - 1; c++) {
          const x0 = edges[c], x1 = edges[c + 1];
          for (let i = 1; i < uc; i++) {
            const mx = x0 + ((x1 - x0) * i) / uc;
            const mh = archY(mx) - uy0 - 0.015;
            if (mh > 0.04) this.bar(mx, uy0, cw, mh, fo + 0.002, cd);
          }
        }
        for (let j = 1; j < ur; j++) {
          this.bar(w.s, uy0 + ((ys - uy0) * j) / ur - cw / 2, w.w - ft, cw, fo + 0.002, cd);
        }
      }

      if (w.arch) {
        g.set(P('concrete'), FRAME);
        const segs = st === 'voussoir' ? 10 : 8;
        const inner = archCW(w.s, Math.max(0.05, hw - ft), w.y0, ys, Math.max(0.02, w.arch - ft), segs).slice(1, -1);
        this.archTrim(inner, ft, fo - 0.02, fo + 0.028);
      }

      // Exterior sill/lintel helpers and per-style trim
      const drawSill = (kind: 'brick' | 'stone' | 'none', extraW: number, sh: number, flush = false) => {
        if (kind === 'none') return;
        if (kind === 'stone') {
          g.set(P('concrete'), STONE_D);
          this.bar(w.s, w.y0 - sh, w.w + extraW, sh, o + 0.022, 0.11);
        } else if (flush) {
          g.set(P('brickold'), [102, 74, 53]);
          this.bar(w.s, w.y0 - sh, w.w + 0.02, sh, o + 0.002, 0.016);
        } else {
          g.set(P('brickold'), BRICK_25D);
          this.bar(w.s, w.y0 - sh, w.w + 0.06, sh, o + 0.014, 0.055);
        }
      };
      const drawBrickLintel = (kind: 'brick' | 'flush' | 'none') => {
        if (kind === 'none') return;
        g.set(P('brickold'), BRICK_25D);
        if (kind === 'flush') this.bar(w.s, w.y1, w.w + 0.08, 0.16, o + 0.003, 0.012);
        else this.bar(w.s, w.y1, w.w + 0.14, 0.19, o + 0.015, 0.04);
      };

      if (st === 'stone' || st === 'quoin' || st === 'ornate') {
        const tw = 0.115;
        const sk = w.sill ?? 'stone';
        if (sk === 'stone') {
          g.set(P('concrete'), STONE_D);
          this.bar(w.s, w.y0 - 0.105, w.w + tw * 2 + 0.08, 0.105, o + 0.025, 0.13);
        } else {
          drawSill(sk, tw * 2 + 0.04, 0.095);
        }
        g.set(P('concrete'), STONE);
        if (w.arch) {
          this.archTrim(hole, tw, o - 0.01, o + 0.055);
        } else {
          if (w.lintel !== 'none') this.bar(w.s, w.y1, w.w + tw * 2 + 0.04, 0.13, o + 0.025, 0.07);
          for (const sg of [-1, 1]) {
            this.bar(w.s + sg * (hw + tw / 2), w.y0, tw, h, o + 0.022, 0.06);
            if (st === 'quoin') {
              const nq = Math.max(2, Math.floor(h / 0.38));
              for (let q = 0; q < nq; q += 2) {
                const qy = w.y0 + (q + 0.16) * (h / nq), qh = Math.min(0.20, (h / nq) * 0.68);
                this.bar(w.s + sg * (hw + tw + 0.038), qy, 0.075, qh, o + 0.02, 0.055);
              }
            }
          }
        }
        if (st === 'ornate') {
          // Carved cast-stone pediment/crest & scrolls above the center 3rd-floor NW-gable window.
          g.set(P('concrete'), STONE_D);
          this.bar(w.s, w.y1 + 0.13, w.w + 0.38, 0.085, o + 0.045, 0.11);
          g.set(P('concrete'), STONE);
          this.bar(w.s, w.y1 + 0.215, w.w * 0.72, 0.32, o + 0.042, 0.10);
          this.bar(w.s, w.y1 + 0.535, w.w * 0.38, 0.22, o + 0.045, 0.10);
          g.set(P('concrete'), STONE_D);
          this.bar(w.s, w.y1 + 0.27, w.w * 0.36, 0.22, o + 0.075, 0.06);
          for (const sg of [-1, 1]) {
            g.set(P('concrete'), STONE);
            this.bar(w.s + sg * (hw + 0.11), w.y1 + 0.215, 0.12, 0.20, o + 0.04, 0.09);
            this.bar(w.s + sg * (hw + tw + 0.035), w.y1 - 0.12, 0.07, 0.16, o + 0.02, 0.055);
          }
        }
      } else if (st === 'voussoir') {
        // Flush same-tone brick rowlock sill and barely-proud (0.008 m) same-tone radial brick voussoirs.
        drawSill(w.sill ?? 'brick', 0.02, 0.09, true);
        if (w.lintel !== 'none') {
          if (w.arch) {
            const rise = w.arch, vh = 0.20, oV = o + 0.008;
            const aPt = (u: number): Pt => {
              const ang = Math.PI * (1 - u);
              return [w.s + Math.cos(ang) * hw, ys + Math.pow(Math.max(0, Math.sin(ang)), 0.78) * rise];
            };
            const aN = (u: number): Pt => {
              const pA = aPt(Math.max(0, u - 0.015)), pB = aPt(Math.min(1, u + 0.015));
              const l = Math.hypot(pB[0] - pA[0], pB[1] - pA[1]) || 1;
              return [-(pB[1] - pA[1]) / l, (pB[0] - pA[0]) / l];
            };
            const nv = Math.max(9, Math.round((Math.PI * hw) / 0.13) | 1);
            for (let i = 0; i < nv; i++) {
              const u0 = (i + 0.06) / nv, u1 = (i + 0.94) / nv;
              const p0 = aPt(u0), p1 = aPt(u1), n0 = aN(u0), n1 = aN(u1);
              const q0: Pt = [p0[0] + n0[0] * vh, p0[1] + n0[1] * vh];
              const q1: Pt = [p1[0] + n1[0] * vh, p1[1] + n1[1] * vh];
              g.set(P('brickold'), i % 2 === 0 ? [106, 77, 55] : [100, 72, 51]);
              this.face([p0, p1, q1, q0], [], oV);
              this.band([p0, q0, q1, p1], o - 0.002, oV, -1, true);
            }
          } else {
            drawBrickLintel(w.lintel ?? 'flush');
          }
        }
      } else if (st === 'rear') {
        drawSill(w.sill ?? 'brick', 0.12, 0.085, false);
        drawBrickLintel(w.lintel ?? 'brick');
      } else if (st === 'hood') {
        drawSill(w.sill ?? 'stone', 0.16, 0.095, false);
        if (w.lintel !== 'none') {
          g.set(P('concrete'), HOOD_D);
          this.bar(w.s, w.y1 + 0.01, w.w + 0.24, 0.105, o + 0.04, 0.11);
          if (!w.noLintelStops) {
            for (const sg of [-1, 1]) this.bar(w.s + sg * (hw + 0.08), w.y1 - 0.12, 0.085, 0.15, o + 0.038, 0.10);
          }
        }
      } else if (st === 'modern') {
        const sk = w.sill ?? 'brick';
        if (sk === 'stone') {
          g.set(P('concrete'), FASCIA_68);
          this.bar(w.s, w.y0 - 0.08, w.w + 0.12, 0.08, o + 0.03, 0.11);
        } else if (sk === 'brick') {
          g.set(P('concrete'), DARK_68);
          this.bar(w.s, w.y0 - 0.065, w.w + 0.06, 0.065, o + 0.02, 0.08);
        }
        const lk = w.lintel ?? 'brick';
        if (lk !== 'none') {
          g.set(P('concrete'), FASCIA_68);
          if (lk === 'flush') this.bar(w.s, w.y1, w.w + 0.12, 0.10, o + 0.02, 0.06);
          else this.bar(w.s, w.y1, w.w + 0.16, 0.14, o + 0.055, 0.16);
        }
      } else if (st === 'plain') {
        drawSill(w.sill ?? 'stone', 0.12, 0.085, false);
        if (w.lintel) drawBrickLintel(w.lintel);
      } else if (st === 'basement') {
        if (w.sill) drawSill(w.sill, 0.08, 0.07, true);
        if (w.lintel) drawBrickLintel(w.lintel);
      }
    });
  }
}

/** Creates a CanvasTexture when running in a browser; returns null during Node SSR tests. */
function makeTex(w: number, h: number, draw: (x: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  if (!x) return null;
  draw(x, w, h);
  const t = still(new THREE.CanvasTexture(c));
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Draws a classic heraldic shield silhouette centered at (cx, cy). */
function shieldPath(x: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number) {
  x.beginPath();
  x.moveTo(cx - w / 2, cy - h * 0.48);
  x.lineTo(cx + w / 2, cy - h * 0.48);
  x.lineTo(cx + w / 2, cy + h * 0.02);
  x.quadraticCurveTo(cx + w * 0.44, cy + h * 0.34, cx, cy + h * 0.52);
  x.quadraticCurveTo(cx - w * 0.44, cy + h * 0.34, cx - w / 2, cy + h * 0.02);
  x.closePath();
}

/** Carved cast-stone SAE heraldic cartouche above the west front door (transparent outer corners; pass alpha: true to decal). */
function stoneCrestTex(): THREE.CanvasTexture | null {
  return makeTex(256, 256, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    // Rounded Jacobethan cartouche outline with a subtle pointed ogee drop at bottom center
    const cartouche = (pad: number) => {
      const l = 12 + pad, r = w - 12 - pad, t = 8 + pad, b = h - 24 - pad, cx = w / 2;
      x.beginPath();
      x.moveTo(l + 30, t);
      x.quadraticCurveTo(cx, t - 4, r - 30, t);
      x.quadraticCurveTo(r, t + 4, r, t + 36);
      x.quadraticCurveTo(r + 6, h * 0.46, r - 4, b - 24);
      x.quadraticCurveTo(r - 10, b, cx + 28, b + 4);
      x.quadraticCurveTo(cx + 8, b + 6, cx, b + 20 - pad * 0.3);
      x.quadraticCurveTo(cx - 8, b + 6, cx - 28, b + 4);
      x.quadraticCurveTo(l + 10, b, l + 4, b - 24);
      x.quadraticCurveTo(l - 6, h * 0.46, l, t + 36);
      x.quadraticCurveTo(l, t + 4, l + 30, t);
      x.closePath();
    };
    cartouche(0);
    x.fillStyle = '#9b8f78'; x.fill();
    x.lineWidth = 6; x.strokeStyle = '#4c4232'; x.stroke();
    cartouche(10);
    x.fillStyle = '#7d725e'; x.fill();
    x.lineWidth = 3.5; x.strokeStyle = '#564b39'; x.stroke();

    x.save();
    cartouche(8);
    x.clip();
    // Flowing carved acanthus mantling scrolls framing the shield
    for (const sg of [-1, 1]) {
      x.save();
      x.translate(w / 2, h / 2 - 2);
      x.scale(sg, 1);
      for (const [px, py, rx, ry, rot] of [
        [66, -42, 28, 17, -0.5], [78, -8, 26, 19, 0.3], [74, 30, 24, 17, -0.4],
        [54, 60, 22, 14, 0.5], [42, -66, 25, 15, -0.2],
      ]) {
        x.fillStyle = '#42392b';
        x.beginPath(); x.ellipse(px + 4, py + 6, rx, ry, rot, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#9f927a';
        x.beginPath(); x.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2); x.fill();
        x.strokeStyle = '#564b39'; x.lineWidth = 3.5; x.stroke();
      }
      x.restore();
    }
    // Helm & crest crown
    x.fillStyle = '#433a2c'; x.beginPath(); x.ellipse(131, 56, 29, 22, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#a4977f'; x.beginPath(); x.ellipse(128, 50, 27, 21, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#524837'; x.lineWidth = 3.5; x.stroke();
    // Main shield with carved drop shadow and quartered relief
    shieldPath(x, 133, 133, 114, 128); x.fillStyle = '#3b3326'; x.fill();
    shieldPath(x, 128, 126, 112, 126); x.fillStyle = '#a4977f'; x.fill();
    x.lineWidth = 6; x.strokeStyle = '#524837'; x.stroke();
    shieldPath(x, 128, 126, 88, 100); x.fillStyle = '#877b66'; x.fill();
    x.strokeStyle = '#4c4232'; x.lineWidth = 4; x.stroke();
    // Quartering cross and center escutcheon
    x.fillStyle = '#a99c84';
    x.fillRect(121, 76, 14, 98);
    x.fillRect(84, 119, 88, 13);
    x.fillStyle = '#564b39';
    for (const [qx, qy] of [[103, 100], [153, 100], [105, 148], [151, 148]]) {
      x.beginPath(); x.arc(qx, qy, 8.5, 0, Math.PI * 2); x.fill();
    }
    shieldPath(x, 128, 125, 32, 36); x.fillStyle = '#ada088'; x.fill();
    x.lineWidth = 3.5; x.strokeStyle = '#453c2d'; x.stroke();
    // Ribbon scroll at base
    x.fillStyle = '#9d9078'; x.strokeStyle = '#494030'; x.lineWidth = 3.5;
    x.beginPath(); x.roundRect(48, 196, 160, 23, 8); x.fill(); x.stroke();
    x.fillStyle = '#3a3224'; x.font = 'bold 15px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('Σ  Α  Ε', 128, 208);
    x.restore();
  });
}

/** Carved square cast-stone relief plaque (quatrefoil medallion) for bay and parapet friezes. */
function bayPlaqueTex(): THREE.CanvasTexture | null {
  return makeTex(128, 128, (x, w, h) => {
    x.fillStyle = '#968a74'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#544a38'; x.lineWidth = 8; x.strokeRect(10, 10, w - 20, h - 20);
    x.strokeStyle = '#a89b83'; x.lineWidth = 3; x.strokeRect(18, 18, w - 36, h - 36);
    x.fillStyle = '#7a705c'; x.fillRect(22, 22, w - 44, h - 44);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      x.fillStyle = '#a2957d';
      x.beginPath(); x.arc(64 + Math.cos(a) * 18, 64 + Math.sin(a) * 18, 14, 0, Math.PI * 2); x.fill();
      x.strokeStyle = '#524837'; x.lineWidth = 3; x.stroke();
    }
    x.fillStyle = '#aba088';
    x.beginPath(); x.arc(64, 64, 12, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#4c4232'; x.lineWidth = 3; x.stroke();
  });
}

/** Aug 2025 warm honey-oak vertical-plank arched west front door: centered peep window, 2 wrought-iron strap hinges (hinged south/right), pull on north/left. */
function frontDoorTex(): THREE.CanvasTexture | null {
  return makeTex(256, 448, (x, w, h) => {
    const R = new Rng(2025);
    x.fillStyle = '#9A6536'; x.fillRect(0, 0, w, h);
    const shades = ['#915d30', '#a16b3a', '#966233', '#a56f3e', '#8e5b2e', '#9d6838', '#946032'];
    const np = 7, pw = w / np;
    for (let i = 0; i < np; i++) {
      const px = i * pw;
      x.fillStyle = shades[i]; x.fillRect(px, 0, pw, h);
      for (let g = 0; g < 18; g++) {
        const gx = px + 3 + R.n() * (pw - 5);
        const gy = R.n() * h * 0.4, gl = h * (0.35 + R.n() * 0.65);
        x.fillStyle = g % 3 === 0 ? 'rgba(214,158,96,0.09)' : 'rgba(66,36,14,0.11)';
        x.fillRect(gx, gy, 1 + R.n() * 1.4, gl);
      }
      x.fillStyle = '#3c210d'; x.fillRect(px, 0, 3, h);
      x.fillStyle = 'rgba(255,222,175,0.08)'; x.fillRect(px + 3, 0, 2.5, h);
    }
    // Soft recessed-portal shading and subtle bottom weathering
    const gr = x.createRadialGradient(w / 2, h * 0.50, 36, w / 2, h * 0.50, h * 0.58);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(24,12,4,0.38)');
    x.fillStyle = gr; x.fillRect(0, 0, w, h);
    const bg = x.createLinearGradient(0, h - 42, 0, h);
    bg.addColorStop(0, 'rgba(20,10,4,0)');
    bg.addColorStop(1, 'rgba(20,10,4,0.32)');
    x.fillStyle = bg; x.fillRect(0, h - 42, w, 42);

    // Centered vertical rectangular peep window just below the upper strap hinge
    const ww = 40, wh = 66, wx = (w - ww) / 2, wy = 160;
    x.fillStyle = 'rgba(20,10,4,0.38)'; x.fillRect(wx - 3, wy - 2, ww + 9, wh + 9);
    x.fillStyle = '#261a12'; x.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
    x.fillStyle = '#141719'; x.fillRect(wx, wy, ww, wh);
    x.fillStyle = 'rgba(180,200,215,0.12)';
    x.beginPath(); x.moveTo(wx + 3, wy + 3); x.lineTo(wx + 22, wy + 3); x.lineTo(wx + 3, wy + 28); x.closePath(); x.fill();

    // Two full-width dark wrought-iron strap hinges (hinged right/south, pointed trefoil finial left/north)
    const drawStrap = (hy: number) => {
      const sh = 11;
      const shape = (ox: number, oy: number) => {
        x.fillRect(40 + ox, hy - sh / 2 + oy, w - 40, sh);
        x.fillRect(w - 11 + ox, hy - 12 + oy, 11, 24);
        x.fillRect(40 + ox, hy - 8.5 + oy, 5, 17);
        // Pointed spearhead center leaf + upper/lower trefoil lobes
        x.beginPath();
        x.moveTo(14 + ox, hy + oy);
        x.quadraticCurveTo(25 + ox, hy - 9 + oy, 40 + ox, hy - 4 + oy);
        x.lineTo(40 + ox, hy + 4 + oy);
        x.quadraticCurveTo(25 + ox, hy + 9 + oy, 14 + ox, hy + oy);
        x.closePath();
        x.fill();
        for (const sg of [-1, 1]) {
          x.beginPath();
          x.arc(34 + ox, hy + sg * 10 + oy, 6.2, 0, Math.PI * 2);
          x.fill();
        }
      };
      x.fillStyle = 'rgba(18,9,3,0.42)';
      shape(1.5, 3);
      x.fillStyle = '#1d1b19';
      shape(0, 0);
      x.fillStyle = '#3d3935';
      x.fillRect(45, hy - sh / 2 + 1, w - 56, 2);
      for (const rx of [62, 98, 134, 170, 206, 234]) {
        x.fillStyle = '#11100f';
        x.beginPath(); x.arc(rx, hy, 3.3, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#4a4540';
        x.beginPath(); x.arc(rx - 0.8, hy - 0.9, 1.2, 0, Math.PI * 2); x.fill();
      }
    };
    drawStrap(138); // just below 76.02 arch springline (on 74.28..76.74 leaf)
    drawStrap(402); // ~0.25 m above threshold

    // Vertical dark-iron pull & lock cylinder on the left (north) stile
    x.fillStyle = 'rgba(20,10,4,0.38)'; x.fillRect(39, 214, 11, 122);
    x.fillStyle = '#1f1d1b';
    x.fillRect(30, 212, 16, 15);
    x.fillRect(30, 320, 16, 15);
    x.fillRect(34, 212, 9, 122);
    x.fillStyle = '#3b3733'; x.fillRect(35, 218, 3, 110);
    x.fillStyle = '#1f1d1b'; x.beginPath(); x.arc(38, 192, 7, 0, Math.PI * 2); x.fill();
  });
}

/** Painted purple-and-gold SAE crest mural under the 1968 wing overhang, scroll reading ΣΙΓΜΑ ΑΛΦΑ ΕΨΙΛΟΝ. */
function courtyardCrestTex(): THREE.CanvasTexture | null {
  return makeTex(384, 448, (x, cw, ch) => {
    x.clearRect(0, 0, cw, ch);
    x.save();
    x.scale(cw / 256, ch / 300);
    const w = 256;
    const leaf = (pts: [number, number][], fill: string, stroke = '#2a1338', lw = 1.4) => {
      x.beginPath();
      x.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i + 1 < pts.length; i += 2) x.quadraticCurveTo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      x.closePath();
      x.fillStyle = fill; x.fill();
      x.strokeStyle = stroke; x.lineWidth = lw; x.stroke();
    };
    // Layered purple-and-gold acanthus mantling swirling symmetrically around the shield
    for (const sg of [-1, 1]) {
      x.save(); x.translate(w / 2, 146); x.scale(sg, 1);
      leaf([[16, -86], [56, -112], [84, -84], [76, -60], [50, -64], [30, -72], [16, -86]], '#452052', '#c9a236', 1.2);
      leaf([[20, -76], [68, -96], [88, -62], [62, -46], [42, -54], [28, -64], [20, -76]], '#c8a134', '#331740', 1.3);
      leaf([[34, -56], [96, -66], [112, -24], [84, -10], [60, -28], [42, -40], [34, -56]], '#452052', '#c9a236', 1.2);
      leaf([[46, -34], [98, -32], [104, 8], [76, 14], [58, -4], [48, -18], [46, -34]], '#cfa83b', '#331740', 1.3);
      leaf([[48, 2], [104, 14], [94, 54], [66, 48], [56, 26], [50, 12], [48, 2]], '#452052', '#c9a236', 1.2);
      leaf([[42, 34], [88, 48], [74, 80], [46, 74], [40, 54], [40, 42], [42, 34]], '#c8a134', '#331740', 1.3);
      leaf([[32, 58], [64, 74], [50, 96], [28, 86], [28, 70], [30, 62], [32, 58]], '#452052', '#c9a236', 1.1);
      // Small bright gold curl tips
      x.fillStyle = '#dfb94c';
      for (const [cx, cy, r] of [[74, -70, 5.5], [90, -14, 5.5], [66, 62, 5.0]]) {
        x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
      }
      x.restore();
    }
    // Gold knight's helm, purple-and-gold torse, and white/gold crest above shield
    x.fillStyle = '#452052'; x.beginPath(); x.ellipse(128, 66, 24, 19, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#cfa83b'; x.beginPath(); x.ellipse(128, 66, 20, 16, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#2d1438'; x.fillRect(118, 61, 20, 3); x.fillRect(126.5, 58, 3, 13);
    x.fillStyle = '#452052'; x.fillRect(106, 46, 44, 6);
    x.fillStyle = '#dfb94c';
    for (let i = 0; i < 4; i++) x.fillRect(109 + i * 11, 46, 5.5, 6);
    x.fillStyle = '#e2ddd0';
    x.beginPath(); x.moveTo(118, 46); x.quadraticCurveTo(116, 24, 128, 20); x.quadraticCurveTo(140, 24, 138, 46); x.closePath(); x.fill();
    x.fillStyle = '#cfa83b';
    x.beginPath(); x.moveTo(123, 24); x.lineTo(128, 12); x.lineTo(133, 24); x.closePath(); x.fill();

    // Shield border & quarters
    shieldPath(x, 128, 150, 108, 130); x.fillStyle = '#381948'; x.fill();
    x.lineWidth = 4.2; x.strokeStyle = '#cfa83b'; x.stroke();
    x.save();
    shieldPath(x, 128, 150, 88, 106); x.clip();
    x.fillStyle = '#cfa636'; x.fillRect(76, 92, 52, 58);   // UL gold
    x.fillStyle = '#e2ddd0'; x.fillRect(128, 92, 52, 58);  // UR cream
    x.fillStyle = '#e2ddd0'; x.fillRect(76, 150, 52, 62);  // LL cream
    x.fillStyle = '#cfa636'; x.fillRect(128, 150, 52, 62); // LR gold
    // UR diagonal purple bend with small gold accent
    x.fillStyle = '#452052';
    x.beginPath(); x.moveTo(128, 92); x.lineTo(180, 144); x.lineTo(180, 124); x.lineTo(148, 92); x.closePath(); x.fill();
    x.fillStyle = '#dfb94c'; x.beginPath(); x.arc(154, 114, 3.8, 0, Math.PI * 2); x.fill();
    // UL three small red crosses (2 over 1)
    x.fillStyle = '#992d24';
    for (const [cx, cy] of [[98, 112], [114, 112], [106, 129]]) {
      x.fillRect(cx - 4.8, cy - 1.9, 9.6, 3.8);
      x.fillRect(cx - 1.9, cy - 4.8, 3.8, 9.6);
    }
    // LL small purple fleur/cross and LR small cream lion charge
    x.fillStyle = '#4c2b3c';
    x.fillRect(102, 166, 4, 16); x.fillRect(96, 171, 16, 4);
    x.fillStyle = '#e2ddd0';
    x.beginPath(); x.ellipse(148, 174, 8, 11, -0.25, 0, Math.PI * 2); x.fill();
    // Subtle quartering line
    x.strokeStyle = '#381948'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(128, 92); x.lineTo(128, 212); x.moveTo(76, 150); x.lineTo(180, 150); x.stroke();
    x.restore();
    // Center dark-and-gold escutcheon (SAE badge)
    shieldPath(x, 128, 148, 28, 34); x.fillStyle = '#1b1424'; x.fill();
    x.lineWidth = 2.4; x.strokeStyle = '#dfb94c'; x.stroke();
    x.fillStyle = '#dfb94c'; x.beginPath(); x.arc(128, 147, 5, 0, Math.PI * 2); x.fill();

    // Curved purple ribbon scroll with swallowtail ends, reading ΣΙΓΜΑ ΑΛΦΑ ΕΨΙΛΟΝ
    x.fillStyle = '#2d1438'; x.strokeStyle = '#c9a236'; x.lineWidth = 2;
    for (const sg of [-1, 1]) {
      x.save(); x.translate(128, 0); x.scale(sg, 1);
      x.beginPath();
      x.moveTo(96, 224); x.lineTo(118, 214); x.lineTo(111, 229); x.lineTo(119, 240); x.lineTo(94, 246);
      x.closePath(); x.fill(); x.stroke();
      x.restore();
    }
    const p0x = 22, p0y = 236, p1x = 128, p1y = 286, p2x = 234, p2y = 236;
    const rh = 13.5;
    x.fillStyle = '#3c1b4a'; x.strokeStyle = '#cfa83b'; x.lineWidth = 2.4;
    x.beginPath();
    x.moveTo(p0x, p0y - rh);
    x.quadraticCurveTo(p1x, p1y - rh, p2x, p2y - rh);
    x.lineTo(p2x - 4, p2y + rh);
    x.quadraticCurveTo(p1x, p1y + rh, p0x + 4, p0y + rh);
    x.closePath(); x.fill(); x.stroke();

    const text = 'ΣΙΓΜΑ ΑΛΦΑ ΕΨΙΛΟΝ';
    x.fillStyle = '#e4c056';
    x.font = 'bold 12.5px Georgia, "Times New Roman", serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    const n = text.length;
    for (let i = 0; i < n; i++) {
      const ch0 = text[i];
      if (ch0 === ' ') continue;
      const u = 0.085 + (i / (n - 1)) * 0.83;
      const mu = 1 - u;
      const px = mu * mu * p0x + 2 * mu * u * p1x + u * u * p2x;
      const py = mu * mu * p0y + 2 * mu * u * p1y + u * u * p2y;
      const dx = 2 * mu * (p1x - p0x) + 2 * u * (p2x - p1x);
      const dy = 2 * mu * (p1y - p0y) + 2 * u * (p2y - p1y);
      x.save();
      x.translate(px, py + 0.5);
      x.rotate(Math.atan2(dy, dx));
      x.fillText(ch0, 0, 0);
      x.restore();
    }
    x.restore();
  });
}

/** Alpha-tested broadleaf foliage card texture matching src/world/trees.ts, optionally with pink rhododendron trusses. */
function foliageTex(withPink: boolean): THREE.CanvasTexture | null {
  return makeTex(256, 256, (x, n) => {
    const R = new Rng(withPink ? 4506 : 1925);
    x.clearRect(0, 0, n, n);
    for (let i = 0; i < 165; i++) {
      const a = R.r(0, Math.PI * 2), d = Math.sqrt(R.n()) * n * 0.42;
      const px = n / 2 + Math.cos(a) * d, py = n / 2 + Math.sin(a) * d, l = R.r(15, 26);
      const L = (withPink ? 20 : 23) + R.r(-6, 15);
      x.save(); x.translate(px, py); x.rotate(R.r(0, Math.PI * 2));
      x.fillStyle = `hsl(${(withPink ? 104 : 92) + R.r(-12, 16)},${34 + R.r(-8, 12)}%,${L}%)`;
      x.beginPath();
      x.moveTo(0, -l * 0.6); x.quadraticCurveTo(l * 0.46, -l * 0.08, 0, l * 0.6);
      x.quadraticCurveTo(-l * 0.46, -l * 0.08, 0, -l * 0.6);
      x.fill();
      x.strokeStyle = `hsla(88,38%,${L + 14}%,0.45)`; x.lineWidth = 1;
      x.beginPath(); x.moveTo(0, -l * 0.5); x.lineTo(0, l * 0.55); x.stroke();
      x.restore();
    }
    if (withPink) {
      for (let t = 0; t < 11; t++) {
        const a = R.r(0, Math.PI * 2), d = Math.sqrt(R.n()) * n * 0.33;
        const tx = n / 2 + Math.cos(a) * d, ty = n / 2 + Math.sin(a) * d;
        for (let f = 0; f < 6; f++) {
          const fa = f * 1.05 + R.r(-0.2, 0.2), fd = f === 0 ? 0 : R.r(7, 13);
          const fx = tx + Math.cos(fa) * fd, fy = ty + Math.sin(fa) * fd, pl = R.r(6, 9);
          x.save(); x.translate(fx, fy); x.rotate(R.r(0, Math.PI * 2));
          x.fillStyle = `hsl(${336 + R.r(-8, 10)},${68 + R.r(-12, 14)}%,${62 + R.r(-10, 18)}%)`;
          for (let p = 0; p < 5; p++) {
            x.rotate(1.2566);
            x.beginPath(); x.ellipse(0, pl * 0.55, pl * 0.38, pl * 0.55, 0, 0, Math.PI * 2); x.fill();
          }
          x.fillStyle = '#f8e6ec'; x.beginPath(); x.arc(0, 0, 2, 0, Math.PI * 2); x.fill();
          x.restore();
        }
      }
    }
  });
}

/** Three large bold off-white geometric block/sans-serif letters "Σ Α Ε" for the 1968 F1 west wall center bay. */
function courtLettersTex(): THREE.CanvasTexture | null {
  return makeTex(512, 192, (x, w, h) => {
    const R = new Rng(1968);
    x.clearRect(0, 0, w, h);
    x.fillStyle = '#e7e5dd';
    // Σ (x = 24..154, y = 18..174)
    x.beginPath();
    x.moveTo(24, 18); x.lineTo(154, 18); x.lineTo(154, 47); x.lineTo(66, 47);
    x.lineTo(118, 96); x.lineTo(66, 145); x.lineTo(154, 145); x.lineTo(154, 174);
    x.lineTo(24, 174); x.lineTo(24, 150); x.lineTo(80, 96); x.lineTo(24, 42);
    x.closePath();
    x.fill();
    // Α (x = 188..324, y = 18..174)
    x.beginPath();
    x.moveTo(188, 174); x.lineTo(239, 18); x.lineTo(273, 18); x.lineTo(324, 174);
    x.lineTo(292, 174); x.lineTo(281, 138); x.lineTo(231, 138); x.lineTo(220, 174);
    x.closePath();
    x.moveTo(256, 54); x.lineTo(239, 111); x.lineTo(273, 111);
    x.closePath();
    x.fill('evenodd');
    // Ε (x = 358..488, y = 18..174, slightly shorter middle bar)
    x.fillRect(358, 18, 31, 156);
    x.fillRect(358, 18, 130, 30);
    x.fillRect(358, 81, 108, 29);
    x.fillRect(358, 144, 130, 30);
    // Faint painted-concrete wear speckles
    x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 180; i++) {
      x.fillStyle = `rgba(0,0,0,${R.r(0.06, 0.22)})`;
      x.fillRect(R.r(0, w), R.r(0, h), R.r(1.5, 4.5), R.r(1.5, 3.5));
    }
    x.globalCompositeOperation = 'source-over';
  });
}

/** Custom-painted 4x8 ft SAE dye (beer die) tabletop: purple/gold field, midline, crest & 4 corner cup rings. */
function dyeTableTex(): THREE.CanvasTexture | null {
  return makeTex(512, 1024, (x, w, h) => {
    x.fillStyle = '#2b1650'; x.fillRect(0, 0, w, h);
    x.save();
    x.fillStyle = '#361d63';
    for (let i = -h; i < w + h; i += 140) {
      x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 58, 0); x.lineTo(i + 58 - h * 0.35, h); x.lineTo(i - h * 0.35, h); x.closePath(); x.fill();
    }
    x.restore();
    const vg = x.createRadialGradient(w / 2, h / 2, 120, w / 2, h / 2, 580);
    vg.addColorStop(0, 'rgba(255,230,170,0.06)');
    vg.addColorStop(1, 'rgba(10,4,20,0.34)');
    x.fillStyle = vg; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#d6ae42'; x.lineWidth = 18; x.strokeRect(20, 20, w - 40, h - 40);
    x.strokeStyle = '#f0ece1'; x.lineWidth = 5; x.strokeRect(38, 38, w - 76, h - 76);
    x.fillStyle = '#f0ece1'; x.fillRect(38, h / 2 - 5, w - 76, 10);
    x.fillStyle = '#d6ae42'; x.fillRect(38, h / 2 - 14, w - 76, 4); x.fillRect(38, h / 2 + 10, w - 76, 4);
    x.beginPath(); x.arc(w / 2, h / 2, 126, 0, Math.PI * 2);
    x.fillStyle = '#200f3d'; x.fill();
    x.lineWidth = 10; x.strokeStyle = '#d6ae42'; x.stroke();
    x.beginPath(); x.arc(w / 2, h / 2, 108, 0, Math.PI * 2);
    x.lineWidth = 3; x.strokeStyle = '#f0ece1'; x.stroke();
    x.fillStyle = '#e5c158'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = 'bold 64px Georgia, serif'; x.fillText('Σ Α Ε', w / 2, h / 2 - 8);
    x.fillStyle = '#f0ece1'; x.font = 'bold 22px sans-serif'; x.fillText('4506 · EST. 1906', w / 2, h / 2 + 48);
    for (const [cy, rot] of [[210, 0], [h - 210, Math.PI]] as const) {
      x.save(); x.translate(w / 2, cy); x.rotate(rot);
      x.strokeStyle = 'rgba(214,174,66,0.65)'; x.lineWidth = 4;
      x.beginPath(); x.moveTo(0, -48); x.lineTo(96, 0); x.lineTo(0, 48); x.lineTo(-96, 0); x.closePath(); x.stroke();
      x.fillStyle = 'rgba(240,236,225,0.88)'; x.font = 'bold 20px Georgia, serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('WA ALPHA', 0, 1);
      x.restore();
    }
    for (const cx of [78, w - 78]) for (const cy of [82, h - 82]) {
      x.beginPath(); x.arc(cx, cy, 34, 0, Math.PI * 2);
      x.fillStyle = 'rgba(214,174,66,0.16)'; x.fill();
      x.lineWidth = 5; x.strokeStyle = '#d6ae42'; x.stroke();
      x.beginPath(); x.arc(cx, cy, 24, 0, Math.PI * 2);
      x.lineWidth = 2.5; x.strokeStyle = '#f0ece1'; x.stroke();
    }
  });
}

/** Front facade banner for the upper-deck DJ booth (dark matte cloth with gold/purple equalizer & ΣΑΕ). */
function djFacadeTex(): THREE.CanvasTexture | null {
  return makeTex(512, 256, (x, w, h) => {
    x.fillStyle = '#14121c'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#5a3899'; x.lineWidth = 8; x.strokeRect(10, 10, w - 20, h - 20);
    const bars = [3, 6, 9, 5, 11, 8, 13, 10, 7, 12, 14, 9, 6, 11, 8, 13, 7, 10, 5, 4];
    const bw = (w - 80) / bars.length;
    bars.forEach((v, i) => {
      const bh = v * 7.5, bx = 40 + i * bw + 3;
      const gr = x.createLinearGradient(0, h - 24 - bh, 0, h - 24);
      gr.addColorStop(0, i % 3 === 0 ? '#22d3ee' : '#e8c547');
      gr.addColorStop(1, '#5b2d9e');
      x.fillStyle = gr; x.fillRect(bx, h - 24 - bh, bw - 6, bh);
    });
    x.fillStyle = '#e8c547'; x.font = 'bold 66px Georgia, serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('Σ Α Ε', w / 2, 82);
  });
}

/** Glowing dual-deck waveform screen for the DJ's laptop. */
function djScreenTex(): THREE.CanvasTexture | null {
  return makeTex(256, 160, (x, w, h) => {
    x.fillStyle = '#0e111a'; x.fillRect(0, 0, w, h);
    const R = new Rng(128);
    for (const [cy, col] of [[38, '#22d3ee'], [76, '#f59e0b']] as const) {
      x.fillStyle = col;
      for (let i = 10; i < w - 10; i += 4) {
        const amp = 4 + R.n() * 14;
        x.fillRect(i, cy - amp, 2.5, amp * 2);
      }
    }
    x.fillStyle = '#ffffff'; x.fillRect(w / 2 - 1, 14, 2, 82);
    for (const [cx, col] of [[68, '#22d3ee'], [188, '#a855f7']] as const) {
      x.strokeStyle = col; x.lineWidth = 5;
      x.beginPath(); x.arc(cx, 128, 20, 0, Math.PI * 2); x.stroke();
    }
  });
}

/** Warm honey-oak vertical-plank arched south pavilion door with Σ Α Ε and black kickplate (Sep 2025). */
function southDoorTex(): THREE.CanvasTexture | null {
  return makeTex(256, 448, (x, w, h) => {
    const R = new Rng(1925);
    x.fillStyle = '#9A6536';
    x.fillRect(0, 0, w, h);
    const shades = ['#925e31', '#a36d3c', '#986334', '#a77140', '#8f5c2f', '#9f6a39', '#956132'];
    const np = 7, pw = w / np;
    for (let i = 0; i < np; i++) {
      const px = i * pw;
      x.fillStyle = shades[i];
      x.fillRect(px, 0, pw, h);
      for (let g = 0; g < 18; g++) {
        const gx = px + 3 + R.n() * (pw - 5);
        const gy = R.n() * h * 0.4, gl = h * (0.35 + R.n() * 0.65);
        x.fillStyle = g % 3 === 0 ? 'rgba(218,164,102,0.10)' : 'rgba(62,33,12,0.12)';
        x.fillRect(gx, gy, 1 + R.n() * 1.4, gl);
      }
      x.fillStyle = '#3b200c';
      x.fillRect(px, 0, 2.8, h);
      x.fillStyle = 'rgba(255,224,178,0.08)';
      x.fillRect(px + 2.8, 0, 2.2, h);
    }
    const gr = x.createRadialGradient(w / 2, h * 0.50, 38, w / 2, h * 0.50, h * 0.58);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(22,11,4,0.36)');
    x.fillStyle = gr;
    x.fillRect(0, 0, w, h);

    x.save();
    x.font = 'bold 54px Georgia, "Times New Roman", serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    const letters: [string, number][] = [['\u03A3', w * 0.25], ['\u0391', w * 0.50], ['\u0395', w * 0.75]];
    const ly = h * 0.36;
    for (const [ch, lx] of letters) {
      x.fillStyle = 'rgba(18,10,4,0.65)';
      x.fillText(ch, lx + 2.2, ly + 2.6);
      x.fillStyle = 'rgba(236,204,144,0.48)';
      x.fillText(ch, lx - 1.4, ly - 1.4);
      x.strokeStyle = 'rgba(224,190,130,0.35)';
      x.lineWidth = 2.2;
      x.strokeText(ch, lx, ly);
      const lg = x.createLinearGradient(lx, ly - 24, lx, ly + 24);
      lg.addColorStop(0, '#4b3a28');
      lg.addColorStop(0.5, '#3b2d1f');
      lg.addColorStop(1, '#2a1f15');
      x.fillStyle = lg;
      x.fillText(ch, lx, ly);
    }
    x.restore();

    x.fillStyle = 'rgba(18,9,3,0.42)';
    x.fillRect(24, 214, 18, 56);
    x.fillStyle = '#1d1c1a';
    x.fillRect(22, 212, 16, 54);
    x.beginPath(); x.arc(30, 194, 7.5, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#363430';
    x.beginPath(); x.arc(30, 194, 3.2, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#171615';
    x.fillRect(26, 234, 26, 8);
    x.fillStyle = '#403d39';
    x.fillRect(27, 235, 23, 2.5);

    const kh = Math.round(h * 0.10), ky = h - kh;
    x.fillStyle = 'rgba(18,9,3,0.35)';
    x.fillRect(0, ky - 4, w, 4);
    x.fillStyle = '#161719';
    x.fillRect(0, ky, w, kh);
    x.fillStyle = '#2d2f33';
    x.fillRect(0, ky, w, 2);
    x.fillStyle = '#8e9092';
    x.fillRect(0, h - 5, w, 5);
  }, true);
}

/**
 * Subtle same-tone concentric 45-degree-laid brick diamond-diaper panel calibrated to BRICK_25
 * after the arch shader's 14% desaturation (~#69503e). Base tile holds 2 diamonds (512x368,
 * ~0.86x0.62 m); pass `diamonds` (e.g. 3 for 1.28 m side arches, 5 for 2.36 m center arch).
 */
function diaperBrickTex(diamonds = 2): THREE.CanvasTexture | null {
  const tex = makeTex(512, 368, (x, w, h) => {
    const R = new Rng(4506);
    const mortar = '#46372a';
    const pal = ['#462e1e', '#563926', '#63412b', '#6e4930', '#785035', '#5b3d29', '#4d3423', '#6a462d'];
    const pick = () => pal[Math.floor(R.n() * pal.length)];
    x.fillStyle = mortar;
    x.fillRect(0, 0, w, h);

    // Top and bottom running-bond border courses (each 56 px = ~0.095 m)
    const drawCourse = (y0: number, ch: number, off: number) => {
      const bw = 128, m = 4;
      for (let bx = -bw + off; bx < w; bx += bw) {
        x.fillStyle = pick();
        x.fillRect(bx + m * 0.5, y0 + m * 0.5, bw - m, ch - m);
      }
    };
    drawCourse(0, 28, 0);
    drawCourse(28, 28, 64);
    drawCourse(h - 56, 28, 32);
    drawCourse(h - 28, 28, 96);

    // Middle band (y = 56..312, 256 px tall): concentric 45-degree brick diamonds + wrapped spandrels
    const drawDiamond = (cx: number, cy: number) => {
      x.save();
      x.translate(cx, cy);
      x.rotate(Math.PI / 4);
      const S = 180, m = 4; // 180 * sqrt(2) = 254.6 px
      x.fillStyle = mortar;
      x.fillRect(-S / 2, -S / 2, S, S);
      // Three nested square brick rings + small center brick
      const rings: [number, number, number][] = [[90, 26, 3], [64, 24, 2], [40, 22, 2]];
      for (const [rOut, rw, segs] of rings) {
        const len = rOut * 2 - rw;
        const step = len / segs;
        for (let side = 0; side < 4; side++) {
          x.save();
          x.rotate(side * Math.PI / 2);
          for (let i = 0; i < segs; i++) {
            x.fillStyle = pick();
            x.fillRect(-rOut + i * step + m * 0.5, -rOut + m * 0.5, step - m, rw - m);
          }
          x.restore();
        }
      }
      x.fillStyle = pick();
      x.fillRect(-16, -16, 32, 32);
      x.restore();
    };

    x.save();
    x.beginPath(); x.rect(0, 56, w, 256); x.clip();
    // Fill triangular spandrels at top/bottom with subtle concentric half-diamonds (wrapped across x=0/512)
    for (const sx of [0, 256, 512]) {
      drawDiamond(sx, 56);
      drawDiamond(sx, 312);
    }
    // Primary full diamonds
    drawDiamond(128, 184);
    drawDiamond(384, 184);
    x.restore();

    // Crisp horizontal mortar seams framing the diamond band
    x.fillStyle = mortar;
    x.fillRect(0, 54, w, 4);
    x.fillRect(0, 310, w, 4);

    // Fine brick-surface grain (no heavy dark vignette so panels blend with BRICK_25)
    for (let i = 0; i < 1200; i++) {
      x.fillStyle = i % 2 === 0 ? 'rgba(32,19,10,0.16)' : 'rgba(182,150,118,0.09)';
      x.fillRect(R.n() * w, R.n() * h, 2 + R.n() * 4, 1.5 + R.n() * 2.5);
    }
  }, true);
  if (tex) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(diamonds / 2, 1);
  }
  return tex;
}

/**
 * Alpha-tested pierced-brick screen-wall texture (PB_TEX_W = 1.28 m x PB_TEX_H = 1.96 m, anchored at top):
 * 2 solid top courses (0..0.16 m), 5 staggered square-hole rows (0.16..0.76 m),
 * 2-course solid mid tie band (0.76..0.92 m), 8 lower staggered square-hole rows (0.92..1.88 m),
 * and 1 solid bottom course (1.88..1.96 m) so shorter or taller panels crop cleanly at grade.
 */
function piercedBrickTex(): THREE.CanvasTexture | null {
  const tex = makeTex(512, 512, (x, w, h) => {
    const R = new Rng(19687);
    const pxX = w / PB_TEX_W, pxY = h / PB_TEX_H;
    const mortar = '#4e4236';
    const pal = ['#654f3d', '#6b5442', '#5e4938', '#6e5744', '#624c3a', '#685240', '#5b4636', '#705946'];
    const pick = () => pal[Math.floor(R.n() * pal.length)];

    x.fillStyle = mortar;
    x.fillRect(0, 0, w, h);

    const drawSolid = (y0M: number, count: number, chM: number) => {
      const nb = 6, bw = w / nb, m = 3;
      for (let r = 0; r < count; r++) {
        const y = (y0M + r * chM) * pxY, ch = chM * pxY;
        const off = (r % 2) * (bw * 0.5);
        for (let i = 0; i < nb; i++) {
          const col = pick();
          const bx = i * bw + off;
          const paint = (sx: number) => {
            x.fillStyle = col;
            x.fillRect(sx + m * 0.5, y + m * 0.5, bw - m, ch - m);
            x.fillStyle = 'rgba(220,185,150,0.07)';
            x.fillRect(sx + m * 0.5, y + m * 0.5, bw - m, 2);
            x.fillStyle = 'rgba(28,16,8,0.16)';
            x.fillRect(sx + m * 0.5, y + ch - m * 0.5 - 2, bw - m, 2);
          };
          paint(bx);
          if (bx + bw > w) paint(bx - w);
        }
      }
    };

    const holes: [number, number, number, number][] = [];
    const drawPierced = (y0M: number, count: number, rowM: number) => {
      const nPitch = 6, pitchM = PB_TEX_W / nPitch;
      const holeWM = 0.094, holeHM = 0.094; // true square in world meters
      const hw = Math.round(holeWM * pxX), hh = Math.round(holeHM * pxY);
      const m = 2.5;
      for (let r = 0; r < count; r++) {
        const ry = (y0M + r * rowM) * pxY, rh = rowM * pxY;
        const shift = r % 2 === 0 ? 0.25 : 0.75;
        // Draw brick piers spanning between consecutive holes (wrapped seamlessly across x = 0 / w)
        for (let i = 0; i < nPitch; i++) {
          const hcM = (i + shift) * pitchM;
          const bStart = (hcM + holeWM * 0.5) * pxX;
          const bLen = (pitchM - holeWM) * pxX;
          const col = pick();
          const paint = (sx: number) => {
            x.fillStyle = col;
            x.fillRect(sx, ry + m * 0.5, bLen, rh - m);
            x.fillStyle = 'rgba(220,185,150,0.06)';
            x.fillRect(sx, ry + m * 0.5, bLen, 2);
          };
          paint(bStart);
          if (bStart + bLen > w) paint(bStart - w);
          // Thin horizontal brick/mortar lip above and below each hole
          const hx = Math.round(hcM * pxX - hw * 0.5);
          const hy = Math.round(ry + (rh - hh) * 0.5);
          x.fillStyle = '#5e4a39';
          x.fillRect(hx, ry + 1, hw, Math.max(1, hy - ry - 1));
          x.fillRect(hx, hy + hh, hw, Math.max(1, ry + rh - (hy + hh) - 1));
          holes.push([hx, hy, hw, hh]);
        }
      }
    };

    drawSolid(0.00, 2, 0.08);
    drawPierced(0.16, 5, 0.12);
    drawSolid(0.76, 2, 0.08);
    drawPierced(0.92, 8, 0.12);
    drawSolid(1.88, 1, 0.08);

    // Subtle weathering grain painted before punching holes so transparent openings stay clean
    for (let i = 0; i < 900; i++) {
      x.fillStyle = i % 2 === 0 ? 'rgba(24,14,8,0.10)' : 'rgba(198,162,126,0.06)';
      x.fillRect(R.n() * w, R.n() * h, 2 + R.n() * 5, 1 + R.n() * 2.5);
    }

    // Dark recessed edge bevel, then crisp transparent hole cutout
    for (const [hx, hy, hw, hh] of holes) {
      x.fillStyle = '#2c1d13';
      x.fillRect(hx - 2, hy - 2, hw + 4, hh + 4);
      x.clearRect(hx, hy, hw, hh);
    }
  }, true);
  if (tex) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  return tex;
}

/**
 * Seamless light-neutral (~#e4e4e1) poured-concrete texture for the merged breezeway interior mesh.
 * Kept bright so multiplying by MeshStandardMaterial({ color: '#6e706d', envMapIntensity: 0.22 })
 * lands on medium-dark matte gray instead of double-darkening.
 */
function dogtrotConcTex(): THREE.CanvasTexture | null {
  const tex = makeTex(256, 256, (x, w, h) => {
    const R = new Rng(7392);
    x.fillStyle = '#e4e4e1';
    x.fillRect(0, 0, w, h);
    // Soft mottled patches (wrapped seamlessly)
    for (let i = 0; i < 65; i++) {
      const cx = R.r(0, w), cy = R.r(0, h), r = R.r(14, 42);
      const dark = i % 2 === 0;
      const paint = (px: number, py: number) => {
        const gr = x.createRadialGradient(px, py, 2, px, py, r);
        gr.addColorStop(0, dark ? 'rgba(110,112,108,0.10)' : 'rgba(255,255,252,0.10)');
        gr.addColorStop(1, 'rgba(228,228,225,0)');
        x.fillStyle = gr;
        x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
      };
      for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
        if (cx + ox + r > 0 && cx + ox - r < w && cy + oy + r > 0 && cy + oy - r < h) paint(cx + ox, cy + oy);
      }
    }
    // Faint horizontal form-panel seams and tiny form-tie dimples
    for (const sy of [0, 64, 128, 192]) {
      x.fillStyle = 'rgba(90,92,88,0.14)';
      x.fillRect(0, sy, w, 1.5);
      x.fillStyle = 'rgba(255,255,252,0.08)';
      x.fillRect(0, sy + 1.5, w, 1);
    }
    for (const tx of [64, 192]) for (const ty of [32, 96, 160, 224]) {
      x.fillStyle = 'rgba(85,87,83,0.18)';
      x.beginPath(); x.arc(tx, ty, 2.2, 0, Math.PI * 2); x.fill();
    }
    for (let i = 0; i < 500; i++) {
      x.fillStyle = i % 2 === 0 ? 'rgba(70,72,68,0.08)' : 'rgba(255,255,255,0.07)';
      x.fillRect(R.r(0, w), R.r(0, h), R.r(1, 2.5), R.r(1, 2.5));
    }
  }, true);
  if (tex) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; }
  return tex;
}

/** 512x256 (8x4 grid, 64x64 cells) atlas of slightly weathered white stencil stall numbers 1..27. */
function stallNumAtlasTex(): THREE.CanvasTexture | null {
  return makeTex(512, 256, (x, w, h) => {
    const R = new Rng(2727);
    x.clearRect(0, 0, w, h);
    const cw = w / 8, ch = h / 4;
    x.fillStyle = '#e4e2da';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = '900 38px "Arial Black", Arial, sans-serif';
    for (let n = 1; n <= 27; n++) {
      const idx = n - 1, c = idx % 8, r = Math.floor(idx / 8);
      const cx = (c + 0.5) * cw, cy = (r + 0.5) * ch + 1;
      x.fillText(String(n), cx, cy, cw - 8);
    }
    // Subtle stencil bridge breaks and worn-asphalt speckle
    x.globalCompositeOperation = 'destination-out';
    for (let n = 1; n <= 27; n++) {
      const idx = n - 1, c = idx % 8, r = Math.floor(idx / 8);
      const x0 = c * cw, y0 = r * ch;
      x.fillStyle = 'rgba(0,0,0,0.35)';
      x.fillRect(x0 + 4, y0 + ch * 0.5 - 0.8, cw - 8, 1.4);
      for (let i = 0; i < 26; i++) {
        x.fillStyle = `rgba(0,0,0,${R.r(0.18, 0.55)})`;
        x.fillRect(x0 + R.r(6, cw - 8), y0 + R.r(8, ch - 10), R.r(1.5, 4), R.r(1.5, 3.5));
      }
    }
    x.globalCompositeOperation = 'source-over';
  }, true);
}

/** Generic parking/property notice signs for the 1968 wing (no real business names or phone numbers). */
function parkSignTex(kind: 'private' | 'private_red' | 'tow' | 'reserved'): THREE.CanvasTexture | null {
  if (kind === 'private' || kind === 'private_red') {
    const red = kind === 'private_red';
    return makeTex(256, 176, (x, w, h) => {
      if (red) {
        x.fillStyle = '#b6b7b2';
        x.fillRect(0, 0, w, h);
        x.strokeStyle = '#8a1b18';
        x.lineWidth = 8;
        x.strokeRect(10, 10, w - 20, h - 20);
        x.fillStyle = '#8a1b18';
        x.fillRect(16, 16, w - 32, 62);
      } else {
        x.fillStyle = '#c8c6c0';
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#1b1e22';
        x.fillRect(8, 8, w - 16, h - 16);
      }
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = '#d8d6d0';
      x.font = 'bold 38px sans-serif';
      x.fillText('PRIVATE', w / 2, red ? 48 : 62);
      x.fillStyle = red ? '#8a1b18' : '#d8d6d0';
      x.fillText('PROPERTY', w / 2, red ? 108 : 106);
      x.fillStyle = red ? '#101215' : '#d8d6d0';
      x.font = 'bold 20px sans-serif';
      x.fillText('NO TRESPASSING', w / 2, 144);
    });
  }
  if (kind === 'tow') {
    return makeTex(256, 184, (x, w, h) => {
      x.fillStyle = '#b6b7b2';
      x.fillRect(0, 0, w, h);
      x.strokeStyle = '#1c2f5e';
      x.lineWidth = 6;
      x.strokeRect(6, 6, w - 12, h - 12);
      x.fillStyle = '#1c2f5e';
      x.fillRect(12, 12, w - 24, 48);
      x.fillStyle = '#d8dad6';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.font = 'bold 25px sans-serif';
      x.fillText('TOW-AWAY ZONE', w / 2, 37);
      x.fillStyle = '#1c2f5e';
      x.font = 'bold 17px sans-serif';
      x.fillText('PRIVATE PARKING ONLY', w / 2, 82);
      x.fillStyle = '#101215';
      x.font = 'bold 13px sans-serif';
      x.fillText('UNAUTHORIZED VEHICLES', w / 2, 108);
      x.fillText('WILL BE IMPOUNDED AT', w / 2, 127);
      x.fillText("OWNER'S EXPENSE", w / 2, 146);
      x.font = '12px sans-serif';
      x.fillText('ENFORCED 24 HOURS', w / 2, 165);
    });
  }
  return makeTex(176, 256, (x, w, h) => {
    x.fillStyle = '#b6b7b2';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#8a1b18';
    x.lineWidth = 6;
    x.strokeRect(6, 6, w - 12, h - 12);
    x.fillStyle = '#8a1b18';
    x.fillRect(12, 12, w - 24, 52);
    x.fillStyle = '#d8d6d0';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = 'bold 25px sans-serif';
    x.fillText('RESERVED', w / 2, 39);
    x.fillStyle = '#101215';
    x.font = 'bold 21px sans-serif';
    x.fillText('PARKING', w / 2, 100);
    x.font = 'bold 28px sans-serif';
    x.fillText('24 / 7', w / 2, 142);
    x.font = 'bold 15px sans-serif';
    x.fillText('PERMIT ONLY', w / 2, 184);
    x.fillStyle = '#101215';
    x.font = '14px sans-serif';
    x.fillText('PRIVATE LOT', w / 2, 214);
  });
}

/** Basketball backboard texture: translucent acrylic (clear = true) or opaque weathered white (clear = false). */
function backboardTex(clear = true): THREE.CanvasTexture | null {
  return makeTex(256, 160, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    const sw = 104, sh = 78;
    if (clear) {
      x.fillStyle = 'rgba(165, 180, 192, 0.09)';
      x.fillRect(0, 0, w, h);
      const gr = x.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, 'rgba(255,255,255,0.05)');
      gr.addColorStop(0.5, 'rgba(255,255,255,0.0)');
      gr.addColorStop(1, 'rgba(220,232,242,0.03)');
      x.fillStyle = gr;
      x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(242, 244, 246, 0.96)';
      x.lineWidth = 10;
      x.strokeRect(7, 7, w - 14, h - 14);
      x.lineWidth = 8;
      x.strokeRect((w - sw) / 2, h - 26 - sh, sw, sh);
    } else {
      x.fillStyle = '#e4e2db';
      x.fillRect(0, 0, w, h);
      const gr = x.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, 'rgba(90,88,80,0.08)');
      gr.addColorStop(0.5, 'rgba(255,255,255,0)');
      gr.addColorStop(1, 'rgba(80,78,70,0.12)');
      x.fillStyle = gr;
      x.fillRect(0, 0, w, h);
      x.strokeStyle = '#383b40';
      x.lineWidth = 9;
      x.strokeRect(7, 7, w - 14, h - 14);
      x.strokeStyle = 'rgba(182, 74, 52, 0.78)';
      x.lineWidth = 7;
      x.strokeRect((w - sw) / 2, h - 26 - sh, sw, sh);
    }
  });
}

/** Seamless horizontal-coursed gray-tan stacked ledgestone for the NE 45th St retaining wall. */
function ledgestoneTex(): THREE.CanvasTexture | null {
  const t = makeTex(512, 256, (x, w, h) => {
    const R = new Rng(45061);
    x.fillStyle = '#2c2a27';
    x.fillRect(0, 0, w, h);
    let y = 0;
    const rows = [18, 24, 15, 28, 19, 22, 16, 26, 20, 17, 25, 26];
    for (let ri = 0; ri < rows.length; ri++) {
      const rh = rows[ri], gap = 3;
      const sh = rh - gap;
      let cx = -R.r(10, 55);
      while (cx < w) {
        const sw = R.r(44, 128);
        const hue = R.r(26, 40), sat = R.r(3, 11), lit = R.r(29, 46);
        const drawStone = (sx: number) => {
          const gr = x.createLinearGradient(0, y + 1, 0, y + 1 + sh);
          gr.addColorStop(0, `hsl(${hue},${sat}%,${Math.min(54, lit + 5.5)}%)`);
          gr.addColorStop(0.55, `hsl(${hue},${sat}%,${lit}%)`);
          gr.addColorStop(1, `hsl(${hue},${sat}%,${Math.max(18, lit - 8)}%)`);
          x.fillStyle = gr;
          x.fillRect(sx + 1.5, y + 1.5, sw - 3, sh);
          x.fillStyle = `rgba(28,26,23,${R.r(0.10, 0.24)})`;
          x.fillRect(sx + 2, y + 1.5 + sh * R.r(0.25, 0.7), sw - 4, 1.5);
          x.fillStyle = 'rgba(18,17,15,0.50)';
          x.fillRect(sx + 1, y + sh + 0.5, sw - 2, 2);
        };
        drawStone(cx);
        if (cx < 0) drawStone(cx + w);
        else if (cx + sw > w) drawStone(cx - w);
        cx += sw;
      }
      y += rh;
    }
    for (let i = 0; i < 22; i++) {
      const sx = R.r(0, w), sw = R.r(10, 34), a = R.r(0.035, 0.085);
      x.fillStyle = i % 3 === 0 ? `rgba(34,38,30,${a})` : `rgba(22,23,21,${a})`;
      x.fillRect(sx, 0, sw, h);
      if (sx + sw > w) x.fillRect(sx - w, 0, sw, h);
    }
    for (let i = 0; i < 650; i++) {
      x.fillStyle = R.n() < 0.45 ? 'rgba(195,192,184,0.06)' : 'rgba(22,22,19,0.15)';
      x.fillRect(R.r(0, w), R.r(0, h), R.r(1, 3.5), R.r(1, 2));
    }
  });
  if (t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}

/** Weathered "GARBAGE" front decal for the NE corner gray metal dumpster. */
function garbageTex(): THREE.CanvasTexture | null {
  return makeTex(256, 96, (x, w, h) => {
    x.fillStyle = '#232629';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#dedbd2';
    x.fillRect(6, 6, w - 12, h - 12);
    x.fillStyle = '#1f2326';
    x.fillRect(6, 6, 72, h - 12);
    x.strokeStyle = '#e6e3da'; x.lineWidth = 4;
    x.beginPath(); x.arc(42, h / 2, 22, 0, Math.PI * 2); x.stroke();
    x.fillStyle = '#e6e3da';
    x.fillRect(33, 38, 18, 22);
    x.fillRect(30, 33, 24, 4);
    x.fillStyle = '#1c1f22';
    x.font = 'bold 28px sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('GARBAGE', 164, 34);
    x.fillStyle = '#4e5256';
    x.font = 'bold 10px sans-serif';
    x.fillText('NO HAZARDOUS WASTE', 164, 58);
    x.fillText('KEEP LIDS CLOSED', 164, 72);
    const gr = x.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(55,48,38,0.16)');
    gr.addColorStop(0.5, 'rgba(55,48,38,0.03)');
    gr.addColorStop(1, 'rgba(40,34,26,0.22)');
    x.fillStyle = gr; x.fillRect(0, 0, w, h);
  });
}

/** Seattle/MUTCD street sign faces (one-way, parking, bike route, and green street-name blades). */
function streetSignTex(kind: 'oneway' | 'nopark' | 'bike' | 'park_small' | 'ne45' | 'ave17'): THREE.CanvasTexture | null {
  const blade = kind === 'ne45' || kind === 'ave17';
  const W = blade ? 512 : 192, H = blade ? 128 : (kind === 'bike' ? 320 : 256);
  return makeTex(W, H, (x, w, h) => {
    const rr = (pad: number, rad: number) => {
      x.beginPath(); x.roundRect(pad, pad, w - pad * 2, h - pad * 2, rad);
    };
    x.textAlign = 'center'; x.textBaseline = 'middle';
    if (blade) {
      x.fillStyle = '#0e6b43'; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#eef2ee'; x.lineWidth = 6; rr(7, 12); x.stroke();
      x.fillStyle = '#f2f5f2';
      if (kind === 'ne45') {
        x.font = 'bold 64px sans-serif'; x.fillText('NE 45th St', w * 0.48, h * 0.54);
        x.font = 'bold 20px sans-serif'; x.fillText('1700', w * 0.89, h * 0.28);
      } else {
        x.font = 'bold 58px sans-serif'; x.fillText('17th Ave NE', w * 0.48, h * 0.54);
        x.font = 'bold 20px sans-serif'; x.fillText('4500', w * 0.90, h * 0.28);
      }
    } else if (kind === 'oneway') {
      x.fillStyle = '#b6b7b2'; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#101215'; x.lineWidth = 8; rr(9, 14); x.stroke();
      x.fillStyle = '#101215'; x.font = '900 60px sans-serif';
      x.fillText('ONE', w / 2, 64);
      x.fillText('WAY', w / 2, 126);
      x.beginPath();
      x.moveTo(30, 182); x.lineTo(118, 182); x.lineTo(118, 160);
      x.lineTo(164, 196); x.lineTo(118, 232); x.lineTo(118, 210); x.lineTo(30, 210);
      x.closePath(); x.fill();
    } else if (kind === 'nopark' || kind === 'park_small') {
      x.fillStyle = '#b6b7b2'; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#8a1b18'; x.lineWidth = 7; rr(8, 12); x.stroke();
      x.fillStyle = '#8a1b18';
      if (kind === 'nopark') {
        x.font = 'bold 46px sans-serif'; x.fillText('NO', w / 2, 58);
        x.font = 'bold 34px sans-serif'; x.fillText('PARKING', w / 2, 106);
        x.font = 'bold 26px sans-serif'; x.fillText('ANY', w / 2, 152);
        x.fillText('TIME', w / 2, 184);
        x.fillRect(46, 214, 100, 10);
        x.beginPath(); x.moveTo(32, 219); x.lineTo(54, 206); x.lineTo(54, 232); x.fill();
        x.beginPath(); x.moveTo(160, 219); x.lineTo(138, 206); x.lineTo(138, 232); x.fill();
      } else {
        x.fillRect(14, 14, w - 28, 62);
        x.fillStyle = '#d8d6d0'; x.font = 'bold 26px sans-serif';
        x.fillText('NO PARKING', w / 2, 46);
        x.fillStyle = '#156a3e'; x.font = 'bold 44px sans-serif';
        x.fillText('2 HR', w / 2, 126);
        x.font = 'bold 24px sans-serif'; x.fillText('PARKING', w / 2, 166);
        x.fillStyle = '#101215'; x.font = 'bold 18px sans-serif';
        x.fillText('7AM - 6PM', w / 2, 202);
        x.fillText('EXCEPT RPZ', w / 2, 226);
      }
    } else {
      x.fillStyle = '#0e7446'; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#eef2ee'; x.lineWidth = 6; rr(8, 12); x.stroke();
      x.strokeStyle = '#f2f5f2'; x.lineWidth = 6;
      x.beginPath(); x.arc(62, 112, 24, 0, Math.PI * 2); x.stroke();
      x.beginPath(); x.arc(130, 112, 24, 0, Math.PI * 2); x.stroke();
      x.beginPath();
      x.moveTo(62, 112); x.lineTo(92, 112); x.lineTo(116, 78); x.lineTo(80, 78); x.closePath();
      x.moveTo(92, 112); x.lineTo(76, 66); x.moveTo(130, 112); x.lineTo(112, 66); x.lineTo(124, 62);
      x.stroke();
      x.fillStyle = '#f2f5f2'; x.font = 'bold 30px sans-serif';
      x.fillText('BIKE', w / 2, 182);
      x.fillText('ROUTE', w / 2, 218);
      x.font = 'bold 18px sans-serif';
      x.fillText('U-DISTRICT', w / 2, 260);
      x.fillText('↑', w / 2, 288);
    }
  });
}

/** Airy Japanese maple leaf-card texture: olive-green foliage tipped with warm reddish-orange. */
function mapleFoliageTex(): THREE.CanvasTexture | null {
  return makeTex(256, 256, (x, n) => {
    const R = new Rng(19259);
    x.clearRect(0, 0, n, n);
    for (let i = 0; i < 145; i++) {
      const a = R.r(0, Math.PI * 2), u = Math.sqrt(R.n()), d = u * n * 0.43;
      const px = n / 2 + Math.cos(a) * d, py = n / 2 + Math.sin(a) * d, sz = R.r(10, 19);
      const isTip = u > 0.56 ? R.n() < 0.58 : R.n() < 0.16;
      const hue = isTip ? R.r(10, 34) : R.r(68, 96);
      const sat = isTip ? R.r(42, 62) : R.r(30, 48);
      const lit = (isTip ? 30 : 25) + R.r(-6, 14) + u * 6;
      x.save(); x.translate(px, py); x.rotate(R.r(0, Math.PI * 2));
      x.fillStyle = `hsl(${hue},${sat}%,${lit}%)`;
      for (let k = -2; k <= 2; k++) {
        const la = k * 0.52, ll = sz * (1 - Math.abs(k) * 0.18);
        x.save(); x.rotate(la);
        x.beginPath();
        x.moveTo(0, 2); x.quadraticCurveTo(ll * 0.24, -ll * 0.45, 0, -ll);
        x.quadraticCurveTo(-ll * 0.24, -ll * 0.45, 0, 2);
        x.fill();
        x.restore();
      }
      x.restore();
    }
  });
}

/** Dense feathery conifer/evergreen foliage card (dark green for arborvitae/ivy, blue-green for weeping conifer). */
function coniferFoliageTex(blue = false): THREE.CanvasTexture | null {
  return makeTex(256, 256, (x, n) => {
    const R = new Rng(blue ? 7741 : 7703);
    x.clearRect(0, 0, n, n);
    for (let i = 0; i < 380; i++) {
      const inner = i < 120;
      const a = R.r(0, Math.PI * 2), u = Math.pow(R.n(), inner ? 0.72 : 0.58);
      const d = u * n * (inner ? 0.30 : 0.39);
      const px = n / 2 + Math.cos(a) * d, py = n / 2 + Math.sin(a) * d;
      const l = inner ? R.r(24, 38) : R.r(19, 34) * (1 - 0.22 * u);
      const hue = (blue ? 156 : 92) + R.r(-12, 13);
      const sat = (blue ? 25 : 40) + R.r(-7, 10);
      const lit = inner
        ? (blue ? 15 : 10) + u * 5 + R.r(-3, 5)
        : (blue ? 19 : 13) + u * 8 + R.r(-4, 9);
      const fw = inner ? 0.24 : 0.21;
      x.save(); x.translate(px, py); x.rotate(a + Math.PI / 2 + R.r(-0.7, 0.7));
      x.fillStyle = `hsl(${hue},${sat}%,${lit}%)`;
      for (let s = -2; s <= 2; s++) {
        const sl = l * (0.96 - Math.abs(s) * 0.14);
        x.save(); x.rotate(s * 0.25);
        x.beginPath(); x.ellipse(0, -sl * 0.35, sl * fw, sl * 0.50, 0, 0, Math.PI * 2); x.fill();
        x.restore();
      }
      x.restore();
    }
  });
}

/** Seamless alpha-tested galvanized diamond-mesh texture for chain-link fencing. */
function chainLinkTex(): THREE.CanvasTexture | null {
  const t = makeTex(128, 128, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.strokeStyle = 'rgba(115,120,124,0.85)';
    x.lineWidth = 5;
    const step = 32;
    for (let i = -h; i <= w + h; i += step) {
      x.beginPath(); x.moveTo(i, 0); x.lineTo(i + h, h); x.stroke();
      x.beginPath(); x.moveTo(i + h, 0); x.lineTo(i, h); x.stroke();
    }
  });
  if (t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}

/**
 * Sculpts one seated antique-gold SAE lion in local coordinates:
 * base of plinth at y = 0, facing +z, ~1.48 m tall (matching the 4506 17th Ave NE pair).
 * The mane is a continuously displaced mesh with dark-bronze patina baked into the lock grooves.
 */
function buildLionGeo(tailSide: 1 | -1): THREE.BufferGeometry {
  const k = new Kit();
  const hi = { c: '#b89542', m: 0.72, g: 0.36 };
  const md = { c: '#9b7b32', m: 0.68, g: 0.42 };
  const dk = { c: '#634b1b', m: 0.60, g: 0.54 };
  const pl = { c: '#26272a', m: 0.12, g: 0.85 };

  k.rbox(0.64, 0.10, 1.06, 0.018, { p: [0, 0.05, 0], ...pl });

  k.sph(0.25, { p: [0, 0.27, -0.26], s: [0.96, 0.84, 1.00], ...md }, 14);
  k.sph(0.23, { p: [0, 0.44, -0.17], r: [0.52, 0, 0], s: [0.92, 1.25, 0.96], ...md }, 14);
  k.sph(0.24, { p: [0, 0.63, -0.06], r: [0.44, 0, 0], s: [0.92, 1.22, 0.94], ...md }, 14);
  k.sph(0.27, { p: [0, 0.83, 0.07], r: [0.24, 0, 0], s: [0.98, 1.12, 0.98], ...hi }, 14);
  k.sph(0.18, { p: [0, 0.40, 0.00], r: [0.58, 0, 0], s: [0.80, 1.15, 0.72], ...dk }, 10);

  for (const sg of [-1, 1]) {
    k.sph(0.185, { p: [sg * 0.155, 0.30, -0.20], r: [-0.42, sg * 0.08, sg * 0.08], s: [0.64, 1.18, 1.18], ...md }, 12);
    k.sph(0.135, { p: [sg * 0.175, 0.25, -0.10], r: [0.2, 0, 0], s: [0.62, 0.92, 1.15], ...hi }, 10);
    k.cyl(0.082, 0.068, 0.32, { p: [sg * 0.175, 0.16, -0.04], r: [1.42, 0, 0], ...md }, 10);
    k.sph(0.078, { p: [sg * 0.175, 0.145, 0.10], s: [0.92, 0.56, 1.22], ...md }, 10);
    k.sph(0.135, { p: [sg * 0.16, 0.69, 0.16], r: [-0.15, 0, 0], s: [0.80, 1.22, 0.95], ...md }, 12);
    k.cyl(0.102, 0.082, 0.34, { p: [sg * 0.152, 0.51, 0.21], r: [-0.20, 0, 0], ...hi }, 12);
    k.cyl(0.082, 0.068, 0.28, { p: [sg * 0.150, 0.27, 0.26], r: [-0.12, 0, 0], ...md }, 12);
    k.sph(0.074, { p: [sg * 0.150, 0.20, 0.275], s: [0.92, 0.85, 1.05], ...md }, 10);
    k.sph(0.094, { p: [sg * 0.150, 0.148, 0.345], s: [1.04, 0.58, 1.26], ...hi }, 10);
    for (let ti = 0; ti < 4; ti++) {
      const tx = sg * 0.150 + (ti - 1.5) * 0.042;
      const tz = 0.435 - Math.abs(ti - 1.5) * 0.014;
      k.sph(0.028, { p: [tx, 0.132, tz], s: [0.82, 0.78, 1.28], ...hi }, 8);
    }
  }

  const tailPts: [number, number, number][] = [
    [0, 0.17, -0.45], [tailSide * 0.15, 0.135, -0.44], [tailSide * 0.25, 0.13, -0.32],
    [tailSide * 0.26, 0.13, -0.12], [tailSide * 0.24, 0.135, 0.07], [tailSide * 0.20, 0.145, 0.19],
  ];
  k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tailPts.map(p => new THREE.Vector3(...p))), 16, 0.028, 7, false), md);
  k.sph(0.044, { p: [tailSide * 0.19, 0.15, 0.22], s: [0.85, 0.72, 1.45], ...hi }, 8);

  {
    const mg = new THREE.SphereGeometry(1, 36, 26);
    const pos = mg.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    const aks = new Float32Array(pos.count * 3);
    const cDk = new THREE.Color('#4f3a12'), cMd = new THREE.Color('#9a7a31'), cHi = new THREE.Color('#c6a34c'), tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const ux = pos.getX(i), uy = pos.getY(i), uz = pos.getZ(i);
      const v = (uy + 1) * 0.5;
      const phi = Math.atan2(ux, uz);
      const sway = Math.sin(v * 6.2 + Math.abs(phi) * 1.4) * 0.65;
      const w1 = Math.sin(phi * 12 + sway);
      const w2 = Math.sin(phi * 20 - v * 5.0 + 0.7);
      const tier = Math.sin(v * 18.0 + Math.cos(phi * 6) * 1.1);
      const ridge = THREE.MathUtils.clamp(0.5 + 0.28 * w1 + 0.14 * w2 + 0.12 * tier, 0, 1);
      const poleFade = Math.sin(Math.min(1, Math.max(0.02, v)) * Math.PI);
      const front = Math.max(0, uz);
      const rx = 0.285 * (0.76 + 0.34 * Math.sin(v * Math.PI * 0.88)) * (1 - 0.18 * Math.pow(1 - v, 2));
      const rz = 0.295 * (0.78 + 0.30 * Math.sin(v * Math.PI * 0.85));
      let y = 1.03 + uy * 0.42 - front * (1 - v) * 0.14 + (1 - front) * (1 - v) * 0.08;
      const fx = ux / 0.58, fy = (y - 1.18) / 0.19;
      const faceMask = uz > 0.25 ? Math.max(0, 1 - (fx * fx + fy * fy)) : 0;
      const disp = (1 + (ridge - 0.48) * 0.20 * poleFade) * (1 - 0.30 * faceMask);
      const x = ux * rx * disp;
      const z = 0.11 + uz * rz * disp + (v - 0.5) * 0.05;
      if (v > 0.88) y += (ridge - 0.5) * 0.03 * (1 - v) * 5;
      pos.setXYZ(i, x, y, z);
      const shade = THREE.MathUtils.clamp(ridge * (0.78 + 0.28 * v) - faceMask * 0.25, 0, 1);
      if (shade < 0.5) tmp.copy(cDk).lerp(cMd, shade * 2);
      else tmp.copy(cMd).lerp(cHi, (shade - 0.5) * 2);
      cols.set([tmp.r, tmp.g, tmp.b], i * 3);
      aks.set([0.56 - 0.22 * shade, 0.60 + 0.15 * shade, 0], i * 3);
    }
    mg.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    mg.setAttribute('aK', new THREE.BufferAttribute(aks, 3));
    mg.computeVertexNormals();
    const ni = mg.toNonIndexed();
    const r = new THREE.BufferGeometry();
    r.setAttribute('position', ni.attributes.position);
    r.setAttribute('normal', ni.attributes.normal);
    r.setAttribute('color', ni.attributes.color);
    r.setAttribute('aK', ni.attributes.aK);
    k.parts.push(r);
  }
  for (const sg of [-1, 1]) {
    k.sph(0.088, { p: [sg * 0.095, 1.385, 0.17], r: [-0.35, sg * 0.2, -sg * 0.28], s: [0.88, 0.72, 1.35], ...hi }, 10);
  }

  k.sph(0.175, { p: [0, 1.20, 0.24], s: [0.92, 0.98, 1.06], ...md }, 14);
  k.rbox(0.20, 0.14, 0.16, 0.055, { p: [0, 1.23, 0.29], r: [0.12, 0, 0], ...hi });
  for (const sg of [-1, 1]) {
    k.sph(0.052, { p: [sg * 0.165, 1.33, 0.20], r: [0, sg * 0.35, -sg * 0.2], s: [0.82, 0.90, 0.48], ...md }, 8);
    k.rbox(0.105, 0.042, 0.09, 0.018, { p: [sg * 0.068, 1.248, 0.375], r: [0.18, -sg * 0.22, sg * 0.20], ...hi });
    k.sph(0.040, { p: [sg * 0.072, 1.212, 0.378], s: [1.05, 0.62, 0.58], ...dk }, 8);
    k.sph(0.022, { p: [sg * 0.070, 1.212, 0.394], s: [1.1, 0.75, 0.7], ...hi }, 8);
    k.sph(0.068, { p: [sg * 0.102, 1.158, 0.335], r: [0.2, sg * 0.25, 0], s: [0.68, 0.85, 1.12], ...md }, 8);
    k.rbox(0.088, 0.082, 0.135, 0.032, { p: [sg * 0.046, 1.122, 0.425], r: [0.08, sg * 0.10, 0], ...hi });
  }
  k.rbox(0.092, 0.095, 0.21, 0.030, { p: [0, 1.188, 0.395], r: [0.30, 0, 0], ...hi });
  k.rbox(0.086, 0.048, 0.055, 0.018, { p: [0, 1.162, 0.482], r: [0.25, 0, 0], ...dk });
  k.rbox(0.115, 0.022, 0.095, 0.008, { p: [0, 1.084, 0.425], ...dk });
  k.rbox(0.108, 0.062, 0.145, 0.024, { p: [0, 1.055, 0.400], ...md });

  return k.geo();
}

/** Builds the complete SAE fraternity house, grounds, colliders and extra meshes. */
export function buildSae(T: Terrain): { g: Geo; col: Col; extra: THREE.Object3D[] } {
  if (!bareAdded) {
    bareAdded = true;
    const bareRects: readonly [number, number, number, number][] = [
      [-28.95, 13.70, -4.30, -3.50], // west mulch bed
      [28.00, 30.30, 8.80, 15.25],   // south main planter + 0.60 m mulch strip
      [28.05, 30.15, 15.15, 24.20],  // SE planter + bollard apron
      [26.55, 30.32, 6.52, 8.95],    // D2 stoop + straight south walk
      [26.85, 28.15, 3.08, 14.65],   // curved ADA walk rear leg + east south walk
      [27.60, 30.35, 3.05, 4.35],    // curved ADA walk south leg
      [-15.55, 0.60, 8.70, 20.25],   // 1968 wing interior
      [-0.10, 17.75, 0.00, 14.70],   // 1925 main house north/central interior
      [17.70, 23.65, 0.80, 14.70],   // 1925 SW-gable/SE-wing interior (keeps SW front lawn grassy)
      [23.50, 27.00, 4.00, 11.48],   // 1925 south pavilion interior
      [-15.50, 14.95, -3.60, 8.85],  // NW courtyard + raised west terrace
    ];
    for (const [t0, t1, e0, e1] of bareRects) {
      const cs = [toW(t0, e0), toW(t1, e0), toW(t1, e1), toW(t0, e1)];
      BARE.push([
        Math.min(cs[0][0], cs[1][0], cs[2][0], cs[3][0]),
        Math.min(cs[0][1], cs[1][1], cs[2][1], cs[3][1]),
        Math.max(cs[0][0], cs[1][0], cs[2][0], cs[3][0]),
        Math.max(cs[0][1], cs[1][1], cs[2][1], cs[3][1]),
      ]);
    }
  }
  const g = new Geo(OX, OZ);
  const col = new Col();
  const k = new Kit(); // local (x = e, y = worldY, z = t)
  const extra: THREE.Object3D[] = [];
  const localGroup = new THREE.Group();
  localGroup.position.set(OX, 0, OZ);
  localGroup.rotation.y = YAW;
  localGroup.matrixAutoUpdate = false;
  localGroup.updateMatrix();

  const tat = (t: number, e: number) => { const [x, z] = toW(t, e); return T.at(x, z); };
  const lbox = (t0: number, t1: number, e0: number, e1: number, y0: number, y1: number, bottom = false) => {
    const [x, z] = toW((t0 + t1) / 2, (e0 + e1) / 2);
    g.box(x, y0, z, t1 - t0, y1 - y0, e1 - e0, UX, UZ, bottom);
  };
  const cbox = (t0: number, t1: number, e0: number, e1: number, y0: number, y1: number) => {
    const [x, z] = toW((t0 + t1) / 2, (e0 + e1) / 2);
    col.box(x, y0, z, t1 - t0, y1 - y0, e1 - e0, UX, UZ);
  };
  /** Rotated box in local (t, e) frame: centered at (tc, ec), w along (ut, ue), d perpendicular. */
  const rbox = (tc: number, ec: number, w: number, d: number, y0: number, y1: number, ut: number, ue: number, bottom = false) => {
    const l = Math.hypot(ut, ue) || 1, at = ut / l, ae = ue / l;
    const [x, z] = toW(tc, ec);
    g.box(x, y0, z, w, y1 - y0, d, UX * at + EX * ae, UZ * at + EZ * ae, bottom);
  };
  /** Rotated collider box in local (t, e) frame (note: Col.box omits the bottom face). */
  const rcbox = (tc: number, ec: number, w: number, d: number, y0: number, y1: number, ut: number, ue: number) => {
    const l = Math.hypot(ut, ue) || 1, at = ut / l, ae = ue / l;
    const [x, z] = toW(tc, ec);
    col.box(x, y0, z, w, y1 - y0, d, UX * at + EX * ae, UZ * at + EZ * ae);
  };
  const cwall = (t0: number, e0: number, t1: number, e1: number, y0: number, y1: number) => {
    const a = toW(t0, e0), b = toW(t1, e1);
    col.wall(a[0], a[1], b[0], b[1], y0, y1);
  };
  /** Triangulates a strictly convex, planar polygon of local (t, e, y) vertices with +Y normal and slope-aligned shingle UVs. */
  const roofPoly = (pts: V3[], colFlag = true) => {
    if (pts.length < 3) return;
    const W = pts.map(p => toV(p[0], p[1], p[2]));
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < W.length; i++) {
      const a = W[i], b = W[(i + 1) % W.length];
      nx += (a[1] - b[1]) * (a[2] + b[2]);
      ny += (a[2] - b[2]) * (a[0] + b[0]);
      nz += (a[0] - b[0]) * (a[1] + b[1]);
    }
    if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const nl = Math.hypot(nx, ny, nz) || 1;
    const n: V3 = [nx / nl, ny / nl, nz / nl];
    // Right-handed slope basis: u horizontal left-to-right along eave, v = n x u straight up-slope.
    const hl = Math.hypot(n[0], n[2]);
    const ux = hl > 1e-4 ? n[2] / hl : EX;
    const uz = hl > 1e-4 ? -n[0] / hl : EZ;
    const vx = n[1] * uz, vy = n[2] * ux - n[0] * uz, vz = -n[1] * ux;
    const uvOf = (p: V3): [number, number] => {
      const dx = p[0] - OX, dy = p[1] - Y_EAVE_C, dz = p[2] - OZ;
      return [dx * ux + dz * uz, dx * vx + dy * vy + dz * vz];
    };
    const u0 = uvOf(W[0]);
    for (let i = 1; i + 1 < W.length; i++) {
      const A = W[0], B = W[i], C = W[i + 1];
      const u1 = uvOf(B), u2 = uvOf(C);
      g.tri(A, B, C, n, [u0[0], u0[1], u1[0], u1[1], u2[0], u2[1]]);
      if (colFlag) {
        const cy = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]);
        if (cy >= 0) col.tri(A, B, C); else col.tri(A, C, B);
      }
    }
  };
  const roofQuad = (a: V3, b: V3, c: V3, d: V3, collide = true) => roofPoly([a, b, c, d], collide);
  const flatRect = (t0: number, t1: number, e0: number, e1: number, y: number, up = 1, collide = false) => {
    const A = toV(t0, e0, y), B = toV(t1, e0, y), C = toV(t1, e1, y), D = toV(t0, e1, y);
    const wt = t1 - t0, we = e1 - e0;
    g.quad(A, B, C, D, [0, up, 0], [0, 0, wt, 0, wt, we, 0, we]);
    if (collide) { if (up < 0) col.quad(A, D, C, B); else col.quad(A, B, C, D); }
  };
  /** Horizontal polygon of local [t, e] vertices (convex or concave), with optional winding-correct collider. */
  const flatPoly = (pts: Pt[], y: number, ny = 1, addCol = false) => {
    if (pts.length < 3) return;
    const wp: number[] = [];
    const v2: THREE.Vector2[] = [];
    for (const [t, e] of pts) {
      const [x, z] = toW(t, e);
      wp.push(x, z);
      v2.push(new THREE.Vector2(x, z));
    }
    const up = ny < 0 ? -1 : 1;
    g.flat(wp, undefined, y, up);
    if (addCol) {
      for (const [i, j, m] of THREE.ShapeUtils.triangulateShape(v2, [])) {
        const A = v2[i], B = v2[j], C = v2[m];
        const cr = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x);
        const pA: V3 = [A.x, y, A.y], pB: V3 = [B.x, y, B.y], pC: V3 = [C.x, y, C.y];
        if ((cr < 0) === (up > 0)) col.tri(pA, pB, pC); else col.tri(pA, pC, pB);
      }
    }
  };
  const decal = (
    tex: THREE.CanvasTexture | null, w: number, h: number, e: number, y: number, t: number, ry: number,
    opts: { bump?: number; rough?: number; metal?: number; alpha?: boolean; env?: number } = {},
  ) => {
    if (!tex) return;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: opts.rough ?? 0.85,
      metalness: opts.metal ?? 0.05,
      ...(opts.env !== undefined ? { envMapIntensity: opts.env } : {}),
      ...(opts.bump ? { bumpMap: tex, bumpScale: opts.bump } : {}),
      ...(opts.alpha ? { transparent: true, alphaTest: 0.12 } : {}),
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(e, y, t);
    m.rotation.y = ry;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    localGroup.add(m);
  };

  // Queued buffers for the single merged pierced-brick screen-wall mesh (emitted in part0_tail.ts).
  const pbPos: number[] = [], pbNor: number[] = [], pbUv: number[] = [], pbIdx: number[] = [];
  /**
   * Queues a 2-face alpha-tested pierced-brick panel along (t0, e0) -> (t1, e1), y0..y1,
   * plus thin inset solid brick top/mid-band/bottom caps in g for 3D depth.
   */
  const addPiercedBrickPanel = (
    t0: number, e0: number, t1: number, e1: number, y0: number, y1: number,
    thick = 0.14, collide = false,
  ) => {
    const dt = t1 - t0, de = e1 - e0, L = Math.hypot(dt, de), H = y1 - y0;
    if (L < 0.02 || H < 0.05) return;
    const st = dt / L, se = de / L;
    // In localGroup (x = e, y, z = t), n = (se, 0, st) x (0, 1, 0) = (-st, 0, se).
    const ne = -st, nt = se;
    const u1 = L / PB_TEX_W;
    const v0 = 1 - H / PB_TEX_H; // anchored at y1 (v = 1); ClampToEdgeWrapping clamps below 0 to solid bottom course
    for (const sg of [1, -1] as const) {
      const oe = ne * sg * (thick * 0.5), ot = nt * sg * (thick * 0.5);
      const base = pbPos.length / 3;
      pbPos.push(
        e0 + oe, y0, t0 + ot,
        e1 + oe, y0, t1 + ot,
        e1 + oe, y1, t1 + ot,
        e0 + oe, y1, t0 + ot,
      );
      for (let i = 0; i < 4; i++) pbNor.push(ne * sg, 0, nt * sg);
      // Same u along (t0, e0) -> (t1, e1) on both faces so holes align straight through the panel.
      pbUv.push(0, v0, u1, v0, u1, 1, 0, 1);
      if (sg > 0) pbIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      else pbIdx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
    const tm = (t0 + t1) * 0.5, em = (e0 + e1) * 0.5, capD = Math.max(0.02, thick - 0.006);
    g.set(P('brickold'), [100, 79, 61]);
    rbox(tm, em, L, capD, Math.max(y0, y1 - 0.16), y1, st, se, true);
    if (y1 - 0.92 > y0 + 0.04) rbox(tm, em, L, capD, y1 - 0.92, y1 - 0.76, st, se, true);
    if (H > 0.30) rbox(tm, em, L, capD, y0, y0 + 0.04, st, se, false);
    if (collide) rcbox(tm, em, L, thick, y0, y1, st, se);
  };

  // Queued buffers for the single merged painted parking-stall-number mesh (emitted in part0_tail.ts).
  const snPos: number[] = [], snNor: number[] = [], snUv: number[] = [], snIdx: number[] = [];
  /**
   * Queues a terrain-hugging painted white stencil stall number (1..27).
   * (upT, upE) points toward the top of the digits (typically into the stall, away from the driver).
   */
  const addStallNum = (num: number, t: number, e: number, upT: number, upE: number, size = 0.52, yOff = 0.028) => {
    if (num < 1 || num > 27) return;
    const l = Math.hypot(upT, upE) || 1, ut = upT / l, ue = upE / l;
    // right = up x (0, 1, 0) in (x = e, y, z = t) => (re, rt) = (-ut, ue).
    const re = -ut, rt = ue, hs = size * 0.5;
    const idx = Math.round(num) - 1, c = idx % 8, r = Math.floor(idx / 8);
    const u0 = (c + 0.04) / 8, u1 = (c + 0.96) / 8;
    const v1 = 1 - (r + 0.04) / 4, v0 = 1 - (r + 0.96) / 4;
    const corners: [number, number, number, number][] = [
      [t - rt * hs - ut * hs, e - re * hs - ue * hs, u0, v0],
      [t + rt * hs - ut * hs, e + re * hs - ue * hs, u1, v0],
      [t + rt * hs + ut * hs, e + re * hs + ue * hs, u1, v1],
      [t - rt * hs + ut * hs, e - re * hs + ue * hs, u0, v1],
    ];
    const base = snPos.length / 3;
    for (const [ct, ce, u, v] of corners) {
      snPos.push(ce, tat(ct, ce) + yOff, ct);
      snNor.push(0, 1, 0);
      snUv.push(u, v);
    }
    snIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  /**
   * Adds a parapeted gable back face, outer shoulder edges, thin weathered STONE_D coping,
   * configurable stringcourse bands (fractions of yPk - ySh above ySh), and optional slit vent.
   * Pass yBot = 81.75 for the 3 main gables; use opts.yEdge0/yEdge1 to stop an outer edge at a
   * perpendicular wall's top (e.g. Y_EAVE_N or Y_EAVE_C) and prevent coplanar z-fighting.
   */
  const gableCoping = (
    w: Wall, s0: number, s1: number, shW: number, ySh: number, yPk: number,
    thick = 0.30, withVent = false, yBot = ySh - 0.5, opts: GableOpts = {},
  ) => {
    const mid = (s0 + s1) / 2;
    const back = new Wall(g, w.t0 + w.st * w.L - w.nt * thick, w.e0 + w.se * w.L - w.ne * thick, w.t0 - w.nt * thick, w.e0 - w.ne * thick, w.base);
    const bs0 = w.L - s1, bs1 = w.L - s0, bmid = (bs0 + bs1) / 2;
    g.set(P('brickold'), BRICK_25);
    back.face([[bs0, yBot], [bs1, yBot], [bs1, ySh], [bs1 - shW, ySh], [bmid, yPk], [bs0 + shW, ySh], [bs0, ySh]], [], 0);
    for (const [se, sg, yE] of [[s0, -1, opts.yEdge0 ?? yBot], [s1, 1, opts.yEdge1 ?? yBot]] as const) {
      if (ySh <= yE + 1e-3) continue;
      const v0 = yE - w.base, v1 = ySh - w.base;
      g.quad(w.p(se, yE, 0), w.p(se, ySh, 0), w.p(se, ySh, -thick), w.p(se, yE, -thick),
        [w.wux * sg, 0, w.wuz * sg], [0, v0, 0, v1, thick, v1, thick, v0]);
    }
    // Thin (~0.11 m) weathered cast-stone coping along flat-topped kneeler shoulders & rakes
    g.set(P('concrete'), STONE_D);
    const ch = 0.11, oF = 0.06, oB = -thick - 0.04, cpD = oF - oB, oMid = (oF + oB) / 2;
    w.bar(s0 + shW / 2 - 0.015, ySh, shW + 0.07, ch, oMid, cpD);
    w.bar(s1 - shW / 2 + 0.015, ySh, shW + 0.07, ch, oMid, cpD);
    const bwn: V3 = [-w.wn[0], 0, -w.wn[2]];
    for (const [a, b] of [[[s0 + shW, ySh], [mid, yPk]], [[s1 - shW, ySh], [mid, yPk]]] as const) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const sg = b[0] > a[0] ? -1 : 1;
      const ns = ((b[1] - a[1]) / len) * sg, ny = Math.abs(b[0] - a[0]) / len;
      const aT: Pt = [a[0] + ns * ch, a[1] + ny * ch];
      const bT: Pt = [b[0], b[1] + ch / Math.max(0.25, ny)];
      const tn: V3 = [w.wux * ns, ny, w.wuz * ns];
      g.quad(w.p(aT[0], aT[1], oF), w.p(bT[0], bT[1], oF), w.p(bT[0], bT[1], oB), w.p(aT[0], aT[1], oB), tn, [0, 0, len, 0, len, cpD, 0, cpD]);
      g.quad(w.p(a[0], a[1], oF), w.p(b[0], b[1], oF), w.p(bT[0], bT[1], oF), w.p(aT[0], aT[1], oF), w.wn, [0, 0, len, 0, len, ch, 0, ch]);
      g.quad(w.p(a[0], a[1], oB), w.p(b[0], b[1], oB), w.p(bT[0], bT[1], oB), w.p(aT[0], aT[1], oB), bwn, [0, 0, len, 0, len, ch, 0, ch]);
      g.quad(w.p(a[0], a[1], oF), w.p(b[0], b[1], oF), w.p(b[0], b[1], oB), w.p(a[0], a[1], oB), [-tn[0], -tn[1], -tn[2]], [0, 0, len, 0, len, cpD, 0, cpD]);
    }
    const span = s1 - s0 - 2 * shW, rise = Math.max(0.01, yPk - ySh);
    const bands = opts.bands ?? (withVent ? [0.45] : []);
    let yTopBand = ySh + rise * 0.45;
    if (bands.length > 0) {
      g.set(P('concrete'), STONE);
      let maxB = -Infinity;
      for (const bf of bands) {
        const yB = ySh + rise * bf;
        const bh = 0.13;
        const bw = bf <= 0 ? s1 - s0 - 0.08 : span * Math.max(0, (yPk - (yB + bh * 0.85)) / rise);
        if (bw > 0.15) w.bar(mid, yB, bw, bh, 0.03, 0.08);
        if (yB > maxB) maxB = yB;
      }
      yTopBand = maxB;
    }
    if (withVent) {
      // Narrow vertical cast-stone-framed slit vent near apex, clamped clear of the sloped rake coping
      const vy = yTopBand + (opts.ventTouchBand ? 0.12 : 0.22);
      const yMax = yPk - 0.46 * (rise / Math.max(0.1, span));
      const targetH = opts.ventTouchBand ? (yPk - vy) * 0.72 : (yPk - yTopBand) * 0.50;
      const vh = Math.min(0.96, targetH, yMax - vy);
      if (vh > 0.28) {
        g.set(P('concrete'), STONE);
        w.bar(mid, vy, 0.40, vh, 0.03, 0.08);
        const sy0 = vy + 0.08, sy1 = vy + vh - 0.08, sym = (sy0 + sy1) / 2;
        g.set(P('concrete'), FRAME);
        w.bar(mid, sy0, 0.18, sy1 - sy0, 0.055, 0.05);
        g.set(P('concrete'), STONE_D);
        w.bar(mid, sym - 0.015, 0.19, 0.03, 0.072, 0.04);
        if (sy1 - sy0 > 0.24) {
          for (const [ya, yb] of [[sy0 + 0.03, sym - 0.02], [sym + 0.02, sy1 - 0.03]] as const) {
            g.beam(w.p(mid - 0.075, ya, 0.072), w.p(mid + 0.075, yb, 0.072), 0.024);
            g.beam(w.p(mid + 0.075, ya, 0.072), w.p(mid - 0.075, yb, 0.072), 0.024);
          }
        }
        w.bar(mid, sym - 0.03, 0.06, 0.06, 0.076, 0.04);
      }
    }
  };

  /** Metal perimeter railing along a line in local (t, e) coords; pickets stop at the sub-rail when present. */
  const railing = (
    t0: number, e0: number, t1: number, e1: number, y0: number,
    h = 0.96, colC: V3 = FRAME, opts: RailingOpts | boolean = {},
  ) => {
    const o: RailingOpts = typeof opts === 'boolean' ? { frieze: opts } : opts;
    const dt = t1 - t0, de = e1 - e0, L = Math.hypot(dt, de);
    if (L < 0.02) return;
    const st = dt / L, se = de / L;
    const pux = UX * st + EX * se, puz = UZ * st + EZ * se;
    const np = Math.max(1, o.bays ?? Math.max(2, Math.round(L / 1.4)));
    const at = (f: number, y: number): V3 => toV(t0 + dt * f, e0 + de * f, y);
    const yTop = y0 + h;
    const yBot = o.botRailY ?? (y0 + 0.12);
    const subDrop = o.subRail ?? (o.frieze ? 0.14 : 0);
    const yBalTop = subDrop > 0 ? yTop - subDrop : yTop;
    const postW = o.postW ?? 0.046, picketW = o.picketW ?? 0.018;
    const cr = o.roundedEnds ? Math.min(0.08, L * 0.25, h * 0.4) : 0;
    const cf = cr / L;

    g.set(P('concrete'), colC);
    g.beam(at(cf, yTop), at(1 - cf, yTop), postW);
    if (cr > 0.005) {
      const segs = 4;
      for (let j = 0; j < segs; j++) {
        const a0 = Math.PI - (j * Math.PI) / (2 * segs), a1 = Math.PI - ((j + 1) * Math.PI) / (2 * segs);
        g.beam(
          at((cr + Math.cos(a0) * cr) / L, yTop - cr + Math.sin(a0) * cr),
          at((cr + Math.cos(a1) * cr) / L, yTop - cr + Math.sin(a1) * cr),
          postW * 0.92,
        );
        const b0 = Math.PI / 2 - (j * Math.PI) / (2 * segs), b1 = Math.PI / 2 - ((j + 1) * Math.PI) / (2 * segs);
        g.beam(
          at((L - cr + Math.cos(b0) * cr) / L, yTop - cr + Math.sin(b0) * cr),
          at((L - cr + Math.cos(b1) * cr) / L, yTop - cr + Math.sin(b1) * cr),
          postW * 0.92,
        );
      }
    }
    if (subDrop > 0) g.beam(at(0, yBalTop), at(1, yBalTop), 0.030);
    g.beam(at(0, yBot), at(1, yBot), 0.032);
    for (let i = 0; i <= np; i++) {
      if (i === 0 && o.skipStartPost) continue;
      if (i === np && o.skipEndPost) continue;
      const f = i / np, [x, z] = toW(t0 + dt * f, e0 + de * f);
      const ph = (cr > 0.005 && (i === 0 || i === np)) ? h - cr : h;
      g.box(x, y0, z, postW, ph, postW, pux, puz);
    }
    const step = o.picketStep ?? 0.18;
    const bayL = L / np;
    const nb = Math.max(2, Math.round(bayL / step));
    if (yBalTop > yBot + 0.02) {
      for (let b = 0; b < np; b++) {
        for (let i = 1; i < nb; i++) {
          const f = (b + i / nb) / np, [x, z] = toW(t0 + dt * f, e0 + de * f);
          g.box(x, yBot, z, picketW, yBalTop - yBot, picketW, pux, puz);
        }
      }
    }
    if (o.frieze && subDrop > 0.04 && L > 0.2) {
      const ym = yBalTop + subDrop * 0.5, ry = subDrop * 0.37;
      const totalB = np * nb, df = Math.min(0.42 / totalB, 0.055 / L);
      for (let i = 0; i < totalB; i++) {
        const fc = (i + 0.5) / totalB;
        const pL = at(fc - df, ym), pT = at(fc, ym + ry), pR = at(fc + df, ym), pB = at(fc, ym - ry);
        g.beam(pL, pT, 0.015); g.beam(pT, pR, 0.015); g.beam(pR, pB, 0.015); g.beam(pB, pL, 0.015);
      }
    }
    if (o.collide !== false) cwall(t0, e0, t1, e1, y0, yTop);
  };

  /** Exact 45.0-deg shouldered-gable brick wall-dormer breaking a pitched roof eave (axis='e': W/E, axis='t': S/N). */
  const wallDormer = (c: number, front: number, back: number, dir: -1 | 1, yEave: number, width = 1.84, axis: 'e' | 't' = 'e', winW = 0.92) => {
    const hw = width / 2, sh = 0.24, yBase = yEave - 0.90, ySh = yEave + 1.03, yPk = ySh + (hw - sh);
    const w = axis === 'e'
      ? new Wall(g, dir < 0 ? c - hw : c + hw, front, dir < 0 ? c + hw : c - hw, front)
      : new Wall(g, front, dir > 0 ? c - hw : c + hw, front, dir > 0 ? c + hw : c - hw);
    const out: Pt[] = [[0, yBase], [width, yBase], [width, ySh], [width - sh, ySh], [hw, yPk], [sh, ySh], [0, ySh]];
    const wy0 = yEave - 0.73, wy1 = yEave + 0.71; // 81.12..82.56 (1.44 m) at yEave = 81.85
    w.build(out, P('brickold'), BRICK_25, [
      { s: hw, w: winW, y0: wy0, y1: wy1, cols: 1, rows: 2, style: 'plain', sill: 'brick' },
    ], 0, 0.18);
    // Clean dark lintel (no projecting cream corner stops)
    g.set(P('concrete'), HOOD_D);
    w.bar(hw, wy1, winW + 0.14, 0.09, 0.03, 0.08);
    // Subtle 2-step corbeled brick kneeler shoulders strictly outside [0, width] (zero z-fighting)
    const pTh = 0.26;
    g.set(P('brickold'), BRICK_25);
    for (const [edge, sg] of [[0, -1], [width, 1]] as const) {
      w.bar(edge + sg * 0.01, ySh - 0.16, 0.02, 0.08, -pTh * 0.5, pTh);
      w.bar(edge + sg * 0.02, ySh - 0.08, 0.04, 0.08, -pTh * 0.5, pTh);
    }
    // Parapet back face and exact o = 0..-pTh side edges down to yEave - 0.10 (no 5 mm bleed slit, no front z-fight)
    gableCoping(w, 0, width, sh, ySh, yPk, pTh, false, yEave - 0.10);
    // Side cheeks tucked cleanly beneath the dormer roof eave + slim fascia strip sealing the 2 cm overhang
    const d0 = Math.min(front - dir * 0.25, back), d1 = Math.max(front - dir * 0.25, back);
    const abox = (u0: number, u1: number, v0: number, v1: number, ya: number, yb: number, bot = false) =>
      axis === 'e' ? lbox(u0, u1, v0, v1, ya, yb, bot) : lbox(v0, v1, u0, u1, ya, yb, bot);
    const pt = (u: number, v: number, y: number): V3 => axis === 'e' ? [u, v, y] : [v, u, y];
    const yRE = ySh - 0.24, yRR = yPk - 0.14, eOff = hw - 0.06;
    const slope = (yRR - yRE) / Math.max(0.1, eOff);
    const yCheekTop = yRE + 0.02 * slope - 0.002; // sits 2 mm under roof at outer cheek face (0.08 inset)
    g.set(P('brickold'), BRICK_25);
    abox(c - hw + 0.08, c - hw + 0.26, d0, d1, yEave - 0.10, yCheekTop);
    abox(c + hw - 0.26, c + hw - 0.08, d0, d1, yEave - 0.10, yCheekTop);
    g.set(P('concrete'), FRAME);
    abox(c - eOff - 0.005, c - hw + 0.085, d0, d1, yRE - 0.035, yRE, true);
    abox(c + hw - 0.085, c + eOff + 0.005, d0, d1, yRE - 0.035, yRE, true);
    g.set(P('shingle'), SLATE);
    const dR = front - dir * 0.25;
    roofQuad(pt(c - eOff, dR, yRE), pt(c - eOff, back, yRE), pt(c, back, yRR), pt(c, dR, yRR), false);
    roofQuad(pt(c + eOff, dR, yRE), pt(c + eOff, back, yRE), pt(c, back, yRR), pt(c, dR, yRR), false);
  };

  /** Weathered copper (default COPPER_DS) downspout with tapered leader head and optional lower headY + upper elbow. */
  const downspout = (
    t: number, e: number, y0: number, y1: number,
    colC: V3 = COPPER_DS, headY?: number, elbow?: [number, number],
  ) => {
    const yh = headY ?? y1;
    g.set(P('concrete'), colC);
    lbox(t - 0.048, t + 0.048, e - 0.048, e + 0.048, y0, yh - 0.24);
    const yB = yh - 0.28, yT = yh - 0.06, rB = 0.065, rT = 0.135;
    const cB = [toV(t - rB, e - rB, yB), toV(t + rB, e - rB, yB), toV(t + rB, e + rB, yB), toV(t - rB, e + rB, yB)];
    const cT = [toV(t - rT, e - rT, yT), toV(t + rT, e - rT, yT), toV(t + rT, e + rT, yT), toV(t - rT, e + rT, yT)];
    const ns: V3[] = [toN(0, -1, -0.32), toN(1, 0, -0.32), toN(0, 1, -0.32), toN(-1, 0, -0.32)];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      g.quad(cB[i], cB[j], cT[j], cT[i], ns[i], [0, 0, 0.25, 0, 0.25, 0.22, 0, 0.22]);
    }
    lbox(t - 0.145, t + 0.145, e - 0.145, e + 0.145, yT, yh, true);
    if (headY !== undefined && y1 > headY + 0.05) {
      if (elbow && Math.hypot(elbow[0], elbow[1]) > 0.01) {
        const yKnee = Math.max(yh - 0.02, y1 - 0.24);
        if (yKnee > yh + 0.02) lbox(t - 0.042, t + 0.042, e - 0.042, e + 0.042, yh - 0.02, yKnee);
        g.beam(toV(t, e, yKnee), toV(t + elbow[0], e + elbow[1], y1), 0.082);
      } else {
        lbox(t - 0.042, t + 0.042, e - 0.042, e + 0.042, yh - 0.02, y1);
      }
    }
  };

  /**
   * 45-degree diagonal two-tier stepped BRICK_25 corner buttress at 90-deg corner (tc, ec),
   * projecting along (dt, de) to dLo (lower) and dHi (upper) with 2 sloped STONE_D weathering caps.
   * Embeds w/2 + 0.02 m back into the corner so both side faces meet the perpendicular walls with zero gap.
   */
  const diagButtress = (
    tc: number, ec: number, dt: number, de: number,
    y0: number, yMid: number, yTop: number, w: number, dLo: number, dHi: number,
    yPlinth?: number, collide = true,
  ) => {
    const l = Math.hypot(dt, de) || 1, ft = dt / l, fe = de / l;
    const st = -fe, se = ft, hw = w * 0.5, u0 = -hw - 0.02;
    const pt = (u: number, lat: number, y: number): V3 =>
      toV(tc + ft * u + st * lat, ec + fe * u + se * lat, y);
    const nF = toN(ft, fe), nS = toN(st, se), nSn = toN(-st, -se);
    const slopedCap = (uB: number, uF: number, yBase: number, capH: number) => {
      const lip = 0.055, yLip = yBase + lip, yHi = yBase + capH, chw = hw + 0.02, cw = chw * 2;
      const du = uF - uB, dy = Math.max(0.01, yHi - yLip), sl = Math.hypot(du, dy);
      const nTop = toN(ft * dy, fe * dy, du);
      g.set(P('concrete'), STONE_D);
      g.quad(pt(uB, -chw, yHi), pt(uF, -chw, yLip), pt(uF, chw, yLip), pt(uB, chw, yHi), nTop, [0, 0, sl, 0, sl, cw, 0, cw]);
      g.quad(pt(uF, -chw, yBase), pt(uF, chw, yBase), pt(uF, chw, yLip), pt(uF, -chw, yLip), nF, [0, 0, cw, 0, cw, lip, 0, lip]);
      g.quad(pt(uB, -chw, yBase), pt(uF, -chw, yBase), pt(uF, -chw, yLip), pt(uB, -chw, yHi), nSn, [0, 0, du, 0, du, lip, 0, capH]);
      g.quad(pt(uF, chw, yBase), pt(uB, chw, yBase), pt(uB, chw, yHi), pt(uF, chw, yLip), nS, [0, 0, du, 0, du, capH, 0, lip]);
      g.quad(pt(uB, -chw, yBase), pt(uF, -chw, yBase), pt(uF, chw, yBase), pt(uB, chw, yBase), [0, -1, 0], [0, 0, du, 0, du, cw, 0, cw]);
    };

    const capHLo = Math.min(0.28, Math.max(0.16, (dLo - dHi) * 0.95 + 0.05));
    const capHHi = Math.min(0.42, Math.max(0.22, (dHi + hw) * 0.72));
    const yLoTop = yMid - capHLo, yHiTop = yTop - capHHi;
    const loMid = (u0 + dLo) * 0.5, loLen = dLo - u0;
    if (yPlinth !== undefined && yPlinth > y0 && yPlinth < yLoTop) {
      g.set(P('concrete'), FOUND);
      rbox(tc + ft * loMid, ec + fe * loMid, loLen, w, y0, yPlinth, ft, fe);
      g.set(P('brickold'), BRICK_25);
      rbox(tc + ft * loMid, ec + fe * loMid, loLen, w, yPlinth, yLoTop, ft, fe);
    } else {
      g.set(P('brickold'), BRICK_25);
      rbox(tc + ft * loMid, ec + fe * loMid, loLen, w, y0, yLoTop, ft, fe);
    }
    slopedCap(dHi - 0.02, dLo + 0.025, yLoTop, capHLo);

    const hiMid = (u0 + dHi) * 0.5, hiLen = dHi - u0;
    g.set(P('brickold'), BRICK_25);
    rbox(tc + ft * hiMid, ec + fe * hiMid, hiLen, w, yLoTop, yHiTop, ft, fe);
    slopedCap(u0, dHi + 0.025, yHiTop, capHHi);

    if (collide) {
      rcbox(tc + ft * loMid, ec + fe * loMid, loLen, w, y0, yMid, ft, fe);
      rcbox(tc + ft * hiMid, ec + fe * hiMid, hiLen, w, yMid, yTop, ft, fe);
    }
  };

  /** Round weathered buff 6" ogee seismic wall-tie washer with dark bolt center, facing (nt, ne). */
  const roundWasher = (t: number, e: number, y: number, nt: number, ne: number, r = 0.08) => {
    const l = Math.hypot(nt, ne) || 1, ut = nt / l, ue = ne / l;
    // Euler XYZ: Rx(pi/2) * Rz(rz) * (0, 1, 0) = (-sin(rz), 0, cos(rz)) = (ue, 0, ut).
    const rz = -Math.atan2(ue, ut);
    k.cyl(r * 0.72, r, 0.028, { p: [e + ue * 0.014, y, t + ut * 0.014], r: [Math.PI / 2, 0, rz], c: '#756d5d', g: 0.88 }, 10);
    k.cyl(r * 0.24, r * 0.30, 0.016, { p: [e + ue * 0.030, y, t + ut * 0.030], r: [Math.PI / 2, 0, rz], c: '#26221e', m: 0.5, g: 0.6 }, 6);
  };

  // Lazily initialized shared backboard materials for addHoop().
  let bbMatClear: THREE.MeshStandardMaterial | null | undefined;
  let bbMatOpaque: THREE.MeshStandardMaterial | null | undefined;
  /** Builds a steel-pole basketball hoop facing (dirT, dirE) with gooseneck arm, clear or opaque white board, rim, and net. */
  const addHoop = (
    poleT: number, poleE: number, yBase: number, yRim: number,
    dirT: number, dirE: number, armLen = 0.55,
    opts: { clearBoard?: boolean; gooseneck?: boolean } = {},
  ) => {
    const dl = Math.hypot(dirT, dirE) || 1, dt = dirT / dl, de = dirE / dl;
    const clear = opts.clearBoard ?? true, goose = opts.gooseneck ?? true;
    const bw = 1.34, bh = 0.85, yBC = yRim + 0.275; // rim sits 0.15 m above board bottom
    const ry = Math.atan2(de, dt);
    const bT = poleT + dt * armLen, bE = poleE + de * armLen;
    const sideT = -de, sideE = dt;
    const yArm = yBC - 0.04;
    const bend = goose ? Math.min(0.34, armLen * 0.55) : 0.10;
    const yPoleTop = yArm - bend, poleH = yPoleTop - (yBase - 0.15);

    // Footing collar (r = 0.13), dark steel pole & gooseneck (or straight-angled) arm
    k.cyl(0.11, 0.13, 0.10, { p: [poleE, yBase + 0.04, poleT], c: '#7d7b76', g: 0.88 }, 10);
    k.cyl(0.052, 0.056, poleH, { p: [poleE, yBase - 0.15 + poleH / 2, poleT], c: '#202225', m: 0.55, g: 0.48 }, 10);
    const armCv: THREE.Curve<THREE.Vector3> = goose
      ? new THREE.CubicBezierCurve3(
          new THREE.Vector3(poleE, yPoleTop - 0.02, poleT),
          new THREE.Vector3(poleE, yArm, poleT),
          new THREE.Vector3(poleE + de * bend * 0.85, yArm, poleT + dt * bend * 0.85),
          new THREE.Vector3(bE - de * 0.03, yArm, bT - dt * 0.03),
        )
      : new THREE.LineCurve3(
          new THREE.Vector3(poleE, yPoleTop - 0.04, poleT),
          new THREE.Vector3(bE - de * 0.03, yArm, bT - dt * 0.03),
        );
    k.add(new THREE.TubeGeometry(armCv, goose ? 10 : 2, 0.044, 8, false), { c: '#202225', m: 0.55, g: 0.48 });

    // Backboard mounting plate, diagonal rear struts & slim dark perimeter frame
    k.box(0.24, 0.24, 0.03, { p: [bE - de * 0.025, yBC - 0.06, bT - dt * 0.025], r: [0, ry, 0], c: '#26292d', m: 0.5, g: 0.5 });
    const strutOff = Math.max(0.14, armLen - 0.42);
    g.set(P('concrete'), FRAME);
    for (const sg of [-1, 1]) {
      g.beam(
        toV(poleT + dt * strutOff, poleE + de * strutOff, yArm - 0.02),
        toV(bT - dt * 0.02 + sideT * sg * 0.42, bE - de * 0.02 + sideE * sg * 0.42, yBC + 0.12),
        0.024,
      );
    }
    const ft = 0.032, fc = { c: '#2a2d31', m: 0.45, g: 0.45 };
    k.box(bw, ft, 0.036, { p: [bE, yBC + bh / 2 - ft / 2, bT], r: [0, ry, 0], ...fc });
    k.box(bw, ft, 0.036, { p: [bE, yBC - bh / 2 + ft / 2, bT], r: [0, ry, 0], ...fc });
    for (const sg of [-1, 1]) {
      const sx = sg * (bw / 2 - ft / 2);
      k.box(ft, bh, 0.036, { p: [bE + sideE * sx, yBC, bT + sideT * sx], r: [0, ry, 0], ...fc });
    }
    if (clear) {
      if (bbMatClear === undefined) {
        const tx = backboardTex(true);
        bbMatClear = tx ? new THREE.MeshStandardMaterial({
          map: tx, transparent: true, depthWrite: false, side: THREE.DoubleSide,
          roughness: 0.14, metalness: 0.06,
        }) : null;
      }
      if (bbMatClear) {
        const bm = new THREE.Mesh(new THREE.PlaneGeometry(bw - 0.03, bh - 0.03), bbMatClear);
        bm.position.set(bE, yBC, bT);
        bm.rotation.y = ry;
        bm.matrixAutoUpdate = false;
        bm.updateMatrix();
        localGroup.add(bm);
      }
    } else {
      k.box(bw - 0.03, bh - 0.03, 0.022, { p: [bE, yBC, bT], r: [0, ry, 0], c: '#e2e0d9', g: 0.58 });
      if (bbMatOpaque === undefined) {
        const tx = backboardTex(false);
        bbMatOpaque = tx ? new THREE.MeshStandardMaterial({
          map: tx, roughness: 0.55, metalness: 0.04,
          polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
        }) : null;
      }
      if (bbMatOpaque) {
        const bm = new THREE.Mesh(new THREE.PlaneGeometry(bw - 0.04, bh - 0.04), bbMatOpaque);
        bm.position.set(bE + de * 0.013, yBC, bT + dt * 0.013);
        bm.rotation.y = ry;
        bm.receiveShadow = true;
        bm.matrixAutoUpdate = false;
        bm.updateMatrix();
        localGroup.add(bm);
      }
    }

    // Red-orange rim bracket, torus rim & crisscross white/gray net
    const rimCol = clear ? '#d9531e' : '#c44b32';
    const rimOff = 0.35, rT = bT + dt * rimOff, rE = bE + de * rimOff;
    k.box(0.11, 0.07, 0.14, { p: [bE + de * 0.07, yRim - 0.015, bT + dt * 0.07], r: [0, ry, 0], c: rimCol, m: 0.35, g: 0.44 });
    k.tor(0.225, 0.013, { p: [rE, yRim, rT], r: [Math.PI / 2, 0, 0], c: rimCol, m: 0.35, g: 0.42 });
    k.tor(0.125, 0.005, { p: [rE, yRim - 0.40, rT], r: [Math.PI / 2, 0, 0], c: '#d2d4cf', g: 0.85 });
    g.set(P('concrete'), [204, 205, 200]);
    const nn = 8;
    for (let i = 0; i < nn; i++) {
      const a0 = (i / nn) * Math.PI * 2;
      const pTop = toV(rT + Math.cos(a0) * 0.215, rE + Math.sin(a0) * 0.215, yRim - 0.01);
      for (const tw of [-1, 1]) {
        const a1 = a0 + tw * (Math.PI * 2) / nn * 1.1;
        g.beam(pTop, toV(rT + Math.cos(a1) * 0.125, rE + Math.sin(a1) * 0.125, yRim - 0.40), 0.008);
      }
    }
    cbox(poleT - 0.09, poleT + 0.09, poleE - 0.09, poleE + 0.09, yBase, yRim);
  };
  // =========================================================================
  // 1. 1925 MAIN HOUSE: WEST (FRONT, 17th Ave NE) FACADE (t = 2.80..23.55)
  // =========================================================================

  // NW front gable (t = 2.80..11.60, e = 0.00, W = 8.80 m, ctr T_NW_MID = 7.20), 3 bays
  {
    const W = T_NG - T_1925_N, shW = 0.55, ySh = Y_SH_GABLE, yPk = Y_PEAK_NW;
    const sMid = T_NW_MID - T_1925_N; // 4.40
    const w = new Wall(g, T_1925_N, 0, T_NG, 0);
    w.build(rectCCW(0, W, Y_SKIRT, Y_BASE), P('concrete'), FOUND, []);
    const out: Pt[] = [[0, Y_BASE], [W, Y_BASE], [W, ySh], [W - shW, ySh], [sMid, yPk], [shW, ySh], [0, ySh]];
    const cols = [4.72 - T_1925_N, sMid, 9.68 - T_1925_N]; // 1.92, 4.40, 6.88 (2.48 m spacing)
    const wins: Win[] = [];
    for (const s of cols) {
      wins.push({ s, w: 1.38, y0: 74.48, y1: 77.10, cols: 2, transom: 76.26, style: 'quoin', stoneMullion: true, fineGrid: [2, 4] });
      wins.push({ s, w: 1.38, y0: 78.20, y1: 80.00, cols: 2, style: 'quoin', stoneMullion: true, fineGrid: [2, 4] });
    }
    wins.push({ s: cols[0], w: 0.90, y0: 81.15, y1: 82.70, cols: 1, rows: 2, style: 'plain' });
    wins.push({ s: cols[1], w: 0.94, y0: 81.15, y1: 82.70, cols: 1, rows: 2, style: 'ornate' });
    wins.push({ s: cols[2], w: 0.90, y0: 81.15, y1: 82.70, cols: 1, rows: 2, style: 'plain' });
    w.build(out, P('brickold'), BRICK_25, wins);
    // Outer F3 dark hood-mold lintels with small cream cast-stone corner stops
    for (const s of [cols[0], cols[2]]) {
      g.set(P('concrete'), HOOD_D);
      w.bar(s, 82.70, 1.04, 0.095, 0.028, 0.07);
      g.set(P('concrete'), STONE);
      for (const sg of [-1, 1]) w.bar(s + sg * 0.54, 82.66, 0.09, 0.12, 0.032, 0.075);
    }
    // thick = 0.36 matches E_NW_IN = 0.36 (align_spec §4.1/§4.4) so Part 2 roof meets the back face cleanly.
    // Two horizontal stringcourse bands: lower just above the F3 ornate crest (0.12 -> 83.80),
    // upper directly capping the top of the attic slit vent (0.74 -> 85.97).
    const bfHi = 0.74;
    gableCoping(w, 0, W, shW, ySh, yPk, 0.36, false, 81.75, {
      bands: [0.12, bfHi],
      yEdge0: Y_EAVE_N,
      yEdge1: Y_EAVE_C,
    });
    // Attic slit vent placed directly beneath the upper stringcourse band (gableCoping only puts vents above max band).
    const yBandHi = ySh + (yPk - ySh) * bfHi; // 85.97
    const vh = 0.90, vy = yBandHi - vh;       // 85.07..85.97
    g.set(P('concrete'), STONE);
    w.bar(sMid, vy, 0.40, vh, 0.03, 0.08);
    const sy0 = vy + 0.08, sy1 = vy + vh - 0.08, sym = (sy0 + sy1) / 2;
    g.set(P('concrete'), FRAME);
    w.bar(sMid, sy0, 0.18, sy1 - sy0, 0.055, 0.05);
    g.set(P('concrete'), STONE_D);
    w.bar(sMid, sym - 0.015, 0.19, 0.03, 0.072, 0.04);
    for (const [ya, yb] of [[sy0 + 0.03, sym - 0.02], [sym + 0.02, sy1 - 0.03]] as const) {
      g.beam(w.p(sMid - 0.075, ya, 0.072), w.p(sMid + 0.075, yb, 0.072), 0.024);
      g.beam(w.p(sMid + 0.075, ya, 0.072), w.p(sMid - 0.075, yb, 0.072), 0.024);
    }
    w.bar(sMid, sym - 0.03, 0.06, 0.06, 0.076, 0.04);
  }

  // SW front gable (full t = 16.94..23.55, exposed 17.70..23.55, e = E_SG = 0.85, ctr T_SW_MID = 20.245)
  {
    const W = T_1925_S - T_SG_SH; // 6.61 m (0.76 m north kneeler shoulder + 5.85 m exposed)
    const sOff = T_SG - T_SG_SH;  // 0.76 m
    const sMid = T_SW_MID - T_SG_SH; // 3.305 m (full gable peak)
    const shW = 0.55, ySh = Y_SH_GABLE, yPk = Y_PEAK_SW;
    const w = new Wall(g, T_SG_SH, E_SG, T_1925_S, E_SG);
    const sA = 19.22 - T_SG_SH, sB = 21.27 - T_SG_SH; // 2.28, 4.33 (centered on T_SW_MID)

    // Exposed gray concrete foundation with 2 low paired dark-framed basement windows
    w.build(rectCCW(sOff - 0.05, W, Y_SKIRT, Y_BASE), P('concrete'), FOUND, [
      { s: sA, w: 1.32, y0: 73.08, y1: 73.82, cols: 2, rows: 1, style: 'basement' },
      { s: sB, w: 1.32, y0: 73.08, y1: 73.82, cols: 2, rows: 1, style: 'basement' },
    ]);
    // Subtle muted-gold Σ Α (north pair) and Ε (south pair, north pane) reading behind the dark glass
    const bsmtLetterTex = (glyphs: [string, number][], tw: number) => makeTex(tw, 128, (x, cw, ch) => {
      x.clearRect(0, 0, cw, ch);
      x.font = 'bold 114px Georgia, "Times New Roman", serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = 'rgba(156, 124, 54, 0.68)';
      for (const [chStr, fx] of glyphs) x.fillText(chStr, cw * fx, ch * 0.53);
    });
    // Placed 8 mm proud of opaque GLASS (e = E_SG + 0.13) and behind the recessed sash/mullion (e = E_SG + 0.095).
    decal(bsmtLetterTex([['\u03A3', 0.23], ['\u0391', 0.77]], 256), 1.22, 0.64, E_SG + 0.122, 73.44, 19.22, -Math.PI / 2, { alpha: true, rough: 0.45, metal: 0.15 });
    decal(bsmtLetterTex([['\u0395', 0.50]], 128), 0.56, 0.64, E_SG + 0.122, 73.44, 21.27 - 0.32, -Math.PI / 2, { alpha: true, rough: 0.45, metal: 0.15 });

    // Brick outline includes the 0.76 m north kneeler shoulder rising out of the central-west roof (Y_CW_085 = 82.7884)
    const out: Pt[] = [
      [sOff - 0.05, Y_BASE], [W, Y_BASE], [W, ySh], [W - shW, ySh], [sMid, yPk],
      [shW, ySh], [0, ySh], [0, 82.50], [sOff - 0.05, 82.50],
    ];
    const wins: Win[] = [
      { s: sA, w: 1.36, y0: 74.48, y1: 77.10, cols: 2, transom: 76.26, style: 'quoin', stoneMullion: true, fineGrid: [2, 4], lit: true },
      { s: sB, w: 1.36, y0: 74.48, y1: 77.10, cols: 2, transom: 76.26, style: 'quoin', stoneMullion: true, fineGrid: [2, 4] },
      { s: sA, w: 1.36, y0: 78.20, y1: 80.00, cols: 2, style: 'quoin', stoneMullion: true, fineGrid: [2, 4] },
      { s: sB, w: 1.36, y0: 78.20, y1: 80.00, cols: 2, style: 'quoin', stoneMullion: true, fineGrid: [2, 4] },
      // Twin F3 single double-hung windows centered on T_SW_MID (0.51 m brick pier)
      { s: 19.54 - T_SG_SH, w: 0.90, y0: 81.15, y1: 82.70, cols: 1, rows: 2, style: 'plain' },
      { s: 20.95 - T_SG_SH, w: 0.90, y0: 81.15, y1: 82.70, cols: 1, rows: 2, style: 'plain' },
    ];
    w.build(out, P('brickold'), BRICK_25, wins);
    // Continuous dark HOOD_D drip-mold (w = 2.60) with small STONE corner stops
    g.set(P('concrete'), HOOD_D);
    w.bar(sMid, 82.72, 2.60, 0.105, 0.04, 0.11);
    for (const sg of [-1, 1]) {
      g.set(P('concrete'), HOOD_D);
      w.bar(sMid + sg * 1.26, 82.61, 0.08, 0.12, 0.038, 0.10);
      g.set(P('concrete'), STONE);
      w.bar(sMid + sg * 1.28, 82.52, 0.11, 0.11, 0.042, 0.11);
    }
    // thick = 0.30 matches E_SW_G_IN = 1.15 (0.85 + 0.30); single higher band touching bottom of slit vent
    gableCoping(w, 0, W, shW, ySh, yPk, 0.30, true, 81.75, {
      bands: [0.58],
      ventTouchBand: true,
      yEdge0: 82.50,
      yEdge1: Y_EAVE_C,
    });
  }

  // Central west section (t = 11.60..17.70, e = 0.00), Door 100 portal, 1-step stoop, return wall & 2 dormers
  {
    const W = T_SG - T_NG; // 6.10 m
    const w = new Wall(g, T_NG, 0, T_SG, 0);
    const sd = T_DOOR - T_NG; // 4.40 (t = 16.00)
    const ySpring = 76.02, aRise = 0.72, aHW = 0.76; // crown 76.74
    const outerArch = archCW(sd, aHW, Y_F1, ySpring, aRise, 12);
    w.build(rectCCW(0, W, Y_SKIRT, Y_BASE), P('concrete'), FOUND, []);

    // Paired F2 window centered above Door 100 (matches NW/SW gable F2 proportions in A3.0 & Dec 2024 p.2)
    const win2: Win = { s: sd, w: 1.36, y0: 78.20, y1: 80.00, cols: 2, style: 'quoin', stoneMullion: true, fineGrid: [2, 4] };
    const w2Hole = rectCW(win2.s - win2.w / 2, win2.s + win2.w / 2, win2.y0, win2.y1);

    // Notch central wall down to Y_EAVE_C - 0.90 = 80.95 under W-N (12.33..14.17) and W-S (15.08..16.92) dormers
    const d1 = T_BAY - T_NG, d2 = sd, dw = 1.84, dhw = dw / 2;
    const out: Pt[] = [
      [0, Y_BASE], [W, Y_BASE], [W, Y_EAVE_C],
      [d2 + dhw, Y_EAVE_C], [d2 + dhw, Y_EAVE_C - 0.90], [d2 - dhw, Y_EAVE_C - 0.90], [d2 - dhw, Y_EAVE_C],
      [d1 + dhw, Y_EAVE_C], [d1 + dhw, Y_EAVE_C - 0.90], [d1 - dhw, Y_EAVE_C - 0.90], [d1 - dhw, Y_EAVE_C],
      [0, Y_EAVE_C],
    ];
    g.set(P('brickold'), BRICK_25);
    w.face(out, [outerArch, w2Hole], 0);
    w.build(rectCCW(win2.s - 0.70, win2.s + 0.70, win2.y0 - 0.02, win2.y1 + 0.02), P('concrete'), STONE, [win2], 0.002, 0.20);

    // Door 100 1-step brick stoop (t = 15.00..17.11, e = -0.75..+0.48, y = 73.80..Y_F1 = 74.28).
    // Extends 0.05 m past the door leaf (e = +0.43) to seal the recess floor in both visual mesh and collider.
    g.set(P('brickold'), BRICK_25D);
    lbox(15.00, 17.11, -0.75, 0.48, 73.80, Y_F1);
    cbox(15.00, 17.11, -0.75, 0.48, 73.80, Y_F1);

    // Door 100 arched Tudor portal (T_DOOR = 16.00, pHW = 0.98 -> 15.02..16.98, clear of downspout at 14.862..14.958)
    const pHW = 0.98, jHW = 0.93, pTop = 77.06, yPBot = Y_F1 - 0.02;
    const surArch = archCW(sd, aHW, yPBot, ySpring, aRise, 12);
    g.set(P('concrete'), STONE);
    w.face([[sd - jHW, yPBot], ...surArch, [sd + jHW, yPBot], [sd + jHW, pTop], [sd - jHW, pTop]], [], 0.10);
    w.band([[sd - jHW, yPBot], [sd - jHW, pTop], [sd + jHW, pTop], [sd + jHW, yPBot]], -0.02, 0.10, -1);
    for (const sg of [-1, 1]) {
      // Toothed jamb quoins & molded plinth blocks staying strictly within sd ± pHW (15.02..16.98)
      g.set(P('concrete'), STONE);
      w.bar(sd + sg * (jHW + 0.025), Y_F1, 0.05, 0.28, 0.045, 0.11);
      for (const qy of [Y_F1 + 0.56, Y_F1 + 1.18]) {
        w.bar(sd + sg * (jHW + 0.025), qy, 0.05, 0.28, 0.04, 0.10);
      }
      // Subtle molded inner jamb plinth stop at stoop level
      g.set(P('concrete'), STONE_D);
      w.bar(sd + sg * 0.845, Y_F1 + 0.26, 0.20, 0.045, 0.055, 0.12);
      // Carved Gothic spandrel recess & rosette boss
      const sp: Pt[] = sg < 0
        ? [[sd - 0.86, 76.34], [sd - 0.38, 76.94], [sd - 0.86, 76.94]]
        : [[sd + 0.86, 76.34], [sd + 0.86, 76.94], [sd + 0.38, 76.94]];
      g.set(P('concrete'), STONE_D);
      w.face(sp, [], 0.112);
      g.set(P('concrete'), STONE);
      w.bar(sd + sg * 0.72, 76.68, 0.12, 0.12, 0.12, 0.028);
    }
    // Molded hood mold (left/right wings flanking the cartouche) dropping all the way to the 76.02 springline,
    // finished with symmetric projecting stone label stops (north outer edge 14.975 > downspout 14.958).
    for (const sg of [-1, 1]) {
      const sIn = 0.38, sOut = pHW, ww = sOut - sIn;
      g.set(P('concrete'), STONE_D);
      w.bar(sd + sg * (sIn + ww / 2), pTop, ww, 0.10, 0.068, 0.155);
      w.bar(sd + sg * (pHW - 0.035), ySpring, 0.07, pTop - ySpring, 0.065, 0.15);
      // Projecting label stop at arch springline
      g.set(P('concrete'), STONE);
      w.bar(sd + sg * (pHW - 0.015), ySpring - 0.06, 0.12, 0.13, 0.085, 0.185);
      g.set(P('concrete'), STONE_D);
      w.bar(sd + sg * (pHW - 0.015), ySpring + 0.07, 0.12, 0.035, 0.088, 0.19);
    }
    // Two receding molded cast-stone arch orders + deep dark-brown recessed return jamb/soffit to door leaf
    for (let r = 0; r < 2; r++) {
      const ar = archCW(sd, aHW - r * 0.07, Y_F1, ySpring + r * 0.01, aRise - r * 0.06, 12);
      const oF = 0.10 - r * 0.115, oB = oF - 0.115;
      g.set(P('concrete'), r === 0 ? STONE : STONE_D);
      w.band(ar, oB, oF, 1);
      w.archTrim(archCW(sd, aHW - (r + 1) * 0.07, Y_F1, ySpring + (r + 1) * 0.01, aRise - (r + 1) * 0.06, 12), 0.075, oB - 0.008, oB + 0.008);
    }
    {
      const innerArch = archCW(sd, 0.62, Y_F1, ySpring + 0.02, 0.60, 12); // crown 76.64
      g.set(P('planks'), [46, 30, 19]);
      w.band(innerArch, -0.44, -0.13, 1);
    }

    // Rounded carved SAE heraldic cartouche: shaped 3D STONE backing strictly inside stoneCrestTex()'s
    // rounded silhouette (no boxy rectangular corners sticking out past the alpha cutout).
    {
      const cw = 0.96, ch = 0.96, cy = 77.30;
      const norm: Pt[] = [
        [0, -0.43], [0.09, -0.37], [0.27, -0.35], [0.37, -0.27], [0.40, -0.09],
        [0.41, 0.08], [0.39, 0.27], [0.30, 0.40], [0.14, 0.42], [-0.14, 0.42],
        [-0.30, 0.40], [-0.39, 0.27], [-0.41, 0.08], [-0.40, -0.09], [-0.37, -0.27],
        [-0.27, -0.35], [-0.09, -0.37],
      ];
      const poly: Pt[] = norm.map(([nx, ny]) => [sd + nx * cw, cy + ny * ch]);
      g.set(P('concrete'), STONE);
      w.face(poly, [], 0.155);
      g.set(P('concrete'), STONE_D);
      w.band(poly, -0.01, 0.155, -1, true);
      decal(stoneCrestTex(), cw, ch, -0.161, cy, T_DOOR, -Math.PI / 2, { alpha: true, bump: 0.08, rough: 0.88 });
    }

    // Aug 2025 honey-oak arched door leaf (w = 1.24, y = 74.28..76.74, e = +0.43): centered peep window & 2 strap hinges
    g.set(P('planks'), WOOD_DOOR);
    w.face(rectCCW(sd - 0.64, sd + 0.64, Y_F1, 76.74), [], -0.43);
    decal(frontDoorTex(), 1.24, 2.46, 0.422, Y_F1 + 1.23, T_DOOR, -Math.PI / 2, { bump: 0.025, rough: 0.68 });
    // 3D dark-iron pull aligned with frontDoorTex() left/north stile (x = 38/256, y = 212..334/448) + south hinge knuckles
    const tPull = T_DOOR - 0.436;
    k.rbox(0.028, 0.66, 0.028, 0.008, { p: [0.382, 75.24, tPull], c: '#1f1d1b', m: 0.72, g: 0.42 });
    for (const py of [74.95, 75.53]) {
      k.box(0.046, 0.028, 0.028, { p: [0.404, py, tPull], c: '#1f1d1b', m: 0.72, g: 0.42 });
    }
    for (const hy of [74.53, 75.98]) {
      k.cyl(0.014, 0.014, 0.11, { p: [0.415, hy, T_DOOR + 0.595], c: '#1d1b19', m: 0.72, g: 0.45 }, 8);
    }
    // Small warm recessed soffit light inside the arch crown (matches Dec 2024 p.2)
    k.cyl(0.068, 0.068, 0.02, { p: [0.27, 76.625, T_DOOR], c: '#241a13', m: 0.4, g: 0.55 }, 10);
    k.cyl(0.048, 0.048, 0.014, { p: [0.27, 76.615, T_DOOR], c: '#f2d294', g: 0.25, e: -0.35 }, 10);

    // Single dark lantern sconce on south side of portal (between label stop 17.025 and buttress 17.375; muted in daylight)
    const tSc = 17.18;
    k.box(0.025, 0.14, 0.085, { p: [-0.012, 76.28, tSc], c: '#201d1a', m: 0.7, g: 0.45 });
    k.box(0.14, 0.028, 0.028, { p: [-0.08, 76.33, tSc], c: '#201d1a', m: 0.7, g: 0.45 });
    k.cyl(0.068, 0.050, 0.19, { p: [-0.155, 76.21, tSc], c: '#8f7d5b', g: 0.25, e: 1.5 }, 6);
    k.cyl(0.01, 0.095, 0.08, { p: [-0.155, 76.345, tSc], c: '#201d1a', m: 0.7, g: 0.45 }, 6);
    k.cyl(0.052, 0.016, 0.045, { p: [-0.155, 76.095, tSc], c: '#201d1a', m: 0.7, g: 0.45 }, 6);

    // 45-deg SW stepped brick corner buttress at (17.70, 0.00): w = 0.46, dLo = 0.62, dHi = 0.38.
    // NW face meets e = 0 at t = 17.70 - 0.46/sqrt(2) = 17.375 (cleanly beside Part 4's south terrace curb at 17.359).
    diagButtress(T_SG, 0.00, 1, -1, Y_SKIRT, 75.45, 77.80, 0.46, 0.62, 0.38, Y_BASE, true);

    // South-facing brick return wall (t = 17.70, e = 0.00..0.85) rising to CW_b sloped rake (81.85 -> 82.7884)
    const pW = (Y_RIDGE_C - Y_EAVE_C) / 5.00; // 1.104
    const yCW085 = Y_EAVE_C + pW * E_SG;      // 82.7884
    const ret = new Wall(g, T_SG, 0, T_SG, E_SG);
    ret.build(rectCCW(0, E_SG + 0.05, Y_SKIRT, Y_BASE), P('concrete'), FOUND, []);
    ret.build([[0, Y_BASE], [E_SG + 0.05, Y_BASE], [E_SG + 0.05, yCW085], [E_SG, yCW085], [0, Y_EAVE_C]], P('brickold'), BRICK_25, []);

    // Central west eave soffit, fascia, end-cap wedges & COPPER_DS gutter (tucked strictly under Part 2's
    // sloped slate overhang e = 0.00 -> -0.28, y = 81.85 -> 81.5409; split around W-N and W-S dormers).
    const eOv = -0.28, yOvW = Y_EAVE_C - pW * 0.28; // 81.54088
    const ySofTop = yOvW - 0.002, ySofBot = yOvW - 0.12;
    for (const [a, b] of [[T_NG, T_BAY - dhw], [T_BAY + dhw, T_DOOR - dhw], [T_DOOR + dhw, T_SG]] as const) {
      g.set(P('concrete'), FRAME);
      lbox(a, b, eOv, 0.02, ySofBot, ySofTop, true);
      // Close both triangular ends of the 0.28 m overhang wedge so no sky leaks between soffit and sloped roof
      for (const [te, sg] of [[a, -1], [b, 1]] as const) {
        g.tri(toV(te, 0, ySofTop), toV(te, eOv, ySofTop), toV(te, 0, Y_EAVE_C),
          toN(sg, 0, 0), [0, 0, 0.28, 0, 0, Y_EAVE_C - ySofTop]);
      }
      g.set(P('concrete'), COPPER_DS);
      lbox(a, b, eOv - 0.08, eOv, ySofBot + 0.01, yOvW + 0.015, true);
    }
    // Short horizontal cornice return & slim sloped rake trim along t = 17.70 (stays below CW_b roof plane)
    g.set(P('concrete'), FRAME);
    lbox(T_SG, T_SG + 0.14, eOv, 0.26, ySofBot, ySofTop, true);
    g.beam(toV(T_SG + 0.025, 0.00, Y_EAVE_C - 0.045), toV(T_SG + 0.025, E_SG, yCW085 - 0.045), 0.08);
    // Return-wall COPPER_DS downspout (SE face of buttress meets t = 17.70 at e = 0.325; e = 0.46 is clear)
    downspout(T_SG + 0.06, 0.46, tat(T_SG + 0.08, 0.46) - 0.15, ySofBot + 0.02, COPPER_DS, 81.16, [0.01, -0.24]);

    // Two exact 45.0-deg west wall dormers (W-N over canted bay, W-S over Door 100)
    wallDormer(T_BAY, 0, 2.20, -1, Y_EAVE_C, dw, 'e', 0.92);
    wallDormer(T_DOOR, 0, 2.20, -1, Y_EAVE_C, dw, 'e', 0.92);

    // Flanking COPPER_DS downspouts with leader heads at bay-parapet level (headY = 80.25) and upper elbows to gutter.
    // South pipe at (14.91, -0.06) spans 14.862..14.958, clear of bay (14.85), stoop (15.00), and portal (14.975).
    downspout(11.54, -0.06, Y_W_TERR, ySofBot + 0.02, COPPER_DS, 80.25, [0.16, -0.25]);
    downspout(14.91, -0.06, Y_W_TERR, ySofBot + 0.02, COPPER_DS, 80.25, [-0.08, -0.25]);
  }

  // Two-story projecting canted bay (t = 11.65..14.85, flat front 12.30..14.20 at e = -0.75 per align_spec §3.1-3.2)
  {
    const eFront = -0.75;
    const pts: Pt[] = [[T_BAY0, 0], [12.30, eFront], [14.20, eFront], [T_BAY1, 0]];
    const yTop = 81.00; // stays below W-N dormer sill (81.035)
    const plaque = bayPlaqueTex();
    for (let i = 0; i < 3; i++) {
      const [t0, e0] = pts[i], [t1, e1] = pts[i + 1];
      const fw = new Wall(g, t0, e0, t1, e1);
      const mid = i === 1, ww = mid ? 1.40 : 0.58, cols = mid ? 2 : 1;
      // FOUND stops at Y_BASE = 74.02 (hidden below raised west terrace Y_W_TERR = 74.10)
      fw.build(rectCCW(0, fw.L, Y_SKIRT, Y_BASE), P('concrete'), FOUND, []);
      fw.build(rectCCW(0, fw.L, Y_BASE, yTop), P('brickold'), BRICK_25, [
        {
          s: fw.L / 2, w: ww, y0: 74.48, y1: 77.10, cols, transom: 76.26,
          style: 'plain', sill: 'none', stoneMullion: mid,
          stoneTransom: true, transomCol: STONE, transomH: 0.11,
          fineGrid: [2, 4], lit: true,
        },
        {
          s: fw.L / 2, w: ww, y0: 78.20, y1: 80.00, cols,
          style: 'plain', sill: 'none', stoneMullion: mid, fineGrid: [2, 4],
        },
      ], 0, 0.16);

      // Molded horizontal cast-stone stringcourses & parapet coping; trim wall-meeting ends back slightly
      // so projecting moldings stay clear of the flanking downspouts at t = 11.54 and t = 14.91.
      const yEps = mid ? 0.002 : 0; // avoids coplanar top/bottom z-fighting at the 2 canted corners
      for (const [by, bh, bo, bd, c] of [
        [74.36, 0.12, 0.025, 0.10, STONE_D],
        [77.10, 0.13, 0.028, 0.11, STONE],
        [77.23, 0.05, 0.035, 0.12, STONE_D],
        [78.08, 0.12, 0.028, 0.11, STONE_D],
        [80.00, 0.14, 0.030, 0.11, STONE],
        [yTop - 0.18, 0.10, 0.00, 0.14, STONE],
        [yTop - 0.08, 0.08, 0.00, 0.18, STONE_D],
      ] as const) {
        const oMax = bo + bd * 0.5;
        const wallTrim = mid ? 0 : oMax * 0.95; // keeps outer corner clear of flanking downspouts
        const s0 = i === 0 ? wallTrim : -0.025;
        const s1 = i === 2 ? fw.L - wallTrim : fw.L + 0.025;
        g.set(P('concrete'), c);
        fw.bar((s0 + s1) / 2, by + yEps, s1 - s0, bh, bo, bd);
        // Flush inner stub seals the trimmed parapet cornice/coping back to e = 0 without protruding past o = 0
        if (!mid && by >= yTop - 0.181 && wallTrim > 0.005) {
          const inD = bd * 0.5 - bo;
          fw.bar(i === 0 ? wallTrim / 2 : fw.L - wallTrim / 2, by, wallTrim, bh, -inD * 0.5 + 0.001, inD + 0.002);
        }
      }

      // Quoined cast-stone corner piers STOP at the F1 sill (74.48): plain BRICK_25 below down to Y_W_TERR (74.10)
      g.set(P('concrete'), STONE);
      for (const sg of [0, 1] as const) {
        const atWall = (i === 0 && sg === 0) || (i === 2 && sg === 1);
        const pw = atWall ? 0.15 : 0.185;
        const inset = atWall ? 0.045 : 0;
        const es = sg === 0 ? inset + pw / 2 : fw.L - inset - pw / 2;
        const po = atWall ? 0.015 : 0.022, pd = atWall ? 0.05 : 0.068;
        fw.bar(es, 74.48, pw, yTop - 0.18 - 74.48, po, pd);
        const dir = sg === 0 ? 1 : -1;
        for (const qy of [77.38, 77.78, 80.24, 80.56]) {
          fw.bar(es + dir * (pw / 2 + 0.036), qy, 0.072, 0.19, po - 0.002, pd - 0.008);
        }
      }

      if (mid) {
        // Two centered carved square cast-stone relief plaques (spandrel & parapet)
        g.set(P('concrete'), STONE);
        fw.bar(fw.L / 2, 77.38, 0.56, 0.56, 0.024, 0.058);
        fw.bar(fw.L / 2, 80.22, 0.52, 0.50, 0.024, 0.058);
        decal(plaque, 0.50, 0.50, eFront - 0.058, 77.66, T_BAY, -Math.PI / 2, { bump: 0.05, rough: 0.88 });
        decal(plaque, 0.46, 0.44, eFront - 0.058, 80.47, T_BAY, -Math.PI / 2, { bump: 0.05, rough: 0.88 });
        // 2 round ogee washers flanking the front parapet plaque
        for (const sg of [-1, 1]) roundWasher(T_BAY + sg * 0.48, eFront, 80.47, 0, -1, 0.075);
      } else {
        // 1 round ogee washer centered on each angled parapet facet (4 total on bay parapet)
        roundWasher((t0 + t1) / 2, (e0 + e1) / 2, 80.47, fw.nt, fw.ne, 0.075);
      }
      cwall(t0, e0, t1, e1, Y_SKIRT, yTop);
    }
    // Flat roof cap of the canted bay (winding-correct collider via flatPoly)
    g.set(P('gravelroof'), ROOF_FLAT);
    flatPoly([...pts, [T_BAY1, 0.08], [T_BAY0, 0.08]], yTop - 0.12, 1, true);
  }

  // =========================================================================
  // 2a. 1925 MAIN HOUSE: SOUTH (NE 45th St) FACADE, CHIMNEY, PAVILION & DJ DECK
  // =========================================================================
  {
    const W = E_SE - E_SG; // 13.77 m (e = 0.85..14.62)
    const wS = new Wall(g, T_1925_S, E_SG, T_1925_S, E_SE);
    const sPav0 = E_PAV0 - E_SG; // 3.23 (e = 4.08)
    // Flanking bays shifted inward toward the pavilion (±4.78 m from 7.74)
    const dEs = [2.96, 7.74, 12.52] as const;
    const dw = 1.92, dhw = dw / 2;
    const sW = dEs[0] - E_SG, sC = dEs[1] - E_SG, sE = dEs[2] - E_SG;

    // Asymmetric gray concrete plinth: west flank all the way up to Y_BASE = 74.02 (with shorter paired
    // Dining Room basement window); behind pavilion & east flank down at Y_S_PLINTH_E = 71.75.
    wS.build([
      [0, Y_SKIRT], [W, Y_SKIRT], [W, Y_S_PLINTH_E], [sPav0, Y_S_PLINTH_E], [sPav0, Y_BASE], [0, Y_BASE],
    ], P('concrete'), FOUND, [
      { s: sW, w: 1.32, y0: 72.62, y1: 73.74, cols: 2, rows: 1, style: 'basement' },
    ]);

    // Main south brick wall (top Y_EAVE_C = 81.85, notched to 80.95 under S-W, S-C, S-E dormers)
    const outS: Pt[] = [
      [0, Y_BASE], [sPav0, Y_BASE], [sPav0, Y_S_PLINTH_E], [W, Y_S_PLINTH_E], [W, Y_EAVE_C],
      [sE + dhw, Y_EAVE_C], [sE + dhw, Y_EAVE_C - 0.90], [sE - dhw, Y_EAVE_C - 0.90], [sE - dhw, Y_EAVE_C],
      [sC + dhw, Y_EAVE_C], [sC + dhw, Y_EAVE_C - 0.90], [sC - dhw, Y_EAVE_C - 0.90], [sC - dhw, Y_EAVE_C],
      [sW + dhw, Y_EAVE_C], [sW + dhw, Y_EAVE_C - 0.90], [sW - dhw, Y_EAVE_C - 0.90], [sW - dhw, Y_EAVE_C],
      [0, Y_EAVE_C],
    ];
    wS.build(outS, P('brickold'), BRICK_25, [
      // Taller paired Dining Room basement window in east-flank BRICK_25
      { s: sE, w: 1.32, y0: 72.00, y1: 73.50, cols: 2, rows: 1, style: 'basement', sill: 'brick' },
      // F1 flanking bays (paired casement with upper transom)
      { s: sW, w: 1.48, y0: 74.55, y1: 76.95, cols: 2, transom: 76.20, style: 'quoin', stoneMullion: true, fineGrid: [2, 3] },
      { s: sE, w: 1.48, y0: 74.55, y1: 76.95, cols: 2, transom: 76.20, style: 'quoin', stoneMullion: true, fineGrid: [2, 3] },
      // F2: all 3 bays are 1.48 m paired windows at the same sill height (no center deck door)
      { s: sW, w: 1.48, y0: 78.20, y1: 79.95, cols: 2, style: 'quoin', stoneMullion: true, fineGrid: [2, 3] },
      { s: sC, w: 1.48, y0: 78.20, y1: 79.95, cols: 2, style: 'quoin', stoneMullion: true, fineGrid: [2, 3] },
      { s: sE, w: 1.48, y0: 78.20, y1: 79.95, cols: 2, style: 'quoin', stoneMullion: true, fineGrid: [2, 3] },
    ]);

    // Three exact 45.0-deg south wall dormers (S-W, S-C, S-E)
    for (const de of dEs) wallDormer(de, T_1925_S, 21.35, 1, Y_EAVE_C, dw, 't', 0.92);

    // South eave soffit, fascia, end-cap wedges & COPPER_DS gutter (tucked strictly under Part 2's sloped
    // slate overhang t = 23.55 -> 23.83, y = 81.85 -> 81.5359; split around 3 dormers & chimney 5.20..6.30).
    const pS = (Y_RIDGE_SE - Y_EAVE_C) / (T_1925_S - T_SE_MID); // 1.12172
    const tOv = T_1925_S + 0.28, yOvS = Y_EAVE_C - pS * 0.28;   // 23.83, 81.5359
    const ySofTopS = yOvS - 0.002, ySofBotS = yOvS - 0.12;
    const eaveSpans: [number, number, boolean, boolean][] = [
      [E_SG + 0.30, dEs[0] - dhw, true, true],   // 1.15..2.00
      [dEs[0] + dhw, 5.20, true, false],         // 3.92..5.20 (meets chimney W face)
      [6.30, dEs[1] - dhw, false, true],         // 6.30..6.78 (meets chimney E face)
      [dEs[1] + dhw, dEs[2] - dhw, true, true],  // 8.70..11.56
      [dEs[2] + dhw, E_SE - 0.34, true, true],   // 13.48..14.28
    ];
    for (const [a, b, capA, capB] of eaveSpans) {
      g.set(P('concrete'), FRAME);
      lbox(T_1925_S - 0.02, tOv, a, b, ySofBotS, ySofTopS, true);
      if (capA) {
        g.tri(toV(T_1925_S, a, ySofTopS), toV(tOv, a, ySofTopS), toV(T_1925_S, a, Y_EAVE_C),
          toN(0, -1, 0), [0, 0, 0.28, 0, 0, Y_EAVE_C - ySofTopS]);
      }
      if (capB) {
        g.tri(toV(T_1925_S, b, ySofTopS), toV(tOv, b, ySofTopS), toV(T_1925_S, b, Y_EAVE_C),
          toN(0, 1, 0), [0, 0, 0.28, 0, 0, Y_EAVE_C - ySofTopS]);
      }
      g.set(P('concrete'), COPPER_DS);
      lbox(tOv, tOv + 0.08, a, b, ySofBotS + 0.01, yOvS + 0.015, true);
    }

    // Small gray satellite dish between S-W dormer (3.92) and slim chimney downspout (4.90)
    const dishE = 4.42, dishY = 80.72;
    k.box(0.08, 0.12, 0.04, { p: [dishE, dishY - 0.12, T_1925_S + 0.02], c: '#484b50', m: 0.5, g: 0.55 });
    k.cyl(0.02, 0.02, 0.24, { p: [dishE, dishY - 0.07, T_1925_S + 0.12], r: [Math.PI / 2 - 0.35, 0, 0], c: '#484b50', m: 0.55, g: 0.5 }, 8);
    k.lathe([[0, -0.012], [0.16, 0.012], [0.29, 0.074], [0.29, 0.09], [0.16, 0.025], [0, 0]],
      { p: [dishE, dishY, T_1925_S + 0.20], r: [1.05, 0.28, 0], c: '#9fa3a6', m: 0.2, g: 0.52 }, 16);
    k.box(0.022, 0.022, 0.28, { p: [dishE + 0.04, dishY - 0.08, T_1925_S + 0.34], r: [-0.38, 0.25, 0], c: '#4b4e53', m: 0.5, g: 0.5 });
    k.box(0.06, 0.05, 0.07, { p: [dishE + 0.08, dishY - 0.01, T_1925_S + 0.46], c: '#35373b', g: 0.55 });

    // 4 COPPER_DS downspouts (A3.1 & sv_01): SW & SE inset ~0.58-0.62 m from outer corners,
    // east-of-pavilion (11.51, clear of coping 11.45 & F1/F2 quoins 11.59), and slim pipe west of chimney to deck.
    const tDS = T_1925_S + 0.07, yGutIn = ySofBotS + 0.02;
    downspout(tDS, 1.43, tat(tDS + 0.03, 1.43) - 0.20, yGutIn, COPPER_DS, 81.18, [0.24, 0]);
    downspout(tDS, 11.51, tat(tDS + 0.03, 11.51) - 0.20, yGutIn, COPPER_DS, 81.15, [0.24, -0.24]);
    downspout(tDS, 14.00, tat(tDS + 0.03, 14.00) - 0.20, yGutIn, COPPER_DS, 81.18, [0.24, 0]);
    // Slim downspout west of chimney (e = 4.90, clear of shoulder lip 4.975) draining to pavilion F2 deck
    g.set(P('concrete'), COPPER_DS);
    lbox(tDS - 0.036, tDS + 0.036, 4.90 - 0.036, 4.90 + 0.036, Y_UPPER_DECK, yGutIn - 0.22);
    g.beam(toV(tDS, 4.90, yGutIn - 0.22), toV(tOv + 0.03, 4.90, yGutIn), 0.070);

    // Exterior south chimney (ctr e = 5.75): breast 5.00..6.50, shaft 5.20..6.30, continuous brick south face t = 24.00
    g.set(P('brickold'), BRICK_25);
    lbox(23.45, 24.00, 5.00, 6.50, 77.65, 80.65);
    lbox(23.35, 24.00, 5.20, 6.30, 80.65, 86.10);
    // Steep slightly-concave STONE_D shoulder caps BELOW the eave (80.65..81.25) on W & E sides ONLY (no collar)
    {
      const tN = T_1925_S - 0.02, tS = 24.015, dt = tS - tN, nSeg = 4;
      g.set(P('concrete'), STONE_D);
      for (const sg of [-1, 1] as const) {
        const eIn = sg < 0 ? 5.20 : 6.30;
        const eLo = sg < 0 ? 4.975 : 6.30, eHi = sg < 0 ? 5.20 : 6.525;
        lbox(tN, tS, eLo, eHi, 80.65, 80.70, true);
        const eAt = (u: number) => eIn + sg * 0.22 * Math.pow(1 - u, 1.55);
        const yAt = (u: number) => 80.70 + 0.55 * u;
        for (let i = 0; i < nSeg; i++) {
          const u0 = i / nSeg, u1 = (i + 1) / nSeg;
          const eA = eAt(u0), yA = yAt(u0), eB = eAt(u1), yB = yAt(u1);
          const de = Math.abs(eB - eA), dy = yB - yA, sl = Math.hypot(de, dy);
          g.quad(toV(tN, eA, yA), toV(tS, eA, yA), toV(tS, eB, yB), toV(tN, eB, yB),
            toN(0, sg * dy, de), [0, 0, dt, 0, dt, sl, 0, sl]);
          const wA = Math.abs(eA - eIn), wB = Math.abs(eB - eIn);
          if (i === nSeg - 1) {
            g.tri(toV(tS, eIn, yA), toV(tS, eA, yA), toV(tS, eIn, yB), toN(1, 0, 0), [0, 0, wA, 0, 0, dy]);
          } else {
            g.quad(toV(tS, eIn, yA), toV(tS, eA, yA), toV(tS, eB, yB), toV(tS, eIn, yB),
              toN(1, 0, 0), [0, 0, wA, 0, wB, dy, 0, dy]);
          }
        }
      }
    }
    // Two dark corbeled brick crown bands separated by a recessed BRICK_25 neck + thin dark weathered wash cap (86.75)
    const crownDark: V3 = [66, 50, 39];
    g.set(P('brickold'), crownDark);
    lbox(23.295, 24.055, 5.145, 6.355, 86.10, 86.26, true);
    g.set(P('brickold'), BRICK_25);
    lbox(23.35, 24.00, 5.20, 6.30, 86.26, 86.50);
    g.set(P('brickold'), BRICK_25D);
    lbox(23.305, 24.045, 5.155, 6.345, 86.50, 86.58, true);
    g.set(P('brickold'), crownDark);
    lbox(23.265, 24.085, 5.115, 6.385, 86.58, 86.69, true);
    g.set(P('concrete'), HOOD_D);
    lbox(23.27, 24.08, 5.12, 6.38, 86.69, Y_CHIM_S, true);
    // 3 stubby low terracotta flue pots (86.75..86.97, strictly <= 87.20)
    g.set(P('brick'), POT);
    for (const pe of [5.42, 5.75, 6.08]) lbox(23.56, 23.79, pe - 0.095, pe + 0.095, Y_CHIM_S, Y_CHIM_S + 0.22);
    // Long diagonal wrought-iron S-scroll tie-rod anchor (~1.32 m at ~49 deg, centered at e = 5.75, y = 83.40)
    {
      const iron = { c: '#22201e', m: 0.72, g: 0.45 };
      const ce = 5.75, cy = 83.40, tz = 24.022;
      const sPts: [number, number][] = [
        [-0.35, -0.39], [-0.42, -0.40], [-0.43, -0.47], [-0.35, -0.50],
        [-0.25, -0.40], [-0.16, -0.13], [0, 0], [0.16, 0.13],
        [0.25, 0.40], [0.35, 0.50], [0.43, 0.47], [0.42, 0.40], [0.35, 0.39],
      ];
      const cv = new THREE.CatmullRomCurve3(sPts.map(([de, dy]) => new THREE.Vector3(ce + de, cy + dy, tz)), false, 'centripetal', 0.45);
      k.add(new THREE.TubeGeometry(cv, 32, 0.022, 6, false), iron);
      k.cyl(0.048, 0.048, 0.036, { p: [ce, cy, tz + 0.004], r: [Math.PI / 2, 0, 0], ...iron }, 8);
      k.sph(0.028, { p: [ce - 0.35, cy - 0.39, tz], ...iron }, 8);
      k.sph(0.028, { p: [ce + 0.35, cy + 0.39, tz], ...iron }, 8);
    }
    cbox(23.45, 24.00, 5.00, 6.50, Y_UPPER_DECK, 80.65);
    cbox(23.35, 24.00, 5.20, 6.30, 80.65, Y_CHIM_S);

    // -----------------------------------------------------------------------
    // 2-story projecting south pavilion (e = 4.08..11.40, t = 23.55..26.90, ctr 7.74)
    // -----------------------------------------------------------------------
    const pW = E_PAV1 - E_PAV0, pD = T_PAV - T_1925_S; // 7.32, 3.35
    const eMid = (E_PAV0 + E_PAV1) / 2, sMid = pW / 2; // 7.74, 3.66
    const pTh = 0.22, copH = 0.08;
    const yPar = 77.88, yCop = yPar + copH;           // 77.96
    const yParC = 78.00, yCopC = yParC + copH;        // 78.08 (narrow ~0.84 m raised center step)
    const yParN = 77.80, yCopN = yParN + copH;        // 77.88 (west-return stepped-down coping notch)
    const yPl = Y_S_PLINTH_PAV;                       // 72.31 (Y_SD + 1.05, lockset height)
    const dHW = 0.62, yDS = 73.10, dRise = 0.33;      // D2 full 2.17 m (71.26..73.43)
    const spS = new Wall(g, T_PAV, E_PAV0, T_PAV, E_PAV1);
    const plaque = bayPlaqueTex();

    // Smooth ogee shoulder profile framing the narrow 0.84 m raised center parapet (e = 7.32..8.16, shoulders 0.18 m)
    const eSt0 = eMid - 0.60, eSt1 = eMid - 0.42, eSt2 = eMid + 0.42, eSt3 = eMid + 0.60; // 7.14, 7.32, 8.16, 8.34
    const ogee = (u: number) => u * u * (3 - 2 * u);
    const nOg = 3;
    const stepProf: Pt[] = []; // [e, yBrickTop] west-to-east across 7.14..8.34
    for (let i = 0; i <= nOg; i++) {
      const u = i / nOg;
      stepProf.push([eSt0 + (eSt1 - eSt0) * u, yPar + (yParC - yPar) * ogee(u)]);
    }
    for (let i = 0; i <= nOg; i++) {
      const u = i / nOg;
      stepProf.push([eSt2 + (eSt3 - eSt2) * u, yPar + (yParC - yPar) * ogee(1 - u)]);
    }

    // FOUND concrete plinth (to 72.31) split cleanly around recessed D2 doorway
    g.set(P('concrete'), FOUND);
    spS.face(rectCCW(0, sMid - dHW, Y_SKIRT, yPl), [], 0);
    spS.face(rectCCW(sMid + dHW, pW, Y_SKIRT, yPl), [], 0);
    spS.face(rectCCW(sMid - dHW, sMid + dHW, Y_SKIRT, Y_SD), [], 0);

    // Brick south face (D2 arch woven into bottom edge; ogee-shouldered raised center step along top)
    const doorArchPl = archCW(sMid, dHW, yPl, yDS, dRise, 10);
    const topRev: Pt[] = stepProf.slice().reverse().map(([e, y]) => [e - E_PAV0, y]);
    const outPav: Pt[] = [
      [0, yPl], ...doorArchPl, [pW, yPl],
      [pW, yPar], ...topRev, [0, yPar],
    ];
    const cameCol: V3 = [112, 116, 120], cameW = 0.009;
    spS.build(outPav, P('brickold'), BRICK_25, [
      // 2 symmetrical flanking basement windows with cream cast-stone surrounds & dark frames
      { s: 5.20 - E_PAV0, w: 0.72, y0: 72.55, y1: 73.58, cols: 1, rows: 1, style: 'stone' },
      { s: 10.28 - E_PAV0, w: 0.72, y0: 72.55, y1: 73.58, cols: 1, rows: 1, style: 'stone' },
      // 3 shorter F1 arched windows (1.55 m tall): flush same-tone brick voussoirs/sills, fine light-gray cames
      { s: 5.20 - E_PAV0, w: 1.28, y0: 74.95, y1: 76.50, arch: 0.35, cols: 1, fineGrid: [4, 5], cameCol, cameW, style: 'voussoir', lit: true },
      { s: sMid, w: 2.36, y0: 74.95, y1: 76.50, arch: 0.35, cols: 1, fineGrid: [7, 5], clearCenter: true, cameCol, cameW, style: 'voussoir', lit: true },
      { s: 10.28 - E_PAV0, w: 1.28, y0: 74.95, y1: 76.50, arch: 0.35, cols: 1, fineGrid: [4, 5], cameCol, cameW, style: 'voussoir' },
    ]);
    // Small cast-stone upper corner ears on the 2 flanking south basement windows (matches sv_02)
    g.set(P('concrete'), STONE);
    for (const ws of [5.20 - E_PAV0, 10.28 - E_PAV0]) {
      for (const sg of [-1, 1]) spS.bar(ws + sg * 0.51, 73.24, 0.075, 0.22, 0.024, 0.065);
    }

    // Centered recessed Tudor-arched Door D2 (e = 7.74, y = 71.26..73.43): STONE surround, toothed jambs,
    // spandrels, hood mold down to 73.10 springline with symmetric stone label stops (NO fake keypad).
    const pHW = 0.90, pTop = 73.72, yDBot = Y_SD - 0.02;
    const surArch = archCW(sMid, dHW, yDBot, yDS, dRise, 10);
    g.set(P('concrete'), STONE);
    spS.face([[sMid - pHW, yDBot], ...surArch, [sMid + pHW, yDBot], [sMid + pHW, pTop], [sMid - pHW, pTop]], [], 0.09);
    spS.band([[sMid - pHW, yDBot], [sMid - pHW, pTop], [sMid + pHW, pTop], [sMid + pHW, yDBot]], -0.02, 0.09, -1);
    for (const sg of [-1, 1]) {
      g.set(P('concrete'), STONE);
      for (const [qy, qh] of [[Y_SD, 0.42], [Y_SD + 0.82, 0.36], [Y_SD + 1.48, 0.28]] as const) {
        spS.bar(sMid + sg * (pHW + 0.035), qy, 0.07, qh, 0.035, 0.09);
      }
      const sp: Pt[] = sg < 0
        ? [[sMid - 0.78, yDS + 0.14], [sMid - 0.28, pTop - 0.10], [sMid - 0.78, pTop - 0.10]]
        : [[sMid + 0.78, yDS + 0.14], [sMid + 0.78, pTop - 0.10], [sMid + 0.28, pTop - 0.10]];
      g.set(P('concrete'), STONE_D);
      spS.face(sp, [], 0.102);
      g.set(P('concrete'), STONE);
      spS.bar(sMid + sg * 0.65, pTop - 0.27, 0.11, 0.11, 0.11, 0.028);
    }
    g.set(P('concrete'), STONE_D);
    spS.bar(sMid, pTop, pHW * 2 + 0.14, 0.10, 0.08, 0.18); // 73.72..73.82
    for (const sg of [-1, 1]) {
      g.set(P('concrete'), STONE_D);
      spS.bar(sMid + sg * (pHW + 0.03), yDS, 0.08, pTop - yDS, 0.075, 0.16);
      // Symmetric projecting stone label stops at springline 73.10
      g.set(P('concrete'), STONE);
      spS.bar(sMid + sg * (pHW + 0.06), yDS - 0.06, 0.15, 0.14, 0.085, 0.18);
      g.set(P('concrete'), STONE_D);
      spS.bar(sMid + sg * (pHW + 0.06), yDS + 0.08, 0.15, 0.035, 0.088, 0.185);
    }
    // Two receding molded arch orders (inner order extends to o = -0.235, 5 mm past door leaf at -0.23)
    for (let r = 0; r < 2; r++) {
      const ar = archCW(sMid, dHW - r * 0.075, Y_SD, yDS + r * 0.01, dRise - r * 0.06, 10);
      const oF = 0.09 - r * 0.155, oB = r === 1 ? -0.235 : oF - 0.155;
      g.set(P('concrete'), r === 0 ? STONE : STONE_D);
      spS.band(ar, oB, oF, 1);
      if (r === 0) spS.archTrim(archCW(sMid, dHW - 0.075, Y_SD, yDS + 0.01, dRise - 0.06, 10), 0.08, oB - 0.01, oB + 0.01);
    }
    // Recessed 2025 honey-oak plank door with Σ Α Ε & black kickplate + 3D dark lever handle
    const dTop = yDS + dRise; // 73.43
    g.set(P('planks'), WOOD_DOOR);
    spS.face(rectCCW(sMid - 0.56, sMid + 0.56, Y_SD, dTop), [], -0.23);
    decal(southDoorTex(), 1.10, dTop - Y_SD - 0.04, eMid, (Y_SD + dTop - 0.04) / 2, T_PAV - 0.222, 0, { bump: 0.025, rough: 0.68 });
    k.box(0.11, 0.03, 0.045, { p: [eMid - 0.38, Y_SD + 1.00, T_PAV - 0.198], c: '#1b1a18', m: 0.7, g: 0.42 });
    // Small dark twin-head security light above D2 hood mold (no bright daytime glare; glows softly at night)
    k.rbox(0.12, 0.09, 0.055, 0.02, { p: [eMid, 73.92, T_PAV + 0.028], c: '#262523', m: 0.55, g: 0.5 });
    for (const sg of [-1, 1] as const) {
      k.rbox(0.085, 0.07, 0.08, 0.018, { p: [eMid + sg * 0.075, 73.91, T_PAV + 0.075], r: [0.32, sg * 0.28, 0], c: '#2b2a28', m: 0.55, g: 0.5 });
      k.box(0.06, 0.045, 0.012, { p: [eMid + sg * 0.086, 73.896, T_PAV + 0.112], r: [0.32, sg * 0.28, 0], c: '#5f6366', g: 0.22, e: 2.2 });
    }

    // D2 2-riser concrete stoop (Part 4 owns the straight walk from t = 28.62 south to NE 45th St sidewalk).
    // Landing extends 0.30 m inside T_PAV (t = 26.60..28.30) to seal the D2 recess floor in both g and col.
    {
      const e0 = 6.60, e1 = 8.88, yWalk = 71.025, yTread = (Y_SD + yWalk) * 0.5; // 2R x 0.1175 m (71.1425)
      g.set(P('concrete'), CONC);
      lbox(T_PAV - 0.30, 28.30, e0, e1, Y_SD - 0.85, Y_SD);
      cbox(T_PAV - 0.30, 28.30, e0, e1, Y_SD - 0.85, Y_SD);
      lbox(28.30, 28.62, e0, e1, yTread - 0.75, yTread);
      // Smooth walkable 36.3-deg ramp collider (+Y/+t outward winding) + sealed base & side cheeks
      cbox(28.30, 28.62, e0, e1, yTread - 0.75, yWalk);
      col.quad(toV(28.30, e0, Y_SD), toV(28.62, e0, yWalk), toV(28.62, e1, yWalk), toV(28.30, e1, Y_SD));
      col.tri(toV(28.30, e0, yWalk), toV(28.62, e0, yWalk), toV(28.30, e0, Y_SD)); // -e
      col.tri(toV(28.30, e1, yWalk), toV(28.30, e1, Y_SD), toV(28.62, e1, yWalk)); // +e
    }

    // Two 45-deg diagonal stepped brick corner buttresses at SW (26.90, 4.08) and SE (26.90, 11.40)
    // (replaces the old 8 cream quoins; plain brick above 76.00).
    // w = 0.38 (hw = 0.19), dLo = 0.25 -> 0.44 m exposed side length and true outer-corner
    // t_max = 26.90 + (0.25 + 0.19)/sqrt(2) = 27.211 <= 27.22 (clears Part 4's east walk at t = 27.25).
    diagButtress(T_PAV, E_PAV0, 1, -1, Y_SKIRT, 74.05, 76.00, 0.38, 0.25, 0.12, yPl, true);
    diagButtress(T_PAV, E_PAV1, 1, 1, Y_SKIRT, 74.05, 76.00, 0.38, 0.25, 0.12, yPl, true);

    // Dark weathered molded belt course (y = 74.05..74.22), stopped strictly inside the corner buttresses
    // (buttress meets wall at 0.38/sqrt(2) = 0.269 m from corner; cap at 0.297 m).
    const bIns = 0.30, tBeltN = T_1925_S + 0.24;
    g.set(P('concrete'), STONE_D);
    lbox(T_PAV - 0.02, T_PAV + 0.08, E_PAV0 + bIns, E_PAV1 - bIns, 74.05, 74.11, true);
    lbox(tBeltN, T_PAV - bIns, E_PAV0 - 0.06, E_PAV0 + 0.02, 74.05, 74.11, true);
    lbox(tBeltN, T_PAV - bIns, E_PAV1 - 0.02, E_PAV1 + 0.06, 74.05, 74.11, true);
    g.set(P('concrete'), HOOD_D);
    lbox(T_PAV - 0.02, T_PAV + 0.11, E_PAV0 + bIns, E_PAV1 - bIns, 74.11, 74.22, true);
    lbox(tBeltN, T_PAV - bIns, E_PAV0 - 0.09, E_PAV0 + 0.02, 74.11, 74.22, true);
    lbox(tBeltN, T_PAV - bIns, E_PAV1 - 0.02, E_PAV1 + 0.09, 74.11, 74.22, true);

    // 3 separate subtle diaper-brick panels strictly beneath the 3 south arches (plain brick piers between)
    const dOpts = { bump: 0.035, rough: 0.9, metal: 0 };
    const dSide = diaperBrickTex(3), dCtr = diaperBrickTex(5), dRet = diaperBrickTex(4);
    decal(dSide, 1.28, 0.61, 5.20, 74.545, T_PAV + 0.006, 0, dOpts);
    decal(dCtr, 2.36, 0.61, eMid, 74.545, T_PAV + 0.006, 0, dOpts);
    decal(dSide, 1.28, 0.61, 10.28, 74.545, T_PAV + 0.006, 0, dOpts);

    // Small dark rectangular floodlight centered above the middle F1 arch (above 76.70 voussoir crown, no daytime glare)
    k.rbox(0.20, 0.12, 0.10, 0.018, { p: [eMid, 76.84, T_PAV + 0.05], c: '#343639', m: 0.45, g: 0.55 });
    k.box(0.14, 0.07, 0.016, { p: [eMid, 76.83, T_PAV + 0.098], r: [0.22, 0, 0], c: '#868987', g: 0.25, e: 1.8 });

    // Pavilion W (e = 4.08) & E (e = 11.40) return walls: wide landscape F1 arched window + centered
    // basement window in unpainted BRICK_25; W return has a small stepped-down coping notch (t = 24.92..25.53).
    const tMid = (T_1925_S + T_PAV) / 2; // 25.225
    const tN0 = 24.92, tN1 = 25.53;
    for (const isW of [true, false] as const) {
      const e = isW ? E_PAV0 : E_PAV1;
      const rw = isW ? new Wall(g, T_1925_S, e, T_PAV, e) : new Wall(g, T_PAV, e, T_1925_S, e);
      rw.build(rectCCW(0, pD, Y_SKIRT, yPl), P('concrete'), FOUND, []);
      const rOut: Pt[] = isW
        ? [[0, yPl], [pD, yPl], [pD, yPar], [tN1 - T_1925_S, yPar], [tN1 - T_1925_S, yParN], [tN0 - T_1925_S, yParN], [tN0 - T_1925_S, yPar], [0, yPar]]
        : rectCCW(0, pD, yPl, yPar);
      rw.build(rOut, P('brickold'), BRICK_25, [
        { s: pD / 2, w: 0.68, y0: 72.55, y1: 73.45, cols: 1, rows: 1, style: 'basement', sill: 'brick' },
        { s: pD / 2, w: 1.92, y0: 74.95, y1: 76.45, arch: 0.32, cols: 1, fineGrid: [6, 5], cameCol, cameW, style: 'voussoir' },
      ]);
      // Subtle matching diaper-brick panel beneath each return-wall landscape arch (Dec 2024 p.2)
      decal(dRet, 1.92, 0.61, isW ? e - 0.006 : e + 0.006, 74.545, tMid, isW ? -Math.PI / 2 : Math.PI / 2, dOpts);
      if (isW) {
        // Centered square quatrefoil medallion under the stepped-down coping notch (Dec 2024 p.2)
        g.set(P('concrete'), STONE);
        rw.bar(pD / 2, 77.10, 0.48, 0.48, 0.02, 0.05);
        decal(plaque, 0.44, 0.44, e - 0.049, 77.34, tMid, -Math.PI / 2, { bump: 0.05, rough: 0.88 });
      }
      // 4 round 6" weathered ogee washers on each return (2 N, 2 S)
      for (const wt of [24.00, 24.55, 25.90, 26.45]) roundWasher(wt, e, 77.58, 0, isW ? -1 : 1, 0.075);
    }

    // Pavilion parapet inner brick thickness (pTh = 0.22, inset 4 mm from outer Wall faces, zero overlap)
    const tIn = T_PAV - pTh; // 26.68
    g.set(P('brickold'), BRICK_25);
    lbox(tIn, T_PAV - 0.004, E_PAV0 + 0.004, E_PAV1 - 0.004, Y_UPPER_DECK, yPar);
    // Inner north face of the raised ogee-shouldered center parapet step (7.14..8.34)
    for (let i = 0; i + 1 < stepProf.length; i++) {
      const [eA, yA] = stepProf[i], [eB, yB] = stepProf[i + 1], de = eB - eA;
      if (yA <= yPar + 1e-4 && yB <= yPar + 1e-4) continue;
      if (yA <= yPar + 1e-4) {
        g.tri(toV(tIn, eA, yPar), toV(tIn, eB, yPar), toV(tIn, eB, yB), toN(-1, 0, 0), [0, 0, de, 0, de, yB - yPar]);
      } else if (yB <= yPar + 1e-4) {
        g.tri(toV(tIn, eA, yPar), toV(tIn, eB, yPar), toV(tIn, eA, yA), toN(-1, 0, 0), [0, 0, de, 0, 0, yA - yPar]);
      } else {
        g.quad(toV(tIn, eA, yPar), toV(tIn, eB, yPar), toV(tIn, eB, yB), toV(tIn, eA, yA),
          toN(-1, 0, 0), [0, 0, de, 0, de, yB - yPar, 0, yA - yPar]);
      }
    }
    lbox(T_1925_S, tN0, E_PAV0 + 0.004, E_PAV0 + pTh, Y_UPPER_DECK, yPar);
    lbox(tN0, tN1, E_PAV0 + 0.004, E_PAV0 + pTh, Y_UPPER_DECK, yParN);
    lbox(tN1, tIn, E_PAV0 + 0.004, E_PAV0 + pTh, Y_UPPER_DECK, yPar);
    lbox(T_1925_S, tIn, E_PAV1 - pTh, E_PAV1 - 0.004, Y_UPPER_DECK, yPar);

    // Non-overlapping STONE_D coping (south: flat + ogee shoulders + 0.84 m center; W/E stop strictly at tCopN = 26.64)
    const tCopN = T_PAV - 0.26, tCopS = T_PAV + 0.055, cDT = tCopS - tCopN;
    g.set(P('concrete'), STONE_D);
    lbox(tCopN, tCopS, E_PAV0 - 0.05, eSt0, yPar, yCop, true);
    lbox(tCopN, tCopS, eSt3, E_PAV1 + 0.05, yPar, yCop, true); // 11.45 clears downspout 11.462
    for (let i = 0; i + 1 < stepProf.length; i++) {
      const [eA, yA] = stepProf[i], [eB, yB] = stepProf[i + 1];
      const de = eB - eA, dy = yB - yA, sl = Math.hypot(de, dy);
      g.quad(toV(tCopN, eA, yA + copH), toV(tCopS, eA, yA + copH), toV(tCopS, eB, yB + copH), toV(tCopN, eB, yB + copH),
        toN(0, -dy, de), [0, 0, cDT, 0, cDT, sl, 0, sl]);
      g.quad(toV(tCopN, eA, yA), toV(tCopS, eA, yA), toV(tCopS, eB, yB), toV(tCopN, eB, yB),
        toN(0, dy, -de), [0, 0, cDT, 0, cDT, sl, 0, sl]);
      g.quad(toV(tCopS, eA, yA), toV(tCopS, eB, yB), toV(tCopS, eB, yB + copH), toV(tCopS, eA, yA + copH),
        toN(1, 0, 0), [0, 0, de, 0, de, copH, 0, copH]);
      g.quad(toV(tCopN, eA, yA), toV(tCopN, eB, yB), toV(tCopN, eB, yB + copH), toV(tCopN, eA, yA + copH),
        toN(-1, 0, 0), [0, 0, de, 0, de, copH, 0, copH]);
    }
    // West return coping (with stepped-down notch on 24.92..25.53) & flat east return coping
    lbox(T_1925_S, tN0, E_PAV0 - 0.05, E_PAV0 + 0.26, yPar, yCop, true);
    lbox(tN0, tN1, E_PAV0 - 0.05, E_PAV0 + 0.26, yParN, yCopN, true);
    lbox(tN1, tCopN, E_PAV0 - 0.05, E_PAV0 + 0.26, yPar, yCop, true);
    lbox(T_1925_S, tCopN, E_PAV1 - 0.26, E_PAV1 + 0.05, yPar, yCop, true);

    // South parapet ornaments: centered square quatrefoil medallion + 8 round 6" washers (4 W, 4 E, inner pair ~0.22 m from medallion)
    g.set(P('concrete'), STONE);
    spS.bar(sMid, 77.38, 0.54, 0.54, 0.02, 0.05); // e = 7.47..8.01, y = 77.38..77.92 (ctr 77.65)
    decal(plaque, 0.50, 0.50, eMid, 77.65, T_PAV + 0.049, 0, { bump: 0.05, rough: 0.88 });
    for (const be of [4.61, 5.49, 6.37, 7.25, 8.23, 9.11, 9.99, 10.87]) {
      roundWasher(T_PAV, be, 77.52, 1, 0, 0.075);
    }

    // Walkable concrete F2 deck (Y_UPPER_DECK = 77.68; collide = false so cbox is the single top collider)
    g.set(P('concrete'), CONC_D);
    flatRect(T_1925_S, tIn, E_PAV0 + pTh, E_PAV1 - pTh, Y_UPPER_DECK, 1, false);
    cbox(T_1925_S, T_PAV, E_PAV0, E_PAV1, Y_SKIRT, Y_UPPER_DECK);

    // Thin black metal railing: 4-bay (5-post) south face, subtle 0.11 m double top rail (no diamond frieze),
    // botRailY = 78.15 cleanly above raised center coping yCopC = 78.08, zero duplicate SW/SE corner posts.
    const rT = 26.75, rE0 = 4.20, rE1 = 11.28, yRailTop = 78.94, yBotRail = yCopC + 0.07; // 78.15
    const rBase = { subRail: 0.11, botRailY: yBotRail, postW: 0.038, picketW: 0.015, picketStep: 0.16 };
    railing(rT, rE0, rT, rE1, yCop, yRailTop - yCop, FRAME, { ...rBase, bays: 4 });
    // W return seats at yCopN = 77.88 so its center post (t = 25.17, inside the 24.92..25.53 notch) does not float
    railing(T_1925_S + 0.04, rE0, rT, rE0, yCopN, yRailTop - yCopN, FRAME, { ...rBase, bays: 2, skipEndPost: true });
    railing(rT, rE1, T_1925_S + 0.04, rE1, yCop, yRailTop - yCop, FRAME, { ...rBase, bays: 2, skipStartPost: true });
    cwall(T_1925_S, rE0, rT, rE0, Y_UPPER_DECK, yCop);
    cwall(rT, rE0, rT, rE1, Y_UPPER_DECK, yCop);
    cwall(rT, rE1, T_1925_S, rE1, Y_UPPER_DECK, yCop);

    // Subtle string lights draped across the 4 south-rail bays, anchored directly to the 5 actual posts
    {
      const posts = [0, 1, 2, 3, 4].map(i => rE0 + ((rE1 - rE0) * i) / 4); // 4.20, 5.97, 7.74, 9.51, 11.28
      const yAnc = yRailTop - 0.015, sag = 0.085, zCord = rT + 0.022;
      for (let b = 0; b < 4; b++) {
        const ea = posts[b], eb = posts[b + 1], em = (ea + eb) * 0.5;
        const cv = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(ea, yAnc, zCord),
          new THREE.Vector3(em, yAnc - sag * 2, zCord),
          new THREE.Vector3(eb, yAnc, zCord),
        );
        k.add(new THREE.TubeGeometry(cv, 8, 0.005, 5, false), { c: '#1e1d1b', g: 0.7 });
        for (let j = 1; j <= 5; j++) {
          const p = cv.getPoint(j / 6);
          k.sph(0.024, { p: [p.x, p.y - 0.018, p.z], c: '#cfc2a2', g: 0.3, e: 2.6 }, 6);
        }
      }
    }

    // -----------------------------------------------------------------------
    // PR #6 DJ booth, twin CDJs, mixer, laptop, subwoofer, 2 PARs & 2 tripod PAs
    // Preserves saeDj.ts djPose controller offset (ct = DJ_T + 0.48, top ~ yd + 1.037 -> 0.46/1.01 unscaled at h=1.03).
    // -----------------------------------------------------------------------
    const yd = Y_UPPER_DECK, tbT = DJ_T + 0.54, tbH = 0.94, tbY = yd + tbH; // tbT = 26.14, tabletop top = yd + 0.9725
    const blk = { c: '#181920', g: 0.52, m: 0.25 }, mtl = { c: '#262932', g: 0.38, m: 0.65 };
    k.rbox(1.82, tbH, 0.56, 0.02, { p: [DJ_E, yd + tbH / 2, tbT], ...blk });
    k.rbox(1.88, 0.045, 0.62, 0.01, { p: [DJ_E, tbY + 0.01, tbT], c: '#23242c', g: 0.42, m: 0.35 });
    const facTex = djFacadeTex();
    if (facTex) {
      const fm = new THREE.Mesh(
        new THREE.PlaneGeometry(1.68, 0.78),
        new THREE.MeshStandardMaterial({
          map: facTex, emissiveMap: facTex, emissive: new THREE.Color('#ffffff'),
          emissiveIntensity: 0.55, roughness: 0.55,
          polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
        }),
      );
      fm.position.set(DJ_E, yd + 0.50, tbT + 0.286);
      fm.matrixAutoUpdate = false;
      fm.updateMatrix();
      localGroup.add(fm);
    }
    cbox(tbT - 0.30, tbT + 0.30, DJ_E - 0.93, DJ_E + 0.93, yd, tbY + 0.06);

    // Twin-CDJ controller + 4-channel mixer (flush on yd + 0.9725 tabletop; DJ stands at DJ_T = 25.60)
    const cy = tbY + 0.0325, ct = DJ_T + 0.48; // 78.6525, 26.08
    k.rbox(1.02, 0.065, 0.40, 0.012, { p: [DJ_E, cy + 0.0325, ct], c: '#15161c', g: 0.36, m: 0.5 });
    for (const sg of [-1, 1] as const) {
      const jx = DJ_E + sg * 0.31;
      k.cyl(0.115, 0.12, 0.022, { p: [jx, cy + 0.072, ct - 0.02], c: '#2d313b', g: 0.3, m: 0.75 }, 18);
      k.tor(0.105, 0.008, { p: [jx, cy + 0.084, ct - 0.02], r: [Math.PI / 2, 0, 0], c: sg < 0 ? '#a855f7' : '#22d3ee', g: 0.2, e: -1.1 }, Math.PI * 2);
      k.cyl(0.042, 0.042, 0.026, { p: [jx, cy + 0.074, ct - 0.02], c: '#111318', g: 0.25 }, 12);
      for (let p = 0; p < 4; p++) {
        k.box(0.032, 0.01, 0.026, { p: [jx - 0.06 + p * 0.04, cy + 0.068, ct - 0.145], c: ['#22d3ee', '#e8c547', '#ec4899', '#a855f7'][p], e: -0.9 });
      }
      k.box(0.16, 0.012, 0.07, { p: [jx, cy + 0.072, ct + 0.13], r: [-0.35, 0, 0], c: '#38bdf8', e: -0.8 });
    }
    for (let f = -1.5; f <= 1.5; f += 1) {
      k.box(0.016, 0.018, 0.09, { p: [DJ_E + f * 0.055, cy + 0.07, ct - 0.04], c: '#9aa0ac', m: 0.7, g: 0.3 });
      k.box(0.014, 0.008, 0.10, { p: [DJ_E + f * 0.055, cy + 0.068, ct + 0.08], c: Math.abs(f) < 1 ? '#22c55e' : '#f59e0b', e: -0.95 });
    }
    // Angled open silver laptop on a raised black stand (screen faces DJ at -z; clear of west PAR at 26.305)
    const lx = DJ_E - 0.68, lz = tbT - 0.03, lYaw = -0.24;
    k.box(0.24, 0.20, 0.03, { p: [lx + Math.sin(lYaw) * 0.05, cy + 0.10, lz + Math.cos(lYaw) * 0.05], r: [0, lYaw, 0], ...mtl });
    k.rbox(0.34, 0.018, 0.24, 0.005, { p: [lx, cy + 0.21, lz], r: [-0.18, lYaw, 0], c: '#c4c9d2', m: 0.75, g: 0.28 });
    k.box(0.28, 0.006, 0.12, { p: [lx + Math.sin(lYaw) * 0.03, cy + 0.222, lz + Math.cos(lYaw) * 0.03], r: [-0.18, lYaw, 0], c: '#1b1d24', g: 0.6 });
    const lidX = lx + Math.sin(lYaw) * 0.115, lidZ = lz + Math.cos(lYaw) * 0.115;
    k.rbox(0.34, 0.22, 0.014, 0.004, { p: [lidX, cy + 0.32, lidZ], r: [0.24, lYaw, 0], c: '#c4c9d2', m: 0.75, g: 0.28 });
    const scrTex = djScreenTex();
    if (scrTex) {
      const sg = new THREE.PlaneGeometry(0.31, 0.19);
      sg.rotateY(Math.PI);
      const sm = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: scrTex }));
      sm.position.set(lidX - Math.sin(lYaw) * 0.011, cy + 0.322, lidZ - Math.cos(lYaw) * 0.011);
      sm.rotation.set(0.24, lYaw, 0);
      sm.matrixAutoUpdate = false;
      sm.updateMatrix();
      localGroup.add(sm);
    }
    // Compact PAR light housings: y = yd + 1.055 = 78.735 (bottom yd + 0.973 >= yd + 0.9725 tabletop, zero sink),
    // front face at 26.36 + 0.055 = 26.415 aligned with SAE_DJ_LIGHTS at t = 26.42.
    for (const sg of [-1, 1] as const) {
      k.cyl(0.082, 0.082, 0.11, { p: [DJ_E + sg * 0.80, yd + 1.055, tbT + 0.22], r: [Math.PI / 2, 0, 0], ...mtl }, 16);
    }
    // Subwoofer beside booth + 2 tripod PA speakers at e = 5.24 & 10.24, t = 26.13 (legs reach 26.47 < 26.64 coping)
    k.rbox(0.48, 0.56, 0.48, 0.02, { p: [DJ_E + 1.24, yd + 0.28, tbT], ...blk });
    k.cyl(0.17, 0.14, 0.03, { p: [DJ_E + 1.24, yd + 0.28, tbT + 0.235], r: [Math.PI / 2, 0, 0], c: '#2b2e36', g: 0.65 }, 14);
    for (const [sx, yawS] of [[5.24, 0.14], [10.24, -0.14]] as const) {
      const sz = 26.13;
      k.cyl(0.024, 0.028, 1.38, { p: [sx, yd + 0.69, sz], ...mtl }, 8);
      for (let li = 0; li < 3; li++) {
        const a = li * (Math.PI * 2 / 3) + 0.4;
        const fx = Math.cos(a) * 0.34, fz = Math.sin(a) * 0.34;
        const cv = new THREE.LineCurve3(new THREE.Vector3(sx, yd + 0.44, sz), new THREE.Vector3(sx + fx, yd + 0.02, sz + fz));
        k.add(new THREE.TubeGeometry(cv, 1, 0.016, 6, false), mtl);
      }
      const spY = yd + 1.64;
      k.rbox(0.42, 0.66, 0.34, 0.03, { p: [sx, spY, sz], r: [0.06, yawS, 0], ...blk });
      const nx = Math.sin(yawS) * 0.168, nz = Math.cos(yawS) * 0.168;
      k.cyl(0.15, 0.115, 0.03, { p: [sx + nx, spY - 0.10, sz + nz], r: [Math.PI / 2 + 0.06, 0, -yawS], c: '#2f323b', g: 0.6 }, 14);
      k.cyl(0.05, 0.05, 0.036, { p: [sx + nx, spY - 0.10, sz + nz], r: [Math.PI / 2 + 0.06, 0, -yawS], c: '#111216', g: 0.4 }, 10);
      k.box(0.25, 0.11, 0.025, { p: [sx + nx, spY + 0.16, sz + nz + 0.01], r: [0.06, yawS, 0], c: '#2a2d35', g: 0.5 });
      k.sph(0.016, { p: [sx + nx, spY - 0.26, sz + nz - 0.005], c: '#22c55e', e: -1.4 }, 6);
    }
  }
  // =========================================================================
  // 2b. 1925 East (rear, alley-facing) facade (t = 2.80..23.55, align_spec §3.4)
  // =========================================================================
  {
    const E_SE_THICK = 0.34; // E_SE (14.62) - E_SE_IN (14.28), exact §4.4 closure
    const FROST_WARM: V3 = [148, 144, 132];
    const FROST_COOL: V3 = [72, 78, 76];
    const FROST_B2: V3 = [76, 76, 70];
    const FROST_B3: V3 = [158, 160, 156];
    const MOSS_CONC: V3 = [96, 98, 86];
    const MOSS_CURB: V3 = [88, 92, 78];
    const CAME_GRAY: V3 = [116, 118, 116];

    // SE cross-gable wing (t = 15.17..23.55, e = 14.62, L = 8.38 m, ctr T_SE_MID = 19.36)
    const wSELen = T_1925_S - T_SE, shW = 0.55;
    const wES = new Wall(g, T_1925_S, E_SE, T_SE, E_SE); // s = T_1925_S - t (0 = S, 8.38 = N)
    const seBTs = [22.20, 20.25, 18.30, 16.35] as const;
    wES.build(rectCCW(0, wSELen, Y_SKIRT, Y_BASE), P('concrete'), FOUND, seBTs.map(t => ({
      s: T_1925_S - t, w: 1.15, y0: 72.00, y1: 73.88,
      cols: 2, rows: 1, style: 'basement' as const, frosted: true, glassCol: FROST_WARM,
    })));
    // Subtle weathered concrete sills under the 4 SE basement windows + thin dark Y_BASE drip flashing
    g.set(P('concrete'), [100, 99, 94]);
    for (const t of seBTs) wES.bar(T_1925_S - t, 71.92, 1.23, 0.08, 0.02, 0.06);
    g.set(P('concrete'), [54, 52, 48]);
    lbox(T_SE, T_1925_S, E_SE - 0.01, E_SE + 0.03, Y_BASE - 0.02, Y_BASE + 0.02, true);

    // SE brick gable (ySh = 83.38, yPk = 86.85): F1 3 tall + 1 shorter; F2/F3 1-2-1 w/ 0.54 m inner piers
    const sSE = (t: number) => T_1925_S - t;
    wES.build([
      [0, Y_BASE], [wSELen, Y_BASE], [wSELen, Y_SH_GABLE], [wSELen - shW, Y_SH_GABLE],
      [wSELen / 2, Y_PEAK_SE], [shW, Y_SH_GABLE], [0, Y_SH_GABLE],
    ], P('brickold'), BRICK_25, [
      // F1: 3 tall narrow singles (high transom) + 1 shorter north single (low awning transom)
      { s: sSE(21.50), w: 0.78, y0: 74.70, y1: 76.85, cols: 1, rows: 1, transomFrac: 0.68, transomH: 0.044, style: 'rear', lintel: 'flush' },
      { s: sSE(20.25), w: 0.78, y0: 74.70, y1: 76.85, cols: 1, rows: 1, transomFrac: 0.68, transomH: 0.044, style: 'rear', lintel: 'flush' },
      { s: sSE(19.00), w: 0.78, y0: 74.70, y1: 76.85, cols: 1, rows: 1, transomFrac: 0.68, transomH: 0.044, style: 'rear', lintel: 'flush' },
      { s: sSE(16.40), w: 0.88, y0: 75.10, y1: 76.80, cols: 1, rows: 1, transomFrac: 0.26, transomH: 0.046, style: 'rear', lintel: 'flush' },
      // F2: 1-2-1 symmetric on T_SE_MID = 19.36 (inner piers = 18.61 - 18.07 = 0.54 m)
      { s: sSE(21.11), w: 0.92, y0: 78.00, y1: 79.80, cols: 1, rows: 1, transomFrac: 0.26, transomH: 0.048, style: 'rear', lintel: 'flush' },
      { s: sSE(T_SE_MID), w: 1.50, y0: 78.00, y1: 79.80, cols: 2, rows: 1, transomFrac: 0.26, transomH: 0.048, style: 'rear', lintel: 'flush' },
      { s: sSE(17.61), w: 0.92, y0: 78.00, y1: 79.80, cols: 1, rows: 1, transomFrac: 0.26, transomH: 0.048, style: 'rear', lintel: 'flush' },
      // F3: 1-2-1 aligned with F2
      { s: sSE(21.11), w: 0.92, y0: 81.05, y1: 82.55, cols: 1, rows: 1, transomFrac: 0.26, transomH: 0.048, style: 'rear', lintel: 'flush' },
      { s: sSE(T_SE_MID), w: 1.50, y0: 81.05, y1: 82.55, cols: 2, rows: 1, transomFrac: 0.26, transomH: 0.048, style: 'rear', lintel: 'flush' },
      { s: sSE(17.61), w: 0.92, y0: 81.05, y1: 82.55, cols: 1, rows: 1, transomFrac: 0.26, transomH: 0.048, style: 'rear', lintel: 'flush' },
    ]);
    // Both wS (s=0) and wER (s=wSELen) stop at Y_EAVE_C = 81.85; pass yEdge0/yEdge1 = Y_EAVE_C to avoid z-fighting.
    // Pass bands: [] so we can draw the SE gable's muted weathered stringcourse instead of bright STONE.
    gableCoping(wES, 0, wSELen, shW, Y_SH_GABLE, Y_PEAK_SE, E_SE_THICK, true, 81.75, {
      bands: [], yEdge0: Y_EAVE_C, yEdge1: Y_EAVE_C,
    });
    {
      const seSpan = wSELen - 2 * shW, seRise = Y_PEAK_SE - Y_SH_GABLE;
      const yB = Y_SH_GABLE + seRise * 0.38, bh = 0.13;
      const bw = seSpan * ((Y_PEAK_SE - (yB + bh * 0.85)) / seRise);
      g.set(P('concrete'), [114, 105, 89]);
      wES.bar(wSELen / 2, yB, bw, bh, 0.025, 0.07);
    }
    // Thin vertical conduit dropping from north F2 window sill to Y_BASE (visible in c_sv11 & p.5)
    k.cyl(0.014, 0.014, 3.98, { p: [E_SE + 0.022, 76.01, 17.28], c: '#484540', m: 0.5, g: 0.55 }, 6);

    // SE north-facing return wall wER (t = 15.17, e = 13.40..14.62, top Y_EAVE_C = 81.85)
    const wERLen = E_SE - E_E25; // 1.22 m
    const wER = new Wall(g, T_SE, E_SE, T_SE, E_E25); // s = E_SE - e (0 = 14.62, 1.22 = 13.40)
    wER.build(rectCCW(0, wERLen, Y_SKIRT, Y_BASE), P('concrete'), FOUND, []);
    wER.build(rectCCW(0, wERLen, Y_BASE, Y_EAVE_C), P('brickold'), BRICK_25, [
      // Narrow dark F3 window tucked beneath the SE-N eave overhang (soffit at 81.53)
      { s: E_SE - 13.94, w: 0.42, y0: 80.55, y1: 81.32, cols: 1, rows: 1, style: 'rear', lintel: 'none', rec: 0.14 },
    ]);
    g.set(P('concrete'), [54, 52, 48]);
    lbox(T_SE - 0.03, T_SE, E_E25 + 0.03, E_SE + 0.03, Y_BASE - 0.02, Y_BASE + 0.02, true);
    // White-framed projecting window/screen box at y ≈ 79.18..79.80 (level with F2 stairwell window head)
    k.box(0.54, 0.62, 0.38, { p: [13.88, 79.49, T_SE - 0.19], c: '#d4d2ca', g: 0.52 });
    k.box(0.025, 0.50, 0.28, { p: [14.145, 79.49, T_SE - 0.19], c: '#4e5256', m: 0.35, g: 0.52 });
    k.box(0.42, 0.50, 0.025, { p: [13.88, 79.49, T_SE - 0.375], c: '#3d4044', m: 0.35, g: 0.52 });
    // Weathered gray metal downspout dropping in the stairwell/SE corner, kicking diagonally across wER
    // to e = 14.62 at Y_BASE, then wrapping the NE corner of the SE wing straight down to grade (p.5, c_sv11).
    {
      const dsCol = { c: '#6e6c67', m: 0.52, g: 0.48 };
      const dsR = 0.046;
      const pipe = (a: [number, number, number], b: [number, number, number], r = dsR) => {
        const va = new THREE.Vector3(a[0], a[1], a[2]), vb = new THREE.Vector3(b[0], b[1], b[2]);
        k.add(new THREE.TubeGeometry(new THREE.LineCurve3(va, vb), 1, r, 8, false), dsCol);
      };
      const tIn = T_SE - 0.075, eIn = E_E25 + 0.095;
      // Upper stub from SE-N gutter (81.55) + elbow from stairwell gutter (81.05) into corner drop
      pipe([13.56, 81.55, 14.90], [eIn, 81.20, tIn], 0.036);
      pipe([13.73, 81.04, tIn], [eIn, 80.88, tIn], 0.040);
      pipe([eIn, 81.20, tIn], [eIn, 74.96, tIn]);
      // Diagonal kick east across wER down to Y_BASE, elbow around (15.17, 14.62), vertical drop to grade
      pipe([eIn, 74.96, tIn], [E_SE - 0.04, 74.16, tIn]);
      pipe([E_SE - 0.04, 74.16, tIn], [E_SE + 0.065, 74.12, T_SE + 0.09]);
      const yDSBot = tat(T_SE + 0.09, E_SE + 0.065);
      pipe([E_SE + 0.065, 74.12, T_SE + 0.09], [E_SE + 0.065, yDSBot - 0.18, T_SE + 0.09]);
      for (const [pe, py, pt] of [
        [eIn, 74.96, tIn], [E_SE - 0.04, 74.16, tIn], [E_SE + 0.065, 74.12, T_SE + 0.09],
      ] as const) {
        k.sph(dsR * 1.04, { p: [pe, py, pt], ...dsCol }, 8);
      }
      // Small cast-iron boot collar at grade
      k.cyl(0.062, 0.068, 0.24, { p: [E_SE + 0.065, yDSBot + 0.04, T_SE + 0.09], c: '#545350', m: 0.48, g: 0.58 }, 8);
    }

    // Recessed stairwell bay (t = 11.60..15.17) + north stepped-parapet section (t = 2.80..11.60) at e = 13.40
    const L = T_SE - T_1925_N; // 12.37 m (s = T_SE - t)
    const sEN = (t: number) => T_SE - t;
    const wEN = new Wall(g, T_SE, E_E25, T_1925_N, E_E25);

    // Rear basement door D4 (t = 14.55, w = 0.96 -> 14.07..15.03, y = 71.983..73.92, 1.937 m tall)
    const tRD = 14.55, sRD = sEN(tRD), rdHW = 0.48;
    const yRD = 71.983, yRDTop = 73.92;
    g.set(P('concrete'), FOUND);
    wEN.face(rectCCW(0, sRD - rdHW, Y_SKIRT, Y_BASE), [], 0);
    wEN.face(rectCCW(sRD - rdHW, sRD + rdHW, Y_SKIRT, yRD), [], 0);
    wEN.face(rectCCW(sRD - rdHW, sRD + rdHW, yRDTop, Y_BASE), [], 0);
    g.set(P('concrete'), [58, 60, 62]);
    wEN.band(rectCW(sRD - rdHW, sRD + rdHW, yRD, yRDTop), -0.24, 0, 1, true);
    g.set(P('concrete'), [36, 38, 40]);
    wEN.face(rectCCW(sRD - rdHW - 0.01, sRD + rdHW + 0.01, yRD, yRDTop + 0.01), [], -0.235);
    g.set(P('concrete'), FRAME);
    wEN.bar(sRD, yRDTop - 0.045, rdHW * 2, 0.045, -0.20, 0.06);
    for (const sg of [-1, 1]) wEN.bar(sRD + sg * (rdHW - 0.022), yRD, 0.045, yRDTop - yRD, -0.20, 0.06);
    k.box(0.045, 0.13, 0.035, { p: [E_E25 - 0.205, yRD + 0.98, tRD - 0.34], c: '#969a9e', m: 0.7, g: 0.35 });
    k.box(0.04, 0.022, 0.095, { p: [E_E25 - 0.175, yRD + 0.98, tRD - 0.30], c: '#969a9e', m: 0.7, g: 0.35 });
    // Low ~0.15 m mossy concrete curb apron suggesting the D4 sunken areaway (t = 13.95..15.15, e = 13.40..14.15)
    g.set(P('concrete'), MOSS_CONC);
    lbox(14.07, T_SE - 0.005, E_E25 - 0.25, 14.02, 71.40, 72.00);
    g.set(P('concrete'), MOSS_CURB);
    lbox(13.95, T_SE - 0.005, 14.02, 14.15, 71.40, 72.06);
    lbox(13.95, 14.07, E_E25 - 0.02, 14.02, 71.40, 72.07);
    cbox(13.95, T_SE - 0.005, E_E25 - 0.25, 14.15, 71.40, 72.05);

    // Remaining FOUND plinth (t = 2.80..14.07): stairwell single B (~0.42 m below Y_BASE), B2 (2x2), B3 (2x2)
    wEN.build(rectCCW(sRD + rdHW, L, Y_SKIRT, Y_BASE), P('concrete'), FOUND, [
      { s: sEN(12.95), w: 1.00, y0: 72.35, y1: 73.60, cols: 1, rows: 1, style: 'basement', frosted: true, glassCol: FROST_COOL },
      { s: sEN(9.70), w: 1.85, y0: 72.55, y1: 73.90, cols: 2, rows: 2, rowFrac: [0.38, 0.62], style: 'basement', frosted: true, glassCol: FROST_B2 },
      { s: sEN(5.00), w: 1.85, y0: 72.65, y1: 73.90, cols: 2, rows: 2, style: 'basement', frosted: true, glassCol: FROST_B3 },
    ]);
    // Thin dark metal drip flashing along Y_BASE (t = 2.80..15.17)
    g.set(P('concrete'), [54, 52, 48]);
    lbox(T_1925_N, T_SE, E_E25 - 0.01, E_E25 + 0.03, Y_BASE - 0.02, Y_BASE + 0.02, true);

    // Narrow raised mossy concrete apron/curb (~0.85 m wide, ~0.08..0.14 m above grade) along e = 13.40..14.25
    const yApron = (t: number) => tat(t, E_E25) + 0.08;
    {
      const tA0 = T_1925_N, tA1 = 13.95, eA0 = E_E25 - 0.02, eA1 = E_E25 + 0.85, nSeg = 8;
      const nE = toN(0, 1, 0);
      for (let i = 0; i < nSeg; i++) {
        const ta = tA0 + ((tA1 - tA0) * i) / nSeg, tb = tA0 + ((tA1 - tA0) * (i + 1)) / nSeg;
        const ya = yApron(ta), yb = yApron(tb), dt = tb - ta, dy = yb - ya;
        const yBa = tat(ta, eA1) - 0.35, yBb = tat(tb, eA1) - 0.35;
        const p0 = toV(ta, eA0, ya), p1 = toV(tb, eA0, yb), p2 = toV(tb, eA1, yb), p3 = toV(ta, eA1, ya);
        g.set(P('concrete'), MOSS_CONC);
        g.quad(p0, p1, p2, p3, toN(-dy, 0, dt), [0, 0, dt, 0, dt, 0.87, 0, 0.87]);
        col.quad(p0, p1, p2, p3);
        g.set(P('concrete'), MOSS_CURB);
        g.quad(toV(ta, eA1, yBa), toV(tb, eA1, yBb), p2, p3, nE, [0, 0, dt, 0, dt, yb - yBb, 0, ya - yBa]);
      }
      // North end cap at t = 2.80 (0.02 m clear of east 8-riser stair at t = 2.78)
      const yN0 = yApron(tA0), yNB = tat(tA0, eA1) - 0.35;
      g.set(P('concrete'), MOSS_CURB);
      g.quad(toV(tA0, eA0, yNB), toV(tA0, eA1, yNB), toV(tA0, eA1, yN0), toV(tA0, eA0, yN0),
        toN(-1, 0, 0), [0, 0, 0.87, 0, 0.87, yN0 - yNB, 0, yN0 - yNB]);
      // Small south-end lip closing e = 14.15..14.25 at t = 13.95 (where D4 curb stops at 14.15)
      const yS0 = yApron(tA1), ySB = tat(tA1, eA1) - 0.35;
      g.quad(toV(tA1, 14.15, ySB), toV(tA1, eA1, ySB), toV(tA1, eA1, yS0), toV(tA1, 14.15, yS0),
        toN(1, 0, 0), [0, 0, 0.10, 0, 0.10, yS0 - ySB, 0, yS0 - ySB]);
    }

    // Beige mechanical cabinet on short dark legs + dark square wall niche above + 2 yellow steel bollards
    // (t = 11.00..12.00, e = 13.40..13.92, p6_d4_gas_meters_g2.0.jpg)
    {
      const yCab = yApron(11.50);
      for (const lt of [11.18, 11.82]) {
        for (const le of [E_E25 + 0.08, E_E25 + 0.34]) {
          k.box(0.045, 0.24, 0.045, { p: [le, yCab + 0.06, lt], c: '#383a3d', m: 0.5, g: 0.55 });
        }
      }
      k.rbox(0.38, 0.62, 0.76, 0.018, { p: [E_E25 + 0.21, yCab + 0.49, 11.50], c: '#b8b09c', m: 0.25, g: 0.60 });
      k.box(0.36, 0.52, 0.14, { p: [E_E25 + 0.21, yCab + 0.48, 11.80], c: '#3c3d3b', m: 0.35, g: 0.62 });
      k.box(0.012, 0.10, 0.08, { p: [E_E25 + 0.402, yCab + 0.64, 11.42], c: '#e0dfd9', g: 0.6 });
      // Small dark square wall niche above cabinet + thin conduit dropping into cabinet
      k.box(0.03, 0.26, 0.24, { p: [E_E25 + 0.01, 73.48, 11.68], c: '#1b1d1f', g: 0.85 });
      k.cyl(0.018, 0.018, 0.56, { p: [E_E25 + 0.06, 73.18, 11.68], c: '#3c3e40', m: 0.45, g: 0.55 }, 6);
      // 2 bright-yellow steel bollards with square baseplates seated on the apron
      for (const bt of [11.05, 11.95]) {
        const yb = yApron(bt);
        k.box(0.20, 0.032, 0.20, { p: [E_E25 + 0.45, yb + 0.004, bt], c: '#c8b238', m: 0.4, g: 0.48 });
        k.cyl(0.062, 0.062, 0.96, { p: [E_E25 + 0.45, yb + 0.48, bt], c: '#e0be30', m: 0.32, g: 0.42 }, 10);
        k.sph(0.062, { p: [E_E25 + 0.45, yb + 0.96, bt], s: [1, 0.45, 1], c: '#e0be30', m: 0.32, g: 0.42 }, 10);
      }
      cbox(10.96, 12.04, E_E25, E_E25 + 0.54, yCab - 0.35, yCab + 1.00);
    }

    // Generic towing sign on FOUND wall between B2 (8.775) and exhaust hood (7.53), no real business name
    k.box(0.012, 0.40, 0.56, { p: [E_E25 + 0.007, 73.42, 8.36], c: '#d8dbe0', m: 0.35, g: 0.5 });
    decal(parkSignTex('tow'), 0.54, 0.38, E_E25 + 0.016, 73.42, 8.36, Math.PI / 2, { rough: 0.88, metal: 0 });

    // Curved galvanized exhaust hood (t = 6.67..7.53, ctr 7.10), head tight against Y_BASE = 74.02
    k.box(0.05, 1.04, 0.86, { p: [E_E25 + 0.02, 73.40, 7.10], c: '#1f2022', g: 0.72 });
    k.cyl(0.28, 0.28, 0.68, { p: [E_E25 + 0.06, 73.60, 7.10], r: [Math.PI / 2, 0, 0], c: '#9fa4a8', m: 0.78, g: 0.36 }, 12);
    k.box(0.32, 0.34, 0.68, { p: [E_E25 + 0.16, 73.43, 7.10], c: '#969b9f', m: 0.76, g: 0.38 });

    // Beige electrical box + vertical conduit at t = 8.05 (0.50 m clear of F1 mid window 6.65..7.55)
    // rising to weatherhead at exact (e = 13.44, y = 77.15, t = 8.05) (Part 4 Wire 1 anchor)
    // + thin horizontal dark conduit running north to t = 2.80 at y = 77.05 (Part 3 handoff).
    k.box(0.24, 0.62, 0.48, { p: [E_E25 + 0.12, 74.33, 7.90], c: '#c4bba4', m: 0.2, g: 0.58 });
    k.box(0.18, 0.12, 0.12, { p: [E_E25 + 0.09, 74.69, 8.05], c: '#c4bba4', m: 0.2, g: 0.58 });
    k.cyl(0.022, 0.022, 0.30, { p: [E_E25 + 0.04, 73.88, 7.90], c: '#6e7276', m: 0.6, g: 0.48 }, 6);
    k.cyl(0.022, 0.022, 77.15 - 74.72, { p: [13.44, (74.72 + 77.15) / 2, 8.05], c: '#454340', m: 0.6, g: 0.5 }, 6);
    // Weatherhead & service-drop bracket at exact (e = 13.44, y = 77.15, t = 8.05)
    k.box(0.09, 0.08, 0.09, { p: [13.44, 77.15, 8.05], c: '#7a7f84', m: 0.65, g: 0.45 });
    k.box(0.06, 0.05, 0.16, { p: [13.43, 77.18, 8.10], c: '#666a6e', m: 0.6, g: 0.48 });
    // Horizontal dark conduit t = 8.05 -> 2.80 at (e = 13.424, y = 77.05), exact handoff to Part 3 across neck
    k.cyl(0.015, 0.015, 8.05 - T_1925_N, {
      p: [E_E25 + 0.024, 77.05, (8.05 + T_1925_N) / 2], r: [Math.PI / 2, 0, 0], c: '#3b3834', m: 0.55, g: 0.52,
    }, 6);
    for (const st of [3.80, 5.60, 7.20]) {
      k.box(0.04, 0.045, 0.025, { p: [E_E25 + 0.02, 77.05, st], c: '#3b3834', m: 0.55, g: 0.52 });
    }

    // Twin gray gas meters + galvanized pipe manifold (t = 3.05..3.85, e = 13.42..13.82)
    // + 2 dark-gray/black steel bollards at (3.15, 14.35) and (3.85, 14.35), clear of east stair (t <= 2.78)
    {
      const yGM = yApron(3.45);
      const galv = { c: '#9aa0a6', m: 0.72, g: 0.38 };
      const mCol = { c: '#8b9196', m: 0.45, g: 0.48 };
      // Vertical risers + horizontal manifold header + wall-entry stubs
      for (const rt of [3.08, 3.82]) {
        k.cyl(0.024, 0.024, 1.00, { p: [13.56, yGM + 0.38, rt], ...galv }, 8);
      }
      k.cyl(0.024, 0.024, 0.78, { p: [13.56, yGM + 0.86, 3.45], r: [Math.PI / 2, 0, 0], ...galv }, 8);
      k.cyl(0.020, 0.020, 0.76, { p: [13.50, yGM + 0.74, 3.45], r: [Math.PI / 2, 0, 0], ...galv }, 8);
      for (const mt of [3.26, 3.64]) {
        // Diaphragm meter body, top flange, east-facing dial index, dual top swivels & regulator
        k.rbox(0.24, 0.38, 0.24, 0.03, { p: [13.64, yGM + 0.42, mt], ...mCol });
        k.box(0.26, 0.05, 0.26, { p: [13.64, yGM + 0.62, mt], ...mCol });
        k.box(0.03, 0.09, 0.13, { p: [13.765, yGM + 0.50, mt], c: '#cfd3d6', m: 0.2, g: 0.3 });
        k.cyl(0.018, 0.018, 0.24, { p: [13.60, yGM + 0.75, mt - 0.07], ...galv }, 6);
        k.cyl(0.018, 0.018, 0.24, { p: [13.60, yGM + 0.75, mt + 0.07], ...galv }, 6);
        k.cyl(0.020, 0.020, 0.18, { p: [13.49, yGM + 0.78, mt], r: [0, 0, Math.PI / 2], ...galv }, 6);
        k.cyl(0.062, 0.062, 0.055, { p: [13.58, yGM + 0.70, mt - 0.13], r: [0, 0, Math.PI / 2], c: '#7a8086', m: 0.6, g: 0.45 }, 10);
      }
      cbox(3.04, 3.86, E_E25, 13.82, yGM - 0.30, yGM + 0.90);
      for (const bt of [3.15, 3.85]) {
        const yb = tat(bt, 14.35);
        k.cyl(0.075, 0.075, 1.15, { p: [14.35, yb + 0.425, bt], c: '#26292d', m: 0.45, g: 0.48 }, 10);
        k.sph(0.075, { p: [14.35, yb + 1.00, bt], s: [1, 0.35, 1], c: '#26292d', m: 0.45, g: 0.48 }, 10);
        cbox(bt - 0.085, bt + 0.085, 14.35 - 0.085, 14.35 + 0.085, yb - 0.25, yb + 1.00);
      }
    }

    // Upper brick wall: stairwell eave Y_EAVE_E_STAIR = 81.31 + 5-segment stepped parapet (§3.4)
    const parSegs: readonly [number, number, number][] = [
      [T_1925_N, 3.30, 83.26],  // coping 83.35
      [3.30, 4.05, 83.66],      // coping 83.75
      [4.05, 10.45, 83.99],     // coping 84.08
      [10.45, 11.15, 83.66],    // coping 83.75
      [11.15, T_STAIR_N, 83.26],// coping 83.35
    ];
    const outEN: Pt[] = [[0, Y_BASE], [L, Y_BASE]];
    for (const [ta, tb, yb] of parSegs) {
      outEN.push([sEN(ta), yb], [sEN(tb), yb]);
    }
    outEN.push([sEN(T_STAIR_N), Y_EAVE_E_STAIR], [0, Y_EAVE_E_STAIR]);

    const sSW = sEN(13.35);
    wEN.build(outEN, P('brickold'), BRICK_25, [
      // Recessed stairwell: 3 stacked 3-part landing windows (fine leaded-glass cames on F2/F3)
      { s: sSW, w: 2.55, y0: 74.20, y1: 76.30, colFrac: [0.24, 0.52, 0.24], rows: 1, style: 'rear', lintel: 'flush' },
      { s: sSW, w: 2.55, y0: 76.85, y1: 79.10, colFrac: [0.24, 0.52, 0.24], transom: 78.40, rows: 1, fineGrid: [2, 4], cameCol: CAME_GRAY, cameW: 0.012, style: 'rear', lintel: 'flush' },
      { s: sSW, w: 2.55, y0: 79.65, y1: 80.95, colFrac: [0.24, 0.52, 0.24], rows: 1, fineGrid: [2, 3], cameCol: CAME_GRAY, cameW: 0.012, style: 'rear', lintel: 'flush' },
      // North section F1 (3 singles, S->N)
      { s: sEN(10.05), w: 1.15, y0: 74.95, y1: 76.60, cols: 1, rows: 1, transomFrac: 0.28, transomH: 0.046, blind: true, style: 'rear', lintel: 'flush' },
      { s: sEN(7.10), w: 0.90, y0: 75.20, y1: 76.45, cols: 1, rows: 1, transomFrac: 0.32, transomH: 0.044, style: 'rear', lintel: 'flush' },
      { s: sEN(4.55), w: 0.90, y0: 75.00, y1: 76.50, cols: 1, rows: 1, transomFrac: 0.28, transomH: 0.044, style: 'rear', lintel: 'flush' },
      // North section F2 (1-1-2, matching 2025; Col 1 at 9.95 slightly north of F1 10.05)
      { s: sEN(9.95), w: 1.15, y0: 78.05, y1: 79.75, cols: 1, rows: 1, transomFrac: 0.34, transomH: 0.048, style: 'rear', lintel: 'flush' },
      { s: sEN(7.20), w: 0.88, y0: 78.05, y1: 79.75, cols: 1, rows: 1, transomFrac: 0.28, transomH: 0.046, style: 'rear', lintel: 'flush' },
      { s: sEN(4.85), w: 1.65, y0: 78.05, y1: 79.75, cols: 2, rows: 1, transomFrac: 0.28, transomH: 0.046, style: 'rear', lintel: 'flush' },
      // North section F3 (1-1-2)
      { s: sEN(9.95), w: 1.15, y0: 81.00, y1: 82.45, cols: 1, rows: 1, transomFrac: 0.34, transomH: 0.048, style: 'rear', lintel: 'flush' },
      { s: sEN(7.20), w: 0.88, y0: 81.00, y1: 82.45, cols: 1, rows: 1, transomFrac: 0.28, transomH: 0.046, style: 'rear', lintel: 'flush' },
      { s: sEN(4.85), w: 1.65, y0: 81.00, y1: 82.45, cols: 2, rows: 1, transomFrac: 0.28, transomH: 0.046, style: 'rear', lintel: 'flush' },
    ]);
    // Extra quarter-point vertical leaded cames in the wider 0.52 center pane of F2/F3 stairwell windows (4 cols across)
    g.set(P('concrete'), CAME_GRAY);
    const swQ = 0.25 * 0.52 * 2.55;
    for (const [ya, yb] of [[76.85, 79.10], [79.65, 80.95]] as const) {
      for (const sg of [-1, 1]) wEN.bar(sSW + sg * swQ, ya, 0.012, yb - ya - 0.02, -0.153, 0.024);
    }
    // Tiny light-gray rectangular vents above Col 1 (t = 9.95) F2/F3 + small dark square opening (p6_1925_east_upper)
    for (const vy of [80.02, 82.72]) {
      k.box(0.03, 0.13, 0.18, { p: [E_E25 + 0.014, vy, 9.95], c: '#b8bcb8', m: 0.25, g: 0.6 });
      k.box(0.015, 0.055, 0.13, { p: [E_E25 + 0.026, vy, 9.95], c: '#3a3d3f', g: 0.75 });
    }
    k.box(0.02, 0.15, 0.15, { p: [E_E25 + 0.008, 82.40, 8.45], c: '#1d1b19', g: 0.9 });

    // 5-segment stepped parapet back face (e = 13.12, behind F3 glass at 13.20), vertical step risers,
    // and thin dark weathered HOOD_D coping (0.09 m tall). Zero z-fighting with wEN or t=11.60 cheek tri!
    const eParIn = E_E25 - 0.28; // 13.12 (NE_hip ends at 13.15, tucking 0.03 m inside)
    const wParBack = new Wall(g, T_1925_N, eParIn, T_STAIR_N, eParIn); // faces -e (west), s = t - 2.80
    const outPB: Pt[] = [[0, 81.75], [T_STAIR_N - T_1925_N, 81.75]];
    for (let i = parSegs.length - 1; i >= 0; i--) {
      const [ta, tb, yb] = parSegs[i];
      outPB.push([tb - T_1925_N, yb], [ta - T_1925_N, yb]);
    }
    g.set(P('brickold'), BRICK_25);
    wParBack.face(outPB, [], 0);
    const parRisers: readonly [number, number, number, number][] = [
      [T_1925_N, 81.75, 83.26, -1],
      [3.30, 83.26, 83.66, -1],
      [4.05, 83.66, 83.99, -1],
      [10.45, 83.66, 83.99, 1],
      [11.15, 83.26, 83.66, 1],
      [T_STAIR_N, Y_EAVE_C, 83.26, 1], // 81.31..81.85 is closed by the §4.3 stairwell cheek triangle
    ];
    for (const [tr, y0, y1, nt] of parRisers) {
      g.quad(toV(tr, eParIn, y0), toV(tr, E_E25, y0), toV(tr, E_E25, y1), toV(tr, eParIn, y1),
        toN(nt, 0, 0), [0, 0, 0.28, 0, 0.28, y1 - y0, 0, y1 - y0]);
    }
    g.set(P('concrete'), HOOD_D);
    for (let i = 0; i < parSegs.length; i++) {
      const [ta, tb, yb] = parSegs[i];
      const c0 = i <= 2 ? ta - 0.02 : ta;
      const c1 = i >= 2 ? tb + 0.02 : tb;
      lbox(c0, c1, eParIn - 0.03, E_E25 + 0.04, yb, yb + 0.09, true);
      cbox(ta, tb, eParIn, E_E25, Y_EAVE_C, yb + 0.09);
    }
  }

  // =========================================================================
  // 2d & 2e. 1925 North porch (t = 0..2.80, e = 0..7.25) & North wall (t = 2.80)
  // =========================================================================
  {
    /** North-facing wall-flush COPPER_DS downspout whose tapered leader head stays strictly north of tWall. */
    const flushNorthDownspout = (tWall: number, e: number, y0: number, yHead: number, yTop?: number, elbowDt = 0) => {
      const tc = tWall - 0.07;
      g.set(P('concrete'), COPPER_DS);
      lbox(tc - 0.048, tc + 0.048, e - 0.048, e + 0.048, y0, yHead - 0.24);
      for (const sy of [y0 + 0.65, (y0 + yHead) * 0.5, yHead - 0.65]) {
        if (sy > y0 + 0.15 && sy < yHead - 0.30) {
          lbox(tc - 0.056, tWall - 0.002, e - 0.06, e + 0.06, sy, sy + 0.03, true);
        }
      }
      const yB = yHead - 0.28, yT = yHead - 0.06, tBack = tWall - 0.006;
      const cB = [
        toV(tWall - 0.13, e - 0.065, yB), toV(tBack, e - 0.065, yB),
        toV(tBack, e + 0.065, yB), toV(tWall - 0.13, e + 0.065, yB),
      ];
      const cT = [
        toV(tWall - 0.22, e - 0.12, yT), toV(tBack, e - 0.12, yT),
        toV(tBack, e + 0.12, yT), toV(tWall - 0.22, e + 0.12, yT),
      ];
      const ns: V3[] = [toN(0, -1, -0.25), toN(1, 0, 0), toN(0, 1, -0.25), toN(-1, 0, -0.40)];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        g.quad(cB[i], cB[j], cT[j], cT[i], ns[i], [0, 0, 0.24, 0, 0.24, 0.22, 0, 0.22]);
      }
      lbox(tWall - 0.23, tWall - 0.004, e - 0.13, e + 0.13, yT, yHead, true);
      if (yTop !== undefined && yTop > yHead + 0.04) {
        g.beam(toV(tc, e, yHead - 0.02), toV(tc + elbowDt, e, yTop), 0.082);
      }
    };

    // --- 2d. 1-story north porch (flush with e = 0.00, width 7.25 m, deck Y_NPORCH = 77.70) ---
    const npW = E_NP_E - E_NP, npD = T_1925_N - T_NP; // 7.25, 2.80
    const yFD0 = Y_N_TERR, yLeafTop = 76.41, yFD1 = 77.02, fdH = yFD1 - yFD0; // 2.13 m (7'-0") leaf + 0.61 m transom
    const eFD0 = 1.82, eFD1 = 5.42, eFDMid = 3.62; // symmetric 1.82 m W / 1.83 m E piers
    const sFD0 = E_NP_E - eFD1, sFD1 = E_NP_E - eFD0; // 1.83 .. 5.43
    const fdHole = rectCW(sFD0, sFD1, yFD0, yFD1);

    const npN = new Wall(g, T_NP, E_NP_E, T_NP, E_NP); // faces north (-t), s = 7.25 - e
    npN.build(rectCCW(0, npW, Y_SKIRT, Y_BASE), P('concrete'), FOUND, []);
    g.set(P('brickold'), BRICK_25);
    npN.face(rectCCW(0, npW, Y_BASE, Y_NPORCH), [fdHole], 0);
    g.set(P('concrete'), STONE_D);
    npN.band(fdHole, -0.15, 0, 1, true);

    // Centered 3-bay 2x3-lite French doors (D5): 106 W (2.42), 105 C fixed (3.62), 104 E (4.82)
    g.set(P('concrete'), FRAME);
    npN.bar((sFD0 + sFD1) / 2, yFD1 - 0.03, sFD1 - sFD0, 0.03, -0.075, 0.11);
    npN.bar((sFD0 + sFD1) / 2, yFD0, sFD1 - sFD0, 0.016, -0.075, 0.145); // low dark threshold
    for (const ms of [sFD0 + 0.03, sFD1 - 0.03]) npN.bar(ms, yFD0, 0.06, fdH - 0.03, -0.075, 0.10);
    for (const me of [3.02, 4.22]) npN.bar(E_NP_E - me, yFD0, 0.12, fdH - 0.03, -0.075, 0.11);

    const OAK_PANEL: V3 = [114, 74, 38]; // smooth flat stained-oak panel (P('concrete') avoids coarse plank grooves)
    const fdBW = 1.08, stW = 0.10, gw = fdBW - 2 * stW; // 0.88 m
    const yG0 = 74.84, yG1 = 76.27, gh = yG1 - yG0;
    const yDrip0 = yLeafTop - 0.02, yDrip1 = yLeafTop + 0.03; // 76.39..76.44
    for (const be of [4.82, 3.62, 2.42]) {
      const bs = E_NP_E - be;
      // Smooth flat recessed bottom (74.38..74.74) & transom (76.52..76.90) stained-oak panels
      g.set(P('concrete'), OAK_PANEL);
      npN.bar(bs, yFD0 + 0.04, fdBW - 0.06, 0.48, -0.11, 0.026);
      npN.bar(bs, yDrip1 + 0.04, fdBW - 0.06, yFD1 - yDrip1 - 0.10, -0.11, 0.026);
      // 2x3-lite recessed glass (consistent seed = 2 across all 3 bays)
      const ga = npN.pt(bs - gw / 2, -0.12), gb = npN.pt(bs + gw / 2, -0.12);
      g.set(GLASS, WOOD_DOOR, gw, gh, 2);
      g.wall(ga[0], ga[1], gb[0], gb[1], yG0, yG1, npN.wn[0], npN.wn[2], yG0);
      // Warm-medium stained-oak door-leaf stiles, rails & 2x3 muntins
      g.set(P('concrete'), WOOD_DOOR);
      for (const sg of [-1, 1]) {
        npN.bar(bs + sg * (fdBW - stW) / 2, yFD0 + 0.016, stW, yDrip0 - (yFD0 + 0.016), -0.085, 0.045);
        npN.bar(bs + sg * (fdBW - stW) / 2, yDrip1, stW, (yFD1 - 0.03) - yDrip1, -0.085, 0.045);
      }
      for (const [ry0, rh] of [
        [yFD0 + 0.016, 0.095], [yG0 - 0.10, 0.10], [yG1, yDrip0 - yG1],
        [yDrip1, 0.09], [yFD1 - 0.12, 0.09],
      ] as const) {
        npN.bar(bs, ry0, gw, rh, -0.085, 0.045);
      }
      npN.bar(bs, yG0, 0.030, gh, -0.095, 0.030);
      for (const mr of [1, 2]) npN.bar(bs, yG0 + (gh * mr) / 3 - 0.015, gw, 0.030, -0.096, 0.028);
      // Dark horizontal drip bar separating the 7'-0" leaf from the solid transom
      g.set(P('concrete'), FRAME);
      npN.bar(bs, yDrip0, fdBW, yDrip1 - yDrip0, -0.068, 0.056);
    }
    // Inner-stile handles on operable outer bays 104 (E) & 106 (W); NO exterior hinges (inward-swinging)
    const hwC = { c: '#23201d', m: 0.68, g: 0.42 };
    for (const [he, le] of [[4.335, 4.365], [2.905, 2.875]] as const) {
      k.box(0.044, 0.16, 0.014, { p: [he, yFD0 + 0.98, T_NP + 0.056], ...hwC });
      k.box(0.088, 0.022, 0.038, { p: [le, yFD0 + 0.97, T_NP + 0.034], ...hwC });
    }

    // Toothed cast-stone side jambs with WIDE top quoin touching the stringcourse (77.02)
    g.set(P('concrete'), STONE);
    const nQ = 6, qh = fdH / nQ;
    for (let i = 0; i < nQ; i++) {
      const qw = (nQ - 1 - i) % 2 === 0 ? 0.22 : 0.13;
      const hQ = i === nQ - 1 ? qh : qh - 0.006;
      npN.bar(sFD0 - qw / 2, yFD0 + i * qh, qw, hQ, 0.02, 0.05);
      npN.bar(sFD1 + qw / 2, yFD0 + i * qh, qw, hQ, 0.02, 0.05);
    }
    // Continuous north-face stone stringcourse (77.02..77.16), stopping at E_NP to meet the west HOOD_D band cleanly
    lbox(T_NP - 0.055, T_NP + 0.005, E_NP, E_NP_E - 0.002, yFD1, yFD1 + 0.11, true);
    g.set(P('concrete'), STONE_D);
    lbox(T_NP - 0.062, T_NP + 0.005, E_NP, E_NP_E - 0.002, yFD1 + 0.11, yFD1 + 0.14, true);

    // North-face ornaments: 2 symmetric quatrefoil medallions, 6 roundWashers, center overflow spout,
    // center dark plaque ON the stringcourse, and 2 horizontal oval sconces above outer bays (NO 3rd sconce on E pier!)
    const npPlaque = bayPlaqueTex();
    const yMed = 77.65;
    g.set(P('concrete'), STONE);
    for (const me of [1.10, 6.15]) {
      npN.bar(E_NP_E - me, yMed - 0.24, 0.48, 0.48, 0.02, 0.05);
      decal(npPlaque, 0.46, 0.46, me, yMed, T_NP - 0.048, Math.PI, { bump: 0.05, rough: 0.88 });
    }
    for (const be of [0.50, 1.65, 2.95, 4.30, 5.60, 6.75]) {
      roundWasher(T_NP, be, yMed, -1, 0, 0.075);
    }
    // Small round overflow spout centered high on the parapet (above Y_NPORCH = 77.70, per rj9_porch_tight.png)
    k.cyl(0.065, 0.065, 0.022, { p: [eFDMid, 77.86, T_NP - 0.011], r: [Math.PI / 2, 0, 0], c: '#5c554a', m: 0.35, g: 0.68 }, 12);
    k.cyl(0.040, 0.044, 0.10, { p: [eFDMid, 77.86, T_NP - 0.05], r: [Math.PI / 2, 0, 0], c: '#484038', m: 0.55, g: 0.55 }, 12);
    k.cyl(0.028, 0.028, 0.012, { p: [eFDMid, 77.86, T_NP - 0.098], r: [Math.PI / 2, 0, 0], c: '#181614', g: 0.9 }, 10);
    // Center dark plaque centered directly ON the stringcourse
    k.box(0.36, 0.17, 0.068, { p: [eFDMid, yFD1 + 0.07, T_NP - 0.038], c: '#52524e', m: 0.28, g: 0.65 });
    // 2 horizontal oval bulkhead sconces above the outer bays (2.42 & 4.82)
    for (const le of [2.42, 4.82]) {
      k.sph(0.105, { p: [le, 77.27, T_NP - 0.016], s: [1.22, 0.68, 0.36], c: '#2a2622', m: 0.4, g: 0.55 }, 10);
      k.sph(0.088, { p: [le, 77.27, T_NP - 0.034], s: [1.16, 0.62, 0.52], c: '#f2e6c8', g: 0.24, e: 1.8 }, 10);
      for (const dy of [-0.022, 0.022]) {
        k.box(0.18, 0.010, 0.012, { p: [le, 77.27 + dy, T_NP - 0.076], c: '#2e2a26', m: 0.4, g: 0.55 });
      }
    }
    // NE COPPER_DS downspout just west of e = 7.25 (leader head e = 6.95..7.21, t = -0.23..-0.004; zero clip)
    flushNorthDownspout(T_NP, 7.08, Y_BF, 77.98);

    // North porch west face (e = 0.00, flush with 1925 W wall): paired window shifted south (t = 1.60),
    // ONE thin weathered dark HOOD_D band (no double-thick bright cream lintel), medallion + 2 washers
    const npWWall = new Wall(g, T_NP, E_NP, T_1925_N, E_NP); // faces west (-e), s = t
    npWWall.build(rectCCW(0, npD, Y_SKIRT, Y_BASE), P('concrete'), FOUND, []);
    npWWall.build(rectCCW(0, npD, Y_BASE, Y_NPORCH), P('brickold'), BRICK_25, [
      { s: 1.60, w: 1.36, y0: 74.85, y1: 76.98, cols: 2, transom: 76.22, style: 'quoin', stoneMullion: true, lintel: 'none' },
    ]);
    g.set(P('concrete'), HOOD_D);
    lbox(T_NP - 0.055, 2.52, E_NP - 0.055, E_NP, 77.02, 77.14, true);
    g.set(P('concrete'), STONE_D);
    npWWall.bar(1.40, yMed - 0.22, 0.44, 0.44, 0.02, 0.05);
    decal(npPlaque, 0.42, 0.42, E_NP - 0.048, yMed, 1.40, -Math.PI / 2, { bump: 0.05, rough: 0.88 });
    for (const bt of [0.82, 1.98]) roundWasher(bt, E_NP, yMed, 0, -1, 0.075);

    // SW brick pilaster/buttress (t = 2.52..3.00, e = -0.32..0.00) with crisp pointed gabled STONE_D cap
    {
      const pt0 = 2.52, pt1 = 3.00, ptm = 2.76, pe0 = -0.32, pe1 = 0.02;
      g.set(P('concrete'), FOUND);
      lbox(pt0, pt1, pe0, pe1, Y_SKIRT, Y_BASE);
      g.set(P('brickold'), BRICK_25);
      lbox(pt0, pt1, pe0, pe1, Y_BASE, 77.08);
      g.set(P('concrete'), STONE_D);
      lbox(pt0 - 0.03, pt1 + 0.03, pe0 - 0.03, pe1, 77.08, 77.14, true);
      const ct0 = pt0 - 0.02, ct1 = pt1 + 0.02, ce0 = pe0 - 0.02, yCB = 77.14, yCP = 77.52;
      const hwC = ptm - ct0, rise = yCP - yCB, sl = Math.hypot(hwC, rise), dep = pe1 - ce0;
      g.tri(toV(ct0, ce0, yCB), toV(ct1, ce0, yCB), toV(ptm, ce0, yCP), toN(0, -1, 0), [0, 0, hwC * 2, 0, hwC, rise]);
      g.quad(toV(ct0, ce0, yCB), toV(ptm, ce0, yCP), toV(ptm, pe1, yCP), toV(ct0, pe1, yCB),
        toN(-rise, 0, hwC), [0, 0, sl, 0, sl, dep, 0, dep]);
      g.quad(toV(ptm, ce0, yCP), toV(ct1, ce0, yCB), toV(ct1, pe1, yCB), toV(ptm, pe1, yCP),
        toN(rise, 0, hwC), [0, 0, sl, 0, sl, dep, 0, dep]);
      // Crisp slightly-darker overhanging rake coping along both gable slopes (gb_west_neck_porch.png)
      g.set(P('concrete'), HOOD_D);
      const ch = 0.04, nN = toN(-rise, 0, hwC), nS = toN(rise, 0, hwC);
      const dtO = (rise / sl) * ch, dyO = (hwC / sl) * ch, ceO = ce0 - 0.02, depO = pe1 - ceO;
      const yPkO = yCP + ch * (sl / hwC);
      for (const [sg, tEdge, nTop] of [[-1, ct0 - 0.02, nN], [1, ct1 + 0.02, nS]] as const) {
        const yE = yCB - 0.02 * (rise / hwC);
        const aB = toV(tEdge, ceO, yE), bB = toV(ptm, ceO, yCP);
        const aT = toV(tEdge + sg * dtO, ceO, yE + dyO), bT = toV(ptm, ceO, yPkO);
        const aT2 = toV(tEdge + sg * dtO, pe1, yE + dyO), bT2 = toV(ptm, pe1, yPkO);
        const aB2 = toV(tEdge, pe1, yE);
        g.quad(aT, bT, bT2, aT2, nTop, [0, 0, sl, 0, sl, depO, 0, depO]);
        g.quad(aB, bB, bT, aT, toN(0, -1, 0), [0, 0, sl, 0, sl, ch, 0, ch]);
        g.quad(aB, aT, aT2, aB2, toN(sg * hwC, 0, -rise), [0, 0, ch, 0, ch, depO, 0, depO]);
      }
      cbox(pt0, pt1, pe0, E_NP, Y_SKIRT, 77.56);
    }

    // East face (e = 7.25): DO NOT emit a g face on t = 0..1.72, y = 73.92..76.00 (Part 3's dogtrot extra mesh owns it).
    // Place an inset solid shadow-caster backing strictly inside e = 6.95..7.18 to prevent breezeway light leaks.
    g.set(P('concrete'), CONC_68);
    lbox(T_NP + 0.02, T_1925_N - 0.02, 6.95, 7.18, Y_BF - 0.25, Y_BC + 0.25);

    // Upper-deck parapet (pTh = 0.24, coping 78.16) with 0.08 m dips above all 3 medallions (2 N, 1 W)
    const yNPPar = 78.08, yNPCop = 78.16, pTh = 0.24;
    const nBrick: readonly [number, number, number][] = [
      [E_NP, 0.65, yNPPar], [0.65, 1.55, yNPPar - 0.08], [1.55, 5.70, yNPPar],
      [5.70, 6.60, yNPPar - 0.08], [6.60, E_NP_E - 0.002, yNPPar],
    ];
    g.set(P('brickold'), BRICK_25);
    for (const [ea, eb, yt] of nBrick) lbox(T_NP, T_NP + pTh, ea, eb, Y_NPORCH, yt);
    // 1.5 cm-inset backing strip sealing the npN / parapet T-junction seam at y = Y_NPORCH (77.70)
    g.set(P('brickold'), BRICK_25D);
    lbox(T_NP + 0.015, T_NP + 0.08, E_NP + 0.02, E_NP_E - 0.02, Y_NPORCH - 0.06, Y_NPORCH + 0.06);
    // Non-overlapping stepped STONE_D coping (0.04 m lip overhang over each dip forms a crisp stone step)
    const nCop: readonly [number, number, number][] = [
      [E_NP - 0.03, 0.69, yNPPar], [0.65, 1.55, yNPPar - 0.08], [1.51, 5.74, yNPPar],
      [5.70, 6.60, yNPPar - 0.08], [6.56, E_NP_E - 0.002, yNPPar],
    ];
    g.set(P('concrete'), STONE_D);
    for (const [ea, eb, yt] of nCop) lbox(T_NP - 0.03, T_NP + pTh + 0.03, ea, eb, yt, yt + 0.08, true);

    const wBrick: readonly [number, number, number][] = [
      [T_NP + pTh, 0.95, yNPPar], [0.95, 1.85, yNPPar - 0.08], [1.85, T_1925_N, yNPPar],
    ];
    g.set(P('brickold'), BRICK_25);
    for (const [ta, tb, yt] of wBrick) lbox(ta, tb, E_NP, E_NP + pTh, Y_NPORCH, yt);
    const wCop: readonly [number, number, number][] = [
      [T_NP + pTh + 0.03, 0.99, yNPPar], [0.95, 1.85, yNPPar - 0.08], [1.81, T_1925_N - 0.002, yNPPar],
    ];
    g.set(P('concrete'), STONE_D);
    for (const [ta, tb, yt] of wCop) lbox(ta, tb, E_NP - 0.03, E_NP + pTh + 0.03, yt, yt + 0.08, true);

    // Recessed concrete upper deck (flatRect collide=false so cbox is the sole top collider at Y_NPORCH = 77.70)
    g.set(P('concrete'), CONC_D);
    flatRect(T_NP + pTh, T_1925_N, E_NP + pTh, E_NP_E, Y_NPORCH, 1, false);
    cbox(T_NP, T_1925_N, E_NP, E_NP_E, Y_SKIRT, Y_NPORCH);
    cbox(T_NP, T_NP + pTh, E_NP, E_NP_E, Y_NPORCH, yNPCop);
    cbox(T_NP + pTh, T_1925_N, E_NP, E_NP + pTh, Y_NPORCH, yNPCop);

    // Black metal picket railing: shared y0 = 78.08 (seats posts in dips), botRailY = 78.28, yTop = 79.08
    // North leg: 6 bays -> posts at e = 0.12, 1.303, 2.487, 3.67, 4.853, 6.037, 7.22.
    // West leg: 2 bays, skipStartPost: true (zero duplicate NW corner post).
    railing(0.12, 0.12, 0.12, 7.22, 78.08, 1.00, FRAME, {
      bays: 6, botRailY: 78.28, picketStep: 0.15, picketW: 0.016, postW: 0.044, collide: true,
    });
    railing(0.12, 0.12, 2.78, 0.12, 78.08, 1.00, FRAME, {
      bays: 2, botRailY: 78.28, picketStep: 0.15, picketW: 0.016, postW: 0.044, skipStartPost: true, collide: true,
    });
    // Festoon string lights draped cleanly between actual north-railing post tops (0.12 -> 3.67 -> 7.22)
    g.set(P('concrete'), FRAME);
    for (const [ea, eb] of [[0.12, 3.67], [3.67, 7.22]] as const) {
      const ns = 8;
      for (let i = 0; i < ns; i++) {
        const f0 = i / ns, f1 = (i + 1) / ns;
        const y0s = 79.06 - 0.24 * 4 * f0 * (1 - f0), y1s = 79.06 - 0.24 * 4 * f1 * (1 - f1);
        const e0s = ea + (eb - ea) * f0, e1s = ea + (eb - ea) * f1;
        g.beam(toV(0.12, e0s, y0s), toV(0.12, e1s, y1s), 0.010);
        if (i > 0) k.sph(0.028, { p: [e0s, y0s - 0.032, 0.12], c: '#ffebb8', g: 0.25, e: 2.2 }, 7);
      }
    }

    // --- 2e. 1925 North wall (t = 2.80, top Y_EAVE_N = 81.85, notched to 80.95 on e = 5.35..7.25) ---
    const eND = 6.30, ndW = 1.90, ndhw = ndW / 2; // N-E dormer e = 5.35..7.25 (flush with E_NP_E, NO east gutter stub!)
    const sND1 = E_NP_E - (eND - ndhw); // 1.90
    const wN = new Wall(g, T_1925_N, E_NP_E, T_1925_N, E_NP); // faces north (-t), s = 7.25 - e
    const outN: Pt[] = [
      [0, Y_NPORCH - 0.12], [E_NP_E, Y_NPORCH - 0.12], [E_NP_E, Y_EAVE_N],
      [sND1, Y_EAVE_N], [sND1, Y_EAVE_N - 0.90], [0, Y_EAVE_N - 0.90],
    ];
    wN.build(outN, P('brickold'), BRICK_25, [
      // Two 6-over-1 single double-hung F2 windows (no center vertical mullion, flush brick soldier lintel)
      { s: E_NP_E - eND, w: 0.92, y0: 78.10, y1: 79.80, cols: 1, rows: 2, upperFineGrid: [3, 2], style: 'rear', lintel: 'flush' },
      { s: E_NP_E - 2.18, w: 0.92, y0: 78.10, y1: 79.80, cols: 1, rows: 2, upperFineGrid: [3, 2], style: 'rear', lintel: 'flush' },
    ]);
    // Interior shadow-caster behind wN (clear of wN F2 reveals at t <= 3.00 and NW-gable west windows at t >= 4.03)
    g.set(P('concrete'), CONC_68);
    lbox(3.40, 3.50, 0.30, 7.20, 77.50, 81.50);
    // Single east F3 45.0-deg wall dormer (e = 5.35..7.25, yPk = 83.59, yRidge = 83.45, meets y_NN at t = 4.30)
    wallDormer(eND, T_1925_N, 5.00, -1, Y_EAVE_N, ndW, 't', 0.92);

    // Close t = 2.80, e = 7.25..13.12 from below Y_NECK_ROOF (81.84) to Y_EAVE_N (81.85);
    // e = 13.12..13.40 is closed by the stepped parapet's north riser (81.75..83.26). Far above bwS (73.92..76.00).
    new Wall(g, T_1925_N, E_E25 - 0.28, T_1925_N, E_NP_E).build(
      rectCCW(0, (E_E25 - 0.28) - E_NP_E, Y_NECK_ROOF - 0.14, Y_EAVE_N), P('brickold'), BRICK_25, [],
    );

    // NW COPPER_DS downspout on wN (kicking north into the eave gutter at t = 2.47, y = 81.48) + thin pipe W of dormer
    flushNorthDownspout(T_1925_N, 0.56, Y_NPORCH, 81.24, 81.48, -0.26);
    g.set(P('concrete'), FRAME);
    lbox(T_1925_N - 0.06, T_1925_N - 0.015, 5.18, 5.225, Y_NPORCH, 81.49);
  }

  // =========================================================================
  // 2f. 1925 Watertight 23-face slate roof, closures, north chimney & colliders
  // =========================================================================
  {
    // Exact plane equations & intersection vertices (align_spec §4.1)
    const E_RIDGE = 5.00, E_HIP_E = 13.15;
    const E_NW_IN = 0.36, E_SW_G_IN = 1.15, E_SE_IN = 14.28; // inner gable-parapet faces

    const pN = (Y_RIDGE_NW - Y_EAVE_N) / (T_NW_MID - T_1925_N); // 1.06818 (46.89 deg)
    const pS = (Y_RIDGE_SE - Y_EAVE_C) / (T_1925_S - T_SE_MID); // 1.12172 (48.28 deg)
    const pW = (Y_RIDGE_C - Y_EAVE_C) / E_RIDGE;                // 1.10400 (47.83 deg)
    const pE = (Y_RIDGE_C - Y_EAVE_E_STAIR) / (E_E25 - E_RIDGE);// 0.72143 (35.81 deg)

    const E_HIP = E_HIP_E - (T_NW_MID - T_1925_N);              // 8.7500
    const T_CN = T_1925_N + (Y_RIDGE_C - Y_EAVE_N) / pN;        // 7.9677
    const T_CS = T_1925_S - (Y_RIDGE_C - Y_EAVE_C) / pS;        // 18.6290
    const E_NW_W = (Y_RIDGE_NW - Y_EAVE_C) / pW;                // 4.2572
    const E_NW_E = E_RIDGE + (Y_RIDGE_C - Y_RIDGE_NW) / pE;     // 6.1366 (= E_SE_E)
    const E_SW_W = (Y_RIDGE_SW - Y_EAVE_C) / pW;                // 3.3580
    const E_CE_8185 = E_RIDGE + (Y_RIDGE_C - Y_EAVE_C) / pE;    // 12.6515
    const T_NWV_IN = T_NG - (pW / pN) * E_NW_IN;                // 11.2279
    const Y_NWV_IN = Y_EAVE_C + pW * E_NW_IN;                   // 82.2474
    const T_SWV_IN = T_SG_SH + (pW / pS) * E_SW_G_IN;           // 18.0718
    const Y_SWV_IN = Y_EAVE_C + pW * E_SW_G_IN;                 // 83.1196
    const Y_CW_085 = Y_EAVE_C + pW * E_SG;                      // 82.7884

    const yNN = (t: number) => Y_EAVE_N + pN * (t - T_1925_N);
    const ySS = (t: number) => Y_EAVE_C + pS * (T_1925_S - t);
    const yCW = (e: number) => Y_EAVE_C + pW * e;

    // All 23 exact strictly-convex planar roof faces (align_spec §4.2, CCW in (t, e), total 2D area = 273.1009 m²).
    // For the 6 faces whose outer eave crosses a wall-dormer's 0.18 m-deep window reveal (y = 81.12..82.56),
    // we emit the full un-notched face into `col` (exact 273.1009 m²) and notch ONLY the visual `g` polygon by
    // 0.22 m depth × 1.08 m width (c ± 0.54, strictly behind the 0.18 m glass and strictly inside each dormer's
    // 0.26 m brick front parapet & side cheeks, with shared split vertices across E_NW_E and E_SW_W so 0 T-junctions)
    // so slate never slices horizontally across any of the 6 recessed dormer windows.
    const dIn = 0.22, dHW = 0.54;
    const tNIn = T_1925_N + dIn, tSIn = T_1925_S - dIn;
    const emitColPoly = (pts: V3[]) => {
      const W = pts.map(p => toV(p[0], p[1], p[2]));
      for (let i = 1; i + 1 < W.length; i++) {
        const A = W[0], B = W[i], C = W[i + 1];
        const cy = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]);
        if (cy >= 0) col.tri(A, B, C); else col.tri(A, C, B);
      }
    };
    const emitNotchedVis = (ring: Pt[], yOf: (t: number, e: number) => number) => {
      const v2 = ring.map(([t, e]) => new THREE.Vector2(t, e));
      for (const [i, j, m] of THREE.ShapeUtils.triangulateShape(v2, [])) {
        const a = ring[i], b = ring[j], c = ring[m];
        roofPoly([[a[0], a[1], yOf(a[0], a[1])], [b[0], b[1], yOf(b[0], b[1])], [c[0], c[1], yOf(c[0], c[1])]], false);
      }
    };

    const roofFaces: readonly { name: string; pts: V3[]; vis?: Pt[]; yOf?: (t: number, e: number) => number }[] = [
      { name: 'NN_W', pts: [[T_1925_N, E_NW_IN, Y_EAVE_N], [T_NW_MID, E_NW_IN, Y_RIDGE_NW], [T_NW_MID, E_NW_W, Y_RIDGE_NW], [T_1925_N, E_NW_W, Y_EAVE_N]] },
      {
        name: 'NN_M',
        pts: [[T_1925_N, E_NW_W, Y_EAVE_N], [T_NW_MID, E_NW_W, Y_RIDGE_NW], [T_NW_MID, E_NW_E, Y_RIDGE_NW], [T_1925_N, E_NW_E, Y_EAVE_N]],
        vis: [[T_1925_N, E_NW_W], [T_NW_MID, E_NW_W], [T_NW_MID, E_NW_E], [tNIn, E_NW_E], [tNIn, 6.30 - dHW], [T_1925_N, 6.30 - dHW]],
        yOf: t => yNN(t),
      },
      {
        name: 'NN_E',
        pts: [[T_1925_N, E_NW_E, Y_EAVE_N], [T_NW_MID, E_NW_E, Y_RIDGE_NW], [T_NW_MID, E_HIP, Y_RIDGE_NW], [T_1925_N, E_HIP_E, Y_EAVE_N]],
        vis: [[tNIn, E_NW_E], [T_NW_MID, E_NW_E], [T_NW_MID, E_HIP], [T_1925_N, E_HIP_E], [T_1925_N, 6.30 + dHW], [tNIn, 6.30 + dHW]],
        yOf: t => yNN(t),
      },
      { name: 'NN_peak', pts: [[T_NW_MID, E_NW_W, Y_RIDGE_NW], [T_CN, E_RIDGE, Y_RIDGE_C], [T_NW_MID, E_NW_E, Y_RIDGE_NW]] },
      { name: 'NE_hip', pts: [[T_1925_N, E_HIP_E, Y_EAVE_N], [T_NW_MID, E_HIP, Y_RIDGE_NW], [T_NG, E_HIP_E, Y_EAVE_N]] },
      { name: 'NS_W', pts: [[T_NW_MID, E_NW_IN, Y_RIDGE_NW], [T_NWV_IN, E_NW_IN, Y_NWV_IN], [T_NW_MID, E_NW_W, Y_RIDGE_NW]] },
      { name: 'NS_E', pts: [[T_NW_MID, E_NW_E, Y_RIDGE_NW], [T_NG, E_CE_8185, Y_EAVE_C], [T_NG, E_HIP_E, Y_EAVE_N], [T_NW_MID, E_HIP, Y_RIDGE_NW]] },
      { name: 'CE_top', pts: [[T_CN, E_RIDGE, Y_RIDGE_C], [T_CS, E_RIDGE, Y_RIDGE_C], [T_SE_MID, E_NW_E, Y_RIDGE_SE], [T_NW_MID, E_NW_E, Y_RIDGE_NW]] },
      { name: 'CE_mid', pts: [[T_NW_MID, E_NW_E, Y_RIDGE_NW], [T_SE_MID, E_NW_E, Y_RIDGE_SE], [T_SE, E_CE_8185, Y_EAVE_C], [T_NG, E_CE_8185, Y_EAVE_C]] },
      { name: 'CE_low', pts: [[T_NG, E_CE_8185, Y_EAVE_C], [T_SE, E_CE_8185, Y_EAVE_C], [T_SE, E_E25, Y_EAVE_E_STAIR], [T_NG, E_E25, Y_EAVE_E_STAIR]] },
      {
        name: 'CW_a',
        pts: [[T_NG, 0.00, Y_EAVE_C], [T_SG, 0.00, Y_EAVE_C], [T_SG_SH, E_SG, Y_CW_085], [T_NG, E_NW_IN, Y_NWV_IN]],
        vis: [
          [T_NG, 0.00], [T_BAY - dHW, 0.00], [T_BAY - dHW, dIn], [T_BAY + dHW, dIn], [T_BAY + dHW, 0.00],
          [T_DOOR - dHW, 0.00], [T_DOOR - dHW, dIn], [T_DOOR + dHW, dIn], [T_DOOR + dHW, 0.00],
          [T_SG, 0.00], [T_SG_SH, E_SG], [T_NG, E_NW_IN],
        ],
        yOf: (_t, e) => yCW(e),
      },
      { name: 'CW_b', pts: [[T_SG, 0.00, Y_EAVE_C], [T_SG, E_SG, Y_CW_085], [T_SG_SH, E_SG, Y_CW_085]] },
      { name: 'CW_c', pts: [[T_NWV_IN, E_NW_IN, Y_NWV_IN], [T_NG, E_NW_IN, Y_NWV_IN], [T_SG_SH, E_SG, Y_CW_085], [T_SG_SH, E_SW_G_IN, Y_SWV_IN]] },
      { name: 'CW_d1', pts: [[T_NWV_IN, E_NW_IN, Y_NWV_IN], [T_SG_SH, E_SW_G_IN, Y_SWV_IN], [T_NW_MID, E_NW_W, Y_RIDGE_NW]] },
      { name: 'CW_d2', pts: [[T_SG_SH, E_SW_G_IN, Y_SWV_IN], [T_SWV_IN, E_SW_G_IN, Y_SWV_IN], [T_NW_MID, E_NW_W, Y_RIDGE_NW]] },
      { name: 'CW_e', pts: [[T_SWV_IN, E_SW_G_IN, Y_SWV_IN], [T_SW_MID, E_SW_W, Y_RIDGE_SW], [T_CS, E_RIDGE, Y_RIDGE_C], [T_NW_MID, E_NW_W, Y_RIDGE_NW]] },
      { name: 'CW_f', pts: [[T_NW_MID, E_NW_W, Y_RIDGE_NW], [T_CS, E_RIDGE, Y_RIDGE_C], [T_CN, E_RIDGE, Y_RIDGE_C]] },
      { name: 'SEN', pts: [[T_SE, E_CE_8185, Y_EAVE_C], [T_SE_MID, E_NW_E, Y_RIDGE_SE], [T_SE_MID, E_SE_IN, Y_RIDGE_SE], [T_SE, E_SE_IN, Y_EAVE_C]] },
      { name: 'SWN', pts: [[T_SWV_IN, E_SW_G_IN, Y_SWV_IN], [T_SW_MID, E_SW_G_IN, Y_RIDGE_SW], [T_SW_MID, E_SW_W, Y_RIDGE_SW]] },
      {
        name: 'SS_W',
        pts: [[T_SW_MID, E_SW_G_IN, Y_RIDGE_SW], [T_1925_S, E_SW_G_IN, Y_EAVE_C], [T_1925_S, E_SW_W, Y_EAVE_C], [T_SW_MID, E_SW_W, Y_RIDGE_SW]],
        vis: [[T_SW_MID, E_SW_G_IN], [T_1925_S, E_SW_G_IN], [T_1925_S, 2.96 - dHW], [tSIn, 2.96 - dHW], [tSIn, E_SW_W], [T_SW_MID, E_SW_W]],
        yOf: t => ySS(t),
      },
      {
        name: 'SS_M',
        pts: [[T_SW_MID, E_SW_W, Y_RIDGE_SW], [T_1925_S, E_SW_W, Y_EAVE_C], [T_1925_S, E_NW_E, Y_EAVE_C], [T_SE_MID, E_NW_E, Y_RIDGE_SE]],
        vis: [[T_SW_MID, E_SW_W], [tSIn, E_SW_W], [tSIn, 2.96 + dHW], [T_1925_S, 2.96 + dHW], [T_1925_S, E_NW_E], [T_SE_MID, E_NW_E]],
        yOf: t => ySS(t),
      },
      {
        name: 'SS_E',
        pts: [[T_SE_MID, E_NW_E, Y_RIDGE_SE], [T_1925_S, E_NW_E, Y_EAVE_C], [T_1925_S, E_SE_IN, Y_EAVE_C], [T_SE_MID, E_SE_IN, Y_RIDGE_SE]],
        vis: [
          [T_SE_MID, E_NW_E], [T_1925_S, E_NW_E],
          [T_1925_S, 7.74 - dHW], [tSIn, 7.74 - dHW], [tSIn, 7.74 + dHW], [T_1925_S, 7.74 + dHW],
          [T_1925_S, 12.52 - dHW], [tSIn, 12.52 - dHW], [tSIn, 12.52 + dHW], [T_1925_S, 12.52 + dHW],
          [T_1925_S, E_SE_IN], [T_SE_MID, E_SE_IN],
        ],
        yOf: t => ySS(t),
      },
      { name: 'SS_peak', pts: [[T_CS, E_RIDGE, Y_RIDGE_C], [T_SW_MID, E_SW_W, Y_RIDGE_SW], [T_SE_MID, E_NW_E, Y_RIDGE_SE]] },
    ];

    g.set(P('shingle'), SLATE);
    for (const f of roofFaces) {
      if (f.vis && f.yOf) {
        emitColPoly(f.pts);
        emitNotchedVis(f.vis, f.yOf);
      } else {
        roofPoly(f.pts, true);
      }
    }

    // §4.3 Two stairwell vertical brick cheek triangles (e = E_CE_8185..13.40, y = 81.31..81.85)
    const chkW = E_E25 - E_CE_8185, chkH = Y_EAVE_C - Y_EAVE_E_STAIR;
    g.set(P('brickold'), BRICK_25);
    g.tri(
      toV(T_STAIR_N, E_CE_8185, Y_EAVE_C), toV(T_STAIR_N, E_E25, Y_EAVE_E_STAIR), toV(T_STAIR_N, E_E25, Y_EAVE_C),
      toN(1, 0, 0), [0, chkH, chkW, 0, chkW, chkH],
    );
    g.tri(
      toV(T_SE, E_CE_8185, Y_EAVE_C), toV(T_SE, E_E25, Y_EAVE_C), toV(T_SE, E_E25, Y_EAVE_E_STAIR),
      toN(-1, 0, 0), [0, chkH, chkW, chkH, chkW, 0],
    );
    // Slim dark drip-edge flashing along the top of both stairwell cheeks + north roof-to-neck seam
    g.set(P('concrete'), FRAME);
    lbox(T_STAIR_N - 0.01, T_STAIR_N + 0.04, E_CE_8185, E_E25 - 0.28, Y_EAVE_C - 0.04, Y_EAVE_C + 0.015, true);
    lbox(T_SE - 0.04, T_SE + 0.01, E_CE_8185, E_E25, Y_EAVE_C - 0.04, Y_EAVE_C + 0.015, true);
    lbox(2.74, 2.82, E_NP_E + 0.002, E_HIP_E, 81.78, 81.90);

    // §4.3 Closed eave overhangs: exact roof-plane slate continuation, downward-facing soffit,
    // vertical fascia, closed trapezoidal end-caps, and COPPER_DS gutter (visual-only, zero sky leaks).
    const eaveRun = (
      axis: 't' | 'e', wall: number, dir: -1 | 1, depth: number, pitch: number,
      yIn: number, u0: number, u1: number, fh = 0.08, withTrim = true,
    ) => {
      const out = wall + dir * depth, tuck = wall - dir * 0.02;
      const yOut = yIn - pitch * depth, ySoff = yOut - fh, len = u1 - u0;
      const lp = (u: number, v: number, y: number): V3 => axis === 't' ? [v, u, y] : [u, v, y];
      const wp = (u: number, v: number, y: number): V3 => { const q = lp(u, v, y); return toV(q[0], q[1], q[2]); };
      g.set(P('shingle'), SLATE);
      roofPoly([lp(u0, wall, yIn), lp(u1, wall, yIn), lp(u1, out, yOut), lp(u0, out, yOut)], false);
      if (!withTrim) return; // Part 1 already emits W-central & S soffits, fascias, end-cap wedges & COPPER_DS gutters
      const nOut = axis === 't' ? toN(dir, 0, 0) : toN(0, dir, 0);
      const nU0 = axis === 't' ? toN(0, -1, 0) : toN(-1, 0, 0);
      const nU1 = axis === 't' ? toN(0, 1, 0) : toN(1, 0, 0);
      g.set(P('concrete'), FRAME);
      // Downward-facing horizontal soffit
      g.quad(wp(u0, tuck, ySoff), wp(u1, tuck, ySoff), wp(u1, out, ySoff), wp(u0, out, ySoff),
        [0, -1, 0], [0, 0, len, 0, len, depth + 0.02, 0, depth + 0.02]);
      // Vertical outer fascia
      g.quad(wp(u0, out, ySoff), wp(u1, out, ySoff), wp(u1, out, yOut), wp(u0, out, yOut),
        nOut, [0, 0, len, 0, len, fh, 0, fh]);
      // Closed trapezoidal end-caps at u0 and u1
      const hIn = yIn - ySoff;
      g.quad(wp(u0, wall, ySoff), wp(u0, out, ySoff), wp(u0, out, yOut), wp(u0, wall, yIn),
        nU0, [0, 0, depth, 0, depth, fh, 0, hIn]);
      g.quad(wp(u1, wall, ySoff), wp(u1, out, ySoff), wp(u1, out, yOut), wp(u1, wall, yIn),
        nU1, [0, 0, depth, 0, depth, fh, 0, hIn]);
      // COPPER_DS box gutter along the outer fascia (0.10 m projection)
      const g0 = Math.min(out + dir * 0.002, out + dir * 0.102), g1 = Math.max(out + dir * 0.002, out + dir * 0.102);
      g.set(P('concrete'), COPPER_DS);
      if (axis === 't') lbox(g0, g1, u0, u1, yOut - 0.10, yOut + 0.01, true);
      else lbox(u0, u1, g0, g1, yOut - 0.10, yOut + 0.01, true);
    };

    // North (e = 0.36..5.35 only; none on 5.35..7.25 N-E dormer or 7.25..13.15 neck)
    eaveRun('t', T_1925_N, -1, 0.28, pN, Y_EAVE_N, E_NW_IN, 5.35);
    // South (slate only; Part 1 emits soffit, fascia, end-caps & COPPER_DS gutter on these exact spans)
    for (const [a, b] of [[E_SW_G_IN, 2.00], [3.92, 5.20], [6.30, 6.78], [8.70, 11.56], [13.48, E_SE_IN]] as const) {
      eaveRun('t', T_1925_S, 1, 0.28, pS, Y_EAVE_C, a, b, 0.08, false);
    }
    // West central (slate only; Part 1 emits soffit, fascia, end-caps & COPPER_DS gutter on these exact spans)
    for (const [a, b] of [[T_NG, 12.33], [14.17, 15.08], [16.92, T_SG]] as const) {
      eaveRun('e', 0.00, -1, 0.28, pW, Y_EAVE_C, a, b, 0.08, false);
    }
    // East stairwell (t = 11.60..15.17, y = 81.31 -> 81.108; slim 0.045 m fascia keeps soffit 0.11 m above F3 win 80.95)
    eaveRun('e', E_E25, 1, 0.28, pE, Y_EAVE_E_STAIR, T_STAIR_N, T_SE - 0.002, 0.045);
    // SE-wing north return (e = 13.40..14.28, t = 15.17 -> 14.95, y = 81.85 -> 81.603)
    eaveRun('t', T_SE, -1, 0.22, pS, Y_EAVE_C, E_E25, E_SE_IN, 0.07);

    // §4.3 Interior attic-blocker flatRects (inset 0.24 m behind dormer/F3 window reveals; 81.27 under CE_low!)
    g.set(P('gravelroof'), ROOF_FLAT);
    flatRect(T_1925_N + 0.24, T_NG, E_NW_IN, E_HIP_E, Y_EAVE_N - 0.04, 1, false);          // 81.81
    flatRect(T_1925_N + 0.24, T_NG, E_NW_IN, E_HIP_E, Y_EAVE_N - 0.05, -1, false);         // 81.80 (ny=-1 shadow-caster)
    flatRect(T_NG, T_SE, 0.24, E_E25 - 0.06, Y_EAVE_E_STAIR - 0.04, 1, false);            // 81.27
    flatRect(T_SE, T_SG, 0.24, E_SE_IN, Y_EAVE_C - 0.04, 1, false);                       // 81.81
    flatRect(T_SG, T_1925_S - 0.24, E_SW_G_IN, E_SE_IN, Y_EAVE_C - 0.04, 1, false);       // 81.81

    // Crisp subtle metal ridge & hip caps (visual-only, no col; top sits <= +0.025 m above exact ridge y)
    g.set(P('concrete'), [64, 67, 72]);
    const cap = (a: V3, b: V3, w = 0.09) => {
      const dy = -0.02;
      g.beam(toV(a[0], a[1], a[2] + dy), toV(b[0], b[1], b[2] + dy), w);
    };
    cap([T_CN, E_RIDGE, Y_RIDGE_C], [T_CS, E_RIDGE, Y_RIDGE_C]);
    cap([T_NW_MID, E_NW_IN - 0.02, Y_RIDGE_NW], [T_NW_MID, E_NW_W, Y_RIDGE_NW]);
    cap([T_NW_MID, E_NW_E, Y_RIDGE_NW], [T_NW_MID, E_HIP, Y_RIDGE_NW]);
    cap([T_SE_MID, E_NW_E, Y_RIDGE_SE], [T_SE_MID, E_SE_IN + 0.02, Y_RIDGE_SE]);
    cap([T_SW_MID, E_SW_G_IN - 0.02, Y_RIDGE_SW], [T_SW_MID, E_SW_W, Y_RIDGE_SW]);
    // 2 NE hip rafters (stop 0.05 m inside E_HIP_E so they stay inside the stepped parapet)
    cap([T_NW_MID, E_HIP, Y_RIDGE_NW], [T_1925_N + 0.05, E_HIP_E - 0.05, Y_EAVE_N + 0.05 * pN], 0.08);
    cap([T_NW_MID, E_HIP, Y_RIDGE_NW], [T_NG - 0.05, E_HIP_E - 0.05, Y_EAVE_N + 0.05 * pN], 0.08);
    // 4 short central-peak end hips
    cap([T_CN, E_RIDGE, Y_RIDGE_C], [T_NW_MID, E_NW_W, Y_RIDGE_NW], 0.08);
    cap([T_CN, E_RIDGE, Y_RIDGE_C], [T_NW_MID, E_NW_E, Y_RIDGE_NW], 0.08);
    cap([T_CS, E_RIDGE, Y_RIDGE_C], [T_SW_MID, E_SW_W, Y_RIDGE_SW], 0.08);
    cap([T_CS, E_RIDGE, Y_RIDGE_C], [T_SE_MID, E_NW_E, Y_RIDGE_SE], 0.08);

    // §4.6 North chimney (t = 4.72..6.00, e = 6.55..7.21; 1.28 x 0.66 m, ctr (5.36, 6.88), 1.84 m N of NW apex)
    // Multi-course corbeled brick crown (87.55..87.86) + STONE_D cap to Y_CHIM_N = 87.98 + 3 flue pots to 88.20
    const ct0 = 4.72, ct1 = 6.00, ce0 = 6.55, ce1 = 7.21;
    g.set(P('brickold'), BRICK_25);
    lbox(ct0, ct1, ce0, ce1, 83.50, 87.55); // buried 0.40 m below y_NN(4.72) = 83.90
    for (const [pad, y0, y1, colC] of [
      [0.06, 87.55, 87.62, BRICK_25D],
      [0.03, 87.62, 87.72, BRICK_25],
      [0.06, 87.72, 87.79, BRICK_25],
      [0.10, 87.79, 87.86, BRICK_25D],
    ] as const) {
      g.set(P('brickold'), colC);
      lbox(ct0 - pad, ct1 + pad, ce0 - pad, ce1 + pad, y0, y1, true);
    }
    g.set(P('concrete'), STONE_D);
    lbox(ct0 - 0.12, ct1 + 0.12, ce0 - 0.12, ce1 + 0.12, 87.86, Y_CHIM_N, true);
    for (const pt of [4.98, 5.36, 5.74]) {
      g.set(P('brick'), POT);
      lbox(pt - 0.10, pt + 0.10, 6.78, 6.98, Y_CHIM_N, 88.16);
      // Hollow-topped terracotta rim collar to exact maxY = 88.20 (zero coplanar top face)
      g.set(P('brick'), [128, 70, 44]);
      lbox(pt - 0.11, pt - 0.07, 6.77, 6.99, 88.16, 88.20, true);
      lbox(pt + 0.07, pt + 0.11, 6.77, 6.99, 88.16, 88.20, true);
      lbox(pt - 0.07, pt + 0.07, 6.77, 6.81, 88.16, 88.20, true);
      lbox(pt - 0.07, pt + 0.07, 6.95, 6.99, 88.16, 88.20, true);
      g.set(P('concrete'), FRAME);
      flatRect(pt - 0.07, pt + 0.07, 6.81, 6.95, 88.165, 1, false);
    }
    cbox(ct0, ct1, ce0, ce1, 83.50, Y_CHIM_N); // no col on pots so (5.36, 6.88) raycast hits exact 87.98

    // 1925 main-block colliders (hollow Col.box trimeshes; north porch, stepped parapet & N chimney added above;
    // S pavilion, S chimney & W canted bay cwalls live in Part 1; breezeway t < 2.80, e > 7.25 stays unblocked).
    // Split T_NG..T_SE at E_CE_8185 so the east stairwell strip stops at Y_EAVE_E_STAIR (81.31) below CE_low.
    cbox(T_1925_N, T_NG, 0.00, E_E25, Y_SKIRT, Y_EAVE_N);
    cbox(T_NG, T_SE, 0.00, E_E25, Y_SKIRT, Y_EAVE_E_STAIR);
    cbox(T_NG, T_SE, 0.00, E_CE_8185, Y_EAVE_E_STAIR, Y_EAVE_C);
    cbox(T_SE, T_SG, 0.00, E_SE, Y_SKIRT, Y_EAVE_C);
    cbox(T_SG, T_1925_S, E_SG, E_SE, Y_SKIRT, Y_EAVE_C);
  }
  // =========================================================================
  // 2c. CONNECTING NECK, JOGGED BREEZEWAY / DOGTROT & EAST 8-RISER STAIR
  // 3.  1968 WALKER & McGOUGH NORTH WING, NE SWITCHBACK STAIR & N-LOT HOOP
  // 4.  NW COURTYARD (patio, walls, 1:20 walks, terrace, deck, dye table, hoop)
  // =========================================================================
  {
    // Winding-checked collider helpers (Col.quad / Col.tri do not auto-flip).
    const colTriY = (a: V3, b: V3, c: V3, up: boolean) => {
      const cy = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
      if ((cy >= 0) === up) col.tri(a, b, c); else col.tri(a, c, b);
    };
    const colQuadY = (a: V3, b: V3, c: V3, d: V3, up: boolean) => {
      const cy = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
      if ((cy >= 0) === up) col.quad(a, b, c, d); else col.quad(a, d, c, b);
    };
    // Capped round tubular pipe in Kit local coords [e, y, t].
    const pUp = new THREE.Vector3(0, 1, 0);
    const pA = new THREE.Vector3(), pB = new THREE.Vector3(), pD = new THREE.Vector3();
    const pQ = new THREE.Quaternion(), pE = new THREE.Euler();
    const kPipe = (a: V3, b: V3, r: number, c: string, m = 0.55, gr = 0.48, segs = 7) => {
      pA.set(a[0], a[1], a[2]);
      pB.set(b[0], b[1], b[2]);
      pD.subVectors(pB, pA);
      const len = pD.length();
      if (len < 1e-3) return;
      pQ.setFromUnitVectors(pUp, pD.divideScalar(len));
      pE.setFromQuaternion(pQ, 'XYZ');
      k.cyl(r, r, len, {
        p: [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5],
        r: [pE.x, pE.y, pE.z],
        c, m, g: gr,
      }, segs);
    };
    // Slightly horizontal-oval dark-bezel bulkhead sconce with always-on warm-amber glow.
    const ovalSconce = (e: number, y: number, t: number, axis: '-e' | '-t') => {
      if (axis === '-e') {
        k.sph(0.105, { p: [e - 0.015, y, t], s: [0.36, 0.80, 1.18], c: '#262422', m: 0.4, g: 0.55 }, 10);
        k.sph(0.088, { p: [e - 0.030, y, t], s: [0.54, 0.74, 1.12], c: '#ffd996', g: 0.22, e: -1.15 }, 10);
      } else {
        k.sph(0.105, { p: [e, y, t - 0.015], s: [1.18, 0.80, 0.36], c: '#262422', m: 0.4, g: 0.55 }, 10);
        k.sph(0.088, { p: [e, y, t - 0.030], s: [1.12, 0.74, 0.54], c: '#ffd996', g: 0.22, e: -1.15 }, 10);
      }
    };

    const PIPE_DK = '#36393c';
    const COND_DK = '#3b322c';
    const DOOR_CH = '#2a2c2e';
    const DOOR_FR = '#202224';
    const HW_SILV = '#a4aaae';

    // -----------------------------------------------------------------------
    // 2c. Connecting neck (t = -2.56..2.80, e = 7.25..13.40), dogtrot & E stair
    // -----------------------------------------------------------------------
    {
      const yNkB = Y_NECK_PAR - 0.08; // 82.00 brick top, 82.08 coping top
      const tBaf1 = 0.30, eBaf1 = 9.05; // N-S baffle: t = -2.56..0.30, e = 8.85..9.05 (1.42 m gap to STAIR #2)
      const tSlot1 = -1.15; // neck west glass slot & FASCIA_68 spandrels: t = -2.56..-1.15
      const COP_GR: V3 = [82, 84, 86];

      // Continuous flat ROOF_68 membrane (no dividing parapet at e = 13.40 or t = -2.56; upper cbox supplies collider).
      g.set(P('gravelroof'), ROOF_68);
      flatRect(T_SW, T_1925_N, E_NP_E, E_E25, Y_NECK_ROOF, 1, false);
      // Small low plumbing/exhaust vent on neck roof (clear of (0.00, 10.50) raycast probe).
      k.cyl(0.13, 0.15, 0.04, { p: [11.45, Y_NECK_ROOF + 0.02, 0.95], c: '#5c6064', m: 0.4, g: 0.6 }, 10);
      k.cyl(0.055, 0.055, 0.34, { p: [11.45, Y_NECK_ROOF + 0.17, 0.95], c: '#7a7f84', m: 0.6, g: 0.45 }, 8);

      // Exposed E and W neck perimeter parapet inner backings (BRICK_68) & thin dark-gray coping at 82.08.
      g.set(P('brickold'), BRICK_68);
      lbox(T_SE68, T_1925_N, E_E25 - 0.24, E_E25 - 0.004, Y_NECK_ROOF, yNkB);
      lbox(tSlot1, T_1925_N, E_NP_E + 0.004, E_NP_E + 0.24, Y_NECK_ROOF, yNkB);
      g.set(P('concrete'), FASCIA_68);
      lbox(T_SW, tSlot1, E_NP_E + 0.004, E_NP_E + 0.24, Y_NECK_ROOF, Y_NECK_PAR - 0.035);
      g.set(P('concrete'), COP_GR);
      lbox(T_SE68, T_1925_N, E_E25 - 0.27, E_E25 + 0.04, yNkB, Y_NECK_PAR, true);
      lbox(tSlot1, T_1925_N, E_NP_E - 0.04, E_NP_E + 0.27, yNkB, Y_NECK_PAR, true);
      lbox(T_SW, tSlot1, E_NP_E - 0.02, E_NP_E + 0.26, Y_NECK_PAR - 0.035, Y_NECK_PAR, true);
      cbox(T_SE68, T_1925_N, E_E25 - 0.24, E_E25, Y_NECK_ROOF, Y_NECK_PAR);
      cbox(T_SW, T_1925_N, E_NP_E, E_NP_E + 0.24, Y_NECK_ROOF, Y_NECK_PAR);

      // Neck east face (e = 13.40, t = 0.49..2.80, L = 2.31, s = 2.80 - t): BRICK_68, open portal below Y_BC.
      const wNkE = new Wall(g, T_1925_N, E_E25, T_SE68, E_E25);
      const nkEL = T_1925_N - T_SE68; // 2.31
      // Seal only the 0.02 m sliver south of the east stair (t = 2.78..2.80) and deep skirt below stair.
      wNkE.build(rectCCW(0, 0.025, Y_SKIRT, Y_BF), P('concrete'), FOUND, []);
      wNkE.build(rectCCW(0, nkEL, Y_BC, yNkB), P('brickold'), BRICK_68, [
        { s: T_1925_N - 1.50, w: 0.50, y0: 77.32, y1: 78.55, cols: 1, rows: 2, style: 'basement', rec: 0.09 },
        { s: T_1925_N - 1.50, w: 0.50, y0: 80.18, y1: 81.39, cols: 1, rows: 2, style: 'basement', rec: 0.09 },
      ]);
      // 0.08 m tan-brown vertical expansion-joint strip at t = 2.76..2.84 (Y_BC..Y_NECK_PAR, 2 mm shy of coping top).
      g.set(P('concrete'), [122, 102, 82]);
      lbox(2.76, 2.84, E_E25 + 0.002, E_E25 + 0.018, Y_BC, Y_NECK_PAR - 0.002, true);
      // Slim dark steel lintel across east portal.
      g.set(P('concrete'), FRAME);
      lbox(T_SE68, T_1925_N, E_E25 - 0.02, E_E25 + 0.025, Y_BC - 0.018, Y_BC + 0.022, true);
      // Thin sagging light-gray cable above east portal lintel (looping outside 0.04 m F2 belt & 0.022 m drip strip, Dec 2024 p.6).
      {
        const cabCv = new THREE.CatmullRomCurve3([
          new THREE.Vector3(E_E25 + 0.024, 76.24, 2.75),
          new THREE.Vector3(E_E25 + 0.024, 76.09, 2.05),
          new THREE.Vector3(E_E25 + 0.024, 76.07, 1.25),
          new THREE.Vector3(E_E25 + 0.024, 76.10, T_SE68 + 0.18),
          new THREE.Vector3(E_E25 + 0.032, 76.11, T_SE68 + 0.064),
          new THREE.Vector3(E_E25 + 0.11, 76.00, T_SE68 + 0.056),
          new THREE.Vector3(E_E25 + 0.20, 75.88, T_SE68 + 0.032),
          new THREE.Vector3(E_E25 + 0.33, 75.84, T_SE68 + 0.032),
          new THREE.Vector3(E_E25 + 0.46, 75.90, T_SE68 + 0.032),
        ], false, 'centripetal');
        k.add(new THREE.TubeGeometry(cabCv, 28, 0.010, 5, false), { c: '#b4b6b4', g: 0.65 });
      }
      // Continue Part 2's thin horizontal dark conduit at y = 77.05 across neck east face onto 1968 south wall.
      kPipe([E_E25 + 0.024, 77.05, T_1925_N], [E_E25 + 0.024, 77.05, T_SE68 + 0.024], 0.015, COND_DK, 0.45, 0.55, 6);
      kPipe([E_E25 + 0.024, 77.05, T_SE68 + 0.024], [15.80, 77.05, T_SE68 + 0.024], 0.015, COND_DK, 0.45, 0.55, 6);
      // Two round domed shiny galvanized exhaust hoods (r = 0.29 m, 0.58 m dia) at t = 2.22.
      for (const hy of [78.60, 81.40]) {
        k.cyl(0.30, 0.30, 0.024, { p: [E_E25 + 0.012, hy, 2.22], r: [0, 0, Math.PI / 2], c: '#9fa5a9', m: 0.78, g: 0.30 }, 16);
        k.cyl(0.285, 0.29, 0.11, { p: [E_E25 + 0.065, hy, 2.22], r: [0, 0, Math.PI / 2], c: '#b8bec2', m: 0.82, g: 0.26 }, 16);
        k.sph(0.288, { p: [E_E25 + 0.11, hy, 2.22], s: [0.46, 1.0, 1.0], c: '#c4cacf', m: 0.84, g: 0.24 }, 16);
        k.cyl(0.19, 0.19, 0.028, { p: [E_E25 + 0.095, hy - 0.17, 2.22], c: '#3a3e42', m: 0.5, g: 0.55 }, 10);
      }

      // Neck west face (e = 7.25, t = -2.56..2.80, s = t + 2.56):
      // FASCIA_68 spandrels strictly slot-width (t = -2.56..-1.15); BRICK_68 on t = -1.15..2.80.
      const wNkW = new Wall(g, T_SW, E_NP_E, T_1925_N, E_NP_E);
      const sSlot = tSlot1 - T_SW; // 1.41
      const sNP = T_NP - T_SW;     // 2.56
      // Slot strip (0..1.41): 3 FASCIA_68 spandrels (76.00..76.43, 78.95..79.40, 81.70..82.045), no brick above F3.
      // Symmetric 1.5 cm margins (0.015..1.395) prevent degenerate hole-on-boundary triangulation.
      wNkW.build(rectCCW(0, sSlot, Y_BC, Y_NECK_PAR - 0.035), P('concrete'), FASCIA_68, [
        {
          s: 0.705, w: 1.38, y0: Y_BELT, y1: 78.95, cols: 1, rows: 1,
          transom: 77.30, transomCol: [148, 150, 148], transomH: 0.11, style: 'basement', rec: 0.18,
        },
        {
          s: 0.705, w: 1.38, y0: 79.40, y1: 81.70, cols: 1, rows: 1,
          transom: 80.20, transomCol: [148, 150, 148], transomH: 0.11, style: 'basement', rec: 0.18,
        },
      ], 0, 0.18);
      // Solid BRICK_68 on t = -1.15..0.00 (above open west portal) and t = 0.00..2.84 (tucked 4 cm past wN/dormer).
      wNkW.build(rectCCW(sSlot, sNP, Y_BC, yNkB), P('brickold'), BRICK_68, []);
      wNkW.build(rectCCW(sNP, T_1925_N - T_SW + 0.04, Y_NPORCH - 0.05, yNkB), P('brickold'), BRICK_68, []);
      // Interior corner-backer sealing (2.80, 7.25) T-junction; capped below Y_EAVE_N so it stays under the 1925 slate roof.
      g.set(P('brickold'), BRICK_25D);
      lbox(T_1925_N + 0.004, T_1925_N + 0.08, E_NP_E + 0.004, E_NP_E + 0.08, Y_NPORCH - 0.05, Y_EAVE_N - 0.01);
      // Slim dark drip/lintel edge over the open west portal (t = -2.56..0.00).
      g.set(P('concrete'), FRAME);
      lbox(T_SW, T_NP, E_NP_E - 0.015, E_NP_E + 0.035, Y_BC - 0.018, Y_BC + 0.004, true);

      // 4th (top) riser face for the east courtyard stair + breezeway floor collider (visual floor lives in sae_dogtrot_shell).
      new Wall(g, T_SW, E_REC, T_SW, E_NP_E, Y_COURT).build(rectCCW(0, E_REC - E_NP_E, Y_COURT, Y_BF), P('concrete'), CONC_D, []);
      cbox(T_SW, T_1925_N, E_NP_E, E_E25, Y_SKIRT, Y_BF);
      // Downward-facing ceiling collider at Y_BC = 76.00 (covers dogtrot & covered east landing) + upper neck mass.
      colQuadY(
        toV(T_SW, E_NP_E, Y_BC), toV(T_1925_N, E_NP_E, Y_BC),
        toV(T_1925_N, E_E25, Y_BC), toV(T_SW, E_E25, Y_BC),
        false,
      );
      cbox(T_SW, T_1925_N, E_NP_E, E_E25, Y_BC, Y_NECK_ROOF);
      // STAIR #2 and N-S baffle wall colliders (bwN/bwE sealed by 1968 cboxes; bwS/bwW by 1925 cboxes).
      cbox(T_ST2_N, T_1925_N, E_NP_E, E_ST2_E, Y_SKIRT, Y_BC);
      cbox(T_SW, tBaf1, E_REC, eBaf1, Y_BF, Y_BC);

      // Shadow-casters strictly inside building volumes (ny = -1 planes since WebGLShadowMap uses BackSide).
      const ySc0 = Y_BF - 0.25, ySc1 = Y_BC + 0.25;
      g.set(P('concrete'), CONC_68);
      flatRect(-2.85, 3.40, 7.26, 13.39, Y_BC + 0.40, -1, false);
      flatRect(3.40, 4.00, 7.26, 13.35, Y_BC + 0.40, -1, false);
      flatRect(-2.85, 0.46, 13.39, 14.80, Y_BC + 0.40, -1, false);
      flatRect(-2.85, 3.40, 7.46, 13.28, Y_NECK_ROOF - 0.10, -1, false);
      // Behind bwN (strictly inside 1968 F1, leaving D6's 0.08 m recess at e = 12.34..13.34 clear & N portal open).
      lbox(-2.92, -2.66, E_REC + 0.01, 13.69, ySc0, ySc1);
      lbox(-2.66, -2.57, E_REC + 0.01, 12.32, ySc0, ySc1);
      lbox(-2.66, -2.57, 12.32, 13.39, Y_BC + 0.01, ySc1);
      // Behind bwS (strictly inside 1925 main house, north of wEN windows at t >= 4.025) & bwE (inside 1968 east mass).
      lbox(2.90, 3.10, 7.26, 13.39, ySc0, ySc1);
      lbox(3.45, 3.60, 7.26, 13.35, Y_BF - 0.30, 77.60);
      lbox(-2.85, 0.46, 13.50, 13.70, ySc0, ySc1);
      lbox(-2.85, 0.44, 14.00, 14.15, Y_BF - 0.30, 77.60);
      // Inside STAIR #2 (single box, leaving D7's 0.08 m recess clear; bwW backing is in Sec 2d) and baffle core.
      lbox(1.86, T_1925_N, 7.35, 9.18, ySc0, ySc1);
      lbox(T_SW, tBaf1 - 0.01, E_REC + 0.01, eBaf1 - 0.01, Y_BF - 0.10, Y_BC + 0.10);

      // Single merged interior concrete shell mesh (sae_dogtrot_shell, 1 draw call; shader clamps/scales
      // IBL directly because Three.js 0.187 overrides envMapIntensity with scene.environmentIntensity).
      {
        const dtPos: number[] = [], dtNor: number[] = [], dtUv: number[] = [], dtIdx: number[] = [];
        const uvS = 0.5; // 1 tile per 2.0 m
        const addQ = (q0: V3, q1: V3, q2: V3, q3: V3, n: V3, u0: number, v0: number, u1: number, v1: number) => {
          const b = dtPos.length / 3;
          dtPos.push(...q0, ...q1, ...q2, ...q3);
          for (let i = 0; i < 4; i++) dtNor.push(n[0], n[1], n[2]);
          dtUv.push(u0, v0, u1, v0, u1, v1, u0, v1);
          const e1x = q1[0] - q0[0], e1y = q1[1] - q0[1], e1z = q1[2] - q0[2];
          const e2x = q2[0] - q0[0], e2y = q2[1] - q0[1], e2z = q2[2] - q0[2];
          const dot = (e1y * e2z - e1z * e2y) * n[0] + (e1z * e2x - e1x * e2z) * n[1] + (e1x * e2y - e1y * e2x) * n[2];
          if (dot >= 0) dtIdx.push(b, b + 1, b + 2, b, b + 2, b + 3);
          else dtIdx.push(b, b + 2, b + 1, b, b + 3, b + 2);
        };
        const wallT = (t: number, e0: number, e1: number, y0: number, y1: number, nt: 1 | -1) =>
          addQ([e0, y0, t], [e1, y0, t], [e1, y1, t], [e0, y1, t], [0, 0, nt],
            e0 * uvS, (y0 - Y_BF) * uvS, e1 * uvS, (y1 - Y_BF) * uvS);
        const wallE = (e: number, t0: number, t1: number, y0: number, y1: number, ne: 1 | -1) =>
          addQ([e, y0, t0], [e, y0, t1], [e, y1, t1], [e, y1, t0], [ne, 0, 0],
            t0 * uvS, (y0 - Y_BF) * uvS, t1 * uvS, (y1 - Y_BF) * uvS);
        const ceilQ = (t0: number, t1: number, e0: number, e1: number, y: number) =>
          addQ([e0, y, t0], [e1, y, t0], [e1, y, t1], [e0, y, t1], [0, -1, 0],
            e0 * uvS, t0 * uvS, e1 * uvS, t1 * uvS);
        const floorQ = (t0: number, t1: number, e0: number, e1: number, y: number) =>
          addQ([e0, y, t0], [e1, y, t0], [e1, y, t1], [e0, y, t1], [0, 1, 0],
            e0 * uvS, t0 * uvS, e1 * uvS, t1 * uvS);

        const yDT = 75.92; // D6 & D7: 1.00 x 2.00 m (73.92..75.92), 0.08 m header below Y_BC
        // bwN (t = -2.56, e = 9.05..13.40, facing +t) cut around D6 (e = 12.34..13.34) + 0.08 m recess reveals
        wallT(T_SW, eBaf1, 12.34, Y_BF, Y_BC, 1);
        wallT(T_SW, 13.34, E_E25, Y_BF, Y_BC, 1);
        wallT(T_SW, 12.34, 13.34, yDT, Y_BC, 1);
        wallE(12.34, T_SW - 0.08, T_SW, Y_BF, yDT, 1);
        wallE(13.34, T_SW - 0.08, T_SW, Y_BF, yDT, -1);
        ceilQ(T_SW - 0.08, T_SW, 12.34, 13.34, yDT);
        // bwS (t = 2.80, e = 9.30..13.40, facing -t)
        wallT(T_1925_N, E_ST2_E, E_E25, Y_BF, Y_BC, -1);
        // bwE (e = 13.40, t = -2.56..0.49, facing -e)
        wallE(E_E25, T_SW, T_SE68, Y_BF, Y_BC, -1);
        // bwW north-porch east wall (e = 7.25, t = 0.00..1.72, facing +e; Part 2 omits this face in g)
        wallE(E_NP_E, T_NP, T_ST2_N, Y_BF, Y_BC, 1);
        // STAIR #2 north (t = 1.72, e = 7.25..9.30, facing -t) cut around D7 (e = 7.40..8.40) + reveals, and east face
        wallT(T_ST2_N, E_NP_E, 7.40, Y_BF, Y_BC, -1);
        wallT(T_ST2_N, 8.40, E_ST2_E, Y_BF, Y_BC, -1);
        wallT(T_ST2_N, 7.40, 8.40, yDT, Y_BC, -1);
        wallE(7.40, T_ST2_N, T_ST2_N + 0.08, Y_BF, yDT, 1);
        wallE(8.40, T_ST2_N, T_ST2_N + 0.08, Y_BF, yDT, -1);
        ceilQ(T_ST2_N, T_ST2_N + 0.08, 7.40, 8.40, yDT);
        wallE(E_ST2_E, T_ST2_N, T_1925_N, Y_BF, Y_BC, 1);
        // N-S concrete baffle wall (t = -2.56..0.30, e = 8.85..9.05): W, E, S faces
        wallE(E_REC, T_SW, tBaf1, Y_BF, Y_BC, -1);
        wallE(eBaf1, T_SW, tBaf1, Y_BF, Y_BC, 1);
        wallT(tBaf1, E_REC, eBaf1, Y_BF, Y_BC, 1);
        // Ceiling soffit at Y_BC = 76.00 (minus STAIR #2) and enclosed floor at Y_BF = 73.92 (+ D6 recess)
        ceilQ(T_SW, T_ST2_N, E_NP_E, E_E25, Y_BC);
        ceilQ(T_ST2_N, T_1925_N, E_ST2_E, E_E25, Y_BC);
        floorQ(T_SW, T_1925_N, E_NP_E, E_E25, Y_BF);
        floorQ(T_SW - 0.10, T_SW, 12.34, 13.34, Y_BF);

        const dtGeo = new THREE.BufferGeometry();
        dtGeo.setAttribute('position', new THREE.Float32BufferAttribute(dtPos, 3));
        dtGeo.setAttribute('normal', new THREE.Float32BufferAttribute(dtNor, 3));
        dtGeo.setAttribute('uv', new THREE.Float32BufferAttribute(dtUv, 2));
        dtGeo.setIndex(dtIdx);
        dtGeo.computeBoundingSphere();
        const dtTex = dogtrotConcTex();
        const dtMat = new THREE.MeshStandardMaterial({
          ...(dtTex ? { map: dtTex } : {}),
          color: '#6e706d',
          roughness: 0.95,
          metalness: 0,
          envMapIntensity: 0.22,
          emissive: '#000000',
        });
        dtMat.onBeforeCompile = s => {
          s.uniforms.uNight = U.uNight;
          s.vertexShader = s.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vDtP;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDtP = position;');
          s.fragmentShader = s.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform float uNight;\nvarying vec3 vDtP;')
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  float scD = length(vDtP - vec3(8.80, 75.50, 1.66));
  vec3 scGlow = vec3(1.0, 0.74, 0.38) * (0.22 / (0.35 + scD * scD)) * step(vDtP.z, 1.725) * mix(0.25, 1.0, uNight);
  totalEmissiveRadiance += diffuseColor.rgb * (vec3(mix(0.075, 0.035, uNight)) + scGlow);
}`)
            .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
#if defined( RE_IndirectDiffuse )
{
  float dtL = dot(iblIrradiance, vec3(0.2126, 0.7152, 0.0722));
  float dtC = min(dtL, 1.4);
  vec3 iblC = iblIrradiance * (dtC / max(dtL, 1e-4));
  iblIrradiance = mix(vec3(dtC), iblC, 0.15) * 0.14;
}
#endif
#if defined( RE_IndirectSpecular )
  radiance *= 0.10;
#endif`);
        };
        dtMat.customProgramCacheKey = () => 'sae_dogtrot';
        const dtMesh = new THREE.Mesh(dtGeo, dtMat);
        dtMesh.name = 'sae_dogtrot_shell';
        dtMesh.castShadow = dtMesh.receiveShadow = true;
        dtMesh.matrixAutoUpdate = false;
        dtMesh.updateMatrix();
        localGroup.add(dtMesh);
      }

      // Flush dark-charcoal metal doors D6 (on t = -2.56, facing +t) & D7 (on t = 1.72, facing -t).
      const addDogtrotDoor = (tWall: number, dirT: 1 | -1, e0: number, e1: number, hingeE: boolean, leverE: number) => {
        const ec = (e0 + e1) * 0.5, dw = e1 - e0, dh = 2.00;
        const tFr = tWall - dirT * 0.040, tLeaf = tWall - dirT * 0.056, tFace = tLeaf + dirT * 0.02;
        const fr = { c: DOOR_FR, m: 0.42, g: 0.58 };
        k.box(dw, dh, 0.012, { p: [ec, Y_BF + dh * 0.5, tWall - dirT * 0.080], c: '#141516', g: 0.9 });
        k.box(0.044, dh, 0.080, { p: [e0 + 0.022, Y_BF + dh * 0.5, tFr], ...fr });
        k.box(0.044, dh, 0.080, { p: [e1 - 0.022, Y_BF + dh * 0.5, tFr], ...fr });
        k.box(dw - 0.088, 0.044, 0.080, { p: [ec, Y_BF + dh - 0.022, tFr], ...fr });
        k.box(dw - 0.088, 0.016, 0.078, { p: [ec, Y_BF + 0.008, tFr], c: '#4c5054', m: 0.6, g: 0.45 });
        k.box(dw - 0.086, dh - 0.058, 0.04, { p: [ec, Y_BF + 0.015 + (dh - 0.058) * 0.5, tLeaf], c: '#303336', m: 0.16, g: 0.72, e: -0.06 });
        // 3 out-swinging hinge knuckles on hinge side
        const hE = hingeE ? e1 - 0.046 : e0 + 0.046;
        for (const hy of [Y_BF + 0.26, Y_BF + 1.00, Y_BF + 1.74]) {
          k.cyl(0.010, 0.010, 0.095, { p: [hE, hy, tFace + dirT * 0.008], c: HW_SILV, m: 0.72, g: 0.38 }, 7);
        }
        // Silver lever handle + rose + deadbolt on latch side
        const inDir = hingeE ? 1 : -1;
        k.cyl(0.028, 0.028, 0.012, { p: [leverE - inDir * 0.025, Y_BF + 0.98, tFace + dirT * 0.006], r: [Math.PI / 2, 0, 0], c: HW_SILV, m: 0.78, g: 0.34 }, 8);
        k.box(0.11, 0.024, 0.042, { p: [leverE, Y_BF + 0.98, tFace + dirT * 0.022], c: HW_SILV, m: 0.78, g: 0.34 });
        k.cyl(0.020, 0.020, 0.014, { p: [leverE - inDir * 0.025, Y_BF + 1.12, tFace + dirT * 0.007], r: [Math.PI / 2, 0, 0], c: HW_SILV, m: 0.78, g: 0.34 }, 8);
      };
      addDogtrotDoor(T_SW, 1, 12.34, 13.34, true, 12.49);    // D6 (hinged E, lever W)
      addDogtrotDoor(T_ST2_N, -1, 7.40, 8.40, false, 8.25); // D7 (hinged W, lever E)

      // Relocated 3rd oval sconce on STAIR #2 north wall at (t = 1.70, e = 8.80, y = 75.50), facing north.
      // (No ceiling bulkheads.)
      ovalSconce(8.80, 75.50, T_ST2_N - 0.005, '-t');
      // Thin dark ceiling conduit running west from NE portal corner and feeding the STAIR #2 sconce.
      kPipe([E_E25 - 0.02, Y_BC - 0.016, T_SE68 + 0.05], [8.80, Y_BC - 0.016, T_SE68 + 0.05], 0.011, '#28292b', 0.45, 0.55, 6);
      kPipe([8.80, Y_BC - 0.016, T_SE68 + 0.05], [8.80, Y_BC - 0.016, T_ST2_N - 0.016], 0.011, '#28292b', 0.45, 0.55, 6);
      kPipe([8.80, Y_BC - 0.016, T_ST2_N - 0.016], [8.80, 75.58, T_ST2_N - 0.016], 0.011, '#28292b', 0.45, 0.55, 6);

      // East 8-riser concrete stair (t = 0.49..2.78, e = 13.40..15.90):
      // 0.33 m CONC top landing lip (13.40..13.73) + 7 treads x 0.310 m (13.73..15.90); ALL 8 risers in CONC.
      const tB0 = T_SE68, tB1 = 2.78, eLip = 13.73, eSt1 = 15.90;
      const nR = 8, nTr = 7, run = (eSt1 - eLip) / nTr; // 0.310 m
      const yStBot = tat(1.65, eSt1);
      const yStSk = Math.min(yStBot, tat(tB0, eSt1), tat(tB1, eSt1), tat(tB1, E_E25)) - 0.35;
      const yR = (Y_BF - yStBot) / nR;
      g.set(P('concrete'), CONC);
      lbox(tB0, tB1, E_E25, eLip, yStSk, Y_BF); // east face at 13.73 is the 8th (top) CONC riser
      cbox(tB0, tB1, E_E25, eLip, yStSk, Y_BF);
      for (let i = 0; i < nTr; i++) {
        const ea = eSt1 - (i + 1) * run, eb = eSt1 - i * run;
        lbox(tB0, tB1, ea, eb, yStSk, yStBot + (i + 1) * yR);
      }
      // Smooth walkable ramp collider (+Y normal) & south skirt collider.
      colQuadY(toV(tB0, eLip, Y_BF), toV(tB1, eLip, Y_BF), toV(tB1, eSt1, yStBot), toV(tB0, eSt1, yStBot), true);
      col.quad(toV(tB1, eLip, yStSk), toV(tB1, eSt1, yStSk), toV(tB1, eSt1, yStBot), toV(tB1, eLip, Y_BF));

      // Single-pipe round tubular handrails (NO mid-rail, NO pickets; Dec 2024 p.6).
      // South open-side rail (t = 2.72): 3 posts (top on lip at 13.56, mid on tread 4, bot on tread 1) + 180-deg U-return.
      const rtS = 2.72, rtN = 0.54, railH = 0.90;
      const eP0 = 13.56, yP0 = Y_BF;
      const eP1 = eSt1 - 3.5 * run, yP1 = yStBot + 4 * yR; // tread 4 center (14.815)
      const eP2 = eSt1 - 0.5 * run, yP2 = yStBot + 1 * yR; // tread 1 center (15.745)
      const yRailS = (e: number) => (yP0 + railH) + ((e - eP0) / (eP2 - eP0)) * ((yP2 + railH) - (yP0 + railH));
      const rSlope = ((yP2 + railH) - (yP0 + railH)) / (eP2 - eP0); // < 0
      const rLen = Math.hypot(1, rSlope), ux = 1 / rLen, uy = rSlope / rLen; // down-east unit tangent
      const vx = uy, vy = -ux; // down-west perpendicular unit vector (vy < 0)
      const rLoop = 0.085, eEnd = 15.88, yEnd = yRailS(eEnd);
      // Build straight runs + dedicated high-segment bends so both the tight top bend and 180-deg U-loop stay smooth.
      const pTopA: V3 = [eP0, yP0 + railH - 0.06, rtS];
      const pTopB: V3 = [eP0 + 0.07, yRailS(eP0 + 0.07), rtS];
      kPipe([eP0, yP0, rtS], pTopA, 0.020, PIPE_DK, 0.55, 0.48, 8);
      k.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(...pTopA),
        new THREE.Vector3(eP0, yP0 + railH, rtS),
        new THREE.Vector3(...pTopB),
      ), 7, 0.020, 8, false), { c: PIPE_DK, m: 0.55, g: 0.48 });
      kPipe(pTopB, [eEnd, yEnd, rtS], 0.020, PIPE_DK, 0.55, 0.48, 8);
      // Tangent-continuous 180-deg U-shaped return loop curving back into the bottom post (eP2).
      const arcPts: THREE.Vector3[] = [];
      const cxL = eEnd + vx * rLoop, cyL = yEnd + vy * rLoop;
      for (let i = 0; i <= 10; i++) {
        const a = (i / 10) * Math.PI;
        arcPts.push(new THREE.Vector3(
          cxL - vx * rLoop * Math.cos(a) + ux * rLoop * Math.sin(a),
          cyL - vy * rLoop * Math.cos(a) + uy * rLoop * Math.sin(a),
          rtS,
        ));
      }
      k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcPts), 12, 0.020, 8, false), { c: PIPE_DK, m: 0.55, g: 0.48 });
      const retStart = arcPts[arcPts.length - 1];
      const retY = retStart.y + (eP2 - retStart.x) * rSlope;
      if (retStart.x > eP2 + 0.005) {
        kPipe([retStart.x, retStart.y, rtS], [eP2, retY, rtS], 0.020, PIPE_DK, 0.55, 0.48, 8);
      }
      // Square baseplates (all 3 solidly seated, zero float) + mid & bottom vertical posts.
      k.box(0.095, 0.014, 0.095, { p: [eP0, yP0 + 0.007, rtS], c: PIPE_DK, m: 0.55, g: 0.48 });
      for (const [pe, py] of [[eP1, yP1], [eP2, yP2]] as const) {
        const ph = yRailS(pe) - py;
        k.box(0.088, 0.014, 0.088, { p: [pe, py + 0.007, rtS], c: PIPE_DK, m: 0.55, g: 0.48 });
        k.cyl(0.019, 0.019, ph, { p: [pe, py + ph * 0.5, rtS], c: PIPE_DK, m: 0.55, g: 0.48 }, 8);
      }
      // Sloped south handrail collider (including top lip).
      col.quad(toV(rtS, E_E25, Y_BF), toV(rtS, eLip, Y_BF), toV(rtS, eLip, Y_BF + railH), toV(rtS, E_E25, Y_BF + railH));
      col.quad(toV(rtS, eLip, Y_BF), toV(rtS, eSt1, yStBot), toV(rtS, eSt1, yStBot + railH), toV(rtS, eLip, Y_BF + railH));

      // North wall-mounted single-pipe handrail (t = 0.54, e = 13.68..15.96, 3 brackets, returned ends).
      const stSlope = (yStBot - Y_BF) / (eSt1 - eLip);
      const yRailN = (e: number) => Y_BF + 0.88 + (e - eLip) * stSlope;
      const eN0 = 13.68, eN1 = 15.96;
      kPipe([eN0, yRailN(eN0), rtN], [eN1, yRailN(eN1), rtN], 0.019, PIPE_DK, 0.55, 0.48, 8);
      for (const pe of [eN0, eN1]) {
        kPipe([pe, yRailN(pe), T_SE68], [pe, yRailN(pe), rtN], 0.017, PIPE_DK, 0.55, 0.48, 7);
      }
      for (const pe of [13.90, 14.82, 15.74]) {
        const py = yRailN(pe);
        k.box(0.052, 0.068, 0.014, { p: [pe, py - 0.032, T_SE68 + 0.007], c: PIPE_DK, m: 0.55, g: 0.48 });
        kPipe([pe, py - 0.032, T_SE68 + 0.008], [pe, py - 0.032, rtN], 0.009, PIPE_DK, 0.55, 0.48, 6);
        kPipe([pe, py - 0.032, rtN], [pe, py - 0.008, rtN], 0.009, PIPE_DK, 0.55, 0.48, 6);
      }
    }

    // -----------------------------------------------------------------------
    // 3. 1968 Walker & McGough north wing, NE switchback stair & N-lot hoop
    // -----------------------------------------------------------------------
    {
      const E_E68_F1 = E_E68 - 0.12; // 19.97: F1 east wall inset 0.16 m behind F2 belt outer face (20.13)
      const SLAB = 0.18;
      const BAY_S = [2.08, 5.05, 7.80, 10.77] as const;
      const F2_Y = [76.80, 78.75, 77.45] as const; // y0, y1, transom
      const F3_Y = [79.72, 81.58, 80.32] as const;
      const yG_NE = tat(-13.10, 14.50); // ~73.215

      // 2-story projecting canted cream-clad bay (0.71 m deep, top flush with Y_PAR68 = 82.57).
      // dir = +1 projects east; dir = -1 projects west.
      const cantedBay68 = (tc: number, eWall: number, dir: 1 | -1, litF2 = false, litF3 = false) => {
        const hw = 1.25, hf = 0.85, dep = 0.71, fw = hf * 2; // 1.70 m flat front
        const eOut = eWall + dir * dep;
        const p0: Pt = [tc + dir * hw, eWall];
        const p1: Pt = [tc + dir * hf, eOut];
        const p2: Pt = [tc - dir * hf, eOut];
        const p3: Pt = [tc - dir * hw, eWall];
        const sideL = Math.hypot(hw - hf, dep); // ~0.815 m

        const buildSide = (a: Pt, b: Pt) => {
          const ws = new Wall(g, a[0], a[1], b[0], b[1], Y_SOFFIT);
          ws.build(rectCCW(0, sideL, Y_SOFFIT, Y_PAR68), P('concrete'), FASCIA_68, [
            { s: sideL / 2, w: 0.44, y0: F2_Y[0], y1: F2_Y[1], cols: 1, rows: 1, style: 'basement', lit: litF2 },
            { s: sideL / 2, w: 0.44, y0: F3_Y[0], y1: F3_Y[1], cols: 1, rows: 1, style: 'basement', lit: litF3 },
          ]);
          g.set(P('concrete'), SOFFIT_68);
          ws.bar(sideL / 2, F2_Y[0] - 0.032, 0.48, 0.032, 0.014, 0.045);
          ws.bar(sideL / 2, F3_Y[0] - 0.032, 0.48, 0.032, 0.014, 0.045);
          g.set(P('concrete'), [112, 108, 99]);
          ws.bar(sideL / 2, Y_PAR68 - 0.024, sideL, 0.024, 0.008, 0.022);
        };
        buildSide(p0, p1);
        buildSide(p2, p3);

        const wf = new Wall(g, p1[0], p1[1], p2[0], p2[1], Y_SOFFIT);
        wf.build(rectCCW(0, fw, Y_SOFFIT, Y_PAR68), P('concrete'), FASCIA_68, [
          { s: hf, w: 1.30, y0: F2_Y[0], y1: F2_Y[1], cols: 2, rows: 1, transom: F2_Y[2], upperColsOnly: true, style: 'basement', lit: litF2 },
          { s: hf, w: 1.30, y0: F3_Y[0], y1: F3_Y[1], cols: 2, rows: 1, transom: F3_Y[2], upperColsOnly: true, style: 'basement', lit: litF3 },
        ]);
        // Two subtle proud vertical cream corner ribs (full height Y_SOFFIT..Y_PAR68).
        g.set(P('concrete'), FASCIA_68);
        wf.bar(0.042, Y_SOFFIT, 0.084, Y_PAR68 - Y_SOFFIT, 0.020, 0.036);
        wf.bar(fw - 0.042, Y_SOFFIT, 0.084, Y_PAR68 - Y_SOFFIT, 0.020, 0.036);
        // Thin sills & subtle top drip flashing.
        g.set(P('concrete'), SOFFIT_68);
        wf.bar(hf, F2_Y[0] - 0.032, 1.34, 0.032, 0.014, 0.045);
        wf.bar(hf, F3_Y[0] - 0.032, 1.34, 0.032, 0.014, 0.045);
        g.set(P('concrete'), [112, 108, 99]);
        wf.bar(hf, Y_PAR68 - 0.024, fw - 0.168, 0.024, 0.008, 0.022);

        // Start visual soffit & top cap at eWall + dir * 0.04 so zero coplanar overlap with 0.04 m belt/parapet.
        const fB = 0.04 / dep;
        const p0b: Pt = [p0[0] + (p1[0] - p0[0]) * fB, eWall + dir * 0.04];
        const p3b: Pt = [p3[0] + (p2[0] - p3[0]) * fB, eWall + dir * 0.04];
        const qVis = (y: number): [V3, V3, V3, V3] => [
          toV(p0b[0], p0b[1], y), toV(p1[0], p1[1], y), toV(p2[0], p2[1], y), toV(p3b[0], p3b[1], y),
        ];
        const uv: [number, number, number, number, number, number, number, number] = [
          0.02, 0.04, 0.40, dep, 2.10, dep, 2.48, 0.04,
        ];
        g.set(P('concrete'), SOFFIT_68);
        g.quad(...qVis(Y_SOFFIT), [0, -1, 0], uv);
        g.set(P('concrete'), FASCIA_68);
        g.quad(...qVis(Y_PAR68), [0, 1, 0], uv);

        // Full-trapezoid downward-facing ceiling collider (-Y) at Y_SOFFIT + side/top cbox.
        colQuadY(
          toV(p0[0], p0[1], Y_SOFFIT), toV(p1[0], p1[1], Y_SOFFIT),
          toV(p2[0], p2[1], Y_SOFFIT), toV(p3[0], p3[1], Y_SOFFIT),
          false,
        );
        cbox(tc - hf, tc + hf, Math.min(eWall, eOut), Math.max(eWall, eOut), Y_SOFFIT, Y_PAR68);
      };

      // Sleek projecting FASCIA_68 lintel hood (optional downturned ends) + dark sill for flat F2/F3 windows.
      const addFlatWinTrim = (w: Wall, s: number, downturned: boolean, withHood = true) => {
        for (const [wy0, wy1] of [[F2_Y[0], F2_Y[1]], [F3_Y[0], F3_Y[1]]] as const) {
          g.set(P('concrete'), DARK_68);
          w.bar(s, wy0 - 0.06, 0.84, 0.06, 0.020, 0.07);
          if (!withHood) continue;
          g.set(P('concrete'), FASCIA_68);
          w.bar(s, wy1, 0.92, 0.095, 0.042, 0.10);
          if (downturned) {
            for (const sg of [-1, 1]) {
              w.bar(s + sg * 0.43, wy1 - 0.07, 0.06, 0.07, 0.036, 0.085);
            }
          }
        }
      };

      // Compact dark exterior wall-pack light.
      const wallLight = (e: number, y: number, t: number, de: number, dt: number, em = 1.5, wide = false) => {
        const wx = wide && dt !== 0 ? 0.20 : 0.14, wz = wide && de !== 0 ? 0.20 : 0.14;
        k.box(wx, 0.12, wz, { p: [e + de * 0.06, y, t + dt * 0.06], c: '#262422', m: 0.4, g: 0.55 });
        k.box(wx * 0.72, 0.032, wz * 0.72, { p: [e + de * 0.068, y - 0.055, t + dt * 0.068], c: '#ffe6b0', g: 0.25, e: em });
      };

      const privTex = parkSignTex('private');
      const privRedTex = parkSignTex('private_red');
      const towTex = parkSignTex('tow');
      const resTex = parkSignTex('reserved');

      // --- 3a. West face (e = 5.36, t = -15.41..-2.56, L = 12.85) & recessed F1 (e = 8.85) ---
      const wLen = T_SW - T_NW; // 12.85
      const w68G = new Wall(g, T_NW, E_REC, T_SW, E_REC, Y_COURT);
      w68G.build(rectCCW(0, wLen, Y_SKIRT, Y_SOFFIT), P('concrete'), DARK_68, BAY_S.map(s => ({
        s, w: 0.78, y0: 74.05, y1: 75.60, cols: 1, rows: 1, style: 'basement' as const, frosted: true, rec: 0.12,
      })));
      // 2 symmetric purple-and-gold SAE crests + 3 huge bold off-white block Σ Α Ε letters (no door).
      const crestTex = courtyardCrestTex();
      decal(crestTex, 1.48, 1.72, E_REC - 0.022, 74.78, -11.85, -Math.PI / 2, { alpha: true, rough: 0.76 });
      decal(crestTex, 1.48, 1.72, E_REC - 0.022, 74.78, -6.12, -Math.PI / 2, { alpha: true, rough: 0.76 });
      decal(courtLettersTex(), 1.78, 0.68, E_REC - 0.022, 74.80, -8.98, -Math.PI / 2, { alpha: true, rough: 0.76 });
      // All 3 horizontal-oval sconces (Dec 2024 p.3).
      for (const st of [-14.25, -8.98, -3.80]) ovalSconce(E_REC, 75.55, st, '-e');

      // Open north cantilever soffit (starts at T_NW = -15.41, NO end pier, ZERO soffit lights) + -Y collider.
      g.set(P('concrete'), SOFFIT_68);
      flatRect(T_NW, T_SW, E_W, E_REC, Y_SOFFIT, -1, true);
      // Downward-facing interior shadow-casters shielding w68G (below F2_Y[0] = 76.80 and above F3_Y[1] = 81.58).
      g.set(P('concrete'), CONC_68);
      flatRect(T_NW + 0.04, T_SW - 0.04, E_W + 0.04, E_REC + 0.80, Y_SOFFIT + 0.55, -1, false);
      flatRect(T_NW + 0.04, T_SW - 0.04, E_W + 0.04, E_NOTCH - 0.04, Y_ROOF68 - 0.12, -1, false);
      // Dark soffit perimeter edge strip including south return along t = -2.56 and north edge along t = -15.41.
      g.set(P('concrete'), FRAME);
      lbox(T_NW, T_SW, E_W, E_W + 0.06, Y_SOFFIT - 0.028, Y_SOFFIT, true);
      lbox(T_SW - 0.06, T_SW, E_W + 0.06, E_REC, Y_SOFFIT - 0.028, Y_SOFFIT, true);
      lbox(T_NW, T_NW + 0.06, E_W + 0.06, E_REC, Y_SOFFIT - 0.028, Y_SOFFIT, true);

      // West F2-F3 brick wall + 2 flat window columns + 2 canted bays.
      const w68W = new Wall(g, T_NW, E_W, T_SW, E_W, Y_BELT);
      w68W.build(rectCCW(0, wLen, Y_BELT, Y_BRK_TOP), P('brickold'), BRICK_68, [
        { s: BAY_S[1], w: 0.78, y0: F2_Y[0], y1: F2_Y[1], cols: 1, rows: 1, transom: F2_Y[2], style: 'basement' },
        { s: BAY_S[2], w: 0.78, y0: F2_Y[0], y1: F2_Y[1], cols: 1, rows: 1, transom: F2_Y[2], style: 'basement', lit: true },
        { s: BAY_S[1], w: 0.78, y0: F3_Y[0], y1: F3_Y[1], cols: 1, rows: 1, transom: F3_Y[2], style: 'basement' },
        { s: BAY_S[2], w: 0.78, y0: F3_Y[0], y1: F3_Y[1], cols: 1, rows: 1, transom: F3_Y[2], style: 'basement' },
      ]);
      addFlatWinTrim(w68W, BAY_S[1], true);
      addFlatWinTrim(w68W, BAY_S[2], true);
      cantedBay68(T_NW + BAY_S[0], E_W, -1, false, true); // -13.33
      cantedBay68(T_NW + BAY_S[3], E_W, -1, true, false); // -4.64

      // SW step wall (t = -2.56, e = 5.36..7.25, facing south; open below Y_SOFFIT).
      new Wall(g, T_SW, E_W, T_SW, E_NP_E, Y_BELT)
        .build(rectCCW(0, E_NP_E - E_W, Y_BELT, Y_BRK_TOP), P('brickold'), BRICK_68, []);

      // --- 3b. North faces (blank) & NE notch return wall w68Ret (e = 13.74) ---
      const w68NW = new Wall(g, T_NW, E_NOTCH, T_NW, E_W, Y_SOFFIT); // L = 8.38, s = 13.74 - e
      // F1 north wall spans e = 8.85..13.74 ONLY (open cantilever on 5.36..8.85).
      w68NW.build(rectCCW(0, E_NOTCH - E_REC, Y_SKIRT, Y_SOFFIT), P('concrete'), CONC_68, []);
      w68NW.build(rectCCW(0, E_NOTCH - E_W, Y_BELT, Y_BRK_TOP), P('brickold'), BRICK_68, []);
      // Small generic blue/white parking sign on w68NW F1 (matching sv_13).
      decal(towTex, 0.46, 0.34, 12.10, 75.38, T_NW - 0.02, Math.PI, { rough: 0.55 });

      const w68NE = new Wall(g, T_NE, E_E68, T_NE, E_NOTCH, Y_SOFFIT); // L = 6.35, s = 20.09 - e
      w68NE.build(rectCCW(E_E68 - E_E68_F1, E_E68 - E_NOTCH, Y_SKIRT, Y_SOFFIT), P('concrete'), CONC_68, []);
      w68NE.build(rectCCW(0, E_E68 - E_NOTCH, Y_BELT, Y_BRK_TOP), P('brickold'), BRICK_68, []);

      // w68Ret (e = 13.74, t = -12.36..-15.41, L = 3.05, s = T_NE - t; s = 0 is S, s = 3.05 is N).
      const retL = T_NE - T_NW; // 3.05
      const w68Ret = new Wall(g, T_NE, E_NOTCH, T_NW, E_NOTCH, Y_SOFFIT);
      const addRetDoor = (tN: number, tS: number, y0: number, y1: number, withDeadbolt: boolean) => {
        const dw = tS - tN, dh = y1 - y0, tc = (tN + tS) * 0.5;
        const eFr = E_NOTCH - 0.075, eLeaf = E_NOTCH - 0.10, eFace = eLeaf + 0.02;
        const fr = { c: DOOR_FR, m: 0.42, g: 0.58 };
        k.box(0.08, dh, 0.045, { p: [eFr, y0 + dh * 0.5, tN + 0.0225], ...fr });
        k.box(0.08, dh, 0.045, { p: [eFr, y0 + dh * 0.5, tS - 0.0225], ...fr });
        k.box(0.08, 0.045, dw - 0.09, { p: [eFr, y1 - 0.0225, tc], ...fr });
        k.box(0.12, 0.018, dw - 0.09, { p: [eFr, y0 + 0.009, tc], c: '#6e7275', m: 0.6, g: 0.45 });
        k.box(0.04, dh - 0.064, dw - 0.094, { p: [eLeaf, y0 + 0.018 + (dh - 0.064) * 0.5, tc], c: DOOR_CH, m: 0.30, g: 0.68 });
        // 3 silver hinges on north side
        for (const f of [0.13, 0.50, 0.87]) {
          k.cyl(0.010, 0.010, 0.095, { p: [eFace + 0.009, y0 + dh * f, tN + 0.048], c: HW_SILV, m: 0.75, g: 0.36 }, 7);
        }
        // Silver lever (and optional deadbolt + escutcheon) on south side
        const tL = tS - 0.12;
        if (withDeadbolt) {
          k.box(0.012, 0.18, 0.068, { p: [eFace + 0.006, y0 + 0.99, tL], c: HW_SILV, m: 0.78, g: 0.34 });
          k.cyl(0.022, 0.022, 0.016, { p: [eFace + 0.008, y0 + 1.18, tL], r: [0, 0, Math.PI / 2], c: HW_SILV, m: 0.78, g: 0.34 }, 8);
        } else {
          k.cyl(0.028, 0.028, 0.012, { p: [eFace + 0.006, y0 + 0.98, tL], r: [0, 0, Math.PI / 2], c: HW_SILV, m: 0.78, g: 0.34 }, 8);
        }
        k.box(0.044, 0.024, 0.11, { p: [eFace + 0.024, y0 + 0.98, tL - 0.03], c: HW_SILV, m: 0.78, g: 0.34 });
      };
      // F1 (D8): 1-step (~0.14 m) weathered concrete stoop (kept <= 14.06 so e = 14.40 entry sprint stays clear)
      // + north-side flush solid dark-charcoal metal door (t = -15.05..-14.05) + red/white PRIVATE PROPERTY sign.
      {
        const yStoop = yG_NE + 0.14, d1y1 = yStoop + 2.08;
        g.set(P('concrete'), CONC_D);
        lbox(-15.35, -13.95, E_NOTCH - 0.14, E_NOTCH + 0.32, yG_NE - 0.35, yStoop);
        cbox(-15.35, -13.95, E_NOTCH, E_NOTCH + 0.32, yG_NE - 0.35, yStoop);
        const s0 = T_NE - (-14.05), s1 = T_NE - (-15.05); // 1.69..2.69
        const hole = rectCW(s0, s1, yStoop, d1y1);
        g.set(P('concrete'), CONC_68);
        w68Ret.face(rectCCW(0, retL, Y_SKIRT, Y_SOFFIT), [hole], 0);
        g.set(P('concrete'), [58, 60, 63]);
        w68Ret.band([[s0, yStoop], [s0, d1y1], [s1, d1y1], [s1, yStoop]], -0.14, 0, 1, false);
        addRetDoor(-15.05, -14.05, yStoop, d1y1, true);
        decal(privRedTex, 0.34, 0.24, E_NOTCH + 0.02, 75.05, -13.78, Math.PI / 2, { rough: 0.55 });
      }
      // F2 (D9) & F3 (D10): narrow south (0.09 m) & north (0.31 m) brick piers, 2.65 m openings (t = -15.10..-12.45)
      // with north-side 0.95 m solid dark door + south-side 1.70 m glazed sidelight + smooth CONC_68 headers.
      {
        const sOp0 = T_NE - (-12.45), sOp1 = T_NE - (-15.10); // 0.09..2.74
        const sDiv = T_NE - (-14.15); // 1.79 (sidelight 0.09..1.79, door 1.79..2.74)
        w68Ret.build(rectCCW(0, sOp0, Y_BELT, Y_BRK_TOP), P('brickold'), BRICK_68, []);
        w68Ret.build(rectCCW(sOp1, retL, Y_BELT, Y_BRK_TOP), P('brickold'), BRICK_68, []);
        // Smooth gray-taupe concrete/stucco headers above F2 and F3 (no brick header, no glass transom).
        w68Ret.build(rectCCW(sOp0, sOp1, 78.60, Y_F3_68), P('concrete'), CONC_68, []);
        w68Ret.build(rectCCW(sOp0, sOp1, 81.45, Y_BRK_TOP), P('concrete'), CONC_68, []);
        for (const [y0, y1, lit] of [[Y_BELT, 78.60, false], [Y_F3_68, 81.45, true]] as const) {
          const h = y1 - y0, slW = sDiv - sOp0, slC = (sOp0 + sDiv) * 0.5;
          // Recessed reveal & sealed recess floor strip
          g.set(P('concrete'), [58, 60, 63]);
          w68Ret.band([[sOp0, y0], [sOp0, y1], [sOp1, y1], [sOp1, y0]], -0.14, 0, 1, false);
          g.set(P('concrete'), CONC_D);
          flatRect(-15.10, -12.45, E_NOTCH - 0.14, E_NOTCH, y0, 1, false);
          // South-side wide fixed glazed sidelight (clamp vA.x = 1.48 to suppress shader's center vertical bar)
          const ga = w68Ret.pt(sOp0, -0.125), gb = w68Ret.pt(sDiv, -0.125);
          g.set(GLASS, FRAME, 1.48, h, lit ? 3 : 2);
          g.quad([ga[0], y0, ga[1]], [gb[0], y0, gb[1]], [gb[0], y1, gb[1]], [ga[0], y1, ga[1]],
            w68Ret.wn, [0.06, 0, 1.42, 0, 1.42, h, 0.06, h]);
          // Dark perimeter frame, vertical divider mullion & 2 dark horizontal mullions on sidelight
          g.set(P('concrete'), FRAME);
          w68Ret.bar(slC, y0, slW, 0.055, -0.09, 0.065);
          w68Ret.bar(slC, y1 - 0.05, slW, 0.05, -0.09, 0.065);
          w68Ret.bar(sOp0 + 0.025, y0, 0.05, h, -0.09, 0.065);
          w68Ret.bar(sDiv, y0, 0.065, h, -0.085, 0.075);
          for (const my of [y0 + 0.72, y0 + 1.46]) {
            w68Ret.bar(slC, my - 0.022, slW - 0.04, 0.044, -0.09, 0.055);
          }
          // North-side flush solid dark-charcoal metal door (t = -15.10..-14.15, 0.95 m)
          addRetDoor(-15.10, -14.15, y0, y1, false);
        }
      }
      wallLight(E_NOTCH, 75.55, -13.55, 1, 0);
      wallLight(E_NOTCH + 0.32, 78.85, T_NE, 0, -1);
      wallLight(E_NOTCH + 0.32, 81.75, T_NE, 0, -1);

      // --- 3c. East face (t = 0.49..-12.36, L = 12.85, s = 0.49 - t) ---
      const eLen = T_SE68 - T_NE; // 12.85
      const w68EF1 = new Wall(g, T_SE68, E_E68_F1, T_NE, E_E68_F1, Y_SOFFIT);
      w68EF1.build(rectCCW(0, eLen, Y_SKIRT, Y_SOFFIT), P('concrete'), CONC_68, BAY_S.map(s => ({
        s, w: 0.78, y0: 74.55, y1: 75.62, cols: 1, rows: 1, style: 'basement' as const, rec: 0.14,
      })));
      wallLight(E_E68_F1, 75.78, -8.75, 1, 0);
      wallLight(E_E68_F1, 75.78, -3.05, 1, 0);
      kPipe([E_E68_F1 + 0.018, 75.80, -11.20], [E_E68_F1 + 0.018, 75.80, -0.15], 0.011, '#4c4e4b', 0.45, 0.55, 6);
      // Generic parking/towing signs (no real business names or phone numbers).
      decal(privTex, 0.34, 0.24, E_E68_F1 + 0.02, 74.45, -0.35, Math.PI / 2, { rough: 0.88, metal: 0 });
      decal(towTex, 0.60, 0.43, E_E68_F1 + 0.02, 75.15, -5.93, Math.PI / 2, { rough: 0.88, metal: 0 });
      for (const st of [-5.93, -8.80, -11.45]) {
        decal(resTex, 0.28, 0.40, E_E68_F1 + 0.02, 74.12, st, Math.PI / 2, { rough: 0.88, metal: 0 });
      }

      const w68E = new Wall(g, T_SE68, E_E68, T_NE, E_E68, Y_SOFFIT);
      w68E.build(rectCCW(0, eLen, Y_BELT, Y_BRK_TOP), P('brickold'), BRICK_68, [
        { s: BAY_S[1], w: 0.78, y0: F2_Y[0], y1: F2_Y[1], cols: 1, rows: 1, transom: F2_Y[2], style: 'basement', lit: true },
        { s: BAY_S[2], w: 0.78, y0: F2_Y[0], y1: F2_Y[1], cols: 1, rows: 1, transom: F2_Y[2], style: 'basement' },
        { s: BAY_S[1], w: 0.78, y0: F3_Y[0], y1: F3_Y[1], cols: 1, rows: 1, transom: F3_Y[2], style: 'basement' },
        { s: BAY_S[2], w: 0.78, y0: F3_Y[0], y1: F3_Y[1], cols: 1, rows: 1, transom: F3_Y[2], style: 'basement', lit: true },
      ]);
      addFlatWinTrim(w68E, BAY_S[1], false, false);
      addFlatWinTrim(w68E, BAY_S[2], false, false);
      cantedBay68(T_NE + BAY_S[0], E_E68, 1, true, false); // -10.28
      cantedBay68(T_NE + BAY_S[3], E_E68, 1, false, true); // -1.59

      // --- 3d. South face (t = 0.49, e = 13.40..20.09, completely blank) ---
      const w68S = new Wall(g, T_SE68, E_E25, T_SE68, E_E68, Y_SOFFIT);
      w68S.build(rectCCW(0, E_E68_F1 - E_E25, Y_SKIRT, Y_SOFFIT), P('concrete'), CONC_68, []);
      w68S.build(rectCCW(0, E_E68 - E_E25, Y_BELT, Y_BRK_TOP), P('brickold'), BRICK_68, []);
      // LED wall-pack near e = 14.0, y = 75.65 + thin horizontal conduit east to SE corner.
      wallLight(14.00, 75.65, T_SE68, 0, 1, -0.45, true);
      kPipe([14.10, 75.68, T_SE68 + 0.016], [E_E68_F1, 75.68, T_SE68 + 0.016], 0.011, '#585a56', 0.45, 0.55, 6);
      // Vertical dark conduit on F2-F3 brick at e = 15.80 (crosses cream belt, stops strictly at Y_SOFFIT; NOT on F1)
      // + telecom anchor at (e = 15.80, y = 79.50, t = 0.49) for Part 4's Wire 2.
      kPipe([15.80, Y_SOFFIT, T_SE68 + 0.054], [15.80, Y_BELT + 0.01, T_SE68 + 0.054], 0.016, COND_DK, 0.45, 0.55, 6);
      kPipe([15.80, Y_BELT + 0.01, T_SE68 + 0.054], [15.80, Y_BELT + 0.06, T_SE68 + 0.024], 0.016, COND_DK, 0.45, 0.55, 6);
      kPipe([15.80, Y_BELT + 0.06, T_SE68 + 0.024], [15.80, 79.50, T_SE68 + 0.024], 0.016, COND_DK, 0.45, 0.55, 6);
      k.box(0.07, 0.09, 0.04, { p: [15.80, 79.50, T_SE68 + 0.02], c: '#2e2f30', m: 0.55, g: 0.48 });
      k.cyl(0.022, 0.022, 0.05, { p: [15.80, 79.50, T_SE68 + 0.05], r: [Math.PI / 2, 0, 0], c: '#6e7276', m: 0.65, g: 0.4 }, 8);

      // --- 3e. Continuous F2 belt (76.00..76.43), parapet fascia (82.15..82.57) & flat roof (81.84) ---
      // Corners are partitioned with zero overlap; w68Ret & w68NE belts stop at Y_BELT - SLAB under F2 landing
      // to eliminate the old 4 cm coplanar z-fight at y = 76.43.
      const belt = (t0: number, t1: number, e0: number, e1: number, y1 = Y_BELT) => {
        g.set(P('concrete'), FASCIA_68);
        lbox(t0, t1, e0, e1, Y_SOFFIT, y1, true);
      };
      belt(T_NW - 0.04, T_SW + 0.04, E_W - 0.04, E_W);                      // west (clears overhang soffit E_W..E_REC)
      belt(T_SW, T_SW + 0.04, E_W, E_NP_E);                                // SW step
      belt(T_NW - 0.04, T_NW, E_W, E_NOTCH);                               // north (west half)
      belt(T_NW, T_NE, E_NOTCH, E_NOTCH + 0.03, Y_BELT - SLAB);            // w68Ret (below F2 landing soffit)
      belt(T_NE - 0.04, T_NE, E_NOTCH + 0.03, 14.94, Y_BELT - SLAB);       // north E (below F2 landing soffit)
      belt(T_NE - 0.04, T_NE, 14.94, E_E68_F1);                            // north E (east of F2 landing)
      belt(T_NE - 0.04, T_SE68 + 0.04, E_E68_F1, E_E68 + 0.04);            // east (also seals 0.12 m F1 inset soffit)
      belt(T_SE68, T_SE68 + 0.04, E_E25, E_E68_F1);                        // south
      // Subtle dark shadow-drip strip directly beneath belt on solid F1 walls (not across open cantilever).
      g.set(P('concrete'), [72, 69, 63]);
      lbox(T_NE, T_SE68, E_E68_F1, E_E68_F1 + 0.022, Y_SOFFIT - 0.075, Y_SOFFIT, true);
      lbox(T_SE68, T_SE68 + 0.022, E_E25, E_E68_F1, Y_SOFFIT - 0.075, Y_SOFFIT, true);
      lbox(T_NW - 0.022, T_NW, E_REC, E_NOTCH, Y_SOFFIT - 0.075, Y_SOFFIT, true);
      lbox(T_NE - 0.022, T_NE, E_NOTCH, E_E68_F1, Y_SOFFIT - 0.075, Y_SOFFIT, true);

      // Perimeter parapet fascia (82.15..82.57), inner curb (81.84..82.15) & perimeter parapet colliders.
      // NO interior dividing parapet along t = -2.56 (e = 7.25..13.40) or e = 13.40 (t = -2.56..0.49).
      g.set(P('concrete'), FASCIA_68);
      const parSegs: [number, number, number, number][] = [
        [T_NW - 0.04, T_SW + 0.04, E_W - 0.04, E_W + 0.24],         // west
        [T_SW - 0.24, T_SW + 0.04, E_W + 0.24, E_NP_E],              // SW step stub (e = 5.36..7.25)
        [T_NW - 0.04, T_NW + 0.24, E_W + 0.24, E_NOTCH + 0.04],     // north (west half)
        [T_NW + 0.24, T_NE + 0.24, E_NOTCH - 0.24, E_NOTCH + 0.04], // NE notch return
        [T_NE - 0.04, T_NE + 0.24, E_NOTCH + 0.04, E_E68 - 0.24],   // north (east half)
        [T_NE - 0.04, T_SE68 + 0.04, E_E68 - 0.24, E_E68 + 0.04],   // east
        [T_SE68 - 0.24, T_SE68 + 0.04, E_E25, E_E68 - 0.24],        // south
      ];
      for (const [t0, t1, e0, e1] of parSegs) {
        lbox(t0, t1, e0, e1, Y_BRK_TOP, Y_PAR68, true);
        cbox(t0, t1, e0, e1, Y_ROOF68, Y_PAR68);
      }
      // Inner curb sealing Y_ROOF68..Y_BRK_TOP (inset 0.02 m from exterior brick to prevent z-fighting).
      lbox(T_NW + 0.02, T_SW - 0.02, E_W + 0.02, E_W + 0.24, Y_ROOF68, Y_BRK_TOP);
      lbox(T_SW - 0.24, T_SW - 0.02, E_W + 0.24, E_NP_E, Y_ROOF68, Y_BRK_TOP);
      lbox(T_NW + 0.02, T_NW + 0.24, E_W + 0.24, E_NOTCH - 0.02, Y_ROOF68, Y_BRK_TOP);
      lbox(T_NW + 0.24, T_NE + 0.24, E_NOTCH - 0.24, E_NOTCH - 0.02, Y_ROOF68, Y_BRK_TOP);
      lbox(T_NE + 0.02, T_NE + 0.24, E_NOTCH - 0.02, E_E68 - 0.24, Y_ROOF68, Y_BRK_TOP);
      lbox(T_NE + 0.02, T_SE68 - 0.02, E_E68 - 0.24, E_E68 - 0.02, Y_ROOF68, Y_BRK_TOP);
      lbox(T_SE68 - 0.24, T_SE68 - 0.02, E_E25, E_E68 - 0.24, Y_ROOF68, Y_BRK_TOP);

      // Continuous flat roof membrane (collide = false; 1968 cboxes provide the single Y_ROOF68 top collider).
      g.set(P('gravelroof'), ROOF_68);
      flatRect(T_NW, T_SW, E_W, E_NOTCH, Y_ROOF68, 1, false);
      flatRect(T_NE, T_SE68, E_NOTCH, E_E68, Y_ROOF68, 1, false);
      flatRect(T_SW, T_SE68, E_E25, E_NOTCH, Y_ROOF68, 1, false);
      // Small low roof vents/pipes/drain (clear of (-9.00, 10.50) raycast probe).
      for (const [vt, ve, vh] of [[-10.8, 9.2, 0.42], [-6.6, 16.6, 0.36]] as const) {
        k.cyl(0.14, 0.16, 0.04, { p: [ve, Y_ROOF68 + 0.02, vt], c: '#5c6064', m: 0.4, g: 0.6 }, 10);
        k.cyl(0.055, 0.055, vh, { p: [ve, Y_ROOF68 + vh * 0.5, vt], c: '#7a7f84', m: 0.6, g: 0.45 }, 8);
      }
      k.cyl(0.13, 0.13, 0.22, { p: [11.8, Y_ROOF68 + 0.11, -7.8], c: '#868b90', m: 0.55, g: 0.45 }, 10);
      k.cyl(0.24, 0.20, 0.07, { p: [11.8, Y_ROOF68 + 0.25, -7.8], c: '#94999e', m: 0.55, g: 0.45 }, 12);
      k.box(0.42, 0.20, 0.42, { p: [15.8, Y_ROOF68 + 0.10, -3.6], c: '#8b9094', m: 0.5, g: 0.5 });
      k.cyl(0.14, 0.14, 0.025, { p: [12.2, Y_ROOF68 + 0.012, -11.6], c: '#3d4043', m: 0.5, g: 0.6 }, 10);

      // 1968 wing colliders (exact F1 e = 8.85..20.09 & F2/F3 e = 5.36..20.09 minus notch/dogtrot; open cantilever).
      cbox(T_NW, T_SW, E_REC, E_NOTCH, Y_SKIRT, Y_ROOF68);
      cbox(T_NW, T_SW, E_W, E_REC, Y_SOFFIT, Y_ROOF68);
      cbox(T_NE, T_SE68, E_NOTCH, E_E68, Y_SKIRT, Y_ROOF68);
      cbox(T_SW, T_SE68, E_E25, E_NOTCH, Y_SKIRT, Y_ROOF68);

      // --- 3f. NE 3-story cantilevered switchback stair (e = 13.74..18.19, t = -15.41..-12.36, 34R = 9+9+8+8) ---
      {
        const RAIL_H = 0.96, MID_H = 0.48;
        const eW0 = E_NOTCH, eW1 = 14.94, eE0 = 16.99, eE1 = 18.19; // 1.20 W + 2.05 run + 1.20 E = 4.45 m
        const yG = yG_NE, yM1 = 74.82, yF2 = Y_BELT, yM2 = 77.86, yF3 = Y_F3_68;
        const SOFFIT_C: V3 = [82, 79, 73];
        const NE_PIPE = '#2b2d30';
        const tS0 = -13.85, tS1 = T_NE; // south flights (F1, F3): 1.49 m, ctr -13.105
        const tN0 = T_NW, tN1 = -13.92; // north flights (F2, F4): 1.49 m, flush with T_NW, ctr -14.665

        // 0.18 m landing slabs: weathered CONC_D top/edges, darker gray-taupe soffit + downward (-Y) collider.
        const landing = (e0: number, e1: number, y: number) => {
          g.set(P('concrete'), CONC_D);
          lbox(T_NW, T_NE, e0, e1, y - SLAB, y, false);
          g.set(P('concrete'), SOFFIT_C);
          flatRect(T_NW, T_NE, e0, e1, y - SLAB, -1, true);
          cbox(T_NW, T_NE, e0, e1, y - SLAB, y);
        };
        landing(eE0, eE1, yM1); // M1 (soffit 74.64)
        landing(eW0, eW1, yF2); // F2 (soffit 76.25)
        landing(eE0, eE1, yM2); // M2 (soffit 77.68)
        landing(eW0, eW1, yF3); // F3 (soffit 79.11)

        // Open 2-rail dark-gray/black tubular steel pipe railing (top + 1 mid-rail, NO pickets, NO bottom rail).
        const pipeRail = (
          t0: number, e0: number, y0: number, t1: number, e1: number, y1: number,
          nBays: number, skipStart = false, skipEnd = false, collide = true,
        ) => {
          const sloped = Math.abs(y1 - y0) > 0.05;
          kPipe([e0, y0 + RAIL_H, t0], [e1, y1 + RAIL_H, t1], 0.020, NE_PIPE, 0.55, 0.48, 7);
          kPipe([e0, y0 + MID_H, t0], [e1, y1 + MID_H, t1], 0.014, NE_PIPE, 0.55, 0.48, 6);
          for (let i = 0; i <= nBays; i++) {
            if ((i === 0 && skipStart) || (i === nBays && skipEnd)) continue;
            const f = i / nBays;
            const pt = t0 + (t1 - t0) * f, pe = e0 + (e1 - e0) * f, py = y0 + (y1 - y0) * f;
            // Embed intermediate sloped-rail posts 0.12 m into the concrete step/waist so they never float at a riser.
            const embed = sloped && i > 0 && i < nBays ? 0.12 : (sloped && i === 0 && y0 < yM1 - 0.5 ? 0.06 : 0.02);
            const ph = RAIL_H + embed;
            k.cyl(0.019, 0.019, ph, { p: [pe, py - embed + ph * 0.5, pt], c: NE_PIPE, m: 0.55, g: 0.48 }, 7);
          }
          if (collide) {
            col.quad(toV(t0, e0, y0), toV(t1, e1, y1), toV(t1, e1, y1 + RAIL_H), toV(t0, e0, y0 + RAIL_H));
          }
        };

        const stairFlight = (
          t0: number, t1: number, e0: number, y0: number, e1: number, y1: number,
          nTreads: number, railN: boolean, railS: boolean, skirtBot = false,
        ) => {
          const de = e1 - e0, dy = y1 - y0, sgn = de >= 0 ? 1 : -1, wt = t1 - t0;
          const yR = dy / (nTreads + 1), tr = Math.abs(de) / nTreads;
          const nRiser = toN(0, -sgn), nN = toN(-1, 0), nS = toN(1, 0);
          // Sawtooth weathered-concrete treads, risers & side triangles.
          g.set(P('concrete'), CONC_D);
          for (let i = 0; i < nTreads; i++) {
            const ea = e0 + de * (i / nTreads), eb = e0 + de * ((i + 1) / nTreads);
            const yb = y0 + yR * i, yt = yb + yR;
            const ybR = (i === 0 && skirtBot) ? y0 - SLAB : yb;
            g.quad(toV(t0, ea, yt), toV(t1, ea, yt), toV(t1, eb, yt), toV(t0, eb, yt), [0, 1, 0], [0, 0, wt, 0, wt, tr, 0, tr]);
            g.quad(toV(t0, ea, ybR), toV(t1, ea, ybR), toV(t1, ea, yt), toV(t0, ea, yt), nRiser, [0, 0, wt, 0, wt, yt - ybR, 0, yt - ybR]);
            g.tri(toV(t0, ea, yb), toV(t0, ea, yt), toV(t0, eb, yt), nN, [0, 0, 0, yR, tr, yR]);
            g.tri(toV(t1, ea, yb), toV(t1, ea, yt), toV(t1, eb, yt), nS, [0, 0, 0, yR, tr, yR]);
          }
          // If yR ever exceeds SLAB, seal the sliver below the upper landing's vertical edge.
          if (yR > SLAB + 1e-4) {
            const yTopR0 = y1 - yR, yTopR1 = y1 - SLAB;
            g.quad(toV(t0, e1, yTopR0), toV(t1, e1, yTopR0), toV(t1, e1, yTopR1), toV(t0, e1, yTopR1),
              nRiser, [0, 0, wt, 0, wt, yTopR1 - yTopR0, 0, yTopR1 - yTopR0]);
          }
          // Slanted darker gray-taupe waist soffit & side stringers meeting both 0.18 m landing soffits flush.
          g.set(P('concrete'), SOFFIT_C);
          const eExt = e1 + de / nTreads, runExt = Math.abs(eExt - e0), sl = Math.hypot(runExt, dy);
          const nBot = toN(0, dy * sgn, -runExt);
          g.quad(toV(t0, e0, y0 - SLAB), toV(t1, e0, y0 - SLAB), toV(t1, eExt, y1 - SLAB), toV(t0, eExt, y1 - SLAB),
            nBot, [0, 0, wt, 0, wt, sl, 0, sl]);
          const yW1 = y1 - yR;
          for (const [ts, nsV] of [[t0, nN], [t1, nS]] as const) {
            g.quad(toV(ts, e0, y0 - SLAB), toV(ts, e1, yW1 - SLAB), toV(ts, e1, yW1), toV(ts, e0, y0),
              nsV, [0, 0, sl, 0, sl, SLAB, 0, SLAB]);
            g.tri(toV(ts, e1, yW1 - SLAB), toV(ts, eExt, y1 - SLAB), toV(ts, e1, y1 - SLAB),
              nsV, [0, 0, tr, yR, 0, yR]);
          }
          // Smooth walkable ramp collider (+Y normal).
          const [eLo, yLo, eHi, yHi] = e0 < e1 ? [e0, y0, e1, y1] : [e1, y1, e0, y0];
          colQuadY(toV(t0, eLo, yLo), toV(t1, eLo, yLo), toV(t1, eHi, yHi), toV(t0, eHi, yHi), true);
          if (railN) pipeRail(t0 + 0.04, e0, y0, t0 + 0.04, e1, y1, 2);
          if (railS) pipeRail(t1 - 0.04, e0, y0, t1 - 0.04, e1, y1, 2);
        };

        stairFlight(tS0, tS1, eW1, yG, eE0, yM1, 8, true, false, true);  // F1: 9R / 8T (S, -> E)
        stairFlight(tN0, tN1, eE0, yM1, eW1, yF2, 8, true, true, false); // F2: 9R / 8T (N, -> W)
        stairFlight(tS0, tS1, eW1, yF2, eE0, yM2, 7, true, false, false); // F3: 8R / 7T (S, -> E)
        stairFlight(tN0, tN1, eE0, yM2, eW1, yF3, 7, true, true, false); // F4: 8R / 7T (N, -> W)

        // Short center-divider U-returns bridging adjacent flight rails at M1, F2, and M2.
        for (const [pe, py] of [[eE0, yM1], [eW1, yF2], [eE0, yM2]] as const) {
          pipeRail(tN1 - 0.04, pe, py, tS0 + 0.04, pe, py, 1, true, true, false);
        }
        // Landing perimeter 2-rail pipe railings (flight openings left clear; skip duplicate shared posts).
        const tRN = T_NW + 0.04, tRS = T_NE - 0.03, eRE = eE1 - 0.04;
        for (const ym of [yM1, yM2]) {
          pipeRail(tRN, eE0, ym, tRN, eRE, ym, 1, true, false);
          pipeRail(tRN, eRE, ym, tRS, eRE, ym, 2, true, false);
        }
        pipeRail(tRN, eW0 + 0.03, yF2, tRN, eW1, yF2, 1, false, true);
        pipeRail(tRN, eW0 + 0.03, yF3, tRN, eW1, yF3, 1, false, true);
        pipeRail(tN1 - 0.04, eW1, yF3, tRS, eW1, yF3, 1, true, false); // close south half of F3 east edge
      }

      // --- 3g. North-lot basketball hoop (opaque white backboard, 0.95 m gooseneck facing north) ---
      const yHoopN = tat(-15.65, 9.65);
      addHoop(-15.65, 9.65, yHoopN, yHoopN + 3.05, -1, 0, 0.95, { clearBoard: false, gooseneck: true });
    }

    // -----------------------------------------------------------------------
    // 4. NW Courtyard (Y_COURT = 73.56, north wall e = -3.51..8.85)
    // -----------------------------------------------------------------------
    {
      const tNWIn = -15.20; // north courtyard wall is t = -15.41..-15.20
      const yNW = 75.30;    // leaves 0.70 m open air below Y_SOFFIT = 76.00 (0.78 m above pierced brick)
      const ySk = 72.40;
      const tParS = -2.34;  // upper north terrace parapet t = -2.56..-2.34
      const CEDAR: V3 = [150, 110, 68];
      const CEDAR_RAIL: V3 = [142, 102, 60];

      // Local alpha-tested foliage-card helper for courtyard planters (Node-safe when tex is null).
      type CCluster = [number, number, number, number, number, number, number]; // [e, y, t, rx, ry, rz, count]
      const mkCourtBush = (
        tex: THREE.CanvasTexture | null, clusters: CCluster[], seed: number,
        opts: { tint?: THREE.ColorRepresentation; szMin?: number; szMax?: number; alpha?: number } = {},
      ) => {
        if (!tex || !clusters.length) return;
        const R = new Rng(seed), lp: number[] = [], ln: number[] = [], lu: number[] = [], li: number[] = [];
        const V = THREE.Vector3, up = new V(0, 1, 0);
        const s0 = opts.szMin ?? 0.38, s1 = opts.szMax ?? 0.62;
        for (const [e, y, t, rx, ry, rz, count] of clusters) {
          const ctr = new V(e, y, t);
          for (let i = 0; i < count; i++) {
            const th = R.r(0, Math.PI * 2), ph = Math.acos(R.r(-0.65, 1)), rad = 0.35 + 0.65 * Math.cbrt(R.n());
            const p = new V(e + Math.sin(ph) * Math.cos(th) * rx * rad, y + Math.cos(ph) * ry * rad, t + Math.sin(ph) * Math.sin(th) * rz * rad);
            const out = p.clone().sub(ctr).normalize();
            const nrm = out.clone().lerp(new V(R.r(-1, 1), R.r(-0.2, 1), R.r(-1, 1)), 0.5).normalize();
            const ref = new V(R.r(-1, 1), R.r(-1, 1), R.r(-1, 1)).normalize();
            const u = new V().crossVectors(nrm, ref);
            if (u.lengthSq() < 1e-4) u.set(1, 0, 0); else u.normalize();
            const v = new V().crossVectors(nrm, u);
            const sz = R.r(s0, s1) * Math.min(1.15, Math.max(0.55, (rx + rz) * 0.65));
            const q = out.clone().lerp(up, 0.42).normalize();
            const base = lp.length / 3;
            for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const) {
              lp.push(p.x + (u.x * a + v.x * b) * sz, p.y + (u.y * a + v.y * b) * sz, p.z + (u.z * a + v.z * b) * sz);
              ln.push(q.x, q.y, q.z);
              lu.push(a + 0.5, b + 0.5);
            }
            li.push(base, base + 1, base + 2, base, base + 2, base + 3);
          }
        }
        const bg = new THREE.BufferGeometry();
        bg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
        bg.setAttribute('normal', new THREE.Float32BufferAttribute(ln, 3));
        bg.setAttribute('uv', new THREE.Float32BufferAttribute(lu, 2));
        bg.setIndex(li);
        bg.computeBoundingSphere();
        const m = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({
          map: tex, color: opts.tint ?? 0xffffff, alphaTest: opts.alpha ?? 0.34, side: THREE.DoubleSide, roughness: 0.88,
        }));
        m.castShadow = m.receiveShadow = true;
        m.matrixAutoUpdate = false;
        m.updateMatrix();
        localGroup.add(m);
      };

      // Sloped transition apron (t0 north -> t1 south) handling terrain cross-slope with 2 exact-normal tris + skirts.
      const addNorthApron = (t0: number, t1: number, e0: number, e1: number, yTop: number, colC: V3) => {
        const yW = tat(t0, e0) - 0.015, yE = tat(t0, e1) - 0.015;
        const yBot = Math.min(yW, yE, tat(t1, e0), tat(t1, e1)) - 0.30;
        const A = toV(t0, e0, yW), B = toV(t1, e0, yTop), C = toV(t1, e1, yTop), D = toV(t0, e1, yE);
        const dt = t1 - t0, de = e1 - e0;
        const triN = (p: V3, q: V3, r: V3): V3 => {
          const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2];
          const vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
          let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
          if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = Math.hypot(nx, ny, nz) || 1;
          return [nx / l, ny / l, nz / l];
        };
        g.set(P('concrete'), colC);
        g.tri(A, B, C, triN(A, B, C), [0, 0, dt, 0, dt, de]);
        g.tri(A, C, D, triN(A, C, D), [0, 0, dt, de, 0, de]);
        g.quad(toV(t0, e0, yBot), toV(t1, e0, yBot), B, A, toN(0, -1), [0, 0, dt, 0, dt, yTop - yBot, 0, yW - yBot]);
        g.quad(toV(t1, e1, yBot), toV(t0, e1, yBot), D, C, toN(0, 1), [0, 0, dt, 0, dt, yE - yBot, 0, yTop - yBot]);
        colTriY(A, B, C, true);
        colTriY(A, C, D, true);
      };

      // --- 4a. Patio slab (Y_COURT = 73.56) ---
      // Stops at t = -15.20 behind the pierced-brick north wall (sealing under-slab view); extends to -15.41 in NE opening.
      g.set(P('concrete'), CONC_D);
      lbox(tNWIn, T_SW, -2.00, E_REC, ySk, Y_COURT);
      lbox(T_NW, tNWIn, 7.60, E_REC, ySk, Y_COURT);
      // Single seamless collider across the entire patio & NE opening threshold (zero sprint-seam).
      cbox(T_NW, T_SW, -2.00, E_REC, ySk, Y_COURT);
      // Subtle weathered cedar/expansion grid-joint lines on the open patio (12 tris, no collider).
      g.set(P('concrete'), [104, 101, 95]);
      for (const jt of [-12.20, -9.80, -7.40]) {
        flatRect(jt - 0.014, jt + 0.014, -1.45, E_REC - 0.02, Y_COURT + 0.005, 1, false);
      }
      for (const je of [0.60, 3.00, 5.40]) {
        const jt0 = je > 4.8 ? -12.58 : -14.48;
        flatRect(jt0, -5.02, je - 0.014, je + 0.014, Y_COURT + 0.006, 1, false);
      }

      // --- 4b. North courtyard wall (t = -15.41..-15.20, e = -3.51..8.85, NO BRICK_25 pilasters) ---
      const nConcPair = (ea: number, eb: number) => {
        const em = (ea + eb) * 0.5;
        g.set(P('concrete'), WALL_GR);
        lbox(T_NW, tNWIn, ea, em - 0.01, ySk, yNW);
        lbox(T_NW, tNWIn, em + 0.01, eb, ySk, yNW);
        g.set(P('concrete'), [46, 46, 40]);
        lbox(T_NW + 0.02, tNWIn - 0.02, em - 0.01, em + 0.01, ySk, yNW - 0.01);
        cbox(T_NW, tNWIn, ea, eb, ySk, yNW);
      };
      // e = -3.51..-2.22: single flat-topped concrete panel (meets Part 4's west screen wall at E_SW_IN = -3.51).
      g.set(P('concrete'), WALL_GR);
      lbox(T_NW, tNWIn, E_SW_IN, -2.22, Y_SKIRT, yNW);
      cbox(T_NW, tNWIn, E_SW_IN, -2.22, ySk, yNW);
      // e = -2.22..-0.45 (1.77 m): NW opening + 1.40 m sloped asphalt/concrete transition apron to Y_NW_LAND.
      addNorthApron(-16.81, T_NW, -2.22, -0.45, Y_NW_LAND, [94, 94, 92]);
      // e = -0.45..1.35: pierced brick (0.08 m lower = 75.22) + slim flush end-caps sealing exposed west edge
      // (split around addPiercedBrickPanel's 0.76..0.92 m mid-band so zero coplanar face at e = -0.45).
      const tNWMid = (T_NW + tNWIn) * 0.5, yPB = yNW - 0.08; // -15.305, 75.22
      addPiercedBrickPanel(tNWMid, -0.45, tNWMid, 1.35, 73.20, yPB, 0.14, true);
      g.set(P('brickold'), [114, 78, 55]);
      lbox(tNWMid - 0.065, tNWMid + 0.065, -0.45, -0.40, 73.24, yPB - 0.92);
      lbox(tNWMid - 0.065, tNWMid + 0.065, -0.45, -0.40, yPB - 0.76, yPB - 0.16);
      // e = 1.35..3.85: paired concrete; e = 3.85..5.10: pierced brick; e = 5.10..7.60: paired concrete + S return.
      nConcPair(1.35, 3.85);
      addPiercedBrickPanel(tNWMid, 3.85, tNWMid, 5.10, 73.20, yPB, 0.14, true);
      nConcPair(5.10, 7.60);
      g.set(P('concrete'), WALL_GR);
      lbox(tNWIn, -14.60, 7.39, 7.60, Y_COURT, yNW); // short south return at e = 7.60 (keeps NE open 1.25 m)
      cbox(tNWIn, -14.60, 7.39, 7.60, Y_COURT, yNW);
      // e = 7.60..8.85 (1.25 m): NE opening under 1968 overhang + 0.80 m sloped apron to Y_COURT.
      addNorthApron(-16.21, T_NW, 7.60, E_REC, Y_COURT, CONC_D);

      // --- 4c. NW 5'-0" landing (73.96), NW 4-riser stair, 9'-0" cheek wall & 1:20 sloped walks ---
      g.set(P('concrete'), CONC);
      lbox(tNWIn, -13.89, E_SW_IN + 0.002, -0.45, ySk, Y_NW_LAND);
      lbox(T_NW, tNWIn, -2.22, -0.45, ySk, Y_NW_LAND);
      cbox(T_NW, -13.89, E_SW_IN, -0.45, ySk, Y_NW_LAND);
      // NW 4-riser stair (t = -13.89..-12.81, e = -2.00..-0.45, 3T x 0.36, 4R x 0.10, 73.96 -> 73.56).
      for (let i = 0; i < 3; i++) {
        const ta = -13.89 + i * 0.36;
        lbox(ta, ta + 0.36, -2.00, -0.45, Y_COURT, Y_NW_LAND - (i + 1) * 0.10);
      }
      colQuadY(
        toV(-13.89, -2.00, Y_NW_LAND), toV(-12.81, -2.00, Y_COURT),
        toV(-12.81, -0.45, Y_COURT), toV(-13.89, -0.45, Y_NW_LAND),
        true,
      );
      // NW 9'-0" cheek wall (t = -15.23..-12.67, e = -0.45..-0.25, y = 73.56..74.76; meets PB1 south face cleanly).
      g.set(P('brickold'), BRICK_25);
      lbox(-15.23, -12.67, -0.45, -0.25, ySk, 74.68);
      g.set(P('brickold'), BRICK_25D);
      lbox(-15.23, -12.655, -0.465, -0.235, 74.68, 74.76, true);
      cbox(-15.23, -12.67, -0.45, -0.25, Y_COURT, 74.76);

      // 1:20 N-S sloped concrete walk (t = -13.89..-2.56, e = -3.51..-2.22, 73.96 -> 74.10)
      // + flat 74.10 corner (t = -2.56..0.00, e = -3.51..-2.22) meeting Part 4's raised west terrace at t = 0.00.
      g.set(P('concrete'), CONC);
      roofQuad(
        [-13.89, E_SW_IN, Y_NW_LAND], [T_SW, E_SW_IN, Y_W_TERR],
        [T_SW, -2.22, Y_W_TERR], [-13.89, -2.22, Y_NW_LAND],
        true,
      );
      flatRect(T_SW, T_NP, E_SW_IN, -2.22, Y_W_TERR, 1, false);
      cbox(T_SW, T_NP, E_SW_IN, -2.22, Y_SKIRT, Y_W_TERR);

      // Solid dark retaining wall face at e = -3.51 (facing -e, Y_SKIRT..walkY(t)) behind Part 4's pierced-brick wall.
      g.set(P('concrete'), [46, 44, 40]);
      const nW = toN(0, -1);
      const retQuad = (t0: number, t1: number, yt0: number, yt1: number) => {
        const dt = t1 - t0;
        g.quad(
          toV(t0, E_SW_IN, Y_SKIRT), toV(t1, E_SW_IN, Y_SKIRT),
          toV(t1, E_SW_IN, yt1), toV(t0, E_SW_IN, yt0),
          nW, [0, 0, dt, 0, dt, yt1 - Y_SKIRT, 0, yt0 - Y_SKIRT],
        );
      };
      retQuad(tNWIn, -13.89, Y_NW_LAND, Y_NW_LAND);
      retQuad(-13.89, T_SW, Y_NW_LAND, Y_W_TERR);
      retQuad(T_SW, T_NP, Y_W_TERR, Y_W_TERR);

      // 1:20 E-W sloped link (t = -2.34..0.00, e = -2.22..1.50, 74.10 -> 74.28) + tiny 1 cm lip seal at t = 0.00.
      g.set(P('concrete'), CONC);
      roofQuad(
        [tParS, -2.22, Y_W_TERR], [T_NP, -2.22, Y_W_TERR],
        [T_NP, 1.50, Y_N_TERR], [tParS, 1.50, Y_N_TERR],
        true,
      );
      const yLink2 = Y_W_TERR + (0.22 / 3.72) * (Y_N_TERR - Y_W_TERR); // 74.1106 at e = -2.00
      g.quad(
        toV(T_NP, -2.22, Y_W_TERR - 0.12), toV(T_NP, -2.00, Y_W_TERR - 0.12),
        toV(T_NP, -2.00, yLink2), toV(T_NP, -2.22, Y_W_TERR),
        toN(1, 0), [0, 0, 0.22, 0, 0.22, 0.13, 0, 0.12],
      );
      // SW return wall (t = 0.00..0.24, e = -2.00..0.00, y = 74.10..75.10; leaves 1.51 m = 5'-0" gap to west terrace).
      g.set(P('brickold'), BRICK_25);
      lbox(T_NP, 0.24, -2.00, E_NP, ySk, 75.02);
      g.set(P('brickold'), BRICK_25D);
      lbox(T_NP - 0.015, 0.255, -2.015, E_NP, 75.02, 75.10, true);
      cbox(T_NP, 0.24, -2.00, E_NP, Y_W_TERR, 75.10);

      // --- 4d. Continuous inner west brick wall, SW & NE planters, BBQ & built-in bench ---
      // Inner W brick wall (t = -13.89..-5.00, e = -2.22..-2.00, 1.20 m tall, NO gap; SW planter continues -5.00..-2.56).
      g.set(P('brickold'), BRICK_25);
      lbox(-13.89, -5.00, -2.22, -2.00, ySk, 74.68);
      g.set(P('brickold'), BRICK_25D);
      lbox(-13.905, -5.00, -2.238, -1.982, 74.68, 74.76, true);
      cbox(-13.89, -5.00, -2.22, -2.00, Y_COURT, 74.76);

      // SW raised brick planter (t = -5.00..-2.56, e = -2.22..-1.40, y = 73.56..75.15; 0.22 W + 0.38 soil + 0.22 E).
      g.set(P('brickold'), BRICK_25);
      lbox(-5.00, T_SW, -2.22, -2.00, ySk, 75.07);
      lbox(-5.00, T_SW, -1.62, -1.40, Y_COURT, 75.07);
      lbox(-5.00, -4.78, -2.00, -1.62, Y_COURT, 75.07);
      lbox(-2.78, T_SW, -2.00, -1.62, Y_COURT, 75.07);
      g.set(P('brickold'), BRICK_25D);
      lbox(-5.015, T_SW, -2.235, -1.99, 75.07, 75.15, true);
      lbox(-5.015, T_SW, -1.63, -1.385, 75.07, 75.15, true);
      lbox(-5.015, -4.77, -1.99, -1.63, 75.07, 75.15, true);
      lbox(-2.79, T_SW, -1.99, -1.63, 75.07, 75.15, true);
      k.box(0.38, 0.14, 2.00, { p: [-1.81, 74.94, -3.78], c: '#3b2c20', g: 0.96 });
      cbox(-5.00, T_SW, -2.22, -1.40, Y_COURT, 75.15);
      // Reddish-green shrub (nandina-style) on top of SW planter (matching uwifc2_west_wall.png).
      for (const st of [-4.35, -3.78, -3.20]) {
        k.cyl(0.012, 0.022, 0.34, { p: [-1.81, 75.14, st], r: [0.08, 0, -0.06], c: '#4a3a2b', g: 0.92 }, 5);
      }
      mkCourtBush(mapleFoliageTex(), [
        [-1.81, 75.40, -4.35, 0.26, 0.30, 0.42, 34],
        [-1.80, 75.48, -3.78, 0.28, 0.36, 0.46, 40],
        [-1.82, 75.38, -3.20, 0.26, 0.28, 0.40, 32],
      ], 45063, { tint: new THREE.Color(1.22, 0.94, 0.82), szMin: 0.34, szMax: 0.54, alpha: 0.28 });

      // NE square planter (t = -15.20..-12.60, e = 4.90..7.60, y = 73.56..74.06; clear of NE open 7.60..8.85).
      g.set(P('concrete'), CONC_D);
      lbox(tNWIn, -12.60, 4.90, 5.08, Y_COURT, 74.06);
      lbox(-12.78, -12.60, 5.08, 7.60, Y_COURT, 74.06);
      lbox(-14.60, -12.78, 7.42, 7.60, Y_COURT, 74.06); // stops at -14.60 against short south return
      k.box(2.34, 0.40, 2.40, { p: [6.25, Y_COURT + 0.20, -13.98], c: '#382a1e', g: 0.96 });
      cbox(tNWIn, -12.60, 4.90, 7.60, Y_COURT, 74.06);
      // Low evergreen foliage (taller north-west mound subtly peeks above 75.30, stays well below Y_SOFFIT & e < 7.35).
      k.rbox(0.55, 0.34, 0.50, 0.14, { p: [6.05, 74.11, -14.08], c: '#1a2a14', g: 0.96 });
      mkCourtBush(coniferFoliageTex(false), [
        [5.85, 74.92, -14.35, 0.62, 0.52, 0.52, 58],
        [6.60, 74.60, -14.20, 0.48, 0.42, 0.48, 40],
        [5.65, 74.48, -13.45, 0.52, 0.36, 0.46, 38],
        [6.55, 74.44, -13.45, 0.48, 0.34, 0.44, 34],
        [5.60, 74.30, -14.25, 0.52, 0.34, 0.48, 38],
      ], 45064, { szMin: 0.44, szMax: 0.68, alpha: 0.34 });

      // Built-in brick BBQ counter along north wall (t = -15.20..-14.50, e = -0.25..2.35, y = 73.56..74.46).
      g.set(P('brickold'), BRICK_25);
      lbox(tNWIn, -14.50, -0.25, 0.62, Y_COURT, 74.38);
      lbox(tNWIn, -14.50, 1.48, 2.35, Y_COURT, 74.38);
      lbox(tNWIn, -14.95, 0.62, 1.48, Y_COURT, 74.38);
      lbox(-14.95, -14.50, 0.62, 1.48, Y_COURT, 73.68);
      lbox(-14.95, -14.50, 0.62, 1.48, 74.16, 74.26, true);
      g.set(P('concrete'), STONE_D);
      lbox(tNWIn, -14.48, -0.25, 0.62, 74.38, 74.46, true);
      lbox(tNWIn, -14.48, 1.48, 2.37, 74.38, 74.46, true);
      lbox(tNWIn, -14.92, 0.62, 1.48, 74.38, 74.46, true);
      // Dark firebox interior & steel grill grate bars.
      k.box(0.84, 0.46, 0.40, { p: [1.05, 73.92, -14.74], c: '#1d1c1b', g: 0.92 });
      k.box(0.84, 0.08, 0.42, { p: [1.05, 74.30, -14.72], c: '#232220', g: 0.90 });
      for (let i = 0; i < 9; i++) {
        k.box(0.014, 0.014, 0.42, { p: [0.68 + i * 0.092, 74.41, -14.71], c: '#2f3235', m: 0.65, g: 0.45 });
      }
      k.box(0.86, 0.022, 0.022, { p: [1.05, 74.41, -14.50], c: '#2f3235', m: 0.65, g: 0.45 });
      cbox(tNWIn, -14.50, -0.25, 2.35, Y_COURT, 74.46);

      // Built-in bench (t = -11.30..-5.005, e = -2.00..-1.48, y = 73.56..74.02):
      // dark charcoal/black-painted wood, solid recessed dark skirt, weathered flat top, flush to SW planter.
      const tBn0 = -11.30, tBn1 = -5.005;
      g.set(P('planks'), [42, 40, 38]);
      lbox(tBn0 + 0.04, tBn1, -2.00, -1.58, Y_COURT, Y_COURT + 0.36);
      g.set(P('planks'), [30, 31, 33]);
      for (const bt of [-11.21, -9.68, -8.15, -6.62, -5.08]) {
        lbox(bt - 0.04, bt + 0.04, -1.58, -1.51, Y_COURT, Y_COURT + 0.36);
      }
      lbox(tBn0, tBn1, -1.52, -1.48, Y_COURT + 0.35, Y_COURT + 0.44, true);
      lbox(tBn0, tBn0 + 0.04, -2.00, -1.52, Y_COURT + 0.35, Y_COURT + 0.44, true);
      g.set(P('planks'), [112, 104, 94]);
      lbox(tBn0, tBn1, -2.00, -1.48, Y_COURT + 0.44, 74.02, true);
      cbox(tBn0, tBn1, -2.00, -1.48, Y_COURT, 74.02);

      // --- 4e. Upper north concrete terrace (74.28), 3 E-W steps, east landing & 4-riser east stair ---
      g.set(P('concrete'), CONC);
      lbox(tParS, T_NP, 1.50, 5.75, ySk, Y_N_TERR);
      cbox(tParS, T_NP, 1.50, 5.75, ySk, Y_N_TERR);
      // Weathered concrete retaining base along north edge (t = -2.56..-2.34, e = -2.22..7.25).
      g.set(P('concrete'), CONC_D);
      lbox(T_SW, tParS, -2.22, E_NP_E, ySk, Y_N_TERR);
      // BRICK_25 parapets on BOTH west (-2.22..1.82) and east (5.42..7.25) sides, top 75.32.
      g.set(P('brickold'), BRICK_25);
      lbox(T_SW, tParS, -2.22, 1.82, Y_N_TERR, 75.24);
      lbox(T_SW, tParS, 5.42, E_NP_E, Y_N_TERR, 75.24);
      g.set(P('brickold'), BRICK_25D);
      lbox(T_SW - 0.015, tParS + 0.015, -2.235, 1.83, 75.24, 75.32, true);
      lbox(T_SW - 0.015, tParS + 0.015, 5.41, E_NP_E, 75.24, 75.32, true);
      cbox(T_SW, tParS, -2.22, 1.82, ySk, 75.32);
      cbox(T_SW, tParS, 5.42, E_NP_E, ySk, 75.32);
      // Center low CONC curb (74.28..74.46) + 3-bay (4-post) rounded-corner guardrail aligned with D5 (1.82..5.42).
      // Inset 0.04 m from brick faces (1.86..5.38) so both rounded end bends stay cleanly outside the rowlock caps.
      g.set(P('concrete'), CONC);
      lbox(T_SW, tParS, 1.82, 5.42, Y_N_TERR, 74.46);
      cbox(T_SW, tParS, 1.82, 5.42, ySk, 74.46);
      railing(-2.45, 1.86, -2.45, 5.38, 74.46, 0.89, FRAME, {
        bays: 3, subRail: 0.15, roundedEnds: true, picketStep: 0.14,
        botRailY: 74.54, postW: 0.042, picketW: 0.016,
      });

      // 3 E-W terrace steps (t = -2.34..0.00, e = 5.75..6.49, 2T x 0.37, 3R x 0.12, 73.92 -> 74.28).
      g.set(P('concrete'), CONC);
      for (let i = 0; i < 2; i++) {
        const eb = 6.49 - i * 0.37;
        lbox(tParS, T_NP, eb - 0.37, eb, ySk, Y_BF + (i + 1) * 0.12);
      }
      colQuadY(
        toV(tParS, 5.75, Y_N_TERR), toV(T_NP, 5.75, Y_N_TERR),
        toV(T_NP, 6.49, Y_BF), toV(tParS, 6.49, Y_BF),
        true,
      );
      // Open east landing (t = -2.34..0.00, e = 6.49..7.25, Y_BF = 73.92) joining covered e = 7.25..8.85.
      g.set(P('concrete'), CONC_D);
      lbox(tParS, T_NP, 6.49, E_NP_E, ySk, Y_BF);
      cbox(tParS, T_NP, 6.49, E_NP_E, ySk, Y_BF);

      // East BRICK_25 cheek wall (t = -5.00..-2.56, e = 7.00..7.25, y = 73.56..74.76, aligned with E_NP_E = 7.25).
      g.set(P('brickold'), BRICK_25);
      lbox(-5.00, T_SW, 7.00, E_NP_E, Y_COURT, 74.68);
      g.set(P('brickold'), BRICK_25D);
      lbox(-5.015, T_SW, 6.985, E_NP_E + 0.015, 74.68, 74.76, true);
      cbox(-5.00, T_SW, 7.00, E_NP_E, Y_COURT, 74.76);

      // 4-riser east courtyard stair (t = -3.61..-2.56, e = 7.25..8.85, 3T x 0.35, 4R x 0.09, 73.56 -> 73.92).
      // (4th top riser face at t = -2.56 is drawn in Sec 2c with the breezeway floor.)
      g.set(P('concrete'), CONC_D);
      for (let i = 0; i < 3; i++) {
        const ta = -3.61 + i * 0.35;
        lbox(ta, ta + 0.35, E_NP_E, E_REC, Y_COURT, Y_COURT + (i + 1) * 0.09);
      }
      colQuadY(
        toV(-3.61, E_NP_E, Y_COURT), toV(T_SW, E_NP_E, Y_BF),
        toV(T_SW, E_REC, Y_BF), toV(-3.61, E_REC, Y_COURT),
        true,
      );

      // --- 4f. Lower raised wood deck (Y_DECK = 73.95) with recessed 3-riser steps on both ends ---
      // Rear deck (t = -4.40..-2.56, e = -1.40..7.00) & front deck (t = -5.00..-4.40, e = -0.20..5.70).
      g.set(P('concrete'), [34, 29, 24]);
      lbox(-4.38, T_SW, -1.40, 7.00, Y_COURT, Y_DECK - 0.09);
      lbox(-4.96, -4.40, -0.20, 5.70, Y_COURT, Y_DECK - 0.09);
      g.set(P('planks'), CEDAR);
      lbox(-4.40, T_SW, -1.40, 7.00, Y_DECK - 0.09, Y_DECK, true);
      lbox(-5.00, -4.40, -0.20, 5.70, Y_DECK - 0.09, Y_DECK, true);
      g.set(P('concrete'), DECK);
      lbox(-5.02, -5.00, -0.20, 5.70, Y_DECK - 0.11, Y_DECK, true);
      cbox(-4.40, T_SW, -1.40, 7.00, Y_COURT, Y_DECK);
      cbox(-5.00, -4.40, -0.20, 5.70, Y_COURT, Y_DECK);

      // Recessed W (-1.40..-0.20) & E (5.70..7.00) 3-riser steps (t = -5.00..-4.40, 2T x 0.30, 3R x 0.13).
      // Flush with t = -5.00; NO side col.tri (flanking cboxes seal both sides).
      for (const [ea, eb] of [[-1.40, -0.20], [5.70, 7.00]] as const) {
        const em = (ea + eb) * 0.5;
        for (let i = 0; i < 2; i++) {
          const ta = -5.00 + i * 0.30, tb = ta + 0.30;
          const sy = Y_COURT + (i + 1) * 0.13;
          g.set(P('planks'), [54, 40, 27]);
          lbox(ta + 0.028, tb, ea, eb, Y_COURT, sy - 0.034);
          g.set(P('planks'), DECK);
          for (const se of [ea + 0.04, em, eb - 0.04]) {
            lbox(ta + 0.008, ta + 0.028, se - 0.022, se + 0.022, Y_COURT, sy - 0.034);
          }
          g.set(P('planks'), CEDAR);
          lbox(ta, tb, ea, eb, sy - 0.034, sy, true);
        }
        colQuadY(
          toV(-5.00, ea, Y_COURT), toV(-4.40, ea, Y_DECK),
          toV(-4.40, eb, Y_DECK), toV(-5.00, eb, Y_COURT),
          true,
        );
      }

      // 3-bay baluster-free wooden drink rail (4 front posts + 2 short side-return legs, top 74.90).
      const drE0 = -0.14, drE1 = 5.64, drSpan = drE1 - drE0;
      g.set(P('planks'), CEDAR_RAIL);
      for (let i = 0; i <= 3; i++) {
        const pe = drE0 + (drSpan * i) / 3;
        lbox(-4.965, -4.875, pe - 0.045, pe + 0.045, Y_DECK, 74.85);
      }
      for (const pe of [drE0, drE1]) {
        lbox(-4.485, -4.395, pe - 0.045, pe + 0.045, Y_DECK, 74.85);
      }
      g.set(P('concrete'), CEDAR_RAIL);
      lbox(-5.01, -4.83, -0.20, 5.70, 74.85, 74.90, true);
      lbox(-4.99, -4.96, -0.18, 5.68, 74.74, 74.85, true);
      for (const pe of [drE0, drE1]) {
        lbox(-4.83, -4.38, pe - 0.065, pe + 0.065, 74.85, 74.90, true);
        lbox(-4.875, -4.485, pe - 0.02, pe + 0.02, 74.74, 74.85, true);
        cwall(-4.92, pe, -4.44, pe, Y_DECK, 74.90);
      }
      cwall(-4.92, drE0, -4.92, drE1, Y_DECK, 74.90);

      // Finer off-white diamond-lattice skirt along t = -4.99 (e = -0.18..5.68, y = 73.59..73.84) on CONC_D base strip.
      g.set(P('concrete'), CONC_D);
      lbox(-5.00, -4.96, -0.20, 5.70, Y_COURT, 73.59);
      {
        const le0 = -0.18, le1 = 5.68, ly0 = 73.59, ly1 = 73.84, lw = le1 - le0, lh = ly1 - ly0;
        const lc = { c: '#dedbd3', g: 0.82 }, step = 0.11;
        k.box(lw, 0.020, 0.020, { p: [(le0 + le1) * 0.5, ly0 + 0.010, -4.99], ...lc });
        k.box(lw, 0.020, 0.020, { p: [(le0 + le1) * 0.5, ly1 - 0.010, -4.99], ...lc });
        for (const le of [le0 + 0.010, le1 - 0.010]) k.box(0.020, lh, 0.020, { p: [le, (ly0 + ly1) * 0.5, -4.99], ...lc });
        for (const sg of [-1, 1] as const) {
          for (let d = -lh + step * 0.5; d < lw; d += step) {
            const sMin = Math.max(0, -d), sMax = Math.min(lh, lw - d);
            if (sMax - sMin < 0.04) continue;
            const sm = (sMin + sMax) * 0.5, len = (sMax - sMin) * Math.SQRT2;
            const py = sg > 0 ? ly0 + sm : ly1 - sm;
            k.box(0.014, len, 0.009, { p: [le0 + d + sm, py, -4.99 + sg * 0.004], r: [0, 0, -sg * Math.PI / 4], ...lc });
          }
        }
      }

      // --- 4g. Preserved PR #6 8x4 ft SAE dye table (center (-9.00, 2.70), t = -10.22..-7.78, e = 2.09..3.31) ---
      {
        const tc = -9.00, ec = 2.70, dw = 1.22, dl = 2.44, dh = 0.76, ty = Y_COURT + dh; // 74.32
        const frameC = { c: '#23153d', g: 0.62 }, edgeC = { c: '#c8a038', g: 0.48 }, legC = { c: '#8f683e', g: 0.80 };
        k.rbox(dw, 0.04, dl, 0.008, { p: [ec, ty - 0.02, tc], ...edgeC });
        k.box(dw - 0.10, 0.09, dl - 0.10, { p: [ec, ty - 0.085, tc], ...frameC });
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          k.box(0.085, dh - 0.04, 0.085, { p: [ec + sx * (dw / 2 - 0.11), Y_COURT + (dh - 0.04) / 2, tc + sz * (dl / 2 - 0.14)], ...legC });
        }
        for (const sz of [-1, 1]) k.box(dw - 0.22, 0.06, 0.05, { p: [ec, Y_COURT + 0.22, tc + sz * (dl / 2 - 0.14)], ...legC });
        k.box(0.05, 0.06, dl - 0.28, { p: [ec, Y_COURT + 0.22, tc], ...legC });
        const dtTex = dyeTableTex();
        if (dtTex) {
          const top = new THREE.Mesh(
            new THREE.PlaneGeometry(dw - 0.02, dl - 0.02),
            new THREE.MeshStandardMaterial({
              map: dtTex, roughness: 0.34, metalness: 0.04,
              polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
            }),
          );
          top.name = 'sae_dye_table_top';
          top.rotation.set(-Math.PI / 2, 0, Math.PI);
          top.position.set(ec, ty + 0.003, tc);
          top.receiveShadow = true;
          top.matrixAutoUpdate = false;
          top.updateMatrix();
          localGroup.add(top);
        }
        const cupX = (dw - 0.02) * (0.5 - 78 / 512), cupZ = (dl - 0.02) * (0.5 - 82 / 1024);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          const cx = ec + sx * cupX, cz = tc + sz * cupZ;
          k.cyl(0.049, 0.032, 0.125, { p: [cx, ty + 0.063, cz], c: '#c92027', g: 0.32 }, 14);
          k.tor(0.049, 0.0055, { p: [cx, ty + 0.125, cz], r: [Math.PI / 2, 0, 0], c: '#f4f2ec', g: 0.35 });
          k.cyl(0.044, 0.044, 0.006, { p: [cx, ty + 0.121, cz], c: '#e8e4da', g: 0.45 }, 12);
          k.cyl(0.041, 0.041, 0.008, { p: [cx, ty + 0.123, cz], c: '#c78c28', g: 0.15 }, 12);
        }
        for (const [dx, dz, ry, pips] of [
          [-0.14, -0.34, 0.42, [[-0.009, -0.009], [0, 0], [0.009, 0.009], [-0.009, 0.009], [0.009, -0.009]]],
          [0.11, -0.22, -0.78, [[-0.009, -0.009], [0.009, -0.009], [-0.009, 0.009], [0.009, 0.009]]],
        ] as [number, number, number, [number, number][]][]) {
          const ds = 0.038, px = ec + dx, pz = tc + dz, cs = Math.cos(ry), sn = Math.sin(ry);
          k.rbox(ds, ds, ds, 0.006, { p: [px, ty + ds / 2 + 0.002, pz], r: [0, ry, 0], c: '#f5f4ef', g: 0.28 });
          for (const [u, v] of pips) {
            k.cyl(0.0038, 0.0038, 0.003, { p: [px + u * cs + v * sn, ty + ds + 0.002, pz - u * sn + v * cs], c: '#151518', g: 0.5 }, 6);
          }
        }
        cbox(tc - dl / 2, tc + dl / 2, ec - dw / 2, ec + dw / 2, Y_COURT, ty);
      }

      // --- 4h. Overhead string lights (anchored at F2 belt ~76.38 to west wall posts + overhang fascia strand) ---
      {
        const ePost = -2.11, yPostTop = 76.12, eBelt = E_W - 0.035, yBeltA = Y_BELT - 0.05; // 5.325, 76.38
        for (const [pt, yBot] of [[-10.80, 74.76], [-7.20, 74.76], [-3.90, 75.15]] as const) {
          const ph = yPostTop - yBot;
          k.cyl(0.024, 0.028, ph, { p: [ePost, yBot + ph * 0.5, pt], c: '#26282a', m: 0.55, g: 0.48 }, 8);
        }
        const addStrand = (a: V3, b: V3, sag: number, bulbs: number, segs = 10, bulbR = 0.038) => {
          const cv = new THREE.QuadraticBezierCurve3(
            new THREE.Vector3(a[0], a[1], a[2]),
            new THREE.Vector3((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5 - sag, (a[2] + b[2]) * 0.5),
            new THREE.Vector3(b[0], b[1], b[2]),
          );
          k.add(new THREE.TubeGeometry(cv, segs, 0.010, 4, false), { c: '#222', g: 0.7 });
          for (let i = 1; i <= bulbs; i++) {
            const p = cv.getPoint(i / (bulbs + 1));
            k.sph(bulbR, { p: [p.x, p.y - bulbR - 0.008, p.z], c: '#ffe8ad', g: 0.2, e: 2.2 }, 6);
          }
        };
        // 4 zigzag crossing strands (all anchored between the 2 west canted bays -12.08..-5.89).
        addStrand([eBelt, yBeltA, -11.40], [ePost, yPostTop - 0.04, -10.80], 0.34, 8);
        addStrand([eBelt, yBeltA, -8.98], [ePost, yPostTop - 0.04, -10.80], 0.34, 8);
        addStrand([eBelt, yBeltA, -8.98], [ePost, yPostTop - 0.04, -7.20], 0.34, 8);
        addStrand([eBelt, yBeltA, -6.40], [ePost, yPostTop - 0.04, -3.90], 0.34, 8);
        // Draped strand along the 1968 west overhang fascia, wrapping cleanly outside both canted bays & corner ribs.
        const eFa = E_W - 0.075, eBayF = E_W - 0.71 - 0.075, yFa = Y_BELT - 0.08; // 5.285, 4.575, 76.35
        const faPts: [V3, V3, number, number][] = [
          [[eFa, yFa, -15.32], [eFa, yFa, -14.58], 0.07, 2],
          [[eFa, yFa, -14.58], [eBayF, yFa, -14.18], 0.12, 2],
          [[eBayF, yFa, -14.18], [eBayF, yFa, -12.48], 0.16, 3],
          [[eBayF, yFa, -12.48], [eFa, yFa, -12.08], 0.12, 2],
          [[eFa, yFa, -12.08], [eFa, yFa, -8.98], 0.24, 5],
          [[eFa, yFa, -8.98], [eFa, yFa, -5.89], 0.24, 5],
          [[eFa, yFa, -5.89], [eBayF, yFa, -5.49], 0.18, 2],
          [[eBayF, yFa, -5.49], [eBayF, yFa, -3.79], 0.16, 3],
          [[eBayF, yFa, -3.79], [eFa, yFa, -3.39], 0.12, 2],
          [[eFa, yFa, -3.39], [eFa, yFa, -2.60], 0.07, 2],
        ];
        for (const [a, b, sag, nb] of faPts) addStrand(a, b, sag, nb, 6, 0.030);
      }

      // --- 4i. Courtyard basketball hoop at (-12.10, -1.75) facing east (0.12 m clear of -2.00 wall) ---
      addHoop(-12.10, -1.75, Y_COURT, Y_COURT + 3.05, 0, 1, 0.55, { clearBoard: true, gooseneck: false });
    }
  }
  // =========================================================================
  // 5 / 5b / 6. WEST TERRACE, 45° APPROACH, LOTS, POLES, SIGNS & LANDSCAPING
  // =========================================================================
  {
    const qFace = (a: V3, b: V3, c: V3, d: V3, n: V3, u: number, v: number) =>
      g.quad(a, b, c, d, n, [0, 0, u, 0, u, v, 0, v]);
    /** Adds a collider quad wound so (b - a) x (c - a) aligns with outward normal n. */
    const cquadOut = (a: V3, b: V3, c: V3, d: V3, n: V3) => {
      const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
      const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
      const dot = (e1y * e2z - e1z * e2y) * n[0]
        + (e1z * e2x - e1x * e2z) * n[1]
        + (e1x * e2y - e1y * e2x) * n[2];
      if (dot >= 0) col.quad(a, b, c, d); else col.quad(a, d, c, b);
    };
    const cquadUp = (a: V3, b: V3, c: V3, d: V3) => cquadOut(a, b, c, d, [0, 1, 0]);
    const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
    /** Max of bilinear T.at and the 2 m near-chunk triangulated terrain mesh (gen.worker.ts) to prevent poke-through. */
    const tSurf = (t: number, e: number) => {
      const [x, z] = toW(t, e);
      const ix = Math.floor(x * 0.5), iz = Math.floor(z * 0.5);
      const x0 = ix * 2, z0 = iz * 2, fx = (x - x0) * 0.5, fz = (z - z0) * 0.5;
      const h00 = T.at(x0, z0), h10 = T.at(x0 + 2, z0), h01 = T.at(x0, z0 + 2), h11 = T.at(x0 + 2, z0 + 2);
      const hm = fx + fz <= 1
        ? h00 + fx * (h10 - h00) + fz * (h01 - h00)
        : h11 + (1 - fx) * (h01 - h11) + (1 - fz) * (h10 - h11);
      return Math.max(T.at(x, z), hm);
    };

    /** Extrudes a flat-topped vertical prism from local [t, e] polygon pts with exact outward normals. */
    const extrudePoly = (
      pts: Pt[], y0: number, y1: number,
      opts: { topCol?: boolean; sideCol?: boolean; skipEdges?: number[] } = {},
    ) => {
      const n = pts.length;
      if (n < 3 || y1 <= y0) return;
      let area2 = 0;
      for (let i = 0; i < n; i++) {
        const [t0, e0] = pts[i], [t1, e1] = pts[(i + 1) % n];
        area2 += e0 * t1 - e1 * t0;
      }
      const sg = area2 >= 0 ? 1 : -1;
      const h = y1 - y0;
      flatPoly(pts, y1, 1, !!opts.topCol);
      for (let i = 0; i < n; i++) {
        if (opts.skipEdges?.includes(i)) continue;
        const [t0, e0] = pts[i], [t1, e1] = pts[(i + 1) % n];
        const dt = t1 - t0, de = e1 - e0, L = Math.hypot(dt, de);
        if (L < 1e-4) continue;
        const wn = toN(-sg * de, sg * dt, 0);
        const A = toV(t0, e0, y0), B = toV(t1, e1, y0), C = toV(t1, e1, y1), D = toV(t0, e0, y1);
        qFace(A, B, C, D, wn, L, h);
        if (opts.sideCol) cquadOut(A, B, C, D, wn);
      }
    };

    const GALV = { c: '#8f969a', m: 0.72, g: 0.40 };
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const rockCols = ['#66625a', '#757066', '#58544d', '#6e685c', '#5f5d56'];

    // =======================================================================
    // 5. RAISED WEST TERRACE, 45° SW FRONT APPROACH, TIMBER & SCREEN WALLS
    // =======================================================================
    {
      const s2 = Math.SQRT1_2;
      const fsTopT = 16.15, fsTopE = -2.40;
      const fsPt = (d: number, lat: number): Pt => [
        fsTopT + s2 * (d + lat),
        fsTopE + s2 * (lat - d),
      ];
      const fsV = (d: number, lat: number, y: number): V3 => {
        const [t, e] = fsPt(d, lat);
        return toV(t, e, y);
      };

      const fsHW = 1.35; // 2.70 m clear width
      const chkW = 0.36;
      const topNW = fsPt(0, -fsHW);          // (15.1954, -3.3546)
      const topSE = fsPt(0, fsHW);           // (17.1046, -1.4454)
      const chkNW = fsPt(0, -(fsHW + chkW)); // (14.9408, -3.6092) -> meets E_SW = -3.60 with zero gap
      // Where d = 0 line (t - e = 18.55) crosses E_SW_IN = -3.51:
      const tTerrNWIn = (fsTopT - fsTopE) + E_SW_IN; // 15.040
      // Extend south curb 2.6 cm past 17.359 to 17.385 so it kisses the 45° buttress NW face (t + e = 17.375) cleanly.
      const tCurbS = 17.385;
      const dCurbS = (tCurbS - fsTopT) / s2 - (fsHW + chkW); // ~0.0366 m along lat = +1.71
      const chkSEExt = fsPt(dCurbS, fsHW + chkW);            // (17.3850, -1.2167)

      // Raised 12'-0" west terrace (Y_W_TERR = 74.10, meets Part 3's walk flush at t = 0.00; Part 1 owns Door 100 stoop)
      const terrPts: Pt[] = [
        [T_NP, E_SW_IN],
        [T_NP, 0.00],
        [topSE[0], 0.00],
        topSE,
        topNW,
        [tTerrNWIn, E_SW_IN],
      ];
      g.set(P('concrete'), CONC);
      flatPoly(terrPts, Y_W_TERR, 1, true);

      // Skirted dark retaining wall at e = E_SW_IN (-3.51) so nothing bright shows under the slab through pierced brick
      g.set(P('concrete'), [46, 44, 40]);
      qFace(
        toV(T_NP, E_SW_IN, Y_SKIRT), toV(tTerrNWIn, E_SW_IN, Y_SKIRT),
        toV(tTerrNWIn, E_SW_IN, Y_W_TERR), toV(T_NP, E_SW_IN, Y_W_TERR),
        toN(0, -1, 0), tTerrNWIn - T_NP, Y_W_TERR - Y_SKIRT,
      );
      // Recessed (2 cm east of E_SW_IN) west-facing FOUND backing behind Part 3's 1:20 walk & NW landing
      // to seal pierced-brick sightlines without z-fighting if Part 3 also skirts e = -3.51.
      const eBack = E_SW_IN + 0.02;
      const backSegs: [number, number, number, number][] = [
        [T_NW, -13.89, Y_NW_LAND - 0.004, Y_NW_LAND - 0.004],
        [-13.89, T_SW, Y_NW_LAND - 0.004, Y_W_TERR - 0.004],
        [T_SW, T_NP, Y_W_TERR - 0.004, Y_W_TERR - 0.004],
      ];
      for (const [ta, tb, ya, yb] of backSegs) {
        qFace(
          toV(ta, eBack, Y_SKIRT), toV(tb, eBack, Y_SKIRT),
          toV(tb, eBack, yb), toV(ta, eBack, ya),
          toN(0, -1, 0), tb - ta, Math.max(ya, yb) - Y_SKIRT,
        );
      }
      // 6th riser face along d = 0 (CONC above 73.10, FOUND skirt below to Y_SKIRT)
      g.set(P('concrete'), FOUND);
      const nDown = toN(s2, -s2, 0);
      qFace(
        toV(topNW[0], topNW[1], Y_SKIRT), toV(topSE[0], topSE[1], Y_SKIRT),
        toV(topSE[0], topSE[1], 73.10), toV(topNW[0], topNW[1], 73.10),
        nDown, fsHW * 2, 73.10 - Y_SKIRT,
      );
      g.set(P('concrete'), CONC);
      qFace(
        toV(topNW[0], topNW[1], 73.10), toV(topSE[0], topSE[1], 73.10),
        toV(topSE[0], topSE[1], Y_W_TERR), toV(topNW[0], topNW[1], Y_W_TERR),
        nDown, fsHW * 2, Y_W_TERR - 73.10,
      );

      // Low black PED south curb/cheek (t = 17.105..17.385, top 74.35, skirted to Y_SKIRT, meeting 45° buttress cleanly)
      const yCurbS = 74.35, yCheek = 74.20;
      g.set(P('concrete'), PED);
      extrudePoly(
        [topSE, [topSE[0], 0.00], [tCurbS, 0.00], chkSEExt],
        Y_SKIRT, yCurbS,
        { topCol: true, sideCol: true, skipEdges: [1] }, // edge 1 sits flush against 1925 W wall (e = 0)
      );

      // 45° SW upper 6-riser front steps: 5T x 0.300 m, 6R x 0.1475 m (73.215 -> 74.100) + 1.40 m bottom landing
      const yFoot = 73.215, fsRun = 1.50, fsLand = 1.40, nUpT = 5, upTread = fsRun / nUpT;
      for (let i = 0; i < nUpT; i++) {
        const d1 = fsRun - i * upTread;
        const d0 = d1 - upTread - 0.015; // tuck 1.5 cm under higher riser to avoid hairline seams
        const sy = yFoot + (i + 1) * (Y_W_TERR - yFoot) / (nUpT + 1);
        const [tc, ec] = fsPt((d0 + d1) * 0.5, 0);
        g.set(P('concrete'), i % 2 === 0 ? CONC : [128, 126, 121]);
        rbox(tc, ec, fsHW * 2, d1 - d0, 72.00, sy, s2, s2);
      }
      cquadUp(
        fsV(fsRun, -fsHW, yFoot), fsV(fsRun, fsHW, yFoot),
        fsV(0, fsHW, Y_W_TERR), fsV(0, -fsHW, Y_W_TERR),
      );
      {
        const d0 = fsRun - 0.02, d1 = fsRun + fsLand;
        const [tc, ec] = fsPt((d0 + d1) * 0.5, 0);
        g.set(P('concrete'), CONC);
        rbox(tc, ec, fsHW * 2, d1 - d0, 72.00, yFoot, s2, s2);
        cquadUp(
          fsV(d1, -fsHW, yFoot), fsV(d1, fsHW, yFoot),
          fsV(fsRun, fsHW, yFoot), fsV(fsRun, -fsHW, yFoot),
        );
      }

      // Flanking 0.36 m black PED rear cheek blocks (1 low flat-topped block behind each lion, no overhanging cap)
      g.set(P('concrete'), PED);
      // North cheek includes the tiny 0.10 x 0.10 m miter corner joining screen wall C_s1 south face (14.941, -3.609..-3.51)
      extrudePoly(
        [
          chkNW,
          [chkNW[0], E_SW_IN],
          [tTerrNWIn, E_SW_IN],
          topNW,
          fsPt(fsRun, -fsHW),
          fsPt(fsRun, -(fsHW + chkW)),
        ],
        Y_SKIRT, yCheek,
        { skipEdges: [0] }, // edge 0 abuts C_s1 south face
      );
      {
        const [tc, ec] = fsPt(fsRun * 0.5, -(fsHW + chkW * 0.5));
        rcbox(tc, ec, chkW, fsRun, Y_SKIRT, yCheek, s2, s2);
      }
      // South cheek joins the south curb cleanly along topSE -> chkSEExt
      extrudePoly(
        [topSE, chkSEExt, fsPt(fsRun, fsHW + chkW), fsPt(fsRun, fsHW)],
        Y_SKIRT, yCheek,
        { skipEdges: [0] }, // edge 0 abuts south curb
      );
      {
        const [tc, ec] = fsPt(fsRun * 0.5, fsHW + chkW * 0.5);
        rcbox(tc, ec, chkW, fsRun, Y_SKIRT, yCheek, s2, s2);
      }

      // Twin gold seated lions on low (~0.32 m) dark charcoal-gray pedestals (flush sides, chamfered front corners, no cap)
      const PED_CHAR: V3 = [40, 41, 44];
      const yPed = yFoot + 0.32; // 73.535
      const yPad = yPed + 0.07;  // 73.605 (thin 0.07 m dark plinth pad)
      const pedW = 0.82, pedD = 1.40, pedHW = pedW * 0.5, pedHD = pedD * 0.5, pedCf = 0.11;
      for (const sg of [-1, 1] as const) {
        const dC = 2.20, latC = sg * 1.76;
        const [pt, pe] = fsPt(dC, latC); // N: (16.461, -5.200), S: (18.950, -2.711)
        const dBack = dC - pedHD, dFront = dC + pedHD;
        g.set(P('concrete'), PED_CHAR);
        extrudePoly(
          [
            fsPt(dBack, latC - pedHW),
            fsPt(dBack, latC + pedHW),
            fsPt(dFront - pedCf, latC + pedHW),
            fsPt(dFront, latC + pedHW - pedCf),
            fsPt(dFront, latC - pedHW + pedCf),
            fsPt(dFront - pedCf, latC - pedHW),
          ],
          72.00, yPed,
        );
        // Thin 0.07 m dark plinth pad directly beneath the lion
        g.set(P('concrete'), PED);
        rbox(pt, pe, 0.72, 1.16, yPed, yPad, s2, s2);
        rcbox(pt, pe, pedW, pedD, 72.00, yPad, s2, s2);

        // Seated antique-gold lion facing 45° SW (no holiday garlands)
        const lion = new THREE.Mesh(buildLionGeo(sg), KM);
        lion.name = sg < 0 ? 'sae_lion_north' : 'sae_lion_south';
        lion.position.set(pe, yPad, pt);
        lion.rotation.y = -Math.PI / 4;
        lion.castShadow = lion.receiveShadow = true;
        lion.matrixAutoUpdate = false;
        lion.updateMatrix();
        localGroup.add(lion);
        rcbox(pt, pe, 0.64, 1.06, yPad, yPad + 1.48, s2, s2);
      }

      // Black locking post-mount mailbox (Dec 2024 p.2): no 4506 digits, top flush at y = 74.98.
      // (14.30, -3.95) is 0.53 m clear of the 45° north cheek and 0.02 m clear of screen wall west face (-3.69).
      {
        const mt = 14.30, me = -3.95, ym = tat(mt, me);
        const yBoxTop = 74.98, boxH = 0.28, yBoxBot = yBoxTop - boxH;
        const yPlateBot = yBoxBot - 0.04, postBot = ym - 0.25, postH = yPlateBot - postBot;
        k.box(0.10, postH, 0.10, { p: [me, postBot + postH * 0.5, mt], c: '#7d5a36', g: 0.88 });
        k.box(0.36, 0.04, 0.18, { p: [me, yPlateBot + 0.02, mt], c: '#6e4e2e', g: 0.88 });
        k.rbox(0.48, boxH, 0.24, 0.018, { p: [me, yBoxBot + boxH * 0.5, mt], c: '#181a1d', m: 0.45, g: 0.46 });
        // West-facing upper incoming-mail flap, lower locking door & tiny silver lock cylinder
        k.box(0.024, 0.095, 0.225, { p: [me - 0.242, yBoxTop - 0.062, mt], c: '#202327', m: 0.48, g: 0.44 });
        k.box(0.018, 0.155, 0.215, { p: [me - 0.238, yBoxBot + 0.088, mt], c: '#24272b', m: 0.48, g: 0.45 });
        k.cyl(0.010, 0.010, 0.016, { p: [me - 0.249, yBoxBot + 0.135, mt + 0.015], r: [0, 0, Math.PI / 2], c: '#9aa0a6', m: 0.75, g: 0.35 }, 6);
        // Bright red-orange flag on the south (+t) side, tilted slightly up-east (p2_mailbox_micro.jpg)
        k.box(0.15, 0.036, 0.014, { p: [me - 0.13, yBoxTop - 0.025, mt + 0.128], r: [0, 0, 0.40], c: '#e04826', m: 0.2, g: 0.45 });
        k.box(0.04, 0.052, 0.014, { p: [me - 0.07, yBoxTop - 0.002, mt + 0.128], r: [0, 0, 0.40], c: '#e8502a', m: 0.2, g: 0.45 });
        cbox(mt - 0.13, mt + 0.13, me - 0.25, me + 0.24, ym - 0.20, yBoxTop);
      }

      // Lower 5-riser (4-tread) steps on 17th Ave NE (Dec 2024 p.2): 4T x 0.38 m + 0.28 m top landing, 5R x 0.132 m
      const tLow = 22.60, lHalf = 1.00;
      const eLowBot = swE(tLow) + 1.25; // -9.846
      const eLowTop = eLowBot + 1.80;   // -8.046
      const eLand0 = eLowBot + 4 * 0.38; // -8.326
      const yLB = 72.031, yLT = 72.691, lowRiser = (yLT - yLB) / 5; // 0.132 m
      for (let i = 0; i < 4; i++) {
        const ea = eLowBot + i * 0.38, eb = ea + 0.38 + 0.02;
        const sy = yLB + (i + 1) * lowRiser;
        g.set(P('concrete'), i % 2 === 0 ? CONC : [129, 127, 122]);
        lbox(tLow - lHalf, tLow + lHalf, ea, eb, yLB - 0.50, sy);
      }
      g.set(P('concrete'), CONC);
      lbox(tLow - lHalf, tLow + lHalf, eLand0, eLowTop, yLB - 0.50, yLT);
      cquadUp(
        toV(tLow - lHalf, eLowBot, yLB), toV(tLow + lHalf, eLowBot, yLB),
        toV(tLow + lHalf, eLand0, yLT), toV(tLow - lHalf, eLand0, yLT),
      );
      cquadUp(
        toV(tLow - lHalf, eLand0, yLT), toV(tLow + lHalf, eLand0, yLT),
        toV(tLow + lHalf, eLowTop, yLT), toV(tLow - lHalf, eLowTop, yLT),
      );

      // Flanking purple cheeks: narrow raised inner sloped curb (0.22 m) + wider lower sloped outer wing (0.78 m)
      const CURB_PU_W: V3 = [60, 54, 78];
      const slopedCheek = (
        sg: -1 | 1,
        tI0: number, tI1: number, tO0: number, tO1: number,
        e0: number, e1: number,
        yI0: number, yI1: number, yO0: number, yO1: number,
        yBot: number, colC: V3, capW: boolean, capE: boolean,
      ) => {
        const i0 = toV(tI0, e0, yI0), i1 = toV(tI1, e1, yI1);
        const o0 = toV(tO0, e0, yO0), o1 = toV(tO1, e1, yO1);
        const i0b = toV(tI0, e0, yBot), i1b = toV(tI1, e1, yBot);
        const o0b = toV(tO0, e0, yBot), o1b = toV(tO1, e1, yBot);
        const de = e1 - e0, wAvg = 0.5 * (Math.abs(tO0 - tI0) + Math.abs(tO1 - tI1));
        const dyE = 0.5 * ((yI1 - yI0) + (yO1 - yO0));
        const dyT = 0.5 * ((yO0 - yI0) + (yO1 - yI1)) / Math.max(0.05, wAvg);
        const nTop = toN(-sg * dyT * de, -dyE, de);
        const nIn = toN(-sg * de, sg * (tI1 - tI0), 0);
        const nOut = toN(sg * de, -sg * (tO1 - tO0), 0);
        g.set(P('concrete'), colC);
        qFace(i0, i1, o1, o0, nTop, de, wAvg);
        qFace(i0b, i1b, i1, i0, nIn, de, 0.7);
        qFace(o0b, o1b, o1, o0, nOut, de, 0.7);
        if (capW) {
          qFace(i0b, o0b, o0, i0, toN(0, -1, 0), Math.abs(tO0 - tI0), 0.6);
          cquadOut(i0b, o0b, o0, i0, toN(0, -1, 0));
        }
        if (capE) qFace(i1b, o1b, o1, i1, toN(0, 1, 0), Math.abs(tO1 - tI1), 0.8);
        cquadUp(i0, i1, o1, o0);
        cquadOut(o0b, o1b, o1, o0, nOut);
      };

      const yWingBot = yLB - 0.45;
      const yCurbB = yLB + 0.15, yCurbT = yLT + 0.08;
      const yWingIB = yLB + 0.09, yWingIT = yLT + 0.00;
      const yWingOB = yLB + 0.065, yWingOT = yLT - 0.03;
      for (const sg of [-1, 1] as const) {
        const t0 = tLow + sg * lHalf;
        const t1 = tLow + sg * (lHalf + 0.22);
        const tO0 = tLow + sg * (lHalf + 1.00); // 20.60 / 24.60 (0.78 m outer wing at bottom)
        const tOM = tLow + sg * (lHalf + 0.78);
        const tO1 = tLow + sg * (lHalf + 0.70);
        // Narrow raised inner sloped curb + short flat top
        slopedCheek(sg, t0, t0, t1, t1, eLowBot, eLand0, yCurbB, yCurbT, yCurbB, yCurbT, yWingBot, CURB_PU, true, false);
        slopedCheek(sg, t0, t0, t1, t1, eLand0, eLowTop, yCurbT, yCurbT, yCurbT, yCurbT, yWingBot, CURB_PU, false, true);
        // Wider lower sloped outer wing + short flat top
        slopedCheek(sg, t1, t1, tO0, tOM, eLowBot, eLand0, yWingIB, yWingIT, yWingOB, yWingOT, yWingBot, CURB_PU_W, true, false);
        slopedCheek(sg, t1, t1, tOM, tO1, eLand0, eLowTop, yWingIT, yWingIT + 0.01, yWingOT, yWingOT + 0.01, yWingBot, CURB_PU_W, false, true);

        // 2 small scalloped purple blocks flanking each side of the top of the lower steps (p2_front_steps_lions.jpg)
        g.set(P('concrete'), CURB_PU);
        for (const off of [1.14, 1.38]) {
          const bt = tLow + sg * off, be = eLowTop - 0.035;
          lbox(bt - 0.11, bt + 0.11, be - 0.032, be + 0.032, yLT - 0.06, yLT + 0.105);
          lbox(bt - 0.088, bt + 0.088, be - 0.030, be + 0.030, yLT + 0.105, yLT + 0.145);
          lbox(bt - 0.052, bt + 0.052, be - 0.028, be + 0.028, yLT + 0.145, yLT + 0.172);
        }
      }

      // Subtle dark/incised ΣΑΕ on the sloped south purple outer wing (p2_front_steps_lions.jpg)
      {
        const wingTex = makeTex(128, 256, (x, w, h) => {
          x.clearRect(0, 0, w, h);
          x.font = 'bold 68px Georgia, "Times New Roman", serif';
          x.textAlign = 'center';
          x.textBaseline = 'middle';
          const letters: [string, number][] = [['\u03A3', h * 0.20], ['\u0391', h * 0.50], ['\u0395', h * 0.80]];
          for (const [ch, ly] of letters) {
            x.fillStyle = 'rgba(182, 158, 114, 0.30)';
            x.fillText(ch, w * 0.5 + 2, ly + 2);
            x.fillStyle = 'rgba(26, 21, 38, 0.56)';
            x.fillText(ch, w * 0.5, ly);
          }
        });
        if (wingTex) {
          const tIn = tLow + lHalf + 0.22; // 23.82
          const wingY = (e: number, t: number) => {
            const fe = (e - eLowBot) / (eLand0 - eLowBot);
            const tOut = lerp(tLow + 2.00, tLow + 1.78, fe);
            const ft = Math.max(0, Math.min(1, (t - tIn) / (tOut - tIn)));
            return lerp(lerp(yWingIB, yWingIT, fe), lerp(yWingOB, yWingOT, fe), ft) + 0.008;
          };
          const ea = eLowBot + 0.22, eb = eLand0 - 0.18, ta = 23.94, tb = 24.30;
          // Viewed from 17th Ave NE looking east: up = +e, right = +t -> BL=(ea,ta), BR=(ea,tb), TR=(eb,tb), TL=(eb,ta)
          const bg = new THREE.BufferGeometry();
          const p0: V3 = [ea, wingY(ea, ta), ta], p1: V3 = [ea, wingY(ea, tb), tb];
          const p2: V3 = [eb, wingY(eb, tb), tb], p3: V3 = [eb, wingY(eb, ta), ta];
          const nrm = new THREE.Vector3(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2])
            .cross(new THREE.Vector3(p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2])).normalize();
          bg.setAttribute('position', new THREE.Float32BufferAttribute([...p0, ...p1, ...p2, ...p3], 3));
          bg.setAttribute('normal', new THREE.Float32BufferAttribute([
            nrm.x, nrm.y, nrm.z, nrm.x, nrm.y, nrm.z, nrm.x, nrm.y, nrm.z, nrm.x, nrm.y, nrm.z,
          ], 3));
          bg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
          bg.setIndex([0, 1, 2, 0, 2, 3]);
          bg.computeBoundingSphere();
          const wm = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({
            map: wingTex, transparent: true, depthWrite: false, roughness: 0.92, metalness: 0,
            polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
          }));
          wm.receiveShadow = true;
          wm.matrixAutoUpdate = false;
          wm.updateMatrix();
          localGroup.add(wm);
        }
      }

      // Smooth cusp-free C-curve walkway (cubic Bezier P0..P3, width flaring 2.00 -> 2.70 m)
      {
        const [p3t, p3e] = fsPt(fsRun + fsLand, 0); // (18.2006, -4.4506)
        const p0t = tLow, p0e = eLowTop;
        const p1t = 22.60, p1e = -6.35;
        const p2t = 19.55, p2e = -5.80;
        const bez = (u: number): [number, number, number, number] => {
          const m = 1 - u, m2 = m * m, u2 = u * u;
          const t = m2 * m * p0t + 3 * m2 * u * p1t + 3 * m * u2 * p2t + u2 * u * p3t;
          const e = m2 * m * p0e + 3 * m2 * u * p1e + 3 * m * u2 * p2e + u2 * u * p3e;
          const dt = 3 * m2 * (p1t - p0t) + 6 * m * u * (p2t - p1t) + 3 * u2 * (p3t - p2t);
          const de = 3 * m2 * (p1e - p0e) + 6 * m * u * (p2e - p1e) + 3 * u2 * (p3e - p2e);
          const L = Math.hypot(dt, de) || 1;
          return [t, e, dt / L, de / L];
        };
        const wY = (u: number, t: number, e: number) =>
          u <= 0 ? yLT : u >= 1 ? yFoot : Math.max(lerp(yLT, yFoot, u), tat(t, e) + 0.045);

        const wSegs = 16, edW = 0.055, edH = 0.055;
        for (let i = 0; i < wSegs; i++) {
          const u0 = i / wSegs, u1 = (i + 1) / wSegs;
          const hw0 = lerp(1.00, 1.35, u0), hw1 = lerp(1.00, 1.35, u1);
          const [t0, e0, dt0, de0] = bez(u0), [t1, e1, dt1, de1] = bez(u1);
          // Right-hand perpendicular in (t, e): (de, -dt) points south/SE (+t) when heading east/NE
          const n0t = de0, n0e = -dt0, n1t = de1, n1e = -dt1;
          const l0t = t0 - n0t * hw0, l0e = e0 - n0e * hw0, r0t = t0 + n0t * hw0, r0e = e0 + n0e * hw0;
          const l1t = t1 - n1t * hw1, l1e = e1 - n1e * hw1, r1t = t1 + n1t * hw1, r1e = e1 + n1e * hw1;
          const yl0 = wY(u0, l0t, l0e), yr0 = wY(u0, r0t, r0e);
          const yl1 = wY(u1, l1t, l1e), yr1 = wY(u1, r1t, r1e);
          const L0 = toV(l0t, l0e, yl0), R0 = toV(r0t, r0e, yr0);
          const R1 = toV(r1t, r1e, yr1), L1 = toV(l1t, l1e, yl1);
          g.set(P('concrete'), CONC);
          g.quad(L0, R0, R1, L1, [0, 1, 0], [l0e, l0t, r0e, r0t, r1e, r1t, l1e, l1t]);
          cquadUp(L0, R0, R1, L1);

          // Skirted side edges so zero gap appears on the sloped lawn
          const lLen = Math.hypot(l1t - l0t, l1e - l0e), rLen = Math.hypot(r1t - r0t, r1e - r0e);
          const nl = toN(-(l1e - l0e), l1t - l0t, 0);
          const nr = toN(r1e - r0e, -(r1t - r0t), 0);
          g.set(P('concrete'), CONC_D);
          qFace(toV(l0t, l0e, yl0 - 0.42), toV(l1t, l1e, yl1 - 0.42), L1, L0, nl, lLen, 0.42);
          qFace(toV(r0t, r0e, yr0 - 0.42), toV(r1t, r1e, yr1 - 0.42), R1, R0, nr, rLen, 0.42);

          // Thin, low, continuous purple scalloped edging along both walk borders
          g.set(P('concrete'), CURB_PU);
          for (const sg of [-1, 1] as const) {
            const it0 = sg < 0 ? l0t : r0t, ie0 = sg < 0 ? l0e : r0e, iy0 = sg < 0 ? yl0 : yr0;
            const it1 = sg < 0 ? l1t : r1t, ie1 = sg < 0 ? l1e : r1e, iy1 = sg < 0 ? yl1 : yr1;
            const ot0 = it0 + sg * n0t * edW, oe0 = ie0 + sg * n0e * edW;
            const ot1 = it1 + sg * n1t * edW, oe1 = ie1 + sg * n1e * edW;
            const eLen = Math.hypot(it1 - it0, ie1 - ie0);
            const nOut = sg < 0 ? nl : nr;
            const nIn: V3 = [-nOut[0], 0, -nOut[2]];
            qFace(toV(it0, ie0, iy0 + edH), toV(ot0, oe0, iy0 + edH), toV(ot1, oe1, iy1 + edH), toV(it1, ie1, iy1 + edH), [0, 1, 0], edW, eLen);
            qFace(toV(it0, ie0, iy0 - 0.02), toV(it1, ie1, iy1 - 0.02), toV(it1, ie1, iy1 + edH), toV(it0, ie0, iy0 + edH), nIn, eLen, edH + 0.02);
            qFace(toV(ot0, oe0, iy0 - 0.38), toV(ot1, oe1, iy1 - 0.38), toV(ot1, oe1, iy1 + edH), toV(ot0, oe0, iy0 + edH), nOut, eLen, edH + 0.38);
            if (i === 0) qFace(toV(it0, ie0, iy0 - 0.38), toV(ot0, oe0, iy0 - 0.38), toV(ot0, oe0, iy0 + edH), toV(it0, ie0, iy0 + edH), toN(-dt0, -de0, 0), edW, edH + 0.38);
            if (i === wSegs - 1) qFace(toV(it1, ie1, iy1 - 0.38), toV(ot1, oe1, iy1 - 0.38), toV(ot1, oe1, iy1 + edH), toV(it1, ie1, iy1 + edH), toN(dt1, de1, 0), edW, edH + 0.38);
            // Small closely-spaced scalloped bumps (~0.18 m pitch)
            const nSc = Math.max(1, Math.round(eLen / 0.18));
            const scLen = Math.min(0.115, (eLen / nSc) * 0.62);
            const ut = (it1 - it0) / (eLen || 1), ue = (ie1 - ie0) / (eLen || 1);
            for (let s = 0; s < nSc; s++) {
              const f = (s + 0.5) / nSc;
              const ct = lerp((it0 + ot0) * 0.5, (it1 + ot1) * 0.5, f);
              const ce = lerp((ie0 + oe0) * 0.5, (ie1 + oe1) * 0.5, f);
              const cy = lerp(iy0, iy1, f) + edH;
              rbox(ct, ce, scLen, edW * 0.92, cy - 0.008, cy + 0.024, ut, ue);
            }
          }
        }
      }

      // SW railroad-tie retaining wall (17th Ave NE & NE 45th St) + rounded stacked-rock SW corner
      {
        const R_tm = new Rng(45067);
        const ch = 0.16;
        const tTie = (
          t0: number, e0: number, t1: number, e1: number,
          y0: number, y1: number, off: number, shade: number, groove: boolean, isTop: boolean,
        ) => {
          const dt = t1 - t0, de = e1 - e0, L = Math.hypot(dt, de);
          if (L < 0.08) return;
          const ut = dt / L, ue = de / L, dx = UX * ut + EX * ue, dz = UZ * ut + EZ * ue;
          const tc = (t0 + t1) * 0.5, ec = (e0 + e1) * 0.5;
          if (groove) {
            const [gx, gz] = toW(tc, ec);
            g.set(P('concrete'), [30, 24, 19]);
            g.box(gx, y0 - 0.019, gz, L - 0.01, 0.020, 0.18, dx, dz);
          }
          const [x, z] = toW(tc + ue * off, ec - ut * off);
          const tcV: V3 = [TIMBER[0] + shade, TIMBER[1] + shade * 0.8, TIMBER[2] + shade * 0.65];
          const topH = isTop ? 0.016 : 0;
          g.set(P('concrete'), tcV);
          g.box(x, y0, z, L - 0.022, y1 - y0 - topH, 0.24, dx, dz, groove);
          if (isTop) {
            g.set(P('concrete'), [tcV[0] - 14, tcV[1] - 11, tcV[2] - 9]);
            g.box(x, y1 - topH, z, L - 0.022, topH, 0.24, dx, dz);
          }
        };

        // 17th Ave NE (centerline swE(t) + 1.40 -> outer west face swE(t) + 1.28)
        const buildTimber17 = (ta: number, tb: number, stepDownSouth: boolean, fixedCourses?: number) => {
          const nb = Math.max(1, Math.round((tb - ta) / 2.2)), step = (tb - ta) / nb;
          for (let i = 0; i < nb; i++) {
            const a = ta + i * step, b = a + step, m = (a + b) * 0.5;
            const ea = swE(a) + 1.40, eb = swE(b) + 1.40, em = swE(m) + 1.40;
            const yb = Math.min(tat(a, ea - 0.15), tat(b, eb - 0.15));
            const nc = fixedCourses ?? (m > 2 ? 5 : m > -14 ? 4 : 3);
            let maxC = 0;
            for (let c = 0; c < nc; c++) {
              const ca = a;
              // Step down 5-4-3-2-1 toward the north purple wing at t = 20.60 (p2_front_steps_lions.jpg)
              const cb = stepDownSouth ? Math.min(b, tb - c * 0.45) : b;
              if (cb - ca < 0.20) continue;
              maxC = c + 1;
              const y0 = c === 0 ? yb - 0.28 : yb + c * ch + 0.018;
              const y1 = yb + (c + 1) * ch;
              const off = (c % 2 === 0 ? -0.005 : 0.005) + R_tm.r(-0.008, 0.008);
              const shade = (c % 2 === 0 ? -6 : 6) + R_tm.r(-9, 9);
              const isTop = c === nc - 1 || (stepDownSouth && cb > tb - (c + 1) * 0.45 + 0.05);
              tTie(ca, swE(ca) + 1.40, cb, swE(cb) + 1.40, y0, y1, off, shade, c > 0, isTop);
            }
            if (maxC > 0) {
              if (stepDownSouth && b > tb - 2.0) {
                // Split collider into two steps so the stepped-down nose matches visually
                const tm = (a + b) * 0.5;
                cbox(a, tm, em - 0.12, em + 0.12, yb - 0.25, yb + Math.min(maxC, 4) * ch);
                cbox(tm, b, em - 0.12, em + 0.12, yb - 0.25, yb + Math.min(maxC, 2) * ch);
              } else {
                cbox(a, b, em - 0.12, em + 0.12, yb - 0.25, yb + maxC * ch);
              }
            }
          }
        };
        buildTimber17(T_KD, 20.60, true);
        buildTimber17(24.60, 29.20, false, 4);

        // NE 45th St (e = -8.70..1.20, centerline sw45T(e) - 1.40 -> south face sw45T(e) - 1.28), tapering 4 -> 1-2 courses
        const eStart = -8.70, eEnd = 1.20, nb45 = 5, step45 = (eEnd - eStart) / nb45;
        const c45 = [4, 4, 3, 2, 2];
        for (let i = 0; i < nb45; i++) {
          const a = eStart + i * step45, b = a + step45, m = (a + b) * 0.5;
          const ta = sw45T(a) - 1.40, tb = sw45T(b) - 1.40, tm = sw45T(m) - 1.40;
          const yb = Math.min(tat(ta + 0.15, a), tat(tb + 0.15, b));
          const nc = c45[i];
          for (let c = 0; c < nc; c++) {
            const eb = (i === nb45 - 1 && c === 1) ? m + 0.10 : b; // taper final bay from 2 to 1 course
            const y0 = c === 0 ? yb - 0.28 : yb + c * ch + 0.018;
            const y1 = yb + (c + 1) * ch;
            const off = (c % 2 === 0 ? -0.005 : 0.005) + R_tm.r(-0.008, 0.008);
            const shade = (c % 2 === 0 ? -6 : 6) + R_tm.r(-9, 9);
            tTie(sw45T(a) - 1.40, a, sw45T(eb) - 1.40, eb, y0, y1, off, shade, c > 0, c === nc - 1 || (i === nb45 - 1 && c === 0));
          }
          cbox(tm - 0.12, tm + 0.12, a, b, yb - 0.25, yb + nc * ch);
        }

        // Rounded dry-stacked rock SW corner (r ~ 1.2 m outer arc joining (29.20, e17) and (t45, -8.70), crop_sv07_corner.png)
        const e17 = swE(29.20) + 1.40, t45 = sw45T(-8.70) - 1.40;
        const tC = 29.20, eC = -8.70, rT = t45 - tC, rE = eC - e17;
        const arcPt = (ang: number, inset = 0): Pt => [
          tC + Math.sin(ang) * (rT - inset),
          eC - Math.cos(ang) * (rE - inset),
        ];
        const R_rk = new Rng(45071);
        const nCourses = 4;
        for (let c = 0; c < nCourses; c++) {
          const nRocks = 7 - (c === 3 ? 1 : 0);
          const inset = c * 0.035;
          for (let j = 0; j < nRocks; j++) {
            const f = (j + 0.5 + (c % 2 === 1 ? 0.18 : -0.10)) / nRocks;
            const ang = Math.max(0.03, Math.min(Math.PI * 0.5 - 0.03, f * Math.PI * 0.5));
            const [rt, re] = arcPt(ang, inset + R_rk.r(-0.02, 0.03));
            const yb = tat(rt, re);
            const sx = R_rk.r(0.18, 0.25), sy = R_rk.r(0.085, 0.115), sz = R_rk.r(0.13, 0.17);
            // Tangent in (x=e, z=t) is (sin(ang), cos(ang)); align rock's local x along tangent
            const ry = Math.atan2(-Math.cos(ang), Math.sin(ang)) + R_rk.r(-0.18, 0.18);
            k.add(rockGeo.clone(), {
              p: [re, yb + c * 0.145 + (c === 0 ? 0.02 : 0.055), rt],
              r: [R_rk.r(-0.10, 0.10), ry, R_rk.r(-0.10, 0.10)],
              s: [sx, sy, sz], c: R_rk.pick(rockCols), g: 0.93,
            });
          }
        }
        // Subtle dark soil/stone backing core + 4-segment collider tucked strictly inside the sidewalk edges
        const arcSegs = 4;
        for (let i = 0; i < arcSegs; i++) {
          const [ta, ea] = arcPt((i / arcSegs) * Math.PI * 0.5, 0.08);
          const [tb, eb] = arcPt(((i + 1) / arcSegs) * Math.PI * 0.5, 0.08);
          const tm = (ta + tb) * 0.5, em = (ea + eb) * 0.5, L = Math.hypot(tb - ta, eb - ea);
          const yb = Math.min(tat(ta, ea), tat(tb, eb));
          g.set(P('concrete'), [58, 54, 48]);
          rbox(tm, em, L + 0.04, 0.18, yb - 0.25, yb + 0.48, tb - ta, eb - ea);
          cwall(ta, ea, tb, eb, yb - 0.25, yb + 0.60);
        }
      }

      // West screen wall (E_SW = -3.60, e = -3.69..-3.51, t = -29.14..14.941 = 44.08 m; Part 3 owns N courtyard wall):
      // C_n1 (3.70 m, solid) + 10 x 2.50 m paired concrete (0.02 m recessed center seam) + C_s1 (1.30 m, solid),
      // alternating with 11 x 1.28 m pierced-brick panels (0.08 m lower, running down to exterior lawn grade).
      {
        const eW = E_SW - 0.09, eE = E_SW + 0.09;
        const SEAM_GR: V3 = [44, 44, 38];
        const panels: { a: number; b: number; brick: boolean; seam: boolean; yt: number }[] = [];
        const concWidths = [3.70, ...Array<number>(10).fill(2.50), 1.30];
        let cur = T_KD;
        for (let ci = 0; ci < concWidths.length; ci++) {
          const isLast = ci === concWidths.length - 1;
          const a = cur, b = isLast ? chkNW[0] : cur + concWidths[ci];
          const mid = (a + b) * 0.5;
          const yt = mid >= 0.00
            ? 75.00
            : mid >= T_NW
              ? 75.30
              : Math.max(75.30, Math.round((tat(mid, E_SW) + 1.65) * 10) / 10);
          panels.push({ a, b, brick: false, seam: ci > 0 && !isLast, yt });
          cur = b;
          if (!isLast) {
            panels.push({ a: cur, b: cur + 1.28, brick: true, seam: false, yt });
            cur += 1.28;
          }
        }
        for (let i = 0; i < panels.length; i++) {
          const pn = panels[i];
          const yb = Math.min(tat(pn.a, eW), tat(pn.b, eW), tat(pn.a, eE), tat(pn.b, eE));
          if (pn.brick) {
            const y1 = Math.min(panels[i - 1].yt, panels[i + 1].yt) - 0.08;
            const yBot = yb - 0.24;
            // Clamp panel height to PB_TEX_H so ClampToEdgeWrapping never stretches the bottom mortar pixel
            const yPb0 = Math.max(yBot, y1 - (PB_TEX_H - 0.01));
            if (yPb0 > yBot + 0.01) {
              g.set(P('brickold'), [114, 78, 55]);
              lbox(pn.a, pn.b, E_SW - 0.068, E_SW + 0.068, yBot, yPb0 + 0.01);
            }
            addPiercedBrickPanel(pn.a, E_SW, pn.b, E_SW, yPb0, y1, 0.14, true);
          } else {
            g.set(P('concrete'), WALL_GR);
            if (pn.seam) {
              const sm = (pn.a + pn.b) * 0.5;
              lbox(pn.a, sm - 0.01, eW, eE, yb - 0.35, pn.yt);
              lbox(sm + 0.01, pn.b, eW, eE, yb - 0.35, pn.yt);
              g.set(P('concrete'), SEAM_GR);
              lbox(sm - 0.01, sm + 0.01, E_SW - 0.065, E_SW + 0.065, yb - 0.35, pn.yt - 0.008);
            } else {
              lbox(pn.a, pn.b, eW, eE, yb - 0.35, pn.yt);
            }
            cbox(pn.a, pn.b, eW, eE, yb - 0.30, pn.yt);
          }
        }

        // Low single-course timber mulch-bed curb ~0.55 m west of screen wall (e = -4.25),
        // stopping north of the mailbox (14.30) and clearing t34[3] (5.56, -5.19, r=0.40) by +0.49 m.
        const cStart = -28.90, cEnd = 13.65, eCurb = -4.25;
        const nCurb = Math.round((cEnd - cStart) / 2.2), cStep = (cEnd - cStart) / nCurb;
        const mp: number[] = [], mn: number[] = [], mi: number[] = [];
        for (let i = 0; i < nCurb; i++) {
          const a = cStart + i * cStep, b = a + cStep, m = (a + b) * 0.5;
          const ya = tat(a, eCurb), yb = tat(b, eCurb), ym = tat(m, eCurb);
          const yTop = Math.max(ya, yb, ym) + 0.075;
          g.set(P('concrete'), i % 2 === 0 ? TIMBER : [TIMBER[0] - 6, TIMBER[1] - 5, TIMBER[2] - 4]);
          lbox(a + 0.01, b - 0.01, eCurb - 0.05, eCurb + 0.05, Math.min(ya, yb) - 0.18, yTop);
          // Subtle terrain-hugging dark mulch strip between curb and screen wall
          const base = mp.length / 3;
          const e0 = eCurb + 0.03, e1 = eW + 0.01;
          const ya0 = tSurf(a, e0) + 0.028, yb0 = tSurf(b, e0) + 0.028;
          const yb1 = tSurf(b, e1) + 0.028, ya1 = tSurf(a, e1) + 0.028;
          mp.push(e0, ya0, a, e0, yb0, b, e1, yb1, b, e1, ya1, a);
          for (let q = 0; q < 4; q++) mn.push(0, 1, 0);
          mi.push(base, base + 1, base + 2, base, base + 2, base + 3);
          if (i === 0) {
            const eb = mp.length / 3;
            mp.push(e1, ya1 - 0.10, a, e0, ya0 - 0.10, a, e0, ya0, a, e1, ya1, a);
            for (let q = 0; q < 4; q++) mn.push(0, 0, -1);
            mi.push(eb, eb + 1, eb + 2, eb, eb + 2, eb + 3);
          }
          if (i === nCurb - 1) {
            const eb = mp.length / 3;
            mp.push(e0, yb0 - 0.10, b, e1, yb1 - 0.10, b, e1, yb1, b, e0, yb0, b);
            for (let q = 0; q < 4; q++) mn.push(0, 0, 1);
            mi.push(eb, eb + 1, eb + 2, eb, eb + 2, eb + 3);
          }
        }
        const mGeo = new THREE.BufferGeometry();
        mGeo.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3));
        mGeo.setAttribute('normal', new THREE.Float32BufferAttribute(mn, 3));
        mGeo.setIndex(mi);
        k.add(mGeo, { c: '#3d2e21', g: 0.96 });

        // Slender vertical galvanized-silver pole against west face of C4 (p3_1968_soffit_hoop_zoom_g2.4.jpg)
        const spT = -8.50, spE = -3.73, spY = tat(spT, spE), spTop = 76.45;
        const spH = spTop - (spY - 0.15);
        k.cyl(0.022, 0.024, spH, { p: [spE, spY - 0.15 + spH * 0.5, spT], c: '#adb4b8', m: 0.72, g: 0.36 }, 8);
        for (const sy of [74.15, 75.10]) {
          k.box(0.06, 0.03, 0.06, { p: [spE + 0.02, sy, spT], ...GALV });
        }
      }
    }

    // =======================================================================
    // 5b. PARKING LOTS, DUMPSTERS, NW ENCLOSURE, KD EDGE, POLES, WIRES & SIGNS
    // =======================================================================
    {
      // 27 painted diagonal stalls + north-lot SE E-W line/triangle + dumpster L-stripe (1 merged mesh)
      const sp: number[] = [], sn: number[] = [], si: number[] = [];
      const stripe = (t0: number, e0: number, t1: number, e1: number, w = 0.12) => {
        const dt = t1 - t0, de = e1 - e0, L = Math.hypot(dt, de);
        if (L < 0.05) return;
        const segs = Math.max(1, Math.ceil(L / 0.65));
        const pe = (-dt / L) * (w * 0.5), pt = (de / L) * (w * 0.5);
        for (let i = 0; i < segs; i++) {
          const f0 = i / segs, f1 = (i + 1) / segs;
          const at = t0 + dt * f0, ae = e0 + de * f0, bt = t0 + dt * f1, be = e0 + de * f1;
          const base = sp.length / 3;
          for (const [tt, ee] of [[at - pt, ae - pe], [at + pt, ae + pe], [bt + pt, be + pe], [bt - pt, be - pe]] as const) {
            sp.push(ee, tSurf(tt, ee) + 0.04, tt);
            sn.push(0, 1, 0);
          }
          si.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
      };

      const tan37 = Math.tan(37 * Math.PI / 180);
      const tan35 = Math.tan(35 * Math.PI / 180);
      const tan27 = Math.tan(27 * Math.PI / 180);

      // N row (north lot N): 7 stalls (8 stripes), 37° E of S; numbers 2,4,6,8,10,12,14 (W -> E)
      for (let i = 0; i <= 7; i++) {
        const e0 = -3.10 + 2.95 * i;
        stripe(-28.75, e0, -24.45, e0 + 4.30 * tan37);
        if (i < 7) {
          const f = 0.80, nt = -28.75 + 4.30 * f, ne = e0 + 1.475 + 4.30 * f * tan37;
          addStallNum(2 * (i + 1), nt, ne, -1, -tan37, 0.52, 0.038);
        }
      }
      // S row (north lot S): 8 stalls (9 stripes), 37° E of N; numbers 1,3,5,7,9,11,13,15 (W -> E)
      for (let i = 0; i <= 8; i++) {
        const e0 = -2.85 + 2.90 * i;
        stripe(-15.65, e0, -19.95, e0 + 4.30 * tan37);
        if (i < 8) {
          const f = 0.80, nt = -15.65 - 4.30 * f, ne = e0 + 1.45 + 4.30 * f * tan37;
          addStallNum(2 * i + 1, nt, ne, 1, -tan37, 0.52, 0.038);
        }
      }
      // E68 row (1968 E, painted-only): 5 stalls (6 stripes), 35° S of E; numbers 16..20 (N -> S)
      for (let i = 0; i <= 5; i++) {
        const t0 = -12.20 + 2.52 * i;
        stripe(t0, 20.30, t0 + 3.45 * tan35, 23.75);
        if (i < 5) {
          const ne = 23.00, nt = t0 + 1.26 + (ne - 20.30) * tan35;
          addStallNum(16 + i, nt, ne, -tan35, -1, 0.48, 0.038);
        }
      }
      // E25 row (1925 E): 7 stalls (8 stripes), 27° S of E; numbers 21..27 (N -> S)
      for (let i = 0; i <= 7; i++) {
        const tRef = 1.40 + 3.00 * i;
        const e0 = i === 0 ? 16.40 : i <= 4 ? 14.10 : 15.10, e1 = 23.70;
        stripe(tRef + (e0 - E_SE) * tan27, e0, tRef + (e1 - E_SE) * tan27, e1);
        if (i < 7) {
          const ne = 22.85, nt = (tRef + 1.50) + (ne - E_SE) * tan27;
          addStallNum(21 + i, nt, ne, -tan27, -1, 0.52, 0.038);
        }
      }

      // White E-W line along t = -15.41 (e = 18.20 -> alley edge) + small SE corner triangle of north lot (p.7)
      {
        const eAlley = alleyE(T_NW) - 2.22; // ~23.95, safely inside alleyE(t) - 2.15
        const s8e0 = -2.85 + 2.90 * 8;      // 20.35 at t = -15.65
        const s8e1 = s8e0 + 4.30 * tan37;   // 23.590 at t = -19.95
        const eTriS = s8e0 - (-15.41 - (-15.65)) * tan37; // 20.169
        const tTriN = -19.95 - (eAlley - s8e1) / tan37;   // ~-20.42
        stripe(T_NW, 18.20, T_NW, eAlley);
        stripe(T_NW, eTriS, -15.65, s8e0);
        stripe(-19.95, s8e1, tTriN, eAlley);
        stripe(T_NW, eAlley, tTriN, eAlley);
      }
      // White L-stripe framing the south & west front of the light-gray GARBAGE dumpster
      stripe(-27.00, 20.98, -25.35, 20.98);
      stripe(-25.35, 20.98, -25.35, 23.55);

      const sGeo = new THREE.BufferGeometry();
      sGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
      sGeo.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3));
      sGeo.setIndex(si);
      sGeo.computeBoundingSphere();
      const sMesh = new THREE.Mesh(sGeo, new THREE.MeshStandardMaterial({
        color: '#d8d5ca', roughness: 0.9,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      }));
      sMesh.name = 'sae_parking_stripes';
      sMesh.receiveShadow = true;
      sMesh.matrixAutoUpdate = false;
      sMesh.updateMatrix();
      localGroup.add(sMesh);

      // 2 NE front-load dumpsters (§8.2) + 1 bright-green wheeled plastic roll-cart (Dec 2024 p.6, p.7)
      const addDumpster = (
        t: number, e: number, w: number, d: number, h: number, ry: number,
        body: string, trim: string, withLabel: boolean, ribbed: boolean,
        box: [number, number, number, number],
      ) => {
        const cs = Math.cos(ry), snr = Math.sin(ry);
        const cOffs: [number, number][] = [
          [-w * 0.40, -d * 0.37], [-w * 0.40, d * 0.37], [w * 0.40, -d * 0.37], [w * 0.40, d * 0.37],
        ];
        const y = Math.min(...cOffs.map(([sx, sz]) => tat(t - sx * snr + sz * cs, e + sx * cs + sz * snr))) + 0.005;
        const at = (lx: number, ly: number, lz: number): [number, number, number] =>
          [e + lx * cs + lz * snr, y + ly, t - lx * snr + lz * cs];
        for (const [sx, sz] of cOffs) {
          k.cyl(0.06, 0.06, 0.05, { p: at(sx, 0.05, sz), r: [0, ry, Math.PI / 2], c: '#222528', m: 0.6, g: 0.5 }, 8);
        }
        k.box(w, h, d, { p: at(0, 0.09 + h * 0.5, 0), r: [0, ry, 0], c: body, m: 0.46, g: 0.58 });
        k.box(w + 0.06, 0.07, d + 0.06, { p: at(0, 0.09 + h, 0), r: [0, ry, 0], c: trim, m: 0.5, g: 0.52 });
        k.box(w + 0.03, 0.055, d + 0.03, { p: at(0, 0.09 + h * 0.52, 0), r: [0, ry, 0], c: trim, m: 0.5, g: 0.55 });
        if (ribbed) {
          for (const fx of [-0.34, -0.11, 0.11, 0.34]) {
            k.box(0.045, h - 0.10, d + 0.035, { p: at(w * fx, 0.09 + h * 0.5, 0), r: [0, ry, 0], c: trim, m: 0.5, g: 0.56 });
          }
        }
        const lidW = w * 0.47;
        for (const sx of [-w * 0.245, w * 0.245]) {
          k.rbox(lidW, 0.07, d + 0.06, 0.02, { p: at(sx, 0.14 + h, 0), r: [0.05, ry, 0], c: '#1c1f22', g: 0.64 });
        }
        for (const sx of [-1, 1]) {
          k.box(0.08, 0.13, d * 0.48, { p: at(sx * (w * 0.5 + 0.04), 0.09 + h * 0.48, 0), r: [0, ry, 0], c: trim, m: 0.5, g: 0.55 });
        }
        if (withLabel) {
          const [le, ly, lt] = at(-0.18, 0.88, d * 0.5 + 0.012);
          decal(garbageTex(), 0.78, 0.29, le, ly, lt, ry, { rough: 0.72 });
        }
        cbox(box[0], box[1], box[2], box[3], y - 0.20, y + h + 0.20);
      };
      // Light-gray GARBAGE dumpster: t = -26.90..-25.60, e = 21.15..23.25
      addDumpster(-26.25, 22.20, 1.92, 1.18, 1.16, -0.04, '#969b9d', '#666b6e', true, false, [-26.90, -25.60, 21.15, 23.25]);
      // Slightly smaller darker-gray ribbed dumpster: t = -28.45..-27.15, e = 21.45..23.55
      addDumpster(-27.80, 22.50, 1.76, 1.08, 1.04, -0.03, '#545a5e', '#393e42', false, true, [-28.45, -27.15, 21.45, 23.55]);

      // Bright-green wheeled plastic roll-cart at (-28.45, 20.65), 0.65 x 0.75 x 1.05 m
      {
        const ct = -28.45, ce = 20.65, cy = tat(ct, ce);
        k.rbox(0.56, 0.48, 0.62, 0.03, { p: [ce, cy + 0.28, ct], c: '#1b7d3e', g: 0.58 });
        k.rbox(0.62, 0.50, 0.70, 0.03, { p: [ce, cy + 0.72, ct], c: '#1e8844', g: 0.56 });
        k.box(0.65, 0.055, 0.74, { p: [ce, cy + 0.96, ct], c: '#176b35', g: 0.58 });
        k.rbox(0.65, 0.08, 0.75, 0.028, { p: [ce, cy + 1.01, ct], r: [0.03, 0, 0], c: '#21944a', g: 0.54 });
        // Rear handle bar (north) & front lift bar (south) + 2 black rear wheels
        k.cyl(0.016, 0.016, 0.54, { p: [ce, cy + 0.97, ct - 0.36], r: [0, 0, Math.PI / 2], c: '#155e2f', g: 0.6 }, 6);
        k.cyl(0.012, 0.012, 0.30, { p: [ce, cy + 0.52, ct + 0.34], r: [0, 0, Math.PI / 2], c: '#232629', m: 0.4, g: 0.55 }, 6);
        for (const sx of [-0.28, 0.28]) {
          k.cyl(0.11, 0.11, 0.05, { p: [ce + sx, cy + 0.11, ct - 0.27], r: [0, 0, Math.PI / 2], c: '#1e2124', g: 0.7 }, 10);
        }
        cbox(ct - 0.375, ct + 0.375, ce - 0.325, ce + 0.325, cy - 0.15, cy + 1.05);
      }

      // Shared merged alpha-tested chain-link mesh buffer (NW enclosure + continuous KD fence = 1 draw call)
      const clTex = chainLinkTex();
      const clPos: number[] = [], clNor: number[] = [], clUv: number[] = [], clIdx: number[] = [];
      const addMeshPanel = (t0: number, e0: number, y0: number, t1: number, e1: number, y1: number, h: number) => {
        if (!clTex) return;
        const L = Math.hypot(t1 - t0, e1 - e0);
        if (L < 0.02) return;
        const base = clPos.length / 3;
        clPos.push(e0, y0, t0, e1, y1, t1, e1, y1 + h, t1, e0, y0 + h, t0);
        // (e1-e0, 0, t1-t0) x (0, 1, 0) = (-(t1-t0), 0, e1-e0)
        const nx = -(t1 - t0) / L, nz = (e1 - e0) / L;
        for (let i = 0; i < 4; i++) clNor.push(nx, 0, nz);
        clUv.push(0, 0, L * 2.6, 0, L * 2.6, h * 2.6, 0, h * 2.6);
        clIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      };

      // NW corner dark-gray tarp / chain-link storage enclosure (Aug 2025, t = -23.80..-19.60, e = -3.45..-1.85)
      {
        const ta = -23.80, tb = -19.60, ea = -3.45, eb = -1.85, h = 1.65;
        const em = (ea + eb) * 0.5, tm = (ta + tb) * 0.5;
        const ya = tat(ta, em), yb = tat(tb, em), ym = Math.min(ya, yb), yt = Math.max(ya, yb) + h;
        k.box(eb - ea - 0.14, yt - ym + 0.08, tb - ta - 0.14, { p: [em, (ym - 0.22 + yt - 0.14) * 0.5, tm], c: '#35393c', g: 0.90 });
        k.rbox(eb - ea - 0.08, 0.08, tb - ta - 0.08, 0.02, { p: [em, yt - 0.10, tm], c: '#3d4144', g: 0.88 });
        for (const pt of [ta, tm, tb]) for (const pe of [ea, eb]) {
          const py = tat(pt, pe);
          k.cyl(0.03, 0.03, yt - py + 0.20, { p: [pe, (py - 0.20 + yt) * 0.5, pt], ...GALV }, 6);
        }
        for (const pe of [ea, eb]) k.box(0.04, 0.04, tb - ta, { p: [pe, yt - 0.02, tm], ...GALV });
        for (const pt of [ta, tb]) k.box(eb - ea, 0.04, 0.04, { p: [em, yt - 0.02, pt], ...GALV });
        addMeshPanel(ta, eb, ym, tb, eb, ym, yt - ym - 0.02);
        addMeshPanel(ta, ea, ym, ta, eb, ym, yt - ym - 0.02);
        addMeshPanel(tb, ea, ym, tb, eb, ym, yt - ym - 0.02);
        cbox(ta, tb, ea, eb, ym - 0.25, yt);
      }

      // KD north boundary (T_KD = -29.14, e = -3.60..23.80): 1.00 m smooth gray concrete wall + continuous 1.22 m fence
      {
        const e0 = E_SW, e1 = 23.80, n = 10, de = (e1 - e0) / n;
        const tN = T_KD - 0.12, tS = T_KD + 0.12, wallH = 1.00;
        const kdTop = (e: number) => tat(T_KD, e) + wallH;
        const KD_COL: V3 = [114, 113, 108], KD_SEAM: V3 = [72, 71, 68];
        for (let i = 0; i < n; i++) {
          const a = e0 + i * de, b = i === n - 1 ? e1 : a + de;
          const ga = i === 0 ? a : a + 0.008, gb = i === n - 1 ? b : b - 0.008;
          const ya = kdTop(ga), yb = kdTop(gb);
          const yBot = Math.min(tat(T_KD, a), tat(T_KD, b)) - 0.35;
          const L = gb - ga, dy = yb - ya;
          g.set(P('concrete'), KD_COL);
          qFace(toV(tS, ga, yBot), toV(tS, gb, yBot), toV(tS, gb, yb), toV(tS, ga, ya), toN(1, 0, 0), L, 1.35);
          qFace(toV(tN, gb, yBot), toV(tN, ga, yBot), toV(tN, ga, ya), toV(tN, gb, yb), toN(-1, 0, 0), L, 1.35);
          qFace(toV(tN, ga, ya), toV(tS, ga, ya), toV(tS, gb, yb), toV(tN, gb, yb), toN(0, -dy, L), 0.24, L);
          qFace(toV(tN, ga, yBot), toV(tS, ga, yBot), toV(tS, ga, ya), toV(tN, ga, ya), toN(0, -1, 0), 0.24, 1.35);
          qFace(toV(tS, gb, yBot), toV(tN, gb, yBot), toV(tN, gb, yb), toV(tS, gb, yb), toN(0, 1, 0), 0.24, 1.35);
          if (i < n - 1) {
            // Subtle recessed vertical control joint (p7_kd_wall_hedge_light.jpg)
            g.set(P('concrete'), KD_SEAM);
            lbox(tN + 0.015, tS - 0.015, b - 0.008, b + 0.008, yBot, kdTop(b) - 0.006);
          }
          cbox(tN, tS, a, b, yBot + 0.05, Math.max(ya, yb));
        }

        // Continuous 1.22 m (4') galvanized chain-link fence (e = -3.60..23.55, south/SAE side of hedge)
        const fT = T_KD + 0.05; // -29.09, seated on wall [-29.26, -29.02]
        const fE0 = E_SW, fE1 = 23.55, fBays = 11, fh = 1.22;
        for (let i = 0; i <= fBays; i++) {
          const fe = lerp(fE0, fE1, i / fBays), fy = kdTop(fe) - 0.02;
          k.cyl(0.028, 0.028, fh + 0.08, { p: [fe, fy + fh * 0.5 - 0.02, fT], ...GALV }, 7);
          if (i < fBays) {
            const ne = lerp(fE0, fE1, (i + 1) / fBays), ny = kdTop(ne) - 0.02;
            const len = Math.hypot(ne - fe, ny - fy), rz = Math.atan2(ny - fy, ne - fe);
            k.box(len, 0.032, 0.032, { p: [(fe + ne) * 0.5, (fy + ny) * 0.5 + fh, fT], r: [0, 0, rz], ...GALV });
            addMeshPanel(fT, fe, fy, fT, ne, ny, fh);
          }
        }
        cwall(fT, fE0, fT, fE1, tat(T_KD, fE1) - 0.20, kdTop(fE0) + fh + 0.04);

        // 1 generic towing sign on fence near stall 12/14 (no real business name or phone number)
        const tsE = 14.80, tsY = kdTop(tsE) + 0.72, tsT = fT + 0.028;
        k.box(0.58, 0.42, 0.012, { p: [tsE, tsY, tsT], c: '#b4bac0', m: 0.55, g: 0.48 });
        decal(parkSignTex('tow'), 0.58, 0.42, tsE, tsY, tsT + 0.013, 0, { rough: 0.88, metal: 0 });

        // KD lot-light pole (Part 5 verified clearance): (-28.88, 10.60), r = 0.045, h = 5.0 m (in Kit)
        const lpT = -28.88, lpE = 10.60, lpY = tat(lpT, lpE), lpTop = lpY + 5.00;
        k.cyl(0.040, 0.045, 5.20, { p: [lpE, lpY + 2.40, lpT], ...GALV }, 8);
        k.box(0.06, 0.05, 0.14, { p: [lpE, lpY + 0.85, lpT - 0.07], ...GALV }); // standoff to KD wall
        k.box(0.68, 0.045, 0.045, { p: [lpE, lpTop - 0.02, lpT], ...GALV });      // horizontal T-bar
        const _hq = new THREE.Quaternion(), _he = new THREE.Euler();
        for (const sg of [-1, 1] as const) {
          // Angle slightly down and outward toward SW (sg=-1) and SE (sg=+1)
          _he.set(0.42, sg * 0.40, 0, 'YXZ');
          _hq.setFromEuler(_he);
          const xyz = new THREE.Euler().setFromQuaternion(_hq, 'XYZ');
          const hx = lpE + sg * 0.27, hy = lpTop + 0.09, hz = lpT + 0.04;
          k.box(0.035, 0.10, 0.035, { p: [lpE + sg * 0.27, lpTop + 0.03, lpT], ...GALV });
          k.rbox(0.28, 0.19, 0.10, 0.018, { p: [hx, hy, hz], r: [xyz.x, xyz.y, xyz.z], c: '#7a8084', m: 0.48, g: 0.48 });
          const fwd = new THREE.Vector3(0, 0, 0.052).applyQuaternion(_hq);
          k.box(0.23, 0.14, 0.012, { p: [hx + fwd.x, hy + fwd.y, hz + fwd.z], r: [xyz.x, xyz.y, xyz.z], c: '#eef3f0', e: 5 });
        }
        cbox(lpT - 0.05, lpT + 0.05, lpE - 0.05, lpE + 0.05, lpY - 0.15, lpTop);
      }

      if (clTex && clPos.length > 0) {
        const clGeo = new THREE.BufferGeometry();
        clGeo.setAttribute('position', new THREE.Float32BufferAttribute(clPos, 3));
        clGeo.setAttribute('normal', new THREE.Float32BufferAttribute(clNor, 3));
        clGeo.setAttribute('uv', new THREE.Float32BufferAttribute(clUv, 2));
        clGeo.setIndex(clIdx);
        clGeo.computeBoundingSphere();
        const clMesh = new THREE.Mesh(clGeo, new THREE.MeshStandardMaterial({
          map: clTex, alphaTest: 0.35, side: THREE.DoubleSide, metalness: 0.55, roughness: 0.48,
        }));
        clMesh.matrixAutoUpdate = false;
        clMesh.updateMatrix();
        localGroup.add(clMesh);
      }

      // Utility poles along the east alley (both in Kit, NO crossarms, NO transformers; Dec 2024 p.5, p.6, p.8)
      const WOOD_P = { c: '#4d463e', g: 0.95 };
      const ARM_G = { c: '#b4b9bc', m: 0.55, g: 0.42 };
      const addEastCobraArm = (pe: number, pt: number, yMount: number, eTip: number) => {
        const yHead = yMount + 0.38, eArmEnd = eTip - 0.48;
        const cv = new THREE.CubicBezierCurve3(
          new THREE.Vector3(pe + 0.08, yMount, pt),
          new THREE.Vector3(pe + 0.55, yMount + 0.24, pt),
          new THREE.Vector3(eArmEnd - 0.38, yHead, pt),
          new THREE.Vector3(eArmEnd, yHead, pt),
        );
        k.add(new THREE.TubeGeometry(cv, 8, 0.030, 6, false), ARM_G);
        const hc = eTip - 0.27;
        k.rbox(0.54, 0.085, 0.22, 0.03, { p: [hc, yHead + 0.005, pt], c: '#9fa5a9', m: 0.50, g: 0.44 });
        k.cyl(0.034, 0.034, 0.05, { p: [hc - 0.08, yHead + 0.065, pt], c: '#3b5a82', g: 0.45 }, 6); // photocell
        k.box(0.38, 0.02, 0.16, { p: [hc + 0.04, yHead - 0.042, pt], c: '#fff0d4', e: 6 });
      };

      // Pole 1: (5.50, 23.75)
      const p1t = 5.50, p1e = 23.75, p1y = tat(p1t, p1e), p1Top = p1y + 10.5;
      k.cyl(0.105, 0.175, 10.8, { p: [p1e, p1y + 5.1, p1t], ...WOOD_P }, 10);
      addEastCobraArm(p1e, p1t, p1Top - 1.40, 25.55);
      // Small gray rectangular telecom box on east side ~0.5 m below arm + lower west-side U-guard
      k.rbox(0.18, 0.34, 0.24, 0.02, { p: [p1e + 0.20, p1Top - 1.90, p1t], c: '#7d8387', m: 0.42, g: 0.52 });
      k.box(0.075, 3.40, 0.095, { p: [p1e - 0.165, p1y + 1.65, p1t], c: '#7f8589', m: 0.45, g: 0.50 });
      k.cyl(0.024, 0.024, 2.20, { p: [p1e - 0.15, p1y + 4.40, p1t], c: '#868c90', m: 0.50, g: 0.48 }, 6);
      // Clamp collider east edge to 23.80 to satisfy strict col bbox rule (e <= 23.80)
      cbox(p1t - 0.18, p1t + 0.18, p1e - 0.18, 23.80, p1y - 0.20, p1Top);

      // Pole 2: (-28.50, 23.75)
      const p2t = -28.50, p2e = 23.75, p2y = tat(p2t, p2e), p2Top = p2y + 10.5;
      k.cyl(0.105, 0.175, 10.8, { p: [p2e, p2y + 5.1, p2t], ...WOOD_P }, 10);
      addEastCobraArm(p2e, p2t, p2Top - 1.40, 25.55);
      // Short west-pointing bracket arm (23.75 -> 23.00, p2Top - 0.55) + compact light-gray luminaire
      {
        const yW = p2Top - 0.55;
        const wCv = new THREE.CubicBezierCurve3(
          new THREE.Vector3(p2e - 0.08, yW - 0.08, p2t),
          new THREE.Vector3(p2e - 0.22, yW + 0.06, p2t),
          new THREE.Vector3(23.34, yW + 0.08, p2t),
          new THREE.Vector3(23.18, yW + 0.08, p2t),
        );
        k.add(new THREE.TubeGeometry(wCv, 6, 0.024, 6, false), ARM_G);
        k.rbox(0.30, 0.075, 0.18, 0.025, { p: [23.12, yW + 0.06, p2t], c: '#b0b6ba', m: 0.48, g: 0.45 });
        k.box(0.20, 0.018, 0.12, { p: [23.10, yW + 0.018, p2t], c: '#fff0d4', e: 5 });
      }
      // Lower riser U-guard & twin conduits (p8_pole2_base_kd.jpg)
      k.box(0.11, 1.85, 0.14, { p: [p2e + 0.16, p2y + 0.88, p2t], c: '#6e7478', m: 0.48, g: 0.52 });
      k.cyl(0.032, 0.032, 4.80, { p: [p2e + 0.14, p2y + 4.10, p2t - 0.035], c: '#7b8185', m: 0.48, g: 0.50 }, 6);
      k.cyl(0.026, 0.026, 4.80, { p: [p2e + 0.15, p2y + 4.10, p2t + 0.045], c: '#8c9296', m: 0.52, g: 0.46 }, 6);
      cbox(p2t - 0.18, p2t + 0.18, p2e - 0.18, 23.80, p2y - 0.20, p2Top);

      // Overhead catenary wires ([e, y, t] in Kit; exact endpoints from dec2024_addendum.md §5)
      const _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _eu = new THREE.Euler();
      const wire = (a: V3, b: V3, sag: number, segs = 5, rad = 0.012) => {
        const pt = (f: number) => new THREE.Vector3(
          a[0] + (b[0] - a[0]) * f,
          a[1] + (b[1] - a[1]) * f - 4 * sag * f * (1 - f),
          a[2] + (b[2] - a[2]) * f,
        );
        for (let i = 0; i < segs; i++) {
          const u = pt(i / segs), v = pt((i + 1) / segs), d = v.clone().sub(u), L = d.length();
          _q.setFromUnitVectors(_up, d.normalize());
          _eu.setFromQuaternion(_q);
          k.cyl(rad, rad, L + 0.01, {
            p: [(u.x + v.x) * 0.5, (u.y + v.y) * 0.5, (u.z + v.z) * 0.5],
            r: [_eu.x, _eu.y, _eu.z], c: '#1e2022', g: 0.7,
          }, 5);
        }
      };
      // Pole 1 <-> Pole 2 (3 shaft-to-shaft spans at 23.75 ± 0.105, tucked into tapered shafts)
      wire([23.645, p1Top - 0.45, p1t], [23.645, p2Top - 0.45, p2t], 0.75, 6, 0.012);
      wire([23.855, p1Top - 2.10, p1t], [23.855, p2Top - 2.15, p2t], 0.90, 6, 0.014);
      wire([23.645, p1Top - 2.45, p1t], [23.645, p2Top - 2.50, p2t], 0.95, 6, 0.013);
      // Wire 1: service drop to 1925 east weatherhead (13.44, 77.15, 8.05)
      wire([23.645, p1Top - 1.25, p1t], [13.44, 77.15, 8.05], 0.45, 4, 0.011);
      // Wire 2: telecom drop to 1968 south brick wall (15.80, 79.50, 0.49)
      wire([23.645, p1Top - 2.25, p1t], [15.80, 79.50, 0.49], 0.40, 4, 0.011);
      // 2 very thin (r = 0.006) wires to SE metal streetlamp (-257.8, -371.5) at mid-height
      const [seT, seE] = toL(-257.8, -371.5), seY = T.at(-257.8, -371.5);
      wire([23.68, p1Top - 0.25, p1t], [seE, seY + 4.55, seT], 0.55, 5, 0.006);
      wire([23.75, p1Top - 1.45, p1t], [seE, seY + 4.25, seT], 0.60, 5, 0.006);

      // Street signs mounted on existing streetlamps & 17th Ave NE bike-route post
      const addSign = (
        kind: Parameters<typeof streetSignTex>[0],
        w: number, h: number, e: number, y: number, t: number, ry: number, dbl = false,
      ) => {
        const tex = streetSignTex(kind), sx = Math.sin(ry), cz = Math.cos(ry);
        k.box(w, h, 0.014, { p: [e, y, t], r: [0, ry, 0], c: '#a4aaae', m: 0.65, g: 0.45 });
        decal(tex, w, h, e + sx * 0.010, y, t + cz * 0.010, ry, { rough: 0.88, metal: 0 });
        if (dbl) decal(tex, w, h, e - sx * 0.010, y, t - cz * 0.010, ry + Math.PI, { rough: 0.88, metal: 0 });
      };
      // SE streetlamp (-257.8, -371.5): ONE WAY & NO PARKING facing S/SE
      const seRy = 0.22, seOff = 0.115;
      addSign('oneway', 0.42, 0.56, seE + Math.sin(seRy) * seOff, seY + 2.92, seT + Math.cos(seRy) * seOff, seRy);
      addSign('nopark', 0.30, 0.42, seE + Math.sin(seRy) * seOff, seY + 2.35, seT + Math.cos(seRy) * seOff, seRy);
      // 17th Ave NE planting strip (-294.5, -379.5): galvanized post + bike-route & small parking sign
      const [bpT, bpE] = toL(-294.5, -379.5), bpY = T.at(-294.5, -379.5);
      k.cyl(0.028, 0.028, 3.05, { p: [bpE, bpY + 1.32, bpT], ...GALV }, 8);
      addSign('bike', 0.36, 0.58, bpE - 0.01, bpY + 2.55, bpT + 0.042, -0.18);
      addSign('park_small', 0.30, 0.40, bpE - 0.015, bpY + 1.88, bpT + 0.040, -0.32);
      // SW streetlamp (-289.03, -371.2): lower NE 45th St E/right, 17th Ave NE N/left, upper NE 45th St centered & larger (crop_sv07_corner.png)
      const [swT, swE0] = toL(-289.03, -371.2), swY = T.at(-289.03, -371.2);
      k.box(0.22, 0.04, 0.04, { p: [swE0 + 0.12, swY + 3.62, swT], ...GALV });
      addSign('ne45', 0.78, 0.20, swE0 + 0.49, swY + 3.62, swT, 0, true);
      k.box(0.04, 0.04, 0.22, { p: [swE0, swY + 3.50, swT - 0.12], ...GALV });
      addSign('ave17', 0.84, 0.20, swE0, swY + 3.50, swT - 0.52, Math.PI / 2, true);
      k.box(0.14, 0.22, 0.06, { p: [swE0, swY + 5.20, swT + 0.075], ...GALV });
      addSign('ne45', 1.22, 0.31, swE0, swY + 5.20, swT + 0.108, 0, false);
    }

    // =======================================================================
    // 6. SOUTH WALKS, PLANTERS, & LANDSCAPING (SOUTH, WEST LAWN & KD HEDGE)
    // =======================================================================
    {
      // 6a. South walks (Part 1 owns D2 stoop t = 26.60..28.62, e = 6.60..8.88, landing y = Y_SD = 71.26)
      // Straight walk: t = 28.62..sw45T(e) - 1.25, e = 6.60..8.88
      {
        const e0 = 6.60, e1 = 8.88, n = 4;
        const tS0 = sw45T(e0) - 1.25, tS1 = sw45T(e1) - 1.25;
        const wy = (f: number, t: number, e: number) =>
          f <= 0 ? Math.max(71.025, tSurf(t, e) + 0.035) : tSurf(t, e) + lerp(0.04, 0.03, f);
        for (let i = 0; i < n; i++) {
          const f0 = i / n, f1 = (i + 1) / n;
          const ta0 = lerp(28.62, tS0, f0), tb0 = lerp(28.62, tS0, f1);
          const ta1 = lerp(28.62, tS1, f0), tb1 = lerp(28.62, tS1, f1);
          const ya0 = wy(f0, ta0, e0), yb0 = wy(f1, tb0, e0);
          const ya1 = wy(f0, ta1, e1), yb1 = wy(f1, tb1, e1);
          const A = toV(ta0, e0, ya0), B = toV(tb0, e0, yb0), C = toV(tb1, e1, yb1), D = toV(ta1, e1, ya1);
          g.set(P('concrete'), CONC);
          g.quad(A, B, C, D, [0, 1, 0], [e0, ta0, e0, tb0, e1, tb1, e1, ta1]);
          cquadUp(A, B, C, D);
          g.set(P('concrete'), CONC_D);
          qFace(toV(ta0, e0, ya0 - 0.30), toV(tb0, e0, yb0 - 0.30), B, A, toN(0, -1, 0), tb0 - ta0, 0.30);
          qFace(toV(ta1, e1, ya1 - 0.30), toV(tb1, e1, yb1 - 0.30), C, D, toN(0, 1, 0), tb1 - ta1, 0.30);
          if (i === n - 1) {
            qFace(toV(tb0, e0, yb0 - 0.25), toV(tb1, e1, yb1 - 0.25), C, B, toN(e1 - e0, -(tb1 - tb0), 0), e1 - e0, 0.25);
          }
        }
      }

      // Curved west ADA walk (w = 1.15 m, cubic Bezier Q0..Q3, behind boxy hedge, east of rockery, clear of SW buttress)
      {
        const q0t = 27.55, q0e = 6.60, q1t = 27.55, q1e = 4.20;
        const q2t = 27.70, q2e = 3.70, q3t = sw45T(3.70) - 1.25, q3e = 3.70;
        const qBez = (u: number): [number, number, number, number] => {
          const m = 1 - u, m2 = m * m, u2 = u * u;
          const t = m2 * m * q0t + 3 * m2 * u * q1t + 3 * m * u2 * q2t + u2 * u * q3t;
          const e = m2 * m * q0e + 3 * m2 * u * q1e + 3 * m * u2 * q2e + u2 * u * q3e;
          const dt = 3 * m2 * (q1t - q0t) + 6 * m * u * (q2t - q1t) + 3 * u2 * (q3t - q2t);
          const de = 3 * m2 * (q1e - q0e) + 6 * m * u * (q2e - q1e) + 3 * u2 * (q3e - q2e);
          const L = Math.hypot(dt, de) || 1;
          return [t, e, dt / L, de / L];
        };
        const hw = 0.575, n = 14;
        const yEndOf = (sg: -1 | 1) => {
          const ee = q3e - sg * hw;
          return tSurf(sw45T(ee) - 1.25, ee) + 0.035;
        };
        const yEndL = yEndOf(-1), yEndR = yEndOf(1);
        const qEdge = (u: number, sg: -1 | 1): [number, number, number] => {
          const [t, e, dt, de] = qBez(u);
          const et = t + sg * de * hw, ee = e - sg * dt * hw;
          const ft = u >= 1 ? sw45T(ee) - 1.25 : et;
          const yEnd = sg < 0 ? yEndL : yEndR;
          const fy = u <= 0 ? Y_SD : Math.max(lerp(Y_SD, yEnd, u), tSurf(ft, ee) + (u >= 1 ? 0.035 : 0.055));
          return [ft, ee, fy];
        };
        for (let i = 0; i < n; i++) {
          const u0 = i / n, u1 = (i + 1) / n;
          const [l0t, l0e, yl0] = qEdge(u0, -1), [r0t, r0e, yr0] = qEdge(u0, 1);
          const [l1t, l1e, yl1] = qEdge(u1, -1), [r1t, r1e, yr1] = qEdge(u1, 1);
          const L0 = toV(l0t, l0e, yl0), R0 = toV(r0t, r0e, yr0);
          const R1 = toV(r1t, r1e, yr1), L1 = toV(l1t, l1e, yl1);
          const lLen = Math.hypot(l1t - l0t, l1e - l0e), rLen = Math.hypot(r1t - r0t, r1e - r0e);
          g.set(P('concrete'), CONC);
          g.quad(L0, R0, R1, L1, [0, 1, 0], [l0e, l0t, r0e, r0t, r1e, r1t, l1e, l1t]);
          cquadUp(L0, R0, R1, L1);
          g.set(P('concrete'), CONC_D);
          qFace(toV(l0t, l0e, yl0 - 0.30), toV(l1t, l1e, yl1 - 0.30), L1, L0, toN(-(l1e - l0e), l1t - l0t, 0), lLen, 0.30);
          qFace(toV(r0t, r0e, yr0 - 0.30), toV(r1t, r1e, yr1 - 0.30), R1, R0, toN(r1e - r0e, -(r1t - r0t), 0), rLen, 0.30);
          if (i === n - 1) {
            qFace(toV(r1t, r1e, yr1 - 0.25), toV(l1t, l1e, yl1 - 0.25), L1, R1, toN(1, 0, 0), hw * 2, 0.25);
          }
        }
      }

      // Narrow east south walk: t = 27.25..28.05, e = 8.88..14.62 (behind main ledgestone planter, gentle ramp from Y_SD)
      {
        const t0 = 27.25, t1 = 28.05, e0 = 8.88, e1 = E_SE, n = 6;
        const yEnd = tat(27.65, e1) + 0.04;
        const wy = (f: number, t: number, e: number) =>
          f <= 0 ? Y_SD : Math.max(lerp(Y_SD, yEnd, f), tSurf(t, e) + 0.042);
        for (let i = 0; i < n; i++) {
          const f0 = i / n, f1 = (i + 1) / n;
          const ea = lerp(e0, e1, f0), eb = lerp(e0, e1, f1), de = eb - ea;
          const ya0 = wy(f0, t0, ea), ya1 = wy(f0, t1, ea);
          const yb0 = wy(f1, t0, eb), yb1 = wy(f1, t1, eb);
          const A = toV(t0, ea, ya0), B = toV(t1, ea, ya1), C = toV(t1, eb, yb1), D = toV(t0, eb, yb0);
          g.set(P('concrete'), CONC);
          qFace(A, B, C, D, [0, 1, 0], t1 - t0, de);
          cquadUp(A, B, C, D);
          g.set(P('concrete'), CONC_D);
          qFace(toV(t0, ea, ya0 - 0.32), toV(t0, eb, yb0 - 0.32), D, A, toN(-1, 0, 0), de, 0.32);
          qFace(toV(t1, ea, ya1 - 0.32), toV(t1, eb, yb1 - 0.32), C, B, toN(1, 0, 0), de, 0.32);
          if (i === n - 1) {
            qFace(toV(t0, eb, yb0 - 0.28), toV(t1, eb, yb1 - 0.28), C, D, toN(0, 1, 0), t1 - t0, 0.28);
          }
        }
      }

      // 6b. Rough fieldstone rockery (t = 29.10..30.15, e = 1.20..3.00, west of curved ADA walk)
      {
        const Rr = new Rng(4519);
        for (let i = 0; i < 18; i++) {
          const sx = Rr.r(0.18, 0.32), sy = Rr.r(0.14, 0.25), sz = Rr.r(0.17, 0.28);
          const pad = Math.max(sx, sz) * 0.65;
          const re = Rr.r(1.20 + pad, 3.00 - pad);
          const rt = Rr.r(29.10 + pad, Math.min(30.15, sw45T(re) - 1.28) - pad);
          const ry = tat(rt, re);
          k.add(rockGeo.clone(), {
            p: [re, ry + sy * 0.32, rt],
            r: [Rr.r(-0.28, 0.28), Rr.r(0, Math.PI * 2), Rr.r(-0.28, 0.28)],
            s: [sx, sy, sz], c: Rr.pick(rockCols), g: 0.93,
          });
        }
      }

      // Shared foliage leaf-card helper
      type Cluster = [number, number, number, number, number, number, number]; // [e, y, t, rx, ry, rz, count]
      const mkBush = (
        tex: THREE.CanvasTexture | null,
        clusters: Cluster[],
        seed: number,
        opts: {
          tint?: THREE.ColorRepresentation; szMin?: number; szMax?: number; alpha?: number;
          zBounds?: (x: number, y: number) => [number, number];
        } = {},
      ) => {
        if (!tex || !clusters.length) return;
        const R = new Rng(seed), lp: number[] = [], ln: number[] = [], lu: number[] = [], li: number[] = [];
        const V = THREE.Vector3, up = new V(0, 1, 0);
        const s0 = opts.szMin ?? 0.56, s1 = opts.szMax ?? 0.92;
        for (const [e, y, t, rx, ry, rz, count] of clusters) {
          const ctr = new V(e, y, t);
          for (let i = 0; i < count; i++) {
            const th = R.r(0, Math.PI * 2), ph = Math.acos(R.r(-0.72, 1)), rad = 0.35 + 0.65 * Math.cbrt(R.n());
            const p = new V(
              e + Math.sin(ph) * Math.cos(th) * rx * rad,
              y + Math.cos(ph) * ry * rad,
              t + Math.sin(ph) * Math.sin(th) * rz * rad,
            );
            const out = p.clone().sub(ctr).normalize();
            const nrm = out.clone().lerp(new V(R.r(-1, 1), R.r(-0.2, 1), R.r(-1, 1)), 0.52).normalize();
            const ref = new V(R.r(-1, 1), R.r(-1, 1), R.r(-1, 1)).normalize();
            const u = new V().crossVectors(nrm, ref).normalize();
            const v = new V().crossVectors(nrm, u);
            let sz = R.r(s0, s1) * Math.min(1.22, Math.max(0.55, (rx + rz) * 0.46));
            if (opts.zBounds) {
              const [zMin, zMax] = opts.zBounds(p.x, p.y);
              const span = Math.max(0.08, zMax - zMin);
              const zFac = 0.5 * (Math.abs(u.z) + Math.abs(v.z));
              if (zFac * sz * 2 > span) sz = span / (zFac * 2 + 1e-4);
              const hz = zFac * sz;
              p.z = Math.max(zMin + hz, Math.min(zMax - hz, p.z));
            }
            const q = out.clone().lerp(up, 0.42).normalize();
            const base = lp.length / 3;
            for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const) {
              lp.push(p.x + (u.x * a + v.x * b) * sz, p.y + (u.y * a + v.y * b) * sz, p.z + (u.z * a + v.z * b) * sz);
              ln.push(q.x, q.y, q.z);
              lu.push(a + 0.5, b + 0.5);
            }
            li.push(base, base + 1, base + 2, base, base + 2, base + 3);
          }
        }
        const bg = new THREE.BufferGeometry();
        bg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
        bg.setAttribute('normal', new THREE.Float32BufferAttribute(ln, 3));
        bg.setAttribute('uv', new THREE.Float32BufferAttribute(lu, 2));
        bg.setIndex(li);
        bg.computeBoundingSphere();
        const m = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({
          map: tex, color: opts.tint ?? 0xffffff, alphaTest: opts.alpha ?? 0.36, side: THREE.DoubleSide, roughness: 0.88,
        }));
        m.castShadow = m.receiveShadow = true;
        m.matrixAutoUpdate = false;
        m.updateMatrix();
        localGroup.add(m);
      };

      const greenTex = foliageTex(false);
      const conTex = coniferFoliageTex(false);
      const bark = { c: '#4a3a2b', g: 0.92 };

      // 6c. Sheared boxy bright-green evergreen hedge (t = 28.45..29.95, e = 4.70..6.45, ~1.42 m tall)
      {
        const ea = 4.70, eb = 6.45, ta = 28.45, tb = 29.95;
        const y0 = Math.min(tat(tb, ea), tat(tb, eb)) - 0.05;
        const y1 = tat(29.40, (ea + eb) * 0.5) + 1.42;
        const hw = eb - ea, hd = tb - ta, hh = y1 - y0;
        k.rbox(hw - 0.44, hh - 0.04, hd - 0.44, 0.10, {
          p: [(ea + eb) * 0.5, (y0 - 0.22 + y1 - 0.26) * 0.5, (ta + tb) * 0.5], c: '#213615', g: 0.96,
        });
        if (greenTex) {
          const Rh = new Rng(4523), lp: number[] = [], ln: number[] = [], lu: number[] = [], li: number[] = [];
          const V = THREE.Vector3, up = new V(0, 1, 0);
          const addCard = (px: number, py: number, pz: number, nx: number, ny: number, nz: number, sz: number) => {
            const fn = new V(nx, ny, nz);
            const nrm = fn.clone().lerp(new V(Rh.r(-1, 1), Rh.r(-0.5, 1), Rh.r(-1, 1)), 0.34).normalize();
            const ref = Math.abs(nrm.y) > 0.9 ? new V(1, 0, 0) : up;
            const u = new V().crossVectors(nrm, ref).normalize();
            const v = new V().crossVectors(nrm, u);
            const ang = Rh.r(0, Math.PI * 2), ca = Math.cos(ang), sa = Math.sin(ang);
            const u2 = u.clone().multiplyScalar(ca).addScaledVector(v, sa);
            const v2 = v.clone().multiplyScalar(ca).addScaledVector(u, -sa);
            const q = fn.clone().lerp(up, 0.35).normalize();
            const base = lp.length / 3;
            for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const) {
              lp.push(px + (u2.x * a + v2.x * b) * sz, py + (u2.y * a + v2.y * b) * sz, pz + (u2.z * a + v2.z * b) * sz);
              ln.push(q.x, q.y, q.z);
              lu.push(a + 0.5, b + 0.5);
            }
            li.push(base, base + 1, base + 2, base, base + 2, base + 3);
          };
          const pad = 0.11;
          for (let i = 0; i < 85; i++) {
            addCard(Rh.r(ea + pad, eb - pad), Rh.r(y0 + 0.12, y1 - pad), tb - pad + Rh.r(-0.05, 0.05), 0, 0, 1, Rh.r(0.40, 0.56));
            addCard(Rh.r(ea + pad, eb - pad), Rh.r(y0 + 0.12, y1 - pad), ta + pad + Rh.r(-0.05, 0.05), 0, 0, -1, Rh.r(0.40, 0.56));
          }
          for (let i = 0; i < 72; i++) {
            addCard(ea + pad + Rh.r(-0.05, 0.05), Rh.r(y0 + 0.12, y1 - pad), Rh.r(ta + pad, tb - pad), -1, 0, 0, Rh.r(0.40, 0.56));
            addCard(eb - pad + Rh.r(-0.05, 0.05), Rh.r(y0 + 0.12, y1 - pad), Rh.r(ta + pad, tb - pad), 1, 0, 0, Rh.r(0.40, 0.56));
          }
          for (let i = 0; i < 80; i++) {
            addCard(Rh.r(ea + pad, eb - pad), y1 - 0.09 + Rh.r(-0.04, 0.04), Rh.r(ta + pad, tb - pad), 0, 1, 0, Rh.r(0.40, 0.56));
          }
          for (let i = 0; i < 16; i++) {
            const ex = lerp(ea + pad, eb - pad, (i + 0.5) / 16) + Rh.r(-0.04, 0.04);
            addCard(ex, y1 - 0.10 + Rh.r(-0.03, 0.03), tb - pad + Rh.r(-0.03, 0.04), 0, 0.7, 0.7, Rh.r(0.40, 0.54));
            addCard(ex, y1 - 0.10 + Rh.r(-0.03, 0.03), ta + pad + Rh.r(-0.04, 0.03), 0, 0.7, -0.7, Rh.r(0.40, 0.54));
          }
          for (let i = 0; i < 14; i++) {
            const tz = lerp(ta + pad, tb - pad, (i + 0.5) / 14) + Rh.r(-0.04, 0.04);
            addCard(ea + pad + Rh.r(-0.04, 0.03), y1 - 0.10 + Rh.r(-0.03, 0.03), tz, -0.7, 0.7, 0, Rh.r(0.40, 0.54));
            addCard(eb - pad + Rh.r(-0.03, 0.04), y1 - 0.10 + Rh.r(-0.03, 0.03), tz, 0.7, 0.7, 0, Rh.r(0.40, 0.54));
          }
          for (const sx of [-1, 1] as const) for (const sz of [-1, 1] as const) {
            const cx = sx < 0 ? ea + pad : eb - pad, cz = sz < 0 ? ta + pad : tb - pad;
            for (let j = 0; j < 3; j++) {
              addCard(cx + sx * Rh.r(0, 0.03), y1 - 0.10 + Rh.r(-0.03, 0.02), cz + sz * Rh.r(0, 0.03), sx * 0.58, 0.58, sz * 0.58, Rh.r(0.42, 0.54));
            }
          }
          const bg = new THREE.BufferGeometry();
          bg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
          bg.setAttribute('normal', new THREE.Float32BufferAttribute(ln, 3));
          bg.setAttribute('uv', new THREE.Float32BufferAttribute(lu, 2));
          bg.setIndex(li);
          bg.computeBoundingSphere();
          const hm = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({
            map: greenTex, color: new THREE.Color(1.26, 1.46, 0.90), alphaTest: 0.30, side: THREE.DoubleSide, roughness: 0.86,
          }));
          hm.castShadow = hm.receiveShadow = true;
          hm.matrixAutoUpdate = false;
          hm.updateMatrix();
          localGroup.add(hm);
        }
        cbox(ta, tb, ea, eb, y0 - 0.20, y1);
      }

      // 6d. Horizontal-coursed ledgestone planters (main e = 8.88..15.20, SE continuous e = 15.20..23.50)
      const lTex = ledgestoneTex();
      const lPos: number[] = [], lNrm: number[] = [], lUv: number[] = [], lIdx: number[] = [];
      const lQuad = (p0: V3, p1: V3, p2: V3, p3: V3, n: V3, u: number, v0: number, v1a: number, v1b: number) => {
        const b = lPos.length / 3;
        lPos.push(...p0, ...p1, ...p2, ...p3);
        lNrm.push(...n, ...n, ...n, ...n);
        lUv.push(0, v0, u, v0, u, v1b, 0, v1a);
        lIdx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      };
      const ledgeWall = (
        t0: number, e0: number, t1: number, e1: number,
        y0: number, y1a: number, y1b: number, th: number,
        capPad0 = 0.03, capPad1 = 0.03,
      ) => {
        const dt = t1 - t0, de = e1 - e0, L = Math.hypot(dt, de);
        if (L < 0.02) return;
        const ut = dt / L, ue = de / L;
        const hth = th * 0.5, nt = ue * hth, ne = -ut * hth;
        // Flat/sloped STONE_D coping cap (0.07 m tall, 0.03 m side overhang)
        const capH = 0.07, cth = hth + 0.03, cnt = ue * cth, cne = -ut * cth;
        const ct0 = t0 - ut * capPad0, ce0 = e0 - ue * capPad0;
        const ct1 = t1 + ut * capPad1, ce1 = e1 + ue * capPad1;
        const Lc = L + capPad0 + capPad1;
        const slope = (y1b - y1a) / L;
        const cy0 = y1a - slope * capPad0, cy1 = y1b + slope * capPad1;
        const cdy = cy1 - cy0;
        if (Lc > 0.02) {
          const cA = toV(ct0 + cnt, ce0 + cne, cy0), cB = toV(ct1 + cnt, ce1 + cne, cy1);
          const cC = toV(ct1 - cnt, ce1 - cne, cy1), cD = toV(ct0 - cnt, ce0 - cne, cy0);
          const cAt = toV(ct0 + cnt, ce0 + cne, cy0 + capH), cBt = toV(ct1 + cnt, ce1 + cne, cy1 + capH);
          const cCt = toV(ct1 - cnt, ce1 - cne, cy1 + capH), cDt = toV(ct0 - cnt, ce0 - cne, cy0 + capH);
          const nSide = toN(ue, -ut, 0), nSideN: V3 = [-nSide[0], 0, -nSide[2]];
          const nEnd = toN(ut, ue, 0), nEndN: V3 = [-nEnd[0], 0, -nEnd[2]];
          const nTop = toN(-ut * cdy, -ue * cdy, Lc), nBot: V3 = [-nTop[0], -nTop[1], -nTop[2]];
          const cw = cth * 2;
          g.set(P('concrete'), STONE_D);
          qFace(cAt, cBt, cCt, cDt, nTop, Lc, cw);
          qFace(cA, cD, cC, cB, nBot, Lc, cw);
          qFace(cA, cB, cBt, cAt, nSide, Lc, capH);
          qFace(cC, cD, cDt, cCt, nSideN, Lc, capH);
          qFace(cB, cC, cCt, cBt, nEnd, cw, capH);
          qFace(cD, cA, cAt, cDt, nEndN, cw, capH);
        }
        if (!lTex) {
          const wA = toV(t0 + nt, e0 + ne, y0), wB = toV(t1 + nt, e1 + ne, y0);
          const wC = toV(t1 - nt, e1 - ne, y0), wD = toV(t0 - nt, e0 - ne, y0);
          const wAt = toV(t0 + nt, e0 + ne, y1a), wBt = toV(t1 + nt, e1 + ne, y1b);
          const wCt = toV(t1 - nt, e1 - ne, y1b), wDt = toV(t0 - nt, e0 - ne, y1a);
          const nS = toN(ue, -ut, 0), nE = toN(ut, ue, 0), h = Math.max(y1a, y1b) - y0;
          g.set(P('stone'), ROCK);
          qFace(wA, wB, wBt, wAt, nS, L, h);
          qFace(wC, wD, wDt, wCt, [-nS[0], 0, -nS[2]], L, h);
          qFace(wB, wC, wCt, wBt, nE, th, h);
          qFace(wD, wA, wAt, wDt, [-nE[0], 0, -nE[2]], th, h);
          return;
        }
        // 4 vertical faces in localGroup (x = e, y, z = t), CCW outward, level world-Y course UVs
        const A: V3 = [e0 + ne, y0, t0 + nt], B: V3 = [e1 + ne, y0, t1 + nt];
        const C: V3 = [e1 - ne, y0, t1 - nt], D: V3 = [e0 - ne, y0, t0 - nt];
        const At: V3 = [A[0], y1a, A[2]], Bt: V3 = [B[0], y1b, B[2]];
        const Ct: V3 = [C[0], y1b, C[2]], Dt: V3 = [D[0], y1a, D[2]];
        const nx = -ut, nz = ue, uL = L / 1.75, uT = th / 1.75;
        const v0 = (y0 - 69.0) / 0.85, va = (y1a - 69.0) / 0.85, vb = (y1b - 69.0) / 0.85;
        lQuad(A, B, Bt, At, [nx, 0, nz], uL, v0, va, vb);
        lQuad(C, D, Dt, Ct, [-nx, 0, -nz], uL, v0, vb, va);
        lQuad(B, C, Ct, Bt, [ue, 0, ut], uT, v0, vb, vb);
        lQuad(D, A, At, Dt, [-ue, 0, -ut], uT, v0, va, va);
      };

      // Main ledgestone planter: t = 28.05..sw45T(e) - 1.85, e = 8.88..15.20 (curbed on all 4 sides!)
      const mE0 = 8.88, mE1 = 15.20, mTN = 28.05;
      const yCap1 = Math.max(tat(sw45T(mE0) - 1.25, mE0) + 0.70, Y_SD + 0.22); // ~71.49
      const yW1 = yCap1 - 0.07;
      ledgeWall(sw45T(mE0) - 1.99, mE0, sw45T(mE1) - 1.99, mE1, 69.80, yW1, yW1, 0.28, 0.03, 0.03); // S (outer -1.85)
      ledgeWall(mTN + 0.11, mE0, mTN + 0.11, mE1, 69.85, yW1, yW1, 0.22, 0.03, 0.03);               // N (outer 28.05)
      ledgeWall(mTN + 0.22, mE0 + 0.13, sw45T(mE0 + 0.13) - 2.13, mE0 + 0.13, 69.85, yW1 - 0.002, yW1 - 0.002, 0.26, -0.03, -0.032); // W (outer 8.88)
      ledgeWall(mTN + 0.22, mE1 - 0.13, sw45T(mE1 - 0.13) - 2.13, mE1 - 0.13, 69.75, yW1 - 0.002, yW1 - 0.002, 0.26, -0.03, -0.032); // E (outer 15.20)
      // Mulch bed tucked strictly inside all 4 walls (zero protruding un-curbed mulch edge)
      const yMulch1 = yCap1 - 0.13;
      k.box(mE1 - mE0 - 0.36, 0.80, 1.18, { p: [(mE0 + mE1) * 0.5, yMulch1 - 0.40, 28.79], c: '#3b2c20', g: 0.96 });
      cbox(mTN, sw45T(mE0) - 1.85, mE0, mE1, 69.80, yCap1);

      // 0.60 m terrain-hugging mulch strip (sw45T(e) - 1.85 .. sw45T(e) - 1.25, e = 8.88..15.20)
      {
        const mp: number[] = [], mn: number[] = [], mi: number[] = [], segs = 10;
        const pushQ = (a: V3, b: V3, c: V3, d: V3, n: V3) => {
          const base = mp.length / 3;
          mp.push(...a, ...b, ...c, ...d);
          for (let q = 0; q < 4; q++) mn.push(...n);
          mi.push(base, base + 1, base + 2, base, base + 2, base + 3);
        };
        for (let i = 0; i < segs; i++) {
          const ea = lerp(mE0, mE1, i / segs), eb = lerp(mE0, mE1, (i + 1) / segs);
          const tna = sw45T(ea) - 1.85, tsa = sw45T(ea) - 1.25;
          const tnb = sw45T(eb) - 1.85, tsb = sw45T(eb) - 1.25;
          const A: V3 = [ea, tSurf(tna, ea) + 0.036, tna], B: V3 = [ea, tSurf(tsa, ea) + 0.022, tsa];
          const C: V3 = [eb, tSurf(tsb, eb) + 0.022, tsb], D: V3 = [eb, tSurf(tnb, eb) + 0.036, tnb];
          pushQ(A, B, C, D, [0, 1, 0]);
          pushQ([B[0], B[1] - 0.14, B[2]], [C[0], C[1] - 0.14, C[2]], C, B, [0, 0, 1]);
          if (i === 0) pushQ([A[0], A[1] - 0.14, A[2]], [B[0], B[1] - 0.14, B[2]], B, A, [-1, 0, 0]);
          if (i === segs - 1) pushQ([C[0], C[1] - 0.14, C[2]], [D[0], D[1] - 0.14, D[2]], D, C, [1, 0, 0]);
        }
        const mg = new THREE.BufferGeometry();
        mg.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3));
        mg.setAttribute('normal', new THREE.Float32BufferAttribute(mn, 3));
        mg.setIndex(mi);
        k.add(mg, { c: '#4a3726', g: 0.96 });
      }

      // Chunkier accent boulder at (t = 29.88, e = 10.60), r = 0.24 m (strictly between wall 29.585 and sw45_N 30.185)
      {
        const bt = 29.88, be = 10.60, by = tat(bt, be);
        k.add(rockGeo.clone(), {
          p: [be, by + 0.13, bt],
          r: [0.04, 0.06, -0.06],
          s: [0.28, 0.21, 0.22],
          c: '#6e685c', g: 0.93,
        });
      }

      // SE planter: t = 28.10..sw45T(e) - 1.40, e = 15.20..23.50, one continuous ~0.55-0.65 m ledgestone run
      const sE0 = 15.20, sE1 = 23.50, sTN = 28.10;
      const seCapW = tat(sw45T(sE0) - 1.40, sE0) + 0.55; // ~71.09
      const seCapE = tat(sw45T(sE1) - 1.40, sE1) + 0.62; // ~70.58
      const seCapY = (e: number) => lerp(seCapW, seCapE, (e - sE0) / (sE1 - sE0));
      ledgeWall(sw45T(sE0) - 1.53, sE0, sw45T(sE1) - 1.53, sE1, 69.25, seCapW - 0.07, seCapE - 0.07, 0.26, 0.03, 0.03); // S (outer -1.40)
      ledgeWall(sTN + 0.11, sE0, sTN + 0.11, sE1, 69.30, seCapW - 0.07, seCapE - 0.07, 0.22, 0.00, 0.03);               // N (outer 28.10)
      // E return: outer face 23.50, 0.03 m coping overhang -> 23.53 (+0.085 m clear of SE bollard at 23.68, r=0.065)
      const seEW = seCapY(sE1 - 0.13) - 0.072;
      ledgeWall(sTN + 0.22, sE1 - 0.13, sw45T(sE1 - 0.13) - 1.66, sE1 - 0.13, 69.25, seEW, seEW, 0.26, -0.03, -0.032);
      // W jog closing the 0.45 m step between main planter S face (-1.85) and SE planter S wall inner face (-1.66)
      const seWW = seCapY(sE0 + 0.13) - 0.072;
      ledgeWall(sw45T(sE0) - 1.85, sE0 + 0.13, sw45T(sE0 + 0.13) - 1.66, sE0 + 0.13, 69.50, seWW, seWW, 0.26, 0.00, -0.032);
      // Sloped mulch bed strictly inside the SE planter walls (tucked against main planter E wall & W jog)
      {
        const ea = sE0, eaJog = sE0 + 0.12, eb = sE1 - 0.18;
        const tna = sTN + 0.14, tnb = sTN + 0.14;
        const tsa = sw45T(eaJog) - 1.58, tsb = sw45T(eb) - 1.58;
        const tMid = sw45T(ea) - 1.85;
        const ya = seCapY(ea) - 0.12, yaJ = seCapY(eaJog) - 0.12, yb = seCapY(eb) - 0.12;
        const mg = new THREE.BufferGeometry();
        mg.setAttribute('position', new THREE.Float32BufferAttribute([
          ea, ya, tna, ea, ya, tMid, eb, yb, tMid, eb, yb, tnb,
          eaJog, yaJ, tMid, eaJog, yaJ, tsa, eb, yb, tsb, eb, yb, tMid,
        ], 3));
        const ny = eb - ea, nx = -(yb - ya), nl = Math.hypot(nx, ny);
        const nn: number[] = [];
        for (let q = 0; q < 8; q++) nn.push(nx / nl, ny / nl, 0);
        mg.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3));
        mg.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
        k.add(mg, { c: '#3b2c20', g: 0.96 });
      }
      // SE planter sloped-top collider (strictly e <= 23.50)
      {
        const tS0 = sw45T(sE0) - 1.40, tS1 = sw45T(sE1) - 1.40;
        cquadUp(toV(sTN, sE0, seCapW), toV(tS0, sE0, seCapW), toV(tS1, sE1, seCapE), toV(sTN, sE1, seCapE));
        cquadOut(toV(tS0, sE0, 69.25), toV(tS1, sE1, 69.25), toV(tS1, sE1, seCapE), toV(tS0, sE0, seCapW), toN(sE1 - sE0, -(tS1 - tS0), 0));
        cquadOut(toV(sTN, sE1, 69.25), toV(sTN, sE0, 69.25), toV(sTN, sE0, seCapW), toV(sTN, sE1, seCapE), toN(-1, 0, 0));
        cquadOut(toV(tS1, sE1, 69.25), toV(sTN, sE1, 69.25), toV(sTN, sE1, seCapE), toV(tS1, sE1, seCapE), toN(0, 1, 0));
        cquadOut(toV(sw45T(sE0) - 1.85, sE0, 69.25), toV(tS0, sE0, 69.25), toV(tS0, sE0, seCapW), toV(sw45T(sE0) - 1.85, sE0, seCapW), toN(0, -1, 0));
      }

      // Faded-red / rust-brown round steel pipe bollard at SE planter corner (Part 5 verified: (29.50, 23.68), in Kit)
      {
        const bt = 29.50, be = 23.68, by = tat(bt, be), br = 0.065, bh = 1.45;
        k.cyl(br, br, bh + 0.20, { p: [be, by + (bh - 0.20) * 0.5, bt], c: '#7a3b32', m: 0.42, g: 0.62 }, 10);
        k.cyl(br + 0.002, br + 0.002, 0.22, { p: [be, by + 0.09, bt], c: '#4d2b26', m: 0.45, g: 0.68 }, 10);
        k.sph(br - 0.001, { p: [be, by + bh - 0.005, bt], s: [1, 0.35, 1], c: '#66312a', m: 0.45, g: 0.65 }, 8);
        cbox(bt - 0.07, bt + 0.07, be - 0.07, be + 0.07, by - 0.15, by + bh); // e = 23.61..23.75 <= 23.80
      }

      if (lTex && lPos.length > 0) {
        const lg = new THREE.BufferGeometry();
        lg.setAttribute('position', new THREE.Float32BufferAttribute(lPos, 3));
        lg.setAttribute('normal', new THREE.Float32BufferAttribute(lNrm, 3));
        lg.setAttribute('uv', new THREE.Float32BufferAttribute(lUv, 2));
        lg.setIndex(lIdx);
        lg.computeBoundingSphere();
        const lm = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({
          map: lTex, bumpMap: lTex, bumpScale: 0.032, roughness: 0.92,
        }));
        lm.castShadow = lm.receiveShadow = true;
        lm.matrixAutoUpdate = false;
        lm.updateMatrix();
        localGroup.add(lm);
      }

      // 6e. Two multi-stem Japanese maples inside main ledgestone planter (left clear of D2 Σ Α Ε; east taller & more olive-green)
      const mapleTex = mapleFoliageTex();
      for (const [de, dt, rx, rz, h] of [
        [-0.06, 0.02, 0.06, 0.18, 1.50], [0.06, -0.05, -0.10, -0.18, 1.72],
        [0.11, 0.06, 0.12, -0.26, 1.44], [-0.01, 0.04, 0.14, 0.06, 1.62],
      ]) k.cyl(0.020, 0.042, h, { p: [10.30 + de, yMulch1 + h * 0.45, 28.80 + dt], r: [rx, 0, rz], ...bark }, 6);
      for (const [de, dt, rx, rz, h] of [
        [-0.14, 0.03, 0.08, 0.26, 2.45], [0.0, -0.05, -0.10, 0.04, 2.80],
        [0.16, 0.02, 0.06, -0.28, 2.55], [0.08, 0.08, 0.18, -0.14, 2.25], [-0.08, -0.08, -0.14, 0.18, 2.35],
      ]) k.cyl(0.026, 0.064, h, { p: [12.95 + de, yMulch1 + h * 0.45, 28.76 + dt], r: [rx, 0, rz], ...bark }, 6);
      // Left smaller airy ~2.4 m maple (kept at e >= 9.3 so D2 Σ Α Ε at e = 7.74 stays completely clear)
      mkBush(mapleTex, [
        [10.30, yMulch1 + 1.68, 28.78, 0.84, 0.70, 0.78, 64],
        [9.86, yMulch1 + 1.42, 28.82, 0.48, 0.46, 0.52, 28],
        [10.82, yMulch1 + 1.84, 28.70, 0.64, 0.54, 0.60, 34],
        [10.35, yMulch1 + 1.22, 28.92, 0.56, 0.40, 0.48, 20],
      ], 19253, { szMin: 0.48, szMax: 0.80, alpha: 0.28 });
      // East slightly taller (~3.9 m), fuller, more olive-green maple
      mkBush(mapleTex, [
        [12.95, yMulch1 + 2.72, 28.70, 1.68, 1.18, 1.28, 185],
        [11.80, yMulch1 + 2.08, 28.78, 1.00, 0.88, 0.94, 82],
        [14.08, yMulch1 + 2.18, 28.72, 1.10, 0.94, 0.98, 90],
        [12.80, yMulch1 + 1.56, 29.10, 1.18, 0.72, 0.78, 72],
        [11.95, yMulch1 + 1.24, 28.96, 0.84, 0.56, 0.70, 48],
        [13.92, yMulch1 + 1.28, 28.94, 0.92, 0.60, 0.74, 52],
        [13.05, yMulch1 + 1.92, 27.95, 1.22, 0.84, 0.78, 54],
      ], 19257, { tint: new THREE.Color(0.84, 1.10, 0.76), szMin: 0.52, szMax: 0.86, alpha: 0.28 });

      // 6f. Conifers & clipped ivy: taller SW ivy mound, 7 tighter SE arborvitae, KD arborvitae hedge
      const conClusters: Cluster[] = [];
      const CORE_G = { c: '#172511', g: 0.96 };

      // Taller clipped SW ivy mound (~76.0-76.2 m peak), hugging pavilion W return (e = 4.08) south half
      // so the SW-bay basement window (t = 23.55, e = 2.30..3.62) remains visible from the SW corner (crop_sv07_corner.png)
      {
        const yIvy = tat(26.02, 3.30); // ~71.82
        const coreTop = 75.35, coreBot = yIvy - 0.15, coreH = coreTop - coreBot;
        k.rbox(0.72, coreH, 1.00, 0.34, { p: [3.38, coreBot + coreH * 0.5, 26.02], ...CORE_G });
        conClusters.push(
          [3.30, yIvy + 0.58, 26.02, 0.86, 0.62, 0.94, 96],
          [3.30, yIvy + 1.40, 26.02, 0.86, 0.74, 0.94, 96],
          [3.30, yIvy + 2.24, 26.02, 0.84, 0.74, 0.92, 92],
          [3.32, yIvy + 3.04, 26.02, 0.80, 0.68, 0.88, 84],
          [3.34, 75.38, 26.02, 0.70, 0.50, 0.78, 70], // + ~0.26 m card half-size -> ~76.1 m peak
          [3.60, 74.40, 26.42, 0.50, 0.82, 0.56, 44],
        );
        cbox(25.10, 26.95, 2.48, E_PAV0, yIvy - 0.25, 75.95);
      }

      // 7 tighter conical arborvitae in SE planter, leaving ~1.2 m gap east of e = 15.20 (crop_gb_se_arb.png)
      const arbH = [2.75, 2.95, 2.82, 3.00, 2.88, 2.92, 2.68];
      for (let i = 0; i < 7; i++) {
        const ae = 16.85 + i * 0.99; // 16.85..22.79 (westmost foliage ~16.37 -> ~1.17 m gap from 15.20)
        const at = 29.00, h = arbH[i];
        const ay = seCapY(ae) - 0.12;
        k.cyl(0.028, 0.055, 0.42, { p: [ae, ay + 0.18, at], ...bark }, 6);
        k.cyl(0.03, 0.21, h * 0.68, { p: [ae, ay + 0.14 + h * 0.34, at], ...CORE_G }, 6);
        conClusters.push(
          [ae, ay + h * 0.16, at, 0.48, h * 0.16, 0.46, 54],
          [ae, ay + h * 0.38, at, 0.43, h * 0.20, 0.42, 50],
          [ae, ay + h * 0.62, at, 0.33, h * 0.21, 0.32, 42],
          [ae, ay + h * 0.84, at, 0.18, h * 0.18, 0.18, 28],
        );
      }
      mkBush(conTex, conClusters, 7717, { szMin: 0.50, szMax: 0.82, alpha: 0.30 });

      // KD arborvitae hedge (e = -3.20..19.80, centered at t = -29.40, foliage r <= 0.45 m -> [-29.85, -28.95];
      // bare chain-link fence east of 19.80 behind dumpsters, p7_kd_wall_hedge_light.jpg)
      {
        const kdClusters: Cluster[] = [];
        const nH = 22;
        for (let i = 0; i < nH; i++) {
          const he = lerp(-2.35, 18.88, i / (nH - 1));
          const hy = tat(T_KD, he) + 0.92;
          const h = 2.85 + (i / (nH - 1)) * 0.38 + ((i * 7) % 5) * 0.08; // ~2.85..3.55 m, slightly taller E
          k.cyl(0.16, 0.30, h * 0.68, { p: [he, hy + h * 0.34, -29.42], s: [1.5, 1, 0.9], ...CORE_G }, 6);
          kdClusters.push(
            [he, hy + h * 0.16, -29.40, 0.72, h * 0.18, 0.30, 60],
            [he, hy + h * 0.40, -29.40, 0.72, h * 0.22, 0.30, 57],
            [he, hy + h * 0.66, -29.40, 0.64, h * 0.22, 0.28, 49],
            [he, hy + h * 0.87, -29.40, 0.48, h * 0.16, 0.22, 32],
          );
        }
        mkBush(conTex, kdClusters, 7731, {
          szMin: 0.46, szMax: 0.72, alpha: 0.30,
          // Keep every leaf-card vertex strictly within r <= 0.45 m of t = -29.40 (and behind the tow sign at e = 14.80)
          zBounds: (x, y) => {
            const nearSign = Math.abs(x - 14.80) < 0.55 && y < tat(T_KD, 14.80) + 2.15;
            return [-29.85, nearSign ? -29.13 : -28.98];
          },
        });
        cbox(-29.82, -29.00, -3.20, 19.80, tat(T_KD, 19.80) + 0.80, tat(T_KD, -3.20) + 4.30);
      }

      // Bluish-green weeping conifer (~4.5 m tall) near NW courtyard corner, west of screen wall & curb (c_sv13_northwall.png)
      {
        const wt = -14.80, we = -5.15, wy = tat(wt, we);
        k.cyl(0.035, 0.11, 4.10, { p: [we, wy + 1.95, wt], ...bark }, 7);
        mkBush(coniferFoliageTex(true), [
          [we, wy + 1.15, wt, 1.00, 0.72, 1.00, 48],
          [we, wy + 2.00, wt, 0.88, 0.68, 0.88, 44],
          [we, wy + 2.85, wt, 0.70, 0.64, 0.70, 38],
          [we, wy + 3.60, wt, 0.48, 0.56, 0.48, 28],
          [we + 0.08, wy + 4.22, wt, 0.28, 0.38, 0.28, 16],
        ], 7749, { szMin: 0.52, szMax: 0.86 });
      }

      // 6g. West-lawn rhododendrons, fuller south-gable tree, NW-lawn shrub/tree & rockery shrub
      // (all clear of screen wall -3.69, curb -4.25, mailbox 14.30, and chunk trees t34[3] (5.56,-5.19), t34[4] (-7.44,-6.21), t33[5] (27.86,-4.86))
      {
        const yRh = tat(9.40, -4.75);
        for (const [de, dt, rx, rz] of [[-0.08, -0.22, -0.18, 0.14], [0.06, 0.20, 0.20, -0.10], [0, 0, 0.05, 0.08]]) {
          k.cyl(0.036, 0.070, 1.25, { p: [-4.75 + de, yRh + 0.56, 9.40 + dt], r: [rx, 0, rz], ...bark }, 6);
        }
        const yRh2 = tat(11.80, -4.60);
        for (const [de, dt, rx, rz] of [[-0.06, -0.14, -0.14, 0.12], [0.05, 0.14, 0.16, -0.08]]) {
          k.cyl(0.030, 0.058, 1.15, { p: [-4.60 + de, yRh2 + 0.52, 11.80 + dt], r: [rx, 0, rz], ...bark }, 6);
        }
        mkBush(foliageTex(true), [
          [-4.75, yRh + 1.32, 9.40, 0.86, 0.86, 1.32, 92],
          [-4.65, yRh + 0.96, 8.40, 0.66, 0.64, 0.76, 40],
          [-4.65, yRh + 1.04, 10.35, 0.66, 0.66, 0.76, 40],
          [-4.60, yRh2 + 1.22, 11.80, 0.78, 0.78, 1.05, 68], // north of C_s1 & mailbox (crop_sv08_lions.png)
        ], 311);
      }

      // Slightly fuller multi-stem south-gable tree/shrub (bare lower stems keep SW-gable B windows visible, p2_front_steps_lions.jpg)
      const yTr = tat(20.55, -0.35);
      for (const [de, dt, rx, rz, h] of [
        [-0.08, -0.14, -0.22, 0.18, 2.05], [0.06, 0.16, 0.24, -0.14, 2.15],
        [-0.02, 0.02, 0.05, 0.10, 2.25], [0.08, -0.06, -0.12, -0.20, 1.95],
      ]) k.cyl(0.036, 0.078, h, { p: [-0.35 + de, yTr + h * 0.45, 20.55 + dt], r: [rx, 0, rz], ...bark }, 6);

      // Small NW-lawn multi-stem ornamental tree (t = -24.80, e = -5.10, p3_screenwall_north.jpg)
      const yNw = tat(-24.80, -5.10);
      for (const [de, dt, rx, rz, h] of [
        [-0.05, -0.10, -0.16, 0.14, 1.65], [0.06, 0.08, 0.16, -0.14, 1.78], [0.0, 0.02, 0.04, 0.06, 1.85],
      ]) k.cyl(0.026, 0.054, h, { p: [-5.10 + de, yNw + h * 0.45, -24.80 + dt], r: [rx, 0, rz], ...bark }, 6);

      const y = (t: number, e: number) => tat(t, e);
      mkBush(greenTex, [
        [1.95, y(29.55, 1.95) + 0.34, 29.55, 0.62, 0.36, 0.46, 38],     // low spreading shrub by rockery
        [-0.85, y(18.45, -0.85) + 1.32, 18.45, 0.90, 1.12, 0.94, 102],  // lush ~2.4 m rounded shrub behind south lion
        [-0.85, y(18.45, -0.85) + 0.72, 18.45, 0.84, 0.62, 0.86, 40],
        [-0.35, yTr + 2.30, 20.55, 1.24, 0.96, 1.62, 118],              // fuller ~3.2 m south-gable tree crown
        [-0.30, yTr + 1.78, 19.45, 0.86, 0.68, 0.92, 52],
        [-0.30, yTr + 1.82, 21.65, 0.88, 0.70, 0.94, 52],
        [-0.68, yTr + 2.02, 20.55, 0.82, 0.66, 1.10, 44],
        [-4.55, y(1.80, -4.55) + 0.74, 1.80, 0.66, 0.68, 1.02, 50],     // west face of screen wall (clear of t34[3])
        [-4.55, y(-3.20, -4.55) + 0.68, -3.20, 0.62, 0.64, 0.94, 46],   // clear of t34[4]
        [-4.50, y(-11.60, -4.50) + 0.86, -11.60, 0.64, 0.74, 0.92, 46], // airy shrub in front of C3 (p.3)
        [-4.65, y(-18.20, -4.65) + 0.84, -18.20, 0.74, 0.78, 1.12, 56], // p3_screenwall_north.jpg right
        [-5.10, yNw + 1.88, -24.80, 0.98, 0.78, 1.18, 76],              // small NW-lawn tree (t ~ -27..-22)
        [-4.65, y(-26.80, -4.65) + 0.72, -26.80, 0.72, 0.68, 1.08, 52], // NW-lawn shrub bank (p3_screenwall_north.jpg left)
        [-4.55, y(-22.60, -4.55) + 0.62, -22.60, 0.58, 0.56, 0.86, 38],
      ], 709);
    }
  }
  if (pbPos.length > 0) {
    const pbGeo = new THREE.BufferGeometry();
    pbGeo.setAttribute('position', new THREE.Float32BufferAttribute(pbPos, 3));
    pbGeo.setAttribute('normal', new THREE.Float32BufferAttribute(pbNor, 3));
    pbGeo.setAttribute('uv', new THREE.Float32BufferAttribute(pbUv, 2));
    pbGeo.setIndex(pbIdx);
    pbGeo.computeBoundingSphere();
    const pbTex = piercedBrickTex();
    const pbMat = new THREE.MeshStandardMaterial({
      ...(pbTex ? { map: pbTex, alphaTest: 0.5 } : { color: '#754f38' }),
      side: THREE.DoubleSide,
      roughness: 0.92,
      metalness: 0,
    });
    const pbMesh = new THREE.Mesh(pbGeo, pbMat);
    pbMesh.name = 'sae_pierced_brick';
    pbMesh.castShadow = pbMesh.receiveShadow = true;
    pbMesh.matrixAutoUpdate = false;
    pbMesh.updateMatrix();
    localGroup.add(pbMesh);
  }

  if (snPos.length > 0) {
    const snGeo = new THREE.BufferGeometry();
    snGeo.setAttribute('position', new THREE.Float32BufferAttribute(snPos, 3));
    snGeo.setAttribute('normal', new THREE.Float32BufferAttribute(snNor, 3));
    snGeo.setAttribute('uv', new THREE.Float32BufferAttribute(snUv, 2));
    snGeo.setIndex(snIdx);
    snGeo.computeBoundingSphere();
    const snTex = stallNumAtlasTex();
    if (snTex) snTex.anisotropy = 8;
    const snMat = new THREE.MeshStandardMaterial({
      ...(snTex ? { map: snTex, transparent: true, alphaTest: 0.04 } : { color: '#e4e2da' }),
      roughness: 0.9,
      metalness: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const snMesh = new THREE.Mesh(snGeo, snMat);
    snMesh.name = 'sae_stall_numbers';
    snMesh.receiveShadow = true;
    snMesh.matrixAutoUpdate = false;
    snMesh.updateMatrix();
    localGroup.add(snMesh);
  }

  if (k.parts.length > 0) {
    const kitMesh = new THREE.Mesh(k.geo(), KM);
    kitMesh.castShadow = kitMesh.receiveShadow = true;
    kitMesh.matrixAutoUpdate = false;
    kitMesh.updateMatrix();
    localGroup.add(kitMesh);
  }
  extra.push(localGroup);
  addSaeAlley(T, g, col, extra);
  addSaeEastNeighbor(T, g, col, extra);

  return { g, col, extra };
}

/** Builds the east alleyway, retaining walls, sunken side-yard, north lot, and neighbor alley edges. */
function addSaeAlley(T: Terrain, g: Geo, col: Col, extra: THREE.Object3D[]): void {
  const T_ALLEY_MIN = -48.5;
  const T_ALLEY_MAX = 33.25;
  const ALLEY_HW = 2.10;
  const ALLEY_W = ALLEY_HW * 2;
  const Y_SKIRT = 68.0;

  const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
  const smoothstep = (e0: number, e1: number, x: number) => {
    const u = clamp((x - e0) / (e1 - e0), 0, 1);
    return u * u * (3 - 2 * u);
  };


  /** Exact piecewise-linear alley centerline matching chunk r[] polylines. */
  const alleyE = (t: number): number =>
    t >= -22.61
      ? 26.208 + 0.00260 * t
      : 26.1516 + (26.8792 - 26.1516) * ((t - -22.61) / (-119.98 - -22.61));
  const alleyW = (t: number): number => alleyE(t) - ALLEY_HW;
  const alleyEE = (t: number): number => alleyE(t) + ALLEY_HW;

  /** NE 45th St north sidewalk north edge (r[9], w = 2.50 m). */
  const t45 = (e: number): number => 29.94 + (29.43 - 29.94) * ((e - 28.39) / (61.27 - 28.39));

  /** Sigma Chi north parking lot 7' HBF cedar fence south face. */
  const fenceT = (e: number): number => -18.22 + (-18.44 - -18.22) * ((e - 28.30) / (57.60 - 28.30));

  /** Lavender (#4167) south-block west wall (t = -21.11..-32.53) and north-block west wall. */
  const lavWestE = (t: number): number => {
    if (t >= -32.527) {
      const u = clamp((t - -21.1068) / (-32.527 - -21.1068), 0, 1);
      return lerp(29.2535, 29.4291, u);
    }
    if (t <= -35.4573) {
      const u = clamp((t - -35.4573) / (-42.1472 - -35.4573), 0, 1);
      return lerp(29.6355, 29.567, u);
    }
    return 29.85;
  };

  /** Lavender (#4167) southernmost wall t at easting e (from chunk -2_-4 b[14]). */
  const LAV_SOUTH: readonly [number, number][] = [
    [29.2535, -21.1068],
    [35.4551, -19.8346],
    [35.46, -20.9346],
    [40.5452, -19.771],
    [41.0805, -23.4717],
    [45.0804, -22.4663],
    [51.4744, -20.4047],
    [51.8626, -21.7952],
    [54.6538, -20.8987],
    [57.65, -26.64],
  ];
  const lavSouthT = (e: number): number => {
    if (e <= LAV_SOUTH[0][0]) return -21.10;
    for (let i = 0; i + 1 < LAV_SOUTH.length; i++) {
      const [e0, t0] = LAV_SOUTH[i], [e1, t1] = LAV_SOUTH[i + 1];
      if (e <= e1) return lerp(t0, t1, (e - e0) / Math.max(1e-4, e1 - e0));
    }
    return -22.0;
  };

  /** Kappa Delta (#2361) east wall (t = -33.98..-54.10, chunk -3_-4 b[11]). */
  const kdEastE = (t: number): number =>
    t >= -33.9785
      ? 22.6573
      : 22.6573 + (23.342 - 22.6573) * ((t - -33.9785) / (-54.0994 - -33.9785));

  // Palette (sRGB 0..255 for shared arch shader, calibrated for ACES daylight).
  const WALL_WHITE: V3 = [168, 172, 174];
  const WALL_WHITE_LO: V3 = [152, 156, 157];
  const WALL_45: V3 = [156, 160, 163];
  const WALL_45_TOP: V3 = [146, 149, 151];
  const CONC_NOSE: V3 = [118, 116, 108];
  const CONC_WALK: V3 = [126, 124, 117];
  const CONC_PAD: V3 = [116, 114, 107];
  const CONC_PAD_D: V3 = [96, 94, 87];
  const CONC_WELL: V3 = [66, 67, 62];
  const CONC_LAV: V3 = [140, 139, 134];
  const CONC_KD: V3 = [124, 121, 113];
  const MULCH_BR: V3 = [84, 66, 52];
  const DIRT_GR: V3 = [88, 74, 60];
  const MOSS_TURF: V3 = [60, 80, 40];
  const DRY_LAWN: V3 = [104, 92, 64];
  const TERRACE_S: V3 = [118, 113, 103];
  const WELL_DARK: V3 = [36, 34, 31];
  const TIMBER_DK: V3 = [60, 48, 38];
  const FENCE_W: V3 = [152, 152, 148];
  const FENCE_W_ALT: V3 = [146, 146, 142];
  const FENCE_W_FRM: V3 = [142, 142, 138];
  const CEDAR_POST: V3 = [108, 70, 40];
  const BUMPER_BR: V3 = [118, 74, 40];
  const STOP_YEL: V3 = [158, 134, 54];
  const STOP_YEL_D: V3 = [132, 112, 46];
  const LAV_POST: V3 = [130, 126, 119];

  /** Creates a CanvasTexture in the browser; returns null in Node SSR. */
  function makeTex(
    w: number,
    h: number,
    draw: (x: CanvasRenderingContext2D, w: number, h: number) => void,
    opts: { srgb?: boolean; repeatX?: boolean; repeatY?: boolean; aniso?: number } = {},
  ): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    if (!x) return null;
    draw(x, w, h);
    const t = still(new THREE.CanvasTexture(c));
    if (opts.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = opts.repeatX ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.wrapT = opts.repeatY ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.anisotropy = opts.aniso ?? 4;
    return t;
  }

  /**
   * Full-length poured-concrete alley texture (256 x 4096 => ~1.6 x 2.0 cm near-square texels).
   * Canvas x: 0 (alleyW) -> w (alleyEE). Canvas y: 0 (t = -48.5) -> h (t = 33.25).
   */
  function alleyConcreteTex(): THREE.CanvasTexture | null {
    return makeTex(256, 4096, (x, w, h) => {
      const R = new Rng(4505);
      const ty = (t: number) => ((t - T_ALLEY_MIN) / (T_ALLEY_MAX - T_ALLEY_MIN)) * h;
      const ux = (u: number) => u * w;
      const ex = (t: number, e: number) => ((e - alleyW(t)) / ALLEY_W) * w;

      // 1. Weathered medium gray-tan exposed-aggregate base (no paver grid).
      x.fillStyle = '#7c7a72';
      x.fillRect(0, 0, w, h);

      // Subtle slab-to-slab tonal variation between transverse expansion joints.
      const joints = [-48.5, -42.5, -36.5, -30.5, -24.5, -18.5, -13.0, -7.0, -1.0, 6.2, 9.45, 12.7, 19.5, 25.6, 29.95, 33.25];
      for (let i = 0; i + 1 < joints.length; i++) {
        const y0 = ty(joints[i]), y1 = ty(joints[i + 1]);
        const dv = R.r(-6, 6);
        const r = Math.round(124 + dv), g = Math.round(122 + dv * 0.95), b = Math.round(114 + dv * 0.85);
        x.fillStyle = `rgb(${r},${g},${b})`;
        x.fillRect(0, y0, w, y1 - y0 + 1);
      }

      // Slightly darker, rougher NE 45th St driveway apron (t = 29.95..33.25).
      x.fillStyle = '#6e6c65';
      x.fillRect(0, ty(29.95), w, h - ty(29.95));

      // Soft macro weathering blotches.
      for (let i = 0; i < 240; i++) {
        const px = R.r(0, w), py = R.r(0, h), rx = R.r(14, 58), ry = R.r(24, 120);
        const dark = R.n() < 0.55;
        x.fillStyle = dark
          ? `rgba(68,64,56,${R.r(0.03, 0.09).toFixed(3)})`
          : `rgba(176,170,156,${R.r(0.03, 0.08).toFixed(3)})`;
        x.beginPath();
        x.ellipse(px, py, rx, ry, R.r(-0.3, 0.3), 0, Math.PI * 2);
        x.fill();
      }

      // Exposed-aggregate fine speckle via a small reusable tile when supported.
      const tile = document.createElement('canvas');
      tile.width = 128;
      tile.height = 128;
      const tx = tile.getContext('2d');
      if (tx) {
        const Rt = new Rng(9137);
        for (let i = 0; i < 2600; i++) {
          const sx = Rt.r(0, 128), sy = Rt.r(0, 128), sz = Rt.n() < 0.78 ? 1 : 2;
          const v = Rt.n();
          tx.fillStyle = v < 0.48
            ? `rgba(52,50,45,${Rt.r(0.08, 0.22).toFixed(2)})`
            : v < 0.85
              ? `rgba(196,190,176,${Rt.r(0.07, 0.18).toFixed(2)})`
              : `rgba(98,86,72,${Rt.r(0.08, 0.18).toFixed(2)})`;
          tx.fillRect(sx, sy, sz, sz);
        }
        const pat = typeof x.createPattern === 'function' ? x.createPattern(tile, 'repeat') : null;
        if (pat) {
          x.fillStyle = pat;
          x.fillRect(0, 0, w, h);
        }
      }

      // Extra coarse aggregate grit on the south apron and south ramp.
      for (let i = 0; i < 1400; i++) {
        const py = R.r(ty(14.0), h), px = R.r(0, w);
        x.fillStyle = R.n() < 0.55 ? 'rgba(54,51,46,0.20)' : 'rgba(192,186,172,0.16)';
        x.fillRect(px, py, R.n() < 0.7 ? 1.5 : 2.5, R.n() < 0.7 ? 1.5 : 2.5);
      }

      // 2. Subtle darker longitudinal tire tracks.
      for (const uc of [0.27, 0.67]) {
        const cx = ux(uc), hw = ux(0.11);
        const gr = x.createLinearGradient(cx - hw, 0, cx + hw, 0);
        gr.addColorStop(0, 'rgba(56,54,49,0)');
        gr.addColorStop(0.5, 'rgba(56,54,49,0.11)');
        gr.addColorStop(1, 'rgba(56,54,49,0)');
        x.fillStyle = gr;
        x.fillRect(cx - hw, 0, hw * 2, h);
      }

      // 3. Newer, ~17% lighter 2-panel broom-finish concrete patch (t = 6.2..12.7, e = 24.12..27.85).
      const py0 = ty(6.2), py1 = ty(12.7), pyMid = ty(9.45);
      const px0 = Math.max(0, ex(9.45, 24.12)), px1 = ex(9.45, 27.85);
      x.fillStyle = '#96948a';
      x.fillRect(px0, py0, px1 - px0, pyMid - py0);
      x.fillStyle = '#9a988e';
      x.fillRect(px0, pyMid, px1 - px0, py1 - pyMid);
      // Fine transverse broom-finish lines, subtle aggregate speckle, and faint tire wear on the patch.
      for (let y = py0 + 1; y < py1; y += 2) {
        x.fillStyle = R.n() < 0.5 ? 'rgba(72,70,62,0.09)' : 'rgba(196,192,180,0.08)';
        x.fillRect(px0, y, px1 - px0, 1);
      }
      for (let i = 0; i < 45; i++) {
        x.fillStyle = R.n() < 0.6 ? 'rgba(66,64,58,0.045)' : 'rgba(188,184,172,0.05)';
        x.beginPath();
        x.ellipse(R.r(px0 + 8, px1 - 8), R.r(py0 + 8, py1 - 8), R.r(10, 36), R.r(10, 30), 0, 0, Math.PI * 2);
        x.fill();
      }
      for (let i = 0; i < 320; i++) {
        x.fillStyle = R.n() < 0.55 ? 'rgba(56,54,49,0.14)' : 'rgba(192,188,176,0.12)';
        const sz = R.n() < 0.78 ? 1 : 2;
        x.fillRect(R.r(px0 + 1, px1 - 2), R.r(py0 + 1, py1 - 2), sz, sz);
      }
      for (const uc of [0.27, 0.67]) {
        const cx = ux(uc), hw = ux(0.10);
        const gr = x.createLinearGradient(cx - hw, 0, cx + hw, 0);
        gr.addColorStop(0, 'rgba(50,49,45,0)');
        gr.addColorStop(0.5, 'rgba(50,49,45,0.065)');
        gr.addColorStop(1, 'rgba(50,49,45,0)');
        x.fillStyle = gr;
        x.fillRect(cx - hw, py0, Math.min(px1, cx + hw) - (cx - hw), py1 - py0);
      }
      // Crisp patch perimeter seam and mid-joint at t = 9.45.
      x.strokeStyle = 'rgba(46,43,38,0.72)';
      x.lineWidth = 1.8;
      x.strokeRect(px0 + 0.5, py0, px1 - px0, py1 - py0);
      x.beginPath();
      x.moveTo(px0, pyMid);
      x.lineTo(px1, pyMid);
      x.stroke();

      // 4. Subtle damp/stained center runoff streak (non-overlapping 2 px strips; stronger t = 6..26.2).
      const streakCenter = (t: number) =>
        0.50 + 0.035 * Math.sin(t * 0.34 + 0.6) + 0.018 * Math.cos(t * 0.82);
      const syEnd = ty(26.35);
      for (let y = Math.floor(ty(-36)); y < syEnd; y += 2) {
        const t = T_ALLEY_MIN + ((y + 1) / h) * (T_ALLEY_MAX - T_ALLEY_MIN);
        const inRamp = smoothstep(2.0, 8.0, t) * (1 - smoothstep(26.0, 26.6, t));
        const baseA = 0.04 + 0.14 * inRamp;
        const halfW = ux(0.065 + 0.045 * inRamp + 0.018 * Math.sin(t * 0.9));
        const cx = ux(t > 24.5 ? lerp(streakCenter(t), 0.49, (t - 24.5) / 1.85) : streakCenter(t));
        const gr = x.createLinearGradient(cx - halfW, 0, cx + halfW, 0);
        gr.addColorStop(0, 'rgba(46,50,54,0)');
        gr.addColorStop(0.35, `rgba(50,54,58,${(baseA * 0.75).toFixed(3)})`);
        gr.addColorStop(0.55, `rgba(42,46,50,${baseA.toFixed(3)})`);
        gr.addColorStop(1, 'rgba(46,50,54,0)');
        x.fillStyle = gr;
        x.fillRect(cx - halfW, y, halfW * 2, 2);
      }
      // Slight damp halo right around the catch basin (26.2, 26.2).
      x.fillStyle = 'rgba(46,49,52,0.22)';
      x.beginPath();
      x.ellipse(ex(26.2, 26.2), ty(26.15), 26, 28, 0, 0, Math.PI * 2);
      x.fill();

      // 5. Darker 0.42 m east-edge gutter band (t = -5.55..29.95) + longitudinal seam.
      const gy0 = ty(-5.55), gy1 = ty(29.95);
      const gx0 = ux(1 - 0.42 / ALLEY_W);
      x.fillStyle = 'rgba(58,54,46,0.24)';
      x.fillRect(gx0, gy0, w - gx0, gy1 - gy0);
      x.strokeStyle = 'rgba(44,40,34,0.58)';
      x.lineWidth = 1.4;
      x.beginPath();
      x.moveTo(gx0, gy0);
      x.lineTo(gx0, gy1);
      x.stroke();

      // 6. Transverse expansion joints + faint longitudinal centerline seam (skipping patch).
      for (let i = 1; i + 1 < joints.length; i++) {
        const jt = joints[i];
        if (jt === 9.45) continue;
        const jy = ty(jt);
        x.strokeStyle = 'rgba(46,43,38,0.55)';
        x.lineWidth = jt === 29.95 || jt === 6.2 || jt === 12.7 ? 2.0 : 1.3;
        x.beginPath();
        for (let s = 0; s <= 16; s++) {
          const sx = (s / 16) * w;
          const sy = jy + (jt === 6.2 || jt === 12.7 ? 0 : R.r(-1.2, 1.2));
          if (s === 0) x.moveTo(sx, sy); else x.lineTo(sx, sy);
        }
        x.stroke();
      }
      // Subtle worn center construction seam on older north & south concrete.
      for (const [ta, tb] of [[T_ALLEY_MIN, 6.1], [12.8, 29.9]] as const) {
        x.strokeStyle = 'rgba(52,49,43,0.28)';
        x.lineWidth = 1.0;
        x.beginPath();
        for (let t = ta; t <= tb; t += 1.0) {
          const sx = ux(0.50 + R.r(-0.008, 0.008)), sy = ty(t);
          if (t === ta) x.moveTo(sx, sy); else x.lineTo(sx, sy);
        }
        x.stroke();
      }

      // 7. Irregular branching cracks (heavier on south ramp t = 13..29.95; skip newer patch & apron).
      const ayApron = ty(29.95);
      const drawCrack = (x0: number, y0: number, ang: number, len: number, lw: number, depth: number, moss: boolean) => {
        let cx = x0, cy = y0, a = ang;
        const step = 8;
        const n = Math.max(2, Math.floor(len / step));
        x.strokeStyle = `rgba(38,35,30,${(0.36 + 0.18 * Math.min(1, lw)).toFixed(2)})`;
        x.lineWidth = lw;
        x.beginPath();
        x.moveTo(cx, cy);
        for (let i = 0; i < n; i++) {
          a += R.r(-0.42, 0.42);
          const nx = cx + Math.cos(a) * step;
          const ny = cy + Math.sin(a) * step;
          if (nx < 2 || nx > w - 2 || ny < 2 || ny >= ayApron - 1) break;
          if (ny > py0 + 2 && ny < py1 - 2 && nx < px1 - 2) break;
          x.lineTo(nx, ny);
          if (moss && R.n() < 0.14) {
            x.fillStyle = 'rgba(72,88,42,0.42)';
            x.fillRect(nx - 1, ny - 1, 2.5, 2.5);
          }
          if (depth > 0 && i > 1 && R.n() < 0.16) {
            x.stroke();
            drawCrack(nx, ny, a + (R.n() < 0.5 ? -1 : 1) * R.r(0.45, 0.95), len * R.r(0.32, 0.55), lw * 0.68, depth - 1, moss);
            x.strokeStyle = `rgba(38,35,30,${(0.36 + 0.18 * Math.min(1, lw)).toFixed(2)})`;
            x.lineWidth = lw;
            x.beginPath();
            x.moveTo(nx, ny);
          }
          cx = nx;
          cy = ny;
        }
        x.stroke();
      };
      // Moderate cracks north of patch.
      for (let i = 0; i < 28; i++) {
        drawCrack(R.r(10, w - 10), R.r(ty(-47.5), ty(5.8)), R.r(0, Math.PI * 2), R.r(40, 140), R.r(0.8, 1.3), 1, false);
      }
      // Heavier branching/alligator cracks on south ramp (t = 13..29.85, stopping at 29.95 apron joint).
      for (let i = 0; i < 38; i++) {
        drawCrack(R.r(6, w - 12), R.r(ty(12.9), ty(29.85)), R.r(0, Math.PI * 2), R.r(55, 190), R.r(1.0, 1.8), 2, true);
      }
      // Cracks radiating from catch basin (26.2, 26.2) and south sewer MH (29.3, 27.6).
      for (let i = 0; i < 6; i++) {
        drawCrack(ex(26.2, 26.2), ty(26.2), (i / 6) * Math.PI * 2 + R.r(-0.3, 0.3), R.r(45, 130), 1.5, 1, true);
      }
      for (let i = 0; i < 5; i++) {
        drawCrack(ex(29.3, 27.6), ty(29.3), (i / 5) * Math.PI * 2 + R.r(-0.3, 0.3), R.r(35, 110), 1.5, 1, true);
      }

      // 8. Soft brown-leaf/grit & clustered muted olive moss ribbon against the retaining wall (t = -5.55..29.95).
      const leafW = ux(0.16 / ALLEY_W);
      {
        const lg = x.createLinearGradient(w - leafW * 1.35, 0, w, 0);
        lg.addColorStop(0, 'rgba(54,47,39,0)');
        lg.addColorStop(1, 'rgba(54,47,39,0.55)');
        x.fillStyle = lg;
        x.fillRect(w - leafW * 1.35, gy0, leafW * 1.35, gy1 - gy0);
        for (let i = 0; i < 620; i++) {
          const py = R.r(gy0, gy1);
          const px = w - Math.pow(R.n(), 1.45) * leafW * 1.15;
          const mossP = 0.18 + 0.42 * (0.5 + 0.5 * Math.sin(py * 0.02));
          const a = R.r(0.22, 0.45).toFixed(2);
          x.fillStyle = R.n() < mossP
            ? `rgba(${Math.round(R.r(50, 64))},${Math.round(R.r(58, 70))},${Math.round(R.r(36, 44))},${a})`
            : `rgba(${Math.round(R.r(56, 76))},${Math.round(R.r(48, 62))},${Math.round(R.r(38, 48))},${a})`;
          x.beginPath();
          x.ellipse(px, py, R.r(1.5, 3.6), R.r(1.8, 4.0), R.r(0, Math.PI), 0, Math.PI * 2);
          x.fill();
        }
      }
      // Soft mossy/dark edge seams along Lavender curb, KD curb, and asphalt lot transitions.
      {
        const lavG = x.createLinearGradient(w - 7, 0, w, 0);
        lavG.addColorStop(0, 'rgba(52,54,42,0)');
        lavG.addColorStop(1, 'rgba(52,54,42,0.42)');
        x.fillStyle = lavG;
        x.fillRect(w - 7, ty(-42.1), 7, ty(-25.2) - ty(-42.1));
        const kdG = x.createLinearGradient(0, 0, 7, 0);
        kdG.addColorStop(0, 'rgba(52,62,38,0.46)');
        kdG.addColorStop(1, 'rgba(52,62,38,0)');
        x.fillStyle = kdG;
        x.fillRect(0, ty(T_ALLEY_MIN), 7, ty(-35.0) - ty(T_ALLEY_MIN));
      }
      x.fillStyle = 'rgba(42,40,36,0.48)';
      x.fillRect(0, ty(-29.1), 2.5, ty(29.95) - ty(-29.1));
      x.fillRect(w - 2.5, ty(-18.2), 2.5, ty(-5.55) - ty(-18.2));

      // Subtle 2.5 m north-end darkening gradient (t = -48.5..-46.0) to blend into the m:1 alley north of -48.5.
      {
        const ny1 = ty(-46.0);
        const ng = x.createLinearGradient(0, 0, 0, ny1);
        ng.addColorStop(0, 'rgba(36,37,38,0.34)');
        ng.addColorStop(1, 'rgba(36,37,38,0)');
        x.fillStyle = ng;
        x.fillRect(0, 0, w, ny1);
      }

      // Subtle faded white paint smudge near (t = 21.0, e = 24.4).
      x.fillStyle = 'rgba(205,202,194,0.34)';
      x.beginPath();
      x.ellipse(ex(21.0, 24.4), ty(21.0), 9, 13, 0.25, 0, Math.PI * 2);
      x.fill();
    }, { aniso: 8 });
  }

  /** Procedural horizontal wood-board fence texture (1 tile = 15 courses for cedar, 10 for dark slats). */
  function horizBoardTex(
    courses: number,
    baseRgb: [number, number, number],
    spread: [number, number, number],
    gapHex: string,
    seed: number,
  ): THREE.CanvasTexture | null {
    return makeTex(512, 512, (x, w, h) => {
      const R = new Rng(seed);
      const bh = h / courses;
      x.fillStyle = gapHex;
      x.fillRect(0, 0, w, h);
      for (let c = 0; c < courses; c++) {
        const y0 = c * bh;
        const gap = Math.max(2.2, bh * 0.085);
        const dv = R.r(-1, 1);
        const r = clamp(Math.round(baseRgb[0] + dv * spread[0] + R.r(-5, 5)), 10, 245);
        const g = clamp(Math.round(baseRgb[1] + dv * spread[1] + R.r(-4, 4)), 10, 245);
        const b = clamp(Math.round(baseRgb[2] + dv * spread[2] + R.r(-3, 3)), 10, 245);
        x.fillStyle = `rgb(${r},${g},${b})`;
        x.fillRect(0, y0 + gap * 0.5, w, bh - gap);

        // Subtle top bevel highlight and bottom shadow edge.
        x.fillStyle = 'rgba(255,232,200,0.08)';
        x.fillRect(0, y0 + gap * 0.5, w, 1.8);
        x.fillStyle = 'rgba(18,10,4,0.16)';
        x.fillRect(0, y0 + bh - gap * 0.5 - 2.2, w, 2.2);

        // Horizontal wood-grain streaks.
        for (let s = 0; s < 18; s++) {
          const sy = y0 + gap * 0.7 + R.n() * (bh - gap * 1.4);
          const sx = R.r(0, w), sl = R.r(55, 220);
          x.fillStyle = R.n() < 0.62
            ? `rgba(28,14,6,${R.r(0.05, 0.14).toFixed(3)})`
            : `rgba(235,185,130,${R.r(0.03, 0.09).toFixed(3)})`;
          x.fillRect(sx, sy, sl, R.r(0.8, 1.8));
          if (sx + sl > w) x.fillRect(0, sy, sx + sl - w, 1.2);
        }
        // Occasional small tight knot.
        if (R.n() < 0.45) {
          x.fillStyle = 'rgba(34,18,8,0.28)';
          x.beginPath();
          x.ellipse(R.r(20, w - 20), y0 + bh * R.r(0.3, 0.7), R.r(5, 11), R.r(2, 4), 0, 0, Math.PI * 2);
          x.fill();
        }
        // Staggered faint vertical butt joint.
        if (c % 2 === 0 || R.n() < 0.4) {
          const jx = ((c * 173 + 90) % (w - 40)) + 20;
          x.fillStyle = 'rgba(24,12,6,0.45)';
          x.fillRect(jx, y0 + gap * 0.5, 1.6, bh - gap);
        }
      }
    }, { repeatX: true, repeatY: true, aniso: 8 });
  }

  /** Alpha-tested black wrought-iron picket fence with tangent ring/circle top frieze (1 tile = 0.88 m x 1.05 m). */
  function ironRingFenceTex(): THREE.CanvasTexture | null {
    return makeTex(256, 256, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      const col = '#1d1f22';
      x.fillStyle = col;
      x.strokeStyle = col;
      // Height mapping: y = 0 is top (1.05 m), y = h is bottom (0.0 m).
      const py = (m: number) => (1 - m / 1.05) * h;
      const yTop = py(1.03), ySub = py(0.87), yBot = py(0.06);
      // 8 slender vertical pickets per 0.88 m (~0.11 m pitch).
      const nPick = 8;
      for (let i = 0; i < nPick; i++) {
        const cx = ((i + 0.5) / nPick) * w;
        x.fillRect(cx - 3.2, ySub, 6.4, yBot - ySub + 10);
      }
      // 6 tangent rings across 0.88 m (~0.147 m dia) between y = 0.87 and y = 1.03.
      const nRing = 6;
      const r = (w / nRing) * 0.49;
      const cy = (yTop + ySub) * 0.5;
      const ry = (ySub - yTop) * 0.47;
      x.lineWidth = 5.2;
      for (let i = 0; i < nRing; i++) {
        const cx = ((i + 0.5) / nRing) * w;
        x.beginPath();
        x.ellipse(cx, cy, r, ry, 0, 0, Math.PI * 2);
        x.stroke();
      }
      // Thin backing strokes along the 3 rails to fuse cleanly with 3D rails.
      x.fillRect(0, yTop - 3, w, 6);
      x.fillRect(0, ySub - 3, w, 6);
      x.fillRect(0, yBot - 3, w, 6);
    }, { repeatX: true, repeatY: false, aniso: 8 });
  }

  /** Alpha-tested plain black vertical-picket steel gate/fence texture (1 tile = 0.80 m wide). */
  function plainPicketTex(): THREE.CanvasTexture | null {
    return makeTex(256, 256, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      x.fillStyle = '#1c1e20';
      const n = 7;
      for (let i = 0; i < n; i++) {
        const cx = ((i + 0.5) / n) * w;
        x.fillRect(cx - 3.6, 8, 7.2, h - 16);
      }
      x.fillRect(0, 6, w, 9);
      x.fillRect(0, h * 0.52, w, 6);
      x.fillRect(0, h - 15, w, 9);
    }, { repeatX: true, repeatY: false, aniso: 8 });
  }

  /** Two-panel generic parking sign atlas (left: PRIVATE LOT, right: PRIVATE PARKING / TOW-AWAY). */
  function lotSignsTex(): THREE.CanvasTexture | null {
    return makeTex(512, 256, (x) => {
      // Left half (0..256): toned-down light-gray notice sign (0.50 x 0.60 m).
      x.fillStyle = '#9c9d98';
      x.fillRect(0, 0, 256, 256);
      x.strokeStyle = '#121416';
      x.lineWidth = 6;
      x.strokeRect(10, 10, 236, 236);
      x.fillStyle = '#121416';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.font = 'bold 30px sans-serif';
      x.fillText('PRIVATE LOT', 128, 58);
      x.fillRect(30, 86, 196, 4);
      x.font = 'bold 28px sans-serif';
      x.fillText('PERMIT ONLY', 128, 124);
      x.font = 'bold 18px sans-serif';
      x.fillStyle = '#121416';
      x.fillText('RESIDENTS AND', 128, 168);
      x.fillText('AUTHORIZED', 128, 194);
      x.fillText('VEHICLES ONLY', 128, 220);

      // Right half (256..512): red-and-white tow-away sign (0.55 x 0.40 m).
      x.fillStyle = '#9c9d98';
      x.fillRect(256, 0, 256, 256);
      x.strokeStyle = '#741c1c';
      x.lineWidth = 8;
      x.strokeRect(266, 10, 236, 236);
      x.fillStyle = '#741c1c';
      x.fillRect(272, 16, 224, 68);
      x.fillStyle = '#b4b5b0';
      x.font = 'bold 23px sans-serif';
      x.fillText('PRIVATE PARKING', 384, 50);
      x.fillStyle = '#741c1c';
      x.font = 'bold 26px sans-serif';
      x.fillText('TOW-AWAY', 384, 124);
      x.fillText('ZONE', 384, 156);
      x.fillStyle = '#121416';
      x.font = 'bold 15px sans-serif';
      x.fillText('UNAUTHORIZED VEHICLES', 384, 198);
      x.fillText('WILL BE TOWED', 384, 220);
    }, { aniso: 4 });
  }

  /** Alpha-tested broadleaf foliage card texture (dark-green laurel or deep burgundy-plum). */
  function leafCardTex(kind: 'laurel' | 'plum'): THREE.CanvasTexture | null {
    return makeTex(256, 256, (x, n) => {
      const isPlum = kind === 'plum';
      const R = new Rng(isPlum ? 2690 : 1855);
      x.clearRect(0, 0, n, n);
      const count = isPlum ? 175 : 210;
      for (let i = 0; i < count; i++) {
        const a = R.r(0, Math.PI * 2);
        const d = Math.sqrt(R.n()) * n * (isPlum ? 0.41 : 0.43);
        const px = n / 2 + Math.cos(a) * d, py = n / 2 + Math.sin(a) * d;
        const l = isPlum ? R.r(15, 25) : R.r(17, 28);
        x.save();
        x.translate(px, py);
        x.rotate(R.r(0, Math.PI * 2));
        if (isPlum) {
          // Deep burgundy-plum (#3f1f26..#5e2b33, darker shaded interior leaves).
          const L = 14 + R.r(-3, 13);
          x.fillStyle = `hsl(${348 + R.r(-8, 8)},${36 + R.r(-6, 10)}%,${L}%)`;
        } else {
          // Dense dark-green evergreen laurel.
          const L = 17 + R.r(-5, 12);
          x.fillStyle = `hsl(${96 + R.r(-12, 14)},${34 + R.r(-7, 10)}%,${L}%)`;
        }
        x.beginPath();
        x.moveTo(0, -l * 0.6);
        x.quadraticCurveTo(l * 0.46, -l * 0.06, 0, l * 0.6);
        x.quadraticCurveTo(-l * 0.46, -l * 0.06, 0, -l * 0.6);
        x.fill();
        x.strokeStyle = isPlum ? 'rgba(116,58,68,0.38)' : 'rgba(92,126,56,0.38)';
        x.lineWidth = 1;
        x.beginPath();
        x.moveTo(0, -l * 0.48);
        x.lineTo(0, l * 0.52);
        x.stroke();
        x.restore();
      }
    }, { aniso: 4 });
  }

  /** Small winding-verified indexed mesh builder in localGroup space (x = e, y, z = t). */
  class MeshBuf {
    pos: number[] = [];
    nor: number[] = [];
    uv: number[] = [];
    col: number[] = [];
    idx: number[] = [];
    constructor(private readonly colorSize: 0 | 3 | 4 = 0) {}

    private pushV(p: V3, n: V3, u: number, v: number, c?: readonly number[]): number {
      const id = this.pos.length / 3;
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(n[0], n[1], n[2]);
      this.uv.push(u, v);
      if (this.colorSize > 0 && c) {
        for (let i = 0; i < this.colorSize; i++) this.col.push(c[i]);
      }
      return id;
    }

    tri(
      a: V3, b: V3, c: V3, n: V3,
      uva: [number, number], uvb: [number, number], uvc: [number, number],
      col?: readonly number[],
    ) {
      const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
      const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
      const cx = e1y * e2z - e1z * e2y, cy = e1z * e2x - e1x * e2z, cz = e1x * e2y - e1y * e2x;
      if (cx * cx + cy * cy + cz * cz < 1e-12) return;
      const ia = this.pushV(a, n, uva[0], uva[1], col);
      const ib = this.pushV(b, n, uvb[0], uvb[1], col);
      const ic = this.pushV(c, n, uvc[0], uvc[1], col);
      if (cx * n[0] + cy * n[1] + cz * n[2] >= 0) this.idx.push(ia, ib, ic);
      else this.idx.push(ia, ic, ib);
    }

    quad(
      a: V3, b: V3, c: V3, d: V3, n: V3,
      uva: [number, number], uvb: [number, number], uvc: [number, number], uvd: [number, number],
      col?: readonly number[],
    ) {
      this.tri(a, b, c, n, uva, uvb, uvc, col);
      this.tri(a, c, d, n, uva, uvc, uvd, col);
    }

    toGeo(): THREE.BufferGeometry {
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
      bg.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
      bg.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
      if (this.colorSize > 0) {
        bg.setAttribute('color', new THREE.Float32BufferAttribute(this.col, this.colorSize));
      }
      bg.setIndex(this.idx);
      bg.computeBoundingSphere();
      return bg;
    }
  }

  function triNormal(a: V3, b: V3, c: V3, ref: V3): V3 | null {
    const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
    const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
    let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-6) return null;
    if (nx * ref[0] + ny * ref[1] + nz * ref[2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
    return [nx / l, ny / l, nz / l];
  }

  function finishMesh(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    name: string,
    castShadow: boolean,
    receiveShadow = true,
  ): THREE.Mesh {
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.castShadow = castShadow;
    m.receiveShadow = receiveShadow;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    return m;
  }

  if (!alleyBareAdded) {
    alleyBareAdded = true;
    // Note: t = 12.0..20.5, e = 28.60..30.20 is intentionally kept grassy (mossy grass bank).
    const bareRects: readonly [number, number, number, number][] = [
      [-48.8, 33.5, 24.00, 28.58],   // alley slab + retaining wall
      [23.0, 30.2, 28.50, 33.30],    // SW mulch beds + walkway
      [25.8, 30.1, 33.10, 55.90],    // Sigma Chi south frontage mulch/terrace
      [9.6, 23.2, 30.20, 33.25],     // side-yard walkway + window-well + E dirt
      [20.5, 23.2, 28.50, 30.25],    // W dirt/cobbles south of grass bank
      [9.6, 12.0, 28.50, 30.25],     // transition north of grass bank
      [-5.8, 9.8, 28.50, 33.25],     // service-door pad + NW stair well
      [-19.8, -5.4, 28.20, 58.00],   // Sigma Chi north lot + fence + laurel hedge
      [-18.6, -7.0, 57.50, 60.50],   // east trimmed hedge
      [-42.3, -18.1, 28.20, 29.80],  // Lavender alley-edge strip
      [-48.7, -29.1, 22.50, 24.35],  // KD east apron + window-well
    ];
    for (const [t0, t1, e0, e1] of bareRects) {
      const cs = [toW(t0, e0), toW(t1, e0), toW(t1, e1), toW(t0, e1)];
      BARE.push([
        Math.min(cs[0][0], cs[1][0], cs[2][0], cs[3][0]),
        Math.min(cs[0][1], cs[1][1], cs[2][1], cs[3][1]),
        Math.max(cs[0][0], cs[1][0], cs[2][0], cs[3][0]),
        Math.max(cs[0][1], cs[1][1], cs[2][1], cs[3][1]),
      ]);
    }
  }

  const k = new Kit();      // shadow-casting props, railings, frames, trunks, inset cores
  const kFlat = new Kit();  // non-shadow-casting overhead wires (shared KM)
  const kLids = new Kit();  // non-shadow-casting flush utility lids + KD score lines (polygonOffset -3)
  const localGroup = new THREE.Group();
  localGroup.name = 'sae_alley_extra';
  localGroup.position.set(OX, 0, OZ);
  localGroup.rotation.y = YAW;
  localGroup.matrixAutoUpdate = false;
  localGroup.updateMatrix();

  /** Max of bilinear T.at and the 2 m near-chunk triangulated terrain mesh (gen.worker.ts). */
  const tSurf = (t: number, e: number): number => {
    const [x, z] = toW(t, e);
    const x0 = Math.floor(x * 0.5) * 2, z0 = Math.floor(z * 0.5) * 2;
    const fx = (x - x0) * 0.5, fz = (z - z0) * 0.5;
    const h00 = T.at(x0, z0), h10 = T.at(x0 + 2, z0), h01 = T.at(x0, z0 + 2), h11 = T.at(x0 + 2, z0 + 2);
    const hm = fx + fz <= 1
      ? h00 + fx * (h10 - h00) + fz * (h01 - h00)
      : h11 + (1 - fx) * (h01 - h11) + (1 - fz) * (h10 - h11);
    return Math.max(T.at(x, z), hm);
  };

  // Winding-verified collider helpers (world space).
  const ctriOut = (a: V3, b: V3, c: V3, n: V3) => {
    const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
    const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
    const cx = e1y * e2z - e1z * e2y, cy = e1z * e2x - e1x * e2z, cz = e1x * e2y - e1y * e2x;
    if (cx * cx + cy * cy + cz * cz < 1e-10) return;
    if (cx * n[0] + cy * n[1] + cz * n[2] >= 0) col.tri(a, b, c);
    else col.tri(a, c, b);
  };
  const cquadOut = (a: V3, b: V3, c: V3, d: V3, n: V3) => {
    ctriOut(a, b, c, n);
    ctriOut(a, c, d, n);
  };
  const cquadUp = (a: V3, b: V3, c: V3, d: V3) => cquadOut(a, b, c, d, [0, 1, 0]);
  const cwallL = (t0: number, e0: number, t1: number, e1: number, y0a: number, y1a: number, y0b = y0a, y1b = y1a) => {
    const dt = t1 - t0, de = e1 - e0;
    if (Math.hypot(dt, de) < 1e-4) return;
    const n = toN(-de, dt, 0);
    cquadOut(toV(t0, e0, y0a), toV(t1, e1, y0b), toV(t1, e1, y1b), toV(t0, e0, y1a), n);
  };
  const cboxL = (t0: number, t1: number, e0: number, e1: number, y0: number, y1: number) => {
    const p = (t: number, e: number, y: number): V3 => toV(t, e, y);
    cquadOut(p(t0, e0, y0), p(t1, e0, y0), p(t1, e0, y1), p(t0, e0, y1), toN(0, -1, 0));
    cquadOut(p(t1, e1, y0), p(t0, e1, y0), p(t0, e1, y1), p(t1, e1, y1), toN(0, 1, 0));
    cquadOut(p(t0, e1, y0), p(t0, e0, y0), p(t0, e0, y1), p(t0, e1, y1), toN(-1, 0, 0));
    cquadOut(p(t1, e0, y0), p(t1, e1, y0), p(t1, e1, y1), p(t1, e0, y1), toN(1, 0, 0));
    cquadUp(p(t0, e0, y1), p(t1, e0, y1), p(t1, e1, y1), p(t0, e1, y1));
  };

  // Arch-mesh helpers (local t, e -> world space) with continuous local-meter UVs.
  const lbox = (t0: number, t1: number, e0: number, e1: number, y0: number, y1: number, bottom = false) => {
    if (t1 <= t0 + 1e-4 || e1 <= e0 + 1e-4 || y1 <= y0 + 1e-4) return;
    const [cx, cz] = toW((t0 + t1) * 0.5, (e0 + e1) * 0.5);
    g.box(cx, y0, cz, t1 - t0, y1 - y0, e1 - e0, UX, UZ, bottom);
  };
  const gTri = (a: V3, b: V3, c: V3, ref: V3, ua: [number, number], ub: [number, number], uc: [number, number]) => {
    const n = triNormal(a, b, c, ref);
    if (n) g.tri(a, b, c, n, [ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]]);
  };
  const gQuad = (
    a: V3, b: V3, c: V3, d: V3, ref: V3,
    ua: [number, number], ub: [number, number], uc: [number, number], ud: [number, number],
  ) => {
    gTri(a, b, c, ref, ua, ub, uc);
    gTri(a, c, d, ref, ua, uc, ud);
  };
  /** Upward-facing quad in (t, e) with continuous local-meter UVs (u = e, v = t). */
  const surfQuad = (
    t0: number, e0: number, y00: number,
    t1: number, e1: number, y10: number,
    t2: number, e2: number, y11: number,
    t3: number, e3: number, y01: number,
    withCol = false,
  ) => {
    const A = toV(t0, e0, y00), B = toV(t1, e1, y10), C = toV(t2, e2, y11), D = toV(t3, e3, y01);
    gQuad(A, B, C, D, [0, 1, 0], [e0, t0], [e1, t1], [e2, t2], [e3, t3]);
    if (withCol) cquadUp(A, B, C, D);
  };
  /** Vertical quad in (t, e) with continuous local-meter UVs (u = s, v = y - 70). */
  const vQuad = (
    t0: number, e0: number, yb0: number, yt0: number,
    t1: number, e1: number, yb1: number, yt1: number,
    nRef: V3, s0: number, s1: number,
  ) => {
    gQuad(
      toV(t0, e0, yb0), toV(t1, e1, yb1), toV(t1, e1, yt1), toV(t0, e0, yt0),
      nRef, [s0, yb0 - 70], [s1, yb1 - 70], [s1, yt1 - 70], [s0, yt0 - 70],
    );
  };
  /** Builds a grid of upward-facing quads following yFn(t, e), lifted slightly if any interior tSurf pokes up. */
  const surfGrid = (
    ts: readonly number[],
    eFn: (t: number) => readonly number[],
    yFn: (t: number, e: number) => number,
    opts: { withCol?: boolean; minClr?: number; colorFn?: (r: number, c: number) => void } = {},
  ) => {
    const nr = ts.length;
    const es = ts.map(eFn);
    const nc = es[0].length;
    const ys: number[][] = ts.map((t, r) => es[r].map(e => yFn(t, e)));
    const clr = opts.minClr ?? 0.015;
    if (clr > -1) {
      for (let r = 0; r + 1 < nr; r++) {
        for (let c = 0; c + 1 < nc; c++) {
          let def = 0;
          for (let i = 0; i <= 3; i++) {
            const fu = i / 3;
            const t = lerp(ts[r], ts[r + 1], fu);
            const ea = lerp(es[r][c], es[r + 1][c], fu);
            const eb = lerp(es[r][c + 1], es[r + 1][c + 1], fu);
            for (let j = 0; j <= 3; j++) {
              const fv = j / 3;
              const e = lerp(ea, eb, fv);
              const yq = lerp(lerp(ys[r][c], ys[r][c + 1], fv), lerp(ys[r + 1][c], ys[r + 1][c + 1], fv), fu);
              def = Math.max(def, tSurf(t, e) + clr - yq);
            }
          }
          if (def > 0) {
            ys[r][c] += def; ys[r][c + 1] += def; ys[r + 1][c] += def; ys[r + 1][c + 1] += def;
          }
        }
      }
    }
    for (let r = 0; r + 1 < nr; r++) {
      for (let c = 0; c + 1 < nc; c++) {
        opts.colorFn?.(r, c);
        surfQuad(
          ts[r], es[r][c], ys[r][c],
          ts[r + 1], es[r + 1][c], ys[r + 1][c],
          ts[r + 1], es[r + 1][c + 1], ys[r + 1][c + 1],
          ts[r], es[r][c + 1], ys[r][c + 1],
          !!opts.withCol,
        );
      }
    }
    return ys;
  };

  // Kit helpers in localGroup coords [e, y, t].
  const _up = new THREE.Vector3(0, 1, 0);
  const _q = new THREE.Quaternion();
  const _eu = new THREE.Euler();
  const _va = new THREE.Vector3();
  const _vb = new THREE.Vector3();
  const kPipe = (kit: Kit, a: V3, b: V3, rad: number, o: PO, segs = 6) => {
    _va.set(a[0], a[1], a[2]);
    _vb.set(b[0], b[1], b[2]);
    const d = _vb.clone().sub(_va), L = d.length();
    if (L < 1e-4) return;
    _q.setFromUnitVectors(_up, d.multiplyScalar(1 / L));
    _eu.setFromQuaternion(_q);
    kit.cyl(rad, rad, L, { ...o, p: [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5], r: [_eu.x, _eu.y, _eu.z] }, segs);
  };
  const kBar = (kit: Kit, a: V3, b: V3, thick: number, height: number, o: PO) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const L = Math.hypot(dx, dy, dz);
    if (L < 1e-4) return;
    const fwd = new THREE.Vector3(dx / L, dy / L, dz / L);
    const ref = Math.abs(fwd.y) > 0.98 ? new THREE.Vector3(1, 0, 0) : _up;
    const side = new THREE.Vector3().crossVectors(fwd, ref).normalize();
    const upV = new THREE.Vector3().crossVectors(side, fwd).normalize();
    const m = new THREE.Matrix4().makeBasis(fwd, upV, side);
    _eu.setFromRotationMatrix(m);
    kit.box(L, height, thick, { ...o, p: [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5], r: [_eu.x, _eu.y, _eu.z] });
  };
  /** Adds a thin vertical wall panel to a MeshBuf (both faces + top + ends) with level world-Y UVs. */
  const addFencePanel = (
    buf: MeshBuf,
    t0: number, e0: number, t1: number, e1: number,
    yb0: number, yb1: number, yt0: number, yt1: number,
    thick: number, tileU: number, tileV: number,
    uOff: number, vRefY: number, tint: readonly number[],
  ) => {
    const de = e1 - e0, dt = t1 - t0, L = Math.hypot(de, dt);
    if (L < 1e-4) return;
    const ne = -dt / L, nt = de / L, ht = thick * 0.5;
    const pt = (t: number, e: number, y: number, s: number): V3 => [e + ne * s * ht, y, t + nt * s * ht];
    const u0 = uOff / tileU, u1 = (uOff + L) / tileU;
    const v = (y: number) => (y - vRefY) / tileV;
    buf.quad(pt(t0, e0, yb0, 1), pt(t1, e1, yb1, 1), pt(t1, e1, yt1, 1), pt(t0, e0, yt0, 1),
      [ne, 0, nt], [u0, v(yb0)], [u1, v(yb1)], [u1, v(yt1)], [u0, v(yt0)], tint);
    buf.quad(pt(t1, e1, yb1, -1), pt(t0, e0, yb0, -1), pt(t0, e0, yt0, -1), pt(t1, e1, yt1, -1),
      [-ne, 0, -nt], [u1, v(yb1)], [u0, v(yb0)], [u0, v(yt0)], [u1, v(yt1)], tint);
    const tn = triNormal(pt(t0, e0, yt0, -1), pt(t0, e0, yt0, 1), pt(t1, e1, yt1, 1), [0, 1, 0]) ?? [0, 1, 0];
    buf.quad(pt(t0, e0, yt0, -1), pt(t0, e0, yt0, 1), pt(t1, e1, yt1, 1), pt(t1, e1, yt1, -1),
      tn, [u0, 0.02], [u0, 0.04], [u1, 0.04], [u1, 0.02], tint);
    buf.quad(pt(t0, e0, yb0, -1), pt(t0, e0, yb0, 1), pt(t0, e0, yt0, 1), pt(t0, e0, yt0, -1),
      [-de / L, 0, -dt / L], [0, v(yb0)], [thick / tileU, v(yb0)], [thick / tileU, v(yt0)], [0, v(yt0)], tint);
    buf.quad(pt(t1, e1, yb1, 1), pt(t1, e1, yb1, -1), pt(t1, e1, yt1, -1), pt(t1, e1, yt1, 1),
      [de / L, 0, dt / L], [0, v(yb1)], [thick / tileU, v(yb1)], [thick / tileU, v(yt1)], [0, v(yt1)], tint);
  };

  const range = (a: number, b: number, step: number, extras: readonly number[] = []): number[] => {
    const keep = [a, b, ...extras.filter(v => v > a + 0.04 && v < b - 0.04)].sort((p, q) => p - q);
    const fixed: number[] = [keep[0]];
    for (let i = 1; i < keep.length; i++) {
      if (keep[i] - fixed[fixed.length - 1] >= 0.04) fixed.push(keep[i]);
      else if (i === keep.length - 1) fixed[fixed.length - 1] = keep[i];
    }
    const n = Math.max(1, Math.ceil((b - a) / step));
    const pts = fixed.slice();
    for (let i = 1; i < n; i++) {
      const v = lerp(a, b, i / n);
      if (fixed.every(k => Math.abs(k - v) >= 0.08)) pts.push(v);
    }
    return pts.sort((p, q) => p - q);
  };

  // ===========================================================================
  // 1. LEVELED POURED-CONCRETE ALLEYWAY SLAB (t = -48.5..33.25)
  // ===========================================================================
  const profStep = 0.5;
  const profN = Math.ceil((T_ALLEY_MAX - T_ALLEY_MIN) / profStep) + 1;
  const rawMax = new Float64Array(profN);
  for (let i = 0; i < profN; i++) {
    const t = T_ALLEY_MIN + i * profStep;
    const ew = alleyW(t);
    let mx = -Infinity;
    for (let s = 0; s <= 8; s++) mx = Math.max(mx, tSurf(t, ew + (ALLEY_W * s) / 8));
    rawMax[i] = mx;
  }
  let sm = Float64Array.from(rawMax);
  for (let pass = 0; pass < 2; pass++) {
    const nx = Float64Array.from(sm);
    for (let i = 1; i + 1 < profN; i++) nx[i] = 0.25 * sm[i - 1] + 0.5 * sm[i] + 0.25 * sm[i + 1];
    sm = nx;
  }
  const yBaseAt = (t: number): number => {
    const f = clamp((t - T_ALLEY_MIN) / profStep, 0, profN - 1);
    const i = Math.min(profN - 2, f | 0), a = f - i;
    const v0 = Math.max(sm[i], rawMax[i]) + 0.025;
    const v1 = Math.max(sm[i + 1], rawMax[i + 1]) + 0.025;
    return lerp(v0, v1, a);
  };

  // Cross-section columns include u near 2 m terrain grid creases x = -256 (u~0.28) and x = -254 (u~0.76).
  const slabU = [0, 0.14, 0.28, 0.50, 0.76, 0.90, 1.0];
  const slabT = range(T_ALLEY_MIN, T_ALLEY_MAX, 0.75, [
    -46.5, -42.0, -40.0, -35.0, -33.5, -31.8, -29.14, -25.2, -22.61, -21.1, -18.22,
    -8.5, -7.5, -6.5, -5.55, -4.5, -3.0, 0, 5.5, 6.2, 8, 9.45, 12.7, 16, 18.0, 24, 26.2, 27.5, 29.3, 29.94, 30.50,
  ]);
  const nR = slabT.length, nC = slabU.length;
  const slabY: number[][] = [];
  for (let r = 0; r < nR; r++) {
    const t = slabT[r];
    const ew = alleyW(t), ee = alleyEE(t);
    const endBlend = smoothstep(T_ALLEY_MIN, -46.5, t) * (1 - smoothstep(30.50, T_ALLEY_MAX, t));
    // East edge stays flush with tSurf for t <= -8.5 and t >= 30.50, ramping smoothly over t = -8.5..-5.55
    // (matched by the tapered lot transition wedge) so t = -5.55..27.5 is level E-W with no V-trough kink.
    const eastLevel = smoothstep(-8.5, -5.55, t) * (1 - smoothstep(27.5, 30.50, t));
    const yW = tSurf(t, ew) + lerp(0.014, 0.012, endBlend);
    const yETerr = tSurf(t, ee) + lerp(0.014, 0.015, endBlend);
    const yE = lerp(yETerr, yBaseAt(t), eastLevel);
    const row: number[] = [];
    for (let c = 0; c < nC; c++) {
      const u = slabU[c], e = ew + u * ALLEY_W;
      const vDip = 0.03 * (1 - Math.abs(2 * u - 1)) * endBlend;
      const minClr = c === 0
        ? lerp(0.014, 0.012, endBlend)
        : c === nC - 1
          ? lerp(0.014, 0.015, endBlend)
          : lerp(0.014, 0.024, endBlend);
      const yFlat = lerp(yW, yE, u) - vDip;
      const yTarget = lerp(tSurf(t, e) + 0.014, yFlat, endBlend);
      row.push(Math.max(yTarget, tSurf(t, e) + minClr));
    }
    slabY.push(row);
  }
  // Guarantee zero triangle-interior poke-through against the 2 m terrain mesh.
  for (let r = 0; r + 1 < nR; r++) {
    const t0 = slabT[r], t1 = slabT[r + 1];
    const ew0 = alleyW(t0), ew1 = alleyW(t1);
    for (let c = 0; c + 1 < nC; c++) {
      const u0 = slabU[c], u1 = slabU[c + 1];
      let def = 0;
      for (let i = 0; i <= 4; i++) {
        const ft = i / 4, t = lerp(t0, t1, ft), ew = lerp(ew0, ew1, ft);
        for (let j = 0; j <= 4; j++) {
          const fu = j / 4, e = ew + lerp(u0, u1, fu) * ALLEY_W;
          // Exact barycentric height on the (00,10,11) / (00,11,01) split used below.
          const yTri = ft >= fu
            ? slabY[r][c] + ft * (slabY[r + 1][c] - slabY[r][c]) + fu * (slabY[r + 1][c + 1] - slabY[r + 1][c])
            : slabY[r][c] + fu * (slabY[r][c + 1] - slabY[r][c]) + ft * (slabY[r + 1][c + 1] - slabY[r][c + 1]);
          const need = tSurf(t, e) + (r <= 1 || r >= nR - 3 ? 0.014 : 0.010);
          if (need - yTri > def) def = need - yTri;
        }
      }
      if (def > 0) {
        slabY[r][c] += def; slabY[r][c + 1] += def;
        slabY[r + 1][c] += def; slabY[r + 1][c + 1] += def;
      }
    }
  }

  /** Exact rendered alley-slab height at (t, e) for seating utilities and retaining walls. */
  const yAlley = (t: number, e: number): number => {
    const tc = clamp(t, T_ALLEY_MIN, T_ALLEY_MAX);
    let lo = 0, hi = nR - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (slabT[m] <= tc) lo = m; else hi = m;
    }
    const ft = (tc - slabT[lo]) / Math.max(1e-6, slabT[lo + 1] - slabT[lo]);
    const u = clamp((e - alleyW(tc)) / ALLEY_W, 0, 1);
    let c = 0;
    while (c + 2 < nC && slabU[c + 1] < u) c++;
    const fu = (u - slabU[c]) / Math.max(1e-6, slabU[c + 1] - slabU[c]);
    return ft >= fu
      ? slabY[lo][c] + ft * (slabY[lo + 1][c] - slabY[lo][c]) + fu * (slabY[lo + 1][c + 1] - slabY[lo + 1][c])
      : slabY[lo][c] + fu * (slabY[lo][c + 1] - slabY[lo][c]) + ft * (slabY[lo + 1][c + 1] - slabY[lo][c + 1]);
  };

  // Build merged alley slab extra mesh (smooth-ish shared grid vertices + vertical edge skirts) and +Y colliders.
  {
    const buf = new MeshBuf(0);
    const vOf = (t: number) => 1 - (t - T_ALLEY_MIN) / (T_ALLEY_MAX - T_ALLEY_MIN);
    for (let r = 0; r + 1 < nR; r++) {
      const t0 = slabT[r], t1 = slabT[r + 1];
      const ew0 = alleyW(t0), ew1 = alleyW(t1);
      const v0 = vOf(t0), v1 = vOf(t1);
      for (let c = 0; c + 1 < nC; c++) {
        const u0 = slabU[c], u1 = slabU[c + 1];
        const e00 = ew0 + u0 * ALLEY_W, e01 = ew0 + u1 * ALLEY_W;
        const e10 = ew1 + u0 * ALLEY_W, e11 = ew1 + u1 * ALLEY_W;
        const p00: V3 = [e00, slabY[r][c], t0];
        const p10: V3 = [e10, slabY[r + 1][c], t1];
        const p11: V3 = [e11, slabY[r + 1][c + 1], t1];
        const p01: V3 = [e01, slabY[r][c + 1], t0];
        const n1 = triNormal(p00, p10, p11, [0, 1, 0]) ?? [0, 1, 0];
        const n2 = triNormal(p00, p11, p01, [0, 1, 0]) ?? [0, 1, 0];
        buf.tri(p00, p10, p11, n1, [u0, v0], [u0, v1], [u1, v1]);
        buf.tri(p00, p11, p01, n2, [u0, v0], [u1, v1], [u1, v0]);
        cquadUp(
          toV(t0, e00, p00[1]), toV(t1, e10, p10[1]),
          toV(t1, e11, p11[1]), toV(t0, e01, p01[1]),
        );
      }
      // West-edge 0.15 m vertical skirt (visual only, prevents floating edge).
      buf.quad(
        [ew0, slabY[r][0] - 0.15, t0], [ew1, slabY[r + 1][0] - 0.15, t1],
        [ew1, slabY[r + 1][0], t1], [ew0, slabY[r][0], t0],
        [-1, 0, 0], [0.01, v0], [0.01, v1], [0.02, v1], [0.02, v0],
      );
      // East-edge skirt (0.45 m along -8.5..-5.55 ramp; covered by retaining wall on -5.55..30.50).
      const ee0 = ew0 + ALLEY_W, ee1 = ew1 + ALLEY_W;
      const skE = t0 >= -8.5 && t1 <= -5.55 ? 0.45 : t0 >= -5.55 && t1 <= 30.50 ? 0.30 : 0.18;
      buf.quad(
        [ee1, slabY[r + 1][nC - 1] - skE, t1], [ee0, slabY[r][nC - 1] - skE, t0],
        [ee0, slabY[r][nC - 1], t0], [ee1, slabY[r + 1][nC - 1], t1],
        [1, 0, 0], [0.98, v1], [0.98, v0], [0.99, v0], [0.99, v1],
      );
    }
    // North and south end skirts (0.10 m).
    for (let c = 0; c + 1 < nC; c++) {
      const u0 = slabU[c], u1 = slabU[c + 1];
      const ewN = alleyW(T_ALLEY_MIN), ewS = alleyW(T_ALLEY_MAX);
      buf.quad(
        [ewN + u1 * ALLEY_W, slabY[0][c + 1] - 0.10, T_ALLEY_MIN],
        [ewN + u0 * ALLEY_W, slabY[0][c] - 0.10, T_ALLEY_MIN],
        [ewN + u0 * ALLEY_W, slabY[0][c], T_ALLEY_MIN],
        [ewN + u1 * ALLEY_W, slabY[0][c + 1], T_ALLEY_MIN],
        [0, 0, -1], [u1, 0.99], [u0, 0.99], [u0, 1], [u1, 1],
      );
      buf.quad(
        [ewS + u0 * ALLEY_W, slabY[nR - 1][c] - 0.10, T_ALLEY_MAX],
        [ewS + u1 * ALLEY_W, slabY[nR - 1][c + 1] - 0.10, T_ALLEY_MAX],
        [ewS + u1 * ALLEY_W, slabY[nR - 1][c + 1], T_ALLEY_MAX],
        [ewS + u0 * ALLEY_W, slabY[nR - 1][c], T_ALLEY_MAX],
        [0, 0, 1], [u0, 0.01], [u1, 0.01], [u1, 0], [u0, 0],
      );
    }
    const slabTex = alleyConcreteTex();
    const slabMat = new THREE.MeshStandardMaterial({
      map: slabTex,
      color: slabTex ? 0xffffff : '#7c7a72',
      roughness: 0.94,
      metalness: 0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    localGroup.add(finishMesh(buf.toGeo(), slabMat, 'sae_alley_slab', false, true));
  }

  // Tapered dark-asphalt transition apron wedge (t = -8.5..-5.55, e = alleyEE..31.12)
  // matching the leveled alley east edge at t = -5.55 down to the north lot terrain.
  const yWedge = (t: number, e: number): number => {
    const ee = alleyEE(t);
    const yEdge = yAlley(t, ee);
    const yTerr = tSurf(t, e) + 0.008;
    const ft = smoothstep(-8.5, -5.55, t);
    const fe = smoothstep(ee, 31.12, e);
    const feStair = clamp((e - 29.65) / (31.12 - 29.65), 0, 1);
    const yBlend = lerp(yEdge, yTerr, lerp(fe, feStair, ft));
    return Math.max(yTerr, lerp(yTerr, yBlend, Math.max(ft, 1 - clamp((e - ee) / 0.6, 0, 1))));
  };
  {
    const wts = slabT.filter(t => t >= -8.5 - 1e-4 && t <= -5.55 + 1e-4);
    const wCols = (t: number) => [alleyEE(t) - 0.01, 28.53, 29.10, 29.65, 30.38, 31.12];
    g.set(P('concrete'), [56, 56, 58]);
    const wys = surfGrid(wts, wCols, yWedge, { withCol: true, minClr: 0.008 });
    const lr = wts.length - 1, esS = wCols(wts[lr]), esN = wCols(wts[0]);
    // South skirt at t = -5.55 + subtle north/east feather skirts.
    for (let c = 0; c + 1 < esS.length; c++) {
      vQuad(wts[lr], esS[c], tSurf(wts[lr], esS[c]) - 0.45, wys[lr][c], wts[lr], esS[c + 1], tSurf(wts[lr], esS[c + 1]) - 0.45, wys[lr][c + 1], toN(1, 0, 0), esS[c], esS[c + 1]);
      vQuad(wts[0], esN[c + 1], wys[0][c + 1] - 0.08, wys[0][c + 1], wts[0], esN[c], wys[0][c] - 0.08, wys[0][c], toN(-1, 0, 0), esN[c], esN[c + 1]);
    }
    const lc = esS.length - 1;
    for (let r = 0; r + 1 < wts.length; r++) {
      vQuad(wts[r + 1], 31.12, wys[r + 1][lc] - 0.08, wys[r + 1][lc], wts[r], 31.12, wys[r][lc] - 0.08, wys[r][lc], toN(0, 1, 0), wts[r + 1], wts[r]);
    }
  }

  // --- Alley & 45th St sidewalk utilities (flush, slope-aligned, non-shadow-casting) ---
  const placeOnSlope = (
    tc: number, ec: number, hwE: number, hwT: number, lift: number,
    yFn: (t: number, e: number) => number,
    build: (add: (geo: THREE.BufferGeometry, lx: number, ly: number, lz: number, o: PO) => void) => void,
  ) => {
    const de = Math.max(0.20, hwE), dt = Math.max(0.20, hwT);
    const se = (yFn(tc, ec + de) - yFn(tc, ec - de)) / (2 * de);
    const st = (yFn(tc + dt, ec) - yFn(tc - dt, ec)) / (2 * dt);
    const nrm = new THREE.Vector3(-se, 1, -st).normalize();
    const axE = new THREE.Vector3(1, se, 0).normalize();
    const axT = new THREE.Vector3().crossVectors(axE, nrm).normalize();
    const basis = new THREE.Matrix4().makeBasis(axE, nrm, axT);
    const rot = new THREE.Euler().setFromRotationMatrix(basis);
    // Ensure the local y = 0 plane sits >= yFn + lift over the whole footprint (no sinking on creases).
    let yc = yFn(tc, ec) + lift;
    for (const fe of [-1, 0, 1]) for (const ft of [-1, 0, 1]) {
      const pe = fe * hwE, pt = ft * hwT;
      const planeY = yc + se * pe + st * pt;
      const need = yFn(tc + pt, ec + pe) + lift;
      if (need > planeY) yc += need - planeY;
    }
    build((geo, lx, ly, lz, o) => {
      const wp = new THREE.Vector3(lx, ly, lz).applyMatrix4(basis);
      kLids.add(geo, { ...o, p: [ec + wp.x, yc + wp.y, tc + wp.z], r: [rot.x, rot.y, rot.z] });
    });
  };

  const addManhole = (tc: number, ec: number, dia: number, lidCol: string, rimCol: string, style: 'waffle' | 'smooth' | 'ribbed') => {
    const r = dia * 0.5;
    placeOnSlope(tc, ec, r, r, 0.014, yAlley, add => {
      add(new THREE.CylinderGeometry(r + 0.025, r + 0.025, 0.032, 16), 0, -0.014, 0, { c: rimCol, m: 0.42, g: 0.72 });
      add(new THREE.CylinderGeometry(r - 0.01, r - 0.01, 0.006, 16), 0, 0.002, 0, { c: lidCol, m: 0.40, g: 0.74 });
      if (style === 'waffle') {
        for (const o of [-0.18, -0.06, 0.06, 0.18]) {
          const span = Math.sqrt(Math.max(0.01, (r - 0.06) ** 2 - o * o)) * 1.9;
          add(new THREE.BoxGeometry(span, 0.004, 0.024), 0, 0.006, o, { c: '#6a584d', m: 0.42, g: 0.68 });
          add(new THREE.BoxGeometry(0.024, 0.004, span), o, 0.006, 0, { c: '#6a584d', m: 0.42, g: 0.68 });
        }
      } else if (style === 'ribbed') {
        for (let i = -3; i <= 3; i++) {
          const o = i * 0.095;
          const span = Math.sqrt(Math.max(0.01, (r - 0.06) ** 2 - o * o)) * 1.92;
          add(new THREE.BoxGeometry(span, 0.005, 0.026), 0, 0.006, o, { c: '#5e5650', m: 0.45, g: 0.66 });
        }
      } else {
        add(new THREE.CylinderGeometry(r * 0.72, r * 0.72, 0.003, 12), 0, 0.005, 0, { c: '#685450', m: 0.38, g: 0.76 });
      }
    });
  };

  // South sewer MH (0.70 m), mid-alley storm MH (0.68 m), north power MH (0.88 m), optional patch cap (0.28 m).
  addManhole(29.3, 27.6, 0.70, '#5a4a42', '#3f3834', 'waffle');
  addManhole(5.5, 27.7, 0.68, '#5e4c49', '#423937', 'smooth');
  addManhole(-31.8, 26.9, 0.88, '#46403c', '#332f2c', 'ribbed');
  placeOnSlope(10.5, 27.7, 0.16, 0.16, 0.014, yAlley, add => {
    add(new THREE.CylinderGeometry(0.16, 0.16, 0.030, 12), 0, -0.013, 0, { c: '#45433f', m: 0.38, g: 0.74 });
    add(new THREE.CylinderGeometry(0.135, 0.135, 0.006, 12), 0, 0.003, 0, { c: '#6d6b66', m: 0.35, g: 0.75 });
  });

  // South catch-basin grate (26.2, 26.2): 0.55 x 0.65 m, 4x2 slotted dark iron over black recess.
  placeOnSlope(26.2, 26.2, 0.275, 0.325, 0.014, yAlley, add => {
    const fw = 0.55, fd = 0.65, bt = 0.05;
    const iron: PO = { c: '#52453c', m: 0.48, g: 0.66 };
    add(new THREE.BoxGeometry(fw - 0.04, 0.026, fd - 0.04), 0, -0.012, 0, { c: '#0c0d0e', g: 0.98 });
    add(new THREE.BoxGeometry(fw, 0.032, bt), 0, -0.008, -(fd - bt) * 0.5, iron);
    add(new THREE.BoxGeometry(fw, 0.032, bt), 0, -0.008, (fd - bt) * 0.5, iron);
    add(new THREE.BoxGeometry(bt, 0.032, fd - bt * 2), -(fw - bt) * 0.5, -0.008, 0, iron);
    add(new THREE.BoxGeometry(bt, 0.032, fd - bt * 2), (fw - bt) * 0.5, -0.008, 0, iron);
    // 3 interior N-S bars (4 slots wide) + 1 center E-W crossbar (2 rows).
    for (const s of [-0.112, 0, 0.112]) {
      add(new THREE.BoxGeometry(0.032, 0.010, fd - bt * 2), s, 0.004, 0, iron);
    }
    add(new THREE.BoxGeometry(fw - bt * 2, 0.010, 0.042), 0, 0.004, 0, iron);
  });

  // North twin power vault EV (-33.5, 27.0): 2.1 x 0.85 m twin silver lids in 2.6 x 1.35 m concrete collar.
  placeOnSlope(-33.5, 27.0, 1.30, 0.675, 0.014, yAlley, add => {
    add(new THREE.BoxGeometry(2.60, 0.040, 1.35), 0, -0.018, 0, { c: '#7a7870', g: 0.94 });
    add(new THREE.BoxGeometry(2.16, 0.008, 0.91), 0, 0.006, 0, { c: '#3d4145', m: 0.48, g: 0.62 });
    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(1.035, 0.008, 0.85), s * 0.53, 0.013, 0, { c: '#a6abae', m: 0.48, g: 0.58 });
      add(new THREE.BoxGeometry(0.06, 0.003, 0.03), s * 0.96, 0.019, 0.28, { c: '#3a3e42', m: 0.5, g: 0.55 });
    }
  });

  // 2 small NE 45th St sidewalk lids: EV (31.6, 29.8) and WM (31.0, 31.3).
  placeOnSlope(31.6, 29.8, 0.45, 0.35, 0.012, tSurf, add => {
    add(new THREE.BoxGeometry(0.90, 0.036, 0.70), 0, -0.016, 0, { c: '#594b42', m: 0.40, g: 0.74 });
    add(new THREE.BoxGeometry(0.80, 0.006, 0.60), 0, 0.003, 0, { c: '#746b63', m: 0.42, g: 0.70 });
  });
  placeOnSlope(31.0, 31.3, 0.225, 0.375, 0.012, tSurf, add => {
    add(new THREE.BoxGeometry(0.45, 0.036, 0.75), 0, -0.016, 0, { c: '#4c3a30', m: 0.40, g: 0.76 });
    add(new THREE.BoxGeometry(0.37, 0.006, 0.67), 0, 0.003, 0, { c: '#664d3f', m: 0.40, g: 0.72 });
  });

  // --- 2 thin east-crossing overhead wires from Pole 1 (non-shadow-casting) ---
  {
    const p1Top = T.at(...toW(5.50, 23.75)) + 10.5;
    const addWire = (a: V3, b: V3, sag: number, rad: number, segs = 8) => {
      const pt = (f: number): V3 => [
        lerp(a[0], b[0], f),
        lerp(a[1], b[1], f) - 4 * sag * f * (1 - f),
        lerp(a[2], b[2], f),
      ];
      for (let i = 0; i < segs; i++) {
        kPipe(kFlat, pt(i / segs), pt((i + 1) / segs), rad, { c: '#1e2022', g: 0.72 }, 5);
      }
    };
    addWire([23.85, p1Top - 1.40, 5.50], [33.10, 77.11, 8.50], 0.35, 0.010);
    addWire([23.95, p1Top - 1.95, 5.50], [33.10, 77.05, 8.10], 0.40, 0.009);
  }

  // ===========================================================================
  // 2. EAST-SIDE ALLEY RETAINING WALL & NE 45TH ST FRONTAGE WALL/FENCE
  // ===========================================================================
  const retH = (t: number): number => {
    if (t >= 29.94) return lerp(0.46, 0.15, clamp((t - 29.94) / (30.50 - 29.94), 0, 1));
    if (t >= 18.0) return lerp(0.63, 0.46, (t - 18.0) / (29.94 - 18.0));
    return lerp(0.62, 0.63, (t - -5.55) / (18.0 - -5.55));
  };
  const retTop = (t: number): number =>
    (t < 27.5 ? Math.max(yAlley(t, alleyEE(t)), yBaseAt(t)) : yAlley(t, alleyEE(t))) + retH(t);
  const RET_TH = 0.24;

  {
    const rts = range(-5.55, 30.50, 1.5, [
      ...slabT.filter(t => t > -5.55 && t < 30.50 && (t < 20.85 || t > 21.15)),
      18.0, 20.91, 21.09, 23.20, 29.94,
    ]);
    const nW = toN(0, -1, 0), nE = toN(0, 1, 0);
    for (let i = 0; i + 1 < rts.length; i++) {
      const ta = rts[i], tb = rts[i + 1], tm = (ta + tb) * 0.5;
      const ewa = alleyEE(ta), ewb = alleyEE(tb);
      const eea = ewa + RET_TH, eeb = ewb + RET_TH;
      const yta = retTop(ta), ytb = retTop(tb);
      const yaa = yAlley(ta, ewa), yab = yAlley(tb, ewb);
      const isNose = tm > 29.94;
      const isWhite = tm >= 18.0 && tm <= 29.94;
      const isWeep = Math.abs(tm - 21.0) < 0.08;
      const mv = 1.5 * Math.sin(tm * 0.4);
      const mossW: V3 = [Math.round(58 + mv), Math.round(58 + mv), Math.round(53 + mv)];
      const mossWLo: V3 = [Math.round(46 + mv), Math.round(46 + mv), Math.round(39 + mv)];
      const mossT: V3 = tm >= 23.2
        ? [102, 101, 92]
        : [Math.round(60 + mv), Math.round(61 + mv), Math.round(49 + mv)];
      const mossE: V3 = [Math.round(52 + mv), Math.round(53 + mv), Math.round(47 + mv)];

      // West (alley) face.
      if (isNose) {
        g.set(P('concrete'), CONC_NOSE);
        vQuad(ta, ewa, Y_SKIRT, yta, tb, ewb, Y_SKIRT, ytb, nW, ta, tb);
      } else if (isWhite) {
        if (isWeep) {
          // Small dark recessed rectangular weep hole (0.18 x 0.24 m) at base near t = 21.0.
          const wha = yaa + 0.24, whb = yab + 0.24, rec = 0.08;
          g.set(P('concrete'), WALL_WHITE);
          vQuad(ta, ewa, wha, yta, tb, ewb, whb, ytb, nW, ta, tb);
          vQuad(ta, ewa, Y_SKIRT, yaa - 0.02, tb, ewb, Y_SKIRT, yab - 0.02, nW, ta, tb);
          g.set(P('concrete'), [26, 24, 20]);
          vQuad(ta, ewa + rec, yaa - 0.02, wha, tb, ewb + rec, yab - 0.02, whb, nW, ta, tb);
          vQuad(ta, ewa, yaa - 0.02, wha, ta, ewa + rec, yaa - 0.02, wha, toN(1, 0, 0), 0, rec);
          vQuad(tb, ewb + rec, yab - 0.02, whb, tb, ewb, yab - 0.02, whb, toN(-1, 0, 0), 0, rec);
          gQuad(
            toV(ta, ewa, wha), toV(tb, ewb, whb), toV(tb, ewb + rec, whb), toV(ta, ewa + rec, wha),
            [0, -1, 0], [ta, 0], [tb, 0], [tb, rec], [ta, rec],
          );
        } else {
          // Subtle lower damp/board-form band on the painted cool off-white face.
          const yma = yaa + 0.14, ymb = yab + 0.14;
          g.set(P('concrete'), WALL_WHITE);
          vQuad(ta, ewa, yma, yta, tb, ewb, ymb, ytb, nW, ta, tb);
          g.set(P('concrete'), WALL_WHITE_LO);
          vQuad(ta, ewa, Y_SKIRT, yma, tb, ewb, Y_SKIRT, ymb, nW, ta, tb);
        }
      } else {
        const yma = yaa + 0.16, ymb = yab + 0.16;
        g.set(P('concrete'), mossW);
        vQuad(ta, ewa, yma, yta, tb, ewb, ymb, ytb, nW, ta, tb);
        g.set(P('concrete'), mossWLo);
        vQuad(ta, ewa, Y_SKIRT, yma, tb, ewb, Y_SKIRT, ymb, nW, ta, tb);
      }

      // Top face (unpainted dark mossy weathered concrete; gray on curb nose).
      g.set(P('concrete'), isNose ? CONC_NOSE : mossT);
      surfQuad(ta, ewa, yta, tb, ewb, ytb, tb, eeb, ytb, ta, eea, yta, true);

      // East (side-yard) face dropping vertically to Y_SKIRT = 68.0.
      g.set(P('concrete'), isNose ? CONC_NOSE : mossE);
      vQuad(tb, eeb, Y_SKIRT, ytb, ta, eea, Y_SKIRT, yta, nE, tb, ta);

      // Solid collider on west & east faces.
      cquadOut(toV(ta, ewa, Y_SKIRT), toV(tb, ewb, Y_SKIRT), toV(tb, ewb, ytb), toV(ta, ewa, yta), nW);
      cquadOut(toV(tb, eeb, Y_SKIRT), toV(ta, eea, Y_SKIRT), toV(ta, eea, yta), toV(tb, eeb, ytb), nE);
    }
    // Square vertical north end cap at t = -5.55 and south end cap at t = 30.50.
    const ewN = alleyEE(-5.55), ytN = retTop(-5.55);
    g.set(P('concrete'), [56, 56, 51]);
    vQuad(-5.55, ewN + RET_TH, Y_SKIRT, ytN, -5.55, ewN, Y_SKIRT, ytN, toN(-1, 0, 0), 0, RET_TH);
    cquadOut(toV(-5.55, ewN + RET_TH, Y_SKIRT), toV(-5.55, ewN, Y_SKIRT), toV(-5.55, ewN, ytN), toV(-5.55, ewN + RET_TH, ytN), toN(-1, 0, 0));

    const ewS = alleyEE(30.50), ytS = retTop(30.50);
    g.set(P('concrete'), CONC_NOSE);
    vQuad(30.50, ewS, Y_SKIRT, ytS, 30.50, ewS + RET_TH, Y_SKIRT, ytS, toN(1, 0, 0), 0, RET_TH);
    cquadOut(toV(30.50, ewS, Y_SKIRT), toV(30.50, ewS + RET_TH, Y_SKIRT), toV(30.50, ewS + RET_TH, ytS), toV(30.50, ewS, ytS), toN(1, 0, 0));
  }

  // --- NE 45th St frontage wall (t45(e) - 0.26 .. t45(e)) ---
  const W45_TH = 0.26;
  const yStubTop = retTop(29.94) - 0.02; // ~70.12 m, ~0.48 m above tSurf at e = 28.6..29.7
  const yMain45 = (e: number): number => lerp(70.10, 70.20, clamp((e - 31.85) / (55.80 - 31.85), 0, 1));
  const yEast45 = (e: number): number => lerp(69.85, 69.30, clamp((e - 55.80) / (61.25 - 55.80), 0, 1));

  const build45Wall = (pts: readonly [number, number][]) => {
    const nS = toN(1, 0.0155, 0), nN = toN(-1, -0.0155, 0);
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ea, ya] = pts[i], [eb, yb] = pts[i + 1];
      if (eb - ea < 1e-4) {
        // Vertical step-down face facing east.
        const ts = t45(ea), tn = ts - W45_TH;
        const ylo = Math.min(ya, yb), yhi = Math.max(ya, yb);
        g.set(P('concrete'), WALL_45);
        vQuad(ts, ea, ylo, yhi, tn, ea, ylo, yhi, toN(0, 1, 0), 0, W45_TH);
        cquadOut(toV(ts, ea, ylo), toV(tn, ea, ylo), toV(tn, ea, yhi), toV(ts, ea, yhi), toN(0, 1, 0));
        continue;
      }
      const tsa = t45(ea), tsb = t45(eb), tna = tsa - W45_TH, tnb = tsb - W45_TH;
      const yba = tSurf(tsa, ea) - 0.85, ybb = tSurf(tsb, eb) - 0.85;
      g.set(P('concrete'), WALL_45);
      vQuad(tsa, ea, yba, ya, tsb, eb, ybb, yb, nS, ea, eb);
      g.set(P('concrete'), WALL_45_TOP);
      vQuad(tnb, eb, ybb, yb, tna, ea, yba, ya, nN, eb, ea);
      surfQuad(tna, ea, ya, tsa, ea, ya, tsb, eb, yb, tnb, eb, yb, true);
      cquadOut(toV(tsa, ea, yba), toV(tsb, eb, ybb), toV(tsb, eb, yb), toV(tsa, ea, ya), nS);
      cquadOut(toV(tnb, eb, ybb), toV(tna, ea, yba), toV(tna, ea, ya), toV(tnb, eb, yb), nN);
    }
    // End caps.
    const [e0, y0] = pts[0], [e1, y1] = pts[pts.length - 1];
    const ts0 = t45(e0), ts1 = t45(e1);
    const yb0 = tSurf(ts0, e0) - 0.85, yb1 = tSurf(ts1, e1) - 0.85;
    g.set(P('concrete'), WALL_45);
    vQuad(ts0 - W45_TH, e0, yb0, y0, ts0, e0, yb0, y0, toN(0, -1, 0), 0, W45_TH);
    vQuad(ts1, e1, yb1, y1, ts1 - W45_TH, e1, yb1, y1, toN(0, 1, 0), 0, W45_TH);
    cquadOut(toV(ts0 - W45_TH, e0, yb0), toV(ts0, e0, yb0), toV(ts0, e0, y0), toV(ts0 - W45_TH, e0, y0), toN(0, -1, 0));
    cquadOut(toV(ts1, e1, yb1), toV(ts1 - W45_TH, e1, yb1), toV(ts1 - W45_TH, e1, y1), toV(ts1, e1, y1), toN(0, 1, 0));
  };

  // West stub (e = 28.60..30.20, 45 deg chamfered E end). Walkway gap 30.20..31.35 left open!
  build45Wall([
    [28.60, yStubTop],
    [29.72, yStubTop],
    [30.20, tSurf(t45(30.20), 30.20) + 0.04],
  ]);
  // East main wall (e = 31.35..61.25, 45 deg chamfered W end, 0.35 m step-down at e = 55.80).
  build45Wall([
    [31.35, tSurf(t45(31.35), 31.35) + 0.04],
    [31.85, yMain45(31.85)],
    [40.00, yMain45(40.00)],
    [48.00, yMain45(48.00)],
    [55.80, yMain45(55.80)],
    [55.80, yEast45(55.80)],
    [61.25, yEast45(61.25)],
  ]);

  // Black wrought-iron picket fence with ring/circle top frieze (e = 32.10..55.80, 1.05 m tall).
  {
    const e0 = 32.10, e1 = 55.80, fh = 1.05;
    const tf = (e: number) => t45(e) - 0.12;
    const iron: PO = { c: '#1c1e20', m: 0.45, g: 0.56 };
    const nBays = 12;
    for (let i = 0; i <= nBays; i++) {
      const e = lerp(e0, e1, i / nBays), yb = yMain45(e);
      k.box(0.045, fh + 0.04, 0.045, { p: [e, yb + fh * 0.5, tf(e)], ...iron });
    }
    for (const dy of [0.06, 0.87, 1.03]) {
      kBar(k, [e0, yMain45(e0) + dy, tf(e0)], [e1, yMain45(e1) + dy, tf(e1)], 0.030, 0.028, iron);
    }
    const buf = new MeshBuf(0);
    const L = Math.hypot(e1 - e0, tf(e1) - tf(e0));
    const uMax = L / 0.88;
    const rn: V3 = [-(tf(e1) - tf(e0)) / L, 0, (e1 - e0) / L];
    buf.quad(
      [e0, yMain45(e0), tf(e0)], [e1, yMain45(e1), tf(e1)],
      [e1, yMain45(e1) + fh, tf(e1)], [e0, yMain45(e0) + fh, tf(e0)],
      rn, [0, 0], [uMax, 0], [uMax, 1], [0, 1],
    );
    const rTex = ironRingFenceTex();
    const rMat = new THREE.MeshStandardMaterial({
      map: rTex,
      color: rTex ? 0xffffff : '#1c1e20',
      alphaTest: rTex ? 0.36 : 0,
      side: THREE.DoubleSide,
      roughness: 0.62,
      metalness: 0.35,
    });
    localGroup.add(finishMesh(buf.toGeo(), rMat, 'sae_alley_iron_ring', false, true));
    cwallL(tf(e0), e0, tf(e1), e1, yMain45(e0), yMain45(e0) + fh, yMain45(e1), yMain45(e1) + fh);
  }

  // ===========================================================================
  // 3. SUNKEN WEST SIDE-YARD (e = alleyEE + 0.24 .. 33.15 / 31.12)
  // ===========================================================================
  const retEast = (t: number) => alleyEE(t) + RET_TH;
  const Y_SVC = 70.30; // matches #2290 W2 service door threshold (t = 8.00..8.90)

  // Concrete walkway profile (e = 30.20..31.35, t = 9.80..29.91), level E-W.
  const yWalk = (t: number): number => {
    const base = Math.max(tSurf(t, 30.20), tSurf(t, 30.78), tSurf(t, 31.35));
    const endClr = lerp(0.032, 0.014, smoothstep(28.8, 29.91, t));
    const padBlend = 1 - smoothstep(9.80, 11.40, t);
    return Math.max(base + endClr, lerp(base + endClr, Y_SVC, padBlend));
  };

  // --- 3a. Concrete walkway (t = 9.80..29.91, e = 30.20..31.35) ---
  {
    const wts = range(9.80, 29.91, 1.25, [11.4, 21.0, 23.20, 28.95]);
    g.set(P('concrete'), CONC_WALK);
    const wys = surfGrid(wts, () => [30.20, 31.35], (t) => yWalk(t), { withCol: true, minClr: 0.012 });
    // East & west edge skirts (east edge forms the clean vertical drop into the window-well!).
    g.set(P('concrete'), CONC_PAD_D);
    for (let i = 0; i + 1 < wts.length; i++) {
      const ta = wts[i], tb = wts[i + 1];
      vQuad(tb, 31.35, 69.0, wys[i + 1][1], ta, 31.35, 69.0, wys[i][1], toN(0, 1, 0), tb, ta);
      vQuad(ta, 30.20, 69.2, wys[i][0], tb, 30.20, 69.2, wys[i + 1][0], toN(0, -1, 0), ta, tb);
    }
    const last = wts.length - 1;
    vQuad(29.91, 30.20, wys[last][0] - 0.15, wys[last][0], 29.91, 31.35, wys[last][1] - 0.15, wys[last][1], toN(1, 0, 0), 30.20, 31.35);
  }

  // --- 3b. South of white fence (t = 23.20..t45): mulch beds, rockery, timber curb, steps, plum tree ---
  const yMulchW = (t: number) => Math.max(
    tSurf(t, 28.60) + 0.06,
    lerp(70.28, yStubTop - 0.06, clamp((t - 23.20) / (29.70 - 23.20), 0, 1)),
  );
  {
    // West raised bare brown mulch bed (e = retEast..30.08), tapered below the 45th stub chamfer.
    const mts = range(23.20, 29.70, 1.1, [29.10]);
    g.set(P('gravelroof'), MULCH_BR);
    const mys = surfGrid(mts, t => [retEast(t) - 0.02, 29.70, 30.08], (t, e) => {
      let y = e > 29.71 ? lerp(yMulchW(t), yWalk(t) + 0.12, (e - 29.70) / 0.38) : yMulchW(t);
      if (t > 29.0 && e > 29.70) {
        const cham = lerp(yStubTop - 0.06, yWalk(29.70) + 0.04, clamp((e - 29.70) / 0.48, 0, 1));
        y = Math.min(y, lerp(y, cham, smoothstep(29.0, 29.70, t)));
      }
      return y;
    }, { withCol: true, minClr: 0.02 });
    for (let i = 0; i + 1 < mts.length; i++) {
      vQuad(mts[i + 1], 30.08, 69.2, mys[i + 1][2], mts[i], 30.08, 69.2, mys[i][2], toN(0, 1, 0), mts[i + 1], mts[i]);
    }
    const ml = mts.length - 1;
    vQuad(29.70, 29.70, 69.2, mys[ml][1], 29.70, 30.08, 69.2, mys[ml][2], toN(1, 0, 0), 29.70, 30.08);
    // Low rough-stone rockery edging (stops at t = 29.15, strictly west of e = 30.20).
    const Rr = new Rng(2994);
    const rockCols = ['#55514a', '#635e55', '#4b4841', '#6c665c'];
    for (let i = 0; i < 13; i++) {
      const rt = Math.min(29.15, lerp(23.40, 29.10, (i + 0.5) / 13) + Rr.r(-0.06, 0.06));
      const re = Math.min(30.04, 29.99 + Rr.r(-0.05, 0.05));
      const yb = yWalk(rt) - 0.04;
      const rh = clamp(yMulchW(rt) - yb + Rr.r(-0.02, 0.04), 0.16, 0.24);
      const sx = Rr.r(0.10, 0.13), sz = Rr.r(0.16, 0.22);
      k.add(new THREE.IcosahedronGeometry(1, 0), {
        p: [Math.min(re, 30.16 - sx), yb + rh * 0.48, rt],
        r: [Rr.r(-0.22, 0.22), Rr.r(-0.22, 0.22), Rr.r(-0.22, 0.22)],
        s: [sx, rh * 0.56, sz],
        c: Rr.pick(rockCols), g: 0.94,
      });
    }

    // East raised bare brown mulch bed (t = 23.20..26.20, e = 31.48..33.18).
    const yMulchE = (t: number) => lerp(70.20, 70.08, clamp((t - 23.20) / (29.65 - 23.20), 0, 1));
    g.set(P('gravelroof'), MULCH_BR);
    surfGrid([23.20, 24.70, 26.20], () => [31.48, 33.18], (t, e) => Math.max(yMulchE(t), tSurf(t, e) + 0.04), { withCol: true });
    // South-west corner continuation (t = 26.20..28.95, e = 31.48..32.00; leaves step notch 28.95..29.65).
    surfGrid([26.20, 27.60, 28.95], () => [31.48, 32.00], (t, e) => Math.max(yMulchE(t), tSurf(t, e) + 0.04), { withCol: true });

    // Wrap cleanly along Sigma Chi's south frontage (t = 26.20..t45(e)-0.22, e = 32.00..61.25; loggia recessed to 25.90).
    const addFrontStrip = (e0: number, e1: number, matLay: typeof LAYERS[number], colV: V3, yFn: (t: number, e: number) => number, steps: number, tNorth = 26.20) => {
      g.set(P(matLay), colV);
      for (let i = 0; i < steps; i++) {
        const ea = lerp(e0, e1, i / steps), eb = lerp(e0, e1, (i + 1) / steps);
        const tna = tNorth, tnb = tNorth;
        const tsa = t45(ea) - 0.22, tsb = t45(eb) - 0.22;
        const tma = (tna + tsa) * 0.5, tmb = (tnb + tsb) * 0.5;
        const y = (t: number, e: number) => Math.max(yFn(t, e), tSurf(t, e) + 0.03);
        surfQuad(tna, ea, y(tna, ea), tma, ea, y(tma, ea), tmb, eb, y(tmb, eb), tnb, eb, y(tnb, eb), true);
        surfQuad(tma, ea, y(tma, ea), tsa, ea, y(tsa, ea), tsb, eb, y(tsb, eb), tmb, eb, y(tmb, eb), true);
      }
    };
    // SW bay bare brown mulch (32.00..39.45).
    addFrontStrip(32.00, 39.45, 'gravelroof', MULCH_BR, (t, e) => lerp(70.14, yMain45(e) - 0.04, (t - 26.2) / 3.4), 4);
    // Center loggia terrace (39.45..47.45, meets recessed loggia at t = 25.90, below 70.30 F1 floor).
    addFrontStrip(39.45, 47.45, 'concrete', TERRACE_S, (_t, e) => yMain45(e) - 0.03, 4, 25.90);
    // SE sandstone bay mulch/dry lawn (47.45..55.80); e = 55.80..61.25 left as natural green 18th Ave lawn.
    addFrontStrip(47.45, 55.80, 'gravelroof', DRY_LAWN, (_t, e) => yMain45(e) - 0.04, 4);
    // Close the east-side skirt at the 55.80 step and north skirt of 54.5..55.8.
    g.set(P('concrete'), CONC_PAD_D);
    vQuad(t45(55.80) - 0.22, 55.80, 68.4, yMain45(55.80) - 0.04, 26.20, 55.80, 68.8, yMain45(55.80) - 0.04, toN(0, 1, 0), 0, 3.3);
    vQuad(26.20, 55.80, 68.8, yMain45(55.80) - 0.04, 26.20, 54.50, 68.8, yMain45(54.50) - 0.04, toN(-1, 0, 0), 54.5, 55.8);

    // 0.30 m dark weathered timber/railroad-tie curb along e = 31.35..31.51 (t = 23.22..28.95) + E return.
    g.set(P('concrete'), TIMBER_DK);
    const cts = [23.22, 25.1, 27.0, 28.95];
    for (let i = 0; i + 1 < cts.length; i++) {
      const ta = cts[i], tb = cts[i + 1];
      const ya = Math.max(yMulchE(ta) + 0.02, yWalk(ta) + 0.28);
      const yb = Math.max(yMulchE(tb) + 0.02, yWalk(tb) + 0.28);
      vQuad(ta, 31.35, 69.3, ya, tb, 31.35, 69.3, yb, toN(0, -1, 0), ta, tb);
      vQuad(tb, 31.51, 69.3, yb, ta, 31.51, 69.3, ya, toN(0, 1, 0), tb, ta);
      surfQuad(ta, 31.35, ya, tb, 31.35, yb, tb, 31.51, yb, ta, 31.51, ya, false);
    }
    const yRet = Math.max(yMulchE(28.95) + 0.02, yWalk(28.95) + 0.28);
    lbox(28.80, 28.96, 31.35, 32.02, 69.3, yRet);

    // 2 small low steps at t = 28.96..29.66, e = 31.35..32.00 (just W of iron fence).
    const ySw = yWalk(29.30), yBed = yMain45(32.00) - 0.04;
    const ys1 = lerp(ySw, yBed, 0.36), ys2 = lerp(ySw, yBed, 0.72);
    g.set(P('concrete'), CONC_PAD);
    lbox(28.96, 29.66, 31.35, 31.68, ySw - 0.30, ys1);
    lbox(28.96, 29.66, 31.68, 32.02, ySw - 0.30, ys2);
    vQuad(28.96, 32.00, ys2 - 0.1, yBed, 29.66, 32.00, ys2 - 0.1, yBed, toN(0, -1, 0), 28.96, 29.66);
    cquadUp(toV(28.96, 31.35, ySw), toV(29.66, 31.35, ySw), toV(29.66, 32.02, yBed), toV(28.96, 32.02, yBed));
  }

  // --- 3c. Off-white vertical-board flat-top wood fence & gate (t = 23.20, e = 28.58..33.15) ---
  {
    const tf = 23.20, yWg = yWalk(tf), yTop = yWg + 1.80;
    const addBoardSpan = (ea: number, eb: number, yBot: number, count: number) => {
      // Flush alternating board quads + [112,112,108] seam strips (no sunlit interior board side edges).
      const pitch = (eb - ea) / count, gap = 0.006;
      const tN = tf - 0.012, tS = tf + 0.018;
      const nS = toN(1, 0, 0), nN = toN(-1, 0, 0);
      for (let i = 0; i < count; i++) {
        const b0 = ea + i * pitch + (i === 0 ? 0 : gap * 0.5);
        const b1 = ea + (i + 1) * pitch - (i === count - 1 ? 0 : gap * 0.5);
        g.set(P('concrete'), i % 2 === 0 ? FENCE_W : FENCE_W_ALT);
        vQuad(tS, b0, yBot, yTop, tS, b1, yBot, yTop, nS, b0, b1);
        vQuad(tN, b1, yBot, yTop, tN, b0, yBot, yTop, nN, b1, b0);
        if (i + 1 < count) {
          const s0 = b1, s1 = b1 + gap;
          g.set(P('concrete'), [112, 112, 108]);
          vQuad(tS, s0, yBot, yTop, tS, s1, yBot, yTop, nS, s0, s1);
          vQuad(tN, s1, yBot, yTop, tN, s0, yBot, yTop, nN, s1, s0);
        }
      }
      g.set(P('concrete'), FENCE_W);
      surfQuad(tN, ea, yTop, tS, ea, yTop, tS, eb, yTop, tN, eb, yTop);
      vQuad(tN, ea, yBot, yTop, tS, ea, yBot, yTop, toN(0, -1, 0), 0, 0.03);
      vQuad(tS, eb, yBot, yTop, tN, eb, yBot, yTop, toN(0, 1, 0), 0, 0.03);
    };
    addBoardSpan(28.58, 30.18, yWg - 0.15, 11);   // west bay
    addBoardSpan(30.21, 31.34, yWg + 0.02, 8);    // single-leaf gate (1.15 m over walkway)
    addBoardSpan(31.37, 33.15, yWg - 0.15, 13);   // east bay

    // North face exposed 4x4 posts, top/bottom rails, and diagonal gate brace (top-E to bottom-W hinge).
    g.set(P('concrete'), FENCE_W_FRM);
    for (const pe of [28.63, 30.14, 31.41, 33.09]) {
      lbox(tf - 0.105, tf - 0.012, pe - 0.048, pe + 0.048, yWg - 0.25, yTop + 0.01);
    }
    for (const [ea, eb] of [[28.68, 30.09], [30.22, 31.33], [31.46, 33.04]] as const) {
      lbox(tf - 0.062, tf - 0.012, ea, eb, yTop - 0.14, yTop - 0.055);
      lbox(tf - 0.062, tf - 0.012, ea, eb, yWg + 0.18, yWg + 0.265);
    }
    // Gate vertical stiles + compression diagonal brace (top-east latch -> bottom-west hinge, per gb_01).
    lbox(tf - 0.058, tf - 0.012, 30.22, 30.30, yWg + 0.18, yTop - 0.055);
    lbox(tf - 0.058, tf - 0.012, 31.25, 31.33, yWg + 0.18, yTop - 0.055);
    kBar(k, [31.26, yTop - 0.12, tf - 0.036], [30.29, yWg + 0.24, tf - 0.036], 0.044, 0.080, { c: '#8e8e8a', g: 0.88 });

    // South face black hardware: 2 T-strap hinges (W) + latch/handle (E).
    const hw: PO = { c: '#1a1b1d', m: 0.42, g: 0.55 };
    for (const hy of [yWg + 0.28, yWg + 1.50]) {
      k.box(0.055, 0.16, 0.018, { p: [30.16, hy, tf + 0.025], ...hw });
      k.box(0.30, 0.048, 0.016, { p: [30.33, hy, tf + 0.025], ...hw });
    }
    k.box(0.055, 0.14, 0.022, { p: [31.30, yWg + 1.04, tf + 0.026], ...hw });
    k.box(0.11, 0.036, 0.026, { p: [31.35, yWg + 1.07, tf + 0.030], ...hw });

    cwallL(tf, 28.58, tf, 33.15, yWg - 0.35, yTop);
  }

  // --- 3d. Mid-south side-yard (t = 9.8..23.2): dirt/cobbles, mossy grass bank, window-well, pipe rail ---
  {
    // West dirt/gravel (20.5..23.2) and east dirt/gravel (21.0..23.2).
    g.set(P('gravelroof'), DIRT_GR);
    surfGrid([20.5, 21.85, 23.20], t => [retEast(t) - 0.02, 30.20], (t, e) => Math.max(tSurf(t, e) + 0.022, yWalk(t) - 0.01));
    const edy = surfGrid([21.0, 22.1, 23.20], () => [31.35, 33.15], (t, e) => Math.max(tSurf(t, e) + 0.025, yWalk(t)), { withCol: true });
    g.set(P('concrete'), CONC_PAD_D);
    vQuad(21.0, 33.15, 69.2, edy[0][1], 21.0, 31.35, 69.2, edy[0][0], toN(-1, 0, 0), 31.35, 33.15);

    // 6 loose weathered gray cobbles along t = 21.1..22.9 (matching gb_01).
    const Rc = new Rng(2122);
    for (const [ct, ce] of [[21.25, 29.85], [21.65, 30.02], [22.05, 29.75], [22.45, 30.00], [22.85, 29.92], [21.45, 31.58]] as const) {
      const cy = Math.max(tSurf(ct, ce), yWalk(ct)) + 0.02;
      k.add(new THREE.IcosahedronGeometry(1, 0), {
        p: [ce, cy + 0.04, ct],
        r: [Rc.r(0, 3), Rc.r(0, 3), Rc.r(0, 3)],
        s: [Rc.r(0.11, 0.17), Rc.r(0.07, 0.11), Rc.r(0.12, 0.19)],
        c: Rc.n() < 0.5 ? '#757066' : '#635f56', g: 0.94,
      });
    }

    // Narrow mossy green grass bank (t = 12.0..20.5, e = retEast..30.20); left out of BARE so Grass tufts grow through!
    g.set(P('gravelroof'), MOSS_TURF);
    surfGrid(range(12.0, 20.5, 1.4), t => [retEast(t) - 0.02, 29.38, 30.20], (t, e) => tSurf(t, e) + 0.016, { minClr: 0.012 });

    // Transition strip t = 9.8..12.0, e = retEast..30.20.
    g.set(P('concrete'), CONC_PAD_D);
    surfGrid([9.80, 10.90, 12.00], t => [retEast(t) - 0.02, 29.38, 30.20], (t, e) =>
      Math.max(tSurf(t, e) + 0.02, e > 30.1 ? yWalk(t) : tSurf(t, e) + 0.02));

    // Dark recessed-look basement window-well strip (t = 9.8..21.0, e = 31.35..33.15).
    g.set(P('gravelroof'), WELL_DARK);
    surfGrid(range(9.80, 21.0, 1.6), () => [31.35, 32.25, 33.15], (t, e) => tSurf(t, e) + 0.018, { minClr: 0.014 });
    // Low concrete curb lip along walkway edge (e = 31.35..31.46).
    g.set(P('concrete'), CONC_PAD_D);
    const lts = range(9.80, 21.0, 2.24);
    for (let i = 0; i + 1 < lts.length; i++) {
      const ta = lts[i], tb = lts[i + 1], ya = yWalk(ta) + 0.07, yb = yWalk(tb) + 0.07;
      surfQuad(ta, 31.35, ya, tb, 31.35, yb, tb, 31.46, yb, ta, 31.46, ya);
      vQuad(ta, 31.35, ya - 0.08, ya, tb, 31.35, yb - 0.08, yb, toN(0, -1, 0), ta, tb);
      vQuad(tb, 31.46, 69.2, yb, ta, 31.46, 69.2, ya, toN(0, 1, 0), tb, ta);
    }

    // Black 2-rail steel pipe railing (0.95 m tall, t = 9.8..21.0, 6 posts + south return at 21.0).
    const pipe: PO = { c: '#222326', m: 0.42, g: 0.58 };
    const re = 31.39, rh = 0.95;
    const postTs = Array.from({ length: 6 }, (_, i) => lerp(9.80, 21.00, i / 5));
    for (const pt of postTs) {
      const yb = yWalk(pt);
      k.cyl(0.021, 0.021, rh + 0.06, { p: [re, yb + rh * 0.5 - 0.01, pt], ...pipe }, 6);
    }
    for (let i = 0; i + 1 < postTs.length; i++) {
      const ta = postTs[i], tb = postTs[i + 1], ya = yWalk(ta), yb = yWalk(tb);
      kPipe(k, [re, ya + rh, ta], [re, yb + rh, tb], 0.020, pipe, 6);
      kPipe(k, [re, ya + 0.50, ta], [re, yb + 0.50, tb], 0.018, pipe, 6);
      cwallL(ta, re, tb, re, ya - 0.4, ya + rh, yb - 0.4, yb + rh);
    }
    // South return at t = 21.0 to W3 wall (e = 33.15).
    const y21 = yWalk(21.0);
    k.cyl(0.021, 0.021, rh + 0.06, { p: [33.08, y21 + rh * 0.5 - 0.01, 21.0], ...pipe }, 6);
    kPipe(k, [re, y21 + rh, 21.0], [33.12, y21 + rh, 21.0], 0.020, pipe, 6);
    kPipe(k, [re, y21 + 0.50, 21.0], [33.12, y21 + 0.50, 21.0], 0.018, pipe, 6);
    cwallL(21.0, re, 21.0, 33.15, y21 - 0.4, y21 + rh);
  }

  // --- 3e. Sunken concrete service-door pad (t = 3.55..9.80) + gray round trash can ---
  // Note: tSurf <= 70.27 across e = 30.35..33.15 (so pad stays flat at Y_SVC = 70.30 matching W2 door!),
  // while e = 28.55..30.35 slopes up smoothly with the blurred lidar DTM to avoid terrain poke-through.
  {
    const sts = range(3.55, 9.80, 1.05);
    g.set(P('concrete'), CONC_PAD);
    surfGrid(
      sts,
      t => [retEast(t) - 0.02, 29.10, 29.65, 30.35, 31.35, 32.25, 33.15],
      (t, e) => (e >= 30.34 ? Math.max(Y_SVC, tSurf(t, e) + 0.015) : Math.max(Y_SVC, tSurf(t, e) + 0.025)),
      { withCol: true, minClr: 0.012 },
    );
    // South drop skirt into the window-well at t = 9.80 (e = 31.35..33.15).
    g.set(P('concrete'), CONC_PAD_D);
    vQuad(9.80, 31.35, 69.2, Y_SVC, 9.80, 33.15, 69.2, Y_SVC, toN(1, 0, 0), 31.35, 33.15);

    // 1 gray round plastic utility trash can at (4.8, 32.65), ~0.55 m dia x 0.70 m tall.
    const ty = Y_SVC;
    k.cyl(0.275, 0.225, 0.66, { p: [32.65, ty + 0.33, 4.80], c: '#5b6062', g: 0.78 }, 12);
    k.cyl(0.295, 0.285, 0.055, { p: [32.65, ty + 0.67, 4.80], c: '#4f5456', g: 0.76 }, 12);
    k.cyl(0.245, 0.245, 0.02, { p: [32.65, ty + 0.692, 4.80], c: '#1b1d1e', g: 0.96 }, 10);
  }

  // --- 3f. NW sunken well & 12-step concrete stairs (t = -5.55..3.55, e = retEast..31.12) ---
  {
    const tS0 = -5.55, tS1 = -0.75, nSteps = 12;
    const eSW = 28.53, eSE = 29.65;
    const dt = (tS1 - tS0) / nSteps;
    let yTop = Math.max(yWedge(tS0, eSW), tSurf(tS0, eSW) + 0.04);
    let yBot = Math.max(Y_SVC, tSurf(tS1, eSW) + 0.04);
    // Lift uniformly if any tread corner/interior would come within 0.03 m of tSurf.
    let minDef = 0;
    for (let i = 0; i < nSteps; i++) {
      const ta = tS0 + i * dt, tb = ta + dt;
      const yt = lerp(yTop, yBot, i / nSteps);
      for (let s = 0; s <= 4; s++) for (let q = 0; q <= 4; q++) {
        const need = tSurf(lerp(ta, tb, s / 4), lerp(eSW, eSE, q / 4)) + 0.03;
        if (need - yt > minDef) minDef = need - yt;
      }
    }
    if (minDef > 0) { yTop += minDef; yBot += minDef; }

    for (let i = 0; i < nSteps; i++) {
      const ta = tS0 + i * dt, tb = ta + dt;
      const yt = lerp(yTop, yBot, i / nSteps);
      const yb = Math.min(tSurf(tb, eSE), tSurf(ta, eSE)) - 0.55;
      g.set(P('concrete'), i % 2 === 0 ? CONC_WALK : CONC_PAD);
      lbox(ta, tb + 0.005, eSW, eSE, yb, yt);
    }
    // Smooth +Y walkable collider ramp (angle ~17 deg, well under 42 deg).
    cquadUp(toV(tS0, eSW, yTop), toV(tS1, eSW, yBot), toV(tS1, eSE, yBot), toV(tS0, eSE, yTop));

    // Smooth sloped concrete transition landing (t = -0.75..0.55, e = retEast..29.65) + lower well floor.
    const tL1 = 0.55;
    const yWell = (t: number, e: number) => Math.max(Y_SVC, tSurf(t, e) + 0.024);
    g.set(P('concrete'), CONC_PAD);
    const lnd = surfGrid([tS1, -0.10, tL1], t => [retEast(t) - 0.02, eSE], (t, e) => {
      const f = (t - tS1) / (tL1 - tS1);
      return Math.max(lerp(yBot, yWell(tL1, e), f), yWell(t, e));
    }, { withCol: true, minClr: 0.015 });
    g.set(P('concrete'), CONC_PAD_D);
    vQuad(-0.10, eSE, 69.8, lnd[1][1], tS1, eSE, 69.8, lnd[0][1], toN(0, 1, 0), -0.10, tS1);
    vQuad(tL1, eSE, 69.8, lnd[2][1], -0.10, eSE, 69.8, lnd[1][1], toN(0, 1, 0), tL1, -0.10);

    // Lower well floor (t = 0.55..3.55, e = retEast..31.12) joining the service pad.
    g.set(P('concrete'), CONC_PAD);
    surfGrid([tL1, 1.55, 2.55, 3.55], t => [retEast(t) - 0.02, eSE, 30.35, 31.12], yWell, { withCol: true, minClr: 0.012 });

    // East half of NW sunken well (t = -5.43..0.55, e = 29.65..31.12): dark damp concrete hugging tSurf.
    g.set(P('concrete'), CONC_WELL);
    surfGrid(range(-5.43, tL1, 1.0), () => [eSE, 30.38, 31.12], (t, e) => tSurf(t, e) + 0.018, { minClr: 0.012 });

    // Vertical north-end concrete retaining wall (t = -5.67..-5.43, e = 29.65..31.12, low curb lip above wedge).
    const yNwW = Math.max(yWedge(-5.55, eSE) + 0.08, yTop);
    const yNwE = yWedge(-5.55, 31.12) + 0.16;
    g.set(P('concrete'), [94, 93, 86]);
    vQuad(-5.43, eSE, Y_SKIRT, yNwW, -5.43, 31.12, Y_SKIRT, yNwE, toN(1, 0, 0), eSE, 31.12);
    vQuad(-5.67, 31.12, Y_SKIRT, yNwE, -5.67, eSE, Y_SKIRT, yNwW, toN(-1, 0, 0), 31.12, eSE);
    surfQuad(-5.67, eSE, yNwW, -5.43, eSE, yNwW, -5.43, 31.12, yNwE, -5.67, 31.12, yNwE, true);
    vQuad(-5.67, eSE, Y_SKIRT, yNwW, -5.43, eSE, Y_SKIRT, yNwW, toN(0, -1, 0), 0, 0.24);
    cwallL(-5.55, eSE, -5.55, 31.12, Y_SKIRT, yNwW, Y_SKIRT, yNwE);

    // Black/dark-rusty 2-rail steel pipe guardrail (0.95 m tall): E-W on wall, 90 deg south down stair E edge.
    const rPipe: PO = { c: '#2d2420', m: 0.42, g: 0.62 };
    const gh = 0.95, re = eSE - 0.02;
    k.cyl(0.022, 0.022, gh + 0.08, { p: [31.07, yNwE + gh * 0.5 - 0.02, -5.55], ...rPipe }, 6);
    k.cyl(0.022, 0.022, gh + 0.08, { p: [re, yNwW + gh * 0.5 - 0.02, -5.55], ...rPipe }, 6);
    kPipe(k, [re, yNwW + gh, -5.55], [31.10, yNwE + gh, -5.55], 0.021, rPipe, 6);
    kPipe(k, [re, yNwW + 0.48, -5.55], [31.10, yNwE + 0.48, -5.55], 0.018, rPipe, 6);
    cwallL(-5.55, re, -5.55, 31.12, yNwW - 0.1, yNwW + gh, yNwE - 0.1, yNwE + gh);

    // Sloping N-S 2-rail handrail down the east side of the stairs.
    for (const f of [0.33, 0.67, 1.0]) {
      const pt = lerp(tS0, tS1, f), pyTop = lerp(yNwW, yBot, f) + gh, pyBot = lerp(yTop, yBot, f) - 0.12;
      k.cyl(0.022, 0.022, pyTop - pyBot, { p: [re, (pyTop + pyBot) * 0.5, pt], ...rPipe }, 6);
    }
    kPipe(k, [re, yNwW + gh, tS0], [re, yBot + gh, tS1], 0.021, rPipe, 6);
    kPipe(k, [re, yNwW + 0.48, tS0], [re, yBot + 0.48, tS1], 0.018, rPipe, 6);
    cwallL(tS0, re, tS1, re, yTop - 0.5, yNwW + gh, yBot - 0.5, yBot + gh);
  }

  // ===========================================================================
  // 4. SIGMA CHI NORTH PARKING LOT (t = -18.25..-5.70, e = 28.27..57.6)
  // ===========================================================================
  // --- 4a. Faded white diagonal stall stripes (1 merged extra mesh: sc_parking_stripes, 14 stripes) ---
  {
    const sBuf = new MeshBuf(4);
    const sc = new THREE.Color('#a8a69e');
    const addStripe = (t0: number, e0: number, t1: number, e1: number, alpha: number) => {
      const dt = t1 - t0, de = e1 - e0, L = Math.hypot(dt, de);
      const hw = 0.052;
      const nt = (-de / L) * hw, ne = (dt / L) * hw;
      const segs = Math.max(4, Math.ceil(L / 0.55));
      const col4 = [sc.r, sc.g, sc.b, alpha] as const;
      const yAt = (t: number, e: number) =>
        Math.max(tSurf(t, e), t >= -8.5 && t <= -5.55 && e <= 31.12 ? yWedge(t, e) : -Infinity) + 0.032;
      for (let i = 0; i < segs; i++) {
        const fa = i / segs, fb = (i + 1) / segs;
        const ta = lerp(t0, t1, fa), ea = lerp(e0, e1, fa);
        const tb = lerp(t0, t1, fb), eb = lerp(e0, e1, fb);
        const tm = (ta + tb) * 0.5, em = (ea + eb) * 0.5;
        let ya0 = yAt(ta - nt, ea - ne), ya1 = yAt(ta + nt, ea + ne);
        let yb0 = yAt(tb - nt, eb - ne), yb1 = yAt(tb + nt, eb + ne);
        const midDef = yAt(tm, em) - 0.25 * (ya0 + ya1 + yb0 + yb1);
        if (midDef > 0) { ya0 += midDef; ya1 += midDef; yb0 += midDef; yb1 += midDef; }
        const p0: V3 = [ea - ne, ya0, ta - nt], p1: V3 = [ea + ne, ya1, ta + nt];
        const p2: V3 = [eb + ne, yb1, tb + nt], p3: V3 = [eb - ne, yb0, tb - nt];
        const n = triNormal(p0, p1, p2, [0, 1, 0]) ?? [0, 1, 0];
        sBuf.quad(p0, p1, p2, p3, n, [0, fa], [1, fa], [1, fb], [0, fb], col4);
      }
    };
    // 8 north-row stripes (7 full nose-NE ~45 deg stalls + short 8th at east hedge; unstriped NW corner).
    // NE heads shifted -0.29 m in e at fenceT + 0.30 to stay on the exact 45 deg line from (fenceT(e), e).
    for (const eh of [34.7, 38.2, 41.7, 45.3, 48.9, 52.5, 56.0]) {
      const th = fenceT(eh) + 0.30, es = eh - 0.29;
      addStripe(th, es, th + 3.5, es - 3.4, 0.30);
    }
    addStripe(-16.4, 57.50, -14.7, 55.85, 0.30);

    // 6 very faint south-row NW-to-SE stripes centered between/flanking the 6 nose-SE wheel stops.
    const southStripes: readonly [number, number, number, number][] = [
      [-6.00, 32.60, -9.10, 29.50],
      [-6.00, 35.60, -9.10, 32.50],
      [-6.80, 37.90, -9.70, 35.00],
      [-7.45, 40.50, -10.20, 37.75],
      [-6.00, 48.60, -9.10, 45.50],
      [-6.00, 51.60, -9.10, 48.50],
    ];
    for (const [ta, ea, tb, eb] of southStripes) addStripe(ta, ea, tb, eb, 0.12);

    const sMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      roughness: 0.92,
      metalness: 0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    localGroup.add(finishMesh(sBuf.toGeo(), sMat, 'sc_parking_stripes', false, true));
  }

  // --- 4b. 6 angled weathered-yellow concrete wheel stops (1.80 x 0.18 x 0.12 m, SW-to-NE 45 deg) ---
  // Note: stop 4 nudged 0.15 m N from (-7.9, 41.7) to (-8.05, 41.7) so its SW corner clears the north porch (t = -7.30).
  {
    const stops: readonly [number, number][] = [
      [-6.90, 33.20], [-6.90, 36.20], [-7.90, 38.40],
      [-8.05, 41.70], [-6.90, 49.20], [-6.90, 52.20],
    ];
    const s2 = Math.SQRT1_2;
    const at = -s2, ae = s2; // SW -> NE axis
    const nt = s2, ne = s2;  // perpendicular SE
    const hl = 0.90, hwb = 0.09, hwt = 0.055, h = 0.12;
    for (const [tc, ec] of stops) {
      const endY = (s: number) => {
        const pt = tc + at * s, pe = ec + ae * s;
        const y0 = tSurf(pt - nt * hwb, pe - ne * hwb);
        const y1 = tSurf(pt + nt * hwb, pe + ne * hwb);
        const ym = tSurf(pt, pe);
        return { lo: Math.min(y0, y1, ym) - 0.08, hi: ym + h };
      };
      const A = endY(-hl), B = endY(hl), M = endY(0);
      const midBoost = Math.max(0, M.hi - 0.5 * (A.hi + B.hi) - 0.025);
      const yta = A.hi + midBoost, ytb = B.hi + midBoost;
      const yba = Math.min(A.lo, M.lo), ybb = Math.min(B.lo, M.lo);
      const p = (s: number, q: number, y: number): V3 => toV(tc + at * s + nt * q, ec + ae * s + ne * q, y);
      const b00 = p(-hl, -hwb, yba), b01 = p(-hl, hwb, yba), b11 = p(hl, hwb, ybb), b10 = p(hl, -hwb, ybb);
      const t00 = p(-hl, -hwt, yta), t01 = p(-hl, hwt, yta), t11 = p(hl, hwt, ytb), t10 = p(hl, -hwt, ytb);
      g.set(P('concrete'), STOP_YEL);
      gQuad(t00, t01, t11, t10, [0, 1, 0], [0, 0], [0, 0.11], [1.8, 0.11], [1.8, 0]);
      g.set(P('concrete'), STOP_YEL_D);
      gQuad(b01, b11, t11, t01, toN(nt, ne, 0.25), [0, 0], [1.8, 0], [1.8, 0.15], [0, 0.15]);
      gQuad(b10, b00, t00, t10, toN(-nt, -ne, 0.25), [0, 0], [1.8, 0], [1.8, 0.15], [0, 0.15]);
      gQuad(b00, b01, t01, t00, toN(-at, -ae, 0), [0, 0], [0.18, 0], [0.14, 0.15], [0.04, 0.15]);
      gQuad(b11, b10, t10, t11, toN(at, ae, 0), [0, 0], [0.18, 0], [0.14, 0.15], [0.04, 0.15]);
    }
  }

  // --- 4c. 7' HBF warm honey-amber horizontal cedar fence (4 stepped sections) + N-S return ---
  const cedarBuf = new MeshBuf(3);
  const cFresh = [1, 1, 1] as const;
  const cWeathCol = new THREE.Color('#9e9086');
  const cWeath = [cWeathCol.r, cWeathCol.g, cWeathCol.b] as const;
  const hbfSecs: readonly [number, number, number][] = [
    [28.30, 40.00, 75.05],
    [40.00, 49.00, 74.55],
    [49.00, 55.00, 74.05],
    [55.00, 57.60, 73.65],
  ];
  {
    g.set(P('concrete'), CEDAR_POST);
    for (const [ea, eb, yTop] of hbfSecs) {
      const ta = fenceT(ea) - 0.02, tb = fenceT(eb) - 0.02;
      const yba = tSurf(ta, ea) - 0.32, ybb = tSurf(tb, eb) - 0.32;
      addFencePanel(cedarBuf, ta, ea, tb, eb, yba, ybb, yTop, yTop, 0.04, 2.4, 2.1, ea - 28.30, yTop, cFresh);
      cwallL(ta, ea, tb, eb, yba, yTop, ybb, yTop);
      // Exposed 4x4 posts on the north (Lavender) side every ~2.4 m.
      const np = Math.max(1, Math.round((eb - ea) / 2.4));
      const eStart = ea === 28.30 ? ea + 0.10 : ea + 0.05;
      for (let i = 0; i <= np; i++) {
        const pe = lerp(eStart, eb - 0.05, i / np), pt = fenceT(pe) - 0.09;
        lbox(pt - 0.048, pt + 0.048, pe - 0.048, pe + 0.048, tSurf(pt, pe) - 0.25, yTop - 0.01);
      }
    }
  }

  // --- 4d. Continuous brown timber bumper rail + short black steel bollards ---
  {
    const bollardEs = [28.30, 31.25, 34.20, 37.15, 40.10, 43.05, 46.00, 48.95, 51.90, 54.85, 57.40];
    // Timber bumper rail (0.22 m tall at y_g + 0.45..0.67, centered at fenceT + 0.16).
    g.set(P('concrete'), BUMPER_BR);
    const nS = toN(1, 0, 0), nN = toN(-1, 0, 0);
    for (let i = 0; i + 1 < bollardEs.length; i++) {
      const ea = i === 0 ? 28.36 : bollardEs[i], eb = bollardEs[i + 1];
      const ta = fenceT(ea) + 0.16, tb = fenceT(eb) + 0.16;
      const ya = tSurf(ta, ea), yb = tSurf(tb, eb);
      const hd = 0.045;
      vQuad(ta + hd, ea, ya + 0.45, ya + 0.67, tb + hd, eb, yb + 0.45, yb + 0.67, nS, ea, eb);
      vQuad(tb - hd, eb, yb + 0.45, yb + 0.67, ta - hd, ea, ya + 0.45, ya + 0.67, nN, eb, ea);
      surfQuad(ta - hd, ea, ya + 0.67, ta + hd, ea, ya + 0.67, tb + hd, eb, yb + 0.67, tb - hd, eb, yb + 0.67);
      gQuad(
        toV(ta - hd, ea, ya + 0.45), toV(ta + hd, ea, ya + 0.45),
        toV(tb + hd, eb, yb + 0.45), toV(tb - hd, eb, yb + 0.45),
        [0, -1, 0], [ea, 0], [ea, 0.09], [eb, 0.09], [eb, 0],
      );
      cwallL(ta + 0.11, i === 0 ? 28.24 : ea, tb + 0.11, eb, ya - 0.25, ya + 0.72, yb - 0.25, yb + 0.72);
    }
    // End caps on bumper rail.
    const tW = fenceT(28.36) + 0.16, yW = tSurf(tW, 28.36);
    const tE = fenceT(57.40) + 0.16, yE = tSurf(tE, 57.40);
    vQuad(tW - 0.045, 28.36, yW + 0.45, yW + 0.67, tW + 0.045, 28.36, yW + 0.45, yW + 0.67, toN(0, -1, 0), 0, 0.09);
    vQuad(tE + 0.045, 57.40, yE + 0.45, yE + 0.67, tE - 0.045, 57.40, yE + 0.45, yE + 0.67, toN(0, 1, 0), 0, 0.09);

    // 11 short black steel bollards (0.70 m tall, r = 0.065), starting with corner bollard at (-18.08, 28.30).
    for (let i = 0; i < bollardEs.length; i++) {
      const be = bollardEs[i];
      const bt = i === 0 ? -18.08 : fenceT(be) + 0.23;
      const by = tSurf(bt, be);
      k.cyl(0.065, 0.065, 0.84, { p: [be, by + 0.28, bt], c: '#1b1d1f', m: 0.45, g: 0.52 }, 8);
      k.cyl(0.135, 0.145, 0.12, { p: [be, by - 0.02, bt], c: '#96938a', g: 0.94 }, 8);
      if (i > 0) {
        // 2 small silver bolt heads on the south face.
        k.box(0.022, 0.022, 0.018, { p: [be - 0.028, by + 0.56, bt + 0.062], c: '#b2b6ba', m: 0.6, g: 0.45 });
        k.box(0.022, 0.022, 0.018, { p: [be + 0.028, by + 0.56, bt + 0.062], c: '#b2b6ba', m: 0.6, g: 0.45 });
      }
    }
  }

  // --- 4e. 2 generic signs on the cedar fence (1 merged atlas mesh) ---
  {
    const sgBuf = new MeshBuf(0);
    const addSign = (ec: number, dy: number, sw: number, sh: number, u0: number, u1: number) => {
      const e0 = ec - sw * 0.5, e1 = ec + sw * 0.5;
      const t0 = fenceT(e0) + 0.028, t1 = fenceT(e1) + 0.028;
      const yc = tSurf(fenceT(ec), ec) + dy;
      sgBuf.quad(
        [e0, yc - sh * 0.5, t0], [e1, yc - sh * 0.5, t1],
        [e1, yc + sh * 0.5, t1], [e0, yc + sh * 0.5, t0],
        [0, 0, 1], [u0, 0], [u1, 0], [u1, 1], [u0, 1],
      );
      k.box(sw, sh, 0.012, { p: [ec, yc, fenceT(ec) + 0.014], c: '#8d8f8b', g: 0.86 });
    };
    addSign(31.2, 1.35, 0.50, 0.60, 0.0, 0.5);
    addSign(37.5, 1.65, 0.55, 0.40, 0.5, 1.0);
    const sgTex = lotSignsTex();
    const sgMat = new THREE.MeshStandardMaterial({
      map: sgTex,
      color: sgTex ? 0xffffff : '#9c9d98',
      roughness: 0.88,
      metalness: 0,
    });
    localGroup.add(finishMesh(sgBuf.toGeo(), sgMat, 'sae_alley_signs', false, true));
  }

  // --- 4f. East boundary pedestrian 4-rail gate (t = -16.0..-14.6, e = 57.65) ---
  {
    const ge = 57.65, t0 = -16.0, t1 = -14.6;
    const yg = Math.max(tSurf(t0, ge), tSurf(t1, ge));
    g.set(P('concrete'), CONC_PAD);
    lbox(t0, t1, ge - 0.16, ge + 0.24, yg - 0.35, yg + 0.08);
    const gm: PO = { c: '#292927', m: 0.35, g: 0.64 };
    for (const pt of [t0 + 0.04, (t0 + t1) * 0.5, t1 - 0.04]) {
      const w = Math.abs(pt - (t0 + t1) * 0.5) < 0.1 ? 0.036 : 0.06;
      k.box(w, 1.18, w, { p: [ge, yg + 0.54, pt], ...gm });
    }
    for (const dy of [0.22, 0.50, 0.78, 1.06]) {
      k.box(0.032, 0.048, t1 - t0 - 0.04, { p: [ge, yg + dy, (t0 + t1) * 0.5], ...gm });
    }
    cwallL(t0, ge, t1, ge, yg - 0.3, yg + 1.12);
  }

  // ===========================================================================
  // 5. LAVENDER (#4167) ALLEY EDGE (t = -18.2..-42.1)
  // ===========================================================================
  const picketBuf = new MeshBuf(0);
  const addPicketRun = (t0: number, e0: number, t1: number, e1: number, yb0: number, yb1: number, h: number, midPost = false) => {
    const L = Math.hypot(t1 - t0, e1 - e0);
    const iron: PO = { c: '#1c1e20', m: 0.42, g: 0.58 };
    const pts = midPost ? [0, 0.5, 1] : [0, 1];
    for (const f of pts) {
      const pt = lerp(t0, t1, f), pe = lerp(e0, e1, f), py = lerp(yb0, yb1, f);
      k.box(0.05, h + 0.08, 0.05, { p: [pe, py + h * 0.5 - 0.02, pt], ...iron });
    }
    kBar(k, [e0, yb0 + h - 0.02, t0], [e1, yb1 + h - 0.02, t1], 0.032, 0.032, iron);
    kBar(k, [e0, yb0 + 0.06, t0], [e1, yb1 + 0.06, t1], 0.030, 0.028, iron);
    const ne = -(t1 - t0) / L, nt = (e1 - e0) / L;
    picketBuf.quad(
      [e0, yb0, t0], [e1, yb1, t1], [e1, yb1 + h, t1], [e0, yb0 + h, t0],
      [ne, 0, nt], [0, 0], [L / 0.80, 0], [L / 0.80, 1], [0, 1],
    );
    cwallL(t0, e0, t1, e1, yb0 - 0.25, yb0 + h, yb1 - 0.25, yb1 + h);
  };

  {
    // 5a. Short weathered-brown N-S cedar return (t = -18.22..-19.40, e = 28.30, 1.9 m tall on 0.15 m curb).
    const yRetBase = Math.max(yAlley(-18.8, alleyEE(-18.8)), tSurf(-18.8, 28.32));
    const yRetTop = 75.05; // matches 7' HBF section 1 (~1.90 m above 73.15)
    g.set(P('concrete'), CONC_LAV);
    lbox(-19.42, -18.22, 28.28, 28.44, yRetBase - 0.30, yRetBase + 0.15);
    // 0.25 m fresher honey-amber corner strip + weathered brown body (matching gb_07).
    addFencePanel(cedarBuf, -18.22, 28.33, -18.47, 28.33, yRetBase + 0.12, yRetBase + 0.12, yRetTop, yRetTop, 0.04, 2.4, 2.1, 0, yRetTop, cFresh);
    addFencePanel(cedarBuf, -18.47, 28.33, -19.40, 28.33, yRetBase + 0.12, yRetBase + 0.12, yRetTop, yRetTop, 0.04, 2.4, 2.1, 0.25, yRetTop, cWeath);
    g.set(P('concrete'), CEDAR_POST);
    lbox(-19.40, -19.31, 28.35, 28.44, yRetBase - 0.1, yRetTop);
    cwallL(-19.40, 28.33, -18.22, 28.33, yRetBase - 0.3, yRetTop);

    // Recess pad (t = -18.22..-21.12, e = alleyEE..29.30) + narrow gravel strip beside garage curb.
    g.set(P('concrete'), CONC_WALK);
    surfGrid([-21.12, -19.70, -18.22], t => [alleyEE(t) - 0.02, 29.30], (t, e) =>
      Math.max(tSurf(t, e) + 0.018, e < 28.35 ? yAlley(t, alleyEE(t)) - 0.002 : tSurf(t, e) + 0.018));

    // 5b. Recessed black picket fence/gate (t = -19.40..-21.10, e = 29.25) + short closure to cedar return.
    const yG0 = tSurf(-19.40, 29.25) + 0.02, yG1 = tSurf(-21.10, 29.25) + 0.02;
    addPicketRun(-19.40, 29.25, -21.10, 29.25, yG0, yG1, 1.80, true);
    addPicketRun(-19.40, 28.35, -19.40, 29.25, yRetBase + 0.02, yG0, 1.80, false);
    // Small gray latch/lockbox on the gate.
    k.box(0.08, 0.16, 0.11, { p: [29.22, yG0 + 1.02, -20.18], c: '#7a7e82', m: 0.45, g: 0.55 });

    // 1 bright-green wheeled compost cart on the pad at (-20.1, 28.75).
    const cy = tSurf(-20.10, 28.75) + 0.02;
    const ry = 0.14;
    k.box(0.56, 0.84, 0.60, { p: [28.75, cy + 0.46, -20.10], r: [0, ry, 0], c: '#21562f', g: 0.72 });
    k.box(0.62, 0.09, 0.66, { p: [28.75, cy + 0.91, -20.10], r: [0, ry, 0], c: '#276437', g: 0.68 });
    k.box(0.04, 0.04, 0.56, { p: [29.06, cy + 0.89, -20.14], r: [0, ry, 0], c: '#1e2022', g: 0.75 });
    for (const sz of [-0.26, 0.26]) {
      k.cyl(0.10, 0.10, 0.05, { p: [29.01, cy + 0.10, -20.10 + sz], r: [Math.PI * 0.5, 0, 0], c: '#1c1e20', g: 0.82 }, 8);
    }

    // 5c. Concrete-framed single-car garage door overlay (t = -21.10..-25.20, flush just W of b[4167]).
    const tGS = -21.12, tGN = -25.20, tGC = -23.20;
    const yGB = Math.max(tSurf(tGC, lavWestE(tGC)), tSurf(tGS, lavWestE(tGS))) + 0.01;
    const yGTop = yGB + 2.72;
    const dS = -21.825, dN = -24.575, dH = 2.15; // 2.75 x 2.15 m door
    const wallBox = (ta: number, tb: number, offW: number, offE: number, y0: number, y1: number) => {
      // ta < tb (north to south); offW/offE are offsets relative to lavWestE(t) (negative = west).
      const tm = (ta + tb) * 0.5, em = lavWestE(tm) + (offW + offE) * 0.5;
      const [wx, wz] = toW(tm, em);
      const dt = tb - ta, de = lavWestE(tb) - lavWestE(ta), L = Math.hypot(dt, de);
      const [ux, , uz] = toN(dt, de, 0);
      g.box(wx, y0, wz, L, y1 - y0, offE - offW, ux, uz, true);
    };
    g.set(P('concrete'), CONC_LAV);
    wallBox(tGN, dN - 0.12, -0.18, 0.02, yGB - 0.25, yGTop);            // north pier
    wallBox(dS + 0.12, tGS, -0.18, 0.02, yGB - 0.25, yGTop);            // south pier
    wallBox(dN - 0.12, dS + 0.12, -0.18, 0.02, yGB + dH + 0.12, yGTop); // header
    // Slate-blue-gray steel frame (#5b6671, 0.15 m wide) + ribbed white sectional door (#c2c4c2).
    const gRot = Math.atan2(lavWestE(tGS) - lavWestE(tGN), tGS - tGN);
    const kWall = (tm: number, off: number, ym: number, wE: number, hY: number, dT: number, o: PO) => {
      k.box(wE, hY, dT, { ...o, p: [lavWestE(tm) + off, ym, tm], r: [0, gRot, 0] });
    };
    const frame: PO = { c: '#5b6671', m: 0.35, g: 0.58 };
    kWall(dS + 0.075, -0.11, yGB + (dH + 0.15) * 0.5 - 0.05, 0.19, dH + 0.25, 0.15, frame);
    kWall(dN - 0.075, -0.11, yGB + (dH + 0.15) * 0.5 - 0.05, 0.19, dH + 0.25, 0.15, frame);
    kWall(tGC, -0.11, yGB + dH + 0.075, 0.19, 0.15, 2.75 + 0.30, frame);
    // Door backing + 5 ribbed horizontal sections (recessed to lavWestE - 0.07, clear of b[4167]).
    kWall(tGC, -0.05, yGB + dH * 0.5, 0.03, dH, 2.75, { c: '#868a8d', g: 0.80 });
    const nPan = 5, ph = dH / nPan;
    for (let i = 0; i < nPan; i++) {
      const py = yGB + (i + 0.5) * ph;
      kWall(tGC, -0.072, py, 0.024, ph - 0.018, 2.73, { c: '#aeb1b0', g: 0.78 });
      if (i < nPan - 1) {
        // Subtle mid-panel horizontal rib.
        kWall(tGC, -0.086, py, 0.008, 0.016, 2.72, { c: '#8d9193', g: 0.82 });
      }
    }
    // 2 wide dark/frosted top-row windows.
    const wy = yGB + dH - ph * 0.5;
    for (const s of [-1, 1]) {
      kWall(tGC + s * 0.66, -0.086, wy, 0.012, ph * 0.60, 1.18, { c: '#353b40', m: 0.15, g: 0.26 });
    }
    // Dark hooded rectangular wall-pack light centered above the header.
    kWall(tGC, -0.24, yGB + 2.48, 0.14, 0.15, 0.34, { c: '#353331', m: 0.40, g: 0.60 });
    kWall(tGC, -0.24, yGB + 2.40, 0.10, 0.016, 0.26, { c: '#ffe8c2', e: 3.5 });

    // Sloped concrete garage apron (t = -25.20..-21.12, e = alleyEE..lavWestE) + small S curb.
    g.set(P('concrete'), CONC_WALK);
    surfGrid([-25.20, -23.20, -21.12], t => [alleyEE(t) - 0.02, lavWestE(t)], (t, e) =>
      e < 28.4 ? yAlley(t, alleyEE(t)) : Math.max(yGB, tSurf(t, e) + 0.015), { withCol: true, minClr: 0.01 });
    g.set(P('concrete'), CONC_LAV);
    lbox(-21.30, -21.12, alleyEE(-21.2) + 0.04, lavWestE(-21.2), yGB - 0.20, yGB + 0.13);

    // 5d. 0.50 m smooth gray concrete curb wall + 1.30 m dark-brown horizontal-slat fence (1.80 m total).
    const slatBuf = new MeshBuf(3);
    const addLavFence = (ta: number, tb: number) => {
      // ta < tb (north to south).
      const ts = range(ta, tb, 1.85);
      const curbH = 0.50, woodH = 1.30;
      const yBase = (t: number) => (t >= T_ALLEY_MIN ? yAlley(t, alleyEE(t)) : tSurf(t, alleyEE(t)));
      for (let i = 0; i + 1 < ts.length; i++) {
        const t0 = ts[i], t1 = ts[i + 1];
        const ec0 = alleyEE(t0) + 0.12, ec1 = alleyEE(t1) + 0.12;
        const yb0 = yBase(t0), yb1 = yBase(t1);
        const yc0 = yb0 + curbH, yc1 = yb1 + curbH;
        const yt0 = yc0 + woodH, yt1 = yc1 + woodH;
        g.set(P('concrete'), CONC_LAV);
        vQuad(t0, ec0 - 0.09, yb0 - 0.35, yc0, t1, ec1 - 0.09, yb1 - 0.35, yc1, toN(0, -1, 0), t0, t1);
        vQuad(t1, ec1 + 0.09, yb1 - 0.35, yc1, t0, ec0 + 0.09, yb0 - 0.35, yc0, toN(0, 1, 0), t1, t0);
        surfQuad(t0, ec0 - 0.09, yc0, t1, ec1 - 0.09, yc1, t1, ec1 + 0.09, yc1, t0, ec0 + 0.09, yc0);
        addFencePanel(slatBuf, t0, ec0, t1, ec1, yc0, yc1, yt0, yt1, 0.04, 1.8, 1.3, t0 - ta, yc0, cFresh);
        cwallL(t0, ec0, t1, ec1, yb0 - 0.3, yt0, yb1 - 0.3, yt1);
      }
      // End caps on curb + pale gray-tan vertical posts every ~1.85 m (matching sdci_p8 & gb_08).
      const eA = alleyEE(ta) + 0.12, eB = alleyEE(tb) + 0.12;
      g.set(P('concrete'), CONC_LAV);
      vQuad(ta, eA + 0.09, yBase(ta) - 0.35, yBase(ta) + curbH, ta, eA - 0.09, yBase(ta) - 0.35, yBase(ta) + curbH, toN(-1, 0, 0), 0, 0.18);
      vQuad(tb, eB - 0.09, yBase(tb) - 0.35, yBase(tb) + curbH, tb, eB + 0.09, yBase(tb) - 0.35, yBase(tb) + curbH, toN(1, 0, 0), 0, 0.18);
      g.set(P('concrete'), LAV_POST);
      for (const pt of ts) {
        const pe = alleyEE(pt) + 0.12, yc = yBase(pt) + curbH;
        lbox(pt - 0.042, pt + 0.042, pe - 0.042, pe + 0.042, yc - 0.02, yc + woodH + 0.02);
      }
    };
    addLavFence(-32.30, -25.20);
    addLavFence(-42.10, -34.50);

    // Narrow concrete corridor behind Lavender fence (t = -42.1..-25.2).
    g.set(P('concrete'), CONC_WALK);
    surfGrid(range(-42.10, -25.20, 2.8), t => [alleyEE(t) + 0.18, lavWestE(t)], (t, e) => tSurf(t, e) + 0.018);

    // Black picket return gate at t = -25.20 and stair-notch gate across t = -32.30..-34.50.
    const y25 = yAlley(-25.20, alleyEE(-25.20)) + 0.02;
    addPicketRun(-25.20, alleyEE(-25.20) + 0.12, -25.20, lavWestE(-25.20) - 0.02, y25, y25, 1.35, false);
    const y32 = yAlley(-32.30, alleyEE(-32.30)), y34 = yAlley(-34.50, alleyEE(-34.50));
    addPicketRun(-34.50, alleyEE(-34.50) + 0.12, -32.30, alleyEE(-32.30) + 0.12, y34, y32, 1.80, true);

    // Finalize cedar fence & Lavender dark-slat fence & picket meshes.
    const cedarTex = horizBoardTex(15, [136, 82, 42], [14, 10, 6], '#331a0a', 7182);
    localGroup.add(finishMesh(cedarBuf.toGeo(), new THREE.MeshStandardMaterial({
      map: cedarTex,
      color: cedarTex ? 0xffffff : '#88522a',
      vertexColors: true,
      roughness: 0.90,
      metalness: 0,
    }), 'sae_alley_cedar_fence', true, true));

    const slatTex = horizBoardTex(10, [49, 39, 35], [8, 6, 5], '#16110f', 4167);
    localGroup.add(finishMesh(slatBuf.toGeo(), new THREE.MeshStandardMaterial({
      map: slatTex,
      color: slatTex ? 0xffffff : '#312723',
      vertexColors: true,
      roughness: 0.90,
      metalness: 0,
    }), 'sae_alley_lav_slats', true, true));

    const pkTex = plainPicketTex();
    localGroup.add(finishMesh(picketBuf.toGeo(), new THREE.MeshStandardMaterial({
      map: pkTex,
      color: pkTex ? 0xffffff : '#1c1e20',
      alphaTest: pkTex ? 0.36 : 0,
      side: THREE.DoubleSide,
      roughness: 0.62,
      metalness: 0.35,
    }), 'sae_alley_pickets', false, true));
  }

  // ===========================================================================
  // 6. KAPPA DELTA (#2361) ALLEY EDGE (t = -29.14..-48.5, west side of alley)
  // ===========================================================================
  {
    // 6a. Scored concrete apron (t = -29.14..-35.0, clear of Pole 2 at -28.50 and SAE KD wall at -29.14).
    const ats = [-35.0, -33.98, -32.4, -30.8, -29.14];
    const ays = surfGrid(
      ats,
      t => [t < -33.98 ? kdEastE(t) : 22.65, alleyW(t) + 0.01],
      (t, e) => (e > alleyW(t) - 0.05 ? yAlley(t, alleyW(t)) : tSurf(t, e) + 0.022),
      {
        minClr: 0.012,
        colorFn: (r) => g.set(P('concrete'), r % 2 === 0 ? CONC_KD : [118, 115, 108]),
      },
    );
    // Thin west-edge skirt on open gap south of KD's SE corner (-33.98..-29.14).
    g.set(P('concrete'), CONC_PAD_D);
    for (let i = 1; i + 1 < ats.length; i++) {
      vQuad(ats[i], 22.65, ays[i][0] - 0.14, ays[i][0], ats[i + 1], 22.65, ays[i + 1][0] - 0.14, ays[i + 1][0], toN(0, -1, 0), ats[i], ats[i + 1]);
    }
    // Crisp dark scored transverse lines on the apron, seated on surfGrid's lifted ays.
    for (const r of [1, 2, 3]) {
      const st = ats[r], ew = 22.66, ee = alleyW(st) - 0.02;
      kBar(kLids, [ew, ays[r][0] + 0.006, st], [ee, ays[r][1] + 0.006, st], 0.018, 0.006, { c: '#4d4b44', g: 0.95 });
    }

    // 6b. 0.22 m mossy concrete curb + 1.05 m dark 9-bar horizontal steel railing (t = -35.0..-48.5).
    const yKdBase = (t: number) => {
      const aw = alleyW(t);
      const yt = Math.max(tSurf(t, aw), tSurf(t, aw - 0.22));
      return t >= T_ALLEY_MIN ? Math.max(yt, yAlley(t, aw)) : yt;
    };
    const curbH = 0.22, railH = 1.05;
    const kSegs = [-48.5, -44.0, -39.5, -35.0];
    const yCurbTop = (t: number): number => {
      for (let i = 0; i + 1 < kSegs.length; i++) {
        if (t <= kSegs[i + 1] || i === kSegs.length - 2) {
          const f = clamp((t - kSegs[i]) / (kSegs[i + 1] - kSegs[i]), 0, 1);
          return lerp(yKdBase(kSegs[i]) + curbH, yKdBase(kSegs[i + 1]) + curbH, f);
        }
      }
      return yKdBase(t) + curbH;
    };
    const mossSide: V3 = [108, 106, 98], mossTop: V3 = [66, 76, 46];
    const kdSteel: PO = { c: '#2c2623', m: 0.42, g: 0.60 };
    for (let i = 0; i + 1 < kSegs.length; i++) {
      const t0 = kSegs[i], t1 = kSegs[i + 1];
      const ec0 = alleyW(t0) - 0.12, ec1 = alleyW(t1) - 0.12;
      const yc0 = yCurbTop(t0), yc1 = yCurbTop(t1);
      g.set(P('concrete'), mossSide);
      vQuad(t1, ec1 + 0.10, yc1 - 0.60, yc1, t0, ec0 + 0.10, yc0 - 0.60, yc0, toN(0, 1, 0), t1, t0);
      vQuad(t0, ec0 - 0.10, yc0 - 0.60, yc0, t1, ec1 - 0.10, yc1 - 0.60, yc1, toN(0, -1, 0), t0, t1);
      g.set(P('concrete'), mossTop);
      surfQuad(t0, ec0 - 0.10, yc0, t1, ec1 - 0.10, yc1, t1, ec1 + 0.10, yc1, t0, ec0 + 0.10, yc0);
      // 9 evenly spaced thin horizontal bars (0.12 m pitch: +0.07 .. +1.03 m above curb).
      for (let b = 0; b < 9; b++) {
        const dy = 0.07 + b * 0.12;
        kBar(k, [ec0, yc0 + dy, t0], [ec1, yc1 + dy, t1], 0.018, 0.028, kdSteel);
      }
      cwallL(t0, ec0, t1, ec1, yc0 - 0.45, yc0 + railH, yc1 - 0.45, yc1 + railH);
    }
    // 10 slender vertical posts every 1.5 m along the east run.
    for (let i = 0; i <= 9; i++) {
      const pt = lerp(-48.5, -35.0, i / 9), pe = alleyW(pt) - 0.12, yc = yCurbTop(pt);
      k.box(0.038, railH + 0.04, 0.038, { p: [pe, yc + railH * 0.5, pt], ...kdSteel });
    }
    // South (-35.0) and north (-48.5) perpendicular return curbs + 9-bar panels to KD's east wall.
    for (const [tr, dir] of [[-35.0, -1], [-48.5, 1]] as const) {
      const ew = kdEastE(tr), ee = alleyW(tr) - 0.02, ec = alleyW(tr) - 0.12;
      const yc = Math.max(yCurbTop(tr), tSurf(tr, ew) + 0.14);
      const ta = dir < 0 ? tr - 0.16 : tr - 0.04, tb = dir < 0 ? tr + 0.04 : tr + 0.16;
      g.set(P('concrete'), mossSide);
      lbox(ta, tb, ew, ee, yc - 0.60, yc - 0.025);
      g.set(P('concrete'), mossTop);
      lbox(ta, tb, ew, ee, yc - 0.025, yc);
      k.box(0.038, railH + 0.04, 0.038, { p: [ew + 0.03, yc + railH * 0.5, tr], ...kdSteel });
      for (let b = 0; b < 9; b++) {
        const dy = 0.07 + b * 0.12;
        kBar(k, [ew + 0.03, yc + dy, tr], [ec, yCurbTop(tr) + dy, tr], 0.018, 0.028, kdSteel);
      }
      cwallL(tr, ew, tr, ec, yc - 0.45, yc + railH);
    }

    // Dark recessed window-well strip behind the curb.
    g.set(P('gravelroof'), [30, 29, 27]);
    surfGrid(range(-48.3, -35.2, 2.2), t => [kdEastE(t), alleyW(t) - 0.20], (t, e) => tSurf(t, e) + 0.018, { minClr: 0.012 });
  }

  // ===========================================================================
  // 7. FOLIAGE: SW PURPLE-LEAF PLUM, LAUREL HEDGE, & EAST TRIMMED HEDGES
  // ===========================================================================
  const addLeafCard = (
    buf: MeshBuf, R: Rng,
    px: number, py: number, pz: number,
    nx: number, ny: number, nz: number,
    sz: number, jitter: number,
    clampZ?: [number, number],
  ) => {
    const fn = new THREE.Vector3(nx, ny, nz).normalize();
    const nrm = fn.clone().lerp(new THREE.Vector3(R.r(-1, 1), R.r(-0.35, 1), R.r(-1, 1)), jitter).normalize();
    const ref = Math.abs(nrm.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : _up;
    const u = new THREE.Vector3().crossVectors(nrm, ref).normalize();
    const v = new THREE.Vector3().crossVectors(nrm, u);
    const ang = R.r(0, Math.PI * 2), ca = Math.cos(ang), sa = Math.sin(ang);
    const u2 = u.clone().multiplyScalar(ca).addScaledVector(v, sa);
    const v2 = v.clone().multiplyScalar(ca).addScaledVector(u, -sa);
    let s = sz, cz = pz;
    if (clampZ) {
      const [zMin, zMax] = clampZ;
      const span = Math.max(0.12, zMax - zMin);
      const zFac = 0.5 * (Math.abs(u2.z) + Math.abs(v2.z));
      if (zFac * s * 2 > span) s = span / (zFac * 2 + 1e-4);
      const hz = zFac * s;
      cz = clamp(cz, zMin + hz, zMax - hz);
    }
    const q = fn.clone().lerp(_up, 0.38).normalize();
    const qv: V3 = [q.x, q.y, q.z];
    const pt = (a: number, b: number): V3 => [
      px + (u2.x * a + v2.x * b) * s,
      py + (u2.y * a + v2.y * b) * s,
      cz + (u2.z * a + v2.z * b) * s,
    ];
    buf.quad(pt(-0.5, -0.5), pt(0.5, -0.5), pt(0.5, 0.5), pt(-0.5, 0.5), qv, [0, 0], [1, 0], [1, 1], [0, 1]);
  };

  // --- 7a. SW dark-burgundy purple-leaf plum/maple tree at (26.9, 32.6), ~3.7 m tall, ~2.8 m crown ---
  // No solid core; leaf cards stay clear of Sigma Chi's SW corner (t < 26.20 && e > 33.15).
  {
    const tc = 26.90, ec = 32.60, yb = 70.10;
    const bark: PO = { c: '#2e2420', g: 0.92 };
    const stems: readonly [V3, V3, number, number][] = [
      [[ec, yb - 0.12, tc], [ec - 0.28, yb + 1.95, tc + 0.18], 0.068, 0.032],
      [[ec + 0.05, yb - 0.12, tc - 0.04], [ec + 0.30, yb + 2.15, tc + 0.28], 0.062, 0.028],
      [[ec - 0.04, yb - 0.12, tc + 0.06], [ec - 0.12, yb + 2.35, tc - 0.25], 0.058, 0.026],
      [[ec + 0.02, yb - 0.12, tc + 0.02], [ec + 0.08, yb + 2.55, tc + 0.48], 0.052, 0.024],
    ];
    for (const [a, b, r0, r1] of stems) {
      kPipe(k, a, b, (r0 + r1) * 0.5, bark, 6);
      kPipe(k, [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5],
        [b[0] + (b[0] - a[0]) * 0.55, b[1] + 0.55, b[2] + (b[2] - a[2]) * 0.45], 0.020, bark, 5);
    }
    const pBuf = new MeshBuf(0);
    const Rp = new Rng(2691);
    const lobes: readonly [number, number, number, number, number, number, number][] = [
      [ec - 0.05, yb + 2.25, tc + 0.20, 1.15, 0.95, 1.10, 95],
      [ec - 0.55, yb + 1.95, tc + 0.05, 0.72, 0.75, 0.78, 42],
      [ec + 0.52, yb + 2.05, tc + 0.52, 0.78, 0.78, 0.72, 42],
      [ec - 0.18, yb + 2.85, tc + 0.15, 0.80, 0.62, 0.78, 42],
      [ec - 0.35, yb + 1.90, tc - 0.45, 0.55, 0.65, 0.58, 28],
    ];
    for (const [le, ly, lt, rx, ry, rz, cnt] of lobes) {
      for (let i = 0; i < cnt; i++) {
        const th = Rp.r(0, Math.PI * 2), ph = Math.acos(Rp.r(-0.68, 1)), rad = 0.28 + 0.72 * Math.cbrt(Rp.n());
        let pe = le + Math.sin(ph) * Math.cos(th) * rx * rad;
        const py = ly + Math.cos(ph) * ry * rad;
        let pt = lt + Math.sin(ph) * Math.sin(th) * rz * rad;
        // Push outside Sigma Chi's SW corner (t < 26.40 && e > 32.95) so cards don't clip the wall.
        if (pt < 26.42 && pe > 32.92) {
          if (26.42 - pt < pe - 32.92) pt = 26.42; else pe = 32.92;
        }
        addLeafCard(pBuf, Rp, pe, py, pt, pe - ec, py - (yb + 2.1), pt - tc, Rp.r(0.46, 0.68), 0.52);
      }
    }
    const pTex = leafCardTex('plum');
    localGroup.add(finishMesh(pBuf.toGeo(), new THREE.MeshStandardMaterial({
      map: pTex,
      color: pTex ? 0xffffff : '#4b232b',
      alphaTest: pTex ? 0.34 : 0,
      side: THREE.DoubleSide,
      roughness: 0.86,
      metalness: 0,
    }), 'sae_alley_plum', true, true));
  }

  // --- 7b. Dense dark-green laurel hedge + SW 4.6 m shrub-tree + east trimmed hedges (1 merged mesh) ---
  {
    const eBuf = new MeshBuf(0);
    const Re = new Rng(1856);

    // Laurel hedge behind 7' HBF (coreless, e = 29.6..54.5, strictly south of Lavender's wall & north of fence).
    const lavSafeT = (e: number) => {
      let mx = Math.max(lavSouthT(e - 0.80), lavSouthT(e), lavSouthT(e + 0.80));
      for (const [le, lt] of LAV_SOUTH) if (le >= e - 0.80 && le <= e + 0.80 && lt > mx) mx = lt;
      return mx;
    };
    for (let e = 29.8; e <= 54.4; e += 1.45) {
      const zMax = fenceT(e) - 0.10;
      const zMin = Math.max(-19.75, lavSouthT(e) + 0.10);
      if (zMax - zMin < 0.45) continue;
      const zc = (zMin + zMax) * 0.5;
      const yg = tSurf(zc, e);
      const isSwTree = e >= 30.6 && e <= 32.6;
      const h = isSwTree ? Re.r(4.45, 4.75) : e < 40 ? Re.r(3.45, 4.00) : Re.r(3.15, 3.65);

      const yLo = yg + 1.25, yHi = yg + h - 0.22;
      const nCards = isSwTree ? 72 : 52;
      for (let i = 0; i < nCards; i++) {
        const pe = Math.max(29.68, e + Re.r(-0.82, 0.82));
        const py = Re.r(yLo, yHi);
        const fTop = clamp((py - yLo) / Math.max(0.5, yHi - yLo), 0, 1);
        const halfD = (zMax - zMin) * 0.42 * (1 - 0.28 * fTop * fTop);
        const pz = zc + Re.r(-halfD, halfD);
        const zCl: [number, number] = [Math.max(-20.2, lavSafeT(pe) + 0.06), fenceT(pe) - 0.06];
        addLeafCard(eBuf, Re, pe, py, pz, Re.r(-0.5, 0.5), 0.25 + 0.75 * fTop, pz >= zc ? 0.9 : -0.9, Re.r(0.76, 1.08), 0.48, zCl);
      }
    }
    // West-facing end-cap cards closing the laurel hedge behind the recessed picket gate.
    for (let i = 0; i < 12; i++) {
      const pe = Re.r(29.75, 30.05);
      const zCl: [number, number] = [Math.max(-20.2, lavSafeT(pe) + 0.06), fenceT(pe) - 0.06];
      const pz = Re.r(zCl[0] + 0.20, zCl[1] - 0.20);
      const yg = tSurf(pz, pe);
      addLeafCard(eBuf, Re, pe, Re.r(yg + 1.25, yg + 3.45), pz, -1, 0.22, 0, Re.r(0.72, 0.98), 0.30, zCl);
    }
    // Extra lower/crown fullness on the SW corner ~4.6 m broadleaf evergreen shrub-tree (visible in gb_07).
    {
      const e = 31.6, zc = -19.45, yg = tSurf(zc, e);
      kPipe(k, [e, yg - 0.1, zc], [e - 0.1, yg + 2.8, zc + 0.05], 0.09, { c: '#332a22', g: 0.94 }, 6);
      for (let i = 0; i < 42; i++) {
        const th = Re.r(0, Math.PI * 2), ph = Math.acos(Re.r(-0.5, 1)), rad = 0.35 + 0.65 * Math.cbrt(Re.n());
        const pe = e + Math.sin(ph) * Math.cos(th) * 1.05 * rad;
        const py = yg + 3.25 + Math.cos(ph) * 1.15 * rad;
        const pz = zc + Math.sin(ph) * Math.sin(th) * 0.78 * rad;
        const zCl: [number, number] = [lavSafeT(pe) + 0.06, fenceT(pe) - 0.06];
        addLeafCard(eBuf, Re, pe, py, pz, pe - e, py - (yg + 3.0), pz - zc, Re.r(0.65, 0.92), 0.45, zCl);
      }
    }

    // East boundary trimmed flat-topped dark-green evergreen hedges (e = 57.6..60.4).
    // (Leaves existing chunk tree #16 at (-4.53, 60.79) completely clear; main hedge ends at t = -7.2.)
    const addTrimmedHedge = (ta: number, tb: number, ea: number, eb: number, yTopA: number, yTopB: number) => {
      const len = tb - ta, wid = eb - ea;
      const yTopAt = (t: number) => lerp(yTopA, yTopB, (t - ta) / len);
      // Deeply inset dark core (0.48 m inside every side, 0.45 m below top) so it NEVER peeks out.
      const nCore = Math.max(1, Math.round(len / 2.5));
      for (let i = 0; i < nCore; i++) {
        const c0 = lerp(ta + 0.48, tb - 0.48, i / nCore);
        const c1 = lerp(ta + 0.48, tb - 0.48, (i + 1) / nCore);
        const cm = (c0 + c1) * 0.5;
        const yb = tSurf(cm, eb) - 0.15;
        const yt = yTopAt(cm) - 0.46;
        if (yt > yb + 0.2) {
          k.box(wid - 0.96, yt - yb, c1 - c0, { p: [(ea + eb) * 0.5, (yb + yt) * 0.5, cm], c: '#121f0c', g: 0.98 });
        }
      }
      const pad = 0.18;
      // West & east vertical faces (east face is taller down the 18th Ave NE bank).
      const nSideW = Math.round(len * 13);
      for (let i = 0; i < nSideW; i++) {
        const pt = Re.r(ta + pad, tb - pad), yt = yTopAt(pt), yw = tSurf(pt, ea);
        addLeafCard(eBuf, Re, ea + pad + Re.r(-0.06, 0.06), Re.r(yw + 0.18, yt - pad), pt, -1, 0, 0, Re.r(0.62, 0.86), 0.30);
      }
      const nSideE = Math.round(len * 20);
      for (let i = 0; i < nSideE; i++) {
        const pt = Re.r(ta + pad, tb - pad), yt = yTopAt(pt), ye = tSurf(pt, eb);
        addLeafCard(eBuf, Re, eb - pad + Re.r(-0.06, 0.06), Re.r(ye + 0.18, yt - pad), pt, 1, 0, 0, Re.r(0.68, 0.96), 0.30);
      }
      // North & south end faces.
      const nEnd = Math.round(wid * 11);
      for (let i = 0; i < nEnd; i++) {
        const pe = Re.r(ea + pad, eb - pad);
        addLeafCard(eBuf, Re, pe, Re.r(tSurf(ta, pe) + 0.18, yTopA - pad), ta + pad + Re.r(-0.06, 0.06), 0, 0, -1, Re.r(0.62, 0.86), 0.30);
        addLeafCard(eBuf, Re, pe, Re.r(tSurf(tb, pe) + 0.18, yTopB - pad), tb - pad + Re.r(-0.06, 0.06), 0, 0, 1, Re.r(0.62, 0.86), 0.30);
      }
      // Flat sheared top face + crisp top edge bevel cards.
      const nTop = Math.round(len * wid * 5.2);
      for (let i = 0; i < nTop; i++) {
        const pt = Re.r(ta + pad, tb - pad), pe = Re.r(ea + pad, eb - pad);
        addLeafCard(eBuf, Re, pe, yTopAt(pt) - 0.12 + Re.r(-0.05, 0.04), pt, 0, 1, 0, Re.r(0.64, 0.88), 0.28);
      }
      const nRim = Math.max(4, Math.round(len * 2.5));
      for (let i = 0; i < nRim; i++) {
        const pt = lerp(ta + pad, tb - pad, (i + 0.5) / nRim), yt = yTopAt(pt) - 0.14;
        addLeafCard(eBuf, Re, ea + pad, yt, pt, -0.7, 0.7, 0, Re.r(0.60, 0.78), 0.28);
        addLeafCard(eBuf, Re, eb - pad, yt, pt, 0.7, 0.7, 0, Re.r(0.60, 0.78), 0.28);
      }
      const yColBot = Math.min(tSurf(ta, eb), tSurf(tb, eb)) - 0.25;
      cboxL(ta, tb, ea, eb, yColBot, Math.max(yTopA, yTopB));
    };
    // North stub (t = -18.4..-16.0) and main hedge (t = -14.6..-7.2), ~1.45 m above lot at e = 57.6.
    const yStubH = tSurf(-17.2, 57.6) + 1.45;
    addTrimmedHedge(-18.40, -16.00, 57.60, 60.40, yStubH, yStubH);
    addTrimmedHedge(-14.60, -7.20, 57.60, 60.40, tSurf(-14.6, 57.6) + 1.45, tSurf(-7.2, 57.6) + 1.45);

    const eTex = leafCardTex('laurel');
    localGroup.add(finishMesh(eBuf.toGeo(), new THREE.MeshStandardMaterial({
      map: eTex,
      color: eTex ? 0xffffff : '#233818',
      alphaTest: eTex ? 0.32 : 0,
      side: THREE.DoubleSide,
      roughness: 0.86,
      metalness: 0,
    }), 'sae_alley_evergreen', true, true));
  }

  // Finalize merged Kit meshes (shadow-casting + non-shadow-casting).
  if (k.parts.length > 0) {
    localGroup.add(finishMesh(k.geo(), KM, 'sae_alley_kit', true, true));
  }
  if (kFlat.parts.length > 0) {
    localGroup.add(finishMesh(kFlat.geo(), KM, 'sae_alley_noshadow', false, true));
  }
  if (kLids.parts.length > 0) {
    const lidMat = kitMat();
    lidMat.polygonOffset = true;
    lidMat.polygonOffsetFactor = -3;
    lidMat.polygonOffsetUnits = -3;
    localGroup.add(finishMesh(kLids.geo(), lidMat, 'sae_alley_lids', false, true));
  }

  extra.push(localGroup);
}

/** Builds the east neighbor fraternity house (#2290) across the alley (no signage plaque). */
function addSaeEastNeighbor(T: Terrain, g: Geo, col: Col, extra: THREE.Object3D[]): void {
  const EAST_REF_X = -238.5, EAST_REF_Z = -394.0;
  // Palette (sRGB 0..255 for the shared architecture shader, calibrated for ACES daylight).
  // Smooth frames, timber, railings, gutters, and doors use 'concrete' (never ribbed 'metal').
  const STUCCO: V3 = [174, 170, 158];
  const STUCCO_B: V3 = [164, 161, 152];
  const STUCCO_D: V3 = [144, 140, 130];
  const PLINTH: V3 = [152, 150, 144];
  const TIMBER: V3 = [38, 36, 42];
  const TIMBER_D: V3 = [28, 27, 32];
  const IRON: V3 = [30, 30, 34];
  const BOARD: V3 = [28, 24, 22];
  const DOOR_BLK: V3 = [26, 26, 30];
  const DOOR_WOOD: V3 = [66, 46, 34];
  const MUNT_LT: V3 = [134, 134, 130];
  const MUNT_MID: V3 = [86, 85, 84];
  const MUNT_DK: V3 = [50, 48, 53];
  const PLY_ORG: V3 = [138, 86, 46];
  const PLY_DUST: V3 = [82, 74, 64];
  const BSMT_GR: V3 = [92, 92, 88];
  const FRAME_LT: V3 = [148, 146, 140];
  const LOUVER_W: V3 = [168, 166, 158];
  const PIPE_CRM: V3 = [138, 130, 108];
  const SHAKE: V3 = [62, 59, 52];
  const SHAKE_CAP: V3 = [48, 46, 41];
  const TPO: V3 = [192, 194, 190];
  const VALLEY_DK: V3 = [52, 52, 54];
  // materials.ts multiplies 'stone' by vec3(0.70, 0.60, 0.47); compensate for warm buff sandstone.
  const SAND: V3 = [138, 132, 118];
  const SAND_D: V3 = [114, 108, 96];
  const SAND_TRIM: V3 = [116, 102, 78];
  const CAST_STONE: V3 = [164, 156, 140];
  const BRICK_CHIM: V3 = [112, 68, 52];
  const SIDING_GR: V3 = [156, 158, 154];
  const CONC_STEP: V3 = [138, 136, 130];
  const CONC_MAT: V3 = [34, 34, 36];
  const TRANSOM_GL: V3 = [58, 70, 88];
  const SKYLIGHT: V3 = [166, 172, 176];

  // Shared footprint and elevation constants (local t, e and NAVD88 y in meters).
  const Y_SKIRT = 67.50;
  const T_N = -5.70;
  const T_NW_S = 3.55;
  const T_EREC_S = 8.30;
  const T_W3_N = 16.50;
  const T_W3_S = 22.80;
  const T_SC_S = 23.50;
  const T_LOGGIA = 25.90;
  const T_S = 26.20;

  const E_NW_W = 31.12;
  const E_W = 33.15;
  const E_JETTY = 32.97;
  const E_SW_E = 39.45;
  const E_SE_W = 47.45;
  const E_EREC = 48.10;
  const E_NW_E = 52.80;
  const E_E = 54.50;

  const Y_NW_F1 = 73.00;
  const Y_NW_EAVE = 78.80;
  const Y_TPO = 82.40;
  const Y_NW_PEAK = 83.10;
  const Y_NWS_PEAK = 82.60;
  const Y_NE_PEAK = 82.90;
  const Y_W2_EAVE = 77.20;
  const Y_W2_RIDGE = 80.60;
  const Y_W3_F2 = 73.30;
  const Y_W3_EAVE = 76.20;
  const Y_W3_PEAK = 81.70;
  const Y_W4_EAVE = 75.90;
  const Y_W4_PEAK = 80.00;
  const Y_BALC = 73.60;
  const Y_SC_EAVE = 77.00;
  const Y_SC_RIDGE = 82.60;
  const Y_SE_EAVE = 76.80;
  const Y_SE_PEAK = 82.80;
  const Y_VALLEY = 78.80;
  const Y_EW_RIDGE = 81.20;

  const T_NW_G0 = -5.70, T_NW_G1 = 0.90, T_NW_GM = -2.40;
  const NW_SLOPE = (Y_NW_PEAK - Y_NW_EAVE) / (T_NW_GM - T_NW_G0); // 4.30 / 3.30 = 1.303
  const T_TPO_N = T_N + (Y_TPO - Y_NW_EAVE) / NW_SLOPE;           // -2.937 (coplanar with NW gable N slope)
  const T_TPO_S = 0.20;
  const E_NWS_RIDGE = 34.60;
  const E_W2_RIDGE = 36.20;
  const T_W3_MID = 19.65;
  const E_SE_MID = (E_SE_W + E_E) / 2;                            // 50.975
  const SE_SLOPE = (Y_SE_PEAK - Y_SE_EAVE) / (E_E - E_SE_MID);    // 6.00 / 3.525 = 1.702
  const E_EW_RIDGE = E_E - (Y_EW_RIDGE - Y_SE_EAVE) / SE_SLOPE;   // 51.915 (coplanar with SE gable E slope)
  const T_SE_HIP_EW = T_W3_MID - (Y_SE_PEAK - Y_EW_RIDGE) / SE_SLOPE; // 18.710
  const T_SE_HIP_N = T_W3_MID - (Y_SE_PEAK - Y_SE_EAVE) / SE_SLOPE;   // 16.125

  type Dir = 'W' | 'E' | 'N' | 'S';
  type Pt = [number, number];
  type L3 = [number, number, number]; // local (t, e, y)

  interface Opening {
    uc: number;
    w: number;
    y0: number;
    y1: number;
    kind?: 'win' | 'board' | 'door' | 'panel' | 'french';
    rec?: number;
    sashes?: 1 | 2;
    mx?: number;
    my?: number;
    muntCol?: V3 | [V3, V3];
    lit?: boolean | [boolean, boolean];
    sill?: boolean;
    sillCol?: V3;
    lintelCol?: V3;
    frameCol?: V3;
    panelCol?: V3;
    panelMat?: number;
    revealCol?: V3;
    revealMat?: number;
    transomH?: number;
    surround?: number;
    kickH?: number;
  }

  /** Creates a CanvasTexture in a browser; returns null during Node SSR tests. */
  function makeTex(
    w: number, h: number,
    draw: (x: CanvasRenderingContext2D, w: number, h: number) => void,
  ): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    if (!x) return null;
    draw(x, w, h);
    const t = still(new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  /** Generic red-and-white private parking sign (no real business names or phone numbers). */
  function parkingSignTex(): THREE.CanvasTexture | null {
    return makeTex(256, 192, (x, w, h) => {
      x.fillStyle = '#b6b7b2';
      x.fillRect(0, 0, w, h);
      x.strokeStyle = '#8b2a26';
      x.lineWidth = 10;
      x.strokeRect(7, 7, w - 14, h - 14);
      x.fillStyle = '#8b2a26';
      x.fillRect(16, 16, w - 32, 54);
      x.fillStyle = '#b6b7b2';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.font = '800 28px Arial, Helvetica, sans-serif';
      x.fillText('PRIVATE', w / 2, 34);
      x.font = '800 22px Arial, Helvetica, sans-serif';
      x.fillText('PARKING ONLY', w / 2, 57);
      x.fillStyle = '#8b2a26';
      x.font = '700 20px Arial, Helvetica, sans-serif';
      x.fillText('PERMIT REQUIRED', w / 2, 98);
      x.fillStyle = '#2a2a2e';
      x.font = '700 16px Arial, Helvetica, sans-serif';
      x.fillText('UNAUTHORIZED VEHICLES', w / 2, 128);
      x.fillText('MAY BE TOWED', w / 2, 150);
      x.fillStyle = '#8b2a26';
      x.fillRect(28, 165, w - 56, 4);
    });
  }

  /** Repeating alpha-tested wrought-iron ring frieze for balcony and porch railings. */
  function ringFriezeTex(): THREE.CanvasTexture | null {
    const t = makeTex(128, 64, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      x.strokeStyle = '#1e1e22';
      x.lineWidth = 9;
      for (const cx of [32, 96]) {
        x.beginPath();
        x.arc(cx, h / 2, 24, 0, Math.PI * 2);
        x.stroke();
      }
    });
    if (t) {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
    }
    return t;
  }

  const rectPts = (u0: number, u1: number, y0: number, y1: number): Pt[] => [
    [u0, y0], [u1, y0], [u1, y1], [u0, y1],
  ];

  /** Builds a vertical wall contour with rectangular wall-dormer tabs rising above yTop. */
  function tabbedContour(u0: number, u1: number, y0: number, yTop: number, tabs: [number, number, number][]): Pt[] {
    const sorted = [...tabs].sort((a, b) => a[0] - b[0]);
    const pts: Pt[] = [[u0, y0], [u1, y0], [u1, yTop]];
    for (let i = sorted.length - 1; i >= 0; i--) {
      const [a, b, yt] = sorted[i];
      if (b < u1 - 1e-4) pts.push([b, yTop]);
      pts.push([b, yt], [a, yt]);
      if (a > u0 + 1e-4) pts.push([a, yTop]);
    }
    pts.push([u0, yTop]);
    return pts;
  }

  if (!eastBareAdded) {
    eastBareAdded = true;
    const bareRects: readonly [number, number, number, number][] = [
      [-5.85, 3.65, 30.98, 52.95],  // north wing + W1 alcove
      [-7.40, -5.60, 38.35, 45.20], // north porch, west landing, east steps
      [3.45, 26.35, 32.95, 48.20],  // main/south block (W + center)
      [4.15, 7.75, 48.00, 52.20],   // east entry vestibule
      [8.20, 26.35, 48.00, 54.65],  // SE block
    ];
    for (const [t0, t1, e0, e1] of bareRects) {
      const cs = [toW(t0, e0), toW(t1, e0), toW(t1, e1), toW(t0, e1)];
      BARE.push([
        Math.min(cs[0][0], cs[1][0], cs[2][0], cs[3][0]),
        Math.min(cs[0][1], cs[1][1], cs[2][1], cs[3][1]),
        Math.max(cs[0][0], cs[1][0], cs[2][0], cs[3][0]),
        Math.max(cs[0][1], cs[1][1], cs[2][1], cs[3][1]),
      ]);
    }
  }

  const k = new Kit(); // local (x = e, y = worldY, z = t)
  const localGroup = new THREE.Group();
  localGroup.name = 'sigma_chi_extra';
  localGroup.position.set(OX, 0, OZ);
  localGroup.rotation.y = YAW;
  localGroup.matrixAutoUpdate = false;
  localGroup.updateMatrix();

  /** Max of bilinear T.at and the 2 m near-chunk triangulated terrain mesh. */
  const tSurf = (t: number, e: number) => {
    const [x, z] = toW(t, e);
    const x0 = Math.floor(x * 0.5) * 2, z0 = Math.floor(z * 0.5) * 2;
    const fx = (x - x0) * 0.5, fz = (z - z0) * 0.5;
    const h00 = T.at(x0, z0), h10 = T.at(x0 + 2, z0), h01 = T.at(x0, z0 + 2), h11 = T.at(x0 + 2, z0 + 2);
    const hm = fx + fz <= 1
      ? h00 + fx * (h10 - h00) + fz * (h01 - h00)
      : h11 + (1 - fx) * (h01 - h11) + (1 - fz) * (h10 - h11);
    return Math.max(T.at(x, z), hm);
  };

  // Strictly outward-wound collider helpers (skip degenerate triangles).
  const cross = (a: V3, b: V3, c: V3): V3 => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  };
  const ctriW = (a: V3, b: V3, c: V3, n: V3) => {
    const cr = cross(a, b, c);
    if (Math.hypot(cr[0], cr[1], cr[2]) < 1e-6) return;
    if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] >= 0) col.tri(a, b, c);
    else col.tri(a, c, b);
  };
  const cquadW = (a: V3, b: V3, c: V3, d: V3, n: V3) => {
    ctriW(a, b, c, n);
    ctriW(a, c, d, n);
  };
  const cquad = (a: L3, b: L3, c: L3, d: L3, n: L3) =>
    cquadW(toV(...a), toV(...b), toV(...c), toV(...d), toN(n[0], n[1], n[2]));
  const ctri = (a: L3, b: L3, c: L3, n: L3) =>
    ctriW(toV(...a), toV(...b), toV(...c), toN(n[0], n[1], n[2]));
  const cbox = (t0: number, t1: number, e0: number, e1: number, y0: number, y1: number, bottom = false) => {
    if (t1 - t0 < 1e-4 || e1 - e0 < 1e-4 || y1 - y0 < 1e-4) return;
    cquad([t0, e0, y0], [t1, e0, y0], [t1, e0, y1], [t0, e0, y1], [0, -1, 0]);
    cquad([t1, e1, y0], [t0, e1, y0], [t0, e1, y1], [t1, e1, y1], [0, 1, 0]);
    cquad([t0, e1, y0], [t0, e0, y0], [t0, e0, y1], [t0, e1, y1], [-1, 0, 0]);
    cquad([t1, e0, y0], [t1, e1, y0], [t1, e1, y1], [t1, e0, y1], [1, 0, 0]);
    cquad([t0, e0, y1], [t1, e0, y1], [t1, e1, y1], [t0, e1, y1], [0, 0, 1]);
    if (bottom) cquad([t0, e0, y0], [t0, e1, y0], [t1, e1, y0], [t1, e0, y0], [0, 0, -1]);
  };

  // Local-frame geometry helpers (guarding against degenerate triangles).
  const ltri = (a: L3, b: L3, c: L3, n: L3, uv: [number, number, number, number, number, number]) => {
    const wa = toV(...a), wb = toV(...b), wc = toV(...c);
    const cr = cross(wa, wb, wc);
    if (Math.hypot(cr[0], cr[1], cr[2]) < 1e-7) return;
    g.tri(wa, wb, wc, toN(n[0], n[1], n[2]), uv);
  };
  const lquad = (a: L3, b: L3, c: L3, d: L3, n: L3, uv: [number, number, number, number, number, number, number, number]) => {
    const wa = toV(...a), wb = toV(...b), wc = toV(...c), wd = toV(...d);
    const c1 = cross(wa, wb, wc), c2 = cross(wa, wc, wd);
    const a1 = Math.hypot(c1[0], c1[1], c1[2]), a2 = Math.hypot(c2[0], c2[1], c2[2]);
    const wn = toN(n[0], n[1], n[2]);
    if (a1 >= 1e-7 && a2 >= 1e-7) g.quad(wa, wb, wc, wd, wn, uv);
    else if (a1 >= 1e-7) g.tri(wa, wb, wc, wn, [uv[0], uv[1], uv[2], uv[3], uv[4], uv[5]]);
    else if (a2 >= 1e-7) g.tri(wa, wc, wd, wn, [uv[0], uv[1], uv[4], uv[5], uv[6], uv[7]]);
  };
  const lbox = (t0: number, t1: number, e0: number, e1: number, y0: number, y1: number, bottom = false) => {
    if (t1 - t0 < 1e-4 || e1 - e0 < 1e-4 || y1 - y0 < 1e-4) return;
    const [x, z] = toW((t0 + t1) / 2, (e0 + e1) / 2);
    g.box(x, y0, z, t1 - t0, y1 - y0, e1 - e0, UX, UZ, bottom);
  };
  /** 4-sided vertical post/picket with no top/bottom caps (8 tris). */
  const vpost = (tc: number, ec: number, w: number, y0: number, y1: number) => {
    const h = w / 2, t0 = tc - h, t1 = tc + h, e0 = ec - h, e1 = ec + h, H = y1 - y0;
    if (H < 1e-4) return;
    const uv: [number, number, number, number, number, number, number, number] = [0, 0, w, 0, w, H, 0, H];
    lquad([t0, e0, y0], [t1, e0, y0], [t1, e0, y1], [t0, e0, y1], [0, -1, 0], uv);
    lquad([t1, e1, y0], [t0, e1, y0], [t0, e1, y1], [t1, e1, y1], [0, 1, 0], uv);
    lquad([t0, e1, y0], [t0, e0, y0], [t0, e0, y1], [t0, e1, y1], [-1, 0, 0], uv);
    lquad([t1, e0, y0], [t1, e1, y0], [t1, e1, y1], [t1, e0, y1], [1, 0, 0], uv);
  };
  const flatRect = (t0: number, t1: number, e0: number, e1: number, y: number, up: 1 | -1 = 1, collide = false) => {
    const dt = t1 - t0, de = e1 - e0;
    lquad([t0, e0, y], [t1, e0, y], [t1, e1, y], [t0, e1, y], [0, 0, up], [0, 0, dt, 0, dt, de, 0, de]);
    if (collide) cquad([t0, e0, y], [t1, e0, y], [t1, e1, y], [t0, e1, y], [0, 0, up]);
  };

  /** Projects roof-plane vertices so u is horizontal along the eave and v runs up the slope. */
  const roofBasis = (wa: V3, wb: V3, wc: V3): { n: V3; u: V3; v: V3 } | null => {
    let n = cross(wa, wb, wc);
    const l = Math.hypot(n[0], n[1], n[2]);
    if (l < 1e-6) return null;
    n = [n[0] / l, n[1] / l, n[2] / l];
    if (n[1] < 0) n = [-n[0], -n[1], -n[2]];
    const hl = Math.hypot(n[0], n[2]);
    const u: V3 = hl > 1e-4 ? [n[2] / hl, 0, -n[0] / hl] : [1, 0, 0];
    let v: V3 = [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]];
    if (v[1] < 0) v = [-v[0], -v[1], -v[2]];
    return { n, u, v };
  };
  const projUV = (p: V3, u: V3, v: V3): [number, number] => [
    (p[0] - EAST_REF_X) * u[0] + (p[2] - EAST_REF_Z) * u[2],
    (p[0] - EAST_REF_X) * v[0] + (p[1] - 75) * v[1] + (p[2] - EAST_REF_Z) * v[2],
  ];
  const roofTri = (a: L3, b: L3, c: L3, collide = true) => {
    const wa = toV(...a), wb = toV(...b), wc = toV(...c);
    const bs = roofBasis(wa, wb, wc);
    if (!bs) return;
    const ua = projUV(wa, bs.u, bs.v), ub = projUV(wb, bs.u, bs.v), uc = projUV(wc, bs.u, bs.v);
    g.tri(wa, wb, wc, bs.n, [ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]]);
    if (collide) ctriW(wa, wb, wc, bs.n);
  };
  const roofQuad = (a: L3, b: L3, c: L3, d: L3, collide = true) => {
    const wa = toV(...a), wb = toV(...b), wc = toV(...c), wd = toV(...d);
    const bs = roofBasis(wa, wb, wc) ?? roofBasis(wa, wc, wd);
    if (!bs) return;
    const ua = projUV(wa, bs.u, bs.v), ub = projUV(wb, bs.u, bs.v);
    const uc = projUV(wc, bs.u, bs.v), ud = projUV(wd, bs.u, bs.v);
    const c1 = cross(wa, wb, wc), c2 = cross(wa, wc, wd);
    if (Math.hypot(c1[0], c1[1], c1[2]) >= 1e-6 && Math.hypot(c2[0], c2[1], c2[2]) >= 1e-6) {
      g.quad(wa, wb, wc, wd, bs.n, [ua[0], ua[1], ub[0], ub[1], uc[0], uc[1], ud[0], ud[1]]);
      if (collide) cquadW(wa, wb, wc, wd, bs.n);
    } else {
      roofTri(a, b, c, collide);
      roofTri(a, c, d, collide);
    }
  };
  /** Sloped ridge or hip cap bar; for horizontal ridges, top sits cleanly at y. */
  const ridgeCap = (a: L3, b: L3, w = 0.14, collide = false) => {
    g.set(P('concrete'), SHAKE_CAP);
    if (Math.abs(a[2] - b[2]) < 1e-4 && (Math.abs(a[0] - b[0]) < 1e-4 || Math.abs(a[1] - b[1]) < 1e-4)) {
      const h = w / 2, y = a[2];
      const t0 = Math.min(a[0], b[0]) - (Math.abs(a[0] - b[0]) < 1e-4 ? h : 0);
      const t1 = Math.max(a[0], b[0]) + (Math.abs(a[0] - b[0]) < 1e-4 ? h : 0);
      const e0 = Math.min(a[1], b[1]) - (Math.abs(a[1] - b[1]) < 1e-4 ? h : 0);
      const e1 = Math.max(a[1], b[1]) + (Math.abs(a[1] - b[1]) < 1e-4 ? h : 0);
      lbox(t0, t1, e0, e1, y - Math.max(0.08, w * 0.9), y, true);
      if (collide) cquad([t0, e0, y], [t1, e0, y], [t1, e1, y], [t0, e1, y], [0, 0, 1]);
    } else {
      g.beam(toV(a[0], a[1], a[2] - 0.02), toV(b[0], b[1], b[2] - 0.02), w * 0.75);
    }
  };

  // Cardinal vertical face builder: u is always +t (for W/E) or +e (for N/S).
  class Face {
    readonly nt: number; readonly ne: number;
    readonly ut: number; readonly ue: number;
    readonly flip: boolean; // true when +u runs right-to-left viewed from outside
    readonly wn: V3;
    constructor(readonly dir: Dir, readonly coord: number) {
      if (dir === 'W') { this.nt = 0; this.ne = -1; this.ut = 1; this.ue = 0; this.flip = false; }
      else if (dir === 'E') { this.nt = 0; this.ne = 1; this.ut = 1; this.ue = 0; this.flip = true; }
      else if (dir === 'S') { this.nt = 1; this.ne = 0; this.ut = 0; this.ue = 1; this.flip = false; }
      else { this.nt = -1; this.ne = 0; this.ut = 0; this.ue = 1; this.flip = true; }
      this.wn = toN(this.nt, this.ne, 0);
    }
    lp(u: number, y: number, out = 0): L3 {
      if (this.dir === 'W' || this.dir === 'E') return [u, this.coord + this.ne * out, y];
      return [this.coord + this.nt * out, u, y];
    }
    wp(u: number, y: number, out = 0): V3 { return toV(...this.lp(u, y, out)); }
    sOf(u: number) { return this.flip ? -u : u; }
    /** Triangulated polygon with optional holes in (u, y) coordinates. */
    poly(contour: Pt[], holes: Pt[][] = [], out = 0, uvScale = 1) {
      const toV2 = (pts: Pt[], wantCW: boolean) => {
        const arr = pts.map(([u, y]) => new THREE.Vector2(this.sOf(u), y));
        if (THREE.ShapeUtils.isClockWise(arr) !== wantCW) arr.reverse();
        return arr;
      };
      const c = toV2(contour, false);
      const hs = holes.map(h => toV2(h, true));
      const all = [...c, ...hs.flat()];
      const tris = THREE.ShapeUtils.triangulateShape(c, hs);
      for (const [i, j, m] of tris) {
        const A = all[i], B = all[j], C = all[m];
        const area2 = Math.abs((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x));
        if (area2 < 1e-6) continue;
        const uA = this.flip ? -A.x : A.x, uB = this.flip ? -B.x : B.x, uC = this.flip ? -C.x : C.x;
        g.tri(
          this.wp(uA, A.y, out), this.wp(uB, B.y, out), this.wp(uC, C.y, out), this.wn,
          [A.x * uvScale, (A.y - 70) * uvScale, B.x * uvScale, (B.y - 70) * uvScale, C.x * uvScale, (C.y - 70) * uvScale],
        );
      }
    }
    /** Proud rectangular bar from o0 to o1 (omits hidden back face; caps controls side/end faces). */
    bar(u0: number, u1: number, y0: number, y1: number, o0: number, o1: number, ends: 'all' | 'lr' | 'tb' | 'none' = 'all') {
      const w = u1 - u0, h = y1 - y0, d = o1 - o0;
      if (w < 1e-4 || h < 1e-4 || d < 1e-4) return;
      const a = this.lp(u0, y0, o1), b = this.lp(u1, y0, o1), c = this.lp(u1, y1, o1), e = this.lp(u0, y1, o1);
      lquad(a, b, c, e, [this.nt, this.ne, 0], [0, 0, w, 0, w, h, 0, h]);
      if (ends === 'all' || ends === 'tb') {
        lquad(this.lp(u0, y1, o0), this.lp(u1, y1, o0), c, e, [0, 0, 1], [0, 0, w, 0, w, d, 0, d]);
        lquad(this.lp(u0, y0, o0), this.lp(u1, y0, o0), b, a, [0, 0, -1], [0, 0, w, 0, w, d, 0, d]);
      }
      if (ends === 'all' || ends === 'lr') {
        lquad(this.lp(u0, y0, o0), a, e, this.lp(u0, y1, o0), [-this.ut, -this.ue, 0], [0, 0, d, 0, d, h, 0, h]);
        lquad(this.lp(u1, y0, o0), b, c, this.lp(u1, y1, o0), [this.ut, this.ue, 0], [0, 0, d, 0, d, h, 0, h]);
      }
    }
    /** Diagonal proud timber strut (front + 2 sloped sides, no back face). */
    diag(u0: number, y0: number, u1: number, y1: number, w: number, o0: number, o1: number, caps = false) {
      const du = u1 - u0, dy = y1 - y0, L = Math.hypot(du, dy);
      if (L < 1e-4) return;
      const pu = -dy / L, py = du / L, hw = w / 2, d = o1 - o0;
      const q = (u: number, y: number, sg: number, o: number) => this.lp(u + pu * hw * sg, y + py * hw * sg, o);
      lquad(q(u0, y0, -1, o1), q(u1, y1, -1, o1), q(u1, y1, 1, o1), q(u0, y0, 1, o1), [this.nt, this.ne, 0], [0, 0, L, 0, L, w, 0, w]);
      lquad(q(u0, y0, 1, o0), q(u1, y1, 1, o0), q(u1, y1, 1, o1), q(u0, y0, 1, o1), [this.ut * pu, this.ue * pu, py], [0, 0, L, 0, L, d, 0, d]);
      lquad(q(u0, y0, -1, o0), q(u1, y1, -1, o0), q(u1, y1, -1, o1), q(u0, y0, -1, o1), [-this.ut * pu, -this.ue * pu, -py], [0, 0, L, 0, L, d, 0, d]);
      if (caps) {
        const tu = du / L, ty = dy / L;
        lquad(q(u0, y0, -1, o0), q(u0, y0, 1, o0), q(u0, y0, 1, o1), q(u0, y0, -1, o1), [-this.ut * tu, -this.ue * tu, -ty], [0, 0, w, 0, w, d, 0, d]);
        lquad(q(u1, y1, -1, o0), q(u1, y1, 1, o0), q(u1, y1, 1, o1), q(u1, y1, -1, o1), [this.ut * tu, this.ue * tu, ty], [0, 0, w, 0, w, d, 0, d]);
      }
    }
    /** Emits a single interior-mapped GLASS pane, clamping vA.x <= 1.48 for wide panes. */
    glass(u0: number, u1: number, y0: number, y1: number, out: number, frameCol: V3, lit = false) {
      const w = u1 - u0, h = y1 - y0;
      if (w < 0.02 || h < 0.02) return;
      const uL = this.flip ? u1 : u0, uR = this.flip ? u0 : u1;
      const a = this.wp(uL, y0, out), b = this.wp(uR, y0, out), c = this.wp(uR, y1, out), d = this.wp(uL, y1, out);
      if (w > 1.5) {
        g.set(GLASS, frameCol, 1.48, h, lit ? 3 : 2);
        g.quad(a, b, c, d, this.wn, [0.06, 0, 1.42, 0, 1.42, h, 0.06, h]);
      } else {
        g.set(GLASS, frameCol, w, h, lit ? 3 : 2);
        g.quad(a, b, c, d, this.wn, [0, 0, w, 0, w, h, 0, h]);
      }
    }
    /** Cuts openings into a wall contour and builds reveals, glazing/panels, frames, and muntins. */
    wall(contour: Pt[], ops: Opening[], mat: number, color: V3, uvScale = 1, out = 0) {
      const holes = ops.map(o => rectPts(o.uc - o.w / 2, o.uc + o.w / 2, o.y0, o.y1));
      g.set(mat, color);
      this.poly(contour, holes, out, uvScale);
      for (const o of ops) this.opening(o, out, mat);
    }
    opening(o: Opening, out: number, wallMat: number) {
      const u0 = o.uc - o.w / 2, u1 = o.uc + o.w / 2, y0 = o.y0, y1 = o.y1;
      const w = o.w, h = y1 - y0, kind = o.kind ?? 'win', rec = o.rec ?? 0.10;
      const fc = o.frameCol ?? TIMBER;
      const rMat = o.revealMat ?? (wallMat === P('stone') ? P('stone') : P('stucco'));
      const rCol = o.revealCol ?? (wallMat === P('stone') ? SAND_D : STUCCO_D);
      // 4 reveal faces
      g.set(rMat, rCol);
      const ob = out - rec;
      lquad(this.lp(u0, y0, ob), this.lp(u0, y0, out), this.lp(u0, y1, out), this.lp(u0, y1, ob), [this.ut, this.ue, 0], [0, 0, rec, 0, rec, h, 0, h]);
      lquad(this.lp(u1, y0, ob), this.lp(u1, y0, out), this.lp(u1, y1, out), this.lp(u1, y1, ob), [-this.ut, -this.ue, 0], [0, 0, rec, 0, rec, h, 0, h]);
      lquad(this.lp(u0, y1, ob), this.lp(u1, y1, ob), this.lp(u1, y1, out), this.lp(u0, y1, out), [0, 0, -1], [0, 0, w, 0, w, rec, 0, rec]);
      if (kind !== 'door' && kind !== 'french') {
        lquad(this.lp(u0, y0, ob), this.lp(u1, y0, ob), this.lp(u1, y0, out), this.lp(u0, y0, out), [0, 0, 1], [0, 0, w, 0, w, rec, 0, rec]);
      } else {
        g.set(P('concrete'), CONC_STEP);
        lquad(this.lp(u0, y0, ob), this.lp(u1, y0, ob), this.lp(u1, y0, out), this.lp(u0, y0, out), [0, 0, 1], [0, 0, w, 0, w, rec, 0, rec]);
      }

      if (kind === 'board' || kind === 'panel') {
        g.set(o.panelMat ?? P('concrete'), o.panelCol ?? BOARD);
        lquad(this.lp(u0, y0, ob), this.lp(u1, y0, ob), this.lp(u1, y1, ob), this.lp(u0, y1, ob), [this.nt, this.ne, 0], [0, 0, w, 0, w, h, 0, h]);
        if (o.frameCol) {
          g.set(P('concrete'), fc);
          const ft = 0.04, fo = ob + 0.035;
          this.bar(u0, u1, y0, y0 + ft, ob, fo, 'tb');
          this.bar(u0, u1, y1 - ft, y1, ob, fo, 'tb');
          this.bar(u0, u0 + ft, y0 + ft, y1 - ft, ob, fo, 'lr');
          this.bar(u1 - ft, u1, y0 + ft, y1 - ft, ob, fo, 'lr');
        }
        if (o.sill ?? (kind === 'board')) {
          g.set(P('concrete'), o.sillCol ?? TIMBER);
          this.bar(u0 - 0.04, u1 + 0.04, y0 - 0.07, y0 + 0.01, ob, out + 0.055, 'all');
        }
        return;
      }

      if (kind === 'door') {
        g.set(o.panelMat ?? P('concrete'), o.panelCol ?? DOOR_BLK);
        lquad(this.lp(u0, y0, ob), this.lp(u1, y0, ob), this.lp(u1, y1, ob), this.lp(u0, y1, ob), [this.nt, this.ne, 0], [0, 0, w, 0, w, h, 0, h]);
        g.set(P('concrete'), fc);
        const ft = 0.05, fo = ob + 0.04;
        this.bar(u0, u1, y1 - ft, y1, ob, fo, 'tb');
        this.bar(u0, u0 + ft, y0, y1 - ft, ob, fo, 'lr');
        this.bar(u1 - ft, u1, y0, y1 - ft, ob, fo, 'lr');
        return;
      }

      // Glazed window or French door
      const sashes = o.sashes ?? 2;
      const ft = kind === 'french' ? 0.065 : 0.05;
      const fo = ob + Math.min(0.055, rec * 0.65);
      const kick = o.kickH ?? (kind === 'french' ? 0.34 : 0);
      const trH = o.transomH ?? 0;
      const gy0 = y0 + (kick > 0 ? kick : ft);
      const gy1 = y1 - ft - (trH > 0 ? trH : 0);
      const mw = 0.055;
      const sw = sashes === 2 ? (w - 2 * ft - mw) / 2 : (w - 2 * ft);

      if (kick > 0) {
        g.set(P('concrete'), fc);
        this.bar(u0 + ft, u1 - ft, y0, y0 + kick, ob, ob + 0.03, 'tb');
      }
      if (trH > 0) {
        const ty0 = gy1 + 0.045, ty1 = y1 - ft;
        g.set(P('concrete'), TRANSOM_GL);
        lquad(this.lp(u0 + ft, ty0, ob + 0.004), this.lp(u1 - ft, ty0, ob + 0.004), this.lp(u1 - ft, ty1, ob + 0.004), this.lp(u0 + ft, ty1, ob + 0.004), [this.nt, this.ne, 0], [0, 0, w, 0, w, trH, 0, trH]);
        // Subtle leaded-glass diamond and transom bar
        g.set(P('concrete'), fc);
        this.bar(u0 + ft, u1 - ft, gy1, ty0, ob, fo, 'tb');
        const um = (u0 + u1) / 2, ym = (ty0 + ty1) / 2, du = (u1 - u0 - 2 * ft) * 0.38, dy = (ty1 - ty0) * 0.38;
        g.set(P('concrete'), MUNT_DK);
        this.diag(um - du, ym, um, ym + dy, 0.02, ob + 0.004, ob + 0.022);
        this.diag(um, ym + dy, um + du, ym, 0.02, ob + 0.004, ob + 0.022);
        this.diag(um + du, ym, um, ym - dy, 0.02, ob + 0.004, ob + 0.022);
        this.diag(um, ym - dy, um - du, ym, 0.02, ob + 0.004, ob + 0.022);
      }

      // Outer frame and center mullion
      g.set(P('concrete'), fc);
      this.bar(u0, u1, y0, y0 + ft, ob, fo, 'tb');
      this.bar(u0, u1, y1 - ft, y1, ob, fo, 'tb');
      this.bar(u0, u0 + ft, y0 + ft, y1 - ft, ob, fo, 'lr');
      this.bar(u1 - ft, u1, y0 + ft, y1 - ft, ob, fo, 'lr');
      if (sashes === 2) {
        this.bar(o.uc - mw / 2, o.uc + mw / 2, y0 + ft, gy1, ob, fo, 'lr');
      }

      const mx = o.mx ?? 1, my = o.my ?? 1;
      const mcArr: [V3, V3] = Array.isArray(o.muntCol) && Array.isArray(o.muntCol[0])
        ? o.muntCol as [V3, V3]
        : [(o.muntCol as V3 | undefined) ?? MUNT_DK, (o.muntCol as V3 | undefined) ?? MUNT_DK];
      const litArr: [boolean, boolean] = Array.isArray(o.lit) ? o.lit : [!!o.lit, !!o.lit];
      const sameMunt = mcArr[0] === mcArr[1];
      const mt = 0.024, mo = ob + 0.026;

      for (let si = 0; si < sashes; si++) {
        const su0 = u0 + ft + si * (sw + mw), su1 = su0 + sw;
        // Extend glass slightly into frame so GLASS's 0.05 m border tucks beneath the sash.
        this.glass(su0 - 0.03, su1 + 0.03, gy0 - 0.03, gy1 + 0.03, ob + 0.003, fc, litArr[si]);
        if (mx > 1) {
          g.set(P('concrete'), mcArr[si]);
          for (let i = 1; i < mx; i++) {
            const mu = su0 + (sw * i) / mx;
            this.bar(mu - mt / 2, mu + mt / 2, gy0, gy1, ob + 0.004, mo, 'lr');
          }
        }
        if (my > 1 && !sameMunt) {
          g.set(P('concrete'), mcArr[si]);
          for (let j = 1; j < my; j++) {
            const myp = gy0 + ((gy1 - gy0) * j) / my;
            this.bar(su0, su1, myp - mt / 2, myp + mt / 2, ob + 0.004, mo, 'tb');
          }
        }
      }
      if (my > 1 && sameMunt) {
        g.set(P('concrete'), mcArr[0]);
        for (let j = 1; j < my; j++) {
          const myp = gy0 + ((gy1 - gy0) * j) / my;
          this.bar(u0 + ft, u1 - ft, myp - mt / 2, myp + mt / 2, ob + 0.004, mo, 'tb');
        }
      }

      if (o.sill ?? (kind === 'win')) {
        g.set(P('concrete'), o.sillCol ?? fc);
        this.bar(u0 - 0.045, u1 + 0.045, y0 - 0.08, y0 + 0.005, ob, out + 0.06, 'all');
      }
      if (o.lintelCol) {
        g.set(P('concrete'), o.lintelCol);
        this.bar(u0 - 0.06, u1 + 0.06, y1, y1 + 0.14, out, out + 0.035, 'all');
      }
      if (o.surround) {
        const st = o.surround;
        g.set(P('concrete'), fc);
        this.bar(u0 - st, u1 + st, y1, y1 + st * 1.1, out, out + 0.05, 'all');
        this.bar(u0 - st, u0, y0, y1, out, out + 0.045, 'all');
        this.bar(u1, u1 + st, y0, y1, out, out + 0.045, 'all');
      }
    }
    /** Triangular horizontal-louvered gable apex vent. */
    triLouver(uc: number, hw: number, y0: number, y1: number, out: number, slatCol: V3, nSlats = 5) {
      g.set(P('concrete'), TIMBER_D);
      this.poly([[uc - hw, y0], [uc + hw, y0], [uc, y1]], [], out + 0.012);
      g.set(P('concrete'), slatCol);
      const H = y1 - y0;
      for (let i = 0; i < nSlats; i++) {
        const f = (i + 0.5) / (nSlats + 0.4);
        const sy = y0 + H * f, shw = hw * (1 - f) - 0.03;
        if (shw > 0.04) this.bar(uc - shw, uc + shw, sy - 0.022, sy + 0.022, out + 0.012, out + 0.038, 'tb');
      }
    }
    /** Signature 3 small dark triangles (1 top, 2 bottom) inside SW-bay dormer tympanums. */
    threeTris(uc: number, hw: number, y0: number, y1: number, out = 0.018) {
      const H = y1 - y0, tw = hw * 0.24, th = H * 0.21;
      g.set(P('concrete'), TIMBER);
      const tri = (cx: number, by: number) =>
        this.poly([[cx - tw, by], [cx + tw, by], [cx, by + th]], [], out);
      tri(uc, y0 + H * 0.48);
      tri(uc - hw * 0.30, y0 + H * 0.16);
      tri(uc + hw * 0.30, y0 + H * 0.16);
    }
    /** Alternating sandstone corner quoins. */
    quoins(uEdge: number, inward: 1 | -1, y0: number, y1: number, n = 10, wLong = 0.42, wShort = 0.26, out = 0.032) {
      const ch = (y1 - y0) / n;
      for (let i = 0; i < n; i++) {
        const w = i % 2 === 0 ? wLong : wShort;
        const a = inward > 0 ? uEdge : uEdge - w, b = inward > 0 ? uEdge + w : uEdge;
        g.set(P('stone'), i % 3 === 0 ? SAND_D : SAND);
        this.bar(a, b, y0 + i * ch + 0.008, y0 + (i + 1) * ch - 0.008, 0, out, 'all');
      }
    }
    /** Closed dark eave overhang (soffit + fascia + gutter + flared shingle lip), split around gaps. */
    eave(u0: number, u1: number, y: number, ov = 0.20, fh = 0.14, gaps: [number, number][] = [], flareSlope = 1.1) {
      const sorted = [...gaps].sort((a, b) => a[0] - b[0]);
      let cur = u0;
      const seg = (a: number, b: number) => {
        if (b - a < 0.05) return;
        g.set(P('concrete'), TIMBER);
        this.bar(a, b, y - fh, y, -0.03, ov, 'all');
        // Small gutter strip along outer fascia
        g.set(P('concrete'), TIMBER_D);
        this.bar(a, b, y - 0.07, y + 0.02, ov, ov + 0.055, 'all');
        // Gentle flared dark-shake skirt bridging the wall-line roof slope out over the fascia
        if (flareSlope > 0) {
          const inset = 0.18, yIn = y + inset * flareSlope;
          g.set(P('shingle'), SHAKE);
          roofQuad(this.lp(a, y, ov), this.lp(b, y, ov), this.lp(b, yIn, -inset), this.lp(a, yIn, -inset), false);
          // Close tiny triangular side ends of the flared skirt (e.g. beside wall-dormers)
          g.set(P('concrete'), TIMBER);
          ltri(this.lp(a, y, -0.01), this.lp(a, y, ov), this.lp(a, yIn, -inset), [-this.ut, -this.ue, 0], [0, 0, ov, 0, 0, yIn - y]);
          ltri(this.lp(b, y, -0.01), this.lp(b, y, ov), this.lp(b, yIn, -inset), [this.ut, this.ue, 0], [0, 0, ov, 0, 0, yIn - y]);
        }
      };
      for (const [ga, gb] of sorted) {
        if (ga > cur) seg(cur, Math.min(ga, u1));
        cur = Math.max(cur, gb);
      }
      if (cur < u1) seg(cur, u1);
    }
    /** Dark plumb-cut sloped bargeboards with closed soffit tucked snugly beneath a gable rake. */
    rake(u0: number, y0: number, um: number, ym: number, u1: number, y1: number, ov = 0.20, w = 0.18, o0 = -0.04) {
      g.set(P('concrete'), TIMBER);
      const d = ov - o0;
      if (d < 1e-4) return;
      const run = (a0: number, ya0: number, b0: number, yb0: number) => {
        const [a, ya, b, yb] = a0 <= b0 ? [a0, ya0, b0, yb0] : [b0, yb0, a0, ya0];
        const du = b - a, dy = yb - ya, L = Math.hypot(du, dy);
        if (du < 1e-3) return;
        const drop = (w * 0.5) * L / du;
        const vh = 2 * drop;
        const aTF = this.lp(a, ya, ov), bTF = this.lp(b, yb, ov);
        const aBF = this.lp(a, ya - vh, ov), bBF = this.lp(b, yb - vh, ov);
        const aTB = this.lp(a, ya, o0), bTB = this.lp(b, yb, o0);
        const aBB = this.lp(a, ya - vh, o0), bBB = this.lp(b, yb - vh, o0);
        // Front face, back face (closes exposed side-eave tails), downward soffit, and plumb end caps.
        // Top face is omitted because the matching shingle roofQuad spans the exact [a, ya]->[b, yb] plane.
        lquad(aBF, bBF, bTF, aTF, [this.nt, this.ne, 0], [0, 0, L, 0, L, w, 0, w]);
        lquad(aBB, bBB, bTB, aTB, [-this.nt, -this.ne, 0], [0, 0, L, 0, L, w, 0, w]);
        lquad(aBB, bBB, bBF, aBF, [this.ut * (dy / L), this.ue * (dy / L), -du / L], [0, 0, L, 0, L, d, 0, d]);
        lquad(aBB, aBF, aTF, aTB, [-this.ut, -this.ue, 0], [0, 0, d, 0, d, vh, 0, vh]);
        lquad(bBB, bBF, bTF, bTB, [this.ut, this.ue, 0], [0, 0, d, 0, d, vh, 0, vh]);
      };
      run(u0, y0, um, ym);
      run(um, ym, u1, y1);
    }
  }

  /** Builds a watertight hipped wall-dormer (front wall tab is cut into the parent Face). */
  const hipDormer = (
    dir: Dir, wallCoord: number, uc: number, bw: number,
    yEave: number, yHead: number, yCap: number, roofSlope: number,
    frontSelf?: { yBase: number; op: Opening },
  ) => {
    const f = new Face(dir, wallCoord);
    const u0 = uc - bw / 2, u1 = uc + bw / 2;
    const dHead = (yHead - yEave) / roofSlope + 0.18;
    const dCap = (yCap - yEave) / roofSlope + 0.22;
    const ov = 0.12;
    if (frontSelf) {
      f.wall(rectPts(u0, u1, frontSelf.yBase, yHead), [frontSelf.op], P('stucco'), STUCCO);
    }
    // Side cheeks (triangular, tucked slightly below the roof slope)
    g.set(P('stucco'), STUCCO);
    const yb = (frontSelf ? frontSelf.yBase : yEave) - 0.12;
    ltri(f.lp(u0, yb, 0), f.lp(u0, yHead, 0), f.lp(u0, yHead, -dHead), [-f.ut, -f.ue, 0], [0, 0, 0, yHead - yb, dHead, yHead - yb]);
    ltri(f.lp(u1, yb, 0), f.lp(u1, yHead, 0), f.lp(u1, yHead, -dHead), [f.ut, f.ue, 0], [0, 0, 0, yHead - yb, dHead, yHead - yb]);
    // Fascia/soffit collar around dormer front & sides
    g.set(P('concrete'), TIMBER);
    f.bar(u0 - ov, u1 + ov, yHead - 0.08, yHead, -0.02, ov, 'all');
    lquad(f.lp(u0 - ov, yHead - 0.08, ov), f.lp(u0 - ov, yHead - 0.08, -dHead), f.lp(u0, yHead - 0.08, -dHead), f.lp(u0, yHead - 0.08, ov), [0, 0, -1], [0, 0, dHead, 0, dHead, ov, 0, ov]);
    lquad(f.lp(u1, yHead - 0.08, ov), f.lp(u1, yHead - 0.08, -dHead), f.lp(u1 + ov, yHead - 0.08, -dHead), f.lp(u1 + ov, yHead - 0.08, ov), [0, 0, -1], [0, 0, dHead, 0, dHead, ov, 0, ov]);
    lquad(f.lp(u0 - ov, yHead - 0.08, ov), f.lp(u0 - ov, yHead - 0.08, -dHead), f.lp(u0 - ov, yHead, -dHead), f.lp(u0 - ov, yHead, ov), [-f.ut, -f.ue, 0], [0, 0, dHead, 0, dHead, 0.08, 0, 0.08]);
    lquad(f.lp(u1 + ov, yHead - 0.08, ov), f.lp(u1 + ov, yHead - 0.08, -dHead), f.lp(u1 + ov, yHead, -dHead), f.lp(u1 + ov, yHead, ov), [f.ut, f.ue, 0], [0, 0, dHead, 0, dHead, 0.08, 0, 0.08]);
    // 3-slope dark-shake hipped cap
    const hipInset = Math.min(bw * 0.44, (yCap - yHead) * 1.05);
    const pFL = f.lp(u0 - ov, yHead, ov), pFR = f.lp(u1 + ov, yHead, ov);
    const pBL = f.lp(u0 - ov, yHead, -dHead), pBR = f.lp(u1 + ov, yHead, -dHead);
    const rF = f.lp(uc, yCap, ov - hipInset), rB = f.lp(uc, yCap, -dCap);
    g.set(P('shingle'), SHAKE);
    roofTri(pFL, pFR, rF, false);
    roofQuad(pBL, pFL, rF, rB, false);
    roofQuad(pFR, pBR, rB, rF, false);
    ridgeCap(rF, rB, 0.09, false);
  };

  /** Builds a watertight gabled dormer (either standalone on a roof slope or pointed wall-dormer). */
  const gableDormer = (
    dir: Dir, frontCoord: number, uc: number, bw: number,
    yBase: number, ySh: number, yPeak: number, dSh: number, dPeak: number,
    opts: { op?: Opening; threeTri?: boolean; vent?: boolean; darkLouver?: boolean; ov?: number; skipFront?: boolean } = {},
  ) => {
    const f = new Face(dir, frontCoord);
    const hw = bw / 2, u0 = uc - hw, u1 = uc + hw, ov = opts.ov ?? 0.14;
    if (!opts.skipFront) {
      const contour: Pt[] = ySh > yBase + 0.01
        ? [[u0, yBase], [u1, yBase], [u1, ySh], [uc, yPeak], [u0, ySh]]
        : [[u0, ySh], [u1, ySh], [uc, yPeak]];
      f.wall(contour, opts.op ? [opts.op] : [], P('stucco'), STUCCO);
    }
    if (opts.threeTri) f.threeTris(uc, hw * 0.86, ySh + 0.04, yPeak - 0.10, 0.02);
    if (opts.vent) {
      g.set(P('concrete'), TIMBER_D);
      f.bar(uc - 0.11, uc + 0.11, yPeak - 0.42, yPeak - 0.24, 0, 0.03, 'all');
    }
    if (opts.darkLouver) {
      f.triLouver(uc, hw * 0.42, ySh + (yPeak - ySh) * 0.56, yPeak - 0.12, 0.0, MUNT_MID, 4);
    }
    // Side cheeks
    if (ySh > yBase + 0.01 && dSh > 0.02) {
      g.set(P('stucco'), STUCCO);
      const yb = yBase - 0.12;
      ltri(f.lp(u0, yb, 0), f.lp(u0, ySh, 0), f.lp(u0, ySh, -dSh), [-f.ut, -f.ue, 0], [0, 0, 0, ySh - yb, dSh, ySh - yb]);
      ltri(f.lp(u1, yb, 0), f.lp(u1, ySh, 0), f.lp(u1, ySh, -dSh), [f.ut, f.ue, 0], [0, 0, 0, ySh - yb, dSh, ySh - yb]);
    }
    // 2-slope dark-shake gable roof + bargeboards + closed side soffits
    const slope = (yPeak - ySh) / hw;
    const eOv = 0.10, yE = ySh - slope * eOv;
    const pFL = f.lp(u0 - eOv, yE, ov), pBL = f.lp(u0 - eOv, yE, -Math.max(dSh, 0.15));
    const pFR = f.lp(u1 + eOv, yE, ov), pBR = f.lp(u1 + eOv, yE, -Math.max(dSh, 0.15));
    const rF = f.lp(uc, yPeak, ov), rB = f.lp(uc, yPeak, -dPeak);
    g.set(P('shingle'), SHAKE);
    roofQuad(pBL, pFL, rF, rB, false);
    roofQuad(pFR, pBR, rB, rF, false);
    f.rake(u0 - eOv, yE, uc, yPeak, u1 + eOv, yE, ov, 0.13);
    // Side eave soffit strips
    if (dSh > 0.05) {
      g.set(P('concrete'), TIMBER);
      lquad(f.lp(u0 - eOv, yE, ov), f.lp(u0 - eOv, yE, -dSh), f.lp(u0, yE, -dSh), f.lp(u0, yE, ov), [0, 0, -1], [0, 0, dSh, 0, dSh, eOv, 0, eOv]);
      lquad(f.lp(u1, yE, ov), f.lp(u1, yE, -dSh), f.lp(u1 + eOv, yE, -dSh), f.lp(u1 + eOv, yE, ov), [0, 0, -1], [0, 0, dSh, 0, dSh, eOv, 0, eOv]);
    }
    ridgeCap(rF, rB, 0.09, false);
  };

  // Queued ring-frieze quads merged into a single alpha-tested mesh.
  const rfPos: number[] = [], rfNor: number[] = [], rfUv: number[] = [], rfIdx: number[] = [];
  const ironRail = (
    t0: number, e0: number, t1: number, e1: number, y0: number, h: number,
    opts: { frieze?: boolean; spacing?: number; posts?: number; y1?: number; collide?: boolean } = {},
  ) => {
    const dt = t1 - t0, de = e1 - e0, L = Math.hypot(dt, de);
    if (L < 0.1) return;
    const yEnd = opts.y1 ?? y0;
    const at = (u: number): L3 => [t0 + dt * u, e0 + de * u, y0 + (yEnd - y0) * u];
    const bar = (dy: number, th: number) => {
      const a = at(0), b = at(1);
      g.beam(toV(a[0], a[1], a[2] + dy), toV(b[0], b[1], b[2] + dy), th);
    };
    g.set(P('concrete'), IRON);
    bar(0.08, 0.03);
    bar(h, 0.038);
    const fH = opts.frieze ? 0.15 : 0;
    if (opts.frieze) bar(h - fH, 0.028);
    const nPosts = opts.posts ?? Math.max(2, Math.round(L / 1.8) + 1);
    for (let i = 0; i < nPosts; i++) {
      const p = at(i / (nPosts - 1));
      vpost(p[0], p[1], 0.045, p[2], p[2] + h + 0.02);
    }
    const sp = opts.spacing ?? 0.17;
    const nPick = Math.max(1, Math.floor(L / sp));
    for (let i = 1; i < nPick; i++) {
      const p = at(i / nPick);
      vpost(p[0], p[1], 0.018, p[2] + 0.08, p[2] + h - fH);
    }
    if (opts.frieze && Math.abs(yEnd - y0) < 1e-3) {
      const base = rfPos.length / 3;
      const yb = y0 + h - fH + 0.01, yt = y0 + h - 0.01;
      const ne = -dt / L, nt = de / L;
      rfPos.push(e0, yb, t0, e1, yb, t1, e1, yt, t1, e0, yt, t0);
      for (let i = 0; i < 4; i++) rfNor.push(ne, 0, nt);
      const rep = L / 0.28;
      rfUv.push(0, 0, rep, 0, rep, 1, 0, 1);
      rfIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    if (opts.collide) {
      const a = at(0), b = at(1);
      const nt = de / L, ne = -dt / L;
      cquad([a[0], a[1], a[2]], [b[0], b[1], b[2]], [b[0], b[1], b[2] + h], [a[0], a[1], a[2] + h], [nt, ne, 0]);
    }
  };

  /** Small wall sconce in Kit (dark housing + warm night-emissive lens). */
  const sconce = (t: number, e: number, y: number, dir: Dir, oval = false) => {
    const dt = dir === 'S' ? 1 : dir === 'N' ? -1 : 0;
    const de = dir === 'E' ? 1 : dir === 'W' ? -1 : 0;
    const ry = (dir === 'E' || dir === 'W') ? Math.PI / 2 : 0;
    if (oval) {
      k.box(0.24, 0.12, 0.06, { p: [e + de * 0.03, y, t + dt * 0.03], r: [0, ry, 0], c: '#262428', g: 0.5, m: 0.2 });
      k.sph(0.065, { p: [e + de * 0.06, y, t + dt * 0.06], r: [0, ry, 0], s: [1.4, 0.65, 0.7], c: '#d8be88', g: 0.35, e: 1.8 }, 8);
    } else {
      k.box(0.20, 0.13, 0.08, { p: [e + de * 0.04, y + 0.03, t + dt * 0.04], r: [0, ry, 0], c: '#232327', g: 0.55, m: 0.25 });
      k.box(0.14, 0.06, 0.06, { p: [e + de * 0.04, y - 0.045, t + dt * 0.04], r: [0, ry, 0], c: '#d8c290', g: 0.35, e: 1.6 });
    }
  };

  /** Places a matte CanvasTexture decal in localGroup (x = e, y, z = t). */
  const addDecal = (tex: THREE.CanvasTexture | null, name: string, w: number, h: number, t: number, e: number, y: number, ry: number) => {
    if (!tex) return;
    const mat = new THREE.MeshStandardMaterial({
      map: tex, roughness: 0.88, metalness: 0,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.name = name;
    m.position.set(e, y, t);
    m.rotation.y = ry;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    localGroup.add(m);
  };

  /** Tall fluted Tudor brick-and-stone chimney on the east roof slope. */
  const tudorChimney = (tc: number, ec: number, yTop: number) => {
    const yBase = 75.50, yBand = 79.60, yCrown = yTop - 1.35, yCap = yTop - 0.50;
    // Sandstone lower stack
    g.set(P('stone'), SAND);
    lbox(tc - 0.66, tc + 0.66, ec - 0.52, ec + 0.52, yBase, yBand);
    // Cream cast-stone shoulder band
    g.set(P('concrete'), CAST_STONE);
    lbox(tc - 0.62, tc + 0.62, ec - 0.48, ec + 0.48, yBand, yBand + 0.24, true);
    // Clustered red-brown brick shaft
    g.set(P('brick'), BRICK_CHIM);
    lbox(tc - 0.54, tc + 0.54, ec - 0.40, ec + 0.40, yBand + 0.24, yCrown);
    // Cream vertical stone corner and center ribs (leaving brick visible on all 4 faces)
    g.set(P('concrete'), CAST_STONE);
    for (const dt of [-0.51, 0.51]) {
      for (const de of [-0.37, 0.37]) {
        lbox(tc + dt - 0.05, tc + dt + 0.05, ec + de - 0.05, ec + de + 0.05, yBand + 0.24, yCrown);
      }
      lbox(tc + dt - 0.05, tc + dt + 0.05, ec - 0.045, ec + 0.045, yBand + 0.24, yCrown);
    }
    for (const de of [-0.39, 0.39]) {
      lbox(tc - 0.045, tc + 0.045, ec + de - 0.04, ec + de + 0.04, yBand + 0.24, yCrown);
    }
    // Tall cream cast-stone crown
    lbox(tc - 0.58, tc + 0.58, ec - 0.44, ec + 0.44, yCrown, yCap, true);
    for (const dt of [-0.36, 0, 0.36]) {
      lbox(tc + dt - 0.14, tc + dt + 0.14, ec - 0.47, ec + 0.47, yCrown + 0.08, yCap - 0.06);
    }
    // 3 short buff/terracotta chimney pots in Kit
    for (const dt of [-0.34, 0, 0.34]) {
      k.cyl(0.11, 0.13, 0.50, { p: [ec, yCap + 0.25, tc + dt], c: '#9e6b4c', g: 0.85 }, 10);
    }
    cbox(tc - 0.60, tc + 0.60, ec - 0.46, ec + 0.46, yBase, yCap);
  };

  // =========================================================================
  // 1. WEST FACADE - BAY W1 (NW projecting wing: t = -5.70..3.55, e = 31.12)
  // =========================================================================
  // Compute W1 alcove sealed floor height so the 2 m terrain mesh never pokes through.
  let maxAlcSurf = -Infinity;
  for (let t = 1.60; t <= 3.551; t += 0.15) {
    for (let e = 31.12; e <= 32.601; e += 0.15) {
      maxAlcSurf = Math.max(maxAlcSurf, tSurf(t, e));
    }
  }
  maxAlcSurf = Math.max(maxAlcSurf, tSurf(1.60, 32.60));
  const yAlcFloor = Math.max(70.30, Math.ceil((maxAlcSurf + 0.025) * 100) / 100);

  const fW1 = new Face('W', E_NW_W);
  // Level B (Y_SKIRT..73.00): t = -5.70..1.60 with 5-pane horizontal ribbon window
  const ribbonOps: Opening[] = [];
  const ribT0 = -3.90, ribW = 4.70 / 5;
  for (let i = 0; i < 5; i++) {
    ribbonOps.push({
      uc: ribT0 + (i + 0.5) * ribW, w: ribW - 0.05, y0: 71.72, y1: 72.28,
      kind: 'panel', rec: 0.10, frameCol: FRAME_LT, sill: false,
      panelMat: P('plaster'), panelCol: i < 3 ? PLY_ORG : PLY_DUST,
    });
  }
  fW1.wall(rectPts(T_N, 1.60, Y_SKIRT, Y_NW_F1), ribbonOps, P('stucco'), STUCCO_B);
  // Thin light-grey outer frame uniting the 5-pane ribbon
  g.set(P('concrete'), FRAME_LT);
  fW1.bar(-3.93, 0.83, 71.68, 71.72, -0.02, 0.02, 'all');
  fW1.bar(-3.93, 0.83, 72.28, 72.32, -0.02, 0.02, 'all');

  // W1 recessed SW corner alcove (t = 1.60..3.55, e = 31.12..32.60, y = yAlcFloor..73.00)
  g.set(P('concrete'), CONC_STEP);
  lbox(1.56, T_NW_S, E_NW_W, 32.64, Y_SKIRT, yAlcFloor);
  cbox(1.60, T_NW_S, E_NW_W, 32.60, Y_SKIRT, yAlcFloor);
  // Dark floor mat/grate
  g.set(P('concrete'), CONC_MAT);
  lbox(1.78, 3.18, 31.28, 32.42, yAlcFloor, yAlcFloor + 0.015);
  // Square off-white stucco corner pier at (3.55, 31.12)
  g.set(P('stucco'), STUCCO_B);
  lbox(3.25, T_NW_S, E_NW_W, 31.42, Y_SKIRT, Y_NW_F1);
  cbox(3.25, T_NW_S, E_NW_W, 31.42, Y_SKIRT, Y_NW_F1);
  // Alcove north inner wall (t = 1.60, facing +t) with dark door
  const fAlcN = new Face('S', 1.60);
  fAlcN.wall(rectPts(E_NW_W, 32.64, yAlcFloor - 0.10, Y_NW_F1 + 0.04), [
    { uc: 31.94, w: 0.88, y0: yAlcFloor, y1: yAlcFloor + 2.05, kind: 'door', rec: 0.08, panelCol: DOOR_BLK },
  ], P('stucco'), STUCCO_D);
  k.sph(0.032, { p: [31.62, yAlcFloor + 0.96, 1.56], c: '#8e9094', g: 0.35, m: 0.6 }, 8);
  // Alcove east inner wall (e = 32.60, facing -e)
  const fAlcE = new Face('W', 32.60);
  fAlcE.wall(rectPts(1.56, T_NW_S, yAlcFloor - 0.10, Y_NW_F1 + 0.04), [], P('stucco'), STUCCO_D);
  // Alcove ceiling (ny = -1) + downward -Y ceiling collider + shadow-blocker 0.35 m above
  g.set(P('stucco'), STUCCO_D);
  flatRect(1.56, T_NW_S, E_NW_W, 32.64, Y_NW_F1, -1, true);
  flatRect(1.40, T_NW_S - 0.03, E_NW_W + 0.03, 32.80, Y_NW_F1 + 0.35, -1, false);
  // Small black keypad/box just north of the alcove
  k.box(0.05, 0.16, 0.11, { p: [E_NW_W - 0.025, 71.90, 1.40], c: '#222226', g: 0.6, m: 0.2 });

  // W1 0.18 m galvanized round duct at t = -5.20, e = 31.12 elbowing down into the well
  {
    const dt = -5.20, dy = 72.42, r = 0.09, galv = { c: '#8f969b', g: 0.42, m: 0.65 };
    k.cyl(0.125, 0.125, 0.04, { p: [E_NW_W - 0.02, dy, dt], r: [0, 0, Math.PI / 2], ...galv }, 12);
    k.cyl(r, r, 0.56, { p: [E_NW_W - 0.28, dy, dt], r: [0, 0, Math.PI / 2], ...galv }, 12);
    // 90-deg segmented elbow curving from -e to -y around (e = 30.56, y = 72.20)
    const er = 0.22, ec = E_NW_W - 0.56, yc = dy - er;
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) / 4) * (Math.PI / 2);
      k.cyl(r * 1.02, r * 1.02, 0.11, {
        p: [ec - Math.sin(a) * er, yc + Math.cos(a) * er, dt],
        r: [0, 0, Math.PI / 2 + a], ...galv,
      }, 10);
    }
    const yBot = 69.80, vh = yc - yBot;
    k.cyl(r, r, vh, { p: [ec - er, yBot + vh / 2, dt], ...galv }, 12);
    // Thin white conduit running parallel just above the duct
    k.cyl(0.018, 0.018, 0.90, { p: [E_NW_W - 0.45, dy + 0.16, dt - 0.14], r: [0, 0, Math.PI / 2], c: '#b8b8b2', g: 0.65 }, 8);
  }

  // W1 F1 + F2 + F3 asymmetric west-facing gable (73.00..83.10)
  const w1Upper: Pt[] = [
    [T_N, Y_NW_F1], [T_NW_S, Y_NW_F1], [T_NW_S, Y_NW_EAVE],
    [T_NW_G1, Y_NW_EAVE], [T_NW_GM, Y_NW_PEAK], [T_N, Y_NW_EAVE],
  ];
  fW1.wall(w1Upper, [
    // F1: 3 paired casements
    { uc: -3.60, w: 1.22, y0: 73.85, y1: 75.20, sashes: 2, mx: 3, my: 4, muntCol: MUNT_LT, sill: false },
    { uc: -1.075, w: 1.22, y0: 73.85, y1: 75.20, sashes: 2, mx: 1, my: 1, sill: false },
    { uc: 1.45, w: 1.22, y0: 73.85, y1: 75.20, sashes: 2, mx: 3, my: 4, muntCol: [MUNT_LT, MUNT_MID], lit: [true, false], sill: false },
    // F2: 2 paired casements (blank center)
    { uc: -3.60, w: 1.25, y0: 76.70, y1: 77.95, sashes: 2, mx: 1, my: 1 },
    { uc: 1.45, w: 1.25, y0: 76.70, y1: 77.95, sashes: 2, mx: 3, my: 4, muntCol: MUNT_DK },
    // F3 gable: 1 centered paired casement
    { uc: T_NW_GM, w: 1.25, y0: 79.70, y1: 80.95, sashes: 2, mx: 2, my: 3, muntCol: MUNT_DK },
  ], P('stucco'), STUCCO);

  // W1 F1 bold half-timbered band (4 blank panels alternating with 3 window bays)
  g.set(P('concrete'), TIMBER);
  fW1.bar(T_N, T_NW_S, 73.00, 73.24, 0, 0.045);
  fW1.bar(T_N, T_NW_S, 75.66, 75.90, 0, 0.045);
  for (const pc of [-5.59, -4.33, -2.87, -1.80, -0.35, 0.72, 2.18, 3.44]) {
    fW1.bar(pc - 0.11, pc + 0.11, 73.24, 75.66, 0, 0.045, 'lr');
  }
  for (const wc of [-3.60, -1.075, 1.45]) {
    fW1.bar(wc - 0.62, wc + 0.62, 73.69, 73.85, 0, 0.055, 'tb');
    fW1.bar(wc - 0.62, wc + 0.62, 75.20, 75.34, 0, 0.045, 'tb');
    fW1.bar(wc - 0.07, wc + 0.07, 73.24, 73.69, 0, 0.042, 'lr');
    fW1.bar(wc - 0.07, wc + 0.07, 75.34, 75.66, 0, 0.042, 'lr');
  }
  // W1 F3 gable half-timbering + white triangular peak louver
  fW1.bar(T_NW_G0, T_NW_G1, 78.72, 78.92, 0, 0.05);
  const nwPostTop = Y_NW_PEAK - NW_SLOPE * 1.40 - 0.08;
  fW1.bar(-3.89, -3.71, 78.92, nwPostTop, 0, 0.045, 'lr');
  fW1.bar(-1.09, -0.91, 78.92, nwPostTop, 0, 0.045, 'lr');
  fW1.diag(-3.80, 78.96, -4.68, 80.08, 0.16, 0, 0.042);
  fW1.diag(-1.00, 78.96, -0.12, 80.08, 0.16, 0, 0.042);
  const nwColHW = (Y_NW_PEAK - 81.90) / NW_SLOPE - 0.06;
  fW1.bar(T_NW_GM - nwColHW, T_NW_GM + nwColHW, 81.82, 81.98, 0, 0.045, 'tb');
  fW1.triLouver(T_NW_GM, (Y_NW_PEAK - 81.98) / NW_SLOPE - 0.10, 81.98, Y_NW_PEAK - 0.14, 0, LOUVER_W, 6);
  fW1.rake(T_NW_G0, Y_NW_EAVE, T_NW_GM, Y_NW_PEAK, T_NW_G1, Y_NW_EAVE, 0.22, 0.19);
  fW1.eave(T_NW_G1, T_NW_S, Y_NW_EAVE, 0.20, 0.14, [], 1.09);

  // W1 south return face (t = 3.55) + south-facing gable (e = 31.12..38.08, peak 82.60 at e = 34.60)
  const fW1S = new Face('S', T_NW_S);
  fW1S.wall(rectPts(32.60, E_W + 0.04, Y_SKIRT, Y_NW_F1), [], P('stucco'), STUCCO_B);
  const w1sUpper: Pt[] = [
    [E_NW_W, Y_NW_F1], [E_W + 0.04, Y_NW_F1], [E_W + 0.04, Y_W2_EAVE - 0.10],
    [38.08, Y_W2_EAVE - 0.10], [38.08, Y_NW_EAVE], [E_NWS_RIDGE, Y_NWS_PEAK], [E_NW_W, Y_NW_EAVE],
  ];
  fW1S.wall(w1sUpper, [
    { uc: 34.30, w: 0.62, y0: 79.90, y1: 81.05, sashes: 1, mx: 2, my: 3, muntCol: MUNT_DK },
  ], P('stucco'), STUCCO);
  // Framed blank F1 panel on W1 south return
  g.set(P('concrete'), TIMBER);
  fW1S.bar(E_NW_W, E_W, 73.00, 73.24, 0, 0.045);
  fW1S.bar(E_NW_W, E_W, 75.66, 75.90, 0, 0.045);
  fW1S.bar(E_NW_W, E_NW_W + 0.22, 73.24, 75.66, 0, 0.045, 'lr');
  fW1S.bar(E_W - 0.18, E_W, 73.24, 75.66, 0, 0.045, 'lr');
  // South-facing gable trim + white peak louver
  const nwsSlope = (Y_NWS_PEAK - Y_NW_EAVE) / (E_NWS_RIDGE - E_NW_W); // 3.80 / 3.48 = 1.092
  fW1S.bar(E_NW_W, 35.00, 78.72, 78.90, 0, 0.045);
  fW1S.bar(33.02, 33.18, 78.90, Y_NWS_PEAK - nwsSlope * (E_NWS_RIDGE - 33.10) - 0.08, 0, 0.042, 'lr');
  const nwsColHW = (Y_NWS_PEAK - 81.62) / nwsSlope - 0.06;
  fW1S.bar(E_NWS_RIDGE - nwsColHW, E_NWS_RIDGE + nwsColHW, 81.55, 81.70, 0, 0.042, 'tb');
  fW1S.triLouver(E_NWS_RIDGE, (Y_NWS_PEAK - 81.70) / nwsSlope - 0.08, 81.70, Y_NWS_PEAK - 0.12, 0, LOUVER_W, 5);
  fW1S.rake(E_NW_W, Y_NW_EAVE, E_NWS_RIDGE, Y_NWS_PEAK, 38.08, Y_NW_EAVE, 0.20, 0.17);
  // W1 downspouts (outer SW corner & inside corner)
  g.set(P('concrete'), TIMBER_D);
  vpost(3.52, E_NW_W - 0.045, 0.08, 70.10, Y_NW_EAVE);
  vpost(3.62, E_W - 0.045, 0.08, 70.10, Y_W2_EAVE);

  // =========================================================================
  // 2. WEST FACADE - BAY W2 (t = 3.55..16.50, e = 33.15)
  // =========================================================================
  const fW2 = new Face('W', E_W);
  const w2Dormers: [number, number, number, V3][] = [
    [5.60, 1.62, 1.30, MUNT_MID],
    [10.00, 1.48, 1.15, MUNT_LT],
    [12.60, 1.48, 1.15, MUNT_MID],
    [15.10, 1.48, 1.15, MUNT_LT],
  ];
  const w2Tabs: [number, number, number][] = w2Dormers.map(([tc, bw]) => [tc - bw / 2, tc + bw / 2, 78.12]);
  // Extend slightly to t = 17.15 behind W3's 0.18 m jetty to seal the 76.20..77.20 rake triangle.
  const w2Contour = tabbedContour(T_NW_S - 0.04, 17.15, Y_SKIRT, Y_W2_EAVE, w2Tabs);
  const w2Ops: Opening[] = [
    // Basement windows in sunken well
    { uc: 10.80, w: 0.85, y0: 69.55, y1: 70.10, kind: 'panel', rec: 0.08, panelCol: BSMT_GR, frameCol: TIMBER, sill: false },
    { uc: 14.80, w: 0.85, y0: 69.55, y1: 70.10, kind: 'panel', rec: 0.08, panelCol: PLY_ORG, panelMat: P('plaster'), frameCol: TIMBER, sill: false },
    // F1 black flush service door + 2 wide boarded windows
    { uc: 8.45, w: 0.90, y0: 70.30, y1: 72.30, kind: 'door', rec: 0.12, panelCol: DOOR_BLK },
    { uc: 10.25, w: 1.90, y0: 71.35, y1: 72.80, kind: 'board', rec: 0.08 },
    { uc: 13.55, w: 1.90, y0: 71.35, y1: 72.80, kind: 'board', rec: 0.08 },
    // F2: 6 paired casements grouped 2 + 3 + 1
    { uc: 4.70, w: 1.30, y0: 74.15, y1: 75.30, sashes: 2, mx: 1, my: 1 },
    { uc: 6.40, w: 1.30, y0: 74.15, y1: 75.30, sashes: 2, mx: 3, my: 4, muntCol: [MUNT_DK, MUNT_LT] },
    { uc: 8.90, w: 1.20, y0: 73.95, y1: 75.35, sashes: 2, mx: 3, my: 4, muntCol: MUNT_LT },
    { uc: 10.50, w: 1.20, y0: 73.95, y1: 75.35, sashes: 2, mx: 3, my: 4, muntCol: MUNT_LT, lit: [false, true] },
    { uc: 12.10, w: 1.20, y0: 73.95, y1: 75.35, sashes: 2, mx: 3, my: 4, muntCol: MUNT_DK },
    { uc: 14.80, w: 1.20, y0: 73.95, y1: 75.35, sashes: 2, mx: 3, my: 4, muntCol: MUNT_LT },
    // F3: 4 hipped wall-dormer windows
    ...w2Dormers.map(([tc, , ww, mc]): Opening => ({
      uc: tc, w: ww, y0: 76.70, y1: 77.95, sashes: 2, mx: 3, my: 4, muntCol: mc,
    })),
  ];
  fW2.wall(w2Contour, w2Ops, P('stucco'), STUCCO);
  // Small off-white horizontal-louvered wall vent below N boarded window
  g.set(P('concrete'), FRAME_LT);
  fW2.bar(9.40, 10.00, 70.69, 70.91, 0, 0.025);
  g.set(P('concrete'), MUNT_MID);
  for (const vy of [70.74, 70.80, 70.86]) fW2.bar(9.44, 9.96, vy - 0.012, vy + 0.012, 0.025, 0.036, 'tb');
  // W2 eave soffit sits at 77.19 so both Pole 1 wire-anchor brackets (77.11, 77.05) stay clear underneath
  const w2Gaps: [number, number][] = w2Dormers.map(([tc, bw]) => [tc - bw / 2, tc + bw / 2]);
  const w2Slope = (Y_W2_RIDGE - Y_W2_EAVE) / (E_W2_RIDGE - E_W);
  fW2.eave(T_NW_S, 17.05, Y_W2_EAVE + 0.11, 0.19, 0.12, w2Gaps, 0.48);
  for (const [tc, bw] of w2Dormers) {
    hipDormer('W', E_W, tc, bw, Y_W2_EAVE, 78.12, 78.80, w2Slope);
  }
  // W2 downspouts & horizontal collector pipe under Dormers 3-4
  g.set(P('concrete'), TIMBER_D);
  vpost(7.50, E_W - 0.045, 0.075, 70.00, 76.48);
  g.beam(toV(7.50, E_W - 0.045, 76.48), toV(7.92, E_W - 0.045, 76.72), 0.07);
  vpost(7.92, E_W - 0.045, 0.07, 76.72, 77.18);
  lbox(7.05, 7.52, E_W - 0.08, E_W, 76.38, 76.46, true);
  // Collector pipe t = 11.70..16.40 at y = 76.50 feeding downspout at t = 16.40
  lbox(11.70, 16.44, E_W - 0.085, E_W - 0.015, 76.46, 76.54, true);
  vpost(11.74, E_W - 0.05, 0.065, 76.50, 77.18);
  vpost(14.00, E_W - 0.05, 0.065, 76.50, 77.18);
  vpost(16.40, E_W - 0.05, 0.08, 69.80, 76.54);
  // Cream vertical conduit at t = 8.10, e = 33.10 rising to y = 77.05
  g.set(P('concrete'), PIPE_CRM);
  vpost(8.10, 33.10, 0.06, 72.70, 77.05);
  // Kit: wall-pack, service door knob, conduit junction box/clamps, and 2 exact wire-anchor brackets
  k.box(0.10, 0.22, 0.30, { p: [E_W - 0.05, 73.10, 7.10], c: '#2e3034', g: 0.55, m: 0.3 });
  k.sph(0.032, { p: [E_W + 0.08, 71.25, 8.14], c: '#8e9094', g: 0.35, m: 0.6 }, 8);
  k.box(0.09, 0.16, 0.12, { p: [33.105, 72.66, 8.10], c: '#7a7d80', g: 0.6, m: 0.35 });
  for (const cy of [73.6, 75.0, 76.3]) {
    k.box(0.09, 0.035, 0.11, { p: [33.105, cy, 8.10], c: '#3a3a3e', g: 0.6, m: 0.4 });
  }
  // Exact Pole 1 east-crossing wire anchor endpoints: (8.50, 33.10, 77.11) and (8.10, 33.10, 77.05)
  for (const [bt, be, by] of [[8.50, 33.10, 77.11], [8.10, 33.10, 77.05]] as const) {
    k.box(0.08, 0.07, 0.07, { p: [be + 0.02, by, bt], c: '#484b50', g: 0.5, m: 0.55 });
    k.cyl(0.028, 0.028, 0.06, { p: [be, by, bt], c: '#8e908c', g: 0.35, m: 0.2 }, 8);
  }

  // =========================================================================
  // 3. WEST FACADE - BAY W3 (t = 16.50..22.80, F1 e = 33.15, F2/F3 e = 32.97)
  // =========================================================================
  // F1 wall (starts at 17.15 to avoid coplanar overlap with W2's 3.51..17.15 wall)
  fW2.wall(rectPts(17.15, T_W3_S, Y_SKIRT, Y_W3_F2), [
    // Basement windows in sunken well
    { uc: 17.65, w: 0.72, y0: 69.60, y1: 70.12, kind: 'panel', rec: 0.08, panelCol: PLY_ORG, panelMat: P('plaster'), frameCol: TIMBER, sill: false },
    { uc: 18.65, w: 0.72, y0: 69.60, y1: 70.12, kind: 'panel', rec: 0.08, panelCol: BOARD, frameCol: TIMBER, sill: false },
    { uc: 19.65, w: 0.72, y0: 69.60, y1: 70.12, kind: 'panel', rec: 0.08, panelCol: BOARD, frameCol: TIMBER, sill: false },
    { uc: 20.60, w: 0.68, y0: 69.60, y1: 70.12, kind: 'panel', rec: 0.08, panelCol: BSMT_GR, frameCol: TIMBER, sill: false },
    // F1: 4 tall narrow dark boarded windows grouped 1 + 3
    { uc: 17.80, w: 0.75, y0: 71.00, y1: 73.05, kind: 'board', rec: 0.08 },
    { uc: 19.70, w: 0.75, y0: 71.00, y1: 73.05, kind: 'board', rec: 0.08 },
    { uc: 20.80, w: 0.75, y0: 71.00, y1: 73.05, kind: 'board', rec: 0.08 },
    { uc: 21.90, w: 0.75, y0: 71.00, y1: 73.05, kind: 'board', rec: 0.08 },
  ], P('stucco'), STUCCO);
  // Off-white horizontal drain pipe under the W3 jetty at y = 73.25
  g.set(P('concrete'), PIPE_CRM);
  lbox(16.40, T_W3_S + 0.02, E_W - 0.075, E_W - 0.015, 73.22, 73.28, true);

  // W3 jettied F2 + F3 gable (e = 32.97)
  const fW3 = new Face('W', E_JETTY);
  const w3Slope = (Y_W3_PEAK - Y_W3_EAVE) / (T_W3_MID - T_W3_N); // 5.50 / 3.15 = 1.746
  const w3Contour: Pt[] = [
    [T_W3_N, Y_W3_F2], [T_W3_S, Y_W3_F2], [T_W3_S, Y_W3_EAVE],
    [T_W3_MID, Y_W3_PEAK], [T_W3_N, Y_W3_EAVE],
  ];
  fW3.wall(w3Contour, [
    { uc: 17.45, w: 1.44, y0: 74.25, y1: 75.95, sashes: 2, mx: 3, my: 4, muntCol: MUNT_DK, sill: false },
    { uc: 19.63, w: 1.28, y0: 74.25, y1: 75.95, sashes: 2, mx: 3, my: 4, muntCol: MUNT_DK, sill: false },
    { uc: 22.12, w: 0.66, y0: 74.25, y1: 75.95, sashes: 1, mx: 3, my: 4, muntCol: MUNT_DK, sill: false },
    { uc: T_W3_MID, w: 1.20, y0: 77.30, y1: 78.75, sashes: 2, mx: 2, my: 4, muntCol: MUNT_DK, sill: false },
  ], P('stucco'), STUCCO);
  // Close W3 jetty soffit (y = 73.30) and N/S 0.18 m side returns
  g.set(P('concrete'), TIMBER);
  flatRect(T_W3_N, T_W3_S, E_JETTY, E_W + 0.03, Y_W3_F2, -1, false);
  lquad([T_W3_N, E_JETTY, Y_W3_F2], [T_W3_N, E_W + 0.03, Y_W3_F2], [T_W3_N, E_W + 0.03, Y_W3_EAVE], [T_W3_N, E_JETTY, Y_W3_EAVE], [-1, 0, 0], [0, 0, 0.21, 0, 0.21, 2.9, 0, 2.9]);
  lquad([T_W3_S, E_JETTY, Y_W3_F2], [T_W3_S, E_W + 0.03, Y_W3_F2], [T_W3_S, E_W + 0.03, Y_W3_EAVE], [T_W3_S, E_JETTY, Y_W3_EAVE], [1, 0, 0], [0, 0, 0.21, 0, 0.21, 2.9, 0, 2.9]);
  // Seal tiny 75.90..76.20 step between W3 south eave and W4 west eave
  lquad([T_W3_S, E_W, Y_W4_EAVE - 0.05], [T_W3_S, E_W + 0.40, Y_W4_EAVE - 0.05], [T_W3_S, E_W + 0.40, Y_W3_EAVE], [T_W3_S, E_W, Y_W3_EAVE], [1, 0, 0], [0, 0, 0.4, 0, 0.4, 0.35, 0, 0.35]);
  // W3 F2 half-timbering: bottom jetty, sill, and head beams
  fW3.bar(T_W3_N, T_W3_S, 73.30, 73.55, 0, 0.05);
  fW3.bar(T_W3_N, T_W3_S, 74.05, 74.25, 0, 0.05);
  fW3.bar(T_W3_N, T_W3_S, 75.95, 76.20, 0, 0.05);
  // 9 vertical studs below sill -> 8 small stucco panels
  for (let i = 0; i < 9; i++) {
    const sc = T_W3_N + 0.09 + (i / 8) * (T_W3_S - T_W3_N - 0.18);
    fW3.bar(sc - 0.085, sc + 0.085, 73.55, 74.05, 0, 0.045, 'lr');
  }
  // Window-zone vertical posts (1 blank panel between #1/#2, 2 narrow panels between #2/#3)
  for (const [a, b] of [[16.50, 16.72], [18.18, 18.36], [18.80, 18.98], [20.28, 20.46], [20.95, 21.13], [21.60, 21.78], [22.46, 22.80]]) {
    fW3.bar(a, b, 74.25, 75.95, 0, 0.045, 'lr');
  }
  // W3 F3 gable: vertical close-studding ONLY (no diagonals)
  fW3.bar(18.88, 20.42, 77.12, 77.30, 0, 0.052, 'tb');
  fW3.bar(18.88, 20.42, 78.75, 78.93, 0, 0.045, 'tb');
  for (const sc of [17.30, 18.12, 18.94, 20.36, 21.18, 22.00]) {
    const yt = Y_W3_PEAK - w3Slope * (Math.abs(sc - T_W3_MID) + 0.08) - 0.05;
    if (yt > 76.30) fW3.bar(sc - 0.08, sc + 0.08, 76.20, yt, 0, 0.045, 'lr');
  }
  fW3.bar(T_W3_MID - 0.08, T_W3_MID + 0.08, 76.20, 77.12, 0, 0.045, 'lr');
  fW3.bar(T_W3_MID - 0.08, T_W3_MID + 0.08, 78.93, Y_W3_PEAK - 0.24, 0, 0.045, 'lr');
  fW3.rake(T_W3_N, Y_W3_EAVE, T_W3_MID, Y_W3_PEAK, T_W3_S, Y_W3_EAVE, 0.22, 0.20, -0.20);

  // =========================================================================
  // 4. WEST FACADE - BAY W4 & SOUTH FACADE (SW bay, center loggia, SE gable)
  // =========================================================================
  const swHipSlope = (Y_W4_PEAK - Y_W4_EAVE) / 3.15; // 4.10 / 3.15 = 1.302
  // W4 west face (t = 22.80..26.20, e = 33.15)
  fW2.wall(rectPts(T_W3_S, T_S, Y_SKIRT, Y_W4_EAVE), [
    { uc: 24.40, w: 0.75, y0: 71.00, y1: 73.00, kind: 'board', rec: 0.08 },
    { uc: 24.40, w: 1.15, y0: 74.20, y1: 75.60, sashes: 2, mx: 2, my: 4, muntCol: MUNT_DK },
  ], P('stucco'), STUCCO);
  fW2.quoins(T_S, -1, 70.00, Y_W3_F2, 10);
  g.set(P('concrete'), TIMBER);
  fW2.bar(T_W3_S, T_S, 73.30, 73.55, 0, 0.045);
  fW2.bar(26.02, T_S, 73.55, Y_W4_EAVE, 0, 0.045, 'lr');
  fW2.eave(T_W3_S, T_S, Y_W4_EAVE, 0.20, 0.14, [[23.66, 25.14]], swHipSlope);
  gableDormer('W', E_W, 24.40, 1.48, Y_W4_EAVE, Y_W4_EAVE, 77.35, 0.15, (77.35 - Y_W4_EAVE) / swHipSlope + 0.18, { threeTri: true });
  g.set(P('concrete'), TIMBER_D);
  vpost(22.84, E_W - 0.045, 0.075, 69.90, Y_W4_EAVE);
  vpost(25.35, E_W - 0.04, 0.065, 70.00, Y_W4_EAVE);

  // SW hipped bay south face (e = 33.15..39.45, t = 26.20)
  const fS_SW = new Face('S', T_S);
  fS_SW.wall(rectPts(E_W, E_SW_E, Y_SKIRT, Y_W4_EAVE), [
    { uc: 34.75, w: 0.95, y0: 70.55, y1: 72.85, sashes: 1, mx: 3, my: 5, transomH: 0.55, muntCol: MUNT_DK },
    { uc: 36.30, w: 0.95, y0: 70.55, y1: 72.85, sashes: 1, mx: 3, my: 5, transomH: 0.55, muntCol: MUNT_DK },
    { uc: 37.85, w: 0.95, y0: 70.55, y1: 72.85, sashes: 1, mx: 3, my: 5, transomH: 0.55, muntCol: MUNT_DK },
    { uc: 35.15, w: 1.25, y0: 74.20, y1: 75.65, sashes: 2, mx: 2, my: 4, muntCol: MUNT_DK },
    { uc: 37.45, w: 1.25, y0: 74.20, y1: 75.65, sashes: 2, mx: 2, my: 4, muntCol: MUNT_DK },
  ], P('stucco'), STUCCO);
  g.set(P('stone'), SAND);
  fS_SW.bar(E_W, E_SW_E, 69.70, 70.35, 0, 0.028);
  fS_SW.quoins(E_W, 1, 70.35, Y_W3_F2, 9);
  fS_SW.quoins(E_SW_E, -1, 70.35, Y_W3_F2, 9);
  g.set(P('concrete'), TIMBER);
  fS_SW.bar(E_W, E_SW_E, 73.30, 73.55, 0, 0.045);
  fS_SW.bar(E_W, E_W + 0.18, 73.55, Y_W4_EAVE, 0, 0.045, 'lr');
  fS_SW.bar(E_SW_E - 0.18, E_SW_E, 73.55, Y_W4_EAVE, 0, 0.045, 'lr');
  fS_SW.eave(E_W, E_SW_E, Y_W4_EAVE, 0.20, 0.14, [[34.37, 35.93], [36.67, 38.23]], swHipSlope);
  // Close SW & SE hip-eave corner soffit/fascia boxes
  g.set(P('concrete'), TIMBER);
  lbox(T_S, T_S + 0.20, E_W - 0.20, E_W, Y_W4_EAVE - 0.14, Y_W4_EAVE, true);
  lbox(T_S, T_S + 0.20, E_SW_E, E_SW_E + 0.18, Y_W4_EAVE - 0.14, Y_W4_EAVE, true);
  for (const ec of [35.15, 37.45]) {
    gableDormer('S', T_S, ec, 1.56, Y_W4_EAVE, Y_W4_EAVE, 77.35, 0.15, (77.35 - Y_W4_EAVE) / swHipSlope + 0.18, { threeTri: true });
  }

  // SW hipped bay east return facing the balcony (e = 39.45, t = 23.46..26.20)
  const fSW_E = new Face('E', E_SW_E);
  fSW_E.wall(rectPts(T_SC_S - 0.04, T_S, Y_SKIRT, Y_W4_EAVE), [
    { uc: 24.85, w: 1.15, y0: 74.20, y1: 75.60, sashes: 2, mx: 2, my: 4, muntCol: MUNT_DK },
  ], P('stucco'), STUCCO);
  fSW_E.quoins(T_S, -1, 70.00, Y_W3_F2, 10, 0.30, 0.20);
  fSW_E.eave(T_SC_S, T_S, Y_W4_EAVE, 0.18, 0.14, [[24.13, 25.57]], swHipSlope);
  gableDormer('E', E_SW_E, 24.85, 1.44, Y_W4_EAVE, Y_W4_EAVE, 77.30, 0.15, (77.30 - Y_W4_EAVE) / swHipSlope + 0.18, { threeTri: true });

  // South-central F1 glazed loggia (t = 25.90, e = 39.45..47.45, y = 70.30..73.50)
  const fLog = new Face('S', T_LOGGIA);
  const logOps: Opening[] = [];
  const logWidths = [0.68, 1.44, 0.68, 1.44, 0.68, 1.44, 0.68];
  const logPost = 0.12;
  let le = E_SW_E + logPost;
  const fdCenters: number[] = [];
  for (let i = 0; i < logWidths.length; i++) {
    const lw = logWidths[i], lc = le + lw / 2;
    if (i % 2 === 0) {
      // Narrow multi-pane sidelight above short cream-stucco kick panel
      logOps.push({ uc: lc, w: lw, y0: 70.78, y1: 72.55, sashes: 1, mx: 2, my: 4, rec: 0.09, muntCol: MUNT_DK, sill: true });
    } else {
      // Pair of glass-paneled double French doors
      fdCenters.push(lc);
      logOps.push({ uc: lc, w: lw, y0: 70.30, y1: 72.55, kind: 'french', sashes: 2, mx: 1, my: 3, kickH: 0.36, rec: 0.10, muntCol: MUNT_DK, sill: false });
    }
    // Rectangular transom above every bay
    logOps.push({ uc: lc, w: lw, y0: 72.66, y1: 73.06, sashes: 1, mx: 1, my: 1, rec: 0.08, sill: false });
    le += lw + logPost;
  }
  fLog.wall(rectPts(E_SW_E - 0.04, E_SE_W + 0.04, Y_SKIRT, Y_BALC), logOps, P('stucco'), STUCCO);
  // Dark timber arcade mullions, transom rail, top header, and projecting balcony cornice
  g.set(P('concrete'), TIMBER);
  le = E_SW_E;
  for (let i = 0; i <= logWidths.length; i++) {
    fLog.bar(le, le + logPost, 70.30, 73.16, 0, 0.055, 'lr');
    if (i < logWidths.length) le += logPost + logWidths[i];
  }
  fLog.bar(E_SW_E, E_SE_W, 72.55, 72.66, 0, 0.05, 'tb');
  fLog.bar(E_SW_E, E_SE_W, 73.06, 73.18, 0, 0.055, 'tb');
  fLog.bar(E_SW_E, E_SE_W, 73.42, Y_BALC + 0.03, -0.02, 0.14, 'all');
  for (const fc of fdCenters) sconce(T_LOGGIA, fc, 73.30, 'S', true);

  // F2 balcony deck (y = 73.60) + wrought-iron railing with ring frieze
  g.set(P('concrete'), CONC_STEP);
  flatRect(T_SC_S - 0.04, T_LOGGIA, E_SW_E - 0.04, E_SE_W + 0.04, Y_BALC, 1, false);
  ironRail(T_LOGGIA - 0.06, E_SW_E + 0.04, T_LOGGIA - 0.06, E_SE_W - 0.04, Y_BALC, 1.05, {
    frieze: true, spacing: 0.17, posts: 6, collide: true,
  });

  // South-central F2 recessed wall (t = 23.50, y = 73.60..77.00) + 3 hipped wall-dormers
  const fSC = new Face('S', T_SC_S);
  const scDormers = [41.20, 43.45, 45.70];
  const scTabs: [number, number, number][] = scDormers.map(ec => [ec - 0.68, ec + 0.68, 78.00]);
  fSC.wall(tabbedContour(E_SW_E - 0.04, E_SE_W + 0.04, Y_BALC - 0.05, Y_SC_EAVE, scTabs), [
    { uc: 41.05, w: 1.42, y0: 73.70, y1: 75.70, kind: 'french', sashes: 2, mx: 2, my: 4, kickH: 0.22, surround: 0.15, muntCol: MUNT_DK },
    { uc: 43.45, w: 1.42, y0: 73.70, y1: 75.70, kind: 'french', sashes: 2, mx: 2, my: 4, kickH: 0.22, surround: 0.15, muntCol: MUNT_DK },
    { uc: 45.85, w: 1.42, y0: 73.70, y1: 75.70, kind: 'french', sashes: 2, mx: 2, my: 4, kickH: 0.22, surround: 0.15, muntCol: MUNT_DK },
    ...scDormers.map((ec): Opening => ({ uc: ec, w: 1.05, y0: 76.55, y1: 77.85, sashes: 2, mx: 2, my: 4, muntCol: MUNT_DK })),
  ], P('stucco'), STUCCO);
  sconce(T_SC_S, 42.25, 75.65, 'S', true);
  sconce(T_SC_S, 44.65, 75.65, 'S', true);
  fSC.eave(E_SW_E, E_SE_W, Y_SC_EAVE, 0.20, 0.14, scDormers.map(ec => [ec - 0.68, ec + 0.68]));
  const scSlope = (Y_SC_RIDGE - Y_SC_EAVE) / (T_SC_S - T_W3_MID); // 5.60 / 3.85 = 1.455
  for (const ec of scDormers) hipDormer('S', T_SC_S, ec, 1.36, Y_SC_EAVE, 78.00, 78.62, scSlope);
  g.set(P('concrete'), TIMBER_D);
  vpost(T_SC_S + 0.045, 39.95, 0.07, Y_BALC, Y_SC_EAVE);
  vpost(T_LOGGIA + 0.045, E_SE_W - 0.06, 0.075, 70.00, Y_BALC);

  // Light-grey horizontal-sided west gable step at e = 39.45 + small brick chimney to 83.60
  const fSC_W = new Face('W', E_SW_E);
  fSC_W.wall([
    [15.80, Y_SC_EAVE], [T_SC_S, Y_W4_EAVE - 0.05], [T_SC_S, Y_SC_EAVE], [T_W3_MID, Y_SC_RIDGE],
  ], [], P('siding'), SIDING_GR);
  fSC_W.rake(16.90, Y_SC_RIDGE - scSlope * (T_W3_MID - 16.90), T_W3_MID, Y_SC_RIDGE, T_SC_S, Y_SC_EAVE, 0.14, 0.15);
  g.set(P('brick'), BRICK_CHIM);
  lbox(T_W3_MID - 0.36, T_W3_MID + 0.36, 38.88, 39.60, 80.50, 83.48);
  g.set(P('concrete'), CAST_STONE);
  lbox(T_W3_MID - 0.41, T_W3_MID + 0.41, 38.83, 39.65, 83.40, 83.52, true);
  k.box(0.56, 0.06, 0.56, { p: [39.24, 83.57, T_W3_MID], c: '#5d6166', g: 0.45, m: 0.6 });
  cbox(T_W3_MID - 0.38, T_W3_MID + 0.38, 38.86, 39.62, 80.50, 83.60);

  // SE sandstone gable bay (e = 47.45..54.50, t = 26.20)
  const fS_SE = new Face('S', T_S);
  fS_SE.wall(rectPts(E_SE_W, E_E, Y_SKIRT, Y_SE_EAVE), [
    { uc: 49.45, w: 0.95, y0: 70.50, y1: 72.90, sashes: 1, mx: 3, my: 5, transomH: 0.58, muntCol: MUNT_DK, sillCol: SAND_TRIM, lintelCol: SAND_TRIM },
    { uc: E_SE_MID, w: 0.95, y0: 70.50, y1: 72.90, sashes: 1, mx: 3, my: 5, transomH: 0.58, muntCol: MUNT_DK, sillCol: SAND_TRIM, lintelCol: SAND_TRIM },
    { uc: 52.50, w: 0.95, y0: 70.50, y1: 72.90, sashes: 1, mx: 3, my: 5, transomH: 0.58, muntCol: MUNT_DK, sillCol: SAND_TRIM, lintelCol: SAND_TRIM },
    { uc: 49.70, w: 1.25, y0: 74.35, y1: 75.70, sashes: 2, mx: 2, my: 4, muntCol: MUNT_DK, sillCol: SAND_TRIM, lintelCol: SAND_TRIM },
    { uc: 52.25, w: 1.25, y0: 74.35, y1: 75.70, sashes: 2, mx: 2, my: 4, muntCol: MUNT_DK, sillCol: SAND_TRIM, lintelCol: SAND_TRIM },
  ], P('stone'), SAND, 1.05);
  // Carved sandstone diamond medallion centered between the two F2 windows
  {
    const dm = 0.34, yc = 75.02;
    g.set(P('concrete'), SAND_TRIM);
    fS_SE.diag(E_SE_MID - dm, yc, E_SE_MID, yc + dm, 0.065, 0, 0.05, true);
    fS_SE.diag(E_SE_MID, yc + dm, E_SE_MID + dm, yc, 0.065, 0, 0.05, true);
    fS_SE.diag(E_SE_MID + dm, yc, E_SE_MID, yc - dm, 0.065, 0, 0.05, true);
    fS_SE.diag(E_SE_MID, yc - dm, E_SE_MID - dm, yc, 0.065, 0, 0.05, true);
    g.set(P('concrete'), [92, 80, 60]);
    fS_SE.poly([[E_SE_MID - 0.20, yc], [E_SE_MID, yc - 0.20], [E_SE_MID + 0.20, yc], [E_SE_MID, yc + 0.20]], [], 0.028);
  }
  // Plain cream stucco SE gable
  fS_SE.wall([[E_SE_W, Y_SE_EAVE], [E_E, Y_SE_EAVE], [E_SE_MID, Y_SE_PEAK]], [], P('stucco'), STUCCO);
  fS_SE.rake(E_SE_W, Y_SE_EAVE, E_SE_MID, Y_SE_PEAK, E_E, Y_SE_EAVE, 0.20, 0.18);

  // SE bay sandstone west return facing the balcony (e = 47.45, t = 23.46..26.20)
  const fSE_W = new Face('W', E_SE_W);
  fSE_W.wall(rectPts(T_SC_S - 0.04, T_S, Y_SKIRT, Y_SE_EAVE), [
    { uc: 24.85, w: 1.05, y0: 74.35, y1: 75.65, sashes: 2, mx: 2, my: 4, muntCol: MUNT_DK, sillCol: SAND_TRIM },
  ], P('stone'), SAND, 1.05);
  fSE_W.eave(T_SC_S, T_S, Y_SE_EAVE, 0.18, 0.14, [], SE_SLOPE);

  // =========================================================================
  // 5. NORTH FACADE (e = 31.12..52.80, t = -5.70) & ENTRY PORCH
  // =========================================================================
  const fN = new Face('N', T_N);
  // White/light-grey painted concrete plinth
  fN.wall(rectPts(E_NW_W, E_NW_E, Y_SKIRT, Y_NW_F1), [], P('concrete'), PLINTH);
  // F1 + F2 + center stucco wall-gable (39.20..42.60) + NE half-timbered gable (47.20..52.80)
  const nContour: Pt[] = [
    [E_NW_W, Y_NW_F1], [E_NW_E, Y_NW_F1], [E_NW_E, Y_NW_EAVE],
    [50.00, Y_NE_PEAK], [47.20, Y_NW_EAVE],
    [42.60, Y_NW_EAVE], [42.60, 79.75], [40.90, 81.40], [39.20, 79.75], [39.20, Y_NW_EAVE],
    [E_NW_W, Y_NW_EAVE],
  ];
  fN.wall(nContour, [
    // F1 west section: wide boarded window (sign), narrow dark window, dark door onto W landing
    { uc: 33.12, w: 1.52, y0: 73.85, y1: 75.20, kind: 'board', rec: 0.08, sill: false },
    { uc: 36.02, w: 0.78, y0: 73.85, y1: 75.20, kind: 'board', rec: 0.08, sill: false },
    { uc: 39.08, w: 0.92, y0: 73.10, y1: 75.25, kind: 'door', rec: 0.10, panelCol: DOOR_BLK },
    // F1 inner door inside gabled porch
    { uc: 41.55, w: 1.00, y0: 73.10, y1: 75.25, kind: 'door', rec: 0.10, panelCol: DOOR_BLK },
    // F1 east section: 3 narrow dark vertical windows
    { uc: 44.50, w: 0.72, y0: 73.85, y1: 75.20, sashes: 1, mx: 2, my: 3, muntCol: MUNT_DK, sill: false },
    { uc: 47.20, w: 0.72, y0: 73.85, y1: 75.20, sashes: 1, mx: 2, my: 3, muntCol: MUNT_DK, sill: false },
    { uc: 50.80, w: 0.72, y0: 73.85, y1: 75.20, sashes: 1, mx: 2, my: 3, muntCol: MUNT_DK, sill: false },
    // F2 plain stucco: 2 W, 3 E
    { uc: 33.20, w: 0.60, y0: 76.70, y1: 77.95, sashes: 1, mx: 1, my: 1 },
    { uc: 36.80, w: 1.35, y0: 76.70, y1: 77.95, sashes: 2, mx: 1, my: 1 },
    { uc: 44.20, w: 1.20, y0: 76.70, y1: 77.90, sashes: 2, mx: 1, my: 1 },
    { uc: 47.00, w: 1.10, y0: 76.70, y1: 77.90, sashes: 2, mx: 1, my: 1 },
    { uc: 51.00, w: 0.55, y0: 76.70, y1: 77.90, sashes: 1, mx: 1, my: 1 },
    // Center wall-gable tiny square window + NE gable paired window
    { uc: 40.90, w: 0.50, y0: 79.08, y1: 79.62, sashes: 1, mx: 1, my: 1 },
    { uc: 50.00, w: 1.15, y0: 79.65, y1: 80.85, sashes: 2, mx: 2, my: 2, muntCol: MUNT_DK },
  ], P('stucco'), STUCCO);
  // Generic red-and-white parking sign on the north-wall boarded F1 window
  g.set(P('concrete'), FRAME_LT);
  fN.bar(33.12 - 0.29, 33.12 + 0.29, 74.40, 74.82, -0.08, -0.062);
  addDecal(parkingSignTex(), 'sigma_chi_parking_sign', 0.56, 0.40, T_N + 0.058, 33.12, 74.61, Math.PI);
  k.sph(0.03, { p: [39.42, 74.06, T_N + 0.06], c: '#8e9094', g: 0.35, m: 0.6 }, 8);

  // North F1 half-timbered band (W of porch 31.12..39.85, E of porch 43.25..52.80)
  g.set(P('concrete'), TIMBER);
  fN.bar(E_NW_W, 38.45, 73.00, 73.24, 0, 0.045);
  fN.bar(E_NW_W, 39.85, 75.66, 75.90, 0, 0.045);
  for (const pc of [31.23, 32.25, 33.99, 35.52, 36.52, 38.48, 39.66]) {
    fN.bar(pc - 0.10, pc + 0.10, 73.24, 75.66, 0, 0.045, 'lr');
  }
  fN.bar(32.35, 33.89, 73.69, 73.85, 0, 0.05, 'tb');
  fN.bar(32.35, 33.89, 75.20, 75.34, 0, 0.045, 'tb');
  fN.bar(33.05, 33.19, 73.24, 73.69, 0, 0.042, 'lr');
  fN.bar(33.05, 33.19, 75.34, 75.66, 0, 0.042, 'lr');
  fN.bar(35.62, 36.42, 73.69, 73.85, 0, 0.05, 'tb');
  fN.bar(35.62, 36.42, 75.20, 75.34, 0, 0.045, 'tb');
  fN.bar(38.58, 39.56, 75.25, 75.40, 0, 0.045, 'tb');
  // East F1 band: closely spaced vertical studs + 3 narrow window frames
  fN.bar(43.25, E_NW_E, 73.00, 73.24, 0, 0.045);
  fN.bar(43.25, E_NW_E, 75.66, 75.90, 0, 0.045);
  for (const pc of [43.36, 44.04, 44.96, 45.85, 46.74, 47.66, 48.55, 49.45, 50.34, 51.26, 52.00, 52.69]) {
    fN.bar(pc - 0.09, pc + 0.09, 73.24, 75.66, 0, 0.045, 'lr');
  }
  for (const wc of [44.50, 47.20, 50.80]) {
    fN.bar(wc - 0.37, wc + 0.37, 73.69, 73.85, 0, 0.05, 'tb');
    fN.bar(wc - 0.37, wc + 0.37, 75.20, 75.34, 0, 0.045, 'tb');
  }
  // NE half-timbered gable trim (47.20..52.80, peak 82.90 at 50.00)
  const neSlope = (Y_NE_PEAK - Y_NW_EAVE) / 2.80; // 4.10 / 2.80 = 1.464
  fN.bar(47.20, E_NW_E, 78.72, 78.92, 0, 0.05);
  const nePostTop = Y_NE_PEAK - neSlope * 1.25 - 0.08;
  fN.bar(48.66, 48.84, 78.92, nePostTop, 0, 0.045, 'lr');
  fN.bar(51.16, 51.34, 78.92, nePostTop, 0, 0.045, 'lr');
  fN.diag(48.75, 78.96, 47.98, 79.92, 0.15, 0, 0.042);
  fN.diag(51.25, 78.96, 52.02, 79.92, 0.15, 0, 0.042);
  const neColHW = (Y_NE_PEAK - 81.80) / neSlope - 0.06;
  fN.bar(50.00 - neColHW, 50.00 + neColHW, 81.72, 81.88, 0, 0.045, 'tb');
  fN.triLouver(50.00, (Y_NE_PEAK - 81.88) / neSlope - 0.09, 81.88, Y_NE_PEAK - 0.14, 0, LOUVER_W, 5);
  fN.rake(47.20, Y_NW_EAVE, 50.00, Y_NE_PEAK, E_NW_E, Y_NW_EAVE, 0.20, 0.18);
  fN.eave(E_NW_W, 47.20, Y_NW_EAVE, 0.20, 0.14, [[39.20, 42.60]], NW_SLOPE);
  // Center wall-gable roof + cheeks + dark peak louver (front already in nContour)
  gableDormer('N', T_N, 40.90, 3.40, Y_NW_EAVE, 79.75, 81.40,
    (79.75 - Y_NW_EAVE) / NW_SLOPE + 0.18, (81.40 - Y_NW_EAVE) / NW_SLOPE + 0.20,
    { skipFront: true, darkLouver: true, ov: 0.16 });
  // W gabled dormer on north slope (e = 34.60)
  gableDormer('N', -5.45, 34.60, 1.80, 79.00, 80.75, 81.80,
    (80.75 - 79.12) / NW_SLOPE + 0.18, (81.80 - 79.12) / NW_SLOPE + 0.22,
    { op: { uc: 34.60, w: 1.30, y0: 79.35, y1: 80.55, sashes: 2, mx: 1, my: 1 }, ov: 0.15 });
  g.set(P('concrete'), TIMBER_D);
  vpost(T_N - 0.045, 39.00, 0.075, 75.85, Y_NW_EAVE);

  // Projecting 1-story gabled north entry porch (t = -7.30..-5.70, e = 38.45..43.25) + E steps
  {
    const yDeck = 73.10, tPF = -7.22, tPI = -6.86, ePW = 39.85, ePE = 43.25, ePM = 41.55;
    const yPEave = 75.85, yPPeak = 77.35, yPCeil = 75.50;
    // West raised landing (e = 38.45..39.85, t = -7.05..-5.70)
    g.set(P('concrete'), PLINTH);
    lbox(-7.05, T_N + 0.04, 38.45, ePW, Y_SKIRT, yDeck - 0.06);
    g.set(P('concrete'), CONC_STEP);
    lbox(-7.07, T_N + 0.04, 38.45, ePW, yDeck - 0.06, yDeck);
    cbox(-7.05, T_N, 38.45, ePW, Y_SKIRT, yDeck);
    ironRail(-6.99, 38.49, -6.99, ePW, yDeck, 0.95, { frieze: true, spacing: 0.15, posts: 2, collide: true });
    ironRail(-6.99, 38.49, T_N - 0.02, 38.49, yDeck, 0.95, { frieze: true, spacing: 0.15, posts: 2, collide: true });

    // Main porch concrete base & deck
    g.set(P('concrete'), PLINTH);
    lbox(tPF, T_N + 0.04, ePW, ePE, Y_SKIRT, yDeck - 0.06);
    g.set(P('concrete'), CONC_STEP);
    lbox(tPF - 0.02, T_N + 0.04, ePW, ePE, yDeck - 0.06, yDeck);
    cbox(tPF, T_N, ePW, ePE, Y_SKIRT, yDeck);

    // Segmental-arched front portal (e = 40.65..42.45, spring 75.05, apex 75.48)
    const aW = 0.90, ySpr = 75.05, yApx = 75.48, nSeg = 8;
    const archPts: Pt[] = [];
    for (let i = 0; i <= nSeg; i++) {
      const th = (i / nSeg) * Math.PI;
      const ae = ePM - Math.cos(th) * aW;
      const ay = ySpr + Math.sin(th) * (yApx - ySpr);
      archPts.push([ae, ay]);
    }
    const pFront: Pt[] = [
      [ePW, yDeck], [ePM - aW, yDeck], ...archPts, [ePM + aW, yDeck], [ePE, yDeck],
      [ePE, yPEave], [ePM, yPPeak], [ePW, yPEave],
    ];
    const fPN = new Face('N', tPF);
    fPN.wall(pFront, [], P('stucco'), STUCCO);
    const fPS = new Face('S', tPI);
    fPS.wall([
      [ePW, yDeck], [ePM - aW, yDeck], ...archPts, [ePM + aW, yDeck], [ePE, yDeck],
      [ePE, yPCeil + 0.04], [ePW, yPCeil + 0.04],
    ], [], P('stucco'), STUCCO_D);
    // Arch jambs, intrados, and outer pier side faces
    g.set(P('stucco'), STUCCO_D);
    const pd = tPI - tPF;
    lquad([tPF, ePM - aW, yDeck], [tPI, ePM - aW, yDeck], [tPI, ePM - aW, ySpr], [tPF, ePM - aW, ySpr], [0, 1, 0], [0, 0, pd, 0, pd, ySpr - yDeck, 0, ySpr - yDeck]);
    lquad([tPF, ePM + aW, yDeck], [tPI, ePM + aW, yDeck], [tPI, ePM + aW, ySpr], [tPF, ePM + aW, ySpr], [0, -1, 0], [0, 0, pd, 0, pd, ySpr - yDeck, 0, ySpr - yDeck]);
    for (let i = 0; i < nSeg; i++) {
      const [e0, y0] = archPts[i], [e1, y1] = archPts[i + 1];
      const de = e1 - e0, dy = y1 - y0, sl = Math.hypot(de, dy);
      lquad([tPF, e0, y0], [tPI, e0, y0], [tPI, e1, y1], [tPF, e1, y1], [0, dy / sl, -de / sl], [0, 0, pd, 0, pd, sl, 0, sl]);
    }
    g.set(P('stucco'), STUCCO);
    lquad([tPF, ePW, yDeck], [tPI, ePW, yDeck], [tPI, ePW, yPEave], [tPF, ePW, yPEave], [0, -1, 0], [0, 0, pd, 0, pd, yPEave - yDeck, 0, yPEave - yDeck]);
    lquad([tPF, ePE, yDeck], [tPI, ePE, yDeck], [tPI, ePE, yPEave], [tPF, ePE, yPEave], [0, 1, 0], [0, 0, pd, 0, pd, yPEave - yDeck, 0, yPEave - yDeck]);
    // Side header beams (t = tPI..-5.70) keeping E & W sides open for walking through
    lbox(tPI, T_N + 0.04, ePW, ePW + 0.24, yPCeil - 0.12, yPEave, true);
    lbox(tPI, T_N + 0.04, ePE - 0.24, ePE, yPCeil - 0.12, yPEave, true);
    // Subtle dark rectangular plaque/vent centered in porch gable + 2 hooded sconces
    g.set(P('concrete'), TIMBER);
    fPN.bar(ePM - 0.28, ePM + 0.28, 76.28, 76.60, 0, 0.03);
    sconce(tPF, 40.25, 75.30, 'N');
    sconce(tPF, 42.85, 75.30, 'N');
    // Black picket railing across arch bottom
    ironRail(-7.06, ePM - aW + 0.02, -7.06, ePM + aW - 0.02, yDeck, 0.95, { spacing: 0.16, posts: 2, collide: true });
    // Porch ceiling (ny = -1) + collider + shadow-blocker 0.33 m above + shaded inner back wall
    g.set(P('stucco'), [122, 118, 110]);
    fN.poly(rectPts(ePW + 0.01, 41.05, yDeck, yPCeil), [], 0.008);
    fN.poly(rectPts(42.05, ePE - 0.01, yDeck, yPCeil), [], 0.008);
    fN.poly(rectPts(41.05, 42.05, 75.25, yPCeil), [], 0.008);
    g.set(P('stucco'), STUCCO_D);
    flatRect(tPI, T_N + 0.04, ePW, ePE, yPCeil, -1, true);
    flatRect(tPF + 0.04, T_N + 0.02, ePW + 0.03, ePE - 0.03, yPEave - 0.02, -1, false);
    // Porch pier colliders
    cbox(tPF, tPI, ePW, ePM - aW, yDeck, yPEave);
    cbox(tPF, tPI, ePM + aW, ePE, yDeck, yPEave);
    // Porch gable roof (kept strictly at t >= -7.30)
    const pOv = 0.08, pSideOv = 0.12, pSlope = (yPPeak - yPEave) / (ePM - ePW);
    const yPE = yPEave - pSlope * pSideOv;
    g.set(P('shingle'), SHAKE);
    roofQuad([tPF - pOv, ePW - pSideOv, yPE], [T_N + 0.04, ePW - pSideOv, yPE], [T_N + 0.04, ePM, yPPeak], [tPF - pOv, ePM, yPPeak], true);
    roofQuad([T_N + 0.04, ePE + pSideOv, yPE], [tPF - pOv, ePE + pSideOv, yPE], [tPF - pOv, ePM, yPPeak], [T_N + 0.04, ePM, yPPeak], true);
    fPN.rake(ePW - pSideOv, yPE, ePM, yPPeak, ePE + pSideOv, yPE, pOv, 0.14);
    g.set(P('concrete'), TIMBER);
    flatRect(tPF - pOv, T_N + 0.02, ePW - pSideOv, ePW, yPE, -1, false);
    flatRect(tPF - pOv, T_N + 0.02, ePE, ePE + pSideOv, yPE, -1, false);
    ridgeCap([tPF - pOv, ePM, yPPeak], [T_N + 0.02, ePM, yPPeak], 0.10, false);

    // East-side 6 concrete steps (e = 43.25..45.05, t = -7.05..-5.70, strictly inside t >= -7.30, e <= 45.50)
    const nSteps = 6, tread = 0.30, eEnd = ePE + nSteps * tread;
    const yLot = tSurf(-6.40, eEnd);
    const rise = (yDeck - yLot) / (nSteps + 1);
    g.set(P('concrete'), CONC_STEP);
    for (let i = 0; i < nSteps; i++) {
      const se0 = ePE + i * tread, se1 = se0 + tread, sy = yDeck - (i + 1) * rise;
      lbox(-7.05, T_N + 0.04, se0, se1, 70.50, sy);
      cbox(-7.05, T_N, se0, se1, 70.50, sy);
    }
    ironRail(-6.99, ePE, -6.99, eEnd - 0.04, yDeck, 0.90, { y1: yLot + rise * 0.5, spacing: 0.22, posts: 3, collide: true });
  }

  // =========================================================================
  // 6. EAST FACADE (18th Ave NE - clean, cohesive Tudor) & ENTRY VESTIBULE
  // =========================================================================
  // North half (t = -5.70..3.55, e = 52.80)
  const fE_N = new Face('E', E_NW_E);
  fE_N.wall(rectPts(T_N, T_NW_S, Y_SKIRT, Y_NW_F1), [
    { uc: -4.00, w: 0.85, y0: 70.65, y1: 72.50, sashes: 1, mx: 2, my: 4, muntCol: MUNT_DK, sillCol: SAND_TRIM },
    { uc: -1.90, w: 0.85, y0: 70.65, y1: 72.50, sashes: 1, mx: 2, my: 4, muntCol: MUNT_DK, sillCol: SAND_TRIM },
    { uc: 0.20, w: 0.85, y0: 70.65, y1: 72.50, sashes: 1, mx: 2, my: 4, muntCol: MUNT_DK, sillCol: SAND_TRIM },
    { uc: 2.10, w: 0.85, y0: 70.65, y1: 72.50, sashes: 1, mx: 2, my: 4, muntCol: MUNT_DK, sillCol: SAND_TRIM },
  ], P('stone'), SAND, 1.05);
  const yENPeak = 82.55, tENG0 = -5.20, tENG1 = 0.40, tENGM = -2.40;
  const enSlope = (yENPeak - Y_NW_EAVE) / 2.80;
  fE_N.wall([
    [T_N, Y_NW_F1], [T_NW_S, Y_NW_F1], [T_NW_S, Y_NW_EAVE],
    [tENG1, Y_NW_EAVE], [tENGM, yENPeak], [tENG0, Y_NW_EAVE], [T_N, Y_NW_EAVE],
  ], [
    { uc: -3.60, w: 1.22, y0: 73.85, y1: 75.20, sashes: 2, mx: 2, my: 3, muntCol: MUNT_DK, sill: false },
    { uc: -1.075, w: 1.22, y0: 73.85, y1: 75.20, sashes: 2, mx: 2, my: 3, muntCol: MUNT_DK, sill: false },
    { uc: 1.45, w: 1.22, y0: 73.85, y1: 75.20, sashes: 2, mx: 2, my: 3, muntCol: MUNT_DK, sill: false },
    { uc: -3.60, w: 1.25, y0: 76.70, y1: 77.95, sashes: 2, mx: 2, my: 3, muntCol: MUNT_DK },
    { uc: 1.45, w: 1.25, y0: 76.70, y1: 77.95, sashes: 2, mx: 2, my: 3, muntCol: MUNT_DK },
    { uc: tENGM, w: 1.20, y0: 79.60, y1: 80.80, sashes: 2, mx: 2, my: 3, muntCol: MUNT_DK },
  ], P('stucco'), STUCCO);
  g.set(P('concrete'), TIMBER);
  fE_N.bar(T_N, T_NW_S, 73.00, 73.24, 0, 0.045);
  fE_N.bar(T_N, T_NW_S, 75.66, 75.90, 0, 0.045);
  for (const pc of [-5.59, -4.33, -2.87, -1.80, -0.35, 0.72, 2.18, 3.44]) {
    fE_N.bar(pc - 0.10, pc + 0.10, 73.24, 75.66, 0, 0.045, 'lr');
  }
  for (const wc of [-3.60, -1.075, 1.45]) {
    fE_N.bar(wc - 0.62, wc + 0.62, 73.69, 73.85, 0, 0.05, 'tb');
    fE_N.bar(wc - 0.62, wc + 0.62, 75.20, 75.34, 0, 0.045, 'tb');
    fE_N.bar(wc - 0.07, wc + 0.07, 73.24, 73.69, 0, 0.042, 'lr');
    fE_N.bar(wc - 0.07, wc + 0.07, 75.34, 75.66, 0, 0.042, 'lr');
  }
  fE_N.bar(tENG0, tENG1, 78.72, 78.92, 0, 0.045);
  fE_N.bar(-3.70, -3.54, 78.92, yENPeak - enSlope * 1.22 - 0.08, 0, 0.042, 'lr');
  fE_N.bar(-1.26, -1.10, 78.92, yENPeak - enSlope * 1.22 - 0.08, 0, 0.042, 'lr');
  fE_N.diag(-3.62, 78.96, -4.40, 79.88, 0.15, 0, 0.04);
  fE_N.diag(-1.18, 78.96, -0.40, 79.88, 0.15, 0, 0.04);
  fE_N.triLouver(tENGM, 0.58, 81.65, yENPeak - 0.14, 0, LOUVER_W, 4);
  fE_N.rake(tENG0, Y_NW_EAVE, tENGM, yENPeak, tENG1, Y_NW_EAVE, 0.20, 0.17);
  fE_N.eave(T_N, T_NW_S, Y_NW_EAVE, 0.20, 0.14, [[tENG0, tENG1]], neSlope);

  // North wing SE return (t = 3.55, e = 48.06..52.80)
  const fNE_S = new Face('S', T_NW_S);
  fNE_S.wall(rectPts(E_EREC - 0.04, E_NW_E, Y_SKIRT, Y_NW_F1), [], P('stone'), SAND, 1.05);
  fNE_S.wall(rectPts(E_EREC - 0.04, E_NW_E, Y_NW_F1, Y_NW_EAVE), [
    { uc: 50.50, w: 0.90, y0: 73.85, y1: 75.15, sashes: 1, mx: 2, my: 3, muntCol: MUNT_DK },
    { uc: 50.50, w: 0.90, y0: 76.70, y1: 77.90, sashes: 1, mx: 2, my: 3, muntCol: MUNT_DK },
  ], P('stucco'), STUCCO);
  g.set(P('concrete'), TIMBER);
  fNE_S.bar(E_EREC, E_NW_E, 73.00, 73.24, 0, 0.045);
  fNE_S.bar(E_EREC, E_NW_E, 75.66, 75.90, 0, 0.045);
  fNE_S.eave(E_EREC, E_NW_E, Y_NW_EAVE, 0.18, 0.14, [], 1.07);
  g.set(P('concrete'), TIMBER);
  lbox(T_NW_S, T_NW_S + 0.18, E_NW_E, E_NW_E + 0.20, Y_NW_EAVE - 0.14, Y_NW_EAVE, true);

  // Recessed east entry wall (e = 48.10, t = 3.51..8.34)
  const fERec = new Face('E', E_EREC);
  fERec.wall(rectPts(T_NW_S - 0.04, T_EREC_S + 0.04, Y_SKIRT, 73.40), [], P('stone'), SAND, 1.05);
  fERec.wall(rectPts(T_NW_S - 0.04, T_EREC_S + 0.04, 73.40, Y_NW_EAVE), [
    { uc: 4.75, w: 1.15, y0: 76.40, y1: 77.65, sashes: 2, mx: 2, my: 3, muntCol: MUNT_DK },
    { uc: 7.10, w: 1.15, y0: 76.40, y1: 77.65, sashes: 2, mx: 2, my: 3, muntCol: MUNT_DK },
  ], P('stucco'), STUCCO);
  fERec.eave(T_NW_S, T_EREC_S, Y_NW_EAVE, 0.18, 0.14);
  // 2 small east-facing hipped dormers on central stem east slope
  const csESlope = (Y_TPO - Y_NW_EAVE) / (E_EREC - 44.90); // 3.60 / 3.20 = 1.125
  for (const tc of [4.85, 7.05]) {
    hipDormer('E', 47.75, tc, 1.32, 79.19, 80.40, 81.00, csESlope, {
      yBase: 79.10, op: { uc: tc, w: 0.96, y0: 79.28, y1: 80.25, sashes: 2, mx: 2, my: 3, muntCol: MUNT_DK },
    });
  }

  // 1-story sandstone arched gabled entry vestibule (t = 4.25..7.60, e = 48.10..52.00)
  {
    const vt0 = 4.25, vt1 = 7.60, vtm = 5.925, ve = 52.00, vyE = 73.60, vyP = 75.35;
    const fVE = new Face('E', ve);
    fVE.wall([[vt0, Y_SKIRT], [vt1, Y_SKIRT], [vt1, vyE], [vtm, vyP], [vt0, vyE]], [
      { uc: vtm, w: 1.35, y0: 70.10, y1: 72.45, kind: 'door', rec: 0.32, panelCol: DOOR_WOOD, frameCol: TIMBER, revealMat: P('stone'), revealCol: SAND_D },
    ], P('stone'), SAND, 1.05);
    // Simple arched sandstone hood molding above vestibule door
    g.set(P('concrete'), SAND_TRIM);
    fVE.bar(vtm - 0.82, vtm + 0.82, 72.45, 72.64, 0, 0.08);
    fVE.bar(vtm - 0.82, vtm - 0.67, 70.10, 72.45, 0, 0.06, 'lr');
    fVE.bar(vtm + 0.67, vtm + 0.82, 70.10, 72.45, 0, 0.06, 'lr');
    fVE.diag(vtm - 0.68, 72.22, vtm, 72.52, 0.14, -0.32, 0.05);
    fVE.diag(vtm, 72.52, vtm + 0.68, 72.22, 0.14, -0.32, 0.05);
    // Vestibule N and S sandstone walls
    new Face('N', vt0).wall(rectPts(E_EREC - 0.04, ve, Y_SKIRT, vyE), [], P('stone'), SAND, 1.05);
    new Face('S', vt1).wall(rectPts(E_EREC - 0.04, ve, Y_SKIRT, vyE), [], P('stone'), SAND, 1.05);
    // Vestibule gable roof + bargeboards + soffits
    const vOv = 0.16, vSl = (vyP - vyE) / (vtm - vt0), vyEO = vyE - vSl * 0.14;
    g.set(P('shingle'), SHAKE);
    roofQuad([vt0 - 0.14, E_EREC - 0.04, vyEO], [vt0 - 0.14, ve + vOv, vyEO], [vtm, ve + vOv, vyP], [vtm, E_EREC - 0.04, vyP], true);
    roofQuad([vt1 + 0.14, ve + vOv, vyEO], [vt1 + 0.14, E_EREC - 0.04, vyEO], [vtm, E_EREC - 0.04, vyP], [vtm, ve + vOv, vyP], true);
    fVE.rake(vt0 - 0.14, vyEO, vtm, vyP, vt1 + 0.14, vyEO, vOv, 0.15);
    g.set(P('concrete'), TIMBER);
    flatRect(vt0 - 0.14, vt0, E_EREC, ve + vOv, vyEO, -1, false);
    flatRect(vt1, vt1 + 0.14, E_EREC, ve + vOv, vyEO, -1, false);
    ridgeCap([vtm, E_EREC, vyP], [vtm, ve + vOv, vyP], 0.10, false);
    // Entry stoop, 2 sconces, and 2 low stone bollards
    g.set(P('concrete'), CONC_STEP);
    lbox(vtm - 1.05, vtm + 1.05, ve, ve + 0.55, 69.20, 70.10);
    sconce(vtm - 1.08, ve, 72.10, 'E');
    sconce(vtm + 1.08, ve, 72.10, 'E');
    for (const bt of [4.65, 7.20]) {
      const by = tSurf(bt, 52.65);
      k.cyl(0.16, 0.19, 0.72, { p: [52.65, by + 0.30, bt], c: '#9e8d70', g: 0.85 }, 10);
      k.sph(0.16, { p: [52.65, by + 0.66, bt], s: [1, 0.55, 1], c: '#9e8d70', g: 0.85 }, 10);
    }
    cbox(vt0, vt1, E_EREC, ve, Y_SKIRT, vyE);
  }

  // East wing north return (t = 8.30, e = 48.06..54.50) + SE valley parapet
  const fEW_N = new Face('N', T_EREC_S);
  fEW_N.wall(rectPts(E_EREC - 0.04, E_E, Y_SKIRT, 73.40), [], P('stone'), SAND, 1.05);
  fEW_N.wall([
    [E_EREC - 0.04, 73.40], [E_E, 73.40], [E_E, Y_SE_EAVE],
    [E_EW_RIDGE, Y_EW_RIDGE], [50.20, Y_VALLEY], [50.20, Y_VALLEY + 0.24], [E_EREC - 0.04, Y_VALLEY + 0.24],
  ], [], P('stucco'), STUCCO);
  // Inner face + dark coping cap on SE valley north parapet
  g.set(P('concrete'), TIMBER);
  lbox(T_EREC_S, T_EREC_S + 0.22, E_EREC, 50.22, Y_VALLEY, Y_VALLEY + 0.26);
  fEW_N.rake(50.20, Y_VALLEY, E_EW_RIDGE, Y_EW_RIDGE, E_E, Y_SE_EAVE, 0.16, 0.15);

  // South-half east wall (e = 54.50, t = 8.30..26.20)
  const fE_S = new Face('E', E_E);
  const esWins = [11.40, 14.20, 16.60, 22.80];
  fE_S.wall(rectPts(T_EREC_S, T_S, Y_SKIRT, 73.40), esWins.map((tc): Opening => ({
    uc: tc, w: 1.05, y0: 70.55, y1: 72.70, sashes: 2, mx: 1, my: 4, muntCol: MUNT_DK, sillCol: SAND_TRIM,
  })), P('stone'), SAND, 1.05);
  fE_S.wall(rectPts(T_EREC_S, T_S, 73.40, Y_SE_EAVE), esWins.map((tc): Opening => ({
    uc: tc, w: 1.25, y0: 74.30, y1: 75.65, sashes: 2, mx: 2, my: 3, muntCol: MUNT_DK,
  })), P('stucco'), STUCCO);
  g.set(P('concrete'), TIMBER);
  fE_S.bar(T_EREC_S, T_S, 73.32, 73.56, 0, 0.045);
  fE_S.bar(T_EREC_S, T_S, 76.56, 76.80, 0, 0.045);
  for (const pc of [8.42, 10.60, 12.20, 13.40, 15.00, 15.80, 17.40, 20.20, 21.95, 23.65, 25.00]) {
    fE_S.bar(pc - 0.09, pc + 0.09, 73.56, 76.56, 0, 0.042, 'lr');
  }
  fE_S.quoins(T_S, -1, 73.56, Y_SE_EAVE, 9, 0.42, 0.26);
  fE_S.eave(T_EREC_S, T_S, Y_SE_EAVE, 0.20, 0.14, [], SE_SLOPE);

  // =========================================================================
  // 7. WATERTIGHT ROOF SYSTEM (dark-shake slopes + bright white T-shaped TPO)
  // =========================================================================
  // 7a. Hidden solid attic-floor caps (strictly below lowest eave 75.90 & inset past window recesses)
  g.set(P('concrete'), TIMBER_D);
  flatRect(T_N + 0.20, T_NW_S - 0.20, E_NW_W + 0.20, E_NW_E - 0.20, Y_NW_EAVE - 0.15, 1, false);
  flatRect(T_NW_S + 0.05, T_SC_S - 0.20, E_W + 0.20, E_EREC - 0.20, 75.75, 1, false);
  flatRect(T_EREC_S + 0.20, T_S - 0.20, E_SE_W + 0.20, E_E - 0.20, 76.60, 1, false);

  // 7b. North wing: flat TPO E-W crossbar (y = 82.40) + perimeter flashing
  g.set(P('concrete'), TPO);
  flatRect(T_TPO_N, T_TPO_S, 34.70, 49.70, Y_TPO, 1, true);
  // Central N-S TPO stem (flush at y = 82.40, forming the bright white T)
  flatRect(T_TPO_S, 12.80, 42.10, 44.90, Y_TPO, 1, true);
  // Crisp thin dark coping/flashing trim outlining the TPO T
  g.set(P('concrete'), SHAKE_CAP);
  lbox(T_TPO_N - 0.06, T_TPO_N + 0.06, 34.70, 49.65, Y_TPO - 0.04, Y_TPO + 0.04);
  lbox(T_TPO_S - 0.06, T_TPO_S + 0.06, 34.70, 42.10, Y_TPO - 0.04, Y_TPO + 0.04);
  lbox(T_TPO_S - 0.06, T_TPO_S + 0.06, 44.90, 49.65, Y_TPO - 0.04, Y_TPO + 0.04);
  lbox(T_TPO_S, 12.80, 42.04, 42.16, Y_TPO - 0.04, Y_TPO + 0.04);
  lbox(T_TPO_S, 12.80, 44.84, 44.96, Y_TPO - 0.04, Y_TPO + 0.04);
  lbox(12.74, 12.86, 42.04, 44.96, Y_TPO - 0.04, Y_TPO + 0.04);

  // 7c. NW west-facing gable (t = -5.70..0.90, peak t = -2.40, y = 83.10, e = 30.90..34.70)
  // North slope is coplanar with the N-wing north slope (split at e = 34.70, zero overlap).
  const tNW_S824 = T_NW_GM + (Y_NW_PEAK - Y_TPO) / NW_SLOPE; // -1.863
  g.set(P('shingle'), SHAKE);
  roofQuad([T_N, E_NW_W - 0.22, Y_NW_EAVE], [T_N, 34.70, Y_NW_EAVE], [T_NW_GM, 34.70, Y_NW_PEAK], [T_NW_GM, E_NW_W - 0.22, Y_NW_PEAK], true);
  roofQuad([T_NW_GM, E_NW_W - 0.22, Y_NW_PEAK], [T_NW_GM, 34.70, Y_NW_PEAK], [T_NW_G1, 34.70, Y_NW_EAVE], [T_NW_G1, E_NW_W - 0.22, Y_NW_EAVE], true);
  // Small sloped east hip returning the 83.10 NW gable crest cleanly down onto the 82.40 TPO deck
  roofTri([T_TPO_N, 34.70, Y_TPO], [T_NW_GM, 35.22, Y_TPO], [T_NW_GM, 34.70, Y_NW_PEAK], true);
  roofTri([T_NW_GM, 35.22, Y_TPO], [tNW_S824, 34.70, Y_TPO], [T_NW_GM, 34.70, Y_NW_PEAK], true);
  // Exact 83.10 ridge cap with collider (t = -2.40, e = 30.90..34.70, y = 83.10)
  ridgeCap([T_NW_GM, E_NW_W - 0.22, Y_NW_PEAK], [T_NW_GM, 34.70, Y_NW_PEAK], 0.14, true);

  // 7d. N-wing north & south slopes (e = 34.70..49.70; eave overhangs handled by Face.eave)
  g.set(P('shingle'), SHAKE);
  roofQuad([T_N, 34.70, Y_NW_EAVE], [T_N, 49.70, Y_NW_EAVE], [T_TPO_N, 49.70, Y_TPO], [T_TPO_N, 34.70, Y_TPO], true);
  roofQuad([T_TPO_S, 34.70, Y_TPO], [T_TPO_S, 49.70, Y_TPO], [T_NW_S, 49.70, Y_NW_EAVE], [T_NW_S, 34.70, Y_NW_EAVE], true);

  // 7e. NW south-facing gable / W1-south slope (ridge e = 34.60, y = 82.60, t = -2.02..3.75)
  const tNWS_N = T_NW_GM + (Y_NW_PEAK - Y_NWS_PEAK) / NW_SLOPE; // -2.016 (hits NW gable S slope)
  roofQuad([tNWS_N, E_NW_W, Y_NW_EAVE], [T_NW_S + 0.20, E_NW_W, Y_NW_EAVE], [T_NW_S + 0.20, E_NWS_RIDGE, Y_NWS_PEAK], [tNWS_N, E_NWS_RIDGE, Y_NWS_PEAK], true);
  roofQuad([tNWS_N, E_NWS_RIDGE, Y_NWS_PEAK], [T_NW_S + 0.20, E_NWS_RIDGE, Y_NWS_PEAK], [T_NW_S + 0.20, 38.08, Y_NW_EAVE], [tNWS_N, 38.08, Y_NW_EAVE], true);
  ridgeCap([tNWS_N, E_NWS_RIDGE, Y_NWS_PEAK], [T_NW_S + 0.20, E_NWS_RIDGE, Y_NWS_PEAK], 0.12, true);
  // W1 south gabled dormer (t = 2.00)
  gableDormer('W', 31.30, 2.00, 1.64, 78.88, 80.78, 81.80,
    (80.78 - 79.00) / nwsSlope + 0.18, (81.80 - 79.00) / nwsSlope + 0.20,
    { op: { uc: 2.00, w: 1.20, y0: 79.35, y1: 80.60, sashes: 2, mx: 2, my: 3, muntCol: MUNT_DK }, vent: true });

  // 7f. NE north-facing gable (e = 47.20..52.80, peak e = 50.00, y = 82.90) + hipped south end
  const tNE_RS = 1.00;
  g.set(P('shingle'), SHAKE);
  roofQuad([T_N - 0.20, 47.20, Y_NW_EAVE], [T_N - 0.20, 50.00, Y_NE_PEAK], [tNE_RS, 50.00, Y_NE_PEAK], [T_NW_S, 47.20, Y_NW_EAVE], true);
  roofQuad([T_N - 0.20, 50.00, Y_NE_PEAK], [T_N - 0.20, E_NW_E, Y_NW_EAVE], [T_NW_S, E_NW_E, Y_NW_EAVE], [tNE_RS, 50.00, Y_NE_PEAK], true);
  roofTri([tNE_RS, 50.00, Y_NE_PEAK], [T_NW_S, E_NW_E, Y_NW_EAVE], [T_NW_S, 47.20, Y_NW_EAVE], true);
  ridgeCap([T_N - 0.20, 50.00, Y_NE_PEAK], [tNE_RS, 50.00, Y_NE_PEAK], 0.12, true);
  // East-facing gable on N-wing east face (t = -5.20..0.40, peak 82.55) + small E dormer (t = 1.65)
  g.set(P('shingle'), SHAKE);
  roofQuad([tENG0, 50.00, Y_NW_EAVE], [tENG0, E_NW_E + 0.20, Y_NW_EAVE], [tENGM, E_NW_E + 0.20, yENPeak], [tENGM, 50.00, yENPeak], true);
  roofQuad([tENGM, 50.00, yENPeak], [tENGM, E_NW_E + 0.20, yENPeak], [tENG1, E_NW_E + 0.20, Y_NW_EAVE], [tENG1, 50.00, Y_NW_EAVE], true);
  ridgeCap([tENGM, 50.00, yENPeak], [tENGM, E_NW_E + 0.20, yENPeak], 0.11, false);
  gableDormer('E', 52.58, 1.65, 1.30, 79.00, 80.15, 80.85,
    (80.15 - 79.12) / neSlope + 0.18, (80.85 - 79.12) / neSlope + 0.20,
    { op: { uc: 1.65, w: 0.94, y0: 79.22, y1: 80.02, sashes: 2, mx: 2, my: 2, muntCol: MUNT_DK } });

  // 7g. Central west wing W2 (t = 3.55..19.65, ridge e = 36.20, y = 80.60)
  // Tuck south end into W3 north slope for a crisp valley; stop eave at wall e = 33.15 (overhang via fW2.eave).
  g.set(P('shingle'), SHAKE);
  roofQuad([T_NW_S - 0.04, E_W, Y_W2_EAVE], [T_W3_MID, E_W, Y_W2_EAVE], [T_W3_MID, E_W2_RIDGE, Y_W2_RIDGE], [T_NW_S - 0.04, E_W2_RIDGE, Y_W2_RIDGE], true);
  roofQuad([T_NW_S - 0.04, E_W2_RIDGE, Y_W2_RIDGE], [T_W3_MID, E_W2_RIDGE, Y_W2_RIDGE], [T_W3_MID, 37.80, Y_VALLEY], [T_NW_S - 0.04, 37.80, Y_VALLEY], true);
  ridgeCap([T_NW_S, E_W2_RIDGE, Y_W2_RIDGE], [18.95, E_W2_RIDGE, Y_W2_RIDGE], 0.12, true);

  // 7h. Central N-S block slopes around TPO stem (t = 0.20..12.80, hipped south to t = 15.80)
  g.set(P('shingle'), SHAKE);
  roofQuad([T_TPO_S, 38.40, Y_VALLEY], [15.80, 38.40, Y_VALLEY], [12.80, 42.10, Y_TPO], [T_TPO_S, 42.10, Y_TPO], true);
  roofQuad([T_TPO_S, 44.90, Y_TPO], [12.80, 44.90, Y_TPO], [15.80, E_EREC, Y_VALLEY], [T_TPO_S, E_EREC, Y_VALLEY], true);
  roofQuad([12.80, 42.10, Y_TPO], [15.80, 38.40, Y_VALLEY], [15.80, E_EREC, Y_VALLEY], [12.80, 44.90, Y_TPO], true);

  // 7i. Sealed flat valley roofs at y = 78.80 (dark W lightwell + bright white TPO mid/SE strips)
  g.set(P('gravelroof'), VALLEY_DK);
  flatRect(T_NW_S - 0.04, 18.20, 37.50, 38.45, Y_VALLEY, 1, true);
  g.set(P('concrete'), TPO);
  flatRect(15.60, 18.20, 38.45, 48.05, Y_VALLEY, 1, true);
  flatRect(T_EREC_S, 18.20, 48.05, 50.25, Y_VALLEY, 1, true);

  // 7j. W3 SW cross-gable (t = 16.50..22.80, ridge t = 19.65, y = 81.70, e = 32.75..39.45)
  g.set(P('shingle'), SHAKE);
  roofQuad([T_W3_N, E_JETTY - 0.22, Y_W3_EAVE], [T_W3_N, E_SW_E + 0.04, Y_W3_EAVE], [T_W3_MID, E_SW_E + 0.04, Y_W3_PEAK], [T_W3_MID, E_JETTY - 0.22, Y_W3_PEAK], true);
  roofQuad([T_W3_MID, E_JETTY - 0.22, Y_W3_PEAK], [T_W3_MID, E_SW_E + 0.04, Y_W3_PEAK], [T_W3_S, E_SW_E + 0.04, Y_W3_EAVE], [T_W3_S, E_JETTY - 0.22, Y_W3_EAVE], true);
  ridgeCap([T_W3_MID, E_JETTY - 0.22, Y_W3_PEAK], [T_W3_MID, E_SW_E, Y_W3_PEAK], 0.13, true);

  // 7k. W4 / SW hipped corner bay (eave 75.90, ridge e = 36.30, y = 80.00, t = 20.60..23.05)
  g.set(P('shingle'), SHAKE);
  const eSWM = 36.30, tSWR0 = 20.55, tSWR1 = 23.05;
  roofQuad([tSWR0, E_W, Y_W4_EAVE], [T_S, E_W, Y_W4_EAVE], [tSWR1, eSWM, Y_W4_PEAK], [tSWR0, eSWM, Y_W4_PEAK], true);
  roofTri([T_S, E_W, Y_W4_EAVE], [T_S, E_SW_E, Y_W4_EAVE], [tSWR1, eSWM, Y_W4_PEAK], true);
  roofQuad([T_S, E_SW_E, Y_W4_EAVE], [tSWR0, E_SW_E, Y_W4_EAVE], [tSWR0, eSWM, Y_W4_PEAK], [tSWR1, eSWM, Y_W4_PEAK], true);
  ridgeCap([tSWR0, eSWM, Y_W4_PEAK], [tSWR1, eSWM, Y_W4_PEAK], 0.11, true);
  ridgeCap([T_S, E_W, Y_W4_EAVE], [tSWR1, eSWM, Y_W4_PEAK], 0.11, false);
  ridgeCap([T_S, E_SW_E, Y_W4_EAVE], [tSWR1, eSWM, Y_W4_PEAK], 0.11, false);

  // 7l. South-central wing (ridge t = 19.65, y = 82.60, e = 39.45..50.85)
  g.set(P('shingle'), SHAKE);
  roofQuad([T_W3_MID, E_SW_E - 0.14, Y_SC_RIDGE], [T_W3_MID, E_SE_MID - 0.12, Y_SC_RIDGE], [T_SC_S, E_SE_MID - 0.12, Y_SC_EAVE], [T_SC_S, E_SW_E - 0.14, Y_SC_EAVE], true);
  roofQuad([16.80, E_SW_E - 0.14, Y_SC_RIDGE - scSlope * (T_W3_MID - 16.80)], [16.80, E_SE_MID - 0.12, Y_SC_RIDGE - scSlope * (T_W3_MID - 16.80)], [T_W3_MID, E_SE_MID - 0.12, Y_SC_RIDGE], [T_W3_MID, E_SW_E - 0.14, Y_SC_RIDGE], true);
  ridgeCap([T_W3_MID, E_SW_E, Y_SC_RIDGE], [T_W3_MID, E_SE_MID - 0.12, Y_SC_RIDGE], 0.13, true);

  // 7m. SE sandstone gable (e = 47.45..54.50, peak 50.975, y = 82.80) + coplanar east wing (t = 8.30..18.71)
  g.set(P('shingle'), SHAKE);
  // SE gable west slope
  roofQuad([T_SE_HIP_N, E_SE_W, Y_SE_EAVE], [T_S + 0.20, E_SE_W, Y_SE_EAVE], [T_S + 0.20, E_SE_MID, Y_SE_PEAK], [T_W3_MID, E_SE_MID, Y_SE_PEAK], true);
  // SE gable north hip (drops cleanly beneath the 78.80 TPO strip and meets east wing ridge at T_SE_HIP_EW)
  roofTri([T_SE_HIP_N, E_SE_W, Y_SE_EAVE], [T_W3_MID, E_SE_MID, Y_SE_PEAK], [T_SE_HIP_EW, E_EW_RIDGE, Y_EW_RIDGE], true);
  roofTri([T_SE_HIP_N, E_SE_W, Y_SE_EAVE], [T_SE_HIP_EW, E_EW_RIDGE, Y_EW_RIDGE], [T_SE_HIP_N, E_E, Y_SE_EAVE], true);
  // Continuous coplanar east slope (split into non-overlapping quads: east wing + SE gable)
  roofQuad([T_EREC_S - 0.16, E_E, Y_SE_EAVE], [T_SE_HIP_EW, E_E, Y_SE_EAVE], [T_SE_HIP_EW, E_EW_RIDGE, Y_EW_RIDGE], [T_EREC_S - 0.16, E_EW_RIDGE, Y_EW_RIDGE], true);
  roofQuad([T_SE_HIP_EW, E_E, Y_SE_EAVE], [T_S + 0.20, E_E, Y_SE_EAVE], [T_S + 0.20, E_EW_RIDGE, Y_EW_RIDGE], [T_SE_HIP_EW, E_EW_RIDGE, Y_EW_RIDGE], true);
  roofQuad([T_SE_HIP_EW, E_EW_RIDGE, Y_EW_RIDGE], [T_S + 0.20, E_EW_RIDGE, Y_EW_RIDGE], [T_S + 0.20, E_SE_MID, Y_SE_PEAK], [T_W3_MID, E_SE_MID, Y_SE_PEAK], true);
  // East wing west slope (drops onto the SE flat TPO valley strip at e = 50.20, y = 78.80)
  roofQuad([T_EREC_S - 0.16, 50.20, Y_VALLEY], [T_W3_MID, 50.20, Y_VALLEY], [T_W3_MID, E_EW_RIDGE, Y_EW_RIDGE], [T_EREC_S - 0.16, E_EW_RIDGE, Y_EW_RIDGE], true);
  ridgeCap([T_W3_MID, E_SE_MID, Y_SE_PEAK], [T_S + 0.20, E_SE_MID, Y_SE_PEAK], 0.13, true);
  ridgeCap([T_EREC_S - 0.16, E_EW_RIDGE, Y_EW_RIDGE], [T_SE_HIP_EW, E_EW_RIDGE, Y_EW_RIDGE], 0.11, true);
  ridgeCap([T_SE_HIP_EW, E_EW_RIDGE, Y_EW_RIDGE], [T_W3_MID, E_SE_MID, Y_SE_PEAK], 0.11, false);

  // Wide shed dormer + 2 small white skylights on east roof slope
  {
    const st0 = 11.80, st1 = 15.80, seF = 53.65, sy0 = 78.10, sy1 = 79.60, seB = 52.20, syB = 80.55;
    new Face('E', seF).wall(rectPts(st0, st1, sy0, sy1), [
      { uc: 12.60, w: 0.95, y0: 78.38, y1: 79.40, sashes: 1, mx: 2, my: 2, muntCol: MUNT_DK },
      { uc: 13.80, w: 0.95, y0: 78.38, y1: 79.40, sashes: 1, mx: 2, my: 2, muntCol: MUNT_DK },
      { uc: 15.00, w: 0.95, y0: 78.38, y1: 79.40, sashes: 1, mx: 2, my: 2, muntCol: MUNT_DK },
    ], P('stucco'), STUCCO);
    g.set(P('stucco'), STUCCO);
    ltri([st0, seF, sy0], [st0, seF, sy1], [st0, seB, syB], [-1, 0, 0], [0, 0, 0, 1.50, 1.45, 2.45]);
    ltri([st1, seF, sy0], [st1, seF, sy1], [st1, seB, syB], [1, 0, 0], [0, 0, 0, 1.50, 1.45, 2.45]);
    const shedY = (e: number) => sy1 + ((seF - e) / (seF - seB)) * (syB - sy1);
    g.set(P('shingle'), SHAKE);
    roofQuad([st0 - 0.10, seF + 0.10, shedY(seF + 0.10)], [st1 + 0.10, seF + 0.10, shedY(seF + 0.10)], [st1 + 0.10, seB, syB], [st0 - 0.10, seB, syB], false);
    // 2 small framed white skylights (matching 2025 aerial)
    const sky = (t0: number, t1: number, e0: number, e1: number, yFn: (e: number) => number) => {
      g.set(P('concrete'), SHAKE_CAP);
      roofQuad([t0 - 0.08, e0 - 0.08, yFn(e0 - 0.08) + 0.04], [t1 + 0.08, e0 - 0.08, yFn(e0 - 0.08) + 0.04],
        [t1 + 0.08, e1 + 0.08, yFn(e1 + 0.08) + 0.04], [t0 - 0.08, e1 + 0.08, yFn(e1 + 0.08) + 0.04], false);
      g.set(P('concrete'), SKYLIGHT);
      roofQuad([t0, e0, yFn(e0) + 0.06], [t1, e0, yFn(e0) + 0.06], [t1, e1, yFn(e1) + 0.06], [t0, e1, yFn(e1) + 0.06], false);
    };
    sky(12.60, 14.90, 52.55, 53.35, shedY);
    sky(22.20, 24.40, 52.35, 53.15, (e: number) => Y_SE_EAVE + (E_E - e) * SE_SLOPE);
  }

  // 7n. Two tall Tudor chimneys on east slope (top y = 84.00)
  tudorChimney(18.80, 53.55, 84.00);
  tudorChimney(9.10, 53.55, 84.00);

  // 7o. Rooftop exhaust hood (e = 37.50, top y = 83.48), small vent (e = 42.00), & 2 silver flues
  {
    const ht = -1.85, he = 37.50;
    k.box(0.86, 0.28, 0.86, { p: [he, Y_TPO + 0.14, ht], c: '#9a9d9e', g: 0.55, m: 0.35 });
    k.lathe([
      [0.36, 0.24], [0.36, 0.60], [0.50, 0.70], [0.52, 0.80],
      [0.44, 0.90], [0.50, 1.06], [0.46, 1.08], [0.02, 1.04],
    ], { p: [he, Y_TPO, ht], c: '#b6b9b6', g: 0.50, m: 0.20 }, 16);
    cbox(ht - 0.48, ht + 0.48, he - 0.48, he + 0.48, Y_TPO, 83.48);
    // Small vent at e = 42.00
    k.cyl(0.14, 0.14, 0.38, { p: [42.00, Y_TPO + 0.19, -1.30], c: '#a2a6a8', g: 0.45, m: 0.45 }, 10);
    k.cyl(0.22, 0.10, 0.08, { p: [42.00, Y_TPO + 0.42, -1.30], c: '#a2a6a8', g: 0.45, m: 0.45 }, 10);
    // 2 small silver round metal flue pipes above central roof near (t = 10.5, e = 39.5)
    for (const ft of [10.25, 10.75]) {
      k.cyl(0.11, 0.11, 2.05, { p: [39.50, 80.75, ft], c: '#a8aeb2', g: 0.38, m: 0.65 }, 10);
      k.cyl(0.17, 0.06, 0.08, { p: [39.50, 81.82, ft], c: '#a8aeb2', g: 0.38, m: 0.65 }, 10);
    }
  }

  // =========================================================================
  // 8. MAIN BUILDING VOLUME & GABLE COLLIDERS (strictly outward-wound)
  // =========================================================================
  // North wing split around W1 recessed SW corner alcove (t = 1.60..3.55, e = 31.12..32.60, y < 73.00)
  cbox(T_N, 1.60, E_NW_W, E_NW_E, Y_SKIRT, Y_NW_F1);
  cbox(1.60, T_NW_S, 32.60, E_NW_E, Y_SKIRT, Y_NW_F1);
  cbox(T_N, T_NW_S, E_NW_W, E_NW_E, Y_NW_F1, Y_NW_EAVE);
  // Gable wall colliders on north wing
  ctri([T_NW_G0, E_NW_W, Y_NW_EAVE], [T_NW_G1, E_NW_W, Y_NW_EAVE], [T_NW_GM, E_NW_W, Y_NW_PEAK], [0, -1, 0]);
  ctri([T_NW_S, E_NW_W, Y_NW_EAVE], [T_NW_S, 38.08, Y_NW_EAVE], [T_NW_S, E_NWS_RIDGE, Y_NWS_PEAK], [1, 0, 0]);
  ctri([T_N, 47.20, Y_NW_EAVE], [T_N, E_NW_E, Y_NW_EAVE], [T_N, 50.00, Y_NE_PEAK], [-1, 0, 0]);
  ctri([tENG0, E_NW_E, Y_NW_EAVE], [tENG1, E_NW_E, Y_NW_EAVE], [tENGM, E_NW_E, yENPeak], [0, 1, 0]);
  // Main/south block volumes
  cbox(T_NW_S, T_W3_N, E_W, E_EREC, Y_SKIRT, Y_W2_EAVE);
  cbox(T_W3_N, T_W3_S, E_W, E_SW_E, Y_SKIRT, Y_W3_F2);
  cbox(T_W3_N, T_W3_S, E_JETTY, E_SW_E, Y_W3_F2, Y_W3_EAVE, true);
  ctri([T_W3_N, E_JETTY, Y_W3_EAVE], [T_W3_S, E_JETTY, Y_W3_EAVE], [T_W3_MID, E_JETTY, Y_W3_PEAK], [0, -1, 0]);
  cbox(T_W3_S, T_S, E_W, E_SW_E, Y_SKIRT, Y_W4_EAVE);
  cbox(T_W3_N, T_SC_S, E_SW_E, E_SE_W, Y_SKIRT, Y_SC_EAVE);
  cbox(T_SC_S, T_LOGGIA, E_SW_E, E_SE_W, Y_SKIRT, Y_BALC);
  cbox(T_EREC_S, T_S, E_SE_W, E_E, Y_SKIRT, Y_SE_EAVE);
  ctri([T_S, E_SE_W, Y_SE_EAVE], [T_S, E_E, Y_SE_EAVE], [T_S, E_SE_MID, Y_SE_PEAK], [1, 0, 0]);
  // East-recess upper wall (77.20..78.80) and east-wing north parapet/gable
  cquad([T_NW_S, E_EREC, Y_W2_EAVE], [T_EREC_S, E_EREC, Y_W2_EAVE], [T_EREC_S, E_EREC, Y_NW_EAVE], [T_NW_S, E_EREC, Y_NW_EAVE], [0, 1, 0]);
  cquad([T_EREC_S, E_EREC, Y_SE_EAVE], [T_EREC_S, 50.20, Y_SE_EAVE], [T_EREC_S, 50.20, Y_VALLEY + 0.24], [T_EREC_S, E_EREC, Y_VALLEY + 0.24], [-1, 0, 0]);
  ctri([T_EREC_S, 50.20, Y_SE_EAVE], [T_EREC_S, E_E, Y_SE_EAVE], [T_EREC_S, E_EW_RIDGE, Y_EW_RIDGE], [-1, 0, 0]);

  // =========================================================================
  // 9. FINALIZE EXTRA MESHES (1 Kit mesh + merged ring-frieze + 1 decal)
  // =========================================================================
  const rfTex = ringFriezeTex();
  if (rfTex && rfIdx.length > 0) {
    const rfGeo = new THREE.BufferGeometry();
    rfGeo.setAttribute('position', new THREE.Float32BufferAttribute(rfPos, 3));
    rfGeo.setAttribute('normal', new THREE.Float32BufferAttribute(rfNor, 3));
    rfGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rfUv, 2));
    rfGeo.setIndex(rfIdx);
    rfGeo.computeBoundingSphere();
    const rfMat = new THREE.MeshStandardMaterial({
      map: rfTex, alphaTest: 0.45, side: THREE.DoubleSide,
      roughness: 0.65, metalness: 0.15,
    });
    const rfMesh = new THREE.Mesh(rfGeo, rfMat);
    rfMesh.name = 'sigma_chi_ring_frieze';
    rfMesh.receiveShadow = true;
    rfMesh.matrixAutoUpdate = false;
    rfMesh.updateMatrix();
    localGroup.add(rfMesh);
  }

  if (k.parts.length > 0) {
    const kitMesh = new THREE.Mesh(k.geo(), KM);
    kitMesh.name = 'sigma_chi_kit';
    kitMesh.castShadow = kitMesh.receiveShadow = true;
    kitMesh.matrixAutoUpdate = false;
    kitMesh.updateMatrix();
    localGroup.add(kitMesh);
  }
  extra.push(localGroup);
}
