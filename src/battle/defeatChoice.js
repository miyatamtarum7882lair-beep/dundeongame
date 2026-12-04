// File: src/battle/defeatChoice.js
// この冒険で女の子たちのウェブに入った点を、覚えておく（run.webGain[子][ゾーン]）。
//   2026-12-04：ゲームオーバーの選択肢（悔しさを刻む・そのまま・記憶を薄める）は、やめた。雪辱ポイントは、いつもふつうの量
export function noteWebGain(run, speciesId, zone, pts) {
  if (!run || !(pts > 0)) return;
  run.webGain ??= {};
  const g = (run.webGain[speciesId] ??= {});
  g[zone] = (g[zone] ?? 0) + pts;
}
