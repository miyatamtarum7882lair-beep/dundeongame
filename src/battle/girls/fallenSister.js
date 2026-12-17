// File: src/battle/girls/fallenSister.js
// 堕ちたシスター（docs/girls/fallenSister.md）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   審判のカウント（主人公につく。5 → 0）：出会うと刻まれる。彼女の技が当たる・そばで何もしないと減る。叩くと 1 戻る。離れていると止まる
//     1 で鐘が鳴って知らせる。0 になると、彼女が歩み寄って「審判の踏みしめ」。審判のあと、また 5 から
//   数値は balance.js の girls.fallenSister（data/stage1Girls.js）、台詞は data/dialogue/fallenSister.js の sys
import { SISTER_DIALOGUE } from '../../data/dialogue/fallenSister.js';
import { treeFlag, webCfg } from '../skillTree.js';
import { nearestOf, sayLater, pick } from './common.js';

const ID = 'fallenSister';
const K_COUNT = 'fallenSister.count';
const SYS = SISTER_DIALOGUE.sys;
const VIOLET = '#9a7bff';

const cfg = (c) => webCfg(c.p, 'fallenSister', c.B) ?? c.B.girls.fallenSister;   // 2026-12-11：スキルウェブの cfg の効果を重ねる
const flag = (c, id) => treeFlag(c.p, ID, `sister.${id}`, c.B);
const run = (c) => c.save.currentRun;
const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));
export const counting = (c) => Boolean(run(c).sisterCounting);
export const countOf = (c) => c.meter(K_COUNT);
const zero = (c) => counting(c) && countOf(c) <= 0;
const freezeDist = (c) => (flag(c, 'far') ? cfg(c).count.freezeDistFar : cfg(c).count.freezeDist);

/** 数を読み上げる（頭の上と、その子の言葉） */
function showCount(c, e, n) {
  const hero = c.exp.hero;
  if (hero) {
    const hb = c.body(hero);
    c.fx({ type: 'callout', x: hb.x + 40, y: c.head(hero).y - 70, text: n <= 0 ? '審判' : `あと ${n}`, color: VIOLET, size: n <= 1 ? 24 : 19, life: 1.4, rise: 10 });
  }
  const line = SYS.count[cfg(c).count.start - n];
  if (e && line) sayLater(c, e, 0.4, line);
}

/** カウントを始める（出会った） */
export function startCount(c, e) {
  const C = cfg(c).count;
  run(c).sisterCounting = true;
  const n = flag(c, 'early') ? C.startEarly : C.start;
  c.setMeter(K_COUNT, n);
  c.emit('log', 'girlNote', { text: `堕ちたシスターが、審判のカウントを刻んだ（あと ${n}。0 で審判。叩くと戻り、離れると止まる）` });
  showCount(c, e, n);
}

/** カウントを n にする（0〜start）。1 で鐘、0 で審判の用意 */
function setCount(c, n, e) {
  const C = cfg(c).count;
  const before = countOf(c);
  const after = Math.max(0, Math.min(C.start, n));
  if (after === before) return;
  c.setMeter(K_COUNT, after);
  if (after > before) return;
  showCount(c, e, after);
  if (after === 1) {
    // 振り上げた脚（チャームポイントのイベント）：鐘とともに、黒いストッキングの脚が掲げられる
    if (e) c.charmGlimpse(e, 'foot', 'glimpse', { key: ID, gap: c.B.charmGlimpse.sister.gap, scale: 0.9, sec: 1.6 });
    c.fx({ type: 'wash', color: VIOLET, alpha: 0.22, mode: 'edge', life: 1.2, inSec: 0.05 });
    c.emit('se', { id: 'holyChime', gain: 0.9 });
    c.emit('log', 'girlNote', { text: '鐘が鳴った……審判のカウント、あと 1（次で審判の踏みしめ。叩くか、離れれば止まる）' });
  } else if (after === 0) {
    c.fx({ type: 'wash', color: '#3a1f55', alpha: 0.32, mode: 'full', life: 1.0, inSec: 0.05 });
    c.emit('se', { id: 'warning' });
    c.emit('log', 'girlNote', { text: '審判のカウントが 0 になった……堕ちたシスターが、歩み寄ってくる' });
    if (e) sayLater(c, e, 0.2, SYS.zero);
  }
}

/** カウントを減らす（その子が近くにいないと、止まっている） */
function countDown(c, n, e) {
  if (!counting(c)) startCount(c, e);
  const near = nearestOf(c, ID);
  if (!near || near.dist > freezeDist(c)) return;
  setCount(c, countOf(c) - n, e ?? near.unit);
}

export const sisterKit = {
  id: ID,

  drainMul(e, skillId) {
    if (skillId === 'sisterJudge' && flag(this, 'judgeUp')) return cfg(this).judgeDrainUp;
    return 1;
  },

  bindMul(e, b) {
    return b.skillId === 'sisterLegs' && flag(this, 'legs') ? 1.3 : 1;
  },

  skillHit(e, pl) {
    const C = cfg(this).count;
    const { skillId } = pl;
    e.sisterActedTurn = this.exp.turnCount;
    if (skillId === 'sisterJudge') {
      // 審判が済んだ：赦しなき鐘（足に弱い）・数え直し
      if (flag(this, 'bell')) this.gainWeakness('foot', cfg(this).bellWeak, { delay: 1.2 });
      run(this).sisterJudgeTurn = this.exp.turnCount;   // 数えられて果てる（climaxKind.js）
      // 踏み下ろし（チャームポイントのイベント）：掲げた脚が、大きく踏み下ろされる
      this.charmGlimpse(e, 'foot', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.25, sec: 1.4 });
      this.fx({ type: 'shake', power: 1.4 });
      this.emit('se', { id: 'collectStomp', gain: 1 });
      this.setMeter(K_COUNT, flag(this, 'double') ? C.afterJudgeDouble : C.afterJudge);
      run(this).sisterCounting = true;
      return;
    }
    if (skillId === 'sisterDecree') countDown(this, flag(this, 'decree3') ? C.decreeUp : C.decree, e);
    else countDown(this, C.hit, e);
    if (skillId === 'sisterKneel' && countOf(this) <= C.kneelStunAt) this.handleEvents(this.conditions.addStatus('pinned', 1), e, skillId);
    if (skillId === 'sisterStep' && flag(this, 'gloss') && Math.random() < 0.25) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, skillId);
    if (skillId === 'sisterSlit') this.handleEvents(this.conditions.addStatus('gazeLocked', 2), e, skillId);
  },

  /** ほかの子の技が当たった：そばで見ていれば、それも数える（1 ターンに 1 回） */
  otherHit(other) {
    if (!counting(this) || other?.speciesId === ID) return;
    const near = nearestOf(this, ID, { visible: true });
    if (!near || near.dist > this.B.tactics.sisterChorus.dist) return;
    const r = run(this);
    if (r.sisterChorusTurn === this.exp.turnCount) return;
    r.sisterChorusTurn = this.exp.turnCount;
    setCount(this, countOf(this) - 1, near.unit);
  },

  strikeHit(e) {
    countDown(this, cfg(this).count.hit, e);
  },

  choice(e, skillId, answer) {
    if (answer === 'accept') countDown(this, cfg(this).count.prayAccept, e);
  },

  damaged(e) {
    if (!counting(this) || flag(this, 'steady') || zero(this)) return;
    setCount(this, countOf(this) + 1, e);
    if (Math.random() < 0.3) this.speak(e, pick(SYS.hit));
  },

  killed(e) {
    if (this.exp.units.some((u) => u !== e && u.speciesId === ID && u.hp > 0)) return;
    run(this).sisterCounting = false;
    this.setMeter(K_COUNT, 0);
    this.speak(e, SYS.killed);
  },

  /** 審判で果てた（2026-11-23）：数え直しは、もっと少ない数から（afterJudgeClimax。ウェブ「二重の審判」でさらに 1 少なく） */
  climaxStart() {
    const C = cfg(this).count;
    if (run(this).sisterJudgeTurn !== this.exp.turnCount) return;
    const n = Math.max(1, (C.afterJudgeClimax ?? 3) - (flag(this, 'double') ? 1 : 0));
    if (countOf(this) > n) this.setMeter(K_COUNT, n);
    run(this).sisterCounting = true;
    const me = nearestOf(this, ID);
    if (me) sayLater(this, me.unit, 2.5, '……審判で果てるとは。次は、もっと早く参ります');
  },

  turnEnd() {
    const C = cfg(this).count;
    const near = nearestOf(this, ID, { visible: true });
    if (!near) return;
    if (!counting(this)) { startCount(this, near.unit); return; }   // 出会った
    if (this.bound || zero(this)) return;
    // そばで、何もしなかった：idleEvery ターンごとに 1 つ
    if (near.dist <= C.nearDist && near.unit.sisterActedTurn !== this.exp.turnCount) {
      const r = run(this);
      r.sisterIdle = (r.sisterIdle ?? 0) + 1;
      if (r.sisterIdle >= C.idleEvery) {
        r.sisterIdle = 0;
        setCount(this, countOf(this) - 1, near.unit);
      }
    }
  },

  /** カウント 0：歩み寄る（2 歩）。沈黙の歩み（ウェブのブリッジ）：数が多いうちは間合いを取る */
  act(e) {
    if (this.bound) return false;
    const hero = this.exp.hero;
    const d = cheb(e, hero);
    if (zero(this)) {
      if (d < 2) return false;
      this.exp.stepTowardUnit?.(e, hero);
      if (cheb(e, hero) >= 2) this.exp.stepTowardUnit?.(e, hero);
      return true;
    }
    if (!flag(this, 'ai')) return false;
    if (e.planned && e.intent && e.intent.kind !== 'move') return false;   // 2026-11-30：予告を守る（技・様子見などを予告した番は、立ち回りで動かない）
    const A = cfg(this).ai;
    if (countOf(this) > A.closeAt && d < A.keepDist - 1) return Boolean(this.exp.fleeStep?.(e, [hero]));
    if (countOf(this) <= A.closeAt && d >= 2) {
      this.exp.stepTowardUnit?.(e, hero);
      if (cheb(e, hero) >= 2) this.exp.stepTowardUnit?.(e, hero);
      return true;
    }
    return false;
  },

  weights(e, actions, dist) {
    const z = zero(this);
    for (const a of actions) {
      if (a.skillId === 'sisterJudge') a.weight = z && dist <= 1 ? a.weight * 20 : 0;   // 審判は、0 のときだけ
      else if (z && a.category !== 'move') a.weight *= 0.1;
      if (flag(this, 'ai') && !z && countOf(this) > cfg(this).ai.closeAt && (this.B.skills[a.skillId]?.range ?? 1) > 1) a.weight *= 2;   // 宣告を重ねる
      if (['sisterUltSaint', 'sisterUltDoom'].includes(a.skillId)) a.weight *= 1.6;
    }
  }
};
