// File: src/dungeon/eastTerrains.js
// ステージ「東洋の町」の街区（2026-12-15。docs/new-girls-2/east-stage.md）。districtTerrains.js の BUILDERS から呼ぶ。
//   しくみは持たせず、地図の作りで個性を出す。どの街区も、地図を壁で埋めてから掘る。返すのは { rooms, start, info }
//   壁のうち、置き物（DECO）の無いものは建物（町家・湯屋・宿の部屋の壁）として描く（ui/east3d.js）
//   露天風呂（onsen）：湯屋の建物に囲まれた、いくつもの湯の庭。岩で囲んだ湯船・湯船を渡る飛び石・竹の垣・石灯籠と桜。お風呂はここだけ
//   宿の座敷（inn）：中の街区。真ん中の中庭（池・灯籠・桜・枯山水）を縁側の回廊が囲み、まわりに畳の部屋が格子に並ぶ。部屋と部屋は襖でつながる
//   薬屋通り（apothecary）：真ん中の大通りと、何本もの細い路地。店の中に入れる。いちばん大きな建物は診療所（待合と診察の間）
//   夜桜の舞台（sakura）：桜の公園。真ん中に舞台と、それを囲む灯籠。花びらの小道・池と橋。まわりは町家
//   湖畔の浜（lakeside）：地図の上は湖（通れない・見える）。砂浜・湖へのびる桟橋・浜の日傘と岩・遊歩道・茶屋の並び
//   竹林の小道（bamboo）は bambooTerrain.js・縁日の参道（festival）は festivalTerrain.js（2026-12-31）
//   楼閣の庭（pavilion）：最後の階（ボスの階）。南の門から、灯籠の並ぶ参道が楼閣へ。左右に池と桜。楼閣の前の石の壇が、ボスの場所
import { shuffle } from '../core/util.js';
export { shuffle };
import { TILE, DECO } from './tiles.js';
import { floorConnected } from './terrainKit.js';
import { buildBamboo } from './bambooTerrain.js';
import { buildFestival } from './festivalTerrain.js';

/** 掘る道具（学園の区画 dungeon/academyTerrains.js でも使う） */
export function kit(w, h, tiles, deco) {
  const inside = (x, y) => x > 0 && y > 0 && x < w - 1 && y < h - 1;
  const carve = (x, y, d = DECO.NONE) => { if (inside(x, y)) { tiles[y * w + x] = TILE.FLOOR; deco[y * w + x] = d; } };
  const wall = (x, y, d = DECO.NONE) => { if (inside(x, y)) { tiles[y * w + x] = TILE.WALL; deco[y * w + x] = d; } };
  const isFloor = (x, y) => inside(x, y) && tiles[y * w + x] !== TILE.WALL;
  const decoAt = (x, y) => (inside(x, y) ? deco[y * w + x] : -1);
  const rect = (x0, y0, rw, rh, d) => { for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) carve(x, y, d); };
  const ellipse = (cx, cy, rx, ry, fn) => {
    for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) {
      const dx = (x - cx) / (rx + 0.5);
      const dy = (y - cy) / (ry + 0.5);
      if (dx * dx + dy * dy <= 1) fn(x, y);
    }
  };
  // L 字の道（幅 cw）。keep：すでに床のマスの飾りは変えない
  const road = (a, b, cw, d, rnd, keep = true) => {
    const put = (x, y) => { for (let i = 0; i < cw; i++) for (let j = 0; j < cw; j++) if (!keep || !isFloor(x + i, y + j)) carve(x + i, y + j, d); };
    const hFirst = rnd() < 0.5;
    const mid = hFirst ? { x: b.x, y: a.y } : { x: a.x, y: b.y };
    for (const [p, q] of [[a, mid], [mid, b]]) {
      for (let x = Math.min(p.x, q.x); x <= Math.max(p.x, q.x); x++) put(x, p.y);
      for (let y = Math.min(p.y, q.y); y <= Math.max(p.y, q.y); y++) put(q.x, y);
    }
  };
  // 書き換えて、床がつながらなくなったら戻す
  const tryEdit = (fn) => {
    const undo = [];
    const set = (x, y, t, d) => {
      if (!inside(x, y)) return;
      const k = y * w + x;
      undo.push([k, tiles[k], deco[k]]);
      tiles[k] = t;
      deco[k] = d;
    };
    if (fn(set) === false || !floorConnected(w, h, tiles)) {
      for (let i = undo.length - 1; i >= 0; i--) { const [k, t, d] = undo[i]; tiles[k] = t; deco[k] = d; }
      return false;
    }
    return true;
  };
  // 1 マスの置き物（壁）を床に。まわりがつながったままなら置く（速さのため、まわり 8 マスで判定してから、全体を確かめる）
  const prop = (x, y, d) => {
    if (!isFloor(x, y)) return false;
    return tryEdit((set) => set(x, y, TILE.WALL, d));
  };
  return { inside, carve, wall, isFloor, decoAt, rect, ellipse, road, tryEdit, prop };
}

export const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** 置き物を、間をあけて散らす（候補のマスから。gap：ほかの同じ置き物とのあいだ） */
export function scatter(K, cells, d, n, gap, rnd, placed = []) {
  const out = [];
  for (const c of shuffle([...cells], rnd)) {
    if (out.length >= n) break;
    if ([...placed, ...out].some((p) => cheb(p, c) < gap)) continue;
    if (K.prop(c.x, c.y, d)) out.push(c);
  }
  return out;
}

// ---------------------------------------------------------------- 露天風呂
function buildOnsen({ w, h, tiles, deco, rnd, ri, T }) {
  const K = kit(w, h, tiles, deco);
  const O = T.onsen ?? {};
  const cols = 3;
  const rows = 2;
  const zw = Math.floor((w - 4) / cols);
  const zh = Math.floor((h - 4) / rows);
  const yards = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const cx = 2 + c * zw + Math.floor(zw / 2) + ri(-2, 2);
    const cy = 2 + r * zh + Math.floor(zh / 2) + ri(-1, 1);
    const rx = Math.max(5, Math.floor(zw / 2) - ri(1, 2));
    const ry = Math.max(4, Math.floor(zh / 2) - ri(1, 2));
    const deck = rnd() < (O.deck ?? 0.25);
    K.ellipse(cx, cy, rx, ry, (x, y) => K.carve(x, y, deck ? DECO.PLANK : DECO.PAVE));
    yards.push({ x: cx - rx, y: cy - ry, w: rx * 2 + 1, h: ry * 2 + 1, cx, cy, rx, ry, deck });
  }
  // 湯の庭どうしを、飛び石の小道でつなぐ（となりの庭と。ときどき斜め向かいとも）
  const path = new Set();
  const mark = () => { for (let k = 0; k < tiles.length; k++) if (tiles[k] !== TILE.WALL && deco[k] === DECO.STONES) path.add(k); };
  const at = (r, c) => yards[r * cols + c];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (c + 1 < cols) K.road({ x: at(r, c).cx, y: at(r, c).cy }, { x: at(r, c + 1).cx, y: at(r, c + 1).cy }, 2, DECO.STONES, rnd);
    if (r + 1 < rows && (c === 1 || rnd() < 0.6)) K.road({ x: at(r, c).cx, y: at(r, c).cy }, { x: at(r + 1, c).cx, y: at(r + 1, c).cy }, 2, DECO.STONES, rnd);
  }
  mark();
  // 湯船：庭の中に、岩で囲んだ楕円の湯（通れない・見える）。小道の上には湯を張らず、湯船を渡る飛び石になる
  const pools = [];
  const bathYards = shuffle([...yards], rnd).slice(0, Math.min(yards.length, ri(...(O.pools ?? [4, 5]))));
  for (const y0 of bathYards) {
    const prx = Math.max(2, y0.rx - ri(2, 3));
    const pry = Math.max(2, y0.ry - ri(2, 3));
    const px = y0.cx + ri(-1, 1);
    const py = y0.cy + ri(-1, 1);
    const cells = [];
    K.ellipse(px, py, prx, pry, (x, y) => { if (K.isFloor(x, y) && !path.has(y * w + x)) cells.push({ x, y }); });
    if (cells.length < 6) continue;
    K.tryEdit((set) => { for (const c of cells) set(c.x, c.y, TILE.WALL, DECO.ONSEN); });
    // 岩のふち：湯に接した床のうち、ところどころ（全部は囲まない。湯船へ近づける）
    const rim = [];
    K.ellipse(px, py, prx + 1, pry + 1, (x, y) => {
      if (!K.isFloor(x, y) || path.has(y * w + x)) return;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => K.decoAt(x + dx, y + dy) === DECO.ONSEN)) rim.push({ x, y });
    });
    for (const c of rim) if (rnd() < (O.rocks ?? 0.35)) K.prop(c.x, c.y, DECO.ROCK);
    pools.push({ x: px, y: py, rx: prx, ry: pry });
  }
  // 竹の垣：湯の庭を、2 つに仕切る（真ん中に通り道を空ける）
  for (const y0 of yards) {
    if (rnd() >= (O.fence ?? 0.5)) continue;
    const vert = rnd() < 0.5;
    const gapAt = ri(-1, 1);
    K.tryEdit((set) => {
      if (vert) {
        const x = y0.cx + ri(-2, 2);
        for (let y = y0.y; y < y0.y + y0.h; y++) if (K.isFloor(x, y) && Math.abs(y - (y0.cy + gapAt)) > 1 && !path.has(y * w + x) && K.decoAt(x, y) !== DECO.ONSEN) set(x, y, TILE.WALL, DECO.BAMBOO);
      } else {
        const y = y0.cy + ri(-2, 2);
        for (let x = y0.x; x < y0.x + y0.w; x++) if (K.isFloor(x, y) && Math.abs(x - (y0.cx + gapAt)) > 1 && !path.has(y * w + x) && K.decoAt(x, y) !== DECO.ONSEN) set(x, y, TILE.WALL, DECO.BAMBOO);
      }
    });
  }
  // 石灯籠と、湯船のそばの桜
  const free = [];
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) if (K.isFloor(x, y) && !path.has(y * w + x)) free.push({ x, y });
  const lan = scatter(K, free.filter((c) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => K.decoAt(c.x + dx, c.y + dy) === DECO.ROCK || K.decoAt(c.x + dx, c.y + dy) === DECO.ONSEN)), DECO.LANTERN, ri(4, 6), 6, rnd);
  scatter(K, free.filter((c) => !K.isFloor(c.x, c.y - 2) || !K.isFloor(c.x - 2, c.y) || !K.isFloor(c.x + 2, c.y)), DECO.SAKURA, ri(...(O.sakura ?? [2, 3])), 8, rnd, lan);
  const s = at(rows - 1, 1);
  return { rooms: yards, start: { x: s.cx, y: Math.min(h - 3, s.cy + Math.floor(s.ry / 2)) }, info: { pools } };
}

// ---------------------------------------------------------------- 宿の座敷（中）
function buildInn({ w, h, tiles, deco, rnd, ri, T }) {
  const K = kit(w, h, tiles, deco);
  const I = T.inn ?? {};
  const rooms = [];
  // 1. 外まわりの廊下（縁側）
  const RW = 2;
  K.rect(2, 2, w - 4, RW, DECO.PLANK);
  K.rect(2, h - 2 - RW, w - 4, RW, DECO.PLANK);
  K.rect(2, 2, RW, h - 4, DECO.PLANK);
  K.rect(w - 2 - RW, 2, RW, h - 4, DECO.PLANK);
  // 2. 中庭と、それを囲む回廊
  const cw = ri(...(I.courtW ?? [14, 18]));
  const ch = ri(...(I.courtH ?? [9, 11]));
  const cx0 = Math.floor((w - cw) / 2) + ri(-2, 2);
  const cy0 = Math.floor((h - ch) / 2) + ri(-1, 1);
  K.rect(cx0 - RW, cy0 - RW, cw + RW * 2, ch + RW * 2, DECO.PLANK);
  K.rect(cx0, cy0, cw, ch, DECO.GRAVEL);
  const court = { x: cx0, y: cy0, w: cw, h: ch, cx: cx0 + Math.floor(cw / 2), cy: cy0 + Math.floor(ch / 2), court: true };
  rooms.push(court);
  // 3. 回廊から外の廊下への、まっすぐな廊下（東西南北に 1 本ずつ。ときどき 2 本）
  const hall = (x0, y0, x1, y1) => K.rect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0) + 1, Math.abs(y1 - y0) + 1, DECO.PLANK);
  const mx = court.cx + ri(-3, 3);
  hall(mx, 2, mx + 1, cy0 - RW);
  hall(court.cx + ri(-3, 3), cy0 + ch + RW, court.cx + ri(-3, 3) + 1, h - 3);
  hall(2, court.cy, cx0 - RW, court.cy + 1);
  hall(cx0 + cw + RW, court.cy + ri(-2, 1), w - 3, court.cy + 1);
  // 4. 残りの壁の塊を、畳の部屋の格子に（部屋のまわり 1 マスは壁＝障子）
  const corridor = new Uint8Array(w * h);
  for (let k = 0; k < tiles.length; k++) if (tiles[k] !== TILE.WALL) corridor[k] = 1;
  const occ = Uint8Array.from(corridor);   // 廊下と、もう置いた部屋の中（部屋どうしは、壁 1 マスを分けあう）
  for (const [RWID, RHGT] of [[I.roomW ?? [5, 7], I.roomH ?? [4, 5]], [[3, 4], [3, 3]]]) for (let y = 2; y < h - 2;) {
    const rh = ri(...RHGT);
    for (let x = 2; x < w - 2;) {
      const rw = ri(...RWID);
      // 部屋の中（x+1..x+rw, y+1..y+rh）が、ぜんぶ壁のときだけ
      let ok = x + rw + 1 < w - 1 && y + rh + 1 < h - 1;
      for (let yy = y; ok && yy <= y + rh + 1; yy++) for (let xx = x; ok && xx <= x + rw + 1; xx++) if (occ[yy * w + xx]) ok = false;
      if (ok) {
        const r = { x: x + 1, y: y + 1, w: rw, h: rh, cx: x + 1 + Math.floor(rw / 2), cy: y + 1 + Math.floor(rh / 2) };
        K.rect(r.x, r.y, r.w, r.h, DECO.TATAMI);
        for (let yy = r.y; yy < r.y + r.h; yy++) for (let xx = r.x; xx < r.x + r.w; xx++) occ[yy * w + xx] = 1;
        rooms.push(r);
        x += rw + 1;
      } else x += 1;
    }
    y += 1;
  }
  // 5. 部屋の戸（障子の戸）：廊下に面した辺に 1 つ。となりの部屋とは、ときどき襖で
  const doors = (r) => {
    const cand = [];
    for (let x = r.x; x < r.x + r.w; x++) { cand.push({ x, y: r.y - 1, nx: x, ny: r.y - 2 }); cand.push({ x, y: r.y + r.h, nx: x, ny: r.y + r.h + 1 }); }
    for (let y = r.y; y < r.y + r.h; y++) { cand.push({ x: r.x - 1, y, nx: r.x - 2, ny: y }); cand.push({ x: r.x + r.w, y, nx: r.x + r.w + 1, ny: y }); }
    return cand.filter((c) => !K.isFloor(c.x, c.y) && K.isFloor(c.nx, c.ny));
  };
  for (const r of rooms) {
    if (r.court) continue;
    const cand = shuffle(doors(r), rnd);
    const toHall = cand.find((c) => corridor[c.ny * w + c.nx]);
    if (toHall) K.carve(toHall.x, toHall.y, DECO.PLANK);
    for (const c of cand) if (!corridor[c.ny * w + c.nx] && rnd() < (I.fusuma ?? 0.12)) K.carve(c.x, c.y, DECO.TATAMI);
    if (!toHall && cand.length) K.carve(cand[0].x, cand[0].y, DECO.TATAMI);
  }
  // 6. 中庭：池（見える）・灯籠・桜。部屋：座卓（低い机）
  const pond = { x: court.cx + ri(-2, 2), y: court.cy + ri(-1, 1) };
  K.tryEdit((set) => K.ellipse(pond.x, pond.y, Math.max(2, Math.floor(cw / 5)), Math.max(1, Math.floor(ch / 4)), (x, y) => set(x, y, TILE.WALL, DECO.LAKE)));
  const courtCells = [];
  for (let y = cy0; y < cy0 + ch; y++) for (let x = cx0; x < cx0 + cw; x++) if (K.isFloor(x, y)) courtCells.push({ x, y });
  const lan = scatter(K, courtCells.filter((c) => c.x === cx0 + 1 || c.x === cx0 + cw - 2), DECO.LANTERN, 4, 4, rnd);
  scatter(K, courtCells.filter((c) => c.y === cy0 + 1 || c.y === cy0 + ch - 2), DECO.SAKURA, ri(1, 2), 6, rnd, lan);
  for (const r of rooms) {
    if (r.court || r.w < 5 || r.h < 4 || rnd() >= (I.table ?? 0.55)) continue;
    K.prop(r.cx, r.cy, DECO.ZATAKU);
  }
  return { rooms, start: { x: Math.floor(w / 2), y: h - 3 }, info: { court } };
}

// ---------------------------------------------------------------- 薬屋通り
function buildApothecary({ w, h, tiles, deco, rnd, ri, T }) {
  const K = kit(w, h, tiles, deco);
  const A = T.apothecary ?? {};
  // 1. 大通り（東西・幅 3）
  const my = Math.floor(h / 2) + ri(-2, 2);
  K.rect(2, my - 1, w - 4, 3, DECO.ROAD);
  // 2. 南北の路地（幅 2）。大通りから、北・南の片方だけのことも
  const lanes = [];
  for (let x = 4 + ri(0, 4); x < w - 6; x += ri(...(A.laneGap ?? [8, 12]))) {
    const up = rnd() < 0.85;
    const down = rnd() < 0.85 || !up;
    const y0 = up ? 2 + ri(0, 3) : my;
    const y1 = down ? h - 3 - ri(0, 3) : my;
    K.rect(x, y0, 2, y1 - y0 + 1, DECO.LANE);
    lanes.push({ x, y0, y1 });
  }
  // 3. 裏の小道（東西・幅 2）：北と南に、路地と路地のあいだだけ
  for (const yy of [2 + ri(4, 7), h - 3 - ri(4, 7)]) {
    for (let i = 0; i + 1 < lanes.length; i++) {
      if (rnd() >= (A.backLane ?? 0.55)) continue;
      const a = lanes[i]; const b = lanes[i + 1];
      if (yy < Math.max(a.y0, b.y0) || yy > Math.min(a.y1, b.y1)) continue;
      K.rect(a.x, yy, b.x - a.x + 2, 2, DECO.LANE);
    }
  }
  // 薬草を干す広場（2026-12-31）：大通りに面した空き地。細い通りばかりで、櫓（やぐら）や台を建てる広さがどこにも無く、5 階に 2 階は、まっ平らだった
  let yard = null;
  if (rnd() < (A.yard ?? 0.85)) {
    const rw = ri(...(A.yardW ?? [9, 11])), rh = ri(...(A.yardH ?? [7, 8])), x0 = ri(9, w - rw - 9), north = rnd() < 0.5, y0 = north ? my - 1 - rh : my + 2;
    K.rect(x0, y0, rw, rh, DECO.ROAD);
    yard = { x: x0, y: y0, w: rw, h: rh, cx: x0 + Math.floor(rw / 2), cy: y0 + Math.floor(rh / 2), kind: 'yard', back: north ? y0 : y0 + rh - 1 };
  }
  // 4. 店：大通り・路地に面した建物の中に、入れる店（床は板）。いちばん大きいのが診療所
  const shops = [];
  const solid = (x0, y0, rw, rh) => { for (let y = y0 - 1; y <= y0 + rh; y++) for (let x = x0 - 1; x <= x0 + rw; x++) if (K.isFloor(x, y)) return false; return true; };
  const tryShop = (x0, y0, rw, rh, door, kind) => {
    if (x0 < 2 || y0 < 2 || x0 + rw > w - 2 || y0 + rh > h - 2 || !solid(x0, y0, rw, rh)) return false;
    K.rect(x0, y0, rw, rh, kind === 'clinic' ? DECO.TATAMI : DECO.PLANK);
    for (const d of door) K.carve(d.x, d.y, DECO.PLANK);
    shops.push({ x: x0, y: y0, w: rw, h: rh, cx: x0 + Math.floor(rw / 2), cy: y0 + Math.floor(rh / 2), kind });
    return true;
  };
  // 診療所：大通りの北か南の、大きな建物（奥行き 6〜7）
  for (let k = 0; k < 40; k++) {
    const north = rnd() < 0.5;
    const rw = ri(9, 12); const rh = ri(5, 6);
    const x0 = ri(3, w - rw - 3);
    const y0 = north ? my - 2 - rh : my + 3;
    const dx = x0 + Math.floor(rw / 2);
    const door = north ? [{ x: dx, y: y0 + rh }, { x: dx + 1, y: y0 + rh }] : [{ x: dx, y: y0 - 1 }, { x: dx + 1, y: y0 - 1 }];
    if (tryShop(x0, y0, rw, rh, door, 'clinic')) {
      // 待合と診察の間の仕切り（真ん中に戸）
      const sx = x0 + Math.floor(rw / 2) + (rnd() < 0.5 ? -2 : 2);
      K.tryEdit((set) => { for (let y = y0; y < y0 + rh; y++) if (y !== y0 + Math.floor(rh / 2)) set(sx, y, TILE.WALL, DECO.NONE); });
      break;
    }
  }
  // ふつうの店：通りに面した、小さな部屋
  const want = ri(...(A.shops ?? [6, 9]));
  for (let k = 0; k < 400 && shops.length < want + 1; k++) {
    const rw = ri(3, 5); const rh = ri(3, 4);
    const x0 = ri(3, w - rw - 3); const y0 = ri(3, h - rh - 3);
    const sides = [];
    for (let x = x0; x < x0 + rw; x++) { if (K.isFloor(x, y0 - 2)) sides.push({ x, y: y0 - 1 }); if (K.isFloor(x, y0 + rh + 1)) sides.push({ x, y: y0 + rh }); }
    for (let y = y0; y < y0 + rh; y++) { if (K.isFloor(x0 - 2, y)) sides.push({ x: x0 - 1, y }); if (K.isFloor(x0 + rw + 1, y)) sides.push({ x: x0 + rw, y }); }
    if (!sides.length) continue;
    tryShop(x0, y0, rw, rh, [sides[ri(0, sides.length - 1)]], 'shop');
  }
  // 5. 通りの置き物：薬草を干す棚・樽（大通りのふちと、店の中の棚）
  const edge = [];
  for (let x = 3; x < w - 3; x++) for (const y of [my - 1, my + 1]) if (K.isFloor(x, y) && !K.isFloor(x, y + (y < my ? -1 : 1))) edge.push({ x, y });
  const racks = scatter(K, edge, DECO.KUSURI, ri(...(A.racks ?? [6, 9])), 4, rnd);
  scatter(K, edge, DECO.BARREL, ri(2, 4), 5, rnd, racks);
  for (const s of shops) {
    if (s.kind === 'clinic') continue;
    const back = [];
    for (let x = s.x; x < s.x + s.w; x++) back.push({ x, y: s.y }, { x, y: s.y + s.h - 1 });
    scatter(K, back.filter((c) => K.isFloor(c.x, c.y)), DECO.KUSURI, 1, 2, rnd);
  }
  if (yard) scatter(K, [{ x: yard.x, y: yard.back }, { x: yard.x + yard.w - 1, y: yard.back }], DECO.KUSURI, 2, 3, rnd);   // 広場の奥の角に、薬草を干す棚
  const rooms = [{ x: 2, y: my - 1, w: w - 4, h: 3, cx: Math.floor(w / 2), cy: my }, ...shops, ...(yard ? [yard] : [])];
  return { rooms, start: { x: 3, y: my }, info: { shops } };
}

// ---------------------------------------------------------------- 夜桜の舞台
function buildSakura({ w, h, tiles, deco, rnd, ri, T }) {
  const K = kit(w, h, tiles, deco);
  const S = T.sakura ?? {};
  // 1. 公園（苔の地面）。まわりのふちに、ところどころ町家が張り出す
  K.rect(3, 3, w - 6, h - 6, DECO.MOSS);
  for (let k = 0; k < ri(...(S.houses ?? [6, 9])); k++) {
    const rw = ri(4, 7); const rh = ri(3, 4);
    const side = ri(0, 3);
    const x0 = side === 2 ? 3 : side === 3 ? w - 3 - rw : ri(5, w - rw - 5);
    const y0 = side === 0 ? 3 : side === 1 ? h - 3 - rh : ri(5, h - rh - 5);
    K.tryEdit((set) => { for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) set(x, y, TILE.WALL, DECO.NONE); });
  }
  // 2. 舞台（真ん中。板の床）と、まわりの灯籠
  const sw = ri(...(S.stageW ?? [9, 11]));
  const sh = ri(...(S.stageH ?? [5, 6]));
  const sx0 = Math.floor((w - sw) / 2) + ri(-3, 3);
  const sy0 = Math.floor((h - sh) / 2) + ri(-2, 1);
  K.rect(sx0, sy0, sw, sh, DECO.EBUTAI);
  const stage = { x: sx0, y: sy0, w: sw, h: sh, cx: sx0 + Math.floor(sw / 2), cy: sy0 + Math.floor(sh / 2), stage: true };
  // 3. 花びらの小道：舞台から、公園のあちこちへ（幅 2）
  const ends = [];
  for (let k = 0; k < ri(5, 7); k++) {
    const a = (k / 6) * Math.PI * 2 + rnd() * 0.6;
    ends.push({ x: Math.max(4, Math.min(w - 6, Math.round(stage.cx + Math.cos(a) * (w * 0.4)))), y: Math.max(4, Math.min(h - 6, Math.round(stage.cy + Math.sin(a) * (h * 0.38)))) });
  }
  // 公園の中の茶屋（小さな建物）：公園を、いくつかの広場に分ける
  for (let k = 0, made = 0; k < 60 && made < ri(...(S.teaHouses ?? [4, 6])); k++) {
    const rw = ri(4, 6); const rh = ri(3, 4);
    const x0 = ri(6, w - rw - 6); const y0 = ri(6, h - rh - 6);
    if (x0 + rw >= sx0 - 3 && x0 <= sx0 + sw + 3 && y0 + rh >= sy0 - 3 && y0 <= sy0 + sh + 3) continue;
    if (K.tryEdit((set) => { for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) set(x, y, TILE.WALL, DECO.NONE); })) made += 1;
  }
  for (const e of ends) K.road({ x: stage.cx, y: stage.cy }, e, 2, DECO.PETALS, rnd, false);
  K.rect(sx0, sy0, sw, sh, DECO.EBUTAI);   // 道が舞台をまたいでも、舞台の板に戻す
  const ring = [];
  for (let x = sx0 - 1; x <= sx0 + sw; x++) ring.push({ x, y: sy0 - 1 }, { x, y: sy0 + sh });
  for (let y = sy0; y < sy0 + sh; y++) ring.push({ x: sx0 - 1, y }, { x: sx0 + sw, y });
  const lan = scatter(K, ring.filter((c) => K.decoAt(c.x, c.y) === DECO.MOSS), DECO.LANTERN, ri(6, 8), 3, rnd);
  // 4. 池と橋（ときどき）
  if (rnd() < (S.pond ?? 0.7)) {
    const corner = ri(0, 3);
    const px = corner % 2 ? w - 12 : 11;
    const py = corner < 2 ? 10 : h - 11;
    const cells = [];
    K.ellipse(px, py, ri(4, 6), ri(2, 3), (x, y) => { if (K.decoAt(x, y) === DECO.MOSS) cells.push({ x, y }); });
    K.tryEdit((set) => { for (const c of cells) set(c.x, c.y, TILE.WALL, DECO.LAKE); });
    // 橋：池の真ん中を東西に渡る
    K.tryEdit((set) => { for (let x = px - 7; x <= px + 7; x++) if (K.decoAt(x, py) === DECO.LAKE) set(x, py, TILE.FLOOR, DECO.BRIDGE); });
  }
  // 5. 桜の木（苔の上。間をあけて。舞台のまわりは空ける）
  const moss = [];
  for (let y = 4; y < h - 4; y++) for (let x = 4; x < w - 4; x++) if (K.decoAt(x, y) === DECO.MOSS && cheb({ x, y }, stage) > 2 && !(x >= sx0 - 2 && x <= sx0 + sw + 1 && y >= sy0 - 2 && y <= sy0 + sh + 1)) moss.push({ x, y });
  // 木立：いくつかの場所に、桜を寄せて植える（間 2）。あいだの苔の広場は、見通しがよい
  const trees = [];
  const groves = shuffle([...moss], rnd).slice(0, ri(...(S.groves ?? [5, 7])));
  for (const gc of groves) trees.push(...scatter(K, moss.filter((c) => cheb(c, gc) <= 4), DECO.SAKURA, ri(4, 6), 2, rnd, [...lan, ...trees]));
  trees.push(...scatter(K, moss, DECO.SAKURA, ri(...(S.trees ?? [6, 10])), 4, rnd, [...lan, ...trees]));
  // 小道ぞいの灯籠
  const along = [];
  for (let y = 4; y < h - 4; y++) for (let x = 4; x < w - 4; x++) if (K.decoAt(x, y) === DECO.MOSS && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => K.decoAt(x + dx, y + dy) === DECO.PETALS)) along.push({ x, y });
  scatter(K, along, DECO.LANTERN, ri(5, 8), 5, rnd, [...lan, ...trees]);
  const start = ends.reduce((a, b) => (b.y > a.y ? b : a), ends[0]);
  return { rooms: [{ x: 3, y: 3, w: w - 6, h: h - 6, cx: stage.cx, cy: stage.cy, park: true }, stage], start: { x: start.x, y: start.y }, info: { stage } };
}

// ---------------------------------------------------------------- 湖畔の浜
function buildLakeside({ w, h, tiles, deco, rnd, ri, T }) {
  const K = kit(w, h, tiles, deco);
  const L = T.lakeside ?? {};
  const lakeY = Math.round(h * (L.lake ?? 0.36));
  const ph = rnd() * 6;
  const shore = [];
  for (let x = 0; x < w; x++) shore[x] = lakeY + Math.round(1.6 * Math.sin(x * 0.23 + ph) + 0.8 * Math.sin(x * 0.61 + ph * 2));
  // 1. 湖（壁・見える）
  //   地図のふちまで水にする（2026-12-31）：ふちの 1 マスが家のままだと、そこから外へ、湖の向こうの家の壁が立っていた（kit の wall は、ふちを書けないので、じかに）
  for (let x = 0; x < w; x++) for (let y = 0; y < shore[x]; y++) { tiles[y * w + x] = TILE.WALL; deco[y * w + x] = DECO.LAKE; }
  // 2. 砂浜（湖から 7〜9 マス）と、遊歩道（幅 2）
  const beach = ri(7, 9);
  const walkY = lakeY + beach + 1;
  for (let x = 2; x < w - 2; x++) for (let y = shore[x]; y < Math.max(shore[x] + beach, walkY); y++) K.carve(x, y, DECO.SAND);   // 砂浜は、遊歩道まで切れめなく（2026-12-31。前は、岸が奥へ引いた所に、厚さ 1〜2 マスの家の列が残っていた）
  K.rect(2, walkY, w - 4, 2, DECO.PAVE);
  // 3. 桟橋：湖へのびる板の道と、先の広い台
  const piers = [];
  for (let k = 0, x = 6 + ri(0, 4); k < (L.piers ?? 3) && x < w - 8; k++, x += ri(14, 20)) {
    const len = ri(5, Math.max(6, lakeY - 6));
    const top = shore[x] - len;
    for (let y = top; y < shore[x] + 1; y++) for (let i = 0; i < 2; i++) K.carve(x + i, y, DECO.BRIDGE);
    K.rect(x - 1, top - 2, 4, 3, DECO.BRIDGE);
    piers.push({ x, y: top - 2, w: 4, h: len + 3, cx: x, cy: top - 1 });
  }
  // 4. 茶屋の並び（遊歩道の南）：建物の塊のあいだを、南へ抜ける路地。南のはしに裏通り
  const backY = h - 4;
  K.rect(2, backY, w - 4, 2, DECO.ROAD);
  for (let x = 5 + ri(0, 3); x < w - 6; x += ri(8, 12)) K.rect(x, walkY + 2, 2, backY - walkY - 2, DECO.LANE);
  const shops = [];
  for (let k = 0; k < 200 && shops.length < ri(3, 5); k++) {
    const rw = ri(3, 5); const rh = ri(2, Math.max(2, backY - walkY - 5));
    const x0 = ri(3, w - rw - 3); const y0 = walkY + 3;
    let ok = y0 + rh < backY - 1;
    for (let y = y0 - 1; ok && y <= y0 + rh; y++) for (let x = x0 - 1; ok && x <= x0 + rw; x++) if (K.isFloor(x, y)) ok = false;
    if (!ok) continue;
    K.rect(x0, y0, rw, rh, DECO.PLANK);
    K.carve(x0 + Math.floor(rw / 2), y0 - 1, DECO.PLANK);
    shops.push({ x: x0, y: y0, w: rw, h: rh, cx: x0 + Math.floor(rw / 2), cy: y0 + Math.floor(rh / 2) });
  }
  // 5. 浜の日傘と岩
  const sand = [];
  for (let x = 3; x < w - 3; x++) for (let y = shore[x] + 1; y < shore[x] + beach - 1; y++) if (K.decoAt(x, y) === DECO.SAND && !piers.some((p) => Math.abs(p.x - x) <= 1)) sand.push({ x, y });
  const para = scatter(K, sand, DECO.PARASOL, ri(...(L.parasols ?? [6, 9])), 5, rnd);
  scatter(K, sand, DECO.ROCK, ri(4, 7), 4, rnd, para);
  const rooms = [{ x: 2, y: lakeY, w: w - 4, h: beach + 3, cx: Math.floor(w / 2), cy: lakeY + Math.floor(beach / 2), beach: true }, ...piers, ...shops];
  return { rooms, start: { x: 3, y: walkY }, info: { piers, shore: lakeY } };
}

// ---------------------------------------------------------------- 楼閣の庭（最後の階）
function buildPavilion({ w, h, tiles, deco, rnd, ri, T }) {
  const K = kit(w, h, tiles, deco);
  const cx = Math.floor(w / 2);
  // 1. 庭（白い砂利）と、左右の苔の庭
  K.rect(3, 3, w - 6, h - 6, DECO.GRAVEL);
  K.rect(4, 14, Math.floor(w / 2) - 9, h - 19, DECO.MOSS);
  K.rect(cx + 5, 14, Math.floor(w / 2) - 9, h - 19, DECO.MOSS);
  // 2. 楼閣（北の真ん中の建物）と、その前の石の壇（ボスの場所）
  const pw = 19;
  const px0 = cx - Math.floor(pw / 2);
  for (let y = 3; y <= 9; y++) for (let x = px0; x < px0 + pw; x++) K.wall(x, y, DECO.NONE);
  K.rect(px0 + 2, 10, pw - 4, 3, DECO.PAVE);
  const bossSpot = { x: cx, y: 11 };
  const stairs = { x: cx, y: 10 };   // 出口：楼閣の扉の前（ボスの場所のすぐ奥）
  // 左右の渡り廊下の建物（楼閣から南へ）
  for (const sx of [5, w - 9]) for (let y = 3; y <= 12; y++) for (let x = sx; x < sx + 4; x++) K.wall(x, y, DECO.NONE);
  // 3. 参道（南の門から、楼閣の壇へ。幅 3）と、両側の灯籠
  K.rect(cx - 1, 13, 3, h - 16, DECO.PAVE);
  for (let y = 15; y < h - 5; y += 3) { K.prop(cx - 3, y, DECO.LANTERN); K.prop(cx + 3, y, DECO.LANTERN); }
  // 4. 左右の池（見える）と、桜
  for (const pcx of [Math.floor(w / 4), Math.floor((w * 3) / 4)]) {
    const cells = [];
    K.ellipse(pcx, Math.floor(h * 0.62), 5, 3, (x, y) => { if (K.isFloor(x, y)) cells.push({ x, y }); });
    K.tryEdit((set) => { for (const c of cells) set(c.x, c.y, TILE.WALL, DECO.LAKE); });
  }
  const moss = [];
  for (let y = 15; y < h - 5; y++) for (let x = 5; x < w - 5; x++) if (K.decoAt(x, y) === DECO.MOSS) moss.push({ x, y });
  scatter(K, moss, DECO.SAKURA, ri(8, 11), 4, rnd);
  return { rooms: [{ x: 3, y: 3, w: w - 6, h: h - 6, cx, cy: Math.floor(h / 2), pavilion: true }], start: { x: cx, y: h - 4 }, info: { bossSpot, stairs } };
}

/** 始まりの場所が壁になっていたら、いちばん近い床へ */
function nearestFloor(w, h, tiles, p) {
  if (tiles[p.y * w + p.x] !== TILE.WALL) return p;
  let best = null;
  for (let k = 0; k < tiles.length; k++) {
    if (tiles[k] === TILE.WALL) continue;
    const x = k % w; const y = Math.floor(k / w);
    const d = Math.abs(x - p.x) + Math.abs(y - p.y);
    if (!best || d < best.d) best = { x, y, d };
  }
  return best ? { x: best.x, y: best.y } : p;
}
export const wrap = (fn) => (o) => { const out = fn(o); out.start = nearestFloor(o.w, o.h, o.tiles, out.start); return out; };

export const EAST_BUILDERS = { onsen: wrap(buildOnsen), inn: wrap(buildInn), apothecary: wrap(buildApothecary), sakura: wrap(buildSakura), lakeside: wrap(buildLakeside), pavilion: wrap(buildPavilion),
  bamboo: wrap(buildBamboo), festival: wrap(buildFestival) };   // 竹林の小道・縁日の参道（2026-12-31）
/** 東洋の町の街区（地形の名前） */
export const EAST_TERRAINS = new Set(Object.keys(EAST_BUILDERS));
/** 中の街区（屋根の下） */
export const EAST_INDOOR = new Set(['inn']);
