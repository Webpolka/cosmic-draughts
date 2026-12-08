import { FILES } from '../../engine/constants.js';
import { t } from '../../i18n/index.js';

const NUMBER_WORDS = { num1: '1', num2: '2', num3: '3', num4: '4' };

function rankOf(row) {
  return 8 - row;
}

/**
 * Small static board used in the rules screen. It is illustrative only;
 * game legality always comes from the engine.
 */
export function boardDiagram(rows, marks = {}, { caption = '', compact = false } = {}) {
  if (!Array.isArray(rows) || rows.length !== 8) throw new Error('8 rows required');
  const cells = [];
  for (let row = 0; row < 8; row += 1) {
    const line = rows[row].replace(/\s+/g, '');
    for (let col = 0; col < 8; col += 1) {
      const ch = line[col] || '.';
      const name = `${FILES[col]}${rankOf(row)}`;
      const mark = marks[name];
      const classes = ['mini-cell', (row + col) % 2 === 1 ? 'dark' : 'light'];
      if (mark) classes.push(`mark-${mark}`);
      const num = NUMBER_WORDS[mark];
      let inner = '';
      if ('wWbB'.includes(ch) && ch !== '.') {
        const white = ch === 'w' || ch === 'W';
        const king = ch === 'W' || ch === 'B';
        inner = `<span class="mini-disc ${white ? 'white' : 'black'} ${king ? 'king' : ''}"></span>`;
      }
      cells.push(
        `<div class="${classes.join(' ')}"${num ? ` data-num="${num}"` : ''}>${inner}</div>`,
      );
    }
  }
  return `
    <figure class="rule-figure ${compact ? 'compact' : ''}">
      <div class="mini-board" role="img" aria-label="${caption || t('diagram.label')}">${cells.join('')}</div>
      ${caption ? `<figcaption>${caption}</figcaption>` : ''}
    </figure>`;
}
