/**
 * 2.5D Offscreen Supersampled Sprite Atlas & Unified 4-Layer Palette
 *
 * Lighting Convention:
 *   - Primary key light from top-left 45° (sunlit left/top bevels, warm highlights)
 *   - Cool ambient shade on right/south-east faces + soft angled ground cast shadows
 *   - 4-Layer Visual Hierarchy:
 *       L1: Desaturated natural terrain palette (low chroma)
 *       L2: Mid-value multi-layered foliage & elevation relief
 *       L3: High-silhouette 2.5D buildings with distinct roof/spire/arch geometry
 *       L4: High-contrast articulated units, gleaming weapons & faction heraldry
 */
window.AOE_RENDER_SPRITES = (function () {
  // 2x supersampled sprite pixel scale (logical px per world tile at reference 24px/tile)
  const BASE_PPW = 24;
  const SUPERSAMPLE = 2;
  const S = BASE_PPW * SUPERSAMPLE; // 48 canvas pixels per world tile

  // --- Layer 1: Desaturated Natural Terrain Palette (deeper shade = higher altitude) ---
  const TERRAIN_PALETTES = {
    land: {
      1: [176, 184, 138],
      2: [158, 170, 124],
      3: [132, 148, 100],
      4: [106, 122, 80],
      5: [84, 100, 62],
      6: [64, 78, 48],
    },
    hill: {
      3: [122, 134, 86],
      4: [98, 110, 68],
      5: [76, 88, 54],
      6: [58, 69, 42],
    },
    mountain: {
      4: [116, 112, 106],
      5: [88, 86, 84],
      6: [64, 65, 68],
    },
    marsh: {
      1: [116, 124, 92],
      2: [96, 105, 76],
      3: [78, 88, 62],
    },
    river: [48, 104, 146],
    riverShallow: [78, 134, 166],
    swampWater: [54, 86, 82],
    swampShallow: [74, 104, 94],
    shore: [188, 173, 136],
    fog: [15, 13, 10],
  };

  // --- Color Utilities ---
  function hexToRgb(hex) {
    const clean = (hex || '#2b6cb0').replace('#', '');
    const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function shadeHex(hex, factor) {
    const [r, g, b] = hexToRgb(hex);
    const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
    if (factor >= 1) {
      const t = Math.min(1, factor - 1);
      return `rgb(${clamp(r + (255 - r) * t)},${clamp(g + (255 - g) * t)},${clamp(b + (255 - b) * t)})`;
    }
    return `rgb(${clamp(r * factor)},${clamp(g * factor)},${clamp(b * factor)})`;
  }

  function rgbaHex(hex, a) {
    const [r, g, b] = hexToRgb(hex);
    return `rgba(${r},${g},${b},${a})`;
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  // --- Shared 2.5D Drawing Primitives ---
  function drawCastShadow(ctx, cx, cy, rx, ry, rot = 0.22) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = 'rgba(14, 12, 8, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawIsoBox(ctx, x, y, w, h, roofH, cTop, cLeft, cRight, stroke = '#1c1814') {
    // Ground footprint bottom-center is (x + w/2, y + h); roof extrudes up by roofH
    const topY = y - roofH;
    // Front/south wall (left sunlit half, right shaded half)
    ctx.fillStyle = cLeft;
    ctx.fillRect(x, topY + h * 0.48, w * 0.54, roofH + h * 0.52);
    ctx.fillStyle = cRight;
    ctx.fillRect(x + w * 0.52, topY + h * 0.48, w * 0.48, roofH + h * 0.52);
    // Top face
    ctx.fillStyle = cTop;
    ctx.fillRect(x, topY, w, h * 0.54);
    // Crisp top-left sun rim
    ctx.strokeStyle = 'rgba(255,248,225,0.42)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + 1, topY + h * 0.5);
    ctx.lineTo(x + 1, topY + 1);
    ctx.lineTo(x + w - 1, topY + 1);
    ctx.stroke();
    // Outer ink contour
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.1;
    ctx.strokeRect(x, topY, w, roofH + h);
  }

  function drawDamageOverlay(ctx, cx, cy, w, h, dmgTier) {
    if (dmgTier <= 0) return;
    ctx.save();
    // Dark scorch vignette
    const grad = ctx.createRadialGradient(cx, cy - h * 0.1, w * 0.08, cx, cy, w * 0.56);
    grad.addColorStop(0, dmgTier >= 2 ? 'rgba(20, 12, 8, 0.52)' : 'rgba(24, 18, 12, 0.28)');
    grad.addColorStop(1, 'rgba(20, 12, 8, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - w * 0.6, cy - h * 0.65, w * 1.2, h * 1.25);

    // Jagged structural cracks
    ctx.strokeStyle = '#140f0c';
    ctx.lineWidth = dmgTier >= 2 ? 2.8 : 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.22, cy - h * 0.24);
    ctx.lineTo(cx - w * 0.08, cy - h * 0.04);
    ctx.lineTo(cx - w * 0.15, cy + h * 0.14);
    ctx.moveTo(cx + w * 0.18, cy - h * 0.16);
    ctx.lineTo(cx + w * 0.06, cy + h * 0.02);
    ctx.lineTo(cx + w * 0.14, cy + h * 0.2);
    ctx.stroke();

    if (dmgTier >= 2) {
      // Glowing molten ember fissure lines
      ctx.strokeStyle = '#ff7b29';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.14, cy - h * 0.08);
      ctx.lineTo(cx - w * 0.08, cy - h * 0.02);
      ctx.lineTo(cx - w * 0.12, cy + h * 0.08);
      ctx.moveTo(cx + w * 0.11, cy - h * 0.02);
      ctx.lineTo(cx + w * 0.07, cy + h * 0.09);
      ctx.stroke();
    }
    ctx.restore();
  }

  // =========================================================================
  // LAYER 2: PRE-RENDERED 2.5D FOLIAGE (TREES & BERRY BUSHES)
  // =========================================================================
  const floraCache = new Map();

  function getTreeSprite(variant) {
    const key = `tree_${variant % 3}`;
    if (floraCache.has(key)) return floraCache.get(key);

    const wTiles = 1.9;
    const hTiles = 2.25;
    const canvas = makeCanvas(wTiles * S, hTiles * S);
    const ctx = canvas.getContext('2d');
    const ax = canvas.width * 0.5;
    const ay = canvas.height * 0.78;
    const r = S * 0.44;

    // Ground cast shadow (down-right)
    drawCastShadow(ctx, ax + S * 0.22, ay + S * 0.08, r * 1.12, r * 0.56, 0.18);

    // Tapered gnarled trunk with bark highlight
    ctx.fillStyle = '#4e331e';
    ctx.strokeStyle = '#24150a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ax - r * 0.22, ay + r * 0.12);
    ctx.lineTo(ax - r * 0.13, ay - r * 0.72);
    ctx.lineTo(ax + r * 0.14, ay - r * 0.72);
    ctx.lineTo(ax + r * 0.25, ay + r * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#755033';
    ctx.fillRect(ax - r * 0.12, ay - r * 0.65, r * 0.11, r * 0.68);

    if (variant % 3 === 1) {
      // Conifer / Pine (tiered triangular silhouette)
      const tiers = [
        { y: ay - r * 0.55, w: r * 1.05, h: r * 0.92, dark: '#1e3c23', mid: '#2c5430', lit: '#497a46' },
        { y: ay - r * 1.08, w: r * 0.84, h: r * 0.86, dark: '#214426', mid: '#346338', lit: '#568d50' },
        { y: ay - r * 1.56, w: r * 0.60, h: r * 0.78, dark: '#284f2c', mid: '#3d7441', lit: '#6ca45c' },
      ];
      for (const t of tiers) {
        ctx.beginPath();
        ctx.moveTo(ax, t.y - t.h);
        ctx.lineTo(ax + t.w, t.y);
        ctx.lineTo(ax - t.w, t.y);
        ctx.closePath();
        ctx.fillStyle = t.dark;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(ax, t.y - t.h);
        ctx.lineTo(ax + t.w * 0.24, t.y);
        ctx.lineTo(ax - t.w, t.y);
        ctx.closePath();
        ctx.fillStyle = t.mid;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(ax, t.y - t.h);
        ctx.lineTo(ax - t.w * 0.16, t.y - t.h * 0.15);
        ctx.lineTo(ax - t.w * 0.84, t.y - t.h * 0.08);
        ctx.closePath();
        ctx.fillStyle = t.lit;
        ctx.fill();

        ctx.strokeStyle = '#152817';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(ax, t.y - t.h);
        ctx.lineTo(ax + t.w, t.y);
        ctx.lineTo(ax - t.w, t.y);
        ctx.closePath();
        ctx.stroke();
      }
    } else {
      // Broadleaf Oak / Cypress layered canopy clusters
      const shift = variant % 3 === 2 ? 0.1 : -0.06;
      const lobes = [
        { ox: r * 0.45, oy: -r * 0.82, rad: r * 0.62, c: '#213f22' },
        { ox: -r * 0.46, oy: -r * 0.78, rad: r * 0.60, c: '#294e29' },
        { ox: shift * r, oy: -r * 1.12, rad: r * 0.78, c: '#336131' },
        { ox: -r * 0.34, oy: -r * 1.24, rad: r * 0.56, c: '#487d3e' },
        { ox: r * 0.26, oy: -r * 1.28, rad: r * 0.50, c: '#3b6d36' },
        { ox: -r * 0.24, oy: -r * 1.46, rad: r * 0.42, c: '#669b4e' },
      ];
      // Outer dark silhouette rim first
      ctx.fillStyle = '#142615';
      for (const l of lobes) {
        ctx.beginPath();
        ctx.arc(ax + l.ox, ay + l.oy, l.rad + 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const l of lobes) {
        ctx.fillStyle = l.c;
        ctx.beginPath();
        ctx.arc(ax + l.ox, ay + l.oy, l.rad, 0, Math.PI * 2);
        ctx.fill();
      }
      // Sunlit leaf dapple dots on top-left
      ctx.fillStyle = '#89bb64';
      ctx.beginPath();
      ctx.arc(ax - r * 0.34, ay - r * 1.54, r * 0.16, 0, Math.PI * 2);
      ctx.arc(ax - r * 0.08, ay - r * 1.66, r * 0.13, 0, Math.PI * 2);
      ctx.arc(ax - r * 0.55, ay - r * 1.24, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }

    const spr = { canvas, anchorX: ax, anchorY: ay, wTiles, hTiles };
    floraCache.set(key, spr);
    return spr;
  }

  function getBushSprite() {
    if (floraCache.has('bush')) return floraCache.get('bush');
    const wTiles = 1.45;
    const hTiles = 1.35;
    const canvas = makeCanvas(wTiles * S, hTiles * S);
    const ctx = canvas.getContext('2d');
    const ax = canvas.width * 0.5;
    const ay = canvas.height * 0.68;
    const r = S * 0.38;

    drawCastShadow(ctx, ax + S * 0.1, ay + S * 0.08, r * 1.15, r * 0.62, 0.12);

    const clumps = [
      { ox: -r * 0.44, oy: 0, rad: r * 0.56, c: '#29512b' },
      { ox: r * 0.44, oy: r * 0.04, rad: r * 0.54, c: '#1f4122' },
      { ox: 0, oy: -r * 0.24, rad: r * 0.66, c: '#356936' },
      { ox: -r * 0.2, oy: -r * 0.36, rad: r * 0.42, c: '#518c47' },
    ];
    ctx.fillStyle = '#142916';
    for (const cl of clumps) {
      ctx.beginPath();
      ctx.arc(ax + cl.ox, ay + cl.oy, cl.rad + 2, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const cl of clumps) {
      ctx.fillStyle = cl.c;
      ctx.beginPath();
      ctx.arc(ax + cl.ox, ay + cl.oy, cl.rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Vibrant crimson-ruby berry clusters with tiny specular dots
    const berries = [
      [-0.45, -0.18], [-0.15, -0.45], [0.22, -0.35],
      [0.48, -0.05], [-0.26, 0.12], [0.10, 0.05], [-0.02, -0.16],
    ];
    for (const [bx, by] of berries) {
      const px = ax + bx * r;
      const py = ay + by * r;
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.arc(px, py, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(px - 0.8, py - 0.8, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fecaca';
      ctx.beginPath();
      ctx.arc(px - 2, py - 2, r * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }

    const spr = { canvas, anchorX: ax, anchorY: ay, wTiles, hTiles };
    floraCache.set('bush', spr);
    return spr;
  }

  function getGoldMountainSprite(tier = 2) {
    const t = Math.max(0, Math.min(2, tier | 0));
    const key = `gold_mtn_${t}`;
    if (floraCache.has(key)) return floraCache.get(key);
    const wTiles = 2.65;
    const hTiles = 2.45;
    const canvas = makeCanvas(wTiles * S, hTiles * S);
    const ctx = canvas.getContext('2d');
    const ax = canvas.width * 0.5;
    const ay = canvas.height * 0.66;
    const u = S;
    const ink = '#1a140b';
    const scaleH = t === 2 ? 1.0 : t === 1 ? 0.78 : 0.56;

    // Soft 45-deg cast ground shadow
    drawCastShadow(ctx, ax + u * 0.22, ay + u * 0.16, u * 1.12, u * 0.62, 0.12);

    // Base granite & warm ochre rocky apron
    ctx.fillStyle = '#5e5343';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(ax, ay + u * 0.14, u * 1.02, u * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Layered jagged golden-quartz peaks (shrinks smoothly as gold is mined)
    const drawPeak = (ox, oy, pw, ph, litCol, shadeCol) => {
      const px = ax + ox * u;
      const py = ay + oy * u;
      const w = pw * u;
      const h = ph * u * scaleH;
      // Full silhouette
      ctx.beginPath();
      ctx.moveTo(px - w * 0.52, py + h * 0.12);
      ctx.lineTo(px - w * 0.26, py - h * 0.66);
      ctx.lineTo(px, py - h);
      ctx.lineTo(px + w * 0.34, py - h * 0.56);
      ctx.lineTo(px + w * 0.54, py + h * 0.14);
      ctx.closePath();
      ctx.fillStyle = shadeCol;
      ctx.fill();
      // Top-left sunlit golden facet
      ctx.beginPath();
      ctx.moveTo(px - w * 0.52, py + h * 0.12);
      ctx.lineTo(px - w * 0.26, py - h * 0.66);
      ctx.lineTo(px, py - h);
      ctx.lineTo(px + w * 0.04, py + h * 0.14);
      ctx.closePath();
      ctx.fillStyle = litCol;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(px - w * 0.52, py + h * 0.12);
      ctx.lineTo(px - w * 0.26, py - h * 0.66);
      ctx.lineTo(px, py - h);
      ctx.lineTo(px + w * 0.34, py - h * 0.56);
      ctx.lineTo(px + w * 0.54, py + h * 0.14);
      ctx.closePath();
      ctx.stroke();
    };

    // Back-left & back-right golden crags
    drawPeak(-0.46, -0.02, 0.88, 0.96, '#d99b1e', '#8c5a12');
    drawPeak(0.44, 0.02, 0.9, 0.88, '#c98a18', '#784c0e');
    // Main gleaming central Gold Peak
    drawPeak(0.0, 0.14, 1.18, 1.24, '#f6c844', '#b47815');

    // Bright exposed gold ore veins & chunky golden nuggets embedded in the rock
    const nuggets =
      t === 2
        ? [
            [-0.42, -0.18, 10], [-0.12, -0.52, 11], [0.18, -0.26, 10],
            [-0.64, 0.16, 9], [0.56, 0.14, 9], [0.02, 0.12, 12], [-0.28, 0.24, 9], [0.32, 0.28, 8],
          ]
        : t === 1
        ? [
            [-0.36, -0.12, 9], [0.05, -0.34, 10], [0.34, 0.08, 9], [-0.24, 0.22, 9], [0.16, 0.26, 8],
          ]
        : [
            [-0.22, 0.02, 8], [0.14, -0.08, 8], [0.0, 0.22, 8],
          ];

    for (const [nx, ny, nr] of nuggets) {
      const gx = ax + nx * u;
      const gy = ay + ny * u * scaleH + (1 - scaleH) * u * 0.1;
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#713f12';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(gx, gy - nr);
      ctx.lineTo(gx + nr * 0.9, gy - nr * 0.1);
      ctx.lineTo(gx + nr * 0.35, gy + nr * 0.78);
      ctx.lineTo(gx - nr * 0.78, gy + nr * 0.45);
      ctx.lineTo(gx - nr * 0.85, gy - nr * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // White-gold specular highlight facet
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(gx - nr * 0.22, gy - nr * 0.25, nr * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }

    const spr = { canvas, anchorX: ax, anchorY: ay, wTiles, hTiles };
    floraCache.set(key, spr);
    return spr;
  }

  // =========================================================================
  // LAYER 3: 12 DISTINCT 2.5D BUILDINGS (OFFSCREEN SUPERSAMPLED CACHE)
  // =========================================================================
  const buildingCache = new Map();

  function getBuildingSprite(type, colorHex, dmgTier = 0) {
    const tier = dmgTier >= 2 ? 2 : dmgTier === 1 ? 1 : 0;
    const key = `${type}|${colorHex}|${tier}`;
    if (buildingCache.has(key)) return buildingCache.get(key);

    // Canvas size in world tiles (tall buildings get generous upward headroom!)
    const isBase = type === 'base';
    const isWall = type === 'wall';
    const isTall =
      type === 'archer_tower' ||
      type === 'mosque' ||
      type === 'elephant_training' ||
      type === 'mine' ||
      type === 'farm';
    const wTiles = isBase ? 5.6 : isWall ? 2.2 : 4.1;
    const hTiles = isBase ? 5.6 : isWall ? 2.6 : isTall ? 4.8 : 4.2;

    const canvas = makeCanvas(wTiles * S, hTiles * S);
    const ctx = canvas.getContext('2d');
    const ax = canvas.width * 0.5;
    const ay = canvas.height * (isBase ? 0.62 : isWall ? 0.66 : isTall ? 0.72 : 0.68);
    const u = S; // 1 world tile = 48px in sprite space

    const team = colorHex || '#2b6cb0';
    const teamLight = shadeHex(team, 1.32);
    const teamDark = shadeHex(team, 0.64);
    const ink = '#191410';

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    switch (type) {
      case 'base': {
        // MEDIEVAL STONE KEEP & COURTYARD FORTRESS (3x3 footprint + 4 turrets + pitched keep)
        drawCastShadow(ctx, ax + u * 0.42, ay + u * 0.28, u * 1.92, u * 1.32, 0.14);

        // Stone courtyard plinth
        const bw = u * 3.1;
        const bh = u * 2.15;
        ctx.fillStyle = '#8b7e6b';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(ax - bw / 2, ay - bh * 0.45, bw, bh, 8);
        ctx.fill();
        ctx.stroke();

        // Warm cobblestone paving inside courtyard
        ctx.fillStyle = '#c4b69a';
        ctx.fillRect(ax - bw * 0.44, ay - bh * 0.36, bw * 0.88, bh * 0.8);

        // South curtain wall with arched dark portcullis gate
        drawIsoBox(ctx, ax - bw * 0.48, ay + bh * 0.18, bw * 0.96, u * 0.45, u * 0.42, '#d5c8b0', '#b8aa90', '#8d806b', ink);
        ctx.fillStyle = '#241a12';
        ctx.beginPath();
        ctx.arc(ax, ay + bh * 0.44, u * 0.36, Math.PI, 0);
        ctx.lineTo(ax + u * 0.36, ay + bh * 0.54);
        ctx.lineTo(ax - u * 0.36, ay + bh * 0.54);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#604e38';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Central Towering Stone Donjon Keep
        const kw = u * 1.75;
        const kh = u * 1.1;
        drawIsoBox(ctx, ax - kw / 2, ay - u * 0.18, kw, kh, u * 0.92, '#dfd4be', '#ccc0a6', '#9a8e76', ink);

        // Steep 4-sided hipped royal team-colored slate roof
        ctx.beginPath();
        ctx.moveTo(ax - kw * 0.58, ay - u * 1.06);
        ctx.lineTo(ax, ay - u * 1.98);
        ctx.lineTo(ax + kw * 0.58, ay - u * 1.06);
        ctx.closePath();
        ctx.fillStyle = team;
        ctx.fill();
        // Left sunlit roof slope
        ctx.beginPath();
        ctx.moveTo(ax - kw * 0.58, ay - u * 1.06);
        ctx.lineTo(ax, ay - u * 1.98);
        ctx.lineTo(ax + kw * 0.04, ay - u * 1.06);
        ctx.closePath();
        ctx.fillStyle = teamLight;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(ax - kw * 0.58, ay - u * 1.06);
        ctx.lineTo(ax, ay - u * 1.98);
        ctx.lineTo(ax + kw * 0.58, ay - u * 1.06);
        ctx.closePath();
        ctx.stroke();

        // Gold finial spire on keep
        ctx.fillStyle = '#f2d586';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ax, ay - u * 2.02, u * 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 4 Corner Cylindrical Watch Turrets with conical roofs
        const corners = [
          [-bw * 0.45, -bh * 0.34],
          [bw * 0.45, -bh * 0.34],
          [-bw * 0.45, bh * 0.34],
          [bw * 0.45, bh * 0.34],
        ];
        for (const [cx, cy] of corners) {
          const tx = ax + cx;
          const ty = ay + cy;
          const tw = u * 0.56;
          drawIsoBox(ctx, tx - tw / 2, ty - u * 0.12, tw, u * 0.42, u * 0.62, '#e2d7c2', '#c8bba0', '#8f826b', ink);
          ctx.beginPath();
          ctx.moveTo(tx - tw * 0.66, ty - u * 0.72);
          ctx.lineTo(tx, ty - u * 1.28);
          ctx.lineTo(tx + tw * 0.66, ty - u * 0.72);
          ctx.closePath();
          ctx.fillStyle = cx < 0 ? teamLight : teamDark;
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2.2;
          ctx.stroke();
        }

        // Warm lit keep windows
        ctx.fillStyle = '#fbd38d';
        ctx.fillRect(ax - u * 0.36, ay - u * 0.72, u * 0.2, u * 0.28);
        ctx.fillRect(ax + u * 0.16, ay - u * 0.72, u * 0.2, u * 0.28);
        break;
      }

      case 'hut': {
        // CONICAL THATCHED COTTAGE (dramatic steep pointed cone roof + round wattle wall + glowing door)
        drawCastShadow(ctx, ax + u * 0.28, ay + u * 0.2, u * 1.06, u * 0.64, 0.15);

        // Round mud-plaster cottage drum base
        ctx.fillStyle = '#d9c6a3';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(ax, ay + u * 0.32, u * 0.78, u * 0.44, 0, 0, Math.PI);
        ctx.lineTo(ax - u * 0.78, ay - u * 0.22);
        ctx.lineTo(ax + u * 0.78, ay - u * 0.22);
        ctx.closePath();
        ctx.fill();
        // Right wall shade
        ctx.fillStyle = 'rgba(52, 38, 22, 0.26)';
        ctx.fillRect(ax + u * 0.05, ay - u * 0.22, u * 0.73, u * 0.85);
        ctx.stroke();

        // Warm glowing arched doorway
        ctx.fillStyle = '#3d2110';
        ctx.beginPath();
        ctx.arc(ax - u * 0.08, ay + u * 0.32, u * 0.22, Math.PI, 0);
        ctx.lineTo(ax + u * 0.14, ay + u * 0.68);
        ctx.lineTo(ax - u * 0.3, ay + u * 0.68);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f6ad55';
        ctx.fillRect(ax - u * 0.22, ay + u * 0.28, u * 0.28, u * 0.34);

        // Steep tall conical thatched roof with flared eaves
        ctx.beginPath();
        ctx.moveTo(ax - u * 1.05, ay - u * 0.14);
        ctx.quadraticCurveTo(ax - u * 0.35, ay - u * 0.95, ax, ay - u * 1.62);
        ctx.quadraticCurveTo(ax + u * 0.35, ay - u * 0.95, ax + u * 1.05, ay - u * 0.14);
        ctx.quadraticCurveTo(ax, ay + u * 0.24, ax - u * 1.05, ay - u * 0.14);
        ctx.closePath();
        ctx.fillStyle = '#c69345';
        ctx.fill();

        // Sunlit left thatch highlight
        ctx.beginPath();
        ctx.moveTo(ax - u * 1.02, ay - u * 0.15);
        ctx.quadraticCurveTo(ax - u * 0.35, ay - u * 0.95, ax, ay - u * 1.62);
        ctx.lineTo(ax - u * 0.04, ay + u * 0.04);
        ctx.closePath();
        ctx.fillStyle = '#e2b663';
        ctx.fill();

        // Thatch reed texture ribs
        ctx.strokeStyle = 'rgba(92, 58, 22, 0.45)';
        ctx.lineWidth = 1.6;
        for (let i = -3; i <= 3; i++) {
          ctx.beginPath();
          ctx.moveTo(ax, ay - u * 1.54);
          ctx.lineTo(ax + i * u * 0.28, ay - u * 0.04 + Math.abs(i) * 1.5);
          ctx.stroke();
        }

        // Outer roof ink contour
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(ax - u * 1.05, ay - u * 0.14);
        ctx.quadraticCurveTo(ax - u * 0.35, ay - u * 0.95, ax, ay - u * 1.62);
        ctx.quadraticCurveTo(ax + u * 0.35, ay - u * 0.95, ax + u * 1.05, ay - u * 0.14);
        ctx.quadraticCurveTo(ax, ay + u * 0.24, ax - u * 1.05, ay - u * 0.14);
        ctx.closePath();
        ctx.stroke();

        // Team colored roof cap / collar
        ctx.fillStyle = team;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ax - u * 0.34, ay - u * 1.08);
        ctx.lineTo(ax, ay - u * 1.68);
        ctx.lineTo(ax + u * 0.34, ay - u * 1.08);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'farm': {
        // TERRACED WHEAT FIELD + ASYMMETRIC CORNER WINDMILL WITH X-SAILS (Unmistakable silhouette!)
        drawCastShadow(ctx, ax + u * 0.2, ay + u * 0.2, u * 1.32, u * 0.72, 0.08);

        // Tilted diamond/trapezoid plowed farmland plot
        ctx.fillStyle = '#6c4928';
        ctx.strokeStyle = '#3b2512';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(ax - u * 1.15, ay + u * 0.06);
        ctx.lineTo(ax + u * 0.12, ay - u * 0.56);
        ctx.lineTo(ax + u * 1.24, ay + u * 0.02);
        ctx.lineTo(ax - u * 0.05, ay + u * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Golden swaying wheat rows
        for (let r = 0; r < 5; r++) {
          const t = (r + 0.5) / 5;
          const x1 = ax - u * 0.96 + t * u * 1.1;
          const y1 = ay + u * 0.04 - t * u * 0.52;
          const x2 = ax - u * 0.02 + t * u * 1.1;
          const y2 = ay + u * 0.56 - t * u * 0.52;
          ctx.strokeStyle = r % 2 === 0 ? '#e8bd4c' : '#d49d31';
          ctx.lineWidth = u * 0.16;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.strokeStyle = '#fae18d';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x1, y1 - 3);
          ctx.lineTo(x2, y2 - 3);
          ctx.stroke();
        }

        // Wooden corner fence posts on front-right
        ctx.strokeStyle = '#5c3c1e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ax - u * 0.05, ay + u * 0.7);
        ctx.lineTo(ax + u * 1.2, ay + u * 0.04);
        ctx.stroke();

        // Tall slender corner windmill at top-left (gives unmistakable asymmetrical X-sail silhouette!)
        const mx = ax - u * 0.66;
        const my = ay - u * 0.35;
        ctx.fillStyle = '#d5c6ab';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(mx - u * 0.36, my + u * 0.38);
        ctx.lineTo(mx - u * 0.24, my - u * 0.85);
        ctx.lineTo(mx + u * 0.24, my - u * 0.85);
        ctx.lineTo(mx + u * 0.36, my + u * 0.38);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Team-colored windmill cap
        ctx.fillStyle = team;
        ctx.beginPath();
        ctx.moveTo(mx - u * 0.32, my - u * 0.84);
        ctx.lineTo(mx, my - u * 1.24);
        ctx.lineTo(mx + u * 0.32, my - u * 0.84);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Large wooden windmill X-sails
        const hubX = mx;
        const hubY = my - u * 0.68;
        const angles = [0.42, 0.42 + Math.PI / 2, 0.42 + Math.PI, 0.42 + (3 * Math.PI) / 2];
        for (const a of angles) {
          ctx.save();
          ctx.translate(hubX, hubY);
          ctx.rotate(a);
          ctx.fillStyle = '#f5e8c8';
          ctx.strokeStyle = '#472c14';
          ctx.lineWidth = 2;
          ctx.fillRect(4, -5, u * 0.84, 10);
          ctx.strokeRect(4, -5, u * 0.84, 10);
          ctx.restore();
        }
        ctx.fillStyle = '#2d1b0e';
        ctx.beginPath();
        ctx.arc(hubX, hubY, 5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'mine': {
        // TIMBER A-FRAME HEADFRAME + DARK ROCK QUARRY + IRON ORE RAILS (Open derrick silhouette!)
        drawCastShadow(ctx, ax + u * 0.22, ay + u * 0.2, u * 1.25, u * 0.72, 0.14);

        // Jagged craggy rock mound behind shaft
        ctx.fillStyle = '#5c5b60';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(ax - u * 1.15, ay + u * 0.22);
        ctx.lineTo(ax - u * 0.88, ay - u * 0.45);
        ctx.lineTo(ax - u * 0.22, ay - u * 0.72);
        ctx.lineTo(ax + u * 0.56, ay - u * 0.58);
        ctx.lineTo(ax + u * 1.12, ay + u * 0.15);
        ctx.lineTo(ax + u * 0.75, ay + u * 0.68);
        ctx.lineTo(ax - u * 0.75, ay + u * 0.62);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Sunlit top-left rock facet
        ctx.fillStyle = '#84868e';
        ctx.beginPath();
        ctx.moveTo(ax - u * 1.05, ay + u * 0.12);
        ctx.lineTo(ax - u * 0.82, ay - u * 0.42);
        ctx.lineTo(ax - u * 0.2, ay - u * 0.66);
        ctx.lineTo(ax - u * 0.05, ay - u * 0.05);
        ctx.closePath();
        ctx.fill();

        // Deep dark mine tunnel portal
        ctx.fillStyle = '#121216';
        ctx.beginPath();
        ctx.arc(ax + u * 0.12, ay + u * 0.18, u * 0.42, Math.PI, 0);
        ctx.lineTo(ax + u * 0.54, ay + u * 0.56);
        ctx.lineTo(ax - u * 0.3, ay + u * 0.56);
        ctx.closePath();
        ctx.fill();

        // Iron rail tracks exiting forward-right
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(ax - u * 0.02, ay + u * 0.28);
        ctx.lineTo(ax + u * 0.44, ay + u * 0.88);
        ctx.moveTo(ax + u * 0.26, ay + u * 0.28);
        ctx.lineTo(ax + u * 0.72, ay + u * 0.88);
        ctx.stroke();

        // Gleaming iron ore veins & pile
        const ores = [
          [-0.65, 0.26], [-0.46, 0.38], [-0.74, 0.08], [0.76, 0.02], [0.85, 0.28],
        ];
        for (const [ox, oy] of ores) {
          ctx.fillStyle = '#94a3b8';
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(ax + ox * u, ay + oy * u - 8);
          ctx.lineTo(ax + ox * u + 8, ay + oy * u + 2);
          ctx.lineTo(ax + ox * u - 2, ay + oy * u + 8);
          ctx.lineTo(ax + ox * u - 9, ay + oy * u);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(ax + ox * u - 3, ay + oy * u - 4, 4, 4);
        }

        // Tall Open Timber A-Frame Pulley Headframe rising dramatically above the pit!
        ctx.strokeStyle = ink;
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(ax - u * 0.62, ay + u * 0.45);
        ctx.lineTo(ax, ay - u * 1.62);
        ctx.lineTo(ax + u * 0.62, ay + u * 0.45);
        ctx.moveTo(ax - u * 0.36, ay - u * 0.45);
        ctx.lineTo(ax + u * 0.36, ay - u * 0.45);
        ctx.stroke();

        ctx.strokeStyle = '#9e6b3b';
        ctx.lineWidth = 5.2;
        ctx.beginPath();
        ctx.moveTo(ax - u * 0.62, ay + u * 0.45);
        ctx.lineTo(ax, ay - u * 1.62);
        ctx.lineTo(ax + u * 0.62, ay + u * 0.45);
        ctx.moveTo(ax - u * 0.36, ay - u * 0.45);
        ctx.lineTo(ax + u * 0.36, ay - u * 0.45);
        ctx.stroke();

        // Top iron hoist wheel & team pennant
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(ax, ay - u * 1.44, u * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Hanging rope
        ctx.strokeStyle = '#d6c198';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ax, ay - u * 1.2);
        ctx.lineTo(ax, ay + u * 0.25);
        ctx.stroke();

        // Small team cloth tag
        ctx.fillStyle = team;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ax + u * 0.04, ay - u * 1.68);
        ctx.lineTo(ax + u * 0.56, ay - u * 1.54);
        ctx.lineTo(ax + u * 0.04, ay - u * 1.38);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'gold_mine': {
        // GOLD MINE CAMP (Distinct golden-trimmed timber smelter lodge + mine tunnel + overflowing gold ore cart!)
        drawCastShadow(ctx, ax + u * 0.24, ay + u * 0.22, u * 1.34, u * 0.72, 0.12);

        // Warm ochre cobblestone mining yard apron
        ctx.fillStyle = '#6b5b43';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(ax, ay + u * 0.2, u * 1.18, u * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Left: Timber & stone gold assay lodge with gleaming gold-trimmed pitched roof
        drawIsoBox(ctx, ax - u * 1.08, ay - u * 0.28, u * 1.16, u * 0.62, u * 0.68, '#d4b483', '#b88c52', '#825f32', ink);
        // Slanted roof
        ctx.beginPath();
        ctx.moveTo(ax - u * 1.2, ay - u * 0.86);
        ctx.lineTo(ax - u * 0.5, ay - u * 1.54);
        ctx.lineTo(ax + u * 0.18, ay - u * 0.86);
        ctx.closePath();
        ctx.fillStyle = '#d99b1e';
        ctx.fill();
        ctx.fillStyle = '#f6c844';
        ctx.beginPath();
        ctx.moveTo(ax - u * 1.2, ay - u * 0.86);
        ctx.lineTo(ax - u * 0.5, ay - u * 1.54);
        ctx.lineTo(ax - u * 0.35, ay - u * 0.86);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(ax - u * 1.2, ay - u * 0.86);
        ctx.lineTo(ax - u * 0.5, ay - u * 1.54);
        ctx.lineTo(ax + u * 0.18, ay - u * 0.86);
        ctx.closePath();
        ctx.stroke();

        // Team banner stripe on roof gable
        ctx.fillStyle = team;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.8;
        ctx.fillRect(ax - u * 0.88, ay - u * 0.84, u * 0.76, u * 0.2);
        ctx.strokeRect(ax - u * 0.88, ay - u * 0.84, u * 0.76, u * 0.2);

        // Right: Arched timber-shored mine shaft tunnel entrance
        ctx.fillStyle = '#786956';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(ax + u * 0.58, ay - u * 0.18, u * 0.56, Math.PI, 0);
        ctx.lineTo(ax + u * 1.14, ay + u * 0.34);
        ctx.lineTo(ax + u * 0.02, ay + u * 0.34);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Dark shaft interior
        ctx.fillStyle = '#14100b';
        ctx.beginPath();
        ctx.arc(ax + u * 0.58, ay - u * 0.1, u * 0.36, Math.PI, 0);
        ctx.lineTo(ax + u * 0.94, ay + u * 0.34);
        ctx.lineTo(ax + u * 0.22, ay + u * 0.34);
        ctx.closePath();
        ctx.fill();
        // Heavy timber tunnel frame & warm hanging golden lantern
        ctx.strokeStyle = '#925c28';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(ax + u * 0.22, ay + u * 0.34);
        ctx.lineTo(ax + u * 0.22, ay - u * 0.42);
        ctx.lineTo(ax + u * 0.94, ay - u * 0.42);
        ctx.lineTo(ax + u * 0.94, ay + u * 0.34);
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(ax + u * 0.58, ay - u * 0.26, u * 0.1, 0, Math.PI * 2);
        ctx.fill();

        // Foreground: Mine rails + wooden ore cart overflowing with bright gleaming GOLD nuggets!
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(ax - u * 0.68, ay + u * 0.62);
        ctx.lineTo(ax + u * 0.72, ay + u * 0.42);
        ctx.moveTo(ax - u * 0.64, ay + u * 0.76);
        ctx.lineTo(ax + u * 0.76, ay + u * 0.56);
        ctx.stroke();

        // Cart body
        ctx.fillStyle = '#5c3a1e';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(ax - u * 0.46, ay + u * 0.26);
        ctx.lineTo(ax + u * 0.32, ay + u * 0.26);
        ctx.lineTo(ax + u * 0.24, ay + u * 0.58);
        ctx.lineTo(ax - u * 0.38, ay + u * 0.58);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Overflowing gold mound inside cart
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#854d0e';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(ax - u * 0.22, ay + u * 0.24, u * 0.18, Math.PI, 0);
        ctx.arc(ax - u * 0.04, ay + u * 0.2, u * 0.22, Math.PI, 0);
        ctx.arc(ax + u * 0.14, ay + u * 0.24, u * 0.16, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Specular glint on gold pile
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(ax - u * 0.08, ay + u * 0.1, u * 0.06, 0, Math.PI * 2);
        ctx.fill();
        // Cart iron wheels
        for (const wx of [-0.26, 0.14]) {
          ctx.fillStyle = '#334155';
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(ax + wx * u, ay + u * 0.6, u * 0.12, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        break;
      }

      case 'training_grounds': {
        // PALISADE BARRACKS (Horizontal pitched timber hall + sharpened spike palisade + weapon rack)
        drawCastShadow(ctx, ax + u * 0.24, ay + u * 0.22, u * 1.35, u * 0.72, 0.1);

        // Timber hall body
        drawIsoBox(ctx, ax - u * 1.02, ay - u * 0.26, u * 2.04, u * 0.68, u * 0.58, '#c29969', '#a57949', '#77532d', ink);

        // Horizontal ridge gable roof with overhanging eaves
        ctx.beginPath();
        ctx.moveTo(ax - u * 1.18, ay - u * 0.74);
        ctx.lineTo(ax - u * 0.88, ay - u * 1.32);
        ctx.lineTo(ax + u * 0.88, ay - u * 1.32);
        ctx.lineTo(ax + u * 1.18, ay - u * 0.74);
        ctx.closePath();
        ctx.fillStyle = team;
        ctx.fill();
        ctx.fillStyle = teamLight;
        ctx.beginPath();
        ctx.moveTo(ax - u * 1.18, ay - u * 0.74);
        ctx.lineTo(ax - u * 0.88, ay - u * 1.32);
        ctx.lineTo(ax + u * 0.88, ay - u * 1.32);
        ctx.lineTo(ax + u * 0.68, ay - u * 0.74);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(ax - u * 1.18, ay - u * 0.74);
        ctx.lineTo(ax - u * 0.88, ay - u * 1.32);
        ctx.lineTo(ax + u * 0.88, ay - u * 1.32);
        ctx.lineTo(ax + u * 1.18, ay - u * 0.74);
        ctx.closePath();
        ctx.stroke();

        // Crossed steel swords emblem on facade
        ctx.strokeStyle = '#f1f5f9';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(ax - u * 0.28, ay - u * 0.64);
        ctx.lineTo(ax + u * 0.28, ay - u * 0.14);
        ctx.moveTo(ax + u * 0.28, ay - u * 0.64);
        ctx.lineTo(ax - u * 0.28, ay - u * 0.14);
        ctx.stroke();

        // Front sharpened timber palisade spikes wrapping courtyard (distinctive jagged foreground)
        const spikes = [-1.15, -0.92, -0.69, -0.46, 0.46, 0.69, 0.92, 1.15];
        for (const sx of spikes) {
          const px = ax + sx * u;
          ctx.fillStyle = sx < 0 ? '#9c6f3e' : '#744f28';
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px - 5, ay + u * 0.64);
          ctx.lineTo(px - 5, ay + u * 0.14);
          ctx.lineTo(px, ay - u * 0.04);
          ctx.lineTo(px + 5, ay + u * 0.14);
          ctx.lineTo(px + 5, ay + u * 0.64);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        break;
      }

      case 'archery_academy': {
        // ASYMMETRIC SHOOTING GALLERY PAVILION (left) + 3 STANDING BULLSEYE TARGETS (right)
        drawCastShadow(ctx, ax - u * 0.45, ay + u * 0.24, u * 0.82, u * 0.56, 0.1);
        drawCastShadow(ctx, ax + u * 0.72, ay + u * 0.2, u * 0.58, u * 0.48, 0.1);

        // Dirt archery lane strip
        ctx.fillStyle = 'rgba(130, 102, 64, 0.55)';
        ctx.beginPath();
        ctx.roundRect(ax - u * 1.15, ay - u * 0.22, u * 2.35, u * 0.92, 8);
        ctx.fill();

        // Left open-front shooting pavilion shed with steeply angled lean-to roof
        drawIsoBox(ctx, ax - u * 1.18, ay - u * 0.18, u * 1.06, u * 0.72, u * 0.68, '#b78952', '#8e6234', '#634120', ink);
        ctx.beginPath();
        ctx.moveTo(ax - u * 1.32, ay - u * 0.72);
        ctx.lineTo(ax - u * 0.62, ay - u * 1.48);
        ctx.lineTo(ax - u * 0.02, ay - u * 0.82);
        ctx.closePath();
        ctx.fillStyle = team;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // 3 freestanding round archery bullseye targets staggered on the right!
        const targets = [
          [0.52, -0.34, 0.28],
          [0.86, 0.06, 0.30],
          [0.44, 0.36, 0.29],
        ];
        for (const [tx, ty, tr] of targets) {
          const px = ax + tx * u;
          const py = ay + ty * u;
          // Tripod legs
          ctx.strokeStyle = '#5a3a1b';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - tr * u * 0.7, py + tr * u * 1.3);
          ctx.moveTo(px, py);
          ctx.lineTo(px + tr * u * 0.7, py + tr * u * 1.3);
          ctx.stroke();
          // Straw target disc
          ctx.fillStyle = '#f3d999';
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.ellipse(px, py, tr * u * 0.78, tr * u, -0.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Rings
          ctx.fillStyle = '#2563eb';
          ctx.beginPath();
          ctx.ellipse(px, py, tr * u * 0.5, tr * u * 0.65, -0.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#dc2626';
          ctx.beginPath();
          ctx.ellipse(px, py, tr * u * 0.24, tr * u * 0.32, -0.15, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      case 'horse_field': {
        // STABLE BARN (back-left) + WIDE OPEN U-SHAPED WOODEN PADDOCK CORRAL (front-right)
        drawCastShadow(ctx, ax - u * 0.25, ay - u * 0.02, u * 1.05, u * 0.62, 0.14);

        // Muddy trampled corral floor
        ctx.fillStyle = '#8b6a44';
        ctx.strokeStyle = '#543c22';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(ax + u * 0.14, ay + u * 0.28, u * 1.15, u * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Compact gambrel-roofed wooden stable barn at back-left
        const bx = ax - u * 1.08;
        const by = ay - u * 0.42;
        drawIsoBox(ctx, bx, by, u * 1.34, u * 0.58, u * 0.55, '#9d6a3a', '#8c5a2c', '#613c1a', ink);
        // Classic curved/gambrel barn roof
        ctx.beginPath();
        ctx.moveTo(bx - u * 0.14, by - u * 0.48);
        ctx.lineTo(bx + u * 0.18, by - u * 0.98);
        ctx.lineTo(bx + u * 0.67, by - u * 1.24);
        ctx.lineTo(bx + u * 1.16, by - u * 0.98);
        ctx.lineTo(bx + u * 1.48, by - u * 0.48);
        ctx.closePath();
        ctx.fillStyle = team;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        // Golden hay bale & open stall arch
        ctx.fillStyle = '#2c180a';
        ctx.fillRect(bx + u * 0.38, by - u * 0.2, u * 0.44, u * 0.48);
        ctx.fillStyle = '#eab308';
        ctx.strokeStyle = '#713f12';
        ctx.lineWidth = 1.8;
        ctx.fillRect(ax + u * 0.52, ay + u * 0.02, u * 0.42, u * 0.26);
        ctx.strokeRect(ax + u * 0.52, ay + u * 0.02, u * 0.42, u * 0.26);

        // Open U-shaped wooden rail fence around paddock
        const posts = [
          [-0.96, 0.32], [-0.42, 0.72], [0.28, 0.80], [0.94, 0.58], [1.22, 0.12], [0.92, -0.26],
        ];
        ctx.strokeStyle = '#5e3c1b';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        posts.forEach(([px, py], i) => {
          if (i === 0) ctx.moveTo(ax + px * u, ay + py * u - 8);
          else ctx.lineTo(ax + px * u, ay + py * u - 8);
        });
        ctx.stroke();
        ctx.strokeStyle = '#b4824c';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        posts.forEach(([px, py], i) => {
          if (i === 0) ctx.moveTo(ax + px * u, ay + py * u - 14);
          else ctx.lineTo(ax + px * u, ay + py * u - 14);
        });
        ctx.stroke();
        for (const [px, py] of posts) {
          ctx.fillStyle = '#6f4722';
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.6;
          ctx.fillRect(ax + px * u - 3.5, ay + py * u - 20, 7, 22);
          ctx.strokeRect(ax + px * u - 3.5, ay + py * u - 20, 7, 22);
        }
        break;
      }

      case 'archer_tower': {
        // SUPER-TALL NARROW STONE WATCHTOWER (2.3x vertical height + flared parapet + garrisoned archer!)
        drawCastShadow(ctx, ax + u * 0.42, ay + u * 0.22, u * 0.92, u * 0.48, 0.24);

        // Battered stone base plinth
        ctx.fillStyle = '#9e9584';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(ax - u * 0.68, ay + u * 0.42);
        ctx.lineTo(ax - u * 0.52, ay - u * 0.18);
        ctx.lineTo(ax + u * 0.52, ay - u * 0.18);
        ctx.lineTo(ax + u * 0.68, ay + u * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Tall narrow stone tower shaft
        drawIsoBox(ctx, ax - u * 0.48, ay - u * 0.4, u * 0.96, u * 0.46, u * 1.48, '#cfc5b2', '#c0b59e', '#867c68', ink);

        // Vertical arrow slits
        ctx.fillStyle = '#1b1712';
        ctx.fillRect(ax - 3, ay - u * 1.12, 6, u * 0.36);
        ctx.fillRect(ax - 3, ay - u * 0.52, 6, u * 0.30);

        // Hanging faction wall tapestry
        ctx.fillStyle = team;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(ax - u * 0.26, ay - u * 1.72);
        ctx.lineTo(ax + u * 0.26, ay - u * 1.72);
        ctx.lineTo(ax + u * 0.26, ay - u * 1.04);
        ctx.lineTo(ax, ay - u * 0.86);
        ctx.lineTo(ax - u * 0.26, ay - u * 1.04);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Flared crenelated battlement crown
        drawIsoBox(ctx, ax - u * 0.68, ay - u * 1.9, u * 1.36, u * 0.42, u * 0.28, '#e3dac8', '#cbc1ac', '#938974', ink);
        // 4 merlon teeth along top
        for (let m = -1.5; m <= 1.5; m += 1) {
          ctx.fillStyle = m < 0 ? '#dbd2be' : '#a89f8b';
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2;
          ctx.fillRect(ax + m * u * 0.36 - u * 0.12, ay - u * 2.34, u * 0.24, u * 0.22);
          ctx.strokeRect(ax + m * u * 0.36 - u * 0.12, ay - u * 2.34, u * 0.24, u * 0.22);
        }

        // Garrisoned archer silhouette standing on top deck with bow!
        const gy = ay - u * 2.18;
        ctx.fillStyle = teamLight;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(ax - 6, gy - 14, 12, 14, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f3d1aa';
        ctx.beginPath();
        ctx.arc(ax, gy - 19, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Drawn curved bow
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(ax + 7, gy - 11, 10, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.stroke();
        break;
      }

      case 'wall': {
        // 1-TILE CRENELLATED STONE WALL FORTIFICATION
        drawCastShadow(ctx, ax + u * 0.14, ay + u * 0.14, u * 0.62, u * 0.42, 0.08);
        // Solid 1x1 stone rampart block
        drawIsoBox(ctx, ax - u * 0.50, ay - u * 0.24, u * 1.00, u * 0.66, u * 0.68, '#d4cab6', '#b8ad97', '#867b67', ink);
        // Dressed ashlar masonry seam lines
        ctx.strokeStyle = 'rgba(30, 24, 18, 0.32)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ax - u * 0.48, ay - u * 0.04);
        ctx.lineTo(ax + u * 0.48, ay - u * 0.04);
        ctx.moveTo(ax - u * 0.48, ay + u * 0.18);
        ctx.lineTo(ax + u * 0.48, ay + u * 0.18);
        ctx.moveTo(ax, ay - u * 0.24);
        ctx.lineTo(ax, ay - u * 0.04);
        ctx.moveTo(ax - u * 0.22, ay - u * 0.04);
        ctx.lineTo(ax - u * 0.22, ay + u * 0.18);
        ctx.moveTo(ax + u * 0.22, ay - u * 0.04);
        ctx.lineTo(ax + u * 0.22, ay + u * 0.18);
        ctx.stroke();
        // Team crest stripe under parapet
        ctx.fillStyle = team;
        ctx.fillRect(ax - u * 0.48, ay - u * 0.34, u * 0.96, u * 0.11);
        // Recessed defensive arrow slit
        ctx.fillStyle = '#201b16';
        ctx.fillRect(ax - u * 0.06, ay - u * 0.10, u * 0.12, u * 0.30);
        // 3 crenellated stone merlons along top rampart
        ctx.fillStyle = '#ddd3bf';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.0;
        for (const mx of [-0.36, 0, 0.36]) {
          ctx.fillRect(ax + mx * u - u * 0.13, ay - u * 0.60, u * 0.26, u * 0.22);
          ctx.strokeRect(ax + mx * u - u * 0.13, ay - u * 0.60, u * 0.26, u * 0.22);
        }
        break;
      }

      case 'cart_grounds': {
        // ROME: CLASSICAL TRIUMPHAL ARCHWAY WORKSHOP + TERRACOTTA ROOF + TWIN GOLDEN CHARIOT WHEELS
        drawCastShadow(ctx, ax + u * 0.26, ay + u * 0.22, u * 1.32, u * 0.74, 0.12);

        // Warm Roman travertine stone arch facade
        drawIsoBox(ctx, ax - u * 1.06, ay - u * 0.28, u * 2.12, u * 0.72, u * 0.86, '#e6d3b3', '#d8c099', '#a68f6a', ink);

        // Terracotta barrel-tiled Roman roof with central arch pediment
        ctx.beginPath();
        ctx.moveTo(ax - u * 1.2, ay - u * 1.02);
        ctx.lineTo(ax - u * 0.92, ay - u * 1.56);
        ctx.lineTo(ax + u * 0.92, ay - u * 1.56);
        ctx.lineTo(ax + u * 1.2, ay - u * 1.02);
        ctx.closePath();
        ctx.fillStyle = '#b9482e';
        ctx.fill();
        ctx.fillStyle = '#d96243';
        ctx.beginPath();
        ctx.moveTo(ax - u * 1.2, ay - u * 1.02);
        ctx.lineTo(ax - u * 0.92, ay - u * 1.56);
        ctx.lineTo(ax + u * 0.4, ay - u * 1.56);
        ctx.lineTo(ax + u * 0.2, ay - u * 1.02);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.6;
        ctx.stroke();

        // Deep semicircular Roman triumphal arch bay
        ctx.fillStyle = '#261812';
        ctx.beginPath();
        ctx.arc(ax, ay - u * 0.12, u * 0.56, Math.PI, 0);
        ctx.lineTo(ax + u * 0.56, ay + u * 0.44);
        ctx.lineTo(ax - u * 0.56, ay + u * 0.44);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#f2d586';
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Crimson Roman Aquila banner stripe across architrave
        ctx.fillStyle = team;
        ctx.fillRect(ax - u * 0.98, ay - u * 1.02, u * 1.96, u * 0.18);

        // Twin gleaming golden spoked chariot wheels protruding from workshop!
        for (const wx of [-0.62, 0.62]) {
          const px = ax + wx * u;
          const py = ay + u * 0.48;
          ctx.fillStyle = '#3b2410';
          ctx.strokeStyle = '#f2d586';
          ctx.lineWidth = 3.4;
          ctx.beginPath();
          ctx.arc(px, py, u * 0.34, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          // Spokes
          ctx.strokeStyle = '#f2d586';
          ctx.lineWidth = 1.8;
          for (let a = 0; a < 4; a++) {
            const ang = (a * Math.PI) / 4;
            ctx.beginPath();
            ctx.moveTo(px - Math.cos(ang) * u * 0.3, py - Math.sin(ang) * u * 0.3);
            ctx.lineTo(px + Math.cos(ang) * u * 0.3, py + Math.sin(ang) * u * 0.3);
            ctx.stroke();
          }
        }
        break;
      }

      case 'agoge': {
        // GREECE: WHITE MARBLE DORIC COLONNADE TEMPLE + TRIANGULAR PEDIMENT + GIANT BRONZE Λ SHIELD
        drawCastShadow(ctx, ax + u * 0.28, ay + u * 0.24, u * 1.38, u * 0.72, 0.1);

        // Two-stepped brilliant white marble stylobate
        ctx.fillStyle = '#d6d4cc';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.4;
        ctx.fillRect(ax - u * 1.24, ay + u * 0.24, u * 2.48, u * 0.34);
        ctx.strokeRect(ax - u * 1.24, ay + u * 0.24, u * 2.48, u * 0.34);
        ctx.fillStyle = '#efede6';
        ctx.fillRect(ax - u * 1.12, ay + u * 0.04, u * 2.24, u * 0.24);
        ctx.strokeRect(ax - u * 1.12, ay + u * 0.04, u * 2.24, u * 0.24);

        // Deep shadowed marble cella sanctuary behind columns
        ctx.fillStyle = '#2d333b';
        ctx.fillRect(ax - u * 0.94, ay - u * 0.96, u * 1.88, u * 1.02);

        // 4 crisp fluted white Doric marble columns
        const cols = [-0.88, -0.30, 0.30, 0.88];
        for (const cx of cols) {
          const px = ax + cx * u;
          ctx.fillStyle = '#f8f7f2';
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2.1;
          ctx.fillRect(px - u * 0.12, ay - u * 0.94, u * 0.24, u * 1.0);
          ctx.fillStyle = '#cbc8be';
          ctx.fillRect(px + u * 0.02, ay - u * 0.94, u * 0.1, u * 1.0);
          ctx.strokeRect(px - u * 0.12, ay - u * 0.94, u * 0.24, u * 1.0);
          // Doric capital
          ctx.fillStyle = '#f8f7f2';
          ctx.fillRect(px - u * 0.17, ay - u * 1.04, u * 0.34, u * 0.11);
          ctx.strokeRect(px - u * 0.17, ay - u * 1.04, u * 0.34, u * 0.11);
        }

        // Classical frieze & wide low triangular pediment roof
        ctx.fillStyle = team;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.2;
        ctx.fillRect(ax - u * 1.16, ay - u * 1.22, u * 2.32, u * 0.2);
        ctx.strokeRect(ax - u * 1.16, ay - u * 1.22, u * 2.32, u * 0.2);

        ctx.beginPath();
        ctx.moveTo(ax - u * 1.32, ay - u * 1.22);
        ctx.lineTo(ax, ay - u * 1.82);
        ctx.lineTo(ax + u * 1.32, ay - u * 1.22);
        ctx.closePath();
        ctx.fillStyle = '#f4f2ea';
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.6;
        ctx.stroke();
        // Inner crimson tympanum
        ctx.beginPath();
        ctx.moveTo(ax - u * 0.92, ay - u * 1.28);
        ctx.lineTo(ax, ay - u * 1.66);
        ctx.lineTo(ax + u * 0.92, ay - u * 1.28);
        ctx.closePath();
        ctx.fillStyle = teamDark;
        ctx.fill();

        // Giant gleaming bronze Spartan Hoplon Shield with Λ on steps!
        ctx.fillStyle = '#d69e2e';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(ax, ay + u * 0.18, u * 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#7f1d1d';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(ax - u * 0.14, ay + u * 0.32);
        ctx.lineTo(ax, ay + u * 0.02);
        ctx.lineTo(ax + u * 0.14, ay + u * 0.32);
        ctx.stroke();
        break;
      }

      case 'elephant_training': {
        // MALI: SUDANESE MUD-BRICK CITADEL + MASSIVE CURVED IVORY ELEPHANT TUSK ARCHES!
        drawCastShadow(ctx, ax + u * 0.3, ay + u * 0.22, u * 1.36, u * 0.76, 0.14);

        // Adobe mud-brick tapered gatehouse
        ctx.fillStyle = '#c89258';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(ax - u * 1.06, ay + u * 0.48);
        ctx.lineTo(ax - u * 0.88, ay - u * 0.98);
        ctx.lineTo(ax + u * 0.88, ay - u * 0.98);
        ctx.lineTo(ax + u * 1.06, ay + u * 0.48);
        ctx.closePath();
        ctx.fill();
        // Right shaded adobe half
        ctx.fillStyle = '#9c6835';
        ctx.beginPath();
        ctx.moveTo(ax + u * 0.06, ay + u * 0.48);
        ctx.lineTo(ax + u * 0.06, ay - u * 0.98);
        ctx.lineTo(ax + u * 0.88, ay - u * 0.98);
        ctx.lineTo(ax + u * 1.06, ay + u * 0.48);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Sudanese conical adobe finials + protruding timber toron beams
        for (const fx of [-0.74, 0, 0.74]) {
          ctx.fillStyle = fx <= 0 ? '#d8a468' : '#a46f3b';
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(ax + fx * u - u * 0.2, ay - u * 0.96);
          ctx.lineTo(ax + fx * u, ay - u * 1.48);
          ctx.lineTo(ax + fx * u + u * 0.2, ay - u * 0.96);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // Team woven banner cloth over gate
        ctx.fillStyle = team;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2;
        ctx.fillRect(ax - u * 0.56, ay - u * 0.84, u * 1.12, u * 0.26);
        ctx.strokeRect(ax - u * 0.56, ay - u * 0.84, u * 1.12, u * 0.26);

        // Dark wide elephant gate opening
        ctx.fillStyle = '#24160c';
        ctx.beginPath();
        ctx.arc(ax, ay - u * 0.08, u * 0.46, Math.PI, 0);
        ctx.lineTo(ax + u * 0.46, ay + u * 0.48);
        ctx.lineTo(ax - u * 0.46, ay + u * 0.48);
        ctx.closePath();
        ctx.fill();

        // TWO MASSIVE SWEEPING CURVED IVORY TUSKS framing the entire structure! (Unmistakable twin-horn silhouette!)
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(ax + side * u * 0.62, ay + u * 0.46);
          ctx.quadraticCurveTo(ax + side * u * 1.56, ay - u * 0.22, ax + side * u * 1.05, ay - u * 1.72);
          ctx.quadraticCurveTo(ax + side * u * 1.14, ay - u * 0.35, ax + side * u * 0.38, ay + u * 0.42);
          ctx.closePath();
          ctx.fillStyle = side < 0 ? '#fffdf5' : '#ece4d0';
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2.6;
          ctx.stroke();
        }
        break;
      }

      case 'mosque': {
        // PERSIA: SANDSTONE SANCTUARY + TURQUOISE-GOLD ONION DOME + 4 SLENDER CORNER MINARETS!
        drawCastShadow(ctx, ax + u * 0.28, ay + u * 0.22, u * 1.32, u * 0.72, 0.14);

        // Back two tall slender minarets
        for (const mx of [-1.05, 1.05]) {
          const px = ax + mx * u;
          ctx.fillStyle = mx < 0 ? '#e6d3ad' : '#ba9e72';
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2.2;
          ctx.fillRect(px - u * 0.13, ay - u * 1.88, u * 0.26, u * 1.85);
          ctx.strokeRect(px - u * 0.13, ay - u * 1.88, u * 0.26, u * 1.85);
          // Turquoise spire cap
          ctx.fillStyle = '#0d9488';
          ctx.beginPath();
          ctx.moveTo(px - u * 0.17, ay - u * 1.86);
          ctx.lineTo(px, ay - u * 2.34);
          ctx.lineTo(px + u * 0.17, ay - u * 1.86);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // Main sandstone sanctuary cube
        drawIsoBox(ctx, ax - u * 0.88, ay - u * 0.22, u * 1.76, u * 0.64, u * 0.74, '#ebd8b4', '#dec59a', '#ab9064', ink);

        // Pointed Persian Iwan arch doorway + lapis mosaic frame
        ctx.fillStyle = '#1e3a8a';
        ctx.fillRect(ax - u * 0.44, ay - u * 0.64, u * 0.88, u * 1.06);
        ctx.fillStyle = '#141726';
        ctx.beginPath();
        ctx.moveTo(ax - u * 0.32, ay + u * 0.42);
        ctx.lineTo(ax - u * 0.32, ay - u * 0.18);
        ctx.quadraticCurveTo(ax, ay - u * 0.56, ax + u * 0.32, ay - u * 0.18);
        ctx.lineTo(ax + u * 0.32, ay + u * 0.42);
        ctx.closePath();
        ctx.fill();

        // Bulbous Turquoise & Gold Ribbed Onion Dome!
        ctx.beginPath();
        ctx.moveTo(ax - u * 0.66, ay - u * 0.88);
        ctx.bezierCurveTo(ax - u * 0.94, ay - u * 1.56, ax - u * 0.28, ay - u * 1.86, ax, ay - u * 2.16);
        ctx.bezierCurveTo(ax + u * 0.28, ay - u * 1.86, ax + u * 0.94, ay - u * 1.56, ax + u * 0.66, ay - u * 0.88);
        ctx.closePath();
        ctx.fillStyle = '#0ea5a4';
        ctx.fill();
        // Sunlit cyan-turquoise left lobe
        ctx.beginPath();
        ctx.moveTo(ax - u * 0.62, ay - u * 0.9);
        ctx.bezierCurveTo(ax - u * 0.88, ay - u * 1.54, ax - u * 0.24, ay - u * 1.82, ax, ay - u * 2.14);
        ctx.lineTo(ax - u * 0.08, ay - u * 0.9);
        ctx.closePath();
        ctx.fillStyle = '#2dd4bf';
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(ax - u * 0.66, ay - u * 0.88);
        ctx.bezierCurveTo(ax - u * 0.94, ay - u * 1.56, ax - u * 0.28, ay - u * 1.86, ax, ay - u * 2.16);
        ctx.bezierCurveTo(ax + u * 0.28, ay - u * 1.86, ax + u * 0.94, ay - u * 1.56, ax + u * 0.66, ay - u * 0.88);
        ctx.closePath();
        ctx.stroke();

        // Team colored dome drum collar
        ctx.fillStyle = team;
        ctx.fillRect(ax - u * 0.66, ay - u * 0.98, u * 1.32, u * 0.16);
        ctx.strokeRect(ax - u * 0.66, ay - u * 0.98, u * 1.32, u * 0.16);

        // Golden Crescent Finial
        ctx.strokeStyle = '#f6e05e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ax, ay - u * 2.14);
        ctx.lineTo(ax, ay - u * 2.42);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(ax, ay - u * 2.48, u * 0.14, 0.35, Math.PI * 2 - 0.35);
        ctx.stroke();

        // Front two slender minarets
        for (const mx of [-0.94, 0.94]) {
          const px = ax + mx * u;
          ctx.fillStyle = mx < 0 ? '#eddab6' : '#c0a375';
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2.2;
          ctx.fillRect(px - u * 0.11, ay - u * 1.34, u * 0.22, u * 1.72);
          ctx.strokeRect(px - u * 0.11, ay - u * 1.34, u * 0.22, u * 1.72);
          ctx.fillStyle = team;
          ctx.beginPath();
          ctx.moveTo(px - u * 0.15, ay - u * 1.32);
          ctx.lineTo(px, ay - u * 1.72);
          ctx.lineTo(px + u * 0.15, ay - u * 1.32);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        break;
      }

      default: {
        drawIsoBox(ctx, ax - u * 0.8, ay - u * 0.4, u * 1.6, u * 0.8, u * 0.6, teamLight, team, teamDark, ink);
        break;
      }
    }

    drawDamageOverlay(ctx, ax, ay - u * 0.25, u * (isBase ? 2.6 : 1.9), u * (isBase ? 2.2 : 1.8), tier);

    const spr = { canvas, anchorX: ax, anchorY: ay, wTiles, hTiles };
    buildingCache.set(key, spr);
    return spr;
  }

  // =========================================================================
  // LAYER 4: 11 ARTICULATED MULTI-FRAME 2.5D UNIT SPRITES + HIT FLASH
  // =========================================================================
  const unitCache = new Map();

  function getUnitVisualKey(u) {
    if (u.undead) return 'mummy';
    if (u.type === 'archer' && u.isMountedArcher) return 'mounted_archer';
    return u.type || 'melee';
  }

  function getUnitPoseKey(u, elapsed) {
    if (u.attackAnimTimer > 0) {
      // 0.34s attack cycle -> atk0 (windup), atk1 (strike peak), atk2 (recovery)
      const p = 1 - Math.min(1, u.attackAnimTimer / 0.34);
      if (p < 0.25) return 'atk0';
      if (p < 0.68) return 'atk1';
      return 'atk2';
    }
    const isMoving =
      u.state === 'moving' ||
      u.state === 'moving_to_resource' ||
      u.state === 'moving_to_building' ||
      u.state === 'moving_to_gold' ||
      u.state === 'moving_to_build' ||
      u.state === 'moving_to_repair' ||
      u.state === 'moving_to_dismantle' ||
      u.state === 'returning' ||
      u.state === 'returning_gold';
    if (isMoving) {
      const idx = Math.floor(((u.walkPhase || 0) / (Math.PI * 2)) * 4) & 3;
      return `walk${idx}`;
    }
    if (
      u.state === 'gathering' ||
      u.state === 'mining_gold' ||
      u.state === 'working_farm' ||
      u.state === 'working_mine' ||
      u.state === 'constructing' ||
      u.state === 'repairing'
    ) {
      const f = Math.floor(elapsed * 4.5) % 2;
      return f === 0 ? 'atk0' : 'atk1';
    }
    // Gentle idle breathing
    const breath = Math.floor((elapsed * 2.1 + (u.x * 0.37)) % 2);
    return breath === 0 ? 'idle0' : 'idle1';
  }

  function poseMetrics(pose) {
    switch (pose) {
      case 'idle0': return { bob: 0, stride: 0, arm: 0, lean: 0, atkPhase: -1 };
      case 'idle1': return { bob: -2.2, stride: 0, arm: 0.08, lean: 0.02, atkPhase: -1 };
      case 'walk0': return { bob: -1.5, stride: 1.0, arm: 0.35, lean: 0.1, atkPhase: -1 };
      case 'walk1': return { bob: -4.2, stride: 0.25, arm: 0.08, lean: 0.12, atkPhase: -1 };
      case 'walk2': return { bob: -1.5, stride: -1.0, arm: -0.35, lean: 0.1, atkPhase: -1 };
      case 'walk3': return { bob: -4.2, stride: -0.25, arm: -0.08, lean: 0.12, atkPhase: -1 };
      case 'atk0':  return { bob: -1.0, stride: -0.45, arm: -1.0, lean: -0.18, atkPhase: 0 };
      case 'atk1':  return { bob: -3.0, stride: 0.85, arm: 1.25, lean: 0.28, atkPhase: 1 };
      case 'atk2':  return { bob: 0.5, stride: 0.4, arm: 0.55, lean: 0.12, atkPhase: 2 };
      default:      return { bob: 0, stride: 0, arm: 0, lean: 0, atkPhase: -1 };
    }
  }

  function drawHorse(ctx, ox, oy, scale, bodyColor, darkColor, team, armored, m) {
    const s = scale;
    const ink = '#18130f';
    const gallop = m.stride;
    const rearBob = m.atkPhase === 1 ? -4 * s : m.bob * 0.65;

    ctx.save();
    ctx.translate(ox, oy + rearBob);

    // 4 Articulated Legs (back pair darker, front pair lighter)
    const legs = [
      { x: -13 * s, a: -gallop * 0.52, c: darkColor },
      { x: 10 * s, a: gallop * 0.58 - (m.atkPhase === 1 ? 0.55 : 0), c: darkColor },
      { x: -9 * s, a: gallop * 0.45, c: bodyColor },
      { x: 14 * s, a: -gallop * 0.48 - (m.atkPhase === 1 ? 0.65 : 0), c: bodyColor },
    ];
    for (const lg of legs) {
      ctx.save();
      ctx.translate(lg.x, 2 * s);
      ctx.rotate(lg.a);
      ctx.fillStyle = lg.c;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-2.6 * s, 0, 5.2 * s, 14 * s, 2);
      ctx.fill();
      ctx.stroke();
      // Hoof
      ctx.fillStyle = '#1f1914';
      ctx.fillRect(-2.6 * s, 12 * s, 5.4 * s, 3.2 * s);
      ctx.restore();
    }

    // Flowing tail
    ctx.strokeStyle = '#241810';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(-16 * s, -4 * s);
    ctx.quadraticCurveTo(-24 * s, -2 * s + gallop * 3, -25 * s, 7 * s);
    ctx.stroke();

    // Muscular horse barrel
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, -3 * s, 17 * s, 9.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Team-colored caparison / saddlecloth (or steel barding for Knight)
    ctx.fillStyle = armored ? '#94a3b8' : team;
    ctx.beginPath();
    ctx.moveTo(-13 * s, -9 * s);
    ctx.lineTo(13 * s, -9 * s);
    ctx.lineTo(15 * s, 5 * s);
    ctx.lineTo(-14 * s, 5 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (armored) {
      ctx.fillStyle = team;
      ctx.fillRect(-10 * s, -6 * s, 20 * s, 7 * s);
      ctx.strokeStyle = '#f2d586';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-10 * s, -6 * s, 20 * s, 7 * s);
    }

    // Arched neck + head + mane
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(9 * s, -6 * s);
    ctx.lineTo(17 * s, -19 * s);
    ctx.lineTo(25 * s, -14 * s);
    ctx.lineTo(22 * s, -8 * s);
    ctx.lineTo(15 * s, -10 * s);
    ctx.lineTo(15 * s, 1 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (armored) {
      // Steel chanfron horse face armor
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(17 * s, -19 * s);
      ctx.lineTo(25 * s, -14 * s);
      ctx.lineTo(22 * s, -11 * s);
      ctx.lineTo(16 * s, -15 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHumanBody(ctx, ox, oy, scale, opts, m) {
    const s = scale;
    const ink = '#17120e';
    const { tunic, tunicLit, skin, helm, cape, cloakBand } = opts;

    ctx.save();
    ctx.translate(ox, oy + m.bob * 0.7);
    ctx.rotate(m.lean * 0.55);

    // Optional flowing team cloak behind back
    if (cape) {
      ctx.fillStyle = cape;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4 * s, -11 * s);
      ctx.quadraticCurveTo(-15 * s - m.stride * 2.5, -2 * s, -13 * s - m.stride * 3, 10 * s);
      ctx.lineTo(-3 * s, 6 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Legs (if not mounted)
    if (!opts.mounted) {
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * 3.2 * s, 4 * s);
        ctx.rotate(side * m.stride * 0.52);
        ctx.fillStyle = opts.legColor || '#3c2e22';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-2.5 * s, 0, 5 * s, 11 * s, 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Torso / Tunic / Cuirass
    ctx.fillStyle = tunic;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.roundRect(-6.8 * s, -12 * s, 13.6 * s, 17 * s, 4 * s);
    ctx.fill();
    // Sunlit top-left shoulder highlight
    ctx.fillStyle = tunicLit || tunic;
    ctx.fillRect(-5.8 * s, -11 * s, 6 * s, 14 * s);
    ctx.stroke();

    if (cloakBand) {
      ctx.fillStyle = cloakBand;
      ctx.fillRect(-6.5 * s, -3 * s, 13 * s, 4 * s);
    }

    // Head
    ctx.fillStyle = skin || '#f1c79c';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0.5 * s, -17.5 * s, 5.8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Helmet / Hood / Plume
    if (helm === 'iron') {
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(0.5 * s, -19 * s, 6.2 * s, Math.PI, 0);
      ctx.lineTo(7 * s, -17 * s);
      ctx.lineTo(-6 * s, -17 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (helm === 'knight') {
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.roundRect(-5.8 * s, -24.5 * s, 12.6 * s, 12 * s, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-1 * s, -19.5 * s, 7.5 * s, 2.4 * s);
      // Flowing team plume
      ctx.fillStyle = cape || tunic;
      ctx.beginPath();
      ctx.moveTo(0, -24.5 * s);
      ctx.quadraticCurveTo(-11 * s, -30 * s, -13 * s, -19 * s);
      ctx.quadraticCurveTo(-5 * s, -22 * s, 0, -24.5 * s);
      ctx.fill();
      ctx.stroke();
    } else if (helm === 'spartan') {
      // Corinthian bronze helmet + sweeping crimson crest!
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(-1 * s, -22 * s, 9.8 * s, Math.PI * 0.92, Math.PI * 1.98);
      ctx.lineTo(3 * s, -21 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d69e2e';
      ctx.beginPath();
      ctx.arc(0.5 * s, -18.5 * s, 6.2 * s, Math.PI * 0.85, Math.PI * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (helm === 'turban') {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(0.5 * s, -21.5 * s, 7.5 * s, 5.2 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d69e2e';
      ctx.beginPath();
      ctx.arc(4 * s, -22 * s, 2.4 * s, 0, Math.PI * 2);
      ctx.fill();
    } else if (helm === 'hood') {
      ctx.fillStyle = tunic;
      ctx.beginPath();
      ctx.arc(0, -18.5 * s, 6.8 * s, Math.PI * 0.78, Math.PI * 2.05);
      ctx.lineTo(6 * s, -17 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (helm === 'straw') {
      ctx.fillStyle = '#e2b963';
      ctx.beginPath();
      ctx.moveTo(-9.5 * s, -19 * s);
      ctx.lineTo(0.5 * s, -25.5 * s);
      ctx.lineTo(10.5 * s, -19 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  function renderUnitSpriteCanvas(visualKey, colorHex, facing, poseKey, flash) {
    const isLarge = visualKey === 'elephant_rider' || visualKey === 'chariot';
    const isMounted = visualKey === 'cavalry' || visualKey === 'knight' || visualKey === 'mounted_archer';
    const wTiles = isLarge ? 3.2 : isMounted ? 2.6 : 2.15;
    const hTiles = isLarge ? 3.1 : isMounted ? 2.6 : 2.25;

    const canvas = makeCanvas(wTiles * S, hTiles * S);
    const ctx = canvas.getContext('2d');
    const ax = canvas.width * 0.5;
    const ay = canvas.height * 0.73;

    const team = colorHex || '#2b6cb0';
    const teamLit = shadeHex(team, 1.32);
    const teamDark = shadeHex(team, 0.62);
    const ink = '#17120e';
    const m = poseMetrics(poseKey);

    ctx.save();
    ctx.translate(ax, ay);
    if (facing < 0) ctx.scale(-1, 1);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Ground contact shadow + baked high-readability faction base ring (zero per-frame ellipse strokes!)
    if (!flash) {
      const sRx = isLarge ? 34 : isMounted ? 25 : 15;
      const sRy = isLarge ? 14 : isMounted ? 11 : 7.5;
      drawCastShadow(ctx, 3, 7, sRx, sRy, 0.1);

      const rRx = isLarge ? 37 : isMounted ? 27 : 19;
      const rRy = rRx * 0.52;
      ctx.strokeStyle = 'rgba(14, 11, 8, 0.78)';
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.ellipse(0, 6.5, rRx, rRy, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = team;
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.ellipse(0, 6.5, rRx, rRy, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    switch (visualKey) {
      case 'miner': {
        // SPECIALIZED GOLD MINER: Golden hard-hat with glowing headlamp, leather mining apron & double-headed pickaxe!
        drawHumanBody(ctx, 0, -10, 0.94, {
          tunic: '#4a3520',
          tunicLit: '#6b4e30',
          skin: '#f2c89d',
          cloakBand: team,
        }, m);

        // Sturdy golden-brass miner helmet + glowing headlamp dot
        const hy = -28 + m.bob * 0.7;
        ctx.fillStyle = '#eab308';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.arc(0.5, hy, 6.4, Math.PI, 0);
        ctx.lineTo(8.5, hy + 1.5);
        ctx.lineTo(-7.5, hy + 1.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Glowing warm headlamp on front of helmet
        ctx.fillStyle = '#fef9c3';
        ctx.strokeStyle = '#a16207';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(4.8, hy - 2.2, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Heavy double-headed mining pickaxe swung on mining_gold!
        ctx.save();
        ctx.translate(6, -15 + m.bob * 0.7);
        ctx.rotate(m.atkPhase === 0 ? -1.15 : m.atkPhase === 1 ? 0.95 : 0.1 + m.arm * 0.35);
        // Wooden handle
        ctx.strokeStyle = '#784721';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(0, 8);
        ctx.lineTo(13, -13);
        ctx.stroke();
        // Curved steel pickaxe head with golden collar
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(5, -18);
        ctx.quadraticCurveTo(14, -14, 20, -5);
        ctx.stroke();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(13, -13, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      }

      case 'villager': {
        drawHumanBody(ctx, 0, -10, 0.92, {
          tunic: team,
          tunicLit: teamLit,
          skin: '#f2c89d',
          helm: 'straw',
          cloakBand: '#6b4423',
        }, m);
        // Wood axe / gathering tool swung on attack/gather
        ctx.save();
        ctx.translate(5, -16 + m.bob * 0.7);
        ctx.rotate(m.atkPhase === 0 ? -0.9 : m.atkPhase === 1 ? 0.85 : 0.15 + m.arm * 0.35);
        ctx.strokeStyle = '#6e4720';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(0, 6);
        ctx.lineTo(12, -12);
        ctx.stroke();
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(9, -10);
        ctx.lineTo(18, -14);
        ctx.lineTo(15, -4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        break;
      }

      case 'melee': {
        drawHumanBody(ctx, -1, -11, 1.0, {
          tunic: '#64748b',
          tunicLit: '#94a3b8',
          skin: '#f2c89d',
          helm: 'iron',
          cape: team,
          cloakBand: team,
        }, m);

        // Heater shield with faction heraldry
        ctx.save();
        ctx.translate(6 + (m.atkPhase === 1 ? 4 : 0), -14 + m.bob * 0.7);
        ctx.fillStyle = team;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-6, -8);
        ctx.lineTo(6, -8);
        ctx.lineTo(6, 2);
        ctx.lineTo(0, 10);
        ctx.lineTo(-6, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();

        // Gleaming steel broadsword with wide attack arc
        ctx.save();
        ctx.translate(4, -18 + m.bob * 0.7);
        const swAng =
          m.atkPhase === 0 ? -1.45 : m.atkPhase === 1 ? 0.72 : m.atkPhase === 2 ? 0.28 : -0.38 + m.arm * 0.25;
        ctx.rotate(swAng);
        // Crossguard
        ctx.strokeStyle = '#d69e2e';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(-2, -6);
        ctx.lineTo(8, -2);
        ctx.stroke();
        // Blade
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(2, -5);
        ctx.lineTo(22, -22);
        ctx.lineTo(25, -18);
        ctx.lineTo(5, -2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        break;
      }

      case 'archer': {
        drawHumanBody(ctx, -2, -11, 0.96, {
          tunic: team,
          tunicLit: teamLit,
          skin: '#f2c89d',
          helm: 'hood',
          cape: teamDark,
        }, m);
        // Quiver on back
        ctx.fillStyle = '#784721';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.8;
        ctx.fillRect(-11, -24 + m.bob * 0.7, 5, 13);
        ctx.strokeRect(-11, -24 + m.bob * 0.7, 5, 13);
        // Longbow (drawn tight in atk0/atk1!)
        const drawPull = m.atkPhase === 0 ? 7 : m.atkPhase === 1 ? 2 : 0;
        const bx = 9 + (m.atkPhase >= 0 ? 3 : 0);
        const by = -18 + m.bob * 0.7;
        ctx.strokeStyle = '#854d0e';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.arc(bx - 5, by, 15, -Math.PI * 0.44, Math.PI * 0.44);
        ctx.stroke();
        // Bowstring
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(bx - 2, by - 14);
        ctx.lineTo(bx - 4 - drawPull, by);
        ctx.lineTo(bx - 2, by + 14);
        ctx.stroke();
        // Nocked arrow
        if (m.atkPhase !== 2) {
          ctx.strokeStyle = '#e5b869';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(bx - 4 - drawPull, by);
          ctx.lineTo(bx + 15 - drawPull * 0.3, by);
          ctx.stroke();
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.moveTo(bx + 18 - drawPull * 0.3, by);
          ctx.lineTo(bx + 12 - drawPull * 0.3, by - 3);
          ctx.lineTo(bx + 12 - drawPull * 0.3, by + 3);
          ctx.closePath();
          ctx.fill();
        }
        break;
      }

      case 'mounted_archer': {
        // MONGOLIA MOUNTED ARCHER: Fast steppe pony + composite recurve bow!
        drawHorse(ctx, 0, -9, 1.0, '#b58454', '#7a5430', team, false, m);
        drawHumanBody(ctx, -2, -26, 0.88, {
          tunic: team,
          tunicLit: teamLit,
          skin: '#eab98a',
          helm: 'iron',
          mounted: true,
        }, m);
        const pull = m.atkPhase === 0 ? 7 : m.atkPhase === 1 ? 2 : 0;
        const bx = 11;
        const by = -33 + m.bob * 0.7;
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(bx - 5, by, 13, -Math.PI * 0.46, Math.PI * 0.46);
        ctx.stroke();
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(bx - 2, by - 12);
        ctx.lineTo(bx - 4 - pull, by);
        ctx.lineTo(bx - 2, by + 12);
        ctx.stroke();
        ctx.strokeStyle = '#f6e05e';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(bx - 4 - pull, by);
        ctx.lineTo(bx + 14, by);
        ctx.stroke();
        break;
      }

      case 'cavalry': {
        // WARHORSE + COUCHED LANCE / SABER RIDER
        drawHorse(ctx, 0, -9, 1.06, '#8b5732', '#59361d', team, false, m);
        drawHumanBody(ctx, -2, -27, 0.92, {
          tunic: team,
          tunicLit: teamLit,
          skin: '#f2c89d',
          helm: 'iron',
          cape: teamDark,
          mounted: true,
        }, m);
        // Couched spear/lance with team pennant!
        ctx.save();
        ctx.translate(2, -30 + m.bob * 0.7);
        const lAng = m.atkPhase === 0 ? -0.58 : m.atkPhase === 1 ? 0.16 : -0.22 + m.arm * 0.12;
        ctx.rotate(lAng);
        ctx.strokeStyle = '#6e4720';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-14, 0);
        ctx.lineTo(30, 0);
        ctx.stroke();
        // Steel lance head
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(38, 0);
        ctx.lineTo(27, -4);
        ctx.lineTo(27, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Team lance pennant
        ctx.fillStyle = teamLit;
        ctx.beginPath();
        ctx.moveTo(26, 1);
        ctx.lineTo(15, 7);
        ctx.lineTo(20, 1);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        break;
      }

      case 'knight': {
        // FRANCE ARMORED KNIGHT: Barded heavy destrier + full plate armor + gold-trimmed kite shield + heavy lance!
        drawHorse(ctx, 0, -10, 1.12, '#d1d5db', '#94a3b8', team, true, m);
        drawHumanBody(ctx, -2, -29, 0.96, {
          tunic: '#cbd5e1',
          tunicLit: '#f1f5f9',
          skin: '#f2c89d',
          helm: 'knight',
          cape: team,
          mounted: true,
        }, m);
        // Gold-rimmed heraldic shield
        ctx.fillStyle = team;
        ctx.strokeStyle = '#f2d586';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(2, -36 + m.bob * 0.7);
        ctx.lineTo(14, -36 + m.bob * 0.7);
        ctx.lineTo(14, -24 + m.bob * 0.7);
        ctx.lineTo(8, -16 + m.bob * 0.7);
        ctx.lineTo(2, -24 + m.bob * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Heavy Jousting Lance
        ctx.save();
        ctx.translate(4, -32 + m.bob * 0.7);
        const lAng = m.atkPhase === 0 ? -0.52 : m.atkPhase === 1 ? 0.14 : -0.25;
        ctx.rotate(lAng);
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-10, -3);
        ctx.lineTo(36, 0);
        ctx.lineTo(-10, 3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        break;
      }

      case 'chariot': {
        // ROME DOUBLE-HORSE WAR CHARIOT: Twin galloping horses + gilded chariot cab + spinning spoked wheel + rider!
        drawHorse(ctx, 18, -15, 0.94, '#b88450', '#7e5630', team, false, m);
        drawHorse(ctx, 14, -6, 0.96, '#e5d4bc', '#b09a7e', team, false, m);

        // Chariot yoke pole
        ctx.strokeStyle = '#6b421c';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(-8, -8);
        ctx.lineTo(20, -10);
        ctx.stroke();

        // Chariot rider standing in gilded cab
        drawHumanBody(ctx, -18, -22, 0.92, {
          tunic: team,
          tunicLit: teamLit,
          skin: '#f2c89d',
          helm: 'spartan',
          mounted: true,
        }, m);

        // Gilded crimson & gold chariot body
        ctx.fillStyle = team;
        ctx.strokeStyle = '#f2d586';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-30, -4 + m.bob * 0.5);
        ctx.lineTo(-30, -24 + m.bob * 0.5);
        ctx.quadraticCurveTo(-12, -26 + m.bob * 0.5, -8, -4 + m.bob * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Giant spoked bronze chariot wheel (rotates with walkPhase!)
        const wheelSpin = m.stride * 0.9;
        ctx.save();
        ctx.translate(-19, -2);
        ctx.rotate(wheelSpin);
        ctx.strokeStyle = '#f2d586';
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 2;
        for (let k = 0; k < 4; k++) {
          const ang = (k * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(-Math.cos(ang) * 11, -Math.sin(ang) * 11);
          ctx.lineTo(Math.cos(ang) * 11, Math.sin(ang) * 11);
          ctx.stroke();
        }
        ctx.restore();

        // Rider's javelin/spear thrust
        ctx.save();
        ctx.translate(-12, -31 + m.bob * 0.7);
        ctx.rotate(m.atkPhase === 0 ? -0.75 : m.atkPhase === 1 ? 0.22 : -0.32);
        ctx.strokeStyle = '#784721';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-8, 0);
        ctx.lineTo(24, 0);
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(31, 0);
        ctx.lineTo(22, -3.5);
        ctx.lineTo(22, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        break;
      }

      case 'spartan': {
        // GREECE SPARTAN HOPLITE: Sweeping crimson crest, bronze cuirass, giant round Λ hoplon shield, long dory spear!
        drawHumanBody(ctx, -2, -12, 1.05, {
          tunic: '#b7791f',
          tunicLit: '#ecc94b',
          skin: '#eab98a',
          helm: 'spartan',
          cape: team,
        }, m);

        // Long Dory Hoplite Spear (thrusts forward on attack!)
        const thrust = m.atkPhase === 0 ? -6 : m.atkPhase === 1 ? 11 : m.atkPhase === 2 ? 4 : 0;
        ctx.save();
        ctx.translate(thrust, -20 + m.bob * 0.7);
        ctx.rotate(m.atkPhase === 1 ? 0.08 : -0.14);
        ctx.strokeStyle = '#6b421c';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-20, 4);
        ctx.lineTo(28, -4);
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(37, -5.5);
        ctx.lineTo(26, -8.5);
        ctx.lineTo(26, -0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Massive gleaming round Bronze Hoplon Shield with team rim & Λ
        const sx = 7 + (m.atkPhase === 1 ? 3 : 0);
        const sy = -14 + m.bob * 0.7;
        ctx.fillStyle = '#d69e2e';
        ctx.strokeStyle = team;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(sx, sy, 11.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        // Lambda Λ mark
        ctx.strokeStyle = '#7f1d1d';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(sx - 4.5, sy + 5);
        ctx.lineTo(sx, sy - 5);
        ctx.lineTo(sx + 4.5, sy + 5);
        ctx.stroke();
        break;
      }

      case 'elephant_rider': {
        // MALI WAR ELEPHANT: Towering armored pachyderm + sweeping ivory tusks + wooden howdah + rider!
        const eBob = m.bob * 0.6;
        const st = m.stride;

        // 4 Thick Elephant Pillar Legs
        const eLegs = [
          { x: -16, a: -st * 0.25, c: '#545b64' },
          { x: 10, a: st * 0.28, c: '#545b64' },
          { x: -10, a: st * 0.22, c: '#6e7681' },
          { x: 16, a: -st * 0.24, c: '#6e7681' },
        ];
        for (const lg of eLegs) {
          ctx.save();
          ctx.translate(lg.x, -2 + eBob);
          ctx.rotate(lg.a);
          ctx.fillStyle = lg.c;
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.roundRect(-5, 0, 10, 18, 3);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Massive Elephant Torso
        ctx.fillStyle = '#7b838e';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.ellipse(-1, -12 + eBob, 25, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Sunlit top back highlight
        ctx.fillStyle = '#9aa2ad';
        ctx.beginPath();
        ctx.ellipse(-4, -18 + eBob, 17, 7, -0.1, 0, Math.PI * 2);
        ctx.fill();

        // Draped Faction Saddlecloth & Golden Trim
        ctx.fillStyle = team;
        ctx.strokeStyle = '#f2d586';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(-16, -24 + eBob, 28, 22, 4);
        ctx.fill();
        ctx.stroke();

        // Massive Head + Flapping Ear + Swinging Trunk
        ctx.fillStyle = '#7b838e';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(21, -17 + eBob, 13.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Big Ear
        ctx.fillStyle = '#646c76';
        ctx.beginPath();
        ctx.ellipse(14, -17 + eBob, 7, 11, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Trunk (raises up trumpeting on attack!)
        const trunkLift = m.atkPhase === 1 ? -16 : m.atkPhase === 0 ? -8 : 0;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(30, -14 + eBob);
        ctx.quadraticCurveTo(40, -6 + eBob + trunkLift, 36, 6 + eBob + trunkLift);
        ctx.stroke();
        ctx.strokeStyle = '#7b838e';
        ctx.lineWidth = 6.2;
        ctx.stroke();

        // Giant gleaming ivory tusks!
        ctx.fillStyle = '#fffdf5';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(26, -11 + eBob);
        ctx.quadraticCurveTo(42, -9 + eBob, 45, -22 + eBob + trunkLift * 0.4);
        ctx.quadraticCurveTo(37, -14 + eBob, 25, -15 + eBob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Wooden War Howdah + Rider on top!
        drawHumanBody(ctx, -2, -38 + eBob, 0.85, {
          tunic: teamLit,
          tunicLit: '#f2d586',
          skin: '#8d5524',
          helm: 'turban',
          mounted: true,
        }, m);
        ctx.fillStyle = '#784721';
        ctx.strokeStyle = '#f2d586';
        ctx.lineWidth = 2.2;
        ctx.fillRect(-14, -37 + eBob, 24, 12);
        ctx.strokeRect(-14, -37 + eBob, 24, 12);
        break;
      }

      case 'priest': {
        // PERSIA PRIEST: Flowing purple-gold robe, white turban, glowing violet-gold staff!
        // Robe skirt
        ctx.save();
        ctx.translate(0, -10 + m.bob * 0.7);
        ctx.fillStyle = team;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.3;
        ctx.beginPath();
        ctx.moveTo(-7, -10);
        ctx.lineTo(7, -10);
        ctx.lineTo(10, 15);
        ctx.lineTo(-10, 15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Gold vertical stole
        ctx.fillStyle = '#f2d586';
        ctx.fillRect(-2.5, -10, 5, 24);
        ctx.restore();

        drawHumanBody(ctx, 0, -13, 0.94, {
          tunic: team,
          tunicLit: teamLit,
          skin: '#e0b084',
          helm: 'turban',
          mounted: true,
        }, m);

        // Tall Sacred Conversion Staff with glowing violet-gold orb!
        const staffRaise = m.atkPhase === 0 ? -5 : m.atkPhase === 1 ? -9 : 0;
        const sx = 12;
        const sy = -14 + m.bob * 0.7 + staffRaise;
        ctx.strokeStyle = '#d69e2e';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(sx, sy + 20);
        ctx.lineTo(sx, sy - 16);
        ctx.stroke();
        // Glowing mystic orb halo
        const orbR = m.atkPhase === 1 ? 9.5 : 6.2;
        if (!flash) {
          ctx.fillStyle = 'rgba(192, 132, 252, 0.45)';
          ctx.beginPath();
          ctx.arc(sx, sy - 19, orbR + 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#e9d5ff';
        ctx.strokeStyle = '#7e22ce';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy - 19, orbR * 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'mummy': {
        // EGYPT UNDEAD MUMMY: Bandaged linen torso, glowing emerald-cyan eyes, trailing spectral wraps & khopesh!
        if (!flash) {
          // Spectral emerald-gold aura ring around feet
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.72)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(0, 4, 15, 7, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        drawHumanBody(ctx, 0, -11, 1.0, {
          tunic: '#e2d5b5',
          tunicLit: '#f5ecd4',
          skin: '#d9caa0',
          cape: '#34d399',
          cloakBand: team,
        }, m);
        // Bandage wrap stripes across torso & head
        ctx.strokeStyle = '#7c6f52';
        ctx.lineWidth = 1.6;
        for (let b = -28; b <= -6; b += 4.5) {
          ctx.beginPath();
          ctx.moveTo(-6, b + m.bob * 0.7);
          ctx.lineTo(6, b + 1.5 + m.bob * 0.7);
          ctx.stroke();
        }
        // Glowing spectral emerald eyes!
        ctx.fillStyle = '#34d399';
        ctx.beginPath();
        ctx.arc(3, -29 + m.bob * 0.7, 2.3, 0, Math.PI * 2);
        ctx.fill();
        // Curved bronze Khopesh sickle blade
        ctx.save();
        ctx.translate(6, -18 + m.bob * 0.7);
        ctx.rotate(m.atkPhase === 0 ? -1.2 : m.atkPhase === 1 ? 0.75 : -0.2);
        ctx.strokeStyle = '#f2d586';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(0, 2);
        ctx.lineTo(10, -8);
        ctx.quadraticCurveTo(18, -14, 14, -22);
        ctx.stroke();
        ctx.restore();
        break;
      }
    }

    ctx.restore();

    // Pure white-gold Hit Flash silhouette pass (using source-in so shape matches 100%)
    if (flash) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = '#fff9e6';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    }

    return { canvas, anchorX: ax, anchorY: ay, wTiles, hTiles };
  }

  function getUnitSprite(visualKey, colorHex, facing, poseKey, flash = false) {
    const dir = facing < 0 ? -1 : 1;
    const fl = flash ? 1 : 0;
    const key = `${visualKey}|${colorHex}|${dir}|${poseKey}|${fl}`;
    let spr = unitCache.get(key);
    if (!spr) {
      spr = renderUnitSpriteCanvas(visualKey, colorHex, dir, poseKey, Boolean(flash));
      unitCache.set(key, spr);
    }
    return spr;
  }

  return {
    TERRAIN_PALETTES,
    BASE_PPW,
    SUPERSAMPLE,
    shadeHex,
    rgbaHex,
    getTreeSprite,
    getBushSprite,
    getGoldMountainSprite,
    getBuildingSprite,
    getUnitVisualKey,
    getUnitPoseKey,
    getUnitSprite,
    getCacheStats: () => ({
      buildings: buildingCache.size,
      units: unitCache.size,
      flora: floraCache.size,
    }),
  };
})();
