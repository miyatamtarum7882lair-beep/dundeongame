// File: src/battle/refill.js
// 拠点の「補充の箱」：持っている道具が、決めた数より少なければ、その数にする（多く持っていれば、そのまま）。
//   決めた数は、勇者のスキルウェブ「補充の心得」の段で増える（balance.js の refill）。何度調べても、決めた数より増えない
import { ITEMS } from '../data/shopCatalog.js';
import { invasionOf } from '../data/lewdAllies.js';

/** いまの補充の目安 { 道具の ID: 数 } */
export function refillTargets(p, B) {
  const lv = Math.max(0, Math.min(B.refill.length - 1, p?.baseUpgrades?.refill ?? 0));
  const cut = invasionOf(p, B).fx?.supplyCut ?? 0;   // 拠点の浸食（2026-12-10。data/lewdAllies.js）：補充の箱が、彼女たちのものに
  if (!cut) return B.refill[lv];
  return Object.fromEntries(Object.entries(B.refill[lv]).map(([id, n]) => [id, Math.max(0, n - cut)]));
}

/**
 * 補充する。補充した道具の一覧を返す（[{ id, name, before, after }]。足りていれば空）
 */
export function refillItems(p, B) {
  p.consumables ??= {};
  const out = [];
  for (const [id, n] of Object.entries(refillTargets(p, B))) {
    const before = p.consumables[id] ?? 0;
    if (before >= n) continue;
    p.consumables[id] = n;
    out.push({ id, name: ITEMS[id]?.name ?? id, before, after: n });
  }
  return out;
}
