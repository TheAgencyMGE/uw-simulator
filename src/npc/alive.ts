/** Small movements on top of the clips, so that two people playing the same clip do not look like copies: breath, weight that shifts from foot to foot, looks to the side, and arms that hang a little differently on everyone. */
import * as THREE from 'three';
import type { Person } from './chars';

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), r = new THREE.Quaternion();
/** Bone, and which turn it gets. */
const PARTS = [['spine_01', Z], ['spine_03', X], ['neck_01', Y], ['Head', Y], ['Head', X], ['upperarm_l', Z], ['upperarm_r', Z]] as const;
interface Joint { i: number; bone: THREE.Bone; axis: THREE.Vector3; before: THREE.Quaternion; after: THREE.Quaternion }
/** Holds one of a row of random directions for a while, then moves on to the next. */
const drift = (t: number, s: number) => { const i = Math.floor(t), f = THREE.MathUtils.smoothstep(t - i, .72, 1), h = (n: number) => { const v = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; }; return h(i) * (1 - f) + h(i + 1) * f; };

export class Alive {
  private joints: Joint[] = []; private seed: number; private still?: boolean;
  constructor(private p: Person) {
    const l = p.look, key = `${l.shape}${l.outfit}${l.hair}${l.skin}${l.tint ?? ''}${l.pant ?? ''}${l.h ?? 1}`; let h = 7; for (let i = 0; i < key.length; i++) h = (Math.imul(h, 31) + key.charCodeAt(i)) >>> 0; this.seed = h % 9973 / 97.3;
  }
  /** The turns are about the person's own axes, so they are worked out once, in the frame of each bone. */
  private bind() {
    this.joints = []; this.p.root.getWorldQuaternion(r).multiply(this.p.inner.quaternion).invert();
    for (const [i, [n, axis]] of PARTS.entries()) { const bone = this.p.bones[n]; if (bone) this.joints.push({ i, bone, axis: axis.clone().applyQuaternion(bone.getWorldQuaternion(q).premultiply(r).invert()).normalize(), before: new THREE.Quaternion(), after: new THREE.Quaternion() }); }
  }
  /** Takes the last movement back, except where something else has moved the bone since. */
  undo() { for (let i = this.joints.length - 1; i >= 0; i--) { const j = this.joints[i]; if (j.bone.quaternion.equals(j.after)) j.bone.quaternion.copy(j.before); } }
  go(t: number, clip: string) {
    const idle = clip.startsWith('Idle'), walk = clip === 'Walk_Loop'; if (!idle && !walk) return; if (this.still !== idle) { this.still = idle; this.bind(); }
    const free = clip === 'Idle_Loop', s = this.seed, k = idle ? 1 : .35, b = Math.sin(t * 1.45 + s), side = drift(t * .21 + s, s), nod = drift(t * .17 + s * 1.7, s + 5), arm = .035 * Math.sin(s * 5.3) - .025;
    const a = [idle ? Math.sin(t * .37 + s) * .016 : 0, -.014 * b * (idle ? 1 : .6), side * .17 * k, side * .2 * k, nod * .07 * k + .008 * b, free ? arm + .008 * b : 0, free ? -arm - .008 * b : 0];
    for (const j of this.joints) { j.before.copy(j.bone.quaternion); if (a[j.i]) j.bone.quaternion.multiply(q.setFromAxisAngle(j.axis, a[j.i])); j.after.copy(j.bone.quaternion); }
  }
}
