// File: src/data/webShapes.js
// 女の子のスキルウェブの、外枠の形（2026-12-20。docs/skill-web.md「形・尖り・縁」）。
//   子ごとに、ウェブの外枠が、ハート・星・花・しずく・ねこ耳……の形になる。外枠の線の上に、縁のノード（data/girlWebRim.js）が並ぶ。
//   形は、中心から見た「向きごとの遠さ」（0〜1）で持つ：もとの輪郭（点の並び）に、中心から線を引いて、ぶつかった所までの遠さ。
//   内がわのくもの巣（半径 〜380）にかぶらないよう、遠さは MIN_F〜1 に寄せる（くぼみは浅くなるが、とがった所は、とがったまま）
//   画面に依存しない（node のテストから読める）
import { ENEMIES_BY_ID } from './enemies.js';

export const RIM_MAX = 680;    // 外枠の、いちばん遠い所（ウェブの座標）
export const MIN_F = 0.69;     // いちばん近い所（RIM_MAX の何倍か。およそ 470）
const STEPS = 360;

const rad = (d) => (d * Math.PI) / 180;
/** 極座標の点の並び（[角度（度）, 遠さ] …）から、輪郭の点へ */
const polar = (list) => list.map(([d, r]) => [Math.cos(rad(d)) * r, Math.sin(rad(d)) * r]);
/** とがった先 n 個の星（先の遠さ 1・谷の遠さ inner。上向き） */
const star = (n, inner) => polar(Array.from({ length: n * 2 }, (_, i) => [-90 + (i * 180) / n, i % 2 ? inner : 1]));
/** 式で書いた形（u：0〜1 → [x, y]） */
const curve = (fn, n = 240) => Array.from({ length: n }, (_, i) => fn(i / n));
/** 丸に、こぶ（耳・花びら）を足した形：bumps = [[向き（度）, 高さ, 幅（度）, とがり]] */
const bumpy = (base, bumps) => curve((u) => {
  const d = u * 360 - 180;
  let r = base;
  for (const [at, h, w, sharp = 1] of bumps) {
    const x = Math.abs(((d - at + 540) % 360) - 180) / w;
    if (x < 1) r += h * Math.pow(1 - x, sharp);
  }
  return [Math.cos(rad(d)) * r, Math.sin(rad(d)) * r];
}, 360);

// もとの輪郭（y は下が正。画面と同じ）
const OUTLINES = {
  round: () => bumpy(1, []),
  // ハート：上に 2 つの丸み・下に、とがった先
  heart: () => curve((u) => { const t = u * Math.PI * 2; return [16 * Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) + 2.5]; }),
  // もも：ハートを、さかさに（上が、とがった先・下に、割れ目）
  peach: () => curve((u) => { const t = u * Math.PI * 2; return [16 * Math.sin(t) ** 3, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) - 2.5]; }),
  star: () => star(5, 0.42),
  sparkle: () => star(4, 0.3),          // きらめき：先 4 つ
  snow: () => star(6, 0.5),             // 六つの先
  flower: () => bumpy(0.62, Array.from({ length: 6 }, (_, i) => [-90 + i * 60, 0.38, 30, 0.55])),
  sakura: () => bumpy(0.6, Array.from({ length: 5 }, (_, i) => [[-90 + i * 72 - 9, 0.4, 26, 0.5], [-90 + i * 72 + 9, 0.4, 26, 0.5]]).flat()),   // 花びらの先が、2 つに割れる
  clover: () => bumpy(0.5, Array.from({ length: 4 }, (_, i) => [-45 + i * 90, 0.5, 44, 0.5])),
  diamond: () => polar([[-90, 1], [0, 0.72], [90, 1], [180, 0.72]]),
  drop: () => bumpy(0.7, [[-90, 0.5, 62, 1.5]]),                                  // しずく：上が、とがる
  cat: () => bumpy(0.7, [[-48, 0.42, 19, 1.1], [-132, 0.42, 19, 1.1]]),           // ねこ耳
  bunny: () => bumpy(0.6, [[-73, 0.6, 12, 0.6], [-107, 0.6, 12, 0.6]]),           // うさ耳（細く、長い）
  crown: () => bumpy(0.7, [[-90, 0.42, 22, 1.3], [-45, 0.34, 20, 1.3], [-135, 0.34, 20, 1.3], [50, 0.1, 40, 0.5], [130, 0.1, 40, 0.5]]),   // 王冠：上に、先 3 つ
  butterfly: () => bumpy(0.42, [[-42, 0.6, 46, 0.5], [-138, 0.6, 46, 0.5], [42, 0.42, 40, 0.5], [138, 0.42, 40, 0.5]]),
  spade: () => curve((u) => {   // スペード：さかさのハートに、下の軸
    const t = u * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) - 4;
    return [x, y];
  }).concat([[3, 13], [6, 19], [-6, 19], [-3, 13]])
};

export const SHAPE_NAMES = { round: 'まる', heart: 'ハート', peach: 'もも', star: '星', sparkle: 'きらめき', snow: '六つ星', flower: '花', sakura: '桜', clover: '四つ葉', diamond: 'ひし形', drop: 'しずく', cat: 'ねこ耳', bunny: 'うさ耳', crown: '王冠', butterfly: '蝶', spade: 'スペード' };
export const SHAPE_IDS = Object.keys(SHAPE_NAMES);

/** 中心から、向き a（ラジアン）へ引いた線が、輪郭にぶつかる、いちばん遠い所 */
function rayHit(pts, a) {
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  let best = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    const ex = x2 - x1;
    const ey = y2 - y1;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = (x1 * ey - y1 * ex) / den;
    const s = (x1 * dy - y1 * dx) / den;
    if (t > 0 && s >= -1e-6 && s <= 1 + 1e-6 && t > best) best = t;
  }
  return best;
}

const tables = new Map();
/** その形の、向きごとの遠さ（1 度きざみ。MIN_F〜1） */
function tableOf(shape) {
  if (tables.has(shape)) return tables.get(shape);
  const pts = (OUTLINES[shape] ?? OUTLINES.round)();
  const raw = Array.from({ length: STEPS }, (_, i) => rayHit(pts, rad(i)));
  const max = Math.max(...raw);
  const min = Math.min(...raw);
  // くぼみを浅く寄せる。とがった先が丸まらないよう、遠い所ほど、もとの差を残す（1.4 乗）
  const out = raw.map((r) => (max - min < 1e-6 ? 1 : MIN_F + (1 - MIN_F) * Math.pow((r - min) / (max - min), 1.4)));
  tables.set(shape, out);
  return out;
}

/** その形の、向き deg（度）の遠さ（ウェブの座標） */
export function shapeRadius(shape, deg) {
  const t = tableOf(shape);
  const d = ((deg % 360) + 360) % 360;
  const i = Math.floor(d);
  const f = d - i;
  return RIM_MAX * (t[i] * (1 - f) + t[(i + 1) % STEPS] * f);
}

const STRETCH_WIN = 12;   // 内がわを広げるときに、ならす幅（度。左右に）
const stretchTables = new Map();
/**
 * 内がわのくもの巣を、外枠の形に合わせて、外へ広げる倍率（2026-12-25。いちばん近い所 ＝ ×1）。
 *   前は、内がわが、どの子も同じ大きさの六角形で、ハート・花・四つ葉などは、外枠とのあいだが、大きく空いていた。
 *   細いとがり（星の先・うさ耳）には、少しだけ寄せる：左右 STRETCH_WIN 度の平均と、その向きの遠さの、小さいほう
 */
export function shapeStretch(shape, deg) {
  if (!stretchTables.has(shape)) {
    const t = tableOf(shape);
    stretchTables.set(shape, t.map((own, i) => {
      let sum = 0;
      for (let k = -STRETCH_WIN; k <= STRETCH_WIN; k++) sum += t[(i + k + STEPS) % STEPS];
      return Math.min(own, sum / (STRETCH_WIN * 2 + 1)) / MIN_F;
    }));
  }
  const s = stretchTables.get(shape);
  const d = ((deg % 360) + 360) % 360;
  const i = Math.floor(d);
  return s[i] * (1 - (d - i)) + s[(i + 1) % STEPS] * (d - i);
}

/** その形の輪郭（ウェブの座標の点の並び。描くのに使う） */
export function shapeOutline(shape, step = 3) {
  const out = [];
  for (let d = 0; d < 360; d += step) { const r = shapeRadius(shape, d); out.push({ x: Math.cos(rad(d)) * r, y: Math.sin(rad(d)) * r }); }
  return out;
}

const rotCache = new Map();
/**
 * 縁のノード（24 度おきに 15 個）が、いちばん、とがった先に乗る回し方（度。-12〜12）。
 *   星は 0 度（5 つの先が、ぜんぶノードに乗る）・ハートは 12 度（下の先に乗る）のように、形ごとに決まる
 */
export function shapeRot(shape) {
  if (rotCache.has(shape)) return rotCache.get(shape);
  let best = 0;
  let bestScore = -1;
  for (let rot = -12; rot <= 12; rot++) {
    let s = 0;
    for (let j = 0; j < 15; j++) s += Math.pow(shapeRadius(shape, -90 + rot + j * 24) / RIM_MAX, 6);
    if (s > bestScore + 1e-9 || (Math.abs(s - bestScore) <= 1e-9 && Math.abs(rot) < Math.abs(best))) { bestScore = s; best = rot; }
  }
  rotCache.set(shape, best);
  return best;
}

// ---- 子ごとの形 ----
// その子だけ、決めてある形
const SHAPE_OF = {
  thiefChan: 'diamond', kissDevil: 'heart', peachGal: 'peach', jitoMaid: 'clover', sweetOnee: 'heart',
  queenSucc: 'crown', princess: 'crown', goldEmpress: 'crown', throneHips: 'crown', bustPresident: 'crown',
  roseBride: 'sakura', moonWolf: 'cat', dragonMiko: 'snow', bosomMiko: 'sakura', pandaMaid: 'cat',
  butterflyGirl: 'butterfly', veilDancer: 'butterfly', hipSwayDancer: 'butterfly', fallenDancer: 'butterfly',
  casinoBunny: 'spade', pirate: 'spade', gooGirl: 'drop', wetMaid: 'drop', rainOnee: 'drop', glassSaint: 'drop',
  maidAlly: 'clover', gyaruAlly: 'star', chinaAlly: 'flower', loverAlly: 'cat'   // もと仲間の 4 人（2026-12-31）
};
// 名前（ID）から：うさぎ・ねこ・きつね・天使・魔女・メイド・アイドル……
const BY_ID = [
  [/Bunny/, ['bunny']], [/neko|Cat|Fox|Wolf/i, ['cat']], [/Angel|Saint|Nun|Sister|Paladin/, ['sparkle', 'snow']], [/Witch|Mage|Chemist|Sensei|Honor|Librarian/, ['star', 'snow']],
  [/Idol|Cheer|Gymnast|Runner|Swimmer|Gal$/, ['star', 'sparkle']], [/Maid|Clerk|Nurse/, ['clover', 'flower']], [/Miko|Nymph|Bride/, ['sakura']],
  [/Succ|Imp|Devil|Fiend|Horn/, ['heart', 'spade']], [/Onee|Mama/, ['heart', 'flower']]
];
// チャームポイントから（どれにも当たらない子）
const BY_ATTR = { mouth: ['heart', 'sakura'], bust: ['heart', 'peach'], hip: ['peach', 'clover'], foot: ['star', 'drop'], hand: ['flower', 'sparkle'], all: ['diamond', 'snow'] };

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const shapeCache = new Map();
/** その子のウェブの形（子の一覧に無い ID は、まる） */
export function webShapeOf(id) {
  if (shapeCache.has(id)) return shapeCache.get(id);
  let out = 'round';
  const e = ENEMIES_BY_ID[id];
  if (SHAPE_OF[id]) out = SHAPE_OF[id];
  else if (e) {
    const hit = BY_ID.find(([re]) => re.test(id));
    const list = hit ? hit[1] : BY_ATTR[e.attr] ?? ['heart'];
    out = list[hash(id) % list.length];
  }
  shapeCache.set(id, out);
  return out;
}
