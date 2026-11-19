// File: src/battle/permanentDebuffs.js
// 永続デバフの台帳。いまの永続デバフは「◯◯に弱い」だけ（data/weaknesses.js・battle/weakness.js。docs/debuffs.md）。
//   雪辱ポイントで消す・行商ちゃんの「癖ほどき」・夢の出来事は、すべてここを通す。
//   ID は 'weak:<弱さのID>'。1 段 = balance.weakness.step（%）
//
// 各項目：{ id, kind: 'weak', weakId, label, pct, stage（step ごとの段。端数は切り上げ）, erasable }
import { listWeaknesses, easeWeakness } from './weakness.js';

/** 永続デバフをすべて並べる（0 より大きいものだけ。大きい順） */
export function listPermanentDebuffs(p, B) {
  return listWeaknesses(p).map((w) => ({
    id: `weak:${w.id}`, kind: 'weak', weakId: w.id, label: w.label, pct: w.pct,
    stage: Math.ceil(w.pct / B.weakness.step - 1e-9), erasable: true
  }));
}

/**
 * 永続デバフを steps 段（1 段 = step%）浅くする。Infinity なら消す。
 * @returns {boolean} 浅くなった
 */
export function easePermanentDebuff(p, B, id, steps = 1) {
  if (!String(id).startsWith('weak:') || !(steps > 0)) return false;
  return easeWeakness(p, id.slice(5), steps * B.weakness.step);
}

/** 永続デバフを消す */
export function erasePermanentDebuff(p, B, id) {
  return easePermanentDebuff(p, B, id, Infinity);
}
