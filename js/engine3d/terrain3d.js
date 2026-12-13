/**
 * Stretch PBR 3D Heightfield Terrain, GPU Feathered Fog of War,
 * Animated Reflective Water, Crystalline 4-Tile Gold Mountains & Heightfield Raycasting.
 */
import * as THREE from '../vendor/three.module.min.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { getTerrainTexturePack, getEntityTexturePack } from './textures3d.js';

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

function paintGoldPart(geom, r, g, b, goldMask = 0.0, aoFloor = 0.72) {
  const nonIdx = geom.index ? geom.toNonIndexed() : geom;
  if (nonIdx.attributes.uv) nonIdx.deleteAttribute('uv');
  const pos = nonIdx.attributes.position;
  const count = pos.count;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const span = Math.max(0.25, maxY - minY);
  const colors = new Float32Array(count * 3);
  const masks = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const y = pos.getY(i);
    const localF = Math.max(0, Math.min(1, (y - minY) / span));
    const groundF = Math.max(0, Math.min(1, y / 0.42));
    const ao = goldMask > 0.7 ? 0.88 + 0.12 * localF : aoFloor + (1.0 - aoFloor) * (localF * 0.55 + groundF * 0.45);
    colors[i * 3] = Math.min(1, r * ao);
    colors[i * 3 + 1] = Math.min(1, g * ao);
    colors[i * 3 + 2] = Math.min(1, b * ao);
    masks[i] = goldMask;
  }
  nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  nonIdx.setAttribute('aGoldMask', new THREE.BufferAttribute(masks, 1));
  if (nonIdx !== geom) geom.dispose();
  return nonIdx;
}

/**
 * Realistic 4-tile Gold Mountain / Gold Ore Outcrop:
 * - Interlocking craggy granite & dark slate boulders with baked contact AO
 * - Pale quartz host-rock bands
 * - Rich embedded faceted metallic gold ore seams & scattered loose gold nuggets
 */
function buildGoldMountainGeometry() {
  const parts = [];

  // 1. Craggy interlocking granite & dark slate boulders (rough matte rock, aGoldMask = 0.0)
  const rockSpecs = [
    // [x, y, z, sx, sy, sz, rx, ry, rz, r, g, b]
    [-0.08, 0.44, -0.06, 0.86, 0.68, 0.82, 0.18, 0.42, -0.14, 0.44, 0.43, 0.42], // Main central granite ridge
    [0.54, 0.34, 0.24, 0.62, 0.50, 0.58, -0.22, 1.15, 0.28, 0.39, 0.38, 0.37],   // East shoulder boulder
    [-0.58, 0.32, 0.28, 0.58, 0.46, 0.54, 0.30, 2.05, -0.20, 0.46, 0.44, 0.41],  // West shoulder boulder
    [0.14, 0.36, -0.58, 0.64, 0.54, 0.52, -0.16, 0.80, 0.18, 0.36, 0.36, 0.38],  // North dark slate crag
    [-0.44, 0.24, -0.46, 0.46, 0.34, 0.44, 0.25, 1.70, 0.12, 0.42, 0.40, 0.38],  // NW low crag
    [0.18, 0.22, 0.64, 0.52, 0.30, 0.44, -0.12, 0.35, -0.22, 0.48, 0.45, 0.40],  // South apron boulder
    [-0.86, 0.13, -0.08, 0.30, 0.20, 0.28, 0.40, 0.90, 0.20, 0.45, 0.43, 0.40],  // Loose perimeter rock W
    [0.84, 0.12, -0.28, 0.28, 0.18, 0.26, -0.30, 1.40, -0.15, 0.40, 0.39, 0.38], // Loose perimeter rock E
  ];
  for (const [x, y, z, sx, sy, sz, rx, ry, rz, r, g, b] of rockSpecs) {
    const rock = new THREE.DodecahedronGeometry(1.0, 0);
    rock.scale(sx, sy, sz);
    rock.rotateX(rx);
    rock.rotateY(ry);
    rock.rotateZ(rz);
    rock.translate(x, y, z);
    parts.push(paintGoldPart(rock, r, g, b, 0.0, 0.68));
  }

  // 2. White-cream quartz host-rock veins cutting across the granite (aGoldMask = 0.35)
  const quartzSpecs = [
    [-0.06, 0.64, 0.18, 0.54, 0.24, 0.28, 0.32, 0.55, 0.24],
    [0.34, 0.50, -0.22, 0.44, 0.20, 0.24, -0.28, 1.25, -0.35],
    [-0.40, 0.46, 0.10, 0.36, 0.20, 0.24, 0.20, -0.60, 0.30],
  ];
  for (const [x, y, z, sx, sy, sz, rx, ry, rz] of quartzSpecs) {
    const q = new THREE.DodecahedronGeometry(0.65, 0);
    q.scale(sx, sy, sz);
    q.rotateX(rx);
    q.rotateY(ry);
    q.rotateZ(rz);
    q.translate(x, y, z);
    parts.push(paintGoldPart(q, 0.86, 0.82, 0.72, 0.35, 0.80));
  }

  // 3. Rich faceted metallic gold ore veins & exposed chunky nuggets (aGoldMask = 1.0)
  const veinSpecs = [
    // Prominent crown gold seam & crevices
    [-0.04, 0.94, -0.02, 0.46, 0.36, 0.40, 0.22, 0.45, -0.18],
    [0.24, 0.74, 0.22, 0.34, 0.28, 0.30, -0.30, 1.05, 0.34],
    [-0.32, 0.68, 0.18, 0.32, 0.26, 0.28, 0.38, 0.20, -0.28],
    [0.38, 0.56, -0.24, 0.30, 0.26, 0.26, -0.25, 1.85, -0.20],
    [-0.22, 0.62, -0.38, 0.28, 0.24, 0.26, 0.18, 2.40, 0.30],
    [0.58, 0.46, 0.30, 0.24, 0.22, 0.24, 0.42, 0.75, -0.32],
    [-0.56, 0.44, 0.32, 0.22, 0.20, 0.22, -0.34, 1.50, 0.22],
    // Exposed rich nuggets glistening along the lower rim
    [0.14, 0.34, 0.66, 0.22, 0.16, 0.20, 0.26, 0.60, 0.15],
    [-0.28, 0.24, 0.76, 0.16, 0.12, 0.16, -0.20, 1.10, -0.25],
    [0.72, 0.20, -0.06, 0.17, 0.13, 0.15, 0.30, 0.40, 0.20],
    [-0.74, 0.22, -0.22, 0.15, 0.12, 0.15, -0.18, 2.00, 0.12],
  ];
  for (const [x, y, z, sx, sy, sz, rx, ry, rz] of veinSpecs) {
    const v = new THREE.OctahedronGeometry(1.0, 0);
    v.scale(sx, sy, sz);
    v.rotateX(rx);
    v.rotateY(ry);
    v.rotateZ(rz);
    v.translate(x, y, z);
    parts.push(paintGoldPart(v, 1.0, 0.80, 0.18, 1.0, 0.90));
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
}

export class Terrain3D {
  constructor(scene, world, maxAnisotropy = 4, qualityTier = 'medium') {
    this.scene = scene;
    this.world = world;
    this.qualityTier = qualityTier;
    this.maxAnisotropy = maxAnisotropy;
    this.group = new THREE.Group();
    this.group.name = 'Terrain3DGroup';
    this.scene.add(this.group);

    this.terrainTexPack = getTerrainTexturePack(maxAnisotropy);
    this.entityTexPack = getEntityTexturePack(maxAnisotropy);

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

    // Age of Empires Multi-Layer PBR Terrain Splatting + Sobel Normal Perturbation
    this.terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.90,
      metalness: 0.03,
      flatShading: false,
    });
    const su = this.sharedUniforms;
    const tPack = this.terrainTexPack;
    const bumpAmt = qualityTier === 'low' ? 0.0 : 0.62;
    this.terrainMat.onBeforeCompile = (shader) => {
      shader.uniforms.uFogTex = su.uFogTex;
      shader.uniforms.uWorldSize = su.uWorldSize;
      shader.uniforms.uFogEnabled = su.uFogEnabled;
      shader.uniforms.uTerrAlb = { value: tPack.albedoAtlas };
      shader.uniforms.uTerrNrm = { value: tPack.normalAtlas };
      shader.uniforms.uTerrBump = { value: bumpAmt };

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
           uniform sampler2D uTerrAlb;
           uniform sampler2D uTerrNrm;
           uniform float uTerrBump;
           uniform vec2 uWorldSize;
           uniform float uFogEnabled;
           varying vec3 vWPos;
           varying vec3 vWNorm;

           vec4 sampleTerrCell(sampler2D atlas, vec2 uv, vec2 dux, vec2 duy, vec2 cell) {
             vec2 local = clamp(fract(uv), 0.004, 0.996);
             vec2 atlasUv = (cell + local) * 0.5;
             return textureGrad(atlas, atlasUv, dux * 0.5, duy * 0.5);
           }

           vec3 perturbTerrNormal(vec3 surfNorm, vec3 mapN, vec2 uv, float scale) {
             vec3 q0 = dFdx(-vViewPosition.xyz);
             vec3 q1 = dFdy(-vViewPosition.xyz);
             vec2 st0 = dFdx(uv);
             vec2 st1 = dFdy(uv);
             vec3 N = normalize(surfNorm);
             vec3 q1perp = cross(q1, N);
             vec3 q0perp = cross(N, q0);
             vec3 T = q1perp * st0.x + q0perp * st1.x;
             vec3 B = q1perp * st0.y + q0perp * st1.y;
             float det = max(dot(T, T), dot(B, B));
             float s = (det == 0.0) ? 0.0 : inversesqrt(det);
             return normalize(N + (T * (mapN.x * scale) + B * (mapN.y * scale)) * s);
           }`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           vec2 tUv = vWPos.xz * 0.145;
           vec2 tDux = dFdx(tUv);
           vec2 tDuy = dFdy(tUv);

           // Smooth low-frequency organic biome patch mask for AoE earth/grass mottling
           float earthPatch = smoothstep(0.28, 0.78, sin(vWPos.x * 0.095 + cos(vWPos.z * 0.085)) * 0.5 + 0.5);
           float slope = clamp((0.86 - vWNorm.y) * 3.8, 0.0, 1.0);
           float highRock = clamp((vWPos.y - 1.38) * 1.1, 0.0, 1.0);
           float rockW = clamp(max(slope * 0.92, highRock * 0.75), 0.0, 1.0);
           float shoreW = 1.0 - smoothstep(0.18, 0.44, vWPos.y);

           vec3 grassTex = sampleTerrCell(uTerrAlb, tUv, tDux, tDuy, vec2(0.0, 1.0)).rgb;
           vec3 groundTint = grassTex;
           if (earthPatch > 0.04) {
             vec3 dirtTex = sampleTerrCell(uTerrAlb, tUv * 1.15, tDux * 1.15, tDuy * 1.15, vec2(1.0, 1.0)).rgb;
             groundTint = mix(grassTex, dirtTex, earthPatch * 0.34);
           }
           // Keep meadow texture low-contrast & warm so armies/buildings pop cleanly
           diffuseColor.rgb *= mix(vec3(1.0), groundTint * 1.20, 0.78);

           // Stratified weathered cliff rock on hills & mountains (fetched only on slopes/peaks!)
           if (rockW > 0.02) {
             vec3 rockTex = sampleTerrCell(uTerrAlb, tUv * 1.05, tDux * 1.05, tDuy * 1.05, vec2(0.0, 0.0)).rgb;
             vec3 cliffCol = rockTex * vec3(0.76, 0.73, 0.68);
             float snowCap = smoothstep(3.1, 4.1, vWPos.y) * clamp(vWNorm.y * 1.2, 0.0, 1.0);
             cliffCol = mix(cliffCol, vec3(0.90, 0.92, 0.96), snowCap * 0.85);
             diffuseColor.rgb = mix(diffuseColor.rgb, cliffCol, rockW * 0.88);
           }

           // Wet sandy riverbank sediment near water level (fetched only near shorelines!)
           if (shoreW > 0.01) {
             vec3 sandTex = sampleTerrCell(uTerrAlb, tUv * 1.25, tDux * 1.25, tDuy * 1.25, vec2(1.0, 0.0)).rgb;
             vec3 wetSand = sandTex * vec3(0.78, 0.72, 0.58);
             diffuseColor.rgb = mix(diffuseColor.rgb, wetSand, shoreW * 0.62);
           }

           // GPU feathered Fog of War
           if (uFogEnabled > 0.5) {
             vec2 fogUv = clamp(vWPos.xz / uWorldSize, 0.001, 0.999);
             float vis = texture2D(uFogTex, fogUv).r;
             diffuseColor.rgb = mix(vec3(0.05, 0.055, 0.065), diffuseColor.rgb, smoothstep(0.05, 0.85, vis));
           }`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
           if (uTerrBump > 0.01) {
             vec2 nUv = vWPos.xz * 0.145;
             vec2 nDux = dFdx(nUv);
             vec2 nDuy = dFdy(nUv);
             float nSlope = clamp((0.86 - vWNorm.y) * 3.8, 0.0, 1.0);
             float nShore = 1.0 - smoothstep(0.18, 0.44, vWPos.y);
             vec3 nBlend = sampleTerrCell(uTerrNrm, nUv, nDux, nDuy, vec2(0.0, 1.0)).xyz * 2.0 - 1.0;
             if (nSlope > 0.03) {
               vec3 nRock = sampleTerrCell(uTerrNrm, nUv * 1.05, nDux * 1.05, nDuy * 1.05, vec2(0.0, 0.0)).xyz * 2.0 - 1.0;
               nBlend = mix(nBlend, nRock, nSlope);
             }
             if (nShore > 0.03) {
               vec3 nSand = sampleTerrCell(uTerrNrm, nUv * 1.25, nDux * 1.25, nDuy * 1.25, vec2(1.0, 0.0)).xyz * 2.0 - 1.0;
               nBlend = mix(nBlend, nSand, nShore * 0.65);
             }
             float bStr = uTerrBump * (0.48 + nSlope * 0.85);
             normal = perturbTerrNormal(normal, nBlend, nUv, bStr);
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
           // Dual-scrolling sunlit Age of Empires water caustics & subtle shoreline foam
           float w1 = sin(vWorldPos.x * 1.45 + uTime * 2.1) * cos(vWorldPos.z * 1.25 - uTime * 1.6);
           float w2 = sin((vWorldPos.x - vWorldPos.z) * 2.3 + uTime * 2.9);
           float w3 = cos((vWorldPos.x * 0.8 + vWorldPos.z * 1.7) * 2.1 - uTime * 1.9);
           float caustic = smoothstep(0.42, 0.95, (w1 + w2 * 0.6 + w3 * 0.4) * 0.45 + 0.48);
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.14, 0.46, 0.66), 0.35);
           diffuseColor.rgb += vec3(0.14, 0.24, 0.26) * caustic;
           float foamWave = smoothstep(0.66, 0.95, sin(vWorldPos.x * 3.1 + vWorldPos.z * 2.7 + uTime * 3.4) * 0.5 + 0.5);
           diffuseColor.rgb += vec3(0.22, 0.28, 0.30) * foamWave * 0.24;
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
      roughness: 0.86,
      metalness: 0.05,
      flatShading: true,
    });
    const su = this.sharedUniforms;
    const ePack = this.entityTexPack;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = su.uTime;
      shader.uniforms.uRockAlb = { value: ePack.albedoAtlas };
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           attribute float aGoldMask;
           varying float vGoldMask;
           varying vec3 vGoldWPos;
           varying vec3 vGoldObjPos;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vGoldMask = aGoldMask;
           vGoldObjPos = position;
           #ifdef USE_INSTANCING
             vGoldWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
           #else
             vGoldWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
           #endif`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uTime;
           uniform sampler2D uRockAlb;
           varying float vGoldMask;
           varying vec3 vGoldWPos;
           varying vec3 vGoldObjPos;`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           // Cell (3,0) in WebGL Y-up = bottom-right cell 7 (Fractured Mineral Ore Rock)
           vec2 rUv = (vGoldObjPos.xz + vGoldObjPos.y * 0.55) * 0.85;
           vec2 cellUv = (vec2(3.0, 0.0) + clamp(fract(rUv), 0.006, 0.994)) * vec2(0.25, 0.5);
           vec3 rockDetail = textureGrad(uRockAlb, cellUv, dFdx(rUv) * vec2(0.25, 0.5), dFdy(rUv) * vec2(0.25, 0.5)).rgb;
           diffuseColor.rgb *= mix(rockDetail * 1.15, vec3(1.0), smoothstep(0.55, 0.95, vGoldMask));`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
           roughnessFactor = mix(0.88, 0.18, vGoldMask);`
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `#include <metalnessmap_fragment>
           metalnessFactor = mix(0.04, 0.92, vGoldMask);`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           float goldMask = smoothstep(0.55, 0.95, vGoldMask);
           float glint = 0.5 + 0.5 * sin(uTime * 2.4 + vGoldWPos.x * 2.7 + vGoldWPos.z * 2.1);
           totalEmissiveRadiance += vec3(0.46, 0.30, 0.03) * goldMask * (0.45 + 0.55 * glint);`
        );
    };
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
