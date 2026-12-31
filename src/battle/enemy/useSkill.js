// File: src/battle/enemy/useSkill.js
// 敵の技を使う：段取りを作る、直接の攻撃の形・強さ・回数
import { SKILL_DEFS } from '../../data/skills.js';
import { recordSkillSeen } from '../learning.js';
import { escSkillNums } from '../combatEscalation.js';
import { isEvolved } from '../skillEvolution.js';
import { softCrit, softnessEffects, getSoftness } from '../softness.js';
import { FLASHBACK_STRONG } from '../../data/flashbackRules.js';
import { chebyshev } from '../../dungeon/gridMath.js';
import { ownFxOf, OWN_TIMING, strikeFxOf } from '../../data/strikeFx.js';
import { drainMulFor, weakShareMulFor } from '../enemyMemory.js';
import { weakStageTo } from '../weakness.js';
import { normalizeStage } from '../skillStage.js';
import { SKILL_STAGES } from '../../data/skillStages.js';
import { finisherStage } from '../../data/finisherStyles.js';
import { LAYERED_KISS, KISS_SE } from '../../data/kissSounds.js';
import { DEFEAT_SKILLS } from '../../data/defeatSkills.js';
import { isIndirect } from '../../data/indirectSkills.js';

// 押し当ての型（2026-12-15）：押し当て終わりに一時状態が付く（SOFT）・拍ごとに沈み込む（SINK）
const SOFT_MOTIONS = new Set(['press', 'smother', 'grind', 'sandwich', 'suck', 'squish', 'sit', 'tread', 'milk', 'bounce', 'yusa']);
const SINK_MOTIONS = new Set(['press', 'smother', 'grind', 'sandwich', 'suck', 'squish', 'tread']);

export const enemySkillMethods = {
  //   流れ：打てるか（溜め・よける・仕掛け・選択肢・時限の印）→ 抵抗できたか → クリティカル → 体の動き → 強さ → 段取り（director）へ
  useSkill(e, skillId, ctx) { return this.leading(e, () => this.useSkillNow(e, skillId, ctx)); },   // 動いてきた子は、着いてから（2026-12-29。combatApproach.js）

  useSkillNow(e, skillId, ctx) {
    const { B, p } = this;
    const def = SKILL_DEFS[skillId];
    if (!def) return;
    // おかわりの誘いの最中は、ほかの子の技は届かない（構えていた技も取りやめる）
    if (this.encore && e !== this.encore.unit) return;
    if (isIndirect(skillId)) { this.indirectCast(e, skillId, def, ctx); return; }   // 分身・蜜室・結界など、直接は攻めない技（2026-12-29。combatIndirect.js）
    // 溜め（2026-11-30。combatEscalation.js）：大技・育った技は、溜めてから当たる。動いても・よけても外れない
    const charge = this.escalateCharge?.(e, skillId, def, ctx) ?? null;
    if (!(ctx && 'charge' in ctx)) ctx = { ...(ctx ?? {}), charge };
    // 大技（予告で「外れない」と見せた技）は、範囲から出ても当たる。段 3 のくじで育った技は、予告どおり、範囲から出れば外れる
    if (charge?.big) e.telegraph = null;
    else if (this.telegraphDodged(e, skillId, ctx)) return;   // 突進の通り道・範囲技の届くマスから外れていた
    if (def.setup) {
      // 仕掛けの技（強敵）：当てて吸うのではなく、場を作る（combatGimmick.js）
      recordSkillSeen(p, e.speciesId, skillId);
      this.castSetup(e, skillId);
      return;
    }
    recordSkillSeen(p, e.speciesId, skillId);   // 図鑑：見たことのある技
    const nums = escSkillNums(B, skillId) ?? {};   // 我慢だけだった技は、作り替えた数値（combatEscalation.js）
    const attr = def.attr ?? this.attrOf(e.speciesId);
    if (!ctx?.choiceResolved && this.offerChoice(e, skillId, (result) =>
      this.useSkill(e, skillId, {
        ...ctx, choiceResolved: true, choiceAnswer: result.answer, choiceDrainMul: result.drainMul, deliberate: result.deliberate
      })
    )) return;

    // 時限の印：はじめは印だけを付けて、数ターン後に発動（skillTypes.js）
    if (def.timed && !ctx?.timedFire) {
      this.armTimed(e, skillId);
      return;
    }
    const flags = this.skillFlags(e, skillId, ctx);
    if (this.girlHook?.('skillGate', e, skillId, flags) === false) return;   // 女の子ごとのしくみ（お尻シーフのイベント：断られたら、やめる）
    const blocked = this.skillResisted(e, skillId, { def, nums, flags, ctx, charge });
    if (blocked === null) return;   // よけた
    if (!blocked) this.domainReachFx(e, skillId);   // 自分の蜜室の中：離れていても、触れてくる（2026-12-30。combatGirlDomain.js）
    this.skillApproach(e, { def, flags, ctx, blocked });   // 動きが先、会心の光はあと（2026-12-29。前は、駆けてくる前に光っていた）
    let crit = this.skillCrit(e, skillId, { def, attr, flags, ctx });
    const showCharm = this.skillShowsCharm?.(skillId) ?? true;   // 技の種類（2026-12-01。data/skillKinds.js）：結界の技は、チャームポイントの絵を出さない
    if (flags.backstab && !blocked && showCharm && !ownFxOf(skillId) && this.backAttackFx(e, skillId, attr)) crit = true;
    if (ctx?.lure && !crit) crit = this.requestFlashback('strong', e, attr, `lure:${skillId}:${this.fbCount}`);   // 自分から食らいに行った
    flags.critical = Boolean(crit && !blocked);
    // 必殺技が当たった：その子のチャームポイントで、直接責められる（わからせぱふぱふ：胸で、ぽよんぽよん）。台本は下で作り直す
    const strike = !blocked && (showCharm || ownFxOf(skillId)) && def.category === 'special' && attr && attr !== 'all' && !this.bound ? this.strikePlan(skillId, Boolean(crit), e) : null;

    const { mpMul, powerMul } = this.skillPower(e, skillId, { def, nums, attr, flags, ctx });
    // 治療と吸精（看護師）：吸う前に、MP を回復させる（選択肢の技は、受け入れたときだけ）
    if (def.mpHeal && !blocked && (!def.acceptStatus || flags.accepted)) {
      const healed = this.mpHealBy(e, def.mpHeal);
      if (def.loan && healed > 0) this.openLoan(e, healed, def.loan);   // 貸し付け：あとで取り立てる
    }
    const stage = this.skillStageFor(skillId, { def, attr, ctx, strike, charge });
    // 焦らし：予告で「焦らし」（受けても果てない）と出た技は、実際にも果てさせない（MP をとどめの線より上に残す）
    const forcedEdge = this.girlHook?.('edgeMode', e, skillId);   // 女の子のしくみ（イベントの 1・2 回目は焦らし、最後で果てる）
    const edge = def.category !== 'bind' && !this.bound && (forcedEdge ?? (!def.noEdge && (this.isEdgeSkill(e, skillId) || Boolean(this.sigEdgeHolding?.(e)))));   // noEdge：焦らさない技（お尻シーフのハメハメ）
    // 焦らしの技のあいだは、その子のほかの吸い上げ（仕掛け・宣言・じゃれつきなど）でも果てさせない（このターンだけ）
    this.edgeHold = edge ? { owner: e.id, turn: this.exp.turnCount } : (this.edgeHold?.owner === e.id ? null : this.edgeHold);
    this.director.start({
      stage,
      lead: this.leadSec ?? 0,
      payload: {
        e, skillId, def, nums, attr, ctx, mpMul, powerMul, flags, blocked, edge, strike, noCharm: !showCharm || Boolean(strike?.own),
        webMul: this.webDrainMul?.(e, skillId) ?? 1,   // 我慢の分だけ、なだらかにする（2026-12-03）
        choiceDrainMul: ctx?.choiceDrainMul ?? 1,
        lureStyle: ctx?.finisher ?? null,
        skillName: this.skillLabel(skillId, e),
        total: { hp: 0, mp: 0, exp: 0 },
        mpEmptyLogged: false
      }
    });
    this.actedThisTurn = true;
  },

  /** 選択肢の結果と、演出の条件（台本の when） */
  skillFlags(e, skillId, ctx) {
    const answer = ctx?.choiceAnswer ?? null;
    return {
      evolved: isEvolved(this.p, e.speciesId, skillId),
      accepted: answer === 'accept' || answer === 'timeout',
      timeout: answer === 'timeout',
      resisted: answer === 'resist',
      careless: this.conditions.has('careless')
    };
  },

  /** 抵抗できたか：押し返す・中断する・身構える・よける。戻り値：止めた（true）・受けた（false）・よけた（null） */
  skillResisted(e, skillId, { def, nums, flags, ctx, charge }) {
    const { B } = this;
    let blocked = false;
    if (def.resist === 'contest') {
      // 断る＝押し返す。選択肢が出なかったときも、力比べになる
      if (!flags.accepted) {
        flags.contestWin = this.rollContest(e);
        blocked = flags.contestWin;
      }
      flags.contestLose = !flags.contestWin;
    } else if (def.resist === 'interrupt' && flags.resisted) {
      // 集中して中断する：成功すればカウントは止まる
      flags.interrupted = this.rollInterrupt(e);
      blocked = flags.interrupted;
    } else if (def.resist === 'guard' && flags.resisted) {
      this.guarding = true;   // 身構える：この技の被害を減らし、追加効果を防ぐ
    } else if (def.category === 'special' && !flags.accepted && !ctx?.chargedUp && !charge && !flags.noEvade) {   // 溜めた大技・noEvade（大きなお尻のバニーの夢中 100）は、避けられない
      const bonus = flags.resisted && def.resist === 'dodge' ? B.temptation.resistEvadeBonus : 0;
      const hb0 = this.exp.hero.dir;
      const behind = (e.tx - this.exp.hero.tx) * hb0.dx + (e.ty - this.exp.hero.ty) * hb0.dy < 0;
      if (Math.random() < this.evadeChance(nums, bonus) * (behind ? B.backAttack.evadeMul : 1)) {
        const room = this.domainHas(e, 'sure');
        if (!room && !this.talentSure(e)) { this.missSkill(e, skillId, flags.resisted); return null; }
        if (room) this.domainNoDodge(e);   // 蜜室・素質の「よけられない」：よけたはずの技が、曲がって届く（2026-12-31）
      }
      if (flags.resisted) this.emit('log', 'choiceBlocked', { name: e.name });
    }
    return blocked;
  },

  /** クリティカル（フラッシュバック）が出るか */
  skillCrit(e, skillId, { def, attr, flags, ctx }) {
    const { B, p } = this;
    const FS = B.flashbackScenes;
    const fbN = (this.fbCount = (this.fbCount ?? 0) + 1);
    let crit = false;
    // 柔らかいほど、永続能力「吸い付く肌」があるほど、クリティカル（フラッシュバック）が出やすい
    const sc = softCrit(e.speciesId, attr, B, p);
    const cm = sc.chanceMul;
    if (FLASHBACK_STRONG.has(skillId) || def.ultimate) crit = this.requestFlashback('strong', e, attr, def.ultimate ? `${skillId}:${fbN}` : skillId);
    else if (skillId === ctx?.rememberedSkillId) crit = this.requestFlashback('rematch', e, attr, skillId);
    else if (flags.accepted && !flags.timeout && Math.random() < FS.acceptChance * cm) crit = this.requestFlashback('strong', e, attr, `accept:${skillId}:${fbN}`);
    else if (flags.evolved && Math.random() < FS.evolvedChance * cm) crit = this.requestFlashback('strong', e, attr, `evo:${skillId}:${fbN}`);
    else if (def.category === 'special' && Math.random() < FS.specialChance * cm) crit = this.requestFlashback('strong', e, attr, `sp:${skillId}:${fbN}`);
    else if (def.category !== 'bind' && Math.random() < sc.chance) crit = this.requestFlashback('strong', e, attr, `soft:${skillId}:${fbN}`);
    const deep = !crit && def.category !== 'bind' && this.exp.map?.domains ? this.domainCrit(e) : 0;   // 蜜室の間取りで「技を、よけられない」が育った子（2026-12-31）
    if (deep > 0 && Math.random() < deep) crit = this.requestFlashback('strong', e, attr, `room:${skillId}:${fbN}`);
    return crit;
  },

  /** 技のはじめの、体の動き：にじり寄る・回り込む・引き寄せる。場所で決まる印（背後・まだ無害 など）も、ここで付ける */
  skillApproach(e, { def, flags, ctx, blocked }) {
    const { B } = this;
    // 離れた所からの誘惑を受け入れた：自分から、あの子の胸の中へ歩いていく
    flags.deliberate = Boolean(ctx?.deliberate);
    flags.rangedAccept = Boolean(flags.accepted && !flags.deliberate && def.category === 'special' && !def.pull && !def.chargeBind
      && chebyshev(e.tx, e.ty, this.exp.hero.tx, this.exp.hero.ty) > 1);
    // にじり寄る技：主人公の隣まで一気に詰める
    if (def.pull || def.chargeBind) this.pullToward(e, def.chargeBind);
    if (def.blink && !blocked) this.blinkBehind(e);                     // すり抜け：背中側へ回り込む
    if (def.pullHero && !blocked) this.pullHeroToward(e, def.pullHero);   // 引き寄せ
    this.relead(e);   // ここまでの動きが終わってから、当たる
    e.setDir?.(this.exp.hero.tx - e.tx, this.exp.hero.ty - e.ty);   // 相手のほうを向いて攻める（2026-12-29。前は、主人公に回りこまれると、反対を向いたまま殴っていた）
    // 最初は無害な技：蓄積デバフが発症するか、技が進化するまでは被害を出さない
    flags.gentle = Boolean(def.gentle && !flags.evolved && !flags.rangedAccept
      && (!def.cond || this.conditions.value(def.cond.id) < B.conditioning.onsetAt));
    flags.countdown = Boolean(def.countdown);
    const heroBack = this.exp.hero.dir;
    flags.backstab = (e.tx - this.exp.hero.tx) * heroBack.dx + (e.ty - this.exp.hero.ty) * heroBack.dy < 0;
  },

  /** 吸う強さ：柔らかさ・仲間・背後・絆・クリティカル・その子のしくみを、順に掛ける */
  skillPower(e, skillId, { def, nums, attr, flags, ctx }) {
    const { B, p } = this;
    let mpMul = 1;
    if (nums.mpRate || nums.expRate) {
      const soft = softnessEffects(getSoftness(e.speciesId, attr, B, p), B).drainMul;
      mpMul = Math.min(B.bound.absorbCap, soft);
      mpMul *= this.conditions.boost(e.speciesId, 'drain') * this.eco.drainMulFrom(e.speciesId) * drainMulFor(p, e.speciesId, B);
      mpMul *= this.synergyDrainMul(e);   // エリートの昂り・美食家・群れの長（combatElite.js）
      mpMul *= this.linkDrainMul(e);   // 連携：まわり 8 マスの同じ系統（combatLink.js）
      mpMul *= this.girlUnitMul(e);    // 踊り子の声援の舞
      // 一度負けた相手ほど溶かされる（甘やかしバニーの敗北依存）
      if (nums.loseHabitBonus) mpMul *= 1 + nums.loseHabitBonus * weakStageTo(p, e.speciesId, B);
      if (flags.careless && nums.carelessBonus) mpMul *= nums.carelessBonus;
      if (flags.backstab && nums.backBonus) mpMul *= nums.backBonus;
      if (flags.backstab) mpMul *= B.backAttack.powerMul;   // 背後からは、どの技も強い
      if (nums.bonusWhen && this.conditions.has(nums.bonusWhen.status)) {
        mpMul *= nums.bonusWhen.mul;
        flags.bonus = true;
      }
    }
    // 敵どうしの絆で強くなった技（能力上昇・こすり合わせた部位の技の強化）
    const bondMul = (e.bondPower ?? 1) * ((e.bondSkillAttrs ?? []).includes(attr) ? (e.bondSkillMul ?? 1) : 1);
    const powerMul = (flags.evolved ? B.skillEvolution.powerMul : 1) * bondMul * (flags.rangedAccept ? B.temptation.rangedAccept.drainMul : 1);
    mpMul *= powerMul;
    if (def.category !== 'bind') mpMul *= B.battle.nonBindPowerMul ?? 1;   // 拘束技以外は強め
    if (flags.critical) {
      // フラッシュバックが出た：クリティカル（柔らかいほど・鼓動同調があるほど強い）
      mpMul *= B.critical.powerMul * softCrit(e.speciesId, attr, B, p).power;
      this.criticalFx(e, skillId);
    }
    mpMul *= weakShareMulFor(p, e.speciesId, attr, B);   // 仲間と教え合った弱点
    mpMul *= this.girlDrainMul(e, skillId, flags);
    mpMul *= this.webCoreDrainMul?.(e) ?? 1;
    mpMul *= this.shotLoveMul?.(e) ?? 1;   // 恋わずらい（2026-12-01。combatShots.js）：その子の弾に当たり続けた   // 魔性の力：戦利品・呼び名・見物（2026-12-01。combatWebCore.js）
    mpMul *= this.bodyDrainMul?.(e) ?? 1;   // 大きな胸・お尻（2026-12-01。combatBigBody.js）：育つほど・はち切れたあと   // 女の子ごとのしくみ（カモ度・金庫 など）
    mpMul *= this.skillTypeMul(e, def, flags);   // 背後技・戦い方（恥ずかしがりの遠くから・気まぐれの焼き付き中）
    mpMul *= this.gimmickPowerMul(e, def, flags);   // 強敵の仕掛け：分身は弱い・リボン・濡れた床・双子のステレオ
    if (ctx?.chargedUp) mpMul *= B.intentPlus.chargeUp.powerMul;   // 溜めの大技
    mpMul *= this.escalateMul?.(e, ctx) ?? 1;   // 溜め・約束を守った・指名の印・ひとりじめ（combatEscalation.js）
    if (ctx?.lure) {
      mpMul *= ctx.lure === 'finisher' ? B.lure.finisherMul : B.lure.backMul * (this.floorCfg().backPowerMul ?? 1);   // 自分から食らいに行った・背中を向けた（後ろを向いて♡の回廊は、さらに）
      flags.lured = true;
      this.webDeed?.(e, 'lured');   // 自分から食らいに行った：ウェブが進む
    }
    return { mpMul, powerMul };
  },

  /** 技の段取り（拍・音・溜めの時間） */
  skillStageFor(skillId, { def, attr, ctx, strike, charge }) {
    const { B } = this;
    let stage = normalizeStage(SKILL_STAGES[skillId], def.category, B.stage);
    if (ctx?.preFlashed) stage = { ...stage, flashSec: 0 };
    if (ctx?.finisher) stage = finisherStage(stage, ctx.finisher);   // 必殺技：その子ならではの攻撃回数と間隔
    if (strike) stage = this.strikeStage(stage, strike, attr, def.se);   // チャームポイントで直接：演出がそのまま攻撃（拍 = 攻撃回数）
    if (LAYERED_KISS[skillId]) stage = { ...stage, se: (stage.se ?? []).filter((c) => !KISS_SE.has(c.id)) };
    if (charge) stage = { ...stage, flashSec: stage.flashSec + charge.sec };   // 溜めの時間（演出の頭に足す。当たるのはそのあと）   // 重ねたキスの音（2026-11-28）：台本のキスの音のかわりに、当たるたびに鳴らす
    return stage;
  },

  /** チャームポイントで直接責められる必殺技の、拍の数・間隔・大きさ・1 拍目まで（フラッシュバックが出たら、それが引いてから） */
  //   e があれば、その子のしくみで変える（むちむちギャルの時間稼ぎ：girls/plumpGal.js の strikePlan）
  //   2026-11-28：演出の型（motion）とパルスの型（pattern）は、技ごと（data/strikeFx.js）。その子のしくみが拍を決めた技は、そのリズムのまま
  strikePlan(skillId, crit = false, e = null) {
    const CS = this.B.charmStrike;
    // 技そのものの演出（2026-12-17。注射・分身・札・小さくする魔法 など）：チャームポイントの絵は出さず、拍はその演出の山に合わせる
    const ownFx = ownFxOf(skillId);
    if (ownFx) {
      const O = OWN_TIMING[ownFx];
      return { own: ownFx, motion: ownFx, beats: O.at.length, gapSec: O.at.length > 1 ? O.at[1] - O.at[0] : 0, size: CS.skillSize, power: this.strikePower(skillId),
        lead: O.lead + (crit ? CS.critDelay : 0), at: O.at.slice(), bloom: [], status: null, cast: O.cast, tailSec: O.tailSec, pattern: 'own' };
    }
    const own = CS.bySkill[skillId] ?? {};
    const power = Math.min(4, this.strikePower(skillId) + (e && this.ultKai(e, skillId) ? 1 : 0));   // 必殺技・改：演出が一段派手
    const sizeMul = CS.powerSize?.[power] ?? 1;
    const fx = this.strikeFx(skillId, e);
    const pattern = fx.pulse ?? own.pattern ?? this.strikePatternOf(skillId);
    const P = pattern !== 'steady' ? CS.patterns[pattern] : null;
    // 拍の数・間隔は、パルスの型のもの（その子のしくみが拍を足すときは、ここから足す）
    const beats = P ? P.at.length : own.beats ?? CS.skillBeats;
    const gapSec = P && P.at.length > 1 ? Math.round((P.at.at(-1) - P.at[0]) / (P.at.length - 1) * 100) / 100 : own.gapSec ?? CS.gapSec;
    const plan = { beats, gapSec, size: Math.round((own.size ?? CS.skillSize) * sizeMul), lead: CS.lead + (crit ? CS.critDelay : 0),
      pattern, power, motion: fx.motion, status: fx.status ?? null };
    const out = (e && this.girlHook?.('strikePlan', e, skillId, plan)) || plan;
    const timed = this.strikeTimes(out);
    return out.event ? { ...timed, motion: out.motion === 'slam' || out.motion === 'charge' ? 'pop' : out.motion === 'sit' ? 'squish' : out.motion } : this.styleStrike(timed);
  },

  /** その技の演出の型（data/strikeFx.js）。一時状態は、技の指定が無ければ、その子のもの（balance.charmStrike.byGirl） */
  strikeFx(skillId, e = null) {
    const name = DEFEAT_SKILLS[skillId]?.name ?? SKILL_STAGES[skillId]?.name ?? '';
    const fx = strikeFxOf(skillId, { name, def: SKILL_DEFS[skillId] ?? {}, nums: this.B.skills[skillId] ?? {} });
    const girl = e ? this.B.charmStrike.byGirl?.[e.speciesId]?.status : null;
    const soft = SOFT_MOTIONS.has(fx.motion);
    return { ...fx, status: fx.status ?? (soft ? girl ?? null : null) };
  },

  /**
   * 演出の型に合わせて、拍の時刻はそのまま、溜め・沈み込みを足す（balance.charmStrike.styles）
   *   press・smother・grind：拍ごとに沈み込む（sink 秒。拍の間に収まるように）。押し当て終わりに一時状態
   *   charge：1 拍目の前に長く溜めて、1 拍目も「むわっ」
   *   slam：拍ごとに上からゆっくり下ろす。下りた瞬間が「むわっ」（衝撃は小さく）
   */
  styleStrike(plan) {
    const CS = this.B.charmStrike;
    const S = CS.styles ?? {};
    const at = plan.at ?? [0];
    const minGap = at.length > 1 ? Math.min(...at.slice(1).map((t, i) => t - at[i])) : 1.2;
    const m = plan.motion ?? 'pop';
    if (SINK_MOTIONS.has(m)) {   // 挟み込み・吸い付き（2026-12-02）・むにゅっ・ふみふみ（2026-12-15）も、拍ごとに沈み込む
      const max = m === 'smother' || m === 'sandwich' || m === 'squish' ? S.smother?.sinkSec ?? 0.8 : S.press?.sinkSec ?? 0.5;
      const sink = Math.max(0.12, Math.min(max, minGap * 0.8));
      return { ...plan, style: 'press', sink, lead: plan.lead + sink * 0.6 };
    }
    if (m === 'charge') {
      const c = S.charge?.chargeSec ?? 1.1;
      return { ...plan, style: 'charge', bloom: [...new Set([0, ...(plan.bloom ?? [])])], charge: Math.max(plan.charge ?? 0, c), lead: plan.lead + c, preCharge: c };
    }
    if (m === 'slam') {
      const raise = Math.max(0.3, Math.min(S.slam?.raiseSec ?? 0.75, minGap * 0.8));
      return { ...plan, style: 'slam', raise, bloom: at.map((_, i) => i), charge: raise, lead: plan.lead + raise };
    }
    if (m === 'sit') {   // ずっしり座る（2026-12-15）：振り下ろしより、ゆっくり下りる。むわっは最後だけ（下りるたびの重みは、絵のやわらかさで）
      const raise = Math.max(0.35, Math.min(S.sit?.raiseSec ?? 0.95, minGap * 0.85));
      return { ...plan, style: 'slam', raise, bloom: [at.length - 1], charge: raise, lead: plan.lead + raise };
    }
    return plan;
  },

  /** 技ごとのリズムの型（最上位技 build・大技 heavy2・遠くからの技 double・ほかは技ごとに決まった型） */
  strikePatternOf(skillId) {
    const CS = this.B.charmStrike;
    const def = SKILL_DEFS[skillId] ?? {};
    const nums = this.B.skills[skillId] ?? {};
    if (def.ultimate) return 'build';
    if (nums.expRate) return 'heavy2';
    if ((nums.range ?? 1) >= 3) return 'double';
    let h = 0;
    for (const ch of String(skillId)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return CS.hashPatterns[h % CS.hashPatterns.length];
  },

  /** 拍の時刻（1 拍目からの秒数）と、溜めて「むわっ」の拍。同じ間隔（steady）は beats・gapSec から */
  /** 技の強さの段（0〜4）：強い技ほど、チャームポイントの絵が大きく、演出が派手（balance.charmStrike.powerSize） */
  strikePower(skillId) {
    const CS = this.B.charmStrike;
    const d = SKILL_DEFS[skillId] ?? {};
    const n = this.B.skills[skillId] ?? {};
    if (d.ultimate && (n.mpRate ?? 0) >= (CS.centerMp ?? 0.55)) return 4;
    if (d.ultimate || d.eventOnly) return 3;
    if (n.expRate) return 2;
    if (d.category === 'special' && (n.mpRate ?? 0) >= (CS.lightMp ?? 0.06)) return 1;
    return 0;
  },

  strikeTimes(plan) {
    const P = plan.pattern && plan.pattern !== 'steady' ? this.B.charmStrike.patterns[plan.pattern] : null;
    const out = P
      ? { ...plan, beats: P.at.length, at: [...P.at], bloom: [...(P.bloom ?? [])], charge: P.charge ?? 0, ...(P.tailSec != null ? { tailSec: P.tailSec } : {}) }
      : { ...plan, at: Array.from({ length: Math.max(1, plan.beats) }, (_, i) => i * plan.gapSec), bloom: [], charge: 0 };
    return out;
  },

  /**
   * 演出がそのまま攻撃になる台本：拍の数 = 攻撃回数（吸う量は回数で割る）。もとの演出（発光・技ごとの fx）は使わない。
   *   拍ごとに、部位の音（押し付けた瞬間）と、経験値・MP のポップアップ
   */
  //   音：拍ごとに部位の音。1 拍目と最後の拍には、その技の音も重ねる（技ごとに違う）。溜めの拍は、溜めの音と「むわっ」
  strikeStage(stage, plan, attr, skillSe = null) {
    const CS = this.B.charmStrike;
    const at = plan.at ?? [0];
    const count = at.length;
    const startSec = plan.lead + at[0];
    const endSec = plan.lead + at[count - 1];
    const share = (plan.drainMul ?? 1) / count;   // 吸う量は回数で割る（drainMul：その技の吸う量の倍率。時間を稼ぐ技は控えめ）
    const se = CS.se[attr];
    const L = CS.beatLag;
    const cues = [];
    if (se) cues.push({ at: 'hit', id: se, delay: L, gain: 0.85, gainEnd: 1.1 });
    if (skillSe) {
      cues.push({ at: 'hit', id: skillSe, first: 0, last: 0, delay: L, gain: CS.skillSeGain });
      if (count > 1) cues.push({ at: 'hit', id: skillSe, first: count - 1, last: count - 1, delay: L, gain: CS.skillSeGain * 1.1 });
    }
    for (const i of plan.bloom ?? []) {
      cues.push({ at: 'hit', id: 'muwa', first: i, last: i, delay: L });
      // 溜め：その拍の前、charge 秒（「とくん、とくん」と、ふくらむ）
      const t0 = Math.max(0, plan.lead + at[i] - (plan.charge ?? 0.8) + L);
      cues.push({ at: 'start', id: 'strikeCharge', delay: t0, params: { sec: plan.charge ?? 0.8 } });
    }
    return {
      ...stage,
      flashSec: 0,
      durationSec: endSec + (plan.tailSec ?? CS.tailSec) + ((plan.bloom ?? []).includes(count - 1) ? 0.35 : 0),   // tailSec：型ごとの余韻（2026-12-08：鈴の子の chime は短く）
      hits: { count, startSec, endSec },
      hitAt: at.map((t) => plan.lead + t),
      perHit: { hp: share, mp: share, exp: share },
      hitNumbers: true,
      fx: [],
      se: cues
    };
  }
};
