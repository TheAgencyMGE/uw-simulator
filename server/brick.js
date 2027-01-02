// The brick heist: a collector in the Sylvan Grove pays for bricks out of Red Square, and campus security wants them back.
// The officers and the cars that chase somebody belong to that player's own screen. This class only counts bricks: who carries how many, which ones are missing from the square, and how it ends.
/** The collector, the loose bricks in Red Square, what one is worth, and how many a person can carry. */
export const BUYER = { x: -36, z: 588 }, SQUARE = { x: -286, z: 219 }, PAY_BRICK = 100, HANDS = 5, PRY_R = 3.2, DEAL_R = 6.5;
export const LOOSE = [{ x: -279, z: 212 }, { x: -300, z: 222 }, { x: -268, z: 232 }, { x: -312, z: 208 }, { x: -284, z: 196 }, { x: -326, z: 222 }, { x: -262, z: 246 }, { x: -338, z: 238 }, { x: -298, z: 188 }, { x: -318, z: 192 }];
/** The scene on the station, the card at the end, how soon a hole in the square has a new loose brick beside it, and the longest a chase may take. */
export const SPOT_MS = 33000, BR_OUTRO_MS = 9000, REFILL_MS = 30000, LIMIT_MS = 15 * 60000;
const near = (p, q, r) => !!p && Math.hypot(p[0] - q.x, p[2] - q.z) <= r;
export class Heist {
  /** A new heist, begun by prying out brick i. Trying again after losing goes straight to the chase. */
  static fresh(b, now, i, again) { const M = { ...b, phase: again ? 'run' : 'spotted', runAt: again ? now : now + SPOT_MS, out: {}, sold: 0, lost: 0, done: {} }; M.team[0].c = 1; M.out[i] = M.runAt; return M; }
  op(M, me, d, pos, now) {
    if (M.phase !== 'run') return false;
    if (d.op === 'pry') { const q = LOOSE[d.i]; if (!q || me.c >= HANDS || M.out[d.i] && now - M.out[d.i] < REFILL_MS || !near(pos, q, PRY_R)) return false; M.out[d.i] = now; me.c++; return true; }
    // an officer on that player's screen got one back
    if (d.op === 'hurt') { if (!me.c) return false; me.c--; M.lost++; this.settle(M, now); return true; }
    if (d.op === 'give') { if (!me.c || !near(pos, BUYER, DEAL_R)) return false; M.sold += me.c; M.done[me.id] = (M.done[me.id] ?? 0) + me.c; me.c = 0; this.settle(M, now); return true; }
    return false;
  }
  /** It is over once nobody holds a brick any more: won if the collector got at least one. */
  settle(M, now) { if (M.phase !== 'run' || M.team.some(p => p.c > 0)) return; M.phase = M.sold ? 'win' : 'lose'; M.at = now; }
  tick(M, now) {
    if (M.phase === 'spotted' && now >= M.runAt) { M.phase = 'run'; M.runAt = now; for (const p of M.team) delete p.skip; return true; }
    if (M.phase === 'run' && now - M.runAt > LIMIT_MS) { for (const p of M.team) { M.lost += p.c; p.c = 0; } this.settle(M, now); return true; }
    return M.phase !== 'spotted' && M.phase !== 'run' && now - M.at > BR_OUTRO_MS ? 'over' : false;
  }
  /** Somebody left with what they carried. */
  left(M, me, now) { M.lost += me.c; if (M.team.length) this.settle(M, now); }
}
