// File: src/dungeon/castleRooms.js
// 淫魔城の部屋づくり（2026-12-05。data/castleRooms.js・docs/final-girls/castle-rooms.md）。generate.js から、城の扉・鏡（buildBrothel）のあとに呼ぶ
//   部屋ごとに種類を決め（棟の重み）、種類ごとの印（寝台・絨毯・机・搾りの台など）を床に置く。印は地形を変えない（歩ける床のまま）
//   kindMap：マスごとの部屋の番号（CASTLE_ROOMS の index + 1。0 は廊下）。床と壁の絵・部屋のしくみに使う
import { shuffle } from '../core/util.js';
import { tryRoom as tryRoomBase, shutsMouth } from './dungeonTerrains.js';
import { CASTLE_MAPS } from '../data/castleMaps.js';
import { CASTLE_WINGS, CASTLE_ROOM_BY_ID, CASTLE_MIX, CASTLE_ROOMS, CASTLE_ROOM_LINEAGES, CASTLE_FAV_CHANCE, CASTLE_COMBOS } from '../data/castleRooms.js';
import { COMBO_BY_ID2 } from '../data/girlCombos.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { lineageOf } from '../data/lineages.js';
import { inRect } from './gridMath.js';
import { TILE, DECO } from './tiles.js';

function pickWeighted(table, rnd) {
  const list = Object.entries(table).filter(([, v]) => v > 0);
  if (!list.length) return null;
  let r = rnd() * list.reduce((s, [, v]) => s + v, 0);
  for (const [id, v] of list) { r -= v; if (r <= 0) return id; }
  return list[0][0];
}

/**
 * 部屋に種類を付けて、印を置く
 * @returns {{ wing, kindMap: Uint8Array, rooms: {x,y,w,h,kind}[], marks: {x,y,id,hidden?}[], corridor: string|null }}
 */
export function buildCastle({ w, h, tiles, deco, rooms, start, stairs, rnd, wing, taken = new Set(), closed = null }) {
  const W = CASTLE_WINGS[wing] ?? CASTLE_WINGS.corridor;
  const CM = W.theme ? CASTLE_MAPS[W.theme] ?? null : null;   // 2〜6 階のマップの作り（data/castleMaps.js）
  const kindMap = new Uint8Array(w * h);
  const list = rooms.filter((r) => !r.deadEnd);
  const startRoom = list.find((r) => inRect(r, start.x, start.y)) ?? null;
  const others = list.filter((r) => r !== startRoom);
  const mustRoom = [...others].sort((a, b) => b.w * b.h - a.w * a.h)[0] ?? null;
  const out = [];
  const count = {};
  const add = (r, kind) => {
    count[kind] = (count[kind] ?? 0) + 1;
    r.castleKind = kind;
    out.push({ x: r.x, y: r.y, w: r.w, h: r.h, kind, hall: Boolean(r.hall), open: Boolean(r.openAbove || r.atrium), atrium: Boolean(r.atrium) });   // open：吹き抜け（上の階）か、吹き抜けの下の広間（下の階）。2026-12-08
  };
  if (startRoom) add(startRoom, W.theme ?? W.start ?? 'bedchamber');
  if (mustRoom) add(mustRoom, W.must ?? W.theme);
  for (const r of others) {
    if (r === mustRoom) continue;
    if (W.theme) { add(r, W.theme); continue; }   // その種類だけの階
    const table = {};
    for (const [id, b] of Object.entries(CASTLE_MIX.base)) {
      if ((count[id] ?? 0) >= (CASTLE_MIX.max[id] ?? 3)) continue;
      if (W.noRaw && CASTLE_ROOM_BY_ID[id].raw) continue;
      table[id] = b * (W.rooms?.[id] ? CASTLE_MIX.wingMul * W.rooms[id] : 1);
    }
    add(r, pickWeighted(table, rnd) ?? 'bedchamber');
  }
  // 部屋の番号を、マスに（大きい部屋から。重なった所は、あとの部屋）
  for (const r of [...out].sort((a, b) => b.w * b.h - a.w * a.h)) {
    const idx = CASTLE_ROOM_BY_ID[r.kind].index;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) kindMap[y * w + x] = idx;   // 2026-12-05：部屋の中の置き物（壁のマス）の下の床も、その部屋の床
  }
  // 2〜6 階：地形の仕掛けと、立体の置き物（どちらも、通り抜けをふさがない）。いちばん大きな部屋 2 つは、高低差（大きな立体構造）のために空けておく
  const carved = CM ? carveCastle({ w, h, tiles, deco, out, start, stairs, rnd, CM, taken, startRoom, closed }) : { seats: [] };
  // 魔鏡の間：まわりの壁は、ぜんぶ魔鏡（扉のとなりは除く）
  for (const r of out.filter((q) => q.kind === 'mirror')) {
    for (let x = r.x - 1; x <= r.x + r.w; x++) for (const y of [r.y - 1, r.y + r.h]) mirrorWall(x, y);
    for (let y = r.y; y < r.y + r.h; y++) for (const x of [r.x - 1, r.x + r.w]) mirrorWall(x, y);
  }
  function mirrorWall(x, y) {
    if (x <= 0 || y <= 0 || x >= w - 1 || y >= h - 1) return;
    const k = y * w + x;
    if (tiles[k] !== TILE.WALL || deco[k]) return;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => deco[(y + dy) * w + x + dx] === DECO.ROOMDOOR)) return;
    if (![[0, 1], [1, 0], [-1, 0]].some(([dx, dy]) => tiles[(y + dy) * w + x + dx] !== TILE.WALL)) return;   // 北だけに面した壁の鏡は、だれにも見えない（2026-12-31）
    deco[k] = DECO.MIRROR;
  }
  // 印
  const marks = [];
  const used = new Set(taken);
  used.add(start.y * w + start.x);
  if (stairs) used.add(stairs.y * w + stairs.x);
  const ok = (x, y) => {
    if (x <= 0 || y <= 0 || x >= w - 1 || y >= h - 1) return false;
    const k = y * w + x;
    return tiles[k] === TILE.FLOOR && !deco[k] && !used.has(k);
  };
  const put = (x, y, id, extra = {}) => {
    if (!ok(x, y)) return false;
    used.add(y * w + x);
    marks.push({ x, y, id, ...extra });
    return true;
  };
  const cells = (r) => {
    const a = [];
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (ok(x, y)) a.push({ x, y });
    return a;
  };
  // 1 マス幅の所（吹き抜けの渡り廊下・物と物のすき間）には置かない（2026-12-31。寝台が、渡り廊下の口をふさいで見えた）
  const shut = (x, y) => tiles[y * w + x] === TILE.WALL;
  const narrow = (x, y) => (shut(x - 1, y) && shut(x + 1, y)) || (shut(x, y - 1) && shut(x, y + 1));
  const scatter = (r, n, id, extra) => {
    const c = cells(r).filter((p) => p.x > r.x && p.y > r.y && p.x < r.x + r.w - 1 && p.y < r.y + r.h - 1 && !narrow(p.x, p.y));
    for (let i = 0; i < n && c.length; i++) {
      const p = c.splice(Math.floor(rnd() * c.length), 1)[0];
      put(p.x, p.y, id, extra);
    }
  };
  for (const r of out) {
    const cx = r.x + Math.floor(r.w / 2);
    const cy = r.y + Math.floor(r.h / 2);
    switch (r.kind) {
      case 'bedchamber': scatter(r, r.w * r.h >= 48 ? 2 : 1, 'bed'); break;
      case 'audience': {
        // まん中の列に、赤い絨毯（奥＝上へ）
        for (let y = r.y; y < r.y + r.h; y++) put(cx, y, 'carpet');
        break;
      }
      case 'wardrobe': scatter(r, 1, 'dress'); break;
      case 'banquet': for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1]]) put(cx + dx, cy + dy, 'chair'); break;
      case 'treasury': scatter(r, W.theme ? 2 : 3, 'coins'); break;
      case 'dungeon': scatter(r, 2, 'shackle', { hidden: true }); break;
      case 'classroom': {
        if (CM) break;   // 学び舎の階：机の列の席（carveCastle の seats）
        for (const [dx, dy] of [[-2, 0], [0, 0], [2, 0], [-1, 2], [1, 2]]) put(cx + dx, cy + dy, 'desk');
        break;
      }
      case 'chapel': put(cx, r.y + 1, 'altar') || put(cx, cy, 'altar'); break;
      case 'womb': put(cx, cy, 'core'); break;
      case 'milking': scatter(r, r.w * r.h >= 40 ? 3 : 2, 'pump'); break;
      case 'moan': scatter(r, 2, 'cbed'); break;
      default: break;
    }
  }
  for (const p of carved.seats) put(p.x, p.y, 'desk');
  return { wing, kindMap, rooms: out, marks, corridor: W.corridor ?? W.theme ?? null, theme: W.theme ?? null, reserved: carved.reserved ?? [] };
}

/**
 * 2〜6 階の地形の仕掛けと、立体の置き物（data/castleMaps.js の carve・props）
 *   pool：部屋のまん中に湯船（水面。見通しは通す）／pillars：肉の柱／desks：机の列（机の南のマスが、座る席）
 *   props：角・奥の壁ぞい・部屋の中に、壁のマスの置き物（大燭台・衣装棚・胸像・鳥籠・香炉・桶・本棚）
 * @returns {{ seats: {x,y}[], reserved: object[] }}
 */
function carveCastle({ w, h, tiles, deco, out, start, stairs, rnd, CM, taken, startRoom, closed }) {
  // 閉じた牢の中（地下牢の階）は、つながりを見ない
  const tryRoom = (W, H, T, D, fn) => tryRoomBase(W, H, T, D, fn, closed?.size ? () => closed : null);
  const seats = [];
  const busy = (x, y) => {
    const k = y * w + x;
    if (taken.has(k) || (x === start.x && y === start.y) || (stairs && x === stairs.x && y === stairs.y)) return true;
    // 扉・階段・始まりのとなりは、ふさがない
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx; const yy = y + dy;
      if (deco[yy * w + xx] === DECO.ROOMDOOR || (xx === start.x && yy === start.y) || (stairs && xx === stairs.x && yy === stairs.y)) return true;
    }
    return false;
  };
  const free = (x, y) => x > 0 && y > 0 && x < w - 1 && y < h - 1 && tiles[y * w + x] === TILE.FLOOR && !deco[y * w + x] && !busy(x, y) && !closed?.has(y * w + x);
  const plainRooms = out.filter((r) => !(startRoom && r.x === startRoom.x && r.y === startRoom.y));
  const reserved = [...plainRooms].filter((r) => !r.open).sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 2);   // 吹き抜け（の下）の広間は、高低差を置かない
  const isRes = (r) => reserved.includes(r);
  for (const r of plainRooms) {
    if (isRes(r)) continue;
    const cx = r.x + Math.floor(r.w / 2);
    const cy = r.y + Math.floor(r.h / 2);
    if (CM.carve === 'pool' && !r.atrium && r.w >= 7 && r.h >= 7) {
      // 湯船：ふちから 2 マス内側。まわりは歩ける
      tryRoom(w, h, tiles, deco, (set) => {
        for (let y = r.y + 2; y <= r.y + r.h - 3; y++) for (let x = r.x + 2; x <= r.x + r.w - 3; x++) {
          if (!free(x, y)) return false;
          set(x, y, TILE.WALL, DECO.WATER);
        }
        return true;
      });
    }
    if (CM.carve === 'pillars' && !r.atrium) {
      // 肉の柱：部屋の中に 2〜4 本（となり合わない）
      const n = 2 + Math.floor(rnd() * 3);
      for (let i = 0, made = 0; i < 20 && made < n; i++) {
        const x = r.x + 1 + Math.floor(rnd() * Math.max(1, r.w - 2));
        const y = r.y + 1 + Math.floor(rnd() * Math.max(1, r.h - 2));
        let near = false;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (tiles[(y + dy) * w + x + dx] === TILE.WALL) near = true;
        if (near || !free(x, y)) continue;
        if (tryRoom(w, h, tiles, deco, (set) => { set(x, y, TILE.WALL, DECO.NONE); return true; })) made += 1;
      }
    }
    if (CM.carve === 'desks' && !r.atrium && r.w >= 6 && r.h >= 5) {
      // 机の列：2 行おき。まん中の列と、両はしは通路
      for (let y = r.y + 1; y <= r.y + r.h - 3; y += 2) {
        const row = [];
        for (let x = r.x + 1; x <= r.x + r.w - 2; x++) if (x !== cx && free(x, y) && free(x, y + 1)) row.push(x);
        if (!row.length) continue;
        if (tryRoom(w, h, tiles, deco, (set) => { for (const x of row) set(x, y, TILE.WALL, DECO.DESK); return true; })) {
          for (const x of row) if (rnd() < 0.4) seats.push({ x, y: y + 1 });
        }
      }
    }
    // 立体の置き物
    for (const P of CM.props ?? []) {
      const d = DECO[P.deco];
      if (d == null) continue;
      if (r.atrium && P.where !== 'corner') continue;   // 上の階の吹き抜けの広間：まわりの回廊をふさがない（角だけ）
      const spots = [];
      if (P.where === 'corner') spots.push({ x: r.x, y: r.y }, { x: r.x + r.w - 1, y: r.y }, { x: r.x, y: r.y + r.h - 1 }, { x: r.x + r.w - 1, y: r.y + r.h - 1 });
      else if (P.where === 'wall') for (let x = r.x + 1; x < r.x + r.w - 1; x++) spots.push({ x, y: r.y });
      else for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) spots.push({ x, y });
      shuffle(spots, rnd);
      // 部屋の中：壁から離れたマスを先に（牢の列などで無ければ、壁ぎわでも）
      const nearWall = (p) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => tiles[(p.y + dy) * w + p.x + dx] === TILE.WALL);
      if (P.where === 'inner') spots.sort((a, b) => nearWall(a) - nearWall(b));
      let made = 0;
      for (const p of spots) {
        if (made >= (P.per ?? 1)) break;
        if (!free(p.x, p.y) || shutsMouth(r, w, tiles, p.x, p.y)) continue;   // 部屋の口には置かない（2026-12-31）
        if (tryRoom(w, h, tiles, deco, (set) => { set(p.x, p.y, TILE.WALL, d); return true; })) made += 1;
      }
    }
    void cy;
  }
  return { seats, reserved };
}

/**
 * 立体構造のためにあけておいた部屋（reserved）にも、高低差を足したあとで置き物を置く（2026-12-05）
 *   平らな床（高さ 0）で、まわり 8 マスも平らで、段・梯子・印のとなりでないマスだけ。つながりは保つ
 */
export function castlePropsAfterRelief({ w, h, tiles, deco, castle, height, start, stairs, rnd, closed = null, busy = null }) {
  const CM = castle?.theme ? CASTLE_MAPS[castle.theme] : null;
  if (!CM?.props?.length || !castle.reserved?.length) return 0;
  const H = (x, y) => height?.[y * w + x] ?? 0;
  const markAt = new Set(castle.marks.map((m) => m.y * w + m.x));
  const flat = (x, y) => {
    if (x <= 0 || y <= 0 || x >= w - 1 || y >= h - 1) return false;
    const k = y * w + x;
    if (tiles[k] !== TILE.FLOOR || deco[k] || H(x, y) || markAt.has(k) || closed?.has(k) || busy?.has(k)) return false;   // busy：女の子・呼び鈴などの場所（2026-12-29。前は、棚の中に女の子がいることがあった）
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx; const yy = y + dy; const kk = yy * w + xx;
      if (H(xx, yy) || deco[kk] === DECO.STEPS || deco[kk] === DECO.LADDER || deco[kk] === DECO.ROOMDOOR) return false;
      if ((xx === start.x && yy === start.y) || (stairs && xx === stairs.x && yy === stairs.y)) return false;
    }
    return true;
  };
  let made = 0;
  for (const r of castle.reserved) {
    for (const P of CM.props) {
      const d = DECO[P.deco];
      if (d == null) continue;
      const spots = [];
      if (P.where === 'corner') spots.push({ x: r.x, y: r.y }, { x: r.x + r.w - 1, y: r.y }, { x: r.x, y: r.y + r.h - 1 }, { x: r.x + r.w - 1, y: r.y + r.h - 1 });
      else if (P.where === 'wall') for (let x = r.x + 1; x < r.x + r.w - 1; x++) spots.push({ x, y: r.y });
      else for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) spots.push({ x, y });
      shuffle(spots, rnd);
      let n = 0;
      for (const q of spots) {
        if (n >= (P.per ?? 1)) break;
        if (!flat(q.x, q.y) || shutsMouth(r, w, tiles, q.x, q.y)) continue;
        if (tryRoomBase(w, h, tiles, deco, (set) => { set(q.x, q.y, TILE.WALL, d); return true; }, closed?.size ? () => closed : null)) { n += 1; made += 1; }
      }
    }
  }
  return made;
}

/** そのマスの部屋（CASTLE_ROOMS の項目。廊下なら null） */
export function castleRoomOf(castle, w, x, y) {
  const k = castle?.kindMap?.[y * w + x] ?? 0;
  return k ? CASTLE_ROOMS[k - 1] : null;
}

const mixOk = (sp, weights) => Boolean(ENEMIES_BY_ID[sp] && !ENEMIES_BY_ID[sp].boss && !ENEMIES_BY_ID[sp].unique && !ENEMIES_BY_ID[sp].npcOnly && !ENEMIES_BY_ID[sp].cloneSpawn && (weights?.[sp] ?? 1) > 0);
/**
 * 部屋が得意な子と、組をそろえる
 *   weights：その地図の顔ぶれ（子 → 出やすさ）・combos：その地図でそろう組（はじめが、看板の組。battle/castleCall.js）・sigN：かならずそろえる組の数
 */
export function castleMix({ enemySpawns, castle, w, rnd, ri, MX = {}, weights = null, combos = [], sigN = 0 }) {
  const roomOf = (s) => castleRoomOf(castle, w, s.x, s.y)?.id ?? null;
  const free = (s) => !s.comboId && !s.role;
  const cast = Object.keys(weights ?? {}).filter((sp) => mixOk(sp, weights));
  const suits = (sp, room) => CASTLE_ROOM_LINEAGES[room]?.includes(lineageOf(sp)) ?? false;
  for (const s of enemySpawns) {
    const fav = cast.filter((sp) => suits(sp, roomOf(s)));
    if (free(s) && fav.length && rnd() < (MX.favChance ?? CASTLE_FAV_CHANCE)) s.species = fav[ri(0, fav.length - 1)];
  }
  let made = 0;
  const place = (c, s) => {
    const pack = 950 + made;
    const mates = enemySpawns.filter((o) => o !== s && o.pk != null && o.pk === s.pk && free(o));
    c.members.forEach((sp, i) => {
      const t = i === 0 ? s : mates[i - 1] ?? null;
      if (t) Object.assign(t, { species: sp, comboId: c.id, pack });
      else enemySpawns.push({ x: s.x, y: s.y, species: sp, extra: true, comboId: c.id, pack });
    });
    made += 1;
  };
  // 看板の組（2026-12-05）：その地図では、はじめの sigN 組は必ず
  const can = combos.map((id) => COMBO_BY_ID2[id]).filter((c) => c && c.members.every((sp) => mixOk(sp, weights)));
  for (const c of can.slice(0, sigN)) {
    const slots = enemySpawns.filter(free);
    if (!slots.length) break;
    place(c, slots[ri(0, slots.length - 1)]);
  }
  const roomMax = made + (MX.comboMax ?? 1);
  for (const s of shuffle(enemySpawns.filter(free), rnd)) {
    if (made >= roomMax) break;
    if (!free(s)) continue;
    const room = roomOf(s);
    const here = [...new Set([...(CASTLE_COMBOS[room] ?? []).map((id) => COMBO_BY_ID2[id]).filter((c) => c && c.members.every((sp) => mixOk(sp, weights))), ...can.filter((c) => c.members.some((sp) => suits(sp, room)))])];
    if (!here.length || rnd() >= (MX.comboChance ?? 0.35)) continue;
    place(here[ri(0, here.length - 1)], s);
  }
}
