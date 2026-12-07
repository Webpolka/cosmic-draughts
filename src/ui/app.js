import { Starfield } from '../render/starfield.js';
import { MusicPlayer } from '../audio/music.js';
import { Game } from '../engine/game.js';
import { BLACK, WHITE } from '../engine/constants.js';
import {
  loadSettings,
  saveSettings,
  loadStats,
  loadSavedGame,
  saveGame,
  clearSavedGame,
  recordResult,
} from '../storage/storage.js';
import { mountMenu } from './screens/menu.js';
import { mountSetup } from './screens/setup.js';
import { mountGame } from './screens/game.js';
import { mountStats } from './screens/stats.js';
import { mountSettings } from './screens/settings.js';
import { mountRules } from './screens/rules.js';
import { icon } from './icons.js';

const SCREENS = {
  menu: mountMenu,
  setup: mountSetup,
  game: mountGame,
  stats: mountStats,
  settings: mountSettings,
  rules: mountRules,
};

export class App {
  constructor(root, starfieldCanvas) {
    this.root = root;
    this.settings = loadSettings();
    this.stats = loadStats();
    this.reduceMotion = window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;

    const saved = loadSavedGame();
    this.savedGame = saved.game || null;
    this.startupError = saved.error || null;

    this.starfield = new Starfield(starfieldCanvas);
    this.starfield.configure({
      reducedGraphics: this.settings.reducedGraphics,
      reduceMotion: this.reduceMotion,
    });
    this.starfield.start();

    this.music = new MusicPlayer();
    this.music
      .init({ enabled: this.settings.musicOn, volume: this.settings.volume })
      .then(() => this.refreshMusicUI());

    this.currentName = null;
    this.currentScreen = null;
    this.deferredInstallPrompt = null;

    this.bindGlobalEvents();
    this.navigate('menu');

    if (this.startupError) {
      setTimeout(() => this.toast(this.startupError, 6000), 400);
    }
  }

  bindGlobalEvents() {
    document.addEventListener('click', (event) => {
      const toggle = event.target.closest('[data-music-toggle]');
      if (toggle) {
        event.preventDefault();
        this.toggleMusic();
        return;
      }
      const install = event.target.closest('[data-install-app]');
      if (install) {
        event.preventDefault();
        this.promptInstall();
      }
    });

    document.addEventListener('input', (event) => {
      const input = event.target.closest('[data-volume]');
      if (!input) return;
      this.setVolume(Number(input.value) / 100);
    });

    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.deferredInstallPrompt = event;
      this.updateInstallButtons();
    });

    window.addEventListener('appinstalled', () => {
      this.deferredInstallPrompt = null;
      this.updateInstallButtons();
      this.toast('Приложение установлено. Играйте офлайн!');
    });

    if (window.matchMedia) {
      const query = window.matchMedia('(prefers-reduced-motion: reduce)');
      const onChange = (event) => {
        this.reduceMotion = event.matches;
        this.applyGraphicsSettings();
      };
      if (query.addEventListener) query.addEventListener('change', onChange);
    }
  }

  asset(path) {
    return new URL(path, document.baseURI).href;
  }

  navigate(name, params = {}) {
    const factory = SCREENS[name];
    if (!factory) throw new Error(`Unknown screen: ${name}`);
    if (this.currentScreen?.destroy) {
      try {
        this.currentScreen.destroy();
      } catch (error) {
        console.error(error);
      }
    }
    this.root.replaceChildren();
    this.currentName = name;
    const screen = factory(this, params);
    this.currentScreen = screen;
    this.root.appendChild(screen.el);
    this.root.dataset.screen = name;
    this.refreshMusicUI();
    requestAnimationFrame(() => screen.el.classList.add('is-visible'));
  }

  /* ------------------------------- game -------------------------------- */

  startNewGame({ playerColor, difficulty }) {
    let color = playerColor;
    if (color !== WHITE && color !== BLACK) color = Math.random() < 0.5 ? WHITE : BLACK;
    const game = new Game({ playerColor: color, difficulty });
    this.savedGame = game;
    saveGame(game);
    this.navigate('game', { game });
  }

  continueGame() {
    if (!this.savedGame || this.savedGame.status !== 'playing') {
      this.toast('Нет сохранённой незавершённой партии');
      return;
    }
    this.navigate('game', { game: this.savedGame });
  }

  persistGame(game) {
    if (!game) return;
    this.savedGame = game.status === 'playing' ? game : null;
    if (game.status === 'playing') saveGame(game);
    else clearSavedGame();
  }

  finishGame(game) {
    const result = recordResult(game, this.stats);
    this.stats = result.stats;
    clearSavedGame();
    this.savedGame = null;
    return result.outcome;
  }

  /* ------------------------------ settings ----------------------------- */

  updateSettings(patch) {
    this.settings = { ...this.settings, ...patch };
    saveSettings(this.settings);
    this.applyGraphicsSettings();
    this.refreshMusicUI();
  }

  applyGraphicsSettings() {
    this.starfield.configure({
      reducedGraphics: this.settings.reducedGraphics,
      reduceMotion: this.reduceMotion,
    });
  }

  setVolume(volume) {
    const next = Math.min(1, Math.max(0, volume));
    this.settings = { ...this.settings, volume: next };
    saveSettings(this.settings);
    this.music.setVolume(next);
    document.querySelectorAll('[data-volume]').forEach((input) => {
      if (document.activeElement !== input) input.value = String(Math.round(next * 100));
    });
    document.querySelectorAll('[data-volume-label]').forEach((label) => {
      label.textContent = `${Math.round(next * 100)}%`;
    });
  }

  toggleMusic() {
    const enabled = !this.settings.musicOn;
    this.settings = { ...this.settings, musicOn: enabled };
    saveSettings(this.settings);
    this.music.setEnabled(enabled);
    this.refreshMusicUI();
    if (enabled && !this.music.tracks.length) {
      this.toast('Музыкальные файлы не найдены — игра работает без музыки');
    }
  }

  refreshMusicUI() {
    const on = this.settings.musicOn;
    document.querySelectorAll('[data-music-toggle]').forEach((button) => {
      button.classList.toggle('is-on', on);
      button.setAttribute('aria-pressed', String(on));
      button.setAttribute('title', on ? 'Выключить музыку' : 'Включить музыку');
      button.innerHTML = icon(on ? 'music' : 'musicOff');
    });
    document.querySelectorAll('[data-volume]').forEach((input) => {
      if (document.activeElement !== input) input.value = String(Math.round(this.settings.volume * 100));
    });
    document.querySelectorAll('[data-volume-label]').forEach((label) => {
      label.textContent = `${Math.round(this.settings.volume * 100)}%`;
    });
    document.querySelectorAll('[data-music-state]').forEach((el) => {
      el.textContent = on ? 'включена' : 'выключена';
    });
  }

  updateInstallButtons() {
    document.querySelectorAll('[data-install-app]').forEach((button) => {
      button.hidden = false;
      button.title = this.deferredInstallPrompt
        ? 'Установить приложение'
        : 'Показать инструкцию по установке';
    });
  }

  async promptInstall() {
    if (!this.deferredInstallPrompt) {
      this.toast('Установка недоступна в этом браузере. Используйте меню браузера → «Установить приложение».');
      return;
    }
    try {
      this.deferredInstallPrompt.prompt();
      await this.deferredInstallPrompt.userChoice;
    } catch {
      // ignore
    }
    this.deferredInstallPrompt = null;
    this.updateInstallButtons();
  }

  async toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      } else {
        this.toast('Полноэкранный режим не поддерживается этим браузером');
      }
    } catch {
      this.toast('Не удалось переключить полноэкранный режим');
    }
  }

  /* ------------------------------- toast ------------------------------- */

  toast(message, duration = 3200) {
    let container = document.querySelector('.toast-stack');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-stack';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('is-visible'));
    setTimeout(() => {
      toast.classList.remove('is-visible');
      setTimeout(() => toast.remove(), 250);
    }, duration);
  }
}
