// File: src/ui/life/drips.js
// しずく（2026-12-31）：天井・のき先・橋のふちから 1 滴ずつ落ちて、着いた所に、水なら輪が 2 つ、床なら小さなはねと輪が 1 つ
//   前のしずく（ui/atmosphere.js の舞うもの）は、部屋じゅうに線が降るだけで、床に着いても何も起きなかった
//   落ちる所は、地図ごとに 1 回だけ決める（同じ割れ目から、同じ所へ落ちる）。乱数は tileHash だけ
import { TILE, DECO } from '../../dungeon/tiles.js';
import { levelAt, levelH, liftAt, stairAt, inUnder } from '../../dungeon/levels.js';
import { spanAt } from '../span3d.js';
import { tileHash } from '../mapRealism.js';
import { viewZoom } from '../viewZoom.js';
import { persp } from '../perspective.js';
import { domainCovers } from '../domain/cover.js';
import { drawnPuddles } from '../realism/puddles.js';

const FALL = 1100;      // 落ちる速さの増え方（世界の高さ/秒²）
const RING = 1.3;       // 輪の広がる秒
const HIGH = 176, COL = '206,222,255';
const SOFT = [1.3, 1.05, 0.8, 0.55];   // ぬれた跡の、重ねる楕円（外ほどうすい）
const WATERY = new Set([DECO.WATER, DECO.ONSEN, DECO.LAKE, DECO.POOLW, DECO.FLOATLAMP, DECO.BOAT]);
/** 水のマスか（壁のうち、上から水の面が見えるもの） */
export const isWatery = (map, x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h && map.tiles[y * map.w + x] === TILE.WALL && WATERY.has(map.deco[y * map.w + x]);

const dry = (map, x, y) => map.tiles[y * map.w + x] === TILE.FLOOR && !stairAt(map, x, y) && !spanAt(map, x, y);
/** 場所の種類ごとの、選び方：落ちてよいマスなら { fy 縦の位置（マスの中の割合）, wet 水の面か } */
const PICK = {
  water: (map, x, y) => (isWatery(map, x, y) ? { fy: 0.5, wet: true } : null),
  floor: (map, x, y) => (dry(map, x, y) && !levelAt(map, x, y) ? { fy: 0.5 } : null),
  edge: (map, x, y) => (dry(map, x, y) && !levelAt(map, x, y) && y > 0 && map.tiles[(y - 1) * map.w + x] === TILE.WALL && !map.deco[(y - 1) * map.w + x] ? { fy: 0.14 } : null),
  mouth: (map, x, y) => ((stairAt(map, x, y)?.bot ?? 0) < 0 && !stairAt(map, x, y).top ? { fy: 0.3 } : null),   // 地下へ下りる階段の口（ふちの石から）
  span: (map, x, y) => {   // 橋の南のふちの、すぐ手前へ
    const sp = spanAt(map, x, y);
    if (!sp || spanAt(map, x, y + 1) || y + 1 >= map.h) return null;
    const i = (y + 1) * map.w + x, wet = isWatery(map, x, y + 1);
    return wet || (map.tiles[i] === TILE.FLOOR && !stairAt(map, x, y + 1)) ? { fy: 1.05, wet, dy: 1, from: sp.own } : null;
  }
};

const cache = new WeakMap();
/** しずくの落ちる所の一覧 */
export function dripSpots(map, conf, under, PC, T) {
  let m = cache.get(map);
  if (!m) cache.set(map, m = new Map());
  let list = m.get(conf);
  if (list) return list;
  m.set(conf, list = []);
  const [at, n, per, high = HIGH] = conf, RH = levelH(map, PC);
  const put = (x, y, p, base) => {
    const u = tileHash(x, y, 9731), dy = p.dy ?? 0;
    list.push({
      tx: x, ty: y + dy, wx: (x + 0.2 + 0.6 * tileHash(y, x, 9732)) * T, wy: (y + (p.fy === 0.5 ? 0.25 + 0.5 * tileHash(x, y, 9733) : p.fy)) * T, base, wet: Boolean(p.wet),
      h: p.from ? p.from * RH - 10 : high + base, per: per[0] + (per[1] - per[0]) * u, ph: tileHash(x, y, 9734) * 60
    });
  };
  const U = map.under;
  if (under && at === 'water') {   // 地下の水路・水槽
    for (const r of U?.water ?? []) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (tileHash(x, y, 9735) < n / 10) put(x, y, { fy: 0.5, wet: true }, -U.depth * RH - 14);
    return list;
  }
  for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) {
    const low = inUnder(map, x, y);
    if (Boolean(low) !== Boolean(under) || tileHash(x, y, 9735) >= n / 10) continue;
    if (under) { if (at === 'floor' && map.tiles[y * map.w + x] === TILE.FLOOR && !stairAt(map, x, y)) put(x, y, { fy: 0.5 }, liftAt(map, x, y, PC)); continue; }
    const p = PICK[at] ? PICK[at](map, x, y) : map.deco[y * map.w + x] === DECO[at] ? { fy: 0.97 } : null;   // 置き物の名前（干したシーツのすそ など）
    if (p) put(x, y, p, 0);
  }
  return list;
}

/** いま見えている、しずく。each(しずく, 前に落ちてからの秒, 何滴目か) */
function live(F, rows, each) {
  const { map, PC, T, time, xa, xb, ya, yb, under } = F;
  for (const conf of rows) for (const s of dripSpots(map, conf, under, PC, T)) {
    if (s.tx < xa || s.tx > xb || s.ty < ya || s.ty > yb) continue;
    if (!map.visible[s.ty * map.w + s.tx] || domainCovers(map, s.tx, s.ty)) continue;
    const t = time + s.ph, n = Math.floor(t / s.per);
    each(s, t - n * s.per, n, conf[4] ?? COL);
  }
}
/** その 1 滴の落ちる所：水の面は、毎回少しずれる。床は、いつも同じ所 */
const landing = (s, n, T) => (s.wet ? { x: s.wx + (tileHash(n, s.tx, 9736) - 0.5) * T * 0.4, y: s.wy + (tileHash(s.ty, n, 9737) - 0.5) * T * 0.3 } : { x: s.wx, y: s.wy });

/** 床の段：ぬれたあと・輪・小さなはね */
export function drawDripRings(g, F, rows) {
  const { T, camX, camYt } = F;
  g.save();
  live(F, rows, (s, k, n, col) => {
    const at = landing(s, n, T);
    const q = persp.ground(at.x - camX, at.y - camYt, s.base);
    if (q.z != null && q.z <= 40) return;
    const fade = F.farFade(s.ty);
    if (!s.wet) {   // 落ちる所は、いつも少しぬれている
      const rx = (7 + 5 * tileHash(s.tx, s.ty, 9738)) * q.s, ry = (3.4 + 2 * tileHash(s.ty, s.tx, 9738)) * q.s;
      g.globalAlpha = 0.055 * fade;   // ふちをぼかす（2026-12-31。1 枚の楕円だと、床に灰色の札が落ちているように見えた）
      g.fillStyle = 'rgb(12,8,26)';
      for (const k of SOFT) { g.beginPath(); g.ellipse(q.x, q.y, rx * k, ry * k, 0, 0, Math.PI * 2); g.fill(); }
    }
    if (k > RING) return;
    const rings = s.wet ? 2 : 1, big = s.wet ? 26 : 10;
    g.lineWidth = Math.max(1, (s.wet ? 1.5 : 1.1) * q.s);
    for (let w = 0; w < rings; w++) {
      const u = (k - w * 0.22) / (RING - w * 0.22);
      if (u <= 0 || u >= 1) continue;
      g.globalAlpha = (s.wet ? 0.46 : 0.34) * (1 - u) * (1 - 0.3 * w) * fade;
      g.strokeStyle = `rgb(${col})`;
      const R = (2 + big * u ** 0.65) * q.s;
      g.beginPath(); g.ellipse(q.x, q.y, R, R * 0.5, 0, 0, Math.PI * 2); g.stroke();
    }
    if (k < 0.24) {   // はね：小さな粒が 3 つ、上がって落ちる
      g.globalAlpha = 0.7 * fade;
      g.fillStyle = `rgb(${col})`;
      for (let j = 0; j < 3; j++) {
        const a = tileHash(n + j, s.tx, 9739) * 6.283, h = Math.max(0, 74 * k - 310 * k * k) * q.s;
        g.fillRect(q.x + Math.cos(a) * 34 * k * q.s - 0.7, q.y + Math.sin(a) * 14 * k * q.s - h - 0.7, 1.5 * q.s, 1.5 * q.s);
      }
    }
  });
  g.restore();
}

/** 宙の段：落ちている 1 滴（先が明るい、短い線）。水たまりへ落ちるしずく（ui/realism/puddles.js の輪）にも、同じ線を */
export function drawDripFalls(g, F, rows) {
  const { T, camX, camYt, time, map } = F;
  g.save();
  const fall = (wx, wy, h0, base, left, tx, ty, col) => {   // left：着くまでの秒
    const tf = Math.sqrt((2 * (h0 - base)) / FALL);
    if (left > tf) return;
    const t = tf - left, h = h0 - 0.5 * FALL * t * t;
    const q = persp.ground(wx - camX, wy - camYt, h);
    if ((q.z != null && q.z <= 40) || viewZoom.hiddenAt?.(tx, ty, Math.max(12, h - base))) return;
    const len = (3 + 0.022 * FALL * t) * q.s;
    g.globalAlpha = 0.72 * F.farFade(ty);
    g.fillStyle = `rgb(${col})`;
    g.fillRect(q.x - 0.65 * q.s, q.y - len, 1.3 * q.s, len);
    g.fillRect(q.x - 1.1 * q.s, q.y - 1.6 * q.s, 2.2 * q.s, 2.2 * q.s);
  };
  live(F, rows, (s, k, n, col) => {
    const at = landing(s, n + 1, T);
    fall(at.x, at.y, s.h, s.base, s.per - k, s.tx, s.ty, col);
  });
  if (F.RL && !F.openAir) for (const p of drawnPuddles(map, F.RL, T, F.under)) {
    if (p.tx < F.xa || p.tx > F.xb || p.ty < F.ya || p.ty > F.yb || !map.visible[p.ty * map.w + p.tx]) continue;
    const base = p.under ? liftAt(map, p.tx, p.ty, F.PC) : 0, t = time + p.seed * 7, n = Math.floor(t / p.drip);
    const b = p.blobs[0];
    fall(p.cx + (tileHash(n + 1, p.tx, 9501) - 0.5) * b.rx * 1.2, p.cy + (tileHash(p.ty, n + 1, 9502) - 0.5) * b.ry * 1.2, base + HIGH, base, p.drip - (t - n * p.drip), p.tx, p.ty, COL);
  }
  g.restore();
}
