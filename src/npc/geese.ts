/** Campus geese. They graze in flocks and hiss at anyone who comes near. Now and then they run someone down, wings beating. Whoever they catch goes a long way up. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, clamp, lerp, damp, angDiff } from '../core/ctx';
import { loadModel } from '../core/assets';
import { CG, grp } from '../world/world';
import { hash } from '../world/types';

/** Flocks: center x and z, how many birds, how far they wander. All on lawns. */
export const FLOCKS: [number, number, number, number][] = [[-161, 512, 5, 9], [-118, 440, 3, 7], [-164, 122, 4, 9], [-60, 250, 3, 8], [-235, -90, 3, 8], [-330, 60, 3, 8], [-72, 556, 3, 7], [-400, 330, 3, 8], [455, 840, 5, 9], [285, 852, 4, 12]];
/** Which of them lives on the football field. */
const PITCH = 9;
const H = 1.02, RAW = 76.94, K = H / RAW, WARN = 13, ANGRY = 7.5, REACH = 1.05, RUN = 7.5;
/** Of all visits to a flock, how many end in a charge and how many in a robbery (thieves.ts): 8 in 100 together. The rest only get hissed at. */
const CHARGE = .05, ROB = .03;
/** Take-off speed that puts a ragdoll about 50 feet up. */
const UP = 19.6;

/** One feather: a long flat leaf from the origin along -z, tip bent down a little. */
function feather(len: number, w: number, x: number, z: number, a: number, y: number, c: string, tip: string) {
  const g = new THREE.BufferGeometry(), s = [[0, .55], [.35, 1], [.8, .85], [1, .12]], p: number[] = [], col: number[] = [], ix: number[] = [], A = new THREE.Color(c), B = new THREE.Color(tip), q = new THREE.Color(), ca = Math.cos(a), sa = Math.sin(a);
  s.forEach(([t, k], i) => { q.copy(A).lerp(B, t * t); for (const e of [-1, 1]) { const lx = e * w * k / 2, lz = -t * len; p.push(x + lx * ca + lz * sa, y - t * t * len * .06 + (e > 0 ? .004 : 0), z - lx * sa + lz * ca); col.push(q.r, q.g, q.b); } if (i) { const o = i * 2; ix.push(o - 2, o - 1, o, o - 1, o + 1, o); } });
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** The arm along the front edge of the wing. */
function arm(len: number, r0: number, r1: number, c: string) { const g = new THREE.CylinderGeometry(r1, r0, len, 7, 1).rotateZ(-Math.PI / 2).translate(len / 2, 0, 0).scale(1, .6, 1.5), n = g.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; }
const IN = .36, OUT = .3;
function wingParts(): THREE.BufferGeometry[] {
  const a: THREE.BufferGeometry[] = [arm(IN, .035, .026, '#6f5b49')], b: THREE.BufferGeometry[] = [arm(OUT, .026, .01, '#5f4d3e')];
  for (let i = 0; i < 8; i++) { const x = (i + .3) / 8 * IN; a.push(feather(.3, .075, x, .01, 0, -.004 * (i % 2), '#6b5746', '#3f342b'), feather(.16, .07, x, .015, 0, .012, '#8b7662', '#6b5746')); }
  for (let i = 0; i < 8; i++) { const k = i / 7; b.push(feather(.3 + k * .08, .062, k * OUT * .96, .005, -k * 1.15, -.004 * (i % 2), '#4a3d33', '#1b1715'), feather(.15, .06, k * OUT * .85, .012, -k * .7, .01, '#7d6957', '#57473a')); }
  return [a, b].map(l => mergeGeometries(l.map(g => g.index ? g.toNonIndexed() : g))!);
}
type Mood = 'graze' | 'warn' | 'chase' | 'proud' | 'home';
/** Set by another module (thieves.ts) to steer a goose itself: where to go, how fast, how wide the beak. */
export interface Steer { x: number; z: number; v: number; open: number; face?: number }
export interface Goose { ctl?: Steer; root: THREE.Group; tilt: THREE.Group; neck: THREE.Bone; head: THREE.Bone; legs: THREE.Bone[]; wings: { s: THREE.Group; e: THREE.Group; k: number }[]; mesh: THREE.SkinnedMesh; hx: number; hz: number; r: number; i: number; flock: number; x: number; z: number; y: number; yaw: number; v: number; mood: Mood; t: number; step: number; open: number; down: number; say: number; ray: number; nx: number; nz: number; who: string }
interface Prey { id: string; x: number; y: number; z: number; me: boolean }

/** The parts of one goose: skinned body with neck, head and leg bones, and wings that fold. */
export interface GooseBody { root: THREE.Group; tilt: THREE.Group; neck: THREE.Bone; head: THREE.Bone; legs: THREE.Bone[]; wings: { s: THREE.Group; e: THREE.Group; k: number }[]; mesh: THREE.SkinnedMesh }
let kit: Promise<() => GooseBody> | undefined;
/** Loads the goose once and gives back a maker. Also used for the geese in the job shifts. */
export const gooseMaker = () => kit ??= (async () => {
  const m = await loadModel('goose'), g = m.parts[0].g.clone().scale(K, K, K), P = g.attributes.position, n = P.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), mt = new THREE.MeshStandardMaterial({ map: m.parts[0].m.map, roughness: .85, flatShading: false });
  for (let i = 0; i < n; i++) { // bones: 0 body, 1 neck, 2 head, 3 left leg, 4 right leg
    const x = P.getX(i), y = P.getY(i) / K, z = P.getZ(i) / K; let a = 0, b = 0, w = 0;
    if (y < 17 && z > -8) { a = x > 0 ? 3 : 4; } else if (z > 4 && y > 30) { const k = THREE.MathUtils.smoothstep(y, 32, 50), h = THREE.MathUtils.smoothstep(y, 63, 69); if (h > 0) { a = 1; b = 2; w = h; } else { a = 0; b = 1; w = k; } }
    si[i * 4] = a; si[i * 4 + 1] = b; sw[i * 4] = 1 - w; sw[i * 4 + 1] = w;
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  const [wa, wb] = wingParts(), wm = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .9 });
  return () => {
    const bone = (p: THREE.Bone | null, y: number, z: number, x = 0) => { const b = new THREE.Bone(); b.position.set(x * K, y * K, z * K); p?.add(b); return b; }, body = bone(null, 0, 0), neck = bone(body, 40, 13), head = bone(neck, 26, .5), l = bone(body, 17, 6, 6), q = bone(body, 17, 6, -6);
    const mesh = new THREE.SkinnedMesh(g, mt); mesh.add(body); body.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton([body, neck, head, l, q])); mesh.castShadow = true; mesh.frustumCulled = false;
    const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt); tilt.add(mesh); const wings = [1, -1].map(k => { const s = new THREE.Group(), e = new THREE.Group(), o = new THREE.Group(), A = new THREE.Mesh(wa, wm), B = new THREE.Mesh(wb, wm); s.position.set(k * .1, .56, .1); o.scale.x = k; s.add(o); o.add(A, e); e.position.x = IN; e.add(B); A.castShadow = B.castShadow = true; tilt.add(s); return { s, e, k }; });
    return { root, tilt, neck, head, legs: [l, q], wings, mesh };
  };
})();

export class Geese {
  list: Goose[] = []; /** Goose uprising (a shared chaos event): every flock takes offence from three times as far and follows further. */ riot = false;
  async init() {
    const make = await gooseMaker();
    FLOCKS.forEach(([hx, hz, c, r], f) => {
      for (let i = 0; i < c; i++) {
        const o0 = make(), { root } = o0;
        const size = .92 + hash(f * 31 + i, 5) * .2; root.scale.setScalar(size); root.visible = false; G.scene.add(root);
        this.list.push({ ...o0, hx, hz, r, i, flock: f, x: hx, z: hz, y: 0, yaw: hash(f, i) * 6.28, v: 0, mood: 'graze', t: 0, step: hash(i, f) * 6, open: 0, down: 1, say: 2 + hash(i, 9) * 8, ray: 0, nx: 0, nz: 0, who: '' });
        const o = this.list.at(-1)!, [x, z] = this.spot(o, G.net.now()); o.x = x; o.z = z;
      }
    });
  }
  /** Where a grazing goose means to be. It depends only on the shared clock, so everyone sees the flock in the same place. */
  private spot(g: Goose, now: number): [number, number] { const k = Math.floor(now / 9000 + g.i * .37) % 100000, a = hash(k + g.flock * 97, g.i * 13 + 1) * 6.283, r = Math.sqrt(hash(k + 7, g.i + g.flock * 5)) * g.r; return [g.hx + Math.cos(a) * r, g.hz + Math.sin(a) * r]; }
  /** What a flock has in mind for a visitor. Decided once a minute from the shared clock and the player's id, so every screen agrees, and acted on once. */
  private spent = new Map<string, number>();
  fate(flock: number, pid = G.net.pid): 'charge' | 'rob' | 'hiss' {
    const w = Math.floor(G.net.now() / 60000) % 100000, id = [...pid].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7); if (this.spent.get(flock + pid) === w) return 'hiss';
    const u = hash(w + flock * 131, id); return u < CHARGE ? 'charge' : u < CHARGE + ROB ? 'rob' : 'hiss';
  }
  /** The flock has had its fun with this player for now. */
  sated(flock: number, pid = G.net.pid) { this.spent.set(flock + pid, Math.floor(G.net.now() / 60000) % 100000); }
  private prey() {
    const P = G.player, L: Prey[] = []; if (!G.rag.down && !G.ss.flying && !G.royale.on && !G.titan.on && !G.game.scene && !G.mog.on && !G.chess.on && (P.mode === 'foot' || P.mode === 'vehicle')) L.push({ id: 'me', x: P.p.x, y: P.p.y, z: P.p.z, me: true });
    for (const o of G.others.list()) if (o.s!.mode !== 'bus' && !o.s!.body) L.push({ id: o.info.pid, x: o.x, y: o.y, z: o.z, me: false }); return L;
  }
  private honk(g: Goose, loud = 1) { const c = G.cam.position, d = Math.hypot(g.x - c.x, g.z - c.z); if (d < 70) G.snd.honkAt(loud / (1 + d * .09)); }
  update(dt: number) {
    if (!this.list.length) return; const c = G.cam.position, now = G.net.now(), L = this.prey(), hide = G.royale.on || G.titan.on, match = !!G.foot?.g && G.foot.g.ph !== 'lobby';
    for (const g of this.list) {
      if (match && g.flock === PITCH) { g.root.visible = false; g.mood = 'graze'; continue; } // the flock that lives on the fifty yard line sits a match out
      const far = Math.hypot(g.x - c.x, g.z - c.z); g.root.visible = !hide && far < 190; if (hide || far > 320) { if (g.mood !== 'graze') { g.mood = 'graze'; [g.x, g.z] = this.spot(g, now); } continue; }
      if (g.ctl) { const c = g.ctl; g.t += dt; this.move(g, dt, c.x, c.z, c.v, c.face); this.pose(g, dt, c.open, 0, far); continue; }
      let best: Prey | undefined, bd = 1e9; for (const q of L) { const d = Math.hypot(q.x - g.x, q.z - g.z); if (d < bd && Math.abs(q.y - g.y) < 2.6) { bd = d; best = q; } }
      const away = Math.hypot(g.x - g.hx, g.z - g.hz); g.t += dt; g.say -= dt; let tx = g.x, tz = g.z, want = 0, open = 0, down = 0, face: number | undefined;
      if ((g.mood === 'graze' || g.mood === 'warn' || g.mood === 'home') && best && bd < ANGRY * (this.riot ? 3 : 1) && away < (this.riot ? 80 : 30) && (this.riot || this.fate(g.flock, best.me ? undefined : best.id) === 'charge')) { if (!this.riot) this.sated(g.flock, best.me ? undefined : best.id); this.rouse(g); }
      if (g.mood === 'graze') {
        [tx, tz] = this.spot(g, now); const d = Math.hypot(tx - g.x, tz - g.z); want = d > .5 ? d > 14 ? 2.4 : .75 : 0; down = want ? .15 : .5 + .5 * Math.sin(g.t * .35 + g.i * 2) > .3 ? 1 : 0; if (best && bd < WARN) { g.mood = 'warn'; g.t = 0; }
        if (g.say < 0) { g.say = 9 + Math.random() * 16; this.honk(g, .35); }
      } else if (g.mood === 'warn') {
        if (!best || bd > WARN + 2) { g.mood = 'graze'; g.t = 0; } else { face = Math.atan2(best.x - g.x, best.z - g.z); open = .55 + .45 * Math.sin(g.t * 2.2); if (g.say < 0) { g.say = 1.6 + Math.random() * 1.6; this.honk(g, .7); } }
      } else if (g.mood === 'chase') {
        const q = L.find(p => p.id === g.who) ?? best; open = 1;
        if (!q || away > (this.riot ? 120 : 60) || Math.hypot(q.x - g.x, q.z - g.z) > 24 || Math.abs(q.y - g.y) > 4) { g.mood = 'home'; g.t = 0; }
        else {
          const d = Math.hypot(q.x - g.x, q.z - g.z), side = (g.i - 1.5) * Math.min(1.1, d * .12); tx = q.x + (q.z - g.z) / (d || 1) * side; tz = q.z - (q.x - g.x) / (d || 1) * side; want = RUN * clamp(g.t * 1.6, .25, 1); if (g.say < 0) { g.say = .5 + Math.random() * .7; this.honk(g, 1); }
          if (d < REACH && Math.abs(q.y - g.y) < 1.8) { const a = Math.atan2(q.x - g.x, q.z - g.z), got = !q.me || G.rag.launch(new THREE.Vector3(Math.sin(a) * 3.4, UP, Math.cos(a) * 3.4)); if (got && q.me) { G.player.shake = .9; G.snd.crash(1); G.snd.roy('honk'); } if (got) for (const o of this.list) if (o.flock === g.flock && o.mood === 'chase') { o.mood = 'proud'; o.t = 0; } }
        }
      } else if (g.mood === 'proud') { open = 1; face = best ? Math.atan2(best.x - g.x, best.z - g.z) : g.yaw; if (g.say < 0) { g.say = .6 + Math.random(); this.honk(g, .9); } if (g.t > 4.5) { g.mood = 'home'; g.t = 0; } }
      else { [tx, tz] = this.spot(g, now); want = 2.2; if (Math.hypot(tx - g.x, tz - g.z) < 1.5) { g.mood = 'graze'; g.t = 0; } }
      this.move(g, dt, tx, tz, want, face); this.pose(g, dt, open, down, far);
    }
  }
  /** One angry goose sets off the whole flock. */
  private rouse(g: Goose) { const b = this.prey().reduce<[number, string]>((a, p) => { const d = Math.hypot(p.x - g.x, p.z - g.z); return d < a[0] ? [d, p.id] : a; }, [1e9, '']); this.honk(g, 1); for (const o of this.list) if (o.flock === g.flock && o.mood !== 'chase' && o.mood !== 'proud' && Math.hypot(o.x - g.x, o.z - g.z) < 22) { o.mood = 'chase'; o.t = -o.i * .12; o.who = b[1]; o.say = Math.random() * .6; } }
  private move(g: Goose, dt: number, tx: number, tz: number, want: number, face?: number) {
    const dx = tx - g.x, dz = tz - g.z, d = Math.hypot(dx, dz); g.v = lerp(g.v, want, damp(want > g.v ? 3.5 : 7, dt)); if (g.v < .02) g.v = 0;
    const a = face ?? (d > .1 && want ? Math.atan2(dx, dz) : g.yaw); g.yaw += angDiff(g.yaw, a) * damp(want > 3 ? 7 : 3.5, dt); let fx = Math.sin(g.yaw), fz = Math.cos(g.yaw);
    if (g.v > .1) {
      if ((g.ray -= dt) < 0) { g.ray = .12; const h = G.phys.castRayAndGetNormal(new G.R.Ray({ x: g.x, y: g.y + .6, z: g.z }, { x: fx, y: 0, z: fz }), .6 + g.v * .16, true, undefined, grp(CG.CHAR, CG.BUILD | CG.PROP)); g.nx = h && Math.abs(h.normal.y) < .6 ? h.normal.x : 0; g.nz = h && Math.abs(h.normal.y) < .6 ? h.normal.z : 0; }
      if (g.nx || g.nz) { const k = fx * g.nx + fz * g.nz; if (k < 0) { fx -= k * g.nx; fz -= k * g.nz; } }
      for (const o of this.list) if (o !== g && o.flock === g.flock) { const ex = g.x - o.x, ez = g.z - o.z, e = Math.hypot(ex, ez); if (e < .75 && e > .01) { g.x += ex / e * (.75 - e) * .5; g.z += ez / e * (.75 - e) * .5; } }
      g.x += fx * g.v * dt; g.z += fz * g.v * dt;
    }
    g.y = lerp(g.y, Math.max(G.world.T.at(g.x, g.z), G.world.meta.lake - .1), Math.abs(g.y) < .01 ? 1 : damp(16, dt));
  }
  private pose(g: Goose, dt: number, open: number, down: number, far: number) {
    g.open = lerp(g.open, open, damp(7, dt)); g.down = lerp(g.down, down, damp(3, dt)); if (!g.root.visible) return;
    const run = clamp(g.v / RUN, 0, 1), flap = g.mood === 'chase' || g.mood === 'proud', w = G.t * (flap ? 21 : 7) + g.i; g.step += g.v * dt * lerp(9, 4.4, run); const hop = run > .5 ? Math.abs(Math.sin(g.step)) * .13 : 0;
    const wet = g.y <= G.world.meta.lake + .02 && G.world.T.at(g.x, g.z) < G.world.meta.lake - .22; for (const l of g.legs) l.visible = !wet; g.root.position.set(g.x, wet ? g.y - .2 + Math.sin(G.t * 1.9 + g.i) * .018 : g.y + hop, g.z); g.root.rotation.y = g.yaw; if (wet) g.tilt.rotation.set(-.06 + Math.sin(G.t * 1.6 + g.i) * .03, 0, Math.sin(G.t * 1.3 + g.i) * .04); else g.tilt.rotation.set(run * .22 + g.down * .12, 0, Math.sin(g.step) * (.07 + run * .1));
    const sw = Math.min(1, g.v / 1.2) * lerp(.5, 1.05, run); g.legs[0].rotation.x = Math.sin(g.step) * sw; g.legs[1].rotation.x = -Math.sin(g.step) * sw;
    const reach = run * 1.15 + (g.mood === 'warn' ? .35 + .2 * Math.sin(g.t * 5) : 0); g.neck.rotation.x = reach + g.down * 2.05 + Math.sin(g.step * 2) * .06 * Math.min(1, g.v); g.head.rotation.x = -reach * .75 - g.down * .75 + (g.down > .8 ? Math.sin(G.t * 9 + g.i) * .16 : 0);
    const beat = Math.sin(w), late = Math.sin(w - .9), o = g.open; for (const { s, e, k } of g.wings) { const on = o > .06 && far < 110; s.visible = on; if (!on) continue; s.scale.setScalar(.35 + o * .65); s.rotation.set(0, k * (1 - o) * 1.35, k * (flap ? .3 + beat * .95 : .35 + beat * .12)); e.rotation.set(0, -(1 - o) * 1.1, flap ? late * .6 : .1); }
  }
}
