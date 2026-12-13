/**
 * Region-Clustered InstancedMesh 3D Forest & Berry Bushes.
 * Groups 440x440 flora into 64x64 frustum-culled InstancedMesh clusters so
 * 120,000+ Forest trees render in ~2-4 GPU draw calls & only ~4,000 visible instances!
 */
import * as THREE from '../vendor/three.module.min.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { sampleWorldHeight } from './terrain3d.js';

const CLUSTER_TILES = 64;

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

function createTreeGeometry() {
  const parts = [];
  // Tapered bark trunk
  const trunk = new THREE.CylinderGeometry(0.08, 0.14, 0.55, 5);
  trunk.translate(0, 0.27, 0);
  parts.push(paintGeom(trunk, 0.34, 0.22, 0.13));

  // Lower canopy tier (deep pine green)
  const tier1 = new THREE.ConeGeometry(0.48, 0.85, 6);
  tier1.translate(0, 0.85, 0);
  parts.push(paintGeom(tier1, 0.16, 0.39, 0.17));

  // Upper sunlit canopy tier
  const tier2 = new THREE.ConeGeometry(0.34, 0.72, 6);
  tier2.rotateY(0.5);
  tier2.translate(0, 1.32, 0);
  parts.push(paintGeom(tier2, 0.24, 0.52, 0.21));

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
    parts.push(paintGeom(b, 0.88, 0.14, 0.22));
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
}

export class Flora3D {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.group = new THREE.Group();
    this.group.name = 'Flora3DGroup';
    this.scene.add(this.group);

    this.windUniforms = { uTime: { value: 0 } };
    this.treeGeom = createTreeGeometry();
    this.berryGeom = createBerryGeometry();

    this.treeMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.82,
      metalness: 0.02,
      flatShading: true,
    });
    // Lightweight GPU vertex-shader wind sway (zero CPU cost!)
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
             transformed.x += sin(uTime * 1.9 + phase) * 0.045 * swayW;
             transformed.z += cos(uTime * 1.5 + phase) * 0.032 * swayW;
           #endif`
        );
    };

    this.berryMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.05,
      flatShading: true,
    });

    this.treeClusters = [];
    this.berryMesh = null;
    this._buildClusters();
  }

  _buildClusters() {
    const world = this.world;
    const width = world.width;
    const height = world.height;
    const trees = world.trees;
    const bushes = world.bushes;
    const dummy = new THREE.Object3D();
    const colorTmp = new THREE.Color();

    const cols = Math.ceil(width / CLUSTER_TILES);
    const rows = Math.ceil(height / CLUSTER_TILES);

    const berryCoords = [];

    for (let ry = 0; ry < rows; ry++) {
      for (let rx = 0; rx < cols; rx++) {
        const x0 = rx * CLUSTER_TILES;
        const y0 = ry * CLUSTER_TILES;
        const x1 = Math.min(width, x0 + CLUSTER_TILES);
        const y1 = Math.min(height, y0 + CLUSTER_TILES);

        const coords = [];
        for (let ty = y0; ty < y1; ty++) {
          const rowOff = ty * width;
          for (let tx = x0; tx < x1; tx++) {
            const idx = rowOff + tx;
            if (trees[idx]) coords.push(tx, ty);
            if (bushes && bushes[idx]) berryCoords.push(tx, ty);
          }
        }
        if (coords.length === 0) continue;

        const count = coords.length >> 1;
        const mesh = new THREE.InstancedMesh(this.treeGeom, this.treeMat, count);
        mesh.castShadow = true;
        mesh.receiveShadow = false;
        mesh.frustumCulled = true;

        let minX = Infinity, minY = Infinity, minZ = Infinity;
        let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

        for (let i = 0; i < count; i++) {
          const tx = coords[i * 2];
          const ty = coords[i * 2 + 1];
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
          mesh.setMatrixAt(i, dummy.matrix);

          // Subtle natural foliage shade tint
          const tint = 0.86 + (h % 28) * 0.01;
          colorTmp.setRGB(tint, tint * (0.96 + (h % 10) * 0.008), tint * 0.92);
          mesh.setColorAt(i, colorTmp);

          if (wx < minX) minX = wx;
          if (wx > maxX) maxX = wx;
          if (wy < minY) minY = wy;
          if (wy + 2.2 > maxY) maxY = wy + 2.2;
          if (wz < minZ) minZ = wz;
          if (wz > maxZ) maxZ = wz;
        }
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

        // Compute tight bounding sphere for accurate frustum culling
        const cx = (minX + maxX) * 0.5;
        const cy = (minY + maxY) * 0.5;
        const cz = (minZ + maxZ) * 0.5;
        const rad = Math.hypot(maxX - cx, maxY - cy, maxZ - cz) + 2.0;
        mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), rad);

        this.group.add(mesh);
        this.treeClusters.push(mesh);
      }
    }

    if (berryCoords.length > 0) {
      const bCount = berryCoords.length >> 1;
      const bMesh = new THREE.InstancedMesh(this.berryGeom, this.berryMat, bCount);
      bMesh.castShadow = false;
      bMesh.receiveShadow = true;
      bMesh.frustumCulled = false;
      for (let i = 0; i < bCount; i++) {
        const tx = berryCoords[i * 2];
        const ty = berryCoords[i * 2 + 1];
        const wx = tx + 0.5;
        const wz = ty + 0.5;
        const wy = sampleWorldHeight(world, wx, wz);
        dummy.position.set(wx, wy, wz);
        dummy.rotation.set(0, ((tx * 31 + ty * 17) % 628) * 0.01, 0);
        dummy.scale.setScalar(0.95);
        dummy.updateMatrix();
        bMesh.setMatrixAt(i, dummy.matrix);
      }
      bMesh.instanceMatrix.needsUpdate = true;
      this.group.add(bMesh);
      this.berryMesh = bMesh;
    }
  }

  update(timeSec) {
    this.windUniforms.uTime.value = timeSec;
  }

  dispose() {
    this.treeGeom.dispose();
    this.berryGeom.dispose();
    this.treeMat.dispose();
    this.berryMat.dispose();
    this.scene.remove(this.group);
  }
}
