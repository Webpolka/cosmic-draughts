import test from 'node:test';
import assert from 'node:assert/strict';

class MemoryStorage {
  constructor() {
    this.map = new Map();
  }
  getItem(key) {
    return this.map.has(key) ? this.map.get(key) : null;
  }
  setItem(key, value) {
    this.map.set(key, String(value));
  }
  removeItem(key) {
    this.map.delete(key);
  }
  clear() {
    this.map.clear();
  }
}

globalThis.localStorage = new MemoryStorage();

const {
  DEFAULT_SETTINGS,
  normalizeSettings,
  loadSettings,
  saveSettings,
  loadSavedGame,
  saveGame,
  clearSavedGame,
  loadStats,
  saveStats,
  recordResult,
  resetStats,
  KEYS,
} = await import('../src/storage/storage.js');
const { Game } = await import('../src/engine/game.js');
const { WHITE, BLACK } = await import('../src/engine/constants.js');

function fresh() {
  localStorage.clear();
}

function winGame(difficulty = 2) {
  const game = new Game({ playerColor: WHITE, difficulty });
  game.status = 'win';
  game.winner = WHITE;
  game.reason = 'no-moves';
  game.history = [];
  return game;
}

test('settings default, validate and persist', () => {
  fresh();
  assert.deepEqual(loadSettings(), { ...DEFAULT_SETTINGS });
  saveSettings({ volume: 5, difficulty: 99, musicOn: false, nonsense: true });
  const loaded = loadSettings();
  assert.equal(loaded.volume, 1);
  assert.equal(loaded.difficulty, DEFAULT_SETTINGS.difficulty);
  assert.equal(loaded.musicOn, false);
  assert.equal('nonsense' in loaded, false);

  localStorage.setItem(KEYS.settings, '{broken json');
  assert.deepEqual(loadSettings(), { ...DEFAULT_SETTINGS });
});

test('settings normalization clamps volume and keeps valid difficulty', () => {
  assert.equal(normalizeSettings({ volume: -3 }).volume, 0);
  assert.equal(normalizeSettings({ difficulty: 5 }).difficulty, 5);
  assert.equal(normalizeSettings({ difficulty: 0 }).difficulty, DEFAULT_SETTINGS.difficulty);
});

test('saved game round trip', () => {
  fresh();
  const game = new Game({ playerColor: BLACK, difficulty: 4 });
  game.applyAction(game.legalActions()[0]);
  saveGame(game);
  const loaded = loadSavedGame();
  assert.ok(loaded.game);
  assert.equal(loaded.game.playerColor, BLACK);
  assert.equal(loaded.game.difficulty, 4);
  assert.equal(loaded.game.history.length, 1);
  assert.equal(loaded.game.position.turn, BLACK);
});

test('finished games are not saved or resumable', () => {
  fresh();
  const game = winGame();
  assert.equal(saveGame(game), false);
  assert.equal(localStorage.getItem(KEYS.game), null);

  const saved = new Game({ playerColor: WHITE });
  saveGame(saved);
  const data = JSON.parse(localStorage.getItem(KEYS.game));
  data.status = 'win';
  localStorage.setItem(KEYS.game, JSON.stringify(data));
  const loaded = loadSavedGame();
  assert.equal(loaded.game, null);
  assert.equal(localStorage.getItem(KEYS.game), null);
});

test('corrupted game save is removed with a readable error', () => {
  fresh();
  localStorage.setItem(KEYS.game, '{not json');
  const loaded = loadSavedGame();
  assert.equal(loaded.game, null);
  assert.match(loaded.error, /повреждена/i);
  assert.equal(localStorage.getItem(KEYS.game), null);
});

test('unsupported save version is rejected', () => {
  fresh();
  const game = new Game({ playerColor: WHITE });
  const data = game.toJSON();
  data.version = 999;
  localStorage.setItem(KEYS.game, JSON.stringify(data));
  const loaded = loadSavedGame();
  assert.equal(loaded.game, null);
  assert.ok(loaded.error);
});

test('deeply corrupted history is rejected', () => {
  fresh();
  const game = new Game({ playerColor: WHITE });
  game.applyAction(game.legalActions()[0]);
  const data = game.toJSON();
  data.history[0].snapshots.pop();
  assert.throws(() => Game.fromJSON(data), /история/i);

  const data2 = game.toJSON();
  data2.history[0].actions[0].to = 999;
  assert.throws(() => Game.fromJSON(data2), /история/i);
});

test('statistics count each result once and track levels', () => {
  fresh();
  let stats = loadStats();
  assert.equal(stats.total, 0);

  const game = winGame(4);
  const first = recordResult(game, stats);
  assert.equal(first.recorded, true);
  assert.equal(first.outcome, 'win');
  stats = first.stats;
  assert.equal(stats.total, 1);
  assert.equal(stats.wins, 1);
  assert.equal(stats.byLevel['4'].games, 1);
  assert.equal(stats.byLevel['4'].wins, 1);

  const again = recordResult(game, stats);
  assert.equal(again.recorded, false);
  assert.equal(again.stats.total, 1);

  const loss = winGame(2);
  loss.winner = BLACK;
  const lossResult = recordResult(loss, stats);
  stats = lossResult.stats;
  assert.equal(stats.losses, 1);

  const draw = winGame(3);
  draw.status = 'draw';
  draw.winner = null;
  const drawResult = recordResult(draw, stats);
  stats = drawResult.stats;
  assert.equal(stats.draws, 1);
  assert.equal(stats.total, 3);

  // Stats survive a save/load cycle.
  const reloaded = loadStats();
  assert.deepEqual(reloaded, stats);

  const reset = resetStats();
  assert.equal(reset.total, 0);
  assert.equal(loadStats().total, 0);
});

test('clearing the saved game removes only the game key', () => {
  fresh();
  const game = new Game({ playerColor: WHITE });
  saveGame(game);
  saveSettings({ ...DEFAULT_SETTINGS, volume: 0.2 });
  clearSavedGame();
  assert.equal(localStorage.getItem(KEYS.game), null);
  assert.ok(localStorage.getItem(KEYS.settings));
});
