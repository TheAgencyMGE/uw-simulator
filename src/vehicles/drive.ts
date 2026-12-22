/** Driving a car: throttle, brakes, reverse, steering by wheelbase, horn and harmless bumps into people.
 * The player's capsule carries the car; walls stop it by a probe as wide as the car. Other players see the car (mode 'car'); they can never be run over. */
import * as THREE from 'three';
import { G, clamp, damp, emit, lerp } from '../core/ctx';
import { CARS, SECRET } from './models';
import { CG, grp } from '../world/world';
import type { Ride } from './vehicles';
import { SEAT } from './jokes';
import type { Person } from '../npc/chars';
import { push, sweep, type Box } from './hit';
import { Flip } from './ride';
import { helm } from './racer';
import { Wild } from './wild';

const V3 = THREE.Vector3;
export class Drive {
  /** The secret car drives by its own rules. */ wild = new Wild();
  get steeringAngle() { return this.steer; }
  private steer = 0; private pitch = 0; private roll = 0; private up = new V3(); private vy = -2; private hit = 0; wheel = 0; private flip = new Flip(); private air = 0; private off = new V3();
  start(r: Ride) { this.wild.stop(); this.steer = this.pitch = this.roll = this.wheel = this.hit = 0; this.vy = -2; this.up.copy(r.pos); this.flip.reset(); this.air = 0; }
  /** What goes out to other players. */
  wire(r: Ride) { if (r.type === SECRET && this.wild.live) return this.wild.wire(); return { lean: this.roll + this.hr, pitch: this.pitch + this.hp, push: 0, trick: 0, flip: this.flip.on ? this.flip.a : 0 }; }
  step(r: Ride, dt: number, mesh: THREE.InstancedMesh | undefined, hold: boolean) {
    if (r.type === SECRET && !G.rag.racing) { const sp = this.wild.step(r, dt, mesh, hold); sitOn(G.player.person, r.group, SEAT[SECRET], G.t, sp, true); return; } if (this.wild.live) { this.wild.stop(); this.start(r); r.speed = Math.min(r.speed, 24); r.fov = 0; }
    const I = G.input, P = G.player, c = CARS[r.type], a = P.frozen || hold ? { x: 0, y: 0 } : I.axis(), th = clamp(a.y + I.pad.rt - I.pad.lt, -1, 1), up = G.gear.car(), max = (c.len > 6 ? 17 : r.type === 'couch' ? 19 : 24) * up.top * (I.held('sprint') ? 1.15 : 1), f = new V3(Math.sin(r.yaw), 0, Math.cos(r.yaw)), T = G.world.T, slope = T.at(r.pos.x + f.x * 2, r.pos.z + f.z * 2) - T.at(r.pos.x - f.x * 2, r.pos.z - f.z * 2);
    if (hold) r.speed = 0;
    // throttle forward, brake then reverse backward, rolls to a stop with neither
    if (th > .05) r.speed = r.speed < -.3 ? r.speed + 14 * dt : Math.min(max * th, r.speed + 7 * up.top * th * (1 - Math.max(0, r.speed) / (max * 1.1)) * dt);
    else if (th < -.05) r.speed = r.speed > .3 ? r.speed - 14 * dt : Math.max(-7, r.speed - 5 * dt);
    else r.speed *= 1 - damp(.25, dt);
    if (P.ground) r.speed -= slope * .25 * 9.8 * dt; if (P.surface() === 'grass') r.speed *= 1 - damp(.5, dt); if (I.held('jump') && P.ground) r.speed *= 1 - damp(3, dt); // handbrake
    // steering: front wheels turn less at speed; the car turns by its wheelbase
    const sp = Math.abs(r.speed), lim = lerp(.6, .16 * up.grip, clamp(sp / 22, 0, 1)) * (up.grip > 1 ? 1.08 : 1); this.steer = lerp(this.steer, -a.x * lim, damp(8, dt)); r.yaw += r.speed / Math.max(2, c.len * .6) * Math.tan(this.steer) * dt;
    if (P.ground) this.vy = -2; else this.vy -= 13.5 * dt;
    // ramps throw the car up; the flip key turns it over while it is in the air
    const lip = P.ground ? G.kart.lip(r.pos.x, r.pos.z, r.yaw, r.speed) : 0; if (lip) { this.vy = lip; if (this.air <= 0) this.off.copy(r.pos); G.snd.foot('jump', 1); }
    if (!P.ground) { if (this.air <= 0 && !lip) this.off.copy(r.pos); this.air += dt; if (I.held('flip') && !P.frozen && !this.flip.n && this.air < .6) this.flip.start(this.vy, P.p.y - P.floor(P.p.x, P.p.y + .4, P.p.z, 60), 13.5); }
    else if (this.air > 0) { const far = Math.hypot(r.pos.x - this.off.x, r.pos.z - this.off.z); if (this.air > .3) { G.snd.crash(.35); P.shake = Math.max(P.shake, .22); } if (this.flip.n) { G.game.flip(this.flip.n); G.extras?.brag('flip', Math.round(far), `Flipped a ${c.name} over ${Math.round(far)} m of road. It still starts.`, 'm'); } this.air = 0; this.flip.n = 0; }
    this.flip.step(dt, P.ground && !lip);
    // the whole body counts, not only the capsule in the middle: walls by probes at nose, tail and flanks, other cars as turned boxes
    const me: Box = { x: r.pos.x, y: r.pos.y, z: r.pos.z, yaw: r.yaw, l: c.len / 2, w: c.w / 2 }, near = G.veh.solids(me.x, me.z, 16), out = new V3(); let go = this.wall(me, f, r.speed * dt);
    const k = sweep(me, f.x * go, f.z * go, near); go *= k; this.flanks(me, f, out); const struck = { hit: k < 1, v: Math.abs(r.speed) };
    for (const o of near) { const p = push({ ...me, x: me.x + f.x * go + out.x, z: me.z + f.z * go + out.z }, o); if (p) { out.x += p.x; out.z += p.z; struck.hit = true; } }
    const ol = Math.hypot(out.x, out.z), lim1 = 4 * dt; if (ol > lim1) out.multiplyScalar(lim1 / ol);
    if (struck.hit) for (const o of near) if (o.car && Math.hypot(o.x - me.x, o.z - me.z) < me.l + o.l + 1) { o.car.v = 0; o.car.honk = Math.max(o.car.honk, 2.6); }
    const m = P.move(new V3(f.x * go + out.x, this.vy * dt, f.z * go + out.z)), real = (m.x * f.x + m.z * f.z) / Math.max(dt, 1e-4);
    this.hit = Math.max(0, this.hit - dt); if (Math.abs(real) < sp * .45 && sp > 4) { if (this.hit <= 0) { G.snd.crash(Math.min(1, sp / 15)); P.shake = Math.min(.6, sp / 25); this.hit = .4; } r.speed *= -.2; } else if (Math.abs(real) < sp * .7) r.speed = lerp(r.speed, real, damp(6, dt));
    P.unsink();
    // people in the way are bowled over by the ragdoll code; nobody is hurt
    if (G.rag.ram(P.p, f, sp, c.len * .5 + .3)) { r.speed *= .85; emit('crime', { k: 'ram', x: P.p.x, z: P.p.z }); P.shake = Math.max(P.shake, .2); }
    if (I.consume('horn')) { if (up.horn) G.snd.carTune(); else G.snd.horn(); } if (up.hydro) this.bounce(dt, P.ground && I.consume('flip') && !P.frozen); else this.hy = this.hp = this.hr = 0;
    r.pos.copy(P.p); P.yaw = r.yaw; P.speed = sp; this.up.set(P.p.x, Math.abs(P.p.y - this.up.y) > .8 ? P.p.y : lerp(this.up.y, P.p.y, damp(14, dt)), P.p.z); r.group.position.copy(this.up); r.group.position.y += this.hy;
    this.pitch = lerp(this.pitch, P.ground ? -Math.atan2(slope, 4) - G.kart.tilt(P.p.x, P.p.z, r.yaw) : clamp(-this.vy * .04, -.3, .22), damp(P.ground ? 14 : 4, dt)); this.roll = lerp(this.roll, clamp(this.steer * r.speed * .02, -.08, .08), damp(5, dt)); r.group.rotation.set(this.pitch + this.hp, r.yaw, -(this.roll + this.hr), 'YXZ'); if (this.flip.on) this.flip.apply(r.group, .75); const seat = SEAT[r.type]; if (seat) sitOn(P.person, r.group, seat, G.t, sp, r.type === SECRET);
    this.wheel += r.speed * dt / (c.b.ax?.[2] ?? .32); if (mesh) { const at = mesh.geometry.attributes.aRoll as THREE.InstancedBufferAttribute | undefined; if (at) { at.array[0] = this.wheel % (Math.PI * 10); at.needsUpdate = true; } const st = mesh.geometry.attributes.aSteer as THREE.InstancedBufferAttribute | undefined; if (st) { st.array[0] = this.steer; st.needsUpdate = true; } }
    /* an electric hum */ G.snd.roll('scooter', sp * .45, P.ground); G.s.stats.driven = (G.s.stats.driven ?? 0) + sp * dt;
  }
  /** Hydraulics: each press kicks a corner, or the whole car, on a soft spring. Height, nose and tilt each have their own. */
  private hy = 0; private hp = 0; private hr = 0; private hv = [0, 0, 0]; private kick = 0;
  private bounce(dt: number, go: boolean) {
    // the hop is a throw (it falls back under gravity); the tilt is a spring
    if (go && this.hy < .04) { const k = this.kick++ % 4; this.hv[0] = 4; if (k === 1) this.hv[1] -= 2.4; if (k === 2) this.hv[2] += 2.2; if (k === 3) { this.hv[1] += 2; this.hv[2] -= 1.8; } G.snd.hero('creak'); G.snd.foot('jump', .8); }
    const one = (v: number, i: number, lo: number, hi: number) => { this.hv[i] += (-95 * v - 5.5 * this.hv[i]) * dt; v += this.hv[i] * dt; if (v < lo || v > hi) { this.hv[i] *= -.4; v = clamp(v, lo, hi); } return v; }; if (this.hy > 0) { this.hv[0] -= 14 * dt; this.hy += this.hv[0] * dt; if (this.hy <= 0) G.snd.foot('land', .7); } else this.hy = one(this.hy, 0, -.08, .6); this.hp = one(this.hp, 1, -.2, .2); this.hr = one(this.hr, 2, -.2, .2);
  }
  private ray(x: number, y: number, z: number, dx: number, dz: number, far: number) { const h = G.phys.castRay(new G.R.Ray({ x, y, z }, { x: dx, y: 0, z: dz }), far, true, undefined, grp(CG.CHAR, CG.BUILD | CG.PROP), G.player.col); return h ? h.timeOfImpact : far; }
  /** How far the car may go along its nose before the bumper meets a wall. Three probes across the width, at bumper and window height. */
  private wall(me: Box, f: THREE.Vector3, s: number) {
    if (!s) return 0; const g = Math.sign(s); let free = Math.abs(s); for (const k of [-.85, 0, .85]) for (const y of [.75, 1.25]) free = Math.min(free, this.ray(me.x + f.z * me.w * k, me.y + y, me.z - f.x * me.w * k, f.x * g, f.z * g, me.l + Math.abs(s)) - me.l); return Math.max(0, free) * g;
  }
  /** Slides the car sideways off walls its front or back corners have swung into. */
  private flanks(me: Box, f: THREE.Vector3, out: THREE.Vector3) { for (const e of [-.8, 0, .8]) for (const k of [-1, 1]) { const d = me.w - this.ray(me.x + f.x * me.l * e, me.y + .9, me.z + f.z * me.l * e, f.z * k, -f.x * k, me.w); if (d > .01) { out.x -= f.z * k * d; out.z += f.x * k * d; } } }
}
/** Height of the seat the sitting animations were made for. */
const SIT = .47;
/** Sits a driver on an open vehicle: the couch, the hot dog or the swan. g is the vehicle's object in the scene. */
export function sitOn(p: Person, g: THREE.Object3D, seat: [number, number, number], t: number, v: number, race = false) { helm(p, race); p.play('Driving_Loop', .15); g.updateMatrixWorld(); p.root.position.set(seat[0], seat[1] - SIT + Math.abs(Math.sin(t * 11)) * Math.min(.012, v * .001), seat[2]).applyMatrix4(g.matrixWorld); p.root.quaternion.copy(g.quaternion); }
