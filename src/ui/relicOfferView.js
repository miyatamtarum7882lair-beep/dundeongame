// File: src/ui/relicOfferView.js
// 宝箱を開けた：レリックを 1 つ選ぶ画面（2026-11-24）。カードを 1 つ選ぶか、「選ばない」。数字キー 1〜3 でも選べる（0 で選ばない）
//   呪いのレリックは、代償も見えている（選ばなければ付かない）
import { relicDef, relicCount } from '../battle/relicSystem.js';
import { RARE_SKILLS } from '../data/rareSkills.js';

function el(tag, text = '', style = {}) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  Object.assign(node.style, style);
  return node;
}

/**
 * @param {object} o
 * @param {object} o.B
 * @param {string[]} o.options レリックの ID
 * @param {object} o.run currentRun（いくつ持っているか）
 * @param {string|null} [o.title]
 * @param {(id: string|null) => void} o.onChoose
 * @param {'relic'|'rare'} [o.kind] rare：金の宝箱のレアスキル（current：いま持っているもの）
 */
export function openRelicOfferView({ B, options, run, title = null, onChoose, kind = 'relic', current = null }) {
  const rare = kind === 'rare';
  const lookup = (id) => (rare ? (RARE_SKILLS[id] ? { name: RARE_SKILLS[id].name, icon: '◆', desc: RARE_SKILLS[id].desc, cursed: false, cost: null, max: 1 } : null) : relicDef(id, B));
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '940', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: '#fff',
    background: 'radial-gradient(ellipse at center, rgba(70, 30, 70, 0.84), rgba(8, 5, 12, 0.94))'
  });
  const panel = el('div', '', { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', padding: '20px', maxWidth: '980px' });
  root.append(panel);
  panel.append(
    el('div', title ?? (rare ? '◆ 金の宝箱：レアスキルを 1 つ選ぶ ◆' : '✦ 宝箱を開けた：レリックを 1 つ選ぶ ✦'), { fontSize: '28px', fontWeight: 'bold', color: rare ? '#7ff0ff' : '#ffd36b', textShadow: '0 0 16px rgba(255,211,107,.6)' }),
    el('div', rare
      ? `1 回の冒険で持てるのは 1 つだけ${current && RARE_SKILLS[current] ? `（いま：「${RARE_SKILLS[current].name}」。選ぶと持ち替え）` : ''}。拠点に戻ると、${B.rareSkills.rpOnReturn} 雪辱ポイントに換わる`
      : `この冒険のあいだ、ずっと効く。拠点に戻ると、1 つ ${B.relics.rpEach} 雪辱ポイントに換わる`, { fontSize: '15px', color: '#ffe9c0' })
  );
  const row = el('div', '', { display: 'grid', gridTemplateColumns: `repeat(${options.length}, minmax(220px, 280px))`, gap: '14px' });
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
    const d = lookup(id);
    if (!d) return;
    const n = rare ? 0 : relicCount(run, id);
    const edge = rare ? '#7ff0ff' : d.cursed ? '#ff4fa3' : '#d9a6ff';
    const card = el('button', '', {
      padding: '18px 16px', borderRadius: '16px', cursor: 'pointer', color: '#fff', font: 'inherit', textAlign: 'left',
      background: d.cursed ? 'linear-gradient(160deg, rgba(255,79,163,.28), rgba(40,14,40,.94))' : 'linear-gradient(160deg, rgba(217,166,255,.24), rgba(40,20,60,.92))',
      border: `2px solid ${edge}`, boxShadow: `0 0 22px ${edge}55`, display: 'flex', flexDirection: 'column', gap: '8px', minHeight: '170px'
    });
    card.type = 'button';
    card.append(
      el('div', `${i + 1}${d.cursed ? '　☠ 呪い' : ''}`, { fontSize: '12px', color: edge, fontWeight: 'bold' }),
      el('div', `${d.icon} ${d.name}${n > 0 ? `  ×${n} → ×${n + 1}` : ''}`, { fontSize: '22px', fontWeight: 'bold', color: d.cursed ? '#ffd6ec' : '#f4e6ff' }),
      el('div', d.desc, { fontSize: '14px', color: '#ffeedd', lineHeight: '1.5' })
    );
    if (d.cost) card.append(el('div', `代償：${d.cost}（外せない）`, { fontSize: '13px', color: '#ff8fc8', lineHeight: '1.5' }));
    card.append(el('div', rare ? 'レアスキル（この冒険だけ）' : d.max > 1 ? `${n} / ${d.max} つ` : '1 つだけ', { fontSize: '12px', color: '#cbbbd0', marginTop: 'auto' }));
    card.addEventListener('mouseenter', () => { card.style.transform = 'translateY(-4px)'; });
    card.addEventListener('mouseleave', () => { card.style.transform = ''; });
    card.addEventListener('click', () => finish(id));
    row.append(card);
  });
  const skip = el('button', '選ばない（0）', {
    padding: '10px 26px', borderRadius: '12px', cursor: 'pointer', color: '#ddd', font: 'inherit', fontSize: '15px',
    background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.25)'
  });
  skip.type = 'button';
  skip.addEventListener('click', () => finish(null));
  panel.append(skip);
  const onKey = (ev) => {
    const m = /^(?:Digit|Numpad)([0-9])$/.exec(ev.code);
    if (!m) return;
    ev.preventDefault();
    ev.stopPropagation();
    const k = Number(m[1]);
    if (k === 0) finish(null);
    else if (options[k - 1]) finish(options[k - 1]);
  };
  window.addEventListener('keydown', onKey, true);
  document.body.append(root);
  return { root, close: () => finish(null) };
}
