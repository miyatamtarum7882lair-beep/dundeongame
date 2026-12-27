// File: src/ui/poolWater.js
// 湯船の水面の動く所（2026-12-27）：見えている湯のマスをまとめて受けとって、まとめて塗る
//   屋敷の大浴場（ui/bath3d.js）と、石の迷宮・城の湯船（ui/stone/props.js）が使う。
//   前は、マスごとに切り抜いて、線 1 本・花びら 1 枚ずつ塗っていた（大浴場で 1 コマ 4 ms ほど）
//   cells：[x, y, x, y, …]・inner(x, y)：そのマスの、縁石の内側の四角 [左, 上, 右, 下]（となりも湯なら、縁は無い）
import { DECO, TILE } from '../dungeon/tiles.js';

export const isPool = (map, x, y) => map.tileAt?.(x, y) === TILE.WALL && map.decoAt?.(x, y) === DECO.WATER;
export const clampTo = (v, a, b) => (v < a ? a : v > b ? b : v);

/** 縁石の内側の四角を返す関数を作る（rim：縁の幅 { l, t, r, b }） */
export const innerOf = (map, T, rim) => (x, y) => [
  x * T + (isPool(map, x - 1, y) ? 0 : rim.l), y * T + (isPool(map, x, y - 1) ? 0 : rim.t),
  (x + 1) * T - (isPool(map, x + 1, y) ? 0 : rim.r), (y + 1) * T - (isPool(map, x, y + 1) ? 0 : rim.b)
];

/** 水底の光の模様（世界の座標で、マスの境目でつながる） */
export function caustics(g, cells, inner, T, time, color, width) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  for (let c = 0; c < cells.length; c += 2) {
    const x = cells[c], y = cells[c + 1], off = (y * 37) % 14;
    const [x0, y0, x1, y1] = inner(x, y);
    for (let k = 0; k * 14 + off <= T && k < 5; k++) {
      for (let j = 0; j <= 8; j++) {
        const xx = clampTo((x + j / 8) * T, x0, x1);
        const yy = clampTo(y * T + k * 14 + off + Math.sin(time * 1.3 + xx * 0.07 + k * 2.1) * 4 + Math.sin(time * 0.8 + xx * 0.031 + k) * 3, y0, y1);
        if (j) g.lineTo(xx, yy); else g.moveTo(xx, yy);
      }
    }
  }
  g.stroke();
  g.restore();
}

/** 傾いたハートの形を、道に足す */
function heartTilt(g, cx, cy, s, rot) {
  const c = Math.cos(rot) * s, n = Math.sin(rot) * s;
  const X = (u, v) => cx + u * c - v * n, Y = (u, v) => cy + u * n + v * c;
  g.moveTo(X(0, 0.9), Y(0, 0.9));
  g.bezierCurveTo(X(-1.3, -0.1), Y(-1.3, -0.1), X(-0.6, -1.1), Y(-0.6, -1.1), X(0, -0.35), Y(0, -0.35));
  g.bezierCurveTo(X(0.6, -1.1), Y(0.6, -1.1), X(1.3, -0.1), Y(1.3, -0.1), X(0, 0.9), Y(0, 0.9));
}
const oval = (g, cx, cy, rx, ry, rot) => { g.moveTo(cx + Math.cos(rot) * rx, cy + Math.sin(rot) * rx); g.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); };
/** 浮かぶ花びら。list：[{ x, y, rot, c（cols の番号）, heart }]。水面に落ちる影のあとに、色ごとにまとめて塗る */
export function paintPetals(g, list, { rx, ry, cols, shade }) {
  if (!list.length) return;
  g.fillStyle = shade;
  g.beginPath();
  for (const p of list) oval(g, p.x + 1, p.y + 1.5, rx, ry, p.rot);
  g.fill();
  cols.forEach((col, i) => {
    g.fillStyle = col;
    g.beginPath();
    for (const p of list) if (p.c === i) { if (p.heart) heartTilt(g, p.x, p.y, 4, p.rot); else oval(g, p.x, p.y, rx, ry, p.rot); }
    g.fill();
  });
}
