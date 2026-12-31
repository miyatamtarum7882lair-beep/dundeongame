// File: src/dungeon/terrains/aqueduct.js
// 地下水路（2026-12-31。ステージ 1 桃色の地下迷宮）：石の水路が何本も走り、水ぎわの通路と、本数の限られた橋でつながる
//   歩き方：水の向こうは見えるが、渡れるのは橋だけ（見えている所へ、回り道をして行く）。水ぎわと橋の上は、遠くまで見える（floorMap.js）
//   作る順番：水路 → 水ぎわの通路 → 小部屋 → 橋（行けない所が無くなるまで。あとは、回り道が長すぎる所に少しだけ）
//   水は DECO.WATER の壁（通れない・向こうが見える・弾は通る）。描くのは ui/terrains/canal.js
import { TILE, DECO } from '../tiles.js';
import { pruneFrom } from '../terrainKit.js';
import { shuffle } from '../../core/util.js';
import { groupsOf, stepsBetween, bankRooms, spread, isFloor } from './kit.js';

export function buildAqueduct({ w, h, tiles, deco, rnd, ri, T }) {
  const C = T.canal;
  const at = (x, y) => y * w + x;
  const reach = new Uint8Array(w * h);   // 水のマス：水ぎわの通路の幅（0 は水でない）
  const solid = new Uint8Array(w * h);   // 通路を掘らない所（水の出る口の、上の壁）
  const pour = (x, y, bank) => { if (x > 3 && y > 4 && x < w - 4 && y < h - 4) reach[at(x, y)] = Math.max(bank, reach[at(x, y)]); };

  // 1. 東西の水路（ところどころで、横へずれる）
  const nRow = ri(...C.rows), lines = [];
  for (const y0 of spread(nRow, nRow > 2 ? 8 : 12, h - (nRow > 2 ? 10 : 14))) {
    const cw = ri(...C.width), bank = ri(...C.bank), jog = rnd() < C.jog ? ri(12, w - 14) : -1, by = (rnd() < 0.5 ? -1 : 1) * ri(2, 3);
    let y = y0 + ri(-1, 1);
    const line = new Int16Array(w);
    for (let x = 0; x < w; x++) {
      if (x === jog) {
        const to = Math.max(6, Math.min(h - 6 - cw, y + by));
        for (let yy = Math.min(y, to); yy < Math.max(y, to) + cw; yy++) for (let d = 0; d < cw; d++) pour(x + d, yy, bank);
        y = to;
      }
      line[x] = y;
      for (let d = 0; d < cw; d++) pour(x, y + d, bank);
    }
    lines.push({ line, cw });
  }
  // 2. 南北の水路（いちばん上の水路から、いちばん下の水路まで。北の壁の口から、水が落ちてくるものもある）
  const nCol = ri(...C.cols), inlets = [], crossings = [];
  for (const x0 of spread(nCol, nCol > 1 ? 18 : 24, w - (nCol > 1 ? 19 : 25))) {
    const cw = ri(...C.width), bank = ri(...C.bank), x = x0 + ri(-3, 3), fall = rnd() < C.inlet;
    const top = fall ? 5 : lines[0].line[x], bot = lines.at(-1).line[x] + (rnd() < 0.4 ? 5 : 0);
    for (let y = top; y <= bot; y++) for (let d = 0; d < cw; d++) pour(x + d, y, bank);
    if (fall) {
      inlets.push({ x, y: 5, w: cw });
      for (let y = 0; y < 5; y++) for (let xx = x - 4; xx < x + cw + 4; xx++) solid[at(xx, y)] = 1;
    }
    for (const l of lines) crossings.push({ x: x + (cw >> 1), y: l.line[x] + (l.cw >> 1) });
  }
  // 3. 水の広間：交わる所の 1 つを、広い水面に（まん中に、橋で渡る小島）
  const hub = crossings[ri(0, crossings.length - 1)], hw = ri(...C.pool.halfW), hh = ri(...C.pool.halfH);
  hub.x = Math.max(hw + 7, Math.min(w - hw - 8, hub.x));
  hub.y = Math.max(hh + 7, Math.min(h - hh - 8, hub.y));
  for (let y = hub.y - hh; y <= hub.y + hh; y++) for (let x = hub.x - hw; x <= hub.x + hw; x++) pour(x, y, 2);
  const isle = { x: hub.x - 2, y: hub.y - 1, w: 5, h: 3, isle: true };
  for (let y = isle.y; y < isle.y + isle.h; y++) for (let x = isle.x; x < isle.x + isle.w; x++) reach[at(x, y)] = 0;

  // 4. 水ぎわの通路
  const inIsle = (x, y) => x >= isle.x && x < isle.x + isle.w && y >= isle.y && y < isle.y + isle.h;
  for (let y = 3; y < h - 3; y++) for (let x = 3; x < w - 3; x++) {
    const i = at(x, y);
    if (reach[i]) { deco[i] = DECO.WATER; continue; }
    if (solid[i]) continue;
    let near = inIsle(x, y);
    for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) {
      const r = reach[i + dy * w + dx];
      if (r && Math.max(Math.abs(dx), Math.abs(dy)) <= r) { near = true; break; }
    }
    if (near) tiles[i] = TILE.FLOOR;
  }

  // 5. 小部屋（水路と水路のあいだの石の中）：いちばん近い通路へ、まっすぐな道でつなぐ。反対がわへも抜けることがある
  const rooms = [isle], floor = isFloor(w, h, tiles);
  const wet = (x, y) => reach[at(x, y)] > 0;
  const want = ri(...C.rooms.n);
  for (let k = 0; k < C.rooms.attempts && rooms.length <= want; k++) {
    const rw = ri(...C.rooms.w), rh = ri(...C.rooms.h), x = ri(3, w - rw - 4), y = ri(3, h - rh - 4);
    let ok = true;
    for (let yy = y - 1; yy <= y + rh && ok; yy++) for (let xx = x - 1; xx <= x + rw; xx++) if (floor(xx, yy) || wet(xx, yy) || solid[at(xx, yy)]) { ok = false; break; }
    if (!ok) continue;
    const doors = [];
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const p = dx ? { x: dx < 0 ? x - 1 : x + rw, y: y + ri(1, rh - 2) } : { x: x + ri(1, rw - 2), y: dy < 0 ? y - 1 : y + rh }, path = [];
      while (path.length <= C.rooms.reach && p.x > 2 && p.y > 2 && p.x < w - 3 && p.y < h - 3 && !floor(p.x, p.y) && !wet(p.x, p.y) && !solid[at(p.x, p.y)]) { path.push({ ...p }); p.x += dx; p.y += dy; }
      if (path.length && floor(p.x, p.y)) doors.push({ path, dx, dy });
    }
    if (!doors.length) continue;
    doors.sort((a, b) => a.path.length - b.path.length);
    for (let yy = y; yy < y + rh; yy++) for (let xx = x; xx < x + rw; xx++) tiles[at(xx, yy)] = TILE.FLOOR;
    doors.forEach((d, n) => { if (!n || rnd() < C.rooms.through / n) for (const q of d.path) tiles[at(q.x, q.y)] = TILE.FLOOR; });
    rooms.push({ x, y, w: rw, h: rh });
  }

  // 6. 橋：水をまっすぐ渡る所。まず、行けない所が無くなるまで
  const spots = [];
  for (let y = 3; y < h - 3; y++) for (let x = 3; x < w - 3; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    if (!floor(x, y) || !wet(x + dx, y + dy)) continue;
    const run = [];
    for (let k = 1; k <= C.span + 1 && wet(x + dx * k, y + dy * k) && wet(x + dx * k + dy, y + dy * k + dx) && wet(x + dx * k - dy, y + dy * k - dx); k++) run.push({ x: x + dx * k, y: y + dy * k });
    const n = run.length + 1, b = { x: x + dx * n, y: y + dy * n };
    if (run.length >= 2 && run.length <= C.span && floor(b.x, b.y)) spots.push({ a: { x, y }, b, run });
  }
  shuffle(spots, rnd);
  const bridges = [];
  const gap = (s, d) => bridges.every((o) => o.run.every((p) => s.run.every((q) => Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)) >= d)));
  const build = (s) => { for (const q of s.run) { tiles[at(q.x, q.y)] = TILE.FLOOR; deco[at(q.x, q.y)] = DECO.BRIDGE; } bridges.push(s); };
  for (const d of [6, 3, 2]) for (const s of spots) {
    if (!wet(s.run[0].x, s.run[0].y) || !gap(s, d)) continue;
    const { g } = groupsOf(w, h, tiles);
    if (g[at(s.a.x, s.a.y)] !== g[at(s.b.x, s.b.y)]) build(s);
  }
  // 回り道が長すぎる所に、あと少しだけ（いくつか見て、いちばん遠回りになる所から）
  for (let more = ri(...C.extra); more > 0; more--) {
    const best = shuffle(spots.filter((s) => gap(s, 7)), rnd).slice(0, 40).map((s) => ({ s, far: stepsBetween(w, h, tiles, s.a, s.b) })).sort((a, b) => b.far - a.far)[0];
    if (!best || best.far < C.detour) break;
    build(best.s);
  }
  const home = rooms[1] ?? isle;
  pruneFrom(w, h, tiles, deco, home.x + (home.w >> 1), home.y + (home.h >> 1));
  for (let i = 0; i < reach.length; i++) if (reach[i] && tiles[i] === TILE.WALL) deco[i] = DECO.WATER;

  // 7. 天井の割れ目からの光：小島・橋の上・長い水路のところどころ
  const lights = [{ x: hub.x, y: hub.y - hh + 1 }], dark = (q, d) => lights.every((o) => Math.abs(o.x - q.x) + Math.abs(o.y - q.y) >= d);
  for (const b of bridges) { const q = b.run[b.run.length >> 1]; if (dark(q, 9) && rnd() < C.light) lights.push({ x: q.x, y: q.y }); }
  for (const l of lines) for (let x = 8 + ri(0, 4); x < w - 8; x += ri(9, 13)) { const q = { x, y: l.line[x] + (l.cw >> 1) }; if (wet(q.x, q.y) && dark(q, 10)) lights.push(q); }
  const kept = rooms.filter((r) => floor(r.x + (r.w >> 1), r.y + (r.h >> 1)));
  return { rooms: [...kept, ...bankRooms({ w, h, tiles, rooms: kept, skip: (x, y) => deco[at(x, y)] === DECO.BRIDGE })],
    bridges: bridges.map((b) => ({ x: b.run[0].x, y: b.run[0].y })), skylights: lights, inlets: inlets.filter((q) => deco[at(q.x, q.y)] === DECO.WATER) };
}
