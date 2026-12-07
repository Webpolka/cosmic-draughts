import { icon } from '../icons.js';

export function musicButtonHTML({ compact = false } = {}) {
  return `<button class="icon-btn music-toggle ${compact ? 'compact' : ''}" type="button" data-music-toggle aria-label="Фоновая музыка" aria-pressed="false" title="Фоновая музыка">${icon('music')}</button>`;
}

export function volumeControlHTML(app, { compact = false } = {}) {
  const volume = Math.round(app.settings.volume * 100);
  return `
    <label class="volume-control ${compact ? 'compact' : ''}">
      <span class="volume-icon" aria-hidden="true">${icon('volume')}</span>
      <input type="range" min="0" max="100" step="1" value="${volume}" data-volume aria-label="Громкость музыки" />
      <span class="volume-value" data-volume-label>${volume}%</span>
    </label>`;
}
