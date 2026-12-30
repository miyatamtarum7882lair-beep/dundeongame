// File: src/battle/enemy/stageHits.js
// 敵の技の段取り：始まり・一撃ごと・終わり、効き目、避ける・止める
import { LAYERED_KISS, kissKindOf } from '../../data/kissSounds.js';
import { attackTag, bindTag } from '../combatShared.js';
import { speechFor, midLineFor } from '../../data/enemyDialogue.js';
import { SKILL_STAGES } from '../../data/skillStages.js';
import { onomaForStrike } from '../../data/onomatopoeia.js';
import { rollRate, expNeeded as expNeededAt } from '../damage.js';
import { softWebMul, enemyLevelMpMul as mpLvMul, enemyLevelDrainMul as lvMul } from '../drainLevel.js';
import { isSpillSkill } from '../../data/spillSkills.js';
import { clamp } from '../../core/util.js';
import { ENEMIES_BY_ID } from '../../data/enemies.js';
import { recordEvoProgress } from '../skillEvolution.js';
import { onLand } from '../enemyTraits.js';
import { chebyshev } from '../../dungeon/gridMath.js';
import { SKILL_DEFS } from '../../data/skills.js';
import { hitSoundOf } from '../../data/skillSounds.js';
import { RESIST_COLORS } from '../../data/enemyThemes.js';
import { expFocusOf } from '../climax/common.js';

export const enemyStageHitMethods = {
  onStageStart(perf) {
    if (perf.payload.prelude) {
      this.startChoicePrelude(perf.payload);
      return;
    }
    if (perf.payload.indirect) { this.indirectStart(perf); return; }   // 直接は攻めない技（2026-12-29。combatIndirect.js）
    const { e, skillId, def, attr, ctx, skillName, windupOnly } = perf.payload;
    const { stage } = perf;
    if (!windupOnly && perf.payload.flags?.rangedAccept) this.rangedAcceptIntro(e, perf.payload.flags.timeout);
    // キス攻撃：録音したキス・バキュームの音（終わりでフェード）
    const kissKind = windupOnly || perf.payload.blocked || LAYERED_KISS[skillId] ? null : kissKindOf(skillId);   // 重ねたキスの音を使う技は、録音のキスを鳴らさない（当たるたびに kissLayer）
    if (kissKind) this.emit('kissSound', { phase: 'start', perf, kind: kissKind, unit: e });
    if (!windupOnly) {
      const hero = this.exp.hero;
      const motion = def.category === 'attack'
        ? attackTag(hero.tx - e.tx, hero.ty - e.ty)
        : def.category === 'bind'
          ? bindTag(hero.tx - e.tx, hero.ty - e.ty)
          : def.motion ?? 'skill_sexyPose';
      this.emit('anim', { unit: e, tag: motion, alt: def.category === 'special' ? def.motionAlt : undefined });
      if (def.category !== 'bind' && !perf.payload.flags?.rangedAccept) this.lungeFor(e, def.category === 'attack' ? 'attack' : 'special', perf.hitTimes);   // 当たる瞬間に、体ごと前へ（2026-12-29）
      if (skillId === ctx?.rememberedSkillId) this.emit('log', 'rememberUse', { name: e.name, skill: skillName });
    }
    const chg = windupOnly ? null : ctx?.charge;   // 溜め（2026-11-30）：溜めの演出のあとに、いつもの光
    if (chg) this.escChargeFx?.(e, chg);
    const flashSec = stage.flashSec - (chg?.sec ?? 0);
    if (flashSec > 0) {
      const fire = () => {
        const b = this.body(e);
        this.emit('skillFlash', { x: b.x, y: b.y, attr, color: this.theme(e).main, sec: flashSec });
        if (this.save.settings.flashback !== 'off') this.emit('se', { id: 'skillFlash', tx: e.tx, ty: e.ty });
      };
      if (chg) this.later(chg.sec, fire);
      else fire();
    }
    if (windupOnly) return;
    // チャームポイントで直接：押し付ける拍を、台本の当たり（＋beatLag）に合わせる。音は台本が拍ごとに鳴らす
    this.skillKindFx?.(e, skillId);   // 技の種類の札（2026-12-01。combatSkillKind.js）
    if (!perf.payload.noCharm && !perf.payload.blocked) this.charmPartFx?.(e, attr, { big: def.category === 'special' });   // 技に使う部位が、マップの上でふわっと光る（2026-12-01）
    const strike = perf.payload.strike;
    // 2026-12-15：遠隔耳舐め魔法をかけている子（詠唱中・なめている最中）の技では、チャームポイントの絵を出さない。
    //   なめながら数ターンごとに技を使うので、絵が出しっぱなしになっていた。耳舐めは、耳への線・ハート・キスマークで見せる（battle/girls/stage4/earLick.js）
    const earLicking = ['bmLick', 'bmLick2'].some((k) => this[k]?.owner === e.id);
    if (strike?.own) {
      // 技そのものの演出（2026-12-17。battle/combatSkillOwn.js）：注射・分身・札 など。その技のしくみも、ここで（終わってからではなく、演出の山で）起こす
      this.ownSkillCast?.(e, perf.payload, strike, stage.flashSec + stage.hits.startSec);
    } else if (strike && !earLicking) {
      this.charmStrike(e, attr, { beats: stage.hits.count, gapSec: strike.gapSec, size: strike.size, firstBeat: stage.flashSec + stage.hits.startSec + this.B.charmStrike.beatLag, sound: false,
        times: strike.at.map((t) => t - strike.at[0]), bloom: strike.bloom, charge: strike.charge, power: strike.power ?? 1, press: strike.sink ?? 0, slam: strike.style === 'slam' ? strike.raise : 0, motion: strike.motion ?? 'pop' });
      this.girlHook?.('strikeStart', e, perf);   // その子のしくみ（時間稼ぎ・「このままでいいの？」）
    }
    // 強いドレインの前：その子の一枚絵と、台詞（2026-12-05。combatDrainScene.js）。帯は技と同じ key なので、技の帯はこれをのばすだけ
    const dScene = !perf.payload.blocked ? this.drainSceneFor?.(e, skillId) : null;
    if (dScene) this.drainScene(e, dScene, { key: skillId });
    // 技の最中の台詞：画面の下の字幕で（2026-12-05。前は、特別な技だけ頭上の吹き出し）
    if (!ctx?.choiceResolved && !perf.payload.blocked) {
      const known = (this.p.codex?.entries?.[e.speciesId]?.defeats ?? 0) > 0 || (this.save.currentRun?.temptMemory?.[e.speciesId]?.accept ?? 0) > 0;
      const line = speechFor(e.speciesId, attr, skillId, { known });
      perf.payload.saidLine = line;
      this.skillSay(e, line, stage.flashSec + stage.durationSec * (stage.hits.count >= 3 ? 0.5 : 1) + 0.6);
    }
    const fin = perf.payload.lureStyle;
    if (this.shouldBanner(def, SKILL_STAGES[skillId]) || fin) {
      // 必殺技：その子の一枚絵のカットイン（最上位技と同じ大きな表示）
      this.emit('skillName', {
        key: skillId,
        title: chg?.hissatsu ? `必殺「${chg.name}」` : fin ? `必殺技「${skillName}」` : skillName,
        sub: chg?.hissatsu ? `${e.name}　${skillName}` : fin ? `${e.name}　${fin.label}・${stage.hits.count}連撃` : e.name,
        attr,
        color: this.theme(e).main,
        holdSec: Math.max(this.B.stage.banner.holdMinSec, stage.flashSec + stage.durationSec + 0.2),
        ...(def.ultimate || fin || chg?.hissatsu ? { ultimate: true, raceId: e.speciesId } : {}),
        ...((fin || chg?.hissatsu) && !def.ultimate ? { tag: '♥ 必 殺 技 ♥' } : {})
      });
    }
    // 技に重ねる音（battle/skillVoice.js）。いちばん甘い所が、当たる瞬間に重なるように。たくさん当たる技は、最後の当たりに（長すぎる技は、はじめの当たりに）
    const H = stage.hits;
    const lag = strike ? this.B.charmStrike.beatLag : 0;
    const span = H.count > 1 ? Math.max(0, (H.endSec ?? H.startSec) - H.startSec) : 0;
    this.voiceCast?.(e, skillId, { at: stage.flashSec + H.startSec + lag + (span <= 1.6 ? span : 0), cut: Boolean(perf.payload.blocked) });
    this.runCues(perf, 'start', 0);
  },

  /**
   * 拍ごとのオノマトペ（2026-12-16。data/onomatopoeia.js・ui/onoma.js）：技の型（ちゅっ・むにゅっ・ぐりぐり……）の言葉を、主人公のまわりに桃色で。
   *   拍の多い技は、ひとつおきに（言葉で画面が埋まらないように）。最後の拍は大きめ
   */
  onomaBeat(e, pl, index, count, landed = true) {
    if (!landed || pl.prelude) return;
    if (count > 5 && index % 2 === 1 && index !== count - 1) return;
    const hero = this.exp?.hero;
    if (!hero) return;
    const motion = pl.strike?.motion ?? this.strikeFx?.(pl.skillId, e)?.motion ?? null;
    const last = index === count - 1;
    const side = (index % 2 ? 1 : -1) * (hero.tx <= e.tx ? -1 : 1);
    const hb = this.body(hero);
    this.fx({
      type: 'onoma', text: onomaForStrike(motion, pl.attr), x: hb.x + side * (40 + Math.random() * 18), y: this.head(hero).y - 8 - Math.random() * 22,
      size: last && count > 1 ? 27 : pl.def?.ultimate ? 26 : 21, delay: pl.strike ? this.B.charmStrike.beatLag : 0.08, life: last ? 1.1 : 0.9
    });
  },

  /** 拍ごと：このあいだに付いたデバフも、ドレインパルスの数字と同じく、その子のチャームポイントの絵の上に出す（2026-11-28） */
  onStageHit(perf, index) {
    if (perf.payload?.indirect) { this.indirectPeak(perf); return; }
    const prev = this.debuffFrom;
    this.debuffFrom = perf.payload?.noCharm ? prev : perf.payload?.e ?? prev;   // 結界の技：デバフは、チャームポイントの絵の上に出さない
    const prevB = this.limitBypass;
    const prevPl = this.limitPl;
    if (this.limitBypassFor?.(perf.payload?.e)) this.limitBypass = true;   // イベント・おねだり：限界の決まりを外す
    this.limitPl = perf.payload;
    try { this.stageHitBody(perf, index); } finally { this.debuffFrom = prev; this.limitBypass = prevB; this.limitPl = prevPl; }
  },

  //   1 拍ぶん：減る量を決める（hitLosses）→ 濃くなる → 経験値を吸う（hitDrainExp）→ 引く → 数字・音・その子のしくみ
  stageHitBody(perf, index) {
    const pl = perf.payload;
    if (pl.windupOnly || pl.prelude) return;
    // 長い技：まん中の拍で、もうひとこと（字幕。その技の台詞がほかにもあれば）
    if (pl.saidLine && !pl.saidMid && perf.stage.hits.count >= 3 && index === Math.floor(perf.stage.hits.count / 2)) {
      pl.saidMid = true;
      const more = midLineFor(pl.e.speciesId, pl.skillId, pl.saidLine);
      if (more) this.skillSay(pl.e, more, perf.stage.durationSec * 0.5 + 0.6);
    }
    const { B, hs } = this;
    const { e, skillId, def, nums, attr, skillName } = pl;
    const { stage } = perf;
    const count = stage.hits.count;
    const per = stage.perHit;
    // 押し返した・中断した・まだ無害な技のときは、演出だけ流して被害は無い
    if (pl.blocked || pl.flags?.gentle) {
      this.runCues(perf, 'hit', index);
      return;
    }
    const guard = this.guarding ? B.battle.guardMul : 1;
    // 我慢：身構え・加護・状態異常は、ぜんぶ防御力に入っている（hitLosses の defMul）。経験値：加護と状態異常は、いままでどおりの倍率（防御力は効かない）
    const mpScale = this.climax.drainScale() * (pl.choiceDrainMul ?? 1);
    const scale = mpScale * this.buffs.mult('drainTaken') * this.conditions.mult('drainTaken');
    const { hpLoss, mpLoss: mpPlan, mpWanted, spillSk } = this.hitLosses(pl, per, guard, mpScale);
    // 経験値の濃さ：MP が少ないときに受けると、濃くなる（キス・ぱふぱふ・投げキッス・遠くからの技ほど）
    const finisher = pl.ctx?.lure === 'finisher' || !!def?.ultimate || !!def?.advancedFrom;   // 必殺技：多めに濃くする
    const dg = this.densityOnHit(skillId, def, count, hs.mp, e, { finisher, edge: Boolean(pl.edge) }) + this.densityBurstOnHit(def?.densityBurst ? def : { densityBurst: this.girlHook?.('densityBurst', e, skillId) }, count);   // 女の子のイベントの責め：一気に濃くなる
    if (dg > 0) pl.densityGain = (pl.densityGain ?? 0) + dg;
    const { expLost, expUnits } = this.hitDrainExp(pl, per, guard, scale, spillSk);
    const mpLoss = Math.min(mpPlan, this.mpRoom());   // 2026-12-31：経験値を吸われてレベルが下がると、最大の我慢も下がる。決めておいた量をそのまま引くと、マイナスになった
    hs.hp -= hpLoss;
    hs.mp -= mpLoss;
    pl.total.hp += hpLoss;
    pl.total.mp += mpLoss;
    pl.total.exp += expLost;

    const absorbed = expUnits;   // 敵が育つのは、吸った経験値の分だけ（我慢は渡らない。2026-11-27）
    if (absorbed > 0) this.gainDrainExperience(e, absorbed);
    if (absorbed + mpLoss > 0) this.emit('drainPulse', { strength: 0.5 });
    else if (mpWanted > 0) this.emit('drainPulse', { strength: 0.22 });   // 2026-12-01：限界・焦らしで止められても、当たったことは伝わる（弱いパルス）

    this.hitNumbers(pl, stage, { hpLoss, mpLoss, expLost });
    this.runCues(perf, 'hit', index, { hpLoss, mpLoss, expLost });
    this.onomaBeat(e, pl, index, count, expLost > 0 || mpLoss > 0);   // 拍ごとのオノマトペ（2026-12-16）
    if (LAYERED_KISS[skillId]) this.emit('se', { id: 'kissLayer', tx: e.tx, ty: e.ty, delay: pl.strike ? B.charmStrike.beatLag : 0.08, params: { double: LAYERED_KISS[skillId] === 'double' } });   // 重ねたキスの音
    this.girlHook?.('skillBeat', e, pl, index, count);   // 女の子ごとのしくみ：拍ごと（攻撃の音が鳴る瞬間。あしうら小悪魔の踏みこぼし）
    if (index === 0) pl.spillSerial0 = this.spillSerial ?? 0;   // こぼれ技：この技でこぼれたかを、あとで見る
    if (count > 1) this.spillMultiHit?.(e, skillId, index, count);
    if (count > 1) this.multiHitDebuff?.(e, pl, index, count);   // 多段の技：当たりの途中でも、一時状態（2026-12-01。combatSkillKind.js）   // 多段のこぼれ技：当たるたびに、こぼれる（2026-11-29。combatSpill.js）
    if (index === count - 1) this.spillByStrike?.(e, skillId);   // 脚・お尻で押しつぶす子：最後の拍で、経験値をまき散らす（combatSpill.js）
    this.hitLeakFx(pl, index, count, expLost);
    if (pl.strike) this.girlHook?.('strikeBeat', e, index, count, perf);
    if (pl.lureStyle) this.finisherHitFx(pl, index, count);   // 必殺技：一撃ごとの演出
    if (index === count - 1 && pl.densityGain > 0) this.densityPopup(pl.densityGain, this.densifyMulOf(skillId, def));
    if (index === count - 1 && pl.edge && !this.bound) this.edgeHeldFx(pl);
    this.witness((nums.allyCharm ?? (def.category === 'attack' ? B.ally.charmOnHit : B.ally.charmOnDrain)) / count);

    if (mpLoss > 0 && this.mpSpent() && !pl.mpEmptyLogged) {
      pl.mpEmptyLogged = true;
      this.emit('log', 'mpEmpty', {});
    }
    if (index === count - 1 && (pl.total.hp > 0 || pl.total.mp > 0)) {
      const advDef = !def.evolve && ENEMIES_BY_ID[e.speciesId]?.advancedSkill === skillId ? { ...def, evolve: { type: 'repeated_use', need: B.ultimate.advancedEvolveUses } } : def;
      this.handleEvents(recordEvoProgress(this.p, e.speciesId, skillId, advDef, 'repeated_use'), e, skillId);
    }
    if (hs.hp <= 0) {
      this.emit('anim', { unit: this.exp.hero, tag: 'down', delay: 0.2 });
      if (!this.defeated) {
        this.defeated = { raceId: e.speciesId, skillId, attr, name: e.name };
        this.emit('log', 'heroDefeated', { name: e.name, skill: skillName });
      }
      this.director.cancel();
      return;
    }
    if (hpLoss > 0) this.emit('anim', { unit: this.exp.hero, tag: 'hit', delay: 0.12 });
    this.emit('persist');
  },

  /** 1 拍で減る、HP と我慢（焦らし・こぼれ技・限界の上限まで）。mpWanted：止められる前に、吸おうとした量 */
  hitLosses(pl, per, guard, mpScale) {
    const { B, hs } = this;
    const { e, skillId, def, nums } = pl;
    let hpLoss = 0;
    if (nums.hpRate && per.hp > 0) {
      const [lo, hi] = def.category === 'attack' ? [B.damage.minRate, B.damage.maxRate] : [0, 1];
      const rate = rollRate(nums.hpRate, lo, hi, 0, B);   // 主人公のレベルとの差は見ない
      // 絶頂中の打撃で HP が尽きたら、敗北
      hpLoss = Math.max(0, Math.min(hs.hp, Math.max(1, Math.round(hs.maxHp * rate * per.hp * (this.climax.isClimax() ? guard : 1) * (pl.powerMul ?? 1) * (B.battle.climaxHpMul ?? 1)))));
    }
    let mpLoss = 0;
    if (nums.mpRate && per.mp > 0) {
      const webSoft = pl.webMul > 1 ? softWebMul(pl.webMul, B) / pl.webMul : 1;   // 2026-12-03：ウェブの伸びを、我慢の分だけなだらかに
      mpLoss = Math.round(B.battle.mpDrainBase * nums.mpRate * pl.mpMul * webSoft * per.mp * mpScale * mpLvMul(e.level, B) * this.weakDrainMul(pl.attr, pl) * this.defMul({ e, skillId }));   // 防御力（2026-12-29。combatDefense.js）・永続デバフ「◯◯に弱い」
    }
    // HP は絶頂のときにしか減らない。それ以外の打撃は、体の力（MP）が抜けていく分に変わる
    if (hpLoss > 0 && !this.climax.isClimax()) {
      mpLoss += Math.round(B.battle.mpDrainBase * (hpLoss / hs.maxHp) * B.battle.hpToMpRate * mpLvMul(e.level, B) * this.defMul({ e, skillId }));
      hpLoss = 0;
    }
    const mpWanted = mpLoss;   // 2026-12-01：焦らし・限界で止められる前に吸おうとした量（止められても、弱いパルス）
    if (pl.edge && !this.bound) {
      const room = this.edgeMpRoom();
      if (mpLoss >= room) pl.edgeStopped = true;   // ぎりぎりで止められた（寸止め）
      mpLoss = Math.min(mpLoss, room);   // 焦らし：果てさせない（最大 MP の 1 割を残す）
    }
    else if (mpLoss > 0) pl.mpTried = true;   // 吸おうとした（MP が 1 で止まっていても、尽きたところへの一撃）
    // こぼれ技（2026-11-29）：我慢は、1 回の技で最大値の mpCap まで（拘束のあいだは、ふつう）
    const spillSk = (this.spillSkillOf?.(e, skillId) ?? isSpillSkill(skillId)) && !this.bound;   // ウェブの外周でこぼれ技になった技も（combatSpill.js）
    if (spillSk) {
      const cap = Math.round(hs.maxMp * (B.girls.soleImp.spill.spillSkill?.mpCap ?? 0.03)) - (pl.spillMp ?? 0);
      mpLoss = Math.max(0, Math.min(mpLoss, cap));
      pl.spillMp = (pl.spillMp ?? 0) + mpLoss;
    }
    mpLoss = this.limitSkillLoss?.(pl, mpLoss) ?? mpLoss;   // 限界（2026-12-01）：技 1 回で、絶頂ゲージは最大の skillCap まで
    mpLoss = Math.min(this.mpRoom(), mpLoss);   // 余韻の倍率は drainScale で入っている   // 拘束されていなければ、MP は 1 で止まる
    return { hpLoss, mpLoss, mpWanted, spillSk };
  },

  /** 1 拍で吸われる、経験値 */
  hitDrainExp(pl, per, guard, scale, spillSk) {
    const { B, hs } = this;
    const { e, nums } = pl;
    let expLost = 0;
    let expUnits = 0;
    if (nums.expRate && per.exp > 0 && !spillSk) {   // こぼれ技は、経験値を直接吸わない（床にこぼれる）
      this.drainAttr = pl.attr;   // 吸っている部位（音を変える・部位の弱さ）
      this.hitPl = pl;            // 誘いを受けた・必殺技か（場面の弱さ）
      pl.lvBeforeHit = hs.level;  // レベルを吸われる演出（2026-12-12。combatLevelSuck.js）
      const r = this.drainHeroExp(nums.expRate * pl.mpMul * per.exp * guard * scale * lvMul(e.level, B), { focus: expFocusOf(nums) });
      this.drainAttr = null;
      this.hitPl = null;
      expLost = r.lost;
      expUnits = r.units;
    }
    return { expLost, expUnits };
  },

  /** 当たった拍の、数字 */
  hitNumbers(pl, stage, { hpLoss, mpLoss, expLost }) {
    const { B, hs } = this;
    const { e } = pl;
    const hb = this.body(this.exp.hero);
    const headY = this.head(this.exp.hero).y;
    if (hpLoss > 0) {
      this.fx({ type: 'damage', delay: 0.14, x: hb.x, y: headY, text: String(hpLoss), style: 'hero', big: true });
      this.fx({ type: 'shake', delay: 0.12, power: clamp((hpLoss / hs.maxHp) * 6, 0.5, 1.4) });
    }
    if (stage.hitNumbers) {
      const popDelay = pl.strike ? B.charmStrike.beatLag : 0.26;   // チャームポイントで直接：押し付けた瞬間に
      const slow = pl.strike?.style === 'press' || pl.strike?.style === 'slam' || ['sway', 'hypno', 'whisper'].includes(pl.strike?.motion);   // ゆっくり押し当てる・振り下ろす子：数字も、じわっと長く
      const slam = pl.strike?.style === 'slam';   // 振り下ろす子：落ちた瞬間に、大きな数字
      if (mpLoss > 0) this.fx({ type: 'damage', delay: popDelay, x: hb.x, y: headY - 26, text: `我慢 -${mpLoss}`, style: 'mp', drain: pl.noCharm ? null : e.id, slow, ...(slam ? { big: true } : {}) });   // drain：吸った子（チャームポイントの絵が出ていれば、その上に）
      if (expLost > 0) {
        const bigPop = Boolean(this.expDrainBoost?.({ peek: true }));   // 吸う量が大きいしくみ（お尻シーフのハメハメ）：大きな文字
        this.fx({
          type: 'damage', delay: popDelay, x: hb.x, y: headY - (mpLoss > 0 ? 44 : 26),
          text: `EXP -${expLost}`, style: 'exp', drain: pl.noCharm ? null : e.id, slow, ...(bigPop || slam ? { big: true } : {})
        });
      }
    }
  },

  /** 経験値が漏れ出る音と、レベルを吸われる演出。拍が細かい技は、1 拍おき（くちゅくちゅ、ぴゅっぴゅ。多く漏れるほど、太く多く） */
  hitLeakFx(pl, index, count, expLost) {
    if (!(expLost > 0 && (count <= 6 || index % 2 === 0 || index === count - 1))) return;
    const { B, hs } = this;
    this.levelSuckFx?.(pl.e, pl.lvBeforeHit ?? hs.level, expLost, { attr: pl.attr });   // レベルを直接吸われる（2026-12-12）
    const need = Math.max(1, expNeededAt(hs.level, B));
    const k = Math.min(1, 0.25 + 0.75 * Math.sqrt(expLost / need));
    this.emit('se', { id: 'expLeak', delay: (pl.strike ? B.charmStrike.beatLag : 0.2) + 0.05, gain: 0.6 + 0.4 * k, params: { k } });
  },

  /** 焦らし：最後の一撃で、果てさせずに止められたことを見せる */
  edgeHeldFx(pl) {
    const { e, skillId, skillName } = pl;
    const hb = this.body(this.exp.hero);
    const headY = this.head(this.exp.hero).y;
    const th = this.theme(e);
    this.fx({ type: 'callout', se: ['edgeAgain', 0.7], delay: 0.35, x: hb.x, y: headY - 118, text: pl.edgeStopped ? '焦らし♡ ……寸止め（いかせてあげない）' : '焦らし♡ ……まだ、いかせない', color: th.main, size: 22, wobble: 0.08, life: 1.8 });
    this.fx({ type: 'swirl', delay: 0.3, x: hb.x, y: hb.y - 30, shapes: ['heart', 'heartLine'], colors: [th.main, '#ffb347', '#ffffff'], count: 16, r0: 110, r1: 14, turns: 1.1, life: 0.9, size: [5, 9], glow: true });
    this.emit('log', 'edgeSkillHeld', { name: e.name, skill: skillName ?? this.skillLabel(skillId, e), density: Math.round(pl.densityGain ?? 0) });
  },

  // 2026-12-01：主人公が自分から受けたもの（イベント・おねだり）の技は、限界の決まりを外す（combatLimit.limitBypassFor）
  onStageEnd(perf, cancelled) {
    if (perf.payload?.indirect) { this.indirectEnd(perf, cancelled); return; }
    const prev = this.limitBypass;
    const prevPl = this.limitPl;
    if (this.limitBypassFor?.(perf.payload?.e)) this.limitBypass = true;
    this.limitPl = perf.payload;   // 限界：技 1 回で削れる量（combatLimit.limitSkillFloor）
    try { return this.onStageEndBody(perf, cancelled); } finally { this.limitBypass = prev; this.limitPl = prevPl; }
  },

  onStageEndBody(perf, cancelled) {
    const pl = perf.payload;
    if (pl.prelude) {
      if (!cancelled) this.endChoicePrelude(pl);
      return;
    }
    if (pl.windupOnly) return;
    if (pl.strike) this.girlHook?.('strikeEnd', pl.e, perf, cancelled);
    if (pl.def?.ultimate && !cancelled) this.later(0.3, () => this.ultimateAftermath(pl.e));
    this.emit('kissSound', { phase: 'end', perf });
    const { e, skillName, total } = pl;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const headY = this.head(hero).y;
    if (total.hp > 0) this.emit('log', 'heroDamaged', { name: e.name, skill: skillName, amount: total.hp });
    if (total.mp > 0) this.emit('log', 'heroDrained', { name: e.name, skill: skillName, amount: total.mp });
    if (total.exp > 0) this.emit('log', 'heroExpDrained', { name: e.name, skill: skillName, amount: total.exp });
    if (!cancelled && !pl.blocked && (total.mp > 0 || total.exp > 0)) { this.sukiHit?.(e); this.forgetHit?.(e); }   // すきの連呼・目的を忘れさせる（2026-12-05。combatTease.js）
    if (!cancelled && !pl.blocked && (total.mp > 0 || total.exp > 0)) this.tetherTry?.(e);   // 紐付け（2026-12-05。combatTether.js）

    if (perf.stage.hits.count > 1 && !perf.stage.hitNumbers) {
      if (total.mp > 0) this.fx({ type: 'damage', x: hb.x, y: headY - 26, text: `我慢 -${total.mp}`, style: 'mp', big: true, drain: pl.noCharm ? null : e.id });
      if (total.exp > 0) {
        this.fx({
          type: 'damage', x: hb.x, y: headY - (total.mp > 0 ? 62 : 26),
          text: `EXP -${total.exp}`, style: 'exp', big: expFocusOf(pl.nums), drain: pl.noCharm ? null : e.id
        });
      }
    }
    if (total.exp > 0) {
      this.handleEvents(recordEvoProgress(this.p, e.speciesId, pl.skillId, pl.def, 'exp_absorbed', total.exp), e, pl.skillId);
    }
    if (pl.def?.countdown && total.mp > 0 && this.mpSpent()) {
      this.handleEvents(recordEvoProgress(this.p, e.speciesId, pl.skillId, pl.def, 'mp_zero', 1), e, pl.skillId);
    }
    if (!cancelled) {
      this.runCues(perf, 'end', perf.stage.hits.count - 1, {
        hpLoss: total.hp, mpLoss: total.mp, expLost: total.exp
      });
      if (!pl.blocked) this.voiceSink?.(total.mp);   // 我慢が、まとまって減った：息をのんで、もれる（2026-12-28）
      this.debuffFrom = pl.noCharm ? null : pl.e;   // このあいだに付いたデバフは、その子のチャームポイントの絵の上に出す
      if (!pl.blocked && !this.defeated) this.applySkillEffects(pl);
      if (!pl.blocked && !this.defeated && pl.strike?.status) this.pressStatus(pl);   // ゆっくり押し当てられた：一時状態
      if (pl.flags?.rangedAccept && !this.defeated) this.rangedAcceptFollow(e, pl.flags.timeout);
      if (!pl.blocked && !pl.flags?.gentle && !this.defeated) this.eco.steal(e, pl.skillId);
      // （2026-11-27：盗品の闇取引は削除。装備は盗まれない）   // 盗品の闇取引：装備も盗まれる
      if (!pl.blocked && !pl.flags?.gentle && !this.defeated) onLand(this, pl);
      if (!pl.blocked && !this.defeated && !(pl.flags?.resisted && pl.def?.resist === 'guard')) this.defBreakBySkill(e, pl.skillId);   // 守りくずし（2026-12-29。combatDefense.js）
      if (!pl.blocked && !this.defeated) this.webOnHit(e, pl);   // スキルウェブ：当たると一時状態（onHit）
      if (!pl.blocked && !this.defeated && !pl.castHit) this.girlHook('skillHit', e, pl);   // 女の子ごとのしくみ（技そのものの演出の技は、演出の山で、もう起こした：castHit）
      if (!pl.blocked && !this.defeated && pl.def?.fx === 'breath') this.emit('breathPuff', { by: e });   // 甘い吐息が、顔へ（2026-12-15。ui/sensualFx.js）
      if (!pl.blocked && !this.defeated) this.refSkillHit?.(e, pl);   // おあずけの鍵・スイッチ・部位ごとに吸うもの（2026-12-12。combatRefTricks.js）
      else if (pl.blocked && !this.defeated) this.girlHook('skillMiss', e, pl);   // よけられても起きること（狐の分身 など。2026-12-02）
      if (!pl.blocked && !this.defeated) this.drainSlimeFeed?.('hit');   // ドレインスライムが育つ（2026-12-01）
      if (!pl.blocked && !this.defeated) this.webCoreSkillHit?.(e, pl);   // スキルウェブの魔性の力（2026-12-01。combatWebCore.js）
      if (!pl.blocked && !this.defeated) this.dirSkillFx?.(e, pl);
      if (!pl.blocked && !this.defeated) this.bodyPressOnHit?.(e, pl);
      if (!pl.blocked && !this.defeated) this.bodyUnderOnHit?.(e, pl);   // 下敷き（2026-12-01）
      if (!pl.blocked && !this.defeated) this.gearOnSkill?.(e, pl.skillId);
      if (!pl.blocked && !this.defeated) this.domainOnHit?.(e, pl);   // 領域の中で当たった（2026-12-01。combatDomain.js）   // 付けられ物（2026-12-01。combatGear.js）   // 圧（2026-12-01。combatBigBody.js）   // 攻撃の向き：部位 × 向きの効果・得意な向き（combatDirection.js）
      if (!pl.blocked && !this.defeated) this.spillSkillDone?.(e, pl);   // こぼれ技：必ずこぼれる・連鎖（combatSpill.js）
      if (!pl.blocked && !this.defeated) this.escalateAfterSkill?.(pl);
      if (!pl.blocked && !this.defeated) this.spiteAfterSkill?.(pl);
      if (!pl.blocked && !this.defeated) this.limitAfterSkill?.(pl);   // 限界：どんな技でも、濃くなり、こぼれる（combatLimit.js）   // 最後のひとつを取る・空っぽなら弱さを刻む（combatSpite.js）   // 子ごとのテコ入れ：作り替えた技・段 2〜4 の効果（combatEscalation.js）
      if (!pl.blocked && (pl.attr ?? pl.def?.attr) === 'mouth' && chebyshev(e.tx, e.ty, this.exp.hero.tx, this.exp.hero.ty) <= 1) this.fx({ type: 'breathFog', k: 0.55 });   // 吐息の曇り（2026-11-30）：近くで口の技
      if (!pl.blocked && !this.defeated) this.earLockTry(e, pl, { force: pl.skillId === 'kbLatch' });   // 耳拘束：真横から口の技（吸いつく投げキッスは、遠くからでも）
      if (!pl.blocked && !this.defeated) this.girlOtherHit(e, pl);   // ほかの子のしくみ（甘やかしお姉さんの慰め など）
      this.debuffFrom = null;
    }
    // D：焦らされたまま逃げて凝縮しているところに、技が当たった → 暴発
    if (pl.def?.category !== 'bind' && !pl.blocked && !this.defeated && (total.mp > 0 || total.exp > 0 || total.hp > 0 || pl.def?.category === 'attack') && this.tryBurst(e, pl.skillId)) {
      this.emit('persist');
      return;
    }
    // とどめ：必殺技で MP が残りわずか（finish.below を切った）なら、焦らさずに残りも吸い切って、その子のシーンへ
    if (!cancelled && !pl.blocked && !this.defeated && this.limitUltFinish?.(e, pl)) { this.emit('persist'); return; }   // 限界：最上位技は、とどめになる（2026-12-22。combatLimit.js）
    if (!cancelled && !pl.blocked && !this.defeated && total.mp > 0) this.trySkillFinish(e, pl);
    // 拘束技以外で MP が尽きた。とどめが見とれる軽い技なら C（見とれて果てる）、必殺技・奥義なら B（その子のシーン）。普通の攻撃なら、捕まって拘束 → 絶頂へ
    if (pl.def?.category !== 'bind' && (total.mp > 0 || pl.mpTried) && this.mpSpent()) {
      const solo = this.soloFinisherSkill(pl.def) && this.startSoloScene([e], { skillId: pl.skillId, kind: this.soloKindOf(pl.skillId) });
      if (!solo && !this.mpZeroCapture(e) && ENEMIES_BY_ID[e.speciesId]?.strong) {
        // 拘束を持たない強敵：ふつうの攻撃で尽きても、その子のシーン（分身なら本体）
        const lead = e.decoyOf != null ? this.exp.units.find((u) => u.id === e.decoyOf) ?? e : e;
        this.startSoloScene([lead], { skillId: pl.skillId, kind: 'gaze' });
      }
    }
    this.emit('persist');
  },

  // 技が当たったあとの追加効果：蓄積デバフ・一時状態・連携・進化の進み
  applySkillEffects(pl) {
    const { B } = this;
    const { e, skillId, def, flags = {} } = pl;
    // 余韻中でも、蓄積デバフ・一時状態は進む
    const guarded = flags.resisted && def.resist === 'guard';
    if (def.cond && !guarded) {
      let gain = def.cond.gain;
      if (flags.timeout) gain *= B.temptation.timeoutCondMul;
      else if (flags.accepted) gain *= B.temptation.acceptCondMul;
      if (flags.evolved) gain *= B.skillEvolution.condMul;
      if (flags.backstab) gain *= B.backAttack.condMul;
      if (flags.critical) gain *= B.critical.condMul;
      if (flags.rangedAccept) gain *= B.temptation.rangedAccept.condMul;
      gain *= this.styleCondMul(e);   // 術師
      if (pl.ctx?.chargedUp) gain *= B.intentPlus.chargeUp.condMul ?? 1;   // 溜めた大技
      this.handleEvents(this.conditions.gain(def.cond.id, gain, {
        floorKey: this.floorKey(),
        voluntary: flags.accepted && !flags.timeout
      }), e, skillId);
    }
    if (def.status && !guarded && Math.random() < (def.status.chance ?? 1)) {
      if (!this.deepenStatus(def)) this.handleEvents(this.conditions.addStatus(def.status.id, def.status.turns), e, skillId);
    }
    if (def.acceptStatus && (flags.accepted || flags.contestLose)) {
      this.handleEvents(this.conditions.addStatus(def.acceptStatus.id, def.acceptStatus.turns), e, skillId);
    }
    // 押されるままになると、背中を向けてしまう（次の背面すりすりが背面拘束になる）
    if (def.resist === 'contest' && (flags.accepted || flags.contestLose)) {
      const hero = this.exp.hero;
      hero.setDir(hero.tx - e.tx, hero.ty - e.ty);
    }
    if (def.combo) e.comboNext = def.combo;
    // 偽りの祝福：HP を少し回復する（そのぶん MP が漏れていく）
    if (def.heal && !guarded) {
      const hs = this.hs;
      const heal = Math.min(hs.maxHp - hs.hp, Math.round(hs.maxHp * (pl.nums?.healRate ?? 0)));
      if (heal > 0) {
        hs.hp += heal;
        const hb = this.body(this.exp.hero);
        this.fx({ type: 'damage', delay: 0.1, x: hb.x, y: this.head(this.exp.hero).y, text: `+${heal}`, style: 'heal' });
      }
    }
    // 押し飛ばす
    if (def.knockback) this.knockHero(e, def.knockback);
    // 漏れた分を、まとめて回収する
    if (def.collect) this.collectLeaked(e, pl.nums?.collectMul ?? 1);
    // 足元に罠を仕掛ける
    if (def.traps) this.placeTraps(e, def.traps);
    // 突進が当たったら、そのまま抱きついて拘束に入る
    if (def.pull && Math.abs(e.tx - this.exp.hero.tx) + Math.abs(e.ty - this.exp.hero.ty) <= 2) e.rushPrimed = true;   // せっかち：突進のあとは、捕まえにくる
    if ((def.chargeBind || def.bindAfter) && !this.bound && !e.bindImmune && this.escapeInvulnTurns <= 0
      && Math.abs(e.tx - this.exp.hero.tx) + Math.abs(e.ty - this.exp.hero.ty) === 1) {
      const bindId = ENEMIES_BY_ID[e.speciesId]?.bindSkills?.[0];
      if (bindId) this.startBound(e, bindId, true, { answer: 'charge', drainMul: 1 });
    }
    if (def.healAllies) this.healAlliesBy(e, def.healAllies);   // 祈りで、まわりの仲間を癒やす
    this.gimmickAfterHit(pl);   // 飛びかかって着地する（強敵）
    // 印を付けた種族の敵は、どこにいても追ってくる
    if (def.lure && !guarded) {
      for (const u of this.exp.units) if (u.kind === 'enemy' && u.speciesId === e.speciesId) u.lured = true;
    }
    if (flags.accepted || flags.contestLose) {
      this.handleEvents(recordEvoProgress(this.p, e.speciesId, skillId, def, 'choice_count'), e, skillId);
      this.onTemptAccepted(e, def, flags);
    }
  },

  /** ゆっくり押し当てる子（balance.charmStrike.byGirl の status）：押し当て終わりに、一時状態が付く */
  pressStatus(pl) {
    const st = pl.strike.status;
    if (!st?.id || this.bound || this.climax.isClimax()) return;
    this.handleEvents(this.conditions.addStatus(st.id, st.turns ?? 1), pl.e, pl.skillId);
  },

  // 回避率。技の基本値 + 選択肢・防御の上乗せ に、主人公の状態の倍率を掛ける
  evadeChance(nums, bonus = 0) {
    const base = nums.evade ?? 0;
    // スキル「見切り」・技能「見切りの目」
    const skill = this.buffs.evadeAdd() + (this.save.currentRun.runSkills?.keenEye ?? 0) * this.B.runSkills.values.keenEye;
    if (base <= 0 && bonus <= 0 && skill <= 0) return 0;
    const guard = this.guarding ? this.B.battle.guardEvade : 0;
    return clamp((base + bonus + guard + skill) * this.conditions.mult('evade'), 0, 0.95);
  },

  // 技をかわした
  missSkill(e, skillId, byChoice) {
    const hero = this.exp.hero;
    if (byChoice) this.dodgeChoice(e);
    else this.emit('log', 'skillMiss', { name: e.name, skill: this.skillLabel(skillId, e) });
    this.girlHook?.('skillMissed', e, skillId);   // よけられた（2026-12-01：メイド長のおしかり）
    const def = SKILL_DEFS[skillId];
    this.emit('anim', { unit: e, tag: def.motion ?? 'skill_sexyPose', alt: def.motionAlt });
    this.emit('se', { id: hitSoundOf(skillId, def.se), tx: e.tx, ty: e.ty, gain: 0.6, params: { variant: `${e.speciesId}:${skillId}` } });
    this.lungeFor(e, 'miss', [0.2 + (this.leadSec ?? 0)]);   // 勢いあまって、のめる
    this.emit('se', { id: 'missWhoosh', tx: hero.tx, ty: hero.ty, delay: 0.2 });
    this.voiceCast?.(e, skillId, { cut: true });   // 吸いかけた息が、途中で抜ける
    const hb = this.body(hero);
    const theme = this.theme(e);
    this.fx({ type: 'flow', delay: 0.05, from: this.head(e), to: { x: hb.x, y: hb.y - 20 }, shape: 'heart', colors: [theme.main, theme.glow], count: 6, life: 0.4, spanSec: 0.2, arc: 30, size: [4, 7] });
    this.fx({ type: 'burst', delay: 0.2, x: hb.x, y: hb.y - 10, shapes: ['heartLine', 'heart'], colors: [RESIST_COLORS.main, RESIST_COLORS.glow, theme.glow], count: 8, speed: [120, 240], size: [5, 9], life: 0.5 });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(hero).y - 18, text: 'かわした！', color: RESIST_COLORS.main, size: 28 });
    this.actedThisTurn = true;
  },

  // カウントダウンの中断。成功すればカウントが止まり、永続段階の回復も進む
  rollInterrupt(e) {
    const c = this.B.interrupt;
    const chance = clamp(c.base + (1 - e.level) * c.perLevel - this.conditions.value('submission') * 0.03, c.min, c.max);   // 主人公のレベルは見ない
    const ok = Math.random() < chance;
    this.emit('log', ok ? 'countInterrupted' : 'countNotInterrupted', { name: e.name });
    if (ok) this.handleEvents(this.conditions.recordResist('submission'), e, 'countdown');
    return ok;
  },

  /** 敵の治療：最大MPの rate だけ回復させる（看護師） */
  mpHealBy(e, rate) {
    const hs = this.hs;
    const n = Math.min(hs.maxMp - hs.mp, Math.round(hs.maxMp * rate));
    if (!(n > 0)) return 0;
    hs.mp += n;
    const hb = this.body(this.exp.hero);
    const hy = this.head(this.exp.hero).y;
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 70, color: '#bff5e6', width: 5, alpha: 0.8, life: 0.8 });
    this.fx({ type: 'damage', delay: 0.15, x: hb.x, y: hy - 44, text: `我慢 +${n}`, style: 'heal', big: true });
    this.emit('log', 'nurseHeal', { name: e.name, amount: n });
    return n;
  },

  witness(gain) {
    const { B } = this;
    const hero = this.exp.hero;
    for (const u of this.exp.units) {
      if (u.kind !== 'ally') continue;
      const st = this.save.currentRun.allies[u.speciesId];
      if (!st || st.status !== 'ACTIVE') continue;
      if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) > B.ally.witnessRange) continue;
      const rate = B.ally.charmRate[u.speciesId] ?? 1;
      st.charmGauge = Math.min(100, Math.round((st.charmGauge + gain * rate) * 10) / 10);
    }
  }
};
