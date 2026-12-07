import { LEVELS } from '../../engine/constants.js';
import { confirmDialog } from '../components/modal.js';
import { resetStats, saveStats } from '../../storage/storage.js';
import { icon } from '../icons.js';

export function mountStats(app) {
  const el = document.createElement('div');
  el.className = 'screen sheet-screen stats-screen';
  const stats = app.stats;
  const percent = stats.total ? Math.round((stats.wins / stats.total) * 1000) / 10 : 0;

  el.innerHTML = `
    <header class="sub-header">
      <button class="icon-btn" type="button" data-back aria-label="Назад в меню">${icon('back')}</button>
      <div class="sub-header-title">
        <span class="eyebrow">Ваши результаты</span>
        <h1>Статистика</h1>
      </div>
      <span class="header-spacer"></span>
    </header>

    <div class="sheet">
      <div class="stats-summary">
        <div class="stat-tile"><span>Всего партий</span><b>${stats.total}</b></div>
        <div class="stat-tile tone-win"><span>Победы</span><b>${stats.wins}</b></div>
        <div class="stat-tile tone-loss"><span>Поражения</span><b>${stats.losses}</b></div>
        <div class="stat-tile tone-draw"><span>Ничьи</span><b>${stats.draws}</b></div>
        <div class="stat-tile tone-rate"><span>Процент побед</span><b>${percent}%</b></div>
      </div>

      <section class="sheet-section">
        <div class="section-title">
          <h2>По уровням сложности</h2>
          <p>Количество партий и побед на каждом уровне.</p>
        </div>
        <div class="level-table" role="table" aria-label="Статистика по уровням">
          <div class="level-table-head" role="row">
            <span>Уровень</span><span>Партии</span><span>Победы</span><span>Доля побед</span>
          </div>
          ${LEVELS.map((level) => {
            const entry = stats.byLevel[level.id] || { games: 0, wins: 0 };
            const share = entry.games ? Math.round((entry.wins / entry.games) * 100) : 0;
            return `
              <div class="level-table-row" role="row">
                <span class="level-cell"><b>${level.id}</b>${level.name}</span>
                <span>${entry.games}</span>
                <span>${entry.wins}</span>
                <span>${share}%</span>
              </div>`;
          }).join('')}
        </div>
      </section>

      <div class="stats-actions">
        <button class="btn btn-ghost" type="button" data-reset>Сбросить статистику</button>
      </div>
      <p class="stats-note">Статистика хранится только на этом устройстве.</p>
    </div>`;

  el.querySelector('[data-back]').addEventListener('click', () => app.navigate('menu'));

  el.querySelector('[data-reset]').addEventListener('click', async () => {
    const confirmed = await confirmDialog({
      title: 'Сбросить статистику?',
      message: 'Все результаты партий будут удалены. Это действие нельзя отменить.',
      confirmLabel: 'Сбросить',
      danger: true,
    });
    if (!confirmed) return;
    app.stats = resetStats();
    saveStats(app.stats);
    app.navigate('stats');
    app.toast('Статистика сброшена');
  });

  return { el, destroy() {} };
}
