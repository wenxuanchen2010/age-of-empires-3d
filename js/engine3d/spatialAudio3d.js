/**
 * Stretch 3D Spatial Audio Engine (Web Audio API Stereo + Distance Attenuation).
 * Syncs listener orientation to the 3D RTS camera yaw & focus point so battlefield
 * clashes, arrows, and construction pan naturally across left/right stereo channels!
 */
export class SpatialAudio3D {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.focusX = 220;
    this.focusZ = 220;
    this.camYaw = 0;
    this._lastPlayMs = 0;
  }

  _ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.22;
        this.masterGain.connect(this.ctx.destination);
      } catch (_) {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(m) {
    this.muted = Boolean(m);
    if (this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : 0.22;
    }
  }

  updateListener(focusX, focusZ, camYaw) {
    this.focusX = focusX;
    this.focusZ = focusZ;
    this.camYaw = camYaw;
  }

  /**
   * Plays a lightweight procedural 3D-panned sound at world coordinates (wx, wz).
   */
  playAt(kind, wx, wz) {
    if (this.muted) return;
    const nowMs = performance.now();
    if (nowMs - this._lastPlayMs < 75) return; // Rate limit during 800-unit battles

    const dx = wx - this.focusX;
    const dz = wz - this.focusZ;
    const dist = Math.hypot(dx, dz);
    if (dist > 48) return; // Outside audible range

    const ctx = this._ensureCtx();
    if (!ctx) return;
    this._lastPlayMs = nowMs;

    // Rotate relative vector by -camYaw to derive left/right stereo pan
    const cosY = Math.cos(-this.camYaw);
    const sinY = Math.sin(-this.camYaw);
    const localX = dx * cosY - dz * sinY;
    const pan = Math.max(-0.92, Math.min(0.92, localX / 24));
    const gainVal = Math.max(0.03, 1.0 - dist / 48) * 0.42;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;

    if (kind === 'arrow') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.08);
      g.gain.setValueAtTime(gainVal * 0.65, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    } else if (kind === 'build') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.07);
      g.gain.setValueAtTime(gainVal * 0.55, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    } else {
      // Sword clash / combat hit
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340 + (Math.random() * 140), now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.06);
      g.gain.setValueAtTime(gainVal * 0.5, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    }

    osc.connect(g);
    if (panner) {
      panner.pan.setValueAtTime(pan, now);
      g.connect(panner);
      panner.connect(this.masterGain);
    } else {
      g.connect(this.masterGain);
    }

    osc.start(now);
    osc.stop(now + 0.10);
  }
}
