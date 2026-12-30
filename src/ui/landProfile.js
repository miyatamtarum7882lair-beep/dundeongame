// File: src/ui/landProfile.js
// 段々の地面（2026-12-30。map.district.land。dungeon/lagoonTerrains.js）：南（手前）から北（奥）へ、行ごとに高くなっていく地面の形
//   高さは行だけで決まる（同じ行は、水も橋も家も、みな同じ高さ）。だから、persp.ground が高さに足すだけで、壁・置き物・キャラ・演出・花が、そのまま持ち上がる
//   坂の形は 2 つ：なめらかな坂（at。立つもの・印・カメラ）と、石段の形（床の絵を貼るとき）。マスのまん中では、2 つの高さが同じなので、立っている子の足は浮かない
/** 1 マスの石段の数・蹴上げに使う、床の絵の奥行き（px）。蹴上げの絵は、床の絵のこの細い帯に描く（ui/lagoon/steps.js） */
export const STEPS_PER_ROW = 2, RISER = 6;
/** そのマスの中の、蹴上げの帯の、北のはし（px。マスの北のふちから） */
export const riserTops = (T) => Array.from({ length: STEPS_PER_ROW }, (_, k) => ((k + 0.5) / STEPS_PER_ROW) * T - RISER / 2);

/** steps：段の行のまとまり [{ y, rows }]（y：いちばん北の行。南のまとまりから順に）・rise：1 行で上がる高さ（px） */
export function landProfile(steps, T, rise) {
  let h = 0;
  const flights = steps.map((s) => { const from = h; h += s.rows * rise; return { n: s.y * T, s: (s.y + s.rows) * T, y: s.y, rows: s.rows, from, to: h }; });
  // 石段の形：南から北へ、折れ線の点 [絵の y, 高さ]
  const knots = [[1e6, 0]], q = rise / STEPS_PER_ROW, tops = riserTops(T).reverse();
  for (const f of flights) {
    let z = f.from;
    for (let r = f.y + f.rows - 1; r >= f.y; r--) for (const t of tops) { knots.push([r * T + t + RISER, z]); z += q; knots.push([r * T + t, z]); }
  }
  knots.push([-1e6, h]);
  return {
    flights, knots, top: h,
    /** 絵の y（マスの絵の、ワールドの px）の、なめらかな高さ */
    at(v) {
      let z = 0;
      for (const f of flights) { if (v >= f.s) return z; if (v > f.n) return f.from + ((f.to - f.from) * (f.s - v)) / (f.s - f.n); z = f.to; }
      return z;
    },
    /** なめらかな坂の折れ線（視線が当たる所を探すとき） */
    ramp: [[1e6, 0], ...flights.flatMap((f) => [[f.s, f.from], [f.n, f.to]]), [-1e6, h]]
  };
}

/**
 * 視線が、折れ線の地面に当たる所：カメラの足もとから奥へ dy、下へ dz（1 進むごと。どちらもマイナス）で、カメラは y0・高さ z0。
 *   返すのは、{ t（進んだ長さ＝奥行き）, y }。当たらなければ null
 */
export function rayLand(knots, y0, z0, dy, dz, from = 0) {
  for (let k = from; k + 1 < knots.length; k++) {
    const [ys, hs] = knots[k], [yn, hn] = knots[k + 1], m = (hn - hs) / (yn - ys), den = dz - dy * m;
    if (den >= -1e-9) continue;   // 面と平行・裏から
    const t = (hs + (y0 - ys) * m - z0) / den, y = y0 + dy * t;
    if (t > 0 && y <= ys + 1e-6 && y >= yn - 1e-6) return { t, y, k };
  }
  return null;
}

const cache = new WeakMap();
/** その地図の、段々の地面（無ければ null） */
export function landOf(map, T, rise) {
  const L = map?.district?.land;
  if (!L?.length) return null;
  let p = cache.get(L);
  if (!p) cache.set(L, p = landProfile(L, T, rise));
  return p;
}
export { stepRow } from '../dungeon/landRows.js';
