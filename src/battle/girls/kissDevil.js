// File: src/battle/girls/kissDevil.js
// キス小悪魔（docs/girls/kissDevil.md）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   キスの印（0〜5。魔性は 6）：キスが当たるたびに主人公につく。2 目を離しにくい／3 視線が固定／4 歩み寄る／5 動けない
//   動けない主人公にだけ、深吸いバキュームキス（得意技）。吸い終わると、印は 2 に戻る
//   印は、キスされないまま 2 ターンたつか、彼女に攻撃を当てると 1 つ減る
//   数値は balance.js の girls.kissDevil、台詞は data/dialogue/kissDevil.js の sys
import { KISS_DIALOGUE } from '../../data/dialogue/kissDevil.js';
import { treeFlag, webCfg } from '../skillTree.js';
import { addMeter, crossed, nearestOf, sayLater, pick } from './common.js';
import { cheb } from './girlEvent.js';

const ID = 'kissDevil';
const K_MARK = 'kissDevil.mark';
const SYS = KISS_DIALOGUE.sys;
const VACUUMS = ['kissVacuum', 'kissSoul'];
const MARK_GAIN = { kissPeck: 1, kissTriple: 1, kissHoming: 1, kissAsk: 1, kissPrison: 0 };

const cfg = (c) => webCfg(c.p, 'kissDevil', c.B) ?? c.B.girls.kissDevil;   // 2026-12-11：スキルウェブの cfg の効果を重ねる
const flag = (c, id) => treeFlag(c.p, ID, `kiss.${id}`, c.B);
const markMax = (c) => (flag(c, 'queen') ? cfg(c).mark.maxComplete : cfg(c).mark.max);   // くちびるの女王（ブリッジ）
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
  c.fx({ type: 'callout', se: ['meterTick', 1, { n: Math.min(12, Math.floor(after)) }], x: hb.x - 46, y: c.head(hero).y - 18, text: `💋×${Math.floor(after)}`, color: '#ff4f9a', size: 15, life: 1.0, rise: 10 });
  // 近づく唇（チャームポイントのイベント）：印が増えるたびに、唇のアップが一段ずつ大きく、長く迫ってくる。印 5 で画面いっぱい
  const k = Math.min(M.pinAt, Math.floor(after));
  const full = after >= M.pinAt && before < M.pinAt;
  c.charmGlimpse(e, 'mouth', 'glimpse', { key: ID, gap: c.B.charmGlimpse.kiss.gap, force: full, scale: full ? 1.2 : 0.5 + 0.12 * k, sec: full ? 2.0 : 0.7 + 0.15 * k });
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
    if (Math.random() < 0.3) this.speak(e, pick(SYS.hit));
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
    // 合図：印が 3 になると、階の子みんなに主人公の居場所を知らせる（1 階に 1 回）
    if (marksOf(this) >= this.B.tactics.kissSignal.at && run.kissSignalFloor !== this.floorKey()) {
      const me = nearestOf(this, ID);
      if (me) {
        run.kissSignalFloor = this.floorKey();
        let n = 0;
        for (const u of this.exp.units) if (u.kind === 'enemy' && u.hp > 0 && !u.lured) { u.lured = true; n++; }
        const b = this.body(me.unit);
        this.fx({ type: 'burst', x: b.x, y: this.head(me.unit).y - 10, shapes: ['lips', 'heart'], colors: ['#ff4f9a', '#ffffff'], count: 16, speed: [80, 220], size: [5, 9], life: 1.0, gravity: -60, glow: true });
        this.emit('se', { id: 'kissAir', tx: me.unit.tx, ty: me.unit.ty, gain: 0.9 });   // 2026-12-11：SE（前は無音）
        sayLater(this, me.unit, 0.2, 'みんな〜、ここにいるよ♡ ちゅっ♡');
        if (n) this.emit('log', 'girlNote', { text: `キス小悪魔の合図……階の子たちに、居場所を知られた（${n} 人）` });
      }
    }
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

  /** 取り囲みキス（ウェブのブリッジ）：印が少ないうちは離れて、投げキッスで印を重ねる。印 3 から一気に詰める */
  act(e) {
    if (!flag(this, 'ai') || this.bound) return false;
    if (e.planned && e.intent && e.intent.kind !== 'move') return false;   // 2026-11-30：予告を守る（技・様子見などを予告した番は、立ち回りで動かない）
    const hero = this.exp.hero;
    const d = cheb(e, hero);
    const A = cfg(this).ai;
    if (marksOf(this) < A.closeAt && d <= A.keepDist - 1) return Boolean(this.exp.fleeStep?.(e, [hero]));
    if (marksOf(this) >= A.closeAt && d >= 2) {
      this.exp.stepTowardUnit?.(e, hero);
      if (cheb(e, hero) >= 2) this.exp.stepTowardUnit?.(e, hero);   // 一気に詰める（2 歩）
      return true;
    }
    return false;
  },

  weights(e, actions, dist) {
    if (flag(this, 'ai')) {
      const few = marksOf(this) < cfg(this).ai.closeAt;
      for (const a of actions) {
        if (few && a.skillId && (this.B.skills[a.skillId]?.range ?? 1) > 1) a.weight *= 2;   // 印を重ねる（遠くから）
        if (!few && a.category === 'bind') a.weight *= 2;                                     // 詰めたら、抱きしめキス
      }
    }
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
