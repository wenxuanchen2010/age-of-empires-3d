/**
 * Zero-Allocation Pooled Particle, Slash Arc, Beam & Death Ghost FX Engine
 *
 * Pre-allocates fixed object pools so combat with 600+ units creates zero GC churn.
 * Consumes sim.visualEvents emitted by gameSim.js plus ambient emitters (dust, smoke, fire).
 */
window.AOE_RENDER_FX = (function () {
  const MAX_PARTICLES = 480;
  const MAX_SLASHES = 72;
  const MAX_BEAMS = 24;
  const MAX_DEATHS = 48;

  // Fixed pre-allocated pools
  const particles = new Array(MAX_PARTICLES);
  for (let i = 0; i < MAX_PARTICLES; i++) {
    particles[i] = {
      active: false,
      kind: 0, // 0=dust/smoke, 1=spark/hit, 2=flame, 3=chip, 4=mummy_wisp
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      age: 0,
      life: 0.5,
      size: 0.14,
      grow: 0,
      color: '#ffffff',
      alpha: 1,
    };
  }
  let pCursor = 0;

  const slashes = new Array(MAX_SLASHES);
  for (let i = 0; i < MAX_SLASHES; i++) {
    slashes[i] = {
      active: false,
      x: 0,
      y: 0,
      angle: 0,
      age: 0,
      life: 0.22,
      radius: 0.85,
      color: '#f8fafc',
      isHeavy: false,
    };
  }
  let sCursor = 0;

  const beams = new Array(MAX_BEAMS);
  for (let i = 0; i < MAX_BEAMS; i++) {
    beams[i] = {
      active: false,
      x: 0,
      y: 0,
      age: 0,
      life: 0.9,
      color: '#c084fc',
      isMummy: false,
    };
  }
  let bCursor = 0;

  const deaths = new Array(MAX_DEATHS);
  for (let i = 0; i < MAX_DEATHS; i++) {
    deaths[i] = {
      active: false,
      x: 0,
      y: 0,
      age: 0,
      life: 0.65,
      visualKey: 'melee',
      colorHex: '#2b6cb0',
      facing: 1,
    };
  }
  let dCursor = 0;

  let ambientAccum = 0;

  function clear() {
    for (let i = 0; i < MAX_PARTICLES; i++) particles[i].active = false;
    for (let i = 0; i < MAX_SLASHES; i++) slashes[i].active = false;
    for (let i = 0; i < MAX_BEAMS; i++) beams[i].active = false;
    for (let i = 0; i < MAX_DEATHS; i++) deaths[i].active = false;
    ambientAccum = 0;
  }

  function spawnParticle(kind, x, y, vx, vy, life, size, grow, color, alpha = 0.9) {
    const p = particles[pCursor];
    pCursor = (pCursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.age = 0;
    p.life = life;
    p.size = size;
    p.grow = grow;
    p.color = color;
    p.alpha = alpha;
  }

  function spawnSlash(x, y, angle, unitType, color) {
    const s = slashes[sCursor];
    sCursor = (sCursor + 1) % MAX_SLASHES;
    s.active = true;
    s.x = x;
    s.y = y;
    s.angle = angle;
    s.age = 0;
    s.life = unitType === 'elephant_rider' || unitType === 'chariot' ? 0.28 : 0.20;
    s.radius =
      unitType === 'elephant_rider' ? 1.25 : unitType === 'chariot' || unitType === 'knight' ? 1.05 : 0.8;
    s.color = unitType === 'spartan' ? '#fde047' : color || '#f8fafc';
    s.isHeavy = unitType === 'elephant_rider' || unitType === 'knight' || unitType === 'chariot';
  }

  function spawnBeam(x, y, color, isMummy) {
    const b = beams[bCursor];
    bCursor = (bCursor + 1) % MAX_BEAMS;
    b.active = true;
    b.x = x;
    b.y = y;
    b.age = 0;
    b.life = isMummy ? 0.65 : 0.95;
    b.color = color;
    b.isMummy = Boolean(isMummy);
  }

  function spawnDeath(ev) {
    const d = deaths[dCursor];
    dCursor = (dCursor + 1) % MAX_DEATHS;
    d.active = true;
    d.x = ev.x;
    d.y = ev.y;
    d.age = 0;
    d.life = 0.62;
    d.visualKey = ev.undead ? 'mummy' : ev.type === 'archer' && ev.isMountedArcher ? 'mounted_archer' : ev.type;
    d.colorHex = ev.colorHex || '#888888';
    d.facing = ev.facing || 1;
  }

  function ingestSimEvents(sim, viewMinX, viewMaxX, viewMinY, viewMaxY) {
    if (!sim || !sim.visualEvents || sim.visualEvents.length === 0) return;
    const evs = sim.visualEvents;
    const AUDIO = window.AOE_AUDIO;
    const hasView = typeof viewMinX === 'number' && typeof viewMaxX === 'number' && viewMaxX > viewMinX;
    const viewMidX = hasView ? (viewMinX + viewMaxX) * 0.5 : 0;
    const viewHalfW = hasView ? Math.max(4, (viewMaxX - viewMinX) * 0.5) : 16;

    const triggerSpatialSfx = (sfxName, ex, ey, baseGain) => {
      if (!AUDIO) return;
      if (hasView) {
        const margin = 4;
        if (ex < viewMinX - margin || ex > viewMaxX + margin || ey < viewMinY - margin || ey > viewMaxY + margin) {
          return;
        }
        const pan = (ex - viewMidX) / viewHalfW;
        AUDIO.play(sfxName, { pan, gain: baseGain || 0.85 });
      } else {
        AUDIO.play(sfxName, { gain: baseGain || 0.8 });
      }
    };

    for (let i = 0; i < evs.length; i++) {
      const ev = evs[i];
      if (ev.kind === 'slash') {
        spawnSlash(ev.x, ev.y, ev.angle, ev.unitType, ev.color);
        const heavy = ev.unitType === 'cavalry' || ev.unitType === 'knight' || ev.unitType === 'chariot' || ev.unitType === 'elephant';
        triggerSpatialSfx(heavy ? 'heavy' : 'sword', ev.x, ev.y, heavy ? 0.85 : 0.72);
      } else if (ev.kind === 'hit') {
        const count = ev.isCrit ? 5 : 3;
        for (let k = 0; k < count; k++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 1.6 + Math.random() * 2.8;
          spawnParticle(
            1,
            ev.x,
            ev.y - 0.35,
            Math.cos(a) * sp,
            Math.sin(a) * sp - 1.2,
            0.22 + Math.random() * 0.14,
            ev.isCrit ? 0.14 : 0.1,
            -0.12,
            ev.isCrit ? '#fde047' : '#fff7ed',
            0.95
          );
        }
      } else if (ev.kind === 'hit_building') {
        triggerSpatialSfx('hit_building', ev.x, ev.y, 0.72);
        for (let k = 0; k < 4; k++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 1.2 + Math.random() * 2.2;
          spawnParticle(
            3,
            ev.x + (Math.random() - 0.5) * 0.9,
            ev.y - 0.4,
            Math.cos(a) * sp,
            Math.sin(a) * sp - 1.0,
            0.35 + Math.random() * 0.2,
            0.13,
            -0.06,
            k % 2 === 0 ? '#cbd5e1' : '#a89f8b',
            0.88
          );
        }
      } else if (ev.kind === 'chips') {
        triggerSpatialSfx(ev.color === '#e53e3e' ? 'harvest' : 'chop', ev.x, ev.y, 0.55);
        for (let k = 0; k < 5; k++) {
          const a = Math.random() * Math.PI * 2;
          spawnParticle(
            3,
            ev.x,
            ev.y - 0.25,
            Math.cos(a) * (1.0 + Math.random() * 1.5),
            -1.4 - Math.random() * 1.3,
            0.42,
            0.12,
            -0.05,
            ev.color || '#b47c48',
            0.92
          );
        }
      } else if (ev.kind === 'convert') {
        triggerSpatialSfx('convert', ev.x, ev.y, 0.95);
        spawnBeam(ev.x, ev.y, '#c084fc', false);
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2;
          spawnParticle(
            4,
            ev.x + Math.cos(a) * 0.35,
            ev.y - 0.2,
            Math.cos(a) * 0.8,
            -2.4 - Math.random() * 1.5,
            0.75,
            0.16,
            0.08,
            k % 2 === 0 ? '#e9d5ff' : '#f2d586',
            0.95
          );
        }
      } else if (ev.kind === 'mummy') {
        triggerSpatialSfx('mummy', ev.x, ev.y, 0.9);
        spawnBeam(ev.x, ev.y, '#34d399', true);
        for (let k = 0; k < 8; k++) {
          const a = Math.random() * Math.PI * 2;
          spawnParticle(
            4,
            ev.x,
            ev.y - 0.2,
            Math.cos(a) * 1.3,
            -1.6 - Math.random() * 1.2,
            0.55,
            0.15,
            0.08,
            k % 2 === 0 ? '#34d399' : '#f6e05e',
            0.9
          );
        }
      } else if (ev.kind === 'death') {
        triggerSpatialSfx('death', ev.x, ev.y, 0.65);
        spawnDeath(ev);
      } else if (ev.kind === 'rubble') {
        triggerSpatialSfx('rubble', ev.x, ev.y, 0.95);
        for (let k = 0; k < 14; k++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 1.4 + Math.random() * 3.4;
          spawnParticle(
            k % 3 === 0 ? 2 : 0,
            ev.x + (Math.random() - 0.5) * 1.2,
            ev.y + (Math.random() - 0.5) * 0.7,
            Math.cos(a) * sp,
            -1.4 - Math.random() * 2.1,
            0.65 + Math.random() * 0.45,
            0.22 + Math.random() * 0.2,
            0.25,
            k % 3 === 0 ? '#f97316' : '#57534e',
            0.85
          );
        }
      } else if (ev.kind === 'arrow_shot') {
        triggerSpatialSfx('arrow', ev.x, ev.y, 0.62);
      }
    }
    evs.length = 0;
  }

  function update(sim, dt, viewMinX, viewMaxX, viewMinY, viewMaxY) {
    const stepDt = Math.min(dt, 0.06);
    ingestSimEvents(sim, viewMinX, viewMaxX, viewMinY, viewMaxY);

    // Emit subtle ambient particles ONLY for entities inside the current viewport!
    ambientAccum += stepDt;
    if (ambientAccum >= 0.09 && sim) {
      ambientAccum = 0;

      // Building ambient smoke (producing), grey damage smoke (<60% HP), and flames (<30% HP)
      const blds = sim.buildings;
      for (let i = 0; i < blds.length; i++) {
        const b = blds[i];
        if (b.x < viewMinX - 2 || b.x > viewMaxX + 2 || b.y < viewMinY - 2 || b.y > viewMaxY + 2) continue;
        const hpRatio = b.maxHp > 0 ? b.hp / b.maxHp : 1;

        if (hpRatio < 0.3) {
          // Intense crackling flames + bright sparks + dark smoke
          spawnParticle(
            2,
            b.x + (Math.random() - 0.5) * b.radius * 1.15,
            b.y - 0.35 + (Math.random() - 0.5) * 0.4,
            (Math.random() - 0.5) * 0.5,
            -1.8 - Math.random() * 1.2,
            0.48 + Math.random() * 0.22,
            0.24,
            -0.18,
            Math.random() < 0.5 ? '#ff6b1a' : '#fde047',
            0.94
          );
          if (Math.random() < 0.65) {
            spawnParticle(
              0,
              b.x + (Math.random() - 0.5) * b.radius,
              b.y - 0.7,
              0.35 + (Math.random() - 0.5) * 0.3,
              -1.45 - Math.random() * 0.6,
              0.95,
              0.24,
              0.36,
              '#3f3a36',
              0.52
            );
          }
        } else if (hpRatio < 0.6) {
          // Steady grey damage smoke plume
          if (Math.random() < 0.6) {
            spawnParticle(
              0,
              b.x + (Math.random() - 0.5) * b.radius * 0.85,
              b.y - 0.55,
              0.28 + (Math.random() - 0.5) * 0.25,
              -1.2 - Math.random() * 0.45,
              0.95,
              0.20,
              0.32,
              '#6b6660',
              0.46
            );
          }
        } else if ((b.spawnQueue > 0 || b.type === 'mine') && Math.random() < 0.28) {
          // Warm hearth chimney smoke for active bases/mines
          spawnParticle(
            0,
            b.x + b.radius * 0.22,
            b.y - b.radius * 0.9,
            0.35,
            -1.05,
            0.9,
            0.14,
            0.24,
            '#e7e2d8',
            0.34
          );
        }
      }

      // Stride dust puffs for moving units & spectral wisps for Egyptian Mummies
      const units = sim.units;
      let dustEmitted = 0;
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        if (u.x < viewMinX - 1 || u.x > viewMaxX + 1 || u.y < viewMinY - 1 || u.y > viewMaxY + 1) continue;

        if (u.undead && Math.random() < 0.45) {
          spawnParticle(
            4,
            u.x + (Math.random() - 0.5) * 0.45,
            u.y - 0.2,
            (Math.random() - 0.5) * 0.4,
            -1.35,
            0.48,
            0.13,
            0.05,
            Math.random() < 0.5 ? '#34d399' : '#f2d586',
            0.8
          );
        }

        if (
          dustEmitted < 14 &&
          (u.state === 'moving' || u.state === 'returning' || u.state === 'moving_to_resource') &&
          Math.random() < 0.22
        ) {
          dustEmitted++;
          const heavy = u.type === 'cavalry' || u.type === 'knight' || u.type === 'chariot' || u.type === 'elephant_rider';
          spawnParticle(
            0,
            u.x - (u.facing || 1) * 0.22,
            u.y + 0.14,
            -(u.facing || 1) * 0.35,
            -0.35 - Math.random() * 0.25,
            0.42,
            heavy ? 0.17 : 0.11,
            0.16,
            '#d6c6a5',
            heavy ? 0.45 : 0.32
          );
        }
      }
    }

    // Advance pools
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = particles[i];
      if (!p.active) continue;
      p.age += stepDt;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }
      p.x += p.vx * stepDt;
      p.y += p.vy * stepDt;
      if (p.kind === 1 || p.kind === 3) p.vy += 4.2 * stepDt; // gravity on sparks & wood chips
    }

    for (let i = 0; i < MAX_SLASHES; i++) {
      const s = slashes[i];
      if (!s.active) continue;
      s.age += stepDt;
      if (s.age >= s.life) s.active = false;
    }

    for (let i = 0; i < MAX_BEAMS; i++) {
      const b = beams[i];
      if (!b.active) continue;
      b.age += stepDt;
      if (b.age >= b.life) b.active = false;
    }

    for (let i = 0; i < MAX_DEATHS; i++) {
      const d = deaths[i];
      if (!d.active) continue;
      d.age += stepDt;
      if (d.age >= d.life) d.active = false;
    }
  }

  function getActiveDeaths() {
    return deaths;
  }

  function drawDeathGhost(ctx, d, sx, sy, tilePx, SPR) {
    const t = Math.min(1, d.age / d.life);
    const spr = SPR.getUnitSprite(d.visualKey, d.colorHex, d.facing, 'idle0', false);
    const scale = tilePx / (SPR.BASE_PPW * SPR.SUPERSAMPLE);
    const dw = spr.canvas.width * scale;
    const dh = spr.canvas.height * scale;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t) * 0.85;
    ctx.translate(sx, sy);
    ctx.rotate(d.facing * t * 1.45);
    ctx.scale(1, Math.max(0.25, 1 - t * 0.5));
    ctx.drawImage(spr.canvas, -spr.anchorX * scale, -spr.anchorY * scale, dw, dh);
    ctx.restore();
  }

  function drawProjectiles(ctx, sim, camX, camY, halfW, halfH, tilePx) {
    if (!sim || !sim.projectiles || sim.projectiles.length === 0) return;
    const list = sim.projectiles;
    for (let i = 0; i < list.length; i++) {
      const pr = list[i];
      const sx = halfW + (pr.x - camX) * tilePx;
      const sy = halfH + (pr.y - camY) * tilePx;
      if (sx < -40 || sx > halfW * 2 + 40 || sy < -40 || sy > halfH * 2 + 40) continue;

      if (pr.attackerType === 'priest') {
        // Persian Priest Violet-Gold Mystic Conversion Orb + shimmering tail
        const r = Math.max(3.5, tilePx * 0.2);
        ctx.save();
        ctx.translate(sx, sy - tilePx * 0.35);
        // Trailing violet ribbon
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
        ctx.lineWidth = r * 0.9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-Math.cos(pr.angle) * tilePx * 0.75, -Math.sin(pr.angle) * tilePx * 0.75);
        ctx.stroke();

        ctx.fillStyle = 'rgba(168, 85, 247, 0.42)';
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f3e8ff';
        ctx.strokeStyle = '#d69e2e';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else {
        // Parabolic arrow arc height based on travel progress
        let arcLift = tilePx * 0.38;
        if (typeof pr.startX === 'number' && typeof pr.destX === 'number') {
          const total = Math.hypot(pr.destX - pr.startX, pr.destY - pr.startY);
          const done = Math.hypot(pr.x - pr.startX, pr.y - pr.startY);
          if (total > 0.4) {
            const p = Math.max(0, Math.min(1, done / total));
            arcLift = Math.sin(p * Math.PI) * Math.min(tilePx * 1.45, total * tilePx * 0.26) + tilePx * 0.22;
          }
        }
        const len = Math.max(9, tilePx * 0.56);

        // Ground shadow beneath airborne arrow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 2, len * 0.35, 1.8, pr.angle, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(sx, sy - arcLift);
        ctx.rotate(pr.angle);
        // Translucent motion streak behind fletching
        ctx.strokeStyle = 'rgba(255, 248, 220, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-len * 1.35, 0);
        ctx.lineTo(-len * 0.4, 0);
        ctx.stroke();

        // Wooden arrow shaft
        ctx.strokeStyle = '#6b421c';
        ctx.lineWidth = Math.max(1.8, tilePx * 0.08);
        ctx.beginPath();
        ctx.moveTo(-len * 0.5, 0);
        ctx.lineTo(len * 0.5, 0);
        ctx.stroke();

        // Steel arrowhead
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(len * 0.65, 0);
        ctx.lineTo(len * 0.28, -2.6);
        ctx.lineTo(len * 0.28, 2.6);
        ctx.closePath();
        ctx.fill();

        // Crisp white/red feather fletching
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(-len * 0.55, 0);
        ctx.lineTo(-len * 0.28, -2.8);
        ctx.lineTo(-len * 0.16, 0);
        ctx.lineTo(-len * 0.28, 2.8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawOverlayFx(ctx, camX, camY, halfW, halfH, tilePx) {
    // 1. Slash Arcs (crisp curved steel/gold sweep)
    for (let i = 0; i < MAX_SLASHES; i++) {
      const s = slashes[i];
      if (!s.active) continue;
      const sx = halfW + (s.x - camX) * tilePx;
      const sy = halfH + (s.y - camY) * tilePx - tilePx * 0.25;
      if (sx < -60 || sx > halfW * 2 + 60 || sy < -60 || sy > halfH * 2 + 60) continue;
      const t = s.age / s.life;
      const alpha = (1 - t) * 0.92;
      const rad = s.radius * tilePx * (0.75 + t * 0.35);

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(s.angle);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2.2, tilePx * (s.isHeavy ? 0.19 : 0.13) * (1 - t * 0.5));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, rad, -0.95 + t * 0.4, 0.95);
      ctx.stroke();

      ctx.strokeStyle = s.color;
      ctx.lineWidth = Math.max(1.2, tilePx * 0.08 * (1 - t * 0.4));
      ctx.beginPath();
      ctx.arc(0, 0, rad * 0.84, -0.75 + t * 0.3, 0.8);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Conversion Light Pillars & Mummy Summon Pillars
    for (let i = 0; i < MAX_BEAMS; i++) {
      const b = beams[i];
      if (!b.active) continue;
      const sx = halfW + (b.x - camX) * tilePx;
      const sy = halfH + (b.y - camY) * tilePx;
      if (sx < -80 || sx > halfW * 2 + 80 || sy < -160 || sy > halfH * 2 + 80) continue;
      const t = b.age / b.life;
      const alpha = Math.sin((1 - t) * Math.PI * 0.5) * 0.78;
      const bw = tilePx * (b.isMummy ? 0.8 : 1.05) * (1 - t * 0.3);
      const bh = tilePx * (b.isMummy ? 2.6 : 4.2);

      ctx.save();
      ctx.globalAlpha = alpha;
      const grad = ctx.createLinearGradient(sx, sy, sx, sy - bh);
      grad.addColorStop(0, b.color);
      grad.addColorStop(0.55, b.isMummy ? '#f6e05e' : '#f3e8ff');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(sx - bw * 0.5, sy - bh, bw, bh);

      // Expanding ground halo ring
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(sx, sy, tilePx * (0.4 + t * 0.9), tilePx * (0.2 + t * 0.45), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Pooled Particles (smoke, flames, hit sparks, wood chips, wisps)
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = particles[i];
      if (!p.active) continue;
      const sx = halfW + (p.x - camX) * tilePx;
      const sy = halfH + (p.y - camY) * tilePx;
      if (sx < -30 || sx > halfW * 2 + 30 || sy < -30 || sy > halfH * 2 + 30) continue;
      const t = p.age / p.life;
      const rad = Math.max(1.2, (p.size + p.grow * t) * tilePx);

      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - t) * p.alpha);
      ctx.fillStyle = p.color;
      if (p.kind === 3) {
        // Rotating square chip/splinter
        ctx.fillRect(sx - rad, sy - rad, rad * 1.9, rad * 1.4);
      } else {
        ctx.beginPath();
        ctx.arc(sx, sy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  return {
    clear,
    update,
    getActiveDeaths,
    drawDeathGhost,
    drawProjectiles,
    drawOverlayFx,
  };
})();
