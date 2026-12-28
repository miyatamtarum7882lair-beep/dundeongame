// File: src/ui/gapScreen.js
// 壁・生け垣のすき間に立つ、透けるついたて 1 マス（2026-12-27 にまとめた）：石の迷宮の根の帳（stage1Craft.js）・草原の蔦の帳（voidStage2.js）・
//   繁華街の金網（voidStage3.js）・淫魔城の門の蔦の格子（brothel3d.js）。どれも、マスのまん中に立つ 1 枚の絵
//   前は 4 つとも、左上と右下の 2 点だけで四角を作っていて、主人公のいる場所で、はばが変わっていた（格子が、左では広く、右では狭い）
import { glPlates, glQuad, glSceneFlush } from './glScene.js';
import { gpuCache } from './gpuReset.js';

const dark = gpuCache(new Map());
/** 見えていない所の、暗くした絵（2D のとき。絵の形のまま、透ける所は透けたまま） */
function darkArt(img, k) {
  let by = dark.get(img);
  if (!by) { by = new Map(); dark.set(img, by); }
  let c = by.get(k);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = `rgba(0,0,0,${1 - k})`;
  g.fillRect(0, 0, c.width, c.height);
  by.set(k, c);
  return c;
}

/**
 * x0, y0：マスの左上（カメラを引いた座標）・H：高さ・ew：東西にのびる（正面を向く）か、南北にのびるか
 *   alpha：濃さ・k：明るさ（見えていない所は 0.5 など）
 *   base：下のはしの高さ（2026-12-29：低い塀・生け垣の上に立てる。ui/gapBase.js）
 */
export function drawGapScreen(g, P, img, { x0, y0, T, H, ew, alpha = 1, k = 1, base = 0 }) {
  const xc = x0 + T / 2, yc = y0 + T / 2;
  if (glPlates()) {   // 壁といっしょに GPU へためる（1 枚ごとに、ためた壁を画面いっぱいに貼り直さない）
    const q = ew ? P.front(x0, x0 + T, yc, H, base) : [P.ground(xc, y0, H), P.ground(xc, y0 + T, H), P.ground(xc, y0 + T, base), P.ground(xc, y0, base)];
    glQuad(img, ...q, 0, 0, img.width, img.height, [k, k, k, alpha]);
    return;
  }
  glSceneFlush(g);
  const art = k < 1 ? darkArt(img, k) : img;
  g.save();
  if (alpha < 1) g.globalAlpha *= alpha;
  g.imageSmoothingEnabled = true;
  if (ew) P.board(g, art, x0, x0 + T, yc, H, base);
  else P.side(g, art, xc, y0, y0 + T, H, base, { reps: 1, n: 6 });
  g.restore();
}
