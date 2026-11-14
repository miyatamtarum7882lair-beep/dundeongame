// File: src/data/runSkills.js
// その冒険（ラン）だけの技能。敵を balance.runSkills.everyKills 体倒すごとに、offer 個から 1 つ選べる（選ばなくてもいい）。
//   max：何回まで取れるか / once：一度きり（取ったら消える効果） / when：選択肢に出る条件
//   weapon：その武器を持っているときだけ出る（data/weapons.js。拠点の「◯の熟練」で増える）
//   active：押して使う「スキル」。左上の枠に並び、クリックか 1〜5 キーで使う。
//           枠は武器のスキル balance.runSkills.weaponSlots 枠・ほかのスキル otherSlots 枠（武器のスキルが前）。
//           クールダウンは balance.runSkills.active[id].cooldown（強いものほど長い）。効き目は battle/combatSkills.js・combatWeaponSkills.js
//   数値は balance.js の runSkills.values / runSkills.active。常時の効き目は battle/heroBonus.js
//   スキルレベル：武器以外のスキルは、もう一度選ぶとレベルが上がる（balance.runSkills.levels。最大 max）。効き目が強くなり、クールダウンが縮む
import { weaponPoolIds } from './weapons.js';
import { B as BAL } from './balance.js';

export const RUN_SKILLS = [
  { id: 'attackCap', name: '攻撃上限アップ', icon: '▲', max: 2, desc: (v) => `攻撃力 +${pct(v.attackCap)}（どの武器でも）` },
  { id: 'magicPower', name: '魔法の研鑽', icon: '✧', max: 2, when: (s) => (s.magic ?? 0) > 0, desc: (v) => `スキル「魔法の矢」の威力 +${pct(v.magicPower)}・射程 +1` },
  { id: 'levelRestore', name: '取り戻す', icon: '↺', max: 1, once: true, when: (s, run) => levelLost(run), desc: () => 'レベルと経験値を、このダンジョンに入ったときの状態に戻す' },
  { id: 'mpUp', name: '魔力の泉', icon: '◆', max: 3, desc: (v) => `最大MP +${v.mpUp}（この冒険のあいだ）。MP も ${v.mpUp} 回復する` },
  { id: 'drainGuard', name: '吸われにくい体', icon: '◇', max: 3, desc: (v) => `吸われる MP -${pct(v.drainGuard)}` },
  { id: 'coolHead', name: '冷静な頭', icon: '❄', max: 2, desc: (v) => `いまの経験値の濃さを半分にする。この冒険のあいだ、濃くなる量 -${pct(v.coolHead)}` },
  { id: 'killHeal', name: '勝利の一息', icon: '♪', max: 2, desc: (v) => `敵を倒すたび、MP が最大値の ${pct(v.killHeal)} 回復する` },
  { id: 'heartGuard', name: '心の盾', icon: '♡', max: 2, desc: (v) => `すべてのチャームポイントへの耐性 +${v.heartGuard}（吸われる量にだけ効く。脱出のクリック数は変わらない）` },
  { id: 'quickMind', name: '早い立ち直り', icon: '⟲', max: 2, desc: (v) => `すべてのスキルのクールダウン -${pct(v.quickMind)}` },
  { id: 'keenEye', name: '見切りの目', icon: '◎', max: 2, desc: (v) => `敵の技を避ける確率 +${pct(v.keenEye)}` },
  { id: 'calmBreath', name: '静かな呼吸', icon: '〜', max: 2, desc: (v) => `拘束されていないとき、毎ターン MP が最大値の ${pct(v.calmBreath)} 回復する` },

  // ---- 武器の能力（その武器のときだけ） ----
  { id: 'swordEdge', weapon: 'sword', name: '剣の冴え', icon: '⚔', max: 2, desc: (v) => `剣の攻撃力 +${pct(v.swordEdge)}` },
  { id: 'swordCombo', weapon: 'sword', name: '剣の連撃', icon: '⚔', max: 2, desc: (v) => `剣の連撃率 +${pct(v.swordCombo)}` },
  { id: 'swordChain', weapon: 'sword', name: '連撃の極意', icon: '⚔', max: 2, desc: (v) => `連撃が続けて起こる上限 +${v.swordChain}` },
  { id: 'fistPower', weapon: 'fist', name: '重い拳', icon: '✊', max: 2, desc: (v) => `拳の攻撃力 +${pct(v.fistPower)}` },
  { id: 'fistCombo', weapon: 'fist', name: '拳の連撃', icon: '✊', max: 2, desc: (v) => `拳の連撃率 +${pct(v.fistCombo)}` },
  { id: 'steadyHand', weapon: 'fist', name: '触れない拳', icon: '✋', max: 2, desc: (v) => `拳で攻撃したとき、チャームポイントに触れてしまう確率 -${pct(v.steadyHand)}` },
  { id: 'spearEdge', weapon: 'spear', name: '槍の鋭さ', icon: '↟', max: 2, desc: (v) => `槍の攻撃力 +${pct(v.spearEdge)}` },
  { id: 'spearReach', weapon: 'spear', name: '長柄', icon: '↟', max: 2, desc: (v) => `2 マス先の子への威力 +${pct(v.spearReach)}` },
  { id: 'spearPush', weapon: 'spear', name: '押し込み', icon: '↟', max: 2, desc: (v) => `2 マス先の子を押し返す確率 +${pct(v.spearPush)}` },
  { id: 'bowPower', weapon: 'bow', name: '強弓', icon: '➹', max: 2, desc: (v) => `弓の攻撃力 +${pct(v.bowPower)}` },
  { id: 'bowRange', weapon: 'bow', name: '鷹の目', icon: '➹', max: 2, desc: (v) => `弓の射程 +${v.bowRange} マス` },
  { id: 'bowRapid', weapon: 'bow', name: '速射', icon: '➹', max: 2, desc: (v) => `弓の連撃率 +${pct(v.bowRapid)}` },
  { id: 'staffPower', weapon: 'staff', name: '魔導の極み', icon: '✶', max: 2, desc: (v) => `杖の攻撃力 +${pct(v.staffPower)}` },
  { id: 'staffThrift', weapon: 'staff', name: '魔力の節約', icon: '✶', max: 2, desc: (v) => `杖で撃つときの MP -${pct(v.staffThrift)}` },
  { id: 'staffSplash', weapon: 'staff', name: '爆ぜる魔力', icon: '✶', max: 2, desc: (v) => `当たった子のまわりへの威力 +${pct(v.staffSplash)}` },

  // ---- 武器のスキル（押して使う。その武器のときだけ。枠は weaponSlots） ----
  { id: 'lunge', weapon: 'sword', name: '踏み込み斬り', icon: '⚡', active: true, color: '#ffe066', desc: (v, a) => `向いている方向へ最大 ${a.lunge.steps} マス踏み込み、前 3 マスを斬る（攻撃力 ×${a.lunge.mul}）` },
  { id: 'whirl', weapon: 'sword', name: '旋風斬り', icon: '✺', active: true, color: '#ffe066', desc: (v, a) => `まわり 8 マスの敵すべてを斬る（攻撃力 ×${a.whirl.mul}）` },
  { id: 'comboStance', weapon: 'sword', name: '連撃の構え', icon: '⚔', active: true, color: '#ffd36b', desc: (v, a) => `${a.comboStance.turns} ターンのあいだ、連撃率 +${pct(a.comboStance.comboAdd)}` },
  { id: 'parry', weapon: 'sword', name: '受け流し', icon: '⛉', active: true, color: '#fff6c8', desc: (v, a) => `${a.parry.turns} ターンのあいだ、次に捕まえに来た手を 1 回はじく` },
  { id: 'seiken', weapon: 'fist', name: '正拳', icon: '✊', active: true, color: '#ffb36b', desc: (v, a) => `正面の 1 体に、攻撃力 ×${a.seiken.mul} の一撃（触れてしまわない）` },
  { id: 'hakkei', weapon: 'fist', name: '発勁', icon: '◉', active: true, color: '#ffcf8a', desc: (v, a) => `正面の 1 体を ${a.hakkei.push} マス吹き飛ばし、${a.hakkei.stun} ターンひるませる（攻撃力 ×${a.hakkei.mul}）` },
  { id: 'barrage', weapon: 'fist', name: '乱打', icon: '✹', active: true, color: '#ff9a4f', desc: (v, a) => `正面の 1 体に ${a.barrage.hits} 連打（1 発 攻撃力 ×${a.barrage.mul}。1 回だけ、触れてしまうかの判定）` },
  { id: 'kiai', weapon: 'fist', name: '気合', icon: '❂', active: true, color: '#ffe066', desc: (v, a) => `状態異常をすべて消し、${a.kiai.turns} ターンのあいだ攻撃力 ×${a.kiai.damageMul}` },
  { id: 'sweep', weapon: 'spear', name: '薙ぎ払い', icon: '☰', active: true, color: '#bfe6ff', desc: (v, a) => `前 3 マスと、その先の 3 マスをまとめて払う（攻撃力 ×${a.sweep.mul}）` },
  { id: 'thrust', weapon: 'spear', name: '突進突き', icon: '➤', active: true, color: '#9fd8ff', desc: (v, a) => `向いている方向の直線 ${a.thrust.len} マスを貫く（攻撃力 ×${a.thrust.mul}）` },
  { id: 'vault', weapon: 'spear', name: '跳躍', icon: '⤒', active: true, color: '#dff3ff', desc: (v, a) => `槍を突いて、向いている方向へ ${a.vault.dist} マス跳ぶ（間に敵がいても越えられる）` },
  { id: 'hedge', weapon: 'spear', name: '槍衾', icon: '⋔', active: true, color: '#bfe6ff', desc: (v, a) => `${a.hedge.turns} ターンのあいだ、敵のターンのあとに、隣にいる子をすべて突く（攻撃力 ×${a.hedge.mul}）` },
  { id: 'pierceShot', weapon: 'bow', name: '貫通矢', icon: '➶', active: true, color: '#c8f7a8', desc: (v, a) => `向いている方向の直線 ${a.pierceShot.range} マスの敵を、すべて射抜く（攻撃力 ×${a.pierceShot.mul}）` },
  { id: 'backstep', weapon: 'bow', name: '飛び退き', icon: '⇤', active: true, color: '#e6ffd6', desc: (v, a) => `向いている方向の反対へ、最大 ${a.backstep.dist} マス飛び退く` },
  { id: 'spreadShot', weapon: 'bow', name: '拡散矢', icon: '⋘', active: true, color: '#c8f7a8', desc: (v, a) => `向いている方向と、その両隣の 3 方向へ射る（攻撃力 ×${a.spreadShot.mul}）` },
  { id: 'pinShot', weapon: 'bow', name: '影縫い', icon: '⊸', active: true, color: '#a8e0ff', desc: (v, a) => `直線のいちばん手前の 1 体を射て、${a.pinShot.stun} ターン動けなくする（攻撃力 ×${a.pinShot.mul}）` },
  { id: 'flamePillar', weapon: 'staff', name: '炎の柱', icon: '♨', active: true, color: '#ff9a6b', desc: (v, a) => `${a.flamePillar.range} マス以内のいちばん近い子を中心に、十字に炎が立つ（攻撃力 ×${a.flamePillar.mul}）` },
  { id: 'meditate', weapon: 'staff', name: '瞑想', icon: '☯', active: true, color: '#d9b8ff', desc: (v, a) => `MP を最大値の ${pct(a.meditate.mpRate)} 取り戻す` },
  { id: 'holyChain', weapon: 'staff', name: '聖なる鎖', icon: '⛓', active: true, color: '#fff0a0', desc: (v, a) => `${a.holyChain.range} マス以内のいちばん近い子を、${a.holyChain.stun} ターン縛る` },
  { id: 'purgeLight', weapon: 'staff', name: '浄化の光', icon: '✺', active: true, color: '#ffffff', desc: (v, a) => `見えている子すべてに光（攻撃力 ×${a.purgeLight.mul}）。自分の状態異常も消える` },

  // ---- ほかのスキル（押して使う。クールダウンの短い順。枠は otherSlots） ----
  { id: 'shockwave', name: '衝撃波', icon: '◎', active: true, color: '#ffd36b', desc: (v, a) => `隣にいる敵を ${a.shockwave.push} マス押し返し、${a.shockwave.stun} ターンひるませる（小さなダメージ）` },
  { id: 'magic', name: '魔法の矢', icon: '✦', active: true, color: '#9fe3ff', desc: (v, a) => `${v.magicRange}マス以内の、いちばん近い見えている敵を撃つ（攻撃力 ${Math.round(v.magicRate * (1 + (a.magic.pow ?? 0)) * 100)}。MP は使わない）` },
  { id: 'heal', name: '癒しの祈り', icon: '✚', active: true, color: '#7dffb0', desc: (v, a) => `MP を最大値の ${pct(a.heal.mpRate)} 回復する` },
  { id: 'coolSplash', name: '冷や水', icon: '≈', active: true, color: '#7fd0ff', desc: (v, a) => `経験値の濃さを ${pct(1 - a.coolSplash.densityMul)} 下げる` },
  { id: 'cleanse', name: '清めの息', icon: '❀', active: true, color: '#ffffff', desc: (v, a) => `魅了・油断などの状態異常をすべて消し、蓄積デバフのゲージを ${a.cleanse.gaugeDrop} 下げる` },
  { id: 'drainBack', name: '吸い返し', icon: '⇆', active: true, color: '#ff9bd0', desc: (v, a) => `隣の敵 1 体に攻撃力 ${Math.round(a.drainBack.rate * 100)} のダメージ。MP を最大値の ${pct(a.drainBack.mpRate)} 取り戻す` },
  { id: 'mikiri', name: '見切り', icon: '⟡', active: true, color: '#c8f0ff', desc: (v, a) => `${a.mikiri.turns} ターンのあいだ、敵の技を避ける確率 +${pct(a.mikiri.evade)}` },
  { id: 'focus', name: '集中', icon: '◉', active: true, color: '#ff9a4f', desc: (v, a) => `${a.focus.turns} ターンのあいだ、武器で与えるダメージ ×${a.focus.damageMul}` },
  { id: 'flash', name: '閃光', icon: '☀', active: true, color: '#fff6a8', desc: (v, a) => `${a.flash.range} マス以内の見えている敵を、${a.flash.stun} ターンひるませる（動けない）` },
  { id: 'seal', name: '封印の印', icon: '⊘', active: true, color: '#e0c0ff', desc: (v, a) => `${a.seal.range} マス以内のいちばん近い見えている敵に印。${a.seal.turns} ターンのあいだ、技も拘束も使えず、ついてくるだけになる` },
  { id: 'stealth', name: '気配消し', icon: '☾', active: true, color: '#b9a6ff', desc: (v, a) => `${a.stealth.turns} ターンのあいだ、隣に来るまで敵に気づかれない（匂いでも見つからない）` },
  { id: 'thornAura', name: '聖なる棘', icon: '✠', active: true, color: '#fff0a0', desc: (v, a) => `${a.thornAura.turns} ターンのあいだ、技を当ててきた子に、攻撃力 ${Math.round(a.thornAura.rate * 100)} のダメージを返す（誘いに乗ったときは返らない）` },
  { id: 'blink', name: '瞬間移動', icon: '➶', active: true, color: '#9ff0ff', desc: (v, a) => `${a.blink.minDist} マス以上離れた、近くに敵のいない場所へ跳ぶ` },
  { id: 'barrier', name: '聖なる結界', icon: '◈', active: true, color: '#fff0a0', desc: (v, a) => `${a.barrier.turns} ターンのあいだ、吸われる MP・経験値 -${pct(1 - a.barrier.drainMul)}` },
  { id: 'steadfast', name: '不動の心', icon: '⛰', active: true, color: '#ffd6a0', desc: (v, a) => `いまの状態異常を消し、${a.steadfast.turns} ターンのあいだ、新しい状態異常にかからない` },
  { id: 'thunder', name: '雷鳴', icon: 'ϟ', active: true, color: '#c9a6ff', desc: (v, a) => `見えている敵すべてに、攻撃力 ${Math.round(a.thunder.rate * 100)} のダメージ` }
];
// 武器のスキルは 1 回きり。ほかのスキルは、レベルを上げられる
for (const s of RUN_SKILLS) if (s.active) s.max = s.weapon ? 1 : BAL.runSkills.levels.max;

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

/** 覚えているスキル（左上の枠の順。武器のスキルが前、そのあとにほかのスキル。それぞれ覚えた順） */
export function activeSkillIds(run, max = 5) {
  const have = run?.runSkills ?? {};
  const list = (run?.skillSlots ?? []).filter((id) => RUN_SKILLS_BY_ID[id]?.active && have[id]);
  for (const s of ACTIVE_SKILLS) if (have[s.id] && !list.includes(s.id)) list.push(s.id);
  const weapon = list.filter((id) => RUN_SKILLS_BY_ID[id].weapon);
  const other = list.filter((id) => !RUN_SKILLS_BY_ID[id].weapon);
  return [...weapon, ...other].slice(0, max);
}

/** 枠の空き：{ weapon, other }（武器のスキル・ほかのスキル） */
export function skillSlotRoom(run, B) {
  const ids = activeSkillIds(run, 99);
  const w = ids.filter((id) => RUN_SKILLS_BY_ID[id].weapon).length;
  const R = B?.runSkills ?? {};
  return { weapon: Math.max(0, (R.weaponSlots ?? 2) - w), other: Math.max(0, (R.otherSlots ?? 3) - (ids.length - w)) };
}

/** そのスキルの枠が空いているか */
export function slotOpenFor(run, B, skill) {
  if (!skill?.active) return true;
  if ((run?.runSkills?.[skill.id] ?? 0) > 0) return true;   // 持っているスキルのレベル上げは、枠を使わない
  const room = skillSlotRoom(run, B);
  return skill.weapon ? room.weapon > 0 : room.other > 0;
}

/**
 * いま選択肢に出てよい技能。
 *   ・武器の技能は、持っている武器のものだけ（拠点の「◯の熟練」の段で増える）
 *   ・スキルの枠（武器・ほか）が埋まっていたら、その種類の新しいスキルは出ない
 */
export function runSkillCandidates(run, B = null, persistent = null) {
  const have = run.runSkills ?? {};
  const weapon = run.hero?.weapon ?? 'sword';
  const pool = new Set(weaponPoolIds(persistent, weapon));
  return RUN_SKILLS.filter((s) => (have[s.id] ?? 0) < s.max
    && (!s.when || s.when(have, run))
    && (!s.weapon || (s.weapon === weapon && pool.has(s.id)))
    && slotOpenFor(run, B, s));
}

/**
 * レベル level のスキルの数値（balance.runSkills.active に levels.grow を足し、クールダウンを levels.cdCut ずつ縮める）
 *   もとが整数の値（ターン・マス）は、切り捨てて整数のまま
 */
export function skillParams(B, id, level = 1) {
  const base = B.runSkills.active[id] ?? {};
  const L = B.runSkills.levels;
  const k = Math.max(0, Math.min(L.max, level) - 1);
  const out = { ...base };
  for (const [f, d] of Object.entries(L.grow[id] ?? {})) {
    const b0 = base[f] ?? 0;
    const v = b0 + d * k;
    out[f] = Number.isInteger(base[f]) ? Math.floor(v + 1e-9) : Math.round(v * 1000) / 1000;
  }
  if (base.cooldown) out.cooldown = Math.max(1, Math.round(base.cooldown * (1 - L.cdCut * k)));
  return out;
}

/** 説明文（数値入り。スキルはクールダウンも）。level：そのレベルの数値で（候補では、次のレベル） */
export function runSkillDesc(skill, B, level = 1) {
  const R = B.runSkills;
  const a = skill.active ? { ...R.active, [skill.id]: skillParams(B, skill.id, level) } : R.active;
  const text = skill.desc(R.values, a);
  const tag = skill.active ? (skill.weapon ? '【武器のスキル】' : '【スキル】') : (skill.weapon ? '【武器の能力】' : '');
  return skill.active ? `${tag}${text}。使うと ${a[skill.id].cooldown} ターン使えない` : `${tag}${text}`;
}

/** レベルのあるスキルか（武器以外の、押して使うスキル） */
export function skillHasLevels(skill) {
  return Boolean(skill?.active && skill.max > 1);
}
