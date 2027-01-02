/** Chess on the Quad lawn: sit down across from someone, play a full game by the rules, get up when you like. Quiet on purpose. */
import * as THREE from 'three';
import { G, clamp, damp, lerp } from '../core/ctx';
import type { Npc } from '../npc/crowd';
import type { Match } from '../net/duel';
import type { Other } from '../net/others';
import { OPEN, PLAYERS, SPOTS, START_RATING, rate, type Player } from './cast';
import { Hand } from './hand';
import { BT, GRAB, Lawn, SEAT, SQ, TALL, TOP, type Man, type Table } from './lawn';
import { Rage } from './rage';
import { Sheet } from './sheet';
import { Chess as Game, from, kind, name, promo, to, type End } from './rules';

const V = THREE.Vector3, ease = (k: number) => k * k * (3 - 2 * k), rnd = (a: number, b: number) => a + Math.random() * (b - a), pick = <T,>(l: readonly T[]) => l[(Math.random() * l.length) | 0], NAMES = ['', 'Pawn', 'Knight', 'Bishop', 'Rook', 'Queen', 'King'];
interface Step { m: Man; x: number; y: number; z: number; /** Piece lifted off the square as this one lands. */ off?: Man; tray?: boolean }
/** A hand at work. ph is 0 while reaching and 1 while carrying. */
interface Job { it: boolean; s: Step[]; i: number; ph: 0 | 1; t: number; a: THREE.Vector3; h: THREE.Vector3; ok: () => void }
export type View = 'seat' | 'top' | 'side';

export class Chess {
  on = false; lawn = new Lawn(); rage = new Rage(this.lawn); view: View = 'seat'; private sheet?: Sheet; private g = new Game(); private t!: Table; private who!: Player; private npc!: Npc; private white = true; private me!: Hand; private it!: Hand; private job?: Job; private fall?: { m: Man; t: number; d: number; /** Side it tips to. */ s: number }; private wk?: Worker; /** Counts questions to the worker, so an answer to an old one is ignored. */ private ask = 0; private told = false; private bye: () => void = () => { }; /** The game against another player, when there is one. */ private mt?: Match; /** Their moves that have come in and not yet been played. */ private inq: number[] = []; /** The board is set up and its legal moves are known. */ private live = false;
  private sel = -1; private cur = -1; private hov = -1; private down = -1; private legal: number[] = []; private mine = false; private end = ''; private free = false; private busy = false; private low = 0; private chat = 0; private last: string[] = []; private keyT = 0; private modT = 0;
  private grab = new V(); private cp = new V(); private cq = new THREE.Quaternion(); private fov = 50; private snap = true; private vt = 0; private tex?: THREE.CanvasTexture; private hl?: THREE.Mesh; private redraw = true; private ray = new THREE.Raycaster();
  async init() {
    await this.lawn.init(); addEventListener('keydown', e => this.key(e)); const c = G.input.el;
    c.addEventListener('pointermove', e => { if (!this.on) return; const s = this.square(e); if (s !== this.hov) { this.hov = s; this.cur = -1; this.redraw = true; c.style.cursor = this.own(s) || this.goal(s) ? 'pointer' : ''; } });
    c.addEventListener('pointerdown', e => { if (!this.on || e.button) return; const s = this.square(e); this.cur = -1; this.down = this.own(s) && this.sel !== s ? s : -1; this.choose(s); });
    c.addEventListener('pointerup', e => { if (!this.on || e.button) return; const s = this.square(e); if (this.down >= 0 && s !== this.down && this.goal(s)) this.choose(s); this.down = -1; });
  }
  has(id?: string) { return PLAYERS.find(p => p.id === id); }
  place() { PLAYERS.forEach((p, i) => { const s = SPOTS[i]; G.crowd.setActor({ id: p.id, name: p.n, look: p.look, x: s.x - Math.sin(s.yaw) * SEAT, z: s.z - Math.cos(s.yaw) * SEAT, y: G.world.T.at(s.x, s.z), yaw: s.yaw, anim: 'Sitting_Chess_Loop', sit: true }); }); for (const t of this.lawn.tables) this.lawn.setup(t, true); }
  get rating() { return G.s.stats.chessRating ?? START_RATING; }
  private get first() { return this.mt ? this.mt.who.name : this.who.n.split(' ').at(-2)!; }

  // ---- sitting down
  async talk(n: Npc) {
    const p = this.has(n.actor)!, s = G.s, sv = s.chess?.id === p.id ? s.chess : undefined, o = [sv ? 'Finish our game' : '', sv ? 'Start a new game' : 'Play chess', 'Maybe later'].filter(Boolean), i = await G.ui.dialogue(s.stats[p.id] ? p.again : p.hello, p.n, o, `${p.level} opponent`), w = o[i]; if (!w || w === 'Maybe later') return;
    if (w === 'Finish our game') { await this.play(p, n, sv!.white, sv!.moves); return; } const c = await G.ui.choose('Which side do you want?', ['White, you move first', 'Black', 'Surprise me']); if (c >= 0) await this.play(p, n, c === 2 ? Math.random() < .5 : c === 0, []);
  }
  private async play(p: Player, n: Npc, white: boolean, moves: number[]) {
    const P = G.player, ui = G.ui, was = { first: P.first, fov: G.cam.fov, lit: P.light!.visible }, T = this.lawn.tables[this.mt ? OPEN : PLAYERS.indexOf(p)]; await ui.fade(true); this.t = T; this.who = p; this.npc = n; const S = this.sheet ??= new Sheet({ back: () => this.back(), view: () => this.turn(), resign: () => void this.resign(), leave: () => void this.leave(), again: () => void this.again() });
    if (this.mt?.slot) T.yaw += Math.PI; /* the second player sits on the other side, so the table turns half way for them */
    try {
      const at = this.lawn.world(T, 0, 0, SEAT); P.first = false; P.teleport(at.x, T.y, at.z, T.yaw + Math.PI); P.mode = 'busy'; P.col.setEnabled(false); P.person.play('Sitting_Chess_Loop', 0); n.act = 'spot'; n.p.play('Sitting_Chess_Loop', 0); this.me = new Hand(P.person); this.it = new Hand(n.p); ui.show(false); this.on = true; this.lamp(G.world.sky.night > .25); G.input.unlock(); this.begin(white, moves); S.open(true); G.snd.chess('setup'); await ui.fade(false); this.say(moves.length ? 'Where were we?' : p.start, 5); this.next();
      await new Promise<void>(ok => { this.bye = ok; if (this.mt?.closed) ok(); });
    } finally {
      await ui.fade(true); if (this.mt?.slot) T.yaw -= Math.PI; const k = this.g.moves.length; this.ask++; this.job = this.fall = undefined; S.open(false); this.on = this.mine = false; G.input.el.style.cursor = ''; if (this.hl) this.hl.visible = false; this.me.drop(); this.it.drop(); this.lamp(null); P.light!.visible = was.lit; if (!this.mt && !this.end && k) G.s.chess = { id: p.id, white: this.white, moves: [...this.g.moves] }; this.lawn.bare(T, false); if (this.end || !k) this.lawn.setup(T, true); else this.lawn.sync(T, this.g);
      P.mode = 'foot'; P.col.setEnabled(true); P.person.root.visible = true; P.person.play('Idle_Loop', 0); const b = this.lawn.world(T, .95, 0, .75); P.teleport(b.x, G.world.T.at(b.x, b.z) + .05, b.z, Math.atan2(T.x - b.x, T.z - b.z)); P.cy = Math.atan2(b.x - T.x, b.z - T.z); P.cp = .18; P.first = was.first; G.cam.fov = was.fov; G.cam.updateProjectionMatrix(); ui.show(true); void G.game.save(); G.input.lock(); await ui.fade(false);
    }
  }
  /** After dark the lantern really lights the table. It borrows the player's flashlight, because one more light in the scene would slow every frame of the game. */
  private lamp(on: boolean | null) { const l = G.player.light!; l.visible = !!on; if (on) { l.color.set(0xffc58a); l.angle = 1.15; l.penumbra = 1; } else if (on === null) { l.color.set(0xfff2dc); l.angle = .5; l.penumbra = .6; } }
  private begin(white: boolean, moves: number[]) {
    this.ask++; this.white = white; this.t.near = white; this.g = new Game(); const r = new Game(); this.last = []; for (const m of moves) { this.last.push(r.san(m)); r.play(m); this.g.play(m); } this.lawn.bare(this.t, false); this.lawn.sync(this.t, this.g); this.sel = this.cur = this.hov = this.down = -1; this.end = ''; this.live = false; this.free = this.mine = this.busy = false; this.low = 0; this.job = this.fall = undefined; this.legal = []; this.redraw = this.snap = true; this.vt = 0; this.sheet!.reset(this.who, this.rating, white, this.mt ? `Online game with ${this.first}. You play ${white ? 'White' : 'Black'}. Not rated.` : undefined); this.sheet!.moves(this.last); this.chat = G.t + rnd(40, 80);
  }
  // ---- against another player
  /** Plays a game with a real person at the open table. Their moves come over the line and are checked here against the rules. */
  async online(M: Match, o: Other) {
    const p: Player = { id: 'pvp', n: M.who.name, tag: 'Online player', look: M.who.look, level: 'Online', lv: { depth: 1, ms: 1, noise: 0, slip: 0 }, rating: 0, pace: [0, 0], hello: [], again: [], start: '', check: '', takes: '', lost: '', idle: [], win: '', lose: '', draw: '' };
    const them = { p: o.person!, x: 0, y: 0, z: 0, yaw: 0, act: '' } as unknown as Npc; this.mt = M; this.inq = [];
    M.onMove = m => { this.inq.push(m); this.pump(); };
    M.onNote = k => { if (!this.on) return; if (k === 'resign' && !this.end) this.finish('resigned'); else if (k === 'again' && this.end) this.sheet!.note(`${M.who.name} wants to play again.`); };
    M.onEnd = () => { if (!this.on) return; if (!this.end) this.finish('resigned'); else { this.sheet!.note(`${M.who.name} stood up.`); this.sheet!.gone(); } };
    M.onRematch = () => void this.rematch();
    try { await this.play(p, them, M.white, []); } finally { M.end(); this.mt = undefined; this.inq = []; }
  }
  /** Plays the next move the other player sent, if it is their turn and the move is legal. */
  private pump() {
    if (!this.mt || !this.on || !this.live || this.end || this.mine || this.job) return; const m = this.inq.shift(); if (m === undefined) return;
    if (!this.legal.includes(m)) { this.mt.note('resign'); this.finish('resigned'); this.sheet!.note(`${this.first} sent a move that is not allowed, so the game is over.`); return; } void this.move(m, true);
  }
  private async rematch() { if (!this.mt || !this.on) return; this.busy = true; await G.ui.fade(true); this.begin(this.mt.white, []); G.snd.chess('setup'); await G.ui.fade(false); this.busy = false; this.next(); }
  private async again() { if (!this.end || this.busy) return; if (this.mt) { this.mt.again(); this.sheet!.note(`Waiting for ${this.first} to say yes…`); return; } this.busy = true; await G.ui.fade(true); this.begin(!this.white, []); G.snd.chess('setup'); await G.ui.fade(false); this.say(this.who.start, 4); this.next(); }
  private say(t: string, sec: number) { if (this.mt) return; this.sheet!.say(this.first, t, sec); G.snd.voice(this.who.look.shape[0] === 'f' ? 1.25 : .8, t.length * .6); }

  // ---- the game
  /** Called after every move: ends the game or hands over the turn. */
  private next() { this.live = true; this.legal = this.g.legal(); this.sel = -1; this.redraw = true; const e = this.g.end(); if (e) { this.finish(e); return; } this.mine = (this.g.turn > 0) === this.white; this.sheet!.can(this.mine && !this.mt && this.g.moves.length > (this.white ? 1 : 2)); this.status(); if (!this.mine) { if (this.mt) this.pump(); else this.think(); } }
  private status() { const c = this.g.check; this.sheet!.status(this.mine ? c ? 'You are in check' : 'Your move' : this.mt ? `Waiting for ${this.first}` : `${this.first} is thinking`, c && this.mine); }
  private think() {
    const id = ++this.ask, p = this.who, t0 = performance.now(), wait = this.g.moves.length < 2 ? p.pace[0] : rnd(...p.pace); this.wk ??= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    this.wk.onmessage = (e: MessageEvent<{ id: number; m: number; s: number }>) => { const d = e.data; setTimeout(() => { if (d.id !== this.ask || !this.on) return; this.low = d.s < -1000 ? this.low + 1 : 0; if (this.low >= 3 && p.lv.depth > 4) { this.finish('resigned'); return; } void this.move(d.m, true); }, Math.max(0, wait * 1000 - (performance.now() - t0))); }; this.wk.postMessage({ id, moves: this.g.moves, lv: p.lv });
  }
  /** Moves the pieces on the table first, then in the game. */
  private async move(m: number, it: boolean) {
    if (!it && this.mt) this.mt.move(m);
    const g = this.g, t = this.t, L = this.lawn, a = L.man(t, from(m))!, k = kind(m), c = g.turn, v = L.man(t, k === 3 ? to(m) - 16 * c : to(m)), s: Step[] = [{ m: a, ...L.spot(t, to(m)), off: k === 3 ? undefined : v }], id = this.ask, san = g.san(m); this.mine = false; this.sel = -1; this.redraw = true; this.sheet!.can(false); if (v) { s.push({ m: v, ...L.tray(t, c > 0 === t.near), tray: true }); v.sq = -1; }
    if (k === 4) { const far = to(m) > from(m), r = L.man(t, from(m) + (far ? 3 : -4))!, q = from(m) + (far ? 1 : -1); s.push({ m: r, ...L.spot(t, q) }); r.sq = q; } a.sq = to(m); await new Promise<void>(ok => { this.job = { it, s, i: 0, ph: 0, t: 0, a: new V(), h: new V(), ok }; }); if (this.ask !== id || !this.on) return;
    if (promo(m)) { a.t = promo(m); L.dirty = true; } g.play(m); this.last.push(san); this.sheet!.moves(this.last); const go = g.legal().length > 0, ch = g.check; if (ch && go) G.snd.chess('check'); if (go && Math.random() < (ch && it ? .8 : v ? .22 : 0)) this.say(ch && it ? this.who.check : it ? this.who.takes : this.who.lost, 3.5); this.next();
  }
  private async resign() {
    if (this.end || this.busy) return; if (this.mt) { this.busy = true; const i = await G.ui.choose('Resign this game?', ['Keep playing', 'Resign']); this.busy = false; if (i === 1 && !this.end && this.on) { this.mt.note('resign'); this.finish('resign'); } return; } this.busy = true; void this.rage.prep(); const i = await G.ui.choose('Tip your king and end the game?', ['Keep playing', 'Resign']); this.busy = false; if (i === 1 && !this.end && this.on) { await this.lose(); this.finish('resign'); } }
  /** Resigning is taken badly, see rage.ts. */
  private async lose() { this.busy = true; this.ask++; this.mine = false; this.sel = -1; if (this.job) { this.job = undefined; this.lawn.sync(this.t, this.g); } this.me.w = this.it.w = 0; this.me.pose(this.grab, 0); this.it.pose(this.grab, 0); this.sheet!.open(false); if (this.hl) this.hl.visible = false; try { await this.rage.play(this.t, this.npc, this.first); } finally { this.snap = true; this.lamp(G.world.sky.night > .25); this.sheet!.open(true); this.busy = false; } }
  private back() {
    if (!this.mine || this.end || this.job || this.g.moves.length < (this.white ? 2 : 3)) return; this.g.undo(); this.g.undo(); this.free = true; this.last.length -= 2; this.lawn.sync(this.t, this.g); G.snd.chess('place', .6); G.snd.chess('place', .5, .16); this.sheet!.moves(this.last); this.sheet!.note('You took a move back, so this game will not change your rating.'); this.next();
  }
  private async leave() { if (this.busy) return; if (this.end || !this.g.moves.length) { this.bye(); return; } this.busy = true; const i = await G.ui.choose(this.mt ? `Stand up? ${this.first} wins the game.` : 'Leave the board? Your game will be kept for later.', ['Keep playing', 'Stand up']); this.busy = false; if (i === 1) { if (this.mt && !this.end) G.s.stats.chessPvpLost = (G.s.stats.chessPvpLost ?? 0) + 1; this.bye(); } }
  private finish(e: End | 'resign' | 'resigned') {
    const s = G.s, p = this.who, my = (this.g.turn > 0) === this.white, won = e === 'resigned' || e === 'mate' && !my, lost = e === 'resign' || e === 'mate' && my, old = this.rating, now = this.free || this.mt ? old : rate(old, p.rating, won ? 1 : lost ? 0 : .5), k = (this.mt ? 'chessPvp' : 'chess') + (won ? 'Won' : lost ? 'Lost' : 'Drawn'); this.ask++; G.econ.reward(won ? 'chessWin' : lost ? 'chessLoss' : 'chessDraw', p.id, `Chess win against ${p.n ?? this.first}`); if (this.job) { this.job = undefined; this.lawn.sync(this.t, this.g); } this.mine = false; this.end = e; this.sel = -1; this.redraw = true; if (!this.mt) { s.stats.chessRating = now; s.stats[p.id] = (s.stats[p.id] ?? 0) + 1; delete s.chess; } s.stats[k] = (s.stats[k] ?? 0) + 1;
    const T: Record<string, string> = { mate: won ? 'Checkmate. You win.' : `Checkmate. ${this.first} wins.`, resigned: `${this.first} resigns. You win.`, resign: 'You resign.', stalemate: 'Stalemate. A draw.', repetition: 'Same position three times. A draw.', fifty: 'Fifty quiet moves. A draw.', material: 'Too few pieces left to win. A draw.' };
    const king = this.t.men.find(m => m.t === 6 && m.w === (lost === this.white)); const clear = (d: number) => !this.t.men.some(m => m.sq >= 0 && Math.abs(m.z - king!.z) < .02 && (m.x - king!.x) * d > .01 && (m.x - king!.x) * d < SQ * 2.2); if ((won || lost) && king && king.sq >= 0 && (clear(1) || clear(-1))) this.fall = { m: king, t: 0, d: e === 'mate' ? .7 : .15, s: (clear(1) ? 1 : -1) * (this.t.near ? 1 : -1) }; const id = this.ask; setTimeout(() => { if (!this.on || id !== this.ask) return; G.snd.chess(won ? 'won' : lost ? 'lost' : 'drawn'); this.say(won ? p.lose : lost ? p.win : p.draw, 8); }, won || lost ? 1700 : 500);
    this.sheet!.over(T[e], this.mt ? 'An online game. Your rating is not changed.' : now === old ? `Your rating stays at ${now}.` : `Your rating goes ${now > old ? 'up' : 'down'} to ${now}.`);
  }

  // ---- input
  private own(s: number) { return this.mine && !this.job && s >= 0 && this.g.b[s] * (this.white ? 1 : -1) > 0; }
  private goal(s: number) { return this.mine && this.sel >= 0 && this.legal.some(m => from(m) === this.sel && to(m) === s); }
  /** Square under the pointer. A piece counts anywhere along its height, so clicking a queen's crown never lands on the square behind it. Where pieces overlap on screen, one that can be used right now wins over one that cannot. */
  private square(e: PointerEvent) {
    const r = G.input.el.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), G.cam); const L = this.lawn, t = this.t, o = L.local(t, this.ray.ray.origin), d = L.local(t, this.ray.ray.at(1, new V())).sub(o), H: [number, number][] = [];
    for (const m of t.men) if (m.sq >= 0) { const rr = m.t === 1 ? .0145 : .019, ox = o.x - m.x, oz = o.z - m.z, a = d.x * d.x + d.z * d.z, b = ox * d.x + oz * d.z, q = b * b - a * (ox * ox + oz * oz - rr * rr), top = m.y + TALL[m.t], cap = (top - o.y) / d.y; let k = Infinity; if (q >= 0 && a > 1e-9) { const u = (-b - Math.sqrt(q)) / a, y = o.y + d.y * u; if (y >= m.y && y <= top) k = u; } if (Math.hypot(o.x + d.x * cap - m.x, o.z + d.z * cap - m.z) < rr) k = Math.min(k, cap); if (k < Infinity && k > 0) H.push([k, m.sq]); }
    const k = (BT - o.y) / d.y, s = k > 0 ? L.sqAt(t, o.x + d.x * k, o.z + d.z * k) : -1; if (s >= 0) H.push([k, s]); H.sort((x, y) => x[0] - y[0]); return (H.find(q => this.goal(q[1]) || this.own(q[1]) && this.legal.some(m => from(m) === q[1])) ?? H[0])?.[1] ?? -1;
  }
  private choose(s: number) {
    if (!this.mine || this.job || this.busy || G.ui.blocking) return; if (this.goal(s)) { void this.commit(this.legal.filter(m => from(m) === this.sel && to(m) === s)); return; } this.sel = this.own(s) && s !== this.sel ? s : -1; this.redraw = true; if (this.sel < 0) { this.status(); return; } G.snd.chess('lift'); const n = `${NAMES[Math.abs(this.g.b[s])]} on ${name(s)}`; this.sheet!.status(this.legal.some(m => from(m) === s) ? n : n + ' cannot move', this.g.check);
  }
  private async commit(L: number[]) { let m = L[0]; if (L.length > 1) { this.busy = true; const i = await G.ui.choose('Promote the pawn to a', ['Queen', 'Rook', 'Bishop', 'Knight']); this.busy = false; if (i < 0 || !this.mine) return; m = L.find(q => promo(q) === [5, 4, 3, 2][i])!; } void this.move(m, false); }
  private turn() { this.view = this.view === 'seat' ? 'top' : this.view === 'top' ? 'side' : 'seat'; this.vt = 0; G.snd.ui('click'); }
  private step(x: number, y: number) { const k = this.white ? 1 : -1; if (this.cur < 0) this.cur = this.sel >= 0 ? this.sel : this.white ? 0x14 : 0x63; else this.cur = clamp((this.cur & 7) + x * k, 0, 7) + clamp((this.cur >> 4) + y * k, 0, 7) * 16; this.hov = -1; this.redraw = true; }
  private cancel() { if (this.sel >= 0) { this.sel = -1; this.redraw = true; this.status(); } else void this.leave(); }
  private key(e: KeyboardEvent) {
    if (!this.on || this.rage.on || G.ui.blocking || this.busy || performance.now() - this.modT < 200) return; this.keyT = performance.now(); const a = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, [number, number]>)[e.code], el = document.activeElement, btn = el instanceof HTMLButtonElement; if (a) { e.preventDefault(); if (btn) el.blur(); this.step(...a); return; } if (e.repeat) return;
    if ((e.code === 'Enter' || e.code === 'Space') && !btn) { e.preventDefault(); if (this.cur >= 0) this.choose(this.cur); } else if (e.code === G.input.keys.cam) this.turn(); else if (e.code === 'KeyZ') this.back(); else if (e.code === 'Escape') this.cancel();
  }
  private pad() { const I = G.input; if (!I.pad.on || performance.now() - Math.max(this.keyT, this.modT) < 120 || this.busy) return; if (I.consume('phone')) this.step(0, 1); if (I.consume('emote')) this.step(0, -1); if (I.consume('horn')) this.step(-1, 0); if (I.consume('light')) this.step(1, 0); if (I.consume('jump')) { if (this.end) this.sheet!.first(); else if (this.cur >= 0) this.choose(this.cur); } if (I.consume('cam')) this.turn(); if (I.consume('ride')) this.back(); if (I.consume('cancel')) this.cancel(); }

  // ---- every frame
  update(dt: number) {
    if (!this.on) { this.lawn.update(); this.hint(); return; } if (this.rage.on) { this.rage.update(dt); this.lawn.update(); return; } if (G.ui.blocking) this.modT = performance.now(); const P = G.player, t = this.t, n = this.npc, a = this.lawn.world(t, 0, 0, SEAT), b = this.lawn.world(t, 0, 0, -SEAT); P.p.copy(a); P.yaw = t.yaw + Math.PI; P.person.root.position.copy(a); P.person.root.rotation.set(0, P.yaw, 0); P.person.root.visible = this.view === 'side'; Object.assign(n, { x: b.x, y: t.y, z: b.z, yaw: t.yaw }); const l = P.light!; if (l.visible) { l.intensity = 3.4 * (1 + Math.sin(G.t * 2.3) * .02 + Math.sin(G.t * 5.1) * .015); this.lawn.world(t, -.5, TOP + .62, .42, l.position); this.lawn.world(t, .05, TOP, -.22, l.target.position); } n.p.root.position.copy(b); n.p.root.rotation.set(0, t.yaw, 0); n.p.setLod(0);
    this.pad(); this.hands(dt); const f = this.fall; if (f && (f.d -= dt) < 0) { if (!f.t) G.snd.chess('fall'); f.t += dt; const k = Math.min(1, f.t / .42); f.m.tip = f.s * (1.5 * k * k - (k === 1 && f.t < .75 ? Math.sin((f.t - .42) / .33 * Math.PI) * .12 : 0)); f.m.y = BT + Math.sin(k * 1.5) * .019; this.lawn.dirty = true; if (f.t > .8) this.fall = undefined; }
    if (G.t > this.chat && !this.end && !this.job) { this.chat = G.t + rnd(70, 140); this.say(pick(this.who.idle), 5); } if (this.redraw) this.paint(); this.sheet!.tick(dt); this.lawn.update();
  }
  private hint() { const P = G.player; if (this.told || !G.playing || G.game.scene || G.ui.blocking || Math.hypot(P.p.x - SPOTS[0].x, P.p.z - SPOTS[0].z) > 30) return; this.told = true; if (!G.s.stats.chessTold) { G.s.stats.chessTold = 1; G.ui.toast('Chess tables nearby', 'note', 'Chess on the Quad'); } }
  /** Runs the hand that is moving: reach, carry, and settle back. */
  private hands(dt: number) {
    const j = this.job; for (const h of [this.me, this.it]) if (!j || (h === this.it) !== j.it) h.w = Math.max(0, h.w - dt * 1.7);
    if (j) {
      const s = j.s[j.i]; j.t += dt * (j.it ? 1 : 1.75);
      if (!j.ph) { const d = j.i ? .4 : .8, k = ease(Math.min(1, j.t / d)), e = new V(s.m.x, s.m.y + GRAB[s.m.t], s.m.z); if (j.i) j.h.lerpVectors(j.a, e, k); else { (j.it ? this.it : this.me).w = Math.min(1, j.t / d); j.h.copy(e); j.h.y += (1 - k) * .06; } if (j.t >= d) { j.ph = 1; j.t = 0; j.a.set(s.m.x, s.m.y, s.m.z); G.snd.chess('lift'); } }
      else {
        const len = Math.hypot(s.x - j.a.x, s.z - j.a.z), u = Math.min(1, j.t / (.55 + len * 1.1)), k = ease(u), up = .035 + Math.min(.085, len * .3 + (s.off || s.tray ? .04 : 0)); s.m.x = lerp(j.a.x, s.x, k); s.m.z = lerp(j.a.z, s.z, k); s.m.y = lerp(j.a.y, s.y, k) + Math.pow(Math.sin(u * Math.PI), .8) * up;
        if (s.off && u > .68) { const o = ease((u - .68) / .32), c = this.lawn.spot(this.t, s.m.sq); if (!s.off.tip) { s.off.tip = 1e-4; G.snd.chess('knock'); } s.off.z = c.z + (j.it ? -1 : 1) * o * .035; s.off.y = c.y + o * .05; } this.lawn.dirty = true; j.h.set(s.m.x, s.m.y + GRAB[s.m.t], s.m.z);
        if (u >= 1) { s.m.y = s.y; if (s.off) s.off.tip = 0; G.snd.chess('place', s.tray ? .5 : 1, 0, s.m.t); j.a.copy(j.h); j.t = 0; j.ph = 0; if (++j.i >= j.s.length) { this.job = undefined; j.ok(); } }
      } this.grab.copy(j.h);
    }
    const at = this.lawn.world(this.t, this.grab.x, this.grab.y, this.grab.z); const shut = j?.ph ? 1 : 0; this.it.pose(at, shut, dt); this.me.pose(at, shut, dt);
  }
  /** Draws the marks on the board: last move, picked piece, where it can go, check. Shapes differ, so color is never the only sign. */
  private paint() {
    this.redraw = false; if (!this.hl) { const c = document.createElement('canvas'); c.width = c.height = 1024; this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8; this.hl = new THREE.Mesh(new THREE.PlaneGeometry(SQ * 8, SQ * 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); this.hl.renderOrder = 1; G.scene.add(this.hl); }
    const x = (this.tex!.image as HTMLCanvasElement).getContext('2d')!, g = this.g, at = (s: number) => { const p = this.lawn.spot(this.t, s); return [(p.x / SQ + 4) * 128, (p.z / SQ + 4) * 128]; }, box = (s: number, f: string) => { const [a, b] = at(s); x.fillStyle = f; x.fillRect(a - 63, b - 63, 126, 126); }, frame = (s: number, f: string, w: number) => { const [a, b] = at(s); x.strokeStyle = f; x.lineWidth = w; x.strokeRect(a - 62 + w / 2, b - 62 + w / 2, 124 - w, 124 - w); }, ring = (s: number, r: number, w: number, f: string) => { const [a, b] = at(s); x.beginPath(); x.arc(a, b, r, 0, 7); x.lineWidth = w; x.strokeStyle = f; x.stroke(); };
    x.clearRect(0, 0, 1024, 1024); const m = g.moves.at(-1); if (m) { box(from(m), '#e9b94a55'); box(to(m), '#e9b94a88'); } if (g.check && !this.end) { x.setLineDash([22, 12]); ring(g.kings[g.turn > 0 ? 0 : 1], 54, 10, '#c8321f'); x.setLineDash([]); }
    if (this.sel >= 0) { box(this.sel, '#2f9e5cd0'); frame(this.sel, '#e6ffee', 8); for (const q of this.legal) if (from(q) === this.sel) { const s = to(q); if (kind(q) === 1 || kind(q) === 3) { ring(s, 52, 17, '#0f3d24'); ring(s, 52, 9, '#58d68a'); } else { const [a, b] = at(s); x.beginPath(); x.arc(a, b, 23, 0, 7); x.fillStyle = '#2fb565'; x.fill(); ring(s, 23, 6, '#0f3d24'); } } }
    const h = this.cur >= 0 ? this.cur : this.own(this.hov) ? this.hov : -1; if (h >= 0) frame(h, this.cur >= 0 ? '#ffc94a' : '#ffffffa0', this.cur >= 0 ? 10 : 5); this.tex!.needsUpdate = true; this.hl.position.copy(this.lawn.world(this.t, 0, BT + .0006, 0)); this.hl.rotation.y = this.t.yaw; this.hl.visible = this.end !== 'resign';
  }
  /** Three still views with slow, soft moves between them. */
  camera(dt: number) {
    if (this.rage.on) { this.rage.camera(dt); return; }
    const c = G.cam, t = this.t, tall = innerWidth / innerHeight < 1.15, v = this.view, p = new V(), l = new V(), up = new V(0, 1, 0); let f = 46; this.vt += dt;
    if (v === 'seat') { this.lawn.world(t, 0, 1.72, .77, p); this.lawn.world(t, 0, TOP, -.2, l); f = tall ? 64 : 49; } else if (v === 'top') { this.lawn.world(t, 0, 1.72, .03, p); this.lawn.world(t, 0, TOP, 0, l); up.set(-Math.sin(t.yaw), 0, -Math.cos(t.yaw)); f = tall ? 56 : 40; } else { const a = 1.25 + Math.sin(this.vt * .05) * .5, d = tall ? 3.2 : 2.5; this.lawn.world(t, Math.sin(a) * d, 1.42, Math.cos(a) * d, p); this.lawn.world(t, 0, .88, 0, l); f = 40; }
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(p, l, up)), k = damp(2.6, dt); if (this.snap) { this.snap = false; this.cp.copy(p); this.cp.y += .3; this.cq.copy(q); this.fov = f + 5; } this.cp.lerp(p, k); this.cq.slerp(q, k); this.fov = lerp(this.fov, f, k); c.up.set(0, 1, 0); c.position.copy(this.cp); c.quaternion.copy(this.cq); if (Math.abs(c.fov - this.fov) > .005) { c.fov = this.fov; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  }
}
