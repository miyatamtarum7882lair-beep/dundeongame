// File: src/battle/combatClimax.js
// Combat のメソッド群：経験値の吸収・絶頂・おかわり・見せつけ・MP0 の捕獲。combat.js から Combat.prototype へ取り込む。
import { ENEMIES_BY_ID, ATTRS } from '../data/enemies.js';
import { enemyLevelUp } from './enemyStats.js';
import { decisionSpeed } from '../core/timeMode.js';
import { SKILL_DEFS } from '../data/skills.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { climbOk } from '../dungeon/levels.js';
import { expNeeded } from './damage.js';
import { globalWeakMul, weakStageTo } from './weakness.js';
import { relicEff, heroStartLevel } from './heroBonus.js';
import { ClimaxController } from './climaxController.js';
import { loseHeroExp } from './expDrain.js';
import { sceneLineFor, climaxVoiceFor, drainLinesFor } from '../data/enemyDialogue.js';
import { recordEvoProgress } from './skillEvolution.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { conditionOfRace } from './economy.js';
import { unitsLevelDrainMul, enemyLevelMpMul as mpLvMul } from './drainLevel.js';
import { corruptionState, fallLevelOf, addFallPts, CORRUPTION } from '../data/corruption.js';
import { SO_CRIT, ENCORE_AFTER, ENCORE_INVITE, SHOW_OFF_LINES, ENCORE_BEATS, ENCORE_INNER, ENCORE_REFUSE } from './combatShared.js';
import { hasBlessing } from '../data/fallBlessings.js';
import { rareOn } from './rareSkill.js';
import { heroBindDrainMul, heroClimaxHpMul } from './heroUps.js';

/** 経験値ドレインが主体の技か（経験値を吸う割合が、MP を吸う割合より多い） */
export function expFocusOf(nums) {
  const exp = nums?.expRate ?? 0;
  return exp >= 0.04 && exp >= (nums?.mpRate ?? 0);
}

// 押し当ての拍の、型ごとの接触の音（2026-12-15。新しい型）
const MOTION_CONTACT_SE = { bounce: 'pafuBounce', sit: 'hipBounce', tread: 'soleStep', milk: 'stroke', lick: 'tasteLick', yusa: 'pafuBounce' };

export const climaxMethods = {
  // 主人公のEXPを失う。足りなければレベルが下がる
  // quiet：音を鳴らさない（見とれている間の、じわじわとした吸い取り）
  //   pulseSec：パルスの間隔（拘束のリズム・技で果てるシーン）。間隔が長いほど、1 回で失える段数が多い
  // focus：経験値ドレインが主体の技（絶頂の外でも上限が高く、大きな文字のポップアップが出る）
  /** ドレインの上限の倍率：冒険を始めたレベル ÷ refLevel（balance.battle.drainCapByStartLevel） */
  drainCapStartMul() {
    const D = this.B.battle.drainCapByStartLevel;
    if (!D) return 1;
    const start = this.hs.startLevel ?? heroStartLevel(this.p, this.B);
    return Math.min(D.maxMul, Math.max(D.minMul, start / D.refLevel));
  },

  /** 冒険を始めたレベル */
  heroStartLv() {
    return this.hs.startLevel ?? heroStartLevel(this.p, this.B);
  },

  /** いまのレベルから n 段ぶん下がるのに要る経験値 */
  expForLevels(n) {
    const hs = this.hs;
    // 経験値を使い切って 1 段下がる（+1）。そこから 1 段ごとに、その段の必要量
    let amount = hs.exp + 1;
    for (let k = 1; k < n && hs.level - k >= 1; k++) amount += expNeeded(hs.level - k, this.B);
    return Math.max(1, Math.round(amount));
  },

  //   exact：決まった量（倍率・上限を掛けない。最後のドレインのレベル指定）
  drainHeroExp(rate, { quiet = false, pulseSec = null, focus = false, exact = null } = {}) {
    const { B, hs } = this;
    if (this.afterglowShield?.()) return { lost: 0, levelsLost: 0, atFloor: false };   // 余韻の守り（2026-12-04）
    const climaxing = this.climax.isClimax() || Boolean(this.bound?.squeeze);
    const boost = this.expDrainBoost?.({ peek: climaxing }) ?? null;   // 女の子のしくみ（お尻シーフのハメハメ：吸う量・上限が大きい）。エスカレートは拍で進む（絶頂の吸い上げでは数えない）
    if (boost) { rate *= (climaxing ? boost.climaxMul : null) ?? boost.mul ?? 1; focus = true; }   // エスカレートは拍に。絶頂の吸い上げは、ゆるやかに
    rate *= this.conditions.mult('expTaken');   // 弱点看破などで、経験値が吸われやすくなる
    rate *= this.tuning().drainMul;              // 強さの設定：吸われる量
    if (this.bound) rate *= heroBindDrainMul(this.p, B);   // 勇者のウェブの外周「拘束の耐え」：拘束中に吸われる経験値
    // 経験値の濃さは、絶頂のときだけ。絶頂の間は、絶頂した瞬間の倍率（溜め）で吸われ、吸われるたびに濃さを使う
    if (climaxing) {
      rate *= this.climaxPool?.mul ?? this.densityExpMul();
      this.useClimaxPool();
    } else if (boost) rate *= this.densityExpMul() * (boost.beatMul ?? 1);   // ハメハメの拍：絶頂の外でも、絶頂と同じ濃さの倍率（濃さは使わない）。拍の 1 回は、絶頂の吸い上げに近い量
    const asClimax = climaxing || Boolean(boost);      // 絶頂の外の抑え・上限も、絶頂と同じ扱い
    this.drainBig = Boolean(focus || asClimax);   // ポップアップの、いちばん大きな文字を出してよいか
    if (!asClimax) rate *= B.battle.expDrainOutsideMul ?? 1;   // 絶頂の外は、抑えめ
    const fall = fallLevelOf(this.p);
    rate *= 1 + (B.fall.drainPerLevel ?? 0) * fall * (this.fallBoostMul?.() ?? 1);   // 堕ち度：深いほど、多く吸われる（堕ちるおくすりで、その上乗せ ×1.5。2026-12-15）
    // 吸われる量は基礎値から。永続デバフ「◯◯に弱い」の分だけ大きく（レベルによる換算はしない）
    const drainAttrNow = this.drainAttr ?? this.solo?.attr ?? this.bound?.binders?.[0]?.attr ?? null;
    const scale = this.weakDrainMul(drainAttrNow, this.hitPl ?? null);
    let amount = Math.max(1, Math.round(B.battle.expDrainBase * rate * scale));
    // 1 回のパルスで失うのは、レベル drainPulseMaxLevels 段ぶんまで。間隔のあるパルスは、間隔に応じて（尻の重い責めは多く、バキュームキスは少なく）
    const [minLv, maxLvCap] = B.battle.drainPulseLevelsRange ?? [1, Infinity];
    let maxLv = pulseSec ? Math.max(minLv, Math.min(maxLvCap, Math.round(B.battle.drainPulseMaxLevels * pulseSec / B.battle.drainPulseRefSec))) : B.battle.drainPulseMaxLevels;
    // 絶頂の最中は、たくさん吸われる（上限を大きく。拘束の絶頂も、技で果てるシーンも）。経験値ドレインが主体の技も、上限が高い
    if (asClimax) maxLv = Math.min(B.battle.drainPulseClimaxMax ?? 60, Math.round(maxLv * (B.battle.drainPulseClimaxMul ?? 1)));
    else if (focus) maxLv = Math.round(maxLv * (B.battle.drainPulseFocusMul ?? 1));
    maxLv = Math.round(maxLv * (1 + (B.fall.capPerLevel ?? 0) * fall));   // 堕ち度：深いほど、一度に吸われる上限も大きい
    maxLv = Math.max(1, Math.round(maxLv * this.drainCapStartMul()));        // 冒険を始めたレベルに比例（低く始めたら、一度に吸われる段も少ない）
    const capMul = boost ? ((climaxing ? boost.climaxCapMul : null) ?? boost.capMul) : null;
    if (capMul) maxLv = Math.round(maxLv * capMul);             // 上限も大きく（絶頂の上限を超えてよい）
    // イベントの責め（エスカレート）でも、冒険を始めたレベルの eventKeepRate より下までは吸わない（最後のドレインが、必ず残るように）
    if (boost && exact == null) maxLv = Math.max(0, Math.min(maxLv, hs.level - Math.max(1, Math.round(this.heroStartLv() * (B.expDensity.eventKeepRate ?? 0)))));
    if (exact != null) amount = Math.max(1, Math.round(exact));
    else if (maxLv > 0 || boost) {
      let cap = hs.exp;
      for (let k = 1; k <= maxLv && hs.level - k >= 1; k++) cap += expNeeded(hs.level - k, B) - 1;
      amount = Math.min(amount, Math.max(1, cap));
    }
    this.runStats();   // 吸われる前のレベルを、このランの最高レベルとして記録しておく
    const res = loseHeroExp(hs, amount, {
      needFn: (lv) => expNeeded(lv, B),
      levelUp: B.battle.levelUp,
      minLevel: B.bound.expDrainMinLevel,
      keepHp: true
    });
    res.units = res.lost / scale;   // 敵が育つ量（釣り合いの単位）
    if (res.lost > 0) {
      this.expLedger = (this.expLedger ?? 0) + res.lost;   // 敵が得た量と合わせるための帳簿（gainDrainExperience で精算）
      if (this.harvest) {
        this.harvest.expLost += res.lost;
        this.harvest.levelsLost += res.levelsLost;
      }
      const rs = this.runStats();
      rs.expLost += res.lost;
      // 堕ち度の恩恵「溺れる悦び」：吸われた分の一部が、所持金になって戻る
      if (hasBlessing(this.p, 'drownJoy')) {
        //   1 回 joyMaxPerHit・1 階 joyMaxPerFloor まで（2026-11-27。吸われて得をしすぎないように）
        const run = this.save.currentRun;
        const key = this.floorKey?.() ?? run.floor;
        if (run.joyFloor?.key !== key) run.joyFloor = { key, g: 0 };
        this.joyCarry = (this.joyCarry ?? 0) + Math.min(B.fall.joyMaxPerHit ?? Infinity, res.units * B.fall.joyGoldPerExp);   // 釣り合いの単位で
        const g = Math.min(Math.floor(this.joyCarry), Math.max(0, (B.fall.joyMaxPerFloor ?? Infinity) - run.joyFloor.g));
        this.joyCarry -= Math.floor(this.joyCarry);
        if (g > 0) { run.joyFloor.g += g; run.gold = (run.gold ?? 0) + g; }
      }
      // 吸っている部位（音を変える）：技・拘束の部位。その子のシーンなら、その技の部位
      const attr = this.drainAttr ?? this.solo?.attr ?? this.bound?.binders?.[0]?.attr ?? null;
      // その子だけの吸われる音（むちももバニーの太もも など。その子の部位で吸っているときだけ）
      const src = this.solo?.units?.[0] ?? this.bound?.binders?.[0]?.unit ?? null;
      const own = src ? B.girls?.[src.speciesId]?.drainSound : null;
      const sound = own && attr === this.attrOf(src.speciesId) ? own : null;
      this.emit('heroExpDrained', { amount: res.lost, levelsLost: res.levelsLost, level: hs.level, soft: this.drainSoft ?? null, quiet, attr, sound });
      // レベル1・経験値0まで吸い尽くされた：吸った子（gainDrainExperience）が分かったところで強制敗北
      if (hs.level <= 1 && hs.exp <= 0 && !this.defeated) this.exhausted = true;
    }
    if (res.levelsLost > 0) {
      // 絶頂の最中（搾り取りの一撃を含む）にレベルが下がった：射精音を1回
      const now = Date.now() / 1000;
      if ((this.climax.isClimax() || this.bound?.squeeze) && now - (this.lastLevelDownSeAt ?? -Infinity) >= B.squeeze.levelDownSeCdSec) {
        this.lastLevelDownSeAt = now;
        this.emit('se', { id: 'climaxLevelDown', exact: true });
      }
      const hb = this.body(this.exp.hero);
      this.fx({
        type: 'damage',
        x: hb.x,
        y: this.head(this.exp.hero).y - 52,
        text: `Lv -${res.levelsLost}`,
        style: 'mp',
        big: true
      });
      // レベルが下がったログは流さない（ポップアップとレベルの表示で見せる）
    }
    return res;
  },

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
    if (name === 'climaxStart') {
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
    }
    if (name === 'climaxEnd') {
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
    } else if (name === 'afterglowTurn') {
      this.save.currentRun.afterglowTurns = payload.left ?? 0;
    } else if (name === 'afterglowEnd') {
      this.save.currentRun.afterglowTurns = 0;
    }
    const hero = this.exp.hero;
    const hb = this.body(hero);
    if (name === 'climaxStart') {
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
    } else if (name === 'climaxRelease') {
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
    } else if (name === 'climaxExtend') {
      this.emit('se', { id: 'climaxExtend' });
      this.fx({ type: 'ring', x: hb.x, y: hb.y, r: 90, color: '#ff4fa3' });
      this.fx({ type: 'hearts', x: hb.x, y: this.head(hero).y, count: 10, size: 1.2 });
      this.emit('log', 'climaxExtend', { addSec: payload.addSec ?? 0 });
    } else if (name === 'climaxEnd') {
      this.fx({ type: 'sparkle', x: hb.x, y: this.head(hero).y });
      if (!this.bound && !this.solo && !this.defeated) this.emit('anim', { unit: hero, tag: 'down', sec: 0.9 });   // ひざをつく（2026-12-26。歩き出したら、そこで終わる）
      this.emit('log', 'climaxEnd', { turns: payload.afterglowTurns ?? 0 });
    } else if (name === 'afterglowEnd') {
      this.emit('log', 'afterglowEnd', {});
    }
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

  /**
   * 絶頂の溜め（chargeSec 秒）：文字を使わずに「やばい、絶頂がくる」を見せる。
   *   鼓動が少しずつ速く・大きく（lowMpHeartbeat）、画面の縁がピンクに脈打ち、揺れが強くなり、
   *   まわりからハートが主人公へ吸い寄せられ、最後の一瞬は息を止めたように静かになる（そのあと climaxRelease で白く弾ける）
   */
  climaxChargeFx() {
    const sec = this.B.climax.chargeSec;
    const hero = this.exp.hero;
    if (!hero) return;
    // 鼓動の間隔：はじめはゆっくり、最後は詰まって速く
    const beats = [];
    for (let t = 0, gap = 0.62; t < sec - 0.2; t += gap, gap = Math.max(0.13, gap * 0.8)) beats.push(t);
    beats.forEach((t, i) => {
      const k = (i + 1) / beats.length;   // 0 → 1：迫ってくる
      this.later(t, () => {
        if (!this.climax.isClimax()) return;
        const hb = this.body(hero);
        this.emit('se', { id: 'lowMpHeartbeat', gain: 0.6 + 0.6 * k, exact: true });
        this.fx({ type: 'wash', color: '#ff2d86', alpha: 0.12 + 0.3 * k, mode: 'edge', life: 0.35, inSec: 0.04 });
        this.fx({ type: 'shake', power: 0.15 + 0.6 * k });
        this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 120 - 70 * k, squash: 0.6, color: '#ff4fa3', width: 3 + 4 * k, alpha: 0.5 + 0.4 * k, life: 0.3 });
        this.emit('anim', { unit: hero, tag: 'hit' });
      });
    });
    // ハートが、まわりから主人公へ吸い寄せられる（だんだん多く）
    for (let i = 0; i < 3; i++) {
      this.later(i * (sec / 3), () => {
        if (!this.climax.isClimax()) return;
        const hb = this.body(hero);
        this.fx({ type: 'swirl', x: hb.x, y: hb.y - 20, shapes: ['heart', 'heartLine', 'dot'], colors: ['#ff4fa3', '#ffd6ec', '#ffffff'], count: 14 + i * 10, r0: 260 - i * 40, r1: 6, turns: 0.9, life: sec / 3 + 0.2, size: [4, 9], glow: true });
      });
    }
    // 数えられて果てる：「さん・に・いち」／罠にかかって果てる：足もとの罠が締まっていく
    if (this.climaxIs('counted')) this.countedChargeFx(sec);
    else if (this.climaxIs('trapped')) this.trappedChargeFx(sec);
    // 最後の一瞬：画面がじわっと白み、息を止めたように静まる
    this.later(Math.max(0, sec - 0.45), () => {
      if (!this.climax.isClimax()) return;
      this.fx({ type: 'wash', color: '#ffe3f2', alpha: 0.35, mode: 'full', life: 0.5, inSec: 0.4 });
    });
  },

  /** 数えられて果てる：溜めの 3 秒に、紫の大きな数字「3・2・1」と鐘。シスターが読み上げる */
  countedChargeFx(sec) {
    const hero = this.exp.hero;
    const sister = this.climaxBy;
    const words = ['……さん。', '……に。', '……いち。'];
    [3, 2, 1].forEach((n, i) => {
      this.later(0.15 + i * (sec / 3), () => {
        if (!this.climax.isClimax()) return;
        const hb = this.body(hero);
        const hy = this.head(hero).y;
        this.fx({ type: 'callout', x: hb.x, y: hy - 128, text: String(n), color: '#9a7bff', size: 64 + 10 * i, wobble: 0.04, life: sec / 3, rise: 0, pace: false });
        this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 150 - 35 * i, squash: 0.6, color: '#9a7bff', width: 4 + 2 * i, alpha: 0.85, life: 0.7 });
        this.fx({ type: 'wash', color: '#3a1f55', alpha: 0.16 + 0.08 * i, mode: 'edge', life: 0.8, inSec: 0.05 });
        this.emit('se', { id: 'countBell', gain: 0.7 + 0.15 * i, exact: true });
        if (sister && this.exp.units.includes(sister)) this.speak(sister, words[i]);
      });
    });
  },

  /** 罠にかかって果てる：足もとの罠の印が、締まるように小さく濃くなっていく */
  trappedChargeFx(sec) {
    const hero = this.exp.hero;
    const color = this.climaxTrap?.color ?? '#ff6f91';
    for (let i = 0; i < 3; i++) {
      this.later(i * (sec / 3), () => {
        if (!this.climax.isClimax()) return;
        const hb = this.body(hero);
        this.fx({ type: 'glyph', x: hb.x, y: hb.y + 42, style: 'heart', color, sub: '#ffffff', r: 70 - 14 * i, life: sec / 3 + 0.1, spin: 2 + 2 * i });
        this.fx({ type: 'ring', x: hb.x, y: hb.y + 30, r: 110 - 30 * i, squash: 0.45, color, width: 4 + 2 * i, alpha: 0.8, life: 0.6 });
        if (i === 0) this.emit('se', { id: 'trapSpring', gain: 0.7 });
      });
    }
  },

  /** 弾けた瞬間：種類ごとの締め（「ゼロ」・罠の印が弾ける）と、その子のチャームポイントの一瞬 */
  climaxReleaseKindFx() {
    const hero = this.exp.hero;
    if (!hero) return;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const counted = this.climaxIs('counted');
    if (counted) {
      this.fx({ type: 'callout', x: hb.x, y: hy - 128, text: 'ゼロ', color: '#c9b6ff', size: 84, wobble: 0.08, life: 1.6, pace: false });
      this.emit('se', { id: 'countBell', gain: 1.1 });
      const s = this.climaxBy;
      if (s && this.exp.units.includes(s)) this.later(0.2, () => this.speak(s, '……ゼロ。'));
    } else if (this.climaxIs('trapped')) {
      const color = this.climaxTrap?.color ?? '#ff6f91';
      this.fx({ type: 'burst', x: hb.x, y: hb.y + 36, shapes: ['heart', 'dot'], colors: [color, '#ffffff'], count: 30, speed: [120, 300], size: [5, 10], life: 1.0, glow: true });
    }
    if (this.solo) return;   // その子のシーンは、画面がもう一枚絵を見せている
    const b = this.climaxBinders()[0];
    const unit = counted && this.climaxBy ? this.climaxBy : b?.unit;
    if (unit && this.exp.units.includes(unit)) this.charmGlimpse(unit, unit === b?.unit ? b.attr : null, 'climax');
  },

  /**
   * チャームポイントの一瞬：その子の一枚絵の、チャームポイントのアップ（見た目だけ。クリティカルや勃起は付かない）。
   *   climax のほかは、gapTurns ターンあける。出したら true
   */
  //   opts：key（間を数える組。子ごとのイベントは子の名前）・gap（ターン）・scale（絵の大きさ）・sec（長さ）・force（間を無視）
  charmGlimpse(unit, attr = null, kind = 'glimpse', { key = 'common', gap = this.B.charmGlimpse.gapTurns, scale = null, sec = null, force = false } = {}) {
    if (!unit) return false;
    const turn = this.exp?.turnCount ?? 0;
    this.glimpseTurns ??= {};
    if (kind !== 'climax' && !force && turn - (this.glimpseTurns[key] ?? -Infinity) < gap) return false;
    this.glimpseTurns[key] = turn;
    const a = attr && attr !== 'all' ? attr : this.attrOf(unit.speciesId);
    this.emit('charmGlimpse', { speciesId: unit.speciesId, attr: a, kind, tx: unit.tx, ty: unit.ty, scale, sec });
    return true;
  },

  /**
   * チャームポイントで直接責められる（見た目だけ）：その子のチャームポイントが迫ってきて、beats 回 押し付けられる。拍ごとに部位の音
   *   opts：beats・gapSec・size・delay・side・firstBeat（1 拍目までの秒数）・sound（拍ごとの音。必殺技は台本の音が鳴らすので false）
   */
  //   times：1 拍目からの拍の時刻（間隔がそろっていないリズム）・bloom：溜めて「むわっ」の拍・charge：溜めの秒数
  charmStrike(unit, attr, { beats = 1, gapSec = this.B.charmStrike.gapSec, size = this.B.charmStrike.skillSize, delay = 0, side = 'center', firstBeat = 0.18, sound = true, times = null, bloom = [], charge = 0, power = 1, press = 0, slam = 0, motion = 'pop' } = {}) {
    if (!unit) return false;
    const a = attr && attr !== 'all' ? attr : this.attrOf(unit.speciesId);
    const S = this.B.charmStrike;
    const fire = () => {
      if (!this.exp.units.includes(unit)) return;
      const rel = times ?? Array.from({ length: beats }, (_, i) => i * gapSec);
      this.emit('charmStrike', { unitId: unit.id, speciesId: unit.speciesId, attr: a, beats: rel.length, gapSec, size, side, color: this.theme(unit).main, firstBeat, times: rel, bloom, charge, power, press, slam, motion });
      const se = sound ? S.se[a] : null;
      const P = Math.max(0, Math.min(4, power));
      // 2026-11-28：ぶつける衝撃ではなく、ハート・魅了・やわらかさで見せる（揺れ・白い閃光・集中線は、ほとんど使わない）
      const main = this.theme(unit).main;
      const hb = this.body(this.exp.hero);
      const soft = ['sway', 'hypno', 'whisper', 'kiss', 'caress'].includes(motion);
      // 痕（2026-12-02）：強い技ほど、画面に痕が残る（胸の押し痕・お尻・足裏・手形・太ももの擦れ・吸い痕。口はキスマーク）。
      //   押し当ての型ほど残りやすい。最後の拍から数える。数は balance.bodyMark.byPower
      const BM = this.B.bodyMark ?? {};
      const contact = BM.contact?.[motion] ?? 0.5;
      let marks = (BM.byPower?.[P] ?? 0) * contact;
      marks = Math.floor(marks) + (Math.random() < marks - Math.floor(marks) ? 1 : 0);
      const markBeats = new Set(Array.from({ length: Math.min(rel.length, marks) }, (_, k) => rel.length - 1 - k));
      const extra = Math.max(0, marks - rel.length);
      for (let i = 0; i < rel.length; i++) {
        if (markBeats.has(i)) this.later(firstBeat + rel[i] + 0.05, () => this.emit('bodyMark', { attr: a, power: P, motion, color: main, n: 1 + (i === rel.length - 1 ? extra : 0) }));
        const t = firstBeat + rel[i];
        if (bloom.includes(i)) {
          this.later(t, () => {
            this.fx({ type: 'wash', color: main, alpha: 0.2 + 0.03 * P, mode: 'full', life: 1.0 + 0.15 * P, inSec: 0.12 });
            this.fx({ type: 'hearts', x: hb.x, y: hb.y - 30, count: 4 + 2 * P, size: 0.8 + 0.1 * P, color: main });
            if (motion === 'slam') this.fx({ type: 'shake', power: 0.25 });   // 下ろした子だけ、ほんの少し
          });
        }
        if (se) this.emit('se', { id: se, delay: t, gain: 0.8 + 0.1 * Math.min(3, i), tx: unit.tx, ty: unit.ty });
        else if (contact >= 0.7) {   // 押し当てのたびに、型と部位に合った接触の音を小さく（台本の音の下に。2026-12-02）
          const cse = motion === 'suck' ? 'bindSuck' : motion === 'grind' ? 'rub' : motion === 'sandwich' ? (a === 'thigh' || a === 'foot' ? 'thighSquish' : 'pafuDrain')
            : MOTION_CONTACT_SE[motion] ? MOTION_CONTACT_SE[motion] : motion === 'squish' && a !== 'hip' ? 'muchiPress'
            : a === 'hip' ? 'hipBounce' : a === 'foot' ? 'soleStep' : a === 'hand' ? 'pamperPat' : a === 'mouth' ? 'kissAir' : 'bustRub';   // 台本がよく鳴らす音（pafuBounce など）とは重ねない
          this.emit('se', { id: cse, delay: t, gain: 0.38 + 0.05 * P, tx: unit.tx, ty: unit.ty, params: { progress: rel.length > 1 ? i / (rel.length - 1) : 1 } });
        }
        // 拍ごと：揺れの代わりに、型ごとのやわらかい粒（ハート・吐息・光）
        this.later(t, () => this.strikeBeatSoftFx(motion, hb, main, P, i));
        // 大技から：1 拍目に、桃色のハートの渦（前は白い閃光と集中線）
        if (P >= 2 && i === 0) this.later(t, () => {
          this.fx({ type: 'wash', color: '#ffb3d9', alpha: 0.08 + 0.02 * P, mode: 'edge', life: 0.8, inSec: 0.15 });
          this.fx({ type: 'swirl', x: hb.x, y: hb.y - 24, shapes: ['heart', 'heartLine'], colors: [main, '#ffd6ec'], count: 8 + 3 * P, r0: 120, r1: 20, turns: 0.8, life: 0.9, size: [5, 9], glow: true });
        });
        // 最上位技から：最後の拍に、桃色の波（前は白い閃光）
        if (P >= 3 && i === rel.length - 1) this.later(t, () => {
          this.fx({ type: 'wash', color: main, alpha: 0.18 + 0.03 * P, mode: 'full', life: 1.3, inSec: 0.2 });
          this.fx({ type: 'bindHeartWave', x: hb.x, y: hb.y - 20 });
        });
        if (!soft && P >= 2 && i > 0) this.later(t, () => this.fx({ type: 'hearts', x: hb.x, y: hb.y - 30, count: 2 + P, size: 0.6 + 0.1 * P, color: main }));
      }
    };
    if (delay > 0) this.later(delay, fire);
    else fire();
    return true;
  },

  /** 拍ごとの、型ごとのやわらかい粒（主人公のまわり。チャームポイントの絵の動きは ui/charmStrikeView.js） */
  strikeBeatSoftFx(motion, hb, main, P, i) {
    const y = hb.y - 26;
    switch (motion) {
      // 2026-12-15：新しい型
      case 'squish':   // むにゅっ：主人公の上で、横へあふれるハート
        for (const sx of [-1, 1]) this.fx({ type: 'burst', x: hb.x + sx * 18, y, shapes: ['heart'], colors: [main, '#ffd6ec'], count: 2 + P, speed: [30, 70], size: [4, 8], life: 0.7, gravity: 30, glow: true });
        break;
      case 'bounce':   // ぽよん：上へはねるハート
        this.fx({ type: 'burst', x: hb.x, y: y - 10, shapes: ['heart', 'heartLine'], colors: [main, '#ffd6ec'], count: 3 + P, speed: [40, 90], size: [4, 8], life: 0.7, gravity: -90, glow: true });
        break;
      case 'yusa':   // 2026-12-17：ゆさゆさ：左右へ交互に、振り飛ばされるハート
        this.fx({ type: 'burst', x: hb.x + (i % 2 ? 22 : -22), y, shapes: ['heart', 'heartLine'], colors: [main, '#ffd6ec'], count: 3 + P, speed: [50, 110], size: [4, 8], life: 0.7, gravity: 40, glow: true });
        break;
      case 'sit':   // ずっしり：主人公のまわりに、平たい輪
        this.fx({ type: 'ring', x: hb.x, y: y + 22, r: 40 + 6 * P, squash: 0.35, color: main, width: 3, alpha: 0.7, life: 0.7 });
        this.fx({ type: 'wash', color: main, alpha: 0.08 + 0.02 * P, mode: 'edge', life: 0.7, inSec: 0.2 });
        break;
      case 'tread':   // ふみふみ：足もとから、きらめき
        this.fx({ type: 'burst', x: hb.x, y: y + 18, shapes: ['star', 'dot'], colors: ['#ffffff', main], count: 3 + P, speed: [15, 40], size: [2, 5], life: 0.6, gravity: -10, glow: true });
        break;
      case 'milk':   // 搾る：主人公から、その子のほうへ吸い寄せられるしずく
      case 'lick':   // れろぉ：ぬれたしずく
        this.fx({ type: 'swirl', x: hb.x, y, shapes: ['dot', 'heart'], colors: ['#ffffff', main], count: 4 + 2 * P, r0: 50, r1: 6, turns: 0.6, life: 0.6, size: [2, 5], glow: true });
        break;
      case 'hypno':
        this.fx({ type: 'ring', x: hb.x, y, r: 60 + 10 * (i % 3), color: '#d9b8ff', width: 2, alpha: 0.6, life: 0.9 });
        this.fx({ type: 'ring', delay: 0.15, x: hb.x, y, r: 36, color: main, width: 2, alpha: 0.5, life: 0.9 });
        break;
      case 'whisper':
        this.fx({ type: 'cloud', from: { x: hb.x + 30, y: y - 10 }, to: { x: hb.x, y: y - 20 }, colors: ['#ffd6ec', main], count: 5, r: [8, 20], life: 0.9, spread: 16, lift: 10, alpha: 0.5 });
        break;
      case 'kiss':
        this.fx({ type: 'burst', x: hb.x, y, shapes: ['heart'], colors: [main, '#ffd6ec'], count: 3 + P, speed: [20, 60], size: [5, 9], life: 0.8, gravity: -50, glow: true });
        break;
      case 'caress':
      case 'grind':
        this.fx({ type: 'burst', x: hb.x, y: y + 10, shapes: ['dot', 'star'], colors: ['#ffffff', main], count: 4 + P, speed: [15, 45], size: [2, 5], life: 0.6, gravity: -20, glow: true });
        break;
      case 'sway':
        this.fx({ type: 'burst', x: hb.x + (i % 2 ? 24 : -24), y, shapes: ['heart', 'heartLine'], colors: [main, '#ffd6ec'], count: 3 + P, speed: [25, 70], size: [4, 8], life: 0.8, gravity: -40, glow: true });
        break;
      case 'smother':
        this.fx({ type: 'wash', color: main, alpha: 0.1 + 0.02 * P, mode: 'edge', life: 0.7, inSec: 0.2 });
        this.fx({ type: 'hearts', x: hb.x, y, count: 2 + P, size: 0.7, color: main });
        break;
      case 'sandwich':   // 挟み込み（2026-12-02）：左右から閉じる、桃色の弧
        for (const sx of [-1, 1]) this.fx({ type: 'burst', x: hb.x + sx * 34, y, shapes: ['heart', 'dot'], colors: [main, '#ffd6ec'], count: 3 + P, speed: [20, 60], size: [4, 7], life: 0.6, gravity: -20, glow: true });
        this.fx({ type: 'wash', color: main, alpha: 0.08 + 0.02 * P, mode: 'edge', life: 0.6, inSec: 0.15 });
        break;
      case 'suck':   // 吸い付き（2026-12-02）：主人公から、その子のほうへ吸い寄せられる粒
        this.fx({ type: 'swirl', x: hb.x, y, shapes: ['dot', 'heart'], colors: ['#ffffff', main], count: 6 + 2 * P, r0: 70, r1: 6, turns: 0.9, life: 0.6, size: [2, 5], glow: true });
        break;
      default:
        this.fx({ type: 'ring', x: hb.x, y: y + 20, r: 30 + 4 * P, squash: 0.45, color: main, width: 2, alpha: 0.6, life: 0.5 });
    }
  },

  // 絶頂の瞬間に、まとめて大きく吸い上げる。拘束役が多いほど、絶頂を重ねているほど多い
  climaxStartDrain(count) {
    const { B } = this;
    const bound = this.bound;
    const binders = this.climaxBinders();
    if (!binders.length) return;
    // 絶頂した：拘束役それぞれの専用の蓄積デバフが、どっと溜まる（シーンの子は、その子の蓄積デバフ）
    for (const { unit, skillId } of binders) {
      if (bound) this.bindCondGain(unit, skillId, B.conditioning.climaxStartGain ?? 0);
      else {
        const cid = conditionOfRace(unit.speciesId);
        if (cid) this.handleEvents(this.conditions.gain(cid, B.conditioning.climaxStartGain ?? 0, { floorKey: this.floorKey() }), unit, null);
      }
    }
    this.heelClimaxCheck?.(binders);   // ヒールの子に足で果てさせられた：ヒールの音の印（2026-12-08。combatHeroFinisher.js）
    if (Math.random() < B.rpDrain.climaxChance) {
      const thief = binders[Math.floor(Math.random() * binders.length)].unit;
      this.later(1.2, () => this.eco.drainBaseUpgrade(thief));
    }
    const C = B.climax.startDrain;
    const n = binders.length;
    const soloMul = bound ? 1 : B.solo.startMul * (B.solo.kindMul?.[this.solo?.kind] ?? 1);   // その子のシーン（果て方ごと）
    const rate = C.expRate * (1 + C.perBinder * (n - 1)) * (1 + Math.min(C.countCap, C.perCount * (count - 1)))
      * this.buffs.mult('drainTaken') * (bound?.choiceDrainMul ?? 1)
      * unitsLevelDrainMul(binders.map((b) => b.unit), B) * soloMul
      * this.condenseMul()   // 焦らして凝縮させた分
      * this.climaxKindDrainMul();   // 絶頂のしかた・深い絶頂・その子のツリー
    const res = this.drainHeroExp(rate);
    if (!(res.lost > 0)) return;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    for (const [i, { unit }] of binders.entries()) {
      const share = res.units * B.bound.expShareRate * C.shareMul * (bound ? 1 : B.solo.growMul ?? 1) / n;   // 技で果てさせた子は、よく育つ
      this.later(0.25 + i * 0.12, () => this.gainDrainExperience(unit, share));
      const th = this.theme(unit);
      const eb = this.body(unit);
      this.fx({ type: 'flow', delay: 0.2 + i * 0.12, from: { x: hb.x, y: hb.y - 20 }, to: { x: eb.x, y: this.head(unit).y + 20 },
        shapes: ['heart', 'dot', 'heart'], colors: ['#b85cff', th.main, '#ffd6ec'], count: 26, size: [5, 10], life: 0.9, spread: 26, glow: true });
      this.fx({ type: 'ring', delay: 0.9 + i * 0.12, x: eb.x, y: eb.y, r: 70, color: th.main, width: 6, alpha: 0.8, life: 0.5 });
      // 2026-12-04：絶頂の瞬間の大きな吸い上げも、部位・その子ごとの直接吸われる演出（デバフ・能力も。combatClimaxDrain.js）
      const b0 = binders[i];
      this.climaxDrainHit?.(unit, b0.attr ?? this.solo?.attrs?.[i] ?? this.attrOf(unit.speciesId), { ...res, levelsLost: Math.max(3, res.levelsLost ?? 0) }, { idx: i, loss: i === 0 || Boolean(bound) });
    }
    this.fx({ type: 'wash', color: '#9b3dff', alpha: 0.28, mode: 'full', life: 1.3, inSec: 0.15 });
    this.fx({ type: 'burst', delay: 0.1, x: hb.x, y: hy, shapes: ['heart', 'heartLine', 'dot'], colors: ['#b85cff', '#ff4fa3', '#ffd6ec'],
      count: 34, speed: [160, 360], size: [6, 13], life: 1.1, gravity: 80, glow: true });
    if (this.solo) {
      // その子のシーン：一枚絵の上に（連携技なら、二人で分けて）
      for (const { unit } of binders) this.emit('soloDrainPopup', { unit, amount: Math.round(res.lost / n), delay: 0.35 });
      this.emit('soloPulse', { progress: 0, lost: res.lost * 2, levelsLost: res.levelsLost });   // 絶頂の瞬間：チャームポイントへ、どっと吸い込まれる
    } else this.fx({ type: 'damage', delay: 0.35, x: hb.x, y: hy - 70, text: `EXP -${res.lost}`, style: 'exp', big: true });   // 絶頂の吸い上げは大きく
    this.emit('se', { id: 'expDrained', delay: 0.2, gain: 1.3 });
    this.emit('se', { id: 'levelDown', delay: 0.55, gain: res.levelsLost > 0 ? 1 : 0.5 });
    this.emit('log', 'climaxStartDrain', { amount: res.lost });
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

  // ---- 絶頂のあと：おかわりの誘い ----
  // 解放した子たちがこちらを向いたまま余韻を見せつけ、少しして「もう一回……♡」と誘ってくる
  startEncore(units, boundInfo = null) {
    const E = this.B.encore;
    const alive = units.filter((u) => this.exp.units.includes(u));
    if (!alive.length) return;
    this.stage.begin('encore', { hold: true });   // 拘束解除 → おかわり：ほかの演出より先
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    // 余韻：みんながこちらを向いて、甘いハートが漂ってくる
    alive.forEach((u, i) => {
      const th = this.theme(u);
      this.emit('anim', { unit: u, tag: i % 2 ? 'skill_blowKiss' : 'skill_sexyPose', delay: 0.2 + 0.2 * i });
      this.fx({ type: 'flow', delay: 0.3 + 0.2 * i, from: this.head(u), to: { x: hb.x, y: hy + 4 }, shapes: ['heart', 'heartLine'], colors: [th.main, '#ffd6ec'], count: 12, size: [4, 8], life: 1.0, glow: true });
      this.later(0.5 + 0.7 * i, () => { if (this.exp.units.includes(u)) this.speak(u, ENCORE_AFTER[Math.floor(Math.random() * ENCORE_AFTER.length)]); });
    });
    this.fx({ type: 'wash', color: '#ff4fa3', alpha: 0.2, mode: 'edge', life: 2.0, inSec: 0.4 });
    this.later(E.delaySec, () => {
      if (this.bound || this.defeated) { this.stage.end('encore'); return; }
      const unit = alive.find((u) => this.exp.units.includes(u));
      if (!unit) { this.stage.end('encore'); return; }
      // 構えていた技や、出かけていた選択肢は取りやめる（誘いを邪魔しない）
      for (const u of this.exp.units) if (u.kind === 'enemy') u.pendingSkill = null;
      this.clearChoice();
      // いちばんたくさん吸い取った子が、それを見せびらかしながら誘ってくる
      const taken = boundInfo?.taken ?? new Map();
      const showy = [...alive].filter((u) => this.exp.units.includes(u)).sort((a, b) => (taken.get(b) ?? 0) - (taken.get(a) ?? 0))[0] ?? unit;
      const binder = boundInfo?.binders.find((b) => b.unit === showy);
      this.encore = {
        unit: showy, units: alive.filter((u) => this.exp.units.includes(u)), age: 0, timeoutSec: E.timeoutSec,
        line: ENCORE_INVITE[Math.floor(Math.random() * ENCORE_INVITE.length)],
        attr: binder?.attr ?? this.attrOf(showy.speciesId),
        amount: Math.round(taken.get(showy) ?? 0),
        total: this.p.drainedBy?.[showy.speciesId] ?? 0,
        // 2026-12-11：答えずにいるあいだ、段ごとに迫ってくる（0 見せびらかし → 1 寄り添い → 2 とどめ）
        beat: 0, inner: ENCORE_INNER[0], hover: false, hoverSaid: false, lingerLost: 0
      };
      // 見せびらかしの台詞（量に触れる）
      this.later(0.9, () => { if (this.encore?.unit === showy) { const n = this.encore.amount; const L = [`見て？ あなたの経験値、ここに……${n}も♡ ほら、まだ温かいよ`, `${n}も、もらっちゃった♡ ……ほら、ここ。まだ、あなたの温度`, `あなたが出した ${n}、ぜんぶわたしの中。……ねえ、うらやましい？`]; this.speak(showy, L[Math.floor(Math.random() * L.length)]); } });
      this.speak(showy, this.encore.line, { bubble: false });
      this.emit('se', { id: 'temptPrelude', tx: showy.tx, ty: showy.ty, gain: 0.8 });
      this.emit('se', { id: 'snatchUse', delay: 0.3, tx: showy.tx, ty: showy.ty, gain: 0.8 });
      this.emit('encoreStart', { encore: this.encore });
    });
  },

  // おかわりの誘いが来る確率：その子への弱さ・その子の永続デバフ・誘いに乗った回数で上がる
  encoreChance(units) {
    const C = this.B.encore.chance;
    const lose = Math.max(0, ...units.map((u) => weakStageTo(this.p, u.speciesId, this.B)));
    const cond = Math.max(0, ...units.map((u) => { const cid = conditionOfRace(u.speciesId); return cid ? this.conditions.stage(cid) : 0; }));
    const invite = this.save.currentRun.inviteChain ?? 0;
    return Math.min(C.max, C.base + C.perLose * lose + C.perCondStage * cond + C.perInvite * invite);
  },

  // 毎フレーム（探索中）。答えないと、受け入れたことになる
  //   2026-12-11：答えずにいるあいだ、段ごとに迫ってくる。受け入れる側へ手（マウス）が寄ると、時間が速く流れる
  encoreUpdate(dt) {
    const enc = this.encore;
    if (!enc) return;
    const E = this.B.encore;
    if (enc.beatAge != null) enc.beatAge += dt;
    enc.age += dt * decisionSpeed(this.save.settings, this.B) * (enc.hover ? (E.hoverTimeMul ?? 1.5) : 1);   // 設定「選択肢の制限時間」（0 なら待ってくれる）
    const next = enc.beat + 1;
    if (next < 3 && enc.age >= enc.timeoutSec * (E.beatAt?.[next - 1] ?? next / 3)) this.encoreBeat(enc, next);
    if (enc.age >= enc.timeoutSec) this.answerEncore('timeout');
  },

  /** おかわりの誘いの段（1：寄り添って耳もとへ / 2：触れて、とどめのおねだり） */
  encoreBeat(enc, beat) {
    enc.beat = beat;
    const E = this.B.encore;
    const u = enc.unit;
    if (!this.exp.units.includes(u)) return;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const th = this.theme(u);
    enc.line = ENCORE_BEATS[beat][Math.floor(Math.random() * ENCORE_BEATS[beat].length)];
    enc.inner = ENCORE_INNER[beat];
    enc.beatAge = 0;
    u.setDir(hero.tx - u.tx, hero.ty - u.ty);
    if (beat === 1 && chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1) this.pullToward(u, false);   // すり寄ってくる
    this.emit('anim', { unit: u, tag: beat === 1 ? 'skill_blowKiss' : 'skill_sexyPose' });
    this.speak(u, enc.line, { bubble: false });
    this.emit('se', { id: beat === 1 ? 'sweetWhisper' : 'closeBreath', tx: u.tx, ty: u.ty, gain: 0.85 });
    if (beat === 2) this.emit('se', { id: 'kissAir', delay: 0.35, tx: u.tx, ty: u.ty, gain: 0.7 });
    this.fx({ type: 'flow', from: this.head(u), to: { x: hb.x, y: hy + 4 }, shapes: ['heart', 'heartLine'], colors: [th.main, '#ffd6ec'], count: 10 + 8 * beat, size: [4, 9], life: 0.9, glow: true });
    this.fx({ type: 'wash', color: th.main, alpha: 0.14 + 0.1 * beat, mode: 'edge', life: 1.6, inSec: 0.4 });
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: hy - 96, text: enc.inner, color: '#ff9fd0', size: 18, life: 2.0, rise: 8 });
    // 余韻を撫でられて、戻った我慢が少しずつ抜けていく（迷っているほど損をする）
    const cut = Math.min(this.hs.mp, Math.round(this.hs.maxMp * (E.lingerMpRate ?? 0.06) * beat));
    if (cut > 0) {
      this.hs.mp -= cut;
      enc.lingerLost += cut;
      this.fx({ type: 'damage', delay: 0.5, x: hb.x, y: hy - 30, text: `我慢 -${cut}`, style: 'mp' });
    }
  },

  /** おかわりの誘い：受け入れる側へ手が寄った（main.js から毎フレーム） */
  encoreHover(on) {
    const enc = this.encore;
    if (!enc) return;
    enc.hover = on;
    if (on && !enc.hoverSaid && enc.age > 0.6 && this.exp.units.includes(enc.unit)) {
      enc.hoverSaid = true;
      { const L = ['ふふ……指、そっちにいってるよ？♡', 'あれ？ 手が、おかわりのほうに寄ってる♡', '断るんじゃなかったの？ ……指は正直だね', 'ほら、あと少し。押しちゃえ♡']; this.speak(enc.unit, L[Math.floor(Math.random() * L.length)], { bubble: false }); }
      this.emit('se', { id: 'kissAir', tx: enc.unit.tx, ty: enc.unit.ty, gain: 0.6 });
    }
  },

  // accept：自分から、もう一回 / timeout：答えられないまま流される / refuse：離れる
  answerEncore(answer) {
    const enc = this.encore;
    if (!enc) return false;
    this.encore = null;
    const pendRub = this.pendingAfterRub;   // おかわりを断ったら、絶頂のあとのこすり合わせへ
    this.pendingAfterRub = null;
    this.stage.end('encore');
    this.emit('encoreEnd', { answer });
    const E = this.B.encore;
    const u = enc.unit;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const th = this.theme(u);
    if (answer === 'refuse') {
      this.speak(u, ENCORE_REFUSE[Math.min(2, enc.beat)]);   // 迷ったぶん、未練の残る声
      const cid = conditionOfRace(u.speciesId);
      if (cid) this.handleEvents(this.conditions.gain(cid, E.refuseCond * (1 + (E.refuseCondPerBeat ?? 0.5) * enc.beat), { floorKey: this.floorKey() }), u, null);
      if (enc.beat > 0) this.fx({ type: 'callout', x: hb.x, y: hy - 96, text: '（……振り切った。脚が、まだ震えてる）', color: '#d9c8e0', size: 16, life: 1.6, rise: 8 });
      this.emit('log', 'encoreRefused', { name: u.name });
      this.showOffPriority = true;   // おかわりを断ったら、次は見せつけ
      if (pendRub) this.later(0.8, () => { if (!this.bound && !this.defeated) this.afterClimaxAct(pendRub); });   // その子ならではの使い道（無ければ、こすり合わせ）
      return true;
    }
    // もう一回：余韻の守りを捨て、戻った MP も差し出して、自分から抱かれにいく
    const p = this.p;
    this.climax.afterglowLeft = 0;
    this.hs.mp = Math.round(this.hs.mp * E.mpKeep);
    if (answer === 'accept') {
      p.stats.encoreCount = (p.stats.encoreCount ?? 0) + 1;
    }
    this.fallSting(answer === 'accept' ? 1 : 0.7);
    this.emit('se', { id: 'girlMock', gain: 0.9, params: { k: 0.7 } });   // 2026-12-07：音の足りなかった場面
    this.fx({ type: 'wash', color: th.main, alpha: 0.4, mode: 'full', life: 1.4, inSec: 0.1 });
    this.fx({ type: 'callout', x: hb.x, y: hy - 120, text: answer === 'accept' ? (enc.beat >= 2 ? '（自分から、抱きついてしまった……♡）' : '（自分から……もう一回……♡）') : '（答えられないまま、また……）', color: '#ff2d86', size: 26, life: 1.8, rise: 10 });
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 10 }, to: this.head(u), shapes: ['heart', 'heart', 'heartLine'], colors: ['#ff2d86', th.main, '#ffd6ec'], count: 26, size: [5, 10], life: 0.8, glow: true });
    this.emit('log', 'encoreAccepted', { name: u.name });
    { const L = answer === 'accept'
      ? ['ふふ、自分からおかわり？♡ ……いいよ、からっぽになるまで、ね', 'さっき出したばっかりなのに……自分で選んだね♡', '負けたくないって顔、どこにいったの？ ……はい、おいで♡']
      : ['ほら、答えないなら……そういうことだよね♡', '黙ってるのは、「もっと」ってことでしょ？♡', '決められないなら、わたしが決めてあげる♡'];
    this.speak(u, L[Math.floor(Math.random() * L.length)]); }
    this.later(0.5, () => {
      if (this.bound || this.defeated || !this.exp.units.includes(u)) return;
      u.bindImmune = false;
      if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1 || this.bindReachOk?.(u) === false) this.pullToward(u, true);   // 2026-12-12：隣でも、高台の上と下なら詰め直す
      const bindId = ENEMIES_BY_ID[u.speciesId]?.bindSkills?.find((id) => SKILL_DEFS[id]);
      if (!bindId) return;
      this.startBound(u, bindId, true, { answer: 'accept', drainMul: E.drainMul });
      // さっきまで一緒だった子たちも、また加わる
      for (const o of enc.units) {
        if (o === u || !this.exp.units.includes(o) || !this.bound) continue;
        o.bindImmune = false;
        if (chebyshev(o.tx, o.ty, hero.tx, hero.ty) > 1 || this.bindReachOk?.(o) === false) this.pullToward(o, true);   // 2026-12-12：隣でも、高台の上と下なら詰め直す
        const id = ENEMIES_BY_ID[o.speciesId]?.bindSkills?.find((x) => SKILL_DEFS[x]);
        if (id && chebyshev(o.tx, o.ty, hero.tx, hero.ty) <= 1) this.addBoundBinder(o, id);
      }
    });
    return true;
  },

  // 誘いを断った（触れずにやり過ごした）：そのターンは、もう誘ってこない。連鎖も途切れる
  refuseInvite(unit) {
    this.showOffRefusedTurn = this.exp.turnCount;
    this.inviteSequence = null;
    this.temptStreak = null;
    if (unit && this.exp.units.includes(unit)) this.speak(unit, ['ふーん……触らないんだ。……つまんないの', 'がまんできたね。……今回は、ね♡', '見るだけで帰るの？ ……目は、まだこっち見てるけど'][Math.floor(Math.random() * 3)]);
    this.emit('log', 'inviteRefused', { name: unit?.name ?? '' });
  },

  // 誘いに乗った：ターンを使わず、すぐに次の見せつけが来る（同じ子か、見えているほかの子）。その間、ほかの子は動かない
  continueInvite(unit) {
    const SO = this.B.showOff;
    this.sweetBreath();   // 触れて誘いに乗った
    if (this.temptCapturePending) return;   // 3回続けて乗った：次の見せつけではなく、そのまま捕まる
    this.inviteSequence = { last: unit };
    this.stage.begin('invite', { hold: true });
    this.later(SO.chainDelaySec, () => {
      if (!this.inviteSequence || this.defeated || this.bound) { this.stage.end('invite'); return; }
      const hero = this.exp.hero;
      const near = (u) => u.kind === 'enemy' && u.hp > 0 && this.exp.units.includes(u) && this.exp.map.isVisible(u.tx, u.ty)
        && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= SO.maxDist && !u.bonding;
      const next = near(unit) ? unit : this.exp.units.find(near);
      if (!next) {
        this.inviteSequence = null;
        this.stage.end('invite');
        return;
      }
      this.showOff(next, { chained: true });
    });
  },

  // チャームポイントを見せつけられる：フラッシュバックの演出。見とれて MP が抜け、その子の蓄積デバフが進む
  showOff(e, { chained = false, counter = false, attr: fixedAttr = null } = {}) {
    const { B, hs } = this;
    const SO = B.showOff;
    const hero = this.exp.hero;
    const attrs = charmAttrsOf(e.speciesId);
    const attr = fixedAttr ?? attrs[Math.floor(Math.random() * attrs.length)] ?? this.attrOf(e.speciesId);
    const label = ATTRS[attr]?.label ?? '';
    const chain = Math.min(SO.chainMax, this.save.currentRun.inviteChain ?? 0);
    e.showOffCooldown = this.exp.turnCount + Math.max(3, (counter ? B.counter.cooldownTurns : SO.cooldownTurns) - SO.chainCooldownPer * chain);
    e.showOffCount = (e.showOffCount ?? 0) + 1;
    this.stage.begin(chained ? 'invite' : 'showOff', { sec: B.showStage.showOffSec });
    if (chained) this.fx({ type: 'callout', x: this.body(hero).x, y: this.head(hero).y - 150, text: '（また、見せつけられて……）', color: '#ff9fd0', size: 16, life: 1.4 });
    this.actedThisTurn = true;
    e.setDir(hero.tx - e.tx, hero.ty - e.ty);
    hero.setDir(Math.sign(e.tx - hero.tx), Math.sign(e.ty - hero.ty));   // 思わず、そちらを向いてしまう
    this.emit('anim', { unit: e, tag: 'skill_sexyPose' });
    const th = this.theme(e);
    const eb = this.body(e);
    const eh = this.head(e);
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const yOf = { mouth: eh.y + 6, bust: eb.y - 16, hand: eb.y + 2, hip: eb.y + 14, foot: eb.y + 36 };
    // フラッシュバック（その子の一枚絵の、その部位）
    const crit = this.requestFlashback('strong', e, attr, `showOff:${attr}:${e.showOffCount}`);
    const cm = crit ? SO_CRIT(B) : 1;
    this.fx({ type: 'ring', x: eb.x, y: yOf[attr] ?? eb.y, r: 44, color: th.main, width: 5, alpha: 0.85, life: 0.6 });
    this.fx({ type: 'swirl', x: eb.x, y: yOf[attr] ?? eb.y, shapes: ['heart', 'heartLine'], colors: [th.main, th.glow, '#ffd6ec'], count: 18, r0: 80, r1: 6, turns: 1.2, life: 0.8, size: [5, 9], glow: true });
    this.fx({ type: 'flow', delay: 0.3, from: { x: eb.x, y: yOf[attr] ?? eb.y }, to: { x: hb.x, y: hy + 4 }, shapes: ['heart', 'heartLine'], colors: [th.main, '#ffd6ec'], count: 14, size: [4, 8], life: 0.7, glow: true });
    if (!counter) {
      this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 90, text: `（${e.name}の${label}から、目が離せない……♡）`, color: th.main, size: 22, life: 1.8, rise: 10 });
      this.emit('se', { id: 'temptPrelude', tx: e.tx, ty: e.ty, gain: 0.8, params: { variant: `${e.speciesId}:showOff` } });
      this.later(0.3, () => this.speak(e, SHOW_OFF_LINES[attr]?.[Math.floor(Math.random() * 3)] ?? 'ほら、見て♡'));
    }
    // 効果
    const mp = Math.min(this.mpRoom(), this.afterglowCut(Math.round(B.battle.mpDrainBase * SO.mpRate * cm * (counter ? B.counter.mpMul : 1) * mpLvMul(e.level, B))));
    hs.mp -= mp;
    if (mp > 0) this.fx({ type: 'damage', delay: 0.5, x: hb.x, y: hy - 30, text: `我慢 -${mp}`, style: 'mp', big: crit });
    if (crit) this.criticalFx(e, 'sexyPose');
    const condId = conditionOfRace(e.speciesId);
    if (condId) this.handleEvents(this.conditions.gain(condId, SO.condGain * cm, { floorKey: this.floorKey() }), e, null);
    this.handleEvents(this.conditions.addStatus('gazeLocked', SO.gazeTurns), e, null);
    if (!counter) this.emit('log', 'showOff', { name: e.name, attr: label });
    // 「触って？」の誘い：その子の一枚絵が浮かび、見せつけた部位が手招きする
    this.emit('showOffInvite', { unit: e, attr, sec: (SO.inviteSec + SO.chainSecPer * chain) });
    // 見とれて、一歩近づいてしまう
    if (Math.random() < SO.pullChance && chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) {
      this.later(0.9, () => {
        const dx = Math.sign(e.tx - hero.tx);
        const dy = Math.sign(e.ty - hero.ty);
        const nx = hero.tx + dx;
        const ny = hero.ty + dy;
        if (this.bound || !this.exp.map.isWalkable(nx, ny) || this.exp.unitAt(nx, ny)) return;
        if (!climbOk(this.exp.map, hero.tx, hero.ty, nx, ny)) return;   // 2026-12-12：段差の上へは、踏み出せない
        hero.moveTo(nx, ny);
        this.exp.refresh();
        this.emit('heroPulled', { toward: e });
        this.fx({ type: 'callout', x: this.body(hero).x, y: this.head(hero).y - 50, text: '（ふらっと、近づいて……）', color: '#ff9fd0', size: 16, life: 1.2 });
      });
    }
    this.emit('persist');
  },

  // 自分から敗北に向かう選択をしたときの、堕ちていく音。堕ち度が高いほど深く長い
  //   2026-12-06：堕ち度の点もたまる（k × balance.fall.selfPts。kind：仲間の反応の種類）
  fallSting(k = 0.5, kind = 'choice') {
    const mood = corruptionState(this.p).mood;
    this.emit('se', { id: 'fallSting', gain: 0.8 + 0.4 * k, params: { k: Math.min(1, k * 0.6 + mood * 0.6) } });
    this.selfLoss(k * (this.B.fall?.selfPts ?? 2), kind);
  },

  /**
   * 自分から負けに向かった（2026-12-06）：堕ち度の点がたまる（境を越えると 1 段）。見ている仲間が、声をあげる。
   *   kind：choice（誘い・おねだりに乗った）・statue（像の投げキッスをよけない）・sandwich（こすり合わせの間に入った）・giveUp など
   */
  selfLoss(pts, kind = 'choice') {
    if (!(pts > 0) || this.defeated) return 0;
    pts *= this.fallBoostMul?.() ?? 1;   // 堕ちるおくすり（2026-12-15。combatEast.js）
    const up = addFallPts(this.p, pts);
    if (up > 0) {
      const lv = fallLevelOf(this.p);
      this.emit('fallUp', { level: lv, name: CORRUPTION.names[lv] });
      const hero = this.exp.hero;
      const hb = this.body(hero);
      if (!this.climaxMark?.(`堕ち度 ${lv}「${CORRUPTION.names[lv]}」`, '#c2006b')) this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: this.head(hero).y - 120, text: `堕ち度 ${lv}「${CORRUPTION.names[lv]}」……自分から、堕ちていく`, color: '#c2006b', size: 20, life: 2.2, rise: 6 });
      this.emit('log', 'girlNote', { text: `堕ち度が ${lv}「${CORRUPTION.names[lv]}」に上がった（自分から負けに向かったぶん。吸われる量・絶頂で減る HP が増える）` });
    }
    this.companionSawSelfLoss?.(kind, pts);
    this.emit('persist');
    return up;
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
    this.speak(e, ['あ、からっぽになっちゃった？ ……じゃあ、このまま最後まで、ね♡', '我慢、もう残ってないね♡ ……つかまえた', 'もう踏んばれないでしょ？ ほら、こっち♡'][Math.floor(Math.random() * 3)]);
    e.pendingSkill = null;
    this.later(0.5, () => {
      if (this.bound || this.defeated || !this.exp.units.includes(e)) return;
      this.startBound(e, bindId, true, { answer: 'timeout', drainMul: 1 });
    });
    return true;
  },
};
