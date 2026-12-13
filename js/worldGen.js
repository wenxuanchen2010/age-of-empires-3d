/**
 * Seeded Procedural 2D World Generator.
 * Generates tile terrain, elevation (deeper shade = higher altitude),
 * circular hills, impassable circular mountains, dense forests, rivers, swamps,
 * plains, and an exploration grid ready for future gameplay/troops.
 */
window.AOE_WORLD_GEN = (function () {
  const TERRAIN = {
    LAND: 0,
    HILL: 1,
    MOUNTAIN: 2,
    FOREST: 3,
    RIVER: 4,
    SWAMP_WATER: 5,
    SWAMP_MARSH: 6,
    SHORE: 7,
  };

  // Mulberry32 fast deterministic PRNG
  function createRng(seed) {
    let a = seed >>> 0;
    return function next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Smooth 2D value noise with FBM octaves
  function createNoise2D(seed) {
    const rng = createRng(seed);
    const SIZE = 256;
    const perm = new Uint8Array(SIZE * 2);
    const vals = new Float32Array(SIZE);
    for (let i = 0; i < SIZE; i++) {
      perm[i] = i;
      vals[i] = rng();
    }
    for (let i = SIZE - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = perm[i];
      perm[i] = perm[j];
      perm[j] = tmp;
    }
    for (let i = 0; i < SIZE; i++) {
      perm[i + SIZE] = perm[i];
    }

    function fade(t) {
      return t * t * t * (t * (t * 6 - 15) + 10);
    }

    function lerp(a, b, t) {
      return a + (b - a) * t;
    }

    function sample(x, y) {
      const xi = Math.floor(x) & 255;
      const yi = Math.floor(y) & 255;
      const xf = x - Math.floor(x);
      const yf = y - Math.floor(y);
      const u = fade(xf);
      const v = fade(yf);

      const aa = vals[perm[perm[xi] + yi]];
      const ba = vals[perm[perm[xi + 1] + yi]];
      const ab = vals[perm[perm[xi] + yi + 1]];
      const bb = vals[perm[perm[xi + 1] + yi + 1]];

      return lerp(lerp(aa, ba, u), lerp(ab, bb, u), v);
    }

    function fbm(x, y, octaves = 4) {
      let value = 0;
      let amp = 0.5;
      let freq = 1;
      let norm = 0;
      for (let o = 0; o < octaves; o++) {
        value += sample(x * freq, y * freq) * amp;
        norm += amp;
        amp *= 0.5;
        freq *= 2.02;
      }
      return value / norm;
    }

    return { sample, fbm };
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function getWorldDimensions(worldSizeId) {
    const found = window.AOE_DATA.WORLD_SIZES.find((w) => w.id === worldSizeId);
    const tiles = found ? found.tiles : 336;
    return { width: tiles, height: tiles };
  }

  /**
   * Marks all tiles within a circular radius as explored.
   * Designed so future troops & buildings can reveal the map and minimap dynamically.
   */
  function revealCircle(world, cx, cy, radius) {
    const { width, height, explored } = world;
    const r2 = radius * radius;
    const minX = Math.max(0, Math.floor(cx - radius));
    const maxX = Math.min(width - 1, Math.ceil(cx + radius));
    const minY = Math.max(0, Math.floor(cy - radius));
    const maxY = Math.min(height - 1, Math.ceil(cy + radius));

    let revealed = 0;
    let dMinX = width;
    let dMinY = height;
    let dMaxX = -1;
    let dMaxY = -1;

    for (let y = minY; y <= maxY; y++) {
      const dy = y - cy;
      const rowOffset = y * width;
      for (let x = minX; x <= maxX; x++) {
        const dx = x - cx;
        if (dx * dx + dy * dy <= r2) {
          const idx = rowOffset + x;
          if (explored[idx] === 0) {
            explored[idx] = 1;
            revealed++;
            if (x < dMinX) dMinX = x;
            if (x > dMaxX) dMaxX = x;
            if (y < dMinY) dMinY = y;
            if (y > dMaxY) dMaxY = y;
          }
        }
      }
    }

    if (revealed > 0) {
      if (!world._dirtyMinimapRects) world._dirtyMinimapRects = [];
      world._dirtyMinimapRects.push({ minX: dMinX, minY: dMinY, maxX: dMaxX, maxY: dMaxY });
    }
    return revealed;
  }

  function carveWindingRiver(world, rng, noise, startX, startY, endX, endY, baseWidth, waterType) {
    const { width, height, terrain, elevation, trees } = world;
    const dx = endX - startX;
    const dy = endY - startY;
    const dist = Math.hypot(dx, dy);
    const steps = Math.ceil(dist * 1.5);
    const perpX = -dy / (dist || 1);
    const perpY = dx / (dist || 1);
    const meanderAmp = 12 + rng() * 24;
    const meanderFreq = 1.4 + rng() * 1.8;
    const phase = rng() * Math.PI * 2;

    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const wave =
        Math.sin(t * Math.PI * meanderFreq + phase) * meanderAmp +
        (noise.fbm(t * 5 + phase, phase * 0.7, 3) - 0.5) * 24;
      const cx = startX + dx * t + perpX * wave;
      const cy = startY + dy * t + perpY * wave;
      const wMod = 0.78 + noise.sample(cx * 0.06, cy * 0.06) * 0.45;
      const r = baseWidth * wMod;
      const rShore = r + 2.4;
      const r2 = r * r;
      const rShore2 = rShore * rShore;

      const minX = Math.max(0, Math.floor(cx - rShore - 1));
      const maxX = Math.min(width - 1, Math.ceil(cx + rShore + 1));
      const minY = Math.max(0, Math.floor(cy - rShore - 1));
      const maxY = Math.min(height - 1, Math.ceil(cy + rShore + 1));

      for (let y = minY; y <= maxY; y++) {
        const wy = y - cy;
        const row = y * width;
        for (let x = minX; x <= maxX; x++) {
          const wx = x - cx;
          const d2 = wx * wx + wy * wy;
          const idx = row + x;
          if (d2 <= r2) {
            terrain[idx] = waterType;
            elevation[idx] = 0;
            trees[idx] = 0;
          } else if (d2 <= rShore2 && terrain[idx] !== waterType && terrain[idx] !== TERRAIN.MOUNTAIN) {
            if (waterType === TERRAIN.SWAMP_WATER) {
              terrain[idx] = TERRAIN.SWAMP_MARSH;
              elevation[idx] = 1;
            } else {
              terrain[idx] = TERRAIN.SHORE;
              elevation[idx] = 1;
            }
            trees[idx] = 0;
          }
        }
      }
    }
  }

  function stampCircularFeature(world, cx, cy, radius, kind) {
    const { width, height, terrain, elevation, trees } = world;
    const r2 = radius * radius;
    const minX = Math.max(0, Math.floor(cx - radius));
    const maxX = Math.min(width - 1, Math.ceil(cx + radius));
    const minY = Math.max(0, Math.floor(cy - radius));
    const maxY = Math.min(height - 1, Math.ceil(cy + radius));

    for (let y = minY; y <= maxY; y++) {
      const dy = y - cy;
      const row = y * width;
      for (let x = minX; x <= maxX; x++) {
        const dx = x - cx;
        const d2 = dx * dx + dy * dy;
        if (d2 > r2) continue;

        const normDist = Math.sqrt(d2) / radius; // 0 at center, 1 at rim
        const idx = row + x;

        if (kind === 'hill') {
          // Concentric circular hill elevation: rim = 3, mid = 4, summit = 5
          let elev = 3;
          if (normDist < 0.36) elev = 5;
          else if (normDist < 0.7) elev = 4;
          terrain[idx] = TERRAIN.HILL;
          if (elev > elevation[idx]) elevation[idx] = elev;
          if (normDist < 0.65) trees[idx] = 0;
        } else if (kind === 'mountain') {
          // Massive impassable circular mountain: rim = 4, mid = 5, peak = 6
          let elev = 4;
          if (normDist < 0.34) elev = 6;
          else if (normDist < 0.68) elev = 5;
          terrain[idx] = TERRAIN.MOUNTAIN;
          if (elev > elevation[idx]) elevation[idx] = elev;
          trees[idx] = 0;
        }
      }
    }

    world.circles.push({
      cx,
      cy,
      r: radius,
      kind,
      peakElevation: kind === 'mountain' ? 6 : 5,
    });
  }

  function generateWorld(config, customSeed, localSlot = 1) {
    const seed = typeof customSeed === 'number' ? customSeed >>> 0 : Math.floor(Math.random() * 0xffffffff);
    const rng = createRng(seed);
    const elevNoise = createNoise2D(seed ^ 0x9e3779b9);
    const detailNoise = createNoise2D(seed ^ 0x85ebca6b);
    const treeNoise = createNoise2D(seed ^ 0xc2b2ae35);

    const { width, height } = getWorldDimensions(config.worldSize);
    const total = width * height;

    const world = {
      seed,
      width,
      height,
      mapType: config.mapType,
      worldSize: config.worldSize,
      terrain: new Uint8Array(total),
      elevation: new Uint8Array(total),
      trees: new Uint8Array(total),
      bushes: new Uint8Array(total),
      explored: new Uint8Array(total),
      goldMines: [],
      goldTileIndex: new Int16Array(total).fill(-1),
      circles: [],
      spawnOrigin: { tx: Math.floor(width * 0.5), ty: Math.floor(height * 0.5) },
      playerSpawns: [],
      config,
    };

    const scale = width / 336; // ~0.71 for Small (240), 1.0 for Medium (336), ~1.31 for Big (440)

    // 1. Base elevation across ALL maps (deeper shade = higher altitude)
    const freq = 0.0135 / Math.max(0.75, scale * 0.9);
    for (let y = 0; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        const n = elevNoise.fbm(x * freq, y * freq, 4);
        // Quantize base terrain elevation into clear readable tiers (1..4)
        let elev = 1;
        if (n > 0.68) elev = 4;
        else if (n > 0.55) elev = 3;
        else if (n > 0.42) elev = 2;
        else elev = 1;

        world.terrain[row + x] = TERRAIN.LAND;
        world.elevation[row + x] = elev;
      }
    }

    // 2. Map-type specific terrain generation
    if (config.mapType === 'hills') {
      // Small and medium size circles representing hills (finer 2x circular resolution + larger world)
      const targetCircles = Math.round(72 * scale * scale);
      const placed = [];
      let attempts = 0;
      while (placed.length < targetCircles && attempts < targetCircles * 14) {
        attempts++;
        const isMedium = rng() < 0.48;
        const r = isMedium
          ? 12.0 + rng() * 8.5 // Medium hill circles
          : 6.0 + rng() * 5.2; // Small hill circles
        const pad = r + 5;
        const cx = pad + rng() * (width - pad * 2);
        const cy = pad + rng() * (height - pad * 2);

        let tooClose = false;
        for (const p of placed) {
          const minDist = (p.r + r) * 0.88 + 4.5;
          if (Math.hypot(p.cx - cx, p.cy - cy) < minDist) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;
        placed.push({ cx, cy, r });
        stampCircularFeature(world, cx, cy, r, 'hill');
      }

      // Scattered woodland groves in valleys
      scatterTrees(world, treeNoise, rng, 0.115, [TERRAIN.LAND]);
    } else if (config.mapType === 'mountain') {
      // Big and huge impassable circular mountains with navigable corridors between them
      const targetMountains = Math.round(18 * scale * scale);
      const placed = [];
      let attempts = 0;
      while (placed.length < targetMountains && attempts < targetMountains * 28) {
        attempts++;
        const isHuge = rng() < 0.45;
        const r = isHuge
          ? (28 + rng() * 14) * Math.min(1.16, Math.max(0.84, scale)) // Huge circles
          : (18 + rng() * 9) * Math.min(1.16, Math.max(0.84, scale)); // Big circles
        const pad = r + 6;
        const cx = pad + rng() * (width - pad * 2);
        const cy = pad + rng() * (height - pad * 2);

        let overlaps = false;
        for (const p of placed) {
          // Leave clear valleys/passes between mountain circles
          const minDist = p.r + r + 12;
          if (Math.hypot(p.cx - cx, p.cy - cy) < minDist) {
            overlaps = true;
            break;
          }
        }
        if (overlaps) continue;
        placed.push({ cx, cy, r });
        stampCircularFeature(world, cx, cy, r, 'mountain');
      }

      scatterTrees(world, treeNoise, rng, 0.14, [TERRAIN.LAND]);
    } else if (config.mapType === 'forest') {
      // Almost the entire map is dense trees (~84% coverage), with small glades
      for (let y = 0; y < height; y++) {
        const row = y * width;
        for (let x = 0; x < width; x++) {
          const idx = row + x;
          const glade = detailNoise.fbm(x * 0.032, y * 0.032, 3);
          if (glade > 0.31) {
            world.terrain[idx] = TERRAIN.FOREST;
            world.trees[idx] = 1 + Math.floor(rng() * 3);
          }
        }
      }
      // Clear a small starting pocket
      const clearX = Math.floor(width * (0.28 + rng() * 0.44));
      const clearY = Math.floor(height * (0.28 + rng() * 0.44));
      clearCircleTrees(world, clearX, clearY, 12.5);
      world.spawnOrigin = { tx: clearX, ty: clearY };
    } else if (config.mapType === 'rivers') {
      // Multiple wide meandering rivers + branching tributaries across the larger map
      const riverCount = width >= 400 ? 5 : width >= 300 ? 4 : 3;
      for (let i = 0; i < riverCount; i++) {
        const vertical = i % 2 === 0;
        const riverWidth = 5.2 + rng() * 3.6;
        if (vertical) {
          const sx = width * (0.14 + (i / Math.max(1, riverCount)) * 0.72) + (rng() - 0.5) * 32;
          const ex = clamp(sx + (rng() - 0.5) * width * 0.32, 24, width - 24);
          carveWindingRiver(world, rng, detailNoise, sx, -8, ex, height + 8, riverWidth, TERRAIN.RIVER);
        } else {
          const sy = height * (0.18 + rng() * 0.64);
          const ey = clamp(sy + (rng() - 0.5) * height * 0.32, 24, height - 24);
          carveWindingRiver(world, rng, detailNoise, -8, sy, width + 8, ey, riverWidth, TERRAIN.RIVER);
        }
      }
      // Tributary streams
      const tribCount = Math.max(3, Math.round(5 * scale));
      for (let t = 0; t < tribCount; t++) {
        const sx = rng() * width;
        const sy = rng() * height;
        const angle = rng() * Math.PI * 2;
        const len = 56 + rng() * 75 * scale;
        carveWindingRiver(
          world,
          rng,
          detailNoise,
          sx,
          sy,
          clamp(sx + Math.cos(angle) * len, 8, width - 8),
          clamp(sy + Math.sin(angle) * len, 8, height - 8),
          3.4 + rng() * 2.0,
          TERRAIN.RIVER
        );
      }

      scatterTrees(world, treeNoise, rng, 0.15, [TERRAIN.LAND]);
    } else if (config.mapType === 'swamps') {
      // Wetland map: many lakes, ponds, sluggish rivers, and marshy boglands
      for (let y = 0; y < height; y++) {
        const row = y * width;
        for (let x = 0; x < width; x++) {
          const idx = row + x;
          const wet = detailNoise.fbm(x * 0.025, y * 0.025, 4);
          if (wet < 0.44) {
            world.terrain[idx] = TERRAIN.SWAMP_WATER;
            world.elevation[idx] = 0;
          } else if (wet < 0.6) {
            world.terrain[idx] = TERRAIN.SWAMP_MARSH;
            world.elevation[idx] = Math.max(1, Math.min(2, world.elevation[idx]));
          }
        }
      }

      // Add explicit lakes and ponds scattered across the map
      const pondCount = Math.round(52 * scale * scale);
      for (let i = 0; i < pondCount; i++) {
        const r = 6.0 + rng() * 11.5;
        const cx = r + 5 + rng() * (width - (r + 5) * 2);
        const cy = r + 5 + rng() * (height - (r + 5) * 2);
        stampSwampPond(world, detailNoise, cx, cy, r);
      }

      // Add sluggish connecting swamp channels/rivers
      const channelCount = Math.max(3, Math.round(5 * scale));
      for (let c = 0; c < channelCount; c++) {
        const horiz = c % 2 === 0;
        if (horiz) {
          carveWindingRiver(
            world,
            rng,
            detailNoise,
            -8,
            height * (0.18 + rng() * 0.64),
            width + 8,
            height * (0.18 + rng() * 0.64),
            3.6 + rng() * 2.2,
            TERRAIN.SWAMP_WATER
          );
        } else {
          carveWindingRiver(
            world,
            rng,
            detailNoise,
            width * (0.18 + rng() * 0.64),
            -8,
            width * (0.18 + rng() * 0.64),
            height + 8,
            3.6 + rng() * 2.2,
            TERRAIN.SWAMP_WATER
          );
        }
      }

      scatterTrees(world, treeNoise, rng, 0.18, [TERRAIN.LAND, TERRAIN.SWAMP_MARSH]);
    } else {
      // 'plains' — normal open grasslands with gentle elevation and healthy tree groves
      scatterTrees(world, treeNoise, rng, 0.095, [TERRAIN.LAND]);
    }

    // 3. Scatter wild berry bush clusters across passable land
    scatterBerryBushes(world, rng, scale);

    // 4. Place well-spaced starting base sites for every player (1..N)
    // Guarantees a clear pad for each Base plus nearby berry bushes & trees
    const playerCount = Math.max(1, (config.players && config.players.length) || config.playerCount || 1);
    world.playerSpawns = generatePlayerSpawns(world, rng, playerCount);
    const localIdx = Math.max(0, Math.min(playerCount - 1, (localSlot || 1) - 1));
    world.spawnOrigin = world.playerSpawns[localIdx] || world.playerSpawns[0];

    // 4b. Scatter 4-tile (2x2) Gold Mountains (500 Gold each) — 1 near each spawn + contested deposits map-wide
    scatterGoldMountains(world, rng, world.playerSpawns);

    // 5. Mark initial explored spawning area around the local player's Base
    const initialVisionRadius = 26;
    world.initialVisionRadius = initialVisionRadius;
    revealCircle(world, world.spawnOrigin.tx, world.spawnOrigin.ty, initialVisionRadius);

    return world;
  }

  function stampSwampPond(world, noise, cx, cy, radius) {
    const { width, height, terrain, elevation, trees } = world;
    const minX = Math.max(0, Math.floor(cx - radius - 3));
    const maxX = Math.min(width - 1, Math.ceil(cx + radius + 3));
    const minY = Math.max(0, Math.floor(cy - radius - 3));
    const maxY = Math.min(height - 1, Math.ceil(cy + radius + 3));

    for (let y = minY; y <= maxY; y++) {
      const dy = y - cy;
      const row = y * width;
      for (let x = minX; x <= maxX; x++) {
        const dx = x - cx;
        const wobble = (noise.sample(x * 0.14, y * 0.14) - 0.5) * 3.2;
        const dist = Math.hypot(dx, dy) + wobble;
        const idx = row + x;
        if (dist <= radius) {
          terrain[idx] = TERRAIN.SWAMP_WATER;
          elevation[idx] = 0;
          trees[idx] = 0;
        } else if (dist <= radius + 2.4 && terrain[idx] !== TERRAIN.SWAMP_WATER) {
          terrain[idx] = TERRAIN.SWAMP_MARSH;
          elevation[idx] = 1;
        }
      }
    }
  }

  function hasTreeNear(world, cx, cy, radius) {
    const { width, height, trees } = world;
    const minX = Math.max(0, Math.floor(cx - radius));
    const maxX = Math.min(width - 1, Math.ceil(cx + radius));
    const minY = Math.max(0, Math.floor(cy - radius));
    const maxY = Math.min(height - 1, Math.ceil(cy + radius));
    const r2 = radius * radius;
    for (let y = minY; y <= maxY; y++) {
      const dy = y - cy;
      const row = y * width;
      for (let x = minX; x <= maxX; x++) {
        const dx = x - cx;
        if (dx * dx + dy * dy <= r2 && trees[row + x] > 0) return true;
      }
    }
    return false;
  }

  function scatterTrees(world, treeNoise, rng, density, allowedTerrains) {
    const { width, height, terrain, trees } = world;
    const allowed = new Set(allowedTerrains);
    const GROUP_SIZE = 10;
    const targetGroups = Math.round(((width * height) * density * 0.42) / GROUP_SIZE);

    let spawnedGroups = 0;
    let attempts = 0;
    const maxAttempts = targetGroups * 8;
    while (spawnedGroups < targetGroups && attempts < maxAttempts) {
      attempts++;
      const cx = 5 + Math.floor(rng() * (width - 10));
      const cy = 5 + Math.floor(rng() * (height - 10));
      if (!allowed.has(terrain[cy * width + cx])) continue;
      // Keep each 10-tree group cleanly separated so they stay distinct groups of 10
      if (hasTreeNear(world, cx, cy, 4.8)) continue;

      let placed = 0;
      for (let tries = 0; tries < 90 && placed < GROUP_SIZE; tries++) {
        const a = rng() * Math.PI * 2;
        const r = Math.sqrt(rng()) * 2.5;
        const tx = clamp(Math.round(cx + Math.cos(a) * r), 3, width - 4);
        const ty = clamp(Math.round(cy + Math.sin(a) * r), 3, height - 4);
        const idx = ty * width + tx;
        if (!allowed.has(terrain[idx]) || trees[idx] > 0) continue;
        trees[idx] = 1 + Math.floor(rng() * 3);
        placed++;
      }
      if (placed > 0) spawnedGroups++;
    }
  }

  function clearCircleTrees(world, cx, cy, radius) {
    const { width, height, terrain, trees } = world;
    const r2 = radius * radius;
    const minX = Math.max(0, Math.floor(cx - radius));
    const maxX = Math.min(width - 1, Math.ceil(cx + radius));
    const minY = Math.max(0, Math.floor(cy - radius));
    const maxY = Math.min(height - 1, Math.ceil(cy + radius));
    for (let y = minY; y <= maxY; y++) {
      const dy = y - cy;
      const row = y * width;
      for (let x = minX; x <= maxX; x++) {
        const dx = x - cx;
        if (dx * dx + dy * dy <= r2) {
          const idx = row + x;
          trees[idx] = 0;
          if (terrain[idx] === TERRAIN.FOREST) {
            terrain[idx] = TERRAIN.LAND;
          }
        }
      }
    }
  }

  function scatterBerryBushes(world, rng, scale) {
    const { width, height, terrain, trees, bushes } = world;
    const clusterCount = Math.round(32 * scale * scale);
    for (let c = 0; c < clusterCount; c++) {
      const cx = Math.floor(14 + rng() * (width - 28));
      const cy = Math.floor(14 + rng() * (height - 28));
      const centerT = terrain[cy * width + cx];
      if (centerT === TERRAIN.MOUNTAIN || centerT === TERRAIN.RIVER || centerT === TERRAIN.SWAMP_WATER) {
        continue;
      }
      const bushCount = 4 + Math.floor(rng() * 4);
      for (let b = 0; b < bushCount; b++) {
        const angle = rng() * Math.PI * 2;
        const dist = rng() * 3.2;
        const bx = clamp(Math.round(cx + Math.cos(angle) * dist), 2, width - 3);
        const by = clamp(Math.round(cy + Math.sin(angle) * dist), 2, height - 3);
        const idx = by * width + bx;
        const t = terrain[idx];
        if (
          t !== TERRAIN.MOUNTAIN &&
          t !== TERRAIN.RIVER &&
          t !== TERRAIN.SWAMP_WATER &&
          trees[idx] === 0
        ) {
          bushes[idx] = 1;
        }
      }
    }
  }

  function isPassableSpawnTile(world, tx, ty) {
    const { width, height, terrain } = world;
    if (tx < 18 || ty < 18 || tx >= width - 18 || ty >= height - 18) return false;
    const t = terrain[ty * width + tx];
    return t === TERRAIN.LAND || t === TERRAIN.FOREST || t === TERRAIN.SHORE || t === TERRAIN.SWAMP_MARSH;
  }

  function prepareBaseSite(world, rng, cx, cy) {
    const { width, height, terrain, elevation, trees, bushes } = world;

    // Flatten a clean passable clearing (radius 6.5) for the Base & starting villagers
    const clearR = 6.5;
    for (let y = Math.max(2, Math.floor(cy - clearR)); y <= Math.min(height - 3, Math.ceil(cy + clearR)); y++) {
      for (let x = Math.max(2, Math.floor(cx - clearR)); x <= Math.min(width - 3, Math.ceil(cx + clearR)); x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d <= clearR) {
          const idx = y * width + x;
          trees[idx] = 0;
          bushes[idx] = 0;
          if (
            terrain[idx] === TERRAIN.MOUNTAIN ||
            terrain[idx] === TERRAIN.RIVER ||
            terrain[idx] === TERRAIN.SWAMP_WATER ||
            terrain[idx] === TERRAIN.FOREST
          ) {
            terrain[idx] = TERRAIN.LAND;
            elevation[idx] = Math.max(1, Math.min(2, elevation[idx] || 1));
          }
        }
      }
    }

    // Guarantee a rich cluster of 8 berry bushes near the Base (radius 8..12)
    const bushAngle = rng() * Math.PI * 2;
    const bushCenterX = clamp(Math.round(cx + Math.cos(bushAngle) * 9.5), 4, width - 5);
    const bushCenterY = clamp(Math.round(cy + Math.sin(bushAngle) * 9.5), 4, height - 5);
    let placedBushes = 0;
    for (let tries = 0; tries < 60 && placedBushes < 8; tries++) {
      const ox = Math.round((rng() - 0.5) * 5);
      const oy = Math.round((rng() - 0.5) * 5);
      const bx = clamp(bushCenterX + ox, 3, width - 4);
      const by = clamp(bushCenterY + oy, 3, height - 4);
      if (Math.hypot(bx - cx, by - cy) < 7) continue;
      const idx = by * width + bx;
      if (bushes[idx] === 1) continue;
      if (terrain[idx] === TERRAIN.MOUNTAIN || terrain[idx] === TERRAIN.RIVER || terrain[idx] === TERRAIN.SWAMP_WATER) {
        terrain[idx] = TERRAIN.LAND;
        elevation[idx] = 1;
      }
      trees[idx] = 0;
      bushes[idx] = 1;
      placedBushes++;
    }

    // Guarantee 6 groups of 10 starting trees (60 trees total) within easy reach of the Base
    const groveOffsets = [
      0.38 * Math.PI,
      0.68 * Math.PI,
      0.98 * Math.PI,
      1.26 * Math.PI,
      1.54 * Math.PI,
      1.78 * Math.PI,
    ];
    groveOffsets.forEach((angleOff, gIdx) => {
      const treeAngle = bushAngle + angleOff + (rng() - 0.5) * 0.14;
      const distFromBase = 9.8 + (gIdx % 2 === 1 ? 3.8 : 0.6) + rng() * 1.8;
      const treeCenterX = clamp(Math.round(cx + Math.cos(treeAngle) * distFromBase), 5, width - 6);
      const treeCenterY = clamp(Math.round(cy + Math.sin(treeAngle) * distFromBase), 5, height - 6);
      const targetTrees = 10;
      let placedTrees = 0;

      for (let tries = 0; tries < 100 && placedTrees < targetTrees; tries++) {
        const a = rng() * Math.PI * 2;
        const r = Math.sqrt(rng()) * 2.6;
        const tx = clamp(Math.round(treeCenterX + Math.cos(a) * r), 3, width - 4);
        const ty = clamp(Math.round(treeCenterY + Math.sin(a) * r), 3, height - 4);
        if (Math.hypot(tx - cx, ty - cy) < 7.2) continue;
        const idx = ty * width + tx;
        if (trees[idx] > 0 || bushes[idx] > 0) continue;
        if (terrain[idx] === TERRAIN.MOUNTAIN || terrain[idx] === TERRAIN.RIVER || terrain[idx] === TERRAIN.SWAMP_WATER) {
          terrain[idx] = TERRAIN.LAND;
          elevation[idx] = 1;
        }
        trees[idx] = 1 + Math.floor(rng() * 3);
        placedTrees++;
      }
    });
  }

  function generatePlayerSpawns(world, rng, playerCount) {
    const { width, height } = world;
    const spawns = [];
    const ringR = Math.min(width, height) * (playerCount >= 9 ? 0.37 : 0.34);
    const minSpacing = Math.min(width, height) * (playerCount >= 9 ? 0.15 : 0.18);
    const baseAngle = rng() * Math.PI * 2;
    const centerX = width * 0.5;
    const centerY = height * 0.5;

    for (let i = 0; i < playerCount; i++) {
      let chosen = null;
      if (playerCount === 1) {
        chosen = findSafeSpawnOrigin(world, rng);
      } else {
        const targetAngle = baseAngle + (i / playerCount) * Math.PI * 2;
        const idealX = clamp(Math.round(centerX + Math.cos(targetAngle) * ringR), 20, width - 21);
        const idealY = clamp(Math.round(centerY + Math.sin(targetAngle) * ringR), 20, height - 21);

        // Search outward from ideal ring position for clean passable land
        for (let r = 0; r <= 36 && !chosen; r += 2) {
          const steps = Math.max(8, r * 3);
          for (let s = 0; s < steps; s++) {
            const a = (s / steps) * Math.PI * 2;
            const tx = clamp(Math.round(idealX + Math.cos(a) * r), 20, width - 21);
            const ty = clamp(Math.round(idealY + Math.sin(a) * r), 20, height - 21);
            if (!isPassableSpawnTile(world, tx, ty)) continue;
            const tooClose = spawns.some((sp) => Math.hypot(sp.tx - tx, sp.ty - ty) < minSpacing);
            if (!tooClose) {
              chosen = { tx, ty };
              break;
            }
          }
        }
        if (!chosen) {
          chosen = { tx: idealX, ty: idealY };
        }
      }

      prepareBaseSite(world, rng, chosen.tx, chosen.ty);
      spawns.push(chosen);
    }

    return spawns;
  }

  function findSafeSpawnOrigin(world, rng) {
    const { width, height, terrain } = world;
    // Prefer passable dry land near center-ish region
    for (let tries = 0; tries < 250; tries++) {
      const tx = Math.floor(width * (0.25 + rng() * 0.5));
      const ty = Math.floor(height * (0.25 + rng() * 0.5));
      const t = terrain[ty * width + tx];
      if (t === TERRAIN.LAND || t === TERRAIN.SHORE || t === TERRAIN.SWAMP_MARSH) {
        return { tx, ty };
      }
    }
    return { tx: Math.floor(width * 0.5), ty: Math.floor(height * 0.5) };
  }

  const GOLD_MOUNTAIN_MAX_GOLD = 500;

  function canStampGoldFootprint(world, tx, ty, forceLand) {
    const { width, height, terrain, goldTileIndex } = world;
    if (tx < 4 || ty < 4 || tx + 1 >= width - 4 || ty + 1 >= height - 4) return false;
    for (let dy = 0; dy < 2; dy++) {
      for (let dx = 0; dx < 2; dx++) {
        const idx = (ty + dy) * width + (tx + dx);
        if (goldTileIndex[idx] >= 0) return false;
        if (!forceLand) {
          const t = terrain[idx];
          if (t === TERRAIN.MOUNTAIN || t === TERRAIN.RIVER || t === TERRAIN.SWAMP_WATER) {
            return false;
          }
        }
      }
    }
    return true;
  }

  function stampGoldMountain(world, tx, ty, customIndex, customRemaining, customMax) {
    const { width, terrain, elevation, trees, bushes, goldMines, goldTileIndex } = world;
    const gmIdx = typeof customIndex === 'number' ? customIndex : goldMines.length;
    const maxGold = typeof customMax === 'number' ? customMax : GOLD_MOUNTAIN_MAX_GOLD;
    const remGold = typeof customRemaining === 'number' ? customRemaining : maxGold;
    const gm = {
      id: `gm${gmIdx + 1}`,
      index: gmIdx,
      tx,
      ty,
      x: tx + 1.0,
      y: ty + 1.0,
      radius: 1.0,
      goldRemaining: remGold,
      maxGold,
    };
    goldMines[gmIdx] = gm;

    for (let dy = 0; dy < 2; dy++) {
      for (let dx = 0; dx < 2; dx++) {
        const idx = (ty + dy) * width + (tx + dx);
        goldTileIndex[idx] = remGold > 0 ? gmIdx : -1;
        trees[idx] = 0;
        bushes[idx] = 0;
        const t = terrain[idx];
        if (t === TERRAIN.MOUNTAIN || t === TERRAIN.RIVER || t === TERRAIN.SWAMP_WATER || t === TERRAIN.FOREST) {
          terrain[idx] = TERRAIN.LAND;
          elevation[idx] = Math.max(1, Math.min(2, elevation[idx] || 1));
        }
      }
    }
    return gm;
  }

  /**
   * Spawns a fresh 4-tile (2x2) 500-Gold Mountain on open passable land whenever
   * an existing Gold Mountain is completely mined out.
   */
  function spawnNewGoldMountain(world, buildings, avoidX, avoidY) {
    if (!world || !world.goldMines || !world.goldTileIndex) return null;
    const { width, height, goldMines } = world;
    const activeMines = goldMines.filter((g) => g && g.goldRemaining > 0);

    for (let attempt = 0; attempt < 220; attempt++) {
      const tx = 6 + Math.floor(Math.random() * (width - 14));
      const ty = 6 + Math.floor(Math.random() * (height - 14));
      const cx = tx + 1.0;
      const cy = ty + 1.0;

      const forceLand = attempt > 170;
      if (!canStampGoldFootprint(world, tx, ty, forceLand)) continue;

      // Never overlap any existing building or relocate destination
      let nearBuilding = false;
      if (buildings) {
        for (let b = 0; b < buildings.length; b++) {
          const bld = buildings[b];
          const minClear = (bld.radius || 1) + (attempt > 140 ? 2.4 : 4.2);
          if (Math.hypot(bld.x - cx, bld.y - cy) < minClear) {
            nearBuilding = true;
            break;
          }
          if (bld.relocateTarget && Math.hypot(bld.relocateTarget.x - cx, bld.relocateTarget.y - cy) < minClear) {
            nearBuilding = true;
            break;
          }
        }
      }
      if (nearBuilding) continue;

      if (typeof avoidX === 'number' && typeof avoidY === 'number' && attempt < 150) {
        if (Math.hypot(avoidX - cx, avoidY - cy) < 10) continue;
      }

      const minMineSpace = attempt < 120 ? 12 : 6;
      if (activeMines.some((g) => Math.hypot(g.x - cx, g.y - cy) < minMineSpace)) continue;

      return stampGoldMountain(world, tx, ty);
    }

    return null;
  }

  function scatterGoldMountains(world, rng, spawns) {
    const { width, height, goldMines } = world;

    // 1. Guarantee 1 nearby 4-tile (2x2) Gold Mountain for every player's starting Base (11..18 tiles away)
    for (const sp of spawns) {
      let placed = false;
      for (let attempt = 0; attempt < 90 && !placed; attempt++) {
        const a = rng() * Math.PI * 2;
        const dist = 11.5 + rng() * 6.5;
        const tx = clamp(Math.round(sp.tx + Math.cos(a) * dist) - 1, 5, width - 7);
        const ty = clamp(Math.round(sp.ty + Math.sin(a) * dist) - 1, 5, height - 7);
        const cx = tx + 1;
        const cy = ty + 1;
        const tooCloseToAnySpawn = spawns.some((s) => Math.hypot(s.tx - cx, s.ty - cy) < 9.5);
        if (tooCloseToAnySpawn) continue;
        const tooCloseToGold = goldMines.some((g) => Math.hypot(g.x - cx, g.y - cy) < 10);
        if (tooCloseToGold) continue;
        if (!canStampGoldFootprint(world, tx, ty, attempt > 60)) continue;
        stampGoldMountain(world, tx, ty);
        placed = true;
      }
      if (!placed) {
        const fx = clamp(sp.tx + 11, 5, width - 7);
        const fy = clamp(sp.ty + 2, 5, height - 7);
        stampGoldMountain(world, fx, fy);
      }
    }

    // 2. Scatter additional contested 4-tile Gold Mountains randomly across the entire map
    const extraCount = width >= 400 ? 16 : width >= 300 ? 10 : 6;
    const minSpacing = width >= 400 ? 18 : 14;
    let added = 0;
    for (let attempt = 0; attempt < extraCount * 60 && added < extraCount; attempt++) {
      const tx = 8 + Math.floor(rng() * (width - 18));
      const ty = 8 + Math.floor(rng() * (height - 18));
      const cx = tx + 1;
      const cy = ty + 1;
      if (!canStampGoldFootprint(world, tx, ty, false)) continue;
      if (spawns.some((s) => Math.hypot(s.tx - cx, s.ty - cy) < 12)) continue;
      if (goldMines.some((g) => Math.hypot(g.x - cx, g.y - cy) < minSpacing)) continue;
      stampGoldMountain(world, tx, ty);
      added++;
    }
  }

  function getGoldMineAtTile(world, tx, ty) {
    if (!world || !world.goldTileIndex || !world.goldMines) return null;
    if (tx < 0 || ty < 0 || tx >= world.width || ty >= world.height) return null;
    const gmIdx = world.goldTileIndex[ty * world.width + tx];
    if (gmIdx < 0) return null;
    const gm = world.goldMines[gmIdx];
    return gm && gm.goldRemaining > 0 ? gm : null;
  }

  /**
   * Descriptive terrain properties for hover inspection & future gameplay mechanics.
   */
  function getTerrainInfo(world, tx, ty) {
    if (tx < 0 || ty < 0 || tx >= world.width || ty >= world.height) return null;
    const idx = ty * world.width + tx;
    const t = world.terrain[idx];
    const elev = world.elevation[idx];
    const hasTree = world.trees[idx] > 0;
    const hasBush = world.bushes[idx] > 0;
    const explored = world.explored[idx] === 1;

    const goldMine = getGoldMineAtTile(world, tx, ty);
    if (goldMine) {
      return {
        label: 'Gold Mountain',
        detail: `${goldMine.goldRemaining} / ${goldMine.maxGold} Gold · 4 tiles · +5 Gold / trip`,
        elevation: elev,
        passable: true,
        moveSpeedMultiplier: 1.0,
        rangeBonus: 0,
        drownRisk: false,
        hasTree: false,
        hasBush: false,
        hasGold: true,
        goldRemaining: goldMine.goldRemaining,
        maxGold: goldMine.maxGold,
        explored,
      };
    }

    if (hasBush) {
      return {
        label: 'Berry Bush',
        detail: '5 Food · 3s to collect',
        elevation: elev,
        passable: true,
        moveSpeedMultiplier: 1.0,
        rangeBonus: 0,
        drownRisk: false,
        hasTree: false,
        hasBush: true,
        explored,
      };
    }

    switch (t) {
      case TERRAIN.HILL:
        return {
          label: 'Hill',
          detail: `Slower movement · +${Math.max(1, elev - 2)} range bonus`,
          elevation: elev,
          passable: true,
          moveSpeedMultiplier: 0.68,
          rangeBonus: Math.max(1, elev - 2),
          drownRisk: false,
          hasTree,
          explored,
        };
      case TERRAIN.MOUNTAIN:
        return {
          label: 'Mountain',
          detail: 'Impassable terrain',
          elevation: elev,
          passable: false,
          moveSpeedMultiplier: 0,
          rangeBonus: 0,
          drownRisk: false,
          hasTree: false,
          explored,
        };
      case TERRAIN.FOREST:
        return {
          label: 'Dense Forest',
          detail: 'Heavy woodland cover',
          elevation: elev,
          passable: !hasTree,
          moveSpeedMultiplier: 0.85,
          rangeBonus: 0,
          drownRisk: false,
          hasTree,
          explored,
        };
      case TERRAIN.RIVER:
        return {
          label: 'River Water',
          detail: 'Slow crossing · Drowning risk',
          elevation: elev,
          passable: true,
          moveSpeedMultiplier: 0.45,
          rangeBonus: 0,
          drownRisk: true,
          hasTree: false,
          explored,
        };
      case TERRAIN.SWAMP_WATER:
        return {
          label: 'Swamp Water',
          detail: 'Slow water crossing',
          elevation: elev,
          passable: true,
          moveSpeedMultiplier: 0.5,
          rangeBonus: 0,
          drownRisk: false,
          hasTree: false,
          explored,
        };
      case TERRAIN.SWAMP_MARSH:
        return {
          label: 'Swamp Marsh',
          detail: 'Boggy ground · Slow movement',
          elevation: elev,
          passable: true,
          moveSpeedMultiplier: 0.72,
          rangeBonus: 0,
          drownRisk: false,
          hasTree,
          explored,
        };
      case TERRAIN.SHORE:
        return {
          label: 'Riverbank',
          detail: 'Shallow shoreline',
          elevation: elev,
          passable: true,
          moveSpeedMultiplier: 0.95,
          rangeBonus: 0,
          drownRisk: false,
          hasTree,
          explored,
        };
      default:
        return {
          label: hasTree ? 'Woodland' : 'Plains',
          detail: 'Normal ground',
          elevation: elev,
          passable: true,
          moveSpeedMultiplier: 1.0,
          rangeBonus: 0,
          drownRisk: false,
          hasTree,
          explored,
        };
    }
  }

  /**
   * Regenerates trees in cohesive groups of 10 on clear passable land
   * without exceeding a sensible tree density cap so the map never clogs up.
   */
  function regenerateTrees(world, buildings, groupCount = 1, outTiles = null) {
    const { width, height, terrain, trees, bushes, mapType } = world;
    const total = width * height;
    const GROUP_SIZE = 10;

    // Count existing trees against a sensible map-specific cap
    let existingTrees = 0;
    for (let i = 0; i < total; i++) {
      if (trees[i] > 0) existingTrees++;
    }
    const maxFraction =
      mapType === 'forest' ? 0.86 : mapType === 'plains' ? 0.14 : 0.19;
    if (existingTrees >= total * maxFraction) {
      return 0;
    }

    let totalAdded = 0;
    for (let g = 0; g < groupCount; g++) {
      if (existingTrees + totalAdded >= total * maxFraction) break;

      // Pick a valid open center for a 10-tree grove
      let cx = -1;
      let cy = -1;
      for (let attempt = 0; attempt < 40; attempt++) {
        const tx = 6 + Math.floor(Math.random() * (width - 12));
        const ty = 6 + Math.floor(Math.random() * (height - 12));
        const idx = ty * width + tx;
        const t = terrain[idx];
        if (t !== TERRAIN.LAND && t !== TERRAIN.SWAMP_MARSH && t !== TERRAIN.FOREST) continue;
        if (trees[idx] > 0 || bushes[idx] > 0) continue;
        if (world.goldTileIndex && world.goldTileIndex[idx] >= 0) continue;
        if (mapType !== 'forest' && hasTreeNear(world, tx, ty, 4.8)) continue;

        let nearBuilding = false;
        if (buildings) {
          for (let b = 0; b < buildings.length; b++) {
            const bld = buildings[b];
            if (Math.hypot(bld.x - (tx + 0.5), bld.y - (ty + 0.5)) < bld.radius + 5.5) {
              nearBuilding = true;
              break;
            }
          }
        }
        if (nearBuilding) continue;

        cx = tx;
        cy = ty;
        break;
      }
      if (cx < 0) continue;

      // Spawn a tight organic group of 10 trees around (cx, cy)
      let placedInGroup = 0;
      for (let tries = 0; tries < 90 && placedInGroup < GROUP_SIZE; tries++) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * 2.8;
        const tx = clamp(Math.round(cx + Math.cos(a) * r), 3, width - 4);
        const ty = clamp(Math.round(cy + Math.sin(a) * r), 3, height - 4);
        const idx = ty * width + tx;
        if (trees[idx] > 0 || bushes[idx] > 0) continue;
        if (world.goldTileIndex && world.goldTileIndex[idx] >= 0) continue;
        const t = terrain[idx];
        if (t !== TERRAIN.LAND && t !== TERRAIN.SWAMP_MARSH && t !== TERRAIN.FOREST) continue;

        let nearBuilding = false;
        if (buildings) {
          for (let b = 0; b < buildings.length; b++) {
            const bld = buildings[b];
            if (Math.hypot(bld.x - (tx + 0.5), bld.y - (ty + 0.5)) < bld.radius + 3.0) {
              nearBuilding = true;
              break;
            }
          }
        }
        if (nearBuilding) continue;

        trees[idx] = 1 + Math.floor(Math.random() * 3);
        if (outTiles) outTiles.push({ tx, ty });
        placedInGroup++;
        totalAdded++;
      }
    }

    return totalAdded;
  }

  return {
    TERRAIN,
    GOLD_MOUNTAIN_MAX_GOLD,
    generateWorld,
    revealCircle,
    regenerateTrees,
    stampGoldMountain,
    spawnNewGoldMountain,
    getGoldMineAtTile,
    getTerrainInfo,
  };
})();
