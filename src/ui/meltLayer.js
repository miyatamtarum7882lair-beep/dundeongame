// File: src/ui/meltLayer.js
// 2D で描く背の高い置き物（桜・灯籠・日傘・鳥居・社・通りの上の渡り廊下）を、主人公・女の子の所だけ、やわらかく溶かす（2026-12-24。穴の決まりは ui/wallMelt.js）。
//   いったん別の紙に、濃いまま 1 枚に描いて、穴をあけてから写す。GPU の壁と同じ見え方になる。
//   前は、置き物ごと薄くしていた：桜は、丸い花のかたまりを 1 つずつ重ねるので、薄くしても積もって、主人公が隠れていた
//   穴がかからず、暗くもしない置き物は、紙を使わずに、そのまま描く
import { HOLE_IN, glInBox, glSceneDebug } from './glScene.js';
import { holesOver } from './wallMelt.js';
import { dimPen } from './dimPen.js';
import { DECO } from '../dungeon/tiles.js';

/** この描き方の置き物（濃さを決める側＝dungeonView の propA は、溶かした分を掛けない） */
export const MELT_PROPS = new Set([DECO.SAKURA, DECO.LANTERN, DECO.PARASOL, DECO.TORII, DECO.SHRINE, DECO.YASHIRO, DECO.TORIIP, DECO.GCLOCK]);

let sheet = null;   // 使い回しの紙（大きくなるときだけ、作り直す）
let hole = null;    // 穴のぼかし（半径 1 の円）
function paper(w, h) {
  if (!sheet) { const c = document.createElement('canvas'); c.width = 1; c.height = 1; sheet = { c, g: c.getContext('2d') }; }
  if (sheet.c.width < w || sheet.c.height < h) { sheet.c.width = Math.max(sheet.c.width, Math.ceil(w / 64) * 64); sheet.c.height = Math.max(sheet.c.height, Math.ceil(h / 64) * 64); hole = null; }
  if (!hole) {
    hole = sheet.g.createRadialGradient(0, 0, 0, 0, 0, 1);
    hole.addColorStop(0, 'rgba(0,0,0,1)');
    for (let i = 0; i <= 6; i++) { const t = i / 6; hole.addColorStop(HOLE_IN + (1 - HOLE_IN) * t, `rgba(0,0,0,${(1 - t * t * (3 - 2 * t)).toFixed(3)})`); }
  }
  return sheet;
}

/**
 * box：置き物の収まる四角（[x0, y0, x1, y1]。画面の論理の座標。ui/cellBox.js）・row：マップの行・alpha：置き物の濃さ
 *   draw(画面, 濃さ)：置き物を描く。紙に描くときは、濃さ 1 で呼ぶ
 *   dim：いま見えていない置き物を、どれだけ暗くするか（0.4 で、明るさ 0.6 倍）。穴がかからなければ、暗い色のペン（ui/dimPen.js）でじかに描く。
 *     穴がかかるときは、紙に描いてから、黒を 1 回重ねる（2026-12-27：前は、暗い置き物を全部、紙に描いて貼っていた。鳥居や桜の並ぶ所で 1 コマ 3〜6 ms）
 *   kind：面の種類（1 置き物・topKind(高さ) 高い所の橋。ui/wallMelt.js）
 */
export function meltLayer(g, box, row, alpha, draw, dim = 0, kind = 1) {
  if (glSceneDebug.checkBox) { const d0 = draw; draw = (c, a) => glInBox(box, () => d0(c, a)); }   // 確かめ用：四角の外へ描いていないか（紙は四角の大きさなので、はみ出すと、はしがまっすぐ切れる。2026-12-31：桜の冠が切れていた）
  const holes = holesOver(box, row, kind);
  if (!holes.length && dim) { g.save(); draw(dimPen(g, 1 - dim), alpha); g.restore(); return; }
  if (!holes.length || typeof document === 'undefined') { draw(g, alpha); return; }
  const m = g.getTransform();
  const cw = g.canvas?.width ?? 0, ch = g.canvas?.height ?? 0;
  // 紙のふちの余白は 1 画素（2026-12-26）：2 だと、端数と合わせて 3 画素、置き物の四角（glInBox）の外へ出る（出てよいのは 2 まで。何も描いていない所なので、見た目は同じ）
  const X = Math.max(0, Math.floor(box[0] * m.a + m.e) - 1), Y = Math.max(0, Math.floor(box[1] * m.d + m.f) - 1);
  const w = Math.min(cw, Math.ceil(box[2] * m.a + m.e) + 1) - X, h = Math.min(ch, Math.ceil(box[3] * m.d + m.f) + 1) - Y;
  if (!(w > 0 && h > 0)) return;
  const { c, g: s } = paper(w, h);
  s.save();
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.clearRect(0, 0, w, h);
  s.setTransform(m.a, 0, 0, m.d, m.e - X, m.f - Y);
  s.imageSmoothingEnabled = g.imageSmoothingEnabled;
  draw(s, 1);
  if (dim > 0) {
    s.setTransform(1, 0, 0, 1, 0, 0);
    s.globalAlpha = 1;
    s.globalCompositeOperation = 'source-atop';
    s.fillStyle = `rgba(0,0,0,${dim})`;
    s.fillRect(0, 0, w, h);
  }
  s.globalCompositeOperation = 'destination-out';
  s.fillStyle = hole;
  for (const q of holes) {
    s.setTransform(m.a * q.rx, 0, 0, m.d * q.ry, m.a * q.x + m.e - X, m.d * q.y + m.f - Y);
    s.globalAlpha = q.k;
    s.fillRect(-1, -1, 2, 2);
  }
  s.restore();
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha *= alpha;
  g.drawImage(c, 0, 0, w, h, X, Y, w, h);
  g.restore();
}
