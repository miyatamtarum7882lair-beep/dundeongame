// File: src/main.js
import { B } from './data/balance.js';
import { HERO_BADGES } from './data/stage1Rework.js';
import { SE_TABLE } from './data/seTable.js';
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
import { WEAPON_ITEMS, ARMORS, makeWeaponItem, makeArmor } from './data/equipment.js';
import { openRelicOfferView } from './ui/relicOfferView.js';
import { rareEquipped } from './battle/rareSkill.js';
import { heldRelics, relicDef, addRelic } from './battle/relicSystem.js';
import { openDebugLoadoutView } from './ui/debugLoadoutView.js';
import { openToutView } from './ui/toutView.js';
import { openDetourView } from './ui/detourView.js';
import { SoloSceneView } from './ui/soloSceneView.js';
import { DETOURS_BY_ID } from './data/detours.js';
import { pickupInfo } from './battle/pickups.js';
import { FLOOR_TRAPS } from './data/floorTraps.js';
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
import { spatialFromOffset } from './core/spatialPan.js';
import { FloatLog } from './ui/floatLog.js';
import { DebugHud } from './ui/debugHud.js';
import { openTitleDebugPanel } from './ui/titleDebugPanel.js';
import { openGirlCodex, hasCharmSetup } from './ui/girlCodexView.js';
import { Exploration } from './dungeon/exploration.js';
import { DungeonView } from './ui/dungeonView.js';
import { drawMinimap } from './ui/minimap.js';
import { WEAPON_BUTTON, drawExploreHud } from './ui/exploreHud.js';
import { getPortrait, initPortraitLoader, preloadPortrait, importPortrait } from './ui/portraitLoader.js';
import { BoundCharmView } from './ui/boundCharmView.js';
import { openCharmPointEditor } from './ui/charmPointEditor.js';
import { getGirlLook, setGirlLook, hasLooks, hairStylesFor } from './data/girlLooks.js';
import { HAIR_COLOR_PRESETS } from './ui/hairTint.js';
import { HeartFx, loadHeartOverrides } from './ui/heartFx.js';
import { KissMarkLayer, loadKissmarkOverrides } from './ui/kissmark.js';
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
import { openRunSkillView } from './ui/runSkillView.js';
import { openEventChoiceView } from './ui/eventChoiceView.js';
import { RUN_SKILLS_BY_ID } from './data/runSkills.js';
import { drawDebuffPanel, markDebuffDeepen, markDebuffFire, debuffPanelWidth, collectDebuffs } from './ui/debuffPanel.js';
import { buildStatusEntries, drawStatusPanel, drawStatusTooltip } from './ui/statusPanel.js';
import { SkillHud } from './ui/skillHud.js';
import { EnemyChoiceView } from './ui/enemyChoiceView.js';
import { LevelHud } from './ui/levelHud.js';
import { drawDensityAura, drawDensityDanger, densityTierOf } from './ui/densityAura.js';
import { hudScaleOf, withHudScale, fitPanel, uiScaleOf } from './ui/uiKit.js';
import { openWeaponRackView } from './ui/weaponRackView.js';
import { BASE_PROPS } from './dungeon/baseMap.js';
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
import {
  recordDefeat, getMarkScore, markTier, MARK_TIER_NAMES, recordEncounter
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
// 全キャラのドット絵を読み込む（読んでいないキャラは色の四角で仮表示される）
dungeonView.preload(['hero', 'priest', 'gyousyoumaid', ...ENEMIES.map((enemy) => enemy.id), ...ADVENTURERS.map((a) => a.id)]);

// ---- 演出 ----
initPortraitLoader(B);
const heartFx = new HeartFx(B, () => save.settings);
const kissMarks = new KissMarkLayer(B, () => save.settings);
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
  const tile = tileAtPointer(p.x, p.y);
  const u = exploration.unitAt(tile.tx, tile.ty);
  return u?.kind === 'enemy' && exploration.map.isVisible(u.tx, u.ty) ? u : null;
}

// ---- 見つめる・チャームポイントに触れる ----
const charmTouch = new CharmTouchView({
  loadPortrait: (id) => loadEnemyPortrait(id),
  getPoints: (id) => getCharmPoints(save.persistent, id, B.charm),
  getDrained: (id) => save.persistent.drainedBy?.[id] ?? 0,
  getChain: () => save.currentRun.inviteChain ?? 0,
  B
});
// 見せつけ返し：目に焼き付いたチャームポイントの残像
const charmBurn = new CharmBurnView({
  loadPortrait: (id) => loadEnemyPortrait(id),
  getPoints: (id) => getCharmPoints(save.persistent, id, B.charm),
  turnsLeft: () => save.currentRun.heroStatus?.statuses?.find((s) => s.id === 'charmBurn')?.turns ?? 0,
  fontFamily: B.ui.fontFamily
});
// 画面の端に残る絵（チャームポイントのイベント。docs/girls/charm-events.md）
//   succ：おっぱい負けのあいだ、右下に胸が焼き付く／plump：むちむちギャルが見物しているあいだ、右上から見ている
const charmDocks = {
  succ: new CharmBurnView({
    loadPortrait: (id) => loadEnemyPortrait(id),
    getPoints: (id) => getCharmPoints(save.persistent, id, B.charm),
    turnsLeft: () => ((exploration.combat.meter?.('bustSuccubus.addict') ?? 0) >= (B.girls.bustSuccubus?.addict?.loseAtEarly ?? 85) ? 1 : 0),
    fontFamily: B.ui.fontFamily,
    dock: { x: 1280 - 104, y: 540, r: 62 },
    caption: (b) => `焼き付いた ${b.name}の胸`
  }),
  plump: new CharmBurnView({
    loadPortrait: (id) => loadEnemyPortrait(id),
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
async function loadEnemyPortrait(speciesId) {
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
    const img = await loadEnemyPortrait(speciesId);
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
const drainFx = new DrainFx({
  cfg: B.drainFx,
  render: B.render,
  getSettings: () => save.settings,
  getState: () => {
    const hero = exploration.hero;
    const climax = combat.climax;
    return {
      mpRatio: heroMpRatio(),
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
    liftBlackout();   // 回想を閉じたら、暗転が明ける
    if (pendingAfterDefeat) showDefeatDream();
  }
});
const heartbeat = new Heartbeat({
  cfg: B.drainFx.heartbeat,
  onBeat: ({ k }) => audio.playSE('lowMpHeartbeat', { gain: 0.6 + 0.4 * k })
});
function spatialAudioOptions(tx, ty) {
  if (!Number.isFinite(tx) || !Number.isFinite(ty)) {
    return { pan: 0, vertical: 0, behind: false };
  }
  const hero = exploration.hero;
  const dx = tx - hero.tx;
  const dy = ty - hero.ty;
  return spatialFromOffset(dx, dy, hero.dir, B.spatial);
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
  battleFx.handle(e);
});
/** その子のチャームポイントの絵（直接責められる・一瞬のアップ）の、マップの座標。lower：2 つ目の数字（少し下に） */
function charmAnchorWorld(unitOrId, lower = false) {
  const u = typeof unitOrId === 'object' ? unitOrId : exploration.units.find((x) => x.id === unitOrId);
  if (!u) return null;
  const a = charmStrike.anchorFor(u.speciesId) ?? flashbackFx.anchorFor(u.speciesId);
  if (!a) return null;
  return { x: a.x + exploration.camera.x + (Math.random() - 0.5) * 70, y: a.y + exploration.camera.y + (lower ? 34 : 0) };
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
  })
);
combat.on('se', ({ id, tx, ty, delay = 0, behind = false, gain = 1, ally = false, params = {}, exact = false, clear = false, layered = false }) =>
  later(delay, () => {
    if (!layered) playSeLayers(id, tx, ty, gain, params);   // 演出の強化：大事な音に、音と揺れ・光を重ねる（data/seLayers.js）
    const position = spatialAudioOptions(tx, ty);
    audio.playSE(id, {
      ...position,
      gain,
      ally,
      params,
      exact,
      clear,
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
  loadPortrait: (id) => loadEnemyPortrait(id),
  getPoint: (speciesId, attr) => getCharmPointsForAttr(save.persistent, speciesId, attr, B.charm)[0],
  getCharmCfg: () => charmCfg,
  fontFamily: B.ui.fontFamily
});
// 技で果てる「その子のシーン」
const soloView = new SoloSceneView({
  B,
  loadPortrait: (id) => loadEnemyPortrait(id),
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
  return a ? { x: a.x + exploration.camera.x, y: a.y + exploration.camera.y } : null;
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
  loadPortrait: (id) => loadEnemyPortrait(id),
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
  softEdgeOnPulse(soft ?? 0, combat.theme(unit));
});
// ---- キス攻撃の録音（キス・バキューム）。技が終わったらフェードで止める ----
const kissHandles = new Map();
combat.on('kissSound', ({ phase, perf, kind, unit }) => {
  if (phase === 'start') {
    const pos = spatialAudioOptions(unit.tx, unit.ty);
    const handle = kind === 'vacuum'
      ? audio.playHandle('vacuumSample', { pan: pos.pan, gain: 1, offset: 'random', loop: true, fadeIn: 0.25 })
      : audio.playHandle('kissSample', { pan: pos.pan, gain: 1, offset: 0 });
    if (handle) kissHandles.set(perf, { handle, kind });
    return;
  }
  const cur = kissHandles.get(perf);
  if (!cur) return;
  kissHandles.delete(perf);
  cur.handle.fade(cur.kind === 'vacuum' ? B.audio.vacuumFadeSec : 0.8);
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
  if (L.shake) battleFx.handle({ type: 'shake', power: L.shake * Math.min(1.5, gain) });
  if (L.flash) battleFx.handle({ type: 'flash', color: L.flash[0], alpha: L.flash[1], life: 0.3 });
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
  battleFx.handle({ type: 'damage', x: hb.x, y: combat.head(exploration.hero).y, text: `MP +${mpGain}`, style: 'heal' });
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
  if (unit.kind !== 'enemy' || !exploration.map.isVisible(unit.tx, unit.ty)) return;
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
exploration.on('detour', ({ options, floor, terrains }) => {
  if (detourOpen) return;
  detourOpen = true;
  offerGate.detour = true;
  clock.pause('detour');
  audio.playSE('heartPop');
  openDetourView({
    B, options, floor, terrains, stageId: save.currentRun.stageId,
    onChoose: (id, terrain) => {
      detourOpen = false;
      offerGate.detour = false;
      later(0.6, () => showNextOffer());
      clock.resume('detour');
      exploration.resolveDetour(id, terrain);
      const d = DETOURS_BY_ID[id];
      if (d) floatLog.push({ text: `寄り道：${d.name}${id === 'spring' ? '（HP・MP が回復した）' : ''}`, importance: 'major', color: d.color, mark: d.icon });
      audio.playSE(id === 'temptation' ? 'debuffDeepen' : 'buffGain');
      scheduleSave(save);
    }
  });
});

// 繁華街：客引き・夜
let toutView = null;
exploration.on('toutInvite', (u) => {
  if (toutView) return;
  clock.pause('tout');
  audio.playSE('heartPop');
  toutView = openToutView({
    B, name: u.name, color: combat.theme(u).main, refuseMp: B.stages.district.touts.refuseMp,
    onChoose: (choice) => {
      toutView = null;
      clock.resume('tout');
      exploration.resolveTout(u, choice);
      audio.playSE(choice === 'follow' ? 'debuffDeepen' : 'tick');
      scheduleSave(save);
    }
  });
});
// 夢魔の寝室：通路が移ろう・目覚めのしるし・偽の出口・目を覚ます
exploration.on('dreamShift', () => {
  floatLog.push({ text: '夢がゆらいだ……通路の形が変わった', color: 'pink', mark: '☾', key: 'dreamShift' });
  audio.playSE('heartPop');
});
exploration.on('dreamWake', ({ wakes, need, exit, closer }) => {
  const text = closer ? '目覚めのしるし……出口が、近くへ移った' : exit ? `目覚めのしるしが揃った（${need}/${need}）。どこかに、出口の光が灯った` : `目覚めのしるし（${wakes}/${need}）……少しだけ、意識が戻る`;
  floatLog.push({ text, color: 'cyan', mark: '✧', importance: exit ? 'major' : 'minor' });
  if (exit) skillHud.show({ key: 'dreamExit', title: closer ? '出口が近づいた' : '出口が現れた', sub: '夢が深い（経験値が濃い）ほど、出口は遠くに灯る', color: '#fff6c8', holdSec: 3 });
});
exploration.on('fakeExit', ({ came }) => {
  floatLog.push({ text: `起きた……と思ったのに、まだ夢の中。${came} 人に囲まれていた`, color: 'pink', mark: '♥', importance: 'major' });
});
exploration.on('awaken', ({ count }) => {
  skillHud.show({ key: 'awaken', title: '勇者は、目を覚ました', sub: `夢魔の夢から抜け出した（${count} 回目）。……けれど、夜が来れば、また夢の入り口へ`, color: '#fff6c8', holdSec: 6 });
  floatLog.push({ text: '朝の光……勇者は、夢魔の夢から目を覚ました！', color: 'gold', mark: '☀', importance: 'major' });
});
exploration.on('nightFall', ({ levelAdd }) => {
  skillHud.show({ key: 'nightFall', title: '夜になった', sub: `ネオンが灯り、街の出口が開いた。街の子たちが元気になる（Lv +${levelAdd}）`, color: '#b46bff', holdSec: 3.6 });
  floatLog.push({ text: '夜になった……出口が開いた（地図に印）。街の子たちは、夜のほうが元気', color: 'pink', mark: '☾', importance: 'major' });
  audio.playSE('ultimateCharge');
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
  const text = stageId === 'boudoir'
    ? '夢のいちばん深いところで、勇者は囚われた……「ずっと、ここにいていいんだよ♡」もう、目を覚ましたいとも思えない。――それでも、夢の入り口で、また目を開ける'
    : '勇者は夢魔の夢に囚われた……この夢の中で、一生を過ごすことになる。――そして、また夢の入り口で目を覚ます';
  floatLog.push({ text, color: 'pink', mark: '♥', importance: 'major' });
});
// 左上のアイテムの枠から使った
exploration.on('itemUsed', (res) => {
  if (res?.message) floatLog.push({ text: res.message, color: res.ok ? 'cyan' : 'white', mark: '◇', key: 'itemUsed' });
  scheduleSave(save);
});
// 敵を何体か倒した：その冒険だけの技能を選ぶ（選ぶまで時間は止まる）
let runSkillView = null;
let relicView = null;   // 宝箱（レリック・レアスキル）の画面
// 2026-11-27：選択画面は、ひとつずつ順番に（技能 → レリック → レアスキル）。閉じたら次へ。寄り道の画面の間は待つ
const offerGate = { detour: false };
function offerOpen() {
  return Boolean(runSkillView || relicView || offerGate.detour);
}
function showNextOffer() {
  if (offerOpen()) return;
  const run = save.currentRun;
  if (run.runSkillOffer?.length) showRunSkillOffer();
  else if (run.relicOffer?.length) showRelicOffer();
  else if (run.rareOffer?.length) showRareOffer();
}
function showRunSkillOffer() {
  const offer = save.currentRun.runSkillOffer;
  if (offerOpen() || !offer?.length) return;
  clock.pause('runSkill');
  audio.playSE('skillBuff');   // バフがかかったような音
  runSkillView = openRunSkillView({
    B, options: offer, kills: save.currentRun.kills ?? 0, have: save.currentRun.runSkills ?? {}, title: save.currentRun.runSkillOfferTitle ?? null,
    onChoose: (id) => {
      runSkillView = null;
      save.currentRun.runSkillOfferTitle = null;
      combat.chooseRunSkill(id);
      if (id) audio.playSE('buffGain');
      clock.resume('runSkill');
      scheduleSave(save);
      later(0.3, () => showNextOffer());
    }
  });
}
combat.on('runSkillOffer', () => later(0.9, () => showNextOffer()));
// 宝箱を開けた：レリックを 1 つ選ぶ（選ぶまで時間は止まる）
function showRelicOffer() {
  const offer = save.currentRun.relicOffer;
  if (offerOpen() || !offer?.length) return;
  clock.pause('relic');
  audio.playSE('skillBuff');
  relicView = openRelicOfferView({
    B, options: offer, run: save.currentRun, title: save.currentRun.relicOfferTitle ?? null,
    onChoose: (id) => {
      relicView = null;
      combat.chooseRelic(id);
      clock.resume('relic');
      scheduleSave(save);
      later(0.3, () => showNextOffer());
    }
  });
}
combat.on('relicOffer', () => later(0.5, () => showNextOffer()));
// 金の宝箱：レアスキルを 1 つ選ぶ
function showRareOffer() {
  const offer = save.currentRun.rareOffer;
  if (offerOpen() || !offer?.length) return;
  clock.pause('relic');
  audio.playSE('skillBuff');
  relicView = openRelicOfferView({
    B, options: offer, run: save.currentRun, kind: 'rare', current: rareEquipped(save.persistent),
    onChoose: (id) => {
      relicView = null;
      combat.chooseRare(id);
      clock.resume('relic');
      scheduleSave(save);
      later(0.3, () => showNextOffer());
    }
  });
}
combat.on('rareOffer', () => later(0.6, () => showNextOffer()));
// イベントの選択肢（見習いサキュバスを見逃す・とどめをさす など。battle/combatEvents.js）
let eventChoiceView = null;
combat.on('eventChoice', (spec) => later(0.5, () => {
  if (eventChoiceView || combat.pendingEventChoice !== spec) return;
  if (combat.defeated || atBase()) { combat.resolveEventChoice(spec.defaultId); return; }
  clock.pause('eventChoice');
  audio.playSE('eventProgress');
  eventChoiceView = openEventChoiceView({
    B, spec,
    onChoose: (id) => {
      eventChoiceView = null;
      combat.resolveEventChoice(id);
      clock.resume('eventChoice');
      scheduleSave(save);
    }
  });
}));
exploration.on('floorStart', () => later(1.2, () => showNextOffer()));   // 選んでいる途中で閉じた：階の始めに、もう一度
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
      return getPortrait(id);
    },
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

function showBaseCamp() {
  closeTitle();
  titleActive = false;
  bgm.setStage(null);   // 拠点は、いつもの曲
  if (timeMode.mode !== 'TURN') timeMode.leave();
  combat.climax.reset();
  boundCharm.clear();
  audio.setMuffle(0);
  refreshBaseHero();
  resetFall(save.persistent);   // 拠点では、堕ち度は 0（雪辱ポイントは、敗北・クリアのときの段で計算済み）
  refreshCorruption();
  exploration.startBase();
  clearNormalDebuffs();
  scheduleSave(save);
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
  exploration.startFloor(1);
  clearNormalDebuffs();   // 1 階を始めたあとで（階の始まりに足される蓄積ゲージも消す）
  scheduleSave(save);
  // 入った瞬間に、ランダムなスキルを 1 つ（選べるなら、すぐに選ぶ画面。選ぶまで時間は止まる）
  combat.grantEntrySkill();
  showNextOffer();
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

function openBaseDebug() {
  openBaseOverlay('debug', (done) => {
    const editor = openTitleDebugPanel({ save, B, playSe: (id, o) => audio.playSE(id, o), onClose: () => { editor.remove(); done(); } });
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
        enterStage(s.id);
      }
      break;
    }
    case 'weaponRack': openWeaponRack(); break;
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
    if (u.kind !== 'prop' && u.kind !== 'statue') continue;
    if (u.kind === 'statue' && u !== facing) continue;   // 立ち姿の名前は、向いている子だけ
    const top = u.kind === 'statue' ? combat.head(u).y - 14 : u.prop?.kind === 'door' ? combat.body(u).y - 86 : combat.body(u).y - 62;
    const pt = battleFx.toScreen(combat.body(u).x, top);
    const isFacing = u === facing;
    let name = u.name;
    let color = '#ffe3f2';
    if (u.prop?.kind === 'door') {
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
      const hint = u.kind === 'statue' ? (hasCharmSetup(save.persistent, u.speciesId) ? 'E：敵図鑑（負けた階・スキルツリー）' : 'E：キャラ設定（一枚絵・チャームポイント・見た目）') : `E：${BASE_PROPS[u.prop?.kind]?.hint ?? (u.prop?.kind === 'door' ? '扉を開ける' : '調べる')}`;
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
      const editor = openTitleDebugPanel({ save, B, playSe: (id, o) => audio.playSE(id, o), onClose: () => { scheduleSave(save); editor.remove(); } });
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
// 行商ちゃんにぶつかると、店が開く
exploration.on('merchant', (npc) => {
  if (shopView?.isOpen()) return;
  clock.pause('shop');
  shopView = openShop({
    save, B, eco: combat.eco,
    // 行商ちゃん？（化け狐）：格安の品。買うと、正体を現す
    fake: npc?.fakeMerchant ? { offers: () => combat.fakeMerchantOffers(npc), buy: (i) => combat.fakeMerchantBuy(npc, i) } : null,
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
      const hit = encoreHits.find((r) => ev.x >= r.x && ev.x <= r.x + r.w && ev.y >= r.y && ev.y <= r.y + r.h);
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
      const t = tileAtPointer(ev.x, ev.y);
      const u = exploration.unitAt(t.tx, t.ty);
      if (u?.kind === 'enemy' && exploration.map.isVisible(u.tx, u.ty)) inspectEnemy(u);
      continue;
    }
    if (ev.action === 'click' || ev.action === 'look') {
      const tile = tileAtPointer(ev.x, ev.y);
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
      const t = tileAtPointer(input.pointer.x, input.pointer.y);
      const u = exploration.unitAt(t.tx, t.ty);
      if (u?.kind === 'enemy' && exploration.map.isVisible(u.tx, u.ty)) inspectEnemy(u);
      continue;
    }
    if (code === 'F3') debugHud.toggle();
    else if (debugHud.visible && code.startsWith('Digit')) runDebugKey(code);
  }
}

function debugAction(actionId, options = {}) {
  const result = runDebugAction(actionId, save, B, options);
  if (result.ok) scheduleSave(save);
  return result;
}

// ---- デバッグキー（F3 で表示中だけ有効）----
const SAMPLE_LOGS = [
  ['enemyLevelUp', { name: '小悪魔ちゃん', level: 7, gain: 3 }],
  ['skillLearn', { name: '小悪魔ちゃん', source: '僧侶', skill: '桃色の吐息' }],
  ['loseHabitUp', { name: '小悪魔ちゃん', stage: 3 }],
  ['resistDown', { attr: '口', from: -6, to: -11 }],
  ['erosionUp', { gain: 20, value: 55 }],
  ['drainPulse', { victim: '主人公', amount: 6, dir: '右', name: '小悪魔ちゃん', attr: '口' }],
  ['uniteJoin', { name: '小悪魔ちゃん' }],
  ['allyRun', { ally: '僧侶' }],
  ['allyCaptured', { ally: '僧侶' }]
];
const SE_IDS = Object.keys(SE_TABLE);
let seIndex = 0;

// 演出確認：いちばん近い敵が、通常技 → 拘束 → 特殊技 → 上位技を順に使う
let debugSkillIndex = 0;
function debugCastNextSkill() {
  const hero = exploration.hero;
  const enemies = exploration.units.filter((u) => u.kind === 'enemy');
  if (!enemies.length || combat.bound || combat.choice || combat.director.busy() || combat.stage.busy()) return;
  const dist = (u) => Math.max(Math.abs(u.tx - hero.tx), Math.abs(u.ty - hero.ty));
  const e = enemies.sort((a, b) => dist(a) - dist(b))[0];
  const def = ENEMIES_BY_ID[e.speciesId];
  const list = [def.normalSkill, ...def.bindSkills, ...def.skills, def.advancedSkill].filter(Boolean);
  const skillId = list[debugSkillIndex % list.length];
  debugSkillIndex += 1;
  e.choiceCooldown = 0;
  floatLog.push({ text: `演出確認: ${e.name}「${combat.skillLabel(skillId, e)}」`, color: 'cyan', mark: '◇' });
  if (SKILL_DEFS_DEBUG[skillId]?.category === 'bind') {
    if (dist(e) > 1) {
      floatLog.push({ text: '拘束技は隣接している敵だけ確認できます', color: 'orange', mark: '!' });
      return;
    }
    combat.startBound(e, skillId);
  } else {
    combat.useSkill(e, skillId, {});
  }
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

function runDebugKey(code) {
  switch (code) {
    case 'Digit1':   // ログの種類を一通り流す（1秒3行の制限を確認）
      for (const [kind, params] of SAMPLE_LOGS) floatLog.pushKind(kind, params);
      break;
    case 'Digit2':   // SEを順番に鳴らす
      audio.playSE(SE_IDS[seIndex]);
      floatLog.push({ text: `SE: ${SE_IDS[seIndex]}（${audio.state}）`, color: 'cyan', mark: '◇' });
      seIndex = (seIndex + 1) % SE_IDS.length;
      break;
    case 'Digit3':   // BOUND の入退場
      if (timeMode.mode === 'BOUND') timeMode.leave();
      else timeMode.enterBound();
      break;
    case 'Digit4':   // DECISION（8秒。時間切れで最悪の選択肢を自動実行する想定）
      timeMode.enterDecision({
        onTimeout: () => floatLog.push({
          text: '時間切れ：最も不利な選択肢を自動実行', color: 'red', mark: '■', importance: 'major'
        })
      });
      break;
    case 'Digit5':   // 大イベントのロック
      if (eventState.state === 'NONE') eventState.request('CHARM_EVENT', 'debug', clock.time);
      else eventState.release('debug', clock.time);
      break;
    case 'Digit6':   // 絶頂（大イベント中なら、終了後に移る）
      if (eventState.state === 'HERO_CLIMAX') eventState.release('climax', clock.time);
      else eventState.request('HERO_CLIMAX', 'climax', clock.time);
      break;
    case 'Digit7':   // 同じ行を連続で流す（×N にまとまる）
      for (let i = 0; i < 5; i++) floatLog.pushKind('uniteJoin', { name: '小悪魔ちゃん' });
      break;
    case 'Digit8':   // セーブ（リロードして残るか確認）
      floatLog.push({ text: saveNow(save) ? 'セーブしました' : 'セーブに失敗しました', color: 'white', mark: '◇' });
      break;
    case 'Digit0':   // 近くの敵に、技を順番に使わせる（演出の確認用）
      debugCastNextSkill();
      break;
    case 'Digit9': { // 敗北を1回記録（技の記憶とカモ度）
      recordEncounter(save.persistent, 'kissDevil', save.persistent.runCount);
      const events = recordDefeat(save.persistent, {
        causeRaceId: 'kissDevil',
        skillId: 'kissHug',
        defeatType: 'beatenDown',
        presentRaceIds: ['kissDevil', 'thiefChan'],
        run: save.persistent.runCount,
        floor: save.currentRun.floor
      }, B);
      announceLearning(events);
      scheduleSave(save);
      break;
    }
    default:
      break;
  }
}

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
    `イベント ${eventState.state}（所有者 ${eventState.ownerId ?? '-'}）  MP下限 ${eventState.mpFloor()}  終了待ち絶頂 ${eventState.pendingClimax}`,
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

// ---- 敗北の暗転：倒れたらだんだん暗くなり、吸い尽くされたあと真っ暗になってから回想へ ----
const blackout = { a: 0, target: 0, rate: 0, hold: 0, then: null };
exploration.on('defeatStart', () => {
  Object.assign(blackout, { target: 0.5, rate: 0.5 / 6, then: null });   // 吸われている間は、まだ見える暗さまで
});
exploration.defeatFade = (fn) => {
  Object.assign(blackout, { target: 1, rate: Math.max(0.2, 1 - blackout.a) / 2.4, hold: 0.6, then: fn });
};
function liftBlackout(sec = 1.2) {
  Object.assign(blackout, { target: 0, rate: Math.max(0.05, blackout.a) / sec, then: null });
}
function updateBlackout(dt) {
  const b = blackout;
  if (b.a < b.target) b.a = Math.min(b.target, b.a + b.rate * dt);
  else if (b.a > b.target) b.a = Math.max(b.target, b.a - b.rate * dt);
  if (b.then && b.a >= 1) {
    b.hold -= dt;
    if (b.hold <= 0) { const fn = b.then; b.then = null; fn(); }
  }
}
function drawBlackout(g) {
  if (blackout.a <= 0) return;
  g.save();
  g.globalAlpha = Math.min(1, blackout.a);
  g.fillStyle = '#000000';
  g.fillRect(0, 0, B.render.logicalWidth, B.render.logicalHeight);
  g.restore();
}

function drawPauseText(g) {
  g.save();
  g.font = `bold 40px ${B.ui.fontFamily}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 6;
  g.strokeStyle = 'rgba(0, 0, 0, 0.9)';
  g.fillStyle = '#ffffff';
  const x = B.render.logicalWidth / 2;
  const y = B.render.logicalHeight / 2;
  g.strokeText('ポーズ（ESC か ▶再開 で戻る）', x, y);   // 暗転は使わない（3.4）
  g.fillText('ポーズ（ESC か ▶再開 で戻る）', x, y);
  g.font = `bold 18px ${B.ui.fontFamily}`;
  g.strokeText('M：メニュー（ステータス・図鑑・回想部屋・設定）', x, y + 44);
  g.fillText('M：メニュー（ステータス・図鑑・回想部屋・設定）', x, y + 44);
  g.restore();
}

// 脱出ゲージ：細い棒と「脱出 ◯%」だけ。もがいていない間は、だんだん透けていく（もがくと、また濃くなる）
const boundGaugeFade = { bound: null, last: 0, at: 0 };
function drawBoundGauge(g) {
  const bound = combat.bound;
  if (!bound) return;
  const now = clock.time;
  const F = boundGaugeFade;
  if (F.bound !== bound) { F.bound = bound; F.last = bound.escapeProgress; F.at = now; }
  if (bound.escapeProgress > F.last + 1e-6) F.at = now;   // もがいた
  F.last = bound.escapeProgress;
  const idle = now - F.at;
  const alpha = Math.max(0.12, 1 - Math.max(0, idle - 0.8) / 1.6);   // 0.8 秒もがかないと、1.6 秒かけて透けていく
  const width = 360;
  const height = 10;
  const x = (B.render.logicalWidth - width) / 2;
  const y = B.render.logicalHeight - 40;
  const ratio = bound.requiredClicks > 0 ? clamp(bound.escapeProgress / bound.requiredClicks, 0, 1) : 0;
  const locked = combat.climax.escapeLocked() || Boolean(bound.selfLocked);
  const esc = combat.bindEscalation(bound);
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = 'rgba(10, 4, 14, 0.7)';
  g.beginPath();
  g.roundRect(x - 2, y - 2, width + 4, height + 4, 7);
  g.fill();
  if (ratio > 0) {
    const grad = g.createLinearGradient(x, 0, x + width, 0);
    grad.addColorStop(0, locked ? '#6b4a5c' : '#ff9fd0');
    grad.addColorStop(1, locked ? '#8d6379' : '#ff4fa3');
    g.fillStyle = grad;
    g.beginPath();
    g.roundRect(x, y, Math.max(height, width * ratio), height, 5);
    g.fill();
  }
  g.font = `bold 13px ${B.ui.fontFamily}`;
  g.textAlign = 'center';
  g.textBaseline = 'bottom';
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(20, 0, 16, 0.85)';
  const label = (locked ? '脱出できない' : `脱出 ${Math.round(ratio * 100)}%`) + (esc > 1.05 ? `　吸われる量 ×${esc.toFixed(1)}` : '');
  g.strokeText(label, B.render.logicalWidth / 2, y - 4);
  g.fillStyle = esc >= 2 ? '#ff9fd0' : '#fff2f8';
  g.fillText(label, B.render.logicalWidth / 2, y - 4);
  // 自分から押し付けている（右クリック長押し）：これだけは、はっきり見せる
  if (bound.pressing) {
    g.globalAlpha = 1;
    const mul = Math.max(...bound.binders.map((u) => combat.selfPress.drainMulFor(u.unit)));
    const beat = 0.5 + 0.5 * Math.sin(clock.time * 14);
    g.shadowColor = '#ff4fa3';
    g.shadowBlur = 8 + 10 * beat;
    g.font = `bold 15px ${B.ui.fontFamily}`;
    g.fillStyle = '#ff9fd0';
    const left = Math.max(0, B.selfPress.lockSec - (bound.holdSec ?? 0));
    g.fillText(bound.selfLocked
      ? `♥ もう離れられない……絶頂するまで（吸われる量 ×${mul.toFixed(1)}）`
      : `♥ 自分から押し付けている……（×${mul.toFixed(1)}・あと ${left.toFixed(1)} 秒で離れられなくなる）`, B.render.logicalWidth / 2, y - 24);
    g.shadowBlur = 0;
  }
  g.restore();
}

// 拘束の陣形：ふさがれた側の画面の縁が、鼓動のようにピンクに脈打つ。脱出ゲージの上に陣形の名前を出す
function drawBindFormation(g) {
  const f = bindFormation;
  if (!f || !combat.bound) return;
  const { logicalWidth: lw, logicalHeight: lh } = B.render;
  const beat = 0.5 + 0.5 * Math.pow(Math.max(0, Math.sin(clock.time * 5.2)), 3);
  const color = f.active[f.active.length - 1].color;
  const depth = 150;
  const edges = {
    left: [0, 0, depth, 0, 0, 0, depth, lh],
    right: [lw, 0, lw - depth, 0, lw - depth, 0, depth, lh],
    top: [0, 0, 0, depth, 0, 0, lw, depth],
    bottom: [0, lh, 0, lh - depth, 0, lh - depth, lw, depth]
  };
  g.save();
  for (const side of f.edges) {
    const [x0, y0, x1, y1, rx, ry, rw, rh] = edges[side];
    const grad = g.createLinearGradient(x0, y0, x1, y1);
    grad.addColorStop(0, `${color}${Math.round((0.35 + 0.25 * beat) * 255).toString(16).padStart(2, '0')}`);
    grad.addColorStop(1, `${color}00`);
    g.fillStyle = grad;
    g.fillRect(rx, ry, rw, rh);
  }
  g.font = `bold 15px ${B.ui.fontFamily}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const labels = f.active.map((a) => `【${a.name}】`).join(' ');
  const y = lh - 100;
  g.lineWidth = 4;
  g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
  g.shadowColor = color;
  g.shadowBlur = 10 + 8 * beat;
  g.fillStyle = '#ffe3f2';
  g.strokeText(labels, lw / 2, y);
  g.fillText(labels, lw / 2, y);
  g.restore();
}

// 吸われた経験値の行き先：あなたからたくさん吸った子ほど、足元のオーラが濃い
// 経験値の濃さが、主人公の見た目に出る（ui/densityAura.js）
function drawHeroDensityAura(g) {
  if (titleActive) return;
  const hero = exploration.hero;
  if (!hero) return;
  const bx = combat.body(hero).x;
  const feet = battleFx.toScreen(bx, hero.ty * B.tile.size + B.tile.size - 4);
  const head = battleFx.toScreen(bx, combat.head(hero).y);
  drawDensityAura(g, { x: feet.x, feetY: feet.y, headY: head.y, density: combat.expDensity(), time: clock.time, B });
}

// 濃いとき（熟れごろから）：主人公がつぶやき、近くの子が匂いに気づいて寄ってくる
const densityMood = { murmurT: 4, sniffT: 3 };
const DENSITY_MURMURS = ['（濃くなりすぎてる……次に捕まったら……）', '（体の奥が、どろっとして……熱い……）', '（だめ……今、捕まったら、ぜんぶ……）', '（匂い、きっと漏れてる……）'];
const DENSITY_SNIFFS = ['くんくん……♡ すっごく濃い匂い', 'あっちから、どろっどろの匂いがする♡', 'ねえ、そんなに濃くして……誘ってるの？♡', 'いま捕まえたら、すっごいことになりそ♡'];
function updateDensityMood(dt) {
  if (titleActive || clock.paused || combat.defeated) return;
  const A = B.densityAura;
  const tier = densityTierOf(combat.expDensity(), B);
  if (tier < A.dangerTier || combat.bound) return;
  const hero = exploration.hero;
  densityMood.murmurT -= dt;
  if (densityMood.murmurT <= 0) {
    densityMood.murmurT = A.murmurEverySec;
    const hb = combat.body(hero);
    combat.fx({ type: 'callout', x: hb.x, y: combat.head(hero).y - 70, text: DENSITY_MURMURS[Math.floor(Math.random() * DENSITY_MURMURS.length)], color: '#ff8fc4', size: 17, life: 2.2, rise: 6 });
  }
  densityMood.sniffT -= dt;
  if (densityMood.sniffT <= 0) {
    densityMood.sniffT = A.sniffEverySec;
    const near = exploration.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && exploration.map.isVisible(u.tx, u.ty)
      && Math.max(Math.abs(u.tx - hero.tx), Math.abs(u.ty - hero.ty)) <= A.sniffRange);
    const u = near[Math.floor(Math.random() * near.length)];
    if (u) {
      u.lured = true;   // 匂いをたどって、寄ってくる
      combat.speak(u, DENSITY_SNIFFS[Math.floor(Math.random() * DENSITY_SNIFFS.length)]);
      combat.emit('log', 'densityMurmur', { name: u.name });
    }
  }
}

function drawDrainAuras(g) {
  const tiers = B.drainedBy.tiers;
  const drained = save.persistent.drainedBy ?? {};
  for (const u of exploration.units) {
    if (u.kind !== 'enemy' || u.cloaked || !exploration.map.isVisible(u.tx, u.ty)) continue;   // 透明化しているあいだは出さない
    const n = drained[u.speciesId] ?? 0;
    const tier = tiers.filter((t) => n >= t).length;
    if (!tier) continue;
    const th = combat.theme(u);
    const f = battleFx.toScreen(combat.body(u).x, u.ty * B.tile.size + B.tile.size - 4);
    const beat = 0.5 + 0.5 * Math.sin(clock.time * (2 + tier) + u.id);
    g.save();
    const r = 22 + 8 * tier + 4 * beat;
    const grad = g.createRadialGradient(f.x, f.y, 2, f.x, f.y, r);
    grad.addColorStop(0, th.main);
    grad.addColorStop(1, 'rgba(184, 92, 255, 0)');
    g.globalAlpha = 0.25 + 0.15 * tier + 0.1 * beat;
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(f.x, f.y, r, r * 0.4, 0, 0, Math.PI * 2);
    g.fill();
    if (tier >= 3) {
      // あなたで育った子：小さな紫のハートが立ちのぼる
      for (let i = 0; i < 3; i++) {
        const ph = (clock.time * 0.6 + i / 3 + u.id * 0.13) % 1;
        g.globalAlpha = (1 - ph) * 0.8;
        g.fillStyle = i % 2 ? '#b85cff' : th.main;
        g.font = `bold ${10 + i * 2}px ${B.ui.fontFamily}`;
        g.textAlign = 'center';
        g.fillText('♥', f.x + Math.sin(ph * 6 + i) * 14, f.y - 20 - ph * 60);
      }
    }
    g.restore();
  }
}

// 重ね責めの紋章：同じ部位を責める子の数だけ、その部位の色のハートが回る。名前と効果を出し、パルスで光る
function drawSameAttrEmblem(g) {
  const em = sameAttrEmblem;
  const ct = combat.bound ? combat.charmTierOf() : null;
  if (!em || !ct?.tier || ct.attr !== em.attr) {
    sameAttrEmblem = null;
    return;
  }
  em.age += clock.realDtSec;
  em.flash = Math.max(0, em.flash - clock.realDtSec * 2.5);
  const color = ATTRS[em.attr]?.color ?? '#ff2d86';
  const x = B.render.logicalWidth / 2;
  const y = 122;
  const appear = Math.min(1, em.age / 0.4);
  const t = clock.time;
  const n = ct.count;
  const r = 34 + 4 * n;
  g.save();
  g.globalAlpha = appear;
  // 背の光
  const glow = g.createRadialGradient(x, y, 4, x, y, r * 2.2);
  glow.addColorStop(0, `rgba(255, 45, 134, ${0.35 + 0.4 * em.flash})`);
  glow.addColorStop(1, 'rgba(255, 45, 134, 0)');
  g.fillStyle = glow;
  g.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);
  // 回るハート（人数ぶん）
  g.font = `bold ${20 + 6 * em.flash}px ${B.ui.fontFamily}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i < n; i++) {
    const a = t * 1.6 + (i / n) * Math.PI * 2;
    g.fillStyle = i % 2 ? color : '#ff2d86';
    g.shadowColor = color;
    g.shadowBlur = 10 + 14 * em.flash;
    g.fillText('♥', x + Math.cos(a) * r, y + Math.sin(a) * r * 0.55);
  }
  g.shadowBlur = 0;
  // 輪
  g.strokeStyle = color;
  g.lineWidth = 2 + 3 * em.flash;
  g.beginPath();
  g.ellipse(x, y, r, r * 0.55, 0, 0, Math.PI * 2);
  g.stroke();
  // 名前と効果
  g.lineJoin = 'round';
  g.font = `900 ${26 + 4 * em.flash}px ${B.ui.fontFamily}`;
  g.lineWidth = 6;
  g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
  g.strokeText(`${em.name}♡`, x, y);
  g.fillStyle = '#ffe3f2';
  g.fillText(`${em.name}♡`, x, y);
  g.font = `bold 13px ${B.ui.fontFamily}`;
  g.lineWidth = 4;
  g.strokeText(`${ATTRS[em.attr]?.label}×${n}　${em.effect}`, x, y + r * 0.55 + 18);
  g.fillStyle = color;
  g.fillText(`${ATTRS[em.attr]?.label}×${n}　${em.effect}`, x, y + r * 0.55 + 18);
  g.restore();
}

// ③ 柔らかい子に吸われるたびに、画面の縁がとろけるように染まる。波打ちながら、上の縁から蜜が垂れるように広がり、離れてもしばらく残る
const softEdge = { level: 0, color: '255, 79, 163' };
function softEdgeOnPulse(soft, theme) {
  const E = B.softness.edge;
  if (soft * 100 < E.minSoft) return;
  const k = (soft * 100 - E.minSoft) / (100 - E.minSoft);   // 0〜1
  softEdge.level = Math.min(1, softEdge.level + E.gainPerPulse * (0.4 + 0.6 * k));
  const m = /^#([0-9a-f]{6})$/i.exec(theme?.main ?? '');
  if (m) softEdge.color = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)).join(', ');
}
function drawSoftEdge(g, dt) {
  const E = B.softness.edge;
  if (softEdge.level <= 0.001) { softEdge.level = 0; return; }
  softEdge.level = Math.max(0, softEdge.level - dt / (combat.bound ? E.decayBoundSec : E.decayFreeSec));
  const { logicalWidth: lw, logicalHeight: lh } = B.render;
  const t = clock.time;
  const lv = softEdge.level;
  const a = E.maxAlpha * lv;
  const c = softEdge.color;
  g.save();
  // 縁：ゆっくり波打つ
  const wave = 0.04 * Math.sin(t * 1.3) + 0.025 * Math.sin(t * 2.9 + 1);
  const grad = g.createRadialGradient(lw / 2, lh / 2, lh * (0.5 - 0.12 * lv + wave), lw / 2, lh / 2, lh * 0.92);
  grad.addColorStop(0, `rgba(${c}, 0)`);
  grad.addColorStop(1, `rgba(${c}, ${a})`);
  g.fillStyle = grad;
  g.fillRect(0, 0, lw, lh);
  // 上の縁から、蜜が垂れるように（長さは濃さしだい。ゆっくり揺れる）
  const n = 9;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * lw / n + Math.sin(t * 0.7 + i * 2.1) * 18;
    const len = lh * (0.06 + 0.16 * lv) * (0.6 + 0.4 * Math.sin(t * 0.9 + i * 1.7) ** 2);
    const w = 26 + 14 * Math.sin(i * 3.3) ** 2;
    const dg = g.createLinearGradient(0, 0, 0, len);
    dg.addColorStop(0, `rgba(${c}, ${a * 0.9})`);
    dg.addColorStop(1, `rgba(${c}, 0)`);
    g.fillStyle = dg;
    g.beginPath();
    g.moveTo(x - w / 2, 0);
    g.quadraticCurveTo(x - w * 0.35, len * 0.7, x, len);
    g.quadraticCurveTo(x + w * 0.35, len * 0.7, x + w / 2, 0);
    g.closePath();
    g.fill();
  }
  g.restore();
}

// 自分から押し付けている間：画面のふちが、鼓動に合わせてピンクに脈打つ（離れられなくなると濃く）
function drawSelfPressVignette(g) {
  if (!combat.bound) {
    boundCharm.press = 0;
    return;
  }
  const k = boundCharm.press ?? 0;
  if (k <= 0.01) return;
  const { logicalWidth: lw, logicalHeight: lh } = B.render;
  const locked = Boolean(combat.bound?.selfLocked);
  const beat = Math.pow(Math.max(0, Math.sin(clock.time * (locked ? 9 : 6.5))), 3);
  const kick = boundCharm.pressKick ?? 0;
  g.save();
  const grad = g.createRadialGradient(lw / 2, lh / 2, lh * (0.42 - 0.08 * kick), lw / 2, lh / 2, lh * 0.95);
  grad.addColorStop(0, 'rgba(255, 45, 134, 0)');
  grad.addColorStop(1, `rgba(255, 45, 134, ${(0.28 + 0.2 * beat + 0.18 * kick + (locked ? 0.15 : 0)) * k})`);
  g.fillStyle = grad;
  g.fillRect(0, 0, lw, lh);
  // 画面中央に、うっすら「自分から……」
  g.globalAlpha = (0.25 + 0.35 * beat) * k;
  g.font = `900 ${46 + 10 * kick}px ${B.ui.fontFamily}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffd6ec';
  g.fillText(locked ? '……もう、離れられない' : '自分から……♡', lw / 2, lh * 0.22);
  g.restore();
}

// おかわりの誘い：画面の下に、誘いの言葉と答え方。中央に大きなハートが脈打つ
let encoreHits = [];
function drawEncore(g) {
  const enc = combat.encore;
  encoreHits = [];
  if (!enc) return;
  const theme = combat.theme(enc.unit);
  const { logicalWidth: lw, logicalHeight: lh } = B.render;
  const left = Math.max(0, 1 - enc.age / enc.timeoutSec);
  const appear = Math.min(1, enc.age / 0.3);
  const beat = Math.pow(Math.max(0, Math.sin(clock.time * 6)), 3);
  g.save();
  g.globalAlpha = appear;
  // 画面のふちが甘く染まり、中央に大きなハート
  const vig = g.createRadialGradient(lw / 2, lh / 2, lh * 0.35, lw / 2, lh / 2, lh * 0.95);
  vig.addColorStop(0, 'rgba(255, 79, 163, 0)');
  vig.addColorStop(1, `rgba(255, 79, 163, ${0.25 + 0.15 * beat})`);
  g.fillStyle = vig;
  g.fillRect(0, 0, lw, lh);
  g.textBaseline = 'middle';
  // 枠
  const w = 640;
  const h = 96;
  const x = (lw - w) / 2;
  const y = lh - 230;
  g.fillStyle = 'rgba(30, 6, 30, 0.9)';
  g.beginPath();
  g.roundRect(x, y, w, h, 14);
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = theme.main;
  g.shadowColor = theme.main;
  g.shadowBlur = 14 + 10 * beat;
  g.stroke();
  g.shadowBlur = 0;
  g.textAlign = 'left';
  g.font = `bold 13px ${B.ui.fontFamily}`;
  g.fillStyle = theme.glow;
  g.fillText(`♡ ${enc.unit.name}の、おかわりの誘い`, x + 16, y + 16);
  g.font = `bold 18px ${B.ui.fontFamily}`;
  g.fillStyle = '#fff0f7';
  g.fillText(`「${enc.line}」`, x + 16, y + 44, w - 32);
  g.font = `bold 15px ${B.ui.fontFamily}`;
  const mp = input.pointer;
  const answers = [['accept', '1 もう一回……♡', '#ff4fa3', x + 16], ['refuse', '2 離れる', '#d9c6e6', x + 190]];
  for (const [answer, label, color, ax] of answers) {
    const tw = g.measureText(label).width;
    const r = { answer, x: ax - 6, y: y + 62, w: tw + 12, h: 24 };
    encoreHits.push(r);
    const hover = mp.x >= r.x && mp.x <= r.x + r.w && mp.y >= r.y && mp.y <= r.y + r.h;
    g.fillStyle = hover ? 'rgba(255, 79, 163, 0.35)' : 'rgba(255, 255, 255, 0.08)';
    g.beginPath();
    g.roundRect(r.x, r.y, r.w, r.h, 7);
    g.fill();
    g.fillStyle = color;
    g.fillText(label, ax, y + 74);
  }
  g.fillStyle = 'rgba(0, 0, 0, 0.6)';
  g.fillRect(x + w - 166, y + 68, 150, 10);
  g.fillStyle = theme.main;
  g.fillRect(x + w - 166, y + 68, 150 * left, 10);
  g.font = `11px ${B.ui.fontFamily}`;
  g.fillStyle = '#cbbbd0';
  g.fillText('答えないと……', x + w - 166, y + 88);
  g.restore();
}


// マウスの位置（論理座標）→ マス。キャラの絵（足元より上）を押しても、そのキャラのマスにする
function tileAtPointer(x, y) {
  const T = B.tile.size;
  let best = null;
  for (const u of exploration.units) {
    if (u === exploration.hero || !exploration.map.isVisible(u.tx, u.ty)) continue;
    const f = battleFx.toScreen(u.tx * T + T / 2, u.ty * T + T);
    if (x >= f.x - T * 0.4 && x <= f.x + T * 0.4 && y >= f.y - B.tile.spriteH * 0.9 && y <= f.y) {
      if (!best || f.y > best.fy) best = { tx: u.tx, ty: u.ty, fy: f.y };
    }
  }
  if (best) return best;
  const o = battleFx.toScreen(0, 0);
  return { tx: Math.floor((x - o.x) / T), ty: Math.floor((y - o.y) / T) };
}

// 自分のターン（接敵中）：いま攻撃できるマスを緑で示す（剣は正面と斜め前の 3 マス、拳は正面）
function drawAttackTiles(g) {
  if (titleActive || !canExplore() || exploration.phaseBusy() || combat.bound || combat.defeated) return;
  if (!exploration.engaged()) return;
  const hero = exploration.hero;
  const T = B.tile.size;
  const tiles = combat.attackTiles(hero.dir.dx, hero.dir.dy);
  const pulse = 0.5 + 0.5 * Math.sin(clock.time * 5);
  g.save();
  const previews = [];
  for (const t of tiles) {
    if (!exploration.map.isWalkable(t.tx, t.ty) && !exploration.unitAt(t.tx, t.ty)) continue;
    const u = exploration.unitAt(t.tx, t.ty);
    const foe = u?.kind === 'enemy';
    if (foe && u.hp > 0 && exploration.map.isVisible(t.tx, t.ty)) previews.push({ u, t });
    const s = battleFx.toScreen(t.tx * T, t.ty * T);
    g.globalAlpha = foe ? 0.32 + 0.18 * pulse : 0.16;
    g.fillStyle = foe ? '#4dff88' : '#7dffaa';
    g.beginPath();
    g.roundRect(s.x + 4, s.y + 4, T - 8, T - 8, 8);
    g.fill();
    g.globalAlpha = foe ? 0.9 : 0.45;
    g.lineWidth = foe ? 2.5 : 1.5;
    g.strokeStyle = '#3dff7a';
    g.stroke();
  }
  g.restore();
  // 予想ダメージと、さわり率（拳）：攻撃できる子のマスの下に
  for (const { u, t } of previews) drawAttackPreview(g, u, battleFx.toScreen(t.tx * T, t.ty * T), T);
}

// 攻撃できる子に添える札：「⚔ 予想 120〜150」「♡ さわり 5%」（倒せそうなら「撃破」）
function drawAttackPreview(g, u, s, T) {
  const pv = combat.damagePreview(u);
  if (!pv) return;
  const touch = combat.touchRateFor(u);
  const lines = [{ text: `⚔ ${pv.min}〜${pv.max}${pv.kill ? ' 撃破' : ''}`, color: pv.kill ? '#ffe066' : '#ffffff' }];
  if (touch != null) lines.push({ text: `♡ さわり ${Math.round(touch * 100)}%`, color: touch >= 0.08 ? '#ff4f9a' : '#ffb3d9' });
  g.save();
  g.font = `bold 12px ${B.ui.fontFamily}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const w = Math.max(...lines.map((l) => g.measureText(l.text).width)) + 12;
  const h = lines.length * 15 + 6;
  const x = s.x + T / 2;
  const y = s.y + T + 2;
  g.globalAlpha = 0.9;
  g.fillStyle = 'rgba(10, 30, 18, 0.82)';
  g.strokeStyle = '#3dff7a';
  g.lineWidth = 1.2;
  g.beginPath();
  g.roundRect(x - w / 2, y, w, h, 6);
  g.fill();
  g.stroke();
  g.globalAlpha = 1;
  lines.forEach((l, i) => {
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    g.strokeText(l.text, x, y + 10 + i * 15);
    g.fillStyle = l.color;
    g.fillText(l.text, x, y + 10 + i * 15);
  });
  g.restore();
}

// 「自分のターン」「連撃！」の表示
function drawTurnBanner(g) {
  const sec = exploration.turnBannerSec ?? 0;
  if (sec <= 0 || titleActive) return;
  const total = B.turn.bannerSec;
  const t = 1 - sec / total;
  const a = Math.min(1, t / 0.15, sec / 0.25);
  const { logicalWidth: lw } = B.render;
  const y = 150;
  const combo = (exploration.turnLabel ?? '').startsWith('連撃');
  g.save();
  g.globalAlpha = a;
  const grad = g.createLinearGradient(0, y - 26, 0, y + 26);
  grad.addColorStop(0, combo ? 'rgba(90, 60, 0, 0)' : 'rgba(0, 60, 30, 0)');
  grad.addColorStop(0.5, combo ? 'rgba(90, 60, 0, 0.75)' : 'rgba(0, 60, 30, 0.75)');
  grad.addColorStop(1, combo ? 'rgba(90, 60, 0, 0)' : 'rgba(0, 60, 30, 0)');
  g.fillStyle = grad;
  g.fillRect(0, y - 26, lw, 52);
  g.font = `900 ${30 + 6 * Math.max(0, 1 - t * 4)}px ${B.ui.fontFamily}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 6;
  g.strokeStyle = 'rgba(0, 20, 10, 0.9)';
  const text = exploration.turnLabel ?? '自分のターン';
  g.strokeText(text, lw / 2, y);
  g.fillStyle = combo ? '#ffe066' : '#7dffaa';
  g.fillText(text, lw / 2, y);
  g.restore();
}

// マウスの下のマスを、ハートの枠で示す（敵なら攻撃、行商ちゃんなら話す、遠くなら歩く）
function drawPointerTile(g) {
  if (titleActive || !canExplore() || exploration.phaseBusy()) return;
  const p = input.pointer;
  const { logicalWidth: lw, logicalHeight: lh } = B.render;
  if (p.x <= 0 || p.y <= 0 || p.x >= lw || p.y >= lh) return;
  const tile = tileAtPointer(p.x, p.y);
  const map = exploration.map;
  if (tile.tx < 0 || tile.ty < 0 || tile.tx >= map.w || tile.ty >= map.h) return;
  if (!map.explored[tile.ty * map.w + tile.tx]) return;
  const hero = exploration.hero;
  const unit = exploration.unitAt(tile.tx, tile.ty);
  const self = tile.tx === hero.tx && tile.ty === hero.ty;
  if (!self && !map.isWalkable(tile.tx, tile.ty)) return;
  const d = Math.max(Math.abs(tile.tx - hero.tx), Math.abs(tile.ty - hero.ty));
  let label = '';
  let color = '#ffd6ec';
  if (self) label = exploration.onStairs ? '階段を降りる' : '足踏み';
  else if (unit?.kind === 'enemy') {
    label = combat.gaze.locked && combat.gaze.target === unit ? '目が離せない……' : `${d === 1 ? '攻撃' : '近づく'}（Shift＋右クリックで調べる）`;
    color = PINK_HOVER;
    drawGazeRing(g, unit);
  }
  else if (unit?.kind === 'npc') { label = d === 1 ? '話す' : '近づく'; color = '#ffd36b'; }
  else if (exploration.travel && exploration.travel.tx === tile.tx && exploration.travel.ty === tile.ty) label = '移動中';
  const T = B.tile.size;
  const s = battleFx.toScreen(tile.tx * T, tile.ty * T);
  const pulse = 0.55 + 0.25 * Math.sin(clock.time * 6);
  g.save();
  g.lineWidth = 2.5;
  g.strokeStyle = color;
  g.globalAlpha = pulse;
  g.shadowColor = color;
  g.shadowBlur = 10;
  g.beginPath();
  g.roundRect(s.x + 3, s.y + 3, T - 6, T - 6, 10);
  g.stroke();
  g.globalAlpha = 1;
  g.shadowBlur = 0;
  if (label) {
    g.font = `bold 12px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
    g.strokeText(`♡ ${label}`, s.x + T / 2, s.y + T - 10);
    g.fillStyle = color;
    g.fillText(`♡ ${label}`, s.x + T / 2, s.y + T - 10);
  }
  g.restore();
}
const PINK_HOVER = '#ff4fa3';

// 見つめている敵の頭上に、溜まっていく輪（満ちると「目が離せない」）
function drawGazeRing(g, unit) {
  const gz = combat.gaze;
  if (gz.target !== unit || gz.sec <= 0) return;
  const th = combat.theme(unit);
  const h = battleFx.toScreen(combat.body(unit).x, combat.head(unit).y - 30);
  const k = Math.min(1, gz.sec / B.gaze.startSec);
  const beat = 0.5 + 0.5 * Math.sin(clock.time * (6 + 6 * gz.intensity()));
  g.save();
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(0, 0, 0, 0.5)';
  g.beginPath();
  g.arc(h.x, h.y, 11, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = th.main;
  g.shadowColor = th.main;
  g.shadowBlur = 8 + 8 * beat;
  g.beginPath();
  g.arc(h.x, h.y, 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
  g.stroke();
  g.font = `bold ${gz.locked ? 14 + 3 * beat : 12}px ${B.ui.fontFamily}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = gz.locked ? th.main : '#ffd6ec';
  g.fillText('♥', h.x, h.y + 1);
  g.restore();
}


// ずるっこ悪魔ちゃんの罠：足元に、脈打つハートの魔法陣（見えているマスだけ）
// 特別な階のマス：カジノのルーレット（金の輪と、回る星）・必殺技の印（金のハート）
// 繁華街：夕暮れから夜へ、画面が紫に沈んでいく（夜はネオンの桃色が縁ににじむ）
function drawNightTint(g) {
  drawDreamTint(g);
  const n = exploration.night;
  if (!n) return;
  const k = n.fallen ? 1 : Math.min(1, n.turns / Math.max(1, n.at));
  const w = B.render.logicalWidth;
  const h = B.render.logicalHeight;
  g.save();
  g.globalAlpha = 0.08 + 0.17 * k;
  g.fillStyle = '#1a0630';
  g.fillRect(0, 0, w, h);
  if (n.fallen) {
    const grad = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    grad.addColorStop(0, 'rgba(255, 95, 210, 0)');
    grad.addColorStop(1, 'rgba(255, 95, 210, 0.22)');
    g.globalAlpha = 0.8 + 0.2 * Math.sin(clock.time * 1.5);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }
  g.restore();
}

// 夢魔の寝室：夢が深い（経験値が濃い）ほど、画面がとろけて、縁から桃色がにじむ
function drawDreamTint(g) {
  if (!exploration.dream) return;
  const k = exploration.dreamDepth();
  const w = B.render.logicalWidth;
  const h = B.render.logicalHeight;
  const t = clock.time;
  g.save();
  g.globalAlpha = 0.1 + 0.25 * k;
  g.fillStyle = '#2a0838';
  g.fillRect(0, 0, w, h);
  const grad = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * (0.45 - 0.2 * k), w / 2, h / 2, Math.max(w, h) * 0.7);
  grad.addColorStop(0, 'rgba(255, 140, 230, 0)');
  grad.addColorStop(1, `rgba(255, 140, 230, ${(0.15 + 0.35 * k).toFixed(3)})`);
  g.globalAlpha = 0.85 + 0.15 * Math.sin(t * (1 + k * 2));
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  // とろけるしずく（深いほど多い）
  const n = Math.round(4 + 14 * k);
  for (let i = 0; i < n; i++) {
    const p = (t * (0.08 + 0.02 * (i % 4)) + i * 0.37) % 1;
    const x = ((i * 157) % w);
    g.globalAlpha = (0.15 + 0.25 * k) * (1 - p);
    g.fillStyle = i % 2 ? '#ff9de0' : '#c99bff';
    g.beginPath();
    g.ellipse(x, p * h * 0.35, 3 + k * 3, 8 + p * 20, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

// 客引きの頭上の札
function drawToutMarks(g) {
  const T = B.tile.size;
  g.save();
  for (const u of exploration.units) {
    if (!u.tout || u.tout.done || !exploration.map.isVisible(u.tx, u.ty)) continue;
    const p = battleFx.toScreen(u.tx * T + T / 2, u.ty * T - 70);
    const bob = Math.sin(clock.time * 3 + u.id) * 3;
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const text = '♥ 寄っていかない？';
    const tw = g.measureText(text).width + 16;
    g.fillStyle = 'rgba(40, 6, 40, 0.88)';
    g.strokeStyle = '#ff5fd2';
    g.lineWidth = 1.5;
    g.shadowColor = '#ff5fd2';
    g.shadowBlur = 8;
    g.beginPath();
    g.roundRect(p.x - tw / 2, p.y - 11 + bob, tw, 22, 11);
    g.fill();
    g.stroke();
    g.shadowBlur = 0;
    g.fillStyle = '#ffd6f2';
    g.fillText(text, p.x, p.y + bob);
  }
  g.restore();
}

// 見えている床のトラップ（罠見の水晶で見えたもの）：床に光る円と 1 文字（良い効果は水色の縁、悪い効果はピンクの縁）
function drawFloorTraps(g) {
  const list = (exploration.floorTraps ?? []).filter((t) => t.revealed);
  if (!list.length) return;
  const T = B.tile.size;
  const t = clock.time;
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const k of list) {
    if (!exploration.map.isVisible(k.x, k.y)) continue;
    const def = FLOOR_TRAPS[k.id];
    if (!def) continue;
    const p = battleFx.toScreen(k.x * T + T / 2, k.y * T + T / 2);
    const edge = def.good ? '#9fe3ff' : '#ff4fa3';
    g.globalAlpha = 0.28 + 0.1 * Math.sin(t * 3 + k.x);
    g.fillStyle = def.color;
    g.beginPath();
    g.ellipse(p.x, p.y + 8, T * 0.38, T * 0.2, 0, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 0.9;
    g.strokeStyle = edge;
    g.lineWidth = 2;
    g.setLineDash([4, 3]);
    g.stroke();
    g.setLineDash([]);
    g.font = `bold 15px ${B.ui.fontFamily}`;
    g.fillStyle = edge;
    g.shadowColor = edge;
    g.shadowBlur = 8;
    g.fillText(def.icon, p.x, p.y + 6);
    g.shadowBlur = 0;
  }
  g.restore();
}

// 床に落ちている物：お金（金色の粒）と装備（ふわふわ浮かぶ札）
const RELIC_COLOR = '#d9a6ff';
function drawPickups(g) {
  const list = exploration.pickups ?? [];
  if (!list.length) return;
  const T = B.tile.size;
  const t = clock.time;
  g.save();
  for (const pk of list) {
    if (!exploration.map.isVisible(pk.x, pk.y)) continue;
    const p = battleFx.toScreen(pk.x * T + T / 2, pk.y * T + T - 14);
    const bob = Math.sin(t * 3 + pk.x * 1.7) * 3;
    if (pk.kind === 'gold') {
      g.save();
      g.shadowColor = '#ffd36b';
      g.shadowBlur = 10;
      for (let i = 0; i < 3; i++) {
        g.fillStyle = i === 1 ? '#fff0a8' : '#ffc94a';
        g.beginPath();
        g.ellipse(p.x - 8 + i * 8, p.y - 4 - (i === 1 ? 5 : 0) + bob * 0.3, 6, 4, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
      continue;
    }
    const rare = pk.kind === 'weapon';
    const chest = pk.kind === 'chest';
    const arm = pk.kind === 'weaponItem';
    const color = chest ? (pk.item?.tier === 'gold' ? '#7ff0ff' : RELIC_COLOR) : rare || arm ? '#ffd36b' : '#9fe3ff';
    const glyph = chest ? '宝' : rare ? '砥' : arm ? '武' : '防';
    const y = p.y - 22 + bob;
    g.save();
    g.globalAlpha = 0.35;
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(p.x, p.y, 16, 6, 0, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
    g.shadowColor = color;
    g.shadowBlur = 12 + 6 * Math.sin(t * 4);
    g.fillStyle = 'rgba(30, 14, 36, 0.92)';
    g.strokeStyle = color;
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(p.x - 13, y - 13, 26, 26, 7);
    g.fill();
    g.stroke();
    g.shadowBlur = 0;
    g.font = `bold 15px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.fillText(glyph, p.x, y + 1);
    if (rare && pk.item.plus) {
      g.font = `bold 10px ${B.ui.fontFamily}`;
      g.fillStyle = '#ffffff';
      g.fillText(`+${pk.item.plus}`, p.x + 13, y - 12);
    }
    g.restore();
  }
  g.restore();
}

function drawSpecialTiles(g) {
  const tiles = exploration.specialTiles ?? [];
  if (!tiles.length) return;
  const T = B.tile.size;
  const t = clock.time;
  g.save();
  for (const tile of tiles) {
    if (!exploration.map.explored[tile.y * exploration.map.w + tile.x]) continue;
    const p = battleFx.toScreen(tile.x * T + T / 2, tile.y * T + T - 10);
    if (tile.kind === 'fakeExit') continue;   // 偽の出口は、本物と同じ見た目（dungeonView が描く）
    if (tile.kind === 'wake') {
      // 目覚めのしるし：鈴のような光
      const vis = exploration.map.isVisible(tile.x, tile.y);
      const bob = Math.sin(t * 3 + tile.x) * 4;
      g.save();
      g.globalAlpha = vis ? 1 : 0.4;
      g.shadowColor = '#fff6c8';
      g.shadowBlur = 16 + 6 * Math.sin(t * 4);
      const glow = g.createRadialGradient(p.x, p.y - 26 + bob, 2, p.x, p.y - 26 + bob, 26);
      glow.addColorStop(0, 'rgba(255, 246, 200, 0.85)');
      glow.addColorStop(1, 'rgba(255, 246, 200, 0)');
      g.fillStyle = glow;
      g.beginPath();
      g.arc(p.x, p.y - 26 + bob, 26, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff6c8';
      g.font = `bold 34px ${B.ui.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('✧', p.x, p.y - 26 + bob);
      g.restore();
      continue;
    }
    if (tile.kind === 'soulScent') {
      // 魂の残り香：その子の色の、ゆらめく甘い霧とハート（期限が近いほど薄く）
      const vis = exploration.map.isVisible(tile.x, tile.y);
      const left = Math.max(0, Math.min(1, ((tile.untilTurn ?? 0) - exploration.turnCount) / (B.elite.traits.soulScent.turns || 1)));
      const bob = Math.sin(t * 2.5 + tile.x + tile.y) * 3;
      g.save();
      g.globalAlpha = (vis ? 0.75 : 0.3) * (0.35 + 0.65 * left);
      const glow = g.createRadialGradient(p.x, p.y - 10, 2, p.x, p.y - 10, 26);
      glow.addColorStop(0, tile.color ?? '#ff7ac0');
      glow.addColorStop(1, 'rgba(255, 122, 192, 0)');
      g.fillStyle = glow;
      g.beginPath();
      g.ellipse(p.x, p.y - 8, 26, 14, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = tile.color ?? '#ff7ac0';
      g.font = `bold 16px ${B.ui.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('♡', p.x, p.y - 22 + bob);
      g.restore();
      continue;
    }
    if (tile.kind === 'altar') {
      // 祭壇：白い光の柱と、浮かぶ眼のしるし
      const vis = exploration.map.isVisible(tile.x, tile.y);
      const bob = Math.sin(t * 2 + tile.x) * 3;
      g.save();
      g.globalAlpha = vis ? 1 : 0.4;
      g.fillStyle = 'rgba(60, 40, 70, 0.95)';
      g.strokeStyle = '#fff6c8';
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(p.x - 16, p.y - 18, 32, 18, 4);
      g.fill();
      g.stroke();
      const glow = g.createLinearGradient(p.x, p.y - 80, p.x, p.y - 18);
      glow.addColorStop(0, 'rgba(255, 246, 200, 0)');
      glow.addColorStop(1, `rgba(255, 246, 200, ${0.35 + 0.15 * Math.sin(t * 3)})`);
      g.fillStyle = glow;
      g.fillRect(p.x - 12, p.y - 80, 24, 62);
      g.shadowColor = '#fff6c8';
      g.shadowBlur = 14;
      g.fillStyle = '#fff6c8';
      g.font = `bold 22px ${B.ui.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('◉', p.x, p.y - 40 + bob);
      g.restore();
      continue;
    }
    if (tile.kind === 'neon') {
      // ネオン看板：立て看板に、部位の名前とハート。ゆらめく
      const vis = exploration.map.isVisible(tile.x, tile.y);
      const label = { mouth: '口', bust: '胸', hip: '尻', foot: '足', hand: '手' }[tile.attr] ?? '♥';
      const c = { mouth: '#ff5fd2', bust: '#ff8fe0', hip: '#b46bff', foot: '#7f9cff', hand: '#ffd36b' }[tile.attr] ?? '#ff5fd2';
      const flick = 0.75 + 0.25 * Math.sin(t * 5 + tile.x * 2) * (Math.sin(t * 13 + tile.y) > 0.9 ? 0.2 : 1);
      g.save();
      g.globalAlpha = vis ? flick : 0.35;
      g.fillStyle = 'rgba(20, 6, 26, 0.9)';
      g.strokeStyle = c;
      g.lineWidth = 3;
      g.shadowColor = c;
      g.shadowBlur = 14;
      g.beginPath();
      g.roundRect(p.x - 22, p.y - 46, 44, 34, 8);
      g.fill();
      g.stroke();
      g.shadowBlur = 8;
      g.fillStyle = c;
      g.font = `bold 16px ${B.ui.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(`♥${label}`, p.x, p.y - 29);
      g.fillRect(p.x - 2, p.y - 12, 4, 10);
      g.restore();
      continue;
    }
    const pulse = 0.55 + 0.45 * Math.sin(t * 4 + tile.x);
    const color = tile.kind === 'roulette' ? '#ffd36b' : '#ffcf4f';
    g.save();
    g.translate(p.x, p.y);
    g.scale(1, 0.42);
    g.globalAlpha = exploration.map.isVisible(tile.x, tile.y) ? 0.5 + 0.35 * pulse : 0.3;
    g.strokeStyle = color;
    g.lineWidth = 3;
    g.shadowColor = color;
    g.shadowBlur = 12;
    g.beginPath();
    g.arc(0, 0, 24, 0, Math.PI * 2);
    g.stroke();
    if (tile.kind === 'roulette') {
      g.rotate(t * 2);
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? '#ff4fa3' : '#ffd36b';
        g.beginPath();
        g.moveTo(0, 0);
        g.arc(0, 0, 18, (i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2);
        g.closePath();
        g.globalAlpha *= 0.9;
        g.fill();
      }
    } else {
      g.setLineDash([6, 4]);
      g.lineDashOffset = -t * 20;
      g.beginPath();
      g.arc(0, 0, 30, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = color;
      g.font = 'bold 22px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('♥', 0, 0);
    }
    g.restore();
  }
  g.restore();
}

// 予告のマス（2026-11-23。combat.warnTile）：床に光る印と、ひとこと
function drawWarnTiles(g) {
  if (titleActive || !exploration.map || exploration.base) return;
  const list = combat.activeWarnTiles?.() ?? [];
  if (!list.length) return;
  const T = B.tile.size;
  const pulse = 0.5 + 0.5 * Math.sin(clock.time * 7);
  g.save();
  g.font = `bold 13px ${B.ui.fontFamily}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const t of list) {
    const s = battleFx.toScreen(t.x * T, t.y * T);
    g.globalAlpha = 0.25 + 0.3 * pulse;
    g.fillStyle = t.color;
    g.beginPath();
    g.roundRect?.(s.x + 3, s.y + 3, T - 6, T - 6, 8);
    g.fill();
    g.globalAlpha = 0.6 + 0.4 * pulse;
    g.strokeStyle = t.color;
    g.lineWidth = 3;
    g.stroke();
    if (t.label) {
      g.globalAlpha = 1;
      g.fillStyle = '#ffffff';
      g.fillText(t.label, s.x + T / 2, s.y + T / 2);
    }
  }
  g.restore();
}

// 主人公の頭の上の札（2026-11-23。data/stage1Rework.js の HERO_BADGES）：女の子の内部値（唇の印・カモ度・審判まで など）
function drawHeroBadges(g) {
  if (titleActive || !exploration.map || exploration.base) return;
  const run = save.currentRun;
  const meters = run.girlMeters ?? {};
  const here = new Set(exploration.units.filter((u) => u.kind === 'enemy' && u.hp > 0).map((u) => u.speciesId));
  const list = HERO_BADGES.filter((b) => here.has(b.species) && (b.show ? b.show(run) : (meters[b.key] ?? 0) > 0));
  // 果てる宣言（メイドさん など）：あと何回か・抗った回数を、いちばん上に
  const d = combat.declare;
  if (d) list.unshift({ label: '宣言', color: d.color ?? '#9fe3ff', count: true, declare: d, max: () => d.max });
  const sealLeft = combat.heroSealed?.() ?? 0;   // お尻の封印
  if (sealLeft) list.unshift({ label: '封印', color: run.heroSeal.color ?? '#7755ff', seal: { left: sealLeft, items: run.heroSeal.items }, max: () => sealLeft });
  if (!list.length) return;
  const hero = exploration.hero;
  const T = B.tile.size;
  const top = battleFx.toScreen(combat.body(hero).x, hero.ty * T - T * 0.55);
  g.save();
  g.font = `bold 13px ${B.ui.fontFamily}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  list.slice(0, 4).forEach((b, i) => {
    const v = b.declare ? b.declare.left : b.seal ? b.seal.left : meters[b.key] ?? 0;
    const max = b.max(B);
    const full = b.seal ? true : b.declare ? v <= 1 : b.countdown ? v <= 1 : v >= max;
    const text = b.seal ? `🔒 封印：${b.seal.items ? 'スキル・アイテム' : 'スキル'}（あと ${v}）` : b.declare ? `宣言：あと ${v} 回（抗い ${b.declare.resist}/${b.declare.need}）` : b.count ? `${b.label} ${Math.floor(v)}${b.countdown ? '' : `/${max}`}` : full && b.full ? b.full : `${b.label} ${Math.round(v)}`;
    const w = Math.max(70, g.measureText(text).width + 18);
    const x = top.x - w / 2;
    const y = top.y - 22 * (i + 1);
    const pulse = full ? 0.6 + 0.4 * Math.sin(clock.time * 6) : 1;
    g.globalAlpha = 0.9;
    g.fillStyle = 'rgba(24, 8, 30, 0.82)';
    g.beginPath();
    g.roundRect?.(x, y - 9, w, 18, 9);
    g.fill();
    g.strokeStyle = b.color;
    g.lineWidth = full ? 2.5 : 1.5;
    g.globalAlpha = pulse;
    g.stroke();
    // 満ちぐあい（数えるものは、残りの少なさ）
    const k = b.countdown || b.declare ? 1 - v / max : Math.min(1, v / max);
    g.globalAlpha = 0.35;
    g.fillStyle = b.color;
    g.fillRect(x + 3, y + 5, (w - 6) * k, 2);
    g.globalAlpha = 1;
    g.fillStyle = full ? b.color : '#ffe9f4';
    g.fillText(text, top.x, y);
  });
  g.restore();
}

// 夕暮れの野ばら：日が傾くほど、橙から紫に染まり、主人公のまわりだけが明るい
function drawDusk(g) {
  const map = exploration.map;
  if (titleActive || map?.duskR == null || map.theme?.id !== 'duskRoses') return;
  const k = map.duskK ?? 0;
  const hero = exploration.hero;
  const T = B.tile.size;
  const c = battleFx.toScreen(combat.body(hero).x, hero.ty * T + T / 2);
  const W = B.render.logicalWidth;
  const H = B.render.logicalHeight;
  g.save();
  // 空の色：橙 → 茜 → 紫
  const tint = k < 0.5 ? `rgba(255, ${Math.round(150 - 80 * k * 2)}, 70, ${0.08 + 0.12 * k * 2})` : `rgba(${Math.round(255 - 140 * (k - 0.5) * 2)}, 70, ${Math.round(70 + 110 * (k - 0.5) * 2)}, ${0.2 + 0.1 * (k - 0.5) * 2})`;
  g.fillStyle = tint;
  g.fillRect(0, 0, W, H);
  if (k > 0.2) {
    const r = map.duskR * T;
    const grad = g.createRadialGradient(c.x, c.y, r * 0.6, c.x, c.y, r * 1.6);
    grad.addColorStop(0, 'rgba(20, 4, 30, 0)');
    grad.addColorStop(1, `rgba(20, 4, 30, ${(0.85 * (k - 0.2)) / 0.8})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
  }
  g.restore();
}

// 暗闇の階：主人公のまわりだけ見える
function drawDarkness(g) {
  if (titleActive || exploration.map?.theme?.id !== 'darkness') return;
  const hero = exploration.hero;
  const T = B.tile.size;
  const c = battleFx.toScreen(combat.body(hero).x, hero.ty * T + T / 2);
  const r = B.floorThemes.themes.darkness.fovRadius * T;
  const grad = g.createRadialGradient(c.x, c.y, r * 0.55, c.x, c.y, r * 1.5);
  grad.addColorStop(0, 'rgba(8, 0, 14, 0)');
  grad.addColorStop(1, 'rgba(8, 0, 14, 0.92)');
  g.save();
  g.fillStyle = grad;
  g.fillRect(0, 0, B.render.logicalWidth, B.render.logicalHeight);
  g.restore();
}

// 視界を奪う（夢の霧）：主人公のまわりだけが見え、外側は桃色の霧に沈む（ふわふわ揺れる）
function drawDreamFog(g) {
  const dazzled = false;   // 目がくらむ（白い霧）は外した。夢の霧だけ
  if (titleActive || (!combat.conditions.has('dreamFog') && !dazzled)) return;
  const hero = exploration.hero;
  const T = B.tile.size;
  const c = battleFx.toScreen(combat.body(hero).x, hero.ty * T + T / 2);
  const t = clock.time;
  const r = T * (B.skillTypes.fog.radius + 0.25 * Math.sin(t * 1.3));
  const grad = g.createRadialGradient(c.x, c.y, r * 0.5, c.x, c.y, r * 1.6);
  grad.addColorStop(0, dazzled ? 'rgba(255, 250, 235, 0)' : 'rgba(255, 170, 220, 0)');
  grad.addColorStop(0.6, dazzled ? 'rgba(255, 245, 220, 0.6)' : 'rgba(255, 140, 205, 0.55)');
  grad.addColorStop(1, dazzled ? 'rgba(255, 236, 200, 0.94)' : 'rgba(120, 40, 110, 0.93)');
  g.save();
  g.fillStyle = grad;
  g.fillRect(0, 0, B.render.logicalWidth, B.render.logicalHeight);
  // 漂うハートの泡
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + t * 0.15;
    const rr = r * (1.25 + 0.25 * Math.sin(t * 0.7 + i));
    g.globalAlpha = 0.35 + 0.25 * Math.sin(t * 2 + i);
    g.fillStyle = i % 2 ? '#ffd6ec' : '#ff9fd0';
    g.beginPath();
    g.arc(c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr * 0.7, 3 + (i % 3), 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawTraps(g) {
  const traps = exploration.traps ?? [];
  if (!traps.length) return;
  const T = B.tile.size;
  const t = clock.time;
  g.save();
  for (const trap of traps) {
    if (!exploration.map.isVisible(trap.x, trap.y)) continue;
    const p = battleFx.toScreen(trap.x * T + T / 2, trap.y * T + T - 10);
    const pulse = 0.55 + 0.45 * Math.sin(t * 4 + trap.x);
    g.save();
    g.translate(p.x, p.y);
    g.scale(1, 0.42);
    g.globalAlpha = 0.35 + 0.35 * pulse;
    g.strokeStyle = trap.color;
    g.lineWidth = 3;
    g.shadowColor = trap.color;
    g.shadowBlur = 10;
    g.beginPath();
    g.arc(0, 0, 22, 0, Math.PI * 2);
    g.stroke();
    g.rotate(t * 1.5);
    g.beginPath();
    g.moveTo(0, 9);
    g.bezierCurveTo(-14, 0, -10, -11, 0, -4);
    g.bezierCurveTo(10, -11, 14, 0, 0, 9);
    g.stroke();
    g.restore();
  }
  g.restore();
}

// 敵どうしの絆：二人の間に、ハートのゲージと残り秒数。完遂した二人は、ハートの糸でつながって見える
function drawPairBonds(g) {
  const bonds = combat.bonds;
  const t = clock.time;
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const pair of bonds.active) {
    if (!exploration.map.isVisible(pair.a.tx, pair.a.ty) && !exploration.map.isVisible(pair.b.tx, pair.b.ty)) continue;
    const mid = bonds.mid(pair);
    const p = battleFx.toScreen(mid.x, mid.y - 112);
    const k = bonds.progress(pair);
    const ta = combat.theme(pair.a);
    const tb = combat.theme(pair.b);
    const beat = 1 + 0.08 * Math.pow(Math.max(0, Math.sin(t * (4 + 4 * k))), 4);
    const r = 17 * beat;
    // ハートの外枠と、下から満ちていく中身
    const heart = () => {
      g.beginPath();
      g.moveTo(0, r * 0.9);
      g.bezierCurveTo(-r * 0.2, r * 0.7, -r * 1.1, r * 0.1, -r * 1.05, -r * 0.35);
      g.bezierCurveTo(-r * 1.0, -r * 1.0, -r * 0.2, -r * 1.05, 0, -r * 0.45);
      g.bezierCurveTo(r * 0.2, -r * 1.05, r * 1.0, -r * 1.0, r * 1.05, -r * 0.35);
      g.bezierCurveTo(r * 1.1, r * 0.1, r * 0.2, r * 0.7, 0, r * 0.9);
      g.closePath();
    };
    g.save();
    g.translate(p.x, p.y);
    g.fillStyle = 'rgba(30, 6, 30, 0.75)';
    heart();
    g.fill();
    g.save();
    heart();
    g.clip();
    const grad = g.createLinearGradient(-r, 0, r, 0);
    grad.addColorStop(0, ta.main);
    grad.addColorStop(1, tb.main);
    g.fillStyle = grad;
    g.fillRect(-r * 1.2, r * 0.95 - r * 1.95 * k, r * 2.4, r * 1.95 * k);
    g.restore();
    g.lineWidth = 2;
    g.strokeStyle = '#ffe3f2';
    g.shadowColor = ta.main;
    g.shadowBlur = 8 + 8 * k;
    heart();
    g.stroke();
    g.shadowBlur = 0;
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.lineJoin = 'round';
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
    const label = `${Math.ceil(bonds.remainingSec(pair))}s`;
    g.fillStyle = '#ffffff';
    g.strokeText(label, 0, r + 12);
    g.fillText(label, 0, r + 12);
    // 段階の印（♡ が満ちるごとに増える）
    const marks = '♥'.repeat(pair.stage) + '♡'.repeat(B.pairBond.stages.length + 1 - pair.stage);
    g.font = `bold 11px ${B.ui.fontFamily}`;
    g.fillStyle = ta.glow;
    g.strokeText(marks, 0, -r - 10);
    g.fillText(marks, 0, -r - 10);
    g.restore();
  }
  g.restore();
}

// 左上のスキル（最大 5 枠）と、その下のアイテム。押すとすぐ使う。カーソルを合わせると説明
const hudSlots = [];
let hudSlotsBottom = 0;   // 左上の枠（スキル・アイテム・レリック）のいちばん下。堕ち度・濃さのゲージは、これより下に描く
const SLOT = { size: 28, gap: 6, x: 16, y: 74 };
function drawSlot(g, x, y, o) {
  const size = SLOT.size;
  const ready = o.ready;
  const pulse = ready && o.glow ? 0.5 + 0.5 * Math.sin(clock.time * 3) : 0;
  g.save();
  g.fillStyle = 'rgba(20, 14, 30, 0.9)';
  g.strokeStyle = ready ? o.color : 'rgba(160, 160, 190, 0.6)';
  g.lineWidth = o.hover ? 3 : 2;
  g.shadowColor = o.color;
  g.shadowBlur = ready && o.glow ? 6 + 6 * pulse : 0;
  g.beginPath();
  g.roundRect(x, y, size, size, 7);
  g.fill();
  g.stroke();
  g.shadowBlur = 0;
  g.font = `bold 17px ${B.ui.fontFamily}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = ready ? o.color : 'rgba(200, 200, 220, 0.5)';
  g.fillText(o.icon, x + size / 2, y + size / 2 + 1);
  if (o.wait > 0) {
    // クールタイム：残りの割合だけ、扇形に暗く
    const f = o.wait / Math.max(1, o.cooldown);
    g.save();
    g.beginPath();
    g.roundRect(x, y, size, size, 7);
    g.clip();
    g.fillStyle = 'rgba(0, 0, 0, 0.55)';
    g.beginPath();
    g.moveTo(x + size / 2, y + size / 2);
    g.arc(x + size / 2, y + size / 2, size * 0.75, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f);
    g.closePath();
    g.fill();
    g.restore();
    g.font = `bold 14px ${B.ui.fontFamily}`;
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(0, 0, 0, 0.9)';
    g.strokeText(String(o.wait), x + size / 2, y + size / 2 + 1);
    g.fillStyle = '#ffffff';
    g.fillText(String(o.wait), x + size / 2, y + size / 2 + 1);
  }
  // 封印（お尻お姉さんの、おしりでふういん♡）：紫のハートの錠と、残りのターン
  if (o.sealed) {
    g.save();
    g.beginPath();
    g.roundRect(x, y, size, size, 7);
    g.clip();
    g.fillStyle = 'rgba(42, 15, 74, 0.72)';
    g.fillRect(x, y, size, size);
    g.strokeStyle = 'rgba(119, 85, 255, 0.9)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x + 4, y + 4); g.lineTo(x + size - 4, y + size - 4);
    g.moveTo(x + size - 4, y + 4); g.lineTo(x + 4, y + size - 4);
    g.stroke();
    g.restore();
    g.font = `bold 15px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#d9c2ff';
    g.fillText('🔒', x + size / 2, y + size / 2 - 4);
    g.font = `bold 10px ${B.ui.fontFamily}`;
    g.fillStyle = '#ffffff';
    g.fillText(String(o.sealed), x + size / 2, y + size - 8);
  }
  // 右下：キー / 個数
  if (o.corner) {
    g.font = `bold 9px ${B.ui.fontFamily}`;
    g.textAlign = 'right';
    g.textBaseline = 'bottom';
    g.lineWidth = 2.5;
    g.strokeStyle = 'rgba(0, 0, 0, 0.9)';
    g.strokeText(o.corner, x + size - 2, y + size - 1);
    g.fillStyle = '#ffe3f2';
    g.fillText(o.corner, x + size - 2, y + size - 1);
  }
  g.restore();
}

function hudSlotHover() {
  const p = input.pointer;
  if (!p.overCanvas || titleActive) return null;
  return hudSlots.find((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) ?? null;
}

function drawSkillSlots(g) {
  const hov = hudSlotHover();
  hudSlots.length = 0;
  hudSlotsBottom = 0;
  if (atBase()) return;
  const { size, gap } = SLOT;
  const ids = combat.skillSlotIds();
  ids.forEach((id, i) => {
    const s = RUN_SKILLS_BY_ID[id];
    const x = SLOT.x + i * (size + gap);
    const r = { kind: 'skill', id, x, y: SLOT.y, w: size, h: size, key: i + 1 };
    hudSlots.push(r);
    const wait = combat.skillWait(id);
    const sealed = combat.heroSealed?.() ?? 0;
    drawSlot(g, x, SLOT.y, { icon: s.icon, color: s.color ?? '#ffe066', ready: !wait && !sealed, glow: true, wait, cooldown: combat.skillCooldown(id), corner: String(i + 1), hover: hov?.kind === 'skill' && hov.id === id, sealed });
  });
  // アイテム（持っている消耗品）
  const iy = ids.length ? SLOT.y + size + 6 : SLOT.y;
  const items = ITEM_IDS.filter((id) => !ITEMS[id].passive && (save.persistent.consumables?.[id] ?? 0) > 0);
  items.forEach((id, i) => {
    const x = SLOT.x + i * (size + gap);
    hudSlots.push({ kind: 'item', id, x, y: iy, w: size, h: size });
    const n = save.persistent.consumables[id];
    drawSlot(g, x, iy, { icon: ITEMS[id].icon ?? '◇', color: '#ffb3d9', ready: combat.eco.canUseItem(id), glow: false, wait: 0, corner: `×${n}`, hover: hov?.kind === 'item' && hov.id === id, sealed: combat.heroSealed?.({ items: true }) ?? 0 });
  });
  // レリック（カーソルを合わせると、効き目と呪いの代償。クリックでステータス画面）。同じ物はまとめて ×n、8 つで折り返す
  const ry = items.length ? iy + size + 6 : iy;
  const held = heldRelics(save.currentRun, B);
  const RELIC_ROWS = 2;
  const cap = 8 * RELIC_ROWS;
  const shown = held.length > cap ? held.slice(0, cap - 1) : held;
  if (held.length > cap) {
    const i = cap - 1;
    const x = SLOT.x + (i % 8) * (size + gap);
    const y = ry + Math.floor(i / 8) * (size + 6);
    hudSlots.push({ kind: 'relicMore', id: 'more', x, y, w: size, h: size, rest: held.slice(cap - 1) });
    drawSlot(g, x, y, { icon: `+${held.length - (cap - 1)}`, color: '#d9a6ff', ready: true, glow: false, wait: 0, corner: '', hover: hov?.kind === 'relicMore' });
  }
  shown.forEach((h, i) => {
    const def = h.def;
    const x = SLOT.x + (i % 8) * (size + gap);
    const y = ry + Math.floor(i / 8) * (size + 6);
    hudSlots.push({ kind: 'relic', id: h.id, x, y, w: size, h: size });
    drawSlot(g, x, y, { icon: def.icon ?? '◇', color: def.cursed ? '#ff4fa3' : '#d9a6ff', ready: true, glow: Boolean(def.cursed), wait: 0, corner: def.cursed ? '☠' : h.n > 1 ? `×${h.n}` : '', hover: hov?.kind === 'relic' && hov.id === h.id });
  });
  for (const r of hudSlots) hudSlotsBottom = Math.max(hudSlotsBottom, r.y + r.h);
}

// カーソルを合わせたスキル・アイテムの説明（いちばん前に描く）
function drawHudSlotTooltip(g) {
  const r = hudSlotHover();
  if (!r) return;
  let title;
  let sub;
  let desc;
  let color;
  if (r.kind === 'skill') {
    const s = RUN_SKILLS_BY_ID[r.id];
    const wait = combat.skillWait(r.id);
    const cd = combat.skillCooldown(r.id);
    const slv = combat.skillLevel(r.id);
    title = `${s.icon} ${s.name}${s.max > 1 ? `  Lv${slv}` : ''}`;
    color = s.color ?? '#ffe066';
    sub = wait ? `あと ${wait} ターンで使える（クールダウン ${cd} ターン）` : `クリックか ${r.key} キーで使う（クールダウン ${cd} ターン）`;
    desc = s.desc(B.runSkills.values, { ...B.runSkills.active, [r.id]: combat.skillA(r.id) });
    const left = combat.techUsesLeft?.(r.id);
    if (left != null) desc += `。あと ${left} 回使うと Lv${slv + 1}`;   // 武器技は、使うほどレベルが上がる
  } else if (r.kind === 'relicMore') {
    title = `✦ ほかのレリック（${r.rest.length} 種類）`;
    color = '#d9a6ff';
    sub = 'すべては、ステータス画面で見られる';
    desc = r.rest.map((h) => `${h.def.icon} ${h.def.name}${h.n > 1 ? ` ×${h.n}` : ''}${h.def.cursed ? '（呪い）' : ''}`).join('・');
  } else if (r.kind === 'relic') {
    const def = relicDef(r.id, B);
    const n = (save.currentRun.relics ?? []).filter((x) => x.id === r.id).length;
    title = `${def.icon ?? '◇'} ${def.name}${n > 1 ? ` ×${n}` : ''}${def.cursed ? '（呪い）' : ''}`;
    color = def.cursed ? '#ff4fa3' : '#d9a6ff';
    sub = def.cursed ? 'レリック・呪い（外せない）' : `レリック（拠点に戻ると、雪辱ポイントに換わる）`;
    desc = def.cursed ? `効き目：${def.desc}。【代償】${def.cost}` : `効き目：${def.desc}`;
  } else {
    const it = ITEMS[r.id];
    title = `${it.icon ?? '◇'} ${it.name}　×${save.persistent.consumables?.[r.id] ?? 0}`;
    color = '#ffb3d9';
    sub = combat.eco.canUseItem(r.id) ? 'クリックで使う（1 ターン）' : '今は使えない';
    desc = it.desc;
  }
  const MAXW = 300;
  g.save();
  g.font = `12px ${B.ui.fontFamily}`;
  const lines = [];
  let cur = '';
  for (const ch of String(desc)) {
    if (g.measureText(cur + ch).width > MAXW && cur) { lines.push(cur); cur = ''; }
    cur += ch;
  }
  if (cur) lines.push(cur);
  let w = 0;
  for (const l of lines) w = Math.max(w, g.measureText(l).width);
  w = Math.max(w, g.measureText(sub).width);
  g.font = `bold 14px ${B.ui.fontFamily}`;
  w = Math.max(w, g.measureText(title).width) + 20;
  const h = 46 + lines.length * 17;
  const x = Math.min(B.render.logicalWidth - 8 - w, r.x);
  const y = r.y + r.h + 6;
  g.fillStyle = 'rgba(24, 8, 26, 0.95)';
  g.strokeStyle = color;
  g.lineWidth = 1.5;
  g.beginPath();
  g.roundRect(x, y, w, h, 8);
  g.fill();
  g.stroke();
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(title, x + 10, y + 14);
  g.font = `12px ${B.ui.fontFamily}`;
  g.fillStyle = '#ffd6ec';
  g.fillText(sub, x + 10, y + 32);
  g.fillStyle = '#ffffff';
  lines.forEach((l, i) => g.fillText(l, x + 10, y + 50 + i * 17));
  g.restore();
}

// 左上の HUD のボタン（武器・スキル・アイテム）を押した：持ち替え・発動・使う。押したら true
function hudButtonAt(x, y) {
  const inR = (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  if (inR(WEAPON_BUTTON)) {
    if (exploration.base) openWeaponRack();   // 拠点では、武器の棚を開く
    else pushExploreAction({ action: 'weaponSwitch', source: 'pointer' });
    return true;
  }
  const s = hudSlots.find(inR);
  if (s?.kind === 'skill') {
    pushExploreAction({ action: 'skill', skillId: s.id, source: 'pointer' });
    return true;
  }
  if (s?.kind === 'item') {
    pushExploreAction({ action: 'item', itemId: s.id, source: 'pointer' });
    return true;
  }
  if (s?.kind === 'relic' || s?.kind === 'relicMore') {
    openStatus();   // レリック：ステータス画面で、効き目と呪いを見る
    return true;
  }
  return false;
}

// 行商ちゃんの名札（ぶつかると店が開く）
function drawNpcLabels(g) {
  // 行商ちゃん？（化け狐）：本物と同じ名札。近づくと、しっぽが見える
  for (const f of exploration.units.filter((u) => u.fakeMerchant && exploration.map.isVisible(u.tx, u.ty))) {
    const p = battleFx.toScreen(combat.body(f).x, combat.head(f).y - 18);
    const near = Math.max(Math.abs(f.tx - exploration.hero.tx), Math.abs(f.ty - exploration.hero.ty)) <= 2;
    g.save();
    g.font = `bold 14px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(40, 10, 20, 0.9)';
    g.fillStyle = '#ffd36b';
    const bob = Math.sin(clock.time * 3 + 1) * 2;
    g.strokeText('♡ 行商ちゃんの店', p.x, p.y + bob);
    g.fillText('♡ 行商ちゃんの店', p.x, p.y + bob);
    if (near) {
      g.font = `bold 12px ${B.ui.fontFamily}`;
      g.fillStyle = '#ff8fb0';
      g.strokeText('……しっぽ？', p.x, p.y + bob - 18);
      g.fillText('……しっぽ？', p.x, p.y + bob - 18);
    }
    g.restore();
  }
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
function render() {
  const { gPixel, gHires } = beginFrame(layers, B);
  dungeonView.draw(gPixel, exploration, battleFx.offset);
  battleFx.drawTint(gHires);
  crest.drawVignette(gHires);
  drawHallMist(gHires);
  drawTraps(gHires);
  drawGimmicks(gHires, exploration, combat, battleFx, B, clock.time, dungeonView.overlays);   // 強敵の仕掛け（結界・場・罠・投げキッス・分身の目印）
  drawSignature(gHires, exploration, combat, battleFx, B, clock.time, dungeonView.overlays);   // 看板の攻め（新しい予告・地形・絶頂の宣言・暗闇）
  drawNightTint(gHires);
  drawSpecialTiles(gHires);
  drawPickups(gHires);
  drawFloorTraps(gHires);   // 見えている床のトラップ（罠見の水晶）
  drawToutMarks(gHires);
  drainFx.drawEdge(gHires);
  drawEnemyLabels(gHires, dungeonView, save.persistent, B, clock.time, (u) => combat.hitsToKill(u), (u) => combat.touchRateFor(u));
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
        buffTurns: B.buffs.durationTurns
      }).concat(combat.conditions.entries()),
      {
        width: B.render.logicalWidth, height: B.render.logicalHeight, fontFamily: B.ui.fontFamily,
        maxWidth: debuffPanelWidth(B), size: B.debuffPanel.iconSize, gap: B.debuffPanel.iconGap
      }
    ));
  }
  if (!combat.bound && !combat.defeated && !combat.intentsHidden?.()) drawIntentBadges(gHires, combat.darkTurns > 0 ? { ...dungeonView, overlays: dungeonView.overlays.filter((o) => !combat.intentHiddenFor?.(o.unit)) } : dungeonView, B, clock.time, (u) => (u.intent?.skillId ? combat.skillLabel(u.intent.skillId, u) : ''), hudScaleOf(save));
  drawPairBonds(gHires);
  const pairMarks = (pr) => B.pairBond.stages.map((sec) => sec / combat.bonds.durOf(pr));   // 見とれて長くなった分、印の位置もずれる
  pairView.draw(gHires, pairAnchor, (u) => combat.theme(u), (pr) => combat.bonds.progress(pr), (pr) => combat.bonds.remainingSec(pr), pairMarks, 'back');
  if (rubGaze) drawRubGazeVeil(gHires, rubGaze.k);
  drawNpcLabels(gHires);
  drawBaseLabels(gHires);   // 拠点の置き物・立ち姿の名札
  drawDrainAuras(gHires);
  drawHeroDensityAura(gHires);
  drawDarkness(gHires);
  drawDusk(gHires);   // 夕暮れの野ばら
  drawWarnTiles(gHires);    // 予告のマス（シーフちゃんの背中 など）
  drawHeroBadges(gHires);   // 主人公の頭の上の札（女の子の内部値）
  drawDreamFog(gHires);   // 夢の霧（視界を奪う技）
  drawAttackTiles(gHires);
  drawPointerTile(gHires);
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
  kissMarks.draw(gHires);
  if (save.settings.showMinimap) drawMinimap(gHires, exploration, B);
  drawExploreHud(gHires, exploration, B);
  // 拘束中と、技名の帯（必殺技など）が出ている間は、レベルをいちばん上に描く（下）。帯や暗幕に隠れないように
  const levelOnTop = Boolean(combat.bound) || Boolean(skillHud.banner);
  if (!levelOnTop) levelHud.draw(gHires, combat.hs, B.ui.fontFamily);
  drawSkillSlots(gHires);
  boundCharm.draw(gHires);
  drainFx.drawParticles(gHires);
  const hudK = hudScaleOf(save);
  withHudScale(gHires, hudK, 16, 104, () => drawPartyPanel(gHires, exploration, B));
  densityGauge.update(clock.realDtSec, combat.expDensity());
  // 2026-11-27：左上の枠（レリックなど）が多いときは、堕ち度と濃さのゲージを、その下へずらす（重ならないように）
  const crestY = Math.max(B.corruptionUi.y, hudSlotsBottom + 14);
  const gaugeY = 236 + (crestY - B.corruptionUi.y);
  withHudScale(gHires, hudK, 16, gaugeY, () => densityGauge.draw(gHires, { x: 16, y: gaugeY, mpRatio: combat.hs.mp / Math.max(1, combat.hs.maxMp), time: clock.time, font: B.ui.fontFamily }));
  if (!titleActive) withHudScale(gHires, hudK, 16, gaugeY, () => drawDensityDanger(gHires, { width: B.render.logicalWidth, height: B.render.logicalHeight, density: combat.expDensity(), time: clock.time, B, gaugeX: 16, gaugeY: gaugeY + 160, font: B.ui.fontFamily, bound: Boolean(combat.bound) }));
  crest.draw(gHires, B.ui.fontFamily, { y: crestY });
  skillHud.drawBanner(gHires);
  drawTurnBanner(gHires);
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
  drawHudSlotTooltip(gHires);
  debugHud.draw(gHires, debugLines());
  drawBindFormation(gHires);
  drawEdgeGauge(gHires);
  drawSoftEdge(gHires, clock.realDtSec);
  drawSelfPressVignette(gHires);
  drawSameAttrEmblem(gHires);
  encoreShow.update(clock.realDtSec);
  encoreShow.draw(gHires);
  drawEncore(gHires);
  drawBoundGauge(gHires);
  if (levelOnTop) levelHud.draw(gHires, combat.hs, B.ui.fontFamily);   // 拘束中・技名の帯の間は、レベルがいちばん上（吸われていくのが見えるように）
  drawBlackout(gHires);   // 敗北の暗転（HUD ごと覆う）
  if (clock.reasons.has('esc')) drawPauseText(gHires);   // Esc の一時停止だけ（タイトル・拠点・夢の裏には出さない）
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
  Object.assign(blackout, { target: 1, rate: Math.max(blackout.rate, 2.5) });   // すぐに真っ暗に（回想へ進む合図は defeatFade のまま）
}
function endDefeatSkip() {
  if (!defeatSkip) return;
  defeatSkip = false;
  audio.setSeSilenced(false);
}

function updateFastForward() {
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
      stage5: !titleActive && Object.keys(CONDITIONS).some((id) => combat.conditions.stage(id) >= 5)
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
  heartbeat.update(dt, {
    mpRatio: densityTierOf(combat.expDensity(), B) >= B.densityAura.dangerTier ? Math.min(heroMpRatio(), 0.2) : heroMpRatio(),   // 濃い（ヤバい）ときも、心音が鳴る
    climax: combat.climax.isClimax(),
    enabled: save.settings.lowMpHeartbeat !== false && combat.hs.hp > 0 && !combat.defeated
  });
  boundCharm.update(dt);
  levelHud.update(dt, combat.hs);
  updateDensityMood(dt);
  crest.update(dt);
  recapView.update(clock.realDtSec);
  soloView.update(dt);
  heartFx.update(dt);
  kissMarks.update(dt);
  floatLog.update(dt);
  updateBlackout(dt);
  render();
}
requestAnimationFrame(loop);

// 開発中は、コンソールから触れるようにする
if (import.meta.env?.DEV) {
  window.__game = { B, save, clock, audio, bgm, eventState, timeMode, floatLog, exploration, combat, charmTouch, boundCharm, openShop: () => exploration.emit('merchant'), openMenu, startRecollection, endRecollection, openCharmEditor, debug: debugAction, DEBUG_ACTIONS, showBaseCamp, enterStage, castNextSkill: debugCastNextSkill, openStatueCodex, recapView, openHeroWeb, pairViewHits: () => pairView.hits.map((h) => ({ x: h.x, y: h.y, r: h.r })) };
  window.__npcHits = () => npcView.hits.map((h) => ({ x: h.x, y: h.y, r: h.r }));
  window.__statusHits = () => { const k = statusHud.k || 1; const ax = B.render.logicalWidth - 16; const ay = B.render.logicalHeight - 16; return statusHud.hits.map((h) => ({ id: h.entry.id, x: ax + (h.x + h.w / 2 - ax) * k, y: ay + (h.y + h.h / 2 - ay) * k })); };
}
