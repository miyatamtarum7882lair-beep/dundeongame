// File: src/dungeon/floor/brothel.js
// 階を作る：淫魔城の部屋の扉・鏡・呼び鈴・出迎え
import { mouthBehind } from '../dungeonTerrains.js';
import { TILE, DECO } from '../tiles.js';

/**
 * 大娼館（data/brothelFloors.js の階 V）：個室の扉・鏡張りの壁・大きな姿見・呼び鈴・お出迎えの列・館の場
 *   扉の札は、部屋の中の敵で決まる（いない：空室／いる：接客中か指名待ち。格子見世は格子）
 */
export function buildBrothel({ w, h, tiles, deco, rooms, start, stairs, enemySpawns, cells, rnd, ri, V }) {
  const inRoom = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  const isFloor = (x, y) => x > 0 && y > 0 && x < w - 1 && y < h - 1 && tiles[y * w + x] !== TILE.WALL;
  const isStart = (x, y) => x === start.x && y === start.y;
  const isStairs = (x, y) => x === stairs.x && y === stairs.y;
  // 扉の並びの両はしが、壁につながるか（2026-12-31：通路のかどに、枠の無い扉だけが立っていた）
  const framed = (c, mine) => [[1, 0], [0, 1]].some(([dx, dy]) => [1, -1].every((k) => { let x = c.x, y = c.y; do { x += dx * k; y += dy * k; } while (mine.some((o) => o.x === x && o.y === y)); return !isFloor(x, y); }));
  const startRoom = rooms.findIndex((r) => inRoom(r, start.x, start.y));
  const doors = [];
  const kinds = {};
  const doorSet = new Set();
  rooms.forEach((r, ri0) => {
    if (r.hall || ri0 === startRoom || rnd() >= (V.doorRate ?? 1)) return;
    // 部屋の外周のすぐ外で、床になっているマス（通路の入り口）。辺ごとの連続した並びが 3 マスまでなら扉
    const sides = [
      Array.from({ length: r.w }, (_, i) => ({ x: r.x + i, y: r.y - 1 })),
      Array.from({ length: r.w }, (_, i) => ({ x: r.x + i, y: r.y + r.h })),
      Array.from({ length: r.h }, (_, i) => ({ x: r.x - 1, y: r.y + i })),
      Array.from({ length: r.h }, (_, i) => ({ x: r.x + r.w, y: r.y + i }))
    ];
    const mine = [];
    let open = false;
    for (const side of sides) {
      let run = [];
      const flush = () => {
        if (run.length > 3) open = true;
        else mine.push(...run);
        run = [];
      };
      for (const c of side) {
        if (isFloor(c.x, c.y) && !rooms.some((o, k) => k !== ri0 && inRoom(o, c.x, c.y))) run.push(c);
        else flush();
      }
      flush();
    }
    if (open || !mine.length || mine.some((c) => isStairs(c.x, c.y) || isStart(c.x, c.y))) return;
    const n = enemySpawns.filter((sp) => inRoom(r, sp.x, sp.y)).length;
    kinds[ri0] = n === 0 ? 'vacant' : V.lattice && rnd() < (V.latticeRate ?? 1) ? 'lattice' : rnd() < (V.nominate ?? 0.3) ? 'nominate' : 'busy';
    for (const c of mine) {
      doors.push({ x: c.x, y: c.y, room: ri0, kind: kinds[ri0] });
      doorSet.add(c.y * w + c.x);
      if (kinds[ri0] !== 'lattice' && framed(c, mine)) deco[c.y * w + c.x] = DECO.ROOMDOOR;
    }
  });
  // 鏡張りの壁：部屋の床に、縦か横で接している壁。扉のそばと、角は除く
  for (const r of rooms) {
    const ring = [];
    for (let x = r.x; x < r.x + r.w; x++) ring.push({ x, y: r.y - 1 }, { x, y: r.y + r.h });
    for (let y = r.y; y < r.y + r.h; y++) ring.push({ x: r.x - 1, y }, { x: r.x + r.w, y });
    for (const c of ring) {
      const k = c.y * w + c.x;
      if (c.x <= 0 || c.y <= 0 || c.x >= w - 1 || c.y >= h - 1 || tiles[k] !== TILE.WALL) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => doorSet.has((c.y + dy) * w + c.x + dx))) continue;
      if (rnd() < (V.mirrorRate ?? 0.2) && [[0, 1], [1, 0], [-1, 0]].some(([dx, dy]) => isFloor(c.x + dx, c.y + dy))) deco[k] = DECO.MIRROR;   // 北だけに面した壁の鏡は、だれにも見えない（2026-12-31）
    }
  }
  const taken = new Set([...enemySpawns.map((sp) => sp.y * w + sp.x), ...doorSet, start.y * w + start.x, stairs.y * w + stairs.x]);
  // 大きな姿見（鏡の大広間）：大広間の真ん中の少し上
  let grandMirror = null;
  const hall = rooms.find((r) => r.hall);
  if (V.grandMirror && hall) {
    const gx = hall.x + Math.floor(hall.w / 2);
    const gy = hall.y + Math.floor(hall.h / 2) - 2;
    if (!isStart(gx, gy) && !isStairs(gx, gy)) {
      for (let i = enemySpawns.length - 1; i >= 0; i--) if (enemySpawns[i].x === gx && enemySpawns[i].y === gy) enemySpawns.splice(i, 1);
      tiles[gy * w + gx] = TILE.WALL;
      deco[gy * w + gx] = DECO.MIRROR;
      grandMirror = { x: gx, y: gy };
      taken.add(gy * w + gx);
    }
  }
  const free = cells.filter((c) => !c.start && c.d > 3 && !taken.has(c.y * w + c.x) && tiles[c.y * w + c.x] !== TILE.WALL);
  const takeFree = () => {
    if (!free.length) return null;
    const c = free.splice(ri(0, free.length - 1), 1)[0];
    taken.add(c.y * w + c.x);
    return c;
  };
  // 呼び鈴
  const bells = [];
  const [b0, b1] = V.bells ?? [2, 2];
  for (let i = ri(b0, b1); i > 0; i--) {
    const c = takeFree();
    if (c) bells.push({ x: c.x, y: c.y, used: false });
  }
  // 館の場（湯けむり・お香）
  const zones = [];
  for (let i = 0; i < (V.zones?.n ?? 0); i++) {
    const c = takeFree();
    if (c) zones.push({ x: c.x, y: c.y, zone: V.zones.zone, r: V.zones.r });
  }
  // お出迎えの列（ロビー）：大広間のいちばん上の行に、1 マスおきに並ぶ
  const greeters = [];
  if (V.greeters && hall) {
    const n = ri(V.greeters[0], V.greeters[1]);
    for (let x = hall.x + 1; x < hall.x + hall.w - 1 && greeters.length < n; x += 2) {
      const y = hall.y;
      if (!isFloor(x, y) || taken.has(y * w + x)) continue;
      greeters.push({ x, y });
      taken.add(y * w + x);
    }
  }
  // 城の主の間（いちばん上の階。2026-12-05）：大広間の奥（北）の、まん中に玉座（ボスの場所）
  //   2026-12-31：いつも奥に。前は、始まりより南に置くことがあり、北から近づくと、ボスが画面の下の外にいて見えなかった
  let throne = null;
  if (V.throne && hall) {
    const tx0 = hall.x + Math.floor(hall.w / 2);
    const sy0 = hall.y + (mouthBehind(hall, w, tiles, tx0) ? 2 : 1);   // うしろに通路の口があれば、1 マス手前（玉座で口をふさがない）
    // 2026-12-09：まん中が床でない（柱など）ときは、近くの床へ（前は、玉座が無くなった）
    let tx = tx0, sy = sy0;
    const okAt = (x, y) => x > hall.x && x < hall.x + hall.w - 1 && y >= hall.y && y < hall.y + hall.h && isFloor(x, y) && !isStairs(x, y) && !isStart(x, y);
    search: for (const dy of [0, 1, 2]) {
      for (let k = 0; k <= Math.floor(hall.w / 2); k++) {
        for (const dx of k ? [-k, k] : [0]) {
          if (okAt(tx0 + dx, sy0 + dy)) { tx = tx0 + dx; sy = sy0 + dy; break search; }
        }
      }
    }
    if (okAt(tx, sy)) {
      for (let i = enemySpawns.length - 1; i >= 0; i--) if (Math.abs(enemySpawns[i].x - tx) <= 1 && Math.abs(enemySpawns[i].y - sy) <= 1) enemySpawns.splice(i, 1);
      throne = { x: tx, y: sy };
    }
  }
  return { variant: V.id, doors, kinds, bells, zones, greeters, grandMirror, throne };
}
