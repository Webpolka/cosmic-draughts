import test from 'node:test';
import assert from 'node:assert/strict';

class FakeAudio {
  constructor() {
    this.src = '';
    this.volume = 1;
    this.paused = true;
    this.preload = '';
    this.currentTime = 0;
    this.listeners = {};
    this.playCalls = 0;
  }
  addEventListener(type, handler) {
    this.listeners[type] = this.listeners[type] || [];
    this.listeners[type].push(handler);
  }
  play() {
    this.playCalls += 1;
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
globalThis.Audio = FakeAudio;

const { MusicPlayer, shuffleIndices } = await import('../src/audio/music.js');
const { MUSIC_TRACKS } = await import('../src/audio/musicTracks.js');

/** Deterministic PRNG so shuffle behaviour can be asserted reliably. */
function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function sortedIndices(length) {
  return Array.from({ length }, (_, index) => index);
}

test('16 CDN tracks are used and the old embedded list is gone', async () => {
  assert.equal(MUSIC_TRACKS.length, 16);
  assert.equal(new Set(MUSIC_TRACKS).size, 16);
  for (const url of MUSIC_TRACKS) {
    assert.match(url, /cdn\.jsdelivr\.net/);
    assert.match(url, /@v1\.0\.1\/music\/track-\d{2}\.mp3$/);
  }

  const player = new MusicPlayer({ random: seeded(1) });
  const count = await player.init({ enabled: true, volume: 0.4 });
  assert.equal(count, 16);
  assert.equal(player.tracks.length, 16);
  assert.deepEqual(player.tracks, MUSIC_TRACKS.slice());
  assert.ok(player.audio);
  assert.match(player.audio.src, /cdn\.jsdelivr\.net/);
  assert.equal(player.audio.volume, 0.4);
  assert.equal(player.audio.paused, false);
  player.destroy();
});

test('shuffleIndices returns every index exactly once', () => {
  const random = seeded(42);
  for (let run = 0; run < 20; run += 1) {
    const order = shuffleIndices(16, random);
    assert.deepEqual([...order].sort((a, b) => a - b), sortedIndices(16));
  }
});

test('a full cycle plays all 16 tracks without repeats', async () => {
  const player = new MusicPlayer({ random: seeded(7) });
  await player.init({ enabled: true, volume: 0.3 });

  const seen = [player.trackIndex];
  for (let i = 0; i < 15; i += 1) {
    player.next();
    seen.push(player.trackIndex);
  }
  assert.equal(new Set(seen).size, 16);
  assert.deepEqual([...new Set(seen)].sort((a, b) => a - b), sortedIndices(16));
  player.destroy();
});

test('the next cycle is reshuffled, complete, and does not repeat at the seam', async () => {
  const player = new MusicPlayer({ random: seeded(123) });
  await player.init({ enabled: true, volume: 0.3 });

  const firstCycle = [player.trackIndex];
  for (let i = 0; i < 15; i += 1) {
    player.next();
    firstCycle.push(player.trackIndex);
  }
  assert.equal(new Set(firstCycle).size, 16);

  const lastOfFirst = player.trackIndex;
  const secondCycle = [];
  for (let i = 0; i < 16; i += 1) {
    player.next();
    secondCycle.push(player.trackIndex);
  }

  assert.notEqual(secondCycle[0], lastOfFirst, 'no repeat across the cycle seam');
  assert.equal(new Set(secondCycle).size, 16, 'every track appears once per cycle');
  assert.deepEqual([...secondCycle].sort((a, b) => a - b), sortedIndices(16));
  assert.notDeepEqual(firstCycle, secondCycle, 'order changes between cycles');
  player.destroy();
});

test('broken tracks are skipped one by one and never loop forever', async () => {
  const player = new MusicPlayer({ random: seeded(9) });
  await player.init({ enabled: true, volume: 0.3 });

  const attempted = new Set();
  for (let i = 0; i < 40; i += 1) {
    if (!player.audio || player.suspended) break;
    attempted.add(player.audio.src);
    const before = player.audio.src;
    player.audio.emit('error');
    assert.ok(
      player.suspended || player.audio.src !== before,
      'an error must move to a different source instead of retrying the same URL',
    );
  }

  assert.equal(attempted.size, 16, 'each broken URL is tried at most once per cycle');
  assert.equal(player.suspended, true, 'all-broken playlist stops instead of hanging');
  assert.equal(player.audio.paused, true);

  const url = player.audio.src;
  player.audio.emit('error');
  assert.equal(player.audio.src, url, 'no further attempts once suspended');
  player.destroy();
});

test('a single failed track does not stop the playlist', async () => {
  const player = new MusicPlayer({ random: seeded(11) });
  await player.init({ enabled: true, volume: 0.3 });

  const first = player.audio.src;
  player.audio.emit('error');
  assert.equal(player.suspended, false);
  assert.equal(player.enabled, true);
  assert.notEqual(player.audio.src, first);

  // The next track actually starts playing, which resets the failure budget.
  player.audio.emit('playing');
  player.audio.emit('error');
  assert.equal(player.suspended, false);
  player.destroy();
});

test('enabling and disabling reuses one player and does not restart the track', async () => {
  const player = new MusicPlayer({ random: seeded(3) });
  await player.init({ enabled: false, volume: 0.5 });
  assert.equal(player.audio, null);

  player.setEnabled(true);
  const audio = player.audio;
  const src = audio.src;
  assert.ok(audio);
  assert.ok(src);
  assert.equal(audio.paused, false);

  player.setEnabled(false);
  assert.equal(audio.paused, true);
  player.setEnabled(true);
  assert.equal(player.audio, audio, 'must not create a second audio element');
  assert.equal(audio.src, src, 'resuming must not restart with another track');
  assert.equal(audio.paused, false);
  player.destroy();
});

test('volume changes and mute are applied to the audio element', async () => {
  const player = new MusicPlayer({ random: seeded(5) });
  await player.init({ enabled: false, volume: 0.5 });
  player.setVolume(1.4);
  assert.equal(player.volume, 1);
  player.setVolume(0.25);
  assert.equal(player.volume, 0.25);
  player.setEnabled(true);
  assert.equal(player.audio.volume, 0.25);
  player.destroy();
});
