// File: src/app/gaze.js
// 見つめる・チャームポイントに触れる・敵を調べる（2026-12-27。src/main.js から切り出し）
import { B } from '../data/balance.js';
import { openEnemyInspect } from '../ui/enemyInspect.js';
import { app } from './state.js';
import { input, clock, eventState, timeMode, exploration, combat, battleFx, save, loadEnemyPortrait } from './core.js';
import { recapView, enemyChoiceView, charmBurn, charmDocks, charmStrike, charmTouch, heartCursor, boundCharm, pairView, npcView } from './battleViews.js';
import { effects, hud } from './mapViews.js';
import { overWeapon } from '../ui/exploreHud.js';

// カーソルの下にいる、見えている敵（見つめてしまう判定）
function gazedEnemy() {
  const p = input.pointer;
  if (!p.overCanvas || app.titleActive || clock.paused || recapView.active() || enemyChoiceView.active()) return null;
  if (eventState.state !== 'NONE' || (timeMode.mode !== 'TURN' && timeMode.mode !== 'BOUND')) return null;
  const tile = effects.tileAtPointer(p.x, p.y);
  const u = exploration.unitAt(tile.tx, tile.ty);
  return u?.kind === 'enemy' && exploration.map.isVisible(u.tx, u.ty) ? u : null;
}

/** 左上のボタン（武器・枠）・おかわりの答えの上か */
function overHudButton(p) {
  if (!p.overCanvas || app.titleActive || clock.paused) return false;
  return overWeapon(p) || Boolean(hud.hovered()) || Boolean(combat.encore && effects.encoreHitAt(p.x, p.y));
}

const gazeHover = { unit: null, sec: 0 };

export function updateGazeAndTouch(dt) {
  charmBurn.update(clock.realDtSec);
  for (const v of Object.values(charmDocks)) v.update(clock.realDtSec);
  charmStrike.update(clock.realDtSec);
  const p = input.pointer;
  const enabled = !app.titleActive && !clock.paused && !recapView.active() && !enemyChoiceView.active()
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
    heartCursor.update(clock.realDtSec, { big: Boolean(charmTouch.hover || boundCharm.hover?.touchable || (!combat.bound && (pairView.hitAt(p.x, p.y) || npcView.hitAt(p.x, p.y)))), point: overHudButton(p) });
  }
}

export function inspectEnemy(unit) {
  if (app.inspectOpen) return;
  app.inspectOpen = true;
  clock.pause('inspect');
  openEnemyInspect({
    unit, save, B, combat,
    loadPortrait: (id) => loadEnemyPortrait(id),
    onClose: () => {
      app.inspectOpen = false;
      clock.resume('inspect');
    }
  });
}
