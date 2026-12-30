// File: src/ui/east/fixtures.js
// 東洋の町の、小さな置き物（2026-12-31）：薬棚の上の七輪と土瓶（煮える音の出どころ）・軒の風鈴（風鈴の音の出どころ）・宿の湯のみの湯気・湖の桟橋の杭と灯り、つないだ小舟
//   宿の中庭に向いた障子には、竹の葉の影が、ゆっくりゆれる
//   どれも、歩けないマス（薬棚・壁・水・卓）の上か、板のふちに置く。場所は、階ごとに 1 回だけ決める（乱数は tileHash だけ）
import { DECO, TILE } from '../../dungeon/tiles.js';
import { art } from '../dungeonRealism.js';
import { tileHash } from '../mapRealism.js';
import { domainCovers } from '../domain/cover.js';
import { glFx, glSceneActive, glQuad } from '../glScene.js';
import { ovalGL } from '../boxGL.js';
import { latheGL } from '../relief/shapes.js';
import { lampSpots } from '../lampSources.js';
import { hump, rope, stick } from './kit.js';
import { lantern } from './strings.js';
import { shopFloor, shopLamp } from './shopWall.js';
import { innShojiAt } from '../east3d.js';

const TAU = Math.PI * 2;
const SHELF_H = 50, EAVE = 113;   // 薬棚の高さ（ui/east3d.js の EAST_FURN の 0.78 マス）・下の軒の高さ

// ---------------- 絵 ----------------
/** 七輪と土瓶（52 × 50。足もとが (26, 48)） */
const stove = () => art('eaststove', 52, 50, (g) => {
  const gr = g.createRadialGradient(26, 34, 2, 26, 34, 24);
  gr.addColorStop(0, 'rgba(255,140,70,0.42)'); gr.addColorStop(1, 'rgba(255,120,60,0)');
  g.fillStyle = gr; g.fillRect(0, 10, 52, 40);
  g.fillStyle = '#b9977a'; g.beginPath(); g.moveTo(13, 30); g.lineTo(39, 30); g.lineTo(36, 48); g.lineTo(16, 48); g.closePath(); g.fill();   // 七輪
  g.fillStyle = 'rgba(70,40,26,0.35)'; g.beginPath(); g.moveTo(30, 30); g.lineTo(39, 30); g.lineTo(36, 48); g.lineTo(30, 48); g.closePath(); g.fill();
  g.fillStyle = '#e2c4a2'; g.fillRect(12, 28.4, 28, 3.4);
  g.fillStyle = '#3a1a12'; g.fillRect(21, 38, 10, 6.4);
  g.fillStyle = '#ff9a4a'; g.fillRect(22, 40, 8, 4); g.fillStyle = '#ffe08a'; g.fillRect(24, 41.6, 4, 2.4);   // 空気の口の赤い火
  g.fillStyle = '#ff7a3a'; g.fillRect(16, 27.4, 20, 1.8);
  g.fillStyle = '#5b3a30'; g.beginPath(); g.ellipse(26, 20, 12, 8.6, 0, 0, TAU); g.fill();   // 土瓶
  g.fillStyle = '#7c5344'; g.beginPath(); g.ellipse(23.4, 17.6, 7.4, 4.8, 0, 0, TAU); g.fill();
  g.fillStyle = '#4a2c24'; g.beginPath(); g.moveTo(36, 19); g.lineTo(44, 12.6); g.lineTo(45.4, 14.4); g.lineTo(37, 23); g.closePath(); g.fill();   // つぎ口
  g.fillStyle = '#6e483a'; g.beginPath(); g.ellipse(26, 12.4, 6.4, 2.2, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(26, 10, 1.8, 0, TAU); g.fill();
  g.strokeStyle = '#c9a25c'; g.lineWidth = 1.7; g.beginPath(); g.arc(26, 13.4, 10.6, Math.PI * 1.08, Math.PI * 1.92); g.stroke();   // つる
});
/** 風鈴の玉（22 × 34。ひもの上が (11, 0)）と、短冊（10 × 26。上が (5, 0)） */
const bell = (v) => art(`eastbell:${v}`, 22, 34, (g) => {
  const c = ['255,150,184', '150,206,240', '176,226,190'][v];
  g.fillStyle = '#3a2430'; g.fillRect(10.5, 0, 1, 12);
  g.fillStyle = 'rgba(236,246,255,0.42)'; g.beginPath(); g.arc(11, 19, 8.4, Math.PI * 0.82, Math.PI * 2.18); g.closePath(); g.fill();
  g.strokeStyle = `rgba(${c},0.9)`; g.lineWidth = 1.6; g.beginPath(); g.arc(11, 19, 8.4, Math.PI * 0.82, Math.PI * 2.18); g.stroke();
  g.fillStyle = `rgba(${c},0.85)`; for (const [a, b] of [[8, 20], [13.4, 17.6], [11.6, 22]]) { g.beginPath(); g.arc(a, b, 1.7, 0, TAU); g.fill(); }
  g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 1.5; g.beginPath(); g.arc(11, 19, 5.6, Math.PI * 1.1, Math.PI * 1.45); g.stroke();
});
const slip = (v) => art(`eastslip:${v}`, 10, 30, (g) => {
  g.fillStyle = '#3a2430'; g.fillRect(4.6, 0, 0.9, 9);
  g.fillStyle = ['#ffd3e2', '#fff2cf', '#d6ecff'][v]; g.fillRect(1.6, 8, 7, 21);
  g.fillStyle = 'rgba(200,60,110,0.8)'; g.beginPath(); g.arc(3.9, 13.4, 1.4, 0, TAU); g.arc(6.3, 13.4, 1.4, 0, TAU); g.fill(); g.beginPath(); g.moveTo(2.6, 14); g.lineTo(7.6, 14); g.lineTo(5.1, 17.4); g.closePath(); g.fill();   // 小さなハート
  g.fillStyle = 'rgba(90,40,60,0.5)'; for (let k = 0; k < 3; k++) g.fillRect(4.6, 19 + k * 3, 1, 2);
});
const puff = () => art('eastpuff', 48, 48, (g) => {
  for (const [x, y, r, a] of [[24, 26, 21, 0.5], [17, 22, 12, 0.36], [32, 20, 11, 0.36]]) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,250,246,${a})`); gr.addColorStop(1, 'rgba(255,250,246,0)'); g.fillStyle = gr; g.fillRect(0, 0, 48, 48); }
});

/** 障子にうつる、竹の葉の影（80 × 128。左右の 8 は、ゆれるぶんの余り） */
const PAPER = { top: 188, low: 70 };   // 障子の紙の、上と下の高さ（宿の壁の高さは 200。絵は ui/east3d.js の FACES.inn）
const leaves = (v) => art(`eastleaves:${v}`, 80, 128, (g) => {
  g.lineCap = 'round';
  const R = (k, n) => tileHash(k + v * 31, n, 9911), x0 = 16 + 40 * R(0, 1);
  for (const [w, a] of [[3.4, 0.1], [1.8, 0.16]]) { g.strokeStyle = `rgba(46,30,44,${a})`; g.lineWidth = w; g.beginPath(); g.moveTo(x0, 130); g.quadraticCurveTo(x0 + 10 * (R(0, 2) - 0.5), 66, x0 + 26 * (R(0, 3) - 0.5), 8); g.stroke(); }
  for (let k = 0; k < 13; k++) {
    const t = 0.08 + 0.8 * R(k, 4), y = 122 - 112 * t, side = k % 2 ? 1 : -1, len = 17 + 15 * R(k, 5), dir = (side > 0 ? 0.5 : Math.PI - 0.5) + (R(k, 6) - 0.5) * 0.9;
    g.save(); g.translate(x0 + side * 2, y); g.rotate(dir);
    for (const [s, a] of [[1.25, 0.12], [1, 0.2]]) { g.fillStyle = `rgba(46,30,44,${a})`; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.4, -3.6 * s, len * s, 0); g.quadraticCurveTo(len * 0.4, 3.6 * s, 0, 0); g.fill(); }
    g.restore();
  }
});

// ---------------- 場所 ----------------
const cache = new WeakMap();
/** その階の置き物：{ rows: 行 → 一覧, all } */
export function eastFixtures(map, terrain) {
  let P = cache.get(map);
  if (P) return P;
  cache.set(map, P = { rows: new Map(), all: [] });
  const add = (o) => { P.all.push(o); if (!P.rows.has(o.row)) P.rows.set(o.row, []); P.rows.get(o.row).push(o); };
  const deco = (x, y) => (x >= 0 && y >= 0 && x < map.w && y < map.h ? map.deco[y * map.w + x] : -1), floor = (x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h && map.tiles[y * map.w + x] === TILE.FLOOR;
  const far = (kind, x, y, d) => !P.all.some((q) => q.kind === kind && Math.abs(q.x - x) + Math.abs(q.y - y) < d);
  if (terrain === 'apothecary') {
    const shelves = [];
    for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) if (deco(x, y) === DECO.KUSURI && floor(x, y + 1)) shelves.push({ x, y, u: tileHash(x, y, 9901) });
    shelves.sort((a, b) => a.u - b.u);
    for (const s of shelves) if (far('stove', s.x, s.y, 5) && P.all.length < 8) add({ kind: 'stove', x: s.x, y: s.y, row: s.y, u: s.u });
    const lamps = lampSpots(map, terrain).all, eaves = [];
    for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) {
      const i = y * map.w + x;
      if (map.tiles[i] !== TILE.WALL || map.deco[i] || !floor(x, y + 1) || shopFloor(map, x, y + 1, terrain) || map.height?.[i] || map.height?.[i + map.w] || lamps.some((L) => Math.abs(L.x - x) + Math.abs(L.y - y) < 2)) continue;
      const near = shelves.some((s) => Math.abs(s.x - x) + Math.abs(s.y - y) < 7);
      eaves.push({ x, y, u: tileHash(x, y, 9902) - (near ? 0.6 : 0) });
    }
    eaves.sort((a, b) => a.u - b.u);
    let n = 0;
    for (const e of eaves) if (n < 14 && far('chime', e.x, e.y, 5)) { add({ kind: 'chime', x: e.x, y: e.y, row: e.y, u: tileHash(e.y, e.x, 9903) }); n++; }
  } else if (terrain === 'inn') {
    for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) if (deco(x, y) === DECO.ZATAKU && tileHash(x, y, 9904) < 0.6) add({ kind: 'tea', x, y, row: y, u: tileHash(y, x, 9905) });
    for (let y = 1; y < map.h - 4; y++) for (let x = 1; x < map.w - 1; x++) if (map.tiles[y * map.w + x] === TILE.WALL && !map.deco[y * map.w + x] && innShojiAt(x, y) && floor(x, y + 1) && !map.height?.[(y + 1) * map.w + x] && [1, 2, 3].some((d) => deco(x, y + d) === DECO.GRAVEL)) add({ kind: 'leaf', x, y, row: y, u: tileHash(x, y, 9912) });
  } else if (terrain === 'lakeside') {
    for (const [n, p] of (map.district?.piers ?? []).entries()) {
      const wet = (x, y) => deco(x, y) === DECO.LAKE, x0 = p.x, x1 = p.x + 2, top = p.y, end = p.y + p.h - 1;   // 幅 2 の道（x0〜x1）と、先の台（左右に 1 マスずつ広い）
      for (let y = top + 4; y <= end; y += 2) for (const [sx, dx] of [[x0, -1], [x1, 0]]) if (wet(sx + dx, y)) add({ kind: 'pile', x: sx, y: y + 0.5, dx: dx ? 5 : -5, row: y, u: tileHash(sx, y, 9906) });
      for (const [sx, dx] of [[x0 - 1, 5], [x1 + 1, -5]]) { add({ kind: 'pile', x: sx, y: top + 0.12, dx, row: top, u: 0.4 }); add({ kind: 'pile', x: sx, y: top + 2.86, dx, row: top + 2, u: 0.7 }); }
      add({ kind: 'post', x: x0 - 1, y: top + 0.14, dx: 6, row: top, u: 0.2 });
      if (n > 1) continue;
      for (const side of tileHash(p.x, p.y, 9907) < 0.5 ? [1, -1] : [-1, 1]) {
        const cx = side > 0 ? x1 + 0.62 : x0 - 0.62, cy = top + 4.7, tx = Math.floor(cx);
        if (![-1, 0, 1].every((d) => wet(tx, Math.floor(cy) + d) && wet(tx + side, Math.floor(cy) + d))) continue;
        add({ kind: 'boat', x: cx, y: cy, side, row: Math.floor(cy + 1), u: tileHash(p.y, p.x, 9908) });
        break;
      }
    }
  }
  if (terrain === 'apothecary' || terrain === 'lakeside') for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) if (map.tiles[y * map.w + x] === TILE.WALL && !map.deco[y * map.w + x] && shopLamp(x, y) && shopFloor(map, x, y + 1, terrain)) P.all.push({ kind: 'lamp', x, y, row: y });   // 店の中の掛け行灯（絵は、壁の絵の中）
  return P;
}
/** 光の場への灯り { x, y（マス）, h, r, i, col, slow（ゆっくりした炎のゆらぎ） } */
export function fixtureLights(map, terrain) {
  const out = [];
  for (const o of eastFixtures(map, terrain).all) {
    if (o.kind === 'stove') out.push({ x: o.x + 0.5, y: o.y + 1.1, h: SHELF_H + 12, r: 1.4, i: 0.6, col: '255,146,84', slow: o.u });
    else if (o.kind === 'lamp') out.push({ x: o.x + 0.5, y: o.y + 1.15, h: 88, r: 2.3, i: 0.8, col: '255,204,140' });
    else if (o.kind === 'post') out.push({ x: o.x + 0.1, y: o.y + 0.5, h: 74, r: 2.1, i: 0.75, col: '255,200,132', slow: o.u });
    else if (o.kind === 'boat') out.push({ x: o.x, y: o.y + 0.9, h: 52, r: 1.4, i: 0.5, col: '255,190,140', slow: o.u });
  }
  return out;
}

// ---------------- 描く ----------------
/** 1 行ぶん（壁と灯りのあと・キャラの前）。O：{ T, P, camX, camY, hero, fade, time } */
export function drawEastFixtures(g, map, terrain, row, O) {
  if (typeof document === 'undefined' || O.fade <= 0.02) return;
  const list = eastFixtures(map, terrain).rows.get(row);
  if (!list) return;
  const { T, P, camX, camY, time, fade, hero, xa, xb } = O;
  for (const o of list) {
    const cx = Math.min(map.w - 1, Math.max(0, Math.floor(o.x))), i = row * map.w + cx;
    if (cx < xa || cx > xb || !map.explored[i] || domainCovers(map, cx, row)) continue;   // xa〜xb：床を描いた列だけ（床の無い所に、杭だけが浮かない）
    const vis = map.visible[i] || map.visible[Math.min(map.visible.length - 1, i + map.w)] ? 1 : 0.62, G = (x, y, h) => P.ground(x * T - camX, y * T - camY, h);
    if (o.kind === 'stove') {
      glFx(row, 1, 0);
      const q = G(o.x + 0.5, o.y + 0.62, SHELF_H);
      if (q.z != null && q.z <= 60) continue;
      stick(g, stove(), q.x, q.y, 46 * q.s, 44 * q.s, { v: 0.96, a: fade, vis });
      steam(g, G, o.x + 0.74, o.y + 0.62, SHELF_H + 36, 62, 3, o.u, time, 0.34 * fade * vis);
    } else if (o.kind === 'chime') {
      glFx(row, 0, 0);
      const q = G(o.x + 0.3 + 0.4 * o.u, o.y + 1.13, EAVE), v = Math.floor(o.u * 2.99), w = Math.sin((time * TAU) / 3.6 + o.u * 9) * 0.7 + 0.3 * Math.sin((time * TAU) / 5.3 + o.u * 4), s = q.s * 0.8;
      if (q.z != null && q.z <= 60) continue;
      stick(g, bell(v), q.x, q.y, 22 * s, 34 * s, { v: 0, rot: w * 0.03, a: fade, vis });
      stick(g, slip(v), q.x + Math.sin(-w * 0.03) * 24 * s, q.y + 24 * s, 10 * s, 30 * s, { v: 0, rot: w * 0.12, a: fade, vis });   // 短冊だけ、大きくゆれる
    } else if (o.kind === 'leaf') {
      if (!glSceneActive()) continue;
      const a = G(o.x + 0.05, o.y + 1.01, PAPER.top), b = G(o.x + 0.95, o.y + 1.01, PAPER.top), c = G(o.x + 0.95, o.y + 1.01, PAPER.low), d = G(o.x + 0.05, o.y + 1.01, PAPER.low);
      if ([a, b, c, d].some((q) => q.z != null && q.z <= 60)) continue;
      const u0 = 8 + 4 * Math.sin((time * TAU) / 6.4 + o.x * 0.5) + 2 * Math.sin((time * TAU) / 4.1 + o.u * 6), im = leaves(Math.floor(o.u * 3.99)), k = im.width / 80;
      glFx(row, 0, 0);
      glQuad(im, a, b, c, d, u0 * k, 0, (u0 + 64) * k, im.height, [1, 1, 1, 0.62 * fade * vis]);
    } else if (o.kind === 'tea') {
      glFx(row, 1, 0);
      steam(g, G, o.x + 0.36, o.y + 0.42, 22, 30, 2, o.u, time, 0.3 * fade * vis, 0.55);
    } else if (o.kind === 'boat') { glFx(row, 1, 0); boat(g, G, o, time, fade, vis); }
    else if (glSceneActive()) {
      glFx(row, 1, 0);
      const K = { alpha: fade, tint: [vis, vis, vis] }, bx = o.x * T + o.dx - camX, by = o.y * T - camY, tall = o.kind === 'post' ? 84 : 17 + 8 * o.u, r = o.kind === 'post' ? 3.4 : 5.6;
      if (o.kind !== 'post') latheGL(P, bx, by, [{ h: -4, r }, { h: tall, r: r * 0.94 }], { seg: 8, col: (j, k) => [0.36 + 0.03 * (k % 3), 0.25 + 0.02 * (k % 3), 0.17], lid: '#9a7a58' }, K);
      else {
        latheGL(P, bx, by, [{ h: 0, r }, { h: tall, r: r * 0.9 }], { seg: 6, col: () => [0.3, 0.19, 0.13], lid: '#6a4a34' }, K);
        const q = G(o.x, o.y, tall - 3), sw = Math.sin((time * TAU) / 4.4 + o.u * 7) * 0.05, near = hero ? hump(hero.x, o.x - 1.4, o.x - 0.6, o.x + 0.8, o.x + 1.6) * hump(o.y - hero.y, 0, 0.6, 2, 3) : 0;
        const e = { x: q.x + (o.dx + 13) * q.s, y: q.y };
        rope(g, [{ x: q.x + o.dx * q.s, y: q.y }, e], 2.4 * q.s, '58,36,26', fade);
        stick(g, lantern('white'), e.x, e.y, 34 * q.s, 43 * q.s, { v: 0.08, rot: sw, a: fade * (1 - 0.6 * near), vis });
      }
    }
  }
  glFx();
}
/** 細い湯気：n 個のかたまりが、ずれて上る */
function steam(g, G, x, y, h0, tall, n, u, time, a, size = 1) {
  const im = puff();
  for (let k = 0; k < n; k++) {
    const ph = (time / (4.4 + u) + k / n + u) % 1, q = G(x + 0.07 * Math.sin(time * 0.9 + k * 2 + u * 6) * (0.3 + ph), y, h0 + tall * ph), r = (6 + 13 * ph) * size * q.s;
    stick(g, im, q.x, q.y, r * 2, r * 2.2, { v: 0.5, a: a * Math.sin(Math.min(1, ph * 1.15) * Math.PI) });
  }
}

/** 色を塗った四角（pts 4 つ。三角は最後の点をくり返す） */
function face(g, pts, c, a) {
  if (glSceneActive()) { glQuad(null, pts[0], pts[1], pts[2], pts[3], 0, 0, 0, 0, [c[0], c[1], c[2], a]); return; }
  g.save(); g.globalAlpha *= a; g.fillStyle = `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`;
  g.beginPath(); pts.forEach((p, k) => (k ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill(); g.restore();
}
const RIM = [[0, -1.02], [0.62, -0.62], [0.96, -0.1], [0.98, 0.5], [0.74, 0.96], [-0.74, 0.96], [-0.98, 0.5], [-0.96, -0.1], [-0.62, -0.62]];
/** つないだ小舟：へさきが北。ゆっくり上下して、少し傾く。ともに、紙の灯り */
function boat(g, G, o, time, a, vis) {
  const bob = 1.5 * Math.sin((time * TAU) / 4.3 + o.u * 6), roll = 1.3 * Math.sin((time * TAU) / 5.1 + 1), W = 0.36, L = 1.12, dim = (c) => c.map((v) => v * vis);
  const at = (u, v, h, k = 1) => G(o.x + u * W * k, o.y + v * L * k, h + bob + u * roll), N = RIM.length;
  const sh = G(o.x + 0.05, o.y + 0.1, 0);
  if (glSceneActive()) ovalGL(sh.x, sh.y, 32 * sh.s, 40 * sh.s, `rgba(8,14,26,${(0.34 * a).toFixed(3)})`);
  for (let k = 0; k < N; k++) {   // 外の板（こちらを向いた面だけ）
    const p = RIM[k], q = RIM[(k + 1) % N], A = at(p[0], p[1], 15), B = at(q[0], q[1], 15), C = at(q[0], q[1], -1, 0.8), D = at(p[0], p[1], -1, 0.8);
    if ((B.x - A.x) * (D.y - A.y) - (B.y - A.y) * (D.x - A.x) <= 0) continue;
    const lit = 0.8 + 0.3 * Math.max(0, -(q[1] - p[1])) + (p[1] > 0.9 ? 0.12 : 0);
    face(g, [A, B, C, D], dim([0.47 * lit, 0.31 * lit, 0.2 * lit]), a);
  }
  const fan = (h, k, c) => { const m = at(0, 0, h, k); for (let n = 0; n < N; n += 2) { const p = RIM[n], q = RIM[(n + 1) % N], r = RIM[(n + 2) % N]; face(g, [m, at(p[0], p[1], h, k), at(q[0], q[1], h, k), at(r[0], r[1], h, k)], dim(c), a); } };
  fan(15, 1, [0.62, 0.43, 0.28]);   // ふち
  fan(14, 0.88, [0.2, 0.12, 0.09]);   // 中（影）
  fan(7, 0.76, [0.4, 0.27, 0.18]);   // 底板
  for (const v of [-0.3, 0.42]) { const w = 0.92; face(g, [at(-w, v - 0.08, 14), at(w, v - 0.08, 14), at(w, v + 0.08, 14), at(-w, v + 0.08, 14)], dim([0.68, 0.48, 0.32]), a); }   // 腰かけ板
  const bow = at(0, -0.96, 16), pin = G(o.x - o.side * 0.62 + (o.side > 0 ? -0.08 : 0.08), o.y - 0.7, 14), mid = { x: (bow.x + pin.x) / 2, y: (bow.y + pin.y) / 2 + 9 * bow.s };
  rope(g, [bow, mid, pin], Math.max(1, 1.8 * bow.s), '196,170,128', a * vis);
  const p0 = at(0, 0.8, 12), p1 = at(0, 0.8, 60);
  rope(g, [p0, p1], Math.max(1, 2.4 * p0.s), '58,36,26', a);
  stick(g, lantern('pink'), p1.x, p1.y, 30 * p1.s, 38 * p1.s, { v: 0.08, rot: 0.06 * Math.sin((time * TAU) / 4.3 + 0.8), a, vis });
}
