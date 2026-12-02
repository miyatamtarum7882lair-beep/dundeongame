// File: src/battle/combatBrain.js
// 2026-12-02：女の子の AI（収穫を最大にする立ち回り）。Combat に mixin で取り込む。性格の表は data/girlBrains.js、数値は balance.brain
//   目的はどの子も同じ「主人公から、できるだけ多く収穫する」。行動の重み（combatEnemy.enemyActions）の最後に、場面ごとの判断を掛ける。
//   場面：
//     ・限界の前   ：我慢を削って、限界へ追いこむ。我慢が減るほど、拘束役は飛びかかる（pounce）
//     ・限界のあいだ（収穫の時間）：どの技でもこぼれ・濃くなる。すぐ果てさせると収穫が終わるので、
//         濃さが limitBindAt に熟すまでは拘束を控え、こぼれ技・遠距離・多段の技でこぼさせ続ける。手の空いた子は雫を拾って、拾い戻させない。
//         熟したら、拘束して収穫しきる
//     ・濃さ      ：熟すのを待つ子（ripe）・濃くする子（tease）
//     ・まわり    ：もう拘束を予告した子がいれば、ほかの子は重ねすぎない（拾う・撃つに回る）。張り付きすぎなら、離れて撃つ子（loner）・群がる子（crowd）
//     ・主人公の弱り：体内のスライム・小さい・一時状態がついていれば、技を重ねる子（opportunist）
import { brainOf } from '../data/girlBrains.js';
import { SKILL_DEFS } from '../data/skills.js';
import { SKILL_STAGES } from '../data/skillStages.js';
import { isSpillBind } from '../data/spillSkills.js';
import { chebyshev } from '../dungeon/gridMath.js';

const BR = (c) => c.B.brain ?? {};

export const brainMethods = {
  /** いまの場面（1 回の予告づくりのあいだは同じ。brainPlan があれば、そこに入れておく） */
  brainScene() {
    const plan = this.brainPlan;
    if (plan?.scene) return plan.scene;
    const hs = this.hs;
    const hero = this.exp.hero;
    const spills = this.spills?.() ?? [];
    const scene = {
      mpRate: hs.maxMp > 0 ? hs.mp / hs.maxMp : 1,
      limit: Boolean(this.limitOn?.()),
      density: this.expDensity?.() ?? 0,
      spills: spills.length,
      spillNearHero: hero ? spills.some((s) => chebyshev(s.x, s.y, hero.tx, hero.ty) <= 2) : false,
      weak: Boolean(this.drainSlime?.()) || Boolean(this.shrunk?.()) || (this.conditions?.entries?.() ?? []).length > 0,
      adjacent: hero ? this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1).length : 0
    };
    if (plan) plan.scene = scene;
    return scene;
  },

  /** 技の種類（重みを掛ける分け方） */
  brainKindOf(e, a) {
    const id = a.skillId;
    if (a.category === 'bind') return { bind: true, spill: isSpillBind(id) };
    if (a.category === 'move' || a.category === 'idle') return { [a.category]: true };
    const def = SKILL_DEFS[id] ?? {};
    const range = this.B.skills[id]?.range ?? 1;
    return {
      attack: a.category === 'attack',
      special: a.category === 'special',
      ranged: range >= 2,
      spill: Boolean(this.spillSkillOf?.(e, id)),
      tempt: Boolean(id && this.activeChoiceFor?.(e.speciesId, id)),
      big: Boolean(def.ultimate) || /Big$|Ult|Center$/.test(id ?? ''),
      multi: (SKILL_STAGES[id]?.hits?.count ?? 1) >= 3
    };
  },

  /**
   * 行動の重みに、その子の AI を掛ける（enemyActions の最後）。0 にはしない（ほかのしくみの決まりを壊さない）
   */
  brainWeights(e, actions, dist) {
    const C = BR(this);
    if (!C.enabled || !e || e.kind !== 'enemy' || e.decoyOf != null) return;
    const P = brainOf(e.speciesId);
    const S = this.brainScene();
    const q = new Set(P.quirks);
    const binds = this.brainPlan?.binds ?? 0;
    const ripeAt = P.ripeAt ?? C.ripeAt ?? 1200;
    const ripe = S.density >= ripeAt;
    for (const a of actions) {
      const k = this.brainKindOf(e, a);
      let m = 1;
      // 役割
      if (k.bind) m *= P.bind;
      if (k.special) m *= P.special;
      if (k.attack) m *= P.attack;
      if (k.ranged) m *= P.ranged;
      if (k.spill) m *= P.spill;
      if (k.tempt) m *= P.tempt;
      if (k.idle) m *= P.idle;
      if (S.limit) {
        // 収穫の時間：熟すまで拘束を控え、こぼさせ続ける。熟したら、拘束して収穫しきる
        const L = C.limit ?? {};
        const lripe = S.density >= (P.limitBindAt ?? 1000);
        if (k.bind) m *= lripe ? L.bindRipe ?? 2.6 : L.bindEarly ?? 0.3;
        if (k.spill) m *= (L.spill ?? 2.2) * (q.has('feeder') ? L.feeder ?? 1.5 : 1);
        if (k.ranged) m *= L.ranged ?? 1.4;
        if (k.multi) m *= L.multi ?? 1.4;
        if (k.attack) m *= L.attack ?? 1.3;
        if (k.idle) m *= L.idle ?? 0.3;
        if (k.tempt) m *= L.tempt ?? 0.8;
      } else {
        // 限界の前：我慢を削って、限界へ
        if (k.bind && S.mpRate < (C.lowMp ?? 0.3)) m *= q.has('pounce') ? C.pounce ?? 2.5 : C.lowMpBind ?? 1.35;
        if (k.bind && q.has('early') && S.mpRate > 0.7) m *= C.early ?? 1.5;
        if (k.spill) m *= C.spill ?? 1.15;
        if (q.has('ripe')) {
          if (ripe && (k.bind || k.big)) m *= C.ripeMul ?? 1.8;
          if (!ripe && k.bind) m *= C.unripeBind ?? 0.6;
        }
        if (q.has('tease') && S.density < (C.teaseUntil ?? 800)) {
          if (k.tempt) m *= C.teaseTempt ?? 1.6;
          if (k.bind) m *= C.teaseBind ?? 0.65;
        }
      }
      // まわり
      if (k.bind && binds >= 1 && P.role !== 'binder') m *= C.otherBinding ?? 0.6;
      if (k.bind && binds >= 2) m *= C.manyBinding ?? 0.5;
      if (q.has('loner') && S.adjacent >= 2) {
        if (k.bind || k.attack) m *= 0.5;
        if (k.ranged || k.spill) m *= 1.8;
      }
      if (q.has('crowd') && S.adjacent >= 1 && k.bind) m *= C.crowd ?? 1.5;
      if (q.has('opportunist') && S.weak) {
        if (k.special) m *= 1.4;
        if (k.bind) m *= 1.3;
      }
      a.weight *= Math.max(C.minMul ?? 0.05, m);
    }
  },

  /** 雫を拾いに行きやすさ（combatSpill.spillSeekPlan に掛ける）と、届く範囲の上乗せ */
  brainSeek(e) {
    const C = BR(this);
    if (!C.enabled || !e) return { mul: 1, range: 0 };
    const P = brainOf(e.speciesId);
    const S = this.brainScene();
    let mul = P.seek ?? 1;
    let range = P.role === 'collector' ? 2 : 0;
    if (P.quirks.includes('hunter')) { mul *= 1.4; range += 2; }
    if (S.limit) mul *= C.limit?.seek ?? 1.8;        // 収穫の時間：落ちたものは、すぐ拾う
    if (S.spillNearHero) mul *= C.denySeek ?? 1.4;   // 主人公が拾い戻せる所にある：横取り
    if ((this.brainPlan?.binds ?? 0) >= 1 && P.role !== 'binder') mul *= 1.3;   // 拘束はまかせて、拾う
    return { mul, range };
  },

  /** 予告づくりの始め・終わり（planIntents から） */
  brainPlanStart() {
    this.brainPlan = { binds: 0, scene: null };
  },
  brainPlanNote(e) {
    if (this.brainPlan && e?.intent?.kind === 'bind') this.brainPlan.binds += 1;
  },
  brainPlanEnd() {
    this.brainPlan = null;
  }
};
