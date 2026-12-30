// File: src/ui/lagoon3d.js
// エクストラステージ「花ひらく水の都」の見た目（2026-12-30。dungeon/lagoonTerrains.js・docs/new-girls-3/water-city.md）。繁華街・東洋の町・学園と同じ描き方（ui/district3d.js）に差しこむ
//   水（ui/lagoon/water.js）：マスごとではなく、つながった 1 枚の模様。動くのは、上に重ねるさざ波 2 枚だけ（水のマスが画面の半分を占めるので、マスごとに描くと重い）
//   床と岸（floors.js・shore.js）：月の色の切り石・睡蓮の葉・花びらの道・舟の板・白い橋／水ぎわの石積み・舟の横腹
//   壁（walls.js）：運河の家（レースの大きな窓。中が見える）・温室のガラス・月の水殿
//   置き物と橋の手すり（props.js）：灯籠・舟・天蓋の寝椅子・鏡台・小さな噴水・花の鉢
import { LAGOON_TERRAINS } from '../dungeon/lagoonTerrains.js';
import { DECO } from '../dungeon/tiles.js';

export { LAGOON_TERRAINS };
/** 水の都の区画か */
export const isLagoon = (terrain) => LAGOON_TERRAINS.has(terrain);

/** 水のマス（水の上に浮く物の下も） */
export const LAGOON_WATER = new Set([DECO.LAKE, DECO.FLOATLAMP, DECO.BOAT]);
/** 時刻で変わらない絵か（水だけが動く） */
export const lagoonStill = (terrain, deco) => isLagoon(terrain) && !LAGOON_WATER.has(deco);

/** 建物でない壁（district3d.js の FURN に足す）。形は props.js。h は、溶け方と影の長さに使う高さ・face は GPU が使えないときの箱の色 */
export const LAGOON_FURN = {
  [DECO.FLOATLAMP]: { h: 0.3, face: '#ffcfa0' },
  [DECO.BOAT]: { h: 0.3, face: '#e9dff0' },
  [DECO.DAYBED]: { h: 0.45, face: '#e79dbd' },
  [DECO.VANITY]: { h: 0.6, face: '#f2dde9' },
  [DECO.WFOUNT]: { h: 0.55, face: '#d6d0e6' },
  [DECO.PLANTER]: { h: 0.4, face: '#cfc8e0' }
};

/** 壁の高さ（px）と、階の数。無い区画は、街と同じ */
const WALLS = {
  canalRow: { h: 150, stories: 1 },    // 家は平屋：窓が大きく、中と向こう岸が見える
  glassHouse: { h: 196, stories: 1 },
  moonPalace: { h: 236, stories: 1 }   // 御殿の正面は、上から下まで 1 枚の絵
};
export const lagoonWallH = (terrain, base) => WALLS[terrain]?.h ?? base;
/** 壁の向こうが見える区画（家のレースの窓・温室のガラス）：建物の足もとを、暗く塗らない（ui/view/floorLayer.js の insideBuildings） */
export const lagoonSeeThrough = (terrain) => terrain === 'canalRow' || terrain === 'glassHouse';
export const lagoonGlass = (terrain) => terrain === 'glassHouse';
export const lagoonStories = (terrain) => WALLS[terrain]?.stories ?? 2;
