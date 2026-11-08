// File: src/data/kissSounds.js
// キス攻撃の音の分類。
//   KISS_SE        キスの技が鳴らす SE。両耳をふさがれても、こもらせない（耳元で鳴っているので）
//   kissKindOf     技 → 'vacuum'（吸い付く長いキス：バキュームの録音）/ 'kiss'（キスの録音）/ null
//   isKissBind     口の拘束技（拘束中、左右からキスの録音を流し続ける）
import { SKILL_DEFS } from './skills.js';
import { SKILL_STAGES } from './skillStages.js';

const NOT_KISS = new Set(['coinTribute', 'insultGiggle', 'handDrain', 'warning', 'royalBell', 'whisperPosho']);
const KISSY = /kiss|suck|lick|chu|smack|vacuum|taste|berochu/i;

const isKissSkill = (def) => def?.fx === 'kiss' && def.attr === 'mouth';

export const KISS_SE = new Set(['kissDrain', 'kissAir', 'vacuumKiss', 'levelDrainKiss', 'deepDrainKiss', 'kissSample', 'vacuumSample']);
for (const [id, def] of Object.entries(SKILL_DEFS)) {
  if (!isKissSkill(def)) continue;
  if (def.se && !NOT_KISS.has(def.se)) KISS_SE.add(def.se);
  for (const cue of SKILL_STAGES[id]?.se ?? []) {
    if (cue?.id && KISSY.test(cue.id) && !NOT_KISS.has(cue.id)) KISS_SE.add(cue.id);
  }
}

// 吸い付くキス：吸う量が多い・長い特殊技、または SE が吸う音のもの
const VACUUM_SE = /vacuum|suck|drain|deep|hunter|berochu/i;

/** @returns {'vacuum'|'kiss'|null} */
export function kissKindOf(skillId) {
  const def = SKILL_DEFS[skillId];
  if (!isKissSkill(def) || def.category === 'bind') return null;
  if (def.category === 'special' && (VACUUM_SE.test(def.se ?? '') || (SKILL_STAGES[skillId]?.durationSec ?? 0) >= 2.4)) return 'vacuum';
  return 'kiss';
}

export function isKissBind(skillId) {
  const def = SKILL_DEFS[skillId];
  return Boolean(def && def.category === 'bind' && def.attr === 'mouth' && (def.fx === 'kiss' || KISSY.test(def.se ?? '')));
}
