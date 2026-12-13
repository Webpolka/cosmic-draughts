import { Starfield } from '../render/starfield.js';
import { MusicPlayer } from '../audio/music.js';
import { SfxPlayer } from '../audio/sfx.js';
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
import { openModal } from './components/modal.js';
import { t, getLang, setLocale, onLocaleChange, bindUniverseLink } from '../i18n/index.js';
import {
  bindInstallPrompt,
  canShowInstall,
  isStandalone,
  onInstallAvailability,
  requestInstall,
} from '../pwa/install.js';

/**
 * Session flag for the one-time fullscreen offer shown over the main menu.
 * Guarded on every access: sessionStorage may be unavailable (private mode,
 * disabled storage) and must never break startup.
 */
const FULLSCREEN_OFFER_SESSION_KEY = 'cosmic-draughts:fullscreen-offer:v1';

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

    this.sfx = new SfxPlayer({ volume: this.settings.sfxVolume });
    this.music = new MusicPlayer();
    this.music
      .init({ enabled: this.settings.musicOn, volume: this.settings.volume })
      .then(() => this.refreshMusicUI());

    this.lang = getLang();
    try { document.documentElement.lang = this.lang; } catch { /* ignore */ }
    this.currentName = null;
    this.currentParams = null;
    this.currentScreen = null;
    this.fullscreenOfferShown = false;

    this.bindGlobalEvents();
    // Re-render the current screen when the language changes through the
    // i18n module (language buttons and browser Back/Forward alike). The
    // initial navigate below renders the first screen, so a change that
    // fires before it is a no-op.
    onLocaleChange(() => {
      this.lang = getLang();
      try { document.documentElement.lang = this.lang; } catch { /* ignore */ }
      if (this.currentName) this.navigate(this.currentName, this.currentParams || {});
    });
    this.navigate('menu');

    if (this.startupError) {
      setTimeout(() => this.toast(t('storage.corruptedGame'), 6000), 400);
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
      const value = Number(input.value) / 100;
      if (input.dataset.volumeKind === 'sfx') this.setSfxVolume(value);
      else this.setVolume(value);
    });

    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.deferredInstallPrompt = event;
      this.updateInstallButtons();
    });

    window.addEventListener('appinstalled', () => {
      this.updateInstallButtons();
      this.toast(t('install.done'));
    });

    // PWA install prompt: single module (src/pwa/install.js). The button
    // stays visible until installed/standalone; a click runs the real
    // system dialog when available, else platform instructions.
    bindInstallPrompt({ onAvailable: () => this.updateInstallButtons() });
    onInstallAvailability(() => this.updateInstallButtons());
    this.bindStandaloneVisibility();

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
    // Build from the app base (BASE_URL), never from document.baseURI or
    // the current URL: on /ru/ and /en/ pages a relative resolution would
    // wrongly produce /ru/assets/... instead of /cosmic-draughts/assets/...
    const base = import.meta.env.BASE_URL || './';
    const clean = String(path).replace(/^\.\//, '').replace(/^\//, '');
    return new URL(clean, new URL(base, window.location.href)).href;
  }

  navigate(name, params = {}) {
    this.currentParams = params || {};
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
    const universeLink = screen.el.querySelector('.menu-universe');
    if (universeLink) bindUniverseLink(universeLink);
    this.syncStandaloneVisibility(screen.el);
    this.refreshMusicUI();
    requestAnimationFrame(() => screen.el.classList.add('is-visible'));
    if (name === 'menu') this.maybeShowFullscreenOffer();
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
      this.toast(t('game.toast.noSaved'));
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

  setLanguage(lang) {
    // Delegates to the i18n module: persists the shared key, moves the URL
    // segment via History API and notifies listeners, which re-render the
    // current screen (see the onLocaleChange wiring in the constructor).
    setLocale(lang);
  }

  /**
   * Standalone (installed PWA) chrome rules, adapted from Cosmic Chess:
   * an installed app already owns the screen, so the "Go to Universe"
   * link and the fullscreen buttons are hidden completely (`.is-hidden`
   * is display:none, so no empty space remains). In a normal browser tab
   * everything stays visible.
   */
  syncStandaloneVisibility(rootEl = this.root) {
    const standalone = isStandalone();
    rootEl.querySelectorAll('.menu-universe, [data-act="fullscreen"], [data-fullscreen], [data-fullscreen-row], [data-install-row], [data-device-section]').forEach((el) => {
      el.classList.toggle('is-hidden', standalone);
    });
    this.syncInstallVisibilityWithin(rootEl);
  }

  /**
   * Hide/show the install offers from the single install module
   * (src/pwa/install.js): the menu button [data-install-app] and the
   * whole settings device section [data-device-section] (including its
   * title, description and paddings). Runs for the screen being navigated
   * to — before it is appended — so an installed launch never flashes an
   * install button, and again on every availability change.
   */
  syncInstallVisibilityWithin(rootEl) {
    const show = canShowInstall();
    rootEl.querySelectorAll?.('[data-install-app]').forEach((button) => {
      button.hidden = !show;
      button.classList.toggle('is-hidden', !show);
    });
    rootEl.querySelectorAll?.('[data-device-section]').forEach((section) => {
      section.hidden = !show;
      section.classList.toggle('is-hidden', !show);
    });
  }

  bindStandaloneVisibility() {
    this.syncStandaloneVisibility();
    for (const query of ['(display-mode: standalone)', '(display-mode: minimal-ui)']) {
      const mq = window.matchMedia?.(query);
      if (!mq) continue;
      if (typeof mq.addEventListener === 'function') mq.addEventListener('change', () => this.syncStandaloneVisibility());
      else if (typeof mq.addListener === 'function') mq.addListener(() => this.syncStandaloneVisibility());
    }
  }

  /** Play a UI/game sound effect at the saved SFX volume; never throws. */
  playSfx(event) {
    try {
      if (this.sfx) this.sfx.play(event);
    } catch {
      // Audio must never break gameplay.
    }
  }

  setVolume(volume) {
    const next = Math.min(1, Math.max(0, volume));
    this.settings = { ...this.settings, volume: next };
    saveSettings(this.settings);
    this.music.setVolume(next);
    document.querySelectorAll('[data-volume]:not([data-volume-kind="sfx"])').forEach((input) => {
      if (document.activeElement !== input) input.value = String(Math.round(next * 100));
    });
    document.querySelectorAll('[data-volume-label]').forEach((label) => {
      label.textContent = `${Math.round(next * 100)}%`;
    });
  }

  setSfxVolume(volume) {
    const next = Math.min(1, Math.max(0, volume));
    this.settings = { ...this.settings, sfxVolume: next };
    saveSettings(this.settings);
    if (this.sfx) this.sfx.setVolume(next);
    document.querySelectorAll('[data-volume][data-volume-kind="sfx"]').forEach((input) => {
      if (document.activeElement !== input) input.value = String(Math.round(next * 100));
    });
    document.querySelectorAll('[data-sfx-volume-label]').forEach((label) => {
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
      this.toast(t('music.noFiles'));
    }
  }

  refreshMusicUI() {
    const on = this.settings.musicOn;
    document.querySelectorAll('[data-music-toggle]').forEach((button) => {
      button.classList.toggle('is-on', on);
      button.setAttribute('aria-pressed', String(on));
      button.setAttribute('title', on ? t('music.toggle.on.title') : t('music.toggle.off.title'));
      button.innerHTML = icon(on ? 'music' : 'musicOff');
    });
    document.querySelectorAll('[data-volume]:not([data-volume-kind="sfx"])').forEach((input) => {
      if (document.activeElement !== input) input.value = String(Math.round(this.settings.volume * 100));
    });
    document.querySelectorAll('[data-volume-label]').forEach((label) => {
      label.textContent = `${Math.round(this.settings.volume * 100)}%`;
    });
    document.querySelectorAll('[data-volume][data-volume-kind="sfx"]').forEach((input) => {
      if (document.activeElement !== input) input.value = String(Math.round(this.settings.sfxVolume * 100));
    });
    document.querySelectorAll('[data-sfx-volume-label]').forEach((label) => {
      label.textContent = `${Math.round(this.settings.sfxVolume * 100)}%`;
    });
    document.querySelectorAll('[data-music-state]').forEach((el) => {
      el.textContent = on ? t('music.state.on') : t('music.state.off');
    });
  }

  updateInstallButtons() {
    // Visibility comes from the install module alone (visible until
    // installed or standalone) — see syncInstallVisibilityWithin. Keep
    // the title in step with the instructions text.
    this.syncInstallVisibilityWithin(document);
    document.querySelectorAll('[data-install-app]').forEach((button) => {
      button.title = t('install.instruction');
    });
    this.syncStandaloneVisibility();
  }

  /**
   * Apply install visibility to a screen that is not in the DOM yet
   * (mountMenu/mountSettings call this before the screen is appended).
   * `canShowInstall()` is the single source of truth; an installed
   * launch therefore renders without any install button from the start.
   */
  applyInstallVisibility(rootEl) {
    this.syncInstallVisibilityWithin(rootEl);
    rootEl.querySelectorAll?.('[data-install-app]').forEach((button) => {
      button.title = t('install.instruction');
    });
  }

  /** Show platform install instructions in the existing modal system. */
  showInstallHelp(kind) {
    const isIosHelp = kind === 'ios';
    openModal({
      title: t(isIosHelp ? 'install.helpTitle' : 'install.helpBrowserTitle'),
      body: `<p class="modal-message">${t(isIosHelp ? 'install.helpText' : 'install.helpBrowserText')}</p>`,
      actions: [{ label: t('install.gotIt'), kind: 'primary', onClick: (close) => close() }],
    });
  }

  async promptInstall() {
    const result = await requestInstall({ showHelp: (kind) => this.showInstallHelp(kind) });
    if (result === 'accepted') this.toast(t('install.opened'));
    else if (result === 'dismissed') this.toast(t('install.dismissed'));
    this.updateInstallButtons();
  }

  async toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      } else {
        this.toast(t('fullscreen.unsupported'));
      }
    } catch {
      this.toast(t('fullscreen.error'));
    }
  }

  /* --------------------- fullscreen offer (first menu) ------------------ */

  /**
   * Show the fullscreen offer once per tab session, immediately over the
   * main menu. The menu is already rendered at this point (`navigate`
   * mounted it); the modal itself animates in on the next frame. Guarded
   * by an in-memory flag plus `sessionStorage`, so re-entering the menu
   * never re-opens it within the session.
   */
  maybeShowFullscreenOffer() {
    if (this.fullscreenOfferShown) return;
    // An installed PWA already owns the screen: skip the browser
    // fullscreen offer entirely (same rule as Cosmic Chess entry).
    if (isStandalone()) return;
    if (!document.documentElement.requestFullscreen) return;
    let seen = false;
    try {
      seen = sessionStorage.getItem(FULLSCREEN_OFFER_SESSION_KEY) === '1';
    } catch {
      seen = false;
    }
    if (seen) return;

    this.fullscreenOfferShown = true;
    const modal = openModal({
      // `aria-label` on the dialog; the visible title is reused, not duplicated.
      title: t('fullscreen.session.title'),
      body: `<p class="modal-message">${t('fullscreen.session.message')}</p>`,
      // OK only: no close/cancel button and no backdrop/Esc dismissal — the
      // offer is answered (and the session flag set) only via the button.
      dismissible: false,
      actions: [
        {
          label: t('fullscreen.session.ok'),
          kind: 'primary',
          onClick: (close) => this.acceptFullscreenOffer(close),
        },
      ],
    });
    const okButton = modal.element.querySelector('.modal-actions .btn-primary');
    if (okButton) {
      okButton.id = 'btn-fullscreen-offer-ok';
      okButton.focus();
    }
  }

  /**
   * Accept the fullscreen offer. The session flag is written FIRST, before
   * any fullscreen attempt, so a browser refusal (or leaving fullscreen
   * later) never brings the offer back within this tab session. Exits
   * fullscreen when already active? Never — only enters, and only once.
   */
  async acceptFullscreenOffer(close) {
    try {
      sessionStorage.setItem(FULLSCREEN_OFFER_SESSION_KEY, '1');
    } catch {
      // Storage unavailable: the in-memory flag still suppresses re-shows.
    }
    try {
      close();
    } catch {
      // ignore
    }
    if (document.fullscreenElement) return;
    await this.toggleFullscreen();
  }

  /* ------------------------------- toast ------------------------------- */

  toast(message, duration = 3200, action = null) {
    let container = document.querySelector('.toast-stack');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-stack';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = 'toast';
    const label = document.createElement('span');
    label.textContent = message;
    toast.appendChild(label);
    if (action && action.label && typeof action.onClick === 'function') {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'toast-action';
      button.textContent = action.label;
      button.addEventListener('click', () => {
        action.onClick();
        toast.classList.remove('is-visible');
        setTimeout(() => toast.remove(), 250);
      });
      toast.appendChild(button);
    }
    container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('is-visible'));
    // duration 0 means persistent (used by the SW update toast, which
    // carries its own Reload action and waits for the user).
    if (duration > 0) {
      setTimeout(() => {
        toast.classList.remove('is-visible');
        setTimeout(() => toast.remove(), 250);
      }, duration);
    }
  }
}
