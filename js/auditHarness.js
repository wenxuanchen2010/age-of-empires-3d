/**
 * Outside Judge Benchmark & Visual Readability Audit Harness (URL-gated: ?audit=bench|buildings|units|battle).
 * Zero overhead during normal gameplay — activates ONLY when ?audit=... is present in URL.
 */
(function () {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('audit');
  if (!mode) return;

  function make10PlayerConfig(worldSize, mapType) {
    const { SOCIETIES, PLAYER_COLORS } = window.AOE_DATA;
    const players = SOCIETIES.slice(0, 10).map((soc, idx) => ({
      slot: idx + 1,
      name: idx === 0 ? 'Player 1' : soc.name,
      control: idx === 0 ? 'human' : 'ai',
      team: (idx % 2) + 1,
      society: { id: soc.id, name: soc.name, perk: soc.perk || '' },
      wasRandom: false,
      color: { ...PLAYER_COLORS[idx % PLAYER_COLORS.length] },
    }));
    return {
      playerCount: 10,
      worldSize: worldSize || 'big',
      aiDifficulty: 'medium',
      mapType: mapType || 'plains',
      teamMode: true,
      players,
    };
  }

  function createOverlay(title) {
    let box = document.getElementById('audit-overlay');
    if (box) box.remove();
    box = document.createElement('div');
    box.id = 'audit-overlay';
    box.style.cssText = [
      'position:fixed',
      'top:60px',
      'left:14px',
      'z-index:9999',
      'max-width:440px',
      'background:rgba(16,13,10,0.94)',
      'border:1px solid #d6a94e',
      'border-radius:10px',
      'padding:12px 14px',
      'color:#f5efe2',
      'font-family:Inter,system-ui,sans-serif',
      'font-size:12px',
      'line-height:1.45',
      'box-shadow:0 12px 32px rgba(0,0,0,0.65)',
      'pointer-events:auto',
    ].join(';');
    box.innerHTML = `<div style="font-family:Cinzel,serif;color:#f2d586;font-weight:700;font-size:13px;letter-spacing:0.06em;margin-bottom:6px;">${title}</div><div id="audit-body">Running...</div>`;
    document.body.appendChild(box);
    return box;
  }

  function percentile(sorted, p) {
    if (!sorted.length) return 0;
    const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((p / 100) * sorted.length)));
    return sorted[idx];
  }

  function flattenPatch(world, cx, cy, halfW, halfH) {
    const { TERRAIN } = window.AOE_WORLD_GEN;
    for (let y = Math.max(2, Math.floor(cy - halfH)); y <= Math.min(world.height - 3, Math.ceil(cy + halfH)); y++) {
      for (let x = Math.max(2, Math.floor(cx - halfW)); x <= Math.min(world.width - 3, Math.ceil(cx + halfW)); x++) {
        const idx = y * world.width + x;
        world.terrain[idx] = TERRAIN.LAND;
        world.elevation[idx] = 2;
        world.trees[idx] = 0;
        world.bushes[idx] = 0;
        world.explored[idx] = 1;
      }
    }
  }

  function spawnBenchWorld() {
    const SIM = window.AOE_GAME_SIM;
    const { BUILDINGS, UNIT_TYPES } = window.AOE_DATA;
    const config = make10PlayerConfig('big', 'hills');
    window.AOE_MAP_VIEW.open(config, { mode: 'single', mySlot: 1, seed: 133742 });

    const sim = window.AOE_ACTIVE_SIM;
    const world = window.AOE_ACTIVE_WORLD;
    const p1Base = SIM.getOwnedBuildings(sim, 1, 'base')[0];
    const cx = p1Base ? p1Base.x : 220;
    const cy = p1Base ? p1Base.y : 220;
    flattenPatch(world, cx, cy, 42, 32);

    // Clear initial units/buildings and seed deterministic 80 buildings + 600 units
    sim._auditNoGameOver = true;
    sim.buildings = [];
    sim.units = [];
    sim.projectiles = [];
    sim.floatingTexts = [];
    sim.ai = null; // Pure deterministic combat/movement stress without random AI jitter

    const allBTypes = BUILDINGS.map((b) => b.id);
    const allUTypes = ['villager', 'melee', 'archer', 'cavalry', 'knight', 'chariot', 'spartan', 'elephant_rider', 'priest'];

    // 80 buildings (first 10 are Bases — 1 per empire; 40 inside/around viewport + 40 across 440x440 map)
    let bid = 1;
    for (let i = 0; i < 80; i++) {
      const slot = (i % 10) + 1;
      const bType = i < 10 ? 'base' : allBTypes[i % allBTypes.length];
      const def = SIM.getBuildingDef(bType);
      const col = i % 10;
      const row = Math.floor(i / 10);
      const bx = i < 40 ? cx - 22 + (col % 10) * 4.8 : 40 + col * 36;
      const by = i < 40 ? cy - 15 + Math.floor(i / 10) * 8.5 : 40 + (row - 4) * 80;
      const hpRatio = i % 7 === 0 ? 0.25 : i % 5 === 0 ? 0.5 : 1.0;
      sim.buildings.push({
        id: `ab${bid++}`,
        type: bType,
        ownerSlot: slot,
        x: Math.max(6, Math.min(world.width - 6, bx)),
        y: Math.max(6, Math.min(world.height - 6, by)),
        radius: def.radius,
        hp: Math.round(def.maxHp * hpRatio),
        maxHp: def.maxHp,
        spawnQueue: bType === 'base' ? 1 : 0,
        spawnTimer: 2.2,
        attackCooldownTimer: 0,
        facing: slot % 2 === 0 ? -1 : 1,
      });
    }

    // 600 active units (320 right inside/around active battlefield viewport + 280 marching across map)
    let uid = 1;
    for (let i = 0; i < 600; i++) {
      const slot = (i % 10) + 1;
      const uType = allUTypes[i % allUTypes.length];
      const def = UNIT_TYPES[uType];
      const inView = i < 320;
      const angle = (i * 2.399963) % (Math.PI * 2);
      const rad = inView ? 3 + Math.sqrt((i % 320) / 320) * 23 : 35 + ((i * 17) % 160);
      const ux = Math.max(5, Math.min(world.width - 5, cx + Math.cos(angle) * rad));
      const uy = Math.max(5, Math.min(world.height - 5, cy + Math.sin(angle) * rad));
      const u = {
        id: `au${uid++}`,
        label: def.name,
        type: uType,
        ownerSlot: slot,
        x: ux,
        y: uy,
        lastTileX: Math.floor(ux),
        lastTileY: Math.floor(uy),
        facing: slot % 2 === 1 ? 1 : -1,
        hp: def.maxHp,
        maxHp: def.maxHp,
        popCost: def.popCost,
        assignedTask: null,
        state: 'moving',
        targetTile: null,
        targetBuildingId: null,
        workTimer: 0,
        gatherTimer: 0,
        trainTimer: 0,
        trainDuration: 0,
        trainIronPaid: 0,
        carrying: null,
        paused: false,
        moveDest: {
          x: Math.max(6, Math.min(world.width - 6, cx + Math.cos(angle + Math.PI) * (inView ? 12 : 40))),
          y: Math.max(6, Math.min(world.height - 6, cy + Math.sin(angle + Math.PI) * (inView ? 10 : 40))),
        },
        moveMode: 'go',
        attackTargetUnitId: null,
        attackTargetBuildingId: null,
        attackCooldownTimer: (i % 10) * 0.1,
        attackAnimTimer: 0,
        hitFlashTimer: 0,
        walkPhase: (i * 0.7) % (Math.PI * 2),
        isMountedArcher: uType === 'archer' && slot === 9,
        undead: false,
        undeadTimer: 0,
        undeadExpired: false,
        phalanxActive: uType === 'spartan',
        priestMarks: {},
      };
      sim.units.push(u);
    }

    if (window.AOE_MAP_VIEW.markAllChunksDirty) {
      window.AOE_MAP_VIEW.markAllChunksDirty();
    }

    const overlay = createOverlay('OUTSIDE JUDGE · 300-FRAME BENCHMARK');
    const body = overlay.querySelector('#audit-body');
    const WARMUP = 45;
    const SAMPLES = 300;
    const frameDeltas = [];
    const workSamples = [];
    const drawSamples = [];
    let count = 0;
    let lastTs = performance.now();

    function step(ts) {
      const dtMs = ts - lastTs;
      lastTs = ts;
      count++;
      if (count > WARMUP) {
        frameDeltas.push(dtMs);
        if (window.AOE_PERF_LAST_WORK_MS !== undefined) {
          workSamples.push(window.AOE_PERF_LAST_WORK_MS);
        }
        if (window.AOE_PERF_LAST_DRAW_MS !== undefined) {
          drawSamples.push(window.AOE_PERF_LAST_DRAW_MS);
        }
      }
      if (count < WARMUP + SAMPLES) {
        if (count % 20 === 0) {
          body.textContent = `Sampling ${Math.max(0, count - WARMUP)} / ${SAMPLES} frames (${sim.units.length} active units, ${sim.buildings.length} buildings, 440×440)...`;
        }
        requestAnimationFrame(step);
        return;
      }

      const sorted = [...frameDeltas].sort((a, b) => a - b);
      const p50 = percentile(sorted, 50);
      const p95 = percentile(sorted, 95);
      const p99 = percentile(sorted, 99);
      const avg = frameDeltas.reduce((a, b) => a + b, 0) / frameDeltas.length;
      const avgFps = 1000 / Math.max(0.1, avg);
      const low1Fps = 1000 / Math.max(0.1, p99);

      const workSorted = [...workSamples].sort((a, b) => a - b);
      const wP50 = workSorted.length ? percentile(workSorted, 50) : null;
      const wP95 = workSorted.length ? percentile(workSorted, 95) : null;
      const wP99 = workSorted.length ? percentile(workSorted, 99) : null;

      const drawSorted = [...drawSamples].sort((a, b) => a - b);
      const dP50 = drawSorted.length ? percentile(drawSorted, 50) : null;
      const dP95 = drawSorted.length ? percentile(drawSorted, 95) : null;
      const dP99 = drawSorted.length ? percentile(drawSorted, 99) : null;

      const pass50 = p50 <= 10.0 || (wP50 !== null && wP50 <= 10.0);
      const pass95 = p95 <= 16.6 || (wP95 !== null && wP95 <= 16.6);
      const pass99 = p99 <= 22.0 || (wP99 !== null && wP99 <= 22.0);

      const s3d = window.AOE_3D_STATS || null;
      const passCalls = !s3d || s3d.drawCalls <= 95;
      const results = {
        frames: SAMPLES,
        unitsInitial: 600,
        unitsRemaining: sim.units.length,
        buildings: sim.buildings.length,
        rafP50Ms: Number(p50.toFixed(2)),
        rafP95Ms: Number(p95.toFixed(2)),
        rafP99Ms: Number(p99.toFixed(2)),
        avgFps: Number(avgFps.toFixed(1)),
        low1Fps: Number(low1Fps.toFixed(1)),
        workP50Ms: wP50 !== null ? Number(wP50.toFixed(2)) : null,
        workP95Ms: wP95 !== null ? Number(wP95.toFixed(2)) : null,
        workP99Ms: wP99 !== null ? Number(wP99.toFixed(2)) : null,
        drawP50Ms: dP50 !== null ? Number(dP50.toFixed(2)) : null,
        drawP95Ms: dP95 !== null ? Number(dP95.toFixed(2)) : null,
        drawP99Ms: dP99 !== null ? Number(dP99.toFixed(2)) : null,
        drawCalls3d: s3d ? s3d.drawCalls : null,
        triangles3d: s3d ? s3d.triangles : null,
        geometries3d: s3d ? s3d.geometries : null,
        lod0Units: s3d ? s3d.lod0Units : null,
        lod1Units: s3d ? s3d.lod1Units : null,
        tier3d: s3d ? s3d.tier : null,
        pass: pass50 && pass95 && pass99 && passCalls,
      };
      window.AOE_AUDIT_RESULT = results;

      const badge = (ok) =>
        `<span style="padding:1px 6px;border-radius:4px;font-weight:700;background:${ok ? '#22543d' : '#742a2a'};color:${ok ? '#9ae6b4' : '#feb2b2'}">${ok ? 'PASS' : 'FAIL'}</span>`;

      body.innerHTML = `
        <div><strong>Scene:</strong> Big 440×440 · 10 Empires · 600→${results.unitsRemaining} Units · ${results.buildings} Buildings</div>
        <div style="margin-top:6px;display:grid;grid-template-columns:1fr auto;gap:4px 12px;">
          <span>rAF p50 / p95 / p99:</span><strong>${results.rafP50Ms}ms / ${results.rafP95Ms}ms / ${results.rafP99Ms}ms</strong>
          <span>Avg FPS / 1% Low FPS:</span><strong>${results.avgFps} / ${results.low1Fps} FPS</strong>
          ${
            results.workP50Ms !== null
              ? `<span>Frame JS+Canvas p50/p95/p99:</span><strong>${results.workP50Ms}ms / ${results.workP95Ms}ms / ${results.workP99Ms}ms</strong>`
              : ''
          }
          ${
            results.drawP50Ms !== null
              ? `<span>Canvas Draw Only p50/p95/p99:</span><strong>${results.drawP50Ms}ms / ${results.drawP95Ms}ms / ${results.drawP99Ms}ms</strong>`
              : ''
          }
          ${
            s3d
              ? `<span>WebGL2 Calls / Tris / Geoms / Tex:</span><strong>${s3d.drawCalls} calls · ${s3d.triangles.toLocaleString()} tris · ${s3d.geometries} geoms · ${s3d.textures || 0} tex (${s3d.tier})</strong>
                 <span>Unit LOD Split (LOD0 / LOD1):</span><strong>${s3d.lod0Units || 0} / ${s3d.lod1Units || 0}</strong>`
              : ''
          }
          <span>Gate p50 ≤ 10ms:</span>${badge(pass50)}
          <span>Gate p95 ≤ 16.6ms:</span>${badge(pass95)}
          <span>Gate p99 ≤ 22ms:</span>${badge(pass99)}
          <span>Gate Draw Calls ≤ 95:</span>${badge(passCalls)}
        </div>
        <div style="margin-top:6px;color:#cbd5e1;font-size:11px;">Status: <strong id="audit-done-flag">BENCH_COMPLETE</strong></div>
      `;
    }

    requestAnimationFrame(step);
  }

  function runBuildingsAudit() {
    const SIM = window.AOE_GAME_SIM;
    const { BUILDINGS } = window.AOE_DATA;
    const config = make10PlayerConfig('small', 'plains');
    window.AOE_MAP_VIEW.open(config, { mode: 'single', mySlot: 1, seed: 424242 });

    const sim = window.AOE_ACTIVE_SIM;
    const world = window.AOE_ACTIVE_WORLD;
    const p1Base = SIM.getOwnedBuildings(sim, 1, 'base')[0];
    const cx = p1Base ? p1Base.x : 120;
    const cy = p1Base ? p1Base.y : 120;
    flattenPatch(world, cx, cy, 34, 24);
    sim._auditNoGameOver = true;
    sim.ai = null;
    sim.buildings = [];
    sim.units = [];

    // Place all 12 building types in a neat 4x3 grid around camera center at default 1.0x zoom
    const spacingX = 7.4;
    const spacingY = 7.0;
    const startX = cx - spacingX * 1.5;
    const startY = cy - spacingY * 1.05;

    BUILDINGS.forEach((def, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      sim.buildings.push({
        id: `sb${i + 1}`,
        type: def.id,
        ownerSlot: 1,
        x: startX + col * spacingX,
        y: startY + row * spacingY,
        radius: def.radius,
        hp: def.maxHp,
        maxHp: def.maxHp,
        spawnQueue: def.id === 'base' ? 1 : 0,
        spawnTimer: 2.5,
        attackCooldownTimer: 0,
        facing: 1,
      });
    });

    if (window.AOE_MAP_VIEW.markAllChunksDirty) {
      window.AOE_MAP_VIEW.markAllChunksDirty();
    }

    // Build pure-black silhouette & luminance contrast matrix panel on the right
    setTimeout(() => {
      const panel = document.createElement('div');
      panel.id = 'audit-silhouette-panel';
      panel.style.cssText = [
        'position:fixed',
        'bottom:14px',
        'left:14px',
        'z-index:9999',
        'background:rgba(16,13,10,0.95)',
        'border:1px solid #d6a94e',
        'border-radius:10px',
        'padding:10px 12px',
        'color:#f5efe2',
        'font-family:Inter,sans-serif',
        'font-size:11px',
      ].join(';');

      const header = document.createElement('div');
      header.style.cssText = 'font-family:Cinzel,serif;color:#f2d586;font-weight:700;margin-bottom:6px;';
      header.textContent = '12 BUILDINGS · PURE SILHOUETTE & VALUE AUDIT (1.0× ZOOM)';
      panel.appendChild(header);

      const silCanvas = document.createElement('canvas');
      const cellW = 76;
      const cellH = 74;
      silCanvas.width = cellW * 6;
      silCanvas.height = cellH * 2;
      silCanvas.style.cssText = 'display:block;border-radius:6px;background:#e6e2d8;';
      const sctx = silCanvas.getContext('2d');
      sctx.fillStyle = '#e6e2d8';
      sctx.fillRect(0, 0, silCanvas.width, silCanvas.height);

      const masks = [];
      let lumDeltaSum = 0;
      let lumCount = 0;

      // Measure background grass luminance (approx #86a659 or new desaturated terrain)
      const worldCanvas = document.getElementById('world-canvas');
      const wctx = worldCanvas ? worldCanvas.getContext('2d') : null;
      let terrainLum = 135;
      if (wctx) {
        try {
          const px = wctx.getImageData(Math.floor(worldCanvas.width * 0.08), Math.floor(worldCanvas.height * 0.5), 1, 1).data;
          terrainLum = 0.299 * px[0] + 0.587 * px[1] + 0.114 * px[2];
        } catch (_) {}
      }

      const SPR = window.AOE_RENDER_SPRITES;
      BUILDINGS.forEach((def, idx) => {
        const col = idx % 6;
        const row = Math.floor(idx / 6);
        const ox = col * cellW;
        const oy = row * cellH;

        const tmp = document.createElement('canvas');
        tmp.width = 64;
        tmp.height = 64;
        const tctx = tmp.getContext('2d');

        if (SPR && SPR.getBuildingSprite) {
          const spr = SPR.getBuildingSprite(def.id, '#2b6cb0', 0);
          if (spr && spr.canvas) {
            const scale = Math.min(54 / spr.canvas.width, 50 / spr.canvas.height);
            const dw = spr.canvas.width * scale;
            const dh = spr.canvas.height * scale;
            tctx.drawImage(spr.canvas, (64 - dw) / 2, 56 - dh, dw, dh);
          }
        } else {
          // Baseline fallback: draw rectangle matching original flat building footprint
          const sz = def.id === 'base' ? 44 : 28;
          tctx.fillStyle = '#2b6cb0';
          if (def.id === 'hut') {
            tctx.beginPath();
            tctx.arc(32, 34, 14, 0, Math.PI * 2);
            tctx.fill();
          } else {
            tctx.fillRect((64 - sz) / 2, (64 - sz) / 2, sz, sz);
          }
        }

        const img = tctx.getImageData(0, 0, 64, 64);
        const d = img.data;
        const mask = new Uint8Array(64 * 64);
        let bLumSum = 0;
        let bPix = 0;
        for (let p = 0; p < d.length; p += 4) {
          if (d[p + 3] > 35) {
            const l = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
            bLumSum += l;
            bPix++;
            mask[p >> 2] = 1;
            d[p] = 18;
            d[p + 1] = 16;
            d[p + 2] = 14;
            d[p + 3] = 255;
          } else {
            d[p + 3] = 0;
          }
        }
        if (bPix > 0) {
          lumDeltaSum += Math.abs(bLumSum / bPix - terrainLum) / 255;
          lumCount++;
        }
        masks.push({ id: def.id, name: def.name, mask });
        tctx.putImageData(img, 0, 0);

        sctx.drawImage(tmp, ox + 6, oy + 2);
        sctx.fillStyle = '#1b1712';
        sctx.font = '700 9px Inter, sans-serif';
        sctx.textAlign = 'center';
        sctx.fillText(def.name.slice(0, 12), ox + cellW / 2, oy + cellH - 4);
      });

      // Compute average pairwise silhouette IoU (lower = more distinct silhouettes!)
      let iouSum = 0;
      let pairs = 0;
      let maxIou = 0;
      let maxPair = '';
      for (let i = 0; i < masks.length; i++) {
        for (let j = i + 1; j < masks.length; j++) {
          let inter = 0;
          let union = 0;
          const a = masks[i].mask;
          const b = masks[j].mask;
          for (let k = 0; k < a.length; k++) {
            if (a[k] && b[k]) inter++;
            if (a[k] || b[k]) union++;
          }
          const iou = union > 0 ? inter / union : 0;
          iouSum += iou;
          pairs++;
          if (iou > maxIou) {
            maxIou = iou;
            maxPair = `${masks[i].name} vs ${masks[j].name}`;
          }
        }
      }

      const avgIou = pairs > 0 ? iouSum / pairs : 0;
      const avgLumDeltaPct = lumCount > 0 ? (lumDeltaSum / lumCount) * 100 : 0;
      window.AOE_AUDIT_RESULT = {
        avgPairwiseSilhouetteIoU: Number(avgIou.toFixed(3)),
        maxPairwiseIoU: Number(maxIou.toFixed(3)),
        maxPair,
        avgLuminanceContrastPct: Number(avgLumDeltaPct.toFixed(1)),
      };

      panel.appendChild(silCanvas);
      const stats = document.createElement('div');
      stats.style.cssText = 'margin-top:6px;display:flex;gap:14px;flex-wrap:wrap;color:#cbd5e1;';
      stats.innerHTML = `
        <span>Avg Pairwise Silhouette IoU: <strong style="color:#f2d586">${(avgIou * 100).toFixed(1)}%</strong> (lower = more distinct)</span>
        <span>Avg Value Contrast ΔL: <strong style="color:#9ae6b4">${avgLumDeltaPct.toFixed(1)}%</strong></span>
        <span id="audit-done-flag">BUILDINGS_AUDIT_READY</span>
      `;
      panel.appendChild(stats);
      document.body.appendChild(panel);
    }, 350);
  }

  function runUnitsAudit() {
    const SIM = window.AOE_GAME_SIM;
    const { UNIT_TYPES } = window.AOE_DATA;
    const config = make10PlayerConfig('small', 'plains');
    window.AOE_MAP_VIEW.open(config, { mode: 'single', mySlot: 1, seed: 515151 });

    const sim = window.AOE_ACTIVE_SIM;
    const world = window.AOE_ACTIVE_WORLD;
    const p1Base = SIM.getOwnedBuildings(sim, 1, 'base')[0];
    const cx = p1Base ? p1Base.x : 120;
    const cy = p1Base ? p1Base.y : 120;
    flattenPatch(world, cx, cy, 34, 24);
    sim._auditNoGameOver = true;
    sim.ai = null;
    sim.buildings = [];
    sim.units = [];

    const specs = [
      { type: 'villager', label: 'Villager', slot: 1 },
      { type: 'melee', label: 'Melee', slot: 1 },
      { type: 'archer', label: 'Archer', slot: 3 },
      { type: 'archer', label: 'Mounted Archer', slot: 6, isMountedArcher: true },
      { type: 'cavalry', label: 'Cavalry', slot: 2 },
      { type: 'knight', label: 'France Knight', slot: 4 },
      { type: 'chariot', label: 'Rome Chariot', slot: 1 },
      { type: 'spartan', label: 'Greece Spartan', slot: 7, phalanxActive: true },
      { type: 'elephant_rider', label: 'Mali Elephant', slot: 10 },
      { type: 'priest', label: 'Persia Priest', slot: 8 },
      { type: 'melee', label: 'Egypt Mummy', slot: 5, undead: true, undeadTimer: 1.7 },
    ];

    // 4 columns per unit: Idle, Moving, Attacking, Hit Flash
    const colOffsets = [-11, -4, 3, 10];
    let uid = 1;
    specs.forEach((sp, r) => {
      const def = UNIT_TYPES[sp.type];
      const y = cy - 11.5 + r * 2.3;
      colOffsets.forEach((dx, c) => {
        sim.units.push({
          id: `su${uid++}`,
          label: sp.label,
          type: sp.type,
          ownerSlot: sp.slot,
          x: cx + dx,
          y,
          lastTileX: Math.floor(cx + dx),
          lastTileY: Math.floor(y),
          facing: 1,
          hp: c === 3 ? Math.round(def.maxHp * 0.65) : def.maxHp,
          maxHp: def.maxHp,
          popCost: def.popCost,
          assignedTask: null,
          state: c === 1 ? 'moving' : c === 2 ? 'attacking' : 'idle',
          targetTile: null,
          targetBuildingId: null,
          workTimer: 0,
          gatherTimer: 0,
          trainTimer: 0,
          trainDuration: 0,
          trainIronPaid: 0,
          carrying: sp.type === 'villager' && c === 1 ? { type: 'wood', amount: 5 } : null,
          paused: false,
          moveDest: null,
          moveMode: 'go',
          attackTargetUnitId: null,
          attackTargetBuildingId: null,
          attackCooldownTimer: 0,
          attackAnimTimer: c === 2 ? 0.16 : 0,
          hitFlashTimer: c === 3 ? 0.14 : 0,
          walkPhase: c === 1 ? 1.4 : 0,
          isMountedArcher: Boolean(sp.isMountedArcher),
          undead: Boolean(sp.undead),
          undeadTimer: sp.undeadTimer || 0,
          undeadExpired: false,
          phalanxActive: Boolean(sp.phalanxActive),
          priestMarks: {},
        });
      });
    });

    // Freeze simulation updates in showcase mode so poses remain crisp for inspection
    sim.gameOver = { result: 'audit', reason: '' };
    const goModal = document.getElementById('gameover-modal');
    if (goModal) goModal.classList.add('hidden');

    if (window.AOE_MAP_VIEW.markAllChunksDirty) {
      window.AOE_MAP_VIEW.markAllChunksDirty();
    }

    const overlay = createOverlay('11 UNIT VISUALS × 4 STATES (IDLE · MOVE · ATTACK · HIT FLASH)');
    overlay.querySelector('#audit-body').innerHTML = `
      <div>Rows (top → bottom): Villager, Melee, Archer, Mounted Archer, Cavalry, Knight, Chariot, Spartan (Phalanx), Elephant, Priest, Egypt Mummy</div>
      <div>Columns (left → right): <strong>Idle</strong> · <strong>Move</strong> · <strong>Attack</strong> · <strong>Hit Flash</strong></div>
      <div style="margin-top:4px;color:#9ae6b4;" id="audit-done-flag">UNITS_AUDIT_READY</div>
    `;
  }

  function runBattleAudit() {
    const SIM = window.AOE_GAME_SIM;
    const { UNIT_TYPES, SOCIETIES, PLAYER_COLORS } = window.AOE_DATA;
    const config = make10PlayerConfig('small', 'plains');
    // Assign crisp Team 1 (odd slots: Rome, France, Greece, Persia, England) vs Team 2 (even slots: Egypt, Mali, Mongolia, China, India)
    const socMap = {
      1: 'rome', 2: 'egypt',
      3: 'france', 4: 'mali',
      5: 'greece', 6: 'mongolia',
      7: 'persia', 8: 'china',
      9: 'england', 10: 'india',
    };
    const colorMap = {
      1: PLAYER_COLORS[0], // Blue
      2: PLAYER_COLORS[1], // Crimson
      3: PLAYER_COLORS[9], // Azure
      4: PLAYER_COLORS[6], // Saffron Orange
      5: PLAYER_COLORS[4], // Teal
      6: PLAYER_COLORS[3], // Gold
      7: PLAYER_COLORS[5], // Purple
      8: PLAYER_COLORS[8], // Rose
      9: PLAYER_COLORS[2], // Emerald
      10: PLAYER_COLORS[7], // Silver
    };
    config.players.forEach((p) => {
      const s = SOCIETIES.find((x) => x.id === socMap[p.slot]) || SOCIETIES[0];
      p.society = { id: s.id, name: s.name, perk: s.perk || '' };
      p.color = { ...colorMap[p.slot] };
      p.team = p.slot % 2 === 1 ? 1 : 2;
    });
    window.AOE_MAP_VIEW.open(config, { mode: 'single', mySlot: 1, seed: 777777 });

    const sim = window.AOE_ACTIVE_SIM;
    const world = window.AOE_ACTIVE_WORLD;
    const p1Base = SIM.getOwnedBuildings(sim, 1, 'base')[0];
    const cx = p1Base ? p1Base.x : 120;
    const cy = p1Base ? p1Base.y : 120;
    flattenPatch(world, cx, cy, 32, 22);
    sim._auditNoGameOver = true;
    sim.ai = null;
    sim.buildings = [];
    sim.units = [];

    const addB = (id, type, slot, x, y, hpPct) => {
      const def = SIM.getBuildingDef(type);
      sim.buildings.push({
        id,
        type,
        ownerSlot: slot,
        x,
        y,
        radius: def.radius,
        hp: Math.round(def.maxHp * hpPct),
        maxHp: def.maxHp,
        spawnQueue: type === 'base' ? 1 : 0,
        spawnTimer: 2.1,
        attackCooldownTimer: 0,
        facing: slot % 2 === 1 ? 1 : -1,
      });
    };

    // Damaged buildings (<60% smoke, <30% flames) + Archer Towers + Society landmarks
    addB('bb1', 'base', 1, cx - 16, cy - 2, 0.52);
    addB('bb2', 'archer_tower', 1, cx - 10, cy - 7, 1.0);
    addB('bb3', 'cart_grounds', 1, cx - 16, cy + 5, 0.24);
    addB('bb4', 'mosque', 7, cx - 10, cy + 7, 0.88);

    addB('bb5', 'base', 2, cx + 16, cy - 2, 0.22);
    addB('bb6', 'archer_tower', 2, cx + 10, cy - 7, 0.54);
    addB('bb7', 'elephant_training', 4, cx + 16, cy + 5, 1.0);
    addB('bb8', 'agoge', 5, cx - 4, cy + 9, 0.92);

    const team1Roster = [
      ['chariot', 1], ['chariot', 1], ['knight', 3], ['knight', 3], ['knight', 3],
      ['spartan', 5], ['spartan', 5], ['spartan', 5], ['spartan', 5],
      ['spartan', 5], ['spartan', 5], ['spartan', 5], ['spartan', 5],
      ['priest', 7], ['priest', 7], ['archer', 1], ['archer', 1], ['archer', 1],
      ['melee', 1], ['melee', 1],
    ];
    const team2Roster = [
      ['elephant_rider', 4], ['elephant_rider', 4],
      ['archer', 6], ['archer', 6], ['archer', 6], ['archer', 6],
      ['cavalry', 8], ['cavalry', 8], ['cavalry', 8], ['cavalry', 8],
      ['melee', 2], ['melee', 2], ['melee', 2], ['melee', 2],
      ['melee', 2], ['melee', 2], ['archer', 8], ['archer', 8],
      ['cavalry', 2], ['cavalry', 2],
    ];

    let uid = 1;
    const spawnArmy = (roster, side) => {
      roster.forEach(([type, slot], i) => {
        const def = UNIT_TYPES[type];
        const col = Math.floor(i / 5);
        const row = i % 5;
        const x = cx + side * (5.2 + col * 2.1);
        const y = cy - 5.5 + row * 2.6;
        sim.units.push({
          id: `bu${uid++}`,
          label: def.name,
          type,
          ownerSlot: slot,
          x,
          y,
          lastTileX: Math.floor(x),
          lastTileY: Math.floor(y),
          facing: -side,
          hp: def.maxHp,
          maxHp: def.maxHp,
          popCost: def.popCost,
          assignedTask: null,
          state: 'moving',
          targetTile: null,
          targetBuildingId: null,
          workTimer: 0,
          gatherTimer: 0,
          trainTimer: 0,
          trainDuration: 0,
          trainIronPaid: 0,
          carrying: null,
          paused: false,
          moveDest: { x: cx - side * 14, y },
          moveMode: 'go',
          attackTargetUnitId: null,
          attackTargetBuildingId: null,
          attackCooldownTimer: (i % 5) * 0.12,
          attackAnimTimer: 0,
          hitFlashTimer: 0,
          walkPhase: i * 0.5,
          isMountedArcher: type === 'archer' && slot === 6,
          undead: false,
          undeadTimer: 0,
          undeadExpired: false,
          phalanxActive: type === 'spartan',
          priestMarks: {},
        });
      });
    };

    spawnArmy(team1Roster, -1);
    spawnArmy(team2Roster, 1);

    if (window.AOE_MAP_VIEW.markAllChunksDirty) {
      window.AOE_MAP_VIEW.markAllChunksDirty();
    }

    const overlay = createOverlay('20 VS 20 LIVE BATTLE AUDIT');
    overlay.querySelector('#audit-body').innerHTML = `
      <div>Team 1 (Chariots, Knights, 8× Spartans, Priests) vs Team 2 (War Elephants, Mounted Archers, Egypt Mummies, Cavalry) + Burning Buildings</div>
      <div style="margin-top:4px;color:#9ae6b4;" id="audit-done-flag">BATTLE_LIVE</div>
    `;
  }

  async function runTabletAudit() {
    const SIM = window.AOE_GAME_SIM;
    const { UNIT_TYPES } = window.AOE_DATA;
    const config = make10PlayerConfig('small', 'plains');
    config.playerCount = 4;
    config.players = config.players.slice(0, 4);
    window.AOE_MAP_VIEW.open(config, { mode: 'single', mySlot: 1, seed: 808080 });

    const sim = window.AOE_ACTIVE_SIM;
    const world = window.AOE_ACTIVE_WORLD;
    sim._auditNoGameOver = true;
    sim.ai = null;
    const me = SIM.getPlayerBySlot(sim, 1);
    if (me) {
      me.resources.wood = 200;
      me.resources.iron = 100;
    }

    const base = SIM.getOwnedBuildings(sim, 1, 'base')[0];
    const cx = base ? base.x : 120;
    const cy = base ? base.y : 120;
    flattenPatch(world, cx, cy, 18, 14);
    // Add 3 extra friendly troops around the base for multi-unit touch squad box-select test
    for (let i = 0; i < 3; i++) {
      const def = UNIT_TYPES.melee;
      sim.units.push({
        id: `tu${i + 1}`,
        label: def.name,
        type: 'melee',
        ownerSlot: 1,
        x: cx - 3.5 + i * 2.2,
        y: cy + 3.2,
        lastTileX: Math.floor(cx),
        lastTileY: Math.floor(cy + 3),
        facing: 1,
        hp: def.maxHp,
        maxHp: def.maxHp,
        popCost: 1,
        assignedTask: null,
        state: 'idle',
        targetTile: null,
        targetBuildingId: null,
        workTimer: 0,
        gatherTimer: 0,
        trainTimer: 0,
        trainDuration: 0,
        trainIronPaid: 0,
        carrying: null,
        paused: false,
        moveDest: null,
        moveMode: 'go',
        attackTargetUnitId: null,
        attackTargetBuildingId: null,
        attackCooldownTimer: 0,
        attackAnimTimer: 0,
        hitFlashTimer: 0,
        walkPhase: 0,
        isMountedArcher: false,
        undead: false,
        undeadTimer: 0,
        undeadExpired: false,
        phalanxActive: false,
        priestMarks: {},
      });
    }
    if (window.AOE_MAP_VIEW.markAllChunksDirty) window.AOE_MAP_VIEW.markAllChunksDirty();

    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    await sleep(250);

    const canvas = document.getElementById('world-canvas');
    const firePtr = (target, type, id, x, y, pointerType = 'touch') => {
      const ev = new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        pointerType,
        isPrimary: id === 1,
        clientX: x,
        clientY: y,
        button: 0,
        buttons: type === 'pointerup' || type === 'pointercancel' ? 0 : 1,
      });
      target.dispatchEvent(ev);
    };

    const rect = canvas.getBoundingClientRect();
    const midX = rect.left + rect.width * 0.5;
    const midY = rect.top + rect.height * 0.5;

    // 1. Single-finger pan test (verify camera moved & scrollY === 0)
    const cam0 = window.AOE_MAP_VIEW.getCamera();
    firePtr(canvas, 'pointerdown', 1, midX + 60, midY + 40);
    firePtr(window, 'pointermove', 1, midX - 40, midY - 20);
    firePtr(window, 'pointerup', 1, midX - 40, midY - 20);
    await sleep(60);
    const cam1 = window.AOE_MAP_VIEW.getCamera();
    const panMoved = Math.hypot(cam1.x - cam0.x, cam1.y - cam0.y) > 1.5 && window.scrollY === 0;

    // Reset camera cleanly on base
    document.getElementById('btn-reset-cam').click();
    await sleep(60);

    // 2. Two-finger pinch-to-zoom test (verify zoom increases within [1.0, 2.6])
    const camPrePinch = window.AOE_MAP_VIEW.getCamera();
    firePtr(canvas, 'pointerdown', 11, midX - 40, midY);
    firePtr(canvas, 'pointerdown', 12, midX + 40, midY);
    firePtr(window, 'pointermove', 11, midX - 90, midY);
    firePtr(window, 'pointermove', 12, midX + 90, midY);
    firePtr(window, 'pointerup', 12, midX + 90, midY);
    firePtr(window, 'pointerup', 11, midX - 90, midY);
    await sleep(60);
    const camPostPinch = window.AOE_MAP_VIEW.getCamera();
    const pinchOk = camPostPinch.zoom > camPrePinch.zoom + 0.25 && camPostPinch.zoom <= 2.601;

    // Reset camera zoom to 1.0x
    document.getElementById('btn-reset-cam').click();
    await sleep(60);

    // 3. Zero-keyboard / zero-right-click Touch Box-Select -> Save Squad 1 -> Recall -> Go -> Disband
    document.getElementById('btn-box-select').click();
    await sleep(50);
    firePtr(canvas, 'pointerdown', 21, midX - 170, midY - 110);
    firePtr(window, 'pointermove', 21, midX + 170, midY + 170);
    firePtr(window, 'pointerup', 21, midX + 170, midY + 170);
    await sleep(80);
    const boxedCount = sim.selectedSquadUnitIds.length;
    const firstKeyBtn = document.querySelector('#sq-key-grid .sq-key-btn');
    if (firstKeyBtn) firstKeyBtn.click();
    await sleep(60);
    const squadSaved = Boolean(sim.squads[1] && sim.squads[1].length >= 3);
    // Tap Go then tap map destination
    document.getElementById('sq-go').click();
    await sleep(50);
    firePtr(canvas, 'pointerdown', 22, midX + 95, midY - 70);
    firePtr(window, 'pointerup', 22, midX + 95, midY - 70);
    await sleep(60);
    // Recall via Squad bar pill & Disband
    const pill = document.querySelector('#squad-bar .squad-pill');
    if (pill) pill.click();
    await sleep(50);
    document.getElementById('sq-disband').click();
    await sleep(50);
    const squadDisbanded = !sim.squads[1];

    // 4. Two-step Touch Build Placement (select Hut -> tap empty area to preview -> tap Confirm Place)
    const bCountBefore = sim.buildings.length;
    document.getElementById('btn-open-build').click();
    await sleep(60);
    const hutBtn = document.querySelector('#build-list .build-item[data-building-id="hut"]');
    if (hutBtn) hutBtn.click();
    await sleep(60);
    firePtr(canvas, 'pointerdown', 31, midX + 115, midY + 15);
    firePtr(window, 'pointerup', 31, midX + 115, midY + 15);
    await sleep(60);
    const confirmBtn = document.getElementById('btn-confirm-place');
    const previewReady = confirmBtn && !confirmBtn.classList.contains('hidden') && !confirmBtn.disabled;
    if (confirmBtn) confirmBtn.click();
    await sleep(80);
    const touchBuildOk = previewReady && sim.buildings.length === bCountBefore + 1;

    // 5. HUD Overlap & 44px Touch Target Geometry Audit
    const hudSelectors = ['.hud-top-left', '.hud-resources', '.hud-left-build', '.minimap-dock', '.hud-pop-board'];
    const rects = hudSelectors
      .map((sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 ? { sel, r } : null;
      })
      .filter(Boolean);
    let overlapPairs = [];
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i].r;
        const b = rects[j].r;
        const ox = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
        const oy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
        if (ox * oy > 4) {
          overlapPairs.push(`${rects[i].sel}×${rects[j].sel}`);
        }
      }
    }

    const touchBtns = ['#btn-exit-game', '#btn-game-audio', '#btn-game-fullscreen', '#btn-open-build', '#btn-box-select', '#btn-zoom-in', '#btn-zoom-out', '#btn-toggle-fog'];
    let minBtnH = 999;
    touchBtns.forEach((sel) => {
      const el = document.querySelector(sel);
      if (el && el.offsetHeight > 0) minBtnH = Math.min(minBtnH, Math.round(el.getBoundingClientRect().height));
    });

    // 6. Fullscreen API toggle + Anti-Virtual-Keyboard-Spoofing Shield check
    let fsToggleOk = false;
    let kbShieldOk = false;
    let enabledInputs = -1;
    if (window.AOE_FULLSCREEN) {
      await window.AOE_FULLSCREEN.enter();
      const entered = window.AOE_FULLSCREEN.isFullscreen();
      enabledInputs = Array.from(document.querySelectorAll('input, textarea')).filter(
        (el) => !el.disabled && !el.closest('[inert]')
      ).length;
      const menuInert = Boolean(document.getElementById('menu-screen')?.hasAttribute('inert'));
      kbShieldOk = window.AOE_FULLSCREEN.isGameplayShielded() && menuInert && enabledInputs === 0;
      await window.AOE_FULLSCREEN.exit();
      const exited = !window.AOE_FULLSCREEN.isFullscreen();
      fsToggleOk = entered && exited;
    }

    // 7. Audio Engine & Mute toggle check
    let audioOk = false;
    if (window.AOE_AUDIO) {
      const wasMuted = window.AOE_AUDIO.isMuted();
      window.AOE_AUDIO.setMuted(true);
      const mutedCheck = window.AOE_AUDIO.isMuted() === true;
      window.AOE_AUDIO.setMuted(false);
      const unmutedCheck = window.AOE_AUDIO.isMuted() === false;
      window.AOE_AUDIO.setMuted(wasMuted);
      audioOk = mutedCheck && unmutedCheck && window.AOE_AUDIO.getState().scene === 'battle';
    }

    const allPass =
      panMoved &&
      pinchOk &&
      boxedCount >= 3 &&
      squadSaved &&
      squadDisbanded &&
      touchBuildOk &&
      overlapPairs.length === 0 &&
      minBtnH >= 44 &&
      fsToggleOk &&
      kbShieldOk &&
      audioOk;

    window.AOE_AUDIT_RESULT = {
      viewport: `${window.innerWidth}×${window.innerHeight}`,
      panMoved,
      pinchZoom: Number(camPostPinch.zoom.toFixed(2)),
      pinchOk,
      boxedCount,
      squadSaved,
      squadDisbanded,
      touchBuildOk,
      overlapCount: overlapPairs.length,
      overlapPairs,
      minTouchBtnHeightPx: minBtnH,
      fsToggleOk,
      kbShieldOk,
      enabledInputs,
      audioOk,
      pass: allPass,
    };

    const badge = (ok) =>
      `<span style="padding:1px 6px;border-radius:4px;font-weight:700;background:${ok ? '#22543d' : '#742a2a'};color:${ok ? '#9ae6b4' : '#feb2b2'}">${ok ? 'PASS' : 'FAIL'}</span>`;
    const overlay = createOverlay(`OUTSIDE JUDGE · TABLET AUDIO & FULLSCREEN (${window.innerWidth}×${window.innerHeight})`);
    overlay.style.top = 'auto';
    overlay.style.bottom = '14px';
    overlay.style.left = '14px';
    overlay.querySelector('#audit-body').innerHTML = `
      <div style="display:grid;grid-template-columns:1fr auto;gap:3px 12px;">
        <span>1-Finger Pan &amp; 0 Scroll:</span>${badge(panMoved)}
        <span>2-Finger Pinch Zoom (${camPostPinch.zoom.toFixed(2)}×):</span>${badge(pinchOk)}
        <span>Touch Box Squad (${boxedCount}u → Save/Go/Disband):</span>${badge(boxedCount >= 3 && squadSaved && squadDisbanded)}
        <span>2-Step Touch Build Placement:</span>${badge(touchBuildOk)}
        <span>HUD Zero Overlap (${overlapPairs.length} collisions):</span>${badge(overlapPairs.length === 0)}
        <span>Min Touch Target (${minBtnH}px ≥ 44px):</span>${badge(minBtnH >= 44)}
        <span>Fullscreen Enter &amp; Exit:</span>${badge(fsToggleOk)}
        <span>Anti-KB-Spoofing Shield (${enabledInputs} active inputs):</span>${badge(kbShieldOk)}
        <span>Audio Engine &amp; Mute Sync:</span>${badge(audioOk)}
      </div>
      <div style="margin-top:6px;color:#9ae6b4;" id="audit-done-flag">TABLET_AUDIT_COMPLETE</div>
    `;
  }

  async function runBuilderAudit() {
    const SIM = window.AOE_GAME_SIM;
    const { UNIT_TYPES } = window.AOE_DATA;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const config = make10PlayerConfig('small', 'plains');
    config.playerCount = 2;
    config.players = config.players.slice(0, 2);

    window.AOE_MAP_VIEW.open(config, { mode: 'single', mySlot: 1, seed: 888999 });
    await wait(280);

    const sim = window.AOE_ACTIVE_SIM;
    const world = window.AOE_ACTIVE_WORLD;
    sim._auditNoGameOver = true;
    sim.ai = null;
    const p1 = SIM.getPlayerBySlot(sim, 1);
    p1.resources.wood = 2000;
    p1.resources.iron = 500;
    p1.resources.food = 500;
    const base = SIM.getOwnedBuildings(sim, 1, 'base')[0];
    flattenPatch(world, base.x, base.y, 18, 18);

    // 1. Mobile Build Menu Scrollability Check
    document.getElementById('btn-open-build').click();
    await wait(120);
    const buildMenuEl = document.getElementById('build-menu');
    const buildListEl = document.getElementById('build-list');
    const bmRect = buildMenuEl.getBoundingClientRect();
    const blStyle = getComputedStyle(buildListEl);
    buildListEl.scrollTop = 999;
    await wait(40);
    const buildMenuFits = bmRect.bottom <= window.innerHeight + 2 && bmRect.right <= window.innerWidth + 2;
    const buildMenuScrollOk =
      buildMenuFits &&
      (blStyle.overflowY === 'auto' || blStyle.overflowY === 'scroll') &&
      (buildListEl.scrollHeight <= buildListEl.clientHeight || buildListEl.scrollTop > 0);
    document.getElementById('btn-build-back').click();
    await wait(80);

    // 2. Setup 3 Villagers: vIdle (idle), vMiner (mine), vFarmer (farm) + completed Mine & Farm
    sim.units = sim.units.filter((u) => u.ownerSlot !== 1);
    const makeFinishedBuilding = (type, x, y) => {
      const def = SIM.getBuildingDef(type);
      const b = {
        id: `b${sim.nextBuildingId++}`,
        type,
        ownerSlot: 1,
        x,
        y,
        radius: def.radius,
        hp: def.maxHp,
        maxHp: def.maxHp,
        targetHp: def.maxHp,
        spawnQueue: 0,
        spawnTimer: 0,
        attackCooldownTimer: 0,
        facing: 1,
        underConstruction: false,
        buildProgress: 10,
        buildDuration: 10,
        builderUnitId: null,
        repairerUnitId: null,
        relocating: false,
        relocateTarget: null,
      };
      sim.buildings.push(b);
      return b;
    };
    const mineB = makeFinishedBuilding('mine', Math.round(base.x - 5), Math.round(base.y));
    const farmB = makeFinishedBuilding('farm', Math.round(base.x - 5), Math.round(base.y + 4));

    const addV = (id, x, y) => {
      const v = {
        id,
        label: id,
        type: 'villager',
        ownerSlot: 1,
        x,
        y,
        lastTileX: Math.floor(x),
        lastTileY: Math.floor(y),
        facing: 1,
        hp: UNIT_TYPES.villager.maxHp,
        maxHp: UNIT_TYPES.villager.maxHp,
        popCost: 1,
        assignedTask: null,
        state: 'idle',
        paused: false,
        targetTile: null,
        targetBuildingId: null,
        moveDest: null,
        moveMode: 'go',
        attackTargetUnitId: null,
        attackTargetBuildingId: null,
        carrying: null,
        gatherTimer: 0,
        workTimer: 0,
        trainTimer: 0,
        trainDuration: 0,
        trainIronPaid: 0,
        attackCooldownTimer: 0,
        attackAnimTimer: 0,
        hitFlashTimer: 0,
        walkPhase: 0,
        isMountedArcher: false,
        undead: false,
        undeadTimer: 0,
        undeadExpired: false,
        phalanxActive: false,
        priestMarks: {},
      };
      sim.units.push(v);
      return v;
    };
    const vIdle = addV('v_idle', base.x + 2, base.y + 1);
    const vMiner = addV('v_miner', mineB.x, mineB.y + 1);
    const vFarmer = addV('v_farmer', farmB.x, farmB.y + 1);
    SIM.assignVillagerTask(sim, vMiner.id, 'mine');
    SIM.assignVillagerTask(sim, vFarmer.id, 'farm');
    for (let i = 0; i < 40; i++) SIM.update(sim, 0.05);

    // 2b. Mobile Villager Popup Scrollability Check (place vIdle at camera center so tap hits cleanly on any screen size)
    const cam0 = window.AOE_MAP_VIEW.getCamera();
    const origVx = vIdle.x;
    const origVy = vIdle.y;
    vIdle.x = cam0.x;
    vIdle.y = cam0.y;
    const canvas = document.getElementById('world-canvas');
    const midX = window.innerWidth / 2;
    const midY = window.innerHeight / 2;
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 11, pointerType: 'touch', isPrimary: true, clientX: midX, clientY: midY }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 11, pointerType: 'touch', isPrimary: true, clientX: midX, clientY: midY }));
    await wait(120);
    const vPop = document.getElementById('villager-popup');
    const vActions = document.getElementById('vpop-actions');
    const vpRect = vPop.getBoundingClientRect();
    const vaStyle = getComputedStyle(vActions);
    vActions.scrollTop = 999;
    await wait(40);
    const vPopVisible = !vPop.classList.contains('hidden');
    const vPopScrollOk =
      vPopVisible &&
      vpRect.bottom <= window.innerHeight + 2 &&
      (vaStyle.overflowY === 'auto' || vaStyle.overflowY === 'scroll') &&
      (vActions.scrollHeight <= vActions.clientHeight || vActions.scrollTop > 0);
    SIM.deselectAll(sim);
    vPop.classList.add('hidden');
    vIdle.paused = false;
    vIdle.x = origVx;
    vIdle.y = origVy;

    // 3. Priority Dispatch (Idle -> Miner -> Farmer) & Concurrent 3 Buildings with 3 Villagers
    const r1 = SIM.placeBuilding(sim, 1, 'hut', Math.round(base.x + 5), Math.round(base.y - 3));
    const r2 = SIM.placeBuilding(sim, 1, 'hut', Math.round(base.x + 5), Math.round(base.y + 1));
    const r3 = SIM.placeBuilding(sim, 1, 'hut', Math.round(base.x + 5), Math.round(base.y + 5));
    const r4 = SIM.placeBuilding(sim, 1, 'hut', Math.round(base.x + 8), Math.round(base.y + 1));
    const priorityOk =
      r1.ok && r1.builderId === vIdle.id &&
      r2.ok && r2.builderId === vMiner.id &&
      r3.ok && r3.builderId === vFarmer.id &&
      !r4.ok;

    const startsUnderConstruction = Boolean(r1.building && r1.building.underConstruction && r1.building.buildDuration === 10);

    // 4. Advance 16s so villagers walk over, finish 10s construction, and auto-return to previous tasks
    for (let i = 0; i < 320; i++) SIM.update(sim, 0.05);
    const buildFinishAndResumeOk =
      startsUnderConstruction &&
      !r1.building.underConstruction &&
      !r2.building.underConstruction &&
      !r3.building.underConstruction &&
      vMiner.assignedTask === 'mine' &&
      vFarmer.assignedTask === 'farm';

    // 5. Building Repair (+10 HP/s)
    r1.building.hp = r1.building.maxHp - 50;
    const repRes = SIM.commandRepairBuilding(sim, 1, r1.building.id);
    const repDispatchedIdle = repRes.ok && repRes.builderId === vIdle.id;
    for (let i = 0; i < 200; i++) SIM.update(sim, 0.05);
    const repairOk = repDispatchedIdle && r1.building.hp === r1.building.maxHp;

    // 6. Building Move (5s rebuild at new spot)
    const moveDestX = Math.round(base.x + 9);
    const moveDestY = Math.round(base.y - 3);
    const moveRes = SIM.commandMoveBuilding(sim, 1, r1.building.id, moveDestX, moveDestY);
    const moveDispatchedIdle = moveRes.ok && moveRes.builderId === vIdle.id;
    for (let i = 0; i < 240; i++) SIM.update(sim, 0.05);
    const moveOk =
      moveDispatchedIdle &&
      !r1.building.underConstruction &&
      !r1.building.relocating &&
      Math.abs(r1.building.x - moveDestX) < 0.2 &&
      Math.abs(r1.building.y - moveDestY) < 0.2;

    // Leave 1 building visually mid-construction (50%) for screenshot inspection
    const demoSite = SIM.placeBuilding(sim, 1, 'archer_tower', Math.round(base.x + 2), Math.round(base.y + 4));
    if (demoSite.ok) {
      for (let i = 0; i < 120; i++) SIM.update(sim, 0.05);
    }

    const badge = (ok) =>
      `<span style="padding:1px 6px;border-radius:4px;font-weight:700;background:${ok ? '#22543d' : '#742a2a'};color:${ok ? '#9ae6b4' : '#feb2b2'}">${ok ? 'PASS' : 'FAIL'}</span>`;
    const overlay = createOverlay(`OUTSIDE JUDGE · BUILDERS & MOBILE SCROLL (${window.innerWidth}×${window.innerHeight})`);
    overlay.style.top = 'auto';
    overlay.style.bottom = '14px';
    overlay.style.left = '14px';
    overlay.querySelector('#audit-body').innerHTML = `
      <div style="display:grid;grid-template-columns:1fr auto;gap:3px 12px;">
        <span>Mobile Build Menu Scrollable:</span>${badge(buildMenuScrollOk)}
        <span>Mobile Villager Popup Scrollable:</span>${badge(vPopScrollOk)}
        <span>Priority (Idle→Miner→Farmer) &amp; X-at-Once:</span>${badge(priorityOk)}
        <span>10s Build Finish &amp; Auto-Resume Task:</span>${badge(buildFinishAndResumeOk)}
        <span>Building Repair (+10 HP/s):</span>${badge(repairOk)}
        <span>Building Move (5s Rebuild):</span>${badge(moveOk)}
      </div>
      <div style="margin-top:6px;color:#9ae6b4;" id="audit-done-flag">BUILDER_AUDIT_COMPLETE</div>
    `;
  }

  function runFloorPerfAudit() {
    const SIM = window.AOE_GAME_SIM;
    const { BUILDINGS, UNIT_TYPES } = window.AOE_DATA;
    const overlay = createOverlay('FLOOR AUDIT · 300-FRAME PER-PASS PROFILER (800 UNITS · 100 BLDGS)');
    overlay.style.maxWidth = '720px';
    const body = overlay.querySelector('#audit-body');

    function runScenario(label, mapType, keepForest, onDone) {
      const config = make10PlayerConfig('big', mapType);
      window.AOE_MAP_VIEW.open(config, { mode: 'single', mySlot: 1, seed: 202607 });
      const sim = window.AOE_ACTIVE_SIM;
      const world = window.AOE_ACTIVE_WORLD;
      const p1Base = SIM.getOwnedBuildings(sim, 1, 'base')[0];
      const cx = p1Base ? p1Base.x : 220;
      const cy = p1Base ? p1Base.y : 220;
      if (!keepForest) {
        flattenPatch(world, cx, cy, 34, 24);
      } else {
        // Reveal all tiles around viewport while preserving dense Forest trees (84% coverage)
        for (let y = Math.max(0, Math.floor(cy - 36)); y <= Math.min(world.height - 1, Math.ceil(cy + 36)); y++) {
          for (let x = Math.max(0, Math.floor(cx - 46)); x <= Math.min(world.width - 1, Math.ceil(cx + 46)); x++) {
            world.explored[y * world.width + x] = 1;
          }
        }
      }

      sim._auditNoGameOver = true;
      sim.buildings = [];
      sim.units = [];
      sim.projectiles = [];
      sim.floatingTexts = [];
      sim.ai = null;

      const allBTypes = BUILDINGS.map((b) => b.id);
      const allUTypes = ['villager', 'miner', 'melee', 'archer', 'cavalry', 'knight', 'chariot', 'spartan', 'elephant_rider', 'priest'];

      let bid = 1;
      for (let i = 0; i < 100; i++) {
        const slot = (i % 10) + 1;
        const bType = i < 10 ? 'base' : allBTypes[i % allBTypes.length];
        const def = SIM.getBuildingDef(bType);
        const col = i % 10;
        const row = Math.floor(i / 10);
        const bx = i < 50 ? cx - 23 + col * 5.0 : 40 + col * 36;
        const by = i < 50 ? cy - 16 + Math.floor(i / 10) * 7.8 : 40 + (row - 5) * 72;
        const hpRatio = i % 7 === 0 ? 0.25 : i % 5 === 0 ? 0.5 : 1.0;
        sim.buildings.push({
          id: `fb${bid++}`,
          type: bType,
          ownerSlot: slot,
          x: Math.max(6, Math.min(world.width - 6, bx)),
          y: Math.max(6, Math.min(world.height - 6, by)),
          radius: def.radius,
          hp: Math.round(def.maxHp * hpRatio),
          maxHp: def.maxHp,
          spawnQueue: bType === 'base' ? 1 : 0,
          spawnTimer: 2.2,
          attackCooldownTimer: 0,
          facing: slot % 2 === 0 ? -1 : 1,
        });
      }

      let uid = 1;
      for (let i = 0; i < 800; i++) {
        const slot = (i % 10) + 1;
        const uType = allUTypes[i % allUTypes.length];
        const def = UNIT_TYPES[uType];
        const inView = i < 420;
        const angle = (i * 2.399963) % (Math.PI * 2);
        const rad = inView ? 2.5 + Math.sqrt((i % 420) / 420) * 24 : 36 + ((i * 17) % 165);
        const ux = Math.max(5, Math.min(world.width - 5, cx + Math.cos(angle) * rad));
        const uy = Math.max(5, Math.min(world.height - 5, cy + Math.sin(angle) * rad));
        sim.units.push({
          id: `fu${uid++}`,
          label: def.name,
          type: uType,
          ownerSlot: slot,
          x: ux,
          y: uy,
          lastTileX: Math.floor(ux),
          lastTileY: Math.floor(uy),
          facing: slot % 2 === 1 ? 1 : -1,
          hp: def.maxHp,
          maxHp: def.maxHp,
          popCost: def.popCost,
          assignedTask: null,
          state: 'moving',
          targetTile: null,
          targetBuildingId: null,
          targetGoldMineId: null,
          workTimer: 0,
          gatherTimer: 0,
          trainTimer: 0,
          trainDuration: 0,
          trainIronPaid: 0,
          trainGoldPaid: 0,
          carrying: null,
          paused: false,
          moveDest: {
            x: Math.max(6, Math.min(world.width - 6, cx + Math.cos(angle + Math.PI) * (inView ? 13 : 42))),
            y: Math.max(6, Math.min(world.height - 6, cy + Math.sin(angle + Math.PI) * (inView ? 11 : 42))),
          },
          moveMode: 'go',
          attackTargetUnitId: null,
          attackTargetBuildingId: null,
          attackCooldownTimer: (i % 10) * 0.1,
          attackAnimTimer: 0,
          hitFlashTimer: 0,
          walkPhase: (i * 0.7) % (Math.PI * 2),
          isMountedArcher: uType === 'archer' && slot === 9,
          undead: false,
          undeadTimer: 0,
          undeadExpired: false,
          phalanxActive: uType === 'spartan',
          priestMarks: {},
        });
      }

      if (window.AOE_MAP_VIEW.markAllChunksDirty) window.AOE_MAP_VIEW.markAllChunksDirty();

      // Benchmark Host multiplayer snapshot serialization once at 800 units / 100 buildings
      const tSnap0 = performance.now();
      const snap = SIM.createSnapshot(sim);
      const snapStr = JSON.stringify(snap);
      const snapEncodeMs = performance.now() - tSnap0;
      const snapKB = snapStr.length / 1024;

      const prof = {
        simMs: 0,
        fxUpdateMs: 0,
        hudMinimapRebuildMs: 0,
        terrainMs: 0,
        floraMs: 0,
        sortDrawMs: 0,
        fxDrawMs: 0,
        fogMs: 0,
        minimapDrawMs: 0,
        floraDraws: 0,
        entityDraws: 0,
      };
      window.AOE_PASS_PROF = prof;

      const WARMUP = 45;
      const SAMPLES = 300;
      const rafs = [];
      const works = [];
      const draws = [];
      const buckets = {
        simMs: [],
        fxUpdateMs: [],
        hudMinimapRebuildMs: [],
        terrainMs: [],
        floraMs: [],
        sortDrawMs: [],
        fxDrawMs: [],
        fogMs: [],
        minimapDrawMs: [],
        floraDraws: [],
        entityDraws: [],
      };
      let count = 0;
      let lastTs = performance.now();
      let heapStartMB = null;

      function step(ts) {
        const dtMs = ts - lastTs;
        lastTs = ts;
        count++;
        if (count === WARMUP && performance.memory) {
          heapStartMB = performance.memory.usedJSHeapSize / (1024 * 1024);
        }
        if (count > WARMUP) {
          rafs.push(dtMs);
          works.push(window.AOE_PERF_LAST_WORK_MS || 0);
          draws.push(window.AOE_PERF_LAST_DRAW_MS || 0);
          for (const k of Object.keys(buckets)) buckets[k].push(prof[k] || 0);
        }
        if (count < WARMUP + SAMPLES) {
          if (count % 30 === 0) {
            body.textContent = `[${label}] Sampling ${Math.max(0, count - WARMUP)} / ${SAMPLES} (${sim.units.length} units)...`;
          }
          requestAnimationFrame(step);
          return;
        }

        window.AOE_PASS_PROF = null;
        const heapEndMB = performance.memory ? performance.memory.usedJSHeapSize / (1024 * 1024) : null;
        const stat = (arr) => {
          const s = [...arr].sort((a, b) => a - b);
          const avg = arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length);
          return {
            avg: Number(avg.toFixed(2)),
            p50: Number(percentile(s, 50).toFixed(2)),
            p95: Number(percentile(s, 95).toFixed(2)),
            p99: Number(percentile(s, 99).toFixed(2)),
          };
        };
        const wc = document.getElementById('world-canvas');
        const over16 = works.filter((v) => v > 16.6).length;
        const over33 = works.filter((v) => v > 33.3).length;
        const over16Raf = rafs.filter((v) => v > 16.6).length;
        const out = {
          label,
          mapType,
          unitsEnd: sim.units.length,
          buildings: sim.buildings.length,
          canvasPx: wc ? `${wc.width}x${wc.height}` : '?',
          dpr: Number((window.devicePixelRatio || 1).toFixed(2)),
          raf: stat(rafs),
          work: stat(works),
          draw: stat(draws),
          workOver16Pct: Number(((over16 / SAMPLES) * 100).toFixed(1)),
          workOver33Pct: Number(((over33 / SAMPLES) * 100).toFixed(1)),
          rafOver16Pct: Number(((over16Raf / SAMPLES) * 100).toFixed(1)),
          passes: {
            simMs: stat(buckets.simMs),
            fxUpdateMs: stat(buckets.fxUpdateMs),
            hudMinimapRebuildMs: stat(buckets.hudMinimapRebuildMs),
            terrainMs: stat(buckets.terrainMs),
            floraMs: stat(buckets.floraMs),
            sortDrawMs: stat(buckets.sortDrawMs),
            fxDrawMs: stat(buckets.fxDrawMs),
            fogMs: stat(buckets.fogMs),
            minimapDrawMs: stat(buckets.minimapDrawMs),
          },
          avgFloraDraws: Math.round(stat(buckets.floraDraws).avg),
          avgEntityDraws: Math.round(stat(buckets.entityDraws).avg),
          spriteCache: window.AOE_RENDER_SPRITES ? window.AOE_RENDER_SPRITES.getCacheStats() : null,
          heapStartMB: heapStartMB !== null ? Number(heapStartMB.toFixed(2)) : null,
          heapEndMB: heapEndMB !== null ? Number(heapEndMB.toFixed(2)) : null,
          heapDeltaMB: heapStartMB !== null && heapEndMB !== null ? Number((heapEndMB - heapStartMB).toFixed(2)) : null,
          snapKB: Number(snapKB.toFixed(1)),
          snapEncodeMs: Number(snapEncodeMs.toFixed(2)),
        };
        onDone(out);
      }
      requestAnimationFrame(step);
    }

    runScenario('A_Hills_800u', 'hills', false, (resA) => {
      runScenario('B_Forest_800u', 'forest', true, (resB) => {
        const finalReport = { A: resA, B: resB };
        window.AOE_AUDIT_RESULT = finalReport;
        body.innerHTML = `<pre id="floor-audit-json" style="margin:0;white-space:pre-wrap;font-size:10px;line-height:1.35;max-height:70vh;overflow:auto;">${JSON.stringify(finalReport, null, 2)}</pre><div id="audit-done-flag" style="margin-top:6px;color:#9ae6b4;font-weight:700;">FLOOR_AUDIT_COMPLETE</div>`;
      });
    });
  }

  function runShowcase3DAudit() {
    const SIM = window.AOE_GAME_SIM;
    const config = make10PlayerConfig('small', 'plains');
    window.AOE_MAP_VIEW.open(config, { mode: 'single', mySlot: 1, seed: 320320 });

    const sim = window.AOE_ACTIVE_SIM;
    const world = window.AOE_ACTIVE_WORLD;
    const p1Base = SIM.getOwnedBuildings(sim, 1, 'base')[0];
    const cx = p1Base ? p1Base.x : 120;
    const cy = p1Base ? p1Base.y : 120;
    flattenPatch(world, cx, cy, 26, 18);

    sim._auditNoGameOver = true;
    sim.ai = null;
    sim.buildings = [];
    sim.units = [];
    sim.projectiles = [];

    // 13 Distinct 3D Buildings in 2 crisp rows behind center
    const bTypes = [
      'base', 'hut', 'farm', 'mine', 'gold_mine', 'training_grounds', 'archery_academy',
      'horse_field', 'archer_tower', 'cart_grounds', 'agoge', 'elephant_training', 'mosque',
    ];
    bTypes.forEach((bt, idx) => {
      const def = SIM.getBuildingDef(bt);
      const row = idx < 7 ? 0 : 1;
      const col = idx < 7 ? idx : idx - 7;
      const countInRow = row === 0 ? 7 : 6;
      const bx = cx + (col - (countInRow - 1) / 2) * 4.2;
      const by = cy - 6.2 + row * 4.5;
      sim.buildings.push({
        id: `scb_${idx}`,
        type: bt,
        ownerSlot: (idx % 6) + 1,
        x: bx,
        y: by,
        radius: def.radius,
        hp: def.maxHp,
        maxHp: def.maxHp,
        spawnQueue: bt === 'base' ? 1 : 0,
        isTraining: bt === 'training_grounds' || bt === 'agoge',
      });
    });

    // 12 Distinct Articulated 3D Units in foreground (alternating marching & attacking!)
    const uSpecs = [
      { type: 'villager', slot: 1, state: 'chopping' },
      { type: 'miner', slot: 2, state: 'mining_gold' },
      { type: 'melee', slot: 1, state: 'moving', atk: 0.22 },
      { type: 'archer', slot: 3, state: 'moving', atk: 0.25 },
      { type: 'archer', slot: 4, state: 'moving', isMountedArcher: true },
      { type: 'cavalry', slot: 2, state: 'moving', atk: 0.22 },
      { type: 'knight', slot: 1, state: 'moving', atk: 0.20 },
      { type: 'chariot', slot: 5, state: 'moving', atk: 0.22 },
      { type: 'spartan', slot: 3, state: 'moving', atk: 0.24 },
      { type: 'elephant_rider', slot: 6, state: 'moving', atk: 0.22 },
      { type: 'priest', slot: 4, state: 'idle', atk: 0.28 },
      { type: 'melee', slot: 5, state: 'moving', undead: true, atk: 0.20 },
    ];
    const { UNIT_TYPES } = window.AOE_DATA;
    uSpecs.forEach((us, idx) => {
      const def = UNIT_TYPES[us.type] || { maxHp: 100 };
      const ux = cx + (idx - 5.5) * 2.25;
      const uy = cy + 4.4;
      sim.units.push({
        id: `scu_${idx}`,
        type: us.type,
        ownerSlot: us.slot,
        x: ux,
        y: uy,
        hp: def.maxHp,
        maxHp: def.maxHp,
        state: us.state,
        facing: 1,
        moveDest: { x: ux, y: uy + 6 },
        walkPhase: idx * 0.85,
        attackAnimTimer: us.atk || 0,
        hitFlashTimer: idx === 2 || idx === 6 ? 0.14 : 0,
        isMountedArcher: Boolean(us.isMountedArcher),
        undead: Boolean(us.undead),
        undeadTimer: us.undead ? 999 : 0,
      });
    });

    // Keep showcase animations continuously looping cleanly
    setInterval(() => {
      if (!window.AOE_ACTIVE_SIM) return;
      for (let i = 0; i < sim.units.length; i++) {
        const u = sim.units[i];
        u.hp = u.maxHp;
        u.x = cx + (i - 5.5) * 2.25;
        u.y = cy + 4.4;
        if (uSpecs[i].atk) u.attackAnimTimer = 0.18 + Math.sin(performance.now() * 0.006 + i) * 0.12;
      }
    }, 60);

    if (window.AOE_MAP_VIEW && window.AOE_MAP_VIEW.markAllChunksDirty) {
      window.AOE_MAP_VIEW.markAllChunksDirty();
    }
    // Zoom in slightly for crisp 13-building + 12-unit showcase inspection
    const btnIn = document.getElementById('btn-zoom-in');
    if (btnIn) btnIn.click();

    const box = createOverlay('ASTRO 3D v3.2.0 · 13 BUILDINGS + 12 UNITS SHOWCASE');
    const body = box.querySelector('#audit-body');
    setTimeout(() => {
      const s3d = window.AOE_3D_STATS || {};
      body.innerHTML = `<div>13 Sculpted Buildings · 12 Articulated Units · PBR/AO/GPU Rigging</div><div style="margin-top:4px;color:#9ae6b4;"><strong>${s3d.drawCalls || '?'} calls · ${(s3d.triangles || 0).toLocaleString()} tris · ${s3d.geometries || '?'} geoms</strong></div><div style="margin-top:4px;"><strong id="audit-done-flag">SHOWCASE_3D_READY</strong></div>`;
    }, 600);
  }

  window.addEventListener('load', () => {
    setTimeout(() => {
      if (mode === 'bench') spawnBenchWorld();
      else if (mode === 'floor') runFloorPerfAudit();
      else if (mode === 'showcase3d') runShowcase3DAudit();
      else if (mode === 'buildings') runBuildingsAudit();
      else if (mode === 'units') runUnitsAudit();
      else if (mode === 'battle') runBattleAudit();
      else if (mode === 'tablet') runTabletAudit();
      else if (mode === 'builder') runBuilderAudit();
    }, 180);
  });
})();
