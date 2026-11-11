// File: src/ui/detourView.js
// 寄り道を選ぶ画面：階段を降りるとき、部屋を 1 つ選んで次の階へ。クリックか数字キー 1〜4
import { DETOURS_BY_ID } from '../data/detours.js';

function el(tag, text = '', style = {}) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  Object.assign(node.style, style);
  return node;
}

/**
 * @param {{ B: object, options: string[], floor: number, onChoose: (id: string) => void }} o
 */
export function openDetourView({ B, options, floor, onChoose }) {
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '940', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: '#fff',
    background: 'radial-gradient(ellipse at center, rgba(60, 24, 70, 0.84), rgba(8, 4, 14, 0.94))'
  });
  const panel = el('div', '', { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', padding: '20px', maxWidth: '1100px' });
  root.append(panel);
  panel.append(
    el('div', `☾ 寄り道 ☾`, { fontSize: '30px', fontWeight: 'bold', color: '#ffd6ec', textShadow: '0 0 16px rgba(255,111,181,.6)' }),
    el('div', `${floor} 階へ降りる前に、どの部屋に寄る？`, { fontSize: '15px', color: '#ffe3f2' })
  );
  const row = el('div', '', { display: 'grid', gridTemplateColumns: `repeat(${options.length}, minmax(200px, 250px))`, gap: '14px' });
  panel.append(row);
  let done = false;
  const finish = (id) => {
    if (done) return;
    done = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    onChoose(id);
  };
  options.forEach((id, i) => {
    const d = DETOURS_BY_ID[id];
    const card = el('button', '', {
      display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'center', textAlign: 'center', padding: '18px 14px',
      borderRadius: '16px', cursor: 'pointer', font: 'inherit', color: '#fff', minHeight: '220px',
      background: `linear-gradient(160deg, ${d.color}33, rgba(24,10,32,.95))`, border: `2px solid ${d.color}`, boxShadow: `0 0 18px ${d.color}55`
    });
    card.type = 'button';
    card.append(
      el('div', `${i + 1}`, { fontSize: '12px', color: '#cbbbd0' }),
      el('div', d.icon, { fontSize: '40px', color: d.color }),
      el('div', d.name, { fontSize: '20px', fontWeight: 'bold', color: d.color }),
      el('div', d.desc, { fontSize: '14px', color: '#ffe3f2', lineHeight: '1.5' })
    );
    if (d.risk) card.append(el('div', `⚠ ${d.risk}`, { fontSize: '13px', color: '#ff9fc8', lineHeight: '1.5' }));
    card.addEventListener('mouseenter', () => { card.style.transform = 'translateY(-4px)'; });
    card.addEventListener('mouseleave', () => { card.style.transform = ''; });
    card.addEventListener('click', () => finish(id));
    row.append(card);
  });
  const onKey = (ev) => {
    const n = Number(ev.key);
    if (Number.isInteger(n) && n >= 1 && n <= options.length) finish(options[n - 1]);
    else return;
    ev.preventDefault();
    ev.stopPropagation();
  };
  window.addEventListener('keydown', onKey, true);
  document.body.append(root);
  return { root };
}
