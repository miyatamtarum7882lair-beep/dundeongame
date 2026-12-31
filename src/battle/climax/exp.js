// File: src/battle/climax/exp.js
// 絶頂で吸われる経験値：量・上限・分ける
import { heroStartLevel } from '../heroBonus.js';
import { expNeeded } from '../damage.js';
import { fallLevelOf } from '../../data/corruption.js';
import { loseHeroExp } from '../expDrain.js';
import { hasBlessing } from '../../data/fallBlessings.js';
import { conditionOfRace } from '../economy.js';
import { unitsLevelDrainMul } from '../drainLevel.js';
import { rareOn } from '../rareSkill.js';

export const climaxExpMethods = {
  /** 直接の吸収と、敵が得た分の差し引き、こぼれで同じ下限を使う。 */
  takeHeroExp(amount) {
    const { hs, B } = this;
    const run = this.save.currentRun;
    const canEndure = hs.level > 1 && !run.rareEndureUsed && !this.bound?.giveUp && !this.defeated && rareOn(this.save, 'rareEndure');
    const result = loseHeroExp(hs, amount, {
      needFn: (lv) => expNeeded(lv, B), levelUp: B.battle.levelUp, minLevel: canEndure ? 2 : B.bound.expDrainMinLevel
    });
    if (canEndure && result.atFloor) {
      run.rareEndureUsed = true;
      this.endureFx();
    }
    if (result.lost && hs.level <= 1 && hs.exp <= 0 && !this.defeated) {
      this.exhausted = true;
      this.exhaustedSkill = this.hitPl?.skillId ?? this.limitPl?.skillId;
      this.exhaustedBy = this.debuffFrom ?? this.climaxBinders()[0]?.unit;
    }
    return result;
  },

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
  //   scene（2026-12-31）：見せ場の印（start 絶頂の瞬間・deep 深い絶頂・final 最後のドレイン）。音の大きさと間に使う（ui/drainAudio.js）
  drainHeroExp(rate, { quiet = false, pulseSec = null, focus = false, exact = null, scene = null } = {}) {
    const { B, hs } = this;
    if (this.afterglowShield?.()) return { lost: 0, levelsLost: 0, atFloor: false };   // 余韻の守り（2026-12-04）
    const climaxing = this.climax.isClimax() || Boolean(this.bound?.squeeze);
    const boost = this.expDrainBoost?.({ peek: climaxing }) ?? null;   // 女の子のしくみ（お尻シーフのハメハメ：吸う量・上限が大きい）。エスカレートは拍で進む（絶頂の吸い上げでは数えない）
    if (boost) { rate *= (climaxing ? boost.climaxMul : null) ?? boost.mul ?? 1; focus = true; }   // エスカレートは拍に。絶頂の吸い上げは、ゆるやかに
    rate *= this.conditions.mult('expTaken');   // 弱点看破などで、経験値が吸われやすくなる
    rate *= this.tuning().drainMul;              // 強さの設定：吸われる量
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
    const scale = this.weakDrainMul(drainAttrNow, this.hitPl ?? null) * (rareOn(this.save, 'rareReason') ? B.rareSkills.reasonMul : 1);   // レアスキル「鋼の理性」（我慢の分は、防御力。battle/defense.js）
    let amount = Math.max(1, Math.round(B.battle.expDrainBase * rate * scale));
    // 1 回のパルスで失うのは、レベル drainPulseMaxLevels 段ぶんまで。間隔のあるパルスは、間隔に応じて（尻の重い責めは多く、バキュームキスは少なく）
    const [minLv, maxLvCap] = B.battle.drainPulseLevelsRange ?? [1, Infinity];
    let maxLv = pulseSec ? Math.max(minLv, Math.min(maxLvCap, Math.round(B.battle.drainPulseMaxLevels * pulseSec / B.battle.drainPulseRefSec))) : B.battle.drainPulseMaxLevels;
    // 絶頂の最中は、たくさん吸われる（上限を大きく。拘束の絶頂も、技で果てるシーンも）。経験値ドレインが主体の技も、上限が高い
    if (asClimax) maxLv = Math.min(B.battle.drainPulseClimaxMax ?? 60, Math.round(maxLv * (B.battle.drainPulseClimaxMul ?? 1)));
    else if (focus) maxLv = Math.round(maxLv * (B.battle.drainPulseFocusMul ?? 1));
    maxLv = Math.round(maxLv * (1 + (B.fall.capPerLevel ?? 0) * fall));   // 堕ち度：深いほど、一度に吸われる上限も大きい
    maxLv = Math.max(1, Math.round(maxLv * this.drainCapStartMul()));        // 冒険を始めたレベルに比例（低く始めたら、一度に吸われる段も少ない）
    // 蜜室の中（2026-12-31。battle/combatDomainSense.js）：だれに吸われても、同じ倍率。一度に吸われる上限も、同じだけ大きく（上限で、効き目が消えないように）
    const room = exact == null ? this.domainExpMul() : 1;
    if (room !== 1) { amount = Math.max(1, Math.round(amount * room)); maxLv = Math.max(1, Math.round(maxLv * room)); }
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
    const res = this.takeHeroExp(amount);
    res.units = res.lost / scale;   // 敵が育つ量（釣り合いの単位）
    this.expRoom = room;   // 女の子の頭の上の数に「×2」を付ける（gainDrainExperience）
    if (room > 1 && res.lost > 0) this.domainTook(res.lost, room);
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
      this.emit('heroExpDrained', { amount: res.lost, levelsLost: res.levelsLost, level: hs.level, soft: this.drainSoft ?? null, quiet, attr, sound, room, scene, climax: climaxing });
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
    const res = this.drainHeroExp(rate, { scene: this.climaxKind?.deep ? 'deep' : 'start' });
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
    this.emit('se', { id: 'levelDown', delay: 0.55, mute: true });   // 光だけ（音は ui/drainAudio.js の 3 つの役。2026-12-31）
    this.emit('log', 'climaxStartDrain', { amount: res.lost });
  }
};
