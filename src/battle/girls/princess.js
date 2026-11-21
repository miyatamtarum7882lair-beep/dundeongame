// File: src/battle/girls/princess.js
// おひめさま（docs/stage2/design.md 3-10。ボス）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   分身：ステージ 2 のふつうの階には、分身（HP 1/4・半透明・u.clone）として出る。本体は最後の階にだけ（u.boss）
//     分身に果てさせられると、寵愛 +1（本体の HP・吸う量 +10%。5 まで）。分身を倒すと、本体の HP が少し減って始まる
//   本体：分身を出す（HP 70%・40% でも 1 体ずつ）・分身と入れ替わる。バキュームキスは、分身の数だけ拍が増える
//   分身に果てる：分身に果てさせられた（climaxKind.js の girlTag）
//   数値は balance.js の girls.princess（data/stage2Girls.js）、台詞は data/dialogue/stage2.js の HIME_DIALOGUE
import { HIME_DIALOGUE } from '../../data/dialogue/stage2.js';
import { treeFlag } from '../skillTree.js';
import { STAGE2_BIND_WEIGHT } from '../../data/stage2Girls.js';
import { sayLater, pick } from './common.js';

const ID = 'princess';
const SYS = HIME_DIALOGUE.sys;
const VACUUM = ['himeVacuum', 'himeFeast', 'himeUltCenter'];

const cfg = (c) => c.B.girls.princess;
const flag = (c, id) => treeFlag(c.p, ID, `hime.${id}`, c.B);
const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));
const turn = (c) => c.exp.turnCount ?? 0;
export const favorOf = (c) => c.save.currentRun.himeFavor ?? 0;
export const favorMax = (c) => cfg(c).favor.max + (flag(c, 'favorMax') ? 3 : 0);
export const clonesOf = (c) => c.exp.units.filter((u) => u.kind === 'enemy' && u.speciesId === ID && u.clone && u.hp > 0);
export const bossOf = (c) => c.exp.units.find((u) => u.kind === 'enemy' && u.speciesId === ID && u.boss && u.hp > 0) ?? null;
const maxClones = (c) => cfg(c).clone.maxClones + (flag(c, 'three') ? 1 : 0);

/** 分身にする（exploration.spawnEnemy から：ふつうの階に出たとき・本体が出したとき） */
export function makeClone(B, u, name = null) {
  const C = B.girls.princess.clone;
  u.clone = true;
  u.decoyLook = 'ghost';   // 半透明
  u.name = name ?? 'おひめさまの分身';
  u.maxHp = Math.max(1, Math.round(u.maxHp * C.hpMul));
  u.hp = u.maxHp;
}

/** 本体にする（最後の階）：寵愛の分だけ強く、倒した分身の分だけ HP が減って始まる */
export function makeBoss(B, u, run) {
  const P = B.girls.princess;
  u.boss = true;
  u.name = 'おひめさま';
  const favor = run.himeFavor ?? 0;
  const cut = Math.min(P.clone.maxCut, P.clone.killCut * (run.himeCloneKills ?? 0));
  u.maxHp = Math.max(1, Math.round(u.maxHp * P.boss.hpMul * (1 + P.favor.perFavor * favor) * (1 - cut)));
  u.hp = u.maxHp;
  u.girlBoost = 1 + P.favor.perFavor * favor;
  u.himeSplitDone = [];
}

/** 本体の強さ：寵愛と、王家の血（倒された分身） */
export function bossBoost(c) {
  const run = c.save.currentRun;
  return (1 + cfg(c).favor.perFavor * favorOf(c)) * (flag(c, 'blood') ? 1 + 0.05 * (run.himeCloneKills ?? 0) : 1);
}

function tagClone(c) {
  c.save.currentRun.girlClimaxTag = { kind: 'cloned', turn: turn(c), by: ID };
}

/** 分身を 1 体出す（隣の空いたマス） */
export function spawnClone(c, e) {
  if (clonesOf(c).length >= maxClones(c)) return null;
  const spot = c.exp.freeNear(e.tx, e.ty);
  if (!spot || (spot.x === e.tx && spot.y === e.ty)) return null;
  const u = c.exp.spawnEnemy(ID, spot.x, spot.y, e.level);
  if (!u) return null;
  makeClone(c.B, u);
  if (flag(c, 'cloneHp')) { u.maxHp = Math.round(u.maxHp * 1.5); u.hp = u.maxHp; }
  const from = c.body(e);
  c.fx({ type: 'flow', from, to: c.body(u), shapes: ['heart', 'star', 'lips'], colors: ['#ffd36b', '#ffb3c8', '#ffffff'], count: 14, size: [4, 8], life: 0.5, glow: true });
  c.fx({ type: 'callout', delay: 0.3, x: c.body(u).x, y: c.head(u).y - 30, text: '分身', color: '#ffd36b', size: 18, life: 1.4 });
  c.emit('se', { id: 'idolSparkle', tx: u.tx, ty: u.ty, gain: 0.8 });
  c.exp.refresh?.();
  return u;
}

export const princessKit = {
  id: ID,

  drainMul(e, skillId) {
    let m = 1;
    if (e.clone) tagClone(this);
    if (VACUUM.includes(skillId) && flag(this, 'vacuumUp')) m *= 1.3;
    if (e.boss && flag(this, 'together')) m *= 1 + 0.1 * clonesOf(this).length;
    return m;
  },

  bindMul(e) {
    if (e.clone) tagClone(this);
    return 1;
  },

  /** 気品ある胸元（ウェブ）：姫の抱擁のあいだ、2 秒ごとに、まわりの分身が 1 歩ずつ近づく */
  bindSecond(e, b) {
    if (b.skillId !== 'himeEmbrace' || !flag(this, 'bosom')) return;
    b.himeSec = (b.himeSec ?? 0) + 1;
    if (b.himeSec % 2) return;
    for (const u of clonesOf(this)) if (u !== e && cheb(u, this.exp.hero) > 1) this.exp.stepTowardUnit?.(u, this.exp.hero);
  },

  /** 影武者（ウェブ）：本体を叩くと、ときどき分身と入れ替わっていて、空振りする */
  defendSelf(e) {
    if (!e.boss || !flag(this, 'ai') || this.bound) return null;
    const list = clonesOf(this);
    if (!list.length || !(Math.random() < 0.35)) return null;
    const o = list[Math.floor(Math.random() * list.length)];
    const x = e.tx;
    const y = e.ty;
    e.moveTo(o.tx, o.ty);
    o.moveTo(x, y);
    this.exp.refresh?.();
    this.fx({ type: 'callout', x: this.body(o).x, y: this.head(o).y - 34, text: '分身でしたの♡', color: '#ffd36b', size: 17, life: 1.3 });
    return { dodge: true };
  },

  /** バキュームキス：分身の数だけ拍が増える（吸い尽くし：さらに +1 ずつ）。だんだん速く */
  strikePlan(e, skillId, plan) {
    if (!VACUUM.includes(skillId)) return plan;
    const n = clonesOf(this).length;
    const add = n * (cfg(this).clone.vacuumBeatsPer + (flag(this, 'suck') ? 1 : 0));
    return { ...plan, beats: plan.beats + add, pattern: add > 0 ? 'steady' : 'build' };
  },

  skillHit(e, pl) {
    const { skillId } = pl;
    if (skillId === 'himeSplit') {
      const u = spawnClone(this, e);
      if (u) sayLater(this, e, 0.2, pick(SYS.split));
    } else if (skillId === 'himeSwap') {
      const list = clonesOf(this).filter((u) => u !== e);
      const o = list[Math.floor(Math.random() * list.length)];
      if (o) {
        const x = e.tx;
        const y = e.ty;
        e.moveTo(o.tx, o.ty);
        o.moveTo(x, y);
        this.exp.refresh?.();
        this.fx({ type: 'flow', from: this.body(o), to: this.body(e), shapes: ['heart', 'star'], colors: ['#ffd36b', '#ffffff'], count: 12, size: [4, 8], life: 0.4, glow: true });
        sayLater(this, e, 0.2, SYS.swap);
        if (flag(this, 'swap') && cheb(o, this.exp.hero) <= 1) this.later(0.6, () => { if (this.exp.units.includes(o) && !this.bound) this.useSkill(o, 'himeKiss', {}); });
      }
    } else if (VACUUM.includes(skillId)) {
      if (e.clone) tagClone(this);
      this.charmGlimpse(e, 'mouth', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.3, sec: 2.0 });   // 唇が、吸いこむように近づく
    }
    if (skillId === 'himeKiss' && flag(this, 'gloss') && Math.random() < 0.25) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, skillId);
  },

  choice(e, skillId, answer) {
    if (answer === 'accept') this.save.currentRun.himeFavor = Math.min(favorMax(this), favorOf(this) + 1);
  },

  /** 本体：HP が 70%・40% を切ると、分身を 1 体ずつ */
  damaged(e) {
    if (Math.random() < 0.3) this.speak(e, pick(SYS.hit));
    if (!e.boss) return;
    const at = cfg(this).clone.splitAt;
    for (const t of at) {
      if (e.hp <= e.maxHp * t && !(e.himeSplitDone ?? []).includes(t)) {
        (e.himeSplitDone ??= []).push(t);
        if (spawnClone(this, e)) sayLater(this, e, 0.3, pick(SYS.split));
      }
    }
  },

  killed(e) {
    if (e.clone) {
      const run = this.save.currentRun;
      run.himeCloneKills = (run.himeCloneKills ?? 0) + 1;
      const boss = bossOf(this);
      if (boss) {
        sayLater(this, boss, 0.3, SYS.cloneKilled);
        boss.girlBoost = bossBoost(this);   // 王家の血（ウェブ）
      }
      this.emit('log', 'girlNote', { text: `おひめさまの分身を倒した（本体の HP が少し減って始まる。${run.himeCloneKills} 体）` });
      return;
    }
    this.speak(e, SYS.killed);
  },

  /** 分身に果てさせられた：寵愛 +1（本体が強くなる） */
  climaxStart(units) {
    const clone = (units ?? []).find((u) => u?.speciesId === ID && u.clone);
    if (!clone) return;
    const run = this.save.currentRun;
    const before = favorOf(this);
    run.himeFavor = Math.min(favorMax(this), before + 1);
    if (flag(this, 'mark')) this.gainWeakness('mouth', 1, { delay: 1.6 });
    const boss = bossOf(this);
    if (boss) boss.girlBoost = bossBoost(this);
    // 高貴な微笑み（ウェブ）：分身がもう 1 体
    if (flag(this, 'smile')) this.later(2.2, () => { if (this.exp.units.includes(clone)) spawnClone(this, clone); });
    if (run.himeFavor > before) {
      sayLater(this, clone, 1.8, pick(SYS.favor));
      this.later(1.6, () => this.charmGlimpse(boss ?? clone, 'bust', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.1, sec: 1.8 }));
      this.emit('log', 'girlNote', { text: `分身に果てた……おひめさまの寵愛 ${run.himeFavor}（本体の HP・吸う量 +${Math.round(cfg(this).favor.perFavor * 100 * run.himeFavor)}%）` });
    }
  },

  /** 影武者（ウェブのブリッジ）：隣にいる本体は、ときどき分身と入れ替わる */
  act(e) {
    if (this.bound || !e.boss) return false;
    if (!e.himeGreeted) {
      e.himeGreeted = true;
      e.girlBoost = bossBoost(this);   // 寵愛と、王家の血（ウェブ）
      if (this.exp.map.isVisible?.(e.tx, e.ty)) sayLater(this, e, 0.2, SYS.boss);
    }
    return false;
  },

  weights(e, actions, dist) {
    const n = clonesOf(this).length;
    for (const a of actions) {
      if (a.category === 'bind') a.weight *= STAGE2_BIND_WEIGHT;   // ステージ 2：拘束を選びやすい
      if (a.skillId === 'himeFeast') a.weight = e.boss && n >= (flag(this, 'feast') ? 1 : 2) && dist <= 1 ? a.weight * 6 : 0;
      if (a.skillId === 'himeSplit') a.weight = e.boss && n < maxClones(this) ? a.weight * 1.8 : 0;   // 分身を出すのは本体だけ
      if (a.skillId === 'himeSwap') a.weight = e.boss && n ? a.weight : 0;
      if (a.skillId === 'himeVacuum') a.weight *= dist <= 1 ? 1.6 : 0;
      if (a.skillId === 'himeUltCenter') a.weight *= e.boss ? 1.6 : 0;
      if (e.clone && a.skillId === 'himeAsk') a.weight = 0;
    }
  }
};
