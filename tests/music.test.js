import test from 'node:test';
import assert from 'node:assert/strict';

class FakeAudio {
  constructor() {
    this.src = '';
    this.volume = 1;
    this.paused = true;
    this.listeners = {};
  }
  addEventListener(type, handler) {
    this.listeners[type] = this.listeners[type] || [];
    this.listeners[type].push(handler);
  }
  play() {
    this.paused = false;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
  removeAttribute() {
    this.src = '';
  }
  load() {}
  emit(type) {
    for (const handler of this.listeners[type] || []) handler();
  }
}

const documentListeners = {};
globalThis.document = {
  baseURI: 'http://example.test/game/',
  addEventListener(type, handler) {
    documentListeners[type] = documentListeners[type] || [];
    documentListeners[type].push(handler);
  },
  removeEventListener(type, handler) {
    documentListeners[type] = (documentListeners[type] || []).filter((h) => h !== handler);
  },
};

let playlist = ['one.ogg', 'two.ogg', 'three.ogg'];
let fetchWorks = true;
globalThis.fetch = async () => {
  if (!fetchWorks) return { ok: false, json: async () => ({}) };
  return { ok: true, json: async () => ({ tracks: playlist }) };
};
globalThis.Audio = FakeAudio;

const { MusicPlayer } = await import('../src/audio/music.js');

test('playlist is loaded from the local assets folder', async () => {
  const player = new MusicPlayer();
  const count = await player.init({ enabled: true, volume: 0.4 });
  assert.equal(count, 10);
  assert.equal(player.tracks.length, 10);
  assert.ok(player.tracks[0].includes('track-01.mp3'));
  assert.ok(player.urlFor('one.ogg').endsWith('/game/assets/ogg/one.ogg'));
  assert.ok(player.audio);
  assert.match(player.audio.src, /cdn\.jsdelivr\.net/);
  assert.equal(player.audio.volume, 0.4);
  assert.equal(player.audio.paused, false);
  player.destroy();
});

test('enabling and disabling uses one player and actually stops', async () => {
  const player = new MusicPlayer();
  await player.init({ enabled: false, volume: 0.5 });
  assert.equal(player.audio, null);
  player.setEnabled(true);
  const audio = player.audio;
  assert.ok(audio);
  assert.ok(audio.src);
  assert.equal(audio.paused, false);
  player.setEnabled(false);
  assert.equal(audio.paused, true);
  assert.equal(player.audio, audio, 'must not create a second audio element');
  player.setEnabled(true);
  assert.equal(player.audio, audio);
  assert.equal(audio.paused, false);
  player.destroy();
});

test('volume changes are applied to the audio element', async () => {
  const player = new MusicPlayer();
  await player.init({ enabled: false, volume: 0.5 });
  player.setVolume(1.4);
  assert.equal(player.volume, 1);
  player.setVolume(0.25);
  assert.equal(player.volume, 0.25);
  player.setEnabled(true);
  assert.equal(player.audio.volume, 0.25);
  player.destroy();
});

test('next track never repeats the current one when alternatives exist', async () => {
  const player = new MusicPlayer();
  await player.init({ enabled: false, volume: 0.3 });
  player.setEnabled(true);
  const seen = new Set();
  let previous = player.trackIndex;
  seen.add(previous);
  for (let i = 0; i < 30; i += 1) {
    player.next();
    assert.notEqual(player.trackIndex, previous);
    previous = player.trackIndex;
    seen.add(previous);
  }
  assert.ok(seen.size >= 2);
  player.destroy();
});

test('missing playlist or files never breaks the game', async () => {
  fetchWorks = false;
  playlist = [];
  const player = new MusicPlayer();
  const count = await player.init({ enabled: true, volume: 0.3 });
  assert.equal(count, 10);
  assert.equal(player.tracks.length, 10);
  assert.doesNotThrow(() => player.setEnabled(true));
  assert.doesNotThrow(() => player.next());
  assert.ok(player.audio);
  player.destroy();
  fetchWorks = true;
});
