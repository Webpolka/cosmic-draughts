import { LEVELS } from '../../engine/constants.js';
import { musicButtonHTML, volumeControlHTML } from '../components/musicControls.js';
import { icon } from '../icons.js';
import { t, getLang } from '../../i18n/index.js';

export function mountSettings(app) {
  const el = document.createElement('div');
  el.className = 'screen sheet-screen settings-screen';
  const settings = app.settings;
  const lang = getLang();
  const fromPause = Boolean(app.currentParams?.returnToPause && app.savedGame?.status === 'playing');

  el.innerHTML = `
    <header class="sub-header">
      <button class="icon-btn" type="button" data-back aria-label="${t('settings.back.aria')}">${icon('back')}</button>
      <div class="sub-header-title">
        <span class="eyebrow">${t('settings.header.eyebrow')}</span>
        <h1>${t('settings.header.title')}</h1>
      </div>
      <span class="header-spacer"></span>
    </header>

    <div class="sheet settings-sheet">
      <section class="settings-group">
        <h2>${t('menu.lang')}</h2>
        <div class="lang-switch">
          <button class="lang-btn ${lang === 'ru' ? 'is-active' : ''}" type="button" data-lang="ru">RU</button>
          <button class="lang-btn ${lang === 'en' ? 'is-active' : ''}" type="button" data-lang="en">EN</button>
        </div>
      </section>

      <section class="settings-group">
        <h2>${t('settings.music.title')}</h2>
        <div class="setting-row">
          <div class="setting-text">
            <b>${t('settings.music.bg')}</b>
            <small>${t('settings.music.now', { state: settings.musicOn ? t('settings.music.on') : t('settings.music.off') })}</small>
          </div>
          ${musicButtonHTML()}
        </div>
        <div class="setting-row">
          <div class="setting-text"><b>${t('settings.music.volume')}</b><small>${t('settings.music.volume.note')}</small></div>
          ${volumeControlHTML(app, { ariaLabel: t('settings.music.volumeLabel') })}
        </div>
      </section>

      <section class="settings-group">
        <h2>${t('settings.sfx.title')}</h2>
        <div class="setting-row">
          <div class="setting-text"><b>${t('settings.sfx.volume')}</b><small>${t('settings.sfx.volume.note')}</small></div>
          ${volumeControlHTML(app, { kind: 'sfx' })}
        </div>
      </section>

      <section class="settings-group">
        <h2>${t('settings.difficulty.title')}</h2>
        <div class="difficulty-pills" role="radiogroup" aria-label="${t('settings.difficulty.title')}">
          ${LEVELS.map(
            (level) => `
              <button class="pill ${level.id === settings.difficulty ? 'is-selected' : ''}" type="button"
                role="radio" aria-checked="${level.id === settings.difficulty}" data-default-level="${level.id}">
                ${level.id} · ${t(`level.${level.id}.name`)}
              </button>`,
          ).join('')}
        </div>
      </section>

      <section class="settings-group">
        <h2>${t('settings.graphics.title')}</h2>
        <label class="setting-row setting-toggle">
          <span class="setting-text"><b>${t('settings.graphics.highlight')}</b><small>${t('settings.graphics.highlight.note')}</small></span>
          <input type="checkbox" data-toggle="highlightMoves" ${settings.highlightMoves ? 'checked' : ''} />
          <span class="switch" aria-hidden="true"></span>
        </label>
        <label class="setting-row setting-toggle">
          <span class="setting-text"><b>${t('settings.graphics.reduced')}</b><small>${t('settings.graphics.reduced.note')}</small></span>
          <input type="checkbox" data-toggle="reducedGraphics" ${settings.reducedGraphics ? 'checked' : ''} />
          <span class="switch" aria-hidden="true"></span>
        </label>
        <label class="setting-row setting-toggle">
          <span class="setting-text"><b>${t('settings.graphics.animations')}</b><small>${t('settings.graphics.animations.note')}</small></span>
          <input type="checkbox" data-toggle="reducedAnimations" ${settings.reducedAnimations ? 'checked' : ''} />
          <span class="switch" aria-hidden="true"></span>
        </label>
      </section>

      <section class="settings-group" data-device-section>
        <h2>${t('settings.device.title')}</h2>
        <div class="setting-row" data-fullscreen-row>
          <div class="setting-text"><b>${t('settings.device.fullscreen')}</b><small data-fullscreen-state>${t('settings.device.fullscreen.note')}</small></div>
          <button class="btn btn-ghost btn-small" type="button" data-fullscreen>${icon('fullscreen')} ${t('settings.fullscreen.open')}</button>
        </div>
        <div class="setting-row setting-row--stack" data-install-row>
          <div class="setting-text"><b>${t('settings.device.install')}</b><small>${t('settings.device.install.note')}</small></div>
          <button class="btn btn-ghost btn-small device-install-btn" type="button" data-install-app>${icon('install')} ${t('install.available')}</button>
        </div>
      </section>

      <p class="settings-note">${t('settings.note')}</p>
    </div>`;

  const backButton = el.querySelector('[data-back]');
  backButton.setAttribute('aria-label', fromPause ? t('settings.back.game') : t('settings.back.aria'));
  backButton.addEventListener('click', () => {
    if (fromPause) app.navigate('game', { game: app.savedGame, startPaused: true });
    else app.navigate('menu');
  });

  el.querySelectorAll('[data-lang]').forEach((button) => {
    button.addEventListener('click', () => app.setLanguage(button.dataset.lang));
  });

  el.querySelectorAll('[data-toggle]').forEach((input) => {
    input.addEventListener('change', () => {
      app.updateSettings({ [input.dataset.toggle]: input.checked });
      if (input.dataset.toggle === 'reducedGraphics') {
        app.toast(input.checked ? t('settings.toast.reduced.on') : t('settings.toast.reduced.off'));
      }
    });
  });

  el.querySelectorAll('[data-default-level]').forEach((button) => {
    button.addEventListener('click', () => {
      const level = Number(button.dataset.defaultLevel);
      app.updateSettings({ difficulty: level });
      el.querySelectorAll('[data-default-level]').forEach((item) => {
        const selected = item === button;
        item.classList.toggle('is-selected', selected);
        item.setAttribute('aria-checked', String(selected));
      });
      app.toast(t('settings.toast.difficulty'));
    });
  });

  const fullscreenButton = el.querySelector('[data-fullscreen]');
  const fullscreenState = el.querySelector('[data-fullscreen-state]');
  const refreshFullscreen = () => {
    const active = Boolean(document.fullscreenElement);
    fullscreenButton.innerHTML = `${icon('fullscreen')} ${active ? t('settings.fullscreen.exit') : t('settings.fullscreen.open')}`;
    fullscreenState.textContent = active ? t('settings.device.fullscreen.on') : t('settings.device.fullscreen.note');
  };
  fullscreenButton.addEventListener('click', async () => {
    await app.toggleFullscreen();
    refreshFullscreen();
  });
  document.addEventListener('fullscreenchange', refreshFullscreen);
  refreshFullscreen();

  app.applyInstallVisibility?.(el);
  app.updateInstallButtons?.();
  app.refreshMusicUI();

  return {
    el,
    destroy() {
      document.removeEventListener('fullscreenchange', refreshFullscreen);
    },
  };
}