import { icon } from '../icons.js';
import { t } from '../../i18n/index.js';

export function musicButtonHTML({ compact = false } = {}) {
  return `<button class="icon-btn music-toggle ${compact ? 'compact' : ''}" type="button" data-music-toggle aria-label="${t('settings.music.bg')}" aria-pressed="false" title="${t('settings.music.bg')}">${icon('music')}</button>`;
}

/**
 * Volume slider. `kind` is 'music' (default, backward compatible) or 'sfx';
 * the slider carries data-volume-kind so App can route input events to the
 * right setting. `value` is a 0..1 fraction; showLabel renders "N%".
 */
export function volumeControlHTML(app, { compact = false, kind = 'music', value, ariaLabel, showLabel = true } = {}) {
  const current = value !== undefined ? value : kind === 'sfx' ? app.settings.sfxVolume : app.settings.volume;
  const volume = Math.round(Math.min(1, Math.max(0, Number(current) || 0)) * 100);
  const label = ariaLabel || (kind === 'sfx' ? t('settings.sfx.volume') : t('settings.music.volume'));
  const dataKind = kind === 'sfx' ? ' data-volume-kind="sfx"' : '';
  const labelAttr = kind === 'sfx' ? ' data-sfx-volume-label' : ' data-volume-label';
  return `
    <label class="volume-control ${compact ? 'compact' : ''}">
      <span class="volume-icon" aria-hidden="true">${icon('volume')}</span>
      <input type="range" min="0" max="100" step="1" value="${volume}" data-volume${dataKind} aria-label="${label}" />
      ${showLabel ? `<span class="volume-value"${labelAttr}>${volume}%</span>` : ''}
    </label>`;
}
