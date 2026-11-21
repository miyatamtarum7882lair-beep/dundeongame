// File: src/battle/girls/hipThief.js
// お尻シーフ（docs/stage2/design.md 3-7）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   おいでおいで：お尻を見せながら下がる（追わせる）。入れ替え：隣の主人公と場所を入れ替え、主人公を奥（壁ぎわ）へ
//   壁ぎわ（まわり 8 マスの通れるマスが 5 以下）では吸う量 ×1.5。行き止まり（2 以下）で「壁ぎわお尻ばさみ」
//   追いつめられて果てる：壁ぎわで彼女に果てさせられた（climaxKind.js の girlTag）
//   数値は balance.js の girls.hipThief（data/stage2Girls.js）、台詞は data/dialogue/stage2.js の HTH_DIALOGUE
import { HTH_DIALOGUE } from '../../data/dialogue/stage2.js';
import { treeFlag } from '../skillTree.js';
import { STAGE2_BIND_WEIGHT, STAGE2_ALLY_SKILL } from '../../data/stage2Girls.js';
import { sayLater, pick } from './common.js';

const ID = 'hipThief';
const SYS = HTH_DIALOGUE.sys;
const WALL = ['hthWall', 'hthUltPress'];

const cfg = (c) => c.B.girls.hipThief;
const flag = (c, id) => treeFlag(c.p, ID, `hth.${id}`, c.B);
const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));
const turn = (c) => c.exp.turnCount ?? 0;

/** (x, y) のまわり 8 マスで、通れるマスの数 */
export function openAround(c, x, y) {
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && c.exp.map.isWalkable(x + dx, y + dy)) n += 1;
  return n;
}
export const heroOpen = (c) => openAround(c, c.exp.hero.tx, c.exp.hero.ty);
export const atWall = (c) => heroOpen(c) <= cfg(c).wall.wallAt;
export const deadEnd = (c) => heroOpen(c) <= cfg(c).wall.deadAt;

function tag(c) {
  if (atWall(c)) c.save.currentRun.girlClimaxTag = { kind: 'cornered', turn: turn(c), by: ID };
}

/** 入れ替え：隣の主人公と、場所を入れ替える */
export function swapWithHero(c, e) {
  const hero = c.exp.hero;
  if (cheb(e, hero) !== 1 || c.bound) return false;
  const hx = hero.tx;
  const hy = hero.ty;
  const from = c.body(e);
  hero.moveTo(e.tx, e.ty);
  e.moveTo(hx, hy);
  hero.setDir?.(Math.sign(e.tx - hero.tx), Math.sign(e.ty - hero.ty));
  c.exp.refresh?.();
  c.fx({ type: 'flow', from, to: c.body(e), shapes: ['heart', 'star'], colors: ['#ff9933', '#ffffff'], count: 12, size: [4, 8], life: 0.4, glow: true });
  c.charmGlimpse(e, 'hip', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.0, sec: 1.2 });
  const hb = c.body(hero);
  c.fx({ type: 'callout', delay: 0.2, x: hb.x, y: c.head(hero).y - 60, text: atWall(c) ? '入れ替えられて、壁ぎわに……' : '場所を、入れ替えられた', color: '#ff9933', size: 18, life: 1.6 });
  c.emit('se', { id: 'heartPop', tx: e.tx, ty: e.ty, gain: 0.7 });
  sayLater(c, e, 0.2, pick(SYS.swap));
  if (flag(c, 'swap')) c.handleEvents(c.conditions.addStatus('offBalance', 1), e, null);
  e.hthSwapReady = turn(c) + cfg(c).swapCooldown;
  return true;
}

export const hthKit = {
  id: ID,

  drainMul(e, skillId) {
    const W = cfg(this).wall;
    let m = 1;
    if (atWall(this)) { m *= flag(this, 'wall') ? W.wallMulUp : W.wallMul; tag(this); }
    if (WALL.includes(skillId) && flag(this, 'wallUp')) m *= 1.3;
    if (flag(this, 'grass') && e.hthFromGrass) { m *= 1.5; e.hthFromGrass = false; }
    return m;
  },

  bindMul(e) {
    const W = cfg(this).wall;
    if (!atWall(this)) return 1;
    tag(this);
    return (flag(this, 'wall') ? W.wallMulUp : W.wallMul) * (deadEnd(this) && flag(this, 'dead') ? 1.2 : 1);   // 逃げ場なし（脱出のクリック数は変えない）
  },

  skillHit(e, pl) {
    const W = cfg(this).wall;
    const { skillId } = pl;
    if (skillId === 'hthLure') {
      const n = flag(this, 'lure') ? W.lureStepsUp : W.lureSteps;
      for (let i = 0; i < n; i++) this.exp.fleeStep?.(e, [this.exp.hero]);
      sayLater(this, e, 0.2, pick(SYS.lure));
    } else if (skillId === 'hthSwap') swapWithHero(this, e);
    else if (skillId === 'hthTrap') this.replantFloorTraps?.(2);
    if (skillId === 'hthPush' && flag(this, 'pri') && Math.random() < 0.25) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, skillId);
    if (WALL.includes(skillId)) this.charmGlimpse(e, 'hip', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.25, sec: 1.8 });
  },

  damaged(e) {
    if (Math.random() < 0.3) this.speak(e, pick(SYS.hit));
  },

  killed(e) {
    this.speak(e, SYS.killed);
  },

  /** 追い込み漁（ウェブのブリッジ）：隣にいて、入れ替えると主人公が奥に入るなら、入れ替える */
  act(e) {
    if (this.bound) return false;
    if (!this.exp.map.isVisible?.(e.tx, e.ty)) e.hthFromGrass = true;   // 草むらの影（見えない所から来た）
    const hero = this.exp.hero;
    if (cheb(e, hero) !== 1 || (e.hthSwapReady ?? -99) > turn(this)) return false;
    const deeper = openAround(this, e.tx, e.ty) < heroOpen(this);
    if (!deeper || !(flag(this, 'ai') || Math.random() < 0.35)) return false;
    this.useSkill(e, 'hthSwap', {});
    return true;
  },

  /** 連携：主人公が壁ぎわにいると、ほかの子も捕まえに来る（逃げ場がない） */
  allyWeights(e, actions) {
    if (e.speciesId === ID || !atWall(this)) return;
    for (const a of actions) if (a.category === 'special') a.weight *= STAGE2_ALLY_SKILL;
  },

  weights(e, actions, dist) {
    const dead = deadEnd(this) || (flag(this, 'anyWall') && atWall(this));
    for (const a of actions) {
      if (a.category === 'bind') a.weight *= STAGE2_BIND_WEIGHT;   // ステージ 2：拘束を選びやすい
      if (WALL.includes(a.skillId)) a.weight = dead && dist <= 1 ? a.weight * 10 : 0;   // 行き止まり・壁ぎわのときだけ
      if (a.skillId === 'hthLure') a.weight *= atWall(this) ? 0.3 : 1.6;
      if (a.skillId === 'hthSwap') a.weight = 0;   // 入れ替えは act で（奥へ押しこめるときだけ）
      if (a.skillId === 'hthUltCenter') a.weight *= 1.6;
    }
  }
};
