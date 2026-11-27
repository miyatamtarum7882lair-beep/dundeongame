// File: src/ui/codexData.js
// 敵図鑑に表示する内容を作る。画面に依存しない。UI（ステップ6.5）はこの結果を描くだけにする。
import { ENEMIES, ENEMIES_BY_ID, ATTRS } from '../data/enemies.js';
import { DEFEAT_SKILLS } from '../data/defeatSkills.js';
import {
  MARK_TIER_NAMES, markTier, getMarkScore, getRememberedSkill, applyLearning
} from '../battle/learning.js';
import { buildSoftnessList } from '../battle/softness.js';
import { weakTo } from '../battle/weakness.js';

const UNKNOWN = '？？？';

// 「いまの傾向」。実際の確率ではなく、行動の重みの割合の目安（%）
function buildTendency(markScore, B) {
  const base = B.learning.codexBase;
  const actions = [
    { id: 'attack', label: '通常攻撃', category: 'attack', weight: base.attack },
    { id: 'bind', label: '拘束', category: 'bind', weight: base.bind },
    { id: 'special', label: '特殊攻撃', category: 'special', weight: base.special },
    { id: 'tactic', label: '手口', category: 'tactic', weight: base.tactic }
  ];
  const weighted = applyLearning(actions, { markScore, rememberedSkillId: null }, B);
  const total = weighted.reduce((sum, a) => sum + a.weight, 0);
  return weighted.map((a) => ({ id: a.id, label: a.label, percent: Math.round((a.weight / total) * 100) }));
}

// 個別ページ用。未遭遇は { discovered: false } だけを返す
export function buildCodexEntry(raceId, persistent, B) {
  const def = ENEMIES_BY_ID[raceId];
  if (!def) throw new Error(`未定義の敵IDです: ${raceId}`);

  const record = persistent.codex.entries[raceId];
  if (!record?.seen) return { id: raceId, discovered: false, name: UNKNOWN };

  const score = getMarkScore(persistent, raceId);
  const tier = markTier(score, B);
  const remembered = getRememberedSkill(persistent, raceId);
  const weak = weakTo(persistent, raceId);   // その子への弱さ（負け癖の代わり）

  return {
    id: raceId,
    discovered: true,
    name: def.name,
    attr: { id: def.attr, ...ATTRS[def.attr] },
    softness: buildSoftnessList(raceId, B),
    stats: {
      encounters: record.encounters,
      kills: record.kills,
      defeats: record.defeats,
      charms: record.charms,
      begs: record.begs,
      firstSeenRun: record.firstSeenRun
    },
    learning: {
      score,
      tier,
      tierName: MARK_TIER_NAMES[tier],
      tendency: buildTendency(score, B)
    },
    remembered: remembered
      ? {
          skillId: remembered.skillId,
          name: DEFEAT_SKILLS[remembered.skillId]?.name ?? UNKNOWN,
          run: remembered.run,
          floor: remembered.floor
        }
      : null,
    skills: {
      innate: def.skills.map((id) =>
        record.seenSkills.includes(id)
          ? { id, name: DEFEAT_SKILLS[id]?.name ?? id }
          : { id: null, name: UNKNOWN }
      )
    },
    weakTo: weak,
    revenge: persistent.revengeEnemies
      .filter((r) => r.species === raceId)
      .map((r) => ({ level: r.level }))
  };
}