import { LEVELS, WHITE, BLACK } from '../../engine/constants.js';
import { confirmDialog } from '../components/modal.js';
import { icon } from '../icons.js';

export function mountSetup(app) {
  const el = document.createElement('div');
  el.className = 'screen sheet-screen setup-screen';
  let selectedColor = WHITE;
  let selectedLevel = app.settings.difficulty || 3;
  let starting = false;

  const colorOptions = [
    {
      id: String(WHITE),
      value: WHITE,
      label: 'Белые',
      note: 'Первый ход у вас',
      piece: 'white',
    },
    {
      id: String(BLACK),
      value: BLACK,
      label: 'Чёрные',
      note: 'Компьютер начнёт первым',
      piece: 'black',
    },
    {
      id: 'random',
      value: 'random',
      label: 'Случайно',
      note: 'Цвет определится при старте',
      piece: 'random',
    },
  ];

  el.innerHTML = `
    <header class="sub-header">
      <button class="icon-btn" type="button" data-back aria-label="Назад в меню">${icon('back')}</button>
      <div class="sub-header-title">
        <span class="eyebrow">Подготовка</span>
        <h1>Новая партия</h1>
      </div>
      <span class="header-spacer"></span>
    </header>

    <div class="sheet">
      <section class="sheet-section">
        <div class="section-title">
          <h2>Ваш цвет</h2>
          <p>Компьютер всегда играет противоположным цветом.</p>
        </div>
        <div class="color-options" role="radiogroup" aria-label="Выбор цвета">
          ${colorOptions
            .map(
              (option) => `
            <button class="choice color-choice ${option.value === selectedColor ? 'is-selected' : ''}"
              type="button" role="radio" aria-checked="${option.value === selectedColor}"
              data-color="${option.id}">
              <span class="choice-piece ${option.piece}" aria-hidden="true"></span>
              <span class="choice-text"><b>${option.label}</b><small>${option.note}</small></span>
              <span class="choice-check">${icon('check')}</span>
            </button>`,
            )
            .join('')}
        </div>
      </section>

      <section class="sheet-section">
        <div class="section-title">
          <h2>Сложность</h2>
          <p>Уровень влияет на глубину поиска и время анализа компьютера.</p>
        </div>
        <div class="level-options" role="radiogroup" aria-label="Выбор сложности">
          ${LEVELS.map(
            (level) => `
            <button class="choice level-choice ${level.id === selectedLevel ? 'is-selected' : ''}"
              type="button" role="radio" aria-checked="${level.id === selectedLevel}"
              data-level="${level.id}">
              <span class="level-num">${level.id}</span>
              <span class="choice-text"><b>${level.name}</b><small>${level.description}</small></span>
              <span class="choice-check">${icon('check')}</span>
            </button>`,
          ).join('')}
        </div>
      </section>

      <div class="setup-summary">
        <span>Вы: <b data-summary-color>Белые</b></span>
        <span>Сложность: <b data-summary-level>Средний</b></span>
      </div>

      <button class="btn btn-primary btn-large start-game" type="button" data-start>
        Начать игру ${icon('forward')}
      </button>
    </div>`;

  const colorButtons = [...el.querySelectorAll('[data-color]')];
  const levelButtons = [...el.querySelectorAll('[data-level]')];
  const summaryColor = el.querySelector('[data-summary-color]');
  const summaryLevel = el.querySelector('[data-summary-level]');

  function updateSummary() {
    const color = colorOptions.find((option) => option.value === selectedColor);
    summaryColor.textContent = color ? color.label : 'Случайно';
    const level = LEVELS.find((item) => item.id === selectedLevel);
    summaryLevel.textContent = level ? level.name : '—';
  }

  colorButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const raw = button.dataset.color;
      selectedColor = raw === 'random' ? 'random' : Number(raw);
      colorButtons.forEach((item) => {
        const selected = item === button;
        item.classList.toggle('is-selected', selected);
        item.setAttribute('aria-checked', String(selected));
      });
      updateSummary();
    });
  });

  levelButtons.forEach((button) => {
    button.addEventListener('click', () => {
      selectedLevel = Number(button.dataset.level);
      levelButtons.forEach((item) => {
        const selected = item === button;
        item.classList.toggle('is-selected', selected);
        item.setAttribute('aria-checked', String(selected));
      });
      updateSummary();
    });
  });

  el.querySelector('[data-back]').addEventListener('click', () => app.navigate('menu'));

  el.querySelector('[data-start]').addEventListener('click', async () => {
    if (starting) return;
    starting = true;
    const replace = Boolean(app.savedGame && app.savedGame.status === 'playing');
    if (replace) {
      const confirmed = await confirmDialog({
        title: 'Начать новую партию?',
        message: 'Сохранённая незавершённая партия будет заменена новой.',
        confirmLabel: 'Начать новую',
      });
      if (!confirmed) {
        starting = false;
        return;
      }
    }
    app.startNewGame({ playerColor: selectedColor, difficulty: selectedLevel });
  });

  updateSummary();
  return { el, destroy() {} };
}
