import { Game } from '../engine/game.js';
import { LEVELS, WHITE, BLACK } from '../engine/constants.js';

const KEYS = {
  settings: 'cosmic-draughts:settings:v1',
  game: 'cosmic-draughts:game:v1',
  stats: 'cosmic-draughts:stats:v1',
};

export const DEFAULT_SETTINGS = Object.freeze({
  musicOn: true,
  /** Music / BGM volume: 25% on a first launch (see §4 of the spec). */
  volume: 0.25,
  /** SFX / effect volume: 50% on a first launch. */
  sfxVolume: 0.5,
  difficulty: 3,
  highlightMoves: true,
  reducedGraphics: false,
  reducedAnimations: false,
});

/**
 * Clamp a single volume fraction to 0..1. `undefined` (and any non-finite
 * input) yields `fallback` — used so that missing/corrupt values restore
 * the spec defaults instead of passing control to a NaN. Note that a
 * legitimate 0 stays 0: the fallback only applies to absent values.
 */
function clampVolume(value, fallback) {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0, value));
}

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function remove(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Storage may be unavailable (private mode / disabled cookies).
  }
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

export function normalizeSettings(raw) {
  const settings = { ...DEFAULT_SETTINGS };
  if (!raw || typeof raw !== 'object') return settings;
  if (typeof raw.musicOn === 'boolean') settings.musicOn = raw.musicOn;
  // Legacy saves store music volume under `volume`; new saves also carry
  // `sfxVolume`. Both default (0.25 / 0.50) when absent or invalid.
  settings.volume = clampVolume(raw.volume, DEFAULT_SETTINGS.volume);
  settings.sfxVolume = clampVolume(raw.sfxVolume, DEFAULT_SETTINGS.sfxVolume);
  if (LEVELS.some((l) => l.id === raw.difficulty)) settings.difficulty = raw.difficulty;
  if (typeof raw.highlightMoves === 'boolean') settings.highlightMoves = raw.highlightMoves;
  if (typeof raw.reducedGraphics === 'boolean') settings.reducedGraphics = raw.reducedGraphics;
  if (typeof raw.reducedAnimations === 'boolean') settings.reducedAnimations = raw.reducedAnimations;
  return settings;
}

export function loadSettings() {
  const raw = read(KEYS.settings);
  if (!raw) return { ...DEFAULT_SETTINGS };
  try {
    return normalizeSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  write(KEYS.settings, JSON.stringify(normalizeSettings(settings)));
}

/* ------------------------------------------------------------------ */
/* Saved game                                                          */
/* ------------------------------------------------------------------ */

export function loadSavedGame() {
  const raw = read(KEYS.game);
  if (!raw) return { game: null };
  try {
    const game = Game.fromJSON(JSON.parse(raw));
    if (game.status !== 'playing') {
      remove(KEYS.game);
      return { game: null };
    }
    return { game };
  } catch {
    remove(KEYS.game);
    return {
      game: null,
      error: 'Сохранённая партия повреждена и была удалена. Начните новую игру.',
    };
  }
}

export function saveGame(game) {
  if (!game || game.status !== 'playing') return false;
  return write(KEYS.game, JSON.stringify(game.toJSON()));
}

export function clearSavedGame() {
  remove(KEYS.game);
}

/* ------------------------------------------------------------------ */
/* Statistics                                                          */
/* ------------------------------------------------------------------ */

function emptyLevelStats() {
  const byLevel = {};
  for (const level of LEVELS) byLevel[level.id] = { games: 0, wins: 0 };
  return byLevel;
}

export function defaultStats() {
  return { version: 1, total: 0, wins: 0, losses: 0, draws: 0, byLevel: emptyLevelStats() };
}

export function normalizeStats(raw) {
  const stats = defaultStats();
  if (!raw || typeof raw !== 'object') return stats;
  for (const key of ['total', 'wins', 'losses', 'draws']) {
    if (Number.isFinite(raw[key]) && raw[key] >= 0) stats[key] = Math.floor(raw[key]);
  }
  if (raw.byLevel && typeof raw.byLevel === 'object') {
    for (const level of LEVELS) {
      const entry = raw.byLevel[level.id];
      if (!entry) continue;
      if (Number.isFinite(entry.games) && entry.games >= 0) {
        stats.byLevel[level.id].games = Math.floor(entry.games);
      }
      if (Number.isFinite(entry.wins) && entry.wins >= 0) {
        stats.byLevel[level.id].wins = Math.floor(entry.wins);
      }
    }
  }
  return stats;
}

export function loadStats() {
  const raw = read(KEYS.stats);
  if (!raw) return defaultStats();
  try {
    return normalizeStats(JSON.parse(raw));
  } catch {
    return defaultStats();
  }
}

export function saveStats(stats) {
  write(KEYS.stats, JSON.stringify(normalizeStats(stats)));
}

export function resetStats() {
  const stats = defaultStats();
  saveStats(stats);
  return stats;
}

/**
 * Record a finished game exactly once. Mutates game.resultRecorded.
 * Returns { stats, recorded, outcome }.
 */
export function recordResult(game, stats) {
  if (!game || game.status === 'playing' || game.resultRecorded) {
    return { stats, recorded: false, outcome: null };
  }
  const next = normalizeStats(JSON.parse(JSON.stringify(stats)));
  let outcome;
  if (game.status === 'draw') outcome = 'draw';
  else if (game.winner === game.playerColor) outcome = 'win';
  else outcome = 'loss';

  next.total += 1;
  if (outcome === 'win') next.wins += 1;
  else if (outcome === 'loss') next.losses += 1;
  else next.draws += 1;

  const level = String(game.difficulty);
  if (!next.byLevel[level]) next.byLevel[level] = { games: 0, wins: 0 };
  next.byLevel[level].games += 1;
  if (outcome === 'win') next.byLevel[level].wins += 1;

  game.resultRecorded = true;
  saveStats(next);
  return { stats: next, recorded: true, outcome };
}

export { KEYS };
