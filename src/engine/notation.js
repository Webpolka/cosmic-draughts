import { squareName, promotionRow } from './constants.js';
import { isKing } from './moves.js';

/** Is this atomic action a promotion (a man reaching the last row)? */
export function actionPromotes(action) {
  if (!action || action.type !== 'capture' && action.type !== 'move') return false;
  const piece = action.piece;
  if (piece == null || isKing(piece)) return false;
  const color = Math.sign(piece);
  return (action.to >> 3) === promotionRow(color);
}

/** Notation of one atomic action, e.g. "c3-d4", "c3:e5" or "b2:d4!". */
export function actionNotation(action) {
  const separator = action.type === 'capture' ? ':' : '-';
  const promotion = actionPromotes(action) ? '!' : '';
  return `${squareName(action.from)}${separator}${squareName(action.to)}${promotion}`;
}

/**
 * Notation of a complete move. Consecutive captures are joined with ":",
 * so every intermediate landing square stays visible:
 *   c3:e5:g3
 */
export function moveNotation(move) {
  if (!move) return '';
  const actions = Array.isArray(move) ? move : move.actions;
  if (!actions || actions.length === 0) return '';

  const first = actions[0];
  let text = squareName(first.from);
  for (const action of actions) {
    const separator = action.type === 'capture' ? ':' : '-';
    const promotion = actionPromotes(action) ? '!' : '';
    text += `${separator}${squareName(action.to)}${promotion}`;
  }
  return text;
}

/** The same notation split into individual jumps/moves for the history UI. */
export function moveStepNotations(move) {
  const actions = Array.isArray(move) ? move : move.actions;
  return actions.map((action) => {
    const separator = action.type === 'capture' ? ':' : '-';
    const promotion = actionPromotes(action) ? '!' : '';
    return `${squareName(action.from)}${separator}${squareName(action.to)}${promotion}`;
  });
}
