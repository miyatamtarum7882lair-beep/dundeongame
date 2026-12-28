// File: src/app/devHandle.js
// 開発中に、コンソールと確かめの道具（tools/）から触る窓口 window.__game（2026-12-27。src/main.js から切り出し）
import { spriteSheetDebug } from '../ui/spriteSheet.js';
import { chestMeshOn, setChestMesh } from '../ui/chestArt.js';
import { B } from '../data/balance.js';
import { textStampStats, setTextStampEnabled, textStampDebug } from '../ui/textStamp.js';
import { glSceneDebug } from '../ui/glScene.js';
import { worldCoverDebug } from '../ui/worldCover.js';
import { DEBUG_ACTIONS } from '../core/debugTools.js';
import { openHeroWeb } from '../ui/heroWebView.js';
import {
  battleFx, heartFx, kissMarks, bodyMarks, save, dungeonView, clock, audio, bgm, ambience, eventState, timeMode, floatLog, exploration, combat, openCharmEditor,
  sensual
} from './core.js';
import { flashbackFx, charmStrike, skillHud, offscreenCues, charmTouch, boundCharm, recapView, soloView, crest, pairView, npcView, encoreShow } from './battleViews.js';
import {
  academyFx, duoPinchFx, densityFeed, densityGauge, statSqueeze, heroWebHud, kneadFx, kickFx, otamaFx, sealTagFx, ringStrokeFx, syringeFx,
  tipScratchFx
} from './gaugeViews.js';
import { world, spriteClear, effects, aim, hud, statusHud } from './mapViews.js';
import { fxLabPanel } from './docks.js';
import { showBaseCamp, enterStage, openStatueCodex, offers } from './camp.js';
import { inspectEnemy } from './gaze.js';
import { openMenu } from './menus.js';
import { startRecollection, startFxLab, endRecollection } from './recollection.js';
import { debugAction, debugKeys } from './playInput.js';
import { render } from './render.js';
import { perf } from './loop.js';

// 開発中は、コンソールから触れるようにする
if (import.meta.env?.DEV) {
  window.__game = { offers, hud, effects, encoreShow, spriteSheetDebug, academyFx, duoPinchFx, chestMesh: { on: chestMeshOn, set: setChestMesh }, battleFx, heartFx, flashbackFx, kissMarks, bodyMarks, world, B, save, charmStrike, skillHud, dungeonView, spriteClear, perf, textStamp: { stats: textStampStats, enable: setTextStampEnabled, debug: textStampDebug }, glSceneDebug, worldCover: worldCoverDebug, renderOnce: () => render(), clock, audio, bgm, ambience, offscreenCues, toScreen: (x, y) => battleFx.toScreen(x, y), tileAtPointer: (x, y, o) => effects.tileAtPointer(x, y, o), eventState, timeMode, floatLog, exploration, combat, charmTouch, boundCharm, openShop: () => exploration.emit('merchant'), openMenu, startRecollection, startFxLab, fxLabPanel, endRecollection, openCharmEditor, debug: debugAction, DEBUG_ACTIONS, showBaseCamp, enterStage, castNextSkill: debugKeys.debugCastNextSkill, openStatueCodex, inspectEnemy: (u) => inspectEnemy(u), recapView, openHeroWeb, aim, soloView, densityFeed, densityGauge, crest, statSqueeze, heroWebHud, kneadFx, kickFx, otamaFx, sealTagFx, ringStrokeFx, syringeFx, tipScratchFx, sensual, pairViewHits: () => pairView.hits.map((h) => ({ x: h.x, y: h.y, r: h.r })) };
  window.__npcHits = () => npcView.hits.map((h) => ({ x: h.x, y: h.y, r: h.r }));
  window.__statusHits = () => { const k = statusHud.k || 1; const ax = B.render.logicalWidth - 16; const ay = statusHud.ay; return statusHud.hits.map((h) => ({ id: h.entry.id, x: ax + (h.x + h.w / 2 - ax) * k, y: ay + (h.y + h.h / 2 - ay) * k })); };
}
