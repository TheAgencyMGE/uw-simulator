/** The brick heist by the rules the server and a player on their own both use. */
import { Missions } from '../server/mission.js';
import { BR_OUTRO_MS, BUYER, HANDS, LOOSE, REFILL_MS, SPOT_MS } from '../server/brick.js';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
function heist() { const M = new Missions(); let now = 1e6; const o = { k: 'brick', i: -1, n: 1, r: -1, ms: 0 }; return { M, at: (q: { x: number; z: number }) => [q.x, 50, q.z], op: (id: string, d: object, p: number[]) => M.op(id, id, { ...o, ...d } as never, p, now), pass: (ms: number) => { now += ms; M.tick(now); }, get s() { return M.state().brick!; } }; }
export function oneBrickToTheCollector() {
  const h = heist(); ok(!h.op('a', { op: 'start', i: 0 }, h.at(BUYER)), 'pried from afar'); ok(!h.op('a', { op: 'start', i: 99 }, h.at(LOOSE[0])), 'pried a brick that is not there'); ok(h.op('a', { op: 'start', i: 0 }, h.at(LOOSE[0])), 'no start'); ok(h.s.phase === 'spotted' && h.s.team[0].c === 1, 'no brick in hand');
  ok(!h.op('a', { op: 'give' }, h.at(BUYER)), 'sold during the scene'); h.pass(SPOT_MS + 1); ok(h.s.phase === 'run', h.s.phase); ok(!h.op('a', { op: 'give' }, h.at(LOOSE[0])), 'sold in the square'); ok(h.op('a', { op: 'give' }, h.at(BUYER)), 'not sold'); ok(h.s.phase === 'win' && h.s.sold === 1 && h.s.done.a === 1, 'not won'); h.pass(BR_OUTRO_MS + 1); ok(!h.s, 'never over');
}
export function takesMoreAndLosesSome() {
  const h = heist(); h.op('a', { op: 'start', i: 0 }, h.at(LOOSE[0])); ok(h.op('a', { op: 'skip' }, h.at(LOOSE[0])) && h.s.phase === 'run', 'not skipped'); ok(!h.op('a', { op: 'pry', i: 0 }, h.at(LOOSE[0])), 'same brick twice');
  for (let i = 1; i < HANDS; i++) ok(h.op('a', { op: 'pry', i }, h.at(LOOSE[i])), `brick ${i}`); ok(!h.op('a', { op: 'pry', i: HANDS }, h.at(LOOSE[HANDS])), 'too many'); ok(h.op('a', { op: 'hurt' }, h.at(LOOSE[1])), 'kept it'); h.pass(SPOT_MS + REFILL_MS + 1); ok(h.op('a', { op: 'pry', i: 0 }, h.at(LOOSE[0])), 'the hole never filled');
  ok(h.op('a', { op: 'give' }, h.at(BUYER)) && h.s.sold === HANDS && h.s.lost === 1, 'wrong count');
}
export function losingThemAllCanBeTriedAgain() {
  const h = heist(); h.op('a', { op: 'start', i: 3 }, h.at(LOOSE[3])); h.pass(SPOT_MS + 1); ok(h.op('a', { op: 'hurt' }, h.at(SQUAREISH)) && h.s.phase === 'lose', 'not lost'); ok(h.op('a', { op: 'start', i: 3, again: true }, h.at(SQUAREISH)) === false, 'started while still on the team'); h.op('a', { op: 'leave' }, h.at(SQUAREISH)); ok(h.op('a', { op: 'start', i: 3, again: true }, h.at(SQUAREISH)), 'no second try'); ok(h.s.phase === 'run', 'the scene plays twice');
}
const SQUAREISH = { x: -200, z: 300 };
export function aTeamEndsTogether() {
  const h = heist(); h.op('a', { op: 'start', i: 0 }, h.at(LOOSE[0])); ok(h.op('b', { op: 'join' }, h.at(LOOSE[1])), 'no join'); h.pass(SPOT_MS + 1); ok(h.op('b', { op: 'pry', i: 1 }, h.at(LOOSE[1])), 'b cannot pry'); ok(h.op('a', { op: 'give' }, h.at(BUYER)) && h.s.phase === 'run', 'over while b still runs'); h.M.drop('b', 2e6); ok(h.s.phase === 'win' && h.s.lost === 1, 'leaving did not settle it');
}
