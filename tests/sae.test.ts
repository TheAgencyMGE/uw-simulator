import fs from 'fs';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { buildSae, SAE_CENTER, SAE_DJ, SAE_DJ_LIGHTS, SAE_ID, SAE_SURROUND_IDS } from '../src/world/sae';
import { Col } from '../src/world/geo';
import { CG, grp } from '../src/world/world';
import { REPLACED } from '../src/world/landmarks';
import { ZONE, inside } from '../src/world/bounds';
import { EDM_FAR, EDM_GAIN, EDM_NEAR, edmMix } from '../src/audio/edm';
import { Relief, Terrain, inPoly, type RegEntry, type WorldMeta } from '../src/world/types';
import { G } from '../src/core/ctx';
import { Person } from '../src/npc/chars';
import { Player } from '../src/player/player';

const ok = (c: boolean, m: string) => { if (!c) throw new Error(m); };

// Aligned SAE local frame (t = south, e = east; matches KC parcel azimuth +0.072° E of grid N).
const SAE_OX = -281.30, SAE_OZ = -404.05, SAE_YAW = -0.001257;
const SAE_UX = Math.sin(SAE_YAW), SAE_UZ = Math.cos(SAE_YAW), SAE_EX = SAE_UZ, SAE_EZ = -SAE_UX;
const saeToW = (t: number, e: number): [number, number] => [SAE_OX + SAE_UX * t + SAE_EX * e, SAE_OZ + SAE_UZ * t + SAE_EZ * e];
const saeToL = (x: number, z: number): [number, number] => [(x - SAE_OX) * SAE_UX + (z - SAE_OZ) * SAE_UZ, (x - SAE_OX) * SAE_EX + (z - SAE_OZ) * SAE_EZ];

function loadTerrain(): Terrain {
  const meta = JSON.parse(fs.readFileSync('public/data/world.json', 'utf8')) as WorldMeta;
  const tb = fs.readFileSync('public/data/terrain.bin');
  const ob = fs.readFileSync('public/data/outer.bin');
  const info = JSON.parse(fs.readFileSync('public/data/far.json', 'utf8'));
  const rb = fs.readFileSync('public/data/far.bin');
  const h = new Uint16Array(tb.buffer, tb.byteOffset, tb.byteLength / 2);
  const o = new Uint16Array(ob.buffer, ob.byteOffset, ob.byteLength / 2);
  const r16 = new Int16Array(rb.buffer, rb.byteOffset, rb.byteLength / 2);
  const rel = new Relief(info, Int32Array.from(r16, v => (v < -1000 ? v + 65536 : v)));
  return new Terrain(meta, h, o, rel);
}

export function saeReplacesChunkBuildingAndIsRegistered() {
  ok(REPLACED.includes(SAE_ID), 'SAE_ID missing from REPLACED');
  const reg = JSON.parse(fs.readFileSync('public/data/registry.json', 'utf8')) as RegEntry[];
  const ids = reg.map(r => r.i);
  ok(ids.every((id, i) => i === 0 || ids[i - 1] < id), 'registry.json must remain strictly sorted by i');
  const entry = reg.find(r => r.i === SAE_ID);
  ok(!!entry && entry.named && entry.name === 'Sigma Alpha Epsilon', 'missing named SAE registry entry');
  ok(entry!.aliases.includes('SAE') && entry!.ref === 'SAE', 'missing SAE alias/ref');
  ok(inside(entry!.x, entry!.z, ZONE) > 0, 'SAE center outside playable ZONE');
  const chunk = JSON.parse(fs.readFileSync('public/data/c/-3_-4.json', 'utf8'));
  const b = chunk.b.find((q: { i: number }) => q.i === SAE_ID);
  ok(!!b && b.s === 'house', 'chunk building 2359 must keep s=house so masks() preserves the front lawn');
  const main = entry!.entrances.find(e => e.main === 1);
  ok(!!main && !inPoly(main.x, main.z, b.p), 'main entrance should sit outside the footprint on the west approach');
  ok(main!.x < -281.5, 'main entrance should face west toward 17th Ave NE');
  ok(Math.hypot(main!.x - (-286.13), main!.z - (-385.5)) <= 0.05, `main entrance moved off aligned C-curve approach: (${main!.x}, ${main!.z})`);
  // Parking lots: no duplicate surface areas, north driveway marked sv='par' so no curb splits the lot
  const areaKeys = chunk.a.map((a: unknown) => JSON.stringify(a));
  ok(new Set(areaKeys).size === areaKeys.length, 'duplicate surface area polygons in -3_-4.json');
  const pLots = chunk.a.filter((a: { k: string; p: number[] }) => a.k === 'P' && a.p[0] > -290);
  ok(pLots.length >= 3, 'expected north side and east back asphalt parking polygons in -3_-4.json');
  const drive = chunk.r.find((r: { c: string; p: number[] }) => r.c === 'ser' && r.p.length === 4 && Math.abs(r.p[1] + 426.63) < 0.5 && r.p[2] < -270);
  ok(drive?.sv === 'par', 'north parking-lot driveway must set sv="par" to suppress interior curbs');
  const saeCars = chunk.v.filter(([x, z]: number[]) => x > -285 && x < -257 && z > -435 && z < -384);
  ok(saeCars.length >= 10, `expected parked-car stall entries in SAE lots, got ${saeCars.length}`);
  const chunkS = JSON.parse(fs.readFileSync('public/data/c/-3_-3.json', 'utf8'));
  const sKeys = chunkS.a.map((a: unknown) => JSON.stringify(a));
  ok(new Set(sKeys).size === sKeys.length, 'duplicate surface area polygons in -3_-3.json');
  const oldBrickWalk = chunk.a.some((a: { k: string; p: number[] }) => a.k === 'B' && a.p[0] > -292 && a.p[0] < -280);
  ok(!oldBrickWalk, 'front walkway mask should be concrete (C), not brick (B)');
  const cWalks = chunk.a.filter((a: { k: string; p: number[] }) => a.k === 'C' && a.p[0] > -292 && a.p[0] < -274);
  ok(cWalks.length >= 4, `expected courtyard, side walk, curved walk, and lower-step C masks, got ${cWalks.length}`);

  // East alley marked worn concrete (m=1) across all 4 adjacent chunks; no duplicate areas in -2_-4 / -2_-3
  const chunkE = JSON.parse(fs.readFileSync('public/data/c/-2_-4.json', 'utf8'));
  const chunkSE = JSON.parse(fs.readFileSync('public/data/c/-2_-3.json', 'utf8'));
  for (const [name, ck] of [['-2_-4', chunkE], ['-2_-3', chunkSE]] as const) {
    const ks = (ck.a ?? []).map((a: unknown) => JSON.stringify(a));
    ok(new Set(ks).size === ks.length, `duplicate surface area polygons in ${name}.json`);
  }
  for (const [name, ck] of [['-3_-4', chunk], ['-3_-3', chunkS], ['-2_-4', chunkE], ['-2_-3', chunkSE]] as const) {
    const alleys = (ck.r ?? []).filter((r: { c: string; sv?: string; p: number[] }) => r.c === 'ser' && r.sv === 'all' && Math.abs(r.p[0] + 255.1) < 1.0);
    ok(alleys.length > 0 && alleys.every((r: { m?: number }) => r.m === 1), `east alley in ${name}.json must set m=1`);
  }

  // Immediate neighbor metadata fixes
  const kd = chunk.b.find((q: { i: number }) => q.i === 2361);
  const fiji = chunk.b.find((q: { i: number }) => q.i === 2262);
  const sigChi = chunkE.b.find((q: { i: number }) => q.i === 2290);
  const lav = chunkE.b.find((q: { i: number }) => q.i === 4167);
  ok(kd?.s === 'house' && kd.f === 3 && kd.r?.t === 'g', 'expected Kappa Delta #2361 3-story gabled house');
  ok(fiji?.s === 'tudor' && fiji.r?.t === 'g', 'expected FIJI #2262 gabled tudor');
  ok(SAE_SURROUND_IDS.every(id => REPLACED.includes(id)), 'SAE_SURROUND_IDS missing from REPLACED');
  ok(sigChi?.s === 'house' && sigChi.r?.t === 'g', 'expected east neighbor #2290 gabled with s=house (suppresses 3.5 m C apron)');
  ok(lav?.s === 'panel', 'expected Lavender #4167 modern panel');

  // Key trees (SW & front-lawn Douglas firs are conifers; 4 Horse Chestnuts in 17th Ave NE east strip) & props
  const treesOf = (t: number[]) => Array.from({ length: t.length / 5 }, (_, i) => t.slice(i * 5, i * 5 + 5));
  const t34 = treesOf(chunk.t), t33 = treesOf(chunkS.t);
  ok(t33.some(([x, z, , k]) => Math.hypot(x + 286.2, z + 376.2) < 1 && k === 1), 'SW corner Douglas fir must be conifer (kind=1)');
  ok(t34.some(([x, z, , k]) => Math.hypot(x + 286.5, z + 398.5) < 1 && k === 1), 'front-lawn Douglas fir must be conifer (kind=1)');
  const stripTrees = t34.filter(([x, z, , k]) => x > -295.6 && x < -293.3 && z > -430 && z < -384 && k === 0);
  ok(stripTrees.length >= 4, `expected 4 Horse Chestnuts in 17th Ave NE east strip, got ${stripTrees.length}`);
  ok(chunkS.p.some((p: [string, number, number]) => p[0] === 'hydrant' && Math.hypot(p[1] + 294.5, p[2] + 375.5) < 1), 'missing SW hydrant');
  ok(chunkS.p.some((p: [string, number, number]) => p[0] === 'streetlamp' && Math.hypot(p[1] + 257.8, p[2] + 371.5) < 1), 'missing SE alley-mouth streetlamp');
}

export function saeGeometryAndCollidersAreValidAndInBounds() {
  const T = loadTerrain();
  const { g, col, extra } = buildSae(T);
  const out = g.out();
  ok(out.pos.length > 0 && out.idx.length > 0, 'empty architecture mesh');
  const nv = out.pos.length / 3;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  let southChimMaxY = -Infinity;
  for (let i = 0; i < out.pos.length; i += 3) {
    const x = out.pos[i] + g.ox, y = out.pos[i + 1], z = out.pos[i + 2] + g.oz;
    ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z), 'non-finite arch vertex');
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    const [lt, le] = saeToL(x, z);
    if (lt >= 23.0 && lt <= 24.5 && le >= 4.8 && le <= 6.7) southChimMaxY = Math.max(southChimMaxY, y);
  }
  for (let i = 0; i < out.nor.length; i++) ok(Number.isFinite(out.nor[i]), 'non-finite normal');
  for (let i = 0; i < out.idx.length; i++) ok(out.idx[i] < nv, 'arch index out of range');
  // Combined lot (SAE + east alley + neighbor #2290): west of 17th Ave NE, north of NE 45th St, south of #2361 north bend
  ok(minX > -291.6 && maxX < -218.0, `arch x bounds out of lot: [${minX.toFixed(2)}, ${maxX.toFixed(2)}]`);
  ok(minZ > -454.0 && maxZ < -370.0, `arch z bounds out of lot: [${minZ.toFixed(2)}, ${maxZ.toFixed(2)}]`);
  ok(minY < 70.0 && maxY > 86.5 && maxY < 90.5, `arch y bounds unexpected: [${minY.toFixed(2)}, ${maxY.toFixed(2)}]`);
  ok(southChimMaxY > 86.0 && southChimMaxY <= 87.2, `south chimney top (incl. pots) should be <= 87.2 m, got ${southChimMaxY.toFixed(2)}`);
  for (const [cx, cz] of [[minX, minZ], [minX, maxZ], [maxX, minZ], [maxX, maxZ]]) {
    ok(Math.hypot(cx - SAE_CENTER.x, cz - SAE_CENTER.z) <= SAE_CENTER.r, `arch corner (${cx.toFixed(1)}, ${cz.toFixed(1)}) exceeds culling radius`);
  }

  // Visual Door 100 recess floor must be sealed (no hole between e = 0.00 and door leaf at e = +0.43).
  {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(out.pos, 3));
    geo.setIndex(new THREE.BufferAttribute(out.idx, 1));
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.FrontSide }));
    mesh.position.set(g.ox, 0, g.oz);
    mesh.updateMatrixWorld(true);
    const [dx, dz] = saeToW(16.0, 0.25);
    const hits = new THREE.Raycaster(new THREE.Vector3(dx, 75.5, dz), new THREE.Vector3(0, -1, 0), 0, 3).intersectObject(mesh, false);
    ok(hits.length > 0 && Math.abs(hits[0].point.y - 74.28) < 0.05, `Door 100 recess visual floor missing/off: ${hits[0]?.point.y.toFixed(3) ?? 'NONE'}`);
    geo.dispose();
  }

  const cv = col.v.length / 3;
  ok(cv > 0 && col.i.length > 0 && col.i.length % 3 === 0, 'invalid collider trimesh');
  let colMinZ = Infinity;
  for (let i = 0; i < col.v.length; i++) {
    ok(Number.isFinite(col.v[i]), 'non-finite collider vertex');
    if (i % 3 === 2) colMinZ = Math.min(colMinZ, col.v[i]);
  }
  ok(colMinZ > -454.0, `collider north edge must stay south of -454.0, got ${colMinZ.toFixed(2)}`);
  for (let i = 0; i < col.i.length; i++) ok(col.i[i] < cv, 'collider index out of range');

  const names = new Set<string>();
  const lions = new Map<string, THREE.Object3D>();
  const tmp = new THREE.Vector3(), im = new THREE.Matrix4(), wm = new THREE.Matrix4();
  let maxExtraR = 0;
  for (const o of extra) {
    o.updateMatrixWorld(true);
    o.traverse(c => {
      if (c.name) names.add(c.name);
      if (c.name === 'sae_lion_north' || c.name === 'sae_lion_south') lions.set(c.name, c);
      const m = c as THREE.Mesh;
      if (m.isMesh) {
        const p = m.geometry.attributes.position;
        ok(!!p && p.count > 0, `empty extra mesh ${c.name}`);
        const inst = c as THREE.InstancedMesh;
        const nInst = inst.isInstancedMesh ? inst.count : 1;
        for (let k = 0; k < nInst; k++) {
          if (inst.isInstancedMesh) { inst.getMatrixAt(k, im); wm.multiplyMatrices(m.matrixWorld, im); }
          else wm.copy(m.matrixWorld);
          for (let i = 0; i < p.count; i++) {
            tmp.fromBufferAttribute(p, i).applyMatrix4(wm);
            ok(Number.isFinite(tmp.x) && Number.isFinite(tmp.y) && Number.isFinite(tmp.z), `non-finite vertex in ${c.name}`);
            maxExtraR = Math.max(maxExtraR, Math.hypot(tmp.x - SAE_CENTER.x, tmp.z - SAE_CENTER.z));
          }
        }
      }
    });
  }
  ok(maxExtraR <= SAE_CENTER.r, `extra mesh exceeds culling radius: ${maxExtraR.toFixed(2)} > ${SAE_CENTER.r}`);
  ok(names.has('sae_lion_north') && names.has('sae_lion_south'), 'missing twin seated gold lions');
  // Both lions (built facing local +z) must face ~45° SW flanking the diagonal upper front steps.
  for (const nm of ['sae_lion_north', 'sae_lion_south'] as const) {
    const fwd = new THREE.Vector3(0, 0, 1).transformDirection(lions.get(nm)!.matrixWorld);
    ok(
      Math.abs(fwd.x + Math.SQRT1_2) < 0.03 && Math.abs(fwd.z - Math.SQRT1_2) < 0.03 && Math.abs(fwd.y) < 0.01,
      `${nm} should face ~45° SW (-0.707, 0, +0.707), got (${fwd.x.toFixed(3)}, ${fwd.y.toFixed(3)}, ${fwd.z.toFixed(3)})`,
    );
  }
  ok(names.has('sae_parking_stripes'), 'missing parking stall stripes mesh');
  ok(SAE_DJ.y > T.at(SAE_DJ.x, SAE_DJ.z) + 5 && SAE_DJ.y < 79, `unexpected DJ deck height ${SAE_DJ.y}`);
  ok(SAE_DJ.z > -379.5 && SAE_DJ.z < -376.0 && Math.cos(SAE_DJ.yaw) > 0.99, 'DJ must stand on the south deck facing NE 45th St');
  ok(Math.abs(SAE_DJ.yaw - SAE_YAW) < 1e-4, `SAE_DJ.yaw ${SAE_DJ.yaw} does not match aligned frame ${SAE_YAW}`);
  ok(SAE_DJ_LIGHTS.length === 2 && SAE_DJ_LIGHTS.every(p => p.every(Number.isFinite)), 'invalid DJ light positions');
  ok(
    SAE_DJ_LIGHTS.every(p => Math.abs(p[1] - (SAE_DJ.y + 1.055)) < 0.01),
    `SAE_DJ_LIGHTS should sit at SAE_DJ.y + 1.055 (${(SAE_DJ.y + 1.055).toFixed(3)}), got ${SAE_DJ_LIGHTS.map(p => p[1].toFixed(3)).join(', ')}`,
  );
  return `${out.idx.length / 3} arch tris, ${col.i.length / 3} col tris`;
}

export function saeEdmProximityCurve() {
  const meta = JSON.parse(fs.readFileSync('public/data/world.json', 'utf8')) as WorldMeta;
  const wSign = meta.places.find(p => p.n === 'W');
  ok(!!wSign, 'missing W sign in world.json places');
  const dW = Math.hypot(wSign!.x - SAE_DJ.x, wSign!.z - SAE_DJ.z);
  const close = edmMix(0), near = edmMix(EDM_NEAR), mid = edmMix(35), atW = edmMix(dW), edge = edmMix(85), far = edmMix(EDM_FAR), beyond = edmMix(EDM_FAR + 40);
  ok(close.gain === 1 && near.gain === 1, 'expected full gain inside EDM_NEAR');
  ok(near.cutoff === 16000, 'expected full cutoff inside EDM_NEAR');
  ok(EDM_GAIN > 1.5 && EDM_FAR > dW + 25 && EDM_FAR < 170, `unexpected EDM_GAIN=${EDM_GAIN} or EDM_FAR=${EDM_FAR} vs W at ${dW.toFixed(1)} m`);
  ok(atW.gain >= 0.3 && atW.cutoff >= 1800, `EDM should be clearly audible at the W sign (${dW.toFixed(1)} m): gain=${atW.gain.toFixed(3)}, cutoff=${atW.cutoff.toFixed(0)}`);
  ok(near.gain > mid.gain && mid.gain > atW.gain && atW.gain > edge.gain && edge.gain > 0, 'gain must decrease smoothly with distance');
  ok(near.cutoff > mid.cutoff && mid.cutoff > atW.cutoff && atW.cutoff > edge.cutoff && edge.cutoff > 320, 'cutoff must drop smoothly with distance');
  ok(far.gain === 0 && beyond.gain === 0 && edmMix(NaN).gain === 0, 'expected silence at or beyond EDM_FAR');
}

/** Runs the real Player controller in a headless Rapier world and restores G and Person.make afterward. */
async function withPlayer(
  terrainAt: (x: number, z: number) => number,
  build: (phys: RAPIER.World) => void,
  fn: (ctx: {
    phys: RAPIER.World;
    player: Player;
    setDir: (ux: number, uz: number, sprint?: boolean) => void;
    step: (dt: number) => { real: number };
  }) => void,
) {
  const phys = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  build(phys);
  const gObj = G as unknown as Record<string, unknown>;
  const keys = ['R', 'phys', 'scene', 'world', 'input', 's', 'snd', 'game', 'ui', 't'];
  const saved = keys.map(k => [k, Object.prototype.hasOwnProperty.call(gObj, k), gObj[k]] as const);
  const origMake = Person.make;
  let axis = { x: 0, y: 0 }, sprint = false;
  try {
    Person.make = (async () => ({
      root: new THREE.Group(), play() {}, once() {}, update() {},
    })) as unknown as typeof Person.make;
    Object.assign(gObj, {
      R: RAPIER, phys, scene: new THREE.Scene(), t: 0,
      world: { T: { at: terrainAt }, meta: { lake: -100 }, ready: () => false, chunkOf: () => undefined },
      input: { axis: () => axis, held: (k: string) => sprint && k === 'sprint', consume: () => false },
      s: { x: 0, y: 0, z: 0, look: {}, stats: {} },
      snd: { foot() {}, ui() {} }, game: { flip() {} }, ui: { toast() {} },
    });
    const player = new Player();
    await player.init();
    const setDir = (ux: number, uz: number, run = true) => {
      const l = Math.hypot(ux, uz);
      if (l < 1e-6) { axis = { x: 0, y: 0 }; sprint = false; return; }
      axis = { x: 0, y: 1 }; sprint = run;
      player.cy = Math.atan2(-ux / l, -uz / l);
      player.yaw = Math.atan2(ux / l, uz / l);
    };
    const step = (dt: number) => {
      const n = Math.max(1, Math.min(4, Math.ceil(dt / (1 / 50))));
      phys.timestep = dt / n;
      for (let i = 0; i < n; i++) phys.step();
      const x0 = player.p.x, z0 = player.p.z;
      player.update(dt);
      return { real: Math.hypot(player.p.x - x0, player.p.z - z0) / dt };
    };
    fn({ phys, player, setDir, step });
  } finally {
    Person.make = origMake;
    for (const [k, had, v] of saved) { if (had) gObj[k] = v; else delete gObj[k]; }
    phys.free();
  }
}

export async function flatSlabSprintDoesNotFalseBump() {
  await RAPIER.init();
  const addCol = (phys: RAPIER.World, c: Col) =>
    phys.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(c.v), new Uint32Array(c.i)).setCollisionGroups(grp(CG.BUILD, 0xffff)));

  // 1. Dead-flat Col.box slab (at SAE-scale coords & yaw): 0 false bumps, 0 stalls, 100% grounded at 60 & 120 Hz.
  const ang = 0.028, ux = Math.sin(ang), uz = Math.cos(ang), ex = uz, ez = -ux;
  const ox = -280, oz = -410, sy = 73.52;
  let flatFrames = 0;
  await withPlayer(() => sy - 0.3, phys => {
    const c = new Col();
    c.box(ox, sy - 1.12, oz, 16, 1.12, 8, ux, uz);
    addCol(phys, c);
  }, ({ player, setDir, step }) => {
    for (const lat of [-2.4, -0.8, 0.8, 2.4]) for (const hz of [60, 120]) {
      const dt = 1 / hz;
      player.teleport(ox + ex * lat - ux * 6, sy, oz + ez * lat - uz * 6);
      setDir(0, 0); for (let i = 0; i < 4; i++) step(dt);
      setDir(ux, uz, true);
      player.v.set(ux * 6.6, -2, uz * 6.6);
      for (let i = 0; i < Math.ceil(11 / 6.6 / dt); i++) {
        const { real } = step(dt);
        flatFrames++;
        ok(player.ground, `lost ground on flat Col.box at ${hz}Hz lat=${lat} frame=${i}`);
        ok(!player.bump, `false bump on flat Col.box at ${hz}Hz lat=${lat} frame=${i} real=${real.toFixed(2)}`);
        ok(real > 5.0, `unexpected stall on flat Col.box at ${hz}Hz lat=${lat} frame=${i} real=${real.toFixed(2)}`);
      }
    }
  });

  // 2. Real vertical wall (inward-wound Col.box) & 0.54 m step (> 0.46 m autostep) still trigger bump.
  for (const [label, h] of [['vertical wall', 3.0], ['0.54m step', 0.54]] as const) {
    await withPlayer(() => -1, phys => {
      const c = new Col();
      c.box(0, -1, 0, 12, 1, 12);
      c.box(0, 0, 2, 6, h, 2); // near face at z = 1
      addCol(phys, c);
    }, ({ player, setDir, step }) => {
      player.teleport(0, 0, -1.5);
      setDir(0, 1, true);
      player.v.set(0, -2, 6.6);
      let bumped = false;
      for (let i = 0; i < 45; i++) { step(1 / 60); if (player.bump) { bumped = true; break; } }
      ok(bumped, `expected sprint into ${label} to set player.bump`);
    });
  }

  // 3. 45° ramp up & down stays 100% grounded with 0 bumps at 60 & 120 Hz.
  await withPlayer(() => -1, phys => {
    const c = new Col();
    c.quad([-3, 0, -5], [-3, 0, 0], [3, 0, 0], [3, 0, -5]);
    c.quad([-3, 0, 0], [-3, 4, 4], [3, 4, 4], [3, 0, 0]);
    c.quad([-3, 4, 4], [-3, 4, 9], [3, 4, 9], [3, 4, 4]);
    addCol(phys, c);
  }, ({ player, setDir, step }) => {
    for (const hz of [60, 120]) {
      const dt = 1 / hz;
      // Up
      player.teleport(0, 0, -2); setDir(0, 1, true); player.v.set(0, -2, 6.6);
      for (let i = 0; i < Math.ceil(4.5 / dt) && player.p.z < 6; i++) {
        step(dt);
        ok(player.ground, `lost ground climbing 45° ramp at ${hz}Hz z=${player.p.z.toFixed(2)}`);
        ok(!player.bump, `false bump climbing 45° ramp at ${hz}Hz z=${player.p.z.toFixed(2)}`);
      }
      ok(player.p.z >= 6 && player.p.y > 3.9, `failed to climb 45° ramp at ${hz}Hz: z=${player.p.z.toFixed(2)} y=${player.p.y.toFixed(2)}`);
      // Down
      player.teleport(0, 4, 6); setDir(0, -1, true); player.v.set(0, -2, -6.6);
      for (let i = 0; i < Math.ceil(2.5 / dt) && player.p.z > -2; i++) {
        step(dt);
        ok(player.ground, `lost ground descending 45° ramp at ${hz}Hz z=${player.p.z.toFixed(2)}`);
        ok(!player.bump, `false bump descending 45° ramp at ${hz}Hz z=${player.p.z.toFixed(2)}`);
      }
      ok(player.p.z <= -2 && player.p.y < 0.2, `failed to descend 45° ramp at ${hz}Hz: z=${player.p.z.toFixed(2)} y=${player.p.y.toFixed(2)}`);
    }
  });

  // 4. Walking off a 1.5 m ledge goes airborne and lands without a false bump.
  await withPlayer(() => -1, phys => {
    const c = new Col();
    c.box(0, 0.5, -3, 6, 1.0, 6); // top y = 1.5, z = -6..0
    c.box(0, -1, 4, 8, 1.0, 12); // top y = 0.0
    addCol(phys, c);
  }, ({ player, setDir, step }) => {
    player.teleport(0, 1.5, -2); setDir(0, 1, true); player.v.set(0, -2, 6.6);
    let sawAir = false, landed = false;
    for (let i = 0; i < 90; i++) {
      step(1 / 60);
      ok(!player.bump, `false bump stepping off ledge at z=${player.p.z.toFixed(2)}`);
      if (!player.ground) sawAir = true;
      else if (sawAir && player.p.y < 0.2) { landed = true; break; }
    }
    ok(sawAir && landed, `expected airborne drop and landing off 1.5m ledge (sawAir=${sawAir}, landed=${landed}, y=${player.p.y.toFixed(2)})`);
  });

  // 5. Mid-frame sprint landings onto a dead-flat cuboid (where fallV = v.y < 0) never trigger bump.
  let landings = 0, landingStalls = 0;
  await withPlayer(() => sy - 0.3, phys => {
    phys.createCollider(RAPIER.ColliderDesc.cuboid(20, 0.5, 40).setTranslation(ox, sy - 0.5, oz).setCollisionGroups(grp(CG.BUILD, 0xffff)));
  }, ({ player, setDir, step }) => {
    for (let j = 0; j < 360; j++) {
      const dt = [1 / 30, 1 / 60, 1 / 120][j % 3];
      const vy = -(0.5 + (j % 11) * 0.6);
      const gap = 0.02 + (-vy * dt) * ((j * 0.37) % 0.9);
      const x = ox + ((j * 0.73) % 10) - 5, z = oz + ((j * 1.19) % 20) - 10;
      player.teleport(x, sy + gap - 0.03, z);
      player.ground = false;
      setDir(ux, uz, true);
      player.v.set(ux * 6.6, vy + 16.5 * dt, uz * 6.6);
      const { real } = step(dt);
      if (player.ground) {
        landings++;
        if (real < 6.6 * 0.18) landingStalls++;
        ok(!player.bump, `false bump on sprint landing j=${j} vy=${vy.toFixed(2)}`);
      }
    }
  });
  ok(landings >= 300, `expected >=300 landing samples, got ${landings}`);

  // 6. Real SAE courtyard patio (buildSae(T).col + terrain.bin) at 60 & 120 Hz.
  const T = loadTerrain();
  const { col } = buildSae(T);
  await withPlayer((x, z) => T.at(x, z), phys => { addCol(phys, col); }, ({ player, setDir, step }) => {
    for (const e of [1.0, 4.2]) for (const hz of [60, 120]) {
      const dt = 1 / hz, [sx, sz] = saeToW(-13.5, e);
      player.teleport(sx, 73.56, sz);
      setDir(0, 0); for (let i = 0; i < 4; i++) step(dt);
      setDir(SAE_UX, SAE_UZ, true);
      player.v.set(SAE_UX * 6.6, -2, SAE_UZ * 6.6);
      for (let i = 0; i < Math.ceil(7.0 / 6.6 / dt); i++) {
        const { real } = step(dt);
        ok(player.ground, `lost ground in SAE courtyard e=${e} ${hz}Hz frame=${i}`);
        ok(!player.bump, `false bump in SAE courtyard e=${e} ${hz}Hz frame=${i} real=${real.toFixed(2)}`);
      }
    }
  });

  return `${flatFrames} flat frames, ${landings} landings (${landingStalls} stalls gated), 0 false bumps`;
}

export async function saeAlignedCollidersMatchSpec() {
  await RAPIER.init();
  const T = loadTerrain();
  const { col } = buildSae(T);
  const phys = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  try {
    phys.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(col.v), new Uint32Array(col.i)).setCollisionGroups(grp(CG.BUILD, 0xffff)));
    phys.step();
    const rayY = (t: number, e: number, y0: number, dy: 1 | -1, maxD = 12): number | null => {
      const [x, z] = saeToW(t, e);
      const hit = phys.castRay(new RAPIER.Ray({ x, y: y0, z }, { x: 0, y: dy, z: 0 }), maxD, false);
      return hit ? y0 + dy * hit.timeOfImpact : null;
    };
    const expectY = (label: string, t: number, e: number, y0: number, dy: 1 | -1, want: number, tol = 0.05) => {
      const got = rayY(t, e, y0, dy);
      ok(got !== null && Math.abs(got - want) <= tol, `${label}: expected y=${want.toFixed(2)}±${tol}, got ${got === null ? 'NONE' : got.toFixed(3)}`);
    };

    // 1968 F1 overhang open past e = 7.5 (E_REC = 8.85), floor 73.56, soffit 76.00.
    expectY('1968 overhang floor', -9.0, 7.5, 74.8, -1, 73.56);
    expectY('1968 overhang ceiling', -9.0, 7.5, 74.8, 1, 76.00);
    {
      const [ox, oz] = saeToW(-9.0, 5.0);
      const hit = phys.castRay(new RAPIER.Ray({ x: ox, y: 74.8, z: oz }, { x: SAE_EX, y: 0, z: SAE_EZ }), 6.0, false);
      const hitE = hit ? 5.0 + hit.timeOfImpact : Infinity;
      ok(hitE > 7.5 && Math.abs(hitE - 8.85) < 0.15, `1968 F1 recessed west wall should sit at e≈8.85 (>7.5), hit e=${hitE.toFixed(3)}`);
    }

    // Breezeway, raised west terrace, and sealed Door 100 recess floor.
    expectY('breezeway floor', 1.0, 11.2, 74.8, -1, 73.92);
    expectY('breezeway ceiling', 1.0, 11.2, 74.8, 1, 76.00);
    expectY('raised west terrace', 8.0, -2.0, 75.5, -1, 74.10);
    expectY('Door 100 recess floor', 16.0, 0.25, 75.5, -1, 74.28);

    // South chimney collider top (cap 86.75, well below old 88.90/89.15).
    const chimY = rayY(23.68, 5.75, 95, -1, 20);
    ok(chimY !== null && chimY > 86.0 && chimY <= 87.2, `south chimney collider top should be <= 87.2 m, got ${chimY === null ? 'NONE' : chimY.toFixed(3)}`);
  } finally {
    phys.free();
  }
}

export async function saeSurroundingsAreValidAndLevel() {
  await RAPIER.init();
  const T = loadTerrain();
  const sae = buildSae(T);
  const out = sae.g.out();
  ok(out.pos.length > 0 && out.idx.length > 0 && out.idx.length % 3 === 0, 'sae: empty/invalid arch mesh');

  const names = new Set<string>();
  for (const o of sae.extra) {
    o.traverse(ch => { if (ch.name) names.add(ch.name); });
  }
  ok(!names.has('sigma_chi_plaque'), 'sigma_chi_plaque must be removed');
  for (const req of ['sae_alley_extra', 'sae_alley_slab', 'sae_alley_lids', 'sc_parking_stripes', 'sigma_chi_extra', 'sigma_chi_kit']) {
    ok(names.has(req), `missing merged extra mesh/group ${req}`);
  }

  const chunkE = JSON.parse(fs.readFileSync('public/data/c/-2_-4.json', 'utf8'));
  const scCars = (chunkE.v ?? []).filter(([x, z]: number[]) => x >= -253 && x <= -223 && z >= -423 && z <= -409);
  ok(scCars.length >= 5, `expected >= 5 v[] slots in north parking lot, got ${scCars.length}`);

  const phys = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  try {
    phys.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(sae.col.v), new Uint32Array(sae.col.i)).setCollisionGroups(grp(CG.BUILD, 0xffff)));
    phys.step();
    const rayDown = (t: number, e: number, y0 = 76.0, maxD = 10): number | null => {
      const [x, z] = saeToW(t, e);
      const hit = phys.castRay(new RAPIER.Ray({ x, y: y0, z }, { x: 0, y: -1, z: 0 }), maxD, false);
      return hit ? y0 - hit.timeOfImpact : null;
    };

    const nwRidge = rayDown(-2.4, 31.5, 95.0, 30);
    ok(nwRidge !== null && Math.abs(nwRidge - 83.100) < 0.05, `#2290 NW ridge probe expected 83.100, got ${nwRidge === null ? 'NONE' : nwRidge.toFixed(3)}`);

    for (const t of [-5.5, 0, 8]) {
      const yW = rayDown(t, 24.5), yE = rayDown(t, 27.8), yWall = rayDown(t, 28.43);
      ok(yW !== null && yE !== null && yWall !== null, `alley raycast miss at t=${t}: yW=${yW} yE=${yE} yWall=${yWall}`);
      const ew = Math.abs(yW! - yE!);
      ok(ew < 0.12, `alley not level E-W at t=${t}: y(24.5)=${yW!.toFixed(3)} y(27.8)=${yE!.toFixed(3)} (|dy|=${ew.toFixed(3)} >= 0.12)`);
      const wh = yWall! - yE!;
      ok(wh >= 0.40 && wh <= 0.80, `retaining wall height at t=${t} out of [0.40, 0.80]: yWall=${yWall!.toFixed(3)} yE=${yE!.toFixed(3)} (h=${wh.toFixed(3)})`);
    }
  } finally {
    phys.free();
  }

  return `${out.idx.length / 3} arch tris, ${sae.col.i.length / 3} col tris, ${scCars.length} lot stalls`;
}
