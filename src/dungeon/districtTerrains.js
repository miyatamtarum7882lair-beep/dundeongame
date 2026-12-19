// File: src/dungeon/districtTerrains.js
// ステージ 3（淫魔の繁華街）の街区（2026-11-28。docs/stage3/district.md）。generate.js の district から呼ぶ。
//   どの街区も、地図を壁で埋めてから掘る。返すのは { rooms, start, info }。
//     rooms：明かりの付く場所（roomLit）。敵を置く場所は、generate.js が歩ける床ぜんぶから選ぶ
//     info：街区ごとのしくみの場所（噴水・スポットライト・席など。exploration.district に入る）
//   噴水の広場（plaza）：大きな丸い広場の真ん中に噴水（壁・見える）。まわりに屋台（壁・見える）。小さな広場と通りでつながる
//   地下のクラブ（club）：暗いダンスフロア（スポットライトが回る）。まわりの通路と、ソファの席・奥の部屋
//   雨の裏通り（rain）：細い道の入り組んだ街。軒下（遠くまで見える）・水たまり（踏むと音が鳴る）
//   酒場（tavern）：テーブルの並ぶ広間がいくつか。テーブル（壁・見える）のそばの席に、女の子が座っている
//   スラム街（slum）：小屋とがれきの入り組んだ路地。がれきの壁は、2 回叩くと壊れる
//   カジノの館（casino）：最後の階。テーブルの島の並び方が 3 通り
import { TILE, DECO } from './generate.js';
import { bfsDistances } from './gridMath.js';
import { EAST_BUILDERS } from './eastTerrains.js';
import { ACADEMY_BUILDERS } from './academyTerrains.js';

/** 床が、ぜんぶつながっているか */
export function floorConnected(w, h, tiles) {
  const walk = (x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x] !== TILE.WALL;
  let s = -1;
  let total = 0;
  for (let k = 0; k < tiles.length; k++) {
    if (tiles[k] === TILE.WALL) continue;
    total += 1;
    if (s < 0) s = k;
  }
  if (s < 0) return true;
  const dist = bfsDistances(w, h, walk, s % w, Math.floor(s / w));
  let n = 0;
  for (let k = 0; k < tiles.length; k++) if (tiles[k] !== TILE.WALL && dist[k] >= 0) n += 1;
  return n === total;
}

/** 書き換えてみて、床がつながらなくなったら戻す（fn(set)。set(x, y, tile, deco)）。成功したら true */
function tryEdit(w, h, tiles, deco, fn) {
  const undo = [];
  const set = (x, y, t, d) => {
    if (x <= 0 || y <= 0 || x >= w - 1 || y >= h - 1) return;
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
}

function tools(w, h, tiles, deco) {
  const inside = (x, y) => x > 0 && y > 0 && x < w - 1 && y < h - 1;
  const carve = (x, y, d = DECO.NONE) => {
    if (!inside(x, y)) return;
    tiles[y * w + x] = TILE.FLOOR;
    deco[y * w + x] = d;
  };
  const wall = (x, y, d = DECO.NONE) => {
    if (!inside(x, y)) return;
    tiles[y * w + x] = TILE.WALL;
    deco[y * w + x] = d;
  };
  const isFloor = (x, y) => inside(x, y) && tiles[y * w + x] !== TILE.WALL;
  const rect = (x0, y0, rw, rh, d) => { for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) carve(x, y, d); };
  // L 字の道（幅 cw）。すでに床のマスの飾りは変えない
  const road = (a, b, cw, d, rnd) => {
    const put = (x, y) => { for (let i = 0; i < cw; i++) for (let j = 0; j < cw; j++) if (!isFloor(x + i, y + j)) carve(x + i, y + j, d); };
    const hFirst = rnd() < 0.5;
    const mid = hFirst ? { x: b.x, y: a.y } : { x: a.x, y: b.y };
    for (const [p, q] of [[a, mid], [mid, b]]) {
      for (let x = Math.min(p.x, q.x); x <= Math.max(p.x, q.x); x++) put(x, p.y);
      for (let y = Math.min(p.y, q.y); y <= Math.max(p.y, q.y); y++) put(q.x, y);
    }
  };
  return { inside, carve, wall, isFloor, rect, road };
}

const centerOf = (r) => ({ x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) });

// ---------------------------------------------------------------- 噴水の広場
function buildPlaza({ w, h, tiles, deco, rnd, ri, T }) {
  const { carve, wall, isFloor, road } = tools(w, h, tiles, deco);
  const P = T.plaza ?? {};
  const rooms = [];
  const ellipse = (cx, cy, rx, ry, d) => {
    for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) {
      const dx = (x - cx) / (rx + 0.5);
      const dy = (y - cy) / (ry + 0.5);
      if (dx * dx + dy * dy <= 1) carve(x, y, d);
    }
    return { x: cx - rx, y: cy - ry, w: rx * 2 + 1, h: ry * 2 + 1, cx, cy };
  };
  // 1. 真ん中の大きな広場
  const cx = Math.floor(w / 2) + ri(-3, 3);
  const cy = Math.floor(h / 2) + ri(-2, 2);
  const [rx0, rx1] = P.rx ?? [12, 15];
  const [ry0, ry1] = P.ry ?? [8, 10];
  const main = ellipse(cx, cy, ri(rx0, rx1), ri(ry0, ry1), DECO.PAVE);
  main.plaza = true;
  rooms.push(main);
  // 2. まわりの小さな広場（重ならないように）
  const subs = [];
  const want = ri(...(P.subs ?? [4, 6]));
  for (let i = 0; i < 400 && subs.length < want; i++) {
    const [sx0, sx1] = P.subRx ?? [4, 7];
    const [sy0, sy1] = P.subRy ?? [3, 5];
    const rx = ri(sx0, sx1);
    const ry = ri(sy0, sy1);
    const sx = ri(rx + 2, w - rx - 3);
    const sy = ri(ry + 2, h - ry - 3);
    const box = { x: sx - rx - 1, y: sy - ry - 1, w: rx * 2 + 3, h: ry * 2 + 3 };
    const hit = (r) => !(box.x + box.w <= r.x || r.x + r.w <= box.x || box.y + box.h <= r.y || r.y + r.h <= box.y);
    if (hit(main) || subs.some(hit)) continue;
    const r = ellipse(sx, sy, rx, ry, DECO.PAVE);
    subs.push(r);
  }
  rooms.push(...subs);
  // 3. 通り：小さな広場を真ん中へ。となりどうしも、ときどき
  const order = [...subs].sort((a, b) => Math.atan2(a.cy - cy, a.cx - cx) - Math.atan2(b.cy - cy, b.cx - cx));
  for (const s of order) road({ x: s.cx, y: s.cy }, { x: cx, y: cy }, 3, DECO.ROAD, rnd);
  for (let i = 0; i < order.length; i++) if (rnd() < (P.loop ?? 0.55)) road({ x: order[i].cx, y: order[i].cy }, { x: order[(i + 1) % order.length].cx, y: order[(i + 1) % order.length].cy }, ri(2, 3), DECO.ROAD, rnd);
  // 4. 噴水（真ん中。壁だが、向こうは見える）
  const fr = P.fountainR ?? 2;
  const fountain = [];
  for (let y = cy - fr; y <= cy + fr; y++) for (let x = cx - fr; x <= cx + fr; x++) {
    if (Math.abs(x - cx) + Math.abs(y - cy) > fr + 1) continue;
    wall(x, y, DECO.FOUNTAIN);
    fountain.push({ x, y });
  }
  const rim = [];
  const seen = new Set();
  for (const f of fountain) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = f.x + dx;
    const y = f.y + dy;
    const k = y * w + x;
    if (!isFloor(x, y) || seen.has(k)) continue;
    seen.add(k);
    rim.push({ x, y });
  }
  // 5. 屋台（広場の中。噴水のまわりは空ける）
  const stalls = ri(...(P.stalls ?? [7, 11]));
  for (let i = 0, made = 0; i < 200 && made < stalls; i++) {
    const vert = rnd() < 0.5;
    const sx = ri(main.x + 1, main.x + main.w - 2);
    const sy = ri(main.y + 1, main.y + main.h - 2);
    const cells = vert ? [[sx, sy], [sx, sy + 1]] : [[sx, sy], [sx + 1, sy]];
    if (cells.some(([x, y]) => !isFloor(x, y) || Math.max(Math.abs(x - cx), Math.abs(y - cy)) <= fr + 2)) continue;
    if (tryEdit(w, h, tiles, deco, (set) => { for (const [x, y] of cells) set(x, y, TILE.WALL, DECO.STALL); })) made += 1;
  }
  const start = subs.length ? { x: subs[0].cx, y: subs[0].cy } : { x: main.x + 1, y: cy };
  return { rooms, start, info: { fountain: { x: cx, y: cy, rim: rim.filter((p) => isFloor(p.x, p.y)) } } };
}

// ---------------------------------------------------------------- 地下のクラブ
function buildClub({ w, h, tiles, deco, rnd, ri, T }) {
  const { carve, wall, isFloor, rect, road } = tools(w, h, tiles, deco);
  const C = T.club ?? {};
  const rooms = [];
  // 1. ダンスフロア（真ん中）
  const hw = ri(...(C.hallW ?? [24, 30]));
  const hh = ri(...(C.hallH ?? [12, 15]));
  const hx = Math.floor((w - hw) / 2) + ri(-2, 2);
  const hy = Math.floor((h - hh) / 2) + ri(-1, 1);
  rect(hx, hy, hw, hh, DECO.DANCE);
  const hall = { x: hx, y: hy, w: hw, h: hh, cx: hx + Math.floor(hw / 2), cy: hy + Math.floor(hh / 2), dance: true };
  // ステージ（2026-11-29）：フロアの下の辺の真ん中。スポットライトに照らされると、遠距離攻撃の子がここに現れる（combatDistrict.clubStageCall）
  const sw = Math.min(C.stageW ?? 10, hw - 6);   // 2026-11-30：大ステージ（balance の club.stageW・stageH）
  const sh = C.stageH ?? 3;
  const stage = { x: hall.cx - Math.floor(sw / 2), y: hy + hh - sh, w: sw, h: sh };
  rect(stage.x, stage.y, stage.w, stage.h, DECO.CSTAGE);
  // 2. まわりの通路（フロアから gap マス離れた輪。幅 BW。2026-11-29：2 → 3 に広く）
  const gap = 3;
  const BW = 3;
  const R = { x: hx - gap - BW, y: hy - gap - BW, w: hw + (gap + BW) * 2, h: hh + (gap + BW) * 2 };
  for (let y = R.y; y < R.y + R.h; y++) for (let x = R.x; x < R.x + R.w; x++) {
    const band = x < R.x + BW || x >= R.x + R.w - BW || y < R.y + BW || y >= R.y + R.h - BW;
    if (band) carve(x, y, DECO.CLUB);
  }
  // フロアと輪をつなぐ出入り口（各辺に 1〜2 か所、幅 2）
  const link = (x0, y0, x1, y1) => { for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) if (!isFloor(x, y)) carve(x, y, DECO.CLUB); };
  for (let side = 0; side < 4; side++) {
    const n = ri(1, 2);
    for (let i = 0; i < n; i++) {
      if (side < 2) {   // 出入り口も幅 3
        const x = ri(hx + 1, hx + hw - 4);
        const y0 = side === 0 ? R.y + BW : hy + hh;
        const y1 = side === 0 ? hy - 1 : R.y + R.h - BW - 1;
        link(x, y0, x + 2, y1);
      } else {
        const y = ri(hy + 1, hy + hh - 4);
        const x0 = side === 2 ? R.x + BW : hx + hw;
        const x1 = side === 2 ? hx - 1 : R.x + R.w - BW - 1;
        link(x0, y, x1, y + 2);
      }
    }
  }
  // バーのカウンター：フロアの上の辺の内側に、すき間を空けて（壁・見える）
  const cy0 = hy + 1;
  for (let x = hx + 2; x < hx + hw - 2; x++) if ((x - hx) % 7 !== 3) wall(x, cy0, DECO.COUNTER);
  // 3. ソファの席（輪の外側に、小さな部屋。奥の 1 列がソファ：壁・見える）
  const booths = [];
  const tryBooth = (bx, by, bw, bh, door) => {
    const ok = tryEdit(w, h, tiles, deco, (set) => {
      for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) {
        if (x <= 1 || y <= 1 || x >= w - 2 || y >= h - 2) return false;
        if (tiles[y * w + x] !== TILE.WALL) return false;
        set(x, y, TILE.FLOOR, DECO.BOOTH);
      }
      for (const [x, y] of door) set(x, y, TILE.FLOOR, DECO.CLUB);
      return true;
    });
    if (ok) booths.push({ x: bx, y: by, w: bw, h: bh, cx: bx + Math.floor(bw / 2), cy: by + Math.floor(bh / 2), booth: true });
  };
  const bw = 6;
  const bh = 4;
  for (let x = R.x + 2; x + bw < R.x + R.w - 2; x += bw + ri(2, 4)) {
    if (rnd() < 0.75) tryBooth(x, R.y - bh - 1, bw, bh, [[x + 2, R.y - 1]]);
    if (rnd() < 0.75) tryBooth(x, R.y + R.h + 1, bw, bh, [[x + 2, R.y + R.h]]);
  }
  for (let y = R.y + 2; y + bh < R.y + R.h - 2; y += bh + ri(2, 3)) {
    if (rnd() < 0.7) tryBooth(R.x - bw - 1, y, bw, bh, [[R.x - 1, y + 1]]);
    if (rnd() < 0.7) tryBooth(R.x + R.w + 1, y, bw, bh, [[R.x + R.w, y + 1]]);
  }
  // ソファ：席の奥の 1 列（入り口と反対）。座れないが、向こうは見える
  for (const b of booths) {
    const top = b.y < R.y;
    const bottom = b.y > R.y + R.h - 1;
    const left = b.x < R.x;
    const y = top ? b.y : bottom ? b.y + b.h - 1 : null;
    const x = left ? b.x : !top && !bottom ? b.x + b.w - 1 : null;
    tryEdit(w, h, tiles, deco, (set) => {
      if (y != null) for (let xx = b.x; xx < b.x + b.w; xx++) set(xx, y, TILE.WALL, DECO.SOFA);
      else if (x != null) for (let yy = b.y; yy < b.y + b.h; yy++) set(x, yy, TILE.WALL, DECO.SOFA);
      return true;
    });
  }
  // 4. 奥の部屋（四隅のどこか 2 つ。輪から細い通路で）
  const corners = [[2, 2], [w - 14, 2], [2, h - 11], [w - 14, h - 11]];
  const backs = [];
  for (const [x0, y0] of corners) {
    const r = { x: x0 + ri(0, 1), y: y0 + ri(0, 1), w: ri(9, 12), h: ri(6, 8) };
    let clash = false;
    for (let y = r.y - 1; y <= r.y + r.h && !clash; y++) for (let x = r.x - 1; x <= r.x + r.w && !clash; x++) if (isFloor(x, y)) clash = true;
    if (clash) continue;
    rect(r.x, r.y, r.w, r.h, DECO.CLUB);
    const c = centerOf(r);
    const tx = Math.min(Math.max(c.x, R.x), R.x + R.w - 2);
    const ty = Math.min(Math.max(c.y, R.y), R.y + R.h - 2);
    road(c, { x: tx, y: ty }, 3, DECO.CLUB, rnd);   // 奥の部屋への通路も幅 3（2026-11-29）
    backs.push({ ...r, cx: c.x, cy: c.y, back: true });
  }
  rooms.push(...booths, ...backs);
  // スポットライト：フロアの中を、楕円を描いてゆっくり回る（リアルタイム）
  const n = ri(...(C.lights ?? [2, 3]));
  const lights = [];
  for (let i = 0; i < n; i++) {
    lights.push({
      cx: hall.cx + 0.5, cy: hall.cy + 0.5,
      rx: Math.max(3, hw / 2 - 2.5 - rnd() * 3), ry: Math.max(2, hh / 2 - 2 - rnd() * 2),
      phase: (i / n) * Math.PI * 2 + rnd(), speed: (C.lightSpeed ?? 0.22) * (0.8 + rnd() * 0.5) * (i % 2 ? -1 : 1),
      r: C.lightR ?? 2.2
    });
  }
  const startRoom = backs[0] ?? booths[0];
  const start = startRoom ? { x: startRoom.cx, y: startRoom.cy } : { x: R.x + 1, y: R.y + 1 };
  if (!isFloor(start.x, start.y)) { start.x = R.x + 1; start.y = R.y + 1; }
  return { rooms, start, info: { club: { hall, lights, stage } } };
}

// ---------------------------------------------------------------- 雨の裏通り
function buildRain({ w, h, tiles, deco, rnd, ri, T }) {
  const { carve, isFloor } = tools(w, h, tiles, deco);
  const Rn = T.rain ?? {};
  // 1. ゆがんだ碁盤の目（区画の大きさがばらばら。道は幅 1〜2）
  const xs = [2];
  while (xs.at(-1) < w - 10) xs.push(xs.at(-1) + ri(...(Rn.blockW ?? [7, 11])));
  const ys = [2];
  while (ys.at(-1) < h - 9) ys.push(ys.at(-1) + ri(...(Rn.blockH ?? [6, 9])));
  const segs = [];
  for (let j = 0; j < ys.length; j++) for (let i = 0; i + 1 < xs.length; i++) segs.push({ h: true, x0: xs[i], x1: xs[i + 1], y: ys[j], wd: rnd() < (Rn.narrow ?? 0.3) ? 1 : 2 });
  for (let i = 0; i < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) segs.push({ h: false, y0: ys[j], y1: ys[j + 1], x: xs[i], wd: rnd() < (Rn.narrow ?? 0.3) ? 1 : 2 });
  const draw = (s, set) => {
    if (s.h) { for (let x = s.x0; x <= s.x1 + 1; x++) for (let k = 0; k < s.wd; k++) set(x, s.y + k); }
    else { for (let y = s.y0; y <= s.y1 + 1; y++) for (let k = 0; k < s.wd; k++) set(s.x + k, y); }
  };
  for (const s of segs) draw(s, (x, y) => carve(x, y, DECO.ROAD));
  // 2. ところどころ道を消して、入り組ませる（つながりは保つ）
  const drop = Math.floor(segs.length * (Rn.dropRate ?? 0.28));
  for (let i = 0, n = 0; i < segs.length * 3 && n < drop; i++) {
    const s = segs[ri(0, segs.length - 1)];
    if (s.gone) continue;
    const ok = tryEdit(w, h, tiles, deco, (set) => {
      draw(s, (x, y) => {
        // 交差点（ほかの道と重なるマス）は残す
        const keep = segs.some((o) => o !== s && !o.gone && (o.h ? y >= o.y && y < o.y + o.wd && x >= o.x0 && x <= o.x1 + 1 : x >= o.x && x < o.x + o.wd && y >= o.y0 && y <= o.y1 + 1));
        if (!keep) set(x, y, TILE.WALL, DECO.NONE);
      });
      return true;
    });
    if (ok) { s.gone = true; n += 1; }
  }
  // 3. 中庭：区画のいくつかを、小さな空き地に
  const rooms = [];
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
    if (rnd() >= (Rn.yardChance ?? 0.18)) continue;
    const bx = xs[i] + 3;
    const by = ys[j] + 3;
    const bw = xs[i + 1] - xs[i] - 4;
    const bh = ys[j + 1] - ys[j] - 4;
    if (bw < 3 || bh < 2) continue;
    for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) carve(x, y, DECO.ROAD);
    // 中庭への入り口
    const side = ri(0, 3);
    if (side === 0) for (let y = ys[j] + 1; y < by; y++) carve(bx + 1, y, DECO.ROAD);
    else if (side === 1) for (let y = by + bh; y <= ys[j + 1]; y++) carve(bx + 1, y, DECO.ROAD);
    else if (side === 2) for (let x = xs[i] + 1; x < bx; x++) carve(x, by, DECO.ROAD);
    else for (let x = bx + bw; x <= xs[i + 1]; x++) carve(x, by, DECO.ROAD);
    rooms.push({ x: bx, y: by, w: bw, h: bh, cx: bx + (bw >> 1), cy: by + (bh >> 1), yard: true });
  }
  // つながっていない床（入り口を塞がれた中庭）は、壁に戻す
  pruneFrom(w, h, tiles, deco, xs[0], ys[0]);
  // 4. 軒下：建物（壁）が北側にある道のマス。続きで、ところどころ
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (!isFloor(x, y) || isFloor(x, y - 1)) continue;
    if (((x * 7 + y * 13) % 10) / 10 < (Rn.eaves ?? 0.55)) deco[y * w + x] = DECO.EAVES;
  }
  // 5. 水たまり
  for (let k = 0; k < tiles.length; k++) if (tiles[k] !== TILE.WALL && deco[k] === DECO.ROAD && rnd() < (Rn.puddles ?? 0.08)) deco[k] = DECO.PUDDLE;
  let start = { x: xs[0], y: ys[0] };
  if (!isFloor(start.x, start.y)) for (let k = 0; k < tiles.length; k++) if (tiles[k] !== TILE.WALL) { start = { x: k % w, y: Math.floor(k / w) }; break; }
  // 6. 粘液の溜まり場（2026-11-30。battle/combatAreas.js）：中庭を先に、なければ道のどこか。始まりの場所と、ほかの溜まり場から離す
  const pools = [];
  const want = ri(...(Rn.pools ?? [2, 3]));
  const cands = rooms.map((r) => ({ x: r.cx, y: r.cy }));
  for (let k = 0; k < 80; k++) { const x = ri(3, w - 4); const y = ri(3, h - 4); if (isFloor(x, y)) cands.push({ x, y }); }
  const R2 = (Rn.poolR ?? 1.7) ** 2;
  for (const c of cands) {
    if (pools.length >= want) break;
    if (Math.max(Math.abs(c.x - start.x), Math.abs(c.y - start.y)) < 12 || pools.some((p) => Math.max(Math.abs(p.x - c.x), Math.abs(p.y - c.y)) < 12)) continue;
    const cells = [];
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const x = c.x + dx;
      const y = c.y + dy;
      if (dx * dx + dy * dy > R2 || !isFloor(x, y)) continue;
      cells.push({ x, y });
    }
    if (cells.length < 4) continue;
    for (const t of cells) deco[t.y * w + t.x] = DECO.SLIME;
    pools.push({ x: c.x, y: c.y, tiles: cells, spawned: false });
  }
  return { rooms, start, info: { rain: { pools } } };
}

/** (sx, sy) から行けない床を、壁に戻す */
function pruneFrom(w, h, tiles, deco, sx, sy) {
  if (tiles[sy * w + sx] === TILE.WALL) {
    for (let k = 0; k < tiles.length; k++) if (tiles[k] !== TILE.WALL) { sx = k % w; sy = Math.floor(k / w); break; }
  }
  const dist = bfsDistances(w, h, (x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x] !== TILE.WALL, sx, sy);
  for (let k = 0; k < tiles.length; k++) if (tiles[k] !== TILE.WALL && dist[k] < 0) { tiles[k] = TILE.WALL; deco[k] = DECO.NONE; }
}

// ---------------------------------------------------------------- 酒場
function buildTavern({ w, h, tiles, deco, rnd, ri, T }) {
  const { wall, isFloor, rect, road } = tools(w, h, tiles, deco);
  const Tv = T.tavern ?? {};
  const halls = [];
  const want = ri(...(Tv.halls ?? [3, 4]));
  for (let i = 0; i < 500 && halls.length < want; i++) {
    const rw = ri(...(Tv.hallW ?? [13, 19]));
    const rh = ri(...(Tv.hallH ?? [9, 12]));
    const r = { x: ri(2, w - rw - 3), y: ri(2, h - rh - 3), w: rw, h: rh };
    if (halls.some((o) => !(r.x + r.w + 4 <= o.x || o.x + o.w + 4 <= r.x || r.y + r.h + 4 <= o.y || o.y + o.h + 4 <= r.y))) continue;
    halls.push({ ...r, cx: centerOf(r).x, cy: centerOf(r).y, tavern: true });
  }
  for (const r of halls) rect(r.x, r.y, r.w, r.h, DECO.TAVERN);
  // 通路（裏口・廊下）：となりの広間どうし。輪も 1 本
  const order = [...halls].sort((a, b) => a.cx - b.cx);
  for (let i = 1; i < order.length; i++) road({ x: order[i - 1].cx, y: order[i - 1].cy }, { x: order[i].cx, y: order[i].cy }, 2, DECO.PLANK, rnd);
  if (order.length > 2) road({ x: order[0].cx, y: order[0].cy }, { x: order.at(-1).cx, y: order.at(-1).cy }, 2, DECO.PLANK, rnd);
  // 小部屋（倉庫）：いくつか
  const rooms = [...halls];
  for (let i = 0, n = 0; i < 300 && n < ri(2, 4); i++) {
    const r = { x: ri(2, w - 9), y: ri(2, h - 8), w: ri(5, 7), h: ri(4, 5) };
    let clash = false;
    for (let y = r.y - 2; y < r.y + r.h + 2 && !clash; y++) for (let x = r.x - 2; x < r.x + r.w + 2 && !clash; x++) if (isFloor(x, y)) clash = true;
    if (clash) continue;
    rect(r.x, r.y, r.w, r.h, DECO.PLANK);
    const to = halls[ri(0, halls.length - 1)];
    road(centerOf(r), { x: to.cx, y: to.cy }, 1, DECO.PLANK, rnd);
    rooms.push({ ...r, cx: centerOf(r).x, cy: centerOf(r).y, store: true });
    n += 1;
  }
  // テーブル（広間の中。通り道を空けて、格子に並べる）・カウンター
  const seats = [];
  const big = [...halls].sort((a, b) => b.w * b.h - a.w * a.h)[0];
  for (const r of halls) {
    if (r === big) {
      // カウンター：いちばん大きい広間の上の辺の 1 つ内側（端は通れる）
      tryEdit(w, h, tiles, deco, (set) => { for (let x = r.x + 2; x < r.x + r.w - 2; x++) set(x, r.y + 2, TILE.WALL, DECO.COUNTER); return true; });
      for (let x = r.x + 2; x < r.x + r.w - 2; x++) if (isFloor(x, r.y + 3)) seats.push({ x, y: r.y + 3, counter: true });
    }
    const top = r === big ? r.y + 5 : r.y + 2;
    for (let y = top; y + 1 < r.y + r.h - 1; y += ri(3, 4)) {
      for (let x = r.x + 2; x + 1 < r.x + r.w - 1; x += ri(4, 5)) {
        if (rnd() < 0.15) continue;
        const cells = rnd() < 0.5 ? [[x, y], [x + 1, y]] : [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
        if (!tryEdit(w, h, tiles, deco, (set) => { for (const [cx, cy] of cells) set(cx, cy, TILE.WALL, DECO.TTABLE); return true; })) continue;
        for (const [cx, cy] of cells) for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
          const sx = cx + dx;
          const sy = cy + dy;
          if (isFloor(sx, sy) && !seats.some((s) => s.x === sx && s.y === sy)) seats.push({ x: sx, y: sy });
        }
      }
    }
    // 樽（すみ。壁・見えない）
    for (const [bx, by] of [[r.x, r.y], [r.x + r.w - 1, r.y + r.h - 1]]) if (rnd() < 0.6) tryEdit(w, h, tiles, deco, (set) => { set(bx, by, TILE.WALL, DECO.BARREL); return true; });
  }
  const s0 = rooms.find((r) => r.store) ?? order[0];
  let start = { x: s0.cx, y: s0.cy };
  if (!isFloor(start.x, start.y)) start = { x: s0.x, y: s0.y + s0.h - 1 };
  return { rooms, start, info: { seats: seats.filter((s) => isFloor(s.x, s.y)) } };
}

// ---------------------------------------------------------------- スラム街
function buildSlum({ w, h, tiles, deco, rnd, ri, T }) {
  const { carve, wall, isFloor } = tools(w, h, tiles, deco);
  const S = T.slum ?? {};
  // 1. ぜんぶ路地（土の道）にしてから、小屋を建てる
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) carve(x, y, DECO.LANE);
  const rooms = [];
  const pw = S.plotW ?? 8;
  const ph = S.plotH ?? 7;
  for (let py = 2; py + 4 < h - 2; py += ph) {
    for (let px = 2; px + 4 < w - 2; px += pw) {
      if (rnd() < (S.emptyPlot ?? 0.12)) continue;
      const sw = ri(Math.max(4, pw - 3), pw - 1);
      const sh = ri(Math.max(4, ph - 3), ph - 1);
      const sx = px + ri(0, Math.max(0, pw - sw - 1));
      const sy = py + ri(0, Math.max(0, ph - sh - 1));
      if (sx + sw >= w - 2 || sy + sh >= h - 2) continue;
      const door = ri(0, 3);
      const ok = tryEdit(w, h, tiles, deco, (set) => {
        for (let y = sy; y < sy + sh; y++) for (let x = sx; x < sx + sw; x++) {
          const edge = x === sx || y === sy || x === sx + sw - 1 || y === sy + sh - 1;
          set(x, y, edge ? TILE.WALL : TILE.FLOOR, edge ? DECO.SHACK_WALL : DECO.SHACK);
        }
        const dx = door < 2 ? sx + 1 + ri(0, sw - 3) : door === 2 ? sx : sx + sw - 1;
        const dy = door >= 2 ? sy + 1 + ri(0, sh - 3) : door === 0 ? sy : sy + sh - 1;
        set(dx, dy, TILE.FLOOR, DECO.SHACK);
        return true;
      });
      if (ok) rooms.push({ x: sx + 1, y: sy + 1, w: sw - 2, h: sh - 2, cx: sx + (sw >> 1), cy: sy + (sh >> 1), shack: true, box: { x: sx, y: sy, w: sw, h: sh } });
    }
  }
  // 2. がらくたの山（路地をところどころふさぐ。壁・見えない）
  for (let i = 0, n = 0; i < 400 && n < ri(...(S.junk ?? [14, 22])); i++) {
    const x = ri(3, w - 4);
    const y = ri(3, h - 4);
    if (deco[y * w + x] !== DECO.LANE) continue;
    const big = rnd() < 0.3;
    if (tryEdit(w, h, tiles, deco, (set) => { set(x, y, TILE.WALL, DECO.JUNK); if (big) set(x + 1, y, TILE.WALL, DECO.JUNK); return true; })) n += 1;
  }
  // 3. がれきの壁：両側が床の壁（小屋の壁・がらくた）。叩くと壊れて、近道になる
  const rubble = [];
  const want = ri(...(S.rubble ?? [10, 16]));
  const cand = [];
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    if (tiles[y * w + x] !== TILE.WALL) continue;
    const lr = isFloor(x - 1, y) && isFloor(x + 1, y) && !isFloor(x, y - 1) && !isFloor(x, y + 1);
    const ud = isFloor(x, y - 1) && isFloor(x, y + 1) && !isFloor(x - 1, y) && !isFloor(x + 1, y);
    if (lr || ud) cand.push({ x, y });
  }
  while (cand.length && rubble.length < want) {
    const c = cand.splice(ri(0, cand.length - 1), 1)[0];
    if (rubble.some((r) => Math.abs(r.x - c.x) + Math.abs(r.y - c.y) < 4)) continue;
    wall(c.x, c.y, DECO.RUBBLE);
    rubble.push(c);
  }
  let start = { x: 2, y: 2 };
  for (let k = 0; k < tiles.length; k++) if (deco[k] === DECO.LANE) { start = { x: k % w, y: Math.floor(k / w) }; break; }
  return { rooms, start, info: { rubble } };
}

// ---------------------------------------------------------------- カジノの館（最後の階）
//   並び方（layout）：grid（テーブルの島が碁盤の目）・rows（長いテーブルの列）・ring（真ん中の舞台を、テーブルの輪が囲む）
export const CASINO_LAYOUTS = { grid: 'テーブルの島', rows: 'テーブルの列', ring: '舞台を囲む輪' };

function buildCasino({ w, h, tiles, deco, rnd, ri, T, layout }) {
  const { rect, isFloor } = tools(w, h, tiles, deco);
  const kinds = Object.keys(CASINO_LAYOUTS);
  const kind = layout && CASINO_LAYOUTS[layout] ? layout : kinds[ri(0, kinds.length - 1)];
  rect(3, 3, w - 6, h - 6, DECO.CARPET);
  const put = (cells) => tryEdit(w, h, tiles, deco, (set) => { for (const [x, y] of cells) set(x, y, TILE.WALL, DECO.CTABLE); return true; });
  if (kind === 'grid') {
    const bw = ri(7, 9);
    const bh = ri(5, 7);
    for (let y = 6; y + 3 < h - 4; y += bh) for (let x = 7; x + 4 < w - 5; x += bw) {
      if (rnd() < 0.2) continue;
      const tw = ri(3, 4);
      const th = ri(2, 3);
      const cells = [];
      for (let yy = y; yy < y + th; yy++) for (let xx = x; xx < x + tw; xx++) cells.push([xx, yy]);
      put(cells);
    }
  } else if (kind === 'rows') {
    for (let y = 6; y < h - 6; y += ri(4, 5)) {
      let x = 6;
      while (x < w - 8) {
        const len = ri(6, 11);
        const cells = [];
        for (let xx = x; xx < Math.min(w - 6, x + len); xx++) cells.push([xx, y]);
        put(cells);
        x += len + ri(2, 4);
      }
    }
  } else {
    const cx = Math.floor(w / 2);
    const cy = Math.floor(h / 2);
    for (const [rx, ry] of [[9, 6], [17, 11]]) {
      for (let a = 0; a < Math.PI * 2; a += 0.05) {
        const x = Math.round(cx + Math.cos(a) * rx);
        const y = Math.round(cy + Math.sin(a) * ry);
        // 輪には、すき間を空ける
        if (Math.sin(a * 4 + rx) > 0.55) continue;
        if (isFloor(x, y)) put([[x, y]]);
      }
    }
  }
  const rooms = [{ x: 3, y: 3, w: w - 6, h: h - 6, cx: Math.floor(w / 2), cy: Math.floor(h / 2), casino: true }];
  let start = { x: 4, y: Math.floor(h / 2) };
  if (!isFloor(start.x, start.y)) for (let k = 0; k < tiles.length; k++) if (tiles[k] !== TILE.WALL) { start = { x: k % w, y: Math.floor(k / w) }; break; }
  return { rooms, start, info: { casinoLayout: kind } };
}

const BUILDERS = { plaza: buildPlaza, club: buildClub, rain: buildRain, tavern: buildTavern, slum: buildSlum, casino: buildCasino, ...EAST_BUILDERS, ...ACADEMY_BUILDERS };   // 2026-12-15：東洋の町の街区（eastTerrains.js）

/**
 * 街区を作る（壁で埋めてから掘る）。つながっていない床は壁に戻す
 * @returns {{ rooms, start: {x,y}, info: object }}
 */
export function buildDistrictTerrain(terrain, o) {
  const fn = BUILDERS[terrain] ?? buildPlaza;
  o.tiles.fill(TILE.WALL);
  o.deco.fill(DECO.NONE);
  const out = fn(o);
  pruneFrom(o.w, o.h, o.tiles, o.deco, out.start.x, out.start.y);
  return out;
}

/**
 * 賭けのイベントの場所（docs/stage3/district.md 3 章）。kinds から n 種類。それぞれ、条件に合う床から
 *   doze：うたた寝の子（まわりに空きがある）／bait：囮の金貨／show：見せつけの舞台（踊る子の前に、見物のマス）／seal：封じられた宝箱（まわり 8 マスが床）
 */
export function pickGambleSpots({ w, tiles, cells, start, stairs, taken, rnd, ri, G }) {
  const isFloor = (x, y) => tiles[y * w + x] === TILE.FLOOR;
  const around = (x, y) => { let n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && isFloor(x + dx, y + dy)) n += 1; return n; };
  const pool = cells.filter((c) => c.d >= (G.minDist ?? 10) && !taken.has(c.y * w + c.x) && !(c.x === stairs.x && c.y === stairs.y));
  const kinds = Object.keys(G.kinds ?? {}).filter((k) => (G.kinds[k].weight ?? 1) > 0).sort(() => rnd() - 0.5);
  const n = Math.min(kinds.length, ri(G.perFloor?.[0] ?? 1, G.perFloor?.[1] ?? 2));
  const out = [];
  const far = (c) => out.every((o) => Math.max(Math.abs(o.x - c.x), Math.abs(o.y - c.y)) >= (G.apart ?? 10)) && Math.max(Math.abs(start.x - c.x), Math.abs(start.y - c.y)) >= 6;
  for (const kind of kinds) {
    if (out.length >= n) break;
    let ok;
    if (kind === 'seal') ok = pool.filter((c) => far(c) && around(c.x, c.y) === 8 && [[-2, 0], [2, 0], [0, -2], [0, 2]].some(([dx, dy]) => isFloor(c.x + dx, c.y + dy)));
    else if (kind === 'show') ok = pool.filter((c) => far(c) && around(c.x, c.y) >= 6);
    else ok = pool.filter((c) => far(c) && around(c.x, c.y) >= 3);
    if (!ok.length) continue;
    const c = ok[ri(0, ok.length - 1)];
    const spot = { kind, x: c.x, y: c.y };
    if (kind === 'show') {
      // 見物のマス：踊る子の、となりの床（いちばん開けた向き）
      const opts = [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1]].map(([dx, dy]) => ({ x: c.x + dx * 2, y: c.y + dy * 2, mx: c.x + dx, my: c.y + dy }))
        .filter((p) => isFloor(p.x, p.y) && isFloor(p.mx, p.my));
      if (!opts.length) continue;
      const o = opts[0];
      spot.seat = { x: o.x, y: o.y };
    }
    out.push(spot);
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) taken.add((c.y + dy) * w + c.x + dx);
  }
  return out;
}
