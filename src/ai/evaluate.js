import { CELLS, WHITE, BLACK } from '../engine/constants.js';
import { isKing } from '../engine/moves.js';

export const MAN_VALUE = 100;
export const KING_VALUE = 320;

/**
 * Count pseudo-legal quiet moves for one side. Cheap and used as a mobility
 * term in the evaluation.
 */
function mobility(cells, color) {
  let count = 0;
  for (let i = 0; i < CELLS; i += 1) {
    const piece = cells[i];
    if (piece === 0 || Math.sign(piece) !== color) continue;
    const row = i >> 3;
    const col = i & 7;

    if (isKing(piece)) {
      const dirs = [
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
      ];
      for (const [dr, dc] of dirs) {
        let r = row + dr;
        let c = col + dc;
        while (r >= 0 && r < 8 && c >= 0 && c < 8) {
          if (cells[r * 8 + c] !== 0) break;
          count += 1;
          r += dr;
          c += dc;
        }
      }
    } else {
      const forward = color === WHITE ? [-1, 0] : [1, 0];
      for (const dc of [-1, 1]) {
        const r = row + forward[0];
        const c = col + dc;
        if (r < 0 || r > 7 || c < 0 || c > 7) continue;
        if (cells[r * 8 + c] === 0) count += 1;
      }
    }
  }
  return count;
}

function positionalValue(piece, index) {
  const row = index >> 3;
  const col = index & 7;
  const color = Math.sign(piece);
  const king = isKing(piece);
  let value = king ? KING_VALUE : MAN_VALUE;

  // Central squares are slightly more valuable; the rim is a little worse.
  const centerDistance = Math.abs(col - 3.5) + Math.abs(row - 3.5);
  value += Math.max(0, 6 - centerDistance) * (king ? 2.5 : 1.5);
  if (col === 0 || col === 7) value -= 2;

  if (!king) {
    // Advancement: white moves towards row 0, black towards row 7.
    const progress = color === WHITE ? 7 - row : row;
    value += progress * 3;
    if (progress === 6) value += 8; // one step from promotion
    // Keeping a piece on the back rank is defensively useful.
    if ((color === WHITE && row === 7) || (color === BLACK && row === 0)) value += 6;
  }

  return value;
}

/**
 * Static evaluation from white's point of view (positive = white better).
 */
export function evaluate(position) {
  const cells = position.cells;
  let score = 0;
  let whiteKings = 0;
  let blackKings = 0;

  for (let i = 0; i < CELLS; i += 1) {
    const piece = cells[i];
    if (piece === 0) continue;
    if (piece > 0) {
      score += positionalValue(piece, i);
      if (isKing(piece)) whiteKings += 1;
    } else {
      score -= positionalValue(piece, i);
      if (isKing(piece)) blackKings += 1;
    }
  }

  score += (mobility(cells, WHITE) - mobility(cells, BLACK)) * 1.5;

  // A king on the board creates pressure; a large material advantage with
  // kings is worth slightly more than the raw sum.
  if (whiteKings && !blackKings) score += whiteKings * 8;
  if (blackKings && !whiteKings) score -= blackKings * 8;

  return score;
}

/** Evaluation from the point of view of the side to move. */
export function evaluateForTurn(position) {
  const score = evaluate(position);
  return position.turn === WHITE ? score : -score;
}

export { mobility };
