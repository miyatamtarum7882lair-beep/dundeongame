// File: src/ui/screenEffects.js
// 画面の演出（2026-11-27 に main.js から切り出した）：敗北の暗転・一時停止の文字・拘束のゲージと陣形・濃さのオーラと気配・
//   吸われているオーラ・同じ部位の紋章・やわらかさの縁・自分から押し付けている縁取り・おかわりの誘い・
//   攻撃の届くマスと予告・ターンの帯・カーソルのマス・見つめる輪
//   src/app の状態は、関数で受け取る（getEmblem / clearEmblem：同じ部位の紋章、getBindFormation：拘束の陣形）
import { createBlackout } from './screen/blackout.js';
import { createBoundMarks } from './screen/boundMarks.js';
import { createDensityMood } from './screen/density.js';
import { createEdges } from './screen/edges.js';
import { createEncoreScreen } from './screen/encore.js';
import { createTileMarks } from './screen/tiles.js';

export function createScreenEffects({ B, save, combat, exploration, battleFx, clock, input, boundCharm, isTitle, canExplore, getEmblem, clearEmblem, getBindFormation, getDrawn = () => null, scaleOf, playSE = null }) {
  const { tileAtPointer, drawAttackTiles, drawTiles, drawTurnBanner, drawPointerTile } = createTileMarks({ B, save, combat, exploration, battleFx, clock, input, isTitle, canExplore, getDrawn, scaleOf });   // 床のマスの印：攻撃のマス・番の札・カーソルのマス・歩く道・相手の印
  const encore = createEncoreScreen({ B, combat, clock, input, battleFx, playSE });   // 「おかわり」の誘いの画面
  const { drawLimitFrame, softEdgeOnPulse, drawSoftEdge, drawSelfPressVignette } = createEdges({ B, combat, clock, boundCharm, isTitle });   // 画面の縁：やわらかい縁・限界の枠・自分から押し当てたときの暗がり
  const { drawMarkLips, drawHeroDensityAura, updateDensityMood, drawDrainAuras } = createDensityMood({ B, save, combat, exploration, battleFx, clock, isTitle });   // 経験値の濃さと、吸われる光：体のまわりの光・ささやき・キスの跡
  const { drawTwinOrder, drawBoundGauge, drawBindFormation, drawSameAttrEmblem } = createBoundMarks({ getEmblem, clearEmblem, getBindFormation, B, save, combat, clock, isTitle });   // 拘束の印：抵抗ゲージ・囲まれている形・同じ部位の紋章・双子の順番
  const { blackout, liftBlackout, updateBlackout, drawBlackout, drawPauseText } = createBlackout({ B, exploration });   // 暗転と、一時停止の文字

  return { drawLimitFrame, drawMarkLips, drawTwinOrder, blackout, liftBlackout, updateBlackout, drawBlackout, drawPauseText, drawBoundGauge, drawBindFormation, drawHeroDensityAura, updateDensityMood, drawDrainAuras, drawSameAttrEmblem, softEdgeOnPulse, drawSoftEdge, drawSelfPressVignette, ...encore, tileAtPointer, drawAttackTiles, drawTiles, drawTurnBanner, drawPointerTile };
}
