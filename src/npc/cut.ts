/** Haircuts. A cut is a map of the scalp: for each spot, how long the hair that grows there may be, and its dye. The hair mesh is really cut with it: hair on the head shrinks towards the scalp, hanging hair and fringes end at a ragged line, and shaved spots show stubble on the skin.
 *  The map travels in Look.cut as text, so a haircut is saved and everyone else sees it. Lengths are metres from the root. */
import * as THREE from 'three';
import type { Person } from './chars';

/** Columns go round the head from the nose to the wearer's left, back, right. Rows go up: SIDE rows from the nape to the widest part, then the dome to the crown. */
export const COLS = 32, ROWS = 15, SIDE = 6, CELLS = COLS * ROWS;
/** The lengths a spot can have, from shaved to never cut. */
export const LEN = [0, .0015, .003, .006, .009, .013, .018, .025, .035, .05, .07, .1, .14, .2, .3, .6], UNCUT = 15;
export const DYES = ['', '#4b2e83', '#e8c547', '#d81f3c', '#1f6fe0', '#1fae5a', '#ff6fb5', '#f4f1e6', '#17151a', '#ff7a1a', '#16c7c7', '#a86bff', '#7a4a24', '#f2e27a', '#9aa0a8', '#c8ff2e'];
export const DYE_NAMES = ['natural', 'purple', 'gold', 'red', 'blue', 'green', 'pink', 'bleached', 'black', 'orange', 'teal', 'lavender', 'brown', 'blonde', 'silver', 'tennis ball green'];
/** One byte per spot: length in the low four bits, dye in the high four. */
export type Cut = Uint8Array;
export const uncut = (): Cut => new Uint8Array(CELLS).fill(UNCUT);
export const packCut = (c: Cut) => { let s = ''; for (const b of c) s += String.fromCharCode(b); return btoa(s); };
export function readCut(s?: string): Cut | null { if (!s) return null; try { const b = atob(s); if (b.length !== CELLS) return null; return Uint8Array.from(b, c => c.charCodeAt(0)); } catch { return null; } }
export const plain = (c: Cut) => c.every(b => b === UNCUT);
export const nearest = (m: number) => { let b = 0; for (let i = 1; i < LEN.length; i++) if (Math.abs(LEN[i] - m) < Math.abs(LEN[b] - m)) b = i; return b; };

const AX = .02, WIDE = .1, LOW = -.06, HANG = -.03, FACE = .135, V = THREE.Vector3, M = THREE.Matrix4, sm = THREE.MathUtils.smoothstep, cl = THREE.MathUtils.clamp;
/** Where on the map the hair at a point of the head grows from. p: metres from the head joint, rest pose (x to the wearer's left, y up, z forward). u goes round, v up, both 0 to 1. hang: how far it hangs down from its root, 0 for hair lying on the head. */
export function spotOf(p: THREE.Vector3) {
  const z = p.z - AX, az = Math.atan2(p.x, z), front = 1 - sm(Math.abs(az), .8, 1.15), line = lineOf(az), y = Math.max(p.y, line), hang = y - p.y;
  const el = y > WIDE ? Math.atan2(y - WIDE, Math.hypot(p.x, z) * (hang ? 1 - front * .15 : 1)) : 0, v = y > WIDE ? (SIDE + el / (Math.PI / 2) * (ROWS - SIDE)) / ROWS : cl((y - LOW) / (WIDE - LOW), 0, 1) * SIDE / ROWS; return { u: ((az / (Math.PI * 2)) % 1 + 1) % 1, v: cl(v, 0, 1), hang, front };
}
/** Height of the hairline: across the forehead, then down past the temples to the sideburns and round the neck. az is the angle from the nose. */
const lineOf = (az: number) => FACE + (HANG - FACE) * cl((Math.abs(az) - .72) / .55, 0, 1);
/** Length of a hair that hangs this far below its root line. */
const reach = (hang: number, front: number) => .05 - front * .03 + hang;
/** The length a straight cut at point p leaves, or null where hair lies on the head. */
export const lineAt = (p: THREE.Vector3) => { const s = spotOf(p); return s.hang > .004 ? reach(s.hang, s.front) : null; };
/** Direction from the head's middle to the centre of a spot, for brushes and for the barber's hands. */
export function dirOf(i: number, out = new V()) { const u = (i % COLS + .5) / COLS * Math.PI * 2, r = ((i / COLS) | 0) + .5, el = r > SIDE ? (r - SIDE) / (ROWS - SIDE) * Math.PI / 2 : 0; return out.set(Math.sin(u) * Math.cos(el), r > SIDE ? Math.sin(el) : (r / SIDE - 1) * 1.15, Math.cos(u) * Math.cos(el)); }
/** Middle of a spot on the head, metres from the head joint. */
export const placeOf = (i: number, out = new V()) => { dirOf(i, out); const r = ((i / COLS) | 0) + .5; return r > SIDE ? out.multiplyScalar(.1).add(new V(0, WIDE, AX)) : out.set(out.x * .095, LOW + r / SIDE * (WIDE - LOW), out.z * .1 + AX); };
/** Spots within rad metres of a point, with how much they count from 0 to 1. */
export function near(p: THREE.Vector3, rad: number) { const s = spotOf(p), L: [number, number][] = [], o = new V(), at = p.clone(); if (s.hang) { at.y = lineOf(Math.atan2(p.x, p.z - AX)); } for (let i = 0; i < CELLS; i++) { placeOf(i, o); const d = o.distanceTo(at); if (d < rad + .012) L.push([i, 1 - sm(d, rad * .75, rad + .012)]); } return L; }

/** Head joint space from a mesh's own packed space, in metres. */
const toRest = (inv: THREE.Matrix4) => { const c = new V(), s = new V().setFromMatrixColumn(inv, 0).length(), q = new THREE.Quaternion(), e = new V(); inv.clone().invert().decompose(c, q, e); return new M().makeScale(s, s, s).multiply(new M().makeTranslation(-c.x, -c.y, -c.z)); };
const FU = 40, FV = 26, skulls = new WeakMap<THREE.BufferGeometry, Float32Array>();
const fine = (p: THREE.Vector3) => { const z = p.z - AX, r = Math.hypot(p.x, z), u = ((Math.atan2(p.x, z) / (Math.PI * 2)) % 1 + 1) % 1, v = p.y > WIDE ? .4 + Math.atan2(p.y - WIDE, r) / (Math.PI / 2) * .6 : cl((p.y + .12) / (WIDE + .12), 0, 1) * .4; return [Math.min(FU - 1, (u * FU) | 0), Math.min(FV - 1, (v * FV) | 0)]; };
const off = (p: THREE.Vector3, o: THREE.Vector3) => o.set(p.x, Math.max(0, p.y - WIDE), p.z - AX);
/** Distance from the middle of the head to the skin, in every direction, without the ears. */
function skull(g: THREE.BufferGeometry, inv: THREE.Matrix4, heads: Set<number>) {
  let R = skulls.get(g); if (R) return R; const T = toRest(inv), P = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bins: number[][] = Array.from({ length: FU * FV }, () => []), p = new V(), o = new V();
  for (let i = 0; i < P.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (heads.has(si.getComponent(i, k))) w += sw.getComponent(i, k); if (w < .4) continue; p.fromBufferAttribute(P, i).applyMatrix4(T); if (p.y < -.14) continue; const [a, b] = fine(p); bins[b * FU + a].push(off(p, o).length()); }
  R = new Float32Array(FU * FV); for (let i = 0; i < R.length; i++) { const b = bins[i].sort((x, y) => x - y); const c = i % FU, ear = c > 7 && c < 13 || c > 27 && c < 33; R[i] = b.length ? b[ear ? (b.length * .4) | 0 : b.length - 1] : 0; }
  for (let n = 0; n < 40 && R.includes(0); n++) { const Q = R.slice(); for (let b = 0; b < FV; b++) for (let a = 0; a < FU; a++) if (!R[b * FU + a]) { let s = 0, c = 0; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const yy = b + y; if (yy < 0 || yy >= FV) continue; const v = R[yy * FU + (a + x + FU) % FU]; if (v) { s += v; c++; } } if (c) Q[b * FU + a] = s / c; } R = Q; }
  for (let b = 6; b < 13; b++) for (const a of [8, 9, 10, 11, 12, 28, 29, 30, 31, 32]) R[b * FU + a] = Math.min(R[b * FU + a], .082); // behind the ears
  { const Q = R.slice(); for (let b = 0; b < FV; b++) for (let a = 0; a < FU; a++) { let s = 0, c = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const yy = b + y; if (yy < 0 || yy >= FV) continue; s += R[yy * FU + (a + x + FU) % FU]; c++; } Q[b * FU + a] = s / c; } R = Q; }
  skulls.set(g, R); return R;
}
const ready = new WeakSet<THREE.BufferGeometry>(), scalps = new WeakMap<THREE.BufferGeometry, WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>>(), naturals = new WeakMap<THREE.BufferGeometry, Float32Array>(), lies = new WeakMap<THREE.BufferGeometry, Float32Array>();
/** Adds to a hair mesh what its cut shader needs, and works out how long it is everywhere. */
function prepHair(g: THREE.BufferGeometry, inv: THREE.Matrix4, R: Float32Array) {
  if (ready.has(g)) return; ready.add(g); const T = toRest(inv), back = T.clone().invert(), P = g.attributes.position, n = P.count, out = new Float32Array(n * 3), uv = new Float32Array(n * 4), p = new V(), o = new V(), z = new V().applyMatrix4(back), nat = new Float32Array(CELLS), lie = new Float32Array(CELLS);
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(P, i).applyMatrix4(T); const s = spotOf(p), [a, b] = fine(p), r = off(p, o).length(), hh = Math.max(0, r - R[b * FU + a]), free = s.hang > 0 && (s.front > .3 ? s.hang > .004 : hh > .011 || s.hang > .05), len = free ? Math.max(hh, reach(s.hang, s.front)) : hh; o.applyMatrix4(back).sub(z); out.set([o.x, o.y, o.z], i * 3); uv.set([r > 1e-4 ? hh / r : 0, hh, len, free ? 1 : 0], i * 4);
    const c = Math.min(COLS - 1, (s.u * COLS) | 0), q = Math.min(ROWS - 1, (s.v * ROWS) | 0), k = q * COLS + c; nat[k] = Math.max(nat[k], len, .004); if (!free) lie[k] = Math.max(lie[k], hh);
  }
  const at = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p.fromBufferAttribute(P, i).applyMatrix4(T); at.set([p.x, p.y, p.z], i * 3); } g.setAttribute('aOut', new THREE.BufferAttribute(out, 3)); g.setAttribute('aHair', new THREE.BufferAttribute(uv, 4)); g.setAttribute('aHead', new THREE.BufferAttribute(at, 3)); naturals.set(g, nat); lies.set(g, lie);
}
/** The skin mesh with a mark on every vertex that has hair over it, for stubble. */
function prepSkin(g: THREE.BufferGeometry, inv: THREE.Matrix4, hair: THREE.BufferGeometry) {
  let by = scalps.get(g); if (!by) scalps.set(g, by = new WeakMap()); let o = by.get(hair); if (o) return o; const T = toRest(inv), P = g.attributes.position, A = hair.attributes.aHead, F = hair.attributes.aHair, at = new Float32Array(P.count * 3), sc = new Float32Array(P.count), p = new V(), cell = new Map<string, number[]>(), S = .025, key = (x: number, y: number, z: number) => `${Math.floor(x / S)},${Math.floor(y / S)},${Math.floor(z / S)}`;
  for (let i = 0; i < A.count; i++) { if (F.getW(i) > .5) continue; const k = key(A.getX(i), A.getY(i), A.getZ(i)); (cell.get(k) ?? cell.set(k, []).get(k)!).push(i); }
  for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i).applyMatrix4(T); at.set([p.x, p.y, p.z], i * 3); if (p.y < -.1 || p.length() > .4) continue; let d = 1; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const j of cell.get(key(p.x + x * S, p.y + y * S, p.z + z * S)) ?? []) d = Math.min(d, Math.hypot(A.getX(j) - p.x, A.getY(j) - p.y, A.getZ(j) - p.z)); const l = lineOf(Math.atan2(p.x, p.z - AX)); sc[i] = (1 - sm(d, .012, .026)) * sm(p.y, l - .012, l + .012); }
  o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); o.name = g.name; o.boundingBox = g.boundingBox; o.boundingSphere = g.boundingSphere; o.userData = g.userData; o.setAttribute('aHead', new THREE.BufferAttribute(at, 3)); o.setAttribute('aScalp', new THREE.BufferAttribute(sc, 1)); by.set(hair, o); return o;
}

/** The same sums as spotOf, for the graphics card. */
const GLSL = `uniform sampler2D uCut,uDye;uniform vec3 uGuide;
vec2 hairSpot(vec3 p){float z=p.z-${AX.toFixed(3)},az=atan(p.x,z),w=abs(az),y=max(p.y,mix(${FACE.toFixed(3)},${HANG.toFixed(3)},clamp((w-.72)/.55,0.,1.))),k=y>p.y?1.-.15*(1.-smoothstep(.8,1.15,w)):1.;
float v=y>${WIDE.toFixed(3)}?(${SIDE}.+atan(y-${WIDE.toFixed(3)},length(vec2(p.x,z))*k)/1.5707963*${ROWS - SIDE}.)/${ROWS}.:clamp((y-(${LOW.toFixed(3)}))/${(WIDE - LOW).toFixed(3)},0.,1.)*${(SIDE / ROWS).toFixed(5)};return vec2(az/6.2831853,v);}
vec2 hairLen(vec2 s){vec2 r=textureLod(uCut,s,0.).rg;return vec2(.6,.2)*r*r;}
/** Strands: columns round the head, each with its own length, thin ones on top of locks. */
float lockOf(vec3 p){float a=atan(p.x,p.z-.02);return fract(sin(floor(a*230.)*12.9898)*43758.55)*.5+fract(sin(floor(a*71.)*78.233)*24634.63)*.3+fract(sin(floor(a*23.)*39.425)*13758.54)*.2;}
float hhash(vec3 p){p=fract(p*.3183+vec3(.1,.7,.3));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}`;
type Shader = THREE.WebGLProgramParametersWithUniforms;
/** One person's haircut: their own copies of the hair and skin materials, with their own map. */
export class Cutter {
  map: Cut; /** Natural length of each spot for this hair, 0 where none grows. */ natural: Float32Array; /** How far uncut hair stands off the head round each spot. */ private thick = new Float32Array(CELLS); private a = new Uint8Array(CELLS * 4); private b = new Uint8Array(CELLS * 4); private ta: THREE.DataTexture; private tb: THREE.DataTexture; private mats: THREE.Material[] = []; private back: (() => void)[] = []; private guide = { value: new V(0, -9, 0) }; private bone?: THREE.Object3D; private rest = new M(); private R?: Float32Array; private w = new M(); private inv = new M();
  constructor(p: Person, map: Cut) {
    this.map = map.slice(); const tx = (d: Uint8Array, dye: boolean) => { const t = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, COLS, ROWS); t.wrapS = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; if (dye) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }; this.ta = tx(this.a, false); this.tb = tx(this.b, true); this.natural = new Float32Array(CELLS);
    const all = [...p.meshes(false), ...p.meshes(true)].filter((m, i, A) => A.indexOf(m) === i), nm = (m: THREE.SkinnedMesh) => (m.name || m.parent?.name || ''), hd = (m: THREE.SkinnedMesh) => m.skeleton.bones.findIndex(b => b.name === 'Head'), body = all.filter(m => /^body/.test(nm(m))), hair = all.filter(m => m.userData.hair), B0 = body[0]; if (!B0 || !hair.length) return;
    const heads = new Set(B0.skeleton.bones.map((b, i) => /^(Head|neck_01)$/.test(b.name) ? i : -1)), R = skull(B0.geometry, B0.skeleton.boneInverses[hd(B0)], heads); for (const m of hair) { prepHair(m.geometry, m.skeleton.boneInverses[hd(m)], R); const N = naturals.get(m.geometry)!, H = lies.get(m.geometry)!; for (let i = 0; i < CELLS; i++) { this.natural[i] = Math.max(this.natural[i], N[i]); this.thick[i] = Math.max(this.thick[i], H[i]); } } this.smooth(); this.spread(); this.R = R; const h0 = hair[0], hi = hd(h0), iv = h0.skeleton.boneInverses[hi]; this.bone = h0.skeleton.bones[hi]; this.rest.copy(iv).multiply(toRest(iv).invert());
    const own = (m: THREE.SkinnedMesh, patch: (s: Shader) => void, key: string) => { const was = m.material as THREE.MeshStandardMaterial; let c = this.mats.find(q => q.userData.of === was) as THREE.MeshStandardMaterial | undefined; if (!c) { c = was.clone(); c.userData.of = was; c.onBeforeCompile = (s, r) => { was.onBeforeCompile(s, r); s.uniforms.uCut = { value: this.ta }; s.uniforms.uDye = { value: this.tb }; s.uniforms.uGuide = this.guide; patch(s); }; c.customProgramCacheKey = () => was.customProgramCacheKey() + key; this.mats.push(c); } m.material = c; this.back.push(() => { m.material = was; }); };
    for (const m of hair) { own(m, hairShader, 'cut5'); const was = m.material as THREE.MeshStandardMaterial, d = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, map: was.map, alphaTest: Math.max(.4, was.alphaTest) }), old = m.customDepthMaterial; d.onBeforeCompile = s => { s.uniforms.uCut = { value: this.ta }; s.uniforms.uDye = { value: this.tb }; s.uniforms.uGuide = this.guide; hairShadow(s); }; d.customProgramCacheKey = () => 'cutShadow'; this.mats.push(d); m.customDepthMaterial = d; this.back.push(() => { m.customDepthMaterial = old; }); }
    for (const m of body) { const g = m.geometry, col = new THREE.Color((hair[0].material as THREE.MeshStandardMaterial).color); m.geometry = prepSkin(g, m.skeleton.boneInverses[hd(m)], hair.find(h => !/_lod/.test(nm(h)))!.geometry); this.back.push(() => { m.geometry = g; }); own(m, s => { s.uniforms.uHairC = { value: col }; skinShader(s); }, 'cut5'); }
    this.sync();
  }
  /** Fills small holes between hair cards, so a spot counts as haired when the ones round it are. */
  private smooth() { const N = this.natural, Q = N.slice(); for (let i = 0; i < CELLS; i++) if (!N[i]) { const r = (i / COLS) | 0, c = i % COLS; let s = 0, k = 0; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const yy = r + y; if (yy < 0 || yy >= ROWS) continue; const v = N[yy * COLS + (c + x + COLS) % COLS]; if (v) { s += v; k++; } } if (k > 2 || (r > SIDE + 3 && k > 1)) Q[i] = s / k; } this.natural = Q; }
  /** The thickest hair among the neighbours of a spot, so blending between two uncut spots never thins what grows there. */
  private spread() { const T = this.thick, Q = new Float32Array(CELLS); for (let i = 0; i < CELLS; i++) { const r = (i / COLS) | 0, c = i % COLS; let m = 0; for (let y = -1; y < 2; y++) { const yy = r + y; if (yy < 0 || yy >= ROWS) continue; for (let x = -1; x < 2; x++) m = Math.max(m, T[yy * COLS + (c + x + COLS) % COLS]); } Q[i] = Math.min(.19, m * 1.04 + .004); } this.thick = Q; }
  /** How long the hair at a spot is now, as a step of LEN. */
  shown(i: number, map = this.map) { const n = this.natural[i]; return n ? nearest(Math.min(n, LEN[map[i] & 15])) : 0; }
  set(m: Cut) { this.map.set(m); this.sync(); }
  sync() { const c = new THREE.Color(); for (let i = 0; i < CELLS; i++) { const l = LEN[this.map[i] & 15], d = this.map[i] >> 4; this.a[i * 4] = Math.round(Math.sqrt(l / .6) * 255); this.a[i * 4 + 1] = Math.round(Math.sqrt(Math.min(l, this.thick[i]) / .2) * 255); this.a[i * 4 + 3] = 255; if (d) { c.set(DYES[d]).convertLinearToSRGB(); this.b[i * 4] = c.r * 255; this.b[i * 4 + 1] = c.g * 255; this.b[i * 4 + 2] = c.b * 255; } this.b[i * 4 + 3] = d ? 255 : 0; } this.bleed(); this.ta.needsUpdate = this.tb.needsUpdate = true; }
  /** Gives undyed spots the colour of a dyed neighbour, so the edge of a dye does not fade through black. */
  private bleed() { for (let i = 0; i < CELLS; i++) if (!this.b[i * 4 + 3]) { const r = (i / COLS) | 0, c = i % COLS; this.b[i * 4] = this.b[i * 4 + 1] = this.b[i * 4 + 2] = 0; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const yy = r + y; if (yy < 0 || yy >= ROWS) continue; const j = yy * COLS + (c + x + COLS) % COLS; if (this.b[j * 4 + 3]) { this.b.copyWithin(i * 4, j * 4, j * 4 + 3); break; } } } }
  /** From head joint space to the world, as the head is now. */
  world() { this.bone?.updateWorldMatrix(true, false); return this.w.copy(this.bone!.matrixWorld).multiply(this.rest); }
  /** Where a ray in the world meets the hair or the scalp: a point in head joint space with the direction away from the head, or null. */
  hit(o: THREE.Vector3, d: THREE.Vector3): { p: THREE.Vector3; n: THREE.Vector3 } | null {
    if (!this.bone || !this.R) return null; this.inv.copy(this.world()).invert(); const a = o.clone().applyMatrix4(this.inv), b = d.clone().transformDirection(this.inv), p = new V(), q = new V(), near = Math.max(0, new V(0, .02, AX).sub(a).dot(b) - .5);
    for (let t = near; t < near + 1; t += .004) {
      p.copy(a).addScaledVector(b, t); if (p.y < -.5 || p.y > .4) continue; const s = spotOf(p), i = Math.min(ROWS - 1, (s.v * ROWS) | 0) * COLS + Math.min(COLS - 1, (s.u * COLS) | 0), L = Math.min(this.natural[i], LEN[this.map[i] & 15]), [x, y] = fine(p), r = off(p, q).length();
      const body = p.y > -.12 ? this.R[y * FU + x] : .05, hangs = s.hang > 0 && L > reach(s.hang, s.front); if (r < body + (s.hang ? hangs ? .028 : .002 : Math.min(L, .05) * .8)) { q.copy(off(p, q)).normalize(); if (p.y < WIDE) q.y = .15; return { p: p.clone(), n: q.normalize().clone() }; }
    } return null;
  }
  /** Tints the spot under the tool: point on the head, or null. */
  mark(p: THREE.Vector3 | null) { if (!p) { this.guide.value.set(0, -9, 0); return; } this.guide.value.copy(p); }
  free() { for (const f of this.back) f(); for (const m of this.mats) m.dispose(); this.ta.dispose(); this.tb.dispose(); }
}
/** Hair on the head sinks to the length it was cut to. The layers keep their order, so they do not flicker through each other. */
const SINK = `vHead=aHead;vHair=aHair;{float L=hairLen(hairSpot(aHead)).g;if(aHair.w<.5&&aHair.y>L){float h=min(aHair.y,max(L,.0012)*(.72+.28*smoothstep(0.,.05,aHair.y))+.0012);transformed-=aOut*aHair.x*(1.-h/aHair.y);}}`;
/** How much of the hair is left at a pixel. Hanging hair ends strand by strand, clipped hair thins out until the skin shows. */
const LEFT = `float hairLeft(vec2 q){vec2 L=hairLen(q);float st=lockOf(vHead),w=length(fwidth(vHead))*700.,n=mix(hhash(floor(vHead*700.)),.5,clamp(w-.6,0.,1.)),e=1.;
if(vHair.w>.02&&vHair.z>.012){float end=L.r*(1.+(st-.55)*.2)+(st-.5)*.006;e=1.-smoothstep(end-.0025,end+.0005,vHair.z);}
if(vHair.w<.98){float dens=smoothstep(.0008,.0085,L.g+(st-.5)*.003);e*=mix(step(n,dens*1.05),1.,smoothstep(.007,.011,L.g))*step(.0008,L.g);if(vHair.y>.06&&L.g<vHair.y*.3)e=0.;}
return e;}`;
/** The guide the player sees: a thin ring under the tool. */
const RING = `diffuseColor.rgb+=vec3(.25,.18,.02)*(1.-smoothstep(.018,.024,distance(vHead,uGuide)))*smoothstep(.014,.019,distance(vHead,uGuide));`;
const hairVertex = (v: string) => v.replace('#include <common>', `#include <common>\nattribute vec3 aOut,aHead;attribute vec4 aHair;varying vec3 vHead;varying vec4 vHair;${GLSL}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${SINK}`);
const hairHead = `#include <common>\nvarying vec3 vHead;varying vec4 vHair;${GLSL}\n${LEFT}`;
function hairShader(s: Shader) {
  s.vertexShader = hairVertex(s.vertexShader);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', hairHead).replace('#include <color_fragment>', `#include <color_fragment>
{vec2 q=hairSpot(vHead);float e=hairLeft(q);if(e<.05)discard;diffuseColor.a*=e;float L=hairLen(q).g;
diffuseColor.rgb*=mix(.86+.28*hhash(floor(vHead*620.)),1.,smoothstep(.008,.02,L)); // clipped hair shows its cut ends
vec4 d=textureLod(uDye,q,0.);float k=dot(diffuseColor.rgb,vec3(.3,.5,.2))/max(.004,dot(diffuse,vec3(.3,.5,.2)));diffuseColor.rgb=mix(diffuseColor.rgb,d.rgb*min(k,2.4),smoothstep(.3,.7,d.a+(lockOf(vHead)-.5)*.3));}
${RING}`);
}
/** The shadow of cut hair, cut the same way. */
function hairShadow(s: Shader) { s.vertexShader = hairVertex(s.vertexShader); s.fragmentShader = s.fragmentShader.replace('#include <common>', hairHead).replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\nif(hairLeft(hairSpot(vHead))<.5)discard;'); }
function skinShader(s: Shader) {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aHead;attribute float aScalp;varying vec3 vHead;varying float vScalp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHead=aHead;vScalp=aScalp;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uHairC;varying vec3 vHead;varying float vScalp;${GLSL}`).replace('#include <color_fragment>', `#include <color_fragment>
if(vScalp>.02){vec2 q=hairSpot(vHead);float L=hairLen(q).g,w=length(fwidth(vHead))*950.,n=mix(hhash(floor(vHead*950.)),.5,clamp(w-.6,0.,1.)),a=smoothstep(.0,.007,L),root=smoothstep(.0,.55,vScalp+(n-.5)*.35),k=root*(a*(.5+.42*n)+.09+.1*n*step(.0004,L));vec4 d=textureLod(uDye,q,0.);diffuseColor.rgb=mix(diffuseColor.rgb,mix(uHairC*.7,d.rgb*.8,smoothstep(.25,.75,d.a)),min(k,.94));
${RING}}`);
}
