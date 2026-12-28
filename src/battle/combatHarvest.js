// File: src/battle/combatHarvest.js
// 最後まで搾り取る（2026-11-30。数値は balance.harvest）
//   最後のドレイン（combatDensity.climaxFinalDrain）：レベルは 3 分の 1 にして、かわりに、拘束している子が好きな能力も、いっしょに吸う（finalHarvest）。
//     好きな能力は系統ごと（taste）。その能力が残っていなければ、身体検査で見つけた、いちばん多く残っている能力
//   身体検査（inspectTick）：レベルが、冒険を始めたレベルの lowRate を切ると、近くのこぼせる子が、主人公に残っている能力を調べる。
//     いちばん多く残っている能力を見つけて、狙う（搾り出し・最後のドレインで、まずそれ）
//   搾り出し（squeeze*）：こぼれ技を持つ子の共通の技。レベルが lowRate を切ると、積極的に構える（1 ターンの溜め・予告）。
//     次の番、届けば、レベルのかわりに、ほかの能力だけを、ぜんぶ床にこぼさせる。何も残っていなければ「もう、何もないね♡」（強いデバフ）
import { chebyshev } from '../dungeon/gridMath.js';
import { lineageOf } from '../data/lineages.js';
import { ATTRS } from '../data/enemies.js';
import { trainLv, setTrainLv, TRAIN_PARTS, trainAtkMul } from './heroTrain.js';
import { RUN_SKILLS_BY_ID } from '../data/runSkills.js';
import { pick as pickOne } from '../core/util.js';
import { ownedHeroNodes } from './spill/common.js';

const KIND_NAME = { rp: '雪辱ポイント', mpMax: '我慢の最大値', guard: '抵抗', resist: '耐性', skill: 'スキル', node: '勇者のウェブ', atk: '攻撃力', critRate: '会心率', critMul: '会心の威力', def: '防御力', escape: '振りほどく力' };
// 鍛錬で上げた能力（2026-12-12：吸える能力に足した。段で持つ。battle/heroTrain.js）
export const TRAIN_KINDS = ['atk', 'critRate', 'critMul', 'def', 'escape'];
const H = (c) => c.B.harvest;
// 女の子のひとこと（どの子が言ってもよい形）
const HARVEST_LINES = ['レベルだけじゃ、もったいないでしょ？ ……ほかのも、ぜんぶもらうね♡', 'レベルのついでに、こっちも♡ ……いいよね？', '経験値だけじゃ足りないの。……あなたの力も、ちょうだい', 'ほら、ほかにも残ってる。……ぜーんぶ、わたしのもの♡'];
const inspectFound = (label) => [`ふーん……まだ「${label}」が残ってるんだ♡ ……それも、ちょうだい`, `みーつけた♡ 「${label}」、まだこんなに`, `隠してもだめ。……「${label}」、次はそれをもらうね`];
const INSPECT_EMPTY_LINES = ['ぜんぶ調べたけど……もう、空っぽだね♡', 'あれ、なんにも残ってない。……すっからかん♡', '隅から隅まで調べたのに、もう何もないね'];
const SQUEEZE_READY_LINES = ['レベルは、もういいや♡ ……残ってるもの、ぜーんぶ搾り出してあげる', '次は、ほかの力をまとめて搾り出すね♡ ……逃げるなら、いまだよ？', 'レベルはもう少ないね。……じゃあ、残りのぜんぶ、ちょうだい'];
const SQUEEZE_MISS_LINES = ['……逃げた。でも、どうせ戻ってくるでしょ？', 'あーあ、離れちゃった。……次は、逃がさないよ', 'よけられちゃった♡ ……ほんとは、ちょっと残念？'];
const SQUEEZE_DONE_LINES = ['ほら、こんなに残ってた♡ ……みんな、拾ってあげて', '床にいっぱい、こぼれちゃったね♡ ……拾われる前に、拾える？', 'まだこんなに隠してたんだ。……ぜんぶ、出してあげた♡'];
const SQUEEZE_EMPTY_LINES = ['もう、何もないね♡ ……ほんとに空っぽ', '搾っても、なんにも出てこない。……骨抜きだね♡', 'からっぽ♡ ……弱いところ、ぜんぶ丸見えだよ'];

export const harvestMethods = {
  /** 主人公の、まだ吸える能力の量（kind・attr ごと） */
  harvestHave(kind, attr = null) {
    const p = this.p;
    if (kind === 'rp') return p.rp ?? 0;
    if (kind === 'mpMax') return trainLv(p, 'maxMp');
    if (kind === 'guard') return trainLv(p, `guard.${attr}`);
    if (kind === 'resist') return Math.max(0, p.resistances?.[attr] ?? 0);
    if (kind === 'skill') return Object.entries(this.save.currentRun.runSkills ?? {}).filter(([id, lv]) => lv > (RUN_SKILLS_BY_ID[id]?.weapon ? 1 : 0) && RUN_SKILLS_BY_ID[id]?.active).length;
    if (kind === 'node') return ownedHeroNodes(p).length;
    if (TRAIN_KINDS.includes(kind)) return trainLv(p, kind);
    return 0;
  },

  /**
   * 身体検査：残っている能力の一覧（多い順）。size は、ふつうの量に比べた多さ（いちばん多いものを狙う）
   * @returns {{ kind, attr, size, have }[]}
   */
  harvestInspect() {
    const N = H(this)?.norm ?? {};
    const out = [];
    const add = (kind, attr = null) => {
      const have = this.harvestHave(kind, attr);
      if (have > 0) out.push({ kind, attr, have, size: have / (N[kind] ?? 1) });
    };
    add('rp');
    add('mpMax');
    for (const a of TRAIN_PARTS) { add('guard', a); add('resist', a); }
    for (const k of TRAIN_KINDS) add(k);
    add('skill');
    add('node');
    return out.sort((a, b) => b.size - a.size);
  },

  /** その子が、最後のドレインで好んで吸う能力（系統ごと） */
  harvestTasteOf(u) {
    return H(this)?.taste?.[lineageOf(u?.speciesId)] ?? 'mpMax';
  },

  /** 能力の名前（「胸の耐性」など） */
  harvestLabel(kind, attr) {
    if ((kind === 'guard' || kind === 'resist') && attr) return `${ATTRS[attr]?.label ?? attr}${kind === 'guard' ? 'への抵抗' : 'の耐性'}`;
    return KIND_NAME[kind] ?? kind;
  },

  /** 能力を吸った子の側の演出：流れが届いたところで、その子の色の輪と「◯◯を吸収♡」・上へ昇る光（続けて吸ったときは、1.2 秒にいちど） */
  harvestAbsorbFx(u, kind, attr, quiet = false) {
    if (!this.exp.map.isVisible?.(u.tx, u.ty)) return;
    const now = Date.now();
    if (now - (u.absorbFxAt ?? 0) < 1200) return;
    u.absorbFxAt = now;
    const b = this.body(u);
    const h = this.head(u);
    const th = this.theme(u);
    this.fx({ type: 'ring', delay: 1.0, x: b.x, y: b.y + 30, r: 46, squash: 0.45, color: th.main, width: 4, alpha: 0.9, life: 0.6 });
    this.fx({ type: 'beam', delay: 1.0, from: { x: b.x, y: b.y + 24 }, to: { x: b.x, y: h.y - 60 }, color: th.main, width: 14, life: 0.5 });
    this.fx({ type: 'callout', delay: 1.05, x: b.x, y: h.y - 74, text: `${this.harvestLabel(kind, attr)}を吸収♡ ▲`, color: th.main, size: quiet ? 15 : 18, life: 1.6, rise: 18 });
    if (!quiet && !this.bound?.binders?.some((x) => x.unit === u) && !this.climax?.isClimax?.()) this.emit('anim', { unit: u, tag: 'skill_sexyPose', delay: 1.0 });   // 拘束・絶頂中の子の動きは崩さない
    this.emit('se', { id: 'girlGrowTick', delay: 1.0, tx: u.tx, ty: u.ty, gain: 0.8, params: { k: 0.8 } });
  },

  /**
   * 拘束のドレインパルスごとに、経験値といっしょに、耐性とスキルウェブも吸う（2026-12-11。数値は balance.harvest.pulse）
   *   耐性：その子が責めている部位の耐性。残っていなければ、その部位への抵抗（鍛錬）。1 回ごとに少しずつ
   *   スキルウェブ：1 回ごとに糸が少しずつほどけ（その子へ流れる光）、溜まりきると、ノードを 1 つ吸い出す（1 回の拘束で webMax まで）
   *   binderPulse（combatBindPulse.js）の、小さな追加の吸収ではない 1 回から
   */
  pulseAbilityDrain(b) {
    const PD = H(this)?.pulse;
    const bound = this.bound;
    const u = b?.unit;
    if (!PD || !bound || !u || bound.spill || !this.exp.units.includes(u)) return;
    // 耐性
    b.resistAcc = (b.resistAcc ?? 0) + (PD.resistPerPulse ?? 0);
    if (b.resistAcc >= 1) {
      const n = Math.floor(b.resistAcc);
      b.resistAcc -= n;
      let kind = 'resist';
      let have = this.harvestHave('resist', b.attr);
      if (have <= 0) { kind = 'guard'; have = this.harvestHave('guard', b.attr); }
      const amt = Math.min(have, n * (kind === 'guard' ? PD.guardPerStep ?? 1 : PD.resistPerStep ?? 1));
      if (amt > 0) this.harvestTake(u, kind, b.attr, amt, { quiet: true, delay: 0.15 });
      // 2026-12-12：鍛えた能力も、拘束のたびに少しずつ（攻撃力・会心・振りほどく力。残っている多いものから）
      b.trainAcc = (b.trainAcc ?? 0) + (PD.trainPerPulse ?? 0);
      if (b.trainAcc >= 1) {
        b.trainAcc -= 1;
        const k = [...TRAIN_KINDS].sort((x, y) => this.harvestHave(y) - this.harvestHave(x))[0];
        if (k && this.harvestHave(k) > 0) this.harvestTake(u, k, null, 1, { quiet: true, delay: 0.3 });
      }
    }
    // スキルウェブ
    bound.pulseWebTaken ??= 0;
    if (bound.pulseWebTaken >= (PD.webMax ?? 3) || !this.harvestHave('node')) return;
    b.webAcc = (b.webAcc ?? 0) + (PD.webPerPulse ?? 0);
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'flow', delay: 0.1, from: { x: hb.x, y: hb.y - 24 }, to: { x: this.body(u).x, y: this.head(u).y + 16 }, shapes: ['dot', 'star'], colors: ['#7ff0ff', '#d8f3ff'], count: 3 + Math.round(6 * Math.min(1, b.webAcc)), size: [2, 5], life: 0.6, spread: 14, glow: true });
    if (b.webAcc >= 1) {
      b.webAcc = 0;
      if (this.absorbHeroNode?.(u, { points: PD.webPoints, talk: 0.4 })) bound.pulseWebTaken += 1;
    }
  },

  /** 搾り取りの大・中・小のくじ（2026-12-13。balance resist の squeezeTiers）：{ id, mul, pulses } */
  squeezeTier() {
    const T = this.B.squeezeTiers ?? { mid: { w: 1, mul: 1, pulses: 3 } };
    const ids = Object.keys(T);
    let r = Math.random() * ids.reduce((n, id) => n + (T[id].w ?? 0), 0);
    for (const id of ids) { r -= T[id].w ?? 0; if (r < 0) return { id, ...T[id] }; }
    return { id: ids[ids.length - 1], ...T[ids[ids.length - 1]] };
  },

  /** 主人公から直接、その子が吸う（床にはこぼれない。戻らない）。吸った量 */
  //   quiet（2026-12-04。絶頂のドレインごと）：ログは流さない（ポップアップだけ）・delay：ポップアップの遅れ
  harvestTake(u, kind, attr, amt, { quiet = false, delay = 0.25, tail, fx = true, fixed = false } = {}) {   // tail：しっぽで吸う型（combatWeakness.lossPopup。2026-12-12）・fx：false なら、搾る演出・数字は出さない（まとめて見せるとき）
    const p = this.p;
    if (!(amt > 0)) return 0;
    const T = this.B.heroTrain ?? {};
    if (kind === 'rp') { p.rp = Math.max(0, (p.rp ?? 0) - amt); this.lossPopup?.('rp', amt, { delay, by: u }); }
    else if (kind === 'mpMax') { setTrainLv(p, 'maxMp', trainLv(p, 'maxMp') - amt); this.eco?.applyBaseStats?.(); this.lossPopup?.('maxMp', amt * (T.maxMp?.per ?? 1), { delay, by: u }); }
    else if (kind === 'guard') { setTrainLv(p, `guard.${attr}`, trainLv(p, `guard.${attr}`) - amt); this.lossPopup?.('guard', amt * (T.guard?.per ?? 1), { attr, delay, by: u }); }
    else if (kind === 'resist') {
      // 2026-12-13：搾る量を、大・中・小のくじで（演出も大・中・小）。見せる値は HUD と同じ（防具・技能の分も入れた耐性）
      const tier = fx && !fixed && u?.kind === 'enemy' ? this.squeezeTier() : null;   // fixed：量が決まっている（まとめてどっぴゅん♡ など）
      if (tier) amt = Math.max(1, Math.round(amt * tier.mul));
      const shown0 = this.eco?.resistanceOf?.(attr) ?? null;
      const r0 = p.resistances[attr] ?? 0;
      p.resistances[attr] = Math.max(this.B.resist?.floor ?? -100, r0 - amt);
      amt = r0 - p.resistances[attr];
      if (!(amt > 0)) return 0;
      this.lossPopup?.('resist', amt, { attr, delay, by: u, tail, fx, tier: tier?.id, shownBefore: shown0 });
    }
    else if (TRAIN_KINDS.includes(kind)) {
      const tier = fx && !fixed && kind === 'atk' && u?.kind === 'enemy' ? this.squeezeTier() : null;   // 攻撃力も、大・中・小（2026-12-13）
      if (tier) amt = Math.max(1, Math.round(amt * tier.mul));
      amt = Math.min(amt, trainLv(p, kind));
      if (!(amt > 0)) return 0;
      const m0 = trainAtkMul(p, this.B);
      setTrainLv(p, kind, trainLv(p, kind) - amt);
      this.lossPopup?.(kind, amt, { delay, by: u, fx, atkBefore: m0, atkAfter: trainAtkMul(p, this.B), tier: tier?.id });
    } else return 0;
    // 吸った子が育つ（こぼれた能力を拾ったときと同じ考え）
    const R = this.B.girls.soleImp.spill.stat?.[kind === 'resist' || TRAIN_KINDS.includes(kind) ? 'guard' : kind] ?? {};
    this.gainDrainExperience?.(u, this.B.rpDrain.expPerLevel * Math.min(R.expMax ?? 4, amt / (R.expPer ?? 20)), { fromHero: false });
    const hero = this.exp.hero;
    const hb = this.body(hero);
    if (u && this.exp.units.includes(u)) this.harvestAbsorbFx(u, kind, attr, quiet);   // 2026-12-11：吸った子の側（受け取って、強くなる）
    if (u && this.exp.units.includes(u)) this.fx({ type: 'flow', delay: 0.3, from: { x: hb.x, y: hb.y - 20 }, to: { x: this.body(u).x, y: this.head(u).y + 20 }, shapes: ['star', 'heart', 'dot'], colors: ['#d6dcef', '#c9a0ff', this.theme(u).main], count: 18, size: [4, 9], life: 0.8, spread: 24, glow: true });
    if (!quiet) this.emit('log', 'girlNote', { text: `${u?.name ?? '女の子'}に、${this.harvestLabel(kind, attr)}を吸われた（-${amt}${kind === 'guard' || TRAIN_KINDS.includes(kind) ? ' 段' : ''}。戻らない）` });
    this.emit('persist');
    return amt;
  },

  /** 吸う量（balance.harvest.final[kind]：rate と min。耐性は flat） */
  harvestAmount(kind, attr, cfg) {
    const have = this.harvestHave(kind, attr);
    const C = cfg?.[kind] ?? {};
    if (have <= 0) return 0;
    if (C.flat != null) return Math.min(have, C.flat);
    return Math.min(have, Math.max(C.min ?? 1, Math.round(have * (C.rate ?? 0.05))));
  },

  /** その子が狙う能力：好きな能力（部位は、その子の部位）。残っていなければ、身体検査で見つけた、いちばん多い能力 */
  harvestPick(u) {
    const last = this.save.currentRun.spiteLast;   // 最後のひとつ（2026-11-30。combatSpite.js）：みんな、それを狙う
    if (last && this.harvestHave(last.kind, last.attr) > 0) return { kind: last.kind, attr: last.attr };
    const kind = this.harvestTasteOf(u);
    const attr = kind === 'guard' || kind === 'resist' ? this.attrOf?.(u.speciesId) ?? 'mouth' : null;
    if (this.harvestHave(kind, attr) > 0) return { kind, attr };
    const top = this.harvestInspect().find((x) => ['rp', 'mpMax', 'guard', 'resist', ...TRAIN_KINDS].includes(x.kind));
    return top ? { kind: top.kind, attr: top.attr } : null;
  },

  /** 最後のドレインで、拘束している子が、それぞれ好きな能力も吸う（combatDensity.climaxFinalDrain から） */
  finalHarvest(binders) {
    const F = H(this)?.final;
    if (!F) return 0;
    let n = 0;
    for (const [i, b] of binders.entries()) {
      const u = b?.unit;
      if (!u || !this.exp.units.includes(u)) continue;
      const pick = this.harvestPick(u);
      if (!pick) continue;
      const amt = this.harvestAmount(pick.kind, pick.attr, F);
      this.later(0.5 + 0.35 * i, () => { if (this.harvestTake(u, pick.kind, pick.attr, amt)) n += 1; });
    }
    if (binders.length) this.later(1.0, () => {
      const u = binders[0]?.unit;
      if (u && this.exp.units.includes(u) && Math.random() < 0.6) this.speak(u, pickOne(HARVEST_LINES));
    });
    return n;
  },

  /** レベルが、冒険を始めたレベルの lowRate を切っているか（身体検査・搾り出し） */
  harvestLow() {
    const L = H(this)?.lowRate ?? 0.05;
    return (this.hs?.level ?? 1) <= Math.max(1, Math.floor((this.heroStartLv?.() ?? 1) * L));
  },

  /** こぼせる子か（こぼれ技・こぼれ拘束を持つ。combatSpill.spillerOf） */
  harvestSpiller(u) {
    return Boolean(u && u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && this.spillerOf?.(u));
  },

  /**
   * 身体検査（planIntents のはじめ）：レベルが低いと、近くのこぼせる子が、主人公に残っている能力を調べる（everyTurns ごと）
   *   いちばん多く残っている能力を見つけ、頭の上に札で知らせる（揺らさない）
   */
  inspectTick() {
    const I = H(this)?.inspect;
    const hero = this.exp?.hero;
    if (!I || !hero || this.bound || this.solo || this.defeated || !this.harvestLow()) return null;
    const run = this.save.currentRun;
    const turn = this.exp.turnCount ?? 0;
    if (run.inspectTurn != null && turn - run.inspectTurn < I.everyTurns) return null;
    const u = this.exp.units.filter((x) => this.harvestSpiller(x) && this.exp.map.isVisible(x.tx, x.ty) && chebyshev(x.tx, x.ty, hero.tx, hero.ty) <= I.range)
      .sort((a, b) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(b.tx, b.ty, hero.tx, hero.ty))[0];
    if (!u) return null;
    run.inspectTurn = turn;
    const list = this.harvestInspect();
    const top = list[0] ?? null;
    run.inspect = top ? { kind: top.kind, attr: top.attr } : { kind: 'empty' };
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const ub = this.body(u);
    this.fx({ type: 'flow', from: { x: ub.x, y: this.head(u).y + 10 }, to: { x: hb.x, y: hb.y - 20 }, shapes: ['dot', 'heartLine'], colors: [this.theme(u).main, '#ffffff'], count: 12, size: [3, 6], life: 0.6, spread: 30 });
    for (let i = 0; i < 3; i++) this.fx({ type: 'ring', delay: 0.15 * i, x: hb.x, y: hb.y - 20, r: 30 + 26 * i, squash: 0.6, color: this.theme(u).main, width: 2, alpha: 0.7, life: 0.5 });
    const text = top ? `身体検査……残っているのは「${this.harvestLabel(top.kind, top.attr)}」` : '身体検査……もう、何も残っていない';
    this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: hy - 150, text, color: '#ffd6ec', size: 20, life: 2.6, wobble: 0, rise: 4 });
    this.emit('se', { id: 'inspectScan', gain: 0.8 });
    this.speak(u, pickOne(top ? inspectFound(this.harvestLabel(top.kind, top.attr)) : INSPECT_EMPTY_LINES));
    this.emit('log', 'girlNote', { text: top ? `${u.name}に身体検査された：いちばん多く残っているのは「${this.harvestLabel(top.kind, top.attr)}」（狙われる）` : `${u.name}に身体検査された：もう、何も残っていない` });
    return run.inspect;
  },

  // ---------------- 搾り出し ----------------
  /** 予告（planIntents から）：こぼせる子が、レベルが低いと、構える。構えていれば、その予告 */
  squeezeIntent(e, dist) {
    const S = H(this)?.squeeze;
    if (!S || !this.harvestSpiller(e)) return null;
    if (e.squeeze) return this.squeezeIntentObj(e);
    if (!this.harvestLow() || this.bound || dist > S.range + 2) return null;
    if ((e.squeezeCd ?? -1) > (this.exp.turnCount ?? 0)) return null;
    if (Math.random() >= S.chance) return null;
    e.squeeze = { at: (this.exp.turnCount ?? 0) + 1 };
    this.squeezeChargeFx(e);
    return this.squeezeIntentObj(e);
  },

  squeezeIntentObj() {
    return { kind: 'finisher', label: '搾り出し', sub: 'レベルのかわりに、ほかの能力がぜんぶこぼれる（離れれば外れる）', squeeze: true };
  },

  /** 構えた：その子のまわりに、こぼれの渦。予告の音 */
  squeezeChargeFx(e) {
    const b = this.body(e);
    const th = this.theme(e);
    this.fx({ type: 'swirl', x: b.x, y: this.head(e).y + 10, shapes: ['dot', 'bubble', 'heart'], colors: ['#ff7ab8', '#ffd6ec', th.main], count: 24, r0: 70, r1: 14, turns: 1.2, life: 1.4, size: [4, 9], glow: true });
    this.fx({ type: 'callout', delay: 0.3, x: b.x, y: this.head(e).y - 60, text: '「搾り出し」を構えた……', color: '#ff7ab8', size: 20, life: 1.8, wobble: 0, rise: 6 });
    this.emit('se', { id: 'warning', tx: e.tx, ty: e.ty });
    this.later(0.6, () => { if (this.exp.units.includes(e)) this.speak(e, pickOne(SQUEEZE_READY_LINES)); });
    this.emit('log', 'girlNote', { text: `${e.name}が「搾り出し」を構えた（次の番。届くと、レベルのかわりに、ほかの能力がぜんぶこぼれる。離れれば外れる）` });
  },

  /** 構えた子の番（enemyDecide から）。まだなら構えたまま。来たら、届けば搾り出す・離れていれば空振り。undefined：構えていない */
  squeezeAct(e, dist) {
    const sq = e.squeeze;
    if (!sq) return undefined;
    if (this.bound || this.defeated || this.solo) return undefined;
    e.intent = null;
    const S = H(this).squeeze;
    if ((this.exp.turnCount ?? 0) < sq.at) {
      e.setDir?.(this.exp.hero.tx - e.tx, this.exp.hero.ty - e.ty);
      return null;
    }
    e.squeeze = null;
    e.squeezeCd = (this.exp.turnCount ?? 0) + S.cdTurns;
    if (dist > S.range) {
      const b = this.body(e);
      this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 40, text: '空振り', color: '#b9a8c4', size: 20, life: 1.2 });
      this.speak(e, pickOne(SQUEEZE_MISS_LINES));
      return null;
    }
    this.squeezeOut(e);
    this.actedThisTurn = true;
    return null;
  },

  /** 搾り出す：レベルのかわりに、ほかの能力だけを床にこぼす（身体検査で見つけたものから）。何も無ければ、強いデバフ */
  squeezeOut(e) {
    const S = H(this).squeeze;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    this.fx({ type: 'wash', color: '#ff4fa3', alpha: 0.35, mode: 'full', life: 1.2, inSec: 0.05 });
    this.fx({ type: 'shake', power: 1.6 });
    this.fx({ type: 'speedLines', color: '#ffd6ec', count: 50, alpha: 0.5, life: 0.6 });
    this.emit('anim', { unit: hero, tag: 'hit' });
    this.emit('se', { id: 'heroFlinch', gain: 1 });
    this.emit('se', { id: 'spillDrop', gain: 1, params: { n: 4, amt: 1, huge: true } });
    // 狙う順：身体検査で見つけたもの → 残りの多い順
    const run = this.save.currentRun;
    const list = this.harvestInspect().filter((x) => ['rp', 'mpMax', 'guard', 'resist'].includes(x.kind));
    const first = run.inspect && list.find((x) => x.kind === run.inspect.kind && x.attr === run.inspect.attr);
    const order = first ? [first, ...list.filter((x) => x !== first)] : list;
    let made = 0;
    for (const x of order.slice(0, S.drops)) {
      const amt = this.harvestAmount(x.kind, x.attr, S.amount);
      if (this.spillStatDrop?.(x.kind, x.attr, amt)) made += 1;
    }
    for (let i = 0; i < S.pieces; i++) if (this.spillPiece?.(e, this.spillTiles(1)[0], { force: true })) made += 1;
    if (made) {
      this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 170, text: '搾り出された……レベルのかわりに、ぜんぶ', color: '#ff4fa3', size: 28, life: 2.2, wobble: 0.08 });
      this.later(0.8, () => { if (this.exp.units.includes(e)) this.speak(e, pickOne(SQUEEZE_DONE_LINES)); });
      this.emit('log', 'girlNote', { text: `${e.name}の「搾り出し」：レベルのかわりに、能力が ${made} つ、床にこぼれた（踏めば拾い戻せる。女の子に拾われると、なくなる）` });
      return made;
    }
    // 何も残っていない：「もう、何もないね♡」
    this.handleEvents?.(this.conditions.addStatus('limp', S.emptyTurns), e, null);
    this.handleEvents?.(this.conditions.addStatus('weakExposed', S.emptyTurns), e, null);
    this.gainWeakness?.('spillHabit', S.emptyHabit ?? 30, { delay: 0.8 });
    this.fx({ type: 'wash', color: '#2a0420', alpha: 0.4, mode: 'edge', life: 2.0, inSec: 0.1 });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 170, text: 'もう、何もない……空っぽ', color: '#ffd6ec', size: 28, life: 2.4, wobble: 0 });
    this.later(0.6, () => { if (this.exp.units.includes(e)) this.speak(e, pickOne(SQUEEZE_EMPTY_LINES)); });
    this.emit('log', 'girlNote', { text: `${e.name}の「搾り出し」：もう、こぼれる能力が何も残っていなかった……骨抜き・弱点がむき出しに` });
    return 0;
  }
};
