import * as THREE from 'three';
import { huskCheck } from '../src/mission/errands';
const top = new THREE.Vector3(-121, 38.06, 530), grass = 34.77, at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), ok = (c: boolean, m: string) => { if (!c) throw new Error(m); };
export function fallBesideTheTowerGoesBack() { ok(huskCheck(at(-116, grass, 530), true, top, 3) === 'back', 'a fall beside the tower should go back to the checkpoint'); }
export function noCheckpointNoTeleport() { ok(huskCheck(at(-116, grass, 530), true, top, 0) === null, 'before the first checkpoint a fall just lands'); }
export function inTheAirIsNotAFall() { ok(huskCheck(at(-116, grass, 530), false, top, 3) === null, 'jumping past a lower block is not a fall'); }
export function standingOnTheCheckpointIsNotAFall() { ok(huskCheck(at(-121, top.y, 530), true, top, 3) === null, 'standing on the checkpoint sent the player back'); }
export function walkingAwayEndsTheBall() { for (const [x, z] of [[-121, 580], [-170, 536], [-121, 490], [29, 362]]) ok(huskCheck(at(x, grass, z), true, top, 3) === 'gone', `still on the ball at ${x}, ${z}`); }
export function flyingAwayEndsTheBall() { ok(huskCheck(at(-121, 90, 600), false, top, 5) === 'gone', 'carried off in the air and still on the ball'); }
export function theStartSpotStaysInPlay() { ok(huskCheck(at(-121, grass, 512), true, top, 0) === null, 'the ball ended at the spot where it starts'); }
export function betweenTheTowerAndFarAwayNothingHappens() { ok(huskCheck(at(-121, grass, 566), true, top, 3) === null, '30 m from the tower should neither send back nor end'); }
export function runningTheCourseNeverEndsIt() { for (let z = 518; z <= 556; z += 2) for (const x of [-124, -121, -118]) for (const g of [true, false]) ok(huskCheck(at(x, top.y + 2, z), g, top, 3) !== 'gone', `ended mid-course at ${x}, ${z}`); }
