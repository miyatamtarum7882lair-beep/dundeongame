// File: src/ui/arcade/roof.js
// アーケード通りの、立体の飾り（2026-12-31。GPU の面。1 行ごと）
//   前（キャラのうしろ）：店の口の上の壁・日よけ・出っぱった看板・大通りの袖看板（arcadeFrontRow。ui/view/stageRows.js から）
//   上（キャラのあと）　：ガラス屋根の鉄の骨と硝子・吊り下げの丸い灯り・ハートの旗（arcadeRoofRow）
//   屋根の骨は、壁の上（236）より高い。先の床は、画面のもっと下に写るので、隠れない
import { TILE } from '../../dungeon/tiles.js';
import { artCache, heart } from '../drawKit.js';
import { domainCovers } from '../domain/cover.js';
import { glFx, glQuad, glSceneActive } from '../glScene.js';
import { lineGL } from '../boxGL.js';
import { LINTEL, arcadeFace, frontOf, innerOf } from './fronts.js';
import { shopOfKind, drawWare } from './wares.js';

const WH = 236, RISE = 74, SEG = 10, GAP = 3;   // 壁の高さ・屋根のふくらみ・骨の分け目・骨の間隔（行）
const SIGN_TOP = 152, SIGN_LOW = 112;            // 看板の上下（fronts.js の SIGN・BELT と同じ所）
const art = artCache(2);
const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const FONT = '"Hiragino Maru Gothic ProN","Yu Gothic UI","Yu Gothic","Meiryo",sans-serif';

/** 日よけの布（1 マス。上が奥） */
const cloth = (kind) => art(`arcAwn:${kind}`, 64, 28, (g) => { const [a, b] = shopOfKind(kind).awn; for (let k = 0; k < 8; k++) box(g, k % 2 ? b : a, k * 8, 0, 8, 28); const gr = g.createLinearGradient(0, 0, 0, 28); gr.addColorStop(0, 'rgba(50,10,50,0.42)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0.2)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 28); });
/** 日よけのたれ（波の形） */
const fringe = (kind) => art(`arcFrg:${kind}`, 64, 10, (g) => { const [a, b] = shopOfKind(kind).awn; for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? b : a; g.beginPath(); g.moveTo(k * 8, 0); g.lineTo(k * 8 + 8, 0); g.lineTo(k * 8 + 8, 5); g.arc(k * 8 + 4, 5, 4, 0, Math.PI); g.closePath(); g.fill(); } box(g, 'rgba(50,10,50,0.22)', 0, 0, 64, 1.6); });
/** 丸い灯り（まん中 (20, 26)） */
const globe = () => art('arcGlobe', 40, 48, (g) => {
  const gr = g.createRadialGradient(20, 26, 2, 20, 26, 20); gr.addColorStop(0, 'rgba(255,236,190,0.75)'); gr.addColorStop(1, 'rgba(255,214,150,0)'); g.fillStyle = gr; g.fillRect(0, 6, 40, 42);
  box(g, '#5c5470', 19, 0, 2, 16); box(g, '#c9a55a', 15, 14, 10, 4); g.fillStyle = '#ffedc6'; g.beginPath(); g.arc(20, 26, 9.5, 0, 7); g.fill(); g.fillStyle = '#fffdf2'; g.beginPath(); g.arc(18, 24, 5, 0, 7); g.fill(); box(g, '#c9a55a', 17, 35, 6, 2);
});
/** ハートの旗（36×46） */
const flag = (v) => art(`arcFlag:${v}`, 36, 46, (g) => {
  const [a, b] = [['#e8588a', '#fff2e8'], ['#fff2e8', '#e8588a'], ['#8a6ac0', '#ffe6f0'], ['#f2b04a', '#fff8ea']][v % 4];
  g.fillStyle = a; g.beginPath(); g.moveTo(2, 2); g.lineTo(34, 2); g.lineTo(34, 36); g.lineTo(18, 44); g.lineTo(2, 36); g.closePath(); g.fill();
  box(g, 'rgba(255,255,255,0.35)', 2, 2, 32, 2); g.fillStyle = b; heart(g, 18, 18, 9); box(g, b, 7, 30, 22, 1.6); box(g, '#caa45a', 0, 0, 36, 3);
});
/** 袖看板（34×54）：大通りの店の、横に出た看板 */
const sleeve = (kind) => art(`arcSleeve:${kind}`, 34, 54, (g) => {
  const S = shopOfKind(kind), ch = [...S.name].slice(0, 2);
  box(g, '#4b4260', 0, 0, 34, 54); box(g, S.sign, 2, 2, 30, 50); g.strokeStyle = S.ink; g.globalAlpha = 0.8; g.lineWidth = 1.2; g.strokeRect(4.5, 4.5, 25, 45); g.globalAlpha = 1;
  if (S.name.length > 2) { g.fillStyle = 'rgba(255,250,240,0.95)'; g.beginPath(); g.arc(17, 27, 12, 0, 7); g.fill(); drawWare(g, kind, 17, 36, 19, 1); return; }
  g.font = `bold 19px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = S.ink; ch.forEach((c, k) => g.fillText(c, 17, ch.length === 1 ? 28 : 17 + k * 21));
});
/** 壁の絵の、上から h（壁の高さで）ぶん */
const topPart = (im) => im.height * ((WH - LINTEL) / WH);

const plans = new WeakMap();
/** 地図ごとに 1 回：行 → 飾りの一覧 */
function planOf(map) {
  let L = plans.get(map);
  if (L) return L;
  L = { front: new Map(), lamps: [], ribs: new Map() };
  plans.set(map, L);
  const put = (m, y, o) => { if (!m.has(y)) m.set(y, []); m.get(y).push(o); };
  const A = map.district?.arcade;
  if (!A) return L;
  const wall = (x, y) => map.tileAt(x, y) === TILE.WALL && !map.decoAt(x, y);
  for (const s of map.district.shops ?? []) {
    for (const d of s.doors) put(L.front, d.y, { t: 'lintel', s, x: d.x, y: d.y, side: d.side });
    if (s.open && s.front === 's') put(L.front, s.y + s.h, { t: 'awning', s, x: s.x, y: s.y + s.h });
    if (!s.gap && s.front === 's') put(L.front, s.y + s.h, { t: 'sign', s, x: s.x, y: s.y + s.h });
    if (!s.gap) for (const [wx, dir] of [[A.ax0 - 1, 1], [A.ax1 + 1, -1]]) if (s.x + s.w === wx || s.x - 1 === wx) { const y = s.y + (s.h >> 1) - 1; put(L.front, y, { t: 'sleeve', s, x: wx, y, dir }); L.lamps.push({ x: wx + (dir > 0 ? 1.3 : -0.3), y: y + 0.6, h: 140, r: 1.5, i: 0.4, col: '255,214,170' }); }
    if (s.open) { L.lamps.push({ x: s.x + s.w / 2, y: s.y + s.h / 2, h: 150, r: Math.max(2.3, s.w * 0.42), i: 0.66, col: '255,226,182', room: true }); if (s.front === 's') for (let u = 1; u < s.w; u += 3) L.lamps.push({ x: s.x + u, y: s.y + s.h + 1.3, h: 60, r: 1.7, i: 0.42, col: '255,208,150' }); }
  }
  const inSt = (y) => A.streets.some((q) => y >= q - 1 && y <= q + A.streetH);
  for (let y = A.top + 1, n = 0; y <= A.bottom; y += GAP, n++) if (!inSt(y) && wall(A.ax0 - 1, y) && wall(A.ax1 + 1, y)) { put(L.ribs, y, { k: 'ave', y, n }); for (const x of [A.ax0 + 0.75, A.ax1 + 0.25]) L.lamps.push({ x, y: y + 0.5, h: 168, r: 2.1, i: 0.58, col: '255,232,196', globe: true, n }); }
  for (const q of A.streets) for (const [xa, xb] of [[4, A.ax0 - 1], [A.ax1 + 2, map.w - 4]]) for (let x = xa, n = 0; x <= xb; x += 3, n++) {   // x：骨の立つ、マスの境目
    put(L.ribs, q, { k: 'st', x, to: Math.min(xb, x + 3), y0: q, y1: q + A.streetH, n });
    if (n % 2 === 0) L.lamps.push({ x: x + 1.5, y: q + 1.5, h: 172, r: 2.2, i: 0.56, col: '255,232,196', globe: true, n });
  }
  L.rows = new Map();
  for (const l of L.lamps) if (l.globe) put(L.rows, Math.floor(l.y), l);
  return L;
}

const seen = (map, x, y) => { const X = Math.max(0, Math.min(map.w - 1, x)), Y = Math.max(0, Math.min(map.h - 1, y)), i = Y * map.w + X; return map.explored[i] ? (map.visible[i] ? 1 : 0.5) : 0; };
const tintOf = (k, a, m = 1) => [k * m, k * m, k * m, a];

/** 口の上の壁・日よけ・看板（その行の壁のあと・キャラの前） */
export function arcadeFrontRow(map, y, { T, P, camX, camY, xa, xb, AL }) {
  if (map.terrain !== 'arcade' || !glSceneActive()) return;
  const list = planOf(map).front.get(y);
  if (!list) return;
  const G = (x, wy, h) => P.ground(x - camX, wy - camY, h);
  for (const o of list) {
    const { s } = o;
    if (o.t === 'lintel') {
      const { x } = o, k = Math.max(seen(map, x, y), seen(map, x, y + 1) * 0.5);
      if (x < xa - 1 || x > xb + 1 || !k || domainCovers(map, x, y)) continue;
      const wi = map.tileAt(x - 1, y) === TILE.WALL ? y * map.w + x - 1 : map.tileAt(x + 1, y) === TILE.WALL ? y * map.w + x + 1 : y * map.w + x;
      AL.fxWall(wi, y);
      const a = AL.wallA(wi), x0 = x * T, x1 = x0 + T, y0 = y * T, y1 = y0 + T;
      if (a <= 0.02) continue;
      if (o.side === 'avenue') {   // 大通りへの口：横の面と、下の面
        for (const [wx, dir] of [[x0, -1], [x1, 1]]) if (dir < 0 ? P.tx < wx - camX : P.tx > wx - camX) { const im = arcadeFace(map, x, y - 1, dir), v = topPart(im); glQuad(im, G(wx, y0, WH), G(wx, y1, WH), G(wx, y1, LINTEL), G(wx, y0, LINTEL), 0, 0, im.width, v, tintOf(k, a, 0.62)); }
        glQuad(null, G(x0, y1, LINTEL + 9), G(x1, y1, LINTEL + 9), G(x1, y1, LINTEL), G(x0, y1, LINTEL), 0, 0, 0, 0, [0.2 * k, 0.15 * k, 0.24 * k, a]);
      } else {
        const south = y > s.y, im = south ? (o.side === 'front' ? frontOf(s)[x - s.x] : arcadeFace(map, s.x - 1 + (x & 1) * 0, y, 0)) : innerOf(s, x), v = topPart(im), c = tintOf(k, a), d = tintOf(k, a, 0.86);
        glQuad(im, G(x0, y1, WH), G(x1, y1, WH), G(x1, y1, LINTEL), G(x0, y1, LINTEL), 0, 0, im.width, v, [c, c, d, d]);
      }
      glQuad(null, G(x0, y0, WH), G(x1, y0, WH), G(x1, y1, WH), G(x0, y1, WH), 0, 0, 0, 0, [0.13 * k, 0.1 * k, 0.17 * k, a]);   // 上の面
      continue;
    }
    if (o.t === 'sleeve') {
      const { x, dir } = o, k = seen(map, x + dir, y);
      if (x < xa - 1 || x > xb + 1 || !k || domainCovers(map, x, y)) continue;
      AL.fxWall(y * map.w + x, y);
      const a = AL.wallA(y * map.w + x), bx = dir > 0 ? (x + 1) * T : x * T - 34, wy = (y + 0.6) * T, im = sleeve(s.kind);
      if (a <= 0.02) continue;
      glQuad(null, G(bx + 34, wy - 6, 190), G(bx + 34, wy, 190), G(bx + 34, wy, 134), G(bx + 34, wy - 6, 134), 0, 0, 0, 0, [0.2 * k, 0.17 * k, 0.27 * k, a]);
      glQuad(im, G(bx, wy, 190), G(bx + 34, wy, 190), G(bx + 34, wy, 134), G(bx, wy, 134), 0, 0, im.width, im.height, tintOf(k, a, 1.05));
      continue;
    }
    for (let u = 0; u < s.w; u++) {
      const x = s.x + u, k = seen(map, x, y + 1), i = y * map.w + x;
      if (x < xa - 1 || x > xb + 1 || !k || domainCovers(map, x, y)) continue;
      const wi = map.tiles[i] === TILE.WALL ? i : i - u - 1;
      AL.fxWall(wi, y);
      const a = AL.wallA(wi), y1 = (y + 1) * T, xl = x * T + (u ? 0 : 3), xr = (x + 1) * T - (u === s.w - 1 ? 3 : 0);
      if (a <= 0.02) continue;
      if (o.t === 'sign') {   // 看板を、壁から 7 出す
        const im = frontOf(s)[u], n = im.height / WH, c = tintOf(k, a, 1.02), d = 7, fu = im.width / T;
        glQuad(null, G(xl, y1, SIGN_TOP), G(xr, y1, SIGN_TOP), G(xr, y1 + d, SIGN_TOP), G(xl, y1 + d, SIGN_TOP), 0, 0, 0, 0, [0.86 * k, 0.78 * k, 0.82 * k, a]);
        glQuad(im, G(xl, y1 + d, SIGN_TOP), G(xr, y1 + d, SIGN_TOP), G(xr, y1 + d, SIGN_LOW), G(xl, y1 + d, SIGN_LOW), (xl - x * T) * fu, (WH - SIGN_TOP) * n, (xr - x * T) * fu, (WH - SIGN_LOW) * n, c);
        if (!u && P.tx < xl - camX) glQuad(null, G(xl, y1, SIGN_TOP), G(xl, y1 + d, SIGN_TOP), G(xl, y1 + d, SIGN_LOW), G(xl, y1, SIGN_LOW), 0, 0, 0, 0, [0.24 * k, 0.17 * k, 0.28 * k, a]);
        if (u === s.w - 1 && P.tx > xr - camX) glQuad(null, G(xr, y1 + d, SIGN_TOP), G(xr, y1, SIGN_TOP), G(xr, y1, SIGN_LOW), G(xr, y1 + d, SIGN_LOW), 0, 0, 0, 0, [0.24 * k, 0.17 * k, 0.28 * k, a]);
      } else {   // 日よけ
        const im = cloth(s.kind), fr = fringe(s.kind), ya = y1 + 1, yb = y1 + 27, h0 = 113, h1 = 98;
        glQuad(null, G(xl, ya, 97), G(xr, ya, 97), G(xr, ya, 74), G(xl, ya, 74), 0, 0, 0, 0, [[0.06, 0.01, 0.08, 0.34 * a], [0.06, 0.01, 0.08, 0.34 * a], [0.06, 0.01, 0.08, 0], [0.06, 0.01, 0.08, 0]]);   // 窓に落ちる影
        glQuad(im, G(xl, ya, h0), G(xr, ya, h0), G(xr, yb, h1), G(xl, yb, h1), 0, 0, im.width, im.height, tintOf(k, a));
        glQuad(fr, G(xl, yb, h1), G(xr, yb, h1), G(xr, yb, h1 - 9), G(xl, yb, h1 - 9), 0, 0, fr.width, fr.height, tintOf(k, a, 0.94));
      }
    }
  }
  glFx();
}

const STEEL = [0.74, 0.7, 0.83], DARK = [0.36, 0.32, 0.45];
const curve = (t) => ({ u: (1 - Math.cos(Math.PI * t)) / 2, h: WH + 4 + RISE * Math.sin(Math.PI * t) });
/** ガラス屋根（その行のキャラのあと） */
export function arcadeRoofRow(map, y, { T, P, camX, camY, xa, xb, hero, fade = 1, time = 0 }) {
  if (map.terrain !== 'arcade' || !glSceneActive() || fade <= 0.02) return;
  const L = planOf(map), A = map.district?.arcade, G = (x, wy, h) => P.ground(x - camX, wy - camY, h);
  const ribs = L.ribs.get(y), lamps = L.rows?.get(y);
  if (!ribs && !lamps) return;
  glFx(-1000, 0, 0);
  for (const r of ribs ?? []) {
    if (r.k === 'ave') {
      const k = seen(map, A.ax0, y);
      if (!k || domainCovers(map, A.ax0 + 3, y)) continue;
      const x0 = A.ax0 * T, w = (A.ax1 - A.ax0 + 1) * T, wy = (y + 0.5) * T, a = fade * (0.55 + 0.45 * k) * (hero ? Math.max(0, Math.min(1, 1.6 - (y - hero.y))) : 1), m = 0.6 + 0.4 * k;
      if (a <= 0.02) continue;   // 主人公より手前の骨は消す
      const back = L.ribs.has(y - GAP) && L.ribs.get(y - GAP).some((q) => q.k === 'ave');
      let p = curve(0), pt = G(x0, wy, p.h), pb = G(x0, wy, p.h - 7), pn = back ? G(x0, wy - GAP * T, p.h) : null, pi = G(x0 + 8, wy, p.h - 22);
      for (let q = 1; q <= SEG; q++) {
        const c = curve(q / SEG), X = x0 + w * c.u, inX = x0 + w / 2 + (w / 2 - 8) * (c.u * 2 - 1), t = G(X, wy, c.h), b = G(X, wy, c.h - 7), i = G(inX, wy, c.h - 20 - 4 * Math.sin((Math.PI * q) / SEG)), n = back ? G(X, wy - GAP * T, c.h) : null;
        if (back) {   // 硝子（となりの骨とのあいだ）：上ほど、空の色
          const g0 = 0.05 + 0.05 * Math.sin((Math.PI * (q - 0.5)) / SEG);
          glQuad(null, pn, n, t, pt, 0, 0, 0, 0, [0.72, 0.82, 1, g0 * a]);
          if (q === 3 || q === 7) glQuad(null, pn, { ...pn, x: pn.x + (n.x - pn.x) * 0.3, y: pn.y + (n.y - pn.y) * 0.3 }, { ...pt, x: pt.x + (t.x - pt.x) * 0.3, y: pt.y + (t.y - pt.y) * 0.3 }, pt, 0, 0, 0, 0, [1, 0.93, 0.97, 0.12 * a]);
          if (q < SEG) lineGL(n, t, 1.7 * t.s, `rgba(${q % 2 ? '150,140,176' : '196,188,214'},${(0.8 * a).toFixed(3)})`);
        }
        const l = 0.82 + 0.3 * Math.sin((Math.PI * q) / SEG);
        glQuad(null, pt, t, b, pb, 0, 0, 0, 0, [STEEL[0] * l * m, STEEL[1] * l * m, STEEL[2] * l * m, a]);
        lineGL(pb, b, 1.2 * b.s, `rgba(60,50,82,${a.toFixed(3)})`);
        lineGL(pi, i, 1.8 * i.s, `rgba(122,112,150,${a.toFixed(3)})`); lineGL(q % 2 ? pb : pi, q % 2 ? i : b, 1.1 * i.s, `rgba(150,140,178,${(0.9 * a).toFixed(3)})`);   // 内がわの細い骨と、筋かい
        pt = t; pb = b; pn = n; pi = i;
      }
      // 骨の足：壁の上の金具
      for (const [bx, d] of [[x0, 1], [x0 + w, -1]]) glQuad(null, G(bx, wy, WH + 14), G(bx + d * 12, wy, WH + 14), G(bx + d * 5, wy, WH - 22), G(bx, wy, WH - 22), 0, 0, 0, 0, [DARK[0] * m, DARK[1] * m, DARK[2] * m, a]);
      if (r.n % 2 === 0) for (const [f, v] of [[0.3, 0], [0.5, 1], [0.7, 2]]) {   // ハートの旗
        const sw = 1.6 * Math.sin(time * 1.1 + f * 7 + y), X = x0 + w * f, top = curve(Math.acos(1 - 2 * f) / Math.PI).h - 24, im = flag(v + r.n / 2 + (v === 1 ? 1 : 0));
        lineGL(G(X, wy, top + 6), G(X, wy, top), 1.2, `rgba(90,80,112,${a.toFixed(3)})`);
        glQuad(im, G(X - 15, wy, top), G(X + 15, wy, top), G(X + 15 + sw, wy, top - 39), G(X - 15 + sw, wy, top - 39), 0, 0, im.width, im.height, tintOf(m, a));
      }
      continue;
    }
    // 東西の通り：北の店の上から、南の店の上へ。主人公より手前（南）は消す（近くの骨が、画面を横切る）
    const k = Math.max(seen(map, r.x, r.y0 + 1), seen(map, r.to - 1, r.y0 + 1));
    if (!k || r.to < xa - 1 || r.x > xb + 1 || domainCovers(map, r.x, r.y0 + 1)) continue;
    const a = fade * (0.5 + 0.4 * k), x0 = r.x * T, x1 = r.to * T, y0 = r.y0 * T, d = (r.y1 - r.y0) * T, m = 0.6 + 0.4 * k;
    let pv = null;
    for (let q = 0; q <= SEG; q++) {
      const t = q / SEG, u = (1 - Math.cos(Math.PI * t)) / 2, h = WH + 4 + RISE * 0.5 * Math.sin(Math.PI * t), wy = y0 + d * u, f = hero ? Math.max(0, Math.min(1, 1.4 - (wy / T - hero.y))) : 1;
      if (f <= 0) break;
      const c = G(x0, wy, h), n = G(x1, wy, h), af = a * f;
      if (pv && x1 > x0) glQuad(null, pv.c, pv.n, n, c, 0, 0, 0, 0, [0.72, 0.82, 1, 0.07 * af]);
      if (pv) lineGL(pv.c, c, 3.6 * c.s, `rgba(${Math.round(176 * m)},${Math.round(166 * m)},${Math.round(198 * m)},${af.toFixed(3)})`);
      if (q % 2 === 0 && x1 > x0) lineGL(c, n, (q ? 1.4 : 3) * c.s, `rgba(150,140,176,${(0.7 * af).toFixed(3)})`);
      pv = { c, n };
    }
  }
  for (const l of lamps ?? []) {
    const lx = Math.floor(l.x), k = seen(map, lx, y);
    if (!k || l.x < xa - 1 || l.x > xb + 2 || domainCovers(map, lx, y)) continue;
    const front = hero ? Math.max(0, Math.min(1, 1 - (y - hero.y - 0.4) / 1.4)) : 1, a = fade * (0.5 + 0.5 * k) * Math.max(0.12, front);   // 主人公より手前の灯りは、薄く
    const im = globe(), wx = l.x * T, wy = l.y * T, [p, q, r, s] = [G(wx - 17, wy, l.h + 22), G(wx + 17, wy, l.h + 22), G(wx + 17, wy, l.h - 19), G(wx - 17, wy, l.h - 19)];
    if (p.z <= 60) continue;
    lineGL(G(wx, wy, l.h + 22), G(wx, wy, 258), 1.3 * p.s, `rgba(92,84,112,${(a * front).toFixed(3)})`);
    glQuad(im, p, q, r, s, 0, 0, im.width, im.height, tintOf(0.7 + 0.3 * k, a));
  }
  glFx();
}

/** 光の場へ渡す灯り（ui/lampSources.js の lampLights から）。at：画面の点・pool：床の光だまり・dimOf：遠くと、溶けた壁の弱まり */
export function arcadeLights(out, map, { T, xa, xb, ya, yb, at, pool, k, dimOf }) {
  for (const L of planOf(map).lamps) {
    const x = Math.floor(L.x), y = Math.min(map.h - 1, Math.floor(L.y)), i = y * map.w + x;
    if (L.x < xa - 3 || L.x > xb + 3 || L.y < ya - 3 || L.y > yb + 2 || !map.explored[i] || domainCovers(map, x, y)) continue;
    const v = (map.visible[i] ? 1 : 0.6) * dimOf(x, y);
    if (v < 0.03) continue;
    if (!L.room) { const q = at(L.x * T, L.y * T, L.h); out.push({ x: q.x, y: q.y, r: T * 1.05 * q.s * k, i: 0.5 * L.i * v, col: L.col, glow: 0.08 * L.i * v }); }
    pool(L.x * T, (L.y + 0.3) * T, L.r, L.col, L.i * v, 0.035 * L.i * v);
  }
}
