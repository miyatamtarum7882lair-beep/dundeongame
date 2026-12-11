// File: src/battle/climaxKind.js
// Combat のメソッド群：絶頂のしかた（docs/rework-plan.md 6 章）。
//   絶頂した瞬間（onClimaxEvent の climaxStart）に、どの種類かを決めて、名前と演出を出し、
//   絶頂させた子のスキルツリーに点を入れる。絶頂の瞬間の吸い上げは、種類と深さで倍になる（climaxStartDrain）
//   種類の名前・台詞は data/climaxKinds.js、数値は balance.js の climaxKinds・deepClimax
import { CLIMAX_KINDS, DEEP_CLIMAX } from '../data/climaxKinds.js';
import { ENEMY_DIALOGUE } from '../data/enemyDialogue.js';
import { climaxPoints, treeMul } from './skillTree.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];

export const climaxKindMethods = {
  /**
   * いまの絶頂の種類と、深いかどうか。上から順に、当てはまったものになる
   * @returns {{ kind: string, deep: boolean }}
   */
  classifyClimax() {
    const K = this.B.climaxKinds;
    const run = this.save.currentRun;
    const bound = this.bound;
    const turn = this.exp?.turnCount ?? 0;
    const deep = this.expDensity() >= this.B.deepClimax.densityAt;
    let kind = this.solo?.kind ?? 'bind';
    if (!CLIMAX_KINDS[kind]) kind = this.solo ? 'skill' : 'bind';
    if (this.lewdReleasing && !bound && !this.solo) kind = 'allyHand';   // エロ味方の「こっそり出しちゃお」
    else if (bound && (bound.answer === 'accept' || bound.giveUp)) kind = 'selfAccept';
    else if (kind !== 'burst' && this.countedBy()) kind = 'counted';
    else if (bound && (bound.condense ?? 0) >= K.edgeBreak.condenseAt) kind = 'edgeBreak';
    else if (this.lastDeclareFire != null && turn - this.lastDeclareFire <= K.declared.withinTurns) kind = 'declared';
    else if (kind !== 'burst' && run.trapCaught && turn - run.trapCaught.turn <= K.trapped.withinTurns) kind = 'trapped';
    else if (kind !== 'burst' && this.girlTagKind()) kind = this.girlTagKind();   // ステージ 2 の子の果て方（撃ち抜かれて・返されて・追いつめられて・分身に）
    else if ((run.afterglowTurns ?? 0) > 0 || turn - (run.lastClimaxEndTurn ?? -Infinity) <= this.B.climax.chainTurns) kind = 'afterglow';   // 余韻のうちに・解放されてすぐ
    else if (bound && bound.binders.length >= K.crowd.binders) kind = 'crowd';
    else if (run.lastShowTouchTurn != null && turn - run.lastShowTouchTurn <= K.showTouch.withinTurns) kind = 'showTouch';
    return { kind, deep };
  },

  /**
   * 数えられて果てる：数えている堕ちたシスター（dist マス以内）。カウント countAt 以下で彼女に拘束されているか、審判と同じターン。いなければ null
   */
  countedBy() {
    const K = this.B.climaxKinds.counted;
    const run = this.save.currentRun;
    const hero = this.exp?.hero;
    if (!run.sisterCounting || !hero) return null;
    const turn = this.exp.turnCount ?? 0;
    const n = this.meter?.('fallenSister.count') ?? 99;
    const judged = turn - (run.sisterJudgeTurn ?? -Infinity) <= K.judgeWithin;
    const held = n <= K.countAt && (this.bound?.binders ?? []).some((b) => b.unit?.speciesId === 'fallenSister');   // 0 のまま、彼女の脚の中で
    if (!judged && !held) return null;
    return this.exp.units.find((u) => u.kind === 'enemy' && u.speciesId === 'fallenSister' && u.hp > 0
      && Math.max(Math.abs(u.tx - hero.tx), Math.abs(u.ty - hero.ty)) <= K.dist) ?? null;
  },

  /**
   * ステージ 2 の子の果て方：その子の技のすぐあと（withinTurns ターン以内）で、その子がいまも果てさせる側にいる。無ければ null
   *   目印は save.currentRun.girlClimaxTag = { kind, turn, by }（battle/girls/<子のID>.js が付ける）
   */
  girlTagKind() {
    const tag = this.save.currentRun.girlClimaxTag;
    if (!tag || !CLIMAX_KINDS[tag.kind] || !this.B.climaxKinds[tag.kind]) return null;
    const turn = this.exp?.turnCount ?? 0;
    if (turn - tag.turn > (this.B.climaxKinds[tag.kind].withinTurns ?? 1)) return null;
    const units = this.climaxBinders?.().map((b) => b.unit).filter(Boolean) ?? [];
    if (units.length && !units.some((u) => u.speciesId === tag.by)) return null;
    return tag.kind;
  },

  /** 種類ごとの、絶頂した瞬間のしくみ（数え直し・罠の仕掛け直し） */
  climaxKindEffects(ck) {
    const run = this.save.currentRun;
    this.climaxBy = null;
    if (['beamed', 'countered', 'cornered', 'cloned'].includes(ck.kind)) run.girlClimaxTag = null;
    if (ck.kind === 'counted') {
      const sister = this.countedBy();
      this.climaxBy = sister;
      this.setMeter?.('fallenSister.count', this.B.girls.fallenSister.count.start);   // 数え直し
      run.sisterJudgeTurn = null;
      this.emit('log', 'girlNote', { text: '数えられたとおり、ゼロで果てた……審判のカウントは、数え直し' });
    } else if (ck.kind === 'trapped') {
      this.climaxTrap = run.trapCaught;
      run.trapCaught = null;
      const n = this.replantFloorTraps?.(this.B.climaxKinds.trapped.replant) ?? 0;
      if (n > 0) {
        this.climaxMark?.(`罠を仕掛け直された（+${n}）`, '#ff6f91');
        this.emit('log', 'girlNote', { text: `罠にかかって果てた……女の子たちが、まわりに罠を ${n} 個 仕掛け直した（見えない）` });
      }
    }
  },

  /** 絶頂した瞬間：種類を決めて、演出と、ツリーの点（絶頂させた子だけ） */
  climaxKindStart() {
    const ck = this.classifyClimax();
    this.climaxKind = ck;
    this.lastDeclareFire = null;
    this.save.currentRun.lastShowTouchTurn = null;
    this.climaxKindEffects(ck);
    const units = this.climaxBinders().map((b) => b.unit).filter(Boolean);
    this.showClimaxKind(ck, units);
    // スキルツリー：絶頂させた子（同じ子が二人いても、その子の木に 1 回）
    const seen = new Set();
    for (const u of units) {
      if (seen.has(u.speciesId)) continue;
      seen.add(u.speciesId);
      const W = this.B.web ?? {};
      const pts = climaxPoints(u.speciesId, ck.kind, ck.deep, this.B);
      for (const k of Object.keys(pts)) pts[k] *= W.climaxMul ?? 1;   // 絶頂：ウェブが大きく進む
      for (const [k, n] of Object.entries(W.climaxBonus ?? {})) pts[k] = (pts[k] ?? 0) + n;
      this.treeGain(u, pts, u);
    }
    const p = this.p;
    p.stats.climaxByAttr ??= {};   // どの部位の子に果てたか（メイドさんが、弱点を読む）
    for (const b of this.climaxBinders()) if (b.attr) p.stats.climaxByAttr[b.attr] = (p.stats.climaxByAttr[b.attr] ?? 0) + 1;
    this.girlEach?.('climaxStart', units);   // 女の子ごとのしくみ
    this.weaknessOnClimax(ck);               // 永続デバフ「◯◯に弱い」：果て方と部位
    p.stats.climaxKinds ??= {};
    p.stats.climaxKinds[ck.kind] = (p.stats.climaxKinds[ck.kind] ?? 0) + 1;
    if (ck.deep) p.stats.deepClimaxCount = (p.stats.deepClimaxCount ?? 0) + 1;
    this.emit('climaxKind', { ...ck, label: CLIMAX_KINDS[ck.kind].label });
    return ck;
  },

  /** 絶頂の瞬間の吸い上げの倍率：種類 × 深さ × 絶頂させた子のツリー（climaxDrain） */
  climaxKindDrainMul() {
    const ck = this.climaxKind;
    if (!ck) return 1;
    const tree = Math.max(1, ...this.climaxBinders().map((b) => treeMul(this.p, b.unit?.speciesId, 'climaxDrain', this.B)));
    return (this.B.climaxKinds[ck.kind]?.drainMul ?? 1) * (ck.deep ? this.B.deepClimax.drainMul : 1) * tree;
  },

  /** 種類の名前と演出。深い絶頂は、紫の大きな演出を重ねる */
  showClimaxKind({ kind, deep }, units) {
    const def = CLIMAX_KINDS[kind];
    const hero = this.exp.hero;
    if (!def || !hero) return;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const label = deep ? `${DEEP_CLIMAX.label}・${def.label}` : def.label;
    this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: hy - 200, text: `〈${label}〉`, color: deep ? DEEP_CLIMAX.color : def.color, size: deep ? 34 : 26, wobble: 0.06, life: 2.4 });
    for (let i = 0; i < def.ring; i++) {
      this.fx({ type: 'ring', delay: 0.15 + 0.12 * i, x: hb.x, y: hb.y - 20, r: 80 + 40 * i, color: i % 2 ? '#ffffff' : def.color, width: 5, alpha: 0.85, life: 0.8 });
    }
    this.fx({ type: 'burst', delay: 0.2, x: hb.x, y: hy, shapes: def.shapes, colors: [def.color, '#ffd6ec', '#ffffff'], count: 18 + 6 * def.ring, speed: [100, 260], size: [5, 11], life: 1.0, glow: true });
    if (def.wash > 0) this.fx({ type: 'wash', color: def.color, alpha: def.wash, mode: 'full', life: 1.4, inSec: 0.1 });
    if (deep) {
      this.fx({ type: 'wash', color: DEEP_CLIMAX.color, alpha: 0.42, mode: 'full', life: 2.2, inSec: 0.15 });
      this.fx({ type: 'swirl', delay: 0.1, x: hb.x, y: hb.y - 30, shapes: DEEP_CLIMAX.shapes, colors: [DEEP_CLIMAX.color, '#ff2d86', DEEP_CLIMAX.glow], count: 44, r0: 260, r1: 8, turns: 1.8, life: 1.6, size: [6, 13], glow: true });
      this.fx({ type: 'callout', delay: 0.7, x: hb.x, y: hy - 232, text: '経験値の、いちばん濃いところから……', color: DEEP_CLIMAX.glow, size: 18, life: 2.4 });
      this.emit('se', { id: 'megaDrain', delay: 0.25, gain: 1.1 });
      this.emit('se', { id: 'impactBoom', delay: 0.05, gain: 0.9 });
    }
    if (def.ring >= 2 || deep) this.emit('se', { id: 'heartBurst', delay: 0.15, gain: 0.8 });
    // 絶頂させた子の台詞（技で果てたシーンでは、台詞は画面が見せる）
    const lead = units[0];
    if (lead && !this.solo) {
      const own = ENEMY_DIALOGUE[lead.speciesId]?.lines?.[`climax_${kind}`];
      const line = deep && Math.random() < 0.5 ? pick(DEEP_CLIMAX.lines) : (own ? (Array.isArray(own) ? pick(own) : own) : pick(def.lines));
      this.later(1.1, () => { if (this.exp.units.includes(lead)) this.speak(lead, line); });
    }
    this.emit('log', 'climaxKind', { label });
  }
};
