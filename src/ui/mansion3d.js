// File: src/ui/mansion3d.js
// ステージ 4「夢見の屋敷」を、遠近の見下ろしで描く（2026-12-02。ui/perspective.js・dungeonView.drawPersp）。
//   床：部屋ごとの床（mansionView.drawMansionFloor）を真上から裏の絵に描いて、遠近で貼る。湯船は一段低い水面
//   壁：壁紙と腰板の手前の面（肖像画も）と、天井の色の上面の、背の高い箱
//   置き物：長椅子・ピアノ・歯車・大きな葉・干したシーツ・衣装棚・ベッド・大釜・社・鳥居・椅子は、立てた絵（奥ほど小さい・足もとに影）
//   本棚・手すり・生け垣は、ステージ 1・2 の立体を使う
import { drawMansionWall, drawMansionSprite, portraitArt } from './mansionView.js';
import { paintTile, drawBox } from './district3d.js';
import { glSceneActive, glSnap, glQuad } from './glScene.js';
import { drawBoxGL } from './district3d.js';
import { drawHedgePersp } from './meadow3d.js';
import { liftAt, levelH, floorAlong } from '../dungeon/levels.js';
import { cellBox } from './cellBox.js';
import { poly } from './drawKit.js';
import { meltLayer } from './meltLayer.js';
import { shrineWallAt, drawShrineWall, drawToriiPersp, drawLanternPersp, drawShrineHallPersp } from './shrine3d.js';
import { SAKURA_BOX, drawSakuraPersp } from './sakura3d.js';
import { libraryRoomAt, libraryWallArt, drawBookcasePersp, drawDeskPersp } from './library3d.js';
import { bathRoomAt, bathWallArt, drawBathSteamPersp } from './bath3d.js';
import { wallOfKindAt, cachedArt } from './room3dKit.js';
import { manorWallArt } from './manor3d.js';
import { chapelRoomAt, chapelWallArt, drawPewPersp, drawAltarPersp, drawConfessPersp } from './chapel3d.js';
import { greenhouseRoomAt, greenhouseWallArt, drawPlantPersp } from './greenhouse3d.js';
import { ballroomWallArt, drawCandelabraPersp } from './ballroom3d.js';
import { musicRoomAt, musicWallArt, drawPianoPersp, drawHarpPersp } from './music3d.js';
import { diningRoomAt, diningWallArt, drawDiningChairPersp } from './dining3d.js';
import { kitchenWallArt } from './kitchen3d.js';
import { labWallArt, drawCauldronPersp } from './lab3d.js';
import { galleryWallArt, drawBustPersp } from './portrait3d.js';
import { punishWallArt, drawHeartCagePersp } from './punish3d.js';
import { dormRoomAt, dormWallArt, drawBunkPersp, drawWardrobePersp } from './dorm3d.js';
import { clockRoomAt, clockWallArt, drawCogPersp, drawGrandClockPersp } from './clock3d.js';
import { laundryRoomAt, laundryWallArt, drawSheetPersp, drawTubPersp } from './laundry3d.js';
import { gardenRoomAt, gardenWallArt, gardenCorridorWallAt, gardenOuterArt, gardenTopAt, gardenVoidH, HEDGE_H, drawGardenHedgePersp, drawGardenLampPersp, drawRoseArchPersp } from './garden3d.js';
import { wallTrimGL, trimOfStyle, COURT_TRIM, WALL_TRIM } from './relief/wallTrim.js';
import { canMake } from '../core/util.js';
import { TILE, DECO } from '../dungeon/tiles.js';
import { torchAt } from './stone/walls.js';
import { shadeQuad, drawFaceTrap, drawSconce } from './stone/light.js';
import { drawWallPersp, drawRailPersp } from './stone/persp.js';
import { SHADE01, glSconce } from './stone/gpu.js';
import { addedWindowAt } from './windowLight.js';
import { nearHearth } from '../dungeon/hearths.js';
import { glowArt } from './relief/columnArt.js';

/**
 * 部屋の壁の絵（2026-12-03。書庫は壁いっぱいの本棚、大浴場はタイル…。壁の高さぶんの絵で、引き伸ばさない）。上から順に、当てはまる部屋
 *   2026-12-31：燭台・足した窓・暖炉・柱時計のあるマスは、飾りの無い壁に（額や皿の棚に、窓と燭台が重なっていた）
 */
const ROOM_WALLS = [
  ['portrait', galleryWallArt], ['dorm', dormWallArt], ['punish', punishWallArt], ['library', libraryWallArt], ['bath', bathWallArt], ['chapel', chapelWallArt], ['garden', gardenWallArt],
  ['greenhouse', greenhouseWallArt], ['ballroom', ballroomWallArt], ['music', musicWallArt], ['dining', diningWallArt], ['kitchen', kitchenWallArt], ['laundry', laundryWallArt], ['lab', labWallArt], ['clock', clockWallArt]
];
/** 飾りの無い壁にするか：0 そのまま・1 燭台のうしろ・2 窓・暖炉・柱時計のうしろ */
const bareWall = (map, x, y) => (addedWindowAt(map, x, y) || nearHearth(map, x, y) || map.decoAt?.(x, y + 1) === DECO.GCLOCK ? 2 : torchAt(map, x, y) ? 1 : 0);
function roomWallArt(exp, map, T, WH, x, y) {
  const row = ROOM_WALLS.find(([kind]) => wallOfKindAt(exp, map, kind, x, y));
  return row ? row[1](T, WH, x, y, bareWall(map, x, y)) : null;
}
/** 通り口のアーチの上の壁の絵（2026-12-31。ui/view/archWall.js）：(x, y) の壁の、飾りの無い面と上面 */
export function plainWallArt(exp, map, T, WH, x, y) {
  const a = roomWallArt(exp, map, T, WH, x, y) ?? manorWallArt(exp, map, T, WH, x, y, true);
  return a ? { img: a.side ?? a.face, cap: a.cap ?? null } : null;
}

/** 肖像画の額（GPU。2026-12-31）：壁は、となりと同じ面。前は、この壁だけ 2D で描いていて、金の回りぶちと天板が、となりとずれていた */
function portraitGL(P, exp, x, y, T, cam, WH, time, { alpha, dim }) {
  const pu = exp?.mansion?.portraitUnits?.find((u) => u.tx === x && u.ty === y);
  const kiss = pu?.prop?.aim != null;   // 構えている（投げキッスの前）：片目をつむって、手のひらを差し出す。額のまわりが桃色に光る
  const img = portraitArt(kiss, pu?.prop?.girl ?? null);   // 2026-12-04：口がチャームポイントの子の肖像
  if (!img) return;
  const fy = (y + 1) * T - cam.y + 0.7, ax = x * T - cam.x + 10, bx = ax + T - 20, hb = Math.min(WH * 0.3, 56), ht = hb + (bx - ax) * (80 / 60);
  const G = (wx, h) => P.ground(wx, fy, h), quad = (im, e, c, blend) => glQuad(im, G(ax - e, ht + e), G(bx + e, ht + e), G(bx + e, hb - e), G(ax - e, hb - e), 0, 0, im.width, im.height, c, blend);
  if (kiss) quad(glowArt('255,60,140'), 26, [1, 1, 1, (0.75 + 0.2 * Math.sin(time * 1.8)) * alpha], 'add');
  glQuad(null, G(ax + 3, hb + 1), G(bx + 4, hb + 1), G(bx + 4, hb - 4), G(ax + 3, hb - 4), 0, 0, 0, 0, [0.1, 0, 0.07, 0.4 * alpha]);   // 額の下の影（壁から少し浮いている）
  const t = dim ? 0.5 : 1;
  quad(img, 0, [t, t, t, alpha]);
}

/** 狐の社の立体の置き物（2026-12-03。ui/shrine3d.js）：鳥居（床）・社・石灯籠・桜（壁） */
const SHRINE_PROPS = new Set([DECO.TORII, DECO.SHRINE, DECO.LANTERN, DECO.SAKURA]);
function drawShrinePropPersp(view, g, map, x, y, T, P, cam, time, alpha, dim) {
  const d = map.deco[y * map.w + x];
  const PC = view.B.render.persp;
  // 高台（社の奥の半分）の上に立つ：自分のマスの高さ（2026-12-03：壁の置き物にも高さを持たせ、下に台を描く。前は手前の床の高さで、下が空いて浮いていた）
  const lift = Math.max(0, liftAt(map, x, y, PC));
  const PL = lift ? { ...P, ground: (wx, wy, h = 0) => P.ground(wx, wy, h + lift) } : P;
  // 主人公・女の子が後ろにいると、その姿の所だけ溶ける（ui/meltLayer.js。2026-12-24）
  const x0 = x * T - cam.x;
  const y0 = y * T - cam.y;
  meltLayer(g, cellBox(PL, x, y, T, cam.x, cam.y, d === DECO.SAKURA ? SAKURA_BOX : { mx: 1.25, back: 1.25, front: 1.25, h1: 230 }), y, alpha, (c, a) => {
    if (d === DECO.TORII) drawToriiPersp(c, PL, x0, y0, T, time, a);
    else if (d === DECO.SHRINE) drawShrineHallPersp(c, PL, x0, y0, T, time, a);
    else if (d === DECO.LANTERN) drawLanternPersp(c, PL, x0, y0, T, time, a);
    else drawSakuraPersp(c, PL, x0, y0, T, time, a, x * 7 + y * 13);
  }, dim ? 0.4 : 0);
}

/** 立てた絵の置き物か（壁の置き物と、床の鳥居・椅子） */
export function mansionSpriteAt(map, x, y) {
  const i = y * map.w + x;
  const d = map.deco[i];
  if (map.tiles[i] === TILE.WALL) return d === DECO.PEW || d === DECO.PIANO || d === DECO.COG || d === DECO.LEAF || d === DECO.SHEET || d === DECO.WARDROBE || d === DECO.BED || d === DECO.CAULDRON || d === DECO.SHRINE;
  return d === DECO.TORII || d === DECO.CHAIR;
}
const isProp = (map, x, y) => mansionSpriteAt(map, x, y) || map.deco[y * map.w + x] === DECO.LANTERN || map.deco[y * map.w + x] === DECO.SAKURA || map.deco[y * map.w + x] === DECO.DESK || map.deco[y * map.w + x] === DECO.ALTAR || map.deco[y * map.w + x] === DECO.GLAMP || map.deco[y * map.w + x] === DECO.CANDELA || map.deco[y * map.w + x] === DECO.HARP || map.deco[y * map.w + x] === DECO.TUB || map.deco[y * map.w + x] === DECO.GCLOCK || map.deco[y * map.w + x] === DECO.BUST || map.deco[y * map.w + x] === DECO.HCAGE;

/** GPU で描く壁か（2026-12-24。2026-12-27：書庫の本棚と、生け垣も）：肖像画・手すり・置き物は、ちがう */
export function mansionWallGLAt(map, exp, x, y) {
  const i = y * map.w + x;
  const d = map.deco[i];
  if (map.tiles[i] !== TILE.WALL) return false;
  if (d === DECO.HEDGE || (d === DECO.SHELF && libraryRoomAt(exp, x, y))) return true;
  return !isProp(map, x, y) && !NOT_PAPER.has(d);
}
const NOT_PAPER = new Set([DECO.SHELF, DECO.RAIL, DECO.WATER, DECO.TABLE, DECO.CONFESS, DECO.ARCH, DECO.BARS, DECO.BARREL]);
/** 2D で描く、背の高い壁の仲間か（本棚・生け垣）：主人公の手前では、置き物より広く溶ける */
export function mansionTallAt(map, exp, x, y) {
  const d = map.deco[y * map.w + x];
  return d === DECO.PORTRAIT || d === DECO.SHELF || d === DECO.HEDGE || (!d && gardenCorridorWallAt(exp, map, x, y));
}

/**
 * 絵の下の端（絵のある一番下の行。0〜1）。置き物の種類ごとに一度だけ調べる（2026-12-03）
 *   長椅子・シーツ・ピアノなどは、マスの絵の下に空きがあり、そのまま地面に立てると、影から離れて浮いて見えていた
 */
const bottomOf = new Map();
function artBottom(img, key) {
  if (bottomOf.has(key)) return bottomOf.get(key);
  let b = 1;
  try {
    const { data, width, height } = img.getContext('2d').getImageData(0, 0, img.width, img.height);
    let last = -1;
    for (let yy = height - 1; yy >= 0 && last < 0; yy--) for (let xx = 0; xx < width; xx++) if (data[(yy * width + xx) * 4 + 3] > 16) { last = yy; break; }
    if (last >= 0) b = Math.min(1, (last + 1) / height);
  } catch { /* 読めない：そのまま */ }
  bottomOf.set(key, b);
  return b;
}

/** 立てた絵：マスの手前寄りに立てる。奥ほど小さい。絵の下の端を、足もとに合わせる */
function drawSpritePersp(g, map, x, y, T, P, cam, time, { alpha = 1, dim = false } = {}) {
  let k = 0;
  const img = paintTile(T, x, y, (gs) => { k = drawMansionSprite(gs, map, x, y, T, time); }, 'sprite');
  if (!k) return;
  const fb = artBottom(img, `${map.deco[y * map.w + x]}:${map.tiles[y * map.w + x]}:${T}`);
  if (dim) {   // 見えていない：絵だけを暗く
    const gs = img.getContext('2d');
    gs.setTransform(1, 0, 0, 1, 0, 0);
    gs.globalCompositeOperation = 'source-atop';
    gs.fillStyle = 'rgba(0,0,0,0.5)';
    gs.fillRect(0, 0, img.width, img.height);
    gs.globalCompositeOperation = 'source-over';
  }
  const q = P.ground(x * T + T / 2 - cam.x, y * T + T * 0.82 - cam.y);
  const w = T * q.s;
  const h = T * q.s * k;
  g.save();
  if (alpha < 1) g.globalAlpha = alpha;
  // 足もとの影
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.beginPath();
  g.ellipse(q.x + 3 * q.s, q.y, w * 0.42, w * 0.12, 0, 0, Math.PI * 2);
  g.fill();
  g.drawImage(img, 0, 0, img.width, img.height * fb, q.x - w / 2, q.y - h * fb, w, h * fb);
  g.restore();
}

/**
 * 庭園の階の塀の、外がわ（2026-12-28）：となりの生け垣・部屋のあいだの植え込みは、塀より低い。その上に見えるレンガの面
 *   前は「となりも壁だから」と描いていなかった（塀の横と裏が抜けて、上面だけが宙に浮いて見えた）。戻り値：open 出っぱりを付ける辺・boxes 面ごとの drawBox の形（無ければ null）
 */
function outerSides(exp, map, x, y, T, WH, wallAt) {
  const low = (dx, dy) => { const h = wallAt(dx, dy) ? gardenTopAt(exp, map, x + dx, y + dy, WH) : WH; return h < WH ? h : null; };
  const w = low(-1, 0), e = low(1, 0), s = low(0, 1);
  if (w == null && e == null && s == null) return null;
  const boxes = [];
  for (const [b, side] of [[w, 'W'], [e, 'E'], [s, 'S']]) {
    if (b == null) continue;
    const img = gardenOuterArt(T, WH, b, x, y);
    boxes.push({ cap: null, face: img, sideImg: img, [`show${side}`]: true, [`base${side}`]: b });
  }
  return { open: { w: w != null, e: e != null, s: s != null, n: low(0, -1) != null }, boxes };
}

/** 屋敷の 1 マス（壁・置き物）を遠近で。WH：壁の高さ */
export function drawMansionPersp(view, g, map, exp, x, y, T, P, cam, { time = 0, alpha = 1, dim = false, WH = 120, base = 0 } = {}) {
  if (!canMake()) return;
  const i = y * map.w + x;
  const d = map.deco[i];
  if (SHRINE_PROPS.has(d)) { drawShrinePropPersp(view, g, map, x, y, T, P, cam, time, alpha, dim); return; }
  // 高い所（高台）の上の置き物：その高さに立てる（2026-12-03）
  const lift = map.height?.[i] > 0 ? Math.max(0, liftAt(map, x, y, view.B.render.persp)) : 0;
  const PL = lift ? { ...P, ground: (wx, wy, h = 0) => P.ground(wx, wy, h + lift) } : P;
  // 礼拝堂・庭園（2026-12-03）：立体の長椅子・祭壇・告解室・街灯・薔薇のアーチ
  if (d === DECO.PEW && map.tiles[i] === TILE.WALL && chapelRoomAt(exp, x, y)) { drawPewPersp(g, map, x, y, T, PL, cam, { alpha, dim }); return; }
  if (d === DECO.ALTAR) { drawAltarPersp(g, PL, x * T - cam.x, y * T - cam.y, T, time, { alpha, dim }); return; }
  if (d === DECO.CANDELA) { drawCandelabraPersp(g, PL, x * T - cam.x, y * T - cam.y, T, time, { alpha, dim }); return; }   // 舞踏室の大燭台（2026-12-03）
  if (d === DECO.CAULDRON && map.tiles[i] === TILE.WALL) { drawCauldronPersp(g, PL, x * T - cam.x, y * T - cam.y, T, time, x * 7 + y * 3, { alpha, dim }); return; }   // 研究室の大釜（2026-12-03）
  if (d === DECO.COG && map.tiles[i] === TILE.WALL && clockRoomAt(exp, x, y)) { drawCogPersp(g, PL, x * T - cam.x, y * T - cam.y, T, time, x + y, { alpha, dim }); return; }   // 時計塔の大歯車（2026-12-03）
  if ((d === DECO.BUST || ((d === DECO.BED || d === DECO.WARDROBE) && dormRoomAt(exp, x, y))) && map.tiles[i] === TILE.WALL) {   // 胸像・寮の二段ベッドと衣装棚（2026-12-03）。主人公が後ろ（北）にいると透ける
    const hp = view.heroPos;
    const fade = Boolean(hp && Math.abs(hp.x - x) <= 1.2 && hp.y <= y - 0.2 && hp.y >= y - 2.5);
    const x0 = x * T - cam.x;
    const y0 = y * T - cam.y;
    if (d === DECO.BUST) drawBustPersp(g, PL, x0, y0, T, time, x + y, { alpha, dim, fade });
    else if (d === DECO.BED) drawBunkPersp(g, PL, x0, y0, T, time, x + y, { alpha, dim, fade });
    else drawWardrobePersp(g, PL, x0, y0, T, time, { alpha, dim, fade });
    return;
  }
  if (d === DECO.HCAGE) { drawHeartCagePersp(g, PL, x * T - cam.x, y * T - cam.y, T, time, { alpha, dim }); return; }   // お仕置き部屋のハートの鳥籠（2026-12-03）
  if (d === DECO.GCLOCK) {   // 時計塔の柱時計（2026-12-03）。主人公が後ろ（北）にいると透ける
    // 1 枚に描いてから、姿の所を溶かす（2026-12-31。前は、部品ごとに薄くしていたので、重なる文字盤だけが濃く残った）
    meltLayer(g, cellBox(PL, x, y, T, cam.x, cam.y, { h1: 150 }), y, alpha, (c, a) => drawGrandClockPersp(c, PL, x * T - cam.x, y * T - cam.y, T, time, { alpha: a, dim }));
    return;
  }
  if (d === DECO.TUB) { drawTubPersp(g, PL, x * T - cam.x, y * T - cam.y, T, time, { alpha, dim }); return; }   // 洗濯場の洗濯桶（2026-12-03）
  if (d === DECO.SHEET && map.tiles[i] === TILE.WALL && laundryRoomAt(exp, x, y)) {   // 洗濯場の干したシーツ（2026-12-03）。主人公が裏（北）にいると透ける
    const hp = view.heroPos;
    const fade = Boolean(hp && Math.abs(hp.x - x) <= 1.5 && hp.y <= y - 0.2 && hp.y >= y - 2.5);
    drawSheetPersp(g, map, x, y, T, PL, cam, time, { alpha, dim, fade });
    return;
  }
  if (d === DECO.HARP) { drawHarpPersp(g, PL, x * T - cam.x, y * T - cam.y, T, time, { alpha, dim }); return; }   // 音楽室の竪琴（2026-12-03）
  if (d === DECO.PIANO && map.tiles[i] === TILE.WALL && musicRoomAt(exp, x, y)) {   // 音楽室のグランドピアノ（2026-12-03）：左のマスで、2 マスぶん
    if (map.decoAt?.(x - 1, y) === DECO.PIANO && map.tileAt(x - 1, y) === TILE.WALL) return;
    const pr = map.decoAt?.(x + 1, y) === DECO.PIANO && map.tileAt(x + 1, y) === TILE.WALL;
    drawPianoPersp(g, PL, x * T - cam.x, y * T - cam.y, T, time, pr ? 2 : 1, { alpha, dim });
    return;
  }
  if (d === DECO.CHAIR && map.tiles[i] !== TILE.WALL && diningRoomAt(exp, x, y)) {   // 大食堂の椅子（2026-12-03）：テーブルを向く
    const face = map.decoAt?.(x, y + 1) === DECO.TABLE ? 1 : -1;
    drawDiningChairPersp(g, PL, x * T - cam.x, y * T - cam.y, T, time, face, { alpha, dim });
    return;
  }
  if (d === DECO.LEAF && map.tiles[i] === TILE.WALL && greenhouseRoomAt(exp, x, y)) {   // 温室の鉢植え（2026-12-03）。主人公が後ろ（北）にいると透ける
    const hp = view.heroPos;
    const fade = Boolean(hp && Math.abs(hp.x - x) <= 1.2 && hp.y <= y + 0.2 && hp.y >= y - 2);
    drawPlantPersp(g, PL, x * T - cam.x, y * T - cam.y, T, time, x * 31 + y * 17, { alpha, dim, fade });
    return;
  }
  if (d === DECO.GLAMP) { drawGardenLampPersp(g, PL, x * T - cam.x, y * T - cam.y, T, time, { alpha, dim }); return; }
  if ((d === DECO.CONFESS && chapelRoomAt(exp, x, y)) || d === DECO.ARCH) {
    // 主人公が中・下・後ろ（北）にいると、透ける
    const hp = view.heroPos;
    const span = d === DECO.ARCH && map.decoAt?.(x, y - 1) !== DECO.HEDGE && map.decoAt?.(x, y + 1) !== DECO.HEDGE ? 'x' : 'y';
    const w2 = d === DECO.ARCH && span === 'x' ? 2 : 1;
    const h2 = d === DECO.ARCH && span === 'y' ? 2 : 1;
    const fade = Boolean(hp && hp.x > x - 1 && hp.x < x + w2 && hp.y <= y + h2 - 0.8 && hp.y >= y - 2.5);
    if (d === DECO.CONFESS) drawConfessPersp(g, PL, x * T - cam.x, y * T - cam.y, T, time, { alpha, dim, fade });
    else drawRoseArchPersp(g, PL, x * T - cam.x, y * T - cam.y, T, time, span, { alpha, dim, fade });
    return;
  }
  if (mansionSpriteAt(map, x, y)) { drawSpritePersp(g, map, x, y, T, PL, cam, time, { alpha, dim }); return; }
  if (map.tiles[i] !== TILE.WALL) return;
  if (d === DECO.WATER) { if (bathRoomAt(exp, x, y)) drawBathSteamPersp(g, map, x, y, T, P, cam, time, { alpha, dim }); return; }   // 湯船は床の絵で。大浴場は、立ちのぼる湯気（2026-12-03）
  if (d === DECO.TABLE) return;   // 床の段で描く（お茶の席）
  if (d === DECO.DESK) { drawDeskPersp(g, PL, x * T - cam.x, y * T - cam.y, T, time, { alpha, dim }); return; }   // 書庫の読書机（2026-12-03）
  if (d === DECO.HEDGE) { (gardenRoomAt(exp, x, y) ? drawGardenHedgePersp : drawHedgePersp)(g, map, x, y, T, PL, cam, { exp, alpha, dim, wall: WH }); return; }   // 庭園は、薔薇の植え込み（2026-12-03）
  if (d === DECO.SHELF) {
    if (libraryRoomAt(exp, x, y)) drawBookcasePersp(g, map, x, y, T, PL, cam, { alpha, dim, WH });   // 書庫の立体の本棚（2026-12-03）
    else drawWallPersp(g, map, x, y, T, P, cam, { time, alpha, dim, shelf: true, WH: WH * 0.8 });
    return;
  }
  if (!d && gardenCorridorWallAt(exp, map, x, y)) { drawGardenHedgePersp(g, map, x, y, T, PL, cam, { exp, alpha, dim, H: HEDGE_H.tall, ball: false, wall: WH }); return; }   // 庭園の階の通路：背の高い生け垣のあいだ（2026-12-03）
  if (d === DECO.RAIL) { drawRailPersp(g, map, x, y, T, P, cam, { dim, base }); return; }   // base：回廊の縁の台の上に立つ
  // 壁紙の壁（となりが地下の柱・格子なら、そちらの側にも面を描く。2026-12-28）
  const wallAt = (dx, dy) => {
    const xx = x + dx;
    const yy = y + dy;
    if (xx < 0 || yy < 0 || xx >= map.w || yy >= map.h) return true;
    const k = yy * map.w + xx;
    return map.tiles[k] === TILE.WALL && !(map.height?.[k] < 0) && !isProp(map, xx, yy) && map.deco[k] !== DECO.WATER && map.deco[k] !== DECO.TABLE && map.deco[k] !== DECO.HEDGE && map.deco[k] !== DECO.RAIL;
  };
  const southOpen = !wallAt(0, 1);
  const outer = gardenVoidH(exp) == null ? null : outerSides(exp, map, x, y, T, WH, wallAt);   // 庭園の階：塀の外がわ（2026-12-28）
  // 肖像画（2026-12-03）：壁の模様には入れない（高い壁で縦に伸びて、額縁と中身・天板の絵がずれていた）。あとで、手前の面に額縁ごと立てる
  const portrait = d === DECO.PORTRAIT;
  const wallMap = portrait ? { ...map, deco: { [i]: 0 }, w: map.w } : map;
  // 狐の社の中庭を囲む壁は、土塀（2026-12-03。屋敷の壁紙とは別）
  const court = shrineWallAt(exp, map, x, y);
  const roomArt = court ? null : portrait ? galleryWallArt(T, WH, x, y, 2) : roomWallArt(exp, map, T, WH, x, y) ?? manorWallArt(exp, map, T, WH, x, y, torchAt(map, x, y));   // 2026-12-08：廊下・玄関ホール・客室（ui/manor3d.js）
  // 2026-12-04（軽量化）：動かない壁（社の土塀・ふつうの壁紙）の絵は、覚えておく（前は、壁ごとに毎フレーム描き直していた）
  const plain = !court && !roomArt && !map.deco[i];
  const keep = (key, fn) => cachedArt(key, T, T, (gs) => { gs.translate(-x * T, -y * T); fn(gs); });
  const faceAll = roomArt?.face ?? (court ? keep(`shrineWall:f:${T}:${x},${y}`, (gs) => drawShrineWall(gs, x, y, T, true)) : plain ? keep(`mansionWall:f:${T}`, (gs) => drawMansionWall(view, gs, wallMap, x, y, true, time)) : null) ?? paintTile(T, x, y, (gs) => drawMansionWall(view, gs, wallMap, x, y, true, time), 'face');
  const face = southOpen ? faceAll : null;
  const cap = roomArt?.cap ?? (court ? keep(`shrineWall:c:${T}`, (gs) => drawShrineWall(gs, x, y, T, false)) : plain ? keep(`mansionWall:c:${T}:${(x + y) % 2}`, (gs) => drawMansionWall(view, gs, wallMap, x, y, false, time)) : null) ?? paintTile(T, x, y, (gs) => drawMansionWall(view, gs, wallMap, x, y, false, time), 'cap');
  // となりが高い床（高台・回廊・段）なら、横の面と土台は、その床から上だけ（2026-12-31。狐の社・舞踏室・聖堂・肖像の間・玉座の壁の足もとが、のこぎりの歯に見えていた）
  const RHw = levelH(map, view.B.render.persp);
  const floorH = (dx) => (map.height ? floorAlong(map, x + dx, y).map((v) => Math.min(WH - 8, v * RHw)) : [0, 0]);
  const fw = floorH(-1), fe = floorH(1);
  // 2026-12-04：GPU が使えれば、壁紙の壁は GPU にためる（ui/glScene.js）。2026-12-31：肖像画の壁も
  //   使い回しのキャンバス（paintTile）の絵は、いまの中身を写してから（glSnap）
  if (glSceneActive()) {
    const al = alpha;   // 2026-12-24：主人公の手前は、点ごとに溶ける（ui/wallMelt.js）。alpha は、地下にいるとき・いちばん奥の行だけ
    const fromScratch = !roomArt && !court && !plain;
    const fA = fromScratch ? glSnap(faceAll) : faceAll;
    const cp = fromScratch && !roomArt?.cap ? glSnap(cap) : cap;
    if (fA && cp && drawBoxGL(P, x * T - cam.x, y * T - cam.y, T, WH, { cap: cp, face: southOpen ? fA : null, sideColor: '#2a1024', sideImg: roomArt?.side ?? fA, showW: !wallAt(-1, 0), showE: !wallAt(1, 0), showS: southOpen, baseW: fw, baseE: fe, lit: true }, { alpha: al, dim: dim ? 0.5 : 0 })) {
      // 2026-12-27：回りぶち・角の柱・土台を、出っぱらせる（ui/relief/wallTrim.js）
      const trim = court ? COURT_TRIM : trimOfStyle(view.reliefAt(map, exp, x, y, 'mansion', RHw), WALL_TRIM.mansion);
      const tk = { alpha: al, tint: dim ? SHADE01(0.5) : undefined, bare: Boolean(d) };
      wallTrimGL(P, x * T - cam.x, y * T - cam.y, T, WH, trim, { n: !wallAt(0, -1), s: southOpen, w: !wallAt(-1, 0), e: !wallAt(1, 0) }, { x, y, fw, fe }, tk);
      if (outer) {
        for (const b of outer.boxes) drawBoxGL(P, x * T - cam.x, y * T - cam.y, T, WH, b, { alpha: al, dim: dim ? 0.5 : 0 });
        if (trim) wallTrimGL(P, x * T - cam.x, y * T - cam.y, T, WH, { roof: trim.roof }, outer.open, { x, y }, tk);
      }
      if (portrait && southOpen) portraitGL(P, exp, x, y, T, cam, WH, time, { alpha: al, dim });
      if (southOpen) roomArt?.over?.(P, { x0: x * T - cam.x, y1: (y + 1) * T - cam.y, T, WH, time, x, y, alpha: al, dim });   // 壁の動くもの：回る歯車・伝う雨つぶ（2026-12-31）
      if (southOpen && torchAt(map, x, y) && !court && !roomArt?.noTorch) {
        const dc = dim ? SHADE01(0.5) : [1, 1, 1];
        glSconce(P.ground(x * T + T / 2 - cam.x, (y + 1) * T - cam.y, Math.min(WH * 0.55, 104)), time, x * 31 + y, true, [dc[0], dc[1], dc[2], al]);
      }
      return;
    }
  }
  g.save();
  // 透ける壁（主人公の手前）：明るい壁（大浴場の大理石）は、薄くしても目立つので、もっと薄く（2026-12-03）
  if (alpha < 1) g.globalAlpha = roomArt?.bright ? alpha * alpha * 0.5 : alpha;
  drawBox(g, P, x * T - cam.x, y * T - cam.y, T, WH, { cap, face, sideColor: '#2a1024', sideImg: roomArt?.side ?? faceAll, showW: !wallAt(-1, 0), showE: !wallAt(1, 0), showS: southOpen, baseW: Math.min(...fw), baseE: Math.min(...fe), lit: true });
  if (outer) for (const b of outer.boxes) drawBox(g, P, x * T - cam.x, y * T - cam.y, T, WH, b);
  // 三本の枝の燭台（2026-12-03）：ところどころの壁に。明かり（dungeonView の明かりの地図）の元
  if (portrait && southOpen) {
    // 構えている（投げキッスの前）：片目をつむって、手のひらを差し出す。額のまわりが桃色に光る
    const pu = exp?.mansion?.portraitUnits?.find((u) => u.tx === x && u.ty === y);
    const kiss = pu?.prop?.aim != null;
    const art = portraitArt(kiss, pu?.prop?.girl ?? null);   // 2026-12-04：口がチャームポイントの子の肖像
    if (art) {
      const fy = (y + 1) * T - cam.y + 0.5;
      const ax = x * T - cam.x + 10;
      const bx = (x + 1) * T - cam.x - 10;
      const ph = (bx - ax) * (80 / 60);
      const hb = Math.min(WH * 0.3, 56);
      const ht = hb + ph;
      const tl = P.ground(ax, fy, ht), tr = P.ground(bx, fy, ht), bl = P.ground(ax, fy, hb), br = P.ground(bx, fy, hb);
      if (kiss) {
        const k = 0.7 + 0.3 * Math.sin(time * 3.2);
        g.save();
        g.shadowColor = '#ff2d86';
        g.shadowBlur = 22 * tl.s * k;
        poly(g, P.front(ax - 2, bx + 2, fy, ht + 2, hb - 2), 'rgba(255,60,140,0.5)');
        g.restore();
      }
      g.save();
      g.imageSmoothingEnabled = true;
      drawFaceTrap(g, art, tl, tr, bl, br, 1);
      g.restore();
      // 額の下の影（壁から少し浮いている）
      g.fillStyle = 'rgba(30,0,20,0.35)';
      g.fillRect(bl.x + 2 * bl.s, bl.y, br.x - bl.x - 2 * bl.s, 3 * bl.s);
    }
  }
  if (southOpen && torchAt(map, x, y) && !portrait && !court && !roomArt?.noTorch) {
    const f = P.ground(x * T + T / 2 - cam.x, (y + 1) * T - cam.y, Math.min(WH * 0.55, 104));
    g.save();
    g.translate(f.x, f.y);
    g.scale(f.s, f.s);
    drawSconce(g, 0, 0, time, x * 31 + y, true);
    g.restore();
  }
  if (dim) {   // 見えていない壁：描いた面だけを、影の色で（2026-12-03：前は手前の面が無くても四角く塗り、前の壁に黒い帯が出ていた）
    const x0 = x * T - cam.x;
    const x1 = x0 + T;
    const y0 = y * T - cam.y;
    const y1 = y0 + T;
    const G = (wx, wy, h) => P.ground(wx, wy, h);
    shadeQuad(g, [G(x0, y0, WH), G(x1, y0, WH), G(x1, y1, WH), G(x0, y1, WH)], 0.5);
    if (southOpen) shadeQuad(g, [G(x0, y1, WH), G(x1, y1, WH), G(x1, y1, 0), G(x0, y1, 0)], 0.5);
    if (!wallAt(-1, 0) && P.tx < x0) shadeQuad(g, [G(x0, y0, WH), G(x0, y1, WH), G(x0, y1, 0), G(x0, y0, 0)], 0.5);
    if (!wallAt(1, 0) && P.tx > x1) shadeQuad(g, [G(x1, y0, WH), G(x1, y1, WH), G(x1, y1, 0), G(x1, y0, 0)], 0.5);
  }
  g.restore();
}
