/** Lets a seated person lean over the board and move pieces by hand, and rest their arms on the table in between. Runs after the animation mixers and puts the clip's pose back first, so nothing adds up. */
import * as THREE from 'three';
import { clamp } from '../core/ctx';
import type { Person } from '../npc/chars';
import { arm, pincher } from '../mission/pilchuck/grip';
import { lean } from '../npc/pose';
import { TOP } from './lawn';
const V = THREE.Vector3, NAMES = ['spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', ...['l', 'r'].flatMap(s => ['clavicle', 'upperarm', 'lowerarm', 'hand', ...['index', 'middle', 'thumb'].flatMap(f => ['01', '02', '03'].map(i => `${f}_${i}`))].map(n => `${n}_${s}`))];
export class Hand {
  private b: { o: THREE.Object3D; base: THREE.Quaternion; set: THREE.Quaternion }[]; private t = Math.random() * 9; /** How far the pose is taken over, 0 to 1. */ w = 0;
  constructor(public p: Person) { this.b = NAMES.filter(n => p.bones[n]).map(n => ({ o: p.bones[n], base: p.bones[n].quaternion.clone(), set: new THREE.Quaternion(9, 9, 9, 9) })); }
  /** at is the world point between the fingertips. shut closes the fingers. */
  pose(at: THREE.Vector3, shut: number, dt = 0) {
    const p = this.p, B = p.bones, h = p.look.h ?? 1; this.t += dt; for (const q of this.b) { if (!q.o.quaternion.equals(q.set)) q.base.copy(q.o.quaternion); q.o.quaternion.copy(q.base); } p.root.updateMatrixWorld(true);
    const w = this.w * this.w * (3 - 2 * this.w), yaw = p.root.rotation.y, f = new V(Math.sin(yaw), 0, Math.cos(yaw)), r = new V(-f.z, 0, f.x), down = new V(0, -1, 0), o = p.root.position, sway = Math.sin(this.t * .7) * .004;
    // reach: how far the shoulder has to come forward for the hand to get there
    const d = f.clone().multiplyScalar(.92).addScaledVector(down, .39), n = down.clone().multiplyScalar(.92).addScaledVector(f, -.39), wrist = pincher(B, 'r', at, d, n, h), sh = B.upperarm_r.getWorldPosition(new V()), need = clamp((sh.distanceTo(wrist) - .42) / .5, 0, .85) * w;
    lean(p, 'spine_01', .05 + need * .42); lean(p, 'spine_02', .06 + need * .34); lean(p, 'spine_03', .04 + need * .24, need * .25); lean(p, 'neck_01', -.02 - need * .4); lean(p, 'Head', .05 - need * .28);
    // both forearms lie on the edge of the table, hands loosely one beside the other
    const lie = (s: 'l' | 'r', k: number) => { const m = s === 'r' ? 1 : -1, D = f.clone().multiplyScalar(.34).addScaledVector(r, -m * .94).addScaledVector(down, .05), at = o.clone().addScaledVector(f, .05 + (s === 'l' ? .022 : 0)).addScaledVector(r, m * (.185 + sway)).setY(this.ground() + TOP + .036 * h); return { at, d: D, n: down.clone().addScaledVector(r, -m * .22), e: r.clone().multiplyScalar(m * .85).addScaledVector(down, .7).addScaledVector(f, -.35), g: k } as const; };
    arm(B, 'l', lie('l', .2), h); arm(B, 'r', lie('r', .16), h);
    if (w > .002) arm(B, 'r', { at: wrist, d, n, e: r.clone().multiplyScalar(.6).addScaledVector(down, .8).addScaledVector(f, -.3), g: 'pinch', g0: 'open', gw: shut }, h, w);
    for (const q of this.b) q.set.copy(q.o.quaternion);
  }
  /** The ground under the chair: the person's root stands on it. */
  private ground() { return this.p.root.position.y; }
  /** Gives the clip its bones back. */
  drop() { for (const q of this.b) if (q.o.quaternion.equals(q.set)) q.o.quaternion.copy(q.base); }
}
