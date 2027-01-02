/** Shrubs of the beds, hedges and woods: boxwood, rhododendron, cherry laurel, fountain grass and sword fern. Every plant is built here from cards that carry one painted sheet of leaves, in three grades for three distances. */
import * as THREE from 'three';
import { U } from './materials';
import { still } from '../core/shed';
import { Pool } from './kit';
import { Rng } from './types';
const V = THREE.Vector3;
/** Pictures on the sheet, 1024 pixels a side: left, top, width, height. */
const CELL = { box: [0, 0, 512, 512], rhodo: [512, 0, 512, 512], laurel: [0, 512, 512, 512], bloom: [512, 512, 256, 256], plain: [512, 768, 256, 256], fern: [768, 512, 256, 512] } as const;
type Pic = keyof typeof CELL;
function sheet() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d')!, R = new Rng(404);
  const leaf = (px: number, py: number, a: number, l: number, w: number, h: number, s: number, L: number) => { // one blade with a lit half, a dark half and a midrib
    x.save(); x.translate(px, py); x.rotate(a); for (const e of [-1, 1]) { x.fillStyle = `hsl(${h},${s}%,${L + e * 2.6}%)`; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(e * w, -l * .2, e * w * .9, -l * .75, 0, -l); x.lineTo(0, 0); x.fill(); } x.strokeStyle = `hsla(${h - 14},${s}%,${L + 15}%,.75)`; x.lineWidth = Math.max(1, l * .028); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -l * .92); x.stroke(); x.restore(); };
  const spot = (r: number): [number, number, number] => { const a = R.r(0, 6.283), d = Math.sqrt(R.n()) * r; return [256 + Math.cos(a) * d, 256 + Math.sin(a) * d, d / r]; };
  for (let q = 0; q < 3; q++) for (let i = 0; i < 230; i++) { const [px, py] = spot(212); leaf(px, py, R.r(0, 6.283), R.r(24, 36), R.r(8, 12), 98 + R.r(-10, 14), 34 + R.r(-6, 8), 14 + q * 6 + R.r(-3, 4)); } // boxwood: small, round, packed
  x.save(); x.translate(512, 0); x.beginPath(); x.rect(0, 0, 512, 512); x.clip(); for (let q = 0; q < 3; q++) for (let i = 0; i < 17; i++) { const [px, py] = spot(150), o = R.r(0, 6.283), n = 8 + R.i(3); for (let k = 0; k < n; k++) leaf(px, py, o + k / n * 6.283 + R.r(-.15, .15), R.r(74, 98), R.r(13, 17), 106 + R.r(-10, 12), 30 + R.r(-5, 7), 14 + q * 5.5 + R.r(-2.5, 4)); } x.restore(); // rhododendron: long leaves in wheels
  x.save(); x.translate(0, 512); x.beginPath(); x.rect(0, 0, 512, 512); x.clip(); for (let q = 0; q < 3; q++) for (let i = 0; i < 13; i++) { const [px, py, d] = spot(130), a = Math.atan2(py - 256, px - 256) + 1.57 + R.r(-.5, .5), L = 90 + 60 * (1 - d); for (let k = 0; k < 9; k++) { const t = k / 8, s = k % 2 ? 1 : -1; leaf(px + Math.sin(a) * L * t, py - Math.cos(a) * L * t, a + s * (.95 - .5 * t), R.r(56, 76) * (1 - .25 * t), R.r(16, 21), 92 + R.r(-8, 12), 40 + R.r(-6, 8), 15 + q * 6.5 + R.r(-2.5, 4)); } } x.restore(); // laurel: glossy leaves both sides of a shoot
  x.save(); x.translate(640, 640); for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 92 * Math.sqrt(i / 26), px = Math.cos(a) * d, py = Math.sin(a) * d, r = 25; for (let k = 0; k < 5; k++) { const b = k * 1.2566 + i; x.fillStyle = `hsl(0,0%,${74 + 22 * (1 - d / 100) + R.r(-6, 6)}%)`; x.beginPath(); x.ellipse(px + Math.cos(b) * r * .5, py + Math.sin(b) * r * .5, r * .6, r * .42, b, 0, 7); x.fill(); } x.fillStyle = 'hsl(0,0%,52%)'; x.beginPath(); x.arc(px, py, 3.5, 0, 7); x.fill(); } x.restore(); // a truss of flowers, coloured in the shader
  x.fillStyle = '#fff'; x.fillRect(512, 768, 256, 256); for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(0,0,0,${R.r(.02, .13)})`; x.fillRect(512 + R.r(0, 256), 768, R.r(1, 5), 256); }
  x.strokeStyle = 'hsl(80,30%,24%)'; x.lineWidth = 5; x.beginPath(); x.moveTo(896, 1020); x.lineTo(896, 528); x.stroke(); for (let i = 0; i < 44; i++) { const t = i / 43, y = 1006 - t * 470, l = 116 * Math.sin(Math.min(1, .3 + t * 1.5) * 1.57) * (1 - t ** 3) + 6; for (const s of [-1, 1]) leaf(896, y, s * (1.42 - .5 * t), l, 7.5, 96 + R.r(-8, 8), 38, 22 + t * 6 + R.r(-3, 3)); }
  const t = still(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
class Leaves {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = []; i: number[] = [];
  v(q: THREE.Vector3, n: THREE.Vector3, pic: Pic, u: number, v: number, l: number, warm = 0) { const [x, y, w, h] = CELL[pic]; this.p.push(q.x, q.y, q.z); this.n.push(n.x, n.y, n.z); this.u.push((x + 3 + u * (w - 6)) / 1024, 1 - (y + 3 + (1 - v) * (h - 6)) / 1024); this.c.push(l * (1 + warm), l, l * (1 - warm)); return this.p.length / 3 - 1; }
  card(q: THREE.Vector3, face: THREE.Vector3, n: THREE.Vector3, s: number, turn: number, pic: Pic, l: number, warm = 0) { const a = new V().crossVectors(face, Math.abs(face.y) < .9 ? new V(0, 1, 0) : new V(1, 0, 0)).normalize(), b = new V().crossVectors(face, a), c = Math.cos(turn) * s / 2, d = Math.sin(turn) * s / 2, k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([e, f]) => this.v(q.clone().addScaledVector(a, e * c - f * d).addScaledVector(b, e * d + f * c), n, pic, e / 2 + .5, f / 2 + .5, l, warm)); this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]); }
  /** The dark inside of a shrub, seen between its leaves. */
  heart(c: THREE.Vector3, r: THREE.Vector3, w: number, h: number) { const id: number[][] = []; for (let j = 0; j <= h; j++) { const row: number[] = [], t = j / h * 3.1416; for (let i = 0; i <= w; i++) { const a = i / w * 6.2832, o = new V(Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)); const k = this.v(o.clone().multiply(r).add(c), o, 'plain', .5, .5, 1); this.c.splice(-3, 3, .010, .018, .007); row.push(k); } id.push(row); } for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.i.push(id[j][i], id[j][i + 1], id[j + 1][i], id[j][i + 1], id[j + 1][i + 1], id[j + 1][i]); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; }
}
/** Round masses of a shrub one metre tall: centre, radius across, radius up. */
const FORM: Record<'box' | 'rhodo' | 'laurel', [number, number, number, number, number][]> = {
  box: [[0, .5, 0, .52, .5]],
  rhodo: [[.02, .52, 0, .42, .44], [.34, .36, .1, .32, .34], [-.3, .38, .16, .34, .36], [-.06, .34, -.36, .34, .33], [.1, .3, .38, .3, .29]],
  laurel: [[0, .58, .04, .34, .42], [.26, .42, -.12, .3, .4], [-.24, .4, -.1, .3, .38], [.02, .34, .28, .3, .32]] };
/** grade: 0 close, 1 middle, 2 far. */
function shrub(k: 'box' | 'rhodo' | 'laurel', grade: number) {
  const R = new Rng(k.length * 77 + 3), m = new Leaves(), F = FORM[k], per = Math.round([k === 'box' ? 120 : 34, k === 'box' ? 44 : 13, k === 'box' ? 16 : 5][grade]), S = [k === 'box' ? .27 : .36, k === 'box' ? .4 : .52, k === 'box' ? .66 : .78][grade], mid = new V(0, .35, 0);
  for (const [x, y, z, r, h] of F) {
    const c = new V(x, y, z); if (grade < 2 || k === 'box') m.heart(c, new V(r * .74, h * .78, r * .74), grade ? 6 : 9, grade ? 4 : 6);
    for (let i = 0; i < per; i++) { const w = 1 - 2 * (i + .5) / per, a = i * 2.39996 + R.r(-.3, .3), q = Math.sqrt(1 - w * w), o = new V(Math.cos(a) * q, w, Math.sin(a) * q); if (y + o.y * h < .03) continue; const e = R.r(.76, .99), p = c.clone().add(o.clone().multiply(new V(r * e, h * e, r * e))), out = p.clone().sub(mid).normalize().lerp(o, .5).add(new V(0, .3, 0)).normalize(), f = o.clone().add(new V(R.r(-1, 1), R.r(-.3, 1), R.r(-1, 1)).multiplyScalar(k === 'box' ? .55 : .7)).normalize(); m.card(p, f, out, S * R.r(.82, 1.18), R.r(0, 6.28), k, Math.max(.3, .42 + .5 * p.y + .26 * o.y + .35 * (e - .9)) * R.r(.88, 1.14) * 1.25, .05 * p.y); }
    if (k === 'rhodo') { const n = [6, 5, 3][grade]; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + x * 9, up = R.r(.25, .95), q = Math.sqrt(1 - up * up), o = new V(Math.cos(a) * q, up, Math.sin(a) * q), p = c.clone().add(o.clone().multiply(new V(r * 1.06, h * 1.07, r * 1.06))); m.card(p, o.clone().add(new V(R.r(-.2, .2), .25, R.r(-.2, .2))).normalize(), o, [.15, .17, .24][grade], R.r(0, 6), 'bloom', 1); } }
  } return m.geo();
}
/** Fountain grass: long blades that arch over, with a few seed heads above them. */
function fountain(grade: number) {
  const R = new Rng(90), m = new Leaves(), n = [96, 40, 18][grade], seg = [4, 3, 2][grade], W = [.011, .02, .038][grade];
  for (let i = 0; i < n; i++) { const head = i % 9 === 4, a = i * 2.39996, d = Math.sqrt(i / n), ca = Math.cos(a), sa = Math.sin(a), H = head ? R.r(.95, 1.12) : R.r(.62, .95) * (1 - .25 * d), out = (head ? .3 : .28 + .5 * d) * R.r(.8, 1.2), id: number[] = [];
    for (let j = 0; j <= seg; j++) { const t = j / seg, o = .07 * d + out * t * t, y = H * (t * 1.35 - .5 * t * t * (.6 + d)) , w = head ? (t > .7 ? W * 2.2 : W * .5) : W * (1 - .8 * t * t), nr = new V(ca * .5, .9, sa * .5).normalize(), l = .28 + .75 * t; for (const e of [-1, 1]) { const k = m.v(new V(ca * o - sa * e * w, y, sa * o + ca * e * w), nr, 'plain', e * .1 + .5 + (i % 7) * .05, t, 1); m.c.splice(-3, 3, ...(head && t > .7 ? [.40, .29, .17] : [.13 * l + .05 * t, .19 * l, .05 * l])); id.push(k); } } for (let j = 0; j < seg; j++) m.i.push(id[j * 2], id[j * 2 + 1], id[j * 2 + 3], id[j * 2], id[j * 2 + 3], id[j * 2 + 2]); }
  return m.geo();
}
function fern(grade: number) {
  const R = new Rng(31), m = new Leaves(), n = [13, 8, 5][grade], seg = [5, 3, 2][grade];
  for (let i = 0; i < n; i++) { const a = i * 2.39996 + R.r(-.2, .2), L = R.r(.78, 1.02), w = L * [.3, .36, .46][grade], ca = Math.cos(a), sa = Math.sin(a), rise = R.r(.55, 1.05) - .3 * (i / n), id: number[] = [];
    for (let j = 0; j <= seg; j++) { const t = j / seg, d = L * t * .92, y = .02 + L * (rise * 1.5 * t - (rise * .7 + .55) * t * t), nr = new V(ca * -.2, 1, sa * -.2).normalize(), l = .5 + .75 * t; for (const e of [-1, 0, 1]) id.push(m.v(new V(ca * d - sa * e * w / 2, y - Math.abs(e) * w * .1, sa * d + ca * e * w / 2), nr.clone().add(new V(-sa * e * .3, 0, ca * e * .3)).normalize(), 'fern', e / 2 + .5, t, l)); }
    for (let j = 0; j < seg; j++) for (let k = 0; k < 2; k++) { const q = j * 3 + k; m.i.push(id[q], id[q + 1], id[q + 4], id[q], id[q + 4], id[q + 3]); } }
  return m.geo();
}
/** Where each grade ends, in metres, and how many of a kind fit in it. */
const TO = [13, 34, 82], MAX = [140, 320, 520];
/** Pools of the kinds 0 to 4 at close range, which hold the places, and the pools that draw the same places further out. */
export function shrubs(scene: THREE.Object3D) {
  const mat = new THREE.MeshStandardMaterial({ map: sheet(), alphaTest: .42, side: THREE.DoubleSide, roughness: .74, vertexColors: true, envMapIntensity: .6 });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime: U.uTime, uGust: U.uGust, uWet: U.uWet });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime,uGust;varying float vUp;').replace('#include <begin_vertex>', `#include <begin_vertex>
vec3 org=instanceMatrix[3].xyz;float hs=fract(sin(dot(org.xz,vec2(12.98,78.23)))*43758.5),h2=fract(hs*57.3);
{float ph=org.x*.8+org.z*.6,sw=(sin(uTime*1.5+ph)*.6+sin(uTime*3.7+ph*2.3+position.x*4.)*.4)*uGust;transformed.xz+=vec2(.8,.5)*sw*.022*position.y*position.y;transformed+=normal*sin(uTime*6.+ph*3.+dot(position,vec3(17.,11.,13.)))*.006*uGust*position.y;}
vUp=position.y;bool bloom=uv.x>.5&&uv.x<.75&&uv.y<.5&&uv.y>.25;vColor.rgb*=bloom?mix(mix(vec3(.86,.30,.48),vec3(.62,.30,.72),step(.62,h2)),vec3(.95,.90,.92),step(.8,h2)):mix(vec3(.86,.94,.82),vec3(1.16,1.06,.92),h2);if(bloom&&hs<.4)transformed=vec3(0.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWet;varying float vUp;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness*(1.-.4*uWet);diffuseColor.rgb*=1.-.2*uWet;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularF90=.18;') // cards seen edge on would otherwise turn white against the sun
      .replace('#include <emissivemap_fragment>', '#if NUM_DIR_LIGHTS>0\n{float bk=pow(clamp(dot(-normalize(vViewPosition),directionalLights[0].direction),0.,1.),3.);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.1,1.1,.5)*directionalLights[0].color*bk*.10*vUp;}\n#endif');
  };
  const near: Pool[] = [], rest: Pool[] = []; [(g: number) => shrub('box', g), (g: number) => shrub('rhodo', g), (g: number) => shrub('laurel', g), fountain, fern].forEach(f => { for (let g = 0; g < 3; g++) { const p = new Pool(scene, [{ g: f(g), m: mat }], MAX[g], TO[g], g === 0, false, g ? TO[g - 1] : 0); if (g) { p.items = near[near.length - 1].items; rest.push(p); } else near.push(p); } });
  return { near, rest };
}
