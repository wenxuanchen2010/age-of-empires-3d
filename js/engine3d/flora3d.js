/**
 * Astro 3D v3.2.0 — 32x32 Cluster InstancedMesh 3D Forest, Berry Bushes & Living Biome Micro-Flora:
 * - Upgraded 3-tier sculpted Pine Trees (LOD0 near / ultra-lean LOD1 far) with GPU wind sway
 * - Lush Berry Bushes with bright crimson berries
 * - NEW Biome Micro-Life inside near 32x32 clusters (zero-GC, frustum + distance culled,
 *   quality-tier scaled): swaying 3D grass tufts, meadow pebbles, wildflower pops & shoreline reeds!
 */
import * as THREE from '../vendor/three.module.min.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { sampleWorldHeight } from './terrain3d.js';
import { getFoliageDetailTexture } from './textures3d.js';

const CLUSTER_TILES = 32;

function paintGeom(geom, r, g, b, aoFloor = 0.78) {
  const nonIdx = geom.index ? geom.toNonIndexed() : geom;
  if (nonIdx.attributes.uv) nonIdx.deleteAttribute('uv');
  const pos = nonIdx.attributes.position;
  const n = pos.count;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const span = Math.max(0.25, maxY - minY);
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const ao = aoFloor + (1.0 - aoFloor) * Math.max(0, Math.min(1, (pos.getY(i) - minY) / span));
    arr[i * 3] = Math.min(1, r * ao);
    arr[i * 3 + 1] = Math.min(1, g * ao);
    arr[i * 3 + 2] = Math.min(1, b * ao);
  }
  nonIdx.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (nonIdx !== geom) geom.dispose();
  return nonIdx;
}

// LOD0: Sculpted 3-tier stylized pine with bark trunk & sunlit crown (~44 tris/tree)
function createTreeLOD0() {
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.08, 0.15, 0.56, 5);
  trunk.translate(0, 0.28, 0);
  parts.push(paintGeom(trunk, 0.36, 0.23, 0.13, 0.72));

  const tier1 = new THREE.ConeGeometry(0.50, 0.78, 6);
  tier1.translate(0, 0.80, 0);
  parts.push(paintGeom(tier1, 0.15, 0.38, 0.17, 0.76));

  const tier2 = new THREE.ConeGeometry(0.39, 0.68, 6);
  tier2.rotateY(0.52);
  tier2.translate(0, 1.24, 0);
  parts.push(paintGeom(tier2, 0.22, 0.50, 0.20, 0.82));

  const tier3 = new THREE.ConeGeometry(0.24, 0.52, 5);
  tier3.rotateY(0.26);
  tier3.translate(0, 1.62, 0);
  parts.push(paintGeom(tier3, 0.30, 0.60, 0.23, 0.88));

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
}

// LOD1: Ultra-lean mid/far-distance 4-sided pine (8 triangles/tree)
function createTreeLOD1() {
  const parts = [];
  const cone = new THREE.ConeGeometry(0.48, 1.54, 4);
  cone.translate(0, 0.94, 0);
  parts.push(paintGeom(cone, 0.21, 0.47, 0.19, 0.78));
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
}

function createBerryGeometry() {
  const parts = [];
  const bush = new THREE.DodecahedronGeometry(0.38, 0);
  bush.scale(1.12, 0.74, 1.12);
  bush.translate(0, 0.23, 0);
  parts.push(paintGeom(bush, 0.18, 0.45, 0.20, 0.75));

  const berries = [
    [0.20, 0.36, 0.14],
    [-0.18, 0.34, 0.16],
    [0.05, 0.46, -0.14],
    [-0.15, 0.30, -0.20],
    [0.23, 0.28, -0.12],
    [0.02, 0.38, 0.24],
  ];
  for (const [x, y, z] of berries) {
    const b = new THREE.OctahedronGeometry(0.085, 0);
    b.translate(x, y, z);
    parts.push(paintGeom(b, 0.94, 0.15, 0.22, 0.95));
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
}

// Swaying 3-blade stylized grass tuft (6 triangles per tuft — super lightweight!)
function createGrassTuftGeometry() {
  const parts = [];
  const blades = [
    [-0.10, 0.0, 0.26, -0.22],
    [0.09, 0.04, 0.32, 0.20],
    [0.0, -0.09, 0.24, 0.08],
  ];
  for (const [bx, bz, bh, tilt] of blades) {
    const cone = new THREE.ConeGeometry(0.075, bh, 3);
    cone.rotateZ(tilt);
    cone.rotateY(bx * 6.0);
    cone.translate(bx, bh * 0.46, bz);
    parts.push(paintGeom(cone, 0.44, 0.62, 0.28, 0.72));
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
}

// Low-poly meadow pebble / wildflower accent (compact 8-tri rock)
function createPebbleGeometry() {
  const rock = new THREE.DodecahedronGeometry(0.18, 0);
  rock.scale(1.25, 0.56, 0.95);
  rock.translate(0, 0.08, 0);
  const g = paintGeom(rock, 0.62, 0.60, 0.55, 0.76);
  g.computeVertexNormals();
  return g;
}

export class Flora3D {
  constructor(scene, world, qualityTier = 'medium', maxAnisotropy = 4) {
    this.scene = scene;
    this.world = world;
    this.qualityTier = qualityTier;
    this.group = new THREE.Group();
    this.group.name = 'Flora3DGroup';
    this.scene.add(this.group);

    this.cols = Math.ceil(world.width / CLUSTER_TILES);
    this.rows = Math.ceil(world.height / CLUSTER_TILES);
    this.windUniforms = { uTime: { value: 0 } };
    this.foliageTex = getFoliageDetailTexture(maxAnisotropy);

    this.treeGeomLOD0 = createTreeLOD0();
    this.treeGeomLOD1 = createTreeLOD1();
    this.berryGeom = createBerryGeometry();
    this.tuftGeom = createGrassTuftGeometry();
    this.pebbleGeom = createPebbleGeometry();

    this.treeMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.02,
      flatShading: true,
    });
    const windU = this.windUniforms;
    const fTex = this.foliageTex;
    this.treeMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = windU.uTime;
      shader.uniforms.uFoliageTex = { value: fTex };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec3 vTreeLocal;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vTreeLocal = position;
           #ifdef USE_INSTANCING
             float swayW = max(0.0, transformed.y - 0.10);
             float phase = instanceMatrix[3][0] * 0.37 + instanceMatrix[3][2] * 0.29;
             transformed.x += sin(uTime * 1.9 + phase) * 0.048 * swayW;
             transformed.z += cos(uTime * 1.5 + phase) * 0.034 * swayW;
           #endif`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uFoliageTex;\nvarying vec3 vTreeLocal;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           vec2 fUv = vec2(atan(vTreeLocal.z, vTreeLocal.x) * 0.3183 + 0.5, vTreeLocal.y * 0.85);
           vec3 fDet = texture2D(uFoliageTex, fUv).rgb;
           diffuseColor.rgb *= mix(vec3(1.0), fDet * 1.12, 0.72);`
        );
    };

    this.berryMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.05,
      flatShading: true,
    });

    this.clusters = new Map();
    this.treeClusters = [];
    this._dirtyKeys = new Set();
    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();

    this.setQualityTier(qualityTier);
    this._buildAllClusters();
  }

  _key(rx, ry) {
    return (ry << 8) | rx;
  }

  _buildAllClusters() {
    for (let ry = 0; ry < this.rows; ry++) {
      for (let rx = 0; rx < this.cols; rx++) {
        this._rebuildCluster(rx, ry);
      }
    }
    this._refreshClusterList();
  }

  _refreshClusterList() {
    this.treeClusters.length = 0;
    for (const c of this.clusters.values()) {
      if (c.lod0Mesh) this.treeClusters.push(c.lod0Mesh);
    }
  }

  _rebuildCluster(rx, ry) {
    const key = this._key(rx, ry);
    const old = this.clusters.get(key);
    if (old) {
      if (old.lod0Mesh) this.group.remove(old.lod0Mesh);
      if (old.lod1Mesh) this.group.remove(old.lod1Mesh);
      if (old.berryMesh) this.group.remove(old.berryMesh);
      if (old.tuftMesh) this.group.remove(old.tuftMesh);
      if (old.pebbleMesh) this.group.remove(old.pebbleMesh);
      this.clusters.delete(key);
    }

    const world = this.world;
    const width = world.width;
    const height = world.height;
    const trees = world.trees;
    const bushes = world.bushes;
    const terrain = world.terrain;
    const goldTileIdx = world.goldTileIndex;

    const x0 = rx * CLUSTER_TILES;
    const y0 = ry * CLUSTER_TILES;
    const x1 = Math.min(width, x0 + CLUSTER_TILES);
    const y1 = Math.min(height, y0 + CLUSTER_TILES);

    const tCoords = [];
    const bCoords = [];
    const tuftCoords = [];
    const pebbleCoords = [];

    for (let ty = y0; ty < y1; ty++) {
      const rowOff = ty * width;
      for (let tx = x0; tx < x1; tx++) {
        const idx = rowOff + tx;
        if (trees[idx]) {
          tCoords.push(tx, ty);
        } else if (bushes && bushes[idx]) {
          bCoords.push(tx, ty);
        } else {
          // Deterministic open-land micro-flora (grass tufts, shoreline reeds, meadow pebbles)
          const tVal = terrain[idx];
          // TERRAIN: 0=LAND, 1=HILL, 2=MOUNTAIN, 3=FOREST, 4=RIVER, 5=SWAMP_WATER, 6=SWAMP_MARSH, 7=RIVERBANK
          if ((tVal === 0 || tVal === 1 || tVal === 6 || tVal === 7) && (!goldTileIdx || goldTileIdx[idx] < 0)) {
            const h = (((tx * 1664525) ^ (ty * 1013904223) ^ 0x5f3759df) >>> 0) % 1000;
            // ~5.5% of open tiles get a swaying grass tuft or shoreline reed; ~1.4% get a small pebble/wildflower
            if (h < (tVal === 6 || tVal === 7 ? 95 : 55)) {
              tuftCoords.push(tx, ty, tVal);
            } else if (h >= 986) {
              pebbleCoords.push(tx, ty, tVal);
            }
          }
        }
      }
    }

    if (tCoords.length === 0 && bCoords.length === 0 && tuftCoords.length === 0 && pebbleCoords.length === 0) return;

    const dummy = this._dummy;
    const colorTmp = this._color;
    let lod0Mesh = null;
    let lod1Mesh = null;
    let berryMesh = null;
    let tuftMesh = null;
    let pebbleMesh = null;

    const clusterSphere = new THREE.Sphere(
      new THREE.Vector3(x0 + CLUSTER_TILES * 0.5, 1.2, y0 + CLUSTER_TILES * 0.5),
      CLUSTER_TILES * 0.85
    );

    if (tCoords.length > 0) {
      const count = tCoords.length >> 1;
      lod0Mesh = new THREE.InstancedMesh(this.treeGeomLOD0, this.treeMat, count);
      lod1Mesh = new THREE.InstancedMesh(this.treeGeomLOD1, this.treeMat, count);
      lod0Mesh.castShadow = true;
      lod0Mesh.receiveShadow = false;
      lod0Mesh.frustumCulled = true;

      lod1Mesh.castShadow = false;
      lod1Mesh.receiveShadow = false;
      lod1Mesh.frustumCulled = true;
      lod1Mesh.visible = false;

      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

      for (let i = 0; i < count; i++) {
        const tx = tCoords[i * 2];
        const ty = tCoords[i * 2 + 1];
        const h = (((tx * 73856093) ^ (ty * 19349663)) >>> 0) % 1000;
        const ox = ((h % 17) / 16 - 0.5) * 0.28;
        const oz = (((h >> 4) % 17) / 16 - 0.5) * 0.28;
        const wx = tx + 0.5 + ox;
        const wz = ty + 0.5 + oz;
        const wy = sampleWorldHeight(world, wx, wz);
        const sc = 0.82 + (h % 35) * 0.011;

        dummy.position.set(wx, wy - 0.04, wz);
        dummy.rotation.set(0, (h % 628) * 0.01, 0);
        dummy.scale.set(sc, sc * (0.9 + (h % 20) * 0.012), sc);
        dummy.updateMatrix();
        lod0Mesh.setMatrixAt(i, dummy.matrix);
        lod1Mesh.setMatrixAt(i, dummy.matrix);

        const tint = 0.85 + (h % 30) * 0.01;
        colorTmp.setRGB(tint, tint * (0.95 + (h % 12) * 0.008), tint * 0.90);
        lod0Mesh.setColorAt(i, colorTmp);
        lod1Mesh.setColorAt(i, colorTmp);

        if (wx < minX) minX = wx;
        if (wx > maxX) maxX = wx;
        if (wy < minY) minY = wy;
        if (wy + 2.4 > maxY) maxY = wy + 2.4;
        if (wz < minZ) minZ = wz;
        if (wz > maxZ) maxZ = wz;
      }

      lod0Mesh.instanceMatrix.needsUpdate = true;
      lod1Mesh.instanceMatrix.needsUpdate = true;
      if (lod0Mesh.instanceColor) lod0Mesh.instanceColor.needsUpdate = true;
      if (lod1Mesh.instanceColor) lod1Mesh.instanceColor.needsUpdate = true;

      const cx = (minX + maxX) * 0.5;
      const cy = (minY + maxY) * 0.5;
      const cz = (minZ + maxZ) * 0.5;
      const rad = Math.hypot(maxX - cx, maxY - cy, maxZ - cz) + 1.8;
      const sphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), rad);
      lod0Mesh.boundingSphere = sphere;
      lod1Mesh.boundingSphere = sphere.clone();

      this.group.add(lod0Mesh);
      this.group.add(lod1Mesh);
    }

    if (bCoords.length > 0) {
      const bCount = bCoords.length >> 1;
      berryMesh = new THREE.InstancedMesh(this.berryGeom, this.berryMat, bCount);
      berryMesh.castShadow = false;
      berryMesh.receiveShadow = true;
      berryMesh.frustumCulled = true;
      for (let i = 0; i < bCount; i++) {
        const tx = bCoords[i * 2];
        const ty = bCoords[i * 2 + 1];
        const wx = tx + 0.5;
        const wz = ty + 0.5;
        const wy = sampleWorldHeight(world, wx, wz);
        dummy.position.set(wx, wy, wz);
        dummy.rotation.set(0, ((tx * 31 + ty * 17) % 628) * 0.01, 0);
        dummy.scale.setScalar(0.98);
        dummy.updateMatrix();
        berryMesh.setMatrixAt(i, dummy.matrix);
      }
      berryMesh.instanceMatrix.needsUpdate = true;
      berryMesh.boundingSphere = clusterSphere.clone();
      this.group.add(berryMesh);
    }

    // Swaying 3D grass tufts & shoreline reeds (distance culled to immediate viewport)
    if (tuftCoords.length > 0) {
      const gCount = tuftCoords.length / 3;
      tuftMesh = new THREE.InstancedMesh(this.tuftGeom, this.treeMat, gCount);
      tuftMesh.castShadow = false;
      tuftMesh.receiveShadow = false;
      tuftMesh.frustumCulled = true;
      tuftMesh.visible = false;
      for (let i = 0; i < gCount; i++) {
        const tx = tuftCoords[i * 3];
        const ty = tuftCoords[i * 3 + 1];
        const tVal = tuftCoords[i * 3 + 2];
        const h = (((tx * 2654435761) ^ (ty * 2246822519)) >>> 0) % 1000;
        const wx = tx + 0.2 + (h % 60) * 0.01;
        const wz = ty + 0.2 + ((h >> 3) % 60) * 0.01;
        const wy = sampleWorldHeight(world, wx, wz);
        const isReed = tVal === 6 || tVal === 7;
        const sc = isReed ? 1.15 + (h % 25) * 0.015 : 0.78 + (h % 32) * 0.012;
        dummy.position.set(wx, wy - 0.02, wz);
        dummy.rotation.set(0, (h % 628) * 0.01, 0);
        dummy.scale.set(sc, isReed ? sc * 1.45 : sc, sc);
        dummy.updateMatrix();
        tuftMesh.setMatrixAt(i, dummy.matrix);

        if (isReed) {
          colorTmp.setRGB(0.68, 0.88, 0.56);
        } else if (h % 9 === 0) {
          // Occasional golden meadow wildflower tint
          colorTmp.setRGB(1.15, 1.05, 0.58);
        } else {
          const v = 0.84 + (h % 28) * 0.01;
          colorTmp.setRGB(v * 0.96, v * 1.06, v * 0.88);
        }
        tuftMesh.setColorAt(i, colorTmp);
      }
      tuftMesh.instanceMatrix.needsUpdate = true;
      if (tuftMesh.instanceColor) tuftMesh.instanceColor.needsUpdate = true;
      tuftMesh.boundingSphere = clusterSphere.clone();
      this.group.add(tuftMesh);
    }

    // Scattered meadow pebbles/stones
    if (pebbleCoords.length > 0) {
      const pCount = pebbleCoords.length / 3;
      pebbleMesh = new THREE.InstancedMesh(this.pebbleGeom, this.berryMat, pCount);
      pebbleMesh.castShadow = false;
      pebbleMesh.receiveShadow = true;
      pebbleMesh.frustumCulled = true;
      pebbleMesh.visible = false;
      for (let i = 0; i < pCount; i++) {
        const tx = pebbleCoords[i * 3];
        const ty = pebbleCoords[i * 3 + 1];
        const h = (((tx * 918273) ^ (ty * 473829)) >>> 0) % 1000;
        const wx = tx + 0.25 + (h % 50) * 0.01;
        const wz = ty + 0.25 + ((h >> 3) % 50) * 0.01;
        const wy = sampleWorldHeight(world, wx, wz);
        const sc = 0.65 + (h % 45) * 0.014;
        dummy.position.set(wx, wy - 0.02, wz);
        dummy.rotation.set(0, (h % 628) * 0.01, 0);
        dummy.scale.set(sc, sc * 0.85, sc);
        dummy.updateMatrix();
        pebbleMesh.setMatrixAt(i, dummy.matrix);
      }
      pebbleMesh.instanceMatrix.needsUpdate = true;
      pebbleMesh.boundingSphere = clusterSphere.clone();
      this.group.add(pebbleMesh);
    }

    this.clusters.set(key, {
      rx,
      ry,
      cx: x0 + (x1 - x0) * 0.5,
      cz: y0 + (y1 - y0) * 0.5,
      lod0Mesh,
      lod1Mesh,
      berryMesh,
      tuftMesh,
      pebbleMesh,
    });
  }

  markTileDirty(tx, ty) {
    const rx = Math.max(0, Math.min(this.cols - 1, Math.floor(tx / CLUSTER_TILES)));
    const ry = Math.max(0, Math.min(this.rows - 1, Math.floor(ty / CLUSTER_TILES)));
    this._dirtyKeys.add(this._key(rx, ry));
  }

  flushDirtyClusters() {
    if (this._dirtyKeys.size === 0) return;
    for (const key of this._dirtyKeys) {
      const rx = key & 0xff;
      const ry = key >> 8;
      this._rebuildCluster(rx, ry);
    }
    this._dirtyKeys.clear();
    this._refreshClusterList();
  }

  setQualityTier(tier) {
    this.qualityTier = tier;
    this.lodDist = tier === 'low' ? 30 : tier === 'medium' ? 44 : 62;
    this.shadowDist = tier === 'low' ? 24 : tier === 'medium' ? 34 : 50;
    this.propDist = tier === 'low' ? 26 : tier === 'medium' ? 38 : 52;
  }

  update(timeSec, focusX = 220, focusZ = 220) {
    this.windUniforms.uTime.value = timeSec;
    this.flushDirtyClusters();

    const lod2 = this.lodDist * this.lodDist;
    const shd2 = this.shadowDist * this.shadowDist;
    const prop2 = this.propDist * this.propDist;
    const cull2 = (this.lodDist + 78) * (this.lodDist + 78);

    for (const c of this.clusters.values()) {
      const dx = c.cx - focusX;
      const dz = c.cz - focusZ;
      const d2 = dx * dx + dz * dz;

      if (c.lod0Mesh && c.lod1Mesh) {
        if (d2 > cull2) {
          c.lod0Mesh.visible = false;
          c.lod1Mesh.visible = false;
        } else if (d2 <= lod2) {
          c.lod0Mesh.visible = true;
          c.lod0Mesh.castShadow = d2 <= shd2;
          c.lod1Mesh.visible = false;
        } else {
          c.lod0Mesh.visible = false;
          c.lod1Mesh.visible = true;
        }
      }
      if (c.berryMesh) {
        c.berryMesh.visible = d2 <= lod2 * 1.5;
      }
      if (c.tuftMesh) {
        c.tuftMesh.visible = d2 <= prop2;
      }
      if (c.pebbleMesh) {
        c.pebbleMesh.visible = d2 <= prop2;
      }
    }
  }

  dispose() {
    this.treeGeomLOD0.dispose();
    this.treeGeomLOD1.dispose();
    this.berryGeom.dispose();
    this.tuftGeom.dispose();
    this.pebbleGeom.dispose();
    this.treeMat.dispose();
    this.berryMat.dispose();
    this.scene.remove(this.group);
  }
}
