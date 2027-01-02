import * as THREE from 'three';
import { Alive } from '../src/npc/alive';
import { armPose, endPose } from '../src/vehicles/ride';
import type { Person } from '../src/npc/chars';
/** A pose laid over a clip for a minute stays where it was: on anything with wheels the back used to fold over a little more every frame. */
export function posesDoNotPileUp() {
  const root = new THREE.Group(), inner = new THREE.Group(), bones: Record<string, THREE.Bone> = {}; root.add(inner); let on: THREE.Object3D = inner; for (const n of ['pelvis', 'spine_01', 'spine_03', 'neck_01', 'Head']) { const b = bones[n] = new THREE.Bone(); b.name = n; b.position.y = .2; on.add(b); on = b; } for (const n of ['upperarm_l', 'upperarm_r']) { const b = bones[n] = new THREE.Bone(); bones.spine_03.add(b); }
  const p = { root, inner, bones, look: { shape: 'm0', outfit: 0, hair: 0, skin: 0 } } as unknown as Person, A = new Alive(p), up = new THREE.Vector3(), lean = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), .2); let most = 0;
  for (let i = 0; i < 3600; i++) { p.relax?.(p); A.undo(); A.go(i / 60, 'Idle_Loop'); armPose(p, B => { B.spine_01.quaternion.multiply(lean); B.Head.quaternion.multiply(lean); }); root.updateMatrixWorld(true); up.set(0, 1, 0).applyQuaternion(bones.Head.getWorldQuaternion(new THREE.Quaternion())); most = Math.max(most, Math.acos(Math.min(1, up.y))); }
  if (most > .65) throw new Error(`leaned ${(most * 57.3).toFixed(0)} degrees, wanted about 23`);
  endPose(p); p.relax?.(p); A.undo(); for (const k in bones) if (Math.abs(bones[k].quaternion.w) < 1 - 1e-6) throw new Error(k + ' kept some of the pose'); return `${(most * 57.3).toFixed(0)} degrees at most`;
}
