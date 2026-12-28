// File: src/ui/baseDock.js
// 拠点の用事の帯（2026-12-15 拠点の改修 2）：画面の右に、拠点でできることを全部並べる。押すと、歩かずにすぐ開く。
//   出撃（ステージを選ぶ小窓）・もう一度（さっきのステージへ。2026-12-19）・支度（武器・補充・ステータス）・雪辱（勇者のウェブ・織り直し・鍛錬）・仲間（いる子と話す）・
//   記録（面影の間・図鑑・回想）・そのほか（掲示板・遊び方・設定・タイトルへ）。はじめての冒険の前は、要る用事だけ（buildFirst）。
//   それぞれの横に、いまできることの印（battle/baseTodo.js と同じもの）。置き物を歩いて調べるのも、今までどおりできる。
//   2026-12-24：画面の決まり（docs/ui-rules.md）：名前は、開く画面・置き物と同じ。飾りの記号・同じ数字の繰り返し（雪辱ポイントは左上にある）を無くした
//   「畳む」で細く畳める（save.settings.baseDockOpen）。ゲーム画面の論理座標（1280×720）で置き、画面の拡大率に合わせて縮める（ui/mouseHud.js と同じ）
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
      padding: '8px 9px 9px', borderRadius: '14px', background: 'rgba(28,10,32,0.9)',
      border: '1px solid rgba(255,140,200,0.42)', boxShadow: '0 6px 20px rgba(0,0,0,.5)', color: '#ffe9f4'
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

  /** 帯の左はし（画面の論理座標）。出ていない・畳んでいるときは null。メッセージを、帯の下に隠さないため */
  leftEdge() { return this.open && this.root.style.display !== 'none' ? this.B.render.logicalWidth - 10 - DOCK_W : null; }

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
    const sig = JSON.stringify([this.open, st.room, st.todo && [st.todo.web, st.todo.train, st.todo.supply.length, Boolean(st.todo.chat), st.todo.newAllies.length], st.buddies, st.extras, st.stages.map((s) => [s.id, s.open]), st.first, st.retry?.id ?? null, st.level]);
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
    title.textContent = '拠点の用事';
    Object.assign(title.style, { flex: '1', font: `700 14px ${this.B.ui.fontFamily}`, color: '#ffd0e6', letterSpacing: '0.05em' });
    const fold = this.btn(this.open ? '畳む' : '開く', () => { this.save.settings.baseDockOpen = !this.open; this.playSE('uiTab'); this.dirty(); }, { small: true, title: '用事の帯を畳む・開く' });
    fold.style.flex = '0 0 auto';
    head.append(title, fold);
    P.append(head);
    P.style.width = this.open ? `${DOCK_W}px` : '150px';
    if (!this.open) return;

    const sec = (name, cols = 2) => {
      const h = document.createElement('div');
      h.textContent = name;
      Object.assign(h.style, { font: `600 12px ${this.B.ui.fontFamily}`, color: 'rgba(255,200,228,0.8)', margin: '9px 0 3px' });
      P.append(h);
      const grid = document.createElement('div');
      Object.assign(grid.style, { display: 'grid', gridTemplateColumns: cols === 2 ? '1fr 1fr' : '1fr', gap: '4px' });
      P.append(grid);
      return grid;
    };
    const todo = st.todo ?? { web: 0, train: 0, supply: [], newAllies: [] };

    // 出かける
    const go = this.btn('夢の門へ', (b) => this.openStagePop(b, st.stages), { primary: true, title: 'ステージを選んで、冒険に出る（歩いて夢の門を調べても同じ）' });
    go.style.width = '100%';
    P.append(go);
    // もう一度（2026-12-19）：さっきのステージへ、すぐ入り直す（ステージを選ぶ小窓を開かない）
    if (st.retry) {
      const again = this.btn(`もう一度：${st.retry.name}`, () => this.act('door', st.retry.id), { title: `さっきの夢（ステージ${st.retry.no}「${st.retry.name}」）へ、もう一度（歩いて「もう一度の門」を調べても同じ）` });
      Object.assign(again.style, { width: '100%', marginTop: '4px', textAlign: 'center', border: `1px solid ${PINK}`, font: `700 12.5px ${this.B.ui.fontFamily}` });
      again.dataset.act = 'retry';
      P.append(again);
    }

    if (st.first) { this.buildFirst(sec); return; }

    let g = sec('支度');
    g.append(
      this.btn('武器の棚', () => this.act('weaponRack'), { title: '持っていく武器を選ぶ' }),
      this.btn('補充の箱', () => this.act('supplyBox'), { badge: todo.supply.length ? '♥' : null, title: todo.supply.length ? `補充できる：${todo.supply.map((x) => `${x.name} ${x.now}→${x.target}`).join('・')}` : '道具はもう足りている' }),
      this.btn('ステータス', () => this.act('mirror'), { title: '攻撃力・耐性・永続デバフ（姿見と同じ）' }),
      this.btn('旅の掲示板', () => this.act('board'), { title: 'できること・仲間・浸食のまとめ' })
    );

    g = sec('雪辱');
    g.append(
      this.btn('勇者のウェブ', () => this.act('upgradeAltar'), { badge: todo.web > 0 ? String(todo.web) : null, title: todo.web > 0 ? `雪辱ポイントで開けるノードが ${todo.web} つ` : '雪辱ポイントで、勇者を強くする' }),
      this.btn('織り直しの祭壇', () => this.act('webAltar'), { title: '雪辱ポイントで、弱さや女の子のウェブを消す。ウェブを開いて、ポイントをもらうこともできる' }),
      this.btn(todo.trainBy === 'monk' ? '稽古' : '鍛錬の柱', () => this.act('train'), { badge: todo.train > 0 ? '♥' : null, title: todo.trainBy === 'monk' ? '武闘家ちゃんに稽古をつけてもらう（1 周に 1 回）' : '鍛錬の柱：1 周に 1 回、ひとつ鍛える' }),
      // レベルもどし薬（2026-12-19）：いつも、勇者のウェブのとなり（前は、僧侶ちゃんがいなくなったときだけ）
      this.btn('レベルもどし薬', () => this.act('levelPotion'), { badge: st.level ? '♥' : null, title: st.level ? `吸われたレベルを戻す（Lv${st.level.before.toLocaleString()} → Lv${st.level.after.toLocaleString()}。無料）` : '吸われたレベルを戻す（いまは、吸われていない）' })
    );

    if (st.buddies.length || st.extras.length) {
      const long = [...st.buddies, ...st.extras].some((x) => x.name.length > 8);
      g = sec(st.room === 'camp' ? '仲間と話す' : '仲間（浮島にいる）', long ? 1 : 2);
      for (const b of st.buddies) {
        const el = this.btn(b.name, () => this.act('buddy', b.id), { badge: b.notice ? '♥' : null, title: b.notice ? `${b.name}：${b.notice}` : `${b.name}と話す`, color: b.color, disabled: st.room !== 'camp' });
        g.append(el);
      }
      for (const x of st.extras) g.append(this.btn(x.name, () => this.act(x.kind, x.id), { title: `${x.name}を調べる`, disabled: st.room !== 'camp' }));
    }

    g = sec('記録・設定');
    g.append(
      this.btn(st.room === 'camp' ? '面影の間へ' : '浮島へ', () => this.act('warp'), { title: st.room === 'camp' ? '面影の間（キャラ設定・回想・図鑑）へ移る' : '星空の浮島へ戻る' }),
      this.btn('図鑑', () => this.act('bookshelf'), { title: '出会った子のチャームポイントと技' }),
      this.btn('回想部屋', () => this.act('memoryCrystal'), { title: '負けた技をもう一度受ける・好きな子と模擬戦' }),
      this.btn('技の回想', () => this.act('techBasin'), { title: '技の水盤：金的・もみほぐし・おたま肥大魔法・注射を見る（状態異常の管理も）' }),
      this.btn('遊び方', () => this.act('guide'), { title: '操作と、ゲームの仕組み' }),
      this.btn('設定', () => this.act('musicBox'), { title: '設定（音量・表示）' }),
      this.btn('タイトルへ戻る', () => this.act('exitPath'))
    );
  }

  /** はじめての冒険の前（2026-12-28）：18 個が一度に並ぶと、どれから押せばいいか分からない。要る用事だけ。1 度冒険すると、いつも全部並ぶ */
  buildFirst(sec) {
    sec('支度').append(
      this.btn('武器の棚', () => this.act('weaponRack'), { title: '持っていく武器を選ぶ' }),
      this.btn('ステータス', () => this.act('mirror'), { title: '攻撃力・耐性（姿見と同じ）' })
    );
    sec('記録・設定').append(
      this.btn('遊び方', () => this.act('guide'), { title: '操作と、ゲームの仕組み' }),
      this.btn('設定', () => this.act('musicBox'), { title: '設定（音量・表示）' }),
      this.btn('タイトルへ戻る', () => this.act('exitPath'))
    );
    const all = this.btn('ほかの用事も見る', () => this.act('dockAll'), { title: '勇者のウェブ・仲間・図鑑など。1 度冒険すると、いつも全部並びます' });
    Object.assign(all.style, { width: '100%', marginTop: '9px', textAlign: 'center' });
    this.panel.append(all);
  }

  /** ステージを選ぶ小窓（帯の左に） */
  openStagePop(anchor, stages) {
    if (this.pop) { this.closePop(); return; }
    this.playSE('uiTab');
    const pop = document.createElement('div');
    const top = DOCK_TOP + anchor.offsetTop;
    Object.assign(pop.style, {
      position: 'absolute', top: `${top}px`, right: `${DOCK_W + 18}px`, width: '300px', pointerEvents: 'auto', boxSizing: 'border-box',
      padding: '9px', borderRadius: '14px', background: 'rgba(32,11,36,0.97)',
      border: `1px solid ${PINK}`, boxShadow: '0 8px 24px rgba(0,0,0,.6)', color: '#ffe9f4'
    });
    for (const t of ['pointerdown', 'wheel', 'contextmenu']) pop.addEventListener(t, (ev) => ev.stopPropagation());
    const h = document.createElement('div');
    h.textContent = 'どの夢へ行く？';
    Object.assign(h.style, { font: `700 14px ${this.B.ui.fontFamily}`, color: '#ffd0e6', marginBottom: '6px' });
    pop.append(h);
    const nextLocked = stages.find((s) => !s.open);   // ひらき方は、次の 1 つだけ書く（その先は、カーソルを合わせると出る）
    for (const s of stages) {
      const b = this.btn('', () => { this.closePop(); this.act('door', s.id); }, { disabled: !s.open, title: s.open ? `${stageLabel(s)}「${s.name}」へ` : s.why });
      b.replaceChildren();
      Object.assign(b.style, { width: '100%', display: 'flex', alignItems: 'center', gap: '8px', textAlign: 'left', padding: '7px 10px', marginTop: '4px', minHeight: '38px' });
      const no = document.createElement('span');
      no.textContent = s.open ? String(s.no) : '🔒';
      Object.assign(no.style, { flex: '0 0 22px', height: '22px', borderRadius: '50%', display: 'grid', placeItems: 'center', font: `700 12px ${this.B.ui.fontFamily}`, background: s.open ? PINK : 'rgba(255,255,255,0.12)', color: '#fff' });
      const nm = document.createElement('span');
      Object.assign(nm.style, { flex: '1', display: 'flex', flexDirection: 'column', lineHeight: '1.25' });
      const n1 = document.createElement('span');
      n1.textContent = s.name;
      n1.style.font = `700 13px ${this.B.ui.fontFamily}`;
      const n2 = document.createElement('span');
      n2.textContent = s.open ? (s.cleared ? 'クリア済み' : '') : s === nextLocked ? s.why : '';
      Object.assign(n2.style, { font: `500 12px ${this.B.ui.fontFamily}`, whiteSpace: 'normal', color: s.open ? (s.cleared ? GOLD : 'rgba(255,220,238,0.75)') : 'rgba(255,220,238,0.55)' });
      nm.append(n1);
      if (n2.textContent) nm.append(n2);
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
    b.className = 'rich-btn';
    b.textContent = label;
    if (title) b.title = title;
    b.disabled = disabled;
    Object.assign(b.style, {
      position: 'relative', cursor: disabled ? 'default' : 'pointer', color: '#ffe9f4', borderRadius: '9px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
      font: `600 ${small ? 12 : 12.5}px ${this.B.ui.fontFamily}`, padding: primary ? '8px 10px' : small ? '3px 8px' : '6px 8px', textAlign: 'left',
      border: `1px solid ${primary ? PINK : color ? `${color}99` : '#7b4f74'}`, opacity: disabled ? '0.45' : '1',
      background: primary ? '#b8326f' : '#331b3b'
    });
    if (primary) Object.assign(b.style, { textAlign: 'center', font: `700 14px ${this.B.ui.fontFamily}` });
    if (badge) {
      const d = document.createElement('span');
      d.textContent = badge;
      Object.assign(d.style, {
        position: 'absolute', right: '4px', top: '50%', transform: 'translateY(-50%)', minWidth: '16px', height: '16px', padding: '0 4px', boxSizing: 'border-box',
        borderRadius: '8px', background: PINK, color: '#fff', font: `700 10px ${this.B.ui.fontFamily}`, display: 'grid', placeItems: 'center'
      });
      b.style.paddingRight = '24px';
      b.append(d);
    }
    b.addEventListener('click', (ev) => { ev.stopPropagation(); b.blur(); if (!disabled) onClick(b); });
    return b;
  }
}

/** ステージの一覧（出撃の小窓）。unlocked(id)・cleared(id) は src/app から */
export function dockStages(unlocked, cleared) {
  return STAGES.filter((s) => !s.planned).map((s) => {
    const need = s.unlockAfter ? STAGES.find((x) => x.id === s.unlockAfter) : null;
    const open = unlocked(s.id);
    return { id: s.id, no: s.no, name: s.name, open, cleared: cleared(s.id), why: open ? '' : `${need ? stageLabel(need) : 'ステージ?'}「${need?.name ?? ''}」をクリアすると開く` };
  });
}
