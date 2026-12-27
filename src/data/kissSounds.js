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

export const KISS_SE = new Set(['kissDrain', 'kissAir', 'vacuumKiss', 'levelDrainKiss', 'deepDrainKiss', 'kissSample', 'vacuumSample', 'kissLayer', 'lipSmack', ...Array.from({ length: 13 }, (_, i) => `kissLayer${String(i + 1).padStart(2, '0')}`)]);

// 重ねたキスの音（2026-11-28。ui/gameAudio.js の playKissLayer）を使う技。single：3 つ＋リップスマック／double：さらに 2 つ（連続キス）
//   これらの技は、録音のキス（kissSample）と、台本のキスの音のかわりに、当たるたびにこの音を鳴らす
//   （拘束中に左右から流れるキスの録音・バキュームの録音は、そのまま。使い分け）
export const LAYERED_KISS = {
  kissPeck: 'single', kissAttack: 'single', kissTriple: 'double', kissRain: 'double', kissHoming: 'single',
  kbPeck: 'single', kbWink: 'single', kbRain: 'double', kbSig: 'double', kbLatch: 'double', kbBig: 'double',
  himeKiss: 'single', thiefKiss: 'single',
  twdLick: 'double', twdBite: 'single', twaBig: 'double', twdBig: 'double',
  pldSuck: 'double', gooLick: 'double', wchLick: 'single', nekoLick: 'single'
};

// 耳への攻め（2026-11-28）：永続デバフ「耳が弱い」で、削られる我慢が増える（耳拘束のキスも）
export const EAR_SKILLS = new Set(['twaBlow', 'twaOrder', 'twaSig', 'twaBig', 'twaBind', 'twaHum', 'twdTease', 'twdBite', 'twdLick', 'twdBig', 'twdBind', 'hypWhisper', 'idolWhisper']);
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
