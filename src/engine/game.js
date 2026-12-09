import { CELLS, WHITE, BLACK } from './constants.js';
import {
  applyAction,
  clonePosition,
  createInitialPosition,
  getLegalActions,
  isKing,
} from './moves.js';
import { moveNotation, moveStepNotations, actionPromotes } from './notation.js';

export const SAVE_VERSION = 1;
export const KING_CLOCK_LIMIT = 30; // 15 moves by each side without man moves or captures
export const REPETITION_LIMIT = 3;

const VALID_CELLS = new Set([0, 1, 2, -1, -2]);

/* ------------------------------------------------------------------ */
/* Serialization                                                       */
/* ------------------------------------------------------------------ */

export function serializePosition(position) {
  return {
    cells: Array.from(position.cells),
    jumped: Array.from(position.jumped || new Uint8Array(CELLS)),
    turn: position.turn,
    kingClock: position.kingClock || 0,
    chain: position.chain
      ? {
          origin: position.chain.origin,
          pos: position.chain.pos,
          path: position.chain.path.slice(),
          captured: position.chain.captured.slice(),
        }
      : null,
  };
}

function validIndex(value) {
  return Number.isInteger(value) && value >= 0 && value < CELLS;
}

export function deserializePosition(data) {
  if (!data || typeof data !== 'object') throw new Error('Некорректная позиция');
  if (!Array.isArray(data.cells) || data.cells.length !== CELLS) {
    throw new Error('Некорректный размер доски');
  }
  const cells = new Int8Array(CELLS);
  for (let i = 0; i < CELLS; i += 1) {
    const value = data.cells[i];
    if (!VALID_CELLS.has(value)) throw new Error('Некорректная шашка на доске');
    cells[i] = value;
  }
  const jumped = new Uint8Array(CELLS);
  if (data.jumped != null) {
    if (!Array.isArray(data.jumped) || data.jumped.length !== CELLS) {
      throw new Error('Некорректные побитые шашки');
    }
    for (let i = 0; i < CELLS; i += 1) jumped[i] = data.jumped[i] ? 1 : 0;
  }
  if (data.turn !== WHITE && data.turn !== BLACK) throw new Error('Некорректная сторона хода');

  let chain = null;
  if (data.chain != null) {
    const c = data.chain;
    if (
      !validIndex(c.origin) ||
      !validIndex(c.pos) ||
      !Array.isArray(c.path) ||
      !Array.isArray(c.captured) ||
      c.path.length < 2 ||
      c.captured.length < 1 ||
      !c.path.every(validIndex) ||
      !c.captured.every(validIndex)
    ) {
      throw new Error('Некорректная незавершённая серия взятий');
    }
    chain = {
      origin: c.origin,
      pos: c.pos,
      path: c.path.slice(),
      captured: c.captured.slice(),
    };
    if (cells[chain.pos] === 0) throw new Error('Нет атакующей шашки в серии');
  }

  const kingClock = Number.isFinite(data.kingClock) ? Math.max(0, data.kingClock) : 0;
  return { cells, jumped, turn: data.turn, chain, kingClock };
}

function positionKey(position) {
  let key = position.turn === WHITE ? 'w' : 'b';
  for (let i = 0; i < CELLS; i += 1) key += position.cells[i] + ',';
  return key;
}

function validateAction(action, where) {
  if (!action || typeof action !== 'object') throw new Error(`Повреждена история (${where})`);
  if (action.type !== 'move' && action.type !== 'capture') {
    throw new Error(`Повреждена история (${where})`);
  }
  if (!validIndex(action.from) || !validIndex(action.to)) {
    throw new Error(`Повреждена история (${where})`);
  }
  if (action.type === 'capture' && !validIndex(action.over)) {
    throw new Error(`Повреждена история (${where})`);
  }
  if (action.over != null && !validIndex(action.over)) {
    throw new Error(`Повреждена история (${where})`);
  }
}

function validateHistoryEntry(entry, index) {
  const where = `ход ${index + 1}`;
  if (!entry || typeof entry !== 'object') throw new Error(`Повреждена история (${where})`);
  if (entry.side !== WHITE && entry.side !== BLACK) {
    throw new Error(`Повреждена история (${where})`);
  }
  if (!Array.isArray(entry.actions) || entry.actions.length === 0) {
    throw new Error(`Повреждена история (${where})`);
  }
  entry.actions.forEach((action) => validateAction(action, where));
  if (!Array.isArray(entry.snapshots) || entry.snapshots.length !== entry.actions.length) {
    throw new Error(`Повреждена история (${where})`);
  }
  entry.snapshots.forEach((snapshot) => deserializePosition(snapshot));
  deserializePosition(entry.end);
  if (typeof entry.notation !== 'string' || !entry.notation) {
    throw new Error(`Повреждена история (${where})`);
  }
  if (!Array.isArray(entry.steps) || entry.steps.length !== entry.actions.length) {
    throw new Error(`Повреждена история (${where})`);
  }
  if (!Array.isArray(entry.captures)) throw new Error(`Повреждена история (${where})`);
}

/* ------------------------------------------------------------------ */
/* Game                                                                */
/* ------------------------------------------------------------------ */

export class Game {
  /**
   * @param {object} options
   * @param {number} options.playerColor - WHITE or BLACK
   * @param {number} options.difficulty - 1..5
   */
  constructor({ playerColor = WHITE, difficulty = 3 } = {}) {
    this.id = `g_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    this.playerColor = playerColor === BLACK ? BLACK : WHITE;
    this.difficulty = Math.min(5, Math.max(1, Number(difficulty) || 3));
    this.position = createInitialPosition();
    this.initial = serializePosition(this.position);
    this.history = [];
    this.pending = null;
    this.lastMove = null;
    this.repetition = { [positionKey(this.position)]: 1 };
    this.status = 'playing'; // playing | win | draw
    this.winner = null;
    this.reason = null;
    this.startedAt = Date.now();
    this.finishedAt = null;
    this.resultRecorded = false;
  }

  get computerColor() {
    return -this.playerColor;
  }

  get turn() {
    return this.position.turn;
  }

  get isPlayerTurn() {
    return this.position.turn === this.playerColor;
  }

  get isComputerTurn() {
    return this.position.turn === this.computerColor;
  }

  get isFinished() {
    return this.status !== 'playing';
  }

  get chain() {
    return this.position.chain;
  }

  legalActions() {
    if (this.isFinished) return [];
    return getLegalActions(this.position);
  }

  /** All legal atomic actions from one square (used by highlighting). */
  actionsFrom(square) {
    return this.legalActions().filter((action) => action.from === square);
  }

  /**
   * Apply one atomic action after validating it against the engine's legally
   * generated actions. Every jump is applied separately.
   */
  applyAction(action) {
    if (this.isFinished) return { ok: false, error: 'Партия завершена' };
    const legal = getLegalActions(this.position);
    const match = legal.find(
      (candidate) =>
        candidate.from === action?.from &&
        candidate.to === action?.to &&
        candidate.type === action?.type &&
        (candidate.over ?? null) === (action?.over ?? null),
    );
    if (!match) return { ok: false, error: 'Недопустимое действие' };

    const side = this.position.turn;
    if (!this.pending) {
      this.pending = { side, actions: [], snapshots: [] };
    }

    const result = applyAction(this.position, match);
    this.position = result.position;

    const recorded = {
      type: match.type,
      from: match.from,
      to: match.to,
      over: match.over ?? null,
      piece: match.piece,
      promotion: actionPromotes(match),
    };
    this.pending.actions.push(recorded);
    this.pending.snapshots.push(serializePosition(this.position));

    if (!result.finished) {
      return {
        ok: true,
        finished: false,
        action: recorded,
        side,
        captured: result.captured,
        promoted: result.promoted,
      };
    }

    const actions = this.pending.actions;
    const snapshots = this.pending.snapshots;
    const entry = {
      side,
      actions,
      notation: moveNotation(actions),
      steps: moveStepNotations(actions),
      snapshots,
      end: serializePosition(this.position),
      captures: actions.filter((a) => a.type === 'capture').map((a) => a.over),
      promotion: actions.some((a) => a.promotion),
      createdAt: Date.now(),
    };
    this.history.push(entry);
    this.pending = null;

    this.lastMove = {
      side,
      path: [actions[0].from, ...actions.map((a) => a.to)],
      captures: entry.captures,
      actions,
    };

    this.repetition[positionKey(this.position)] =
      (this.repetition[positionKey(this.position)] || 0) + 1;

    this.refreshStatus();

    return {
      ok: true,
      finished: true,
      entry,
      side,
      captured: result.captured,
      promoted: result.promoted,
      status: this.status,
      winner: this.winner,
      reason: this.reason,
    };
  }

  refreshStatus() {
    if (this.status !== 'playing') return;
    if (getLegalActions(this.position).length === 0) {
      this.status = 'win';
      this.winner = -this.position.turn;
      this.reason = 'no-moves';
      this.finishedAt = Date.now();
      return;
    }
    if (this.position.kingClock >= KING_CLOCK_LIMIT) {
      this.status = 'draw';
      this.winner = null;
      this.reason = 'king-clock';
      this.finishedAt = Date.now();
      return;
    }
    if ((this.repetition[positionKey(this.position)] || 0) >= REPETITION_LIMIT) {
      this.status = 'draw';
      this.winner = null;
      this.reason = 'repetition';
      this.finishedAt = Date.now();
    }
  }

  /** Snapshot used by the history viewer: initial or after a given move. */
  snapshotFor(moveIndex, stepIndex = null) {
    if (moveIndex < 0) return this.initial;
    const entry = this.history[moveIndex];
    if (!entry) return serializePosition(this.position);
    if (stepIndex != null && entry.snapshots[stepIndex]) return entry.snapshots[stepIndex];
    return entry.end;
  }

  toJSON() {
    return {
      version: SAVE_VERSION,
      id: this.id,
      playerColor: this.playerColor,
      difficulty: this.difficulty,
      position: serializePosition(this.position),
      initial: serializePosition(this.initial),
      history: this.history,
      pending: this.pending,
      lastMove: this.lastMove,
      repetition: this.repetition,
      status: this.status,
      winner: this.winner,
      reason: this.reason,
      startedAt: this.startedAt,
      finishedAt: this.finishedAt,
      resultRecorded: this.resultRecorded,
    };
  }

  static fromJSON(data) {
    if (!data || typeof data !== 'object') throw new Error('Пустое сохранение');
    if (data.version !== SAVE_VERSION) throw new Error('Неподдерживаемая версия сохранения');
    if (data.playerColor !== WHITE && data.playerColor !== BLACK) {
      throw new Error('Некорректный цвет игрока');
    }
    const position = deserializePosition(data.position);
    if (!Array.isArray(data.history)) throw new Error('Некорректная история');
    if (data.status !== 'playing' && data.status !== 'win' && data.status !== 'draw') {
      throw new Error('Некорректный статус партии');
    }

    // Deep validation of history and pending state: a damaged save must be
    // rejected cleanly instead of crashing the game screen later.
    data.history.forEach((entry, index) => validateHistoryEntry(entry, index));
    if (data.pending != null) {
      if (!data.pending || typeof data.pending !== 'object') {
        throw new Error('Повреждён незавершённый ход');
      }
      if (data.pending.side !== WHITE && data.pending.side !== BLACK) {
        throw new Error('Повреждён незавершённый ход');
      }
      if (!Array.isArray(data.pending.actions) || !Array.isArray(data.pending.snapshots)) {
        throw new Error('Повреждён незавершённый ход');
      }
      if (data.pending.snapshots.length !== data.pending.actions.length) {
        throw new Error('Повреждён незавершённый ход');
      }
      data.pending.actions.forEach((action) => validateAction(action, 'незавершённый ход'));
      data.pending.snapshots.forEach((snapshot) => deserializePosition(snapshot));
      if (position.chain) {
        const lastAction = data.pending.actions[data.pending.actions.length - 1];
        if (!lastAction || lastAction.to !== position.chain.pos) {
          throw new Error('Незавершённая серия не совпадает с сохранённым ходом');
        }
      }
    }
    if (data.repetition != null) {
      if (typeof data.repetition !== 'object' || Array.isArray(data.repetition)) {
        throw new Error('Повреждён счётчик повторений');
      }
      for (const value of Object.values(data.repetition)) {
        if (!Number.isFinite(value) || value < 0) throw new Error('Повреждён счётчик повторений');
      }
    }

    const game = new Game({
      playerColor: data.playerColor,
      difficulty: data.difficulty,
    });
    game.id = typeof data.id === 'string' ? data.id : game.id;
    game.position = position;
    game.initial = data.initial ? deserializePosition(data.initial) : game.initial;
    game.history = data.history;
    game.pending = data.pending && typeof data.pending === 'object' ? data.pending : null;
    game.lastMove = data.lastMove || null;
    game.repetition =
      data.repetition && typeof data.repetition === 'object' ? data.repetition : {};
    game.status = data.status;
    game.winner = data.winner === WHITE || data.winner === BLACK ? data.winner : null;
    game.reason = typeof data.reason === 'string' ? data.reason : null;
    game.startedAt = Number(data.startedAt) || Date.now();
    game.finishedAt = Number(data.finishedAt) || null;
    game.resultRecorded = Boolean(data.resultRecorded);

    // Integrity checks for the saved state.
    if (position.chain) {
      const piece = position.cells[position.chain.pos];
      if (piece === 0 || Math.sign(piece) !== position.turn) {
        throw new Error('Повреждено состояние серии взятий');
      }
      if (game.pending == null) throw new Error('Незавершённая серия без истории хода');
    }
    if (game.pending && !Array.isArray(game.pending.actions)) {
      throw new Error('Повреждён незавершённый ход');
    }
    return game;
  }

  markers() {
    // Convenience for the UI: never let a component compute legality itself.
    return {
      turn: this.position.turn,
      mustCapture: this.position.chain != null || this.legalActions().some((a) => a.type === 'capture'),
      chain: Boolean(this.position.chain),
    };
  }
}

export { isKing, clonePosition };
