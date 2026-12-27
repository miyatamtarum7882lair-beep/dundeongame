// File: src/ui/dimPen.js
// 見えていない所の置き物を、暗く描くためのペン（2026-12-27）
//   前は g.filter = 'brightness(0.55)' を掛けたまま描いていた。フィルターは、塗り 1 回ごとに GPU の別の層を作るので、
//   こまかい置き物（屋敷の釜は 80 回ほど塗る）が 1 つ視界の外にあるだけで、1 コマに 10 ms 近くかかっていた。
//   このペンは、色のほうを先に暗くしてから塗る。出る絵は同じ（明るさのフィルターは、色の 3 つの数に同じ数を掛けるだけなので）。
//
//   使い方：g.save(); if (dim) g = dimPen(g); … g.restore();
//   影の色（shadowColor）は、フィルターのときと同じで、暗くしない。模様の塗り（createPattern）は、使えない
import { gpuWeakCache } from './gpuReset.js';

export const DIM_K = 0.55;   // 屋敷の置き物・噴水。桜・鳥居・灯籠（ui/meltLayer.js）は 0.6
export const dimPenDebug = { filter: false };   // 確かめ用：true で、前のように、フィルターで暗くする（絵と重さを、同じ場所で比べる）

const METHODS = [
  'save', 'restore', 'translate', 'rotate', 'scale', 'transform', 'setTransform', 'resetTransform', 'getTransform',
  'beginPath', 'closePath', 'moveTo', 'lineTo', 'rect', 'roundRect', 'arc', 'arcTo', 'ellipse', 'quadraticCurveTo', 'bezierCurveTo',
  'fill', 'stroke', 'clip', 'fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText', 'measureText', 'setLineDash', 'getLineDash'
];
const PROPS = [
  'globalAlpha', 'globalCompositeOperation', 'lineWidth', 'lineCap', 'lineJoin', 'miterLimit', 'lineDashOffset',
  'font', 'textAlign', 'textBaseline', 'shadowColor', 'shadowBlur', 'shadowOffsetX', 'shadowOffsetY', 'imageSmoothingEnabled', 'filter'
];

const known = new Map();   // 明るさ → （色の字 → 暗くした色の字）

/** 色の字を、明るさ k 倍の色の字に。読めない書き方は、画面（t）に読ませてから */
export function dimColor(col, k = DIM_K, t = null) {
  if (typeof col !== 'string') return col;
  let mine = known.get(k);
  if (!mine) { mine = new Map(); known.set(k, mine); }
  let out = mine.get(col);
  if (out !== undefined) return out;
  out = read(col, k) ?? (t ? read(viaCanvas(col, t), k) : null) ?? col;
  if (mine.size > 1500) mine.clear();   // 時間で変わる濃さ（rgba(…, 0.8123)）が、たまりつづけないように
  mine.set(col, out);
  return out;
}
function read(col, k) {
  const byte = (v) => Math.round(Math.min(255, Math.max(0, v)) * k);
  if (col[0] === '#') {
    const short = col.length < 7;
    const at = (i) => (short ? parseInt(col[1 + i] + col[1 + i], 16) : parseInt(col.slice(1 + i * 2, 3 + i * 2), 16));
    const a = (short ? col.length === 5 : col.length === 9) ? at(3) / 255 : 1;
    const c = `${byte(at(0))},${byte(at(1))},${byte(at(2))}`;
    return a === 1 ? `rgb(${c})` : `rgba(${c},${a})`;
  }
  const m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.eE+-]+)\s*)?\)$/.exec(col);
  if (!m) return null;
  const c = `${byte(+m[1])},${byte(+m[2])},${byte(+m[3])}`;
  return m[4] === undefined ? `rgb(${c})` : `rgba(${c},${m[4]})`;
}
/** 名前の色・hsl など：塗りの色に入れて、読み返す（#rrggbb か rgba(…) になる） */
function viaCanvas(col, t) {
  const keep = t.fillStyle;
  t.fillStyle = '#010203';
  t.fillStyle = col;
  const got = t.fillStyle;
  t.fillStyle = keep;
  return typeof got === 'string' ? got : '';
}

/** 絵を、明るさ k 倍にした写し（1 枚につき 1 回だけ作る。貼るたびにフィルターを使わない）。中身が変わっていく絵は、渡さないこと */
const copies = new Map();   // 明るさ → （絵 → 写し）
function dimImage(img, k) {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  if (typeof document === 'undefined' || !(w > 0 && h > 0)) return img;
  let mine = copies.get(k);
  if (!mine) { mine = gpuWeakCache(); copies.set(k, mine); }
  let c = mine.get(img);
  if (!c) {
    c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = `rgba(0,0,0,${1 - k})`;
    g.fillRect(0, 0, w, h);
    mine.set(img, c);
  }
  return c;
}

class DimPen {
  constructor(t, k) { this.t = t; this.k = k; }
  get canvas() { return this.t.canvas; }
  get fillStyle() { return this.t.fillStyle; }
  set fillStyle(v) { this.t.fillStyle = dimColor(v, this.k, this.t); }
  get strokeStyle() { return this.t.strokeStyle; }
  set strokeStyle(v) { this.t.strokeStyle = dimColor(v, this.k, this.t); }
  createLinearGradient(...a) { return dimStops(this.t.createLinearGradient(...a), this); }
  createRadialGradient(...a) { return dimStops(this.t.createRadialGradient(...a), this); }
  createConicGradient(...a) { return dimStops(this.t.createConicGradient(...a), this); }
  drawImage(img, ...a) { this.t.drawImage(dimImage(img, this.k), ...a); }
}
for (const k of METHODS) DimPen.prototype[k] = function (...a) { return this.t[k](...a); };
for (const k of PROPS) Object.defineProperty(DimPen.prototype, k, { get() { return this.t[k]; }, set(v) { this.t[k] = v; } });

function dimStops(gr, { k, t }) {
  const add = gr.addColorStop;
  gr.addColorStop = (o, c) => add.call(gr, o, dimColor(c, k, t));
  return gr;
}

const pens = new WeakMap();   // 画面 → （明るさ → ペン）
/** 色を明るさ k 倍にして塗るペン（画面と明るさごとに 1 本。もう暗いペンなら、そのまま） */
export function dimPen(g, k = DIM_K) {
  if (g instanceof DimPen) return g;
  if (dimPenDebug.filter) { g.filter = `brightness(${k})`; return g; }
  let mine = pens.get(g);
  if (!mine) { mine = new Map(); pens.set(g, mine); }
  let p = mine.get(k);
  if (!p) { p = new DimPen(g, k); mine.set(k, p); }
  return p;
}
