// File: src/ui/cityFaces.js
// 街のマップのうち、壁の絵を自分で持つ物（2026-12-31）：マップの名前 → その絵を返す関数
//   ui/district3d.js の壁の箱が、いちばん先にここを見る。無ければ、これまでの絵（districtWalls.js・districtRooms.js・学園・水の都）
//   絵は、壁の高さぶんの 1 枚（.whole = true）。side：0 南（正面）・-1 西・1 東の面
import { arcadeFace } from './arcade/fronts.js';
import { groveCap, groveFace } from './east/grove.js';
import { homeCap, homeFace } from './east/hut.js';
import { WOODS } from './east/woods.js';

const woods = (map, x, y, side) => homeFace(map, x, y, side) ?? groveFace(map, x, y, side);
const FACES = { arcade: arcadeFace, bamboo: woods, festival: woods };
/** 自分の壁の絵を持つマップか（灯りの読み取り ui/lampSources.js は、飛ばす） */
export const ownFace = (terrain) => Boolean(FACES[terrain]);
/** 壁 1 マスの上の面の絵（無いマップは null＝これまでの、マスごとに覚える絵）。手前の林の上は、画面で大きくなるので、細かい絵のまま貼る */
export const cityCap = (map, x, y, terrain) => (WOODS.has(terrain) ? homeCap(map, x, y) ?? groveCap(map, x, y) : null);
/** 壁 1 マスの面の絵（無いマップは null） */
export const cityFace = (map, x, y, terrain, side = 0) => FACES[terrain]?.(map, x, y, side) ?? null;
