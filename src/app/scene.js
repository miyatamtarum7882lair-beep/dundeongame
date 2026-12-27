// File: src/app/scene.js
// いまの場面（2026-12-27。src/main.js から切り出し）：拠点か・動けるか・演出の途中か・頭の場所
import { B } from '../data/balance.js';
import { app } from './state.js';
import { combat, exploration, battleFx, clock, timeMode, eventState } from './core.js';
import { skillHud, inputGate, soloView } from './battleViews.js';

/** だれかのシーンのあいだで、管・オーブにかかっている演出が、そのシーンの子のものでない（止めておく） */
export function hudFxFrozen() {
  const s = combat.solo;
  if (!s) return false;
  const ids = new Set(s.units.map((u) => u.id));
  const owners = [...(combat.acaList?.() ?? []).map((st) => st.by), combat.slSleeve?.owner, combat.knead?.by];
  return !owners.some((id) => id != null && ids.has(id));
}

/** 主人公の頭（画面の座標）。地図が無い・タイトルでは null（2026-12-15） */
export function heroHeadScreen() {
  const hero = exploration.hero;
  if (app.titleActive || !hero || !exploration.map) return null;
  return battleFx.toScreen(combat.body(hero).x, combat.head(hero).y);
}

/** 拠点（タイトルの裏も拠点マップ） */
export function atBase() {
  return app.titleActive || Boolean(exploration.base);
}

// ---- 拘束中・絶頂中は、あの子の顔を見せる（2026-12-08。balance/display.js bindQuiet）----
//   拘束している子（絶頂中はみんな）の名札を消し、小さな数字のポップアップを出さない
export function bindQuietMode() {
  const Q = B.bindQuiet;
  if (!Q?.enabled || app.titleActive) return null;
  if (combat.climax?.isClimax?.()) return 'climax';
  if (combat.bound) return 'bound';
  return null;
}
export function bindQuietHidesLabel(u) {
  const mode = bindQuietMode();
  if (!mode) return false;
  const Q = B.bindQuiet;
  if (mode === 'climax' && Q.hideAllInClimax) return true;
  return Boolean(Q.hideBinderLabels && combat.bound?.binders?.some((b) => b.unit === u));
}

/** 女の子の技の演出の最中（技名の帯・敵の番・動きの残り。字幕は長く残るので見ない）：攻撃準備に入れない（2026-12-08） */
export function girlShowBusy() {
  return Boolean(skillHud.banner) || exploration.phaseBusy() || (exploration.busySec ?? 0) > 0 || !inputGate.canAct() || soloView.active() || Boolean(combat.encore);
}

/**
 * 連打（もがく・ふりきる）の残りを、しばらく捨てる：クリック移動・攻撃に化けないように
 * @param {{ skills?: boolean }} [o] skills：スキルのキー（1〜5）も（おかわりの誘いは、1・2 で答える）
 */
export function holdClicks({ skills = false } = {}) {
  if (skills) app.skillGuardUntil = clock.time + B.bound.releaseGuard.sec;
  app.releaseGuardUntil = clock.time + B.bound.releaseGuard.sec;
  app.releaseGuardEnd = clock.time + B.bound.releaseGuard.maxSec;
}

export function canExplore() {
  return !clock.paused && !app.boundPortraitLoading && timeMode.mode === 'TURN' && eventState.state === 'NONE' && !combat.solo && !combat.encore;
}
