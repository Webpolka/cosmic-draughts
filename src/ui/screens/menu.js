import { icon } from '../icons.js';
import { musicButtonHTML, volumeControlHTML } from '../components/musicControls.js';
import { t, getLang } from '../../i18n/index.js';

export function mountMenu(app) {
  const el = document.createElement('div');
  el.className = 'screen menu-screen';
  const canContinue = Boolean(app.savedGame && app.savedGame.status === 'playing');
  const lang = getLang();

  el.innerHTML = `
    <div class="menu-lang" aria-label="${t('menu.lang')}">
      <div class="lang-switch" role="group" aria-label="${t('menu.lang')}">
        <button class="lang-btn ${lang === 'ru' ? 'is-active' : ''}" type="button" data-lang="ru">RU</button>
        <button class="lang-btn ${lang === 'en' ? 'is-active' : ''}" type="button" data-lang="en">EN</button>
      </div>
    </div>
    <div class="menu-shell">
      <div class="menu-logo-wrap">
        <img class="menu-logo" src="${app.asset('assets/images/logo/alyona-logo.png')}" alt="Cosmic Draughts" />
      </div>
      <div class="menu-heading">
        <p class="eyebrow">${icon('spark')} ${t('menu.eyebrow')}</p>
        <h1 class="game-logo">COSMIC <span>DRAUGHTS</span></h1>
        <p class="game-tagline">${t('menu.tagline')}</p>
      </div>

      <nav class="menu-actions" aria-label="${t('common.menu')}">
        <button class="btn menu-btn menu-btn-main" type="button" data-go="setup">
          <span class="menu-btn-icon">${icon('play')}</span>
          <span class="menu-btn-label">${t('menu.newGame')}</span>
          <span class="menu-btn-arrow">${icon('forward')}</span>
        </button>
        ${
          canContinue
            ? `<button class="btn menu-btn menu-btn-continue" type="button" data-go="continue">
                 <span class="menu-btn-icon">${icon('history')}</span>
                 <span class="menu-btn-body">
                   <span class="menu-btn-label">${t('menu.continue')}</span>
                   <small>${app.savedGame.history.length} ${t('menu.moves')}</small>
                 </span>
               </button>`
            : ''
        }
        <div class="menu-row">
          <button class="btn menu-btn" type="button" data-go="stats">
            <span class="menu-btn-icon">${icon('stats')}</span>
            <span class="menu-btn-label">${t('menu.stats')}</span>
          </button>
          <button class="btn menu-btn" type="button" data-go="settings">
            <span class="menu-btn-icon">${icon('gear')}</span>
            <span class="menu-btn-label">${t('menu.settings')}</span>
          </button>
        </div>
        <button class="btn menu-btn menu-btn-wide" type="button" data-go="rules">
          <span class="menu-btn-icon">${icon('book')}</span>
          <span class="menu-btn-label">${t('menu.rules')}</span>
        </button>
      </nav>

      <div class="menu-music">
        ${musicButtonHTML()}
        ${volumeControlHTML(app, { compact: true })}
      </div>

      <p class="menu-foot">${t('menu.foot')}</p>
    </div>`;

  const logo = el.querySelector('.menu-logo');
  logo?.addEventListener('error', () => {
    const wrap = el.querySelector('.menu-logo-wrap');
    if (wrap) wrap.hidden = true;
  });

  el.addEventListener('click', (event) => {
    const langBtn = event.target.closest('[data-lang]');
    if (langBtn) {
      app.setLanguage(langBtn.dataset.lang);
      return;
    }
    const button = event.target.closest('[data-go]');
    if (!button) return;
    const target = button.dataset.go;
    if (target === 'continue') app.continueGame();
    else if (target === 'setup' || target === 'stats' || target === 'settings' || target === 'rules') {
      app.navigate(target);
    }
  });

  return { el, destroy() {} };
}