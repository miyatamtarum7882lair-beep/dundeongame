// File: src/battle/girls/fallenDancer.js
// 堕ちた踊り子（docs/girls/fallenDancer.md）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   熱狂（主人公につく。0〜100）：見える所で踊っていると上がる（流し目・鈴音・舞台の上でも）。叩く・見えない所にいると下がる
//     40：目を奪われる（ときどき勝手に見とれる）　70：腰振り搾りの舞　100：虜の舞台（自分から彼女のほうへ歩いてしまう）
//   誘いの選択肢は増やさない（ふつうの頻度）。誘惑は「見とれ」と「引き寄せ」で表す
//   数値は balance.js の girls.fallenDancer（data/stage1Girls.js）、台詞は data/dialogue/fallenDancer.js の sys
import { DANCER_DIALOGUE } from '../../data/dialogue/fallenDancer.js';
import { treeFlag, webCfg } from '../skillTree.js';
import { addMeter, crossed, nearestOf, sayLater, pick } from './common.js';
import { cheb } from './girlEvent.js';

const ID = 'fallenDancer';
const K_FEVER = 'fallenDancer.fever';
const SYS = DANCER_DIALOGUE.sys;
const SHOWS = ['dancerShow'];

const cfg = (c) => webCfg(c.p, 'fallenDancer', c.B) ?? c.B.girls.fallenDancer;   // 2026-12-11：スキルウェブの cfg の効果を重ねる
const flag = (c, id) => treeFlag(c.p, ID, `dancer.${id}`, c.B);
export const feverOf = (c) => c.meter(K_FEVER);
export const showAt = (c) => (flag(c, 'early') ? cfg(c).fever.showAtEarly : cfg(c).fever.showAt);
export const captureAt = (c) => (flag(c, 'full') ? cfg(c).fever.captureAtEarly : cfg(c).fever.captureAt);

export function addFever(c, n, e = null) {
  const F = cfg(c).fever;
  if (n > 0 && flag(c, 'fast')) n *= F.fastMul;
  if (n < 0 && flag(c, 'sticky')) n *= 0.5;
  const before = feverOf(c);
  const after = addMeter(c, K_FEVER, n, { max: F.max, label: '熱狂', color: '#ff5f7e', popupAt: 6 });
  const t = crossed(before, after, [showAt(c), captureAt(c)]);
  if (t == null) return after;
  const who = e ?? nearestOf(c, ID, { visible: true })?.unit;
  // 舞台の幕（チャームポイントのイベント）：熱狂 40 で腰が揺れながら映り、100 で画面を埋める「虜の舞台」
  if (who) c.charmGlimpse(who, 'hip', 'glimpse', { key: ID, gap: 0, force: true, scale: t === showAt(c) ? 0.95 : 1.3, sec: t === showAt(c) ? 1.6 : 2.6 });
  if (t !== showAt(c)) {
    const hb = c.body(c.exp.hero);
    c.fx({ type: 'wash', color: '#ff5f7e', alpha: 0.3, mode: 'full', life: 2.6, inSec: 0.3 });
    c.fx({ type: 'callout', delay: 0.4, x: hb.x, y: c.head(c.exp.hero).y - 150, text: '虜の舞台', color: '#ffd36b', size: 34, wobble: 0.06, life: 2.4 });
    c.emit('se', { id: 'idolSparkle', gain: 0.9 });
  }
  if (t === showAt(c)) {
    if (who) {
      const b = c.body(who);
      c.fx({ type: 'ring', x: b.x, y: b.y + 20, r: 50, squash: 0.45, color: '#ffd36b', width: 5, alpha: 0.9, life: 0.9 });
      c.fx({ type: 'burst', x: b.x, y: b.y, shapes: ['star', 'heart'], colors: ['#ffd36b', '#ff5f7e', '#ffffff'], count: 16, speed: [40, 120], size: [3, 7], life: 0.9, glow: true });
      sayLater(c, who, 0.3, SYS.show);
    }
    c.emit('log', 'girlNote', { text: '踊り子の腰のコインが、金色に光った……（腰振り搾りの舞が来る。叩くか、見えない所へ）' });
    c.emit('se', { id: 'warning', gain: 0.7 });
  } else {
    if (who) sayLater(c, who, 0.3, SYS.capture);
    c.emit('log', 'girlNote', { text: '熱狂しきった……足が、勝手に踊り子のほうへ向かう（叩くか、見えない所へ）' });
  }
  return after;
}

/** 声援の舞：まわり range マスの子（強化されていない子）に、吸う量 ×1.25（turns ターン） */
function cheer(c, e) {
  const T = c.B.tactics.dancerCheer;
  const turn = c.exp.turnCount;
  if ((e.cheerReady ?? 0) > turn || c.bound?.binders.some((b) => b.unit === e)) return false;
  const hero = c.exp.hero;
  if (cheb(e, hero) <= 1) return false;   // 隣にいるなら、自分で攻める
  const allies = c.exp.units.filter((u) => u.kind === 'enemy' && u !== e && u.hp > 0 && cheb(u, e) <= T.range && (u.cheerUntil ?? -1) < turn);
  if (!allies.length) return false;
  e.cheerReady = turn + T.every;
  const eb = c.body(e);
  c.emit('anim', { unit: e, tag: 'charm' });
  c.emit('se', { id: 'heartBurst', tx: e.tx, ty: e.ty, gain: 0.7 });
  c.fx({ type: 'ring', x: eb.x, y: eb.y + 24, r: 40 + 30 * T.range, squash: 0.45, color: '#ffd36b', width: 5, alpha: 0.8, life: 1.0 });
  for (const u of allies) {
    u.cheerUntil = turn + T.turns;
    const b = c.body(u);
    c.fx({ type: 'flow', from: { x: eb.x, y: eb.y - 20 }, to: { x: b.x, y: b.y - 20 }, shapes: ['star', 'heart'], colors: ['#ffd36b', '#ff5f7e'], count: 6, size: [4, 8], life: 0.6, glow: true });
    c.fx({ type: 'callout', delay: 0.3, x: b.x, y: c.head(u).y - 30, text: `声援 ×${T.mul}`, color: '#ffd36b', size: 15, life: 1.4, rise: 10 });
  }
  if (c.exp.map.isVisible?.(e.tx, e.ty)) sayLater(c, e, 0.2, SYS.cheer);
  c.emit('log', 'girlNote', { text: `堕ちた踊り子の声援の舞：まわりの ${allies.length} 人が、${T.turns} ターン強くなった（吸う量 ×${T.mul}）` });
  return true;
}

export const dancerKit = {
  id: ID,

  drainMul(e, skillId) {
    let m = 1 + Math.min(1, feverOf(this) / cfg(this).fever.max) * cfg(this).fever.drainMax;
    if (SHOWS.includes(skillId) && flag(this, 'showUp')) m *= 1.3;
    return m;
  },

  bindMul(e, b) {
    let m = 1 + Math.min(1, feverOf(this) / cfg(this).fever.max) * cfg(this).fever.drainMax;
    if (b.skillId === 'dancerSeat' && flag(this, 'seat')) m *= 1.3;
    return m;
  },

  skillHit(e, pl) {
    const F = cfg(this).fever;
    const { skillId } = pl;
    if (skillId === 'dancerTurn') {
      addFever(this, F.turn + (flag(this, 'turnUp') ? 10 : 0), e);
      if (flag(this, 'coin') && Math.random() < 0.4) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, skillId);
    } else if (skillId === 'dancerBack') {
      addFever(this, 10, e);
      this.handleEvents(this.conditions.addStatus('gazeLocked', 2), e, skillId);
    } else if (skillId === 'dancerHip') addFever(this, 3, e);
  },

  strikeHit(e) {
    addFever(this, cfg(this).fever.bell, e);   // コインの鈴音
  },

  choice(e, skillId, answer) {
    const F = cfg(this).fever;
    if (answer === 'accept') addFever(this, F.accept, e);
    else if (answer === 'resist') addFever(this, -F.resistDown, e);
  },

  damaged(e) {
    addFever(this, -cfg(this).fever.hitDown, e);
    if (Math.random() < 0.3) this.speak(e, pick(SYS.hit));
  },

  killed(e) {
    this.speak(e, SYS.killed);
  },

  /** 彼女で果てた：熱狂はいったん冷める（アンコール：50 までしか下がらない） */
  climaxStart(units) {
    if (!(units ?? []).some((u) => u?.speciesId === ID)) return;
    const keep = flag(this, 'encore') ? cfg(this).fever.encoreKeep : 0;
    this.setMeter(K_FEVER, Math.min(feverOf(this), keep));
  },

  turnEnd() {
    const F = cfg(this).fever;
    const near = nearestOf(this, ID, { visible: true });
    if (!near) { if (feverOf(this) > 0 && nearestOf(this, ID)) addFever(this, -F.awayDown); return; }
    if (this.bound) return;
    if (near.dist <= F.seeDist) addFever(this, F.perTurn, near.unit);   // 踊りを見ている
    if (this.heroOnStage?.(near.unit)) addFever(this, F.stage, near.unit);   // 舞台の上
    const f = feverOf(this);
    // 40：目を奪われる（勝手に見とれる）
    if (f >= F.dazzleAt && near.dist <= F.seeDist && !this.conditions.has('gazeLocked') && Math.random() < F.dazzleChance) {
      this.handleEvents(this.conditions.addStatus('gazeLocked', 1), near.unit, null);
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 60, text: '踊りに、目を奪われた……', color: '#ff5f7e', size: 18 });
      this.charmGlimpse(near.unit, 'hip', 'glimpse', { key: ID, gap: this.B.charmGlimpse.dancer.gap, scale: 0.85, sec: 1.2 });   // 揺れる腰が、目に入る
      if (Math.random() < 0.5) sayLater(this, near.unit, 0.3, SYS.dazzle);
    }
    // 100：虜の舞台（自分から歩み寄る）
    if (f >= captureAt(this) && near.dist >= 2 && !near.unit.caged && this.exp.walkableFromHero(near.unit.tx, near.unit.ty)) this.pullHeroToward(near.unit, 1);   // 閉じた牢の中の子は、そばへ行って止められないので、引き寄せない（2026-12-31：毎ターン引き戻されて、先へ進めなかった）
  },

  /** 声援の舞：まわりの子がいれば、踊って強くする（every ターンに 1 回）。舞台回し（ウェブのブリッジ）：見える所を回りながら踊り、熱狂 70 で詰める */
  act(e) {
    if (cheer(this, e)) return true;
    if (!flag(this, 'ai') || this.bound) return false;
    if (e.planned && e.intent && e.intent.kind !== 'move') return false;   // 2026-11-30：予告を守る（技・様子見などを予告した番は、立ち回りで動かない）
    const hero = this.exp.hero;
    const d = cheb(e, hero);
    const orbit = cfg(this).ai.orbit;
    if (feverOf(this) < showAt(this)) {
      if (d <= orbit - 2) return Boolean(this.exp.fleeStep?.(e, [hero]));
      if (d <= orbit) return true;   // その場で踊る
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
    const show = feverOf(this) >= showAt(this);
    for (const a of actions) {
      if (SHOWS.includes(a.skillId)) a.weight = show && dist <= 1 ? a.weight * 8 : 0;   // 熱狂 70 から
      if (a.skillId === 'dancerTurn' && !show) a.weight *= 1.5;   // まずは見せて、熱狂させる
      if (['dancerUltNight', 'dancerUltFinale'].includes(a.skillId)) a.weight *= 1.6;
    }
  }
};
