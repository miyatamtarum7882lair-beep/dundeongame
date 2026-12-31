// File: src/app/aiming.js
// 攻撃準備の操作（2026-12-27。src/main.js から切り出し）：長押し・なぞって向き・スキルの場所選び・長押しで調べる
import { overWeapon } from '../ui/exploreHud.js';
import { B } from '../data/balance.js';
import { padCell } from '../core/input.js';
import { app } from './state.js';
import { exploration, combat, save, input, audio, timeMode, clock, floatLog } from './core.js';
import { canExplore, girlShowBusy } from './scene.js';
import { recapView, soloView, enemyChoiceView, charmTouch } from './battleViews.js';
import { aim, hud, effects, clickedTile } from './mapViews.js';
import { inspectEnemy } from './gaze.js';
import { dir8 } from '../ui/aim/dir8.js';
import { denySe } from './denySe.js';

// ---- 攻撃準備（2026-12-08。ui/aimMode.js） ----
/** いま、身ぶり（フリック・長押し）を見るか */
function gesturesOk() {
  return !app.titleActive && !recapView.active() && !soloView.active() && !enemyChoiceView.active() && !exploration.base && (aim.active() || (canExplore() && combat.aimAllowed?.()));
}

/** 長押しを始めた所が、左上の枠・チャームポイントなどの上でないか */
function aimStartOk(x, y) {
  return !hud.slotAt(x, y) && !overWeapon({ x, y }) && !charmTouch.contains(x, y) && !combat.encore;
}

let pendingSkillAim = null;   // 演出の最中に押したスキル（終わったら、攻撃準備へ）

/** 設定「長押しの長さ」の倍率（2026-12-09）：攻撃準備・敵を調べる、どちらの長押しにも掛ける */
function holdMul() {
  return B.aim?.holdSpeedMul?.[save.settings.holdSpeed ?? 'normal'] ?? 1;
}

/** 毎フレーム：身ぶりを見るか・長押しで攻撃準備に入る・向きの更新 */
export function aimFrame() {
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
  app.holdCue = null;
  const holdMs = (B.aim?.holdMs ?? 280) * holdMul();
  const holding = pr && !pr.aim && !aim.active()
    && Math.max(pr.maxD ?? 0, Math.hypot(input.pointer.x - pr.x, input.pointer.y - pr.y)) < (B.aim?.holdSlopPx ?? 10)   // 少しでもなぞり始めたら、長押しにしない
    && canExplore() && !girlShowBusy() && combat.aimAllowed?.() && aimStartOk(pr.x, pr.y);
  if (holding && now - pr.t < holdMs) {
    // 押している間：輪が満ちていく（すぐ離すふつうのクリックでは出さない）
    const delay = Math.min(holdMs - 1, B.aim?.holdCueDelayMs ?? 70);
    const k = (now - pr.t - delay) / (holdMs - delay);
    if (k > 0) app.holdCue = { x: pr.x, y: pr.y, k: Math.min(1, k) };
  }
  if (holding && now - pr.t >= holdMs) {
    pr.aim = true;
    pr.aimAt = now;
    aim.enter(null, true);
    audio.playSE('tick', { gain: 0.6 });
  }
  if (pendingSkillAim && (aim.active() || now > pendingSkillAim.until)) pendingSkillAim = null;
  if (pendingSkillAim && canExplore() && !girlShowBusy()) { const ev = pendingSkillAim.ev; pendingSkillAim = null; aimSkillEnter(ev); }
  aim.update();
}

/** 毎フレーム：敵の上で右ボタンを長押し → 調べる（中ボタンのないマウス・Shift を使わずに）。
 *  見つめる（みとれ）判定はカーソルを止めるだけで起きるので、止めるだけでは開かない。拘束中の右長押しは押し付けなので使わない */
export function inspectHoldFrame() {
  app.inspectCue = null;
  const rp = input.rightPress;
  if (!rp || rp.done) return;
  const H = B.inspectHold ?? {};
  if (combat.bound || timeMode.mode === 'BOUND' || clock.paused || aim.active() || app.inspectOpen) return;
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
  if (k > 0) app.inspectCue = { x: rp.x, y: rp.y, k: Math.min(1, k), color: '#ffb9dc' };
}

/** スキルを押した：使える向きがあれば、攻撃準備へ（なければ、理由を出す） */
export function aimSkillEnter(ev) {
  if (!canExplore() || !combat.aimAllowed?.()) return false;
  if (girlShowBusy()) { pendingSkillAim = { ev, until: performance.now() + 3000 }; return true; }   // 技の演出の最中は入らない：終わったら入る
  const slots = combat.skillSlotIds();
  const id = ev.action === 'skill' ? ev.skillId : slots[ev.action === 'magic' ? 0 : Number(ev.action.slice(5)) - 1];
  if (!id) return true;
  const d0 = exploration.hero.dir ?? { dx: 0, dy: 1 };
  const dirs = [[Math.sign(d0.dx), Math.sign(d0.dy)], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
  const ok = dirs.some(([dx, dy]) => (dx || dy) && !combat.aimPreview(id, dx, dy).why);
  if (!ok) {
    floatLog.push({ text: combat.skillBlocked(id) ?? '今は使えない', color: 'white', mark: '✦' });
    if (combat.heroSealed?.()) { audio.playSE('sealDeny'); hud.sealEvent({ phase: 'deny' }); }   // 封印：押しても開かない（2026-12-21）
    else denySe(combat.skillBlocked(id));
    return true;
  }
  aim.enter(id, false);
  audio.playSE('tick', { gain: 0.6 });
  return true;
}

/** 攻撃準備のあいだの入力 */
export function aimEvent(ev, out) {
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
    // 2026-12-25：クリックを離すのが少し遅れただけ（攻撃準備に入ってすぐ・動かしていない・その向きにだれもいない）：空振りにせず、ふつうのクリック（移動）
    if (!ev.moved && ev.heldMs <= (B.aim?.lateClickMs ?? 0) && !combat.aimPreview(null, d.dx, d.dy).targets.length) {
      aim.exit();
      out.push({ ...clickedTile(ev), action: 'clickTile', source: 'pointer' });
      return;
    }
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
