// File: src/data/runSkills.js
// その冒険（ラン）だけの技能。敵を balance.runSkills.everyKills 体倒すごとに、offer 個から 1 つ選べる（選ばなくてもいい）。
//   max：何回まで取れるか / once：一度きり（取ったら消える効果） / when：選択肢に出る条件
//   数値は balance.js の runSkills.values。効き目は battle/heroBonus.js
export const RUN_SKILLS = [
  { id: 'swordCombo', name: '剣の連撃', icon: '⚔', max: 2, desc: (v) => `剣の連撃率 +${pct(v.swordCombo)}` },
  { id: 'fistCombo', name: '拳の連撃', icon: '✊', max: 2, desc: (v) => `拳の連撃率 +${pct(v.fistCombo)}` },
  { id: 'attackCap', name: '攻撃上限アップ', icon: '▲', max: 2, desc: (v) => `1回の攻撃で与えられるダメージの上限 +${pct(v.attackCap)}（剣・拳とも）` },
  { id: 'magic', name: '魔法の矢', icon: '✦', max: 1, desc: (v) => `魔法で攻撃できるようになる（R キー／ツールバーの「魔法」）。${v.magicRange}マス以内の、いちばん近い見えている敵を撃つ。最大MPの ${pct(v.magicMpCost)} を使う` },
  { id: 'magicPower', name: '魔法の研鑽', icon: '✧', max: 2, when: (s) => (s.magic ?? 0) > 0, desc: (v) => `魔法の矢の威力 +${pct(v.magicPower)}・射程 +1` },
  { id: 'levelRestore', name: '取り戻す', icon: '↺', max: 1, once: true, when: (s, run) => levelLost(run), desc: () => 'レベルと経験値を、このダンジョンに入ったときの状態に戻す' },
  { id: 'mpUp', name: '魔力の泉', icon: '◆', max: 3, desc: (v) => `最大MP +${v.mpUp}（この冒険のあいだ）。MP も ${v.mpUp} 回復する` },
  { id: 'drainGuard', name: '吸われにくい体', icon: '◇', max: 3, desc: (v) => `吸われる MP -${pct(v.drainGuard)}` },
  { id: 'coolHead', name: '冷静な頭', icon: '❄', max: 2, desc: (v) => `いまの経験値の濃さを半分にする。この冒険のあいだ、濃くなる量 -${pct(v.coolHead)}` },
  { id: 'expBoost', name: '経験の糧', icon: '★', max: 2, desc: (v) => `敵を倒したときの経験値 +${pct(v.expBoost)}` },
  { id: 'killHeal', name: '勝利の一息', icon: '♪', max: 2, desc: (v) => `敵を倒すたび、MP が最大値の ${pct(v.killHeal)} 回復する` },
  { id: 'steadyHand', name: '触れない拳', icon: '✋', max: 2, desc: (v) => `拳で攻撃したとき、チャームポイントに触れてしまう確率 -${pct(v.steadyHand)}` },
  { id: 'heartGuard', name: '心の盾', icon: '♡', max: 2, desc: (v) => `すべてのチャームポイントへの耐性 +${v.heartGuard}（吸われる量にだけ効く。脱出のクリック数は変わらない）` }
];

export const RUN_SKILLS_BY_ID = Object.fromEntries(RUN_SKILLS.map((s) => [s.id, s]));

function pct(v) {
  return `${Math.round(v * 100)}%`;
}

/** ダンジョンに入ったときより、レベル（か経験値）が下がっているか */
export function levelLost(run) {
  const e = run?.entryHero;
  if (!e) return false;
  const h = run.hero;
  return h.level < e.level || (h.level === e.level && h.exp < e.exp);
}

/** いま選択肢に出てよい技能 */
export function runSkillCandidates(run) {
  const have = run.runSkills ?? {};
  return RUN_SKILLS.filter((s) => (have[s.id] ?? 0) < s.max && (!s.when || s.when(have, run)));
}

/** 説明文（数値入り） */
export function runSkillDesc(skill, B) {
  return skill.desc(B.runSkills.values);
}
