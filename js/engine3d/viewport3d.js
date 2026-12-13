/**
 * Stretch 3D WebGL2 RTS Viewport Bridge (window.AOE_VIEWPORT_3D).
 * Plugs seamlessly into mapView.js with 100% compatibility across singleplayer,
 * multiplayer, box-select, building placement, minimap, touch controls, and 2D fallback!
 */
import * as THREE from '../vendor/three.module.min.js';
import { Terrain3D, sampleWorldHeight } from './terrain3d.js';
import { Flora3D } from './flora3d.js';
import { Entities3D } from './entities3d.js';
import { SpatialAudio3D } from './spatialAudio3d.js';

const urlParams = new URLSearchParams(window.location.search);
let mode3DEnabled = urlParams.get('renderer') !== '2d';

let canvas3d = null;
let renderer = null;
let scene = null;
let camera3d = null;
let sunLight = null;
let rimLight = null;
let hemiLight = null;
let terrain3d = null;
let flora3d = null;
let entities3d = null;
let activeWorld = null;
let spatialAudio = new SpatialAudio3D();

let camYaw = 0; // 0 = classic north-up, Q/E rotates freely 360 deg!
let targetYaw = 0;
let timeSec = 0;
let lastGoldSyncSec = 0;
let lastFogEnabled = null;

// Hardware 4-tier auto-quality profile
const hwTierInfo = {
  tier: 'medium',
  gpuRenderer: 'unknown',
  maxDpr: 1.25,
  shadowSize: 1536,
};

const raycaster = new THREE.Raycaster();
const ndcVec = new THREE.Vector2();
const projVec = new THREE.Vector3();

function detect3DHardwareTier(gl) {
  let gpu = 'unknown';
  try {
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : String(gl.getParameter(gl.RENDERER) || '');
  } catch (_) {}
  hwTierInfo.gpuRenderer = gpu;

  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  const isSoftware = /SwiftShader|llvmpipe|Microsoft Basic Render/i.test(gpu);
  const isIntegrated = /Intel|UHD|Iris|HD Graphics|Mali|Adreno|Apple GPU/i.test(gpu);
  const isDiscrete = /RTX|GTX|Radeon RX|NVIDIA|GeForce|AMD Radeon Pro/i.test(gpu);

  const forceTier = urlParams.get('quality3d');
  if (forceTier === 'low' || forceTier === 'medium' || forceTier === 'high' || forceTier === 'ultra') {
    hwTierInfo.tier = forceTier;
  } else if (isSoftware || isMobile) {
    hwTierInfo.tier = 'low';
  } else if (isDiscrete) {
    hwTierInfo.tier = 'high';
  } else if (isIntegrated) {
    hwTierInfo.tier = 'medium';
  } else {
    hwTierInfo.tier = 'medium';
  }

  if (hwTierInfo.tier === 'low') {
    hwTierInfo.maxDpr = 1.0;
    hwTierInfo.shadowSize = 1024;
  } else if (hwTierInfo.tier === 'medium') {
    hwTierInfo.maxDpr = 1.25;
    hwTierInfo.shadowSize = 1024;
  } else if (hwTierInfo.tier === 'high') {
    hwTierInfo.maxDpr = 1.5;
    hwTierInfo.shadowSize = 2048;
  } else {
    hwTierInfo.maxDpr = 2.0;
    hwTierInfo.shadowSize = 2048;
  }
}

function ensureRenderer() {
  if (renderer) return true;
  canvas3d = document.getElementById('world-3d-canvas');
  if (!canvas3d) {
    const gameScreen = document.getElementById('game-screen');
    const worldCanvas = document.getElementById('world-canvas');
    if (!gameScreen) return false;
    canvas3d = document.createElement('canvas');
    canvas3d.id = 'world-3d-canvas';
    canvas3d.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block;z-index:0;pointer-events:none;';
    if (worldCanvas && worldCanvas.parentNode === gameScreen) {
      gameScreen.insertBefore(canvas3d, worldCanvas);
    } else {
      gameScreen.prepend(canvas3d);
    }
  }

  try {
    renderer = new THREE.WebGLRenderer({
      canvas: canvas3d,
      antialias: true,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    console.warn('WebGL2 unavailable, falling back to 2.5D renderer:', err);
    mode3DEnabled = false;
    return false;
  }

  detect3DHardwareTier(renderer.getContext());
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x88b6dc);
  scene.fog = new THREE.FogExp2(0x9ab8cc, 0.0044);

  camera3d = new THREE.PerspectiveCamera(42, window.innerWidth / Math.max(1, window.innerHeight), 0.5, 260);

  hemiLight = new THREE.HemisphereLight(0xeef6ff, 0x4b5c36, 0.92);
  scene.add(hemiLight);

  sunLight = new THREE.DirectionalLight(0xfff4d6, 1.62);
  sunLight.castShadow = true;
  const sHalf = hwTierInfo.tier === 'low' ? 32 : 42;
  sunLight.shadow.mapSize.set(hwTierInfo.shadowSize, hwTierInfo.shadowSize);
  sunLight.shadow.camera.left = -sHalf;
  sunLight.shadow.camera.right = sHalf;
  sunLight.shadow.camera.top = sHalf;
  sunLight.shadow.camera.bottom = -sHalf;
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 140;
  sunLight.shadow.bias = -0.0006;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Subtle cool-sky rim light so metallic armor, gold & building edges pop against terrain
  rimLight = new THREE.DirectionalLight(0xcbe2ff, 0.42);
  rimLight.castShadow = false;
  scene.add(rimLight);
  scene.add(rimLight.target);

  resize(window.innerWidth, window.innerHeight, 1.0);
  syncCanvasVisibility();
  return true;
}

function syncCanvasVisibility() {
  if (canvas3d) {
    canvas3d.style.display = mode3DEnabled ? 'block' : 'none';
  }
  const btn = document.getElementById('btn-toggle-3d');
  if (btn) {
    btn.textContent = mode3DEnabled ? '3D' : '2D';
    btn.classList.toggle('active', mode3DEnabled);
  }
  const rotGroup = document.getElementById('cam3d-controls');
  if (rotGroup) {
    rotGroup.style.display = mode3DEnabled ? 'inline-flex' : 'none';
  }
}

function updateCameraTransform(cam2d) {
  if (!camera3d || !activeWorld) return;
  const focusX = cam2d.x;
  const focusZ = cam2d.y;
  const focusY = sampleWorldHeight(activeWorld, focusX, focusZ);
  const zoom = Math.max(0.85, Math.min(2.8, cam2d.zoom || 1.0));

  // Classic RTS 47-deg pitch; zoom scales distance smoothly from 46 (1.0x) down to 18 (2.6x)
  const baseDist = 46.5 / zoom;
  const heightY = baseDist * 0.74;
  const horizR = baseDist * 0.67;

  const ox = Math.sin(camYaw) * horizR;
  const oz = Math.cos(camYaw) * horizR;

  camera3d.position.set(focusX + ox, focusY + heightY, focusZ + oz);
  camera3d.lookAt(focusX, focusY, focusZ);
  camera3d.updateMatrixWorld();

  // Keep directional shadow frustum tightly centered on the visible battlefield
  if (sunLight) {
    sunLight.position.set(focusX - 28, focusY + 46, focusZ - 24);
    sunLight.target.position.set(focusX, focusY, focusZ);
    sunLight.target.updateMatrixWorld();
  }
  if (rimLight) {
    rimLight.position.set(focusX + 34, focusY + 26, focusZ + 28);
    rimLight.target.position.set(focusX, focusY, focusZ);
    rimLight.target.updateMatrixWorld();
  }
}

function disposeWorldObjects() {
  if (terrain3d) {
    terrain3d.dispose();
    terrain3d = null;
  }
  if (flora3d) {
    flora3d.dispose();
    flora3d = null;
  }
  if (entities3d) {
    entities3d.dispose();
    entities3d = null;
  }
}

function loadWorld(world) {
  activeWorld = world;
  if (!ensureRenderer()) return;
  disposeWorldObjects();

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);
  terrain3d = new Terrain3D(scene, world, maxAniso, hwTierInfo.tier);
  flora3d = new Flora3D(scene, world, hwTierInfo.tier, maxAniso);
  entities3d = new Entities3D(scene, world, hwTierInfo.tier, maxAniso);
  camYaw = 0;
  targetYaw = 0;
  lastFogEnabled = null;
  lastGoldSyncSec = 0;
  syncCanvasVisibility();
}

function resize(w, h, dynScale = 1.0) {
  if (!renderer || !camera3d) return;
  const baseDpr = Math.min(window.devicePixelRatio || 1, hwTierInfo.maxDpr);
  const effDpr = Math.max(0.72, baseDpr * dynScale);
  renderer.setPixelRatio(effDpr);
  renderer.setSize(w, h, false);
  camera3d.aspect = w / Math.max(1, h);
  camera3d.updateProjectionMatrix();
}

function screenToTile(screenX, screenY, viewW, viewH) {
  if (!mode3DEnabled || !camera3d || !terrain3d) return null;
  ndcVec.x = (screenX / Math.max(1, viewW)) * 2 - 1;
  ndcVec.y = -(screenY / Math.max(1, viewH)) * 2 + 1;
  raycaster.setFromCamera(ndcVec, camera3d);
  const hit = terrain3d.raycastGround(raycaster);
  if (!hit) return null;
  return { tx: hit.x, ty: hit.y };
}

function tileToScreen(tx, ty, viewW, viewH) {
  if (!mode3DEnabled || !camera3d || !activeWorld) return null;
  const wy = sampleWorldHeight(activeWorld, tx, ty) + 0.6;
  projVec.set(tx, wy, ty);
  projVec.project(camera3d);
  return {
    x: (projVec.x * 0.5 + 0.5) * viewW,
    y: (-projVec.y * 0.5 + 0.5) * viewH,
  };
}

function renderFrame(opts) {
  if (!mode3DEnabled || !renderer || !terrain3d || !flora3d || !entities3d) return false;
  const { sim, world, camera, fogEnabled, placementGhost, dt, prof } = opts;

  timeSec += Math.min(0.05, dt || 0.016);
  // Smooth yaw interpolation (Q/E camera rotation)
  const dyaw = targetYaw - camYaw;
  if (Math.abs(dyaw) > 0.0005) {
    camYaw += dyaw * Math.min(1, (dt || 0.016) * 10);
  } else {
    camYaw = targetYaw;
  }

  updateCameraTransform(camera);

  // Sync dirty flora mutations from simulation (chop tree, gather berry, 4s tree regrowth)
  if (sim.dirtyFloraTiles && sim.dirtyFloraTiles.length > 0) {
    for (let i = 0; i < sim.dirtyFloraTiles.length; i++) {
      const d = sim.dirtyFloraTiles[i];
      flora3d.markTileDirty(d.tx, d.ty);
    }
    sim.dirtyFloraTiles.length = 0;
  }
  if (sim.dirtyTiles && sim.dirtyTiles.length > 0) {
    for (let i = 0; i < sim.dirtyTiles.length; i++) {
      const d = sim.dirtyTiles[i];
      flora3d.markTileDirty(d.tx, d.ty);
    }
    sim.dirtyTiles.length = 0;
  }

  const t0 = prof ? performance.now() : 0;
  terrain3d.update(timeSec);
  const fogToggled = lastFogEnabled !== fogEnabled;
  if (fogToggled || (fogEnabled && Math.floor(timeSec * 8) !== Math.floor((timeSec - (dt || 0.016)) * 8))) {
    terrain3d.syncFog(fogEnabled, fogToggled);
    lastFogEnabled = fogEnabled;
  }
  if (timeSec - lastGoldSyncSec > 0.6) {
    terrain3d.syncGoldMountains(fogEnabled);
    lastGoldSyncSec = timeSec;
  }
  const t1 = prof ? performance.now() : 0;

  flora3d.update(timeSec, camera.x, camera.y);
  const t2 = prof ? performance.now() : 0;

  const zoom = Math.max(0.85, camera.zoom || 1.0);
  const cullRadius = 62 / Math.sqrt(zoom) + 18;
  entities3d.sync(sim, timeSec, {
    focusX: camera.x,
    focusZ: camera.y,
    cullRadius,
    zoom,
    fogEnabled,
    camYaw,
    placementGhost,
  });
  const t3 = prof ? performance.now() : 0;

  // Spatial 3D Audio sync + battlefield sound cues
  const audioMuted = window.AOE_AUDIO && window.AOE_AUDIO.isMuted ? window.AOE_AUDIO.isMuted() : false;
  spatialAudio.setMuted(audioMuted);
  spatialAudio.updateListener(camera.x, camera.y, camYaw);
  if (sim.visualEvents && sim.visualEvents.length > 0) {
    const ev = sim.visualEvents[0];
    if (ev && typeof ev.x === 'number' && typeof ev.y === 'number') {
      spatialAudio.playAt(ev.type === 'arrow' ? 'arrow' : 'hit', ev.x, ev.y);
    }
  }

  renderer.render(scene, camera3d);
  const t4 = prof ? performance.now() : 0;

  if (prof) {
    prof.terrainMs = t1 - t0;
    prof.floraMs = t2 - t1;
    prof.sortDrawMs = t3 - t2;
    prof.fxDrawMs = t4 - t3;
    prof.fogMs = 0;
    prof.floraDraws = flora3d.treeClusters.length;
    prof.entityDraws = renderer.info.render.calls;
  }

  window.AOE_3D_STATS = {
    enabled: true,
    tier: hwTierInfo.tier,
    gpuRenderer: hwTierInfo.gpuRenderer,
    canvasPx: `${canvas3d.width}x${canvas3d.height}`,
    dpr: renderer.getPixelRatio(),
    drawCalls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
    lod0Units: entities3d ? entities3d.lod0UnitCount : 0,
    lod1Units: entities3d ? entities3d.lod1UnitCount : 0,
    camYawDeg: Math.round((camYaw * 180) / Math.PI),
  };

  return true;
}

window.AOE_VIEWPORT_3D = {
  isEnabled: () => mode3DEnabled && Boolean(renderer || document.getElementById('game-screen')),
  setEnabled(v) {
    mode3DEnabled = Boolean(v);
    if (mode3DEnabled && activeWorld && !terrain3d) {
      loadWorld(activeWorld);
    }
    syncCanvasVisibility();
  },
  toggleMode() {
    this.setEnabled(!mode3DEnabled);
    return mode3DEnabled;
  },
  loadWorld,
  resize,
  screenToTile,
  tileToScreen,
  renderFrame,
  rotateYaw(deltaRad) {
    targetYaw += deltaRad;
  },
  resetYaw() {
    targetYaw = 0;
  },
  getYaw: () => camYaw,
  markFloraDirty(tx, ty) {
    if (flora3d) flora3d.markTileDirty(tx, ty);
  },
  markAllDirty() {
    if (terrain3d) terrain3d.syncFog(Boolean(lastFogEnabled), true);
  },
  registerGLBModel(kind, type, url, scale) {
    return entities3d ? entities3d.registerGLBModel(kind, type, url, scale) : Promise.resolve();
  },
  getStats: () => window.AOE_3D_STATS || null,
  dispose() {
    disposeWorldObjects();
    activeWorld = null;
  },
};
