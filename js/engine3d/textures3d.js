/**
 * Astro 3D v3.3.0 — Zero-Download Procedural Age of Empires PBR Texture & Normal-Map Atlas Generator.
 * Bakes seamless, mipmapped, anisotropic-filtered CanvasTextures once at startup (~25ms total):
 *  1) Terrain PBR Atlas (2x2 seamless tiles: Meadow Grass, Forest Dirt, Stratified Cliff Rock, Riverbank Sand)
 *  2) Medieval Architecture & Unit Surface Atlas (4x2 seamless neutral-centered detail + Sobel normal maps):
 *     0: Ashlar Castle Masonry   1: Oak Timber Planks   2: Woven Golden Thatch   3: Medieval Roof Shingles
 *     4: Veined Classical Marble 5: Woven Banner Linen  6: Hammered Plate Metal  7: Fractured Mineral Rock
 *  3) Evergreen Pine Needle & Bark Foliage Detail Texture
 */
import * as THREE from '../vendor/three.module.min.js';

function hash2i(x, y, seed) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Seamless periodic value noise on [0, 1) x [0, 1) with integer wrap period `freq`
function periodicNoise(u, v, freq, seed) {
  const fx = ((u % 1) + 1) % 1 * freq;
  const fy = ((v % 1) + 1) % 1 * freq;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const x1 = (x0 + 1) % freq;
  const y1 = (y0 + 1) % freq;
  const tx = fx - x0;
  const ty = fy - y0;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);

  const n00 = hash2i(x0, y0, seed);
  const n10 = hash2i(x1, y0, seed);
  const n01 = hash2i(x0, y1, seed);
  const n11 = hash2i(x1, y1, seed);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function fbmPeriodic(u, v, baseFreq, octaves, seed) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let o = 0; o < octaves; o++) {
    sum += periodicNoise(u, v, freq, seed + o * 97) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function clamp255(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

/**
 * Convert a single tile's Float32Array heightmap [size x size] into tangent-space RGB normals
 * and write directly into the target atlas ImageData at pixel offset (ox, oy).
 */
function writeSobelNormals(heightBuf, size, strength, dstData, atlasW, ox, oy) {
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const tl = heightBuf[ym * size + xm];
      const tc = heightBuf[ym * size + x];
      const tr = heightBuf[ym * size + xp];
      const ml = heightBuf[y * size + xm];
      const mr = heightBuf[y * size + xp];
      const bl = heightBuf[yp * size + xm];
      const bc = heightBuf[yp * size + x];
      const br = heightBuf[yp * size + xp];

      const dx = (tr + 2 * mr + br - (tl + 2 * ml + bl)) * strength;
      const dy = (bl + 2 * bc + br - (tl + 2 * tc + tr)) * strength;
      const invLen = 1.0 / Math.hypot(dx, dy, 1.0);
      const nx = -dx * invLen;
      const ny = -dy * invLen;
      const nz = invLen;

      const idx = ((oy + y) * atlasW + (ox + x)) * 4;
      dstData[idx] = clamp255((nx * 0.5 + 0.5) * 255);
      dstData[idx + 1] = clamp255((ny * 0.5 + 0.5) * 255);
      dstData[idx + 2] = clamp255((nz * 0.5 + 0.5) * 255);
      dstData[idx + 3] = 255;
    }
  }
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTexture(canvas, isSRGB, anisotropy) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.max(1, Math.min(8, anisotropy || 4));
  tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// =========================================================================
// 1. TERRAIN 2x2 PBR ATLAS (Meadow Grass, Forest Dirt, Cliff Rock, River Sand)
// =========================================================================

function buildTerrainTexturePack(anisotropy) {
  const cell = 256;
  const W = cell * 2;
  const H = cell * 2;

  const albCanvas = makeCanvas(W, H);
  const albCtx = albCanvas.getContext('2d');
  const albImg = albCtx.createImageData(W, H);
  const aData = albImg.data;

  const nrmCanvas = makeCanvas(W, H);
  const nrmCtx = nrmCanvas.getContext('2d');
  const nrmImg = nrmCtx.createImageData(W, H);
  const nData = nrmImg.data;

  const hBuf = new Float32Array(cell * cell);

  // Cell (0,0): AoE Sunlit Meadow Grass (neutral-modulated warm turf with fine grass blades)
  for (let y = 0; y < cell; y++) {
    const v = y / cell;
    for (let x = 0; x < cell; x++) {
      const u = x / cell;
      const macro = fbmPeriodic(u, v, 4, 3, 11);
      const blades = fbmPeriodic(u * 1.0, v * 2.0, 16, 2, 29);
      const fine = periodicNoise(u, v, 48, 53);
      const dryPatch = Math.max(0, macro - 0.56) * 1.5;

      // Subtle warm olive/meadow variation around neutral (0.94..1.08) so biome vertex colors shine through
      const shade = 0.87 + macro * 0.13 + blades * 0.11 + (fine - 0.5) * 0.06;
      const r = shade * (1.01 + dryPatch * 0.16);
      const g = shade * (1.03 + dryPatch * 0.04);
      const b = shade * (0.93 - dryPatch * 0.08);

      const idx = (y * W + x) * 4;
      aData[idx] = clamp255(r * 228);
      aData[idx + 1] = clamp255(g * 228);
      aData[idx + 2] = clamp255(b * 228);
      aData[idx + 3] = 255;
      hBuf[y * cell + x] = macro * 0.35 + blades * 0.45 + fine * 0.20;
    }
  }
  writeSobelNormals(hBuf, cell, 1.55, nData, W, 0, 0);

  // Cell (1,0): Forest Floor & Worn Medieval Earth (loam, pebbles, fallen needles)
  for (let y = 0; y < cell; y++) {
    const v = y / cell;
    for (let x = 0; x < cell; x++) {
      const u = x / cell;
      const loam = fbmPeriodic(u, v, 5, 3, 101);
      const grain = fbmPeriodic(u, v, 20, 2, 131);
      const pebbleN = periodicNoise(u, v, 32, 173);
      const pebble = pebbleN > 0.82 ? (pebbleN - 0.82) * 4.0 : 0.0;

      const base = 0.68 + loam * 0.24 + (grain - 0.5) * 0.16;
      const r = base * 1.06 + pebble * 0.16;
      const g = base * 0.92 + pebble * 0.14;
      const b = base * 0.72 + pebble * 0.12;

      const idx = (y * W + (cell + x)) * 4;
      aData[idx] = clamp255(r * 210);
      aData[idx + 1] = clamp255(g * 210);
      aData[idx + 2] = clamp255(b * 210);
      aData[idx + 3] = 255;
      hBuf[y * cell + x] = loam * 0.4 + grain * 0.35 + pebble * 0.5;
    }
  }
  writeSobelNormals(hBuf, cell, 2.35, nData, W, cell, 0);

  // Cell (0,1): Stratified Cliff & Mountain Rock (weathered granite strata & fissures)
  for (let y = 0; y < cell; y++) {
    const v = y / cell;
    for (let x = 0; x < cell; x++) {
      const u = x / cell;
      const warp = fbmPeriodic(u, v, 4, 2, 211) * 0.14;
      const strata = Math.sin((v + warp) * Math.PI * 10.0) * 0.5 + 0.5;
      const crag = fbmPeriodic(u, v, 8, 3, 239);
      const crackRaw = Math.abs(fbmPeriodic(u, v, 12, 2, 263) - 0.5);
      const crack = crackRaw < 0.045 ? (0.045 - crackRaw) / 0.045 : 0.0;
      const fine = periodicNoise(u, v, 36, 281);

      const h = strata * 0.36 + crag * 0.48 + fine * 0.16 - crack * 0.55;
      const shade = 0.54 + h * 0.48;
      const r = shade * 1.03;
      const g = shade * 1.00;
      const b = shade * 0.96;

      const idx = ((cell + y) * W + x) * 4;
      aData[idx] = clamp255(r * 215);
      aData[idx + 1] = clamp255(g * 215);
      aData[idx + 2] = clamp255(b * 215);
      aData[idx + 3] = 255;
      hBuf[y * cell + x] = h;
    }
  }
  writeSobelNormals(hBuf, cell, 3.4, nData, W, 0, cell);

  // Cell (1,1): Riverbank Sand & Wet Shoreline Sediment (fine ripples & river pebbles)
  for (let y = 0; y < cell; y++) {
    const v = y / cell;
    for (let x = 0; x < cell; x++) {
      const u = x / cell;
      const w = fbmPeriodic(u, v, 4, 2, 311) * 0.08;
      const ripple = Math.sin((u * 8.0 + v * 4.0 + w * 6.0) * Math.PI * 2.0) * 0.5 + 0.5;
      const speck = periodicNoise(u, v, 48, 347);
      const peb = periodicNoise(u, v, 24, 379);
      const isPeb = peb > 0.85 ? (peb - 0.85) * 4.2 : 0.0;

      const h = ripple * 0.30 + speck * 0.25 + isPeb * 0.45;
      const shade = 0.80 + ripple * 0.10 + (speck - 0.5) * 0.08 - isPeb * 0.14;
      const idx = ((cell + y) * W + (cell + x)) * 4;
      aData[idx] = clamp255(shade * 228);
      aData[idx + 1] = clamp255(shade * 218);
      aData[idx + 2] = clamp255(shade * 192);
      aData[idx + 3] = 255;
      hBuf[y * cell + x] = h;
    }
  }
  writeSobelNormals(hBuf, cell, 1.9, nData, W, cell, cell);

  albCtx.putImageData(albImg, 0, 0);
  nrmCtx.putImageData(nrmImg, 0, 0);

  return {
    albedoAtlas: finalizeTexture(albCanvas, true, anisotropy),
    normalAtlas: finalizeTexture(nrmCanvas, false, anisotropy),
  };
}

// =========================================================================
// 2. MEDIEVAL ARCHITECTURE & UNIT 4x2 PBR DETAIL ATLAS (8 AoE Surfaces)
// =========================================================================

function buildEntityTexturePack(anisotropy) {
  const cell = 256;
  const cols = 4;
  const rows = 2;
  const W = cell * cols;
  const H = cell * rows;

  const albCanvas = makeCanvas(W, H);
  const albCtx = albCanvas.getContext('2d');
  const albImg = albCtx.createImageData(W, H);
  const aData = albImg.data;

  const nrmCanvas = makeCanvas(W, H);
  const nrmCtx = nrmCanvas.getContext('2d');
  const nrmImg = nrmCtx.createImageData(W, H);
  const nData = nrmImg.data;

  const hBuf = new Float32Array(cell * cell);

  const writePixel = (col, row, x, y, r, g, b) => {
    const idx = ((row * cell + y) * W + (col * cell + x)) * 4;
    aData[idx] = clamp255(r);
    aData[idx + 1] = clamp255(g);
    aData[idx + 2] = clamp255(b);
    aData[idx + 3] = 255;
  };

  // --- Cell 0 (0,0): Ashlar Castle Masonry (staggered dressed stone blocks + dark mortar) ---
  {
    const rowsB = 8;
    const colsB = 4;
    for (let y = 0; y < cell; y++) {
      const v = y / cell;
      const ry = v * rowsB;
      const rIdx = Math.floor(ry);
      const fy = ry - rIdx;
      for (let x = 0; x < cell; x++) {
        const u = x / cell;
        const shift = (rIdx % 2) * 0.5;
        const cx = ((u * colsB + shift) % colsB + colsB) % colsB;
        const cIdx = Math.floor(cx);
        const fx = cx - cIdx;

        const jitter = (periodicNoise(u, v, 16, 401) - 0.5) * 0.035;
        const mortarH = fy + jitter < 0.085 || fy + jitter > 0.915;
        const mortarV = fx + jitter < 0.055 || fx + jitter > 0.945;
        const isMortar = mortarH || mortarV;

        // Soft bevel near stone edge
        const edgeY = Math.min(fy, 1.0 - fy);
        const edgeX = Math.min(fx, 1.0 - fx);
        const bevel = Math.min(1.0, Math.min(edgeY / 0.14, edgeX / 0.10));

        const blockVar = hash2i(cIdx, rIdx, 409);
        const grain = fbmPeriodic(u, v, 16, 3, 421);

        let h;
        let lum;
        if (isMortar) {
          h = 0.12 + grain * 0.08;
          lum = 0.52 + grain * 0.10;
        } else {
          h = 0.55 + bevel * 0.30 + grain * 0.18 + (blockVar - 0.5) * 0.08;
          lum = 0.86 + (blockVar - 0.5) * 0.18 + (grain - 0.5) * 0.14 + bevel * 0.07;
        }
        const warm = (blockVar - 0.5) * 14;
        writePixel(0, 0, x, y, lum * 235 + warm, lum * 233 + warm * 0.5, lum * 228 - warm * 0.4);
        hBuf[y * cell + x] = h;
      }
    }
    writeSobelNormals(hBuf, cell, 3.2, nData, W, 0, 0);
  }

  // --- Cell 1 (1,0): Rough Oak Timber & Medieval Planks (wood grain, seams, iron studs) ---
  {
    const planks = 6;
    for (let y = 0; y < cell; y++) {
      const v = y / cell;
      const py = v * planks;
      const pIdx = Math.floor(py);
      const fy = py - pIdx;
      for (let x = 0; x < cell; x++) {
        const u = x / cell;
        const seam = fy < 0.065 || fy > 0.935;
        const pVar = hash2i(pIdx, 7, 503);
        const fiber = fbmPeriodic(u * 0.5, v * 4.0 + pVar, 8, 3, 521);
        const streak = Math.sin((v * 38.0 + fiber * 4.5 + pVar * 12.0) * Math.PI) * 0.5 + 0.5;

        // Iron nail studs near plank ends
        const studDist = Math.hypot((u - 0.08 + 1) % 0.5 - 0.04, fy - 0.5);
        const isStud = studDist < 0.045;

        let h = seam ? 0.15 : 0.62 + fiber * 0.22 + streak * 0.12;
        let lum = seam ? 0.50 : 0.84 + (pVar - 0.5) * 0.16 + (fiber - 0.5) * 0.18 + (streak - 0.5) * 0.10;
        if (isStud) {
          h = 0.92;
          lum = 0.46;
        }
        writePixel(1, 0, x, y, lum * 238, lum * 226, lum * 208);
        hBuf[y * cell + x] = h;
      }
    }
    writeSobelNormals(hBuf, cell, 2.8, nData, W, cell, 0);
  }

  // --- Cell 2 (2,0): Woven Golden Thatch (layered vertical straw bundles) ---
  {
    const tiers = 5;
    for (let y = 0; y < cell; y++) {
      const v = y / cell;
      const ty = v * tiers;
      const tIdx = Math.floor(ty);
      const fy = ty - tIdx;
      for (let x = 0; x < cell; x++) {
        const u = x / cell;
        const straw1 = periodicNoise(u, v * 0.25, 48, 601 + tIdx * 13);
        const straw2 = fbmPeriodic(u * 2.0, v * 0.5, 16, 2, 617);
        const tierEdge = fy < 0.10 ? 0.62 + fy * 3.8 : 1.0;
        const h = (straw1 * 0.55 + straw2 * 0.45) * tierEdge;
        const lum = (0.78 + straw1 * 0.24 + (straw2 - 0.5) * 0.16) * (0.78 + tierEdge * 0.22);
        writePixel(2, 0, x, y, lum * 242, lum * 232, lum * 198);
        hBuf[y * cell + x] = h;
      }
    }
    writeSobelNormals(hBuf, cell, 2.5, nData, W, cell * 2, 0);
  }

  // --- Cell 3 (3,0): Overlapping Medieval Roof Shingles / Fish-Scale Tiles ---
  {
    const rowsT = 8;
    const colsT = 8;
    for (let y = 0; y < cell; y++) {
      const v = y / cell;
      const ry = v * rowsT;
      const rIdx = Math.floor(ry);
      const fy = ry - rIdx;
      for (let x = 0; x < cell; x++) {
        const u = x / cell;
        const shift = (rIdx % 2) * 0.5;
        const cx = ((u * colsT + shift) % colsT + colsT) % colsT;
        const cIdx = Math.floor(cx);
        const fx = cx - cIdx;

        // Curved scalloped shingle bottom lip
        const arch = Math.sin(fx * Math.PI) * 0.22;
        const lipDist = fy - (0.78 + arch * 0.5);
        const isGap = Math.abs(lipDist) < 0.08 || fx < 0.05 || fx > 0.95;
        const tVar = hash2i(cIdx, rIdx, 709);
        const grain = periodicNoise(u, v, 32, 727);

        // Gradual slope down each tile so upper overlap casts crisp shadow onto lower row
        const slope = 0.72 + fy * 0.26;
        const h = isGap ? 0.18 : 0.48 + fy * 0.42 + grain * 0.08;
        const lum = isGap ? 0.56 : slope * (0.94 + (tVar - 0.5) * 0.16 + (grain - 0.5) * 0.08);
        writePixel(3, 0, x, y, lum * 242, lum * 242, lum * 242);
        hBuf[y * cell + x] = h;
      }
    }
    writeSobelNormals(hBuf, cell, 3.0, nData, W, cell * 3, 0);
  }

  // --- Cell 4 (0,1): Veined Classical Marble & Carved Stucco ---
  {
    for (let y = 0; y < cell; y++) {
      const v = y / cell;
      for (let x = 0; x < cell; x++) {
        const u = x / cell;
        const n = fbmPeriodic(u, v, 4, 3, 809);
        const veinWave = Math.abs(Math.sin((u * 3.0 + v * 2.0 + n * 2.4) * Math.PI));
        const vein = Math.pow(1.0 - veinWave, 5.0);
        const slabH = (v * 4) % 1 < 0.03;
        const slabV = ((u * 2 + (Math.floor(v * 4) % 2) * 0.5) % 1) < 0.025;
        const seam = slabH || slabV;

        const lum = seam ? 0.72 : 0.96 - vein * 0.16 + (n - 0.5) * 0.06;
        const h = seam ? 0.30 : 0.80 - vein * 0.08 + n * 0.10;
        writePixel(0, 1, x, y, lum * 242, lum * 240, lum * 236);
        hBuf[y * cell + x] = h;
      }
    }
    writeSobelNormals(hBuf, cell, 1.5, nData, W, 0, cell);
  }

  // --- Cell 5 (1,1): Woven Banner Cloth & Tunic Linen ---
  {
    for (let y = 0; y < cell; y++) {
      const v = y / cell;
      for (let x = 0; x < cell; x++) {
        const u = x / cell;
        const warp = Math.sin(u * Math.PI * 64.0) * 0.5 + 0.5;
        const weft = Math.sin(v * Math.PI * 64.0) * 0.5 + 0.5;
        const weave = (warp * 0.5 + weft * 0.5);
        const fold = Math.sin((u * 3.0 + fbmPeriodic(u, v, 4, 2, 907) * 0.5) * Math.PI * 2.0) * 0.5 + 0.5;
        const lum = 0.88 + weave * 0.08 + (fold - 0.5) * 0.10;
        const h = 0.50 + weave * 0.22 + fold * 0.25;
        writePixel(1, 1, x, y, lum * 242, lum * 242, lum * 242);
        hBuf[y * cell + x] = h;
      }
    }
    writeSobelNormals(hBuf, cell, 1.2, nData, W, cell, cell);
  }

  // --- Cell 6 (2,1): Hammered Steel & Bronze Plate Armor ---
  {
    for (let y = 0; y < cell; y++) {
      const v = y / cell;
      for (let x = 0; x < cell; x++) {
        const u = x / cell;
        const brush = fbmPeriodic(u * 1.0, v * 4.0, 16, 2, 1009);
        const dimple = periodicNoise(u, v, 24, 1021);
        const plateSeam = Math.abs((v * 2.0) % 1.0 - 0.5) > 0.47;
        const rivetDist = Math.hypot(((u * 8.0) % 1.0) - 0.5, ((v * 2.0) % 1.0) - 0.10);
        const rivet = rivetDist < 0.09;

        let h = plateSeam ? 0.22 : 0.68 + brush * 0.14 + (dimple - 0.5) * 0.12;
        let lum = plateSeam ? 0.62 : 0.92 + (brush - 0.5) * 0.14 + (dimple - 0.5) * 0.08;
        if (rivet) {
          h = 0.96;
          lum = 1.05;
        }
        writePixel(2, 1, x, y, lum * 240, lum * 242, lum * 246);
        hBuf[y * cell + x] = h;
      }
    }
    writeSobelNormals(hBuf, cell, 2.2, nData, W, cell * 2, cell);
  }

  // --- Cell 7 (3,1): Fractured Mineral Ore Rock ---
  {
    for (let y = 0; y < cell; y++) {
      const v = y / cell;
      for (let x = 0; x < cell; x++) {
        const u = x / cell;
        const f1 = fbmPeriodic(u, v, 6, 3, 1103);
        const f2 = fbmPeriodic(u, v, 16, 2, 1129);
        const crack = Math.abs(f1 - 0.5) < 0.05 ? 0.35 : 0.0;
        const h = f1 * 0.55 + f2 * 0.45 - crack;
        const lum = 0.72 + h * 0.42;
        writePixel(3, 1, x, y, lum * 234, lum * 232, lum * 228);
        hBuf[y * cell + x] = h;
      }
    }
    writeSobelNormals(hBuf, cell, 3.1, nData, W, cell * 3, cell);
  }

  albCtx.putImageData(albImg, 0, 0);
  nrmCtx.putImageData(nrmImg, 0, 0);

  return {
    albedoAtlas: finalizeTexture(albCanvas, true, anisotropy),
    normalAtlas: finalizeTexture(nrmCanvas, false, anisotropy),
  };
}

// =========================================================================
// 3. EVERGREEN PINE NEEDLE & BARK DETAIL MAP (256x256)
// =========================================================================

function buildFoliageTexture(anisotropy) {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Layered drooping conifer boughs & crisp needle clusters
      const bough = Math.sin((v * 10.0 + fbmPeriodic(u, v, 6, 2, 1201) * 1.1) * Math.PI * 2.0) * 0.5 + 0.5;
      const needle = periodicNoise(u, v * 2.0, 48, 1237);
      const depth = fbmPeriodic(u, v, 8, 2, 1259);
      const lum = 0.76 + bough * 0.20 + needle * 0.14 + (depth - 0.5) * 0.12;
      const idx = (y * size + x) * 4;
      d[idx] = clamp255(lum * 226);
      d[idx + 1] = clamp255(lum * 242);
      d[idx + 2] = clamp255(lum * 220);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finalizeTexture(c, true, anisotropy);
}

// Singleton cache — baked once per page lifetime so match reloads cost 0ms and leak 0 textures!
let cachedTerrainPack = null;
let cachedEntityPack = null;
let cachedFoliageTex = null;

export function getTerrainTexturePack(anisotropy = 4) {
  if (!cachedTerrainPack) {
    cachedTerrainPack = buildTerrainTexturePack(anisotropy);
  }
  return cachedTerrainPack;
}

export function getEntityTexturePack(anisotropy = 4) {
  if (!cachedEntityPack) {
    cachedEntityPack = buildEntityTexturePack(anisotropy);
  }
  return cachedEntityPack;
}

export function getFoliageDetailTexture(anisotropy = 4) {
  if (!cachedFoliageTex) {
    cachedFoliageTex = buildFoliageTexture(anisotropy);
  }
  return cachedFoliageTex;
}
