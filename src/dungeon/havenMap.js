// File: src/dungeon/havenMap.js
// ボス戦の前のセーフティルームの地図（2026-12-30。docs/safe-room.md）：拠点と同じ、星空の海に浮かぶ白い石の小島。形は 1 つ（下の図。1 文字が 1 マス）
//   着くのは南のはし（北を向く）。北のはしに、ボスの間への門（門のマスは階段あつかい：乗って E で進む）。着いてから門まで 9 歩
//   まん中に、星の火（休む所）。そのまわりに用事を 4 つ：西に 武器の棚・レベルもどし薬、東に 補充の箱・行商ちゃん
//   描くのは拠点の浮島の部品（ui/isle/・ui/baseFixtures3d.js。map.look === 'isle'）。空の色は data/havens.js（map.camp.mood）
//   この地図を始める・用事をする：dungeon/explore/haven.js
import { TILE, DECO } from './tiles.js';

/** . 雲の海（歩けない）・# 白い石の床・= みがいた石の道・* 星の花の花壇（歩ける）。まん中の縦の道は x = 9 */
const ISLET = [
  '...................',
  '...................',
  '.....#########.....',
  '....####===####....',   // 門
  '....#*###=###*#....',
  '.....####=####.....',
  '...######=######...',
  '..#####=====#####..',   // 武器の棚・補充の箱
  '..#####=###=#####..',   // 星の火
  '..#####=====#####..',   // レベルもどし薬・行商ちゃん
  '...######=######...',
  '....*####=####*....',
  '.....###===###.....',   // 着く場所
  '......#######......',
  '...................',
  '...................'
];
const W = ISLET[0].length;
const H = ISLET.length;

export const HAVEN_START = { x: 9, y: 12 };
export const HAVEN_GATE = { x: 9, y: 3 };
const FIRE = { x: 9, y: 8 };
/** 用事のある所（置き物の種類 → マス）。名前と絵は、拠点の同じ置き物と同じ（薬の名前だけ、下の HAVEN_NAMES） */
export const HAVEN_PROPS = {
  weaponRack: { x: 4, y: 7 },
  levelPotion: { x: 5, y: 10 },
  supplyBox: { x: 14, y: 7 }
};
/** 拠点の置き物と、効き目がちがう物の名前（2027-01-01）：拠点の「ちからもどし薬」は、レベルとウェブ。ここの薬は、この冒険で吸われたレベルだけ */
export const HAVEN_NAMES = { levelPotion: 'レベルもどし薬' };
/** 向いたときの案内（ui/mainOverlays.js の名札） */
export const HAVEN_HINTS = { weaponRack: '武器を持ちかえる', levelPotion: '吸われたレベルを戻す', supplyBox: '道具を補充する' };
/** 行商ちゃんの店（2026-12-31：1 マス西へ。補充の箱が、うしろに隠れていた） */
export const HAVEN_SHOP = { x: 12, y: 10 };
/** 島の上（柵の内）：1 つの部屋 */
const HAVEN_ROOM = { x: 2, y: 2, w: 15, h: 12 };

/** 飾り（どれも 1 マス。足もとは通れない） */
const DECOR = [
  ['lamp', 6, 3], ['lamp', 12, 3],              // 門の両わき
  ['bench', 6, 8], ['bench', 12, 8],            // 星の火のほうを向いた長椅子
  ['starTree', 2, 8], ['starTree', 16, 8],
  ['planter', 7, 12], ['planter', 11, 12],      // 着く場所の両わき
  ['lamp', 3, 10], ['lamp', 15, 10],
  ['trunks', 14, 11]                            // 行商ちゃんの荷
];

/**
 * セーフティルームの地図を作る
 * @param {{ mood?: object|null, gate?: object }} o mood：空と光の色（data/havens.js の 1 行）・gate：門の絵に要る値（color・name）
 */
export function generateHavenMap({ mood = null, gate = {} } = {}) {
  const tiles = new Uint8Array(W * H);
  const deco = new Uint8Array(W * H);
  const at = (x, y) => y * W + x;
  const LOOK = { '.': DECO.VOID, '#': DECO.NONE, '=': DECO.PATH, '*': DECO.FLOWER };
  ISLET.forEach((row, y) => [...row].forEach((c, x) => {
    tiles[at(x, y)] = c === '.' ? TILE.WALL : TILE.FLOOR;
    deco[at(x, y)] = LOOK[c];
  }));
  const structures = [];
  const solid = (kind, x, y) => {
    structures.push({ kind, x, y, w: 1, h: 1 });
    tiles[at(x, y)] = TILE.WALL;
    deco[at(x, y)] = DECO.CAMP;
  };
  solid('starfire', FIRE.x, FIRE.y);
  for (const [kind, x, y] of DECOR) solid(kind, x, y);
  tiles[at(HAVEN_GATE.x, HAVEN_GATE.y)] = TILE.STAIRS;   // 門：乗って進む（いつもの階段と同じ操作。図も、くじの子も、そのまま階段として扱える）
  // 門の絵：拠点の淫魔城の門と同じ、王冠のついた大きなアーチ（ボスの間なので）。ハートは 1 つ、いつも灯っている
  const door = { kind: 'door', x: HAVEN_GATE.x, y: HAVEN_GATE.y, camp: true, open: true, cleared: false, final: true, lit: 1, need: 1, ...gate };
  return {
    w: W, h: H, tiles, deco, rooms: [{ ...HAVEN_ROOM }], start: { ...HAVEN_START }, stairs: { ...HAVEN_GATE },
    enemySpawns: [], specialTiles: [], stageId: null, look: 'isle', haven: true,
    props: Object.entries(HAVEN_PROPS).map(([kind, q]) => ({ kind, ...q, camp: true, haven: true })),
    camp: { structures, circles: [], fire: { ...FIRE }, fixtures: [door], home: { ...HAVEN_START }, gaps: [], mood }
  };
}
