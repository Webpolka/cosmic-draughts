/**
 * The single music player for the whole application.
 * Tracks are loaded from the GitHub CDN (jsDelivr).
 */

const CDN_TRACKS = [
  'https://cdn.jsdelivr.net/gh/Webpolka/cosmic-game-assets@v1.0.0/music/track-01.mp3',
  'https://cdn.jsdelivr.net/gh/Webpolka/cosmic-game-assets@v1.0.0/music/track-02.mp3',
  'https://cdn.jsdelivr.net/gh/Webpolka/cosmic-game-assets@v1.0.0/music/track-03.mp3',
  'https://cdn.jsdelivr.net/gh/Webpolka/cosmic-game-assets@v1.0.0/music/track-04.mp3',
  'https://cdn.jsdelivr.net/gh/Webpolka/cosmic-game-assets@v1.0.0/music/track-05.mp3',
  'https://cdn.jsdelivr.net/gh/Webpolka/cosmic-game-assets@v1.0.0/music/track-06.mp3',
  'https://cdn.jsdelivr.net/gh/Webpolka/cosmic-game-assets@v1.0.0/music/track-07.mp3',
  'https://cdn.jsdelivr.net/gh/Webpolka/cosmic-game-assets@v1.0.0/music/track-08.mp3',
  'https://cdn.jsdelivr.net/gh/Webpolka/cosmic-game-assets@v1.0.0/music/track-09.mp3',
  'https://cdn.jsdelivr.net/gh/Webpolka/cosmic-game-assets@v1.0.0/music/track-10.mp3',
];
export class MusicPlayer {
  constructor() {
    this.audio = null;
    this.tracks = [];
    this.trackIndex = -1;
    this.enabled = false;
    this.volume = 0.45;
    this.ready = false;
    this.gestureBound = false;
    this.onChange = null;
  }

  urlFor(file) {
    if (typeof file === 'string' && /^https?:\/\//i.test(file)) return file;
    return new URL(`assets/ogg/${encodeURIComponent(file)}`, document.baseURI).href;
  }

  async init({ enabled = false, volume = 0.45 } = {}) {
    this.enabled = Boolean(enabled);
    this.volume = Math.min(1, Math.max(0, Number(volume) || 0.45));
    await this.loadPlaylist();
    this.ready = true;
    if (this.enabled && this.tracks.length) this.tryPlay();
    this.bindGesture();
    return this.tracks.length;
  }

  async loadPlaylist() {
    this.tracks = CDN_TRACKS.slice();
  }

  ensureAudio() {
    if (this.audio) return this.audio;
    this.audio = new Audio();
    this.audio.preload = 'metadata';
    this.audio.volume = this.volume;
    this.audio.addEventListener('ended', () => {
      if (this.enabled) this.next();
    });
    this.audio.addEventListener('error', () => {
      // A missing file must never break the game; try the next one.
      if (this.enabled && this.tracks.length > 1) this.next();
    });
    return this.audio;
  }

  bindGesture() {
    if (this.gestureBound) return;
    this.gestureBound = true;
    const handler = () => {
      if (this.enabled) this.tryPlay();
      document.removeEventListener('pointerdown', handler, true);
      document.removeEventListener('keydown', handler, true);
    };
    document.addEventListener('pointerdown', handler, true);
    document.addEventListener('keydown', handler, true);
  }

  /** Start playback if possible. Autoplay restrictions are handled gracefully. */
  tryPlay() {
    if (!this.enabled || !this.tracks.length) return;
    const audio = this.ensureAudio();
    if (!audio.src) {
      // Pick and load the first track, then start it.
      this.playIndex(this.pickTrack());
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

  pickTrack(avoidIndex = this.trackIndex) {
    if (!this.tracks.length) return -1;
    let index = Math.floor(Math.random() * this.tracks.length);
    if (this.tracks.length > 1) {
      let guard = 0;
      while (index === avoidIndex && guard < 20) {
        index = Math.floor(Math.random() * this.tracks.length);
        guard += 1;
      }
    }
    this.trackIndex = index;
    return index;
  }

  playIndex(index) {
    if (!this.tracks[index]) return;
    this.trackIndex = index;
    const audio = this.ensureAudio();
    audio.src = this.urlFor(this.tracks[index]);
    audio.volume = this.volume;
    const promise = audio.play();
    if (promise && typeof promise.catch === 'function') {
      promise.catch(() => this.bindGesture());
    }
  }

  next() {
    if (!this.tracks.length) return;
    this.playIndex(this.pickTrack());
  }

  start() {
    this.enabled = true;
    if (!this.ready) return;
    if (!this.tracks.length) {
      this.loadPlaylist().then(() => this.tryPlay());
      return;
    }
    this.tryPlay();
  }

  stop() {
    this.enabled = false;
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
    this.volume = Math.min(1, Math.max(0, Number(volume) || 0));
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
