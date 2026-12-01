// File: src/battle/debuffSynergy.js
// 女の子どうしの相乗効果（数値は balance.js の debuffSynergy）
//   ・連鎖発症：蓄積デバフが発症すると、同じ階にいるほかの子の蓄積ゲージも chainGain 溜まる（combatEnemy.handleEvents）
//   （2026-12-01：系統の共鳴・虜の名・噂の共有は、永続デバフの作り直し（docs/debuffs.md）で効き目が無くなっていたので消した）
//   synergyDrainMul は、エリートの昂り・美食家・群れの長（combatElite.eliteDrainMul）の入口として残す
import { CONDITIONS } from '../data/conditioning.js';

export const synergyMethods = {
  /** その子の吸う量の倍率（エリートの昂り・美食家・群れの長） */
  synergyDrainMul(u) {
    if (!u?.speciesId) return 1;
    return this.eliteDrainMul?.(u) ?? 1;
  },

  /** 連鎖発症：ある子の蓄積デバフが発症した。同じ階にいるほかの子の蓄積ゲージも溜まる（連鎖の連鎖はしない） */
  chainOnset(id) {
    const S = this.B.debuffSynergy;
    if (!S?.chainGain || this.chainBusy) return;
    this.chainBusy = true;
    try {
      const seen = new Set([id]);
      const hero = this.exp.hero;
      const hb = this.body(hero);
      const names = [];
      for (const u of this.exp.units) {
        if (u.kind !== 'enemy' || u.hp <= 0) continue;
        const cid = Object.keys(CONDITIONS).find((k) => CONDITIONS[k].source === u.speciesId);
        if (!cid || seen.has(cid)) continue;
        seen.add(cid);
        names.push(u.name);
        const ub = this.body(u);
        this.fx({ type: 'flow', delay: 0.3, from: { x: hb.x, y: hb.y - 20 }, to: { x: ub.x, y: ub.y - 30 }, shapes: ['heartLine', 'dot'], colors: [CONDITIONS[cid].color, '#ffd6ec'], count: 10, size: [4, 7], life: 0.6, glow: true });
        this.handleEvents(this.conditions.gain(cid, S.chainGain, { floorKey: this.floorKey() }), u, null);
      }
      if (names.length) this.emit('log', 'condChain', { cond: CONDITIONS[id]?.name ?? id, names: names.join('・') });
    } finally {
      this.chainBusy = false;
    }
  }
};
