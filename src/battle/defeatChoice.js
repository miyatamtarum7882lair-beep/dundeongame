// File: src/battle/defeatChoice.js
// ゲームオーバーの選択肢（docs/skill-web.md 5 章）。敗北の回想で選ぶ。数値は balance.js の defeatChoice
//   vow「悔しさを刻む」：雪辱ポイントが多い（×1.5）。女の子たちのウェブは、そのまま
//   stay「そのまま」：ふつう
//   forget「記憶を薄める」：この冒険で女の子たちのウェブに入った点の半分を戻す。雪辱ポイントは少ない（×0.5）
//   雪辱ポイントは負けたときにふつうの量が入っているので、選んだときに差の分だけ足し引きする
import { BRANCH_IDS, SKILL_TREES } from '../data/skillTrees.js';
import { treeState, stageOfPoints } from './skillTree.js';

export const DEFEAT_CHOICES = ['vow', 'stay', 'forget'];

/** この冒険で入ったウェブの点を記録する（run.webGain[子][ゾーン]） */
export function noteWebGain(run, speciesId, zone, pts) {
  if (!run || !(pts > 0)) return;
  run.webGain ??= {};
  const g = (run.webGain[speciesId] ??= {});
  g[zone] = (g[zone] ?? 0) + pts;
}

/** 選んだときの雪辱ポイント（rpBase：ふつうの量） */
export function choiceRp(kind, rpBase, B) {
  const C = B.defeatChoice;
  const mul = kind === 'vow' ? C.vow.rpMul : kind === 'forget' ? C.forget.rpMul : 1;
  return Math.round(rpBase * mul);
}

/** この冒険で入ったウェブの点の合計 */
export function webGainTotal(webGain) {
  let n = 0;
  for (const z of Object.values(webGain ?? {})) for (const v of Object.values(z)) n += v;
  return n;
}

/**
 * 選択を当てはめる。
 * @param {{ rpBase:number, webGain:object }} pending 負けたときに残したもの
 * @returns {{ kind, rp:number, rpDelta:number, eased:Array<{speciesId, zone, before, after}>, closed:string[] }}
 */
export function applyDefeatChoice(p, pending, kind, B) {
  if (!DEFEAT_CHOICES.includes(kind)) kind = 'stay';
  const rp = choiceRp(kind, pending.rpBase, B);
  const rpDelta = rp - pending.rpBase;
  p.rp = Math.max(0, (p.rp ?? 0) + rpDelta);
  const eased = [];
  const closed = [];
  if (kind === 'forget') {
    const back = 1 - B.defeatChoice.forget.webKeep;
    for (const [speciesId, zones] of Object.entries(pending.webGain ?? {})) {
      if (!SKILL_TREES[speciesId]) continue;
      const st = treeState(p, speciesId);
      for (const zone of BRANCH_IDS) {
        const g = zones[zone] ?? 0;
        if (!(g > 0)) continue;
        const before = st.pts[zone] ?? 0;
        st.pts[zone] = Math.max(0, Math.round((before - g * back) * 100) / 100);
        eased.push({ speciesId, zone, before, after: st.pts[zone] });
      }
      const was = Boolean(st.complete);
      st.complete = BRANCH_IDS.every((b) => stageOfPoints(st.pts[b] ?? 0, B).stage >= B.skillTree.completeAt);
      if (was && !st.complete) closed.push(speciesId);
    }
  }
  return { kind, rp, rpDelta, eased, closed };
}
