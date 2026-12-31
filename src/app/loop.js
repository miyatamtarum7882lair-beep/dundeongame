// File: src/app/loop.js
// メインループ（2026-12-27。src/main.js から切り出し）：時計 → 入力 → 進める → 描く
import { membersOf } from '../battle/pairBond.js';
import { CONDITIONS } from '../data/conditioning.js';
import { B } from '../data/balance.js';
import { densityTierOf } from '../ui/densityAura.js';
import { ambienceOf, TITLE_AMB } from '../data/ambience.js';
import { bedPlace, shotPlace, deepK, gateNear, gatePlace } from '../dungeon/ambienceSpots.js';
import { app } from './state.js';
import {
  clock, debugHud, timeMode, combat, input, exploration, bgm, ambience, eventState, dungeonView, battleFx, audio, heroMpRatio, save, heartFx, kissMarks,
  bodyMarks, sensual, floatLog
} from './core.js';
import { canExplore, atBase } from './scene.js';
import {
  inputGate, boundCharm, pairView, enemyChoiceView, npcView, skillHud, flashbackFx, drainFx, offscreenCues, heartbeat, levelHud, crest, recapView,
  soloView
} from './battleViews.js';
import { npcTurnBanner, effects } from './mapViews.js';
import { updateGazeAndTouch } from './gaze.js';
import { updateKissBindStreams } from './wire/skillFx.js';
import { updateFastForward } from './holdButtons.js';
import { handleInput } from './playInput.js';
import { shownNpcBinds, shownPairs } from './draw/mapMarks.js';
import { render } from './render.js';

// 動きの重さの記録（2026-12-04。tools/smoke-browser.mjs が読む）：1 コマの処理の時間（work）と、コマの間（gap）。直近 600 コマ
export const perf = { work: new Float32Array(600), gap: new Float32Array(600), n: 0, last: 0 };

/** 拘束中：右クリック長押し（または H キー。キー設定の selfPress）で、自分から押し付けてしまう */
function stepBound(dt) {
  if (timeMode.mode !== 'BOUND') return;
  combat.selfPress.update(dt, Boolean(input.pointer.rightDown || input.isDown('selfPress')));
  boundCharm.setPressing(Boolean(combat.bound?.pressing && !combat.bound.giveUp && !combat.bound.defeatShow), clock.realDtSec);   // あきらめた・倒れたあとの拘束は、絵をふつうの大きさのまま（2026-12-11）
  boundCharm.updateHover(input.pointer.x, input.pointer.y);
  combat.boundUpdate(dt);
  if (combat.defeated) exploration.handleDefeat();
}

/** 絶頂・おかわり・敗北・こすり合わせ */
function stepCombat(dt) {
  combat.climax.update(dt);
  combat.resolveExhaustion();
  if (app.titleActive) return;
  if (!clock.paused) combat.encoreUpdate(dt);
  if (combat.defeated && !exploration.defeatSeq) exploration.handleDefeat();   // 経験値を吸い尽くされた敗北などは、探索中でも拾う
  combat.bonds.update(dt);   // こすり合わせは、どんなときでも裏で進む
}

let bgmLayerTimer = 0;
/** BGM に状況の音を重ねる（拘束の人数・こすり合わせの人数・永続段階 V・危険度）。0.5 秒ごと */
function stepBgmLayers(dt) {
  bgmLayerTimer -= dt;
  if (bgmLayerTimer > 0) return;
  bgmLayerTimer = 0.5;
  const on = !app.titleActive;
  bgm.setLayers({
    binders: on ? combat.bound?.binders.length ?? 0 : 0,
    group: on ? Math.max(0, ...combat.bonds.active.filter((pr) => exploration.map.isVisible(pr.a.tx, pr.a.ty)).map((pr) => membersOf(pr).length)) : 0,
    stage5: on && Object.keys(CONDITIONS).some((id) => combat.conditions.stage(id) >= 5),
    threat: app.threatLevel   // 緊張の層（2026-11-29）
  });
}

/** こすり合わせ・吸われている冒険者の表示にカーソルを合わせ続けると、拡大して見とれる（デメリットは bonds.gazeTick・adventurerWatchTick） */
function stepWatching(dt) {
  const p = input.pointer;
  const canGaze = !app.titleActive && !clock.paused && !combat.bound && !combat.defeated && Boolean(p.overCanvas) && !app.gameMenu?.isOpen?.() && !enemyChoiceView.active();
  pairView.update(dt, shownPairs());
  app.rubGaze = pairView.updateGaze(dt, p.x, p.y, canGaze);
  combat.bonds.gazeTick(app.rubGaze?.pair ?? null, app.rubGaze?.k ?? 0, dt);
  npcView.update(dt, shownNpcBinds());
  const watch = npcView.updateGaze(dt, p.x, p.y, canGaze && !combat.solo && eventState.state === 'NONE');
  combat.adventurerWatchTick(watch?.adv ?? null, watch?.k ?? 0, dt);
}

/** 環境音（2026-12-28。core/ambience.js）：題名の画面は、浮島の風だけ（2026-12-31）。倒れたあとは消える。拘束中・メニュー中は、小さく */
/** 音の出どころ（2026-12-29）：噴水の水は噴水から。いまの主人公の場所から見て */
const ambPlace = {
  bed: (id, b) => (b?.at ? gatePlace(b.at, exploration.hero.tx, exploration.hero.ty, B.audio.ambience.place) : null) ?? bedPlace(exploration.map, id, exploration.hero.tx, exploration.hero.ty, B.audio.ambience.place, Boolean(b?.deep?.[1])),
  under: () => deepK(exploration.map, exploration.hero.tx, exploration.hero.ty),
  shot: (id, rand) => shotPlace(exploration.map, id, exploration.hero.tx, exploration.hero.ty, B.audio.ambience.place, rand)
};
let ambOf = {};   // いまの場面を決めたもの（変わったときだけ、表を引く）
function stepAmbience() {
  const D = B.audio.ambience.duck;
  const map = app.titleActive || combat.defeated ? null : exploration.map, floor = exploration.base ? 1 : save.currentRun?.floor ?? 1;
  const gate = map && exploration.hero ? gateNear(map, exploration.hero.tx, exploration.hero.ty) : null;   // 夢の門の向こうの音（拠点と、ボス戦の前の部屋）
  const title = app.titleActive;
  if (ambOf.map !== map || ambOf.floor !== floor || ambOf.gate !== gate?.key || ambOf.title !== title) { ambOf = { map, floor, gate: gate?.key, title }; ambience.setScene(title ? TITLE_AMB : ambienceOf(map, floor, gate)); }
  ambience.update(clock.realDtSec, { duck: title ? 1 : clock.paused ? D.paused : combat.bound ? D.bound : 1, place: map && B.audio.ambience.place.enabled && !combat.bothEarsLocked?.() ? ambPlace : null });
}

/** ターンを待たずに進むもの（吸われている冒険者・女の子ごとのしくみ）と、カーソルの合っているマス */
function stepRealtime(dt) {
  const on = !app.titleActive;
  if (on) combat.adventurerUpdate(dt);   // 離れていても・主人公が拘束されていても、吸われていく
  npcTurnBanner.update(dt);
  const at = on && input.pointer.overCanvas && !clock.paused ? effects.tileAtPointer(input.pointer.x, input.pointer.y) : null;
  combat.pointerTile = at;   // 大きなお尻のバニーの「夢中」
  dungeonView.hoverUnit = at ? exploration.unitAt(at.tx, at.ty) : null;   // エリートの能力を出す（2026-12-06）
  if (on) combat.girlRealtime(dt);
}

/** 探索と、演出の部品 */
function stepWorld(dt) {
  combat.flashback.update(dt);
  enemyChoiceView.update(dt);
  eventState.update(clock.time);
  combat.director.update(dt);
  if (!clock.paused && !app.titleActive) combat.stage.update(dt);
  skillHud.update(dt);
  exploration.updatePhase();
  exploration.update(dt, input, canExplore() && inputGate.canAct() && !exploration.phaseBusy());
  dungeonView.update(dt, exploration);
  battleFx.update(dt);
  flashbackFx.update(dt);
  drainFx.update(dt);
}

let afterglowCalmSeen = false;   // 余韻に入った知らせ（1 回だけ）
/** 余韻（2026-11-30）：BGM を静かに・鼓動を止める。入った瞬間に、ふっと息をつく音と、やわらかい青い光 */
function stepAfterglow() {
  const calm = !app.titleActive && Boolean(combat.climax.isAfterglow?.()) && !combat.climax.isClimax();
  audio.setCalm(calm ? 1 : 0);
  if (calm && !afterglowCalmSeen) {
    audio.playSE('afterglowCalm', { gain: 0.8 });
    battleFx.handle({ type: 'wash', color: '#9fc8ff', alpha: 0.16, mode: 'edge', life: 2.4, inSec: 0.8 });
  }
  afterglowCalmSeen = calm;
}

/** 危険度・包囲（なめらかに）と、鼓動。危険度が heartFrom をこえたら、我慢の鼓動と同じ音で（我慢の残りと比べて、速いほう） */
function stepTension(dt) {
  const idle = app.titleActive || atBase();
  const T = B.threat;
  app.threatLevel += ((idle ? 0 : combat.threatTarget?.() ?? 0) - app.threatLevel) * Math.min(1, dt / Math.max(0.05, T?.smoothSec ?? 0.6));
  offscreenCues.update(dt);
  app.surroundK += ((!idle && combat.surrounded?.() ? 1 : 0) - app.surroundK) * Math.min(1, dt * 3);
  stepAfterglow();
  const threat = app.threatLevel > (T?.heartFrom ?? 1) ? B.drainFx.heartbeat.startRatio * (1 - (app.threatLevel - T.heartFrom) / (1 - T.heartFrom)) : 1;
  const thick = densityTierOf(combat.expDensity(), B) >= B.densityAura.dangerTier;   // 濃い（ヤバい）ときも、心音が鳴る
  const climax = combat.climax.isClimax();
  heartbeat.update(dt, {
    mpRatio: Math.min(threat, thick ? Math.min(heroMpRatio(), 0.2) : heroMpRatio()),
    climax,
    enabled: save.settings.lowMpHeartbeat !== false && !combat.defeated && (climax || !combat.climax.isAfterglow?.())   // 余韻：鼓動を止める（静けさ）
  });
}

/** 画面の部品 */
function stepViews(dt) {
  boundCharm.update(dt);
  levelHud.update(dt, combat.hs);
  effects.updateDensityMood(dt);
  crest.update(dt);
  recapView.update(clock.realDtSec);
  soloView.update(dt);
  heartFx.update(dt);
  kissMarks.update(dt);
  bodyMarks.update(dt);
  const hs = save.currentRun?.hero;
  const live = !app.titleActive && !exploration.base && Boolean(hs);
  sensual.update(clock.realDtSec, { mpRatio: hs ? hs.mp / Math.max(1, hs.maxMp) : 1, sweat: live, charmed: live && (combat.conditions.has('charmed') || combat.conditions.has('gazeLocked')) });
  boundCharm.spillMode = Boolean(combat.bound?.spill);   // こぼれ拘束：絵を真ん中に大きく（2026-11-29）。2026-12-02：果てても、真ん中のまま（横へ飛ばない）
  floatLog.update(dt);
  effects.updateBlackout(dt);
}

export function loop(nowMs) {
  requestAnimationFrame(loop);
  const t0 = performance.now();
  if (perf.last) perf.gap[perf.n % 600] = t0 - perf.last;
  perf.last = t0;
  updateFastForward();
  const dt = clock.tick(nowMs);
  debugHud.update(clock.realDtSec);
  inputGate.update(dt);
  handleInput();
  updateGazeAndTouch(dt);
  updateKissBindStreams();
  timeMode.update(dt);
  stepBound(dt);
  stepCombat(dt);
  stepBgmLayers(dt);
  stepAmbience();
  stepWatching(dt);
  stepRealtime(dt);
  stepWorld(dt);
  stepTension(dt);
  stepViews(dt);
  render();
  perf.work[perf.n % 600] = performance.now() - t0;
  perf.n += 1;
}
