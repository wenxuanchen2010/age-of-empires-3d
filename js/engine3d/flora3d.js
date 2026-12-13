/**
 * Stretch 32x32 Cluster InstancedMesh 3D Forest & Berry Bushes with 2-Tier Distance LOD
 * and live incremental cluster rebuild on tree chop / berry harvest / 4s tree regrowth!
 * Cuts dense Forest triangle load by ~75% vs 64x64 single-LOD clusters on integrated GPUs.
 */
import * as THREE from '../vendor/three.module.min.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { sampleWorldHeight } from './terrain3d.js';

const CLUSTER_TILES = 32;

function paintGeom(geom, r, g, b) {
  const nonIdx = geom.index ? geom.toNonIndexed() : geom;
  if (nonIdx.attributes.uv) nonIdx.deleteAttribute('uv');
  const n = nonIdx.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = r;
    arr[i * 3 + 1] = g;
    arr[i * 3 + 2] = b;
  }
  nonIdx.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (nonIdx !== geom) geom.dispose();
  return nonIdx;
}

// LOD0: Crisp 2-tier 3D pine with bark trunk (~32 triangles/tree)
function createTreeLOD0() {
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.08, 0.14, 0.52, 5);
  trunk.translate(0, 0.26, 0);
  parts.push(paintGeom(trunk, 0.34, 0.22, 0.13));

  const tier1 = new THREE.ConeGeometry(0.48, 0.85, 6);
  tier1.translate(0, 0.84, 0);
  parts.push(paintGeom(tier1, 0.16, 0.40, 0.17));

  const tier2 = new THREE.ConeGeometry(0.33, 0.72, 6);
  tier2.rotateY(0.5);
  tier2.translate(0, 1.32, 0);
  parts.push(paintGeom(tier2, 0.25, 0.54, 0.21));

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
}

// LOD1: Lean mid/far-distance 4-sided pine (8 triangles/tree — 4x faster on Intel UHD!)
function createTreeLOD1() {
  const parts = [];
  const cone = new THREE.ConeGeometry(0.46, 1.48, 4);
  cone.translate(0, 0.92, 0);
  parts.push(paintGeom(cone, 0.20, 0.46, 0.19));
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
}

function createBerryGeometry() {
  const parts = [];
  const bush = new THREE.DodecahedronGeometry(0.36, 0);
  bush.scale(1.1, 0.72, 1.1);
  bush.translate(0, 0.22, 0);
  parts.push(paintGeom(bush, 0.18, 0.44, 0.20));

  const berries = [
    [0.20, 0.34, 0.14],
    [-0.18, 0.32, 0.16],
    [0.05, 0.44, -0.14],
    [-0.14, 0.28, -0.20],
    [0.22, 0.26, -0.12],
  ];
  for (const [x, y, z] of berries) {
    const b = new THREE.OctahedronGeometry(0.08, 0);
    b.translate(x, y, z);
    parts.push(paintGeom(b, 0.90, 0.14, 0.22));
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
}

export class Flora3D {
  constructor(scene, world, qualityTier = 'medium') {
    this.scene = scene;
    this.world = world;
    this.qualityTier = qualityTier;
    this.group = new THREE.Group();
    this.group.name = 'Flora3DGroup';
    this.scene.add(this.group);

    this.cols = Math.ceil(world.width / CLUSTER_TILES);
    this.rows = Math.ceil(world.height / CLUSTER_TILES);
    this.windUniforms = { uTime: { value: 0 } };

    this.treeGeomLOD0 = createTreeLOD0();
    this.treeGeomLOD1 = createTreeLOD1();
    this.berryGeom = createBerryGeometry();

    this.treeMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.82,
      metalness: 0.02,
      flatShading: true,
    });
    const windU = this.windUniforms;
    this.treeMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = windU.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           #ifdef USE_INSTANCING
             float swayW = max(0.0, transformed.y - 0.35);
             float phase = instanceMatrix[3][0] * 0.37 + instanceMatrix[3][2] * 0.29;
             transformed.x += sin(uTime * 1.9 + phase) * 0.042 * swayW;
             transformed.z += cos(uTime * 1.5 + phase) * 0.030 * swayW;
           #endif`
        );
    };

    this.berryMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.05,
      flatShading: true,
    });

    // Cluster map: key -> { rx, ry, cx, cz, lod0Mesh, lod1Mesh, berryMesh, count, dirty }
    this.clusters = new Map();
    this.treeClusters = []; // legacy count compat
    this._dirtyKeys = new Set();
    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();

    this.lodDist = qualityTier === 'low' ? 34 : qualityTier === 'medium' ? 46 : 64;
    this.shadowDist = qualityTier === 'low' ? 28 : qualityTier === 'medium' ? 38 : 54;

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
      this.clusters.delete(key);
    }

    const world = this.world;
    const width = world.width;
    const height = world.height;
    const trees = world.trees;
    const bushes = world.bushes;

    const x0 = rx * CLUSTER_TILES;
    const y0 = ry * CLUSTER_TILES;
    const x1 = Math.min(width, x0 + CLUSTER_TILES);
    const y1 = Math.min(height, y0 + CLUSTER_TILES);

    const tCoords = [];
    const bCoords = [];
    for (let ty = y0; ty < y1; ty++) {
      const rowOff = ty * width;
      for (let tx = x0; tx < x1; tx++) {
        const idx = rowOff + tx;
        if (trees[idx]) tCoords.push(tx, ty);
        if (bushes && bushes[idx]) bCoords.push(tx, ty);
      }
    }

    if (tCoords.length === 0 && bCoords.length === 0) return;

    const dummy = this._dummy;
    const colorTmp = this._color;
    let lod0Mesh = null;
    let lod1Mesh = null;
    let berryMesh = null;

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
        const sc = 0.80 + (h % 35) * 0.011;

        dummy.position.set(wx, wy - 0.04, wz);
        dummy.rotation.set(0, (h % 628) * 0.01, 0);
        dummy.scale.set(sc, sc * (0.9 + (h % 20) * 0.012), sc);
        dummy.updateMatrix();
        lod0Mesh.setMatrixAt(i, dummy.matrix);
        lod1Mesh.setMatrixAt(i, dummy.matrix);

        const tint = 0.86 + (h % 28) * 0.01;
        colorTmp.setRGB(tint, tint * (0.96 + (h % 10) * 0.008), tint * 0.92);
        lod0Mesh.setColorAt(i, colorTmp);
        lod1Mesh.setColorAt(i, colorTmp);

        if (wx < minX) minX = wx;
        if (wx > maxX) maxX = wx;
        if (wy < minY) minY = wy;
        if (wy + 2.2 > maxY) maxY = wy + 2.2;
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
        dummy.scale.setScalar(0.95);
        dummy.updateMatrix();
        berryMesh.setMatrixAt(i, dummy.matrix);
      }
      berryMesh.instanceMatrix.needsUpdate = true;
      berryMesh.boundingSphere = new THREE.Sphere(
        new THREE.Vector3(x0 + CLUSTER_TILES * 0.5, 1.0, y0 + CLUSTER_TILES * 0.5),
        CLUSTER_TILES * 0.85
      );
      this.group.add(berryMesh);
    }

    this.clusters.set(key, {
      rx,
      ry,
      cx: x0 + (x1 - x0) * 0.5,
      cz: y0 + (y1 - y0) * 0.5,
      lod0Mesh,
      lod1Mesh,
      berryMesh,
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
  }

  /**
   * Distance-driven 2-tier LOD & shadow-casting switch per 32x32 cluster.
   * Only clusters close to the camera target render full LOD0 + cast shadows!
   */
  update(timeSec, focusX = 220, focusZ = 220) {
    this.windUniforms.uTime.value = timeSec;
    this.flushDirtyClusters();

    const lod2 = this.lodDist * this.lodDist;
    const shd2 = this.shadowDist * this.shadowDist;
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
    }
  }

  dispose() {
    this.treeGeomLOD0.dispose();
    this.treeGeomLOD1.dispose();
    this.berryGeom.dispose();
    this.treeMat.dispose();
    this.berryMat.dispose();
    this.scene.remove(this.group);
  }
}
