// File: src/dungeon/mansionRooms.js
// ステージ 4「夢見の屋敷」の部屋づくり（2026-12-01。data/mansionRooms.js）。generate.js から、部屋と通路を掘ったあとに呼ぶ
//   部屋ごとに種類を決め（棟の重み）、種類ごとの置き物を置く。どれも、ほかの床がつながらなくなるなら、その置き物はやめる（tryRoom）
//   kindMap：マスごとの部屋の番号（MANSION_ROOMS の index + 1。0 は廊下）。床の色と、部屋のしくみに使う
import { TILE, DECO } from './generate.js';
import { tryRoom } from './dungeonTerrains.js';
import { MANSION_WINGS, MANSION_ROOM_BY_ID, MANSION_MIX } from '../data/mansionRooms.js';

const centerOf = (r) => ({ x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) });

function pickWeighted(table, rnd) {
  const list = Object.entries(table);
  let r = rnd() * list.reduce((s, [, w]) => s + w, 0);
  for (const [id, w] of list) { r -= w; if (r <= 0) return id; }
  return list[0][0];
}

/**
 * 部屋に種類を付けて、置き物を置く
 * @returns {{ wing, kindMap: Uint8Array, rooms: {x,y,w,h,kind}[], torii: {x,y}[], fountain: {x,y}|null }}
 */
//   theme（2026-12-01）：階段で選んだ部屋の種類。始まりの部屋（客室）のほかは、どの部屋もその種類（その部屋をまるごと広げた階）
//   reserved（2026-12-03）：大きな立体構造（大階段・中二階など。terrainRelief.js）のマス。置き物は置かない
export function buildMansion({ w, h, tiles, deco, rooms, start, rnd, wing, last = false, theme = null, reserved = null }) {
  const W = MANSION_WINGS[wing] ?? MANSION_WINGS.front;
  const kindMap = new Uint8Array(w * h);
  const out = [];
  const list = rooms.filter((r) => !r.deadEnd);
  // 始まりの部屋は、ふつうの部屋（客室か玄関ホール）にする
  const inside = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  const startRoom = list.find((r) => inside(r, start.x, start.y));
  // 顔になる部屋（must）は、始まりの部屋から遠い、いちばん大きな部屋へ
  const others = list.filter((r) => r !== startRoom);
  const big = [...others].sort((a, b) => b.w * b.h - a.w * a.h);
  const mustRoom = big[0] ?? null;
  // 顔の部屋を先に決める（上限を数えるため）
  for (const r of [mustRoom, ...list.filter((q) => q !== mustRoom)].filter(Boolean)) {
    let kind;
    if (r === startRoom) kind = wing === 'front' && !theme ? 'hall' : 'guest';
    else if (theme && MANSION_ROOM_BY_ID[theme]) kind = theme;
    else if (r === mustRoom) kind = W.must;
    else {
      // いろいろな部屋を混ぜる：どの部屋も出る（base）。棟の部屋は wingMul 倍。1 つの階の上限（max）をこえる部屋は出さない
      const n = {};
      for (const q of out) n[q.kind] = (n[q.kind] ?? 0) + 1;
      const table = {};
      for (const [id, b] of Object.entries(MANSION_MIX.base)) if ((n[id] ?? 0) < (MANSION_MIX.max[id] ?? 9)) table[id] = b * (W.rooms[id] ? MANSION_MIX.wingMul * W.rooms[id] : 1);
      kind = Object.keys(table).length ? pickWeighted(table, rnd) : 'guest';
    }
    r.mansionKind = kind;
    out.push({ x: r.x, y: r.y, w: r.w, h: r.h, kind, structure: r.structure ?? null, shape: r.shape ?? 'rect' });
  }
  // 部屋の番号を、マスに（大きい部屋から。重なった所は、あとの部屋）
  for (const r of out) {
    const idx = MANSION_ROOM_BY_ID[r.kind].index;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (tiles[y * w + x] !== TILE.WALL) kindMap[y * w + x] = idx;
  }
  const cream = [];   // 厨房のクリーム（ぬるぬる床。exploration が terrain に入れる）
  let throne = null;  // 主の間（最後の階）の玉座：ボスの居場所
  const torii = [];
  const portraits = [];   // 肖像画（壁のマス。口づけの像と同じく、ウインクを撃つ）
  const traps = [];       // お仕置き部屋の罠（隠れている）
  let fountain = null;
  for (const r of out) {
    const c = centerOf(r);
    const free = (x, y) => tiles[y * w + x] !== TILE.WALL && !(x === start.x && y === start.y) && !reserved?.[y * w + x];
    switch (r.kind) {
      case 'bath': {
        // 大浴場：ふちと真ん中の十字を残して、湯船。床は湯気。真ん中は源泉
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
        if (!fountain && free(c.x, c.y)) fountain = { x: c.x, y: c.y };
        break;
      }
      case 'lab': {
        // 魔女の研究室：真ん中に魔法陣（3×3 の床）。四すみに大釜（壁）
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (free(c.x + dx, c.y + dy)) deco[(c.y + dy) * w + c.x + dx] = DECO.RUNE;
        const corners = [[r.x + 1, r.y + 1], [r.x + r.w - 2, r.y + 1], [r.x + 1, r.y + r.h - 2], [r.x + r.w - 2, r.y + r.h - 2]];
        for (const [x, y] of corners) if (free(x, y) && deco[y * w + x] === DECO.NONE) tryRoom(w, h, tiles, deco, (set) => { set(x, y, TILE.WALL, DECO.CAULDRON); return true; });
        break;
      }
      case 'library': {
        // 書庫：本棚の列（縦か横。真ん中は通り道）（2026-12-03：動く本棚は削除）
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
        break;
      }
      case 'garden': {
        // 庭園：ふちに生け垣（ところどころ切れ目）。花壇（踏むと甘い香り）。真ん中は噴水（捧げの泉）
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
        if (!fountain && free(c.x, c.y)) fountain = { x: c.x, y: c.y };
        break;
      }
      case 'shrine': {
        // 狐の社：入口に鳥居（踏むと、もう 1 つの鳥居へ化かされて飛ぶ）。奥に社（壁）
        //   2026-12-03：屋敷の中庭。芝と参道・社の両脇と鳥居の両脇に石灯籠・すみに桜の木・ふちに植え込み。花は、高さを決めたあと（下）
        if (free(c.x, r.y + 1) && r.h >= 5) tryRoom(w, h, tiles, deco, (set) => { set(c.x, r.y + 1, TILE.WALL, DECO.SHRINE); return true; });
        const t = { x: c.x, y: Math.min(r.y + r.h - 2, c.y + 1) };
        if (free(t.x, t.y)) { deco[t.y * w + t.x] = DECO.TORII; torii.push(t); }
        const put = (x, y, d) => {
          if (x <= r.x || y <= r.y || x >= r.x + r.w - 1 || y >= r.y + r.h - 1 || x === c.x || !free(x, y) || deco[y * w + x] !== DECO.NONE) return;
          tryRoom(w, h, tiles, deco, (set) => { set(x, y, TILE.WALL, d); return true; });
        };
        if (r.w >= 5 && r.h >= 6) { put(c.x - 1, r.y + 2, DECO.LANTERN); put(c.x + 1, r.y + 2, DECO.LANTERN); }
        if (r.w >= 7) { put(c.x - 2, t.y, DECO.LANTERN); put(c.x + 2, t.y, DECO.LANTERN); }
        if (r.w >= 7 && r.h >= 6) { put(r.x + 1, r.y + r.h - 2, DECO.SAKURA); put(r.x + r.w - 2, r.y + r.h - 2, DECO.SAKURA); }
        if (r.w >= 9 && r.h >= 7) { put(r.x + 1, r.y + 1, DECO.SAKURA); put(r.x + r.w - 2, r.y + 1, DECO.SAKURA); }
        // 植え込み：左右のふち（ところどころ）
        for (let y = r.y + 2; y < r.y + r.h - 2; y++) for (const x of [r.x + 1, r.x + r.w - 2]) if (r.w >= 7 && rnd() < 0.4) put(x, y, DECO.HEDGE);
        break;
      }
      case 'guest': {
        // 客室：ベッド（床。横になると、我慢が戻るかわりに……）
        const b = { x: r.x + 1 + Math.floor(rnd() * Math.max(1, r.w - 2)), y: r.y + 1 };
        if (free(b.x, b.y)) deco[b.y * w + b.x] = DECO.BED;
        break;
      }
      case 'dining': {
        // 大食堂：長いテーブル（壁。見通しは通す）
        if (r.w >= 7 && r.h >= 5) tryRoom(w, h, tiles, deco, (set) => {
          for (let x = r.x + 2; x < r.x + r.w - 2; x++) if (free(x, c.y)) set(x, c.y, TILE.WALL, DECO.TABLE);
          return true;
        });
        // 椅子：テーブルの上下に、ひとつおき（座ると「あーん」）
        for (let x = r.x + 2; x < r.x + r.w - 2; x += 2) for (const y of [c.y - 1, c.y + 1]) if (free(x, y) && deco[y * w + x] === DECO.NONE && tiles[c.y * w + x] === TILE.WALL) deco[y * w + x] = DECO.CHAIR;
        break;
      }
      case 'portrait': {
        // 肖像画の回廊：上の壁に、ひとつおきに肖像画
        for (let x = r.x + 1; x < r.x + r.w - 1; x += 2) {
          const y = r.y - 1;
          if (y >= 0 && tiles[y * w + x] === TILE.WALL && free(x, r.y)) { deco[y * w + x] = DECO.PORTRAIT; portraits.push({ x, y }); }
        }
        // 赤い絨毯の通り道（床の絵。portrait3d）
        // 胸像（2026-12-03）：手前の両すみ
        if (r.w >= 6 && r.h >= 5) for (const [x, y] of [[r.x, r.y + r.h - 1], [r.x + r.w - 1, r.y + r.h - 1]]) if (free(x, y) && deco[y * w + x] === DECO.NONE) tryRoom(w, h, tiles, deco, (set) => { set(x, y, TILE.WALL, DECO.BUST); return true; });
        break;
      }
      case 'kitchen': {
        // 厨房：クリームのこぼれた床（ぬるぬる床。滑ると、おっぱいダイブ）。壁ぎわに調理台（テーブル）
        for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) if (free(x, y) && deco[y * w + x] === DECO.NONE && rnd() < 0.18) cream.push({ x, y });
        tryRoom(w, h, tiles, deco, (set) => { for (let x = r.x + 1; x < r.x + r.w - 1; x++) if (x !== c.x && free(x, r.y)) set(x, r.y, TILE.WALL, DECO.TABLE); return true; });
        break;
      }
      case 'laundry': {
        // 洗濯場：干したシーツの列（向こうが見えない）。真ん中は通り道
        tryRoom(w, h, tiles, deco, (set) => {
          for (let y = r.y + 1; y < r.y + r.h - 1; y += 2) if (y !== c.y) for (let x = r.x + 1; x < r.x + r.w - 1; x++) if (x !== c.x && x !== c.x + 1 && free(x, y)) set(x, y, TILE.WALL, DECO.SHEET);
          return true;
        });
        // 洗濯桶（2026-12-03）：手前の両すみ
        if (r.w >= 6 && r.h >= 5) for (const [x, y] of [[r.x, r.y + r.h - 1], [r.x + r.w - 1, r.y + r.h - 1]]) if (free(x, y) && deco[y * w + x] === DECO.NONE) tryRoom(w, h, tiles, deco, (set) => { set(x, y, TILE.WALL, DECO.TUB); return true; });
        break;
      }
      case 'ballroom': {
        // 舞踏室：真ん中のダンスフロア（女の子に手を取られて、くるくる回される）
        for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) if (free(x, y) && deco[y * w + x] === DECO.NONE) deco[y * w + x] = DECO.DANCE;
        // 金の大燭台（2026-12-03）：部屋のすみ。回廊のつく広い舞踏室（addElevation）では、奥のすみは回廊なので、手前のすみだけ
        if (r.w >= 6 && r.h >= 6) {
          const corners = [[r.x, r.y + r.h - 1], [r.x + r.w - 1, r.y + r.h - 1]];
          if (!(r.w >= 9 && r.h >= 8)) corners.push([r.x, r.y], [r.x + r.w - 1, r.y]);
          for (const [x, y] of corners) if (free(x, y) && deco[y * w + x] === DECO.NONE) tryRoom(w, h, tiles, deco, (set) => { set(x, y, TILE.WALL, DECO.CANDELA); return true; });
        }
        break;
      }
      case 'music': {
        // 音楽室：ピアノ（低い。向こうが見える）。いるだけで、子守歌が聞こえる
        if (free(c.x, r.y + 1)) tryRoom(w, h, tiles, deco, (set) => { set(c.x, r.y + 1, TILE.WALL, DECO.PIANO); if (free(c.x + 1, r.y + 1)) set(c.x + 1, r.y + 1, TILE.WALL, DECO.PIANO); return true; });
        // 金の竪琴（2026-12-03）：奥の両すみ
        if (r.w >= 6 && r.h >= 5) for (const [x, y] of [[r.x, r.y], [r.x + r.w - 1, r.y]]) if (free(x, y) && deco[y * w + x] === DECO.NONE) tryRoom(w, h, tiles, deco, (set) => { set(x, y, TILE.WALL, DECO.HARP); return true; });
        break;
      }
      case 'chapel': {
        // 礼拝堂：長椅子の列（見える）・床にステンドグラスの光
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
        break;
      }
      case 'punish': {
        // お仕置き部屋：床に、ハートの檻と引き寄せの鎖の罠が隠れている
        // 金のハートの鳥籠（2026-12-03。飾り）：奥の両すみ。罠の場所を選ぶ前に置く
        if (r.w >= 6 && r.h >= 5) for (const [x, y] of [[r.x, r.y], [r.x + r.w - 1, r.y]]) if (free(x, y) && deco[y * w + x] === DECO.NONE) tryRoom(w, h, tiles, deco, (set) => { set(x, y, TILE.WALL, DECO.HCAGE); return true; });
        const spots = [];
        for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) if (free(x, y) && deco[y * w + x] === DECO.NONE) spots.push({ x, y });
        spots.sort(() => rnd() - 0.5);
        for (const id of ['heartCage', 'heartShackle']) { const p = spots.pop(); if (p) traps.push({ ...p, id }); }
        break;
      }
      case 'dorm': {
        // メイドの寮：二段ベッド（壁）と、衣装棚。衣装棚の前は、着替えの床（踏むと、メイド服を着せられる）
        tryRoom(w, h, tiles, deco, (set) => { for (let x = r.x + 1; x < r.x + r.w - 1; x += 3) if (free(x, r.y + r.h - 2) && x !== c.x) set(x, r.y + r.h - 2, TILE.WALL, DECO.BED); return true; });
        if (free(c.x, r.y + 1)) {
          const ok = tryRoom(w, h, tiles, deco, (set) => { set(c.x, r.y + 1, TILE.WALL, DECO.WARDROBE); return true; });
          if (ok && free(c.x, r.y + 2)) deco[(r.y + 2) * w + c.x] = DECO.DRESS;
        }
        break;
      }
      case 'clock': {
        // 時計塔：歯車（壁）と、振り子の床（真ん中の縦の列）
        tryRoom(w, h, tiles, deco, (set) => { for (const [x, y] of [[r.x + 1, r.y + 1], [r.x + r.w - 2, r.y + 1], [r.x + 1, r.y + r.h - 2], [r.x + r.w - 2, r.y + r.h - 2]]) if (free(x, y)) set(x, y, TILE.WALL, DECO.COG); return true; });
        for (let y = r.y + 1; y < r.y + r.h - 1; y++) if (free(c.x, y) && deco[y * w + c.x] === DECO.NONE) deco[y * w + c.x] = DECO.PENDULUM;
        // 柱時計（2026-12-03）：奥の壁ぞいの、振り子の列の両わき
        if (r.w >= 7) for (const x of [c.x - 2, c.x + 2]) if (free(x, r.y) && deco[r.y * w + x] === DECO.NONE) tryRoom(w, h, tiles, deco, (set) => { set(x, r.y, TILE.WALL, DECO.GCLOCK); return true; });
        break;
      }
      case 'greenhouse': {
        // 温室：大きな葉（壁）と、蔓の床（踏むと巻きつかれる）・花の香り
        tryRoom(w, h, tiles, deco, (set) => { for (let i = 0; i < 4; i++) { const x = r.x + 1 + Math.floor(rnd() * Math.max(1, r.w - 2)); const y = r.y + 1 + Math.floor(rnd() * Math.max(1, r.h - 2)); if (free(x, y) && x !== c.x && y !== c.y) set(x, y, TILE.WALL, DECO.LEAF); } return true; });
        for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (free(x, y) && deco[y * w + x] === DECO.NONE) { const q = rnd(); if (q < 0.16) deco[y * w + x] = DECO.VINE; else if (q < 0.3) deco[y * w + x] = DECO.FLOWER; }
        break;
      }
      default: break;
    }
  }
  // 主の間（最後の階）：いちばん大きな部屋の奥（上の辺の真ん中）が、玉座
  if (last && mustRoom) {
    const c = centerOf(mustRoom);
    for (let y = mustRoom.y + 1; y < mustRoom.y + mustRoom.h && !throne; y++) if (tiles[y * w + c.x] !== TILE.WALL) throne = { x: c.x, y };
    mustRoom.throne = true;
  }
  // 鳥居は 2 つで 1 組：社が 1 つだけなら、もう 1 つは、ほかの部屋の真ん中に
  if (torii.length === 1) {
    const far = out.filter((r) => r.kind !== 'shrine').sort((a, b) => Math.abs(centerOf(b).x - torii[0].x) + Math.abs(centerOf(b).y - torii[0].y) - Math.abs(centerOf(a).x - torii[0].x) - Math.abs(centerOf(a).y - torii[0].y))[0];
    const c = far ? centerOf(far) : null;
    if (c && tiles[c.y * w + c.x] !== TILE.WALL && deco[c.y * w + c.x] === DECO.NONE) { deco[c.y * w + c.x] = DECO.TORII; torii.push(c); }
  }
  // 高さ（2026-12-01）：回廊・高台・湯船。height：マスごとの高さ（-1 低い・0 ふつう・1 高い）。perch：回廊の上の、上から撃つ子の場所
  const { height, perch } = addElevation({ w, h, tiles, deco, rooms: out, start });
  // 狐の社の花（2026-12-03）：参道（真ん中の列）と鳥居のまわりを空けて、芝に花。高さ（石段）を決めたあとに置く
  for (const r of out) {
    if (r.kind !== 'shrine') continue;
    const c = centerOf(r);
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      const k = y * w + x;
      if (tiles[k] === TILE.WALL || deco[k] !== DECO.NONE || x === c.x || (x === start.x && y === start.y)) continue;
      if (torii.some((t) => Math.abs(t.x - x) <= 1 && Math.abs(t.y - y) <= 1)) continue;
      if (rnd() < 0.42) deco[k] = DECO.BLOOM;   // 見た目だけの花（踏んでも効かない）
    }
  }
  return { wing, theme, kindMap, rooms: out, torii, fountain, height, perch, portraits, traps, cream, throne };
}

/**
 * 屋敷の高さ（2026-12-01。docs は design.md の「高さ」）。部屋の種類ごとに、要所だけ
 *   回廊（舞踏室・礼拝堂・肖像画の回廊。9×8 以上）：北の 2 列が 2 階の回廊（DECO.BALCONY）。その下の列が手すり（DECO.RAIL の壁。見える）。
 *     上り下りは、手すりの両端の階段（DECO.STEPS）だけ。回廊の上には、上から撃つだけで降りてこない子が立つ（perch）
 *   高台（狐の社。高さ 7 以上）：奥の半分が高台（高さ 1）。真ん中に石段（DECO.STEPS）。高台から廊下へ出るところも石段
 *   湯船（大浴場。7×7 以上）：湯船の中の十字の通り道が、一段低い（高さ -1）。縁とのつなぎ目の 4 か所が段（DECO.STEPS）
 *   低い所へは、どこからでも飛び降りられる。上るのは、段（STEPS）からだけ（exploration.doMove の heightBlock）。女の子は身軽なので、気にしない
 * @returns {{ height: Int8Array|null, perch: {x,y}[] }}
 */
function addElevation({ w, h, tiles, deco, rooms, start }) {
  const height = new Int8Array(w * h);
  const perch = [];
  let any = false;
  const floor = (x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x] !== TILE.WALL;
  const notStart = (x, y) => !(x === start.x && y === start.y);
  for (const r of rooms) {
    const c = centerOf(r);
    if (r.structure) continue;   // 2026-12-03：大きな立体構造のある部屋には、回廊・高台を足さない
    if (r.shape && r.shape !== 'rect') continue;   // 2026-12-03：丸・八角・十字・L 字の部屋にも足さない（四角を前提にした作り）
    if (['ballroom', 'chapel', 'portrait'].includes(r.kind) && r.w >= 9 && r.h >= 8) {
      // 回廊：北の 2 列。その下の列に手すり（両端は階段）
      const railY = r.y + 2;
      // 階段：手すりの列で、上下が床のマス（長椅子などを避ける）。左右の端から 1 つずつ
      const cand = [];
      for (let x = r.x; x < r.x + r.w; x++) if (floor(x, railY) && floor(x, railY - 1) && floor(x, railY + 1)) cand.push(x);
      if (cand.length < 2) continue;
      const steps = [cand[0], cand[cand.length - 1]];
      const ok = tryRoom(w, h, tiles, deco, (set) => {
        for (let x = r.x; x < r.x + r.w; x++) {
          if (!floor(x, railY) || !notStart(x, railY)) continue;
          if (steps.includes(x)) set(x, railY, TILE.FLOOR, DECO.STEPS);
          else set(x, railY, TILE.WALL, DECO.RAIL);
        }
        return true;
      });
      if (!ok) continue;
      any = true;
      for (let y = r.y; y < railY; y++) for (let x = r.x; x < r.x + r.w; x++) {
        if (!floor(x, y)) continue;
        deco[y * w + x] = DECO.BALCONY;
        height[y * w + x] = 1;
        if (y === r.y && (x - r.x) % 2 === 1) perch.push({ x, y });
      }
      for (const x of steps) if (floor(x, railY)) height[railY * w + x] = 1;
      // 回廊から廊下（部屋の外の床）へ出るところは、入口の段（廊下から上がれる）
      for (let y = r.y; y < railY; y++) for (let x = r.x; x < r.x + r.w; x++) {
        if (!floor(x, y)) continue;
        const out = [[x - 1, y], [x + 1, y], [x, y - 1]].some(([nx, ny]) => floor(nx, ny) && (nx < r.x || nx >= r.x + r.w || ny < r.y));
        if (out) deco[y * w + x] = DECO.STEPS;
      }
    } else if (r.kind === 'shrine' && r.h >= 7 && r.w >= 5) {
      // 高台：奥の半分。真ん中に石段
      const yb = r.y + Math.floor(r.h / 2);   // ここから下は、ふつうの高さ
      any = true;
      // 2026-12-03：高台の上の置き物（社・石灯籠・桜・生け垣。壁）も、高台の高さ（下に台を描く。浮かない）
      for (let y = r.y; y < yb; y++) for (let x = r.x; x < r.x + r.w; x++) if (floor(x, y) || tiles[y * w + x] === TILE.WALL) height[y * w + x] = 1;
      const sx = c.x;
      if (floor(sx, yb - 1)) deco[(yb - 1) * w + sx] = DECO.STEPS;
      // 高台から廊下（部屋の外の床）へ出るところも、石段
      for (let y = r.y; y < yb; y++) for (let x = r.x; x < r.x + r.w; x++) {
        if (!floor(x, y) || deco[y * w + x] !== DECO.NONE) continue;
        const out = [[x - 1, y], [x + 1, y], [x, y - 1]].some(([nx, ny]) => floor(nx, ny) && (nx < r.x || nx >= r.x + r.w || ny < r.y));
        if (out) deco[y * w + x] = DECO.STEPS;
      }
    } else if (r.kind === 'bath' && r.w >= 7 && r.h >= 7) {
      // 湯船の中の十字の通り道：一段低い。縁とのつなぎ目は段
      const inner = (x, y) => x > r.x + 1 && y > r.y + 1 && x < r.x + r.w - 2 && y < r.y + r.h - 2;
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
        if (!floor(x, y) || !inner(x, y) || (x !== c.x && y !== c.y)) continue;
        height[y * w + x] = -1;
        any = true;
        const joint = !inner(x - 1, y) || !inner(x + 1, y) || !inner(x, y - 1) || !inner(x, y + 1);
        if (joint) deco[y * w + x] = DECO.STEPS;
      }
    }
  }
  return { height: any ? height : null, perch };
}

/**
 * 床と壁の飾り（2026-12-08。ui/manor3d.js が描く）。地図ができあがったあと（階段・地下室のあと）に呼ぶ
 *   runner：廊下の絨毯（1：廊下のマス。絵は、となりが壁の辺だけ、床の板を少し見せて金の線）
 *   sill：部屋の戸口の真鍮の敷居（廊下側のマス。ビット 1 北・2 南・4 西・8 東 に部屋）
 *   windows：外の壁（北が地図のはしまで壁）の、カーテンの掛かった高窓。moon：窓の手前の床の月明かり（3 → 1）
 *   rugs：玄関ホール・客室の敷物（部屋の内側）
 *   部屋をまるごと広げた階（theme）では、廊下も、その部屋の床と壁なので、廊下の絨毯・窓は付けない（客室・ホールの中だけ）
 */
export function mansionFloorDecor({ w, h, tiles, deco, height, mansion }) {
  const at = (x, y) => y * w + x;
  const K = mansion.kindMap;
  const theme = mansion.theme && MANSION_ROOM_BY_ID[mansion.theme] ? mansion.theme : null;
  const PLAIN = new Set(['hall', 'guest'].map((id) => MANSION_ROOM_BY_ID[id].index));
  const floor = (x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[at(x, y)] !== TILE.WALL;
  const flat = (x, y) => floor(x, y) && !(height?.[at(x, y)]) && (deco[at(x, y)] === DECO.NONE || deco[at(x, y)] === DECO.BOOKS);
  const runner = new Uint8Array(w * h);
  const sill = new Uint8Array(w * h);
  if (!theme) {
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      if (K[at(x, y)] || !flat(x, y)) continue;
      runner[at(x, y)] = 1;
    }
  }
  // 戸口：廊下のマスのとなりが部屋（どの部屋でも）
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (K[at(x, y)] || !floor(x, y)) continue;
    let b = 0;
    if (floor(x, y - 1) && K[at(x, y - 1)]) b |= 1;
    if (floor(x, y + 1) && K[at(x, y + 1)]) b |= 2;
    if (floor(x - 1, y) && K[at(x - 1, y)]) b |= 4;
    if (floor(x + 1, y) && K[at(x + 1, y)]) b |= 8;
    sill[at(x, y)] = b;
  }
  // 外の高窓と月明かり：手前の床が、ふつうの廊下（theme の無い階）か、玄関ホール・客室
  const windows = new Set();
  const moon = new Uint8Array(w * h);
  const plainFloor = (x, y) => floor(x, y) && (K[at(x, y)] ? PLAIN.has(K[at(x, y)]) : !theme);
  for (let y = 1; y < h - 1; y++) for (let x = 2; x < w - 2; x++) {
    if (tiles[at(x, y)] !== TILE.WALL || deco[at(x, y)] || !plainFloor(x, y + 1)) continue;
    let outer = true;
    for (let yy = y - 1; yy >= 0 && outer; yy--) if (tiles[at(x, yy)] !== TILE.WALL) outer = false;
    if (!outer || x % 3 !== 1) continue;
    if (tiles[at(x - 1, y)] !== TILE.WALL || tiles[at(x + 1, y)] !== TILE.WALL) continue;   // 角・戸口の横は、よける
    windows.add(at(x, y));
    for (let k = 1; k <= 3; k++) { const yy = y + k; if (yy < h && floor(x, yy)) moon[at(x, yy)] = Math.max(moon[at(x, yy)], 4 - k); else break; }
  }
  // 敷物：玄関ホール・客室の内側（ふちから 2 マス）。小さすぎる部屋・形の変わった部屋には敷かない
  const rugs = [];
  for (const r of mansion.rooms) {
    if (r.kind !== 'hall' && r.kind !== 'guest') continue;
    if (r.structure || (r.shape && r.shape !== 'rect')) continue;
    const x0 = r.x + 2; const x1 = r.x + r.w - 3; const y0 = r.y + 2; const y1 = r.y + r.h - 3;
    if (x1 - x0 < 2 || y1 - y0 < 1) continue;
    let ok = 0; let all = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { all++; if (floor(x, y) && !height?.[at(x, y)]) ok++; }
    if (ok < all * 0.8) continue;
    rugs.push({ x0, y0, x1, y1, pal: r.kind === 'hall' ? 0 : ((r.x * 7 + r.y * 3) % 2) + 1 });
  }
  return { runner, sill, windows, moon, rugs };
}
