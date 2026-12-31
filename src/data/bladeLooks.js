// File: src/data/bladeLooks.js
// 主人公の刃の、色と形（2026-12-31。描くのは ui/fx/blade.js・出すのは battle/heroBlade.js）
//   色：[ふち（いちばん明るい）, 光, 主な色, 奥の色, 輪郭]。武器ごと。スキルは SKILL_BLADE
export const BLADE_COLORS = {
  sword: ['#ffffff', '#fff3c4', '#ffc95c', '#f2788f', '#6b2140'],
  spear: ['#ffffff', '#d8f3ff', '#8fd0ff', '#6f7fe8', '#24275e'],
  finish: ['#ffffff', '#ffe3ef', '#ff9cc8', '#e8508f', '#5c1440']
};

/**
 * 形：主人公の体のまん中から測る（ワールドの px。1 マスは 64）
 *   rx, ry 弧の半径（横・縦）／thick いちばん太い所／arc [振りはじめ, 振りおわり]（度。0 が、狙った向き。マイナスは上から）／at 中心を、狙った向きへ寄せるマスの割合
 *   peak いちばん太い所（0 振りはじめ〜1 刃先）
 *   lean 斜めへ振るとき、弧を傾ける割合（1 で、真上・真下）
 *   split 体のうしろと前に分ける高さ（縦の半径の割合。0 が、まん中。大きいほど下）
 *   奥（up）と手前（down）を向いたときは、足もとに寝かせた弧なので、別の半径にする（ryUp・ryDown）
 */
export const BLADE_SHAPES = {
  cut: { rx: 78, ry: 62, thick: 19, arc: [-128, 96], at: 0.34, peak: 0.6, lean: 0.4, rxUp: 66, ryUp: 38, ryDown: 44 },
  great: { rx: 88, ry: 66, thick: 25, arc: [-172, 150], at: 0.3, peak: 0.56, lean: 0.4, split: 0.6, rxUp: 84, ryUp: 46, ryDown: 52 },
  wide: { rx: 112, ry: 70, thick: 24, arc: [-118, 112], at: 0.3, peak: 0.55, lean: 0.4, rxUp: 118, ryUp: 62, ryDown: 66 },
  whirl: { rx: 100, ry: 56, thick: 22, arc: [-205, 175], at: 0, peak: 0.62, lean: 0.4, rxUp: 100, ryUp: 56, ryDown: 56 }
};

/**
 * 突き：手もとから、当たる所まで（長さと向きは、画面で測る。ワールドの px）
 *   thick 太さ・back 手もとから、どれだけ前で始めるか・over 当たる所から、どれだけ先まで／hand 出どころ（体のまん中からのずれ。横・縦）。横・奥・手前
 *   奥へ突くときは、伸ばした手（右）の上から。主人公の体のうしろに、隠れないように
 */
export const PIERCE = { thick: 11, back: 14, over: 22, hand: { side: [0, -12], up: [19, -22], down: [-6, 2] } };
