import { LEVELS, WHITE, BLACK } from '../../engine/constants.js';
import { confirmDialog } from '../components/modal.js';
import { icon } from '../icons.js';
import { t } from '../../i18n/index.js';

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
      label: t('setup.color.white'),
      note: t('setup.color.white.note'),
      piece: 'white',
    },
    {
      id: String(BLACK),
      value: BLACK,
      label: t('setup.color.black'),
      note: t('setup.color.black.note'),
      piece: 'black',
    },
    {
      id: 'random',
      value: 'random',
      label: t('setup.color.random'),
      note: t('setup.color.random.note'),
      piece: 'random',
    },
  ];

  el.innerHTML = `
    <header class="sub-header">
      <button class="icon-btn" type="button" data-back aria-label="${t('setup.back.aria')}">${icon('back')}</button>
      <div class="sub-header-title">
        <span class="eyebrow">${t('setup.header.eyebrow')}</span>
        <h1>${t('setup.header.title')}</h1>
      </div>
      <span class="header-spacer"></span>
    </header>

    <div class="sheet">
      <section class="sheet-section">
        <div class="section-title">
          <h2>${t('setup.color.title')}</h2>
          <p>${t('setup.color.note')}</p>
        </div>
        <div class="color-options" role="radiogroup" aria-label="${t('setup.color.title')}">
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
          <h2>${t('setup.level.title')}</h2>
          <p>${t('setup.level.note')}</p>
        </div>
        <div class="level-options" role="radiogroup" aria-label="${t('setup.level.title')}">
          ${LEVELS.map(
            (level) => `
            <button class="choice level-choice ${level.id === selectedLevel ? 'is-selected' : ''}"
              type="button" role="radio" aria-checked="${level.id === selectedLevel}"
              data-level="${level.id}">
              <span class="level-num">${level.id}</span>
              <span class="choice-text"><b>${t(`level.${level.id}.name`)}</b><small>${t(`level.${level.id}.desc`)}</small></span>
              <span class="choice-check">${icon('check')}</span>
            </button>`,
          ).join('')}
        </div>
      </section>

      <div class="setup-summary">
        <span>${t('setup.summary.you')}: <b data-summary-color>${t('setup.color.white')}</b></span>
        <span>${t('setup.summary.difficulty')}: <b data-summary-level>${LEVELS.find((l) => l.id === selectedLevel)?.name || '—'}</b></span>
      </div>

      <button class="btn btn-primary btn-large start-game" type="button" data-start>
        ${t('setup.start')} ${icon('forward')}
      </button>
    </div>`;

  const colorButtons = [...el.querySelectorAll('[data-color]')];
  const levelButtons = [...el.querySelectorAll('[data-level]')];
  const summaryColor = el.querySelector('[data-summary-color]');
  const summaryLevel = el.querySelector('[data-summary-level]');

  function updateSummary() {
    const color = colorOptions.find((option) => option.value === selectedColor);
    summaryColor.textContent = color ? color.label : t('setup.color.random');
    const level = LEVELS.find((item) => item.id === selectedLevel);
    summaryLevel.textContent = level ? t(`level.${level.id}.name`) : '—';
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
        title: t('setup.confirm.replace.title'),
        message: t('setup.confirm.replace.message'),
        confirmLabel: t('setup.confirm.replace.confirm'),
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