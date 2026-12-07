import { serializePosition } from '../engine/game.js';
import { chooseMove } from './search.js';

/**
 * Runs the search in a Web Worker so the interface never freezes.
 * A cancelled search is simply terminated; results are matched by request id.
 */
export class AIController {
  constructor() {
    this.worker = null;
    this.requestId = 0;
    this.pending = null;
    this.broken = false;
  }

  ensureWorker() {
    if (this.worker || this.broken) return this.worker;
    try {
      this.worker = new Worker(new URL('./ai-worker.js', import.meta.url), { type: 'module' });
      this.worker.onmessage = (event) => this.handleMessage(event.data);
      this.worker.onerror = () => {
        this.worker = null;
        this.broken = true;
        if (this.pending) this.runFallback();
      };
      this.worker.onmessageerror = () => {
        if (this.pending) this.runFallback();
      };
    } catch {
      this.broken = true;
      this.worker = null;
    }
    return this.worker;
  }

  handleMessage(data) {
    if (!this.pending || !data || data.requestId !== this.pending.requestId) return;
    const pending = this.pending;
    this.pending = null;
    if (data.type === 'result') pending.resolve(data.move);
    else pending.reject(new Error(data.message || 'Ошибка ИИ'));
  }

  runFallback() {
    const pending = this.pending;
    this.pending = null;
    if (!pending) return;
    const position = pending.position;
    const level = pending.level;
    setTimeout(() => {
      try {
        pending.resolve(chooseMove(position, { level, timeLimit: 600 }));
      } catch (error) {
        pending.reject(error);
      }
    }, 20);
  }

  /**
   * @param {object} position engine position
   * @param {number} level 1..5
   * @returns {Promise<object|null>}
   */
  search(position, level) {
    this.cancel();
    const requestId = ++this.requestId;
    return new Promise((resolve, reject) => {
      this.pending = { requestId, resolve, reject, position, level };
      const worker = this.ensureWorker();
      if (!worker) {
        this.runFallback();
        return;
      }
      try {
        worker.postMessage({
          type: 'search',
          requestId,
          level,
          position: serializePosition(position),
        });
      } catch {
        this.broken = true;
        this.runFallback();
      }
    });
  }

  cancel() {
    this.requestId += 1;
    const pending = this.pending;
    this.pending = null;
    if (pending) pending.reject(new Error('cancelled'));
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }

  destroy() {
    this.cancel();
  }
}
