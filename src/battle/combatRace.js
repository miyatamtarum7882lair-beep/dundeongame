// File: src/battle/combatRace.js
// Combat のメソッド群：種族レベル（enemyPerks.js の raceLevel。ゲームをまたいで残る）。
//   上がるきっかけ：絶頂させた・こすり合わせを完遂した・誘惑が成功した・ゲームオーバー・吸った経験値の累計
//   50 ごとに永続能力の枠がひらき、100 で最上位技がひらく。上限 1000
import { addRaceExp } from './enemyPerks.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { expNeeded } from './damage.js';
import { ULTIMATE_BY_RACE } from '../data/ultimateSkills.js';

export const raceMethods = {
  /**
   * 種族レベルの点数を足す。unit を渡すと、上がったときにその子の上（拘束中はチャームポイントの絵の上）に出す
   * @param {object|string} who 敵ユニット、または種族ID
   * @param {number} pts
   */
  raceGain(who, pts) {
    if (!(pts > 0)) return null;
    const unit = typeof who === 'string' ? null : who;
    const raceId = unit ? unit.speciesId : who;
    if (!raceId) return null;
    pts *= this.teachCatchUpMul?.(raceId) ?? 1;   // まわりの子より低いほど、伸びが速い（すぐ追いつく）
    const res = addRaceExp(this.p, raceId, pts, charmAttrsOf(raceId), this.B);
    if (res.events.length) this.perkEvents(res.events, unit);
    if (res.gained > 0) {
      // 経験値のポップアップに合わせて「種族レベルが上がった！」
      const shown = unit && this.exp.units.includes(unit);
      if (shown) {
        this.emit('raceLevelUp', { unit, raceId, level: res.level, gained: res.gained, bound: Boolean(this.bound?.binders.some((b) => b.unit === unit)) });
        if (!this.bound?.binders.some((b) => b.unit === unit)) {
          const h = this.head(unit);
          this.fx({ type: 'callout', delay: 0.25, x: h.x, y: h.y - 56, text: `種族レベルが上がった！ Lv${res.level}`, color: '#ffd36b', size: 18, life: 1.8, rise: 14 });
        }
      }
      this.emit('persist');
    }
    if (res.ultimate) this.raceUltimateUnlocked(raceId, unit);
    return res;
  },

  // 吸った経験値の累計：主人公の「次のレベルまでの経験値」の割合で数える（レベルが高くても低くても同じ伸び方）
  raceGainFromDrain(unit, amount) {
    if (!(amount > 0) || !unit) return;
    const ref = Math.max(1, this.B.battle.exp.ref ?? expNeeded(this.hs.level, this.B));
    this.raceGain(unit, (amount / ref) * this.B.raceLevel.ptsPerHeroLevel);
  },

  // 種族レベル 100：最上位技がひらく
  raceUltimateUnlocked(raceId, unit = null) {
    const ult = ULTIMATE_BY_RACE[raceId];
    if (!ult) return;
    this.p.ultimateKnown ??= {};
    this.p.ultimateKnown[raceId] = true;
    this.emit('log', 'raceUltimate', { name: unit?.name ?? raceId, skill: ult.name, level: this.B.raceLevel.ultimateAt });
    if (unit && this.exp.units.includes(unit)) {
      const h = this.head(unit);
      this.fx({ type: 'callout', delay: 0.6, x: this.body(unit).x, y: h.y - 90, text: `種族レベル ${this.B.raceLevel.ultimateAt}：最上位技「${ult.name}」がひらいた`, color: '#ffd36b', size: 22, life: 2.6, rise: 12 });
      this.fx({ type: 'burst', delay: 0.6, x: this.body(unit).x, y: h.y, shapes: ['star', 'heart'], colors: ['#ffd36b', this.theme(unit).main, '#ffffff'], count: 30, speed: [80, 220], size: [6, 11], life: 1.2, gravity: -40, glow: true });
      this.emit('se', { id: 'ultimateCharge', tx: unit.tx, ty: unit.ty, delay: 0.6 });
    }
    this.emit('persist');
  }
};
