// File: src/ui/relief/styles.js
// 高台・段・梯子の作り（2026-12-27）：マップごとの材料と色。reliefStyleOf(map, kind, special) で引く
//   face：面の絵（faceArt.js の kind と色）
//   cope：上のふち石 { top 上の面・front 前の面・joint 目地の間隔（1 マスに何個）・h 前の面の高さ・band 上の面の幅・out せり出し・line 細い飾りの線・grass 草のふち }
//   stair：段 { kind stone 石・wood 板・metal 鉄・log 丸太・tile タイル、tread 踏み面・riser 蹴上げ・nose 段鼻・run 絨毯の色・trim 絨毯のふち・glow 段の下の光 }
//   ladder：梯子の柱と横木／deck：高い所の床（無ければ、その階の床の絵）／section：溶けた壁の切り口の色（漆喰・コンクリート・土壁の建物。無ければ、面の石から）
import { reliefFaceArt } from '../realism/reliefFace.js';
import { reliefDressOf } from '../../data/reliefDress.js';

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** 2 つの色のあいだ（#rrggbb。k：0〜1） */
export function mix(a, b, k) {
  const A = hex(a), B = hex(b);
  return `#${A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('')}`;
}
const light = (c, k) => mix(c, '#ffffff', k), dark = (c, k) => mix(c, '#0a0212', k);
/** 1 つの色から、石 4 個ぶんの色むら */
const stones = (c, k = 0.09) => [c, dark(c, k), light(c, k), dark(c, k * 2)];

const GOLD = '#d9b45a', BRASS = '#c79a4a';
const cope = (top, o = {}) => ({ top, front: dark(top, 0.34), joint: 2, h: 7, band: 8, out: 3, line: null, ...o });
const stoneStair = (c, o = {}) => ({ kind: 'stone', tread: c, riser: dark(c, 0.46), nose: light(c, 0.42), ...o });
const woodStair = (c, o = {}) => ({ kind: 'wood', tread: c, riser: dark(c, 0.5), nose: light(c, 0.3), ...o });
const metalStair = (c, o = {}) => ({ kind: 'metal', tread: c, riser: dark(c, 0.55), nose: light(c, 0.35), ...o });
const carpet = (run, trim = GOLD) => ({ run, trim });
const LADDER = { rail: '#946240', rung: '#d2a066', kind: 'wood' };
const IRON_LADDER = { rail: '#5c5870', rung: '#aaa4bc', kind: 'iron', hook: '#8a86a0' };
const BRASS_LADDER = { rail: '#8a6a34', rung: '#e0b45c', kind: 'brass', hook: '#e8c878' };

const wood = (c) => ({ kind: 'plank', stones: stones(c, 0.12), beam: dark(c, 0.3) });
const panel = (c, o = {}) => ({ kind: 'panel', base: c, panel: mix(dark(c, 0.16), '#7a2a5a', 0.1), post: light(c, 0.1), gold: GOLD, heart: true, ...o });
const marble = (c, o = {}) => ({ kind: 'marble', base: c, vein: dark(c, 0.28), dark: dark(c, 0.2), flute: light(c, 0.12), gold: GOLD, ...o });
const iron = (c, o = {}) => ({ kind: 'iron', stones: stones(c, 0.1), rivet: light(c, 0.45), ...o });
const brick = (c, o = {}) => ({ kind: 'brick', stones: stones(c, 0.13), mortar: dark(c, 0.55), ...o });
const rubble = (c, o = {}) => ({ kind: 'rubble', stones: stones(c, 0.1), mortar: dark(c, 0.68), ...o });
const ashlar = (c, o = {}) => ({ kind: 'ashlar', stones: stones(c, 0.09), mortar: dark(c, 0.5), ...o });
const tiles = (c, band, o = {}) => ({ kind: 'tiles', stones: stones(c, 0.05), mortar: dark(c, 0.26), band, band2: light(band, 0.25), foot: 0.35, ...o });
const velvet = (c, o = {}) => ({ kind: 'velvet', base: c, hi: light(c, 0.32), dark: dark(c, 0.45), gold: GOLD, ...o });
const concrete = (c, o = {}) => ({ kind: 'concrete', base: c, ...o });
const LEAF = ['#3f7a3a', '#2f6430', '#58964a'];

// ---- ステージ 1（石の地下迷宮） ----
/** いまある面の絵（realism/reliefFace.js：切り石・荒い石・タイル・本棚）を使う */
const old = (look, T, RH) => ({ kind: 'tiled', src: () => reliefFaceArt(look, T, RH), foot: 0.35, under: 0.6 });
const DUNGEON = {
  stone: { cope: cope('#8f7cb4'), stair: stoneStair('#8a7aa8') },
  prison: { cope: cope('#6e6880', { joint: 3, h: 8 }), stair: stoneStair('#6c667c', { worn: true }), ladder: IRON_LADDER },
  bath: { deck: { kind: 'tile', c: ['#e6cedb', '#f0dce6', '#dcc0cf'], line: '#b08a9c' }, cope: cope('#f0dce8', { line: '#e8a0c4' }), stair: { kind: 'tile', tread: '#e8d2de', riser: '#b890a8', nose: '#fff4fa' } },
  library: { deck: { kind: 'wood', c: ['#8a6038', '#7a5230', '#96683e'], line: '#3a2212' }, cope: cope('#9a6c42', { joint: 1, line: '#d9a860' }), stair: woodStair('#a87848') },
  aqueduct: { deck: { kind: 'tile', c: ['#5a6e7a', '#647a86', '#50636e'], line: '#24323a' }, cope: cope('#9fb6be'), trimTo: '#2f434d', stair: stoneStair('#8097a0', { worn: true }) },   // 2026-12-31
  fungus: { face: rubble('#6b6052', { moss: '#4c7a68' }), cope: cope('#978872', { joint: 0 }), stair: stoneStair('#85786a', { worn: true }) },
  boss: { cope: cope('#a48fcc', { line: '#d9b45a' }), stair: stoneStair('#9886ba', carpet('#a02a5e')) },
};
/** 2 階の回廊の床と手すりの台（桃色の大理石） */
const BALCONY = { face: marble('#d6a4bc', { base: '#c48aa8' }), cope: cope('#f6dce8', { line: GOLD, h: 8 }), stair: stoneStair('#e2c2d2', carpet('#b43a70')) };

// ---- ステージ 2（草原）：面の土は meadowCave.earthFaceArt。ふちは、垂れる草 ----
const MEADOW = {
  meadow: { cope: { grass: ['#5fa648', '#3f7e36', '#86cc5c'], out: 2, band: 9 }, stair: { kind: 'log', tread: '#9a7a50', riser: '#5e4226', nose: '#c8a070' } },
  forest: { cope: { grass: ['#3f7a46', '#28552f', '#6aa35e'], out: 2, band: 9, leaf: '#b0803a' }, stair: { kind: 'log', tread: '#6e5a3e', riser: '#46331f', nose: '#a08058' } },
  riverside: { cope: { grass: ['#5c9a58', '#386c40', '#8cc67e'], out: 2, band: 9 }, stair: stoneStair('#8f949e', { worn: true }) },
  // 風車の丘＝野の石を積んだ石垣／苔むした遺跡＝苔のついた切り石（2026-12-31）
  windmill: { face: rubble('#a39679', { moss: '#7f9a4e' }), cope: { grass: ['#86a844', '#5c7a30', '#c4d470'], out: 2, band: 9, h: 0 }, stair: stoneStair('#b0a48c', { worn: true }) },
  ruins: { face: ashlar('#8b9286', { moss: '#5f8a4a' }), cope: { grass: ['#5c9a58', '#386c40', '#8cc67e'], out: 2, band: 9, h: 0 }, stair: stoneStair('#a2a898', { worn: true }) },
  flowerField: { cope: { grass: ['#6aa84c', '#41803a', '#9ad068'], out: 2, band: 9, flower: ['#ff9cc8', '#ffe08a', '#ffffff'] }, stair: { kind: 'log', tread: '#b08e62', riser: '#74532f', nose: '#dcb888' } },
};

// ---- ステージ 3（繁華街） ----
const NEON_PINK = ['#ff7ad0', 'rgba(255,90,190,0.42)'], NEON_BLUE = ['#7ad8ff', 'rgba(90,180,255,0.40)'];
const DISTRICT = {
  plaza: { face: ashlar('#6e6684'), cope: cope('#a49cbc'), stair: stoneStair('#9a94b0') },
  arcade: { section: '#6f6478', face: ashlar('#7a6e88'), cope: cope('#b4a8c4'), stair: stoneStair('#a89cb8') },   // アーケード通り（2026-12-31）
  rooftop: { section: '#5c5a6e', face: concrete('#565a72', { neon: NEON_BLUE }), cope: cope('#8c92ac', { joint: 1, line: '#7ad8ff', glow: 'rgba(90,180,255,0.35)' }), stair: metalStair('#6a7090', { glow: '#7ad8ff' }), ladder: IRON_LADDER },   // 屋上のネオン（2026-12-31）
  rain: { face: concrete('#54566a', { neon: NEON_BLUE }), cope: cope('#84889e', { joint: 1 }), stair: stoneStair('#7c8096', { nose: '#e8d860', safety: true }) },
  slum: { deck: { kind: 'wood', c: ['#6e5444', '#7d6150', '#644a3a'], line: '#2c1c14' }, face: brick('#7a5248', { ivy: 0 }), cope: cope('#8a8074', { joint: 3 }), stair: metalStair('#8a6450') },
  club: { deck: { kind: 'tile', c: ['#3c2a58', '#46326a', '#342450'], line: '#1a0e2a' }, face: iron('#4a3e5e', { neon: NEON_PINK, pipe: '#6a5a86', glow: 'rgb(255,110,210)' }), cope: cope('#6e5e8e', { joint: 1, line: '#ff7ad0', glow: 'rgba(255,90,190,0.35)' }), stair: metalStair('#5e5278', { glow: '#ff7ad0' }), ladder: IRON_LADDER },
  tavern: { deck: { kind: 'wood', c: ['#8a5a34', '#96643c', '#7c4e2c'], line: '#341a0c' }, face: wood('#7a5030'), cope: cope('#a87444', { joint: 1 }), stair: woodStair('#a06e40') },
  // 東洋の町（2026-12-28）
  onsen: { section: '#6a5946', face: ashlar('#6c665e', { base: '#6c665e' }), cope: cope('#948c80', { joint: 2 }), stair: stoneStair('#8f877c', { worn: true }) },
  inn: { section: '#66533f', deck: { kind: 'wood', c: ['#96704a', '#a27a52', '#8a6440'], line: '#3a2414' }, face: wood('#6a4a30'), cope: cope('#a47a50', { joint: 1, line: '#d8b070' }), stair: woodStair('#96704a') },
  apothecary: { section: '#5f4d3b', deck: { kind: 'wood', c: ['#8a6a48', '#967452', '#7c5e3e'], line: '#33200f' }, face: wood('#5e4430'), cope: cope('#8c6a4a', { joint: 1 }), stair: woodStair('#8a6a48') },
  sakura: { section: '#65574a', face: rubble('#7e7a78', { moss: '130,160,90' }), cope: cope('#a8a49e', { joint: 3 }), stair: stoneStair('#a09c96', { worn: true }) },
  lakeside: { section: '#6d5b46', deck: { kind: 'wood', c: ['#b89468', '#c4a076', '#a8855a'], line: '#5a3e24' }, face: wood('#8a6a4a'), cope: cope('#b89468', { joint: 1 }), stair: woodStair('#b08c60') },
  bamboo: { section: '#2f4a30', face: rubble('#6e7468', { moss: '110,160,84' }), cope: cope('#98a08c', { joint: 3 }), stair: stoneStair('#90988a', { worn: true }) },   // 竹林の小道（2026-12-31）
  festival: { section: '#3a3230', face: rubble('#7e7a78', { moss: '110,140,84' }), cope: cope('#a8a49e', { joint: 3 }), stair: stoneStair('#a09c96', { worn: true }) },
  pavilion: { section: '#5e5249', face: rubble('#7a767e'), cope: cope('#a49ea8', { joint: 3 }), stair: stoneStair('#a09aa4') },
  // サキュバス学園（2026-12-28）
  classWing: { section: '#75695a', deck: { kind: 'wood', c: ['#b8946a', '#c4a078', '#aa865c'], line: '#5e4228' }, face: panel('#a88a68', { panel: '#94785a', heart: false, gold: '#e0c090' }), cope: cope('#d8c4a4', { joint: 1 }), stair: woodStair('#c4a478') },
  clinicLab: { section: '#6f757e', deck: { kind: 'tile', c: ['#eef3f8', '#e2eaf2', '#f8fbfe'], line: '#b4c4d2' }, face: tiles('#dfe7ee', '#ff9cc8'), cope: cope('#f2f7fb', { joint: 2 }), stair: { kind: 'tile', tread: '#dbe4ec', riser: '#96a6b6', nose: '#ffffff' } },
  gymField: { section: '#7a7266', deck: { kind: 'wood', c: ['#d2a26a', '#deae76', '#c4945c'], line: '#6e4824' }, face: wood('#b88450'), cope: cope('#e0b47c', { joint: 1, line: '#ff9cc8' }), stair: woodStair('#cc9a62') },
  poolBeach: { section: '#737c85', deck: { kind: 'tile', c: ['#e8f4f6', '#dceef2', '#f6fcfe'], line: '#9cc8d4' }, face: tiles('#cfeaf0', '#5ac0d8'), cope: cope('#f4fafc', { joint: 2, line: '#ff9cb0' }), stair: { kind: 'tile', tread: '#d8eef2', riser: '#86b4c0', nose: '#ffffff' } },
  canteen: { section: '#6b6152', deck: { kind: 'wood', c: ['#cc9a60', '#d8a66c', '#be8c52'], line: '#684220' }, face: wood('#b07c4a'), cope: cope('#e2b67e', { joint: 1 }), stair: woodStair('#c8955c') },
  bookMusic: { section: '#66503f', deck: { kind: 'wood', c: ['#7a4a34', '#86543c', '#6e402c'], line: '#2c140c' }, face: { kind: 'tiled', books: true }, cope: cope('#8a5638', { joint: 1, line: GOLD }), stair: woodStair('#8a5a3c', carpet('#8a1e3c')), ladder: BRASS_LADDER },
  dormShrine: { section: '#86685a', face: rubble('#86827a', { moss: '120,156,84' }), cope: cope('#b0aca2', { joint: 3 }), stair: stoneStair('#a8a49a', { worn: true }) },
  councilRoom: { section: '#573a2e', face: panel('#5a3024'), cope: cope('#c89a5a', { joint: 1 }), stair: woodStair('#8a5434', carpet('#a81e3c')) },
  casino: { face: velvet('#7a1436'), cope: cope('#d8b060', { joint: 1, front: '#8a6424' }), stair: stoneStair('#d8c4b0', carpet('#a81c44')) }
};

// ---- ステージ 4（夢見の屋敷）：部屋の種類ごと ----
const MANSION = {
  hall: { face: panel('#6a2c4c'), cope: cope('#f0dce6', { line: GOLD }), stair: stoneStair('#e6cfda', carpet('#a02a56')) },
  bath: { face: tiles('#eadfea', '#e88ab4'), cope: cope('#fbf2f8', { line: '#e8b8d0' }), stair: { kind: 'tile', tread: '#ece2ee', riser: '#b8a8bc', nose: '#ffffff' } },
  shrine: { face: rubble('#8a8478', { moss: '110,150,80' }), cope: cope('#b4ad9e', { joint: 3 }), stair: stoneStair('#b0a99c', { worn: true }) },
  lab: { face: iron('#4a4468', { pipe: '#8a7ab4', glow: 'rgb(196,130,255)' }), cope: cope('#8a80ae', { joint: 1, line: '#c48aff' }), stair: metalStair('#6e6690', { glow: '#c48aff' }), ladder: IRON_LADDER },
  library: { face: { kind: 'tiled', books: true }, cope: cope('#9a6438', { joint: 1, line: GOLD }), stair: woodStair('#a06a3c', carpet('#7a2a3a')), ladder: BRASS_LADDER },
  garden: { face: brick('#8a7470', { ivy: 1, leaf: LEAF, bloom: '#ff9cc8' }), cope: cope('#cfc8c0', { joint: 3 }), stair: stoneStair('#bdb5ae') },
  greenhouse: { face: brick('#7e8a78', { ivy: 0.7, leaf: LEAF }), cope: cope('#cdd8c8', { joint: 2 }), stair: metalStair('#6e8a74') },
  ballroom: { face: marble('#e8d6c4'), cope: cope('#fbf0e0', { line: GOLD, h: 8 }), stair: stoneStair('#ecdccb', carpet('#a81e48')) },
  music: { face: panel('#54386e', { panel: '#48306a' }), cope: cope('#d8c8ec', { line: GOLD }), stair: woodStair('#8a5c40', carpet('#6a3a8a')) },
  chapel: { face: ashlar('#8c84a4', { arch: '#4a4066' }), cope: cope('#cec6e0', { line: GOLD }), stair: stoneStair('#bcb4d0', carpet('#7a2c66')) },
  punish: { face: rubble('#5a4654'), cope: cope('#7e6476', { joint: 3 }), stair: stoneStair('#74606c', { worn: true }), ladder: IRON_LADDER },
  kitchen: { face: tiles('#e8e2da', '#d88a6a', { foot: 0.45 }), cope: cope('#b98a58', { joint: 1 }), stair: { kind: 'tile', tread: '#d8d0c6', riser: '#9a8c80', nose: '#fff8ee' } },
  laundry: { face: tiles('#dce6ee', '#8ab4d8'), cope: cope('#f2f6fa', { joint: 2 }), stair: { kind: 'tile', tread: '#d4dee8', riser: '#8c9cac', nose: '#ffffff' } },
  portrait: { face: panel('#6a2438', { panel: '#5a1c30' }), cope: cope('#c89a5a', { joint: 1, front: '#8a6430' }), stair: woodStair('#8a5434', carpet('#8a1e3c')) },
  clock: { face: iron('#5c5250', { gear: BRASS, stones: stones('#5a5058', 0.1) }), cope: cope('#b08a4a', { joint: 1, front: '#6e5228' }), stair: metalStair('#8a7450'), ladder: BRASS_LADDER },
  dining: { face: panel('#4e2a44', { heart: false }), cope: cope('#ecd8d0', { line: GOLD }), stair: stoneStair('#e0ccc8', carpet('#7a1a3a')) },
  throne: { face: velvet('#9a2a62'), cope: cope('#f8dce8', { line: GOLD, h: 9 }), stair: stoneStair('#f0d4e2', carpet('#c02a6a')) },
};
MANSION.dorm = MANSION.hall;

// ---- ステージ 5（淫魔城）：部屋の種類ごと。色は data/castleMaps.js の pal から ----
const CASTLE = {
  bedchamber: (p) => ({ face: velvet(p.face), cope: cope('#f4c8dc', { line: GOLD }), stair: stoneStair('#d8a8c0', carpet(p.stair.tread)) }),
  mirror: (p) => ({ face: marble('#b4a8dc', { dark: p.face }), cope: cope('#ece4ff', { line: '#c9b8ff' }), stair: stoneStair(p.stair.tread, { nose: '#ffffff' }) }),
  bath: (p) => ({ face: tiles('#c4d8ea', p.stair.riser), cope: cope(p.edge), stair: { kind: 'tile', tread: p.stair.tread, riser: p.stair.riser, nose: '#f0fbff' } }),
  treasury: (p) => ({ face: marble('#c89c44', { gold: '#ffe9a0', vein: '#8a6420', flute: '#e8c46a', dark: p.side }), cope: cope('#ffe08a', { front: '#a87c28', line: '#fff6cc' }), stair: stoneStair(p.stair.tread) }),
  dungeon: (p) => ({ face: rubble('#544c5c'), cope: cope('#7a7088', { joint: 3 }), stair: stoneStair(p.stair.tread, { worn: true }), ladder: IRON_LADDER }),
  incense: (p) => ({ face: panel('#6a2e5e', { panel: p.side }), cope: cope('#e8b8d4', { line: GOLD }), stair: stoneStair('#c890b0', carpet(p.stair.tread)) }),
  classroom: (p) => ({ face: panel('#6e4e3a', { panel: '#5a3e2e', heart: false, gold: '#b08a50' }), cope: cope('#a87c54', { joint: 1 }), stair: woodStair(p.stair.tread) }),
  flesh: (p) => ({ face: velvet(p.face, { gold: '#ffb3c6' }), cope: cope('#ffb8cc', { joint: 1, front: '#a83a5a' }), stair: stoneStair(p.stair.tread, { nose: '#ffd0dc' }) }),
  garden: (p) => ({ face: brick('#7a6c74', { ivy: 1, leaf: LEAF, bloom: '#ff9cc8' }), cope: cope('#d0c8cc', { joint: 3 }), stair: stoneStair(p.stair.tread) }),
  banquet: (p) => ({ face: panel(p.face), cope: cope('#e8c8b8', { line: '#ffb020' }), stair: stoneStair('#dcc0b8', carpet('#a02a40')) }),
  milking: (p) => ({ face: iron('#5c4e58', { pipe: '#a87a94', glow: 'rgb(255,140,200)' }), cope: cope('#a48a98', { joint: 1, line: p.edge }), stair: metalStair(p.stair.tread, { glow: '#ff9cd0' }), ladder: IRON_LADDER }),
};
/** 淫魔城の大階段・1 階：深紅の絨毯と、金のふちの大理石 */
const GRAND = { face: marble('#b890a4', { base: '#a87c94', dark: '#5a2440' }), cope: cope('#f8e0ea', { line: '#ffd36b', h: 9 }), stair: stoneStair('#ecd0dc', carpet('#b81e4c', '#ffd36b')) };

const sections = new WeakMap();
const MASONRY = new Set(['ashlar', 'rubble', 'tiled']);   // コンクリートの建物（雨の裏通り）の中は、れんが
/** 溶けた壁の切り口に見せる、壁の中の積み方（ui/view/cutRow.js。2026-12-31）。色は、その階の高い所の面と同じ仲間 */
export function sectionOf(st) {
  let s = sections.get(st);
  if (s) return s;
  if (st.section) { s = { id: st.id, kind: 'solid', base: st.section, line: light(st.section, 0.3), deep: true }; sections.set(st, s); return s; }   // 学園（2026-12-31）：漆喰とコンクリートの中のつまった壁。石やれんがの積み方は見せない
  const c = dark(st.face?.stones?.[0] ?? st.face?.base ?? st.cope?.front ?? '#5c4b78', 0.12);
  s = { id: st.id, kind: MASONRY.has(st.face?.kind) && !st.shelves ? 'rubble' : 'brick', stones: stones(c, 0.11), mortar: dark(c, 0.6), line: light(c, 0.34) };
  sections.set(st, s);
  return s;
}

const SPARE = { dungeon: 'dungeon:stone', meadow: 'meadow:meadow', city: 'city:plaza', mansion: 'mansion:hall', castle: 'grand' };   // 表に無いマップの仕上げ
const cache = new Map();
/**
 * そのマスの、高い所の作り。kind：dungeon・meadow・city・mansion・brothel／theme：淫魔城の部屋の種類とその色（{ id, pal }）
 *   special：balcony 桃色の回廊・shrine 狐の社・bath 大浴場・hall 大階段（null なら、その階の作り）
 */
export function reliefStyleOf(map, kind, { special = null, theme = null, look = null, T = 64, RH = 30 } = {}) {
  const k = special === 'balcony' ? 'balcony' : special === 'hall' ? 'grand' : special ? `mansion:${special}`
    : kind === 'mansion' ? `mansion:${map.mansionLook}` : kind === 'brothel' ? `castle:${theme?.id ?? ''}` : kind === 'city' ? `city:${map.terrain}` : `${kind}:${map.terrain}`;
  const key = `${k}:${RH}`;
  let st = cache.get(key);
  if (st) return st;
  const [set, id] = k.split(':');
  st = k === 'balcony' ? BALCONY : k === 'grand' ? GRAND
    : set === 'mansion' ? MANSION[id] ?? MANSION.hall
      : set === 'castle' ? CASTLE[id]?.(theme.pal) ?? GRAND
        : set === 'city' ? DISTRICT[id] ?? DISTRICT.plaza
          : set === 'meadow' ? { ...(MEADOW[id] ?? MEADOW.meadow), terrain: id, rh: RH }
            : { ...(DUNGEON[id] ?? DUNGEON.stone), face: DUNGEON[id]?.face ?? (look ? old(look, T, RH) : ashlar('#56476e')) };
  if (st.face?.books) st = { ...st, shelves: true, face: old({ face: 'books', stone: ['#6e4a2e'], mortar: '#24160c' }, T, RH) };
  st = { ladder: LADDER, ...st, id: key, dress: reliefDressOf(k) ?? reliefDressOf(SPARE[set]) };   // dress：柱形・手すり・くぼみ（2026-12-28。data/reliefDress.js）
  cache.set(key, st);
  return st;
}
