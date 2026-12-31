// File: src/ui/academy3d.js
// ステージ「サキュバス学園」の見た目（2026-12-19。dungeon/academyTerrains.js・docs/academy/stage.md）。繁華街・東洋の町と同じ描き方（ui/district3d.js）に差しこむ
//   床（真上から）：廊下のリノリウム・教室の板・体育館の板（コートの線）・トラック（レーンの線）・プールサイド・白いタイル・赤い絨毯・グラウンドの土・芝・石畳・砂浜・桟橋・舞台・寮のベッド
//   建物の正面：教室棟（漆喰と腰板・夕焼けの窓・掲示）・保健室と理科室（白いタイル）・購買と調理室・図書室と音楽室（木の壁）・生徒会室（ワインの壁紙と金）・校舎の外壁・プールの建物・寮のれんが
//   黒板（BBOARD）：校舎の壁の、手前の面に黒板
//   置き物（箱。上面と手前の面を絵で。脚のあいだは透ける）：生徒の机・喫茶の丸テーブル・教卓や実験台や長机・保健室のベッド・跳び箱・グランドピアノ・購買のカウンター・花壇・長椅子・生徒会長の机・ロッカー（薬品棚・商品棚）・本棚
//   平ら：プールの水（動く）・海と池（東洋の町の水）。立体：社（屋敷の社を大きく）・鳥居（柱 2 本のあいだを歩く）
//   動くのは水だけ（academyStill）。ほかの絵は時刻で変わらない（覚えた絵を貼る）
import { ACADEMY_TERRAINS, ACADEMY_INDOOR } from '../dungeon/academyTerrains.js';
import { EAST_PARTS } from './east3d.js';
import { DECO } from '../dungeon/tiles.js';

export { ACADEMY_TERRAINS };
export const { speck, slabs, petals, gravel, boards, sand, ebutai, rockTop, waterCached, glyph } = EAST_PARTS;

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
  [DECO.VAULT]: { h: 0.6, art: true, inset: 8, side: '#a88244', taper: 0.15 },   // taper：正面の絵が台形（上がせまい）。横の面と上の面も合わせる（2026-12-31。角に三角の穴があき、床が見えていた）
  [DECO.GPIANO]: { h: 0.58, art: true, inset: 0, open: true },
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

// ================= プールの水（動く） =================

