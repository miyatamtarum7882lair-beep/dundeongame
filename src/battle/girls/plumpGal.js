// File: src/battle/girls/plumpGal.js
// むちむちギャル（docs/girls/plumpGal.md。ユニーク）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   全身ホールド：胸から吸う拘束だが、足の弱さも重なる（胸と足の両方）
//   見物：ほかの子が主人公を拘束していると、攻撃せずに 2 マスまで寄って眺める。見られているあいだは「見とれ癖」が効く
//   ときめき（彼女につく。0〜100）：主人公が彼女の見える所で果てると +25（誰が果てさせても）。ホールド中もたまる
//     40：果てるところを見ると、彼女も吸う（おこぼれ）　70：特等席の観賞　100：全身ホールドが強くなる
//   数値は balance.js の girls.plumpGal（data/stage1Girls.js）、台詞は data/dialogue/plumpGal.js の sys
import { PLUMP_DIALOGUE } from '../../data/dialogue/plumpGal.js';
import { treeFlag } from '../skillTree.js';
import { attrWeakMul } from '../weakness.js';
import { addMeter, crossed, nearestOf, sayLater, pick } from './common.js';

const ID = 'plumpGal';
const K_THRILL = 'plumpGal.thrill';
const SYS = PLUMP_DIALOGUE.sys;
const WATCHES = ['plumpWatch'];

const cfg = (c) => c.B.girls.plumpGal;
const flag = (c, id) => treeFlag(c.p, ID, `plump.${id}`, c.B);
const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));
export const thrillOf = (c) => c.meter(K_THRILL);
const watchDist = (c) => (flag(c, 'far') ? cfg(c).watchDistFar : cfg(c).watchDist);
/** ほかの子が主人公を拘束している（彼女は見物に回る） */
const boundByOthers = (c, e) => Boolean(c.bound && !c.bound.binders.some((b) => b.unit === e));

export function addThrill(c, n, e = null) {
  const T = cfg(c).thrill;
  if (n > 0 && flag(c, 'fast')) n *= T.fastMul;
  const before = thrillOf(c);
  const after = addMeter(c, K_THRILL, n, { max: T.max, label: 'ときめき', color: '#ff6f9f', popupAt: 8 });
  const t = crossed(before, after, [T.watchAt, T.bestAt]);
  if (t == null) return after;
  const who = e ?? nearestOf(c, ID, { visible: true })?.unit;
  if (t === T.bestAt) {
    if (who) sayLater(c, who, 0.3, SYS.best);
    c.emit('log', 'girlNote', { text: 'むちむちギャルのときめきが最高潮……全身ホールドが強くなった' });
  } else c.emit('log', 'girlNote', { text: 'むちむちギャルが、目を輝かせている……（特等席の観賞が来る）' });
  return after;
}

export const plumpKit = {
  id: ID,

  /** 見物している（主人公が見える所で） */
  watching() {
    const near = nearestOf(this, ID, { visible: true });
    return Boolean(near && near.dist <= watchDist(this));
  },

  drainMul(e, skillId) {
    return WATCHES.includes(skillId) && flag(this, 'hold') ? 1.3 : 1;
  },

  /** 全身ホールド：胸と足の両方（足の弱さも重なる） */
  bindMul(e, b) {
    if (b.skillId !== 'plumpHold') return 1;
    let m = attrWeakMul(this.p, 'foot');
    if (flag(this, 'bust')) m *= 1.2;
    if (flag(this, 'hold')) m *= 1.3;
    if (thrillOf(this) >= cfg(this).thrill.bestAt) m *= cfg(this).bestBindMul;
    return m;
  },

  skillHit(e, pl) {
    const { skillId } = pl;
    if (skillId === 'plumpThigh') this.handleEvents(this.conditions.addStatus('pinned', flag(this, 'sandwich2') ? 2 : 1), e, skillId);
    else if (skillId === 'plumpCome') this.handleEvents(this.conditions.addStatus('gazeLocked', flag(this, 'appeal') ? 2 : 1), e, skillId);
  },

  /** むちむちプレス：隣に降りてきたら、そのまま全身ホールド */
  strikeHit(e) {
    if (this.bound || cheb(e, this.exp.hero) > 1) {
      this.handleEvents(this.conditions.addStatus('pinned', 1), e, null);
      return;
    }
    this.startBound?.(e, 'plumpHold');
  },

  bindStart(e) {
    if (!this.bound?.binders.some((b) => b.unit === e) || !flag(this, 'call')) return;
    for (const u of this.exp.units) if (u.kind === 'enemy' && u !== e) u.lured = true;   // 呼びこみ：階の子が寄ってくる
    this.emit('log', 'girlNote', { text: 'むちむちギャルの声で、階の子たちが集まってくる……' });
  },

  bindSecond(e, b) {
    if (b.skillId !== 'plumpHold') return;
    b.plumpSec = (b.plumpSec ?? 0) + 1;
    if (b.plumpSec < cfg(this).thrill.holdEvery) return;
    b.plumpSec = 0;
    addThrill(this, cfg(this).thrill.hold * (flag(this, 'together') ? 2 : 1), e);
  },

  damaged(e) {
    addThrill(this, -cfg(this).thrill.hitDown, e);
    if (Math.random() < 0.3) this.speak(e, SYS.hit);
  },

  killed(e) {
    this.speak(e, SYS.killed);
  },

  /** 主人公が果てた：見える所にいれば、ときめく（誰が果てさせても）。40 からは、おこぼれを吸う */
  climaxStart() {
    const near = nearestOf(this, ID, { visible: true });
    if (!near || near.dist > watchDist(this)) return;
    const C = cfg(this);
    this.save.currentRun.plumpLastSeen = this.exp.turnCount;
    addThrill(this, C.thrill.watch, near.unit);
    if (thrillOf(this) >= C.thrill.leechAt) this.gimmickDrain(near.unit, flag(this, 'leech') ? C.leechUp : C.leech, 'bust', 'おこぼれ');
    if (flag(this, 'seen')) this.gainWeakness('gaze', C.seenWeak, { delay: 1.4 });
    sayLater(this, near.unit, 1.0, SYS.seen);
    // 見ーちゃった♡（チャームポイントのイベント）：果てさせた子の絵のあとに、彼女の胸と脚が大きく映る
    const G = this.B.charmGlimpse.plump;
    const u = near.unit;
    this.later(G.seenDelay, () => {
      if (!this.exp.units.includes(u)) return;
      this.charmGlimpse(u, 'bust', 'climax', { key: ID, scale: 1.1, sec: 1.6 });
      const h = this.head(u);
      this.fx({ type: 'callout', x: h.x, y: h.y - 40, text: '見ーちゃった♡', color: '#ff6f9f', size: 26, wobble: 0.1, life: 1.8, rise: 10 });
      this.emit('se', { id: 'gazeLock', gain: 0.8 });
    });
  },

  turnEnd() {
    const near = nearestOf(this, ID);
    if (!near) return;
    const r = this.save.currentRun;
    // 特等席（チャームポイントのイベント）：見物を始めたら、画面の右上から小さく見ている（見物のあいだ）
    const watch = plumpKit.watching.call(this);
    if (watch && !r.plumpDockShown) {
      const seer = nearestOf(this, ID, { visible: true })?.unit;
      if (seer) this.emit('charmDock', { slot: 'plump', unit: seer, attr: 'bust' });
    }
    r.plumpDockShown = watch;
    const T = cfg(this).thrill;
    r.plumpLastSeen ??= this.exp.turnCount;
    if (this.exp.turnCount - r.plumpLastSeen >= T.boredTurns) {   // 果てるところを見ないまま：冷める
      r.plumpLastSeen = this.exp.turnCount;
      addThrill(this, -T.bored);
    }
  },

  /** 見物：ほかの子が拘束していると、2 マスまで寄って眺める。見物上手（ブリッジ）：主人公が弱るまでは、自分から詰めない */
  act(e) {
    const hero = this.exp.hero;
    const d = cheb(e, hero);
    if (boundByOthers(this, e)) {
      if (d > cfg(this).watchStand) this.exp.stepTowardUnit?.(e, hero);
      if (e.plumpWatchKey !== this.bound) {
        e.plumpWatchKey = this.bound;
        if (this.exp.map.isVisible?.(e.tx, e.ty)) sayLater(this, e, 0.4, pick(SYS.watch));
      }
      return true;   // 見物（攻撃しない）
    }
    return false;
  },

  weights(e, actions, dist) {
    const T = cfg(this).thrill;
    const lowMp = this.hs.mp <= this.hs.maxMp * cfg(this).ai.lowMp;
    for (const a of actions) {
      if (WATCHES.includes(a.skillId)) a.weight = thrillOf(this) >= T.watchAt && dist <= 1 ? a.weight * 8 : 0;   // ときめき 70 から
      if (flag(this, 'ai') && !lowMp && a.category === 'bind') a.weight *= 0.3;   // 見物上手：弱るまで待つ
      if (flag(this, 'ai') && lowMp && a.category === 'bind') a.weight *= 2;
      if (['plumpUltWrap', 'plumpUltSeat'].includes(a.skillId)) a.weight *= 1.6;
    }
  }
};
