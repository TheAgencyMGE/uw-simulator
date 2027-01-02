// Looks at the other campuses in the running game (page opened with ?debug): await go('tacoma'), then shots({ name: [camera, target, fov, hour] }) in metres from the middle of that campus, heights above the ground.
import * as g from './gfx.js';
const AT = { tacoma: [30080, 30080], bothell: [-30080, 30080] };
export const see = (c, t, fov = 60, h = 15, w = 'clear') => { const [x, z] = AT[G.trip.at]; return { c: [x + c[0], c[1], z + c[2]], t: [x + t[0], t[1], z + t[2]], fov, h, w }; };
export const go = to => G.trip.at === to ? null : G.trip.go(to);
export async function shots(L) { for (const n in L) { await g.go(see(...L[n])); await g.save(n); }; }
/** The places behind the figures on the way to a campus, for tools/make_loading.py. */
export async function backs() {
  const { views } = await import('/tools/dev/loadart.js'), [x, z] = AT[G.trip.at], V = (n, c, t, fov, h) => { const y = G.world.T.at(x + c[0], z + c[2]); return ['b_' + n, [x + c[0], y + c[1], z + c[2]], [x + t[0], y + t[1], z + t[2]], fov, h]; };
  await views(G.trip.at === 'tacoma' ? [V('tac1', [66, 5, -28], [-40, 22, -48], 62, 16.5), V('tac2', [-20, 5, -31], [-95, 12, -18], 56, 11), V('tac3', [205, 32, -30], [264, 16, -95], 58, 14), V('tac4', [52, 5, -196], [92, 17, -128], 62, 16)]
    : [V('bot1', [-37, 5, 88], [-26, 12, 150], 68, 14), V('bot2', [-62, 7, -52], [-46, 11, 40], 66, 12), V('bot3', [-98, 5, 84], [-60, 13, 112], 66, 16), V('bot4', [95, 34, 215], [-30, 8, 40], 58, 13)]); return BV;
}
/** Picks an answer in the open menu by its text. */
export const pick = t => { const b = [...document.querySelectorAll('.dlg button')].find(b => b.textContent.includes(t)); b?.click(); return !!b; };
/** Runs the game in fixed steps until something is true. */
export async function until(f, sec = 60) { for (let i = 0; i < sec * 15; i++) { if (f()) return true; await window.D.step(1 / 15, 30); await new Promise(r => setTimeout(r, 6)); } return false; }
/** The whole flight with Siddarth, menus included. */
export async function fly(place, from = 'another campus') {
  const out = [], q = async (n, f, s) => { const ok = await until(f, s); out.push([n, ok]); if (!ok) throw new Error('stuck at ' + n + ' ' + JSON.stringify(out)); };
  void G.ss.call(); await q('menu', () => document.querySelector('.dlg button')); await q('option', () => pick(from)); await q('which', () => pick(place)); await q('loading', () => document.querySelector('.load')); window.LOADING = performance.now();
  await q('landed', () => !document.querySelector('.load') && !G.ss.flying && G.player.mode === 'foot', 120); out.push({ at: G.trip.at, p: [G.player.p.x, G.player.p.y, G.player.p.z].map(Math.round), ground: Math.round(G.world.T.at(G.player.p.x, G.player.p.z)), sec: Math.round((performance.now() - window.LOADING) / 1000) }); return out;
}
