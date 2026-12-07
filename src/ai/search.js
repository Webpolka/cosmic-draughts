import {
  getLegalMoves,
  applyAction,
  clonePosition,
} from '../engine/moves.js';
import { evaluateForTurn } from './evaluate.js';

const MATE = 1_000_000;

/**
 * Difficulty settings. Time limits are wall-clock budgets; depth is the
 * maximum number of plies searched by iterative deepening.
 */
export const LEVEL_SETTINGS = {
  1: { depth: 1, time: 120, blunder: 0.42, jitter: 180, qdepth: 1, nodes: 40_000 },
  2: { depth: 2, time: 320, blunder: 0.14, jitter: 80, qdepth: 2, nodes: 120_000 },
  3: { depth: 4, time: 900, blunder: 0, jitter: 30, qdepth: 3, nodes: 300_000 },
  4: { depth: 6, time: 1800, blunder: 0, jitter: 0, qdepth: 4, nodes: 700_000 },
  5: { depth: 12, time: 4200, blunder: 0, jitter: 0, qdepth: 5, nodes: 1_600_000 },
};

export function applyMove(position, move) {
  let current = position;
  for (const action of move.actions) {
    current = applyAction(current, action).position;
  }
  return current;
}

function scoreMove(move) {
  let score = 0;
  score += move.captures.length * 30;
  score += move.promotions * 18;
  score += move.actions.length * 3;
  return score;
}

function orderMoves(moves) {
  return [...moves].sort((a, b) => scoreMove(b) - scoreMove(a));
}

function now() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

/**
 * Quiescence search: keep resolving forced captures so the static evaluation
 * is not applied in the middle of a tactical exchange.
 */
function quiescence(position, alpha, beta, ply, stats, deadline, depth) {
  const moves = getLegalMoves(position);
  stats.nodes += 1;

  if (moves.length === 0) return -MATE + ply;
  if (depth <= 0) return evaluateForTurn(position);

  const captures = moves.filter((m) => m.isCapture);
  if (captures.length === 0) return evaluateForTurn(position);

  if (
    (stats.nodes % 512 === 0 && now() > deadline) ||
    (stats.maxNodes && stats.nodes > stats.maxNodes)
  ) {
    stats.aborted = true;
    return evaluateForTurn(position);
  }

  let best = -Infinity;
  let localAlpha = alpha;
  for (const move of orderMoves(captures)) {
    const next = applyMove(position, move);
    const score = -quiescence(next, -beta, -localAlpha, ply + 1, stats, deadline, depth - 1);
    if (stats.aborted) return best === -Infinity ? evaluateForTurn(position) : best;
    if (score > best) best = score;
    if (score > localAlpha) localAlpha = score;
    if (localAlpha >= beta) break;
  }
  return best;
}

function negamax(position, depth, alpha, beta, ply, stats, deadline, qdepth) {
  stats.nodes += 1;
  if (
    (stats.nodes % 256 === 0 && now() > deadline) ||
    (stats.maxNodes && stats.nodes > stats.maxNodes)
  ) {
    stats.aborted = true;
    return evaluateForTurn(position);
  }

  const moves = getLegalMoves(position);
  if (moves.length === 0) return -MATE + ply;

  if (depth <= 0) {
    return quiescence(position, alpha, beta, ply, stats, deadline, qdepth);
  }

  let best = -Infinity;
  let localAlpha = alpha;

  for (const move of orderMoves(moves)) {
    const next = applyMove(position, move);
    const score = -negamax(next, depth - 1, -beta, -localAlpha, ply + 1, stats, deadline, qdepth);
    if (stats.aborted) return best === -Infinity ? evaluateForTurn(position) : best;
    if (score > best) best = score;
    if (score > localAlpha) localAlpha = score;
    if (localAlpha >= beta) break;
  }

  return best;
}

function rootSearch(position, moves, depth, deadline, stats) {
  let alpha = -Infinity;
  const beta = Infinity;
  const results = [];

  for (const move of orderMoves(moves)) {
    const next = applyMove(position, move);
    const score = -negamax(next, depth - 1, -beta, -alpha, 1, stats, deadline, 2);
    if (stats.aborted) break;
    results.push({ move, score });
    if (score > alpha) alpha = score;
  }

  return { results, complete: !stats.aborted };
}

function pickWithUncertainty(results, settings) {
  if (results.length === 0) return null;
  const sorted = [...results].sort((a, b) => b.score - a.score);
  const best = sorted[0];

  if (settings.blunder > 0 && Math.random() < settings.blunder) {
    const alternatives = sorted.filter((r) => r.score < best.score);
    if (alternatives.length) {
      return alternatives[Math.floor(Math.random() * alternatives.length)].move;
    }
  }

  if (settings.jitter > 0) {
    const pool = sorted.filter((r) => best.score - r.score <= settings.jitter);
    if (pool.length > 1) {
      const index = Math.floor(Math.sqrt(Math.random()) * pool.length);
      return pool[index].move;
    }
  }

  return best.move;
}

/**
 * Choose a move for the given position using the shared engine.
 *
 * @param {object} position
 * @param {object} options {level, timeLimit, maxDepth}
 * @returns {object|null} a legal complete move
 */
export function chooseMove(position, { level = 3, timeLimit, maxDepth } = {}) {
  const settings = { ...(LEVEL_SETTINGS[level] || LEVEL_SETTINGS[3]) };
  if (Number.isFinite(timeLimit)) settings.time = timeLimit;
  if (Number.isFinite(maxDepth)) settings.depth = maxDepth;

  const moves = getLegalMoves(position);
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0];

  const started = now();
  const deadline = started + Math.max(20, settings.time);
  const stats = { nodes: 0, aborted: false, maxNodes: settings.nodes };
  let bestResults = null;

  for (let depth = 1; depth <= settings.depth; depth += 1) {
    const result = rootSearch(position, moves, depth, deadline, stats);
    if (!result.complete || result.results.length === 0) break;
    bestResults = result.results;
    if (Math.abs(result.results[0].score) > MATE / 2) break; // forced mate found
    if (now() >= deadline) break;
    // Do not start a deeper search that cannot finish in the time budget.
    if (depth > 2 && now() - started > settings.time * 0.45) break;
  }

  if (!bestResults) {
    // Time ran out immediately: fall back to a legal move, preferring captures.
    return orderMoves(moves)[0];
  }

  return pickWithUncertainty(bestResults, settings);
}

/** Evaluate every root move; used by tests and debugging. */
export function analyseMoves(position, depth = 3, timeLimit = 1000) {
  const moves = getLegalMoves(position);
  const deadline = now() + timeLimit;
  const stats = { nodes: 0, aborted: false };
  const results = [];
  for (const move of orderMoves(moves)) {
    const next = applyMove(position, move);
    const score = -negamax(next, Math.max(0, depth - 1), -Infinity, Infinity, 1, stats, deadline, 2);
    results.push({ move, score, aborted: stats.aborted });
  }
  return results;
}

export { MATE, clonePosition };
