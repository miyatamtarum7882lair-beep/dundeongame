// File: src/main.js
import { tamerObeyChoose } from './battle/girls/stage4/domainGirls.js';
import { B } from './data/balance.js';
import { viewZoom } from './ui/viewZoom.js';
import { stageRoster } from './data/stages.js';
import { openCasino } from './ui/casinoView.js';
import { meltSway } from './battle/girls/stage3/meltBunny.js';
import { flashbackSeFor } from './data/flashbackData.js';
import { ENEMIES, ENEMIES_BY_ID, ATTRS } from './data/enemies.js';
import { getCharmPointsForAttr, getCharmPoints, setCharmPoints, resetCharmPoint } from './data/charmPoint.js';
import { DEFEAT_SKILLS } from './data/defeatSkills.js';
import { SKILL_DEFS as SKILL_DEFS_DEBUG } from './data/skills.js';
import { expNeeded, expScale } from './battle/damage.js';
import { loadSave, saveNow, scheduleSave, flushSave, saveCharmPointsNow, freshDreamHero } from './core/storage.js';
import { openPickupView } from './ui/pickupView.js';
import { snapshot, withChange, compareBox, gearResist, statusTable } from './ui/heroStatus.js';
import { openStatusView } from './ui/statusView.js';
import { openGuideCatView } from './ui/guideCatView.js';
import { openCompanionTalk, openStageConfirm } from './ui/companionView.js';
import { COMPANIONS, COMPANION_IDS } from './data/companions.js';
import { WEAPON_ITEMS, ARMORS, makeWeaponItem, makeArmor } from './data/equipment.js';
import { createHudSlots } from './ui/hudSlots.js';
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
import { RELICS } from './data/relics.js';
import { createLayers, fitLayers, beginFrame, clientToLogical } from './core/renderScale.js';
import { GameClock } from './core/timer.js';
import { Input } from './core/input.js';
import { MouseHud } from './ui/mouseHud.js';
import { HeartCursor } from './ui/heartCursor.js';
import { CharmTouchView } from './ui/charmTouchView.js';
import { CharmBurnView } from './ui/charmBurnView.js';
import { CharmStrikeView } from './ui/charmStrikeView.js';
import { EncoreShowView } from './ui/encoreShowView.js';
import { openEnemyInspect } from './ui/enemyInspect.js';
import { getSoftness, softHearts, softnessTier } from './battle/softness.js';
import { openDreamView } from './ui/dreamView.js';
import { openStageClearView } from './ui/stageClearView.js';
import { themeOf } from './data/enemyThemes.js';
import { applyDream } from './battle/dream.js';
import { isKissBind } from './data/kissSounds.js';
import { bindSideOf } from './ui/boundCharmMath.js';
import { EventState } from './core/eventState.js';
import { TimeMode } from './core/timeMode.js';
import { AudioEngine } from './core/audio.js';
import { BgmPlayer } from './core/bgm.js';
import { runDebugAction, DEBUG_ACTIONS } from './core/debugTools.js';
import { clamp } from './core/util.js';
import { spatialFromOffset, spatialFor } from './core/spatialPan.js';
import { FloatLog } from './ui/floatLog.js';
import { DebugHud } from './ui/debugHud.js';
import { openTitleDebugPanel } from './ui/titleDebugPanel.js';
import { openGirlCodex, hasCharmSetup } from './ui/girlCodexView.js';
import { Exploration } from './dungeon/exploration.js';
import { DungeonView } from './ui/dungeonView.js';
import { drawMinimap } from './ui/minimap.js';
import { WEAPON_BUTTON, drawExploreHud } from './ui/exploreHud.js';
import { getPortrait, initPortraitLoader, preloadPortrait, importPortrait, charmVariantId, removePortrait } from './ui/portraitLoader.js';
import { BoundCharmView } from './ui/boundCharmView.js';
import { openCharmPointEditor } from './ui/charmPointEditor.js';
import { getGirlLook, setGirlLook, hasLooks, hairStylesFor } from './data/girlLooks.js';
import { HAIR_COLOR_PRESETS } from './ui/hairTint.js';
import { HeartFx, loadHeartOverrides } from './ui/heartFx.js';
import { KissMarkLayer, loadKissmarkOverrides } from './ui/kissmark.js';
import { BodyMarkLayer } from './ui/bodyMarks.js';
import { BattleFx } from './ui/battleFx.js';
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
import { DensityGauge } from './ui/densityGauge.js';
import { STAGES, stageOf, STAGES_BY_ID, stageUnlocked } from './data/stages.js';
import { drawDebuffPanel, markDebuffDeepen, markDebuffFire, debuffPanelWidth, collectDebuffs } from './ui/debuffPanel.js';
import { buildStatusEntries, drawStatusPanel, drawStatusTooltip } from './ui/statusPanel.js';
import { SkillHud } from './ui/skillHud.js';
import { EnemyChoiceView } from './ui/enemyChoiceView.js';
import { LevelHud } from './ui/levelHud.js';
import { drawDensityDanger, densityTierOf } from './ui/densityAura.js';
import { hudScaleOf, withHudScale, fitPanel, uiScaleOf } from './ui/uiKit.js';
import { openWeaponRackView } from './ui/weaponRackView.js';
import { openHeroTrainView } from './ui/heroTrainView.js';
import { createOffscreenCues } from './ui/offscreenCues.js';
import { BASE_PROPS, EXTRA_PROPS } from './dungeon/baseMap.js';
import { drawIntentBadges } from './ui/intentBadges.js';
import { drawGimmicks } from './ui/gimmickView.js';
import { drawSignature } from './ui/signatureView.js';
import { SE_LAYERS, SE_LAYER_NEAR } from './data/seLayers.js';
import { CorruptionCrest } from './ui/corruptionCrest.js';
import { DefeatRecapView } from './ui/defeatRecapView.js';
import { openWebMap } from './ui/webMapView.js';
import { openWebAltar } from './ui/webAltarView.js';
import { openHeroWeb } from './ui/heroWebView.js';
import { refillItems, refillTargets } from './battle/refill.js';
import { CORRUPTION, resetFall } from './data/corruption.js';
import { wipePermanentDebuffs } from './data/saveSchema.js';
import { openGameMenu } from './ui/gameMenu.js';
import { openShop } from './ui/shopView.js';
import { PairBondView } from './ui/pairBondView.js';
import { rubAttrsOf, membersOf } from './battle/pairBond.js';
import { CONDITIONS } from './data/conditioning.js';
import { hasBlessing } from './data/fallBlessings.js';
import { ITEMS, ITEM_IDS, BASE_UPGRADES } from './data/shopCatalog.js';
import { heroStartLevel } from './battle/heroBonus.js';
import { lickDeep, isStereo } from './battle/girls/stage4/earLick.js';   // 遠隔耳舐めの継続の段（音）
import {
  getMarkScore, markTier, MARK_TIER_NAMES
} from './battle/learning.js';

// ---- 初期化 ----
const save = loadSave();
// 子ごとの見た目（髪型・髪の色）：ドット絵は、セーブに選んである見た目で描く
setLookProvider((id) => getGirlLook(save.persistent, id));
const clock = new GameClock();
const audio = new AudioEngine(B);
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
dungeonView.kegareOf = (id) => save.persistent.companions?.[id]?.kegare ?? 0;   // 仲間の穢れ（名札。2026-12-03）
// 全キャラのドット絵を読み込む（読んでいないキャラは色の四角で仮表示される）
dungeonView.preload(['hero', 'priest', 'mage', 'gyousyoumaid', ...ENEMIES.map((enemy) => enemy.id), ...ADVENTURERS.map((a) => a.id)]);

// ---- 演出 ----
initPortraitLoader(B);
const heartFx = new HeartFx(B, () => save.settings);
const kissMarks = new KissMarkLayer(B, () => save.settings);
const bodyMarks = new BodyMarkLayer(B, () => save.settings);   // 体の痕（2026-12-02。ui/bodyMarks.js）
kissMarks.setArea('screen', { x: 0, y: 0, w: B.render.logicalWidth, h: B.render.logicalHeight });
loadHeartOverrides();
loadKissmarkOverrides();
const battleFx = new BattleFx(B, {
  hearts: heartFx,
  kissMarks,
  getCam: () => exploration.camera,
  getSettings: () => save.settings
});

const layers = createLayers(document.getElementById('game'), B);
viewZoom.ky = B.render.tilt ?? 1;   // 半 3D の傾き（2026-12-02）
viewZoom.py = B.render.logicalHeight / 2;
const refit = () => {
  fitLayers(layers, B, save.settings.integerScaleOnly);
  mouseHud?.fit();
};
// マウスだけで遊ぶための、画面上の操作ボタン
let mouseHud = null;
refit();
window.addEventListener('resize', refit);
mouseHud = new MouseHud({
  container: layers.container,
  B,
  actions: {
    menu: () => { if (!atBase()) openStatus(); },
    wait: () => pushExploreAction({ action: 'wait', source: 'pointer' }),
    guard: () => pushExploreAction({ action: 'guard', source: 'pointer' }),
    weapon: () => pushExploreAction({ action: 'weaponSwitch', source: 'pointer' }),
    interact: () => pushExploreAction({ action: 'interact', source: 'pointer' }),
    log: () => floatLog.toggleHistory(),
    map: () => {
      save.settings.showMinimap = !save.settings.showMinimap;
      scheduleSave(save);
    },
    pause: () => clock.togglePause('esc'),
    retreat: () => {
      if (atBase()) return;
      const why = exploration.canRetreat();
      if (why) { floatLog.push({ text: why, color: 'red', mark: '◇' }); return; }
      if (clock.time - retreatArmedAt > 3) {
        retreatArmedAt = clock.time;
        floatLog.push({ text: '拠点へ戻る？ もう一度押すと戻ります（この階の進み具合は失われます）', color: 'gold', mark: '◇', importance: 'major' });
        return;
      }
      retreatArmedAt = -Infinity;
      retreatToBase();
    },
    giveUp: () => {
      if (atBase()) return;
      const why = combat.giveUpBlocked();
      if (why) { floatLog.push({ text: `あきらめられない（${why}）`, color: 'red', mark: '◇' }); return; }
      if (clock.time - giveUpArmedAt > 3) {
        giveUpArmedAt = clock.time;
        floatLog.push({ text: 'あきらめる？ もう一度押すと、HP 1 になって身を任せます（敗北します）', color: 'gold', mark: '◇', importance: 'major' });
        return;
      }
      giveUpArmedAt = -Infinity;
      if (clock.paused) clock.togglePause('esc');
      if (!combat.giveUp()) floatLog.push({ text: 'あきらめられなかった……', color: 'red', mark: '◇' });
    }
  }
});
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
  if (bound && !clock.paused && (bound.selfLocked || (bound.pressing && (input.pointer.rightDown || input.heldCodes.has('KeyF'))))) {
    const fill = bound.selfLocked ? 1 : Math.min(1, (bound.holdSec ?? 0) / B.selfPress.lockSec);
    heartCursor.update(clock.realDtSec, { big: true, fill });
  } else {
    heartCursor.update(clock.realDtSec, { big: Boolean(charmTouch.hover || boundCharm.hover?.touchable || (!combat.bound && (pairView.hitAt(input.pointer.x, input.pointer.y) || npcView.hitAt(input.pointer.x, input.pointer.y)))) });
  }
}

// ---- 拘束中のキス：左右から、耳元のキスの音を流し続ける（13 分の録音を、ランダムな位置から）----
function updateKissBindStreams() {
  let right = 0;
  let left = 0;
  let center = 0;
  const bound = combat.bound;
  if (bound && !clock.paused && !combat.defeated) {
    const hero = exploration.hero;
    for (const b of bound.binders) {
      if (!isKissBind(b.skillId)) continue;
      const side = bindSideOf(b.unit.tx - hero.tx, b.unit.ty - hero.ty, hero.dir);
      if (side === 'right') right = 1;
      else if (side === 'left') left = 1;
      else center = 1;   // 正面・背後は、くちゅくちゅ（ループ）
    }
  }
  // ネコメイドの遠隔耳舐め魔法（2026-12-02。girls/stage4/earLick.js）：なめられている耳から、口の拘束と同じ録音
  //   2026-12-03：双子は 2 人で片耳ずつ（combat.bmLick2）。両耳そろうと、真ん中の「くちゅくちゅ」も少し重なる
  if (!clock.paused && !combat.defeated && (combat.bmLick?.phase === 'lick' || combat.bmLick2?.phase === 'lick')) {
    for (const L of [combat.bmLick, combat.bmLick2]) {
      if (L?.phase !== 'lick') continue;
      if (L.both || L.side === 'R') right = 1;
      if (L.both || L.side === 'L') left = 1;
    }
    if (isStereo(combat)) center = Math.max(center, 0.35);
    const d = lickDeep(combat);   // 2026-12-03：継続の段 3 から、真ん中の「くちゅくちゅ」も重なる（段ほど大きく）
    if (d >= 3) center = Math.max(center, 0.3 * (d - 2));
  }
  const level = B.audio.kissBindGain;
  audio.setStream('kissBindRight', 'assets/stream/kissBindRight.mp3', right * level);
  audio.setStream('kissBindLeft', 'assets/stream/kissBindLeft.mp3', left * level);
  audio.setStream('kissBindCenter', 'assets/stream/kissBindCenter.mp3', center * level);
}

// 敵を調べる（右クリック・V キー）。開いている間はゲームの時間を止める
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

eventState.on('watchdog', (owner) => {
  floatLog.push({ text: `イベントのロックを強制解除しました（${owner}）`, color: 'red', mark: '■', importance: 'major' });
});

const combat = exploration.combat;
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
  const g = P.fromScreen(q.x, q.y - up * q.s);
  return g ? { x: wx + g.x - raw.x, y: wy + g.y - raw.y } : null;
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
// 永続デバフが効いた瞬間（吸われた瞬間など）：欄のアイコンが光る
combat.on('debuffFire', ({ id }) => markDebuffFire(id, clock.time));
// 特別な階に入った：名前と説明を、帯で
combat.on('floorTheme', ({ name, desc, color }) => {   // ログは combat の log（floorTheme）が出す
  skillHud.show({ key: 'floorTheme', title: `特別な階：${name}`, sub: desc, color, holdSec: 4.2 });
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
const charmCfg = {
  ...B.charm,
  get centerTransparency() {
    return save.settings.charmCenterTransparency ?? B.charm.centerTransparency;
  },
  get innerRatio() {
    return save.settings.charmInnerRatio ?? B.charm.innerRatio;
  },
  // 拘束中のチャームポイントの表示の大きさ
  get sizeMul() {
    return save.settings.charmSizeMul ?? B.charm.sizeMul ?? 1;
  },
  get sizePx() {
    return B.charm.sizePx * this.sizeMul;
  }
};
// チャームポイントごとの別の画像（2026-12-01）：attr を渡すと、その部位の画像があればそれ、無ければ一枚絵
const variantMissing = new Set();   // 調べて無かった別の画像（何度も探しに行かない。登録したら消す）
async function loadCharmVariant(speciesId, attr) {
  if (!attr || attr === 'all') return null;
  const vid = charmVariantId(speciesId, attr);
  if (variantMissing.has(vid)) return null;
  await preloadPortrait(vid);
  const img = getPortrait(vid);
  if (!img) variantMissing.add(vid);
  return img;
}
/** その部位の別の画像が、もう読み込まれているか（一枚絵の上に、ほかの部位の的を描くかどうか） */
function hasCharmVariant(speciesId, attr) {
  return Boolean(attr && getPortrait(charmVariantId(speciesId, attr)));
}
async function loadEnemyPortrait(speciesId, attr = null) {
  const v = await loadCharmVariant(speciesId, attr);
  if (v) return v;
  await preloadPortrait(speciesId);
  return getPortrait(speciesId);
}
const enemyChoiceView = new EnemyChoiceView({
  cfg: B.temptation,
  fontFamily: B.ui.fontFamily,
  loadPortrait: loadEnemyPortrait,
  onChoose: (answer) => combat.resolveChoice(answer),
  onWarning: () => audio.playSE('choiceWarning'),
  onBeat: (strength) => audio.playSE('lowMpHeartbeat', { gain: 0.45 + 0.4 * strength }),
  isReduced: () => save.settings.flashback === 'reduced'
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
  fontFamily: B.ui.fontFamily
});
function shownNpcBinds() {
  if (titleActive) return [];
  return combat.adventurers().filter((a) => a.adv.binders.length && !(a.adv.down > 0) && exploration.map.isVisible(a.tx, a.ty));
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
  loadPortrait: loadEnemyPortrait,
  // ゲームオーバーの選択肢（雪辱ポイントと、女の子たちのウェブの進みの引きかえ）
  onChoice: (kind) => {
    combat.chooseDefeat(kind);
    scheduleSave(save);
  },
  onClose: () => {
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
function drawSurroundVignette(g, k) {
  const W = B.render.logicalWidth;
  const H = B.render.logicalHeight;
  const t = clock.time;
  const r0 = H * (0.42 - 0.1 * k);
  const grad = g.createRadialGradient(W / 2, H / 2, r0, W / 2, H / 2, H * 0.8);
  grad.addColorStop(0, 'rgba(30, 0, 22, 0)');
  grad.addColorStop(0.55, `rgba(60, 0, 40, ${(0.45 * k).toFixed(3)})`);
  grad.addColorStop(1, `rgba(20, 0, 16, ${(0.85 * k * (0.92 + 0.08 * Math.sin(t * 3))).toFixed(3)})`);
  g.save();
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  g.restore();
}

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

// ---- 重ねたキスの音（2026-11-28。素材は assets/se/kissLayer01〜13・lipSmack。出典は assets/CREDITS.md）----
//   ランダムに選んだキスの音 3 つを 0・145・310 ミリ秒で鳴らし、190 ミリ秒にリップスマックを重ねる。
//   連続キス（double）は、さらに 2 つ（420・610 ミリ秒）。再生速度は、毎回ゆらぐ（audio.playSE のピッチのゆらぎ）
const KISS_LAYER_IDS = Array.from({ length: 13 }, (_, i) => `kissLayer${String(i + 1).padStart(2, '0')}`);
function playKissLayer({ pan = 0, vertical = 0, behind = false, gain = 1, double = false, dry = false, clear = false, dist = null, near = 0 }) {
  const ids = [...KISS_LAYER_IDS].sort(() => Math.random() - 0.5);
  const at = [0, 0.145, 0.31, ...(double ? [0.42, 0.61] : [])];
  at.forEach((t, i) => later(t, () => audio.playSE(ids[i], { pan, vertical, behind, dry, clear, dist, near, gain: gain * (0.8 + Math.random() * 0.35) })));
  later(0.19, () => audio.playSE('lipSmack', { pan, vertical, behind, dry, clear, dist, near, gain: gain * 0.85 }));
}
// 吸った数字（drain：吸った子）：その子のチャームポイントの絵が出ていれば、ドット絵（主人公の頭の上）ではなく、絵の上に（2026-11-23）
//   絵は数字より少し遅れて出ることがあるので、数字が出る瞬間に場所を決める
combat.on('fx', (e) => {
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
combat.on('enemyChoiceStart', (info) => {
  audio.playSE('choiceAppear');
  enemyChoiceView.show(info);
});
combat.on('enemyChoiceEnd', () => enemyChoiceView.clear());
// 絵が無いモーションは、近い絵で代わりに見せる（冒険者の女の子は、捕まった姿・倒れた姿を、命乞いの姿で）
const ANIM_FALLBACK = { bound: ['beg', 'hit'], down: ['beg', 'hit'], trance: ['idle'] };
const LOOP_TAGS = new Set(['bound', 'bind_down', 'bind_side', 'down']);
combat.on('anim', ({ unit, tag, delay = 0 }) =>
  later(delay, () => {
    const view = dungeonView.viewFor(unit);
    if (tag === 'stop') {   // 続けていたモーション（拘束の姿など）をやめる
      view.action = null;
      return;
    }
    const tags = getSpriteSheet(unit.spriteId)?.meta.tags;
    const shown = tags && !tags[tag] ? (ANIM_FALLBACK[tag] ?? []).find((t) => tags[t]) ?? tag : tag;
    // 拘束の姿は続ける（代わりの絵でも）。倒れた姿を続けるのは、冒険者だけ（主人公の敗北の姿は、今までどおり）
    const loop = LOOP_TAGS.has(tag) && (tag !== 'down' || unit.kind === 'adventurer');
    view.play(shown, { once: !loop });
    if (loop && view.action) view.action.loop = true;
    view.bounce?.(/^(skill|charm|bind|beg)/.test(tag) ? 1 : /^(attack|hit|bound)/.test(tag) ? 0.7 : 0.4);   // 胸・お尻がはずむ（2026-11-30）
  })
);
//   ear（2026-11-29）：'L'・'R'。耳元で、その耳からだけ（真横に振り切り・響きなし・こもらせない）。左右から当たった遠距離攻撃 など
combat.on('se', ({ id, tx, ty, pan = null, ear = null, delay = 0, behind = false, gain = 1, ally = false, params = {}, exact = false, clear = false, layered = false }) =>
  later(delay, () => {
    const earAt = ear ? { pan: ear === 'R' ? 1 : -1, vertical: 0, behind: false, dry: true, clear: true, dist: 1, near: 1 } : null;   // 耳元（2026-12-02：立体定位の near）
    if (id === 'kissLayer') {   // 重ねたキスの音。pan があれば、その耳の側から（耳拘束）
      const at = earAt ?? (pan != null ? { pan, vertical: 0, behind: false } : spatialAudioOptions(tx, ty));
      playKissLayer({ ...at, gain, double: Boolean(params?.double) });
      return;
    }
    if (!layered) playSeLayers(id, earAt ? undefined : tx, earAt ? undefined : ty, gain, params);   // 演出の強化：大事な音に、音と揺れ・光を重ねる（data/seLayers.js）
    const position = earAt ?? (pan != null ? { pan, vertical: 0, behind: false } : spatialAudioOptions(tx, ty));   // pan：その耳の側から（遠距離攻撃の残響 など）
    audio.playSE(id, {
      ...position,
      gain,
      ally,
      params,
      exact,
      clear: clear || Boolean(earAt),
      behind: behind || position.behind
    });
  })
);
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
  charmCfg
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
combat.on('expDensity', (ev) => densityGauge.onChange(ev));
// 焦らし：経験値の凝縮ゲージ（拘束中の画面下）
let edgeGauge = null;
combat.on('edgeState', (st) => { edgeGauge = { ...st, at: clock.time }; });
function drawEdgeGauge(g) {
  if (!edgeGauge || !combat.bound) return;
  const age = clock.time - edgeGauge.at;
  if (age > (edgeGauge.phase === 'cue' ? 1.6 : 0.5)) return;
  const { logicalWidth: W, logicalHeight: H } = B.render;
  const w = 340;
  const h = 30;
  const x = W / 2 - w / 2;
  const y = H - 146;
  const k = Math.min(1, edgeGauge.condense / B.scent.condenseMax);
  const cue = edgeGauge.phase === 'cue';
  g.save();
  g.globalAlpha = cue ? Math.max(0, 1 - age / 1.6) : 1;
  g.fillStyle = 'rgba(24, 6, 22, 0.85)';
  g.strokeStyle = cue ? '#ff2d86' : '#ffd36b';
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(x, y, w, h, 15);
  g.fill();
  g.stroke();
  const grad = g.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#ffd36b');
  grad.addColorStop(1, '#ff2d86');
  g.fillStyle = grad;
  g.globalAlpha *= 0.55 + 0.15 * Math.sin(clock.time * 6);
  g.beginPath();
  g.roundRect(x + 3, y + 3, (w - 6) * k, h - 6, 12);
  g.fill();
  g.globalAlpha = cue ? Math.max(0, 1 - age / 1.6) : 1;
  g.font = `bold 15px ${B.ui.fontFamily}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(0,0,0,0.85)';
  const text = cue ? `せーの♡　凝縮 ×${(1 + edgeGauge.condense).toFixed(1)} を一気に` : `焦らし中♡${edgeGauge.taste ? `（${edgeGauge.taste}）` : ''}　経験値凝縮 ×${(1 + edgeGauge.condense).toFixed(1)}`;
  g.strokeText(text, W / 2, y + h / 2 + 1);
  g.fillStyle = '#fff3fa';
  g.fillText(text, W / 2, y + h / 2 + 1);
  g.restore();
}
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
// ---- キス攻撃の録音（キス・バキューム）。技が終わったらフェードで止める ----
const kissHandles = new Map();
combat.on('kissSound', ({ phase, perf, kind, unit }) => {
  if (phase === 'start') {
    const pos = spatialAudioOptions(unit.tx, unit.ty);
    const handle = kind === 'vacuum'
      ? audio.playHandle('vacuumSample', { pan: pos.pan, near: pos.near ?? 0, vertical: pos.vertical ?? 0, dist: pos.dist ?? null, gain: 1, offset: 'random', loop: true, fadeIn: 0.25 })
      : audio.playHandle('kissSample', { pan: pos.pan, near: pos.near ?? 0, vertical: pos.vertical ?? 0, dist: pos.dist ?? null, gain: 1, offset: 0 });
    if (handle) kissHandles.set(perf, { handle, kind });
    return;
  }
  const cur = kissHandles.get(perf);
  if (!cur) return;
  kissHandles.delete(perf);
  cur.handle.fade(cur.kind === 'vacuum' ? B.audio.vacuumFadeSec : 0.8);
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
const earVacuumHandles = new Map();
combat.on('earLockSound', ({ phase, id, side, pan = null }) => {
  if (phase === 'start') {
    const h = audio.playHandle('vacuumSample', { pan: pan ?? (side === 'R' ? 1 : -1), near: 1, dist: 1, gain: 1, offset: 'random', loop: true, fadeIn: 0.25 });   // 耳に吸い付いている：耳元（2026-12-02）
    if (h) earVacuumHandles.set(id, h);
    return;
  }
  const h = earVacuumHandles.get(id);
  if (phase === 'pan') { h?.setPan?.(pan ?? 0); return; }   // 向きを変えた：録音の左右も動く
  if (h) { earVacuumHandles.delete(id); h.fade(B.audio.vacuumFadeSec); }
});
combat.on('drainPulse', ({ strength = 1, delay = 0 }) =>
  later(delay, () => drainFx.pulse(strength))
);
// 演出の強化：大事な音に、別の音を重ね、画面を揺らし・光らせる（data/seLayers.js）
function playSeLayers(id, tx, ty, gain, params) {
  const L = SE_LAYERS[id];
  if (!L) return;
  for (const [lid, lg, ld] of L.layers ?? []) combat.emit('se', { id: lid, tx, ty, gain: gain * lg, delay: ld, params, layered: true });
  const hero = exploration.hero;
  const near = tx == null || !hero || Math.max(Math.abs(tx - hero.tx), Math.abs(ty - hero.ty)) <= SE_LAYER_NEAR;
  if (!near) return;
  // チャームポイントで直接責められているあいだは、衝撃を小さく（2026-11-28。ハートとやわらかさで見せる）
  const softK = charmStrike.active ? 0.3 : 1;
  if (L.shake) battleFx.handle({ type: 'shake', power: L.shake * Math.min(1.5, gain) * softK });
  if (L.flash) battleFx.handle({ type: 'flash', color: L.flash[0], alpha: L.flash[1] * softK, life: 0.3 });
}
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
combat.on('heroExpDrained', (info) => {
  levelHud.onDrain(info, combat.hs);
  if (info.quiet && !info.levelsLost) return;   // 見とれている間は、音を立てずに、じーっと減っていく
  // 経験値を吸われるたびに「ぐにっ、ぐにっ」
  if (performance.now() / 1000 - lastSquishSe >= B.audio.squishIntervalSec) {
    lastSquishSe = performance.now() / 1000;
    audio.playSE('expSquish', { gain: 0.8 + 0.2 * Math.min(1, info.amount / Math.max(1, B.battle.expDrainBase * 0.2 * combat.stackedFallMul())), params: { ...(info.soft != null ? { soft: info.soft } : {}), attr: info.sound ?? info.attr } });   // 部位ごとに（その子だけの音があれば、それで）、吸われる音が違う
  }
  if (info.levelsLost > 0) {
    audio.playSE('levelDown');
  } else if (clock.time - lastExpDrainSe >= B.levelHud.drainSeIntervalSec) {
    lastExpDrainSe = clock.time;
    audio.playSE('expDrained', { params: { attr: info.attr } });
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
  later(sec, () => audio.setMuffle(bindFormation?.muffle ?? 0));
});
combat.on('learning', (events) => announceLearning(events));
// 台詞の順番を作るための、少し遅れた処理
combat.on('later', ({ sec, fn }) => later(sec, fn));
combat.on('defeatRecap', (info) => {
  // 敗北のあとは、回想 → 夢 → 拠点（模擬戦の敗北は除く）
  if (!exploration.arena && combat.defeated) pendingAfterDefeat = { raceId: combat.defeated.raceId };
  if (!exploration.arena && combat.defeated) pendingConsole = true;   // 拠点で、仲間が心配して慰めてくれる（2026-12-03）
  clock.pause('recap');
  endDefeatSkip();   // 回想が出たら、早回しと消音をやめる
  recapView.show(info);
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

exploration.on('floorStart', ({ floor, total }) => {
  kissMarks.clearNow();
  bodyMarks.clearNow();
  floatLog.push({ text: `${floor}階（全${total}階）`, color: 'white', mark: '◇' });
  bgm.setBoss(Boolean(exploration.map?.boss));   // ボスの階：ボスの曲（草原：姫の舞踏会のワルツ）
  if (exploration.merchant) floatLog.pushKind('merchantHere', {});
  scheduleSave(save);
});
exploration.on('stairs', ({ isExit }) => {
  floatLog.push({
    text: isExit ? '出口がある。Eで外へ出る' : '階段がある。Eで降りる',
    color: 'cyan', mark: '◇', key: 'stairs'
  });
});
exploration.on('encounter', (unit) => {
  floatLog.pushKind('enemySpotted', { name: unit.name, level: unit.level });
  combat.encounterTaunt(unit);
  combat.treeEncounter(unit);   // 完全体の子：登場の演出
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
    audio.playSE('footstep', { params: { alt: stepAlt } });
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
    audio.playSE('heelStep', { ...spatialAudioOptions(unit.tx, unit.ty), gain: C.stepGain * (0.35 + 0.65 * (1 - d0 / (C.stepRange + 1))), params: { alt: unit.tx % 2 === 0 } });
    return;
  }
  if (clock.time - lastEnemyStep < B.footsteps.enemyIntervalSec) return;
  const hero = exploration.hero;
  if (Math.max(Math.abs(unit.tx - hero.tx), Math.abs(unit.ty - hero.ty)) > B.footsteps.enemyRange) return;
  lastEnemyStep = clock.time;
  audio.playSE('heelStep', { ...spatialAudioOptions(unit.tx, unit.ty), params: { alt: unit.tx % 2 === 0 } });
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
  audio.playSE('skillEvolve');
  pickupView = openPickupView({
    B, info: pickupInfo(pk, save, B), rare: pk.kind === 'weapon' || pk.kind === 'weaponItem', compare: pickupCompare(pk),
    onChoose: (choice) => {
      pickupView = null;
      clock.resume('pickup');
      const res = exploration.resolvePickup(pk, choice);
      // 呪われていたときは、ログ（relicCursed）と演出が出る
      if (res.message && !res.cursed) floatLog.push({ text: res.message, color: 'gold', mark: '◆', importance: 'major' });
      if (res.ok && !res.cursed) audio.playSE('buffGain');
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
  floatLog.push({ text: `余ったお金 ${gold}G を、雪辱ポイント ${rp} に換えた`, color: 'cyan', mark: '▲', importance: 'major' });
});
exploration.on('relicCashOut', ({ count, rp, rare }) => {
  floatLog.push({ text: rare ? `レアスキル「${rare}」を、雪辱ポイント ${rp} に換えた` : `持っていたレリック ${count} つを、雪辱ポイント ${rp} に換えた`, color: 'cyan', mark: '✦', importance: 'major' });
});
// 敗北：夢魔の夢に囚われる
exploration.on('dreamCaptured', ({ stageId } = {}) => {
  const text = stageId === STAGES.at(-1).id   // いちばん奥のステージ（2026-12-01：大娼館）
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
  bgm.play('explore');
  showBaseCamp();
});
let giveUpArmedAt = -Infinity;   // ツールバーの「あきらめる」：2回押しで確定
let retreatArmedAt = -Infinity;   // ツールバーの「拠点へ戻る」：2回押しで確定
exploration.on('stageClear', ({ stageId, count }) => {
  // はじめてクリアした：次のステージに入れるようになる
  const next = STAGES.find((st) => st.unlockAfter === stageId && !st.planned);
  if (count === 1 && next) floatLog.push({ text: `ステージ${next.no}「${next.name}」に入れるようになった！`, color: 'gold', mark: '★', importance: 'major' });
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
    name: st.name, no: st.no, rows, unlock: next ? `ステージ${next.no}「${next.name}」` : null,
    fontFamily: B.ui.fontFamily, autoSec: 14,
    playSe: (id) => audio.playSE(id),
    onDone: () => {
      clock.resume('stageClear');
      info.finish?.();
      bgm.play('explore');
      showBaseCamp();
    }
  });
});
exploration.startBase();   // タイトルの裏も、拠点マップ（ダンジョンの階のログを出さない）
showTitleScreen();

function openCharmEditor(initialId = null, onClose = null) {
  return openCharmPointEditor({
    initialId,
    onClose,
    // 立ち姿から開いたときは、その子だけ
    enemies: initialId ? ENEMIES.filter((e) => e.id === initialId) : ENEMIES,
    attrLabels: {
      ...Object.fromEntries(Object.entries(ATTRS).map(([key, def]) => [key, def.label])),
    },
    attrColors: Object.fromEntries(Object.entries(ATTRS).map(([key, def]) => [key, def.color])),
    cfg: charmCfg,
    loadPortrait: loadEnemyPortrait,
    importPortrait: async (id, file) => {
      const result = await importPortrait(id, file);
      if (!result.ok) throw new Error(result.message);
      variantMissing.delete(id);
      return getPortrait(id);
    },
    // チャームポイントごとの別の画像（2026-12-01）
    variantId: charmVariantId,
    loadVariant: (id, attr) => loadCharmVariant(id, attr),
    removeVariant: async (id, attr) => { await removePortrait(charmVariantId(id, attr)); variantMissing.add(charmVariantId(id, attr)); },
    getPoints: (id) => getCharmPoints(save.persistent, id, B.charm),
    setPoints: (id, points) => {
      const stored = setCharmPoints(save.persistent, id, points, B.charm);
      saveCharmPointsNow(save.persistent.charmPoints);
      flushSave(save);
      return stored;
    },
    resetPoint: (id) => {
      resetCharmPoint(save.persistent, id);
      saveCharmPointsNow(save.persistent.charmPoints);
      flushSave(save);
      return getCharmPoints(save.persistent, id, B.charm);
    },
    onTransparencyChange: (value) => {
      save.settings.charmCenterTransparency = Math.min(0.9, Math.max(0, value));
      scheduleSave(save);
    },
    onInnerChange: (value) => {
      save.settings.charmInnerRatio = Math.min(0.9, Math.max(0.3, value));
      scheduleSave(save);
    },
    onSizeChange: (value) => {
      save.settings.charmSizeMul = Math.min(1.8, Math.max(0.7, value));
      scheduleSave(save);
    },
    onTransparencyCommit: () => flushSave(save),
    // 見た目（髪型・髪の色）。選べない子は looks が null
    looks: {
      has: (id) => hasLooks(id),
      styles: (id) => hairStylesFor(id),
      colors: HAIR_COLOR_PRESETS,
      get: (id) => getGirlLook(save.persistent, id),
      set: (id, patch) => {
        const v = setGirlLook(save.persistent, id, patch);
        scheduleSave(save);
        return v;
      }
    }
  });
}

// ---- タイトル画面と拠点画面 ----
// タイトル：ゲームを始める・設定。ゲームを始める → 拠点。
// 拠点：装備・アイテム・ステータス・図鑑・強化・チャームポイント設定・デバッグ・設定、そして「ダンジョンに入る」。
// ゲームオーバー・ダンジョンクリアのあとも、拠点に戻る。
function openScreen({ title, subtitle, buttons, info = null, wide = false }) {
  closeTitle();
  titleActive = true;
  clock.pause('title');
  const root = document.createElement('main');
  Object.assign(root.style, {
    position: 'fixed', inset: '0', zIndex: '900', display: 'grid', placeItems: 'center',
    background: 'radial-gradient(ellipse at center, rgba(46, 25, 55, 0.94), rgba(6, 5, 12, 0.98))',
    color: '#fff', fontFamily: B.ui.fontFamily
  });
  const panel = document.createElement('section');
  Object.assign(panel.style, {
    padding: '36px 32px', boxSizing: 'border-box',
    textAlign: 'center', background: 'rgba(18, 13, 27, 0.88)', border: '1px solid #9d668d',
    borderRadius: '14px', boxShadow: '0 18px 60px rgba(0,0,0,.55)', overflowY: 'auto'
  });
  // 表示の大きさ（設定）に合わせる
  const sc = uiScaleOf(save);
  fitPanel(panel, { scale: sc, w: wide ? 720 : 520, h: 0, margin: 40 });
  panel.style.maxHeight = `calc((100vh - 40px) / ${sc})`;
  const heading = document.createElement('h1');
  heading.textContent = title;
  Object.assign(heading.style, { margin: '0 0 10px', fontSize: 'clamp(28px, 5vw, 42px)', letterSpacing: '.08em' });
  const sub = document.createElement('p');
  sub.textContent = subtitle;
  Object.assign(sub.style, { margin: '0 0 22px', color: '#d7bfd7' });
  panel.append(heading, sub);
  if (info) panel.append(info);
  const grid = document.createElement('div');
  Object.assign(grid.style, { display: 'grid', gridTemplateColumns: wide ? 'repeat(auto-fit, minmax(200px, 1fr))' : '1fr', gap: '10px', marginTop: '10px' });
  for (const [label, action, primary, full] of buttons) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    Object.assign(button.style, {
      padding: '14px 18px', cursor: 'pointer', color: '#fff', font: `600 16px ${B.ui.fontFamily}`, borderRadius: '8px',
      border: primary ? '1px solid #ff9dcc' : '1px solid #65546d',
      background: primary ? 'linear-gradient(135deg, #a83e78, #6c397f)' : '#292230',
      gridColumn: full ? '1 / -1' : 'auto'
    });
    button.addEventListener('click', () => action(root));
    grid.append(button);
  }
  panel.append(grid);
  root.append(panel);
  document.body.append(root);
  closeTitle = () => {
    if (!titleActive) return;
    titleActive = false;
    root.remove();
    clock.resume('title');
    closeTitle = () => {};
  };
  return root;
}

function showTitleScreen() {
  openScreen({
    title: 'ダンジョンゲーム',
    subtitle: '甘い誘惑の待つダンジョンへ',
    buttons: [
      ['冒険を始める', () => showBaseCamp(), true],
      ['設定', () => openMenu('settings')]
    ]
  });
}

// ---- 拠点マップ（夢の入り口）。主人公を歩かせて、置き物を調べる（dungeon/baseMap.js）----
//   上の扉 4 つ → ステージ。武器の棚・雪辱の祭壇・レベルもどし薬・姿見・本棚・回想の水晶・オルゴール・立て札・帰り道。
//   下の立ち姿（5 人ずつ） → その子だけのキャラ設定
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
  let t = 1.2;
  if (lost.length) {
    for (const u of here) { const line = combat.companionLine?.(u.speciesId, 'partnerLost'); if (line) { later(t, () => combat.speak(u, line)); t += 2.2; } }
  }
  if (pendingConsole) {
    for (const u of here) { const line = combat.companionLine?.(u.speciesId, 'console'); if (line) { later(t, () => combat.speak(u, line)); t += 2.4; } }
  }
  pendingConsole = false;
}
/** 話しかけた */
function openCompanionTalkAt(id) {
  audio.playSE('heartPop');
  const p = save.persistent;
  const levelInfo = () => {
    const n = p.heroPowerDrained ?? 0;
    const before = heroStartLevel(p, B);
    const after = n > 0 ? heroStartLevel({ ...p, baseUpgrades: { ...p.baseUpgrades, heroPower: Math.min(BASE_UPGRADES.heroPower.max, (p.baseUpgrades.heroPower ?? 0) + n) } }, B) : before;
    return { drained: n, before, after };
  };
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
    levelInfo: id === 'priest' ? levelInfo : null,
    levelBack: id === 'priest' ? () => { const info = levelInfo(); drinkLevelPotion(); return info; } : null,
    onChange: () => scheduleSave(save),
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

function showBaseCamp() {
  closeTitle();
  titleActive = false;
  bgm.setStage(null);   // 拠点は、いつもの曲
  if (timeMode.mode !== 'TURN') timeMode.leave();
  combat.climax.reset();
  kissMarks.clearNow();
  bodyMarks.clearNow();   // 画面に残ったキスマークは、拠点に戻ったら消す（2026-11-28）
  combat.baseReset?.();   // 冒険の中の状態（しくみの値・連続・弾・沼・耳拘束 など）も、すべて消す（2026-11-29）
  boundCharm.clear();
  audio.setMuffle(0);
  refreshBaseHero();
  resetFall(save.persistent);   // 拠点では、堕ち度は 0（雪辱ポイントは、敗北・クリアのときの段で計算済み）
  refreshCorruption();
  const settle = combat.companionsSettle?.() ?? { lost: [], went: [] };   // 同行した仲間：戻らなかった子は、もういない（2026-12-03）
  exploration.startBase();
  clearNormalDebuffs();
  scheduleSave(save);
  companionsWelcome(settle);
  floatLog.push({ text: '夢の入り口（拠点）：歩いて、置き物にぶつかる（E）と調べられる。上の扉からステージへ', color: 'gold', mark: '✦', importance: 'major' });
}

/** ステージに入る（拠点の扉から） */
function enterStage(stageId = 'dungeon') {
  save.currentRun.stageId = stageId;   // ステージ（data/stages.js）
  bgm.setStage(stageId);               // ステージごとの BGM
  // ダンジョンに入るたびに、敵は Lv1 から（吸った累計・負け癖・記憶などは残る）
  save.persistent.enemyLevels = { ...(save.persistent.dreamEnemyLevels ?? {}) };
  delete save.persistent.dreamEnemyLevels;
  save.currentRun.seed = (Math.random() * 0xffffffff) >>> 0;   // 入るたびに、違う形・違う敵
  save.currentRun.floor = 1;   // ダンジョンは毎回 1 階から
  // 夢魔の夢：入るたびに、勇者は同じレベル（勇者の力の解放で上がる）・選んだ武器で
  freshDreamHero(save);
  save.currentRun.gold = 0;   // 所持金は 0 から（床に落ちているのを拾う）
  combat.eco.applyBaseStats();   // 拠点で強化した最大MP・最大HP
  // ダンジョンに入るときは、HP と MP を全回復
  save.currentRun.hero.hp = save.currentRun.hero.maxHp;
  save.currentRun.hero.mp = save.currentRun.hero.maxMp;
  const h0 = save.currentRun.hero;
  // その冒険だけのもの（技能・スキルの枠とクールダウン・寄り道・誘いの記憶・装身具・追ってくる子）は、入るたびに最初から。スキルは入ったあとで、また 1 つ手に入る
  save.currentRun.kills = 0;
  save.currentRun.runSkills = {};
  save.currentRun.runSkillOffer = null;
  save.currentRun.runSkillOfferTitle = null;
  save.currentRun.skillSlots = [];
  save.currentRun.skillCd = {};
  save.currentRun.detour = null;
  save.currentRun.temptMemory = {};
  save.currentRun.relics = [];
  save.currentRun.pursuer = null;
  // 装備は床で拾う（デバッグの装備棚で選んでいれば、それを着けて始まる）
  save.persistent.equipment ??= {};
  save.persistent.equipment.armor = null;
  applyDebugLoadout();
  save.currentRun.hero.mp = save.currentRun.hero.maxMp;
  resetFall(save.persistent);   // 堕ち度は、ダンジョンに入るたびに 0（絶頂するたびに上がる）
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
    clock.resume(reason);
    refreshBaseHero();
    scheduleSave(save);
  });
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
    const editor = openTitleDebugPanel({ save, B, onClose: (ch) => { editor.remove(); done(); if (ch?.companions) rebuildBaseKeepHero(); } });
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

/** レベルもどし薬：敵に吸われた「勇者の力の解放」の段（開始レベル）を、吸われる前に戻す（無料・何度でも） */
function drinkLevelPotion() {
  const p = save.persistent;
  const n = p.heroPowerDrained ?? 0;
  const before = heroStartLevel(p, B);
  const hero = exploration.hero;
  const hb = combat.body(hero);
  if (n <= 0) {
    audio.playSE('tick');
    floatLog.push({ text: `レベルもどし薬：吸われた力は無い（開始レベルは Lv${before} のまま）`, color: 'white', mark: '◇' });
    return;
  }
  p.baseUpgrades.heroPower = Math.min(BASE_UPGRADES.heroPower.max, (p.baseUpgrades.heroPower ?? 0) + n);
  p.heroPowerDrained = 0;
  refreshBaseHero();
  const after = heroStartLevel(p, B);
  combat.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 110, color: '#ffd36b', width: 7, alpha: 0.95, life: 0.9 });
  combat.fx({ type: 'burst', x: hb.x, y: combat.head(hero).y, shapes: ['star', 'dot'], colors: ['#ffd36b', '#ffffff', '#fff0b2'], count: 28, speed: [80, 220], size: [4, 8], life: 1.0, gravity: -60, glow: true });
  combat.fx({ type: 'callout', x: hb.x, y: combat.head(hero).y - 80, text: `Lv${before} → Lv${after}`, color: '#ffe066', size: 34, life: 1.8, wobble: 0.06 });
  audio.playSE('learn');
  floatLog.push({ text: `レベルもどし薬を飲んだ。吸われていた力が戻った（開始レベル Lv${before} → Lv${after}）`, color: 'gold', mark: '▲', importance: 'major' });
  scheduleSave(save);
}

exploration.on('baseInteract', (u) => {
  if (!exploration.base || clock.paused) return;
  if (u.kind === 'statue') {
    audio.playSE('heartPop');
    // チャームポイントを設定した子は、図鑑ページ（そこから設定し直せる）。まだの子は、キャラ設定
    if (hasCharmSetup(save.persistent, u.speciesId)) openBaseOverlay('codex', (done) => openStatueCodex(u.speciesId, done));
    else openBaseOverlay('charm', (done) => openCharmEditor(u.speciesId, done));
    return;
  }
  if (u.kind === 'buddy') { openCompanionTalkAt(u.speciesId); return; }   // 僧侶ちゃん・魔法使いちゃん（2026-12-03）
  const p = u.prop;
  switch (p?.kind) {
    case 'door': {
      const s = STAGES_BY_ID[p.stageId];
      if (!s || s.planned) {
        floatLog.push({ text: 'この扉の先は、まだ準備中', color: 'white', mark: '◇' });
      } else if (!stageUnlocked(save.persistent, s.id)) {
        const need = s.unlockAfter ? STAGES_BY_ID[s.unlockAfter] : null;
        audio.playSE('tick');
        floatLog.push({ text: `扉は閉ざされている（ステージ${need?.no}「${need?.name}」をクリアすると開く）`, color: 'white', mark: '🔒' });
      } else {
        audio.playSE('holyChime');
        startStageWithConfirm(s);   // 仲間を連れていくか、確かめてから（2026-12-03）
      }
      break;
    }
    case 'weaponRack': openWeaponRack(); break;
    case 'trainPillar': audio.playSE('heartPop'); openBaseOverlay('train', (done) => openHeroTrainView({ B, save, onChange: () => { refreshBaseHero(); scheduleSave(save); }, onClose: done, playSE: (id) => audio.playSE(id) })); break;
    case 'upgradeAltar': openBaseOverlay('heroWeb', (done) => openHeroWeb({ save, B, onClose: done, onChange: () => scheduleSave(save), playSE: (id) => audio.playSE(id), onOldMenu: () => { done(); openMenu('base'); } })); break;
    case 'webAltar': openBaseOverlay('webAltar', (done) => openWebAltar({ save, B, onClose: done, onChange: () => scheduleSave(save), playSE: (id) => audio.playSE(id) })); break;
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
    case 'guideCat': openGuideCat(); break;
    case 'debugArmory': openDebugArmory(); break;
    case 'bookshelf': openMenu('codex'); break;
    case 'memoryCrystal': openMenu('recollection'); break;
    case 'musicBox': openMenu('settings'); break;
    case 'debugSign': openBaseDebug(); break;
    case 'debuffWipe': wipeDebuffsAtBase(); break;
    case 'exitPath': showTitleScreen(); break;
    default: break;
  }
});

// 拠点の名札：置き物の名前（いつも）・立ち姿の名前（近くにいるときだけ）・操作の案内
function drawBaseLabels(g) {
  if (!exploration.base || titleActive) return;
  const hero = exploration.hero;
  const facing = exploration.baseFacing();
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  for (const u of exploration.units) {
    if (u.kind !== 'prop' && u.kind !== 'statue' && u.kind !== 'buddy') continue;
    if (u.kind === 'statue' && u !== facing) continue;   // 立ち姿の名前は、向いている子だけ
    // 足もとから、画面で何ピクセル上か（遠近では、奥ほど小さく。2026-12-02）
    const above = u.kind === 'statue' || u.kind === 'buddy' ? 118 : u.prop?.kind === 'door' ? 134 : 110;
    const T0 = B.tile.size;
    const fw = combat.spot(u.tx, u.ty);   // 足もと（高い床・段の上なら、その上。2026-12-03）
    const fp = battleFx.toScreen(fw.x, fw.y);
    const pt = { x: fp.x, y: fp.y - above * viewZoom.scaleAt(battleFx.toScreenRaw(fw.x, fw.y)) * viewZoom.k };
    const isFacing = u === facing;
    let name = u.name;
    let color = '#ffe3f2';
    if (u.kind === 'buddy') {   // 仲間（2026-12-03）：同行するかどうか
      const C = COMPANIONS[u.speciesId];
      name = `${u.name}${save.persistent.companions?.[u.speciesId]?.join ? '（同行する）' : ''}`;
      color = C?.color ?? color;
    } else if (u.prop?.kind === 'door') {
      const s = STAGES_BY_ID[u.prop.stageId];
      const open = s && stageUnlocked(save.persistent, s.id) && !s.planned;
      name = `ステージ${s?.no ?? ''}　${s?.name ?? ''}`;
      color = open ? s.color : '#9a8aa0';
    } else if (u.prop?.kind === 'levelPotion' && (save.persistent.heroPowerDrained ?? 0) > 0) {
      name = `${u.name}（吸われた力 ${save.persistent.heroPowerDrained} 段）`;
      color = '#ffe066';
    }
    g.font = `bold ${isFacing ? 15 : 13}px ${B.ui.fontFamily}`;
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(20, 8, 24, 0.9)';
    g.fillStyle = isFacing ? '#ffffff' : color;
    g.strokeText(name, pt.x, pt.y);
    g.fillText(name, pt.x, pt.y);
    if (isFacing) {
      const hint = u.kind === 'buddy' ? (u.speciesId === 'priest' ? 'E：話す（デバフを清める・レベルを戻す・同行）' : 'E：話す（この夢の Q&A・同行）') : u.kind === 'statue' ? (hasCharmSetup(save.persistent, u.speciesId) ? 'E：敵図鑑（負けた階・スキルツリー）' : 'E：キャラ設定（一枚絵・チャームポイント・見た目）') : `E：${BASE_PROPS[u.prop?.kind]?.hint ?? EXTRA_PROPS[u.prop?.kind]?.hint ?? (u.prop?.kind === 'door' ? '扉を開ける' : '調べる')}`;
      g.font = `12px ${B.ui.fontFamily}`;
      g.fillStyle = '#ffd36b';
      g.strokeText(hint, pt.x, pt.y + 17);
      g.fillText(hint, pt.x, pt.y + 17);
    }
  }
  g.restore();
}

// ---- 敗北のあと：回想 → 夢 → 拠点 ----
let pendingAfterDefeat = null;   // { raceId }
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
  openDreamView({
    name: ENEMIES_BY_ID[raceId].name,
    theme: themeOf(raceId),
    portrait: loadEnemyPortrait(raceId),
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
function openStatus() {
  if (combat.bound) return;   // 拘束中は、メニューを開かない
  if (statusView?.isOpen() || gameMenu?.isOpen()) return;
  clock.pause('status');
  statusView = openStatusView({
    save, B,
    resistanceOf: (attr) => combat.eco.resistanceOf(attr),
    retreat: atBase() ? null : () => retreatToBase(),
    inSandbox: () => Boolean(save.sandboxBackup),
    endRecollection,
    onChange: () => scheduleSave(save),
    onClose: () => {
      statusView = null;
      clock.resume('status');
      scheduleSave(save);
    }
  });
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
    inSandbox: () => Boolean(save.sandboxBackup),
    endRecollection,
    retreat: atBase() ? null : () => retreatToBase(),
    runDebug: (id, opts) => {
      const res = debugAction(id, opts);
      floatLog.push({ text: res.message, color: res.ok ? 'cyan' : 'red', mark: '◇' });
      return res;
    },
    openDebugSettings: atBase() ? () => {
      const editor = openTitleDebugPanel({ save, B, onClose: (ch) => { scheduleSave(save); editor.remove(); if (ch?.companions && exploration.base) rebuildBaseKeepHero(); } });
      Object.assign(editor.style, { position: 'fixed', zIndex: '960' });
      document.body.append(editor);
    } : null,
    onClose: () => {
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
let recollectFromBase = false;   // 拠点（本棚）から始めた回想は、終わったら拠点マップへ戻る
function startRecollection(spec) {
  if (save.sandboxBackup) endRecollection();
  recollectFromBase = atBase();
  flushSave(save);
  Object.defineProperty(save, 'sandboxBackup', { value: JSON.stringify(save), configurable: true, writable: true, enumerable: false });
  save.persistent.debugSettings.priestCompanion = Boolean(spec.priest);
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
  floatLog.push({ text: spec.replaySkill ? '回想：あの瞬間に戻ってきた……（結果は残らない）' : '模擬戦を始めた（結果は残らない・左上の階段で終了）', color: 'pink', mark: '♡', importance: 'major' });
}

function endRecollection() {
  if (!save.sandboxBackup) return;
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
    showBaseCamp();
    floatLog.push({ text: '回想を終えた。夢の入り口に戻った', color: 'white', mark: '◇' });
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

function canExplore() {
  return !clock.paused && !boundPortraitLoading && timeMode.mode === 'TURN' && eventState.state === 'NONE' && !combat.solo;
}

// ---- 入力 ----
function handleInput() {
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
  // 迷ったら負け：誘いの前置きの間に、攻撃・移動・待機・スキル（またはマップのクリック）をしたら、その場で振り払う
  const SHRUG_ACTIONS = new Set(['up', 'down', 'left', 'right', 'upLeft', 'upRight', 'downLeft', 'downRight', 'wait', 'guard', 'interact', 'weaponSwitch', 'click', 'skill1', 'skill2', 'skill3', 'skill4', 'skill5']);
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
    if (ev.action === 'pause') {
      clock.togglePause('esc');
      continue;
    }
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
  exploration.handleEvents(exploreActions, canExplore() && inputGate.canAct() && !exploration.phaseBusy());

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
    if (code === 'F3') debugHud.toggle();
    else if (debugHud.visible && code.startsWith('Digit')) debugKeys.runDebugKey(code);
  }
}

function debugAction(actionId, options = {}) {
  const result = runDebugAction(actionId, save, B, options);
  if (result.ok) scheduleSave(save);
  return result;
}

function announceLearning(events) {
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
let bgmLayerTimer = 0;
let rubGaze = null;   // こすり合わせに見とれている { pair, k, sec }
// 見とれている：画面の縁が桃色に霞み、ほかが少し暗くなる
function drawRubGazeVeil(g, k) {
  const { logicalWidth: W, logicalHeight: H } = B.render;
  const a = 0.15 + 0.3 * k;
  g.save();
  const grad = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
  grad.addColorStop(0, 'rgba(255, 79, 163, 0)');
  grad.addColorStop(1, `rgba(255, 79, 163, ${a.toFixed(3)})`);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  g.restore();
}
function logRect() {
  const { logicalWidth: w, logicalHeight: h } = B.render;
  return { x: 0, y: 0, w, h };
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

// マップの上に描くもの（ui/worldOverlays.js）
const world = createWorldOverlays({ B, save, combat, exploration, battleFx, clock, isTitle: () => titleActive });

// 左上の HUD の枠（スキル・アイテム・レリック。ui/hudSlots.js）
const hud = createHudSlots({ B, save, combat, clock, input, isTitle: () => titleActive, atBase });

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
  if (s?.kind === 'item') {
    pushExploreAction({ action: 'item', itemId: s.id, source: 'pointer' });
    return true;
  }
  if (s?.kind === 'relic' || s?.kind === 'relicMore' || s?.kind === 'gear') {
    openStatus();   // レリック：ステータス画面で、効き目と呪いを見る
    return true;
  }
  return false;
}

// 行商ちゃんの名札（ぶつかると店が開く）
function drawNpcLabels(g) {
  const m = exploration.merchant;
  if (!m || !exploration.units.includes(m) || !exploration.map.isVisible(m.tx, m.ty)) return;
  const p = battleFx.toScreen(combat.body(m).x, combat.head(m).y - 18);
  g.save();
  g.font = `bold 14px ${B.ui.fontFamily}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 4;
  g.strokeStyle = 'rgba(40, 10, 20, 0.9)';
  g.fillStyle = '#ffd36b';
  const bob = Math.sin(clock.time * 3) * 2;
  g.strokeText('♡ 行商ちゃんの店', p.x, p.y + bob);
  g.fillText('♡ 行商ちゃんの店', p.x, p.y + bob);
  g.restore();
}

// まだ入っていない大広間から、桃色の霧が漏れて見える
function drawHallMist(g) {
  const halls = exploration.halls ?? [];
  if (!halls.length) return;
  const T = B.tile.size;
  const t = clock.time;
  g.save();
  for (const hall of halls) {
    if (hall.sprung) continue;
    let seen = false;
    for (let y = hall.y; y < hall.y + hall.h && !seen; y += 2) {
      for (let x = hall.x; x < hall.x + hall.w; x += 2) {
        if (exploration.map.isVisible(x, y)) {
          seen = true;
          break;
        }
      }
    }
    if (!seen) continue;
    for (let i = 0; i < 9; i++) {
      const fx = hall.x + hall.w * (0.15 + 0.7 * ((i * 0.37 + Math.sin(t * 0.13 + i) * 0.08 + 1) % 1));
      const fy = hall.y + hall.h * (0.2 + 0.6 * ((i * 0.61 + Math.cos(t * 0.11 + i * 1.7) * 0.08 + 1) % 1));
      const p = battleFx.toScreen(fx * T, fy * T);
      const r = T * (1.6 + 0.6 * Math.sin(t * 0.7 + i));
      const grad = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      grad.addColorStop(0, `rgba(255, 140, 200, ${(0.16 + 0.06 * Math.sin(t * 1.3 + i)).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 140, 200, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(p.x, p.y, r, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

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

function render() {
  syncLimitView();
  const { gPixel, gHires } = beginFrame(layers, B);
  battleFx.sway = titleActive ? null : meltSway(combat, clock.time);   // 酔いの揺れ（とろけバニー・負けの証「ほろ酔い癖」）
  dungeonView.draw(gPixel, exploration, battleFx.offset);
  battleFx.drawTint(gHires);
  crest.drawVignette(gHires);
  drawHallMist(gHires);
  world.drawTraps(gHires);
  drawGimmicks(gHires, exploration, combat, battleFx, B, clock.time, dungeonView.overlays);   // 強敵の仕掛け（結界・場・罠・投げキッス・分身の目印）
  drawSignature(gHires, exploration, combat, battleFx, B, clock.time, dungeonView.overlays);   // 看板の攻め（新しい予告・地形・絶頂の宣言・暗闇）
  world.drawNightTint(gHires);
  world.drawSpecialTiles(gHires);
  world.drawPickups(gHires);
  world.drawFloorTraps(gHires);   // 見えている床のトラップ（罠見の水晶）
  drainFx.drawEdge(gHires);
  drawEnemyLabels(gHires, dungeonView, save.persistent, B, clock.time, (u) => combat.hitsToKill(u), (u) => combat.touchRateFor(u), (u) => combat.dirTagOf?.(u), (u) => combat.bodyTagOf?.(u), (u) => combat.comboTagLive?.(u) ?? null);
  drawAdventurerLabels(gHires, dungeonView, B, clock.time);
  // 永続デバフの欄は、見せつけ・こすり合わせ・一枚絵より後ろ（それらを隠さない）
  {
    const minimapBottom = 16 + exploration.map.h * B.explore.minimapScale + 24;
    const debuffTop = save.settings.showMinimap ? minimapBottom : 24;
    const hk = hudScaleOf(save);
    statusHud.debuffTop = debuffTop;
    withHudScale(gHires, hk, B.render.logicalWidth - 16, debuffTop, () => statusHud.debuffHits = drawDebuffPanel(gHires, save.persistent, B, {
      time: clock.time,
      top: debuffTop,
      animate: save.settings.flashback !== 'reduced',
      active: titleActive ? null : combat.activeDebuffIds()   // 発動中の永続デバフは光る
    }));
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
  if (!combat.bound && !combat.defeated && !combat.intentsHidden?.()) drawIntentBadges(gHires, combat.darkTurns > 0 ? { ...dungeonView, overlays: dungeonView.overlays.filter((o) => !combat.intentHiddenFor?.(o.unit)) } : dungeonView, B, clock.time, (u) => (u.intent?.skillId ? combat.skillLabel(u.intent.skillId, u) : ''), hudScaleOf(save));
  world.drawPairBonds(gHires);
  world.drawEarLocks(gHires);   // 耳拘束：吸い付いている子の演出
  const pairMarks = (pr) => B.pairBond.stages.map((sec) => sec / combat.bonds.durOf(pr));   // 見とれて長くなった分、印の位置もずれる
  pairView.draw(gHires, pairAnchor, (u) => combat.theme(u), (pr) => combat.bonds.progress(pr), (pr) => combat.bonds.remainingSec(pr), pairMarks, 'back');
  if (rubGaze) drawRubGazeVeil(gHires, rubGaze.k);
  drawNpcLabels(gHires);
  drawBaseLabels(gHires);   // 拠点の置き物・立ち姿の名札
  effects.drawDrainAuras(gHires);
  effects.drawHeroDensityAura(gHires);
  world.drawDarkness(gHires);
  world.drawDusk(gHires);   // 夕暮れの野ばら
  world.drawWarnTiles(gHires);    // 予告のマス（シーフちゃんの背中 など）
  world.drawHeroBadges(gHires);
  world.drawGearOwners(gHires);   // 付けられ物を付けた子の印・リードの紐（2026-12-02）   // 主人公の頭の上の札（女の子の内部値）
  world.drawDreamFog(gHires);   // 夢の霧（視界を奪う技）
  effects.drawAttackTiles(gHires);
  effects.drawPointerTile(gHires);
  charmTouch.draw(gHires, (u) => combat.theme(u), (attr) => ATTRS[attr]?.label ?? '', B.ui.fontFamily);
  charmBurn.draw(gHires);   // 目に焼き付いたチャームポイント（見せつけ返し）
  for (const v of Object.values(charmDocks)) v.draw(gHires);   // 焼き付いた胸・見物しているむちむちギャル
  // 2026-11-24：主人公にかかるハートの演出で、チャームポイントの絵が隠れていた。ハート・火花を先に描き、絵はその上（数字・吹き出しは、さらに上）
  battleFx.drawWorld(gHires, 'fx');
  heartFx.draw(gHires);
  flashbackFx.drawArt(gHires);   // チャームポイントの一瞬（フラッシュバック）
  charmStrike.draw(gHires);   // チャームポイントで、直接責められる
  soloView.draw(gHires);   // 技で果てる「その子のシーン」：一枚絵と台詞（経験値のポップアップは、この上に）
  battleFx.drawWorld(gHires, 'text');
  skillHud.drawFlash(gHires);
  battleFx.drawScreen(gHires);
  if (surroundK > 0.01) drawSurroundVignette(gHires, surroundK);   // 包囲：画面が狭く暗く（2026-11-30。HUD の下）
  bodyMarks.draw(gHires);   // 体の痕（キスマークの下に）
  kissMarks.draw(gHires);
  if (save.settings.showMinimap) drawMinimap(gHires, exploration, B);
  drawExploreHud(gHires, exploration, B, { shiftY: Math.max(0, hud.bottom + 14 - B.corruptionUi.y) });   // 左上の枠（付けられ物など）が多いと、下へ
  // 拘束中と、技名の帯（必殺技など）が出ている間は、レベルをいちばん上に描く（下）。帯や暗幕に隠れないように
  const levelOnTop = Boolean(combat.bound) || Boolean(skillHud.banner);
  if (!levelOnTop) levelHud.draw(gHires, combat.hs, B.ui.fontFamily);
  hud.draw(gHires);
  boundCharm.draw(gHires);
  drainFx.drawParticles(gHires);
  const hudK = hudScaleOf(save);
  withHudScale(gHires, hudK, 16, 104, () => drawPartyPanel(gHires, exploration, B));
  densityGauge.update(clock.realDtSec, combat.expDensity());
  // 2026-11-27：左上の枠（レリックなど）が多いときは、堕ち度と濃さのゲージを、その下へずらす（重ならないように）
  const crestY = Math.max(B.corruptionUi.y, hud.bottom + 14);
  const gaugeY = 236 + (crestY - B.corruptionUi.y);
  withHudScale(gHires, hudK, 16, gaugeY, () => densityGauge.draw(gHires, { x: 16, y: gaugeY, mpRatio: combat.hs.mp / Math.max(1, combat.hs.maxMp), time: clock.time, font: B.ui.fontFamily }));
  if (!titleActive) withHudScale(gHires, hudK, 16, gaugeY, () => drawDensityDanger(gHires, { width: B.render.logicalWidth, height: B.render.logicalHeight, density: combat.expDensity(), time: clock.time, B, gaugeX: 16, gaugeY: gaugeY + 160, font: B.ui.fontFamily, bound: Boolean(combat.bound) }));
  crest.draw(gHires, B.ui.fontFamily, { y: crestY });
  offscreenCues.draw(gHires);   // 画面の外の気配（2026-11-29。左上・右上の HUD に隠れないように、その上）
  skillHud.drawBanner(gHires);
  effects.drawTurnBanner(gHires);
  flashbackFx.drawOverlay(gHires);
  if (!soloView.active()) floatLog.draw(gHires, logRect());   // その子のシーンの間は、台詞と重ならないように隠す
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
  pairView.draw(gHires, pairAnchor, (u) => combat.theme(u), (pr) => combat.bonds.progress(pr), (pr) => combat.bonds.remainingSec(pr), pairMarks, 'front');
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
  if (levelOnTop) levelHud.draw(gHires, combat.hs, B.ui.fontFamily);   // 拘束中・技名の帯の間は、レベルがいちばん上（吸われていくのが見えるように）
  effects.drawBlackout(gHires);   // 敗北の暗転（HUD ごと覆う）
  if (clock.reasons.has('esc')) effects.drawPauseText(gHires);   // Esc の一時停止だけ（タイトル・拠点・夢の裏には出さない）
  mouseHud.update({
    visible: !titleActive && !recapView.active() && !combat.bound,   // 拘束中は、メニューのボタンを出さない
    base: Boolean(exploration.base),
    weapon: combat.hs.weapon,
    onStairs: exploration.onStairs,
    paused: clock.paused,
    bound: Boolean(combat.bound)
  });
}

// ---- メインループ ----
// 演出の早送り：Ctrl を押している間（拘束・選択肢・敗北の回想の最中は等速）
const ffBadge = document.createElement('div');
ffBadge.textContent = '▶▶ 早送り';
Object.assign(ffBadge.style, {
  position: 'fixed', right: '16px', bottom: '16px', zIndex: '960', padding: '6px 14px', borderRadius: '12px', pointerEvents: 'none',
  font: `bold 16px ${B.ui.fontFamily}`, color: '#2a1020', background: '#ffb9dc', boxShadow: '0 0 14px rgba(255,111,181,.7)', display: 'none'
});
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
  const panel = el('div', '', { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', padding: '20px', maxWidth: '920px' });
  root.append(panel);
  panel.append(
    el('div', `${e.name}に、おねだり……♡`, { fontSize: '28px', fontWeight: 'bold', color: '#ff8fc8', textShadow: '0 0 16px rgba(255,45,134,.7)' }),
    el('div', '果てさせ方を選んで、おねだりする。濃くなり、その部位に弱くなる（子によっては、聞いてもらえない）', { fontSize: '14px', color: '#ffd6ec' })
  );
  const row = el('div', '', { display: 'grid', gridTemplateColumns: `repeat(${opts.length}, minmax(180px, 220px))`, gap: '12px' });
  panel.append(row);
  let done = false;
  const finish = (opt) => {
    if (done) return;
    done = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    begView = null;
    clock.resume('beg');
    if (opt) exploration.doBeg(e, opt);
  };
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
  const cancel = el('button', 'やめる（0）', { padding: '8px 24px', borderRadius: '12px', cursor: 'pointer', color: '#ddd', font: 'inherit', fontSize: '14px',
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
  if (ev.code !== 'KeyB' || ev.repeat || !begReady()) return;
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
  const on = Boolean(input.ctrlHeld) && !titleActive && timeMode.mode === 'TURN' && !recapView.active() && !clock.paused;
  clock.speed = on ? B.fastForward?.speed ?? 3 : 1;
  ffBadge.style.display = on ? 'block' : 'none';
}

function loop(nowMs) {
  requestAnimationFrame(loop);
  updateFastForward();
  const dt = clock.tick(nowMs);
  debugHud.update(clock.realDtSec);
  inputGate.update(dt);
  handleInput();
  updateGazeAndTouch(dt);
  updateKissBindStreams();
  timeMode.update(dt);
  if (timeMode.mode === 'BOUND') {
    // 右クリック長押し（または F キー）で、自分から押し付けてしまう
    combat.selfPress.update(dt, Boolean(input.pointer.rightDown || input.heldCodes.has('KeyF')));
    boundCharm.setPressing(Boolean(combat.bound?.pressing), clock.realDtSec);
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
  combat.pointerTile = !titleActive && input.pointer.overCanvas && !clock.paused ? effects.tileAtPointer(input.pointer.x, input.pointer.y) : null;   // カーソルの合っているマス（大きなお尻のバニーの「夢中」）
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
  boundCharm.spillMode = Boolean(combat.bound?.spill);   // こぼれ拘束：絵を真ん中に大きく（2026-11-29）。2026-12-02：果てても、真ん中のまま（横へ飛ばない）
  floatLog.update(dt);
  effects.updateBlackout(dt);
  render();
}
requestAnimationFrame(loop);

// 開発中は、コンソールから触れるようにする
if (import.meta.env?.DEV) {
  window.__game = { B, save, clock, audio, bgm, offscreenCues, toScreen: (x, y) => battleFx.toScreen(x, y), tileAtPointer: (x, y) => effects.tileAtPointer(x, y), eventState, timeMode, floatLog, exploration, combat, charmTouch, boundCharm, openShop: () => exploration.emit('merchant'), openMenu, startRecollection, endRecollection, openCharmEditor, debug: debugAction, DEBUG_ACTIONS, showBaseCamp, enterStage, castNextSkill: debugKeys.debugCastNextSkill, openStatueCodex, recapView, openHeroWeb, pairViewHits: () => pairView.hits.map((h) => ({ x: h.x, y: h.y, r: h.r })) };
  window.__npcHits = () => npcView.hits.map((h) => ({ x: h.x, y: h.y, r: h.r }));
  window.__statusHits = () => { const k = statusHud.k || 1; const ax = B.render.logicalWidth - 16; const ay = B.render.logicalHeight - 16; return statusHud.hits.map((h) => ({ id: h.entry.id, x: ax + (h.x + h.w / 2 - ax) * k, y: ay + (h.y + h.h / 2 - ay) * k })); };
}
