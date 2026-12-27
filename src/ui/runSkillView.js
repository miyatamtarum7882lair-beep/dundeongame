// File: src/ui/runSkillView.js
// その冒険だけのスキルを選ぶ画面。カードを 1 つ選ぶか、「選ばない」。見た目と選び方は ui/offerCards.js
import { RUN_SKILLS_BY_ID, skillEffect, skillHasLevels, skillKindName, skillLevelDiff, skillParams } from '../data/runSkills.js';
import { openOfferCards } from './offerCards.js';

const GOLD = '#ffe066';
const PINK = '#ff8fc8';

/**
 * @param {object} o
 * @param {object} o.B
 * @param {string[]} o.options スキルの ID
 * @param {number} o.kills 倒した数
 * @param {Record<string, number>} o.have いま持っているスキル（ID → 回数）
 * @param {number} [o.scale] 文字の大きさ
 * @param {(id: string|null) => void} o.onChoose
 */
export function openRunSkillView({ B, options, kills, have, onChoose, title = null, scale, playSE = null }) {
  const cards = options.map((id) => {
    const s = RUN_SKILLS_BY_ID[id];
    const n = have?.[id] ?? 0;
    const leveled = skillHasLevels(s);
    const up = leveled && n > 0;   // 持っているスキルのレベル上げ
    return {
      value: id, icon: s.icon, name: s.name, color: up ? PINK : s.color ?? GOLD, tag: skillKindName(s),
      pips: leveled ? { n, next: n + 1, max: s.max, label: up ? `Lv${n} → Lv${n + 1}` : '新しく覚える' } : null,
      text: skillEffect(s, B, n + 1),
      diff: up ? skillLevelDiff(B, id, n, n + 1) : [],   // 2026-11-27：レベル上げのとき、変わるものを並べる
      note: leveled ? (up && s.weapon ? '使うほどでも、レベルが上がる' : `クールダウン ${skillParams(B, id, n + 1).cooldown} ターン`) : s.max > 1 ? `${n} / ${s.max} 回` : s.once ? 'すぐに効く' : ''
    };
  });
  return openOfferCards({
    font: B.ui.fontFamily, scale, back: '70, 40, 20', titleColor: GOLD, playSE,
    title: title ?? 'スキルを 1 つ選ぶ', sub: title ? 'この冒険のあいだだけ使える' : `敵を ${kills} 体倒した。この冒険のあいだだけ使える`,
    cards, onPick: onChoose
  });
}
