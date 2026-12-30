// File: src/battle/climaxKind.js
// Combat のメソッド群：絶頂のしかた（docs/rework-plan.md 6 章）。
//   絶頂した瞬間（onClimaxEvent の climaxStart）に、どの種類かを決めて、名前と演出を出し、
//   絶頂させた子のスキルツリーに点を入れる。絶頂の瞬間の吸い上げは、種類と深さで倍になる（climaxStartDrain）
//   種類の名前・台詞は data/climaxKinds.js、数値は balance.js の climaxKinds・deepClimax
import { CLIMAX_KINDS, DEEP_CLIMAX, CLIMAX_SUB_ORDER, climaxLabel } from '../data/climaxKinds.js';
import { ENEMY_DIALOGUE } from '../data/enemyDialogue.js';
import { climaxPoints, treeDefOf, treeMul, webPoints } from './skillTree.js';
import { pick } from '../core/util.js';

export const climaxKindMethods = {
  /**
   * いまの絶頂の種類と、深いかどうか。当てはまるもののうち、いちばん上のものになる。
   *   sub（2026-12-22）：重なっている、もうひとつ（無ければ null）。〈追い絶頂・技で〉のように、並べて名乗る。
   *     いくつもあれば、この冒険でまだ名乗っていない・少ないほう（run.climaxShown）。同じ数なら CLIMAX_SUB_ORDER の順
   * @returns {{ kind: string, sub: string|null, deep: boolean }}
   */
  classifyClimax() {
    const [kind, ...rest] = this.climaxKindMatches();
    const shown = this.save.currentRun.climaxShown ?? {};
    const sub = CLIMAX_SUB_ORDER.filter((k) => rest.includes(k)).sort((a, b) => (shown[a] ?? 0) - (shown[b] ?? 0))[0] ?? null;
    return { kind, sub, deep: this.expDensity() >= this.B.deepClimax.densityAt };
  },

  /** いまの絶頂が、その種類か（2 つめに重なったものも） */
  climaxIs(kind, ck = this.climaxKind) {
    return Boolean(ck && (ck.kind === kind || ck.sub === kind));
  },

  /** 当てはまる種類を、ぜんぶ、上から順に（2026-12-22。先頭が、その絶頂の種類。2 つめからは、重なった分。自動プレイの集計 tools/sim/tally.mjs も見る） */
  climaxKindMatches() {
    const K = this.B.climaxKinds;
    const run = this.save.currentRun;
    const bound = this.bound;
    const turn = this.exp?.turnCount ?? 0;
    let base = this.solo?.kind ?? 'bind';
    if (!CLIMAX_KINDS[base]) base = this.solo ? 'skill' : 'bind';
    const out = [];
    const add = (kind, on) => { if (on) out.push(kind); };
    const burst = base === 'burst';
    add('allyHand', this.lewdReleasing && !bound && !this.solo);   // エロ味方の「こっそり出しちゃお」
    add('selfAccept', bound && (bound.answer === 'accept' || bound.giveUp));
    add('counted', !burst && this.countedBy());
    add('edgeBreak', bound && (bound.edgeRounds ?? 0) >= K.edgeBreak.rounds);
    add('declared', this.lastDeclareFire != null && turn - this.lastDeclareFire <= K.declared.withinTurns);
    add('trapped', !burst && run.trapCaught && turn - run.trapCaught.turn <= K.trapped.withinTurns);
    const tag = burst ? null : this.girlTagKind();   // ステージ 2 の子の果て方（撃ち抜かれて・返されて・追いつめられて・分身に）
    add(tag, tag);
    add('combo', base === 'combo' || bound?.combo);   // 連携（2026-12-22）：追い絶頂などの下に隠れない。連携拘束（二人で「せーの♡」）のまま果てたときも
    add('ultimate', base === 'ultimate');
    add('selfAccept', (this.solo?.begged || bound?.begged) && !out.includes('selfAccept'));   // おねだりで果てた（2026-12-22）：叶えてもらった果て方の、すぐ下（〈最上位技で・自分から〉）
    add('afterglow', (run.afterglowTurns ?? 0) > 0 || turn - (run.lastClimaxEndTurn ?? -Infinity) <= this.B.climax.chainTurns);   // 余韻のうちに・解放されてすぐ
    add('crowd', bound && bound.binders.length >= K.crowd.binders);
    add('showTouch', run.lastShowTouchTurn != null && turn - run.lastShowTouchTurn <= K.showTouch.withinTurns);
    add(base, !out.includes(base));
    return out;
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
    if (['beamed', 'countered', 'cornered', 'cloned'].some((k) => this.climaxIs(k, ck))) run.girlClimaxTag = null;
    if (this.climaxIs('counted', ck)) {
      const sister = this.countedBy();
      this.climaxBy = sister;
      this.setMeter?.('fallenSister.count', this.B.girls.fallenSister.count.start);   // 数え直し
      run.sisterJudgeTurn = null;
      this.emit('log', 'girlNote', { text: '数えられたとおり、ゼロで果てた……審判のカウントは、数え直し' });
    }
    if (this.climaxIs('trapped', ck)) {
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
    const all = this.climaxKindMatches();
    const ck = this.classifyClimax();
    this.climaxKind = ck;
    const shown = (this.save.currentRun.climaxShown ??= {});
    for (const k of [ck.kind, ck.sub]) if (k) shown[k] = (shown[k] ?? 0) + 1;
    this.lastDeclareFire = null;
    this.save.currentRun.lastShowTouchTurn = null;
    this.climaxKindEffects(ck);
    const units = this.climaxBinders().map((b) => b.unit).filter(Boolean);
    this.showClimaxKind(ck, units);
    // スキルツリー：絶頂させた子（同じ子が二人いても、その子の木に 1 回）
    const seen = new Set();
    // 2026-12-22：絶頂の拍ごとに、ウェブが進んで見えるように、入る前の点を渡しておく（ui/webClimax.js）。回想・模擬戦では育たないので、渡さない
    if (!this.save.sandboxBackup && !this.exp?.arena) this.emit('climaxWebFrom', { sec: this.climax?.duration, from: Object.fromEntries(units.map((u) => [u.speciesId, webPoints(this.p, u.speciesId)])) });
    for (const u of units) {
      if (seen.has(u.speciesId)) continue;
      seen.add(u.speciesId);
      const W = this.B.web ?? {};
      const pts = this.climaxPairPoints(u.speciesId, ck, all);
      for (const k of Object.keys(pts)) pts[k] *= W.climaxMul ?? 1;   // 絶頂：ウェブが大きく進む
      for (const [k, n] of Object.entries(W.climaxBonus ?? {})) pts[k] = (pts[k] ?? 0) + n;
      this.treeGain(u, pts, u);
    }
    if (this.exp?.map?.domains) { this.planGain('climax'); if (ck.deep) this.planGain('deep'); }   // 蜜室の中で果てた：その子の間取りがふえる（2026-12-31。combatDomainPlan.js）
    const p = this.p;
    p.stats.climaxByAttr ??= {};   // どの部位の子に果てたか（メイドさんが、弱点を読む）
    for (const b of this.climaxBinders()) if (b.attr) p.stats.climaxByAttr[b.attr] = (p.stats.climaxByAttr[b.attr] ?? 0) + 1;
    this.girlEach?.('climaxStart', units);   // 女の子ごとのしくみ
    this.weaknessOnClimax(ck);               // 永続デバフ「◯◯に弱い」：果て方と部位
    p.stats.climaxKinds ??= {};
    p.stats.climaxKinds[ck.kind] = (p.stats.climaxKinds[ck.kind] ?? 0) + 1;
    if (ck.deep) p.stats.deepClimaxCount = (p.stats.deepClimaxCount ?? 0) + 1;
    if (ck.sub) p.stats.climaxKinds[ck.sub] = (p.stats.climaxKinds[ck.sub] ?? 0) + 1;
    this.emit('climaxKind', { ...ck, label: climaxLabel(ck.kind, ck.sub) });
    return ck;
  },

  /**
   * その子のウェブに入る点：いちばん上の種類の点 ＋ 重なった 2 つめの点 × climaxPair.points（2026-12-22）。
   *   その子の得意な果て方が、3 つめより下に隠れていても、同じ割合で入る（前は、隠れると、得意が生きなかった）
   */
  climaxPairPoints(speciesId, ck, all = this.climaxKindMatches()) {
    const out = climaxPoints(speciesId, ck.kind, ck.deep, this.B);
    const favorite = treeDefOf(speciesId)?.favorite ?? [];
    for (const k of all) {
      if (k === ck.kind || (k !== ck.sub && !favorite.includes(k))) continue;
      for (const [b, n] of Object.entries(climaxPoints(speciesId, k, ck.deep, this.B))) out[b] = (out[b] ?? 0) + n * this.B.climaxPair.points;
    }
    return out;
  },

  /** 絶頂の瞬間の吸い上げの倍率：種類（2 つ重なったら、強いほう）× 深さ × 絶頂させた子のツリー（climaxDrain） */
  climaxKindDrainMul() {
    const ck = this.climaxKind;
    if (!ck) return 1;
    const tree = Math.max(1, ...this.climaxBinders().map((b) => treeMul(this.p, b.unit?.speciesId, 'climaxDrain', this.B)));
    const kindMul = Math.max(...[ck.kind, ck.sub].filter(Boolean).map((k) => this.B.climaxKinds[k]?.drainMul ?? 1));
    return kindMul * (ck.deep ? this.B.deepClimax.drainMul : 1) * tree;
  },

  /** 種類の名前と演出。2 つ重なったら、名前を並べて、2 つめの色と形も散らす。深い絶頂は、紫の大きな演出を重ねる */
  showClimaxKind({ kind, sub = null, deep }, units) {
    const def = CLIMAX_KINDS[kind];
    const hero = this.exp.hero;
    if (!def || !hero) return;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const subDef = sub ? CLIMAX_KINDS[sub] : null;
    const name = climaxLabel(kind, sub);
    const label = deep ? `${DEEP_CLIMAX.label}・${name}` : name;
    this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: hy - 200, text: `〈${label}〉`, color: deep ? DEEP_CLIMAX.color : def.color, size: deep ? 34 : 28, wobble: 0.06, life: 3.0, pace: false });   // 2026-12-22：順番を待たせない（ほかの札に押されて、遅れて出ていた）
    for (let i = 0; i < def.ring; i++) {
      this.fx({ type: 'ring', delay: 0.15 + 0.12 * i, x: hb.x, y: hb.y - 20, r: 80 + 40 * i, color: i % 2 ? '#ffffff' : def.color, width: 5, alpha: 0.85, life: 0.8 });
    }
    this.fx({ type: 'burst', delay: 0.2, x: hb.x, y: hy, shapes: def.shapes, colors: [def.color, '#ffd6ec', '#ffffff'], count: 18 + 6 * def.ring, speed: [100, 260], size: [5, 11], life: 1.0, glow: true });
    if (subDef) {
      this.fx({ type: 'ring', delay: 0.15 + 0.12 * def.ring, x: hb.x, y: hb.y - 20, r: 80 + 40 * def.ring, color: subDef.color, width: 6, alpha: 0.9, life: 0.85 });
      this.fx({ type: 'burst', delay: 0.38, x: hb.x, y: hy, shapes: subDef.shapes, colors: [subDef.color, '#ffffff'], count: 14, speed: [90, 230], size: [5, 10], life: 1.0, glow: true });
    }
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
      const said = subDef && Math.random() < 0.4 ? sub : kind;   // ときどき、重なったほうのことを言う
      const own = ENEMY_DIALOGUE[lead.speciesId]?.lines?.[`climax_${said}`];
      const line = deep && Math.random() < 0.5 ? pick(DEEP_CLIMAX.lines) : (own ? (Array.isArray(own) ? pick(own) : own) : pick(CLIMAX_KINDS[said].lines));
      this.later(1.1, () => { if (this.exp.units.includes(lead)) this.speak(lead, line); });
    }
    this.emit('log', 'climaxKind', { label });
  }
};
