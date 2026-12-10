import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null; },
  setItem(k, v) { this._m.set(k, String(v)); },
  removeItem(k) { this._m.delete(k); },
};
globalThis.location = { search: '?lang=ru' };

const en = (await import('../src/i18n/en.js')).default;
const ru = (await import('../src/i18n/ru.js')).default;
const i18n = await import('../src/i18n/index.js');
const { SfxPlayer, sfxCue, isSfxEvent } = await import('../src/audio/sfx.js');

test('EN and RU dictionaries have identical key sets', () => {
  assert.deepEqual(Object.keys(ru).sort(), Object.keys(en).sort());
  // Every value is a string; only `game.hint.finished` is intentionally empty in both languages.
  for (const dict of [en, ru]) {
    for (const [k, v] of Object.entries(dict)) {
      assert.equal(typeof v, 'string', k);
      if (k !== 'game.hint.finished') assert.ok(v.length > 0, k);
    }
  }
});

test('universe link text present in both languages', () => {
  assert.equal(en['menu.toUniverse'], 'Go to Universe');
  assert.equal(ru['menu.toUniverse'], 'Во Вселенную');
});

test('languageFromSearch: ru/en exact, everything else English', () => {
  const f = i18n.languageFromSearch;
  assert.equal(f('?lang=ru'), 'ru');
  assert.equal(f('?lang=en'), 'en');
  assert.equal(f('?lang=RU'), 'ru');
  assert.equal(f('?lang=En'), 'en');
  assert.equal(f(''), 'en');
  assert.equal(f('?foo=bar'), 'en');
  assert.equal(f('?lang=de'), 'en');
  assert.equal(f('?lang='), 'en');
  assert.equal(f('?lang=ru&x=1'), 'ru');
  assert.equal(f('?x=1&lang=en'), 'en');
  assert.equal(f(), 'en');
});

test('sfx cues defined for all events', () => {
  for (const ev of ['move','capture','promote','win','loss','draw','select','error']) {
    assert.ok(isSfxEvent(ev), ev);
    assert.ok(sfxCue(ev).length >= 1, ev);
    for (const [freq, offset, dur, type] of sfxCue(ev)) {
      assert.ok(freq > 0 && dur > 0 && typeof type === 'string', ev);
    }
  }
  assert.equal(isSfxEvent('bogus'), false);
  assert.deepEqual(sfxCue('bogus'), []);
});

function fakeContext() {
  const oscillators = [];
  return {
    currentTime: 0,
    destination: {},
    oscillators,
    resume() { return Promise.resolve(); },
    createGain() { return { gain: { value: 0 }, connect() {} }; },
    createOscillator() {
      const o = { type: '', frequency: { value: 0 }, started: false, stopped: false,
        connect() {}, start() { this.started = true; }, stop() { this.stopped = true; } };
      oscillators.push(o);
      return o;
    },
  };
}

test('SfxPlayer plays at configured volume via injected context', () => {
  const ctx = fakeContext();
  const p = new SfxPlayer({ createContext: () => ctx, volume: 0.7 });
  assert.equal(p.play('move'), true);
  assert.equal(ctx.oscillators.length, 1);
  p.setVolume(0);
  assert.equal(p.play('move'), false, 'muted sfx schedules nothing');
  p.setVolume(0.5);
  assert.equal(p.play('capture'), true);
  assert.equal(p.play('bogus'), false);
  p.setEnabled(false);
  assert.equal(p.play('move'), false);
});

test('SfxPlayer without AudioContext never throws', () => {
  const p = new SfxPlayer({ createContext: () => null, volume: 0.5 });
  assert.equal(p.play('move'), false);
});
