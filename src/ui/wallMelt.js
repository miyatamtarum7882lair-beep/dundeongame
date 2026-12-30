// File: src/ui/wallMelt.js
// 手前の壁を溶かす（2026-12-24）。主人公・女の子が、手前の壁・木・建物に隠れるとき、その姿のまわりだけ、壁をやわらかい楕円で溶かす。
//   前は、壁のマスごとに薄くしていた（前後 3〜7 行・左右 2 列）。となりのマスとの境目が、四角く切れて見え、木や屋根は、行ごと薄くて頼りなかった。
//   いまは、壁は不透明のまま描き、画面の点ごとに、楕円（穴）の中だけを溶かす（GPU。ui/glScene.js の glHoles）。
//   穴の中心は主人公なので、歩いても、壁がぱっと消えたり現れたりしない。
//   2D で描く背の高い物（肖像画の壁・鏡・蔦の帳・フェンス）は、同じ式の meltAt を、その物のまん中で 1 回だけ使う。桜・灯籠・鳥居・社は、ui/meltLayer.js
//
//   穴：{ x, y, rx, ry（画面の論理の座標。寄りの前）, y0, rows（効く行：y0 より手前へ rows 行。はしの 1 行は、なめらかに）, k（強さ 0〜1）, kind（0 壁・木・建物、1 台・置き物、2 どれでも、3 薄い壁だけ）}
//   面の種類：0 壁・木・建物、THIN 薄い壁（すぐ裏に床がある。壁の穴も受ける）、1 台・置き物、topKind(高さ) 高い床・段・橋
//   2026-12-31：高い床・段・橋には、上の面の高さも持たせる。体の穴（種類 2）は、その子の立つ高さ（lv）より上の面だけにあく
//     （前は、立っている台の、同じ高さの床にもあいて、足もとに灰色の半円ができていた）
import { HOLES, HOLE_IN, glHoles } from './glScene.js';
import { clamp01 } from '../core/util.js';

export const THIN = 0.25;   // 薄い壁（面の種類）
/** 高い床・段・橋の、面の種類：台（1）に、上の面の高さ（段の数）を足したもの */
export const topKind = (top) => 1 + (Math.max(0, top) + 0.5) / 64;

/** 穴の大きさ（主人公の足もとの大きさを 1 とした、ワールドの量） */
export const MELT = {
  hero: { rx: 390, ry: 430, up: 40, k: 0.9, rows: 99 },   // 主人公のまわり：手前の壁を、行く先が見えるくらい広く（うっすら残して、そこに壁があると分かるように。縦は、壁の天板が画面の上の方まで来るので、長く）
  body: { rx: 88, ry: 104, up: 40, k: 0.88, rows: 99 },    // 主人公の体：低い置き物・台は、体にかかる所だけ。壁・木にも、上の穴に重ねて効く（木が何本も重なると、残した分が積もって、姿が白くかすむので）
  ahead: { rx: 120, ry: 90, up: 100, k: 0.5, rows: 3 },    // すぐ奥（北の 1〜3 行）の、薄い壁：その向こうの床が、うっすら見えるように
  unit: { rx: 62, ry: 84, up: 44, k: 0.88, rows: 6 }       // 女の子・仲間・冒険者：体のまわりだけ
};

const M = { holes: [] };

/** 1 コマの穴を決めて、GPU へ送る（glSceneBegin のあと）。gpu が false なら、meltAt だけが使う */
export function meltBegin(holes, { gpu = true, fog } = {}) {
  M.holes = holes.length > HOLES ? holes.slice(0, HOLES) : holes;
  if (gpu) glHoles(M.holes, fog);
}

/** 穴を 1 つ作る。at：足もとの画面の点 { x, y, s }・row：足もとの行（歩いているあいだは小数）・lv：足もとの高さ（段の数。高低差の無い階は null） */
export function meltHole(spec, at, row, kind, k = 1, lv = null) {
  return { x: at.x, y: at.y - spec.up * at.s, rx: spec.rx * at.s, ry: spec.ry * at.s, y0: row, rows: spec.rows, k: spec.k * k, kind, ...(lv != null ? { lv } : {}) };
}

/** 高い床・段・橋の上の面が、穴の主の足もとより、どれだけ上にあるか（0〜1。1 段で 1） */
const above = (h, kind) => (h.kind === 2 && kind > 1.002 ? clamp01((kind - 1) * 64 - 0.5 - (h.lv ?? 0)) : 1);
/** その行・その種類の面に、穴がどれだけ効くか（0〜1） */
const holeOn = (h, row, kind) => ((h.kind < 1.5 ? Math.abs(h.kind - kind) > 0.5 : h.kind > 2.5 && (kind < 0.1 || kind > 0.5)) ? 0 : clamp01(row - h.y0) * clamp01(h.y0 + h.rows + 1 - row) * above(h, kind));
/** 穴 1 つが、その点・その行の面を、どれだけ残すか（0〜1）。ui/glScene.js のシェーダーと同じ式 */
export function holeKeep(h, x, y, row, kind) {
  const r = holeOn(h, row, kind);
  if (r <= 0) return 1;
  const d = Math.hypot((x - h.x) / h.rx, (y - h.y) / h.ry);
  const t = clamp01((d - HOLE_IN) / (1 - HOLE_IN));
  return 1 - h.k * r * (1 - t * t * (3 - 2 * t));
}

/** 四角 [x0, y0, x1, y1] にかかる穴（{ x, y, rx, ry, k }）。2D の置き物に、穴をあけるとき（ui/meltLayer.js） */
export function holesOver([x0, y0, x1, y1], row, kind = 1) {
  const out = [];
  for (const h of M.holes) {
    const k = h.k * holeOn(h, row, kind);
    if (k > 0.01 && h.x + h.rx > x0 && h.x - h.rx < x1 && h.y + h.ry > y0 && h.y - h.ry < y1) out.push({ x: h.x, y: h.y, rx: h.rx, ry: h.ry, k });
  }
  return out;
}

/** 画面の点 (x, y) にある、行 row の面の、残る濃さ（0〜1） */
export function meltAt(x, y, row, kind = 0) {
  let k = 1;
  for (const h of M.holes) k *= holeKeep(h, x, y, row, kind);
  return k;
}

/** 四角 [x0, y0, x1, y1] の面が、いちばん溶ける所で残る濃さ（0〜1）。WebGL が無いとき（点ごとに溶かせない）、壁・木を丸ごと薄くするのに使う */
export function meltNear([x0, y0, x1, y1], row, kind = 0) {
  let k = 1;
  for (const h of M.holes) k *= holeKeep(h, Math.max(x0, Math.min(x1, h.x)), Math.max(y0, Math.min(y1, h.y)), row, kind);
  return k;
}
