// File: src/data/entrances.js
// 女の子が、途中から出てくるときの「どこから・どうやって」（2026-12-28）
//   前は、理由が何でも、床の魔法陣と光の柱から現れていた。草むらに隠れていた子も、階段を追ってきた子も、同じ演出だったので、場面と合わなかった
//   いまは、出した側が、わけを書く（unit.enter = { how, from }）。書いていないときは、そのマップにある物から選ぶ（MAP_ENTERS）
//   決めるのは battle/combatAppear.js、体の動き（enterPose）を描くのは ui/view/enterMotion.js
//
// 出かた（ENTERS）
//   sec 秒・say 札（{n} は名前。'' なら出さない）・se [音, 遅れ, 大きさ, 引数]・need いるもの（下の NEEDS。battle/combatAppear.js）
//   magic は、ほんとうに召喚された子だけ（罠の魔法陣・大釜・召喚の歌）
export const ENTERS = {
  magic: { sec: 2.0, say: '{n}が、呼び出された♡', se: [['girlAppear', 0, 0.95]] },
  split: { sec: 0.95, say: '分身♡', se: [['cloneSplit', 0, 0.9]] },
  // ---- 隠れていた ----
  shadow: { sec: 1.0, say: '物陰から、{n}が♡', se: [['shadowStep', 0.05, 1]] },
  door: { sec: 1.0, say: '扉のむこうから、{n}が♡', se: [['curtainOut', 0, 0.7], ['shadowStep', 0.25, 0.8]] },
  curtain: { sec: 1.15, say: '幕のかげから、{n}が♡', se: [['curtainOut', 0.05, 1]] },
  grass: { sec: 0.85, say: 'がさっ♡', se: [['rustleOut', 0, 1]] },
  bloom: { sec: 1.25, say: '花の中から、{n}が♡', se: [['bloomOut', 0.05, 1]] },
  water: { sec: 1.25, say: 'ざばっ♡ {n}が、水の中から', se: [['waterRise', 0.05, 1]] },
  mist: { sec: 1.3, say: '甘い霧が、{n}の形に♡', se: [['mistForm', 0, 1]] },
  mirror: { sec: 1.3, say: '鏡の中から、{n}が♡', se: [['mirrorOut', 0, 1]] },
  locker: { sec: 1.05, say: 'ばたんっ♡ 中から、{n}が', se: [['lockerOut', 0.05, 1]] },
  ooze: { sec: 1.3, say: '', se: [['waterRise', 0, 0.8]] },
  lift: { sec: 1.2, say: '', se: [] },
  // ---- 高い所から ----
  drop: { sec: 1.15, say: '上から、{n}が降ってきた♡', se: [['overheadCreak', 0, 1], ['dropWhoosh', 0.52, 0.9, { k: 0.7 }], ['landLight', 0.86, 1.1, { k: 0.8 }]] },
  leap: { sec: 0.62, say: '', se: [['dropWhoosh', 0.06, 0.9, { k: 0.5 }], ['landLight', 0.5, 1.1, { k: 0.7 }]] },
  // ---- 来た ----
  stairs: { sec: 1.5, say: '階段から、{n}が来た♡', se: [['heelStep', 0.1, 0.8], ['heelStep', 0.42, 0.95, { alt: true }], ['heelStep', 0.74, 1.1], ['heelStep', 1.06, 1.2, { alt: true }]] },
  // ---- もう、そこにいる ----
  wake: { sec: 0.9, say: '', se: [] },
  morph: { sec: 0.7, say: '', se: [] }
};

/**
 * そのマップで、わけを書かずに出てきた子の、出どころ（前から順に、置ける物がある所）。最後は、どこでもできるもの
 *   その場所に無いもの（水のない部屋の水・草の無い広場の草）は、飛ばす
 */
const E = (...list) => list;
export const MAP_ENTERS = {
  // ステージ 1 地下迷宮：柱の陰・石の天井・湯気・本棚
  'dungeon:stone': E('shadow', 'drop', 'mist'),
  'dungeon:prison': E('shadow', 'drop', 'mist'),
  'dungeon:bath': E('water', 'shadow', 'mist'),
  'dungeon:library': E('locker', 'shadow', 'mist'),
  'dungeon:aqueduct': E('water', 'shadow', 'drop', 'mist'),   // 地下水路（2026-12-31）
  'dungeon:fungus': E('drop', 'shadow', 'mist'),
  'dungeon:boss': E('drop', 'shadow', 'mist'),
  // ステージ 2 甘い香りの草原：草・木の陰・水ぎわ・花
  'meadow:meadow': E('grass', 'shadow', 'bloom'),
  'meadow:forest': E('grass', 'drop', 'shadow', 'bloom'),
  'meadow:riverside': E('water', 'grass', 'shadow', 'bloom'),
  'meadow:flowerField': E('bloom'),
  'meadow:windmill': E('grass', 'shadow', 'bloom'),   // 風車の丘・遺跡（2026-12-31）
  'meadow:ruins': E('shadow', 'grass', 'water', 'bloom'),
  'meadow:boss': E('water', 'bloom'),
  // ステージ 3 淫魔の繁華街：のれん・店の戸・路地の陰・水たまり・足場
  'district:plaza': E('door', 'curtain', 'shadow', 'mist'),
  'district:club': E('curtain', 'shadow', 'mist'),
  'district:rain': E('water', 'shadow', 'mist'),
  'district:tavern': E('curtain', 'shadow', 'mist'),
  'district:slum': E('drop', 'shadow', 'mist'),
  'district:arcade': E('door', 'curtain', 'shadow', 'mist'),
  'district:rooftop': E('shadow', 'mist'),
  'district:casino': E('curtain', 'shadow', 'mist'),
  // ステージ 4 夢見の屋敷
  'mansion:hall': E('curtain', 'shadow', 'mist'),
  'mansion:bath': E('water', 'curtain', 'mist'),
  'mansion:shrine': E('bloom', 'shadow', 'mist'),
  'mansion:lab': E('locker', 'shadow', 'mist'),
  'mansion:library': E('locker', 'drop', 'shadow', 'mist'),
  'mansion:garden': E('bloom', 'shadow'),
  'mansion:greenhouse': E('bloom', 'water', 'shadow'),
  'mansion:ballroom': E('curtain', 'drop', 'mist'),
  'mansion:music': E('curtain', 'shadow', 'mist'),
  'mansion:chapel': E('curtain', 'shadow', 'mist'),
  'mansion:punish': E('shadow', 'drop', 'mist'),
  'mansion:kitchen': E('locker', 'shadow', 'mist'),
  'mansion:laundry': E('curtain', 'locker', 'mist'),
  'mansion:portrait': E('mirror', 'curtain', 'mist'),
  'mansion:clock': E('drop', 'shadow', 'mist'),
  'mansion:dining': E('curtain', 'shadow', 'mist'),
  'mansion:throne': E('curtain', 'drop', 'mist'),
  // ステージ 5 淫魔城
  'brothel:gate': E('bloom', 'drop', 'shadow'),
  'brothel:servants': E('locker', 'shadow', 'mist'),
  'brothel:academy': E('locker', 'curtain', 'mist'),
  'brothel:greatHall': E('drop', 'curtain', 'mist'),
  'brothel:gallery': E('mirror', 'curtain', 'mist'),
  'brothel:milkery': E('water', 'shadow', 'mist'),
  'brothel:overlook': E('drop', 'curtain', 'mist'),
  'brothel:corridor': E('curtain', 'door', 'mist'),
  'brothel:mirrorHall': E('mirror', 'mist'),
  'brothel:throne': E('curtain', 'drop', 'mist'),
  // 東洋の町
  'east:onsen': E('water', 'shadow', 'mist'),
  'east:inn': E('curtain', 'shadow', 'mist'),
  'east:apothecary': E('locker', 'curtain', 'mist'),
  'east:sakura': E('bloom', 'drop', 'shadow'),
  'east:lakeside': E('water', 'shadow', 'mist'),
  'east:pavilion': E('curtain', 'bloom', 'mist'),
  'east:bamboo': E('grass', 'shadow', 'mist'),
  'east:festival': E('curtain', 'shadow', 'mist'),
  // サキュバス学園
  'academy:classWing': E('locker', 'door', 'shadow', 'mist'),
  'academy:clinicLab': E('curtain', 'locker', 'mist'),
  'academy:gymField': E('drop', 'shadow', 'mist'),
  'academy:poolBeach': E('water', 'shadow', 'mist'),
  'academy:canteen': E('curtain', 'shadow', 'mist'),
  'academy:bookMusic': E('locker', 'curtain', 'mist'),
  'academy:dormShrine': E('grass', 'bloom', 'shadow', 'mist'),
  'academy:councilRoom': E('curtain', 'door', 'mist'),
  // 花ひらく水の都
  'lagoon:lilyGarden': E('water', 'bloom', 'mist'),
  'lagoon:floatMarket': E('water', 'curtain', 'mist'),
  'lagoon:canalRow': E('water', 'door', 'mist'),
  'lagoon:fountainCourt': E('water', 'bloom', 'mist'),
  'lagoon:glassHouse': E('bloom', 'water', 'mist'),
  'lagoon:boatInn': E('water', 'curtain', 'mist'),
  'lagoon:moonPalace': E('water', 'curtain', 'mist')
};
export const entersOf = (stage, look) => MAP_ENTERS[`${stage ?? 'dungeon'}:${look}`] ?? ['shadow', 'mist'];

/** マップの見た目の名前（柱の表・曲の表と同じ分け方） */
export const mapLookOf = (map) => map?.mansionLook ?? map?.castleLook ?? map?.terrain ?? null;

/** 呼ぶ子の声・呼ばれた子の返事（吹き出し） */
export const CALL_WORDS = ['ねーえ♡ こっち♡', 'おいで〜♡', 'みんな、いるよ♡', 'つかまえるの、手伝って♡'];
export const REPLY_WORDS = ['はぁい♡', 'いま行くね♡', 'すぐ行く♡', 'まっててね♡', 'なになに？♡'];

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
const outBack = (x) => { const t = clamp01(x) - 1; return 1 + 2.2 * t * t * t + 1.2 * t * t; };
/** 着地で沈んで、もどる（0 → 1 → 0） */
const dip = (k, a, b) => (k <= a || k >= b ? 0 : Math.sin(Math.PI * ((k - a) / (b - a))));

/** 落ちてくる：影だけの時間・足が床につく時（割合） */
export const DROP_AT = { fall: 0.44, land: 0.76, H: 330 };
export const LEAP_AT = { off: 0.08, land: 0.82, arc: 58 };

/**
 * 出てくる途中の、体の様子。k：0〜1。o：出てくる所へのずれ（マス）{ x, y } と、そこの高さの差 h（px。この子の足もとから）
 *   x・y ずれ（マス）／lift 足もとからの高さ（px）／a 濃さ／sx・sy 伸び／sink 床に沈んでいる割合（0〜1。床より下は描かない）
 *   dark まとっている影（0〜1）／glow まとっている光（0〜1）／shadow 床の影（0〜1。体が宙にあるあいだ）／open 幕・扉・花の開き（0〜1）
 */
export function enterPose(kind, k0, o = { x: 0, y: 0, h: 0 }) {
  const k = clamp01(k0);
  const p = { x: 0, y: 0, lift: 0, a: 1, sx: 1, sy: 1, sink: 0, dark: 0, glow: 0, shadow: 0, open: smooth((k - 0.05) / 0.45) };
  const from = (r) => { p.x = o.x * r; p.y = o.y * r; };
  switch (kind) {
    case 'drop': {
      const { fall, land, H } = DROP_AT;
      const u = clamp01((k - fall) / (land - fall));
      p.a = k < fall ? 0 : Math.min(1, u * 5);
      p.lift = H * (1 - u * u);
      p.shadow = 0.25 + 0.75 * smooth(k / land);
      const d = dip(k, land, 1);
      p.sy = k < land ? 1 + 0.07 * u : 1 - 0.15 * d;
      p.sx = k < land ? 1 - 0.04 * u : 1 + 0.1 * d;
      break;
    }
    case 'leap': {   // 見えている所から、跳んでくる（高い所から・遠くから）
      const { off, land, arc } = LEAP_AT;
      const u = clamp01((k - off) / (land - off));
      from(1 - u);
      const h = o.h ?? 0;
      p.lift = h * (1 - u * u) + arc * 4 * u * (1 - u) * (h > 30 ? 0.55 : 1);
      p.shadow = u > 0 && u < 1 ? 0.8 : 0;
      const d0 = dip(k, 0, off * 1.6), d1 = dip(k, land, 1);
      p.sy = 1 - 0.1 * d0 - 0.15 * d1 + (u > 0 && u < 1 ? 0.05 : 0);
      p.sx = 1 + 0.06 * d0 + 0.1 * d1;
      break;
    }
    case 'shadow': case 'door': {
      const u = smooth((k - 0.1) / 0.75);
      from((kind === 'door' ? 0.95 : 0.72) * (1 - u));
      p.a = smooth((k - 0.04) / 0.34);
      p.dark = 1 - smooth((k - 0.3) / 0.5);
      p.lift = 3 * Math.abs(Math.sin(u * Math.PI * 2));   // 2 歩
      break;
    }
    case 'curtain': {
      from(0.3 * (1 - smooth((k - 0.3) / 0.5)));
      p.a = smooth((k - 0.2) / 0.22);
      p.open = smooth((k - 0.2) / 0.42);
      p.dark = 0.6 * (1 - smooth((k - 0.35) / 0.3));
      break;
    }
    case 'grass': {
      const u = clamp01((k - 0.22) / 0.3);
      p.sink = 0.86 * (1 - outBack(u));
      p.a = k < 0.14 ? 0 : 1;
      p.lift = 17 * dip(k, 0.44, 0.8);
      p.sy = 1 - 0.09 * dip(k, 0.8, 1);
      p.sx = 1 + 0.06 * dip(k, 0.8, 1);
      if (p.sink < 0) { p.lift -= p.sink * 20; p.sink = 0; }
      break;
    }
    case 'bloom': {
      const u = smooth((k - 0.34) / 0.4);
      p.sink = 0.62 * (1 - u);
      p.a = smooth((k - 0.3) / 0.16);
      p.glow = 0.5 * (1 - smooth((k - 0.5) / 0.4));
      p.open = smooth((k - 0.08) / 0.4);
      break;
    }
    case 'water': {
      const u = smooth((k - 0.14) / 0.56);
      from(1 - smooth((k - 0.5) / 0.45));
      p.sink = 0.95 * (1 - u);
      p.a = k < 0.1 ? 0 : 1;
      p.lift = p.sink > 0.01 ? 0 : 9 * dip(k, 0.66, 0.96);
      break;
    }
    case 'ooze': {
      const u = smooth((k - 0.1) / 0.75);
      p.sy = 0.12 + 0.88 * u + 0.05 * Math.sin(k * 26) * (1 - u);
      p.sx = 1.5 - 0.5 * u - 0.04 * Math.sin(k * 26) * (1 - u);
      p.a = smooth(k / 0.2);
      p.dark = 0.8 * (1 - u);
      break;
    }
    case 'mist': {
      const u = smooth((k - 0.2) / 0.6);
      p.a = u;
      p.sx = 1 + 0.35 * (1 - u);
      p.lift = 12 * (1 - u);
      p.glow = 0.6 * (1 - smooth((k - 0.45) / 0.45));
      break;
    }
    case 'mirror': {
      const u = smooth((k - 0.26) / 0.5);
      from(0.55 * (1 - u));
      p.a = smooth((k - 0.2) / 0.25);
      p.sx = p.sy = 0.8 + 0.2 * u;
      p.glow = 0.7 * (1 - u);
      p.open = smooth(k / 0.2) * (1 - smooth((k - 0.78) / 0.22));
      break;
    }
    case 'locker': {
      const u = smooth((k - 0.26) / 0.45);
      from(0.5 * (1 - u));
      p.a = smooth((k - 0.16) / 0.14);
      p.dark = 0.75 * (1 - u);
      p.open = smooth((k - 0.08) / 0.2);
      p.lift = 10 * dip(k, 0.34, 0.68);
      break;
    }
    case 'lift': {   // 舞台のせり上がり
      const u = smooth((k - 0.08) / 0.7);
      p.sink = 0.98 * (1 - u);
      p.glow = 0.35 * (1 - u);
      break;
    }
    case 'stairs': {   // 1 段ずつ。はじめは、暗がりの中
      const n = 4, v = clamp01(k / 0.92) * n, i = Math.min(n - 1, Math.floor(v)), f = smooth((v - i) * 1.5);
      const u = clamp01((i + f) / n);
      from(1 - u);
      p.lift = (o.h ?? 0) * (1 - u) + 4 * Math.sin(Math.PI * f);
      p.a = smooth(k / 0.3);
      p.dark = 0.85 * (1 - smooth((k - 0.15) / 0.6));
      break;
    }
    case 'wake': {
      const u = outBack(clamp01(k / 0.7));
      p.sy = 0.55 + 0.45 * u;
      p.sx = 1.14 - 0.14 * u;
      p.glow = 0.5 * (1 - smooth(k / 0.8));
      break;
    }
    case 'morph': p.glow = 0.9 * (1 - smooth(k)); break;
    default: break;
  }
  return p;
}
