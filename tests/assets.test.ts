import * as THREE from 'three';
import { gltf, loadModel, loadBaked, loaded, baked } from '../src/core/assets';
const ok = (c: boolean, m: string) => { if (!c) throw new Error(m); };
type Load = typeof gltf.loadAsync;
/** Swaps the model loader for one that fails its first `bad` requests and then succeeds, as a dropped connection would. Counts requests per file. */
async function flaky(bad: number, scene: () => THREE.Object3D, run: (calls: (url?: string) => number) => Promise<void>) {
  const real = gltf.loadAsync, seen = new Map<string, number>();
  gltf.loadAsync = (async (url: string) => { const n = seen.get(url) ?? 0; seen.set(url, n + 1); if (n < bad) throw new Error('network down'); return { scene: scene() }; }) as unknown as Load;
  try { await run(url => url ? seen.get(url) ?? 0 : [...seen.values()].reduce((a, b) => a + b, 0)); } finally { gltf.loadAsync = real; }
}
const fails = async (p: Promise<unknown>) => { try { await p; return false; } catch { return true; } };
const empty = () => new THREE.Scene();
/** A box standing in for a baked model: position, normal, uv, the paint mask in its colors, and an atlas. */
function bakedBox() { const g = new THREE.BoxGeometry(1, 1, 2); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 4), 4)); const s = new THREE.Scene(); s.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: new THREE.Texture() }))); return s; }

export async function failedModelLoadIsTriedAgain() {
  await flaky(1, empty, async calls => {
    const a = loadModel('t_model'), b = loadModel('t_model');
    ok(a === b, 'callers asking together should share one request');
    ok(await fails(a) && await fails(b), 'the first load should fail');
    ok(calls() === 1, `loader called ${calls()} times for one request`);
    ok(!loaded.has('t_model'), 'a failed model should not be listed as loaded');
    const m = await loadModel('t_model');
    ok(calls() === 2 && m.name === 't_model' && loaded.get('t_model') === m, 'a later call should load again after a failure');
    ok(await loadModel('t_model') === m && calls() === 2, 'a loaded model should stay cached');
  });
}
export async function failedBakedLoadIsTriedAgain() {
  await flaky(1, bakedBox, async calls => {
    const a = loadBaked('t_baked'), b = loadBaked('t_baked');
    ok(a === b, 'callers asking together should share one request');
    ok(await fails(a) && await fails(b) && calls() === 1, 'the first load should fail once for both callers');
    ok(!baked.has('t_baked'), 'a failed model should not be listed as baked');
    const m = await loadBaked('t_baked');
    ok(calls() === 2 && m.name === 't_baked' && Math.abs(m.size.z - 2) < 1e-6 && baked.get('t_baked') === m, 'a later call should load again after a failure');
    ok(await loadBaked('t_baked') === m && calls() === 2, 'a loaded model should stay cached');
  });
}
export async function eachRetryIsOneRequest() {
  await flaky(2, empty, async calls => {
    ok(await fails(loadModel('t_twice')) && calls() === 1, 'first attempt');
    const a = loadModel('t_twice'), b = loadModel('t_twice');
    ok(a === b && await fails(a) && calls() === 2, 'callers retrying together should share one request');
    ok((await loadModel('t_twice')).name === 't_twice' && calls() === 3, 'the third attempt should succeed');
  });
}
export async function oneFailureLeavesOtherModelsAlone() {
  await flaky(0, empty, async () => { await loadModel('t_good'); });
  await flaky(1, empty, async calls => {
    const good = await loadModel('t_good');
    ok(calls() === 0, 'a model that already loaded should not be requested again');
    ok(await fails(loadModel('t_bad')), 'the other model should fail');
    ok(await loadModel('t_good') === good && calls('assets/models/t_good.glb') === 0, 'the failure should not touch the loaded model');
  });
}
export async function aFileThatFailsToProcessIsTriedAgain() {
  // An empty scene has no mesh, so baking it throws after the download: a broken or cut-off file.
  let scene = empty; await flaky(0, () => scene(), async calls => {
    ok(await fails(loadBaked('t_broken')) && calls() === 1, 'a file that cannot be baked should fail');
    scene = bakedBox; const m = await loadBaked('t_broken');
    ok(calls() === 2 && m.name === 't_broken', 'a later call should fetch it again');
  });
}
