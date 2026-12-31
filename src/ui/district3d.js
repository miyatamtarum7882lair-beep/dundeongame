// File: src/ui/district3d.js
// ステージ 3（淫魔の繁華街）を、遠近の見下ろしで描く（2026-12-02。ui/perspective.js・dungeonView.drawPersp）。
//   床は、いままでの絵（districtView.drawDistrictFloor）を真上から裏の絵に描いて、遠近で貼る
//   外の街区（広場・裏通り・スラム）の壁：2 階建ての建物。正面は街区ごとの作り込んだ壁（districtWalls）を 2 段に重ね、上に屋上
//   中の街区（クラブ・酒場・カジノ）の壁：部屋の壁と、天井
//   家具（噴水・屋台・カウンター・ソファ・テーブル・樽・小屋・がらくた・がれき）：種類ごとの高さの箱。上面は、いままでの真上からの絵
//   まだ見ていない外の街区の奥は、建物の屋根が並ぶ（見たマスの近くだけ）
import { drawDistrictWall, drawDistrictCeiling, districtIndoor } from './districtView.js';
import { seenDist } from './voidScenery.js';
import { glQuad, glSceneActive, glInvalidate, glSceneDebug } from './glScene.js';
import { drawFountainPersp } from './street3d.js';
import { EAST_FURN, drawEastPropPersp, eastStill, isEast } from './east3d.js';
import { ACADEMY_FURN, ACADEMY_BORROW, academyStill, isAcademy } from './academy3d.js';
import { LAGOON_FURN, LAGOON_WATER, isLagoon, lagoonStill, lagoonStories, lagoonWallH } from './lagoon3d.js';
import { gpuCache, onGpuReset } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる
import { canMake } from '../core/util.js';
import { poly } from './drawKit.js';
import { shadeBoxPersp } from './levels3d.js';
import { TILE, DECO } from '../dungeon/tiles.js';
import { drawAcademyCap } from './academy/caps.js';
import { drawAcademyPropPersp } from './academy/props.js';
import { shadeQuad, drawFaceTrap, faceLightTrap } from './stone/light.js';
import { SHADE01, mulC, LIGHT_STOPS } from './stone/gpu.js';
import { furnitureGL, stallFrontArt } from './relief/furniture.js';
import { lagoonFace, lagoonPane, paneK } from './lagoon/walls.js';
import { lagoonPropGL, lagoonRailGL } from './lagoon/props.js';
import { nearHearth } from '../dungeon/hearths.js';
import { roomFace } from './districtRooms.js';   // 屋内の壁の絵（2026-12-31）
import { academyFace, roomSides, roomCap, frontWall } from './academy/rooms.js';   // 学園の部屋の壁（2026-12-31）
import { ARCADE_FURN, arcadePropGL } from './arcade/props.js';   // アーケード通り（2026-12-31）
import { ROOFTOP_FURN, rooftopPropGL } from './rooftop/props.js';   // 屋上のネオン（2026-12-31）
import { FAIR_FURN, fairPropGL } from './east/stalls.js';
import { WOODS } from './east/woods.js';
import { cityCap, cityFace } from './cityFaces.js';   // 自分の壁の絵を持つマップ（アーケード通り・屋上のネオン・竹林の小道・縁日の参道。2026-12-31）
import { shopWall } from './east/shopWall.js';   // 薬屋・茶屋の、店の中の壁（2026-12-31）
import { wallTrimGL, wallTrimOf } from './relief/wallTrim.js';   // 壁の出っぱり（軒・柱・土台。2026-12-27）

const scratch = {};
/** 使い回しの小さな絵（T×T。slot ごとに 1 枚）に、マスの絵を描いて返す（すぐに貼ること。同じ slot で次に呼ぶと描きかわる） */
export function paintTile(T, x, y, fn, slot = 'a', h = T) {
  if (!scratch[slot]) scratch[slot] = document.createElement('canvas');
  const c = scratch[slot];
  if (c.width !== T || c.height !== h) { c.width = T; c.height = h; }
  const g = c.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, T, h);
  g.setTransform(1, 0, 0, 1, -x * T, -y * T);
  fn(g);
  return c;
}

// 2026-12-04：建物・家具の絵を、マスごとに覚えておく（前は、毎フレーム使い回しのキャンバスに描き直していた）
//   はじめて描くとき、時刻を 4 通りに変えて描き比べ、同じなら動かない絵として覚える。違えば（窓の明かりのゆらぎ・ネオン など）、1 秒に 15 回だけ描き直す
//   覚えるのは、その階のマス ART_MAX 個まで（古いものから捨てる）。GPU の絵も、描き直したら送り直す（glInvalidate）
const ART_MAX = 1600;
const ART_FPS = 15;
const ART_PROBE = [0.13, 1.71, 3.37, 5.9];
const PROBE_MS = 1.5;   // 1 コマで、動く絵かどうかを調べてよい時間（ms）。2026-12-27：角を曲がって、新しい建物がいっぺんに 60 マス見えたとき、1 コマが 20〜30 ms になっていた
const artCache = { map: null, T: 0, m: new Map(), probe: null, now: -1, spent: 0 };
onGpuReset(() => { artCache.map = null; });
/**
 * このマスの絵は、時刻で変わるか。時刻を 4 通りに変えて描き比べる。
 * 2026-12-19：描き比べは、GPU を使わない板（probe）どうしで。前は、1 枚目だけ、覚える板（GPU で描く）の画素を読んでいた：
 *   ・GPU の板から画素を読むと、GPU が描き終わるのを待つ（1 マス 4ms ほど。新しいマスが見えるたびに、歩くのが止まった）
 *   ・GPU と、GPU を使わない板では、ふちの画素が少し違う。なので、動かない絵も、ほぼぜんぶ「動く絵」になって、
 *     見えている建物のマスを 1 秒に 15 回 描き直しては GPU へ送っていた（繁華街の広場で、1 コマに 90 回ほど。繁華街だけ、とびぬけて重かった）
 */
function probeAnim(T, paint) {
  if (!artCache.probe || artCache.probe.width !== T) { artCache.probe = document.createElement('canvas'); artCache.probe.width = T; artCache.probe.height = T; }
  const pg = artCache.probe.getContext('2d', { willReadFrequently: true });
  paint(artCache.probe, ART_PROBE[0]);
  const base = pg.getImageData(0, 0, T, T).data;
  for (let k = 1; k < ART_PROBE.length; k++) {
    paint(artCache.probe, ART_PROBE[k]);
    const d = pg.getImageData(0, 0, T, T).data;
    for (let i = 0; i < d.length; i++) if (d[i] !== base[i]) return true;
  }
  return false;
}
export function tileArt(map, T, x, y, deco, time, fn, slot = 'a') {
  if (typeof document === 'undefined') return paintTile(T, x, y, (gs) => fn(gs, time), slot);
  if (artCache.map !== map || artCache.T !== T) Object.assign(artCache, { map, T, m: new Map() });
  const key = `${slot}:${x},${y}:${deco}:${map.terrain ?? ''}`;
  const m = artCache.m;
  let e = m.get(key);
  const paint = (c, t) => {
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, T, T);
    g.globalAlpha = 1;
    g.setTransform(1, 0, 0, 1, -x * T, -y * T);
    fn(g, t);
  };
  if (!e) {
    const c = document.createElement('canvas');
    c.width = T; c.height = T;
    if (eastStill(map.terrain, deco) || academyStill(map.terrain, deco) || lagoonStill(map.terrain, deco)) {   // 東洋の町（2026-12-15）・サキュバス学園（2026-12-19）：湯・湖のほかは動かない。描き比べ（4 回描いて画素を読む）を省く。歩いて新しいマスが見えるたびに重かった
      paint(c, ART_PROBE[0]);
      e = { c, anim: false, q: -1 };
      if (m.size >= ART_MAX) m.delete(m.keys().next().value);
      m.set(key, e);
      return c;
    }
    // 2026-12-27：動くかどうかは、あとで調べる（下の probeAnim）。はじめのコマは 1 回だけ描いて、止まった絵として出す
    paint(c, ART_PROBE[0]);
    e = { c, anim: null, q: -1 };
    if (m.size >= ART_MAX) m.delete(m.keys().next().value);
  } else m.delete(key);
  m.set(key, e);   // 使ったものを、いちばん新しく
  if (e.anim === null) {
    if (artCache.now !== time) { artCache.now = time; artCache.spent = 0; }
    if (artCache.spent < PROBE_MS) { const t0 = performance.now(); e.anim = probeAnim(T, paint); artCache.spent += performance.now() - t0; }
  }
  if (e.anim) {
    const q = Math.floor(time * ART_FPS + ((x * 3 + y * 5) & 3) / 4);   // 2026-12-27：描き直すコマを、マスごとに少しずらす（前は、見えている窓とネオンが、同じ 1 コマに 100 枚以上いっせいに描き直されていた）
    if (q !== e.q) { paint(e.c, time); e.q = q; glInvalidate(e.c); }
  }
  return e.c;
}

// 家具の高さ（マスに対する割合）と、手前の面の色
const FURN = {
  [DECO.FOUNTAIN]: { h: 0.32, face: '#8a7fa8' },
  [DECO.STALL]: { h: 0.95, face: '#5a3a2a' },
  [DECO.COUNTER]: { h: 0.62, face: '#6a3e22' },
  [DECO.SOFA]: { h: 0.42, face: '#8a1c5e' },
  [DECO.TTABLE]: { h: 0.5, face: '#5e3c22' },
  [DECO.CTABLE]: { h: 0.5, face: '#7a5c1c' },
  [DECO.BARREL]: { h: 0.72, face: '#6a4422' },
  [DECO.SHACK_WALL]: { h: 1.35, face: null },
  [DECO.JUNK]: { h: 0.45, face: '#4e4436' },
  [DECO.RUBBLE]: { h: 0.55, face: '#6e604f' },
  ...ARCADE_FURN,   // アーケード通り（2026-12-31。ui/arcade/props.js）：カプセル玩具の機械・商品の棚
  ...ROOFTOP_FURN,   // 屋上のネオン（2026-12-31。ui/rooftop/props.js）：室外機・換気の筒・給水塔・看板の裏・谷間
  ...EAST_FURN,   // 東洋の町（2026-12-15。ui/east3d.js）：湯・湖は平ら、桜・灯籠・日傘は立体の置き物
  ...LAGOON_FURN,   // 花ひらく水の都（2026-12-30。ui/lagoon3d.js）：灯籠・舟・寝椅子・鏡台・噴水・花の鉢
  ...ACADEMY_FURN   // サキュバス学園（2026-12-19。ui/academy3d.js）：机・ベッド・棚は箱（上面と手前の面を絵で）、プールは平ら、社・鳥居は立体の置き物
};

/** 置き物の高さ・平らか・立体の置き物か（影の長さに使う。2026-12-24 ui/atmosphere.js の solidOf） */
export const furnOf = (deco) => FURN[deco] ?? null;
/** 低い置き物か（机・ベッド・長椅子・花壇・卓・屋台…）：手前の壁のようには溶かさない。主人公・女の子の体にかかる所だけ溶ける（ui/wallMelt.js。2026-12-24）。
 *   屋台（0.95）も入れる：うすい壁とみなされて、主人公のうしろの屋台まで、すけて見えていた（2026-12-31） */
export const isLowFurn = (F) => Boolean(F && !F.prop && (F.h ?? 0) < 1);

/** 屋台の日よけの布（桃色と白のしま。奥ほど影） */
const awnCache = gpuCache(new Map());
function awning(T) {
  let c = awnCache.get(T);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = T;
  c.height = T;
  const g = c.getContext('2d');
  for (let k = 0; k < 4; k++) {
    g.fillStyle = k % 2 ? '#ffffff' : '#ff6fb5';
    g.fillRect((T * k) / 4, 0, T / 4 + 0.5, T);
  }
  const gr = g.createLinearGradient(0, 0, 0, T);
  gr.addColorStop(0, 'rgba(60,0,30,0.35)');
  gr.addColorStop(1, 'rgba(255,255,255,0.1)');
  g.fillStyle = gr;
  g.fillRect(0, 0, T, T);
  awnCache.set(T, c);
  return c;
}

/** 建物を描くマスか（外の街区：壁か、マップの外。見たマスの近くだけ） */
export function buildingAt(map, x, y, terrain) {
  const inside = x >= 0 && y >= 0 && x < map.w && y < map.h;
  if (inside) {
    if (map.tiles[y * map.w + x] !== TILE.WALL) return false;
    if (FURN[map.deco[y * map.w + x]]) return false;
    if (map.deco[y * map.w + x] === DECO.DOMPROP) return false;   // 女の子の蜜室の置き物
    if (map.deco[y * map.w + x] === DECO.HEDGE) return false;   // 金網のフェンス（2026-12-10。ui/voidStage3.js）
    if (map.explored[y * map.w + x]) return true;
  }
  if (districtIndoor(terrain)) return false;
  if (!inside) return buildingAt(map, Math.max(0, Math.min(map.w - 1, x)), Math.max(0, Math.min(map.h - 1, y)), terrain);   // マップの外：ふちの建物のつづき（2026-12-28。前は、見た床から 2 マスまでで、下のはしに立つと、手前の屋根が帯のように浮いて見えた）
  return seenDist(map, x, y) <= BUILD_FAR;
}
const BUILD_FAR = 4;   // まだ見ていない建物を、見た所から何マスまで建てるか（部屋のあいだの上面と同じ。ui/voidScenery.js）

/** 平らな面（高さ h）に、T×T の絵を細切れで貼る */
//   2026-12-04：外形で切りぬいて貼る（perspective.flat。遠くの面の辺のギザギザを無くした）
//   src は、T×T の絵か、ページの一部（{ img, sx, sy }。2026-12-04：段の上の床の絵を覚えておく）
function paintFlat(g, P, src, x0, y0, T, h) {
  P.flat(g, src.img ?? src, src.sx ?? 0, src.sy ?? 0, T, T, x0, y0, x0 + T, y0 + T, h);
}

/** 横の面の暗さ [西, 東]（光は、手前の上から）。建物・部屋の壁は、絵の作りが読めるように、もう少し明るく（2026-12-27） */
const SIDE_SHADE = [0.72, 0.62];
const WALL_SIDE = [0.5, 0.42];

/**
 * 建物・部屋の横の壁の絵（2026-12-27）：前は、黒に近い 1 色の板だった。正面と同じ描き手に、x と y を入れかえた場所を渡して、柱や板の並びを y に沿って続ける。
 *   決まった 4 通りの列だけを使う（マスごとに別の絵にすると、GPU の絵の置き場を食う）。黒板・時間で変わる灯りは入れない
 */
function wallSideArt(view, map, T, x, y, terrain) {
  const u = Math.max(0, y), v = x & 3;
  return tileArt(map, T, u, v, 0, 0, (gs) => {
    if (!drawDistrictWall(gs, T, u, v, 0, true, terrain, 0)) view.drawCityWall(gs, u, v, true, 0);
  }, 'side');
}

/** 箱（高さ H）：横の面（カメラ側）・上面（cap）・手前の面（face。高さ 1 段ぶんの絵を、stories 段に重ねる） */
//   baseW・baseE・baseS（2026-12-03）：その面の下の端の高さ（となりの台の上まで。ふつうは 0）
export function drawBox(g, P, x0, y0, T, H, { cap, face, faceColor, sideColor, sideImg = null, sideShade = SIDE_SHADE, showW, showE, showS, stories = 1, inset = 0, baseW = 0, baseE = 0, baseS = 0, lit = false }) {
  const ax = x0 + inset;
  const bx = x0 + T - inset;
  const ay = y0 + inset;
  const by = y0 + T - inset;
  const side = (sx, b0 = 0) => {
    if (b0 >= H) return;
    const a = P.ground(sx, ay, H), b = P.ground(sx, by, H), c = P.ground(sx, by, b0), d = P.ground(sx, ay, b0);
    if (sideImg) {   // 2026-12-03：横の面も壁の絵で（黒い板にしない）。影は乗算で
      P.side(g, sideImg, sx, ay, by, H, b0, { reps: sideImg.whole ? 1 : Math.max(1, stories) });   // 2026-12-04：外形で切りぬいて
      shadeQuad(g, [a, b, c, d], sideShade[sx === ax ? 0 : 1]);
      return;
    }
    g.fillStyle = sideColor;
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.closePath(); g.fill();
  };
  if (showW && P.tx < ax) side(ax, baseW);
  if (showE && P.tx > bx) side(bx, baseE);
  if (cap) {
    if (inset) P.flat(g, cap.img ?? cap, cap.sx ?? 0, cap.sy ?? 0, T, T, ax, ay, bx, by, H);
    else paintFlat(g, P, cap, x0, y0, T, H);
  }
  if (showS && baseS < H) {
    const tl = P.ground(ax, by, H);
    const br = P.ground(bx, by, baseS);
    if (face) {
      // 台形で（2026-12-03：上ほど外へ広がる。四角だと、画面の右の壁の右に、床の黒が透けた）
      const tr = P.ground(bx, by, H);
      const bl = P.ground(ax, by, baseS);
      drawFaceTrap(g, face, tl, tr, bl, br, face.whole ? 1 : stories);
      if (lit) faceLightTrap(g, tl, tr, bl, br, tl.s);   // 上ほど明るく、足もとは陰る（2026-12-03）
    } else {
      const tr = P.ground(bx, by, H);
      const bl = P.ground(ax, by, baseS);
      g.fillStyle = faceColor;
      g.beginPath();
      g.moveTo(tl.x, tl.y);
      g.lineTo(tr.x, tr.y);
      g.lineTo(br.x, br.y);
      g.lineTo(bl.x, bl.y);
      g.closePath();
      g.fill();
      poly(g, P.front(ax, bx, by, H, Math.max(baseS, H - 2)), 'rgba(255,255,255,0.18)');
      const foot = P.front(ax, bx, by, Math.min(H, baseS + 10), baseS);
      const ao = g.createLinearGradient(0, foot[0].y, 0, br.y);
      ao.addColorStop(0, 'rgba(0,0,0,0)');
      ao.addColorStop(1, 'rgba(0,0,0,0.45)');
      poly(g, foot, ao);
    }
  }
}

/** 色の文字（#rgb・#rrggbb）→ [r, g, b]（0〜1） */
export function hexRgb(c) {
  let h = String(c ?? '#000').replace('#', '');
  if (h.length === 3) h = h.split('').map((ch) => ch + ch).join('');
  const n = parseInt(h.slice(0, 6), 16) || 0;
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** 屋台の日よけの、波形のたれ（8 つの山を 1 枚の絵に。GPU の面で貼るとき） */
function awningFringe(T) {
  const key = `fringe:${T}`;
  let c = awnCache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = T * 2;
  c.height = 18;
  const g = c.getContext('2d');
  const w = c.width / 8;
  for (let k = 0; k < 8; k++) {
    g.fillStyle = Math.floor(k / 2) % 2 ? '#ffffff' : '#ff6fb5';
    g.beginPath();
    g.moveTo(k * w, 0);
    g.lineTo(k * w + w, 0);
    g.quadraticCurveTo(k * w + w / 2, c.height * 2, k * w, 0);
    g.fill();
  }
  awnCache.set(key, c);
  return c;
}

/**
 * 屋台の日よけと柱（箱のあとに描く）
 *   gl：GPU にためる（2026-12-19。箱を GPU にためたあと、日よけだけ 2D で描くと、屋台 1 つごとに、ためた壁を貼ることになる）。alpha：濃さ・tint：掛ける色（見えていない屋台は暗く）
 */
function drawStallAwning(g, P, x0, y0, T, H, { gl = false, alpha = 1, tint = null } = {}) {
  // 屋台：しま模様の日よけ。奥の高い所から、手前へ斜めに張り出す（布の面）。手前のふちは、波形のたれ
  const p0 = P.ground(x0 - 2, y0 + T * 0.2, H + T * 0.55);
  const p1 = P.ground(x0 + T + 2, y0 + T * 0.2, H + T * 0.55);
  const p2 = P.ground(x0 - 2, y0 + T * 1.12, H + T * 0.12);
  const f0 = p2;
  const f1 = P.ground(x0 + T + 2, y0 + T * 1.12, H + T * 0.12);
  const drop = 9 * f0.s;
  if (gl) {
    const dimC = tint ?? [1, 1, 1];
    const col = [dimC[0], dimC[1], dimC[2], alpha];
    glQuad(awning(T), p0, p1, f1, p2, 0, 0, T, T, col);
    const fr = awningFringe(T);
    glQuad(fr, { x: f0.x, y: f0.y }, { x: f1.x, y: f0.y }, { x: f1.x, y: f0.y + drop }, { x: f0.x, y: f0.y + drop }, 0, 0, fr.width, fr.height, col);
    const pc = mulC(hexRgb('#5a3a2a'), dimC);
    for (const px of [x0 + 3, x0 + T - 5]) glQuad(null, ...P.front(px, px + 3, y0 + T * 1.08, H + T * 0.12), 0, 0, 0, 0, [pc[0], pc[1], pc[2], alpha]);
    return;
  }
  P.slope(g, awning(T), x0 - 2, x0 + T + 2, y0 + T * 0.2, H + T * 0.55, y0 + T * 1.12, H + T * 0.12, { sw: T, sh: T });
  for (let k = 0; k < 8; k++) {
    const ax = f0.x + ((f1.x - f0.x) * k) / 8;
    const w = (f1.x - f0.x) / 8;
    g.fillStyle = Math.floor(k / 2) % 2 ? '#ffffff' : '#ff6fb5';
    g.beginPath();
    g.moveTo(ax, f0.y);
    g.lineTo(ax + w, f0.y);
    g.quadraticCurveTo(ax + w / 2, f0.y + drop * 2, ax, f0.y);
    g.fill();
  }
  // 柱（手前の 2 本）
  for (const px of [x0 + 3, x0 + T - 5]) poly(g, P.front(px, px + 3, y0 + T * 1.08, H + T * 0.12), '#5a3a2a');
}

/**
 * drawBox を GPU で（2026-12-04。ui/glScene.js）。glScene がためているときだけ。描けたら true
 *   alpha：透明度、dim：影の濃さ（0 で無し。見えていない壁）。影・光は、面の色に影の色を掛けて表す
 */
//   sideShade（2026-12-27）：横の面の暗さ [西, 東]。flipE：東の面の絵を左右に返す（看板の字が、裏返しにならない）
export function drawBoxGL(P, x0, y0, T, H, { cap, face, faceColor, sideColor, sideImg = null, sideShade = SIDE_SHADE, flipE = false, showW, showE, showS, stories = 1, inset = 0, taper = 0, baseW = 0, baseE = 0, baseS = 0, lit = false }, { alpha = 1, dim = 0, tint = null, edge = null } = {}) {   // edge：[左のはし, 右のはし] の明るさ（正面と、上の面）
  if (!glSceneActive()) return false;
  const ax = x0 + inset;
  const bx = x0 + T - inset;
  const ay = y0 + inset;
  const by = y0 + T - inset;
  const dimC = tint ?? (dim > 0 ? SHADE01(dim) : [1, 1, 1]);
  const col = (c) => [c[0], c[1], c[2], alpha];
  const colW = (c) => (edge ? [c[0] * edge[0], c[1] * edge[0], c[2] * edge[0], alpha] : col(c)), colE = (c) => (edge ? [c[0] * edge[1], c[1] * edge[1], c[2] * edge[1], alpha] : col(c));
  const G = (wx, wy, h) => P.ground(wx, wy, h);
  const reps = Math.max(1, stories);
  const lean = (bx - ax) * taper;   // 上がせまい箱（跳び箱。2026-12-31）：上のはしが、左右とも内へ入る量
  const side = (sx, b0 = 0) => {
    const at = (h) => sx + (sx === ax ? lean : -lean) * (h / H);
    const east = sx !== ax, sw = sideImg?.width, sh = sideImg ? sideImg.height * (sideImg.whole ? 1 : reps) : 0;
    const c4 = col(mulC(sideImg ? SHADE01(sideShade[east ? 1 : 0]) : hexRgb(sideColor), dimC));
    // [北のはし, 南のはし]：となりの床が高い（高台・段。levels.js の floorAlong）。床から上だけ。絵は縮めず、下を切る。段なら、坂に沿って細かく分ける
    //   （2026-12-31。前は、床の下の分まで床の上に重なって、のこぎりの歯のように見えた。石の壁は 12-28 に直していた）
    const [bn, bs] = Array.isArray(b0) ? b0 : [b0, b0], n = bn === bs ? 1 : 6;
    for (let k = 0; k < n; k++) {
      const u0 = k / n, u1 = (k + 1) / n, low = Math.min(bn + (bs - bn) * u0, bn + (bs - bn) * u1);
      if (low >= H) continue;
      const ya = ay + (by - ay) * u0, yb = ay + (by - ay) * u1, a = G(at(H), ya, H), b = G(at(H), yb, H), c = G(at(low), yb, low), d = G(at(low), ya, low);
      if (sideImg) glQuad(sideImg, a, b, c, d, sw * (east && flipE ? 1 - u0 : u0), 0, sw * (east && flipE ? 1 - u1 : u1), Array.isArray(b0) ? sh * (1 - low / H) : sh, c4);
      else glQuad(null, a, b, c, d, 0, 0, 0, 0, c4);
    }
  };
  if (showW && (taper || P.tx < ax)) side(ax, baseW);   // 斜めの横の面は、上から見えるので、いつも
  if (showE && (taper || P.tx > bx)) side(bx, baseE);
  if (cap) {
    const img = cap.img ?? cap;
    const sx = cap.sx ?? 0, sy = cap.sy ?? 0;
    glQuad(img, G(ax + lean, ay, H), G(bx - lean, ay, H), G(bx - lean, by, H), G(ax + lean, by, H), sx, sy, sx + T, sy + T, edge ? [colW(dimC), colE(dimC), colE(dimC), colW(dimC)] : col(dimC));
  }
  if (showS && baseS < H) {
    if (face) {
      const fw = face.width, fh = face.height * (face.whole ? 1 : reps);
      const bands = lit ? LIGHT_STOPS : [[0, 0], [1, 0]];
      for (let k = 0; k < bands.length - 1; k++) {
        const [t0, k0] = bands[k];
        const [t1, k1] = bands[k + 1];
        const h0 = H - (H - baseS) * t0, h1 = H - (H - baseS) * t1;
        const top = mulC(SHADE01(k0), dimC), bot = mulC(SHADE01(k1), dimC);
        glQuad(face, G(ax, by, h0), G(bx, by, h0), G(bx, by, h1), G(ax, by, h1), 0, fh * t0, fw, fh * t1, [colW(top), colE(top), colE(bot), colW(bot)]);
      }
      if (lit) glQuad(null, G(ax, by, H), G(bx, by, H), G(bx, by, H - 4), G(ax, by, H - 4), 0, 0, 0, 0, [1, 0.882, 0.961, 0.10 * alpha]);
    } else {
      const c = col(mulC(hexRgb(faceColor), dimC));
      const ao = col(mulC(mulC(hexRgb(faceColor), [0.55, 0.55, 0.55]), dimC));
      const hA = baseS + 8;
      glQuad(null, G(ax, by, H), G(bx, by, H), G(bx, by, Math.min(H, hA)), G(ax, by, Math.min(H, hA)), 0, 0, 0, 0, c);
      if (H > hA) glQuad(null, G(ax, by, hA), G(bx, by, hA), G(bx, by, baseS), G(ax, by, baseS), 0, 0, 0, 0, [c, c, ao, ao]);
      glQuad(null, G(ax, by, H), G(bx, by, H), G(bx, by, H - 2), G(ax, by, H - 2), 0, 0, 0, 0, [1, 1, 1, 0.18 * alpha]);
    }
  }
  return true;
}

/**
 * 繁華街の壁・家具 1 マス（遠近）。view：DungeonView（屋上・街の壁の絵を借りる）
 *   WH：建物の高さ（外は 2 段・中は 1 段半）
 */
export function drawDistrictPersp(view, g, map, x, y, T, P, cam, { time = 0, alpha = 1, dim = false, terrain = null, WH = 128 } = {}) {
  if (!canMake()) return;
  const inside = x >= 0 && y >= 0 && x < map.w && y < map.h;
  const i = y * map.w + x;
  const deco = inside ? map.deco[i] : 0;
  const x0 = x * T - cam.x;
  const y0 = y * T - cam.y;
  const water = isLagoon(terrain);   // 水の都（2026-12-30）：壁の絵は、ほんとうの縦横の比（ui/lagoon/walls.js）・階の数と高さは区画ごと
  const storiesN = districtIndoor(terrain) ? 1 : water ? lagoonStories(terrain) : 2;
  if (water) WH = lagoonWallH(terrain, WH);
  const out = !districtIndoor(terrain);   // 外：まだ建っていない（遠くて描いていない）となりの側にも、面を描く。屋根だけが宙に浮かないように（2026-12-28）
  const wallAt = (dx, dy) => {
    const xx = x + dx;
    const yy = y + dy;
    if (xx < 0 || yy < 0 || xx >= map.w || yy >= map.h) return out ? buildingAt(map, xx, yy, terrain) : true;
    return map.tiles[yy * map.w + xx] === TILE.WALL && !(map.height?.[yy * map.w + xx] < 0) && !FURN[map.deco[yy * map.w + xx]] && map.deco[yy * map.w + xx] !== DECO.HEDGE && map.deco[yy * map.w + xx] !== DECO.DOMPROP && (!out || buildingAt(map, xx, yy, terrain));
  };
  // 2026-12-04：建物・部屋の壁は、GPU が使えれば GPU にためる（ui/glScene.js）。絵はマスごとに覚えたもの（tileArt）
  if (!FURN[deco] && glSceneActive()) {
    const indoor = districtIndoor(terrain);
    const H = indoor ? WH * 0.85 : WH;
    const southOpen = !wallAt(0, 1), front = isAcademy(terrain) ? frontWall(y, view.heroPos) : 0;   // front：学園の、主人公より手前の壁（無地に）
    const faceImg = southOpen ? (water ? lagoonFace(T, x, y, terrain) : cityFace(map, x, y, terrain, 0) ?? roomFace(T, H, x, y, terrain, nearHearth(map, x, y)) ?? academyFace(map, T, H, x, y, terrain, 0, front >= 1) ?? tileArt(map, T, x, y, inside ? deco : -1, time, (gs, time) => {
      if (!drawDistrictWall(gs, T, x, y, inside ? deco : 0, true, terrain, time)) view.drawCityWall(gs, x, y, true, time);
    }, 'face')) : null;
    const cap = cityCap(map, x, y, terrain) ?? (tileArt(map, T, x, y, inside ? deco : -1, time, (gs, time) => (indoor ? drawDistrictCeiling(gs, T, x, y, terrain, false) : roomCap(gs, map, T, x, y, terrain) || view.drawRooftop(gs, x, y, false, time, true)), 'cap'));
    const tint = dim ? [0.5, 0.5, 0.5] : [1, 1, 1];
    const showW = P.tx < x0 && !wallAt(-1, 0), showE = P.tx > x0 + T && !wallAt(1, 0);
    const sideImg = showW || showE ? (water ? lagoonFace(T, x, y, terrain, true) : cityFace(map, x, y, terrain, showW ? -1 : 1) ?? roomFace(T, H, Math.max(0, y), x & 3, terrain) ?? academyFace(map, T, H, x, y, terrain, showW ? -1 : 1, front >= 1) ?? wallSideArt(view, map, T, x, y, terrain)) : null;
    // 見える範囲のはし：となりの壁との間を、なめらかにつなぐ（2026-12-31：前は、マスの境目でまっすぐに暗くなっていた）
    const me = dim ? 0.5 : 1, edgeAt = (dx) => (inside && x + dx >= 0 && x + dx < map.w && wallAt(dx, 0) ? ((map.visible[i + dx] ? 1 : 0.5) + me) / 2 / me : 1);
    const pk = water ? paneK(view._farFog?.(y) ?? 0) : 0, pane = pk > 0 && (southOpen || showW || showE) ? lagoonPane(T, H, terrain) : null;   // 水の都の、霧の奥の家の窓
    if (pane) drawBoxGL(P, x0, y0, T, H, { face: southOpen ? pane : null, sideImg: showW || showE ? pane : null, sideShade: WALL_SIDE, flipE: true, showW, showE, showS: southOpen, lit: true }, { alpha: alpha * pk, tint, edge: [edgeAt(-1), edgeAt(1)] });
    const shop = inside && !deco ? shopWall(map, x, y, terrain, P.tx < x0) : null;   // 店の中に面した辺は、中の壁の絵で、軒を付けない
    if (cap && (!southOpen || faceImg) && drawBoxGL(P, x0, y0, T, H, { cap, face: shop ? shop.face(faceImg) : faceImg, sideImg: shop ? shop.side(sideImg) : sideImg, sideShade: WALL_SIDE, flipE: true, showW, showE, showS: southOpen, stories: shop ? 1 : storiesN, lit: true }, { alpha, tint, edge: [edgeAt(-1), edgeAt(1)] })) {
      if (front > 0 && front < 1) {   // 行をまたぐあいだは、無地の絵を重ねて、なめらかに
        const bare = southOpen ? academyFace(map, T, H, x, y, terrain, 0, true) : null, bs = showW || showE ? academyFace(map, T, H, x, y, terrain, showW ? -1 : 1, true) : null;
        if (bare || bs) drawBoxGL(P, x0, y0, T, H, { face: bare, sideImg: bs, sideShade: WALL_SIDE, flipE: true, showW: showW && Boolean(bs), showE: showE && Boolean(bs), showS: Boolean(bare), lit: true }, { alpha: alpha * front, tint, edge: [edgeAt(-1), edgeAt(1)] });
      }
      const trim = wallTrimOf(terrain);
      const S = trim ? roomSides(map, x, y, { n: !wallAt(0, -1), s: southOpen && !shop?.s, w: !wallAt(-1, 0) && !shop?.w, e: !wallAt(1, 0) && !shop?.e }) : null;   // 学園の寮・体育館の、部屋がわの辺には、軒・階のさかい目を付けない
      if (S?.inn) wallTrimGL(P, x0, y0, T, H, wallTrimOf(`${terrain}:room`), S.inn, { x, y }, { alpha, tint });
      if (trim) wallTrimGL(P, x0, y0, T, H, trim, S.out, { x, y }, { stories: storiesN, alpha, tint, bare: Boolean(inside && (deco || map.decoAt?.(x - 1, y) === DECO.BBOARD || map.decoAt?.(x + 1, y) === DECO.BBOARD)) });
      else if (!indoor && southOpen) {
        const a = P.ground(x0, y0 + T, H);
        const b = P.ground(x0 + T, y0 + T, H);
        const c = mulC(hexRgb('#3a2d52'), tint);
        glQuad(null, { x: a.x, y: a.y - 3 * a.s }, { x: b.x, y: a.y - 3 * a.s }, { x: b.x, y: a.y }, { x: a.x, y: a.y }, 0, 0, 0, 0, [c[0], c[1], c[2], alpha]);
      }
      return;
    }
  }
  // 広場の噴水（2026-12-08。ui/street3d.js）：南のはしのマスで、まるごと 1 つ（ほかのマスは描かない）
  if (deco === DECO.FOUNTAIN && view._fountain) {
    const f = view._fountain;
    let fr = 0;
    while (map.decoAt?.(f.x, f.y + fr + 1) === DECO.FOUNTAIN) fr++;
    if (x === f.x && y === f.y + fr) drawFountainPersp(g, P, f.x * T - cam.x, f.y * T - cam.y, T, fr, time, { alpha: Math.max(alpha, 0.6), dim });
    return;
  }
  g.save();
  if (alpha < 1) g.globalAlpha = alpha;
  const aca = isAcademy(terrain);
  const F = (aca && ACADEMY_BORROW[deco]) || FURN[deco];   // 学園：借りている置き物（長椅子）は、学園の色で
  if (water && LAGOON_WATER.has(deco) && glSceneActive()) lagoonRailGL(P, map, x, y, T, x0, y0, { alpha, tint: dim ? [0.5, 0.5, 0.5] : null }, time);   // 橋の手すり：水のマスから、となりの橋の辺に
  if (water && LAGOON_FURN[deco] && glSceneActive() && !glSceneDebug.eager && lagoonPropGL(P, x0, y0, T, { map, x, y, deco, time }, { alpha: alpha * alpha, tint: dim ? [0.5, 0.5, 0.5] : null })) { g.restore(); return; }
  if (F?.flat) { g.restore(); return; }   // 湯船・湖：床の絵だけ（床のパスで描いた）
  if (F?.prop) { if (!drawEastPropPersp(view, g, map, x, y, T, P, cam, time, 1, dim)) drawAcademyPropPersp(view, g, map, x, y, T, P, cam, time, 1, dim); g.restore(); return; }
  if (ROOFTOP_FURN[deco] && glSceneActive() && !glSceneDebug.eager && rooftopPropGL(P, x0, y0, T, { map, x, y, deco, time }, { alpha, tint: dim ? [0.5, 0.5, 0.5] : null })) { g.restore(); return; }   // 屋上の置き物（2026-12-31）
  if ((FAIR_FURN[deco] || (deco === DECO.BAMBOO && WOODS.has(terrain))) && glSceneActive() && !glSceneDebug.eager && fairPropGL(P, x0, y0, T, { map, x, y, deco, time }, { alpha, tint: dim ? [0.5, 0.5, 0.5] : null })) { g.restore(); return; }   // 縁日の屋台・手水鉢（2026-12-31）
  if (ARCADE_FURN[deco] && glSceneActive() && !glSceneDebug.eager && arcadePropGL(P, x0, y0, T, { map, x, y, deco, time }, { alpha, tint: dim ? [0.5, 0.5, 0.5] : null })) { g.restore(); return; }   // アーケード通りの置き物（2026-12-31）
  // 卓・長椅子・カウンター・岩・樽・がらくた・がれき（2026-12-27）：種類ごとの形で（ui/relief/furniture.js）
  if (F && glSceneActive() && !glSceneDebug.eager) {
    const o = { map, x, y, deco, terrain, time, wine: aca, furnAt: (a, b) => Boolean(FURN[map.decoAt?.(a, b)]) };
    if (furnitureGL(P, x0, y0, T, T * F.h, o, { alpha: isEast(terrain) || aca ? alpha * alpha : alpha, tint: dim ? [0.5, 0.5, 0.5] : null })) { g.restore(); return; }
  }
  // サキュバス学園の置き物（2026-12-19）：上面は、箱に貼る専用の絵（drawAcademyCap。床に描く絵は、下の床と影）。inset：箱を内へ縮める・open：横の面を描かない
  const capFn = aca && ACADEMY_FURN[deco] ? (gs) => drawAcademyCap(gs, T, x, y, deco, terrain) : (gs, time) => drawDistrictWall(gs, T, x, y, deco, false, terrain, time);
  if (F && (isEast(terrain) || aca) && !F.prop && glSceneActive()) {
    // 東洋の町の置き物（竹の垣・薬草の棚・岩・座卓）：GPU にためる（2026-12-15。2D の遠近の貼りつけは、垣が多い露天風呂で重かった）
    const H = T * F.h;
    const sameAt = (dx, dy) => map.decoAt?.(x + dx, y + dy) === deco && map.tileAt(x + dx, y + dy) === TILE.WALL;
    const cap = tileArt(map, T, x, y, inside ? deco : -1, time, capFn, 'cap');
    const face = F.art ? tileArt(map, T, x, y, inside ? deco : -1, time, (gs, time) => drawDistrictWall(gs, T, x, y, deco, true, terrain, time), 'face') : null;
    const box = F.art
      ? { cap, face, sideColor: F.side ?? '#3e3024', showW: !F.open && !sameAt(-1, 0), showE: !F.open && !sameAt(1, 0), showS: !sameAt(0, 1), inset: F.inset ?? 0, taper: F.taper ?? 0 }
      : { cap, faceColor: F.face, sideColor: F.face, showW: true, showE: true, showS: true, inset: 2 };
    // 濃さは 2 乗（2026-12-19）：前は、ためた箱を、この下の restore のときに「いまの濃さ」でもう 1 回掛けて貼っていた（透けた置き物は 0.28 → 0.08）。
    //   貼るのを、ほんとうに描くときだけにしたので（ui/glScene.js の glLazy2D）、見た目が変わらないように、ここで掛けておく
    if (drawBoxGL(P, x0, y0, T, H, box, { alpha: glSceneDebug.eager ? alpha : alpha * alpha, dim: dim ? 0.5 : 0 })) { g.restore(); return; }
  }
  if (F && !F.art && !F.prop && !isEast(terrain) && !aca && glSceneActive() && !glSceneDebug.eager) {
    // 繁華街の家具（卓・長椅子・カウンター・樽・小屋の壁・がらくた・屋台の台）も、GPU にためる（2026-12-19）。
    //   前は 2D で描いていたので、家具のある行ごとに、ためた壁を貼っていた（広場を歩くと 1 コマに 4 回。貧民街は、小屋の壁が 1 マップに 500 マスある）。
    //   箱の作りは、下の 2D の道と同じ。見えていない家具（dim）は、箱の面の色を半分に暗くする（2D は、箱のあたりに黒い四角を重ねていたので、上面の端が明るいまま残っていた）。
    //   屋台の日よけ・たれ・柱も、GPU の面で（drawStallAwning の gl）
    const H = T * F.h;
    const sameAt = (dx, dy) => map.decoAt?.(x + dx, y + dy) === deco && map.tileAt(x + dx, y + dy) === TILE.WALL;
    const cap = tileArt(map, T, x, y, inside ? deco : -1, time, (gs, time) => drawDistrictWall(gs, T, x, y, deco, false, terrain, time), 'cap');
    const shack = deco === DECO.SHACK_WALL ? tileArt(map, T, x, y, inside ? deco : -1, time, (gs, time) => drawDistrictWall(gs, T, x, y, deco, true, terrain, time), 'face') : null;
    const box = shack
      ? { cap, face: shack, sideImg: shack, sideShade: WALL_SIDE, lit: true, showW: !sameAt(-1, 0), showE: !sameAt(1, 0), showS: !sameAt(0, 1) }
      : { cap, face: stallFrontArt(T), sideImg: stallFrontArt(T), sideShade: WALL_SIDE, showW: true, showE: true, showS: true, inset: 2 };   // のこりは屋台（ほかの家具は、上の furnitureGL）
    const tint = dim ? [0.5, 0.5, 0.5] : null;   // 建物の壁と同じ暗さ（前の 2D は、黒の 0.5 を重ねていた）
    if (cap && (box.face !== null) && drawBoxGL(P, x0, y0, T, H, box, { alpha, tint })) {
      if (deco === DECO.STALL) drawStallAwning(g, P, x0, y0, T, H, { gl: true, alpha, tint });
      else wallTrimGL(P, x0, y0, T, H, wallTrimOf('shack'), { n: !sameAt(0, -1), s: box.showS, w: box.showW, e: box.showE }, { x, y }, { alpha, tint: tint ?? undefined });
      g.restore();
      return;
    }
  }
  if (F?.art) {
    // 竹の垣・薬草の棚：手前の面も絵で
    const H = T * F.h;
    const sameAt = (dx, dy) => map.decoAt?.(x + dx, y + dy) === deco && map.tileAt(x + dx, y + dy) === TILE.WALL;
    const face = tileArt(map, T, x, y, inside ? deco : -1, time, (gs, time) => drawDistrictWall(gs, T, x, y, deco, true, terrain, time), 'face');
    const capTop = tileArt(map, T, x, y, inside ? deco : -1, time, capFn, 'cap');
    drawBox(g, P, x0, y0, T, H, { cap: capTop, face, sideColor: F.side ?? '#3e3024', showW: !F.open && !sameAt(-1, 0), showE: !F.open && !sameAt(1, 0), showS: !sameAt(0, 1), inset: F.inset ?? 0 });
    if (dim) shadeBoxPersp(g, P, x0, y0, x0 + T, y0 + T, 0, H, 'rgba(0,0,0,0.5)');
    g.restore();
    return;
  }
  if (F) {
    // 家具：真上からの絵を上面に、種類ごとの高さの箱
    const H = T * F.h;
    const sameAt = (dx, dy) => map.decoAt?.(x + dx, y + dy) === deco && map.tileAt(x + dx, y + dy) === TILE.WALL;
    if (deco === DECO.SHACK_WALL) {
      // 小屋の壁：トタン屋根の上面と、板の壁
      const face = tileArt(map, T, x, y, inside ? deco : -1, time, (gs, time) => drawDistrictWall(gs, T, x, y, deco, true, terrain, time), 'face');
      const capRoof = tileArt(map, T, x, y, inside ? deco : -1, time, (gs, time) => drawDistrictWall(gs, T, x, y, deco, false, terrain, time), 'cap');
      drawBox(g, P, x0, y0, T, H, { cap: capRoof, face, sideColor: '#3e3024', showW: !sameAt(-1, 0), showE: !sameAt(1, 0), showS: !sameAt(0, 1) });
    } else {
      const cap = tileArt(map, T, x, y, inside ? deco : -1, time, (gs, time) => drawDistrictWall(gs, T, x, y, deco, false, terrain, time), 'cap');
      drawBox(g, P, x0, y0, T, H, { cap, faceColor: F.face, sideColor: F.face, showW: true, showE: true, showS: true, inset: deco === DECO.BARREL ? 8 : deco === DECO.FOUNTAIN ? 0 : 2 });
      if (deco === DECO.STALL) drawStallAwning(g, P, x0, y0, T, H);
    }
    if (dim) shadeBoxPersp(g, P, x0, y0, x0 + T, y0 + T, 0, H, 'rgba(0,0,0,0.5)');
    g.restore();
    return;
  }
  // 建物・部屋の壁
  const indoor = districtIndoor(terrain);
  const H = indoor ? WH * 0.85 : WH;
  const southOpen = !wallAt(0, 1);
  const faceImg = southOpen ? water ? lagoonFace(T, x, y, terrain) : roomFace(T, H, x, y, terrain, nearHearth(map, x, y)) ?? academyFace(map, T, H, x, y, terrain) ?? tileArt(map, T, x, y, inside ? deco : -1, time, (gs, time) => {
    if (!drawDistrictWall(gs, T, x, y, inside ? deco : 0, true, terrain, time)) view.drawCityWall(gs, x, y, true, time);
  }, 'face') : null;
  const cap = tileArt(map, T, x, y, inside ? deco : -1, time, (gs, time) => (indoor ? drawDistrictCeiling(gs, T, x, y, terrain, false) : roomCap(gs, map, T, x, y, terrain) || view.drawRooftop(gs, x, y, false, time, true)), 'cap');
  const showW = P.tx < x0 && !wallAt(-1, 0), showE = P.tx > x0 + T && !wallAt(1, 0);
  const sideImg = showW || showE ? (water ? lagoonFace(T, x, y, terrain, true) : roomFace(T, H, Math.max(0, y), x & 3, terrain) ?? academyFace(map, T, H, x, y, terrain, showW ? -1 : 1) ?? wallSideArt(view, map, T, x, y, terrain)) : null;
  drawBox(g, P, x0, y0, T, H, { cap, face: faceImg, sideImg, sideShade: WALL_SIDE, showW, showE, showS: southOpen, stories: storiesN, lit: true });
  if (!indoor && southOpen) {
    // 屋上のふち（手すりの光）
    const a = P.ground(x0, y0 + T, H);
    const b = P.ground(x0 + T, y0 + T, H);
    g.fillStyle = '#3a2d52';
    g.fillRect(a.x, a.y - 3 * a.s, b.x - a.x, 3 * a.s);
  }
  if (dim) shadeBoxPersp(g, P, x0, y0, x0 + T, y0 + T, 0, H, 'rgba(4,0,10,0.5)');
  g.restore();
}
