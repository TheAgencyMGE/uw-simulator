import * as THREE from 'three';
import { snapShadowAnchor } from '../src/world/sky';

const D2R = Math.PI / 180, LAT = 47.655 * D2R, DECL = 5 * D2R;
const ok = (c: boolean, m: string) => { if (!c) throw new Error(m); };

function sunDir(hour: number): THREE.Vector3 {
  const H = (hour - 13.15) * 15 * D2R;
  const sy = Math.sin(LAT) * Math.sin(DECL) + Math.cos(LAT) * Math.cos(DECL) * Math.cos(H);
  const e = -Math.cos(DECL) * Math.sin(H);
  const no = Math.cos(LAT) * Math.sin(DECL) - Math.sin(LAT) * Math.cos(DECL) * Math.cos(H);
  const d = new THREE.Vector3(e, sy, -no).normalize();
  return sy < -.02 ? new THREE.Vector3(-d.x * .6, .7, .45).normalize() : d.setY(Math.max(sy, .07)).normalize();
}

function makeLight(sr: number, mapSize: number): THREE.DirectionalLight {
  const s = new THREE.DirectionalLight(0xffffff, 1);
  s.shadow.mapSize.set(mapSize, mapSize);
  const sc = s.shadow.camera;
  sc.left = sc.bottom = -sr; sc.right = sc.top = sr; sc.near = 1; sc.far = 420;
  sc.updateProjectionMatrix();
  return s;
}

function projectTexel(s: THREE.DirectionalLight, anchor: THREE.Vector3, dir: THREE.Vector3, w: THREE.Vector3): [number, number] {
  s.target.position.copy(anchor);
  s.position.copy(anchor).addScaledVector(dir, 200);
  s.updateMatrixWorld(true);
  s.target.updateMatrixWorld(true);
  s.shadow.updateMatrices(s);
  const q = w.clone().applyMatrix4(s.shadow.matrix);
  return [q.x * s.shadow.mapSize.x, q.y * s.shadow.mapSize.y];
}

/** Shortest distance to an integer texel shift. */
const wrapErr = (a: number, b: number) => Math.abs((a - b) - Math.round(a - b));

export function walkingKeepsShadowTexelPhaseLocked() {
  const presets: [number, number][] = [[55, 1024], [85, 2048], [110, 3072]];
  const hours = [9, 10.5, 12, 13.15, 15, 17, 23];
  const start = new THREE.Vector3(-275, 73, -400);
  const corner = new THREE.Vector3(-270, 83, -395);
  let maxErr = 0;
  for (const [sr, map] of presets) {
    const s = makeLight(sr, map), tx = map / (sr * 2);
    for (const h of hours) {
      const L = sunDir(h), anchor = new THREE.Vector3(), p = start.clone();
      snapShadowAnchor(anchor, p, L, s.shadow.camera.up, tx, true);
      const [u0, v0] = projectTexel(s, anchor, L, corner);
      for (let i = 1; i <= 40; i++) {
        p.set(start.x + i * .137, start.y + Math.sin(i * .3) * .8, start.z - i * .091);
        snapShadowAnchor(anchor, p, L, s.shadow.camera.up, tx);
        const [u, v] = projectTexel(s, anchor, L, corner);
        const err = Math.max(wrapErr(u, u0), wrapErr(v, v0));
        if (err > maxErr) maxErr = err;
        ok(err < 1e-6, `phase drifted ${err} texels at hour=${h}, map=${map}, step=${i}`);
        ok(anchor.distanceTo(p) <= Math.SQRT1_2 / tx + 1e-9, `anchor drifted ${anchor.distanceTo(p)} m from player`);
      }
    }
  }
  return `maxErr=${maxErr.toExponential(2)} texels`;
}

export function rotatingSunDoesNotSweepOriginGrid() {
  const sr = 85, map = 2048, tx = map / (sr * 2), s = makeLight(sr, map);
  let maxDrift = 0, maxStep = 0;
  for (const base of [new THREE.Vector3(-275, 73, -400), new THREE.Vector3(-1000, 50, 1000)]) {
    for (const h0 of [10.5, 12, 15]) {
      const L0 = sunDir(h0), anchor = new THREE.Vector3();
      // Park the player near a half-texel snap boundary so sun rotation can trigger a 1-texel step.
      const m = new THREE.Matrix4().lookAt(L0, new THREE.Vector3(), s.shadow.camera.up);
      const rx = new THREE.Vector3(), ry = new THREE.Vector3(), rz = new THREE.Vector3();
      m.extractBasis(rx, ry, rz);
      snapShadowAnchor(anchor, base, L0, s.shadow.camera.up, tx, true);
      const p = base.clone().addScaledVector(rx, .499 / tx).addScaledVector(ry, .499 / tx);
      const corner = p.clone().add(new THREE.Vector3(5, 10, 5));
      let [pu, pv] = projectTexel(s, anchor, L0, corner);
      let total = 0;
      for (let f = 1; f <= 60; f++) {
        const L = sunDir(h0 + (f / 60) / 60); // 1 real second at default 1 hr/min clock
        snapShadowAnchor(anchor, p, L, s.shadow.camera.up, tx);
        const [u, v] = projectTexel(s, anchor, L, corner);
        const du = (u - pu) - Math.round(u - pu), dv = (v - pv) - Math.round(v - pv);
        const step = Math.hypot(du, dv);
        total += step;
        if (step > maxStep) maxStep = step;
        ok(step < .05, `discontinuous sub-texel jump ${step.toFixed(4)} at h=${h0}, f=${f}`);
        pu = u; pv = v;
      }
      if (total > maxDrift) maxDrift = total;
      ok(total < 1.5, `origin-levered drift ${total.toFixed(2)} texels/s at h=${h0}`);
    }
  }
  return `maxDrift=${maxDrift.toFixed(2)} texels/s, maxStep=${maxStep.toFixed(4)}`;
}

export function depthFollowsPlayerAndResetAndZenithWork() {
  const sr = 85, map = 2048, tx = map / (sr * 2), s = makeLight(sr, map);
  const L = sunDir(12), anchor = new THREE.Vector3(), p = new THREE.Vector3(0, 50, 0);
  snapShadowAnchor(anchor, p, L, s.shadow.camera.up, tx, true);
  // Walk 500 m along the sun ray in small steps: anchor must track depth so p stays centered in [1, 420].
  for (let i = 1; i <= 50; i++) {
    p.addScaledVector(L, 10);
    snapShadowAnchor(anchor, p, L, s.shadow.camera.up, tx);
  }
  ok(Math.abs(p.clone().sub(anchor).dot(L)) < 1e-9, 'anchor lost depth alignment along sun ray');
  // Teleport reset copies p exactly.
  const far = new THREE.Vector3(-275, 73, -400);
  snapShadowAnchor(anchor, far, L, s.shadow.camera.up, tx, true);
  ok(anchor.equals(far), 'reset did not copy target position');
  // Degenerate sun direction parallel to camera up stays finite and phase-locked.
  const zenith = new THREE.Vector3(0, 1, 0), w = far.clone().add(new THREE.Vector3(4, 6, -3));
  const [u0, v0] = projectTexel(s, anchor, zenith, w);
  snapShadowAnchor(anchor, far.clone().add(new THREE.Vector3(.37, 0, -.29)), zenith, s.shadow.camera.up, tx);
  const [u1, v1] = projectTexel(s, anchor, zenith, w);
  ok(Number.isFinite(u1) && Number.isFinite(v1), 'zenith produced non-finite texel coords');
  ok(Math.max(wrapErr(u1, u0), wrapErr(v1, v0)) < 1e-6, 'zenith phase drifted');
}
