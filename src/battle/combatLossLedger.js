// File: src/battle/combatLossLedger.js
// 奪われたものの台帳（2026-12-04）：この冒険で、誰に・何を奪われたか。負けたときの回想の 2 枚目で見せる（ui/defeatRecapView.js）
//   save.currentRun.lossLedger（冒険ごと。新しい冒険で消える）
//     girls[speciesId]：name・color・exp（吸った経験値。拾ったこぼれも）・climaxes（果てさせた回数）・stats（吸った能力）・items（拾ったスキル・ノード）
//     weak[id]：この冒険で深まった弱さ（%）／stats[label]：この冒険で失って、拠点でも戻らない能力の合計
//   記録するところ：gainDrainExperience（combatBind）・climaxStart（combatClimax）・gainWeakness・lossPopup（combatWeakness）・harvestTake（combatHarvest）・spillPick（combatSpill）
import { WEAKNESSES } from '../data/weaknesses.js';

export const lossLedgerMethods = {
  ledger() {
    const run = this.save.currentRun;
    run.lossLedger ??= { girls: {}, weak: {}, stats: {} };
    return run.lossLedger;
  },

  ledgerGirl(u) {
    if (!u?.speciesId || u.kind === 'adventurer' || u.kind === 'npc') return null;
    const L = this.ledger();
    const g = (L.girls[u.speciesId] ??= { name: u.name, color: this.theme?.(u)?.main ?? '#ff4fa3', exp: 0, climaxes: 0, stats: {}, items: [] });
    return g;
  },

  /** 吸われた経験値（主人公の EXP の量で） */
  ledgerExp(u, amt) {
    if (!(amt > 0)) return;
    const g = this.ledgerGirl(u);
    if (g) g.exp += Math.round(amt);
  },

  /** 果てさせられた（その瞬間に、責めていた子たち） */
  ledgerClimax(units) {
    for (const u of new Set(units)) { const g = this.ledgerGirl(u); if (g) g.climaxes += 1; }
  },

  /** 深まった弱さ（この冒険の合計） */
  ledgerWeak(id, gain) {
    if (!(gain > 0) || !WEAKNESSES[id]) return;
    const L = this.ledger();
    L.weak[id] = Math.round(((L.weak[id] ?? 0) + gain) * 100) / 100;
  },

  /** 失った能力（合計と、吸った子の分。label・unit は lossPopup の見出しと単位）。back：拠点でただで戻る物（合計には入れない） */
  ledgerStat(label, amt, unit = '', u = null, { back = false } = {}) {
    if (!(amt > 0) || !label) return;
    const key = `${label}	${unit}`;   // 見出しと単位（回想で「胸への抵抗 -3%」）
    const L = this.ledger();
    if (!back) L.stats[key] = (L.stats[key] ?? 0) + amt;
    const g = u ? this.ledgerGirl(u) : null;
    if (g) g.stats[key] = (g.stats[key] ?? 0) + amt;
  },

  /** 拾われたスキル・ノード・レアスキル */
  ledgerItem(u, name) {
    const g = this.ledgerGirl(u);
    if (g && name && g.items.length < 12) g.items.push(name);
  },

  /** 回想に渡す形（経験値の多い順。合計と割合も） */
  ledgerSummary() {
    const L = this.save.currentRun.lossLedger;
    if (!L) return null;
    const girls = Object.entries(L.girls).map(([id, g]) => ({ id, ...g })).filter((g) => g.exp > 0 || g.climaxes > 0 || g.items.length || Object.keys(g.stats).length);
    const total = girls.reduce((a, g) => a + g.exp, 0);
    girls.sort((a, b) => b.exp - a.exp || b.climaxes - a.climaxes);
    const statList = (o) => Object.entries(o ?? {}).map(([k, amt]) => { const [label, unit = ''] = k.split('	'); return { label, unit, amt: Math.round(amt) }; });
    for (const g of girls) { g.share = total > 0 ? g.exp / total : 0; g.stats = statList(g.stats); }
    const weak = Object.entries(L.weak).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([id, pct]) => ({ id, label: WEAKNESSES[id]?.label ?? id, color: WEAKNESSES[id]?.color ?? '#ff4fa3', pct }));
    const stats = statList(L.stats);
    if (!girls.length && !weak.length && !stats.length) return null;
    return { girls, total, weak, stats };
  }
};
