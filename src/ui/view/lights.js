// File: src/ui/view/lights.js
// DungeonView のメソッド：明かり（暗い所と灯り）・シャンデリア・階段の光
import { viewZoom } from '../viewZoom.js';
import { liftAt, levelH, levelAt, stairAt, hasLevels, inUnder } from '../../dungeon/levels.js';
import { persp } from '../perspective.js';
import { shrineWallAt, shrineRooms, shrineRoomAt } from '../shrine3d.js';
import { manorNoTorch } from '../manor3d.js';
import { meltAt } from '../wallMelt.js';
import { voidLights } from '../voidScenery.js';
import { spanAt } from '../span3d.js';
import { chasmAt } from '../stage1Craft.js';
import { campLights } from '../lampSources.js';
import { throneLights } from '../throne3d.js';
import { hearthLights } from '../fireplace3d.js';
import { drumLights } from '../life/drum.js';
import { windowLights } from '../windowLight.js';
import { deskLampSpot } from '../library3d.js';
import { roomsOfKind } from '../room3dKit.js';
import { GLASS_COLS } from '../chapel3d.js';
import { gardenLampSpot } from '../garden3d.js';
import { runeCenterAt, CAULDRON_H } from '../lab3d.js';
import { GCLOCK_FACE_H } from '../clock3d.js';
import { PIANO_GLOW_H } from '../music3d.js';
import { kitchenStoveAt, COUNTER_H } from '../kitchen3d.js';
import { diningCandleAt, DINING_TABLE_H } from '../dining3d.js';
import { ballroomSpots } from '../ballroom3d.js';
import { gpuWeakCache } from '../gpuReset.js';
import { TILE, DECO } from '../../dungeon/tiles.js';
import { shaftLights } from '../realism/shafts.js';
import { underLampLights, waterLights } from '../realism/mirrors.js';
import { torchAt } from '../stone/walls.js';
import { drawStairwellPersp } from '../stone/gpu.js';
import { meltLayer } from '../meltLayer.js';
import { domainCovers } from '../domain/cover.js';
import { isAcademy } from '../academy3d.js';
import { frontWall } from '../academy/rooms.js';
import { shroomGlow, shroomSize } from '../terrains/shroom.js';

/** ワールドの点（高さ h）が、手前の背の高い壁に隠れる度合い（0〜1）：溶けている壁は、溶けたぶんだけ透ける。H：壁の高さ（2026-12-31。学園の窓の光） */
function wallCover(map, T, H, camX, camY, wx, wy, h) {
  const q = persp.ground(wx - camX, wy - camY, h);
  let keep = 1;
  for (let y = Math.floor(wy / T + 0.02), n = 0; n < 14 && y < map.h; y++, n++) {
    const a = persp.ground(0, y * T - camY, H), x = Math.floor(((q.x - a.x) / a.s + camX) / T);   // その行で、視線が通るマス
    if (q.y < a.y) break;   // ここから手前の壁は、もう低くて届かない
    if (x < 0 || x >= map.w) continue;
    const i = y * map.w + x;
    if (map.tiles[i] !== TILE.WALL || (map.deco[i] && map.deco[i] !== DECO.BBOARD) || q.y > persp.ground(0, (y + 1) * T - camY, 0).y) continue;
    keep *= 1 - meltAt(q.x, q.y, y, 0);
  }
  return 1 - keep;
}

/** 学園の灯りが見えない度合い：手前の壁に隠れた所と、主人公より手前の、無地にした壁の窓・貼り紙（bare。ui/academy/rooms.js の frontWall） */
export const academyCover = (map, T, H, camX, camY, hero) => (wx, wy, h, bare = true) => Math.max(h && bare ? frontWall(Math.round(wy / T) - 1, hero) : 0, wallCover(map, T, H, camX, camY, wx, wy, h));

/** キャラの手もとの明かりの要る度合い（0〜1）：まわりが暗いほど要る（2026-12-24） */
const lightNeed = (A, cellarK) => { const m = (A.amb[0] + A.amb[1] + A.amb[2]) / 3; return Math.max(cellarK, A.indoor ? 0.75 : 0.08, Math.min(1, (214 - m) / 52)); };

const chandelierCache = gpuWeakCache();
function chandeliersOf(map, towers, PC) {
  let list = chandelierCache.get(map);
  if (list) return list;
  list = [];
  // 2026-12-18：高い塔・空中回廊（5 段より高い所・橋）のそばには吊らない（前は、橋の床より低いシャンデリアの鎖が、橋と塔の上の主人公の前を貫いていた）
  const high = (cx, cy, rad = 2) => {
    if (!towers || !hasLevels(map)) return false;   // ダンジョン（ステージ 1 の作りこみの地形）だけ。屋敷・淫魔城の回廊のシャンデリアは、そのまま
    for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
      const x = cx + dx;
      const y = cy + dy;
      if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
      if (levelAt(map, x, y) >= 5 || spanAt(map, x, y)) return true;
    }
    return false;
  };
  // 台の上に吊るときは、台の高さぶん上へ（2026-12-28。前は、台の上に立つと、輪が体をまたいでいた）
  const RH = levelH(map, PC);
  const base = (cx, cy) => {
    if (!hasLevels(map)) return 0;
    let m = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (map.inBounds(cx + dx, cy + dy)) m = Math.max(m, levelAt(map, cx + dx, cy + dy));
    return m * RH;
  };
  if (map.mansionLook === 'garden' || map.mansionLook === 'shrine' || (map.stageId === 'dungeon' && (map.terrain === 'aqueduct' || map.terrain === 'fungus'))) { chandelierCache.set(map, list); return list; }   // 屋根の無い中庭（2026-12-31：夜空から下がっていた）
  for (const hl of map.halls ?? []) if (!high(hl.cx, hl.cy, 7)) list.push({ cx: hl.cx, cy: hl.cy, hall: true, H: (WH) => Math.min(WH * 1.35, 250) });
  // 淫魔城の吹き抜け（2026-12-08）：上の階の天井から、吹き抜けを貫いて吊る大シャンデリア。
  //   下の階からは高く（天井の無い広間の、はるか上）、上の階からは、回廊の床より少し下（穴の中に下がっている）に見える
  for (const r of map.rooms ?? []) {
    if (!r.openAbove) continue;
    const cx = r.x + Math.floor(r.w / 2);
    const cy = r.y + Math.floor(r.h / 2);
    if (cx < 0 || cy < 0 || cx >= map.w || cy >= map.h) continue;
    if (Math.min(r.w, r.h) - 4 < 4) continue;   // 細い吹き抜けには吊らない（穴が小さく、シャンデリアで埋まる）。下の階は、ふつうのシャンデリア（下の繰り返し）
    if (r.atrium) list.push({ cx, cy, hall: true, big: true, atrium: 'upper', H: r.atriumBridge ? (WH) => Math.min(WH * 1.2, 220) : () => -26 });
    else if (map.tiles[cy * map.w + cx] !== TILE.WALL) list.push({ cx, cy, hall: true, big: true, atrium: 'lower', H: (WH) => Math.min(WH * 1.6, 290) });
  }
  for (const r of map.rooms ?? []) {
    if (r.openAbove && Math.min(r.w, r.h) - 4 >= 4) continue;
    if (r.atrium) continue;   // 上の階の細い吹き抜け：まん中は穴
    if (!(r.w >= 5 && r.h >= 4) || r.mansionKind === 'shrine' || r.mansionKind === 'library' || r.mansionKind === 'bath' || r.mansionKind === 'chapel' || r.mansionKind === 'garden' || r.mansionKind === 'greenhouse' || r.mansionKind === 'music' || r.mansionKind === 'kitchen' || r.mansionKind === 'laundry' || r.mansionKind === 'lab' || r.mansionKind === 'clock' || r.mansionKind === 'dorm' || r.mansionKind === 'punish') continue;   // 狐の社は中庭（空）・書庫はランプ・大浴場は湯の光：シャンデリアは無い（2026-12-03）
    const cx = Math.floor(r.x + r.w / 2);
    const cy = Math.floor(r.y + r.h / 2);
    if (cx < 0 || cy < 0 || cx >= map.w || cy >= map.h || map.tiles[cy * map.w + cx] === TILE.WALL) continue;
    if (list.some((o) => Math.abs(o.cx - cx) + Math.abs(o.cy - cy) < 5) || high(cx, cy, Math.ceil(Math.max(r.w, r.h) / 2))) continue;   // 部屋の中に塔・橋があれば吊らない
    list.push({ cx, cy, hall: false, H: (WH) => Math.min(WH * 1.08, 210) });
  }
  // ボスの席の前（2026-12-31）：まん中に吊ると、手前から見たときに、輪がボスの顔と名札に重なる。道の左右に 1 つずつ、分けて吊る
  const S = map.bossSpot;
  if (S) {
    const front = list.filter((c) => !c.atrium && Math.abs(c.cx - S.x) <= 3 && c.cy - S.y >= -2 && c.cy - S.y <= 9);
    if (front.length) {
      list = list.filter((c) => !front.includes(c));
      const clear = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (map.tileAt(x + dx, y + dy) !== TILE.FLOOR) return false; return true; };
      for (const s of [-1, 1]) {
        const at = [5, 6, 4, 7].flatMap((dx) => [4, 3, 5, 2, 6].map((dy) => ({ x: S.x + s * dx, y: S.y + dy }))).find((q) => clear(q.x, q.y));
        if (at) list.push({ cx: at.x, cy: at.y, hall: front[0].hall, H: front[0].H });
      }
    }
  }
  for (const c of list) if (!c.atrium) c.up = base(c.cx, c.cy);
  chandelierCache.set(map, list);
  return list;
}

/** 明かり・シャンデリア・階段の光 */
export const lightMethods = {
  /** キャラのまわりの、やわらかい明かり（2026-12-24）：どんな時刻・場所でも、キャラの姿と顔が、闇に沈まない */
  unitLights(exp, rows, camX, camY, out, A) {
    const T = this.B.tile.size;
    const map = exp.map;
    const k = viewZoom.k;
    const need = lightNeed(A, this.cellarK ?? 0);
    for (const list of rows.values()) for (const d of list) {
      if (d.unit === exp.hero || d.unit.kind === 'prop') continue;
      const hf = map.height ? this.unitLift(map, d) : 0;   // 段の途中でも、体のとおり（2026-12-29）
      const q = viewZoom.zoomOnly(persp.ground(d.feet.x - camX, d.feet.y - camY, hf + 46));
      out.push({ x: q.x, y: q.y, r: T * 1.15 * q.s * k, ry: T * 1.35 * q.s * k, i: (A.outdoor ? 0.5 : 0.56) * need, col: '255,234,240', glow: 0 });
    }
  },

  /** 屋敷の高窓の月明かり */
  windowLights({ map, exp, xa, xb, ya, yb, WH, time, T, out, at, k, camX = 0, camYt = 0 }) {
    // 屋敷の高窓（2026-12-08。dungeon/mansionRooms.mansionFloorDecor）：窓の手前の床に、青白い月の光
    const mw = this._atmos ? null : exp?.mansion?.decor?.windows;   // 2026-12-24：窓の光は windowLights が、時刻の色で
    if (map.camp && this._atmos) for (const L of campLights(map, { T, at, k, time })) out.push(L);   // 拠点の浮島：星の火・三日月の灯り・夢の門（2026-12-24・28）
    const seen = exp?.base && exp.baseRoom === 'gallery' ? exp.baseFacing() : null;   // 面影の間：向いている立ち姿に、上からのやわらかい光（2026-12-31）
    if (seen?.kind === 'statue') for (const [h, r, ry, i, glow] of [[0, 1.2, 0.8, 0.55, 0.08], [64, 1.1, 1.9, 0.5, 0.05]]) {
      const q = at((seen.tx + 0.5) * T, (seen.ty + 0.8) * T, h);
      out.push({ x: q.x, y: q.y, r: T * r * q.s * k, ry: T * ry * q.s * k, i, col: '255,226,238', glow });
    }
    if (this._wins) for (const L of windowLights(map, this._atmos, this._wins, { T, xa, xb, ya, yb, at, k, ...(isAcademy(map.terrain) && { cover: academyCover(map, T, (this.B.render.persp.cityWallH ?? 236) * 0.85, camX, camYt, this.heroPos) }) })) out.push(L);
    if (mw?.size) for (const wi of mw) {
      const x = wi % map.w; const y = Math.floor(wi / map.w);
      if (x < xa - 2 || x > xb + 2 || y < ya - 2 || y > yb + 1 || !map.explored[wi]) continue;
      const dim = map.visible[wi] ? 1 : 0.6;
      const f = at(x * T + T / 2, (y + 2) * T);
      out.push({ x: f.x, y: f.y, r: T * 2.1 * f.s * k, ry: T * 1.6 * f.s * k, i: 0.85 * dim, col: '170,180,255', glow: 0.1 * dim });
      const wg = at(x * T + T / 2, (y + 1) * T, Math.min(WH * 0.55, 100));   // 窓のまわりの壁
      out.push({ x: wg.x, y: wg.y, r: T * 1.3 * wg.s * k, i: 0.6 * dim, col: '180,190,255', glow: 0.12 * dim });
    }
  },

  /** 狐の社の明かり */
  shrineLights({ map, exp, xa, xb, ya, yb, time, T, out, at, k }) {
    // 狐の社（中庭。2026-12-03）：月の明かり（部屋ぜんぶを淡く）・石灯籠の灯・鳥居の足もとの朱の光
    for (const r of shrineRooms(exp)) {
      if (r.y + r.h < ya - 2 || r.y > yb + 2 || r.x + r.w < xa - 4 || r.x > xb + 4) continue;
      if (!map.explored[(r.y + (r.h >> 1)) * map.w + r.x + (r.w >> 1)]) continue;
      const m = at((r.x + r.w / 2) * T, (r.y + r.h / 2) * T);
      const R = T * Math.max(r.w, r.h) * 0.62 * m.s * k;
      out.push({ x: m.x, y: m.y, r: R, ry: R * 0.62, i: 0.75, col: '205,220,255', glow: 0.06 });
    }
    for (let y = Math.max(0, ya - 2); y <= Math.min(map.h - 1, yb + 1); y++) {
      for (let x = Math.max(0, xa - 3); x <= Math.min(map.w - 1, xb + 3); x++) {
        const i = y * map.w + x;
        const d = map.deco[i];
        if (!map.explored[i] || (d !== DECO.LANTERN && d !== DECO.TORII)) continue;
        if (d === DECO.TORII && !shrineRoomAt(exp, x, y)) continue;
        const dim = map.visible[i] ? 1 : 0.6;
        const flick = 1 + 0.07 * Math.sin(time * 7 + x * 13 + y);
        const lift = Math.max(0, liftAt(map, x, y, this.B.render.persp));   // 2026-12-03：高台の上の石灯籠は、自分のマスに高さがある
        const f = at(x * T + T / 2, y * T + T / 2, lift);
        if (d === DECO.LANTERN) {
          out.push({ x: f.x, y: f.y, r: T * 2.4 * f.s * k * flick, ry: T * 1.3 * f.s * k * flick, i: 0.9 * dim, col: '255,170,100', glow: 0.14 * dim });
          const w = at(x * T + T / 2, y * T + T / 2, lift + 72);
          out.push({ x: w.x, y: w.y, r: T * 1.2 * w.s * k * flick, i: 0.8 * dim, col: '255,200,130', glow: 0.22 * dim });
        } else out.push({ x: f.x, y: f.y, r: T * 2.2 * f.s * k, ry: T * 1.0 * f.s * k, i: 0.7 * dim, col: '255,130,100', glow: 0.1 * dim });
      }
    }
  },

  /** 書庫のランプ */
  /** 光るきのこの洞の灯り（2026-12-31。ui/terrains/shroom.js）：足もとの床と、かさ */
  shroomLights({ map, xa, xb, ya, yb, time, T, out, at, k }) {
    const RH = levelH(map, this.B.render.persp);
    for (const c of map.columns.values()) {
      if (c.style !== 'glowShroom' || c.x < xa - 4 || c.x > xb + 4 || c.y < ya - 2 || c.y > yb + 3) continue;
      const i = c.y * map.w + c.x;
      if (!map.explored[i]) continue;
      const s = shroomSize(c), h0 = Math.max(0, map.height?.[i] ?? 0) * RH, a = (map.visible[i] ? 1 : 0.6) * (0.94 + 0.06 * Math.sin(time * 0.8 + c.x * 2.1 + c.y)), col = shroomGlow(c.v), f = at((c.x + 0.5) * T, (c.y + 0.6) * T, h0), q = at((c.x + 0.5) * T, (c.y + 0.5) * T, h0 + 110 * s);
      out.push({ x: f.x, y: f.y, r: T * 3.6 * s * f.s * k, ry: T * 2.2 * s * f.s * k, i: a, col, glow: 0.16 * a });
      out.push({ x: q.x, y: q.y, r: T * 1.9 * s * q.s * k, i: 0.8 * a, col, glow: 0.14 * a });
    }
  },
  libraryLights({ map, exp, xa, xb, ya, yb, T, out, at, k }) {
    // 書庫（2026-12-03）：読書机の緑のランプ（暖かい光）・本棚の列のあいだの、うすい暖色
    for (let y = Math.max(0, ya - 2); y <= Math.min(map.h - 1, yb + 1); y++) {
      for (let x = Math.max(0, xa - 3); x <= Math.min(map.w - 1, xb + 3); x++) {
        const i = y * map.w + x;
        if (!map.explored[i] || map.deco[i] !== DECO.DESK) continue;
        const dim = map.visible[i] ? 1 : 0.6;
        const L = deskLampSpot(x, y, T);
        const f = at(x * T + T / 2, y * T + T / 2);
        let run = 0;
        while (x - run > 0 && map.deco[i - run - 1] === DECO.DESK) run++;
        if (run % 3 === (map.deco[i - run + 1] === DECO.DESK ? 1 : 0)) out.push({ x: f.x, y: f.y, r: T * 3.4 * f.s * k, ry: T * 2.0 * f.s * k, i: 1 * dim, col: '255,200,130', glow: 0.16 * dim });   // 並んだ机は、3 つで 1 つの光（2026-12-31：重なって、床が白く飛んでいた）
        const w = at(L.wx, L.wy, L.h);
        out.push({ x: w.x, y: w.y, r: T * 1.4 * w.s * k, i: 0.7 * dim, col: '255,220,160', glow: 0.14 * dim });
      }
    }
    for (const r of roomsOfKind(exp, 'library')) {
      if (r.y + r.h < ya - 2 || r.y > yb + 2 || r.x + r.w < xa - 4 || r.x > xb + 4) continue;
      if (!map.explored[(r.y + (r.h >> 1)) * map.w + r.x + (r.w >> 1)]) continue;
      const m = at((r.x + r.w / 2) * T, (r.y + r.h / 2) * T);
      const R = T * Math.max(r.w, r.h) * 0.5 * m.s * k;
      out.push({ x: m.x, y: m.y, r: R, ry: R * 0.6, i: 0.55, col: '255,190,140', glow: 0.04 });
    }
  },

  /** 大浴場の、湯の光 */
  bathLights({ map, exp, xa, xb, ya, yb, time, T, out, at, k }) {
    // 大浴場（2026-12-03）：湯の桃色の光（部屋ぜんぶ）と、湯船のところどころの揺らめき
    for (const r of roomsOfKind(exp, 'bath')) {
      if (r.y + r.h < ya - 2 || r.y > yb + 2 || r.x + r.w < xa - 4 || r.x > xb + 4) continue;
      if (!map.explored[(r.y + (r.h >> 1)) * map.w + r.x + (r.w >> 1)]) continue;
      const m = at((r.x + r.w / 2) * T, (r.y + r.h / 2) * T);
      const R = T * Math.max(r.w, r.h) * 0.6 * m.s * k;
      out.push({ x: m.x, y: m.y, r: R, ry: R * 0.62, i: 0.85, col: '255,170,215', glow: 0.1 });
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
        const i = y * map.w + x;
        if (map.deco[i] !== DECO.WATER || map.tiles[i] !== TILE.WALL || (x * 7 + y * 3) % 5 !== 0 || !map.explored[i]) continue;
        const sh = 1 + 0.12 * Math.sin(time * 1.7 + x * 1.3 + y);
        const f = at(x * T + T / 2, y * T + T / 2);
        out.push({ x: f.x, y: f.y, r: T * 1.5 * f.s * k * sh, ry: T * 0.9 * f.s * k * sh, i: 0.55 * (map.visible[i] ? 1 : 0.6), col: '255,150,205', glow: 0.12 });
      }
    }
  },

  /** 礼拝堂・庭園・温室の光 */
  chapelLights({ map, exp, xa, xb, ya, yb, T, out, at, k }) {
    // 礼拝堂（2026-12-03）：ステンドグラスの色の光（床）・祭壇の灯・部屋の、うすい青紫
    // 庭園（2026-12-03）：月の明かり（部屋ぜんぶ）・街灯の暖かい灯
    for (const kind of ['chapel', 'garden', 'greenhouse']) for (const r of roomsOfKind(exp, kind)) {
      if (r.y + r.h < ya - 2 || r.y > yb + 2 || r.x + r.w < xa - 4 || r.x > xb + 4) continue;
      if (!map.explored[(r.y + (r.h >> 1)) * map.w + r.x + (r.w >> 1)]) continue;
      const m = at((r.x + r.w / 2) * T, (r.y + r.h / 2) * T);
      const R = T * Math.max(r.w, r.h) * 0.6 * m.s * k;
      out.push({ x: m.x, y: m.y, r: R, ry: R * 0.62, i: kind === 'chapel' ? 0.6 : 0.8, col: kind === 'garden' ? '200,215,255' : kind === 'greenhouse' ? '200,240,220' : '190,170,255', glow: kind === 'greenhouse' ? 0.08 : 0.05 });
    }
    for (let y = Math.max(0, ya - 2); y <= Math.min(map.h - 1, yb + 1); y++) {
      for (let x = Math.max(0, xa - 3); x <= Math.min(map.w - 1, xb + 3); x++) {
        const i = y * map.w + x;
        const d = map.deco[i];
        if (!map.explored[i] || (d !== DECO.GLASS && d !== DECO.ALTAR && d !== DECO.GLAMP && d !== DECO.CANDELA)) continue;
        const dim = map.visible[i] ? 1 : 0.6;
        const f = at(x * T + T / 2, y * T + T / 2);
        if (d === DECO.GLASS) {
          const col = GLASS_COLS[(x * 7 + y * 3) % GLASS_COLS.length];
          out.push({ x: f.x, y: f.y, r: T * 1.3 * f.s * k, ry: T * 0.9 * f.s * k, i: 0.5 * dim, col, glow: 0.14 * dim });
        } else if (d === DECO.CANDELA) {
          out.push({ x: f.x, y: f.y, r: T * 3.0 * f.s * k, ry: T * 1.8 * f.s * k, i: 0.95 * dim, col: '255,200,140', glow: 0.14 * dim });
          const w = at(x * T + T / 2, y * T + T / 2, 110);
          out.push({ x: w.x, y: w.y, r: T * 1.4 * w.s * k, i: 0.85 * dim, col: '255,220,170', glow: 0.24 * dim });
        } else if (d === DECO.ALTAR) {
          out.push({ x: f.x, y: f.y, r: T * 3.2 * f.s * k, ry: T * 1.8 * f.s * k, i: 0.95 * dim, col: '255,170,210', glow: 0.16 * dim });
          const w = at(x * T + T / 2, y * T + 28, 74);
          out.push({ x: w.x, y: w.y, r: T * 1.3 * w.s * k, i: 0.8 * dim, col: '255,150,200', glow: 0.22 * dim });
        } else {
          const L = gardenLampSpot(x, y, T);
          out.push({ x: f.x, y: f.y, r: T * 3.4 * f.s * k, ry: T * 2.0 * f.s * k, i: 0.95 * dim, col: '255,200,140', glow: 0.14 * dim });
          const w = at(L.wx, L.wy, L.h);
          out.push({ x: w.x, y: w.y, r: T * 1.3 * w.s * k, i: 0.85 * dim, col: '255,220,160', glow: 0.24 * dim });
        }
      }
    }
  },

  /** 音楽室・食堂など、部屋の灯 */
  roomLights({ map, exp, xa, xb, ya, yb, T, out, at, k }) {
    // 音楽室（2026-12-03）：月の青紫の光（部屋ぜんぶ）・ピアノのまわりの桃色の灯
    // 大食堂（2026-12-03）：テーブルの燭台の暖かい灯（部屋ぜんぶに、うすい暖色）
    // 厨房（2026-12-03）：かまどの火の灯・部屋の暖かい白。洗濯場：窓からの昼の光
    // 研究室（2026-12-03）：大釜の火・魔法陣の光・うすい紫。時計塔：琥珀色の灯と、柱時計の文字盤
    // 肖像画の回廊（2026-12-03）：額ごとの、上からの絵の灯。メイドの寮：あたたかい桃色の灯
    const gc = exp.mansion?.gclock;   // 玄関の広間・肖像画の回廊の柱時計（2026-12-31）：文字盤の灯り
    if (gc && map.explored[gc.y * map.w + gc.x] && gc.x >= xa - 2 && gc.x <= xb + 2 && gc.y >= ya - 2 && gc.y <= yb + 1) {
      const w = at(gc.x * T + T / 2, gc.y * T + T / 2 + 6, GCLOCK_FACE_H), dim = map.visible[gc.y * map.w + gc.x] ? 1 : 0.6;
      out.push({ x: w.x, y: w.y, r: T * w.s * k, i: 0.6 * dim, col: '255,220,160', glow: 0.18 * dim });
    }
    for (const kind of ['music', 'dining', 'kitchen', 'laundry', 'lab', 'clock', 'portrait', 'dorm', 'punish']) for (const r of roomsOfKind(exp, kind)) {
      if (r.y + r.h < ya - 2 || r.y > yb + 2 || r.x + r.w < xa - 4 || r.x > xb + 4) continue;
      if (!map.explored[(r.y + (r.h >> 1)) * map.w + r.x + (r.w >> 1)]) continue;
      const m = at((r.x + r.w / 2) * T, (r.y + r.h / 2) * T);
      const R = T * Math.max(r.w, r.h) * 0.6 * m.s * k;
      out.push({ x: m.x, y: m.y, r: R, ry: R * 0.62, i: kind === 'music' ? 0.6 : kind === 'kitchen' ? 0.85 : kind === 'laundry' ? 0.95 : kind === 'lab' ? 0.55 : kind === 'clock' ? 0.65 : kind === 'portrait' ? 0.35 : kind === 'dorm' ? 0.85 : kind === 'punish' ? 0.6 : 0.5, col: kind === 'music' ? '180,160,255' : kind === 'kitchen' ? '255,225,200' : kind === 'laundry' ? '225,240,255' : kind === 'lab' ? '190,150,255' : kind === 'clock' ? '255,200,130' : kind === 'dorm' ? '255,200,210' : kind === 'punish' ? '255,90,170' : '255,190,150', glow: kind === 'laundry' ? 0.08 : 0.05 });
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
        const i = y * map.w + x;
        if (kind === 'lab' && map.explored[i] && map.deco[i] === DECO.RUNE && runeCenterAt(map, x, y)) {
          const f = at(x * T + T / 2, y * T + T / 2);
          out.push({ x: f.x, y: f.y, r: T * 2.4 * f.s * k, ry: T * 1.5 * f.s * k, i: 0.8 * (map.visible[i] ? 1 : 0.6), col: '220,140,255', glow: 0.16 });
        }
        if (!map.explored[i] || map.tiles[i] !== TILE.WALL) continue;
        const dim = map.visible[i] ? 1 : 0.6;
        if (kind === 'lab' && map.deco[i] === DECO.CAULDRON) {
          const f = at(x * T + T / 2, y * T + T / 2);
          out.push({ x: f.x, y: f.y, r: T * 2.8 * f.s * k, ry: T * 1.7 * f.s * k, i: 0.9 * dim, col: '255,140,190', glow: 0.16 * dim });
          const w = at(x * T + T / 2, y * T + T / 2, CAULDRON_H + 10);
          out.push({ x: w.x, y: w.y, r: T * 1.2 * w.s * k, i: 0.6 * dim, col: '255,170,220', glow: 0.2 * dim });
          continue;
        }
        if (kind === 'portrait' && map.deco[i] === DECO.PORTRAIT && y + 1 < map.h && map.tiles[i + map.w] !== TILE.WALL) {
          const f = at(x * T + T / 2, (y + 1) * T + T * 0.4);
          out.push({ x: f.x, y: f.y, r: T * 1.6 * f.s * k, ry: T * 1.0 * f.s * k, i: 0.75 * dim, col: '255,215,170', glow: 0.12 * dim });
          continue;
        }
        if (kind === 'punish' && map.deco[i] === DECO.HCAGE) {
          const f = at(x * T + T / 2, y * T + T / 2);
          out.push({ x: f.x, y: f.y, r: T * 2.2 * f.s * k, ry: T * 1.3 * f.s * k, i: 0.7 * dim, col: '255,120,190', glow: 0.14 * dim });
          continue;
        }
        if (kind === 'clock' && map.deco[i] === DECO.GCLOCK) {
          const w = at(x * T + T / 2, y * T + T / 2 + 6, GCLOCK_FACE_H);
          out.push({ x: w.x, y: w.y, r: T * 1.0 * w.s * k, i: 0.6 * dim, col: '255,220,160', glow: 0.18 * dim });
          continue;
        }
        if (kind === 'music' && map.deco[i] === DECO.PIANO && map.decoAt?.(x - 1, y) !== DECO.PIANO) {
          const pr = map.decoAt?.(x + 1, y) === DECO.PIANO;
          const f = at((x + (pr ? 1 : 0.5)) * T, y * T + T / 2);
          out.push({ x: f.x, y: f.y, r: T * 3 * f.s * k, ry: T * 1.8 * f.s * k, i: 0.8 * dim, col: '255,150,210', glow: 0.14 * dim });
          const w = at((x + (pr ? 1 : 0.5)) * T, y * T + T / 2, PIANO_GLOW_H);
          out.push({ x: w.x, y: w.y, r: T * 1.4 * w.s * k, i: 0.6 * dim, col: '230,190,255', glow: 0.2 * dim });
        } else if (kind === 'music' && map.deco[i] === DECO.HARP) {
          const f = at(x * T + T / 2, y * T + T / 2);
          out.push({ x: f.x, y: f.y, r: T * 2 * f.s * k, ry: T * 1.2 * f.s * k, i: 0.6 * dim, col: '255,200,230', glow: 0.12 * dim });
        } else if (kind === 'kitchen' && kitchenStoveAt(map, x, y)) {
          const f = at(x * T + T / 2, y * T + T);
          out.push({ x: f.x, y: f.y, r: T * 2.6 * f.s * k, ry: T * 1.5 * f.s * k, i: 0.9 * dim, col: '255,150,110', glow: 0.16 * dim });
          const w = at(x * T + T / 2, y * T + T / 2, COUNTER_H + 20);
          out.push({ x: w.x, y: w.y, r: T * 1.2 * w.s * k, i: 0.6 * dim, col: '255,170,200', glow: 0.18 * dim });
        } else if (kind === 'dining' && diningCandleAt(map, x, y)) {
          const f = at(x * T + T / 2, y * T + T / 2);
          out.push({ x: f.x, y: f.y, r: T * 3 * f.s * k, ry: T * 1.8 * f.s * k, i: 0.9 * dim, col: '255,200,140', glow: 0.14 * dim });
          const w = at(x * T + T / 2, y * T + T / 2, DINING_TABLE_H + 40);
          out.push({ x: w.x, y: w.y, r: T * 1.3 * w.s * k, i: 0.85 * dim, col: '255,220,170', glow: 0.24 * dim });
        }
      }
    }
  },

  /**
   * 天井の高い広間のシャンデリア（2026-12-02）：広間のまん中の上、高い所に吊る金の輪と桃色の灯。鎖は上へ（画面の外へ）のびる。
   *   床に、やわらかな桃色の光の輪
   */
  /**
   * 明かり（2026-12-03。ui/mapRealism.drawLightMap）：画面の座標の明かりの一覧
   *   壁の燭台（床に横長の光だまり＋壁を照らす光）・シャンデリア（部屋いっぱいの光）・主人公の手もと（小さな明かり）
   */
  lightsPersp(map, exp, xa, xb, ya, yb, camX, camYt, WH, time) {
    const T = this.B.tile.size;
    const out = [];
    // 奥の端の数行の灯りは、壁や床と同じに、もやへ消える（2026-12-31：屋敷の屋根の上に空が入って、端の灯りが、もやに重なって白く飛んでいた）
    //   at で決めた場所の行を覚えておいて、そのあとに足す灯りを弱くする。返す前に、ふつうの並びへ戻す
    //   空の近く（地平の上と、すぐ下）では、空の明るさのぶんも弱く（明るい夕空の前のシャンデリアが、白い玉になっていた）
    const cut = this._farFade ?? (() => 1), fog = this._farFog ?? (() => 0), fade = (y) => cut(y) * (1 - fog(y)), sky = this._skyline;
    let row = null;
    const at = (wx, wy, h = 0) => { row = wy / T - 0.5; return viewZoom.zoomOnly(persp.ground(wx - camX, wy - camYt, h)); };
    out.push = (L) => {
      const f = (row == null ? 1 : fade(row)) * (sky ? 1 - 0.8 * sky.lum * Math.max(0, Math.min(1, 1 - (L.y - sky.y) / (T * 2.4))) : 1);
      if (f > 0.02) Array.prototype.push.call(out, f < 1 ? Object.assign(L, { i: L.i * f, glow: (L.glow ?? 0) * f }) : L);
      return out.length;
    };
    const k = viewZoom.k;
    const noTorch = map.dcfg?.layout === 'district' || map.stageId === 'meadow' || map.look === 'isle';   // 街・草原・拠点の浮島には、壁の燭台は無い
    const surf = 1 - Math.max(0, Math.min(1, this.cellarK ?? 0));   // 地上の灯りの効き（地下に下りるほど 0。2026-12-31：前は、地下の床を、真上の部屋の燭台が照らしていた）
    const surfDim = (from) => { for (let j = from; j < out.length; j++) { out[j].i *= surf; out[j].glow = (out[j].glow ?? 0) * surf; } if (surf <= 0.01) out.length = from; };
    const RHt = levelH(map, this.B.render.persp);
    const tCol = this._atmos?.torch ?? '255,140,200';   // 燭台の光の色（マップごと。2026-12-24）
    for (let y = Math.max(0, ya - 2); y <= Math.min(map.h - 1, yb + 1); y++) {
      for (let x = Math.max(0, xa - 2); x <= Math.min(map.w - 1, xb + 2); x++) {
        const i = y * map.w + x;
        if (noTorch || !map.explored[i] || !torchAt(map, x, y) || shrineWallAt(exp, map, x, y) || manorNoTorch(exp, map, x, y)) continue;   // 狐の社の土塀には、燭台が無い（2026-12-03）。屋敷の窓・扉の上も（2026-12-08）
        const low = map.height?.[i] < 0 ? map.height[i] * RHt : 0, reach = low && inUnder(map, x, y) ? 1 - surf : surf;   // 地下の仕切りの燭台は、地下の高さで、地下にいるときだけ（2026-12-31）
        if (reach <= 0.01) continue;
        const flick = 1 + 0.045 * Math.sin(time * 2.9 + x * 31 + y) + 0.025 * Math.sin(time * 4.7 + x * 7);   // 2026-12-31：ゆっくり（前は、床の明かりが細かくふるえていた）
        const mt = persp.ground(x * T + T / 2 - camX, (y + 1) * T - camYt, Math.min(WH * 0.6, 110));
        const melt = meltAt(mt.x, mt.y, y, 0);   // 2026-12-24：主人公の手前で溶けている壁の燭台は、光も弱く（光だけが宙に浮かない）
        const dim = (map.visible[i] ? 1 : 0.6) * melt * reach;
        const dimF = (map.visible[i] ? 1 : 0.6) * (0.45 + 0.55 * melt) * reach;
        const f = at(x * T + T / 2, (y + 1) * T + T * 0.6, low);   // 床の光だまり
        out.push({ x: f.x, y: f.y, r: T * 3.0 * f.s * k * flick, ry: T * 1.5 * f.s * k * flick, i: 0.95 * dimF, col: tCol, glow: 0.16 * dimF });
        const w = at(x * T + T / 2, (y + 1) * T, Math.min(WH * 0.6, 110) + low);   // 燭台のまわりの壁
        out.push({ x: w.x, y: w.y, r: T * 1.7 * w.s * k * flick, i: 0.9 * dim, col: tCol, glow: 0.2 * dim });
      }
    }
    // 2026-12-10：景色の灯（水晶・篝火・ろうそく。ui/voidScenery.js）・橋の親柱の灯・裂け目の底の光
    row = null;
    if (surf > 0.01) for (const L of voidLights) { const q = viewZoom.zoomOnly(L); out.push({ x: q.x, y: q.y, r: L.r * k, i: L.i, col: L.col, glow: L.glow }); }
    if (this._real && (this.cellarK ?? 0) >= 0.5) for (const L of waterLights(map, this._real, T, xa, xb, ya, yb, at, k, levelH(map, this.B.render.persp))) out.push(L);
    if (this._real?.lamp && (this.cellarK ?? 0) >= 0.5) {
      const melt = (wx, wy, h, r) => { const q = persp.ground(wx - camX, wy - camYt, h); return meltAt(q.x, q.y, r, 0); };
      for (const L of underLampLights(map, this._real, T, xa, xb, ya, yb, at, k, levelH(map, this.B.render.persp), time, melt)) out.push(L);
    }   // 街の地下の吊り灯（2026-12-18）   // 地下の水面の明かり（2026-12-18）
    if (this._real) for (const L of shaftLights(map, this._real, T, xa, xb, ya, yb, at, k, WH, (this.cellarK ?? 0) >= 0.5, levelH(map, this.B.render.persp))) out.push(L);   // 光の差しこみ（2026-12-17。地下は格子から：2026-12-18）
    const n1 = out.length;
    if (map.height) {
      const RHl = levelH(map, this.B.render.persp);
      for (let y = Math.max(0, ya - 1); y <= Math.min(map.h - 1, yb + 1); y++) for (let x = Math.max(0, xa - 1); x <= Math.min(map.w - 1, xb + 1); x++) {
        const i = y * map.w + x;
        if (!map.explored[i]) continue;
        const sp = spanAt(map, x, y);
        if (sp) {
          const endA = sp.dir === 'ew' ? !spanAt(map, x - 1, y) : !spanAt(map, x, y - 1);
          const endB = sp.dir === 'ew' ? !spanAt(map, x + 1, y) : !spanAt(map, x, y + 1);
          if (endA || endB) {
            const q = at(x * T + T / 2, y * T + T / 2, sp.own * RHl + 36);
            out.push({ x: q.x, y: q.y, r: T * 1.6 * q.s * k, i: 0.55, col: '255,150,205', glow: 0.12 });
          }
          continue;
        }
        const cf = (x + y) % 2 === 0 ? chasmAt(map, x, y) : null;
        if (cf === 'abyss' || cf === 'spring') {
          const q = at(x * T + T / 2, y * T + T / 2, levelAt(map, x, y) * RHl);
          out.push({ x: q.x, y: q.y, r: T * 1.4 * q.s * k, ry: T * 0.9 * q.s * k, i: cf === 'spring' ? 0.55 : 0.45, col: cf === 'spring' ? '255,170,210' : '255,90,180', glow: 0.1 });
        }
      }
    }
    this.windowLights({ map, exp, xa, xb, ya, yb, WH, time, T, out, at, k, camX, camYt });
    throneLights(map, { T, at, k, time, out });
    if (surf > 0.01) { const n2 = out.length; hearthLights(map, { T, xa, xb, ya, yb, at, k, time, out }); drumLights(map, { T, xa, xb, ya, yb, at, k, time, out }); surfDim(n2); }
    if (map.columns && this._crypt) this.shroomLights({ map, xa, xb, ya, yb, time, T, out, at, k });
    this.shrineLights({ map, exp, xa, xb, ya, yb, time, T, out, at, k });
    this.libraryLights({ map, exp, xa, xb, ya, yb, T, out, at, k });
    this.bathLights({ map, exp, xa, xb, ya, yb, time, T, out, at, k });
    this.chapelLights({ map, exp, xa, xb, ya, yb, T, out, at, k });
    this.roomLights({ map, exp, xa, xb, ya, yb, T, out, at, k });
    // 舞踏室（2026-12-03）：床を巡る、桃色と白のスポット
    for (const r of roomsOfKind(exp, 'ballroom')) {
      if (r.y + r.h < ya - 2 || r.y > yb + 2 || r.x + r.w < xa - 4 || r.x > xb + 4) continue;
      if (!map.explored[(r.y + (r.h >> 1)) * map.w + r.x + (r.w >> 1)]) continue;
      for (const s of ballroomSpots(r, T, time)) {
        const f = at(s.x, s.y);
        out.push({ x: f.x, y: f.y, r: T * 1.1 * f.s * k, ry: T * 0.75 * f.s * k, i: 0.7, col: s.col, glow: 0.18 });
      }
    }
    for (const ch of noTorch && this._atmos ? [] : chandeliersOf(map, Boolean(this._crypt), this.B.render.persp)) {   // 街・草原には、シャンデリアは無い（部屋のまん中に、光だけが出ていた。2026-12-24）
      if (ch.cy < ya - 2 || ch.cy > yb + 2 || ch.cx < xa - 4 || ch.cx > xb + 4 || !map.explored[ch.cy * map.w + ch.cx] || domainCovers(map, ch.cx, ch.cy)) continue;
      const fH = ch.atrium === 'upper' && ch.H(WH) < 0 ? -(this.B.render.persp.voidDepth ?? 152) : ch.up ?? 0;   // 吹き抜けの大シャンデリア：下の階の床を照らす（2026-12-08）
      const f = at(ch.cx * T + T / 2, ch.cy * T + T / 2, fH);
      const R = T * (ch.big ? 7 : ch.hall ? 5.2 : 4.2) * f.s * k;
      const lampC = this._atmos?.lamp ?? '255,190,215';   // シャンデリアの光の色（マップごと。2026-12-24）
      out.push({ x: f.x, y: f.y, r: R, ry: R * 0.55, i: 1, col: lampC, glow: 0.14 });
      const c = at(ch.cx * T + T / 2, ch.cy * T + T / 2, (ch.up ?? 0) + ch.H(WH) * 0.8);
      out.push({ x: c.x, y: c.y, r: R * 0.55, i: 0.85, col: lampC, glow: 0.18 });
    }
    // 淫魔城の下の階：吹き抜けの真下は、上からの光で明るい（2026-12-08）
    if (exp.castleLv?.level === 'lower') for (const r of map.rooms ?? []) {
      if (!r.openAbove || r.y + r.h < ya - 2 || r.y > yb + 2 || r.x + r.w < xa - 4 || r.x > xb + 4) continue;
      const a = at((r.x + 2) * T, (r.y + r.h / 2) * T); const b = at((r.x + r.w - 2) * T, (r.y + r.h / 2) * T);
      const m = at((r.x + r.w / 2) * T, (r.y + r.h / 2) * T);
      const R = Math.abs(b.x - a.x) * 0.62;
      const ry = Math.abs(at((r.x + r.w / 2) * T, (r.y + r.h - 2) * T).y - at((r.x + r.w / 2) * T, (r.y + 2) * T).y) * 0.62 + 1;
      out.push({ x: m.x, y: m.y, r: R, ry: Math.max(ry, R * 0.3), i: 0.8, col: '255,185,220', glow: 0.08 });
    }
    surfDim(n1);
    this.domainLights(out, { T, at, k });   // 女の子の蜜室（2026-12-30。ui/domain/layer.js）
    // 主人公の手もと（小さな明かり。足もとが見えるくらい）
    if (exp.hero) {
      const p = this.heroPos ?? { x: exp.hero.tx, y: exp.hero.ty };
      const At = this._atmos;
      const hl = At && map.height ? this.heroLift ?? 0 : 0;   // 2026-12-24：高い所・地下でも、主人公の所に
      const h = at(p.x * T + T / 2, p.y * T + T * 0.6, hl);
      if (At) {
        const ck3 = this.cellarK ?? 0;
        const out2 = At.outdoor && ck3 < 0.5;
        const need = lightNeed(At, ck3);   // 明るい時刻（西日・朝）の外では、手もとの明かりは要らない（白い丸に見えてしまう）
        out.push({ own: true, x: h.x, y: h.y - T * 0.3 * h.s * k, r: T * 2.9 * h.s * k, ry: T * 2.0 * h.s * k, i: (out2 ? 0.13 : 0.5) * need, col: '255,214,196', glow: out2 ? 0 : 0.035 * need });
        out.push({ x: h.x, y: h.y - T * 0.85 * h.s * k, r: T * 1.2 * h.s * k, ry: T * 1.5 * h.s * k, i: 0.6 * need, col: '255,236,232', glow: 0 });   // 主人公の姿
      } else out.push({ x: h.x, y: h.y - T * 0.4 * h.s * k, r: T * 2.6 * h.s * k, ry: T * 2.0 * h.s * k, i: 0.8, col: '255,200,180', glow: 0.05 });
    }
    delete out.push;   // ここから先に足される灯り（街の灯り・キャラの明かり）は、自分で奥行きを見る
    return out;
  },

  /** 下り階段の口（2026-12-15）：その行の出口のマスに、立体の口と段 */
  stairwellRow(g, map, y, xa, xb, camX, camY, time, pal) {
    if (y < 0 || y >= map.h) return;
    const T = this.B.tile.size;
    for (let x = xa; x <= xb; x++) {
      const i = y * map.w + x;
      if (map.explored[i] && map.tiles[i] === TILE.STAIRS && !stairAt(map, x, y)) drawStairwellPersp(g, persp, x * T - camX, y * T - camY, T, time, { dim: !map.visible[i], seed: x * 31 + y, pal });
    }
  },

  chandelierPersp(g, map, row, camX, camY, time, WH) {
    if (this._castle?.theme === 'garden') return;   // 城門前（外の庭）には、シャンデリアは無い（2026-12-05）
    const list = chandeliersOf(map, Boolean(this._crypt), this.B.render.persp);
    if (!list.length) return;
    const T = this.B.tile.size;
    const hero = this.heroPos;
    for (const hl of list) {
      if (hl.cy !== row || !map.explored[hl.cy * map.w + hl.cx] || domainCovers(map, hl.cx, hl.cy)) continue;
      const wx = hl.cx * T + T / 2 - camX;
      const wy = hl.cy * T + T / 2 - camY;
      const H = hl.H(WH) + (hl.up ?? 0);
      const sway = Math.sin(time * 0.7 + hl.cx) * 3;
      const top = persp.ground(wx + sway, wy, H);
      // 主人公と画面で重なるときは、うすく（姿を隠さない。2026-12-08：大シャンデリアは大きいので、画面の重なりで決める）
      //   2026-12-24：重なりに近づくほど、なめらかに薄く（前は、急に切り替わった）。大シャンデリアは、輪が体をまたぐので、もっと薄く
      let nearK = 0;
      if (hero) {
        const k = hl.big ? 1.75 : 1;
        const up = this.heroLift ?? 0;
        const hf = persp.ground(hero.x * T + T / 2 - camX, hero.y * T + T - camY, up); const hh = persp.ground(hero.x * T + T / 2 - camX, hero.y * T + T - camY, up + 80);
        const bx = 56 * top.s * k; const byT = top.y - 30 * top.s * k; const byB = top.y + 50 * top.s * k;
        const gap = Math.max(Math.abs(hf.x - top.x) - bx - 18 * hf.s, hh.y - byB, byT - hf.y);   // 主人公と、輪のあき（0 より小さければ、重なっている）
        nearK = Math.max(0, Math.min(1, 1 - gap / (48 * hf.s)));
      }
      const floorH = hl.atrium === 'upper' && H < 0 ? -(this.B.render.persp.voidDepth ?? 152) : hl.up ?? 0;   // 吹き抜けの大シャンデリア：光は、下の階の床に
      const floor = persp.ground(wx, wy, floorH);
      const s = top.s * (hl.big ? 1.75 : 1);   // 大シャンデリア（2026-12-08）
      g.save();
      if (nearK > 0) g.globalAlpha *= 1 - nearK * (hl.big ? 0.82 : 0.6);
      // 床の光
      g.globalCompositeOperation = 'lighter';
      const R = T * 2.2 * floor.s;
      g.save();
      g.translate(floor.x, floor.y);
      g.scale(1, 0.8 / 2.2);   // 円のまま、ふちまでぼかしてから、縦を縮める（2026-12-31：前は、円のぼかしを楕円で切っていて、上下のふちが、くっきり見えた）
      const gl = g.createRadialGradient(0, 0, 4, 0, 0, R);
      gl.addColorStop(0, 'rgba(255,120,180,0.22)');
      gl.addColorStop(1, 'rgba(255,120,180,0)');
      g.fillStyle = gl;
      g.fillRect(-R, -R, R * 2, R * 2);
      g.restore();
      g.globalCompositeOperation = 'source-over';
      const up = (hl.big ? 600 : 200) * s;
      meltLayer(g, [top.x - 66 * s, top.y - up, top.x + 66 * s, top.y + 100 * s], row, 1, (gg) => this.chandelierBody(gg, hl, top, s, time), 0, 1);
      g.restore();
    }
  },

  /** シャンデリアの鎖・輪・灯（うしろの行の子の所は、呼ぶ側が溶かす。2026-12-31：前は、鎖と輪が、体の前を横切っていた） */
  chandelierBody(g, hl, top, s, time) {
    {
      g.save();
      // 鎖
      g.strokeStyle = 'rgba(201,162,74,0.85)';
      g.lineWidth = Math.max(1, 2 * s);
      g.beginPath(); g.moveTo(top.x, top.y); g.lineTo(top.x, top.y - (hl.big ? 600 : 200) * s); g.stroke();
      if (hl.big) this.grandChandelierTier(g, top, s, time);
      // 輪（楕円・二重）
      g.strokeStyle = '#e0b85a';
      g.lineWidth = Math.max(1.5, 4 * s);
      g.beginPath(); g.ellipse(top.x, top.y + 10 * s, 46 * s, 12 * s, 0, 0, Math.PI * 2); g.stroke();
      g.lineWidth = Math.max(1, 2 * s);
      g.beginPath(); g.ellipse(top.x, top.y + 22 * s, 28 * s, 7 * s, 0, 0, Math.PI * 2); g.stroke();
      // 灯（ろうそくと、ゆらぐ桃色の炎）
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + time * 0.1;
        const cx = top.x + Math.cos(a) * 46 * s;
        const cy = top.y + 10 * s + Math.sin(a) * 12 * s;
        g.fillStyle = '#fff0f6';
        g.fillRect(cx - 1.5 * s, cy - 8 * s, 3 * s, 8 * s);
        const fl = 0.88 + 0.12 * Math.sin(time * 4.2 + k * 1.7);
        const fg = g.createRadialGradient(cx, cy - 11 * s, 0, cx, cy - 11 * s, 9 * s);
        fg.addColorStop(0, `rgba(255,240,200,${fl.toFixed(2)})`);
        fg.addColorStop(0.4, 'rgba(255,110,170,0.7)');
        fg.addColorStop(1, 'rgba(255,110,170,0)');
        g.fillStyle = fg;
        g.beginPath(); g.arc(cx, cy - 11 * s, 9 * s, 0, Math.PI * 2); g.fill();
      }
      // 下のハートの飾り
      g.fillStyle = '#ff4f9a';
      g.beginPath();
      const hx = top.x;
      const hy = top.y + 34 * s;
      g.moveTo(hx, hy + 6 * s);
      g.bezierCurveTo(hx - 8 * s, hy, hx - 5 * s, hy - 6 * s, hx, hy - 2 * s);
      g.bezierCurveTo(hx + 5 * s, hy - 6 * s, hx + 8 * s, hy, hx, hy + 6 * s);
      g.fill();
      g.restore();
    }
  },

  /** 大シャンデリアの上の段と、ガラスの雫（2026-12-08。吹き抜けに吊るもの）：上に小さな輪・下へ垂れる雫の列（ゆらりと光る） */
  grandChandelierTier(g, top, s, time) {
    g.strokeStyle = '#e0b85a';
    g.lineWidth = Math.max(1, 3 * s);
    g.beginPath(); g.ellipse(top.x, top.y - 22 * s, 30 * s, 8 * s, 0, 0, Math.PI * 2); g.stroke();
    g.lineWidth = Math.max(1, 1.2 * s);
    for (let k = 0; k < 6; k++) {   // 上の輪から、下の輪への吊り金具
      const a = (k / 6) * Math.PI * 2;
      g.beginPath(); g.moveTo(top.x + Math.cos(a) * 30 * s, top.y - 22 * s + Math.sin(a) * 8 * s); g.lineTo(top.x + Math.cos(a) * 46 * s, top.y + 10 * s + Math.sin(a) * 12 * s); g.stroke();
    }
    for (let k = 0; k < 6; k++) {   // 上の段の灯
      const a = (k / 6) * Math.PI * 2 + 0.5 + time * 0.1;
      const cx = top.x + Math.cos(a) * 30 * s; const cy = top.y - 22 * s + Math.sin(a) * 8 * s;
      g.fillStyle = '#fff0f6'; g.fillRect(cx - 1.2 * s, cy - 6 * s, 2.4 * s, 6 * s);
      g.fillStyle = 'rgba(255,170,210,0.75)'; g.beginPath(); g.arc(cx, cy - 8 * s, 3.5 * s, 0, Math.PI * 2); g.fill();
    }
    for (let k = 0; k < 14; k++) {   // ガラスの雫（下の輪から垂れる）
      const a = (k / 14) * Math.PI * 2;
      const cx = top.x + Math.cos(a) * 44 * s; const cy = top.y + 12 * s + Math.sin(a) * 11 * s;
      const len = (8 + (k % 3) * 5) * s;
      const tw = 0.45 + 0.4 * Math.max(0, Math.sin(time * 2.3 + k * 1.9));
      g.strokeStyle = `rgba(255,220,240,${(tw * 0.6).toFixed(2)})`;
      g.lineWidth = Math.max(1, 0.8 * s);
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy + len); g.stroke();
      g.fillStyle = `rgba(255,235,250,${tw.toFixed(2)})`;
      g.beginPath(); g.moveTo(cx, cy + len - 2 * s); g.lineTo(cx + 2 * s, cy + len + 1.5 * s); g.lineTo(cx, cy + len + 5 * s); g.lineTo(cx - 2 * s, cy + len + 1.5 * s); g.closePath(); g.fill();
    }
  }
};
