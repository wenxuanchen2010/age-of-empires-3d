/**
 * Stylized Low-Poly 3D Buildings & Animated Units Renderer via InstancedMesh.
 * Uses a custom per-vertex `aTeamMask` attribute (0 = natural stone/wood/armor,
 * 1 = team banner/roof/cape/shield) so every archetype renders in 1 GPU draw call!
 */
import * as THREE from '../vendor/three.module.min.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { sampleWorldHeight } from './terrain3d.js';

function tagGeom(geom, r, g, b, teamMask = 0.0) {
  const nonIndexed = geom.index ? geom.toNonIndexed() : geom;
  const count = nonIndexed.attributes.position.count;
  const colors = new Float32Array(count * 3);
  const masks = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
    masks[i] = teamMask;
  }
  nonIndexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  nonIndexed.setAttribute('aTeamMask', new THREE.BufferAttribute(masks, 1));
  // Strip UVs if inconsistent across primitives before merge
  if (nonIndexed.attributes.uv) nonIndexed.deleteAttribute('uv');
  if (nonIndexed !== geom) geom.dispose();
  return nonIndexed;
}

function finalizeMerged(parts) {
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
}

export function createTeamMaskedMaterial(roughness = 0.72, metalness = 0.08) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness,
    metalness,
    flatShading: true,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aTeamMask;')
      .replace(
        '#include <color_vertex>',
        `#if defined( USE_COLOR_ALPHA )
           vColor = vec4( 1.0 );
         #elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
           vColor = vec3( 1.0 );
         #endif
         #ifdef USE_COLOR
           vColor.xyz = color.xyz;
         #endif
         #ifdef USE_INSTANCING_COLOR
           vColor.xyz = mix( vColor.xyz, instanceColor.xyz, aTeamMask );
         #endif`
      );
  };
  return mat;
}

// =========================================================================
// 3D BUILDING ARCHETYPES (Stylized Low-Poly Miniatures)
// =========================================================================
function buildBaseGeom() {
  const parts = [];
  // Stone courtyard plinth
  const plinth = new THREE.BoxGeometry(3.6, 0.35, 3.6);
  plinth.translate(0, 0.18, 0);
  parts.push(tagGeom(plinth, 0.62, 0.59, 0.53, 0));

  // Central keep
  const keep = new THREE.BoxGeometry(2.1, 1.9, 2.1);
  keep.translate(0, 1.25, 0);
  parts.push(tagGeom(keep, 0.78, 0.75, 0.68, 0));

  // Keep pyramidal team roof
  const roof = new THREE.ConeGeometry(1.65, 1.05, 4);
  roof.rotateY(Math.PI / 4);
  roof.translate(0, 2.72, 0);
  parts.push(tagGeom(roof, 1, 1, 1, 0.92));

  // 4 corner towers with team spires
  const corners = [[-1.35, -1.35], [1.35, -1.35], [-1.35, 1.35], [1.35, 1.35]];
  for (const [cx, cz] of corners) {
    const t = new THREE.CylinderGeometry(0.42, 0.48, 1.65, 6);
    t.translate(cx, 1.02, cz);
    parts.push(tagGeom(t, 0.74, 0.71, 0.64, 0));

    const cap = new THREE.ConeGeometry(0.54, 0.75, 6);
    cap.translate(cx, 2.22, cz);
    parts.push(tagGeom(cap, 1, 1, 1, 0.95));
  }

  // Flagpole + waving team banner
  const pole = new THREE.CylinderGeometry(0.05, 0.05, 1.4, 5);
  pole.translate(0, 3.75, 0);
  parts.push(tagGeom(pole, 0.38, 0.28, 0.18, 0));

  const flag = new THREE.BoxGeometry(0.85, 0.45, 0.08);
  flag.translate(0.42, 4.18, 0);
  parts.push(tagGeom(flag, 1, 1, 1, 1.0));

  return finalizeMerged(parts);
}

function buildHouseGeom() {
  const parts = [];
  const wall = new THREE.BoxGeometry(1.45, 0.95, 1.45);
  wall.translate(0, 0.48, 0);
  parts.push(tagGeom(wall, 0.80, 0.72, 0.58, 0));

  const roof = new THREE.ConeGeometry(1.22, 0.95, 4);
  roof.rotateY(Math.PI / 4);
  roof.translate(0, 1.42, 0);
  parts.push(tagGeom(roof, 0.72, 0.48, 0.24, 0.45));

  const door = new THREE.BoxGeometry(0.36, 0.52, 0.10);
  door.translate(0, 0.26, 0.74);
  parts.push(tagGeom(door, 0.36, 0.23, 0.14, 0));
  return finalizeMerged(parts);
}

function buildTowerGeom() {
  const parts = [];
  const shaft = new THREE.CylinderGeometry(0.56, 0.74, 2.55, 8);
  shaft.translate(0, 1.28, 0);
  parts.push(tagGeom(shaft, 0.72, 0.69, 0.64, 0));

  const deck = new THREE.BoxGeometry(1.45, 0.35, 1.45);
  deck.translate(0, 2.65, 0);
  parts.push(tagGeom(deck, 0.58, 0.54, 0.48, 0));

  const spire = new THREE.ConeGeometry(0.92, 0.85, 4);
  spire.rotateY(Math.PI / 4);
  spire.translate(0, 3.25, 0);
  parts.push(tagGeom(spire, 1, 1, 1, 0.92));
  return finalizeMerged(parts);
}

function buildMilitaryHallGeom() {
  const parts = [];
  const base = new THREE.BoxGeometry(1.85, 0.28, 1.85);
  base.translate(0, 0.14, 0);
  parts.push(tagGeom(base, 0.55, 0.52, 0.46, 0));

  const body = new THREE.BoxGeometry(1.62, 1.15, 1.45);
  body.translate(0, 0.82, 0);
  parts.push(tagGeom(body, 0.68, 0.56, 0.40, 0));

  const roof = new THREE.CylinderGeometry(0.05, 1.15, 0.82, 4);
  roof.rotateY(Math.PI / 4);
  roof.scale(1.15, 1, 0.95);
  roof.translate(0, 1.78, 0);
  parts.push(tagGeom(roof, 1, 1, 1, 0.88));

  const banner = new THREE.BoxGeometry(0.52, 0.34, 0.08);
  banner.translate(0.32, 2.38, 0);
  parts.push(tagGeom(banner, 1, 1, 1, 1.0));
  return finalizeMerged(parts);
}

function buildMonumentGeom() {
  // Distinctive dome + pillars for special faction buildings (Agoge, Mosque, Cart, Elephant)
  const parts = [];
  const base = new THREE.BoxGeometry(1.9, 0.32, 1.9);
  base.translate(0, 0.16, 0);
  parts.push(tagGeom(base, 0.82, 0.80, 0.74, 0));

  const body = new THREE.CylinderGeometry(0.82, 0.92, 1.15, 8);
  body.translate(0, 0.88, 0);
  parts.push(tagGeom(body, 0.86, 0.84, 0.78, 0));

  const dome = new THREE.SphereGeometry(0.84, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
  dome.translate(0, 1.44, 0);
  parts.push(tagGeom(dome, 1, 1, 1, 0.95));

  const finial = new THREE.ConeGeometry(0.14, 0.55, 5);
  finial.translate(0, 2.45, 0);
  parts.push(tagGeom(finial, 0.95, 0.78, 0.25, 0));
  return finalizeMerged(parts);
}

function buildFarmMineGeom() {
  const parts = [];
  const pad = new THREE.BoxGeometry(1.75, 0.18, 1.75);
  pad.translate(0, 0.09, 0);
  parts.push(tagGeom(pad, 0.62, 0.48, 0.26, 0));

  const crop1 = new THREE.BoxGeometry(1.5, 0.24, 0.32);
  crop1.translate(0, 0.28, -0.45);
  parts.push(tagGeom(crop1, 0.84, 0.72, 0.26, 0));

  const crop2 = new THREE.BoxGeometry(1.5, 0.24, 0.32);
  crop2.translate(0, 0.28, 0.05);
  parts.push(tagGeom(crop2, 0.78, 0.66, 0.24, 0));

  const shed = new THREE.BoxGeometry(0.65, 0.75, 0.65);
  shed.translate(0.42, 0.52, 0.45);
  parts.push(tagGeom(shed, 0.54, 0.38, 0.24, 0));

  const shedRoof = new THREE.ConeGeometry(0.58, 0.48, 4);
  shedRoof.rotateY(Math.PI / 4);
  shedRoof.translate(0.42, 1.12, 0.45);
  parts.push(tagGeom(shedRoof, 1, 1, 1, 0.80));
  return finalizeMerged(parts);
}

// =========================================================================
// 3D UNIT ARCHETYPES (High-contrast silhouettes at 1080p)
// =========================================================================
function buildInfantryGeom() {
  const parts = [];
  // Torso tunic (team color)
  const torso = new THREE.CylinderGeometry(0.18, 0.22, 0.50, 6);
  torso.translate(0, 0.50, 0);
  parts.push(tagGeom(torso, 1, 1, 1, 0.95));

  // Legs
  const legL = new THREE.BoxGeometry(0.11, 0.30, 0.11);
  legL.translate(-0.09, 0.15, 0);
  parts.push(tagGeom(legL, 0.28, 0.24, 0.20, 0));
  const legR = new THREE.BoxGeometry(0.11, 0.30, 0.11);
  legR.translate(0.09, 0.15, 0);
  parts.push(tagGeom(legR, 0.28, 0.24, 0.20, 0));

  // Head + steel helmet
  const head = new THREE.DodecahedronGeometry(0.15, 0);
  head.translate(0, 0.90, 0);
  parts.push(tagGeom(head, 0.88, 0.74, 0.60, 0));

  const helm = new THREE.ConeGeometry(0.19, 0.20, 6);
  helm.translate(0, 1.04, 0);
  parts.push(tagGeom(helm, 0.72, 0.76, 0.82, 0));

  // Shield (team colored)
  const shield = new THREE.BoxGeometry(0.08, 0.44, 0.34);
  shield.translate(-0.24, 0.54, 0.14);
  parts.push(tagGeom(shield, 1, 1, 1, 0.88));

  // Raised steel blade
  const sword = new THREE.BoxGeometry(0.07, 0.68, 0.07);
  sword.rotateX(0.45);
  sword.translate(0.24, 0.76, 0.22);
  parts.push(tagGeom(sword, 0.88, 0.92, 0.98, 0));

  return finalizeMerged(parts);
}

function buildArcherGeom() {
  const parts = [];
  const torso = new THREE.CylinderGeometry(0.16, 0.20, 0.48, 6);
  torso.translate(0, 0.48, 0);
  parts.push(tagGeom(torso, 1, 1, 1, 0.92));

  const legs = new THREE.BoxGeometry(0.24, 0.28, 0.14);
  legs.translate(0, 0.14, 0);
  parts.push(tagGeom(legs, 0.30, 0.24, 0.18, 0));

  const head = new THREE.DodecahedronGeometry(0.14, 0);
  head.translate(0, 0.86, 0);
  parts.push(tagGeom(head, 0.88, 0.74, 0.60, 0));

  // Hood / feather cap
  const hood = new THREE.ConeGeometry(0.17, 0.24, 5);
  hood.rotateX(-0.25);
  hood.translate(0, 1.00, -0.04);
  parts.push(tagGeom(hood, 1, 1, 1, 0.95));

  // Bow arc held forward
  const bow = new THREE.TorusGeometry(0.28, 0.04, 4, 8, Math.PI);
  bow.rotateY(Math.PI / 2);
  bow.rotateZ(-Math.PI / 2);
  bow.translate(0.18, 0.58, 0.24);
  parts.push(tagGeom(bow, 0.56, 0.36, 0.16, 0));

  return finalizeMerged(parts);
}

function buildCavalryGeom() {
  const parts = [];
  // Horse body
  const hBody = new THREE.BoxGeometry(0.42, 0.38, 0.92);
  hBody.translate(0, 0.56, 0);
  parts.push(tagGeom(hBody, 0.48, 0.31, 0.18, 0));

  // Team caparison / saddlecloth
  const saddle = new THREE.BoxGeometry(0.46, 0.22, 0.46);
  saddle.translate(0, 0.64, -0.04);
  parts.push(tagGeom(saddle, 1, 1, 1, 0.96));

  // Horse neck + head
  const neck = new THREE.BoxGeometry(0.20, 0.40, 0.22);
  neck.rotateX(0.35);
  neck.translate(0, 0.84, 0.42);
  parts.push(tagGeom(neck, 0.44, 0.28, 0.16, 0));

  // 4 horse legs
  const legPos = [[-0.14, 0.32], [0.14, 0.32], [-0.14, -0.32], [0.14, -0.32]];
  for (const [lx, lz] of legPos) {
    const leg = new THREE.BoxGeometry(0.09, 0.42, 0.09);
    leg.translate(lx, 0.21, lz);
    parts.push(tagGeom(leg, 0.36, 0.23, 0.14, 0));
  }

  // Rider torso + helm + lance
  const rider = new THREE.CylinderGeometry(0.16, 0.20, 0.46, 6);
  rider.translate(0, 1.00, -0.04);
  parts.push(tagGeom(rider, 1, 1, 1, 0.95));

  const rHead = new THREE.DodecahedronGeometry(0.14, 0);
  rHead.translate(0, 1.34, -0.04);
  parts.push(tagGeom(rHead, 0.78, 0.80, 0.85, 0));

  const lance = new THREE.CylinderGeometry(0.03, 0.05, 1.25, 5);
  lance.rotateX(Math.PI / 2 - 0.32);
  lance.translate(0.24, 1.08, 0.48);
  parts.push(tagGeom(lance, 0.85, 0.88, 0.92, 0));

  return finalizeMerged(parts);
}

function buildHeavyGeom() {
  // Large war elephant / chariot silhouette
  const parts = [];
  const body = new THREE.BoxGeometry(0.88, 0.78, 1.22);
  body.translate(0, 0.78, 0);
  parts.push(tagGeom(body, 0.46, 0.45, 0.44, 0));

  const howdah = new THREE.BoxGeometry(0.68, 0.45, 0.68);
  howdah.translate(0, 1.32, 0);
  parts.push(tagGeom(howdah, 1, 1, 1, 0.96));

  const tuskL = new THREE.ConeGeometry(0.07, 0.56, 5);
  tuskL.rotateX(Math.PI / 2 - 0.35);
  tuskL.translate(-0.22, 0.62, 0.82);
  parts.push(tagGeom(tuskL, 0.96, 0.94, 0.84, 0));
  const tuskR = new THREE.ConeGeometry(0.07, 0.56, 5);
  tuskR.rotateX(Math.PI / 2 - 0.35);
  tuskR.translate(0.22, 0.62, 0.82);
  parts.push(tagGeom(tuskR, 0.96, 0.94, 0.84, 0));

  const legs = [[-0.28, 0.38], [0.28, 0.38], [-0.28, -0.38], [0.28, -0.38]];
  for (const [lx, lz] of legs) {
    const leg = new THREE.CylinderGeometry(0.14, 0.16, 0.48, 6);
    leg.translate(lx, 0.24, lz);
    parts.push(tagGeom(leg, 0.40, 0.39, 0.38, 0));
  }
  return finalizeMerged(parts);
}

function buildWorkerGeom() {
  const parts = [];
  const torso = new THREE.CylinderGeometry(0.15, 0.20, 0.44, 6);
  torso.translate(0, 0.44, 0);
  parts.push(tagGeom(torso, 1, 1, 1, 0.88));

  const legs = new THREE.BoxGeometry(0.22, 0.24, 0.14);
  legs.translate(0, 0.12, 0);
  parts.push(tagGeom(legs, 0.36, 0.28, 0.20, 0));

  const head = new THREE.DodecahedronGeometry(0.14, 0);
  head.translate(0, 0.78, 0);
  parts.push(tagGeom(head, 0.88, 0.74, 0.60, 0));

  // Wide straw/miner hat
  const hat = new THREE.ConeGeometry(0.26, 0.14, 7);
  hat.translate(0, 0.92, 0);
  parts.push(tagGeom(hat, 0.86, 0.74, 0.40, 0));
  return finalizeMerged(parts);
}

function classifyBuilding(type) {
  if (type === 'base') return 'base';
  if (type === 'hut') return 'house';
  if (type === 'archer_tower') return 'tower';
  if (type === 'farm' || type === 'mine' || type === 'gold_mine') return 'farmMine';
  if (type === 'agoge' || type === 'mosque' || type === 'cart_grounds' || type === 'elephant_training') return 'monument';
  return 'military';
}

function classifyUnit(u) {
  const t = u.type;
  if (t === 'villager' || t === 'miner') return 'worker';
  if (t === 'elephant_rider' || t === 'chariot') return 'heavy';
  if (t === 'cavalry' || t === 'knight') return 'cavalry';
  if (t === 'archer') return 'archer';
  return 'infantry';
}

export class Entities3D {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.group = new THREE.Group();
    this.group.name = 'Entities3DGroup';
    this.scene.add(this.group);

    this.mat = createTeamMaskedMaterial(0.68, 0.12);
    this.bldgMeshes = {};
    this.unitMeshes = {};

    const bldgSpecs = {
      base: [buildBaseGeom(), 40],
      house: [buildHouseGeom(), 160],
      tower: [buildTowerGeom(), 120],
      military: [buildMilitaryHallGeom(), 140],
      monument: [buildMonumentGeom(), 100],
      farmMine: [buildFarmMineGeom(), 160],
    };
    for (const [key, [geom, cap]] of Object.entries(bldgSpecs)) {
      const m = new THREE.InstancedMesh(geom, this.mat, cap);
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.count = 0;
      this.group.add(m);
      this.bldgMeshes[key] = m;
    }

    const unitSpecs = {
      worker: [buildWorkerGeom(), 400],
      infantry: [buildInfantryGeom(), 600],
      archer: [buildArcherGeom(), 600],
      cavalry: [buildCavalryGeom(), 600],
      heavy: [buildHeavyGeom(), 300],
    };
    for (const [key, [geom, cap]] of Object.entries(unitSpecs)) {
      const m = new THREE.InstancedMesh(geom, this.mat, cap);
      m.castShadow = true;
      m.receiveShadow = false;
      m.frustumCulled = false;
      m.count = 0;
      this.group.add(m);
      this.unitMeshes[key] = m;
    }

    // Instanced team-color selection / ground rings under units for instant readability
    const ringGeom = new THREE.RingGeometry(0.32, 0.44, 12);
    ringGeom.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    this.ringMesh = new THREE.InstancedMesh(ringGeom, ringMat, 1200);
    this.ringMesh.frustumCulled = false;
    this.ringMesh.count = 0;
    this.group.add(this.ringMesh);

    // Instanced 3D combat projectiles (arrows)
    const arrowGeom = new THREE.BoxGeometry(0.06, 0.06, 0.55);
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffe49e });
    this.arrowMesh = new THREE.InstancedMesh(arrowGeom, arrowMat, 300);
    this.arrowMesh.frustumCulled = false;
    this.arrowMesh.count = 0;
    this.group.add(this.arrowMesh);

    // Pre-allocated scratch math objects (ZERO per-frame GC allocations!)
    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();
    this._slotColors = [];
    this._bldgCounts = {};
    this._unitCounts = {};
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

  sync(sim, timeSec) {
    const world = this.world;
    const players = sim.players || [];
    const dummy = this._dummy;

    // Reset counts
    for (const k in this.bldgMeshes) this._bldgCounts[k] = 0;
    for (const k in this.unitMeshes) this._unitCounts[k] = 0;

    // 1. Buildings
    const bldgs = sim.buildings || [];
    for (let i = 0; i < bldgs.length; i++) {
      const b = bldgs[i];
      if (!b || b.hp <= 0) continue;
      const arch = classifyBuilding(b.type);
      const mesh = this.bldgMeshes[arch];
      const idx = this._bldgCounts[arch];
      if (idx >= mesh.instanceMatrix.count) continue;

      const cx = b.x;
      const cz = b.y;
      const cy = sampleWorldHeight(world, cx, cz);
      const buildScaleY = b.underConstruction
        ? Math.max(0.25, 1 - (b.buildRemaining || 0) / Math.max(1, b.buildTotal || 10))
        : 1.0;

      dummy.position.set(cx, cy - 0.04, cz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, buildScaleY, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      mesh.setColorAt(idx, this._getSlotColor(players, b.ownerSlot));
      this._bldgCounts[arch] = idx + 1;
    }

    for (const k in this.bldgMeshes) {
      const m = this.bldgMeshes[k];
      m.count = this._bldgCounts[k];
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }

    // 2. Units + Ground Rings
    const units = sim.units || [];
    let ringIdx = 0;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u || (u.hp <= 0 && !u.undead)) continue;
      const arch = classifyUnit(u);
      const mesh = this.unitMeshes[arch];
      const idx = this._unitCounts[arch];
      if (idx >= mesh.instanceMatrix.count) continue;

      const wy = sampleWorldHeight(world, u.x, u.y);
      const moving = u.state === 'moving' || u.state === 'chasing' || u.state === 'returning';
      const phase = (u.walkPhase || 0) + timeSec * 10;
      const bob = moving ? Math.abs(Math.sin(phase)) * 0.14 : Math.sin(timeSec * 3 + i) * 0.025;
      const lunge = u.attackAnimTimer > 0 ? Math.sin((u.attackAnimTimer / 0.35) * Math.PI) * 0.25 : 0;
      const yaw = u.moveDest
        ? Math.atan2(u.moveDest.x - u.x, u.moveDest.y - u.y)
        : (u.facing >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5);

      dummy.position.set(u.x, wy + bob, u.y);
      dummy.rotation.set(lunge * 0.7, yaw, 0);
      const sc = u.type === 'knight' || u.type === 'spartan' ? 1.15 : 1.0;
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);

      // Hit-flash white override or undead mummy teal tint or normal team color
      const teamC = this._getSlotColor(players, u.ownerSlot);
      if (u.hitFlashTimer && u.hitFlashTimer > 0) {
        this._color.setRGB(1.0, 0.98, 0.90);
        mesh.setColorAt(idx, this._color);
      } else if (u.undead) {
        this._color.setRGB(0.28, 0.85, 0.78);
        mesh.setColorAt(idx, this._color);
      } else {
        mesh.setColorAt(idx, teamC);
      }
      this._unitCounts[arch] = idx + 1;

      if (ringIdx < this.ringMesh.instanceMatrix.count) {
        dummy.position.set(u.x, wy + 0.05, u.y);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(arch === 'heavy' ? 1.75 : (arch === 'cavalry' ? 1.3 : 1.0));
        dummy.updateMatrix();
        this.ringMesh.setMatrixAt(ringIdx, dummy.matrix);
        this.ringMesh.setColorAt(ringIdx, teamC);
        ringIdx++;
      }
    }

    for (const k in this.unitMeshes) {
      const m = this.unitMeshes[k];
      m.count = this._unitCounts[k];
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.ringMesh.count = ringIdx;
    this.ringMesh.instanceMatrix.needsUpdate = true;
    if (this.ringMesh.instanceColor) this.ringMesh.instanceColor.needsUpdate = true;

    // 3. Projectiles (live sim.projectiles!)
    let arrowIdx = 0;
    const projs = sim.projectiles || [];
    for (let i = 0; i < projs.length && arrowIdx < 300; i++) {
      const p = projs[i];
      if (!p) continue;
      const frac = Math.max(0, Math.min(1, p.progress || 0.5));
      const arcY = Math.sin(frac * Math.PI) * 1.8;
      const py = sampleWorldHeight(world, p.x, p.y) + 0.65 + arcY;
      const yaw = Math.atan2((p.tx || p.x) - (p.sx || p.x), (p.ty || p.y) - (p.sy || p.y));
      dummy.position.set(p.x, py, p.y);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(1.0);
      dummy.updateMatrix();
      this.arrowMesh.setMatrixAt(arrowIdx++, dummy.matrix);
    }
    this.arrowMesh.count = arrowIdx;
    this.arrowMesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    for (const m of Object.values(this.bldgMeshes)) m.geometry.dispose();
    for (const m of Object.values(this.unitMeshes)) m.geometry.dispose();
    this.mat.dispose();
    this.ringMesh.geometry.dispose();
    this.ringMesh.material.dispose();
    this.arrowMesh.geometry.dispose();
    this.arrowMesh.material.dispose();
    this.scene.remove(this.group);
  }
}
