// File: src/battle/girls/stage3/twins.js
// ささやきの双子（docs/stage3/design.md 5-4・5-5）：甘いほう（twinAngel）と、意地悪なほう（twinDevil）。二人で一組。
//   命令（甘いほう。甘い命令 twaOrder が当たると）：時間制限つき（order.sec 秒。リアルタイム）
//     ・「じっとして」：時間が切れるまで、何もしない（ターンを進めない）と従ったことになる
//     ・「こっちを向いて」：時間が切れたとき、彼女の方を向いていれば従ったことになる
//     従う：我慢が少し戻る（obeyMp）・しつけ +train。従わない：我慢が削れる（disobeyMp）
//   ないしょ話（意地悪なほう。ないしょ話 twdSecret のとき、姉が 2 マス以内）：次の命令が逆になる（従うと損・従わないのが正解）。
//     見分ける手がかり：命令の台詞の語尾が、意地悪なほうの口調になる
//   両耳（2026-11-28 に作り替え）：二人とも耳拘束（battle/combatEarLock.js）。甘いほうは左耳、意地悪なほうは右耳を好む。
//     二人で両耳に吸い付くと、左右交互に振り向かないとほどけず、方向つきの予告の音が聞こえなくなる。両耳のあいだ、二人の吸う量 +20%
//   しつけ 100：二人同時に「おやすみ♡」。主人公が自分から横になり、甘いほうに拘束される。そのまま果てると、負けの証「双子のしつけ済み」
import { STAGE3_DIALOGUE } from '../../../data/dialogue/stage3.js';
import { webCfg } from '../../skillTree.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { addMeter, sayLater, pick } from '../common.js';

const A = 'twinAngel';
const D = 'twinDevil';
const K = 'twinAngel.train';
const SA = STAGE3_DIALOGUE[A].sys;
const SD = STAGE3_DIALOGUE[D].sys;
const cfg = (c) => webCfg(c.p, A, c.B, [D]).order;   // 双子は二人で一つのしくみ：二人のウェブの cfg を重ねる

export const trainOf = (c) => c.meter(K);
const alive = (c, id) => c.exp.units.filter((u) => u.kind === 'enemy' && u.speciesId === id && u.hp > 0);

export function addTrain(c, n) {
  return addMeter(c, K, n, { max: cfg(c).trainMax, label: 'しつけ', color: '#9fd0ff', popupAt: 5 });
}

/** 命令を出す（甘いほう） */
export function giveOrder(c, e) {
  const run = c.save.currentRun;
  const C = cfg(c);
  const kind = Math.random() < 0.5 ? 'still' : 'face';
  const reversed = Boolean(run.twinTrick);
  run.twinTrick = false;
  const sec = C.sec * (c.markMul?.('twinOrder') ?? 1);
  run.twinOrder = { kind, owner: e.id, sec, total: sec, turn: c.exp.turnCount ?? 0, reversed };
  const line = kind === 'still' ? 'じっとして……？ ね、いい子だから' : 'こっちを、向いて？';
  const said = reversed ? `${line.replace(/[？?]$/, '')}……なーんてね♡` : line;   // 逆の命令：語尾が、意地悪なほうの口調
  c.speak(e, said);
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 100, text: `命令：${kind === 'still' ? 'じっとして' : 'こっちを向いて'}（${Math.round(sec)} 秒）`, color: '#9fd0ff', size: 20, life: Math.min(3, sec), wobble: 0.05 });
  c.emit('se', { id: 'warning', gain: 0.6 });
  return run.twinOrder;
}

/** 命令の時間が切れた：従ったか */
function judgeOrder(c) {
  const run = c.save.currentRun;
  const o = run.twinOrder;
  run.twinOrder = null;
  if (!o) return;
  const e = c.exp.units.find((u) => u.id === o.owner && u.hp > 0);
  const hero = c.exp.hero;
  let obeyed;
  if (o.kind === 'still') obeyed = (c.exp.turnCount ?? 0) === o.turn;
  else obeyed = Boolean(e && hero.dir && Math.sign(e.tx - hero.tx) === Math.sign(hero.dir.dx) && Math.sign(e.ty - hero.ty) === Math.sign(hero.dir.dy));
  const C = cfg(c);
  const hs = c.hs;
  const hb = c.body(hero);
  const hy = c.head(hero).y;
  const bad = (rate, text) => {
    const lose = Math.min(c.mpRoom(), Math.round(hs.maxMp * rate * (c.markMul?.('twinOrder') < 1 ? 1.5 : 1) * c.defMul({ soft: true })));
    hs.mp -= lose;
    if (lose > 0) c.fx({ type: 'damage', x: hb.x, y: hy - 26, text: `我慢 -${lose}`, style: 'mp', big: true });
    c.fx({ type: 'callout', x: hb.x, y: hy - 90, text, color: '#ff9fd0', size: 20, life: 1.6 });
  };
  if (o.reversed) {
    if (obeyed) {
      addTrain(c, C.train);
      bad(C.disobeyMp * 2, 'ひっかかった……（逆の命令だった）');
      const d = alive(c, D)[0];
      if (d) c.speak(d, pick(SD.trick));
    } else c.fx({ type: 'callout', se: ['shakeOff', 0.8], x: hb.x, y: hy - 90, text: 'うその命令を、見抜いた', color: '#9fe3ff', size: 18, life: 1.4 });
  } else if (obeyed) {
    const add = Math.min(hs.maxMp - hs.mp, Math.round(hs.maxMp * C.obeyMp));
    hs.mp += add;
    addTrain(c, C.train);
    if (add > 0) c.fx({ type: 'damage', x: hb.x, y: hy - 26, text: `我慢 +${add}`, style: 'heal' });
    if (e) c.speak(e, pick(SA.good));
  } else {
    bad(C.disobeyMp, '命令に、従わなかった');
    if (e) c.speak(e, pick(SA.bad));
  }
  c.emit('persist');
  if (trainOf(c) >= C.trainMax) run.twinSleepPending = true;
}

/** 両耳：二人が、左右の耳に吸い付いている（耳拘束。battle/combatEarLock.js） */
export function bothEars(c) {
  const L = c.earLocks?.() ?? [];
  const twin = (l) => c.exp.units.some((u) => u.id === l.id && (u.speciesId === A || u.speciesId === D));
  return L.some((l) => l.side === 'L' && twin(l)) && L.some((l) => l.side === 'R' && twin(l));
}

/** しつけ 100：二人同時に「おやすみ♡」。自分から横になって、甘いほうに拘束される */
function sleepTogether(c) {
  const run = c.save.currentRun;
  const a = alive(c, A)[0];
  if (!a || c.bound || c.solo || c.choice || c.climax.isClimax()) return;
  run.twinSleepPending = false;
  a.twinSleep = true;
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 120, text: '「「おやすみ♡」」……両耳から、同時に', color: '#9fd0ff', size: 24, wobble: 0.08, life: 2.2 });
  c.emit('log', 'girlNote', { text: 'しつけが満ちた……双子の「おやすみ」で、自分から横になってしまう' });
  c.startBound(a, 'twaBind', true, { answer: 'accept', drainMul: 1.3 });
  setMeterSafe(c, Math.round(cfg(c).trainMax * 0.6));
}
const setMeterSafe = (c, v) => c.setMeter(K, v);

export const twinAngelKit = {
  id: A,

  skillHit(e, pl) {
    if (pl.skillId === 'twaOrder' || pl.skillId === 'twaSig') giveOrder(this, e);
    if (pl.skillId === 'twaPraise') addTrain(this, cfg(this).train + 5);
    if (pl.skillId === 'twaAsk') addTrain(this, 15);   // 「いうこと、聞いてくれる？」が当たった
  },

  choice(e, skillId, answer) {
    if (answer === 'accept') addTrain(this, 30);
  },

  /** リアルタイム：命令の時間・両耳 */
  realtime(dt) {
    const run = this.save.currentRun;
    if (run.twinOrder && !this.bound && !this.solo && !this.climax.isClimax()) {
      run.twinOrder.sec -= dt;
      if (run.twinOrder.sec <= 0) judgeOrder(this);
    }
    if (this.bound || this.solo || this.defeated || this.climax.isClimax()) return;
    if (!bothEars(this)) { this.twinEarsSaid = false; return; }
    if (!this.twinEarsSaid) {   // 両耳：二人の声が、両方の耳から同時に
      this.twinEarsSaid = true;
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 150, text: '「「両耳、もーらった♡」」', color: '#ff9fd0', size: 22, life: 2.0, wobble: 0.06 });
    }
  },

  turnEnd() {
    if (this.save.currentRun.twinSleepPending) sleepTogether(this);
  },

  /** しつけで果てた：負けの証「双子のしつけ済み」 */
  climaxStart() {
    const a = this.climaxBinders?.().map((b) => b.unit).find((u) => u?.speciesId === A && u.twinSleep);
    if (!a) return;
    a.twinSleep = false;
    this.gainMark('twins', 1, { delay: 1.4 });
  },

  /** 両耳のとき、どちらの子も吸う量 +20% */
  drainMul() {
    return bothEars(this) ? 1.2 : 1;
  },

  weights(e, actions) {
    const ordering = Boolean(this.save.currentRun.twinOrder);
    for (const a of actions) {
      if (a.skillId === 'twaOrder') a.weight *= ordering ? 0 : 2;
      if (a.skillId === 'twaBig') a.weight *= bothEars(this) ? 4 : 0.3;
    }
  },

  killed(e) {
    this.speak(e, SA.killed);
  }
};

export const twinDevilKit = {
  id: D,

  skillHit(e, pl) {
    if (pl.skillId !== 'twdSecret' && pl.skillId !== 'twdSig') return;
    const sis = alive(this, A).find((u) => chebyshev(u.tx, u.ty, e.tx, e.ty) <= 2);
    if (!sis) return;
    this.save.currentRun.twinTrick = true;   // 次の甘い命令は、逆
    for (const u of [e, sis]) {
      const b = this.body(u);
      this.fx({ type: 'callout', x: b.x, y: this.head(u).y - 34, text: 'ひそひそ……', color: '#ff9fd0', size: 15, life: 1.6, rise: 8 });
    }
    sayLater(this, e, 0.4, pick(SD.secret));
    this.emit('log', 'girlNote', { text: '双子が、ないしょ話をしている……（次の命令は、信じないほうがいいかもしれない）' });
  },

  drainMul() {
    return bothEars(this) ? 1.2 : 1;
  },

  weights(e, actions) {
    const sisNear = alive(this, A).some((u) => chebyshev(u.tx, u.ty, e.tx, e.ty) <= 2);
    for (const a of actions) {
      if (a.skillId === 'twdSecret') a.weight *= sisNear && !this.save.currentRun.twinTrick ? 3 : 0.1;
      if (a.skillId === 'twdBig') a.weight *= bothEars(this) ? 4 : 0.3;
    }
  },

  killed(e) {
    this.speak(e, SD.killed);
  }
};
