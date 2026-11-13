// File: src/battle/debuffSynergy.js
// 永続デバフの、女の子どうしの相乗効果（数値は balance.js の debuffSynergy）
//   ・系統の共鳴：同じ系統（data/enemyGroups.js）の子から刻まれた永続デバフが resonanceAt 個以上あると、
//                その系統の子は全員、吸う量 +resonancePer ×（個数 − resonanceAt + 1）（上限 resonanceCap）
//   ・虜の名：同じ系統の、別々の thrallAt 人以上に刻まれると、永続デバフ「◯◯の虜」。その系統の子すべてが、吸う量 ×thrallMul
//   ・噂の共有：自分の永続デバフを刻んだ子の rumorRange マス以内にいる子は、弱点を聞いている（吸う量 ×rumorMul）
//   ・連鎖発症：蓄積デバフが発症すると、同じ階にいるほかの子の蓄積ゲージも chainGain 溜まる（combatEnemy.handleEvents）
// 「刻まれた永続デバフ」は、その子が元の蓄積デバフの永続段階（conditioning）と、その子への負け癖（loseHabit）。
import { ENEMY_GROUPS } from '../data/enemyGroups.js';
import { CONDITIONS } from '../data/conditioning.js';

/** その子が刻んだ永続デバフの数（蓄積デバフの永続段階・負け癖。それぞれ 1 段以上で 1 つ） */
export function carvedCount(p, raceId) {
  let n = 0;
  for (const [id, st] of Object.entries(p?.conditioning ?? {})) {
    if ((st?.stage ?? 0) > 0 && CONDITIONS[id]?.source === raceId) n += 1;
  }
  if ((p?.debuffs?.loseHabit?.byRace?.[raceId] ?? 0) > 0) n += 1;
  return n;
}

/** 系統ごとの、刻まれた永続デバフの数と、刻んだ子の数 */
export function groupCarves(p) {
  const out = {};
  for (const [gid, g] of Object.entries(ENEMY_GROUPS)) {
    let count = 0;
    const girls = [];
    for (const m of g.members) {
      const n = carvedCount(p, m);
      if (n > 0) {
        count += n;
        girls.push(m);
      }
    }
    out[gid] = { id: gid, name: g.name, count, girls };
  }
  return out;
}

/** 系統の共鳴の倍率（その子が入っている系統のうち、いちばん強いもの） */
export function resonanceMul(p, raceId, B) {
  const S = B.debuffSynergy;
  if (!S) return 1;
  const all = groupCarves(p);
  let best = 1;
  for (const [gid, g] of Object.entries(ENEMY_GROUPS)) {
    if (!g.members.includes(raceId)) continue;
    const c = all[gid].count;
    if (c < S.resonanceAt) continue;
    best = Math.max(best, 1 + Math.min(S.resonanceCap, S.resonancePer * (c - S.resonanceAt + 1)));
  }
  return best;
}

/** 虜になっている系統（別々の thrallAt 人以上に刻まれた） */
export function thrallGroups(p, B) {
  const S = B.debuffSynergy;
  if (!S) return [];
  return Object.values(groupCarves(p)).filter((g) => g.girls.length >= S.thrallAt);
}

/** 虜の倍率（その子の系統が虜なら thrallMul） */
export function thrallMul(p, raceId, B) {
  const S = B.debuffSynergy;
  if (!S) return 1;
  return thrallGroups(p, B).some((g) => ENEMY_GROUPS[g.id].members.includes(raceId)) ? S.thrallMul : 1;
}

/** 系統の共鳴・虜を合わせた、その子の吸う量の倍率（噂の共有は位置が要るので combat 側） */
export function synergyRaceMul(p, raceId, B) {
  return resonanceMul(p, raceId, B) * thrallMul(p, raceId, B);
}

// ---- Combat のメソッド群（combat.js で取り込む）----
export const synergyMethods = {
  /** 相乗効果を合わせた、その子の吸う量の倍率（系統の共鳴・虜の名・噂の共有） */
  synergyDrainMul(u) {
    if (!u?.speciesId) return 1;
    return synergyRaceMul(this.p, u.speciesId, this.B) * this.rumorMul(u) * (this.eliteDrainMul?.(u) ?? 1)   // エリートの昂り・美食家・群れの長も
      * (this.duoAttrMul?.(u) ?? 1);   // 連携行動の永続デバフ（両耳疼き など）：その部位の子に、吸われやすい
  },

  /** 噂の共有：自分の永続デバフを刻んだ子が近くにいると、その子から弱点を聞いている */
  rumorMul(u) {
    const S = this.B.debuffSynergy;
    if (!S || !this.exp?.units) return 1;
    const teller = this.exp.units.find((x) => x !== u && x.kind === 'enemy' && x.hp > 0 && x.speciesId !== u.speciesId
      && Math.max(Math.abs(x.tx - u.tx), Math.abs(x.ty - u.ty)) <= S.rumorRange && carvedCount(this.p, x.speciesId) > 0);
    if (!teller) return 1;
    if (!u.rumorHeard) {
      u.rumorHeard = true;   // 1 回だけ、聞いたことを言う
      this.emit('log', 'rumorShared', { name: u.name, from: teller.name });
      this.later?.(0.3, () => {
        if (this.exp.units.includes(u)) this.speak(u, `${teller.name}から聞いたよ♡ ……ここ、弱いんでしょ？`);
      });
    }
    return S.rumorMul;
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
  },

  /** 虜の名：はじめて虜になった系統を知らせる（永続デバフが刻まれた演出） */
  checkThrall() {
    const p = this.p;
    if (!p?.debuffs) return;
    p.debuffs.thrallSeen ??= {};
    for (const g of thrallGroups(p, this.B)) {
      if (p.debuffs.thrallSeen[g.id]) continue;
      p.debuffs.thrallSeen[g.id] = true;
      this.emit('log', 'thrallNamed', { group: g.name, n: g.girls.length });
      this.deepenDebuff(`thrall:${g.id}`, `${g.name}の虜`);
    }
  }
};
