// File: src/app/wire/soloScene.js
import { expText } from '../../ui/expText.js';
// 配線：単独の場面・おかわり・自分から近づく誘い（2026-12-27。src/main.js から切り出し）
import { ATTRS } from '../../data/enemies.js';
import { combat, later, battleFx, exploration, save } from '../core.js';
import { charmTouch, soloView, soloAnchorWorld, boundCharm, encoreShow, charmBurn, charmStrike, charmDocks } from '../battleViews.js';
import { effects } from '../mapViews.js';
import { holdClicks } from '../scene.js';
import { expPopupRef } from './drains.js';

combat.on('soloScene', (info) => {
  charmTouch.invite = null;
  soloView.show(info);
});
combat.on('soloPulse', ({ lost = 0 } = {}) => soloView.onDrain(Math.min(1, 0.35 + lost / Math.max(1, expPopupRef() * 0.4))));   // 吸われた量が多いほど、たくさん吸い込まれる

combat.on('soloDrainPopup', ({ unit, amount, delay = 0 }) => {
  if (!(amount > 0)) return;
  later(delay, () => {
    const p = soloAnchorWorld(unit);
    if (p) battleFx.handle({ type: 'damage', x: p.x, y: p.y, text: `EXP -${expText(amount)}`, style: 'exp', big: true });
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
combat.on('encoreEnd', (e) => {
  encoreShow.hide();
  effects.encoreEnded(e);
  holdClicks({ skills: true });   // ふりきるための連打（クリック・2 のキー）を、移動やスキルにしない
});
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
