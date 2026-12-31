// File: src/dungeon/relief/kit.js
// 高低差（dungeon/terrainRelief.js）：下ごしらえ。建てられる床か・階段や梯子の置き方
import { shuffle } from '../../core/util.js';
import { DECO, TILE } from '../tiles.js';

/** 立体構造を建ててよい床の飾り（街区の石畳・路地・板張りも） */
export const OK_DECO = new Set([DECO.NONE, DECO.GRASS, DECO.FLOWER, DECO.PATH, DECO.ROAD, DECO.PAVE, DECO.LANE, DECO.PLANK]);

export const LM_DECO = new Set([DECO.TAVERN, DECO.CLUB, DECO.DANCE, DECO.EAVES, DECO.PUDDLE, DECO.BOOKS, DECO.CARPET, DECO.SLIME]);   // 2026-12-04：名所だけは、街区・書庫の床の模様（酒場の床・クラブの通路・軒下・路地・散らばった本 など）の上にも建てる

/**
 * 繁華街の一部・東洋の町・学園（2026-12-28）：街区ごとの、建ててよい床。通りの石畳・参道・舞台・廊下は、ふさがない
 *   （ほかのステージは OK_DECO。この表にある街区は、この床と、飾りの無い床だけ）
 */
export const GROUND_OK = {
  club: [DECO.CLUB], rain: [DECO.ROAD, DECO.PUDDLE], tavern: [DECO.TAVERN, DECO.PLANK], slum: [DECO.LANE],   // 繁華街の、床に模様のある街区（前は、名所のほかは建たなかった）
  arcade: [], rooftop: [DECO.ROOFTOP],   // 2026-12-31：アーケード通りは、通りも店も、建てない／屋上のネオンは、屋上の床に（渡り板の上には建てない）
  onsen: [DECO.PAVE, DECO.STONES], inn: [DECO.PLANK, DECO.TATAMI, DECO.GRAVEL], apothecary: [DECO.LANE, DECO.ROAD, DECO.PLANK], sakura: [DECO.MOSS, DECO.PETALS], lakeside: [DECO.SAND, DECO.PAVE, DECO.LANE],
  bamboo: [DECO.GROVE, DECO.SANDO], festival: [],   // 2026-12-31：縁日の参道は、地面そのものが石段で上がる
  classWing: [DECO.CLASSFLOOR, DECO.GRAVEL], clinicLab: [DECO.TILEF, DECO.CLASSFLOOR], gymField: [DECO.GROUND, DECO.MOSS, DECO.GYMFLOOR], poolBeach: [DECO.POOLDECK, DECO.SAND], canteen: [DECO.TILEF], bookMusic: [DECO.REDCARPET, DECO.GYMFLOOR], dormShrine: [DECO.MOSS]
};
/** 広い街区は「部屋 1 つ」で掘ってあるので、建てる場所を 14 × 12 マスほどに分ける（分けないと、広場に 1 つしか建たない） */
function parcels(rooms) {
  const out = [];
  for (const r of rooms) {
    const nx = Math.max(1, Math.round(r.w / 14)), ny = Math.max(1, Math.round(r.h / 12));
    if (nx * ny === 1) { out.push(r); continue; }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = r.x + Math.floor((r.w * i) / nx), y = r.y + Math.floor((r.h * j) / ny);
      out.push({ x, y, w: r.x + Math.floor((r.w * (i + 1)) / nx) - x, h: r.y + Math.floor((r.h * (j + 1)) / ny) - y });
    }
  }
  return out;
}

/** 材料をそろえる：高さの地図・使った所の印・建てられる床か */
export function reliefKit(F) {
  const { stageId, stairMeta, R, baseHeight, w, h, start, stairs, tiles, deco } = F;
  const okDeco = GROUND_OK[F.terrain] ? new Set([DECO.NONE, ...GROUND_OK[F.terrain]]) : OK_DECO;
  if (GROUND_OK[F.terrain]) { F.rooms = parcels(F.rooms); F.openGround = true; }   // openGround：部屋に数えていない広い所（フロア・通り）にも建てる
  const booksOk = stageId === 'dungeon';   // 2026-12-10：崩れた書庫の散らばった本の上にも（書架のロフト・中二階が入るように）
  const mode = { landmark: false };   // landmark：名所を建てているあいだ（LM_DECO の上にも）
  const meta = stairMeta ?? new Map();
  const out = { height: null, daises: [], hollows: [], ambushes: [], hills: [], halls: [], tallMask: null, basement: null, structures: [], stairMeta: meta, used: null };
  if (!R) return out;
  const height = baseHeight ? Int8Array.from(baseHeight) : new Int8Array(w * h);   // 屋敷：もとの高さに重ねる
  const used = new Uint8Array(w * h);
  for (const k of F.keep ?? []) for (let y = Math.max(0, k.y0); y <= Math.min(h - 1, k.y1); y++) for (let x = Math.max(0, k.x0); x <= Math.min(w - 1, k.x1); x++) used[y * w + x] = 1;
  out.used = used;
  const at = (x, y) => y * w + x;
  const isStart = (x, y) => (start && start.x === x && start.y === y) || (stairs && stairs.x === x && stairs.y === y);
  const plain = (x, y) => x > 0 && y > 0 && x < w - 1 && y < h - 1 && tiles[at(x, y)] === TILE.FLOOR && (okDeco.has(deco[at(x, y)]) || (mode.landmark && LM_DECO.has(deco[at(x, y)])) || (booksOk && deco[at(x, y)] === DECO.BOOKS)) && !used[at(x, y)] && !isStart(x, y) && !height[at(x, y)];
  // 四角（x0, y0, rw, rh）とまわり 1 マスが、ぜんぶふつうの床
  const fits = (x0, y0, rw, rh) => {
    for (let y = y0 - 1; y <= y0 + rh; y++) for (let x = x0 - 1; x <= x0 + rw; x++) if (!plain(x, y)) return false;
    return true;
  };
  const mark = (x0, y0, rw, rh) => { for (let y = y0 - 1; y <= y0 + rh; y++) for (let x = x0 - 1; x <= x0 + rw; x++) used[at(x, y)] = 1; };
  Object.assign(F, { mode, meta, out, height, used, at, isStart, plain, fits, mark });
}

/** 立体構造の道具：場所えらび・階段・梯子・高さの四角 */
export function structureKit(F) {
  const { rooms, rnd, ri, fits, R, stageId, terrain, height, at, deco, meta } = F;
  const order = shuffle([...rooms].filter((r) => r.w >= 6 && r.h >= 5), rnd);
  const place = (r, minW, maxW, minH, maxH) => {
    for (let k = 0; k < 10; k++) {
      const rw = ri(minW, Math.min(maxW, r.w - 2));
      const rh = ri(minH, Math.min(maxH, r.h - 2));
      if (rw < minW || rh < minH) return null;
      const x0 = r.x + 1 + ri(0, Math.max(0, r.w - rw - 2));
      const y0 = r.y + 1 + ri(0, Math.max(0, r.h - rh - 2));
      if (fits(x0, y0, rw, rh)) return { x: x0, y: y0, w: rw, h: rh };
    }
    return null;
  };
  // 2026-12-03：大きな立体構造。部屋の大きい順に、種類が続かないように選ぶ（高さは 1 階ぶん＝ 4 段まで。段々の広間・階段ピラミッドは 6 段）
  //   dais 高台（2 段）／terrace 段々の広間（奥へ 2→4→6 段）／arena すり鉢の闘技場（外周 -2・中 -4）／ziggurat 階段ピラミッド（2→4→6 段）／
  //   mezzanine 中二階（奥の帯 4 段。まっすぐな 4 段の階段と、梯子）／bridge 渡り廊下（両端の塔 4 段を高い通路でつなぐ。階段と梯子）／
  //   imperial 大階段（中央の階段 → 踊り場 2 段 → 左右に分かれる階段 → 回廊 4 段）／loft 梯子のロフト（5 段。梯子でしか上れない）
  //   どれも部屋のふちから 1 マス内側（まわりは高さ 0 のまま）なので、部屋の通り抜けはふさがない。高い所の手前のふちは、狙撃の位置（perch）
  const ST = R.structures ?? {};
  const W00 = ST.weights?.[stageId] ?? { dais: 1, terrace: 1, arena: 1, ziggurat: 1, mezzanine: 1, bridge: 1, imperial: 1, loft: 1 };
  // 2026-12-10：マップ（地形）ごとの出やすさの倍率（その地形らしい構造が出やすい。牢獄＝看守の渡り廊下・書庫＝中二階 など）
  const TM = (terrain && (stageId === 'mansion' || stageId === 'brothel' ? ST.terrainMul?.[stageId]?.[terrain] : ST.terrainMul?.[terrain])) || null;
  const W0 = TM ? Object.fromEntries([...new Set([...Object.keys(W00), ...Object.keys(TM)])].map((k) => [k, (W00[k] ?? 0) * (TM[k] ?? 1) + (W00[k] == null ? TM[k] : 0)])) : W00;
  const nWant = rnd() < (ST.chance?.[stageId] ?? 0.9) ? ri(ST.min?.[stageId] ?? 1, ST.max?.[stageId] ?? 3) : 0;
  const setH = (x, y, v) => { height[at(x, y)] = v; };
  // 重みつきで 1 つ選ぶ（[[値, 重み], ...]）
  const pickW = (list) => { let t = rnd() * list.reduce((a, [, w2]) => a + w2, 0); for (const [v, w2] of list) { t -= w2; if (t <= 0) return v; } return list[list.length - 1][0]; };
  // 段 1 マス（top・bot：上と下の高さ。dx, dy：下りる向き）
  const stairTile = (x, y, top, bot, dx, dy) => {
    deco[at(x, y)] = DECO.STEPS;
    height[at(x, y)] = top;
    meta.set(at(x, y), { top, bot, dx, dy });
  };
  // 続く階段：(x, y) から (ux, uy) の向きへ n マス上る。from の高さから to の高さへ（1 マスで (to - from) / n 段）
  const flight = (x, y, ux, uy, from, to, n) => {
    const tiles2 = [];
    for (let i = 0; i < n; i++) {
      const bot = Math.round(from + ((to - from) * i) / n);
      const top = Math.round(from + ((to - from) * (i + 1)) / n);
      const px = x + ux * i;
      const py = y + uy * i;
      stairTile(px, py, top, bot, -ux, -uy);
      tiles2.push({ x: px, y: py });
    }
    return tiles2;
  };
  // 梯子：(x, y) の床（高さ bot）から、(ux, uy) の向きの台（高さ top）へ
  const ladder = (x, y, ux, uy, bot, top) => {
    deco[at(x, y)] = DECO.LADDER;
    height[at(x, y)] = bot;
    meta.set(at(x, y), { top, bot, dx: -ux, dy: -uy, ladder: true });
    return { x, y };
  };
  const rect = (x0, y0, rw, rh, v) => { for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) setH(x, y, v); };
  const frontPerch = (q, y, skip = []) => {
    const p = [];
    for (let x = q.x; x < q.x + q.w; x++) if (!skip.some((s) => s.x === x && s.y === y) && deco[at(x, y)] !== DECO.STEPS) p.push({ x, y });
    return p;
  };
  Object.assign(F, { order, place, ST, W0, nWant, setH, pickW, stairTile, flight, ladder, rect, frontPerch });
}
