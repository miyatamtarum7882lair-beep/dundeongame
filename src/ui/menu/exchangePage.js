// File: src/ui/menu/exchangePage.js
// 交換を廃止したあとも、堕ち度の恩恵と代償はここで読める。
import { corruptionState, CORRUPTION, bestFallLevel } from '../../data/corruption.js';
import { card, rowGrid, el } from '../uiKit.js';
import { FALL_BLESSINGS, fallCosts } from '../../data/fallBlessings.js';

/** 堕ち度の恩恵と代償を見る。 */
export function createFallPage({ B, p, body }) {
  // 堕ち度：いまの段階・恩恵と代償（交換所のとなりに出す）
  function fallCard() {
    const cs = corruptionState(p);
    const box = card(`堕ち度「${CORRUPTION.names[cs.level] || 'なし'}」　${cs.level} / 5`);
    const F = B.fall;
    const brow = rowGrid(box);
    brow('吸われる経験値', `×${(1 + F.drainPerLevel * cs.level).toFixed(2)}`);
    brow('防御力', cs.level ? String(B.defense.fallPer * cs.level) : '±0');
    brow('一度に吸われる上限', `×${(1 + F.capPerLevel * cs.level).toFixed(2)}`);
    brow('これまでの最高', `${bestFallLevel(p)} 段`);
    box.append(el('div', '恩恵', { fontSize: '13px', fontWeight: 'bold', color: '#ffd6ec', marginTop: '8px' }));
    for (const b of FALL_BLESSINGS) {
      const on = cs.level >= b.level;
      const r = el('div', '', { margin: '4px 0', color: on ? '#fff0f7' : '#94879c' });
      r.append(el('div', `${CORRUPTION.names[b.level]}：${b.name}`, { fontSize: '13px', fontWeight: 'bold' }), el('div', b.desc, { fontSize: '12px', lineHeight: '1.5' }));
      box.append(r);
    }
    box.append(el('div', '代償', { fontSize: '13px', fontWeight: 'bold', color: '#ffd6ec', marginTop: '8px' }));
    for (const c of fallCosts(cs.level, B)) {
      const r = el('div', '', { margin: '4px 0', color: c.on ? '#fff0f7' : '#94879c' });
      r.append(el('div', c.name, { fontSize: '13px', fontWeight: 'bold' }), el('div', c.desc, { fontSize: '12px', lineHeight: '1.5' }));
      box.append(r);
    }
    return box;
  }
  return { renderFall: () => body.append(fallCard()) };
}
