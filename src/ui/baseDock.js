// File: src/ui/baseDock.js
// 拠点の用事の帯（2026-12-15 拠点の改修 2）：画面の右に、拠点でできることを全部並べる。押すと、歩かずにすぐ開く。
//   出撃（ステージを選ぶ小窓）・もう一度（さっきのステージへ。2026-12-19）・支度（武器・補充・ステータス）・雪辱（勇者のウェブ・織り直し・鍛錬）・仲間（いる子と話す）・
//   記録（面影の間・図鑑・回想）・そのほか（掲示板・設定・タイトルへ）。
//   それぞれの横に、いまできることの印（battle/baseTodo.js と同じもの）。置き物を歩いて調べるのも、今までどおりできる。
//   「▸」で細く畳める（save.settings.baseDockOpen）。ゲーム画面の論理座標（1280×720）で置き、画面の拡大率に合わせて縮める（ui/mouseHud.js と同じ）
import { STAGES, stageLabel } from '../data/stages.js';

const PINK = '#ff4fa3';
const GOLD = '#ffd36b';
export const DOCK_W = 252;
export const DOCK_TOP = 104;

/**
 * @param {object} o
 * @param {HTMLElement} o.container ゲーム画面の入れ物（layers.container）
 * @param {object} o.B
 * @param {object} o.save
 * @param {(kind: string, arg?: any) => void} o.act  用事を開く（ui/baseActions.js の baseDockAction）
 * @param {() => object} o.state  いまの拠点の様子：{ room, todo, buddies: [{ id, name, notice, color }], extras: [{ kind, id, name }], stages: [{ id, no, name, open, why, cleared }] }
 * @param {(id: string) => void} o.playSE
 */
export class BaseDock {
  constructor({ container, B, save, act, state, playSE = () => {} }) {
    this.B = B;
    this.save = save;
    this.container = container;
    this.act = act;
    this.state = state;
    this.playSE = playSE;
    const { logicalWidth: lw, logicalHeight: lh } = B.render;
    this.root = document.createElement('div');
    this.root.dataset.ui = 'baseDock';
    Object.assign(this.root.style, {
      position: 'absolute', left: '0', top: '0', width: `${lw}px`, height: `${lh}px`, display: 'none',
      transformOrigin: '0 0', pointerEvents: 'none', zIndex: '6', fontFamily: B.ui.fontFamily
    });
    this.panel = document.createElement('div');
    Object.assign(this.panel.style, {
      position: 'absolute', top: `${DOCK_TOP}px`, right: '10px', width: `${DOCK_W}px`, pointerEvents: 'auto', boxSizing: 'border-box',
      maxHeight: `${lh - DOCK_TOP - 8}px`, overflowY: 'auto', scrollbarWidth: 'thin',   // 2026-12-19：仲間・空いた場所が多いと、下が画面からはみ出していた
      padding: '8px 9px 9px', borderRadius: '14px', background: 'linear-gradient(180deg, rgba(40,12,42,0.86), rgba(22,8,26,0.86))',
      border: '1px solid rgba(255,140,200,0.42)', boxShadow: '0 6px 20px rgba(0,0,0,.5), inset 0 0 18px rgba(255,79,163,0.08)', color: '#ffe9f4'
    });
    for (const t of ['pointerdown', 'wheel', 'contextmenu']) this.panel.addEventListener(t, (ev) => ev.stopPropagation());
    this.root.append(this.panel);
    container.append(this.root);
    this.sig = '';
    this.pop = null;
    document.addEventListener('pointerdown', (ev) => { if (this.pop && !this.pop.contains(ev.target) && !this.panel.contains(ev.target)) this.closePop(); });
    this.fit();
  }

  get open() { return this.save.settings.baseDockOpen !== false; }

  fit() {
    const w = this.container.clientWidth || this.B.render.logicalWidth;
    this.root.style.transform = `scale(${w / this.B.render.logicalWidth})`;
  }

  /** 毎フレーム：見せる・隠す。中身は、様子が変わったときだけ作り直す */
  update(visible) {
    const want = visible ? 'block' : 'none';
    if (this.root.style.display !== want) this.root.style.display = want;
    if (!visible) { this.closePop(); return; }
    const st = this.state();
    const sig = JSON.stringify([this.open, st.room, st.todo && [st.todo.web, st.todo.train, st.todo.supply.length, Boolean(st.todo.chat), st.todo.newAllies.length], st.buddies, st.extras, st.stages.map((s) => [s.id, s.open]), st.retry?.id ?? null, st.level]);
    if (sig === this.sig) return;
    this.sig = sig;
    this.build(st);
  }

  /** 様子が変わった（置き物の画面を閉じた など）：次のフレームで作り直す */
  dirty() { this.sig = ''; }

  build(st) {
    const P = this.panel;
    P.replaceChildren();
    this.closePop();
    // 見出し（畳む・開く）
    const head = document.createElement('div');
    Object.assign(head.style, { display: 'flex', alignItems: 'center', gap: '6px', marginBottom: this.open ? '6px' : '0' });
    const title = document.createElement('div');
    title.textContent = '♥ 拠点の用事';
    Object.assign(title.style, { flex: '1', font: `700 14px ${this.B.ui.fontFamily}`, color: '#ffd0e6', letterSpacing: '0.05em' });
    const fold = this.btn(this.open ? '▸ 畳む' : '◂ 開く', () => { this.save.settings.baseDockOpen = !this.open; this.playSE('uiTab'); this.dirty(); }, { small: true, title: '用事の帯を畳む・開く' });
    fold.style.flex = '0 0 auto';
    head.append(title, fold);
    P.append(head);
    P.style.width = this.open ? `${DOCK_W}px` : '150px';
    if (!this.open) return;

    const sec = (name, cols = 2) => {
      const h = document.createElement('div');
      h.textContent = name;
      Object.assign(h.style, { font: `600 11px ${this.B.ui.fontFamily}`, color: 'rgba(255,200,228,0.72)', margin: '7px 0 3px', borderBottom: '1px solid rgba(255,140,200,0.18)', paddingBottom: '1px' });
      P.append(h);
      const grid = document.createElement('div');
      Object.assign(grid.style, { display: 'grid', gridTemplateColumns: cols === 2 ? '1fr 1fr' : '1fr', gap: '4px' });
      P.append(grid);
      return grid;
    };
    const todo = st.todo ?? { web: 0, train: 0, supply: [], newAllies: [] };

    // 出かける
    const go = this.btn('⚔ 夢の門へ（出撃）', (b) => this.openStagePop(b, st.stages), { primary: true, title: 'ステージを選んで、冒険に出る（歩いて夢の門を調べても同じ）' });
    go.style.width = '100%';
    P.append(go);
    // もう一度（2026-12-19）：さっきのステージへ、すぐ入り直す（ステージを選ぶ小窓を開かない）
    if (st.retry) {
      const again = this.btn(`↻ もう一度：${st.retry.name}`, () => this.act('door', st.retry.id), { title: `さっきの夢（ステージ${st.retry.no}「${st.retry.name}」）へ、もう一度（歩いて「もう一度の門」を調べても同じ）` });
      Object.assign(again.style, { width: '100%', marginTop: '4px', textAlign: 'center', border: `1px solid ${PINK}`, font: `700 12.5px ${this.B.ui.fontFamily}` });
      again.dataset.act = 'retry';
      P.append(again);
    }

    let g = sec('支度');
    g.append(
      this.btn('⚔ 武器の棚', () => this.act('weaponRack'), { title: '持っていく武器を選ぶ' }),
      this.btn('✚ 補充する', () => this.act('supplyBox'), { badge: todo.supply.length ? '♥' : null, title: todo.supply.length ? `補充できる：${todo.supply.map((x) => `${x.name} ${x.now}→${x.target}`).join('・')}` : '道具はもう足りている' }),
      this.btn('◈ ステータス', () => this.act('mirror'), { title: '姿見：ステータス' }),
      this.btn('☰ 掲示板', () => this.act('board'), { title: '旅の掲示板：できること・仲間・浸食のまとめ' })
    );

    g = sec('雪辱（雪辱ポイント ' + (todo.rp ?? 0).toLocaleString() + '）');
    g.append(
      this.btn('✦ 勇者ウェブ', () => this.act('upgradeAltar'), { badge: todo.web > 0 ? String(todo.web) : null, title: todo.web > 0 ? `雪辱ポイントで開けるノードが ${todo.web} つ` : '雪辱ポイントで、勇者のスキルウェブを開く' }),
      this.btn('✧ 織り直し', () => this.act('webAltar'), { title: '雪辱ポイントで、弱さ・敵のウェブを消す／敵のウェブを開いてポイントを得る' }),
      this.btn(todo.trainBy === 'monk' ? '✊ 稽古' : '✊ 鍛錬の柱', () => this.act('train'), { badge: todo.train > 0 ? '♥' : null, title: todo.trainBy === 'monk' ? '武闘家ちゃんに稽古をつけてもらう（1 周に 1 回）' : '鍛錬の柱：1 周に 1 回、ひとつ鍛える' }),
      // レベルもどし薬（2026-12-19）：いつも、勇者ウェブのとなり（前は、僧侶ちゃんがいなくなったときだけ）
      this.btn('▲ Lv もどし', () => this.act('levelPotion'), { badge: st.level ? '♥' : null, title: st.level ? `吸われたレベルを戻す（Lv${st.level.before.toLocaleString()} → Lv${st.level.after.toLocaleString()}。無料）` : '吸われたレベルを戻す（いまは、吸われていない）' })
    );

    if (st.buddies.length || st.extras.length) {
      g = sec(st.room === 'camp' ? '仲間（話す）' : '仲間（野営地にいる）', 1);
      for (const b of st.buddies) {
        const el = this.btn(`♡ ${b.name}`, () => this.act('buddy', b.id), { badge: b.notice ? '♥' : null, title: b.notice ? `${b.name}：${b.notice}` : `${b.name}と話す`, color: b.color, disabled: st.room !== 'camp' });
        g.append(el);
      }
      for (const x of st.extras) g.append(this.btn(`◇ ${x.name}`, () => this.act(x.kind, x.id), { title: `${x.name}を調べる`, disabled: st.room !== 'camp' }));
    }

    g = sec('記録');
    g.append(
      this.btn(st.room === 'camp' ? '◎ 面影の間へ' : '◎ 野営地へ', () => this.act('warp'), { title: st.room === 'camp' ? '面影の間（キャラ設定・回想・図鑑）へ移る' : '野営地へ戻る' }),
      this.btn('▤ 図鑑', () => this.act('bookshelf'), { title: '図鑑' }),
      this.btn('❀ 回想', () => this.act('memoryCrystal'), { title: '回想部屋' }),
      this.btn('✦ 技の回想', () => this.act('techBasin'), { title: '技の水盤：金的・もみほぐし・おたま肥大魔法・注射を見る（状態異常の管理も）' }),
      this.btn('♪ 設定', () => this.act('musicBox'), { title: '設定（音量・表示）' })
    );
    const out = this.btn('⏏ タイトルへ', () => this.act('exitPath'), { small: true, title: 'タイトルへ戻る' });
    Object.assign(out.style, { width: '100%', marginTop: '7px', opacity: '0.8' });
    P.append(out);
  }

  /** ステージを選ぶ小窓（帯の左に） */
  openStagePop(anchor, stages) {
    if (this.pop) { this.closePop(); return; }
    this.playSE('uiTab');
    const pop = document.createElement('div');
    const top = DOCK_TOP + anchor.offsetTop;
    Object.assign(pop.style, {
      position: 'absolute', top: `${top}px`, right: `${DOCK_W + 18}px`, width: '300px', pointerEvents: 'auto', boxSizing: 'border-box',
      padding: '9px', borderRadius: '14px', background: 'linear-gradient(180deg, rgba(48,14,50,0.96), rgba(24,8,28,0.96))',
      border: `1px solid ${PINK}`, boxShadow: '0 8px 24px rgba(0,0,0,.6), 0 0 16px rgba(255,79,163,0.25)', color: '#ffe9f4'
    });
    for (const t of ['pointerdown', 'wheel', 'contextmenu']) pop.addEventListener(t, (ev) => ev.stopPropagation());
    const h = document.createElement('div');
    h.textContent = 'どの夢へ行く？';
    Object.assign(h.style, { font: `700 14px ${this.B.ui.fontFamily}`, color: '#ffd0e6', marginBottom: '6px' });
    pop.append(h);
    for (const s of stages) {
      const b = this.btn('', () => { this.closePop(); this.act('door', s.id); }, { disabled: !s.open, title: s.open ? `${stageLabel(s)}「${s.name}」へ` : s.why });
      b.replaceChildren();
      Object.assign(b.style, { width: '100%', display: 'flex', alignItems: 'center', gap: '8px', textAlign: 'left', padding: '7px 10px', marginTop: '4px' });
      const no = document.createElement('span');
      no.textContent = s.open ? String(s.no) : '🔒';
      Object.assign(no.style, { flex: '0 0 22px', height: '22px', borderRadius: '50%', display: 'grid', placeItems: 'center', font: `700 12px ${this.B.ui.fontFamily}`, background: s.open ? PINK : 'rgba(255,255,255,0.12)', color: '#fff' });
      const nm = document.createElement('span');
      Object.assign(nm.style, { flex: '1', display: 'flex', flexDirection: 'column', lineHeight: '1.25' });
      const n1 = document.createElement('span');
      n1.textContent = s.name;
      n1.style.font = `700 13px ${this.B.ui.fontFamily}`;
      const n2 = document.createElement('span');
      n2.textContent = s.open ? (s.cleared ? 'クリア済み ★' : 'まだクリアしていない') : s.why;
      Object.assign(n2.style, { font: `500 11px ${this.B.ui.fontFamily}`, color: s.open ? (s.cleared ? GOLD : 'rgba(255,220,238,0.75)') : 'rgba(255,220,238,0.55)' });
      nm.append(n1, n2);
      b.append(no, nm);
      pop.append(b);
    }
    this.root.append(pop);
    this.pop = pop;
  }

  closePop() {
    this.pop?.remove();
    this.pop = null;
  }

  btn(label, onClick, { primary = false, small = false, disabled = false, badge = null, title = '', color = null } = {}) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `rich-btn${primary ? ' rich-primary' : ''}`;
    b.textContent = label;
    if (title) b.title = title;
    b.disabled = disabled;
    Object.assign(b.style, {
      position: 'relative', cursor: disabled ? 'default' : 'pointer', color: '#ffe9f4', borderRadius: '9px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
      font: `600 ${small ? 11 : 12.5}px ${this.B.ui.fontFamily}`, padding: primary ? '8px 10px' : small ? '3px 8px' : '6px 7px', textAlign: 'left',
      border: `1px solid ${primary ? PINK : color ? `${color}99` : '#7b4f74'}`, opacity: disabled ? '0.45' : '1',
      background: primary ? 'linear-gradient(180deg, #d2407f, #8e2058)' : 'linear-gradient(180deg, #3e2246, #27142f)',
      boxShadow: primary ? '0 0 12px rgba(255,79,163,0.45)' : 'none'
    });
    if (primary) Object.assign(b.style, { textAlign: 'center', font: `700 14px ${this.B.ui.fontFamily}` });
    if (badge) {
      const d = document.createElement('span');
      d.textContent = badge;
      Object.assign(d.style, {
        position: 'absolute', right: '4px', top: '50%', transform: 'translateY(-50%)', minWidth: '16px', height: '16px', padding: '0 4px', boxSizing: 'border-box',
        borderRadius: '8px', background: PINK, color: '#fff', font: `700 10px ${this.B.ui.fontFamily}`, display: 'grid', placeItems: 'center', boxShadow: '0 0 6px rgba(255,79,163,0.8)'
      });
      b.style.paddingRight = '24px';
      b.append(d);
    }
    b.addEventListener('click', (ev) => { ev.stopPropagation(); b.blur(); if (!disabled) onClick(b); });
    return b;
  }
}

/** ステージの一覧（出撃の小窓）。unlocked(id)・cleared(id) は main.js から */
export function dockStages(unlocked, cleared) {
  return STAGES.filter((s) => !s.planned).map((s) => {
    const need = s.unlockAfter ? STAGES.find((x) => x.id === s.unlockAfter) : null;
    const open = unlocked(s.id);
    return { id: s.id, no: s.no, name: s.name, open, cleared: cleared(s.id), why: open ? '' : `${need ? stageLabel(need) : 'ステージ?'}「${need?.name ?? ''}」をクリアすると開く` };
  });
}
