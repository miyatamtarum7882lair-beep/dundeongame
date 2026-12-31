// File: src/ui/campBoardView.js
// 旅の掲示板（2026-12-11 拠点の改修。dungeon/baseMap.js の board）：次の冒険の前に、拠点で見ておくことを 1 枚にまとめる。
//   左：いまできること（勇者のウェブ・補充 など。できることだけ）と、ステージ
//   右：仲間 3 人（いる子：同行・穢れ／さらわれて戻らなかった子は、いない）
//   見るだけ（ここでは何も変えない）。それぞれの用事は、右の「拠点の用事」から、すぐに開ける
import { COMPANIONS, COMPANION_IDS, kegareStage } from '../data/companions.js';
import { STAGES, stageUnlocked, finalGate } from '../data/stages.js';
import { baseTodo } from '../battle/baseTodo.js';
import { el, closeButton, fitPanel, uiScaleOf } from './uiKit.js';

const PANEL = { background: 'rgba(48,28,26,.97)', border: '1px solid #c99a5a88', borderRadius: '16px', padding: '14px 18px 18px' };

function paper(title, color = '#fff4e0') {
  const p = el('div', '', {
    background: color, color: '#3a2618', borderRadius: '4px', padding: '10px 12px 12px', position: 'relative',
    boxShadow: '0 3px 8px rgba(0,0,0,.35)', display: 'flex', flexDirection: 'column', gap: '6px'
  });
  p.append(el('div', '', { position: 'absolute', top: '-5px', left: '50%', width: '10px', height: '10px', marginLeft: '-5px', borderRadius: '50%', background: '#d84a4a', boxShadow: '0 1px 2px rgba(0,0,0,.5)' }));
  const h = el('div', '', { display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 'bold', fontSize: '16px', marginBottom: '2px' });
  h.append(el('span', title));
  p.append(h);
  return p;
}
function row(text, sub = '', { on = false, color = '#3a2618' } = {}) {
  const t = el('div', '', { color, fontSize: '14px', lineHeight: '1.5' });
  t.append(el('div', text, { fontWeight: on ? 'bold' : 'normal' }));
  if (sub) t.append(el('div', sub, { fontSize: '12.5px', color: '#6a4c3c' }));
  return t;
}
function meter(v, max, col) {
  const w = el('div', '', { height: '6px', borderRadius: '3px', background: 'rgba(58,38,24,.18)', overflow: 'hidden', marginTop: '2px' });
  w.append(el('div', '', { width: `${Math.max(0, Math.min(100, (v / Math.max(1, max)) * 100))}%`, height: '100%', background: col }));
  return w;
}

/**
 * @param {{ B, save, playSE?, onClose? }} o
 */
export function openCampBoard({ B, save, playSE = () => {}, onClose = null }) {
  const p = save.persistent;
  const todo = baseTodo(p, B);
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '940', fontFamily: B.ui.fontFamily, color: '#fff', overflow: 'auto',
    background: 'radial-gradient(ellipse at center, rgba(40, 20, 30, 0.86), rgba(8, 5, 10, 0.96))', backdropFilter: 'blur(5px)',
    display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '4vh 2vw', boxSizing: 'border-box'
  });
  const board = el('div', '', { ...PANEL, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: '12px' });
  const head = el('div', '', { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' });
  head.append(el('div', '旅の掲示板', { fontSize: '22px', fontWeight: 'bold', color: '#ffe3c0' }), closeButton(() => finish()));
  board.append(head);
  const cols = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '18px' });
  const left = el('div', '', { display: 'flex', flexDirection: 'column', gap: '18px' });
  const right = el('div', '', { display: 'flex', flexDirection: 'column', gap: '18px' });
  cols.append(left, right);
  board.append(cols);
  root.append(board);
  fitPanel(board, { scale: uiScaleOf(save), w: 1060, h: 0 });

  // ---- いまできること ----
  const now = paper('いまできること', '#fff4e0');
  const can = [];
  if (todo.level) can.push(row('ちからもどし薬で、吸われた力を戻せる', todo.web ? `ウェブ ${todo.web} 個` : '', { on: true }));
  if (todo.supply.length) can.push(row(`補充の箱：${todo.supply.map((x) => `${x.name} ${x.now} → ${x.target}`).join('、')}`, '', { on: true }));
  if (todo.chat) can.push(row(`${COMPANIONS[todo.chat.speaker].name}と${COMPANIONS[todo.chat.listener].name}が、ひそひそ話している`, 'どちらかに話しかけると、立ち聞きしてしまう', { on: true }));
  if (!can.length) can.push(row('支度は、もう済んでいる'));
  now.append(...can);
  left.append(now);

  // ---- ステージ ----
  const sp = paper('夢の門', '#f0f6ff');
  for (const s of STAGES) {
    const open = stageUnlocked(p, s.id) && !s.planned;
    const n = p.stageClears?.[s.id] ?? 0;
    const G = open ? null : finalGate(p);
    const r = el('div', '', { display: 'grid', gridTemplateColumns: '1fr auto', gap: '10px', fontSize: '14px', lineHeight: '1.6', color: open ? '#3a2618' : '#8a7a86' });
    r.append(el('div', s.name, { fontWeight: open && !n ? 'bold' : 'normal' }), el('div', open ? (n ? `${n} 回抜けた` : 'まだ抜けていない') : G.lines.join('\n'), { whiteSpace: 'pre-line', color: open ? '#6a4c3c' : '#b8326f' }));
    sp.append(r);
  }
  left.append(sp);

  // ---- 仲間 ----
  const pc = paper('仲間', '#fff4e0');
  for (const id of COMPANION_IDS) {
    const C = COMPANIONS[id];
    const st = p.companions?.[id] ?? {};
    if (!st.lost) {
      const kg = st.kegare ?? 0;
      const ks = kegareStage(kg);
      const r = row(`${C.name}${st.join ? '　次の冒険に同行する' : ''}`, `穢れ ${Math.round(kg)}（${ks.label}）${kg >= 50 ? '……あの子たちの甘い匂いに、揺れている' : ''}`, { on: Boolean(st.join) });
      r.append(meter(kg, 100, ks.color));
      pc.append(r);
      continue;
    }
    pc.append(row(`${C.name}は、いない`, '夢の奥に、連れ去られたまま', { color: '#8a7a86' }));
  }
  right.append(pc);

  document.body.append(root);
  playSE('heartPop');
  const onKey = (ev) => { if (ev.code === 'Escape') { ev.preventDefault(); ev.stopPropagation(); finish(); } };
  window.addEventListener('keydown', onKey, true);
  root.addEventListener('click', (ev) => { if (ev.target === root) finish(); });
  let done = false;
  function finish() {
    if (done) return;
    done = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    onClose?.();
  }
  return { close: finish };
}
