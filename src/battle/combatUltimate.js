// File: src/battle/combatUltimate.js
// Combat のメソッド群：最上位技。combat.js から Combat.prototype へ取り込む。
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { isEvolved } from './skillEvolution.js';
import { ULTIMATE_BY_RACE } from '../data/ultimateSkills.js';
import { raceLevelOf } from './enemyPerks.js';
import { conditionOfRace } from './economy.js';
import { ATTRS } from '../data/enemies.js';

export const ultimateMethods = {
  // ---- 最上位技 ----
  // 上位技を覚えていて、それが「改」になり、レベルが届いている
  ultimateReady(e) {
    const ult = ULTIMATE_BY_RACE[e?.speciesId];
    if (!ult) return false;
    // 種族レベル 100：ほかの条件なしに、最上位技がひらいている
    const byRace = raceLevelOf(this.p, e.speciesId) >= this.B.raceLevel.ultimateAt;
    const adv = ENEMIES_BY_ID[e?.speciesId]?.advancedSkill;
    if (!byRace && (!adv || !e.advancedSkillUnlocked)) return false;
    if (!byRace && (!isEvolved(this.p, e.speciesId, adv) || (e.level ?? 1) < this.B.ultimate.minLevel)) return false;
    // はじめて使えるようになった：お知らせ（種族ごとに1回）
    this.p.ultimateKnown ??= {};
    if (!this.p.ultimateKnown[e.speciesId]) {
      this.p.ultimateKnown[e.speciesId] = true;
      this.emit('log', 'ultimateUnlocked', { name: e.name, skill: ult.name });
      if (this.exp.units.includes(e)) {
        const h = this.head(e);
        this.fx({ type: 'callout', x: this.body(e).x, y: h.y - 70, text: `最上位技「${ult.name}」を会得した`, color: '#ffd36b', size: 22, life: 2.6, rise: 12 });
        this.fx({ type: 'burst', x: this.body(e).x, y: h.y, shapes: ['star', 'heart'], colors: ['#ffd36b', this.theme(e).main, '#ffffff'], count: 30, speed: [80, 220], size: [6, 11], life: 1.2, gravity: -40, glow: true });
        this.emit('se', { id: 'ultimateCharge', tx: e.tx, ty: e.ty });
      }
      this.emit('persist');
    }
    return true;
  },

  // 最上位技を受けた：魅了され、そのまま抱きつかれることがある
  ultimateAftermath(e) {
    const U = this.B.ultimate;
    e.ultimateCdTurn = this.exp.turnCount + U.cooldownTurns;
    if (this.defeated || this.bound) return;
    this.handleEvents(this.conditions.addStatus('charmed', U.charmTurns), e, null);
    // 蓄積デバフがどっと溜まり、その部位の耐性が下がる（永続）
    const cid = conditionOfRace(e.speciesId);
    if (cid && U.condGain) this.handleEvents(this.conditions.gain(cid, U.condGain, { floorKey: this.floorKey() }), e, null);
    const attr = this.attrOf(e.speciesId);
    const a = attr === 'all' ? 'mouth' : attr;
    if (U.resistDrop && this.p.resistances[a] !== undefined) {
      const cur = this.p.resistances[a];
      this.p.resistances[a] = Math.max(this.B.resist.floor, cur - U.resistDrop);
      if (this.p.resistances[a] !== cur) this.emit('log', 'resistDown', { attr: ATTRS[a]?.label ?? a, from: cur, to: this.p.resistances[a] });
    }
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(this.exp.hero).y - 150, text: '（最上位技の余韻で……体に、力が入らない）', color: '#ffd36b', size: 18, life: 2.0 });
    const bindId = ENEMIES_BY_ID[e.speciesId]?.bindSkills?.find((id) => SKILL_DEFS[id]);
    if (bindId && Math.random() < U.bindChance && this.exp.units.includes(e)) {
      this.later(1.0, () => {
        if (this.bound || this.defeated || !this.exp.units.includes(e)) return;
        if (chebyshev(e.tx, e.ty, this.exp.hero.tx, this.exp.hero.ty) > 1) this.pullToward(e, true);
        if (chebyshev(e.tx, e.ty, this.exp.hero.tx, this.exp.hero.ty) > 1) return;
        this.speak(e, 'ふふ……このまま、抱きしめてあげる♡');
        this.startBound(e, bindId, true, { answer: 'timeout', drainMul: U.bindDrainMul ?? 1.5 });
      });
    }
  },
};
