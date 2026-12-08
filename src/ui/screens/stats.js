import { LEVELS } from '../../engine/constants.js';
import { confirmDialog } from '../components/modal.js';
import { resetStats, saveStats } from '../../storage/storage.js';
import { icon } from '../icons.js';
import { t } from '../../i18n/index.js';

export function mountStats(app) {
  const el = document.createElement('div');
  el.className = 'screen sheet-screen stats-screen';
  const stats = app.stats;
  const percent = stats.total ? Math.round((stats.wins / stats.total) * 1000) / 10 : 0;

  el.innerHTML = `
    <header class="sub-header">
      <button class="icon-btn" type="button" data-back aria-label="${t('stats.back.aria')}">${icon('back')}</button>
      <div class="sub-header-title">
        <span class="eyebrow">${t('stats.header.eyebrow')}</span>
        <h1>${t('stats.header.title')}</h1>
      </div>
      <span class="header-spacer"></span>
    </header>

    <div class="sheet">
      <div class="stats-summary">
        <div class="stat-tile"><span>${t('stats.total')}</span><b>${stats.total}</b></div>
        <div class="stat-tile tone-win"><span>${t('stats.wins')}</span><b>${stats.wins}</b></div>
        <div class="stat-tile tone-loss"><span>${t('stats.losses')}</span><b>${stats.losses}</b></div>
        <div class="stat-tile tone-draw"><span>${t('stats.draws')}</span><b>${stats.draws}</b></div>
        <div class="stat-tile tone-rate"><span>${t('stats.winrate')}</span><b>${percent}%</b></div>
      </div>

      <section class="sheet-section">
        <div class="section-title">
          <h2>${t('stats.byLevel.title')}</h2>
          <p>${t('stats.byLevel.note')}</p>
        </div>
        <div class="level-table" role="table" aria-label="${t('stats.byLevel.title')}">
          <div class="level-table-head" role="row">
            <span>${t('stats.levelTable.level')}</span><span>${t('stats.levelTable.games')}</span><span>${t('stats.levelTable.wins')}</span><span>${t('stats.levelTable.winrate')}</span>
          </div>
          ${LEVELS.map((level) => {
            const entry = stats.byLevel[level.id] || { games: 0, wins: 0 };
            const share = entry.games ? Math.round((entry.wins / entry.games) * 100) : 0;
            return `
              <div class="level-table-row" role="row">
                <span class="level-cell"><b>${level.id}</b>${t(`level.${level.id}.name`)}</span>
                <span>${entry.games}</span>
                <span>${entry.wins}</span>
                <span>${share}%</span>
              </div>`;
          }).join('')}
        </div>
      </section>

      <div class="stats-actions">
        <button class="btn btn-ghost" type="button" data-reset>${t('stats.reset')}</button>
      </div>
      <p class="stats-note">${t('stats.note')}</p>
    </div>`;

  el.querySelector('[data-back]').addEventListener('click', () => app.navigate('menu'));

  el.querySelector('[data-reset]').addEventListener('click', async () => {
    const confirmed = await confirmDialog({
      title: t('stats.reset.confirm.title'),
      message: t('stats.reset.confirm.message'),
      confirmLabel: t('stats.reset.confirm.confirm'),
      danger: true,
    });
    if (!confirmed) return;
    app.stats = resetStats();
    saveStats(app.stats);
    app.navigate('stats');
    app.toast(t('stats.reset.toast'));
  });

  return { el, destroy() {} };
}
