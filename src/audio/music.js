/**
 * The single music player for the whole application.
 * Playback order uses a shuffled "bag": every track is played exactly once
 * per cycle, then the whole playlist is reshuffled for the next cycle.
 */

import { DEFAULT_SETTINGS } from '../storage/storage.js';
import { loadCdnTracks } from './cdnTracks.js';

/** Spec default for music volume when the caller provides none (§4). */
const FALLBACK_VOLUME = DEFAULT_SETTINGS.volume;

function clampVolume(value, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(1, Math.max(0, n));
}

/**
 * Fisher–Yates shuffle of track indices.
 * `random` is injectable so the order can be tested deterministically.
 */
export function shuffleIndices(length, random = Math.random) {
  const indices = Array.from({ length }, (_, index) => index);
  for (let i = indices.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices;
}

export class MusicPlayer {
  constructor({ random = Math.random, loadTracks = loadCdnTracks } = {}) {
    this.random = random;
    this._loadTracks = loadTracks;
    this.audio = null;
    this.tracks = [];
    this.queue = [];
    this.trackIndex = -1;
    this.lastPlayedIndex = -1;
    this.cycle = 0;
    this.enabled = false;
    this.volume = FALLBACK_VOLUME;
    this.ready = false;
    this.gestureBound = false;
    this.failures = 0;
    this.suspended = false;
    this.awaitingPlay = false;
    this.playing = false;
    this.onChange = null;
  }

  async init({ enabled = false, volume = FALLBACK_VOLUME } = {}) {
    this.enabled = Boolean(enabled);
    this.volume = clampVolume(volume, FALLBACK_VOLUME);
    await this.loadPlaylist();
    this.ready = true;
    if (this.enabled && this.tracks.length) this.tryPlay();
    this.bindGesture();
    return this.tracks.length;
  }

  async loadPlaylist() {
    this.tracks = await this._loadTracks();
    this.queue = [];
    this.failures = 0;
    this.suspended = false;
    return this.tracks.length;
  }

  ensureAudio() {
    if (this.audio) return this.audio;
    this.audio = new Audio();
    this.audio.preload = 'metadata';
    this.audio.volume = this.volume;
    this.audio.addEventListener('ended', () => {
      this.awaitingPlay = false;
      this.playing = false;
      if (this.enabled) this.next();
    });
    this.audio.addEventListener('playing', () => {
      // A track actually started: reset the failure budget for future tracks.
      this.awaitingPlay = false;
      this.playing = true;
      this.failures = 0;
    });
    this.audio.addEventListener('error', () => this.handleTrackError());
    return this.audio;
  }

  /**
   * A broken CDN file must be skipped, not retried forever.
   * Each cycle tries every track once; if nothing works, playback pauses
   * until the user enables it again instead of spinning on bad URLs.
   */
  handleTrackError() {
    if (!this.enabled || this.suspended) return;
    if (!this.awaitingPlay && !this.playing) return;
    this.awaitingPlay = false;
    this.playing = false;
    this.failures += 1;
    if (!this.tracks.length || this.failures >= this.tracks.length) {
      this.suspended = true;
      if (this.audio) {
        try {
          this.audio.pause();
        } catch {
          // ignore
        }
      }
      return;
    }
    this.next();
  }

  bindGesture() {
    if (this.gestureBound) return;
    this.gestureBound = true;
    const handler = () => {
      this.gestureBound = false;
      if (this.enabled) this.tryPlay();
      document.removeEventListener('pointerdown', handler, true);
      document.removeEventListener('keydown', handler, true);
    };
    document.addEventListener('pointerdown', handler, true);
    document.addEventListener('keydown', handler, true);
  }

  /** Start playback if possible. Autoplay restrictions are handled gracefully. */
  tryPlay() {
    if (!this.enabled || this.suspended || !this.tracks.length) return;
    const audio = this.ensureAudio();
    if (!audio.src) {
      const index = this.pickTrack();
      if (index >= 0) this.playIndex(index);
      return;
    }
    const promise = audio.play();
    if (promise && typeof promise.catch === 'function') {
      promise.catch(() => {
        // Wait for the next user gesture (handled by bindGesture).
        this.bindGesture();
      });
    }
  }

  /** Build a new shuffled cycle; avoid repeating the last track at the seam. */
  beginCycle() {
    const order = shuffleIndices(this.tracks.length, this.random);
    if (order.length > 1 && order[0] === this.trackIndex) {
      const swapAt = 1 + Math.floor(this.random() * (order.length - 1));
      [order[0], order[swapAt]] = [order[swapAt], order[0]];
    }
    this.queue = order;
    this.cycle += 1;
    return order;
  }

  /** Take the next unique track from the current shuffled cycle. */
  pickTrack() {
    if (!this.tracks.length) return -1;
    if (!this.queue.length) this.beginCycle();
    const index = this.queue.shift();
    this.trackIndex = index;
    return index;
  }

  playIndex(index) {
    if (!this.tracks[index]) return false;
    this.trackIndex = index;
    this.lastPlayedIndex = index;
    this.awaitingPlay = true;
    this.playing = false;
    const audio = this.ensureAudio();
    audio.src = this.tracks[index];
    audio.volume = this.volume;
    const promise = audio.play();
    if (promise && typeof promise.catch === 'function') {
      promise.catch(() => this.bindGesture());
    }
    return true;
  }

  next() {
    if (!this.enabled || this.suspended || !this.tracks.length) return -1;
    const index = this.pickTrack();
    if (index < 0) return -1;
    this.playIndex(index);
    return index;
  }

  start() {
    this.enabled = true;
    this.suspended = false;
    this.failures = 0;
    if (!this.ready) return;
    if (!this.tracks.length) {
      // Retry the CDN import once; never loop on a failing module.
      this.loadPlaylist().then(() => this.tryPlay()).catch(() => {});
      return;
    }
    this.tryPlay();
  }

  stop() {
    this.enabled = false;
    this.awaitingPlay = false;
    this.playing = false;
    if (!this.audio) return;
    this.audio.pause();
    try {
      this.audio.currentTime = 0;
    } catch {
      // Some browsers refuse currentTime before metadata; pause is enough.
    }
  }

  setEnabled(enabled) {
    if (enabled) this.start();
    else this.stop();
  }

  setVolume(volume) {
    this.volume = clampVolume(volume, 0);
    if (this.audio) this.audio.volume = this.volume;
  }

  destroy() {
    this.stop();
    if (this.audio) {
      this.audio.removeAttribute('src');
      try {
        this.audio.load();
      } catch {
        // ignore
      }
      this.audio = null;
    }
  }
}
