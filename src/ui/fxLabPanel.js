// File: src/ui/fxLabPanel.js
// 技の回想の操作盤（2026-12-18。手続きは battle/fxLab.js）：回想の最中だけ、画面の右に出る。
//   上：技の種類（金的・もみほぐし・おたま肥大魔法・注射・触手・ゲージ吸い・カリカリ・指わっか・札・道具と魔法・搾り取り・ウェブ・吐息とキス・丸呑み・技 ぜんぶ）→ 見せる子 → 出し方のボタン
//   下：状態異常の管理（いまかかっているものの一覧と ×・一時状態を付ける・ぜんぶ外す・濃さ／我慢を戻す）
//   ゲーム画面の論理座標（1280×720）で置き、画面の拡大率に合わせて縮める（ui/baseDock.js と同じ）。「▸」で畳める
import { FX_LAB_KINDS, fxLabKind, fxLabGirl, fxLabRun, fxLabStates, fxLabRemove, fxLabAddStatus, fxLabClearAll, FX_LAB_STATUSES, fxLabSetFall } from '../battle/fxLab.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';

const PINK = '#ff4fa3';
export const FX_LAB_W = 282;
const TOP = 96;

export class FxLabPanel {
  /**
   * @param {object} o
   * @param {HTMLElement} o.container  ゲーム画面の入れ物
   * @param {object} o.B
   * @param {object} o.combat
   * @param {object} o.exploration
   * @param {() => void} o.onEnd  回想を終える
   * @param {(id: string) => void} o.playSE
   * @param {(text: string) => void} o.note  ひとことログ
   */
  constructor({ container, B, combat, exploration, onEnd, playSE = () => {}, note = () => {} }) {
    Object.assign(this, { container, B, combat, exp: exploration, onEnd, playSE, note });
    const { logicalWidth: lw, logicalHeight: lh } = B.render;
    this.root = document.createElement('div');
    this.root.dataset.ui = 'fxLab';
    Object.assign(this.root.style, {
      position: 'absolute', left: '0', top: '0', width: `${lw}px`, height: `${lh}px`, display: 'none',
      transformOrigin: '0 0', pointerEvents: 'none', zIndex: '7', fontFamily: B.ui.fontFamily
    });
    this.panel = document.createElement('div');
    Object.assign(this.panel.style, {
      position: 'absolute', top: `${TOP}px`, right: '10px', width: `${FX_LAB_W}px`, maxHeight: `${lh - TOP - 196}px`, overflowY: 'auto', pointerEvents: 'auto',
      boxSizing: 'border-box', padding: '8px 9px 9px', borderRadius: '14px', fontSize: '12px',
      background: 'linear-gradient(180deg, rgba(40,12,42,0.88), rgba(22,8,26,0.88))',
      border: '1px solid rgba(255,140,200,0.42)', boxShadow: '0 6px 20px rgba(0,0,0,.5), inset 0 0 18px rgba(255,79,163,0.08)', color: '#ffe9f4'
    });
    for (const t of ['pointerdown', 'wheel', 'contextmenu']) this.panel.addEventListener(t, (ev) => ev.stopPropagation());
    this.panel.addEventListener('keydown', (ev) => { if (ev.target.matches?.('input, select')) ev.stopPropagation(); });   // 数を打っているあいだだけ、歩かない（ボタンを押したあとは、そのまま歩ける）
    this.root.append(this.panel);
    container.append(this.root);
    this.active = false;
    this.folded = false;
    this.kind = 'kick';
    this.girlOf = Object.fromEntries(FX_LAB_KINDS.map((k) => [k.id, k.girls[0]]));
    this.lab = {};
    this.statusPick = FX_LAB_STATUSES[0]?.id;
    this.statusTurns = 5;
    this.sig = '';
    this.stateSig = '';
    this.fit();
  }

  fit() {
    const w = this.container.clientWidth || this.B.render.logicalWidth;
    this.root.style.transform = `scale(${w / this.B.render.logicalWidth})`;
  }

  /** 回想を始めた：kind の技から */
  start(kind = 'kick') {
    this.active = true;
    this.kind = fxLabKind(kind).id;
    this.lab = {};
    this.sig = '';
    this.placeGirl();
  }

  stop() {
    this.active = false;
    this.root.style.display = 'none';
  }

  /** 見せる子を、主人公のとなりに */
  placeGirl() {
    return fxLabGirl(this.exp, this.girlOf[this.kind]);
  }

  /** 毎フレーム：見せる・隠す。状態の一覧は、変わったときだけ作り直す */
  update(visible) {
    const show = this.active && visible;
    const want = show ? 'block' : 'none';
    if (this.root.style.display !== want) this.root.style.display = want;
    if (!show) return;
    const sig = JSON.stringify([this.folded, this.kind, this.girlOf[this.kind]]);
    if (sig !== this.sig) { this.sig = sig; this.build(); }
    const rows = fxLabStates(this.combat);
    const ss = JSON.stringify(rows.map((r) => [r.id, r.label, r.detail]));
    if (ss !== this.stateSig && this.stateBox) { this.stateSig = ss; this.buildStates(rows); }
  }

  btn(label, fn, { primary = false, color = null, title = '', small = false } = {}) {
    const b = document.createElement('button');
    b.textContent = label;
    if (title) b.title = title;
    Object.assign(b.style, {
      font: 'inherit', fontSize: small ? '11px' : '12px', cursor: 'pointer', borderRadius: '9px', padding: small ? '2px 7px' : '5px 8px', margin: '2px',
      color: primary ? '#fff' : '#ffe3f2', border: `1px solid ${color ?? 'rgba(255,140,200,0.5)'}`,
      background: primary ? 'linear-gradient(180deg, #ff6fb5, #c0307a)' : 'rgba(255,79,163,0.12)'
    });
    b.addEventListener('click', (ev) => { ev.stopPropagation(); b.blur(); fn(); });
    return b;
  }

  sec(title) {
    const h = document.createElement('div');
    h.textContent = title;
    Object.assign(h.style, { color: PINK, fontWeight: 'bold', margin: '8px 0 3px', borderBottom: '1px solid rgba(255,140,200,0.25)', paddingBottom: '2px' });
    this.panel.append(h);
    return h;
  }

  say(text) {
    if (!text) return;
    this.note(text);
    if (this.msg) this.msg.textContent = text;
  }

  build() {
    const P = this.panel;
    P.replaceChildren();
    this.stateBox = null;
    this.stateSig = '';
    const head = document.createElement('div');
    Object.assign(head.style, { display: 'flex', alignItems: 'center', gap: '6px' });
    const title = document.createElement('div');
    title.textContent = '✦ 技の回想';
    Object.assign(title.style, { flex: '1', fontWeight: 'bold', fontSize: '14px', color: '#ffd6ec' });
    head.append(title, this.btn('終える', () => this.onEnd(), { small: true, primary: true, title: '回想を終える（始める前の状態に戻る）' }), this.btn(this.folded ? '◂' : '▸', () => { this.folded = !this.folded; this.playSE('uiTab'); }, { small: true, title: this.folded ? '開く' : '畳む' }));
    P.append(head);
    if (this.folded) return;
    // ---- 技 ----
    const tabs = document.createElement('div');
    Object.assign(tabs.style, { display: 'flex', flexWrap: 'wrap', margin: '4px 0' });
    for (const k of FX_LAB_KINDS) {
      const b = this.btn(k.tab ?? k.name, () => { this.kind = k.id; this.playSE('uiTab'); this.placeGirl(); }, { primary: k.id === this.kind, small: true });
      if (!k.girls.length) b.disabled = true;
      tabs.append(b);
    }
    P.append(tabs);
    const K = fxLabKind(this.kind);
    const girlRow = document.createElement('div');
    Object.assign(girlRow.style, { display: 'flex', alignItems: 'center', gap: '6px', margin: '3px 0' });
    const gl = document.createElement('span');
    gl.textContent = '見せる子';
    const sel = document.createElement('select');
    Object.assign(sel.style, { flex: '1', font: 'inherit', fontSize: '12px', padding: '3px', borderRadius: '6px', background: '#2a1030', color: '#ffe9f4', border: '1px solid rgba(255,140,200,0.4)' });
    for (const id of K.girls) {
      const o = document.createElement('option');
      o.value = id;
      o.textContent = ENEMIES_BY_ID[id]?.name ?? id;
      sel.append(o);
    }
    sel.value = this.girlOf[this.kind];
    sel.addEventListener('change', () => { sel.blur(); this.girlOf[this.kind] = sel.value; this.lab = {}; this.placeGirl(); this.playSE('uiTab'); });
    girlRow.append(gl, sel);
    P.append(girlRow);
    const acts = document.createElement('div');
    Object.assign(acts.style, { display: 'flex', flexWrap: 'wrap' });
    for (const a of K.actions(this.girlOf[this.kind])) {
      acts.append(this.btn(a.label, () => {
        const girl = this.placeGirl();
        this.say(fxLabRun(this.combat, girl, a.id, this.lab));
      }, { title: a.hint ?? '' }));
    }
    P.append(acts);
    const note = document.createElement('div');
    note.textContent = K.note;
    Object.assign(note.style, { color: '#cbbbd0', fontSize: '11px', margin: '3px 2px' });
    P.append(note);
    this.msg = document.createElement('div');
    Object.assign(this.msg.style, { color: '#ffb3dd', minHeight: '1.3em', margin: '2px' });
    P.append(this.msg);

    // ---- 状態異常 ----
    this.sec('状態異常の管理');
    this.stateBox = document.createElement('div');
    Object.assign(this.stateBox.style, { maxHeight: '104px', overflowY: 'auto' });   // 右下の攻撃力・状態の欄の演出に、かぶらないように（多いときは中で送る）
    P.append(this.stateBox);
    const add = document.createElement('div');
    Object.assign(add.style, { display: 'flex', alignItems: 'center', gap: '4px', marginTop: '5px' });
    const ss = document.createElement('select');
    Object.assign(ss.style, { flex: '1', font: 'inherit', fontSize: '12px', padding: '3px', borderRadius: '6px', background: '#2a1030', color: '#ffe9f4', border: '1px solid rgba(255,140,200,0.4)' });
    for (const s of FX_LAB_STATUSES) {
      const o = document.createElement('option');
      o.value = s.id;
      o.textContent = s.name;
      ss.append(o);
    }
    ss.value = this.statusPick;
    ss.addEventListener('change', () => { ss.blur(); this.statusPick = ss.value; });
    const tn = document.createElement('input');
    tn.type = 'number';
    tn.min = '1';
    tn.max = '99';
    tn.value = String(this.statusTurns);
    Object.assign(tn.style, { width: '42px', font: 'inherit', fontSize: '12px', padding: '3px', borderRadius: '6px', background: '#2a1030', color: '#ffe9f4', border: '1px solid rgba(255,140,200,0.4)' });
    tn.addEventListener('change', () => { this.statusTurns = Math.max(1, Math.min(99, Math.round(Number(tn.value) || 1))); tn.value = String(this.statusTurns); });
    const tl = document.createElement('span');
    tl.textContent = 'T';
    add.append(ss, tn, tl, this.btn('付ける', () => this.say(fxLabAddStatus(this.combat, this.statusPick, this.statusTurns, this.placeGirl())), { small: true }));
    P.append(add);
    const ops = document.createElement('div');
    Object.assign(ops.style, { display: 'flex', flexWrap: 'wrap', marginTop: '4px' });
    ops.append(
      this.btn('ぜんぶ外す', () => { this.playSE('uiTab'); this.say(fxLabClearAll(this.combat)); }, { small: true }),
      this.btn('濃さを 0 に', () => { this.combat.save.currentRun.expDensity = 0; this.combat.emit('expDensity', { gain: 0, total: 0, before: 0 }); this.say('濃さを 0 に戻した'); }, { small: true }),
      this.btn('我慢を満タンに', () => { const hs = this.combat.save.currentRun.hero; hs.mp = hs.maxMp; this.say('我慢を満タンにした'); }, { small: true }),
      this.btn('堕ち度を 0 に', () => this.say(fxLabSetFall(this.combat, 0)), { small: true }),
      this.btn('堕ち度をいっぱいに', () => this.say(fxLabSetFall(this.combat, 5)), { small: true })
    );
    P.append(ops);
  }

  buildStates(rows) {
    const box = this.stateBox;
    box.replaceChildren();
    if (!rows.length) {
      const d = document.createElement('div');
      d.textContent = 'なにもかかっていない';
      Object.assign(d.style, { color: '#cbbbd0', margin: '2px' });
      box.append(d);
      return;
    }
    for (const r of rows) {
      const line = document.createElement('div');
      Object.assign(line.style, { display: 'flex', alignItems: 'center', gap: '5px', margin: '1px 0' });
      const g = document.createElement('span');
      g.textContent = r.group;
      Object.assign(g.style, { fontSize: '10px', color: '#cbbbd0', width: '30px' });
      const n = document.createElement('span');
      n.textContent = r.label;
      Object.assign(n.style, { color: r.color ?? '#ffd6ec', fontWeight: 'bold', flex: '1', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
      const d = document.createElement('span');
      d.textContent = r.detail;
      Object.assign(d.style, { color: '#e8d6e8', fontSize: '11px' });
      line.append(g, n, d, this.btn('×', () => { this.playSE('uiTab'); this.say(fxLabRemove(this.combat, r.id)); }, { small: true, title: '外す' }));
      box.append(line);
    }
  }
}
