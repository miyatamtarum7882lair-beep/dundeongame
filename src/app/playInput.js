// File: src/app/playInput.js
// 1 コマの入力（2026-12-27。src/main.js から切り出し）：マウスとキーを、その場面の行動へ
import { mapReadable } from '../battle/items.js';
//   場面が操作を止めているか（takenByScene）→ 出来事を 1 つずつ、上から順に受け手へ（HANDLERS。はじめに受け取ったものが使う）→ 残りを、探索の行動として渡す
import { B } from '../data/balance.js';
import { scheduleSave } from '../core/storage.js';
import { DEBUG_ENABLED } from '../core/debugFlag.js';
import { runDebugAction } from '../core/debugTools.js';
import { createDebugKeys } from '../ui/debugKeys.js';
import { overWeapon } from '../ui/exploreHud.js';
import { app } from './state.js';
import { input, combat, clock, audio, timeMode, floatLog, exploration, save, debugHud, eventState } from './core.js';
import { atBase, canExplore } from './scene.js';
import { recapView, soloView, enemyChoiceView, charmTouch, boundCharm, inputGate } from './battleViews.js';
import { aim, hud, effects, clickedTile } from './mapViews.js';
import { openWeaponRack } from './camp.js';
import { inspectEnemy } from './gaze.js';
import { announceLearning } from './wire/webs.js';
import { openStatus } from './menus.js';
import { tryBreath } from './holdButtons.js';
import { aimFrame, inspectHoldFrame, aimEvent, aimSkillEnter } from './aiming.js';
import { dir8 } from '../ui/aim/dir8.js';

// デバッグキー（ui/debugKeys.js）
export const debugKeys = createDebugKeys({ B, save, combat, exploration, floatLog, audio, timeMode, eventState, clock, announceLearning });
export function debugAction(actionId, options = {}) {
  const result = runDebugAction(actionId, save, B, options);
  if (result.ok) scheduleSave(save);
  return result;
}

// 画面上のボタンからの行動は、キー入力と同じ流れで探索へ渡す
const pendingUiActions = [];
export function pushExploreAction(ev) {
  pendingUiActions.push({ shift: false, repeat: false, ...ev });
}

/** 左上の HUD のボタン（武器・スキル・レリック）を押した：持ち替え・発動・ステータスを開く。押したら true */
function hudButtonAt(x, y) {
  if (overWeapon({ x, y })) {
    if (exploration.base) openWeaponRack();   // 拠点では、武器の棚を開く
    else pushExploreAction({ action: 'weaponSwitch', source: 'pointer' });
    return true;
  }
  const s = hud.slotAt(x, y);
  switch (s?.kind) {
    case 'skill': pushExploreAction({ action: 'skill', skillId: s.id, source: 'pointer' }); return true;
    case 'finisher': pushExploreAction({ action: 'finisher', source: 'pointer' }); return true;
    case 'breath': tryBreath(); return true;
    case 'relic': case 'relicMore': case 'gear': openStatus({ tab: 'gear' }); return true;   // ステータス画面で、効き目と呪いを見る
    default: return false;
  }
}

/** そのマスの敵を調べる */
function inspectAt(x, y) {
  const t = effects.tileAtPointer(x, y);
  const u = exploration.unitAt(t.tx, t.ty);
  if (u?.kind === 'enemy' && exploration.map.isVisible(u.tx, u.ty)) inspectEnemy(u);
}

// ---- 場面が、操作を止めているとき ----
const PAUSE = (ev) => { if (ev.action === 'pause') clock.togglePause('esc'); };
const ADVANCE = new Set(['click', 'struggle', 'wait', 'interact']);
// 迷ったら負け：誘いの前置きの間に、攻撃・移動・待機・スキル（またはマップのクリック）をしたら、その場で振り払う
const SHRUG_ACTIONS = new Set(['up', 'down', 'left', 'right', 'upLeft', 'upRight', 'downLeft', 'downRight', 'wait', 'guard', 'interact', 'weaponSwitch', 'click', 'skill1', 'skill2', 'skill3', 'skill4', 'skill5', 'finisher']);

/** 探索の操作を受け付けない場面なら、たまった出来事を使い切って true */
function takenByScene() {
  const swallow = (each = () => {}) => { input.drain().forEach(each); input.drainRaw(); return true; };
  if (app.titleActive || recapView.active()) return swallow();
  // その子のシーンの間：クリック / Enter / Space で次の段へ（Esc は一時停止）
  if (soloView.active() || combat.solo) return swallow((ev) => { if (ev.action !== 'pause' && !clock.paused && !ev.repeat && ADVANCE.has(ev.action)) soloView.advance(); else PAUSE(ev); });
  if (enemyChoiceView.active()) return swallow(PAUSE);
  return false;
}
/** 誘いの前置き。出た直後（連打の残り）と、押しっぱなしのキーの繰り返しは数えない */
function takenByPrelude() {
  if (!combat.choice?.prelude || clock.paused) return false;
  const evs = input.drain();
  input.drainRaw();
  if (evs.some((ev) => ev.action === 'pause')) { clock.togglePause('esc'); return true; }
  if ((combat.director.current?.age ?? 0) < B.temptation.shrugGraceSec) return true;
  const shrug = (ev) => SHRUG_ACTIONS.has(ev.action) && !ev.repeat;
  if (!evs.some((ev) => shrug(ev) && !(ev.action === 'click' && charmTouch.contains(ev.x, ev.y)))) return true;
  const ev = evs.find(shrug);
  combat.quickResist(ev?.shift ? null : ev?.action);   // 移動のキーなら、その方向へ 1 歩離れる（技は撃たれない）
  return true;
}

const MOVES = new Set(['up', 'down', 'left', 'right', 'upLeft', 'upRight', 'downLeft', 'downRight']);
/**
 * おかわりの誘い（2026-12-27）：答えるまで、ほかの操作は受け付けない
 *   1・札のクリック：応じる ／ 2・札のクリック・歩くキー：離れようとする（段が進むほど、何度も。combat.pressEncore）
 */
function takenByEncore() {
  if (!combat.encore || clock.paused) return false;
  const key = input.drainRaw().find((c) => /^(Digit|Numpad)[12]$/.test(c));   // テンキーの 1・2 は、歩くキーでもある：札の番号として読む
  if (key) combat.pressEncore(key.endsWith('1') ? 'accept' : 'refuse');
  for (const ev of input.drain()) {
    if (ev.action === 'pause') { clock.togglePause('esc'); return true; }
    if (ev.repeat || key) continue;
    const answer = ev.action === 'click' ? effects.encoreHitAt(ev.x, ev.y) : MOVES.has(ev.action) ? 'refuse' : null;
    if (answer) combat.pressEncore(answer);
  }
  return true;
}

// ---- 出来事の受け手。使ったら true。上から順に見る。out：探索へ渡す行動・box：このコマの覚え書き ----
const isSkill = (ev) => ev.action === 'skill' || ev.action === 'magic' || /^skill[1-5]$/.test(ev.action);
const isBound = () => timeMode.mode === 'BOUND';

const HANDLERS = [
  /** 攻撃準備のあいだ（時間が止まっている）：撃つ・取り消す・向きを変える */
  function aiming(ev, out) {
    if (aim.active()) { aimEvent(ev, out); return true; }
    if (ev.action === 'flickCancel') audio.playSE('padCancel');   // ます目のまん中へ戻して離した：やめる（2026-12-21）
    return ev.action === 'aimCancel' || ev.action === 'flickCancel';
  },
  function pause(ev) {
    if (ev.action !== 'pause') return false;
    clock.togglePause('esc');
    return true;
  },
  /** フリック（2026-12-08）：その向きへ攻撃。左上のボタンの上からは、なぞらない */
  function flick(ev, out) {
    if (ev.action !== 'flick') return false;
    const d = !clock.paused && !isBound() && !hud.slotAt(ev.x, ev.y) ? dir8(ev.vx, ev.vy) : null;
    if (d) out.push({ action: 'attackDir', dx: d.dx, dy: d.dy, source: 'pointer' });
    return true;
  },
  (ev) => isSkill(ev) && clock.time < app.skillGuardUntil,   // おかわりの誘いを、2 のキーでふりきった直後
  /** スキル（2026-12-08）：まず攻撃準備に入って、場所・範囲を見せる（クリックで発動） */
  (ev) => !clock.paused && !isBound() && isSkill(ev) && aimSkillEnter(ev),
  function screens(ev) {
    if (ev.action === 'log') floatLog.toggleHistory();
    else if (ev.action === 'menu') { if (!atBase()) openStatus(); }   // ステージ中はステータスだけ。拠点では、それぞれの置き物から開く
    else return false;
    return true;
  },
  () => clock.paused,
  /** 深呼吸（2026-12-09。N キー・左上の〜の枠）：ターンを使わない。拘束の最中も押せる（そのクリックは、もがきに数えない） */
  function breath(ev, out, box) {
    if (ev.action === 'breath') { if (!ev.repeat) tryBreath(); return true; }
    if (ev.action !== 'click' || !combat.bound || hud.slotAt(ev.x, ev.y)?.kind !== 'breath') return false;
    tryBreath();
    box.clickUsed = true;
    return true;
  },
  /** 拘束中：もがく。拘束役のチャームポイントの上をクリックすると、触れてしまう（その 1 回は連打に数えない）。背後の子には届かない */
  function bound(ev, out, box) {
    if (!isBound()) return false;
    if (ev.action === 'click' && combat.bound && clock.time - app.lastStruggleAt > B.boundTouch.mashGuardSec) {
      const hit = boundCharm.hitAt(ev.x, ev.y);
      if (hit && combat.boundTouch(hit.unit)) box.clickUsed = true;
    }
    if (!exploration.phaseBusy() && ev.action === 'struggle' && !box.clickUsed) {
      combat.struggle();
      app.lastStruggleAt = clock.time;
    }
    return true;
  },
  /** 抜け出した直後の連打（クリック・Enter）：捨てる。連打が続くあいだは、捨て続ける */
  function releaseGuard(ev) {
    if (clock.time >= app.releaseGuardUntil || (ev.action !== 'click' && ev.action !== 'struggle')) return false;
    app.releaseGuardUntil = Math.min(app.releaseGuardEnd, Math.max(app.releaseGuardUntil, clock.time + B.bound.releaseGuard.idleSec));
    return true;
  },
  (ev) => ev.action === 'click' && !combat.bound && hudButtonAt(ev.x, ev.y),
  /** 一枚絵の上のクリックは、移動にしない。チャームポイントの上なら、触れてしまう */
  function charm(ev) {
    if (ev.action !== 'click' || !charmTouch.contains(ev.x, ev.y)) return false;
    const { hover, unit } = charmTouch;
    const invited = charmTouch.invitedAttr() === hover?.attr;
    if (hover && unit && canExplore() && inputGate.canAct() && !exploration.phaseBusy() && exploration.doCharmTouch(unit, hover.attr, { invited })) {
      charmTouch.invite = null;
      charmTouch.flash();
      charmTouch.hide();
    }
    return true;
  },
  /** 敵を調べる：Shift＋右クリック・中クリック・V キー（カーソルの先）。向きは変えない */
  function inspect(ev) {
    if (ev.action !== 'inspect' && !(ev.action === 'look' && ev.shift)) return false;
    inspectAt(ev.x ?? input.pointer.x, ev.y ?? input.pointer.y);
    return true;
  },
  function tile(ev, out) {
    if (ev.action !== 'click' && ev.action !== 'look') return false;
    out.push({ ...clickedTile(ev), action: ev.action === 'click' ? 'clickTile' : 'faceTile', source: 'pointer' });
    return true;
  },
  function map(ev) {
    if (ev.action !== 'map') return false;
    if (!mapReadable(exploration)) {
      floatLog.push({ text: '地図の心得を失っている', color: 'gold', mark: '◇' });
      return true;
    }
    save.settings.showMinimap = !save.settings.showMinimap;
    scheduleSave(save);
    return true;
  }
];

/** 行動に割り当てていないキー：開発の表示（F3） */
function rawKey(code) {
  if (code === 'F3' && DEBUG_ENABLED) debugHud.toggle();   // 2026-12-09：配った exe では使えない（core/debugFlag.js）
  else if (debugHud.visible && code.startsWith('Digit')) debugKeys.runDebugKey(code);
}

export function handleInput() {
  app.holdCue = null;   // 探索の外へ出た（シーン・選択など）ときに、前のコマの輪が残らないように
  app.inspectCue = null;
  if (takenByScene() || takenByEncore()) return;
  aimFrame();
  inspectHoldFrame();
  if (takenByPrelude()) return;
  const actions = [];
  const box = { clickUsed: false };
  for (const ev of [...input.drain(), ...pendingUiActions.splice(0)]) {
    if (!HANDLERS.some((h) => h(ev, actions, box))) actions.push(ev);
  }
  // soon：敵の番・演出の最中・入力の間（inputGate）で、もうすぐ自分の番。マウスの操作を少しのあいだ取っておく（2026-12-09。2026-12-25：入力の間も）
  const ready = inputGate.canAct() && !exploration.phaseBusy();
  exploration.handleEvents(actions, canExplore() && ready, { soon: canExplore() && !ready });
  for (const code of input.drainRaw()) rawKey(code);
}
