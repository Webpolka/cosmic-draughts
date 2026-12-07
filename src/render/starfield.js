/**
 * Animated star field drawn behind the whole application.
 * It is purely decorative: it never reacts to game state and can be reduced
 * or frozen for low-power devices or reduced-motion preferences.
 */
export class Starfield {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.stars = [];
    this.shooting = null;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.reduced = false;
    this.lowPower = false;
    this.running = false;
    this.frame = null;
    this.last = 0;
    this.startedAt = 0;
    this._resize = this._resize.bind(this);
    this._tick = this._tick.bind(this);

    window.addEventListener('resize', this._resize);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pauseLoop();
      else if (this.running) this.resumeLoop();
    });
    this._resize();
  }

  configure({ reducedGraphics = false, reduceMotion = false } = {}) {
    this.reduced = Boolean(reducedGraphics || reduceMotion);
    this.lowPower = Boolean(reducedGraphics);
    this._resize();
    if (this.reduced) {
      this.pauseLoop();
      this.renderStatic();
    } else if (this.running) {
      this.resumeLoop();
    }
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.buildStars();
    if (this.reduced) this.renderStatic();
  }

  buildStars() {
    const area = this.width * this.height;
    const density = this.lowPower ? 1 / 26000 : 1 / 11000;
    const count = Math.max(24, Math.min(220, Math.round(area * density)));
    const random = mulberry32(20261208 + Math.round(this.width));
    this.stars = Array.from({ length: count }, () => ({
      x: random() * this.width,
      y: random() * this.height,
      radius: 0.4 + random() * 1.5,
      alpha: 0.25 + random() * 0.7,
      phase: random() * Math.PI * 2,
      speed: 0.4 + random() * 1.2,
      hue: random() > 0.86 ? (random() > 0.5 ? 'violet' : 'gold') : 'cyan',
    }));
  }

  start() {
    this.running = true;
    this.startedAt = performance.now();
    if (this.reduced) {
      this.renderStatic();
      return;
    }
    this.resumeLoop();
  }

  resumeLoop() {
    if (this.frame || !this.running || this.reduced) return;
    this.last = 0;
    this.frame = requestAnimationFrame(this._tick);
  }

  pauseLoop() {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = null;
  }

  stop() {
    this.running = false;
    this.pauseLoop();
    window.removeEventListener('resize', this._resize);
  }

  renderStatic() {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.width, this.height);
    for (const star of this.stars) {
      ctx.globalAlpha = star.alpha * 0.9;
      ctx.fillStyle = starColor(star.hue);
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  _tick(time) {
    this.frame = null;
    if (!this.running) return;
    const delta = this.last ? Math.min(64, time - this.last) : 16;
    this.last = time;
    if (this.lowPower) {
      if (time - (this._lastDraw || 0) < 90) {
        this.frame = requestAnimationFrame(this._tick);
        return;
      }
      this._lastDraw = time;
    }

    const { ctx } = this;
    ctx.clearRect(0, 0, this.width, this.height);
    const seconds = (time - this.startedAt) / 1000;

    for (const star of this.stars) {
      const twinkle = 0.68 + 0.32 * Math.sin(seconds * star.speed + star.phase);
      ctx.globalAlpha = Math.max(0.08, star.alpha * twinkle);
      ctx.fillStyle = starColor(star.hue);
      if (star.radius > 1.15) {
        ctx.shadowBlur = 6;
        ctx.shadowColor = starColor(star.hue);
      }
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;

    // Occasional slow shooting star, purely cosmetic.
    if (!this.shooting && Math.random() < 0.0018) {
      this.shooting = {
        x: this.width * (0.15 + Math.random() * 0.7),
        y: this.height * (0.05 + Math.random() * 0.35),
        life: 0,
        max: 1100,
      };
    }
    if (this.shooting) {
      const s = this.shooting;
      s.life += delta;
      const t = s.life / s.max;
      const x = s.x + t * 220;
      const y = s.y + t * 120;
      const gradient = ctx.createLinearGradient(x - 90, y - 50, x, y);
      gradient.addColorStop(0, 'rgba(94,231,255,0)');
      gradient.addColorStop(1, `rgba(190,245,255,${0.8 * (1 - t)})`);
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x - 90, y - 50);
      ctx.lineTo(x, y);
      ctx.stroke();
      if (s.life >= s.max) this.shooting = null;
    }

    this.frame = requestAnimationFrame(this._tick);
  }
}

function starColor(hue) {
  if (hue === 'violet') return '#b79bff';
  if (hue === 'gold') return '#ffd98a';
  return '#c9f3ff';
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
