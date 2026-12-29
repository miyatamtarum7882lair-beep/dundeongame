// File: src/ui/offerCards.js
// 冒険の途中で「1 つ選ぶ」画面の、共通のカード（2026-12-27）：スキル・レリック・レアスキル・次の階・しつけ・おねだり
//   前は、画面ごとに小さいカード（文字 12〜14px）を手で組んでいて、カーソルを合わせても、4px 浮くだけだった。
//   ・大きさ：設定の「文字の大きさ」に従う。長さはぜんぶ --u（1px ぶん）の倍。入りきらないときは、--u を縮める（fit）
//   ・合わせたカード：大きくなって、ふちが太く明るく、下の帯に「これを選ぶ」。ほかのカードは暗くなる（ほかの物の位置は動かさない）
//   ・選び方：クリック・数字キー・← →（A・D）で合わせて Enter。「選ばない」は 0
//   画面そのもの（何を並べて、選んだら何をするか）は、呼ぶ側が持つ
import { el } from './uiKit.js';
import { statBars } from './statBars.js';

const GUARD_MS = 280;   // 出た直後のクリックは数えない（戦っていた手が、そのまま選んでしまわないように）

const CSS = `
.oc-root { position: fixed; inset: 0; display: grid; place-items: center; color: #fff0f7; overflow: hidden; }
.oc-panel { display: flex; flex-direction: column; align-items: center; gap: calc(var(--u) * 14); max-width: calc(100vw - 24px); }
.oc-title { font-size: calc(var(--u) * 28); font-weight: 800; line-height: 1.25; text-align: center; color: var(--c-title); text-shadow: 0 2px 0 rgba(0,0,0,.55); }
.oc-sub { font-size: calc(var(--u) * 15); line-height: 1.5; text-align: center; color: #ffe3f2; }
.oc-row { display: grid; justify-content: center; gap: calc(var(--u) * 16); padding: calc(var(--u) * 8) 0; }
@keyframes ocIn { from { opacity: 0; translate: 0 24px; } to { opacity: 1; translate: 0 0; } }

.oc-card { position: relative; display: flex; flex-direction: column; box-sizing: border-box; padding: 0; margin: 0; cursor: pointer; text-align: left; font: inherit; color: inherit;
  min-height: calc(var(--u) * 300); border-radius: calc(var(--u) * 16); overflow: hidden; background: #22142e; border: calc(var(--u) * 2) solid color-mix(in srgb, var(--c) 62%, #22142e);
  animation: ocIn .28s ease-out backwards; transition: scale .13s ease-out, border-color .13s, background-color .13s, opacity .13s, box-shadow .13s; }
.oc-face { position: relative; display: grid; place-items: center; padding: calc(var(--u) * 16) 0 calc(var(--u) * 10); background: color-mix(in srgb, var(--c) 20%, #22142e); transition: background-color .13s; }
.oc-icon { display: grid; place-items: center; width: calc(var(--u) * 78); height: calc(var(--u) * 78); border-radius: 50%; font-size: calc(var(--u) * 42); line-height: 1; font-weight: bold;
  color: var(--c); background: #160c20; border: calc(var(--u) * 3) solid var(--c); transition: scale .13s ease-out; }
.oc-key { position: absolute; left: calc(var(--u) * 10); top: calc(var(--u) * 10); min-width: calc(var(--u) * 26); height: calc(var(--u) * 26); box-sizing: border-box; display: grid; place-items: center;
  border-radius: calc(var(--u) * 7); font-size: calc(var(--u) * 15); font-weight: 800; color: #fff0f7; background: rgba(0,0,0,.5); }
.oc-tag { position: absolute; right: calc(var(--u) * 10); top: calc(var(--u) * 12); padding: calc(var(--u) * 3) calc(var(--u) * 8); border-radius: calc(var(--u) * 7); font-size: calc(var(--u) * 12); font-weight: bold; color: #1a0d22; background: var(--c); }
.oc-body { display: flex; flex-direction: column; flex: 1; gap: calc(var(--u) * 8); padding: calc(var(--u) * 12) calc(var(--u) * 16) calc(var(--u) * 14); }
.oc-name { font-size: calc(var(--u) * 23); font-weight: 800; line-height: 1.25; text-align: center; }
.oc-text, .oc-warn, .oc-note { word-break: auto-phrase; }   /* 語の途中で折り返さない */
.oc-text { font-size: calc(var(--u) * 16); line-height: 1.55; color: #ffeedd; }
.oc-note { font-size: calc(var(--u) * 14); line-height: 1.5; color: #d9c6e0; margin-top: auto; text-align: center; }
.oc-warn { font-size: calc(var(--u) * 15); line-height: 1.5; font-weight: bold; color: #ff9fc8; }
.oc-pips { display: flex; justify-content: center; align-items: center; gap: calc(var(--u) * 5); font-size: calc(var(--u) * 15); font-weight: bold; color: #ffd6ec; }
.oc-pip { width: calc(var(--u) * 13); height: calc(var(--u) * 13); box-sizing: border-box; border-radius: 50%; border: calc(var(--u) * 2) solid color-mix(in srgb, var(--c) 60%, #22142e); }
.oc-pip.has { background: var(--c); border-color: var(--c); }
.oc-pip.next { background: #fff; border-color: var(--c); }
.oc-diff { display: grid; grid-template-columns: 1fr auto; gap: calc(var(--u) * 3) calc(var(--u) * 10); padding: calc(var(--u) * 8) calc(var(--u) * 10); border-radius: calc(var(--u) * 9); background: rgba(0,0,0,.28); font-size: calc(var(--u) * 15); line-height: 1.4; color: #ffe3f2; }
.oc-diff b { color: #fff; text-align: right; }
.oc-diff .new { color: #ffe066; }
.oc-bars { padding: calc(var(--u) * 8) calc(var(--u) * 10); border-radius: calc(var(--u) * 9); background: rgba(0,0,0,.28); }
.oc-pick { padding: calc(var(--u) * 9) 0; text-align: center; font-size: calc(var(--u) * 16); font-weight: 800; color: color-mix(in srgb, var(--c) 70%, #fff); background: rgba(0,0,0,.3); transition: background-color .13s, color .13s; }

/* 合わせたカード */
.oc-card.on { scale: 1.045; z-index: 2; border-color: #fff; background: #35203f; box-shadow: 0 0 0 calc(var(--u) * 4) var(--c), 0 18px 40px rgba(0,0,0,.6); }
.oc-card.on .oc-face { background: color-mix(in srgb, var(--c) 42%, #22142e); }
.oc-card.on .oc-icon { scale: 1.12; }
.oc-card.on .oc-pick { color: #1a0d22; background: var(--c); }
.oc-row.picking .oc-card:not(.on) { opacity: .5; }
.oc-card:hover, .oc-skip:hover { filter: none; }   /* ほかの画面のボタンの、合わせたときの明るさは使わない */
.oc-card:focus-visible, .oc-skip:focus-visible { outline: none; }
.oc-card:active { scale: 1.02; }

.oc-skip { padding: calc(var(--u) * 9) calc(var(--u) * 28); border-radius: calc(var(--u) * 11); cursor: pointer; font: inherit; font-size: calc(var(--u) * 16); font-weight: bold; color: #ead9ec; background: #2b1d36; border: calc(var(--u) * 2) solid #6d5a78; }
.oc-skip.on { color: #1a0d22; background: #f3e6f5; border-color: #fff; }
`;

let installed = false;
function installCss() {
  if (installed) return;
  installed = true;
  const s = document.createElement('style');
  s.id = 'offer-cards';
  s.textContent = CSS;
  document.head.append(s);
}

const div = (cls, text = '') => { const n = el('div', text); n.className = cls; return n; };

/** レベルの丸（●●○）：n＝いま・next＝選ぶとなる段・max */
function pips({ n = 0, next = n, max, label = '' }) {
  const box = div('oc-pips');
  if (label) box.append(el('span', label));
  for (let i = 1; i <= max; i++) { const p = div('oc-pip'); if (i <= n) p.classList.add('has'); else if (i <= next) p.classList.add('next'); box.append(p); }
  return box;
}

/** 変わるものの表：[{ label, before, after, unlock }] */
function diffTable(rows) {
  const box = div('oc-diff');
  for (const d of rows) {
    const v = el('b', `${d.before} → ${d.after}`);
    const k = el('span', d.unlock ? `${d.label}（新しく付く）` : d.label);
    if (d.unlock) { v.className = 'new'; k.className = 'new'; }
    box.append(k, v);
  }
  return box;
}

/**
 * @typedef {object} OfferCard
 * @property {string} icon
 * @property {string} name
 * @property {string} color  ふち・印・帯の色
 * @property {*} value       選んだら、onPick に渡すもの
 * @property {string} [tag]  右上の札（汎用・固有技・呪い など）
 * @property {string} [text] 効き目
 * @property {{ n: number, next: number, max: number, label?: string }} [pips]
 * @property {Array<{ label: string, before: string, after: string, unlock: boolean }>} [diff]
 * @property {ReturnType<typeof import('./statBars.js').statDiffs>} [bars] 選んだときの、ステータスの変化（棒グラフ）
 * @property {string[]} [warn] 代償・危険（いつも見えるところに）
 * @property {string} [note] 下の小さい字
 */
/**
 * @param {object} o
 * @param {string} o.font
 * @param {number} o.scale  文字の大きさ（uiScaleOf(save)）
 * @param {string} o.title
 * @param {string} [o.titleColor]
 * @param {string} [o.sub]
 * @param {HTMLElement|null} [o.lead] 題と、カードのあいだに置くもの（台詞など）
 * @param {string} [o.back] 背景の色（rgb の 3 つ。画面のふちへ暗くなる）
 * @param {number} [o.zIndex]
 * @param {string} [o.pickLabel] カードの下の帯の字
 * @param {OfferCard[]} o.cards
 * @param {string|null} [o.skip]  「選ばない」のボタンの字（null なら出さない）
 * @param {boolean} [o.skipEsc]   Esc でも「選ばない」
 * @param {boolean} [o.keep]      選んだあとも、画面を残す（呼ぶ側が close する）
 * @param {(id: string) => void} [o.playSE]
 * @param {(value: any) => void} o.onPick  選ばなければ null
 * @returns {{ root: HTMLElement, panel: HTMLElement, clear: () => void, close: () => void }} clear：カードと「選ばない」だけを片づける
 */
export function openOfferCards({ font, scale = 1.2, title, titleColor = '#ffd6ec', sub = '', lead = null, back = '70, 30, 70', zIndex = 940, pickLabel = 'これを選ぶ', cards, skip = '選ばない', skipEsc = false, keep = false, playSE = null, onPick }) {
  installCss();
  const root = div('oc-root');
  root.lang = 'ja';
  Object.assign(root.style, { zIndex: String(zIndex), fontFamily: font, background: `radial-gradient(ellipse at center, rgba(${back}, .84), rgba(8, 5, 12, .95))` });
  root.style.setProperty('--c-title', titleColor);
  const panel = div('oc-panel');
  root.append(panel);
  panel.append(div('oc-title', title));
  if (sub) panel.append(div('oc-sub', sub));
  if (lead) panel.append(lead);
  const row = div('oc-row');
  panel.append(row);

  const openAt = performance.now();
  let done = false;
  let on = -1;   // 合わせているカード（cards.length なら「選ばない」）
  const nodes = [];
  const setOn = (i, sound = true) => {
    if (i === on) return;
    on = i;
    nodes.forEach((n, k) => n.classList.toggle('on', k === i));
    row.classList.toggle('picking', i >= 0 && i < cards.length);
    if (i >= 0 && sound) playSE?.('uiHover');
  };
  const teardown = () => { window.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', fit); };
  const finish = (value) => {
    if (done) return;
    done = true;
    teardown();
    if (!keep) root.remove();
    onPick(value);
  };
  /** そのカードのボタン（出た直後の、本物のクリックは数えない） */
  const wire = (n, i, value) => {
    n.type = 'button';
    n.addEventListener('pointerenter', () => setOn(i));
    n.addEventListener('pointerleave', () => { if (on === i) setOn(-1); });
    n.addEventListener('click', (ev) => { if (ev.isTrusted && performance.now() - openAt < GUARD_MS) return; finish(value); });
    nodes[i] = n;
  };

  cards.forEach((c, i) => {
    const card = el('button');
    card.className = 'oc-card';
    card.style.setProperty('--c', c.color);
    card.style.animationDelay = `${0.05 * i}s`;
    const face = div('oc-face');
    face.append(div('oc-icon', c.icon), div('oc-key', String(i + 1)));
    if (c.tag) face.append(div('oc-tag', c.tag));
    const body = div('oc-body');
    body.append(div('oc-name', c.name));
    if (c.pips) body.append(pips(c.pips));
    if (c.text) body.append(div('oc-text', c.text));
    if (c.diff?.length) body.append(diffTable(c.diff));
    for (const w of c.warn ?? []) body.append(div('oc-warn', w));
    if (c.bars?.length) { const b = div('oc-bars'); b.append(statBars(c.bars, { u: 'var(--u)', size: 15, compact: true })); body.append(b); }
    if (c.note) body.append(div('oc-note', c.note));
    card.append(face, body, div('oc-pick', pickLabel));
    wire(card, i, c.value);
    row.append(card);
  });
  let skipBtn = null;
  if (skip) {
    skipBtn = el('button', `${skip}（0）`);
    skipBtn.className = 'oc-skip';
    wire(skipBtn, cards.length, null);
    panel.append(skipBtn);
  }

  /** 文字の大きさ：設定どおりを先に試し、画面に入らなければ、入るまで縮める */
  function fit() {
    if (!root.isConnected) { teardown(); return; }
    const n = Math.max(1, cards.length);
    let u = scale;
    for (let i = 0; i < 12; i++) {
      root.style.setProperty('--u', `${u}px`);
      const w = Math.min(330 * u, (innerWidth - 56 - 16 * u * (n - 1)) / n);
      row.style.gridTemplateColumns = `repeat(${n}, ${Math.floor(w)}px)`;
      if (panel.offsetHeight <= innerHeight - 20) break;
      u *= 0.95;
    }
  }

  const MOVE = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
  const onKey = (ev) => {
    const m = /^(?:Digit|Numpad)([0-9])$/.exec(ev.code);
    const k = m ? Number(m[1]) : -1;
    if (MOVE[ev.code]) {
      const last = nodes.length - 1;
      setOn(on < 0 ? (MOVE[ev.code] > 0 ? 0 : cards.length - 1) : Math.max(0, Math.min(last, on + MOVE[ev.code])));
    } else if ((ev.code === 'Enter' || ev.code === 'Space') && on >= 0) { if (!ev.repeat) finish(cards[on]?.value ?? null); }
    else if (ev.code === 'Enter' || ev.code === 'Space') { /* 合わせていない：何もしない（ボタンの既定の動きも止める） */ }
    else if (k >= 1 && cards[k - 1]) finish(cards[k - 1].value);
    else if ((k === 0 && skip) || (ev.code === 'Escape' && skipEsc)) finish(null);
    else return;
    ev.preventDefault();
    ev.stopPropagation();
  };
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', fit);
  document.body.append(root);
  fit();
  return {
    root, panel,
    clear: () => { row.remove(); skipBtn?.remove(); },
    close: () => { teardown(); root.remove(); }
  };
}
