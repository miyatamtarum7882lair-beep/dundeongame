// File: src/ui/menu/skillText.js
// 技の名前と、進化条件の言葉（図鑑・回想部屋で使う）
import { ENEMIES_BY_ID } from '../../data/enemies.js';
import { DEFEAT_SKILLS } from '../../data/defeatSkills.js';
import { SKILL_DEFS } from '../../data/skills.js';
import { CONDITIONS, STATUSES } from '../../data/conditioning.js';

export function skillName(id) {
  return DEFEAT_SKILLS[id]?.name ?? id;
}

/** 技の進化条件（図鑑）。進み具合も添える */
export function evolveConditionLines(p, B, raceId, sid, kind) {
  const def = SKILL_DEFS[sid] ?? {};
  const st = p.skillEvolution?.[raceId]?.[sid] ?? {};
  const prog = (need) => `（${Math.min(st.progress ?? 0, need)} / ${need}）`;
  const lines = [];
  if (kind === '上位') {
    const from = def.advancedFrom;
    lines.push(from ? `習得：「${skillName(from)}」で絶頂させられると、永続で覚える` : '習得：永続では覚えない');
    lines.push(`または：1体に経験値を ${B.enemy.specialUnlockDrain} 吸われると、その子だけが使ってくる（その場限り）`);
    return lines;
  }
  const rule = def.evolve;
  const need = rule?.need ?? 1;
  const condName = CONDITIONS[def.cond?.id]?.name ?? STATUSES[def.cond?.id]?.name ?? '蓄積デバフ';
  const text = {
    debuff_max: () => `この技で「${condName}」を最大まで溜められる`,
    finish: () => `この拘束技で絶頂させられる${prog(need)}`,
    repeated_use: () => `この技を ${need} 回受ける${prog(need)}`,
    choice_count: () => `この技の誘惑を受け入れる・力比べに負ける${prog(need)}`,
    exp_absorbed: () => `この技で経験値を ${need} 吸われる${prog(need)}`,
    mp_zero: () => `この技で我慢を 0 にされる${prog(need)}`
  }[rule?.type];
  if (text) lines.push(`進化：${text()}`);   // 進化しない技には、何も書かない
  if (ENEMIES_BY_ID[raceId]?.choiceSkill === sid || st.manual || st.timeout) {
    const T = B.temptation;
    lines.push(`${text ? 'または' : '進化'}：誘惑を自分から受け入れる（${Math.min(st.manual ?? 0, T.evolveManualAccept)} / ${T.evolveManualAccept}）、時間切れで受け入れる（${Math.min(st.timeout ?? 0, T.evolveTimeoutAccept)} / ${T.evolveTimeoutAccept}）`);
  }
  return lines;
}
