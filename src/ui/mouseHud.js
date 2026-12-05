// File: src/ui/mouseHud.js
// マウスだけで遊ぶための、画面上の操作ボタン（上の中央）。
// 普段は「☰」だけの小さなボタンに縮めておき、押すと展開する（ボタンを使うと、また縮む）。
//   ☰ メニュー / 持ち物 / 足踏み / 防御 / 向いている方向へ攻撃 / 足元（階段を降りる）/ ログ / 地図 / 一時停止
// ゲーム画面の論理座標（1280×720）で置き、画面の拡大率に合わせて縮める。
// マップの操作：左クリック＝そのマスへ（隣なら1歩・敵なら攻撃・行商ちゃんなら話す・自分なら足踏み）、右クリック＝その方向を向く。

const PINK = '#ff4fa3';
// 使っても縮めないボタン（2回押しの「拠点へ」・一時停止）
const KEEP_OPEN = new Set(['retreat', 'pause', 'giveUp']);

/**
 * @param {object} o
 * @param {HTMLElement} o.container ゲーム画面の入れ物（layers.container）
 * @param {object} o.B
 * @param {Record<string, () => void>} o.actions  menu, wait, guard, weapon, interact, log, map, pause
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
    Object.assign(this.bar.style, {
      position: 'absolute', top: '10px', left: '400px', display: 'flex', gap: '5px', pointerEvents: 'auto',
      padding: '5px 6px', borderRadius: '12px', background: 'rgba(24, 8, 26, 0.72)', border: '1px solid rgba(255, 140, 200, 0.35)',
      boxShadow: '0 4px 14px rgba(0,0,0,.45)'
    });
    this.root.append(this.bar);
    container.append(this.root);

    // 縮めたときの、開くボタン
    this.expanded = false;
    this.toggle = document.createElement('button');
    this.toggle.type = 'button';
    this.toggle.title = '操作ボタンを開く・閉じる';
    Object.assign(this.toggle.style, {
      padding: '5px 12px', cursor: 'pointer', color: '#ffe9f4', borderRadius: '8px', whiteSpace: 'nowrap',
      font: `600 13px ${B.ui.fontFamily}`, border: '1px solid #7b4f74', background: 'linear-gradient(180deg, #4a2652, #2c1636)'
    });
    this.toggle.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    this.toggle.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.toggle.blur();
      this.setExpanded(!this.expanded);
    });
    this.bar.append(this.toggle);
    // 展開している間に、画面のほかの場所を押したら縮める
    document.addEventListener('pointerdown', (ev) => {
      if (this.expanded && !this.bar.contains(ev.target)) this.setExpanded(false);
    });

    this.buttons = {};
    const defs = [
      ['menu', 'ステータス', 'M'],
      ['wait', '足踏み', 'Space・自分をクリック'],
      ['guard', '防御', 'G'],
      ['weapon', '攻撃', 'Q：向いている方向へ攻撃（弓・杖は直線の先まで）'],
      ['interact', '足元', 'E：階段の上なら、上る・降りる'],
      ['log', 'ログ', 'L'],
      ['map', '地図', 'Tab'],
      ['retreat', '拠点へ', 'ダンジョンを出て、拠点へ戻る（2回押し）'],
      ['giveUp', 'あきらめる', 'HP 1 になって敵に身を任せる。思いっきり濃くされて、搾り取られて敗北する（2回押し）'],
      ['pause', '⏸', 'Esc：一時停止']
    ];
    for (const [id, label, key] of defs) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.title = `${label.replace('☰ ', '')}（${key}）`;
      Object.assign(b.style, {
        padding: '5px 10px', cursor: 'pointer', color: '#ffe9f4', borderRadius: '8px', whiteSpace: 'nowrap',
        font: `600 13px ${B.ui.fontFamily}`, border: '1px solid #7b4f74', background: 'linear-gradient(180deg, #3b2142, #261530)'
      });
      b.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      b.addEventListener('click', (ev) => {
        ev.stopPropagation();
        b.blur();   // スペースキーなどでボタンが押され直さないように
        actions[id]?.();
        if (!KEEP_OPEN.has(id)) this.setExpanded(false);   // 使ったら、また縮める（2回押しの「拠点へ」・一時停止はそのまま）
      });
      this.buttons[id] = b;
      this.bar.append(b);
    }
    this.setExpanded(false);
    this.fit();
  }

  setExpanded(on) {
    this.expanded = on;
    for (const b of Object.values(this.buttons)) b.style.display = on ? '' : 'none';
    // 縮めている間も、一時停止中・階段の上は分かるように
    this.refreshToggle();
  }

  refreshToggle() {
    const hot = !this.expanded && (this.hotStairs || this.isPaused);
    const text = this.expanded ? '▲ 閉じる' : this.isPaused ? '☰ ▶ 一時停止中' : this.hotStairs ? `☰ 階段を${this.stairsVerb ?? '降りる'} ${this.stairsVerb === '上る' ? '▲' : '▼'}` : '☰ ▼';
    if (this.toggle.textContent !== text) this.toggle.textContent = text;
    this.toggle.style.borderColor = hot ? PINK : '#7b4f74';
    this.toggle.style.boxShadow = hot ? `0 0 10px ${PINK}` : 'none';
  }

  fit() {
    const w = this.container.clientWidth || this.B.render.logicalWidth;
    this.root.style.transform = `scale(${w / this.B.render.logicalWidth})`;
  }

  /** 毎フレーム：見せる・隠す、ラベルと強調を更新する */
  update({ visible, weapon, onStairs, paused, bound, base = false, stairsVerb = '降りる' }) {
    this.stairsVerb = stairsVerb;
    this.root.style.display = visible ? 'block' : 'none';
    if (!visible) return;
    // 拠点：攻撃・防御・足踏み・撤退・あきらめる・ステータス（姿見で見る）は使わない
    for (const id of ['weapon', 'guard', 'wait', 'retreat', 'giveUp', 'menu']) {
      const want = base || !this.expanded ? 'none' : '';   // 縮めている間は出さない
      if (this.buttons[id] && this.buttons[id].style.display !== want) this.buttons[id].style.display = want;
    }
    const set = (id, text, hot = false, off = false) => {
      const b = this.buttons[id];
      if (b.textContent !== text) b.textContent = text;
      b.style.borderColor = hot ? PINK : '#7b4f74';
      b.style.boxShadow = hot ? `0 0 10px ${PINK}` : 'none';
      b.style.opacity = off ? '0.45' : '1';
    };
    set('weapon', `${this.B.weapons[weapon]?.name ?? '剣'}で攻撃`, false, bound);
    set('interact', base ? '調べる' : onStairs ? `階段を${stairsVerb}` : '足元', onStairs, bound);
    set('pause', paused ? '▶ 再開' : '⏸', paused);
    for (const id of ['wait', 'guard']) set(id, this.buttons[id].textContent, false, bound);
    this.hotStairs = Boolean(onStairs);
    this.isPaused = Boolean(paused);
    this.refreshToggle();
  }
}
