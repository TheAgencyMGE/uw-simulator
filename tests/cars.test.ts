import * as THREE from 'three';
import { showCabin, wheelTransform } from '../src/vehicles/cabin';
import type { Ride } from '../src/vehicles/vehicles';

import { WIRE, SECRET } from '../src/vehicles/models';
// @ts-ignore plain JavaScript
import { SECRET as NUMBER } from '../server/move.js';
import { push, sweep, type Box } from '../src/vehicles/hit';
const car = (x: number, z: number, yaw = 0): Box => ({ x, y: 0, z, yaw, l: 2, w: .9 }), ok = (c: boolean, m: string) => { if (!c) throw new Error(m); };
export function carsThatTouchArePushedApart() { const a = car(0, 0), b = car(.5, 3), p = push(a, b)!; ok(!!p, 'overlap missed'); ok(!push({ ...a, x: a.x + p.x * 1.001, z: a.z + p.z * 1.001 }, b), 'still overlapping after the push'); }
export function crossedCarsTouch() { ok(!!push(car(0, 0), car(0, 2.5, Math.PI / 2)), 'crossed overlap missed'); ok(!push(car(0, 0), car(0, 3.1, Math.PI / 2)), 'false hit'); }
export function bridgesDoNotCollide() { ok(!push(car(0, 0), { ...car(0, 0), y: 5 }), 'hit a car on the bridge above'); }
export function fastCarsDoNotTunnel() { const k = sweep(car(0, 0), 0, 30, [car(0, 12, Math.PI / 2)]); ok(k * 30 < 9.2 && k * 30 > 8.5, `stopped at ${k * 30}`); }
export function overlappingCarCanLeave() { ok(sweep(car(0, 0), 0, -3, [car(0, 3)]) === 1, 'stuck'); }
export function serverKnowsTheSecretCar() { ok(WIRE.indexOf(SECRET) === NUMBER, `the secret car is number ${WIRE.indexOf(SECRET)}, the server expects ${NUMBER}`); }

export function thirdPersonSkipsCabin() {
  const ride = { type: 'sedan', group: new THREE.Group() } as Ride;
  showCabin(ride, false, 0);
  ok(!ride.cabin && !ride.group.children.length, 'third person requested an interior');
}

export function steeringWheelFollowsTiltedColumn() {
  const g = new THREE.BufferGeometry();
  // Four rim vertices and one unmarked dashboard vertex far from the hub.
  g.setAttribute('position', new THREE.Float32BufferAttribute([1, 2, .5, 1, 0, -.5, 0, 1, 0, 2, 1, 0, 9, 9, 9], 3));
  g.setAttribute('aB', new THREE.Float32BufferAttribute([1, 1, 1, 1, 0].flatMap(w => [0, 0, 0, w]), 4));
  const wheel = wheelTransform(g)!;
  ok(wheel.center.equals(new THREE.Vector3(1, 1, 0)), 'dashboard shifted the hub');
  const top = new THREE.Vector3(0, 1, .5).normalize();
  for (const sign of [-1, 1]) {
    wheel.turn(sign * .2);
    ok(top.clone().applyMatrix4(wheel.rotation).x * sign > .999, 'wrong direction or axis');
    wheel.turn(sign * .8);
    ok(top.clone().applyMatrix4(wheel.rotation).x * sign < -.999, 'lock exceeded 270 degrees');
  }
  wheel.turn(0);
  ok(wheel.rotation.equals(new THREE.Matrix4()), 'wheel did not recenter');
}
