import { BoardRenderer } from '../../render/boardRenderer.js';
import { AIController } from '../../ai/aiController.js';
import { cardHTML } from '../components/cards.js';
import { openModal, confirmDialog, closeActiveModal } from '../components/modal.js';
import { musicButtonHTML } from '../components/musicControls.js';
import { icon } from '../icons.js';
import { t } from '../../i18n/index.js';
import { WHITE, LEVELS } from '../../engine/constants.js';
import { countPieces, mustCapture } from '../../engine/moves.js';
import { serializePosition } from '../../engine/game.js';

const TOTAL_PER_SIDE = 12;

export function mountGame(app, { game, startPaused = false }) {
  const screen = new GameScreen(app, game, { startPaused });
  return { el: screen.el, destroy: () => screen.destroy() };
}

class GameScreen {
  constructor(app, game, { startPaused = false } = {}) {
    this.app = app;
    this.game = game;
    this.selected = null;
    this.busy = false;
    this.paused = Boolean(startPaused);
    this.preview = null;
    this.expanded = new Set();
    this.aiThinking = false;
    this.destroyed = false;
    this.endHandled = false;
    this.activeModal = null;
    this.lastHistoryLength = -1;
    this.reduceAnimations = Boolean(
      app.settings.reducedAnimations || app.reduceMotion,
    );
    this.ai = new AIController();

    this.build();
    this.setupRenderer();
    this.bindEvents();
    this.updateAll();
    this.fitBoard();
    requestAnimationFrame(() => this.fitBoard());
    if (this.paused) this.showPauseModal();
    else this.maybeComputerMove();
  }

  get difficultyName() {
    const id = this.game.difficulty;
    return t(`level.${id}.name`) || LEVELS.find((level) => level.id === id)?.name || '—';
  }

  get isMobile() {
    return window.matchMedia('(max-width: 1180px)').matches;
  }

  /* ------------------------------ markup ------------------------------- */

  build() {
    const el = document.createElement('div');
    el.className = 'screen game-screen';
    el.innerHTML = `
      <header class="game-header">
        <button class="icon-btn" type="button" data-act="menu" aria-label="${t('game.menu.aria')}" title="${t('game.menu.title')}">${icon('back')}</button>
        <div class="game-heading">
          <span class="game-name">COSMIC DRAUGHTS</span>
          <span class="game-difficulty-mobile" data-difficulty-mobile>${t('game.sideMeta', { value: this.difficultyName })}</span>
          <span class="game-status" data-status>${t('game.status.yourMove')}</span>
        </div>
        <div class="header-actions">
          <span class="difficulty-chip" data-difficulty-chip title="${t('game.difficulty')}">${this.difficultyName}</span>
          ${musicButtonHTML()}
          <button class="icon-btn" type="button" data-act="pause" aria-label="${t('game.pause.aria')}" title="${t('game.pause.title')}">${icon('pause')}</button>
          <button class="icon-btn" type="button" data-act="fullscreen" aria-label="${t('game.fullscreen.enter')}" title="${t('game.fullscreen.enter')}">${icon('fullscreen')}</button>
        </div>
      </header>

      <div class="game-layout">
        <aside class="side-panel">
          <div data-card="computer"></div>
          <div class="side-meta">${t('game.sideMeta', { value: this.difficultyName })}</div>
          <div data-card="player"></div>
          <div class="side-actions">
            <button class="btn btn-ghost btn-small" type="button" data-act="new">${icon('restart')} ${t('game.newGame')}</button>
            <button class="btn btn-ghost btn-small" type="button" data-act="history">${icon('history')} ${t('game.historyBtn')}</button>
            <button class="btn btn-ghost btn-small" type="button" data-act="menu">${icon('menu')} ${t('game.toMenu')}</button>
          </div>
        </aside>

        <section class="board-area">
          <div class="board-hint" data-hint>${t('game.status.yourMove')}</div>
          <div class="board-stage" data-stage>
            <canvas data-board aria-label="${t('game.board.aria')}"></canvas>
          </div>
          <div class="preview-bar" data-preview-bar hidden>
            <span class="preview-label" data-preview-label>${t('game.preview.label')}</span>
            <div class="preview-nav">
              <button class="icon-btn" type="button" data-nav="start" title="${t('game.preview.start')}">${icon('back')}</button>
              <button class="icon-btn" type="button" data-nav="prev" title="${t('game.preview.prev')}">${icon('back')}</button>
              <button class="icon-btn" type="button" data-nav="next" title="${t('game.preview.next')}">${icon('forward')}</button>
              <button class="btn btn-ghost btn-small" type="button" data-nav="latest">${t('game.preview.latest')}</button>
            </div>
          </div>
          <div class="mobile-bar">
            <button class="btn btn-ghost btn-small" type="button" data-act="history">${icon('history')} ${t('game.mobile.history')}</button>
            <button class="btn btn-ghost btn-small" type="button" data-act="new">${icon('restart')} ${t('game.mobile.new')}</button>
            <button class="btn btn-ghost btn-small" type="button" data-act="menu">${icon('menu')} ${t('game.mobile.menu')}</button>
          </div>
        </section>

        <aside class="history-panel" data-history-panel>
          <div class="panel-head">
            <h2>${t('game.history.title')}</h2>
            <button class="icon-btn mobile-only" type="button" data-act="close-history" aria-label="${t('game.history.close.aria')}">${icon('close')}</button>
          </div>
          <div class="history-nav">
            <button class="icon-btn" type="button" data-nav="start" title="${t('game.preview.start')}">${icon('back')}</button>
            <button class="icon-btn" type="button" data-nav="prev" title="${t('game.preview.prev')}">${icon('back')}</button>
            <button class="icon-btn" type="button" data-nav="next" title="${t('game.preview.next')}">${icon('forward')}</button>
            <button class="btn btn-ghost btn-small" type="button" data-nav="latest">${t('game.preview.latest')}</button>
          </div>
          <div class="history-list" data-history-list></div>
          <p class="history-note">${t('game.history.note')}</p>
        </aside>
      </div>
      <div class="drawer-backdrop" data-drawer-backdrop hidden></div>
    `;
    this.el = el;
    this.stage = el.querySelector('[data-stage]');
    this.canvas = el.querySelector('[data-board]');
    this.hint = el.querySelector('[data-hint]');
    this.statusEl = el.querySelector('[data-status]');
    this.difficultyMobileEl = el.querySelector('[data-difficulty-mobile]');
    this.computerCardSlot = el.querySelector('[data-card="computer"]');
    this.playerCardSlot = el.querySelector('[data-card="player"]');
    this.historyPanel = el.querySelector('[data-history-panel]');
    this.historyList = el.querySelector('[data-history-list]');
    this.previewBar = el.querySelector('[data-preview-bar]');
    this.previewLabel = el.querySelector('[data-preview-label]');
    this.drawerBackdrop = el.querySelector('[data-drawer-backdrop]');
  }

  setupRenderer() {
    this.renderer = new BoardRenderer(this.canvas, {
      orientation: this.game.playerColor === WHITE ? 'w' : 'b',
      onCellClick: (index) => this.handleCell(index),
      reduced: this.app.settings.reducedGraphics,
    });
    this.renderer.setAnimationEnabled(!this.reduceAnimations);
    this.renderer.start();
    this.resizeObserver = new ResizeObserver(() => this.fitBoard());
    this.resizeObserver.observe(this.stage);
    this.onWindowResize = () => this.fitBoard();
    window.addEventListener('resize', this.onWindowResize);
    window.addEventListener('orientationchange', this.onWindowResize);
  }

  bindEvents() {
    this.el.addEventListener('click', (event) => this.handleClick(event));
    this.drawerBackdrop.addEventListener('click', () => this.closeHistoryDrawer());
    document.addEventListener('keydown', this.onKeyDown = (event) => {
      if (event.key === 'Escape' && this.isMobile && this.historyPanel.classList.contains('open')) {
        this.closeHistoryDrawer();
      }
    });
    this.onFullscreenChange = () => this.updateFullscreenButton();
    document.addEventListener('fullscreenchange', this.onFullscreenChange);
    this.updateFullscreenButton();
  }

  /* ------------------------------ helpers ------------------------------ */

  fitBoard() {
    if (this.destroyed) return;
    const rect = this.stage.getBoundingClientRect();
    const size = Math.floor(Math.min(rect.width, rect.height) - 4);
    if (size >= 180) this.renderer.resize(size);
  }

  liveSnapshot() {
    return serializePosition(this.game.position);
  }

  currentSnapshot() {
    if (!this.preview) return this.liveSnapshot();
    return this.game.snapshotFor(this.preview.moveIndex, this.preview.stepIndex);
  }

  previewMoveEntry() {
    if (!this.preview) return null;
    return this.game.history[this.preview.moveIndex] || null;
  }

  /* ------------------------------- update ------------------------------ */

  updateAll() {
    if (this.destroyed) return;
    this.updateCards();
    this.updateStatus();
    this.updateHistory();
    this.updatePreviewBar();
    this.updateRenderer();
  }

  updateCards() {
    const snapshot = this.currentSnapshot();
    const position = { cells: snapshot.cells instanceof Int8Array ? snapshot.cells : Int8Array.from(snapshot.cells) };
    const playerCounts = countPieces(position, this.game.playerColor);
    const computerCounts = countPieces(position, this.game.computerColor);
    const turn = snapshot.turn;
    const finished = this.game.isFinished;

    this.playerCardSlot.innerHTML = cardHTML({
      side: t('game.side.player'),
      color: this.game.playerColor,
      men: playerCounts.men,
      kings: playerCounts.kings,
      captured: Math.max(0, TOTAL_PER_SIDE - computerCounts.total),
      active: !finished && turn === this.game.playerColor,
      thinking: false,
    });
    this.computerCardSlot.innerHTML = cardHTML({
      side: t('game.side.computer'),
      color: this.game.computerColor,
      men: computerCounts.men,
      kings: computerCounts.kings,
      captured: Math.max(0, TOTAL_PER_SIDE - playerCounts.total),
      active: !finished && turn === this.game.computerColor,
      thinking: this.aiThinking && !finished && turn === this.game.computerColor,
    });
  }

  updateStatus() {
    let status;
    let hint;
    let tone = '';

    if (this.game.isFinished) {
      status = this.resultTitle();
      hint = this.resultSubtitle();
      tone = 'finished';
    } else if (this.paused) {
      status = t('game.status.paused');
      hint = t('game.hint.paused');
    } else if (this.preview) {
      status = t('game.status.preview');
      hint = t('game.hint.preview');
      tone = 'preview';
    } else if (this.aiThinking || this.game.isComputerTurn) {
      status = t('game.status.computerThinking');
      hint = t('game.hint.thinking');
      tone = 'thinking';
    } else if (this.game.chain) {
      status = t('game.status.chain');
      const continuations = this.game.chain ? this.game.legalActions().length : 0;
      hint =
        continuations > 1
          ? t('game.hint.chainMultiple')
          : t('game.hint.chainSingle');
      tone = 'alert';
    } else if (mustCapture(this.game.position)) {
      status = t('game.status.mandatory');
      hint = t('game.hint.mandatory');
      tone = 'alert';
    } else {
      status = t('game.status.yourMove');
      hint = this.selected != null ? t('game.hint.selected') : t('game.hint.yourMove');
    }

    this.statusEl.textContent = status;
    if (this.difficultyMobileEl) {
      this.difficultyMobileEl.textContent = t('game.sideMeta', { value: this.difficultyName });
    }
    this.hint.textContent = hint;
    this.hint.dataset.tone = tone;
  }

  updateHistory() {
    const entries = this.game.history;
    if (!entries.length) {
      this.historyList.innerHTML = `<p class="history-empty">${t('game.history.empty')}</p>`;
      this.lastHistoryLength = 0;
      return;
    }

    const rows = entries.map((entry, index) => {
      const isActive = this.preview?.moveIndex === index;
      const expanded = this.expanded.has(index);
      const hasSteps = entry.actions.length > 1;
      const stepButtons = hasSteps
        ? `<div class="history-steps" ${expanded ? '' : 'hidden'}>
             ${entry.actions
               .map(
                 (action, stepIndex) => `
                   <button class="history-step ${
                     isActive && this.preview?.stepIndex === stepIndex ? 'is-active' : ''
                   }" type="button" data-preview-move="${index}" data-step="${stepIndex}">
                     ${entry.steps[stepIndex]}
                   </button>`,
               )
               .join('')}
           </div>`
        : '';
      return `
        <div class="history-entry ${isActive ? 'is-active' : ''}">
          <button class="history-move" type="button" data-preview="${index}">
            <span class="history-index">${index + 1}</span>
            <span class="history-token ${entry.side === WHITE ? 'white' : 'black'}"></span>
            <span class="history-notation">${entry.notation}</span>
            ${entry.captures.length ? `<span class="history-tag">×${entry.captures.length}</span>` : ''}
            ${entry.promotion ? '<span class="history-tag gold">♛</span>' : ''}
          </button>
          ${
            hasSteps
              ? `<button class="history-expand" type="button" data-expand="${index}" aria-expanded="${expanded}" title="${t('game.history.expand.aria')}">${expanded ? '−' : '+'}</button>`
              : ''
          }
          ${stepButtons}
        </div>`;
    });

    this.historyList.innerHTML = rows.join('');
    if (entries.length !== this.lastHistoryLength && !this.preview) {
      this.historyList.scrollTop = this.historyList.scrollHeight;
    }
    this.lastHistoryLength = entries.length;
  }

  updatePreviewBar() {
    if (!this.preview) {
      this.previewBar.hidden = true;
      return;
    }
    this.previewBar.hidden = false;
    const total = this.game.history.length;
    const index = this.preview.moveIndex;
    const step = this.preview.stepIndex;
    let label;
    if (index < 0) label = t('game.preview.initial');
    else if (step != null) label = t('game.preview.step', { index: index + 1, step: step + 1 });
    else label = t('game.preview.move', { index: index + 1, total });
    this.previewLabel.textContent = label;

    this.el.querySelectorAll('[data-nav]').forEach((button) => {
      const action = button.dataset.nav;
      if (action === 'start') button.disabled = index <= -1;
      else if (action === 'prev') button.disabled = index <= -1;
      else if (action === 'next') button.disabled = index >= total - 1 && step == null;
      else if (action === 'latest') button.disabled = !this.preview;
    });
  }

  updateRenderer() {
    const snapshot = this.currentSnapshot();
    const cells = snapshot.cells instanceof Int8Array ? snapshot.cells : Int8Array.from(snapshot.cells);
    const jumped = snapshot.jumped instanceof Uint8Array ? snapshot.jumped : Uint8Array.from(snapshot.jumped || []);
    const live = !this.preview && !this.game.isFinished;
    const actions = live ? this.game.legalActions() : [];

    if (live) {
      if (this.game.chain) this.selected = this.game.chain.pos;
      else if (this.selected != null && !actions.some((action) => action.from === this.selected)) {
        this.selected = null;
      }
      if (!this.game.isPlayerTurn) this.selected = null;
    } else {
      this.selected = null;
    }

    const selectable = [...new Set(actions.map((action) => action.from))];
    const selectedActions =
      live && this.selected != null ? actions.filter((action) => action.from === this.selected) : [];

    let lastMove = null;
    if (this.preview) {
      const entry = this.previewMoveEntry();
      if (entry) {
        lastMove = {
          path: [entry.actions[0].from, ...entry.actions.map((action) => action.to)],
          captures: entry.captures,
        };
      }
    } else {
      lastMove = this.game.lastMove;
    }

    this.renderer.setView({
      cells,
      jumped,
      selected: live ? this.selected : null,
      selectable,
      actions: selectedActions,
      lastMove,
      chain: Boolean(this.game.chain),
      highlightMoves: this.app.settings.highlightMoves,
      preview: Boolean(this.preview),
    });
  }

  /* ------------------------------- clicks ------------------------------ */

  async handleClick(event) {
    const button = event.target.closest('button');
    if (!button) return;

    if (button.dataset.nav) {
      this.navigatePreview(button.dataset.nav);
      return;
    }
    if (button.dataset.preview !== undefined) {
      this.enterPreview(Number(button.dataset.preview));
      return;
    }
    if (button.dataset.previewMove !== undefined) {
      this.enterPreview(Number(button.dataset.previewMove), Number(button.dataset.step));
      return;
    }
    if (button.dataset.expand !== undefined) {
      const index = Number(button.dataset.expand);
      if (this.expanded.has(index)) this.expanded.delete(index);
      else this.expanded.add(index);
      this.updateHistory();
      return;
    }

    const act = button.dataset.act;
    if (!act) return;
    if (act === 'menu') {
      await this.requestExit();
    } else if (act === 'pause') {
      this.pauseGame();
    } else if (act === 'new') {
      await this.requestNewGame();
    } else if (act === 'history') {
      this.openHistoryDrawer();
    } else if (act === 'close-history') {
      this.closeHistoryDrawer();
    } else if (act === 'fullscreen') {
      this.toggleFullscreen();
    }
  }

  handleCell(index) {
    if (
      this.destroyed ||
      this.busy ||
      this.paused ||
      this.preview ||
      this.game.isFinished ||
      !this.game.isPlayerTurn
    ) {
      return;
    }
    const actions = this.game.legalActions();
    const chain = this.game.chain;

    if (this.selected != null) {
      const action = actions.find(
        (candidate) => candidate.from === this.selected && candidate.to === index,
      );
      if (action) {
        this.makePlayerAction(action);
        return;
      }
      if (chain) return;
      if (index === this.selected) {
        this.selected = null;
        this.updateAll();
        return;
      }
      if (actions.some((candidate) => candidate.from === index)) {
        this.selected = index;
        this.updateAll();
        return;
      }
      this.selected = null;
      this.updateAll();
      return;
    }

    if (actions.some((candidate) => candidate.from === index)) {
      this.selected = index;
      this.updateAll();
    }
  }

  /* ----------------------------- play moves ---------------------------- */

  animationDuration(action) {
    if (this.reduceAnimations) return 0;
    return action.type === 'capture' ? 270 : 230;
  }

  async animateAction(action, beforeCells) {
    const duration = this.animationDuration(action);
    if (duration <= 0) {
      this.renderer.render();
      return;
    }
    const promise = this.renderer.animateMove({
      from: action.from,
      to: action.to,
      duration,
      arc: action.type === 'capture' ? 0.3 : 0.18,
    });
    this.renderer.render();
    await promise;
  }

  prepareVisuals(result, action, beforeCells) {
    if (result.allCaptured && result.allCaptured.length) {
      this.renderer.fadePieces(
        result.allCaptured.map((index) => ({
          index,
          piece: beforeCells ? beforeCells[index] : 0,
        })),
      );
    }
    if (result.promoted) this.renderer.pulse(action.to, 'gold');
  }

  /** Map an applied action result to an SFX cue (capture/promote/move). */
  sfxForAction(result, action) {
    if (result && result.promoted) return 'promote';
    if (result && result.captured && result.captured.length) return 'capture';
    if (action && action.type === 'capture') return 'capture';
    return 'move';
  }

  async makePlayerAction(action) {
    this.busy = true;
    const beforeCells = this.game.position.cells.slice();
    const result = this.game.applyAction(action);
    if (!result.ok) {
      this.busy = false;
      this.app.playSfx('error');
      this.updateAll();
      return;
    }
    this.app.playSfx(this.sfxForAction(result, action));
    this.selected = result.finished ? null : (this.game.chain?.pos ?? null);
    this.prepareVisuals(result, action, beforeCells);
    this.app.persistGame(this.game);
    this.updateAll();
    await this.animateAction(action, beforeCells);
    this.busy = false;

    if (this.destroyed) return;
    if (result.finished) this.afterMoveCompleted();
    else this.updateAll();
  }

  afterMoveCompleted() {
    if (this.destroyed) return;
    this.selected = null;
    if (this.game.isFinished) {
      this.handleGameEnd();
      return;
    }
    this.app.persistGame(this.game);
    this.updateAll();
    this.maybeComputerMove();
  }

  maybeComputerMove() {
    if (
      this.destroyed ||
      this.paused ||
      this.preview ||
      this.busy ||
      this.aiThinking ||
      this.game.isFinished ||
      !this.game.isComputerTurn
    ) {
      return;
    }
    this.runComputerTurn();
  }

  async runComputerTurn() {
    if (this.aiThinking || this.destroyed) return;
    this.aiThinking = true;
    this.updateAll();
    let move;
    try {
      move = await this.ai.search(this.game.position, this.game.difficulty);
    } catch (error) {
      if (error?.message !== 'cancelled') {
        if (!this.destroyed) {
          this.aiThinking = false;
          this.updateAll();
          this.app.toast(t('game.toast.aiError'));
        }
      }
      this.aiThinking = false;
      return;
    }

    try {
      if (
        !move ||
        this.destroyed ||
        this.paused ||
        this.preview ||
        this.game.isFinished ||
        !this.game.isComputerTurn
      ) {
        return;
      }

      for (const action of move.actions) {
        if (this.destroyed || this.paused || this.preview || this.game.isFinished) return;
        this.busy = true;
        const beforeCells = this.game.position.cells.slice();
        const result = this.game.applyAction(action);
        if (!result.ok) {
          this.busy = false;
          break;
        }
        this.selected = result.finished ? null : (this.game.chain?.pos ?? null);
        this.app.playSfx(this.sfxForAction(result, action));
        this.prepareVisuals(result, action, beforeCells);
        this.app.persistGame(this.game);
        this.updateAll();
        await this.animateAction(action, beforeCells);
        this.busy = false;
        if (this.destroyed) return;
        if (this.game.isFinished) {
          this.handleGameEnd();
          return;
        }
      }

      if (!this.destroyed && !this.game.isFinished) {
        this.app.persistGame(this.game);
        this.updateAll();
        if (this.game.isComputerTurn) this.maybeComputerMove();
      }
    } finally {
      this.aiThinking = false;
      if (!this.destroyed) this.updateAll();
    }
  }

  /* ------------------------------ preview ------------------------------ */

  enterPreview(moveIndex, stepIndex = null) {
    if (!Number.isInteger(moveIndex)) return;
    this.cancelAI();
    this.preview = {
      moveIndex: Math.max(-1, Math.min(moveIndex, this.game.history.length - 1)),
      stepIndex: Number.isInteger(stepIndex) ? stepIndex : null,
    };
    this.selected = null;
    if (this.isMobile) this.closeHistoryDrawer();
    this.updateAll();
  }

  exitPreview() {
    if (!this.preview) return;
    this.preview = null;
    this.selected = this.game.chain ? this.game.chain.pos : null;
    this.updateAll();
    this.maybeComputerMove();
  }

  navigatePreview(direction) {
    if (direction === 'latest') {
      this.exitPreview();
      return;
    }
    if (direction === 'start') {
      this.enterPreview(-1);
      return;
    }
    const total = this.game.history.length;
    let index = this.preview ? this.preview.moveIndex : total - 1;
    if (direction === 'prev') index -= 1;
    if (direction === 'next') index += 1;
    if (index < -1) index = -1;
    if (index > total - 1) {
      this.exitPreview();
      return;
    }
    if (index === -1) {
      this.enterPreview(-1);
      return;
    }
    this.enterPreview(index);
  }

  /* ------------------------------- drawer ------------------------------ */

  openHistoryDrawer() {
    this.historyPanel.classList.add('open');
    this.drawerBackdrop.hidden = false;
    requestAnimationFrame(() => this.drawerBackdrop.classList.add('is-open'));
    this.updateHistory();
  }

  closeHistoryDrawer() {
    this.historyPanel.classList.remove('open');
    this.drawerBackdrop.classList.remove('is-open');
    setTimeout(() => {
      if (!this.historyPanel.classList.contains('open')) this.drawerBackdrop.hidden = true;
    }, 220);
  }

  /* ----------------------------- fullscreen ----------------------------- */

  async toggleFullscreen() {
    await this.app.toggleFullscreen();
    this.updateFullscreenButton();
  }

  updateFullscreenButton() {
    const active = Boolean(document.fullscreenElement);
    this.el.querySelectorAll('[data-act="fullscreen"]').forEach((button) => {
      button.classList.toggle('is-on', active);
      const label = active ? t('game.fullscreen.exit') : t('game.fullscreen.enter');
      button.setAttribute('aria-label', label);
      button.setAttribute('title', label);
      button.innerHTML = icon(active ? 'fullscreenExit' : 'fullscreen');
    });
  }

  /* -------------------------------- pause ------------------------------ */

  pauseGame() {
    if (this.game.isFinished || this.paused) return;
    this.paused = true;
    this.cancelAI();
    this.selected = null;
    this.app.persistGame(this.game);
    this.updateAll();
    this.showPauseModal();
  }

  showPauseModal() {
    if (this.destroyed) return;
    this.activeModal = openModal({
      title: t('game.pause.titleModal'),
      subtitle: t('game.pause.subtitle'),
      body: `<p class="modal-message">${t('game.pause.body', { turn: this.game.isPlayerTurn ? t('game.pause.turn.yours') : t('game.pause.turn.computer') })}</p>`,
      dismissible: false,
      actions: [
        {
          label: t('game.pause.resume'),
          kind: 'primary',
          onClick: (close) => {
            this.activeModal = null;
            this.paused = false;
            close();
            this.updateAll();
            this.maybeComputerMove();
          },
        },
        {
          label: t('game.pause.settings'),
          onClick: (close) => {
            this.activeModal = null;
            close();
            // Keep the game paused and saved; the settings screen returns here.
            this.app.persistGame(this.game);
            this.app.navigate('settings', { returnToPause: true });
          },
        },
        {
          label: t('game.pause.newGame'),
          onClick: (close) => {
            this.activeModal = null;
            close();
            this.app.navigate('setup');
          },
        },
        {
          label: t('game.pause.toMenu'),
          onClick: (close) => {
            this.activeModal = null;
            close();
            this.app.persistGame(this.game);
            this.app.navigate('menu');
          },
        },
      ],
    });
  }

  async requestNewGame() {
    if (this.game.history.length === 0 && !this.game.isFinished) {
      this.app.navigate('setup');
      return;
    }
    const confirmed = await confirmDialog({
      title: t('game.confirm.new.title'),
      message: t('game.confirm.new.message'),
      confirmLabel: t('game.confirm.new.confirm'),
    });
    if (confirmed) this.app.navigate('setup');
  }

  async requestExit() {
    if (this.game.isFinished) {
      this.app.navigate('menu');
      return;
    }
    const confirmed = await confirmDialog({
      title: t('game.confirm.exit.title'),
      message: t('game.confirm.exit.message'),
      confirmLabel: t('game.confirm.exit.confirm'),
    });
    if (!confirmed) return;
    this.app.persistGame(this.game);
    this.app.navigate('menu');
  }

  /* ------------------------------- result ------------------------------ */

  resultTitle() {
    if (this.game.status === 'draw') return t('game.result.draw');
    return this.game.winner === this.game.playerColor ? t('game.result.win') : t('game.result.loss');
  }

  resultSubtitle() {
    if (this.game.status === 'draw') {
      if (this.game.reason === 'repetition') return t('game.result.subtitle.repetition');
      if (this.game.reason === 'king-clock') return t('game.result.subtitle.kingClock');
      return t('game.result.subtitle.drawDefault');
    }
    if (this.game.reason === 'no-moves') {
      return this.game.winner === this.game.playerColor
        ? t('game.result.subtitle.noMovesWin')
        : t('game.result.subtitle.noMovesLoss');
    }
    return t('game.result.subtitle.finished');
  }

  handleGameEnd() {
    if (this.endHandled || this.destroyed) return;
    this.endHandled = true;
    this.selected = null;
    this.cancelAI();
    this.app.playSfx(
      this.game.status === 'draw'
        ? 'draw'
        : this.game.winner === this.game.playerColor
          ? 'win'
          : 'loss',
    );
    this.app.finishGame(this.game);
    this.updateAll();

    setTimeout(() => {
      if (this.destroyed) return;
      this.showResultModal();
    }, 620);
  }

  showResultModal() {
    const draw = this.game.status === 'draw';
    const win = !draw && this.game.winner === this.game.playerColor;
    const tone = draw ? 'draw' : win ? 'win' : 'loss';
    const emblem = draw ? '∅' : win ? '♛' : '✦';
    const moves = this.game.history.length;
    const body = `
      <div class="result-emblem ${tone}" aria-hidden="true">${emblem}</div>
      <p class="modal-message">${this.resultSubtitle()}</p>
      <div class="result-stats">
        <span>${t('game.result.moves', { count: moves })}</span>
        <span>${t('game.result.difficulty', { value: this.difficultyName })}</span>
      </div>`;

    this.activeModal = openModal({
      title: this.resultTitle(),
      subtitle: 'COSMIC DRAUGHTS',
      body,
      dismissible: true,
      actions: [
        {
          label: t('game.result.view'),
          onClick: (close) => {
            this.activeModal = null;
            close();
            this.enterPreview(Math.max(0, moves - 1));
          },
        },
        {
          label: t('game.result.new'),
          kind: 'primary',
          onClick: (close) => {
            this.activeModal = null;
            close();
            this.app.navigate('setup');
          },
        },
        {
          label: t('game.result.menu'),
          onClick: (close) => {
            this.activeModal = null;
            close();
            this.app.navigate('menu');
          },
        },
      ],
    });
  }

  cancelAI() {
    this.ai.cancel();
    this.aiThinking = false;
  }

  /* ------------------------------ teardown ----------------------------- */

  destroy() {
    this.destroyed = true;
    this.cancelAI();
    this.ai.destroy();
    closeActiveModal();
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.onWindowResize);
    window.removeEventListener('orientationchange', this.onWindowResize);
    document.removeEventListener('keydown', this.onKeyDown);
    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
    this.renderer.destroy();
  }
}
