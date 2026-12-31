// File: src/dungeon/gridMath.js
// マス目に関する計算。画面に依存しない。
import { clamp } from '../core/util.js';

export const DIRS8 = [
  { dx: 0, dy: -1 }, { dx: 1, dy: -1 }, { dx: 1, dy: 0 }, { dx: 1, dy: 1 },
  { dx: 0, dy: 1 }, { dx: -1, dy: 1 }, { dx: -1, dy: 0 }, { dx: -1, dy: -1 }
];

// 入力のアクション名 → [dx, dy]
export const ACTION_DIRS = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
  upLeft: [-1, -1],
  upRight: [1, -1],
  downLeft: [-1, 1],
  downRight: [1, 1]
};

export const chebyshev = (ax, ay, bx, by) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

// 1歩進めるか。斜めは、角の2マスが両方とも通れるときだけ
export function canStep(isWalkable, x, y, dx, dy) {
  if (!isWalkable(x + dx, y + dy)) return false;
  if (dx !== 0 && dy !== 0) {
    if (!isWalkable(x + dx, y) || !isWalkable(x, y + dy)) return false;
  }
  return true;
}

/**
 * 押された・引かれた 1 歩（2026-12-31）：(dx, dy) へ。斜めの先へ行けないときは、横か縦だけ（壁に沿ってすべる）。壁の角は、すり抜けない
 * @param {(x: number, y: number) => boolean} isWalkable 壁かどうか（角を見る）
 * @param {(x: number, y: number) => boolean} free 着くマスに、立てるか（ほかの子・段差）
 * @returns {{ x: number, y: number } | null}
 */
export function slideStep(isWalkable, free, x, y, dx, dy) {
  for (const [sx, sy] of dx && dy ? [[dx, dy], [dx, 0], [0, dy]] : [[dx, dy]]) {
    if (canStep(isWalkable, x, y, sx, sy) && free(x + sx, y + sy)) return { x: x + sx, y: y + sy };
  }
  return null;
}

/**
 * マス (x, y) に通れない物を置くと、1 マス幅の通り道がふさがるか（2026-12-31）。floor(x, y)：歩けるか
 *   通り道の中と、その出口の正面。L 字に欠けた部屋の首に研究室の大釜・時計塔の歯車が、家の戸口に天蓋の寝台が立って、行き止まりになっていた
 */
export function shutsLane(floor, x, y) {
  if ((!floor(x - 1, y) && !floor(x + 1, y)) || (!floor(x, y - 1) && !floor(x, y + 1))) return true;
  return [[0, -1], [0, 1], [-1, 0], [1, 0]].some(([dx, dy]) => floor(x + dx, y + dy) && !floor(x + dx + dy, y + dy + dx) && !floor(x + dx - dy, y + dy - dx));
}

// (sx, sy) からの歩数。行けない場所は -1
export function bfsDistances(w, h, isWalkable, sx, sy) {
  const dist = new Int16Array(w * h).fill(-1);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  dist[sy * w + sx] = 0;
  queue[tail++] = sy * w + sx;
  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;
    for (const d of DIRS8) {
      const nx = x + d.dx;
      const ny = y + d.dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (dist[ny * w + nx] !== -1) continue;
      if (!canStep(isWalkable, x, y, d.dx, d.dy)) continue;
      dist[ny * w + nx] = dist[idx] + 1;
      queue[tail++] = ny * w + nx;
    }
  }
  return dist;
}

// 2点を結ぶ線上のマス（両端を含む）
export function lineTiles(x0, y0, x1, y1) {
  const pts = [];
  let x = x0;
  let y = y0;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  for (;;) {
    pts.push([x, y]);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
  }
  return pts;
}

// マス (tx, ty) の足元の中心（ピクセル）。小数のマス座標も使える
export function tileFeet(tx, ty, T) {
  return { x: tx * T + T / 2, y: ty * T + T };
}

// 足元の y から、描画の行を求める。ちょうどマスの下端にいるときは、そのマスの行
export function depthRow(feetY, T) {
  return Math.ceil(feetY / T - 1e-6) - 1;
}

// カメラの位置を、マップの内側に収める。マップが画面より小さいときは中央に置く
export function clampCamera(cx, cy, mapPxW, mapPxH, lw, lh) {
  return {
    x: mapPxW <= lw ? (mapPxW - lw) / 2 : clamp(cx, 0, mapPxW - lw),
    y: mapPxH <= lh ? (mapPxH - lh) / 2 : clamp(cy, 0, mapPxH - lh)
  };
}

// まわり 8 マスの [dx, dy]。並びで結果が変わる（先に見つかったマスを使う）ので、3 とおりを分けて持つ
/** 左上から右下へ（読む順） */
export const AROUND8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
/** まっすぐ 4 つ → ななめ 4 つ（近いほうから探す） */
export const NEAR8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
/** 上から時計回り */
export const RING8 = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
/** 四角（x・y・w・h）の中か */
export const inRect = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
/** 地図の中か */
export const inMap = (map, x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h;
/** 四角のまん中のマス */
export const centerOf = (r) => ({ x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) });

/** 向きを上下左右に丸める。横方向優先。 */
export function snapDir(dir) {
  if (dir.dx !== 0 && Math.abs(dir.dx) >= Math.abs(dir.dy)) return { dx: Math.sign(dir.dx), dy: 0 };
  if (dir.dy !== 0) return { dx: 0, dy: Math.sign(dir.dy) };
  return { dx: 0, dy: 1 };
}

/** 拘束者の相対位置を front/back/left/right に分類する。 */
export function bindSideOf(dx, dy, dir) {
  const d = snapDir(dir);
  const forward = dx * d.dx + dy * d.dy;
  const right = dx * -d.dy + dy * d.dx;
  if (Math.abs(forward) >= Math.abs(right)) return forward > 0 ? 'front' : 'back';
  return right > 0 ? 'right' : 'left';
}
