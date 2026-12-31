// File: src/app/render.js
// 1 コマの描画（2026-12-27。src/main.js から切り出し）：マップ → 体のうしろの演出 → 名札・予告 → 体の上の演出 → 画面の枠 → 帯・字幕 → いちばん前
import { heroWebNotice, drawNodeDirections } from '../ui/heroWebNotice.js';
import { webDrainSpot } from '../ui/fx/webDrain.js';
//   中身は draw/（mapMarks：マップの上・gaugeCluster：左下の管とオーブ・panels：札と文字）
import { B } from '../data/balance.js';
import { stairsVerb } from '../data/stages.js';
import { beginFrame } from '../core/renderScale.js';
import { meltSway } from '../battle/girls/stage3/meltBunny.js';
import { drawDensityDanger } from '../ui/densityAura.js';
import { drawExploreHud, overWeapon, rightColumnBottom } from '../ui/exploreHud.js';
import { drawMinimap } from '../ui/minimap.js';
import { drawPartyPanel } from '../ui/partyPanel.js';
import { textStampTick } from '../ui/textStamp.js';
import { hudScaleOf, withHudScale } from '../ui/uiKit.js';
import { viewZoom } from '../ui/viewZoom.js';
import { worldCovered } from '../ui/worldCover.js';
import { app } from './state.js';
import { battleFx, bgm, clock, combat, debugHud, dungeonView, exploration, floatLog, input, layers, save } from './core.js';
import { boundCharm, drainFx, encoreShow, enemyChoiceView, girlGrowth, offscreenCues, recapView, skillHud, soloView } from './battleViews.js';
import { defenseShield, domainPlate, hudBarFx, lossAudio, onomaLayer } from './gaugeViews.js';
import { PLATE_TOP } from '../ui/domain/plate.js';
import { overDefense } from '../ui/hud/defenseShield.js';
import { defBreakOf } from '../battle/defense.js';
import { aim, drawEdgeGauge, effects, girlSpots, hud, npcTurnBanner, spriteClear } from './mapViews.js';
import { baseDock, fxLabPanel, mouseHud, pauseView } from './docks.js';
import { updateFirstTips } from './firstTips.js';
import { choiceWaitFrame } from './wire/skillFx.js';
import { drawAiming, drawBehindBodies, drawFloorMarks, drawFxOnTop, drawGazed, drawMapMarks, drawUnitLabels } from './draw/mapMarks.js';
import { drawGaugeCluster, drawWebWindow, gaugeTop, updateGaugeCluster } from './draw/gaugeCluster.js';
import { debugLines, drawSqueezedStats, drawStatusHover, drawStatusIcons, logRect, squeezedVis } from './draw/panels.js';

let limitViewT = performance.now();
// ゲージと同じ単位で、実際に進んだ量を見せる。
const limitHit = (n) => combat.limitGainText(n);

/** 画面の寄り・曲・限界ゲージの表示をそろえる。 */
function syncLimitView() {
  const now = performance.now();
  const dt = Math.min(0.1, (now - limitViewT) / 1000);
  limitViewT = now;
  const lim = !app.titleActive && Boolean(combat.limitOn?.());
  bgm.setLimit?.(lim);
  battleFx.limitLabel = lim ? limitHit : null;
  boundCharm.limitLabel = battleFx.limitLabel;
  // 寄り：限界のあいだは、主人公へ。おかわりの誘いのあいだは、誘っている子との間へ、段ごとに
  const enc = app.titleActive ? null : combat.encore;
  const hero = exploration.hero;
  const T = B.tile.size;
  const at = (u) => battleFx.toScreenRaw(u.tx * T + T / 2, u.ty * T + T * 0.3);
  let center = hero ? at(hero) : null;
  if (hero && enc) { const p = at(enc.unit); center = { x: (center.x + p.x) / 2, y: (center.y + p.y) / 2 }; }
  viewZoom.update(enc ? B.encore.zoom + B.encore.zoomPerBeat * enc.beat : lim ? (B.limit?.zoom ?? 1.06) : 1, center, dt);
}

let drawnMap = null;   // さいごにマップを描いたときの map
/**
 * マップ。2026-12-19：透けない・画面いっぱいの画面（勇者のウェブ・ウェブの地図・全体図・タイトル・誘惑の選択。ui/worldCover.js）の下では、描かない。
 * マップが入れかわった直後は、いちど描く（名札・女の子の位置を、新しいマップのものに）
 */
function drawMap(gPixel) {
  if (drawnMap !== exploration.map || !worldCovered()) {
    dungeonView.draw(gPixel, exploration, battleFx.offset);
    drawnMap = exploration.map;
  }
  spriteClear.frame();
}

const overShield = () => input.pointer.overCanvas && !app.titleActive && !exploration.base && overDefense(input.pointer);
/** 魔力のゲージに渡す物：減った跡・合わせているスキルの消費・拘束中（戻らない）か（2026-12-31。ui/hud/manaBar.js） */
function manaLook() {
  const s = clock.paused ? null : hud.hovered(), id = s?.kind === 'skill' ? s.id : s?.kind === 'breath' ? 'deepBreath' : null;
  return { fx: hudBarFx.s.mana, cost: id ? combat.skillMana(id) : 0, still: Boolean(combat.bound) };
}
/** 左上・左・右上の枠と、拘束の一枚絵 */
function drawFrames(g) {
  if (save.settings.showMinimap) drawMinimap(g, exploration, B);
  drawExploreHud(g, exploration, B, { shiftY: Math.max(0, hud.bottom + 14 - B.corruptionUi.y), hoverWeapon: input.pointer.overCanvas && !clock.paused && overWeapon(input.pointer), mana: manaLook() });   // 左上の枠（付けられ物など）が多いと、下へ
  if (!exploration.base && save.currentRun?.hero) {   // 防御力の盾（2026-12-29）
    defenseShield.draw(g, clock.realDtSec, { rows: combat.heroDefenseParts(), total: combat.heroDefense(), off: combat.defenseOff(), breaks: defBreakOf(save)?.n ?? 0, font: B.ui.fontFamily, hover: overShield() });
  }
  lossAudio.update(clock.realDtSec, save.currentRun?.hero, { live: !exploration.base && !clock.paused });
  drawDomainPlate(g);
  hud.draw(g);
  boundCharm.draw(g);
  drainFx.drawParticles(g);
  withHudScale(g, hudScaleOf(save), 16, 84, () => drawPartyPanel(g, exploration, B));
}

/** 蜜室の中にいるあいだの札（2026-12-31。ui/domain/plate.js）：右上の列の下。ポーズ中は止めておく */
function drawDomainPlate(g) {
  if (app.titleActive || exploration.base || !save.currentRun?.hero) { domainPlate.clear(); return; }
  domainPlate.update(clock.paused ? 0 : clock.realDtSec, combat.domainReadout());
  const right = B.render.logicalWidth - 16, top = Math.max(PLATE_TOP, rightColumnBottom(exploration, B) + 4);
  g.save();
  g.globalAlpha *= 1 - squeezedVis();   // 攻撃力・耐性を搾り取られているあいだは、同じ所に出るその欄に、場所をゆずる
  withHudScale(g, hudScaleOf(save), right, top, () => domainPlate.draw(g, right, top));
  g.restore();
}

/** 知らせ・帯・字幕・ログ */
function drawBanners(g) {
  choiceWaitFrame(clock.realDtSec);
  const frozen = enemyChoiceView.active() && !app.choiceWait;   // 選択肢の画面のあいだ：ほかの演出は、止めておく
  drawSqueezedStats(g, frozen);
  girlGrowth.update(frozen ? 0 : clock.realDtSec);
  girlGrowth.draw(g, { x: 700, y: 84, xCompact: 652 });   // メニューのボタンと、右上のウェブの知らせ（地図の左）の間
  offscreenCues.draw(g);   // 画面の外の気配（2026-11-29。左上・右上の HUD に隠れないように、その上）
  npcTurnBanner.draw(g);   // NPC が捕まっている：あなたの番（2026-12-04）
  skillHud.drawBanner(g);
  if (!soloView.active() && !aim.active() && !combat.encore && !effects.encoreEnding()) skillHud.drawSubtitle(g);   // 技の最中の台詞（2026-12-05）
  effects.drawTurnBanner(g, Math.max(skillHud.bannerBottom, heroWebNotice.bottom));
  onomaLayer.draw(g);   // ぴゅっぴゅのオノマトペ（2026-12-16）
  if (!soloView.active() && !skillHud.subtitleActive() && !combat.encore && !effects.encoreEnding()) floatLog.draw(g, logRect(), battleFx.textBoxes);   // 字幕・その子のシーンの台詞と、重ならないように
}

/** 画面のふち・拘束のゲージ・おかわりの誘惑・負けの証 */
function drawScreenEdge(g) {
  effects.drawBindFormation(g);
  drawEdgeGauge(g);
  effects.drawSoftEdge(g, clock.realDtSec);
  effects.drawMarkLips(g);   // 負けの証「唇の跡」
  effects.drawTwinOrder(g);  // ささやきの双子の命令
  effects.drawSelfPressVignette(g);
  effects.drawLimitFrame(g);   // 限界（2026-12-01）：ふちが脈打ち、上に「限界」の札
  effects.drawSameAttrEmblem(g);
  encoreShow.update(clock.realDtSec);
  effects.drawEncore(g, () => encoreShow.draw(g));
  effects.drawBoundGauge(g);
}

/** 画面の端のボタン（DOM）を出すか */
function syncDocks() {
  const free = !app.titleActive && !recapView.active();
  const live = free && !clock.paused;
  baseDock.update(live && Boolean(exploration.base));
  fxLabPanel.update(live && Boolean(save.sandboxBackup && exploration.arena?.fxLab));
  mouseHud.update({
    visible: free,
    base: Boolean(exploration.base),
    onStairs: exploration.onStairs,
    stairsVerb: stairsVerb(save.currentRun?.stageId),
    exitLabel: exploration.exitWord,   // ボス戦の前のセーフティルーム（2026-12-30）・模擬戦（2026-12-31）
    paused: clock.paused,
    bound: Boolean(combat.bound)   // 拘束中は、ポーズだけ
  });
  updateFirstTips();
  // Esc の一時停止だけ（設定・ステータスなど、上に別の画面が開いているあいだは出さない。窓を離れたときの blur は、かまわない）
  pauseView.update(free && clock.reasons.has('esc') && [...clock.reasons].every((r) => r === 'esc' || r === 'blur'));
}

export function render() {
  syncLimitView();
  const { gPixel, gHires } = beginFrame(layers, B);
  textStampTick();
  battleFx.sway = app.titleActive ? null : meltSway(combat, clock.time);   // 酔いの揺れ（とろけバニー・負けの証「ほろ酔い癖」）
  drawMap(gPixel);

  drawBehindBodies(gHires);
  drawFloorMarks(gHires);
  drainFx.drawEdge(gHires);
  if (!app.titleActive) drawNodeDirections(gHires, exploration, battleFx);
  drawWebWindow(gHires, app.titleActive ? [] : girlSpots());
  drawUnitLabels(gHires);
  drawStatusIcons(gHires);
  drawMapMarks(gHires);
  drawFxOnTop(gHires);
  drawAiming(gHires);

  effects.drawEncoreStage(gHires);   // おかわりの誘い：二人だけを残して、まわりを暗く（HUD は、暗くしない）

  // 拘束中と、技名の帯（必殺技など）が出ている間は、左下の管とレベルをいちばん上に（吸われていくのが見えるように。帯や暗幕に隠れない）
  const levelOnTop = Boolean(combat.bound) || Boolean(skillHud.banner);
  drawFrames(gHires);
  updateGaugeCluster();
  if (!levelOnTop) drawGaugeCluster(gHires);
  if (!app.titleActive && !exploration.base) drawDensityDanger(gHires, { width: B.render.logicalWidth, height: B.render.logicalHeight, density: combat.expDensity(), time: clock.time, B, gaugeX: 16, gaugeY: gaugeTop(), font: B.ui.fontFamily, bound: Boolean(combat.bound) });

  drawBanners(gHires);
  drawStatusHover(gHires);
  if (overShield()) defenseShield.drawTip(gHires, B, { k: hudScaleOf(save), width: B.render.logicalWidth });
  drawGazed(gHires);
  hud.drawTooltip(gHires);
  if (debugHud.visible) debugHud.draw(gHires, debugLines());
  drawScreenEdge(gHires);
  if (levelOnTop) drawGaugeCluster(gHires);
  if (!app.titleActive) heroWebNotice.draw(gHires, clock.time, exploration, hudScaleOf(save), skillHud.bannerBottom);
  effects.drawBlackout(gHires, webDrainSpot(battleFx));   // 敗北の暗転（HUD ごと覆う。力を奪う子のばら窓のまわりだけは、明るく残す）
  syncDocks();
}
