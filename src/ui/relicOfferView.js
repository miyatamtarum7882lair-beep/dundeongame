// File: src/ui/relicOfferView.js
// 宝箱を開けた：レリックを 1 つ選ぶ画面（2026-11-24）。カードを 1 つ選ぶか、「選ばない」。見た目と選び方は ui/offerCards.js
//   呪いのレリックは、代償も見えている（選ばなければ付かない）
import { relicDef, relicCount } from '../battle/relicSystem.js';
import { RARE_SKILLS } from '../data/rareSkills.js';
import { openOfferCards } from './offerCards.js';

const AQUA = '#7ff0ff';

/** 金の宝箱のレアスキル */
const rareCard = (id) => (RARE_SKILLS[id] ? { value: id, icon: '◆', name: RARE_SKILLS[id].name, color: AQUA, tag: 'レアスキル', text: RARE_SKILLS[id].desc } : null);

function relicCard(id, B, run, compare) {
  const d = relicDef(id, B);
  if (!d) return null;
  const n = relicCount(run, id);
  return {
    value: id, icon: d.icon, name: d.name, color: d.cursed ? '#ff4fa3' : '#d9a6ff', tag: d.cursed ? '☠ 呪い' : '',
    text: d.desc, bars: compare?.(id) ?? [], warn: d.cost ? [`代償：${d.cost}（外せない）`] : [],
    note: n > 0 ? `いま ${n} つ（${d.max} つまで）` : ''
  };
}

/**
 * @param {object} o
 * @param {object} o.B
 * @param {string[]} o.options レリックの ID
 * @param {object} o.run currentRun（いくつ持っているか）
 * @param {string|null} [o.title]
 * @param {number} [o.scale] 文字の大きさ
 * @param {(id: string|null) => void} o.onChoose
 * @param {(id: string) => Array<object>} [o.compare] 選んだときの、ステータスの変化（棒グラフ）
 * @param {'relic'|'rare'} [o.kind] rare：金の宝箱のレアスキル（current：いま持っているもの）
 */
export function openRelicOfferView({ B, options, run, title = null, onChoose, kind = 'relic', current = null, compare = null, scale, playSE = null }) {
  const rare = kind === 'rare';
  const now = rare && RARE_SKILLS[current] ? `いまの「${RARE_SKILLS[current].name}」と入れ替わる` : '';
  return openOfferCards({
    font: B.ui.fontFamily, scale, playSE, back: '70, 30, 70', titleColor: rare ? AQUA : '#ffd36b',
    title: title ?? (rare ? 'レアスキルを 1 つ選ぶ' : 'レリックを 1 つ選ぶ'),
    sub: now,
    cards: options.map((id) => (rare ? rareCard(id) : relicCard(id, B, run, compare))).filter(Boolean),
    onPick: onChoose
  });
}
