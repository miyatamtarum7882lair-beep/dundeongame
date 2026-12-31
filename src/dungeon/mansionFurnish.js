// File: src/dungeon/mansionFurnish.js
// 屋敷の、部屋の種類ごとの置き物（ステージ 4。dungeon/mansionRooms.buildMansion が、部屋を 1 つずつ渡す）
//   渡るもの：r 部屋・c 部屋の真ん中・free(x, y) 置いてよい床か・w,h,tiles,deco マップ・rnd 乱数・S 階ぜんぶの記録（fountain 泉・torii 鳥居・portraits 肖像画・traps 罠・cream クリーム）
//   部屋の種類を足すとき：ここに 1 つ足し、data/mansionRooms.js の表に 1 行足す。乱数を引く順番を変えると、同じ種でも別の階になる
import { shuffle } from '../core/util.js';
import { tryRoom, shutsMouth } from './dungeonTerrains.js';
import { TILE, DECO } from './tiles.js';

/** 柱時計を 1 台だけ、奥の壁ぎわに（2026-12-31。玄関の広間・肖像画の回廊）：時計の音がするのに、時計がどこにも無かった。乱数は使わない */
function wallClock({ r, c, free, w, h, tiles, deco, S }, xs) {
  if (S.gclock || r.w < 7) return;
  for (const x of xs) {
    if (x <= r.x || x >= r.x + r.w - 1 || !free(x, r.y) || deco[r.y * w + x] !== DECO.NONE || shutsMouth(r, w, tiles, x, r.y)) continue;
    if (tryRoom(w, h, tiles, deco, (set) => { set(x, r.y, TILE.WALL, DECO.GCLOCK); return true; })) { S.gclock = { x, y: r.y }; return; }
  }
}

export const FURNISH = {
  /** 玄関の広間：柱時計（まん中から、2 マスわき。玉座の間では、玉座から離して） */
  hall(room) { const c = room.c.x; wallClock(room, room.seat ? [c + 6, c - 6, c + 5, c - 5] : [c + 2, c - 2, c + 3]); },

  /** 大浴場：ふちと真ん中の十字を残して、湯船。床は湯気。真ん中は源泉 */
  bath({ r, c, free, w, h, tiles, deco, S }) {
    tryRoom(w, h, tiles, deco, (set) => {
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
        if (!free(x, y)) continue;
        const edge = x <= r.x + 1 || y <= r.y + 1 || x >= r.x + r.w - 2 || y >= r.y + r.h - 2;
        const cross = x === c.x || y === c.y;
        if (!edge && !cross && r.w >= 7 && r.h >= 7) set(x, y, TILE.WALL, DECO.WATER);
        else set(x, y, TILE.FLOOR, DECO.STEAM);
      }
      return true;
    });
    if (!S.fountain && free(c.x, c.y)) S.fountain = { x: c.x, y: c.y };
  },

  /** 魔女の研究室：真ん中に魔法陣（3×3 の床）。四すみに大釜（壁） */
  lab({ r, c, free, w, h, tiles, deco }) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (free(c.x + dx, c.y + dy)) deco[(c.y + dy) * w + c.x + dx] = DECO.RUNE;
    const corners = [[r.x + 1, r.y + 1], [r.x + r.w - 2, r.y + 1], [r.x + 1, r.y + r.h - 2], [r.x + r.w - 2, r.y + r.h - 2]];
    for (const [x, y] of corners) if (free(x, y) && deco[y * w + x] === DECO.NONE && !shutsMouth(r, w, tiles, x, y)) tryRoom(w, h, tiles, deco, (set) => { set(x, y, TILE.WALL, DECO.CAULDRON); return true; });   // 欠けた部屋の首・通路の口はあける（2026-12-31）
  },

  /** 書庫：本棚の列（縦か横。真ん中は通り道）（2026-12-03：動く本棚は削除） */
  library({ r, c, free, w, h, tiles, deco, rnd }) {
    const vertical = r.h >= r.w;
    const shelves = (phase) => {
      const out = [];
      if (vertical) {
        for (let x = r.x + 1 + phase; x < r.x + r.w - 1; x += 2) if (x !== c.x) for (let y = r.y + 1; y < r.y + r.h - 1; y++) if (y !== c.y) out.push({ x, y });
      } else {
        for (let y = r.y + 1 + phase; y < r.y + r.h - 1; y += 2) if (y !== c.y) for (let x = r.x + 1; x < r.x + r.w - 1; x++) if (x !== c.x) out.push({ x, y });
      }
      return out;
    };
    tryRoom(w, h, tiles, deco, (set) => {
      for (const p of shelves(0)) if (free(p.x, p.y) && deco[p.y * w + p.x] === DECO.NONE) set(p.x, p.y, TILE.WALL, DECO.SHELF);
      return true;
    });
    // 広い書庫のまん中（通路の交わる所）に、読書机（2026-12-03。ランプの明かり）
    if (r.w >= 9 && r.h >= 9 && free(c.x, c.y) && deco[c.y * w + c.x] === DECO.NONE) tryRoom(w, h, tiles, deco, (set) => { set(c.x, c.y, TILE.WALL, DECO.DESK); return true; });
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (free(x, y) && deco[y * w + x] === DECO.NONE && rnd() < 0.1) deco[y * w + x] = DECO.BOOKS;
  },

  /** 庭園：ふちに生け垣（ところどころ切れ目）。花壇（踏むと甘い香り）。真ん中は噴水（捧げの泉） */
  garden({ r, c, free, w, h, tiles, deco, rnd, S }) {
    tryRoom(w, h, tiles, deco, (set) => {
      for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
        if (!free(x, y)) continue;
        const ring = x === r.x + 1 || y === r.y + 1 || x === r.x + r.w - 2 || y === r.y + r.h - 2;
        const gap = x === c.x || y === c.y || x === c.x + 1 || y === c.y + 1;
        if (ring && !gap && r.w >= 7 && r.h >= 7) set(x, y, TILE.WALL, DECO.HEDGE);
      }
      return true;
    });
    // 2026-12-03：生け垣の四すみは街灯。十字の道の出入り口（生け垣の切れ目）には、薔薇のアーチ（床。くぐれる）
    if (r.w >= 7 && r.h >= 7) {
      for (const [x, y] of [[r.x + 1, r.y + 1], [r.x + r.w - 2, r.y + 1], [r.x + 1, r.y + r.h - 2], [r.x + r.w - 2, r.y + r.h - 2]]) if (tiles[y * w + x] === TILE.WALL && deco[y * w + x] === DECO.HEDGE) deco[y * w + x] = DECO.GLAMP;
      for (const [x, y] of [[c.x, r.y + 1], [c.x, r.y + r.h - 2], [r.x + 1, c.y], [r.x + r.w - 2, c.y]]) if (free(x, y) && deco[y * w + x] === DECO.NONE) deco[y * w + x] = DECO.ARCH;
    }
    // 花壇：十字の砂利道（真ん中の 2 列・2 行）には置かない（2026-12-03。そのぶん、少し多めに）
    const onPath = (x, y) => x === c.x || x === c.x + 1 || y === c.y || y === c.y + 1;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (free(x, y) && deco[y * w + x] === DECO.NONE && !onPath(x, y) && Math.abs(x - c.x) + Math.abs(y - c.y) > 1 && rnd() < 0.3) deco[y * w + x] = DECO.FLOWER;
    if (!S.fountain && free(c.x, c.y)) S.fountain = { x: c.x, y: c.y };
  },

  /** 狐の社：入口に鳥居（踏むと、もう 1 つの鳥居へ化かされて飛ぶ）。奥に社（壁） */
  shrine({ r, c, free, w, h, tiles, deco, rnd, S }) {
    //   2026-12-03：屋敷の中庭。芝と参道・社の両脇と鳥居の両脇に石灯籠・すみに桜の木・ふちに植え込み。花は、高さを決めたあと（下）
    if (free(c.x, r.y + 1) && r.h >= 5) tryRoom(w, h, tiles, deco, (set) => { set(c.x, r.y + 1, TILE.WALL, DECO.SHRINE); return true; });
    const t = { x: c.x, y: Math.min(r.y + r.h - 2, c.y + 1) };
    if (free(t.x, t.y)) { deco[t.y * w + t.x] = DECO.TORII; S.torii.push(t); }
    const put = (x, y, d) => {
      if (x <= r.x || y <= r.y || x >= r.x + r.w - 1 || y >= r.y + r.h - 1 || x === c.x || !free(x, y) || deco[y * w + x] !== DECO.NONE) return;
      tryRoom(w, h, tiles, deco, (set) => { set(x, y, TILE.WALL, d); return true; });
    };
    // 2026-12-29：奥行き 7 の社は、石段（高台のいちばん手前の行。mansionRooms.addElevation）が社のすぐ下に来る。灯籠がその両わきだと、石段の先がふさがって、高台に上がれなかった。社の両わきへ
    const ly = r.h === 7 ? r.y + 1 : r.y + 2;
    if (r.w >= 5 && r.h >= 6) { put(c.x - 1, ly, DECO.LANTERN); put(c.x + 1, ly, DECO.LANTERN); }
    if (r.w >= 7) { put(c.x - 2, t.y, DECO.LANTERN); put(c.x + 2, t.y, DECO.LANTERN); }
    if (r.w >= 7 && r.h >= 6) { put(r.x + 1, r.y + r.h - 2, DECO.SAKURA); put(r.x + r.w - 2, r.y + r.h - 2, DECO.SAKURA); }
    if (r.w >= 9 && r.h >= 7) { put(r.x + 1, r.y + 1, DECO.SAKURA); put(r.x + r.w - 2, r.y + 1, DECO.SAKURA); }
    // 植え込み：左右のふち（ところどころ）
    for (let y = r.y + 2; y < r.y + r.h - 2; y++) for (const x of [r.x + 1, r.x + r.w - 2]) if (r.w >= 7 && rnd() < 0.4) put(x, y, DECO.HEDGE);
  },

  /** 客室：ベッド（床。横になると、我慢が戻るかわりに……） */
  guest({ r, free, w, deco, rnd }) {
    const b = { x: r.x + 1 + Math.floor(rnd() * Math.max(1, r.w - 2)), y: r.y + 1 };
    if (free(b.x, b.y)) deco[b.y * w + b.x] = DECO.BED;
  },

  /** 大食堂：長いテーブル（壁。見通しは通す） */
  dining({ r, c, free, w, h, tiles, deco }) {
    if (r.w >= 7 && r.h >= 5) tryRoom(w, h, tiles, deco, (set) => {
      for (let x = r.x + 2; x < r.x + r.w - 2; x++) if (free(x, c.y)) set(x, c.y, TILE.WALL, DECO.TABLE);
      return true;
    });
    // 椅子：テーブルの上下に、ひとつおき（座ると「あーん」）
    for (let x = r.x + 2; x < r.x + r.w - 2; x += 2) for (const y of [c.y - 1, c.y + 1]) if (free(x, y) && deco[y * w + x] === DECO.NONE && tiles[c.y * w + x] === TILE.WALL) deco[y * w + x] = DECO.CHAIR;
  },

  /** 肖像画の回廊：上の壁に、ひとつおきに肖像画 */
  portrait(room) {
    const { r, free, w, h, tiles, deco, S } = room;
    for (let x = r.x + 1; x < r.x + r.w - 1; x += 2) {
      const y = r.y - 1;
      if (y >= 0 && tiles[y * w + x] === TILE.WALL && free(x, r.y)) { deco[y * w + x] = DECO.PORTRAIT; S.portraits.push({ x, y }); }
    }
    // 赤い絨毯の通り道（床の絵。portrait3d）
    // 胸像（2026-12-03）：手前の両すみ
    if (r.w >= 6 && r.h >= 5) for (const [x, y] of [[r.x, r.y + r.h - 1], [r.x + r.w - 1, r.y + r.h - 1]]) if (free(x, y) && deco[y * w + x] === DECO.NONE && !shutsMouth(r, w, tiles, x, y)) tryRoom(w, h, tiles, deco, (set) => { set(x, y, TILE.WALL, DECO.BUST); return true; });
    const even = (x) => x + ((x - r.x) % 2);   // 肖像画は、ひとつおき（r.x + 1 から）。時計は、額と額のあいだに
    wallClock(room, [even(room.c.x + 1), even(room.c.x - 2)]);
  },

  /** 厨房：クリームのこぼれた床（ぬるぬる床。滑ると、おっぱいダイブ）。壁ぎわに調理台（テーブル） */
  kitchen({ r, c, free, w, h, tiles, deco, rnd, S }) {
    for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) if (free(x, y) && deco[y * w + x] === DECO.NONE && rnd() < 0.18) S.cream.push({ x, y });
    tryRoom(w, h, tiles, deco, (set) => { for (let x = r.x + 1; x < r.x + r.w - 1; x++) if (x !== c.x && free(x, r.y) && tiles[(r.y - 1) * w + x] === TILE.WALL) set(x, r.y, TILE.WALL, DECO.TABLE); return true; });   // 奥の通路の口では、とぎれる（2026-12-31。通路の先が、調理台で行き止まりだった）
  },

  /** 洗濯場：干したシーツの列（向こうが見えない）。真ん中は通り道 */
  laundry({ r, c, free, w, h, tiles, deco }) {
    tryRoom(w, h, tiles, deco, (set) => {
      for (let y = r.y + 1; y < r.y + r.h - 1; y += 2) if (y !== c.y) for (let x = r.x + 1; x < r.x + r.w - 1; x++) if (x !== c.x && x !== c.x + 1 && free(x, y)) set(x, y, TILE.WALL, DECO.SHEET);
      return true;
    });
    // 洗濯桶（2026-12-03）：手前の両すみ
    if (r.w >= 6 && r.h >= 5) for (const [x, y] of [[r.x, r.y + r.h - 1], [r.x + r.w - 1, r.y + r.h - 1]]) if (free(x, y) && deco[y * w + x] === DECO.NONE && !shutsMouth(r, w, tiles, x, y)) tryRoom(w, h, tiles, deco, (set) => { set(x, y, TILE.WALL, DECO.TUB); return true; });
  },

  /** 舞踏室：真ん中のダンスフロア（女の子に手を取られて、くるくる回される） */
  ballroom({ r, free, w, h, tiles, deco }) {
    for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) if (free(x, y) && deco[y * w + x] === DECO.NONE) deco[y * w + x] = DECO.DANCE;
    // 金の大燭台（2026-12-03）：部屋のすみ。回廊のつく広い舞踏室（addElevation）では、奥のすみは回廊なので、手前のすみだけ
    if (r.w >= 6 && r.h >= 6) {
      const corners = [[r.x, r.y + r.h - 1], [r.x + r.w - 1, r.y + r.h - 1]];
      if (!(r.w >= 9 && r.h >= 8)) corners.push([r.x, r.y], [r.x + r.w - 1, r.y]);
      for (const [x, y] of corners) if (free(x, y) && deco[y * w + x] === DECO.NONE && !shutsMouth(r, w, tiles, x, y)) tryRoom(w, h, tiles, deco, (set) => { set(x, y, TILE.WALL, DECO.CANDELA); return true; });
    }
  },

  /** 音楽室：ピアノ（低い。向こうが見える）。いるだけで、子守歌が聞こえる */
  music({ r, c, free, w, h, tiles, deco }) {
    if (free(c.x, r.y + 1)) tryRoom(w, h, tiles, deco, (set) => { set(c.x, r.y + 1, TILE.WALL, DECO.PIANO); if (free(c.x + 1, r.y + 1)) set(c.x + 1, r.y + 1, TILE.WALL, DECO.PIANO); return true; });
    // 金の竪琴（2026-12-03）：奥の両すみ
    if (r.w >= 6 && r.h >= 5) for (const [x, y] of [[r.x, r.y], [r.x + r.w - 1, r.y]]) if (free(x, y) && deco[y * w + x] === DECO.NONE && !shutsMouth(r, w, tiles, x, y)) tryRoom(w, h, tiles, deco, (set) => { set(x, y, TILE.WALL, DECO.HARP); return true; });
  },

  /** 礼拝堂：長椅子の列（見える）・床にステンドグラスの光 */
  chapel({ r, c, free, w, h, tiles, deco }) {
    tryRoom(w, h, tiles, deco, (set) => {
      // 2026-12-03：回廊のつく広い礼拝堂（addElevation）では、手すりの列（奥から 3 列目）をあけて、その下から（長椅子が手すりに食いこんでいた）
      const y0 = r.w >= 9 && r.h >= 8 ? r.y + 4 : r.y + 2;
      for (let y = y0; y < r.y + r.h - 1; y += 2) for (let x = r.x + 1; x < r.x + r.w - 1; x++) if (Math.abs(x - c.x) > 0 && free(x, y)) set(x, y, TILE.WALL, DECO.PEW);
      return true;
    });
    // 祭壇（2026-12-03）：長椅子の列のすぐ奥の、真ん中
    {
      const ay = (r.w >= 9 && r.h >= 8 ? r.y + 4 : r.y + 2) - 1;
      if (r.h >= 5 && free(c.x, ay) && deco[ay * w + c.x] === DECO.NONE) tryRoom(w, h, tiles, deco, (set) => { set(c.x, ay, TILE.WALL, DECO.ALTAR); return true; });
    }
    // 2026-12-04：告解室は置かない（高さが不自然に高かった）
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (free(x, y) && deco[y * w + x] === DECO.NONE && (x + y * 3) % 5 === 0) deco[y * w + x] = DECO.GLASS;
  },

  /** お仕置き部屋：床に、ハートの檻と引き寄せの鎖の罠が隠れている */
  punish({ r, free, w, h, tiles, deco, rnd, S }) {
    // 金のハートの鳥籠（2026-12-03。飾り）：奥の両すみ。罠の場所を選ぶ前に置く
    if (r.w >= 6 && r.h >= 5) for (const [x, y] of [[r.x, r.y], [r.x + r.w - 1, r.y]]) if (free(x, y) && deco[y * w + x] === DECO.NONE && !shutsMouth(r, w, tiles, x, y)) tryRoom(w, h, tiles, deco, (set) => { set(x, y, TILE.WALL, DECO.HCAGE); return true; });
    const spots = [];
    for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) if (free(x, y) && deco[y * w + x] === DECO.NONE) spots.push({ x, y });
    shuffle(spots, rnd);
    for (const id of ['heartCage', 'heartShackle']) { const p = spots.pop(); if (p) S.traps.push({ ...p, id }); }
  },

  /** メイドの寮：二段ベッド（壁）と、衣装棚。衣装棚の前は、着替えの床（踏むと、メイド服を着せられる） */
  dorm({ r, c, free, w, h, tiles, deco }) {
    tryRoom(w, h, tiles, deco, (set) => { for (let x = r.x + 1; x < r.x + r.w - 1; x += 3) if (free(x, r.y + r.h - 2) && x !== c.x) set(x, r.y + r.h - 2, TILE.WALL, DECO.BED); return true; });
    if (free(c.x, r.y + 1)) {
      const ok = tryRoom(w, h, tiles, deco, (set) => { set(c.x, r.y + 1, TILE.WALL, DECO.WARDROBE); return true; });
      if (ok && free(c.x, r.y + 2)) deco[(r.y + 2) * w + c.x] = DECO.DRESS;
    }
  },

  /** 時計塔：歯車（壁）と、振り子の床（真ん中の縦の列） */
  clock({ r, c, free, w, h, tiles, deco }) {
    tryRoom(w, h, tiles, deco, (set) => { for (const [x, y] of [[r.x + 1, r.y + 1], [r.x + r.w - 2, r.y + 1], [r.x + 1, r.y + r.h - 2], [r.x + r.w - 2, r.y + r.h - 2]]) if (free(x, y) && !shutsMouth(r, w, tiles, x, y)) set(x, y, TILE.WALL, DECO.COG); return true; });   // 欠けた部屋の首・通路の口はあける（2026-12-31）
    for (let y = r.y + 1; y < r.y + r.h - 1; y++) if (free(c.x, y) && deco[y * w + c.x] === DECO.NONE) deco[y * w + c.x] = DECO.PENDULUM;
    // 柱時計（2026-12-03）：奥の壁ぞいの、振り子の列の両わき
    if (r.w >= 7) for (const x of [c.x - 2, c.x + 2]) if (free(x, r.y) && deco[r.y * w + x] === DECO.NONE && !shutsMouth(r, w, tiles, x, r.y)) tryRoom(w, h, tiles, deco, (set) => { set(x, r.y, TILE.WALL, DECO.GCLOCK); return true; });
  },

  /** 温室：大きな葉（壁）と、蔓の床（踏むと巻きつかれる）・花の香り */
  greenhouse({ r, c, free, w, h, tiles, deco, rnd }) {
    tryRoom(w, h, tiles, deco, (set) => { for (let i = 0; i < 4; i++) { const x = r.x + 1 + Math.floor(rnd() * Math.max(1, r.w - 2)); const y = r.y + 1 + Math.floor(rnd() * Math.max(1, r.h - 2)); if (free(x, y) && x !== c.x && y !== c.y) set(x, y, TILE.WALL, DECO.LEAF); } return true; });
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (free(x, y) && deco[y * w + x] === DECO.NONE) { const q = rnd(); if (q < 0.16) deco[y * w + x] = DECO.VINE; else if (q < 0.3) deco[y * w + x] = DECO.FLOWER; }
  }
};
