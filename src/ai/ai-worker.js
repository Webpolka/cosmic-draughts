import { chooseMove } from './search.js';
import { deserializePosition } from '../engine/game.js';

self.onmessage = (event) => {
  const data = event.data || {};
  if (data.type !== 'search') return;
  const { requestId, level, position } = data;
  try {
    const parsed = deserializePosition(position);
    const move = chooseMove(parsed, { level });
    self.postMessage({ type: 'result', requestId, move });
  } catch (error) {
    self.postMessage({
      type: 'error',
      requestId,
      message: error && error.message ? error.message : String(error),
    });
  }
};
