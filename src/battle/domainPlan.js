// File: src/battle/domainPlan.js
// 蜜室の間取り（data/domainPlans.js）の計算（2026-12-31。docs/girl-domains.md）：点 → ふえた部屋 → その子の蜜室が、どう変わるか
//   点は persistent.domainPlans[子] = { door, floor, inner }（無ければ 0）。いちばん後の部屋の点で止まる（周回は無い）。画面も、戦いの場面も知らない
import { girlDomainOf } from '../data/girlDomains.js';
import { PLAN_ROOMS, PLAN_ROWS, planExtraTrait, planRoomsOf } from '../data/domainPlans.js';

const cfg = (B) => B.girlDomain.plan;
export const PLAN_ROW_IDS = Object.keys(PLAN_ROWS);

/** その段に、いまある点 */
export const planPts = (p, speciesId, row) => Math.max(0, Number(p?.domainPlans?.[speciesId]?.[row]) || 0);
/** その段で、ふえた部屋の数 */
export const planRow = (p, speciesId, row, B) => cfg(B).need[row].filter((n) => planPts(p, speciesId, row) >= n - 1e-9).length;
/** ふえた部屋の数：{ door, floor, inner, n 合計, full 8 部屋そろった } */
export function planOpen(p, speciesId, B) {
  const o = Object.fromEntries(PLAN_ROW_IDS.map((row) => [row, planRow(p, speciesId, row, B)]));
  o.n = o.door + o.floor + o.inner;
  o.full = o.n >= PLAN_ROOMS.length;
  return o;
}

/** 点を足す。新しくふえた部屋の並び（name・effect つき。最後の 1 部屋でそろったら、いちばん後ろに { full: true, trait }） */
export function addPlanPoints(p, speciesId, row, n, B) {
  const need = cfg(B).need[row];
  if (!need || !(n > 0)) return [];
  const was = planRow(p, speciesId, row, B), st = ((p.domainPlans ??= {})[speciesId] ??= {});
  st[row] = Math.min(need[need.length - 1], planPts(p, speciesId, row) + n);
  const now = planRow(p, speciesId, row, B);
  if (now <= was) return [];
  const rooms = planRoomsOf(speciesId, cfg(B)).filter((r) => r.row === row && r.n >= was && r.n < now);
  return planOpen(p, speciesId, B).full ? [...rooms, { full: true, trait: planExtraTrait(speciesId) }] : rooms;
}

/** 効き目の数値：間取りで lv 段よくなった分を、もとの数値に重ねる */
export function traitNums(B, trait, lv = 0) {
  const base = B.girlDomain.traits[trait] ?? {}, ups = cfg(B).ups[trait] ?? [];
  return lv > 0 && ups.length ? { ...base, ...ups[Math.min(lv, ups.length) - 1] } : base;
}

/** その子の蜜室の、いまの中身（開くときに 1 回だけ決める。開いているあいだにふえた部屋は、次に開いたときから） */
export function domainSpecOf(p, speciesId, B) {
  const C = B.girlDomain, P = cfg(B), D = girlDomainOf(speciesId), o = planOpen(p, speciesId, B), up = {}, [a, b = a] = D.traits;
  if (o.floor >= 1) up[a] = 1;
  if (o.floor >= 2) up[b] = (up[b] ?? 0) + 1;
  return {
    traits: o.full ? [...D.traits, planExtraTrait(speciesId)] : D.traits, up,
    pull: o.door >= 1 ? P.pull : 0, veil: o.door >= 2 ? P.veil : C.veil, soon: o.door >= 3 ? P.soon : 1,
    power: o.inner >= 1 ? P.power : 0, webBoost: o.inner >= 2 ? P.webBoost : C.webBoost, wide: o.inner >= 3
  };
}

/** 図鑑の見取り図に描くもの：8 部屋（open ふえた・next その段で次にふえる・left あと何回か・k たまった割合）と、段ごとの数 */
export function planView(p, speciesId, B) {
  const need = cfg(B).need, G = cfg(B).gain, per = { door: G.caught, floor: G.spill, inner: G.climax }, o = planOpen(p, speciesId, B);
  const rooms = planRoomsOf(speciesId, cfg(B)).map((r) => ({ ...r, open: r.n < o[r.row], next: r.n === o[r.row], left: Math.max(0, Math.ceil((need[r.row][r.n] - planPts(p, speciesId, r.row)) / per[r.row])), from: r.n ? need[r.row][r.n - 1] : 0, need: need[r.row][r.n] }));
  for (const r of rooms) r.k = r.open ? 1 : r.next ? Math.max(0, Math.min(1, (planPts(p, speciesId, r.row) - r.from) / (r.need - r.from))) : 0;
  return { rooms, open: o.n, total: PLAN_ROOMS.length, full: o.full, extra: planExtraTrait(speciesId), rows: Object.fromEntries(PLAN_ROW_IDS.map((row) => [row, { n: o[row], of: need[row].length }])) };
}
