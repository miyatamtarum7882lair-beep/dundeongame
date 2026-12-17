// File: src/battle/girls/sweetOnee.js
// 甘やかしお姉さん（docs/girls/sweetOnee.md）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   安心（0〜100。主人公につく）：なでられる・甘やかしを受け入れる・そばで何もしない・ほかの子に吸われて慰められる、で溜まる
//     見た目はやさしいが、溜まるほど損。80 で「付け込み」：とろとろ甘やかしドレインが来る。100 で捕まると、はじめから身を任せている
//   はじめは襲わず、なでて安心させる（拘束を選びにくい）。付け込みのあとは、抱き寄せて吸う
//   数値は balance.js の girls.sweetOnee、台詞は data/dialogue/sweetOnee.js の sys
import { SWEET_DIALOGUE } from '../../data/dialogue/sweetOnee.js';
import { treeFlag, webCfg } from '../skillTree.js';
import { addMeter, crossed, nearestOf, sayLater, pick } from './common.js';

const ID = 'sweetOnee';
const K_RELIEF = 'sweetOnee.relief';
const SYS = SWEET_DIALOGUE.sys;
const DRAINS = ['sweetDrain', 'sweetUltHug'];

const cfg = (c) => webCfg(c.p, 'sweetOnee', c.B) ?? c.B.girls.sweetOnee;   // 2026-12-11：スキルウェブの cfg の効果を重ねる
const flag = (c, id) => treeFlag(c.p, ID, `sweet.${id}`, c.B);
const reliefOf = (c) => c.meter(K_RELIEF);
const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));
const reliefK = (c) => Math.min(1, reliefOf(c) / cfg(c).relief.max);
export const exploitAt = (c) => (flag(c, 'early') ? cfg(c).relief.exploitAtEarly : cfg(c).relief.exploitAt);

function addRelief(c, n, e = null) {
  const R = cfg(c).relief;
  if (n < 0 && flag(c, 'slow')) n *= 0.5;
  const before = reliefOf(c);
  const after = addMeter(c, K_RELIEF, n, { max: R.max, label: '安心', color: '#ffc6dc', popupAt: 10 });
  const t = crossed(before, after, [exploitAt(c), R.meltAt]);
  if (t == null) return;
  const who = e ?? nearestOf(c, ID, { visible: true })?.unit;
  // なでる手（チャームポイントのイベント）：付け込みの合図・骨抜きで、手のアップがゆっくり下りてくる
  if (who) c.charmGlimpse(who, 'hand', 'glimpse', { key: ID, gap: 0, scale: t === exploitAt(c) ? 0.9 : 1.1, sec: t === exploitAt(c) ? 1.6 : 2.0 });
  if (t === exploitAt(c)) {
    // 付け込みの合図：微笑みが一瞬だけ変わり、手のまわりにピンクの光が灯る
    if (who) {
      const b = c.body(who);
      c.fx({ type: 'ring', x: b.x, y: b.y - 30, r: 40, color: '#ff4fa3', width: 4, alpha: 0.9, life: 0.8 });
      c.fx({ type: 'burst', x: b.x, y: b.y - 34, shapes: ['heart', 'dot'], colors: ['#ff4fa3', '#ffc6dc', '#ffffff'], count: 14, speed: [30, 90], size: [3, 7], life: 0.8, glow: true });
      sayLater(c, who, 0.3, SYS.exploit);
    }
    c.emit('log', 'girlNote', { text: '甘やかしお姉さんの手が、ピンクに光った……（付け込みが来る。離れるか攻撃すれば、逃げられる）' });
    c.emit('se', { id: 'warning', gain: 0.7 });
  } else if (who) sayLater(c, who, 0.3, SYS.deep);
}

export const sweetKit = {
  id: ID,

  drainMul(e, skillId) {
    const R = cfg(this).relief;
    const k = reliefK(this);
    let m = DRAINS.includes(skillId) ? (1 + k * R.drainMax) * (flag(this, 'drain') ? cfg(this).drainUp : 1) : 1 + k * R.drainOther;
    if (flag(this, 'soft')) m *= 1 + 0.3 * k;
    return m;
  },

  bindMul(e, b) {
    let m = 1 + reliefK(this) * cfg(this).relief.drainOther;
    if (b.skillId === 'sweetHold' && flag(this, 'hold')) m *= cfg(this).holdUp;
    return m;
  },

  skillHit(e, pl) {
    const R = cfg(this).relief;
    const { skillId } = pl;
    e.sweetActedTurn = this.exp.turnCount;
    if (skillId === 'sweetPat') {
      addRelief(this, flag(this, 'pat') ? R.patUp : R.pat, e);
      // 付け込み：なでられると、甘えに近づいてしまう（2026-11-23）
      if (reliefOf(this) >= exploitAt(this) && Math.max(Math.abs(e.tx - this.exp.hero.tx), Math.abs(e.ty - this.exp.hero.ty)) > 1) {
        this.pullHeroToward(e, 1);
        const h = this.exp.hero;
        this.fx({ type: 'callout', delay: 0.3, x: this.body(h).x, y: this.head(h).y - 80, text: '……甘えに、近づいてしまう', color: '#ffb3d9', size: 16, life: 1.6 });
      }
    }
    else if (skillId === 'sweetHeart') {
      addRelief(this, R.heart, e);
      if (flag(this, 'gaze')) this.handleEvents(this.conditions.addStatus('gazeLocked', 2), e, skillId);
    } else if (skillId === 'sweetBeckon') {
      if (reliefOf(this) >= R.temptAt) this.pullHeroToward(e, 1);   // 安心 60 から：ふらふらと近づいてしまう
    } else if (skillId === 'sweetUltPat') addRelief(this, 40, e);
    else if (skillId === 'sweetRest') addRelief(this, 10, e);
  },

  /** ほかの子の技が当たった：そばにいれば「よしよし」と慰める（安心が上がる） */
  otherHit(other) {
    const R = cfg(this).relief;
    const near = nearestOf(this, ID, { visible: true });
    if (!near || near.dist > R.nearDist || other.speciesId === ID) return;
    addRelief(this, flag(this, 'comfort') ? R.comfortUp : R.comfort, near.unit);
    if (near.unit.sweetComfortFloor !== this.floorKey()) {
      near.unit.sweetComfortFloor = this.floorKey();
      sayLater(this, near.unit, 0.8, SYS.comfort);
    }
  },

  choice(e, skillId, answer) {
    const R = cfg(this).relief;
    if (answer === 'accept') addRelief(this, R.accept, e);
    else if (answer === 'timeout') addRelief(this, R.accept / 2, e);
    else if (answer === 'resist') addRelief(this, -(flag(this, 'lie') ? 3 : R.resistDown), e);
  },

  bindStart(e) {
    const bound = this.bound;
    if (!bound || bound.binders[0]?.unit !== e) return;
    if (reliefOf(this) >= cfg(this).relief.meltAt) {
      bound.surrenderRate = Math.min(1, bound.surrenderRate + cfg(this).relief.surrender * (flag(this, 'deep') ? 1.5 : 1));
      this.refreshBoundRequirement();
    }
  },

  bindSecond(e, b) {
    b.sweetSec = (b.sweetSec ?? 0) + 1;
    if (b.sweetSec >= cfg(this).holdReliefEvery) {
      b.sweetSec = 0;
      addRelief(this, 5, e);
    }
  },

  bindEnd(e) {
    if (flag(this, 'cling')) e.clingUntil = this.exp.turnCount + cfg(this).cling.turns;
  },

  damaged(e) {
    addRelief(this, -cfg(this).relief.hitDown, e);
    if (Math.random() < 0.3) this.speak(e, pick(SYS.hit));
  },

  killed(e) {
    if (!this.exp.units.some((u) => u !== e && u.speciesId === ID && u.hp > 0)) this.setMeter(K_RELIEF, 0);
    this.speak(e, SYS.killed);
  },

  turnEnd() {
    const R = cfg(this).relief;
    const turn = this.exp.turnCount;
    const near = nearestOf(this, ID);
    if (!near) return;
    // 終わらないゆりかご：彼女のいる階では、安心が 30 から
    const run = this.save.currentRun;
    if (flag(this, 'cradle') && run.sweetCradleFloor !== this.floorKey()) {
      run.sweetCradleFloor = this.floorKey();
      if (reliefOf(this) < R.completeStart) this.setMeter(K_RELIEF, R.completeStart);
    }
    if (this.bound) return;
    if (near.dist <= R.nearDist && near.unit.sweetActedTurn !== turn) addRelief(this, R.idlePerTurn, near.unit);   // そばで、何もしなかった
    // 安心 60 から：そばでじっとしていると、力が抜けていく（魔力漏出）
    const N = this.B.tactics.sweetNap;
    if (reliefOf(this) >= N.at && near.dist <= N.dist && !this.conditions.has('manaLeak')) {
      this.handleEvents(this.conditions.addStatus('manaLeak', N.turns), near.unit, null);
      sayLater(this, near.unit, 0.3, 'ほら、力を抜いて……ぜんぶ、お姉さんに預けて');
      this.charmGlimpse(near.unit, 'hand', 'glimpse', { key: ID, gap: this.B.charmGlimpse.sweet.gap, scale: 0.85, sec: 1.4 });   // なでる手
    }
    else if (near.dist >= R.awayDist) addRelief(this, -R.awayDown);
  },

  /** 見守り（ウェブのブリッジ）：安心が低いうちは近づかずに見守る（間を取る）。付け込める安心になったら、一気に詰める */
  act(e) {
    if (!flag(this, 'ai') || this.bound) return false;
    if (e.planned && e.intent && e.intent.kind !== 'move') return false;   // 2026-11-30：予告を守る（技・様子見などを予告した番は、立ち回りで動かない）
    const hero = this.exp.hero;
    const d = cheb(e, hero);
    const A = cfg(this).ai;
    if (reliefOf(this) < exploitAt(this)) {
      if (d <= A.watchDist - 1) return Boolean(this.exp.fleeStep?.(e, [hero]));
      if (d <= A.watchDist + 1) return true;   // 見守る（その場で待つ）
      return false;
    }
    if (d >= 2) {
      this.exp.stepTowardUnit?.(e, hero);
      if (cheb(e, hero) >= 2) this.exp.stepTowardUnit?.(e, hero);
      return true;
    }
    return false;
  },

  weights(e, actions, dist) {
    const R = cfg(this).relief;
    const r = reliefOf(this);
    const exploit = r >= exploitAt(this);
    const turn = this.exp.turnCount;
    for (const a of actions) {
      if (DRAINS.includes(a.skillId)) a.weight = exploit && dist <= 1 ? a.weight * 8 : 0;   // 付け込みのときだけ
      else if (a.category === 'bind') a.weight *= exploit ? 3 : 0.3;   // はじめは襲わない
      if (a.skillId === 'sweetRest' && r >= R.temptAt) a.weight *= 2;
      if (a.category === 'bind' && (e.clingUntil ?? -1) >= turn) a.weight *= cfg(this).cling.bindMul;
      if (['sweetUltPat', 'sweetUltLull'].includes(a.skillId)) a.weight *= 1.6;
    }
  }
};
