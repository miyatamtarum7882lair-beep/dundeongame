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

// 自動振り分け（2026-12-04）：使ってよい雪辱ポイント（いまの rp × frac）の中で、1 段ずつ「重みに対して、いちばん遅れている」ものを上げる。
//   遅れ = いまの段 ÷ 上限 ÷ 重み（同じなら、安いほう）。上限・入れない（skip）・払えないものは飛ばす。
//   方針（TRAIN_AUTO_MODES）：均等／我慢を厚く／抵抗を厚く。方針と入れないものは p.heroTrain.auto に残る
export const TRAIN_AUTO_MODES = {
  even: { label: '均等に', w: { maxMp: 1, guard: 1 } },
  mp: { label: '我慢を厚く', w: { maxMp: 3, guard: 1 } },
  guard: { label: '抵抗を厚く', w: { maxMp: 1, guard: 3 } }
};

export function trainAutoState(p) {
  const t = trainState(p);
  t.auto ??= { mode: 'even', skip: [] };
  if (!TRAIN_AUTO_MODES[t.auto.mode]) t.auto.mode = 'even';
  t.auto.skip = (t.auto.skip ?? []).filter((k) => TRAIN_KEYS.includes(k));
  return t.auto;
}

/** 自動振り分け。{ mode, skip, frac（0〜1：使う割合） }。返り値 { spent, ups：{ key: 上がった段 }, n } */
export function autoTrain(p, B, { mode, skip, frac = 1 } = {}) {
  const A = trainAutoState(p);
  const M = TRAIN_AUTO_MODES[mode ?? A.mode] ?? TRAIN_AUTO_MODES.even;
  const off = new Set(skip ?? A.skip);
  const keys = TRAIN_KEYS.filter((k) => !off.has(k));
  let budget = Math.floor((p.rp ?? 0) * Math.max(0, Math.min(1, frac)));
  const ups = {};
  let spent = 0;
  let n = 0;
  for (let guard = 0; guard < 100000; guard++) {
    let best = null;
    for (const key of keys) {
      const C = trainCfg(B, key);
      const lv = trainLv(p, key);
      if (lv >= C.max) continue;
      const cost = trainCost(B, key, lv);
      if (cost > budget || cost > (p.rp ?? 0)) continue;
      const w = key === 'maxMp' ? M.w.maxMp : M.w.guard;
      const lag = lv / C.max / w;
      if (!best || lag < best.lag - 1e-9 || (Math.abs(lag - best.lag) <= 1e-9 && cost < best.cost)) best = { key, lag, cost };
    }
    if (!best) break;
    const r = buyTrain(p, B, best.key, 1);
    if (!r.n) break;
    budget -= r.spent;
    spent += r.spent;
    ups[best.key] = (ups[best.key] ?? 0) + 1;
    n += 1;
  }
  return { spent, ups, n };
}
