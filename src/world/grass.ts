/** Blades of grass on every lawn around the player. Placement reads the same surface mask that paints the ground, so none grow on paths, and the colour comes from the same function (LAWN), so blades melt into the ground where they thin out. */
import * as THREE from 'three';
import { U, LAWN } from './materials';
import { hash } from './types';
import { hidden } from '../core/lod';
import type { World } from './world';
/** Side of a cell in metres, tufts tried in a full one and in one far off, floats per tuft: x, y, z, turn, height, order (whole part: paving close by, 0 to 15). */
const CELL = 6, FULL = 800, THIN = 220, S = 6;
/** Rectangles with no grass: x0, z0, x1, z1. */
export const BARE: number[][] = [];
/** The same for ground with any other outline. */
export const PAVED: ((x: number, z: number) => boolean)[] = [];
/** Share of the tufts still standing at a distance. The vertex shader has the same line. */
const share = (d: number) => d < 6 ? 1 : Math.pow(6 / d, 1.3);
/** A tuft: blades that bend outward from one root. position = root and height along the blade; aL = lean and half width, both sideways; uv = blade number and whether it is a flower. */
function tuft(blades: number, seg: number, wide: number, flower: boolean) {
  const p: number[] = [], l: number[] = [], u: number[] = [], ix: number[] = [], N = 9; // the shapes with fewer blades are the first ones of the full tuft
  for (let i = 0; i < blades; i++) {
    const h = (k: number) => hash(i * 17 + 5, k), a = i * 2.39996 + h(1) * .6, r = .018 + .085 * Math.sqrt((i * 3 % N) / N), rx = Math.cos(a) * r, rz = Math.sin(a) * r, d = a + (h(2) - .5) * 1.8, bend = .22 + .75 * h(3), H = .62 + .5 * h(4), w = (.0046 + .0028 * h(5)) * wide, k = p.length / 3, sx = -Math.sin(d) * w, sz = Math.cos(d) * w;
    for (let j = 0; j <= seg; j++) { const t = j / seg, o = bend * t * t, y = H * (t - .22 * bend * t * t), q = 1 - t ** 1.6; for (const s of j < seg ? [-1, 1] : [0]) { p.push(rx, y, rz); l.push(Math.cos(d) * o * H, Math.sin(d) * o * H, sx * s * q, sz * s * q); u.push(i / N, 0); } }
    for (let j = 0; j < seg; j++) { const b = k + j * 2; if (j < seg - 1) ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); else ix.push(b, b + 1, b + 2); }
  }
  if (flower) { const k = p.length / 3; p.push(0, 1.3, 0); l.push(0, 0, 0, 0); u.push(0, 1); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, r = i % 2 ? .0145 : .0075; p.push(0, 1.3, 0); l.push(0, 0, Math.cos(a) * r, Math.sin(a) * r); u.push(1, 1); ix.push(k, k + 1 + (i + 1) % 12, k + 1 + i); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aL', new THREE.Float32BufferAttribute(l, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(p.length).map((_, i) => i % 3 === 1 ? 127 : 0), 3, true)); /* unused, but without one three.js shades flat */ g.setIndex(ix); g.instanceCount = 0; return g;
}
interface Cell { a: Float32Array; full: boolean }
export class Grass {
  /** Three shapes: whole tufts at your feet, fewer and simpler blades further out, single triangles at the edge. */
  private L: { m: THREE.Mesh<THREE.InstancedBufferGeometry>; b: THREE.InstancedInterleavedBuffer; max: number; to: number }[]; private cells = new Map<string, Cell>(); private ring: [number, number, number][] = []; private last = { x: NaN, z: NaN, fx: 9, fz: 9, miss: true }; private u = { uDens: { value: 1 }, uR: { value: 42 } }; private wait = 0;
  /** How much of the grass is drawn, 0 to 1, and how far out it reaches. */
  dens = 1; reach = 42;
  constructor(scene: THREE.Scene, private w: World) {
    const mat = new THREE.MeshStandardMaterial({ roughness: .82, side: THREE.DoubleSide, envMapIntensity: .5 });
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTime: U.uTime, uNz: U.uNz, uGust: U.uGust, uWet: U.uWet }, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aL;attribute vec3 iP,iQ;uniform float uTime,uDens,uR,uGust;uniform sampler2D uNz;varying vec3 vG;varying float vUp;
#define NZ(p) textureLod(uNz,(p)/64.,0.)
${LAWN}`).replace('#include <begin_vertex>', `float rank=fract(iQ.z),ds=distance(iP,cameraPosition),keep=min(1.,pow(6./max(ds,6.),1.3)),live=smoothstep(0.,.12,keep*uDens*1.14-rank)*(1.-smoothstep(uR*.72,uR*.97,ds));
vec4 lw=lawn(iP.xz,floor(iQ.z)/15.);float tall=NZ(iP.xz*.21).b,y=position.y,h=iQ.y*(.72+.62*tall)*(1.-.8*lw.a)*live,cs=cos(iQ.x),sn=sin(iQ.x);
float wd=max(sqrt(1./keep),ds*.0006/.006)*step(.001,live);vec2 o=position.xz*(1.+.35*(1.-keep))+aL.xy*h+aL.zw*mix(wd,1.,uv.y);o=vec2(o.x*cs-o.y*sn,o.x*sn+o.y*cs);
float gust=NZ(iP.xz*.42-uTime*vec2(1.5,.9)).g,fl=sin(uTime*5.3+iP.x*7.+iP.z*5.+uv.x*9.);o+=(vec2(.86,.52)*(gust*gust*1.5+.06)+vec2(-.5,.8)*fl*.09*gust)*y*y*h*uGust;
float bloom=uv.y*step(.972,fract(iQ.x*37.7))*step(.5,tall)*step(ds,13.);if(uv.y>.5&&bloom<.5)o=vec2(0.);
vec3 transformed=iP+vec3(o.x,(uv.y>.5&&bloom<.5)?0.:y*h*(1.-.18*gust*uGust*y),o.y);float v=fract(iQ.x*3.7+uv.x*1.7);
vG=lw.rgb*mix(vec3(.46,.50,.42),mix(vec3(1.42,1.50,1.15),vec3(2.5,2.05,1.5),v*v),smoothstep(-.05,.75,y))*(.82+.36*fract(iQ.x*11.3));if(uv.y>.5)vG=uv.x>.5?vec3(.80,.79,.74):vec3(.72,.48,.04);vUp=y;`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(vec3(aL.x*cos(iQ.x)-aL.y*sin(iQ.x),1.4,aL.x*sin(iQ.x)+aL.y*cos(iQ.x)));');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;varying float vUp;uniform float uWet;').replace('#include <color_fragment>', 'diffuseColor.rgb=vG*(1.-.22*uWet);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness*(1.-.45*uWet);').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
        .replace('#include <emissivemap_fragment>', '#if NUM_DIR_LIGHTS>0\n{float bk=pow(clamp(dot(-normalize(vViewPosition),directionalLights[0].direction),0.,1.),3.);totalEmissiveRadiance+=vG*vec3(1.1,1.15,.45)*directionalLights[0].color*bk*.14*vUp;}/* sun coming through the blades */\n#endif');
    };
    const mk = (g: THREE.InstancedBufferGeometry, max: number, to: number) => { const b = new THREE.InstancedInterleavedBuffer(new Float32Array(max * S), S); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('iQ', new THREE.InterleavedBufferAttribute(b, 3, 3)); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.matrixAutoUpdate = false; m.visible = false; scene.add(m); return { m, b, max, to }; };
    this.L = [mk(tuft(9, 3, 1, true), 9000, 11), mk(tuft(6, 2, 1.25, false), 12000, 25), mk(tuft(4, 1, 1.6, false), 14000, 1e9)];
    const R = 10; for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) this.ring.push([i, j, Math.hypot(i, j) * CELL]); this.ring.sort((a, b) => a[2] - b[2]);
  }
  /** The tufts of one cell, in the order in which they thin out. The same place always grows the same grass. */
  private cell(cx: number, cz: number, full: boolean): Cell | null {
    const x0 = cx * CELL, z0 = cz * CELL, C = [0, 1, 2, 3].map(i => this.w.chunkOf(x0 + (i & 1) * CELL, z0 + (i >> 1) * CELL)); if (!C.every(c => c?.near)) return null; const o: number[] = [], K = full ? FULL : THIN, T = this.w.T, mx = Math.floor(x0 / 128), mz = Math.floor(z0 / 128), bare = BARE.filter(r => x0 + CELL > r[0] && x0 < r[2] && z0 + CELL > r[1] && z0 < r[3]); // a cell can straddle chunks: each tuft reads the mask of the chunk it stands in
    const M = C.map(c => c!.res as unknown as { t1: Uint8Array; t2: Uint8Array; tn: number }), hard = (x: number, z: number, both: boolean) => { const q = M[(Math.floor(x / 128) > mx ? 1 : 0) + (Math.floor(z / 128) > mz ? 2 : 0)], n = q.tn, u = x / 128 - Math.floor(x / 128), v = z / 128 - Math.floor(z / 128), a = (Math.min(n - 1, v * n | 0) * n + Math.min(n - 1, u * n | 0)) * 4, s = q.t1[a] + q.t1[a + 1] + q.t1[a + 2]; if (!both) return s; const h = n / 2, b = (Math.min(h - 1, v * h | 0) * h + Math.min(h - 1, u * h | 0)) * 4; return s + q.t1[a + 3] + (q.t2[b] + q.t2[b + 1]); };
    // height on the drawn triangles, two metres a side, and not on the smooth surface between them: blades are too short to forgive the difference
    const Y = Float64Array.from({ length: 16 }, (_, i) => T.at(x0 + (i & 3) * 2, z0 + (i >> 2) * 2)), up = (x: number, z: number) => { const i = Math.min(2, (x - x0) / 2 | 0), j = Math.min(2, (z - z0) / 2 | 0), u = (x - x0) / 2 - i, v = (z - z0) / 2 - j, k = j * 4 + i; return u + v < 1 ? Y[k] + (Y[k + 1] - Y[k]) * u + (Y[k + 4] - Y[k]) * v : Y[k + 5] + (Y[k + 4] - Y[k + 5]) * (1 - u) + (Y[k + 1] - Y[k + 5]) * (1 - v); };
    for (let i = 0; i < K; i++) {
      const s = cx * 7919 + cz * 104729 + i * 31, x = x0 + hash(s, 1) * CELL, z = z0 + hash(s, 2) * CELL; if (hard(x, z, true) > 26 || Math.abs(x / 128 - Math.round(x / 128)) < 1e-3) continue; const y = up(x, z); if (y < this.w.meta.lake + .15 || y > 1500 || bare.some(r => x > r[0] && x < r[2] && z > r[1] && z < r[3]) || PAVED.some(f => f(x, z))) continue;
      let e = 0; for (let k = 0; k < 4; k++) { const X = x + (k & 1 ? .8 : -.8), Z = z + (k & 2 ? .8 : -.8); if (X > x0 && Z > z0 && X < x0 + CELL && Z < z0 + CELL && hard(X, Z, false) > 100) e++; }
      o.push(x, y - .006, z, hash(s, 3) * 6.28, .085 + .065 * hash(s, 4), Math.round(e * 2.5) + Math.min(.999, i / FULL));
    } return { a: new Float32Array(o), full: full || !o.length };
  }
  update(p: THREE.Vector3, on: boolean, fx = 0, fz = 0) {
    on &&= this.dens > 0; if (!on) { for (const l of this.L) l.m.visible = false; this.last.miss = true; return; }
    const cx = Math.floor(p.x / CELL), cz = Math.floor(p.z / CELL), A = this.last, moved = Math.hypot(p.x - A.x, p.z - A.z) > 1.5 || !(A.fx * fx + A.fz * fz > .996); if (!moved && !(A.miss && ++this.wait % 4 === 0)) return;
    const n = [0, 0, 0], t0 = performance.now(), R = this.reach, dens = this.u.uDens.value = this.dens; this.u.uR.value = R; let miss = false;
    for (const [i, j, r] of this.ring) {
      if (r > R + CELL) break; const q = cx + i + '_' + (cz + j), want = r < 26; let c = this.cells.get(q);
      if (!c || (want && !c.full)) { if (performance.now() - t0 > 2.5) miss = true; else { const m = this.cell(cx + i, cz + j, want); if (m) this.cells.set(q, c = m); else miss = true; } } if (!c || !c.a.length) continue;
      const dx = (cx + i + .5) * CELL - p.x, dz = (cz + j + .5) * CELL - p.z, d = Math.hypot(dx, dz); if (d > R + 4.3 || hidden(dx, dz, d, fx, fz, 7 + d * .1)) continue;
      const k = d < this.L[0].to ? 0 : d < this.L[1].to ? 1 : 2, l = this.L[k], lim = share(Math.max(0, d - 4.3)) * dens * 1.14, a = c.a; let lo = 0, hi = a.length / S; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m * S + 5] % 1 < lim) lo = m + 1; else hi = m; }
      const take = Math.min(lo, l.max - n[k]); if (take > 0) { (l.b.array as Float32Array).set(a.subarray(0, take * S), n[k] * S); n[k] += take; }
    }
    this.L.forEach((l, k) => { l.m.geometry.instanceCount = n[k]; l.m.visible = n[k] > 0; if (n[k]) { l.b.clearUpdateRanges(); l.b.addUpdateRange(0, n[k] * S); l.b.needsUpdate = true; } });
    A.x = p.x; A.z = p.z; A.fx = fx; A.fz = fz; A.miss = miss; if (this.cells.size > 900) this.cells.clear();
  }
  /** What is on screen now, for measurements. */ get count() { return this.L.map(l => l.m.visible ? l.m.geometry.instanceCount : 0); }
}
