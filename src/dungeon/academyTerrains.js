// File: src/dungeon/academyTerrains.js
// ステージ「サキュバス学園」の区画（2026-12-19。docs/academy/stage.md）。districtTerrains.js の BUILDERS から呼ぶ。
//   東洋の町と同じく、しくみは持たせず、地図の作りで個性を出す。どの区画も、地図を壁で埋めてから掘る。返すのは { rooms, start, info }
//   壁のうち、置き物（DECO）の無いものは校舎の壁として描く（ui/academy3d.js）。黒板（BBOARD）は、校舎の壁のうち、手前の面に黒板のあるもの
//   教室棟（classWing・中）：東西の廊下 2 本と、南北の廊下 3 本。廊下の両がわに教室（黒板・教卓・生徒の机）。まん中に中庭。1 部屋は、学園祭のメイド喫茶
//   保健室と理科室（clinicLab・中）：外まわりの廊下と、十字の廊下。保健室（ベッドの列）・薬品庫・理科室（実験台）・魔法薬学の教室
//   体育館とグラウンド（gymField・外）：北にグラウンド（トラックと芝）。南に体育館（板の床・舞台・跳び箱）と部室棟
//   プールと臨海の浜（poolBeach・外）：北は海（通れない・見える）と砂浜。南にプール（プールサイド・25m プール・小さいプール）と更衣室
//   購買と調理室（canteen・中）：食堂（長い机の列）・購買（カウンターと商品棚）・調理室（調理台）・家庭科室
//   図書室と音楽室（bookMusic・中）：図書室（本棚の列と、まん中の読書の広場）・音楽室（舞台とグランドピアノ・長椅子）・練習室
//   寮と裏庭の社（dormShrine・外）：北に裏庭（芝・参道・社・灯籠・桜・池）。南に寮（まん中の廊下の両がわに、小さな部屋とベッド）
//   生徒会室（councilRoom・中）：最後の階（ボスの階）。玄関ホールから、赤い絨毯の廊下が生徒会室へ。大きな机の前が、ボスの場所。出口は机の奥
import { bfsDistances } from './gridMath.js';
import { kit, scatter, shuffle, wrap as wrapStart } from './eastTerrains.js';
import { TILE, DECO } from './tiles.js';

const mk = (x, y, w, h, extra = {}) => ({ x, y, w, h, cx: x + Math.floor(w / 2), cy: y + Math.floor(h / 2), ...extra });
/** 部屋の種類の表（見た目 ui/academy3d.js が、机・棚の絵を選ぶ） */
const zonesOf = (rooms) => rooms.filter((r) => r.kind).map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h, kind: r.kind }));

/** 横・縦に並ぶ置き物（壁）。どこかが床でなければ置かない。床がつながらなくなるなら置かない */
const runH = (K, x0, y, len, d) => K.tryEdit((set) => { for (let x = x0; x < x0 + len; x++) { if (!K.isFloor(x, y)) return false; set(x, y, TILE.WALL, d); } return true; });
const runV = (K, x, y0, len, d) => K.tryEdit((set) => { for (let y = y0; y < y0 + len; y++) { if (!K.isFloor(x, y)) return false; set(x, y, TILE.WALL, d); } return true; });

/**
 * 部屋の戸：壁 1 マスの向こうが床の辺から、ちがう辺に n つ（角のマスには開けない）。戸の床は d
 *   prefer：先に選ぶ辺（'n'・'s'・'w'・'e'）
 */
function openDoors(K, r, n, d, rnd, prefer = []) {
  const sides = { n: [], s: [], w: [], e: [] };
  const xa = r.w >= 3 ? r.x + 1 : r.x, xb = r.w >= 3 ? r.x + r.w - 2 : r.x + r.w - 1;
  const ya = r.h >= 3 ? r.y + 1 : r.y, yb = r.h >= 3 ? r.y + r.h - 2 : r.y + r.h - 1;
  for (let x = xa; x <= xb; x++) {
    if (!K.isFloor(x, r.y - 1) && K.isFloor(x, r.y - 2)) sides.n.push({ x, y: r.y - 1 });
    if (!K.isFloor(x, r.y + r.h) && K.isFloor(x, r.y + r.h + 1)) sides.s.push({ x, y: r.y + r.h });
  }
  for (let y = ya; y <= yb; y++) {
    if (!K.isFloor(r.x - 1, y) && K.isFloor(r.x - 2, y)) sides.w.push({ x: r.x - 1, y });
    if (!K.isFloor(r.x + r.w, y) && K.isFloor(r.x + r.w + 1, y)) sides.e.push({ x: r.x + r.w, y });
  }
  const has = (k) => sides[k].length > 0;
  const keys = [...prefer.filter(has), ...shuffle(Object.keys(sides).filter((k) => has(k) && !prefer.includes(k)), rnd)].slice(0, n);
  const out = [];
  for (const k of keys) {
    const c = sides[k][Math.floor(rnd() * sides[k].length)];
    K.carve(c.x, c.y, d);
    out.push({ ...c, side: k });
  }
  return out;
}

/** はじめの場所から行けない床があれば、あいだの壁 1 マス（置き物でない壁）を戸にして、つなぐ */
function ensureConnected({ w, h, tiles, deco }, K, start, d) {
  const walk = (x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x] !== TILE.WALL;
  for (let pass = 0; pass < 80; pass++) {
    const dist = bfsDistances(w, h, walk, start.x, start.y);
    const seen = (x, y) => walk(x, y) && dist[y * w + x] >= 0;
    const lost = (x, y) => walk(x, y) && dist[y * w + x] < 0;
    let fixed = false;
    for (let y = 2; y < h - 2 && !fixed; y++) for (let x = 2; x < w - 2 && !fixed; x++) {
      const k = y * w + x;
      if (tiles[k] !== TILE.WALL || (deco[k] !== DECO.NONE && deco[k] !== DECO.BBOARD)) continue;
      if ((seen(x - 1, y) && lost(x + 1, y)) || (lost(x - 1, y) && seen(x + 1, y)) || (seen(x, y - 1) && lost(x, y + 1)) || (lost(x, y - 1) && seen(x, y + 1))) {
        K.carve(x, y, d);
        fixed = true;
      }
    }
    if (!fixed) return;
  }
}

/** 北の壁ぞい（部屋のいちばん北の行）に、戸棚の列を n 本まで（上が壁の所だけ。戸の前は空ける） */
function wallShelves(K, r, d, n, rnd, ri) {
  let made = 0;
  for (let k = 0; k < 30 && made < n; k++) {
    const len = ri(2, 3);
    const x0 = ri(r.x, Math.max(r.x, r.x + r.w - len));
    let ok = x0 + len <= r.x + r.w;
    for (let x = x0 - 1; x <= x0 + len && ok; x++) if (K.isFloor(x, r.y - 1)) ok = false;   // 戸のとなりには置かない
    if (ok && runH(K, x0, r.y, len, d)) made += 1;
  }
  return made;
}

/** 黒板：北の壁のまん中 3 マス（戸になっているマスは飛ばす） */
function blackboard(K, r) {
  for (let x = r.cx - 1; x <= r.cx + 1; x++) if (x > r.x - 1 && x < r.x + r.w && !K.isFloor(x, r.y - 1)) K.wall(x, r.y - 1, DECO.BBOARD);
}

/** 教室の中：黒板・教卓・生徒の机（1 つおき。戸の前の列は空ける） */
function furnishClass(K, r, rnd, density = 0.85) {
  blackboard(K, r);
  K.prop(r.cx, r.y, DECO.TDESK);
  for (let y = r.y + 2; y < r.y + r.h; y += 2) for (let x = r.x + 2; x <= r.x + r.w - 3; x += 2) if (rnd() < density) K.prop(x, y, DECO.SDESK);
}

/** 横に並ぶ部屋（x0〜x1・壁 1 マスで仕切る）。each(r) で中を作る。min〜max：部屋の幅 */
function rowOfRooms(K, ri, x0, x1, y0, depth, min, max, floor, each) {
  const out = [];
  let x = x0;
  while (x1 - x + 1 >= Math.min(min, 4)) {
    const rem = x1 - x + 1;
    let rw = ri(min, max);
    if (rem <= max + 2) rw = rem;
    else if (rem - rw - 1 < min) rw = Math.floor((rem - 1) / 2);
    const r = mk(x, y0, rw, depth);
    K.rect(r.x, r.y, r.w, r.h, floor);
    out.push(r);
    each?.(r);
    x += rw + 1;
  }
  return out;
}

// ---------------------------------------------------------------- 教室棟（中）
function buildClassWing(o) {
  const { w, h, tiles, deco, rnd, ri, T } = o;
  const K = kit(w, h, tiles, deco);
  const C = T.classWing ?? {};
  const rooms = [];
  const X0 = 3, X1 = w - 4;
  const cyA = 9 + ri(-1, 0);            // 北の廊下（幅 3）
  const cyB = h - 13 + ri(0, 1);        // 南の廊下
  K.rect(X0, cyA, X1 - X0 + 1, 3, DECO.HALLWAY);
  K.rect(X0, cyB, X1 - X0 + 1, 3, DECO.HALLWAY);
  // 南北の廊下（西・まん中・東）
  const mid = Math.floor(w / 2) + ri(-3, 3);
  const NS = [X0, mid - 1, X1 - 2];
  for (const x of NS) K.rect(x, cyA, 3, cyB - cyA + 3, DECO.HALLWAY);
  // まん中の帯：北の教室・中庭（3 行）・南の教室
  const m0 = cyA + 4, m1 = cyB - 2;
  const dA = Math.floor((m1 - m0 + 1 - 5) / 2);
  const courtY = m0 + dA + 1;
  const bY = courtY + 4;
  const dB = m1 - bY + 1;
  const segs = [{ x0: NS[0] + 4, x1: NS[1] - 2 }, { x0: NS[1] + 4, x1: NS[2] - 2 }];
  const RW = C.roomW ?? [8, 10];
  const door = (r, dy) => {
    const y = dy < 0 ? r.y - 1 : r.y + r.h;
    //   せまい教室（幅 8 未満）の北の戸は、西の端（まん中だと、黒板が切れて、教卓も置けなかった。2026-12-19）
    for (const x of r.w >= 8 ? [r.x + 1, r.x + r.w - 2] : [dy < 0 ? (r.w >= 6 ? r.x + 1 : r.x) : r.cx]) K.carve(x, y, DECO.HALLWAY);
  };
  const classes = [];
  classes.push(...rowOfRooms(K, ri, X0, X1, 2, cyA - 3, RW[0], RW[1], DECO.CLASSFLOOR, (r) => door(r, 1)));
  for (const s of segs) {
    classes.push(...rowOfRooms(K, ri, s.x0, s.x1, m0, dA, RW[0], RW[1], DECO.CLASSFLOOR, (r) => door(r, -1)));
    classes.push(...rowOfRooms(K, ri, s.x0, s.x1, bY, dB, RW[0], RW[1], DECO.CLASSFLOOR, (r) => door(r, 1)));
  }
  classes.push(...rowOfRooms(K, ri, X0, X1, cyB + 4, h - 3 - (cyB + 4) + 1, RW[0], RW[1], DECO.CLASSFLOOR, (r) => door(r, -1)));
  // 1 部屋は、学園祭のメイド喫茶（丸テーブル）
  const cafe = [...classes].sort((p, q) => q.w * q.h - p.w * p.h)[ri(0, 3)];   // 広い教室のどれか（丸テーブルが並ぶ広さ）
  for (const r of classes) {
    if (r === cafe) {
      r.kind = 'cafe';
      // 丸テーブルを、3 マスおきに（かならず並ぶ）。北の壁ぎわに、給仕のカウンター
      for (let y = r.y + 2; y <= r.y + r.h - 2; y += 2) for (let x = r.x + 1; x <= r.x + r.w - 2; x += 3) K.prop(x, y, DECO.CAFETBL);
      runH(K, r.cx - 1, r.y, 3, DECO.KCOUNTER);
    } else furnishClass(K, r, rnd, C.desks ?? 0.85);
  }
  rooms.push(...classes);
  // 中庭：砂利・花壇・ベンチ・桜
  for (const s of segs) {
    const cw = s.x1 - s.x0 + 1;
    K.rect(s.x0, courtY, cw, 3, DECO.GRAVEL);
    K.carve(s.x0 - 1, courtY + 1, DECO.HALLWAY);
    K.carve(s.x1 + 1, courtY + 1, DECO.HALLWAY);
    const court = mk(s.x0, courtY, cw, 3, { court: true });
    rooms.push(court);
    const cells = [];
    for (let x = s.x0 + 1; x < s.x1; x++) cells.push({ x, y: courtY }, { x, y: courtY + 2 });
    const beds = scatter(K, cells, DECO.FLOWERBED, ri(3, 5), 3, rnd);
    scatter(K, cells, DECO.BENCH, ri(1, 2), 4, rnd, beds);
    K.prop(court.cx + ri(-3, 3), courtY + 1, DECO.SAKURA);
  }
  // 廊下のロッカー（北の壁ぞい。廊下の交わる所・戸の前は空ける）
  for (const cy of [cyA, cyB]) {
    const want = ri(...(C.lockers ?? [3, 5]));
    for (let k = 0, made = 0; k < 60 && made < want; k++) {
      const len = ri(2, 3);
      const x0 = ri(X0 + 4, X1 - 4 - len);
      if (NS.some((nx) => x0 + len > nx - 1 && x0 < nx + 4)) continue;
      let ok = true;
      for (let x = x0 - 1; x <= x0 + len && ok; x++) if (K.isFloor(x, cy - 1) || K.decoAt(x, cy) !== DECO.HALLWAY) ok = false;
      if (ok && runH(K, x0, cy, len, DECO.LOCKER)) made += 1;
    }
  }
  const start = { x: X0 + 1, y: cyB + 1 };
  ensureConnected(o, K, start, DECO.HALLWAY);
  return { rooms, start, info: { cafe, zones: zonesOf(rooms) } };
}

/** 外まわりの廊下（幅 2）。内のりを返す */
function ring(K, w, h) {
  const X0 = 3, X1 = w - 4, Y0 = 3, Y1 = h - 4;
  K.rect(X0, Y0, X1 - X0 + 1, 2, DECO.HALLWAY);
  K.rect(X0, Y1 - 1, X1 - X0 + 1, 2, DECO.HALLWAY);
  K.rect(X0, Y0, 2, Y1 - Y0 + 1, DECO.HALLWAY);
  K.rect(X1 - 1, Y0, 2, Y1 - Y0 + 1, DECO.HALLWAY);
  return { X0, X1, Y0, Y1, ix0: X0 + 3, ix1: X1 - 3, iy0: Y0 + 3, iy1: Y1 - 3 };
}

/** 四角を、横に n つの部屋に分ける（壁 1 マスで仕切る） */
function splitX(ri, x0, x1, y0, y1, n) {
  const out = [];
  const tot = x1 - x0 + 1 - (n - 1);
  let x = x0;
  for (let i = 0; i < n; i++) {
    const rw = i === n - 1 ? x1 - x + 1 : Math.max(3, Math.floor(tot / n) + ri(-1, 1));
    out.push(mk(x, y0, rw, y1 - y0 + 1));
    x += rw + 1;
  }
  return out;
}

// ---------------------------------------------------------------- 保健室と理科室（中）
function buildClinicLab(o) {
  const { w, h, tiles, deco, rnd, ri } = o;
  const K = kit(w, h, tiles, deco);
  const R = ring(K, w, h);
  const my = Math.floor(h / 2) + ri(-1, 1);
  K.rect(R.X0, my - 1, R.X1 - R.X0 + 1, 3, DECO.HALLWAY);
  const vx = Math.floor(w / 2) + ri(-4, 4);
  K.rect(vx, R.Y0, 2, R.Y1 - R.Y0 + 1, DECO.HALLWAY);
  const ward = mk(R.ix0, R.iy0, vx - 2 - R.ix0 + 1, my - 3 - R.iy0 + 1, { kind: 'ward' });
  const [store, rest] = splitX(ri, vx + 3, R.ix1, R.iy0, my - 3, 2);
  const lab = mk(R.ix0, my + 3, vx - 2 - R.ix0 + 1, R.iy1 - (my + 3) + 1, { kind: 'lab' });
  const [prep, potion] = splitX(ri, vx + 3, R.ix1, my + 3, R.iy1, 2);
  Object.assign(store, { kind: 'store' }); Object.assign(rest, { kind: 'rest' }); Object.assign(prep, { kind: 'prep' }); Object.assign(potion, { kind: 'potion' });
  const rooms = [ward, store, rest, lab, prep, potion];
  for (const r of rooms) K.rect(r.x, r.y, r.w, r.h, r.kind === 'potion' ? DECO.CLASSFLOOR : DECO.TILEF);
  for (const r of rooms) openDoors(K, r, 2, DECO.HALLWAY, rnd, [r.y < my ? 's' : 'n']);
  // 保健室：ベッドの列（4 行ごと）・診察の机・薬品棚
  wallShelves(K, ward, DECO.LOCKER, 3, rnd, ri);
  for (let by = ward.y + 2; by <= ward.y + ward.h - 2; by += 4) for (let x = ward.x + 1; x <= ward.x + ward.w - 2; x += 2) if (rnd() < 0.8) K.prop(x, by, DECO.SICKBED);
  runH(K, ward.x + ward.w - 4, ward.y + ward.h - 1, 2, DECO.TDESK);
  // 休養室：ベッドがいくつか・長椅子
  for (let x = rest.x + 1; x <= rest.x + rest.w - 2; x += 2) if (rnd() < 0.85) K.prop(x, rest.y + 1, DECO.SICKBED);
  runH(K, rest.cx - 1, rest.y + rest.h - 2, 2, DECO.BENCH);
  // 薬品庫・準備室：戸棚
  for (const r of [store, prep]) {
    wallShelves(K, r, DECO.LOCKER, 3, rnd, ri);
    for (let y = r.y + 3; y <= r.y + r.h - 2; y += 3) runH(K, r.x + 1, y, Math.max(2, r.w - 4), DECO.LOCKER);
  }
  // 理科室：黒板・実験台（3 マスの台を、列に）・戸棚
  blackboard(K, lab);
  for (let by = lab.y + 2; by <= lab.y + lab.h - 2; by += 3) for (let x = lab.x + 2; x + 2 <= lab.x + lab.w - 3; x += 5) runH(K, x, by, 3, DECO.TDESK);
  // 魔法薬学の教室：教室の作り＋戸棚
  furnishClass(K, potion, rnd, 0.8);
  const start = { x: R.X0, y: R.Y1 };
  ensureConnected(o, K, start, DECO.HALLWAY);
  return { rooms, start, info: { zones: zonesOf(rooms) } };
}

// ---------------------------------------------------------------- 体育館とグラウンド（外）
function buildGymField(o) {
  const { w, h, tiles, deco, rnd, ri } = o;
  const K = kit(w, h, tiles, deco);
  const rooms = [];
  // 1. グラウンド（北）：土・トラック・内がわの芝
  const gy0 = 3, gy1 = Math.floor(h * 0.44);
  K.rect(3, gy0, w - 6, gy1 - gy0 + 1, DECO.GROUND);
  const tcx = Math.floor(w / 2) + ri(-2, 2), tcy = Math.floor((gy0 + gy1) / 2);
  const trx = Math.floor(w * 0.34), tryy = Math.floor((gy1 - gy0) / 2) - 1;
  K.ellipse(tcx, tcy, trx, tryy, (x, y) => { if (K.isFloor(x, y)) K.carve(x, y, DECO.TRACK); });
  K.ellipse(tcx, tcy, trx - 3, tryy - 2, (x, y) => { if (K.isFloor(x, y)) K.carve(x, y, DECO.MOSS); });
  rooms.push(mk(3, gy0, w - 6, gy1 - gy0 + 1, { ground: true }));
  // 2. 渡り廊下（東西）・西の道・体育館の裏の道
  const wy = gy1 + 1;
  K.rect(3, wy, w - 6, 2, DECO.PAVE);
  K.rect(3, wy, 2, h - 3 - wy, DECO.PAVE);
  // 3. 体育館：板の床・西のはしに舞台
  const gx0 = 6, gw = ri(30, 34), gyy = wy + 3, gh = Math.min(ri(12, 14), h - 7 - gyy);
  K.rect(gx0, gyy, gw, gh, DECO.GYMFLOOR);
  K.rect(gx0, gyy, 4, gh, DECO.EBUTAI);
  const gym = mk(gx0, gyy, gw, gh, { gym: true });
  rooms.push(gym);
  for (const x of [gx0 + 8, gx0 + Math.floor(gw / 2), gx0 + gw - 5]) { K.carve(x, gyy - 1, DECO.PAVE); K.carve(x + 1, gyy - 1, DECO.PAVE); }
  K.carve(gx0 - 1, gym.cy, DECO.PAVE);   // 舞台の袖の戸（西の道へ）
  // 4. 体育館と部室棟のあいだの道
  const laneX = gx0 + gw + 1;
  K.rect(laneX, wy, 2, h - 3 - wy, DECO.PAVE);
  K.carve(gx0 + gw, gym.cy, DECO.PAVE);
  K.rect(3, h - 5, laneX + 2 - 3, 2, DECO.PAVE);
  // 5. 部室棟（東）：2 部屋ずつ、3 段。1 つは体育倉庫
  const cx0 = laneX + 3, cx1 = w - 4;
  const clubs = [];
  for (let y = wy + 3; y + 3 <= h - 4; y += 5) {
    const mx = Math.floor((cx0 + cx1) / 2) + ri(-1, 1);
    const a = mk(cx0, y, mx - cx0, 4, { club: true });
    const b = mk(mx + 1, y, cx1 - mx, 4, { club: true });
    for (const r of [a, b]) K.rect(r.x, r.y, r.w, r.h, DECO.CLASSFLOOR);
    K.carve(cx0 - 1, y + 1, DECO.PAVE);
    K.carve(mx, y + 2, DECO.CLASSFLOOR);
    clubs.push(a, b);
  }
  const storage = clubs[ri(0, clubs.length - 1)];
  for (const r of clubs) {
    if (r === storage) {
      r.kind = 'storage';
      const cells = [];
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) cells.push({ x, y });
      scatter(K, cells, DECO.VAULT, ri(3, 5), 2, rnd);
    } else {
      wallShelves(K, r, DECO.LOCKER, 2, rnd, ri);
      runH(K, r.cx - 1, r.y + r.h - 1, 2, DECO.BENCH);
    }
  }
  rooms.push(...clubs);
  // 6. 置き物：観客席のベンチ（グラウンドの北）・桜（四すみ）・花壇・体育館の跳び箱と長椅子
  const north = [];
  for (let x = 5; x < w - 5; x++) north.push({ x, y: gy0 });
  scatter(K, north, DECO.BENCH, ri(8, 12), 2, rnd);
  for (const [x, y] of [[5, gy0 + 2], [w - 6, gy0 + 2], [5, gy1 - 1], [w - 6, gy1 - 1]]) K.prop(x, y, DECO.SAKURA);
  const south = [];
  for (let x = 8; x < w - 8; x++) if (K.decoAt(x, gy1) === DECO.GROUND) south.push({ x, y: gy1 });
  scatter(K, south, DECO.FLOWERBED, ri(5, 8), 3, rnd);
  const hall = [];
  for (let y = gyy + 2; y < gyy + gh - 2; y++) for (let x = gx0 + 6; x < gx0 + gw - 2; x++) hall.push({ x, y });
  scatter(K, hall, DECO.VAULT, ri(4, 6), 5, rnd);
  for (let x = gx0 + 6; x + 3 < gx0 + gw - 1; x += 7) runH(K, x, gyy + gh - 1, 3, DECO.BENCH);
  const start = { x: 3, y: wy };
  ensureConnected(o, K, start, DECO.PAVE);
  return { rooms, start, info: { gym: { x: gym.x, y: gym.y, w: gym.w, h: gym.h }, track: { x: tcx, y: tcy, rx: trx, ry: tryy }, zones: zonesOf(rooms) } };
}

// ---------------------------------------------------------------- プールと臨海の浜（外）
function buildPoolBeach(o) {
  const { w, h, tiles, deco, rnd, ri, T } = o;
  const K = kit(w, h, tiles, deco);
  const P = T.poolBeach ?? {};
  const rooms = [];
  // 1. 海（壁・見える）と砂浜
  const seaY = Math.round(h * (P.sea ?? 0.2));
  const ph = rnd() * 6;
  const shore = [];
  for (let x = 0; x < w; x++) shore[x] = seaY + Math.round(1.4 * Math.sin(x * 0.21 + ph) + 0.7 * Math.sin(x * 0.57 + ph * 2));
  for (let x = 0; x < w; x++) for (let y = 0; y < shore[x]; y++) { tiles[y * w + x] = TILE.WALL; deco[y * w + x] = DECO.LAKE; }   // 地図のふちまで海（2026-12-31：前は、ふちの 1 マスが建物になり、海の向こうに 2 階建ての壁が立って、水平線を隠していた）
  const beach = ri(6, 7);
  const walkY = seaY + beach + 1;
  for (let x = 2; x < w - 2; x++) for (let y = shore[x]; y < walkY; y++) K.carve(x, y, DECO.SAND);
  K.rect(2, walkY, w - 4, 2, DECO.PAVE);
  rooms.push(mk(2, seaY - 2, w - 4, walkY - seaY + 2, { beach: true }));
  // 桟橋（海へのびる板の道）
  const piers = [];
  for (const x of [ri(9, 18), w - ri(11, 20)]) {
    const len = ri(3, Math.max(3, seaY - 4));
    const top = shore[x] - len;
    for (let y = top; y <= shore[x]; y++) for (let i = 0; i < 2; i++) K.carve(x + i, y, DECO.BRIDGE);
    piers.push({ x, y: top });
  }
  // 2. プール（南）：プールサイドに、25m プールと小さいプール。西に更衣室
  const by0 = walkY + 3, by1 = h - 5;
  const lx0 = 4, lx1 = 11;
  const px0 = lx1 + 2, px1 = w - 5;
  K.rect(px0, by0, px1 - px0 + 1, by1 - by0 + 1, DECO.POOLDECK);
  const hall = mk(px0, by0, px1 - px0 + 1, by1 - by0 + 1, { pool: true });
  rooms.push(hall);
  for (const x of [px0 + 6, hall.cx, px1 - 7]) { K.carve(x, by0 - 1, DECO.PAVE); K.carve(x + 1, by0 - 1, DECO.PAVE); }
  const pools = [];
  const dig = (x0, y0, pw, phh) => {
    if (K.tryEdit((set) => { for (let y = y0; y < y0 + phh; y++) for (let x = x0; x < x0 + pw; x++) { if (!K.isFloor(x, y)) return false; set(x, y, TILE.WALL, DECO.POOLW); } return true; })) pools.push({ x: x0, y: y0, w: pw, h: phh });
  };
  const mw = ri(24, 28), mh = ri(6, 7);
  dig(px0 + 4 + ri(0, 3), by0 + 3, mw, mh);
  const sw = ri(8, 10), sh = ri(4, 5);
  dig(px1 - 3 - sw - ri(0, 6), by1 - 2 - sh, sw, sh);
  dig(px0 + 3 + ri(0, 4), by1 - 2 - sh, ri(6, 8), sh);
  // 更衣室（2 部屋）：ロッカーと長椅子
  const la = mk(lx0, by0, lx1 - lx0 + 1, 7, { kind: 'locker' });
  const lb = mk(lx0, by0 + 8, lx1 - lx0 + 1, Math.min(7, by1 - (by0 + 8) + 1), { kind: 'locker' });
  // 戸は、置き物より先に開ける（あとから開けると、戸のマスが置き物に囲まれて、どこにもつながらなくなる）
  for (const r of [la, lb]) { K.rect(r.x, r.y, r.w, r.h, DECO.TILEF); K.carve(lx1 + 1, r.cy, DECO.TILEF); }
  K.carve(la.x + 1, by0 - 1, DECO.PAVE);
  K.carve(la.x + 1, la.y + la.h, DECO.TILEF);
  for (const r of [la, lb]) {
    wallShelves(K, r, DECO.LOCKER, 2, rnd, ri);
    runH(K, r.x + 3, r.y + 3, r.w - 5, DECO.LOCKER);
    runH(K, r.x + r.w - 3, r.y + r.h - 1, 2, DECO.BENCH);
  }
  rooms.push(la, lb);
  // 3. 置き物：浜の日傘と岩・プールサイドの長椅子と日傘
  const sandCells = [];
  for (let x = 3; x < w - 3; x++) for (let y = shore[x] + 1; y < walkY - 1; y++) if (K.decoAt(x, y) === DECO.SAND && !piers.some((p) => Math.abs(p.x - x) <= 2)) sandCells.push({ x, y });
  const para = scatter(K, sandCells, DECO.PARASOL, ri(...(P.parasols ?? [5, 8])), 5, rnd);
  scatter(K, sandCells, DECO.ROCK, ri(3, 5), 4, rnd, para);
  for (let x = px0 + 2; x + 3 < px1 - 1; x += 8) { let ok = true; for (let i = -1; i <= 3; i++) if (K.isFloor(x + i, by0 - 1)) ok = false; if (ok) runH(K, x, by0, 3, DECO.BENCH); }
  const deck = [];
  for (let y = by0 + 1; y < by1; y++) for (let x = px0 + 1; x < px1; x++) if (K.decoAt(x, y) === DECO.POOLDECK && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => K.decoAt(x + dx, y + dy) === DECO.POOLW)) deck.push({ x, y });
  scatter(K, deck, DECO.PARASOL, ri(3, 4), 7, rnd);
  const start = { x: 3, y: walkY };
  ensureConnected(o, K, start, DECO.PAVE);
  return { rooms, start, info: { pools, piers, shore: seaY, zones: zonesOf(rooms) } };
}

// ---------------------------------------------------------------- 購買と調理室（中）
function buildCanteen(o) {
  const { w, h, tiles, deco, rnd, ri } = o;
  const K = kit(w, h, tiles, deco);
  const R = ring(K, w, h);
  const my = Math.floor(h * 0.6) + ri(-1, 1);
  K.rect(R.X0, my - 1, R.X1 - R.X0 + 1, 3, DECO.HALLWAY);
  const vx = Math.floor(w * 0.6) + ri(-2, 2);
  K.rect(vx, R.Y0, 2, R.Y1 - R.Y0 + 1, DECO.HALLWAY);
  const hall = mk(R.ix0, R.iy0, vx - 2 - R.ix0 + 1, my - 3 - R.iy0 + 1, { kind: 'dining' });
  const shop = mk(vx + 3, R.iy0, R.ix1 - (vx + 3) + 1, my - 3 - R.iy0 + 1, { kind: 'shop' });
  const kitchen = mk(R.ix0, my + 3, vx - 2 - R.ix0 + 1, R.iy1 - (my + 3) + 1, { kind: 'kitchen' });
  const [home, pantry] = splitX(ri, vx + 3, R.ix1, my + 3, R.iy1, 2);
  Object.assign(home, { kind: 'homeEc' }); Object.assign(pantry, { kind: 'pantry' });
  const rooms = [hall, shop, kitchen, home, pantry];
  for (const r of rooms) K.rect(r.x, r.y, r.w, r.h, DECO.TILEF);
  for (const r of rooms) openDoors(K, r, r === hall ? 3 : 2, DECO.HALLWAY, rnd, [r.y < my ? 's' : 'n']);
  // 食堂：長い机の列（4〜5 マスの机を、3 行ごとに）
  for (let y = hall.y + 2; y <= hall.y + hall.h - 2; y += 3) for (let x = hall.x + 2; x + 4 <= hall.x + hall.w - 2; x += 7) runH(K, x, y, ri(4, 5), DECO.TDESK);
  // 購買：カウンター（まん中を横切る。はしを 2 マス空ける）と、奥の商品棚
  const cy = shop.y + Math.floor(shop.h * 0.55);
  const gapW = rnd() < 0.5;
  runH(K, gapW ? shop.x + 2 : shop.x, cy, shop.w - 2, DECO.KCOUNTER);
  wallShelves(K, shop, DECO.LOCKER, 3, rnd, ri);
  for (let x = shop.x + 2; x <= shop.x + shop.w - 3; x += 4) runV(K, x, shop.y + 2, Math.max(2, cy - shop.y - 4), DECO.LOCKER);
  // 調理室：調理台（3 マスの台を、列に）・冷蔵庫と棚
  wallShelves(K, kitchen, DECO.LOCKER, 4, rnd, ri);
  for (let y = kitchen.y + 2; y <= kitchen.y + kitchen.h - 2; y += 3) for (let x = kitchen.x + 2; x + 2 <= kitchen.x + kitchen.w - 3; x += 5) runH(K, x, y, 3, DECO.TDESK);
  // 家庭科室：黒板と、机。倉庫：棚
  furnishClass(K, home, rnd, 0.8);
  wallShelves(K, pantry, DECO.LOCKER, 2, rnd, ri);
  for (let y = pantry.y + 3; y <= pantry.y + pantry.h - 2; y += 3) runH(K, pantry.x + 1, y, Math.max(2, pantry.w - 3), DECO.LOCKER);
  const start = { x: R.X0, y: R.Y1 };
  ensureConnected(o, K, start, DECO.HALLWAY);
  return { rooms, start, info: { zones: zonesOf(rooms) } };
}

// ---------------------------------------------------------------- 図書室と音楽室（中）
function buildBookMusic(o) {
  const { w, h, tiles, deco, rnd, ri } = o;
  const K = kit(w, h, tiles, deco);
  const R = ring(K, w, h);
  const vx = Math.floor(w * 0.6) + ri(-2, 2);
  K.rect(vx, R.Y0, 2, R.Y1 - R.Y0 + 1, DECO.HALLWAY);
  const my = Math.floor(h * 0.52) + ri(-1, 1);
  K.rect(vx, my, R.X1 - vx + 1, 2, DECO.HALLWAY);
  const lib = mk(R.ix0, R.iy0, vx - 2 - R.ix0 + 1, R.iy1 - R.iy0 + 1, { kind: 'library' });
  const music = mk(vx + 3, R.iy0, R.ix1 - (vx + 3) + 1, my - 2 - R.iy0 + 1, { kind: 'music' });
  const studio = mk(vx + 3, my + 3, R.ix1 - (vx + 3) + 1, R.iy1 - (my + 3) + 1, { kind: 'studio' });
  K.rect(lib.x, lib.y, lib.w, lib.h, DECO.REDCARPET);
  K.rect(music.x, music.y, music.w, music.h, DECO.CLASSFLOOR);
  K.rect(studio.x, studio.y, studio.w, studio.h, DECO.GYMFLOOR);
  openDoors(K, lib, 4, DECO.HALLWAY, rnd);
  openDoors(K, music, 2, DECO.HALLWAY, rnd, ['s']);
  openDoors(K, studio, 2, DECO.HALLWAY, rnd, ['n']);
  // 図書室：本棚の列（東西にのびる棚。3 行ごと。南北の通路 2 本で切る）。まん中は、読書の広場（机）
  const xA = lib.x + Math.floor(lib.w / 3), xB = lib.x + Math.floor((lib.w * 2) / 3);
  const rd = { y0: lib.cy - 3, y1: lib.cy + 4 };
  const spans = [[lib.x + 1, xA - 1], [xA + 2, xB - 1], [xB + 2, lib.x + lib.w - 2]];
  for (let y = lib.y + 1; y <= lib.y + lib.h - 2; y += 3) {
    spans.forEach(([a, b], i) => {
      if (i === 1 && y >= rd.y0 && y <= rd.y1) return;
      if (b - a + 1 >= 2 && rnd() < 0.92) runH(K, a, y, b - a + 1, DECO.BOOKCASE);
    });
  }
  //   机の列のあいだは 2 行（部屋のまん中に、捧げの泉・部位の祭壇が置かれる。1 行だと、机と置き物にはさまれた、入れない床ができた）
  for (const y of [lib.cy - 1, lib.cy + 2]) runH(K, xA + 3, y, Math.max(2, xB - xA - 5), DECO.TDESK);
  runH(K, xA + 3, rd.y0, 3, DECO.KCOUNTER);   // 貸し出しのカウンター
  // 音楽室：北に舞台とグランドピアノ。長椅子の列（まん中に通路）
  K.rect(music.x, music.y, music.w, 3, DECO.EBUTAI);
  //   グランドピアノは 2×2（奥の壁ぎわ。鍵盤は南）。北の壁に戸がある所はさける。置けなければ 1 マス
  {
    const py0 = music.y;
    const free = (x) => x >= music.x && x + 1 < music.x + music.w && !K.isFloor(x, py0 - 1) && !K.isFloor(x + 1, py0 - 1);
    const ok = [music.cx - 3, music.cx + 2, music.x + 1, music.x + music.w - 3].filter(free)
      .some((px0) => K.tryEdit((set) => { for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) set(px0 + dx, py0 + dy, TILE.WALL, DECO.GPIANO); }));
    if (!ok) K.prop(music.cx - 2, music.y + 1, DECO.GPIANO);
  }
  for (let y = music.y + 5; y <= music.y + music.h - 2; y += 2) {
    runH(K, music.x + 1, y, music.cx - 1 - (music.x + 1), DECO.BENCH);
    runH(K, music.cx + 1, y, music.x + music.w - 2 - music.cx, DECO.BENCH);
  }
  // 練習室：板の床・小さな舞台・壁ぎわの長椅子
  K.rect(studio.x, studio.y, studio.w, 2, DECO.EBUTAI);
  runV(K, studio.x, studio.y + 4, 3, DECO.BENCH);
  runV(K, studio.x + studio.w - 1, studio.y + 4, 3, DECO.BENCH);
  const start = { x: R.X0, y: R.Y1 };
  ensureConnected(o, K, start, DECO.HALLWAY);
  return { rooms: [lib, music, studio], start, info: { zones: zonesOf([lib, music, studio]) } };
}

// ---------------------------------------------------------------- 寮と裏庭の社（外）
function buildDormShrine(o) {
  const { w, h, tiles, deco, rnd, ri } = o;
  const K = kit(w, h, tiles, deco);
  const rooms = [];
  const cx = Math.floor(w / 2) + ri(-3, 3);
  // 1. 裏庭（北）：芝・社のまわりの砂利・社・石畳の参道
  const yardY1 = h - 20;   // 寮のぶん（道 2・北の部屋 4・廊下 2・南の部屋 5 と、仕切り）を南にとる
  K.rect(3, 3, w - 6, yardY1 - 2, DECO.MOSS);
  K.rect(cx - 5, 3, 12, 5, DECO.GRAVEL);
  for (let y = 4; y <= 5; y++) for (let x = cx - 1; x <= cx + 2; x++) K.wall(x, y, DECO.YASHIRO);
  K.rect(cx - 2, 6, 6, 2, DECO.PAVE);
  K.rect(cx, 8, 2, yardY1 - 7, DECO.PAVE);
  const yard = mk(3, 3, w - 6, yardY1 - 2, { yard: true });
  rooms.push(yard);
  const toriiY = yardY1 - 2;
  K.prop(cx - 1, toriiY, DECO.TORIIP);
  K.prop(cx + 2, toriiY, DECO.TORIIP);
  const lan = [];
  for (let y = 9; y < toriiY - 1; y += 3) for (const x of [cx - 2, cx + 3]) if (K.prop(x, y, DECO.LANTERN)) lan.push({ x, y });
  // 池（見える）
  const pcx = Math.max(9, Math.min(w - 10, cx + (rnd() < 0.5 ? -1 : 1) * ri(13, 18)));
  const pcy = ri(9, yardY1 - 5);
  const pond = [];
  K.ellipse(pcx, pcy, ri(4, 5), ri(2, 3), (x, y) => { if (K.decoAt(x, y) === DECO.MOSS) pond.push({ x, y }); });
  K.tryEdit((set) => { for (const c of pond) set(c.x, c.y, TILE.WALL, DECO.LAKE); });
  // 桜・岩・花壇
  const moss = [];
  for (let y = 4; y < yardY1; y++) for (let x = 4; x < w - 4; x++) if (K.decoAt(x, y) === DECO.MOSS && K.isFloor(x, y)) moss.push({ x, y });
  //   鳥居の柱のそばには置かない（桜の枝が、鳥居にかぶさっていた。2026-12-19）
  const keep = [...lan, { x: cx - 1, y: toriiY }, { x: cx + 2, y: toriiY }];
  const trees = scatter(K, moss, DECO.SAKURA, ri(8, 11), 4, rnd, keep);
  const rocks = scatter(K, moss, DECO.ROCK, ri(3, 5), 4, rnd, [...keep, ...trees]);
  scatter(K, moss, DECO.FLOWERBED, ri(6, 9), 2, rnd, [...keep, ...trees, ...rocks]);
  // 2. 寮の前の道
  const py = yardY1 + 1;
  K.rect(3, py, w - 6, 2, DECO.PAVE);
  // 3. 寮：まん中の廊下（幅 2）・玄関の廊下 3 本・両がわに小さな部屋
  const nY = py + 3, corY = py + 8, sY = py + 11;
  K.rect(4, corY, w - 8, 2, DECO.HALLWAY);
  const E = [8 + ri(0, 3), cx, w - 11 - ri(0, 3)];
  for (const e of E) K.rect(e, py + 2, 2, 6, DECO.HALLWAY);
  const dorms = [];
  const bounds = [[4, E[0] - 2], [E[0] + 3, E[1] - 2], [E[1] + 3, E[2] - 2], [E[2] + 3, w - 5]];
  for (const [a, b] of bounds) if (b - a + 1 >= 3) dorms.push(...rowOfRooms(K, ri, a, b, nY, 4, 4, 5, DECO.CLASSFLOOR, (r) => K.carve(r.cx, nY + 4, DECO.HALLWAY)));
  dorms.push(...rowOfRooms(K, ri, 4, w - 5, sY, Math.min(5, h - 3 - sY), 4, 6, DECO.CLASSFLOOR, (r) => K.carve(r.cx, sY - 1, DECO.HALLWAY)));
  for (const r of dorms) {
    r.dorm = true;
    K.carve(r.x, r.y, DECO.BED);
    if (r.w >= 5 && rnd() < 0.5) K.carve(r.x + r.w - 1, r.y, DECO.BED);
    if (r.w >= 3) K.prop(r.x + r.w - 1, r.y + r.h - 1, DECO.SDESK);
  }
  rooms.push(...dorms);
  const start = { x: 3, y: py };
  ensureConnected(o, K, start, DECO.HALLWAY);
  return { rooms, start, info: { shrine: { x: cx, y: 6 }, pond: { x: pcx, y: pcy }, torii: { x: cx - 1, y: toriiY, w: 4 } } };
}

// ---------------------------------------------------------------- 生徒会室（最後の階・中）
function buildCouncilRoom(o) {
  const { w, h, tiles, deco, rnd, ri } = o;
  const K = kit(w, h, tiles, deco);
  const cx = Math.floor(w / 2);
  // 1. 生徒会室（北）：板の床・まん中に赤い絨毯・大きな机
  const rw = 25, rh = 12, rx0 = cx - 12, ry0 = 4;
  K.rect(rx0, ry0, rw, rh, DECO.CLASSFLOOR);
  K.rect(cx - 2, ry0, 5, rh, DECO.REDCARPET);
  const council = mk(rx0, ry0, rw, rh, { council: true, noFixture: true });   // noFixture：行商ちゃん・捧げの泉・口づけの像・祭壇・罠を置かない（exploration.js。会長の正面がふさがっていた。2026-12-19）
  const bossSpot = { x: cx, y: ry0 + 5 };
  const stairs = { x: cx, y: ry0 + 1 };   // 出口：机の奥（ボスの後ろ）
  // 2. 赤い絨毯の廊下（幅 3）・南の玄関ホール・左右の裏の廊下（生徒会室の横の戸へ）
  const hy = h - 8;
  K.rect(cx - 1, ry0 + rh, 3, hy - (ry0 + rh), DECO.REDCARPET);
  K.rect(cx - 19, hy, 39, 5, DECO.HALLWAY);
  K.rect(cx - 1, hy, 3, 5, DECO.REDCARPET);
  const lobby = mk(cx - 19, hy, 39, 5, { lobby: true });
  const ly = ry0 + rh - 4;
  for (const s of [-1, 1]) {
    const sx = s < 0 ? cx - 19 : cx + 18;
    K.rect(sx, ly, 2, hy - ly, DECO.HALLWAY);
    K.rect(s < 0 ? sx : rx0 + rw, ly, s < 0 ? rx0 - sx : sx + 2 - (rx0 + rw), 2, DECO.HALLWAY);
  }
  // 3. 廊下の左右の部屋（2 段）：資料室・応接室・役員室・備品庫。戸は、絨毯の廊下と、裏の廊下へ
  const rooms = [council, lobby];
  const kinds = shuffle(['archive', 'guest', 'staff', 'supply'], rnd);
  let k = 0;
  for (let y = ry0 + rh + 2; y + 6 <= hy - 1; y += 7) {
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? cx - 16 : cx + 3;
      const r = mk(x0, y, 14, 6, { kind: kinds[k++ % kinds.length] });
      K.rect(r.x, r.y, r.w, r.h, DECO.CLASSFLOOR);
      K.carve(s < 0 ? cx - 2 : cx + 2, r.y + 2, DECO.REDCARPET);
      K.carve(s < 0 ? cx - 17 : cx + 17, r.y + 3, DECO.HALLWAY);
      rooms.push(r);
    }
  }
  // 4. 置き物（戸を開けてから）：生徒会室の机・本棚・応接の長椅子と机・鉢植え
  for (let x = cx - 2; x <= cx + 2; x++) K.wall(x, ry0 + 3, DECO.PRESDESK);
  runH(K, rx0, ry0, 8, DECO.BOOKCASE);
  runH(K, rx0 + rw - 8, ry0, 8, DECO.BOOKCASE);
  for (const sx of [rx0 + 3, rx0 + rw - 6]) {
    runH(K, sx, ry0 + 4, 3, DECO.SOFA);
    runH(K, sx, ry0 + 5, 3, DECO.TDESK);
    runH(K, sx, ry0 + 6, 3, DECO.SOFA);
  }
  for (const [x, y] of [[rx0, ry0 + rh - 1], [rx0 + rw - 1, ry0 + rh - 1], [cx - 4, ry0 + rh - 1], [cx + 4, ry0 + rh - 1]]) K.prop(x, y, DECO.FLOWERBED);
  for (const x of [cx - 16, cx - 6, cx + 6, cx + 16]) K.prop(x, hy + 4, DECO.FLOWERBED);
  for (const x of [cx - 12, cx + 10]) runH(K, x, hy + 4, 3, DECO.BENCH);
  for (const r of rooms) {
    if (r.kind === 'archive') { wallShelves(K, r, DECO.BOOKCASE, 3, rnd, ri); runH(K, r.x + 2, r.y + 3, r.w - 4, DECO.BOOKCASE); }
    else if (r.kind === 'guest') { runH(K, r.cx - 2, r.y + 1, 4, DECO.SOFA); runH(K, r.cx - 2, r.y + 2, 4, DECO.TDESK); runH(K, r.cx - 2, r.y + 3, 4, DECO.SOFA); K.prop(r.x, r.y, DECO.FLOWERBED); K.prop(r.x + r.w - 1, r.y, DECO.FLOWERBED); }
    else if (r.kind === 'staff') { wallShelves(K, r, DECO.LOCKER, 2, rnd, ri); for (const y of [r.y + 2, r.y + 4]) for (let x = r.x + 2; x <= r.x + r.w - 3; x += 2) if (rnd() < 0.8) K.prop(x, y, DECO.SDESK); }
    else if (r.kind === 'supply') { wallShelves(K, r, DECO.LOCKER, 3, rnd, ri); runH(K, r.x + 2, r.y + 3, r.w - 4, DECO.LOCKER); }
  }
  const start = { x: cx, y: h - 5 };
  ensureConnected(o, K, start, DECO.HALLWAY);
  return { rooms, start, info: { bossSpot, stairs, zones: zonesOf(rooms) } };
}

// （generate.js と、たがいに読みこむので、DECO を使う表は、はじめて使うときに作る）
let movable = null;
let doorClear = null;
/** どけられる置き物（机・長椅子・ベッド・跳び箱・丸テーブル） */
const academyMovable = () => (movable ??= new Set([DECO.SDESK, DECO.TDESK, DECO.CAFETBL, DECO.BENCH, DECO.VAULT, DECO.SICKBED, DECO.BED]));
// 戸の前からどける置き物（上に、カウンター・戸棚・長椅子・花壇も）。水・木・社・鳥居・ピアノ・会長の机は、動かさない
const doorClearSet = () => (doorClear ??= new Set([...academyMovable(), DECO.KCOUNTER, DECO.LOCKER, DECO.BOOKCASE, DECO.SOFA, DECO.FLOWERBED]));

/**
 * 戸のすぐ内がわの置き物をどける（2026-12-19）。
 *   戸＝校舎の壁（置き物の無い壁・黒板）にはさまれた床 1 マス。片がわが床で、もう片がわが置き物だと、入れない戸になっていた
 *   （部屋に戸が 2 つあると、つながりの確かめ tryEdit を通ってしまう。保健室・購買・図書室の区画で、2〜3 割のマップに出ていた）
 *   どけた所の床は、となりの床（戸のほかの）と同じ。戻り値：どけた数
 */
export function clearDoorways({ w, h, tiles, deco }) {
  const T = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? TILE.WALL : tiles[y * w + x]);
  const D = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? DECO.NONE : deco[y * w + x]);
  const solid = (x, y) => T(x, y) === TILE.WALL && (D(x, y) === DECO.NONE || D(x, y) === DECO.BBOARD);
  const CL = doorClearSet();
  const furn = (x, y) => T(x, y) === TILE.WALL && CL.has(D(x, y));
  const floor = (x, y) => T(x, y) !== TILE.WALL;
  let n = 0;
  const open = (x, y, dx, dy) => {   // 戸 (x, y) から (dx, dy) の向きへ、床に出るまで（3 マスまで）
    for (let i = 1; i <= 3 && furn(x + dx * i, y + dy * i); i++) {
      const fx = x + dx * i, fy = y + dy * i;
      const side = [[fx + dx, fy + dy], [fx - dy, fy + dx], [fx + dy, fy - dx]].find(([ax, ay]) => floor(ax, ay));
      tiles[fy * w + fx] = TILE.FLOOR;
      deco[fy * w + fx] = side ? D(side[0], side[1]) : D(x, y);
      n += 1;
      if (side) break;
    }
  };
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (!floor(x, y)) continue;
    if (solid(x - 1, y) && solid(x + 1, y)) {
      if (floor(x, y - 1) && furn(x, y + 1)) open(x, y, 0, 1);
      if (floor(x, y + 1) && furn(x, y - 1)) open(x, y, 0, -1);
    }
    if (solid(x, y - 1) && solid(x, y + 1)) {
      if (floor(x - 1, y) && furn(x + 1, y)) open(x, y, 1, 0);
      if (floor(x + 1, y) && furn(x - 1, y)) open(x, y, -1, 0);
    }
  }
  return n;
}
/** 区画を作ってから：戸の前をあける → はじめの場所を、いちばん近い床へ */
const wrap = (fn) => wrapStart((o) => { const out = fn(o); clearDoorways(o); return out; });

export const ACADEMY_BUILDERS = {
  classWing: wrap(buildClassWing), clinicLab: wrap(buildClinicLab), gymField: wrap(buildGymField), poolBeach: wrap(buildPoolBeach),
  canteen: wrap(buildCanteen), bookMusic: wrap(buildBookMusic), dormShrine: wrap(buildDormShrine), councilRoom: wrap(buildCouncilRoom)
};
/** サキュバス学園の区画（地形の名前） */
export const ACADEMY_TERRAINS = new Set(Object.keys(ACADEMY_BUILDERS));
/** 中の区画（天井の下） */
export const ACADEMY_INDOOR = new Set(['classWing', 'clinicLab', 'canteen', 'bookMusic', 'councilRoom']);
