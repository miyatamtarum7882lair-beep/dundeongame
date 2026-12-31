// File: src/dungeon/terrains/ruins.js
// 苔むした遺跡（2026-12-31。ステージ 2 甘い香りの草原）：草にのまれた石の街のあと。腰までの崩れた壁が、部屋と通りの形に残っている
//   歩き方：壁は低いので、向こうの部屋まで見える（見られている）。けれど、またげないので、壁の切れ目まで回り道をする
//   低い壁は「入れない置き物のマス」（FloorMap.posts：歩けない・弾も通らないが、向こうは見える）。床は、そのまま下にある
import { TILE, DECO } from '../tiles.js';
import { shuffle } from '../../core/util.js';
import { pruneFrom } from '../terrainKit.js';
import { bankRooms, isFloor, D4 } from './kit.js';

const N8 = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];

export function buildRuins({ w, h, tiles, deco, rnd, ri, T }) {
  const C = T.ruins, at = (x, y) => y * w + x, floor = isFloor(w, h, tiles);
  const walls = new Map();   // マス → 低い壁の種類（wall・tall 高く残った所・block 落ちた石）
  const wave = () => Array.from({ length: 4 }, (_, k) => ({ a: 1 / (k + 1.6), f: (k + 1) * (0.9 + 0.5 * rnd()), p: rnd() * Math.PI * 2 }));
  const wobble = (W, t) => W.reduce((s, q) => s + q.a * Math.sin(t * q.f + q.p), 0);

  // 1. 森のふち
  const E = [wave(), wave(), wave(), wave()];
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    const m = [x - (3.6 + 1.3 * wobble(E[0], y / 6)), w - 1 - x - (3.6 + 1.3 * wobble(E[1], y / 6)), y - (3.6 + 1.2 * wobble(E[2], x / 7)), h - 1 - y - (3.6 + 1.2 * wobble(E[3], x / 7))];
    if (Math.min(...m) > 0) tiles[at(x, y)] = TILE.FLOOR;
  }

  // 2. 区画：四角を、通りで割っていく
  const lots = [];
  const split = (x, y, lw, lh, d) => {
    const canV = lw >= C.lot[0] * 2, canH = lh >= C.lot[1] * 2;
    if ((!canV && !canH) || (d > 1 && lw <= C.lot[0] * 1.7 && lh <= C.lot[1] * 1.7 && rnd() < 0.5)) { lots.push({ x, y, w: lw, h: lh }); return; }
    const v = canV && (!canH || rnd() < lw / (lw + lh * 1.3));
    const n = v ? lw : lh, m = v ? C.lot[0] : C.lot[1], c = ri(m, n - m);
    if (v) { split(x, y, c, lh, d + 1); split(x + c, y, lw - c, lh, d + 1); } else { split(x, y, lw, c, d + 1); split(x, y + c, lw, lh - c, d + 1); }
  };
  split(5, 5, w - 10, h - 10, 0);
  // 広場：まん中に近い、広い区画
  const plaza = [...lots].sort((a, b) => (Math.hypot(a.x + a.w / 2 - w / 2, a.y + a.h / 2 - h / 2) - a.w * a.h * 0.05) - (Math.hypot(b.x + b.w / 2 - w / 2, b.y + b.h / 2 - h / 2) - b.w * b.h * 0.05))[0];
  const others = shuffle(lots.filter((l) => l !== plaza), rnd), nGrove = Math.min(others.length - 3, ri(...C.groves));
  const groves = others.slice(0, Math.max(0, nGrove)), houses = others.slice(Math.max(0, nGrove));

  // 3. 建物のあと：まわりの低い壁に、入口が 1〜2 つ。広い建物は、中も壁で分ける
  const rooms = [], doors = new Set();
  const put = (x, y, kind = 'wall') => { if (floor(x, y) && !doors.has(at(x, y))) walls.set(at(x, y), kind); };
  for (const L of houses) {
    const x0 = L.x + 1, y0 = L.y + 1, x1 = L.x + L.w - 2, y1 = L.y + L.h - 2;   // 区画のふちの 1 マスずつが、幅 2 の通り
    const sides = shuffle([['n', x0 + 1, x1 - 1], ['s', x0 + 1, x1 - 1], ['w', y0 + 1, y1 - 1], ['e', y0 + 1, y1 - 1]], rnd).slice(0, ri(...C.doors));
    for (const [s, a, b] of sides) { const c = ri(a, Math.max(a, b - 1)); for (const k of [c, c + 1]) if (k <= b) doors.add(s === 'n' ? at(k, y0) : s === 's' ? at(k, y1) : s === 'w' ? at(x0, k) : at(x1, k)); }
    for (let x = x0; x <= x1; x++) { put(x, y0); put(x, y1); }
    for (let y = y0; y <= y1; y++) { put(x0, y); put(x1, y); }
    for (const [cx, cy] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) if (rnd() < C.tall && floor(cx, cy)) walls.set(at(cx, cy), 'tall');
    if (x1 - x0 >= 9 && rnd() < C.inner) { const c = ri(x0 + 4, x1 - 4), g = ri(y0 + 1, y1 - 2); for (let y = y0 + 1; y < y1; y++) if (y !== g && y !== g + 1) put(c, y); }
    else if (y1 - y0 >= 8 && rnd() < C.inner) { const c = ri(y0 + 3, y1 - 3), g = ri(x0 + 1, x1 - 2); for (let x = x0 + 1; x < x1; x++) if (x !== g && x !== g + 1) put(x, c); }
    const cx = (x0 + x1) >> 1, cy = (y0 + y1) >> 1;
    rooms.push({ x: x0 + 1, y: y0 + 1, w: x1 - x0 - 1, h: y1 - y0 - 1, cx, cy, house: true });
  }
  // ところどころ崩れて、またげる切れ目に・落ちた石は、となりの床に
  for (const [i, k] of [...walls]) if (k === 'wall' && rnd() < C.breach) walls.delete(i);

  // 4. 広場の泉：石のふちの、四角い水
  const px = plaza.x + (plaza.w >> 1), py = plaza.y + (plaza.h >> 1), pw = plaza.w > 13 ? 2 : 1, ph = 1;
  const basin = { x: px - pw, y: py - ph, w: pw * 2 + 1, h: ph * 2 + 1 };
  for (let y = basin.y; y < basin.y + basin.h; y++) for (let x = basin.x; x < basin.x + basin.w; x++) { tiles[at(x, y)] = TILE.WALL; deco[at(x, y)] = DECO.WATER; }
  rooms.push({ x: plaza.x + 1, y: plaza.y + 1, w: plaza.w - 2, h: plaza.h - 2, cx: px, cy: Math.min(plaza.y + plaza.h - 2, basin.y + basin.h + 1), plaza: true });

  // 5. 木立：街のあとに、木が生えた区画（木のまわりは歩ける）
  for (const L of groves) {
    for (let k = 0; k < 60; k++) {
      const x = ri(L.x + 1, L.x + L.w - 2), y = ri(L.y + 1, L.y + L.h - 2);
      if (Math.abs(x - L.x - (L.w >> 1)) <= 1 && Math.abs(y - L.y - (L.h >> 1)) <= 1) continue;
      if (N8.every(([dx, dy]) => floor(x + dx, y + dy) && !walls.has(at(x + dx, y + dy))) && floor(x, y) && rnd() < 0.55) tiles[at(x, y)] = TILE.WALL;
    }
    rooms.push({ x: L.x + 1, y: L.y + 1, w: L.w - 2, h: L.h - 2, cx: L.x + (L.w >> 1), cy: L.y + (L.h >> 1), grove: true });
  }

  // 6. どこへも行けるように：囲まれた所は、壁を 1 か所くずす
  const open = (x, y) => floor(x, y) && !walls.has(at(x, y));
  const home = rooms.find((r) => r.plaza);
  const flood = () => { const got = new Uint8Array(w * h), q = [at(home.cx, home.cy)]; got[q[0]] = 1; while (q.length) { const i = q.pop(), x = i % w, y = (i - x) / w; for (const [dx, dy] of D4) { const j = i + dx + dy * w; if (!got[j] && open(x + dx, y + dy)) { got[j] = 1; q.push(j); } } } return got; };
  for (let k = 0; k < 60; k++) {
    const got = flood(), cuts = [];
    let shut = false;
    for (let i = 0; i < got.length; i++) if (tiles[i] !== TILE.WALL && !walls.has(i) && !got[i]) { shut = true; break; }
    if (!shut) break;
    for (const i of walls.keys()) { const nb = D4.map(([dx, dy]) => i + dx + dy * w).filter((j) => tiles[j] !== TILE.WALL && !walls.has(j)); if (nb.some((j) => got[j]) && nb.some((j) => !got[j])) cuts.push(i); }
    if (!cuts.length) break;
    walls.delete(cuts[ri(0, cuts.length - 1)]);
  }
  { const got = flood(); for (let i = 0; i < got.length; i++) if (tiles[i] !== TILE.WALL && !walls.has(i) && !got[i]) { tiles[i] = TILE.WALL; deco[i] = DECO.NONE; } }
  pruneFrom(w, h, tiles, deco, home.cx, home.cy);
  // 始まりの場所になる、部屋のまん中：壁の上なら、空いているとなりへ
  for (const r of rooms) if (!open(r.cx, r.cy)) { const q = N8.map(([dx, dy]) => ({ x: r.cx + dx, y: r.cy + dy })).find((p) => open(p.x, p.y)); if (q) { r.cx = q.x; r.cy = q.y; } else r.bank = true; }

  // 7. 石畳：通りと建物の床。草にのまれて、切れ切れに
  const F1 = wave(), F2 = wave();
  for (let y = 3; y < h - 3; y++) for (let x = 3; x < w - 3; x++) {
    const i = at(x, y);
    if (!floor(x, y)) continue;
    const house = rooms.some((r) => r.house && x >= r.x - 1 && x <= r.x + r.w && y >= r.y - 1 && y <= r.y + r.h), sq = x >= plaza.x + 1 && x < plaza.x + plaza.w - 1 && y >= plaza.y + 1 && y < plaza.y + plaza.h - 1;
    const v = 0.5 * wobble(F1, x / 4.3 + y / 9) + 0.5 * wobble(F2, y / 3.9 - x / 11) + (rnd() - 0.5) * 0.35;
    if (v < (sq ? 0.9 : house ? 0.45 : -0.05)) deco[i] = DECO.PAVE;
  }
  walls.set(at(px, py), 'fount');   // 泉のまん中の水盤（下は水のまま）
  const taken = new Set([...walls.keys()]);
  const posts = [...walls].map(([i, kind]) => ({ x: i % w, y: Math.floor(i / w), kind }));
  const spare = bankRooms({ w, h, tiles, rooms, maxW: 8, maxH: 6, skip: (x, y) => taken.has(at(x, y)) }).map((r) => ({ ...r, cx: r.x + (r.w >> 1), cy: r.y + (r.h >> 1) }));
  return { rooms: [...rooms, ...spare], bridges: [], posts, basin };
}
