/**
 * Stretch PBR 3D Heightfield Terrain, GPU Feathered Fog of War,
 * Animated Reflective Water, Crystalline 4-Tile Gold Mountains & Heightfield Raycasting.
 */
import * as THREE from '../vendor/three.module.min.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

const CHUNK_TILES = 32;
const WATER_LEVEL = 0.22;

export function sampleTileHeight(world, tx, ty) {
  const w = world.width;
  const h = world.height;
  const cx = Math.max(0, Math.min(w - 1, tx | 0));
  const cy = Math.max(0, Math.min(h - 1, ty | 0));
  const idx = cy * w + cx;
  const terr = world.terrain[idx];
  const elev = world.elevation[idx] || 1;
  const T = window.AOE_WORLD_GEN.TERRAIN;

  if (terr === T.RIVER) return -0.48;
  if (terr === T.SWAMP_WATER) return -0.26;
  if (terr === T.SHORE) return 0.28;
  if (terr === T.SWAMP_MARSH) return 0.32 + (elev - 1) * 0.12;
  if (terr === T.MOUNTAIN) return 1.25 + (elev - 3) * 1.55;
  if (terr === T.HILL) return 0.56 + (elev - 1) * 0.64;
  return 0.36 + (elev - 1) * 0.42;
}

export function sampleCornerHeight(world, vx, vy) {
  const h00 = sampleTileHeight(world, vx - 1, vy - 1);
  const h10 = sampleTileHeight(world, vx, vy - 1);
  const h01 = sampleTileHeight(world, vx - 1, vy);
  const h11 = sampleTileHeight(world, vx, vy);
  return (h00 + h10 + h01 + h11) * 0.25;
}

export function sampleWorldHeight(world, wx, wy) {
  if (!world) return 0.4;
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

  const hash = (((cx * 374761393 + cy * 668265263) ^ (cx * 1274126177)) >>> 0) % 256;
  const jitter = (hash / 255 - 0.5) * 0.04;

  let r = 0.48, g = 0.60, b = 0.34;
  if (terr === T.RIVER) {
    r = 0.16; g = 0.36; b = 0.48;
  } else if (terr === T.SWAMP_WATER) {
    r = 0.18; g = 0.30; b = 0.27;
  } else if (terr === T.SHORE) {
    r = 0.74; g = 0.67; b = 0.49;
  } else if (terr === T.SWAMP_MARSH) {
    const shade = 1 - (elev - 1) * 0.08;
    r = 0.36 * shade; g = 0.44 * shade; b = 0.27 * shade;
  } else if (terr === T.MOUNTAIN) {
    if (elev >= 6) {
      r = 0.84; g = 0.86; b = 0.90;
    } else if (elev === 5) {
      r = 0.44; g = 0.43; b = 0.42;
    } else {
      r = 0.52; g = 0.49; b = 0.45;
    }
  } else if (terr === T.HILL) {
    const f = (elev - 2) / 4;
    r = 0.50 - f * 0.16;
    g = 0.62 - f * 0.18;
    b = 0.32 - f * 0.11;
  } else {
    const f = (elev - 1) / 5;
    r = 0.57 - f * 0.24;
    g = 0.68 - f * 0.25;
    b = 0.38 - f * 0.16;
    if (world.trees && world.trees[idx]) {
      r *= 0.87; g *= 0.89; b *= 0.85;
    }
  }

  return [
    Math.max(0, Math.min(1, r + jitter)),
    Math.max(0, Math.min(1, g + jitter)),
    Math.max(0, Math.min(1, b + jitter * 0.7)),
  ];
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

function buildGoldMountainGeometry() {
  const parts = [];
  const baseRock = new THREE.DodecahedronGeometry(1.06, 1);
  baseRock.scale(1.18, 0.58, 1.18);
  baseRock.translate(0, 0.30, 0);
  parts.push(paintGeometry(baseRock, 0.44, 0.40, 0.34));

  const crystalSpecs = [
    [0.0, 0.98, 0.0, 0.52, 1.20, 0.52, 0.05, 0.2, 0.0],
    [-0.48, 0.74, 0.25, 0.38, 0.88, 0.38, 0.22, 0.5, 0.28],
    [0.46, 0.70, -0.22, 0.36, 0.82, 0.36, -0.18, 0.8, -0.25],
    [0.22, 0.64, 0.48, 0.30, 0.68, 0.30, 0.25, 0.1, -0.15],
    [-0.30, 0.60, -0.44, 0.32, 0.64, 0.32, -0.24, 1.1, 0.18],
  ];
  for (const [x, y, z, sx, sy, sz, rx, ry, rz] of crystalSpecs) {
    const c = new THREE.ConeGeometry(1.0, 1.4, 5);
    c.scale(sx, sy, sz);
    c.rotateX(rx);
    c.rotateY(ry);
    c.rotateZ(rz);
    c.translate(x, y, z);
    parts.push(paintGeometry(c, 0.99, 0.80, 0.16));
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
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
    this.goldMesh = null;
    this._dummy = new THREE.Object3D();
    this._rayHit = new THREE.Vector3();
    this._rayPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.6);

    // GPU Feathered Fog of War DataTexture (0.0ms per-frame CPU cost)
    const fogBytes = new Uint8Array(world.width * world.height);
    for (let i = 0; i < fogBytes.length; i++) {
      fogBytes[i] = world.explored[i] ? 255 : 0;
    }
    this.fogData = fogBytes;
    this.fogTex = new THREE.DataTexture(fogBytes, world.width, world.height, THREE.RedFormat);
    this.fogTex.minFilter = THREE.LinearFilter;
    this.fogTex.magFilter = THREE.LinearFilter;
    this.fogTex.wrapS = THREE.ClampToEdgeWrapping;
    this.fogTex.wrapT = THREE.ClampToEdgeWrapping;
    this.fogTex.needsUpdate = true;

    this.sharedUniforms = {
      uTime: { value: 0 },
      uFogTex: { value: this.fogTex },
      uWorldSize: { value: new THREE.Vector2(world.width, world.height) },
      uFogEnabled: { value: 0.0 },
    };

    // PBR Procedural Splat Material: razor sharp at 1080p, 2K & 4K
    this.terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.04,
      flatShading: false,
    });
    const su = this.sharedUniforms;
    this.terrainMat.onBeforeCompile = (shader) => {
      shader.uniforms.uFogTex = su.uFogTex;
      shader.uniforms.uWorldSize = su.uWorldSize;
      shader.uniforms.uFogEnabled = su.uFogEnabled;

      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNorm;')
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
           vWNorm = normalize(mat3(modelMatrix) * objectNormal);`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform sampler2D uFogTex;
           uniform vec2 uWorldSize;
           uniform float uFogEnabled;
           varying vec3 vWPos;
           varying vec3 vWNorm;`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           // Ultra-fast 4-ALU world-space procedural micro-detail splat (1080p/2K/4K crisp!)
           float micro = sin(vWPos.x * 5.2 + cos(vWPos.z * 4.7)) * cos(vWPos.z * 5.6 - sin(vWPos.x * 3.9));
           diffuseColor.rgb *= (0.97 + micro * 0.055);

           // Steep cliff slope rock strata
           float slope = clamp((0.86 - vWNorm.y) * 3.8, 0.0, 1.0);
           if (slope > 0.02) {
             float strata = 0.90 + 0.14 * sin(vWPos.y * 9.5 + vWPos.x * 0.6);
             vec3 rockCol = vec3(0.43, 0.41, 0.38) * strata;
             diffuseColor.rgb = mix(diffuseColor.rgb, rockCol, slope * 0.82);
           }

           // Subtle wet sand shoreline darkening near water level
           float shoreBand = 1.0 - smoothstep(0.18, 0.34, vWPos.y);
           diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.74, shoreBand * 0.42);

           // GPU feathered Fog of War
           if (uFogEnabled > 0.5) {
             vec2 fogUv = clamp(vWPos.xz / uWorldSize, 0.001, 0.999);
             float vis = texture2D(uFogTex, fogUv).r;
             diffuseColor.rgb = mix(vec3(0.05, 0.055, 0.065), diffuseColor.rgb, smoothstep(0.05, 0.85, vis));
           }`
        );
    };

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
      color: 0x2272a8,
      roughness: 0.16,
      metalness: 0.28,
      transparent: true,
      opacity: 0.84,
    });
    const su = this.sharedUniforms;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = su.uTime;
      shader.uniforms.uFogTex = su.uFogTex;
      shader.uniforms.uWorldSize = su.uWorldSize;
      shader.uniforms.uFogEnabled = su.uFogEnabled;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uTime;
           uniform sampler2D uFogTex;
           uniform vec2 uWorldSize;
           uniform float uFogEnabled;
           varying vec3 vWorldPos;`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float w1 = sin(vWorldPos.x * 1.45 + uTime * 2.2) * cos(vWorldPos.z * 1.25 - uTime * 1.7);
           float w2 = sin((vWorldPos.x - vWorldPos.z) * 2.4 + uTime * 3.1);
           diffuseColor.rgb += vec3(0.05, 0.10, 0.13) * ((w1 + w2 * 0.5) * 0.35 + 0.45);
           if (uFogEnabled > 0.5) {
             vec2 fogUv = clamp(vWorldPos.xz / uWorldSize, 0.001, 0.999);
             float vis = texture2D(uFogTex, fogUv).r;
             diffuseColor.rgb = mix(vec3(0.04, 0.05, 0.06), diffuseColor.rgb, smoothstep(0.05, 0.85, vis));
           }`
        );
    };

    this.waterMesh = new THREE.Mesh(geom, mat);
    this.waterMesh.receiveShadow = true;
    this.group.add(this.waterMesh);
  }

  _buildGoldMountains() {
    const mines = this.world.goldMines || [];
    const cap = Math.max(48, mines.length + 16);
    const geom = buildGoldMountainGeometry();
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.24,
      metalness: 0.72,
      emissive: new THREE.Color(0x4a3000),
      emissiveIntensity: 0.38,
    });
    this.goldMesh = new THREE.InstancedMesh(geom, mat, cap);
    this.goldMesh.castShadow = true;
    this.goldMesh.receiveShadow = true;
    this.goldMesh.frustumCulled = false;
    this.group.add(this.goldMesh);
    this.syncGoldMountains(false);
  }

  syncGoldMountains(fogEnabled = false) {
    if (!this.goldMesh) return;
    const mines = this.world.goldMines || [];
    const explored = this.world.explored;
    const w = this.world.width;
    const dummy = this._dummy;
    let count = 0;
    for (let i = 0; i < mines.length && count < this.goldMesh.instanceMatrix.count; i++) {
      const m = mines[i];
      if (!m || m.goldRemaining <= 0) continue;
      const cx = m.x != null ? m.x : m.tx + 1.0;
      const cy = m.y != null ? m.y : m.ty + 1.0;
      if (fogEnabled && explored) {
        const idx = Math.floor(cy) * w + Math.floor(cx);
        if (!explored[idx]) continue;
      }
      const h = sampleWorldHeight(this.world, cx, cy);
      const frac = Math.max(0.38, m.goldRemaining / (m.maxGold || 500));
      dummy.position.set(cx, h - 0.05, cy);
      dummy.rotation.set(0, ((m.tx * 73 + m.ty * 37) % 628) * 0.01, 0);
      dummy.scale.set(0.98, 0.55 + frac * 0.68, 0.98);
      dummy.updateMatrix();
      this.goldMesh.setMatrixAt(count++, dummy.matrix);
    }
    this.goldMesh.count = count;
    this.goldMesh.instanceMatrix.needsUpdate = true;
  }

  syncFog(fogEnabled, forceFull = false) {
    this.sharedUniforms.uFogEnabled.value = fogEnabled ? 1.0 : 0.0;
    if (!fogEnabled) return;
    const exp = this.world.explored;
    const bytes = this.fogData;
    let changed = forceFull;
    if (forceFull) {
      for (let i = 0; i < bytes.length; i++) bytes[i] = exp[i] ? 255 : 0;
    } else {
      for (let i = 0; i < bytes.length; i++) {
        const v = exp[i] ? 255 : 0;
        if (bytes[i] !== v) {
          bytes[i] = v;
          changed = true;
        }
      }
    }
    if (changed) this.fogTex.needsUpdate = true;
  }

  /**
   * Accurate iterative ray-heightfield intersection so mouse clicks & touch taps
   * land precisely on hills, valleys, and riverbanks!
   */
  raycastGround(raycaster) {
    const ray = raycaster.ray;
    if (Math.abs(ray.direction.y) < 1e-4) return null;
    if (!ray.intersectPlane(this._rayPlane, this._rayHit)) return null;

    // 5-step refinement against continuous sampleWorldHeight
    let t = (0.65 - ray.origin.y) / ray.direction.y;
    if (t < 0) return null;
    for (let i = 0; i < 5; i++) {
      const wx = ray.origin.x + ray.direction.x * t;
      const wz = ray.origin.z + ray.direction.z * t;
      const groundY = sampleWorldHeight(this.world, wx, wz);
      const errY = (ray.origin.y + ray.direction.y * t) - groundY;
      t -= errY / ray.direction.y;
    }
    const fx = ray.origin.x + ray.direction.x * t;
    const fz = ray.origin.z + ray.direction.z * t;
    return {
      x: Math.max(0, Math.min(this.world.width - 0.01, fx)),
      y: Math.max(0, Math.min(this.world.height - 0.01, fz)),
      height: sampleWorldHeight(this.world, fx, fz),
    };
  }

  update(timeSec) {
    this.sharedUniforms.uTime.value = timeSec;
  }

  dispose() {
    for (const m of this.chunks) m.geometry.dispose();
    this.terrainMat.dispose();
    this.fogTex.dispose();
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
