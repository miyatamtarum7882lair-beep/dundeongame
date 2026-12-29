// File: src/ui/domain/looks.js
// 女の子の蜜室（docs/girl-domains.md）の見た目の表：どの床・どの壁・どの置き物を、どの色で組むか。子ごとの名前と効き目は data/girlDomains.js
//   floor 床（floors.js）・deep 濃い床（floors.js の DEEP）・wall 壁（walls.js）・props 置き物（props.js。並びの順に置く）・air 舞う粒（fxShapes.js）
//   色：base 床の地・deepCol 濃い床・shine つや・wallCol 壁の地・trim ふち取り・bloom さし色。子の色（z.color）と、表の tone が、上に重なる
//   通れない壁と置き物は、立体に。歩ける床には、立った物を描かない（docs/map-look.md）
import { isHex, mix } from './kit.js';

const L = (floor, wall, props, c, more = {}) => ({ floor, wall, props, deep: 'pool', air: 'heart', base: c[0], deepCol: c[1], shine: c[2], wallCol: c[3], trim: c[4], bloom: c[5], ...more });

export const LOOKS = {
  vault: L('coins', 'gold', ['chest', 'coins', 'vase', 'chest'], ['#5a4a6a', '#c89030', '#fff0b0', '#6a4418', '#f0c050', '#ff6fa8'], { air: 'star' }),
  void: L('stars', 'night', ['crystal', 'orb', 'crystal'], ['#1c1238', '#3a1f6a', '#c8b0ff', '#1a1034', '#8a6ad0', '#ff7ab8'], { deep: 'mist', air: 'star', dim: 0.5 }),
  garden: L('grass', 'hedge', ['blossom', 'flowerbed', 'blossom', 'flowerbed'], ['#6fa85c', '#ffb0cc', '#fff0f6', '#3f7a44', '#f6d0e0', '#ff8fb8'], { deep: 'petals', air: 'petal' }),
  manor: L('parquet', 'panel', ['sofa', 'candelabra', 'teatable'], ['#8a5638', '#a83a5e', '#ffd9e6', '#7a2f4a', '#e8b860', '#ff8fb8']),
  boudoir: L('carpet', 'drape', ['bed', 'cushions', 'lamp'], ['#b8567e', '#e88fb0', '#ffe4ee', '#a84a72', '#ffd6a0', '#ff9fc4'], { deep: 'cloth' }),
  chapel: L('glass', 'gothic', ['candles', 'pew', 'bell'], ['#5a4a6e', '#8a5ab8', '#ffe6b0', '#4c4066', '#d8b86a', '#ff7ab0'], { deep: 'beam', air: 'feather' }),
  stage: L('planks', 'curtain', ['spot', 'bouquet', 'speaker'], ['#8a4f2a', '#ffdf9a', '#fff6d8', '#a01f44', '#ffd060', '#ff6fa8'], { deep: 'beam', air: 'star' }),
  steam: L('tiles', 'tiles', ['tub', 'buckets', 'tub'], ['#d8a8b8', '#ffc4d8', '#ffffff', '#c890a4', '#fff0f4', '#ff8fb0'], { deep: 'mist', air: 'bubble' }),
  throne: L('royal', 'banner', ['pillar', 'candelabra', 'pillar'], ['#8c1438', '#5a0a24', '#ffe6a0', '#4a1a3c', '#f0c060', '#ff7a9e'], { deep: 'beam' }),
  club: L('neon', 'neon', ['speaker', 'sofa', 'neonsign'], ['#2a1838', '#ff4fa3', '#9ff0ff', '#241430', '#ff6fd0', '#7ae0ff'], { deep: 'beam', dim: 0.4 }),
  lace: L('lace', 'lacewall', ['dressform', 'spools', 'lamp'], ['#4a2038', '#d8a0b8', '#ffeaf2', '#5a2a48', '#f4c8d8', '#ff8fb8'], { deep: 'cloth' }),
  casino: L('felt', 'panel', ['chips', 'slot', 'cards'], ['#1f6a4c', '#c8304a', '#fff0b0', '#5a1f3a', '#f0c050', '#ff5f8a'], { deep: 'beam', air: 'card' }),
  lab: L('labtiles', 'potions', ['cauldron', 'crates', 'flask'], ['#4a4a6a', '#7ae0b0', '#dcfff0', '#3c3658', '#a88ad8', '#ff8fd0'], { deep: 'goo', air: 'bubble' }),
  nursery: L('quilt', 'stripes', ['blocks', 'plush', 'cushions'], ['#f4b8cc', '#ffd8e6', '#ffffff', '#f0a8c0', '#ffffff', '#ffd06a'], { deep: 'cloth', air: 'star' }),
  alley: L('brick', 'brick', ['crates', 'lamppost', 'barrel'], ['#5e4a52', '#3a2c38', '#ffd0a0', '#7a4a48', '#c8a080', '#ff7aa8'], { deep: 'mist', dim: 0.35 }),
  witch: L('sigil', 'potions', ['cauldron', 'candles', 'books'], ['#38284e', '#8a4ad0', '#e8c8ff', '#33234a', '#b088e8', '#ff7ad0'], { deep: 'goo', air: 'star', dim: 0.3 }),
  heaven: L('cloud', 'cloud', ['cloudpuff', 'whitepillar', 'cloudpuff'], ['#e4ecff', '#ffe0ee', '#ffffff', '#dfe6ff', '#f8dc9a', '#ffb0d0'], { deep: 'mist', air: 'feather' }),
  mirror: L('gloss', 'mirror', ['standmirror', 'dressform', 'standmirror'], ['#6a5a8a', '#b8d0f0', '#ffffff', '#5a466e', '#e8c070', '#ff8fc0'], { deep: 'beam', air: 'star' }),
  goo: L('goo', 'goo', ['goosplash', 'gooblob', 'goosplash'], ['#2a1830', '#0e0614', '#ff9fd0', '#221228', '#6a3a78', '#ff5fa8'], { deep: 'goo', air: 'bubble', dim: 0.25 }),
  pool: L('water', 'tiles', ['floatring', 'buckets', 'floatring'], ['#58b8d8', '#2a84b8', '#eaffff', '#8ac8dc', '#ffffff', '#ff8fb0'], { deep: 'water', air: 'bubble' }),
  gym: L('court', 'gym', ['vault', 'ballcart', 'hurdle'], ['#d09a58', '#ffd890', '#fff4d8', '#a87444', '#f0e0c0', '#ff6f90'], { deep: 'beam', air: 'star' }),
  office: L('officecarpet', 'panel', ['desk', 'papers', 'plant'], ['#4a4a62', '#e8e4f4', '#ffffff', '#403a58', '#c0b0d8', '#ff8fb8'], { deep: 'paper', air: 'note' }),
  rubber: L('rubber', 'rubber', ['rubbercube', 'gooblob', 'rubbercube'], ['#241c2c', '#0c0810', '#ffd0ea', '#1e1626', '#6a4a7a', '#ff5fb0'], { deep: 'goo', dim: 0.3 }),
  shrine: L('path', 'fence', ['lantern', 'emarack', 'lantern'], ['#8a7a80', '#d84a5a', '#fff0d8', '#c03a40', '#ffe0a0', '#ff8fa8'], { deep: 'charm', air: 'petal' }),
  train: L('train', 'train', ['pole', 'seat', 'pole'], ['#6a7088', '#3a3e58', '#e8f4ff', '#c8ccd8', '#ff9fc0', '#ffd860'], { deep: 'beam', dim: 0.25 }),
  classroom: L('school', 'board', ['schooldesk', 'globe', 'schooldesk'], ['#b98452', '#8a5a34', '#fff8e8', '#e8d8b8', '#8a5a34', '#ff8fa8'], { deep: 'charm', air: 'note' }),
  cell: L('flag', 'bars', ['cage', 'chainpost', 'barrel'], ['#4e4658', '#2c2434', '#ffc8e0', '#3e3648', '#8a7e98', '#ff6fa8'], { deep: 'mist', air: 'chain', dim: 0.4 }),
  rain: L('wet', 'brick', ['lamppost', 'umbrella', 'postbox'], ['#3c4058', '#1e2440', '#b8d8ff', '#4a4058', '#a898c0', '#ff8fb8'], { deep: 'water', air: 'drop', dim: 0.35 }),
  deck: L('planks', 'ship', ['barrel', 'mast', 'chest'], ['#a8743c', '#6a4420', '#fff0d0', '#7a4a24', '#f0d090', '#ff7a90'], { air: 'star' }),
  moon: L('silver', 'night', ['rock', 'pine', 'rock'], ['#5a7a9a', '#a8d0f0', '#ffffff', '#1c2648', '#c0d8ff', '#ffb0d8'], { deep: 'water', air: 'star', dim: 0.35 }),
  infirmary: L('tiles', 'curtainwhite', ['clinicbed', 'cabinet', 'clinicbed'], ['#e0ecee', '#ffd0e0', '#ffffff', '#dfeef0', '#ff9fb8', '#ff7a9e'], { deep: 'cloth', air: 'cross' }),
  washitsu: L('tatami', 'shoji', ['cushions', 'andon', 'bonsai'], ['#a8b070', '#5a5a3a', '#fff8d8', '#6a4428', '#f4ead0', '#ff8fa0'], { deep: 'ink', air: 'petal' }),
  beach: L('sand', 'reed', ['parasol', 'palm', 'sandcastle'], ['#f0d8a0', '#dcb070', '#fffae8', '#d0a860', '#ff8f70', '#ff6f90'], { deep: 'sand', air: 'star' }),
  cafe: L('checker', 'stripes', ['cafetable', 'cakestand', 'cafetable'], ['#f8d0dc', '#c88a9a', '#ffffff', '#f4a8c0', '#fff4e0', '#ff7aa8'], { deep: 'cloth' }),
  candy: L('biscuit', 'wafer', ['lollipop', 'cupcake', 'candycane'], ['#e8b878', '#ff9fc4', '#ffffff', '#f0c890', '#ff8fb8', '#8fe0d8'], { deep: 'goo', air: 'star' }),
  library: L('darkwood', 'books', ['books', 'ladder', 'lamp'], ['#5a3a34', '#33201e', '#ffe0b0', '#4a2c28', '#c09060', '#ff8fa8'], { deep: 'mist', air: 'note', dim: 0.3 })
};

const cache = new WeakMap();
/** その蜜室（map.domains の 1 つ）の見た目：表の色に、子の色と tone を重ねたもの */
export function lookOfZone(z) {
  let P = cache.get(z);
  if (P) return P;
  const K = LOOKS[z.look] ?? LOOKS.void, t = z.tone ?? {}, col = isHex(z.color) ? z.color : '#ff8fc0';
  P = { ...K, col, glow: isHex(z.glow) ? z.glow : '#ffd6ec', base: t.base ?? mix(K.base, col, 0.12), deepCol: t.deep ?? mix(K.deepCol, col, 0.14), shine: t.shine ?? K.shine, bloom: t.bloom ?? mix(K.bloom, col, 0.3), wallCol: t.base ? mix(K.wallCol, t.base, 0.4) : mix(K.wallCol, col, 0.14), trim: K.trim, ink: Boolean(t.ink) };
  cache.set(z, P);
  return P;
}
