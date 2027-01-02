/** Everyone campus security sends after a stolen brick. Local to the player who carries it: hybrids that circle overhead, officers who jump out of them, and hybrids that land and box the player in.
 * An officer on foot runs, winds up, and throws themself at where the player is about to be. That last part can be dodged: sideways, or by jumping over.
 * Somebody who is caught has a few seconds to shake the officer off. A car that stands still gets broken into.
 * Overhead they circle, land on the road ahead, chase on wheels, and lift off again when they are left behind. */
import * as THREE from 'three';
import { G, angDiff, clamp, damp, lerp, room } from '../../core/ctx';
import { Person } from '../../npc/chars';
import type { Npc } from '../../npc/crowd';
import { CG, grp } from '../../world/world';
import { Beacon, Drop, Wheels, follow, inView, type Chaser } from '../../game/patrol';
import { Walker } from '../../pals/walker';
import { CARS } from '../../vehicles/models';
import { inside } from '../../vehicles/bikes';
import { push, type Box } from '../../vehicles/hit';
import type { Still } from '../../vehicles/crash';
import { LIGHTBAR } from '../../vehicles/prius';
import { WRAP, endPose, handsAt } from '../../vehicles/ride';
import { Hovers } from './hover';
import { duty, stack } from './art';
import { bang } from '../kit';
import type RAPIER from '@dimforge/rapier3d-compat';

const V = THREE.Vector3, SHAPES = ['m0', 'f0', 'm1', 'f1'], NAMES = ['Abara', 'Finch', 'Delacroix', 'Mori', 'Petrov', 'Salazar'];
/** Officers' running speed, the lunge, how long it is announced, and the time there is to shake one off. */
const RUN = 5.7, LUNGE = 9.6, LUNGE_T = .55, WIND = .5, HOLD = 3.4, SHAKES = 9, PRY_T = 6.5;
const DROPPED = ['That brick is university property!', 'Hands where I can see the brick!', 'Put it back and nobody fills out a form!', 'I jumped out of a Prius for this.', 'Sir. Ma’am. Brick.'], MISSED = ['Ow. Brick dust.', 'I had the brick. I had it.', 'Somebody else get them!', 'I think I pulled my radio.'], GOT = ['Brick recovered. I repeat, brick recovered.', 'Got it! It is heavier than it looks.', 'One brick, coming home.'];
type Duty = 'off' | 'fall' | 'run' | 'wind' | 'lunge' | 'down' | 'hold' | 'door' | 'go';
interface Officer extends Chaser { p: Person; n: string; st: Duty; t: number; dir: number; drop: Drop; mark: THREE.Sprite; brick: THREE.Mesh; npc?: Npc; cool: number; far: number; side: number; posed?: boolean }
type Flight = 'in' | 'circle' | 'land' | 'road' | 'up' | 'leave' | 'off';
interface Hybrid { st: Flight; p: THREE.Vector3; v: THREE.Vector3; yaw: number; pitch: number; roll: number; out: number; a: number; t: number; floor: number; look: number; to: THREE.Vector3; w: Wheels; veh?: { g: THREE.Group; free: () => void }; lights?: Beacon; col?: RAPIER.Collider; back: number }

export class Army {
  /** What the player can see of it on the screen: how far the officer on them has to be shaken off, and how far a car door is open. */ hold: { k: number; left: number } | null = null; pry = 0; /** An officer is at a car door right now. */ doors = 0; /** Officers in play and the nearest one about to jump. */ live = 0;
  private men: Officer[] = []; private cars: Hybrid[] = []; private hov: Hovers | null = null; private t = 0; private on = false; private next = 0; private grace = 0; private was = false; private seen = new V(); private lastJump = false; private job?: Promise<void>; private car = false; private small = false; private speed = 0; private dir = 0;
  /** lost: an officer has just taken a brick back. */
  constructor(private lost: () => void, private ping: (text: string) => void) { }
  get active() { return this.on; }
  /** Dresses the officers, one after the other so nothing stutters. */
  load() {
    return this.job ??= (async () => {
      const n = G.set.quality === 'low' ? 4 : 6; for (let i = 0; i < n; i++) { const p = await Person.make({ shape: SHAPES[i % 4], outfit: 0, hair: i % 2 ? i >> 1 & 1 : (i + 1) % 4, skin: (i * 2 + 1) % 6, tint: '#1d2a44', pant: '#1a1d24' }); duty(p); p.root.visible = false; G.scene.add(p.root); const mark = bang(), brick = stack(1); brick.visible = false; G.scene.add(brick); this.men.push({ p, n: NAMES[i], st: 'off', t: 0, dir: 0, x: 0, y: 0, z: 0, yaw: 0, tx: 0, tz: 0, w: new Walker(.34, 1), way: [], plan: 0, drop: new Drop(), mark, brick, cool: 0, far: 0, side: i % 2 ? 1 : -1 }); await new Promise(r => setTimeout(r, 60)); }
      this.hov = new Hovers(G.scene, 12, 4, 38); for (let i = 0; i < (G.set.quality === 'low' ? 4 : 6); i++) this.cars.push({ st: 'off', p: new V(), v: new V(), yaw: 0, pitch: 0, roll: 0, out: 1, a: 0, t: 0, floor: 0, look: 0, to: new V(), back: 0, w: new Wheels({ len: 4.46, w: 1.78, base: 2.7, lock: .62, max: 24, acc: 7.5, brake: 13 }) });
    })().catch(e => { console.error(e); this.job = undefined; });
  }
  /** They come down out of the sky. late: the scene already showed them arriving. */
  start(late = false) {
    void this.load().then(() => { if (!this.on || this.cars.some(c => c.st !== 'off')) return; const P = G.player.p; this.cars.forEach((c, i) => { const a = i / this.cars.length * 6.283 + .5, r = late ? 45 : 130; c.st = 'in'; c.a = a; c.p.set(P.x + Math.cos(a) * r, P.y + (late ? 50 : 150) + i * 7, P.z + Math.sin(a) * r); c.v.set(-Math.cos(a) * 18, -22, -Math.sin(a) * 18); c.yaw = Math.atan2(-Math.cos(a), -Math.sin(a)); c.out = 1; c.t = 0; c.look = i * .05; c.floor = P.y; }); });
    this.on = true; this.t = 0; this.next = 4.5; this.grace = G.t + 3; this.pry = 0; this.hold = null; this.seen.copy(G.player.p); G.sec.guest = { boxes: () => this.cars.filter(c => c.st === 'road').map(c => ({ ...c.w.box, v: c.w.v })), wrecked: hit => this.wrecked(hit) };
  }
  /** Nobody has a brick any more: they lift off and fly home, and the officers walk away. */
  stop() { if (!this.on) return; this.on = false; this.free(); this.hold = null; this.pry = this.doors = 0; G.sec.guest = null; for (const c of this.cars) { if (c.st === 'road') this.lift(c); if (c.st !== 'off') { c.st = 'leave'; c.t = 0; } } for (const o of this.men) if (o.st !== 'off' && o.st !== 'fall') { if (o.st !== 'go') { o.st = 'go'; o.t = 0; } } }
  /** Takes everything away at once, for when the player is suddenly somewhere else. */
  clear() { this.stop(); for (const c of this.cars) { this.park(c); c.st = 'off'; } for (const o of this.men) this.away(o); this.hov?.begin(); this.hov?.end(G.t); this.sound(0, 0); }
  private away(o: Officer) { if (o.posed) { endPose(o.p); o.posed = false; } o.drop.end(); o.st = 'off'; o.npc = undefined; o.p.root.visible = o.mark.visible = o.brick.visible = false; }
  private wrecked(hit: (b: Box & { v: number }) => boolean) { const o: Still[] = []; for (const c of this.cars) { const w = c.w; if (c.st !== 'road' || !hit({ ...w.box, v: w.v })) continue; o.push({ type: 'police', color: '#ffffff', x: w.p.x, y: w.p.y, z: w.p.z, yaw: w.yaw, v: w.v }); this.park(c); c.st = 'off'; c.t = -14; } return o; }

  /** c: bricks in the player's hands. */
  update(dt: number, c: number) {
    const P = G.player, cur = G.veh.cur; if (!this.on && !this.cars.some(q => q.st !== 'off') && !this.men.some(o => o.st !== 'off')) return; if (this.on) this.t += dt; if (!room()) this.seen.copy(P.p); this.car = cur?.kind === 'car'; this.small = !!cur && !this.car; this.speed = Math.abs(cur?.speed ?? P.speed); this.dir = cur?.yaw ?? (P.speed > .5 ? Math.atan2(P.v.x, P.v.z) : P.yaw);
    if (G.rag.down) this.grace = Math.max(this.grace, G.t + 1.6);
    this.fly(dt, c); this.live = 0; this.doors = 0; for (const [i, o] of this.men.entries()) this.officer(o, i, dt); if (this.hold) this.struggle(dt); this.pry = this.on && this.car ? this.doors ? Math.min(1, this.pry + dt / PRY_T * (1 + .3 * (this.doors - 1))) : Math.max(0, this.pry - dt * .3) : 0; if (this.pry >= 1) { this.pry = 0; this.grace = G.t + 4; const o = this.men.find(q => q.st === 'door'); for (const q of this.men) if (q.st === 'door') { q.st = 'down'; q.t = 2.4; } if (o) this.take(o); }
    let near = 1e9, road = 1e9; for (const q of this.cars) if (q.st !== 'off') { const d = (q.st === 'road' ? q.w.p : q.p).distanceTo(G.cam.position); if (q.st === 'road') road = Math.min(road, d); else near = Math.min(near, d); } this.sound(near < 1e8 ? 1 / (1 + near * .03) : 0, Math.max(road < 1e8 ? 1 / (1 + road * .045) : 0, near < 1e8 ? .45 / (1 + near * .03) : 0));
  }
  private sound(hover: number, siren: number) { G.snd.chase('siren', siren); G.snd.jets(hover * .5); }

  // ---------------- in the air and on the road
  private spot(ahead: number, dir: number, spread: number): THREE.Vector3 | null { const p = this.seen; for (let i = 0; i < 9; i++) { const a = dir + (Math.random() - .5) * (.5 + i * .22), r = ahead * (.8 + Math.random() * .4), x = p.x + Math.sin(a) * r + (Math.random() - .5) * spread, z = p.z + Math.cos(a) * r + (Math.random() - .5) * spread; if (this.open(x, z, 2)) return new V(x, G.world.T.at(x, z), z); } return null; }
  /** Nothing built over or within r of a point, and dry. */
  private open(x: number, z: number, r: number) { const y = G.world.T.at(x, z); if (y < G.world.meta.lake + .1) return false; for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (G.phys.castRay(new G.R.Ray({ x: x + a, y: y + 70, z: z + b }, { x: 0, y: -1, z: 0 }), 69, true, undefined, grp(CG.CHAR, CG.BUILD))) return false; return true; }
  private fly(dt: number, c: number) {
    const hov = this.hov; if (!hov) return; const P = this.seen, E = G.cam.position, road = this.cars.filter(q => q.st === 'road' || q.st === 'land').length, want = !this.on || room() ? 0 : this.car ? Math.min(3, 1 + (this.t / 22 | 0)) : this.t > 9 ? Math.min(3, 1 + (this.t > 45 || c > 2 ? 1 : 0) + (this.t > 80 ? 1 : 0)) : 0; if (this.on) this.next -= dt; hov.begin();
    // somebody new jumps out of whoever is circling
    if (this.on && this.next < 0 && !room()) { const most = Math.min(this.men.length, this.car ? 3 : 1 + Math.floor(this.t / 15) + Math.ceil(c / 2)), n = this.men.filter(o => o.st !== 'off' && o.st !== 'go').length, o = this.men.find(q => q.st === 'off'), up = this.cars.filter(q => q.st === 'circle').sort((a, b) => b.t - a.t)[0]; this.next = .6; if (o && up && n < most) { const q = this.spot(clamp(this.speed * 3 + 6, 9, this.car ? 42 : 25), this.speed > 1 ? this.dir : Math.random() * 6.28, 5); if (q) { this.jump(o, up, q); up.t = 0; this.next = this.car ? 4.5 : 3.2; } } }
    if (road < want) { const q = this.cars.filter(q => q.st === 'circle' && q.t > 1.5).sort((a, b) => a.p.distanceTo(P) - b.p.distanceTo(P))[0], s = q && this.spot(this.car ? clamp(this.speed * 3.2 + 12, 16, 70) : clamp(this.speed * 3 + 9, 13, 30), this.dir, this.car ? 2 : 7); if (q && s) { q.st = 'land'; q.t = 0; q.to.copy(s); } }
    for (const [i, q] of this.cars.entries()) {
      q.t += dt; if (q.st === 'off') { if (this.on && q.t > 0 && this.t > 2) { const a = Math.random() * 6.28; q.st = 'in'; q.p.set(P.x + Math.cos(a) * 130, P.y + 120, P.z + Math.sin(a) * 130); q.v.set(0, -20, 0); q.t = 0; } continue; } if (q.st === 'road') { this.drive(q, i, dt); continue; }
      if ((q.look -= dt) < 0) { q.look = .25; const top = G.phys.castRay(new G.R.Ray({ x: q.p.x + q.v.x * .5, y: P.y + 130, z: q.p.z + q.v.z * .5 }, { x: 0, y: -1, z: 0 }), 180, true, undefined, grp(CG.CHAR, CG.BUILD | CG.TERRAIN)); q.floor = top ? P.y + 130 - top.timeOfImpact : G.world.T.at(q.p.x, q.p.z); }
      const to = new V(); let sp = 24, k = 1.5; if (q.st === 'in' || q.st === 'circle') { q.a += dt * .42; const r = 17 + i % 3 * 5; to.set(P.x + Math.cos(q.a) * r, Math.max(P.y + 19 + i % 3 * 3.5, q.floor + 7), P.z + Math.sin(q.a) * r); sp = Math.max(20, this.speed + 12); if (q.st === 'in') { sp = 46; if (q.p.distanceTo(to) < 14) { q.st = 'circle'; q.t = 1; } } }
      else if (q.st === 'land') { to.copy(q.to); const d = Math.hypot(to.x - q.p.x, to.z - q.p.z); to.y += d > 7 ? Math.max(9, q.floor - to.y + 5) : d > 2.5 ? 3 : 0; sp = d > 7 ? 30 : 11; k = 2.6; if (q.t > 9) { q.st = 'circle'; q.t = 0; } }
      else if (q.st === 'up') { to.set(q.p.x, q.floor + 20, q.p.z); sp = 13; if (q.p.y > q.floor + 15) { q.st = 'circle'; q.t = 0; } } else { const a = i * 1.1; to.set(q.p.x + Math.cos(a) * 60, q.p.y + 70, q.p.z + Math.sin(a) * 60); sp = 20 + q.t * 14; k = .9; if (q.t > 7) { q.st = 'off'; q.t = 0; continue; } }
      const d = to.sub(q.p), l = d.length(); d.multiplyScalar(Math.min(sp, l * 1.7) / (l || 1)); const ox = q.v.x, oz = q.v.z; q.v.lerp(d, damp(k, dt)); q.p.addScaledVector(q.v, dt); const low = q.floor + (q.st === 'land' || q.st === 'up' || q.st === 'leave' ? .02 : 4); if (q.p.y < low) { q.p.y = lerp(q.p.y, low, damp(6, dt)); q.v.y = Math.max(0, q.v.y); }
      const h = Math.hypot(q.v.x, q.v.z), face = q.st === 'land' && q.p.y < q.to.y + 7 ? Math.atan2(P.x - q.p.x, P.z - q.p.z) : h > 2 ? Math.atan2(q.v.x, q.v.z) : q.yaw, f = angDiff(q.yaw, face), ax = (q.v.x - ox) / dt, az = (q.v.z - oz) / dt, fx = Math.sin(q.yaw), fz = Math.cos(q.yaw); q.yaw += f * damp(2.6, dt); q.pitch += (clamp(-(ax * fx + az * fz) * .012 + h * .006 - Math.max(0, q.v.y) * .008, -.4, .4) * (q.st === 'land' ? .3 : 1) - q.pitch) * damp(4, dt); q.roll += (clamp(-(ax * fz - az * fx) * .022, -.5, .5) - q.roll) * damp(4, dt); q.out = lerp(q.out, q.st === 'land' && q.p.y < q.to.y + 1.1 ? 0 : 1, damp(5, dt));
      if (q.st === 'land' && q.p.y < q.to.y + .22 && Math.hypot(q.to.x - q.p.x, q.to.z - q.p.z) < 3) { this.touch(q); continue; }
      hov.put({ p: q.p, yaw: q.yaw, pitch: q.pitch, roll: q.roll, out: q.out, burn: clamp(.7 + (q.v.y < -4 ? .5 : 0) + Math.max(0, q.v.y) * .05, .4, 1.4), boost: q.st === 'leave' || q.st === 'in' ? 1 : h > 19 ? .6 : 0 }, E, G.t, i);
    }
    hov.end(G.t);
  }
  /** Wheels on the ground: from here on it is an ordinary patrol car. */
  private touch(q: Hybrid) { q.st = 'road'; q.t = q.back = 0; q.w.put(q.p.x, q.p.z, q.yaw); q.veh = G.veh.spare('police', '#ffffff'); G.scene.add(q.veh.g); q.lights = new Beacon(q.veh.g, LIGHTBAR); q.col = G.phys.createCollider(G.R.ColliderDesc.cuboid(.88, .62, 2.2).setCollisionGroups(grp(CG.CAR, CG.CHAR | CG.CAR))); this.pose(q); G.snd.crash(.25); if (q.p.distanceTo(G.player.p) < 12) G.player.shake = Math.max(G.player.shake, .2); }
  private park(q: Hybrid) { q.lights?.free(); q.veh?.free(); if (q.col) G.phys.removeCollider(q.col, false); q.lights = q.veh = q.col = undefined; }
  private lift(q: Hybrid) { this.park(q); q.p.copy(q.w.p); q.yaw = q.w.yaw; q.v.set(0, 2, 0); q.pitch = q.roll = 0; q.out = .1; q.st = 'up'; q.t = 0; q.floor = q.p.y; }
  private pose(q: Hybrid) { const w = q.w, g = q.veh!.g; g.position.copy(w.p); g.rotation.set(w.pitch, w.yaw, w.lean, 'YXZ'); const m = (g.children[0] as THREE.InstancedMesh).geometry.attributes, R = m.aRoll as THREE.InstancedBufferAttribute, S = m.aSteer as THREE.InstancedBufferAttribute; R.array[0] = w.roll / .315 % WRAP; S.array[0] = w.steer; R.needsUpdate = S.needsUpdate = true; q.col!.setTranslation({ x: w.p.x, y: w.p.y + .82, z: w.p.z }); q.col!.setRotation({ x: 0, y: Math.sin(w.yaw / 2), z: 0, w: Math.cos(w.yaw / 2) }); }
  /** On the road they try to end up in front of and beside the player, and stay there. */
  private drive(q: Hybrid, i: number, dt: number) {
    const w = q.w, P = this.seen, cur = G.veh.cur, d = Math.hypot(w.p.x - P.x, w.p.z - P.z), peers = this.cars.filter(o => o.st === 'road'), n = peers.indexOf(q), lead = clamp(d / 20, 0, 1.3) * this.speed + (this.car ? 4.2 : 3.4), side = (n - (peers.length - 1) / 2) * 3.6, s = Math.sin(this.dir), c = Math.cos(this.dir), to = new V(P.x + s * lead + c * side, P.y, P.z + c * lead - s * side);
    w.go(dt, to, this.car ? 25 : d > 22 ? 17 : 9, this.car ? .8 : 1.6); const mine: Box | null = this.car && cur ? { x: cur.pos.x, y: cur.pos.y, z: cur.pos.z, yaw: cur.yaw, l: CARS[cur.type].len / 2, w: CARS[cur.type].w / 2 } : null; if (mine) { const u = push(w.box, mine); if (u) { w.p.x += u.x; w.p.z += u.z; if (w.v > 4) { G.snd.crash(Math.min(.6, w.v / 24)); G.player.shake = Math.max(G.player.shake, .2); } w.v *= .4; } }
    for (const o of peers) if (o !== q) { const u = push(w.box, o.w.box); if (u) { w.p.x += u.x * .5; w.p.z += u.z * .5; } } this.pose(q); q.lights!.update(G.t + i * .13, true); q.back = d > (this.car ? 55 : 34) || w.lost > 3 ? q.back + dt : 0; if (q.back > 1.8 || q.t > 30 && d > 15) this.lift(q);
  }

  // ---------------- on foot
  private jump(o: Officer, q: Hybrid, to: THREE.Vector3) { o.st = 'fall'; o.t = 0; o.x = q.p.x; o.y = q.p.y - .8; o.z = q.p.z; o.drop.begin(q.p, to); o.p.root.visible = true; o.brick.visible = false; o.cool = 0; o.far = 0; }
  private officer(o: Officer, i: number, dt: number) {
    if (o.st === 'off') return; const P = G.player, pp = P.p, r = o.p.root, q = new V(o.x, o.y, o.z), d = Math.hypot(pp.x - o.x, pp.z - o.z); o.t += dt; o.cool -= dt; o.mark.visible = false; if (o.st !== 'go') this.live++;
    if (o.npc) { const n = o.npc; o.p.play('Idle_Loop', .2); r.position.set(n.x, n.y, n.z); r.rotation.set(0, n.yaw, 0); o.p.update(dt); if (G.rag.has(n)) { o.x = n.x; o.y = n.y; o.z = n.z; return; } o.npc = undefined; this.stand(o, n.x, n.y, n.z, n.yaw); o.st = 'down'; o.t = 1.2; return; }
    if (o.st === 'fall') { if (o.drop.fall(dt, o.p, q)) { this.stand(o, q.x, q.y, q.z, Math.atan2(pp.x - q.x, pp.z - q.z)); o.st = this.on ? 'run' : 'go'; o.t = 0; o.cool = .7; if (Math.random() < .5) G.ui.bark(r, DROPPED[(Math.random() * DROPPED.length) | 0]); } o.x = q.x; o.y = q.y; o.z = q.z; return; }
    if (this.ranOver(o)) return; let clip = 'Idle_Loop', rate = 1; const busy = !!room() || G.rag.down || G.t < this.grace || !!this.hold;
    if (o.st === 'hold') { clip = 'Interact'; const a = P.yaw + Math.PI + .25; o.x = lerp(o.x, pp.x + Math.sin(a) * .5, damp(16, dt)); o.z = lerp(o.z, pp.z + Math.cos(a) * .5, damp(16, dt)); o.y = pp.y; o.yaw = Math.atan2(pp.x - o.x, pp.z - o.z); if (!this.hold) { o.st = 'down'; o.t = 1.5; } }
    else if (o.st === 'down') { clip = o.t < 1 ? 'Fb_Down' : 'Idle_No_Loop'; if (o.t > 2.1) { o.st = this.on ? 'run' : 'go'; o.t = 0; o.cool = .6; } }
    else if (o.st === 'wind') { clip = 'Fb_Ready'; o.mark.visible = true; o.mark.position.set(o.x, o.y + 2.25 + Math.sin(G.t * 22) * .05, o.z); const k = .28, x = pp.x + P.v.x * k, z = pp.z + P.v.z * k; o.yaw += angDiff(o.yaw, Math.atan2(x - o.x, z - o.z)) * damp(14, dt); if (o.t > WIND) { o.st = 'lunge'; o.t = 0; o.dir = o.yaw; G.snd.foot('jump', .9); } else if (d > 7.5 || busy) { o.st = 'run'; o.cool = .5; } }
    else if (o.st === 'lunge') {
      clip = 'Fb_Dive'; const k = o.t / LUNGE_T, s = LUNGE * dt, e = new V(o.x, o.y + .8, o.z), wall = G.phys.castRay(new G.R.Ray(e, { x: Math.sin(o.dir), y: 0, z: Math.cos(o.dir) }), s + .4, true, undefined, grp(CG.CHAR, CG.BUILD | CG.CAR)); if (!wall) { o.x += Math.sin(o.dir) * s; o.z += Math.cos(o.dir) * s; } o.y = lerp(o.y, G.world.T.at(o.x, o.z), damp(14, dt)); if (Math.abs(o.y - pp.y) > 2.5) o.y = pp.y;
      if (!busy && this.on && Math.hypot(pp.x - o.x, pp.z - o.z) < .95 && pp.y - o.y < .62 && pp.y - o.y > -1.2 && !this.car) { if (this.small) { const v = new V(Math.sin(o.dir) * 6, 4, Math.cos(o.dir) * 6); G.rag.tumble(v); this.down(o); } else if (P.mode === 'foot') this.grab(o); else this.down(o); } else if (k >= 1 || wall) { this.down(o); if (Math.random() < .35) G.ui.bark(r, MISSED[(Math.random() * MISSED.length) | 0]); G.snd.fall(.5); }
    } else if (o.st === 'door') {
      const c = G.veh.cur, b = c && CARS[c.type]; if (!c || !b || !this.on) { o.st = 'run'; } else { const s = o.side, x = c.pos.x + Math.cos(c.yaw) * s * (b.w / 2 + .45), z = c.pos.z - Math.sin(c.yaw) * s * (b.w / 2 + .45); if (Math.abs(c.speed) > 4.2) { const v = new V(Math.cos(c.yaw) * s * 3 + Math.sin(c.yaw) * c.speed * .6, 3, -Math.sin(c.yaw) * s * 3 + Math.cos(c.yaw) * c.speed * .6); this.toss(o, v); return; } o.x = lerp(o.x, x, damp(12, dt)); o.z = lerp(o.z, z, damp(12, dt)); o.y = c.pos.y; o.yaw = Math.atan2(c.pos.x - o.x, c.pos.z - o.z); clip = 'Interact'; rate = 1.3; if (G.t > this.grace) this.doors++; }
    } else {
      // running: after the player, or away with what they came for
      const go = o.st === 'go', c = G.veh.cur; let sp = RUN; if (go) { const a = Math.atan2(o.x - this.seen.x, o.z - this.seen.z); o.tx = o.x + Math.sin(a) * 30; o.tz = o.z + Math.cos(a) * 30; sp = 3.3; if (o.t > 14 || o.t > 3 && !inView(o.x, o.z, 90) || d > 110) { this.away(o); return; } }
      else if (this.car && c) { const b = CARS[c.type], x = c.pos.x + Math.cos(c.yaw) * o.side * (b.w / 2 + .5), z = c.pos.z - Math.sin(c.yaw) * o.side * (b.w / 2 + .5); o.tx = x; o.tz = z; sp = 6.3; if (Math.hypot(x - o.x, z - o.z) < 1.3 && Math.abs(c.speed) < 2.4 && G.t > this.grace) { o.st = 'door'; o.t = 0; } }
      else { const k = clamp(d / 9, 0, .9); o.tx = this.seen.x + P.v.x * k; o.tz = this.seen.z + P.v.z * k; if (!busy && this.on && d < 4.3 && Math.abs(pp.y - o.y) < 1.3 && o.cool <= 0 && !this.men.some(q => q !== o && (q.st === 'lunge' || q.st === 'wind' && q.t < .25))) { o.st = 'wind'; o.t = 0; } }
      const l = Math.hypot(o.tx - o.x, o.tz - o.z); if (!go && busy && d < 3.2) { o.w.v = 0; o.w.face(pp.x, pp.z, dt); o.yaw = o.w.yaw; clip = 'Fb_Ready'; } else { follow(o, l, sp, dt); for (const q of this.men) if (q !== o && q.st !== 'off' && q.st !== 'fall' && q.st !== 'hold') o.w.apart(q, .9); clip = o.w.v > 4.4 ? 'Sprint_Loop' : o.w.v > 2 ? 'Jog_Fwd_Loop' : o.w.v > .3 ? 'Walk_Loop' : 'Idle_Loop'; rate = o.w.v > 4.4 ? o.w.v / 6.4 : o.w.v > 2 ? o.w.v / 3.3 : 1; }
      o.far = d > (this.car ? 60 : 46) || o.w.lost > 3.5 ? o.far + dt : 0; if (!go && o.far > 2 && !inView(o.x, o.z, 90)) { this.away(o); return; }
    }
    if (this.car && G.veh.cur && o.st !== 'door') { const c = G.veh.cur, b = CARS[c.type], u = push({ x: o.x, y: o.y, z: o.z, yaw: o.yaw, l: .3, w: .3 }, { x: c.pos.x, y: c.pos.y, z: c.pos.z, yaw: c.yaw, l: b.len / 2, w: b.w / 2 }); if (u) { o.x += u.x; o.z += u.z; } }
    if (o.st !== 'run' && o.st !== 'go') o.w.put(new V(o.x, o.y, o.z), o.yaw); r.position.set(o.x, o.y, o.z); r.rotation.set(0, o.yaw, 0); o.p.setLod(d < 16 ? 0 : d < 45 ? 1 : 2); o.p.play(clip, o.st === 'lunge' ? .08 : .2, rate);
    if (o.st === 'lunge') { r.position.y += Math.sin(Math.min(1, o.t / LUNGE_T) * Math.PI) * .3; r.rotation.set(Math.min(1.25, o.t * 6), o.yaw, 0, 'YXZ'); } else if (o.st === 'down' && o.t < 1) { r.rotation.set(1.45, o.yaw, 0, 'YXZ'); r.position.y += .14; } o.p.update(dt); this.hands(o);
  }
  /** Both hands on the player, or the brick held up for everyone to see. */
  private hands(o: Officer) {
    const r = o.p.root, y = o.yaw, f = new V(Math.sin(y), 0, Math.cos(y)), l = new V(f.z, 0, -f.x), h = o.brick.visible; if (o.st === 'hold') { const p = G.player.p, a = new V(p.x, p.y + 1.18 + Math.sin(G.t * 17) * .03, p.z); handsAt(o.p, { l: a.clone().addScaledVector(l, .24), r: a.clone().addScaledVector(l, -.24) }, .5, .6); o.posed = true; } else if (h) { const at = r.position.clone().addScaledVector(f, .3).setY(r.position.y + (o.st === 'go' && o.t < 2 ? 1.95 : 1.15)); handsAt(o.p, { l: at.clone().addScaledVector(l, .15), r: at.clone().addScaledVector(l, -.15) }, .5, .8); o.brick.position.copy(at).y -= .03; o.brick.rotation.set(0, y, 0); o.posed = true; } else if (o.posed) { endPose(o.p); o.posed = false; }
  }
  private stand(o: Officer, x: number, y: number, z: number, yaw: number) { o.x = x; o.y = y; o.z = z; o.yaw = yaw; o.w.put(new V(x, y, z), yaw); o.way = []; o.plan = 0; }
  private down(o: Officer) { o.st = 'down'; o.t = 0; }
  private toss(o: Officer, v: THREE.Vector3) { if (o.posed) { endPose(o.p); o.posed = false; } const n = { on: true, p: o.p, x: o.x, y: o.y, z: o.z, yaw: o.yaw, act: 'idle', until: 0, look: { shape: 'm0' } } as unknown as Npc; G.rag.hit(n, v, true, true); if (G.rag.has(n)) { o.npc = n; o.st = 'down'; } else this.down(o); }
  /** Anything with an engine that goes through an officer sends them flying. They get up again. */
  private ranOver(o: Officer) { if (o.st === 'door' || o.st === 'hold') return false; for (const b of this.movers(o)) { const s = Math.hypot(b.vx, b.vz); if (s < 5 || !inside(b, o.x, o.y, o.z, .3)) continue; const k = Math.min(1, 20 / s); this.toss(o, new V(b.vx * k, 3 + s * k * .22, b.vz * k)); G.snd.crash(.4); return true; } return false; }
  private *movers(o: Officer): Generator<Box & { vx: number; vz: number }> { const c = G.veh.cur; if (this.car && c) { const b = CARS[c.type]; yield { x: c.pos.x, y: c.pos.y, z: c.pos.z, yaw: c.yaw, l: b.len / 2, w: b.w / 2, vx: Math.sin(c.yaw) * c.speed, vz: Math.cos(c.yaw) * c.speed }; } yield* G.veh.movers(o.x, o.z); }

  // ---------------- caught
  private grab(o: Officer) { const P = G.player; o.st = 'hold'; o.t = 0; o.w.v = 0; this.hold = { k: 0, left: HOLD }; this.lastJump = true; this.was = P.first; P.first = false; P.mode = 'busy'; P.speed = 0; P.v.set(0, 0, 0); P.person.play('Hit_Chest', .1); P.shake = Math.max(P.shake, .45); G.snd.fall(.8); this.ping('grab'); }
  private struggle(dt: number) {
    const H = this.hold!, P = G.player, j = G.input.raw('jump') && !G.ui.blocking; if (P.mode !== 'busy') { this.hold = null; return; } if (j && !this.lastJump) { H.k += 1 / SHAKES; P.shake = Math.max(P.shake, .16); P.yaw += (Math.random() - .5) * .5; G.snd.foot('land', .5); } this.lastJump = j; H.k = Math.max(0, H.k - dt * .1); H.left -= dt; P.person.play('Idle_No_Loop', .15, 2.2);
    const o = this.men.find(q => q.st === 'hold'); if (H.k >= 1) { this.free(); this.grace = G.t + 2.2; if (o) { const a = Math.atan2(o.x - P.p.x, o.z - P.p.z); this.toss(o, new V(Math.sin(a) * 5, 3.4, Math.cos(a) * 5)); } this.ping('free'); } else if (H.left <= 0) { this.free(); this.grace = G.t + 3.5; if (o) this.take(o); }
  }
  private free() { if (!this.hold) return; this.hold = null; const P = G.player; if (P.mode === 'busy' && !G.rag.down) { P.mode = 'foot'; P.first = this.was; P.person.play('Idle_Loop', .2); } G.input.consume('jump'); }
  /** The officer runs off with one brick. */
  private take(o: Officer) { o.st = 'go'; o.t = 0; o.brick.visible = true; G.ui.bark(o.p.root, GOT[(Math.random() * GOT.length) | 0]); G.player.shake = Math.max(G.player.shake, .3); this.lost(); }
}
