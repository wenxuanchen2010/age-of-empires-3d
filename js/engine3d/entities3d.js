/**
 * Astro 3D v3.2.0 — Articulated Dual-LOD Entities & Pooled Living-World VFX Renderer:
 * - All 13 sculpted 3D Buildings + 12 articulated 3D Units (LOD0 close / LOD1 mid-far)
 * - Per-instance GPU `aAnimState` streaming (striding legs, galloping horses, chopping axes,
 *   swinging weapons, fluttering banners, spinning windmill sails, rolling chariot wheels)
 * - 4 Zero-GC Pooled 3D VFX InstancedMeshes:
 *   1) Melee Slash Arcs (curved glowing strike crescents)
 *   2) Marching Footstep Dust & Gentle Town Chimney Smoke
 *   3) Impact Hit Sparks & Luminous Arrow Trail Streaks
 *   4) Priest Conversion Light Pillars, Mummy Spectral Auras & Building Production Pulses
 * - Unused InstancedMeshes set `visible = false` for strictly 0 wasted draw calls!
 */
import * as THREE from '../vendor/three.module.min.js';
import { sampleWorldHeight } from './terrain3d.js';
import {
  BUILDING_TYPES_3D,
  UNIT_TYPES_3D,
  buildAllBuildingGeometries,
  buildAllUnitGeometries,
  buildAllUnitLOD1Geometries,
  createTeamMaskedMaterial,
  loadGLBGeometryOverride,
} from './models3d.js';

function attachAnimStateAttr(geom, cap) {
  const arr = new Float32Array(cap * 4);
  const attr = new THREE.InstancedBufferAttribute(arr, 4);
  attr.setUsage(THREE.DynamicDrawUsage);
  geom.setAttribute('aAnimState', attr);
  return attr;
}

const MOVING_STATES = new Set([
  'moving',
  'chasing',
  'returning',
  'moving_to_building',
  'walking_to_build',
  'walking_to_repair',
  'moving_to_tree',
  'moving_to_bush',
  'moving_to_gold',
]);

const WORKING_STATES = new Set([
  'chopping',
  'gathering',
  'mining_gold',
  'building',
  'repairing',
]);

export class Entities3D {
  constructor(scene, world, qualityTier = 'medium', maxAnisotropy = 4) {
    this.scene = scene;
    this.world = world;
    this.qualityTier = qualityTier;
    this.group = new THREE.Group();
    this.group.name = 'Entities3DGroup';
    this.scene.add(this.group);

    this.animUniforms = { uTime: { value: 0 } };
    this.mat = createTeamMaskedMaterial(this.animUniforms, maxAnisotropy, qualityTier);

    this.bldgMeshes = {};
    this.bldgAnimAttrs = {};
    this.unitMeshes = {};
    this.unitAnimAttrs = {};
    this.unitMeshesLOD1 = {};
    this.unitAnimAttrsLOD1 = {};

    const bGeoms = buildAllBuildingGeometries();
    for (const type of BUILDING_TYPES_3D) {
      const cap = type === 'wall' ? 600 : type === 'base' ? 32 : type === 'hut' ? 300 : 120;
      const g = bGeoms[type];
      const animAttr = attachAnimStateAttr(g, cap);
      const m = new THREE.InstancedMesh(g, this.mat, cap);
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.count = 0;
      m.visible = false;
      this.group.add(m);
      this.bldgMeshes[type] = m;
      this.bldgAnimAttrs[type] = animAttr;
    }

    const uGeoms = buildAllUnitGeometries();
    const uGeomsLOD1 = buildAllUnitLOD1Geometries();
    for (const type of UNIT_TYPES_3D) {
      const cap = 450;
      const g0 = uGeoms[type];
      const attr0 = attachAnimStateAttr(g0, cap);
      const m0 = new THREE.InstancedMesh(g0, this.mat, cap);
      m0.castShadow = true;
      m0.receiveShadow = false;
      m0.frustumCulled = false;
      m0.count = 0;
      m0.visible = false;
      this.group.add(m0);
      this.unitMeshes[type] = m0;
      this.unitAnimAttrs[type] = attr0;

      const g1 = uGeomsLOD1[type];
      const attr1 = attachAnimStateAttr(g1, cap);
      const m1 = new THREE.InstancedMesh(g1, this.mat, cap);
      m1.castShadow = false;
      m1.receiveShadow = false;
      m1.frustumCulled = false;
      m1.count = 0;
      m1.visible = false;
      this.group.add(m1);
      this.unitMeshesLOD1[type] = m1;
      this.unitAnimAttrsLOD1[type] = attr1;
    }

    // Team ground rings under visible units
    const ringGeom = new THREE.RingGeometry(0.32, 0.44, 12);
    ringGeom.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.ringMesh = new THREE.InstancedMesh(ringGeom, ringMat, 900);
    this.ringMesh.frustumCulled = false;
    this.ringMesh.count = 0;
    this.ringMesh.visible = false;
    this.group.add(this.ringMesh);

    // Bright gold pulsing selection rings for selected unit / squad / building
    const selGeom = new THREE.RingGeometry(0.46, 0.64, 18);
    selGeom.rotateX(-Math.PI / 2);
    const selMat = new THREE.MeshBasicMaterial({
      color: 0xffe066,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    });
    this.selRingMesh = new THREE.InstancedMesh(selGeom, selMat, 48);
    this.selRingMesh.frustumCulled = false;
    this.selRingMesh.count = 0;
    this.selRingMesh.visible = false;
    this.group.add(this.selRingMesh);

    // World-space floating HP bar backgrounds + colored fills
    const hpGeom = new THREE.PlaneGeometry(1.0, 0.16);
    const hpBgMat = new THREE.MeshBasicMaterial({ color: 0x111317, side: THREE.DoubleSide });
    const hpFillMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    this.hpBgMesh = new THREE.InstancedMesh(hpGeom, hpBgMat, 500);
    this.hpFillMesh = new THREE.InstancedMesh(hpGeom, hpFillMat, 500);
    this.hpBgMesh.frustumCulled = false;
    this.hpFillMesh.frustumCulled = false;
    this.hpBgMesh.count = 0;
    this.hpFillMesh.count = 0;
    this.hpBgMesh.visible = false;
    this.hpFillMesh.visible = false;
    this.group.add(this.hpBgMesh);
    this.group.add(this.hpFillMesh);

    // Idle Villager/Miner golden `!` beacons
    const idleGeom = new THREE.ConeGeometry(0.18, 0.52, 5);
    idleGeom.rotateX(Math.PI);
    const idleMat = new THREE.MeshBasicMaterial({ color: 0xffd43b });
    this.idleMesh = new THREE.InstancedMesh(idleGeom, idleMat, 120);
    this.idleMesh.frustumCulled = false;
    this.idleMesh.count = 0;
    this.idleMesh.visible = false;
    this.group.add(this.idleMesh);

    // 3D Parabolic Arrows
    const arrowGeom = new THREE.BoxGeometry(0.06, 0.06, 0.68);
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xfff0b8 });
    this.arrowMesh = new THREE.InstancedMesh(arrowGeom, arrowMat, 300);
    this.arrowMesh.frustumCulled = false;
    this.arrowMesh.count = 0;
    this.arrowMesh.visible = false;
    this.group.add(this.arrowMesh);

    // Pooled 3D Fire & Smoke Cubes on damaged buildings (<60% smoke, <30% flames)
    const partGeom = new THREE.DodecahedronGeometry(0.22, 0);
    const partMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.80 });
    this.fxPartMesh = new THREE.InstancedMesh(partGeom, partMat, 220);
    this.fxPartMesh.frustumCulled = false;
    this.fxPartMesh.count = 0;
    this.fxPartMesh.visible = false;
    this.group.add(this.fxPartMesh);

    // --- NEW v3.2.0 POOLED LIVING-WORLD & COMBAT 3D VFX (4 compact pools) ---

    // Pool 1: Melee Slash Arcs (glowing crescent strike flashes)
    const slashGeom = new THREE.RingGeometry(0.42, 0.86, 8, 1, -0.95, 1.9);
    slashGeom.rotateX(-Math.PI / 2);
    const slashMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.slashMesh = new THREE.InstancedMesh(slashGeom, slashMat, 140);
    this.slashMesh.frustumCulled = false;
    this.slashMesh.count = 0;
    this.slashMesh.visible = false;
    this.group.add(this.slashMesh);

    // Pool 2: Marching Footstep Dust & Gentle Town Chimney Smoke
    const dustGeom = new THREE.DodecahedronGeometry(0.18, 0);
    const dustMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.dustMesh = new THREE.InstancedMesh(dustGeom, dustMat, 240);
    this.dustMesh.frustumCulled = false;
    this.dustMesh.count = 0;
    this.dustMesh.visible = false;
    this.group.add(this.dustMesh);

    // Pool 3: Impact Hit Sparks & Luminous Arrow Trail Streaks
    const sparkGeom = new THREE.BoxGeometry(0.08, 0.08, 0.44);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.sparkMesh = new THREE.InstancedMesh(sparkGeom, sparkMat, 260);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.count = 0;
    this.sparkMesh.visible = false;
    this.group.add(this.sparkMesh);

    // Pool 4: Priest Conversion Pillars, Mummy Spectral Auras & Building Production Pulses
    const auraGeom = new THREE.CylinderGeometry(0.55, 0.72, 1.65, 10, 1, true);
    auraGeom.translate(0, 0.82, 0);
    const auraMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.auraMesh = new THREE.InstancedMesh(auraGeom, auraMat, 90);
    this.auraMesh.frustumCulled = false;
    this.auraMesh.count = 0;
    this.auraMesh.visible = false;
    this.group.add(this.auraMesh);

    // 3D Building Placement Preview Group:
    // Exact sculpted 3D building silhouette hologram + ground tile footprint pad + crisp tile grid border!
    this.ghostGroup = new THREE.Group();
    this.ghostGroup.visible = false;

    this.ghostFallbackGeom = new THREE.BoxGeometry(1.9, 1.4, 1.9);
    this.ghostFallbackGeom.translate(0, 0.7, 0);
    this.ghostMat = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x22c55e,
      emissiveIntensity: 0.45,
      roughness: 0.45,
      metalness: 0.15,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    this.ghostMesh = new THREE.Mesh(this.ghostFallbackGeom, this.ghostMat);
    this.ghostGroup.add(this.ghostMesh);

    const padGeom = new THREE.PlaneGeometry(1.0, 1.0);
    padGeom.rotateX(-Math.PI / 2);
    this.ghostPadMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.ghostPadMesh = new THREE.Mesh(padGeom, this.ghostPadMat);
    this.ghostPadMesh.position.y = 0.06;
    this.ghostGroup.add(this.ghostPadMesh);

    // Crisp outer border + 2x2 tile grid crosshair showing exact tiles occupied
    const borderPts = new Float32Array([
      -0.5, 0, -0.5,  0.5, 0, -0.5,
       0.5, 0, -0.5,  0.5, 0,  0.5,
       0.5, 0,  0.5, -0.5, 0,  0.5,
      -0.5, 0,  0.5, -0.5, 0, -0.5,
       0.0, 0, -0.5,  0.0, 0,  0.5,
      -0.5, 0,  0.0,  0.5, 0,  0.0,
    ]);
    const borderGeom = new THREE.BufferGeometry();
    borderGeom.setAttribute('position', new THREE.BufferAttribute(borderPts, 3));
    this.ghostBorderMat = new THREE.LineBasicMaterial({
      color: 0x86efac,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    this.ghostBorderLines = new THREE.LineSegments(borderGeom, this.ghostBorderMat);
    this.ghostBorderLines.position.y = 0.09;
    this.ghostGroup.add(this.ghostBorderLines);

    // Clean 1x1 outer tile outline (no inner crosshair) for 1-tile buildings like Walls
    const singleBorderPts = new Float32Array([
      -0.5, 0, -0.5,  0.5, 0, -0.5,
       0.5, 0, -0.5,  0.5, 0,  0.5,
       0.5, 0,  0.5, -0.5, 0,  0.5,
      -0.5, 0,  0.5, -0.5, 0, -0.5,
    ]);
    const singleBorderGeom = new THREE.BufferGeometry();
    singleBorderGeom.setAttribute('position', new THREE.BufferAttribute(singleBorderPts, 3));
    this.ghostBorderSingleLines = new THREE.LineSegments(singleBorderGeom, this.ghostBorderMat);
    this.ghostBorderSingleLines.position.y = 0.09;
    this.ghostBorderSingleLines.visible = false;
    this.ghostGroup.add(this.ghostBorderSingleLines);

    this._ghostCurrentType = null;
    this.group.add(this.ghostGroup);

    // Scratch objects (ZERO per-frame GC allocations!)
    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();
    this._slotColors = [];
    this._bldgCounts = {};
    this._unitCounts = {};
    this._unitCountsLOD1 = {};
    this._squadSet = new Set();
    this._trainingByBuilding = new Map();
    this._hpGreen = new THREE.Color(0x4ade80);
    this._hpAmber = new THREE.Color(0xfacc15);
    this._hpRed = new THREE.Color(0xf87171);
    this._progTrainCyan = new THREE.Color(0x38bdf8);
    this._progVillagerGold = new THREE.Color(0xfacc15);
    this._progBuildGreen = new THREE.Color(0x34d399);
    this._fxFire = new THREE.Color(0xff6b1a);
    this._fxSmoke = new THREE.Color(0x555b64);
    this._fxChimney = new THREE.Color(0xd8dde4);
    this._fxDust = new THREE.Color(0xcab68a);
    this._fxSlashGold = new THREE.Color(0xffe696);
    this._fxSlashSteel = new THREE.Color(0xdcf2ff);
    this._fxSparkHit = new THREE.Color(0xffd25a);
    this._fxArrowTrail = new THREE.Color(0xffe9a6);
    this._fxPriestPillar = new THREE.Color(0xc066ff);
    this._fxMummyAura = new THREE.Color(0x30f5dc);
    this._fxTrainPulse = new THREE.Color(0xf6c954);

    this.lod0UnitCount = 0;
    this.lod1UnitCount = 0;
    this.setQualityTier(qualityTier);
  }

  setQualityTier(tier) {
    this.qualityTier = tier;
    this.unitLodDist = tier === 'low' ? 24 : tier === 'medium' ? 32 : 44;
  }

  async registerGLBModel(kind, type, url, scale = 1.0) {
    const geom = await loadGLBGeometryOverride(url, scale);
    const dict = kind === 'building' ? this.bldgMeshes : this.unitMeshes;
    const animDict = kind === 'building' ? this.bldgAnimAttrs : this.unitAnimAttrs;
    if (dict[type]) {
      const cap = dict[type].instanceMatrix.count;
      const attr = attachAnimStateAttr(geom, cap);
      dict[type].geometry.dispose();
      dict[type].geometry = geom;
      animDict[type] = attr;
    }
  }

  _getSlotColor(players, slot) {
    let c = this._slotColors[slot];
    if (!c) {
      let hex = '#2b6cb0';
      for (let i = 0; i < players.length; i++) {
        if (players[i].slot === slot) {
          hex = (players[i].color && players[i].color.hex) || players[i].colorHex || hex;
          break;
        }
      }
      c = new THREE.Color(hex);
      this._slotColors[slot] = c;
    }
    return c;
  }

  sync(sim, timeSec, opts = null) {
    this.animUniforms.uTime.value = timeSec;

    const world = this.world;
    const players = sim.players || [];
    const dummy = this._dummy;
    const focusX = opts ? opts.focusX : world.width * 0.5;
    const focusZ = opts ? opts.focusZ : world.height * 0.5;
    const cullR = opts && opts.cullRadius ? opts.cullRadius : 78;
    const cullR2 = cullR * cullR;
    const zoom = opts && opts.zoom ? opts.zoom : 1.0;
    const effUnitLod = this.unitLodDist * (zoom > 1.25 ? 1.25 : 1.0);
    const unitLod2 = effUnitLod * effUnitLod;
    const fogEnabled = Boolean(opts && opts.fogEnabled);
    const camYaw = opts && typeof opts.camYaw === 'number' ? opts.camYaw : 0;
    const explored = world.explored;
    const wWidth = world.width;
    const localSlot = sim.localSlot || 1;
    const isLow = this.qualityTier === 'low';

    for (let i = 0; i < BUILDING_TYPES_3D.length; i++) this._bldgCounts[BUILDING_TYPES_3D[i]] = 0;
    for (let i = 0; i < UNIT_TYPES_3D.length; i++) {
      this._unitCounts[UNIT_TYPES_3D[i]] = 0;
      this._unitCountsLOD1[UNIT_TYPES_3D[i]] = 0;
    }

    this._squadSet.clear();
    if (sim.selectedSquadUnitIds && sim.selectedSquadUnitIds.length) {
      for (let i = 0; i < sim.selectedSquadUnitIds.length; i++) {
        this._squadSet.add(sim.selectedSquadUnitIds[i]);
      }
    }

    let selIdx = 0;
    let hpIdx = 0;
    let idleIdx = 0;
    let fxIdx = 0;
    let slashIdx = 0;
    let dustIdx = 0;
    let sparkIdx = 0;
    let auraIdx = 0;

    // Pre-index active troop/miner training progress per building (zero per-frame allocations)
    this._trainingByBuilding.clear();
    const unitsAll = sim.units || [];
    for (let i = 0; i < unitsAll.length; i++) {
      const u = unitsAll[i];
      if (u && u.hp > 0 && u.state === 'training' && u.targetBuildingId && u.trainDuration > 0) {
        const pct = Math.max(0.02, Math.min(1.0, (u.trainTimer || 0) / u.trainDuration));
        this._trainingByBuilding.set(u.targetBuildingId, pct);
      }
    }

    // 1. Buildings (sculpted LOD0 + GPU flag/windmill animation + town chimney smoke + training progress bars + fire)
    const bldgs = sim.buildings || [];
    const baseSpawnTime = (window.AOE_GAME_SIM && window.AOE_GAME_SIM.BASE_VILLAGER_SPAWN_TIME) || 5.0;
    for (let i = 0; i < bldgs.length; i++) {
      const b = bldgs[i];
      if (!b || b.hp <= 0) continue;
      const dx = b.x - focusX;
      const dz = b.y - focusZ;
      const dist2 = dx * dx + dz * dz;
      if (dist2 > cullR2) continue;

      if (fogEnabled && b.ownerSlot !== localSlot && explored) {
        const idxT = Math.floor(b.y) * wWidth + Math.floor(b.x);
        if (!explored[idxT]) continue;
      }

      const key = this.bldgMeshes[b.type] ? b.type : 'training_grounds';
      const mesh = this.bldgMeshes[key];
      const idx = this._bldgCounts[key];
      if (idx >= mesh.instanceMatrix.count) continue;

      const cy = sampleWorldHeight(world, b.x, b.y);
      const buildPct = b.underConstruction
        ? Math.max(0, Math.min(1, (b.buildProgress || 0) / Math.max(0.1, b.buildDuration || 10)))
        : 1.0;
      const buildScaleY = b.underConstruction ? Math.max(0.24, 0.24 + buildPct * 0.76) : 1.0;

      dummy.position.set(b.x, cy - 0.04, b.y);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, buildScaleY, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      mesh.setColorAt(idx, this._getSlotColor(players, b.ownerSlot));

      const hpRatio = b.hp / Math.max(1, b.maxHp);
      const trainPct = this._trainingByBuilding.has(b.id) ? this._trainingByBuilding.get(b.id) : -1;
      const isBaseSpawning = !b.underConstruction && b.type === 'base' && (b.spawnQueue || 0) > 0;
      const isProducing = Boolean(
        !b.underConstruction &&
        (isBaseSpawning ||
          trainPct >= 0 ||
          (b.spawnOrders && b.spawnOrders.length > 0) ||
          b.isTraining ||
          b.activeWorkerId)
      );
      const animAttr = this.bldgAnimAttrs[key];
      animAttr.setXYZW(idx, (i * 1.37) % 6.28, isProducing ? 1.0 : 0.0, 1.0 - hpRatio, 2.0);
      this._bldgCounts[key] = idx + 1;

      const isSel = sim.selectedBuildingId === b.id;
      if (isSel && selIdx < this.selRingMesh.instanceMatrix.count) {
        const pulse = 1.0 + Math.sin(timeSec * 6) * 0.06;
        dummy.position.set(b.x, cy + 0.08, b.y);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar((b.radius || 1.1) * 2.2 * pulse);
        dummy.updateMatrix();
        this.selRingMesh.setMatrixAt(selIdx++, dummy.matrix);
      }

      // Subtle warm golden production aura on actively spawning/training buildings
      if (isProducing && dist2 < unitLod2 * 1.4 && auraIdx < this.auraMesh.instanceMatrix.count) {
        const pulse = 0.85 + Math.sin(timeSec * 5.0 + i) * 0.14;
        const rad = b.type === 'base' ? 2.55 : 1.48;
        dummy.position.set(b.x, cy + 0.06, b.y);
        dummy.rotation.set(0, timeSec * 0.9, 0);
        dummy.scale.set(rad * pulse, 0.24, rad * pulse);
        dummy.updateMatrix();
        this.auraMesh.setMatrixAt(auraIdx, dummy.matrix);
        this.auraMesh.setColorAt(auraIdx, this._fxTrainPulse);
        auraIdx++;
      }

      // Gentle rising chimney smoke on completed Huts & Gold Mines (near camera)
      if (
        !isLow &&
        !b.underConstruction &&
        hpRatio >= 0.60 &&
        dist2 < unitLod2 * 1.1 &&
        (b.type === 'hut' || b.type === 'gold_mine') &&
        dustIdx < this.dustMesh.instanceMatrix.count - 1
      ) {
        const ph = (timeSec * 0.55 + i * 0.41) % 1.0;
        const ox = b.type === 'hut' ? 0.46 : 0.56;
        const oz = b.type === 'hut' ? -0.26 : -0.02;
        const baseY = b.type === 'hut' ? 1.95 : 1.96;
        dummy.position.set(b.x + ox + Math.sin(ph * 4.2 + i) * 0.18, cy + baseY + ph * 1.25, b.y + oz);
        dummy.rotation.set(ph * 2.0, ph * 1.5, 0);
        dummy.scale.setScalar((0.55 + ph * 0.65) * (1.0 - ph * 0.65));
        dummy.updateMatrix();
        this.dustMesh.setMatrixAt(dustIdx, dummy.matrix);
        this.dustMesh.setColorAt(dustIdx, this._fxChimney);
        dustIdx++;
      }

      const barH = b.type === 'base' ? 4.8 : b.type === 'archer_tower' ? 4.1 : b.type === 'wall' ? 1.85 : 2.6;
      const barW = b.type === 'base' ? 2.6 : b.type === 'wall' ? 1.05 : 1.65;
      let nextBarY = cy + barH;

      // Building HP bar (when damaged or selected)
      if ((hpRatio < 0.99 || isSel) && !b.underConstruction && hpIdx < this.hpBgMesh.instanceMatrix.count) {
        dummy.position.set(b.x, nextBarY, b.y);
        dummy.rotation.set(-0.55, camYaw, 0);
        dummy.scale.set(barW, 1.1, 1);
        dummy.updateMatrix();
        this.hpBgMesh.setMatrixAt(hpIdx, dummy.matrix);

        const fillW = Math.max(0.05, barW * hpRatio);
        dummy.position.set(b.x, nextBarY + 0.01, b.y);
        dummy.scale.set(fillW, 0.82, 1);
        dummy.updateMatrix();
        this.hpFillMesh.setMatrixAt(hpIdx, dummy.matrix);
        this.hpFillMesh.setColorAt(hpIdx, hpRatio > 0.55 ? this._hpGreen : hpRatio > 0.28 ? this._hpAmber : this._hpRed);
        hpIdx++;
        nextBarY += 0.34;
      }

      // Construction Progress Bar in 3D (training/spawn progress uses crisp HUD-overlay bars in mapView.js!)
      if (b.underConstruction && hpIdx < this.hpBgMesh.instanceMatrix.count) {
        const progPct = Math.max(0.04, buildPct);
        dummy.position.set(b.x, nextBarY, b.y);
        dummy.rotation.set(-0.55, camYaw, 0);
        dummy.scale.set(barW, 1.22, 1);
        dummy.updateMatrix();
        this.hpBgMesh.setMatrixAt(hpIdx, dummy.matrix);

        const fillW = Math.max(0.06, barW * progPct);
        const shiftX = -0.5 * (barW - fillW) * Math.cos(camYaw);
        const shiftZ = 0.5 * (barW - fillW) * Math.sin(camYaw);
        dummy.position.set(b.x + shiftX, nextBarY + 0.012, b.y + shiftZ);
        dummy.scale.set(fillW, 0.92, 1);
        dummy.updateMatrix();
        this.hpFillMesh.setMatrixAt(hpIdx, dummy.matrix);
        this.hpFillMesh.setColorAt(hpIdx, this._progBuildGreen);
        hpIdx++;
      }

      // Dynamic 3D smoke (<60% HP) & rising fire (<30% HP) particles
      if (hpRatio < 0.60 && fxIdx < this.fxPartMesh.instanceMatrix.count - 3) {
        const pCount = hpRatio < 0.30 ? 3 : 1;
        for (let k = 0; k < pCount; k++) {
          const ph = (timeSec * 1.7 + i * 0.73 + k * 0.33) % 1.0;
          const ox = Math.sin(ph * 6.2 + k * 2) * 0.48;
          const oz = Math.cos(ph * 5.4 + i) * 0.48;
          dummy.position.set(b.x + ox, cy + 1.1 + ph * 2.0, b.y + oz);
          dummy.rotation.set(ph * 3, ph * 2, 0);
          dummy.scale.setScalar((1 - ph * 0.5) * (hpRatio < 0.30 && k === 0 ? 1.2 : 0.92));
          dummy.updateMatrix();
          this.fxPartMesh.setMatrixAt(fxIdx, dummy.matrix);
          this.fxPartMesh.setColorAt(fxIdx, hpRatio < 0.30 && k < 2 ? this._fxFire : this._fxSmoke);
          fxIdx++;
        }
      }
    }

    for (let i = 0; i < BUILDING_TYPES_3D.length; i++) {
      const k = BUILDING_TYPES_3D[i];
      const m = this.bldgMeshes[k];
      const c = this._bldgCounts[k];
      m.count = c;
      m.visible = c > 0;
      if (c > 0) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
        this.bldgAnimAttrs[k].needsUpdate = true;
      }
    }

    // 2. Units (dual-LOD + GPU limb/weapon articulation + slash arcs + dust + sparks + Priest/Mummy FX)
    const units = sim.units || [];
    let ringIdx = 0;
    let totalLod0 = 0;
    let totalLod1 = 0;

    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u || (u.hp <= 0 && !u.undead)) continue;
      const dx = u.x - focusX;
      const dz = u.y - focusZ;
      const dist2 = dx * dx + dz * dz;
      if (dist2 > cullR2) continue;

      if (fogEnabled && u.ownerSlot !== localSlot && explored) {
        const idxT = Math.floor(u.y) * wWidth + Math.floor(u.x);
        if (!explored[idxT]) continue;
      }

      let modelKey = u.type;
      if (u.undead) modelKey = 'mummy';
      else if (u.type === 'archer' && u.isMountedArcher) modelKey = 'mounted_archer';
      if (!this.unitMeshes[modelKey]) modelKey = 'melee';

      const useLod0 = dist2 <= unitLod2;
      const mesh = useLod0 ? this.unitMeshes[modelKey] : this.unitMeshesLOD1[modelKey];
      const animAttr = useLod0 ? this.unitAnimAttrs[modelKey] : this.unitAnimAttrsLOD1[modelKey];
      const counts = useLod0 ? this._unitCounts : this._unitCountsLOD1;
      const idx = counts[modelKey];
      if (idx >= mesh.instanceMatrix.count) continue;

      const wy = sampleWorldHeight(world, u.x, u.y);
      const moving = MOVING_STATES.has(u.state);
      const working = WORKING_STATES.has(u.state);
      const isMount =
        modelKey === 'cavalry' ||
        modelKey === 'knight' ||
        modelKey === 'mounted_archer' ||
        modelKey === 'chariot' ||
        modelKey === 'elephant_rider';

      const phase = (u.walkPhase || 0) + (moving ? timeSec * (isMount ? 12.5 : 10.5) : i * 0.7);
      const bob = moving ? Math.abs(Math.sin(phase)) * (isMount ? 0.10 : 0.11) : Math.sin(timeSec * 2.8 + i) * 0.02;
      const atkProg =
        u.attackAnimTimer > 0
          ? Math.sin(Math.min(1, u.attackAnimTimer / 0.35) * Math.PI)
          : working
          ? Math.abs(Math.sin(timeSec * 6.5 + i)) * 0.72
          : 0;
      const hitFlash = u.hitFlashTimer > 0 ? Math.min(1, u.hitFlashTimer / 0.16) : 0;

      const yaw = u.moveDest
        ? Math.atan2(u.moveDest.x - u.x, u.moveDest.y - u.y)
        : u.facing >= 0
        ? Math.PI * 0.5
        : -Math.PI * 0.5;

      dummy.position.set(u.x, wy + bob, u.y);
      dummy.rotation.set(atkProg * 0.18, yaw, moving ? Math.sin(phase) * 0.05 : 0);
      dummy.scale.setScalar(u.type === 'knight' || u.type === 'spartan' ? 1.10 : 1.0);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);

      const teamC = this._getSlotColor(players, u.ownerSlot);
      mesh.setColorAt(idx, teamC);
      animAttr.setXYZW(idx, phase, atkProg, hitFlash, moving ? 1.0 : 0.0);
      counts[modelKey] = idx + 1;
      if (useLod0) totalLod0++;
      else totalLod1++;

      // Melee / Mounted Slash Arc VFX on active close-combat swings!
      if (
        useLod0 &&
        u.attackAnimTimer > 0.10 &&
        modelKey !== 'archer' &&
        modelKey !== 'mounted_archer' &&
        modelKey !== 'priest' &&
        slashIdx < this.slashMesh.instanceMatrix.count
      ) {
        const reach = modelKey === 'elephant_rider' ? 1.35 : isMount ? 1.02 : 0.66;
        const sx = u.x + Math.sin(yaw) * reach;
        const sz = u.y + Math.cos(yaw) * reach;
        dummy.position.set(sx, wy + (isMount ? 0.92 : 0.68), sz);
        dummy.rotation.set(0.22, yaw - 0.3 + atkProg * 0.9, 0.18);
        const sScale = modelKey === 'elephant_rider' ? 1.45 : modelKey === 'chariot' || modelKey === 'knight' ? 1.22 : 0.95;
        dummy.scale.setScalar(sScale * (0.75 + atkProg * 0.35));
        dummy.updateMatrix();
        this.slashMesh.setMatrixAt(slashIdx, dummy.matrix);
        this.slashMesh.setColorAt(slashIdx, modelKey === 'spartan' || modelKey === 'chariot' ? this._fxSlashGold : this._fxSlashSteel);
        slashIdx++;
      }

      // Marching Footstep Dust behind moving mounts & near-camera infantry
      if (
        useLod0 &&
        moving &&
        (!isLow || isMount) &&
        ((i + Math.floor(timeSec * 8)) % (isMount ? 2 : 5) === 0) &&
        dustIdx < this.dustMesh.instanceMatrix.count
      ) {
        const ph = (timeSec * 3.2 + i * 0.53) % 1.0;
        const back = isMount ? 0.55 : 0.25;
        dummy.position.set(u.x - Math.sin(yaw) * back, wy + 0.12 + ph * 0.38, u.y - Math.cos(yaw) * back);
        dummy.rotation.set(ph * 3, ph * 2, 0);
        dummy.scale.setScalar((isMount ? 0.95 : 0.55) * (1.0 - ph * 0.55));
        dummy.updateMatrix();
        this.dustMesh.setMatrixAt(dustIdx, dummy.matrix);
        this.dustMesh.setColorAt(dustIdx, this._fxDust);
        dustIdx++;
      }

      // Golden Impact Hit Sparks when struck!
      if (hitFlash > 0.15 && useLod0 && sparkIdx < this.sparkMesh.instanceMatrix.count - 1) {
        for (let s = 0; s < 2; s++) {
          const ang = i * 2.1 + s * 3.14 + timeSec * 12;
          dummy.position.set(u.x + Math.cos(ang) * 0.35, wy + 0.78 + s * 0.22, u.y + Math.sin(ang) * 0.35);
          dummy.rotation.set(0.5 + s, ang, 0);
          dummy.scale.set(0.85, 0.85, 0.75);
          dummy.updateMatrix();
          this.sparkMesh.setMatrixAt(sparkIdx, dummy.matrix);
          this.sparkMesh.setColorAt(sparkIdx, this._fxSparkHit);
          sparkIdx++;
        }
      }

      // Persian Priest violet-gold conversion pillar & Egyptian Mummy cyan-gold undead aura
      if (
        useLod0 &&
        auraIdx < this.auraMesh.instanceMatrix.count &&
        ((modelKey === 'priest' && u.attackAnimTimer > 0) || modelKey === 'mummy')
      ) {
        const isMummy = modelKey === 'mummy';
        const pulse = 0.85 + Math.sin(timeSec * 8 + i) * 0.15;
        dummy.position.set(u.x, wy + 0.05, u.y);
        dummy.rotation.set(0, timeSec * 2.4, 0);
        dummy.scale.set(pulse * (isMummy ? 0.82 : 0.95), isMummy ? 0.88 : 1.35, pulse * (isMummy ? 0.82 : 0.95));
        dummy.updateMatrix();
        this.auraMesh.setMatrixAt(auraIdx, dummy.matrix);
        this.auraMesh.setColorAt(auraIdx, isMummy ? this._fxMummyAura : this._fxPriestPillar);
        auraIdx++;
      }

      if (ringIdx < this.ringMesh.instanceMatrix.count) {
        dummy.position.set(u.x, wy + 0.05, u.y);
        dummy.rotation.set(0, 0, 0);
        const rScale =
          modelKey === 'elephant_rider' || modelKey === 'chariot'
            ? 1.75
            : modelKey === 'cavalry' || modelKey === 'knight' || modelKey === 'mounted_archer'
            ? 1.3
            : 1.0;
        dummy.scale.setScalar(rScale);
        dummy.updateMatrix();
        this.ringMesh.setMatrixAt(ringIdx, dummy.matrix);
        this.ringMesh.setColorAt(ringIdx, teamC);
        ringIdx++;
      }

      const isSel = sim.selectedUnitId === u.id || this._squadSet.has(u.id);
      if (isSel && selIdx < this.selRingMesh.instanceMatrix.count) {
        const pulse = 1.0 + Math.sin(timeSec * 7) * 0.08;
        dummy.position.set(u.x, wy + 0.08, u.y);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1.35 * pulse);
        dummy.updateMatrix();
        this.selRingMesh.setMatrixAt(selIdx++, dummy.matrix);
      }

      // Idle local Villager/Miner golden `!` beacon
      if (
        u.ownerSlot === localSlot &&
        (u.type === 'villager' || u.type === 'miner') &&
        u.state === 'idle' &&
        !u.assignedTask &&
        idleIdx < this.idleMesh.instanceMatrix.count
      ) {
        const bounce = Math.abs(Math.sin(timeSec * 4.5 + i)) * 0.25;
        dummy.position.set(u.x, wy + 1.62 + bounce, u.y);
        dummy.rotation.set(0, timeSec * 2.0, 0);
        dummy.scale.setScalar(1.0);
        dummy.updateMatrix();
        this.idleMesh.setMatrixAt(idleIdx++, dummy.matrix);
      }

      // Damaged or selected unit floating 3D HP bar
      const hpRatio = u.hp / Math.max(1, u.maxHp);
      if ((hpRatio < 0.99 || isSel) && hpIdx < this.hpBgMesh.instanceMatrix.count) {
        const barY =
          modelKey === 'elephant_rider'
            ? 2.35
            : modelKey === 'cavalry' || modelKey === 'knight' || modelKey === 'chariot'
            ? 1.95
            : 1.50;
        dummy.position.set(u.x, wy + barY, u.y);
        dummy.rotation.set(-0.55, camYaw, 0);
        dummy.scale.set(0.92, 0.85, 1);
        dummy.updateMatrix();
        this.hpBgMesh.setMatrixAt(hpIdx, dummy.matrix);

        dummy.position.set(u.x, wy + barY + 0.01, u.y);
        dummy.scale.set(Math.max(0.05, 0.92 * hpRatio), 0.65, 1);
        dummy.updateMatrix();
        this.hpFillMesh.setMatrixAt(hpIdx, dummy.matrix);
        this.hpFillMesh.setColorAt(hpIdx, hpRatio > 0.55 ? this._hpGreen : hpRatio > 0.28 ? this._hpAmber : this._hpRed);
        hpIdx++;
      }
    }

    this.lod0UnitCount = totalLod0;
    this.lod1UnitCount = totalLod1;

    for (let i = 0; i < UNIT_TYPES_3D.length; i++) {
      const k = UNIT_TYPES_3D[i];
      const m0 = this.unitMeshes[k];
      const c0 = this._unitCounts[k];
      m0.count = c0;
      m0.visible = c0 > 0;
      if (c0 > 0) {
        m0.instanceMatrix.needsUpdate = true;
        if (m0.instanceColor) m0.instanceColor.needsUpdate = true;
        this.unitAnimAttrs[k].needsUpdate = true;
      }

      const m1 = this.unitMeshesLOD1[k];
      const c1 = this._unitCountsLOD1[k];
      m1.count = c1;
      m1.visible = c1 > 0;
      if (c1 > 0) {
        m1.instanceMatrix.needsUpdate = true;
        if (m1.instanceColor) m1.instanceColor.needsUpdate = true;
        this.unitAnimAttrsLOD1[k].needsUpdate = true;
      }
    }

    // 3. Parabolic 3D Arrows + Luminous Trail Streaks
    let arrowIdx = 0;
    const projs = sim.projectiles || [];
    for (let i = 0; i < projs.length && arrowIdx < 300; i++) {
      const p = projs[i];
      if (!p) continue;
      const frac = Math.max(0, Math.min(1, p.progress || 0.5));
      const arcY = Math.sin(frac * Math.PI) * 1.95;
      const pitch = Math.cos(frac * Math.PI) * -0.55;
      const py = sampleWorldHeight(world, p.x, p.y) + 0.68 + arcY;
      const yaw = Math.atan2((p.tx || p.x) - (p.sx || p.x), (p.ty || p.y) - (p.sy || p.y));
      dummy.position.set(p.x, py, p.y);
      dummy.rotation.set(pitch, yaw, 0);
      dummy.scale.setScalar(1.0);
      dummy.updateMatrix();
      this.arrowMesh.setMatrixAt(arrowIdx++, dummy.matrix);

      // Luminous fletching trail directly behind arrow
      if (!isLow && sparkIdx < this.sparkMesh.instanceMatrix.count) {
        dummy.position.set(p.x - Math.sin(yaw) * 0.42, py - Math.sin(-pitch) * 0.20, p.y - Math.cos(yaw) * 0.42);
        dummy.rotation.set(pitch, yaw, 0);
        dummy.scale.set(0.45, 0.45, 1.35);
        dummy.updateMatrix();
        this.sparkMesh.setMatrixAt(sparkIdx, dummy.matrix);
        this.sparkMesh.setColorAt(sparkIdx, this._fxArrowTrail);
        sparkIdx++;
      }
    }

    const flushPool = (mesh, count, hasColor = true) => {
      mesh.count = count;
      mesh.visible = count > 0;
      if (count > 0) {
        mesh.instanceMatrix.needsUpdate = true;
        if (hasColor && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    };

    flushPool(this.ringMesh, ringIdx, true);
    flushPool(this.selRingMesh, selIdx, false);
    flushPool(this.idleMesh, idleIdx, false);
    flushPool(this.hpBgMesh, hpIdx, false);
    flushPool(this.hpFillMesh, hpIdx, true);
    flushPool(this.fxPartMesh, fxIdx, true);
    flushPool(this.arrowMesh, arrowIdx, false);
    flushPool(this.slashMesh, slashIdx, true);
    flushPool(this.dustMesh, dustIdx, true);
    flushPool(this.sparkMesh, sparkIdx, true);
    flushPool(this.auraMesh, auraIdx, true);

    // 4. 3D Building Placement Preview (Exact 3D Building Silhouette + Footprint Tile Grid)
    const ghost = opts && opts.placementGhost;
    if (ghost && ghost.active && Number.isFinite(ghost.x) && Number.isFinite(ghost.y)) {
      const gy = sampleWorldHeight(world, ghost.x, ghost.y);
      const bKey = this.bldgMeshes[ghost.type] ? ghost.type : null;
      if (this._ghostCurrentType !== ghost.type) {
        this._ghostCurrentType = ghost.type;
        this.ghostMesh.geometry = bKey ? this.bldgMeshes[bKey].geometry : this.ghostFallbackGeom;
      }
      const fpSize = ghost.type === 'base' ? 4.0 : ghost.type === 'wall' ? 1.0 : 2.0;
      const isSingleTile = ghost.type === 'wall';
      const pulse = 0.48 + Math.sin(timeSec * 6.0) * 0.10;
      this.ghostGroup.visible = true;
      this.ghostGroup.position.set(ghost.x, gy - 0.02, ghost.y);
      this.ghostMesh.scale.set(1, 1, 1);
      this.ghostPadMesh.scale.set(fpSize, 1, fpSize);
      this.ghostBorderLines.visible = !isSingleTile;
      this.ghostBorderSingleLines.visible = isSingleTile;
      this.ghostBorderLines.scale.set(fpSize, 1, fpSize);
      this.ghostBorderSingleLines.scale.set(fpSize, 1, fpSize);

      const mainHex = ghost.valid ? 0x4ade80 : 0xf87171;
      const emHex = ghost.valid ? 0x16a34a : 0xdc2626;
      const lineHex = ghost.valid ? 0x86efac : 0xfca5a5;
      this.ghostMat.color.setHex(mainHex);
      this.ghostMat.emissive.setHex(emHex);
      this.ghostMat.opacity = pulse + 0.12;
      this.ghostPadMat.color.setHex(mainHex);
      this.ghostPadMat.opacity = ghost.valid ? 0.28 : 0.34;
      this.ghostBorderMat.color.setHex(lineHex);
    } else {
      this.ghostGroup.visible = false;
    }
  }

  dispose() {
    for (const m of Object.values(this.bldgMeshes)) m.geometry.dispose();
    for (const m of Object.values(this.unitMeshes)) m.geometry.dispose();
    for (const m of Object.values(this.unitMeshesLOD1)) m.geometry.dispose();
    this.mat.dispose();
    const pools = [
      this.ringMesh,
      this.selRingMesh,
      this.hpBgMesh,
      this.hpFillMesh,
      this.idleMesh,
      this.arrowMesh,
      this.fxPartMesh,
      this.slashMesh,
      this.dustMesh,
      this.sparkMesh,
      this.auraMesh,
    ];
    for (const p of pools) {
      p.geometry.dispose();
      p.material.dispose();
    }
    this.ghostFallbackGeom.dispose();
    this.ghostMat.dispose();
    this.ghostPadMesh.geometry.dispose();
    this.ghostPadMat.dispose();
    this.ghostBorderLines.geometry.dispose();
    if (this.ghostBorderSingleLines) this.ghostBorderSingleLines.geometry.dispose();
    this.ghostBorderMat.dispose();
    this.scene.remove(this.group);
  }
}
