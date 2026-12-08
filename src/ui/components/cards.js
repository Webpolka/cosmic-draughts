import { WHITE } from '../../engine/constants.js';
import { t } from '../../i18n/index.js';

const COLOR_LABEL = () => ({
  [WHITE]: t('card.white'),
  [-WHITE]: t('card.black'),
});

/**
 * One compact side card. All numbers come from the engine's current position.
 */
export function cardHTML({
  side,
  color,
  men = 0,
  kings = 0,
  captured = 0,
  active = false,
  thinking = false,
}) {
  const colorName = (COLOR_LABEL())[color] || '';
  return `
    <article class="side-card ${active ? 'is-active' : ''} ${color === WHITE ? 'is-white' : 'is-black'}" data-color="${color}">
      <div class="side-card-top">
        <span class="side-swatch" aria-hidden="true"></span>
        <div class="side-names">
          <h3>${side}</h3>
          <span class="side-color">${colorName}</span>
        </div>
        <span class="turn-tag">${thinking ? t('game.card.thinking') : t('game.card.turn')}</span>
      </div>
      <div class="side-counts">
        <span class="count" title="${t('game.card.men')}">
          <i class="mini-piece" aria-hidden="true"></i><b>${men}</b><em>${t('game.card.men')}</em>
        </span>
        <span class="count" title="${t('game.card.kings')}">
          <i class="mini-crown" aria-hidden="true">♛</i><b>${kings}</b><em>${t('game.card.kings')}</em>
        </span>
        <span class="count count-captured" title="${t('game.card.captured')}">
          <i class="mini-captured" aria-hidden="true">×</i><b>${captured}</b><em>${t('game.card.captured')}</em>
        </span>
      </div>
    </article>`;
}
