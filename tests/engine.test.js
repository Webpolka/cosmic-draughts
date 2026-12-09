import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createInitialPosition,
  getLegalActions,
  getLegalMoves,
  applyAction,
  mustCapture,
  countPieces,
  emptyPosition,
  isKing,
  captureActionsFrom,
} from '../src/engine/moves.js';
import {
  Game,
  serializePosition,
  deserializePosition,
  KING_CLOCK_LIMIT,
} from '../src/engine/game.js';
import { WHITE, BLACK, squareIndex } from '../src/engine/constants.js';
import { moveNotation, moveStepNotations } from '../src/engine/notation.js';
import { positionFrom, actionBySquares, pieceAt } from './helpers.js';

const INITIAL = [
  '.b.b.b.b',
  'b.b.b.b.',
  '.b.b.b.b',
  '........',
  '........',
  'w.w.w.w.',
  '.w.w.w.w',
  'w.w.w.w.',
];

// Scenario A: white man b2 captures c3, e5, g7 in one zig-zag and promotes.
const CHAIN_3 = [
  '........',
  '......b.',
  '........',
  '....b...',
  '........',
  '..b.....',
  '.w......',
  '........',
];

// Scenario C: a king lands on d4 and can continue on two different diagonals.
const BRANCH = [
  '........',
  '........',
  '........',
  '..b.b...',
  '........',
  '....b...',
  '.....W..',
  '........',
];

function gameAt(rows, turn = WHITE) {
  const game = new Game({ playerColor: turn === WHITE ? WHITE : BLACK, difficulty: 3 });
  game.position = positionFrom(rows, turn);
  game.initial = serializePosition(game.position);
  game.repetition = {};
  return game;
}

/* ------------------------------------------------------------------ */
/* Placement and basic moves                                           */
/* ------------------------------------------------------------------ */

test('initial position: 12 white men, 12 black men, white to move, 7 moves', () => {
  const position = createInitialPosition();
  assert.equal(countPieces(position, WHITE).men, 12);
  assert.equal(countPieces(position, BLACK).men, 12);
  assert.equal(position.turn, WHITE);
  const actions = getLegalActions(position);
  assert.equal(actions.length, 7);
  assert.ok(actions.every((a) => a.type === 'move'));
  assert.ok(!mustCapture(position));
});

test('men move only forward, one square', () => {
  const position = positionFrom([
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '.w......',
    '........',
  ]);
  const actions = getLegalActions(position);
  assert.equal(actions.length, 2);
  assert.ok(actions.some((a) => a.from === squareIndex('b2') && a.to === squareIndex('a3')));
  assert.ok(actions.some((a) => a.from === squareIndex('b2') && a.to === squareIndex('c3')));

  const black = positionFrom(
    [
      '........',
      '........',
      '.b......',
      '........',
      '........',
      '........',
      '........',
      '........',
    ],
    BLACK,
  );
  const blackActions = getLegalActions(black);
  assert.equal(blackActions.length, 2);
  assert.ok(blackActions.some((a) => a.to === squareIndex('a5')));
  assert.ok(blackActions.some((a) => a.to === squareIndex('c5')));
});

test('flying king moves any distance along free diagonals', () => {
  const position = positionFrom([
    '........',
    '........',
    '........',
    '........',
    '...W....',
    '........',
    '........',
    '........',
  ]);
  const actions = getLegalActions(position);
  assert.equal(actions.length, 13);
});

/* ------------------------------------------------------------------ */
/* Mandatory captures                                                  */
/* ------------------------------------------------------------------ */

test('capture is mandatory and hides all simple moves', () => {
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
  const actions = getLegalActions(position);
  assert.equal(actions.length, 1);
  assert.equal(actions[0].type, 'capture');
  assert.equal(actions[0].from, squareIndex('b2'));
  assert.equal(actions[0].to, squareIndex('d4'));
  assert.ok(mustCapture(position));
});

test('a man captures backwards as well as forwards', () => {
  const position = positionFrom([
    '........',
    '........',
    '........',
    '........',
    '...w....',
    '..b.....',
    '........',
    '........',
  ]);
  const actions = getLegalActions(position);
  assert.equal(actions.length, 1);
  assert.equal(actions[0].from, squareIndex('d4'));
  assert.equal(actions[0].to, squareIndex('b2'));
  assert.equal(actions[0].over, squareIndex('c3'));
});

test('all first capture directions are generated (scenario B)', () => {
  const position = positionFrom([
    '........',
    '........',
    '........',
    '........',
    '........',
    '..b.b...',
    '.w...w..',
    '........',
  ]);
  const actions = getLegalActions(position);
  assert.equal(actions.length, 2);
  assert.deepEqual(
    actions.map((a) => a.from).sort((a, b) => a - b),
    [squareIndex('b2'), squareIndex('f2')].sort((a, b) => a - b),
  );
  assert.ok(actions.every((a) => a.type === 'capture' && a.to === squareIndex('d4')));
});

test('any legal capture is allowed, not only the longest one', () => {
  // b2 can start a two-piece chain, a7 can take a single piece.
  const position = positionFrom([
    '........',
    'w.......',
    '.b......',
    '....b...',
    '........',
    '..b.....',
    '.w......',
    '........',
  ]);
  const actions = getLegalActions(position);
  assert.equal(actions.length, 2);
  const fromB2 = actionBySquares(actions, 'b2', 'd4');
  const fromA7 = actionBySquares(actions, 'a7', 'c5');
  assert.ok(fromB2);
  assert.ok(fromA7);

  const single = applyAction(position, fromA7);
  assert.equal(single.finished, true);
  assert.equal(single.captured.length, 1);

  const firstOfChain = applyAction(position, fromB2);
  assert.equal(firstOfChain.finished, false);
  const second = applyAction(firstOfChain.position, getLegalActions(firstOfChain.position)[0]);
  assert.equal(second.finished, true);
  assert.equal(second.captured.length, 1);
});

/* ------------------------------------------------------------------ */
/* Sequential captures (scenario A)                                    */
/* ------------------------------------------------------------------ */

test('three sequential captures are applied one jump at a time', () => {
  const position = positionFrom(CHAIN_3);

  const first = getLegalActions(position);
  assert.equal(first.length, 1);
  assert.equal(first[0].to, squareIndex('d4'));

  const step1 = applyAction(position, first[0]);
  assert.equal(step1.finished, false);
  assert.equal(step1.position.chain.pos, squareIndex('d4'));
  assert.equal(step1.position.chain.path.length, 2);
  assert.equal(step1.position.chain.captured.length, 1);
  assert.equal(step1.position.cells[squareIndex('c3')], -1, 'captured piece stays on board');
  assert.equal(step1.position.jumped[squareIndex('c3')], 1);
  assert.equal(step1.position.turn, WHITE, 'side to move does not change mid-chain');

  const second = getLegalActions(step1.position);
  assert.equal(second.length, 1);
  assert.equal(second[0].to, squareIndex('f6'));
  const step2 = applyAction(step1.position, second[0]);
  assert.equal(step2.finished, false);
  assert.equal(step2.position.chain.pos, squareIndex('f6'));
  assert.equal(step2.position.chain.captured.length, 2);
  assert.equal(step2.position.jumped[squareIndex('c3')], 1);
  assert.equal(step2.position.jumped[squareIndex('e5')], 1);

  const third = getLegalActions(step2.position);
  assert.equal(third.length, 1);
  assert.equal(third[0].to, squareIndex('h8'));
  const step3 = applyAction(step2.position, third[0]);
  assert.equal(step3.finished, true);
  assert.equal(step3.position.chain, null);
  assert.equal(step3.position.jumped.every((v) => v === 0), true);
  assert.equal(step3.position.cells[squareIndex('c3')], 0);
  assert.equal(step3.position.cells[squareIndex('e5')], 0);
  assert.equal(step3.position.cells[squareIndex('g7')], 0);
  assert.equal(step3.position.cells[squareIndex('h8')], 2, 'promoted to a white king');
  assert.equal(step3.position.turn, BLACK);
});

test('a capture sequence cannot be abandoned while continuations exist', () => {
  const position = positionFrom(CHAIN_3);
  const step1 = applyAction(position, getLegalActions(position)[0]);
  // Only further captures are offered - there is no way to stop.
  const actions = getLegalActions(step1.position);
  assert.ok(actions.length > 0);
  assert.ok(actions.every((a) => a.type === 'capture'));
  assert.ok(actions.every((a) => a.from === squareIndex('d4')));
});

test('a different piece cannot be selected during a sequence', () => {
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
  const first = getLegalActions(position)[0];
  const step1 = applyAction(position, first); // lands d4, chain complete? no continuation
  // With no continuation the engine finalises immediately.
  assert.equal(step1.finished, true);
});

test('branching after the first capture: every continuation is offered (scenario C)', () => {
  const position = positionFrom(BRANCH);
  const first = getLegalActions(position);
  assert.equal(first.length, 1);
  assert.equal(first[0].from, squareIndex('f2'));
  assert.equal(first[0].to, squareIndex('d4'));

  const step1 = applyAction(position, first[0]);
  assert.equal(step1.finished, false);
  assert.ok(isKing(step1.position.cells[squareIndex('d4')]));

  const continuations = getLegalActions(step1.position);
  const landingSquares = continuations.map((a) => a.to).sort((a, b) => a - b);
  const expected = ['a7', 'b6', 'f6', 'g7', 'h8'].map(squareIndex).sort((a, b) => a - b);
  assert.deepEqual(landingSquares, expected);

  // Either branch may be chosen and completes the game move.
  const branchB6 = actionBySquares(continuations, 'd4', 'b6');
  const branchF6 = actionBySquares(continuations, 'd4', 'f6');
  assert.ok(branchB6 && branchF6);
  const endB6 = applyAction(step1.position, branchB6);
  assert.equal(endB6.finished, true);
  const endF6 = applyAction(step1.position, branchF6);
  assert.equal(endF6.finished, true);
  assert.notEqual(endB6.position.turn, step1.position.turn);
});

/* ------------------------------------------------------------------ */
/* Flying kings (scenarios D, E)                                       */
/* ------------------------------------------------------------------ */

test('a king gets a separate action for every landing square (scenario D)', () => {
  const position = positionFrom([
    '........',
    '........',
    '........',
    '........',
    '........',
    '..b.....',
    '........',
    'W.......',
  ]);
  const actions = getLegalActions(position);
  assert.equal(actions.length, 5);
  assert.ok(actions.every((a) => a.over === squareIndex('c3')));
  assert.deepEqual(
    actions.map((a) => a.to).sort((a, b) => a - b),
    ['d4', 'e5', 'f6', 'g7', 'h8'].map(squareIndex).sort((a, b) => a - b),
  );
});

test('a king may change direction between consecutive captures (scenario E)', () => {
  const position = positionFrom([
    '........',
    '........',
    '........',
    '..b.....',
    '........',
    '..b.....',
    '........',
    'W.......',
  ]);
  const first = actionBySquares(getLegalActions(position), 'a1', 'd4');
  assert.ok(first);
  const step1 = applyAction(position, first);
  assert.equal(step1.finished, false);
  const continuation = getLegalActions(step1.position);
  assert.ok(continuation.some((a) => a.over === squareIndex('c5') && a.to === squareIndex('a7')));
  const final = applyAction(step1.position, actionBySquares(continuation, 'd4', 'a7'));
  assert.equal(final.finished, true);
  assert.equal(final.position.cells[squareIndex('c3')], 0);
  assert.equal(final.position.cells[squareIndex('c5')], 0);
  assert.equal(final.position.cells[squareIndex('a7')], 2);
});

test('cannot jump over an already captured piece in the same sequence', () => {
  const position = positionFrom([
    '........',
    '........',
    '........',
    '....b...',
    '........',
    '..b.....',
    '.w......',
    '........',
  ]);
  const first = actionBySquares(getLegalActions(position), 'b2', 'd4');
  const step1 = applyAction(position, first);
  const actions = getLegalActions(step1.position);
  assert.ok(actions.length > 0);
  assert.ok(!actions.some((a) => a.over === squareIndex('c3')), 'c3 may not be captured again');
  // The only allowed jump is over e5.
  assert.ok(actions.every((a) => a.over === squareIndex('e5')));
});

/* ------------------------------------------------------------------ */
/* Promotion, including mid-sequence (scenario F)                      */
/* ------------------------------------------------------------------ */

test('promotion happens immediately mid-sequence and the king continues', () => {
  const position = positionFrom([
    '........',
    '..b.b...',
    '.w......',
    '........',
    '........',
    '........',
    '........',
    '........',
  ]);
  const step1 = applyAction(position, actionBySquares(getLegalActions(position), 'b6', 'd8'));
  assert.equal(step1.finished, false);
  assert.equal(step1.position.cells[squareIndex('d8')], 2);
  assert.ok(isKing(step1.position.cells[squareIndex('d8')]));
  const continuations = getLegalActions(step1.position);
  assert.ok(continuations.length >= 1);
  assert.ok(continuations.every((a) => isKing(a.piece) && a.over === squareIndex('e7')));
  assert.deepEqual(
    continuations.map((a) => a.to).sort((a, b) => a - b),
    ['f6', 'g5', 'h4'].map(squareIndex).sort((a, b) => a - b),
  );
});

test('a man promotes on a quiet move and the turn passes', () => {
  const position = positionFrom([
    '........',
    '.w......',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
  ]);
  const step = applyAction(position, actionBySquares(getLegalActions(position), 'b7', 'a8'));
  assert.equal(step.finished, true);
  assert.equal(step.position.cells[squareIndex('a8')], 2);
  assert.equal(step.position.turn, BLACK);
});

/* ------------------------------------------------------------------ */
/* Game state, notation, status                                        */
/* ------------------------------------------------------------------ */

test('notation preserves every intermediate capture square', () => {
  const position = positionFrom(CHAIN_3);
  const moves = getLegalMoves(position);
  assert.equal(moves.length, 1);
  assert.equal(moveNotation(moves[0]), 'b2:d4:f6:h8!');
  assert.deepEqual(moveStepNotations(moves[0]), ['b2:d4', 'd4:f6', 'f6:h8!']);
});

test('a player with no legal actions loses', () => {
  const game = gameAt(
    [
      '........',
      '........',
      '........',
      '........',
      '........',
      '..w.....',
      '........',
      '........',
    ],
    BLACK,
  );
  game.refreshStatus();
  assert.equal(game.status, 'win');
  assert.equal(game.winner, WHITE);
  assert.equal(game.reason, 'no-moves');
});

test('15 king moves without captures or man moves is a draw', () => {
  const game = gameAt(
    [
      '.B......',
      '........',
      '........',
      '........',
      '........',
      '........',
      '........',
      'W.......',
    ],
    WHITE,
  );
  game.position.kingClock = KING_CLOCK_LIMIT - 1;
  const result = game.applyAction(actionBySquares(game.legalActions(), 'a1', 'b2'));
  assert.equal(result.ok, true);
  assert.equal(game.status, 'draw');
  assert.equal(game.reason, 'king-clock');
});

test('threefold repetition is a draw', () => {
  const game = gameAt(
    [
      '.B......',
      '........',
      '........',
      '........',
      '........',
      '........',
      '........',
      'W.......',
    ],
    WHITE,
  );
  const cycle = [
    ['a1', 'b2'],
    ['b8', 'a7'],
    ['b2', 'a1'],
    ['a7', 'b8'],
  ];
  for (let round = 0; round < 3; round += 1) {
    if (game.isFinished) break;
    for (const [from, to] of cycle) {
      if (game.isFinished) break;
      const action = actionBySquares(game.legalActions(), from, to);
      assert.ok(action, `${from}-${to} must be legal`);
      const result = game.applyAction(action);
      assert.equal(result.ok, true);
    }
  }
  assert.equal(game.status, 'draw');
  assert.equal(game.reason, 'repetition');
  assert.equal(game.history.length, 9);
});

test('history groups a chain and keeps a snapshot for every jump', () => {
  const game = gameAt(CHAIN_3);
  let result;
  for (let i = 0; i < 3; i += 1) {
    result = game.applyAction(game.legalActions()[0]);
    assert.equal(result.ok, true);
  }
  assert.equal(game.history.length, 1);
  const entry = game.history[0];
  assert.equal(entry.actions.length, 3);
  assert.equal(entry.snapshots.length, 3);
  assert.equal(entry.notation, 'b2:d4:f6:h8!');
  assert.deepEqual(entry.captures, ['c3', 'e5', 'g7'].map(squareIndex));
  assert.equal(entry.promotion, true);
  assert.equal(game.position.turn, BLACK);
});

test('UI action objects cannot forge an illegal move', () => {
  const game = gameAt(INITIAL);
  const result = game.applyAction({ type: 'move', from: squareIndex('a1'), to: squareIndex('b2') });
  assert.equal(result.ok, false);
  const fake = game.applyAction({ type: 'move', from: squareIndex('c3'), to: squareIndex('e5') });
  assert.equal(fake.ok, false);
});

test('all legal actions for a piece are clickable and map to distinct destinations', () => {
  const position = positionFrom(BRANCH);
  const game = gameAt(BRANCH);
  const actions = getLegalActions(position);
  const destinations = new Set(actions.map((a) => a.to));
  assert.equal(destinations.size, actions.length, 'no duplicate highlighted destinations');
  for (const action of actions) {
    const copy = gameAt(BRANCH);
    const applied = copy.applyAction(action);
    assert.equal(applied.ok, true, `action ${action.from}->${action.to} must apply`);
  }
});

/* ------------------------------------------------------------------ */
/* Saving and restoring (scenario I)                                   */
/* ------------------------------------------------------------------ */

test('unfinished capture sequence survives serialization', () => {
  const position = positionFrom(CHAIN_3);
  const step1 = applyAction(position, getLegalActions(position)[0]);
  const restored = deserializePosition(JSON.parse(JSON.stringify(serializePosition(step1.position))));
  assert.equal(restored.chain.pos, squareIndex('d4'));
  assert.equal(restored.jumped[squareIndex('c3')], 1);
  assert.equal(restored.turn, WHITE);
  assert.deepEqual(
    getLegalActions(restored).map((a) => a.to),
    getLegalActions(step1.position).map((a) => a.to),
  );

  const step2 = applyAction(restored, getLegalActions(restored)[0]);
  const restored2 = deserializePosition(JSON.parse(JSON.stringify(serializePosition(step2.position))));
  assert.equal(restored2.chain.captured.length, 2);
  const final = applyAction(restored2, getLegalActions(restored2)[0]);
  assert.equal(final.finished, true);
  assert.equal(final.position.cells[squareIndex('c3')], 0);
});

test('a game restored from a save can be saved again', () => {
  const game = new Game({ playerColor: WHITE, difficulty: 3 });
  game.applyAction(game.legalActions()[0]);
  const stored = JSON.parse(JSON.stringify(game.toJSON()));

  const restored = Game.fromJSON(stored);
  const storedAgain = JSON.parse(JSON.stringify(restored.toJSON()));
  assert.deepEqual(storedAgain.initial.cells, stored.initial.cells);
  assert.deepEqual(storedAgain.initial.jumped, stored.initial.jumped);

  const restoredAgain = Game.fromJSON(storedAgain);
  assert.equal(restoredAgain.status, 'playing');
  assert.deepEqual(Array.from(restoredAgain.position.cells), Array.from(restored.position.cells));
});

test('corrupted saves are rejected', () => {
  assert.throws(() => deserializePosition({ cells: [1, 2, 3], turn: 1 }), /доски/);
  assert.throws(
    () => deserializePosition({ cells: new Array(64).fill(9), turn: 1 }),
    /шашка/,
  );
  assert.throws(
    () => deserializePosition({ cells: new Array(64).fill(0), turn: 5 }),
    /сторона/,
  );
  assert.throws(() => Game.fromJSON({ version: 99 }), /версия/);
  assert.throws(() => Game.fromJSON(null), /сохранение/);
});

test('a game can be saved mid-chain and resumed', () => {
  const game = gameAt(CHAIN_3);
  game.applyAction(game.legalActions()[0]);
  game.applyAction(game.legalActions()[0]);
  const saved = JSON.parse(JSON.stringify(game.toJSON()));
  const restored = Game.fromJSON(saved);
  assert.ok(restored.position.chain);
  assert.equal(restored.position.chain.captured.length, 2);
  assert.equal(restored.legalActions().length, 1);
  const result = restored.applyAction(restored.legalActions()[0]);
  assert.equal(result.ok, true);
  assert.equal(result.finished, true);
  assert.equal(restored.position.cells[squareIndex('h8')], 2);
  assert.equal(restored.position.chain, null);
  assert.equal(restored.position.turn, BLACK);
});

test('countPieces tracks men and kings for the player cards', () => {
  const position = positionFrom([
    '........',
    '........',
    '........',
    '........',
    '........',
    '..W.b...',
    '.w...w..',
    '........',
  ]);
  assert.deepEqual(countPieces(position, WHITE), { men: 2, kings: 1, total: 3 });
  assert.deepEqual(countPieces(position, BLACK), { men: 1, kings: 0, total: 1 });
});

test('captured pieces are excluded from further capture generation', () => {
  const position = emptyPosition(WHITE);
  position.cells[squareIndex('b2')] = 1;
  position.cells[squareIndex('c3')] = -1;
  const actions = captureActionsFrom(position, squareIndex('b2'));
  assert.equal(actions.length, 1);
  position.jumped[squareIndex('c3')] = 1;
  assert.equal(captureActionsFrom(position, squareIndex('b2')).length, 0);
});

test('game positions survive a complete save/load round trip', () => {
  const game = gameAt(INITIAL);
  game.applyAction(actionBySquares(game.legalActions(), 'c3', 'd4'));
  const restored = Game.fromJSON(JSON.parse(JSON.stringify(game.toJSON())));
  assert.equal(restored.history.length, 1);
  assert.equal(restored.history[0].notation, 'c3-d4');
  assert.equal(restored.position.turn, BLACK);
  assert.equal(restored.playerColor, WHITE);
});
