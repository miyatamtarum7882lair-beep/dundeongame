// File: src/ui/drawKit.js
// 2D の絵の、小さな形（演出・HUD・立体の飾りで、いくつものファイルが同じ物を持っていたので、2026-12-27 にここへまとめた）
//   塗る・なぞるだけ。色は、引数に col が無ければ、呼ぶ側が fillStyle を決めておく
import { clamp01 } from '../core/util.js';
import { gpuCache } from './gpuReset.js';

// ---- ハート（場所ごとに、丸みが少しずつちがう。見た目を変えないように、そのまま残す） ----
/** 演出のハート（塗る） */
export function heart(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.5, y - s, x, y - s * 0.45);
  g.bezierCurveTo(x + s * 0.5, y - s, x + s, y - s * 0.4, x, y + s * 0.35);
  g.fill();
}
/** 細身の小さなハート（塗る）：管の中・しずくのそば */
export function slimHeart(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x - s * 0.6, y - s * 0.1, x - s * 0.35, y - s * 0.6, x, y - s * 0.25);
  g.bezierCurveTo(x + s * 0.35, y - s * 0.6, x + s * 0.6, y - s * 0.1, x, y + s * 0.35);
  g.fill();
}
/** 上から見たハート（なぞる）：床の印・飛んでくる目印 */
export function markHeartPath(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x - s * 0.9, y - s * 0.2, x - s * 0.45, y - s * 0.95, x, y - s * 0.4);
  g.bezierCurveTo(x + s * 0.45, y - s * 0.95, x + s * 0.9, y - s * 0.2, x, y + s * 0.35);
  g.closePath();
}
/** 丸いハート（なぞる）：(cx, cy) がまん中。大きく描く所（選択肢の幕・フラッシュバック） */
export function roundHeartPath(g, cx, cy, s) {
  g.beginPath();
  g.moveTo(cx, cy + s * 0.9);
  g.bezierCurveTo(cx - s * 1.3, cy + s * 0.1, cx - s * 0.9, cy - s * 0.9, cx, cy - s * 0.35);
  g.bezierCurveTo(cx + s * 0.9, cy - s * 0.9, cx + s * 1.3, cy + s * 0.1, cx, cy + s * 0.9);
  g.closePath();
}
/** 飾りのハート（色つきで塗る）：町・お屋敷・学園の置き物 */
export function decoHeart(g, cx, cy, s, col) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(cx, cy + s * 0.9);
  g.bezierCurveTo(cx - s * 1.3, cy + s * 0.1, cx - s * 0.9, cy - s * 1.1, cx, cy - s * 0.35);
  g.bezierCurveTo(cx + s * 0.9, cy - s * 1.1, cx + s * 1.3, cy + s * 0.1, cx, cy + s * 0.9);
  g.closePath();
  g.fill();
}

// ---- ほかの形 ----
/** 4 つの角のきらめき（塗る） */
export function star(g, x, y, s) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 ? s * 0.35 : s;
    g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
}
/** 点の並び（{ x, y }）を、つないで塗る */
export const poly = (g, pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill(); };
/** a から b への線 */
export function line(g, a, b, col, w) {
  g.strokeStyle = col;
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
}
/** 点の並びを、つないで閉じて、ふちだけなぞる */
export function rim(g, pts, col, w) {
  g.strokeStyle = col;
  g.lineWidth = w;
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.closePath();
  g.stroke();
}
/**
 * 立っている柱の、画面でのかたむき。fn の中で bot の真上へまっすぐ立てて描くと、上の端が top を通る。
 *   高い所ほど手前にあるので、柱の上は、画面の中心から外へ開く。上も下も同じ x で描くと、画面の端で、上か下が床・天井から外れる（2026-12-27）
 * @param {{x:number,y:number}} top 柱の上の端（persp.ground の答え）
 * @param {{x:number,y:number}} bot 柱の下の端
 */
export function leaning(g, top, bot, fn) {
  const dy = top.y - bot.y, k = Math.abs(dy) > 0.01 ? (top.x - bot.x) / dy : 0;
  g.save();
  g.transform(1, 0, k, 1, -k * bot.y, 0);
  fn();
  g.restore();
}
/** 角の丸い四角（なぞる） */
export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
/** HUD の細い棒（黒い下地と、ratio ぶんの色） */
export function bar(g, x, y, w, h, ratio, color) {
  g.fillStyle = 'rgba(0, 0, 0, 0.55)';
  g.fillRect(x, y, w, h);
  g.fillStyle = color;
  g.fillRect(x, y, w * clamp01(ratio), h);
}

const NO_HEAD = new Set('、。，．」』）】！？!?…ー々〜♡♥♪・ぁぃぅぇぉっゃゅょァィゥェォッャュョ％%)');   // 行の頭に置かない字
/** 決まった幅で、文字を折り返す（日本語なので、1 字ずつ。句読点・小さい字は、行の頭に置かない）。いまの g.font で測る */
export function wrapText(g, text, maxW) {
  const hard = wrapLines(g, text, maxW, false);
  if (hard.length < 2) return hard;
  const soft = wrapLines(g, text, maxW, true);   // 読点・句点の切れ目で折る。行が増えてしまうなら、つめて折る（2026-12-31）
  return soft.length <= hard.length ? soft : hard;
}
function wrapLines(g, text, maxW, soft) {
  const out = [];
  let line = '';
  for (const ch of text) {
    if (line && g.measureText(line + ch).width > maxW) {
      let head = ch;
      while (NO_HEAD.has(head[0]) && line.length > 2) { head = line.at(-1) + head; line = line.slice(0, -1); }   // 前の字も、いっしょに次の行へ
      const cut = soft ? Math.max(...[...'、。！？　 …'].map((c) => line.lastIndexOf(c))) + 1 : 0;   // 行の後ろの半分にある切れ目
      if (cut > line.length * 0.5 && cut < line.length) { head = line.slice(cut) + head; line = line.slice(0, cut); }
      out.push(line);
      line = head;
    } else line += ch;
  }
  if (line) out.push(line);
  return out;
}

// ---- 絵 ----
/** w × h の、まっさらなキャンバス */
export function canvasOf(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
/** 絵を読む（読めなければ null） */
export function loadImage(url) {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}
/**
 * 一度だけ描いて、取っておく絵。const art = artCache(); art('鍵', 幅, 高さ, (g) => …)
 *   鍵が同じなら、同じ絵。GPU が戻ったら、描き直す（ui/gpuReset.js）
 * @param {number} sc 絵の細かさ（2 なら、2 倍の大きさで描く。paint の中の座標は、もとのまま）
 */
export function artCache(sc = 1) {
  const cache = gpuCache(new Map());
  return (key, w, h, paint) => {
    let c = cache.get(key);
    if (c) return c;
    c = canvasOf(Math.max(1, Math.round(w * sc)), Math.max(1, Math.round(h * sc)));
    const g = c.getContext('2d');
    if (sc !== 1) g.scale(sc, sc);
    paint(g);
    cache.set(key, c);
    return c;
  };
}
