import { LEVELS } from '../../engine/constants.js';
import { musicButtonHTML, volumeControlHTML } from '../components/musicControls.js';
import { icon } from '../icons.js';

export function mountSettings(app) {
  const el = document.createElement('div');
  el.className = 'screen sheet-screen settings-screen';
  const settings = app.settings;

  el.innerHTML = `
    <header class="sub-header">
      <button class="icon-btn" type="button" data-back aria-label="Назад в меню">${icon('back')}</button>
      <div class="sub-header-title">
        <span class="eyebrow">Персонально</span>
        <h1>Настройки</h1>
      </div>
      <span class="header-spacer"></span>
    </header>

    <div class="sheet settings-sheet">
      <section class="settings-group">
        <h2>Музыка</h2>
        <div class="setting-row">
          <div class="setting-text">
            <b>Фоновая музыка</b>
            <small>Сейчас <span data-music-state>${settings.musicOn ? 'включена' : 'выключена'}</span></small>
          </div>
          ${musicButtonHTML()}
        </div>
        <div class="setting-row">
          <div class="setting-text"><b>Громкость</b><small>Плавная регулировка</small></div>
          ${volumeControlHTML(app)}
        </div>
      </section>

      <section class="settings-group">
        <h2>Сложность по умолчанию</h2>
        <div class="difficulty-pills" role="radiogroup" aria-label="Сложность по умолчанию">
          ${LEVELS.map(
            (level) => `
              <button class="pill ${level.id === settings.difficulty ? 'is-selected' : ''}" type="button"
                role="radio" aria-checked="${level.id === settings.difficulty}" data-default-level="${level.id}">
                ${level.id} · ${level.name}
              </button>`,
          ).join('')}
        </div>
      </section>

      <section class="settings-group">
        <h2>Игра и графика</h2>
        <label class="setting-row setting-toggle">
          <span class="setting-text"><b>Подсветка допустимых ходов</b><small>Показывать доступные шашки и клетки</small></span>
          <input type="checkbox" data-toggle="highlightMoves" ${settings.highlightMoves ? 'checked' : ''} />
          <span class="switch" aria-hidden="true"></span>
        </label>
        <label class="setting-row setting-toggle">
          <span class="setting-text"><b>Упрощённая графика</b><small>Меньше частиц и эффектов для слабых устройств</small></span>
          <input type="checkbox" data-toggle="reducedGraphics" ${settings.reducedGraphics ? 'checked' : ''} />
          <span class="switch" aria-hidden="true"></span>
        </label>
        <label class="setting-row setting-toggle">
          <span class="setting-text"><b>Уменьшить анимации</b><small>Быстрые перемещения шашек</small></span>
          <input type="checkbox" data-toggle="reducedAnimations" ${settings.reducedAnimations ? 'checked' : ''} />
          <span class="switch" aria-hidden="true"></span>
        </label>
      </section>

      <section class="settings-group">
        <h2>Устройство</h2>
        <div class="setting-row">
          <div class="setting-text"><b>Полноэкранный режим</b><small data-fullscreen-state>Использует возможности браузера</small></div>
          <button class="btn btn-ghost btn-small" type="button" data-fullscreen>${icon('fullscreen')} Открыть</button>
        </div>
        <div class="setting-row">
          <div class="setting-text"><b>Установить приложение</b><small>Работает офлайн после установки</small></div>
          <button class="btn btn-ghost btn-small" type="button" data-install-app>${icon('install')} Установить</button>
        </div>
      </section>

      <p class="settings-note">Настройки сохраняются автоматически на этом устройстве.</p>
    </div>`;

  el.querySelector('[data-back]').addEventListener('click', () => app.navigate('menu'));

  el.querySelectorAll('[data-toggle]').forEach((input) => {
    input.addEventListener('change', () => {
      app.updateSettings({ [input.dataset.toggle]: input.checked });
      if (input.dataset.toggle === 'reducedGraphics') {
        app.toast(input.checked ? 'Упрощённая графика включена' : 'Полная графика включена');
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
      app.toast('Сложность по умолчанию обновлена');
    });
  });

  const fullscreenButton = el.querySelector('[data-fullscreen]');
  const fullscreenState = el.querySelector('[data-fullscreen-state]');
  const refreshFullscreen = () => {
    const active = Boolean(document.fullscreenElement);
    fullscreenButton.innerHTML = `${icon('fullscreen')} ${active ? 'Выйти' : 'Открыть'}`;
    fullscreenState.textContent = active ? 'Полноэкранный режим включён' : 'Использует возможности браузера';
  };
  fullscreenButton.addEventListener('click', async () => {
    await app.toggleFullscreen();
    refreshFullscreen();
  });
  document.addEventListener('fullscreenchange', refreshFullscreen);

  app.updateInstallButtons();
  app.refreshMusicUI();

  return {
    el,
    destroy() {
      document.removeEventListener('fullscreenchange', refreshFullscreen);
    },
  };
}
