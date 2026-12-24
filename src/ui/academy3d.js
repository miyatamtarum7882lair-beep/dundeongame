// File: src/ui/academy3d.js
// エクストラステージ「サキュバス学園」の見た目（2026-12-19。dungeon/academyTerrains.js・docs/academy/stage.md）。繁華街・東洋の町と同じ描き方（ui/district3d.js）に差しこむ
//   床（真上から）：廊下のリノリウム・教室の板・体育館の板（コートの線）・トラック（レーンの線）・プールサイド・白いタイル・赤い絨毯・グラウンドの土・芝・石畳・砂浜・桟橋・舞台・寮のベッド
//   建物の正面：教室棟（漆喰と腰板・夕焼けの窓・掲示）・保健室と理科室（白いタイル）・購買と調理室・図書室と音楽室（木の壁）・生徒会室（ワインの壁紙と金）・校舎の外壁・プールの建物・寮のれんが
//   黒板（BBOARD）：校舎の壁の、手前の面に黒板
//   置き物（箱。上面と手前の面を絵で。脚のあいだは透ける）：生徒の机・喫茶の丸テーブル・教卓や実験台や長机・保健室のベッド・跳び箱・グランドピアノ・購買のカウンター・花壇・長椅子・生徒会長の机・ロッカー（薬品棚・商品棚）・本棚
//   平ら：プールの水（動く）・海と池（東洋の町の水）。立体：社（屋敷の社を大きく）・鳥居（柱 2 本のあいだを歩く）
//   動くのは水だけ（academyStill）。ほかの絵は時刻で変わらない（覚えた絵を貼る）
import { TILE, DECO } from '../dungeon/generate.js';
import { ACADEMY_TERRAINS, ACADEMY_INDOOR } from '../dungeon/academyTerrains.js';
import { EAST_PARTS, drawEastRoof } from './east3d.js';
import { drawShrineHallPersp } from './shrine3d.js';
import { gpuCache } from './gpuReset.js';

export { ACADEMY_TERRAINS };
const { speck, slabs, petals, gravel, boards, sand, ebutai, rockTop, waterCached, glyph } = EAST_PARTS;

const hash = (x, y, k = 0) => {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(k | 0, 1274126177)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

/** サキュバス学園の区画か */
export const isAcademy = (terrain) => ACADEMY_TERRAINS.has(terrain);
/** 動く絵（プール・海・池） */
export const academyAnimDeco = (deco) => deco === DECO.POOLW || deco === DECO.LAKE;
export const academyStill = (terrain, deco) => isAcademy(terrain) && !academyAnimDeco(deco);
export const academyIndoor = (terrain) => ACADEMY_INDOOR.has(terrain);

/**
 * 建物でない壁（district3d.js の FURN に足す）：h 高さ（マスに対する割合）
 *   art：上面（drawAcademyCap）と手前の面（drawAcademyWall の face）を絵で／inset：箱を内へ縮める／open：横の面を描かない（脚のある家具）／side：横の面の色
 *   flat：平ら（床の絵だけ）／prop：立体の置き物（drawAcademyPropPersp）
 */
export const ACADEMY_FURN = {
  [DECO.SDESK]: { h: 0.4, art: true, inset: 9, open: true },
  [DECO.CAFETBL]: { h: 0.42, art: true, inset: 7, open: true },
  [DECO.TDESK]: { h: 0.46, art: true, side: '#4e3a2c' },
  [DECO.SICKBED]: { h: 0.34, art: true, inset: 4, side: '#cfcbd8' },
  [DECO.POOLW]: { h: 0, flat: true },
  [DECO.VAULT]: { h: 0.6, art: true, inset: 8, side: '#a88244' },
  [DECO.GPIANO]: { h: 0.58, art: true, inset: 1, open: true },
  [DECO.KCOUNTER]: { h: 0.56, art: true, side: '#6e452a' },
  [DECO.FLOWERBED]: { h: 0.24, art: true, inset: 3, side: '#7a4a3e' },
  [DECO.BENCH]: { h: 0.26, art: true, open: true },
  [DECO.PRESDESK]: { h: 0.52, art: true, side: '#34100f' },
  [DECO.LOCKER]: { h: 1.05, art: true, side: '#5a6478' },
  [DECO.BOOKCASE]: { h: 1.25, art: true, side: '#34201a' },
  [DECO.YASHIRO]: { h: 0, prop: true },
  [DECO.TORIIP]: { h: 0, prop: true }
};

/**
 * ほかのステージから借りている置き物の、学園での色（district3d.js が、FURN の代わりに使う。2026-12-19）
 *   長椅子（生徒会室・応接室）：横の面が、繁華街の明るい赤紫のままで、上面のワイン色と合っていなかった
 */
export const ACADEMY_BORROW = {
  [DECO.SOFA]: { h: 0.42, face: '#5e1630' }
};

/**
 * 低い置き物（高さ 0.62 まで）：主人公・行く先を、ほとんど隠さない。壁のように透かさない（dungeonView の wallAlpha0）
 *   借りている低い置き物（長椅子・岩）も同じ（2026-12-19。生徒会室で、机は透けないのに、長椅子だけ透けていた）
 */
export const ACADEMY_LOW = new Set([...Object.entries(ACADEMY_FURN).filter(([, F]) => !F.prop && !F.flat && F.h <= 0.62).map(([d]) => Number(d)), DECO.SOFA, DECO.ROCK]);

// ================= いまの地図（となりのマス・部屋の種類を見る） =================

let M = null;      // いまの地図
let INFO = null;   // 区画の作り（体育館・トラック・プール・部屋の種類。dungeon/academyTerrains.js の info。地図の district に入っている）
/** 毎フレーム、描く前に（dungeonView.draw） */
export function academyFrame(map, info) { M = map; INFO = info ?? null; }
const dAt = (x, y) => (M && x >= 0 && y >= 0 && x < M.w && y < M.h ? M.deco[y * M.w + x] : -1);
const floorAtM = (x, y) => Boolean(M && x >= 0 && y >= 0 && x < M.w && y < M.h && M.tiles[y * M.w + x] !== TILE.WALL);
const zoneKind = (x, y) => INFO?.zones?.find((z) => x >= z.x && y >= z.y && x < z.x + z.w && y < z.y + z.h)?.kind ?? null;
/** 区画の地面（置き物の下・飾りの無い床） */
const GROUND_OF = { classWing: DECO.HALLWAY, clinicLab: DECO.HALLWAY, canteen: DECO.HALLWAY, bookMusic: DECO.HALLWAY, councilRoom: DECO.HALLWAY, gymField: DECO.GROUND, poolBeach: DECO.PAVE, dormShrine: DECO.MOSS };
/** 置き物の下の床：となりの床と同じ（南 → 北 → 西 → 東） */
/** 階段のマスか（地図が分かっているとき） */
const stairsAtM = (x, y) => Boolean(M?.stairs) && M.stairs.x === x && M.stairs.y === y;

function underDeco(x, y, terrain) {
  for (const [dx, dy] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) if (floorAtM(x + dx, y + dy)) { const d = dAt(x + dx, y + dy); if (d > 0 && d !== DECO.BED && d !== DECO.BRIDGE) return d; }
  return GROUND_OF[terrain] ?? DECO.HALLWAY;
}

// ================= 床（真上から） =================

const PAVE_COLS = ['#8c8890', '#84808a', '#938f99'];

/** 廊下：あたたかい灰色のリノリウム。大きな板の継ぎ目と、夕日のつや */
function hallway(g, T, px, py, x, y) {
  g.fillStyle = (x + y) % 2 ? '#8e887c' : '#8a8478';
  g.fillRect(px, py, T, T);
  g.fillStyle = 'rgba(40,34,30,0.2)';
  g.fillRect(px, py, T, 1); g.fillRect(px, py, 1, T);
  g.fillRect(px + T / 2, py, 1, T); g.fillRect(px, py + T / 2, T, 1);
  g.fillStyle = 'rgba(255,214,170,0.07)';
  g.beginPath(); g.moveTo(px + T * 0.1, py + T); g.lineTo(px + T * 0.45, py); g.lineTo(px + T * 0.7, py); g.lineTo(px + T * 0.35, py + T); g.closePath(); g.fill();
  speck(g, px, py, T, x, y, 900, 4, 'rgba(0,0,0,0.12)');
}

const classFloor = (g, T, px, py, x, y) => boards(g, T, px, py, x, y, ['#4e3722', '#9c764c', '#946f47', '#a47e52']);

/** 体育館：つやのある明るい板（縦）。コートの線は、体育館の中の決まった場所に */
function gymFloor(g, T, px, py, x, y) {
  boards(g, T, px, py, x, y, ['#8a6a40', '#cfa368', '#c79b60', '#d7ab70'], true);
  g.fillStyle = 'rgba(255,250,230,0.08)';
  g.fillRect(px, py + T * 0.15, T, T * 0.2);
  const G = INFO?.gym;
  if (!G || x < G.x + 4 || x >= G.x + G.w || y < G.y || y >= G.y + G.h) return;
  const cx0 = (G.x + 5) * T, cx1 = (G.x + G.w - 1) * T, cy0 = (G.y + 1) * T, cy1 = (G.y + G.h - 1) * T;
  const mx = (cx0 + cx1) / 2, my = (cy0 + cy1) / 2;
  g.save();
  g.beginPath(); g.rect(px, py, T, T); g.clip();
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.beginPath(); g.rect(cx0, cy0, cx1 - cx0, cy1 - cy0); g.stroke();
  g.beginPath(); g.moveTo(mx, cy0); g.lineTo(mx, cy1); g.stroke();
  for (const s of [-1, 1]) {
    const ex = s < 0 ? cx0 : cx1;
    const a0 = s < 0 ? -Math.PI / 2 : Math.PI / 2;
    g.beginPath(); g.rect(s < 0 ? ex : ex - T * 3, my - T * 1.5, T * 3, T * 3); g.stroke();
    g.beginPath(); g.arc(ex - s * T * 3, my, T * 1.5, a0, a0 + Math.PI); g.stroke();
    g.beginPath(); g.arc(ex, my, Math.min(T * 4.6, (cy1 - cy0) / 2 - T * 0.3), a0, a0 + Math.PI); g.stroke();
  }
  g.strokeStyle = 'rgba(255,130,175,0.9)';
  g.beginPath(); g.arc(mx, my, T * 1.6, 0, Math.PI * 2); g.stroke();
  g.restore();
}

/** トラック：れんが色のゴム。レーンの線は、グラウンドの楕円に沿う */
function track(g, T, px, py, x, y) {
  g.fillStyle = (x + y) % 2 ? '#a5523e' : '#a04e3b';
  g.fillRect(px, py, T, T);
  speck(g, px, py, T, x, y, 905, 10, 'rgba(60,20,14,0.25)', 2);
  speck(g, px, py, T, x, y, 925, 6, 'rgba(255,200,180,0.16)', 2);
  const K = INFO?.track;
  if (!K) return;
  const cx = (K.x + 0.5) * T, cy = (K.y + 0.5) * T;
  const ox = (K.rx + 0.5) * T, oy = (K.ry + 0.5) * T, ix = (K.rx - 2.5) * T, iy = (K.ry - 1.5) * T;
  g.save();
  g.beginPath(); g.rect(px, py, T, T); g.clip();
  g.strokeStyle = 'rgba(255,255,255,0.8)';
  g.lineWidth = 2;
  for (const f of [0.03, 0.35, 0.67, 0.97]) { g.beginPath(); g.ellipse(cx, cy, ix + (ox - ix) * f, iy + (oy - iy) * f, 0, 0, Math.PI * 2); g.stroke(); }
  g.restore();
}

/** プールサイド：水色がかった滑り止めのタイル。プールのふちは白い縁石 */
function poolDeck(g, T, px, py, x, y) {
  g.fillStyle = (x + y) % 2 ? '#a9b5bf' : '#a5b1bb';
  g.fillRect(px, py, T, T);
  for (let k = 0; k < 4; k++) {
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.fillRect(px + k * (T / 4), py, 1, T); g.fillRect(px, py + k * (T / 4), T, 1);
    g.fillStyle = 'rgba(40,60,80,0.1)';
    g.fillRect(px + k * (T / 4) + 1, py, 1, T); g.fillRect(px, py + k * (T / 4) + 1, T, 1);
  }
  if (hash(x, y, 930) < 0.3) { g.fillStyle = 'rgba(60,110,150,0.16)'; g.beginPath(); g.ellipse(px + T * (0.3 + 0.4 * hash(x, y, 931)), py + T * (0.3 + 0.4 * hash(x, y, 932)), T * 0.22, T * 0.12, hash(x, y, 933) * 3, 0, Math.PI * 2); g.fill(); }
  const pw = (dx, dy) => dAt(x + dx, y + dy) === DECO.POOLW;
  g.fillStyle = '#eef4f8';
  if (pw(0, 1)) g.fillRect(px, py + T - 7, T, 7);
  if (pw(0, -1)) g.fillRect(px, py, T, 7);
  if (pw(1, 0)) g.fillRect(px + T - 7, py, 7, T);
  if (pw(-1, 0)) g.fillRect(px, py, 7, T);
  g.fillStyle = 'rgba(70,150,200,0.5)';
  if (pw(0, 1)) g.fillRect(px, py + T - 2, T, 2);
  if (pw(0, -1)) g.fillRect(px, py, T, 2);
  if (pw(1, 0)) g.fillRect(px + T - 2, py, 2, T);
  if (pw(-1, 0)) g.fillRect(px, py, 2, T);
}

/** 白いタイル（保健室・理科室・調理室・更衣室） */
function tileFloor(g, T, px, py, x, y) {
  g.fillStyle = '#b9bcc6';
  g.fillRect(px, py, T, T);
  const h = T / 2;
  for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
    const v = hash(x * 2 + c, y * 2 + r, 940);
    g.fillStyle = v < 0.08 ? '#d6c2cc' : v < 0.5 ? '#c9ccd5' : '#c4c7d1';
    g.fillRect(px + c * h + 1, py + r * h + 1, h - 2, h - 2);
    g.fillStyle = 'rgba(255,255,255,0.2)';
    g.fillRect(px + c * h + 1, py + r * h + 1, h - 2, 2);
  }
}

/** 赤い絨毯：ふちは金の線（となりが絨毯でない辺） */
function redCarpet(g, T, px, py, x, y) {
  g.fillStyle = (x + y) % 2 ? '#8a1c34' : '#861a32';
  g.fillRect(px, py, T, T);
  speck(g, px, py, T, x, y, 945, 12, 'rgba(0,0,0,0.14)', 2);
  speck(g, px, py, T, x, y, 965, 8, 'rgba(255,150,180,0.08)', 2);
  if ((x + y) % 2 === 0) heart(g, px + T / 2, py + T / 2, T * 0.08, 'rgba(255,170,190,0.16)');
  const e = (dx, dy) => dAt(x + dx, y + dy) !== DECO.REDCARPET && !stairsAtM(x + dx, y + dy);   // 階段のマス（飾りが無い）へは、金のふちを引かない
  g.fillStyle = '#d8b04a';
  if (e(0, -1)) g.fillRect(px, py + 3, T, 2);
  if (e(0, 1)) g.fillRect(px, py + T - 5, T, 2);
  if (e(-1, 0)) g.fillRect(px + 3, py, 2, T);
  if (e(1, 0)) g.fillRect(px + T - 5, py, 2, T);
}

/** グラウンドの土 */
function yard(g, T, px, py, x, y) {
  g.fillStyle = (x + y) % 2 ? '#9a8062' : '#967b5d';
  g.fillRect(px, py, T, T);
  speck(g, px, py, T, x, y, 970, 10, 'rgba(60,44,28,0.22)', 2);
  speck(g, px, py, T, x, y, 990, 7, 'rgba(255,236,200,0.2)', 2);
  if (hash(x, y, 995) < 0.1) { g.fillStyle = 'rgba(60,44,28,0.18)'; g.beginPath(); g.ellipse(px + T * 0.5, py + T * 0.55, T * 0.3, T * 0.07, hash(x, y, 996) * 3, 0, Math.PI * 2); g.fill(); }
}

/** 芝：刈りあとのしま。裏庭には花びら */
function lawn(g, T, px, py, x, y, terrain) {
  g.fillStyle = Math.floor(x / 2) % 2 ? '#46703a' : '#416a36';
  g.fillRect(px, py, T, T);
  speck(g, px, py, T, x, y, 1000, 12, 'rgba(140,190,100,0.3)', 2);
  speck(g, px, py, T, x, y, 1020, 8, 'rgba(20,40,16,0.3)', 2);
  if (terrain === 'dormShrine' && hash(x, y, 1030) < 0.35) petals(g, px, py, T, x, y, 2);
}

function pier(g, T, px, py, x, y) {
  g.fillStyle = '#1e3048';
  g.fillRect(px, py, T, T);
  for (let i = 0; i < 5; i++) { g.fillStyle = hash(x, y * 5 + i, 600) < 0.5 ? '#7a5a3c' : '#70523a'; g.fillRect(px + 2, py + i * (T / 5) + 1, T - 4, T / 5 - 3); }
  g.fillStyle = '#3a2a1c'; g.fillRect(px, py, 3, T); g.fillRect(px + T - 3, py, 3, T);
}

function heart(g, cx, cy, s, col) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(cx, cy + s * 0.9);
  g.bezierCurveTo(cx - s * 1.3, cy + s * 0.1, cx - s * 0.9, cy - s * 1.1, cx, cy - s * 0.35);
  g.bezierCurveTo(cx + s * 0.9, cy - s * 1.1, cx + s * 1.3, cy + s * 0.1, cx, cy + s * 0.9);
  g.closePath();
  g.fill();
}

/** 寮のベッド（床。歩ける）：木の枠・白い布団・桃色の掛け布団・枕は北 */
function dormBed(g, T, px, py, x, y) {
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(px + 6, py + 6, T - 8, T - 6);
  g.fillStyle = '#6e4a30'; g.fillRect(px + 3, py + 2, T - 6, T - 4);
  g.fillStyle = '#f0ebe6'; g.fillRect(px + 6, py + 6, T - 12, T - 10);
  g.fillStyle = hash(x, y, 1040) < 0.5 ? '#f09ab8' : '#d8a0e0'; g.fillRect(px + 6, py + T * 0.42, T - 12, T * 0.5);
  g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(px + 6, py + T * 0.42, T - 12, 4);
  g.fillStyle = '#ffffff'; g.fillRect(px + T * 0.26, py + 9, T * 0.48, T * 0.2);
  g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(px + T * 0.26, py + 9 + T * 0.16, T * 0.48, 3);
  heart(g, px + T / 2, py + T * 0.68, T * 0.08, 'rgba(255,255,255,0.7)');
}

function paintFloor(g, T, x, y, deco, terrain) {
  const px = x * T;
  const py = y * T;
  switch (deco) {
    case DECO.HALLWAY: hallway(g, T, px, py, x, y); break;
    case DECO.CLASSFLOOR: classFloor(g, T, px, py, x, y); break;
    case DECO.GYMFLOOR: gymFloor(g, T, px, py, x, y); break;
    case DECO.TRACK: track(g, T, px, py, x, y); break;
    case DECO.POOLDECK: poolDeck(g, T, px, py, x, y); break;
    case DECO.TILEF: tileFloor(g, T, px, py, x, y); break;
    case DECO.REDCARPET: redCarpet(g, T, px, py, x, y); break;
    case DECO.GROUND: yard(g, T, px, py, x, y); break;
    case DECO.MOSS: lawn(g, T, px, py, x, y, terrain); break;
    case DECO.PAVE: slabs(g, T, px, py, x, y, PAVE_COLS); break;
    case DECO.GRAVEL: gravel(g, T, px, py, x, y); break;
    case DECO.SAND: sand(g, T, px, py, x, y, M); break;
    case DECO.BRIDGE: pier(g, T, px, py, x, y); break;
    case DECO.EBUTAI: ebutai(g, T, px, py, x, y, M); break;
    case DECO.BED: classFloor(g, T, px, py, x, y); dormBed(g, T, px, py, x, y); break;
    default: {
      // 飾りの無い床（階段のマスなど）：となりの床と同じ床に見せる（2026-12-19。生徒会室の絨毯のまん中に、廊下の床が 1 マス見えていた）
      const d = deco === DECO.NONE ? underDeco(x, y, terrain) : GROUND_OF[terrain] ?? DECO.HALLWAY;
      if (d !== deco && d !== DECO.NONE) paintFloor(g, T, x, y, d, terrain); else hallway(g, T, px, py, x, y);
    }
  }
}

/** 床 1 マス（真上から）。サキュバス学園の区画なら true */
export function drawAcademyFloor(g, map, T, x, y, deco, terrain, info) {
  if (!isAcademy(terrain)) return false;
  if (map) { M = map; INFO = map.district ?? info ?? INFO; }
  paintFloor(g, T, x, y, deco, terrain);
  return true;
}

// ================= プールの水（動く） =================

const WATER_LOOP = 6;
const WATER_W = (Math.PI * 2) / WATER_LOOP;
const WATER_FPS = 8;
const WATER_VAR = 4;
function poolWater(g, T, px, py, x, y, time) {
  g.fillStyle = '#35aecb';
  g.fillRect(px, py, T, T);
  // 底のタイルの目（ゆらいで見える）
  g.strokeStyle = 'rgba(20,90,130,0.25)';
  g.lineWidth = 1;
  for (let k = 0; k < 2; k++) {
    const o = 2 * Math.sin(time * WATER_W + x + k * 2);
    g.beginPath(); g.moveTo(px, py + T * (0.25 + 0.5 * k) + o); g.quadraticCurveTo(px + T / 2, py + T * (0.25 + 0.5 * k) - o, px + T, py + T * (0.25 + 0.5 * k) + o); g.stroke();
    g.beginPath(); g.moveTo(px + T * (0.25 + 0.5 * k) + o, py); g.quadraticCurveTo(px + T * (0.25 + 0.5 * k) - o, py + T / 2, px + T * (0.25 + 0.5 * k) + o, py + T); g.stroke();
  }
  // 光の網（水面の照り返し）
  for (let k = 0; k < 3; k++) {
    const w = 0.5 + 0.5 * Math.sin(time * WATER_W * (1 + (k % 2)) + x * 1.3 + y * 0.7 + k * 2.1);
    g.strokeStyle = `rgba(215,250,255,${(0.14 + 0.2 * w).toFixed(3)})`;
    g.lineWidth = 1.5;
    const yy = py + T * (0.2 + 0.3 * k) + 3 * Math.sin(time * WATER_W + y + k);
    g.beginPath(); g.moveTo(px + 4 + k * 6, yy); g.quadraticCurveTo(px + T * 0.4, yy - 5, px + T * 0.62, yy + 1); g.quadraticCurveTo(px + T * 0.8, yy + 5, px + T - 4, yy); g.stroke();
  }
  const w2 = 0.5 + 0.5 * Math.sin(time * WATER_W + x * 0.7 + y * 1.9);
  g.fillStyle = `rgba(255,200,225,${(0.05 + 0.07 * w2).toFixed(3)})`;   // 夕焼けの照り
  g.beginPath(); g.ellipse(px + T * 0.5, py + T * 0.5, T * 0.34, T * 0.12, 0.3, 0, Math.PI * 2); g.fill();
}
const poolFrames = gpuCache(new Map());
function poolCached(g, T, px, py, x, y, time) {
  if (typeof document === 'undefined') { poolWater(g, T, px, py, x, y, time); return; }
  const v = Math.floor(hash(x, y, 1050) * WATER_VAR);
  const f = Math.floor(time * WATER_FPS) % (WATER_LOOP * WATER_FPS);
  const key = `${T}:${v}:${f}`;
  let c = poolFrames.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = T; c.height = T;
    const gc = c.getContext('2d');
    gc.save();
    gc.beginPath(); gc.rect(0, 0, T, T); gc.clip();
    poolWater(gc, T, 0, 0, v * 3 + 1, v * 5 + 2, f / WATER_FPS);
    gc.restore();
    poolFrames.set(key, c);
  }
  g.drawImage(c, px, py);
}
/** プールの 1 マス：水・ふちの影（水面は、プールサイドより低い）・コースロープ（大きいプール） */
function poolTile(g, T, px, py, x, y, time) {
  poolCached(g, T, px, py, x, y, time);
  const land = (dx, dy) => dAt(x + dx, y + dy) !== DECO.POOLW;
  if (land(0, -1)) {
    g.fillStyle = '#cfeaf2'; g.fillRect(px, py, T, 5);
    const gr = g.createLinearGradient(0, py + 5, 0, py + 18);
    gr.addColorStop(0, 'rgba(10,50,90,0.45)'); gr.addColorStop(1, 'rgba(10,50,90,0)');
    g.fillStyle = gr; g.fillRect(px, py + 5, T, 13);
  }
  g.fillStyle = 'rgba(10,50,90,0.25)';
  if (land(-1, 0)) g.fillRect(px, py, 4, T);
  if (land(1, 0)) g.fillRect(px + T - 4, py, 4, T);
  const P = INFO?.pools?.find((p) => x >= p.x && y >= p.y && x < p.x + p.w && y < p.y + p.h);
  if (P && P.w >= 14 && y > P.y && (y - P.y) % 2 === 0) {
    for (let k = 0; k < 8; k++) { g.fillStyle = (k + x * 8) % 4 < 2 ? '#f4f6fa' : '#f06a8a'; g.fillRect(px + k * (T / 8), py - 2, T / 8 - 1, 4); }
  }
}

// ================= 置き物の上面（箱の上に貼る） =================

function woodTop(g, T, px, py, x, y, rim, top, k) {
  g.fillStyle = rim; g.fillRect(px, py, T, T);
  g.fillStyle = top; g.fillRect(px + 3, py + 3, T - 6, T - 6);
  g.fillStyle = 'rgba(60,30,10,0.16)';
  for (let i = 0; i < 4; i++) g.fillRect(px + 3, py + 8 + i * (T / 4.4) + Math.floor(hash(x, y, k + i) * 5), T - 6, 1);
  g.fillStyle = 'rgba(255,240,210,0.22)'; g.fillRect(px + 3, py + 3, T - 6, 4);
}
/** つながった家具の、外がわの辺にだけ色（ふち） */
function rimEdges(g, T, px, py, x, y, deco, col, w = 4) {
  const e = (dx, dy) => dAt(x + dx, y + dy) !== deco;
  g.fillStyle = col;
  if (e(0, -1)) g.fillRect(px, py, T, w);
  if (e(0, 1)) g.fillRect(px, py + T - w, T, w);
  if (e(-1, 0)) g.fillRect(px, py, w, T);
  if (e(1, 0)) g.fillRect(px + T - w, py, w, T);
}
const paper = (g, x0, y0, w, h, line = 'rgba(120,130,160,0.5)') => { g.fillStyle = '#f6f2ea'; g.fillRect(x0, y0, w, h); g.fillStyle = line; for (let i = 1; i < 4; i++) g.fillRect(x0 + 2, y0 + (h * i) / 4, w - 4, 1); };

function sdeskCap(g, T, px, py, x, y) {
  woodTop(g, T, px, py, x, y, '#6e4e2e', '#c9a36c', 1060);
  g.fillStyle = 'rgba(80,50,20,0.35)'; g.fillRect(px + T * 0.2, py + 7, T * 0.6, 3);   // 鉛筆の溝
  const v = hash(x, y, 1065);
  if (v < 0.4) { paper(g, px + T * 0.18, py + T * 0.28, T * 0.42, T * 0.5); g.fillStyle = '#ff8fb8'; g.fillRect(px + T * 0.18, py + T * 0.28, T * 0.42, 4); g.fillStyle = '#e8c040'; g.fillRect(px + T * 0.68, py + T * 0.3, 4, T * 0.4); }
  else if (v < 0.55) { g.fillStyle = '#ffb4cf'; g.fillRect(px + T * 0.26, py + T * 0.36, T * 0.48, T * 0.32); g.fillStyle = '#ffd0e0'; g.beginPath(); g.moveTo(px + T * 0.26, py + T * 0.36); g.lineTo(px + T * 0.5, py + T * 0.54); g.lineTo(px + T * 0.74, py + T * 0.36); g.closePath(); g.fill(); heart(g, px + T * 0.5, py + T * 0.54, T * 0.07, '#e0457a'); }   // 手紙
  else if (v < 0.78) { g.fillStyle = ['#5a78b8', '#b85a78', '#5a9a78'][Math.floor(hash(x, y, 1066) * 3)]; g.fillRect(px + T * 0.22, py + T * 0.3, T * 0.4, T * 0.5); g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(px + T * 0.27, py + T * 0.38, T * 0.3, 5); }
}

function cafeCap(g, T, px, py, x, y) {
  const cx = px + T / 2, cy = py + T / 2, r = T * 0.48;
  g.save();
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
  g.fillStyle = '#ffe6ee'; g.fillRect(px, py, T, T);
  g.fillStyle = 'rgba(255,130,170,0.4)';
  for (let k = 0; k < 4; k++) { g.fillRect(px + k * (T / 4), py, T / 8, T); g.fillRect(px, py + k * (T / 4), T, T / 8); }
  g.restore();
  g.strokeStyle = '#ffffff'; g.lineWidth = 3;
  g.beginPath(); g.arc(cx, cy, r - 1.5, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx - T * 0.12, cy + T * 0.04, T * 0.12, 0, Math.PI * 2); g.fill();   // カップ
  g.fillStyle = '#b8744a'; g.beginPath(); g.arc(cx - T * 0.12, cy + T * 0.04, T * 0.08, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff6e0'; g.beginPath(); g.arc(cx + T * 0.16, cy - T * 0.08, T * 0.1, 0, Math.PI * 2); g.fill();     // 小皿のケーキ
  heart(g, cx + T * 0.16, cy - T * 0.08, T * 0.06, '#ff6f9f');
}

/** 机の種類（部屋の種類と区画から） */
function tableKind(x, y, terrain) {
  const z = zoneKind(x, y);
  if (terrain === 'clinicLab') return z === 'lab' ? 'lab' : z === 'ward' ? 'office' : 'teacher';
  if (terrain === 'canteen') return z === 'kitchen' ? 'kitchen' : z === 'homeEc' ? 'teacher' : 'dining';
  if (terrain === 'bookMusic') return 'reading';
  if (terrain === 'councilRoom') return z === 'staff' ? 'teacher' : 'tea';
  return 'teacher';
}
function tableCap(g, T, px, py, x, y, terrain) {
  const kind = tableKind(x, y, terrain);
  const v = hash(x, y, 1070);
  if (kind === 'lab') {
    g.fillStyle = '#2a2c34'; g.fillRect(px, py, T, T);
    rimEdges(g, T, px, py, x, y, DECO.TDESK, '#d8dce4', 3);
    if (v < 0.45) {   // フラスコ（桃色の薬）
      g.fillStyle = 'rgba(220,240,255,0.55)'; g.beginPath(); g.arc(px + T * 0.4, py + T * 0.55, T * 0.16, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ff7fb0'; g.beginPath(); g.arc(px + T * 0.4, py + T * 0.57, T * 0.11, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(220,240,255,0.7)'; g.fillRect(px + T * 0.36, py + T * 0.3, T * 0.08, T * 0.14);
    } else if (v < 0.7) {   // 流し
      g.fillStyle = '#9aa0ae'; g.fillRect(px + T * 0.22, py + T * 0.28, T * 0.56, T * 0.46);
      g.fillStyle = '#6a7080'; g.fillRect(px + T * 0.27, py + T * 0.34, T * 0.46, T * 0.34);
      g.fillStyle = '#c8ccd8'; g.fillRect(px + T * 0.47, py + T * 0.18, T * 0.06, T * 0.2);
    } else {   // 試験管立て
      g.fillStyle = '#8a6a44'; g.fillRect(px + T * 0.2, py + T * 0.42, T * 0.6, T * 0.16);
      for (let i = 0; i < 4; i++) { g.fillStyle = ['#ff7fb0', '#b08fff', '#7fd0ff', '#ffd070'][i]; g.beginPath(); g.arc(px + T * (0.28 + 0.15 * i), py + T * 0.5, T * 0.045, 0, Math.PI * 2); g.fill(); }
    }
    return;
  }
  if (kind === 'dining') {
    g.fillStyle = '#d6c4a0'; g.fillRect(px, py, T, T);
    rimEdges(g, T, px, py, x, y, DECO.TDESK, '#a89068', 3);
    if (v < 0.5) {   // お盆と皿
      g.fillStyle = '#e08a4a'; g.fillRect(px + T * 0.16, py + T * 0.24, T * 0.68, T * 0.52);
      g.fillStyle = '#fff8f0'; g.beginPath(); g.arc(px + T * 0.4, py + T * 0.5, T * 0.16, 0, Math.PI * 2); g.fill();
      g.fillStyle = ['#e8b060', '#c86a5a', '#8ab860'][Math.floor(hash(x, y, 1071) * 3)]; g.beginPath(); g.arc(px + T * 0.4, py + T * 0.5, T * 0.1, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff'; g.fillRect(px + T * 0.62, py + T * 0.34, T * 0.14, T * 0.14);
      g.fillStyle = '#ffb0cc'; g.fillRect(px + T * 0.64, py + T * 0.36, T * 0.1, T * 0.1);
    }
    return;
  }
  if (kind === 'kitchen') {
    g.fillStyle = '#b4b8c4'; g.fillRect(px, py, T, T);
    g.fillStyle = 'rgba(255,255,255,0.18)'; for (let i = 0; i < 6; i++) g.fillRect(px, py + 4 + i * (T / 6), T, 1);
    rimEdges(g, T, px, py, x, y, DECO.TDESK, '#8a8e9c', 3);
    if (v < 0.4) { g.fillStyle = '#c89a62'; g.fillRect(px + T * 0.18, py + T * 0.28, T * 0.6, T * 0.44); g.fillStyle = '#ff8fb0'; g.beginPath(); g.arc(px + T * 0.42, py + T * 0.5, T * 0.09, 0, Math.PI * 2); g.fill(); g.fillStyle = '#d8dce6'; g.fillRect(px + T * 0.58, py + T * 0.34, 3, T * 0.3); }   // まな板
    else if (v < 0.7) { g.fillStyle = '#4a4e5a'; g.beginPath(); g.arc(px + T * 0.5, py + T * 0.5, T * 0.26, 0, Math.PI * 2); g.fill(); g.fillStyle = '#e8a0b8'; g.beginPath(); g.arc(px + T * 0.5, py + T * 0.5, T * 0.2, 0, Math.PI * 2); g.fill(); }   // 鍋
    return;
  }
  if (kind === 'reading') {
    g.fillStyle = '#5a3a26'; g.fillRect(px, py, T, T);
    g.fillStyle = 'rgba(255,220,180,0.08)'; g.fillRect(px, py + 4, T, 5);
    rimEdges(g, T, px, py, x, y, DECO.TDESK, '#3a2418', 3);
    if (v < 0.55) {   // ひらいた本
      g.fillStyle = '#f4eee0'; g.fillRect(px + T * 0.2, py + T * 0.32, T * 0.6, T * 0.4);
      g.fillStyle = 'rgba(90,70,50,0.5)'; g.fillRect(px + T * 0.495, py + T * 0.32, 2, T * 0.4);
      for (let i = 0; i < 3; i++) { g.fillRect(px + T * 0.24, py + T * (0.4 + 0.08 * i), T * 0.22, 1); g.fillRect(px + T * 0.54, py + T * (0.4 + 0.08 * i), T * 0.22, 1); }
    } else if (v < 0.8) {   // 緑の笠の灯り
      const gr = g.createRadialGradient(px + T / 2, py + T / 2, 2, px + T / 2, py + T / 2, T * 0.46);
      gr.addColorStop(0, 'rgba(255,230,160,0.4)'); gr.addColorStop(1, 'rgba(255,230,160,0)');
      g.fillStyle = gr; g.fillRect(px, py, T, T);
      g.fillStyle = '#2e7a52'; g.beginPath(); g.ellipse(px + T / 2, py + T * 0.42, T * 0.2, T * 0.1, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#c8a040'; g.fillRect(px + T / 2 - 2, py + T * 0.46, 4, T * 0.14);
    }
    return;
  }
  if (kind === 'tea') {
    g.fillStyle = '#3a1c18'; g.fillRect(px, py, T, T);
    rimEdges(g, T, px, py, x, y, DECO.TDESK, '#d8b04a', 3);
    if (v < 0.6) {
      g.fillStyle = '#fff8f4'; g.beginPath(); g.arc(px + T * 0.36, py + T * 0.5, T * 0.13, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#c87a4a'; g.beginPath(); g.arc(px + T * 0.36, py + T * 0.5, T * 0.085, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 3; i++) { g.fillStyle = ['#ff9fc0', '#c8a0ff', '#ffe08a'][i]; g.beginPath(); g.arc(px + T * (0.6 + 0.07 * i), py + T * (0.42 + 0.08 * (i % 2)), T * 0.045, 0, Math.PI * 2); g.fill(); }
    }
    return;
  }
  // 教卓・事務の机
  woodTop(g, T, px, py, x, y, '#5a3820', kind === 'office' ? '#b89468' : '#9a6a40', 1075);
  if (v < 0.5) { paper(g, px + T * 0.16, py + T * 0.26, T * 0.36, T * 0.46); paper(g, px + T * 0.24, py + T * 0.32, T * 0.36, T * 0.46, 'rgba(255,120,160,0.5)'); }
  else if (v < 0.8) { g.fillStyle = '#3a5a8a'; g.fillRect(px + T * 0.2, py + T * 0.3, T * 0.36, T * 0.44); g.fillStyle = '#b84a6a'; g.fillRect(px + T * 0.24, py + T * 0.26, T * 0.36, T * 0.44); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(px + T * 0.29, py + T * 0.34, T * 0.26, 4); }
  if (hash(x, y, 1076) < 0.3) heart(g, px + T * 0.76, py + T * 0.34, T * 0.07, '#e84a6a');
}

function bedCap(g, T, px, py, x, y) {
  g.fillStyle = '#e8e4ee'; g.fillRect(px, py, T, T);
  g.fillStyle = '#b8b4c4'; g.fillRect(px, py, T, 5);   // 頭の柵
  g.fillStyle = '#ffffff'; g.fillRect(px + T * 0.2, py + 9, T * 0.6, T * 0.22);
  g.fillStyle = 'rgba(0,0,0,0.07)'; g.fillRect(px + T * 0.2, py + 9 + T * 0.18, T * 0.6, 3);
  g.fillStyle = hash(x, y, 1080) < 0.6 ? '#f4a8c2' : '#a8d8d0'; g.fillRect(px + 2, py + T * 0.44, T - 4, T * 0.56 - 2);
  g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(px + 2, py + T * 0.44, T - 4, 5);
  g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(px + T * 0.3, py + T * 0.5, 2, T * 0.46); g.fillRect(px + T * 0.66, py + T * 0.5, 2, T * 0.46);
}

function vaultCap(g, T, px, py) {
  g.fillStyle = '#b08a4e'; g.fillRect(px, py, T, T);
  g.fillStyle = '#ece4d0'; g.fillRect(px + 5, py + 4, T - 10, T - 8);
  g.fillStyle = 'rgba(120,100,70,0.35)'; g.fillRect(px + 5, py + T / 2 - 1, T - 10, 2);
  g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(px + 5, py + 4, T - 10, 4);
}

/** グランドピアノのかたまり（2×2。1 マスだけでも描ける）の中での、このマスの位置 */
function pianoBlock(x, y) {
  const ox = dAt(x - 1, y) === DECO.GPIANO ? 1 : 0;
  const oy = dAt(x, y - 1) === DECO.GPIANO ? 1 : 0;
  return { ox, oy, bw: ox || dAt(x + 1, y) === DECO.GPIANO ? 2 : 1, bh: oy || dAt(x, y + 1) === DECO.GPIANO ? 2 : 1 };
}
function pianoCap(g, T, px, py, x, y) {
  const b = pianoBlock(x, y);
  const X = px - b.ox * T, Y = py - b.oy * T, W = b.bw * T, H = b.bh * T;
  g.save();
  g.beginPath(); g.rect(px, py, T, T); g.clip();
  // 胴（鍵盤は南。右の奥がくびれる）
  g.fillStyle = '#15131b';
  g.beginPath();
  g.moveTo(X + W * 0.04, Y + H * 0.96);
  g.lineTo(X + W * 0.04, Y + H * 0.3);
  g.quadraticCurveTo(X + W * 0.04, Y + H * 0.03, X + W * 0.36, Y + H * 0.03);
  g.quadraticCurveTo(X + W * 0.66, Y + H * 0.03, X + W * 0.7, Y + H * 0.32);
  g.quadraticCurveTo(X + W * 0.74, Y + H * 0.5, X + W * 0.96, Y + H * 0.56);
  g.lineTo(X + W * 0.96, Y + H * 0.96);
  g.closePath(); g.fill();
  // 屋根のつや
  g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(X + W * 0.12, Y + H * 0.62); g.lineTo(X + W * 0.12, Y + H * 0.32); g.quadraticCurveTo(X + W * 0.12, Y + H * 0.12, X + W * 0.36, Y + H * 0.11); g.stroke();
  if (b.bh > 1) {
    g.strokeStyle = 'rgba(255,255,255,0.07)';
    g.beginPath(); g.moveTo(X + W * 0.2, Y + H * 0.56); g.quadraticCurveTo(X + W * 0.5, Y + H * 0.5, X + W * 0.86, Y + H * 0.6); g.stroke();
    // 譜面台と楽譜
    g.fillStyle = '#2a2632'; g.fillRect(X + W * 0.3, Y + H * 0.61, W * 0.4, H * 0.09);
    g.fillStyle = '#f4efe2'; g.fillRect(X + W * 0.34, Y + H * 0.62, W * 0.14, H * 0.07); g.fillRect(X + W * 0.52, Y + H * 0.62, W * 0.14, H * 0.07);
    g.fillStyle = 'rgba(60,50,70,0.55)';
    for (let k = 0; k < 3; k++) { g.fillRect(X + W * 0.355, Y + H * (0.632 + k * 0.018), W * 0.11, 1); g.fillRect(X + W * 0.535, Y + H * (0.632 + k * 0.018), W * 0.11, 1); }
  }
  // 金の帯と鍵盤
  g.fillStyle = '#c8a040'; g.fillRect(X + W * 0.04, Y + H * 0.72, W * 0.92, 2);
  g.fillStyle = '#f4f2ec'; g.fillRect(X + W * 0.08, Y + H * 0.8, W * 0.84, H * 0.12);
  const nk = 11 * b.bw;
  g.fillStyle = '#15131b';
  for (let k = 0; k < nk - 1; k++) if (k % 7 !== 2 && k % 7 !== 6) g.fillRect(X + W * 0.08 + (k + 0.7) * (W * 0.84) / nk, Y + H * 0.8, Math.max(2, W * 0.04 / b.bw), H * 0.07);
  g.restore();
}

function counterCap(g, T, px, py, x, y) {
  g.fillStyle = '#eadfc8'; g.fillRect(px, py, T, T);
  rimEdges(g, T, px, py, x, y, DECO.KCOUNTER, '#8a5a38', 4);
  const v = hash(x, y, 1090);
  if (v < 0.3) {   // パンのかご
    g.fillStyle = '#b8864a'; g.beginPath(); g.ellipse(px + T / 2, py + T / 2, T * 0.3, T * 0.22, 0, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 3; i++) { g.fillStyle = i % 2 ? '#e8b060' : '#d89848'; g.beginPath(); g.ellipse(px + T * (0.36 + 0.14 * i), py + T * (0.46 + 0.06 * (i % 2)), T * 0.1, T * 0.07, 0.4, 0, Math.PI * 2); g.fill(); }
  } else if (v < 0.55) {   // 牛乳びん
    for (let i = 0; i < 3; i++) { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(px + T * (0.3 + 0.2 * i), py + T * 0.5, T * 0.08, 0, Math.PI * 2); g.fill(); g.fillStyle = i === 1 ? '#ff8fb8' : '#8fc8ff'; g.beginPath(); g.arc(px + T * (0.3 + 0.2 * i), py + T * 0.5, T * 0.045, 0, Math.PI * 2); g.fill(); }
  } else if (v < 0.72) {   // 飴のびん
    g.fillStyle = 'rgba(230,245,255,0.7)'; g.beginPath(); g.arc(px + T / 2, py + T / 2, T * 0.2, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 5; i++) { g.fillStyle = ['#ff7fa8', '#ffd060', '#a08fff', '#7fd8b0', '#ff9f70'][i]; g.beginPath(); g.arc(px + T * (0.42 + 0.16 * hash(x, y, 1091 + i)), py + T * (0.42 + 0.16 * hash(x, y, 1096 + i)), T * 0.04, 0, Math.PI * 2); g.fill(); }
  } else if (v < 0.82) { g.fillStyle = '#5a5e6c'; g.fillRect(px + T * 0.24, py + T * 0.3, T * 0.52, T * 0.4); g.fillStyle = '#b8f0c8'; g.fillRect(px + T * 0.3, py + T * 0.34, T * 0.4, T * 0.1); }   // レジ
}

function flowerCap(g, T, px, py, x, y) {
  g.fillStyle = '#8a5648'; g.fillRect(px, py, T, T);
  g.fillStyle = '#3a281e'; g.fillRect(px + 5, py + 5, T - 10, T - 10);
  for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#3e7a3a' : '#4e8a42'; g.beginPath(); g.ellipse(px + 8 + hash(x, y, 1100 + i) * (T - 16), py + 8 + hash(x, y, 1110 + i) * (T - 16), T * 0.11, T * 0.07, hash(x, y, 1120 + i) * 3, 0, Math.PI * 2); g.fill(); }
  const cols = ['#ff8fb8', '#ffffff', '#ffd86a', '#ff6f9f', '#e0a8ff'];
  for (let i = 0; i < 6; i++) {
    const fx = px + 10 + hash(x, y, 1130 + i) * (T - 20), fy = py + 10 + hash(x, y, 1140 + i) * (T - 20);
    g.fillStyle = cols[Math.floor(hash(x, y, 1150 + i) * cols.length)];
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; g.beginPath(); g.arc(fx + Math.cos(a) * 3.2, fy + Math.sin(a) * 3.2, 2.6, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#ffe9a0'; g.beginPath(); g.arc(fx, fy, 1.8, 0, Math.PI * 2); g.fill();
  }
}

const benchVertical = (x, y) => dAt(x, y - 1) === DECO.BENCH || dAt(x, y + 1) === DECO.BENCH;
function benchCap(g, T, px, py, x, y) {
  const vert = benchVertical(x, y);
  g.fillStyle = '#5a3c24'; g.fillRect(px, py, T, T);
  for (let i = 0; i < 3; i++) {
    g.fillStyle = i === 1 ? '#b0845a' : '#a87c52';
    if (vert) g.fillRect(px + 2 + i * (T / 3), py, T / 3 - 4, T); else g.fillRect(px, py + 2 + i * (T / 3), T, T / 3 - 4);
    g.fillStyle = 'rgba(255,235,200,0.2)';
    if (vert) g.fillRect(px + 2 + i * (T / 3), py, 2, T); else g.fillRect(px, py + 2 + i * (T / 3), T, 2);
  }
}

function presCap(g, T, px, py, x, y) {
  g.fillStyle = '#4a1a18'; g.fillRect(px, py, T, T);
  g.fillStyle = 'rgba(255,200,160,0.06)'; g.fillRect(px, py + 5, T, 6);
  rimEdges(g, T, px, py, x, y, DECO.PRESDESK, '#d8b04a', 3);
  const mid = dAt(x - 1, y) === DECO.PRESDESK && dAt(x + 1, y) === DECO.PRESDESK && dAt(x - 2, y) === DECO.PRESDESK && dAt(x + 2, y) === DECO.PRESDESK;
  if (mid) {   // 名札と、ハートの文鎮
    g.fillStyle = '#d8b04a'; g.fillRect(px + T * 0.2, py + T * 0.62, T * 0.6, T * 0.18);
    g.fillStyle = '#2a1010'; g.fillRect(px + T * 0.23, py + T * 0.65, T * 0.54, T * 0.12);
    glyph(g, '会長', px + T / 2, py + T * 0.715, T * 0.11, '#f0d070');
    heart(g, px + T / 2, py + T * 0.34, T * 0.11, '#ff5f95');
    heart(g, px + T * 0.47, py + T * 0.31, T * 0.035, 'rgba(255,255,255,0.7)');
  } else if (hash(x, y, 1160) < 0.6) { paper(g, px + T * 0.2, py + T * 0.26, T * 0.4, T * 0.5); paper(g, px + T * 0.28, py + T * 0.32, T * 0.4, T * 0.5, 'rgba(255,120,160,0.5)'); g.fillStyle = '#c8323a'; g.beginPath(); g.arc(px + T * 0.6, py + T * 0.72, T * 0.05, 0, Math.PI * 2); g.fill(); }   // 書類と判子
  else { g.fillStyle = '#fff8f4'; g.beginPath(); g.arc(px + T / 2, py + T / 2, T * 0.14, 0, Math.PI * 2); g.fill(); g.fillStyle = '#c87a4a'; g.beginPath(); g.arc(px + T / 2, py + T / 2, T * 0.09, 0, Math.PI * 2); g.fill(); }
}

/** 棚の種類（ロッカー・薬品棚・商品棚） */
function lockerKind(x, y, terrain) {
  if (terrain === 'clinicLab') return 'medicine';
  if (terrain === 'canteen') return 'goods';
  return 'locker';
}
function lockerCap(g, T, px, py, x, y, terrain) {
  const kind = lockerKind(x, y, terrain);
  g.fillStyle = kind === 'medicine' ? '#d4d8e0' : kind === 'goods' ? '#7a5234' : '#6c7890';
  g.fillRect(px, py, T, T);
  g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(px, py, T, 4);
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(px, py + T - 5, T, 5);
}
function bookCap(g, T, px, py) {
  g.fillStyle = '#4a2e1e'; g.fillRect(px, py, T, T);
  g.fillStyle = 'rgba(255,220,180,0.1)'; g.fillRect(px, py, T, 4);
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(px, py + T - 6, T, 6);
}

const CAPS = {
  [DECO.SDESK]: sdeskCap, [DECO.CAFETBL]: cafeCap, [DECO.TDESK]: tableCap, [DECO.SICKBED]: bedCap, [DECO.VAULT]: vaultCap, [DECO.GPIANO]: pianoCap,
  [DECO.KCOUNTER]: counterCap, [DECO.FLOWERBED]: flowerCap, [DECO.BENCH]: benchCap, [DECO.PRESDESK]: presCap, [DECO.LOCKER]: lockerCap, [DECO.BOOKCASE]: bookCap
};
/** 置き物の上面（箱の上に貼る絵）。描いたら true */
export function drawAcademyCap(g, T, x, y, deco, terrain) {
  const fn = CAPS[deco];
  if (!fn) return false;
  fn(g, T, x * T, y * T, x, y, terrain);
  return true;
}

// ================= 置き物の手前の面（T×T に描いて、箱の高さに縮めて貼る。塗らない所は透ける） =================

const legs = (g, T, px, py, top, col = '#9a9cac', w = 5, inset = 2) => { g.fillStyle = col; g.fillRect(px + inset, py + top, w, T - top); g.fillRect(px + T - inset - w, py + top, w, T - top); };

function sdeskFace(g, T, px, py) {
  g.fillStyle = '#a8824e'; g.fillRect(px, py, T, T * 0.2);
  g.fillStyle = 'rgba(255,240,210,0.3)'; g.fillRect(px, py, T, 3);
  g.fillStyle = '#7a5a34'; g.fillRect(px, py + T * 0.2, T, T * 0.06);
  g.fillStyle = '#4c3a28'; g.fillRect(px + T * 0.12, py + T * 0.26, T * 0.76, T * 0.2);   // 物入れ
  legs(g, T, px, py, T * 0.2);
}
function cafeFace(g, T, px, py) {
  g.fillStyle = '#ffd6e4'; g.fillRect(px + 2, py, T - 4, T * 0.46);
  g.fillStyle = 'rgba(255,130,170,0.4)'; for (let k = 0; k < 4; k++) g.fillRect(px + 2 + k * ((T - 4) / 4), py, (T - 4) / 8, T * 0.46);
  g.fillStyle = '#ffffff'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(px + 2 + (k + 0.5) * ((T - 4) / 6), py + T * 0.46, (T - 4) / 12, 0, Math.PI); g.fill(); }
  g.fillStyle = '#8a8c98'; g.fillRect(px + T * 0.44, py + T * 0.46, T * 0.12, T * 0.46);
  g.fillRect(px + T * 0.26, py + T * 0.9, T * 0.48, T * 0.1);
}
function tableFace(g, T, px, py, x, y, terrain) {
  const kind = tableKind(x, y, terrain);
  if (kind === 'dining') {   // 幕板と脚
    g.fillStyle = '#b8a078'; g.fillRect(px, py, T, T * 0.2);
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(px, py, T, 3);
    legs(g, T, px, py, T * 0.2, '#8a8c98', 6, 3);
    return;
  }
  if (kind === 'lab' || kind === 'kitchen') {
    g.fillStyle = kind === 'lab' ? '#d8dce4' : '#aeb2be'; g.fillRect(px, py, T, T);
    g.fillStyle = kind === 'lab' ? '#2a2c34' : '#8a8e9c'; g.fillRect(px, py, T, T * 0.12);
    g.fillStyle = 'rgba(40,50,70,0.3)'; g.fillRect(px + T / 2 - 1, py + T * 0.16, 2, T * 0.8); g.fillRect(px, py + T * 0.16, 2, T * 0.8);
    g.fillStyle = '#7a8090'; g.fillRect(px + T * 0.38, py + T * 0.3, T * 0.06, T * 0.2); g.fillRect(px + T * 0.56, py + T * 0.3, T * 0.06, T * 0.2);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(px, py + T * 0.9, T, T * 0.1);
    return;
  }
  const base = kind === 'tea' ? '#34181a' : kind === 'reading' ? '#4a2e1e' : kind === 'office' ? '#8a6a48' : '#6e4526';
  g.fillStyle = base; g.fillRect(px, py, T, T);
  g.fillStyle = 'rgba(255,230,200,0.22)'; g.fillRect(px, py, T, 4);
  g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(px + 5, py + T * 0.2, T - 10, T * 0.62);
  g.fillStyle = base; g.fillRect(px + 8, py + T * 0.26, T - 16, T * 0.5);
  if (kind === 'tea') { g.fillStyle = '#d8b04a'; g.fillRect(px, py + T * 0.1, T, 3); }
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(px, py + T * 0.9, T, T * 0.1);
}
function bedFace(g, T, px, py, x, y) {
  g.fillStyle = hash(x, y, 1080) < 0.6 ? '#f4a8c2' : '#a8d8d0'; g.fillRect(px, py, T, T * 0.5);
  g.fillStyle = 'rgba(0,0,0,0.1)'; g.fillRect(px, py + T * 0.42, T, T * 0.08);
  g.fillStyle = '#e4e0ea'; g.fillRect(px, py + T * 0.5, T, T * 0.18);
  g.fillStyle = '#b8b4c4'; for (let k = 0; k < 5; k++) g.fillRect(px + 3 + k * ((T - 10) / 4), py + T * 0.5, 4, T * 0.5);
  g.fillRect(px, py + T * 0.66, T, 4);
}
function vaultFace(g, T, px, py) {
  g.fillStyle = '#ece4d0';
  g.beginPath(); g.moveTo(px + T * 0.16, py); g.lineTo(px + T * 0.84, py); g.lineTo(px + T * 0.86, py + T * 0.14); g.lineTo(px + T * 0.14, py + T * 0.14); g.closePath(); g.fill();
  for (let i = 0; i < 4; i++) {
    const y0 = T * (0.14 + 0.215 * i), y1 = T * (0.14 + 0.215 * (i + 1));
    const m0 = T * (0.14 - 0.045 * i), m1 = T * (0.14 - 0.045 * (i + 1));
    g.fillStyle = i % 2 ? '#bc8e4e' : '#caa05c';
    g.beginPath(); g.moveTo(px + m0, py + y0); g.lineTo(px + T - m0, py + y0); g.lineTo(px + T - Math.max(0, m1), py + y1); g.lineTo(px + Math.max(0, m1), py + y1); g.closePath(); g.fill();
    g.fillStyle = 'rgba(60,36,12,0.5)'; g.fillRect(px + m0, py + y0, T - m0 * 2, 2);
    g.fillStyle = '#fff6e4'; g.fillRect(px + T / 2 - 4, py + y0 + (y1 - y0) * 0.3, 8, (y1 - y0) * 0.45);
  }
}
function pianoFace(g, T, px, py, x, y) {
  if (dAt(x, y + 1) === DECO.GPIANO) return;   // 奥の列：手前の列にかくれる
  const b = pianoBlock(x, y);
  const X = px - b.ox * T, W = b.bw * T;
  g.save();
  g.beginPath(); g.rect(px, py, T, T); g.clip();
  g.fillStyle = '#15131b'; g.fillRect(X + W * 0.03, py, W * 0.94, T * 0.34);
  // 手前の面は、黒い胴と金の帯だけ（鍵盤は、上面の手前のふちに描いてある。ここにも描くと、鍵盤が 2 段に見えた）
  g.fillStyle = '#c8a040'; g.fillRect(X + W * 0.03, py + T * 0.05, W * 0.94, 2);
  g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(X + W * 0.03, py + T * 0.18, W * 0.94, 3);
  // 脚（両はし）と、ペダル（まん中）
  const lw = T * 0.09;
  g.fillStyle = '#15131b'; g.fillRect(X + W * 0.05, py + T * 0.34, lw, T * 0.66); g.fillRect(X + W * 0.95 - lw, py + T * 0.34, lw, T * 0.66);
  g.fillStyle = '#c8a040'; g.fillRect(X + W * 0.5 - T * 0.03, py + T * 0.34, T * 0.06, T * 0.56); g.fillRect(X + W * 0.5 - T * 0.1, py + T * 0.9, T * 0.2, T * 0.06);
  g.restore();
}
function counterFace(g, T, px, py, x, y) {
  g.fillStyle = '#8a5a38'; g.fillRect(px, py, T, T);
  g.fillStyle = '#eadfc8'; g.fillRect(px, py, T, T * 0.08);
  for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#ffffff' : '#ff9fc0'; g.fillRect(px + k * (T / 4), py + T * 0.08, T / 4, T * 0.26); }
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(px, py + T * 0.34, T, 3);
  g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(px + 5, py + T * 0.44, T - 10, T * 0.42);
  g.fillStyle = '#7a4c2e'; g.fillRect(px + 8, py + T * 0.48, T - 16, T * 0.34);
  if (hash(x, y, 1170) < 0.5) { g.fillStyle = '#fff8e8'; g.fillRect(px + T * 0.3, py + T * 0.52, T * 0.4, T * 0.2); heart(g, px + T / 2, py + T * 0.62, T * 0.06, '#ff6f9f'); }
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(px, py + T * 0.92, T, T * 0.08);
}
function flowerFace(g, T, px, py, x, y) {
  g.fillStyle = '#5a3a30'; g.fillRect(px, py, T, T);
  for (let r = 0; r < 2; r++) for (let c = -1; c < 4; c++) {
    const bx = px + c * (T / 3) + (r % 2) * (T / 6);
    const x0 = Math.max(px, bx + 1), x1 = Math.min(px + T, bx + T / 3 - 1);
    if (x1 <= x0) continue;
    g.fillStyle = hash(x * 4 + c, y * 2 + r, 1180) < 0.5 ? '#9a5e4c' : '#8a5444';
    g.fillRect(x0, py + r * (T / 2) + 2, x1 - x0, T / 2 - 4);
  }
}
function benchFace(g, T, px, py, x, y) {
  g.fillStyle = '#8a6238'; g.fillRect(px, py, T, T * 0.32);
  g.fillStyle = 'rgba(255,235,200,0.25)'; g.fillRect(px, py, T, 4);
  const endW = dAt(x - 1, y) !== DECO.BENCH, endE = dAt(x + 1, y) !== DECO.BENCH;
  g.fillStyle = '#5a3c24';
  if (endW || benchVertical(x, y)) g.fillRect(px + 3, py + T * 0.32, 6, T * 0.68);
  if (endE || benchVertical(x, y)) g.fillRect(px + T - 9, py + T * 0.32, 6, T * 0.68);
}
function presFace(g, T, px, py, x, y) {
  g.fillStyle = '#3e1614'; g.fillRect(px, py, T, T);
  g.fillStyle = '#d8b04a'; g.fillRect(px, py, T, 4); g.fillRect(px, py + T * 0.86, T, 3);
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(px + 5, py + T * 0.16, T - 10, T * 0.6);
  g.fillStyle = '#4c1c1a'; g.fillRect(px + 8, py + T * 0.21, T - 16, T * 0.5);
  const mid = dAt(x - 1, y) === DECO.PRESDESK && dAt(x + 1, y) === DECO.PRESDESK && dAt(x - 2, y) === DECO.PRESDESK && dAt(x + 2, y) === DECO.PRESDESK;
  if (mid) { heart(g, px + T / 2, py + T * 0.45, T * 0.2, '#d8b04a'); heart(g, px + T / 2, py + T * 0.45, T * 0.13, '#ff5f95'); }
  else { g.fillStyle = 'rgba(216,176,74,0.5)'; g.fillRect(px + 12, py + T * 0.26, T - 24, 2); g.fillRect(px + 12, py + T * 0.64, T - 24, 2); }
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(px, py + T * 0.92, T, T * 0.08);
}
function lockerFace(g, T, px, py, x, y, terrain) {
  const kind = lockerKind(x, y, terrain);
  if (kind === 'medicine') {   // 白い薬品棚：上はガラス戸（びん）・下は引き戸
    g.fillStyle = '#e2e5ec'; g.fillRect(px, py, T, T);
    g.fillStyle = '#2c3a4a'; g.fillRect(px + 4, py + 5, T - 8, T * 0.56);
    for (let r = 0; r < 2; r++) {
      g.fillStyle = '#c8ccd6'; g.fillRect(px + 4, py + 5 + (r + 1) * (T * 0.28) - 3, T - 8, 3);
      for (let k = 0; k < 5; k++) {
        const bh = T * (0.12 + 0.1 * hash(x * 5 + k, y * 2 + r, 1190));
        g.fillStyle = ['#ff8fb8', '#8fc8ff', '#b0e8a0', '#ffd880', '#c8a0ff', '#f4f4f8'][Math.floor(hash(x * 5 + k, y * 2 + r, 1191) * 6)];
        g.fillRect(px + 8 + k * ((T - 16) / 5), py + 5 + (r + 1) * (T * 0.28) - 3 - bh, (T - 16) / 5 - 3, bh);
      }
    }
    g.fillStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); g.moveTo(px + 6, py + T * 0.5); g.lineTo(px + T * 0.4, py + 6); g.lineTo(px + T * 0.52, py + 6); g.lineTo(px + T * 0.18, py + T * 0.58); g.closePath(); g.fill();
    g.fillStyle = '#b8bcc8'; g.fillRect(px + T / 2 - 1, py + T * 0.66, 2, T * 0.3); g.fillRect(px + T * 0.4, py + T * 0.78, 4, 6); g.fillRect(px + T * 0.56, py + T * 0.78, 4, 6);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(px, py + T * 0.95, T, T * 0.05);
    return;
  }
  if (kind === 'goods') {   // 商品棚：パン・お菓子の箱・飲みもの
    g.fillStyle = '#5a3a24'; g.fillRect(px, py, T, T);
    for (let r = 0; r < 3; r++) {
      const sy = py + 4 + r * (T * 0.32);
      g.fillStyle = '#2a1a12'; g.fillRect(px + 3, sy, T - 6, T * 0.26);
      g.fillStyle = '#8a5e3a'; g.fillRect(px, sy + T * 0.26, T, 4);
      for (let k = 0; k < 4; k++) {
        const v = hash(x * 4 + k, y * 3 + r, 1200);
        const bw = (T - 12) / 4 - 2, bx = px + 6 + k * ((T - 12) / 4), bh = T * (0.14 + 0.1 * v);
        if (r === 0) { g.fillStyle = v < 0.5 ? '#e8b060' : '#d89848'; g.beginPath(); g.ellipse(bx + bw / 2, sy + T * 0.26 - bh / 2, bw / 2, bh / 2, 0, 0, Math.PI * 2); g.fill(); }
        else { g.fillStyle = ['#ff8fb8', '#ffd060', '#8fc8ff', '#c8a0ff', '#f0f0f4', '#ff9f70'][Math.floor(v * 6)]; g.fillRect(bx, sy + T * 0.26 - bh, bw, bh); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(bx, sy + T * 0.26 - bh + 3, bw, 3); }
      }
    }
    return;
  }
  // ロッカー：1 マスに 2 枚の扉
  g.fillStyle = '#56627a'; g.fillRect(px, py, T, T);
  for (let k = 0; k < 2; k++) {
    const dx = px + 2 + k * (T / 2);
    g.fillStyle = k ? '#7886a0' : '#7c8aa4'; g.fillRect(dx, py + 3, T / 2 - 4, T - 8);
    g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(dx, py + 3, 2, T - 8);
    g.fillStyle = '#3e4a60'; for (let i = 0; i < 3; i++) g.fillRect(dx + 6, py + 9 + i * 4, T / 2 - 16, 2);
    g.fillStyle = '#d8dce6'; g.fillRect(dx + T / 2 - 12, py + T * 0.5, 4, 8);
    g.fillStyle = '#f4f0e8'; g.fillRect(dx + 6, py + T * 0.32, T / 2 - 18, 5);
    if (hash(x * 2 + k, y, 1210) < 0.22) heart(g, dx + T * 0.14, py + T * 0.68, T * 0.06, '#ff7fa8');
  }
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(px, py + T - 5, T, 5);
}
const SPINES = ['#7a2438', '#2c3e6a', '#2e5a40', '#b8923a', '#c86a8a', '#e8dcc0', '#5a3a6a', '#8a4a2a'];
function bookFace(g, T, px, py, x, y) {
  g.fillStyle = '#34201a'; g.fillRect(px, py, T, T);
  const sh = (T - 6) / 3;
  for (let r = 0; r < 3; r++) {
    const sy = py + 3 + r * sh;
    g.fillStyle = '#1e120e'; g.fillRect(px + 2, sy, T - 4, sh - 4);
    let bx = px + 3;
    let i = 0;
    while (bx < px + T - 6) {
      const v = hash(x * 16 + i, y * 3 + r, 1220);
      const bw = 4 + Math.floor(v * 5);
      const bh = (sh - 6) * (0.68 + 0.3 * hash(x * 16 + i, y * 3 + r, 1221));
      if (v > 0.07) {
        g.fillStyle = SPINES[Math.floor(hash(x * 16 + i, y * 3 + r, 1222) * SPINES.length)];
        g.fillRect(bx, sy + sh - 4 - bh, Math.min(bw, px + T - 3 - bx), bh);
        g.fillStyle = 'rgba(255,230,180,0.45)'; g.fillRect(bx + 1, sy + sh - 4 - bh + 3, Math.max(1, Math.min(bw, px + T - 3 - bx) - 2), 2);
      }
      bx += bw + 1;
      i += 1;
    }
    g.fillStyle = '#5a3a26'; g.fillRect(px, sy + sh - 4, T, 4);
  }
}
const FRONTS = {
  [DECO.SDESK]: sdeskFace, [DECO.CAFETBL]: cafeFace, [DECO.TDESK]: tableFace, [DECO.SICKBED]: bedFace, [DECO.VAULT]: vaultFace, [DECO.GPIANO]: pianoFace,
  [DECO.KCOUNTER]: counterFace, [DECO.FLOWERBED]: flowerFace, [DECO.BENCH]: benchFace, [DECO.PRESDESK]: presFace, [DECO.LOCKER]: lockerFace, [DECO.BOOKCASE]: bookFace
};

// ================= 建物の正面 =================

/** 夕焼けを映す窓（枠つき） */
function sunsetWindow(g, x0, y0, w, h, frame = '#f0e8dc', panes = 2) {
  g.fillStyle = frame; g.fillRect(x0 - 3, y0 - 3, w + 6, h + 6);
  const gr = g.createLinearGradient(0, y0, 0, y0 + h);
  gr.addColorStop(0, '#ffb884'); gr.addColorStop(0.55, '#ff8fa8'); gr.addColorStop(1, '#8a6ab0');
  g.fillStyle = gr; g.fillRect(x0, y0, w, h);
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.beginPath(); g.moveTo(x0 + w * 0.12, y0 + h); g.lineTo(x0 + w * 0.42, y0); g.lineTo(x0 + w * 0.58, y0); g.lineTo(x0 + w * 0.28, y0 + h); g.closePath(); g.fill();
  g.fillStyle = frame;
  for (let k = 1; k < panes; k++) g.fillRect(x0 + (w * k) / panes - 1, y0, 2, h);
  g.fillRect(x0, y0 + h * 0.5 - 1, w, 2);
}
function poster(g, x0, y0, w, h, x, y, k) {
  g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x0 + 2, y0 + 2, w, h);
  g.fillStyle = '#f6f0e4'; g.fillRect(x0, y0, w, h);
  g.fillStyle = ['#ff8fb8', '#8fb8ff', '#ffc86a', '#b89aff'][Math.floor(hash(x, y, k) * 4)]; g.fillRect(x0, y0, w, h * 0.28);
  g.fillStyle = 'rgba(90,80,100,0.5)'; for (let i = 0; i < 3; i++) g.fillRect(x0 + 3, y0 + h * (0.42 + 0.16 * i), w - 6, 1.5);
  heart(g, x0 + w / 2, y0 + h * 0.14, Math.min(w, h) * 0.1, '#ffffff');
  g.fillStyle = '#e84a6a'; g.beginPath(); g.arc(x0 + w / 2, y0 + 2, 2, 0, Math.PI * 2); g.fill();
}
/** 中の壁の土台：上は漆喰（plaster）・下は腰板（wain）。x が 3 の倍数に柱 */
function wallBase(g, T, px, py, x, { plaster, wain, rail, split = 0.64, groove = true }) {
  g.fillStyle = plaster; g.fillRect(px, py, T, T * split);
  g.fillStyle = 'rgba(0,0,0,0.1)'; g.fillRect(px, py, T, 5);
  g.fillStyle = wain; g.fillRect(px, py + T * split, T, T * (1 - split));
  if (groove) { g.fillStyle = 'rgba(0,0,0,0.16)'; for (let k = 0; k < 4; k++) g.fillRect(px + k * (T / 4), py + T * split, 1.5, T * (1 - split)); }
  g.fillStyle = rail; g.fillRect(px, py + T * split - 2, T, 4);
  g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(px, py + T - 5, T, 5);
  if (x % 3 === 0) { g.fillStyle = 'rgba(0,0,0,0.1)'; g.fillRect(px, py, 5, T); }
}
const BASES = {
  classWing: { plaster: '#d6cbb6', wain: '#7a5a3c', rail: '#5a3e28' },
  clinicLab: { plaster: '#dfe3e8', wain: '#c4ccd4', rail: '#8fd0c0', groove: false },
  canteen: { plaster: '#e0d2b0', wain: '#b8763e', rail: '#8a5228' },
  bookMusic: { plaster: '#5a4030', wain: '#3e2a1e', rail: '#2a1a12' },
  councilRoom: { plaster: '#5e1c30', wain: '#3a2218', rail: '#d8b04a', split: 0.66 }
};
/** 建物の中の壁の、窓のあるマス（窓の光。ui/windowLight.js）：FACES の、窓を描く所と同じ決め方。hw：幅の半分・v0・v1：壁の上からの割合 */
const WIN_AT = { classWing: [1300, 0.28, 0.34, 0.14, 0.54], clinicLab: [1310, 0.24, 0.31, 0.14, 0.54], canteen: [1321, 0.24, 0.34, 0.14, 0.54], bookMusic: [1330, 0.22, 0.25, 0.11, 0.59], councilRoom: [1340, 0.2, 0.25, 0.14, 0.58] };
export function academyWindowAt(terrain, x, y) {
  const W = WIN_AT[terrain];
  return W && hash(x, y, W[0]) < W[1] ? { hw: W[2], v0: W[3], v1: W[4] } : null;
}
const FACES = {
  classWing(g, T, px, py, x, y, plain) {
    wallBase(g, T, px, py, x, BASES.classWing);
    if (plain) return;
    const v = hash(x, y, 1300);
    if (v < 0.28) sunsetWindow(g, px + 10, py + 9, T - 20, T * 0.4);
    else if (v < 0.42) poster(g, px + T * 0.26, py + T * 0.14, T * 0.48, T * 0.4, x, y, 1301);
    else if (v < 0.5) { g.fillStyle = '#6a4a30'; g.fillRect(px + 8, py + T * 0.12, T - 16, T * 0.42); g.fillStyle = '#b89a6a'; g.fillRect(px + 11, py + T * 0.15, T - 22, T * 0.36); poster(g, px + 14, py + T * 0.19, T * 0.24, T * 0.26, x, y, 1302); poster(g, px + T * 0.52, py + T * 0.22, T * 0.22, T * 0.22, x, y, 1303); }   // 掲示板
  },
  clinicLab(g, T, px, py, x, y, plain) {
    wallBase(g, T, px, py, x, BASES.clinicLab);
    g.fillStyle = 'rgba(120,140,160,0.18)';
    for (let k = 0; k < 4; k++) g.fillRect(px + k * (T / 4), py + T * 0.64, 1, T * 0.36);
    g.fillRect(px, py + T * 0.82, T, 1);
    if (plain) return;
    const v = hash(x, y, 1310);
    if (v < 0.24) sunsetWindow(g, px + 12, py + 9, T - 24, T * 0.4, '#f4f6f8');
    else if (v < 0.36) {   // 桃色の十字の札
      g.fillStyle = '#ffffff'; g.fillRect(px + T * 0.3, py + T * 0.16, T * 0.4, T * 0.34);
      g.fillStyle = '#ff6f9f'; g.fillRect(px + T * 0.46, py + T * 0.21, T * 0.08, T * 0.24); g.fillRect(px + T * 0.38, py + T * 0.29, T * 0.24, T * 0.08);
    } else if (v < 0.44) {   // 視力の表
      g.fillStyle = '#f6f6f0'; g.fillRect(px + T * 0.32, py + T * 0.1, T * 0.36, T * 0.46);
      g.fillStyle = '#2a2a34'; for (let r = 0; r < 4; r++) for (let c = 0; c <= r; c++) g.fillRect(px + T * 0.5 - (r + 1) * 3 + c * 6, py + T * (0.15 + 0.1 * r), 4 - r * 0.6, 4 - r * 0.6);
    }
  },
  canteen(g, T, px, py, x, y, plain) {
    wallBase(g, T, px, py, x, { ...BASES.canteen, groove: false });
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { g.fillStyle = hash(x * 4 + c, y * 3 + r, 1320) < 0.5 ? 'rgba(255,220,170,0.14)' : 'rgba(60,30,10,0.12)'; g.fillRect(px + c * (T / 4) + 1, py + T * 0.66 + r * (T * 0.1) + 1, T / 4 - 2, T * 0.1 - 2); }
    if (plain) return;
    const v = hash(x, y, 1321);
    if (v < 0.24) sunsetWindow(g, px + 10, py + 9, T - 20, T * 0.4);
    else if (v < 0.4) {   // 品書きの黒板
      g.fillStyle = '#6a4a30'; g.fillRect(px + 8, py + T * 0.12, T - 16, T * 0.42);
      g.fillStyle = '#22362c'; g.fillRect(px + 11, py + T * 0.15, T - 22, T * 0.36);
      g.fillStyle = 'rgba(255,255,255,0.75)'; for (let i = 0; i < 3; i++) g.fillRect(px + 15, py + T * (0.21 + 0.09 * i), T * 0.3 + 8 * hash(x, y, 1322 + i), 2);
      g.fillStyle = 'rgba(255,150,190,0.9)'; for (let i = 0; i < 3; i++) g.fillRect(px + T - 26, py + T * (0.21 + 0.09 * i), 10, 2);
    }
  },
  bookMusic(g, T, px, py, x, y, plain) {
    wallBase(g, T, px, py, x, BASES.bookMusic);
    g.fillStyle = 'rgba(255,220,180,0.05)'; g.fillRect(px + 6, py + 8, T - 12, T * 0.5);
    if (plain) return;
    const v = hash(x, y, 1330);
    if (v < 0.22) {   // 縦長の窓と、ワインのカーテン
      sunsetWindow(g, px + 16, py + 7, T - 32, T * 0.48, '#3a2418', 1);
      g.fillStyle = '#6a1c30'; g.fillRect(px + 10, py + 5, 9, T * 0.54); g.fillRect(px + T - 19, py + 5, 9, T * 0.54);
      g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(px + 14, py + 5, 2, T * 0.54); g.fillRect(px + T - 15, py + 5, 2, T * 0.54);
    } else if (v < 0.38) {   // 金の額（音符）
      g.fillStyle = '#c8a040'; g.fillRect(px + T * 0.26, py + T * 0.14, T * 0.48, T * 0.36);
      g.fillStyle = '#efe6d2'; g.fillRect(px + T * 0.3, py + T * 0.18, T * 0.4, T * 0.28);
      g.fillStyle = 'rgba(60,50,60,0.6)'; for (let i = 0; i < 4; i++) g.fillRect(px + T * 0.32, py + T * (0.23 + 0.05 * i), T * 0.36, 1);
      glyph(g, '♪', px + T * 0.5, py + T * 0.32, T * 0.18, '#c84a7a');
    }
  },
  councilRoom(g, T, px, py, x, y, plain) {
    wallBase(g, T, px, py, x, BASES.councilRoom);
    g.fillStyle = 'rgba(255,170,190,0.08)';
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const cx = px + (c + 0.5 + (r % 2) * 0.5) * (T / 3) - (r % 2) * (T / 6), cy = py + (r + 0.5) * (T * 0.2) + 3; g.beginPath(); g.moveTo(cx, cy - 6); g.lineTo(cx + 5, cy); g.lineTo(cx, cy + 6); g.lineTo(cx - 5, cy); g.closePath(); g.fill(); }
    g.fillStyle = '#d8b04a'; g.fillRect(px, py + 3, T, 2);
    if (plain) return;
    const v = hash(x, y, 1340);
    if (v < 0.2) {
      sunsetWindow(g, px + 16, py + 9, T - 32, T * 0.44, '#d8b04a', 1);
      g.fillStyle = '#3a1020'; g.fillRect(px + 9, py + 6, 10, T * 0.54); g.fillRect(px + T - 19, py + 6, 10, T * 0.54);
      g.fillStyle = '#d8b04a'; g.fillRect(px + 9, py + T * 0.38, 10, 3); g.fillRect(px + T - 19, py + T * 0.38, 10, 3);
    } else if (v < 0.34) {   // 金の額の肖像
      g.fillStyle = '#d8b04a'; g.fillRect(px + T * 0.28, py + T * 0.1, T * 0.44, T * 0.46);
      g.fillStyle = '#2a1420'; g.fillRect(px + T * 0.32, py + T * 0.14, T * 0.36, T * 0.38);
      g.fillStyle = '#ff9fc0'; g.beginPath(); g.arc(px + T * 0.5, py + T * 0.28, T * 0.07, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(px + T * 0.5, py + T * 0.46, T * 0.12, T * 0.09, 0, Math.PI, Math.PI * 2); g.fill();
    } else if (v < 0.42) {   // 壁の灯り
      const gr = g.createRadialGradient(px + T / 2, py + T * 0.3, 2, px + T / 2, py + T * 0.3, T * 0.4);
      gr.addColorStop(0, 'rgba(255,210,150,0.45)'); gr.addColorStop(1, 'rgba(255,210,150,0)');
      g.fillStyle = gr; g.fillRect(px, py, T, T * 0.64);
      g.fillStyle = '#d8b04a'; g.fillRect(px + T / 2 - 2, py + T * 0.3, 4, T * 0.14);
      g.fillStyle = '#fff0c8'; g.beginPath(); g.ellipse(px + T / 2, py + T * 0.28, T * 0.06, T * 0.08, 0, 0, Math.PI * 2); g.fill();
    }
  },
  // 校舎の外壁（2 段に重ねる）：クリーム色のコンクリートと、横長の窓
  gymField(g, T, px, py, x, y) {
    g.fillStyle = '#cfc6b4'; g.fillRect(px, py, T, T);
    g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(px, py, T, 4);
    g.fillStyle = '#a49c8c'; g.fillRect(px, py + T - 8, T, 8);
    if (hash(x, y, 1350) < 0.72) {
      sunsetWindow(g, px + 7, py + 12, T - 14, T * 0.46, '#e8ecf0', 2);
      g.fillStyle = '#b8b0a0'; g.fillRect(px + 4, py + 12 + T * 0.46 + 3, T - 8, 3);
    }
    if (x % 4 === 0) { g.fillStyle = '#9a9488'; g.fillRect(px + 1, py, 4, T); }
  },
  // プールの建物：白い壁と青い帯・丸い窓
  poolBeach(g, T, px, py, x, y) {
    g.fillStyle = '#e6eaee'; g.fillRect(px, py, T, T);
    g.fillStyle = '#4aa0d0'; g.fillRect(px, py + T * 0.68, T, T * 0.12);
    g.fillStyle = '#7ac0e4'; g.fillRect(px, py + T * 0.8, T, 3);
    g.fillStyle = 'rgba(0,0,0,0.07)'; g.fillRect(px, py, T, 4);
    const v = hash(x, y, 1360);
    if (v < 0.4) {
      g.fillStyle = '#c8d0d8'; g.beginPath(); g.arc(px + T / 2, py + T * 0.34, T * 0.2, 0, Math.PI * 2); g.fill();
      const gr = g.createLinearGradient(0, py + T * 0.16, 0, py + T * 0.52);
      gr.addColorStop(0, '#ffb884'); gr.addColorStop(1, '#ff8fa8');
      g.fillStyle = gr; g.beginPath(); g.arc(px + T / 2, py + T * 0.34, T * 0.15, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.3)'; g.beginPath(); g.arc(px + T * 0.46, py + T * 0.3, T * 0.05, 0, Math.PI * 2); g.fill();
    } else if (v < 0.6) { g.fillStyle = '#b8c0c8'; for (let k = 0; k < 5; k++) g.fillRect(px + 12, py + 12 + k * 6, T - 24, 3); }   // よろい戸
    g.fillStyle = '#b4bcc4'; g.fillRect(px, py + T - 6, T, 6);
  },
  // 寮：あたたかいれんがと、桃色のカーテンの窓
  dormShrine(g, T, px, py, x, y) {
    g.fillStyle = '#6a3c30'; g.fillRect(px, py, T, T);
    for (let r = 0; r < 6; r++) for (let c = -1; c < 4; c++) {
      const bx = px + c * (T / 3) + (r % 2) * (T / 6);
      const x0 = Math.max(px, bx + 1), x1 = Math.min(px + T, bx + T / 3 - 1);
      if (x1 <= x0) continue;
      g.fillStyle = hash(x * 4 + c, y * 6 + r, 1370) < 0.5 ? '#a0604e' : '#945646';
      g.fillRect(x0, py + r * (T / 6) + 1, x1 - x0, T / 6 - 2);
    }
    const v = hash(x, y, 1371);
    if (v < 0.58) {
      const lit = hash(x, y, 1372) < 0.65;
      g.fillStyle = '#f0e6d6'; g.fillRect(px + 11, py + 10, T - 22, T * 0.5);
      g.fillStyle = lit ? '#ffd9a0' : '#3a3048'; g.fillRect(px + 14, py + 13, T - 28, T * 0.5 - 6);
      g.fillStyle = lit ? '#ff9fc0' : '#6a4a6a';
      g.beginPath(); g.moveTo(px + 14, py + 13); g.lineTo(px + T * 0.42, py + 13); g.quadraticCurveTo(px + T * 0.3, py + T * 0.36, px + 14, py + T * 0.5 + 7); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(px + T - 14, py + 13); g.lineTo(px + T * 0.58, py + 13); g.quadraticCurveTo(px + T * 0.7, py + T * 0.36, px + T - 14, py + T * 0.5 + 7); g.closePath(); g.fill();
      g.fillStyle = '#f0e6d6'; g.fillRect(px + T / 2 - 1, py + 13, 2, T * 0.5 - 6);
      if (hash(x, y, 1373) < 0.4) { g.fillStyle = '#7a4a34'; g.fillRect(px + 9, py + 10 + T * 0.5, T - 18, 6); for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#ff8fb8' : '#ffffff'; g.beginPath(); g.arc(px + 15 + k * ((T - 30) / 3), py + 10 + T * 0.5, 3, 0, Math.PI * 2); g.fill(); } }
    }
    g.fillStyle = '#4a2a22'; g.fillRect(px, py + T - 6, T, 6);
  }
};

/** 黒板（校舎の壁の手前の面）：緑の板・木の枠・チョークの受け。つながった黒板の、はしにだけ枠 */
function blackboard(g, T, px, py, x, y, terrain) {
  (FACES[terrain] ?? FACES.classWing)(g, T, px, py, x, y, true);
  const L = dAt(x - 1, y) !== DECO.BBOARD, R = dAt(x + 1, y) !== DECO.BBOARD;
  const x0 = px + (L ? 5 : 0), x1 = px + T - (R ? 5 : 0);
  const y0 = py + T * 0.13, y1 = py + T * 0.58;
  g.fillStyle = '#7a5634'; g.fillRect(x0, y0 - 3, x1 - x0, y1 - y0 + 6);
  g.fillStyle = '#24503e'; g.fillRect(x0 + (L ? 3 : 0), y0, x1 - x0 - (L ? 3 : 0) - (R ? 3 : 0), y1 - y0);
  g.fillStyle = 'rgba(255,255,255,0.05)';
  g.beginPath(); g.ellipse(px + T * (0.3 + 0.4 * hash(x, y, 1380)), (y0 + y1) / 2, T * 0.3, (y1 - y0) * 0.3, 0.2, 0, Math.PI * 2); g.fill();
  const v = hash(x, y, 1381);
  if (v < 0.35) { g.strokeStyle = 'rgba(255,170,200,0.9)'; g.lineWidth = 1.6; const hx = px + T / 2, hy = (y0 + y1) / 2, s = T * 0.11; g.beginPath(); g.moveTo(hx, hy + s * 0.9); g.bezierCurveTo(hx - s * 1.3, hy + s * 0.1, hx - s * 0.9, hy - s * 1.1, hx, hy - s * 0.35); g.bezierCurveTo(hx + s * 0.9, hy - s * 1.1, hx + s * 1.3, hy + s * 0.1, hx, hy + s * 0.9); g.stroke(); }
  else { g.fillStyle = 'rgba(255,255,255,0.7)'; for (let i = 0; i < 3; i++) g.fillRect(px + 9 + 4 * hash(x, y, 1382 + i), y0 + (y1 - y0) * (0.22 + 0.24 * i), T * (0.3 + 0.35 * hash(x, y, 1385 + i)), 1.6); }
  g.fillStyle = '#8a6440'; g.fillRect(x0, y1 + 3, x1 - x0, 4);
  g.fillStyle = '#ffffff'; g.fillRect(px + T * 0.24, y1 + 1, 7, 2.5);
  g.fillStyle = '#ffa8c8'; g.fillRect(px + T * 0.6, y1 + 1, 6, 2.5);
}

/** ソファ（生徒会室・応接室）：ワイン色の革。真上からの絵（箱の上面にも使う） */
function sofaTop(g, T, px, py, x, y, terrain) {
  paintFloor(g, T, x, y, underDeco(x, y, terrain), terrain);
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(px + 3, py + 8, T - 2, T - 8);
  g.fillStyle = '#7a1c38'; g.fillRect(px + 1, py + 5, T - 2, T - 9);
  g.fillStyle = '#9a2a4a'; g.fillRect(px + 3, py + T * 0.34, T - 6, T * 0.46);
  g.fillStyle = 'rgba(255,190,210,0.2)'; g.fillRect(px + 3, py + T * 0.34, T - 6, 4);
  g.fillStyle = '#d8b04a'; g.beginPath(); g.arc(px + T / 2, py + T * 0.2, 2.5, 0, Math.PI * 2); g.fill();
}

function shadowUnder(g, T, px, py, inset = 6) {
  g.fillStyle = 'rgba(0,0,0,0.26)';
  g.fillRect(px + inset + 2, py + inset + 4, T - inset * 2, T - inset * 2);
}

/** 置き物の下の床（真上から）・手前の面（face）・建物。描いたら true（繁華街の家具は false：districtView のいままでの絵） */
export function drawAcademyWall(g, T, x, y, deco, face, terrain, time) {
  if (!isAcademy(terrain)) return false;
  const px = x * T;
  const py = y * T;
  if (deco === DECO.POOLW) { poolTile(g, T, px, py, x, y, time); return true; }
  if (deco === DECO.LAKE) { waterCached(g, T, px, py, x, y, time, false); return true; }
  if (deco === DECO.SOFA) { sofaTop(g, T, px, py, x, y, terrain); return true; }
  if (deco === DECO.ROCK) { paintFloor(g, T, x, y, underDeco(x, y, terrain), terrain); rockTop(g, T, px, py, x, y); return true; }
  if (deco === DECO.BARREL) { paintFloor(g, T, x, y, underDeco(x, y, terrain), terrain); g.fillStyle = '#6a4422'; g.beginPath(); g.arc(px + T / 2, py + T / 2, T * 0.32, 0, Math.PI * 2); g.fill(); return true; }
  const F = ACADEMY_FURN[deco];
  if (F) {
    if (face && FRONTS[deco]) { FRONTS[deco](g, T, px, py, x, y, terrain); return true; }
    paintFloor(g, T, x, y, underDeco(x, y, terrain), terrain);
    if (!F.prop) shadowUnder(g, T, px, py, F.inset ?? 0);
    return true;
  }
  if (deco === DECO.SAKURA || deco === DECO.LANTERN || deco === DECO.PARASOL) { paintFloor(g, T, x, y, underDeco(x, y, terrain), terrain); return true; }
  if (deco !== DECO.NONE && deco !== DECO.BBOARD) return false;
  // 建物
  if (face) {
    if (deco === DECO.BBOARD) blackboard(g, T, px, py, x, y, terrain);
    else (FACES[terrain] ?? FACES.classWing)(g, T, px, py, x, y, false);
    const foot = g.createLinearGradient(0, py + T - 12, 0, py + T);
    foot.addColorStop(0, 'rgba(0,0,0,0)');
    foot.addColorStop(1, 'rgba(0,0,0,0.35)');
    g.fillStyle = foot;
    g.fillRect(px, py + T - 12, T, 12);
    return true;
  }
  if (academyIndoor(terrain)) drawAcademyCeiling(g, T, x, y, false, terrain);
  else drawAcademyRoof(g, T, x, y, false, time, null, terrain);
  return true;
}

/** 中の区画の天井：暗い板の天井と、蛍光灯。生徒会室は、木の格天井 */
export function drawAcademyCeiling(g, T, x, y, unseen, terrain) {
  const px = x * T;
  const py = y * T;
  if (terrain === 'councilRoom' || terrain === 'bookMusic') {
    g.fillStyle = (x + y) % 2 ? '#2e1c16' : '#2a1914';
    g.fillRect(px, py, T, T);
    g.fillStyle = '#1e120e'; g.fillRect(px, py, T, 3); g.fillRect(px, py, 3, T);
    if (terrain === 'councilRoom') { g.fillStyle = 'rgba(216,176,74,0.35)'; g.fillRect(px + 5, py + 5, T - 7, 1); g.fillRect(px + 5, py + 5, 1, T - 7); }
  } else {
    g.fillStyle = (x + y) % 2 ? '#34313c' : '#302d38';
    g.fillRect(px, py, T, T);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(px, py, T, 1); g.fillRect(px, py, 1, T);
    speck(g, px, py, T, x, y, 1400, 6, 'rgba(255,255,255,0.05)', 2);
    if (x % 3 === 1 && y % 2 === 0) {
      g.fillStyle = 'rgba(255,236,214,0.1)'; g.fillRect(px + 4, py + T / 2 - 9, T - 8, 18);
      g.fillStyle = unseen ? '#8a8490' : '#e8e0d8'; g.fillRect(px + 8, py + T / 2 - 3, T - 16, 6);
    }
  }
  if (unseen) { g.fillStyle = 'rgba(4,0,10,0.45)'; g.fillRect(px, py, T, T); }
}

/** 屋上（真上から）：校舎は平らなコンクリートの屋上（ふちに立ち上がり）。寮は瓦 */
export function drawAcademyRoof(g, T, x, y, unseen, time, map, terrain = map?.terrain) {
  if (terrain === 'dormShrine') {
    drawEastRoof(g, T, x, y, unseen, time, map);
    if (map) {   // 学園の置き物（机・花壇）のとなりにも、軒のふち（東洋の町の屋根は、東洋の町の置き物しか見ない。2026-12-19）
      const furn = (dx, dy) => { const xx = x + dx, yy = y + dy; return xx >= 0 && yy >= 0 && xx < map.w && yy < map.h && map.tiles[yy * map.w + xx] === TILE.WALL && Boolean(ACADEMY_FURN[map.deco[yy * map.w + xx]]); };
      g.fillStyle = unseen ? '#15171f' : '#1e212c';
      if (furn(0, -1)) g.fillRect(x * T, y * T, T, 5);
      if (furn(0, 1)) g.fillRect(x * T, y * T + T - 5, T, 5);
      if (furn(-1, 0)) g.fillRect(x * T, y * T, 5, T);
      if (furn(1, 0)) g.fillRect(x * T + T - 5, y * T, 5, T);
    }
    return;
  }
  const px = x * T;
  const py = y * T;
  const pool = terrain === 'poolBeach';
  g.fillStyle = (Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? (pool ? '#566270' : '#4e4c58') : (pool ? '#525e6c' : '#4a4854');
  g.fillRect(px, py, T, T);
  g.fillStyle = 'rgba(0,0,0,0.2)';
  if (x % 2 === 0) g.fillRect(px, py, 1.5, T);
  if (y % 2 === 0) g.fillRect(px, py, T, 1.5);
  speck(g, px, py, T, x, y, 1410, 6, 'rgba(255,255,255,0.05)', 2);
  const v = hash(x, y, 1411);
  if (v < 0.035) { g.fillStyle = '#7a7c88'; g.fillRect(px + 14, py + 16, T - 28, T - 32); g.fillStyle = '#3a3c46'; for (let k = 0; k < 4; k++) g.fillRect(px + 18, py + 21 + k * 6, T - 36, 2); }   // 室外機
  else if (v < 0.06) { g.fillStyle = 'rgba(255,170,190,0.28)'; g.fillRect(px + 12, py + 12, T - 24, T - 24); g.fillStyle = '#8a8c98'; g.fillRect(px + 12, py + T / 2 - 1, T - 24, 2); g.fillRect(px + T / 2 - 1, py + 12, 2, T - 24); }   // 天窓（夕焼け）
  if (map) {
    const open = (dx, dy) => { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= map.w || yy >= map.h) return false; const d = map.deco[yy * map.w + xx]; return map.tiles[yy * map.w + xx] !== TILE.WALL || (d !== DECO.NONE && d !== DECO.BBOARD); };
    g.fillStyle = pool ? '#dfe6ec' : '#8a8894';
    if (open(0, -1)) g.fillRect(px, py, T, 5);
    if (open(0, 1)) g.fillRect(px, py + T - 5, T, 5);
    if (open(-1, 0)) g.fillRect(px, py, 5, T);
    if (open(1, 0)) g.fillRect(px + T - 5, py, 5, T);
  }
  if (unseen) { g.fillStyle = 'rgba(4,0,10,0.35)'; g.fillRect(px, py, T, T); }
}

// ================= 立体の置き物（社・鳥居） =================

const quad = (g, pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill(); };

/** 鳥居：柱 2 本（xl・xr）と、笠木・貫。柱のあいだを歩ける */
function drawTorii(g, P, xl, xr, yc, alpha) {
  const G = (x, h) => P.ground(x, yc, h);
  const RED = '#d4362a', DARK = '#8e1c16';
  const H = 150;
  g.save();
  g.globalAlpha *= alpha;
  for (const x of [xl, xr]) {
    const s = P.ground(x + 4, yc + 3, 0);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(s.x, s.y, 12 * s.s, 5 * s.s, 0, 0, Math.PI * 2); g.fill();
    quad(g, [G(x - 7, 10), G(x + 7, 10), G(x + 7, 0), G(x - 7, 0)], '#2a2a30');   // 根もとの黒
    quad(g, [G(x - 5.5, H), G(x + 5.5, H), G(x + 5.5, 10), G(x - 5.5, 10)], RED);
    quad(g, [G(x + 2, H), G(x + 5.5, H), G(x + 5.5, 10), G(x + 2, 10)], DARK);
  }
  quad(g, [G(xl - 14, 118), G(xr + 14, 118), G(xr + 14, 106), G(xl - 14, 106)], RED);    // 貫
  quad(g, [G(xl - 14, 109), G(xr + 14, 109), G(xr + 14, 106), G(xl - 14, 106)], DARK);
  const mx = (xl + xr) / 2;
  quad(g, [G(mx - 9, 142), G(mx + 9, 142), G(mx + 9, 118), G(mx - 9, 118)], '#2a1414');   // 額
  quad(g, [G(mx - 7, 140), G(mx + 7, 140), G(mx + 7, 120), G(mx - 7, 120)], '#d8b04a');
  const hc = G(mx, 130);
  heart(g, hc.x, hc.y, 5 * hc.s, '#e0457a');
  quad(g, [G(xl - 26, 158), G(xr + 26, 158), G(xr + 22, 142), G(xl - 22, 142)], RED);    // 島木
  quad(g, [G(xl - 32, 168), G(xr + 32, 168), G(xr + 26, 158), G(xl - 26, 158)], '#2a2a30');   // 笠木（黒）
  g.restore();
}

/** 立体の置き物（社・鳥居）を描く。描いたら true。主人公が後ろにいると透ける */
export function drawAcademyPropPersp(view, g, map, x, y, T, P, cam, time, alpha, dim) {
  const d = map.deco[y * map.w + x];
  if (d !== DECO.YASHIRO && d !== DECO.TORIIP) return false;
  const at = (xx, yy) => map.decoAt?.(xx, yy) === d;
  const hp = view?.heroPos;
  g.save();
  if (dim) g.filter = 'brightness(0.6)';
  if (d === DECO.TORIIP) {
    // 西の柱のマスで、まるごと 1 つ（東の柱は、3 マス東）
    let xr = -1;
    for (let k = 2; k <= 4; k++) if (at(x + k, y)) { xr = x + k; break; }
    if (xr >= 0 && !at(x - 2, y) && !at(x - 3, y) && !at(x - 4, y)) {
      const behind = hp && hp.x >= x - 1 && hp.x <= xr + 1 && hp.y <= y + 0.2 && hp.y >= y - 2.4;
      drawTorii(g, P, (x + 0.5) * T - cam.x, (xr + 0.5) * T - cam.x, (y + 0.6) * T - cam.y, alpha * (behind ? 0.45 : 1));
    }
  } else if (!at(x, y + 1) && !at(x - 1, y)) {
    // 社：かたまりの南西のマスで、まるごと 1 つ。屋敷の社の絵を、かたまりの幅に合わせて大きく
    let bw = 1, bh = 1;
    while (at(x + bw, y)) bw++;
    while (at(x, y - bh)) bh++;
    const C = { x: (x + bw / 2) * T - cam.x, y: (y + 1 - bh / 2) * T - cam.y };
    const k = Math.max(1, (bw * T) / 108);
    const kh = k * 0.68;   // 高さは、ひかえめに（そのままだと、屋根が 2 階建ての寮より高く、画面の上へはみ出す）
    const PS = { ...P, tx: C.x + (P.tx - C.x) / k, ground: (wx, wy, h = 0) => P.ground(C.x + (wx - C.x) * k, C.y + (wy - C.y) * k, h * kh) };
    const behind = hp && Math.abs(hp.x - (x + bw / 2 - 0.5)) <= bw / 2 + 0.6 && hp.y <= y + 0.2 && hp.y >= y - bh - 2.2;
    drawShrineHallPersp(g, PS, C.x - T / 2, C.y - T / 2, T, time, alpha * (behind ? 0.42 : 1));
  }
  g.restore();
  return true;
}
