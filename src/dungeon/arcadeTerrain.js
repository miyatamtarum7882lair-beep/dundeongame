// File: src/dungeon/arcadeTerrain.js
// ステージ「淫魔の繁華街」の「アーケード通り」（2026-12-31）。districtTerrains.js の BUILDERS から呼ぶ
//   ガラス屋根の下の、まっすぐな大通り（南北）と、東西の通りが 2 本。明るくて、遠くまで見える
//   通りのあいだは、間口の並ぶ店。開いている店には、表の口と裏の口があって、中を通りぬけられる
//   店の裏は、屋根の無い細い裏道（部屋に数えない＝明かりが付かない）
//   縦の並びは、どの階も同じ：裏道・店・通り・店・裏道・店・通り・店・裏道。店の奥行きと、間口の割り方だけを変える
//   返すのは { rooms, start, info }。info.shops：店 [{ x, y, w, h（中の広さ）, kind, open, front（通りの側。's' か 'n'）, doors: [{ x, y, side }] }]（絵は ui/arcade/）
import { shuffle } from '../core/util.js';
import { TILE, DECO } from './tiles.js';
import { tools, tryEdit, pruneFrom } from './terrainKit.js';

/** 店の種類（看板・飾り窓・棚の品の絵を決める。ui/arcade/wares.js の表と同じ名前） */
export const SHOP_KINDS = ['cake', 'flower', 'book', 'dress', 'perfume', 'toy', 'tea', 'hat', 'candy', 'record'];
const AVENUE = 6;   // 大通りの幅
const STREET = 4;   // 東西の通りの幅
const LANE = 2;     // 裏道の幅

/** 店の奥行き 4 つ（合計は、地図の高さから決まる）：lo〜hi で、でこぼこに割る */
function depths(total, lo, hi, rnd) {
  const d = [lo, lo, lo, lo];
  for (let left = total - lo * 4, guard = 0; left > 0 && guard < 99; guard++) { const k = Math.floor(rnd() * 4); if (d[k] < hi) { d[k]++; left--; } }
  return d;
}

export function buildArcade({ w, h, tiles, deco, rnd, ri, T }) {
  const { carve, wall, isFloor, rect } = tools(w, h, tiles, deco);
  const A = T.arcade ?? {};
  const [dLo, dHi] = A.depth ?? [3, 5], [sLo, sHi] = A.shopW ?? [5, 8];
  const cx = Math.floor(w / 2) + ri(-5, 4), ax0 = cx - AVENUE / 2, ax1 = ax0 + AVENUE - 1;
  const top = 2, bottom = h - 3;
  const d = depths(bottom - top + 1 - LANE * 3 - STREET * 2 - 8, dLo, dHi, rnd);

  // 1. 縦の並び：それぞれの帯の、始まりの行
  let y = top;
  const lanes = [], streets = [], rows = [];
  const lane = () => { lanes.push(y); y += LANE; }, street = () => { streets.push(y); y += STREET; };
  const shops = (n, front) => { rows.push({ y: y + 1, h: n, front }); y += n + 2; };   // 店の列（上下に壁 1 マスずつ）
  lane(); shops(d[0], 's'); street(); shops(d[1], 'n'); lane(); shops(d[2], 's'); street(); shops(d[3], 'n'); lane();

  // 2. 裏道 → 通り → 大通り（あとの物ほど上書きする）
  for (const x of [2, w - 2 - LANE]) rect(x, top, LANE, bottom - top + 1, DECO.ROAD);
  for (const ly of lanes) rect(2, ly, w - 4, LANE, DECO.ROAD);
  for (const sy of streets) rect(2, sy, w - 4, STREET, DECO.ARCADE);
  rect(ax0, top, AVENUE, bottom - top + 1, DECO.ARCADE);

  // 3. 店を割る：左右それぞれ、間口 sLo〜sHi マス（あいだに壁 1 マス）
  const list = [];
  for (const row of rows) for (const [xa, xb] of [[3 + LANE, ax0 - 2], [ax1 + 2, w - 4 - LANE]]) {
    let x = xa;
    while (xb - x + 1 >= sLo) {
      const left = xb - x + 1;
      let sw = ri(sLo, sHi);
      if (left - sw - 1 < sLo) sw = left <= sHi + 2 ? left : left - sLo - 1;
      list.push({ x, y: row.y, w: sw, h: row.h, front: row.front, doors: [], kind: '', open: false });
      x += sw + 1;
    }
  }
  // 開いている店・路地（裏道へのすき間）・閉まった店。開いた店が、となりどうしに 4 軒以上つづかないように
  const openP = A.open ?? 0.62, gapP = A.gap ?? 0.12;
  const bag = [];
  const nextKind = () => { if (!bag.length) bag.push(...shuffle([...SHOP_KINDS], rnd)); return bag.pop(); };
  let run = 0;
  for (const s of list) {
    s.kind = nextKind();
    const r = rnd();
    s.open = r < openP && run < 3;
    s.gap = !s.open && r > 1 - gapP;
    run = s.open ? run + 1 : 0;
  }
  // 通りの列ごとに、開いた店を 2 軒より少なくしない（どこからでも、裏へ抜けられる）
  for (const row of rows) { const mine = list.filter((s) => s.y === row.y), shut = shuffle(mine.filter((s) => !s.open), rnd); while (mine.filter((s) => s.open).length < 2 && shut.length) { const s = shut.pop(); s.open = true; s.gap = false; } }

  for (const s of list) {
    if (s.gap) {   // 路地：間口のまん中に、幅 2 の道
      const gx = s.x + Math.floor((s.w - LANE) / 2);
      rect(gx, s.y - 1, LANE, s.h + 2, DECO.ROAD);
      s.gapX = gx;
      continue;
    }
    if (!s.open) continue;
    rect(s.x, s.y, s.w, s.h, DECO.SHOPIN);
    const frontY = s.front === 's' ? s.y + s.h : s.y - 1, backY = s.front === 's' ? s.y - 1 : s.y + s.h;
    const fx = s.x + ri(1, s.w - 3), bx = s.x + ri(0, s.w - 1);
    for (const x of [fx, fx + 1]) { carve(x, frontY, DECO.SHOPIN); s.doors.push({ x, y: frontY, side: 'front' }); }
    carve(bx, backY, DECO.SHOPIN); s.doors.push({ x: bx, y: backY, side: 'back' });
    // 大通りのとなりの店は、ときどき大通りへも口がある
    const mid = s.y + Math.floor(s.h / 2);
    for (const [sx, dx] of [[s.x - 1, ax1 + 1], [s.x + s.w, ax0 - 1]]) if (sx === dx && rnd() < (A.corner ?? 0.5)) { carve(sx, mid, DECO.SHOPIN); s.doors.push({ x: sx, y: mid, side: 'avenue' }); }
    furnish(s, { w, h, tiles, deco, rnd, wall, isFloor });
  }

  // 4. 通りのわき：カプセル玩具の機械の並び（壁を背に。店の口と、角は空ける）と、店先のワゴン
  const taken = new Set(), at = (x, yy) => yy * w + x;
  const blocked = (x, yy) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (deco[at(x + i, yy + j)] === DECO.SHOPIN) return true; return false; };
  const spots = [];
  for (const sy of streets) for (let x = 5; x < w - 6; x++) if ((x < ax0 - 1 || x > ax1 + 1) && !isFloor(x, sy - 1)) spots.push({ x, y: sy, dx: 1, dy: 0 });   // 通りの北のはし（正面が見える）
  for (let yy = top + 1; yy < bottom - 1; yy++) for (const x of [ax0, ax1]) if (!isFloor(x === ax0 ? x - 1 : x + 1, yy)) spots.push({ x, y: yy, dx: 0, dy: 1 });   // 大通りの両わき
  const want = ri(...(A.gacha ?? [6, 9]));
  let made = 0;
  for (const p of shuffle(spots, rnd)) {
    if (made >= want) break;
    const n = ri(2, 3), cells = [];
    for (let k = 0; k < n; k++) cells.push([p.x + p.dx * k, p.y + p.dy * k]);
    const back = (x, yy) => (p.dy ? !isFloor(x === ax0 ? x - 1 : x + 1, yy) : !isFloor(x, yy - 1));
    if (cells.some(([x, yy]) => !isFloor(x, yy) || deco[at(x, yy)] !== DECO.ARCADE || !back(x, yy) || blocked(x, yy) || taken.has(at(x, yy)))) continue;
    if (!tryEdit(w, h, tiles, deco, (set) => { for (const [x, yy] of cells) set(x, yy, TILE.WALL, rnd() < 0.2 ? DECO.SHOPSHELF : DECO.GACHA); })) continue;
    for (const [x, yy] of cells) for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) taken.add(at(x + i, yy + j));
    made++;
  }

  // 5. 始まりは、大通りの南のはし
  const start = { x: ax0 + ri(2, 3), y: bottom - 1 };
  pruneFrom(w, h, tiles, deco, start.x, start.y);
  // 明かりの付く所：大通り・東西の通り（左右で分ける）・開いた店。裏道と路地は入れない
  const rooms = [{ x: ax0, y: top, w: AVENUE, h: bottom - top + 1, cx, cy: Math.floor(h / 2), avenue: true }];
  for (const sy of streets) for (const [xa, xb] of [[2, ax0 - 1], [ax1 + 1, w - 3]]) rooms.push({ x: xa, y: sy, w: xb - xa + 1, h: STREET, cx: (xa + xb) >> 1, cy: sy + 1, street: true });
  for (const s of list) if (s.open) rooms.push({ x: s.x, y: s.y, w: s.w, h: s.h, cx: s.x + (s.w >> 1), cy: s.y + (s.h >> 1), shop: true });
  return { rooms, start, info: { shops: list, arcade: { ax0, ax1, top, bottom, streets, streetH: STREET } } };
}

/** 店の中の棚：口から口への道を空けて、壁ぎわと、まん中の島に */
function furnish(s, { w, h, tiles, deco, rnd, isFloor }) {
  const keep = new Set(), key = (x, y) => y * w + x;
  const mid = s.y + Math.floor(s.h / 2);
  for (const q of s.doors) {   // 口のとなりから、まん中の行まで
    const x = Math.min(s.x + s.w - 1, Math.max(s.x, q.x));
    for (let y = Math.min(q.y, mid); y <= Math.max(q.y, mid); y++) keep.add(key(x, y));
  }
  const xs = s.doors.map((q) => Math.min(s.x + s.w - 1, Math.max(s.x, q.x)));
  for (let x = Math.min(...xs); x <= Math.max(...xs); x++) keep.add(key(x, mid));
  const put = (cells, d) => {
    if (cells.some(([x, y]) => !isFloor(x, y) || keep.has(key(x, y)))) return false;
    return tryEdit(w, h, tiles, deco, (set) => { for (const [x, y] of cells) set(x, y, TILE.WALL, d); });
  };
  const north = s.y, south = s.y + s.h - 1;
  // 帳場（カウンター）：道から外れた側の、横に 2 マス
  const far = xs[0] - s.x > s.w / 2 ? s.x : s.x + s.w - 2;
  put([[far, north === mid ? south : north], [far + 1, north === mid ? south : north]], DECO.COUNTER);
  // 棚：壁ぎわの列と、広い店なら、まん中の島
  const runs = [];
  for (const y of [north, south]) for (let x = s.x; x < s.x + s.w - 1; x += 2) runs.push([[x, y], [x + 1, y]]);
  if (s.h >= 5) for (let x = s.x + 1; x < s.x + s.w - 2; x += 3) runs.push([[x, mid - 1], [x + 1, mid - 1]]);
  let left = Math.max(1, Math.round((s.w * s.h) / 9));
  for (const run of shuffle(runs, rnd)) { if (left <= 0) break; if (put(run, DECO.SHOPSHELF)) left--; }
}
