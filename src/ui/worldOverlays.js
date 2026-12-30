// File: src/ui/worldOverlays.js
// マップの上に描くもの（2026-11-27 に main.js から切り出した）：夜・夢の色、客引きの印、床のトラップ・落ちている物（宝箱など）、
//   特別なマス、予告のマス、主人公の頭の上の札、夕暮れ・暗闇・夢の霧、仕掛けの罠、二人の絆（こすり合わせ）
//   どれもワールド座標で、battleFx のカメラに合わせて描く
import { createPlace } from './overlays/place.js';
import { createSkyOverlays } from './overlays/sky.js';
import { createFloorThings } from './overlays/floorThings.js';
import { createFountainOverlay } from './overlays/fountain.js';
import { createAltarOverlay } from './overlays/altar.js';
import { createCaptiveOverlays } from './overlays/captives.js';
import { createTileOverlays } from './overlays/tiles.js';
import { createHeroMarks } from './overlays/heroMarks.js';

export function createWorldOverlays({ B, save, combat, exploration, battleFx, clock, isTitle, unitView = null, cutBody = null, behind = (g, area, row, draw) => draw(g) }) {
  const { noteDrain, drawDrainGlow, drawEarLocks, drawHeroBadges, drawGearOwners, drawPairBonds } = createHeroMarks({ battleFx, B, save, combat, exploration, clock, isTitle });   // 主人公・女の子にかさねる印：頭の上の札・吸われる光・付けられ物・耳の鍵・二人の絆
  const { drawNightTint, drawDusk, drawDarkness, drawDreamFog } = createSkyOverlays({ battleFx, B, combat, exploration, clock, isTitle });   // 画面ぜんたいの色と暗さ：夜・夕暮れ・暗闇・夢の霧
  const { liftXY, depthAt, depthS, unitsAround, redrawUnit, unitScale } = createPlace({ battleFx, B, combat, exploration, unitView });   // 床に置かれた物の、場所と大きさ：床の高さ・奥行きの大きさ・中にいる子の描き直し
  const { drawCauldronPots, drawNpcBinds, drawNpcAbsorbs, drawKissStatues, drawTrapCage } = createCaptiveOverlays({ battleFx, B, save, combat, exploration, clock, liftXY, depthAt });   // つかまる所・つかまった冒険者：ハートの檻・口づけの像・拘束・大釜・吸われる流れ
  const { drawPartAltars } = createAltarOverlay({ battleFx, B, combat, exploration, clock, liftXY, depthAt, depthS, unitsAround, redrawUnit });   // 部位の祭壇
  const { drawFountain } = createFountainOverlay({ battleFx, B, combat, exploration, clock, cutBody, liftXY, depthAt, depthS, unitsAround, redrawUnit, unitScale });   // 捧げの泉
  const { drawSpecialTiles, drawWarnTiles } = createTileOverlays({ battleFx, B, combat, exploration, clock, isTitle, liftXY, depthAt, depthS, behind, drawCauldronPots, drawNpcBinds, drawNpcAbsorbs, drawKissStatues, drawTrapCage, drawPartAltars, drawFountain });   // 特別なマスと、予告のマス
  const { drawFloorTraps, drawPickups, drawTraps } = createFloorThings({ battleFx, B, exploration, clock, liftXY, depthAt, depthS, behind });   // 床のトラップ・落ちている物・仕掛けの罠

  return { noteDrain, drawDrainGlow, drawEarLocks, drawNightTint, drawFloorTraps, drawPickups, drawSpecialTiles, drawWarnTiles, drawHeroBadges, drawGearOwners, drawDusk, drawDarkness, drawDreamFog, drawTraps, drawPairBonds };
}
