// File: src/battle/defeatMarks.js
// 負けの証の台帳（2026-11-27。data/defeatMarks.js・docs/stage3/design.md 4 章）。
//   persistent.defeatMarks = { 証の ID: 重なりの数 }。拠点に戻っても残る
//   効き目：markMul(p, key)（倍率）・markAdd(p, key)（足す数）。証が無ければ 1・0
import { DEFEAT_MARKS } from '../data/defeatMarks.js';

const store = (p) => (p.defeatMarks ??= {});

/** その証の重なりの数（無ければ 0） */
export function markStacks(p, id) {
  return p?.defeatMarks?.[id] ?? 0;
}

export function hasMark(p, id) {
  return markStacks(p, id) > 0;
}

/**
 * 証を刻む（重なる証は +n。上限は maxStacks）。
 * @returns {{ id, before, after, def }|null} 増えなかったら null
 */
export function addMark(p, id, n = 1) {
  const def = DEFEAT_MARKS[id];
  if (!def || !(n > 0)) return null;
  const before = markStacks(p, id);
  const after = Math.min(def.maxStacks ?? 1, before + n);
  if (after <= before) return null;
  store(p)[id] = after;
  return { id, before, after, def };
}

/** 証を steps だけ消す（Infinity ならすべて）。減ったら true */
export function easeMark(p, id, steps = 1) {
  const before = markStacks(p, id);
  if (!(before > 0) || !(steps > 0)) return false;
  const after = Math.max(0, before - steps);
  if (after > 0) store(p)[id] = after;
  else delete store(p)[id];
  return true;
}

/** いま刻まれている証（刻まれた順ではなく、data の順） */
export function listMarks(p) {
  return Object.keys(DEFEAT_MARKS).filter((id) => hasMark(p, id)).map((id) => ({ id, def: DEFEAT_MARKS[id], stacks: markStacks(p, id) }));
}

/** 証のデバフの倍率（その key のもの）。mul は重なりにかかわらず 1 回、per は 1 つごとに +per */
export function markMul(p, key) {
  let m = 1;
  for (const { def, stacks } of listMarks(p)) {
    const d = def.debuff;
    if (d?.key !== key) continue;
    if (d.mul != null) m *= d.mul;
    if (d.per != null) m *= 1 + d.per * stacks;
  }
  return m;
}

/** 証のデバフの、足す数（その key のもの） */
export function markAdd(p, key) {
  let a = 0;
  for (const { def } of listMarks(p)) if (def.debuff?.key === key && def.debuff.add != null) a += def.debuff.add;
  return a;
}

/** 肩書き（いちばん最後に刻まれた肩書きの証。無ければ null） */
export function heroTitle(p) {
  const t = listMarks(p).filter((m) => m.def.title);
  return t.length ? t[t.length - 1].def.title : null;
}

/** 関係（「彼女：両想いのバニー」など）の一覧 */
export function heroRelations(p) {
  return listMarks(p).filter((m) => m.def.relation).map((m) => m.def.text);
}
