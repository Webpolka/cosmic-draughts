import { icon } from '../icons.js';
import { t } from '../../i18n/index.js';

export function musicButtonHTML({ compact = false } = {}) {
  return `<button class="icon-btn music-toggle ${compact ? 'compact' : ''}" type="button" data-music-toggle aria-label="${t('settings.music.bg')}" aria-pressed="false" title="${t('settings.music.bg')}">${icon('music')}</button>`;
}

export function volumeControlHTML(app, { compact = false } = {}) {
  const volume = Math.round(app.settings.volume * 100);
  return `
    <label class="volume-control ${compact ? 'compact' : ''}">
      <span class="volume-icon" aria-hidden="true">${icon('volume')}</span>
      <input type="range" min="0" max="100" step="1" value="${volume}" data-volume aria-label="${t('settings.music.volume')}" />
      <span class="volume-value" data-volume-label>${volume}%</span>
    </label>`;
}
