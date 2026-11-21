// File: src/battle/girls/nekoMaid.js
// ねこみみメイド（docs/stage2/design.md 3-1）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   盗む：手の技が当たると、ときどき MP を盗む（盗んだ分は彼女が持つ。倒すと返ってくる）。
//     シーフ系統の子（シーフちゃん・お尻シーフ）が近くにいると、盗品を渡す（その子が強くなる。取り返すには、その子を倒す）
//   つまみ食い（主人公につく。0〜100）：盗むたびに上がる。80 で「ぜんぶもらうにゃ」（盗んだ数だけ拍が増える）
//   数値は balance.js の girls.nekoMaid（data/stage2Girls.js）、台詞は data/dialogue/stage2.js の NEKO_DIALOGUE
import { NEKO_DIALOGUE } from '../../data/dialogue/stage2.js';
import { treeFlag } from '../skillTree.js';
import { STAGE2_BIND_WEIGHT } from '../../data/stage2Girls.js';
import { addMeter, crossed, nearestOf, sayLater, pick } from './common.js';

const ID = 'nekoMaid';
const K_SNACK = 'nekoMaid.snack';
const SYS = NEKO_DIALOGUE.sys;
const THIEVES = ['thiefChan', 'hipThief'];
const ALL = ['nekoAll'];

const cfg = (c) => c.B.girls.nekoMaid;
const flag = (c, id) => treeFlag(c.p, ID, `neko.${id}`, c.B);
const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));
export const snackOf = (c) => c.meter(K_SNACK);

export function addSnack(c, n, e = null) {
  const S = cfg(c).snack;
  if (n > 0 && flag(c, 'fast')) n *= S.fastMul;
  const before = snackOf(c);
  const after = addMeter(c, K_SNACK, n, { max: S.max, label: 'つまみ食い', color: '#ffcc33', popupAt: 5 });
  if (crossed(before, after, [S.allAt]) != null) {
    const who = e ?? nearestOf(c, ID, { visible: true })?.unit;
    if (who) {
      c.charmGlimpse(who, 'hand', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.1, sec: 1.8 });
      sayLater(c, who, 0.3, SYS.all);
    }
    c.emit('log', 'girlNote', { text: 'つまみ食い 80……ねこみみメイドの「ぜんぶもらうにゃ」が来る（叩くか、離れて）' });
    c.emit('se', { id: 'warning', gain: 0.7 });
  }
  return after;
}

/** 盗む：MP を盗んで、彼女が持つ。シーフが近ければ、渡す */
export function steal(c, e, sure = false) {
  const S = cfg(c).steal;
  const chance = sure ? 1 : flag(c, 'thief') ? S.punchChanceUp : S.punchChance;
  if (!(Math.random() < chance)) return 0;
  const mp = c.gimmickDrain(e, S.rate, 'hand', 'つまみ食い');
  if (!(mp > 0)) return 0;
  e.nekoLoot = (e.nekoLoot ?? 0) + mp;
  e.nekoLootN = (e.nekoLootN ?? 0) + 1;
  addSnack(c, cfg(c).snack.steal + (flag(c, 'greedy') ? 5 : 0), e);
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 20 }, to: c.head(e), shapes: ['star', 'heart'], colors: ['#ffcc33', '#ffffff'], count: 10, size: [4, 8], life: 0.5, glow: true });
  c.fx({ type: 'callout', delay: 0.2, x: c.body(e).x, y: c.head(e).y - 34, text: `盗まれた（MP ${mp}）`, color: '#ffcc33', size: 16, life: 1.4, rise: 10 });
  c.charmGlimpse(e, 'hand', 'glimpse', { key: ID, gap: 2, scale: 0.8, sec: 1.0 });   // 盗んだ手が、ちらっと
  c.emit('se', { id: 'heartPop', tx: e.tx, ty: e.ty, gain: 0.7 });
  if (Math.random() < 0.6) sayLater(c, e, 0.3, pick(SYS.steal));
  share(c, e);
  return mp;
}

/** 盗品をシーフ系統の子へ渡す（その子が強くなる。倒すと、その子から返ってくる） */
function share(c, e) {
  const S = cfg(c).steal;
  if (!(e.nekoLoot > 0)) return;
  const mate = c.exp.units.find((u) => u.kind === 'enemy' && u.hp > 0 && THIEVES.includes(u.speciesId) && cheb(u, e) <= S.shareDist);
  if (!mate) return;
  const n = Math.min(S.maxShare, (mate.nekoLootN ?? 0) + (e.nekoLootN ?? 1));
  const per = S.shareMul * (flag(c, 'share') ? 1.5 : 1) * (mate.speciesId === 'hipThief' && treeFlag(c.p, 'hipThief', 'hth.loot', c.B) ? 1.5 : 1);
  mate.nekoLoot = (mate.nekoLoot ?? 0) + e.nekoLoot;
  mate.nekoLootN = n;
  mate.girlBoost = 1 + per * n;
  e.nekoLoot = 0;
  e.nekoLootN = 0;
  c.fx({ type: 'flow', from: c.head(e), to: c.head(mate), shapes: ['star', 'heart'], colors: ['#ffcc33', '#ffd36b'], count: 10, size: [4, 8], life: 0.6, glow: true });
  c.fx({ type: 'callout', delay: 0.4, x: c.body(mate).x, y: c.head(mate).y - 34, text: `盗品をもらった（吸う量 ×${mate.girlBoost.toFixed(2)}）`, color: '#ffd36b', size: 15, life: 1.6, rise: 10 });
  if (c.exp.map.isVisible?.(e.tx, e.ty)) sayLater(c, e, 0.2, pick(SYS.share));
  c.emit('log', 'girlNote', { text: `ねこみみメイドが、盗んだ MP を ${mate.name} に渡した（取り返すには、${mate.name} を倒す）` });
}

/** 盗品を持った子が倒れた：返ってくる（返さないにゃ：半分）。combatHero.killEnemy から（シーフに渡した分も） */
export function returnLoot(c, u) {
  if (!(u?.nekoLoot > 0)) return;
  const keep = u.speciesId === ID && flag(c, 'keep') ? 0.5 : 1;
  const mp = Math.min(c.hs.maxMp - c.hs.mp, Math.round(u.nekoLoot * keep));
  u.nekoLoot = 0;
  if (mp <= 0) return;
  c.hs.mp += mp;
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 50, text: `盗まれた MP を取り返した（+${mp}）`, color: '#9fe3ff', size: 16, life: 1.6 });
  c.emit('log', 'girlNote', { text: `盗まれた MP を取り返した（+${mp}）` });
}

export const nekoKit = {
  id: ID,

  drainMul(e, skillId) {
    let m = 1;
    // ざらざらの舌（ウェブ）：舐められたあとの手の技
    if (e.nekoTongue && ['nekoPunch', 'nekoSnatch', 'nekoAll', 'nekoPounce', 'nekoUltCenter'].includes(skillId)) { m *= 1.3; e.nekoTongue = false; }
    if (ALL.includes(skillId) && flag(this, 'allUp')) m *= 1.3;
    if (flag(this, 'greedy')) m *= 1 + Math.min(0.4, 0.05 * (e.nekoLootN ?? 0));   // ぜんぶ、みゃーの（ウェブ）：持っている盗品の分
    if (flag(this, 'league') && this.exp.units.some((u) => u.kind === 'enemy' && u.hp > 0 && THIEVES.includes(u.speciesId) && cheb(u, e) <= 4)) m *= 1.2;
    return m;
  },

  /** ぜんぶもらうにゃ：盗んだ数だけ、拍が増える */
  strikePlan(e, skillId, plan) {
    if (!ALL.includes(skillId)) return plan;
    const S = cfg(this).steal;
    const add = Math.min(S.allBeatsMax, (e.nekoLootN ?? 0) * S.allBeatsPer);
    return add > 0 ? { ...plan, beats: plan.beats + add, pattern: 'steady' } : plan;
  },

  skillHit(e, pl) {
    const { skillId } = pl;
    if (skillId === 'nekoSnatch') {
      steal(this, e, true);
      // 盗んだら、少し離れる（気まぐれ）
      for (let i = 0; i < cfg(this).steal.fleeSteps; i++) this.exp.fleeStep?.(e, [this.exp.hero]);
    } else if (skillId === 'nekoPunch' || skillId === 'nekoPounce') {
      steal(this, e, flag(this, 'serve') && (e.nekoServe ?? -99) >= (this.exp.turnCount ?? 0));   // お給仕：抜け出した直後は、必ず
      if (flag(this, 'paw') && Math.random() < 0.25) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, skillId);
    } else if (skillId === 'nekoLick') {
      addSnack(this, cfg(this).snack.lick, e);
      if (flag(this, 'tongue')) e.nekoTongue = true;
    }
  },

  choice(e, skillId, answer) {
    if (answer === 'accept') addSnack(this, 10, e);
  },

  /** お給仕（ウェブ）：拘束を抜け出された。次のターンのねこパンチは、必ず盗む */
  bindEnd(e, b, reason) {
    if (reason === 'escape' && flag(this, 'serve')) e.nekoServe = (this.exp.turnCount ?? 0) + 1;
  },

  damaged(e) {
    addSnack(this, -cfg(this).snack.hitDown, e);
    // しっぽの誘惑（ウェブ）：しっぽでなでて、1 歩逃げる
    if (flag(this, 'tail') && e.hp > 0 && Math.random() < 0.5) {
      this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, null);
      this.exp.fleeStep?.(e, [this.exp.hero]);
      this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 30, text: 'しっぽで、するっ', color: '#ffcc33', size: 15, life: 1.0 });
    }
    if (Math.random() < 0.3) this.speak(e, pick(SYS.hit));
  },

  killed(e) {
    this.speak(e, SYS.killed);
  },

  /** 気まぐれ（ウェブのブリッジ）：盗んだら離れ、つまみ食い 80 で戻ってくる */
  act(e) {
    if (!flag(this, 'ai') || this.bound) return false;
    const hero = this.exp.hero;
    const d = cheb(e, hero);
    if ((e.nekoLootN ?? 0) > 0 && snackOf(this) < cfg(this).snack.allAt && d <= 2) return Boolean(this.exp.fleeStep?.(e, [hero]));
    return false;
  },

  weights(e, actions, dist) {
    const all = snackOf(this) >= cfg(this).snack.allAt;
    for (const a of actions) {
      if (a.category === 'bind') a.weight *= STAGE2_BIND_WEIGHT;   // ステージ 2：拘束を選びやすい
      if (ALL.includes(a.skillId)) a.weight = all && dist <= 1 ? a.weight * 8 : 0;   // つまみ食い 80 から
      if (a.skillId === 'nekoSnatch') a.weight *= 1.4;
      if (a.skillId === 'nekoAsk') a.weight *= flag(this, 'ask') ? 1.6 : 0.7;
      if (['nekoUltFeast', 'nekoUltCenter'].includes(a.skillId)) a.weight *= 1.6;
    }
  }
};

