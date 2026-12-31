// File: src/app/wire/drains.js
// 配線：吸われた数字・痕・吐息（2026-12-27。src/main.js から切り出し）
import { B } from '../../data/balance.js';
import { expNeeded } from '../../battle/damage.js';
import { markDebuffDeepen } from '../../ui/debuffPanel.js';
import { app } from '../state.js';
import { combat, audio, kissMarks, exploration, battleFx, bodyMarks, later, clock, sensual } from '../core.js';
import { atBase, heroHeadScreen, bindQuietMode } from '../scene.js';
import { boundCharm, drainFx, soloView, soloAnchorWorld, levelHud } from '../battleViews.js';
import { effects, world } from '../mapViews.js';
import { charmAnchorWorld } from './skillFx.js';
import { announceLearning } from './webs.js';
import { mulText } from '../../battle/combatDomainSense.js';

// 拘束中に使われた技：その子のチャームポイントの絵の上に出す
combat.on('boundSkillShow', ({ unit, title, sub, color, kind }) => {
  boundCharm.addSkillShow(unit, { title, sub, color, kind }, B.ui.fontFamily);
  audio.playSE(kind === 'bind' ? 'climaxExtend' : 'heartPop', { gain: 0.8 });
});

combat.on('sameAttrTier', (info) => {
  app.sameAttrEmblem = { ...info, age: 0, flash: 1 };
  audio.playSE('climaxExtend', { gain: 0.7 });
});
combat.on('bindDrainPopup', ({ unit }) => {
  if (!app.sameAttrEmblem || !combat.bound) return;
  const b = combat.bound.binders.find((x) => x.unit === unit);
  if (b && b.attr === app.sameAttrEmblem.attr) app.sameAttrEmblem.flash = 1;
});
/** 蜜室で増えた数の印（右肩の「×2」。2026-12-31。色はその蜜室の色） */
const roomTag = (mul) => (mul > 1 ? { text: mulText(mul), color: combat.heroGirlDomain()?.color ?? '#ff4fa3', font: B.ui.fontFamily } : null);
combat.on('bindDrainPopup', ({ unit, exp, mp, pressing, soft }) => {
  boundCharm.addExpPopup(unit, exp, expPopupRef(), B.ui.fontFamily, mp, pressing, B.expPopup.smallRatio / B.expPopup.bigRatio, soft ?? 0.5, combat.drainBig ? 1 : B.expPopup.normalMaxT, roomTag(combat.expRoom ?? 1));   // いちばん大きな文字は、経験値ドレインが主体の技と絶頂だけ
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
let lastFillSe = -Infinity;
// 大きさの基準：主人公が次のレベルに上がるのに必要な経験値 × bigRatio で最大
export function expPopupRef() {
  return Math.max(1, (B.battle.exp.ref ?? expNeeded(combat.hs.level, B)) * B.expPopup.bigRatio * combat.stackedFallMul());
}
combat.on('enemyExperience', ({ enemy, amount: units, shown, big, room = 1 }) => {
  if (enemy?.bonding) return;   // こすり合わせ中に得た経験値は、ポップアップしない（うるさくなるので）
  const amount = Math.round(shown ?? units);   // 見せるのは、主人公が失ったのと同じ本物の単位
  if (!(amount > 0)) return;   // 見せない分（見入っている間の MP など）
  world.noteDrain(enemy, Boolean(big));   // 吸った子の合図：目の光・立ちのぼる気とハート・舌なめずり（2026-12-20）
  const cur = pendingExpPopups.get(enemy);
  if (cur) {
    cur.amount += amount;
    cur.big ||= Boolean(big);
    cur.room = Math.max(cur.room, room);
    return;
  }
  pendingExpPopups.set(enemy, { amount, big: Boolean(big), room });
  later(B.expPopup.mergeSec, () => {
    const total = pendingExpPopups.get(enemy)?.amount ?? amount;
    const bigOk = pendingExpPopups.get(enemy)?.big ?? false, tag = roomTag(pendingExpPopups.get(enemy)?.room ?? 1);
    pendingExpPopups.delete(enemy);
    const ref = expPopupRef();
    // 2026-12-28：吸った子が、ごくっと飲みこんで、満ちる音（その子の側から。core/synth/charm.js）。続けざまの吸い上げ（拘束）では、間をあける
    const heldBy = Boolean(combat.bound?.binders.some((binder) => binder.unit === enemy));
    if (exploration.units.includes(enemy) && total / ref >= 0.02 && clock.time - lastFillSe >= (heldBy ? 4.5 : 0.9)) {
      lastFillSe = clock.time;
      const k = Math.min(1, Math.sqrt(total / ref));
      combat.emit('se', { id: 'drainFill', tx: enemy.tx, ty: enemy.ty, delay: 0.1, gain: 0.7 + 0.4 * k, params: { k: k < 0.35 ? 0.2 : k < 0.7 ? 0.5 : 1 } });
    }
    // 拘束中の分は、ドレインパルスごとのポップアップ（bindDrainPopup）で出す
    if (combat.bound?.binders.some((binder) => binder.unit === enemy)) return;
    if (!exploration.units.includes(enemy)) return;
    // その子のシーンの最中は、その子の一枚絵の上に
    const onPortrait = soloView.active() ? soloAnchorWorld(enemy) : charmAnchorWorld(enemy, true);   // チャームポイントの絵が出ていれば、その上に
    const pos = onPortrait ?? { x: combat.body(enemy).x, y: combat.head(enemy).y - 24 };
    battleFx.handle({ type: 'expGain', x: pos.x, y: pos.y, amount: total, ref, low: B.expPopup.smallRatio / B.expPopup.bigRatio, tMax: bigOk ? 1 : B.expPopup.normalMaxT, room: tag });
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
  app.stepAlt = !app.stepAlt;
  audio.playSE('footstep', { params: { alt: app.stepAlt }, gain: 0.8 });
});

combat.on('bindFormation', ({ formation }) => {
  app.bindFormation = formation && formation.ids.length ? formation : null;
  audio.setMuffle(app.bindFormation?.muffle ?? 0);
});
// 小悪魔たちの連携：左右の耳元で囁かれ、しばらく音がこもる
combat.on('uniteWhisper', ({ sec }) => {
  audio.setMuffle(0.7);
  { const h = heroHeadScreen(); if (h) { sensual.breath({ x: h.x - 100, y: h.y + 4 }, { x: h.x - 30, y: h.y + 10 }, 2); sensual.breath({ x: h.x + 100, y: h.y + 4 }, { x: h.x + 30, y: h.y + 10 }, 2); } }   // 左右の耳元へ
  later(sec, () => audio.setMuffle(app.bindFormation?.muffle ?? 0));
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

export function bindQuietDrops(e) {
  if (e?.type !== 'damage' || e.big || !bindQuietMode()) return false;
  return (B.bindQuiet.dropStyles ?? []).includes(e.style);
}
