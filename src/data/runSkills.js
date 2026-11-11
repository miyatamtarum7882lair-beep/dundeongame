// File: src/data/runSkills.js
// その冒険（ラン）だけの技能。敵を balance.runSkills.everyKills 体倒すごとに、offer 個から 1 つ選べる（選ばなくてもいい）。
//   max：何回まで取れるか / once：一度きり（取ったら消える効果） / when：選択肢に出る条件
//   active：押して使う「スキル」。左上の枠（balance.runSkills.maxActive 枠まで）に並び、クリックか 1〜5 キーで使う。
//           クールダウンは balance.runSkills.active[id].cooldown（強いものほど長い）。効き目は battle/combatSkills.js
//   数値は balance.js の runSkills.values / runSkills.active。常時の効き目は battle/heroBonus.js
export const RUN_SKILLS = [
  { id: 'swordCombo', name: '剣の連撃', icon: '⚔', max: 2, desc: (v) => `剣の連撃率 +${pct(v.swordCombo)}` },
  { id: 'fistCombo', name: '拳の連撃', icon: '✊', max: 2, desc: (v) => `拳の連撃率 +${pct(v.fistCombo)}` },
  { id: 'attackCap', name: '攻撃上限アップ', icon: '▲', max: 2, desc: (v) => `1回の攻撃で与えられるダメージの上限 +${pct(v.attackCap)}（剣・拳とも）` },
  { id: 'magicPower', name: '魔法の研鑽', icon: '✧', max: 2, when: (s) => (s.magic ?? 0) > 0, desc: (v) => `スキル「魔法の矢」の威力 +${pct(v.magicPower)}・射程 +1` },
  { id: 'levelRestore', name: '取り戻す', icon: '↺', max: 1, once: true, when: (s, run) => levelLost(run), desc: () => 'レベルと経験値を、このダンジョンに入ったときの状態に戻す' },
  { id: 'mpUp', name: '魔力の泉', icon: '◆', max: 3, desc: (v) => `最大MP +${v.mpUp}（この冒険のあいだ）。MP も ${v.mpUp} 回復する` },
  { id: 'drainGuard', name: '吸われにくい体', icon: '◇', max: 3, desc: (v) => `吸われる MP -${pct(v.drainGuard)}` },
  { id: 'coolHead', name: '冷静な頭', icon: '❄', max: 2, desc: (v) => `いまの経験値の濃さを半分にする。この冒険のあいだ、濃くなる量 -${pct(v.coolHead)}` },
  { id: 'expBoost', name: '経験の糧', icon: '★', max: 2, desc: (v) => `敵を倒したときの経験値 +${pct(v.expBoost)}` },
  { id: 'killHeal', name: '勝利の一息', icon: '♪', max: 2, desc: (v) => `敵を倒すたび、MP が最大値の ${pct(v.killHeal)} 回復する` },
  { id: 'steadyHand', name: '触れない拳', icon: '✋', max: 2, desc: (v) => `拳で攻撃したとき、チャームポイントに触れてしまう確率 -${pct(v.steadyHand)}` },
  { id: 'heartGuard', name: '心の盾', icon: '♡', max: 2, desc: (v) => `すべてのチャームポイントへの耐性 +${v.heartGuard}（吸われる量にだけ効く。脱出のクリック数は変わらない）` },

  // ---- スキル（押して使う。クールダウンの短い順） ----
  { id: 'shockwave', name: '衝撃波', icon: '◎', active: true, color: '#ffd36b', desc: (v, a) => `隣にいる敵を ${a.shockwave.push} マス押し返し、${a.shockwave.stun} ターンひるませる（小さなダメージ）` },
  { id: 'magic', name: '魔法の矢', icon: '✦', active: true, color: '#9fe3ff', desc: (v) => `${v.magicRange}マス以内の、いちばん近い見えている敵を撃つ（敵の最大HPの ${pct(v.magicRate)}。MP は使わない）` },
  { id: 'heal', name: '癒しの祈り', icon: '✚', active: true, color: '#7dffb0', desc: (v, a) => `MP を最大値の ${pct(a.heal.mpRate)} 回復する` },
  { id: 'coolSplash', name: '冷や水', icon: '≈', active: true, color: '#7fd0ff', desc: (v, a) => `経験値の濃さを ${pct(1 - a.coolSplash.densityMul)} 下げる` },
  { id: 'cleanse', name: '清めの息', icon: '❀', active: true, color: '#ffffff', desc: (v, a) => `魅了・油断などの状態異常をすべて消し、蓄積デバフのゲージを ${a.cleanse.gaugeDrop} 下げる` },
  { id: 'drainBack', name: '吸い返し', icon: '⇆', active: true, color: '#ff9bd0', desc: (v, a) => `隣の敵 1 体に、最大HPの ${pct(a.drainBack.rate)} のダメージ。MP を最大値の ${pct(a.drainBack.mpRate)} 取り戻す` },
  { id: 'whirl', name: '旋風斬り', icon: '✺', active: true, color: '#ffe066', desc: (v, a) => `まわり 8 マスの敵すべてに、最大HPの ${pct(a.whirl.rate)} のダメージ` },
  { id: 'focus', name: '集中', icon: '◉', active: true, color: '#ff9a4f', desc: (v, a) => `${a.focus.turns} ターンのあいだ、剣・拳で与えるダメージ ×${a.focus.damageMul}` },
  { id: 'flash', name: '閃光', icon: '☀', active: true, color: '#fff6a8', desc: (v, a) => `${a.flash.range} マス以内の見えている敵を、${a.flash.stun} ターンひるませる（動けない）` },
  { id: 'stealth', name: '気配消し', icon: '☾', active: true, color: '#b9a6ff', desc: (v, a) => `${a.stealth.turns} ターンのあいだ、隣に来るまで敵に気づかれない（匂いでも見つからない）` },
  { id: 'blink', name: '瞬間移動', icon: '➶', active: true, color: '#9ff0ff', desc: (v, a) => `${a.blink.minDist} マス以上離れた、近くに敵のいない場所へ跳ぶ` },
  { id: 'barrier', name: '聖なる結界', icon: '◈', active: true, color: '#fff0a0', desc: (v, a) => `${a.barrier.turns} ターンのあいだ、吸われる MP・経験値 -${pct(1 - a.barrier.drainMul)}` },
  { id: 'thunder', name: '雷鳴', icon: 'ϟ', active: true, color: '#c9a6ff', desc: (v, a) => `見えている敵すべてに、最大HPの ${pct(a.thunder.rate)} のダメージ` },
  { id: 'timeStop', name: '時止め', icon: '⌛', active: true, color: '#ff8fe0', desc: (v, a) => `階にいる敵すべてが、${a.timeStop.turns} ターン動けなくなる` }
];
for (const s of RUN_SKILLS) if (s.active) s.max = 1;

export const RUN_SKILLS_BY_ID = Object.fromEntries(RUN_SKILLS.map((s) => [s.id, s]));
export const ACTIVE_SKILLS = RUN_SKILLS.filter((s) => s.active);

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

/** 覚えているスキル（左上の枠の順。覚えた順） */
export function activeSkillIds(run, max = 5) {
  const have = run?.runSkills ?? {};
  const list = (run?.skillSlots ?? []).filter((id) => RUN_SKILLS_BY_ID[id]?.active && have[id]);
  for (const s of ACTIVE_SKILLS) if (have[s.id] && !list.includes(s.id)) list.push(s.id);
  return list.slice(0, max);
}

/** いま選択肢に出てよい技能（スキルの枠が埋まっていたら、新しいスキルは出ない） */
export function runSkillCandidates(run, maxActive = 5) {
  const have = run.runSkills ?? {};
  const full = activeSkillIds(run, maxActive).length >= maxActive;
  return RUN_SKILLS.filter((s) => (have[s.id] ?? 0) < s.max && (!s.when || s.when(have, run)) && !(s.active && full));
}

/** 説明文（数値入り。スキルはクールダウンも） */
export function runSkillDesc(skill, B) {
  const R = B.runSkills;
  const text = skill.desc(R.values, R.active);
  return skill.active ? `【スキル】${text}。使うと ${R.active[skill.id].cooldown} ターン使えない` : text;
}
