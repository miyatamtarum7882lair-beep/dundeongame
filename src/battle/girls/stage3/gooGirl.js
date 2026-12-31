// File: src/battle/girls/stage3/gooGirl.js
// 黒い粘液の子（docs/stage3/design.md 5-13。ユニーク）のしくみ。スキルウェブを吸い込む
//   吸い込む：技が当たると absorb.hitChance（負けの証「粘液の染み」で 1 つごと +10%）、拘束の 1 秒ごとに少し、舌で舐め取る（gooLick）は必ず。
//     主人公のスキルウェブのノードを 1 つ閉じて、体の中に持つ（e.gooNodes。最大 absorb.max）。吸い込むほど、彼女が強くなる
//   叩くと absorb.spitChance で、1 つ吐き出す（床にこぼれる。踏めば戻る）。倒すと、体の中のノードがすべてこぼれる
//   その階のうちに取り戻せないまま階を移ると、体の中のノードは拠点まで戻らない（負けの証「粘液の染み」。1 つごと）。run.gooHeld
//   黒い揺りかご（gooCenter。ウェブの中央の技。2026-11-29）：こぼれ技（我慢は 3% まで）。当たると粘液に沈められ、こぼれ拘束（battle/combatSpill.js）になる。
//     果てないかわりに、抜け出すまで経験値とスキルウェブのノードがこぼれ続け、まわりの子が拾いに来る（そのあいだは、体の中へは吸わない）
//   沼（2026-11-29。swamp）：彼女が通ったマスが、turns ターン沼になる。主人公が踏むと stuckChance で足を取られ（動けない）、濃くなる（density。2026-12-29：我慢は減らない）。沼の上にいるあいだ、ターンごとにも
//   粘液の檻（gooCage）：主人公を結界で囲む。cageFillSec 秒で粘液が満ちると、cageEverySec 秒ごとに足をとられて濃くなり、彼女の技が当たったときに吸い込まれやすい（×cageHitMul）。
//     2026-12-29：中にいるだけでは、吸わない（前は、満ちた檻がノードを吸い込んでいた）
import { STAGE3_DIALOGUE } from '../../../data/dialogue/stage3.js';
import { webCfg } from '../../skillTree.js';
import { treeFlag } from '../../skillTree.js';
import { heroNodeDef, heroNodeColor } from '../../heroWeb.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { pick } from '../common.js';
import { heroNodePick } from '../../spill/common.js';

const ID = 'gooGirl';
const SYS = STAGE3_DIALOGUE[ID].sys;
const cfg = (c) => webCfg(c.p, ID, c.B).absorb;   // スキルウェブの cfg の効果を重ねた数値（battle/skillTree.js）

/** ノードを 1 つ吸い込む（閉じて、体の中へ）。吸えたら true */
export function absorbNode(c, e) {
  const C = cfg(c);
  e.gooNodes ??= [];
  const max = C.max + (treeFlag(c.p, ID, 'goo.r3', c.B) ? 1 : 0);
  if (e.gooNodes.length >= max) return false;
  const id = heroNodePick(c.p, c.save.currentRun);
  if (!id) return false;
  const prev = c.closeHeroNode(id, { mode: 'absorb', by: e });
  if (!prev) return false;
  const name = heroNodeDef(id)?.name ?? id;
  e.gooNodes.push({ id, name, prev });
  (c.save.currentRun.gooHeld ??= []).push({ id, name });
  e.girlBoost = (e.girlBoost ?? 1) * 1.1;   // 吸い込むほど、強くなる
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 20 }, to: c.head(e), shapes: ['dot', 'star'], colors: ['#7fd8ff', '#8a6a9e'], count: 16, size: [4, 8], life: 0.6, glow: true });
  c.fx({ type: 'callout', se: ['webAbsorbed', 0.8], x: hb.x, y: c.head(c.exp.hero).y - 100, text: `ノード「${name}」を吸い込まれた……`, color: '#8a6a9e', size: 20, life: 2.0, wobble: 0.06 });
  c.fx({ type: 'wash', color: '#3a2040', alpha: 0.25, mode: 'edge', life: 1.0, inSec: 0.05 });
  c.emit('log', 'girlNote', { text: `${e.name}に、勇者のウェブの「${name}」を吸い込まれた（その階のうちに叩いて吐き出させるか、倒して、床で拾うと戻る）` });
  c.speak(e, pick(SYS.absorb));
  c.emit('persist');
  return true;
}

/** 体の中のノードを 1 つ吐き出す（主人公のそばの床にこぼれる。踏めば戻る） */
export function spitNode(c, e) {
  const n = e.gooNodes?.pop();
  if (!n) return false;
  const run = c.save.currentRun;
  run.gooHeld = (run.gooHeld ?? []).filter((x, i, a) => i !== a.findIndex((y) => y.id === n.id));
  const t = c.spillTiles(1)[0] ?? { x: e.tx, y: e.ty };
  const kind = n.id.startsWith('s:') ? 'skill' : n.id.startsWith('r:') ? 'rare' : 'node';
  const id = kind === 'node' ? n.id : n.id.slice(2);
  c.spills().push({ x: t.x, y: t.y, kind, id, name: n.name, color: heroNodeColor(n.id), prev: n.prev, equipped: n.prev.equipped, born: c.exp.turnCount, seed: Math.random() * 10 });
  if (c.p.heroWebLost?.[n.id]) c.p.heroWebLost[n.id] = { mode: 'spill' };
  c.spillFlowFx(c.body(e), t, kind, 0.1);
  c.fx({ type: 'callout', x: c.body(e).x, y: c.head(e).y - 40, text: `「${n.name}」を吐き出した`, color: '#7fd8ff', size: 16, life: 1.4 });
  c.emit('se', { id: 'spillDrop', tx: t.x, ty: t.y, gain: 0.8 });   // 2026-12-11：SE（前は無音）
  if (Math.random() < 0.5) c.speak(e, pick(SYS.spit));
  c.exp.refresh?.();
  return true;
}

/** 主人公が、彼女の粘液の檻の中にいるか */
function inCage(c, e) {
  const hero = c.exp.hero;
  if (c.insideCage) return c.insideCage(e.id, '粘液の檻');
  return c.barriers().some((b) => b.owner === e.id && b.label === '粘液の檻' && chebyshev(b.x, b.y, hero.tx, hero.ty) <= 1);
}

export const gooGirlKit = {
  id: ID,

  skillHit(e, pl) {
    const C = cfg(this);
    const { skillId } = pl;
    if (skillId === 'gooCenter' && !this.bound) {
      this.later(0.4, () => {
        if (this.bound || this.solo || this.defeated || !this.exp.units.includes(e)) return;
        this.startBound(e, 'gooBind', true, { answer: 'charge', drainMul: 1 });
        if (this.bound?.binders.some((b) => b.unit === e)) this.spillBindStart(e, 'gooCenter');
      });
      return;
    }
    if (skillId === 'gooCage' && !this.bound) {
      this.placeBarrier(e, { shape: 'cage', r: 1, turns: 8, hp: 1 + (treeFlag(this.p, ID, 'goo.r2', this.B) ? 1 : 0), label: '粘液の檻' });
      e.gooCageSec = 0;
      return;
    }
    const full = inCage(this, e) && (e.gooCageSec ?? 0) >= C.cageFillSec ? C.cageHitMul ?? 2 : 1;
    const chance = skillId === 'gooLick' ? 1 : C.hitChance * full * (this.markMul?.('gooAbsorb') ?? 1) * (treeFlag(this.p, ID, 'goo.t2', this.B) ? 1.5 : 1);
    if (Math.random() < chance) absorbNode(this, e);
  },

  bindSecond(e) {
    if (this.bound?.spill) return;   // こぼれ拘束のあいだは、体の中へ吸わず、床にこぼす
    if (Math.random() < cfg(this).bindChance / 3) absorbNode(this, e);
  },

  /** 叩かれた：ときどき吐き出す */
  damaged(e) {
    const ch = cfg(this).spitChance * (treeFlag(this.p, ID, 'goo.t1', this.B) ? 0.5 : 1);
    if (e.gooNodes?.length && Math.random() < ch) spitNode(this, e);
  },

  /** 倒された：体の中のノードが、すべてこぼれる */
  killed(e) {
    while (e.gooNodes?.length) spitNode(this, e);
    this.speak(e, SYS.killed);
  },

  /** 主人公が、沼を踏んだ（2026-11-29） */
  heroStep(x, y) {
    const S = webCfg(this.p, ID, this.B).swamp;
    if (!S || this.defeated) return;
    const deep = this.deepAt(x, y)?.species === ID;   // 彼女の蜜室の、濃い床（2026-12-30）：足は取られないが（もう 2 ターンかかっている）、濃くなる
    if (!deep && !(this.exp.gooSwamp ?? []).some((m) => m.x === x && m.y === y)) return;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.addDensity?.(S.density ?? 8);
    this.fx({ type: 'burst', x: hb.x, y: hb.y + 20, shapes: ['bubble', 'dot'], colors: ['#3a2040', '#8a6a9e', '#1a0a20'], count: 14, speed: [30, 90], size: [3, 8], life: 0.8, gravity: 80 });
    this.emit('se', { id: 'expSquish', tx: hero.tx, ty: hero.ty, gain: 0.8 });
    if (!deep && Math.random() < S.stuckChance) {
      this.handleEvents(this.conditions.addStatus('pinned', 1), null, null);
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: '黒い沼に、足を取られた……', color: '#b89ad0', size: 18, life: 1.6 });
    }
  },

  /** ターンの終わり：沼が乾く・沼の上にいると、濃くなる */
  turnEnd() {
    const turn = this.exp.turnCount ?? 0;
    if (this.exp.gooSwamp) this.exp.gooSwamp = this.exp.gooSwamp.filter((m) => m.until > turn);
    const S = webCfg(this.p, ID, this.B).swamp;
    const hero = this.exp.hero;
    if (!S || this.bound || this.defeated || !hero) return;
    if (!(this.exp.gooSwamp ?? []).some((m) => m.x === hero.tx && m.y === hero.ty)) return;
    this.addDensity?.((S.density ?? 8) * 0.5);
  },

  /** リアルタイム：檻の中は、粘液が満ちて、足をとられる */
  realtime(dt) {
    // 通った道が沼になる（2026-11-29）
    {
      const S = webCfg(this.p, ID, this.B).swamp;
      if (S) {
        const list = (this.exp.gooSwamp ??= []);
        const turn = this.exp.turnCount ?? 0;
        for (const e of this.exp.units) {
          if (e.kind !== 'enemy' || e.speciesId !== ID || e.hp <= 0) continue;
          const key = `${e.tx},${e.ty}`;
          if (e.gooLast && e.gooLast !== key) {
            const [x, y] = e.gooLast.split(',').map(Number);
            const st = this.exp.map.stairs;
            if (this.exp.map.isWalkable(x, y) && !(st && st.x === x && st.y === y)) {
              const i = list.findIndex((m) => m.x === x && m.y === y);
              if (i >= 0) list.splice(i, 1);
              list.push({ x, y, until: turn + S.turns, born: turn });
              while (list.length > S.maxTiles) list.shift();
            }
          }
          e.gooLast = key;
        }
      }
    }
    if (this.bound || this.solo || this.defeated || this.climax.isClimax()) return;
    const C = cfg(this);
    for (const e of this.exp.units) {
      if (e.kind !== 'enemy' || e.speciesId !== ID || e.hp <= 0) continue;
      if (!inCage(this, e)) { e.gooCageSec = 0; e.gooCageFull = false; continue; }
      e.gooCageSec = (e.gooCageSec ?? 0) + dt * (treeFlag(this.p, ID, 'goo.r1', this.B) ? 1.5 : 1);
      if (e.gooCageSec < C.cageFillSec) continue;
      const first = e.gooCageFull !== true;
      e.gooCageFull = true;
      if (!first && e.gooCageSec - C.cageFillSec < C.cageEverySec) continue;
      e.gooCageSec = C.cageFillSec;
      this.addDensity?.(C.cageDensity ?? 10);
      this.handleEvents(this.conditions.addStatus('footTamed', 1), e, 'gooCage');
      if (!first) continue;
      const hb = this.body(this.exp.hero), foot = this.spot(this.exp.hero.tx, this.exp.hero.ty);
      this.fx({ type: 'cloud', from: foot, colors: ['#3a2040', '#8a6a9e', '#c0a0d8'], count: 12, r: [14, 40], life: 1.4, spread: 60, lift: 30, alpha: 0.5 });
      this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 80, text: '檻が、粘液で満ちた……（吸い込まれやすい）', color: '#b89ad0', size: 17, life: 1.8 });
    }
  },

  weights(e, actions, dist) {
    const held = e.gooNodes?.length ?? 0;
    for (const a of actions) {
      if (a.skillId === 'gooBig') a.weight = held >= 3 && dist <= 1 ? a.weight * 5 : 0;
      if (a.skillId === 'gooCage') a.weight *= this.barriers().some((b) => b.owner === e.id) ? 0.2 : 2;
      if (a.skillId === 'gooLick') a.weight *= inCage(this, e) ? 2.5 : 1;
    }
  }
};
