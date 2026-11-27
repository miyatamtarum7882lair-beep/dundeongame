// File: src/ui/runSkillView.js
// その冒険だけの技能を選ぶ画面。カードを 1 つ選ぶか、「選ばない」。数字キー 1〜3 でも選べる（0 で選ばない）
import { RUN_SKILLS_BY_ID, runSkillDesc, skillHasLevels, skillLevelDiff } from '../data/runSkills.js';

function el(tag, text = '', style = {}) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  Object.assign(node.style, style);
  return node;
}

/**
 * @param {object} o
 * @param {object} o.B
 * @param {string[]} o.options 技能の ID
 * @param {number} o.kills 倒した数
 * @param {Record<string, number>} o.have いま持っている技能（ID → 回数）
 * @param {(id: string|null) => void} o.onChoose
 * @returns {{ root: HTMLElement, close: () => void }}
 */
export function openRunSkillView({ B, options, kills, have, onChoose, title = null }) {
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '940', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: '#fff',
    background: 'radial-gradient(ellipse at center, rgba(70, 40, 20, 0.82), rgba(8, 5, 12, 0.94))'
  });
  const panel = el('div', '', { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', padding: '20px', maxWidth: '980px' });
  root.append(panel);
  panel.append(
    el('div', title ?? `★ 敵を ${kills} 体倒した ★`, { fontSize: '30px', fontWeight: 'bold', color: '#ffe066', textShadow: '0 0 16px rgba(255,224,102,.6)' }),
    el('div', 'この冒険のあいだだけの技能を、1 つ選べる（拠点に戻ると消える）', { fontSize: '15px', color: '#ffe9c0' })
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
    const s = RUN_SKILLS_BY_ID[id];
    const n = have?.[id] ?? 0;
    const leveled = skillHasLevels(s);
    const up = leveled && n > 0;   // 持っているスキルのレベル上げ
    const card = el('button', '', {
      padding: '18px 16px', borderRadius: '16px', cursor: 'pointer', color: '#fff', font: 'inherit', textAlign: 'left',
      background: up ? 'linear-gradient(160deg, rgba(255,111,181,.3), rgba(60,30,70,.92))' : 'linear-gradient(160deg, rgba(255,224,102,.22), rgba(60,30,70,.92))', border: up ? '2px solid #ff8fc8' : '2px solid #ffe066',
      boxShadow: '0 0 22px rgba(255,224,102,.3)', display: 'flex', flexDirection: 'column', gap: '8px', minHeight: '170px'
    });
    card.type = 'button';
    card.append(
      el('div', `${i + 1}`, { fontSize: '12px', color: '#ffe066', fontWeight: 'bold' }),
      el('div', `${s.icon} ${s.name}${up ? `  Lv${n} → Lv${n + 1}` : ''}`, { fontSize: '22px', fontWeight: 'bold', color: up ? '#ffd6ec' : '#fff' }),
      el('div', runSkillDesc(s, B, n + 1), { fontSize: '14px', color: '#ffeedd', lineHeight: '1.5' }),
      // 2026-11-27：レベル上げのとき、変わるものを並べる（新しく付くものは ★）
      ...(up ? [el('div', skillLevelDiff(B, id, n, n + 1).map((d) => `${d.unlock ? '★' : '・'}${d.label} ${d.before} → ${d.after}`).join('\n'), { fontSize: '12px', color: '#ffd6ec', lineHeight: '1.5', whiteSpace: 'pre-line' })] : []),
      el('div', leveled ? (up ? `スキルレベル UP（最大 Lv${s.max}${s.weapon ? '。使うほどでも上がる。Lv3・Lv5 で、ひるませる・押し返すなどが付く' : ''}）` : `Lv1（もう一度選ぶと、最大 Lv${s.max} まで上がる）`) : s.max > 1 ? `${n} / ${s.max} 回` : (s.once ? 'すぐに効く' : ''), { fontSize: '12px', color: up ? '#ffb3d9' : '#cbbbd0', marginTop: 'auto' })
    );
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
