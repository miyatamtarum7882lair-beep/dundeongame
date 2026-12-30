// File: src/dungeon/terrainRelief.js
// 狩り場の起伏（2026-12-02）：屋敷のほかの階にも、高さのある地形を足す（dungeon/levels.js・ui/levels3d.js で立体に）。
//   高台（dais）：部屋の中の、一段高い台。上る段（DECO.STEPS）は台の奥（女の子の後ろ）。台の手前のふちに、上から撃つ子（狙撃台。exploration.setupRelief）
//   2026-12-03：大きな立体構造（高台・段々の広間・すり鉢の闘技場・階段ピラミッド・中二階・渡り廊下）。小さな窪地は、やめた
//   2026-12-03（2 回目）：高低差をかなり大きく（1 階ぶん＝ 4 段）。大階段（踊り場と回廊）・梯子のロフトを足した。
//     段の向きと高さは、作るときに stairMeta に（dungeon/levels.js）。長い階段は 1 マス 1 段。梯子は高い台の壁に立てかける
//   挟み撃ちの通路（ambush）：両側が壁の、まっすぐで長い通路。まん中まで来ると、両端から女の子が現れる（exploration.checkAmbush）
//   部屋のふちから 1 マス内側に置くので、部屋の通り抜けはふさがない。階段・始まりのマスには置かない
import { setStrictRock } from './relief/rock.js';
import { carveCellar } from './relief/cellar.js';
import { reliefKit, structureKit } from './relief/kit.js';
import { structureKinds, placeLandmark, placeSkyBridge, placeStructures } from './relief/structures.js';
import { carveUnderground } from './relief/underground.js';
import { raiseTallHalls, findAmbushes } from './relief/halls.js';

/**
 * @returns {{ height: Int8Array|null, daises: Array, hollows: Array, ambushes: Array, stairMeta: Map, used: Uint8Array }}
 *   onlyStructures：大きな立体構造だけ（屋敷：部屋の置き物より先に。used は置き物を避ける印）
 *   keep：建ててはいけない四角 [{ x0, y0, x1, y1 }, …]（ボスの玉座のまわり。2026-12-31）
 *   stairMeta：段・梯子の向きと高さ（ほかの呼び出しと、まとめて持つときに渡す）
 */
export function addRelief({ w, h, tiles, deco, rooms, start, stairs, rnd, ri, R, stageId = 'dungeon', terrain = null, baseHeight = null, onlyBasement = false, forceBasement = false, onlyStructures = false, stairMeta = null, keep = null }) {
  const F = { w, h, tiles, deco, rooms, start, stairs, rnd, ri, R, stageId, terrain, baseHeight, onlyBasement, forceBasement, onlyStructures, stairMeta, keep };
  { const done = reliefKit(F); if (done) return done; }   // 材料をそろえる：高さの地図・使った所の印・建てられる床か
  { const done = digUnderground(F); if (done) return done; }   // 地下：地下水路・貯水槽・地下室
  structureKit(F);   // 立体構造の道具：場所えらび・階段・梯子・高さの四角
  structureKinds(F);   // 立体構造の種類ごとの建て方（高台・段々の広間・闘技場・階段ピラミッド・中二階・渡り廊下・大階段・ロフト など）
  placeLandmark(F);   // ステージの名所を 1 つ
  placeSkyBridge(F);   // 木や屋根の上の、高い渡り橋
  { const done = placeStructures(F); if (done) return done; }   // 部屋ごとに、種類を選んで建てる
  raiseTallHalls(F);   // 天井の高い広間（まわりの壁を高く）
  return findAmbushes(F);   // 挟み撃ちの通路（両脇が壁の、まっすぐで長い床）
}


/** 地下：地下水路・貯水槽・地下室 */
export function digUnderground(F) {
  const { R, stageId, terrain, onlyStructures, out, w, h, tiles, deco, rooms, start, stairs, height, used, rnd, meta, forceBasement, onlyBasement, baseHeight } = F;
  // 地下室（2026-12-02 に作り直し）：部屋のふちから、岩の中へ 1 マス幅の下り階段（1 マスで 2 段ずつ・stairLen マス）を掘り、
  //   その先に、6 段低い地下室を掘る。地下室の奥の壁ぞいに牢（2 マスずつ・鉄格子）。捧げの泉は、地下室のまん中（exploration.placeFountain）
  const BM = R.basement ?? {};
  setStrictRock(stageId === 'mansion' || stageId === 'brothel');   // 淫魔城も（檻・燭台・胸像・衣装棚の壁は掘らない）
  // 2026-12-18：マップ（地形）ごとの地下（R.underground）：大中小（地下水路・地下貯水槽・地下室 など）から選ぶ。地下の無い階も。決めていない地形は、これまでどおり
  const UG = terrain ? (stageId === 'mansion' || stageId === 'brothel' ? R.underground?.[stageId]?.[terrain] : R.underground?.[terrain]) : null;   // 2026-12-18：淫魔城も（マップの名前で）   // 屋敷（2026-12-18）：部屋の種類の階ごと（名前がステージ 1 と重なるので、別の表）
  if (!onlyStructures && UG) out.basement = carveUnderground({ w, h, tiles, deco, rooms, start, stairs, height, used, rnd, BM, meta, UG, force: forceBasement && (BM[stageId] ?? 0) > 0 });
  else if (!onlyStructures && ((forceBasement && (BM[stageId] ?? 0) > 0) || rnd() < (BM[stageId] ?? 0))) out.basement = carveCellar({ w, h, tiles, deco, rooms, start, stairs, height, used, rnd, BM, meta, small: (BM[stageId] ?? 0) >= 1 });   // 必ず出る階（淫魔城の地下牢）は、小さい地下室でも（2026-12-05）
  if (onlyBasement) { if (out.basement || baseHeight) out.height = height; return out; }   // 屋敷：地下室だけ（高さは、屋敷の高さに重ねる）
}
