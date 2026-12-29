// File: src/ui/domain/cover.js
// いま、女の子の蜜室の絵が、どのマスまで広がっているか（docs/girl-domains.md）。1 コマごとに layer.js が決め、もとの飾り（燭台・窓・水たまり・灯り など）を描く側が見る
//   蜜室の下に隠れたはずの飾りや光が、蜜室の上に残らないように。蜜室が無いときは null のままなので、何もかからない
let shown = null;

/** このコマの蜜室（layer.js の domainFrame から。無ければ null）。at(x, y)：そのマスの、蜜室への変わりぐあい 0〜1 */
export function setCover(map, at) { shown = map ? { map, at } : null; }
/** そのマスの飾りは、蜜室に隠れているか（ふちの外側の壁も） */
export const domainCovers = (map, x, y) => shown !== null && shown.map === map && shown.at(x, y) > 0;
/** 一覧から、蜜室に隠れた物を外す（cells：物 → それがかかるマス [[x, y], …]） */
export const outOfDomain = (map, list, cells) => (shown === null || shown.map !== map ? list : list.filter((o) => !cells(o).some(([x, y]) => shown.at(x, y) > 0)));
