/**
 * Floor 1920x1080 300-Frame WebGL2 3D Vertical Slice Benchmark Harness.
 * Uses the EXACT same seed (202607), 440x440 world, 10 Empires, 100 buildings,
 * and 800 fighting units as v2.8.0's ?audit=floor for a 100% apples-to-apples comparison!
 */
import * as THREE from '../vendor/three.module.min.js';
import { Terrain3D, sampleWorldHeight } from './terrain3d.js';
import { Flora3D } from './flora3d.js';
import { Entities3D } from './entities3d.js';

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p));
  return sorted[idx];
}

function summarize(arr) {
  const s = arr.slice().sort((a, b) => a - b);
  let sum = 0;
  for (let i = 0; i < s.length; i++) sum += s[i];
  return {
    avg: +(sum / (s.length || 1)).toFixed(2),
    p50: +percentile(s, 0.5).toFixed(2),
    p95: +percentile(s, 0.95).toFixed(2),
    p99: +percentile(s, 0.99).toFixed(2),
  };
}

function make10PlayerConfig(mapType) {
  const { SOCIETIES, PLAYER_COLORS } = window.AOE_DATA;
  const players = SOCIETIES.slice(0, 10).map((soc, idx) => ({
    slot: idx + 1,
    name: idx === 0 ? 'Player 1' : soc.name,
    control: idx === 0 ? 'human' : 'ai',
    team: (idx % 2) + 1,
    society: { id: soc.id, name: soc.name, perk: soc.perk || '' },
    wasRandom: false,
    color: { ...PLAYER_COLORS[idx % PLAYER_COLORS.length] },
  }));
  return {
    playerCount: 10,
    worldSize: 'big',
    aiDifficulty: 'medium',
    mapType,
    teamMode: true,
    players,
  };
}

function flattenPatch(world, cx, cy, halfW, halfH) {
  const { TERRAIN } = window.AOE_WORLD_GEN;
  for (let y = Math.max(2, Math.floor(cy - halfH)); y <= Math.min(world.height - 3, Math.ceil(cy + halfH)); y++) {
    for (let x = Math.max(2, Math.floor(cx - halfW)); x <= Math.min(world.width - 3, Math.ceil(cx + halfW)); x++) {
      const idx = y * world.width + x;
      world.terrain[idx] = TERRAIN.LAND;
      world.elevation[idx] = 2;
      world.trees[idx] = 0;
      world.bushes[idx] = 0;
      world.explored[idx] = 1;
    }
  }
}

function populateExactFloorBattle(world, sim, keepForest) {
  const SIM = window.AOE_GAME_SIM;
  const { BUILDINGS, UNIT_TYPES } = window.AOE_DATA;
  const p1Base = SIM.getOwnedBuildings(sim, 1, 'base')[0];
  const cx = p1Base ? p1Base.x : 220;
  const cy = p1Base ? p1Base.y : 220;

  if (!keepForest) {
    flattenPatch(world, cx, cy, 34, 24);
  } else {
    for (let y = Math.max(0, Math.floor(cy - 36)); y <= Math.min(world.height - 1, Math.ceil(cy + 36)); y++) {
      for (let x = Math.max(0, Math.floor(cx - 46)); x <= Math.min(world.width - 1, Math.ceil(cx + 46)); x++) {
        world.explored[y * world.width + x] = 1;
      }
    }
  }

  sim._auditNoGameOver = true;
  sim.buildings = [];
  sim.units = [];
  sim.projectiles = [];
  sim.floatingTexts = [];
  sim.ai = null;

  const allBTypes = BUILDINGS.map((b) => b.id);
  const allUTypes = ['villager', 'miner', 'melee', 'archer', 'cavalry', 'knight', 'chariot', 'spartan', 'elephant_rider', 'priest'];

  let bid = 1;
  for (let i = 0; i < 100; i++) {
    const slot = (i % 10) + 1;
    const bType = i < 10 ? 'base' : allBTypes[i % allBTypes.length];
    const def = SIM.getBuildingDef(bType);
    const col = i % 10;
    const row = Math.floor(i / 10);
    const bx = i < 50 ? cx - 23 + col * 5.0 : 40 + col * 36;
    const by = i < 50 ? cy - 16 + Math.floor(i / 10) * 7.8 : 40 + (row - 5) * 72;
    const hpRatio = i % 7 === 0 ? 0.25 : i % 5 === 0 ? 0.5 : 1.0;
    sim.buildings.push({
      id: `fb${bid++}`,
      type: bType,
      ownerSlot: slot,
      x: Math.max(6, Math.min(world.width - 6, bx)),
      y: Math.max(6, Math.min(world.height - 6, by)),
      radius: def.radius,
      hp: Math.round(def.maxHp * hpRatio),
      maxHp: def.maxHp,
      spawnQueue: bType === 'base' ? 1 : 0,
      spawnTimer: 2.2,
      attackCooldownTimer: 0,
      facing: slot % 2 === 0 ? -1 : 1,
    });
  }

  let uid = 1;
  for (let i = 0; i < 800; i++) {
    const slot = (i % 10) + 1;
    const uType = allUTypes[i % allUTypes.length];
    const def = UNIT_TYPES[uType];
    const inView = i < 420;
    const angle = (i * 2.399963) % (Math.PI * 2);
    const rad = inView ? 2.5 + Math.sqrt((i % 420) / 420) * 24 : 36 + ((i * 17) % 165);
    const ux = Math.max(5, Math.min(world.width - 5, cx + Math.cos(angle) * rad));
    const uy = Math.max(5, Math.min(world.height - 5, cy + Math.sin(angle) * rad));
    sim.units.push({
      id: `fu${uid++}`,
      label: def.name,
      type: uType,
      ownerSlot: slot,
      x: ux,
      y: uy,
      lastTileX: Math.floor(ux),
      lastTileY: Math.floor(uy),
      facing: slot % 2 === 1 ? 1 : -1,
      hp: def.maxHp,
      maxHp: def.maxHp,
      popCost: def.popCost,
      assignedTask: null,
      state: 'moving',
      targetTile: null,
      targetBuildingId: null,
      targetGoldMineId: null,
      workTimer: 0,
      gatherTimer: 0,
      trainTimer: 0,
      trainDuration: 0,
      trainIronPaid: 0,
      trainGoldPaid: 0,
      carrying: null,
      paused: false,
      moveDest: {
        x: Math.max(6, Math.min(world.width - 6, cx + Math.cos(angle + Math.PI) * (inView ? 13 : 42))),
        y: Math.max(6, Math.min(world.height - 6, cy + Math.sin(angle + Math.PI) * (inView ? 11 : 42))),
      },
      moveMode: 'go',
      attackTargetUnitId: null,
      attackTargetBuildingId: null,
      attackCooldownTimer: (i % 10) * 0.1,
      attackAnimTimer: 0,
      hitFlashTimer: 0,
      walkPhase: (i * 0.7) % (Math.PI * 2),
      isMountedArcher: uType === 'archer' && slot === 9,
      undead: false,
      undeadTimer: 0,
      undeadExpired: false,
      phalanxActive: uType === 'spartan',
      priestMarks: {},
    });
  }

  return { cx, cy };
}

async function runScenario3D(label, mapType, keepForest, renderer, canvas, keepScreen) {
  const cfg = make10PlayerConfig(mapType);
  const world = window.AOE_WORLD_GEN.generateWorld(cfg, 202607);
  const sim = window.AOE_GAME_SIM.createSimulation(world, cfg);
  const { cx, cy: cz } = populateExactFloorBattle(world, sim, keepForest);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x88b4d8);
  scene.fog = new THREE.FogExp2(0x9ab8cc, 0.0048);

  const w = window.innerWidth;
  const h = window.innerHeight;
  const camera = new THREE.PerspectiveCamera(42, w / h, 0.5, 240);
  const cy = sampleWorldHeight(world, cx, cz);

  // Classic 45-degree RTS camera covering ~65x38 tiles at 1920x1080
  const camOffset = new THREE.Vector3(0, 34, 32);
  camera.position.set(cx + camOffset.x, cy + camOffset.y, cz + camOffset.z);
  camera.lookAt(cx, cy, cz);

  const hemi = new THREE.HemisphereLight(0xe5f4ff, 0x4b5c36, 0.85);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff4d6, 1.55);
  sun.position.set(cx - 28, cy + 44, cz - 24);
  sun.target.position.set(cx, cy, cz);
  sun.castShadow = true;
  const shadowHalf = 40;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -shadowHalf;
  sun.shadow.camera.right = shadowHalf;
  sun.shadow.camera.top = shadowHalf;
  sun.shadow.camera.bottom = -shadowHalf;
  sun.shadow.camera.near = 5;
  sun.shadow.camera.far = 130;
  sun.shadow.bias = -0.0006;
  scene.add(sun);
  scene.add(sun.target);

  const buildT0 = performance.now();
  const terrain3d = new Terrain3D(scene, world);
  const flora3d = new Flora3D(scene, world, 'medium');
  const entities3d = new Entities3D(scene, world);
  const buildMs = +(performance.now() - buildT0).toFixed(1);

  const workArr = [];
  const simArr = [];
  const syncArr = [];
  const renderArr = [];
  const rafArr = [];
  let drawCallsSum = 0;
  let trianglesSum = 0;

  // Warmup 30 frames (compile shaders, populate shadow maps & caches)
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => requestAnimationFrame(r));
    window.AOE_GAME_SIM.update(sim, 0.016);
    flora3d.update(i * 0.016, cx, cz);
    entities3d.sync(sim, i * 0.016, { focusX: cx, focusZ: cz, cullRadius: 68, fogEnabled: false, camYaw: 0 });
    renderer.render(scene, camera);
  }

  const heapStartMB = performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(2) : 0;
  let lastRaf = performance.now();
  let tSec = 0;
  const TOTAL_FRAMES = 300;

  for (let f = 0; f < TOTAL_FRAMES; f++) {
    await new Promise((r) => requestAnimationFrame(r));
    const now = performance.now();
    rafArr.push(now - lastRaf);
    lastRaf = now;
    tSec += 0.016;

    const w0 = performance.now();

    const s0 = performance.now();
    window.AOE_GAME_SIM.update(sim, 0.016);
    const s1 = performance.now();

    terrain3d.update(tSec);
    flora3d.update(tSec, cx, cz);
    entities3d.sync(sim, tSec, { focusX: cx, focusZ: cz, cullRadius: 68, fogEnabled: false, camYaw: 0 });
    const s2 = performance.now();

    renderer.render(scene, camera);
    const s3 = performance.now();

    simArr.push(s1 - s0);
    syncArr.push(s2 - s1);
    renderArr.push(s3 - s2);
    workArr.push(s3 - w0);

    drawCallsSum += renderer.info.render.calls;
    trianglesSum += renderer.info.render.triangles;
  }

  const heapEndMB = performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(2) : 0;
  const over16 = workArr.filter((v) => v > 16.6).length;
  const over33 = workArr.filter((v) => v > 33.3).length;

  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpuRenderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);

  const result = {
    label,
    mapType,
    buildMs,
    unitsEnd: sim.units.length,
    buildings: sim.buildings.length,
    treeClusters: flora3d.treeClusters.length,
    canvasPx: `${canvas.width}x${canvas.height}`,
    dpr: renderer.getPixelRatio(),
    gpuRenderer,
    work: summarize(workArr),
    simMs: summarize(simArr),
    syncInstancesMs: summarize(syncArr),
    render3dMs: summarize(renderArr),
    raf: summarize(rafArr),
    workOver16Pct: +((over16 / TOTAL_FRAMES) * 100).toFixed(1),
    workOver33Pct: +((over33 / TOTAL_FRAMES) * 100).toFixed(1),
    avgDrawCalls: +(drawCallsSum / TOTAL_FRAMES).toFixed(1),
    avgTriangles: Math.round(trianglesSum / TOTAL_FRAMES),
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
    heapStartMB,
    heapEndMB,
    heapDeltaMB: +(heapEndMB - heapStartMB).toFixed(2),
  };

  if (!keepScreen) {
    terrain3d.dispose();
    flora3d.dispose();
    entities3d.dispose();
  }
  return result;
}

async function main() {
  const canvas = document.getElementById('world-3d-canvas');
  const outEl = document.getElementById('floor3d-json');
  const flagEl = document.getElementById('floor3d-flag');
  const scenarioParam = new URLSearchParams(window.location.search).get('scenario') || 'both';

  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const payload = {};
  if (scenarioParam === 'hills' || scenarioParam === 'both') {
    flagEl.textContent = 'RUNNING_A_HILLS_3D';
    payload.A_3D = await runScenario3D('A_Hills_800u_3D', 'hills', false, renderer, canvas, scenarioParam === 'hills');
  }
  if (scenarioParam === 'forest' || scenarioParam === 'both') {
    flagEl.textContent = 'RUNNING_B_FOREST_3D';
    payload.B_3D = await runScenario3D('B_Forest_800u_3D', 'forest', true, renderer, canvas, true);
  }

  outEl.textContent = JSON.stringify(payload, null, 2);
  flagEl.textContent = 'FLOOR_3D_COMPLETE';
  window.__FLOOR_3D_RESULT__ = payload;
}

main().catch((err) => {
  document.getElementById('floor3d-flag').textContent = 'ERROR: ' + (err && err.stack ? err.stack : String(err));
  console.error(err);
});
