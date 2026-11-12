// File: src/battle/combatDensity.js
// Combat のメソッド群：経験値の濃さと、味の好み。
//   ・濃さ（上限なし）：MP が少ない（30% 以下）ときに敵の技を受けると、経験値が濃くなっていく。
//     キス・ぱふぱふ・投げキッス・遠くから届く技ほど、よく濃くなる。焦らし（寸止め）の間も濃くなる
//   ・濃いほど、吸われる経験値が多い（drainHeroExp）。絶頂で、ほとんど搾り出される
//   ・味の好み（data/expTaste.js）：子によって好きな濃さが違い、焦らし方が変わる
import { densityGainMul } from './heroBonus.js';
import { tasteOf, tasteCfg, tasteExpMul } from '../data/expTaste.js';
import { edgeLevelOf, edgeMasteryMul } from './edgeMastery.js';

export const densityMethods = {
  expDensity() {
    return Math.max(0, this.save.currentRun.expDensity ?? 0);
  },

  // 吸われる経験値の倍率（濃さ）
  densityExpMul() {
    return 1 + this.expDensity() * (this.B.expDensity.expPer ?? 0);
  },

  // その技で、どれだけ濃くなりやすいか
  densifyMulOf(skillId, def) {
    const D = this.B.expDensity;
    if (def?.densify != null) return def.densify;
    if (def?.fx === 'blowKiss' || /blowKiss/i.test(skillId)) return D.blowKissMul;
    const ranged = (this.B.skills?.[skillId]?.range ?? 1) > 1;
    let m = 1;
    if (def?.fx === 'kiss' || /kiss|chu/i.test(skillId)) m = Math.max(m, D.kissMul);
    if (def?.fx === 'embrace' || /pafu/i.test(skillId)) m = Math.max(m, D.pafuMul);
    if (def?.fx === 'breath') m = Math.max(m, D.breathMul);
    if (ranged) m = Math.max(m, D.rangedMul);
    if (m === 1 && def?.category === 'special') m = D.specialMul;
    return m;
  },

  /**
   * 技を1段受けた。MP が少なければ、経験値が濃くなる
   * @returns {number} 濃くなった量
   */
  densityOnHit(skillId, def, hitCount, mpBefore, unit = null, { finisher = false } = {}) {
    const { hs } = this;
    const D = this.B.expDensity;
    const r = mpBefore / Math.max(1, hs.maxMp);
    const sp = this.densitySpecialist(unit);   // 濃くする専門の子は、MP がいくつでも濃くする
    const mpAt = Math.max(sp?.mpAt ?? D.mpAt, finisher ? (D.finisherMpAt ?? D.mpAt) : 0);   // 必殺技は、MP が多くても濃くする
    if (r > mpAt) return 0;
    const low = (1 + (D.lowMpBonus ?? 0) * (1 - r / Math.max(0.01, mpAt))) * (sp?.hitMul ?? 1);
    const skill = unit ? edgeMasteryMul(edgeLevelOf(this.p, unit.speciesId), this.B).hitDensity : 1;   // 焦らしの上手な子ほど、よく濃くする
    const fin = finisher ? (D.finisherMul ?? 1) : 1;
    const gain = (D.hitGain * this.densifyMulOf(skillId, def) * low * skill * fin) / Math.max(1, hitCount);
    return this.addDensity(gain);
  },

  /** 濃くする専門の子なら、その数値（balance.expDensity.specialists） */
  densitySpecialist(unit) {
    return unit ? this.B.expDensity.specialists?.[unit.speciesId] ?? null : null;
  },

  /**
   * 一気に煮詰める技（技の定義の densityBurst）：MP に関係なく、決まった量 ＋ いまの濃さの割合だけ濃くなる。
   * イライラしていると、さらに煮詰まる（fretMul）。多段の技は、段に分けて
   */
  densityBurstOnHit(def, hitCount) {
    const db = def?.densityBurst;
    if (!db) return 0;
    const fret = this.conditions?.has?.('fretful') ? (db.fretMul ?? 1) : 1;
    const gain = ((db.flat ?? 0) + (db.pct ?? 0) * this.expDensity()) * fret / Math.max(1, hitCount);
    return this.addDensity(gain);
  },

  addDensity(gain) {
    if (!(gain > 0)) return 0;
    gain *= densityGainMul(this.save, this.B);   // 技能「冷静な頭」
    const D = this.B.expDensity;
    if (this.hs.mp / Math.max(1, this.hs.maxMp) >= (D.highMpAt ?? 2)) gain *= D.highMpMul ?? 1;   // MP が半分以上なら、ほとんど濃くならない
    const run = this.save.currentRun;
    const before = run.expDensity ?? 0;
    run.expDensity = before + gain;
    this.emit('expDensity', { gain, total: run.expDensity, before });
    this.edgeHabitGain(gain);
    return gain;
  },

  /** ×decayAboveMul を超えた濃さは、時間とともに減衰していく（main.js のループから毎フレーム） */
  densityDecay(dt) {
    const D = this.B.expDensity;
    const run = this.save.currentRun;
    if (!run || !D.decayAboveMul || !(dt > 0)) return;
    const cap = (D.decayAboveMul - 1) / D.expPer;
    const now = run.expDensity ?? 0;
    if (now <= cap) return;
    const next = cap + (now - cap) * Math.exp(-D.decayPerSec * dt);
    run.expDensity = next;
    this.densityDecayAcc = (this.densityDecayAcc ?? 0) + (now - next);
    if (this.densityDecayAcc >= 1) {
      this.emit('expDensity', { gain: -this.densityDecayAcc, total: next, before: next + this.densityDecayAcc, decay: true });
      this.densityDecayAcc = 0;
    }
  },

  // 濃い（熟れごろ以上の）まま捕まった：その場で宣言される
  densityBindWarn(e) {
    const A = this.B.densityAura;
    const d = this.expDensity();
    const tier = A.tiers.filter((t) => d >= t.at).length;
    if (!e || tier < A.dangerTier) return;
    const info = A.tiers[tier - 1];
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.fx({ type: 'wash', color: info.color, alpha: 0.35, mode: 'full', life: 1.4, inSec: 0.1 });
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: hy - 150, text: tier > A.dangerTier ? '食べごろの経験値、つかまえた……♡' : '熟れごろの経験値、つかまえた……♡', color: info.color, size: 30, life: 2.0, wobble: 0.1 });
    this.fx({ type: 'callout', delay: 0.7, x: hb.x, y: hy - 112, text: `（濃さ ${Math.round(d)}……ぜんぶ、吸われる）`, color: '#ffd6ec', size: 18, life: 2.0 });
    this.fx({ type: 'shake', delay: 0.3, power: 1.0 });
    this.emit('se', { id: 'temptPrelude', gain: 1.0 });
    this.later(0.9, () => { if (this.exp.units.includes(e)) this.speak(e, tier > A.dangerTier ? 'うわ……こんなに濃いの、はじめて♡ ぜーんぶ、いただくね' : 'すっごい濃い匂い……♡ 捕まえちゃった、もう離さない'); });
    this.emit('log', 'densityBound', { name: e.name, density: Math.round(d), label: info.label });
  },

  // 焦らさせ癖：経験値が濃くなった量で溜まる（永続）
  edgeHabitGain(gain) {
    const H = this.B.habit;
    const d = this.p.debuffs;
    const st = (d.edgeHabit ??= { progress: 0, stage: 0 });
    if (st.stage >= H.edgeMax) return;
    st.progress += gain;
    let up = false;
    while (st.stage < H.edgeMax && st.progress >= H.edgeNeedBase + H.edgeNeedPer * st.stage) {
      st.progress -= H.edgeNeedBase + H.edgeNeedPer * st.stage;
      st.stage += 1;
      up = true;
    }
    if (!up) return;
    const label = st.stage >= H.edgeMax ? '寸止め中毒' : '焦らさせ癖';
    this.emit('log', 'edgeHabitUp', { stage: st.stage, label });
    this.deepenDebuff('edge', label);
    this.emit('persist');
  },

  // 見とれ癖：擦り付け合いに見とれた秒数で溜まる（永続）
  rubGazeHabitGain(sec) {
    const H = this.B.habit;
    const d = this.p.debuffs;
    const st = (d.rubGazeHabit ??= { progress: 0, stage: 0 });
    if (!(sec > 0) || st.stage >= H.rubGazeMax) return;
    st.progress += sec;
    let up = false;
    while (st.stage < H.rubGazeMax && st.progress >= H.rubGazeNeedBase + H.rubGazeNeedPer * st.stage) {
      st.progress -= H.rubGazeNeedBase + H.rubGazeNeedPer * st.stage;
      st.stage += 1;
      up = true;
    }
    if (!up) return;
    const label = st.stage >= H.rubGazeMax ? '見せつけの虜' : '見とれ癖';
    this.emit('log', 'rubGazeHabitUp', { stage: st.stage, label });
    this.deepenDebuff('rubGaze', label);
    this.emit('persist');
  },

  rubGazeStage() {
    return this.p.debuffs.rubGazeHabit?.stage ?? 0;
  },

  edgeHabitStage() {
    return this.p.debuffs.edgeHabit?.stage ?? 0;
  },

  // 濃くなったことを、主人公の上に出す（技1回ぶんをまとめて）
  densityPopup(gain, mul = 1) {
    if (!(gain >= (this.B.expDensity.popupMin ?? 0))) return;
    const hb = this.body(this.exp.hero);
    const y = this.head(this.exp.hero).y;
    const big = mul >= 2.5;
    this.fx({ type: 'callout', delay: 0.3, x: hb.x - 70, y: y - 54, text: `${big ? 'とろっ……♡ ' : ''}経験値が濃くなる +${Math.round(gain)}`, color: big ? '#ff2d86' : '#ffb347', size: big ? 18 : 15, life: 1.3, rise: 12 });
    this.fx({ type: 'hearts', delay: 0.3, x: hb.x, y: y - 10, count: big ? 6 : 3, size: 0.8 });
  },

  // 絶頂：濃くなった分を、ほとんど搾り出される。暴発（D）は出し切れず、半分残る
  densityClimaxSpend() {
    const run = this.save.currentRun;
    const before = run.expDensity ?? 0;
    if (before <= 0) return;
    const burst = this.solo?.kind === 'burst';
    run.expDensity = before * (burst ? this.B.solo.burstKeep.density : this.B.expDensity.climaxKeep ?? 0);
    this.emit('expDensity', { gain: run.expDensity - before, total: run.expDensity, before, spent: true });
    this.emit('log', burst ? 'densityHalfSpent' : 'densitySpent', { from: Math.round(before), to: Math.round(run.expDensity) });
  },

  // ---- 味の好み ----
  tasteOfUnit(u) {
    return tasteOf(u?.speciesId);
  },

  tasteCfgOf(u) {
    return tasteCfg(this.B, tasteOf(u?.speciesId));
  },

  // その子が、いまの濃さで吸う経験値の倍率
  tasteExpMulOf(u) {
    return tasteExpMul(this.B, tasteOf(u?.speciesId), this.expDensity());
  }
};
