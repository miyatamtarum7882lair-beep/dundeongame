// File: src/dungeon/floor/dressing.js
// 階を作る 4：仕上げ。ステージごとの部屋のしくみ・高低差・見通しのすき間
import { pickGambleSpots } from '../districtTerrains.js';
import { buildBrothel } from './brothel.js';
import { buildCastle, castleMix, castlePropsAfterRelief } from '../castleRooms.js';
import { castleFloorDecor } from '../castleLayout.js';
import { CASTLE_CAST_CFG } from '../../data/castleCast.js';
import { DECO, TILE, CASTLE_OPEN_DECO, ROOT_OPEN_DECO } from '../tiles.js';
import { MANSION_ROOMS, MANSION_FAVORITES, MANSION_FAV_CHANCE } from '../../data/mansionRooms.js';
import { ENEMIES_BY_ID } from '../../data/enemies.js';
import { openAround8 } from '../meadowTerrains.js';
import { mansionMix } from './spawns.js';
import { addRelief } from '../terrainRelief.js';
import { stairHallHeights } from '../stairHalls.js';
import { mansionFloorDecor } from '../mansionRooms.js';
import { hedgeGaps, ROOT_GAP, FENCE_TERRAINS, FENCE_GAP, VINE_GAP } from '../hedgeGaps.js';

/** 繁華街：街区のしくみの場所と、賭けのイベント */
export function dressDistrict(F) {
  const { dist0, enemySpawns, w, SC, terrain, tiles, cells, start, stairs, rnd, ri } = F;

  // 繁華街：街区のしくみの場所と、賭けのイベント（最後の階＝カジノには無い）
  let district1 = null;
  if (dist0) {
    const taken2 = new Set(enemySpawns.map((s) => s.y * w + s.x));
    const G = SC.gambles;
    const gambles = G && terrain !== 'casino' ? pickGambleSpots({ w, tiles, cells, start, stairs, taken: taken2, rnd, ri, G }) : [];
    district1 = { terrain, ...dist0.info, gambles };
  }
  Object.assign(F, { district1 });
}

/** 淫魔城：扉・鏡・呼び鈴・部屋の種類・看板の組 */
export function dressCastle(F) {
  const { variant, w, h, tiles, deco, rooms, start, stairs, enemySpawns, cells, rnd, ri, prisonCells, castleGrid, castleBase, castleLevel, SC, enemySpawnWeights } = F;
  // 大娼館：扉・鏡張りの壁・呼び鈴など
  const brothel = variant ? buildBrothel({ w, h, tiles, deco, rooms, start, stairs, enemySpawns, cells, rnd, ri, V: variant }) : null;
  // 淫魔城の部屋（2026-12-05。dungeon/castleRooms.js）：部屋ごとの種類と印。得意な子・部屋の組み合わせ
  if (brothel) {
    const tk = new Set([...enemySpawns.map((sp) => sp.y * w + sp.x), ...brothel.bells.map((b) => b.y * w + b.x), ...brothel.zones.map((z) => z.y * w + z.x), ...brothel.greeters.map((g) => g.y * w + g.x), ...(brothel.throne ? [brothel.throne.y * w + brothel.throne.x] : [])]);
    brothel.castle = buildCastle({ w, h, tiles, deco, rooms, start, stairs, rnd, wing: variant.id, taken: tk, closed: new Set(prisonCells.filter((c) => !c.open).flatMap((c) => c.inside.map((q) => q.y * w + q.x))) });
    const gals = castleGrid?.galleries ?? castleBase?.grid?.galleries ?? null;
    if (gals) Object.assign(brothel.castle, castleFloorDecor({ w, h, tiles, deco, rooms, galleries: gals, level: castleLevel }));   // 床の飾り：回廊の絨毯・広間の敷物（2026-12-08）
    if (!variant.throne) castleMix({ enemySpawns, castle: brothel.castle, w, rnd, ri, MX: SC.mix ?? {}, weights: enemySpawnWeights, combos: F.opts.combos ?? [], sigN: CASTLE_CAST_CFG.signature });   // 看板の組（battle/castleCall.js）
  }
  Object.assign(F, { brothel });
}

/** 夢見の屋敷：鳥居と、部屋が得意な子 */
export function dressMansion(F) {
  const { mansion, deco, w, enemySpawns, enemySpawnWeights, rnd, ri, SC } = F;
  if (mansion) {
    mansion.torii = mansion.torii.filter((t) => deco[t.y * w + t.x] === DECO.TORII);   // 階段になった鳥居は、なくす
    if (mansion.torii.length === 1) { const t1 = mansion.torii[0]; deco[t1.y * w + t1.x] = DECO.NONE; mansion.torii = []; }   // 1 つだけ残った鳥居は、飛ぶ先が無いので消す
    // 部屋が得意な子（2026-12-01。data/mansionRooms.js の MANSION_FAVORITES）：その部屋の子の一部を入れ替える
    for (const s of enemySpawns) {
      const k = mansion.kindMap[s.y * w + s.x];
      const room = k ? MANSION_ROOMS[k - 1] : null;
      const fav = (MANSION_FAVORITES[room?.id] ?? []).filter((sp) => (enemySpawnWeights[sp] ?? 0) > 0 && !ENEMIES_BY_ID[sp]?.unique && !ENEMIES_BY_ID[sp]?.boss);
      if (fav.length && !s.comboId && !s.role && rnd() < MANSION_FAV_CHANCE) s.species = fav[ri(0, fav.length - 1)];
    }
    mansionMix({ enemySpawns, kindMap: mansion.kindMap, w, rnd, ri, MX: SC.mix ?? {} });
  }
}

/** 高低差：高台・窪地・地下室・大きな立体構造 */
export function raiseRelief(F) {
  const { castleMap, B, stairHalls, enemySpawns, mansion, bossGarden, w, h, tiles, deco, rooms, start, stairs, rnd, ri, terrain, floor, D, preRelief, stageId,
    brothel, variant } = F;
  // 狩り場の起伏（2026-12-02）：高台・窪地・挟み撃ちの通路（屋敷・ボスの階・カジノには足さない）
  // 淫魔城の 2〜6 階：マップごとの高低差（大きな立体構造の種類・名所・地下室・天井の高い広間）
  const RLc = castleMap?.relief && B.relief ? (() => {
    const R0 = B.relief;
    const C0 = castleMap.relief;
    const ST = R0.structures ?? {};
    return { ...R0,
      structures: { ...ST, weights: { ...ST.weights, brothel: C0.weights ?? ST.weights?.brothel }, landmark: { ...ST.landmark, brothel: C0.landmark ?? null }, landmarkChance: { ...(typeof ST.landmarkChance === 'object' ? ST.landmarkChance : {}), brothel: 1 }, min: { ...ST.min, brothel: C0.min ?? ST.min?.brothel }, max: { ...ST.max, brothel: C0.max ?? ST.max?.brothel } },
      basement: { ...R0.basement, brothel: C0.basement ?? R0.basement?.brothel }, tall: { ...R0.tall, brothel: C0.tall ?? R0.tall?.brothel } };
  })() : null;
  const RL0c = RLc ?? B.relief;
  const RL = stairHalls && RL0c ? { ...RL0c, basement: { ...RL0c.basement, brothel: 0 } } : RL0c;   // 淫魔城の 2 枚の階：地下室は無し（下は、もう 1 枚の地図）
  const hoseHere = enemySpawns.some((s) => s.species === 'hoseOnee');   // 地下室の番人（パンストのお姉さん）がいる階は、地下室を掘ってみる
  const own = F.own, ownKeep = [...(F.shut ?? [])].map((i) => ({ x0: i % w, x1: i % w, y0: Math.floor(i / w), y1: Math.floor(i / w) }));   // 低い壁・風車のマスには、何も建てない
  if (own?.basin) ownKeep.push({ x0: own.basin.x - 2, x1: own.basin.x + own.basin.w + 1, y0: own.basin.y - 2, y1: own.basin.y + own.basin.h + 1 });   // 遺跡の泉のまわりにも
  const relief = RL && own?.height
    ? addRelief({ w, h, tiles, deco, rooms, start, stairs, rnd, ri, R: RL, stageId: stageId ?? 'dungeon', terrain, baseHeight: own.height, stairMeta: own.stairMeta, onlyBasement: true, forceBasement: hoseHere, keep: ownKeep })   // 風車の丘（2026-12-31）：高さは、もう決まっている。足すのは地下だけ
    : RL && mansion && !bossGarden
    ? addRelief({ w, h, tiles, deco, rooms, start, stairs, rnd, ri, R: RL, stageId: 'mansion', terrain: terrain ?? (floor >= D.floorsPerDungeon ? 'throne' : null), baseHeight: mansion.height, onlyBasement: true, forceBasement: hoseHere, stairMeta: preRelief?.stairMeta ?? null,
      keep: mansion.throne ? [{ x0: mansion.throne.x - 2, x1: mansion.throne.x + 2, y0: mansion.throne.y - 3, y1: mansion.throne.y + 6 }] : null   /* 主の間：玉座のうしろに、地下の入口を掘らない（2026-12-31。掘ると、玉座が置けなかった） */ })   // 屋敷：地下室だけ（2026-12-02）。立体構造は、置き物より先に（preRelief）
    : RL && !mansion && !bossGarden && terrain !== 'casino' && !(RL.flat ?? []).includes(terrain) && (RL.stages ?? []).includes(stageId ?? 'dungeon')
    ? addRelief({ w, h, tiles, deco, rooms: brothel ? rooms.filter((r, k) => !r.atrium && !r.openAbove && (brothel.castle?.reserved?.some((q) => q.x === r.x && q.y === r.y) || !brothel.doors?.some((d) => d.room === k))) : rooms,   /* 淫魔城の 2〜6 階：空けておいた大きな部屋 2 つにも（2026-12-05） */ start, stairs, rnd, ri, R: RL, stageId: stageId ?? 'dungeon', terrain: variant?.id ?? terrain, forceBasement: hoseHere,
      keep: own ? ownKeep : brothel?.throne ? [{ x0: brothel.throne.x - 3, x1: brothel.throne.x + 3, y0: brothel.throne.y - 2, y1: brothel.throne.y + 6 }] : null }) : null;   // 大娼館の扉のある部屋（個室）には足さない
  if (relief && preRelief) Object.assign(relief, { daises: preRelief.daises, structures: preRelief.structures, hills: preRelief.hills });
  Object.assign(F, { relief });
}

/** 淫魔城：高い所の印を外し、立体構造の部屋にも置き物を */
export function dressCastleRelief(F) {
  const { brothel, relief, w, deco, h, tiles, start, stairs, rnd, prisonCells, enemySpawns } = F;
  const busy = brothel ? new Set([...enemySpawns, ...(brothel.bells ?? []), ...(brothel.zones ?? []), ...(brothel.greeters ?? []), ...(brothel.throne ? [brothel.throne] : [])].map((q) => q.y * w + q.x)) : null;   // 置き物を置かないマス（2026-12-29）
  if (brothel?.castle && relief?.height) brothel.castle.marks = brothel.castle.marks.filter((m) => !relief.height[m.y * w + m.x] && deco[m.y * w + m.x] !== DECO.STEPS && deco[m.y * w + m.x] !== DECO.LADDER);   // 淫魔城の印は、高い所・段の上には置かない
  if (brothel?.castle?.theme) castlePropsAfterRelief({ w, h, tiles, deco, busy, castle: brothel.castle, height: relief?.height ?? null, start, stairs, rnd, closed: new Set(prisonCells.filter((c) => !c.open).flatMap((c) => c.inside.map((q) => q.y * w + q.x))) });   // 立体構造の部屋にも置き物（2026-12-05）
  if (brothel?.castle?.rooms.some((r) => r.kind === 'womb') && !brothel.castle.marks.some((m) => m.id === 'core')) {
    // 胎内の芯：高台・くぼみに消されたら、胎内の平らな床のまん中寄りに置きなおす
    const r = brothel.castle.rooms.find((q) => q.kind === 'womb');
    const cx = r.x + r.w / 2; const cy = r.y + r.h / 2;
    let best = null;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      const k = y * w + x;
      if (tiles[k] !== TILE.FLOOR || deco[k] || relief?.height?.[k] || (x === start.x && y === start.y)) continue;
      const d = Math.abs(x - cx) + Math.abs(y - cy);
      if (!best || d < best.d) best = { x, y, d };
    }
    if (best) brothel.castle.marks.push({ x: best.x, y: best.y, id: 'core' });
  }   // 屋敷：狙撃の台など（exploration.setupRelief）
}

/** 淫魔城の大階段の、段と高さ */
export function raiseStairHalls(F) {
  const { relief, preRelief, stairHalls, w, h, tiles, deco } = F;
  let stairMeta = relief?.stairMeta ?? preRelief?.stairMeta ?? null;
  let castleHeight = null;
  let tallMask = null;
  if (stairHalls) {   // 大階段の段と高さ（下の階：南から北へ 10 段上る／上の階：北から南へ 10 段下りる）。まわりの壁は高く
    castleHeight = relief?.height ?? new Int8Array(w * h);
    stairMeta ??= new Map();
    tallMask = relief?.tallMask ?? new Uint8Array(w * h);
    for (const sh of stairHalls) stairHallHeights({ w, h, tiles, deco, height: castleHeight, meta: stairMeta, tallMask, sh });
  }
  Object.assign(F, { stairMeta, castleHeight, tallMask });
}

/** 床の飾りと、すき間から向こうが見える薄い壁 */
export function openGaps(F) {
  const { mansion, w, h, tiles, deco, relief, variant, rnd, castleHeight, stageId, brothel, district, meadow, terrain, fixedMap } = F;
  // 落とし穴（上の階）：吹き抜けのまわりの回廊と、廊下に。半分は隠れている
  if (mansion) mansion.decor = mansionFloorDecor({ w, h, tiles, deco, height: relief?.height ?? mansion.height ?? null, mansion });   // 屋敷の廊下の絨毯・戸口・高窓・敷物（2026-12-08。ui/manor3d.js）
  if (variant?.id === 'gate') hedgeGaps({ w, h, tiles, deco, rnd, height: castleHeight ?? relief?.height ?? null, min: 1 });   // 2026-12-18：地下（堀の水門・外の牢）の壁は生け垣にしない   // 城門前：生け垣のすき間から、向こうが少し見える
  // 2026-12-10：ステージ 1（地下迷宮）：薄い壁を、ところどころ「石垣と、根と蔦の格子」に（DECO.HEDGE。通れない・すき間から奥が少し見える。ui/stage1Craft.js）
  const rootGaps = (stageId ?? 'dungeon') === 'dungeon' && !brothel && !mansion && !district && !meadow && terrain !== 'boss' && !fixedMap;
  if (rootGaps) hedgeGaps({ w, h, tiles, deco, rnd, chance: ROOT_GAP.chance, maxThick: ROOT_GAP.maxThick, height: relief?.height ?? null });
  if (district && FENCE_TERRAINS.has(terrain) && !fixedMap) hedgeGaps({ w, h, tiles, deco, rnd, chance: FENCE_GAP.chance, maxThick: FENCE_GAP.maxThick, height: relief?.height ?? null });   // 金網のフェンス（すき間から向こうが見える）。height：地下の壁・段のきわは、金網にしない（2026-12-31）
  // 2026-12-10：ステージ 2 の森：木と木のあいだの薄い所を、ところどころ「茨の茂み」に（通れない・茂みの上から奥が見える。ui/voidStage2.js）
  if (meadow && !district && terrain === 'forest') hedgeGaps({ w, h, tiles, deco, rnd, chance: VINE_GAP.chance, maxThick: VINE_GAP.maxThick, height: relief?.height ?? null });
  Object.assign(F, { rootGaps });
}

/** 行き止まりの奥のまわりで、通れるマスはここまで（お尻シーフの wall.deadAt と同じ） */
const DEAD_END_OPEN = 2;

/**
 * まだ行き止まりか。あとから隣の小道・泉などが掘られて、まれに抜けられるようになる（500 階に 4 つほど）。
 * そういう所は、行き止まりの一覧に入れない（お尻シーフの待ち伏せ・イベントが、開けた所に出てしまうので。2026-12-28）
 */
const isDeadEnd = (F, end) => openAround8(F.tiles, F.w, F.h, end.x, end.y) <= DEAD_END_OPEN;

/** できあがった階 */
export function floorResult(F) {
  const { variant, brothel, rootGaps, castleLevel, atrium, stairHalls, tallMask, w, h, tiles, deco, rooms, start, stairs, enemySpawns, theme, specialTiles,
    stageId, D, district1, mansion, castleHeight, relief, stairMeta, terrain, prisonCells, deadEnds, bridges, bossGarden, dist0, district, SC, own } = F;
  return { own: own ? { skylights: own.skylights ?? [], inlets: own.inlets ?? [], mills: own.mills ?? [], fields: own.fields ?? [], basin: own.basin ?? null } : null,
    columns: F.columns ?? null, castleVariant: variant?.id ?? null, openDeco: brothel ? CASTLE_OPEN_DECO : rootGaps ? ROOT_OPEN_DECO : null, castleLevel, castleAtrium: atrium, castleHalls: stairHalls, tallMask, w, h, tiles, deco, rooms, start, stairs: { x: stairs.x, y: stairs.y }, enemySpawns, theme, specialTiles, stageId: stageId ?? null, dcfg: D, district: district1, mansion, brothel, height: castleHeight ?? relief?.height ?? mansion?.height ?? own?.height ?? null, relief, stairMeta: stairMeta?.size ? stairMeta : own?.stairMeta?.size ? own.stairMeta : null,
    terrain, cells: [...prisonCells, ...(relief?.basement?.cells ?? [])],   // 地下室の牢も（2026-12-02）
     goldSpots: prisonCells.filter((c) => c.open).map((c) => c.inside[0]), deadEnds: deadEnds.filter((d) => isDeadEnd(F, d.end)).map((d) => ({ ...d.end, mouth: d.mouth ?? null })), bridges, bossSpot: bossGarden?.bossSpot ?? mansion?.throne ?? brothel?.throne ?? dist0?.info?.bossSpot ?? null, boss: Boolean(bossGarden),
    bossMusic: Boolean(district && SC.lastTerrain && terrain === SC.lastTerrain),   // 2026-12-15：東洋の町の楼閣の庭（ボスの曲。ボスの庭園の決まりごと＝罠なしなどは使わない）
    atrium: bossGarden?.perch ? { perch: bossGarden.perch, ground: bossGarden.ground, steps: bossGarden.steps } : null };
}
