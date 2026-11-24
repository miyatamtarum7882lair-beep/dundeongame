// File: src/battle/weakness.js
// 永続デバフ「◯◯に弱い」の計算（画面に依存しない）。定義は data/weaknesses.js、数値は balance.js の weakness。
//   保存：persistent.weak[弱さのID] = %（7 なら +7%）。ゲームをまたいで残る。上限は無い
import { WEAKNESSES, ATTR_WEAKNESS } from '../data/weaknesses.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { SKILL_TREES } from '../data/skillTrees.js';
import { CLIMAX_KIND_WEAKNESS } from '../data/weaknesses.js';

const store = (p) => (p.weak ??= {});

/** 弱さ（%） */
export function weakPct(p, id) {
  return Math.max(0, Number(p?.weak?.[id]) || 0);
}

/** 弱さの倍率（14% → ×1.14） */
export function weakMul(p, id) {
  return 1 + weakPct(p, id) / 100;
}

/** 部位の弱さの倍率（部位の無い攻め・'all' は 1） */
export function attrWeakMul(p, attr) {
  const id = ATTR_WEAKNESS[attr];
  return id ? weakMul(p, id) : 1;
}

/** 弱さの合計（%）。イベントの専用デバフ（special）は数えない */
export function weakTotal(p) {
  return Object.keys(WEAKNESSES).filter((id) => !WEAKNESSES[id].special).reduce((s, id) => s + weakPct(p, id), 0);
}

/** その専用デバフを持っているか */
export const hasSpecialWeakness = (p, id) => weakPct(p, id) > 0;

/** すべてのドレインの倍率：弱さが step 増えるたびに +globalPer% */
export function globalWeakMul(p, B) {
  const W = B.weakness;
  return 1 + (weakTotal(p) / W.step) * (W.globalPer / 100);
}

/**
 * 弱さを足す（pct は %。無ければ step）。
 * @returns {{ id, before, after }|null}
 */
export function addWeakness(p, B, id, pct = B.weakness.step) {
  if (!WEAKNESSES[id] || !(pct > 0)) return null;
  const w = store(p);
  const before = weakPct(p, id);
  // イベントの専用デバフ：一度付いたら溜まらない（fixedPct で固定）
  if (WEAKNESSES[id].special) {
    if (before > 0) return null;
    w[id] = WEAKNESSES[id].fixedPct;
    return { id, before, after: w[id], special: true };
  }
  w[id] = Math.round((before + pct) * 100) / 100;
  return { id, before, after: w[id] };
}

/** 弱さを pct（%）減らす（Infinity なら消す）。減ったら true */
export function easeWeakness(p, id, pct) {
  const before = weakPct(p, id);
  if (!(before > 0) || !(pct > 0)) return false;
  const w = store(p);
  w[id] = Math.max(0, Math.round((before - pct) * 100) / 100);
  if (!(w[id] > 0)) delete w[id];
  return true;
}

/** 弱さの一覧（0 より大きいもの。大きい順） */
export function listWeaknesses(p) {
  return Object.keys(WEAKNESSES)
    .map((id) => ({ id, ...WEAKNESSES[id], pct: weakPct(p, id) }))
    .filter((w) => w.pct > 0)
    .sort((a, b) => b.pct - a.pct);
}

/**
 * その子への弱さ（負け癖の代わり）：その子のチャームポイントの部位と、得意な果て方の弱さをかけ合わせた倍率。
 * 図鑑・ステージ 5 の顔ぶれ・その子を選ぶ重みに使う
 */
export function weakTo(p, raceId) {
  let m = 1;
  for (const a of charmAttrsOf(raceId)) m *= attrWeakMul(p, a) * (a === 'bust' ? weakMul(p, 'bustSlave') : 1);
  const fav = SKILL_TREES[raceId]?.favorite ?? [];
  for (const kind of fav) {
    const id = CLIMAX_KIND_WEAKNESS[kind];
    if (id) m *= weakMul(p, id);
  }
  return m;
}

/** その子への弱さを「段」に直す（step ごとに 1 段）。前の負け癖の段の代わりに使う */
export function weakStageTo(p, raceId, B) {
  return Math.max(0, Math.floor(Math.round((weakTo(p, raceId) - 1) * 100) / B.weakness.step));
}
