// File: src/dungeon/dungeonTerrains.js
// ステージ 1（桃色の地下迷宮）の地形（2026-11-23。docs/stage1/design.md 1 章）。generate.js から、部屋と通路を掘ったあとに呼ぶ。
//   石の回廊（stone）：今の部屋と通路のまま
//   牢獄の区画（prison）：部屋の上の辺に、小さな牢屋が並ぶ。牢の前は鉄格子（DECO.BARS の壁。通れない・見える）。ところどころ扉が開いている
//   霧の浴場（bath）：広い部屋に湯船（DECO.WATER の壁。見える）。部屋の床は湯気（DECO.STEAM。中にいると、2 マス先までしか見えない）
//   崩れた書庫（library）：部屋に本棚の列（DECO.SHELF の壁。見えない）。倒れた本棚で、ところどころ通路がふさがる
//   どれも、ほかの床がつながらなくなるなら、その部屋はやめる（牢の中だけは別）
import { bfsDistances, centerOf, shutsLane } from './gridMath.js';
import { TILE, DECO } from './tiles.js';

/** 床が、ぜんぶつながっているか（ignore：数えないマスの集合。閉じた牢の中など） */
function connected(w, h, tiles, ignore = null) {
  const walk = (x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x] !== TILE.WALL;
  let sx = -1;
  let sy = -1;
  let total = 0;
  for (let k = 0; k < tiles.length; k++) {
    if (tiles[k] === TILE.WALL || ignore?.has(k)) continue;
    total += 1;
    if (sx < 0) { sx = k % w; sy = Math.floor(k / w); }
  }
  if (sx < 0) return true;
  const dist = bfsDistances(w, h, walk, sx, sy);
  let n = 0;
  for (let k = 0; k < tiles.length; k++) if (tiles[k] !== TILE.WALL && !ignore?.has(k) && dist[k] >= 0) n += 1;
  return n === total;
}

/** その部屋を書き換えてみて、つながらなくなったら戻す。fn(set) で書き換え（set(x, y, tile, deco)）。成功したら true */
export function tryRoom(w, h, tiles, deco, fn, ignore = null) {
  const undo = [];
  const set = (x, y, t, d) => {
    const k = y * w + x;
    undo.push([k, tiles[k], deco[k]]);
    tiles[k] = t;
    deco[k] = d;
  };
  const extra = fn(set);
  if (extra === false || !connected(w, h, tiles, ignore?.())) {
    for (let i = undo.length - 1; i >= 0; i--) { const [k, t, d] = undo[i]; tiles[k] = t; deco[k] = d; }
    return false;
  }
  return true;
}

/**
 * 部屋 r のふちのマス (x, y) に、通れない物を置くと、通路の口がふさがるか（2026-12-31）
 *   階ぜんぶのつながりは tryRoom が守る。でも、ほかから回れる通路の先は、置き物で行き止まりになっていた（厨房の調理台・お仕置き部屋の鳥籠・柱時計・城の大燭台）
 */
export function shutsMouth(r, w, tiles, x, y) {
  const floor = (a, b) => tiles[b * w + a] !== TILE.WALL, out = (a, b) => a < r.x || b < r.y || a >= r.x + r.w || b >= r.y + r.h;
  return shutsLane(floor, x, y) || [[0, -1], [0, 1], [-1, 0], [1, 0]].some(([dx, dy]) => out(x + dx, y + dy) && floor(x + dx, y + dy)
    && ![-1, 1].some((s) => floor(x + dx + s * dy, y + dy + s * dx) && floor(x + s * dy, y + s * dx)));   // となりから、よけて入れるなら、ふさがない
}

/** 玉座（幅 3 マス）を奥の壁ぎわに置くと、うしろの通路の口をふさぐか（2026-12-31）。ふさぐなら、席を 1 マス手前にして、玉座のうしろを歩けるようにする */
export const mouthBehind = (r, w, tiles, cx) => r.y > 0 && [-1, 0, 1].some((d) => tiles[(r.y - 1) * w + cx + d] !== TILE.WALL);

/**
 * 牢獄の区画：部屋の上の 2 行が牢（幅 2 の牢が、仕切りの壁で並ぶ）、3 行目が鉄格子。開いた牢は、格子の 1 マスが床
 * @returns {{ cells: { x, y, w, h, open, bars: {x,y}[], inside: {x,y}[] }[] }}
 */
export function buildPrison({ w, h, tiles, deco, rooms, rnd, T }) {
  const P = T.prison ?? {};
  const cells = [];
  const closed = new Set();
  for (const r of rooms) {
    if (r.hall || r.w < (P.minW ?? 7) || r.h < (P.minH ?? 6) || rnd() > (P.roomChance ?? 0.75)) continue;
    let made = [];
    // 上の辺に作ってみて、通路がつながらなくなるなら、下の辺に
    const ok = [false, true].some((bottom) => { made = []; return tryRoom(w, h, tiles, deco, (set) => {
      const top = bottom ? r.y + r.h - 2 : r.y;
      const barY = bottom ? r.y + r.h - 3 : r.y + 2;
      for (let x = r.x; x < r.x + r.w; x++) {
        const col = x - r.x;
        if (col % 3 === 2) {   // 仕切り（石の壁）
          set(x, top, TILE.WALL, DECO.NONE);
          set(x, top + 1, TILE.WALL, DECO.NONE);
          set(x, barY, TILE.WALL, DECO.NONE);
          continue;
        }
        set(x, barY, TILE.WALL, DECO.BARS);
      }
      // 牢ごと（幅 2）
      for (let cx = r.x; cx + 1 < r.x + r.w; cx += 3) {
        if ((cx - r.x) % 3 === 2) continue;
        const open = rnd() < (P.openChance ?? 0.35);
        const bars = [{ x: cx, y: barY }, { x: cx + 1, y: barY }];
        const inside = [{ x: cx, y: top }, { x: cx + 1, y: top }, { x: cx, y: top + 1 }, { x: cx + 1, y: top + 1 }];
        if (open) set(cx + (rnd() < 0.5 ? 0 : 1), barY, TILE.FLOOR, DECO.NONE);   // 扉が開いている
        made.push({ x: cx, y: top, w: 2, h: 2, open, bars, inside });
      }
      const c = centerOf(r);
      if (bottom ? c.y >= barY : c.y <= barY) return false;   // 部屋の真ん中が牢にかかる：やめる
      return true;
    }, () => {
      const s = new Set(closed);
      for (const m of made) if (!m.open) for (const p of m.inside) s.add(p.y * w + p.x);
      return s;
    }); });
    if (!ok) continue;
    for (const m of made) {
      cells.push(m);
      if (!m.open) for (const p of m.inside) closed.add(p.y * w + p.x);
    }
    r.prison = true;
  }
  // 牢の横が通路に面していて、入れてしまう牢は「開いた牢」とみなす（閉じた牢は、本当に入れない）
  const inCell = new Set(cells.flatMap((c) => c.inside.map((p) => p.y * w + p.x)));
  let sk = -1;
  for (let k = 0; k < tiles.length && sk < 0; k++) if (tiles[k] !== TILE.WALL && !inCell.has(k)) sk = k;
  if (sk >= 0) {
    const dist = bfsDistances(w, h, (x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x] !== TILE.WALL, sk % w, Math.floor(sk / w));
    for (const c of cells) if (!c.open && c.inside.some((p) => dist[p.y * w + p.x] >= 0)) c.open = true;
  }
  return { cells };
}

/**
 * 霧の浴場：広い部屋の床を湯気に。真ん中の十字（通り道）とふちを残して、4 つの湯船
 */
export function buildBath({ w, h, tiles, deco, rooms, rnd, T }) {
  const Bt = T.bath ?? {};
  let n = 0;
  for (const r of rooms) {
    const big = r.hall || (r.w >= (Bt.minW ?? 9) && r.h >= (Bt.minH ?? 7));
    if (!big) continue;
    const c = centerOf(r);
    const ok = tryRoom(w, h, tiles, deco, (set) => {
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
        const k = y * w + x;
        if (tiles[k] === TILE.WALL) continue;
        const border = x === r.x || y === r.y || x === r.x + r.w - 1 || y === r.y + r.h - 1;
        const cross = Math.abs(x - c.x) <= 0 || Math.abs(y - c.y) <= 0;
        const nearBorder = x === r.x + 1 || y === r.y + 1 || x === r.x + r.w - 2 || y === r.y + r.h - 2;
        if (!border && !cross && !nearBorder && rnd() < (Bt.tubFill ?? 1)) set(x, y, TILE.WALL, DECO.WATER);   // 湯船
        else set(x, y, TILE.FLOOR, DECO.STEAM);   // 湯気
      }
      return true;
    });
    if (ok) { r.bath = true; n += 1; }
  }
  // 浴場がひとつも無ければ、いちばん大きい部屋を湯気だけに
  if (!n) {
    const r = [...rooms].sort((a, b) => b.w * b.h - a.w * a.h)[0];
    if (r) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (tiles[y * w + x] !== TILE.WALL) deco[y * w + x] = DECO.STEAM;
  }
  // 通路にも、少し湯気が漏れる
  for (let k = 0; k < tiles.length; k++) {
    if (tiles[k] === TILE.WALL || deco[k] !== DECO.NONE) continue;
    const x = k % w;
    const y = Math.floor(k / w);
    const nearSteam = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => deco[(y + dy) * w + x + dx] === DECO.STEAM);
    if (nearSteam && rnd() < (Bt.leak ?? 0.5)) deco[k] = DECO.STEAM;
  }
  return n;
}

/**
 * 崩れた書庫：部屋に、本棚の列（縦か横）。真ん中の通り道と、列の両端は空ける。倒れた本棚で、ときどき端の通路がふさがる
 */
export function buildLibrary({ w, h, tiles, deco, rooms, rnd, T }) {
  const L = T.library ?? {};
  let n = 0;
  // 2026-12-18：閲覧室：いちばん大きい部屋（幅 9・奥行き 8 以上）を、hallChance で本棚なしに空ける（書架の塔の空中回廊・中二階が入る。dungeon/terrainRelief.js）
  const big = [...rooms].filter((r) => r.w >= 9 && r.h >= 8).sort((p, q) => q.w * q.h - p.w * p.h)[0];
  if (big && rnd() < (L.hallChance ?? 0.75)) big.readingHall = true;
  for (const r of rooms) {
    if (r.w < (L.minW ?? 6) || r.h < (L.minH ?? 6) || r.readingHall) continue;
    const c = centerOf(r);
    const vertical = r.h >= r.w ? rnd() < 0.7 : rnd() < 0.3;
    const ok = tryRoom(w, h, tiles, deco, (set) => {
      if (vertical) {
        for (let x = r.x + 1; x < r.x + r.w - 1; x += 2) {
          if (x === c.x) continue;
          for (let y = r.y + 1; y < r.y + r.h - 1; y++) if (y !== c.y && tiles[y * w + x] !== TILE.WALL) set(x, y, TILE.WALL, DECO.SHELF);
        }
      } else {
        for (let y = r.y + 1; y < r.y + r.h - 1; y += 2) {
          if (y === c.y) continue;
          for (let x = r.x + 1; x < r.x + r.w - 1; x++) if (x !== c.x && tiles[y * w + x] !== TILE.WALL) set(x, y, TILE.WALL, DECO.SHELF);
        }
      }
      return true;
    });
    if (!ok) continue;
    r.library = true;
    n += 1;
    // 倒れた本棚：端の通路を 1 マスふさぐ（つながらなくなるなら、やめる）
    if (rnd() < (L.fallenChance ?? 0.5)) {
      const spots = vertical
        ? [{ x: r.x + 2 + 2 * Math.floor(rnd() * Math.max(1, (r.w - 3) / 2)), y: rnd() < 0.5 ? r.y : r.y + r.h - 1 }]
        : [{ x: rnd() < 0.5 ? r.x : r.x + r.w - 1, y: r.y + 2 + 2 * Math.floor(rnd() * Math.max(1, (r.h - 3) / 2)) }];
      for (const s of spots) {
        if (s.x === c.x || s.y === c.y || tiles[s.y * w + s.x] === TILE.WALL) continue;
        tryRoom(w, h, tiles, deco, (set) => { set(s.x, s.y, TILE.WALL, DECO.SHELF); return true; });
      }
    }
    // 散らばった本（床の飾り）
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      const k = y * w + x;
      if (tiles[k] !== TILE.WALL && deco[k] === DECO.NONE && rnd() < (L.books ?? 0.12)) deco[k] = DECO.BOOKS;
    }
  }
  return n;
}

/**
 * 吹き抜けの大広間（ステージ 1 の最後の階。2026-11-23。docs/stage1/design.md 2 章）：決まった形の、高さのある階。
 *   真ん中が 1 階の広い床（入口は南）。北・西・東を、2 階の回廊（DECO.BALCONY）がコの字に囲む。
 *   1 階と回廊のあいだは手すり（DECO.RAIL の壁。通れない・見える）。上がる階段（DECO.STEPS）は、西と東の南寄りに 1 つずつだけ。
 *   出口の階段は、北の回廊の真ん中。1 階と回廊のマスは、隣り合わない（近くの攻撃・拘束は、階段のマスからしか届かない）
 *   1 階には、身を隠せる柱（2×2 の壁）
 */
export function buildAtrium({ w, h, tiles, deco }) {
  const W = 42;
  const H = 30;
  const ox = Math.floor((w - W) / 2);
  const oy = Math.floor((h - H) / 2);
  const put = (x, y, t, d = DECO.NONE) => { const k = (oy + y) * w + ox + x; tiles[k] = t; deco[k] = d; };
  const BAL = 3;   // 回廊の幅
  const railX0 = BAL + 1;          // 西の手すり
  const railX1 = W - BAL - 2;      // 東の手すり
  const railY = BAL + 1;           // 北の手すり
  const perch = [];
  const ground = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const onBal = x < railX0 || x > railX1 || y < railY;
    const onRail = !onBal && (x === railX0 || x === railX1 || y === railY);
    if (onBal) { put(x, y, TILE.FLOOR, DECO.BALCONY); if (x === 1 || x === W - 2 || y === 1 || (y < railY && (x + y) % 3 === 0)) perch.push({ x: ox + x, y: oy + y }); }
    else if (onRail) put(x, y, TILE.WALL, DECO.RAIL);
    else { put(x, y, TILE.FLOOR); ground.push({ x: ox + x, y: oy + y }); }
  }
  // 上がる階段（西と東の、南寄り）
  const stepY = H - 6;
  const steps = [{ x: railX0, y: stepY }, { x: railX1, y: stepY }];
  for (const s of steps) put(s.x, s.y, TILE.FLOOR, DECO.STEPS);
  // 柱（1 階。身を隠せる）
  const pillars = [[10, 9], [28, 9], [10, 17], [28, 17], [19, 13]];
  const pil = new Set();
  for (const [px, py] of pillars) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { put(px + dx, py + dy, TILE.WALL); pil.add(`${ox + px + dx},${oy + py + dy}`); }
  const groundFree = ground.filter((p) => !pil.has(`${p.x},${p.y}`));
  const start = { x: ox + Math.floor(W / 2), y: oy + H - 3 };
  const stairs = { x: ox + Math.floor(W / 2), y: oy + 1 };
  return {
    start, stairs, bossSpot: null, perch: perch.filter((p) => !(p.x === stairs.x && p.y === stairs.y)), ground: groundFree,
    steps: steps.map((s) => ({ x: ox + s.x, y: oy + s.y })),
    rooms: [
      { x: ox + railX0 + 1, y: oy + railY + 1, w: railX1 - railX0 - 1, h: H - railY - 2, entrance: true, hall: false, atriumGround: true },
      { x: ox + 1, y: oy + 1, w: W - 2, h: BAL, balcony: true },
      { x: ox + 1, y: oy + 1, w: BAL, h: H - 2, balcony: true },
      { x: ox + W - 1 - BAL, y: oy + 1, w: BAL, h: H - 2, balcony: true }
    ]
  };
}
