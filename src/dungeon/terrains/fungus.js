// File: src/dungeon/terrains/fungus.js
// 光るきのこの洞（2026-12-31。ステージ 1 桃色の地下迷宮）：石積みではない、自然の洞くつ。丸い広間を、曲がった抜け道でつなぐ
//   歩き方：抜け道は細く曲がっていて、先が見えない。広間には大きな光るきのこ（柱と同じ：通れないが、向こうは見える）が立ち、灯りのまわりは、離れた所からでも見える（floorMap.js の seeGlow）
//   きのこを立てるのは dungeon/columns.js（data/columns.js の dungeon:fungus）
import { TILE, DECO } from '../tiles.js';
import { pruneFrom, tryEdit } from '../terrainKit.js';
import { stepsBetween, bankRooms, isFloor } from './kit.js';

export function buildFungus({ w, h, tiles, deco, rnd, ri, T }) {
  const C = T.cave, at = (x, y) => y * w + x, floor = isFloor(w, h, tiles);
  const carve = (x, y) => { if (x > 2 && y > 2 && x < w - 3 && y < h - 3) tiles[at(x, y)] = TILE.FLOOR; };

  // 1. 丸い広間：円を、ゆっくりした波で少しだけゆがめる
  const caves = [], want = ri(...C.n);
  for (let k = 0; k < 400 && caves.length < want; k++) {
    const r = caves.length < 2 ? C.r[1] : C.r[0] + rnd() * (C.r[1] - C.r[0]), cx = ri(Math.ceil(r) + 4, w - Math.ceil(r) - 5), cy = ri(Math.ceil(r) + 4, h - Math.ceil(r) - 5);
    if (caves.some((o) => Math.hypot(o.cx - cx, (o.cy - cy) * 1.15) < o.r + r + C.gap)) continue;
    caves.push({ cx, cy, r, wave: [2, 3, 5].map((n) => ({ n, a: (0.05 + 0.09 * rnd()) * (n > 3 ? 0.6 : 1), p: rnd() * Math.PI * 2 })) });
  }
  const dig = (c) => {
    const R = Math.ceil(c.r * 1.3);
    for (let y = c.cy - R; y <= c.cy + R; y++) for (let x = c.cx - R; x <= c.cx + R; x++) {
      const dx = x - c.cx, dy = (y - c.cy) * 1.12, a = Math.atan2(dy, dx);
      if (Math.hypot(dx, dy) <= c.r * (1 + c.wave.reduce((s, q) => s + q.a * Math.sin(a * q.n + q.p), 0))) carve(x, y);
    }
  };
  for (const c of caves) dig(c);

  // 2. 抜け道：曲がった線にそって掘る（wide：幅 2。そうでなければ幅 1）
  const tunnel = (a, b, wide) => {
    const L = Math.hypot(b.cx - a.cx, b.cy - a.cy), nx = -(b.cy - a.cy) / L, ny = (b.cx - a.cx) / L, s = rnd() < 0.5 ? -1 : 1, bow = L * (0.14 + 0.2 * rnd()) * s, bow2 = -bow * (0.2 + 0.7 * rnd());
    const P = [[a.cx, a.cy], [a.cx + (b.cx - a.cx) * 0.33 + nx * bow, a.cy + (b.cy - a.cy) * 0.33 + ny * bow], [a.cx + (b.cx - a.cx) * 0.67 + nx * bow2, a.cy + (b.cy - a.cy) * 0.67 + ny * bow2], [b.cx, b.cy]];
    let px = null, py = null;
    for (let k = 0, n = Math.ceil(L * 3); k <= n; k++) {
      const t = k / n, u = 1 - t, q = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      const x = Math.round(q.reduce((v, c, i) => v + c * P[i][0], 0)), y = Math.round(q.reduce((v, c, i) => v + c * P[i][1], 0));
      if (px !== null && px !== x && py !== y) carve(px, y);   // 斜めに進む所も、たて・よこでつながるように
      carve(x, y);
      if (wide) { carve(x + 1, y); carve(x, y + 1); carve(x + 1, y + 1); }
      px = x; py = y;
    }
  };
  // 近い順に、ひと続きになるまで（最小全域木）
  const joined = [caves[0]], rest = caves.slice(1);
  while (rest.length) {
    let best = null;
    for (const a of joined) for (const b of rest) { const d = Math.hypot(a.cx - b.cx, a.cy - b.cy) - a.r - b.r; if (!best || d < best.d) best = { a, b, d }; }
    tunnel(best.a, best.b, rnd() < C.wide);
    joined.push(best.b);
    rest.splice(rest.indexOf(best.b), 1);
  }
  // 細い抜け道：歩くと遠い、となりどうし
  let more = ri(...C.shortcut);
  const pairs = caves.flatMap((a, i) => caves.slice(i + 1).map((b) => ({ a, b, d: Math.hypot(a.cx - b.cx, a.cy - b.cy) - a.r - b.r }))).filter((p) => p.d < 16).sort((p, q) => p.d - q.d);
  for (const p of pairs) if (more && stepsBetween(w, h, tiles, { x: p.a.cx, y: p.a.cy }, { x: p.b.cx, y: p.b.cy }) > Math.hypot(p.a.cx - p.b.cx, p.a.cy - p.b.cy) * 1.9) { tunnel(p.a, p.b, false); more -= 1; }
  // 行き止まりの、小さなくぼみ（物が落ちている所）
  const nooks = [];
  for (let k = 0, n = ri(...C.nooks); k < 120 && nooks.length < n; k++) {
    const c = caves[ri(0, caves.length - 1)], a = rnd() * Math.PI * 2, d = c.r + 4 + rnd() * 2.5, q = { cx: Math.round(c.cx + Math.cos(a) * d), cy: Math.round(c.cy + Math.sin(a) * d), r: 1.6, wave: [], nook: true };
    if (q.cx < 5 || q.cy < 5 || q.cx > w - 6 || q.cy > h - 6) continue;
    let free = true;
    for (let y = q.cy - 3; y <= q.cy + 3 && free; y++) for (let x = q.cx - 3; x <= q.cx + 3; x++) if (floor(x, y)) { free = false; break; }
    if (!free) continue;
    dig(q);
    tunnel(c, q, false);
    nooks.push(q);
  }

  // 3. 地底の泉：広い洞の、ふちに近い所（道は切らない）
  for (const c of [...caves].sort((a, b) => b.r - a.r).slice(0, ri(...C.pools))) for (let k = 0; k < 12; k++) {
    const a = rnd() * Math.PI * 2, r = 1.5 + rnd() * 0.9, px = c.cx + Math.cos(a) * (c.r - r - 1.2), py = c.cy + Math.sin(a) * (c.r - r - 1.2);
    if (Math.hypot(px - c.cx, py - c.cy) < r + 1.3) continue;
    if (tryEdit(w, h, tiles, deco, (set) => { for (let y = Math.floor(py - r); y <= py + r + 1; y++) for (let x = Math.floor(px - r * 1.4); x <= px + r * 1.4 + 1; x++) if (floor(x, y) && Math.hypot((x - px) / 1.35, y - py) <= r) set(x, y, TILE.WALL, DECO.WATER); })) break;
  }
  pruneFrom(w, h, tiles, deco, caves[0].cx, caves[0].cy);
  const rooms = caves.filter((c) => floor(c.cx, c.cy)).map((c) => { const R = Math.ceil(c.r) + 1; return { x: c.cx - R, y: c.cy - R, w: R * 2 + 1, h: R * 2 + 1, cx: c.cx, cy: c.cy, cave: true }; });
  for (const c of nooks) if (floor(c.cx, c.cy)) rooms.push({ x: c.cx - 1, y: c.cy - 1, w: 3, h: 3, bank: true, nook: true });
  return { rooms: [...rooms, ...bankRooms({ w, h, tiles, rooms, maxW: 5, maxH: 5 })], bridges: [] };
}
