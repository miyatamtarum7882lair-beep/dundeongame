// File: src/ui/pickupView.js
// 床に落ちていた装備を調べる画面。「装備する／置いていく」。装備したらステータスがどう変わるかも出す
//   キー：E か Enter で装備する、Esc か 0 で置いていく
import { el } from './uiKit.js';
import { isKey, keyNote } from '../data/keys.js';

/**
 * @param {{ B: object, info: { title: string, desc: string, now: string, canBag: boolean }, rare: boolean, compare?: HTMLElement|null, onChoose: (choice: 'equip'|'bag'|'leave') => void }} o
 *   compare：装備したら、ステータスがどう変わるか（ui/heroStatus.js の compareBox）
 */
export function openPickupView({ B, info, rare, compare = null, onChoose }) {
  const color = rare ? '#ffd36b' : '#9fe3ff';
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '940', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: '#fff',
    background: 'radial-gradient(ellipse at center, rgba(40, 20, 50, 0.7), rgba(8, 5, 12, 0.9))'
  });
  const panel = el('div', '', {
    display: 'flex', flexDirection: 'column', gap: '12px', padding: '22px 26px', minWidth: '360px', maxWidth: '600px', borderRadius: '18px',
    background: 'linear-gradient(160deg, rgba(60,30,70,.95), rgba(20,10,26,.97))', border: `2px solid ${color}`, boxShadow: `0 0 26px ${color}55`
  });
  root.append(panel);
  panel.append(
    el('div', info.head ?? (rare ? '✦ 珍しい物が落ちている ✦' : '装備が落ちている'), { fontSize: '14px', color: info.cursedKnown ? '#ff4fa3' : color, fontWeight: 'bold' }),
    el('div', info.title, { fontSize: '26px', fontWeight: 'bold' })
  );
  if (info.desc) panel.append(el('div', info.desc, { fontSize: '15px', color: '#ffeedd', lineHeight: '1.5' }));
  if (compare) panel.append(compare);   // 文字の説明より、伸び縮みのグラフ（2026-12-29）
  if (info.now) panel.append(el('div', info.now, { fontSize: '13px', color: '#cbbbd0' }));
  const row = el('div', '', { display: 'flex', gap: '10px', marginTop: '8px', flexWrap: 'wrap' });
  panel.append(row);
  let done = false;
  const finish = (c) => {
    if (done) return;
    done = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    onChoose(c);
  };
  const btn = (label, c, primary) => {
    const b = el('button', label, {
      padding: '10px 18px', borderRadius: '12px', cursor: 'pointer', font: 'inherit', fontSize: '15px', fontWeight: 'bold',
      color: primary ? '#2a1020' : '#eee', background: primary ? color : 'rgba(255,255,255,.08)', border: `1px solid ${primary ? color : 'rgba(255,255,255,.3)'}`
    });
    b.type = 'button';
    b.addEventListener('click', () => finish(c));
    row.append(b);
  };
  btn(`${info.equipLabel ?? '装備する'}${keyNote('interact') || '（Enter）'}`, 'equip', true);
  if (info.canBag) btn('持ち物に入れる（B）', 'bag', false);
  btn('置いていく（Esc）', 'leave', false);
  const onKey = (ev) => {
    const k = ev.code;
    if (isKey('interact', k) || k === 'Enter') finish('equip');
    else if (k === 'KeyB' && info.canBag) finish('bag');
    else if (k === 'Escape' || k === 'Digit0') finish('leave');
    else return;
    ev.preventDefault();
    ev.stopPropagation();
  };
  window.addEventListener('keydown', onKey, true);
  document.body.append(root);
  return { root, close: () => finish('leave') };
}
