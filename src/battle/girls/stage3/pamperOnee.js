// File: src/battle/girls/stage3/pamperOnee.js
// ひとりじめのお姉さん（docs/stage3/design.md 5-11）のしくみ。彼女にしか、癒やされなくなる（負けの証は付けない）
//   依存（pamperOnee.depend。0〜100、主人公につく）：抱きしめて癒やす（pmpHeal。我慢が healRate 戻る）+heal・よしよし +hit
//   依存が高いほど、ほかの回復（アイテム・スキル・倒したときの一息）が効きにくい（100 で ×(1 - healCutAtMax)）。combat.healMul
//   リアルタイム：この階で会ったあと、彼女の姿が見えないあいだ、寂しさで我慢が削れる（依存が高いほど速い）
//   膝枕（誘い・得意技の前）：眠ってしまい（2 ターン動けない）、眠っているあいだ、隣で吸われる
import { STAGE3_DIALOGUE } from '../../../data/dialogue/stage3.js';
import { webCfg } from '../../skillTree.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { addMeter, pick } from '../common.js';

const ID = 'pamperOnee';
const K = 'pamperOnee.depend';
const SYS = STAGE3_DIALOGUE[ID].sys;
const cfg = (c) => webCfg(c.p, ID, c.B).depend;   // スキルウェブの cfg の効果を重ねた数値（battle/skillTree.js）

export const dependOf = (c) => c.meter(K);

/** ほかの回復の効き目（依存が高いほど弱い）。依存が無ければ 1 */
export function pamperHealMul(c) {
  const n = c.meter?.(K) ?? 0;
  return 1 - cfg(c).healCutAtMax * Math.min(1, n / 100);
}

export const pamperOneeKit = {
  id: ID,

  skillHit(e, pl) {
    const C = cfg(this);
    const { skillId } = pl;
    if (skillId === 'pmpHeal') {
      const hs = this.hs;
      const add = Math.min(hs.maxMp - hs.mp, Math.round(hs.maxMp * C.healRate));   // 彼女の癒やしは、依存で弱くならない
      hs.mp += add;
      const hb = this.body(this.exp.hero);
      if (add > 0) this.fx({ type: 'damage', delay: 0.3, x: hb.x, y: this.head(this.exp.hero).y - 40, text: `我慢 +${add}`, style: 'heal' });
      addMeter(this, K, C.heal, { max: 100, label: '依存', color: '#ffd6a0', popupAt: 5 });
      this.speak(e, pick(SYS.heal));
    }
    if (skillId === 'pmpPat' || skillId === 'pmpCoo') addMeter(this, K, C.hit, { max: 100, label: '依存', color: '#ffd6a0', popupAt: 5 });
    if (skillId === 'pmpAsk') this.handleEvents(this.conditions.addStatus('charmed', 2), e, skillId);   // 膝枕：眠ってしまう
  },

  /** 眠っている（動けない）あいだ、隣で吸われる */
  turnEnd() {
    const hero = this.exp.hero;
    if (!hero || this.bound || !this.conditions.has('charmed')) return;
    const e = this.exp.units.find((u) => u.kind === 'enemy' && u.speciesId === ID && u.hp > 0 && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1);
    if (e) this.gimmickDrain(e, 0.05, 'foot', '膝枕のまま');
  },

  /** リアルタイム：この階で会ったあと、姿が見えないと、寂しさで我慢が削れる */
  realtime(dt) {
    const n = dependOf(this);
    const hero = this.exp.hero;
    if (!(n > 0) || !hero || this.bound || this.solo || this.defeated || this.climax.isClimax()) return;
    const e = this.exp.units.find((u) => u.kind === 'enemy' && u.speciesId === ID && u.hp > 0);
    if (!e) return;
    if (this.exp.map.isVisible(e.tx, e.ty)) { e.pmpMet = true; this.pmpLonelyCarry = 0; return; }
    if (!e.pmpMet) return;
    this.pmpLonelyCarry = (this.pmpLonelyCarry ?? 0) + this.hs.maxMp * cfg(this).lonelyPerSec * (0.2 + n / 100) * dt * this.defMul({ soft: true });
    const lose = Math.min(this.mpRoom(), this.afterglowCut(Math.floor(this.pmpLonelyCarry)));
    if (lose > 0) {
      this.pmpLonelyCarry -= lose;
      this.hs.mp -= lose;
      if (Math.random() < 0.05) {
        const hb = this.body(hero);
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 50, text: '（……さみしい）', color: '#ffd6a0', size: 14, life: 1.2, rise: 10 });
      }
    }
  },

  weights(e, actions, dist) {
    const low = this.hs.mp <= this.hs.maxMp * 0.35;
    const n = dependOf(this);
    for (const a of actions) {
      if (a.skillId === 'pmpHeal') a.weight *= low ? 3 : 1.2;
      if (a.skillId === 'pmpAsk') a.weight *= low ? 2.5 : 0.6;
      if (a.skillId === 'pmpBig') a.weight = n >= 80 && dist <= 1 ? a.weight * 4 : 0;
    }
  },

  killed(e) {
    this.speak(e, SYS.killed);
  }
};
