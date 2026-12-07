import test from 'node:test';
import assert from 'node:assert/strict';

import { chooseMove, applyMove, LEVEL_SETTINGS } from '../src/ai/search.js';
import { getLegalActions, countPieces } from '../src/engine/moves.js';
import { Game, serializePosition } from '../src/engine/game.js';
import { WHITE, BLACK, squareIndex } from '../src/engine/constants.js';
import { positionFrom } from './helpers.js';

function gameAt(rows, turn = WHITE) {
  const game = new Game({ playerColor: WHITE, difficulty: 3 });
  game.position = positionFrom(rows, turn);
  game.initial = serializePosition(game.position);
  game.repetition = {};
  return game;
}

test('AI returns null when there are no legal moves', () => {
  const position = positionFrom(
    [
      '........',
      '........',
      '........',
      '........',
      '........',
      '........',
      '........',
      '........',
    ],
    WHITE,
  );
  assert.equal(chooseMove(position, { level: 1 }), null);
});

test('AI always captures when a capture is mandatory', () => {
  const position = positionFrom([
    '........',
    '........',
    '........',
    '........',
    '........',
    '..b.....',
    '.w.....w',
    '........',
  ]);
  const move = chooseMove(position, { level: 3, timeLimit: 200 });
  assert.ok(move);
  assert.equal(move.isCapture, true);
  assert.equal(move.from, squareIndex('b2'));
  assert.equal(move.captures.length, 1);
});

test('AI returns a complete, legal capture sequence', () => {
  const rows = [
    '........',
    '......b.',
    '........',
    '....b...',
    '........',
    '..b.....',
    '.w......',
    '........',
  ];
  const game = gameAt(rows);
  const move = chooseMove(game.position, { level: 4, timeLimit: 400 });
  assert.ok(move);
  assert.equal(move.actions.length, 3);
  assert.equal(move.captures.length, 3);

  const legal = game.legalActions();
  assert.ok(
    legal.some((a) => a.from === move.actions[0].from && a.to === move.actions[0].to),
    'first jump must be a legal action',
  );

  // Execute it action by action, exactly as the UI does.
  let finished = false;
  for (const action of move.actions) {
    const result = game.applyAction(action);
    assert.equal(result.ok, true);
    finished = result.finished;
  }
  assert.equal(finished, true);
  assert.equal(game.history.length, 1);
  assert.equal(game.history[0].captures.length, 3);
  assert.equal(countPieces(game.position, BLACK).total, 0);
});

test('all five levels return a legal move within their time budget', () => {
  const position = positionFrom([
    '.b.b.b.b',
    'b.b.b.b.',
    '.b.b.b.b',
    '........',
    '........',
    'w.w.w.w.',
    '.w.w.w.w',
    'w.w.w.w.',
  ]);
  const legalActions = getLegalActions(position);
  for (let level = 1; level <= 5; level += 1) {
    const settings = LEVEL_SETTINGS[level];
    const budget = Math.min(settings.time, 250);
    const started = Date.now();
    const move = chooseMove(position, { level, timeLimit: budget });
    const elapsed = Date.now() - started;
    assert.ok(move, `level ${level} must return a move`);
    assert.match(move.actions[0].type, /move|capture/);
    assert.ok(elapsed < budget + 1200, `level ${level} took ${elapsed}ms`);
    assert.ok(
      legalActions.some(
        (a) =>
          a.from === move.actions[0].from &&
          a.to === move.actions[0].to &&
          a.type === move.actions[0].type,
      ),
      `level ${level} produced an illegal first action`,
    );
  }
});

test('AI prefers winning material in a tactical position', () => {
  // White can capture a black king with a flying king; no reply exists.
  const position = positionFrom(
    [
      '........',
      '........',
      '........',
      '........',
      '...b....',
      '....W...',
      '........',
      '........',
    ],
    WHITE,
  );
  const move = chooseMove(position, { level: 4, timeLimit: 500 });
  assert.ok(move);
  assert.equal(move.isCapture, true);
  assert.equal(move.captures[0], squareIndex('d4'));
});

test('deep search with a tight time limit does not hang', () => {
  const position = positionFrom([
    '.b.b.b.b',
    'b.b.b.b.',
    '.b.b.b.b',
    '........',
    '........',
    'w.w.w.w.',
    '.w.w.w.w',
    'w.w.w.w.',
  ]);
  const started = Date.now();
  const move = chooseMove(position, { level: 5, timeLimit: 90 });
  const elapsed = Date.now() - started;
  assert.ok(move);
  assert.ok(elapsed < 1500, `search took ${elapsed}ms`);
});

test('AI versus AI plays a legal game', () => {
  const game = gameAt([
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '.w.....b',
    '........',
  ]);
  let plies = 0;
  while (!game.isFinished && plies < 40) {
    const move = chooseMove(game.position, { level: 1, timeLimit: 30 });
    assert.ok(move, 'AI must move while the game is active');
    for (const action of move.actions) {
      const result = game.applyAction(action);
      assert.equal(result.ok, true, 'AI action must be legal');
    }
    plies += 1;
  }
  assert.equal(game.history.length, plies);
  assert.ok(plies >= 4);
});
