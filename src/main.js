// File: src/main.js
import { tamerObeyChoose } from './battle/girls/stage4/domainGirls.js';
import { BEG_OPEN, BEG_THINK } from './battle/combatLimit.js';
import { B } from './data/balance.js';
import { viewZoom } from './ui/viewZoom.js';
import { stageRoster } from './data/stages.js';
import { openCasino } from './ui/casinoView.js';
import { meltSway } from './battle/girls/stage3/meltBunny.js';
import { flashbackSeFor } from './data/flashbackData.js';
import { ENEMIES, ENEMIES_BY_ID, ATTRS } from './data/enemies.js';
import { getCharmPointsForAttr, getCharmPoints } from './data/charmPoint.js';
import { DEFEAT_SKILLS } from './data/defeatSkills.js';
import { SKILL_DEFS as SKILL_DEFS_DEBUG } from './data/skills.js';
import { expNeeded } from './battle/damage.js';
import { loadSave, saveNow, scheduleSave, flushSave, freshDreamHero, heroCarryLevel } from './core/storage.js';
import { openPickupView } from './ui/pickupView.js';
import { snapshot, withChange, compareBox, gearResist, statusTable } from './ui/heroStatus.js';
import { openStatusView } from './ui/statusView.js';
import { openGuideCatView } from './ui/guideCatView.js';
import { openCompanionTalk, openStageConfirm, openMementoView, openCompanionChat, setCompanionKegareOf } from './ui/companionView.js';
import { COMPANIONS, COMPANION_IDS } from './data/companions.js';
import { LEWD_ALLIES, availableLewdAllies, invasionOf } from './data/lewdAllies.js';
import { openLewdAllyTalk } from './ui/lewdAllyView.js';
import { openCampBoard } from './ui/campBoardView.js';
import { baseTodo, baseNoticeOf } from './battle/baseTodo.js';
import { CAMP_BANTER, BANTER_TEMPTED_AT } from './data/dialogue/campBanter.js';
import { WEAPON_ITEMS, ARMORS, makeWeaponItem, makeArmor } from './data/equipment.js';
import { createHudSlots } from './ui/hudSlots.js';
import { createAimMode, dir8 } from './ui/aimMode.js';
import { createOfferQueue } from './ui/offerQueue.js';
import { createWorldOverlays } from './ui/worldOverlays.js';
import { createDebugKeys } from './ui/debugKeys.js';
import { createScreenEffects } from './ui/screenEffects.js';
import { relicDef, addRelic } from './battle/relicSystem.js';
import { openDebugLoadoutView } from './ui/debugLoadoutView.js';
import { openDetourView } from './ui/detourView.js';
import { SoloSceneView } from './ui/soloSceneView.js';
import { DETOURS_BY_ID } from './data/detours.js';
import { pickupInfo } from './battle/pickups.js';
import { createLayers, fitLayers, beginFrame, clientToLogical } from './core/renderScale.js';
import { watchGpuCanvas } from './ui/gpuReset.js';
import { installTextStamp, textStampTick, textStampStats, setTextStampEnabled, textStampDebug } from './ui/textStamp.js';
import { worldCovered, worldCoverDebug } from './ui/worldCover.js';
import { glSceneDebug } from './ui/glScene.js';
import { GameClock } from './core/timer.js';
import { Input } from './core/input.js';
import { MouseHud } from './ui/mouseHud.js';
import { BaseDock, dockStages } from './ui/baseDock.js';
import { FxLabPanel } from './ui/fxLabPanel.js';
import { fxLabKind, fxLabBoost } from './battle/fxLab.js';
import { HeartCursor } from './ui/heartCursor.js';
import { CharmTouchView } from './ui/charmTouchView.js';
import { CharmBurnView } from './ui/charmBurnView.js';
import { CharmStrikeView } from './ui/charmStrikeView.js';
import { EncoreShowView } from './ui/encoreShowView.js';
import { openEnemyInspect } from './ui/enemyInspect.js';
import { getSoftness, softHearts, softnessTier } from './battle/softness.js';
import { openDreamView } from './ui/dreamView.js';
import { withSpriteFallback } from './ui/girlArt.js';
import { openStageClearView } from './ui/stageClearView.js';
import { themeOf } from './data/enemyThemes.js';
import { applyDream } from './battle/dream.js';
import { bindSideOf } from './ui/boundCharmMath.js';
import { EventState } from './core/eventState.js';
import { TimeMode, decisionSpeed } from './core/timeMode.js';
import { AudioEngine } from './core/audio.js';
import { BgmPlayer } from './core/bgm.js';
import { runDebugAction, DEBUG_ACTIONS } from './core/debugTools.js';
import { DEBUG_ENABLED } from './core/debugFlag.js';
import { isApp, quitGame, isFullscreen, setFullscreen, onFullscreenChange } from './core/shell.js';
import { spatialFor } from './core/spatialPan.js';
import { FloatLog } from './ui/floatLog.js';
import { DebugHud } from './ui/debugHud.js';
import { openTitleDebugPanel } from './ui/titleDebugPanel.js';
import { installRichTheme } from './ui/richTheme.js';
import { openTitleScreen } from './ui/titleScreen.js';
installRichTheme();   // 2026-12-15：画面（DOM）の共通の見た目（ボタンの光・パネルの登場・スクロールバー）
import { openGirlCodex, hasCharmSetup } from './ui/girlCodexView.js';
import { Exploration } from './dungeon/exploration.js';
import { DungeonView } from './ui/dungeonView.js';
import { drawMinimap, MINIMAP_TOP } from './ui/minimap.js';
import { WEAPON_BUTTON, drawExploreHud } from './ui/exploreHud.js';
import { initPortraitLoader } from './ui/portraitLoader.js';
import { BoundCharmView } from './ui/boundCharmView.js';
import { createWebMini } from './ui/webMini.js';
import { HudBarFx } from './ui/hudBarFx.js';
import { LossAudio } from './ui/lossAudio.js';
import { GirlGrowthView } from './ui/girlGrowthView.js';
import { createCharmArt } from './ui/charmArt.js';
import { createNpcTurnBanner } from './ui/npcTurnBanner.js';
import { createSpriteClear } from './ui/spriteClear.js';
import { drawRiteHover } from './ui/npcRiteMarks.js';
import { getGirlLook } from './data/girlLooks.js';
import { HeartFx, loadHeartOverrides } from './ui/heartFx.js';
import { KissMarkLayer, loadKissmarkOverrides } from './ui/kissmark.js';
import { BodyMarkLayer, loadBodyMarkOverrides } from './ui/bodyMarks.js';
import { BattleFx, loadHeartBurstImages } from './ui/battleFx.js';
import { DrainFx } from './ui/drainFx.js';
import { Heartbeat } from './core/heartbeat.js';
import { InputGate } from './core/inputGate.js';
import { FlashbackFx } from './ui/flashbackFx.js';
import { buildCharmCanvas } from './ui/charmCanvas.js';
import { drawEnemyLabels } from './ui/enemyLabels.js';
import { drawAdventurerLabels } from './ui/adventurerLabels.js';
import { NpcBindView } from './ui/npcBindView.js';
import { ADVENTURERS } from './data/adventurers.js';
import { getSpriteSheet, setLookProvider } from './ui/spriteSheet.js';
import { drawPartyPanel } from './ui/partyPanel.js';
import { DensityGauge, tubeScale } from './ui/densityGauge.js';
import { DensityFeedFx } from './ui/densityFeedFx.js';
import { STAGES, stageOf, STAGES_BY_ID, stageUnlocked, stairsVerb, FINAL_STAGE_ID, stageLabel } from './data/stages.js';
import { markDebuffDeepen, markDebuffFire, debuffPanelWidth, collectDebuffs } from './ui/debuffPanel.js';
import { buildStatusEntries, drawStatusPanel, drawStatusTooltip } from './ui/statusPanel.js';
import { SkillHud } from './ui/skillHud.js';
import { EnemyChoiceView } from './ui/enemyChoiceView.js';
import { LevelHud } from './ui/levelHud.js';
import { drawDensityDanger, densityTierOf } from './ui/densityAura.js';
import { hudScaleOf, withHudScale } from './ui/uiKit.js';
import { openWeaponRackView } from './ui/weaponRackView.js';
import { openHeroTrainView } from './ui/heroTrainView.js';
import { createOffscreenCues } from './ui/offscreenCues.js';
import { drawIntentBadges } from './ui/intentBadges.js';
import { drawGimmicks } from './ui/gimmickView.js';
import { drawSignature } from './ui/signatureView.js';
import { CorruptionCrest } from './ui/corruptionCrest.js';
import { liftAt } from './dungeon/levels.js';
import { DefeatRecapView } from './ui/defeatRecapView.js';
import { openWebMap } from './ui/webMapView.js';
import { playIris } from './ui/screenIris.js';   // 画面の切り替わり（2026-12-21）
import { padCell } from './core/input.js';
import { openWebAltar } from './ui/webAltarView.js';
import { openHeroWeb } from './ui/heroWebView.js';
import { HeroWebHud } from './ui/heroWebHud.js';
import { heroOwnedIds } from './battle/heroWeb.js';
import { refillItems, refillTargets } from './battle/refill.js';
import { CORRUPTION, resetFall, fallLevelOf } from './data/corruption.js';
import { wipePermanentDebuffs } from './data/saveSchema.js';
import { openGameMenu } from './ui/gameMenu.js';
import { openShop } from './ui/shopView.js';
import { PairBondView } from './ui/pairBondView.js';
import { rubAttrsOf, membersOf } from './battle/pairBond.js';
import { CONDITIONS } from './data/conditioning.js';
import { hasBlessing } from './data/fallBlessings.js';
import { ITEMS, ITEM_IDS, BASE_UPGRADES } from './data/shopCatalog.js';
import { heroStartLevel, attackPower } from './battle/heroBonus.js';
import { drawHeroStats, HERO_STATS_W } from './ui/heroStatsHud.js';
import { KneadFx } from './ui/kneadFx.js';
import { SensualFx } from './ui/sensualFx.js';
import { KickFx } from './ui/kickFx.js';
import { TentacleFx } from './ui/tentacleFx.js';   // 触手で、宝石・ウェブに吸いつく（2026-12-17）
import { OtamaFx } from './ui/otamaFx.js';
import { SealTagFx } from './ui/sealTagFx.js';   // 東洋の町の子（2026-12-15）：おあずけの札・指わっか・注射・先っぽカリカリ
import { RingStrokeFx } from './ui/ringStrokeFx.js';
import { SyringeFx } from './ui/syringeFx.js';
import { TipScratchFx } from './ui/tipScratchFx.js';
import { pinchTubeH } from './ui/tubeBust.js';
import { SlimeSleeveFx } from './ui/slimeSleeveFx.js';   // 遠隔スライム操作魔法（2026-12-20）
import { OfferDrainFx } from './ui/offerDrainFx.js';   // 管から捧げる（捧げの泉・部位の祭壇。2026-12-20）
import { AcademyFx } from './ui/academyFx.js';   // サキュバス学園の子（2026-12-18）：腰振り・淫紋・谷間・キスマーク・足指つまみ・南京錠
import { loadGameFonts } from './ui/fonts.js';   // 書体（2026-12-16）：女の子の言葉・オノマトペ・強い言葉
import { OnomaLayer } from './ui/onoma.js';
import { onomaForSpurt } from './data/onomatopoeia.js';
import { StatSqueezeFx } from './ui/statSqueezeFx.js';
import { installGameAudio } from './ui/gameAudio.js';
import { webSnapshotAll } from './ui/webProgress.js';
import { createWebProgressToast } from './ui/webProgressToast.js';
import { openWebRecap } from './ui/webRecapView.js';
import { createMainOverlays } from './ui/mainOverlays.js';
import {
  getMarkScore, markTier, MARK_TIER_NAMES
} from './battle/learning.js';

// ---- 初期化 ----
const save = loadSave();
// 子ごとの見た目（髪型・髪の色）：ドット絵は、セーブに選んである見た目で描く
setLookProvider((id) => getGirlLook(save.persistent, id));
const clock = new GameClock();
const audio = new AudioEngine(B);
// 2026-12-11：画面のボタンを押した音。押した処理が自分で音を鳴らさなかったときだけ、小さく鳴らす（二重に鳴らない）
//   閉じる・戻る・やめる などは uiClose、ほかは uiTab
const UI_CLOSE_RE = /閉じる|もどる|戻る|やめる|キャンセル|とじる|^[×✕]$|^←/;
document.addEventListener('click', (ev) => {
  const b = ev.target?.closest?.('button');
  if (!b || b.disabled || b.dataset.silent) return;
  const n = audio.seCalls ?? 0;
  const label = (b.textContent ?? '').trim();
  setTimeout(() => { if ((audio.seCalls ?? 0) === n) audio.playSE(UI_CLOSE_RE.test(label) ? 'uiClose' : 'uiTab'); }, 0);
}, true);
audio.setVolume(save.settings.volume);
audio.setSpatialEnabled(save.settings.spatialAudio);
const bgm = new BgmPlayer({ audio, B });
bgm.play('explore');

const eventState = new EventState(B);
const timeMode = new TimeMode(B, () => save.settings);
const floatLog = new FloatLog(B, { onSE: (id) => id && audio.playSE(id) });
const debugHud = new DebugHud();
const exploration = new Exploration(B, save);
const dungeonView = new DungeonView(B);
dungeonView.bindPoseOk = (u) => combat.bindPoseOk(u);   // 拘束を解いた子が、拘束の姿のまま残らないように（2026-12-12）
dungeonView.kegareOf = (id) => save.persistent.companions?.[id]?.kegare ?? 0;   // 仲間の穢れ（名札。2026-12-03）
dungeonView.watchingOf = (u) => Boolean(combat.companionWatchingHero?.(u));   // 見られている目（2026-12-04）
setCompanionKegareOf((id) => save.persistent.companions?.[id]?.kegare ?? 0);   // 話しかけた画面の立ち絵も、穢れで乱れる
// 全キャラのドット絵を読み込む（読んでいないキャラは色の四角で仮表示される）
dungeonView.preload(['hero', 'priest', 'mage', 'monk', 'gyousyoumaid', ...ENEMIES.map((enemy) => enemy.id), ...ADVENTURERS.map((a) => a.id)]);

// ---- 演出 ----
initPortraitLoader(B);
const heartFx = new HeartFx(B, () => save.settings);
const kissMarks = new KissMarkLayer(B, () => save.settings);
const bodyMarks = new BodyMarkLayer(B, () => save.settings);   // 体の痕（2026-12-02。ui/bodyMarks.js）
kissMarks.setArea('screen', { x: 0, y: 0, w: B.render.logicalWidth, h: B.render.logicalHeight });
// 2026-12-15：吐息のもや・汗・キスマークのつや・ハートの瞳（ui/sensualFx.js。public/assets/fx の画像）
const sensual = new SensualFx();
kissMarks.onStamp = (m) => sensual.sparkle(m.x, m.y, Math.min(1.6, m.scaleX));
loadHeartOverrides();
loadKissmarkOverrides();
loadBodyMarkOverrides();   // 部位の痕の画像（あれば。2026-12-12）
loadHeartBurstImages();   // 弾けるハートの画像（あれば。2026-12-12）
const battleFx = new BattleFx(B, {
  hearts: heartFx,
  kissMarks,
  getCam: () => exploration.camera,
  getSettings: () => save.settings
});

const layers = createLayers(document.getElementById('game'), B);
// 2026-12-18：GPU が落ちて戻ったら、覚えた絵をぜんぶ描き直す（前は、マップだけ真っ黒のままになった。ui/gpuReset.js）
watchGpuCanvas(layers.pixel, '2d pixel');
watchGpuCanvas(layers.hires, '2d hires');
// 2026-12-19：動く字（弾む数字・揺れる呼びかけ・カメラが動くあいだのマップの字）は、絵にして貼る（そのまま描くと、字 1 つで毎コマ 1ms 以上かかっていた。ui/textStamp.js）
installTextStamp(layers.gPixel);
installTextStamp(layers.gHires);
viewZoom.ky = B.render.tilt ?? 1;   // 半 3D の傾き（2026-12-02）
viewZoom.py = B.render.logicalHeight / 2;
const refit = () => {
  fitLayers(layers, B, save.settings.integerScaleOnly);
  mouseHud?.fit();
  baseDock?.fit();
  fxLabPanel?.fit();
};
let baseDock = null;   // 拠点の用事の帯（2026-12-15。ui/baseDock.js）
let fxLabPanel = null;   // 技の回想の操作盤（2026-12-18。ui/fxLabPanel.js）
// マウスだけで遊ぶための、画面上の操作ボタン
let mouseHud = null;
refit();
window.addEventListener('resize', refit);
mouseHud = new MouseHud({
  container: layers.container,
  B,
  actions: {
    menu: () => { if (!atBase()) openStatus(); },   // 2026-12-15：押すと、すぐステータス
    interact: () => pushExploreAction({ action: 'interact', source: 'pointer' }),
    pause: () => { audio.playSE('uiTab'); if (clock.reasons.has('esc')) clock.togglePause('esc'); }
  }
});
/** あきらめる（ステータスの 2 回押しで確定。2026-12-15：上のメニューから移した）。できなければ、理由 */
function giveUpNow() {
  if (atBase()) return '拠点では使えない';
  const why = combat.giveUpBlocked();
  if (why) { audio.playSE('uiDeny'); floatLog.push({ text: `あきらめられない（${why}）`, color: 'red', mark: '◇' }); return why; }
  if (clock.paused) clock.togglePause('esc');
  if (!combat.giveUp()) floatLog.push({ text: 'あきらめられなかった……', color: 'red', mark: '◇' });
  return null;
}
// 拠点の用事の帯（2026-12-15）：拠点でできることを、右に並べる。押すと歩かずにすぐ開く
baseDock = new BaseDock({ container: layers.container, B, save, act: (k, arg) => baseDockAction(k, arg), state: () => baseDockState(), playSE: (id) => audio.playSE(id) });
// チャームポイントにカーソルを合わせたときだけ、カーソルが大きなハートになる
const heartCursor = new HeartCursor(document.body);

// カーソルの下にいる、見えている敵（見つめてしまう判定）
function gazedEnemy() {
  const p = input.pointer;
  if (!p.overCanvas || titleActive || clock.paused || recapView.active() || enemyChoiceView.active()) return null;
  if (eventState.state !== 'NONE' || (timeMode.mode !== 'TURN' && timeMode.mode !== 'BOUND')) return null;
  const tile = effects.tileAtPointer(p.x, p.y);
  const u = exploration.unitAt(tile.tx, tile.ty);
  return u?.kind === 'enemy' && exploration.map.isVisible(u.tx, u.ty) ? u : null;
}

// ---- 見つめる・チャームポイントに触れる ----
const charmTouch = new CharmTouchView({
  loadPortrait: (id) => loadEnemyPortrait(id),
  getPoints: (id) => getCharmPoints(save.persistent, id, B.charm).filter((p) => !hasCharmVariant(id, p.attr)),   // 別の画像を持つ部位は、一枚絵の上に的を出さない
  getDrained: (id) => save.persistent.drainedBy?.[id] ?? 0,
  getChain: () => save.currentRun.inviteChain ?? 0,
  B
});
// 見せつけ返し：目に焼き付いたチャームポイントの残像
const charmBurn = new CharmBurnView({
  loadPortrait: (id, attr) => loadEnemyPortrait(id, attr),
  getPoints: (id) => getCharmPoints(save.persistent, id, B.charm),
  turnsLeft: () => save.currentRun.heroStatus?.statuses?.find((s) => s.id === 'charmBurn')?.turns ?? 0,
  fontFamily: B.ui.fontFamily
});
// 画面の端に残る絵（チャームポイントのイベント。docs/girls/charm-events.md）
//   succ：おっぱい負けのあいだ、右下に胸が焼き付く／plump：むちむちギャルが見物しているあいだ、右上から見ている
const charmDocks = {
  succ: new CharmBurnView({
    loadPortrait: (id, attr) => loadEnemyPortrait(id, attr),
    getPoints: (id) => getCharmPoints(save.persistent, id, B.charm),
    turnsLeft: () => ((exploration.combat.meter?.('bustSuccubus.addict') ?? 0) >= (B.girls.bustSuccubus?.addict?.loseAtEarly ?? 85) ? 1 : 0),
    fontFamily: B.ui.fontFamily,
    dock: { x: 1280 - 104, y: 540, r: 62 },
    caption: (b) => `焼き付いた ${b.name}の胸`
  }),
  plump: new CharmBurnView({
    loadPortrait: (id, attr) => loadEnemyPortrait(id, attr),
    getPoints: (id) => getCharmPoints(save.persistent, id, B.charm),
    turnsLeft: () => (exploration.combat.girlAny?.('watching') ? 1 : 0),
    fontFamily: B.ui.fontFamily,
    dock: { x: 1280 - 96, y: 150, r: 52 },
    caption: (b) => `${b.name}が見ている`
  })
};
const gazeHover = { unit: null, sec: 0 };
let lastStruggleAt = -Infinity;
let releaseGuardUntil = -Infinity;   // 拘束から抜けた直後：脱出の連打を、移動にしない（balance.bound.releaseGuard）
function updateGazeAndTouch(dt) {
  charmBurn.update(clock.realDtSec);
  for (const v of Object.values(charmDocks)) v.update(clock.realDtSec);
  charmStrike.update(clock.realDtSec);
  const p = input.pointer;
  const enabled = !titleActive && !clock.paused && !recapView.active() && !enemyChoiceView.active()
    && eventState.state === 'NONE' && timeMode.mode === 'TURN' && !combat.defeated;
  const overPanel = enabled && p.overCanvas && charmTouch.contains(p.x, p.y);
  // 一枚絵を見ている間も、その子を見つめ続けている。カーソルを合わせてから graceSec 秒は、まだ見つめていない（猶予）
  const hovered = overPanel ? charmTouch.unit : gazedEnemy();
  if (hovered !== gazeHover.unit) { gazeHover.unit = hovered; gazeHover.sec = 0; }
  else if (hovered && dt > 0) gazeHover.sec += dt;
  const gazed = hovered && (overPanel || gazeHover.sec >= B.gaze.graceSec) ? hovered : null;
  combat.gaze.update(dt, gazed);
  const target = combat.gaze.target;
  const enemyScreen = target ? battleFx.toScreen(combat.body(target).x, combat.body(target).y) : null;
  charmTouch.update(clock.realDtSec, {
    gazed, gazeTarget: target, gazeSec: combat.gaze.sec, pointer: p, enabled, enemyScreen
  });
  // 拘束中に右クリック（自分から押し付ける）：カーソルのハートが下から満ちていく。満ちたら、もう離れられない
  const bound = combat.bound;
  if (bound && !clock.paused && (bound.selfLocked || (bound.pressing && (input.pointer.rightDown || input.isDown('selfPress'))))) {
    const fill = bound.selfLocked ? 1 : Math.min(1, (bound.holdSec ?? 0) / B.selfPress.lockSec);
    heartCursor.update(clock.realDtSec, { big: true, fill });
  } else {
    heartCursor.update(clock.realDtSec, { big: Boolean(charmTouch.hover || boundCharm.hover?.touchable || (!combat.bound && (pairView.hitAt(input.pointer.x, input.pointer.y) || npcView.hitAt(input.pointer.x, input.pointer.y)))) });
  }
}


// 敵を調べる（右ボタンの長押し・中クリック・Shift＋右クリック・V キー）。開いている間はゲームの時間を止める
let inspectOpen = false;
function inspectEnemy(unit) {
  if (inspectOpen) return;
  inspectOpen = true;
  clock.pause('inspect');
  openEnemyInspect({
    unit, save, B, combat,
    loadPortrait: (id) => loadEnemyPortrait(id),
    onClose: () => {
      inspectOpen = false;
      clock.resume('inspect');
    }
  });
}

// 画面上のボタンからの行動は、キー入力と同じ流れで探索へ渡す
const pendingUiActions = [];
function pushExploreAction(ev) {
  pendingUiActions.push({ shift: false, repeat: false, ...ev });
}
const input = new Input(window);
input.setBindings(save.settings.keyBindings);
input.setPointerMapper((x, y) => clientToLogical(layers.hires, B, x, y));
input.attach();

// 最初のキー入力かクリックで、音を使えるようにする
const unlockAudio = () => {
  audio.unlock();
  bgm.sync();
};
window.addEventListener('pointerdown', unlockAudio);
window.addEventListener('keydown', unlockAudio);

// タブを離れたら自動でポーズし、閉じる前にセーブする
window.addEventListener('blur', () => clock.pause('blur'));
window.addEventListener('focus', () => clock.resume('blur'));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) flushSave(save);
});
window.addEventListener('beforeunload', () => saveNow(save));
// 全画面（2026-12-09）：アプリでは、前に全画面で遊んでいたら全画面で始める。切り替えたら（F11・設定）覚えておく
onFullscreenChange((on) => {
  if (save.settings.fullscreen === on) return;
  save.settings.fullscreen = on;
  scheduleSave(save);
});
if (isApp() && save.settings.fullscreen) isFullscreen().then((on) => { if (!on) setFullscreen(true); });

eventState.on('watchdog', (owner) => {
  floatLog.push({ text: `イベントのロックを強制解除しました（${owner}）`, color: 'red', mark: '■', importance: 'major' });
});

const combat = exploration.combat;
// 技の回想の操作盤（2026-12-18。combat ができてから）
fxLabPanel = new FxLabPanel({ container: layers.container, B, combat, exploration, onEnd: () => { audio.playSE('uiClose'); endRecollection(); }, playSE: (id) => audio.playSE(id), note: (text) => floatLog.push({ text: `技の回想：${text}`, color: 'pink', mark: '✦' }) });
let runEndTitle = null;   // 冒険の終わり方（スキルウェブの全体図の見出し。showWebRecapIfAny）
combat.viewTilt = () => viewZoom.heightK();   // 足もとからの高さ → ワールドの北への量（傾き・遠近。2026-12-02）
// 2026-12-03：遠近のとき、床の点 (wx, wy) から高さ h の点が、画面で重なる床の点（ワールド）。
//   前は、高さを主人公の足もとの縮みで北へずらすだけで、台の上（高さ 120）や主人公から離れた所では、演出が体からずれていた
//   h：床・像の高さ（立体）。up：キャラの体の高さ（キャラは立て札のように、奥行きの大きさで描くので、画面で up × 大きさ だけ上）
combat.viewPoint = (wx, wy, h, up = 0) => {
  const P = viewZoom.persp;
  if (!P.on) return null;
  if (!h && !up) return { x: wx, y: wy };
  const raw = battleFx.toScreenRaw(wx, wy);
  const q = P.ground(raw.x, raw.y, h);
  if (q.z <= 1) return null;
  // 2026-12-06：遠くの子の頭の上が、地平線より上になると床の点が無く、傾きの式に落ちて、文字が体から大きくずれていた。地平線の少し下で止める
  const horizon = P.SY - (P.F * P.b) / Math.max(1e-6, P.a);
  const g = P.fromScreen(q.x, Math.max(horizon + 3, q.y - up * q.s));
  return g ? { x: wx + g.x - raw.x, y: wy + g.y - raw.y } : null;
};
// 演出の大きさを測る床の高さ（2026-12-17）：地下室・すり鉢の底で、上の階が見えなくなっているあいだは、主人公の床の高さ。ふだんは 0
battleFx.basePlane = () => {
  const h = exploration.hero;
  const m = exploration.map;
  if (!h || !m || (dungeonView.cellarK ?? 0) <= 0.5) return 0;
  return Math.min(0, liftAt(m, h.tx, h.ty, B.render.persp));
};
// 主人公の体の位置（文字・吹き出しが重なったら薄くする。2026-12-02）
battleFx.getHero = () => {
  const h = exploration.hero;
  if (!h || exploration.base) return null;
  return { x: combat.body(h).x, top: combat.head(h).y - 10, feet: combat.feetY(h) };   // 高い床の上でも（2026-12-03）
};
const flashbackFx = new FlashbackFx({
  cfg: B.flashbackFx,
  render: B.render,
  getTargets: () => (layers.pixel ? [layers.pixel] : [])
});
const inputGate = new InputGate({
  lockSec: B.flashbackFx.inputLockSec,
  isActive: () => combat.flashback.isErect()
});
const skillHud = new SkillHud({
  cfg: B.stage,
  render: B.render,
  fontFamily: B.ui.fontFamily,
  getSettings: () => save.settings,
  toScreen: (x, y) => battleFx.toScreen(x, y)
});
combat.on('skillName', (info) => {
  skillHud.show(info);
  // 最上位技：帯に、その子の一枚絵を出す
  if (info.ultimate && info.raceId) void loadEnemyPortrait(info.raceId).then((img) => skillHud.setPortrait(info.raceId, img)).catch(() => {});
  if (info.ultimate && info.raceId2) void loadEnemyPortrait(info.raceId2).then((img) => skillHud.setPortrait(info.raceId2, img)).catch(() => {});   // 組み合わせ技：二人目
});
combat.on('skillFlash', (info) => skillHud.flash(info));
combat.on('skillLine', (info) => skillHud.say(info));   // 技の最中の台詞：画面の下に字幕（2026-12-05）
// 永続デバフが効いた瞬間（吸われた瞬間など）：欄のアイコンが光る
combat.on('debuffFire', ({ id }) => markDebuffFire(id, clock.time));
// 特別な階に入った：名前と説明を、帯で
combat.on('floorTheme', ({ name, desc, color }) => {   // ログは combat の log（floorTheme）が出す
  skillHud.show({ key: 'floorTheme', title: `特別な階：${name}`, sub: desc, color, holdSec: 4.2 });
  later(0.5, () => audio.playSE('floorTheme'));   // 2026-12-11（階に着いた音のあとに）
});
exploration.on('heroTurnDone', () => {
  if (!combat.bound && timeMode.mode === 'TURN') {
    inputGate.onAction(Math.max(0, exploration.busySec ?? 0));
    if (combat.flashback.erectTurnsLeft() > 0) combat.flashback.onHeroTurn();
  }
});
timeMode.tickSecProvider = () => combat.climax.boundTickSec();
let boundPortraitLoading = false;
let titleActive = false;
let closeTitle = () => {};   // タイトル画面を閉じる（showTitleScreen が差し替える）
let gameMenu = null;
let pendingItemTurn = false;
let shopView = null;
const { charmCfg, loadEnemyPortrait, hasCharmVariant, openCharmEditor } = createCharmArt({ B, save });
const enemyChoiceView = new EnemyChoiceView({
  cfg: B.temptation,
  fontFamily: B.ui.fontFamily,
  loadPortrait: loadEnemyPortrait,
  onChoose: (answer) => combat.resolveChoice(answer),
  onWarning: () => audio.playSE('choiceWarning'),
  onBeat: (strength) => audio.playSE('lowMpHeartbeat', { gain: 0.45 + 0.4 * strength }),
  // 迷っているあいだの、ささやき（2026-12-11）：深まる誘い・手が寄った・すがる・手を止めた
  onWhisper: (kind) => audio.playSE({ push: 'sweetWhisper', last: 'closeBreath', hover: 'kissAir', plea: 'sweetWhisper', slip: 'insultGiggle' }[kind] ?? 'sweetWhisper', { gain: kind === 'slip' ? 0.5 : 0.7 }),
  isReduced: () => save.settings.flashback === 'reduced',
  timerSpeed: () => decisionSpeed(save.settings, B)   // 設定「選択肢の制限時間」（2026-12-09）
});
async function attachFlashbackArt(id, speciesId, attr, skillId, tx, ty) {
  try {
    const hero = exploration.hero;
    const side = bindSideOf(tx - hero.tx, ty - hero.ty, hero.dir);
    const img = await loadEnemyPortrait(speciesId, attr);   // その部位の別の画像があれば、それ
    if (!img) return;
    const point = getCharmPointsForAttr(save.persistent, speciesId, attr, B.charm)[0];
    const canvas = buildCharmCanvas(img, point, {
      ...charmCfg,
      outputPx: B.flashbackFx.art.outputPx
    }, side);
    flashbackFx.setArt(id, canvas);
  } catch (error) {
    console.error('フラッシュバックの絵を読み込めませんでした', error);
  }
}
const boundCharm = new BoundCharmView({
  cfg: charmCfg,
  getPoint: (speciesId, attr) => getCharmPointsForAttr(save.persistent, speciesId, attr, B.charm),
  loadPortrait: loadEnemyPortrait,
  getHero: () => exploration.hero
});
boundCharm.canTouch = (u) => (combat.bound?.defeatShow ? null : combat.boundTouchReachable(u));
boundCharm.getSoft = (u, attr) => {
  const v = getSoftness(u.speciesId, attr, B, save.persistent);
  return { hearts: softHearts(v, B), melting: softnessTier(v, B) === 'melting' };
};
const later = (sec, fn) => (sec > 0 ? clock.after(sec, fn) : fn());
// 敵どうしのこすり合わせのカットイン
const pairView = new PairBondView({
  loadPortrait: loadEnemyPortrait,
  getPoint: (speciesId, attr) => getCharmPointsForAttr(save.persistent, speciesId, attr, B.charm)[0],
  getCharmCfg: () => charmCfg,
  fontFamily: B.ui.fontFamily,
  pulseSec: B.pairBond.pulseSec,
  stages: B.pairBond.stages,
  durationSec: B.pairBond.durationSec,
  cfg: B.pairBond.view
});
// 冒険者が吸われている様子（吸っている子のチャームポイントの一枚絵）。カーソルを合わせ続けると、見入ってしまう
const npcView = new NpcBindView({
  loadPortrait: loadEnemyPortrait,
  getPoints: (speciesId, attr) => getCharmPointsForAttr(save.persistent, speciesId, attr, B.charm),   // 拘束と同じチャームポイント
  getCharmCfg: () => charmCfg,
  fontFamily: B.ui.fontFamily,
  cfg: { breakHits: B.npcAbsorb?.breakHits ?? 3 }
});
function shownNpcBinds() {
  if (titleActive) return [];
  return combat.adventurers().filter((a) => ((a.adv.binders.length && !(a.adv.down > 0)) || a.adv.absorb?.total > 0) && exploration.map.isVisible(a.tx, a.ty));   // 吸収のあいだも出す（2026-12-13）
}
// 捕まっている冒険者の頭の上（冒険者が吸われているように見せる。冒険者の向きには左右されない）
function npcAnchor(a) {
  return battleFx.toScreen(combat.body(a).x, combat.head(a).y - 118);   // 隣の子の名前・予告より上
}
// 見えている組すべて（それぞれ、その二人の頭上に出す。拘束中も出す）
function shownPairs() {
  if (titleActive) return [];
  return combat.bonds.active.filter((pr) => exploration.map.isVisible(pr.a.tx, pr.a.ty) || exploration.map.isVisible(pr.b.tx, pr.b.ty));
}
// 二人の頭の上の真ん中（画面の論理座標）
function pairAnchor(pr) {
  const ha = combat.head(pr.a);
  const hb = combat.head(pr.b);
  const pa = combat.body(pr.a);
  const pb = combat.body(pr.b);
  return battleFx.toScreen((pa.x + pb.x) / 2, Math.min(ha.y, hb.y) - 72);
}
const heroMpRatio = () => (combat.hs.maxMp > 0 ? combat.hs.mp / combat.hs.maxMp : 1);
// 危険度（2026-11-29。battle/combatThreat.js）：なめらかにして、鼓動・ふち・BGM・画面の外の気配へ
let threatLevel = 0;
let afterglowCalmSeen = false;   // 余韻に入った知らせ（1 回だけ）
let surroundK = 0;   // 包囲（2026-11-30。combatTactics.js）：画面が狭く暗くなる度合い（なめらかに）
const offscreenCues = createOffscreenCues({ B, combat, exploration, toScreen: (x, y) => battleFx.toScreen(x, y) });   // 画面の外の気配
const drainFx = new DrainFx({
  cfg: B.drainFx,
  render: B.render,
  getSettings: () => save.settings,
  getState: () => {
    const hero = exploration.hero;
    const climax = combat.climax;
    return {
      mpRatio: heroMpRatio(),
      threat: threatLevel,
      // The particle origin follows the center used by the bound charm portraits.
      hero: { x: charmCfg.anchorX, y: charmCfg.anchorY },
      climax: climax.isClimax()
        ? { progress: climax.duration > 0 ? Math.min(1, climax.elapsed / climax.duration) : 0 }
        : null,
      binders: (combat.bound?.binders ?? []).map((binder) => {
        const side = bindSideOf(
          binder.unit.tx - hero.tx,
          binder.unit.ty - hero.ty,
          hero.dir
        );
        return {
          front: { dx: 0, dy: -1 },
          back: { dx: 0, dy: 1 },
          left: { dx: -1, dy: 0 },
          right: { dx: 1, dy: 0 }
        }[side];
      })
    };
  }
});
const levelHud = new LevelHud({ B, getSettings: () => save.settings });
// 堕ち度のハートの刻印。段階が上がると BGM も甘くなる
const crest = new CorruptionCrest({ B, getPersistent: () => save.persistent, getSettings: () => save.settings });
bgm.setMood(crest.state.mood);
function refreshCorruption() {
  if (crest.refresh()) {
    floatLog.pushKind('corruptionUp', { name: CORRUPTION.names[crest.state.level] });
    if (crest.state.level >= CORRUPTION.max) floatLog.push({ text: '堕ちきった……吸われる量も、絶頂で減る HP も、いちばん多い', color: 'pink', mark: '♥', importance: 'major' });
    audio.playSE('conditionPermanent');
  }
  bgm.setMood(crest.state.mood);
}
// 敗北の回想。表示中はゲームの時計を止める
const recapView = new DefeatRecapView({
  fontFamily: B.ui.fontFamily,
  loadPortrait: withSpriteFallback(loadEnemyPortrait),   // 一枚絵が無い子は、ドット絵で（2026-12-08）
  onClose: () => {
    if (!pendingAfterDefeat) audio.playSE('uiClose');   // 2026-12-11（夢へ続くときは、夢の音が鳴る）
    clock.resume('recap');
    effects.liftBlackout();   // 回想を閉じたら、暗転が明ける
    if (pendingAfterDefeat) showDefeatDream();
  }
});
const heartbeat = new Heartbeat({
  cfg: B.drainFx.heartbeat,
  onBeat: ({ k }) => audio.playSE('lowMpHeartbeat', { gain: 0.6 + 0.4 * k })
});
/** 包囲（2026-11-30）：まわりから、暗い桃色の影が迫り、見える範囲が狭くなる（k：0〜1） */

function spatialAudioOptions(tx, ty) {
  if (!Number.isFinite(tx) || !Number.isFinite(ty)) {
    return { pan: 0, vertical: 0, behind: false };
  }
  const hero = exploration.hero;
  const dx = tx - hero.tx;
  const dy = ty - hero.ty;
  // 耳に吸い付いている子の音は、その耳から（キスの音と同じ側。2026-11-29：双子が両耳にいると、技の音だけ真ん中や反対から聞こえた）
  const ear = combat.earPanAt?.(tx, ty);
  if (ear != null) return { pan: ear, vertical: 0, behind: false, dist: 1, near: 1 };   // 耳に吸い付いている：耳元（2026-12-02）
  // 両耳をふさがれている（耳拘束）：方向つきの音から、左右と前後の向きが消える（どちらから来るか分からない。こもらせはしない）
  if (combat.bothEarsLocked?.()) return { pan: 0, vertical: 0, behind: false };
  return spatialFor(dx, dy, hero.dir, B.spatial);   // 2026-12-02：距離と耳元（横の隣は、耳のすぐそばで）
}

// 吸った数字（drain：吸った子）：その子のチャームポイントの絵が出ていれば、ドット絵（主人公の頭の上）ではなく、絵の上に（2026-11-23）
//   絵は数字より少し遅れて出ることがあるので、数字が出る瞬間に場所を決める
combat.on('fx', (e) => {
  if (bindQuietDrops(e)) return;   // 拘束中・絶頂中の小さな数字（2026-12-08）
  if (e.type === 'damage' && e.drain != null) {
    later(e.delay ?? 0, () => {
      const p = charmAnchorWorld(e.drain, String(e.text ?? '').startsWith('EXP'));
      battleFx.handle(p ? { ...e, delay: 0, x: p.x, y: p.y } : { ...e, delay: 0 });
    });
    return;
  }
  // 技で付いたデバフ（hold）：その子のチャームポイントの絵が出ていれば、絵の上に。読めるように、絵を少し長く残す（2026-11-27）
  if (e.type === 'callout' && e.drain != null) {
    const u = exploration.units.find((x) => x.id === e.drain);
    if (u && e.hold) charmStrike.holdFor(u.speciesId, (e.delay ?? 0) + 1.3);
    later(e.delay ?? 0, () => {
      const p = charmAnchorWorld(e.drain, false, false);
      // 続けて出た知らせ（デバフ・まき散らし）は、重ならないように上へ積む（1.2 秒のあいだ）
      const now = performance.now();
      while (anchoredCallouts.length && now - anchoredCallouts[0] > 1200) anchoredCallouts.shift();
      const up = p ? anchoredCallouts.length * 30 : 0;
      if (p) anchoredCallouts.push(now);
      battleFx.handle(p ? { ...e, delay: 0, x: p.x, y: p.y - 70 - up } : { ...e, delay: 0 });
    });
    return;
  }
  // チャームポイントで直接責められているあいだの揺れ・閃光は、小さく（2026-11-28）
  if (charmStrike.active && (e.type === 'shake' || e.type === 'flash')) {
    battleFx.handle(e.type === 'shake' ? { ...e, power: (e.power ?? 1) * 0.3 } : { ...e, alpha: (e.alpha ?? 0.3) * 0.4 });
    return;
  }
  battleFx.handle(e);
});
/** その子のチャームポイントの絵（直接責められる・一瞬のアップ）の、マップの座標。lower：2 つ目の数字（少し下に） */
const anchoredCallouts = [];   // 絵の上に出した知らせの時刻（積む高さ）
function charmAnchorWorld(unitOrId, lower = false, jitter = true) {
  const u = typeof unitOrId === 'object' ? unitOrId : exploration.units.find((x) => x.id === unitOrId);
  if (!u) return null;
  const a = charmStrike.anchorFor(u.speciesId) ?? flashbackFx.anchorFor(u.speciesId);
  if (!a) return null;
  const w = viewZoom.invert(a);   // 限界の寄り（2026-12-01）
  return { x: w.x + exploration.camera.x + (jitter ? (Math.random() - 0.5) * 70 : 0), y: w.y + exploration.camera.y + (lower ? 34 : 0) };
}
// 2026-12-13：選択肢の画面は、ほかの演出（搾り取り・スキルウェブの小窓・成長の札・一枚絵の場面・技の帯）が終わってから出す（重ねない）
//   待つのは、長くても CHOICE_WAIT_MAX 秒。出ているあいだは、それらの演出を止めておく（画面の裏で流れて、見逃さないように）
const CHOICE_WAIT_MAX = 4;
let choiceWait = null;   // { info, t }
const choiceQuiet = () => !statSqueeze.active() && !heroWebHud.lossBusy() && !girlGrowth.busy() && !soloView.active() && !combat.sceneSaying?.() && !skillHud.banner?.ultimate;
function choiceWaitFrame(dt) {
  if (!choiceWait) return;
  choiceWait.t += dt;
  if (!combat.choice) { choiceWait = null; return; }
  if (!choiceQuiet() && choiceWait.t < CHOICE_WAIT_MAX) return;
  const { info } = choiceWait;
  choiceWait = null;
  audio.playSE('choiceAppear');
  enemyChoiceView.show(info);
}
combat.on('enemyChoiceStart', (info) => {
  choiceWait = { info, t: 0 };
  choiceWaitFrame(0);
});
combat.on('enemyChoiceEnd', () => { choiceWait = null; enemyChoiceView.clear(); });
// ヒットストップ（2026-12-13。core/timer.js）：主人公の攻撃が当たった瞬間に、時間を一瞬止める
combat.on('hitSquash', ({ unit, delay = 0, power }) => later(delay, () => { if (exploration.units.includes(unit) || dungeonView.isFallen(unit)) dungeonView.viewFor(unit).hitSquash(power); }));   // 当たった子の体が弾む（2026-12-23）
combat.on('enemyFell', ({ unit, hitAt, was }) => dungeonView.addFallen(unit, hitAt, was));   // 倒した子は、当たるまで残って、弾けて消える（2026-12-22）
combat.on('hitStop', ({ delay = 0, sec }) => later(delay, () => clock.hitStop(sec)));
combat.on('heroSealHud', (ev) => hud.sealEvent(ev));   // 封印：スキルの枠に錠が落ちる・解ける（2026-12-21。ui/hudSlots.js）
// 絵が無いモーションは、近い絵で代わりに見せる（冒険者の女の子は、捕まった姿・倒れた姿を、命乞いの姿で）
const ANIM_FALLBACK = { bound: ['beg', 'hit'], down: ['beg', 'hit'], trance: ['idle'], skinship: ['cast'], gesture_lewd: ['trance'],
  // 2026-12-08：新しく足したコマ（上向きの攻撃・技の予告・技の種類ごと）。絵が届くまでは、近いコマで
  attack_up: ['attack_down'], skill_tell: ['skill_signature', 'charm'], skill_signature: ['charm'],   // 2026-12-19：看板のコマが無い絵は、チャームのコマで
  skill_breath: ['skill_signature', 'charm'], skill_stomp: ['attack_down', 'skill_signature'], skill_hip: ['skill_signature', 'attack_down'],
  skill_kiss: ['charm', 'skill_signature'], skill_cast: ['skill_signature', 'charm'], skill_clone: ['skill_signature', 'charm'],
  skill_carry: ['skill_signature', 'attack_down'],
  skill_sexyPose: ['skill_signature', 'charm'], skill_blowKiss: ['charm'], skill_pinkBreath: ['skill_signature'] };
const SKIP_MISSING = new Set(['gesture_pure', 'gesture_lewd', 'skinship']);   // しぐさ（2026-12-04）：絵も代わりも無ければ、何もしない（仮の跳ねる動きを出さない）
const LOOP_TAGS = new Set(['bound', 'bind_down', 'bind_side', 'bind_up', 'down']);
combat.on('anim', ({ unit, tag, alt, delay = 0, hold = false }) =>
  later(delay, () => {
    const view = dungeonView.viewFor(unit);
    if (tag === 'stop') {   // 続けていたモーション（拘束の姿など）をやめる
      view.action = null;
      return;
    }
    const tags = getSpriteSheet(unit.spriteId)?.meta.tags;
    const shown = tags && !tags[tag] ? [alt, ...(ANIM_FALLBACK[tag] ?? [])].find((t) => t && tags[t]) ?? tag : tag;
    if (SKIP_MISSING.has(tag) && !tags?.[shown]) return;
    // 拘束の姿は続ける（代わりの絵でも）。倒れた姿を続けるのは、冒険者だけ（主人公の敗北の姿は、今までどおり）
    const loop = LOOP_TAGS.has(tag) && (tag !== 'down' || unit.kind === 'adventurer' || hold);   // hold（2026-12-07）：転ばされた主人公は、倒れたまま
    view.play(shown, { once: !loop });
    if (loop && view.action) view.action.loop = true;
    view.bounce?.(/^(skill|charm|bind|beg)/.test(tag) ? 1 : /^(attack|hit|bound)/.test(tag) ? 0.7 : 0.4);   // 胸・お尻がはずむ（2026-11-30）
  })
);
// 効果音・キスの音・録音の受け口（ui/gameAudio.js）
const { updateKissBindStreams } = installGameAudio({ B, combat, exploration, audio, clock, later, spatialAudioOptions, charmStrikeActive: () => charmStrike.active, fxHandle: (e) => battleFx.handle(e) });
combat.on('log', (kind, params) => floatLog.pushKind(kind, params));
// 拘束中、ドレインパルスごとに、その子の絵の上へ「-N EXP」
// 見せつけの誘い：その子の一枚絵が浮かび、見せつけた部位が「触って？」と手招きする
charmTouch.onInviteRefused = (unit) => combat.refuseInvite(unit);
// おかわりの誘い：吸い取った経験値を、チャームポイントで見せびらかす
const encoreShow = new EncoreShowView({
  loadPortrait: (id, attr) => loadEnemyPortrait(id, attr),   // チャームポイントごとの別の画像（2026-12-01：部位が渡っていなかった）
  getPoint: (speciesId, attr) => getCharmPointsForAttr(save.persistent, speciesId, attr, B.charm)[0],
  getCharmCfg: () => charmCfg,
  fontFamily: B.ui.fontFamily
});
// 技で果てる「その子のシーン」
const soloView = new SoloSceneView({
  B,
  loadPortrait: (id, attr) => loadEnemyPortrait(id, attr),   // チャームポイントごとの別の画像（2026-12-01：部位が渡っていなかった）
  onPeak: () => { if (!combat.soloPeak()) soloView.climaxEnded(); },
  onEnd: () => { combat.soloEnd(); scheduleSave(save); },
  onBeat: (i) => combat.soloFlowBeat(i),   // 流れの型の段：経験値が濃くなる
  playSE: (id, opts) => audio.playSE(id, opts),
  getPoint: (speciesId, attr) => getCharmPointsForAttr(save.persistent, speciesId, attr, B.charm)?.[0] ?? null   // その技の部位のチャームポイント
});
/** だれかのシーンのあいだで、管・オーブにかかっている演出が、そのシーンの子のものでない（止めておく） */
function hudFxFrozen() {
  const s = combat.solo;
  if (!s) return false;
  const ids = new Set(s.units.map((u) => u.id));
  const owners = [...(combat.acaList?.() ?? []).map((st) => st.by), combat.slSleeve?.owner, combat.knead?.by];
  return !owners.some((id) => id != null && ids.has(id));
}
combat.on('soloScene', (info) => {
  charmTouch.invite = null;
  soloView.show(info);
});
combat.on('soloPulse', ({ lost = 0 } = {}) => soloView.onDrain(Math.min(1, 0.35 + lost / Math.max(1, expPopupRef() * 0.4))));   // 吸われた量が多いほど、たくさん吸い込まれる
// その子のシーン：吸われた経験値は、吸った子の一枚絵の上に（画面の座標 → マップの座標）
const soloAnchorWorld = (unit) => {
  const a = soloView.anchorFor(unit);
  if (!a) return null;
  const w = viewZoom.invert(a);   // 限界の寄り（2026-12-01）
  return { x: w.x + exploration.camera.x, y: w.y + exploration.camera.y };
};
combat.on('soloDrainPopup', ({ unit, amount, delay = 0 }) => {
  if (!(amount > 0)) return;
  later(delay, () => {
    const p = soloAnchorWorld(unit);
    if (p) battleFx.handle({ type: 'damage', x: p.x, y: p.y, text: `EXP -${amount.toLocaleString()}`, style: 'exp', big: true });
  });
});
combat.on('soloClimaxEnd', () => soloView.climaxEnded());
// 最後のドレイン：溜め（台詞）→ チャームポイントで絞る。技のシーンなら一枚絵で、拘束ならチャームポイントの枠で
combat.on('finalDrainCharge', (e) => { if (soloView.active()) soloView.finalCharge(e); });
combat.on('finalSqueeze', (e) => {
  if (soloView.active()) soloView.finalSqueeze(e);
  if (combat.bound) {
    boundCharm.kick();
    if (e.unit) boundCharm.suck(e.unit, 1);
  }
});
combat.on('soloSceneEnd', ({ defeated } = {}) => { if (defeated) soloView.clear(); });
combat.on('encoreStart', ({ encore }) => {
  // 見せつけの誘いが出ていたら閉じる（おかわりの誘いを優先）
  charmTouch.invite = null;
  charmTouch.hide();
  encoreShow.show({ unit: encore.unit, attr: encore.attr, amount: encore.amount, total: encore.total, theme: combat.theme(encore.unit) });
});
combat.on('encoreEnd', () => encoreShow.hide());
exploration.onBeginTurn = () => {
  if (combat.encore) combat.answerEncore('refuse');   // 誘いに答えずに動いた：離れる
  if (!charmTouch.invite) return;
  const unit = charmTouch.invite.unit;
  charmTouch.invite = null;
  charmTouch.hide();
  combat.refuseInvite(unit);
};
combat.on('charmBurn', ({ unit, attr, turns, delay }) => {
  const th = combat.theme(unit);
  charmBurn.start({ speciesId: unit.speciesId, attr, name: unit.name, label: ATTRS[attr]?.label ?? '', color: th.main, glow: th.glow, turns, delay });
});
// チャームポイントで直接責められる（拘束の遅いリズム・必殺技）。フラッシュバックを切っていれば出さない
const charmStrike = new CharmStrikeView({
  loadPortrait: (id, attr) => loadEnemyPortrait(id, attr),   // チャームポイントごとの別の画像（2026-12-01：部位が渡っていなかった）
  getPoints: (id, attr) => getCharmPointsForAttr(save.persistent, id, attr, B.charm),
  charmCfg,
  // 一枚絵が無い子：吸われる流れは、マップの上のその子の胸のあたりへ（2026-12-15）
  unitAnchor: (unitId) => {
    const u = exploration.units.find((x) => x.id === unitId);
    return u ? battleFx.toScreen(combat.body(u).x, combat.body(u).y - 10) : null;
  }
});
combat.on('charmStrike', (o) => {
  if ((save.settings.flashback ?? 'full') === 'off') return;
  void charmStrike.start(o);
});
combat.on('charmDock', ({ slot, unit, attr }) => {
  const v = charmDocks[slot];
  if (!v || (v.burn && !v.burn.fadeOut)) return;   // もう出ている
  const th = combat.theme(unit);
  v.start({ speciesId: unit.speciesId, attr, name: unit.name, label: ATTRS[attr]?.label ?? '', color: th.main, glow: th.glow, turns: 1 });
});
combat.on('showOffInvite', ({ unit, attr, sec }) => {
  charmTouch.inviteFrom(unit, attr, sec, battleFx.toScreen(combat.body(unit).x, combat.body(unit).y));
});
combat.on('selfPressPulse', () => boundCharm.kick());
combat.on('spillBindBurst', ({ n = 1 }) => boundCharm.spillBurst(n));   // こぼれ拘束：真ん中の絵から、噴き出す（2026-11-29）
// 経験値の濃さ（画面の左側。上限なし）
const densityGauge = new DensityGauge(B);
// 2026-12-16：getStart＝冒険の始めに持っていたノード（save.currentRun.heroWebStart。冒険に出て最初に見たときに写す。resetRun で消える）。吸われたノードを割れた台座で見せる
const heroWebHud = new HeroWebHud({ getP: () => save.persistent, getStart: () => (exploration.base || !save.currentRun?.hero ? null : (save.currentRun.heroWebStart ??= heroOwnedIds(save.persistent))), font: B.ui.fontFamily });   // 2026-12-15：レベルの横の、勇者のウェブ
// 2026-12-14：ぴゅっぴゅの雫が、相手にかかる（ふだんはその子のスキルウェブへ・一枚絵の絶頂ではチャームポイントへ → 吸いこんで、その子のウェブへ）
const densityFeed = new DensityFeedFx({ getP: () => save.persistent, getB: () => B }); densityFeed.font = B.ui.fontFamily;
const onomaLayer = new OnomaLayer();   // 画面の座標のオノマトペ（ぴゅっぴゅ。2026-12-16）
let lastSpurtAt = -9;
void loadGameFonts();
let webMixShown = 0;   // 管の中に見えている、溶けたノードの数（届いた分だけ。2026-12-16）
let webMixSent = 0;    // 窓から送り出した数
let gaugeMouth = null;     // 管の口（画面の座標。毎フレーム、描くところで決める）
let hudClusterRight = 0;  // 左下の、レベル・濃さ・ウェブの右はし（画面の座標。ログはこの右から）
let feedPanelAt = null;    // ぴゅっぴゅの行き先の、相手のウェブを出す所（勇者のウェブの右。2026-12-15）
let feedLead = null;       // ぴゅっぴゅをかける相手（濃さが使われた瞬間の、正面 → 後ろ → 横・シーンの主役）
densityFeed.playSE = (id, o) => audio.playSE(id, o);
combat.on('climaxWebFrom', (o) => densityFeed.beginClimax(o));   // 絶頂の拍ごとに、その子のウェブが進む（2026-12-22。ui/webClimax.js）
densityFeed.onCharmHit = (k) => soloView.onFed(Math.min(1, k * 6));
let spurtSid = null;       // ノードを抜き取った子（そのぴゅっは、この子のウェブへ。2026-12-15）
let spurtBloom = 0;        // そのぴゅっで、その子のウェブに咲かせるノードの数
// 絶頂のぴゅっを、射精音に合わせる（2026-12-21）：射精音（climaxBurst・climaxLevelDown）が鳴るたび、音の山（cumBeatSec 秒後）で、管から、ぴゅっ。
//   拍が来ないまま、使われた濃さがたまったら、管のほうから射精音を頼む（onCumCall）
const cumBeatLater = (delay = 0) => (densityGauge.cumCalled = true) && later(Math.max(0.01, delay + (B.expDensity.cumBeatSec ?? 0.3)), () => densityGauge.cumBeat());   // 音と同じ時計（ui/gameAudio.js も later）
combat.on('se', ({ id, delay = 0 }) => { if (id === 'climaxBurst' || id === 'climaxLevelDown') cumBeatLater(delay); });
densityGauge.onCumCall = () => { audio.playSE('climaxLevelDown', { gain: B.expDensity.cumCallGain ?? 0.8, exact: true }); cumBeatLater(0); };
densityGauge.onSpurt = (k, big) => {
  if (!gaugeMouth || exploration.base) return;
  const sf = soloView.feedTarget?.() ?? null;
  const unit = feedHost() ?? sf?.unit ?? combat.squeezeLead?.()?.unit ?? feedLead;
  const hk = hudScaleOf(save);
  // 2026-12-15：相手のウェブは、いつも管の真上（絵のチャームポイントの方へは飛ばさない）。勇者のウェブの光が、枝管から管へしぼり出される
  const panelAt = feedPanelAt ?? { x: gaugeMouth.x, y: gaugeMouth.y - 100 * hk, r: 56 * hk };
  heroWebHud.drain(k);
  densityFeed.launch(gaugeMouth, { k, big, sid: spurtSid ?? unit?.speciesId ?? null, charm: null, panelAt, bloom: spurtBloom, jet: !densityGauge.part?.tj, hk });   // 触手が管の口を咥えているときは、噴き上げの絵は出さない（口に吸いこまれる）
};
/** 主人公の頭（画面の座標）。地図が無い・タイトルでは null（2026-12-15） */
function heroHeadScreen() {
  const hero = exploration.hero;
  if (titleActive || !hero || !exploration.map) return null;
  return battleFx.toScreen(combat.body(hero).x, combat.head(hero).y);
}

/** いま相手をしている子（濃さの管の上に、その子のウェブを出す）：一枚絵の主役 → 搾っている子 → 拘束している子 → となりの子 */
function feedHost() {
  if (titleActive || exploration.base || !exploration.map) return null;
  const sf = soloView.feedTarget?.()?.unit;
  if (sf) return sf;
  const sq = combat.squeezeLead?.()?.unit;
  if (sq) return sq;
  const bd = combat.bound?.binders?.[0]?.unit;
  if (bd) return bd;
  const hero = exploration.hero;
  let best = null;
  let bd2 = Infinity;
  for (const u of exploration.units) {
    if (u.kind !== 'enemy' || u.hp <= 0 || !exploration.map.isVisible(u.tx, u.ty)) continue;
    const d = Math.max(Math.abs(u.tx - hero.tx), Math.abs(u.ty - hero.ty));
    if (d <= 2 && d < bd2) { best = u; bd2 = d; }
  }
  return best;
}
// 2026-12-11：失うときの音（我慢の段・削れ・HP・濃さ。ui/lossAudio.js）
const lossAudio = new LossAudio({ B, playSE: (id, o) => audio.playSE(id, o) });
let feedAcc = 0;   // まだ演出にしていない、小さな濃さの増え（2026-12-21）
/** 濃さの増えを、演出 1 回ぶんにまとめる。増え以外（使われた・冷えた・薄れた）は、そのまま通す。まだ足りなければ null */
function feedBatched(ev) {
  if (!(ev.gain > 0) || ev.cooled || ev.decay || ev.spent) return ev;
  const min = B.expDensity.feedBatch ?? 1;
  feedAcc += ev.gain;
  if (feedAcc < min) return null;
  const gain = feedAcc;
  feedAcc = 0;
  return { ...ev, gain };
}
combat.on('expDensity', (ev) => {
  // 2026-12-13：濃さが使われて、ぴゅっぴゅするとき：相手（正面 → 後ろ → 横・シーンの主役）のチャームポイントが、管を搾る
  if (ev.spent) { const L = combat.squeezeLead?.(); feedLead = L?.unit ?? combat.climaxBinders?.()[0]?.unit ?? combat.climaxBy ?? combat.solo?.units?.[0] ?? feedLead; if (L) ev = { ...ev, part: L.tail ? 'tail' : L.part, tail: L.tail ?? null, partColor: combat.theme(L.unit)?.main ?? '#ff6fb8' }; }
  if (ev.spent && -ev.gain > 0.5 && gaugeMouth && performance.now() / 1000 - lastSpurtAt > 0.4) {   // ぴゅっぴゅ：管の口と、主人公の上に、桃色のオノマトペ（2026-12-16）
    lastSpurtAt = performance.now() / 1000;
    const sp = onomaForSpurt(-ev.gain);
    onomaLayer.push({ text: sp.text, x: gaugeMouth.x + 170 + sp.lv * 24, y: gaugeMouth.y + 92, size: 20 + sp.lv * 6, strong: sp.lv >= 1, life: 1.1 + 0.25 * sp.lv, rise: 20 });
    if (sp.lv >= 1 && exploration.hero) { const q = battleFx.toScreen(combat.body(exploration.hero).x, combat.head(exploration.hero).y - 40); onomaLayer.push({ text: sp.text, x: q.x + 90, y: q.y - 36, size: 22 + sp.lv * 6, strong: true, life: 1.3, delay: 0.12, rise: 26 }); }
  }
  // 2026-12-21：小さな増え方（ためられているあいだ、毎コマ +0.1 ほど）は、ためておいて、合わせて feedBatch（1）になったら、1 回ぶんの演出にする。
  //   前は、1 コマごとに「濃さが届いた」演出が最小の数で出て、火花も雫も、上限に張りついていた（コマ数が倍なら、出る回数も倍）。大きく増えたときは、すぐ出す
  const fed = feedBatched(ev);
  if (fed) { densityGauge.onChange(fed); if (fed.gain > 0 && !fed.cooled && !fed.decay && !fed.spent) { levelHud.onFeed(fed.gain); heroWebHud.onFeed(fed.gain); } } lossAudio.onDensity(ev, { live: !exploration.base && !clock.paused }); });
// 拘束中に使われた技：その子のチャームポイントの絵の上に出す
combat.on('boundSkillShow', ({ unit, title, sub, color, kind }) => {
  boundCharm.addSkillShow(unit, { title, sub, color, kind }, B.ui.fontFamily);
  audio.playSE(kind === 'bind' ? 'climaxExtend' : 'heartPop', { gain: 0.8 });
});
// 重ね責め：紋章を出し、同じ部位のパルスで光らせる
let sameAttrEmblem = null;
combat.on('sameAttrTier', (info) => {
  sameAttrEmblem = { ...info, age: 0, flash: 1 };
  audio.playSE('climaxExtend', { gain: 0.7 });
});
combat.on('bindDrainPopup', ({ unit }) => {
  if (!sameAttrEmblem || !combat.bound) return;
  const b = combat.bound.binders.find((x) => x.unit === unit);
  if (b && b.attr === sameAttrEmblem.attr) sameAttrEmblem.flash = 1;
});
combat.on('bindDrainPopup', ({ unit, exp, mp, pressing, soft }) => {
  boundCharm.addExpPopup(unit, exp, expPopupRef(), B.ui.fontFamily, mp, pressing, B.expPopup.smallRatio / B.expPopup.bigRatio, soft ?? 0.5, combat.drainBig ? 1 : B.expPopup.normalMaxT);   // いちばん大きな文字は、経験値ドレインが主体の技と絶頂だけ
  boundCharm.suck(unit, soft ?? 0.5);   // 柔らかさで変わる、吸い上げの波形
  effects.softEdgeOnPulse(soft ?? 0, combat.theme(unit));
});
// 耳拘束（combatEarLock.js）：キスのたびに、画面のその耳の側へキスマーク。キス小悪魔のバキュームは、吸い付いている間ずっと録音が鳴る
combat.on('earKissMark', ({ side }) => {
  const W = B.render.logicalWidth;
  const H = B.render.logicalHeight;
  // その耳の側の、画面の外寄り 3 割くらいに散らす（2026-11-28：広くした）
  const fx = 0.05 + Math.random() * 0.27;
  kissMarks.stamp({ x: W * (side === 'R' ? 1 - fx : fx), y: H * (0.18 + Math.random() * 0.62) });
});
// 画面のどこかにキスマーク（投げキッスのバニーの投げキッス：ウェブで強くなると。n こ）
// 体の痕（2026-12-02）：チャームポイントで直接責められた所に。口はキスマーク・吸い付きは吸い痕・ほかは部位の痕
combat.on('bodyMark', ({ attr, power = 1, motion, n = 1 }) => {
  if (atBase()) return;
  if ((B.bodyMark?.skipAttrs ?? []).includes(attr)) return;   // 2026-12-03：胸・尻で責められた痕は、残さない
  const h = exploration.hero;
  const hero = h ? battleFx.toScreen(combat.body(h).x, combat.body(h).y - 20) : null;   // 主人公のまわりは避ける
  for (let i = 0; i < n; i++) {
    if (motion === 'suck') bodyMarks.stamp({ kind: 'suck', power, hero });
    if (attr === 'mouth') {
      const scale = 0.8 + 0.12 * power;
      const p = bodyMarks.pickSpot((B.kissMark?.sizePx ?? 240) * scale, hero);
      if (p) kissMarks.stamp({ x: p.x, y: p.y, scale });
    } else if (motion !== 'suck' || Math.random() < 0.5) bodyMarks.stamp({ kind: attr, power, hero });
  }
});
combat.on('screenKissMark', ({ n = 1, scale = 1 }) => { if (atBase()) return; for (let i = 0; i < n; i++) kissMarks.stamp({ scale }); });   // 拠点では押さない（遅れて届いたもの）   // scale：正面からの遠距離攻撃は大きい
combat.on('drainPulse', ({ strength = 1, delay = 0 }) =>
  later(delay, () => drainFx.pulse(strength))
);
// 敵が吸い取った経験値のポップアップ。続けざまのヒットは短い間まとめて1つにする。
// 量が多いほど大きく、濃いピンクになる（基準は主人公の今のレベルの必要EXP）
const pendingExpPopups = new Map();
// 大きさの基準：主人公が次のレベルに上がるのに必要な経験値 × bigRatio で最大
function expPopupRef() {
  return Math.max(1, (B.battle.exp.ref ?? expNeeded(combat.hs.level, B)) * B.expPopup.bigRatio * combat.stackedFallMul());
}
combat.on('enemyExperience', ({ enemy, amount: units, shown, big }) => {
  if (enemy?.bonding) return;   // こすり合わせ中に得た経験値は、ポップアップしない（うるさくなるので）
  const amount = Math.round(shown ?? units);   // 見せるのは、主人公が失ったのと同じ本物の単位
  if (!(amount > 0)) return;   // 見せない分（見入っている間の MP など）
  world.noteDrain(enemy, Boolean(big));   // 吸った子の合図：目の光・立ちのぼる気とハート・舌なめずり（2026-12-20）
  const cur = pendingExpPopups.get(enemy);
  if (cur) {
    cur.amount += amount;
    cur.big ||= Boolean(big);
    return;
  }
  pendingExpPopups.set(enemy, { amount, big: Boolean(big) });
  later(B.expPopup.mergeSec, () => {
    const total = pendingExpPopups.get(enemy)?.amount ?? amount;
    const bigOk = pendingExpPopups.get(enemy)?.big ?? false;
    pendingExpPopups.delete(enemy);
    const ref = expPopupRef();
    // 拘束中の分は、ドレインパルスごとのポップアップ（bindDrainPopup）で出す
    if (combat.bound?.binders.some((binder) => binder.unit === enemy)) return;
    if (!exploration.units.includes(enemy)) return;
    // その子のシーンの最中は、その子の一枚絵の上に
    const onPortrait = soloView.active() ? soloAnchorWorld(enemy) : charmAnchorWorld(enemy, true);   // チャームポイントの絵が出ていれば、その上に
    const pos = onPortrait ?? { x: combat.body(enemy).x, y: combat.head(enemy).y - 24 };
    battleFx.handle({ type: 'expGain', x: pos.x, y: pos.y, amount: total, ref, low: B.expPopup.smallRatio / B.expPopup.bigRatio, tMax: bigOk ? 1 : B.expPopup.normalMaxT });
  });
});
// 経験値を吸われたとき：レベル表示の演出と音（音は短い間隔で鳴りすぎないようにする）
let lastExpDrainSe = -Infinity;
let lastSquishSe = -Infinity;
let lastLevelDownSe = -Infinity;   // 2026-12-15：レベルが下がる音は長いので、続けざまには重ねない
combat.on('heroExpDrained', (info) => {
  levelHud.onDrain(info, combat.hs);
  if (info.quiet && !info.levelsLost) return;   // 見とれている間は、音を立てずに、じーっと減っていく
  // 吸われた多さ（0〜1）：1 回の目安の量を 1 として。音の大きさ・長さ・下に敷く「じゅるる」の強さ（2026-12-15）
  const big = Math.min(1, info.amount / Math.max(1, B.battle.expDrainBase * 0.6 * combat.stackedFallMul()));
  //   2026-12-17：レベルの宝石からチャームポイントへの流れ（charmStrike.siphon）と、下に敷く「じゅるる」（audio.feedDrain）は外した
  // 経験値を吸われるたびに「ぐにっ、ぐにっ」
  if (performance.now() / 1000 - lastSquishSe >= B.audio.squishIntervalSec) {
    lastSquishSe = performance.now() / 1000;
    audio.playSE('expSquish', { gain: 0.8 + 0.2 * Math.min(1, info.amount / Math.max(1, B.battle.expDrainBase * 0.2 * combat.stackedFallMul())), params: { ...(info.soft != null ? { soft: info.soft } : {}), attr: info.sound ?? info.attr, big } });   // 部位ごとに（その子だけの音があれば、それで）、吸われる音が違う
  }
  if (info.levelsLost > 0 && clock.time - lastLevelDownSe >= (B.audio.levelDownGapSec ?? 0.9)) {
    lastLevelDownSe = clock.time;
    audio.playSE('levelDown', { params: { levels: info.levelsLost, attr: info.attr } });
  } else if (clock.time - lastExpDrainSe >= B.levelHud.drainSeIntervalSec) {
    lastExpDrainSe = clock.time;
    audio.playSE('expDrained', { params: { attr: info.attr, big: info.levelsLost > 0 ? 1 : big } });   // 続けざまにレベルが下がった：長い音を重ねず、強い吸われる音で
  }
});
combat.on('debuffDeepen', ({ id }) => markDebuffDeepen(id, clock.time));
// 誘惑に引き寄せられて、一歩ずつ歩いていく足音
combat.on('heroPulled', () => {
  stepAlt = !stepAlt;
  audio.playSE('footstep', { params: { alt: stepAlt }, gain: 0.8 });
});
// 複数方向からの拘束の陣形：音のこもりと、画面の縁・表示
let bindFormation = null;
combat.on('bindFormation', ({ formation }) => {
  bindFormation = formation && formation.ids.length ? formation : null;
  audio.setMuffle(bindFormation?.muffle ?? 0);
});
// 小悪魔たちの連携：左右の耳元で囁かれ、しばらく音がこもる
combat.on('uniteWhisper', ({ sec }) => {
  audio.setMuffle(0.7);
  { const h = heroHeadScreen(); if (h) { sensual.breath({ x: h.x - 100, y: h.y + 4 }, { x: h.x - 30, y: h.y + 10 }, 2); sensual.breath({ x: h.x + 100, y: h.y + 4 }, { x: h.x + 30, y: h.y + 10 }, 2); } }   // 左右の耳元へ
  later(sec, () => audio.setMuffle(bindFormation?.muffle ?? 0));
});
combat.on('learning', (events) => announceLearning(events));
// 甘い吐息の技（2026-12-15）：その子の口元（または弾の出どころ）から、主人公の顔へ、もやが流れる
combat.on('breathPuff', ({ by = null, from = null, n = 3 }) => {
  if (atBase()) return;
  const h = heroHeadScreen();
  if (!h) return;
  const f = by ? battleFx.toScreen(combat.body(by).x, combat.head(by).y + 10) : from ? battleFx.toScreen(from.x, from.y) : null;
  if (f) sensual.breath(f, { x: h.x + (f.x < h.x ? -30 : 30), y: h.y + 10 }, n);   // 耳もとまで（顔の上には重ねない）
});
// スキルウェブが進んだ：右上に、その子のウェブを小さく出して、開いたノードを 1 つずつ光らせる（2026-12-09）
// 2026-12-12：右上の地図（ミニマップ）に重ならないよう、地図の左に出す（地図を出していなければ、右上の隅）
const webToastAnchor = () => {
  const r = layers.container.getBoundingClientRect();
  const k = r.width / B.render.logicalWidth;
  const mapW = save.settings.showMinimap && exploration.map ? exploration.map.w * B.explore.minimapScale + 16 + 4 + 12 : 12;
  return { top: r.top + MINIMAP_TOP * k, right: window.innerWidth - r.right + mapW * k };   // 2026-12-15：上の行は、階の名前
};
const webToast = createWebProgressToast({ save, B, playSE: (id, o) => audio.playSE(id, o), fontFamily: B.ui.fontFamily, anchor: webToastAnchor });
// 2026-12-11：拘束している子のウェブが進んだときは、右上ではなく、その子の絵の横（拘束している側）に出す
combat.on('webProgress', (info) => {
  const binder = combat.bound?.binders?.find((b) => b.unit?.speciesId === info.speciesId)?.unit;
  const make = {
    create: () => createWebMini({ p: save.persistent, B, speciesId: info.speciesId, before: info.before, after: info.after, rank: info.rank, playSE: (id, o) => audio.playSE(id, o), font: B.ui.fontFamily }),
    merge: (mini) => { mini.merge({ after: info.after, rank: info.rank }); return true; }
  };
  densityFeed.refresh(info.speciesId);   // 管の上のその子のウェブも、描き直す（2026-12-15）
  if (densityFeed.takeClimaxSeen(info.speciesId)) return;   // 絶頂の拍ごとに、管の上で見せた子（2026-12-22）
  if (binder && boundCharm.addWebShow(binder, make)) return;
  webToast.push(info);
});
// 2026-12-11：自分のスキルウェブのノードが無くなった（こぼれた・吸われた・拾われた・書き換えられた）：左に、そのノードのまわりを拡大して見せる
// 2026-12-15：右下の別の枠（ui/heroWebLossFx.js）はやめた。左下の勇者のウェブの窓から、そのノードが抜き取られて、枝管 → 濃さの管 → ぴゅっと、その子のウェブへ
combat.on('heroWebLoss', (info) => {
  audio.playSE(info.mode === 'rewrite' ? 'webRewrite' : 'webAbsorbed');
  const sid = info.by?.speciesId ?? null;
  const ids = info.ids ?? [];
  const onArrive = () => {
    if (!sid || exploration.base) return;
    spurtSid = sid;
    spurtBloom = Math.max(1, ids.length);
    densityGauge.spurt(25, false);
    spurtSid = null;
    spurtBloom = 0;
  };
  // 拾われた（taken）：もう床にこぼれていたもの。ウェブの窓からは抜かずに、そのまま、その子のウェブへ（2026-12-15）
  if (info.mode === 'taken') { later(0.35, onArrive); return; }
  heroWebHud.loseNodes({ ids, mode: info.mode, color: info.by?.color ?? info.partColor ?? '#ff4fa3', onArrive });
});
// 耐性・攻撃力を搾り取られる（2026-12-12。ui/statSqueezeFx.js）：左の HUD のゲージを取り出して、その子のチャームポイントで搾る
const statSqueeze = new StatSqueezeFx({ font: B.ui.fontFamily, playSE: (id) => audio.playSE(id) });
// もみほぐし（2026-12-15。battle/combatKnead.js・ui/kneadFx.js）：レベルの宝石と勇者のウェブを、両手でもみもみ。押しきるたびに、管へ雫が送られる
const kneadFx = new KneadFx({ font: B.ui.fontFamily, onPress: (w) => { if (w === 'web') heroWebHud.onFeed(1); else levelHud.onFeed(1); audio.playSE('expSquish', { gain: 0.35 }); } });
combat.on('knead', (ev) => kneadFx.start(ev));
// 金的（2026-12-15。battle/combatKick.js・ui/kickFx.js）：構えると、右から足がのぞく（2026-12-18：下からは出さない）。蹴られると、ぶら下がった宝石とウェブが跳ね上がって揺れ、中身がこぼれる
const kickFx = new KickFx({ font: B.ui.fontFamily });
combat.on('kickWindup', ({ color, type }) => kickFx.windup(color, type));
combat.on('kickCancel', () => kickFx.cancel());
combat.on('kick', ({ color, type }) => kickFx.kick(color, type));
combat.on('kickWhiff', ({ type } = {}) => kickFx.whiff(type));
combat.on('kickAche', (ev) => kickFx.acheEvent(ev));   // 当たったあとの、じんじん（2026-12-18）
// おたま肥大魔法（2026-12-15。battle/combatOtama.js・ui/otamaFx.js）：宝石とウェブ（2 つの玉）が、むくむくっとふくらむ。歩くたびに、こすれ合って管へ雫
const otamaFx = new OtamaFx({ font: B.ui.fontFamily });
combat.on('otama', ({ color, stacks }) => otamaFx.cast({ color, stacks }));
combat.on('otamaEnd', ({ quiet } = {}) => { if (quiet) otamaFx.clear(); else otamaFx.end(); });
combat.on('otamaRub', ({ stacks = 1 }) => {
  kickFx.nudge(Math.min(0.6, 0.2 + 0.12 * stacks));   // 2026-12-18：はね返りは小さく（押し合ったまま、上下にすれ違ってこすれる。otamaFx.press）
  otamaFx.rub();
  levelHud.onFeed(1);
  heroWebHud.onFeed(1);
});
combat.on('kneadTick', () => kneadFx.tick());
// 触手（2026-12-17。battle/combatTentacle.js・ui/tentacleFx.js）：魔法陣から伸びて、レベルの宝石・勇者のウェブに吸いつく
const tentacleFx = new TentacleFx();
combat.on('tentacle', (ev) => tentacleFx.on(ev));
// 東洋の町の子（2026-12-15。battle/combatEast.js）：HUD に直接。札は管の先端・指わっかは管・注射はウェブの玉と堕ち度のハート・カリカリは管の先っぽ
const sealTagFx = new SealTagFx({ font: B.ui.fontFamily });
combat.on('sealTag', (ev) => sealTagFx.event(ev));
const ringStrokeFx = new RingStrokeFx({ font: B.ui.fontFamily, onBeat: () => { levelHud.onFeed(1); heroWebHud.onFeed(1); } });
combat.on('ringStroke', (ev) => ringStrokeFx.event(ev));
const syringeFx = new SyringeFx({ font: B.ui.fontFamily, onPierce: () => heroWebHud.onFeed(1) });
combat.on('syringe', (ev) => {
  syringeFx.event(ev);
  if (ev.target === 'fall' && !ev.end) { crest.inject({ from: ev.from ?? 0, up: ev.up ?? 0 }); crest.setSwell(ev.swell ?? 0, Boolean(ev.swelled)); }   // 堕ち度のハートが満ちる・肥大する（2026-12-18）
  if ((ev.target === 'fall' && ev.end) || ev.clear) crest.setSwell(0);
});
const tipScratchFx = new TipScratchFx({ font: B.ui.fontFamily });
combat.on('tipScratch', (ev) => tipScratchFx.start(ev));
// サキュバス学園の子（2026-12-18。battle/combatAcademy.js・ui/academyFx.js）：続いている搾り取りを、ゲージ・オーブに直接。'aca' の 1 本を、その子の演出へ配る
const academyFx = new AcademyFx({ font: B.ui.fontFamily });
combat.on('aca', (ev) => academyFx.event(ev));
// 遠隔スライム操作魔法（2026-12-20。battle/girls/slimeSleeve.js・ui/slimeSleeveFx.js）：筒のスライムが、濃さの管を包んで上下する
const slimeSleeveFx = new SlimeSleeveFx({ font: B.ui.fontFamily, len: B.slimeSleeve?.len ?? 0.7 });
combat.on('slime', (ev) => slimeSleeveFx.event(ev));
// 管から捧げる（2026-12-20。battle/combatFountain.js・combatPartAltar.js・ui/offerDrainFx.js）：濃さの管から、泉・祭壇の器へ、吸い出される
const offerDrainFx = new OfferDrainFx({ font: B.ui.fontFamily });
combat.on('offerDrain', (ev) => offerDrainFx.event(ev));
let academyAt = null;   // そのコマの置き場所（管・2 つのオーブ・札の並び）
levelHud.afterOrb = (g) => { if (academyAt) academyFx.drawOverLevel(g, academyAt); };   // 谷間の魔女の胸：オーブの前・EXP の札の後ろ
let kneadBackAt = null;   // もみほぐしの、にぎる手の後ろ側を描く所（オーブの前に描く。2026-12-18）
let tubePinchK = 0;   // 胸が、濃さの管をはさんでいるぐあい（0〜1。そのあいだ、管を小さくする。2026-12-20）
let hudShrinkK = 1;   // 小さくされているあいだ、レベルの宝石とウェブの玉も縮む（2026-12-15。チャイナメイド）
combat.on('statSqueeze', (ev) => {
  // 2026-12-13：何人もに拘束されているときは、正面の子 → 後ろ → 横の順に、その子のチャームポイントで搾る（combat.squeezeLead）
  const L = (combat.bound?.binders?.length ?? 0) >= 2 ? combat.squeezeLead?.() : null;
  const e = L ? { ...ev, by: L.unit, part: L.tail ? 'tail' : L.part, tail: L.tail } : ev;
  statSqueeze.push({ ...e, by: e.by ? { name: e.by.name } : null, color: e.by ? combat.theme(e.by)?.main ?? '#ff6fb8' : '#ff6fb8' });
});
// 2026-12-11：女の子が、どれだけ強くなったか（捧げの泉・祭壇・儀式・拘束。battle/combatGrowth.js）：画面の上の真ん中にカード
const girlGrowth = new GirlGrowthView({ font: B.ui.fontFamily, playSE: (id, o) => audio.playSE(id, o) });
combat.on('girlGrowth', (info) => girlGrowth.push(info));
// 2026-12-11：HP・我慢のバーが減ったときの演出（なごり・ふちの光・欠片・「-N」）
const hudBarFx = new HudBarFx();
//   2026-12-17：我慢のしずくをチャームポイントへ吸い寄せる流れ（pullTo・siphon）は外した。しずくはふつうにこぼれる
// 台詞の順番を作るための、少し遅れた処理
combat.on('later', ({ sec, fn }) => later(sec, fn));
combat.on('defeatRecap', (info) => {
  if (!exploration.arena && combat.defeated) runEndTitle = 'ゲームオーバー';
  // 敗北のあとは、回想 → 夢 → 拠点（模擬戦の敗北は除く）
  if (!exploration.arena && combat.defeated) pendingAfterDefeat = { raceId: combat.defeated.raceId };
  if (!exploration.arena && combat.defeated) pendingConsole = true;   // 拠点で、仲間が心配して慰めてくれる（2026-12-03）
  clock.pause('recap');
  endDefeatSkip();   // 回想が出たら、早回しと消音をやめる
  recapView.show(info);
  if (!exploration.arena) audio.playSE('musicBox');   // 2026-12-11：回想が開く（ゆっくり下りるオルゴール）
  refreshCorruption();
});
combat.on('persist', () => {
  refreshCorruption();
  save.currentRun.buffs = combat.buffs.serialize();
  save.currentRun.afterglowTurns = combat.climax.serialize().afterglowTurns;
  scheduleSave(save);
});
combat.on('flashbackStart', ({ kind, attr, skillId, speciesId, mode, durationSec, tx, ty }) => {
  const position = spatialAudioOptions(tx, ty);
  audio.playSE('flashback');
  const seId = flashbackSeFor(attr);
  if (seId) audio.playSE(seId, position);
  const id = flashbackFx.start({ kind, attr, mode, durationSec, speciesId });
  if (id && speciesId) void attachFlashbackArt(id, speciesId, attr, skillId, tx, ty);
});
// チャームポイントの一瞬（絶頂の瞬間・焦らし・罠）：フラッシュバックの絵だけ（入力は止めない）
combat.on('charmGlimpse', ({ speciesId, attr, kind, tx, ty, scale = null, sec = null }) => {
  const mode = save.settings.flashback ?? 'full';
  if (mode === 'off') return;
  const F = B.flashbackFx;
  const durationSec = (sec ?? F.durationSec[kind] ?? 1.2) * (mode === 'reduced' ? F.reducedScale : 1);
  const id = flashbackFx.start({ kind, attr, mode, durationSec, speciesId });
  if (!id) return;
  if (scale != null && flashbackFx.active) flashbackFx.active.scale = scale;   // 子ごとのイベント：迫ってくる唇など
  if (kind !== 'climax') audio.playSE('flashback');
  void attachFlashbackArt(id, speciesId, attr, null, tx, ty);
});
combat.on('flashbackCancel', () => {
  flashbackFx.cancel();
  inputGate.clear();
});
combat.on('boundStart', () => {
  bgm.play('bound');
  boundPortraitLoading = true;
  void (async () => {
    try {
      await boundCharm.sync(combat.bound?.binders ?? []);
    } catch (error) {
      console.error('拘束画像の読み込みに失敗しました', error);
    } finally {
      boundPortraitLoading = false;
      if (combat.bound) timeMode.enterBound();
    }
  })();
});
combat.on('boundChanged', ({ binders }) => {
  const currentBinders = binders.map((unit) => combat.bound?.binders.find((binder) => binder.unit === unit)).filter(Boolean);
  void boundCharm.sync(currentBinders).catch((error) => {
    console.error('拘束画像の読み込みに失敗しました', error);
  });
});
combat.on('boundEnd', ({ defeated } = {}) => {
  // 脱出の連打の残りが、クリック移動・攻撃に化けないように
  releaseGuardUntil = clock.time + B.bound.releaseGuard.sec;
  exploration.travel = null;
  exploration.buffer = null;
  if (!defeated) exploration.startHeroTurn(true);
  bgm.play('explore');
  boundCharm.clear();
  if (timeMode.mode === 'BOUND') timeMode.leave();
});
timeMode.on('boundSecond', () => {
  combat.boundSecond();
  // 絶頂開始時のHPドレインで倒れた場合は、通常ターン処理を通らないためここで敗北処理を行う。
  if (combat.defeated) exploration.handleDefeat();
});
timeMode.on('boundTick', () => exploration.boundTick());
timeMode.on('boundMove', () => exploration.boundMove());

exploration.on('floorStart', ({ floor, total, revisit }) => {
  kissMarks.clearNow();
  kickFx.clear();
  tentacleFx.clear();
  tipScratchFx.clear();
  ringStrokeFx.clear();
  academyFx.clear();   // 学園の子の演出（2026-12-18）
  slimeSleeveFx.clear();
  offerDrainFx.clear();
  bodyMarks.clearNow();
  floatLog.push({ text: `${floor}階（全${total}階）${revisit ? '・もどってきた' : ''}`, color: 'white', mark: '◇' });
  if (!exploration.base) audio.playSE('floorArrive');   // 2026-12-11：階に着いた音（前は無音）
  // 2026-12-21：画面の切り替わり。暗い桃色の幕が、まん中から丸くひらく（階の名前は、もとからある題字が出すので、幕には書かない）
  if (!exploration.base && !titleActive) { audio.playSE('irisOpen'); playIris(); }
  bgm.setBoss(Boolean(exploration.map?.boss || exploration.map?.bossMusic));   // ボスの階：ボスの曲（草原：姫の舞踏会のワルツ）
  if (exploration.merchant) floatLog.pushKind('merchantHere', {});
  scheduleSave(save);
});
exploration.on('stairs', ({ isExit, grand }) => {
  audio.playSE('stairsFound');   // 2026-12-11
  floatLog.push({
    text: isExit ? '出口がある。Eで外へ出る' : grand ? '大階段がある。Eで上の階へ' : `階段がある。Eで${stairsVerb(save.currentRun?.stageId) === '上る' ? '上る' : '降りる'}`,
    color: 'cyan', mark: '◇', key: 'stairs'
  });
});
exploration.on('encounter', (unit) => {
  floatLog.pushKind('enemySpotted', { name: unit.name, level: unit.fakeLevel ?? unit.level });   // fakeLevel：弱そうな子のうそ（2026-12-08）
  combat.encounterTaunt(unit);
  combat.treeEncounter(unit);   // 魔性の子：登場の演出
});
exploration.on('stunned', () => floatLog.pushKind('stunned'));
// 長居の警告：画面の縁が桃色に脈打ち、甘い気配を知らせる（主人公は喋らない。地の文で）
exploration.on('floorWarn', () => {
  const hero = exploration.hero;
  const hb = combat.body(hero);
  combat.fx({ type: 'wash', color: '#ff4fa3', alpha: 0.28, mode: 'edge', life: 2.4, inSec: 0.3 });
  combat.fx({ type: 'callout', x: hb.x, y: combat.head(hero).y - 110, text: 'これ以上ここにいると……危ない', color: '#ff9fd0', size: 30, life: 2.6, wobble: 0.05 });
});
exploration.on('bigPursuer', ({ enemy }) => {
  const b = combat.body(enemy);
  combat.fx({ type: 'burst', x: b.x, y: b.y - 30, shapes: ['heart', 'star'], colors: ['#ff4fa3', '#ffd36b', '#ffffff'], count: 24, speed: [80, 220], size: [5, 10], life: 1.0, glow: true });
  audio.playSE('formationOn');
});
exploration.on('pursuerArrived', ({ enemy }) => {
  const b = combat.body(enemy);
  combat.fx({ type: 'swirl', x: b.x, y: b.y - 20, shapes: ['heart', 'heartLine'], colors: ['#ff4fa3', '#ff9fd0'], count: 18, r0: 70, r1: 6, turns: 1.2, life: 0.9, size: [4, 8], glow: true });
  audio.playSE('temptPrelude', { gain: 0.7 });
});
exploration.on('hallOmen', () => {
  floatLog.pushKind('hallOmen', {});
  audio.playSE('temptPrelude', { gain: 0.6 });
});
// 大広間の待ち伏せ：甘い香り → 縁から敵が次々と姿を現す
// 草原の草むらの待ち伏せ：がさっ、と飛び出してくる
exploration.on('grassAmbush', ({ enemies }) => {
  floatLog.push({ text: `草むらから ${enemies.length} 人が飛び出してきた！`, color: 'pink', mark: '！', importance: 'major' });
  audio.playSE('formationOn');
  enemies.forEach((e, i) => {
    const d = 0.1 + i * 0.15;
    const b = combat.body(e);
    const theme = combat.theme(e);
    battleFx.handle({ type: 'burst', delay: d, x: b.x, y: b.y + 20, shapes: ['petal', 'star'], colors: ['#5fa646', '#8fd06a', theme.main], count: 16, speed: [60, 200], size: [4, 8], life: 0.8, gravity: 120 });
    battleFx.handle({ type: 'callout', delay: d, x: b.x, y: combat.head(e).y - 30, text: 'がさっ♡', color: theme.main, size: 24, wobble: 0.1 });
    later(d, () => audio.playSE('heelStep', { ...spatialAudioOptions(e.tx, e.ty), gain: 1.2 }));
  });
});
exploration.on('ambush', ({ enemies, mpGain }) => {
  floatLog.pushKind('ambush', { count: enemies.length, mp: mpGain });
  audio.playSE('formationOn');
  const hb = combat.body(exploration.hero);
  battleFx.handle({ type: 'wash', color: '#ff4fa3', alpha: 0.3, mode: 'full', life: 1.4, inSec: 0.3 });
  battleFx.handle({ type: 'cloud', from: hb, to: hb, colors: ['#ff9fd0', '#ffd6ec', '#ff4fa3'], count: 18, r: [20, 70], life: 1.6, spread: 80, lift: 20 });
  battleFx.handle({ type: 'damage', x: hb.x, y: combat.head(exploration.hero).y, text: `我慢 +${mpGain}`, style: 'heal' });
  enemies.forEach((e, i) => {
    const d = 0.3 + i * 0.18;
    const b = combat.body(e);
    const theme = combat.theme(e);
    battleFx.handle({ type: 'burst', delay: d, x: b.x, y: b.y - 10, shapes: ['heart', 'heartLine'], colors: [theme.main, theme.glow], count: 14, speed: [60, 180], size: [5, 9], life: 0.8, glow: true });
    battleFx.handle({ type: 'ring', delay: d, x: b.x, y: b.y + 40, r: 60, squash: 0.45, color: theme.main, width: 5, alpha: 0.7 });
    later(d, () => audio.playSE('heelStep', { ...spatialAudioOptions(e.tx, e.ty), gain: 1.2 }));
  });
  later(0.6, () => {
    const first = enemies[0];
    if (first) combat.speak(first, 'いらっしゃい♡ 甘い香り、気に入った？');
  });
});
exploration.on('lured', ({ count }) => {
  floatLog.pushKind('luredByVoice', { count });
  audio.playSE('heelStep', { gain: 1.2 });
  later(0.25, () => audio.playSE('heelStep', { gain: 1.0, params: { alt: true } }));
});
// 足音。主人公は左右の足で少し高さを変え、敵は近くて見えているときだけヒールの音を鳴らす
let stepAlt = false;
let lastEnemyStep = -Infinity;
exploration.on('unitStep', (unit) => {
  if (unit.kind === 'hero') {
    stepAlt = !stepAlt;
    audio.playSE(combat.castleStepSe?.() ?? 'footstep', { params: { alt: stepAlt } });   // 淫魔城：床ごとの足音（2026-12-05）
    return;
  }
  if (unit.kind !== 'enemy') return;
  if (!exploration.map.isVisible(unit.tx, unit.ty)) {
    // 見えていないが、気づいて迫ってくる子：その方向から、小さな足音（近いほど大きい。2026-11-29）
    const C = B.threat?.cue;
    const h0 = exploration.hero;
    const d0 = Math.max(Math.abs(unit.tx - h0.tx), Math.abs(unit.ty - h0.ty));
    if (!C || !unit.noticed || unit.hiding || d0 > C.stepRange || combat.bound || clock.time - lastEnemyStep < B.footsteps.enemyIntervalSec) return;
    lastEnemyStep = clock.time;
    const heelHit = combat.heelStepHeard?.(unit);   // ヒールの音の印：聞こえるだけで、我慢が削れる（2026-12-08）
    audio.playSE('heelStep', { ...spatialAudioOptions(unit.tx, unit.ty), gain: (heelHit ? 1.4 : 1) * C.stepGain * (0.35 + 0.65 * (1 - d0 / (C.stepRange + 1))), params: { alt: unit.tx % 2 === 0 } });
    return;
  }
  if (clock.time - lastEnemyStep < B.footsteps.enemyIntervalSec) return;
  const hero = exploration.hero;
  if (Math.max(Math.abs(unit.tx - hero.tx), Math.abs(unit.ty - hero.ty)) > B.footsteps.enemyRange) return;
  lastEnemyStep = clock.time;
  const heelHit = combat.heelStepHeard?.(unit);   // ヒールの音の印（2026-12-08。combatHeroFinisher.js）
  audio.playSE('heelStep', { ...spatialAudioOptions(unit.tx, unit.ty), ...(heelHit ? { gain: 1.4 } : {}), params: { alt: unit.tx % 2 === 0 } });
});
exploration.on('fallDecay', (info) => floatLog.pushKind('fallDecay', info));
exploration.on('magicFail', (why) => {
  floatLog.push({ text: why, color: 'white', mark: '✦', key: 'magicFail' });
});
// 床に落ちている物
exploration.on('pickupGold', () => audio.playSE('coinTribute'));
let pickupView = null;
exploration.on('pickupEquip', (pk) => {
  if (pickupView) return;
  clock.pause('pickup');
  audio.playSE('heartPop');   // 2026-12-11：前は skillEvolve（敵が強くなった音）だった
  pickupView = openPickupView({
    B, info: pickupInfo(pk, save, B), rare: pk.kind === 'weapon' || pk.kind === 'weaponItem', compare: pickupCompare(pk),
    onChoose: (choice) => {
      pickupView = null;
      clock.resume('pickup');
      const res = exploration.resolvePickup(pk, choice);
      // 呪われていたときは、ログ（relicCursed）と演出が出る
      if (res.message && !res.cursed) floatLog.push({ text: res.message, color: 'gold', mark: '◆', importance: 'major' });
      if (res.ok && !res.cursed) audio.playSE('uiGain');
      else if (!res.cursed) audio.playSE('uiClose');   // 置いていく
      scheduleSave(save);
    }
  });
});
// 寄り道：階段を降りるとき、部屋を 1 つ選ぶ（選ぶまで時間は止まる）
let detourOpen = false;
exploration.on('detour', ({ options, floor, terrains, exits }) => {
  if (detourOpen) return;
  detourOpen = true;
  offers.block('detour');
  clock.pause('detour');
  audio.playSE('heartPop');
  openDetourView({
    B, options, floor, terrains, exits, stageId: save.currentRun.stageId,
    onChoose: (id, terrain) => {
      detourOpen = false;
      offers.unblock('detour');
      clock.resume('detour');
      exploration.resolveDetour(id, terrain);
      const d = DETOURS_BY_ID[id];
      if (d) floatLog.push({ text: `寄り道：${d.name}${id === 'spring' ? '（HP・我慢が回復した）' : ''}`, importance: 'major', color: d.color, mark: d.icon });
      audio.playSE(id === 'temptation' ? 'debuffDeepen' : 'buffGain');
      scheduleSave(save);
    }
  });
});

// 最後のステージを抜けた：目を覚ます
exploration.on('awaken', ({ count }) => {
  skillHud.show({ key: 'awaken', title: '勇者は、目を覚ました', sub: `夢魔の夢から抜け出した（${count} 回目）。……けれど、夜が来れば、また夢の入り口へ`, color: '#fff6c8', holdSec: 6 });
  floatLog.push({ text: '朝の光……勇者は、夢魔の夢から目を覚ました！', color: 'gold', mark: '☀', importance: 'major' });
  audio.playSE('uiUnlock');   // 2026-12-11
});
// 繁華街：夜（出口の条件で、知らせが違う）・鍵で出口が開いた
exploration.on('nightFall', ({ levelAdd, exit }) => {
  const sub = exit === 'night' ? `ネオンが灯り、街の出口が開いた。街の子たちが元気になる（Lv +${levelAdd}）`
    : exit === 'key' ? `街の子たちが元気になる（Lv +${levelAdd}）。鍵を持つ子が、自分から来る` : `街の子たちが元気になる（Lv +${levelAdd}）。援軍も早く来る`;
  skillHud.show({ key: 'nightFall', title: '夜になった', sub, color: '#b46bff', holdSec: 3.6 });
  floatLog.push({ text: exit === 'night' ? '夜になった……出口が開いた（地図に印）。街の子たちは、夜のほうが元気' : '夜になった……街の子たちは、夜のほうが元気', color: 'pink', mark: '☾', importance: 'major' });
  audio.playSE('ultimateCharge');
});
exploration.on('districtExit', ({ by }) => {
  skillHud.show({ key: 'districtExit', title: '出口の鍵', sub: by ? `${by}の持っていた鍵で、街の出口が開いた（地図に印）` : '街の出口が開いた（地図に印）', color: '#ffd36b', holdSec: 3.2 });
  floatLog.push({ text: by ? `${by}から、出口の鍵を手に入れた……出口が開いた` : '出口が開いた', color: 'gold', mark: '🔑', importance: 'major' });
  audio.playSE('buffGain');
});
// 冒険が終わった：余ったお金を雪辱ポイントに
exploration.on('goldCashOut', ({ gold, rp }) => {
  if (gold > 0) audio.playSE('coinTribute');   // 2026-12-11
  floatLog.push({ text: `余ったお金 ${gold}G を、雪辱ポイント ${rp} に換えた`, color: 'cyan', mark: '▲', importance: 'major' });
});
exploration.on('relicCashOut', ({ count, rp, rare }) => {
  later(0.25, () => audio.playSE('coinTribute'));   // 2026-12-11（お金の音と重ならないよう、少し遅らせる）
  floatLog.push({ text: rare ? `レアスキル「${rare}」を、雪辱ポイント ${rp} に換えた` : `持っていたレリック ${count} つを、雪辱ポイント ${rp} に換えた`, color: 'cyan', mark: '✦', importance: 'major' });
});
// 敗北：夢魔の夢に囚われる
exploration.on('dreamCaptured', ({ stageId } = {}) => {
  const text = stageId === FINAL_STAGE_ID   // いちばん奥のステージ（2026-12-01：大娼館。エクストラステージは数えない）
    ? '夢のいちばん深いところで、勇者は囚われた……「ずっと、ここにいていいんだよ♡」もう、目を覚ましたいとも思えない。――それでも、夢の入り口で、また目を開ける'
    : '勇者は夢魔の夢に囚われた……この夢の中で、一生を過ごすことになる。――そして、また夢の入り口で目を覚ます';
  floatLog.push({ text, color: 'pink', mark: '♥', importance: 'major' });
});
// 左上のアイテムの枠から使った
exploration.on('itemUsed', (res) => {
  if (res?.message) floatLog.push({ text: res.message, color: res.ok ? 'cyan' : 'white', mark: '◇', key: 'itemUsed' });
  scheduleSave(save);
});
// 選択画面の順番待ち（技能 → レリック → レアスキル。ui/offerQueue.js）
const offers = createOfferQueue({ B, save, combat, clock, audio, later, scheduleSave });
exploration.on('floorStart', () => later(1.2, () => offers.showNext()));   // 選んでいる途中で閉じた：階の始めに、もう一度
exploration.on('nothing', () => {
  audio.playSE('tick');
  floatLog.push({ text: 'ここには何もない', color: 'white', mark: '◇', key: 'nothing' });
});
// 通常デバフ（一時的な状態異常・蓄積デバフのゲージ・凝縮・余韻・行動不能）を、すべて消す。ダンジョンに入るとき（永続デバフは残る）
function clearNormalDebuffs() {
  combat.conditions.reset();
  save.currentRun.condenseBy = null;
  save.currentRun.afterglowTurns = 0;
  combat.climax.restore({ afterglowTurns: 0 });
  combat.stunTurns = 0;
  combat.escapeInvulnTurns = 0;
  exploration.refresh();
}
// 拠点へ戻る（ダンジョンの途中で撤退）
function retreatToBase() {
  if (atBase()) return null;
  if (save.sandboxBackup) return '回想の最中は戻れない';
  const why = exploration.retreatToBase();
  if (why) floatLog.push({ text: why, color: 'red', mark: '◇' });
  return why;
}
exploration.on('retreat', () => {
  combat.clearChoice?.();
  floatLog.push({ text: '拠点へ戻った', color: 'gold', mark: '▲', importance: 'major' });
  runEndTitle = '撤退';
  bgm.play('explore');
  showBaseCamp();
});
exploration.on('stageClear', ({ stageId, count }) => {
  // はじめてクリアした：次のステージに入れるようになる
  const next = STAGES.find((st) => st.unlockAfter === stageId && !st.planned);
  if (count === 1 && next) floatLog.push({ text: `${stageLabel(next)}「${next.name}」に入れるようになった！`, color: 'gold', mark: '★', importance: 'major' });
});
// ステージクリア（2026-11-22）：その場で止めて、クリアの演出。閉じたら、冒険を片付けて（finish）拠点へ
exploration.on('dungeonClear', (info) => {
  const st = stageOf(info.stageId);
  const next = info.first ? STAGES.find((x) => x.unlockAfter === info.stageId && !x.planned) : null;
  floatLog.push({ text: `${st.name}をクリアした！`, color: 'gold', mark: '★', importance: 'major' });
  combat.clearChoice?.();
  clock.pause('stageClear');
  bgm.play(null);
  const rows = [
    { label: '抜けた階', value: `${info.floors} 階` },
    { label: 'いまのレベル', value: `Lv ${info.level.toLocaleString()}` },
    ...(info.startLevel ? [{ label: '吸われたレベル', value: `${Math.max(0, info.startLevel - info.level).toLocaleString()} 段` }] : []),
    { label: '果てた回数', value: `${info.climaxes} 回` },
    { label: '持ち帰った所持金', value: `${info.gold.toLocaleString()} G` },
    { label: '雪辱ポイント', value: `+${info.rp}` }
  ];
  openStageClearView({
    name: st.name, no: st.no, rows, unlock: next ? `${stageLabel(next)}「${next.name}」` : null,
    fontFamily: B.ui.fontFamily, autoSec: 14,
    playSe: (id, o) => audio.playSE(id, o),
    onDone: () => {
      runEndTitle = `${st.name}をクリア`;
      clock.resume('stageClear');
      info.finish?.();
      bgm.play('explore');
      showBaseCamp();
    }
  });
});
exploration.startBase();   // タイトルの裏も、拠点マップ（ダンジョンの階のログを出さない）
showTitleScreen();


// ---- タイトル画面と拠点画面 ----
// タイトル：ゲームを始める・設定。ゲームを始める → 拠点。
// 拠点：装備・アイテム・ステータス・図鑑・強化・チャームポイント設定・デバッグ・設定、そして「ダンジョンに入る」。
// ゲームオーバー・ダンジョンクリアのあとも、拠点に戻る。
function showTitleScreen() {
  // 2026-12-15：タイトルを作り直し（ui/titleScreen.js）。動く背景・並んだ女の子・これまでの記録
  closeTitle();
  titleActive = true;
  clock.pause('title');
  bgm.setTitle(true);   // 2026-12-15：タイトルの曲
  const T = openTitleScreen({
    B, save,
    title: 'ダンジョンゲーム',
    subtitle: '甘い誘惑の待つダンジョンへ',
    buttons: [
      ['冒険を始める', () => showBaseCamp(), true],
      ['設定', () => openMenu('settings')],
      ...(isApp() ? [['ゲームを終了', () => { saveNow(save); quitGame(); }]] : [])   // 2026-12-09：マウスだけでも終われるように（アプリのときだけ）
    ]
  });
  closeTitle = () => {
    if (!titleActive) return;
    titleActive = false;
    T.close();
    clock.resume('title');
    bgm.setTitle(false);
    closeTitle = () => {};
  };
}

// ---- 拠点マップ（夢の入り口）。主人公を歩かせて、置き物を調べる（dungeon/baseMap.js）----
//   2026-12-19 拠点の改修 3（docs/base-camp.md）：北の夢の門／着く場所の左右に、雪辱（勇者ウェブ・レベルもどし薬）と支度の 1 列・1 歩先に、もう一度の門／東の仲間のテント（持ち場・エロ味方の家具）
//   面影の間：立ち姿（5 人ずつ） → その子だけのキャラ設定。回想の水晶・図鑑の書架
function atBase() {
  return titleActive || Boolean(exploration.base);
}

/** 拠点にいる間の勇者：次に入るときのレベル・最大HP/MP（拠点の強化・選んだ武器）。HP・MP は満タン */
// 装備を変えたら、ステータスがどう変わるか（床の装備・武器の棚）
function statusEnv() {
  return { resistBaseOf: (a) => combat.eco.resistanceOf(a) - gearResist(save, a) };
}
function pickupCompare(pk) {
  let after = null;
  if (pk.kind === 'weapon') after = withChange(save, (s) => { s.currentRun.hero.weaponPlus = (s.currentRun.hero.weaponPlus ?? 0) + (pk.item.plus ?? 1); });
  else if (pk.kind === 'weaponItem') after = withChange(save, (s) => { s.currentRun.hero.weapon = pk.item.type; s.currentRun.hero.weaponItem = structuredClone(pk.item); });
  else if (pk.kind === 'gear') after = withChange(save, (s) => { s.persistent.equipment.armor = structuredClone(pk.item); });
  if (!after) return null;
  const env = statusEnv();
  return compareBox(snapshot(save, B, env), snapshot(after, B, env), { title: '装備すると' });
}
function rackCompare(id) {
  const env = statusEnv();
  const after = withChange(save, (s) => { s.persistent.selectedWeapon = id; s.currentRun.hero.weapon = id; s.currentRun.hero.weaponItem = null; });
  return compareBox(snapshot(save, B, env), snapshot(after, B, env), { title: '持ち替えると' });
}

// デバッグの装備棚（ui/debugLoadoutView.js）で選んだ装備を着ける。ステージに入るとき・拠点で
function applyDebugLoadout() {
  const lo = save.persistent.debugSettings?.loadout;
  const run = save.currentRun;
  const hero = run.hero;
  if (lo?.weapon && WEAPON_ITEMS[lo.weapon]) {
    const it = makeWeaponItem(lo.weapon);
    hero.weapon = it.type;
    hero.weaponItem = it;
  }
  save.persistent.equipment ??= {};
  if (lo?.armor && ARMORS[lo.armor]) save.persistent.equipment.armor = makeArmor(lo.armor);
  const ids = (lo?.relics ?? []).filter((id) => relicDef(id, B));
  if (ids.length) {
    run.relics = [];
    for (const id of ids) addRelic(run, id, B, { force: true });
  }
  combat.eco.syncArmorMp();   // 防具で増える最大MP
}

function refreshBaseHero() {
  if (combat.bound || combat.solo) return;
  freshDreamHero(save);
  combat.eco.applyBaseStats();
  // 拠点では、装備はデバッグの装備棚で選んだ物だけ
  save.persistent.equipment ??= {};
  save.persistent.equipment.armor = null;
  save.currentRun.relics = [];
  applyDebugLoadout();
  const hs = save.currentRun.hero;
  hs.hp = hs.maxHp;
  hs.mp = hs.maxMp;
}

// ---- 仲間（2026-12-03。ui/companionView.js・battle/combatCompanion.js）：僧侶ちゃん・魔法使いちゃん ----
let pendingConsole = false;
/** 拠点に戻った：負けていれば心配と慰め。戻らなかった子がいれば、知らせる */
function companionsWelcome(settle) {
  const lost = settle?.lost ?? [];
  const here = exploration.units.filter((u) => u.kind === 'buddy');
  for (const id of lost) floatLog.push({ text: `${COMPANIONS[id].name}は……戻ってこなかった。夢の奥に、連れ去られたまま`, color: '#c9a6ff', mark: '◇', importance: 'major' });
  if (lost.length) later(0.3, () => audio.playSE('promiseShatter', { params: { k: 0.6 } }));   // 2026-12-11
  const ch = settle?.chat;   // 仲間どうしの会話（2026-12-05）
  if (ch) later(0.8, () => audio.playSE('whisperPosho', { gain: 0.5 }));   // 2026-12-11：ひそひそ話の気配
  if (ch) floatLog.push({ text: `${COMPANIONS[ch.speaker].name}と${COMPANIONS[ch.listener].name}が、ひそひそ話している……（どちらかに話しかけると、立ち聞きしてしまう）`, color: '#c9a6ff', mark: '♡', importance: 'major' });
  let t = 1.2;
  if (lost.length) {
    for (const u of here) { const line = combat.companionLine?.(u.speciesId, 'partnerLost'); if (line) { later(t, () => combat.speak(u, line)); t += 2.2; } }
  }
  if (pendingConsole) {
    for (const u of here) { const line = combat.companionLine?.(u.speciesId, 'console'); if (line) { later(t, () => combat.speak(u, line)); t += 2.4; } }
  }
  pendingConsole = false;
  return t;
}
/** 話しかけた */
/** エロ味方（2026-12-10。ui/lewdAllyView.js）：話しかけた。一枚絵の設定から戻ると、また話す画面 */
const lewdAfterRun = new Set();
function openLewdAllyTalkAt(id) {
  audio.playSE('heartPop');
  const afterRun = lewdAfterRun.has(id);
  lewdAfterRun.delete(id);
  openBaseOverlay('lewdAlly', (done) => openLewdAllyTalk({
    id, B, save, afterRun, playSE: (x) => audio.playSE(x),
    onPortrait: () => setTimeout(() => openBaseOverlay('charm', (d2) => openCharmEditor(id, () => { d2(); openLewdAllyTalkAt(id); })), 0),
    onChange: () => scheduleSave(save),
    onClose: done
  }));
}
/** 拠点に戻った：エロ味方が現れた（はじめて）・ついてきていた・浸食が進んだ */
function lewdAllyWelcome(went, settle, invBefore, t0 = 0) {
  let t = Math.max(t0, 1.4 + (settle?.lost?.length ? 2.2 : 0));
  for (const id of availableLewdAllies(save.persistent, B)) {
    const C = LEWD_ALLIES[id];
    const u = exploration.units.find((x) => x.kind === 'buddy' && x.speciesId === id);
    if (!save.persistent.lewdAllies?.[id]?.met) {
      // 2026-12-12：恋人ねこちゃんは、仲間の代わりではなく、魔性の子たちの気配に誘われて来る
      const where = C.base ? `いなくなった${COMPANIONS[C.base]?.name ?? '仲間'}のテントの前に……` : '魔性に堕ちた子たちの甘い気配に誘われて……勇者のテントの前に、';
      floatLog.push({ text: `${where}${C.name}が立っている（話しかけられる）`, color: C.color, mark: '♥', importance: 'major' });
      later(Math.max(0.1, t - 0.4), () => audio.playSE('temptPrelude'));   // 2026-12-11
      if (u) { const line = C.lines.appear[0]; later(t, () => combat.speak(u, line)); t += 2.2; }
      continue;
    }
    if (went?.includes(id)) {
      lewdAfterRun.add(id);
      if (u) { const L = C.lines.afterRun; later(t, () => combat.speak(u, L[Math.floor(Math.random() * L.length)])); t += 2.0; }
    }
  }
  // 恋人ねこちゃん（2026-12-12）：残っている仲間の心が、少しずつ染まる
  const lk = combat.lastLoverInfluence ?? 0;
  combat.lastLoverInfluence = 0;
  if (lk > 0 && Object.values(save.persistent.companions ?? {}).some((c) => c && !c.lost)) floatLog.push({ text: `${LEWD_ALLIES.loverAlly.name}の「ダーリンは、わたしの」……仲間たちの心が、甘く揺れる（穢れ +${lk}）`, color: LEWD_ALLIES.loverAlly.ring, mark: '♥' });
  const inv = invasionOf(save.persistent, B);
  if (inv.lv > (invBefore ?? 0)) { floatLog.push({ text: `拠点の浸食が進んだ：「${inv.name}」（${inv.desc}）`, color: '#ff7ab8', mark: '❀', importance: 'major' }); later(1.2, () => audio.playSE('debuffDeepen', { gain: 0.8 })); }   // 2026-12-11
  return t;
}
function openCompanionTalkAt(id) {
  if (LEWD_ALLIES[id]) { openLewdAllyTalkAt(id); return; }
  audio.playSE('heartPop');
  const p = save.persistent;
  // 仲間どうしの会話（2026-12-05）：ひそひそ話していたら、まず立ち聞きしてしまう
  const ch = p.companionChat;
  if (ch && [ch.speaker, ch.listener].includes(id) && !p.companions?.[ch.speaker]?.lost && !p.companions?.[ch.listener]?.lost) {
    p.companionChat = null;
    openBaseOverlay('companionChat', (done) => openCompanionChat({
      B, save, speaker: ch.speaker, listener: ch.listener, playSE: (x) => audio.playSE(x),
      onClose: (r) => {
        if (r) floatLog.push({ text: `${COMPANIONS[ch.listener].name}の穢れが、うつった（${Math.round(r.before)} → ${Math.round(r.after)}）`, color: '#ff9fd0', mark: '♡', importance: 'major' });
        scheduleSave(save);
        done();
      }
    }));
    return;
  }
  const levelInfo = () => heroLevelInfo();
  openBaseOverlay(`companion:${id}`, (done) => openCompanionTalk({
    B, save, id, playSE: (x) => audio.playSE(x),
    purify: id === 'priest' ? (wid) => {
      if (!(p.weak?.[wid] > 0)) return null;
      delete p.weak[wid];
      combat.debuffEpoch = (combat.debuffEpoch ?? 0) + 1;   // 重なる堕落を数え直す
      const hero = exploration.hero;
      const hb = combat.body(hero);
      combat.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 120, color: '#ffe9a8', width: 7, alpha: 0.95, life: 0.9 });
      floatLog.push({ text: `僧侶ちゃんに、弱さを清めてもらった`, color: 'gold', mark: '✧', importance: 'major' });
      return { ok: true };
    } : null,
    cleanse: id === 'priest' ? (cid) => {   // 仲間の穢れを清める（2026-12-03）
      const st = p.companions?.[cid];
      if (!st || !(st.kegare > 0)) return null;
      const before = st.kegare;
      st.kegare = Math.max(0, before - (B.companions?.kegare?.cleanse ?? 40));
      floatLog.push({ text: `僧侶ちゃんが、${cid === 'priest' ? '自分' : COMPANIONS[cid].name}の穢れを清めた（${Math.round(before)} → ${Math.round(st.kegare)}）`, color: 'gold', mark: '✧', importance: 'major' });
      return { before, after: st.kegare };
    } : null,
    confess: id === 'priest' ? () => { combat.debuffEpoch = (combat.debuffEpoch ?? 0) + 1; } : null,   // 告解（2026-12-05）：弱さが変わった
    levelInfo: id === 'priest' ? levelInfo : null,
    levelBack: id === 'priest' ? () => { const info = levelInfo(); drinkLevelPotion(); return info; } : null,
    onChange: () => { if (id === 'monk') refreshBaseHero(); scheduleSave(save); },   // 武闘家ちゃんの稽古（2026-12-12）：我慢の最大値など
    onClose: done
  }));
}
/** ステージに入る：仲間がいれば、連れていくかを確かめる */
function startStageWithConfirm(s) {
  const p = save.persistent;
  const any = COMPANION_IDS.some((id) => !p.companions?.[id]?.lost);
  if (!any) { enterStage(s.id); return; }
  clock.pause('stageConfirm');
  openStageConfirm({
    B, save, stage: s, playSE: (x) => audio.playSE(x),
    onChange: () => scheduleSave(save),
    onGo: () => { clock.resume('stageConfirm'); enterStage(s.id); },
    onCancel: () => clock.resume('stageConfirm')
  });
}

function showBaseCamp({ room = 'camp' } = {}) {
  if (!titleActive && !exploration.base) { audio.playSE('irisOpen'); playIris(); }   // 冒険から戻った（2026-12-21）
  closeTitle();
  titleActive = false;
  bgm.setStage(null);   // 拠点は、いつもの曲
  if (timeMode.mode !== 'TURN') timeMode.leave();
  combat.climax.reset();
  kissMarks.clearNow();
  bodyMarks.clearNow();   // 画面に残ったキスマークは、拠点に戻ったら消す（2026-11-28）
  sensual.clear();   // 吐息・汗・つや（2026-12-15）
  kneadFx.clearMarks();   // 指のあと
  kickFx.clear();   // 金的の脚・揺れ
  tentacleFx.clear();   // 触手（2026-12-17）
  otamaFx.clear();   // おたま肥大
  sealTagFx.clear(); ringStrokeFx.clear(); syringeFx.clear(); tipScratchFx.clear();   // 東洋の町の子の札・指わっか・注射・カリカリ（2026-12-15）
  academyFx.clear();   // 学園の子の演出（2026-12-18）
  slimeSleeveFx.clear();
  offerDrainFx.clear();
  densityGauge.resetLevel();   // 拠点へ戻ったら、経験値の濃さは 0（管もすぐ細く）
  combat.baseReset?.();   // 冒険の中の状態（しくみの値・連続・弾・沼・耳拘束 など）も、すべて消す（2026-11-29）
  boundCharm.clear();
  audio.setMuffle(0);
  refreshBaseHero();
  resetFall(save.persistent);   // 拠点では、堕ち度は 0（雪辱ポイントは、敗北・クリアのときの段で計算済み）
  refreshCorruption();
  // 2026-12-11：負けた・撤退・クリアのときは、冒険の記録を消す前に決めてある（exploration.settleRunParty）。それ以外は、ここで
  const pend = combat.pendingSettle;
  combat.pendingSettle = null;
  const lewdWent = pend?.lewdWent ?? combat.lewdAllySettle?.() ?? [];   // エロ味方（2026-12-10）：拠点の浸食で、残っている仲間が染まる
  const settle = pend?.settle ?? combat.companionsSettle?.() ?? { lost: [], went: [] };   // 同行した仲間：戻らなかった子は、もういない（2026-12-03）
  exploration.startBase(room, { arrive: room !== 'camp' });
  clearNormalDebuffs();
  scheduleSave(save);
  if (room === 'camp') {
    const t = companionsWelcome(settle);
    const t2 = lewdAllyWelcome(lewdWent, settle, save.persistent.lewdInvasionSeen ?? 0, t);
    campBanter(Math.max(t ?? 0, t2 ?? 0) + 0.6);
  }
  save.persistent.lewdInvasionSeen = invasionOf(save.persistent, B).lv;
  showWebRecapIfAny();
  if (room === 'camp') {
    const last = STAGES_BY_ID[save.persistent.lastStageId];
    floatLog.push({ text: last ? `夢の入り口：目の前の「もう一度の門」で、${last.name}へ入り直せる。左に雪辱（勇者ウェブ・レベルもどし薬）、右に支度。右の「拠点の用事」からも、すぐ開ける` : '夢の入り口：左に雪辱（勇者ウェブ・レベルもどし薬）、右に支度、奥に夢の門。右の「拠点の用事」からも、すぐ開ける', color: 'gold', mark: '✦', importance: 'major' });
    if (heroLevelInfo().can) floatLog.push({ text: '吸われたレベルを戻せる（左のレベルもどし薬・右の帯の「Lv もどし」）', color: 'gold', mark: '▲', importance: 'major' });
  }
  baseDock?.dirty();
}

// 冒険の終わり（クリア・撤退・ゲームオーバー）に、スキルウェブの全体図で、この冒険で進んだ分を見せる（2026-12-09。ui/webRecapView.js）
function showWebRecapIfAny() {
  const before = save.currentRun.webStart;
  if (!before || save.sandboxBackup) return;
  save.currentRun.webStart = null;
  scheduleSave(save);
  webToast.clear();
  densityFeed.clear(); feedLead = null;
  heroWebHud.clearOuts();
  sensual.clear();
  girlGrowth.clear();
  hudBarFx.reset();
  lossAudio.reset();
  const title = runEndTitle ?? '冒険の終わり';
  runEndTitle = null;
  clock.pause('webRecap');
  openWebRecap({ save, B, before, title, playSE: (id, o) => audio.playSE(id, o), fontFamily: B.ui.fontFamily, onClose: () => clock.resume('webRecap') });
}

/** ステージに入る（拠点の扉から） */
function enterStage(stageId = 'dungeon') {
  save.currentRun.stageId = stageId;   // ステージ（data/stages.js）
  save.persistent.lastStageId = stageId;   // 2026-12-19：拠点の「もう一度の門」・帯の「もう一度」（さっきのステージへ、すぐ入り直す）
  save.currentRun.webStart = webSnapshotAll(save.persistent, B);   // この冒険で、スキルウェブがどれだけ進んだか（帰ったときに全体図で見せる）
  save.currentRun.heroWebStart = heroOwnedIds(save.persistent);   // 2026-12-16：冒険の始めに持っていた勇者のウェブのノード（吸われたノードを、割れた台座で見せる）
  bgm.setStage(stageId);               // ステージごとの BGM
  // ダンジョンに入るたびに、敵は Lv1 から（吸った累計・負け癖・記憶などは残る）
  save.persistent.enemyLevels = { ...(save.persistent.dreamEnemyLevels ?? {}) };
  delete save.persistent.dreamEnemyLevels;
  save.currentRun.seed = (Math.random() * 0xffffffff) >>> 0;   // 入るたびに、違う形・違う敵
  save.currentRun.floor = 1;   // ダンジョンは毎回 1 階から
  // 夢魔の夢：入るたびに、勇者は同じレベル（勇者の力の解放で上がる）・選んだ武器で
  const carried = heroCarryLevel(save.persistent, B, { enter: true });
  freshDreamHero(save, { enter: true });   // 2026-12-11：吸われたまま持ち帰ったレベルなら、そのレベルで（僧侶ちゃんに戻してもらっていなければ）
  if (carried < heroStartLevel(save.persistent, B)) floatLog.push({ text: `吸われたままの Lv${carried.toLocaleString()} で、夢の奥へ……（拠点のレベルもどし薬で、戻せた）`, color: 'pink', mark: '♥', importance: 'major' });
  save.currentRun.gold = 0;   // 所持金は 0 から（床に落ちているのを拾う）
  // 2026-12-15 拠点の改修 2：補充の箱を調べ忘れても、出かけるときに決めた数まで補充する（無料・決めた数までなので、損得は変わらない）
  { const got = refillItems(save.persistent, B); if (got.length) floatLog.push({ text: `出かける前に補充した：${got.map((x) => `${x.name} ${x.before} → ${x.after}`).join("・")}`, color: "gold", mark: "▲" }); }
  combat.eco.applyBaseStats();   // 拠点で強化した最大MP・最大HP
  // ダンジョンに入るときは、HP と MP を全回復
  save.currentRun.hero.hp = save.currentRun.hero.maxHp;
  save.currentRun.hero.mp = save.currentRun.hero.maxMp;
  const h0 = save.currentRun.hero;
  // その冒険だけのもの（技能・スキルの枠とクールダウン・寄り道・誘いの記憶・装身具・追ってくる子）は、入るたびに最初から。スキルは入ったあとで、また 1 つ手に入る
  save.currentRun.kills = 0;
  // 身を委ねる（2026-12-08）：このランで委ねた・迷って引き返した回数
  save.currentRun.yielded = 0;
  save.currentRun.yieldBacked = 0;
  save.currentRun.yieldBackedTotal = 0;
  save.currentRun.yieldHinted = false;
  save.currentRun.runSkills = {};
  save.currentRun.runSkillOffer = null;
  save.currentRun.runSkillOfferTitle = null;
  save.currentRun.skillSlots = [];
  save.currentRun.skillCd = {};
  save.currentRun.skillTaken = {};   // 補習で取り上げられたスキル（2026-12-05）
  save.currentRun.pirateCargo = [];   // 女海賊の積み荷（2026-12-05）
  save.currentRun.detour = null;
  save.currentRun.temptMemory = {};
  save.currentRun.relics = [];
  save.currentRun.pursuer = null;
  // 装備は床で拾う（デバッグの装備棚で選んでいれば、それを着けて始まる）
  save.persistent.equipment ??= {};
  save.persistent.equipment.armor = null;
  applyDebugLoadout();
  save.currentRun.hero.mp = save.currentRun.hero.maxMp;
  resetFall(save.persistent);   // 堕ち度は、ダンジョンに入るたびに 0（自分から負けに向かうたびに上がる。2026-12-06）
  refreshCorruption();
  save.currentRun.entryHero = { level: h0.level, exp: h0.exp, hpLevel: h0.hpLevel, maxHp: h0.maxHp, maxMp: h0.maxMp - (h0.tempMaxMp ?? 0) };
  // 堕ち度の恩恵「堕落の祝福」：入るたびに、アイテムを1つ
  if (hasBlessing(save.persistent, 'fallenGrace')) {
    const ids = ITEM_IDS;
    const id = ids[Math.floor(Math.random() * ids.length)];
    save.persistent.consumables[id] = (save.persistent.consumables[id] ?? 0) + 1;
    floatLog.push({ text: `堕落の祝福：${ITEMS[id].name}をもらった`, importance: 'major', color: '#ff4fa3' });
  }
  const went = combat.companionsStartRun?.() ?? [];   // 同行する仲間（2026-12-03。combatCompanion.js）
  if (went.length) floatLog.push({ text: `${went.map((id) => COMPANIONS[id].name).join('と')}が、いっしょに来てくれた（守りきれないと、さらわれる）`, color: '#ffe9a8', mark: '◆', importance: 'major' });
  const lewdWent = combat.lewdAllyStartRun?.() ?? [];   // エロ味方（2026-12-10）
  if (lewdWent.length) floatLog.push({ text: `${lewdWent.map((id) => LEWD_ALLIES[id].name).join('と')}が、ついてきた（戦いでは助けない。そばで、ずっと誘惑してくる）`, color: LEWD_ALLIES[lewdWent[0]].color, mark: '♥', importance: 'major' });
  exploration.startFloor(1);
  clearNormalDebuffs();   // 1 階を始めたあとで（階の始まりに足される蓄積ゲージも消す）
  scheduleSave(save);
  // 入った瞬間に、ランダムなスキルを 1 つ（選べるなら、すぐに選ぶ画面。選ぶまで時間は止まる）
  combat.grantEntrySkill();
  offers.showNext();
  scheduleSave(save);
}

// 拠点の画面（武器の棚・デバッグ）を開いている間は、時間を止める（主人公が歩かない）
/** 立ち姿の図鑑ページ。「チャームポイントを設定し直す」でキャラ設定へ（閉じると、図鑑に戻る） */
function openStatueCodex(id, done) {
  openGirlCodex({
    save, B, id,
    loadPortrait: (x) => loadEnemyPortrait(x),
    onRecharm: () => openCharmEditor(id, () => openStatueCodex(id, done)),
    onMap: () => openWebMap({ save, B, onPick: (x) => openStatueCodex(x, done), onClose: done }),
    onClose: done
  });
}

function openBaseOverlay(reason, open) {
  clock.pause(reason);
  open(() => {
    audio.playSE('uiClose');   // 2026-12-11：閉じる音（どの画面も、閉じるときは無音だった）
    clock.resume(reason);
    refreshBaseHero();
    refreshBaseNotices();   // 2026-12-11：置き物の絵（持っていく武器 など）と、名札の「できること」の印を、入れ直す
    baseDock?.dirty();
    scheduleSave(save);
  });
}

/**
 * 拠点の改修（2026-12-11）：置き物・仲間の名札に、いまできることの印（battle/baseTodo.js）。置き物の立体の絵の値も入れ直す
 *   u.baseNotice：ui/mainOverlays.js の drawBaseLabels が出す。prop.notice：立体の絵（補充の箱の光 など）
 */
function refreshBaseNotices() {
  if (!exploration.base) return;
  exploration.refreshBaseFixtures?.();
  const todo = baseTodo(save.persistent, B);
  for (const u of exploration.units) {
    if (u.kind !== 'prop' && u.kind !== 'buddy') continue;
    u.baseNotice = baseNoticeOf(todo, u);
    if (u.prop) u.prop.notice = Boolean(u.baseNotice);
  }
}

/**
 * 拠点の掛け合い（2026-12-11。data/dialogue/campBanter.js）：残っている仲間と、代わりに来たエロ味方。拠点に戻ったとき、ときどき 1 組だけ
 *   仲間の穢れが濃いと、揺れている台詞（負けたくない／負けたい）
 */
function campBanter(t0) {
  const here = exploration.units.filter((u) => u.kind === 'buddy');
  const pairs = [];
  for (const c of here) for (const a of here) { const set = CAMP_BANTER[c.speciesId]?.[a.speciesId]; if (set) pairs.push({ c, a, set }); }
  if (!pairs.length || Math.random() > (B.lewdAllies?.banterChance ?? 0.6)) return t0;
  const { c, a, set } = pairs[Math.floor(Math.random() * pairs.length)];
  const kg = save.persistent.companions?.[c.speciesId]?.kegare ?? 0;
  const pool = kg >= BANTER_TEMPTED_AT && set.tempted?.length ? set.tempted : set.wary;
  const [lc, la] = pool[Math.floor(Math.random() * pool.length)];
  later(t0, () => { if (exploration.base) combat.speak(c, lc); });
  later(t0 + 2.6, () => { if (exploration.base) { combat.speak(a, la); audio.playSE('heartPop'); } });
  return t0 + 5.2;
}

function openWeaponRack() {
  audio.playSE('heartPop');
  openBaseOverlay('rack', (done) => openWeaponRackView({ B, save, compareFor: rackCompare, onChange: () => { refreshBaseHero(); scheduleSave(save); }, onClose: done }));
}

/** 拠点を作り直す（立て札で仲間を連れ戻したとき：その子を、拠点に戻す）。主人公は、いた所のまま */
function rebuildBaseKeepHero() {
  const h = exploration.hero;
  const at = h ? { x: h.tx, y: h.ty, dx: h.dir?.dx, dy: h.dir?.dy } : null;
  exploration.startBase();
  const n = exploration.hero;
  if (at && n && exploration.map.isWalkable(at.x, at.y) && !exploration.unitAt(at.x, at.y)) { n.tx = at.x; n.ty = at.y; n.fromX = at.x; n.fromY = at.y; n.setDir?.(at.dx ?? 0, at.dy ?? 1); exploration.refresh?.(); }
  scheduleSave(save);
}

function openBaseDebug() {
  openBaseOverlay('debug', (done) => {
    const editor = openTitleDebugPanel({ save, B, resistOffset: (a) => combat.eco.resistOffset(a), resistClamp: (v) => combat.eco.clampResistShown(v), onClose: (ch) => { editor.remove(); done(); if (ch?.companions) rebuildBaseKeepHero(); else refreshBaseHero(); scheduleSave(save); } });
    Object.assign(editor.style, { position: 'fixed', zIndex: '960' });
    document.body.append(editor);
  });
}

/** 浄化の泉（デバッグ）：永続デバフをすべて消す。2 回調べると確定 */
let wipeArmedAt = -Infinity;
function wipeDebuffsAtBase() {
  const n = Object.keys(save.persistent.weak ?? {}).length;
  if (clock.time - wipeArmedAt > 3) {
    wipeArmedAt = clock.time;
    audio.playSE('tick');
    floatLog.push({ text: `浄化の泉（デバッグ）：永続デバフ ${n} 個をすべて消す？ もう一度調べると消える`, color: 'cyan', mark: '◇', importance: 'major' });
    return;
  }
  wipeArmedAt = -Infinity;
  wipePermanentDebuffs(save.persistent);
  combat.debuffEpoch = (combat.debuffEpoch ?? 0) + 1;   // 重なる堕落を数え直す
  const hero = exploration.hero;
  const hb = combat.body(hero);
  combat.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 130, color: '#9fe3ff', width: 8, alpha: 0.95, life: 0.9 });
  audio.playSE('holyChime');
  floatLog.push({ text: `浄化の泉で、永続デバフ ${n} 個がすべて消えた（デバッグ）`, color: 'cyan', mark: '✧', importance: 'major' });
  scheduleSave(save);
}

/**
 * 拠点で戻せるレベル（2026-12-11）：
 *   carry：冒険で吸われたまま持ち帰ったレベル（p.heroReturnLevel。storage.heroCarryLevel）
 *   drained：敵に吸われた「勇者の力の解放」の段（p.heroPowerDrained）
 *   before：いまのレベル・after：戻したあとのレベル・can：戻すものがある
 */
function heroLevelInfo() {
  const p = save.persistent;
  const n = p.heroPowerDrained ?? 0;
  const start = heroStartLevel(p, B);
  const before = heroCarryLevel(p, B);
  const after = n > 0 ? heroStartLevel({ ...p, baseUpgrades: { ...p.baseUpgrades, heroPower: Math.min(BASE_UPGRADES.heroPower.max, (p.baseUpgrades.heroPower ?? 0) + n) } }, B) : start;
  return { drained: n, carry: before < start ? start - before : 0, before, after, can: after > before };
}

/** レベルもどし薬：吸われたまま持ち帰ったレベルと、敵に吸われた「勇者の力の解放」の段（開始レベル）を、吸われる前に戻す（無料・何度でも） */
function drinkLevelPotion() {
  const p = save.persistent;
  const info = heroLevelInfo();
  const { drained: n, before } = info;
  const hero = exploration.hero;
  const hb = combat.body(hero);
  if (!info.can) {
    audio.playSE('tick');
    floatLog.push({ text: `レベルもどし薬：吸われた力は無い（Lv${before} のまま）`, color: 'white', mark: '◇' });
    return;
  }
  if (n > 0) p.baseUpgrades.heroPower = Math.min(BASE_UPGRADES.heroPower.max, (p.baseUpgrades.heroPower ?? 0) + n);
  p.heroPowerDrained = 0;
  delete p.heroReturnLevel;
  refreshBaseHero();
  const after = heroStartLevel(p, B);
  combat.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 110, color: '#ffd36b', width: 7, alpha: 0.95, life: 0.9 });
  combat.fx({ type: 'burst', x: hb.x, y: combat.head(hero).y, shapes: ['star', 'dot'], colors: ['#ffd36b', '#ffffff', '#fff0b2'], count: 28, speed: [80, 220], size: [4, 8], life: 1.0, gravity: -60, glow: true });
  combat.fx({ type: 'callout', x: hb.x, y: combat.head(hero).y - 80, text: `Lv${before} → Lv${after}`, color: '#ffe066', size: 34, life: 1.8, wobble: 0.06 });
  audio.playSE('learn');
  floatLog.push({ text: `吸われていた力が戻った（Lv${before} → Lv${after}）`, color: 'gold', mark: '▲', importance: 'major' });
  scheduleSave(save);
}

// 2026-12-06：拠点の魔法陣（野営地 ↔ 面影の間）。光に包まれて、もう一方の部屋の魔法陣のとなりへ
// 拠点に入るたび（野営地・面影の間・作り直し）：名札の印と、置き物の絵の値（2026-12-11）
exploration.on('baseStart', () => refreshBaseNotices());

exploration.on('baseWarp', ({ to }) => {
  if (!exploration.base) return;
  audio.playSE('heroWarp', { gain: 0.8 });
  const hb0 = combat.body(exploration.hero);
  combat.fx({ type: 'ring', x: hb0.x, y: hb0.y - 10, r: 90, color: '#ff9fd0', width: 6, alpha: 0.9, life: 0.5 });
  later(0.3, () => {
    if (!exploration.base) return;
    exploration.startBase(to, { arrive: true });
    const hb = combat.body(exploration.hero);
    combat.fx({ type: 'burst', x: hb.x, y: hb.y - 30, shapes: ['heart', 'dot'], colors: ['#ff9fd0', '#ffffff', '#ffd0e6'], count: 22, speed: [60, 180], size: [4, 8], life: 0.9, gravity: -40, glow: true });
    floatLog.push({ text: to === 'gallery' ? '面影の間：夢で出会った子たちの面影が並ぶ。前に立って調べると、キャラ設定（一枚絵・チャームポイント・見た目）。魔法陣の左に図鑑の書架、右に回想の水晶。魔法陣から、野営地へ戻れる' : '野営地に戻った', color: 'gold', mark: '✦' });
  });
});

exploration.on('baseInteract', (u) => {
  if (!exploration.base || clock.paused) return;
  if (u.kind === 'statue') {
    audio.playSE('heartPop');
    // チャームポイントを設定した子は、図鑑ページ（そこから設定し直せる）。まだの子は、キャラ設定
    //   エロ味方（2026-12-11）は図鑑が無いので、いつもキャラ設定
    if (!LEWD_ALLIES[u.speciesId] && hasCharmSetup(save.persistent, u.speciesId)) openBaseOverlay('codex', (done) => openStatueCodex(u.speciesId, done));
    else openBaseOverlay('charm', (done) => openCharmEditor(u.speciesId, done));
    return;
  }
  if (u.kind === 'buddy') { openCompanionTalkAt(u.speciesId); return; }   // 僧侶ちゃん・魔法使いちゃん（2026-12-03）
  if (u.prop?.kind === 'allyNook') { openLewdAllyTalkAt(u.prop.id); return; }   // エロ味方の家具（2026-12-11）：その子と話す
  if (u.prop?.kind === 'memento') { openBaseOverlay('memento', (done) => openMementoView({ B, save, id: u.prop.id, playSE: (x) => audio.playSE(x), onClose: done })); return; }   // 空いた場所（2026-12-04）
  runBaseProp(u.prop);
});

/** 置き物の用事（歩いて調べたとき・拠点の用事の帯から。2026-12-15：帯からも同じ処理を呼べるように、取り出した） */
function runBaseProp(p) {
  switch (p?.kind) {
    case 'door': {
      const s = STAGES_BY_ID[p.stageId];
      if (!s || s.planned) {
        audio.playSE('uiDeny');
        floatLog.push({ text: 'この扉の先は、まだ準備中', color: 'white', mark: '◇' });
      } else if (!stageUnlocked(save.persistent, s.id)) {
        const need = s.unlockAfter ? STAGES_BY_ID[s.unlockAfter] : null;
        audio.playSE('uiDeny');
        floatLog.push({ text: `扉は閉ざされている（ステージ${need?.no}「${need?.name}」をクリアすると開く）`, color: 'white', mark: '🔒' });
      } else {
        audio.playSE('holyChime');
        startStageWithConfirm(s);   // 仲間を連れていくか、確かめてから（2026-12-03）
      }
      break;
    }
    case 'weaponRack': openWeaponRack(); break;
    case 'trainPillar': audio.playSE('heartPop'); openBaseOverlay('train', (done) => openHeroTrainView({ B, save, onChange: () => { refreshBaseHero(); scheduleSave(save); }, onClose: done, playSE: (id) => audio.playSE(id) })); break;
    case 'upgradeAltar': audio.playSE('heartPop'); openBaseOverlay('heroWeb', (done) => openHeroWeb({ save, B, onClose: done, onChange: () => scheduleSave(save), playSE: (id) => audio.playSE(id), onOldMenu: () => { done(); openMenu('base'); } })); break;
    case 'webAltar': audio.playSE('heartPop'); openBaseOverlay('webAltar', (done) => openWebAltar({ save, B, onClose: done, onChange: () => scheduleSave(save), playSE: (id) => audio.playSE(id) })); break;
    case 'levelPotion': drinkLevelPotion(); break;
    case 'supplyBox': {
      const got = refillItems(save.persistent, B);
      if (got.length) {
        audio.playSE('learn');
        floatLog.push({ text: `補充の箱：${got.map((x) => `${x.name} ${x.before} → ${x.after}`).join('・')}`, color: 'gold', mark: '▲', importance: 'major' });
        scheduleSave(save);
      } else {
        audio.playSE('tick');
        const tg = refillTargets(save.persistent, B);
        floatLog.push({ text: `補充の箱：もう足りている（${Object.entries(tg).map(([id, n]) => `${ITEMS[id]?.name ?? id} ${n}`).join('・')} まで。勇者のスキルウェブ「補充の心得」で増える）`, color: 'white', mark: '◇' });
      }
      break;
    }
    case 'mirror': openStatus(); break;
    case 'board': openBaseOverlay('board', (done) => openCampBoard({ B, save, playSE: (x) => audio.playSE(x), onClose: done })); break;   // 旅の掲示板（2026-12-11）
    case 'guideCat': openGuideCat(); break;
    case 'debugArmory': openDebugArmory(); break;
    case 'bookshelf': openMenu('codex'); break;
    case 'memoryCrystal': openMenu('recollection'); break;
    case 'techBasin': startFxLab(); break;   // 技の水盤（2026-12-18）：技の回想
    case 'musicBox': openMenu('settings'); break;
    case 'debugSign': openBaseDebug(); break;
    case 'debuffWipe': wipeDebuffsAtBase(); break;
    case 'exitPath': audio.playSE('uiClose'); showTitleScreen(); break;
    default: break;
  }
}

/**
 * 拠点の用事の帯（2026-12-15。ui/baseDock.js）：押した用事を、歩かずにすぐ開く
 *   kind：置き物の種類（runBaseProp と同じ）・'door'（arg：ステージ）・'train'・'buddy'（arg：仲間の ID）・'memento'・'warp'
 */
function baseDockAction(kind, arg) {
  if (!exploration.base || clock.paused) return;
  if (kind === 'door') { runBaseProp({ kind: 'door', stageId: arg }); return; }
  if (kind === 'train') {
    if (!save.persistent.companions?.monk?.lost && exploration.units.some((u) => u.kind === 'buddy' && u.speciesId === 'monk')) openCompanionTalkAt('monk');   // 武闘家ちゃんがいれば、稽古
    else runBaseProp({ kind: 'trainPillar' });
    return;
  }
  if (kind === 'buddy') { openCompanionTalkAt(arg); return; }
  if (kind === 'memento') { openBaseOverlay('memento', (done) => openMementoView({ B, save, id: arg, playSE: (x) => audio.playSE(x), onClose: done })); return; }
  if (kind === 'warp') { exploration.emit('baseWarp', { to: exploration.baseRoom === 'gallery' ? 'camp' : 'gallery' }); return; }
  if (kind === 'supplyBox' || kind === 'levelPotion') { runBaseProp({ kind }); baseDock?.dirty(); return; }
  runBaseProp({ kind });
}

/** 帯に出す、いまの拠点の様子 */
function baseDockState() {
  const todo = baseTodo(save.persistent, B);
  const room = exploration.baseRoom ?? 'camp';
  const buddies = [];
  const extras = [];
  const p = save.persistent;
  if (room === 'camp') {
    for (const u of exploration.units) {
      if (u.kind === 'buddy') buddies.push({ id: u.speciesId, name: u.name, notice: baseNoticeOf(todo, u), color: LEWD_ALLIES[u.speciesId]?.color ?? null });
      else if (u.prop?.kind === 'memento') extras.push({ kind: 'memento', id: u.prop.id, name: u.name });
    }
  } else {
    for (const id of COMPANION_IDS) if (p.companions?.[id] && !p.companions[id].lost) buddies.push({ id, name: COMPANIONS[id].name, notice: null, color: null });
  }
  const stages = dockStages((id) => stageUnlocked(p, id), (id) => (p.stageClears?.[id] ?? 0) > 0);
  const retry = stages.find((s) => s.id === p.lastStageId && s.open) ?? null;   // 2026-12-19：さっきのステージへ、もう一度
  const lv = heroLevelInfo();
  return { room, todo, buddies, extras, stages, retry, level: lv.can ? { before: lv.before, after: lv.after } : null };
}


// ---- 敗北のあと：回想 → 夢 → 拠点 ----
let pendingAfterDefeat = null;   // { raceId }
// ---- 拘束中・絶頂中は、あの子の顔を見せる（2026-12-08。balance/display.js bindQuiet）----
//   拘束している子（絶頂中はみんな）の名札を消し、小さな数字のポップアップを出さない
function bindQuietMode() {
  const Q = B.bindQuiet;
  if (!Q?.enabled || titleActive) return null;
  if (combat.climax?.isClimax?.()) return 'climax';
  if (combat.bound) return 'bound';
  return null;
}
function bindQuietHidesLabel(u) {
  const mode = bindQuietMode();
  if (!mode) return false;
  const Q = B.bindQuiet;
  if (mode === 'climax' && Q.hideAllInClimax) return true;
  return Boolean(Q.hideBinderLabels && combat.bound?.binders?.some((b) => b.unit === u));
}
function bindQuietDrops(e) {
  if (e?.type !== 'damage' || e.big || !bindQuietMode()) return false;
  return (B.bindQuiet.dropStyles ?? []).includes(e.style);
}

function showDefeatDream() {
  const after = pendingAfterDefeat;
  pendingAfterDefeat = null;
  const raceId = after?.raceId;
  if (!raceId || !ENEMIES_BY_ID[raceId]) {
    showBaseCamp();
    return;
  }
  titleActive = true;
  clock.pause('dream');
  audio.playSE('dreamFloat');   // 2026-12-11：夢が開く
  openDreamView({
    name: ENEMIES_BY_ID[raceId].name,
    theme: themeOf(raceId),
    portrait: withSpriteFallback(loadEnemyPortrait)(raceId),   // 一枚絵が無い子は、ドット絵で（2026-12-08）
    fontFamily: B.ui.fontFamily,
    playSe: (id) => audio.playSE(id),
    onChoose: (choice) => {
      const notes = applyDream(save.persistent, B, raceId, choice);
      if (choice !== 'refuse') audio.playSE('fallSting', { params: { k: choice === 'again' ? 1 : 0.7 } });
      scheduleSave(save);
      return notes;
    },
    onDone: () => {
      clock.resume('dream');
      titleActive = false;
      showBaseCamp();
    }
  });
}

// ---- メニューの画面（ひとつずつ独立）：ステータス（ステージ中の M・姿見）・図鑑（本棚）・回想部屋（水晶）・雪辱の祭壇・設定（オルゴール・タイトル）----
// ---- ステータス：マップを少しぼかして、その上に（ui/statusView.js）----
let statusView = null;
function openStatus({ tab = null } = {}) {
  if (combat.bound) return;   // 拘束中は、メニューを開かない
  if (statusView?.isOpen() || gameMenu?.isOpen()) return;
  clock.pause('status');
  audio.playSE('heartPop');   // 2026-12-11：開く音
  statusView = openStatusView({
    save, B, tab: tab ?? (atBase() ? 'gear' : null),   // 拠点ではアイテムを使えないので、装備のタブで開く
    resistanceOf: (attr) => combat.eco.resistanceOf(attr),
    retreat: atBase() ? null : () => retreatToBase(),
    inSandbox: () => Boolean(save.sandboxBackup),
    endRecollection,
    onChange: () => scheduleSave(save),
    // 2026-12-15：上のメニュー（☰）・左の攻撃力と耐性・右上の永続デバフ・左上のアイテムを、ステータスへ
    items: () => statusItems(),
    useItem: (id) => pushExploreAction({ action: 'item', itemId: id, source: 'pointer' }),
    attackNow: () => ({ atk: attackPower(save, B) * combat.eco.attackMul(), mul: combat.eco.attackMul() }),
    debuffs: () => collectDebuffs(save.persistent, B).filter((d) => !String(d.id).startsWith('mark:')),   // 負けの証は、別の欄に
    giveUp: atBase() ? null : () => giveUpNow(),
    toggleLog: () => { audio.playSE('uiTab'); floatLog.toggleHistory(); },
    toggleMap: () => { audio.playSE('uiTab'); save.settings.showMinimap = !save.settings.showMinimap; scheduleSave(save); return save.settings.showMinimap; },
    mapOn: () => Boolean(save.settings.showMinimap),
    onClose: () => {
      audio.playSE('uiClose');
      statusView = null;
      clock.resume('status');
      scheduleSave(save);
    }
  });
}

/** ステータスのアイテムの札（2026-12-15）：持っている物を先に。使えない理由も */
function statusItems() {
  const have = save.persistent.consumables ?? {};
  const sealed = combat.heroSealed?.({ items: true }) ?? 0;
  const list = ITEM_IDS.filter((id) => !ITEMS[id].passive).map((id) => {
    const it = ITEMS[id];
    const n = have[id] ?? 0;
    const why = atBase() ? '冒険の最中にだけ使える'
      : n <= 0 ? '持っていない（行商ちゃん・宝箱で手に入る）'
        : sealed ? `封印されていて使えない（あと ${sealed} ターン）`
          : combat.bound || combat.defeated ? '今は使えない'
            : !combat.eco.canUseItem(id) ? (id === 'trapSight' ? 'この階に、隠れたトラップは無い' : '今は使えない') : '';
    return { id, icon: it.icon ?? '◇', name: it.name, desc: it.desc, n, ok: !why, why };
  });
  return [...list.filter((x) => x.n > 0), ...list.filter((x) => x.n <= 0)];
}

// ---- デバッグの装備棚（拠点）：武器・防具・装飾品を自由に選ぶ ----
function openDebugArmory() {
  audio.playSE('heartPop');
  openBaseOverlay('debugArmory', (done) => openDebugLoadoutView({
    B, save,
    apply: () => { refreshBaseHero(); scheduleSave(save); },
    status: () => statusTable(snapshot(save, B, statusEnv())),
    onClose: done
  }));
}

// ---- 案内猫（拠点）：ゲームの仕組みの Q&A（ui/guideCatView.js）----
function openGuideCat() {
  audio.playSE('heartPop');
  openBaseOverlay('guideCat', (done) => openGuideCatView({ B, save, onClose: done }));
}

function openMenu(tab = 'settings') {
  if (combat.bound) return;   // 拘束中は、メニューを開かない
  if (gameMenu?.isOpen()) return;
  clock.pause('menu');
  audio.playSE('heartPop');   // 2026-12-11：開く音
  gameMenu = openGameMenu({
    save, B, tab,
    loadPortrait: loadEnemyPortrait,
    onVolume: (volume) => audio.setVolume(volume),
    onSettings: () => {
      input.setBindings(save.settings.keyBindings);
      audio.setSpatialEnabled(save.settings.spatialAudio);
      scheduleSave(save);
    },
    onTestSe: () => audio.playSE('heartPop'),
    resistanceOf: (attr) => combat.eco.resistanceOf(attr),
    attackMul: () => combat.eco.attackMul(),
    densityExpMul: () => combat.densityExpMul(),
    canUseItem: (id) => combat.eco.canUseItem(id) && timeMode.mode === 'TURN' && !atBase(),
    useItem: (id) => {
      if (atBase() || timeMode.mode !== 'TURN') return { ok: false, message: '冒険の最中にだけ使える' };
      const res = combat.eco.useItem(id);
      if (res.ok) pendingItemTurn = true;
      return res;
    },
    startRecollection,
    startFxLab,
    inSandbox: () => Boolean(save.sandboxBackup),
    endRecollection,
    retreat: atBase() ? null : () => retreatToBase(),
    runDebug: (id, opts) => {
      const res = debugAction(id, opts);
      floatLog.push({ text: res.message, color: res.ok ? 'cyan' : 'red', mark: '◇' });
      return res;
    },
    openDebugSettings: atBase() ? () => {
      const editor = openTitleDebugPanel({ save, B, resistOffset: (a) => combat.eco.resistOffset(a), resistClamp: (v) => combat.eco.clampResistShown(v), onClose: (ch) => { scheduleSave(save); editor.remove(); if (ch?.companions && exploration.base) rebuildBaseKeepHero(); } });
      Object.assign(editor.style, { position: 'fixed', zIndex: '960' });
      document.body.append(editor);
    } : null,
    onClose: () => {
      audio.playSE('uiClose');
      gameMenu = null;
      clock.resume('menu');
      if (exploration.base) refreshBaseHero();   // 拠点で強化した最大MP・開始レベルなどを、すぐに反映
      scheduleSave(save);
      // アイテムを使ったら、1ターン経つ
      if (pendingItemTurn) {
        pendingItemTurn = false;
        if (!combat.bound && !exploration.phaseBusy()) exploration.doWait();
      }
    }
  });
}

// ---- 回想部屋：模擬戦・敗北の回想。始める前の状態を取っておき、終わったら元に戻す（結果は残らない）----
let recollectFromBase = false;   // 拠点（回想の水晶）から始めた回想は、終わったら拠点マップへ戻る
let recollectRoom = 'camp';      // 2026-12-11：回想の水晶は面影の間。終わったら、その部屋（水晶のそば）へ
function startRecollection(spec) {
  if (save.sandboxBackup) endRecollection();
  recollectFromBase = atBase();
  recollectRoom = exploration.base ? (exploration.baseRoom ?? 'camp') : 'camp';
  flushSave(save);
  Object.defineProperty(save, 'sandboxBackup', { value: JSON.stringify(save), configurable: true, writable: true, enumerable: false });
  save.persistent.debugSettings.priestCompanion = Boolean(spec.priest);
  if (spec.fxLab) fxLabBoost(save);   // 技の回想：こぼれる経験値とノードがあるように（2026-12-18）
  const hs = save.currentRun.hero;
  hs.hp = hs.maxHp;
  hs.mp = hs.maxMp;
  exploration.arena = spec;
  exploration.startFloor(save.currentRun.floor || 1);
  closeTitle();
  bgm.play('explore');
  const enemies = exploration.units.filter((u) => u.kind === 'enemy');
  // 二人ずつ、絆を結んだ状態で始める（ユナイト攻撃の確認用）
  if (spec.preBond) {
    for (let i = 0; i + 1 < enemies.length; i += 2) {
      const [a, b] = [enemies[i], enemies[i + 1]];
      const attrs = rubAttrsOf(a.speciesId, b.speciesId);
      for (const [u, partner] of [[a, b], [b, a]]) {
        u.bondPartner = partner;
        u.bondAttrs = attrs;
        u.bondPower = B.pairBond.completePowerMul;
      }
    }
  }
  if (spec.startBond && enemies.length >= 2) combat.bonds.start(enemies[0], enemies[1]);
  // 敗北の回想：その敵が主人公のすぐ隣に現れ、あの技をもう一度使う
  if (spec.replaySkill && enemies[0]) {
    const e = enemies[0];
    const hero = exploration.hero;
    e.moveTo(hero.tx + 1, hero.ty);
    e.fromX = e.tx;
    e.fromY = e.ty;
    hero.setDir(1, 0);
    later(1.0, () => {
      if (!save.sandboxBackup || !exploration.units.includes(e)) return;
      e.choiceCooldown = 0;
      if (SKILL_DEFS_DEBUG[spec.replaySkill]?.category === 'bind') combat.startBound(e, spec.replaySkill);
      else combat.useSkill(e, spec.replaySkill, {});
    });
  }
  // 技の回想（2026-12-18。battle/fxLab.js）：見せる子は主人公のとなりで、ボタンを押すまで動かない
  if (spec.fxLab && enemies[0]) {
    const e = enemies[0];
    const hero = exploration.hero;
    e.moveTo(hero.tx + 1, hero.ty);
    e.fromX = e.tx;
    e.fromY = e.ty;
    e.fxLabHold = true;
    e.fxLabMain = true;
    e.noticed = true;
    e.setDir?.(-1, 0);
    hero.setDir(1, 0);
    fxLabPanel?.start(spec.fxLab.kind);
    floatLog.push({ text: '技の回想：右の盤で、技を出して見られる（結果は残らない）', color: 'pink', mark: '✦', importance: 'major' });
    return;
  }
  floatLog.push({ text: spec.replaySkill ? '回想：あの瞬間に戻ってきた……（結果は残らない）' : '模擬戦を始めた（結果は残らない・左上の階段で終了）', color: 'pink', mark: '♡', importance: 'major' });
}

/** 技の回想（2026-12-18）：金的・もみほぐし・おたま肥大魔法・注射。kind の技の最初の子から */
function startFxLab(kind = 'kick') {
  const K = fxLabKind(kind);
  if (!K.girls.length) return;
  audio.playSE('musicBox');
  startRecollection({ enemies: [{ speciesId: K.girls[0], level: Math.max(1, save.currentRun.hero.level ?? 1) }], fxLab: { kind: K.id } });
}

function endRecollection() {
  if (!save.sandboxBackup) return;
  fxLabPanel?.stop();
  const data = JSON.parse(save.sandboxBackup);
  delete save.sandboxBackup;
  for (const key of Object.keys(save)) if (!(key in data)) delete save[key];
  Object.assign(save, data);
  exploration.arena = null;
  combat.climax.reset();
  combat.defeated = null;
  combat.harvest = null;
  if (timeMode.mode !== 'TURN') timeMode.leave();
  boundCharm.clear();
  audio.setMuffle(0);
  refreshCorruption();
  if (recollectFromBase) {
    recollectFromBase = false;
    flushSave(save);
    showBaseCamp({ room: recollectRoom });
    floatLog.push({ text: recollectRoom === 'gallery' ? '回想を終えた。面影の間に戻った' : '回想を終えた。夢の入り口に戻った', color: 'white', mark: '◇' });
    return;
  }
  exploration.startFloor(save.currentRun.floor || 1);
  bgm.play('explore');
  flushSave(save);
  floatLog.push({ text: '回想を終えた。元の冒険に戻った', color: 'white', mark: '◇' });
}
// カジノの台にぶつかると、台の画面が開く（2026-11-28。ui/casinoView.js）
let casinoView = null;
exploration.on('casinoTable', (u) => {
  if (casinoView?.isOpen()) return;
  clock.pause('casino');
  const table = { casinoSlot: 'slot', casinoRoulette: 'roulette', casinoHighLow: 'highLow' }[u.prop?.kind] ?? 'slot';
  casinoView = openCasino({
    save, B, combat, table,
    roster: [...stageRoster(save.currentRun.stageId)],
    playSe: (id) => audio.playSE(id),
    onClose: () => {
      casinoView = null;
      clock.resume('casino');
      scheduleSave(save);
    }
  });
});
// 行商ちゃんにぶつかると、店が開く
exploration.on('merchant', (npc) => {
  if (shopView?.isOpen()) return;
  clock.pause('shop');
  shopView = openShop({
    save, B, eco: combat.eco,
    // 行商ちゃん？（化け狐）：格安の品。買うと、正体を現す
    fake: null,
    loadPortrait: loadEnemyPortrait,
    playSe: (id) => audio.playSE(id),
    onClose: () => {
      shopView = null;
      clock.resume('shop');
      scheduleSave(save);
    }
  });
});
exploration.on('travelStop', (reason) => {
  if (reason === 'enemy') floatLog.push({ text: '甘い気配がして、足が止まった……', color: 'pink', mark: '♡' });
});
exploration.on('arenaExit', ({ reason }) => {
  const text = { clear: '模擬戦：全員を倒した！', defeat: '模擬戦：負けてしまった……', exit: '模擬戦を終える' }[reason] ?? '';
  floatLog.push({ text, color: 'pink', mark: '♡' });
  later(reason === 'clear' ? 1.5 : 0.1, () => endRecollection());
});

// ---- 攻撃準備（2026-12-08。ui/aimMode.js） ----
/** いま、身ぶり（フリック・長押し）を見るか */
function gesturesOk() {
  return !titleActive && !recapView.active() && !soloView.active() && !enemyChoiceView.active() && !exploration.base && (aim.active() || (canExplore() && combat.aimAllowed?.()));
}

/** 女の子の技の演出の最中（技名の帯・敵の番・動きの残り。字幕は長く残るので見ない）：攻撃準備に入れない（2026-12-08） */
function girlShowBusy() {
  return Boolean(skillHud.banner) || exploration.phaseBusy() || (exploration.busySec ?? 0) > 0 || !inputGate.canAct() || soloView.active() || Boolean(combat.encore);
}

/** 長押しを始めた所が、左上の枠・チャームポイントなどの上でないか */
function aimStartOk(x, y) {
  const inR = (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  return !hud.slotAt(x, y) && !inR(WEAPON_BUTTON) && !charmTouch.contains(x, y) && !combat.encore;
}

let pendingSkillAim = null;   // 演出の最中に押したスキル（終わったら、攻撃準備へ）

/** 設定「長押しの長さ」の倍率（2026-12-09）：攻撃準備・敵を調べる、どちらの長押しにも掛ける */
function holdMul() {
  return B.aim?.holdSpeedMul?.[save.settings.holdSpeed ?? 'normal'] ?? 1;
}

let holdCue = null;   // 長押しの輪（2026-12-09）：{ x, y, k }。k が 1 になると時間が止まる

/** 毎フレーム：身ぶりを見るか・長押しで攻撃準備に入る・向きの更新 */
function aimFrame() {
  input.gestures = gesturesOk();
  const pr = input.press;
  const now = performance.now();
  // ます目の上で、向きが変わるたびに、小さな音（2026-12-21）
  if (pr && !pr.aim && input.gesture.padPx > 0) {
    const c = padCell(input.pointer.x - pr.x, input.pointer.y - pr.y, input.gesture.padPx);
    const key = `${c.dx},${c.dy}`;
    if (pr.padKey != null && pr.padKey !== key) audio.playSE('padTick');
    pr.padKey = key;
  }
  holdCue = null;
  const holdMs = (B.aim?.holdMs ?? 280) * holdMul();
  const holding = pr && !pr.aim && !aim.active()
    && Math.max(pr.maxD ?? 0, Math.hypot(input.pointer.x - pr.x, input.pointer.y - pr.y)) < (B.aim?.holdSlopPx ?? 10)   // 少しでもなぞり始めたら、長押しにしない
    && canExplore() && !girlShowBusy() && combat.aimAllowed?.() && aimStartOk(pr.x, pr.y);
  if (holding && now - pr.t < holdMs) {
    // 押している間：輪が満ちていく（すぐ離すふつうのクリックでは出さない）
    const delay = Math.min(holdMs - 1, B.aim?.holdCueDelayMs ?? 70);
    const k = (now - pr.t - delay) / (holdMs - delay);
    if (k > 0) holdCue = { x: pr.x, y: pr.y, k: Math.min(1, k) };
  }
  if (holding && now - pr.t >= holdMs) {
    pr.aim = true;
    aim.enter(null, true);
    audio.playSE('tick', { gain: 0.6 });
  }
  if (pendingSkillAim && (aim.active() || now > pendingSkillAim.until)) pendingSkillAim = null;
  if (pendingSkillAim && canExplore() && !girlShowBusy()) { const ev = pendingSkillAim.ev; pendingSkillAim = null; aimSkillEnter(ev); }
  aim.update();
}

let inspectCue = null;   // 右の長押しで調べるときの輪（2026-12-09）：{ x, y, k, color }

/** 毎フレーム：敵の上で右ボタンを長押し → 調べる（中ボタンのないマウス・Shift を使わずに）。
 *  見つめる（みとれ）判定はカーソルを止めるだけで起きるので、止めるだけでは開かない。拘束中の右長押しは押し付けなので使わない */
function inspectHoldFrame() {
  inspectCue = null;
  const rp = input.rightPress;
  if (!rp || rp.done) return;
  const H = B.inspectHold ?? {};
  if (combat.bound || timeMode.mode === 'BOUND' || clock.paused || aim.active() || inspectOpen) return;
  if (Math.max(rp.maxD ?? 0, Math.hypot(input.pointer.x - rp.x, input.pointer.y - rp.y)) >= (H.slopPx ?? 12)) { rp.done = true; return; }
  const t = effects.tileAtPointer(rp.x, rp.y);
  const u = t && exploration.unitAt(t.tx, t.ty);
  if (u?.kind !== 'enemy' || !exploration.map.isVisible(u.tx, u.ty)) return;
  const holdMs = (H.holdMs ?? 420) * holdMul();
  const el = performance.now() - rp.t;
  if (el >= holdMs) {
    rp.done = true;
    audio.playSE('tick', { gain: 0.5 });
    inspectEnemy(u);
    return;
  }
  const delay = Math.min(holdMs - 1, H.cueDelayMs ?? 120);
  const k = (el - delay) / (holdMs - delay);
  if (k > 0) inspectCue = { x: rp.x, y: rp.y, k: Math.min(1, k), color: '#ffb9dc' };
}

/** スキルを押した：使える向きがあれば、攻撃準備へ（なければ、理由を出す） */
function aimSkillEnter(ev) {
  if (!canExplore() || !combat.aimAllowed?.()) return false;
  if (girlShowBusy()) { pendingSkillAim = { ev, until: performance.now() + 3000 }; return true; }   // 技の演出の最中は入らない：終わったら入る
  const slots = combat.skillSlotIds();
  const id = ev.action === 'skill' ? ev.skillId : slots[ev.action === 'magic' ? 0 : Number(ev.action.slice(5)) - 1];
  if (!id) return true;
  const d0 = exploration.hero.dir ?? { dx: 0, dy: 1 };
  const dirs = [[Math.sign(d0.dx), Math.sign(d0.dy)], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
  const ok = dirs.some(([dx, dy]) => (dx || dy) && !combat.aimPreview(id, dx, dy).why);
  if (!ok) {
    floatLog.push({ text: combat.skillBlocked(id) ?? '今は使えない', color: 'white', mark: '✦', key: 'magicFail' });
    if (combat.heroSealed?.()) { audio.playSE('sealDeny'); hud.sealEvent({ phase: 'deny' }); }   // 封印：押しても開かない（2026-12-21）
    return true;
  }
  aim.enter(id, false);
  audio.playSE('tick', { gain: 0.6 });
  return true;
}

/** 攻撃準備のあいだの入力 */
function aimEvent(ev, out) {
  const fire = (d) => {
    const id = aim.skillId();
    if (!d) { aim.note('向きを選んで（マウスを主人公のまわりへ）'); return; }
    const pv = combat.aimPreview(id, d.dx, d.dy);
    if (id && pv.why) { aim.note(`✕ ${pv.why}`); audio.playSE('tick', { gain: 0.4 }); return; }
    aim.exit();
    if (id) out.push({ action: 'skill', skillId: id, dir: d, source: 'pointer' });
    else out.push({ action: 'attackDir', dx: d.dx, dy: d.dy, source: 'pointer' });
  };
  if (ev.action === 'pause' || ev.action === 'look') { aim.exit(); return; }   // Esc・右クリック：取り消し
  if (ev.action === 'aimCancel') { if (aim.fromHold()) aim.exit(); return; }   // 長押しのまま、離したのを取りこぼした（ウィンドウの外・タッチの中断）：撃たずに戻す
  if (ev.action === 'aimRelease') {   // 長押しを離した
    if (!aim.fromHold()) return;
    const d = aim.dir();
    if (!d) { aim.exit(); return; }
    fire(d);
    return;
  }
  if (aim.fromHold()) return;   // 長押しのあいだは、離すまで待つ
  if (ev.action === 'click') {
    const hs = hud.slotAt(ev.x, ev.y);   // 左上の枠：ほかのスキルなら持ち替え、それ以外は何もしない
    if (hs?.kind === 'skill') { if (hs.id === aim.skillId()) fire(aim.dir()); else { aim.exit(); aimSkillEnter({ action: 'skill', skillId: hs.id }); } return; }
    if (hs) return;
    fire(aim.dir());
    return;
  }
  if (ev.action === 'flick') { fire(dir8(ev.vx, ev.vy)); return; }
  const slots = combat.skillSlotIds();
  if (ev.action === 'skill' || ev.action === 'magic' || /^skill[1-5]$/.test(ev.action)) {
    const id = ev.action === 'skill' ? ev.skillId : slots[ev.action === 'magic' ? 0 : Number(ev.action.slice(5)) - 1];
    if (!id) return;
    if (id === aim.skillId()) fire(aim.dir());   // 同じスキル：発動
    else { aim.exit(); aimSkillEnter({ action: 'skill', skillId: id }); }   // ほかのスキル：持ち替え
    return;
  }
  // 方向キー：向きを変える
  const DIRK = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0], upLeft: [-1, -1], upRight: [1, -1], downLeft: [-1, 1], downRight: [1, 1] };
  if (DIRK[ev.action]) aim.setDir({ dx: DIRK[ev.action][0], dy: DIRK[ev.action][1] });
  if (ev.action === 'wait' || ev.action === 'interact') fire(aim.dir());   // Space・E：発動
}

function canExplore() {
  return !clock.paused && !boundPortraitLoading && timeMode.mode === 'TURN' && eventState.state === 'NONE' && !combat.solo;
}

// ---- 入力 ----
function handleInput() {
  holdCue = null;   // 探索の外へ出た（シーン・選択など）ときに、前のコマの輪が残らないように
  inspectCue = null;
  if (titleActive) {
    input.drain();
    input.drainRaw();
    return;
  }
  if (recapView.active()) {
    input.drain();
    input.drainRaw();
    return;
  }
  // その子のシーンの間は、探索の操作を受け付けない。クリック / Enter / Space で次の段へ（Esc は一時停止）
  if (soloView.active() || combat.solo) {
    for (const event of input.drain()) {
      if (event.action === 'pause') clock.togglePause('esc');
      else if (!clock.paused && !event.repeat && ['click', 'struggle', 'wait', 'interact'].includes(event.action)) soloView.advance();
    }
    input.drainRaw();
    return;
  }
  if (enemyChoiceView.active()) {
    for (const event of input.drain()) {
      if (event.action === 'pause') clock.togglePause('esc');
    }
    input.drainRaw();
    return;
  }
  const exploreActions = [];
  let clickUsed = false;
  aimFrame();
  inspectHoldFrame();
  // 迷ったら負け：誘いの前置きの間に、攻撃・移動・待機・スキル（またはマップのクリック）をしたら、その場で振り払う
  const SHRUG_ACTIONS = new Set(['up', 'down', 'left', 'right', 'upLeft', 'upRight', 'downLeft', 'downRight', 'wait', 'guard', 'interact', 'weaponSwitch', 'click', 'skill1', 'skill2', 'skill3', 'skill4', 'skill5', 'finisher']);
  if (combat.choice?.prelude && !clock.paused) {
    const evs = input.drain();
    if (evs.some((ev) => ev.action === 'pause')) clock.togglePause('esc');
    // 出た直後（連打の残り）と、押しっぱなしのキーの繰り返しは数えない
    else if ((combat.director.current?.age ?? 0) >= B.temptation.shrugGraceSec
      && evs.some((ev) => SHRUG_ACTIONS.has(ev.action) && !ev.repeat && !(ev.action === 'click' && charmTouch.contains(ev.x, ev.y)))) {
      // 移動のキーなら、その方向へ 1 歩離れる（技は撃たれない）
      const ev = evs.find((x) => SHRUG_ACTIONS.has(x.action) && !x.repeat);
      combat.quickResist(ev?.shift ? null : ev?.action);
    }
    input.drainRaw();
    return;
  }
  for (const ev of [...input.drain(), ...pendingUiActions.splice(0)]) {
    // 攻撃準備のあいだ（時間が止まっている）：撃つ・取り消す・向きを変える
    if (aim.active()) {
      aimEvent(ev, exploreActions);
      continue;
    }
    if (ev.action === 'aimCancel') continue;
    if (ev.action === 'flickCancel') { audio.playSE('padCancel'); continue; }   // ます目のまん中へ戻して離した：やめる（2026-12-21）
    if (ev.action === 'pause') {
      clock.togglePause('esc');
      continue;
    }
    // フリック（2026-12-08）：その向きへ攻撃。左上のボタンの上からは、なぞらない
    if (ev.action === 'flick') {
      if (!clock.paused && timeMode.mode !== 'BOUND' && !hud.slotAt(ev.x, ev.y)) {
        const d = dir8(ev.vx, ev.vy);
        if (d) exploreActions.push({ action: 'attackDir', dx: d.dx, dy: d.dy, source: 'pointer' });
      }
      continue;
    }
    // スキル（2026-12-08）：まず攻撃準備に入って、場所・範囲を見せる（クリックで発動）
    if (!clock.paused && timeMode.mode !== 'BOUND' && (ev.action === 'skill' || ev.action === 'magic' || /^skill[1-5]$/.test(ev.action)) && aimSkillEnter(ev)) continue;
    if (ev.action === 'log') {
      floatLog.toggleHistory();
      continue;
    }
    if (ev.action === 'menu') {
      // ステージ中はステータスだけ。拠点では、それぞれの置き物から開く
      if (!atBase()) openStatus();
      continue;
    }
    if (clock.paused) continue;
    // 深呼吸（2026-12-09。N キー・左上の〜の枠）：ターンを使わない。拘束の最中も押せる（そのクリックは、もがきに数えない）
    if (ev.action === 'breath') { if (!ev.repeat) tryBreath(); continue; }
    if (ev.action === 'click' && combat.bound && hud.slotAt(ev.x, ev.y)?.kind === 'breath') { tryBreath(); clickUsed = true; continue; }
    if (timeMode.mode === 'BOUND') {
      // 拘束役のチャームポイントの上をクリック：触れてしまう（その1回は連打に数えない）。背後の子には届かない
      if (ev.action === 'click' && combat.bound && clock.time - lastStruggleAt > B.boundTouch.mashGuardSec) {
        const hit = boundCharm.hitAt(ev.x, ev.y);
        if (hit && combat.boundTouch(hit.unit)) clickUsed = true;
      }
      if (!exploration.phaseBusy() && ev.action === 'struggle' && !clickUsed) {
        combat.struggle();
        lastStruggleAt = clock.time;
      }
      continue;
    }
    // 抜け出した直後の連打（クリック・Enter）：捨てる。連打が続くあいだは、捨て続ける
    if (clock.time < releaseGuardUntil && (ev.action === 'click' || ev.action === 'struggle')) {
      releaseGuardUntil = Math.max(releaseGuardUntil, clock.time + B.bound.releaseGuard.idleSec);
      continue;
    }
    // おかわりの誘いの答えをクリック
    if (ev.action === 'click' && combat.encore) {
      const hit = effects.getEncoreHits().find((r) => ev.x >= r.x && ev.x <= r.x + r.w && ev.y >= r.y && ev.y <= r.y + r.h);
      if (hit) {
        combat.answerEncore(hit.answer);
        continue;
      }
    }
    // 左上の武器・スキルのボタン
    if (ev.action === 'click' && !combat.bound && !titleActive && hudButtonAt(ev.x, ev.y)) continue;
    if (ev.action === 'click' && charmTouch.contains(ev.x, ev.y)) {
      // 一枚絵の上のクリックは、移動にしない。チャームポイントの上なら、触れてしまう
      const hover = charmTouch.hover;
      const unit = charmTouch.unit;
      const invited = charmTouch.invitedAttr() === hover?.attr;
      if (hover && unit && canExplore() && inputGate.canAct() && !exploration.phaseBusy() && exploration.doCharmTouch(unit, hover.attr, { invited })) {
        charmTouch.invite = null;
        charmTouch.flash();
        charmTouch.hide();
      }
      continue;
    }
    // 敵を調べる：Shift＋右クリック・中クリック・V キー（向きは変えない）
    if ((ev.action === 'look' && ev.shift) || ev.action === 'inspect') {
      const t = effects.tileAtPointer(ev.x, ev.y);
      const u = exploration.unitAt(t.tx, t.ty);
      if (u?.kind === 'enemy' && exploration.map.isVisible(u.tx, u.ty)) inspectEnemy(u);
      continue;
    }
    if (ev.action === 'click' || ev.action === 'look') {
      const tile = effects.tileAtPointer(ev.x, ev.y);
      if (tile) exploreActions.push({ action: ev.action === 'click' ? 'clickTile' : 'faceTile', tx: tile.tx, ty: tile.ty, source: 'pointer' });
      continue;
    }
    if (ev.action === 'map') {
      save.settings.showMinimap = !save.settings.showMinimap;
      scheduleSave(save);
      continue;
    }
    exploreActions.push(ev);
  }
  const canAct = canExplore() && inputGate.canAct();
  // soon：敵の番・演出の最中（もうすぐ自分の番）。マウスの操作を少しのあいだ取っておく（2026-12-09）
  exploration.handleEvents(exploreActions, canAct && !exploration.phaseBusy(), { soon: canAct && exploration.phaseBusy() });

  for (const code of input.drainRaw()) {
    // 拘束中のおねだりへの答え（1: 受け入れる / 2: 拒む / 3: お金を差し出す）
    if (combat.encore && !clock.paused && /^(Digit|Numpad)[12]$/.test(code)) {
      combat.answerEncore(code.endsWith('1') ? 'accept' : 'refuse');
      continue;
    }
    if (code === 'KeyV' && !combat.bound && !titleActive) {
      const t = effects.tileAtPointer(input.pointer.x, input.pointer.y);
      const u = exploration.unitAt(t.tx, t.ty);
      if (u?.kind === 'enemy' && exploration.map.isVisible(u.tx, u.ty)) inspectEnemy(u);
      continue;
    }
    if (code === 'F3' && DEBUG_ENABLED) debugHud.toggle();   // 2026-12-09：配った exe では使えない（core/debugFlag.js）
    else if (debugHud.visible && code.startsWith('Digit')) debugKeys.runDebugKey(code);
  }
}

function debugAction(actionId, options = {}) {
  const result = runDebugAction(actionId, save, B, options);
  if (result.ok) scheduleSave(save);
  return result;
}

function announceLearning(events) {
  if (events?.some((ev) => ev.kind === 'rememberSkill' || ev.kind === 'markTierUp')) later(0.6, () => audio.playSE('skillEvolve', { gain: 0.7 }));   // 2026-12-11：敵が覚えた・印が深まった（敵が強くなった音）
  for (const ev of events) {
    const name = ENEMIES_BY_ID[ev.raceId]?.name ?? ev.raceId;
    if (ev.kind === 'rememberSkill') {
      floatLog.pushKind('rememberSkill', { name, skill: DEFEAT_SKILLS[ev.skillId].name });
    } else if (ev.kind === 'markTierUp') {
      floatLog.pushKind('markTierUp', { name, tierName: MARK_TIER_NAMES[ev.tier] });
    }
  }
}

// デバッグキー（ui/debugKeys.js）
const debugKeys = createDebugKeys({ B, save, combat, exploration, floatLog, audio, timeMode, eventState, clock, announceLearning });

// ---- 描画 ----
// 画面の重ね描き（ui/mainOverlays.js）：焦らしのゲージ・広間の霧・名札・包囲の暗がり など
const { drawEdgeGauge, drawHallMist, drawNpcLabels, drawSurroundVignette, drawRubGazeVeil, drawBaseLabels } = createMainOverlays({ B, combat, exploration, clock, save, battleFx, isTitle: () => titleActive });
// NPC が捕まっているあいだの「あなたの番」帯（2026-12-04。ui/npcTurnBanner.js）
const npcTurnBanner = createNpcTurnBanner({ B, combat, audio, canAct: () => canExplore() && inputGate.canAct() && !exploration.phaseBusy(), isTitle: () => titleActive, isHidden: () => Boolean(skillHud.banner) || clock.paused });
let bgmLayerTimer = 0;
let rubGaze = null;   // こすり合わせに見とれている { pair, k, sec }
function logRect() {
  const { logicalWidth: w, logicalHeight: h } = B.render;
  const x = Math.max(0, Math.round(hudClusterRight));   // 2026-12-15：左下の、レベル・濃さ・ウェブの右から（重ならないように）
  return { x, y: 0, w: w - x - 120, h };
}

function debugLines() {
  const kittenScore = getMarkScore(save.persistent, 'kissDevil');
  const decisionText = timeMode.mode === 'DECISION' ? ` 残り ${(timeMode.decisionRatio * 100).toFixed(0)}%` : '';
  const boundText = timeMode.mode === 'BOUND'
    ? ` ターン ${timeMode.bound.ticks}（次まで ${(timeMode.boundTickProgress * 100).toFixed(0)}%）`
    : '';
  return [
    `時間 ${clock.time.toFixed(1)}s  ポーズ ${clock.paused ? [...clock.reasons].join(',') : 'なし'}`,
    `モード ${timeMode.mode}${decisionText}${boundText}`,
    `イベント ${eventState.state}（所有者 ${eventState.ownerId ?? '-'}）  我慢下限 ${eventState.mpFloor()}  終了待ち絶頂 ${eventState.pendingClimax}`,
    `音 ${audio.state}  同時発音 ${audio.voices.length}  SEファイル ${audio.buffers.size}件`,
    `ログ 表示 ${floatLog.lines.length}  待ち ${floatLog.queue.length}`,
    `仮の子（口） カモ度 ${kittenScore}（${MARK_TIER_NAMES[markTier(kittenScore, B)]}）`,
    `探索 ${save.currentRun.floor}F 位置(${exploration.hero.tx},${exploration.hero.ty}) ターン ${exploration.turnCount} 敵 ${exploration.units.filter((u) => u.kind === 'enemy').length} シード ${save.currentRun.seed}`,
    `拡大 ${layers.scale.toFixed(2)}倍  hires ${layers.hires.width}x${layers.hires.height}`,
    '',
    '1:ログ一式  2:SE順送り  3:BOUND切替  4:DECISION  5:イベントロック',
    '6:絶頂  7:同じ行を連続  8:セーブ  9:敗北を記録  0:近くの敵の技を順に確認  L:履歴  ESC:ポーズ'
  ];
}

// 画面の演出（ui/screenEffects.js）
const effects = createScreenEffects({
  B, save, combat, exploration, battleFx, clock, input, boundCharm,
  isTitle: () => titleActive,
  canExplore: () => canExplore(),
  getEmblem: () => sameAttrEmblem,
  clearEmblem: () => { sameAttrEmblem = null; },
  getBindFormation: () => bindFormation
});

// 攻撃準備（2026-12-08。ui/aimMode.js）：左クリックの長押し・スキル。時間を止めて、当たる場所とだれがどこにいるかを見せる
const aim = createAimMode({ B, exploration, combat, battleFx, viewZoom, effects, clock, input });
Object.assign(input.gesture, { flickPx: B.aim?.flickPx ?? 26, padPx: B.aim?.padPx ?? 0 });   // padPx（2026-12-21）：押した所の 3×3 のます目で、攻撃の向きを決める

// マップの上に描くもの（ui/worldOverlays.js）
const world = createWorldOverlays({ B, save, combat, exploration, battleFx, clock, isTitle: () => titleActive, unitView: (u) => dungeonView.viewFor(u) });

// 左上の HUD の枠（スキル・アイテム・レリック。ui/hudSlots.js）
const hud = createHudSlots({ B, save, combat, clock, input, isTitle: () => titleActive, atBase });
combat.on('finSuck', (ev) => hud.finSuck(ev));   // 必殺ゲージに吸いつく（2026-12-16。ui/finGauge.js）

// 左上の HUD のボタン（武器・スキル・アイテム）を押した：持ち替え・発動・使う。押したら true
function hudButtonAt(x, y) {
  const inR = (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  if (inR(WEAPON_BUTTON)) {
    if (exploration.base) openWeaponRack();   // 拠点では、武器の棚を開く
    else pushExploreAction({ action: 'weaponSwitch', source: 'pointer' });
    return true;
  }
  const s = hud.slotAt(x, y);
  if (s?.kind === 'skill') {
    pushExploreAction({ action: 'skill', skillId: s.id, source: 'pointer' });
    return true;
  }
  if (s?.kind === 'finisher') {
    pushExploreAction({ action: 'finisher', source: 'pointer' });
    return true;
  }
  if (s?.kind === 'breath') {
    tryBreath();
    return true;
  }
  if (s?.kind === 'item') {
    pushExploreAction({ action: 'item', itemId: s.id, source: 'pointer' });
    return true;
  }
  if (s?.kind === 'relic' || s?.kind === 'relicMore' || s?.kind === 'gear') {
    openStatus({ tab: 'gear' });   // レリック：ステータス画面で、効き目と呪いを見る
    return true;
  }
  return false;
}



let statsVis = 0;   // 攻撃力・耐性の欄の見え方（搾り取られているあいだだけ。2026-12-15）
// 右下の状態アイコン（当たり判定）
const statusHud = { hits: [], debuffHits: [], k: 1, debuffTop: 24 };
// 限界（2026-12-01。combatLimit.js）：BGM を限界の曲に・画面を少し寄せる・ポップアップの「我慢」を「絶頂ゲージ」に
let limitViewT = performance.now();
function syncLimitView() {
  const now = performance.now();
  const dt = Math.min(0.1, (now - limitViewT) / 1000);
  limitViewT = now;
  const lim = !titleActive && Boolean(combat.limitOn?.());
  bgm.setLimit?.(lim);
  battleFx.limitLabel = lim;
  boundCharm.limitLabel = lim;   // 拘束中のポップアップも「絶頂ゲージ」
  const hero = exploration.hero;
  const T = B.tile.size;
  const center = hero ? battleFx.toScreenRaw(hero.tx * T + T / 2, hero.ty * T + T * 0.3) : null;
  viewZoom.update(lim ? (B.limit?.zoom ?? 1.06) : 1, center, dt);
}

// 女の子のドット絵を、煙・霧・技の演出で隠さない（2026-12-04。ui/spriteClear.js）
const spriteClear = createSpriteClear();
const girlSpots = () => dungeonView.overlays.filter((o) => o.unit.hp > 0 && !o.unit.hiding);
// 大きな文字・吹き出しがよける相手（battleFx.layoutText。2026-12-04）：敵の名札・HP・予告の札と、女の子の体
//   捕まった NPC・こすり合わせの頭上の表示も（円 → 四角）
const hitBox = (h) => ({ x0: h.x - h.r, x1: h.x + h.r, y0: h.y - h.r, y1: h.y + h.r });
battleFx.getObstacles = () => (titleActive ? {} : { labels: [...dungeonView.overlays.map((o) => o.box), ...npcView.hits.map(hitBox), ...pairView.hits.map(hitBox)], girls: girlSpots() });
let worldDrawnMap = null;   // さいごにマップを描いたときの map（ui/worldCover.js）
function render() {
  syncLimitView();
  const { gPixel, gHires } = beginFrame(layers, B);
  textStampTick();
  battleFx.sway = titleActive ? null : meltSway(combat, clock.time);   // 酔いの揺れ（とろけバニー・負けの証「ほろ酔い癖」）
  // 2026-12-19：透けない・画面いっぱいの画面（勇者のウェブ・ウェブの地図・全体図・タイトル・誘惑の選択。ui/worldCover.js）の下では、マップを描かない。
  //   マップが入れかわった直後は、いちど描く（名札・女の子の位置を、新しいマップのものに）
  if (worldDrawnMap !== exploration.map || !worldCovered()) {
    dungeonView.draw(gPixel, exploration, battleFx.offset);
    worldDrawnMap = exploration.map;
  }
  aim.dimPass(gHires, (g) => battleFx.drawTint(g));   // 攻撃準備のあいだは、画面の色付けも薄く
  crest.drawVignette(gHires);
  const girls = titleActive ? [] : girlSpots();
  spriteClear.pass(gHires, exploration.halls?.length ? girls : [], drawHallMist);   // 演出が無いときは、裏の絵を使わない
  world.drawTraps(gHires);
  aim.dimPass(gHires, (g) => {   // 攻撃準備のあいだは薄く（投げキッス・分身・予告など。2026-12-08）
  drawGimmicks(g, exploration, combat, battleFx, B, clock.time, dungeonView.overlays);   // 強敵の仕掛け（結界・場・罠・投げキッス・分身の目印）
  drawSignature(g, exploration, combat, battleFx, B, clock.time, dungeonView.overlays);
  });   // 看板の攻め（新しい予告・地形・絶頂の宣言・暗闇）
  world.drawNightTint(gHires);
  world.drawSpecialTiles(gHires);
  world.drawPickups(gHires);
  world.drawFloorTraps(gHires);   // 見えている床のトラップ（罠見の水晶）
  drainFx.drawEdge(gHires);
  // 勇者のウェブ（2026-12-15）：名札・予告・チャームポイントの演出より下に描く（拘束の絵・技名の帯・一枚絵を隠さない）。
  //   置き場所は、前のフレームで決めたもの。窓の下に女の子がいるときは、薄くする（マップの子を隠さない）
  if (!titleActive && heroWebHud.frame) {
    const F = heroWebHud.frame;
    const P = heroWebHud.pos;
    const wx = 16 + (P.cx - 16) * F.k;
    const wy = F.oy + (P.cy - F.oy) * F.k;
    const wr = P.r * F.k + 24;
    const under = girls.some((o) => Math.hypot(o.x - wx, o.y - (o.h ?? 60) * 0.5 - wy) < wr);
    heroWebHud.setFade(under ? 0.28 : 1, clock.realDtSec);
    aim.dimPass(gHires, (g) => withHudScale(g, F.k, 16, F.oy, () => { if (kneadBackAt && kneadFx.active()) kneadFx.drawBack(g, kneadBackAt.web); heroWebHud.draw(g, clock.time); }));   // にぎる手の、手のひら・手首は窓の後ろ
  }
  aim.dimPass(gHires, (g) => drawEnemyLabels(g, dungeonView, save.persistent, B, clock.time, null, null, (u) => combat.dirTagOf?.(u), null /* 胸・尻の大きさの札は出さない（2026-12-13） */,(u) => combat.comboTagLive?.(u) ?? null, bindQuietHidesLabel));
  aim.dimPass(gHires, (g) => drawAdventurerLabels(g, dungeonView, B, clock.time));
  // 永続デバフの欄は、見せつけ・こすり合わせ・一枚絵より後ろ（それらを隠さない）
  {
    const minimapBottom = MINIMAP_TOP + exploration.map.h * B.explore.minimapScale + 24;
    const debuffTop = save.settings.showMinimap ? minimapBottom : 24;
    const hk = hudScaleOf(save);
    statusHud.debuffTop = debuffTop;
    statusHud.debuffHits = [];   // 2026-12-15：永続デバフは、ステータスの「能力・デバフ」へ移した（右上には出さない）
    // 右下の状態欄（蓄積デバフの進み・バフ）も、同じく後ろ。アイコンで、永続デバフの欄の幅まで
    statusHud.k = hk;
    withHudScale(gHires, hk, B.render.logicalWidth - 16, B.render.logicalHeight - 16, () => statusHud.hits = drawStatusPanel(
      gHires,
      buildStatusEntries({
        buffs: combat.buffs.entries(),
        afterglowTurns: combat.climax.afterglowLeft,
        erectTurns: combat.flashback.erectTurnsLeft(),
        erectTotalTurns: combat.flashback.erectTotalTurns(),
        smallTurns: combat.shrunk?.() ? (save.currentRun.shrinkUntil ?? -1) - (exploration.turnCount ?? 0) + 1 : 0,   // 小さくされている（2026-12-02）
        smallTotalTurns: 6,
        buffTurns: B.buffs.durationTurns
      }).concat(combat.conditions.entries()),
      {
        width: B.render.logicalWidth, height: B.render.logicalHeight, fontFamily: B.ui.fontFamily,
        maxWidth: debuffPanelWidth(B), size: B.debuffPanel.iconSize, gap: B.debuffPanel.iconGap
      }
    ));
  }
  const pairMarks = (pr) => B.pairBond.stages.map((sec) => sec / combat.bonds.durOf(pr));   // 見とれて長くなった分、印の位置もずれる
  aim.dimPass(gHires, (g) => {   // 攻撃準備のあいだは薄く：予告の札・こすり合わせ・耳拘束・名札・霧（2026-12-08）
  if (!combat.bound && !combat.defeated && !combat.intentsHidden?.()) drawIntentBadges(g, combat.darkTurns > 0 ? { ...dungeonView, overlays: dungeonView.overlays.filter((o) => !combat.intentHiddenFor?.(o.unit)) } : dungeonView, B, clock.time, (u) => (u.intent?.skillId ? combat.skillLabel(u.intent.skillId, u) : ''), hudScaleOf(save));
  world.drawPairBonds(g);
  world.drawEarLocks(g);   // 耳拘束：吸い付いている子の演出
  pairView.draw(g, pairAnchor, (u) => combat.theme(u), (pr) => combat.bonds.progress(pr), (pr) => combat.bonds.remainingSec(pr), pairMarks, 'back');
  if (rubGaze) drawRubGazeVeil(g, rubGaze.k);
  drawNpcLabels(g);
  drawBaseLabels(g);   // 拠点の置き物・立ち姿の名札
  effects.drawDrainAuras(g);
  effects.drawHeroDensityAura(g);
  world.drawDarkness(g);
  world.drawDusk(g);   // 夕暮れの野ばら
  world.drawWarnTiles(g);    // 予告のマス（シーフちゃんの背中 など）
  world.drawHeroBadges(g);
  { const h = heroHeadScreen(); if (h) sensual.drawWorld(g, h); }   // 汗・ハートの瞳・吐息（2026-12-15）
  world.drawDrainGlow(g);   // 吸った子の合図（2026-12-20）
  world.drawGearOwners(g);   // 付けられ物を付けた子の印・リードの紐（2026-12-02）   // 主人公の頭の上の札（女の子の内部値）
  world.drawDreamFog(g);   // 夢の霧（視界を奪う技）
  });
  aim.dimPass(gHires, (g) => {   // 攻撃準備のあいだは薄く：演出・チャームポイント・吹き出し・体の痕・キスマーク（2026-12-08）
  effects.drawAttackTiles(g);
  effects.drawPointerTile(g);
  if (!titleActive) drawRiteHover(g, combat, combat.pointerTile, input.pointer.overCanvas ? input.pointer : null, B);   // 危ないマス（捧げの場。2026-12-04）
  charmTouch.draw(g, (u) => combat.theme(u), (attr) => ATTRS[attr]?.label ?? '', B.ui.fontFamily);
  charmBurn.draw(g);   // 目に焼き付いたチャームポイント（見せつけ返し）
  for (const v of Object.values(charmDocks)) v.draw(g);   // 焼き付いた胸・見物しているむちむちギャル
  // 2026-11-24：主人公にかかるハートの演出で、チャームポイントの絵が隠れていた。ハート・火花を先に描き、絵はその上（数字・吹き出しは、さらに上）
  spriteClear.pass(g, battleFx.items.length || heartFx.items.length ? girls : [], (g) => { battleFx.drawWorld(g, 'fx'); heartFx.draw(g); });
  flashbackFx.drawArt(g);   // チャームポイントの一瞬（フラッシュバック）
  charmStrike.draw(g);   // チャームポイントで、直接責められる
  soloView.draw(g);   // 技で果てる「その子のシーン」：一枚絵と台詞（経験値のポップアップは、この上に）
  battleFx.drawWorld(g, 'text');
  skillHud.drawFlash(g);
  spriteClear.pass(g, battleFx.screen?.length ? girls : [], (g) => battleFx.drawScreen(g));
  if (surroundK > 0.01) drawSurroundVignette(g, surroundK);   // 包囲：画面が狭く暗く（2026-11-30。HUD の下）
  bodyMarks.draw(g);   // 体の痕（キスマークの下に）
  kissMarks.draw(g);
  sensual.drawScreen(g);   // キスマークのつや（2026-12-15）
  });
  aim.drawDrag(gHires);   // なぞっている最中：離すと、どこへ攻撃するか
  if (holdCue) aim.drawHold(gHires, holdCue);   // 長押しの最中：輪が満ちると、時間が止まる（2026-12-09）
  if (inspectCue) aim.drawHold(gHires, inspectCue);   // 敵の上で右の長押し：輪が満ちると、調べる
  aim.draw(gHires);   // 攻撃準備：当たるマス・だれがどこにいるか（HUD の下・演出の上）
  if (save.settings.showMinimap) drawMinimap(gHires, exploration, B);
  drawExploreHud(gHires, exploration, B, { shiftY: Math.max(0, hud.bottom + 14 - B.corruptionUi.y) });   // 左上の枠（付けられ物など）が多いと、下へ
  hudBarFx.update(clock.realDtSec, save.currentRun?.hero, { limit: Boolean(combat.limitOn?.()) && !exploration.base });
  hudBarFx.draw(gHires, B.ui.fontFamily);
  lossAudio.update(clock.realDtSec, save.currentRun?.hero, { live: !exploration.base && !clock.paused });
  // 拘束中と、技名の帯（必殺技など）が出ている間は、レベルをいちばん上に描く（下）。帯や暗幕に隠れないように
  const levelOnTop = Boolean(combat.bound) || Boolean(skillHud.banner);
  hud.draw(gHires);
  boundCharm.draw(gHires);
  drainFx.drawParticles(gHires);
  const hudK = hudScaleOf(save);
  withHudScale(gHires, hudK, 16, 84, () => drawPartyPanel(gHires, exploration, B));
  densityGauge.cumSync = !titleActive && !exploration.base && Boolean(combat.climax?.isClimax?.());   // 絶頂の最中：ぴゅっは、射精音の拍で（2026-12-21）
  densityGauge.update(clock.realDtSec, combat.expDensity());
  // 2026-12-12：経験値の濃さの管の下に、レベルの宝石。細い首でつながっていて、濃くなるたびに宝石から管へ供給される（ui/levelHud.js・ui/densityGauge.js）
  // 2026-12-15：レベルの宝石（左）と勇者のウェブ（右）を同じ大きさにして、濃さの管をはさんで左右対称に置く。
  //   管の底から首が下りて、継ぎ目（join）で、左右の口からの鏡写しの枝と合わさる（Y の字。ui/hudBranch.js）
  // 2026-12-15（2）：画面の左下に寄せる（拡大も左下が中心）。宝石とウェブは小さめ・濃さの管は太く長く。管の上は、ぴゅっぴゅのために空けておく。拠点でも出す
  const OY = B.render.logicalHeight - 16;   // HUD の拡大の中心（左下）
  // おたま肥大（2026-12-15）：宝石とウェブがふくらむと、まわり（管・枝管）もずれる。濃さの管は、濃いほど太く長く（体積は 10 倍まで）
  const inRun = !titleActive && !exploration.base;
  otamaFx.update(clock.realDtSec, inRun ? (combat.otamaSwell?.() ?? 1) : 1);
  hudShrinkK += ((inRun && combat.shrunk?.() ? 0.72 : 1) - hudShrinkK) * Math.min(1, clock.realDtSec * 4);   // 小さくされると、宝石とウェブの玉も縮む（管と並びは、そのまま。2026-12-15）
  kneadFx.small = hudShrinkK < 0.9;
  // 2026-12-18：おたま肥大でふくらむのは、オーブ（2 つの玉）だけ。並び（管・枝管・札）は、もとの大きさで決める
  const SW = hudShrinkK;
  const SWL = otamaFx.swell();
  const LV = { r: 42 * SW, cx: 24 + 42 * SW };   // レベルの宝石（目盛りの輪の外まで、およそ r + 8）
  const WEB_R = LV.r + 6 * SW;     // ウェブの窓：宝石の輪の外と同じ大きさ
  const lvR = LV.r * SWL;          // 見えているオーブの半径（ふくらみ込み）
  const webR = WEB_R * SWL;
  const vol = inRun ? densityGauge.volume() : 1;
  const tsc = tubeScale(vol);
  // 2026-12-20（10）：胸が管をはさんでいるあいだ（乳圧・ぱふぱふ・谷間・天秤）は、管を小さくする：濃さでふくらんだ分は無しにして、谷間の上に、管の上 1 割だけが出る高さへ（ui/tubeBust.js の pinchTubeH）
  tubePinchK += ((inRun && academyFx.tubePinched() ? 1 : 0) - tubePinchK) * Math.min(1, clock.realDtSec * 7);
  densityGauge.pinchK = tubePinchK;
  const pinchH = pinchTubeH(2 * (LV.r + 16) + WEB_R + LV.r);
  const tubeH = 150 * tsc.h + (Math.min(150 * tsc.h, pinchH) - 150 * tsc.h) * tubePinchK;   // 2026-12-20：×1.00（濃さ 0）のときの高さを、少し低く（170 → 150）
  const tubeW = 26 * (tsc.w + (1 - tsc.w) * tubePinchK);   // 2026-12-20：もとの太さを、少し細く（30 → 26）
  // 次の絶頂で吸われるウェブ：管の中に溶けたノード。2026-12-16：増えたときは、勇者のウェブの窓からノードがとろけて、枝管を通って管へ届いてから（heroWebHud.meltNodes）
  {
    const want = inRun ? (combat.climaxWebCount?.() ?? 0) : 0;
    if (want < webMixShown || !inRun) { webMixShown = want; webMixSent = want; }
    else if (want > webMixSent) {
      const n = want - webMixSent;
      webMixSent = want;
      audio.playSE('webMelt');
      heroWebHud.meltNodes(n, (color) => { webMixShown = Math.min(webMixSent, webMixShown + 1); if (color) densityGauge.fragColors.push(color); audio.playSE('expSquish', { gain: 0.3 }); });
    }
    densityGauge.webMix = webMixShown;
  }
  const TX = LV.cx + LV.r + 16;    // 濃さの管の真ん中（2 つを寄せる。管は円より上にあるので、ふちに近くてよい）
  const WX = 2 * TX - LV.cx;       // ウェブの真ん中（鏡写し）
  const gemY = OY - 9 - (LV.r + 18);   // EXP の札の下のふちが、画面の下から 16
  const join = { x: TX, y: gemY - LV.r - 6 };
  const gaugeY = join.y - 12 - tubeH;
  const MOUTH_A = -0.8;            // 宝石の口の向き（右ななめ上）。ウェブの口は鏡写し（左ななめ上）
  // 金的（2026-12-15）：蹴り上げられた宝石とウェブは、枝管にぶら下がったまま揺れる（ずれた分だけ、枝管ものびる）
  // 札（ほぐされ・おたま肥大・金的の構え）：管の上の右に、上から順に積む（相手のウェブの名札と重ねない）
  const labelLeft = TX + tubeW / 2 + 8;
  const labelYs = {};
  { let i = 0; for (const [k, on] of [['knead', Boolean(combat.knead)], ['otama', Boolean(save.currentRun?.otama) && inRun], ['seal', inRun && Boolean(combat.sealOn?.())], ['ring', inRun && ringStrokeFx.active()], ['dose', inRun && (combat.eastDose?.() ?? 0) > 0], ['tentacle', inRun && tentacleFx.active()], ...academyFx.labelKeys().map((k) => [`aca_${k}`, inRun]), ['slime', inRun && slimeSleeveFx.labelOn()], ['offer', inRun && offerDrainFx.labelOn()], ['kick', true]]) if (on) labelYs[k] = gaugeY + 12 + 22 * i++; }
  kickFx.update(titleActive || exploration.base ? 0 : clock.realDtSec, { lx: LV.cx, wx: WX, y: gemY, r: lvR, wr: webR, tx: TX, oy: OY, labelLeft, labelY: labelYs.kick });   // 札は、管の上の右（相手のウェブの名札と重ねない）
  const kLv = kickFx.offset('level');
  const kWeb = kickFx.offset('web');
  const LVX = LV.cx + kLv.dx;
  const LVY = gemY + kLv.dy;
  levelHud.place(LVX, LVY, LV.r, false, MOUTH_A);
  // おたま肥大：ふくらんだ 2 つの玉が押し合い、こすれる（ui/otamaFx.js の press）。lvAt・webAt は、見えている玉の真ん中と半径
  const prs = otamaFx.press({ lx: LVX, ly: LVY, lr: lvR + 7 * SW * SWL, wx: WX + kWeb.dx, wy: gemY + kWeb.dy, wr: webR + 3 * SW * SWL });   // 半径は、外の輪まで
  const lvAt = { x: LVX + prs.level.dx, y: LVY + prs.level.dy, r: lvR };
  const webAt = { x: WX + kWeb.dx + prs.web.dx, y: gemY + kWeb.dy + prs.web.dy, r: webR };
  kneadBackAt = { level: { which: 'level', x: lvAt.x, y: lvAt.y, r: lvR + 4 * SWL }, web: { which: 'web', ...webAt } };
  const toScr = (x, y) => ({ x: 16 + (x - 16) * hudK, y: OY + (y - OY) * hudK });
  // 管の口（画面の座標）：ぴゅっぴゅの雫が、ここから相手のウェブへ飛ぶ（ui/densityFeedFx.js。2026-12-15：一枚絵のチャームポイントへは飛ばさない）
  gaugeMouth = toScr(TX, gaugeY + 1);
  { const gv = (vol - 1) / 9; feedPanelAt = { ...toScr(TX, gaugeY - 96 - 30 * gv), r: 56 * hudK }; }   // 相手のウェブ：管の真上（ぴゅっぴゅの行き先。2026-12-17：管が大きくなっても、横へずらさない。まっすぐ噴き上げる）
  hudClusterRight = toScr(Math.max(WX + WEB_R, webAt.x + webR) + 4, 0).x;   // ログは、この右から（2026-12-15）
  { const h = feedHost(); densityFeed.setHost(h?.speciesId ?? null, feedPanelAt, h?.name ?? null); }
  if (!combat.climax.isClimax()) densityFeed.endClimax();
  densityFeed.update(clock.realDtSec);
  // 2026-12-15：勇者のスキルウェブを、レベルの宝石の右に。ウェブから濃さの管へ、管がのびる（ui/heroWebHud.js）
  const webOn = !titleActive;
  if (webOn) {
    heroWebHud.place({ cx: WX + kWeb.dx, cy: gemY + kWeb.dy, r: WEB_R, mouthA: -Math.PI - MOUTH_A, join });
    // 2026-12-21：だれかのシーン（その子の絶頂）のあいだは、管・オーブにかかっている、ほかの子の演出を止めておく（前は、耳舐めで果てるシーンのうしろで、
    //   胸・スライムの筒・もみほぐし・触手が、動き続けていた）。シーンの子が、自分でかけている演出は、そのまま動く
    const hudFxDt = hudFxFrozen() ? 0 : clock.realDtSec;
    kneadFx.update(hudFxDt, Boolean(combat.kneadOn?.()) && !exploration.base);
    onomaLayer.update(clock.realDtSec);
    sealTagFx.update(clock.realDtSec); ringStrokeFx.update(clock.realDtSec); syringeFx.update(clock.realDtSec); tipScratchFx.update(clock.realDtSec);   // 東洋の町の子（2026-12-15）
    tentacleFx.update(inRun ? hudFxDt : 0);
    slimeSleeveFx.update(inRun ? hudFxDt : 0);
    offerDrainFx.update(inRun ? clock.realDtSec : 0);
    academyFx.climax(inRun && combat.climax.isClimax());   // 胸で管をはさんでいるあいだの絶頂：谷間に雫が残る（2026-12-20）
    academyFx.update(inRun ? hudFxDt : 0);   // 学園の子（2026-12-18）
    { const q = kneadFx.squash('web'); const tq = tentacleFx.squash('web'); const aq = academyFx.squash('web'); const th = otamaFx.throb() * SWL; heroWebHud.squash = { sx: q.sx * tq.sx * aq.sx * kWeb.sx * th * prs.web.sx, sy: q.sy * tq.sy * aq.sy * kWeb.sy * th * prs.web.sy, dx: prs.web.dx + (q.dx ?? 0) + aq.dx, dy: prs.web.dy + aq.dy }; }   // 学園の子（足指つまみ・キスマーク）も
    heroWebHud.frame = { k: hudK, oy: OY };
    heroWebHud.update(clock.realDtSec);
  }
  const drawDensityAndLevel = () => {
    withHudScale(gHires, hudK, 16, OY, () => {
      {   // オーブの伸び縮み（もみほぐし・おたま肥大のふくらみと押し合い・触手・金的）。EXP の札は動かさない（2026-12-18）
        const sq0 = kneadFx.squash('level');
        const th = otamaFx.throb() * SWL;
        const tq = tentacleFx.squash('level');
        const aq = academyFx.squash('level');   // 学園の子（谷間に沈む・キスマーク。2026-12-18）
        levelHud.squash = { sx: sq0.sx * tq.sx * aq.sx * kLv.sx * th * prs.level.sx, sy: sq0.sy * tq.sy * aq.sy * kLv.sy * th * prs.level.sy, dx: prs.level.dx + (sq0.dx ?? 0) + aq.dx, dy: prs.level.dy + aq.dy };   // もみほぐし：外から押しこまれて内へ（2026-12-18（2））
      }
      densityGauge.draw(gHires, { x: 16, y: gaugeY, mpRatio: combat.hs.mp / Math.max(1, combat.hs.maxMp), time: clock.time, font: B.ui.fontFamily, tubeH, tubeW, tubeX: TX - tubeW / 2, branch: { from: levelHud.mouth(), join }, swing: inRun ? academyFx.tubeSwing() : 0, flex: inRun ? academyFx.tubeFlex() : null });   // swing：腰振りの舞姫（管が、振り子のように揺れる）／flex：胸にはさまれて、管の先が弾む（2026-12-22）
      academyAt = inRun ? {
        tube: densityGauge.tube, surfY: densityGauge.surfY, level: lvAt, web: webAt, join, labelLeft, labelYs,
        exp: { x: LV.cx, y: gemY + LV.r + 18 },   // EXP の札（ファンサ・心音：ここから、経験値が流れ出す。2026-12-19）
        fall: { hearts: crest.hearts({ x: Math.max(27, TX - tubeW / 2 - 18), bottom: join.y - 24 }), level: fallLevelOf(save.persistent) }   // 堕ち度のハートの列（心音）
      } : null;
      if (academyAt) academyFx.drawBack(gHires, academyAt);   // 谷間の魔女の胸もと（オーブの後ろ）
      if (kneadFx.active()) kneadFx.drawBack(gHires, kneadBackAt.level);   // にぎる手の、手のひら・手首は宝石の後ろ（2026-12-18）
      levelHud.draw(gHires, combat.hs, B.ui.fontFamily);
      if (kneadFx.active() || kneadFx.hasMarks()) kneadFx.draw(gHires, {
        circles: [
          { which: 'level', x: lvAt.x, y: lvAt.y, r: lvR + 4 * SWL, angles: [-2.2, -1.32] },
          { which: 'web', x: webAt.x, y: webAt.y, r: webR, angles: [Math.PI + 1.32, Math.PI + 2.2] }   // 鏡写し
        ],
        label: combat.knead ? { left: labelLeft, y: labelYs.knead, turns: combat.knead.turns } : null   // 管の上の右（相手のウェブの名札と重ねない）
      });
      if (inRun) otamaFx.draw(gHires, { lx: lvAt.x, ly: lvAt.y, lr: lvR, wx: webAt.x, wy: webAt.y, wr: webR, lsq: prs.level, wsq: prs.web, labelLeft, labelY: labelYs.otama, turns: save.currentRun?.otama?.turns ?? 0 });   // おたま肥大：張りつめた玉・雫・魔法陣（2026-12-15）
      if (inRun && tentacleFx.active()) tentacleFx.draw(gHires, { level: lvAt, web: webAt, labelLeft, labelY: labelYs.tentacle, turns: combat.tentacleView?.()?.left, font: B.ui.fontFamily });   // 触手（2026-12-17）
      if (!exploration.base) kickFx.draw(gHires);   // 金的：脚・当たった輪・こぼれる雫（2026-12-15）
      if (!exploration.base) {   // 堕ち度：濃さの管の左に、縦一列（下が 1 段目。2026-12-17）。拠点ではいつも 0（出さない）
        const col = { x: Math.max(27, TX - tubeW / 2 - 18), bottom: join.y - 24 };
        crest.draw(gHires, B.ui.fontFamily, col);
        if (syringeFx.activeFall()) syringeFx.drawFall(gHires, { hearts: crest.hearts(col), at: syringeFx.fallShot?.at ?? Math.min(4, fallLevelOf(save.persistent)), scale: crest.swellScale() });   // 堕ちるおくすり：ハートに注射（2026-12-15）
      }
      if (inRun) {   // 東洋の町の子（2026-12-15）：管・ウェブの玉に、直接
        const tube = densityGauge.tube;
        syringeFx.setDose(combat.eastDose?.() ?? 0);
        syringeFx.drawHud(gHires, { web: webAt, labelLeft, labelY: labelYs.dose });
        ringStrokeFx.draw(gHires, { tube, labelLeft, labelY: labelYs.ring, r: LV.r });
        tipScratchFx.draw(gHires, { tube, r: LV.r });   // 手は、もみほぐしの手と同じ大きさ（2026-12-18（2））
        sealTagFx.turns = combat.sealLeft?.() ?? sealTagFx.turns;
        sealTagFx.draw(gHires, { tube, surfY: densityGauge.surfY, labelLeft, labelY: labelYs.seal });
        if (academyAt) academyFx.draw(gHires, academyAt);
        slimeSleeveFx.draw(gHires, { tube, labelLeft, labelY: labelYs.slime });   // 遠隔スライム操作魔法（2026-12-20）
        offerDrainFx.draw(gHires, { tube, labelLeft, labelY: labelYs.offer });   // 管から捧げる（2026-12-20）
        densityGauge.drawMulAt(gHires, TX, gaugeY - 12, B.ui.fontFamily, tubePinchK);   // 胸が管をはさんでいるあいだ：倍率は、谷間から出た管の先の上に   // 学園の子（2026-12-18）：お尻・筆と淫紋・キスマーク・足・南京錠
      }
    });
    densityFeed.draw(gHires);
  };
  if (!levelOnTop) drawDensityAndLevel();
  if (!titleActive && !exploration.base) drawDensityDanger(gHires, { width: B.render.logicalWidth, height: B.render.logicalHeight, density: combat.expDensity(), time: clock.time, B, gaugeX: 16, gaugeY, font: B.ui.fontFamily, bound: Boolean(combat.bound) });
  choiceWaitFrame(clock.realDtSec);
  const choiceUp = enemyChoiceView.active() || Boolean(choiceWait);   // 選択肢の画面（とその待ち）：ほかの演出は、止めておく
  statSqueeze.update(choiceUp && !choiceWait ? 0 : clock.realDtSec);
  statsVis = Math.max(0, Math.min(1, statsVis + (statSqueeze.active() ? 4 : -1.5) * clock.realDtSec));
  if (!titleActive && !exploration.base && save.currentRun?.hero && statsVis > 0.01) {   // 2026-12-15：ふだんはステータスへ移した。搾り取られているあいだだけ、ここから取り出して見せる。攻撃力・部位の耐性（2026-12-12）。拠点では出さない
    // 2026-12-15（2）：画面の右（地図・右上の知らせの下）。拡大は、右上のかどが中心
    const RX = B.render.logicalWidth - 16;
    const RY = 300;
    gHires.save();
    gHires.globalAlpha = statsVis;
    const slots = withHudScale(gHires, hudK, RX, RY, () => drawHeroStats(gHires, {
      x: RX - HERO_STATS_W, y: RY, atk: attackPower(save, B) * combat.eco.attackMul() * statSqueeze.heldAtkFactor(), atkMul: Math.min(1, combat.eco.attackMul() * statSqueeze.heldAtkFactor()), time: clock.time, resistOf: (a) => statSqueeze.heldValue(`resist.${a}`) ?? combat.eco.resistanceOf(a), font: B.ui.fontFamily, out: statSqueeze.outKeys()
    }));
    const tx = (x) => RX + (x - RX) * hudK;
    const ty = (y) => RY + (y - RY) * hudK;
    const scr = {
      atk: { x: tx(slots.atk.x), y: ty(slots.atk.y), w: slots.atk.w * hudK, h: slots.atk.h * hudK },
      resist: Object.fromEntries(Object.entries(slots.resist).map(([a, s]) => [a, { cx: tx(s.cx), top: ty(s.top), w: s.w * hudK, h: s.h * hudK }]))
    };
    gHires.restore();
    statSqueeze.draw(gHires, scr);
  }
  girlGrowth.update(choiceUp && !choiceWait ? 0 : clock.realDtSec);
  girlGrowth.draw(gHires, { x: 700, y: 84, xCompact: 652 });   // 2 人以上の小さなカードは、メニューのボタンと、右上のウェブの知らせ（地図の左）の間   // レベルの丸・EXP の右、右上のウェブの知らせの左
  offscreenCues.draw(gHires);   // 画面の外の気配（2026-11-29。左上・右上の HUD に隠れないように、その上）
  npcTurnBanner.draw(gHires);   // NPC が捕まっている：あなたの番（2026-12-04）
  skillHud.drawBanner(gHires);
  if (!soloView.active() && !aim.active()) skillHud.drawSubtitle(gHires);   // 技の最中の台詞（2026-12-05）
  effects.drawTurnBanner(gHires);
  flashbackFx.drawOverlay(gHires);
  onomaLayer.draw(gHires);   // ぴゅっぴゅのオノマトペ（いちばん上。2026-12-16）
  if (!soloView.active() && !skillHud.subtitleActive()) floatLog.draw(gHires, logRect());   // 字幕の間も、重ならないように   // その子のシーンの間は、台詞と重ならないように隠す
  // 状態アイコンにカーソルを合わせたら、名前と状態
  {
    const p = input.pointer;
    const ax = B.render.logicalWidth - 16;
    const ay = B.render.logicalHeight - 16;
    const k = statusHud.k || 1;
    const ux = ax + (p.x - ax) / k;
    const uy = ay + (p.y - ay) / k;
    const hov = p.overCanvas && !titleActive ? statusHud.hits.find((h) => ux >= h.x && ux <= h.x + h.w && uy >= h.y && uy <= h.y + h.h) : null;
    if (hov) withHudScale(gHires, k, ax, ay, () => drawStatusTooltip(gHires, hov, { fontFamily: B.ui.fontFamily, width: B.render.logicalWidth }));
    // 右上の永続デバフのアイコン
    const dy0 = statusHud.debuffTop ?? 24;
    const vx = ax + (p.x - ax) / k;
    const vy = dy0 + (p.y - dy0) / k;
    const dh = !hov && p.overCanvas && !titleActive ? statusHud.debuffHits.find((h) => vx >= h.x && vx <= h.x + h.w && vy >= h.y && vy <= h.y + h.h) : null;
    if (dh) withHudScale(gHires, k, ax, dy0, () => drawStatusTooltip(gHires, dh, { fontFamily: B.ui.fontFamily, width: B.render.logicalWidth }));
  }
  // 見とれて拡大しているこすり合わせ（チャームポイントとゲージ）は、いちばん前に
  aim.dimPass(gHires, (g) => pairView.draw(g, pairAnchor, (u) => combat.theme(u), (pr) => combat.bonds.progress(pr), (pr) => combat.bonds.remainingSec(pr), pairMarks, 'front'));
  if (!skillHud.banner) npcView.draw(gHires, npcAnchor, (u) => combat.theme(u), (a) => combat.adventurerLevel(a));   // 技名の帯の間は出さない
  hud.drawTooltip(gHires);
  debugHud.draw(gHires, debugLines());
  effects.drawBindFormation(gHires);
  drawEdgeGauge(gHires);
  effects.drawSoftEdge(gHires, clock.realDtSec);
  effects.drawMarkLips(gHires);   // 負けの証「唇の跡」
  effects.drawTwinOrder(gHires);  // ささやきの双子の命令
  effects.drawSelfPressVignette(gHires);
  effects.drawLimitFrame(gHires);   // 限界（2026-12-01）：ふちが脈打ち、上に「限界」の札
  effects.drawSameAttrEmblem(gHires);
  encoreShow.update(clock.realDtSec);
  encoreShow.draw(gHires);
  effects.drawEncore(gHires);
  effects.drawBoundGauge(gHires);
  if (levelOnTop) drawDensityAndLevel();   // 拘束中・技名の帯の間は、濃さの管とレベルがいちばん上（吸われていくのが見えるように）
  effects.drawBlackout(gHires);   // 敗北の暗転（HUD ごと覆う）
  if (clock.reasons.has('esc')) effects.drawPauseText(gHires);   // Esc の一時停止だけ（タイトル・拠点・夢の裏には出さない）
  baseDock?.update(Boolean(exploration.base) && !titleActive && !clock.paused && !recapView.active());
  fxLabPanel?.update(Boolean(save.sandboxBackup && exploration.arena?.fxLab) && !titleActive && !clock.paused && !recapView.active());
  mouseHud.update({
    visible: !titleActive && !recapView.active() && !combat.bound,   // 拘束中は、メニューのボタンを出さない
    base: Boolean(exploration.base),
    onStairs: exploration.onStairs,
    stairsVerb: stairsVerb(save.currentRun?.stageId),
    paused: clock.reasons.has('esc'),   // Esc の一時停止だけ（ステータスを開いて止まっているあいだは出さない）
    bound: Boolean(combat.bound)
  });
}

// ---- メインループ ----
// 演出の早送り：右下のボタンで入・切（2026-12-09：マウスだけでも）、または Ctrl を押している間（拘束・選択肢・敗北の回想の最中は等速）
let ffToggle = false;
const ffBadge = document.createElement('button');
ffBadge.type = 'button';
ffBadge.title = '早送り：押すたびに入・切（Ctrl を押している間も早送り）';
Object.assign(ffBadge.style, {
  position: 'fixed', right: '16px', bottom: '16px', zIndex: '960', padding: '6px 14px', borderRadius: '12px', cursor: 'pointer',
  font: `bold 16px ${B.ui.fontFamily}`, display: 'none'
});
ffBadge.addEventListener('pointerdown', (ev) => ev.stopPropagation());
ffBadge.addEventListener('click', (ev) => {
  ev.stopPropagation();
  ffBadge.blur();   // スペースキーで押し直さないように
  ffToggle = !ffToggle;
  audio.playSE('tick', { gain: 0.4 });
});
let ffLook = null;
function setFfLook(on, active) {
  const look = `${on}|${active}`;
  if (ffLook === look) return;
  ffLook = look;
  ffBadge.textContent = on ? '▶▶ 早送り' : '▶▶';
  Object.assign(ffBadge.style, on
    ? { color: '#2a1020', background: '#ffb9dc', border: '2px solid #ff6fb5', boxShadow: '0 0 14px rgba(255,111,181,.7)', opacity: active ? '1' : '0.55' }
    : { color: '#ffd6ec', background: 'rgba(42, 8, 32, 0.7)', border: '2px solid #7b4f74', boxShadow: 'none', opacity: '0.75' });
}
document.body.append(ffBadge);
// 敗北の「目を閉じる」：吸い尽くされる演出を、真っ暗なまま早回しで済ませる（音も止める）。
//   中身はそのまま進むので、吸われる量は最後まで見ていたときと同じ（敗北中はもがけないので、損も得もない）
let defeatSkip = false;
const eyesBtn = document.createElement('button');
eyesBtn.textContent = '目を閉じる（演出を飛ばす）';
Object.assign(eyesBtn.style, {
  position: 'fixed', left: '50%', bottom: '28px', transform: 'translateX(-50%)', zIndex: '960', padding: '10px 26px', borderRadius: '14px',
  font: `bold 18px ${B.ui.fontFamily}`, color: '#ffd6ec', background: 'rgba(42, 8, 32, 0.85)', border: '2px solid #ff6fb5',
  boxShadow: '0 0 16px rgba(255,111,181,.55)', cursor: 'pointer', display: 'none'
});
eyesBtn.title = '吸われる量は、最後まで見ていたときと同じです';
eyesBtn.addEventListener('click', () => startDefeatSkip());
document.body.append(eyesBtn);
function startDefeatSkip() {
  if (defeatSkip || !exploration.defeatSeq) return;
  defeatSkip = true;
  audio.setSeSilenced(true);
  Object.assign(effects.blackout, { target: 1, rate: Math.max(effects.blackout.rate, 2.5) });   // すぐに真っ暗に（回想へ進む合図は defeatFade のまま）
}
function endDefeatSkip() {
  if (!defeatSkip) return;
  defeatSkip = false;
  audio.setSeSilenced(false);
}

// おねだり（2026-12-01）：限界のあいだ、目の前に女の子がいると出るボタン（B キーでも）。押すと、果てさせ方を選ぶ画面
const begBtn = document.createElement('button');
begBtn.textContent = 'おねだり♡（B）';
Object.assign(begBtn.style, {
  position: 'fixed', left: '50%', bottom: '240px', transform: 'translateX(-50%)', zIndex: '930', padding: '8px 22px', borderRadius: '14px',
  font: `bold 18px ${B.ui.fontFamily}`, color: '#fff0f8', background: 'linear-gradient(160deg, rgba(255,45,134,.85), rgba(90,10,60,.9))',
  border: '2px solid #ff8fc8', boxShadow: '0 0 18px rgba(255,45,134,.6)', cursor: 'pointer', display: 'none'
});
begBtn.title = '目の前の子に、果てさせ方をおねだりする（早く終わるが、濃く・その部位に弱くなる）';
begBtn.addEventListener('click', () => openBegView());
document.body.append(begBtn);
let begView = null;
/**
 * 深呼吸（2026-12-09。battle/combatBreath.js）：ターンを使わない。主人公の番（敵の番・演出・イベントの最中ではない）か、拘束の最中だけ
 *   使えないときは、理由を出す
 */
function tryBreath() {
  if (titleActive || clock.paused || atBase() || recapView.active() || begView || !combat.breathKnown?.()) return false;
  const fail = (why) => { floatLog.push({ text: why, color: 'white', mark: '✦', key: 'magicFail' }); return false; };
  if (combat.bound) {
    if (timeMode.mode !== 'BOUND') return fail('今は使えない');
  } else if (!canExplore() || !inputGate.canAct() || exploration.phaseBusy?.() || exploration.enemyPhase || aim.active() || combat.choice || combat.encore) {
    return fail('今は使えない（自分の番に）');
  }
  const why = combat.heroBreath();
  if (why) return fail(why);
  return true;
}
function begReady() {
  if (titleActive || clock.paused || begView || !combat.begTarget?.()) return false;
  return Boolean(combat.bound) || (!exploration.phaseBusy?.() && !exploration.enemyPhase);   // 拘束の最中も、おねだりできる（2026-12-01）
}
// しつけ（2026-12-01。なつかせ上手のトレーナー。battle/girls/stage4/domainGirls.js）：なつき度が満タンになると、3 つから選ばされる（どれも損）
combat.obeyUi = true;
combat.on('tamerObey', ({ unit, options }) => {
  clock.pause('obey');
  const el = (tag, text = '', style = {}) => { const n = document.createElement(tag); if (text) n.textContent = text; Object.assign(n.style, style); return n; };
  const root = el('div', '', { position: 'fixed', inset: '0', zIndex: '946', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: '#fff',
    background: 'radial-gradient(ellipse at center, rgba(120, 70, 10, 0.72), rgba(10, 4, 2, 0.9))' });
  const panel = el('div', '', { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', padding: '20px', maxWidth: '820px' });
  root.append(panel);
  panel.append(
    el('div', `${unit.name}「はい、しつけの時間♡ ……どれにする？」`, { fontSize: '24px', fontWeight: 'bold', color: '#ffd36b', textShadow: '0 0 14px rgba(255,176,32,.7)' }),
    el('div', 'なつき度が満タン。どれを選んでも損（損の種類が違う）', { fontSize: '14px', color: '#ffe8c0' })
  );
  const row = el('div', '', { display: 'grid', gridTemplateColumns: `repeat(${options.length}, minmax(160px, 200px))`, gap: '12px' });
  panel.append(row);
  let done = false;
  const finish = (kind) => {
    if (done) return;
    done = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    clock.resume('obey');
    tamerObeyChoose(combat, kind);
  };
  options.forEach((o, i) => {
    const card = el('button', '', { padding: '14px 12px', borderRadius: '14px', cursor: 'pointer', color: '#fff', font: 'inherit', textAlign: 'left',
      background: 'linear-gradient(160deg, rgba(255,176,32,.35), rgba(60,30,10,.92))', border: '2px solid #ffb020', display: 'flex', flexDirection: 'column', gap: '6px', minHeight: '100px' });
    card.type = 'button';
    card.append(el('div', `${i + 1}`, { fontSize: '12px', color: '#ffd36b', fontWeight: 'bold' }), el('div', `「${o.label}」`, { fontSize: '18px', fontWeight: 'bold' }), el('div', o.desc, { fontSize: '13px', color: '#ffe8c0' }));
    card.addEventListener('click', () => finish(o.kind));
    row.append(card);
  });
  const onKey = (ev) => {
    const m = /^(?:Digit|Numpad)([1-9])$/.exec(ev.code);
    if (!m || !options[Number(m[1]) - 1]) return;
    ev.preventDefault();
    ev.stopPropagation();
    finish(options[Number(m[1]) - 1].kind);
  };
  window.addEventListener('keydown', onKey, true);
  document.body.append(root);
});

exploration.on('begRequest', () => openBegView());   // 限界のあいだの攻撃は、おねだりに（2026-12-01）
function openBegView() {
  if (!begReady()) return;
  const e = combat.begTarget();
  const opts = combat.begOptions(e);
  if (!opts.length) return;
  clock.pause('beg');
  const el = (tag, text = '', style = {}) => { const n = document.createElement(tag); if (text) n.textContent = text; Object.assign(n.style, style); return n; };
  const root = el('div', '', { position: 'fixed', inset: '0', zIndex: '945', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: '#fff',
    background: 'radial-gradient(ellipse at center, rgba(120, 10, 70, 0.78), rgba(10, 2, 10, 0.92))' });
  const panel = el('div', '', { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', padding: '20px', maxWidth: opts.length > 4 ? '1160px' : '920px' });
  root.append(panel);
  // 2026-12-14：会話をはさむ。その子が、主人公の気持ちを代弁して聞いてくる（主人公は話さない）
  const pickL = (a) => a[Math.floor(Math.random() * a.length)];
  const talk = el('div', `${e.name}「${pickL(BEG_OPEN)}」`, { fontSize: '20px', fontWeight: 'bold', color: '#fff', padding: '12px 20px', borderRadius: '14px', maxWidth: '760px', lineHeight: '1.5',
    background: 'rgba(40, 6, 30, 0.85)', border: '2px solid #ff6fb5', boxShadow: '0 0 18px rgba(255,45,134,.35)' });
  const begHint = el('div', '果てさせ方を選んで、おねだりする。濃くなり、その部位に弱くなる（子によっては、聞いてもらえない）', { fontSize: '14px', color: '#ffd6ec' });
  panel.append(
    el('div', `${e.name}に、おねだり……♡`, { fontSize: '28px', fontWeight: 'bold', color: '#ff8fc8', textShadow: '0 0 16px rgba(255,45,134,.7)' }),
    talk,
    begHint
  );
  const row = el('div', '', { display: 'grid', gridTemplateColumns: `repeat(${opts.length}, minmax(${opts.length > 4 ? 150 : 180}px, 220px))`, gap: '12px' });   // 2026-12-22：最上位技・ふたりで が足されて、5 つまで
  panel.append(row);
  let done = false;
  const close = (opt) => {
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    begView = null;
    clock.resume('beg');
    if (opt) exploration.doBeg(e, opt);
  };
  // 2026-12-14：選んだら、その子の答えを見せてから（会話 → 間 → 「いいよ♡」か「だーめ♡」）
  const finish = (opt) => {
    if (done) return;
    done = true;
    if (!opt) { close(null); return; }
    const refused = combat.begWillRefuse?.(e, opt) ?? false;
    const R = combat.begUniqueOf?.(e)?.refuse;
    row.remove();
    cancel.remove();
    begHint.remove();
    talk.textContent = `${e.name}「${pickL(BEG_THINK).replace('{way}', o2way(opt))}」`;
    const stamp = el('div', '', { fontSize: '44px', fontWeight: '900', minHeight: '58px', letterSpacing: '4px', transition: 'transform .25s, opacity .25s', opacity: '0', transform: 'scale(1.6)' });
    const answer = el('div', '', { fontSize: '18px', color: '#ffe0f0', minHeight: '26px', maxWidth: '760px', textAlign: 'center', lineHeight: '1.5' });
    const next = el('div', '', { fontSize: '13px', color: '#d9b3c9', minHeight: '18px' });
    panel.append(stamp, answer, next);
    audio.playSE('begPlead', { gain: 0.8 });
    const going = { opt: { ...opt, refused, shown: true } };
    setTimeout(() => {
      stamp.textContent = refused ? '✕ だーめ♡' : '♡ いいよ♡';
      stamp.style.color = refused ? '#c9b8c8' : '#ff4f9a';
      stamp.style.textShadow = refused ? '0 0 14px rgba(90,58,80,.9)' : '0 0 18px rgba(255,45,134,.9)';
      stamp.style.opacity = '1';
      stamp.style.transform = 'scale(1)';
      answer.textContent = refused ? `${e.name}「${R?.line ?? 'だーめ♡ ……まだ、イかせてあげない'}」` : `${e.name}「しかたないなあ……♡ おねだりどおりに、果てさせてあげる」`;
      next.textContent = 'クリック・Enter で つづける';
      audio.playSE(refused ? 'smugBuzz' : 'heartPop', { gain: 0.8 });
      going.ready = true;
    }, 1100);
    const go = () => { if (!going.ready || going.done) return; going.done = true; close(going.opt); };
    root.addEventListener('click', go);
    going.key = (ev) => { if (ev.code === 'Enter' || ev.code === 'Space' || ev.code === 'Escape') { ev.preventDefault(); ev.stopPropagation(); go(); } };
    window.addEventListener('keydown', going.key, true);
    setTimeout(go, 4200);   // 置いておいても、つづく
    going.cleanup = () => window.removeEventListener('keydown', going.key, true);
    const origRemove = root.remove.bind(root);
    root.remove = () => { going.cleanup(); origRemove(); };
  };
  const o2way = (o) => String(o.way ?? '').replace(/（.*?）/g, '');
  opts.forEach((o, i) => {
    const card = el('button', '', { padding: '14px 12px', borderRadius: '14px', cursor: 'pointer', color: '#fff', font: 'inherit', textAlign: 'left',
      background: 'linear-gradient(160deg, rgba(255,45,134,.35), rgba(60,10,50,.92))', border: '2px solid #ff6fb5', boxShadow: '0 0 18px rgba(255,45,134,.35)',
      display: 'flex', flexDirection: 'column', gap: '6px', minHeight: '120px' });
    card.type = 'button';
    card.append(el('div', `${i + 1}`, { fontSize: '12px', color: '#ff8fc8', fontWeight: 'bold' }),
      el('div', `「${o.way}」`, { fontSize: '18px', fontWeight: 'bold' }),
      el('div', o.desc, { fontSize: '13px', color: '#ffe0f0', lineHeight: '1.5' }));
    card.addEventListener('click', () => finish(o));
    row.append(card);
  });
  const cancel = el('button', 'おねだりしない（0）', { padding: '8px 24px', borderRadius: '12px', cursor: 'pointer', color: '#ddd', font: 'inherit', fontSize: '14px',
    background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.25)' });
  cancel.type = 'button';
  cancel.addEventListener('click', () => finish(null));
  panel.append(cancel);
  const onKey = (ev) => {
    if (ev.code === 'Escape') { ev.preventDefault(); ev.stopPropagation(); finish(null); return; }
    const m = /^(?:Digit|Numpad)([0-9])$/.exec(ev.code);
    if (!m) return;
    ev.preventDefault();
    ev.stopPropagation();
    const k = Number(m[1]);
    if (k === 0) finish(null);
    else if (opts[k - 1]) finish(opts[k - 1]);
  };
  window.addEventListener('keydown', onKey, true);
  document.body.append(root);
  begView = { root };
}
window.addEventListener('keydown', (ev) => {
  if (!input.is('beg', ev.code) || ev.repeat || !begReady()) return;
  ev.preventDefault();
  openBegView();
});

function updateFastForward() {
  begBtn.style.display = begReady() ? 'block' : 'none';
  eyesBtn.style.display = exploration.defeatSeq && !defeatSkip && !recapView.active() && !titleActive ? 'block' : 'none';
  if (defeatSkip) {
    clock.speed = B.defeatSkipSpeed ?? 8;
    ffBadge.style.display = 'none';
    return;
  }
  const can = !titleActive && timeMode.mode === 'TURN' && !recapView.active();
  const want = ffToggle || Boolean(input.ctrlHeld);
  const on = want && can && !clock.paused;
  clock.speed = on ? B.fastForward?.speed ?? 3 : 1;
  // ボタンはプレイ中ずっと出す（拘束・回想などで効かない間は、入れたままでも薄く）。
  //   2026-12-09：止まっている間（メニュー・画面を開いている・一時停止）は隠す（メニューの上に重なっていた）
  ffBadge.style.display = !titleActive && !recapView.active() && !clock.paused ? 'block' : 'none';
  setFfLook(want, on);
}

// 動きの重さの記録（2026-12-04。tools/smoke-browser.mjs が読む）：1 コマの処理の時間（work）と、コマの間（gap）。直近 600 コマ
const perf = { work: new Float32Array(600), gap: new Float32Array(600), n: 0, last: 0 };
function loop(nowMs) {
  requestAnimationFrame(loop);
  const perfT0 = performance.now();
  if (perf.last) perf.gap[perf.n % 600] = perfT0 - perf.last;
  perf.last = perfT0;
  updateFastForward();
  const dt = clock.tick(nowMs);
  debugHud.update(clock.realDtSec);
  inputGate.update(dt);
  handleInput();
  updateGazeAndTouch(dt);
  updateKissBindStreams();
  timeMode.update(dt);
  if (timeMode.mode === 'BOUND') {
    // 右クリック長押し（または H キー。キー設定の selfPress）で、自分から押し付けてしまう
    combat.selfPress.update(dt, Boolean(input.pointer.rightDown || input.isDown('selfPress')));
    boundCharm.setPressing(Boolean(combat.bound?.pressing && !combat.bound.giveUp && !combat.bound.defeatShow), clock.realDtSec);   // あきらめた・倒れたあとの拘束は、絵をふつうの大きさのまま（2026-12-11）
    boundCharm.updateHover(input.pointer.x, input.pointer.y);
    combat.boundUpdate(dt);
    if (combat.defeated) exploration.handleDefeat();
  }
  combat.climax.update(dt);
  if (!clock.paused && !titleActive) combat.encoreUpdate(dt);
  // 経験値を吸い尽くされた敗北などは、探索中でも拾う
  if (combat.defeated && !exploration.defeatSeq && !titleActive) exploration.handleDefeat();
  if (!titleActive) combat.bonds.update(dt);   // こすり合わせは、どんなときでも裏で進む
  // BGM に状況の音を重ねる（拘束の人数・こすり合わせの人数・永続段階 V）
  bgmLayerTimer -= dt;
  if (bgmLayerTimer <= 0) {
    bgmLayerTimer = 0.5;
    bgm.setLayers({
      binders: titleActive ? 0 : combat.bound?.binders.length ?? 0,
      group: titleActive ? 0 : Math.max(0, ...combat.bonds.active.filter((pr) => exploration.map.isVisible(pr.a.tx, pr.a.ty)).map((pr) => membersOf(pr).length)),
      stage5: !titleActive && Object.keys(CONDITIONS).some((id) => combat.conditions.stage(id) >= 5),
      threat: threatLevel   // 緊張の層（2026-11-29）
    });
  }
  pairView.update(dt, shownPairs());
  // こすり合わせの表示にカーソルを合わせ続けると、拡大して見とれる（デメリットは bonds.gazeTick）
  {
    const canGaze = !titleActive && !clock.paused && !combat.bound && !combat.defeated && Boolean(input.pointer.overCanvas)
      && !gameMenu?.isOpen?.() && !enemyChoiceView.active();
    rubGaze = pairView.updateGaze(dt, input.pointer.x, input.pointer.y, canGaze);
    combat.bonds.gazeTick(rubGaze?.pair ?? null, rubGaze?.k ?? 0, dt);
    // 冒険者が吸われている表示（頭上のチャームポイント）にカーソルを合わせ続けると、拡大して見入ってしまう（combat.adventurerWatchTick）
    npcView.update(dt, shownNpcBinds());
    const watch = npcView.updateGaze(dt, input.pointer.x, input.pointer.y, canGaze && !combat.solo && eventState.state === 'NONE');
    combat.adventurerWatchTick(watch?.adv ?? null, watch?.k ?? 0, dt);
  }
  // 捕まっている冒険者は、リアルタイムで吸われていく（離れていても・主人公が拘束されていても）
  if (!titleActive) combat.adventurerUpdate(dt);
  if (!titleActive && !clock.paused) combat.castleAmbientTick?.(dt);   // 淫魔城：その階の環境音（2026-12-05）
  npcTurnBanner.update(dt);
  combat.pointerTile = !titleActive && input.pointer.overCanvas && !clock.paused ? effects.tileAtPointer(input.pointer.x, input.pointer.y) : null;   // カーソルの合っているマス（大きなお尻のバニーの「夢中」）
  dungeonView.hoverUnit = combat.pointerTile ? exploration.unitAt(combat.pointerTile.tx, combat.pointerTile.ty) : null;   // カーソルを合わせた子（エリートの能力を出す。2026-12-06）
  if (!titleActive) combat.girlRealtime(dt);   // ターンを待たない、女の子ごとのしくみ（むちむちギャルの「このままでいいの？」）
  combat.flashback.update(dt);
  enemyChoiceView.update(dt);
  eventState.update(clock.time);
  combat.director.update(dt);
  if (!clock.paused && !titleActive) combat.stage.update(dt);
  skillHud.update(dt);
  exploration.updatePhase();
  exploration.update(dt, input, canExplore() && inputGate.canAct() && !exploration.phaseBusy());
  dungeonView.update(dt, exploration);
  battleFx.update(dt);
  flashbackFx.update(dt);
  drainFx.update(dt);
  {
    const T = B.threat;
    const want = titleActive || atBase() ? 0 : combat.threatTarget?.() ?? 0;
    threatLevel += (want - threatLevel) * Math.min(1, dt / Math.max(0.05, T?.smoothSec ?? 0.6));
  }
  offscreenCues.update(dt);
  surroundK += ((!titleActive && !atBase() && combat.surrounded?.() ? 1 : 0) - surroundK) * Math.min(1, dt * 3);
  // 危険度が heartFrom をこえたら、我慢の鼓動と同じ音で（我慢の残りと比べて、速いほう）
  const threatRatio = threatLevel > (B.threat?.heartFrom ?? 1) ? B.drainFx.heartbeat.startRatio * (1 - (threatLevel - B.threat.heartFrom) / (1 - B.threat.heartFrom)) : 1;
  // 余韻（2026-11-30）：BGM を静かに・鼓動を止める。入った瞬間に、ふっと息をつく音と、やわらかい青い光
  {
    const calm = !titleActive && Boolean(combat.climax.isAfterglow?.()) && !combat.climax.isClimax();
    audio.setCalm(calm ? 1 : 0);
    if (calm && !afterglowCalmSeen) {
      afterglowCalmSeen = true;
      audio.playSE('afterglowCalm', { gain: 0.8 });
      battleFx.handle({ type: 'wash', color: '#9fc8ff', alpha: 0.16, mode: 'edge', life: 2.4, inSec: 0.8 });
    }
    if (!calm) afterglowCalmSeen = false;
  }
  heartbeat.update(dt, {
    mpRatio: Math.min(threatRatio, densityTierOf(combat.expDensity(), B) >= B.densityAura.dangerTier ? Math.min(heroMpRatio(), 0.2) : heroMpRatio()),   // 濃い（ヤバい）ときも、心音が鳴る・危険度（2026-11-29）
    climax: combat.climax.isClimax(),
    enabled: save.settings.lowMpHeartbeat !== false && combat.hs.hp > 0 && !combat.defeated && !(combat.climax.isAfterglow?.() && !combat.climax.isClimax())   // 余韻：鼓動を止める（静けさ）
  });
  boundCharm.update(dt);
  levelHud.update(dt, combat.hs);
  effects.updateDensityMood(dt);
  crest.update(dt);
  recapView.update(clock.realDtSec);
  soloView.update(dt);
  heartFx.update(dt);
  kissMarks.update(dt);
  bodyMarks.update(dt);
  { const hs = save.currentRun?.hero; const live = !titleActive && !exploration.base && Boolean(hs);
    sensual.update(clock.realDtSec, { mpRatio: hs ? hs.mp / Math.max(1, hs.maxMp) : 1, sweat: live, charmed: live && (combat.conditions.has('charmed') || combat.conditions.has('gazeLocked')) }); }
  boundCharm.spillMode = Boolean(combat.bound?.spill);   // こぼれ拘束：絵を真ん中に大きく（2026-11-29）。2026-12-02：果てても、真ん中のまま（横へ飛ばない）
  floatLog.update(dt);
  effects.updateBlackout(dt);
  render();
  perf.work[perf.n % 600] = performance.now() - perfT0;
  perf.n += 1;
}
requestAnimationFrame(loop);

// 開発中は、コンソールから触れるようにする
if (import.meta.env?.DEV) {
  window.__game = { academyFx, world, B, save, charmStrike, skillHud, dungeonView, spriteClear, perf, textStamp: { stats: textStampStats, enable: setTextStampEnabled, debug: textStampDebug }, glSceneDebug, worldCover: worldCoverDebug, renderOnce: () => render(), clock, audio, bgm, offscreenCues, toScreen: (x, y) => battleFx.toScreen(x, y), tileAtPointer: (x, y, o) => effects.tileAtPointer(x, y, o), eventState, timeMode, floatLog, exploration, combat, charmTouch, boundCharm, openShop: () => exploration.emit('merchant'), openMenu, startRecollection, startFxLab, fxLabPanel, endRecollection, openCharmEditor, debug: debugAction, DEBUG_ACTIONS, showBaseCamp, enterStage, castNextSkill: debugKeys.debugCastNextSkill, openStatueCodex, inspectEnemy: (u) => inspectEnemy(u), recapView, openHeroWeb, aim, soloView, densityFeed, densityGauge, crest, statSqueeze, heroWebHud, kneadFx, kickFx, otamaFx, sealTagFx, ringStrokeFx, syringeFx, tipScratchFx, sensual, pairViewHits: () => pairView.hits.map((h) => ({ x: h.x, y: h.y, r: h.r })) };
  window.__npcHits = () => npcView.hits.map((h) => ({ x: h.x, y: h.y, r: h.r }));
  window.__statusHits = () => { const k = statusHud.k || 1; const ax = B.render.logicalWidth - 16; const ay = B.render.logicalHeight - 16; return statusHud.hits.map((h) => ({ id: h.entry.id, x: ax + (h.x + h.w / 2 - ax) * k, y: ay + (h.y + h.h / 2 - ay) * k })); };
}
