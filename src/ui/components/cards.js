import { WHITE } from '../../engine/constants.js';

const COLOR_LABEL = {
  [WHITE]: 'Белые',
  [-WHITE]: 'Чёрные',
};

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
  const colorName = COLOR_LABEL[color] || '';
  return `
    <article class="side-card ${active ? 'is-active' : ''} ${color === WHITE ? 'is-white' : 'is-black'}" data-color="${color}">
      <div class="side-card-top">
        <span class="side-swatch" aria-hidden="true"></span>
        <div class="side-names">
          <h3>${side}</h3>
          <span class="side-color">${colorName}</span>
        </div>
        <span class="turn-tag">${thinking ? 'думает' : 'ход'}</span>
      </div>
      <div class="side-counts">
        <span class="count" title="Простые шашки">
          <i class="mini-piece" aria-hidden="true"></i><b>${men}</b><em>простые</em>
        </span>
        <span class="count" title="Дамки">
          <i class="mini-crown" aria-hidden="true">♛</i><b>${kings}</b><em>дамки</em>
        </span>
        <span class="count count-captured" title="Взятые шашки соперника">
          <i class="mini-captured" aria-hidden="true">×</i><b>${captured}</b><em>взято</em>
        </span>
      </div>
    </article>`;
}
