// File: src/ui/guideView.js
// 「遊び方」の画面（2026-12-28。前の案内猫の Q&A を作り直し）：左の話題を選ぶと、右に答え。本文は data/guide.js
//   拠点の用事の「遊び方」・ポーズの「遊び方」から。冒険の途中でも開ける（src/app/menus.js の openGuide）。↑↓ で話題・Esc で閉じる
import { GUIDE_GROUPS, guideTopics } from '../data/guide.js';
import { PINK, UI, el, closeButton, fitPanel, keepUnits, uiScaleOf } from './uiKit.js';

/** 「見出し：説明」の行は、見出しを太く */
function answerLine(text) {
  const line = keepUnits(text);
  const p = el('p', '', { margin: '0 0 12px', wordBreak: 'auto-phrase' });
  const m = /^([^：。（「]{1,10})：(.+)$/.exec(line);
  if (m) p.append(el('b', m[1], { color: '#ffd6ec', marginRight: '10px' }), document.createTextNode(m[2]));
  else p.textContent = line;
  return p;
}

/**
 * @param {{ B: object, save: object, topic?: string|null, onClose: () => void }} o topic：はじめに開く話題（data/guide.js の id）
 */
export function openGuideView({ B, save = null, topic = null, onClose }) {
  const topics = guideTopics(B);
  let cur = topics.some((t) => t.id === topic) ? topic : topics[0].id;
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '940', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: UI.text,
    background: 'rgba(8, 5, 12, 0.72)'
  });
  root.dataset.ui = 'guide';
  const panel = el('div', '', {
    display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px 20px', boxSizing: 'border-box',
    borderRadius: '18px', background: 'rgba(28,16,36,.97)', border: `1px solid ${UI.panelLine}`
  });
  root.append(panel);
  fitPanel(panel, { scale: uiScaleOf(save), w: 900, h: 560 });
  const head = el('div', '', { display: 'flex', alignItems: 'center', gap: '12px' });
  head.append(el('div', '遊び方', { fontSize: '22px', fontWeight: 'bold', color: '#ffd6ec', flex: '1' }), closeButton(() => finish()));
  const cols = el('div', '', { display: 'grid', gridTemplateColumns: '236px 1fr', gap: '16px', flex: '1', minHeight: '0' });
  const list = el('div', '', { display: 'flex', flexDirection: 'column', gap: '2px', overflowY: 'auto', paddingRight: '6px', minHeight: '0' });
  const answer = el('div', '', {
    overflowY: 'auto', padding: '16px 20px', borderRadius: '14px', background: 'rgba(255,255,255,.05)', fontSize: '16px', lineHeight: '1.8', minHeight: '0'
  });
  cols.append(list, answer);
  panel.append(head, cols);

  const btns = new Map();
  for (const [group, name] of GUIDE_GROUPS) {
    list.append(el('div', name, { fontSize: '12px', color: UI.sub, margin: list.childElementCount ? '8px 0 2px' : '0 0 2px', paddingLeft: '10px' }));
    for (const t of topics.filter((x) => x.group === group)) {
      const b = el('button', t.q, {
        textAlign: 'left', padding: '5px 10px', borderRadius: '9px', cursor: 'pointer', font: 'inherit', fontSize: '14px', fontWeight: 'bold', flex: '0 0 auto',
        color: UI.text, background: 'transparent', border: 'none'
      });
      b.type = 'button';
      b.className = 'rich-pick';
      b.addEventListener('click', () => { b.blur(); show(t.id); });
      list.append(b);
      btns.set(t.id, b);
    }
  }

  function show(id) {
    cur = id;
    const t = topics.find((x) => x.id === id);
    for (const [k, b] of btns) b.style.background = k === id ? `${PINK}55` : 'transparent';
    answer.replaceChildren(el('div', t.q, { fontSize: '19px', fontWeight: 'bold', color: UI.head, marginBottom: '10px' }), ...t.a.map(answerLine));
    answer.scrollTop = 0;
    btns.get(id).scrollIntoView({ block: 'nearest' });
  }

  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    onClose?.();
  };
  const onKey = (ev) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[ev.code];
    if (ev.code !== 'Escape' && !step) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (!step) { finish(); return; }
    const order = [...btns.keys()];
    show(order[(order.indexOf(cur) + step + order.length) % order.length]);
  };
  root.addEventListener('pointerdown', (ev) => { if (ev.target === root) finish(); });
  window.addEventListener('keydown', onKey, true);
  document.body.append(root);
  show(cur);
  return { root, close: finish };
}
