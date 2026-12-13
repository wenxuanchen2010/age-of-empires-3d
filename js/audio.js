/**
 * Procedural Medieval Web Audio Engine (BGM + Spatialized SFX) for Age of Empires 2.5D Remastered.
 * - Zero external audio assets: instant load, 100% offline/HTTPS compatible on GitHub Pages.
 * - Warm medieval synthesis (Lute/Harp, Flute, Brass Horn, War Drum/Timpani) with dynamic battle intensity.
 * - Rate-limited, polyphony-capped SFX so 600-unit battles stay crisp and never clip.
 * - Auto-unlocks strictly on first user gesture and suspends cleanly when the tab is hidden.
 */
window.AOE_AUDIO = (function () {
  const STORAGE_KEY = 'aoe_audio_prefs_v1';
  const listeners = new Set();

  let ctx = null;
  let masterGain = null;
  let bgmGain = null;
  let sfxGain = null;
  let noiseBuffer = null;

  let unlocked = false;
  let scene = 'menu'; // 'menu' | 'battle'
  let combatHeat = 0; // decays over time; >0 swells battle drums & horns
  let seqTimer = null;
  let stepIndex = 0;

  // Preferences (persisted)
  let prefs = {
    muted: false,
    bgm: true,
    sfx: true,
    volume: 0.72,
  };

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && typeof saved === 'object') {
      if (typeof saved.muted === 'boolean') prefs.muted = saved.muted;
      if (typeof saved.bgm === 'boolean') prefs.bgm = saved.bgm;
      if (typeof saved.sfx === 'boolean') prefs.sfx = saved.sfx;
      if (typeof saved.volume === 'number' && saved.volume >= 0 && saved.volume <= 1) {
        prefs.volume = saved.volume;
      }
    }
  } catch (_) {}

  // Per-SFX cooldown timestamps (ms) to prevent audio spam in large battles
  const lastPlayedAt = Object.create(null);
  const COOLDOWNS_MS = {
    click: 45,
    select: 60,
    command: 110,
    attack: 120,
    squad: 120,
    chop: 160,
    harvest: 180,
    mine: 190,
    build: 120,
    train: 160,
    sword: 85,
    arrow: 75,
    heavy: 110,
    hit_building: 130,
    rubble: 180,
    convert: 240,
    mummy: 240,
    death: 130,
    error: 220,
    warn: 600,
    victory: 1500,
    defeat: 1500,
  };

  const ICON_ON = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>`;
  const ICON_OFF = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>`;

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch (_) {}
  }

  function ensureContext() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      masterGain = ctx.createGain();
      bgmGain = ctx.createGain();
      sfxGain = ctx.createGain();

      // Gentle master compressor prevents clipping during intense 600-unit clashes
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.008;
      comp.release.value = 0.16;

      bgmGain.connect(comp);
      sfxGain.connect(comp);
      comp.connect(masterGain);
      masterGain.connect(ctx.destination);

      // Shared white noise buffer for drums, wood chops, bow whooshes, rubble
      const len = Math.floor(ctx.sampleRate * 1.2);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      applyGains();
      return ctx;
    } catch (_) {
      return null;
    }
  }

  function applyGains() {
    if (!ctx || !masterGain || !bgmGain || !sfxGain) return;
    const now = ctx.currentTime;
    const masterTarget = prefs.muted ? 0.0001 : Math.max(0.0001, prefs.volume);
    const bgmTarget = prefs.bgm ? 0.34 : 0.0001;
    const sfxTarget = prefs.sfx ? 0.82 : 0.0001;

    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(masterTarget, now, 0.04);
    bgmGain.gain.cancelScheduledValues(now);
    bgmGain.gain.setTargetAtTime(bgmTarget, now, 0.06);
    sfxGain.gain.cancelScheduledValues(now);
    sfxGain.gain.setTargetAtTime(sfxTarget, now, 0.04);
  }

  function unlock() {
    const c = ensureContext();
    if (!c) return false;
    if (c.state === 'suspended') {
      c.resume().catch(() => {});
    }
    if (!unlocked) {
      unlocked = true;
      startSequencer();
      notify();
    }
    return true;
  }

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function connectWithPan(node, dest, pan) {
    if (ctx && typeof ctx.createStereoPanner === 'function' && typeof pan === 'number' && Math.abs(pan) > 0.04) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.82, Math.min(0.82, pan));
      node.connect(panner);
      panner.connect(dest);
    } else {
      node.connect(dest);
    }
  }

  // =========================================================================
  // Medieval Instrument Voices (for BGM & Musical Fanfares)
  // =========================================================================

  function playLuteNote(time, midi, dur, vel, dest) {
    if (!ctx) return;
    const freq = midiToFreq(midi);
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(3400, freq * 5.2), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.4), time + dur);

    const g2 = ctx.createGain();
    g2.gain.value = 0.22;

    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vel, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(g);
    g.connect(dest || bgmGain);

    osc.start(time);
    osc2.start(time);
    osc.stop(time + dur + 0.04);
    osc2.stop(time + dur + 0.04);
  }

  function playFluteNote(time, midi, dur, vel, dest) {
    if (!ctx) return;
    const freq = midiToFreq(midi);
    const osc = ctx.createOscillator();
    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    vib.type = 'sine';
    vib.frequency.setValueAtTime(5.1, time);
    vibGain.gain.setValueAtTime(freq * 0.0065, time);
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, time);

    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vel, time + Math.min(0.11, dur * 0.28));
    g.gain.setValueAtTime(vel * 0.85, time + Math.max(0.12, dur - 0.12));
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(filter);
    filter.connect(g);
    g.connect(dest || bgmGain);

    osc.start(time);
    vib.start(time);
    osc.stop(time + dur + 0.05);
    vib.stop(time + dur + 0.05);
  }

  function playHornNote(time, midi, dur, vel, dest) {
    if (!ctx) return;
    const freq = midiToFreq(midi);
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(freq * 0.5, time);

    const subGain = ctx.createGain();
    subGain.gain.value = 0.42;

    filter.type = 'lowpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(380, time);
    filter.frequency.linearRampToValueAtTime(Math.min(1350, freq * 3.2), time + Math.min(0.18, dur * 0.3));
    filter.frequency.exponentialRampToValueAtTime(420, time + dur);

    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vel, time + Math.min(0.14, dur * 0.25));
    g.gain.setValueAtTime(vel * 0.82, time + Math.max(0.15, dur - 0.14));
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(filter);
    sub.connect(subGain);
    subGain.connect(filter);
    filter.connect(g);
    g.connect(dest || bgmGain);

    osc.start(time);
    sub.start(time);
    osc.stop(time + dur + 0.06);
    sub.stop(time + dur + 0.06);
  }

  function playWarDrum(time, accent, vel, dest) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const baseHz = accent ? 112 : 86;
    osc.frequency.setValueAtTime(baseHz, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.16);

    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vel, time + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.24);

    osc.connect(g);
    g.connect(dest || bgmGain);
    osc.start(time);
    osc.stop(time + 0.26);

    if (noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(accent ? 520 : 340, time);
      bp.Q.value = 1.4;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(vel * 0.26, time);
      ng.gain.exponentialRampToValueAtTime(0.0001, time + 0.07);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(dest || bgmGain);
      n.start(time);
      n.stop(time + 0.09);
    }
  }

  // =========================================================================
  // Procedural Medieval BGM Sequencer (D Dorian / D Minor)
  // =========================================================================

  // 4-bar chord roots (16 eighth-note steps per phrase, 64 steps total)
  // D Dorian progression: Dm - C - Gm/Bb - A7/Am -> Dm - F - C - Dm
  const MENU_CHORDS = [
    [50, 57, 62, 65], // Dm
    [48, 55, 60, 64], // C
    [46, 53, 58, 62], // Bb
    [45, 52, 57, 60], // Am
    [50, 57, 62, 65], // Dm
    [53, 57, 60, 65], // F
    [48, 55, 60, 64], // C
    [50, 57, 62, 69], // Dm(add5)
  ];

  // Expressive medieval flute melody (0 = rest, MIDI note otherwise, 32 eighth-note steps)
  const MENU_MELODY = [
    74, 0, 72, 0, 69, 0, 0, 67,
    69, 0, 72, 74, 72, 0, 0, 0,
    70, 0, 69, 0, 65, 0, 67, 0,
    69, 0, 0, 67, 64, 0, 0, 0,
    74, 0, 76, 0, 77, 0, 74, 0,
    72, 0, 69, 0, 72, 0, 0, 0,
    69, 0, 67, 0, 65, 0, 64, 0,
    62, 0, 0, 0, 0, 0, 0, 0,
  ];

  const BATTLE_MELODY = [
    74, 0, 74, 77, 76, 0, 74, 0,
    72, 0, 69, 72, 74, 0, 0, 0,
    77, 0, 76, 74, 72, 0, 70, 0,
    69, 0, 67, 69, 74, 0, 0, 0,
    81, 0, 79, 77, 76, 0, 74, 0,
    72, 0, 74, 76, 77, 0, 74, 0,
    70, 0, 69, 67, 65, 0, 69, 0,
    74, 0, 0, 0, 0, 0, 0, 0,
  ];

  function scheduleBgmStep() {
    if (!ctx || ctx.state !== 'running' || prefs.muted || !prefs.bgm || document.hidden) {
      return;
    }

    const now = ctx.currentTime + 0.03;
    const idx = stepIndex % 64;
    const bar = Math.floor(idx / 8); // 0..7
    const beatInBar = idx % 8; // 0..7 eighth notes
    const chord = MENU_CHORDS[bar];

    // Decay combat heat smoothly
    if (combatHeat > 0) combatHeat = Math.max(0, combatHeat - 0.055);

    const isBattle = scene === 'battle';
    const stepDur = isBattle ? 0.31 : 0.37;

    // 1. Warm Lute / Harp arpeggio
    const arpPattern = [0, 1, 2, 3, 2, 1, 3, 2];
    const arpNote = chord[arpPattern[beatInBar]];
    if (beatInBar % 2 === 0 || isBattle) {
      playLuteNote(now, arpNote, stepDur * 1.9, beatInBar === 0 ? 0.16 : 0.105, bgmGain);
    }

    // 2. Regal Brass / Horn drone on downbeats
    if (beatInBar === 0) {
      const hornVel = isBattle ? 0.10 + combatHeat * 0.08 : 0.085;
      playHornNote(now, chord[0], stepDur * 6.5, hornVel, bgmGain);
      if (isBattle && combatHeat > 0.25) {
        playHornNote(now, chord[2], stepDur * 4.2, 0.055 * combatHeat, bgmGain);
      }
    }

    // 3. Medieval Flute / Horn lead melody
    const melArr = isBattle ? BATTLE_MELODY : MENU_MELODY;
    const melNote = melArr[idx];
    if (melNote > 0) {
      if (isBattle && combatHeat > 0.45 && beatInBar % 2 === 0) {
        playHornNote(now, melNote - 12, stepDur * 1.9, 0.11, bgmGain);
      }
      playFluteNote(now, melNote, stepDur * 1.85, isBattle ? 0.125 : 0.11, bgmGain);
    }

    // 4. Tactical War Drum pulse (gentle march in battle, stronger during combat)
    if (isBattle) {
      const drumBase = 0.09 + combatHeat * 0.18;
      if (beatInBar === 0) {
        playWarDrum(now, true, drumBase, bgmGain);
      } else if (beatInBar === 4 || (combatHeat > 0.2 && (beatInBar === 3 || beatInBar === 6))) {
        playWarDrum(now, beatInBar === 4, drumBase * 0.72, bgmGain);
      }
    } else if (beatInBar === 0 && bar % 2 === 0) {
      playWarDrum(now, false, 0.055, bgmGain);
    }

    stepIndex = (stepIndex + 1) % 64;
  }

  function startSequencer() {
    if (seqTimer) clearInterval(seqTimer);
    const intervalMs = scene === 'battle' ? 310 : 370;
    seqTimer = setInterval(scheduleBgmStep, intervalMs);
  }

  // =========================================================================
  // Game SFX Synthesizer
  // =========================================================================

  function playNoiseBurst(now, dur, filterType, freq, q, vol, pan) {
    if (!ctx || !noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(freq, now);
    if (q) flt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.0001, vol), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(flt);
    flt.connect(g);
    connectWithPan(g, sfxGain, pan);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  function playTone(now, type, fStart, fEnd, dur, vol, pan) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(fStart, now);
    if (fEnd && fEnd !== fStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, fEnd), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + Math.min(0.012, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(g);
    connectWithPan(g, sfxGain, pan);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  function play(name, opts) {
    if (prefs.muted || !prefs.sfx || document.hidden) return;
    if (!unlocked) return; // Don't force AudioContext before user gesture
    const c = ensureContext();
    if (!c || c.state !== 'running') return;

    const nowMs = performance.now();
    const cd = COOLDOWNS_MS[name] || 80;
    if (lastPlayedAt[name] && nowMs - lastPlayedAt[name] < cd) return;
    lastPlayedAt[name] = nowMs;

    const pan = opts && typeof opts.pan === 'number' ? opts.pan : 0;
    const gainScale = opts && typeof opts.gain === 'number' ? Math.max(0.15, Math.min(1.2, opts.gain)) : 1;
    const jitter = 0.95 + Math.random() * 0.1;
    const t = c.currentTime;

    switch (name) {
      case 'click':
        playTone(t, 'triangle', 520 * jitter, 320 * jitter, 0.048, 0.16 * gainScale, pan);
        break;

      case 'select':
        playTone(t, 'triangle', 440 * jitter, 660 * jitter, 0.075, 0.15 * gainScale, pan);
        break;

      case 'command':
        playTone(t, 'triangle', 392 * jitter, 523 * jitter, 0.09, 0.18 * gainScale, pan);
        playTone(t + 0.055, 'sine', 587 * jitter, 587 * jitter, 0.11, 0.15 * gainScale, pan);
        break;

      case 'attack':
        playWarDrum(t, true, 0.28 * gainScale, sfxGain);
        playTone(t + 0.03, 'sawtooth', 330 * jitter, 220 * jitter, 0.11, 0.11 * gainScale, pan);
        break;

      case 'squad':
        playLuteNote(t, 62, 0.18, 0.2 * gainScale, sfxGain);
        playLuteNote(t + 0.055, 69, 0.22, 0.22 * gainScale, sfxGain);
        playLuteNote(t + 0.11, 74, 0.28, 0.24 * gainScale, sfxGain);
        break;

      case 'chop':
        playTone(t, 'triangle', 175 * jitter, 78, 0.085, 0.24 * gainScale, pan);
        playNoiseBurst(t, 0.055, 'bandpass', 1250 * jitter, 2.2, 0.14 * gainScale, pan);
        break;

      case 'harvest':
        playNoiseBurst(t, 0.07, 'highpass', 2400 * jitter, 1.0, 0.08 * gainScale, pan);
        playLuteNote(t + 0.02, 74, 0.16, 0.13 * gainScale, sfxGain);
        break;

      case 'mine':
        playTone(t, 'triangle', 1480 * jitter, 980 * jitter, 0.12, 0.14 * gainScale, pan);
        playTone(t + 0.01, 'sine', 2210 * jitter, 1820 * jitter, 0.09, 0.09 * gainScale, pan);
        break;

      case 'build':
        playTone(t, 'sine', 130, 52, 0.14, 0.34 * gainScale, pan);
        playNoiseBurst(t, 0.09, 'lowpass', 720, 1.0, 0.22 * gainScale, pan);
        playLuteNote(t + 0.06, 62, 0.22, 0.18 * gainScale, sfxGain);
        playLuteNote(t + 0.13, 69, 0.28, 0.2 * gainScale, sfxGain);
        break;

      case 'train':
        playHornNote(t, 62, 0.18, 0.15 * gainScale, sfxGain);
        playHornNote(t + 0.11, 69, 0.28, 0.18 * gainScale, sfxGain);
        break;

      case 'sword':
        notifyCombat();
        playNoiseBurst(t, 0.075, 'bandpass', 3200 * jitter, 3.0, 0.17 * gainScale, pan);
        playTone(t, 'triangle', 1120 * jitter, 520 * jitter, 0.085, 0.13 * gainScale, pan);
        break;

      case 'arrow':
        notifyCombat();
        playTone(t, 'triangle', 260 * jitter, 145, 0.065, 0.12 * gainScale, pan);
        playNoiseBurst(t + 0.015, 0.085, 'bandpass', 2100 * jitter, 1.8, 0.11 * gainScale, pan);
        break;

      case 'heavy':
        notifyCombat();
        playTone(t, 'sine', 120 * jitter, 42, 0.15, 0.32 * gainScale, pan);
        playNoiseBurst(t, 0.09, 'bandpass', 900 * jitter, 1.4, 0.18 * gainScale, pan);
        break;

      case 'hit_building':
        notifyCombat();
        playTone(t, 'triangle', 145 * jitter, 58, 0.11, 0.24 * gainScale, pan);
        playNoiseBurst(t, 0.08, 'lowpass', 620, 1.2, 0.17 * gainScale, pan);
        break;

      case 'rubble':
        notifyCombat();
        playTone(t, 'sine', 98, 34, 0.36, 0.38 * gainScale, pan);
        playNoiseBurst(t, 0.34, 'lowpass', 480, 0.8, 0.28 * gainScale, pan);
        break;

      case 'convert':
        notifyCombat();
        playFluteNote(t, 74, 0.22, 0.16 * gainScale, sfxGain);
        playFluteNote(t + 0.09, 79, 0.24, 0.17 * gainScale, sfxGain);
        playFluteNote(t + 0.18, 86, 0.36, 0.19 * gainScale, sfxGain);
        break;

      case 'mummy':
        notifyCombat();
        playTone(t, 'sawtooth', 185 * jitter, 155 * jitter, 0.34, 0.09 * gainScale, pan);
        playTone(t + 0.04, 'sine', 370 * jitter, 311 * jitter, 0.32, 0.11 * gainScale, pan);
        break;

      case 'death':
        playTone(t, 'triangle', 165 * jitter, 68, 0.12, 0.14 * gainScale, pan);
        break;

      case 'error':
        playTone(t, 'sawtooth', 195, 148, 0.12, 0.13 * gainScale, pan);
        break;

      case 'warn':
        playHornNote(t, 57, 0.22, 0.16 * gainScale, sfxGain);
        playHornNote(t + 0.16, 53, 0.3, 0.16 * gainScale, sfxGain);
        break;

      case 'victory':
        playHornNote(t, 62, 0.24, 0.22, sfxGain);
        playHornNote(t + 0.18, 66, 0.24, 0.24, sfxGain);
        playHornNote(t + 0.36, 69, 0.28, 0.26, sfxGain);
        playHornNote(t + 0.56, 74, 0.72, 0.3, sfxGain);
        playLuteNote(t + 0.56, 78, 0.72, 0.22, sfxGain);
        break;

      case 'defeat':
        playHornNote(t, 62, 0.32, 0.2, sfxGain);
        playHornNote(t + 0.28, 60, 0.32, 0.19, sfxGain);
        playHornNote(t + 0.56, 57, 0.38, 0.18, sfxGain);
        playHornNote(t + 0.88, 50, 0.8, 0.22, sfxGain);
        break;
    }
  }

  function notifyCombat() {
    combatHeat = Math.min(1, combatHeat + 0.32);
  }

  function setScene(nextScene) {
    const normalized = nextScene === 'battle' ? 'battle' : 'menu';
    if (scene === normalized) return;
    scene = normalized;
    stepIndex = 0;
    combatHeat = 0;
    if (unlocked) startSequencer();
  }

  function notify() {
    applyGains();
    syncButtons();
    const snap = getState();
    listeners.forEach((fn) => {
      try {
        fn(snap);
      } catch (_) {}
    });
  }

  function setMuted(val) {
    prefs.muted = Boolean(val);
    savePrefs();
    if (!prefs.muted) unlock();
    notify();
  }

  function toggleMute() {
    setMuted(!prefs.muted);
  }

  function setBgmEnabled(val) {
    prefs.bgm = Boolean(val);
    savePrefs();
    if (prefs.bgm && !prefs.muted) unlock();
    notify();
  }

  function setSfxEnabled(val) {
    prefs.sfx = Boolean(val);
    savePrefs();
    if (prefs.sfx && !prefs.muted) unlock();
    notify();
  }

  function setVolume(v) {
    const clamped = Math.max(0, Math.min(1, Number(v)));
    if (Number.isNaN(clamped)) return;
    prefs.volume = clamped;
    if (clamped > 0 && prefs.muted) prefs.muted = false;
    savePrefs();
    notify();
  }

  function getState() {
    return {
      muted: prefs.muted,
      bgm: prefs.bgm,
      sfx: prefs.sfx,
      volume: prefs.volume,
      unlocked,
      scene,
      contextState: ctx ? ctx.state : 'uninitialized',
    };
  }

  function syncButtons() {
    const I18N = window.AOE_I18N;
    const isAudible = !prefs.muted && (prefs.bgm || prefs.sfx);
    const label = I18N
      ? I18N.t(isAudible ? 'audio_on' : 'audio_muted')
      : isAudible
      ? 'Sound'
      : 'Muted';
    document.querySelectorAll('.btn-audio').forEach((btn) => {
      btn.classList.toggle('muted', !isAudible);
      btn.setAttribute('aria-pressed', String(isAudible));
      btn.setAttribute('title', label);
      const iconHost = btn.querySelector('.audio-icon');
      const textHost = btn.querySelector('.audio-label');
      if (iconHost) iconHost.innerHTML = isAudible ? ICON_ON : ICON_OFF;
      if (textHost) textHost.textContent = label;
    });
  }

  function bindAll() {
    document.querySelectorAll('.btn-audio').forEach((btn) => {
      if (btn.dataset.audioBound) return;
      btn.dataset.audioBound = '1';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.currentTarget.blur();
        unlock();
        toggleMute();
        if (!prefs.muted) play('click');
      });
    });
    syncButtons();
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  // Unlock audio strictly on first real user interaction
  const onFirstGesture = () => {
    unlock();
    window.removeEventListener('pointerdown', onFirstGesture, true);
    window.removeEventListener('keydown', onFirstGesture, true);
  };
  window.addEventListener('pointerdown', onFirstGesture, true);
  window.addEventListener('keydown', onFirstGesture, true);

  // Suspend when browser tab is backgrounded, resume when visible again
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) {
      if (ctx.state === 'running') ctx.suspend().catch(() => {});
    } else if (unlocked && !prefs.muted) {
      ctx.resume().catch(() => {});
    }
  });

  if (window.AOE_I18N) {
    window.AOE_I18N.subscribe(syncButtons);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindAll);
  } else {
    setTimeout(bindAll, 0);
  }

  return {
    unlock,
    play,
    notifyCombat,
    setScene,
    setMuted,
    toggleMute,
    isMuted: () => prefs.muted,
    setBgmEnabled,
    isBgmEnabled: () => prefs.bgm,
    setSfxEnabled,
    isSfxEnabled: () => prefs.sfx,
    setVolume,
    getVolume: () => prefs.volume,
    getState,
    subscribe,
    syncButtons,
    bindAll,
  };
})();
