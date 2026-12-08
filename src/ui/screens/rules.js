import { boardDiagram } from '../components/diagram.js';
import { icon } from '../icons.js';
import { t } from '../../i18n/index.js';

const INITIAL = [
  '.b.b.b.b',
  'b.b.b.b.',
  '.b.b.b.b',
  '........',
  '........',
  'w.w.w.w.',
  '.w.w.w.w',
  'w.w.w.w.',
];

const MAN_MOVES = [
  '........',
  '........',
  '........',
  '........',
  '........',
  '........',
  '.w......',
  '........',
];

const MAN_CAPTURES = [
  '........',
  '........',
  '.....?..',
  '....b...',
  '...w....',
  '..b.....',
  '.?......',
  '........',
];

const MANDATORY = [
  '........',
  '........',
  '........',
  '........',
  '...?....',
  '..b...?.',
  '.w.....w',
  '........',
];

const CHAIN_START = [
  '........',
  '......b.',
  '........',
  '....b...',
  '........',
  '..b.....',
  '.w......',
  '........',
];

const CHAIN_STEP_1 = [
  '........',
  '......b.',
  '........',
  '....b...',
  '...w....',
  '..b.....',
  '........',
  '........',
];

const CHAIN_STEP_2 = [
  '........',
  '......b.',
  '.....w..',
  '....b...',
  '........',
  '..b.....',
  '........',
  '........',
];

const BRANCH = [
  '........',
  '........',
  '.?...?..',
  '..b.b...',
  '...W....',
  '........',
  '........',
  '........',
];

const FLYING_KING = [
  '........',
  '........',
  '........',
  '........',
  '........',
  '..b.....',
  '........',
  'W.......',
];

const PROMOTION = [
  '........',
  '.w......',
  '........',
  '........',
  '........',
  '........',
  '........',
  '........',
];

export function mountRules(app) {
  const el = document.createElement('div');
  el.className = 'screen sheet-screen rules-screen';

  el.innerHTML = `
    <header class="sub-header">
      <button class="icon-btn" type="button" data-back aria-label="${t('rules.back.aria')}">${icon('back')}</button>
      <div class="sub-header-title">
        <span class="eyebrow">${t('rules.header.eyebrow')}</span>
        <h1>${t('rules.header.title')}</h1>
      </div>
      <span class="header-spacer"></span>
    </header>

    <div class="sheet rules-sheet">
      <p class="rules-lead">${t('rules.lead')}</p>

      <section class="rule-section">
        <h2><span class="rule-num">01</span> ${t('rules.s01.title').replace(/^01\s*/, '')}</h2>
        <div class="rule-body">
          <div class="rule-text">
            <p>${t('rules.s01.p1')}</p>
            <p>${t('rules.s01.p2')}</p>
          </div>
          ${boardDiagram(INITIAL, {}, { caption: t('rules.s01.caption') })}
        </div>
      </section>

      <section class="rule-section">
        <h2><span class="rule-num">02</span> ${t('rules.s02.title').replace(/^02\s*/, '')}</h2>
        <div class="rule-body">
          <div class="rule-text">
            <p>${t('rules.s02.p1')}</p>
            <p>${t('rules.s02.p2')}</p>
          </div>
          ${boardDiagram(MAN_MOVES, { a3: 'move', c3: 'move' }, {
            caption: t('rules.s02.caption1'),
          })}
        </div>
        <div class="rule-body">
          <div class="rule-text">
            <p>${t('rules.s02.p3')}</p>
          </div>
          ${boardDiagram(MAN_CAPTURES, {
            b2: 'capture',
            f6: 'capture',
            c3: 'target',
            e5: 'target',
          }, { caption: t('rules.s02.caption2') })}
        </div>
      </section>

      <section class="rule-section">
        <h2><span class="rule-num">03</span> ${t('rules.s03.title').replace(/^03\s*/, '')}</h2>
        <div class="rule-body">
          <div class="rule-text">
            <p>${t('rules.s03.p1')}</p>
            <p>${t('rules.s03.p2')}</p>
          </div>
          ${boardDiagram(MANDATORY, {
            d4: 'capture',
            c3: 'target',
            g3: 'forbidden',
          }, { caption: t('rules.s03.caption') })}
        </div>
      </section>

      <section class="rule-section">
        <h2><span class="rule-num">04</span> ${t('rules.s04.title').replace(/^04\s*/, '')}</h2>
        <div class="rule-text">
          <p>${t('rules.s04.p1')}</p>
          <p>${t('rules.s04.p2')}</p>
        </div>
        <div class="rule-sequence">
          ${boardDiagram(CHAIN_START, {
            d4: 'num1',
            f6: 'num2',
            h8: 'num3',
            c3: 'target',
            e5: 'target',
            g7: 'target',
          }, { caption: t('rules.s04.caption1'), compact: true })}
          ${boardDiagram(CHAIN_STEP_1, { c3: 'captured', e5: 'target', f6: 'capture' }, {
            caption: t('rules.s04.caption2'),
            compact: true,
          })}
          ${boardDiagram(CHAIN_STEP_2, {
            c3: 'captured',
            e5: 'captured',
            h8: 'capture',
          }, { caption: t('rules.s04.caption3'), compact: true })}
        </div>
        <p class="rule-note">${t('rules.s04.note')}</p>
      </section>

      <section class="rule-section">
        <h2><span class="rule-num">05</span> ${t('rules.s05.title').replace(/^05\s*/, '')}</h2>
        <div class="rule-body">
          <div class="rule-text">
            <p>${t('rules.s05.p1')}</p>
            <p>${t('rules.s05.p2')}</p>
          </div>
          ${boardDiagram(BRANCH, {
            b6: 'capture',
            a7: 'capture',
            f6: 'capture',
            g7: 'capture',
            h8: 'capture',
            c5: 'target',
            e5: 'target',
          }, { caption: t('rules.s05.caption') })}
        </div>
      </section>

      <section class="rule-section">
        <h2><span class="rule-num">06</span> ${t('rules.s06.title').replace(/^06\s*/, '')}</h2>
        <div class="rule-body">
          <div class="rule-text">
            <p>${t('rules.s06.p1')}</p>
            <p>${t('rules.s06.p2')}</p>
          </div>
          ${boardDiagram(FLYING_KING, {
            d4: 'capture',
            e5: 'capture',
            f6: 'capture',
            g7: 'capture',
            h8: 'capture',
            c3: 'target',
            a1: 'selected',
          }, { caption: t('rules.s06.caption') })}
        </div>
      </section>

      <section class="rule-section">
        <h2><span class="rule-num">07</span> ${t('rules.s07.title').replace(/^07\s*/, '')}</h2>
        <div class="rule-body">
          <div class="rule-text">
            <p>${t('rules.s07.p1')}</p>
            <p>${t('rules.s07.p2')}</p>
          </div>
          ${boardDiagram(PROMOTION, { a8: 'move', c8: 'move' }, {
            caption: t('rules.s07.caption'),
          })}
        </div>
      </section>

      <section class="rule-section">
        <h2><span class="rule-num">08</span> ${t('rules.s08.title').replace(/^08\s*/, '')}</h2>
        <div class="rule-body rule-text">
          <p>${t('rules.s08.p1')}</p>
          <p>${t('rules.s08.p2')}</p>
          <p>${t('rules.s08.p3')}</p>
        </div>
      </section>

      <section class="rule-section">
        <h2><span class="rule-num">09</span> ${t('rules.s09.title').replace(/^09\s*/, '')}</h2>
        <div class="rule-body rule-text">
          <p>${t('rules.s09.p1')}</p>
          <p>${t('rules.s09.p2')}</p>
          <p>${t('rules.s09.p3')}</p>
        </div>
      </section>
    </div>`;

  el.querySelector('[data-back]').addEventListener('click', () => app.navigate('menu'));
  return { el, destroy() {} };
}