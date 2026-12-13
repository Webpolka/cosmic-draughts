import { icon } from '../icons.js';
import { musicButtonHTML, volumeControlHTML } from '../components/musicControls.js';
import { t, getLang } from '../../i18n/index.js';

// One and the same emblem everywhere: the PWA icon file is the app
// logo on the home screen, in the install offer and here on the menu.
const ILLUSTRATION = 'assets/icons/icon-512.png';

export function mountMenu(app) {
  const el = document.createElement('div');
  el.className = 'screen menu-screen';
  const canContinue = Boolean(app.savedGame && app.savedGame.status === 'playing');
  const lang = getLang();

  const actions = [{ key: 'newGame', go: 'setup', icon: 'play', kind: 'primary' }];
  // Keep the fifth slot so the horseshoe composition stays complete even
  // before the first game; the action itself already shows a helpful toast.
  actions.push({
    key: 'continue',
    go: 'continue',
    icon: 'history',
    kind: 'continue',
    empty: !canContinue,
    meta: canContinue
      ? `${app.savedGame.history.length} ${t('menu.moves')}`
      : t('menu.noSave'),
  });
  actions.push({ key: 'stats', go: 'stats', icon: 'stats' });
  actions.push({ key: 'settings', go: 'settings', icon: 'gear' });
  actions.push({ key: 'rules', go: 'rules', icon: 'book' });

  const buttons = actions
    .map(
      (action, index) => `
        <button
          class="horseshoe-btn hs-kind-${action.kind || 'default'}${action.empty ? ' is-empty' : ''}"
          type="button"
          data-slot="${index}"
          data-go="${action.go}"
        >
          <span class="hs-icon" aria-hidden="true">${icon(action.icon)}</span>
          ${
            action.meta
              ? `<span class="hs-body">
                   <span class="hs-label">${t(`menu.${action.key}`)}</span>
                   <span class="hs-meta">${action.meta}</span>
                 </span>`
              : `<span class="hs-label">${t(`menu.${action.key}`)}</span>`
          }
        </button>`,
    )
    .join('');

  el.innerHTML = `
    <a class="menu-universe" href="https://webpolka.github.io/cosmic-games/" aria-label="${t('menu.toUniverse')}">
      <span class="universe-arrow" aria-hidden="true">${icon('universeBack')}</span>
      <span class="universe-label">${t('menu.toUniverse')}</span>
    </a>

    <div class="menu-lang" aria-label="${t('menu.lang')}">
      <div class="lang-switch" role="group" aria-label="${t('menu.lang')}">
        <button class="lang-btn ${lang === 'ru' ? 'is-active' : ''}" type="button" data-lang="ru">RU</button>
        <button class="lang-btn ${lang === 'en' ? 'is-active' : ''}" type="button" data-lang="en">EN</button>
      </div>
    </div>

    <div class="menu-shell">
      <div class="menu-stage">
        <span class="menu-decor menu-decor-a" aria-hidden="true"></span>

        <div class="menu-art">
          <div class="menu-art-frame">
            <img
              class="menu-illustration"
              src="${app.asset(ILLUSTRATION)}"
              alt="${t('menu.artAlt')}"
              width="1024"
              height="1024"
              decoding="async"
            />
          </div>
          <div class="menu-heading">
            <h1 class="game-logo">COSMIC <span>DRAUGHTS</span></h1>
            <p class="game-tagline">${t('menu.tagline')}</p>
          </div>
        </div>

        <nav class="menu-horseshoe hs-${actions.length}" aria-label="${t('common.menu')}">
          ${buttons}
        </nav>
      </div>

      <div class="menu-dock">
        <div class="menu-music">
          ${musicButtonHTML()}
          ${volumeControlHTML(app, { compact: true })}
        </div>
        <button class="btn btn-ghost menu-install-btn" type="button" data-install-app>${icon('install')} ${t('menu.install')}</button>
        <p class="menu-foot">${t('menu.foot')}</p>
      </div>
    </div>`;

  app.applyInstallVisibility?.(el);
  app.updateInstallButtons?.();

  const illustration = el.querySelector('.menu-illustration');
  illustration?.addEventListener('error', () => {
    const frame = el.querySelector('.menu-art-frame');
    if (frame) frame.hidden = true;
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
