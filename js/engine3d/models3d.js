/**
 * Astro 3D v3.2.0 — Refined Stylized Low-Poly 3D Asset & GPU Rigging Library:
 * - Single-draw-call InstancedMesh shader with:
 *   1) Per-vertex PBR material channels (aMatProps: roughness, metalness, emissive)
 *   2) Baked height-contact Ambient Occlusion in vertex colors
 *   3) GPU Vertex-Shader Rigging (aAnimData + per-instance aAnimState vec4):
 *      - Group 1/2: Articulated striding legs & galloping horse/elephant legs
 *      - Group 3: Swinging swords, lances, axes, pickaxes, bows & priest staves
 *      - Group 4: Wind-fluttering banners, pennants, capes & helmet plumes
 *      - Group 5: Continuously spinning Farm windmill sails
 *      - Group 6: Rolling Roman Chariot spoked wheels
 *      - Group 7: Bobbing horse heads/necks & elephant trunks
 * - Sculpted LOD0 for all 13 historical Buildings + LOD0/LOD1 for all 12 Units
 * - External .glb override loader via locally vendored GLTFLoader.js
 */
import * as THREE from '../vendor/three.module.min.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { getEntityTexturePack } from './textures3d.js';

// Material presets: [roughness, metalness, emissiveBoost, texId (0..7)]
// texId: 0=Ashlar Stone, 1=Oak Timber, 2=Golden Thatch, 3=Roof Shingles,
//        4=Classical Marble, 5=Woven Linen, 6=Hammered Metal, 7=Mineral Rock
const MAT_STONE   = [0.86, 0.04, 0.0, 0];
const MAT_MARBLE  = [0.56, 0.08, 0.0, 4];
const MAT_WOOD    = [0.84, 0.03, 0.0, 1];
const MAT_THATCH  = [0.92, 0.00, 0.0, 2];
const MAT_ROOF    = [0.68, 0.06, 0.0, 3];
const MAT_CLOTH   = [0.78, 0.04, 0.0, 5];
const MAT_SKIN    = [0.72, 0.02, 0.0, 8]; // 8 = clean skin/smooth (minimal texture grain)
const MAT_LEATHER = [0.68, 0.06, 0.0, 5];
const MAT_STEEL   = [0.28, 0.86, 0.0, 6];
const MAT_BRONZE  = [0.32, 0.78, 0.0, 6];
const MAT_GOLD    = [0.22, 0.92, 0.08, 6];
const MAT_IVORY   = [0.46, 0.06, 0.0, 4];
const MAT_ROCK    = [0.88, 0.04, 0.0, 7];
const MAT_GLOW    = [0.35, 0.05, 0.85, 8];
const MAT_FIRE    = [0.30, 0.00, 1.35, 8];
const MAT_MAGIC   = [0.22, 0.15, 1.25, 8];
const MAT_MUMMY   = [0.40, 0.05, 0.95, 5];

// Animation channel IDs for GPU vertex shader
const ANIM_STATIC  = 0;
const ANIM_LEG_L   = 1;
const ANIM_LEG_R   = 2;
const ANIM_WEAPON  = 3;
const ANIM_BANNER  = 4;
const ANIM_SPIN_Z  = 5; // Windmill sails
const ANIM_WHEEL_X = 6; // Chariot wheels
const ANIM_HEAD    = 7; // Horse head/neck, elephant trunk

function tag(
  geom,
  r,
  g,
  b,
  teamMask = 0.0,
  matProps = MAT_STONE,
  animGroup = ANIM_STATIC,
  pivot = null,
  aoFloor = 0.76
) {
  const nonIdx = geom.index ? geom.toNonIndexed() : geom;
  if (nonIdx.attributes.uv) nonIdx.deleteAttribute('uv');
  const posAttr = nonIdx.attributes.position;
  const count = posAttr.count;
  const colors = new Float32Array(count * 3);
  const masks = new Float32Array(count);
  const props = new Float32Array(count * 3);
  const anims = new Float32Array(count * 4);
  const texIds = new Float32Array(count);

  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const py = posAttr.getY(i);
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
  }
  const spanY = Math.max(0.28, maxY - minY);
  const rough = matProps[0];
  const metal = matProps[1];
  const emiss = matProps[2];
  const texId = matProps.length >= 4 ? matProps[3] : 0;
  const pivX = pivot ? pivot[0] : 0;
  const pivY = pivot ? pivot[1] : 0;
  const pivZ = pivot ? pivot[2] : 0;

  for (let i = 0; i < count; i++) {
    const py = posAttr.getY(i);
    // Baked vertical + ground-contact Ambient Occlusion (skipped on emissive parts)
    let ao = 1.0;
    if (emiss < 0.15) {
      const localFrac = Math.max(0, Math.min(1, (py - minY) / spanY));
      const groundAO = Math.max(0, Math.min(1, py / 0.45));
      ao = aoFloor + (1.0 - aoFloor) * (localFrac * 0.55 + groundAO * 0.45);
    }
    colors[i * 3] = Math.min(1, r * ao);
    colors[i * 3 + 1] = Math.min(1, g * ao);
    colors[i * 3 + 2] = Math.min(1, b * ao);
    masks[i] = teamMask;
    props[i * 3] = rough;
    props[i * 3 + 1] = metal;
    props[i * 3 + 2] = emiss;
    anims[i * 4] = animGroup;
    anims[i * 4 + 1] = pivY;
    anims[i * 4 + 2] = pivZ;
    anims[i * 4 + 3] = pivX;
    texIds[i] = texId;
  }
  nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  nonIdx.setAttribute('aTeamMask', new THREE.BufferAttribute(masks, 1));
  nonIdx.setAttribute('aMatProps', new THREE.BufferAttribute(props, 3));
  nonIdx.setAttribute('aAnimData', new THREE.BufferAttribute(anims, 4));
  nonIdx.setAttribute('aTexId', new THREE.BufferAttribute(texIds, 1));
  if (nonIdx !== geom) geom.dispose();
  return nonIdx;
}

function mergeParts(parts) {
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
}

export function createTeamMaskedMaterial(sharedUniforms = null, maxAnisotropy = 4, qualityTier = 'medium') {
  const uTimeObj = sharedUniforms && sharedUniforms.uTime ? sharedUniforms.uTime : { value: 0 };
  const texPack = getEntityTexturePack(maxAnisotropy);
  const bumpScale = qualityTier === 'low' ? 0.0 : 0.68;

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.12,
    flatShading: true,
  });
  mat.userData.uTime = uTimeObj;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTimeObj;
    shader.uniforms.uEntAlb = { value: texPack.albedoAtlas };
    shader.uniforms.uEntNrm = { value: texPack.normalAtlas };
    shader.uniforms.uEntBump = { value: bumpScale };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        attribute float aTeamMask;
        attribute vec3 aMatProps;
        attribute vec4 aAnimData;
        attribute vec4 aAnimState;
        attribute float aTexId;
        varying vec3 vMatProps;
        varying float vHitFlash;
        varying float vActiveBoost;
        varying float vDmgDark;
        varying vec3 vObjPos;
        varying vec3 vObjNorm;
        varying float vTexId;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        // Lock object-space coordinates BEFORE GPU limb/flag/windmill animation so textures NEVER slide!
        vObjPos = position;
        vObjNorm = normal;
        vTexId = aTexId;
        vMatProps = aMatProps;
        vHitFlash = 0.0;
        vActiveBoost = 0.0;
        vDmgDark = 0.0;
        #ifdef USE_INSTANCING
          float grp = aAnimData.x;
          vec3 piv = vec3(aAnimData.w, aAnimData.y, aAnimData.z);
          float walkPh = aAnimState.x;
          float atkOrAct = aAnimState.y;
          float flashOrDmg = aAnimState.z;
          float moveOrFlag = aAnimState.w;

          // Flag >= 1.5 denotes Building instance; < 1.5 denotes Unit instance
          if (moveOrFlag > 1.5) {
            vActiveBoost = atkOrAct;
            vDmgDark = flashOrDmg * 0.28;
          } else {
            vHitFlash = flashOrDmg;
          }

          if (grp > 0.5 && grp < 2.5) {
            // Groups 1 & 2: Left/Right striding or galloping legs around X axis
            float dir = (grp < 1.5) ? 1.0 : -1.0;
            float ang = sin(walkPh) * 0.58 * clamp(moveOrFlag, 0.0, 1.0) * dir;
            vec3 rel = transformed - piv;
            float cs = cos(ang);
            float sn = sin(ang);
            transformed = piv + vec3(rel.x, rel.y * cs - rel.z * sn, rel.y * sn + rel.z * cs);
          } else if (grp > 2.5 && grp < 3.5) {
            // Group 3: Weapon arm / sword / spear / bow / staff
            float mv = clamp(moveOrFlag, 0.0, 1.0);
            float ang = -sin(walkPh) * 0.24 * mv - atkOrAct * 1.18 + sin(uTime * 2.3 + walkPh) * 0.045;
            vec3 rel = transformed - piv;
            float cs = cos(ang);
            float sn = sin(ang);
            transformed = piv + vec3(rel.x, rel.y * cs - rel.z * sn, rel.y * sn + rel.z * cs + atkOrAct * 0.20);
          } else if (grp > 3.5 && grp < 4.5) {
            // Group 4: Wind-fluttering banners, pennants, cloaks & plumes
            float dist = length(transformed.xz - piv.xz);
            float spd = 4.4 + atkOrAct * 3.8 + clamp(moveOrFlag, 0.0, 1.0) * 1.8;
            float ph = uTime * spd + walkPh * 2.7 + dist * 4.8;
            transformed.z += sin(ph) * 0.14 * dist;
            transformed.x += cos(ph * 0.7) * 0.04 * dist;
            transformed.y += cos(ph * 0.9) * 0.045 * dist;
          } else if (grp > 4.5 && grp < 5.5) {
            // Group 5: Continuously spinning Windmill Sails around Z axis
            float ang = uTime * (1.35 + atkOrAct * 1.55) + walkPh;
            vec3 rel = transformed - piv;
            float cs = cos(ang);
            float sn = sin(ang);
            transformed = piv + vec3(rel.x * cs - rel.y * sn, rel.x * sn + rel.y * cs, rel.z);
          } else if (grp > 5.5 && grp < 6.5) {
            // Group 6: Rolling Chariot Wheels around X axis
            float ang = walkPh * 1.55;
            vec3 rel = transformed - piv;
            float cs = cos(ang);
            float sn = sin(ang);
            transformed = piv + vec3(rel.x, rel.y * cs - rel.z * sn, rel.y * sn + rel.z * cs);
          } else if (grp > 6.5) {
            // Group 7: Horse head/neck or Elephant trunk nod
            float mv = clamp(moveOrFlag, 0.0, 1.0);
            float ang = sin(walkPh * 2.0) * 0.16 * mv + sin(uTime * 2.5 + walkPh) * 0.055 - atkOrAct * 0.30;
            vec3 rel = transformed - piv;
            float cs = cos(ang);
            float sn = sin(ang);
            transformed = piv + vec3(rel.x, rel.y * cs - rel.z * sn, rel.y * sn + rel.z * cs);
          }
        #endif`
      )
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
         #endif
         vColor.xyz *= (1.0 - vDmgDark);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uEntAlb;
        uniform sampler2D uEntNrm;
        uniform float uEntBump;
        varying vec3 vMatProps;
        varying float vHitFlash;
        varying float vActiveBoost;
        varying float vDmgDark;
        varying vec3 vObjPos;
        varying vec3 vObjNorm;
        varying float vTexId;

        vec2 computeBoxUv(vec3 objP, vec3 objN, float tid) {
          vec3 an = abs(objN);
          vec2 uv = (an.y > an.x && an.y > an.z) ? objP.xz : (an.x > an.z ? objP.zy : objP.xy);
          // Scale texture density per medieval material type
          float freq = (tid < 0.5) ? 0.92 : (tid < 1.5) ? 1.15 : (tid < 3.5) ? 1.35 : (tid < 4.5) ? 0.85 : (tid < 5.5) ? 1.85 : 1.30;
          return uv * freq;
        }

        vec4 sampleEntAtlas(sampler2D atlas, vec2 uv, vec2 dux, vec2 duy, float tid) {
          float idx = floor(clamp(tid, 0.0, 7.0) + 0.5);
          float col = mod(idx, 4.0);
          // WebGL CanvasTexture flips Y: canvas row 0 (top) is V in [0.5, 1.0], row 1 (bottom) is V in [0.0, 0.5]
          float row = 1.0 - floor(idx * 0.25);
          vec2 local = clamp(fract(uv), 0.008, 0.992);
          vec2 cellScale = vec2(0.25, 0.5);
          vec2 atlasUv = (vec2(col, row) + local) * cellScale;
          return textureGrad(atlas, atlasUv, dux * cellScale, duy * cellScale);
        }

        vec3 perturbEntNormal(vec3 surfNorm, vec3 mapN, vec2 uv, float scale) {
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
        float entDetailLum = 1.0;
        if (vTexId < 7.5 && vMatProps.z < 0.25) {
          vec2 eUv = computeBoxUv(vObjPos, vObjNorm, vTexId);
          vec3 det = sampleEntAtlas(uEntAlb, eUv, dFdx(eUv), dFdy(eUv), vTexId).rgb;
          // Strong architectural detail on masonry/wood/thatch/shingles/rock; subtler on cloth/metal
          float str = (vTexId < 4.5 || vTexId > 6.5) ? 0.88 : 0.62;
          vec3 modCol = mix(vec3(1.0), det * 1.12, str);
          diffuseColor.rgb *= modCol;
          entDetailLum = dot(det, vec3(0.333));
        }`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        if (uEntBump > 0.01 && vTexId < 7.5 && vMatProps.z < 0.25) {
          vec2 nUv = computeBoxUv(vObjPos, vObjNorm, vTexId);
          vec3 mapN = sampleEntAtlas(uEntNrm, nUv, dFdx(nUv), dFdy(nUv), vTexId).xyz * 2.0 - 1.0;
          float bStr = uEntBump * ((vTexId < 4.5 || vTexId > 6.5) ? 0.95 : 0.45);
          normal = perturbEntNormal(normal, mapN, nUv, bStr);
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        // Crevices & mortar lines stay rougher; raised stone/metal highlights stay crisper
        float rMod = clamp(1.08 - entDetailLum * 0.16, 0.86, 1.18);
        roughnessFactor = clamp(vMatProps.x * rMod, 0.14, 0.96);`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = clamp(vMatProps.y, 0.0, 0.94);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float emBoost = vMatProps.z * (1.0 + vActiveBoost * 0.65);
        totalEmissiveRadiance += vColor.rgb * emBoost;
        totalEmissiveRadiance += vec3(1.0, 0.96, 0.85) * vHitFlash * 0.92;`
      );
  };
  return mat;
}

// =========================================================================
// 13 SCULPTED 3D BUILDINGS (LOD0 — High Architectural Storytelling)
// =========================================================================

// 1. Base — Stone Keep Fortress, Stepped Plinth, Crenellations, Portcullis, 4 Spires & Waving Banner
function geomBase() {
  const p = [];
  // Stepped stone foundation
  const plinth = new THREE.BoxGeometry(3.82, 0.32, 3.82);
  plinth.translate(0, 0.16, 0);
  p.push(tag(plinth, 0.56, 0.53, 0.47, 0, MAT_STONE));

  const step2 = new THREE.BoxGeometry(3.38, 0.18, 3.38);
  step2.translate(0, 0.40, 0);
  p.push(tag(step2, 0.64, 0.61, 0.54, 0, MAT_STONE));

  // Main citadel keep
  const keep = new THREE.BoxGeometry(2.18, 1.92, 2.18);
  keep.translate(0, 1.38, 0);
  p.push(tag(keep, 0.80, 0.77, 0.70, 0, MAT_STONE));

  // Battlement parapet ring & stone merlons around keep top
  const parapet = new THREE.BoxGeometry(2.38, 0.22, 2.38);
  parapet.translate(0, 2.38, 0);
  p.push(tag(parapet, 0.70, 0.67, 0.60, 0, MAT_STONE));
  const merlonCoords = [
    [-0.95, 1.08], [0, 1.08], [0.95, 1.08],
    [-0.95, -1.08], [0, -1.08], [0.95, -1.08],
    [-1.08, 0], [1.08, 0],
  ];
  for (const [mx, mz] of merlonCoords) {
    const mer = new THREE.BoxGeometry(0.32, 0.24, 0.24);
    mer.translate(mx, 2.58, mz);
    p.push(tag(mer, 0.84, 0.81, 0.74, 0, MAT_STONE));
  }

  // Timber-framed arched gatehouse & warm hearth windows
  const gateFrame = new THREE.BoxGeometry(0.96, 1.05, 0.22);
  gateFrame.translate(0, 0.94, 1.08);
  p.push(tag(gateFrame, 0.68, 0.64, 0.58, 0, MAT_STONE));
  const gate = new THREE.BoxGeometry(0.68, 0.84, 0.16);
  gate.translate(0, 0.82, 1.15);
  p.push(tag(gate, 0.28, 0.19, 0.11, 0, MAT_WOOD));
  const ironBar = new THREE.BoxGeometry(0.66, 0.08, 0.18);
  ironBar.translate(0, 0.94, 1.16);
  p.push(tag(ironBar, 0.48, 0.52, 0.58, 0, MAT_STEEL));

  for (const wx of [-0.58, 0.58]) {
    const win = new THREE.BoxGeometry(0.24, 0.34, 0.08);
    win.translate(wx, 1.78, 1.10);
    p.push(tag(win, 1.0, 0.80, 0.32, 0, MAT_GLOW));
  }

  // Steep pitched shingled team roof + golden finial
  const roof = new THREE.ConeGeometry(1.74, 1.12, 4);
  roof.rotateY(Math.PI / 4);
  roof.translate(0, 3.04, 0);
  p.push(tag(roof, 1, 1, 1, 0.94, MAT_ROOF));

  // 4 octagonal corner watch-towers with team spires & golden tips
  const corners = [[-1.40, -1.40], [1.40, -1.40], [-1.40, 1.40], [1.40, 1.40]];
  for (const [cx, cz] of corners) {
    const t = new THREE.CylinderGeometry(0.42, 0.50, 1.82, 8);
    t.translate(cx, 1.14, cz);
    p.push(tag(t, 0.76, 0.73, 0.66, 0, MAT_STONE));

    const collar = new THREE.CylinderGeometry(0.50, 0.46, 0.18, 8);
    collar.translate(cx, 2.06, cz);
    p.push(tag(collar, 0.64, 0.61, 0.55, 0, MAT_STONE));

    const cap = new THREE.ConeGeometry(0.56, 0.82, 8);
    cap.translate(cx, 2.54, cz);
    p.push(tag(cap, 1, 1, 1, 0.95, MAT_ROOF));

    const tip = new THREE.OctahedronGeometry(0.10, 0);
    tip.translate(cx, 2.98, cz);
    p.push(tag(tip, 0.98, 0.82, 0.24, 0, MAT_GOLD));
  }

  // Tall flagpole + GPU wind-waving royal banner (segmented for smooth flutter!)
  const pole = new THREE.CylinderGeometry(0.055, 0.065, 1.62, 6);
  pole.translate(0, 4.12, 0);
  p.push(tag(pole, 0.42, 0.30, 0.18, 0, MAT_WOOD));

  const finial = new THREE.OctahedronGeometry(0.11, 0);
  finial.translate(0, 4.96, 0);
  p.push(tag(finial, 1.0, 0.84, 0.24, 0, MAT_GOLD));

  const flag = new THREE.BoxGeometry(1.06, 0.50, 0.06, 4, 1, 1);
  flag.translate(0.53, 4.58, 0);
  p.push(tag(flag, 1, 1, 1, 1.0, MAT_CLOTH, ANIM_BANNER, [0, 4.58, 0]));
  return mergeParts(p);
}

// 2. Hut — Timber-Framed Cottage, Overhanging Thatched Eaves, Glowing Window, Stone Chimney & Pennant
function geomHut() {
  const p = [];
  const base = new THREE.BoxGeometry(1.56, 0.18, 1.48);
  base.translate(0, 0.09, 0);
  p.push(tag(base, 0.54, 0.50, 0.44, 0, MAT_STONE));

  const wall = new THREE.BoxGeometry(1.40, 0.84, 1.32);
  wall.translate(0, 0.56, 0);
  p.push(tag(wall, 0.88, 0.81, 0.67, 0, MAT_STONE));

  // Corner dark timber posts (Tudor cottage feel)
  for (const [tx, tz] of [[-0.68, -0.64], [0.68, -0.64], [-0.68, 0.64], [0.68, 0.64]]) {
    const beam = new THREE.BoxGeometry(0.12, 0.86, 0.12);
    beam.translate(tx, 0.56, tz);
    p.push(tag(beam, 0.40, 0.26, 0.14, 0, MAT_WOOD));
  }

  // Overhanging pitched thatched roof
  const roof = new THREE.ConeGeometry(1.30, 0.96, 4);
  roof.rotateY(Math.PI / 4);
  roof.translate(0, 1.42, 0);
  p.push(tag(roof, 0.82, 0.64, 0.28, 0.24, MAT_THATCH));

  // Stone chimney with dark flue
  const chimney = new THREE.BoxGeometry(0.28, 0.62, 0.28);
  chimney.translate(0.46, 1.56, -0.26);
  p.push(tag(chimney, 0.58, 0.52, 0.47, 0, MAT_STONE));
  const rim = new THREE.BoxGeometry(0.34, 0.08, 0.34);
  rim.translate(0.46, 1.88, -0.26);
  p.push(tag(rim, 0.44, 0.40, 0.36, 0, MAT_STONE));

  // Timber door + glowing warm hearth windows
  const door = new THREE.BoxGeometry(0.34, 0.54, 0.10);
  door.translate(-0.22, 0.42, 0.66);
  p.push(tag(door, 0.36, 0.22, 0.12, 0, MAT_WOOD));

  const win = new THREE.BoxGeometry(0.30, 0.28, 0.08);
  win.translate(0.32, 0.62, 0.66);
  p.push(tag(win, 1.0, 0.82, 0.34, 0, MAT_GLOW));
  const winSide = new THREE.BoxGeometry(0.08, 0.26, 0.28);
  winSide.translate(0.70, 0.62, 0.08);
  p.push(tag(winSide, 1.0, 0.80, 0.30, 0, MAT_GLOW));

  // Roof ridge team pennant (GPU fluttering)
  const pole = new THREE.CylinderGeometry(0.03, 0.03, 0.42, 5);
  pole.translate(0, 2.02, 0);
  p.push(tag(pole, 0.40, 0.28, 0.16, 0, MAT_WOOD));
  const pennant = new THREE.BoxGeometry(0.40, 0.22, 0.05, 3, 1, 1);
  pennant.translate(0.20, 2.12, 0);
  p.push(tag(pennant, 1, 1, 1, 1.0, MAT_CLOTH, ANIM_BANNER, [0, 2.12, 0]));
  return mergeParts(p);
}

// 3. Farm — Rich Furrowed Soil, Swaying Golden Wheat Rows, Fence Posts & GPU-Spinning Windmill!
function geomFarm() {
  const p = [];
  const soil = new THREE.BoxGeometry(1.92, 0.14, 1.92);
  soil.translate(0, 0.07, 0);
  p.push(tag(soil, 0.42, 0.30, 0.16, 0, MAT_WOOD));

  // Perimeter wooden fence posts & rails
  const postPos = [[-0.88, -0.88], [-0.88, 0.88], [0.88, 0.88], [0.0, 0.88]];
  for (const [px, pz] of postPos) {
    const post = new THREE.BoxGeometry(0.09, 0.36, 0.09);
    post.translate(px, 0.24, pz);
    p.push(tag(post, 0.48, 0.32, 0.16, 0, MAT_WOOD));
  }
  const railFront = new THREE.BoxGeometry(1.78, 0.07, 0.06);
  railFront.translate(0, 0.32, 0.88);
  p.push(tag(railFront, 0.54, 0.36, 0.18, 0, MAT_WOOD));

  // 4 sculpted golden wheat rows
  for (let i = 0; i < 4; i++) {
    const row = new THREE.BoxGeometry(1.06, 0.28, 0.22);
    row.translate(-0.30, 0.26, -0.60 + i * 0.40);
    p.push(tag(row, 0.90, 0.76, 0.22, 0, MAT_THATCH));
    const crest = new THREE.BoxGeometry(1.02, 0.10, 0.14);
    crest.translate(-0.30, 0.42, -0.60 + i * 0.40);
    p.push(tag(crest, 0.98, 0.85, 0.32, 0, MAT_THATCH));
  }

  // Rustic stone-and-timber Windmill tower
  const mill = new THREE.CylinderGeometry(0.28, 0.42, 1.44, 8);
  mill.translate(0.56, 0.78, -0.44);
  p.push(tag(mill, 0.82, 0.76, 0.66, 0, MAT_STONE));

  const millDoor = new THREE.BoxGeometry(0.22, 0.38, 0.08);
  millDoor.translate(0.56, 0.32, -0.06);
  p.push(tag(millDoor, 0.36, 0.22, 0.12, 0, MAT_WOOD));

  const millCap = new THREE.ConeGeometry(0.40, 0.46, 8);
  millCap.translate(0.56, 1.70, -0.44);
  p.push(tag(millCap, 1, 1, 1, 0.94, MAT_ROOF));

  const hub = new THREE.CylinderGeometry(0.10, 0.10, 0.16, 6);
  hub.rotateX(Math.PI / 2);
  hub.translate(0.56, 1.32, -0.10);
  p.push(tag(hub, 0.42, 0.28, 0.16, 0, MAT_WOOD));

  // 4 Windmill Sails (GPU spinning around Z axis at [0.56, 1.32, -0.04]!)
  const sailPivot = [0.56, 1.32, -0.04];
  const spar1 = new THREE.BoxGeometry(1.42, 0.08, 0.06);
  spar1.translate(0.56, 1.32, -0.05);
  p.push(tag(spar1, 0.48, 0.32, 0.16, 0, MAT_WOOD, ANIM_SPIN_Z, sailPivot));
  const spar2 = new THREE.BoxGeometry(0.08, 1.42, 0.06);
  spar2.translate(0.56, 1.32, -0.05);
  p.push(tag(spar2, 0.48, 0.32, 0.16, 0, MAT_WOOD, ANIM_SPIN_Z, sailPivot));

  const sailOffsets = [
    [0.42, 0.09, 0.56, 0.16],
    [-0.42, -0.09, 0.56, 0.16],
    [-0.09, 0.42, 0.16, 0.56],
    [0.09, -0.42, 0.16, 0.56],
  ];
  for (const [ox, oy, sw, sh] of sailOffsets) {
    const cloth = new THREE.BoxGeometry(sw, sh, 0.03);
    cloth.translate(0.56 + ox, 1.32 + oy, -0.02);
    p.push(tag(cloth, 0.96, 0.91, 0.78, 0, MAT_CLOTH, ANIM_SPIN_Z, sailPivot));
  }
  return mergeParts(p);
}

// 4. Iron Mine — Craggy Rock Outcrop, Timber Portal, Minecart Rails, Gleaming Iron Veins & Flag
function geomMine() {
  const p = [];
  const rock = new THREE.DodecahedronGeometry(0.96, 0);
  rock.scale(1.12, 0.88, 0.96);
  rock.translate(0, 0.54, -0.22);
  p.push(tag(rock, 0.46, 0.48, 0.52, 0, MAT_ROCK));

  const crag2 = new THREE.DodecahedronGeometry(0.54, 0);
  crag2.translate(-0.58, 0.34, 0.06);
  p.push(tag(crag2, 0.40, 0.42, 0.46, 0, MAT_ROCK));

  const mouth = new THREE.BoxGeometry(0.68, 0.70, 0.36);
  mouth.translate(0, 0.36, 0.48);
  p.push(tag(mouth, 0.10, 0.10, 0.13, 0, MAT_STONE));

  // Timber portal frame
  for (const bx of [-0.38, 0.38]) {
    const beam = new THREE.BoxGeometry(0.13, 0.88, 0.13);
    beam.translate(bx, 0.44, 0.64);
    p.push(tag(beam, 0.48, 0.31, 0.15, 0, MAT_WOOD));
  }
  const lintel = new THREE.BoxGeometry(0.96, 0.15, 0.18);
  lintel.translate(0, 0.88, 0.64);
  p.push(tag(lintel, 0.52, 0.35, 0.17, 0, MAT_WOOD));

  // Steel minecart rails extending out + ore cart
  for (const rx of [-0.20, 0.20]) {
    const rail = new THREE.BoxGeometry(0.05, 0.04, 0.70);
    rail.translate(rx, 0.04, 0.72);
    p.push(tag(rail, 0.72, 0.76, 0.84, 0, MAT_STEEL));
  }
  const cart = new THREE.BoxGeometry(0.46, 0.26, 0.38);
  cart.translate(0.0, 0.22, 0.88);
  p.push(tag(cart, 0.40, 0.26, 0.14, 0, MAT_WOOD));
  const cartOre = new THREE.OctahedronGeometry(0.20, 0);
  cartOre.scale(1.2, 0.65, 1.0);
  cartOre.translate(0.0, 0.38, 0.88);
  p.push(tag(cartOre, 0.74, 0.82, 0.94, 0, MAT_STEEL));

  // Metallic iron crystal veins protruding from rock
  const ore1 = new THREE.OctahedronGeometry(0.28, 0);
  ore1.translate(0.56, 0.86, -0.22);
  p.push(tag(ore1, 0.72, 0.82, 0.94, 0, MAT_STEEL));
  const ore2 = new THREE.OctahedronGeometry(0.20, 0);
  ore2.translate(-0.46, 0.72, -0.44);
  p.push(tag(ore2, 0.68, 0.78, 0.92, 0, MAT_STEEL));

  // Team pennant
  const pole = new THREE.CylinderGeometry(0.035, 0.035, 0.76, 5);
  pole.translate(0.0, 1.38, -0.16);
  p.push(tag(pole, 0.44, 0.30, 0.16, 0, MAT_WOOD));
  const flag = new THREE.BoxGeometry(0.48, 0.26, 0.05, 3, 1, 1);
  flag.translate(0.24, 1.62, -0.16);
  p.push(tag(flag, 1, 1, 1, 1.0, MAT_CLOTH, ANIM_BANNER, [0, 1.62, -0.16]));
  return mergeParts(p);
}

// 5. Gold Mine — Realistic Deep-Shaft Gold Mining Camp:
//    Craggy Gold-Veined Rock Face + Timber-Braced Tunnel Adit + Hanging Lantern +
//    Steel Rail Track & Ore-Laden Minecart + Stone Assay Smelter + Bullion Crate + Team Canopy!
function geomGoldMine() {
  const p = [];

  // Compacted earth & stone courtyard pad
  const pad = new THREE.BoxGeometry(1.96, 0.16, 1.96);
  pad.translate(0, 0.08, 0);
  p.push(tag(pad, 0.52, 0.44, 0.32, 0, MAT_STONE));

  // Craggy granite hillside cut behind the mine adit (embedded with gleaming gold veins!)
  const cliffMain = new THREE.DodecahedronGeometry(0.84, 0);
  cliffMain.scale(1.12, 0.96, 0.78);
  cliffMain.translate(-0.22, 0.70, -0.38);
  p.push(tag(cliffMain, 0.45, 0.43, 0.42, 0, MAT_ROCK));

  const cliffEast = new THREE.DodecahedronGeometry(0.56, 0);
  cliffEast.scale(0.95, 0.85, 0.75);
  cliffEast.translate(0.54, 0.48, -0.44);
  p.push(tag(cliffEast, 0.40, 0.39, 0.39, 0, MAT_ROCK));

  // Exposed gold ore seams sparkling in the excavated cliff face
  const seamSpecs = [
    [-0.58, 0.96, -0.22, 0.20],
    [-0.14, 1.24, -0.34, 0.22],
    [0.48, 0.78, -0.26, 0.18],
  ];
  for (const [gx, gy, gz, gs] of seamSpecs) {
    const ore = new THREE.OctahedronGeometry(gs, 0);
    ore.scale(1.2, 0.85, 0.9);
    ore.translate(gx, gy, gz);
    p.push(tag(ore, 1.0, 0.82, 0.18, 0, MAT_GOLD));
  }

  // Dark excavated tunnel entrance + heavy timber shoring frame
  const tunnel = new THREE.BoxGeometry(0.68, 0.74, 0.34);
  tunnel.translate(-0.22, 0.50, 0.12);
  p.push(tag(tunnel, 0.08, 0.07, 0.09, 0, MAT_STONE));

  for (const px of [-0.58, 0.14]) {
    const post = new THREE.BoxGeometry(0.13, 0.92, 0.14);
    post.translate(px, 0.58, 0.26);
    p.push(tag(post, 0.44, 0.28, 0.14, 0, MAT_WOOD));
  }
  const lintel = new THREE.BoxGeometry(0.94, 0.15, 0.20);
  lintel.translate(-0.22, 1.04, 0.26);
  p.push(tag(lintel, 0.48, 0.31, 0.15, 0, MAT_WOOD));

  // Warm glowing miner's lantern hanging from tunnel lintel
  const lantern = new THREE.BoxGeometry(0.14, 0.18, 0.14);
  lantern.translate(-0.22, 0.86, 0.34);
  p.push(tag(lantern, 1.0, 0.84, 0.30, 0, MAT_GLOW));

  // Timber roofed shed / team-colored shingled canopy over the shaft mouth
  const canopy = new THREE.BoxGeometry(1.06, 0.14, 0.74);
  canopy.rotateX(0.24);
  canopy.translate(-0.22, 1.24, 0.18);
  p.push(tag(canopy, 1, 1, 1, 0.94, MAT_ROOF));

  // Steel minecart rails with wooden sleepers leading out of the shaft
  for (let s = 0; s < 4; s++) {
    const sleeper = new THREE.BoxGeometry(0.56, 0.04, 0.08);
    sleeper.translate(-0.22, 0.18, 0.28 + s * 0.20);
    p.push(tag(sleeper, 0.42, 0.27, 0.14, 0, MAT_WOOD));
  }
  for (const rx of [-0.40, -0.04]) {
    const rail = new THREE.BoxGeometry(0.05, 0.05, 0.82);
    rail.translate(rx, 0.21, 0.56);
    p.push(tag(rail, 0.76, 0.80, 0.88, 0, MAT_STEEL));
  }

  // Timber ore minecart overflowing with gleaming gold nuggets!
  const cart = new THREE.BoxGeometry(0.46, 0.26, 0.40);
  cart.translate(-0.22, 0.36, 0.68);
  p.push(tag(cart, 0.44, 0.28, 0.14, 0, MAT_WOOD));
  for (const [wx, wz] of [[-0.44, 0.56], [-0.44, 0.80], [0.0, 0.56], [0.0, 0.80]]) {
    const wheel = new THREE.CylinderGeometry(0.08, 0.08, 0.05, 6);
    wheel.rotateZ(Math.PI / 2);
    wheel.translate(wx, 0.24, wz);
    p.push(tag(wheel, 0.68, 0.72, 0.80, 0, MAT_STEEL));
  }
  const cartGold = new THREE.OctahedronGeometry(0.22, 0);
  cartGold.scale(1.15, 0.68, 1.0);
  cartGold.translate(-0.22, 0.54, 0.68);
  p.push(tag(cartGold, 1.0, 0.84, 0.20, 0, MAT_GOLD));

  // Masonry stone assay smelter with glowing molten firebox + tall tapered chimney (East side)
  const furnaceBody = new THREE.BoxGeometry(0.64, 0.76, 0.64);
  furnaceBody.translate(0.56, 0.54, -0.02);
  p.push(tag(furnaceBody, 0.60, 0.56, 0.51, 0, MAT_STONE));

  const firebox = new THREE.BoxGeometry(0.32, 0.26, 0.10);
  firebox.translate(0.56, 0.36, 0.30);
  p.push(tag(firebox, 1.0, 0.54, 0.10, 0, MAT_FIRE));

  const chimney = new THREE.CylinderGeometry(0.18, 0.26, 0.96, 7);
  chimney.translate(0.56, 1.38, -0.02);
  p.push(tag(chimney, 0.46, 0.42, 0.40, 0, MAT_STONE));
  const chimRim = new THREE.CylinderGeometry(0.22, 0.20, 0.10, 7);
  chimRim.translate(0.56, 1.88, -0.02);
  p.push(tag(chimRim, 0.34, 0.32, 0.32, 0, MAT_STONE));

  // Wooden bullion pallet stacked with gleaming refined gold bars (SE corner)
  const pallet = new THREE.BoxGeometry(0.62, 0.10, 0.48);
  pallet.translate(0.54, 0.20, 0.64);
  p.push(tag(pallet, 0.50, 0.34, 0.18, 0, MAT_WOOD));
  const barRow1 = new THREE.BoxGeometry(0.50, 0.16, 0.36);
  barRow1.translate(0.54, 0.33, 0.64);
  p.push(tag(barRow1, 1.0, 0.80, 0.16, 0, MAT_GOLD));
  const barRow2 = new THREE.BoxGeometry(0.36, 0.14, 0.24);
  barRow2.translate(0.54, 0.48, 0.64);
  p.push(tag(barRow2, 1.0, 0.88, 0.28, 0, MAT_GOLD));

  // Fluttering team pennant atop the mine ridge
  const pole = new THREE.CylinderGeometry(0.035, 0.04, 0.72, 5);
  pole.translate(-0.22, 1.62, -0.34);
  p.push(tag(pole, 0.42, 0.28, 0.15, 0, MAT_WOOD));
  const flag = new THREE.BoxGeometry(0.50, 0.26, 0.05, 3, 1, 1);
  flag.translate(0.03, 1.84, -0.34);
  p.push(tag(flag, 1, 1, 1, 1.0, MAT_CLOTH, ANIM_BANNER, [-0.22, 1.84, -0.34]));

  return mergeParts(p);
}

// 6. Training Grounds (Barracks) — Timber Palisade Hall, Steel Weapon Rack, Training Dummy & War Banner
function geomTrainingGrounds() {
  const p = [];
  const base = new THREE.BoxGeometry(1.94, 0.24, 1.94);
  base.translate(0, 0.12, 0);
  p.push(tag(base, 0.54, 0.48, 0.40, 0, MAT_STONE));

  const hall = new THREE.BoxGeometry(1.58, 1.10, 1.24);
  hall.translate(0, 0.78, -0.18);
  p.push(tag(hall, 0.64, 0.48, 0.32, 0, MAT_WOOD));

  const roof = new THREE.CylinderGeometry(0.08, 1.18, 0.82, 4);
  roof.rotateY(Math.PI / 4);
  roof.scale(1.12, 1, 0.90);
  roof.translate(0, 1.70, -0.18);
  p.push(tag(roof, 1, 1, 1, 0.94, MAT_ROOF));

  // Corner palisade stakes
  for (const sx of [-0.88, 0.88]) {
    const stake = new THREE.ConeGeometry(0.08, 0.72, 5);
    stake.translate(sx, 0.56, 0.86);
    p.push(tag(stake, 0.50, 0.34, 0.18, 0, MAT_WOOD));
  }

  // Training dummy + gleaming crossed swords on front emblem shield
  const post = new THREE.CylinderGeometry(0.075, 0.085, 0.88, 5);
  post.translate(-0.54, 0.58, 0.64);
  p.push(tag(post, 0.48, 0.32, 0.18, 0, MAT_WOOD));
  const crossbar = new THREE.BoxGeometry(0.54, 0.13, 0.13);
  crossbar.translate(-0.54, 0.82, 0.64);
  p.push(tag(crossbar, 0.82, 0.72, 0.48, 0, MAT_THATCH));

  const shieldSign = new THREE.CylinderGeometry(0.32, 0.32, 0.10, 8);
  shieldSign.rotateX(Math.PI / 2);
  shieldSign.translate(0.34, 1.04, 0.48);
  p.push(tag(shieldSign, 1, 1, 1, 0.96, MAT_STEEL));
  const swordA = new THREE.BoxGeometry(0.07, 0.66, 0.05);
  swordA.rotateZ(0.62);
  swordA.translate(0.34, 1.06, 0.55);
  p.push(tag(swordA, 0.92, 0.95, 1.0, 0, MAT_STEEL));
  const swordB = new THREE.BoxGeometry(0.07, 0.66, 0.05);
  swordB.rotateZ(-0.62);
  swordB.translate(0.34, 1.06, 0.55);
  p.push(tag(swordB, 0.92, 0.95, 1.0, 0, MAT_STEEL));

  // Waving war banner
  const bPole = new THREE.CylinderGeometry(0.04, 0.04, 0.90, 5);
  bPole.translate(-0.68, 2.02, -0.18);
  p.push(tag(bPole, 0.42, 0.28, 0.16, 0, MAT_WOOD));
  const banner = new THREE.BoxGeometry(0.62, 0.32, 0.05, 3, 1, 1);
  banner.translate(-0.37, 2.30, -0.18);
  p.push(tag(banner, 1, 1, 1, 1.0, MAT_CLOTH, ANIM_BANNER, [-0.68, 2.30, -0.18]));
  return mergeParts(p);
}

// 7. Archery Academy — Long Shooting Range Pavilion, Striped Canopy & 3 Bullseye Targets
function geomArcheryAcademy() {
  const p = [];
  const pad = new THREE.BoxGeometry(1.94, 0.18, 1.94);
  pad.translate(0, 0.09, 0);
  p.push(tag(pad, 0.58, 0.54, 0.42, 0, MAT_STONE));

  const pavilion = new THREE.BoxGeometry(1.68, 0.94, 0.90);
  pavilion.translate(0, 0.65, -0.38);
  p.push(tag(pavilion, 0.66, 0.54, 0.38, 0, MAT_WOOD));

  const roof = new THREE.BoxGeometry(1.88, 0.18, 1.12);
  roof.rotateX(0.24);
  roof.translate(0, 1.26, -0.36);
  p.push(tag(roof, 1, 1, 1, 0.92, MAT_ROOF));

  // Roof ridge pennant
  const pole = new THREE.CylinderGeometry(0.035, 0.035, 0.62, 5);
  pole.translate(0.72, 1.62, -0.50);
  p.push(tag(pole, 0.44, 0.30, 0.16, 0, MAT_WOOD));
  const flag = new THREE.BoxGeometry(0.50, 0.26, 0.05, 3, 1, 1);
  flag.translate(0.97, 1.80, -0.50);
  p.push(tag(flag, 1, 1, 1, 1.0, MAT_CLOTH, ANIM_BANNER, [0.72, 1.80, -0.50]));

  // 3 archery bullseye targets on wooden tripods
  for (let i = -1; i <= 1; i++) {
    const leg = new THREE.BoxGeometry(0.07, 0.52, 0.07);
    leg.translate(i * 0.58, 0.34, 0.58);
    p.push(tag(leg, 0.46, 0.30, 0.16, 0, MAT_WOOD));
    const disc = new THREE.CylinderGeometry(0.25, 0.25, 0.10, 10);
    disc.rotateX(Math.PI / 2);
    disc.translate(i * 0.58, 0.58, 0.64);
    p.push(tag(disc, 0.96, 0.92, 0.80, 0, MAT_THATCH));
    const bull = new THREE.CylinderGeometry(0.11, 0.11, 0.12, 8);
    bull.rotateX(Math.PI / 2);
    bull.translate(i * 0.58, 0.58, 0.65);
    p.push(tag(bull, 0.92, 0.18, 0.18, 0, MAT_CLOTH));
  }
  return mergeParts(p);
}

// 8. Horse Field (Stables) — Timber Barn, Corral Paddock, Water Trough & Golden Hay Bales
function geomHorseField() {
  const p = [];
  const ground = new THREE.BoxGeometry(1.94, 0.16, 1.94);
  ground.translate(0, 0.08, 0);
  p.push(tag(ground, 0.58, 0.46, 0.28, 0, MAT_WOOD));

  const barn = new THREE.BoxGeometry(1.58, 1.00, 1.00);
  barn.translate(0, 0.66, -0.34);
  p.push(tag(barn, 0.60, 0.40, 0.22, 0, MAT_WOOD));

  const stallDoor = new THREE.BoxGeometry(0.56, 0.68, 0.08);
  stallDoor.translate(0, 0.50, 0.18);
  p.push(tag(stallDoor, 0.24, 0.16, 0.10, 0, MAT_WOOD));

  const roof = new THREE.ConeGeometry(1.30, 0.82, 4);
  roof.rotateY(Math.PI / 4);
  roof.scale(1.12, 1, 0.84);
  roof.translate(0, 1.54, -0.34);
  p.push(tag(roof, 1, 1, 1, 0.90, MAT_ROOF));

  // Front paddock rails + posts + water trough + hay bale
  for (const px of [-0.84, 0, 0.84]) {
    const post = new THREE.BoxGeometry(0.10, 0.54, 0.10);
    post.translate(px, 0.34, 0.82);
    p.push(tag(post, 0.46, 0.30, 0.16, 0, MAT_WOOD));
  }
  const rail1 = new THREE.BoxGeometry(1.78, 0.08, 0.07);
  rail1.translate(0, 0.48, 0.82);
  p.push(tag(rail1, 0.54, 0.36, 0.18, 0, MAT_WOOD));
  const rail2 = new THREE.BoxGeometry(1.78, 0.08, 0.07);
  rail2.translate(0, 0.28, 0.82);
  p.push(tag(rail2, 0.54, 0.36, 0.18, 0, MAT_WOOD));

  const trough = new THREE.BoxGeometry(0.56, 0.22, 0.26);
  trough.translate(-0.46, 0.24, 0.46);
  p.push(tag(trough, 0.48, 0.32, 0.18, 0, MAT_WOOD));
  const water = new THREE.BoxGeometry(0.46, 0.06, 0.18);
  water.translate(-0.46, 0.34, 0.46);
  p.push(tag(water, 0.26, 0.64, 0.88, 0, MAT_STEEL));

  const hay = new THREE.CylinderGeometry(0.24, 0.24, 0.46, 7);
  hay.rotateZ(Math.PI / 2);
  hay.translate(0.46, 0.36, 0.46);
  p.push(tag(hay, 0.94, 0.80, 0.24, 0, MAT_THATCH));
  return mergeParts(p);
}

// 9. Archer Tower — Tall Crenellated Stone Watchtower, Perched Archer & Waving Pennant
function geomArcherTower() {
  const p = [];
  const plinth = new THREE.CylinderGeometry(0.84, 0.94, 0.32, 8);
  plinth.translate(0, 0.16, 0);
  p.push(tag(plinth, 0.56, 0.53, 0.47, 0, MAT_STONE));

  const shaft = new THREE.CylinderGeometry(0.56, 0.78, 2.50, 8);
  shaft.translate(0, 1.48, 0);
  p.push(tag(shaft, 0.76, 0.73, 0.67, 0, MAT_STONE));

  const slit = new THREE.BoxGeometry(0.12, 0.42, 0.08);
  slit.translate(0, 1.55, 0.68);
  p.push(tag(slit, 0.14, 0.14, 0.18, 0, MAT_STONE));

  const deck = new THREE.BoxGeometry(1.52, 0.38, 1.52);
  deck.translate(0, 2.80, 0);
  p.push(tag(deck, 0.60, 0.56, 0.50, 0, MAT_STONE));

  const bPos = [[-0.66, -0.66], [0.66, -0.66], [-0.66, 0.66], [0.66, 0.66]];
  for (const [bx, bz] of bPos) {
    const merlon = new THREE.BoxGeometry(0.30, 0.34, 0.30);
    merlon.translate(bx, 3.16, bz);
    p.push(tag(merlon, 0.82, 0.79, 0.73, 0, MAT_STONE));
  }

  // Visible 3D archer perched on top with team tunic + animated bow
  const aBody = new THREE.CylinderGeometry(0.14, 0.19, 0.46, 6);
  aBody.translate(0, 3.22, 0.10);
  p.push(tag(aBody, 1, 1, 1, 0.96, MAT_CLOTH));
  const aHead = new THREE.DodecahedronGeometry(0.14, 0);
  aHead.translate(0, 3.56, 0.10);
  p.push(tag(aHead, 0.90, 0.75, 0.60, 0, MAT_SKIN));
  const aHood = new THREE.ConeGeometry(0.16, 0.20, 5);
  aHood.translate(0, 3.70, 0.08);
  p.push(tag(aHood, 1, 1, 1, 0.96, MAT_CLOTH));
  const bow = new THREE.TorusGeometry(0.26, 0.04, 4, 8, Math.PI);
  bow.rotateY(Math.PI / 2);
  bow.rotateZ(-Math.PI / 2);
  bow.translate(0.18, 3.30, 0.32);
  p.push(tag(bow, 0.60, 0.38, 0.16, 0, MAT_WOOD));

  const pole = new THREE.CylinderGeometry(0.04, 0.04, 0.95, 5);
  pole.translate(0.56, 3.68, -0.56);
  p.push(tag(pole, 0.42, 0.30, 0.18, 0, MAT_WOOD));
  const banner = new THREE.BoxGeometry(0.70, 0.34, 0.05, 4, 1, 1);
  banner.translate(0.91, 3.96, -0.56);
  p.push(tag(banner, 1, 1, 1, 1.0, MAT_CLOTH, ANIM_BANNER, [0.56, 3.96, -0.56]));
  return mergeParts(p);
}

// 9b. Stone Wall (1x1 Tile Fortification) — Ashlar Plinth, Thick Rampart, Parapet & 4 Crenellated Merlons
function geomWall() {
  const p = [];
  // Stepped wide ashlar stone footing (fills exact 1x1 tile seamlessly with adjacent walls)
  const plinth = new THREE.BoxGeometry(1.02, 0.24, 1.02);
  plinth.translate(0, 0.12, 0);
  p.push(tag(plinth, 0.58, 0.55, 0.49, 0, MAT_STONE));

  // Main fortified ashlar masonry body
  const body = new THREE.BoxGeometry(0.98, 0.88, 0.98);
  body.translate(0, 0.66, 0);
  p.push(tag(body, 0.78, 0.75, 0.69, 0, MAT_STONE));

  // Recessed dark defensive arrow slits on front & sides
  const slitF = new THREE.BoxGeometry(0.10, 0.34, 0.06);
  slitF.translate(0, 0.68, 0.48);
  p.push(tag(slitF, 0.14, 0.14, 0.18, 0, MAT_STONE));
  const slitB = new THREE.BoxGeometry(0.10, 0.34, 0.06);
  slitB.translate(0, 0.68, -0.48);
  p.push(tag(slitB, 0.14, 0.14, 0.18, 0, MAT_STONE));

  // Overhanging upper parapet cornice ledge
  const cornice = new THREE.BoxGeometry(1.04, 0.14, 1.04);
  cornice.translate(0, 1.15, 0);
  p.push(tag(cornice, 0.64, 0.61, 0.55, 0, MAT_STONE));

  // Subtle team-colored trim band under parapet so ownership is unmistakable in combat
  const trim = new THREE.BoxGeometry(1.01, 0.09, 1.01);
  trim.translate(0, 1.04, 0);
  p.push(tag(trim, 1, 1, 1, 0.88, MAT_CLOTH));

  // 4 sculpted corner crenellated merlons on top of the wall
  const merlonOffsets = [[-0.34, -0.34], [0.34, -0.34], [-0.34, 0.34], [0.34, 0.34]];
  for (const [mx, mz] of merlonOffsets) {
    const merlon = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    merlon.translate(mx, 1.36, mz);
    p.push(tag(merlon, 0.84, 0.81, 0.75, 0, MAT_STONE));
  }
  return mergeParts(p);
}

// 10. Cart Grounds (Rome) — Triumphal Roman Marble Arch, Eagle Crest & Twin Gilded Wheels
function geomCartGrounds() {
  const p = [];
  const floor = new THREE.BoxGeometry(1.96, 0.24, 1.96);
  floor.translate(0, 0.12, 0);
  p.push(tag(floor, 0.84, 0.80, 0.72, 0, MAT_MARBLE));

  for (const px of [-0.66, 0.66]) {
    const pillar = new THREE.BoxGeometry(0.46, 1.56, 0.64);
    pillar.translate(px, 1.00, -0.20);
    p.push(tag(pillar, 0.90, 0.86, 0.78, 0, MAT_MARBLE));
    const cap = new THREE.BoxGeometry(0.54, 0.14, 0.70);
    cap.translate(px, 1.78, -0.20);
    p.push(tag(cap, 0.96, 0.78, 0.24, 0, MAT_GOLD));
  }

  const entablature = new THREE.BoxGeometry(1.96, 0.42, 0.74);
  entablature.translate(0, 2.00, -0.20);
  p.push(tag(entablature, 0.92, 0.88, 0.80, 0, MAT_MARBLE));

  const crest = new THREE.BoxGeometry(1.54, 0.24, 0.58);
  crest.translate(0, 2.32, -0.20);
  p.push(tag(crest, 1, 1, 1, 0.96, MAT_CLOTH));

  const eagle = new THREE.OctahedronGeometry(0.22, 0);
  eagle.scale(1.4, 0.9, 0.6);
  eagle.translate(0, 2.60, -0.20);
  p.push(tag(eagle, 1.0, 0.82, 0.20, 0, MAT_GOLD));

  for (const wx of [-0.46, 0.46]) {
    const wheel = new THREE.TorusGeometry(0.34, 0.06, 6, 12);
    wheel.rotateY(Math.PI / 2);
    wheel.translate(wx, 0.58, 0.58);
    p.push(tag(wheel, 0.98, 0.78, 0.20, 0, MAT_GOLD));
    const spoke = new THREE.BoxGeometry(0.05, 0.64, 0.06);
    spoke.translate(wx, 0.58, 0.58);
    p.push(tag(spoke, 0.96, 0.76, 0.20, 0, MAT_GOLD));
  }
  return mergeParts(p);
}

// 11. Agoge (Greece) — White Marble Doric Colonnade, Sculpted Pediment & Gleaming Bronze Hoplon
function geomAgoge() {
  const p = [];
  const steps = new THREE.BoxGeometry(1.98, 0.28, 1.98);
  steps.translate(0, 0.14, 0);
  p.push(tag(steps, 0.92, 0.90, 0.86, 0, MAT_MARBLE));

  const cella = new THREE.BoxGeometry(1.18, 1.18, 1.26);
  cella.translate(0, 0.86, -0.08);
  p.push(tag(cella, 0.88, 0.86, 0.82, 0, MAT_MARBLE));

  for (let i = 0; i < 4; i++) {
    const col = new THREE.CylinderGeometry(0.11, 0.14, 1.26, 8);
    col.translate(-0.66 + i * 0.44, 0.92, 0.74);
    p.push(tag(col, 0.97, 0.96, 0.93, 0, MAT_MARBLE));
  }

  const ped = new THREE.ConeGeometry(1.42, 0.72, 4);
  ped.rotateY(Math.PI / 4);
  ped.scale(1.06, 1, 1.08);
  ped.translate(0, 1.90, 0.05);
  p.push(tag(ped, 1, 1, 1, 0.94, MAT_ROOF));

  const shield = new THREE.CylinderGeometry(0.30, 0.30, 0.09, 12);
  shield.rotateX(Math.PI / 2);
  shield.translate(0, 1.80, 0.90);
  p.push(tag(shield, 0.96, 0.72, 0.22, 0, MAT_BRONZE));
  return mergeParts(p);
}

// 12. Elephant Training (Mali) — Terracotta Adobe Fortress, Timber Beams & Giant Curved Ivory Tusks
function geomElephantTraining() {
  const p = [];
  const base = new THREE.BoxGeometry(1.96, 0.26, 1.96);
  base.translate(0, 0.13, 0);
  p.push(tag(base, 0.74, 0.52, 0.30, 0, MAT_STONE));

  const fort = new THREE.BoxGeometry(1.60, 1.34, 1.34);
  fort.translate(0, 0.93, -0.18);
  p.push(tag(fort, 0.80, 0.56, 0.32, 0, MAT_STONE));

  // Iconic West African protruding timber toron beams
  for (const bx of [-0.48, 0, 0.48]) {
    const toron = new THREE.BoxGeometry(0.10, 0.10, 1.54);
    toron.translate(bx, 1.26, -0.18);
    p.push(tag(toron, 0.40, 0.26, 0.14, 0, MAT_WOOD));
  }

  const cap = new THREE.BoxGeometry(1.38, 0.34, 1.14);
  cap.translate(0, 1.74, -0.18);
  p.push(tag(cap, 1, 1, 1, 0.94, MAT_CLOTH));

  // Twin giant curved ivory tusks with golden base bands
  for (const sx of [-1, 1]) {
    const band = new THREE.CylinderGeometry(0.19, 0.20, 0.18, 7);
    band.translate(sx * 0.76, 0.40, 0.56);
    p.push(tag(band, 0.98, 0.80, 0.20, 0, MAT_GOLD));

    const tusk = new THREE.ConeGeometry(0.16, 1.54, 7);
    tusk.rotateZ(sx * 0.34);
    tusk.rotateX(0.30);
    tusk.translate(sx * 0.76, 1.08, 0.68);
    p.push(tag(tusk, 0.99, 0.97, 0.88, 0, MAT_IVORY));
  }
  return mergeParts(p);
}

// 13. Mosque (Persia) — Cream Courtyard, Glowing Archway, Grand Ribbed Dome, Gold Finial & 4 Minarets
function geomMosque() {
  const p = [];
  const base = new THREE.BoxGeometry(1.96, 0.26, 1.96);
  base.translate(0, 0.13, 0);
  p.push(tag(base, 0.90, 0.85, 0.74, 0, MAT_MARBLE));

  const hall = new THREE.BoxGeometry(1.38, 1.04, 1.38);
  hall.translate(0, 0.78, 0);
  p.push(tag(hall, 0.94, 0.90, 0.80, 0, MAT_MARBLE));

  const portal = new THREE.BoxGeometry(0.52, 0.72, 0.10);
  portal.translate(0, 0.62, 0.70);
  p.push(tag(portal, 0.98, 0.82, 0.36, 0, MAT_GLOW));

  const dome = new THREE.SphereGeometry(0.78, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.64);
  dome.translate(0, 1.34, 0);
  p.push(tag(dome, 1, 1, 1, 0.94, MAT_BRONZE));

  const spire = new THREE.ConeGeometry(0.13, 0.60, 6);
  spire.translate(0, 2.30, 0);
  p.push(tag(spire, 1.0, 0.84, 0.20, 0, MAT_GOLD));

  const mPos = [[-0.82, -0.82], [0.82, -0.82], [-0.82, 0.82], [0.82, 0.82]];
  for (const [mx, mz] of mPos) {
    const shaft = new THREE.CylinderGeometry(0.11, 0.14, 1.92, 7);
    shaft.translate(mx, 1.14, mz);
    p.push(tag(shaft, 0.92, 0.88, 0.78, 0, MAT_MARBLE));
    const balcony = new THREE.CylinderGeometry(0.17, 0.15, 0.12, 7);
    balcony.translate(mx, 1.88, mz);
    p.push(tag(balcony, 0.98, 0.82, 0.22, 0, MAT_GOLD));
    const tip = new THREE.ConeGeometry(0.16, 0.44, 7);
    tip.translate(mx, 2.30, mz);
    p.push(tag(tip, 1, 1, 1, 0.95, MAT_BRONZE));
  }
  return mergeParts(p);
}

// =========================================================================
// 12 ARTICULATED 3D UNITS — LOD0 (Sculpted) + LOD1 (Lean Mid/Far Proxy)
// =========================================================================

function addBipedLegs(p, r, g, b, mat = MAT_LEATHER) {
  const legL = new THREE.BoxGeometry(0.11, 0.32, 0.11);
  legL.translate(-0.10, 0.16, 0);
  p.push(tag(legL, r, g, b, 0, mat, ANIM_LEG_L, [-0.10, 0.32, 0]));

  const legR = new THREE.BoxGeometry(0.11, 0.32, 0.11);
  legR.translate(0.10, 0.16, 0);
  p.push(tag(legR, r, g, b, 0, mat, ANIM_LEG_R, [0.10, 0.32, 0]));
}

function addHorseParts(p, horseColor, armored = false) {
  const [hr, hg, hb] = horseColor;
  const body = new THREE.BoxGeometry(0.46, 0.40, 0.96);
  body.translate(0, 0.60, 0);
  p.push(tag(body, hr, hg, hb, 0, MAT_LEATHER));

  // Team caparison / barding cloth
  const saddle = new THREE.BoxGeometry(0.50, armored ? 0.38 : 0.24, armored ? 0.86 : 0.50);
  saddle.translate(0, 0.64, -0.02);
  p.push(tag(saddle, 1, 1, 1, 0.96, armored ? MAT_STEEL : MAT_CLOTH));

  // Articulated horse neck + head + mane (ANIM_HEAD)
  const headPivot = [0, 0.72, 0.34];
  const neck = new THREE.BoxGeometry(0.20, 0.44, 0.22);
  neck.rotateX(0.34);
  neck.translate(0, 0.88, 0.44);
  p.push(tag(neck, armored ? 0.80 : hr, armored ? 0.82 : hg, armored ? 0.86 : hb, 0, armored ? MAT_STEEL : MAT_LEATHER, ANIM_HEAD, headPivot));

  const snout = new THREE.BoxGeometry(0.18, 0.16, 0.30);
  snout.rotateX(0.42);
  snout.translate(0, 1.00, 0.62);
  p.push(tag(snout, armored ? 0.82 : hr * 0.92, armored ? 0.84 : hg * 0.92, armored ? 0.88 : hb * 0.92, 0, armored ? MAT_STEEL : MAT_LEATHER, ANIM_HEAD, headPivot));

  // Flowing tail (ANIM_BANNER)
  const tail = new THREE.BoxGeometry(0.09, 0.36, 0.10);
  tail.rotateX(-0.35);
  tail.translate(0, 0.56, -0.54);
  p.push(tag(tail, hr * 0.55, hg * 0.55, hb * 0.55, 0, MAT_CLOTH, ANIM_BANNER, [0, 0.72, -0.46]));

  // 4 articulated galloping horse legs (diagonal pairs on LEG_L / LEG_R!)
  const legSpecs = [
    [-0.15, 0.34, ANIM_LEG_L],
    [0.15, 0.34, ANIM_LEG_R],
    [-0.15, -0.34, ANIM_LEG_R],
    [0.15, -0.34, ANIM_LEG_L],
  ];
  for (const [lx, lz, grp] of legSpecs) {
    const leg = new THREE.BoxGeometry(0.095, 0.46, 0.095);
    leg.translate(lx, 0.23, lz);
    p.push(tag(leg, hr * 0.74, hg * 0.74, hb * 0.74, 0, MAT_LEATHER, grp, [lx, 0.46, lz]));
  }
}

function geomVillager() {
  const p = [];
  addBipedLegs(p, 0.36, 0.28, 0.20, MAT_LEATHER);
  const torso = new THREE.CylinderGeometry(0.16, 0.21, 0.46, 7);
  torso.translate(0, 0.50, 0);
  p.push(tag(torso, 1, 1, 1, 0.92, MAT_CLOTH));
  const belt = new THREE.CylinderGeometry(0.21, 0.21, 0.07, 7);
  belt.translate(0, 0.38, 0);
  p.push(tag(belt, 0.38, 0.24, 0.14, 0, MAT_LEATHER));
  const head = new THREE.DodecahedronGeometry(0.14, 0);
  head.translate(0, 0.84, 0);
  p.push(tag(head, 0.92, 0.76, 0.60, 0, MAT_SKIN));
  const hat = new THREE.ConeGeometry(0.30, 0.16, 8);
  hat.translate(0, 0.99, 0);
  p.push(tag(hat, 0.90, 0.76, 0.36, 0, MAT_THATCH));
  // Articulated woodcutting axe (wooden shaft + gleaming steel head)
  const wPiv = [0.22, 0.60, 0.04];
  const shaft = new THREE.BoxGeometry(0.055, 0.48, 0.055);
  shaft.rotateX(0.45);
  shaft.translate(0.23, 0.62, 0.18);
  p.push(tag(shaft, 0.52, 0.34, 0.18, 0, MAT_WOOD, ANIM_WEAPON, wPiv));
  const blade = new THREE.BoxGeometry(0.05, 0.16, 0.14);
  blade.translate(0.23, 0.80, 0.30);
  p.push(tag(blade, 0.86, 0.90, 0.96, 0, MAT_STEEL, ANIM_WEAPON, wPiv));
  return mergeParts(p);
}

function geomMiner() {
  const p = [];
  addBipedLegs(p, 0.26, 0.24, 0.22, MAT_LEATHER);
  const torso = new THREE.CylinderGeometry(0.17, 0.22, 0.46, 7);
  torso.translate(0, 0.50, 0);
  p.push(tag(torso, 1, 1, 1, 0.88, MAT_CLOTH));
  // Gold-ore satchel on back
  const pack = new THREE.BoxGeometry(0.24, 0.26, 0.16);
  pack.translate(0, 0.54, -0.22);
  p.push(tag(pack, 0.50, 0.34, 0.18, 0, MAT_LEATHER));
  const nugget = new THREE.OctahedronGeometry(0.11, 0);
  nugget.translate(0, 0.70, -0.22);
  p.push(tag(nugget, 1.0, 0.84, 0.20, 0, MAT_GOLD));

  const head = new THREE.DodecahedronGeometry(0.14, 0);
  head.translate(0, 0.84, 0);
  p.push(tag(head, 0.92, 0.76, 0.60, 0, MAT_SKIN));
  const helm = new THREE.SphereGeometry(0.19, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.58);
  helm.translate(0, 0.90, 0);
  p.push(tag(helm, 1.0, 0.82, 0.18, 0, MAT_GOLD));
  const lamp = new THREE.BoxGeometry(0.08, 0.08, 0.08);
  lamp.translate(0, 0.98, 0.18);
  p.push(tag(lamp, 1.0, 0.94, 0.55, 0, MAT_GLOW));

  const wPiv = [0.24, 0.62, 0.04];
  const shaft = new THREE.BoxGeometry(0.055, 0.54, 0.055);
  shaft.rotateX(0.5);
  shaft.translate(0.24, 0.66, 0.20);
  p.push(tag(shaft, 0.46, 0.30, 0.16, 0, MAT_WOOD, ANIM_WEAPON, wPiv));
  const pick = new THREE.BoxGeometry(0.40, 0.075, 0.08);
  pick.translate(0.24, 0.90, 0.32);
  p.push(tag(pick, 0.82, 0.88, 0.96, 0, MAT_STEEL, ANIM_WEAPON, wPiv));
  return mergeParts(p);
}

function geomMelee() {
  const p = [];
  addBipedLegs(p, 0.30, 0.26, 0.22, MAT_LEATHER);
  const torso = new THREE.CylinderGeometry(0.19, 0.23, 0.50, 7);
  torso.translate(0, 0.54, 0);
  p.push(tag(torso, 1, 1, 1, 0.94, MAT_CLOTH));
  const pauldrons = new THREE.BoxGeometry(0.48, 0.12, 0.24);
  pauldrons.translate(0, 0.72, 0);
  p.push(tag(pauldrons, 0.78, 0.82, 0.88, 0, MAT_STEEL));
  const head = new THREE.DodecahedronGeometry(0.14, 0);
  head.translate(0, 0.92, 0);
  p.push(tag(head, 0.92, 0.76, 0.60, 0, MAT_SKIN));
  const helm = new THREE.ConeGeometry(0.20, 0.24, 7);
  helm.translate(0, 1.08, 0);
  p.push(tag(helm, 0.82, 0.86, 0.92, 0, MAT_STEEL));

  // Team kite shield with steel boss
  const shield = new THREE.BoxGeometry(0.09, 0.50, 0.38);
  shield.translate(-0.26, 0.58, 0.14);
  p.push(tag(shield, 1, 1, 1, 0.92, MAT_STEEL));
  const boss = new THREE.OctahedronGeometry(0.08, 0);
  boss.translate(-0.31, 0.58, 0.14);
  p.push(tag(boss, 0.96, 0.80, 0.26, 0, MAT_GOLD));

  // Articulated gleaming broadsword (hilt + crossguard + steel blade)
  const wPiv = [0.26, 0.62, 0.04];
  const guard = new THREE.BoxGeometry(0.20, 0.06, 0.07);
  guard.translate(0.26, 0.64, 0.16);
  p.push(tag(guard, 0.96, 0.78, 0.24, 0, MAT_GOLD, ANIM_WEAPON, wPiv));
  const sword = new THREE.BoxGeometry(0.065, 0.76, 0.05);
  sword.rotateX(0.42);
  sword.translate(0.26, 0.88, 0.28);
  p.push(tag(sword, 0.92, 0.96, 1.0, 0, MAT_STEEL, ANIM_WEAPON, wPiv));
  return mergeParts(p);
}

function geomArcher() {
  const p = [];
  addBipedLegs(p, 0.30, 0.24, 0.18, MAT_LEATHER);
  const torso = new THREE.CylinderGeometry(0.16, 0.20, 0.48, 7);
  torso.translate(0, 0.52, 0);
  p.push(tag(torso, 1, 1, 1, 0.94, MAT_CLOTH));
  // Back quiver with fletched arrows
  const quiver = new THREE.CylinderGeometry(0.07, 0.06, 0.38, 6);
  quiver.rotateZ(0.28);
  quiver.translate(-0.10, 0.62, -0.20);
  p.push(tag(quiver, 0.52, 0.34, 0.18, 0, MAT_LEATHER));

  const head = new THREE.DodecahedronGeometry(0.14, 0);
  head.translate(0, 0.88, 0);
  p.push(tag(head, 0.92, 0.76, 0.60, 0, MAT_SKIN));
  const hood = new THREE.ConeGeometry(0.18, 0.28, 6);
  hood.rotateX(-0.25);
  hood.translate(0, 1.04, -0.04);
  p.push(tag(hood, 1, 1, 1, 0.96, MAT_CLOTH));

  // Articulated recurve bow
  const wPiv = [0.18, 0.62, 0.08];
  const bow = new THREE.TorusGeometry(0.32, 0.04, 4, 9, Math.PI);
  bow.rotateY(Math.PI / 2);
  bow.rotateZ(-Math.PI / 2);
  bow.translate(0.18, 0.62, 0.28);
  p.push(tag(bow, 0.62, 0.38, 0.16, 0, MAT_WOOD, ANIM_WEAPON, wPiv));
  return mergeParts(p);
}

function geomMountedArcher() {
  const p = [];
  addHorseParts(p, [0.64, 0.46, 0.28], false);
  const rider = new THREE.CylinderGeometry(0.16, 0.20, 0.46, 7);
  rider.translate(0, 1.02, -0.04);
  p.push(tag(rider, 1, 1, 1, 0.95, MAT_CLOTH));
  const head = new THREE.DodecahedronGeometry(0.13, 0);
  head.translate(0, 1.34, -0.04);
  p.push(tag(head, 0.92, 0.76, 0.60, 0, MAT_SKIN));
  const furHat = new THREE.CylinderGeometry(0.17, 0.19, 0.16, 7);
  furHat.translate(0, 1.48, -0.04);
  p.push(tag(furHat, 0.36, 0.24, 0.16, 0, MAT_LEATHER));
  const wPiv = [0.20, 1.08, 0.08];
  const bow = new THREE.TorusGeometry(0.30, 0.04, 4, 8, Math.PI);
  bow.rotateY(Math.PI / 2);
  bow.rotateZ(-Math.PI / 2);
  bow.translate(0.20, 1.10, 0.30);
  p.push(tag(bow, 0.60, 0.38, 0.16, 0, MAT_WOOD, ANIM_WEAPON, wPiv));
  return mergeParts(p);
}

function geomCavalry() {
  const p = [];
  addHorseParts(p, [0.48, 0.30, 0.17], false);
  const rider = new THREE.CylinderGeometry(0.17, 0.21, 0.48, 7);
  rider.translate(0, 1.04, -0.04);
  p.push(tag(rider, 1, 1, 1, 0.95, MAT_CLOTH));
  const rHead = new THREE.DodecahedronGeometry(0.14, 0);
  rHead.translate(0, 1.38, -0.04);
  p.push(tag(rHead, 0.82, 0.86, 0.92, 0, MAT_STEEL));
  const wPiv = [0.24, 1.06, 0.08];
  const lance = new THREE.CylinderGeometry(0.03, 0.05, 1.38, 6);
  lance.rotateX(Math.PI / 2 - 0.28);
  lance.translate(0.24, 1.12, 0.52);
  p.push(tag(lance, 0.92, 0.95, 1.0, 0, MAT_STEEL, ANIM_WEAPON, wPiv));
  const pennant = new THREE.BoxGeometry(0.06, 0.20, 0.34);
  pennant.translate(0.24, 1.16, 0.98);
  p.push(tag(pennant, 1, 1, 1, 1.0, MAT_CLOTH, ANIM_WEAPON, wPiv));
  return mergeParts(p);
}

function geomKnight() {
  const p = [];
  addHorseParts(p, [0.32, 0.30, 0.34], true);
  // Gleaming plate cuirass, visored greathelm, fluttering plume, heater shield & couched steel lance
  const rider = new THREE.CylinderGeometry(0.19, 0.23, 0.52, 7);
  rider.translate(0, 1.08, -0.04);
  p.push(tag(rider, 0.88, 0.91, 0.96, 0, MAT_STEEL));
  const helm = new THREE.BoxGeometry(0.24, 0.28, 0.24);
  helm.translate(0, 1.44, -0.04);
  p.push(tag(helm, 0.90, 0.93, 0.98, 0, MAT_STEEL));
  const visor = new THREE.BoxGeometry(0.20, 0.05, 0.26);
  visor.translate(0, 1.44, -0.02);
  p.push(tag(visor, 0.16, 0.18, 0.22, 0, MAT_STEEL));

  const plume = new THREE.ConeGeometry(0.13, 0.38, 6);
  plume.rotateX(-0.48);
  plume.translate(0, 1.68, -0.16);
  p.push(tag(plume, 1, 1, 1, 1.0, MAT_CLOTH, ANIM_BANNER, [0, 1.56, -0.06]));

  const shield = new THREE.BoxGeometry(0.10, 0.50, 0.40);
  shield.translate(-0.28, 1.08, 0.08);
  p.push(tag(shield, 1, 1, 1, 0.96, MAT_STEEL));

  const wPiv = [0.28, 1.10, 0.08];
  const lance = new THREE.CylinderGeometry(0.035, 0.065, 1.62, 6);
  lance.rotateX(Math.PI / 2 - 0.24);
  lance.translate(0.28, 1.16, 0.62);
  p.push(tag(lance, 0.96, 0.97, 1.0, 0, MAT_STEEL, ANIM_WEAPON, wPiv));
  return mergeParts(p);
}

function geomChariot() {
  const p = [];
  // Twin articulated horses pulling in front
  for (const sx of [-0.32, 0.32]) {
    const hBody = new THREE.BoxGeometry(0.32, 0.34, 0.80);
    hBody.translate(sx, 0.54, 0.58);
    p.push(tag(hBody, 0.54, 0.34, 0.20, 0, MAT_LEATHER));
    const hNeck = new THREE.BoxGeometry(0.16, 0.36, 0.18);
    hNeck.rotateX(0.35);
    hNeck.translate(sx, 0.78, 0.94);
    p.push(tag(hNeck, 0.48, 0.30, 0.18, 0, MAT_LEATHER, ANIM_HEAD, [sx, 0.66, 0.82]));
    const legF = new THREE.BoxGeometry(0.10, 0.38, 0.10);
    legF.translate(sx, 0.19, 0.82);
    p.push(tag(legF, 0.38, 0.24, 0.15, 0, MAT_LEATHER, sx < 0 ? ANIM_LEG_L : ANIM_LEG_R, [sx, 0.38, 0.82]));
    const legB = new THREE.BoxGeometry(0.10, 0.38, 0.10);
    legB.translate(sx, 0.19, 0.36);
    p.push(tag(legB, 0.38, 0.24, 0.15, 0, MAT_LEATHER, sx < 0 ? ANIM_LEG_R : ANIM_LEG_L, [sx, 0.38, 0.36]));
  }
  // Gilded Roman chariot box + GPU-rolling spoked golden wheels
  const box = new THREE.BoxGeometry(0.86, 0.56, 0.78);
  box.translate(0, 0.60, -0.34);
  p.push(tag(box, 1, 1, 1, 0.94, MAT_CLOTH));
  const trim = new THREE.BoxGeometry(0.92, 0.12, 0.82);
  trim.translate(0, 0.90, -0.34);
  p.push(tag(trim, 1.0, 0.82, 0.20, 0, MAT_GOLD));

  for (const wx of [-0.50, 0.50]) {
    const wPiv = [wx, 0.36, -0.34];
    const wheel = new THREE.TorusGeometry(0.35, 0.055, 5, 10);
    wheel.rotateY(Math.PI / 2);
    wheel.translate(wx, 0.36, -0.34);
    p.push(tag(wheel, 0.96, 0.76, 0.20, 0, MAT_GOLD, ANIM_WHEEL_X, wPiv));
    const sp1 = new THREE.BoxGeometry(0.05, 0.66, 0.05);
    sp1.translate(wx, 0.36, -0.34);
    p.push(tag(sp1, 0.96, 0.76, 0.20, 0, MAT_GOLD, ANIM_WHEEL_X, wPiv));
    const sp2 = new THREE.BoxGeometry(0.05, 0.05, 0.66);
    sp2.translate(wx, 0.36, -0.34);
    p.push(tag(sp2, 0.96, 0.76, 0.20, 0, MAT_GOLD, ANIM_WHEEL_X, wPiv));
  }

  // Roman charioteer with plumed helm & spear
  const driver = new THREE.CylinderGeometry(0.16, 0.19, 0.50, 7);
  driver.translate(0, 1.08, -0.34);
  p.push(tag(driver, 0.88, 0.90, 0.94, 0, MAT_STEEL));
  const crest = new THREE.BoxGeometry(0.09, 0.26, 0.32);
  crest.translate(0, 1.48, -0.34);
  p.push(tag(crest, 1, 1, 1, 1.0, MAT_CLOTH, ANIM_BANNER, [0, 1.36, -0.34]));
  const spear = new THREE.CylinderGeometry(0.03, 0.04, 1.25, 5);
  spear.rotateX(0.55);
  spear.translate(0.28, 1.18, -0.04);
  p.push(tag(spear, 0.92, 0.94, 0.98, 0, MAT_STEEL, ANIM_WEAPON, [0.28, 1.08, -0.30]));
  return mergeParts(p);
}

function geomSpartan() {
  const p = [];
  addBipedLegs(p, 0.80, 0.58, 0.22, MAT_BRONZE);
  const torso = new THREE.CylinderGeometry(0.19, 0.23, 0.52, 7);
  torso.translate(0, 0.56, 0);
  p.push(tag(torso, 0.90, 0.68, 0.24, 0, MAT_BRONZE));
  // Flowing team cape (GPU fluttering!)
  const cloak = new THREE.BoxGeometry(0.38, 0.56, 0.09, 1, 3, 1);
  cloak.rotateX(0.18);
  cloak.translate(0, 0.50, -0.20);
  p.push(tag(cloak, 1, 1, 1, 0.98, MAT_CLOTH, ANIM_BANNER, [0, 0.76, -0.14]));

  const helm = new THREE.CylinderGeometry(0.16, 0.16, 0.28, 8);
  helm.translate(0, 1.00, 0);
  p.push(tag(helm, 0.96, 0.72, 0.24, 0, MAT_BRONZE));
  const plume = new THREE.BoxGeometry(0.08, 0.28, 0.40);
  plume.translate(0, 1.24, -0.02);
  p.push(tag(plume, 1, 1, 1, 1.0, MAT_CLOTH, ANIM_BANNER, [0, 1.12, 0]));

  // Gleaming round bronze Hoplon shield
  const hoplon = new THREE.CylinderGeometry(0.34, 0.34, 0.08, 12);
  hoplon.rotateZ(Math.PI / 2);
  hoplon.translate(-0.27, 0.60, 0.14);
  p.push(tag(hoplon, 0.96, 0.74, 0.22, 0, MAT_BRONZE));

  // Long Spartan Dory spear (articulated thrust!)
  const wPiv = [0.26, 0.66, 0.04];
  const spear = new THREE.CylinderGeometry(0.03, 0.04, 1.56, 6);
  spear.rotateX(0.45);
  spear.translate(0.26, 0.92, 0.24);
  p.push(tag(spear, 0.58, 0.38, 0.18, 0, MAT_WOOD, ANIM_WEAPON, wPiv));
  const tip = new THREE.ConeGeometry(0.065, 0.24, 5);
  tip.rotateX(0.45);
  tip.translate(0.26, 1.62, 0.60);
  p.push(tag(tip, 0.94, 0.96, 1.0, 0, MAT_STEEL, ANIM_WEAPON, wPiv));
  return mergeParts(p);
}

function geomElephantRider() {
  const p = [];
  const body = new THREE.BoxGeometry(0.96, 0.84, 1.32);
  body.translate(0, 0.86, 0);
  p.push(tag(body, 0.48, 0.47, 0.46, 0, MAT_LEATHER));

  // Armored team blanket
  const blanket = new THREE.BoxGeometry(1.02, 0.48, 0.88);
  blanket.translate(0, 0.98, -0.04);
  p.push(tag(blanket, 1, 1, 1, 0.92, MAT_CLOTH));

  const headPiv = [0, 0.92, 0.56];
  const head = new THREE.DodecahedronGeometry(0.46, 0);
  head.translate(0, 0.96, 0.74);
  p.push(tag(head, 0.50, 0.49, 0.48, 0, MAT_LEATHER, ANIM_HEAD, headPiv));

  // Flared elephant ears
  for (const sx of [-0.44, 0.44]) {
    const ear = new THREE.BoxGeometry(0.10, 0.48, 0.36);
    ear.rotateY(sx > 0 ? 0.35 : -0.35);
    ear.translate(sx, 0.98, 0.66);
    p.push(tag(ear, 0.44, 0.42, 0.42, 0, MAT_LEATHER, ANIM_HEAD, headPiv));
  }

  const trunk = new THREE.CylinderGeometry(0.13, 0.08, 0.76, 6);
  trunk.rotateX(0.32);
  trunk.translate(0, 0.56, 1.12);
  p.push(tag(trunk, 0.46, 0.45, 0.44, 0, MAT_LEATHER, ANIM_HEAD, headPiv));

  for (const sx of [-0.26, 0.26]) {
    const tusk = new THREE.ConeGeometry(0.08, 0.72, 6);
    tusk.rotateX(Math.PI / 2 - 0.36);
    tusk.translate(sx, 0.72, 1.08);
    p.push(tag(tusk, 0.99, 0.97, 0.88, 0, MAT_IVORY, ANIM_HEAD, headPiv));
  }

  // Timber & gold war howdah tower
  const howdah = new THREE.BoxGeometry(0.76, 0.50, 0.76);
  howdah.translate(0, 1.46, -0.05);
  p.push(tag(howdah, 1, 1, 1, 0.96, MAT_WOOD));
  const rim = new THREE.BoxGeometry(0.82, 0.10, 0.82);
  rim.translate(0, 1.72, -0.05);
  p.push(tag(rim, 0.98, 0.80, 0.20, 0, MAT_GOLD));

  const legs = [
    [-0.30, 0.42, ANIM_LEG_L],
    [0.30, 0.42, ANIM_LEG_R],
    [-0.30, -0.42, ANIM_LEG_R],
    [0.30, -0.42, ANIM_LEG_L],
  ];
  for (const [lx, lz, grp] of legs) {
    const leg = new THREE.CylinderGeometry(0.15, 0.18, 0.54, 7);
    leg.translate(lx, 0.27, lz);
    p.push(tag(leg, 0.42, 0.41, 0.40, 0, MAT_LEATHER, grp, [lx, 0.54, lz]));
  }
  return mergeParts(p);
}

function geomPriest() {
  const p = [];
  const robe = new THREE.ConeGeometry(0.30, 0.94, 8);
  robe.translate(0, 0.47, 0);
  p.push(tag(robe, 1, 1, 1, 0.92, MAT_CLOTH));
  const sash = new THREE.BoxGeometry(0.14, 0.80, 0.36);
  sash.translate(0, 0.48, 0.04);
  p.push(tag(sash, 0.98, 0.82, 0.24, 0, MAT_GOLD));

  const head = new THREE.DodecahedronGeometry(0.14, 0);
  head.translate(0, 1.00, 0);
  p.push(tag(head, 0.92, 0.76, 0.60, 0, MAT_SKIN));
  const turban = new THREE.SphereGeometry(0.20, 8, 6);
  turban.scale(1.1, 0.75, 1.1);
  turban.translate(0, 1.12, 0);
  p.push(tag(turban, 0.98, 0.94, 0.84, 0, MAT_CLOTH));

  // Articulated golden mystic staff with luminous violet-gold orb!
  const wPiv = [0.26, 0.66, 0.06];
  const staff = new THREE.CylinderGeometry(0.032, 0.042, 1.32, 6);
  staff.translate(0.28, 0.68, 0.12);
  p.push(tag(staff, 0.98, 0.80, 0.22, 0, MAT_GOLD, ANIM_WEAPON, wPiv));
  const orb = new THREE.OctahedronGeometry(0.16, 0);
  orb.translate(0.28, 1.38, 0.12);
  p.push(tag(orb, 0.88, 0.42, 1.0, 0, MAT_MAGIC, ANIM_WEAPON, wPiv));
  return mergeParts(p);
}

function geomMummy() {
  const p = [];
  addBipedLegs(p, 0.80, 0.76, 0.62, MAT_CLOTH);
  const body = new THREE.CylinderGeometry(0.18, 0.22, 0.56, 7);
  body.translate(0, 0.54, 0);
  p.push(tag(body, 0.86, 0.82, 0.68, 0, MAT_CLOTH));
  // Glowing cyan-gold spectral linen wrap & glowing undead eyes!
  const band = new THREE.BoxGeometry(0.44, 0.14, 0.34);
  band.translate(0, 0.62, 0);
  p.push(tag(band, 0.22, 0.98, 0.88, 0, MAT_MUMMY));
  const head = new THREE.DodecahedronGeometry(0.16, 0);
  head.translate(0, 0.98, 0);
  p.push(tag(head, 0.88, 0.84, 0.70, 0, MAT_CLOTH));
  const eyes = new THREE.BoxGeometry(0.18, 0.06, 0.08);
  eyes.translate(0, 1.00, 0.14);
  p.push(tag(eyes, 0.28, 1.0, 0.90, 0, MAT_MUMMY));
  for (const sx of [-0.20, 0.20]) {
    const arm = new THREE.BoxGeometry(0.10, 0.10, 0.46);
    arm.translate(sx, 0.74, 0.26);
    p.push(tag(arm, 0.80, 0.76, 0.62, 0, MAT_CLOTH, ANIM_WEAPON, [sx, 0.74, 0.04]));
  }
  return mergeParts(p);
}

// Lean LOD1 Unit Proxy Builder (ultra-low triangle count for distant/zoomed-out 600-unit armies!)
function makeLeanUnitLOD1(kind) {
  const p = [];
  if (kind === 'elephant_rider') {
    const body = new THREE.BoxGeometry(0.92, 0.82, 1.24);
    body.translate(0, 0.78, 0);
    p.push(tag(body, 0.48, 0.47, 0.46, 0, MAT_LEATHER));
    const top = new THREE.BoxGeometry(0.72, 0.52, 0.72);
    top.translate(0, 1.44, 0);
    p.push(tag(top, 1, 1, 1, 0.96, MAT_CLOTH));
  } else if (kind === 'chariot') {
    const horses = new THREE.BoxGeometry(0.84, 0.48, 0.78);
    horses.translate(0, 0.46, 0.56);
    p.push(tag(horses, 0.52, 0.34, 0.20, 0, MAT_LEATHER));
    const cart = new THREE.BoxGeometry(0.88, 0.70, 0.74);
    cart.translate(0, 0.66, -0.34);
    p.push(tag(cart, 1, 1, 1, 0.95, MAT_GOLD));
  } else if (kind === 'cavalry' || kind === 'knight' || kind === 'mounted_archer') {
    const horse = new THREE.BoxGeometry(0.46, 0.48, 0.94);
    horse.translate(0, 0.48, 0);
    p.push(tag(horse, kind === 'knight' ? 0.68 : 0.52, kind === 'knight' ? 0.70 : 0.34, kind === 'knight' ? 0.76 : 0.20, 0, kind === 'knight' ? MAT_STEEL : MAT_LEATHER));
    const rider = new THREE.ConeGeometry(0.24, 0.72, 5);
    rider.translate(0, 1.06, -0.02);
    p.push(tag(rider, 1, 1, 1, kind === 'knight' ? 0.65 : 0.96, kind === 'knight' ? MAT_STEEL : MAT_CLOTH));
  } else if (kind === 'mummy') {
    const body = new THREE.CylinderGeometry(0.18, 0.22, 0.92, 5);
    body.translate(0, 0.52, 0);
    p.push(tag(body, 0.42, 0.94, 0.84, 0, MAT_MUMMY));
  } else {
    const body = new THREE.CylinderGeometry(0.18, 0.22, 0.78, 5);
    body.translate(0, 0.44, 0);
    p.push(tag(body, 1, 1, 1, kind === 'spartan' ? 0.70 : 0.94, kind === 'spartan' ? MAT_BRONZE : MAT_CLOTH));
    const top = new THREE.ConeGeometry(0.20, 0.30, 5);
    top.translate(0, 0.96, 0);
    p.push(tag(top, kind === 'miner' ? 0.98 : 0.88, kind === 'miner' ? 0.80 : 0.76, kind === 'miner' ? 0.20 : 0.44, kind === 'archer' ? 0.95 : 0, kind === 'miner' ? MAT_GOLD : MAT_STONE));
  }
  return mergeParts(p);
}

// =========================================================================
// PUBLIC REGISTRY + OPTIONAL EXTERNAL .GLB MODEL OVERRIDE LOADER
// =========================================================================

export const BUILDING_TYPES_3D = [
  'base', 'hut', 'farm', 'mine', 'gold_mine',
  'training_grounds', 'archery_academy', 'horse_field', 'archer_tower', 'wall',
  'cart_grounds', 'agoge', 'elephant_training', 'mosque',
];

export const UNIT_TYPES_3D = [
  'villager', 'miner', 'melee', 'archer', 'mounted_archer',
  'cavalry', 'knight', 'chariot', 'spartan', 'elephant_rider',
  'priest', 'mummy',
];

export function buildAllBuildingGeometries() {
  return {
    base: geomBase(),
    hut: geomHut(),
    farm: geomFarm(),
    mine: geomMine(),
    gold_mine: geomGoldMine(),
    training_grounds: geomTrainingGrounds(),
    archery_academy: geomArcheryAcademy(),
    horse_field: geomHorseField(),
    archer_tower: geomArcherTower(),
    wall: geomWall(),
    cart_grounds: geomCartGrounds(),
    agoge: geomAgoge(),
    elephant_training: geomElephantTraining(),
    mosque: geomMosque(),
  };
}

export function buildAllUnitGeometries() {
  return {
    villager: geomVillager(),
    miner: geomMiner(),
    melee: geomMelee(),
    archer: geomArcher(),
    mounted_archer: geomMountedArcher(),
    cavalry: geomCavalry(),
    knight: geomKnight(),
    chariot: geomChariot(),
    spartan: geomSpartan(),
    elephant_rider: geomElephantRider(),
    priest: geomPriest(),
    mummy: geomMummy(),
  };
}

export function buildAllUnitLOD1Geometries() {
  const out = {};
  for (const type of UNIT_TYPES_3D) {
    out[type] = makeLeanUnitLOD1(type);
  }
  return out;
}

/**
 * External .GLB Override Registry:
 * Hot-swap any building or unit archetype with an external .glb 3D model
 * via locally vendored GLTFLoader.js while preserving InstancedMesh PBR/AO batching!
 */
const gltfLoader = new GLTFLoader();
export async function loadGLBGeometryOverride(url, targetScale = 1.0) {
  const gltf = await gltfLoader.loadAsync(url);
  const parts = [];
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((child) => {
    if (child.isMesh && child.geometry) {
      const g = child.geometry.clone();
      g.applyMatrix4(child.matrixWorld);
      const col = child.material && child.material.color ? child.material.color : { r: 0.8, g: 0.8, b: 0.8 };
      parts.push(tag(g, col.r, col.g, col.b, 0.25, MAT_STONE));
    }
  });
  if (!parts.length) throw new Error('GLB contains no mesh geometry: ' + url);
  const merged = mergeParts(parts);
  if (targetScale !== 1.0) merged.scale(targetScale, targetScale, targetScale);
  return merged;
}
