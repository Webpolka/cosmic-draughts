import { boardDiagram } from '../components/diagram.js';
import { icon } from '../icons.js';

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
      <button class="icon-btn" type="button" data-back aria-label="Назад в меню">${icon('back')}</button>
      <div class="sub-header-title">
        <span class="eyebrow">Справочник</span>
        <h1>Правила игры</h1>
      </div>
      <span class="header-spacer"></span>
    </header>

    <div class="sheet rules-sheet">
      <p class="rules-lead">COSMIC DRAUGHTS использует классические русские шашки 8×8. Все схемы ниже соответствуют игровому движку.</p>

      <section class="rule-section">
        <h2><span class="rule-num">01</span> Доска и начальная расстановка</h2>
        <div class="rule-body">
          <div class="rule-text">
            <p>Игра идёт на доске 8×8 по тёмным клеткам. У каждого игрока 12 шашек. Белые ходят первыми.</p>
            <p>Перед партией вы выбираете цвет, компьютер всегда играет противоположным. Если вы выбрали чёрные, первый ход делает компьютер.</p>
          </div>
          ${boardDiagram(INITIAL, {}, { caption: 'Начальная расстановка: белые внизу, чёрные вверху.' })}
        </div>
      </section>

      <section class="rule-section">
        <h2><span class="rule-num">02</span> Ходы простой шашки</h2>
        <div class="rule-body">
          <div class="rule-text">
            <p>Простая шашка ходит по диагонали только вперёд на одну свободную клетку. Назад она ходить не может.</p>
            <p>Взятие выполняется прыжком через одну шашку соперника на свободную клетку сразу за ней. Простая шашка бьёт и вперёд, и назад.</p>
          </div>
          ${boardDiagram(MAN_MOVES, { a3: 'move', c3: 'move' }, {
            caption: 'b2 → a3 или c3: только вперёд.',
          })}
        </div>
        <div class="rule-body">
          <div class="rule-text">
            <p>На схеме белая шашка d4 может побить чёрную c3 назад и чёрную e5 вперёд. Обе клетки приземления b2 и f6 подсвечены.</p>
          </div>
          ${boardDiagram(MAN_CAPTURES, {
            b2: 'capture',
            f6: 'capture',
            c3: 'target',
            e5: 'target',
          }, { caption: 'Белая шашка бьёт в обе стороны.' })}
        </div>
      </section>

      <section class="rule-section">
        <h2><span class="rule-num">03</span> Обязательное взятие</h2>
        <div class="rule-body">
          <div class="rule-text">
            <p>Если взятие возможно хотя бы одной шашкой, обычные ходы запрещены. На схеме белая b2 обязана бить c3, а спокойный ход h2–g3 невозможен.</p>
            <p>При этом не требуется выбирать самый длинный вариант. Любое законное взятие разрешено.</p>
          </div>
          ${boardDiagram(MANDATORY, {
            d4: 'capture',
            c3: 'target',
            g3: 'forbidden',
          }, { caption: 'Взятие обязательно: тихий ход g3 перечёркнут.' })}
        </div>
      </section>

      <section class="rule-section">
        <h2><span class="rule-num">04</span> Серийные взятия — по одному прыжку</h2>
        <div class="rule-text">
          <p>Если после взятия та же шашка может бить снова, серия продолжается. Каждое взятие выполняется отдельным перемещением на промежуточную клетку. Шашка не перескакивает сразу в конец комбинации.</p>
          <p>После каждого прыжка игра пересчитывает все доступные продолжения и подсвечивает их. Игрок сам выбирает направление. Пропустить обязательное продолжение или выбрать другую шашку нельзя.</p>
        </div>
        <div class="rule-sequence">
          ${boardDiagram(CHAIN_START, {
            d4: 'num1',
            f6: 'num2',
            h8: 'num3',
            c3: 'target',
            e5: 'target',
            g7: 'target',
          }, { caption: 'Старт: b2. Прыжки 1 → 2 → 3.', compact: true })}
          ${boardDiagram(CHAIN_STEP_1, { c3: 'captured', e5: 'target', f6: 'capture' }, {
            caption: 'После b2:d4 шашка стоит на d4.',
            compact: true,
          })}
          ${boardDiagram(CHAIN_STEP_2, {
            c3: 'captured',
            e5: 'captured',
            h8: 'capture',
          }, { caption: 'После d4:f6 остаётся прыжок f6:h8.', compact: true })}
        </div>
        <p class="rule-note">Побитые шашки остаются на доске до конца серии, но уже не могут быть целью повторно. В интерфейсе они приглушены и отмечены красным.</p>
      </section>

      <section class="rule-section">
        <h2><span class="rule-num">05</span> Выбор направления и ветвления</h2>
        <div class="rule-body">
          <div class="rule-text">
            <p>Если после взятия возможно несколько продолжений, игра показывает все. Вы выбираете любую законную ветвь, после чего продолжения пересчитываются заново.</p>
            <p>На схеме дамка d4 после первого взятия может продолжить по двум разным диагоналям — b6/a7 или f6/g7/h8. Все клетки приземления подсвечены отдельно.</p>
          </div>
          ${boardDiagram(BRANCH, {
            b6: 'capture',
            a7: 'capture',
            f6: 'capture',
            g7: 'capture',
            h8: 'capture',
            c5: 'target',
            e5: 'target',
          }, { caption: 'Каждая подсвеченная клетка — отдельный законный вариант.' })}
        </div>
      </section>

      <section class="rule-section">
        <h2><span class="rule-num">06</span> Летающие дамки</h2>
        <div class="rule-body">
          <div class="rule-text">
            <p>Дамка ходит по диагонали на любое расстояние через свободные клетки. При взятии она перепрыгивает шашку соперника на расстоянии и может приземлиться на любую свободную клетку за ней.</p>
            <p>Каждая такая клетка — отдельный вариант. Дамка может менять направление между последовательными взятиями.</p>
          </div>
          ${boardDiagram(FLYING_KING, {
            d4: 'capture',
            e5: 'capture',
            f6: 'capture',
            g7: 'capture',
            h8: 'capture',
            c3: 'target',
            a1: 'selected',
          }, { caption: 'Дамка a1 бьёт c3 и выбирает любую из пяти клеток приземления.' })}
        </div>
      </section>

      <section class="rule-section">
        <h2><span class="rule-num">07</span> Превращение в дамку</h2>
        <div class="rule-body">
          <div class="rule-text">
            <p>Простая шашка, достигнув последней горизонтали, становится дамкой. Превращение происходит сразу, в том числе во время серии взятий: шашка продолжает бой уже как дамка.</p>
            <p>На схеме белая шашка b7 может пойти на a8 или c8 и получить золотую корону.</p>
          </div>
          ${boardDiagram(PROMOTION, { a8: 'move', c8: 'move' }, {
            caption: 'b7 → a8 или c8: превращение в дамку.',
          })}
        </div>
      </section>

      <section class="rule-section">
        <h2><span class="rule-num">08</span> Окончание партии</h2>
        <div class="rule-body rule-text">
          <p><b>Победа.</b> Игрок побеждает, если у соперника не осталось шашек или ему нечем ходить.</p>
          <p><b>Ничья.</b> Партия заканчивается вничью при троекратном повторении одной и той же позиции с тем же ходом, а также если 15 ходов подряд каждая сторона делала только ходы дамками без взятий и без движения простых шашек.</p>
          <p><b>Без часов.</b> В основной версии нет ограничения времени на ход.</p>
        </div>
      </section>

      <section class="rule-section">
        <h2><span class="rule-num">09</span> Управление</h2>
        <div class="rule-body rule-text">
          <p>Нажмите на свою шашку — подсветятся все допустимые клетки. Нажмите на подсвеченную клетку, чтобы переместиться или начать взятие. При серии продолжайте выбирать подсвеченные клетки, пока комбинация не завершится.</p>
          <p>Повторное нажатие на выбранную шашку снимает выделение. Во время обязательной серии выбор другой шашки и досрочное завершение хода недоступны.</p>
          <p>На компьютере и на телефоне используется один и тот же игровой движок, поэтому правила полностью совпадают.</p>
        </div>
      </section>
    </div>`;

  el.querySelector('[data-back]').addEventListener('click', () => app.navigate('menu'));
  return { el, destroy() {} };
}
