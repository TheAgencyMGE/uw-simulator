import * as THREE from 'three';
import { loadBaked } from '../core/assets';
import { SEAT } from './jokes';
import { CARS } from './models';
import type { Ride } from './vehicles';

// Local eye positions in metres, facing +Z, aligned with the source steering wheels.
const eyes: Record<string, [number, number, number]> = {
  sedan: [.335, 1.18, -.17], sedan2: [.345, 1.18, -.20], wagon: [.33, 1.19, -.20],
  pickup: [.35, 1.46, .02], hatch: [.33, 1.18, -.29], hatch2: [.39, 1.21, -.27],
  van: [.43, 1.70, .85], ambulance: [.42, 1.61, .98], police: [.335, 1.18, -.20],
  compact: [.335, 1.08, -.25], boxtruck: [.56, 1.90, 1.48],
};

// These bodies already include a simplified cockpit. No additional mesh is needed.
const builtInEyes: Record<string, [number, number, number]> = {
  car0: [.32, 1.09, -.15], car1: [.34, 1.04, -.25], car2: [.33, 1.11, -.15],
  car3: [.36, 1.40, .20], car4: [.36, 1.28, -.16], car5: [.39, 1.43, .22],
  car6: [.35, 1.10, -.20], car7: [.32, .84, -.15], car8: [.37, 1.39, -.10],
  car9: [.36, 1.13, -.12], foodtruck: [.45, 1.85, 1.85], pizzatruck: [.45, 1.85, 1.85],
};

export function driverEye(ride: Ride, target: THREE.Vector3) {
  const { type, group } = ride;
  const eye = eyes[type] ?? builtInEyes[type];
  if (eye) target.set(...eye);
  else if (SEAT[type]) { target.set(...SEAT[type]); target.y += .62; }
  else target.set(0, CARS[type].roof + .12, 0);
  return group.localToWorld(target);
}

export function showCabin(ride: Ride, show: boolean) {
  if (!eyes[ride.type]) return;
  if (!ride.cabin && show) {
    const cabin = ride.cabin = new THREE.Group();
    ride.group.add(cabin);
    // The loader caches geometry and material across rides. Never attach to a new ride on late completion.
    void loadBaked(ride.type + '-cabin').then(b => {
      if (ride.group.parent) cabin.add(new THREE.Mesh(b.g, b.m));
    }).catch(error => console.warn('Could not load car interior', error));
  }
  if (ride.cabin) ride.cabin.visible = show;
}
