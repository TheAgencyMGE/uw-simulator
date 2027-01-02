// Matching pictures and measurements for graphics work. In a page opened with ?mute&debug at 1920x1080, with
// `node tools/dev/loadart-sink.mjs FOLDER` running:  const g = await import('/tools/dev/gfx.js'); await g.start(); await g.shot('quad', 'before'); await g.measure('quad')
// Camera, hour and weather are fixed for every name, so pictures from two versions of the game line up.
const z = ms => new Promise(r => setTimeout(r, ms));
/** x, y above the ground, z of the camera; the same for what it looks at; field of view, hour, weather. */
export const V = {
  quad: { c: [-95, 1.9, 96], t: [-95, 2.6, 0], fov: 62, h: 14, w: 'clear' },
  redsq: { c: [-262, 2.1, 214], t: [-330, 9, 196], fov: 62, h: 14, w: 'clear' },
  fountain: { c: [-188, 2.2, 408], t: [-150, 1.5, 480], fov: 62, h: 14, w: 'clear' },
  dusk: { c: [-566, 1.9, -330], t: [-568, 4, -420], fov: 62, h: 19.3, w: 'clear' },
  lawn: { c: [-95, .75, 70], t: [-99, .1, 60], fov: 55, h: 15, w: 'clear' },
  trees: { c: [-200, 1.8, 330], t: [-232, 6, 360], fov: 62, h: 15, w: 'clear' },
  rain: { c: [-262, 2.1, 214], t: [-330, 9, 196], fov: 62, h: 14, w: 'rain' },
  night: { c: [-95, 1.9, 96], t: [-95, 2.6, 0], fov: 62, h: 22, w: 'clear' },
};
/** Places looked at while working. */
Object.assign(V, {
  wall: { c: [-130, 1.7, 30], t: [-122, 1, 12], fov: 62, h: 14, w: 'clear' }, bed: { c: [-207, 1.5, 338], t: [-212, .3, 343], fov: 55, h: 15, w: 'clear' }, wood: { c: [-60, 1.7, -60], t: [-75, .8, -75], fov: 62, h: 13, w: 'clear' },
  close: { c: [-95, .55, 70], t: [-96, 0, 68], fov: 55, h: 15, w: 'clear' }, walk: { c: [-566, 1.7, -340], t: [-563, 0, -346], fov: 62, h: 14, w: 'clear' },
});
export async function start(q = 'medium') {
  for (let i = 0; i < 160 && !(window.G?.playing && G.input?.enabled); i++) { if (i % 12 === 2) [...document.querySelectorAll('button')].find(b => /Play alone/.test(b.textContent) && b.offsetParent)?.click(); await z(200); }
  G.rag.slip.next = 1e9; G.thieves.next = 1e9; G.set.quality = q; G.set.view = q === 'low' ? 560 : q === 'medium' ? 900 : 1300; G.set.auto = false; G.set.scale = 1; dispatchEvent(new Event('uw-settings')); G.r.setPixelRatio(1); G.r.setSize(innerWidth, innerHeight, false); G.r.setAnimationLoop(null); const c = G.r.domElement; if (c.width !== 1920 || c.height !== 1080) console.warn('gfx: drawing at', c.width, c.height, 'and not 1920 by 1080'); return [G.playing, c.width, c.height];
}
let hold = null; export const free = () => { hold = null; };
export async function go(n) {
  const v = typeof n === 'string' ? V[n] : n, T = G.world.T, at = p => [p[0], T.at(p[0], p[2]) + p[1], p[2]]; if (!G.ss.__c) { G.ss.__c = G.ss.camera; G.ss.camera = function (dt) { if (!hold) return G.ss.__c.call(this, dt); const c = G.cam; c.fov = hold.fov; c.position.set(...at(hold.c)); c.lookAt(...at(hold.t)); c.updateProjectionMatrix(); c.updateMatrixWorld(); G.player.person.root.visible = false; }; }
  G.world.sky.set(v.w); G.s.weather = v.w; const P = G.player, k = Math.atan2(v.t[0] - v.c[0], v.t[2] - v.c[2]); if (G.veh.cur) G.veh.leave(true); G.s.hour = v.h; P.teleport(v.c[0], T.at(v.c[0], v.c[2]) + .2, v.c[2], k); hold = v; await D.pump(2500);
  for (let i = 0; i < 60 && G.world.stats().pending + G.world.stats().queue; i++) await D.pump(150); G.s.hour = v.h; G.world.sky.set(v.w); for (let i = 0; i < 6; i++) { G.world.sky.update(v.h, 5, P.p, G.cam.position); } G.crowd.fill(); await D.step(1.5); G.s.hour = v.h;
}
export async function save(name) { const c = G.r.domElement, b = await new Promise(f => { D.frame(performance.now()); c.toBlob(f, 'image/jpeg', .92); }); await fetch('http://127.0.0.1:5231/' + name + '.jpg', { method: 'POST', body: b }); return b.size; }
export async function shot(n, tag) { await go(n); return save(`${n}_${tag}`); }
/** One frame many times: whole frame with the card forced to finish, main thread part, the driver's own GPU timer, and what was drawn. 1% low is from the slowest hundredth. */
export async function measure(n, N = 90) {
  if (n) await go(n); const g = G.r.getContext(), e = g.getExtension('EXT_disjoint_timer_query_webgl2'), px = new Uint8Array(4), a = [], c = [], u = [];
  for (let i = 0; i < N + 8; i++) { const q = e && g.createQuery(); if (q) g.beginQuery(e.TIME_ELAPSED_EXT, q); const s = performance.now(); D.frame(s); const m = performance.now(); if (q) g.endQuery(e.TIME_ELAPSED_EXT); G.r.setRenderTarget(null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); const t = performance.now(); await new Promise(r => { const h = new MessageChannel(); h.port1.onmessage = r; h.port2.postMessage(0); }); if (i > 7) { a.push(t - s); c.push(m - s); if (q) { for (let k = 0; k < 40 && !g.getQueryParameter(q, g.QUERY_RESULT_AVAILABLE); k++) await z(0); if (!g.getParameter(e.GPU_DISJOINT_EXT)) u.push(g.getQueryParameter(q, g.QUERY_RESULT) / 1e6); } } if (q) g.deleteQuery(q); }
  const S = [...a].sort((x, y) => x - y), avg = L => L.reduce((x, y) => x + y, 0) / (L.length || 1), f = v => +v.toFixed(1); return { ms: f(avg(a)), p99: f(S[Math.min(N - 1, Math.floor(N * .99))]), med: f(S[N >> 1]), cpu: f([...c].sort((x, y) => x - y)[N >> 1]), gpu: f([...u].sort((x, y) => x - y)[u.length >> 1] ?? 0), calls: D.perf.calls, tris: D.perf.tris };
}
/** Megabytes of pictures on the graphics card, worked out from what the scene uses. */
export function texMB() { const s = new Set(); let b = 0; G.scene.traverse(o => { for (const m of [].concat(o.material ?? [])) for (const v of [...Object.values(m), ...Object.values(m.uniforms ?? {}).map(q => q?.value)]) if (v?.isTexture && !s.has(v)) { s.add(v); const i = v.image, p = G.r.properties.get(v); if (!p.__webglTexture || !i) continue; b += (i.width || 0) * (i.height || 0) * (i.depth || 1) * 4 * (v.generateMipmaps ? 1.33 : 1); } }); return { mb: Math.round(b / 1048576), n: s.size, all: G.r.info.memory.textures, geo: G.r.info.memory.geometries }; }
/** People side by side at Red Square, facing the camera: looks to try, one picture. */
let row = []; export async function people(looks, o = {}) {
  const { Person } = await import('/src/npc/chars.ts'); for (const p of row) { G.scene.remove(p.root); p.dispose(); } row = []; const gap = o.gap ?? .62, x0 = o.x ?? -262, z0 = o.z ?? 232, n = looks.length; await go({ c: [x0, o.y ?? 1.62, z0 + (o.d ?? 2.2)], t: [x0, o.ty ?? 1.55, z0], fov: o.fov ?? 40, h: o.h ?? 14, w: o.w ?? 'clear' });
  for (let i = 0; i < n; i++) { const p = await Person.make(looks[i]); p.root.position.set(x0 + (i - (n - 1) / 2) * gap, G.world.T.at(x0, z0), z0); p.root.rotation.y = o.yaw ?? .25; p.play('Idle_Loop', 0); G.scene.add(p.root); row.push(p); } for (let i = 0; i < 20; i++) for (const p of row) { p.setLod(o.lod ?? 0); p.update(1 / 30); } const was = G.ss.camera; G.ss.camera = function (dt) { was.call(this, dt); for (const p of row) { p.setLod(o.lod ?? 0); p.update(1 / 60); } }; await D.step(.3); G.ss.camera = was; return n;
}
export const clear = () => { for (const p of row) { G.scene.remove(p.root); p.dispose(); } row = []; };
/** Runs a long job without holding the console: job(async S => {...}), then await wait() until it answers. Shader and other errors come along. */
export function job(f) { if (!window.__e) { window.__e = []; const o = console.error; console.error = (...a) => { __e.push(a.map(String).join(' ').slice(0, 1500)); o(...a); }; } const S = window.ST = {}; (async () => { await f(S); S.done = 1; })().catch(e => { S.err = e.stack; }); return 'started'; }
export async function wait(s = 25) { for (let i = 0; i < s * 4 && !ST.done && !ST.err; i++) await z(250); return JSON.stringify([ST, __e.slice(0, 2)]); }
/** The same round for two versions of the game, to be run in turns: a laptop slows down as it warms up, so numbers taken an hour apart do not compare. */
export async function round(N = 30) {
  const M = window.M = {}, SH = ['f0', 'f1', 'm0', 'm1']; await start('medium'); for (const n of ['quad', 'redsq', 'fountain', 'dusk', 'trees', 'rain', 'night']) M[n] = await measure(n, N);
  await people(Array.from({ length: 24 }, (_, i) => ({ shape: SH[i % 4], outfit: i % 3, hair: i % 4, skin: i % 6 })), { d: 9, y: 1.7, ty: 1.4, gap: .5, fov: 62 }); M.people = await measure(null, N); clear();
  for (const q of ['low', 'high']) { await start(q); M[q] = await measure('quad', N); } return M;
}
