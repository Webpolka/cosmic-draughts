import { icon } from '../icons.js';
import { musicButtonHTML, volumeControlHTML } from '../components/musicControls.js';

export function mountMenu(app) {
  const el = document.createElement('div');
  el.className = 'screen menu-screen';
  const canContinue = Boolean(app.savedGame && app.savedGame.status === 'playing');

  el.innerHTML = `
    <div class="menu-decor menu-decor-a" aria-hidden="true"></div>
    <div class="menu-decor menu-decor-b" aria-hidden="true"></div>
    <div class="menu-shell">
      <div class="menu-logo-wrap">
        <img class="menu-logo" src="${app.asset('assets/images/logo.png')}" alt="Cosmic Draughts" />
      </div>
      <div class="menu-heading">
        <p class="eyebrow">${icon('spark')} автономная космическая игра</p>
        <h1 class="game-logo">COSMIC <span>DRAUGHTS</span></h1>
        <p class="game-tagline">RUSSIAN CHECKERS</p>
      </div>

      <nav class="menu-actions" aria-label="Главное меню">
        <button class="btn btn-primary menu-btn menu-btn-main" type="button" data-go="setup">
          <span>Новая игра</span>${icon('forward')}
        </button>
        ${
          canContinue
            ? `<button class="btn menu-btn" type="button" data-go="continue">
                 <span>Продолжить</span><small>${app.savedGame.history.length} ход(ов)</small>
               </button>`
            : ''
        }
        <div class="menu-row">
          <button class="btn menu-btn" type="button" data-go="stats">${icon('stats')}<span>Статистика</span></button>
          <button class="btn menu-btn" type="button" data-go="settings">${icon('gear')}<span>Настройки</span></button>
        </div>
        <button class="btn menu-btn" type="button" data-go="rules">${icon('book')}<span>Правила игры</span></button>
      </nav>

      <div class="menu-music">
        ${musicButtonHTML()}
        ${volumeControlHTML(app, { compact: true })}
      </div>

      <p class="menu-foot">Работает офлайн · Устанавливается как приложение · Правила русских шашек</p>
    </div>`;

  const logo = el.querySelector('.menu-logo');
  logo?.addEventListener('error', () => {
    const wrap = el.querySelector('.menu-logo-wrap');
    if (wrap) wrap.hidden = true;
  });

  el.addEventListener('click', (event) => {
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
