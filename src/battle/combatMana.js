// File: src/battle/combatMana.js
// 魔力の出入りをまとめる。我慢（mp）や経験値で不足分をまかなわない。
import { MANA_SKILLS } from '../data/manaSkills.js';
import { manaCostMul, manaPerTurn } from './heroBonus.js';
import { SPILL_LOOK } from './spill/common.js';

export const manaMethods = {
  skillMana(id) {
    if (id === 'deepBreath') return Math.max(1, Math.round(this.B.deepBreath.mana * manaCostMul(this.save, this.B)));
    return this.skillA(id).mana;
  },

  manaBlocked(id) {
    const missing = this.skillMana(id) - this.hs.mana;
    return missing > 0 ? `魔力が足りない（あと ${missing}）` : null;
  },

  // 対象・封印・残量を確かめたあと、武器技のレベルが上がる前に支払う。
  spendMana(id) {
    const cost = this.skillMana(id);
    if (!(cost <= this.hs.mana)) return 0;
    this.hs.mana -= cost;
    this.emit('manaSpent', { id, cost });
    return cost;
  },

  restoreMana(amount) {
    const h = this.hs;
    const gain = Math.max(0, Math.min(h.maxMana - h.mana, amount));
    h.mana += gain;
    return gain;
  },

  manaTick() {
    if (!this.bound) this.restoreMana(manaPerTurn(this.p, this.B));
  },

  drainMana(skillId) {
    return this.loseManaFraction(MANA_SKILLS[skillId]);
  },

  loseManaFraction(rate) {
    return this.loseMana(Math.round(this.hs.maxMana * (rate ?? 0)));
  },

  loseMana(amount) {
    const lost = Math.min(this.hs.mana, amount);
    if (!(lost > 0)) return 0;
    this.hs.mana -= lost;
    this.manaLossFx(lost);
    return lost;
  },

  // 冒険中の残量だけを動かす。置けないときは減らさない。
  spillMana(near) {
    if (!this.hs.mana) return null;
    const t = this.spillTiles(1, near)[0];
    if (!t) return null;
    const { spillMin, spillMax } = this.B.mana;
    const rate = spillMin + Math.random() * (spillMax - spillMin);
    const amt = Math.min(this.hs.mana, Math.round(this.hs.maxMana * rate));
    if (!amt) return null;
    this.hs.mana -= amt;
    const s = { x: t.x, y: t.y, kind: 'mana', amt, name: `魔力 -${amt}`, born: this.exp.turnCount, seed: Math.random() * 10 };
    this.spills().push(s);
    this.spillFlowFx(this.body(this.exp.hero), t, s.kind, 0.3);
    this.manaLossFx(amt, true);
    this.emit('persist');
    return s;
  },

  manaLossFx(amount, spilled = false) {
    const hero = this.exp.hero;
    const text = `魔力 -${amount}`;
    this.fx({ type: 'callout', x: this.body(hero).x - 98, y: this.head(hero).y - (spilled ? 76 : 44),
      text, color: SPILL_LOOK.mana.color, size: 18, life: 1.3, rise: 14 });
    this.emit('log', 'girlNote', { text: spilled ? `魔力がこぼれた（${text}）` : text });
  }
};
