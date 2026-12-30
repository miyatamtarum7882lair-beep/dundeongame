// File: src/ui/lagoon/gunwale.js
// 舟の宿の、船べり（2026-12-31）：甲板のふちに、白い板と桃色の帯の低い囲い。渡し板の両わきには、杭と、たるんだ綱。甲板・板と水のさかいが、どこからでも見分けられる
//   前は、甲板が水の上の平らな床に見えて、舟に乗っている感じがしなかった。橋のかかる所には立てない（水のマスから、となりの甲板の辺にだけ立てる）
import { DECO } from '../../dungeon/tiles.js';
import { art } from '../dungeonRealism.js';
import { lineGL, ovalGL } from '../boxGL.js';
import { glQuad } from '../glScene.js';
import { box, fade } from '../relief/paintKit.js';
import { withK } from '../relief/shapes.js';
import { decoOf, floorOf } from './where.js';

const H = 14, D = 5;   // 高さ・厚み（px）
/** 外がわ：白い板・桃色の帯・金の線・小さな丸い窓。inner：内がわ（窓の無い、板だけ） */
const plankArt = (T, inner) => art(`lagoon:gunwale:${T}:${inner ? 1 : 0}`, T, H, (g) => {
  box(g, '#f3ebf6', 0, 0, T, H); box(g, '#ffffff', 0, 0, T, 2);
  if (inner) { for (const q of [0.25, 0.5, 0.75]) box(g, 'rgba(110,86,140,0.35)', T * q, 2, 1.2, H); } else { box(g, '#ec92b8', 0, 5, T, 5); box(g, '#e8c66a', 0, 4.2, T, 1.1); box(g, '#e8c66a', 0, 10, T, 1.1); g.fillStyle = '#fff3d6'; for (const q of [0.25, 0.75]) { g.beginPath(); g.arc(T * q, 7.5, 1.7, 0, Math.PI * 2); g.fill(); } }
  fade(g, 0, H - 4, T, 4, 'rgba(60,34,92,0)', 'rgba(60,34,92,0.4)');
});

const POST = 17, SAG = 7;   // 杭の高さ・綱のたるみ（px）
/** 渡し板のわき a → b：杭 2 本と、たるんだ綱 1 本（5 秒でゆっくり、上下に 1 px） */
function rope(P, [ax, ay], [bx, by], time, K) {
  const sag = SAG + Math.sin(time * 1.25 + ax * 0.02 + ay * 0.03), at = (t) => P.ground(ax + (bx - ax) * t, ay + (by - ay) * t, POST - 3 - sag * 4 * t * (1 - t));
  for (const [x, y] of [[ax, ay], [bx, by]]) {
    const p = P.ground(x, y, 0), q = P.ground(x, y, POST);
    lineGL(p, q, 5 * p.s, '#7d5d6c', K); lineGL({ x: p.x - 0.9 * p.s, y: p.y }, { x: q.x - 0.9 * q.s, y: q.y }, 2.4 * p.s, '#b6918e', K);
    ovalGL(q.x, q.y, 3.4 * q.s, 2.6 * q.s, '#ffdbe8', K);
  }
  for (const [dy, w, c] of [[1.4, 3, 'rgba(66,40,82,0.6)'], [0, 2.6, '#f4e8d6']]) for (let i = 0; i < 4; i++) {
    const a = at(i / 4), b = at((i + 1) / 4);
    lineGL({ x: a.x, y: a.y + dy * a.s }, { x: b.x, y: b.y + dy * b.s }, w * a.s, c, K);
  }
}

/** 水のマス (x, y) の、甲板と渡し板に面した辺 */
export function gunwaleGL(P, map, x, y, T, x0, y0, K, time = 0) {
  const at = (deck) => (dx, dy) => floorOf(map, x + dx, y + dy) && decoOf(map, x + dx, y + dy) === deck && map.explored[(y + dy) * map.w + x + dx], on = at(DECO.BOATDECK), pl = at(DECO.PLANK), xr = x0 + T, yb = y0 + T;
  if (pl(0, 1)) rope(P, [x0, yb], [xr, yb], time, K);
  if (pl(-1, 0)) rope(P, [x0, y0], [x0, yb], time, K);
  if (pl(1, 0)) rope(P, [xr, y0], [xr, yb], time, K);
  if (pl(0, -1)) rope(P, [x0, y0], [xr, y0], time, K);
  const n = on(0, -1), s = on(0, 1), w = on(-1, 0), e = on(1, 0);
  if (!(n || s || w || e)) return;
  const G = (a, b, h) => P.ground(a, b, h), x1 = x0 + T, y1 = y0 + T, out = plankArt(T, false), inn = plankArt(T, true);
  const put = (im, a, b, k) => glQuad(im, G(...a, H), G(...b, H), G(...b, 0), G(...a, 0), 0, 0, im.width, im.height, withK([k, k, k, 1], K));
  const cap = (xa, ya, xb, yb) => glQuad(null, G(xa, ya, H), G(xb, ya, H), G(xb, yb, H), G(xa, yb, H), 0, 0, 0, 0, withK([0.98, 0.95, 1, 1], K));
  if (s) { put(inn, [x0, y1 + D], [x1, y1 + D], 0.86); cap(x0, y1, x1, y1 + D); }   // 奥のふち：見えるのは、内がわ
  if (w) { if (P.tx > x0) put(out, [x0, y1], [x0, y0], 0.8); else put(inn, [x0 - D, y0], [x0 - D, y1], 0.7); cap(x0 - D, y0, x0, y1); }
  if (e) { if (P.tx < x1) put(out, [x1, y0], [x1, y1], 0.8); else put(inn, [x1 + D, y1], [x1 + D, y0], 0.7); cap(x1, y0, x1 + D, y1); }
  if (n) { cap(x0, y0 - D, x1, y0); put(out, [x0, y0], [x1, y0], 1); }   // 手前のふち：外がわ
}
