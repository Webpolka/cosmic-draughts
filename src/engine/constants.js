/**
 * Shared constants for the Russian draughts engine.
 *
 * The engine works on an 8x8 board stored as a flat array of 64 cells.
 * Index = row * 8 + col, row 0 is the top (black's back rank), row 7 the bottom
 * (white's back rank). Playable squares are the dark squares ((row + col) % 2 === 1).
 *
 * Piece codes are signed so that the sign is the side:
 *   +1 white man, +2 white king, -1 black man, -2 black king, 0 empty.
 */

export const SIZE = 8;
export const CELLS = 64;

export const WHITE = 1;
export const BLACK = -1;

export const EMPTY = 0;
export const WHITE_MAN = 1;
export const WHITE_KING = 2;
export const BLACK_MAN = -1;
export const BLACK_KING = -2;

/** All four diagonal directions as [rowDelta, colDelta]. */
export const DIRECTIONS = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

/** Forward directions for a side (men move forward only). */
export function forwardDirections(color) {
  return color === WHITE ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]];
}

/** Promotion row for a side: white promotes on row 0, black on row 7. */
export function promotionRow(color) {
  return color === WHITE ? 0 : 7;
}

export const FILES = 'abcdefgh';

/** Human readable square name, e.g. index 56 -> "a1". */
export function squareName(index) {
  if (index < 0 || index > 63) return '??';
  const row = index >> 3;
  const col = index & 7;
  return FILES[col] + (8 - row);
}

/** Parse a square name ("a1") to a board index. */
export function squareIndex(name) {
  if (typeof name !== 'string' || name.length !== 2) return -1;
  const col = FILES.indexOf(name[0]);
  const rank = Number(name[1]);
  if (col < 0 || !Number.isInteger(rank) || rank < 1 || rank > 8) return -1;
  return (8 - rank) * 8 + col;
}

export const SIDE_NAMES = {
  [WHITE]: 'Белые',
  [BLACK]: 'Чёрные',
};

export const LEVELS = [
  { id: 1, name: 'Новичок', description: 'Спокойный поиск, иногда ошибается' },
  { id: 2, name: 'Лёгкий', description: 'Замечает простые угрозы' },
  { id: 3, name: 'Средний', description: 'Полноценный поиск на несколько ходов' },
  { id: 4, name: 'Сложный', description: 'Глубокий расчёт комбинаций' },
  { id: 5, name: 'Мастер', description: 'Максимальная глубина и время анализа' },
];
