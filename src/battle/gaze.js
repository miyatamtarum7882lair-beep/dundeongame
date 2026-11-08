// File: src/battle/gaze.js
// 見つめてしまう：マウスで敵の上にカーソルを乗せ続けると、目が離せなくなる。
//   startSec 見つめると「目が離せない」（一時状態）になり、その後 tickSec ごとに、その子の蓄積デバフが少しずつ進む。
//   カーソルを外すと止まる。見つめた時間は、その子ごとに数える（離すとゆっくり冷める）。
// 時間はゲーム内時計（一時停止中は進まない）。
import { conditionOfRace } from './economy.js';
import { ATTRS } from '../data/enemies.js';

// 一枚絵のチャームポイントに触れてしまったときの、その子の声
const TOUCH_LINES = {
  mouth: ['ん……♡ 唇、なぞりたかったの？', 'ふふ、指、ちゅってしてあげる……♡ ほら、もっと奥まで', 'その指先から、ぜんぶ吸っちゃうね♡'],
  bust: ['きゃっ♡ ……触っちゃったね？', 'むにゅって沈んだ……ねえ、もう離せないでしょ？♡', 'そのまま揉んでて？ そのあいだに、ちゅーって吸ってあげる♡'],
  hand: ['ぎゅっ♡ ……やっと、手、つないでくれた', '指、からめちゃお♡ ほら、力が抜けてく……', 'このおてて、もうわたしのだね♡'],
  hip: ['ひゃん♡ お尻、そんなに触りたかった？', 'ふふ、手が吸い付いて離れないね♡', 'ぐりぐり押し付けてあげる……♡ ほら、溶けちゃえ'],
  foot: ['くすぐった……♡ 脚、好きなんだ？', '太もも、すべすべでしょ……♡ もっと撫でて？', 'その手、踏んであげよっか♡'],
  all: ['……触っちゃったね♡', 'ふふ、もう戻れないよ？']
};

const GAZE_LINES = [
  'ん？ ……ずっと見てるね♡',
  'そんなに見つめられたら、照れちゃう……♡ うそ、もっと見て？',
  'ふふ、目、そらせないんだ？',
  'ほら、もっと近くで見ていいんだよ……♡',
  'その目、もうわたしのことしか見てない♡'
];

export class Gaze {
  /** @param {import('./combat.js').Combat} combat */
  constructor(combat) {
    this.combat = combat;
    this.target = null;   // いま見つめている敵
    this.sec = 0;         // 見つめ続けている秒数
    this.tick = 0;
    this.lineIndex = 0;
    this.locked = false;  // 「目が離せない」になったか（この見つめ方で）
  }

  get G() { return this.combat.B.gaze; }

  /** 見つめた度合い（0〜1）。カーソルやハートの演出用 */
  intensity() {
    if (!this.target) return 0;
    return Math.min(1, this.sec / (this.G.startSec + this.G.tickSec * 3));
  }

  /**
   * 毎フレーム呼ぶ。unit: カーソルの下の敵（いなければ null）。dt はゲーム内の秒
   */
  update(dt, unit) {
    const c = this.combat;
    const G = this.G;
    if (!unit || unit.kind !== 'enemy' || c.defeated || !c.exp.units.includes(unit)) {
      if (this.target) this.release();
      return;
    }
    if (unit !== this.target) {
      this.release();
      this.target = unit;
    }
    if (dt <= 0) return;
    this.sec += dt;
    const th = c.theme(unit);
    if (!this.locked && this.sec >= G.startSec) {
      this.locked = true;
      this.tick = 0;
      c.handleEvents(c.conditions.addStatus('gazeLocked', G.statusTurns), unit, null);
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 60, text: '（目が、離せない……♡）', color: th.main, size: 22, life: 1.6 });
      c.fx({ type: 'ring', x: c.body(unit).x, y: c.head(unit).y, r: 40, color: th.main, width: 4, alpha: 0.8, life: 0.6 });
      c.emit('se', { id: 'heartPop', tx: unit.tx, ty: unit.ty, gain: 0.7 });
      c.emit('log', 'gazeLocked', { name: unit.name });
      c.speak(unit, GAZE_LINES[this.lineIndex++ % GAZE_LINES.length]);
    }
    if (!this.locked) return;
    this.tick += dt;
    if (this.tick < G.tickSec) return;
    this.tick -= G.tickSec;
    // 見つめるほど、その子の蓄積デバフが進む（長く見つめるほど少しずつ強く）
    const condId = conditionOfRace(unit.speciesId);
    const amount = G.gainPerTick * (1 + Math.min(G.rampMax, (this.sec - G.startSec) * G.rampPerSec));
    if (condId) c.handleEvents(c.conditions.gain(condId, amount, { floorKey: c.floorKey() }), unit, null);
    c.conditions.addStatus('gazeLocked', G.statusTurns);   // 見つめている間は切れない
    unit.gazedSec = (unit.gazedSec ?? 0) + G.tickSec;
    const hb = c.body(c.exp.hero);
    c.fx({ type: 'flow', from: c.head(unit), to: { x: hb.x, y: c.head(c.exp.hero).y + 4 }, shapes: ['heart', 'heartLine'], colors: [th.main, th.glow, '#ffd6ec'], count: 6, size: [4, 7], life: 0.8, glow: true });
    c.emit('se', { id: 'heartPop', tx: unit.tx, ty: unit.ty, gain: 0.35 });
    if (Math.random() < G.lineChance) c.speak(unit, GAZE_LINES[this.lineIndex++ % GAZE_LINES.length]);
  }

  /**
   * 一枚絵のチャームポイントに触れてしまった。フラッシュバックのような演出と、重いデメリット
   * MP と経験値を吸われ、その部位の耐性が永続で下がり、その子の蓄積デバフが進み、接触癖・負け癖が進む
   */
  touch(unit, attr) {
    const c = this.combat;
    const T = c.B.charmTouch;
    const { p, hs } = c;
    const hero = c.exp.hero;
    const hb = c.body(hero);
    const hy = c.head(hero).y;
    const th = c.theme(unit);
    const label = ATTRS[attr]?.label ?? '';
    const result = { mp: 0, exp: 0, resist: null, lose: false };
    // フラッシュバック（部位ごとに1回ずつ大きく。2回目以降もこちらの演出は出る）
    c.requestFlashback('touch', unit, attr, `charmTouch:${attr}`);
    c.fx({ type: 'wash', color: th.main, alpha: 0.42, mode: 'full', life: 1.4, inSec: 0.08 });
    c.fx({ type: 'flash', color: '#ffffff', alpha: 0.55 });
    c.fx({ type: 'swirl', x: hb.x, y: hy + 10, shapes: ['heart', 'heartLine', 'ribbon'], colors: [th.main, th.glow, '#ffd6ec'], count: 26, r0: 130, r1: 8, turns: 1.6, life: 1.0, size: [6, 11], glow: true });
    c.fx({ type: 'burst', delay: 0.5, x: hb.x, y: hy, shapes: ['heart', 'heart', 'star'], colors: [th.main, '#ff2d86', '#ffffff'], count: 24, speed: [80, 240], size: [6, 12], life: 1.1, glow: true });
    c.fx({ type: 'callout', delay: 0.1, x: hb.x, y: hy - 110, text: `（${unit.name}の${label}に……触れて、しまった♡）`, color: th.main, size: 26, life: 2.0, rise: 14 });
    c.fx({ type: 'shake', power: 0.6 });
    c.emit('se', { id: 'flashbackHit', gain: 0.9 });
    c.emit('se', { id: 'heartPop', delay: 0.2, tx: unit.tx, ty: unit.ty });
    c.emit('drainPulse', { strength: 1 });
    const lines = TOUCH_LINES[attr] ?? TOUCH_LINES.all;
    c.later(0.5, () => { if (c.exp.units.includes(unit)) c.speak(unit, lines[Math.floor(Math.random() * lines.length)]); });
    // 触れた手から、魔力と経験値が吸い出される
    const mp = Math.min(hs.mp, Math.round(hs.maxMp * T.mpRate));
    hs.mp -= mp;
    result.mp = mp;
    if (mp > 0) c.fx({ type: 'damage', delay: 0.4, x: hb.x, y: hy - 30, text: `MP -${mp}`, style: 'mp', big: true });
    c.fx({ type: 'flow', delay: 0.4, from: { x: hb.x, y: hb.y - 10 }, to: c.head(unit), shapes: ['heart', 'dot', 'heartLine'], colors: ['#b85cff', th.main, '#ffd6ec'], count: 24, size: [5, 9], life: 0.8, glow: true });
    const res = c.drainHeroExp(T.expRate);
    result.exp = res.lost;
    if (res.lost > 0) c.fx({ type: 'damage', delay: 0.55, x: hb.x, y: hy - 66, text: `EXP -${res.lost}`, style: 'exp', big: true });
    c.later(0.8, () => c.gainDrainExperience(unit, mp + res.lost * 2));
    // その部位の耐性が、永続で下がる
    if (attr && p.resistances[attr] !== undefined) {
      const cur = p.resistances[attr];
      const next = Math.max(c.B.resist.floor, cur - T.resistDrop);
      p.resistances[attr] = next;
      result.resist = [cur, next];
      if (next !== cur) c.emit('log', 'resistDown', { attr: label, from: cur, to: next });
    }
    // その子の蓄積デバフ
    const condId = conditionOfRace(unit.speciesId);
    if (condId) c.handleEvents(c.conditions.gain(condId, T.condGain, { floorKey: c.floorKey() }), unit, null);
    c.handleEvents(c.conditions.addStatus('charmed', T.charmedTurns), unit, null);
    // 接触癖・負け癖
    const th2 = p.debuffs.touchHabit;
    th2.count += T.touchHabitGain;
    const stage = Math.min(c.B.habit.touchMax, Math.floor(th2.count / c.B.habit.touchPerStage));
    if (stage > th2.stage) {
      th2.stage = stage;
      c.emit('log', 'touchHabitUp', { stage });
      c.deepenDebuff('touch', '接触の記憶');
    }
    if (Math.random() < T.loseChance) {
      const byRace = p.debuffs.loseHabit.byRace;
      const before = byRace[unit.speciesId] ?? 0;
      if (before < c.B.habit.loseMax) {
        byRace[unit.speciesId] = before + 1;
        result.lose = true;
        c.emit('log', 'loseHabitUp', { name: unit.name, stage: before + 1 });
      }
    }
    c.emit('log', 'charmTouched', { name: unit.name, attr: label });
    c.emit('persist');
    this.release();
    return result;
  }

  release() {
    this.target = null;
    this.sec = 0;
    this.tick = 0;
    this.locked = false;
  }
}
