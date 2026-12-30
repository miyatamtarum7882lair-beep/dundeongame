// File: src/battle/climax/flow.js
// 絶頂の進み：始まるか・拍ごと・ためた分を流す・終わり
import { fallLevelOf } from '../../data/corruption.js';
import { hasBlessing } from '../../data/fallBlessings.js';
import { relicEff } from '../heroBonus.js';
import { heroClimaxHpMul } from '../heroUps.js';
import { rareOn } from '../rareSkill.js';
import { globalWeakMul } from '../weakness.js';
import { drainLinesFor, climaxVoiceFor, sceneLineFor } from '../../data/enemyDialogue.js';
import { enemyLevelUp } from '../enemyStats.js';
import { conditionOfRace } from '../economy.js';
import { recordEvoProgress } from '../skillEvolution.js';
import { SKILL_DEFS } from '../../data/skills.js';
import { ENEMIES_BY_ID } from '../../data/enemies.js';
import { chebyshev } from '../../dungeon/gridMath.js';
import { pickLine } from '../../core/util.js';

export const climaxFlowMethods = {
  checkClimaxStart() {
    if (!this.bound || this.climax.isClimax()) return;
    // 2026-12-01：拘束で我慢が尽きた：まず「限界」へ（絶頂ゲージが満タンになり、焦らされながら削られていく。combatLimit.js）
    if (this.B.limit?.enabled && !this.limitOn?.() && this.hs.mp <= 0 && !this.bound.defeatShow && !this.bound.giveUp && !this.bound.squeeze) {
      if (this.enterLimit?.()) return;
    }
    // 必ず焦らしを挟む：まだ焦らしていない（または焦らしの最中）なら、MP を 1 残して焦らす。合図のあとで、はじめて絶頂する
    const ed = this.bound.edge;
    if (this.hs.mp <= 0 && !this.bound.defeatShow && this.B.scent.forceEdge && this.stage.live() && (!this.bound.edged || ed?.phase === 'edge')) {
      this.hs.mp = 1;
      if (!this.bound.edged) this.startEdge();
      return;
    }
    // 絶頂しかけたのを感じ取って、吸うのを止めてためる → 全員の技で搾り取る（combatSqueeze.js）
    // （テストで later が即時のときは、これまでどおりすぐに絶頂する）
    if (this.hs.mp <= 0 && this.B.squeeze.enabled && !this.bound.defeatShow && this.stage.live()) {
      if (!this.bound.squeeze) this.squeezeSense();
      return;
    }
    this.climax.tryStart({ bound: true, mp: this.hs.mp });
  },

  /** 絶頂で減る HP：堕ち度の段で決まる。HP が尽きたら敗北（あきらめて身を任せたときは、ちょうど 0） */
  fallClimaxHpLoss() {
    const { B, hs } = this;
    const L = fallLevelOf(this.p);
    if (this.bound?.giveUp) return hs.hp;   // あきらめた：ちょうど HP 0
    let n = Math.round(hs.maxHp * (B.fall.climaxHp?.[L] ?? B.climax.startHpLossRate));
    if (hasBlessing(this.p, 'meltSkin')) n = Math.round(n * B.fall.meltHpMul);   // とろけ肌
    n = Math.round(n * relicEff(this.save).climaxHpMul);   // 呪い「甘い足枷」
    n = Math.round(n * heroClimaxHpMul(this.p, B));   // 勇者のウェブの外周「果ての耐え」
    return Math.max(0, Math.min(Math.max(1, n), hs.hp));   // 少なくとも 1 は減る（HP 1 のまま残らない）
  },

  /** レアスキル「不屈」：倒れるはずの絶頂を、1 回の冒険で 1 度だけ HP 1 でこらえる（あきらめて身を任せたときは効かない） */
  rareEndureLoss(loss) {
    const hs = this.hs;
    const run = this.save.currentRun;
    if (!(loss >= hs.hp) || hs.hp <= 1 || this.bound?.giveUp || run.rareEndureUsed || !rareOn(this.save, 'rareEndure')) return loss;
    run.rareEndureUsed = true;
    const hero = this.exp.hero;
    if (hero) {
      const hb = this.body(hero);
      this.fx({ type: 'wash', color: '#ffd36b', alpha: 0.28, mode: 'edge', life: 1.2, inSec: 0.05 });
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: '不屈――まだ、倒れない', color: '#ffd36b', size: 26, life: 2.2, rise: 14 });
      this.fx({ type: 'ring', x: hb.x, y: hb.y + 24, r: 70, squash: 0.45, color: '#ffd36b', width: 6, alpha: 0.9, life: 0.9 });
    }
    this.emit('se', { id: 'holyChime' });
    this.emit('log', 'rareEndure', {});
    return hs.hp - 1;
  },

  /** すべてのドレインの倍率（永続デバフ「◯◯に弱い」の合計で決まる。前の「重なる堕落」の代わり。見積もり・表示用） */
  stackedFallMul() {
    return 1 + (globalWeakMul(this.p, this.B) - 1) * relicEff(this.save).debuffMul;   // 呪い「堕落の烙印」：弱さで増えた分が ×1.5
  },

  // 絶頂中の毎秒処理（ClimaxController.onSecond から）。MPは0なので、EXPが削られ続ける
  climaxSecond({ drainMult, progress, second = 0 }) {
    const { B } = this;
    const bound = this.bound;
    if (!bound) {
      if (this.lewdReleaseSecond?.({ drainMult, progress })) return;   // エロ味方の「こっそり出しちゃお」（combatLewdAllyTech.js）
      this.soloClimaxSecond({ drainMult, progress });   // 技で果てた（その子のシーン）
      return;
    }
    // 吸い続けながらの言葉責め：数秒ごとに、拘束している子が順に（最後のドレインが始まったら止める）
    const every = B.solo.drainLineSec ?? 2.6;
    if (second > 0 && second % Math.max(1, Math.round(every)) === 0 && !this.climaxPool?.finalStarted) {
      const spk = bound.binders[Math.floor(second / Math.max(1, Math.round(every))) % bound.binders.length]?.unit;
      if (spk && this.exp.units.includes(spk)) {
        bound.drainLines ??= {};
        const q = (bound.drainLines[spk.id ?? spk.speciesId] ??= { list: drainLinesFor(spk.speciesId), i: 0 });
        this.speak(spk, q.list[q.i++ % q.list.length]);
      }
    }
    // 経験値は、拘束役ごとのリズム（climaxPulses）で吸う。ここでは毎秒の倍率を覚えておく
    bound.climaxMult = drainMult;
    bound.climaxProgress = progress;
    // 絶頂中は、その子専用の蓄積デバフがいっそう深く刻まれる
    const showCond = bound.defeatShow ? B.defeatHarvest.bindShow.condMul : 1;
    for (const { unit, skillId } of bound.binders) this.bindCondGain(unit, skillId, B.conditioning.bindGainPerSec * B.conditioning.climaxGainMul * showCond);
    const n = bound.binders.length;
    for (const { unit } of bound.binders) {
      this.emit('se', {
        id: 'climaxPulse',
        tx: unit.tx,
        ty: unit.ty,
        behind: bound.isBackBind,
        gain: 1 / Math.sqrt(n),
        params: { progress }
      });
    }
    for (const { unit, skillId } of bound.binders) this.bindEffect(unit, skillId, true);
    // 拘束役が、絶頂に合わせて囁く（性格で言い方が違う）
    const voice = bound.binders[Math.floor(Math.random() * bound.binders.length)]?.unit;
    if (voice) {
      const hb2 = this.body(this.exp.hero);
      this.fx({ type: 'callout', x: hb2.x + (Math.random() - 0.5) * 120, y: this.head(this.exp.hero).y - 20 - Math.random() * 50,
        text: climaxVoiceFor(voice.speciesId), color: this.theme(voice).main, size: 24 + 10 * progress, wobble: 0.1, life: 1.2 });
    }
    this.fx({ type: 'shake', power: 0.6 + 0.8 * progress });
    this.emit('drainPulse', { strength: 0.6 });
    this.emit('persist');
  },

  /**
   * 連続絶頂：前の絶頂から解放されて chainTurns ターン以内に、また絶頂した（N 回目の連続）。
   *   その絶頂で吸われる量が増え（climax.chainMul）、拘束していた子が育つ。演出は N が大きいほど豪華
   */
  climaxChainStart() {
    const C = this.B.climax;
    const run = this.save.currentRun;
    const gap = this.exp.turnCount - (run.lastClimaxEndTurn ?? -Infinity);
    const chain = gap <= C.chainTurns ? (run.climaxChain ?? 1) + 1 : 1;
    run.climaxChain = chain;
    this.climax.chainMul = chain >= 2 ? Math.min(C.chainDrainCap, 1 + C.chainDrainPer * (chain - 1)) : 1;
    if (chain < 2) return chain;
    this.p.stats.bestClimaxChain = Math.max(this.p.stats.bestClimaxChain ?? 0, chain);
    const lv = C.chainLevelPer * (chain - 1);
    const units = (this.bound?.binders ?? []).map((b) => b.unit).concat(this.solo?.units ?? []);
    for (const u of units) if (u && this.exp.units.includes(u)) enemyLevelUp(u, lv, this.B);
    // 豪華な演出：N が大きいほど、派手に
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const k = Math.min(5, chain);
    this.fx({ type: 'wash', color: '#ff2d86', alpha: 0.25 + 0.06 * k, mode: 'full', life: 1.4 + 0.2 * k, inSec: 0.05 });
    this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: hy - 150, text: `連続絶頂 ×${chain}！`, color: '#ffd36b', size: 40 + 6 * k, wobble: 0.14, life: 2.8 });
    this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: hy - 108, text: `ボーナス：吸われる量 ×${this.climax.chainMul.toFixed(2)}・あの子たちが、もっと強くなる`, color: '#ffd6ec', size: 17, life: 2.6 });
    for (let i = 0; i < k; i++) {
      this.fx({ type: 'ring', delay: 0.1 * i, x: hb.x, y: hb.y - 20, r: 90 + 50 * i, color: i % 2 ? '#ffd36b' : '#ff2d86', width: 6, alpha: 0.9, life: 0.9 });
      this.fx({ type: 'burst', delay: 0.12 * i, x: hb.x, y: hb.y - 30, shapes: ['heart', 'star', 'heartLine'], colors: ['#ff2d86', '#ffd36b', '#ffffff', '#ff9fd0'], count: 24 + 8 * i, speed: [120, 320], size: [5, 12], life: 1.2, glow: true });
    }
    this.fx({ type: 'swirl', x: hb.x, y: hb.y - 30, shapes: ['heart', 'heartLine'], colors: ['#ff2d86', '#ffd6ec'], count: 30 + 6 * k, r0: 240, r1: 10, turns: 1.6, life: 1.4, size: [6, 12], glow: true });
    this.fx({ type: 'shake', power: 1.2 + 0.25 * k });
    this.emit('se', { id: 'heartBurst', gain: 1 });
    this.emit('se', { id: 'impactBoom', delay: 0.1, gain: 0.8 + 0.05 * k });
    this.emit('se', { id: 'megaDrain', delay: 0.3, gain: 0.5 + 0.1 * k });
    this.emit('log', 'note', { text: `連続絶頂 ×${chain}！ 吸われる量 ×${this.climax.chainMul.toFixed(2)}、あの子たちが強くなった（解放されてから ${C.chainTurns} ターン以内に、また果てた）` });
    return chain;
  },

  // ClimaxController のイベントに対する、戦闘側の演出
  onClimaxEvent(name, payload = {}) {
    if (name === 'climaxStart') this.onClimaxStart(payload);
    else if (name === 'climaxRelease') this.onClimaxRelease();
    else if (name === 'climaxExtend') this.onClimaxExtend(payload);
    else if (name === 'climaxEnd') this.onClimaxEnd(payload);
    else if (name === 'afterglowTurn') this.save.currentRun.afterglowTurns = payload.left ?? 0;
    else if (name === 'afterglowEnd') { this.save.currentRun.afterglowTurns = 0; this.emit('log', 'afterglowEnd', {}); }
  },

  /** 果てた：溜めの 3 秒が始まる */
  onClimaxStart(payload) {
    // 溜め（3 秒）のあいだに付いたデバフ・堕ち度・連続絶頂・絶頂のしかたは、弾けた瞬間にまとめて見せる
    this.climaxHold = { capturing: true, queue: [], marks: [] };
    if (this.solo?.kind !== 'burst') this.aftermathBegin();   // 主人公の力が移る：吸った子と、そのときのレベル（暴発は、あっけないので移らない）
    else this.afterState = null;
    this.exitLimit?.();   // 限界は、果てた瞬間に終わる（2026-12-01）
    this.drainSlimeFeed?.('climax');   // ドレインスライムが、ぐんと育つ（2026-12-01）
    this.webCoreClimaxStart?.();   // 魔性の力（2026-12-01。combatWebCore.js）
    this.gearClimaxStart?.();   // 付けられ物：果てさせた子を覚えておく（果て終わったら付ける。combatGear.js）
    this.openClimaxPool();   // 絶頂した瞬間の濃さを、溜めにする（いちばん先に）
    this.climaxKindStart();  // 絶頂のしかた・深い絶頂（climaxKind.js）。ツリーの点もここで
    this.girlEach('climaxStart');   // 女の子ごとのしくみ（負けの証 など。battle/girls/stage3/）
    this.siteClimaxStart?.();   // 泉・祭壇の中で果てた（2026-12-09。combatSiteClimax.js）
    this.overwriteMark?.();   // 思い出の上書き（2026-12-05。combatTease.js）
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.onFinish();
    this.p.stats.climaxCount = (this.p.stats.climaxCount ?? 0) + 1;
    // 堕ち度（2026-12-06）：絶頂では上がらない。自分から負けに向かったときだけ（selfLoss）
    // 焦らしの腕前：焦らしてから絶頂させると、上手くなる
    if (this.bound?.edged) for (const { unit } of this.bound.binders) this.edgeGain(unit, this.B.edgeMastery.climaxXp);
    this.runStats().climaxes += 1;
    this.ledgerClimax?.([...(this.bound?.binders ?? []).map((b) => b.unit), ...(this.solo?.units ?? [])]);   // 奪われたものの台帳：果てさせた子
    this.climaxChainStart();   // 連続絶頂ボーナス
    this.brothelClimaxFee?.();   // 大娼館：お代
    const lead = this.bound?.binders[0]?.unit;   // 技で果てたシーンでは、台詞は画面が見せる
    const leadLine = lead ? sceneLineFor(lead.speciesId, 'climaxStart') : null;
    if (lead) {
      this.fx({ type: 'callout', delay: 0.1, x: hb.x, y: this.head(hero).y - 70, text: leadLine.length > 14 ? 'イけ♡' : leadLine,   // 溜めが明けた瞬間に
        color: this.theme(lead).main, size: 40, wobble: 0.12, life: 1.6 });
    }
    if (payload.hpLoss) {
      this.fx({
        type: 'damage',
        delay: 0.2,
        x: hb.x,
        y: this.head(hero).y,
        text: String(payload.hpLoss),
        style: 'hero',
        big: true
      });
    }
    this.emit('log', 'climaxStart', { hpLoss: payload.hpLoss ?? 0 });
    this.enemyClimaxHeal();   // 敵の HP が戻るのは、このときだけ（battle/combatElite.js）
    if (this.climaxHold) this.climaxHold.capturing = false;   // ここまでの表示は、弾けた瞬間に
    if (lead) this.speak(lead, leadLine);   // 台詞は溜めのうちに（「イっちゃえ♡」）
    this.flashback?.cancel();
    this.climaxChargeFx();   // 溜め（3 秒）：鼓動が速くなり、画面の縁が脈打ち、体が震え、ハートが吸い寄せられる
    const count = payload.count ?? 1;
    this.later(this.B.climax.chargeSec + (this.B.climax.startDrainDelaySec ?? 0), () => this.climaxStartDrain(count));   // 2026-12-07：白い光・絶頂のしかたを見せてから   // 絶頂の瞬間の大きな吸い上げは、溜めが明けてから
  },

  /** 溜めが明けた：弾ける */
  onClimaxRelease() {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    // 溜めが明けた：白い光・絶頂の音・大きな揺れ
    this.later(0.05, () => this.flushClimaxHold());   // 白い光のすぐあとに、絶頂のしかた・連続絶頂・刻まれたデバフ
    this.later(0.05, () => this.climaxReleaseKindFx());
    this.teaseOnomato?.();   // 擬音の語尾（2026-12-05。combatTease.js）   // 「ゼロ」・罠の印・その子のチャームポイントの一瞬
    const lead = this.climaxBinders()[0]?.unit;
    this.fx({ type: 'wash', color: '#ffffff', alpha: 0.75, mode: 'full', life: 0.7, inSec: 0.02 });
    this.fx({ type: 'wash', delay: 0.15, color: '#ff4fa3', alpha: 0.4, mode: 'full', life: 1.4, inSec: 0.05 });
    for (const delay of this.B.climaxSe.delays) this.emit('se', { id: 'climaxBurst', delay, exact: true });
    this.emit('se', { id: 'climaxStart', tx: lead?.tx ?? hero.tx, ty: lead?.ty ?? hero.ty, behind: this.bound?.isBackBind ?? false });
    this.fx({ type: 'shake', power: 1.6 });
    this.fx({ type: 'tint' });
    this.fx({ type: 'ring', x: hb.x, y: hb.y, r: 130, color: '#ffffff', width: 8 });
    this.fx({ type: 'heartBurst', delay: 0.08, x: hb.x, y: hb.y - 40, size: 300, life: 1.1 });   // 弾けるハート（2026-12-12）
    this.fx({ type: 'ring', x: hb.x, y: hb.y, r: 112, color: '#ff4fa3' });
    this.fx({ type: 'ring', delay: 0.2, x: hb.x, y: hb.y, r: 74, color: '#ff9dcc' });
    this.fx({ type: 'burst', x: hb.x, y: this.head(hero).y, shapes: ['heart', 'heartLine', 'star'], colors: ['#ffffff', '#ff4fa3', '#ffd6ec'], count: 40, speed: [120, 360], size: [5, 12], life: 1.2, gravity: 40, glow: true });
    this.emit('drainPulse', { strength: 1 });
    const first = this.bound?.binders[0];
    this.emit('se', { id: 'climaxPulse', tx: first?.unit.tx ?? hero.tx, ty: first?.unit.ty ?? hero.ty, gain: 1.15 });
    this.fx({ type: 'ring', x: hb.x, y: hb.y, r: 86, color: '#ff4fa3' });
    this.fx({ type: 'hearts', x: hb.x, y: this.head(hero).y, count: 12, size: 1.25 });
    for (const { unit } of this.bound?.binders ?? []) {
      const point = this.body(unit);
      this.fx({ type: 'impact', x: point.x, y: point.y, size: 48 });
    }
  },

  /** 絶頂が延びた */
  onClimaxExtend(payload) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.emit('se', { id: 'climaxExtend' });
    this.fx({ type: 'ring', x: hb.x, y: hb.y, r: 90, color: '#ff4fa3' });
    this.fx({ type: 'hearts', x: hb.x, y: this.head(hero).y, count: 10, size: 1.2 });
    this.emit('log', 'climaxExtend', { addSec: payload.addSec ?? 0 });
  },

  /** 果て終わった：余韻へ */
  onClimaxEnd(payload) {
    this.webFlushAfterClimax?.();   // スキルウェブの知らせ（2026-12-22：絶頂のあいだは、ためておく。combatTree.js）
    this.academyClimaxEnd?.();   // 学園の子：淫紋は流れて消える・南京錠は外れる（2026-12-18。combatAcademy.js）
    this.lewdReleaseEnd?.();   // こっそり出しちゃお：ウェブに点（combatLewdAllyTech.js）
    this.later?.(0.6, () => this.gearClimaxEnd?.());
    { const site = this.siteClimax; this.siteClimax = null; if (site) this.later?.(0.5, () => this.siteClimaxEnd?.(site)); }   // 泉・祭壇の中で果てた：出した分を、その場所へ（2026-12-09）
    this.later?.(1.6, () => this.nurseOnClimaxEnd?.());   // 介抱の罠（2026-12-07。combatHunt.js）
    this.later?.(1.0, () => this.exp?.castleClimaxFall?.());   // 淫魔城の上の階：吹き抜けの縁で果てると、落とされる（2026-12-05）
    this.later?.(0.9, () => this.webCoreClimaxEnd?.());   // 魔性の力：戦利品・首輪・貢がせ・余韻の収穫（2026-12-01）   // 付けられ物（2026-12-01）：余韻のあいだに、付けて帰る
    // レアスキル「二度目の目覚め」：1 回の冒険で 1 度だけ、果て終わったとき HP と我慢がすべて戻る（倒れたときは効かない）
    if (!this.defeated && rareOn(this.save, 'rareSecond') && !this.save.currentRun.rareSecondUsed) {
      this.save.currentRun.rareSecondUsed = true;
      this.later(0.4, () => {
        if (this.defeated) return;
        this.hs.hp = this.hs.maxHp;
        this.hs.mp = this.hs.maxMp;
        const hb = this.body(this.exp.hero);
        this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 140, color: '#7ff0ff', width: 8, alpha: 0.95, life: 1.0 });
        this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 90, text: '◆ 二度目の目覚め……HP・我慢がすべて戻った', color: '#7ff0ff', size: 22, life: 2.0 });
        this.emit('se', { id: 'buffGain', gain: 1 });
      });
    }
    this.save.currentRun.spillPrime = null;   // まき散らしの印は、果て終わると消える
    this.save.currentRun.spillChain = null;   // こぼれ連鎖も
    this.aphroClear?.();   // 媚薬が抜ける（ウィッチサキュバス）
    this.flushClimaxHold();   // 弾けずに終わったときも、取っておいた表示は出す
    this.save.currentRun.afterglowTurns = payload.afterglowTurns ?? 0;
    this.save.currentRun.lastClimaxEndTurn = this.exp.turnCount;   // 連続絶頂：ここから数える
    this.densityClimaxSpend();   // 濃くなった分は、ほとんど搾り出された
    this.aftermathShift();       // 主人公の力が、いちばん吸った子へ移る（演出と、勇者の力の印）
    this.soloClimaxEnded();      // 技で果てたシーンなら、余韻へ
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'sparkle', x: hb.x, y: this.head(hero).y });
    if (!this.bound && !this.solo && !this.defeated) this.emit('anim', { unit: hero, tag: 'down', sec: 0.9 });   // ひざをつく（2026-12-26。歩き出したら、そこで終わる）
    this.emit('log', 'climaxEnd', { turns: payload.afterglowTurns ?? 0 });
  },

  /** 溜めのあいだに刻まれたもの（デバフ・堕ち度）を、弾けた瞬間の一覧に足す。溜めの外では false */
  climaxMark(text, color = '#ff4fa3') {
    const h = this.climaxHold;
    if (!h?.capturing) return false;
    h.marks.push({ text, color });
    return true;
  },

  /**
   * 取っておいた表示を出す：演出・音・ログをそのまま流し、刻まれたものを一覧で（主人公の右に、ひとつずつ）
   */
  flushClimaxHold() {
    const h = this.climaxHold;
    if (!h) return;
    this.climaxHold = null;
    for (const [name, args] of h.queue) this.emit(name, ...args);
    const hero = this.exp.hero;
    if (!hero || !h.marks.length) return;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const x = hb.x + 175;
    const y0 = hy - 40;
    this.fx({ type: 'callout', delay: 0.8, x, y: y0 - 30, text: '── 刻まれた ──', color: '#ffd6ec', size: 14, life: 3.2 + 0.3 * h.marks.length });
    h.marks.forEach((m, i) => {
      const delay = 1.0 + 0.32 * i;
      const y = y0 + 26 * i;
      this.fx({ type: 'callout', delay, x, y, text: m.text, color: m.color, size: 18, life: 3.0 + 0.3 * (h.marks.length - i), rise: 4 });
      this.fx({ type: 'burst', delay, x: x - 90, y, shapes: ['heart'], colors: [m.color, '#ffd6ec'], count: 6, speed: [30, 80], size: [4, 7], life: 0.6, glow: true });
      this.emit('se', { id: i === 0 ? 'debuffDeepen' : 'tick', delay, gain: i === 0 ? 0.9 : 0.6 });
    });
    this.fx({ type: 'wash', delay: 1.0, color: '#c2006b', alpha: 0.22, mode: 'edge', life: 1.2 + 0.3 * h.marks.length, inSec: 0.2 });
  },

  // MP0 フィニッシュ。拘束技の進化（finish）と、指定技による上位技の永続習得
  onFinish() {
    if (this.B.conditioning.climaxOnset) {
      for (const { unit } of this.climaxBinders()) {
        const cid = conditionOfRace(unit.speciesId);
        if (cid) this.handleEvents(this.conditions.markOnset(cid, `climax:${this.floorKey()}`), unit, null);
      }
    }
    this.learnedFromClimax?.();   // 果てさせた技が強くなる（2026-12-05。combatTease.js）
    for (const { unit, skillId } of this.climaxBinders()) {
      const raceId = unit.speciesId;
      this.handleEvents(recordEvoProgress(this.p, raceId, skillId, SKILL_DEFS[skillId], 'finish'), unit, skillId);
      const advanced = ENEMIES_BY_ID[raceId]?.advancedSkill;
      if (!advanced || SKILL_DEFS[advanced]?.advancedFrom !== skillId) continue;
      // この冒険のあいだだけ、同じ子の上位技がひらく（ゲームをまたいだ習得は撤廃。docs/rework-plan.md）
      const locked = this.exp.units.filter((u) => u.kind === 'enemy' && u.speciesId === raceId && !u.advancedSkillUnlocked);
      if (!locked.length) continue;
      for (const u of locked) u.advancedSkillUnlocked = true;
      this.emit('log', 'advancedLearned', { name: unit.name, skill: this.skillLabel(advanced) });
      this.emit('se', { id: 'skillEvolve', tx: unit.tx, ty: unit.ty });
      this.celebrateEnemy(unit, '上位技 習得');
    }
    this.emit('persist');
  },

  // 永続デバフが深まった。画面と永続デバフの欄で知らせる（id は debuffPanel の collectDebuffs と同じ）
  deepenDebuff(id, label) {
    if (this.climaxHold?.capturing) {
      this.emit('debuffDeepen', { id, label });   // 永続デバフの欄も、弾けた瞬間に光る
      if (!id.startsWith('weak:')) this.climaxMark(`「${label}」`, '#ff4fa3');   // 弱さは gainWeakness が一覧に足す
      return;
    }
    this.emit('debuffDeepen', { id, label });
    this.emit('se', { id: 'debuffDeepen', delay: 0.15 });
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'wash', color: '#c2006b', alpha: 0.32, mode: 'full', life: 1.4, inSec: 0.25 });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(hero).y - 60, text: `「${label}」が刻まれた…`, color: '#ff4fa3', size: 24, life: 1.8, rise: 20, ...(this.debuffAnchor?.() ?? {}) });
    this.fx({ type: 'burst', delay: 0.15, x: hb.x, y: this.head(hero).y - 30, shapes: ['heart', 'heartLine'], colors: ['#c2006b', '#ff4fa3', '#ffd6ec'],
      count: 18, speed: [60, 160], size: [6, 11], life: 1.4, gravity: 160, glow: true });
  },

  // MP が尽きたところを、その子に抱きすくめられる（拘束 → 絶頂）
  mpZeroCapture(e) {
    if (!this.B.battle.mpZeroCapture || this.bound || this.solo || this.defeated || !this.exp.units.includes(e)) return false;
    const bindId = ENEMIES_BY_ID[e.speciesId]?.bindSkills?.find((id) => SKILL_DEFS[id]);
    if (!bindId) return false;
    const hero = this.exp.hero;
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1 || this.bindReachOk?.(e) === false) this.pullToward(e, true);   // 2026-12-12：隣でも、高台の上と下なら詰め直す
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) return false;
    const th = this.theme(e);
    const hb = this.body(hero);
    this.fx({ type: 'wash', color: th.main, alpha: 0.35, mode: 'full', life: 1.0, inSec: 0.1 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 90, text: '我慢が尽きて……もう、逃げられない♡', color: th.main, size: 26, life: 1.6, rise: 12 });
    this.emit('se', { id: 'bind', tx: e.tx, ty: e.ty });
    this.emit('log', 'mpZeroCaptured', { name: e.name });
    this.speak(e, pickLine(['あ、からっぽになっちゃった？ ……じゃあ、このまま最後まで、ね♡', '我慢、もう残ってないね♡ ……つかまえた', 'もう踏んばれないでしょ？ ほら、こっち♡']));
    e.pendingSkill = null;
    this.later(0.5, () => {
      if (this.bound || this.defeated || !this.exp.units.includes(e)) return;
      if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) this.pullToward(e, true);   // 待っているあいだに、離れた（押し出された・運ばれた。2026-12-31）
      if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) return;
      this.startBound(e, bindId, true, { answer: 'timeout', drainMul: 1 });
    });
    return true;
  }
};
