// File: src/ui/mouseHud.js
// マウスだけで遊ぶための、画面上のボタン（上の中央）。
//   2026-12-15：「☰」で開くメニューをやめた。押すと、すぐステータス（M と同じ）。ログ・地図・拠点へ・あきらめるは、ステータスの上に。
//   となりに「ポーズ」（2026-12-28。設定も、ここから。拘束の最中も出す）。階段の上では「階段を降りる」が、横に出る（そのときだけ）
// ゲーム画面の論理座標（1280×720）で置き、画面の拡大率に合わせて縮める。
// マップの操作：左クリック＝そのマスへ（隣なら1歩・敵なら攻撃・行商ちゃんなら話す・自分なら足踏み）、右クリック＝その方向を向く。

import { keyLead } from '../data/keys.js';

const PINK = '#ff4fa3';

/**
 * @param {object} o
 * @param {HTMLElement} o.container ゲーム画面の入れ物（layers.container）
 * @param {object} o.B
 * @param {Record<string, () => void>} o.actions  menu（ステータス）, interact（階段）, pause（ポーズ）
 */
export class MouseHud {
  constructor({ container, B, actions }) {
    this.B = B;
    this.container = container;
    const { logicalWidth: lw, logicalHeight: lh } = B.render;
    this.root = document.createElement('div');
    this.root.dataset.ui = 'mouseHud';
    Object.assign(this.root.style, {
      position: 'absolute', left: '0', top: '0', width: `${lw}px`, height: `${lh}px`,
      transformOrigin: '0 0', pointerEvents: 'none', zIndex: '5', fontFamily: B.ui.fontFamily
    });
    this.bar = document.createElement('div');
    Object.assign(this.bar.style, { position: 'absolute', top: '10px', left: '400px', display: 'flex', gap: '6px', pointerEvents: 'auto' });
    this.root.append(this.bar);
    container.append(this.root);

    this.buttons = {};
    const defs = [
      ['menu', 'ステータス', 'アイテム・装備・能力・永続デバフ・ログ・地図'],
      ['pause', 'ポーズ', 'Esc：時間を止める。設定・遊び方も、ここから'],
      ['interact', '階段', '階段を上る・降りる']
    ];
    for (const [id, label, tip] of defs) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.addEventListener('pointerenter', () => { b.title = `${keyLead(id)}${tip}`; });   // 変えたキーに合わせる
      Object.assign(b.style, {
        padding: '6px 14px', cursor: 'pointer', color: '#ffe9f4', borderRadius: '10px', whiteSpace: 'nowrap',
        font: `bold 14px ${B.ui.fontFamily}`, border: '1px solid #9a5a8c', background: 'linear-gradient(180deg, #5a2a5e, #2c1636)',
        boxShadow: '0 3px 10px rgba(0,0,0,.45)'
      });
      b.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      b.addEventListener('click', (ev) => {
        ev.stopPropagation();
        b.blur();   // スペースキーなどでボタンが押され直さないように
        actions[id]?.();
      });
      if (id === 'interact') Object.assign(b.style, { borderColor: PINK, boxShadow: `0 0 10px ${PINK}` });
      this.buttons[id] = b;
      this.bar.append(b);
    }
    this.fit();
  }

  fit() {
    const w = this.container.clientWidth || this.B.render.logicalWidth;
    this.root.style.transform = `scale(${w / this.B.render.logicalWidth})`;
  }

  /** 毎フレーム：見せる・隠す、ラベルと強調を更新する */
  update({ visible, onStairs, paused, bound, base = false, stairsVerb = '降りる', exitLabel = null }) {
    // 拠点は、右の「拠点の用事」の帯で（ステータスは姿見）
    const show = visible && !base;
    this.root.style.display = show ? 'block' : 'none';
    if (!show) return;
    const vis = (id, on) => { const want = on ? '' : 'none'; if (this.buttons[id].style.display !== want) this.buttons[id].style.display = want; };
    vis('menu', !bound);
    vis('pause', !paused);
    vis('interact', Boolean(onStairs) && !bound);
    const st = exitLabel ?? `階段を${stairsVerb} ${stairsVerb === '上る' ? '▲' : '▼'}`;
    if (this.buttons.interact.textContent !== st) this.buttons.interact.textContent = st;
  }
}
