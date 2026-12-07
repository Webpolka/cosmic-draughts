import { CELLS, WHITE_KING, BLACK_KING, WHITE_MAN, BLACK_MAN } from '../engine/constants.js';

const CROWN_COLORS = {
  light: ['#fff6c8', '#ffd166', '#c98a12'],
  stroke: '#ffe9a3',
};

function roundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function makeSprite(code, cellPx, dpr) {
  const px = Math.max(18, Math.round(cellPx * dpr));
  const size = Math.ceil(px * 1.45);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const r = px * 0.36;
  const king = code === WHITE_KING || code === BLACK_KING;
  const white = code === WHITE_MAN || code === WHITE_KING;

  ctx.clearRect(0, 0, size, size);

  // Soft ambient glow beneath the piece.
  const glow = ctx.createRadialGradient(cx, cy + r * 0.2, r * 0.2, cx, cy + r * 0.2, r * 1.4);
  glow.addColorStop(0, white ? 'rgba(94,231,255,0.30)' : 'rgba(154,120,255,0.28)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.15, r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  // Contact shadow.
  ctx.save();
  ctx.filter = 'blur(2px)';
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.3, r * 0.96, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Side thickness.
  ctx.fillStyle = white ? '#6f95b0' : '#08050f';
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.1, r, 0, Math.PI * 2);
  ctx.fill();

  // Top face.
  const top = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.4, r * 0.1, cx, cy, r * 1.2);
  if (white) {
    top.addColorStop(0, '#ffffff');
    top.addColorStop(0.42, '#e6f8ff');
    top.addColorStop(0.78, '#b7dcec');
    top.addColorStop(1, '#7fa6bd');
  } else {
    top.addColorStop(0, '#6b549b');
    top.addColorStop(0.38, '#3a2a63');
    top.addColorStop(0.75, '#1b1234');
    top.addColorStop(1, '#07040f');
  }
  ctx.fillStyle = top;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Neon rim.
  const rim = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  if (white) {
    rim.addColorStop(0, '#f2ffff');
    rim.addColorStop(0.55, 'rgba(126,234,255,0.95)');
    rim.addColorStop(1, '#4aa7c6');
  } else {
    rim.addColorStop(0, 'rgba(196,163,255,0.95)');
    rim.addColorStop(0.6, '#9a78ff');
    rim.addColorStop(1, '#4f3398');
  }
  ctx.strokeStyle = rim;
  ctx.lineWidth = Math.max(1.2, px * 0.028);
  ctx.shadowBlur = px * 0.12;
  ctx.shadowColor = white ? 'rgba(94,231,255,0.8)' : 'rgba(154,120,255,0.85)';
  ctx.beginPath();
  ctx.arc(cx, cy, r - ctx.lineWidth / 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Inner bevel ring.
  ctx.strokeStyle = white ? 'rgba(255,255,255,0.55)' : 'rgba(174,144,255,0.35)';
  ctx.lineWidth = Math.max(1, px * 0.018);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.74, 0, Math.PI * 2);
  ctx.stroke();

  // Specular highlight.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.98, 0, Math.PI * 2);
  ctx.clip();
  const spec = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.55, 0, cx - r * 0.4, cy - r * 0.55, r * 1.1);
  spec.addColorStop(0, white ? 'rgba(255,255,255,0.85)' : 'rgba(220,200,255,0.28)');
  spec.addColorStop(0.45, 'rgba(255,255,255,0.05)');
  spec.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = spec;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();

  if (king) {
    drawCrown(ctx, cx, cy, r, px);
  }

  return { canvas, size, px };
}

function drawCrown(ctx, cx, cy, r, px) {
  const w = r * 0.98;
  const h = r * 0.72;
  const left = cx - w / 2;
  const top = cy - h / 2;
  const bottom = cy + h / 2;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(left, bottom - h * 0.18);
  ctx.lineTo(left, top + h * 0.1);
  ctx.lineTo(left + w * 0.24, top + h * 0.4);
  ctx.lineTo(cx, top);
  ctx.lineTo(left + w * 0.76, top + h * 0.4);
  ctx.lineTo(left + w, top + h * 0.1);
  ctx.lineTo(left + w, bottom - h * 0.18);
  ctx.closePath();

  const gold = ctx.createLinearGradient(0, top, 0, bottom);
  gold.addColorStop(0, CROWN_COLORS.light[0]);
  gold.addColorStop(0.5, CROWN_COLORS.light[1]);
  gold.addColorStop(1, CROWN_COLORS.light[2]);
  ctx.fillStyle = gold;
  ctx.shadowColor = 'rgba(255,209,102,0.85)';
  ctx.shadowBlur = px * 0.14;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = CROWN_COLORS.stroke;
  ctx.lineWidth = Math.max(1, px * 0.017);
  ctx.stroke();

  // Three small jewels on the crown base.
  ctx.fillStyle = '#5ee7ff';
  for (const dx of [-w * 0.24, 0, w * 0.24]) {
    ctx.beginPath();
    ctx.arc(cx + dx, cy + h * 0.14, Math.max(1, px * 0.016), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export class BoardRenderer {
  constructor(canvas, { orientation = 'w', onCellClick = null, reduced = false } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.orientation = orientation === 'b' ? 'b' : 'w';
    this.onCellClick = onCellClick;
    this.reduced = Boolean(reduced);
    this.size = 0;
    this.cell = 0;
    this.pad = 0;
    this.dpr = 1;
    this.view = {
      cells: new Int8Array(CELLS),
      jumped: new Uint8Array(CELLS),
      selected: null,
      selectable: [],
      actions: [],
      lastMove: null,
      chain: false,
      preview: false,
    };
    this.anim = null;
    this.fades = [];
    this.pulses = [];
    this.sprites = new Map();
    this.background = null;
    this.running = false;
    this.frame = null;
    this.pointerDownAt = 0;

    this._loop = this._loop.bind(this);
    this._onPointerDown = this._onPointerDown.bind(this);
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
  }

  setOrientation(orientation) {
    this.orientation = orientation === 'b' ? 'b' : 'w';
  }

  setReduced(reduced) {
    this.reduced = Boolean(reduced);
  }

  setAnimationEnabled(enabled) {
    this.animationEnabled = Boolean(enabled);
  }

  setView(view) {
    this.view = { ...this.view, ...view };
  }

  resize(size) {
    const nextSize = Math.max(180, Math.floor(size));
    if (nextSize === this.size) return;
    this.size = nextSize;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.size * this.dpr);
    this.canvas.height = Math.floor(this.size * this.dpr);
    this.canvas.style.width = `${this.size}px`;
    this.canvas.style.height = `${this.size}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.pad = Math.max(5, this.size * 0.022);
    this.cell = (this.size - this.pad * 2) / 8;
    this.sprites.clear();
    this.buildBackground();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.frame = requestAnimationFrame(this._loop);
  }

  stop() {
    this.running = false;
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = null;
  }

  destroy() {
    this.stop();
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    if (this.anim?.resolve) this.anim.resolve();
    this.anim = null;
  }

  /* ---------------------------- interaction ---------------------------- */

  _onPointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (!this.size) return;
    const now = performance.now();
    if (now - this.pointerDownAt < 60) return;
    this.pointerDownAt = now;
    const rect = this.canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    if (x < this.pad || y < this.pad) return;
    const displayCol = Math.floor((x - this.pad) / this.cell);
    const displayRow = Math.floor((y - this.pad) / this.cell);
    if (displayCol < 0 || displayCol > 7 || displayRow < 0 || displayRow > 7) return;
    const row = this.orientation === 'w' ? displayRow : 7 - displayRow;
    const col = this.orientation === 'w' ? displayCol : 7 - displayCol;
    event.preventDefault();
    if (this.onCellClick) this.onCellClick(row * 8 + col);
  }

  /* ------------------------------ geometry ----------------------------- */

  cellCenter(index) {
    const row = index >> 3;
    const col = index & 7;
    const displayRow = this.orientation === 'w' ? row : 7 - row;
    const displayCol = this.orientation === 'w' ? col : 7 - col;
    return {
      x: this.pad + (displayCol + 0.5) * this.cell,
      y: this.pad + (displayRow + 0.5) * this.cell,
    };
  }

  /* ----------------------------- animation ----------------------------- */

  get isAnimating() {
    return this.anim != null;
  }

  /**
   * Animate one atomic move. The engine state has already been updated; the
   * piece is hidden at its destination and drawn along the path instead.
   */
  animateMove({ from, to, duration = 230, arc = 0.26 } = {}) {
    return new Promise((resolve) => {
      if (!this.running || this.animationEnabled === false || duration <= 0) {
        resolve();
        return;
      }
      if (this.anim?.resolve) this.anim.resolve();
      const piece = this.view.cells?.[to] ?? null;
      this.anim = {
        from,
        to,
        piece,
        start: performance.now(),
        duration,
        arc,
        resolve,
      };
    });
  }

  fadePieces(list) {
    if (!list || !list.length) return;
    const now = performance.now();
    for (const item of list) {
      this.fades.push({
        index: item.index,
        piece: item.piece,
        start: now,
        duration: 320,
      });
    }
  }

  pulse(index, color = 'gold') {
    this.pulses.push({ index, color, start: performance.now(), duration: 700 });
  }

  /* ------------------------------ drawing ------------------------------ */

  buildBackground() {
    const s = this.size;
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(s * this.dpr);
    canvas.height = Math.floor(s * this.dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const pad = this.pad;
    const cell = this.cell;

    // Outer glow frame.
    ctx.save();
    ctx.shadowColor = 'rgba(94,231,255,0.42)';
    ctx.shadowBlur = s * 0.035;
    const frameGradient = ctx.createLinearGradient(0, 0, s, s);
    frameGradient.addColorStop(0, '#14274a');
    frameGradient.addColorStop(0.5, '#0b132c');
    frameGradient.addColorStop(1, '#1a1035');
    ctx.fillStyle = frameGradient;
    roundedRect(ctx, pad * 0.35, pad * 0.35, s - pad * 0.7, s - pad * 0.7, s * 0.035);
    ctx.fill();
    ctx.restore();

    // Frame border.
    const border = ctx.createLinearGradient(0, 0, s, s);
    border.addColorStop(0, 'rgba(94,231,255,0.75)');
    border.addColorStop(0.5, 'rgba(120,110,255,0.45)');
    border.addColorStop(1, 'rgba(255,209,102,0.55)');
    ctx.strokeStyle = border;
    ctx.lineWidth = Math.max(1, s * 0.0035);
    roundedRect(ctx, pad * 0.35, pad * 0.35, s - pad * 0.7, s - pad * 0.7, s * 0.035);
    ctx.stroke();

    // Board playing surface.
    ctx.save();
    roundedRect(ctx, pad, pad, s - pad * 2, s - pad * 2, s * 0.008);
    ctx.clip();

    for (let row = 0; row < 8; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        const dark = (row + col) % 2 === 1;
        const x = pad + col * cell;
        const y = pad + row * cell;
        const gradient = ctx.createLinearGradient(x, y, x + cell, y + cell);
        if (dark) {
          gradient.addColorStop(0, '#0d1835');
          gradient.addColorStop(1, '#101d40');
        } else {
          gradient.addColorStop(0, '#243763');
          gradient.addColorStop(1, '#1b2a50');
        }
        ctx.fillStyle = gradient;
        ctx.fillRect(x, y, cell, cell);

        // Slight inner edge so every square reads as a separate tile.
        ctx.strokeStyle = dark ? 'rgba(120,190,255,0.045)' : 'rgba(180,230,255,0.08)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
      }
    }

    // Broad soft sheen across the board.
    const sheen = ctx.createLinearGradient(0, pad, s, s - pad);
    sheen.addColorStop(0, 'rgba(120,230,255,0.07)');
    sheen.addColorStop(0.45, 'rgba(120,230,255,0)');
    sheen.addColorStop(1, 'rgba(167,123,255,0.08)');
    ctx.fillStyle = sheen;
    ctx.fillRect(pad, pad, s - pad * 2, s - pad * 2);

    // Inner rim.
    ctx.strokeStyle = 'rgba(7,12,26,0.9)';
    ctx.lineWidth = Math.max(1.5, s * 0.007);
    ctx.strokeRect(pad + 0.75, pad + 0.75, s - pad * 2 - 1.5, s - pad * 2 - 1.5);
    ctx.restore();

    this.background = canvas;
  }

  getSprite(code) {
    const key = `${code}:${Math.round(this.cell * this.dpr)}`;
    let sprite = this.sprites.get(key);
    if (!sprite) {
      sprite = makeSprite(code, this.cell, this.dpr);
      this.sprites.set(key, sprite);
    }
    return sprite;
  }

  drawPiece(code, x, y, alpha = 1, scale = 1) {
    if (!code) return;
    const sprite = this.getSprite(code);
    const drawSize = this.cell * 1.45 * scale;
    this.ctx.globalAlpha = alpha;
    this.ctx.drawImage(sprite.canvas, x - drawSize / 2, y - drawSize / 2, drawSize, drawSize);
    this.ctx.globalAlpha = 1;
  }

  _loop(time) {
    this.frame = null;
    if (!this.running) return;
    this.render(time);
    this.frame = requestAnimationFrame(this._loop);
  }

  render(time = performance.now()) {
    if (!this.size || !this.background) return;
    const { ctx } = this;
    const view = this.view;
    const cell = this.cell;
    const pad = this.pad;

    ctx.clearRect(0, 0, this.size, this.size);
    ctx.drawImage(this.background, 0, 0, this.size, this.size);

    const pulse = 0.5 + 0.5 * Math.sin(time / 460);

    // Last move trail (under pieces).
    if (view.lastMove && Array.isArray(view.lastMove.path)) {
      const path = view.lastMove.path;
      ctx.save();
      ctx.strokeStyle = 'rgba(94,231,255,0.22)';
      ctx.lineWidth = Math.max(1, cell * 0.018);
      ctx.setLineDash([cell * 0.08, cell * 0.09]);
      ctx.beginPath();
      path.forEach((index, i) => {
        const { x, y } = this.cellCenter(index);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();

      for (const index of path) {
        const row = index >> 3;
        const col = index & 7;
        const displayRow = this.orientation === 'w' ? row : 7 - row;
        const displayCol = this.orientation === 'w' ? col : 7 - col;
        ctx.fillStyle = 'rgba(94,231,255,0.07)';
        ctx.fillRect(pad + displayCol * cell, pad + displayRow * cell, cell, cell);
      }
    }

    // Destination markers for the selected piece.
    if (view.selected != null && Array.isArray(view.actions)) {
      for (const action of view.actions) {
        const { x, y } = this.cellCenter(action.to);
        if (action.type === 'capture') {
          const radius = cell * (0.275 + pulse * 0.012);
          ctx.save();
          ctx.strokeStyle = 'rgba(255,138,92,0.95)';
          ctx.lineWidth = Math.max(2, cell * 0.035);
          ctx.shadowColor = 'rgba(255,110,70,0.9)';
          ctx.shadowBlur = cell * 0.2;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          ctx.fillStyle = 'rgba(255,138,92,0.9)';
          ctx.beginPath();
          ctx.arc(x, y, cell * 0.075, 0, Math.PI * 2);
          ctx.fill();
        } else if (view.selected !== action.to) {
          const radius = cell * 0.115;
          const dot = ctx.createRadialGradient(x, y, 0, x, y, radius * 1.8);
          dot.addColorStop(0, 'rgba(180,255,236,0.98)');
          dot.addColorStop(0.55, 'rgba(79,242,208,0.85)');
          dot.addColorStop(1, 'rgba(79,242,208,0)');
          ctx.fillStyle = dot;
          ctx.beginPath();
          ctx.arc(x, y, radius * 1.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(120,255,225,0.55)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(x, y, cell * 0.24, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    // Pieces.
    for (let index = 0; index < CELLS; index += 1) {
      const code = view.cells[index];
      if (!code) continue;
      if (this.anim && index === this.anim.to) continue;
      const { x, y } = this.cellCenter(index);
      const jumped = view.jumped && view.jumped[index];
      this.drawPiece(code, x, y, jumped ? 0.46 : 1);
      if (jumped) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,96,96,0.85)';
        ctx.lineWidth = Math.max(1.5, cell * 0.03);
        ctx.beginPath();
        ctx.arc(x, y, cell * 0.36, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x - cell * 0.12, y - cell * 0.12);
        ctx.lineTo(x + cell * 0.12, y + cell * 0.12);
        ctx.moveTo(x + cell * 0.12, y - cell * 0.12);
        ctx.lineTo(x - cell * 0.12, y + cell * 0.12);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Selectable pieces (subtle rings).
    if (view.highlightMoves !== false && Array.isArray(view.selectable)) {
      for (const index of view.selectable) {
        if (view.selected === index) continue;
        const code = view.cells[index];
        if (!code) continue;
        const { x, y } = this.cellCenter(index);
        ctx.save();
        ctx.strokeStyle = `rgba(94,231,255,${0.28 + pulse * 0.22})`;
        ctx.lineWidth = Math.max(1.2, cell * 0.022);
        ctx.beginPath();
        ctx.arc(x, y, cell * (0.42 + pulse * 0.012), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Targets of the currently offered captures.
    if (view.selected != null && Array.isArray(view.actions)) {
      for (const action of view.actions) {
        if (action.type !== 'capture' || action.over == null) continue;
        const { x, y } = this.cellCenter(action.over);
        ctx.save();
        ctx.strokeStyle = `rgba(255,120,90,${0.55 + pulse * 0.3})`;
        ctx.lineWidth = Math.max(1.4, cell * 0.026);
        ctx.setLineDash([cell * 0.06, cell * 0.055]);
        ctx.beginPath();
        ctx.arc(x, y, cell * 0.42, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Selected piece: gold ring and glow.
    if (view.selected != null) {
      const code = view.cells[view.selected];
      if (code) {
        const { x, y } = this.cellCenter(view.selected);
        ctx.save();
        ctx.strokeStyle = 'rgba(255,209,102,0.98)';
        ctx.lineWidth = Math.max(2, cell * 0.04);
        ctx.shadowColor = 'rgba(255,209,102,0.95)';
        ctx.shadowBlur = cell * 0.28;
        ctx.beginPath();
        ctx.arc(x, y, cell * (0.43 + pulse * 0.012), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        ctx.save();
        ctx.strokeStyle = 'rgba(255,236,175,0.6)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y, cell * 0.49, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Animated piece.
    if (this.anim) {
      const a = this.anim;
      const t = Math.min(1, (time - a.start) / a.duration);
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const p1 = this.cellCenter(a.from);
      const p2 = this.cellCenter(a.to);
      const x = p1.x + (p2.x - p1.x) * eased;
      const y = p1.y + (p2.y - p1.y) * eased - Math.sin(Math.PI * eased) * cell * a.arc;
      if (a.piece) this.drawPiece(a.piece, x, y, 1, 1.02);
      if (t >= 1) {
        const resolve = a.resolve;
        this.anim = null;
        if (resolve) resolve();
      }
    }

    // Fading captured pieces.
    if (this.fades.length) {
      this.fades = this.fades.filter((fade) => {
        const t = (time - fade.start) / fade.duration;
        if (t >= 1) return false;
        const { x, y } = this.cellCenter(fade.index);
        this.drawPiece(fade.piece, x, y, 1 - t, 1 - t * 0.45);
        return true;
      });
    }

    // Promotion pulses.
    if (this.pulses.length) {
      this.pulses = this.pulses.filter((item) => {
        const t = (time - item.start) / item.duration;
        if (t >= 1) return false;
        const { x, y } = this.cellCenter(item.index);
        ctx.save();
        ctx.strokeStyle =
          item.color === 'gold' ? `rgba(255,209,102,${1 - t})` : `rgba(94,231,255,${1 - t})`;
        ctx.lineWidth = Math.max(1, cell * 0.03);
        ctx.beginPath();
        ctx.arc(x, y, cell * (0.3 + t * 0.35), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        return true;
      });
    }
  }
}
