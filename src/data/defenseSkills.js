// File: src/data/defenseSkills.js
// 女の子の技と、主人公の防御力（2026-12-29。battle/combatDefense.js・docs/defense.md）
//   触れない技：視線・声・香り・見せつけ・投げキッスなど、体に触れずに心をゆるませる技。防御力が半分しか効かない
//   守りくずしの技：当たると、状態異常「守りくずれ」が 1 つ重なる（balance.defense.break）
import { SKILL_DEFS } from './skills.js';
import { skillKindOf } from './skillKinds.js';

const SOFT_KINDS = new Set(['tempt', 'ranged', 'field', 'declare', 'domain', 'barrier']);
const SOFT_FX = new Set(['pose', 'blowKiss', 'breath']);
/** 種類からは分からないもの（すぐそばで使う、囁き・見下ろし・香りの技） */
const SOFT_EXTRA = new Set([
  'idolWhisper', 'boLullaby', 'hypWhisper', 'hypBustHypno', 'twaBlow', 'twaOrder', 'twaPraise', 'twdTease', 'twdSecret', 'shrLook',
  'pwiMirror', 'frcAlt', 'fwfAlt', 'nlaAlt', 'pwiAlt',   // 水の都（2026-12-30）：見せる・ささやく・吹きかけるだけの技
  'mmBaby', 'saScore', 'saBless', 'hcPeek', 'sbMelt', 'sbBig', 'bgBeat', 'prGuide', 'byNick', 'hnRosary', 'mwBig', 'paSpell', 'tsRead', 'hlRead'
]);

/** 当たると「守りくずれ」になる技（値：起きる確率）。力を抜かせる・弱点を調べる・服をゆるめる・溶かす、という中身の技だけ */
export const DEF_BREAK_SKILLS = {
  // ステージ 1
  thiefPick: 0.35, maidReport: 1, sweetDrain: 1, impRain: 1,
  // ステージ 2
  soleNyukko: 1, boLullaby: 1, trnStudy: 0.6,
  // ステージ 3
  hypWhisper: 1, mltHeat: 1, gooLick: 1, pmpHeal: 1, wchBind: 1, gooBind: 1,
  // ステージ 4
  gsDrip: 1, wmSplash: 1, tmRub: 1, scOvertime: 1, lxString: 1, wmSqueeze: 1,
  // ステージ 5
  sbMelt: 1, prCheck: 1, swLecture: 1, wsPure: 1, piPocket: 1, cfClaw: 1, dmBreath: 1, piFrisk: 1,
  // 召喚
  geChain: 1, mwFlash: 0.7, hnHymn: 1,
  // 東洋の町
  niFall: 1, snPeel: 1, fpTongue: 0.6,
  // 学園
  ksKnead: 1, brMark: 1, tsRead: 1, fiLight: 1, ssWhisper: 1, bmkSuzu: 1
};

const cache = new Map();
/** 体に触れない技か（防御力が半分しか効かない） */
export function isSoftSkill(skillId) {
  if (!skillId) return false;
  if (cache.has(skillId)) return cache.get(skillId);
  const def = SKILL_DEFS[skillId];
  let soft = false;
  if (def && def.category !== 'bind') {
    const kind = skillKindOf(skillId).id;
    // 床の予告から降ってくる技（strike）は、体に当たる。吐息・投げキッスだけは触れない
    soft = SOFT_EXTRA.has(skillId) || SOFT_KINDS.has(kind)
      || (SOFT_FX.has(def.fx) && (kind !== 'strike' || def.fx !== 'pose') && kind !== 'ultimate');
  }
  cache.set(skillId, soft);
  return soft;
}

/** 守りくずしの確率（0：起きない） */
export const defBreakChance = (skillId) => DEF_BREAK_SKILLS[skillId] ?? 0;

/** 技の説明に足す行（図鑑・敵の情報） */
export function defenseSkillLines(skillId, B) {
  const D = B.defense;
  const out = [];
  const def = SKILL_DEFS[skillId];
  if (!def) return out;
  if (isSoftSkill(skillId)) out.push('防御力は半分だけ効く');
  else if (def.ultimate) out.push('防御力は半分だけ効く');
  const c = defBreakChance(skillId);
  if (c > 0) out.push(`${c < 1 ? `${Math.round(c * 100)}% で` : ''}守りくずれ（防御力 -${D.break.per}）`);
  return out;
}

/** 守りくずしが決まったとき、その子が言う言葉（どの子が言ってもよい、ふつうの言葉） */
export const DEF_BREAK_LINES = [
  'ほら、力が抜けてきた',
  'いま、守りがゆるんだよね？',
  'そんなに身構えなくても、いいのに',
  '守り、ひとつ外しちゃった',
  'あれ、もう、こらえるの、おしまい？',
  'かたくなってたところ、ほどけてきたね'
];
/** 三つ重なった */
export const DEF_BREAK_MAX_LINES = [
  'もう、どこも守れてないよ？',
  'ぜんぶ、ほどけちゃったね',
  '……ほら、隙だらけ'
];
