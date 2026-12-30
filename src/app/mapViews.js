// File: src/app/mapViews.js
// マップの上に重ねる部品（2026-12-27。src/main.js から切り出し）：画面の演出・攻撃準備・名札・左上の枠・キャラの形に抜く・敗北の回想
import { createMainOverlays } from '../ui/mainOverlays.js';
import { B } from '../data/balance.js';
import { createNpcTurnBanner } from '../ui/npcTurnBanner.js';
import { createScreenEffects } from '../ui/screenEffects.js';
import { createAimMode } from '../ui/aimMode.js';
import { viewZoom } from '../ui/viewZoom.js';
import { createWorldOverlays } from '../ui/worldOverlays.js';
import { createHudSlots } from '../ui/hudSlots.js';
import { createSpriteClear } from '../ui/spriteClear.js';
import { unitBox } from '../ui/view/unitAuras.js';
import { app } from './state.js';
import { combat, exploration, clock, save, battleFx, audio, input, dungeonView, layers } from './core.js';
import { canExplore, atBase } from './scene.js';
import { inputGate, skillHud, boundCharm, npcView, pairView } from './battleViews.js';

// 画面の重ね描き（ui/mainOverlays.js）：焦らしのゲージ・広間の霧・名札・包囲の暗がり など
export const { drawEdgeGauge, drawHallMist, drawNpcLabels, drawSurroundVignette, drawRubGazeVeil, drawBaseLabels } = createMainOverlays({ B, combat, exploration, clock, save, battleFx, isTitle: () => app.titleActive });
// NPC が捕まっているあいだの「あなたの番」帯（2026-12-04。ui/npcTurnBanner.js）
export const npcTurnBanner = createNpcTurnBanner({ B, combat, audio, canAct: () => canExplore() && inputGate.canAct() && !exploration.phaseBusy(), isTitle: () => app.titleActive, isHidden: () => Boolean(skillHud.banner) || clock.paused });

// 画面の演出（ui/screenEffects.js）
export const effects = createScreenEffects({
  B, save, combat, exploration, battleFx, clock, input, boundCharm,
  getDrawn: () => (app.titleActive ? null : dungeonView._drawn),
  scaleOf: (u) => (u === exploration.hero ? dungeonView.heroShrinkK(exploration) : 1),
  isTitle: () => app.titleActive,
  canExplore: () => canExplore(),
  getEmblem: () => app.sameAttrEmblem,
  clearEmblem: () => { app.sameAttrEmblem = null; },
  getBindFormation: () => app.bindFormation,
  playSE: (id, o) => audio.playSE(id, o)
});

// 攻撃準備（2026-12-08。ui/aimMode.js）：左クリックの長押し・スキル。時間を止めて、当たる場所とだれがどこにいるかを見せる
export const aim = createAimMode({ B, exploration, combat, battleFx, viewZoom, effects, clock, input });
/** 押した瞬間のマス（2026-12-25）：離すまで・自分の番が来るまでに、画面や女の子が動いても、押したマス（押した子）へ */
input.pickAt = (x, y) => (app.titleActive || !exploration.hero ? null : { ...effects.tileAtPointer(x, y), map: exploration.map, heroAt: { tx: exploration.hero.tx, ty: exploration.hero.ty } });
export function clickedTile(ev) {
  const p = ev.pick?.map === exploration.map ? ev.pick : { ...effects.tileAtPointer(ev.x, ev.y), heroAt: null };
  return { tx: p.tx, ty: p.ty, wall: Boolean(p.wall), unitId: p.unit && p.unit !== exploration.hero ? p.unit.id : null, heroAt: p.heroAt };
}
Object.assign(input.gesture, { flickPx: B.aim?.flickPx ?? 26, padPx: B.aim?.padPx ?? 0 });   // padPx（2026-12-21）：押した所の 3×3 のます目で、攻撃の向きを決める

// マップの上に描くもの（ui/worldOverlays.js）
export const world = createWorldOverlays({ B, save, combat, exploration, battleFx, clock, isTitle: () => app.titleActive, unitView: (u) => dungeonView.viewFor(u), cutBody: (g, area) => spriteClear.hole(g, area), behind: (g, area, row, draw) => spriteClear.behind(g, area, row, draw) });

// 左上の HUD の枠（スキル・アイテム・レリック。ui/hudSlots.js）
export const hud = createHudSlots({ B, save, combat, clock, input, isTitle: () => app.titleActive, atBase, onHover: () => audio.playSE('uiHover') });

// 右下の状態アイコン（当たり判定）
export const statusHud = { hits: [], k: 1, ay: 0 };

// 主人公・女の子・仲間のドット絵を、床の印・煙・霧・技の演出で隠さない（2026-12-04・2026-12-23。ui/spriteClear.js）
export const spriteClear = createSpriteClear({
  B, viewZoom,
  getDrawn: () => (app.titleActive ? [] : (dungeonView._drawn ?? []).map((d) => (d.unit === exploration.hero ? { ...d, k: dungeonView.heroShrinkK(exploration) } : d))),
  boxOf: unitBox,
  getK: () => layers.worldK
});
viewZoom.under = (g, draw, boxes) => spriteClear.under(g, draw, boxes);   // 予告のマス・攻撃のマスなど、床の印は、足の下に
export const girlSpots = () => dungeonView.overlays.filter((o) => o.unit.hp > 0 && !o.unit.hiding);
// 大きな文字・吹き出しがよける相手（battleFx.layoutText。2026-12-04）：敵の名札・HP・予告の札と、女の子の体
//   捕まった NPC・こすり合わせの頭上の表示も（円 → 四角）
const hitBox = (h) => ({ x0: h.x - h.r, x1: h.x + h.r, y0: h.y - h.r, y1: h.y + h.r });
battleFx.getObstacles = () => (app.titleActive ? {} : { labels: [...dungeonView.overlays.map((o) => o.box), ...npcView.hits.map(hitBox), ...pairView.hits.map(hitBox)], girls: girlSpots() });
