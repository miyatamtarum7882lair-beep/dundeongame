// File: src/ui/propBoxes.js
// 拠点とボス戦の前のセーフティルームの、置き物の絵と名札が、画面のどこにあるか（2026-12-31）：絵や名札のどこを押しても、その置き物を選べるように
//   前は、足もとの 10 ピクセルほどを指したときだけで、棚の絵や門のうずまきを押すと、うしろの床へ歩いていた
//   書くのは ui/mainOverlays.js の drawBaseLabels（毎コマ）、読むのは ui/tilePick.js
let boxes = [];

/** @param {{ tx: number, ty: number, x0: number, y0: number, x1: number, y1: number }[]} list 手前に見えている物から */
export const setPropBoxes = (list) => { boxes = list; };

/** 画面の点にある置き物のマス。無ければ null */
export function propTileAt(x, y) {
  const b = boxes.find((q) => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1);
  return b ? { tx: b.tx, ty: b.ty } : null;
}
