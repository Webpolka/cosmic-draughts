import {
  CELLS,
  WHITE,
  WHITE_MAN,
  WHITE_KING,
  BLACK_MAN,
  BLACK_KING,
  promotionRow,
  DIRECTIONS,
  forwardDirections,
} from './constants.js';

/* ------------------------------------------------------------------ */
/* Board helpers                                                       */
/* ------------------------------------------------------------------ */

export function onBoard(row, col) {
  return row >= 0 && row < 8 && col >= 0 && col < 8;
}

export function isPlayable(index) {
  return ((index >> 3) + (index & 7)) % 2 === 1;
}

export function colorOf(piece) {
  return piece > 0 ? WHITE : -WHITE;
}

export function isKing(piece) {
  return piece === WHITE_KING || piece === BLACK_KING;
}

export function isMan(piece) {
  return piece === WHITE_MAN || piece === BLACK_MAN;
}

export function kingOf(piece) {
  return piece > 0 ? WHITE_KING : BLACK_KING;
}

function enemyOf(color) {
  return -color;
}

/* ------------------------------------------------------------------ */
/* Position                                                            */
/* ------------------------------------------------------------------ */

/**
 * Create the standard initial Russian draughts position.
 * Black occupies rows 0-2, white rows 5-7, white moves first.
 */
export function createInitialCells() {
  const cells = new Int8Array(CELLS);
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      if ((row + col) % 2 !== 1) continue;
      const index = row * 8 + col;
      if (row < 3) cells[index] = BLACK_MAN;
      else if (row > 4) cells[index] = WHITE_MAN;
    }
  }
  return cells;
}

export function createInitialPosition() {
  return {
    cells: createInitialCells(),
    jumped: new Uint8Array(CELLS),
    turn: WHITE,
    chain: null,
    kingClock: 0,
  };
}

export function clonePosition(position) {
  return {
    cells: position.cells.slice(),
    jumped: position.jumped ? position.jumped.slice() : new Uint8Array(CELLS),
    turn: position.turn,
    chain: position.chain
      ? {
          origin: position.chain.origin,
          pos: position.chain.pos,
          path: position.chain.path.slice(),
          captured: position.chain.captured.slice(),
        }
      : null,
    kingClock: position.kingClock || 0,
  };
}

/** A position with no pieces is useful for tests. */
export function emptyPosition(turn = WHITE) {
  return {
    cells: new Int8Array(CELLS),
    jumped: new Uint8Array(CELLS),
    turn,
    chain: null,
    kingClock: 0,
  };
}

export function piecesOf(position, color) {
  const result = [];
  for (let i = 0; i < CELLS; i += 1) {
    const piece = position.cells[i];
    if (piece !== 0 && Math.sign(piece) === color) result.push(i);
  }
  return result;
}

export function countPieces(position, color) {
  let men = 0;
  let kings = 0;
  for (let i = 0; i < CELLS; i += 1) {
    const piece = position.cells[i];
    if (piece === 0 || Math.sign(piece) !== color) continue;
    if (isKing(piece)) kings += 1;
    else men += 1;
  }
  return { men, kings, total: men + kings };
}

/* ------------------------------------------------------------------ */
/* Action generation                                                   */
/* ------------------------------------------------------------------ */

/**
 * Generate every single jump available to the piece currently standing on
 * `from`. A jump is one atomic move to the landing square behind the captured
 * piece. For kings every legal landing square along the diagonal produces a
 * separate action.
 *
 * Captured pieces are represented by position.jumped and stay on the board
 * until the whole capture sequence is finished, exactly as in Russian
 * draughts. They cannot be captured again and their squares remain occupied.
 */
export function captureActionsFrom(position, from) {
  const piece = position.cells[from];
  if (piece === 0) return [];

  const row = from >> 3;
  const col = from & 7;
  const actions = [];

  if (isKing(piece)) {
    for (const [dr, dc] of DIRECTIONS) {
      let row1 = row + dr;
      let col1 = col + dc;

      // Skip empty squares until the first occupied one.
      while (onBoard(row1, col1) && position.cells[row1 * 8 + col1] === 0) {
        row1 += dr;
        col1 += dc;
      }
      if (!onBoard(row1, col1)) continue;

      const targetIndex = row1 * 8 + col1;
      const target = position.cells[targetIndex];
      if (target === 0) continue;
      if (Math.sign(target) === Math.sign(piece)) continue;
      // A piece that has already been captured in this sequence cannot be
      // jumped over a second time.
      if (position.jumped[targetIndex]) continue;

      // Every empty square behind the target is a separate legal landing.
      let row2 = row1 + dr;
      let col2 = col1 + dc;
      while (onBoard(row2, col2)) {
        const landing = row2 * 8 + col2;
        if (position.cells[landing] !== 0) break;
        actions.push({
          type: 'capture',
          from,
          to: landing,
          over: targetIndex,
          piece,
        });
        row2 += dr;
        col2 += dc;
      }
    }
    return actions;
  }

  // Men capture one square in every diagonal direction (forwards and backwards).
  for (const [dr, dc] of DIRECTIONS) {
    const midRow = row + dr;
    const midCol = col + dc;
    const landingRow = row + 2 * dr;
    const landingCol = col + 2 * dc;
    if (!onBoard(midRow, midCol) || !onBoard(landingRow, landingCol)) continue;

    const over = midRow * 8 + midCol;
    const to = landingRow * 8 + landingCol;
    const target = position.cells[over];
    if (target === 0) continue;
    if (Math.sign(target) !== enemyOf(Math.sign(piece))) continue;
    if (position.jumped[over]) continue;
    if (position.cells[to] !== 0) continue;

    actions.push({ type: 'capture', from, to, over, piece });
  }
  return actions;
}

/** Normal (non-capturing) moves for a single piece. */
export function moveActionsFrom(position, from) {
  const piece = position.cells[from];
  if (piece === 0) return [];
  const row = from >> 3;
  const col = from & 7;
  const actions = [];

  if (isKing(piece)) {
    for (const [dr, dc] of DIRECTIONS) {
      let row1 = row + dr;
      let col1 = col + dc;
      while (onBoard(row1, col1)) {
        const to = row1 * 8 + col1;
        if (position.cells[to] !== 0) break;
        actions.push({ type: 'move', from, to, over: null, piece });
        row1 += dr;
        col1 += dc;
      }
    }
    return actions;
  }

  for (const [dr, dc] of forwardDirections(Math.sign(piece))) {
    const row1 = row + dr;
    const col1 = col + dc;
    if (!onBoard(row1, col1)) continue;
    const to = row1 * 8 + col1;
    if (position.cells[to] !== 0) continue;
    actions.push({ type: 'move', from, to, over: null, piece });
  }
  return actions;
}

/**
 * All atomic actions for the side to move, taking mandatory capture and an
 * unfinished capture sequence into account.
 *
 * During a sequence only the attacking piece may act and only by capturing.
 */
export function getLegalActions(position) {
  if (position.chain) {
    return captureActionsFrom(position, position.chain.pos);
  }

  const color = position.turn;
  let hasCapture = false;
  const captures = [];
  const simple = [];

  for (let i = 0; i < CELLS; i += 1) {
    const piece = position.cells[i];
    if (piece === 0 || Math.sign(piece) !== color) continue;

    const pieceCaptures = captureActionsFrom(position, i);
    if (pieceCaptures.length) {
      hasCapture = true;
      captures.push(...pieceCaptures);
    } else {
      simple.push(...moveActionsFrom(position, i));
    }
  }

  return hasCapture ? captures : simple;
}

/** True when the side to move must capture. */
export function mustCapture(position) {
  if (position.chain) return true;
  const color = position.turn;
  for (let i = 0; i < CELLS; i += 1) {
    const piece = position.cells[i];
    if (piece === 0 || Math.sign(piece) !== color) continue;
    if (captureActionsFrom(position, i).length) return true;
  }
  return false;
}

/* ------------------------------------------------------------------ */
/* Applying actions                                                    */
/* ------------------------------------------------------------------ */

function clearJumped(cells, jumped) {
  for (let i = 0; i < CELLS; i += 1) {
    if (jumped[i]) cells[i] = 0;
  }
}

/**
 * Apply one atomic action to a position and return a new position.
 *
 * For a capture: the captured piece is only marked as jumped. It stays on the
 * board (and blocks squares) until the last jump of the sequence, when all
 * captured pieces are removed together.
 *
 * Returns { position, finished, captured, promoted, actions? }.
 */
export function applyAction(position, action) {
  const next = clonePosition(position);
  const piece = next.cells[action.from];
  if (piece === 0) throw new Error('applyAction: empty source square');

  const promoter = !isKing(piece) && (action.to >> 3) === promotionRow(Math.sign(piece));
  const resultingPiece = promoter ? kingOf(piece) : piece;

  next.cells[action.from] = 0;
  next.cells[action.to] = resultingPiece;

  if (action.type === 'move') {
    next.turn = enemyOf(next.turn);
    next.kingClock = isKing(piece) ? (next.kingClock || 0) + 1 : 0;
    next.jumped.fill(0);
    return {
      position: next,
      finished: true,
      captured: [],
      promoted: promoter,
    };
  }

  if (action.type !== 'capture') throw new Error(`Unknown action type: ${action.type}`);
  if (action.over == null) throw new Error('applyAction: capture without target');

  next.jumped[action.over] = 1;

  const chain = next.chain
    ? {
        origin: next.chain.origin,
        pos: action.to,
        path: [...next.chain.path, action.to],
        captured: [...next.chain.captured, action.over],
      }
    : {
        origin: action.from,
        pos: action.to,
        path: [action.from, action.to],
        captured: [action.over],
      };

  // Promotion takes effect immediately, including in the middle of a capture
  // sequence: the piece continues as a flying king.
  const continuations = captureActionsFrom(next, action.to);

  if (continuations.length > 0) {
    next.chain = chain;
    return {
      position: next,
      finished: false,
      captured: [action.over],
      promoted: promoter,
      continuations,
    };
  }

  // Sequence complete: remove every captured piece at once.
  clearJumped(next.cells, next.jumped);
  next.jumped.fill(0);
  next.chain = null;
  next.turn = enemyOf(next.turn);
  next.kingClock = 0;

  return {
    position: next,
    finished: true,
    captured: [action.over],
    allCaptured: chain.captured.slice(),
    promoted: promoter,
    chainPath: chain.path.slice(),
  };
}

/* ------------------------------------------------------------------ */
/* Full moves                                                          */
/* ------------------------------------------------------------------ */

/**
 * Expand atomic actions into complete legal moves. A move is a sequence of
 * one or more atomic actions; every intermediate jump is preserved.
 *
 * Each move: { actions, from, to, captures, promotions, isCapture }
 */
export function getLegalMoves(position) {
  const moves = [];

  const walk = (current, prefix) => {
    const actions = getLegalActions(current);
    for (const action of actions) {
      const result = applyAction(current, action);
      const sequence = [...prefix, action];
      if (result.finished) {
        const captures = sequence
          .filter((a) => a.type === 'capture')
          .map((a) => a.over);
        moves.push({
          actions: sequence,
          from: sequence[0].from,
          to: sequence[sequence.length - 1].to,
          captures,
          promotions: sequence.filter((a) => {
            const p = a.piece;
            return !isKing(p) && (a.to >> 3) === promotionRow(Math.sign(p));
          }).length,
          isCapture: captures.length > 0,
        });
      } else {
        walk(result.position, sequence);
      }
    }
  };

  walk(position, []);
  return moves;
}

/** Count legal complete moves without building every action list. */
export function countLegalMoves(position) {
  const actions = getLegalActions(position);
  if (!position.chain && actions.length > 0 && actions[0].type === 'move') {
    // Without captures every generated action is a complete move.
    return actions.length;
  }
  let count = 0;
  const walk = (current) => {
    for (const action of getLegalActions(current)) {
      const result = applyAction(current, action);
      if (result.finished) count += 1;
      else walk(result.position);
    }
  };
  walk(position);
  return count;
}
