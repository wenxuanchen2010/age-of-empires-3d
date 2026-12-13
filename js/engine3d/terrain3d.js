/**
 * Chunked 32x32 WebGL2 3D Heightfield Terrain, Animated Water & Crystalline Gold Mountains.
 * Directly consumes AOE_WORLD_GEN world arrays (zero simulation modification).
 */
import * as THREE from '../vendor/three.module.min.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

const CHUNK_TILES = 32;
const WATER_LEVEL = 0.22;

// Elevation (1..6) to continuous 3D world height (in tile-width units)
export function sampleTileHeight(world, tx, ty) {
  const w = world.width;
  const h = world.height;
  const cx = Math.max(0, Math.min(w - 1, tx | 0));
  const cy = Math.max(0, Math.min(h - 1, ty | 0));
  const idx = cy * w + cx;
  const terr = world.terrain[idx];
  const elev = world.elevation[idx] || 1;
  const T = window.AOE_WORLD_GEN.TERRAIN;

  if (terr === T.RIVER) return -0.45;
  if (terr === T.SWAMP_WATER) return -0.25;
  if (terr === T.SHORE) return 0.28;
  if (terr === T.SWAMP_MARSH) return 0.32 + (elev - 1) * 0.12;
  if (terr === T.MOUNTAIN) return 1.15 + (elev - 3) * 1.45;
  if (terr === T.HILL) return 0.55 + (elev - 1) * 0.62;
  // Land / Forest gentle elevation steps
  return 0.35 + (elev - 1) * 0.42;
}

// Smooth vertex height at integer grid corner (vx, vy) by averaging surrounding 4 tiles
export function sampleCornerHeight(world, vx, vy) {
  const h00 = sampleTileHeight(world, vx - 1, vy - 1);
  const h10 = sampleTileHeight(world, vx, vy - 1);
  const h01 = sampleTileHeight(world, vx - 1, vy);
  const h11 = sampleTileHeight(world, vx, vy);
  return (h00 + h10 + h01 + h11) * 0.25;
}

// Bilinear interpolated height at continuous tile coordinate (wx, wy)
export function sampleWorldHeight(world, wx, wy) {
  const vx = Math.floor(wx);
  const vy = Math.floor(wy);
  const fx = wx - vx;
  const fy = wy - vy;
  const h00 = sampleCornerHeight(world, vx, vy);
  const h10 = sampleCornerHeight(world, vx + 1, vy);
  const h01 = sampleCornerHeight(world, vx, vy + 1);
  const h11 = sampleCornerHeight(world, vx + 1, vy + 1);
  const top = h00 + (h10 - h00) * fx;
  const bot = h01 + (h11 - h01) * fx;
  return top + (bot - top) * fy;
}

function getBiomeColorRGB(world, tx, ty) {
  const w = world.width;
  const h = world.height;
  const cx = Math.max(0, Math.min(w - 1, tx | 0));
  const cy = Math.max(0, Math.min(h - 1, ty | 0));
  const idx = cy * w + cx;
  const terr = world.terrain[idx];
  const elev = world.elevation[idx] || 1;
  const T = window.AOE_WORLD_GEN.TERRAIN;

  // Deterministic micro-hash for subtle organic variation (eliminates flat plastic look)
  const hash = (((cx * 374761393 + cy * 668265263) ^ (cx * 1274126177)) >>> 0) % 256;
  const jitter = (hash / 255 - 0.5) * 0.045;

  let r = 0.48, g = 0.60, b = 0.34;
  if (terr === T.RIVER) {
    r = 0.16; g = 0.36; b = 0.48;
  } else if (terr === T.SWAMP_WATER) {
    r = 0.19; g = 0.31; b = 0.28;
  } else if (terr === T.SHORE) {
    r = 0.72; g = 0.66; b = 0.48;
  } else if (terr === T.SWAMP_MARSH) {
    const shade = 1 - (elev - 1) * 0.08;
    r = 0.36 * shade; g = 0.43 * shade; b = 0.26 * shade;
  } else if (terr === T.MOUNTAIN) {
    if (elev >= 6) {
      // Snow-dusted peak
      r = 0.80; g = 0.82; b = 0.85;
    } else if (elev === 5) {
      r = 0.43; g = 0.42; b = 0.41;
    } else {
      r = 0.50; g = 0.48; b = 0.44;
    }
  } else if (terr === T.HILL) {
    // Rich sunlit upland grass -> deeper highland green
    const f = (elev - 2) / 4;
    r = 0.48 - f * 0.16;
    g = 0.60 - f * 0.18;
    b = 0.31 - f * 0.11;
  } else {
    // Land / Forest
    const f = (elev - 1) / 5;
    r = 0.56 - f * 0.24;
    g = 0.67 - f * 0.25;
    b = 0.38 - f * 0.16;
    if (world.trees && world.trees[idx]) {
      // Subtle forest floor moss darkening under canopy
      r *= 0.88; g *= 0.90; b *= 0.86;
    }
  }

  return [
    Math.max(0, Math.min(1, r + jitter)),
    Math.max(0, Math.min(1, g + jitter)),
    Math.max(0, Math.min(1, b + jitter * 0.7)),
  ];
}

function buildGoldMountainGeometry() {
  const parts = [];
  const baseRock = new THREE.DodecahedronGeometry(1.05, 1);
  baseRock.scale(1.15, 0.58, 1.15);
  baseRock.translate(0, 0.30, 0);
  parts.push(paintGeometry(baseRock, 0.44, 0.40, 0.34));

  const crystalSpecs = [
    [0.0, 0.95, 0.0, 0.52, 1.15, 0.52, 0.05, 0.2, 0.0],
    [-0.48, 0.72, 0.25, 0.38, 0.85, 0.38, 0.22, 0.5, 0.28],
    [0.46, 0.68, -0.22, 0.36, 0.80, 0.36, -0.18, 0.8, -0.25],
    [0.22, 0.62, 0.48, 0.30, 0.66, 0.30, 0.25, 0.1, -0.15],
    [-0.30, 0.58, -0.44, 0.32, 0.62, 0.32, -0.24, 1.1, 0.18],
  ];
  for (const [x, y, z, sx, sy, sz, rx, ry, rz] of crystalSpecs) {
    const c = new THREE.ConeGeometry(1.0, 1.4, 5);
    c.scale(sx, sy, sz);
    c.rotateX(rx);
    c.rotateY(ry);
    c.rotateZ(rz);
    c.translate(x, y, z);
    parts.push(paintGeometry(c, 0.98, 0.78, 0.18));
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
}

function paintGeometry(geom, r, g, b) {
  const nonIdx = geom.index ? geom.toNonIndexed() : geom;
  if (nonIdx.attributes.uv) nonIdx.deleteAttribute('uv');
  const count = nonIdx.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  if (nonIdx !== geom) geom.dispose();
  return nonIdx;
}

export class Terrain3D {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.group = new THREE.Group();
    this.group.name = 'Terrain3DGroup';
    this.scene.add(this.group);

    this.chunks = [];
    this.waterMesh = null;
    this.waterUniforms = { uTime: { value: 0 } };
    this.goldMesh = null;

    this.terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.90,
      metalness: 0.04,
      flatShading: false,
    });

    this._buildTerrainChunks();
    this._buildWaterPlane();
    this._buildGoldMountains();
  }

  _buildTerrainChunks() {
    const world = this.world;
    const width = world.width;
    const height = world.height;
    const chunksX = Math.ceil(width / CHUNK_TILES);
    const chunksY = Math.ceil(height / CHUNK_TILES);

    for (let cy = 0; cy < chunksY; cy++) {
      for (let cx = 0; cx < chunksX; cx++) {
        const x0 = cx * CHUNK_TILES;
        const y0 = cy * CHUNK_TILES;
        const w = Math.min(CHUNK_TILES, width - x0);
        const h = Math.min(CHUNK_TILES, height - y0);

        const vxCount = w + 1;
        const vyCount = h + 1;
        const vertCount = vxCount * vyCount;
        const positions = new Float32Array(vertCount * 3);
        const colors = new Float32Array(vertCount * 3);

        let p = 0;
        for (let ly = 0; ly <= h; ly++) {
          const wy = y0 + ly;
          for (let lx = 0; lx <= w; lx++) {
            const wx = x0 + lx;
            const elevY = sampleCornerHeight(world, wx, wy);
            positions[p * 3] = wx;
            positions[p * 3 + 1] = elevY;
            positions[p * 3 + 2] = wy;

            const [r, g, b] = getBiomeColorRGB(world, Math.min(width - 1, wx), Math.min(height - 1, wy));
            colors[p * 3] = r;
            colors[p * 3 + 1] = g;
            colors[p * 3 + 2] = b;
            p++;
          }
        }

        const quadCount = w * h;
        const indices = new Uint32Array(quadCount * 6);
        let ii = 0;
        for (let ly = 0; ly < h; ly++) {
          for (let lx = 0; lx < w; lx++) {
            const a = ly * vxCount + lx;
            const b = a + 1;
            const c = a + vxCount;
            const d = c + 1;
            indices[ii++] = a;
            indices[ii++] = c;
            indices[ii++] = b;
            indices[ii++] = b;
            indices[ii++] = c;
            indices[ii++] = d;
          }
        }

        const geom = new THREE.BufferGeometry();
        geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geom.setIndex(new THREE.BufferAttribute(indices, 1));
        geom.computeVertexNormals();
        geom.computeBoundingSphere();

        const mesh = new THREE.Mesh(geom, this.terrainMat);
        mesh.receiveShadow = true;
        mesh.castShadow = false;
        mesh.frustumCulled = true;
        this.group.add(mesh);
        this.chunks.push(mesh);
      }
    }
  }

  _buildWaterPlane() {
    const width = this.world.width;
    const height = this.world.height;
    // Only create water plane if the map actually contains water tiles
    let hasWater = false;
    const T = window.AOE_WORLD_GEN.TERRAIN;
    const terr = this.world.terrain;
    for (let i = 0; i < terr.length; i++) {
      if (terr[i] === T.RIVER || terr[i] === T.SWAMP_WATER) {
        hasWater = true;
        break;
      }
    }
    if (!hasWater) return;

    const geom = new THREE.PlaneGeometry(width, height, 1, 1);
    geom.rotateX(-Math.PI / 2);
    geom.translate(width * 0.5, WATER_LEVEL, height * 0.5);

    const mat = new THREE.MeshStandardMaterial({
      color: 0x2674a8,
      roughness: 0.18,
      metalness: 0.25,
      transparent: true,
      opacity: 0.82,
    });
    const uniforms = this.waterUniforms;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec3 vWorldPos;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float wave = sin(vWorldPos.x * 1.4 + uTime * 2.1) * cos(vWorldPos.z * 1.2 - uTime * 1.7);
           diffuseColor.rgb += vec3(0.05, 0.09, 0.11) * (wave * 0.5 + 0.5);`
        );
    };

    this.waterMesh = new THREE.Mesh(geom, mat);
    this.waterMesh.receiveShadow = true;
    this.group.add(this.waterMesh);
  }

  _buildGoldMountains() {
    const mines = this.world.goldMines || [];
    const cap = Math.max(32, mines.length + 12);
    const geom = buildGoldMountainGeometry();
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.28,
      metalness: 0.65,
      emissive: new THREE.Color(0x3a2600),
      emissiveIntensity: 0.35,
    });
    this.goldMesh = new THREE.InstancedMesh(geom, mat, cap);
    this.goldMesh.castShadow = true;
    this.goldMesh.receiveShadow = true;
    this.goldMesh.frustumCulled = false;
    this.group.add(this.goldMesh);
    this.syncGoldMountains();
  }

  syncGoldMountains() {
    if (!this.goldMesh) return;
    const mines = this.world.goldMines || [];
    const dummy = new THREE.Object3D();
    let count = 0;
    for (let i = 0; i < mines.length && count < this.goldMesh.instanceMatrix.count; i++) {
      const m = mines[i];
      if (!m || m.goldRemaining <= 0) continue;
      const cx = m.x != null ? m.x : m.tx + 1.0;
      const cy = m.y != null ? m.y : m.ty + 1.0;
      const h = sampleWorldHeight(this.world, cx, cy);
      const frac = Math.max(0.38, m.goldRemaining / (m.maxGold || 500));
      dummy.position.set(cx, h - 0.05, cy);
      dummy.rotation.set(0, ((m.tx * 73 + m.ty * 37) % 628) * 0.01, 0);
      dummy.scale.set(0.95, 0.55 + frac * 0.65, 0.95);
      dummy.updateMatrix();
      this.goldMesh.setMatrixAt(count++, dummy.matrix);
    }
    this.goldMesh.count = count;
    this.goldMesh.instanceMatrix.needsUpdate = true;
  }

  update(timeSec) {
    this.waterUniforms.uTime.value = timeSec;
  }

  dispose() {
    for (const m of this.chunks) {
      m.geometry.dispose();
    }
    this.terrainMat.dispose();
    if (this.waterMesh) {
      this.waterMesh.geometry.dispose();
      this.waterMesh.material.dispose();
    }
    if (this.goldMesh) {
      this.goldMesh.geometry.dispose();
      this.goldMesh.material.dispose();
    }
    this.scene.remove(this.group);
  }
}
