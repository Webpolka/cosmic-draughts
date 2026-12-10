/**
 * Tiny WebAudio sound-effects layer. The game previously had no SFX at all,
 * so the spec's SFX volume (default 0.50, §4) needs a real consumer:
 * short synthesized cues for move / capture / promotion / game end /
 * selection / error. All sounds are generated locally — no audio files,
 * no network. Failures are swallowed: audio must never break gameplay.
 */

const SFX_EVENTS = new Set(['move', 'capture', 'promote', 'win', 'loss', 'draw', 'select', 'error']);

/** Pure cue definition: [frequencyHz, startOffsetSec, durationSec, type]. */
export function sfxCue(event) {
  switch (event) {
    case 'move':
      return [[220, 0, 0.07, 'triangle']];
    case 'select':
      return [[330, 0, 0.05, 'triangle']];
    case 'capture':
      return [
        [180, 0, 0.09, 'square'],
        [120, 0.07, 0.12, 'triangle'],
      ];
    case 'promote':
      return [
        [523, 0, 0.09, 'triangle'],
        [784, 0.08, 0.14, 'triangle'],
      ];
    case 'win':
      return [
        [523, 0, 0.12, 'triangle'],
        [659, 0.1, 0.12, 'triangle'],
        [784, 0.2, 0.22, 'triangle'],
      ];
    case 'loss':
      return [
        [392, 0, 0.16, 'triangle'],
        [311, 0.14, 0.16, 'triangle'],
        [233, 0.28, 0.26, 'triangle'],
      ];
    case 'draw':
      return [
        [440, 0, 0.12, 'sine'],
        [440, 0.16, 0.2, 'sine'],
      ];
    case 'error':
      return [[140, 0, 0.12, 'sawtooth']];
    default:
      return [];
  }
}

export function isSfxEvent(event) {
  return SFX_EVENTS.has(event);
}

export class SfxPlayer {
  /**
   * @param {{ createContext?: () => object|null, volume?: number }} [options]
   * `createContext` is injectable for tests; by default the window
   * AudioContext (or webkit prefix) is used lazily on first user gesture.
   */
  constructor({ createContext, volume = 0.5 } = {}) {
    this._createContext = createContext || null;
    this.context = null;
    this.volume = Math.min(1, Math.max(0, Number(volume) || 0));
    this.enabled = true;
  }

  setVolume(volume) {
    const n = Number(volume);
    this.volume = Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
  }

  ensureContext() {
    if (this.context) return this.context;
    try {
      const factory =
        this._createContext ||
        (typeof window !== 'undefined'
          ? window.AudioContext || window.webkitAudioContext
          : null);
      if (!factory) return null;
      this.context = typeof factory === 'function' && !this._createContext ? new factory() : factory();
    } catch {
      this.context = null;
    }
    return this.context;
  }

  /** @returns {boolean} true when a cue was scheduled */
  play(event) {
    if (!this.enabled || this.volume <= 0 || !isSfxEvent(event)) return false;
    const ctx = this.ensureContext();
    if (!ctx) return false;
    try {
      if (typeof ctx.resume === 'function') {
        const resumed = ctx.resume();
        if (resumed && typeof resumed.catch === 'function') resumed.catch(() => {});
      }
      const now = typeof ctx.currentTime === 'number' ? ctx.currentTime : 0;
      const master = ctx.createGain ? ctx.createGain() : null;
      if (master) {
        master.gain.value = this.volume;
        if (typeof master.connect === 'function') master.connect(ctx.destination);
      }
      let scheduled = false;
      for (const [freq, offset, duration, type] of sfxCue(event)) {
        if (typeof ctx.createOscillator !== 'function') break;
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = freq;
        const start = now + offset;
        if (master && typeof osc.connect === 'function') osc.connect(master);
        else if (typeof osc.connect === 'function') osc.connect(ctx.destination);
        if (typeof osc.start === 'function') osc.start(start);
        if (typeof osc.stop === 'function') osc.stop(start + duration);
        scheduled = true;
      }
      return scheduled;
    } catch {
      return false;
    }
  }
}
