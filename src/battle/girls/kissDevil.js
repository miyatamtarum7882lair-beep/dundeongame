// File: src/battle/girls/kissDevil.js
// キス小悪魔（docs/girls/kissDevil.md）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   キスの印（0〜5。完全体は 6）：キスが当たるたびに主人公につく。2 目を離しにくい／3 視線が固定／4 歩み寄る／5 動けない
//   動けない主人公にだけ、深吸いバキュームキス（得意技）。吸い終わると、印は 2 に戻る
//   印は、キスされないまま 2 ターンたつか、彼女に攻撃を当てると 1 つ減る
//   数値は balance.js の girls.kissDevil、台詞は data/dialogue/kissDevil.js の sys
import { KISS_DIALOGUE } from '../../data/dialogue/kissDevil.js';
import { treeFlag, treeComplete } from '../skillTree.js';
import { addMeter, crossed, nearestOf, sayLater } from './common.js';

const ID = 'kissDevil';
const K_MARK = 'kissDevil.mark';
const SYS = KISS_DIALOGUE.sys;
const VACUUMS = ['kissVacuum', 'kissSoul'];
const MARK_GAIN = { kissPeck: 1, kissTriple: 1, kissHoming: 1, kissAsk: 1, kissPrison: 0 };

const cfg = (c) => c.B.girls.kissDevil;
const flag = (c, id) => treeFlag(c.p, ID, `kiss.${id}`, c.B);
const markMax = (c) => (treeComplete(c.p, ID) ? cfg(c).mark.maxComplete : cfg(c).mark.max);
export const marksOf = (c) => c.meter(K_MARK);

/** 印をつける・減らす。しきい値を越えたら、ひとことと、動けない状態 */
function addMarks(c, n, e) {
  const M = cfg(c).mark;
  const before = marksOf(c);
  const after = addMeter(c, K_MARK, n, { max: markMax(c) });
  c.save.currentRun.kissLastMark = c.exp.turnCount;
  if (after <= before) return;
  const hero = c.exp.hero;
  const hb = c.body(hero);
  c.fx({ type: 'burst', x: hb.x, y: c.head(hero).y - 10, shapes: ['lips'], colors: ['#ff4f9a', '#b04fff', '#ffffff'], count: 3 + after, speed: [30, 90], size: [5, 9], life: 0.7, gravity: -30 });
  c.fx({ type: 'callout', x: hb.x - 46, y: c.head(hero).y - 18, text: `💋×${Math.floor(after)}`, color: '#ff4f9a', size: 15, life: 1.0, rise: 10 });
  const t = crossed(before, after, [M.faceAt, M.walkAt, M.pinAt]);
  if (t === M.faceAt) sayLater(c, e, 0.5, SYS.mark3);
  else if (t === M.walkAt) sayLater(c, e, 0.5, SYS.mark4);
  if (after >= M.pinAt && before < M.pinAt) pin(c, e);
}

/** 印 5：動けない */
function pin(c, e) {
  const M = cfg(c).mark;
  const turns = flag(c, 'longPin') ? M.pinTurnsLong : M.pinTurns;
  c.handleEvents(c.conditions.addStatus('pinned', turns), e, null);
  c.save.currentRun.kissPinned = true;
  const hero = c.exp.hero;
  const hb = c.body(hero);
  c.fx({ type: 'wash', color: '#ff4f9a', alpha: 0.3, mode: 'edge', life: 1.6, inSec: 0.1 });
  c.fx({ type: 'callout', delay: 0.2, x: hb.x, y: c.head(hero).y - 120, text: 'キスで、体が動かない……', color: '#ff4f9a', size: 24, wobble: 0.06, life: 2.0 });
  sayLater(c, e, 0.6, SYS.mark5);
  c.emit('log', 'girlNote', { text: 'キスの印が 5 つ……体が動かない（深吸いバキュームキスが来る）' });
  c.emit('se', { id: 'heartBurst', gain: 0.8 });
}

export const kissKit = {
  id: ID,

  drainMul(e, skillId) {
    const C = cfg(this);
    const marks = marksOf(this);
    let m = 1 + marks * C.mark.drainPer;
    if (VACUUMS.includes(skillId)) {
      if (flag(this, 'wave')) m *= C.vacuum.waveUp;
      if (flag(this, 'deep')) m *= C.vacuum.drainUp;
      if (marks >= 6) m *= 1.3;   // くちびるの女王：印 6 のバキュームキス
    }
    if (skillId === 'kissTriple' && flag(this, 'feint')) m *= 1.3;   // うそのキス
    return m;
  },

  bindMul() {
    return 1 + marksOf(this) * cfg(this).mark.drainPer;
  },

  skillHit(e, pl) {
    const { skillId } = pl;
    if (VACUUMS.includes(skillId)) {
      // 吸い終わった：印は 2 に戻り、もう一回をねだる
      this.setMeter(K_MARK, Math.min(marksOf(this), cfg(this).mark.afterPin));
      this.conditions.consume('pinned');
      this.save.currentRun.kissPinned = false;
      if (!this.mpSpent()) sayLater(this, e, 0.8, SYS.again);
      return;
    }
    if (skillId === 'kissPrison') {
      addMarks(this, cfg(this).prisonMarks, e);
      return;
    }
    const n = MARK_GAIN[skillId];
    if (n == null) return;
    addMarks(this, n + (flag(this, 'doubleMark') && n > 0 ? 1 : 0), e);
  },

  choice(e, skillId, answer) {
    if (answer === 'accept') addMarks(this, cfg(this).mark.acceptGain, e);   // 自分から目を閉じた（損しかない）
    else if (answer === 'timeout') addMarks(this, 1, e);
  },

  /** 抱きしめキスのあいだ、ときどき印（吸い上げの道 4 段） */
  bindSecond(e, b) {
    if (!flag(this, 'hugMark')) return;
    b.kissHugSec = (b.kissHugSec ?? 0) + 1;
    if (b.kissHugSec >= this.B.girls.kissDevil.hugMarkEvery) {
      b.kissHugSec = 0;
      addMarks(this, 1, e);
    }
  },

  damaged(e) {
    if (marksOf(this) <= 0) return;
    addMeter(this, K_MARK, -cfg(this).mark.hitDown, { max: markMax(this) });
    if (Math.random() < 0.3) this.speak(e, SYS.hit);
  },

  killed(e) {
    this.speak(e, SYS.killed);
  },

  strikeHit(e) {
    addMarks(this, 1, e);   // 降りそそぐキスの雨・キスの大嵐
  },

  turnEnd() {
    const C = cfg(this);
    const M = C.mark;
    const run = this.save.currentRun;
    const turn = this.exp.turnCount;
    const marks = marksOf(this);
    // 動けない状態が終わった：印は 2 に戻る
    if (run.kissPinned && !this.conditions.has('pinned')) {
      run.kissPinned = false;
      if (marks > M.afterPin) this.setMeter(K_MARK, M.afterPin);
    }
    // キスされないまま、しばらくたつと減る
    const decay = flag(this, 'slowDecay') ? M.decayTurnsSlow : M.decayTurns;
    if (marks > 0 && !run.kissPinned && turn - (run.kissLastMark ?? turn) >= decay) {
      addMeter(this, K_MARK, -1, { max: markMax(this) });
      run.kissLastMark = turn;
    }
    // 印のぶんだけ、魅了される（いちばん近い、見えている子へ）
    const near = nearestOf(this, ID, { visible: true });
    const m = marksOf(this);
    if (!near || this.bound || m <= 0) return;
    const e = near.unit;
    const hero = this.exp.hero;
    if (m >= M.gazeAt) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, null);
    if (m >= M.faceAt) hero.setDir?.(e.tx - hero.tx, e.ty - hero.ty);   // 視線が、彼女に固定される
    if (m >= (flag(this, 'walk3') ? M.faceAt : M.walkAt) && near.dist > 1 && !run.kissPinned) {
      if (this.pullHeroToward(e, 1)) {
        const hb = this.body(hero);
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 70, text: 'ふらふらと、彼女のほうへ……', color: '#ff9fd0', size: 16, life: 1.2 });
      }
    }
  },

  weights(e, actions, dist) {
    const C = cfg(this);
    const pinned = this.conditions.has('pinned');
    const m = marksOf(this);
    for (const a of actions) {
      if (VACUUMS.includes(a.skillId)) a.weight = pinned && dist <= 1 ? a.weight * C.vacuum.pinnedWeight * (a.skillId === 'kissSoul' ? 1.5 : 1) : 0;   // 動けない主人公にだけ
      else if (pinned && dist <= 1 && a.category !== 'move') a.weight *= 0.2;   // 動けないなら、まずバキュームキス
      if (a.skillId === 'kissTriple' && m < C.mark.pinAt) a.weight *= 1.4;   // 印を重ねたい
      if (a.category === 'idle' && m === C.mark.walkAt && flag(this, 'tease')) a.weight *= 3;   // キスをおあずけ
      if (['kissPrison', 'kissStorm'].includes(a.skillId)) a.weight *= 1.6;
    }
    // 動けない主人公が離れたところにいる：近づく
    if (pinned && dist > 1) for (const a of actions) if (a.category === 'move') a.weight *= 4;
  }
};
