// What a browser may ask for, how often, and what happens then.
import { ACTS } from './pals.js';
import { cleanBeam, cleanMission } from './mission.js';
import { Bucket, cleanChat, cleanCode, cleanLook, cleanName, cleanPose, cleanState, cleanToken, isObj } from './validate.js';

export function registerSockets(io, lobby, cfg) {
  const perIp = new Map();
  io.use((s, next) => { const f = cfg.trustProxy && s.handshake.headers['x-forwarded-for'], ip = (typeof f === 'string' && f.split(',').at(-1 * (cfg.trustProxy === true ? 1 : cfg.trustProxy))?.trim()) || s.handshake.address, n = perIp.get(ip) ?? 0; if (n >= cfg.maxPerIp) return next(new Error('busy')); perIp.set(ip, n + 1); s.data.ip = ip; next(); });
  io.on('connection', s => {
    const B = { join: new Bucket(.5, 6), ask: new Bucket(2, 10), move: new Bucket(cfg.tickRate * 1.6, 40), pose: new Bucket(20, 40), chat: new Bucket(.7, 5), look: new Bucket(.3, 4), rtc: new Bucket(60, 240), vr: new Bucket(26, 60), race: new Bucket(1, 5), roy: new Bucket(5, 16), duel: new Bucket(8, 24), pal: new Bucket(2, 8), palp: new Bucket(12, 24), mis: new Bucket(10, 24), misb: new Bucket(12, 24) };
    /** Wraps a handler: rate limit, no exceptions out, and an answer when the browser asked for one. */
    const on = (ev, bucket, fn) => s.on(ev, (...a) => { const ack = typeof a.at(-1) === 'function' ? a.pop() : null; if (!B[bucket].take()) return ack?.({ ok: false, err: 'slow' }); try { const r = fn(a[0]); ack?.(r ?? { ok: true }); } catch (e) { console.error(ev, e); ack?.({ ok: false, err: 'server' }); } });
    const me = () => s.data.member, here = () => s.data.campus;

    on('servers', 'ask', () => ({ ok: true, list: lobby.list(), ...lobby.stats() }));
    on('ping2', 'ask', () => ({ ok: true, now: Date.now() }));
    on('join', 'join', d => {
      const o = isObj(d) ? d : {}, t = cleanToken(o.token), back = t && lobby.find(t); if (back && !o.make && (!o.code || cleanCode(o.code) === back.campus.code) && (o.code || (o.mode === 'royale') === (back.campus.mode === 'royale'))) { if (s.data.member && s.data.member !== back.member) lobby.leave(s); lobby.dequeue(s); const m = back.member; back.campus.seat(m, s); if (o.name) m.name = cleanName(o.name); if (o.look) m.look = cleanLook(o.look); back.campus.emit('look', { pid: m.pid, name: m.name, look: m.look }, s); return lobby.welcome(back.campus, back.member); }
      // A newcomer cannot get past the player limit by making a campus, using a code or starting a Royale.
      if (lobby.full && !me() && !back && (o.make || o.code || o.mode === 'royale')) return { ok: false, err: 'packed' };
      const name = cleanName(o.name), look = cleanLook(o.look); let c; if (o.make) { c = lobby.create(o.make === 'open'); if (!c) return { ok: false, err: 'max' }; } else if (o.code) { c = lobby.all.get(cleanCode(o.code)); if (!c) return { ok: false, err: 'none' }; if (c === here()) return lobby.welcome(c, me()); if (c.size >= c.cap) return { ok: false, err: 'full' }; } else if (o.mode === 'royale') { c = lobby.royale(); if (!c) return { ok: false, err: 'max' }; }
      if (me()) lobby.leave(s); lobby.dequeue(s); if (back) back.campus.remove(back.member); if (!c) { c = lobby.queue.length ? null : lobby.auto(); if (!c) return { ok: false, err: 'queue', pos: lobby.enqueue(s, name, look) }; } return lobby.welcome(c, c.add(s, name, look));
    });
    on('leave', 'join', () => { lobby.dequeue(s); lobby.leave(s); });
    on('m', 'move', b => { const m = me(), q = cleanState(b); if (!m || !q) return; if (!m.state || q.readFloatLE(0) !== m.state.readFloatLE(0) || q.readFloatLE(8) !== m.state.readFloatLE(8)) m.activeAt = Date.now(); m.state = q; m.fresh = true; });
    // Ragdolls, slips and cutscenes: the full pose goes to people close enough to see it, and is dropped when their line is busy.
    on('pz', 'pose', b => { const m = me(), q = cleanPose(b, Date.now()); if (!m || !q) return; const x = q.readFloatLE(8), z = q.readFloatLE(16); for (const o of here().members.values()) if (o !== m && o.socket && o.state && Math.hypot(o.state.readFloatLE(0) - x, o.state.readFloatLE(8) - z) < 150) o.socket.volatile.emit('pz', { from: m.pid, b: q }); });
    on('chat', 'chat', d => { const m = me(), t = cleanChat(d?.t); if (!m || !t) return; m.activeAt = Date.now(); here().emit('chat', { pid: m.pid, t }); });
    on('race', 'race', d => { const m = me(); if (!m) return; const c = here(); if (d?.op === 'join' ? c.race.join(m.pid, Date.now()) : d?.op === 'quit' && c.race.leave(m.pid)) c.sendRace(); });
    // UW Royale. The server keeps the score: solved stones, what each player holds, and the vault code.
    on('roy', 'roy', d => {
      const m = me(), c = here(), R = c?.roy; if (!m || !R || !isObj(d)) return { ok: false }; const now = Date.now();
      if (d.op === 'step') { if (R.step(m.pid, d.n)) c.sendRoy(); return { ok: true }; }
      if (d.op === 'claim') { const st = m.state; if (st && R.claim(m.pid, d.code, st.readFloatLE(0), st.readFloatLE(8), now)) { c.sendRoy(); return { ok: true }; } return { ok: false }; }
      if (d.op === 'box') { const k = R.box(m.pid, d.i, now); if (k) c.sendRoy(); return { ok: !!k, k }; }
      if (d.op === 'sab') { if (!R.use(m.pid, d.k)) return { ok: false }; const x = Number(d.x), z = Number(d.z); c.emit('sab', { from: m.pid, k: d.k, to: typeof d.to === 'string' && c.members.has(d.to) ? d.to : null, x: Number.isFinite(x) ? x : 0, z: Number.isFinite(z) ? z : 0, id: Math.floor(Math.random() * 1e9) }); c.sendRoy(); return { ok: true }; }
      return { ok: false };
    });
    // Challenges: chess and mog battles between two players. The server passes the messages on and keeps track of who is playing.
    on('duel', 'duel', d => { const m = me(), c = here(); if (!m || !c || !isObj(d)) return { ok: false }; return c.duels.handle(m, d); });
    // Bob and Husk: who they are with, small things anyone beside them can ask for, and where they are.
    on('pal', 'pal', d => {
      const m = me(), c = here(); if (!m || !c || !isObj(d)) return { ok: false }; const now = Date.now(), st = m.state;
      if (d.op === 'take') { if (!st || !c.pals.take(m.pid, st.readFloatLE(0), st.readFloatLE(8), now)) return { ok: false }; c.sendPals(); return { ok: true }; }
      if (d.op === 'drop') { if (c.pals.drop(m.pid, now)) c.sendPals(); return { ok: true }; }
      if (d.op === 'act' && ACTS.includes(d.a) && c.pals.lead !== null) { c.emit('pala', { from: m.pid, a: d.a }); return { ok: true }; }
      return { ok: false };
    });
    // Side missions. Positions come from the movement updates, so a browser cannot claim to stand somewhere else.
    on('mis', 'mis', d => { const m = me(), c = here(); if (!m || !c || c.roy || !isObj(d)) return { ok: false }; const st = m.state, q = cleanMission(d); m.activeAt = Date.now(); const ok = c.mis.op(m.pid, m.name, q, st ? [st.readFloatLE(0), st.readFloatLE(4), st.readFloatLE(8)] : null, Date.now()); if (ok) c.sendMis(); return { ok }; });
    on('misb', 'misb', d => { const m = me(), c = here(), b = cleanBeam(d); if (m && c && b !== undefined && c.mis.has(m.pid) === 'rainier') s.to(c.code).volatile.emit('misb', { from: m.pid, b }); });
    on('palp', 'palp', d => { const m = me(), c = here(); if (m && c?.pals.put(m.pid, d)) s.to(c.code).volatile.emit('palp', d); });
    on('look', 'look', d => { const m = me(); if (!m) return; m.look = cleanLook(d?.look); here().emit('look', { pid: m.pid, look: m.look }, s); });
    // Voice: closed by default. When disabled, reject signaling server-side so clients cannot start peer connections from the console.
    on('rtc', 'rtc', d => { if (!cfg.voiceEnabled) return { ok: false, err: 'voice-off' }; const m = me(), q = m && typeof d?.to === 'string' && here().members.get(d.to); if (q?.socket && isObj(d.d)) q.socket.emit('rtc', { from: m.pid, d: d.d }); });
    // Fallback when no direct line is possible: short sound chunks, forwarded and never stored. Skipped when the listener's line is already backed up.
    on('vr', 'vr', d => { if (!cfg.voiceEnabled) return { ok: false, err: 'voice-off' }; const m = me(); if (!m || !Array.isArray(d?.to) || d.to.length > 8 || !Buffer.isBuffer(d.b) || d.b.length > 4096) return; for (const p of new Set(d.to)) { const q = here().members.get(p); if (q?.socket && q !== m && q.socket.conn.writeBuffer.length < 24) q.socket.emit('vr', { from: m.pid, b: d.b }); } });
    s.on('disconnect', () => { const n = (perIp.get(s.data.ip) ?? 1) - 1; if (n > 0) perIp.set(s.data.ip, n); else perIp.delete(s.data.ip); lobby.dequeue(s); if (me() && here()) here().drop(me()); });
  });
}
