// File: src/battle/selfPress.js
// 拘束中に「自分から押し付けてしまう」（右クリック長押し / F キー長押し）。デメリットしかない行為。
//   押している間   吸われる量が drainMul 倍。脱出の進みが戻っていき、拘束役の蓄積デバフが毎秒進む
//   贈り物         拘束役の贈り物（呪いの装備）を着けていると、段ごとに吸われる量・蓄積がさらに増え、
//                  ときどき贈り物が深く食い込み（段が上がる）、その子への負け癖が進む
// 押すのをやめれば、すぐに元に戻る（拘束が早く終わることはない）。
import { conditionOfRace } from './economy.js';
import { ATTRS } from '../data/enemies.js';

const PRESS_LINES = [
  'ふふ、自分から押し付けてきた♡',
  'あれ？ 逃げるんじゃなかったの？ ……かわいい♡',
  'そんなに欲しいんだ……いいよ、ぜんぶ吸ってあげる',
  'ほら、もっと。自分で、ぎゅーって♡'
];
const GIFT_LINES = [
  'わたしの贈り物、着けたまま押し付けてくるんだ……♡ もう、わたしのものだね',
  'ほら、贈り物が食い込んでく……♡ 自分で締め付けてるんだよ？',
  'その印、もっと濃くしてあげる♡'
];

export class SelfPress {
  /** @param {import('./combat.js').Combat} combat */
  constructor(combat) {
    this.combat = combat;
    this.fxTimer = 0;
    this.secTimer = 0;
    this.giftTimer = 0;
  }

  get S() { return this.combat.B.selfPress; }

  /** その拘束役から受ける吸収の倍率（押していなければ 1） */
  drainMulFor(unit) {
    const bound = this.combat.bound;
    if (!bound?.pressing) return 1;
    const gift = this.combat.eco.giftLevel(unit.speciesId);
    return this.S.drainMul * (1 + this.S.giftDrainPerLevel * gift) * (bound.selfLocked ? this.S.lockedDrainMul : 1);
  }

  // 押し付け続けて、自分から離れられなくなった：絶頂するまで拘束が続く。重い代償
  lock(bound) {
    const c = this.combat;
    const S = this.S;
    const { p } = c;
    bound.selfLocked = true;
    bound.escapeProgress = 0;
    bound.choiceDrainMul = (bound.choiceDrainMul ?? 1) * S.lockedClimaxMul;   // 絶頂の吸い上げも重くなる
    const hero = c.exp.hero;
    const hb = c.body(hero);
    const hy = c.head(hero).y;
    for (const { unit, attr } of bound.binders) {
      const byRace = p.debuffs.loseHabit.byRace;
      const before = byRace[unit.speciesId] ?? 0;
      const next = Math.min(c.B.habit.loseMax, before + S.lockLose);
      if (next > before) {
        byRace[unit.speciesId] = next;
        c.emit('log', 'loseHabitUp', { name: unit.name, stage: next });
      }
      const a = p.resistances[attr] !== undefined ? attr : null;
      if (a) {
        const cur = p.resistances[a];
        p.resistances[a] = Math.max(c.B.resist.floor, cur - S.lockResistDrop);
        if (p.resistances[a] !== cur) c.emit('log', 'resistDown', { attr: ATTRS[a]?.label ?? a, from: cur, to: p.resistances[a] });
      }
      const th = c.theme(unit);
      c.fx({ type: 'swirl', x: hb.x, y: hb.y - 10, shapes: ['heart', 'ribbon', 'heartLine'], colors: [th.main, '#b85cff', '#ffd6ec'], count: 24, r0: 140, r1: 8, turns: 1.8, life: 1.1, size: [6, 11], glow: true });
    }
    c.fx({ type: 'wash', color: '#c2006b', alpha: 0.45, mode: 'full', life: 1.6, inSec: 0.1 });
    c.fx({ type: 'callout', x: hb.x, y: hy - 120, text: '（もう……自分から、離れられない……♡）', color: '#ff2d86', size: 28, life: 2.2, rise: 12 });
    c.fx({ type: 'callout', delay: 0.6, x: hb.x, y: hy - 80, text: '絶頂するまで、逃げられない', color: '#ff9fd0', size: 18, life: 2.0 });
    c.fallSting(1);
    c.emit('se', { id: 'conditionPermanent', delay: 0.4 });
    const u = bound.binders[0].unit;
    c.later(0.5, () => c.speak(u, 'あーあ、自分から来ちゃった♡ ……もう離してあげない。からっぽになるまで、ね？'));
    c.emit('log', 'selfPressLocked', { name: u.name });
    c.emit('persist');
  }

  /** 拘束中、毎フレーム。dt はゲーム内の秒、holding は押しているか */
  update(dt, holding) {
    const c = this.combat;
    const bound = c.bound;
    if (!bound || dt <= 0 || c.defeated) return;
    const S = this.S;
    const wasPressing = bound.pressing;
    const byHand = Boolean(holding);   // 自分で押しているか（勝手に押し付けているときは false）
    // 離れられなくなったら、押していなくても押し付け続ける。乳圧の催眠でも、勝手に押し付けてしまう
    if (bound.selfLocked) holding = true;
    if ((bound.forcedPressSec ?? 0) > 0) {
      bound.forcedPressSec -= dt;
      holding = true;
    }
    bound.pressing = Boolean(holding);
    if (!holding) {
      this.fxTimer = 0;
      this.secTimer = 0;
      bound.holdSec = 0;
      return;
    }
    bound.holdSec = (bound.holdSec ?? 0) + dt;
    if (!bound.selfLocked && bound.holdSec >= S.lockSec) this.lock(bound);
    const hero = c.exp.hero;
    const hb = c.body(hero);
    const giftTotal = bound.binders.reduce((sum, b) => sum + c.eco.giftLevel(b.unit.speciesId), 0);
    bound.pressSec = (bound.pressSec ?? 0) + dt;
    if (!wasPressing) {
      bound.pressCount = (bound.pressCount ?? 0) + 1;
      if (bound.pressCount === 1) {
        c.fx({ type: 'callout', x: hb.x, y: c.head(hero).y - 80, text: '（自分から、押し付けて……♡）', color: '#ff4fa3', size: 22, life: 1.4 });
        const u = bound.binders[Math.floor(Math.random() * bound.binders.length)].unit;
        c.speak(u, giftTotal > 0 && c.eco.giftLevel(u.speciesId) > 0 ? GIFT_LINES[0] : PRESS_LINES[Math.floor(Math.random() * PRESS_LINES.length)]);
        c.emit('log', 'selfPress', { name: u.name });
        c.fallSting(0.6);
      }
    }
    // 脱出の進みが、押し付けるほど戻っていく
    if (byHand) bound.escapeProgress = Math.max(0, bound.escapeProgress - bound.requiredClicks * S.escapeLossPerSec * dt);
    // 演出：主人公から拘束役へハートが流れ込む
    this.fxTimer += dt;
    if (this.fxTimer >= S.fxEverySec) {
      this.fxTimer = 0;
      for (const { unit } of bound.binders) {
        const th = c.theme(unit);
        const gifted = c.eco.giftLevel(unit.speciesId) > 0;
        c.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 12 }, to: c.head(unit), shapes: gifted ? ['heart', 'ribbon', 'heartLine'] : ['heart', 'heartLine'], colors: [th.main, '#ffd6ec', gifted ? '#b85cff' : th.glow], count: gifted ? 9 : 5, size: [4, 8], life: 0.6, glow: true });
      }
      c.emit('se', { id: 'pafuDrain', gain: 0.5 });
    }
    // 毎秒：拘束役の蓄積デバフが進む（贈り物の段ぶん強く）
    this.secTimer += dt;
    while (this.secTimer >= 1) {
      this.secTimer -= 1;
      for (const { unit } of bound.binders) {
        const condId = conditionOfRace(unit.speciesId);
        const gift = c.eco.giftLevel(unit.speciesId);
        const lockMul = bound.selfLocked ? S.lockedCondMul : 1;
        if (condId) c.handleEvents(c.conditions.gain(condId, S.condPerSec * lockMul * (1 + S.giftCondPerLevel * gift), { floorKey: c.floorKey() }), unit, null);
      }
    }
    // 贈り物を着けていると：ときどき贈り物が深く食い込み、負け癖が進む
    if (giftTotal > 0) {
      this.giftTimer += dt;
      if (this.giftTimer >= S.giftTickSec) {
        this.giftTimer = 0;
        for (const { unit, attr } of bound.binders) {
          const gift = c.eco.giftLevel(unit.speciesId);
          if (!gift) continue;
          if (Math.random() < S.giftDeepenChance * gift) {
            c.eco.forceGift(unit, attr);
            c.speak(unit, GIFT_LINES[1 + Math.floor(Math.random() * (GIFT_LINES.length - 1))]);
          }
          if (Math.random() < S.giftLoseChance * gift) {
            const byRace = c.p.debuffs.loseHabit.byRace;
            const before = byRace[unit.speciesId] ?? 0;
            if (before < c.B.habit.loseMax) {
              byRace[unit.speciesId] = before + 1;
              c.emit('log', 'loseHabitUp', { name: unit.name, stage: before + 1 });
            }
          }
        }
        c.emit('persist');
      }
    }
  }
}
