// File: src/battle/girls/stage3/shrinkWitch.js
// 小さくする魔女（docs/stage3/design.md 5-12）のしくみ。小さくして、大きなお尻の下に
//   縮める魔法（shrShrink・誘いが当たる）：主人公が shrink.turns ターン小さくなる（負けの証「縮みぐせ」で +2）。run.shrinkUntil
//     小さいあいだ：ドット絵が小さい（dungeonView）・まわりのすべての子の吸う量 +drainUp（combatWeakness.weakDrainMul）
//   得意技「お尻の下の世界」は、小さいときだけ
//   負けの証：小さいまま彼女で果てると「縮みぐせ」（冒険を始めるとき、1 階のあいだ小さいまま）
//   こぼれ拘束「お尻の下で、ぜんぶこぼす」（2026-11-29。shrSpillBind）：小さいときだけ。小さいあいだのこぼれ拘束は、だれのものでもとても強い（combatSpill.spillBindSecond）。
//     彼女自身の拘束なら、さらに強い（spillBind.small.witch：1 秒ごと・多く・長く・遠くの子まで呼ぶ）。拘束しているあいだは、小さいまま戻らない
import { STAGE3_DIALOGUE } from '../../../data/dialogue/stage3.js';
import { webCfg } from '../../skillTree.js';
import { pick } from '../common.js';

const ID = 'shrinkWitch';
const SYS = STAGE3_DIALOGUE[ID].sys;
const cfg = (c) => webCfg(c.p, ID, c.B).shrink;   // スキルウェブの cfg の効果を重ねた数値（battle/skillTree.js）

/** 主人公が、いま小さいか */
export function heroSmall(c) {
  return (c.save.currentRun.shrinkUntil ?? -1) >= (c.exp?.turnCount ?? 0);
}

export function shrinkHero(c, e, turns = cfg(c).turns) {
  const run = c.save.currentRun;
  const n = turns + (c.markAdd?.('shrinkTurns') ?? 0);
  run.shrinkUntil = Math.max(run.shrinkUntil ?? -1, (c.exp.turnCount ?? 0) + n);
  const hero = c.exp.hero;
  const hb = c.body(hero);
  c.fx({ type: 'swirl', x: hb.x, y: hb.y - 20, shapes: ['star', 'heart'], colors: ['#b48cff', '#ffffff'], count: 18, r0: 80, r1: 6, turns: 1.2, life: 0.8, size: [4, 8], glow: true });
  c.fx({ type: 'callout', se: ['shrinkDown', 0.8], x: hb.x, y: c.head(hero).y - 90, text: `小さくされた……（${n} ターン）`, color: '#b48cff', size: 20, life: 1.8, wobble: 0.06 });
  if (e) c.speak(e, pick(SYS.shrink));
  c.emit('log', 'girlNote', { text: `小さくする魔女の魔法で、${n} ターン小さくなった（まわりの子に吸われやすい）` });
  c.exp.refresh?.();
}

export const shrinkWitchKit = {
  id: ID,

  skillHit(e, pl) {
    if (pl.skillId === 'shrShrink' || pl.skillId === 'shrAsk') shrinkHero(this, e);
  },

  choice(e, skillId, answer) {
    if (answer === 'accept') shrinkHero(this, e);
  },

  /** 小さいまま、彼女で果てた：負けの証「縮みぐせ」 */
  climaxStart() {
    if (heroSmall(this) && this.climaxBinders?.().some((b) => b.unit?.speciesId === ID)) this.gainMark('shrinkWitch', 1, { delay: 1.4 });
  },

  /** 彼女のこぼれ拘束（小さいとき）：とても強い */
  spillBindMod(e) {
    if (!heroSmall(this)) return null;
    const W = this.B.girls.soleImp.spill.spillBind.small?.witch ?? {};
    return { nAdd: W.nAdd ?? 0, everySec: W.everySec ?? null, secAdd: W.secAdd ?? 0, callRange: W.callRange ?? 0 };
  },

  /** こぼれ拘束が始まった：まわりの子を呼ぶ（拾いに来る） */
  bindStart(e) {
    if (!this.bound?.spill || this.bound.spill.by !== e.id || !heroSmall(this)) return;
    const range = (this.B.girls.soleImp.spill.spillBind.seekRange ?? 10) + (this.B.girls.soleImp.spill.spillBind.small?.witch?.callRange ?? 0);
    let n = 0;
    for (const u of this.exp.units) if (u !== e && u.kind === 'enemy' && u.hp > 0 && Math.max(Math.abs(u.tx - e.tx), Math.abs(u.ty - e.ty)) <= range) { u.lured = true; n += 1; }
    const b = this.body(e);
    this.fx({ type: 'swirl', x: b.x, y: b.y - 20, shapes: ['star', 'heart'], colors: ['#b48cff', '#ff6fb8', '#ffffff'], count: 24, r0: 120, r1: 10, turns: 1.4, life: 1.0, size: [5, 9], glow: true });
    this.later(1.0, () => { if (this.exp.units.includes(e)) this.speak(e, n ? 'みなさん、いらっしゃい。……小さな子から、こぼれ放題よ♡' : 'ほら、こんなにこぼれて。……小さいと、止められないのね'); });
  },

  /** 彼女にこぼれ拘束されているあいだは、小さいまま */
  turnEnd() {
    const by = this.bound?.spill && this.bound.binders.some((b) => b.unit?.speciesId === ID && b.unit.id === this.bound.spill.by);
    if (by && heroSmall(this)) this.save.currentRun.shrinkUntil = Math.max(this.save.currentRun.shrinkUntil ?? -1, (this.exp.turnCount ?? 0) + 1);
  },

  weights(e, actions, dist) {
    const small = heroSmall(this);
    for (const a of actions) {
      if (a.skillId === 'shrSpillBind') a.weight *= small ? 4 : 0;   // 小さいときだけ。こぼれ拘束
      if (a.skillId === 'shrBind' && small) a.weight *= 0.25;
      if (a.skillId === 'shrShrink') a.weight *= small ? 0 : 2.5;
      if (a.skillId === 'shrBig') a.weight = small && dist <= 1 ? a.weight * 5 : 0;
      if (a.category === 'bind') a.weight *= small ? 2 : 0.6;
    }
  },

  killed(e) {
    this.speak(e, SYS.killed);
  }
};
