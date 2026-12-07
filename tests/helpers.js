import { WHITE, EMPTY, squareIndex } from '../src/engine/constants.js';
import { emptyPosition } from '../src/engine/moves.js';

/**
 * Build a position from an 8-line ASCII board (top row first).
 *   . empty   w white man   W white king   b black man   B black king
 */
export function positionFrom(rows, turn = WHITE) {
  if (rows.length !== 8) throw new Error('8 rows required');
  const position = emptyPosition(turn);
  for (let row = 0; row < 8; row += 1) {
    const line = rows[row].replace(/\s+/g, '');
    if (line.length !== 8) throw new Error(`row ${row} must have 8 columns`);
    for (let col = 0; col < 8; col += 1) {
      const ch = line[col];
      const index = row * 8 + col;
      if (ch === '.') continue;
      const value = ch === 'w' ? 1 : ch === 'W' ? 2 : ch === 'b' ? -1 : ch === 'B' ? -2 : EMPTY;
      if (value === EMPTY) throw new Error(`bad char ${ch}`);
      position.cells[index] = value;
    }
  }
  return position;
}

export function pieceAt(position, name) {
  return position.cells[squareIndex(name)];
}

export function findAction(actions, from, to) {
  const index = actions.findIndex((a) => a.from === from && a.to === to);
  return index >= 0 ? actions[index] : null;
}

export function actionBySquares(actions, fromName, toName) {
  return findAction(actions, squareIndex(fromName), squareIndex(toName));
}

export { WHITE, squareIndex };
