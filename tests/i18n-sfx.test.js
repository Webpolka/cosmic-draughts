import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null; },
  setItem(k, v) { this._m.set(k, String(v)); },
  removeItem(k) { this._m.delete(k); },
};
globalThis.location = { search: '?lang=ru', pathname: '/cosmic-draughts/ru/' };
Object.defineProperty(globalThis, 'navigator', {
  configurable: true,
  get: () => ({ languages: ['en-US'], language: 'en-US' }),
});
globalThis.window = globalThis;
globalThis.window.addEventListener = () => {};
globalThis.window.location = globalThis.location;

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

test('resolveLocale: path segment wins, then shared key, then browser, then EN', () => {
  const r = i18n.resolveLocale;
  assert.equal(r({ pathname: '/cosmic-draughts/ru/', stored: 'en', browserLanguages: ['en'] }), 'ru');
  assert.equal(r({ pathname: '/cosmic-draughts/en/', stored: 'ru', browserLanguages: ['ru'] }), 'en');
  assert.equal(r({ pathname: '/cosmic-draughts/', stored: 'ru', browserLanguages: ['en'] }), 'ru');
  assert.equal(r({ pathname: '/cosmic-draughts/', stored: null, browserLanguages: ['ru-RU', 'en'] }), 'ru');
  assert.equal(r({ pathname: '/', stored: null, browserLanguages: ['de-DE'] }), 'en');
  assert.equal(r({ pathname: '/', stored: 'de', browserLanguages: [] }), 'en');
});

test('languageFromPath reads only the trailing segment', () => {
  assert.equal(i18n.languageFromPath('/cosmic-draughts/ru/'), 'ru');
  assert.equal(i18n.languageFromPath('/ru'), 'ru');
  assert.equal(i18n.languageFromPath('/cosmic-draughts/en'), 'en');
  assert.equal(i18n.languageFromPath('/cosmic-draughts/'), null);
  assert.equal(i18n.languageFromPath('/en/assets/app.js'), null);
  assert.equal(i18n.languageFromPath(''), null);
  assert.equal(i18n.languageFromPath(undefined), null);
});

test('?lang= never selects a language', () => {
  // Path wins over any query value.
  assert.equal(i18n.resolveLocale({ pathname: '/cosmic-draughts/en/', stored: null, browserLanguages: [], }), 'en');
  globalThis.location.pathname = '/cosmic-draughts/';
  globalThis.location.search = '?lang=ru';
  assert.equal(i18n.detectLocale('/cosmic-draughts/'), globalThis.localStorage.getItem('cosmic-universe-lang') === 'en' || globalThis.localStorage.getItem('cosmic-universe-lang') === 'ru' ? i18n.getLang() : 'en');
});

test('legacy Draughts key migrates once to the shared key', () => {
  globalThis.localStorage._m.clear();
  globalThis.localStorage.setItem('cosmic-draughts:language:v1', 'ru');
  assert.equal(i18n.detectLocale('/cosmic-draughts/'), 'ru');
  assert.equal(globalThis.localStorage.getItem('cosmic-universe-lang'), 'ru');
  assert.equal(globalThis.localStorage.getItem('cosmic-draughts:language:v1'), null);
  // Second detection reads only the shared key.
  globalThis.localStorage.setItem('cosmic-universe-lang', 'en');
  assert.equal(i18n.detectLocale('/cosmic-draughts/'), 'en');
});

test('setLocale updates URL via History API and persists shared key', () => {
  const calls = [];
  globalThis.window.location.pathname = '/cosmic-draughts/en/';
  globalThis.window.history = {
    state: { locale: 'en' },
    pushState(state, _t, url) { calls.push(['push', state, url]); this.state = state; globalThis.window.location.pathname = url; },
    replaceState(state, _t, url) { calls.push(['replace', state, url]); this.state = state; if (url && typeof url === 'string' && url.startsWith('/')) globalThis.window.location.pathname = url; },
  };
  let notified = null;
  const off = i18n.onLocaleChange((l) => { notified = l; });
  i18n.setLocale('ru');
  off();
  assert.equal(notified, 'ru');
  assert.equal(globalThis.window.location.pathname, '/cosmic-draughts/ru/');
  assert.equal(globalThis.localStorage.getItem('cosmic-universe-lang'), 'ru');
  assert.ok(calls.some((c) => c[0] === 'push' && c[2] === '/cosmic-draughts/ru/'));
});

test('buildUniverseUrl uses path segment and drops ?lang=', () => {
  i18n.setLocale('en', { push: false });
  const en = i18n.buildUniverseUrl();
  assert.equal(en, 'https://webpolka.github.io/cosmic-games/en/');
  i18n.setLocale('ru', { push: false });
  assert.equal(i18n.buildUniverseUrl('https://webpolka.github.io/cosmic-games/?lang=en'), 'https://webpolka.github.io/cosmic-games/ru/');
  assert.ok(!i18n.buildUniverseUrl().includes('?lang='));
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
