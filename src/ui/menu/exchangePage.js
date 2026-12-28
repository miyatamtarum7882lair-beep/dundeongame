// File: src/ui/menu/exchangePage.js
// 堕ちた者の交換所：堕ち度の恩恵と代償・交換できる品
import { corruptionState, CORRUPTION, bestFallLevel } from '../../data/corruption.js';
import { card, rowGrid, el, PINK, button } from '../uiKit.js';
import { FALL_BLESSINGS, fallCosts, FALL_EXCHANGE, exchangeText, doExchange } from '../../data/fallBlessings.js';

/** 堕ちた者の交換所：堕ち度の恩恵と代償・交換できる品 */
export function createExchangePage({ o, B, p, save, body, render }) {
  // 堕ち度：いまの段階・恩恵と代償（交換所のとなりに出す）
  function fallCard() {
    const cs = corruptionState(p);
    const box = card(`堕ち度「${CORRUPTION.names[cs.level] || 'なし'}」　${cs.level} / 5`);
    const F = B.fall;
    const brow = rowGrid(box);
    brow('吸われる経験値', `×${(1 + F.drainPerLevel * cs.level).toFixed(2)}`);
    brow('防御力', cs.level ? String(B.defense.fallPer * cs.level) : '±0');
    brow('一度に吸われる上限', `×${(1 + F.capPerLevel * cs.level).toFixed(2)}`);
    brow('次の絶頂で減る HP', `最大HPの ${Math.round((F.climaxHp[cs.level] ?? 0) * 100)}%（0 になったら負け）`);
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

  // ---- 堕ちた者の交換所 ----
  // 堕ちるほど得るもの：堕ち度（いままでの最高）でひらく品と、いまの堕ち度の恩恵・代償
  // 2026-12-24：前の「雪辱の祭壇（強化の一覧）」は、勇者のウェブに同じ強化があるので消し、ここでしかできない交換だけを残した
  function renderExchange() {
    const best = bestFallLevel(p);
    const cols = el('div', '', { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '14px', alignItems: 'start' });
    const ex = card('交換できる品');
    const msg = el('div', '', { color: PINK, fontSize: '13px', minHeight: '1.4em' });
    for (const e of FALL_EXCHANGE) {
      const open = best >= e.level;
      const r = el('div', '', { display: 'grid', gridTemplateColumns: '1fr auto auto', gap: '12px', alignItems: 'center', margin: '10px 0', opacity: open ? '1' : '0.55' });
      const info = el('div');
      info.append(el('div', e.name, { fontWeight: 'bold' }), el('div', open ? exchangeText(e) : `堕ち度「${CORRUPTION.names[e.level]}」まで堕ちると、ひらく`, { fontSize: '13px', color: '#cbbbd0' }));
      r.append(info, el('span', `${e.cost} ポイント`, { color: '#9fe3ff', fontWeight: 'bold', whiteSpace: 'nowrap' }));
      r.append(button('交換する', () => {
        const err = doExchange(save, e);
        if (err) { msg.textContent = err; return; }
        o.onSettings();
        render();
      }, { small: true, disabled: !open || (p.rp ?? 0) < e.cost }));
      ex.append(r);
    }
    ex.append(msg);
    cols.append(ex, fallCard());
    body.append(cols);
  }

  return { renderExchange };
}
