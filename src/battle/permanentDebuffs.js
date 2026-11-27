// File: src/battle/permanentDebuffs.js
// 永続デバフの台帳。「◯◯に弱い」（data/weaknesses.js・battle/weakness.js。docs/debuffs.md）と、負けの証（data/defeatMarks.js。2026-11-27）。
//   雪辱ポイントで消す・行商ちゃんの「癖ほどき」・夢の出来事は、すべてここを通す。
//   ID は 'weak:<弱さのID>'（1 段 = balance.weakness.step%）・'mark:<証のID>'（1 段 = 証 1 つ）
//
// 各項目：{ id, kind: 'weak', weakId, label, pct, stage（step ごとの段。端数は切り上げ）, erasable }
import { listWeaknesses, easeWeakness } from './weakness.js';
import { listMarks, easeMark } from './defeatMarks.js';

/** 永続デバフをすべて並べる（0 より大きいものだけ。大きい順） */
export function listPermanentDebuffs(p, B) {
  const weak = listWeaknesses(p).map((w) => ({
    id: `weak:${w.id}`, kind: 'weak', weakId: w.id, label: w.label, pct: w.pct,
    stage: Math.ceil(w.pct / B.weakness.step - 1e-9), erasable: true
  }));
  const marks = listMarks(p).map((m) => ({
    id: `mark:${m.id}`, kind: 'mark', markId: m.id, label: `証「${m.def.debuff.name}」`, stage: m.stacks, erasable: true
  }));
  return [...weak, ...marks];
}

/**
 * 永続デバフを steps 段（1 段 = step%）浅くする。Infinity なら消す。
 * @returns {boolean} 浅くなった
 */
export function easePermanentDebuff(p, B, id, steps = 1) {
  if (String(id).startsWith('mark:')) return easeMark(p, id.slice(5), steps);
  if (!String(id).startsWith('weak:') || !(steps > 0)) return false;
  return easeWeakness(p, id.slice(5), steps * B.weakness.step);
}

/** 永続デバフを消す */
export function erasePermanentDebuff(p, B, id) {
  return easePermanentDebuff(p, B, id, Infinity);
}
