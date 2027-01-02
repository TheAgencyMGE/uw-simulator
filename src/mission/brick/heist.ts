/** Stealing bricks: a collector in the Sylvan Grove pays a hundred dollars for a brick from Red Square. A security camera sees it happen, the people watching that camera turn out to be in orbit, and they send everyone.
 * The server counts the bricks (server/brick.js). Whoever chases a player exists on that player's screen only (army.ts). */
import * as THREE from 'three';
import { G, angDiff, damp, room } from '../../core/ctx';
import { Person, type Look } from '../../npc/chars';
import { CG, grp } from '../../world/world';
import { floorAt } from '../../pals/walker';
import { endPose, holdTray } from '../../vehicles/ride';
import { BUYER, DEAL_R, HANDS, LOOSE, PAY_BRICK, REFILL_MS, SPOT_MS, SQUARE, type BrickState } from '../../../server/brick.js';
import type { Prompt } from '../../game/game';
import { usd } from '../../game/econ';
import { bang, div, ease, part, type Dust, type Pins, type Stage } from '../kit';
import type { SideMissions } from '../missions';
import { loose, stack, stall } from './art';
import { Army } from './army';
import { Hovers } from './hover';
import { BEATS, Station } from './station';

const V = THREE.Vector3, LOOK: Look = { shape: 'm1', outfit: 4, hair: 3, skin: 1, tint: '#5b4632', pant: '#2f2b28', hairTint: '#b9b6b0', h: 1.03 }, NAME = 'Desmond';
/** He looks toward the path that comes down from Red Square. */
const FACE = Math.atan2(SQUARE.x - BUYER.x, SQUARE.z - BUYER.z);
/** The camera's picture lasts this long, then the station is on, then the sky over Red Square. */
const FEED = 6.5, HOME = FEED + BEATS.home, END = SPOT_MS / 1000, ft = (m: number) => `${Math.round(m * 3.281).toLocaleString('en-US')} ft`, many = (n: number) => n === 1 ? '1 brick' : `${n} bricks`;
const SOLD = ['Oh, that is a 1969. Look at the edge on it.', 'Beautiful. Do not tell me how you got it.', 'This one has been sat on by thousands of freshmen.', 'I am going to put this one by the bed.'];

export class BrickHeist {
  /** The officers and the cars after this player. */ army: Army; private station: Station | null = null; private man: Person | null = null; private at = new V(); private home: ReturnType<typeof stall>; private mark = bang(); private holes: { g: THREE.Group; b: THREE.Mesh; y: number }[] = []; private piles = new Map<string, THREE.Mesh[]>(); private posed = new Set<Person>(); private sky: Hovers | null = null;
  private hud = div('ttn'); private stat = div('ttnstat'); private bar = div('ttngas'); private tip = div('ttntip'); private cctv = div('cctv'); private clock = div('cctvt'); private frame = div('cctvb'); private over = div('ttnover wsul'); private note = ''; private noteT = 0; private barkT = 6; private first = false; private ph = ''; private paid = 0; private shotOf = 0; private box: [number, number, number, number] = [.5, .5, .08, .16]; private eye = new V(); private eyeOf = 0; private yT = 0; private known = false; private sale = false; private pick = 0; private hints = new Set<string>();
  constructor(private M: SideMissions, private st: Stage, private dust: Dust, private pins: Pins) {
    st.pitch.set('Operator', 1.15); st.pitch.set('Commander', .5); this.bar.append(document.createElement('i')); this.hud.append(div('ttnobj', 'Hot brick'), this.stat, this.bar); this.cctv.append(div('cctvn', 'CAM 07  RED SQUARE'), div('cctvr', 'REC'), this.clock, this.frame, div('cctva', 'BRICK REMOVED')); for (const e of [this.hud, this.tip, this.cctv, this.over]) { e.hidden = true; document.querySelector('#ui')!.append(e); }
    this.army = new Army(() => void this.taken(), t => { if (t === 'grab') this.say(`Mash ${G.input.label('jump')} to shake them off`, 3.5); }); this.home = stall(); this.home.g.visible = false;
  }
  async init() {
    const T = G.world.T, y = T.at(BUYER.x, BUYER.z); this.at.set(BUYER.x, y, BUYER.z); this.home.g.position.copy(this.at); this.home.g.rotation.y = FACE; G.scene.add(this.home.g); const C = G.R.ColliderDesc, s = Math.sin(FACE), c = Math.cos(FACE), solid = (x: number, z: number, a: number, b: number, e: number) => G.phys.createCollider(C.cuboid(a, b, e).setTranslation(this.at.x + x * c + z * s, y + b, this.at.z - x * s + z * c).setRotation({ x: 0, y: Math.sin(FACE / 2), z: 0, w: Math.cos(FACE / 2) })); solid(0, 0, 1.13, .41, .44); solid(1.75, -.6, .58, .35, .48); solid(-1.62, .45, .4, .5, .12); solid(-1.55, -.62, .3, .6, .2);
    LOOSE.forEach((q, i) => { const h = loose(i + 2); h.g.position.set(q.x, T.at(q.x, q.z), q.z); h.g.rotation.y = i * 2.4; h.g.visible = false; G.scene.add(h.g); this.holes.push({ ...h, y: 0 }); });
    const p = this.man = await Person.make({ ...LOOK }); p.root.visible = false; p.root.position.copy(this.at).addScaledVector(new V(s, 0, c), -.78); p.root.position.y = T.at(p.root.position.x, p.root.position.z); p.root.rotation.y = FACE; G.scene.add(p.root);
  }
  get s(): BrickState | null { return this.M.s.brick; }
  get me() { return this.M.mine === 'brick' ? this.s!.team.find(p => p.id === this.M.id) : undefined; }
  /** In the scene or in somebody's grip, so nothing else may start. */
  get busy() { return this.st.live || !!this.army.hold; }
  get scene() { return this.st.live; }
  get asking() { return !this.over.hidden; }
  /** With a stolen brick in hand there is no fast way out of it. */
  get hot() { return this.s?.phase === 'run' && !!this.me?.c; }
  /** The station, drawn in place of the world. */
  get view() { const s = this.s, t = s ? this.sec(s) : -1; return this.st.live && s?.phase === 'spotted' && t >= FEED && t < HOME && this.station?.ready ? this.station.view : null; }
  /** Grey and hard, the way a cheap camera sees it. */
  get fx() { return this.cctv.hidden ? null : { dof: 0, focus: 1, mono: .92, punch: .3 }; }
  private sec(s: BrickState) { return END - (s.runAt - this.M.now) / 1000; }
  private gone(i: number) { const t = this.s?.out[i]; return !!t && this.M.now - t < REFILL_MS; }
  private say(t: string, sec = 4) { this.note = t; this.noteT = sec; }
  private once(k: string, t: string, sec = 5) { if (this.hints.has(k)) return; this.hints.add(k); this.say(t, sec); }

  prompts(L: Prompt[]) {
    const P = G.player, p = P.p; if (P.mode !== 'foot' || this.asking) return; const me = this.me, s = this.s, d = Math.hypot(p.x - this.at.x, p.z - this.at.z);
    if (d < DEAL_R - 2.6 && this.man?.root.visible) { if (me) { if (me.c && s!.phase === 'run') L.push({ label: `Sell ${many(me.c)} for ${usd(me.c * PAY_BRICK)}`, go: () => void this.sell(), d: -2 }); } else if (!this.M.mine) L.push({ label: 'Talk to the brick collector', go: () => void this.talk(), d: -.6 }); }
    if (this.M.mine && !me || s && s.phase !== 'run' && s.phase !== 'spotted') return; LOOSE.forEach((q, i) => { const k = Math.hypot(p.x - q.x, p.z - q.z); if (k > 1.9 || this.gone(i) || me && me.c >= HANDS) return; L.push({ label: me ? `Steal another brick (${me.c}/${HANDS})` : 'Steal a brick', go: () => void this.steal(i), d: k - 1.5 }); });
  }
  private async talk() {
    G.player.face(this.at.x, this.at.z); G.game.scene = true; const old = !!G.s.stats.bricks;
    const c = await G.ui.dialogue(old ? ['them|You again. I have room for more.', 'them|Still a hundred dollars each. Still only Red Square.'] : ['them|You go to this school?', 'them|Some of the bricks in Red Square are loose. I pay one hundred dollars for each one.', 'them|Carry it here. Do not stop to chat. There are cameras.'], NAME, ['Where are they?', 'Not now']); G.game.scene = false;
    if (c === 0) { this.known = true; G.s.waypoint = { ...SQUARE, n: 'Loose bricks' }; G.ui.toast('The loose bricks in Red Square are on your map.'); }
  }
  private async steal(i: number) {
    if (this.sale) return; this.sale = true; this.preload(); try { const P = G.player, me = this.me; if (!me) { if (this.s) this.M.join('brick'); else await this.M.start('brick', false, i); return; } if (!await this.M.op({ k: 'brick', op: 'pry', i })) return; const q = LOOSE[i]; P.face(q.x, q.z); P.person.once('Fb_Pry', undefined, 2.1); this.pick = G.t + .78; this.chips(i); if (me.c >= 3) this.once('heavy', 'Every brick slows you down a little'); } finally { this.sale = false; }
  }
  private chips(i: number) { const q = LOOSE[i], y = this.holes[i].g.position.y; G.snd.crash(.18); this.dust.burst(q.x, y + .08, q.z, 14, .9, { s: .05, e: .16, T: .7, c: [.55, .36, .3], a: .6, g: 3 }, .7); }
  private async sell() { const n = this.me?.c ?? 0; if (!n || this.sale) return; this.sale = true; try { const P = G.player; P.face(this.at.x, this.at.z); if (!await this.M.op({ k: 'brick', op: 'give' })) return; G.s.stats.bricks = (G.s.stats.bricks ?? 0) + n; G.econ.money(n * PAY_BRICK, `${many(n)} for ${NAME}`); P.person.once('Interact', undefined, 1.3); this.man?.once('PickUp_Table', undefined, 1.2); G.ui.bark(this.man!.root, SOLD[(Math.random() * SOLD.length) | 0]); G.snd.voice(.7, 34); void G.game.save(); } finally { this.sale = false; } }
  /** An officer took one back. */
  private async taken() { await this.M.op({ k: 'brick', op: 'hurt' }); const c = this.me?.c ?? 0; G.snd.ui('spend'); if (c) G.ui.toast(`They got one back. ${many(c)} left.`, 'warn'); }
  private preload() { this.station ??= new Station(); void this.station.load(); void this.army.load(); void import('../../game/football/kit').then(k => k.footClips()); }

  begin() { this.preload(); this.ph = ''; this.hints.clear(); G.snd.ui('mission'); }
  /** Out of the mission, for whatever reason. */
  end() { this.hud.hidden = this.tip.hidden = this.cctv.hidden = this.over.hidden = true; this.army.stop(); this.back(); this.ph = ''; this.station?.free(); this.station = null; this.sky?.free(); this.sky = null; }
  /** Holds the player still for the scene. */
  private grab() { const P = G.player; if (P.mode === 'busy') return; if (G.veh.cur) G.veh.leave(true); if (P.mode === 'sit') P.stand(); this.first = P.first; P.first = false; P.mode = 'busy'; P.speed = 0; P.v.set(0, 0, 0); }
  private back() { if (!this.st.live) return; this.st.close(); G.snd.chase('siren', 0); G.snd.jets(0); const P = G.player; if (P.mode === 'busy') { P.mode = 'foot'; P.first = this.first; P.person.play('Idle_Loop', .2); const a = Math.atan2(BUYER.x - P.p.x, BUYER.z - P.p.z); P.yaw = a; P.cy = a + Math.PI; P.cp = .12; } G.input.lock(); }

  update(dt: number) {
    const P = G.player, p = P.p, s = this.s, me = this.me, away = G.royale.on || G.titan.on || this.M.away, d = Math.hypot(p.x - this.at.x, p.z - this.at.z), sq = Math.hypot(p.x - SQUARE.x, p.z - SQUARE.z); this.folk(dt, d, away);
    // the loose bricks
    const look = !away && sq < 170; if ((this.yT -= dt) < 0) { this.yT = 1.5; if (look) LOOSE.forEach((q, i) => { const y = G.world.T.at(q.x, q.z); this.holes[i].g.position.y = floorAt(q.x, y + .6, q.z, .5, 2) ?? y; }); } this.holes.forEach((h, i) => { h.g.visible = look; h.b.visible = !this.gone(i); }); if (look && !this.M.mine && P.mode === 'foot' && LOOSE.some(q => Math.hypot(p.x - q.x, p.z - q.z) < 9)) this.preload();
    if (!s || !me) { this.army.update(dt, 0); return; }
    if (s.phase === 'spotted') this.show(s, this.sec(s), dt); else if (this.st.live) this.back();
    if (s.phase !== 'spotted') this.cctv.hidden = true;
    if (s.phase !== this.ph) { const was = this.ph; this.ph = s.phase; if (s.phase === 'win' || s.phase === 'lose') this.finish(s); if (s.phase === 'run') { this.say(`Get it to ${NAME}. Do not let them catch you.`, 6); if (was === 'spotted') this.sky?.free(); this.sky = null; } }
    const run = s.phase === 'run' && !away; if (run && me.c && !this.army.active) this.army.start(this.M.now - s.runAt < 3000); else if (this.army.active && (!run || !me.c)) this.army.stop(); this.army.update(dt, me.c);
    this.hud.hidden = !run || G.ui.paused; this.tip.hidden = true; if (!run || G.ui.paused) return; const H = this.army.hold, pry = this.army.pry, i = this.bar.firstChild as HTMLElement;
    this.stat.textContent = me.c ? `${many(me.c)}, ${usd(me.c * PAY_BRICK)}  ·  ${ft(d)} to ${NAME}` : s.team.some(q => q.c) ? 'Take another brick, or wait for the others' : ''; this.bar.style.visibility = H || pry > .01 ? '' : 'hidden'; i.style.width = `${Math.min(100, (H ? H.k : pry) * 100)}%`; i.style.background = H ? '#7fe07a' : '#ff5a4a';
    if (me.c) this.pins.put('brick', new V(this.at.x, this.at.y + 2.2, this.at.z), `${NAME} ${ft(d)}`, 'gold'); for (const q of s.team) if (q.id !== me.id && q.c) { const o = G.others.map.get(q.id); if (o?.s) this.pins.put('b' + q.id, new V(o.x, o.y + 2.3, o.z), `${q.name}, ${many(q.c)}`, 'blue', false); }
    if (!me.c) LOOSE.forEach((q, j) => { if (!this.gone(j)) this.pins.put('l' + j, new V(q.x, this.holes[j].g.position.y + .8, q.z), 'Loose brick', 'gold', false); });
    if (this.army.doors && pry > .02) this.say('They are opening your door. Drive!', .3); else if (!H && G.veh.cur?.kind === 'car') this.once('car', 'Keep the car moving. They can get a door open.'); else if (!H && this.army.live && P.mode === 'foot') this.once('dodge', 'When one of them lunges, step aside or jump over', 7); if (room() && me.c) this.say('They are waiting for you outside', .3);
    this.noteT -= dt; this.tip.hidden = this.noteT <= 0; this.tip.className = `ttntip${H || pry > .02 ? ' hot' : ''}`; if (this.tip.textContent !== this.note) this.tip.textContent = this.note;
  }
  private finish(s: BrickState) {
    const n = s.done[this.M.id] ?? 0, k = s.team.length; if (this.paid === s.seed) return; this.paid = s.seed; if (s.phase === 'win') { const x = n ? G.econ.reward('brick', '', 'Brick heist').xp : 0; G.snd.roy('fanfare'); G.ui.banner('Nobody saw anything', n ? `${many(n)} sold for ${usd(n * PAY_BRICK)}. +${x} XP${s.lost ? `. Security got ${s.lost} back` : ''}` : `${many(s.sold)} sold by your ${k > 2 ? 'friends' : 'friend'}`); void G.game.save(); return; }
    G.input.unlock(); this.over.hidden = false; this.over.replaceChildren(div('wsulh', 'The brick is back in Red Square'), div('wsulp', s.lost === 1 ? 'They flew it home with an escort.' : `All ${s.lost} of them. Each one got its own Prius.`)); const row = div('ttnbtn'); let busy = false; const btn = (t: string, c: string, f: () => void) => { const b = document.createElement('button'); b.className = c; b.textContent = t; b.onclick = f; return b; };
    const go = (again: boolean) => { if (busy) return; busy = true; this.over.hidden = true; G.input.lock(); void (async () => { this.M.leave(); if (!again) return; await G.ui.fade(true); for (let i = 0; i < 20 && this.M.mine; i++) await new Promise(r => setTimeout(r, 100)); const P = G.player, i = +Object.keys(s.out)[0] || 0, q = LOOSE[i], a = Math.atan2(BUYER.x - q.x, BUYER.z - q.z); this.army.clear(); if (G.veh.cur) G.veh.leave(true); P.teleport(q.x + Math.sin(a) * 1.3, G.world.T.at(q.x, q.z) + .2, q.z + Math.cos(a) * 1.3, a); P.cy = a + Math.PI; if (this.s && this.s.phase !== 'lose') this.M.join('brick'); else await this.M.start('brick', true, i); await G.ui.fade(false); })(); }; const b = btn('Try again', 'btn', () => go(true)); row.append(b, btn('Let them have it', 'btn alt', () => go(false))); this.over.append(row); b.focus();
  }
  /** The collector at his table. */
  private folk(dt: number, d: number, away: boolean) {
    const m = this.man; if (!m) return; const near = !away && d < 230, r = m.root, P = G.player.p; this.home.g.visible = near; r.visible = near; this.home.bricks(Math.min(40, (G.s.stats.bricks ?? 0) + (this.s?.sold ?? 0))); this.mark.visible = near && d < 90 && !this.s && !this.M.mine; if (!near) return; this.mark.position.set(r.position.x, r.position.y + 2.25 + Math.sin(G.t * 3) * .08, r.position.z); const want = d < 12 ? angDiff(FACE, Math.atan2(P.x - r.position.x, P.z - r.position.z)) : 0; r.rotation.y += angDiff(r.rotation.y, FACE + THREE.MathUtils.clamp(want, -.9, .9)) * damp(3, dt); m.play(d < 9 ? 'Idle_Loop' : 'Idle_FoldArms_Loop', .4); m.setLod(d < 16 ? 0 : d < 45 ? 1 : 2); m.update(dt);
    if ((this.barkT -= dt) < 0 && !this.s && !this.M.mine && d < 13 && G.player.mode === 'foot' && !G.game.scene && !G.ui.blocking) { this.barkT = 34; G.ui.bark(r, 'Psst. You ever look down in Red Square?'); G.snd.voice(.7, 30); }
  }

  // ---------------- the scene
  /** Where the security camera hangs: high up, with a clear look at the brick. */
  private lens(s: BrickState, b: THREE.Vector3) { if (this.eyeOf === s.seed) return this.eye; this.eyeOf = s.seed; const a0 = s.seed % 628 / 100; for (let i = 0; i < 14; i++) { const a = a0 + i * 2.4, r = i < 8 ? 14 : 9, e = this.eye.set(b.x + Math.cos(a) * r, b.y + (i < 8 ? 8.5 : 6), b.z + Math.sin(a) * r), d = b.clone().setY(b.y + 1).sub(e), l = d.length(); if (!G.phys.castRay(new G.R.Ray(e, d.divideScalar(l)), l, true, undefined, grp(CG.CHAR, CG.BUILD | CG.PROP))) break; } return this.eye; }
  private show(s: BrickState, t: number, dt: number) {
    const st = this.st, P = G.player, i = +Object.keys(s.out)[0] || 0, q = LOOSE[i], b = new V(q.x, this.holes[i].g.position.y, q.z), mine = s.team[0]?.id === this.M.id; if (t >= END - .05) return; if (!st.live) { st.open(t); this.grab(); this.preload(); } const eye = this.lens(s, b), yaw = Math.atan2(eye.x - b.x, eye.z - b.z), S = this.station;
    if (mine) { const a = yaw + .5, x = b.x - Math.sin(a) * .62, z = b.z - Math.cos(a) * .62, home = t > HOME, look = t > 2.5 && t < 4.7 ? Math.sin((t - 2.5) * 3.4) * 1.1 : 0; P.carry(x, floorAt(x, b.y + .4, z, .5, 1.5) ?? b.y, z); P.yaw += angDiff(P.yaw, home ? yaw + .9 : t < 2.5 ? a : t < 4.7 ? a + look : yaw) * damp(9, dt); st.at(.3, t, () => P.person.once('Fb_Pry')); st.at(1.7, t, () => this.chips(i)); if (t > 2.6) P.person.play('Idle_Loop', .3); P.person.root.visible = true; }
    const feed = t < FEED || t < HOME && !S?.ready, h = new V(b.x, b.y + .95, b.z); this.cctv.hidden = !feed; const aim = h.clone().add(new V(Math.sin(t * .5) * .5, 0, Math.cos(t * .4) * .4));
    if (feed) {
      const fov = 42 - 17 * ease(part(t, 3.6, 4.4)); st.shot(eye.clone(), aim, fov); const n = new Date(this.M.now); this.clock.textContent = n.toLocaleTimeString('en-US', { hour12: false }); const c = G.cam, v = new V(b.x, b.y + .9, b.z).project(c), up = new V(b.x, b.y + 1.95, b.z).project(c), H = Math.abs(up.y - v.y) * .5 * innerHeight * 1.15; this.frame.style.transform = `translate(${((v.x * .5 + .5) * innerWidth).toFixed(1)}px,${((-v.y * .5 + .5) * innerHeight).toFixed(1)}px)`; this.frame.style.width = `${(H * 1.5).toFixed(0)}px`; this.frame.style.height = `${(H * 2).toFixed(0)}px`; this.frame.style.opacity = t > 2.1 ? '1' : '0'; this.cctv.classList.toggle('hot', t > 4.5); st.at(2.1, t, () => G.snd.roy('buzz')); st.at(4.5, t, () => G.snd.roy('buzz'));
      if (S && t > FEED - .5 && this.shotOf !== s.seed) { this.shotOf = s.seed; this.snap(S, eye, aim, b); }
    } else if (t < HOME && S) { S.frame(t - FEED, dt, innerWidth / innerHeight, this.box); const u = t - FEED; G.snd.chase('siren', u > 6.4 && u < BEATS.out ? .35 : 0); G.snd.jets(u > BEATS.bay + .5 && u < BEATS.swarm ? .6 : u >= BEATS.swarm ? .8 : 0); st.at(FEED + BEATS.out, t, () => G.snd.water('rumble')); st.at(FEED + BEATS.swarm, t, () => G.snd.chase('jet', .9)); }
    else this.arrive(t - HOME, dt, b, yaw);
    st.lines(t, [[FEED + .5, FEED + 2.9, 'Operator', 'Sir. Red Square. Somebody is taking a brick.'], [FEED + 3.15, FEED + 4.25, 'Operator', 'Do we call the police?'], [FEED + 4.4, FEED + 5.6, 'Commander', 'Send everyone.'], [FEED + 5.9, FEED + 6.9, 'Operator', 'For one brick?'], [FEED + 7.1, FEED + 8.6, 'Commander', 'It is never one brick.'], [FEED + BEATS.swarm + .5, FEED + BEATS.home - .2, 'Commander', 'And do not scratch it.']]); st.tick(t);
  }
  /** One picture from the camera for the big screen on the station, and where in it the thief stands. */
  private snap(S: Station, eye: THREE.Vector3, aim: THREE.Vector3, b: THREE.Vector3) { const c = new THREE.PerspectiveCamera(44, 16 / 9, .1, 900); c.position.copy(eye); c.lookAt(aim); c.updateMatrixWorld(); const r = G.r, was = r.getRenderTarget(); r.setRenderTarget(S.shot); r.clear(); r.render(G.scene, c); r.setRenderTarget(was); const v = new V(b.x, b.y + .95, b.z).project(c); this.box = [v.x * .5 + .5, v.y * .5 + .5, .05, .125]; }
  /** Back in Red Square: they come down out of the clouds. */
  private arrive(u: number, dt: number, b: THREE.Vector3, yaw: number) {
    const H = this.sky ??= new Hovers(G.scene, 22, 5, 60), f = new V(Math.sin(yaw), 0, Math.cos(yaw)), l = new V(f.z, 0, -f.x), T = END - HOME; G.snd.jets(Math.min(1, .3 + u * .3)); H.begin(); for (let i = 0; i < 20; i++) { const d = i * .07, k = 1 - part(u, d, d + 3), side = (i % 5 - 2) * 9 + Math.sin(i * 7) * 3, deep = 26 + (i / 5 | 0) * 13, e = k * k, p = b.clone().addScaledVector(f, -deep - e * 240).addScaledVector(l, side * (1 + e * 1.5)); p.y += 15 + i % 4 * 3.5 + e * 330; H.put({ p, yaw: yaw + Math.sin(i) * .15 * (1 - k), pitch: .15 + k * .75, roll: Math.sin(G.t * 1.5 + i) * .05, out: 1, burn: 1, boost: k > .04 ? 1.4 : 0 }, G.cam.position, G.t, i); } H.end(G.t); this.st.at(HOME + .2, HOME + u, () => G.snd.chase('jet', 1)); this.st.at(HOME + 2.6, HOME + u, () => { this.st.shake = .5; });
    const k = ease(u / T); this.st.shot(b.clone().addScaledVector(f, 3.7 - k * .5).addScaledVector(l, 1.2).setY(b.y + 1.05), b.clone().addScaledVector(f, -12).setY(b.y + 5.5 - k * 1.2), 62); void dt;
  }

  /** Stolen bricks in everybody's hands. Runs after the other players have moved. */
  late() {
    const s = this.s, keep = new Set<Person>(), shown = new Set<string>(), P = G.player; if (s && !G.royale.on && (s.phase === 'run' || s.phase === 'spotted')) for (const q of s.team) { const mine = q.id === this.M.id; if (!q.c || s.phase === 'spotted' && mine && this.sec(s) < 1.95) continue; const o = mine ? null : G.others.map.get(q.id), b = mine ? P.person : o?.person, e = o?.s; if (!b || (mine ? P.mode === 'vehicle' || P.mode === 'sit' || G.rag.down || P.wr.k > .02 || P.flip.on || P.first || G.t < this.pick : !e || e.mode !== 'foot' || e.body || !!e.wall || !!e.flip || !b.root.visible)) continue;
      let L = this.piles.get(q.id); if (!L) { L = Array.from({ length: HANDS }, (_, i) => { const m = stack(i + 1); m.visible = false; G.scene.add(m); return m; }); this.piles.set(q.id, L); } holdTray(b); this.posed.add(b); keep.add(b); shown.add(q.id); const r = b.root, y = r.rotation.y, h = b.look.h ?? 1; L.forEach((m, i) => { m.visible = i === q.c - 1; if (m.visible) { m.position.set(r.position.x + Math.sin(y) * .37, r.position.y + 1.1 * h, r.position.z + Math.cos(y) * .37); m.rotation.set(0, y, 0); } }); }
    for (const [id, L] of this.piles) if (!shown.has(id)) for (const m of L) m.visible = false; for (const b of this.posed) if (!keep.has(b)) { endPose(b); this.posed.delete(b); }
  }
  camera(dt: number) { return this.st.camera(dt); }
  marks(): [number, number, string][] { if (!this.man || G.royale.on || G.titan.on) return []; const o: [number, number, string][] = [[this.at.x, this.at.z, 'Brick collector']]; if (this.known || this.me) o.push([SQUARE.x, SQUARE.z, 'Loose bricks']); return o; }
}
