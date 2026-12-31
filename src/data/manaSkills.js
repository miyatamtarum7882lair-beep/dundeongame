// File: src/data/manaSkills.js
// 魔力を奪う技。最大魔力に対する割合。連続で当たっても、ひとつの技で一度だけ。
export const MANA_SKILLS = {
  kissVacuum: 0.15, sisterJudge: 0.12, dpFail: 0.1,
  trnFirst: 0.1, idolWhisper: 0.12, himeVacuum: 0.18,
  wchBig: 0.25, hypWhisper: 0.15, lvGaze: 0.12,
  mnHush: 0.12, gsLull: 0.15, ofBig: 0.2,
  shrShrink: 0.15, swLecture: 0.12, psPray: 0.18,
  snBell: 0.12, yfLook: 0.15, pmShrink: 0.2,
  brCrest: 0.18, cwSink: 0.25, bmkKiss: 0.12,
  jwsGem: 0.15, rgvNibble: 0.12, rswScent: 0.2
};

export function manaSkillNote(id) {
  const rate = MANA_SKILLS[id];
  return rate ? `最大魔力の${Math.round(rate * 100)}%を奪う` : '';
}
