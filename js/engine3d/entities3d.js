/**
 * Stretch 3D Entities & Pooled Combat FX Renderer:
 * - All 13 unique Building InstancedMeshes & 12 unique Unit InstancedMeshes
 * - Viewport-radius culling on sync (huge CPU speedup on 440x440 maps!)
 * - Pulsing Selection Rings, 3D Placement Ghost, World-Space Health Bars,
 *   Idle Villager `!` Beacons, Parabolic 3D Arrows, Priest Conversion Pillars,
 *   and Pooled Smoke/Fire Particles on damaged buildings!
 */
import * as THREE from '../vendor/three.module.min.js';
import { sampleWorldHeight } from './terrain3d.js';
import {
  BUILDING_TYPES_3D,
  UNIT_TYPES_3D,
  buildAllBuildingGeometries,
  buildAllUnitGeometries,
  createTeamMaskedMaterial,
  loadGLBGeometryOverride,
} from './models3d.js';

export class Entities3D {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.group = new THREE.Group();
    this.group.name = 'Entities3DGroup';
    this.scene.add(this.group);

    this.mat = createTeamMaskedMaterial(0.66, 0.12);
    this.bldgMeshes = {};
    this.unitMeshes = {};

    const bGeoms = buildAllBuildingGeometries();
    for (const type of BUILDING_TYPES_3D) {
      const cap = type === 'base' ? 32 : type === 'hut' ? 300 : 120;
      const m = new THREE.InstancedMesh(bGeoms[type], this.mat, cap);
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.count = 0;
      this.group.add(m);
      this.bldgMeshes[type] = m;
    }

    const uGeoms = buildAllUnitGeometries();
    for (const type of UNIT_TYPES_3D) {
      const cap = 450;
      const m = new THREE.InstancedMesh(uGeoms[type], this.mat, cap);
      m.castShadow = true;
      m.receiveShadow = false;
      m.frustumCulled = false;
      m.count = 0;
      this.group.add(m);
      this.unitMeshes[type] = m;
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
    this.group.add(this.ringMesh);

    // Bright gold pulsing selection rings for selected unit / squad / building
    const selGeom = new THREE.RingGeometry(0.46, 0.62, 18);
    selGeom.rotateX(-Math.PI / 2);
    const selMat = new THREE.MeshBasicMaterial({
      color: 0xffe066,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.selRingMesh = new THREE.InstancedMesh(selGeom, selMat, 48);
    this.selRingMesh.frustumCulled = false;
    this.selRingMesh.count = 0;
    this.group.add(this.selRingMesh);

    // World-space floating HP bar backgrounds + colored fills (instanced horizontal plates)
    const hpGeom = new THREE.PlaneGeometry(1.0, 0.16);
    const hpBgMat = new THREE.MeshBasicMaterial({ color: 0x111317, side: THREE.DoubleSide });
    const hpFillMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    this.hpBgMesh = new THREE.InstancedMesh(hpGeom, hpBgMat, 500);
    this.hpFillMesh = new THREE.InstancedMesh(hpGeom, hpFillMat, 500);
    this.hpBgMesh.frustumCulled = false;
    this.hpFillMesh.frustumCulled = false;
    this.hpBgMesh.count = 0;
    this.hpFillMesh.count = 0;
    this.group.add(this.hpBgMesh);
    this.group.add(this.hpFillMesh);

    // Idle Villager/Miner golden `!` beacons
    const idleGeom = new THREE.ConeGeometry(0.18, 0.52, 5);
    idleGeom.rotateX(Math.PI);
    const idleMat = new THREE.MeshBasicMaterial({ color: 0xffd43b });
    this.idleMesh = new THREE.InstancedMesh(idleGeom, idleMat, 120);
    this.idleMesh.frustumCulled = false;
    this.idleMesh.count = 0;
    this.group.add(this.idleMesh);

    // 3D Parabolic Arrows
    const arrowGeom = new THREE.BoxGeometry(0.06, 0.06, 0.62);
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffe49e });
    this.arrowMesh = new THREE.InstancedMesh(arrowGeom, arrowMat, 300);
    this.arrowMesh.frustumCulled = false;
    this.arrowMesh.count = 0;
    this.group.add(this.arrowMesh);

    // Pooled 3D Fire & Smoke Cubes on damaged buildings (<60% smoke, <30% flames)
    const partGeom = new THREE.DodecahedronGeometry(0.22, 0);
    const partMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78 });
    this.fxPartMesh = new THREE.InstancedMesh(partGeom, partMat, 220);
    this.fxPartMesh.frustumCulled = false;
    this.fxPartMesh.count = 0;
    this.group.add(this.fxPartMesh);

    // 3D Building Placement Ghost Preview
    const ghostGeom = new THREE.BoxGeometry(2.0, 1.4, 2.0);
    ghostGeom.translate(0, 0.7, 0);
    this.ghostMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.42,
      wireframe: false,
      depthWrite: false,
    });
    this.ghostMesh = new THREE.Mesh(ghostGeom, this.ghostMat);
    this.ghostMesh.visible = false;
    this.group.add(this.ghostMesh);

    // Scratch objects (ZERO per-frame GC allocations!)
    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();
    this._slotColors = [];
    this._bldgCounts = {};
    this._unitCounts = {};
    this._squadSet = new Set();
    this._hpGreen = new THREE.Color(0x4ade80);
    this._hpAmber = new THREE.Color(0xfacc15);
    this._hpRed = new THREE.Color(0xf87171);
    this._fxFire = new THREE.Color(0xff6b1a);
    this._fxSmoke = new THREE.Color(0x555b64);
  }

  /**
   * Stretch: Hot-swap any building or unit mesh with an external .glb 3D model!
   */
  async registerGLBModel(kind, type, url, scale = 1.0) {
    const geom = await loadGLBGeometryOverride(url, scale);
    const dict = kind === 'building' ? this.bldgMeshes : this.unitMeshes;
    if (dict[type]) {
      dict[type].geometry.dispose();
      dict[type].geometry = geom;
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
    const world = this.world;
    const players = sim.players || [];
    const dummy = this._dummy;
    const focusX = opts ? opts.focusX : world.width * 0.5;
    const focusZ = opts ? opts.focusZ : world.height * 0.5;
    const cullR = opts && opts.cullRadius ? opts.cullRadius : 78;
    const cullR2 = cullR * cullR;
    const fogEnabled = Boolean(opts && opts.fogEnabled);
    const camYaw = opts && typeof opts.camYaw === 'number' ? opts.camYaw : 0;
    const explored = world.explored;
    const wWidth = world.width;
    const localSlot = sim.localSlot || 1;

    // Reset counts
    for (let i = 0; i < BUILDING_TYPES_3D.length; i++) this._bldgCounts[BUILDING_TYPES_3D[i]] = 0;
    for (let i = 0; i < UNIT_TYPES_3D.length; i++) this._unitCounts[UNIT_TYPES_3D[i]] = 0;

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

    // 1. Buildings (viewport culled + damage fire/smoke + selection ring + HP bars)
    const bldgs = sim.buildings || [];
    for (let i = 0; i < bldgs.length; i++) {
      const b = bldgs[i];
      if (!b || b.hp <= 0) continue;
      const dx = b.x - focusX;
      const dz = b.y - focusZ;
      if (dx * dx + dz * dz > cullR2) continue;

      if (fogEnabled && b.ownerSlot !== localSlot && explored) {
        const idxT = Math.floor(b.y) * wWidth + Math.floor(b.x);
        if (!explored[idxT]) continue;
      }

      const mesh = this.bldgMeshes[b.type] || this.bldgMeshes.training_grounds;
      const key = this.bldgMeshes[b.type] ? b.type : 'training_grounds';
      const idx = this._bldgCounts[key];
      if (idx >= mesh.instanceMatrix.count) continue;

      const cy = sampleWorldHeight(world, b.x, b.y);
      const buildScaleY = b.underConstruction
        ? Math.max(0.24, 1 - (b.buildRemaining || 0) / Math.max(1, b.buildTotal || 10))
        : 1.0;

      dummy.position.set(b.x, cy - 0.04, b.y);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, buildScaleY, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      mesh.setColorAt(idx, this._getSlotColor(players, b.ownerSlot));
      this._bldgCounts[key] = idx + 1;

      const isSel = sim.selectedBuildingId === b.id;
      if (isSel && selIdx < this.selRingMesh.instanceMatrix.count) {
        const pulse = 1.0 + Math.sin(timeSec * 6) * 0.06;
        dummy.position.set(b.x, cy + 0.08, b.y);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(((b.radius || 1.1) * 2.2) * pulse);
        dummy.updateMatrix();
        this.selRingMesh.setMatrixAt(selIdx++, dummy.matrix);
      }

      const hpRatio = b.hp / Math.max(1, b.maxHp);
      if ((hpRatio < 0.99 || isSel || b.underConstruction) && hpIdx < this.hpBgMesh.instanceMatrix.count) {
        const barH = b.type === 'base' ? 4.6 : b.type === 'archer_tower' ? 3.9 : 2.5;
        const barW = b.type === 'base' ? 2.6 : 1.5;
        dummy.position.set(b.x, cy + barH, b.y);
        dummy.rotation.set(-0.55, camYaw, 0);
        dummy.scale.set(barW, 1.1, 1);
        dummy.updateMatrix();
        this.hpBgMesh.setMatrixAt(hpIdx, dummy.matrix);

        const fillW = Math.max(0.05, barW * hpRatio);
        dummy.position.set(b.x, cy + barH + 0.01, b.y);
        dummy.scale.set(fillW, 0.82, 1);
        dummy.updateMatrix();
        this.hpFillMesh.setMatrixAt(hpIdx, dummy.matrix);
        this.hpFillMesh.setColorAt(hpIdx, hpRatio > 0.55 ? this._hpGreen : hpRatio > 0.28 ? this._hpAmber : this._hpRed);
        hpIdx++;
      }

      // Dynamic 3D smoke (<60% HP) & rising fire (<30% HP) particles
      if (hpRatio < 0.60 && fxIdx < this.fxPartMesh.instanceMatrix.count - 2) {
        const pCount = hpRatio < 0.30 ? 3 : 1;
        for (let k = 0; k < pCount; k++) {
          const ph = (timeSec * 1.6 + i * 0.73 + k * 0.33) % 1.0;
          const ox = Math.sin(ph * 6.2 + k * 2) * 0.45;
          const oz = Math.cos(ph * 5.4 + i) * 0.45;
          dummy.position.set(b.x + ox, cy + 1.1 + ph * 1.9, b.y + oz);
          dummy.rotation.set(ph * 3, ph * 2, 0);
          dummy.scale.setScalar((1 - ph * 0.5) * (hpRatio < 0.30 && k === 0 ? 1.15 : 0.9));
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
      m.count = this._bldgCounts[k];
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }

    // 2. Units (viewport culled + 12 distinct 3D models + idle `!` + selection + HP bars)
    const units = sim.units || [];
    let ringIdx = 0;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u || (u.hp <= 0 && !u.undead)) continue;
      const dx = u.x - focusX;
      const dz = u.y - focusZ;
      if (dx * dx + dz * dz > cullR2) continue;

      if (fogEnabled && u.ownerSlot !== localSlot && explored) {
        const idxT = Math.floor(u.y) * wWidth + Math.floor(u.x);
        if (!explored[idxT]) continue;
      }

      let modelKey = u.type;
      if (u.undead) modelKey = 'mummy';
      else if (u.type === 'archer' && u.isMountedArcher) modelKey = 'mounted_archer';
      if (!this.unitMeshes[modelKey]) modelKey = 'melee';

      const mesh = this.unitMeshes[modelKey];
      const idx = this._unitCounts[modelKey];
      if (idx >= mesh.instanceMatrix.count) continue;

      const wy = sampleWorldHeight(world, u.x, u.y);
      const moving = u.state === 'moving' || u.state === 'chasing' || u.state === 'returning';
      const phase = (u.walkPhase || 0) + timeSec * 10;
      const bob = moving ? Math.abs(Math.sin(phase)) * 0.14 : Math.sin(timeSec * 3 + i) * 0.025;
      const lunge = u.attackAnimTimer > 0 ? Math.sin((u.attackAnimTimer / 0.35) * Math.PI) * 0.28 : 0;
      const yaw = u.moveDest
        ? Math.atan2(u.moveDest.x - u.x, u.moveDest.y - u.y)
        : (u.facing >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5);

      dummy.position.set(u.x, wy + bob, u.y);
      dummy.rotation.set(lunge * 0.72, yaw, moving ? Math.sin(phase) * 0.06 : 0);
      dummy.scale.setScalar(u.type === 'knight' || u.type === 'spartan' ? 1.12 : 1.0);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);

      const teamC = this._getSlotColor(players, u.ownerSlot);
      if (u.hitFlashTimer && u.hitFlashTimer > 0) {
        this._color.setRGB(1.0, 0.98, 0.90);
        mesh.setColorAt(idx, this._color);
      } else {
        mesh.setColorAt(idx, teamC);
      }
      this._unitCounts[modelKey] = idx + 1;

      if (ringIdx < this.ringMesh.instanceMatrix.count) {
        dummy.position.set(u.x, wy + 0.05, u.y);
        dummy.rotation.set(0, 0, 0);
        const rScale = modelKey === 'elephant_rider' || modelKey === 'chariot' ? 1.75 : (modelKey === 'cavalry' || modelKey === 'knight' || modelKey === 'mounted_archer' ? 1.3 : 1.0);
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
        dummy.position.set(u.x, wy + 1.55 + bounce, u.y);
        dummy.rotation.set(0, timeSec * 2.0, 0);
        dummy.scale.setScalar(1.0);
        dummy.updateMatrix();
        this.idleMesh.setMatrixAt(idleIdx++, dummy.matrix);
      }

      // Damaged or selected unit floating 3D HP bar
      const hpRatio = u.hp / Math.max(1, u.maxHp);
      if ((hpRatio < 0.99 || isSel) && hpIdx < this.hpBgMesh.instanceMatrix.count) {
        const barY = modelKey === 'elephant_rider' ? 2.3 : (modelKey === 'cavalry' || modelKey === 'knight' || modelKey === 'chariot' ? 1.9 : 1.45);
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

    for (let i = 0; i < UNIT_TYPES_3D.length; i++) {
      const k = UNIT_TYPES_3D[i];
      const m = this.unitMeshes[k];
      m.count = this._unitCounts[k];
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }

    this.ringMesh.count = ringIdx;
    this.ringMesh.instanceMatrix.needsUpdate = true;
    if (this.ringMesh.instanceColor) this.ringMesh.instanceColor.needsUpdate = true;

    this.selRingMesh.count = selIdx;
    this.selRingMesh.instanceMatrix.needsUpdate = true;

    this.idleMesh.count = idleIdx;
    this.idleMesh.instanceMatrix.needsUpdate = true;

    this.hpBgMesh.count = hpIdx;
    this.hpBgMesh.instanceMatrix.needsUpdate = true;
    this.hpFillMesh.count = hpIdx;
    this.hpFillMesh.instanceMatrix.needsUpdate = true;
    if (this.hpFillMesh.instanceColor) this.hpFillMesh.instanceColor.needsUpdate = true;

    this.fxPartMesh.count = fxIdx;
    this.fxPartMesh.instanceMatrix.needsUpdate = true;
    if (this.fxPartMesh.instanceColor) this.fxPartMesh.instanceColor.needsUpdate = true;

    // 3. Parabolic 3D Arrows
    let arrowIdx = 0;
    const projs = sim.projectiles || [];
    for (let i = 0; i < projs.length && arrowIdx < 300; i++) {
      const p = projs[i];
      if (!p) continue;
      const frac = Math.max(0, Math.min(1, p.progress || 0.5));
      const arcY = Math.sin(frac * Math.PI) * 1.9;
      const pitch = Math.cos(frac * Math.PI) * -0.55;
      const py = sampleWorldHeight(world, p.x, p.y) + 0.65 + arcY;
      const yaw = Math.atan2((p.tx || p.x) - (p.sx || p.x), (p.ty || p.y) - (p.sy || p.y));
      dummy.position.set(p.x, py, p.y);
      dummy.rotation.set(pitch, yaw, 0);
      dummy.scale.setScalar(1.0);
      dummy.updateMatrix();
      this.arrowMesh.setMatrixAt(arrowIdx++, dummy.matrix);
    }
    this.arrowMesh.count = arrowIdx;
    this.arrowMesh.instanceMatrix.needsUpdate = true;

    // 4. 3D Building Placement Ghost
    const ghost = opts && opts.placementGhost;
    if (ghost && ghost.active) {
      const gy = sampleWorldHeight(world, ghost.x, ghost.y);
      const sz = ghost.type === 'base' ? 1.85 : 1.0;
      this.ghostMesh.visible = true;
      this.ghostMesh.position.set(ghost.x, gy + 0.04, ghost.y);
      this.ghostMesh.scale.set(sz, sz, sz);
      this.ghostMat.color.setHex(ghost.valid ? 0x4ade80 : 0xf87171);
    } else {
      this.ghostMesh.visible = false;
    }
  }

  dispose() {
    for (const m of Object.values(this.bldgMeshes)) m.geometry.dispose();
    for (const m of Object.values(this.unitMeshes)) m.geometry.dispose();
    this.mat.dispose();
    this.ringMesh.geometry.dispose();
    this.ringMesh.material.dispose();
    this.selRingMesh.geometry.dispose();
    this.selRingMesh.material.dispose();
    this.hpBgMesh.geometry.dispose();
    this.hpBgMesh.material.dispose();
    this.hpFillMesh.geometry.dispose();
    this.hpFillMesh.material.dispose();
    this.idleMesh.geometry.dispose();
    this.idleMesh.material.dispose();
    this.arrowMesh.geometry.dispose();
    this.arrowMesh.material.dispose();
    this.fxPartMesh.geometry.dispose();
    this.fxPartMesh.material.dispose();
    this.ghostMesh.geometry.dispose();
    this.ghostMat.dispose();
    this.scene.remove(this.group);
  }
}
