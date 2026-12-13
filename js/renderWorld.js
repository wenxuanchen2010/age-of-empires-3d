/**
 * Commercial 2.5D Chunked World Renderer & Painter's Algorithm Pipeline
 *
 * - 32x32 Tile Offscreen Terrain Chunk Cache (baked lazily, dirty-invalidated only on tile mutations)
 * - Smooth feathered Fog of War overlay canvas (1 drawImage per frame)
 * - Pre-rendered swaying 2.5D Trees & Berry Bushes
 * - Painter's Algorithm Y-depth sorted Buildings, Animated Units & Death Ghosts
 * - Pooled Particle FX, Weapon Slash Arcs, Parabolic Arrows & Mystic Conversion Beams
 */
window.AOE_RENDER_WORLD = (function () {
  const { TERRAIN } = window.AOE_WORLD_GEN;
  const SIM = window.AOE_GAME_SIM;

  const CHUNK_TILES = 32;
  const _pptParam = parseInt(new URLSearchParams(window.location.search).get('ppt'), 10);
  const CHUNK_PPT = (_pptParam === 32 || _pptParam === 48) ? _pptParam : 16; // URL-selectable for 1080p PPT=32 control test
  const FLORA_PAD_TILES = 1; // 1-tile bleed margin on each side so tall tree canopies never clip

  let cachedWorldRef = null;
  const chunks = new Map();
  const floraChunks = new Map();
  let fogCanvas = null;
  let fogCtx = null;
  let fogImgData = null;
  let fogDirty = true;
  let lastFogRebuildMs = 0;
  const FOG_REBUILD_MS = 120;

  // Reusable Painter's Algorithm sort pool & zero-alloc scratch sets/arrays
  const sortPool = [];
  let sortCount = 0;
  const busyBuildingSet = new Set();
  const squadSelectedSet = new Set();
  const playerBySlotArr = new Array(16);

  // Zero-allocation in-place iterative quicksort + insertion sort on sortPool[0..len-1]
  const qsStack = new Int32Array(128);
  function sortPoolInPlace(arr, len) {
    if (len <= 1) return;
    if (len <= 24) {
      for (let i = 1; i < len; i++) {
        const cur = arr[i];
        const cy = cur.sortY;
        let j = i - 1;
        while (j >= 0 && arr[j].sortY > cy) {
          arr[j + 1] = arr[j];
          j--;
        }
        arr[j + 1] = cur;
      }
      return;
    }
    let sp = 0;
    qsStack[sp++] = 0;
    qsStack[sp++] = len - 1;
    while (sp > 0) {
      const hi = qsStack[--sp];
      const lo = qsStack[--sp];
      if (hi - lo <= 16) {
        for (let i = lo + 1; i <= hi; i++) {
          const cur = arr[i];
          const cy = cur.sortY;
          let j = i - 1;
          while (j >= lo && arr[j].sortY > cy) {
            arr[j + 1] = arr[j];
            j--;
          }
          arr[j + 1] = cur;
        }
        continue;
      }
      const mid = (lo + hi) >> 1;
      const pivot = arr[mid].sortY;
      let i = lo;
      let j = hi;
      while (i <= j) {
        while (arr[i].sortY < pivot) i++;
        while (arr[j].sortY > pivot) j--;
        if (i <= j) {
          const tmp = arr[i];
          arr[i] = arr[j];
          arr[j] = tmp;
          i++;
          j--;
        }
      }
      if (lo < j) {
        qsStack[sp++] = lo;
        qsStack[sp++] = j;
      }
      if (i < hi) {
        qsStack[sp++] = i;
        qsStack[sp++] = hi;
      }
    }
  }

  function pushSortItem(kind, ref, sortY, sx, sy) {
    let item = sortPool[sortCount];
    if (!item) {
      item = { kind: 0, ref: null, sortY: 0, sx: 0, sy: 0 };
      sortPool[sortCount] = item;
    }
    item.kind = kind;
    item.ref = ref;
    item.sortY = sortY;
    item.sx = sx;
    item.sy = sy;
    sortCount++;
  }

  function hash2D(x, y) {
    let n = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
    n = (n ^ (n >> 13)) * 1274126177;
    return ((n ^ (n >> 16)) & 255) / 255;
  }

  // Smooth bilinear value noise for seamless organic meadow mottling (no blocky tile grid!)
  function smoothNoise(x, y) {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2D(x0, y0);
    const b = hash2D(x0 + 1, y0);
    const c = hash2D(x0, y0 + 1);
    const d = hash2D(x0 + 1, y0 + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  function resetForWorld(world) {
    cachedWorldRef = world;
    chunks.clear();
    floraChunks.clear();
    fogDirty = true;
    lastFogRebuildMs = 0;
    if (window.AOE_RENDER_FX) window.AOE_RENDER_FX.clear();
  }

  function markAllChunksDirty() {
    for (const c of chunks.values()) {
      c.dirty = true;
    }
    for (const fc of floraChunks.values()) {
      fc.dirty = true;
    }
    fogDirty = true;
  }

  function markFloraTileDirty(tx, ty) {
    const cx = Math.floor(tx / CHUNK_TILES);
    const cy = Math.floor(ty / CHUNK_TILES);
    const entry = floraChunks.get(`${cx},${cy}`);
    if (entry) entry.dirty = true;
  }

  function markTileDirty(tx, ty) {
    const cx = Math.floor(tx / CHUNK_TILES);
    const cy = Math.floor(ty / CHUNK_TILES);
    const lx = ((tx % CHUNK_TILES) + CHUNK_TILES) % CHUNK_TILES;
    const ly = ((ty % CHUNK_TILES) + CHUNK_TILES) % CHUNK_TILES;

    // Mark flora chunk directly
    const fEntry = floraChunks.get(`${cx},${cy}`);
    if (fEntry) fEntry.dirty = true;

    // Only touch neighbor terrain chunks if on a 1-tile chunk edge (avoids 9x over-invalidation!)
    const minDx = lx === 0 ? -1 : 0;
    const maxDx = lx === CHUNK_TILES - 1 ? 1 : 0;
    const minDy = ly === 0 ? -1 : 0;
    const maxDy = ly === CHUNK_TILES - 1 ? 1 : 0;
    for (let dy = minDy; dy <= maxDy; dy++) {
      for (let dx = minDx; dx <= maxDx; dx++) {
        const entry = chunks.get(`${cx + dx},${cy + dy}`);
        if (entry) entry.dirty = true;
      }
    }
  }

  function markFogDirty() {
    fogDirty = true;
  }

  function getTerrainRgb(SPR, t, elev) {
    const P = SPR.TERRAIN_PALETTES;
    switch (t) {
      case TERRAIN.RIVER:
        return P.river;
      case TERRAIN.SWAMP_WATER:
        return P.swampWater;
      case TERRAIN.SHORE:
        return P.shore;
      case TERRAIN.SWAMP_MARSH:
        return P.marsh[elev] || P.marsh[1];
      case TERRAIN.HILL:
        return P.hill[elev] || P.hill[3];
      case TERRAIN.MOUNTAIN:
        return P.mountain[elev] || P.mountain[5];
      case TERRAIN.FOREST:
      case TERRAIN.LAND:
      default:
        return P.land[elev] || P.land[1];
    }
  }

  function isWaterTerrain(t) {
    return t === TERRAIN.RIVER || t === TERRAIN.SWAMP_WATER;
  }

  function bakeChunk(world, cx, cy, entry, SPR) {
    const { width, height, terrain, elevation } = world;
    const tx0 = cx * CHUNK_TILES;
    const ty0 = cy * CHUNK_TILES;
    const tilesW = Math.min(CHUNK_TILES, width - tx0);
    const tilesH = Math.min(CHUNK_TILES, height - ty0);
    const cw = tilesW * CHUNK_PPT;
    const ch = tilesH * CHUNK_PPT;

    if (!entry.canvas) {
      entry.canvas = document.createElement('canvas');
      entry.ctx = entry.canvas.getContext('2d');
    }
    if (entry.canvas.width !== cw || entry.canvas.height !== ch) {
      entry.canvas.width = cw;
      entry.canvas.height = ch;
    }

    const ctx = entry.ctx;
    const P = SPR.TERRAIN_PALETTES;
    const S = CHUNK_PPT;

    for (let ly = 0; ly < tilesH; ly++) {
      const gy = ty0 + ly;
      const row = gy * width;
      const py = ly * S;

      for (let lx = 0; lx < tilesW; lx++) {
        const gx = tx0 + lx;
        const idx = row + gx;
        const px = lx * S;
        const t = terrain[idx];
        const elev = elevation[idx];
        const h = hash2D(gx, gy);

        let rgb = getTerrainRgb(SPR, t, elev);
        let r = rgb[0];
        let g = rgb[1];
        let b = rgb[2];

        // Shallow water blending near banks
        let nearLand = false;
        if (isWaterTerrain(t)) {
          const nL = gx > 0 && !isWaterTerrain(terrain[idx - 1]);
          const nR = gx + 1 < width && !isWaterTerrain(terrain[idx + 1]);
          const nU = gy > 0 && !isWaterTerrain(terrain[idx - width]);
          const nD = gy + 1 < height && !isWaterTerrain(terrain[idx + width]);
          nearLand = nL || nR || nU || nD;
          if (nearLand) {
            const sh = t === TERRAIN.RIVER ? P.riverShallow : P.swampShallow;
            r = Math.round((r + sh[0] * 2) / 3);
            g = Math.round((g + sh[1] * 2) / 3);
            b = Math.round((b + sh[2] * 2) / 3);
          }
        }

        // Smooth organic low-frequency meadow mottling (eliminates harsh tile checkerboard!)
        const sm = smoothNoise(gx * 0.24, gy * 0.24);
        const jitter = Math.round((sm - 0.5) * (t === TERRAIN.MOUNTAIN ? 18 : 11) + (h - 0.5) * 2.5);
        r = Math.max(0, Math.min(255, r + jitter));
        g = Math.max(0, Math.min(255, g + jitter));
        b = Math.max(0, Math.min(255, b + Math.round(jitter * 0.8)));

        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(px, py, S, S);

        // Delicate organic meadow grass blades & pebble specks (baked once!)
        if (t === TERRAIN.LAND || t === TERRAIN.FOREST || t === TERRAIN.HILL) {
          if (h > 0.82) {
            ctx.fillStyle = 'rgba(255, 250, 220, 0.14)';
            ctx.fillRect(px + (h * 9) % (S - 4), py + ((h * 17) % (S - 5)), 1.5, 4);
            ctx.fillRect(px + (h * 9 + 2.5) % (S - 4), py + ((h * 17 + 1) % (S - 5)), 1.5, 3);
          } else if (h < 0.16) {
            ctx.fillStyle = 'rgba(34, 48, 22, 0.14)';
            ctx.fillRect(px + (h * 31) % (S - 4), py + ((h * 23) % (S - 5)), 1.5, 4);
            ctx.fillRect(px + (h * 31 + 2.5) % (S - 4), py + ((h * 23 + 1) % (S - 5)), 1.5, 3);
          }
        } else if (t === TERRAIN.MOUNTAIN) {
          // Craggy ridge facets & summit snow fleck
          if (elev >= 6 && h > 0.45) {
            ctx.fillStyle = 'rgba(232, 236, 244, 0.36)';
            ctx.beginPath();
            ctx.moveTo(px + S * 0.15, py + S * 0.7);
            ctx.lineTo(px + S * 0.48, py + S * 0.18);
            ctx.lineTo(px + S * 0.82, py + S * 0.72);
            ctx.closePath();
            ctx.fill();
          } else if (h > 0.5) {
            ctx.fillStyle = 'rgba(20, 20, 24, 0.22)';
            ctx.beginPath();
            ctx.moveTo(px + S * 0.5, py + S * 0.15);
            ctx.lineTo(px + S * 0.92, py + S * 0.85);
            ctx.lineTo(px + S * 0.45, py + S * 0.85);
            ctx.closePath();
            ctx.fill();
          }
        } else if (t === TERRAIN.SWAMP_MARSH && h > 0.62) {
          ctx.fillStyle = 'rgba(38, 52, 28, 0.45)';
          ctx.fillRect(px + S * 0.3, py + S * 0.26, 2, S * 0.45);
          ctx.fillRect(px + S * 0.55, py + S * 0.32, 2, S * 0.38);
        }

        // Shoreline foam crest along water-land transitions
        if (nearLand) {
          ctx.fillStyle = t === TERRAIN.RIVER ? 'rgba(225, 244, 255, 0.38)' : 'rgba(185, 210, 192, 0.22)';
          if (gx > 0 && !isWaterTerrain(terrain[idx - 1])) ctx.fillRect(px, py, 3, S);
          if (gx + 1 < width && !isWaterTerrain(terrain[idx + 1])) ctx.fillRect(px + S - 3, py, 3, S);
          if (gy > 0 && !isWaterTerrain(terrain[idx - width])) ctx.fillRect(px, py, S, 3);
          if (gy + 1 < height && !isWaterTerrain(terrain[idx + width])) ctx.fillRect(px, py + S - 3, S, 3);
        }

        // 2.5D Elevation Relief Bevels (Top-Left 45° key light)
        if (elev > 0) {
          const isMtn = t === TERRAIN.MOUNTAIN;
          const darkAlpha = isMtn ? 0.42 : 0.26;
          const litAlpha = isMtn ? 0.22 : 0.14;
          // Drop shadow on East / South edges when dropping to lower elevation
          if (gx + 1 < width && elevation[idx + 1] < elev) {
            ctx.fillStyle = `rgba(18, 22, 12, ${darkAlpha})`;
            ctx.fillRect(px + S - 4, py, 4, S);
          }
          if (gy + 1 < height && elevation[idx + width] < elev) {
            ctx.fillStyle = `rgba(16, 20, 10, ${darkAlpha + 0.06})`;
            ctx.fillRect(px, py + S - 4.5, S, 4.5);
          }
          // Sunlit crest rim on West / North edges when elevated above neighbor
          if (gx > 0 && elevation[idx - 1] < elev) {
            ctx.fillStyle = `rgba(255, 248, 218, ${litAlpha})`;
            ctx.fillRect(px, py, 3, S);
          }
          if (gy > 0 && elevation[idx - width] < elev) {
            ctx.fillStyle = `rgba(255, 248, 218, ${litAlpha + 0.04})`;
            ctx.fillRect(px, py, S, 3);
          }
        }
      }
    }

    entry.dirty = false;
  }

  function bakeFloraChunk(world, cx, cy, entry, SPR) {
    const { width, height, trees, bushes } = world;
    const tx0 = cx * CHUNK_TILES;
    const ty0 = cy * CHUNK_TILES;
    const tilesW = Math.min(CHUNK_TILES, width - tx0);
    const tilesH = Math.min(CHUNK_TILES, height - ty0);

    // Quick scan to skip canvas allocation completely for empty grassland/water chunks
    let hasAny = false;
    for (let ly = 0; ly < tilesH && !hasAny; ly++) {
      const row = (ty0 + ly) * width + tx0;
      for (let lx = 0; lx < tilesW; lx++) {
        if (trees[row + lx] > 0 || bushes[row + lx] > 0) {
          hasAny = true;
          break;
        }
      }
    }
    if (!hasAny) {
      entry.empty = true;
      entry.dirty = false;
      return;
    }

    const S = CHUNK_PPT;
    const padPx = FLORA_PAD_TILES * S;
    const cw = tilesW * S + padPx * 2;
    const ch = tilesH * S + padPx * 2;

    if (!entry.canvas) {
      entry.canvas = document.createElement('canvas');
      entry.ctx = entry.canvas.getContext('2d');
    }
    if (entry.canvas.width !== cw || entry.canvas.height !== ch) {
      entry.canvas.width = cw;
      entry.canvas.height = ch;
    }

    const ctx = entry.ctx;
    ctx.clearRect(0, 0, cw, ch);
    ctx.imageSmoothingEnabled = true;

    const sprScale = S / (SPR.BASE_PPW * SPR.SUPERSAMPLE);
    const bushSpr = SPR.getBushSprite();
    const bushW = bushSpr.canvas.width * sprScale;
    const bushH = bushSpr.canvas.height * sprScale;
    const bushAx = bushSpr.anchorX * sprScale;
    const bushAy = bushSpr.anchorY * sprScale;
    const treeSprs = [SPR.getTreeSprite(0), SPR.getTreeSprite(1), SPR.getTreeSprite(2)];

    for (let ly = 0; ly < tilesH; ly++) {
      const y = ty0 + ly;
      const row = y * width;
      const baseSy = padPx + (ly + 0.58) * S;
      for (let lx = 0; lx < tilesW; lx++) {
        const x = tx0 + lx;
        const idx = row + x;
        if (bushes[idx] > 0) {
          const sx = padPx + (lx + 0.5) * S;
          ctx.drawImage(bushSpr.canvas, sx - bushAx, baseSy - bushAy, bushW, bushH);
          continue;
        }
        const tv = trees[idx];
        if (tv === 0) continue;
        const spr = treeSprs[(tv + x + y) % 3];
        const jx = (((x * 37 + y * 17) & 7) - 3.5) * S * 0.035;
        const jy = (((x * 19 + y * 41) & 7) - 3.5) * S * 0.03;
        const szMult = tv === 3 ? 1.08 : tv === 2 ? 0.96 : 0.85;
        const sc = sprScale * szMult;
        const sx = padPx + (lx + 0.5) * S + jx;
        const sy = baseSy + jy;
        ctx.drawImage(
          spr.canvas,
          sx - spr.anchorX * sc,
          sy - spr.anchorY * sc,
          spr.canvas.width * sc,
          spr.canvas.height * sc
        );
      }
    }

    entry.empty = false;
    entry.dirty = false;
  }

  function syncFogCanvas(world, now) {
    if (!fogDirty && fogCanvas && fogCanvas.width === world.width && fogCanvas.height === world.height) {
      return;
    }
    if (fogCanvas && now - lastFogRebuildMs < FOG_REBUILD_MS && fogCanvas.width === world.width) {
      return;
    }
    fogDirty = false;
    lastFogRebuildMs = now;

    if (!fogCanvas) {
      fogCanvas = document.createElement('canvas');
      fogCtx = fogCanvas.getContext('2d');
    }
    if (fogCanvas.width !== world.width || fogCanvas.height !== world.height) {
      fogCanvas.width = world.width;
      fogCanvas.height = world.height;
      fogImgData = fogCtx.createImageData(world.width, world.height);
    }

    const d = fogImgData.data;
    const exp = world.explored;
    const len = world.width * world.height;
    for (let i = 0; i < len; i++) {
      const p = i << 2;
      if (exp[i] === 0) {
        d[p] = 15;
        d[p + 1] = 13;
        d[p + 2] = 10;
        d[p + 3] = 255;
      } else {
        d[p + 3] = 0;
      }
    }
    fogCtx.putImageData(fogImgData, 0, 0);
  }

  function drawWavingFlag(ctx, fx, fy, colorHex, elapsed, fast, scale) {
    const poleH = 18 * scale;
    const fw = 15 * scale;
    const fh = 8.5 * scale;
    const freq = fast ? 11.5 : 5.2;
    const wave1 = Math.sin(elapsed * freq + fx * 0.08) * 2.4 * scale;
    const wave2 = Math.cos(elapsed * freq * 1.15 + fy * 0.08) * 2.6 * scale;

    ctx.strokeStyle = '#3b2410';
    ctx.lineWidth = Math.max(1.4, 2 * scale);
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx, fy - poleH);
    ctx.stroke();

    ctx.fillStyle = colorHex;
    ctx.strokeStyle = '#191410';
    ctx.lineWidth = Math.max(1, 1.3 * scale);
    ctx.beginPath();
    ctx.moveTo(fx, fy - poleH);
    ctx.quadraticCurveTo(fx + fw * 0.55, fy - poleH + wave1, fx + fw, fy - poleH + fh * 0.3 + wave2);
    ctx.lineTo(fx + fw * 0.78, fy - poleH + fh * 0.52 + wave2 * 0.7);
    ctx.lineTo(fx + fw, fy - poleH + fh * 0.85 + wave2);
    ctx.quadraticCurveTo(fx + fw * 0.5, fy - poleH + fh + wave1 * 0.7, fx, fy - poleH + fh);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gold finial tip
    ctx.fillStyle = '#f2d586';
    ctx.beginPath();
    ctx.arc(fx, fy - poleH - 1.5 * scale, 2 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBuildingEntity(ctx, sim, b, bx, by, tilePx, owner, isSelected, SPR, busyBuildingSet) {
    const colorHex = owner ? owner.color.hex : '#2b6cb0';
    const hpRatio = b.maxHp > 0 ? b.hp / b.maxHp : 1;
    const dmgTier = hpRatio < 0.3 ? 2 : hpRatio < 0.6 ? 1 : 0;
    const isProducing = (b.spawnQueue || 0) > 0 || (busyBuildingSet && busyBuildingSet.has(b.id));
    const scale = tilePx / (SPR.BASE_PPW * SPR.SUPERSAMPLE);
    const half = b.radius * tilePx;

    // 1. Soft Pulsing Ground Selection Ring
    if (isSelected) {
      const pulse = 1 + Math.sin(sim.elapsed * 5.2) * 0.04;
      ctx.save();
      ctx.strokeStyle = '#f2d586';
      ctx.fillStyle = 'rgba(242, 213, 134, 0.14)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(bx, by + half * 0.15, half * 1.24 * pulse, half * 0.76 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 2. Active Production / Repair Ground Halo
    if (b.repairerUnitId && !b.underConstruction) {
      const glow = 0.32 + Math.sin(sim.elapsed * 6.5) * 0.14;
      ctx.save();
      ctx.strokeStyle = `rgba(104, 211, 145, ${glow + 0.35})`;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.ellipse(bx, by + half * 0.12, half * 1.15, half * 0.7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (isProducing && !b.underConstruction) {
      const glow = 0.22 + Math.sin(sim.elapsed * 6.5) * 0.1;
      ctx.save();
      ctx.strokeStyle = `rgba(246, 224, 94, ${glow + 0.35})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(bx, by + half * 0.12, half * 1.12, half * 0.68, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Cached 2.5D Supersampled Building Sprite (or Rising Scaffolding Construction Site)
    const spr = SPR.getBuildingSprite(b.type, colorHex, b.underConstruction ? 0 : dmgTier);
    const dw = spr.canvas.width * scale;
    const dh = spr.canvas.height * scale;
    const drawLeft = bx - spr.anchorX * scale;
    const drawTop = by - spr.anchorY * scale;

    if (b.underConstruction) {
      const dur = b.buildDuration || 10;
      const pct = Math.max(0, Math.min(1, (b.buildProgress || 0) / dur));
      const revealPct = 0.18 + pct * 0.82;

      // Ground blueprint foundation & corner stakes
      ctx.save();
      ctx.fillStyle = 'rgba(139, 105, 58, 0.28)';
      ctx.strokeStyle = '#f2d586';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.fillRect(bx - half, by - half * 0.7, half * 2, half * 1.4);
      ctx.strokeRect(bx - half, by - half * 0.7, half * 2, half * 1.4);
      ctx.restore();

      // Rising clipped 2.5D sprite from bottom up
      ctx.save();
      const clipTop = drawTop + dh * (1 - revealPct);
      ctx.beginPath();
      ctx.rect(drawLeft - 4, clipTop, dw + 8, dh - (clipTop - drawTop) + 4);
      ctx.clip();
      ctx.globalAlpha = 0.48 + pct * 0.52;
      ctx.drawImage(spr.canvas, drawLeft, drawTop, dw, dh);
      ctx.restore();

      // Wooden construction scaffolding cross-beams
      ctx.save();
      ctx.strokeStyle = 'rgba(196, 152, 88, 0.85)';
      ctx.lineWidth = Math.max(1.4, tilePx * 0.065);
      const scTop = by - half * 0.75;
      const scBot = by + half * 0.55;
      ctx.beginPath();
      ctx.moveTo(bx - half * 0.85, scBot);
      ctx.lineTo(bx - half * 0.85, scTop);
      ctx.moveTo(bx + half * 0.85, scBot);
      ctx.lineTo(bx + half * 0.85, scTop);
      ctx.moveTo(bx - half * 0.85, scTop + (scBot - scTop) * 0.35);
      ctx.lineTo(bx + half * 0.85, scTop + (scBot - scTop) * 0.35);
      ctx.moveTo(bx - half * 0.85, scBot);
      ctx.lineTo(bx + half * 0.85, scTop + (scBot - scTop) * 0.35);
      ctx.stroke();
      ctx.restore();

      // Golden construction progress bar
      const bw = Math.max(38, half * 1.7);
      const barY = by + half + tilePx * 0.32;
      ctx.fillStyle = 'rgba(14, 12, 9, 0.9)';
      ctx.fillRect(bx - bw / 2 - 1, barY - 1, bw + 2, 7);
      ctx.fillStyle = b.wasRelocated ? '#63b3ed' : '#f2d586';
      ctx.fillRect(bx - bw / 2, barY, bw * pct, 5);
    } else {
      ctx.drawImage(spr.canvas, drawLeft, drawTop, dw, dh);
    }

    // 4. Live Waving Faction Pennants (accelerate during active training/spawning; hidden during build)
    const flagScale = tilePx / 24;
    if (!b.underConstruction) {
      if (b.type === 'base') {
        drawWavingFlag(ctx, bx, by - tilePx * 2.02, colorHex, sim.elapsed, isProducing, flagScale * 1.15);
      } else if (b.type === 'archer_tower') {
        drawWavingFlag(ctx, bx - tilePx * 0.44, by - tilePx * 2.26, colorHex, sim.elapsed, false, flagScale * 0.85);
      } else if (b.type === 'training_grounds' || b.type === 'cart_grounds' || b.type === 'agoge' || b.type === 'gold_mine') {
        drawWavingFlag(ctx, bx + tilePx * 0.72, by - tilePx * 1.15, colorHex, sim.elapsed, isProducing, flagScale * 0.85);
      }
    }

    // 5. Base Owner Nameplate
    if (b.type === 'base' && owner && tilePx >= 12) {
      ctx.font = `700 ${Math.max(10, Math.round(tilePx * 0.44))}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(12, 10, 8, 0.86)';
      ctx.fillText(owner.name, bx + 1, by + half + tilePx * 0.56);
      ctx.fillStyle = '#f5efe2';
      ctx.fillText(owner.name, bx, by + half + tilePx * 0.52);
    }

    // 6. Base Villager Spawn & Military Building Troop Training Progress Bar
    if (b.type === 'base' && b.spawnQueue > 0) {
      const pct = Math.min(1, (b.spawnTimer || 0) / SIM.BASE_VILLAGER_SPAWN_TIME);
      const bw = Math.max(36, half * 1.4);
      const barY = by + half + tilePx * 0.74;
      ctx.fillStyle = 'rgba(14, 12, 9, 0.85)';
      ctx.fillRect(bx - bw / 2 - 1, barY - 1, bw + 2, 7);
      ctx.fillStyle = '#f2d586';
      ctx.fillRect(bx - bw / 2, barY, bw * pct, 5);
    } else if (!b.underConstruction && busyBuildingSet && busyBuildingSet.has(b.id)) {
      const trainee = sim.units.find((u) => u && u.hp > 0 && u.state === 'training' && u.targetBuildingId === b.id && u.trainDuration > 0);
      if (trainee) {
        const pct = Math.min(1, (trainee.trainTimer || 0) / trainee.trainDuration);
        const bw = Math.max(36, half * 1.65);
        const barY = by + half + tilePx * 0.35;
        ctx.fillStyle = 'rgba(14, 12, 9, 0.88)';
        ctx.fillRect(bx - bw / 2 - 1, barY - 1, bw + 2, 7);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(bx - bw / 2, barY, bw * pct, 5);
      }
    }

    // 7. Building HP Bar when damaged
    if (b.hp < b.maxHp) {
      const pct = Math.max(0, b.hp / b.maxHp);
      const bw = Math.max(32, half * 1.65);
      const topOffset =
        b.type === 'base'
          ? tilePx * 2.55
          : b.type === 'archer_tower' || b.type === 'mosque'
          ? tilePx * 2.65
          : tilePx * 1.95;
      const barY = by - topOffset;
      ctx.fillStyle = 'rgba(14, 12, 9, 0.88)';
      ctx.fillRect(bx - bw / 2 - 1, barY - 1, bw + 2, 7);
      ctx.fillStyle = pct > 0.55 ? '#48bb78' : pct > 0.28 ? '#ecc94b' : '#e53e3e';
      ctx.fillRect(bx - bw / 2, barY, bw * pct, 5);
    }
  }

  function drawUnitEntity(ctx, sim, u, vx, vy, tilePx, owner, isSelected, mySlot, SPR) {
    const colorHex = owner ? owner.color.hex : '#2b6cb0';
    const isLarge = u.type === 'elephant_rider' || u.type === 'chariot';
    const isMounted = u.type === 'cavalry' || u.type === 'knight' || (u.type === 'archer' && u.isMountedArcher);
    const scale = tilePx / (SPR.BASE_PPW * SPR.SUPERSAMPLE);
    const ringRx = tilePx * (isLarge ? 0.78 : isMounted ? 0.56 : 0.4);
    const ringRy = ringRx * 0.52;

    // 1. Soft Pulsing Golden Selection Ring & Greece Phalanx Aura (base faction ring is baked in sprite!)
    if (isSelected || (u.type === 'spartan' && u.phalanxActive)) {
      ctx.save();
      if (isSelected) {
        const pulse = 1 + Math.sin(sim.elapsed * 6.4) * 0.06;
        ctx.strokeStyle = '#f2d586';
        ctx.fillStyle = 'rgba(242, 213, 134, 0.18)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(vx, vy + tilePx * 0.14, ringRx * 1.32 * pulse, ringRy * 1.32 * pulse, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      if (u.type === 'spartan' && u.phalanxActive) {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(vx, vy + tilePx * 0.14, ringRx * 1.18, ringRy * 1.18, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Hit Flash Micro-Shake + Cached Articulated Sprite
    let shakeX = 0;
    let shakeY = 0;
    if (u.hitFlashTimer > 0) {
      shakeX = Math.sin(sim.elapsed * 95 + u.x * 13) * 2.1;
      shakeY = Math.cos(sim.elapsed * 82 + u.y * 11) * 1.2;
    }

    const visualKey = SPR.getUnitVisualKey(u);
    const poseKey = SPR.getUnitPoseKey(u, sim.elapsed);
    const spr = SPR.getUnitSprite(visualKey, colorHex, u.facing || 1, poseKey, false);
    const dw = spr.canvas.width * scale;
    const dh = spr.canvas.height * scale;
    const drawX = vx + shakeX - spr.anchorX * scale;
    const drawY = vy + shakeY - spr.anchorY * scale;

    ctx.drawImage(spr.canvas, drawX, drawY, dw, dh);

    // 5. Crisp Luminous White-Gold Hit Flash Silhouette Overlay
    if (u.hitFlashTimer > 0) {
      const flashSpr = SPR.getUnitSprite(visualKey, colorHex, u.facing || 1, poseKey, true);
      ctx.save();
      ctx.globalAlpha = Math.min(0.88, (u.hitFlashTimer / 0.14) * 0.88);
      ctx.drawImage(flashSpr.canvas, drawX, drawY, dw, dh);
      ctx.restore();
    }

    // 6. Villager & Miner Carry Bundle (wood log, red berries, or gleaming gold nugget sack)
    if ((u.type === 'villager' || u.type === 'miner') && u.carrying) {
      const cx = vx + (u.facing || 1) * tilePx * 0.36;
      const cy = vy - tilePx * 0.25;
      if (u.carrying.type === 'wood') {
        ctx.fillStyle = '#9c6b3e';
        ctx.strokeStyle = '#f2d586';
        ctx.lineWidth = 1.2;
        ctx.fillRect(cx - tilePx * 0.22, cy - tilePx * 0.13, tilePx * 0.44, tilePx * 0.26);
        ctx.strokeRect(cx - tilePx * 0.22, cy - tilePx * 0.13, tilePx * 0.44, tilePx * 0.26);
      } else if (u.carrying.type === 'gold') {
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#713f12';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx, cy - tilePx * 0.21);
        ctx.lineTo(cx + tilePx * 0.2, cy - tilePx * 0.02);
        ctx.lineTo(cx + tilePx * 0.1, cy + tilePx * 0.18);
        ctx.lineTo(cx - tilePx * 0.16, cy + tilePx * 0.14);
        ctx.lineTo(cx - tilePx * 0.19, cy - tilePx * 0.06);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(cx - tilePx * 0.04, cy - tilePx * 0.06, tilePx * 0.06, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#fecaca';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx, cy, tilePx * 0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // 7. Gathering / Mining Gold / Farming / Training Progress Bar
    let progressPct = null;
    let progressColor = '#e5b869';
    if (u.state === 'gathering') {
      progressPct = Math.min(1, u.gatherTimer / SIM.GATHER_DURATION);
      progressColor = u.assignedTask === 'chop' ? '#e5b869' : '#f27272';
    } else if (u.state === 'mining_gold') {
      progressPct = Math.min(1, u.gatherTimer / SIM.GOLD_MINE_DURATION);
      progressColor = '#facc15';
    } else if (u.state === 'training' && u.trainDuration > 0) {
      progressPct = Math.min(1, u.trainTimer / u.trainDuration);
      progressColor = '#63b3ed';
    } else if (u.state === 'working_farm') {
      progressPct = Math.min(1, u.workTimer / SIM.FARM_CYCLE_SECONDS);
      progressColor = '#f28b82';
    }

    const headOffset = tilePx * (isLarge ? 1.48 : isMounted ? 1.24 : 0.96);
    if (progressPct !== null) {
      const bw = Math.max(24, tilePx * 1.1);
      const by = vy - headOffset - 4;
      ctx.fillStyle = 'rgba(14, 12, 9, 0.85)';
      ctx.fillRect(vx - bw / 2 - 1, by - 1, bw + 2, 6);
      ctx.fillStyle = progressColor;
      ctx.fillRect(vx - bw / 2, by, bw * progressPct, 4);
    }

    // 8. Crisp Unit HP Bar (shown when damaged or selected)
    if (u.hp < u.maxHp || isSelected) {
      const pct = Math.max(0, Math.min(1, u.hp / u.maxHp));
      const bw = Math.max(22, tilePx * (isLarge ? 1.45 : isMounted ? 1.15 : 0.95));
      const by = vy - headOffset - (progressPct !== null ? 11 : 4);
      ctx.fillStyle = 'rgba(14, 12, 9, 0.88)';
      ctx.fillRect(vx - bw / 2 - 1, by - 1, bw + 2, 6);
      ctx.fillStyle = u.undead ? '#34d399' : pct > 0.5 ? '#48bb78' : pct > 0.25 ? '#ecc94b' : '#e53e3e';
      ctx.fillRect(vx - bw / 2, by, bw * pct, 4);
    }

    // 9. Squad Hotkey Badge
    if (u.ownerSlot === mySlot) {
      const sqNum = SIM.getUnitSquadNumber(sim, u.id);
      if (sqNum !== null) {
        const keyLabel = sqNum === 10 ? '0' : String(sqNum);
        ctx.font = '700 9px Inter, sans-serif';
        ctx.textAlign = 'center';
        const bx = vx + Math.max(9, tilePx * 0.48);
        const by = vy - Math.max(10, tilePx * 0.62);
        ctx.fillStyle = 'rgba(18, 15, 11, 0.92)';
        ctx.strokeStyle = '#f2d586';
        ctx.lineWidth = 1;
        ctx.fillRect(bx - 6, by - 6, 12, 12);
        ctx.strokeRect(bx - 6, by - 6, 12, 12);
        ctx.fillStyle = '#f2d586';
        ctx.fillText(keyLabel, bx, by + 3);
      }
    }

    // 10. Paused Villager Pill
    if (u.paused) {
      const pLabel = window.AOE_I18N ? window.AOE_I18N.t('paused_upper') : 'PAUSED';
      ctx.font = '700 10px Inter, sans-serif';
      ctx.textAlign = 'center';
      const pillW = Math.max(48, ctx.measureText(pLabel).width + 12);
      const pillY = vy - headOffset - 22;
      ctx.fillStyle = 'rgba(20, 17, 12, 0.92)';
      ctx.strokeStyle = '#f2d586';
      ctx.lineWidth = 1;
      ctx.fillRect(vx - pillW / 2, pillY, pillW, 14);
      ctx.strokeRect(vx - pillW / 2, pillY, pillW, 14);
      ctx.fillStyle = '#f2d586';
      ctx.fillText(pLabel, vx, pillY + 10.5);
    }

    // 11. Idle Villager / Miner Exclamation Mark (!) — highlights own idle workers with no task
    if (
      (u.type === 'villager' || u.type === 'miner') &&
      u.ownerSlot === mySlot &&
      u.hp > 0 &&
      !u.paused &&
      !u.undead &&
      u.state === 'idle' &&
      !u.assignedTask &&
      !u.buildTargetId
    ) {
      const hasHpBar = u.hp < u.maxHp || isSelected;
      const bob = Math.sin(sim.elapsed * 4.6 + u.x * 1.7 + u.y * 1.3) * 2.1;
      const r = Math.max(6.5, Math.min(10, tilePx * 0.34));
      const cy = vy - headOffset - (hasHpBar ? 15 : 8) - r * 0.5 + bob;
      ctx.save();
      ctx.fillStyle = 'rgba(20, 15, 10, 0.9)';
      ctx.strokeStyle = '#f6e05e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(vx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = `800 ${Math.max(10, Math.round(r * 1.45))}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fde047';
      ctx.fillText('!', vx, cy + 0.5);
      ctx.restore();
    }
  }

  function drawWorld(params) {
    const {
      ctx,
      world,
      sim,
      camera,
      tilePx,
      viewW,
      viewH,
      fogEnabled,
      mySlot,
      placingBuildingType,
      hoverWorld,
      isBoxSelecting,
      boxStartScreen,
      boxCurScreen,
      worldCanvas,
    } = params;

    const SPR = window.AOE_RENDER_SPRITES;
    const FX = window.AOE_RENDER_FX;
    if (!world || !sim || !SPR) return;

    if (cachedWorldRef !== world) {
      resetForWorld(world);
    }

    // Consume dirty tile markers emitted by gameSim (terrain vs flora-only invalidation!)
    if (sim.allChunksDirty) {
      sim.allChunksDirty = false;
      markAllChunksDirty();
    }
    if (sim.dirtyTiles && sim.dirtyTiles.length > 0) {
      for (let i = 0; i < sim.dirtyTiles.length; i++) {
        const dt = sim.dirtyTiles[i];
        markTileDirty(dt.tx, dt.ty);
      }
      sim.dirtyTiles.length = 0;
    }
    if (sim.dirtyFloraTiles && sim.dirtyFloraTiles.length > 0) {
      for (let i = 0; i < sim.dirtyFloraTiles.length; i++) {
        const dt = sim.dirtyFloraTiles[i];
        markFloraTileDirty(dt.tx, dt.ty);
      }
      sim.dirtyFloraTiles.length = 0;
    }

    const { width, height, terrain, trees, bushes, explored } = world;
    const halfW = viewW * 0.5;
    const halfH = viewH * 0.5;
    const originX = halfW - camera.x * tilePx;
    const originY = halfH - camera.y * tilePx;

    ctx.fillStyle = '#0e0c09';
    ctx.fillRect(0, 0, viewW, viewH);

    const startX = Math.max(0, Math.floor(camera.x - halfW / tilePx) - 2);
    const endX = Math.min(width - 1, Math.ceil(camera.x + halfW / tilePx) + 2);
    const startY = Math.max(0, Math.floor(camera.y - halfH / tilePx) - 2);
    const endY = Math.min(height - 1, Math.ceil(camera.y + halfH / tilePx) + 2);

    // -----------------------------------------------------------------------
    // PASS 1: 32x32 OFFSCREEN TERRAIN CHUNKS (~4 drawImage calls total!)
    // -----------------------------------------------------------------------
    const _prof = window.AOE_PASS_PROF || null;
    const _tP1 = _prof ? performance.now() : 0;
    const cMinX = Math.max(0, Math.floor(startX / CHUNK_TILES));
    const cMaxX = Math.min(Math.floor((width - 1) / CHUNK_TILES), Math.floor(endX / CHUNK_TILES));
    const cMinY = Math.max(0, Math.floor(startY / CHUNK_TILES));
    const cMaxY = Math.min(Math.floor((height - 1) / CHUNK_TILES), Math.floor(endY / CHUNK_TILES));

    ctx.imageSmoothingEnabled = true;
    for (let cy = cMinY; cy <= cMaxY; cy++) {
      const ty0 = cy * CHUNK_TILES;
      const tilesH = Math.min(CHUNK_TILES, height - ty0);
      const dy = originY + ty0 * tilePx;
      const dh = tilesH * tilePx + 0.5;

      for (let cx = cMinX; cx <= cMaxX; cx++) {
        const key = `${cx},${cy}`;
        let entry = chunks.get(key);
        if (!entry) {
          entry = { canvas: null, ctx: null, dirty: true };
          chunks.set(key, entry);
        }
        if (entry.dirty) {
          bakeChunk(world, cx, cy, entry, SPR);
        }
        const tx0 = cx * CHUNK_TILES;
        const tilesW = Math.min(CHUNK_TILES, width - tx0);
        const dx = originX + tx0 * tilePx;
        const dw = tilesW * tilePx + 0.5;
        ctx.drawImage(entry.canvas, dx, dy, dw, dh);
      }
    }

    // Subtle animated water shimmer glints (sparse, zero allocation)
    const tWave = sim.elapsed * 2.2;
    ctx.fillStyle = 'rgba(220, 242, 255, 0.22)';
    for (let y = startY; y <= endY; y += 2) {
      const row = y * width;
      const sy = originY + (y + 0.48) * tilePx;
      for (let x = startX; x <= endX; x += 2) {
        const idx = row + x;
        if (fogEnabled && explored[idx] === 0) continue;
        const t = terrain[idx];
        if ((t === TERRAIN.RIVER || t === TERRAIN.SWAMP_WATER) && (x * 7 + y * 13) % 5 === 0) {
          const sx = originX + (x + 0.2) * tilePx + Math.sin(tWave + x * 0.9 + y * 0.5) * tilePx * 0.14;
          ctx.fillRect(sx, sy, tilePx * 0.45, Math.max(1.5, tilePx * 0.07));
        }
      }
    }

    // -----------------------------------------------------------------------
    // PASS 2: 32x32 OFFSCREEN FLORA CHUNKS (collapses 2,400+ tree draws into ~4-6 chunk blits!)
    // -----------------------------------------------------------------------
    const _tP2 = _prof ? performance.now() : 0;
    if (_prof) _prof.terrainMs = _tP2 - _tP1;
    let _floraDraws = 0;
    const sprScale = tilePx / (SPR.BASE_PPW * SPR.SUPERSAMPLE);
    const windTime = sim.elapsed * 1.65;
    const padWorld = FLORA_PAD_TILES * tilePx;

    for (let cy = cMinY; cy <= cMaxY; cy++) {
      const ty0 = cy * CHUNK_TILES;
      const tilesH = Math.min(CHUNK_TILES, height - ty0);
      const dy = originY + ty0 * tilePx - padWorld;
      const dh = tilesH * tilePx + padWorld * 2;

      for (let cx = cMinX; cx <= cMaxX; cx++) {
        const key = `${cx},${cy}`;
        let fEntry = floraChunks.get(key);
        if (!fEntry) {
          fEntry = { canvas: null, ctx: null, dirty: true, empty: true };
          floraChunks.set(key, fEntry);
        }
        if (fEntry.dirty) {
          bakeFloraChunk(world, cx, cy, fEntry, SPR);
        }
        if (fEntry.empty || !fEntry.canvas) continue;

        const tx0 = cx * CHUNK_TILES;
        const tilesW = Math.min(CHUNK_TILES, width - tx0);
        const sway = Math.sin(windTime + cx * 1.15 + cy * 0.73) * tilePx * 0.025;
        const dx = originX + tx0 * tilePx - padWorld + sway;
        const dw = tilesW * tilePx + padWorld * 2;
        ctx.drawImage(fEntry.canvas, dx, dy, dw, dh);
        if (_prof) _floraDraws++;
      }
    }

    // -----------------------------------------------------------------------
    // PASS 3: BUILDING PLACEMENT & RELOCATE GHOST PREVIEW (ON GROUND PLANE)
    // -----------------------------------------------------------------------
    // Draw dashed relocate vectors for any player buildings currently being moved
    for (let i = 0; i < sim.buildings.length; i++) {
      const b = sim.buildings[i];
      if (!b.relocating || !b.relocateTarget || b.ownerSlot !== mySlot) continue;
      const sx1 = originX + b.x * tilePx;
      const sy1 = originY + b.y * tilePx;
      const sx2 = originX + b.relocateTarget.x * tilePx;
      const sy2 = originY + b.relocateTarget.y * tilePx;
      const halfB = b.radius * tilePx;
      ctx.save();
      ctx.strokeStyle = 'rgba(144, 205, 244, 0.85)';
      ctx.fillStyle = 'rgba(99, 179, 237, 0.22)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(sx1, sy1);
      ctx.lineTo(sx2, sy2);
      ctx.stroke();
      ctx.fillRect(sx2 - halfB, sy2 - halfB, halfB * 2, halfB * 2);
      ctx.strokeRect(sx2 - halfB, sy2 - halfB, halfB * 2, halfB * 2);
      ctx.restore();
    }

    const relocatingId = params.relocatingBuildingId || null;
    if (placingBuildingType && hoverWorld && hoverWorld.valid) {
      const def = SIM.getBuildingDef(placingBuildingType);
      if (def) {
        const snapped = SIM.snapBuildingPos(placingBuildingType, hoverWorld.x, hoverWorld.y);
        const check = relocatingId
          ? SIM.canPlaceBuilding(sim, mySlot, placingBuildingType, snapped.x, snapped.y, {
              ignoreBuildingId: relocatingId,
              skipCostCheck: true,
              skipVillagerCheck: true,
            })
          : SIM.canPlaceBuilding(sim, mySlot, placingBuildingType, snapped.x, snapped.y);
        const gx = originX + snapped.x * tilePx;
        const gy = originY + snapped.y * tilePx;
        const half = def.radius * tilePx;

        ctx.save();
        if (placingBuildingType === 'archer_tower') {
          const previewRange = (def.range || 5.0) * tilePx;
          ctx.strokeStyle = 'rgba(242, 213, 134, 0.55)';
          ctx.fillStyle = 'rgba(242, 213, 134, 0.08)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.arc(gx, gy, previewRange, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = check.ok ? 'rgba(72, 187, 120, 0.30)' : 'rgba(229, 62, 62, 0.34)';
        ctx.strokeStyle = check.ok ? '#68d391' : '#fc8181';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.fillRect(gx - half, gy - half, half * 2, half * 2);
        ctx.strokeRect(gx - half, gy - half, half * 2, half * 2);

        // Semi-transparent 2.5D ghost silhouette of the building being placed!
        const me = SIM.getPlayerBySlot(sim, mySlot);
        const gSpr = SPR.getBuildingSprite(placingBuildingType, me ? me.color.hex : '#2b6cb0', 0);
        ctx.globalAlpha = check.ok ? 0.65 : 0.38;
        ctx.drawImage(
          gSpr.canvas,
          gx - gSpr.anchorX * sprScale,
          gy - gSpr.anchorY * sprScale,
          gSpr.canvas.width * sprScale,
          gSpr.canvas.height * sprScale
        );
        ctx.globalAlpha = 1;

        if (!check.ok && check.reason) {
          ctx.setLineDash([]);
          ctx.font = '700 11px Inter, sans-serif';
          ctx.textAlign = 'center';
          const tw = ctx.measureText(check.reason).width + 12;
          ctx.fillStyle = 'rgba(20, 12, 12, 0.88)';
          ctx.fillRect(gx - tw / 2, gy + half + 6, tw, 18);
          ctx.fillStyle = '#feb2b2';
          ctx.fillText(check.reason, gx, gy + half + 18.5);
        }
        ctx.restore();
      }
    }

    // -----------------------------------------------------------------------
    // PASS 4: PAINTER'S ALGORITHM Y-SORTED BUILDINGS, UNITS & DEATH GHOSTS
    // -----------------------------------------------------------------------
    const _tP4 = _prof ? performance.now() : 0;
    if (_prof) {
      _prof.floraMs = _tP4 - _tP2;
      _prof.floraDraws = _floraDraws;
    }
    sortCount = 0;
    busyBuildingSet.clear();

    // Collect visible units & note busy training stations
    const units = sim.units;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.state === 'training' && u.targetBuildingId) {
        busyBuildingSet.add(u.targetBuildingId);
      }
      const gx = Math.min(width - 1, Math.max(0, Math.floor(u.x)));
      const gy = Math.min(height - 1, Math.max(0, Math.floor(u.y)));
      if (fogEnabled && explored[gy * width + gx] === 0) continue;

      const sx = originX + u.x * tilePx;
      const sy = originY + u.y * tilePx;
      if (sx + 68 < 0 || sx - 68 > viewW || sy + 68 < 0 || sy - 68 > viewH) continue;
      pushSortItem(1, u, u.y, sx, sy);
    }

    // Collect visible buildings
    const buildings = sim.buildings;
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      const gx = Math.min(width - 1, Math.max(0, Math.floor(b.x)));
      const gy = Math.min(height - 1, Math.max(0, Math.floor(b.y)));
      if (fogEnabled && explored[gy * width + gx] === 0) continue;

      const sx = originX + b.x * tilePx;
      const sy = originY + b.y * tilePx;
      const pad = b.radius * tilePx + tilePx * 2.5;
      if (sx + pad < 0 || sx - pad > viewW || sy + pad < 0 || sy - pad > viewH) continue;
      pushSortItem(0, b, b.y + b.radius * 0.35, sx, sy);
    }

    // Collect visible 4-tile Gold Mountains (kind = 3)
    const goldMines = world.goldMines || [];
    for (let i = 0; i < goldMines.length; i++) {
      const gm = goldMines[i];
      if (!gm || gm.goldRemaining <= 0) continue;
      const gx = Math.min(width - 1, Math.max(0, gm.tx));
      const gy = Math.min(height - 1, Math.max(0, gm.ty));
      if (fogEnabled && explored[gy * width + gx] === 0) continue;
      const sx = originX + gm.x * tilePx;
      const sy = originY + gm.y * tilePx;
      const pad = tilePx * 2.2;
      if (sx + pad < 0 || sx - pad > viewW || sy + pad < 0 || sy - pad > viewH) continue;
      pushSortItem(3, gm, gm.y + 0.3, sx, sy);
    }

    // Collect active death ghosts
    if (FX) {
      const deaths = FX.getActiveDeaths();
      for (let i = 0; i < deaths.length; i++) {
        const d = deaths[i];
        if (!d.active) continue;
        const sx = originX + d.x * tilePx;
        const sy = originY + d.y * tilePx;
        if (sx + 50 < 0 || sx - 50 > viewW || sy + 50 < 0 || sy - 50 > viewH) continue;
        pushSortItem(2, d, d.y - 0.1, sx, sy);
      }
    }

    // Zero-allocation in-place sort directly on sortPool[0..sortCount-1]
    sortPoolInPlace(sortPool, sortCount);

    let hasSquadSel = false;
    if (sim.selectedSquadUnitIds && sim.selectedSquadUnitIds.length > 0) {
      squadSelectedSet.clear();
      for (let i = 0; i < sim.selectedSquadUnitIds.length; i++) {
        squadSelectedSet.add(sim.selectedSquadUnitIds[i]);
      }
      hasSquadSel = true;
    }

    // Zero-allocation O(1) indexed player lookup by slot
    for (let i = 0; i < sim.players.length; i++) {
      const p = sim.players[i];
      playerBySlotArr[p.slot] = p;
    }

    for (let i = 0; i < sortCount; i++) {
      const it = sortPool[i];
      if (it.kind === 0) {
        const b = it.ref;
        drawBuildingEntity(
          ctx,
          sim,
          b,
          it.sx,
          it.sy,
          tilePx,
          playerBySlotArr[b.ownerSlot],
          sim.selectedBuildingId === b.id,
          SPR,
          busyBuildingSet
        );
      } else if (it.kind === 1) {
        const u = it.ref;
        const isSel = sim.selectedUnitId === u.id || (hasSquadSel && squadSelectedSet.has(u.id));
        drawUnitEntity(ctx, sim, u, it.sx, it.sy, tilePx, playerBySlotArr[u.ownerSlot], isSel, mySlot, SPR);
      } else if (it.kind === 2 && FX) {
        FX.drawDeathGhost(ctx, it.ref, it.sx, it.sy, tilePx, SPR);
      } else if (it.kind === 3) {
        const gm = it.ref;
        const pct = gm.maxGold > 0 ? gm.goldRemaining / gm.maxGold : 0;
        const tier = pct > 0.66 ? 2 : pct > 0.33 ? 1 : 0;
        const gSpr = SPR.getGoldMountainSprite(tier);
        const dw = gSpr.canvas.width * sprScale;
        const dh = gSpr.canvas.height * sprScale;
        ctx.drawImage(gSpr.canvas, it.sx - gSpr.anchorX * sprScale, it.sy - gSpr.anchorY * sprScale, dw, dh);
        // Subtle animated golden shimmer sparkle
        const spark = Math.sin(sim.elapsed * 3.8 + gm.index * 2.1);
        if (spark > 0.55) {
          const spA = (spark - 0.55) / 0.45;
          const spX = it.sx + Math.cos(gm.index * 3.1) * tilePx * 0.28;
          const spY = it.sy - tilePx * 0.38;
          const spR = Math.max(2, tilePx * 0.14);
          ctx.save();
          ctx.globalAlpha = spA * 0.9;
          ctx.strokeStyle = '#fef9c3';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(spX - spR, spY);
          ctx.lineTo(spX + spR, spY);
          ctx.moveTo(spX, spY - spR);
          ctx.lineTo(spX, spY + spR);
          ctx.stroke();
          ctx.restore();
        }
        // Remaining gold bar when partially mined
        if (gm.goldRemaining < gm.maxGold) {
          const bw = Math.max(30, tilePx * 1.45);
          const barY = it.sy - tilePx * 1.18;
          ctx.fillStyle = 'rgba(14, 12, 9, 0.88)';
          ctx.fillRect(it.sx - bw / 2 - 1, barY - 1, bw + 2, 6);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(it.sx - bw / 2, barY, bw * Math.max(0, Math.min(1, pct)), 4);
        }
      }
    }

    // -----------------------------------------------------------------------
    // PASS 5: PARABOLIC PROJECTILES & POOLED COMBAT/SMOKE/FIRE FX
    // -----------------------------------------------------------------------
    const _tP5 = _prof ? performance.now() : 0;
    if (_prof) {
      _prof.sortDrawMs = _tP5 - _tP4;
      _prof.entityDraws = sortCount;
    }
    if (FX) {
      FX.drawProjectiles(ctx, sim, camera.x, camera.y, halfW, halfH, tilePx);
      FX.drawOverlayFx(ctx, camera.x, camera.y, halfW, halfH, tilePx);
    }

    // -----------------------------------------------------------------------
    // PASS 6: SMOOTH FEATHERED FOG OF WAR SHROUD (viewport-clipped sub-rect blit!)
    // -----------------------------------------------------------------------
    const _tP6 = _prof ? performance.now() : 0;
    if (_prof) _prof.fxDrawMs = _tP6 - _tP5;
    if (fogEnabled) {
      syncFogCanvas(world, performance.now());
      if (fogCanvas) {
        const sw = Math.max(1, endX - startX + 1);
        const sh = Math.max(1, endY - startY + 1);
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(
          fogCanvas,
          startX,
          startY,
          sw,
          sh,
          originX + startX * tilePx,
          originY + startY * tilePx,
          sw * tilePx,
          sh * tilePx
        );
        ctx.restore();
      }
    }

    // -----------------------------------------------------------------------
    // PASS 7: FLOATING STATUS TEXTS, WORLD BORDER & BOX SELECTION MARQUEE
    // -----------------------------------------------------------------------
    if (_prof) _prof.fogMs = performance.now() - _tP6;
    for (let i = 0; i < sim.floatingTexts.length; i++) {
      const ft = sim.floatingTexts[i];
      const fgx = Math.min(width - 1, Math.max(0, Math.floor(ft.x)));
      const fgy = Math.min(height - 1, Math.max(0, Math.floor(ft.y)));
      if (fogEnabled && explored[fgy * width + fgx] === 0) continue;

      const progress = ft.age / ft.duration;
      const fx = originX + ft.x * tilePx;
      const fy = originY + ft.y * tilePx - progress * 28;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - progress);
      ctx.font = '700 13px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(12, 10, 8, 0.85)';
      ctx.fillText(ft.text, fx + 1, fy + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, fx, fy);
      ctx.restore();
    }

    ctx.strokeStyle = 'rgba(201, 162, 75, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(originX, originY, width * tilePx, height * tilePx);

    if (isBoxSelecting && worldCanvas) {
      const rect = worldCanvas.getBoundingClientRect();
      const x1 = boxStartScreen.x - rect.left;
      const y1 = boxStartScreen.y - rect.top;
      const x2 = boxCurScreen.x - rect.left;
      const y2 = boxCurScreen.y - rect.top;
      const left = Math.min(x1, x2);
      const top = Math.min(y1, y2);
      const w = Math.abs(x2 - x1);
      const h = Math.abs(y2 - y1);
      ctx.save();
      ctx.fillStyle = 'rgba(242, 213, 134, 0.16)';
      ctx.strokeStyle = '#f2d586';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 3]);
      ctx.fillRect(left, top, w, h);
      ctx.strokeRect(left, top, w, h);
      ctx.restore();
    }
  }

  return {
    resetForWorld,
    markAllChunksDirty,
    markTileDirty,
    markFloraTileDirty,
    markFogDirty,
    drawWorld,
  };
})();
