/** Visits to the university's other campuses. Siddarth does the flying; a loading screen covers the hour on the road. Everything that belongs to a place (streets, paths, traffic, names) is swapped here, and swapped back on the way home. */
import { G } from '../core/ctx';
import { graph } from '../vehicles/vehicles';
import { type Place, SITES, siteAt } from '../world/site';
import { Loading, type Deck } from '../ui/loading';
import { Router } from './route';

export type Campus = 'tacoma' | 'bothell';
/** Where people land, and which way they look. */
const LAND: Record<Campus, { n: string; x: number; z: number; yaw: number }> = { tacoma: { n: 'UW Tacoma', x: -52, z: -28, yaw: Math.PI / 2 }, bothell: { n: 'UW Bothell', x: -37, z: 88, yaw: -2.4 } };
export const HOME = { n: 'Seattle campus', x: -300, z: 222, yaw: Math.PI / 2 };
type Nav = { car: Parameters<typeof graph>[0]; ped: Parameters<typeof graph>[0] };

export class Trip {
  /** The campus the player is visiting, or null in Seattle. */ at: Campus | null = null; private going = false; private nav: { [K in Campus]?: Nav } = {}; private seattle?: { ped: Router; car: Router; walk: typeof G.crowd.graph };
  get busy() { return this.going; }
  name(c: Campus | null) { return c ? LAND[c].n : HOME.n; }
  /** True when a point is on the campus the player is on. */
  here(x: number, z: number) { return siteAt(x, z) === (this.at as Place | null); }
  /** Goes there behind a loading screen. Resolves with the landing spot once its streets stand, or null if the place could not be loaded. */
  async go(to: Campus | null, put = (x: number, y: number, z: number) => G.player.carry(x, y, z)): Promise<{ x: number; y: number; z: number; yaw: number; n: string } | null> {
    if (this.going || to === this.at) return null; this.going = true; const L = new Loading(document.querySelector('#ui') ?? document.body, `Flying to ${this.name(to)}`, (to ?? 'seattle') as Deck), t = performance.now();
    try {
      if (to) { await G.world.site(to); this.nav[to] ??= await fetch(`data/${to}_nav.json`).then(r => { if (!r.ok) throw new Error('Missing game data: ' + to); return r.json() as Promise<Nav>; }); this.move(to); } else { this.move(null); await G.world.site(null); }
      const s = this.spot(to), w = G.world; put(s.x, w.T.at(s.x, s.z) + 60, s.z); await G.ui.wait(() => w.ready(s.x, s.z) && w.coverage(s.x, s.z, 330) > .97, 30000); await G.ui.wait(() => performance.now() - t > 5200, 6000); put(s.x, w.T.at(s.x, s.z) + 60, s.z); await new Promise(f => setTimeout(f, 350)); return { ...s, y: w.T.at(s.x, s.z) };
    } catch (e) { console.error(e); const was = this.at; if (was) { this.move(null); await G.world.site(null); put(HOME.x, G.world.T.at(HOME.x, HOME.z) + 60, HOME.z); } G.ui.toast(`${this.name(to)} could not be loaded. Check your connection and try again.`, 'warn'); return null; } finally { L.done(); this.going = false; }
  }
  spot(c: Campus | null) { if (!c) return HOME; const l = LAND[c], s = SITES[c]; return { ...l, x: s.x + l.x, z: s.z + l.z }; }
  /** Streets, paths and traffic of one campus instead of another. */
  private move(c: Campus | null) {
    const g = G.game; this.seattle ??= { ped: g.ped, car: g.car, walk: G.crowd.graph }; this.at = c; G.s.waypoint = null;
    if (c) { const n = this.nav[c]!, walk = graph(n.ped); G.crowd.move(walk); G.veh.move(n.car); g.ped = new Router(walk, SITES[c]); g.car = new Router(G.veh.car, SITES[c]); } else { const h = this.seattle; G.crowd.move(h.walk); G.veh.move(null); g.ped = h.ped; g.car = h.car; } g.reroute();
  }
  /** Something else moved the player back to Seattle, such as a mission or a match: the other campus is put away. */
  update() { if (!this.at || this.going || siteAt(G.player.p.x, G.player.p.z) === this.at) return; this.move(null); void G.world.site(null); }
}
