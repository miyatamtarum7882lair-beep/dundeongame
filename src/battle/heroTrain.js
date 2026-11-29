// File: src/battle/heroTrain.js
// 鍛錬（2026-11-29。拠点の「鍛錬の柱」：ui/heroTrainView.js）：雪辱ポイントで、我慢の最大値と、部位への抵抗を上げる。数値は balance.heroTrain
//   我慢の最大値：1 段ごとに +maxMp.per（economy.applyBaseStats で、冒険の始めに足す）
//   部位への抵抗：1 段ごとに +guard.per %。その部位で吸われる量（我慢・経験値）が 100 / (100 + %) 倍（combatWeakness.weakDrainMul）。
//     抜け出すのに要るクリック数は変えない（耐性 resistances とは別の値）
//   どちらも、まき散らしでこぼれる（combatSpill.spillStatTry）。女の子に拾われると、その段を失う
export const TRAIN_PARTS = ['mouth', 'bust', 'hip', 'foot', 'hand'];
export const TRAIN_KEYS = ['maxMp', ...TRAIN_PARTS.map((a) => `guard.${a}`)];

export function trainState(p) {
  p.heroTrain ??= { maxMp: 0, guard: {} };
  p.heroTrain.guard ??= {};
  return p.heroTrain;
}

export function trainLv(p, key) {
  const t = trainState(p);
  return key === 'maxMp' ? t.maxMp ?? 0 : t.guard[key.slice(6)] ?? 0;
}

export function setTrainLv(p, key, v) {
  const t = trainState(p);
  const n = Math.max(0, Math.round(v));
  if (key === 'maxMp') t.maxMp = n;
  else t.guard[key.slice(6)] = n;
  return n;
}

export const trainCfg = (B, key) => (key === 'maxMp' ? B.heroTrain.maxMp : B.heroTrain.guard);

/** lv 段から 1 段上げるのに要る雪辱ポイント */
export function trainCost(B, key, lv) {
  const C = trainCfg(B, key);
  return Math.round(C.cost * (1 + C.costGrow * lv));
}

/** 雪辱ポイントで times 段まで上げる（足りない・上限なら、そこまで）。{ n：上がった段, spent } */
export function buyTrain(p, B, key, times = 1) {
  const C = trainCfg(B, key);
  let n = 0;
  let spent = 0;
  for (let i = 0; i < times; i++) {
    const lv = trainLv(p, key);
    if (lv >= C.max) break;
    const cost = trainCost(B, key, lv);
    if ((p.rp ?? 0) < cost) break;
    p.rp -= cost;
    setTrainLv(p, key, lv + 1);
    n += 1;
    spent += cost;
  }
  return { n, spent };
}

/** 鍛錬で足す、我慢の最大値 */
export const trainMaxMp = (p, B) => trainLv(p, 'maxMp') * (B.heroTrain?.maxMp?.per ?? 0);

/** 部位への抵抗（%） */
export const guardPct = (p, attr, B) => (trainState(p).guard[attr] ?? 0) * (B.heroTrain?.guard?.per ?? 0);

/** その部位で吸われる量の倍率（抵抗が高いほど小さい。0 にはならない） */
export function guardDrainMul(p, attr, B) {
  if (!attr || !TRAIN_PARTS.includes(attr)) return 1;
  return 100 / (100 + guardPct(p, attr, B));
}
