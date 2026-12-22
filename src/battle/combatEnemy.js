// File: src/battle/combatEnemy.js
// Combat のメソッド群：敵の行動の抽選と技の進行（段階・合図・効果・罠）。combat.js から Combat.prototype へ取り込む。
import { escSkillNums } from './combatEscalation.js';
import { isSpillSkill, isSpillBind } from '../data/spillSkills.js';
import { DECO } from '../dungeon/generate.js';
import { tasteOf, tasteCfg } from '../data/expTaste.js';
import { clamp, pick } from '../core/util.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { DEFEAT_SKILLS } from '../data/defeatSkills.js';
import { SKILL_DEFS } from '../data/skills.js';
import { strikeFxOf, ownFxOf, OWN_TIMING } from '../data/strikeFx.js';
import { onomaForStrike } from '../data/onomatopoeia.js';
// 押し当ての型（2026-12-15）：押し当て終わりに一時状態が付く（SOFT）・拍ごとに沈み込む（SINK）
const SOFT_MOTIONS = new Set(['press', 'smother', 'grind', 'sandwich', 'suck', 'squish', 'sit', 'tread', 'milk', 'bounce', 'yusa']);
const SINK_MOTIONS = new Set(['press', 'smother', 'grind', 'sandwich', 'suck', 'squish', 'tread']);
import { chebyshev } from '../dungeon/gridMath.js';
import { climbOk, reachOk } from '../dungeon/levels.js';
import { applyLearning, pickWeighted, getMarkScore, markTier, getRememberedSkill, recordSkillSeen } from './learning.js';
import { getSoftness, softnessEffects } from './softness.js';
import { rollRate, expNeeded as expNeededAt } from './damage.js';
import { normalizeStage, cuesFor } from './skillStage.js';
import { STAGE_FX } from './stageFx.js';
import { SKILL_STAGES } from '../data/skillStages.js';
import { midLineFor, speechFor, windupLineFor, sceneLineFor, familiarLineFor } from '../data/enemyDialogue.js';
import { FLASHBACK_STRONG } from '../data/flashbackRules.js';
import { CONDITIONS, STATUSES, PERMANENT_STAGE_NAMES, STAGE5_NAMES, condStageLabel } from '../data/conditioning.js';
import { isEvolved, recordEvoProgress } from './skillEvolution.js';
import { RESIST_COLORS } from '../data/enemyThemes.js';
import { enemyLevelDrainMul as lvMul, enemyLevelMpMul as mpLvMul, softWebMul } from './drainLevel.js';
import { ULTIMATE_BY_RACE } from '../data/ultimateSkills.js';
import { softCrit } from './softness.js';
import { kissKindOf, LAYERED_KISS, KISS_SE } from '../data/kissSounds.js';
import { drainMulFor, weakShareMulFor } from './enemyMemory.js';
import { onLand } from './enemyTraits.js';
import { drainTakenMul } from './heroBonus.js';
import { attackTag, bindTag } from './combatShared.js';
import { finisherStage } from '../data/finisherStyles.js';
import { hasAbility } from './combatAdventurer.js';
import { applyStyleWeights, ambushWaiting } from './enemyStyle.js';
import { expFocusOf } from './combatClimax.js';
import { treeSkillsOf, treeFlag } from './skillTree.js';
import { weakStageTo } from './weakness.js';
import { evAssistHolding, evOutsider } from './girls/girlEvent.js';

export const enemyMethods = {
  // ---- 敵の行動 ----
  // 戻り値: 'move'（呼び出し側で近づく）または null（行動した・何もしない）
  enemyDecide(e, { dist, sees, bindImmediately = false }) {
    const { B, p } = this;
    // おかわりの誘いの最中は、ほかの子は様子を見ている（誘いを邪魔しない）
    if (this.encore) return null;
    // ほかの子のイベントの最中（2026-11-23）：割りこまない（技・拘束・こすり合わせをしない）。主人公のほうを向いて、見ている
    if (evOutsider(this, e)) {
      e.intent = null;
      e.pendingSkill = null;
      e.setDir?.(this.exp.hero.tx - e.tx, this.exp.hero.ty - e.ty);
      return null;
    }
    // 姫のお茶会：席についている子は、主人公が来るまで座って待っている
    if (this.teaSeated?.(e)) return null;
    // イベントの加勢（girlEvent.js）：主役のイベントのあいだは、押さえ役（何もしない。乗っ取らない）
    if (e.assisting != null && evAssistHolding(this, e)) {
      e.intent = null;
      e.pendingSkill = null;
      return null;
    }
    // こぼれ連鎖の大技「ぜんぶ搾り出す」（combatSpill.js）：構えている子は、それを撃つ
    {
      const r = this.spillFinaleAct?.(e, dist);
      if (r !== undefined) return r;
    }
    // 搾り出し（2026-11-30。combatHarvest.js）
    {
      const r = this.squeezeAct?.(e, dist);
      if (r !== undefined) return r;
    }
    // 抱えて運ぶ・鈴をつける・声真似（2026-11-30。combatTactics.js）
    {
      const r = this.tacticAct?.(e, dist);
      if (r !== undefined) return r;
    }
    // 踏みこぼし（combatSpill.js）：予告「こぼれを拾う」なら、拾いに行く（2026-11-30）。予告していない子（見えていない など）は、これまでどおり確率で
    if (!this.bound && e.intent?.kind === 'spillPick') {
      const tile = e.intent.tile;
      e.intent = null;
      if (this.spillPickAct?.(e, tile)) return null;
      // 2026-12-12：雫がもう無い・歩けない：くじを引き直さず（予告と違う技を出さない）、様子見か、近づく
      if (dist > 1) return 'move';
      this.enemyIdle(e);
      return null;
    } else if (!this.bound && !e.planned && this.spillSeek?.(e, dist)) {
      e.intent = null;
      return null;
    }
    // スキル「封印の印」：技も拘束も使えず、ついてくるだけ
    if (e.sealTurns > 0) {
      e.intent = null;
      e.pendingSkill = null;
      return 'move';
    }
    // 連携攻撃で、この敵の番にもう動いた（相方として巻き込まれた）
    if (e.actedPhase != null && e.actedPhase === this.phaseSerial) {
      e.intent = null;
      return null;
    }
    // 予告していた行動（このターンで使い切る）
    const intent = e.intent ?? null;
    e.intent = null;

    if (e.pendingSkill) {
      const pending = e.pendingSkill;
      e.pendingSkill = null;
      const range = this.skillRangeOf(e, pending.skillId);
      if (dist > range || (pending.category === 'bind' && dist > 1)) {
        this.girlHook('skillMiss', e, pending.skillId, dist);   // 予告のあいだに離れられた（2026-12-19：ヒップドロップの空振り）
        return 'move';
      }
      if (pending.category === 'bind') this.startBound(e, pending.skillId, pending.ctx?.preFlashed);
      else this.useSkill(e, pending.skillId, pending.ctx);
      return null;
    }
    // 新しい予告（溜め・呼ぶ・おめかし・ポーチ・逃げる・かばう・挟み撃ち）
    const plusAct = this.resolvePlusIntent(e, intent, dist);
    if (plusAct !== undefined) return plusAct;
    // 誘いの印（必殺技・後ろを向いて♡）：自分から印に乗ってきたら、強く
    if (intent?.kind === 'finisher' || intent?.kind === 'backTease') {
      const r = this.resolveLure(e, intent, dist);
      if (r !== undefined) return r;
    }
    // 予告した組み合わせ技（印に乗っていれば、自分から食らう）
    if (intent?.kind === 'combo') {
      const r = this.resolveComboIntent(e, intent, dist);
      if (r !== undefined) return r;
      // 2026-11-30：組み合わせ技が、もうできない（相方が届かない）：くじを引き直さず、近ければ様子見、離れていれば近づく（予告と違う技を出さない）
      if (dist > 1) return 'move';
      this.enemyIdle(e);
      return null;
    }

    // 連携待ち：相方が始めるのを待つ（自分では攻撃しない。離れていれば近づく）
    if (intent?.kind === 'comboPartner') return dist > 1 ? 'move' : null;
    // こすり合わせの相方：呼ばれるのを待つ（その場で、相手のほうを向いて）
    if (intent?.kind === 'mockRubPartner') {
      const mate = this.exp.units.find((u) => u.id === intent.partnerId);
      if (mate) e.setDir?.(mate.tx - e.tx, mate.ty - e.ty);
      return null;
    }
    // 絆を結んだ相方（や同じまとまりの仲間）と、二人で組み合わせ技（combatCombo.js）
    //   予告していれば、その相方と。予告が出ていない子（見えていない子など）は、その場で決める
    const unitePartner = intent?.kind === 'unite'
      ? (this.uniteStillReady(e, this.exp.units.find((u) => u.id === intent.partnerId), dist) ? this.exp.units.find((u) => u.id === intent.partnerId) : null)
      : intent ? null : this.unitePartnerFor(e, dist);
    if (unitePartner && this.stage.canStart('unite')) {
      this.stage.begin('unite', { sec: B.combo.stageSec });
      this.comboAttack(e, unitePartner);
      return null;
    }
    // 予告した連携攻撃が、もうできない（相方が離れた・倒れた）：近ければ様子見、離れていれば近づく
    if (intent?.kind === 'unite') {
      if (dist > 1) return 'move';
      this.enemyIdle(e);
      return null;
    }
    // なめた擦り付け：カモだと思っている子が、目の前で仲間とチャームポイントをこすり合わせ始める
    const MK = B.mockRub;
    const mockPlanned = intent?.kind === 'mockRub';
    if ((mockPlanned || !intent) && !bindImmediately && this.stage.canStart('mockRub') && this.mockRubReady(e, dist, sees)
      && (mockPlanned || Math.random() < MK.chance * this.tuning().showFreq)) {
      const partner = this.mockRubPartner(e, true);
      if (partner) {
        this.stage.begin('mockRub', { sec: B.showStage.mockRubSec });
        this.bonds.start(e, partner, { mock: true });
        this.actedThisTurn = true;
        return null;
      }
    }
    // 予告した擦り付けが、いまは始められない：くじを引き直さず、様子見（離れていれば近づく）
    if (mockPlanned) {
      if (dist > 1 && !sees) return 'move';
      this.enemyIdle(e);
      return null;
    }
    // 見えているところから、チャームポイントを見せつけてくる
    const SO = B.showOff;
    const chain = Math.min(SO.chainMax, this.save.currentRun.inviteChain ?? 0);
    if (SO.proactive && sees && dist <= SO.maxDist && !this.bound && !bindImmediately && this.stage.canStart('showOff') && (e.showOffCooldown ?? -Infinity) <= this.exp.turnCount
      && this.showOffTurn !== this.exp.turnCount   // 敵の1ターンに、見せつけは1回だけ
      && this.showOffRefusedTurn !== this.exp.turnCount   // 誘いを断ったターンは、もう誘わない
      && (intent ? intent.kind === 'showOff' : (this.showOffPriority || Math.random() < SO.chance * this.tuning().showFreq * this.senseShowOffMul(e) * this.treeShowOffMul(e) * (1 + SO.chainChancePer * chain) * (this.stage5Of(e.speciesId) ? B.conditioning.stage5.showOffMul : 1)))) {
      this.showOffPriority = false;
      this.showOffTurn = this.exp.turnCount;
      this.showOff(e);
      return null;
    }
    // 予告した見せつけが、いまは始められない（ほかの子が見せつけている・離れすぎ）：様子見か、近づく
    if (intent?.kind === 'showOff') {
      if (!sees || dist > SO.maxDist) return 'move';
      this.enemyIdle(e);
      return null;
    }
    // 隣にいると、ときどきポーチを漁られ、奪ったアイテムをその場で使われる
    // （ポーチを漁るのは、予告「ポーチを狙っている」のときだけ。combatIntents.js）

    const { actions, ctx } = this.enemyActions(e, dist, sees);
    // 連携技（しっぽフェイント → ヒップアタックなど）は、次の行動で優先する
    const combo = e.comboNext ? actions.find((a) => a.skillId === e.comboNext) : null;
    e.comboNext = null;
    const planned = intent?.feint ? (actions.find((x) => x.skillId === intent.feint) ?? actions.find((x) => x.category === 'idle'))
      : intent?.skillId ? actions.find((x) => x.skillId === intent.skillId)
      : intent?.kind === 'move' ? (actions.find((x) => x.category === 'move' && !x.retreat === !intent.retreat) ?? actions.find((x) => x.category === 'move'))
        : intent?.kind === 'idle' ? actions.find((x) => x.category === 'idle') : null;
    // 予告した技が届かなくなった（勇者が離れた）：くじを引き直さず、近づく
    if (intent?.skillId && !planned && dist > this.skillRangeOf(e, intent.skillId)) return 'move';
    // 2026-12-12：予告した手が、いまは出せない（接近の予告なのにもう隣・様子見の予告なのに離れている・拘束の予告なのに振りほどいた直後）：
    //   くじを引き直さず（予告と違う技を出さない）、様子を見る。接近の予告で離れていれば、近づく
    //   冒険者を狙う・挟み撃ち・人形 など、ほかの予告がもうできなくなったときも同じ
    if (intent && !planned && !intent.feint) {
      if (intent.kind === 'move' && dist > 1) return intent.retreat ? 'retreat' : 'move';
      if (intent.skillId && dist > 1) return 'move';   // 物陰に入られて見えない など：近づく
      this.enemyIdle(e);
      return null;
    }
    const picked = planned
      ?? (combo && Math.random() < B.battle.comboChance ? combo : pickWeighted(applyLearning(actions, ctx, B)));
    e.ambushPounce = false;   // 飛びついた直後の一手は、ここまで
    e.rushPrimed = false;     // 突進のあとの一手も、ここまで
    if (!picked) return null;
    if (picked.category === 'move') return picked.retreat ? 'retreat' : 'move';
    if (picked.category === 'idle') {
      this.enemyIdle(e);
      return null;
    }
    if (picked.category === 'bind' && bindImmediately) {
      this.startBound(e, picked.skillId);
      return null;
    }
    if (picked.category === 'bind' || B.skills[picked.skillId]?.windup) {
      this.prepareSkill(e, picked.skillId, ctx);
      return null;
    }
    this.useSkill(e, picked.skillId, ctx);
    return null;
  },

  // その敵が、いま取りうる行動（重みつき）。予告と実際の行動で同じものを使う
  enemyActions(e, dist, sees) {
    const { B, p } = this;
    const def = ENEMIES_BY_ID[e.speciesId];
    const W = B.battle.baseWeights;
    const actions = [];
    if (dist <= 1) {
      const normalSkill = def.normalSkill ?? 'normalAttack';
      actions.push({ id: normalSkill, category: 'attack', skillId: normalSkill, weight: W.attack });
      const binds = e.bindImmune || this.escapeInvulnTurns > 0
        ? []
        : [...new Set([...def.bindSkills, ...treeSkillsOf(p, e.speciesId, B).filter((id) => SKILL_DEFS[id]?.category === 'bind')])].filter((id) => SKILL_DEFS[id]);
      for (const id of binds) {
        actions.push({ id, category: 'bind', skillId: id, weight: (W.bind / binds.length) * (isSpillBind(id) ? B.spillBindWeightMul ?? 1 : 1) });   // こぼれ拘束は、選びやすい（2026-11-29）
      }
    } else {
      actions.push({ id: 'move', category: 'move', weight: W.move });
    }
    // 何もしない（様子見）。行動を1回むだにする代わりに、主人公をからかう
    if (dist <= 1 || sees) actions.push({ id: 'idle', category: 'idle', weight: W.idle ?? 0 });

    const skillIds = [...new Set([...def.skills, ...treeSkillsOf(p, e.speciesId, B).filter((id) => SKILL_DEFS[id]?.category === 'special')])];   // スキルツリーで覚えた技も
    if (e.advancedSkillUnlocked && e.advancedSkill) skillIds.push(e.advancedSkill);
    const specials = skillIds.filter((id) => {
      const s = SKILL_DEFS[id];
      if (s?.timed && e.timed) return false;   // 時限の印は、発動するまで重ねない
      if (this.gimmickSkillBlocked(e, id)) return false;   // 仕掛けの連発・分身・相方のいない双子技
      const range = this.skillRangeOf(e, id);
      return s?.category === 'special' && dist <= range && (dist <= 1 || sees);
    });
    for (const id of specials) {
      // 受け入れたことのある子は、誘いの技をしつこく使ってくる（体が覚える）
      const tempt = id === def.choiceSkill ? this.temptWeightMul(e.speciesId) : 1;
      const melee = (B.skills[id]?.range ?? 1) <= 1 && dist <= 1 ? B.battle.meleeSpecialMul ?? 1 : 1;
      actions.push({ id, category: 'special', skillId: id, weight: (W.special / specials.length) * tempt * melee });
    }
    // 最上位技：上位技が「改」になり、レベルが届いた子だけ。使ったあとはしばらく使わない
    const ult = this.ultimateReady(e) ? ULTIMATE_BY_RACE[e.speciesId] : null;
    if (ult && this.stage.canStart('ultimate') && (e.ultimateCdTurn ?? -1) <= this.exp.turnCount && dist <= ult.range && (dist <= 1 || sees)) {
      actions.push({ id: ult.id, category: 'special', skillId: ult.id, weight: W.special * B.ultimate.weightMul });
    }

    const ctx = {
      markScore: getMarkScore(p, e.speciesId),
      rememberedSkillId: getRememberedSkill(p, e.speciesId)?.skillId ?? null
    };
    applyStyleWeights(this, e, actions, dist);   // 戦い方のくせ（enemyStyle.js）
    this.senseWeights(e, actions);   // 経験値の気配を感じ取っている（combatScent.js）
    this.kamoWeights(e, actions);    // いいカモ：搾り取り（拘束）を選びやすい（combatKamo.js）
    this.treeWantWeights?.(e, actions);  // スキルツリー：伸ばしたい枝のための攻めを選びやすい（combatTree.js）
    this.girlHook('weights', e, actions, dist);   // 女の子ごとのしくみ
    this.begSpamWeights?.(e, actions);   // おねだりを聞いてもらえなかった：こぼれ技の連発（2026-12-01。combatLimit.js）
    this.burstAimWeights?.(e, actions, dist);       // 暴発させる子：経験値が濃いと、軽く触れる技を狙う（combatRelease.js）
    this.aftermathWeights?.(e, actions);             // 主人公の力を溜めた子：それを使う技を狙う（combatAftermath.js）
    this.girlAllyWeights(e, actions, dist);       // ほかの子の立ち回り（メイドさんが弱点を教える など）
    this.perchWeights(e, actions);                // 吹き抜けの大広間：回廊の子は、上から撃つだけ
    this.dirWeights?.(e, actions);                // 背中に胸が当たった次のターン：拘束されやすい（combatDirection.js）
    this.spillChainWeights?.(e, actions);         // こぼれ技が連鎖しているあいだは、こぼれ技を選びやすい（combatSpill.js）
    this.schemeWeights?.(e, actions, dist);       // 意地悪な作戦：こぼれのとどめ・こぼし続ける・濃さを育てる（combatScheme.js）
    this.spiteWeights?.(e, actions);              // いちばん嫌な行動：弱い部位・我慢が少ないときの拘束・背中から（combatSpite.js）
    this.brainWeights?.(e, actions, dist);        // その子の AI：収穫を最大にする立ち回り（2026-12-02。combatBrain.js）
    return { actions, ctx };
  },

  /** 吹き抜けの大広間（2026-11-23）：2 階の回廊の子（perch）は、主人公が 1 階にいるあいだ、降りてこない（歩かない）。上がってきたら、ふつうに戦う */
  perchWeights(e, actions) {
    if (!e.perch) return;
    const hero = this.exp.hero;
    if (this.exp.perchReleased ? this.exp.perchReleased(e) : this.exp.map?.onBalcony?.(hero.tx, hero.ty) || this.exp.map?.decoAt?.(hero.tx, hero.ty) === DECO.STEPS) {
      e.perch = false;
      if (Math.random() < 0.5) this.speak(e, pick(['あら、上がってきちゃった♡', 'ここまで来たの？ ……じゃあ、近くで遊ぼ', 'ふふ、階段、がんばったね♡', '上から見てたよ？ ……ずっと、あなたのこと', 'わざわざ会いに来てくれたんだ♡', 'もう、上から撃つだけじゃつまらないね']));
      return;
    }
    for (const a of actions) {
      if (a.category === 'move') a.weight = 0;
      if (a.category === 'special' && (this.B.skills[a.skillId]?.range ?? 1) >= 2) a.weight *= 2.5;
    }
  },

  // ---- 行動予告 ----
  // 主人公のターンの始めに、見えている敵の次の行動を決めておく（頭上に出す）。
  // 実際の行動はこれに従う。届かなくなったとき（離れた・隠れた）だけ、ほかの行動に変わる
  planIntents() {
    const { B } = this;
    const hero = this.exp.hero;
    for (const e of this.exp.units) if (e.kind === 'enemy') { e.intent = null; e.planned = false; }
    const plan = { shows: 0, partners: new Set(), leaders: new Set() };
    this.inspectTick?.();   // 身体検査（2026-11-30。combatHarvest.js）：レベルが低いと、残っている能力を調べられる
    this.surroundCheck?.();   // 包囲（2026-11-30。combatTactics.js）：囲まれたら知らせる
    this.ringCheck?.();       // ハーレムの輪（2026-12-03。combatLossEvents.js）：閉じた・ほどけた・数え下げ
    this.fakeSosTurn?.();     // 偽の SOS（2026-12-03。combatLossEvents.js）
    this.companionRescueTurn?.();   // 救出の儀式・手がかり（2026-12-03。combatCompanion.js）
    this.companionWitchTurn?.();    // 魔女の合わせ魔法（2026-12-03。combatCompanion.js）
    this.escalateTurn?.();   // 約束の答え合わせ・予約の時（combatEscalation.js）
    this.spiteTurn?.();   // 最後のひとつ・空っぽ・追い込み漁（combatSpite.js）
    this.senseTurn?.();
    this.bodyTurn?.();
    this.warpTurn?.();
    this.fountainTurn?.();
    this.trapTurn?.();
    this.mansionTurn?.();
    this.castleTurn?.();   // 淫魔城の部屋（2026-12-05。combatCastle.js）
    this.cellLockTurn?.();   // 地下室の牢（2026-12-02。combatCellar.js）
    this.dollTurn?.();   // 身代わり人形（2026-12-02。combatMagic.js）
    this.drainSlimeTurn?.();   // 体内のドレインスライム（2026-12-01。combatDrainSlime.js）   // 夢見の屋敷：のぼせが下がる（2026-12-01。combatMansion.js）   // 蜜壺の穴・引き寄せの鎖（2026-12-01。combatTrapHarvest.js）   // 捧げの泉（2026-12-01。combatFountain.js）：雫が這い寄り、捧げられる。そばの主人公から、したたる   // 予告したワープ（2026-12-01。combatDomain.js）   // 大きな胸・お尻（2026-12-01。combatBigBody.js）：はち切れ・圧が抜ける   // 感覚共有（2026-11-30。combatSenseShare.js）：そばにいる・同じ弱さでつながる／離れる・背を向けるとほどける
    this.clearPlusIntentState();
    this.brainPlanStart?.();   // 女の子の AI：この番の場面・拘束を予告した数（2026-12-02。combatBrain.js）
    for (const e of this.exp.units) {
      if (e.kind !== 'enemy') continue;
      if (this.bound || this.defeated || e.hp <= 0 || e.bonding || e.allyRub || e.dormant || e.seated || !this.exp.map.isVisible(e.tx, e.ty)) continue;   // 繁華街：眠っている・踊っている・座っている子は、予告しない
      if (evOutsider(this, e)) continue;   // ほかの子のイベントの最中：予告もしない
      if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > B.intent.maxDist) continue;
      if (plan.partners.has(e.id)) continue;   // ほかの子の連携に入っている（あとで「連携待ち」）
      // 2026-11-30：耳に吸い付いている子・封印の印で封じられた子は、技を予告しない（実際に、技を使わない）
      if (this.earLockActs?.(e)) { e.intent = { kind: 'idle', label: '耳に吸いついている', sub: '耳元から離れない（この番は、ほかのことをしない）' }; e.planned = true; continue; }
      { const st = this.girlStateIntent?.(e) ?? this.companionFallenIntent?.(e); if (st) { e.intent = st; e.planned = true; continue; } }   // イベント・持ち逃げの最中（2026-11-30）
      if (e.sealTurns > 0) { e.intent = { kind: 'move', label: '封じられている', sub: '技も拘束も使えず、ついてくるだけ' }; e.planned = true; continue; }
      // 冒険者を狙う（吸っている最中なら、吸い続ける）。構えている技があれば、そちらが先
      const prey = e.pendingSkill ? null : this.adventurerTargetOf(e);
      e.npcTarget = prey;   // 冒険者を狙っている（捕まったら、ターンを待たずに群がる）
      if (prey) {
        e.intent = { kind: e.npcHold === prey ? 'npcDrain' : 'npcHunt', advId: prey.id };
        if (prey.adv?.companion) Object.assign(e.intent, e.npcHold === prey   // 仲間（2026-12-03）：予告の札も「仲間」
          ? { label: `${prey.name}を吸っている`, sub: 'この子を叩けば放す。吸い尽くされると、さらわれる' }
          : { label: `${prey.name}を狙う`, sub: 'となりに来ると、捕まえられる' });
        continue;
      }
      // 高台から飛び降りる（2026-12-03。combatLossEvents.js）：高い所の子（狙撃台の子は、気づく前から上で見ている）
      if (!e.tactic && !e.pendingSkill && !this.bound) { const dv = this.diveIntent?.(e, chebyshev(e.tx, e.ty, hero.tx, hero.ty)); if (dv) { e.noticed = true; e.intent = dv; e.planned = true; continue; } }
      // まだ気づいていない子（2026-11-30。combatThreat.noticeCheck）：気づいたその番は「♡！」で止まるので、技は予告しない
      { const N = B.threat?.notice; const d = chebyshev(e.tx, e.ty, hero.tx, hero.ty); if (N && !e.noticed && !e.lured && !e.hiding && !this.kamoAware?.(e, d) && d > N.minDist) { e.intent = { kind: 'move', label: 'まだ気づいていない', sub: '気づくと、その番は止まる（♡！）' }; e.planned = true; continue; } }
      // 気配消し（スキル）で見失っている子：技は使わず、においをたどるだけ（exploration.actEnemy と同じ判定）
      if (this.buffs?.has?.('stealth') && chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1 && !e.lured) { e.intent = { kind: 'move', label: '見失っている', sub: '気配消しで見失い、においをたどっている' }; e.planned = true; continue; }
      // こぼれ連鎖の大技を構えている（combatSpill.js）
      if (e.spillFinale) {
        e.intent = { kind: 'finisher', label: 'ぜんぶ搾り出す（こぼれ）', sub: '能力がまとめてこぼれる：離れるか、叩いて止める', spillFinale: true };
        continue;
      }
      // 搾り出し（2026-11-30。combatHarvest.js）：こぼせる子は、レベルが低いと、積極的に構える
      if (!e.pendingSkill) {
        const sq = this.squeezeIntent?.(e, chebyshev(e.tx, e.ty, hero.tx, hero.ty));
        if (sq) { e.intent = sq; e.planned = true; continue; }
        // 抱えて運ぶ・鈴をつける・声真似（2026-11-30。combatTactics.js）
        if (!e.tactic) {
          const tac = this.tacticIntent?.(e, chebyshev(e.tx, e.ty, hero.tx, hero.ty));
          if (tac) { e.intent = tac; e.planned = true; continue; }
        } else if (e.tactic.kind === 'carry') { e.intent = { kind: 'carry', sub: '抱えて、仲間の子のところへ運ばれる' }; e.planned = true; continue; }
        else if (e.tactic.kind === 'dive') { e.intent = { kind: 'dive', sub: '高い所から飛び降りて、のしかかってくる。印のマスから離れれば、外れる' }; e.planned = true; continue; }
        else if (e.tactic.kind === 'ritual' && e.ritual) { e.intent = this.ritualIntent(e); e.planned = true; continue; }   // 堕落の儀式の詠唱中（2026-12-02）
      }
      // 構えている技があれば、それが次の行動
      const pend = e.pendingSkill;
      e.intent = pend ? { kind: this.intentKind(e, { category: pend.category, skillId: pend.skillId }), skillId: pend.skillId, pending: true } : this.rollIntent(e, plan);
      if (e.intent?.skillId && this.spillSkillOf?.(e, e.intent.skillId)) e.intent.spill = true;   // 予告の札に「（こぼれ）」
      e.planned = true;   // 予告を決めた（この子は、予告に従って動く）
      // 雫を拾いに行くかも、予告で決める（2026-11-30。前は敵の番に確率で決めて、予告と違う動きになっていた）
      if (!pend) {
        const pick = this.spillSeekPlan?.(e, chebyshev(e.tx, e.ty, hero.tx, hero.ty), e.intent);
        if (pick) e.intent = { kind: 'spillPick', tile: pick };
      }
      this.brainPlanNote?.(e);
      if (e.intent?.kind === 'showOff' || e.intent?.kind === 'mockRub') plan.shows += 1;
      if (e.intent?.kind === 'combo' || e.intent?.kind === 'unite' || (e.intent?.kind === 'mockRub' && e.intent.partnerId != null)) {
        plan.leaders.add(e.id);
        plan.partners.add(e.intent.partnerId);
      }
    }
    this.planPlusIntents();   // 挟み撃ち・かばう・突進の通り道・範囲技（combatIntents.js）
    // その技で MP が尽きるか（果てる）、尽きないか（焦らし）。拘束の予告は、そのまま
    for (const e of this.exp.units) if (e.intent) this.markIntentEdge(e);
    this.rollCounters();   // 見せつけ返しの構え（combatCounter.js）
    this.tacticSync?.();   // 予告と手をそろえる（2026-11-30。combatTactics.js）
    // なめた擦り付けの相方は「こすり合わせ」（させられる側にも、同じ札を出す）
    for (const e of this.exp.units) {
      if (e.intent?.kind !== 'mockRub' || e.intent.partnerId == null) continue;
      const p = this.exp.units.find((u) => u.id === e.intent.partnerId);
      if (p && !p.pendingSkill) p.intent = { kind: 'mockRubPartner', partnerId: e.id, partnerName: e.name };
    }
    // 組み合わせ技・連携攻撃の相方は「連携待ち」
    for (const e of this.exp.units) {
      if (e.intent?.kind !== 'combo' && e.intent?.kind !== 'unite') continue;
      const p = this.exp.units.find((u) => u.id === e.intent.partnerId);
      // 技を構えている相方は、そちらが先（予告は構えのまま）
      if (p && !p.pendingSkill) p.intent = { kind: 'comboPartner', partnerId: e.id, comboName: e.intent.comboName };
    }
    this.tacticSync?.();   // 相方の札で予告が変わった子の手を取り消す（2026-11-30）
    this.herdPlan?.();     // 追い込み漁：予告が「接近」の子だけ、回り込む（2026-11-30。combatSpite.js）
    this.comboMovePlan?.();   // 組の位置取り：予告が「接近」の子のうち、組の動き方をする子の札に、その動きを書く（2026-12-10。combatGirlCombo.js）
    this.ringPlan?.();     // ハーレムの輪：閉じかけたら、すきまを埋めに来る（2026-12-03。combatLossEvents.js）
    this.companionBlockPlan?.();   // 通せんぼ：仲間が捕まっていると、あいだをふさぐ（2026-12-03。combatCompanion.js）
    this.brainPlanEnd?.();
  },

  /** その技で、勇者の MP がいくら減りそうか（見積もり。技の MP・HP の割合 × 敵のレベル × 吸われやすさ） */
  estimateSkillMp(e, skillId) {
    const { B } = this;
    const n = B.skills[skillId] ?? {};
    const base = (n.mpRate ?? 0) + (n.hpRate ?? 0) * B.battle.hpToMpRate;
    return Math.round(B.battle.mpDrainBase * base * mpLvMul(e.level, B) * drainTakenMul(this.save, B) * this.weakDrainMul(SKILL_DEFS[skillId]?.attr ?? null));
  },

  /** 予告の印：技で果てない（MP が尽きない・とどめの線より上に残る）なら、焦らし（intent.edge） */
  markIntentEdge(e) {
    const it = e.intent;
    if (it) it.finish = Boolean(this.limitIntentFinishes?.(e, it));   // 限界のとどめ（2026-12-22）：札に「（受けると果てる）」
    if (!it?.skillId || !['special', 'tempt', 'ranged', 'ultimate', 'finisher', 'backTease'].includes(it.kind)) return;
    const mp = this.estimateSkillMp(e, it.skillId);
    it.edge = this.hs.mp - mp > Math.max(this.mpFloor(), this.finishLine(it.skillId));   // 受けても MP が残る：果てない（焦らされるだけ）
    it.tasteEdge = !it.edge && this.tasteHolds(e);   // 味の好み：まだ濃さが足りない。MP が少なくても、焦らす
    if (it.tasteEdge) it.edge = true;
    if (this.sigEdgeHolding?.(e)) it.edge = true;   // 寸止めの子：溜めている間は、焦らすだけ（解放の一撃だけが果てさせる）
    // 2026-12-01：尽きても、すぐには果てない（限界へ）。札は「（限界へ）」（焦らしの判定はそのまま）
    it.toLimit = Boolean(!it.edge && this.B.limit?.enabled && !this.bound && !this.limitOn?.() && !this.limitBypassFor?.(e));
  },

  /** 焦らしの技か：予告に出ていればそれを、出ていなければ同じ見積もりで決める */
  isEdgeSkill(e, skillId) {
    if (e.intent?.skillId === skillId && typeof e.intent.edge === 'boolean') return e.intent.edge;
    const mp = this.estimateSkillMp(e, skillId);
    return this.hs.mp - mp > Math.max(this.mpFloor(), this.finishLine(skillId)) || this.tasteHolds(e);
  },

  /**
   * 経験値の味の好み（data/expTaste.js・balance.expDensity.tastes の holdUntil）：濃さが好みに届くまでは、MP が少なくても果てさせずに焦らす
   *   濃いめ好き・熟成好き・とろとろ好きは焦らす。あっさり好きは、すぐ果てさせる
   */
  tasteHolds(e) {
    if (!e || this.bound) return false;
    const T = tasteCfg(this.B, tasteOf(e.speciesId));
    if (!(T.holdUntil > 0) || this.expDensity() >= T.holdUntil) return false;
    return Math.random() < (T.holdChance ?? 1);
  },

  /** 焦らしの技で、まだ吸ってよい MP（最大 MP の edgeKeepRate と、MP の下限より上に残す。果てる寸前で止める） */
  edgeMpRoom() {
    const keep = Math.ceil(Math.max(this.mpFloor(), this.hs.maxMp * (this.B.expDensity.edgeKeepRate ?? 0.1))) + 1;
    return Math.max(0, this.hs.mp - keep);
  },

  /** とどめの線：必殺技で MP がこれ以下になったら、そのまま果てさせる（拘束中は無し） */
  finishLine(skillId) {
    if (this.bound) return 0;
    const F = this.B.solo.finish;
    if (!F) return 0;
    return this.hs.maxMp * (SKILL_DEFS[skillId]?.ultimate ? F.ultimate ?? F.below : F.below);
  },

  /** 必殺技のとどめ：残りの MP も吸い切る（このあと、その子のシーンへ） */
  trySkillFinish(e, pl) {
    if (this.B.limit?.enabled && !this.limitBypass) return false;   // 2026-12-01：とどめは無い（尽きたら、まず限界へ。combatLimit.js）
    if (pl.edge) return false;   // 焦らしの技（味の好み）：とどめはまだ
    if (!this.soloFinisherSkill(pl.def) || pl.def.mpHeal || this.bound || this.mpSpent()) return false;   // 手当て（回復してから吸う技）は、とどめにしない
    if (this.hs.mp > this.finishLine(pl.skillId)) return false;
    if (!this.canSoloScene()) return false;
    const rest = this.hs.mp - this.mpFloor();
    if (!(rest > 0)) return false;
    this.hs.mp = this.mpFloor();
    pl.mpTried = true;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const th = this.theme(e);
    this.fx({ type: 'damage', x: hb.x, y: this.head(hero).y - 60, text: `我慢 -${Math.round(rest)}`, style: 'mp', big: true });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 104, text: 'とどめ♡', color: th.main, size: 30, life: 1.3, rise: 12, wobble: 0.06 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 10, shapes: ['heart', 'heart', 'heartLine'], colors: [th.main, th.glow, '#ff2d86'], count: 24, speed: [120, 280], size: [6, 12], life: 0.9, glow: true });
    this.emit('log', 'skillFinish', { name: e.name, skill: pl.skillName ?? this.skillLabel(pl.skillId, e) });
    return true;
  },

  /** 技の射程。遠間の狙い（冒険者から吸い取った能力）があれば、離れて使う技（射程 2 以上）はさらに遠くまで */
  skillRangeOf(e, skillId) {
    const r0 = this.B.skills[skillId]?.range ?? 1;
    const r = r0 + this.styleRangeAdd(e, r0);   // 間合い取り：離れて使う技の射程が伸びる
    return r >= 2 && hasAbility(e, 'longReach') ? r + this.B.fallenAbility.longReach.rangeAdd : r;
  },

  clearIntents() {
    for (const u of this.exp.units) if (u.kind === 'enemy') u.intent = null;
  },

  //   plan：予告の途中経過（shows：見せつけ・擦り付けの数／partners・leaders：連携に入っている子）
  rollIntent(e, plan = { shows: 0, partners: new Set(), leaders: new Set() }) {
    const { B, p } = this;
    const dist = this.exp.enemyDist?.(e) ?? chebyshev(e.tx, e.ty, this.exp.hero.tx, this.exp.hero.ty);
    const sees = this.exp.map.isVisible(e.tx, e.ty);
    const SO = B.showOff;
    const chain = Math.min(SO.chainMax, this.save.currentRun.inviteChain ?? 0);
    const showFree = plan.shows < 1;   // 見せつけ・擦り付けは、1 回の敵の番に 1 人まで
    // 次の敵ターンに、相方と二人で連携攻撃（ほかの連携に入っている子は選ばない）
    const busy = (u) => Boolean(u.pendingSkill) || plan.partners.has(u.id) || plan.leaders.has(u.id) || (u.intent && u.intent.kind !== 'move' && u.intent.kind !== 'idle' && u.intent.kind !== 'attack');   // 技を構えている子も選ばない
    if (ambushWaiting(B, e, dist)) return { kind: 'idle', ambush: true };   // 待ち伏せ：近くに来るまで、じっとしている
    const plus = this.rollPlusIntent(e, dist, sees);   // 溜め・仲間を呼ぶ・おめかし・ポーチ・逃げる（combatIntents.js）
    if (plus) return plus;
    const unite = this.unitePartnerFor(e, dist, busy);
    if (unite) return { kind: 'unite', partnerId: unite.id, comboName: this.comboOf(e, unite).def?.name ?? '' };
    // 次の敵ターンに、目の前で仲間とこすり合わせてくるか（なめた擦り付け）
    if (showFree && this.mockRubReady(e, dist, sees) && Math.random() < B.mockRub.chance * this.tuning().showFreq) {
      const mate = this.mockRubPartner(e, false);
      if (mate && !plan?.partners?.has(mate.id) && !plan?.leaders?.has(mate.id)) return { kind: 'mockRub', partnerId: mate.id, partnerName: mate.name };
    }
    // 組み合わせ技（二人の間に印。自分から乗ったら強くなる）
    const combo = this.rollComboIntent(e, dist, sees);
    if (combo) return combo;
    // 必殺技・後ろを向いて♡（足元に印を出す。自分から乗ったら強くなる）
    const lure = this.rollLureIntent(e, dist, sees);
    if (lure) return lure;
    // 次の敵ターンに見せつけてくるか
    if (SO.proactive && showFree && sees && dist <= SO.maxDist && (e.showOffCooldown ?? -Infinity) <= this.exp.turnCount + 1
      && (this.showOffPriority || Math.random() < SO.chance * this.tuning().showFreq * this.senseShowOffMul(e) * this.treeShowOffMul(e) * (1 + SO.chainChancePer * chain) * (this.stage5Of(e.speciesId) ? B.conditioning.stage5.showOffMul : 1) * (this.exp.brothelVariant?.showOffMul ?? 1) * (e.caged ? 2 : 1))) {
      return { kind: 'showOff' };
    }
    const { actions, ctx } = this.enemyActions(e, dist, sees);
    const picked = pickWeighted(applyLearning(actions, ctx, B));
    if (!picked) return null;
    if (picked.skillId && SKILL_DEFS[picked.skillId]?.feint) return { kind: 'idle', feint: picked.skillId };   // 偽りの予告：様子見のふりをして、技を出す
    return { kind: this.intentKind(e, picked), skillId: picked.skillId ?? null, ...(picked.retreat ? { retreat: true } : {}) };
  },

  intentKind(e, picked) {
    if (picked.category === 'move') return 'move';
    if (picked.category === 'idle') return 'idle';
    if (picked.category === 'bind') return 'bind';
    if (picked.category === 'attack') return 'attack';
    if (SKILL_DEFS[picked.skillId]?.ultimate) return 'ultimate';
    if (this.activeChoiceFor(e.speciesId, picked.skillId)) return 'tempt';
    if ((this.B.skills[picked.skillId]?.range ?? 1) > 1) return 'ranged';
    return 'special';
  },

  // なめた擦り付けを始められるか：目の前（maxDist 以内）で見えていて、主人公をなめている
  //   なめる理由：カモ度が「見慣れ」以上・その子への負け癖・負けたことがある・MP が減っている（気配を感じ取っている）
  mockRubReady(e, dist, sees) {
    const { B, p } = this;
    const MK = B.mockRub;
    if (!sees || dist > MK.maxDist || this.bound || e.bonding || e.npcHold || this.bonds.active.length >= B.pairBond.maxActive) return false;
    return markTier(getMarkScore(p, e.speciesId), B) !== 'stranger'
      || weakStageTo(p, e.speciesId, B) > 0   // その子に弱い
      || (p.stats.defeatCount ?? 0) >= MK.defeatsToMock
      || Boolean(this.fieldSenseStage());
  },

  // こすり合わせる相方：隣の子。2 マス先の子なら、隣まで呼び寄せる（pull: true のとき動かす）
  mockRubPartner(e, pull) {
    // 冒険者を吸っている子は、呼び寄せない（吸うのをやめない）
    // 技を構えている子は、相方にしない（構えた技を、こすり合わせで取りやめさせない）
    const ok = (u) => u !== e && u.kind === 'enemy' && !u.bonding && !u.npcHold && !u.pendingSkill && u.hp > 0 && this.exp.map.isVisible(u.tx, u.ty)
      && !this.bound?.binders.some((b) => b.unit === u) && !(e.bondDoneWith ?? []).includes(u.id);
    // 予告で決めた相方がいれば、その子（「こすり合わせ」の札を出していた子）
    const pref = e.intent?.kind === 'mockRub' ? this.exp.units.find((u) => u.id === e.intent.partnerId && ok(u)) : null;
    const near = pref && chebyshev(pref.tx, pref.ty, e.tx, e.ty) === 1 ? pref : this.exp.units.find((u) => ok(u) && chebyshev(u.tx, u.ty, e.tx, e.ty) === 1);
    if (near) return near;
    const far = pref && chebyshev(pref.tx, pref.ty, e.tx, e.ty) <= this.B.mockRub.callDist ? pref : this.exp.units.find((u) => ok(u) && chebyshev(u.tx, u.ty, e.tx, e.ty) <= this.B.mockRub.callDist);
    if (!far) return null;
    if (!pull) return far;
    // 相方を、その子の隣（相方からも1歩）へ呼び寄せる
    const hero = this.exp.hero;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = e.tx + dx;
        const y = e.ty + dy;
        if ((!dx && !dy) || chebyshev(x, y, far.tx, far.ty) !== 1 || (x === hero.tx && y === hero.ty)) continue;
        if (!this.exp.walk?.(x, y) || this.exp.unitAt(x, y)) continue;
        if (!reachOk(this.exp.map, e.tx, e.ty, x, y)) continue;   // 2026-12-12：高台の上と下には、呼び寄せない（こすり合わせられない）
        far.moveTo(x, y);
        this.emit('unitStep', far);
        this.speak(e, pick(['ねえ、こっち来て♡ ……見せつけちゃお', 'ほら、となり来て？ ……ふたりで、見せてあげよ', 'ねえ、手伝って♡ ……この人、見たがってるから', 'いっしょに、くっつこ？ ……目、離せなくしてあげよ']));
        return far;
      }
    }
    return null;
  },

  // 何もせずに様子を見る。ときどき、からかう台詞と小さなハートを出す
  enemyIdle(e) {
    const hero = this.exp.hero;
    e.setDir(hero.tx - e.tx, hero.ty - e.ty);
    this.actedThisTurn = true;
    const theme = this.theme(e);
    const h = this.head(e);
    this.fx({ type: 'burst', x: h.x, y: h.y - 4, shape: 'heart', colors: [theme.main, theme.glow], count: 3,
      speed: [20, 60], size: [4, 7], life: 0.9, gravity: -50 });
    if (Math.random() < this.B.battle.idleTalkChance) {
      const line = sceneLineFor(e.speciesId, 'idle');
      if (line) this.speak(e, line);
    }
    this.emit('log', 'enemyIdle', { name: e.name });
  },

  /** 不意打ち（声真似で振り向いた・飛び降り・偽の SOS など）で、次の番の拘束を決める。頭上の予告も「拘束」に書き換える（2026-12-12。前は古い予告のまま、別の技が出ていた） */
  armBind(e, skillId) {
    if (!e || !skillId) return;
    e.pendingSkill = { skillId, category: 'bind' };
    e.intent = { kind: 'bind', skillId, pending: true };
    e.planned = true;
    this.markIntentEdge?.(e);
  },

  prepareSkill(e, skillId, ctx) {
    const def = SKILL_DEFS[skillId];
    // 構え（予告）：技の予告のコマ（skill_tell。2026-12-08）。絵が無ければ、その技のコマで
    const motion = def.category === 'bind' ? bindTag(this.exp.hero.tx - e.tx, this.exp.hero.ty - e.ty) : 'skill_tell';
    const motionAlt = def.category === 'bind' ? undefined : def.motionAlt ?? def.motion ?? 'skill_sexyPose';
    const target = this.body(this.exp.hero);
    e.pendingSkill = { skillId, category: def.category, ctx: { ...ctx, preFlashed: true } };
    e.setDir(this.exp.hero.tx - e.tx, this.exp.hero.ty - e.ty);
    this.actedThisTurn = true;
    this.emit('anim', { unit: e, tag: motion, alt: motionAlt });
    this.emit('se', { id: def.windupSe ?? 'warning', tx: e.tx, ty: e.ty, params: { variant: `${e.speciesId}:${skillId}:windup` } });
    // 構え：敵へ光が集まり、狙われたマスに予告が出る
    const theme = this.theme(e);
    const eb = this.body(e);
    this.fx({ type: 'ring', x: target.x, y: target.y, r: 44, color: theme.main, width: 5, alpha: 0.6 });
    this.fx({ type: 'sparks', x: target.x, y: target.y - 36, color: theme.main, count: 5 });
    this.fx({
      type: 'swirl', x: eb.x, y: eb.y - 10, shapes: ['heart', 'heart', 'heartLine'], colors: [theme.main, theme.glow, theme.accent],
      count: 12, r0: 80, r1: 8, turns: 1.2, life: 0.75, size: [4, 7], glow: true
    });
    this.fx({ type: 'tileMark', x: target.x, y: target.y + 42, color: theme.main, life: 1.0, alpha: 0.6 });
    this.runCueList(e, SKILL_STAGES[skillId]?.windup, 'start', {});
    const line = windupLineFor(e.speciesId, skillId);
    if (line) this.speak(e, line);
    this.emitSkillName(e, skillId, 0.9);
    // 予告の札（2026-11-22）：強い技（必殺技・奥義）だけ。撃つまで、頭の上に「次の番：技の名前」と、避け方
    if (def.category === 'special') {
      const range = this.skillRangeOf(e, skillId);
      e.windupMark = {
        skillId, color: def.ultimate ? '#ffb000' : '#ff3d6e', warn: false,
        title: `${def.ultimate ? '奥義' : '次の番'}：${this.skillLabel(skillId, e)}`,
        sub: `${this.limitUltKind?.(def) && this.limitFinishReady?.() ? '受けると、果てる！　' : ''}${range <= 1 ? '離れれば、届かない' : `${range} マスまで届く`}`
      };
    }
    this.emit('log', 'enemyWindup', { name: e.name, skill: this.skillLabel(skillId, e) });
    const stage = normalizeStage(SKILL_STAGES[skillId], def.category, this.B.stage);
    this.director.start({
      stage: {
        ...stage,
        durationSec: 0.05,
        hits: { count: 1, startSec: 0, endSec: 0 },
        hitNumbers: false,
        fx: [],
        se: []
      },
      payload: { e, skillId, def, attr: def.attr ?? this.attrOf(e.speciesId), ctx, skillName: this.skillLabel(skillId, e), windupOnly: true }
    });
  },

  // 台本のキュー（at の指定は無視して全部）を、その場で流す
  runCueList(e, list, at = 'start', flags = {}) {
    if (!list?.length) return false;
    const hero = this.exp.hero;
    const context = {
      hero: { body: this.body(hero), head: this.head(hero) },
      enemy: { body: this.body(e), head: this.head(e) },
      dir: { dx: Math.sign(e.tx - hero.tx), dy: Math.sign(e.ty - hero.ty) },
      def: SKILL_DEFS[e.pendingSkill?.skillId] ?? {},
      attr: null, index: 0, count: 1, progress: at === 'end' ? 1 : 0,
      hpLoss: 0, mpLoss: 0, expLost: 0,
      theme: this.theme(e)
    };
    for (const cue of list) {
      if (!this.cueAllowed(cue, flags)) continue;
      const build = STAGE_FX[cue.id];
      if (!build) {
        console.warn(`Unknown skill stage effect: ${cue.id}`);
        continue;
      }
      for (const fx of build({ ...context, opts: cue })) {
        this.fx({ ...fx, delay: (fx.delay ?? 0) + (cue.delay ?? 0) });
      }
    }
    return true;
  },

  // when: 'accepted' / ['!resisted', 'evolved'] のような条件
  cueAllowed(cue, flags) {
    if (!cue.when) return true;
    const list = Array.isArray(cue.when) ? cue.when : [cue.when];
    return list.every((w) => (w.startsWith('!') ? !flags[w.slice(1)] : Boolean(flags[w])));
  },

  // 前に負けた敵と再会したとき：勝った記憶で煽ってくる。負けた回数が多いほど強く
  encounterTaunt(u) {
    const defeats = this.p.codex?.entries?.[u.speciesId]?.defeats ?? 0;
    if (defeats <= 0) return;
    const C = this.B.encounterTaunt;
    const tier = defeats >= C.tiers[2] ? 2 : defeats >= C.tiers[1] ? 1 : 0;
    const theme = this.theme(u);
    const b = this.body(u);
    const h = this.head(u);
    this.speak(u, familiarLineFor(u.speciesId, tier));
    this.emit('log', 'enemyRemembers', { name: u.name, count: defeats });
    this.fx({ type: 'burst', x: h.x, y: h.y, shapes: ['heart', 'heartLine'], colors: [theme.main, theme.glow, theme.accent],
      count: 6 + tier * 8, speed: [40, 120 + tier * 60], size: [5, 9 + tier * 2], life: 1.0, gravity: -40, glow: tier > 0 });
    if (tier >= 1) this.fx({ type: 'glyph', x: b.x, y: b.y + 42, style: 'heart', color: theme.main, sub: theme.glow, r: 40 + tier * 12, life: 1.6 });
    if (tier >= 2) this.fx({ type: 'wash', color: theme.main, alpha: 0.18, life: 1.2 });
    this.emit('se', { id: tier >= 1 ? 'temptPrelude' : 'warning', tx: u.tx, ty: u.ty, gain: 0.6 + 0.2 * tier });
  },

  // 敵が強くなったときの演出
  celebrateEnemy(unit, text) {
    const theme = this.theme(unit);
    const b = this.body(unit);
    const h = this.head(unit);
    this.fx({ type: 'glyph', x: b.x, y: b.y + 42, style: 'heart', color: theme.main, sub: theme.glow, r: 58, life: 1.8, spin: 2 });
    this.fx({ type: 'burst', x: b.x, y: h.y, shapes: ['heart', 'heart', 'heartLine'], colors: [theme.main, theme.glow, theme.accent], count: 18, speed: [80, 220], size: [5, 10], life: 1.0, gravity: -40, glow: true });
    this.fx({ type: 'ring', x: b.x, y: b.y, r: 80, color: theme.main, width: 6, alpha: 0.7, life: 0.5 });
    this.fx({ type: 'callout', x: b.x, y: h.y - 30, text, color: theme.main, size: 26 });
    this.emit('anim', { unit, tag: 'skill_sexyPose' });
  },

  // 技名。進化済みの技は「・改」が付く
  skillLabel(skillId, unit = null) {
    const name = DEFEAT_SKILLS[skillId]?.name ?? SKILL_STAGES[skillId]?.name ?? skillId;
    const tag = unit ? this.girlHook?.('skillTag', unit, skillId) : null;   // 女の子のしくみ（見習いサキュバスの実習済み）
    const base = tag ? `${name}・${tag}` : name;
    return unit && (isEvolved(this.p, unit.speciesId, skillId) || this.ultKai(unit, skillId)) ? `${base}・改` : base;
  },

  /** ウェブの 2 周目のごほうび「必殺技・改」が開いていて、その技が必殺技か */
  ultKai(unit, skillId) {
    return Boolean(unit?.speciesId && SKILL_DEFS[skillId]?.ultimate && treeFlag(this.p, unit.speciesId, 'lap.kai', this.B));
  },

  shouldBanner(def, rawStage) {
    return rawStage?.banner ?? this.B.stage.bannerCategories.includes(def.category);
  },

  emitSkillName(e, skillId, holdSec) {
    const def = SKILL_DEFS[skillId];
    if (!def || !this.shouldBanner(def, SKILL_STAGES[skillId])) return;
    if (def.ultimate) {
      this.stage.note('ultimate');
      this.emit('skillName', { key: skillId, title: this.skillLabel(skillId, e), sub: e.name, attr: def.attr, color: this.theme(e).main, holdSec: Math.max(holdSec, 3.4), ultimate: true, raceId: e.speciesId });
      return;
    }
    this.emit('skillName', {
      key: skillId,
      title: this.skillLabel(skillId, e),
      sub: e.name,
      attr: def.attr ?? this.attrOf(e.speciesId),
      color: this.theme(e).main,
      holdSec
    });
  },

  stageContext(perf, index, progress, losses) {
    const { e, def, attr } = perf.payload;
    const hero = this.exp.hero;
    return {
      hero: { body: this.body(hero), head: this.head(hero) },
      enemy: { body: this.body(e), head: this.head(e) },
      dir: { dx: Math.sign(e.tx - hero.tx), dy: Math.sign(e.ty - hero.ty) },
      def, attr, index, count: perf.stage.hits.count, progress,
      theme: this.theme(e),
      ...losses
    };
  },

  runCues(perf, at, index, losses = { hpLoss: 0, mpLoss: 0, expLost: 0 }) {
    const { e, def } = perf.payload;
    const { stage } = perf;
    const count = stage.hits.count;
    const progress = at === 'start' ? 0 : at === 'end' ? 1 : count > 1 ? index / (count - 1) : 0;
    const context = this.stageContext(perf, index, progress, losses);
    const flags = perf.payload.flags ?? {};
    for (const cue of cuesFor(stage.fx, at, index, count)) {
      if (!this.cueAllowed(cue, flags)) continue;
      const build = STAGE_FX[cue.id];
      if (!build) {
        console.warn(`Unknown skill stage effect: ${cue.id}`);
        continue;
      }
      for (const fx of build({ ...context, opts: cue })) {
        this.fx({ ...fx, delay: (fx.delay ?? 0) + (cue.delay ?? 0) });
      }
    }
    for (const cue of cuesFor(stage.se, at, index, count)) {
      if (!this.cueAllowed(cue, flags)) continue;
      // 見せる技（ポーズ・魅了）は、警告音の代わりに、部位ごとの「見せる音」（2026-12-01。core/girlAttackSynth.js charmPose）
      const id = cue.id === '$skill' ? (def.se === 'warning' && def.fx === 'pose' ? 'charmPose' : def.se) : cue.id;
      if (!id) continue;
      const from = cue.gain ?? 1;
      const to = cue.gainEnd ?? from;
      this.emit('se', {
        id, tx: e.tx, ty: e.ty,
        gain: from + (to - from) * progress,
        delay: cue.delay ?? 0,
        // 技ごとの音の個性（同じ SE でも、敵と技で音色が変わる）
        params: { progress, attr: def.attr, variant: `${e.speciesId}:${perf.payload.skillId ?? ''}`, ...(cue.params ?? {}) }
      });
    }
  },

  onStageStart(perf) {
    if (perf.payload.prelude) {
      this.startChoicePrelude(perf.payload);
      return;
    }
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
      const line = speechFor(e.speciesId, attr, skillId);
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
    const prev = this.debuffFrom;
    this.debuffFrom = perf.payload?.noCharm ? prev : perf.payload?.e ?? prev;   // 結界の技：デバフは、チャームポイントの絵の上に出さない
    const prevB = this.limitBypass;
    const prevPl = this.limitPl;
    if (this.limitBypassFor?.(perf.payload?.e)) this.limitBypass = true;   // イベント・おねだり：限界の決まりを外す
    this.limitPl = perf.payload;
    try { this.stageHitBody(perf, index); } finally { this.debuffFrom = prev; this.limitBypass = prevB; this.limitPl = prevPl; }
  },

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
    const scale = this.climax.drainScale() * this.buffs.mult('drainTaken') * (pl.choiceDrainMul ?? 1)
      * this.conditions.mult('drainTaken');

    let hpLoss = 0;
    if (nums.hpRate && per.hp > 0) {
      const [lo, hi] = def.category === 'attack' ? [B.damage.minRate, B.damage.maxRate] : [0, 1];
      const rate = rollRate(nums.hpRate, lo, hi, 0, B);   // 主人公のレベルとの差は見ない
      // 絶頂中の打撃で HP が尽きたら、敗北
      hpLoss = Math.max(0, Math.min(hs.hp, Math.max(1, Math.round(hs.maxHp * rate * per.hp * guard * (pl.powerMul ?? 1) * (B.battle.climaxHpMul ?? 1)))));
    }
    let mpLoss = 0;
    if (nums.mpRate && per.mp > 0) {
      const webSoft = pl.webMul > 1 ? softWebMul(pl.webMul, B) / pl.webMul : 1;   // 2026-12-03：ウェブの伸びを、我慢の分だけなだらかに
      mpLoss = Math.round(B.battle.mpDrainBase * nums.mpRate * pl.mpMul * webSoft * per.mp * guard * scale * mpLvMul(e.level, B) * drainTakenMul(this.save, B) * this.weakDrainMul(pl.attr, pl));   // 技能「吸われにくい体」・永続デバフ「◯◯に弱い」
    }
    // HP は絶頂のときにしか減らない。それ以外の打撃は、体の力（MP）が抜けていく分に変わる
    if (hpLoss > 0 && !this.climax.isClimax()) {
      mpLoss += Math.round(B.battle.mpDrainBase * (hpLoss / hs.maxHp) * B.battle.hpToMpRate * mpLvMul(e.level, B));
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
    // 経験値の濃さ：MP が少ないときに受けると、濃くなる（キス・ぱふぱふ・投げキッス・遠くからの技ほど）
    const finisher = pl.ctx?.lure === 'finisher' || !!def?.ultimate || !!def?.advancedFrom;   // 必殺技：多めに濃くする
    const dg = this.densityOnHit(skillId, def, count, hs.mp, e, { finisher, edge: Boolean(pl.edge) }) + this.densityBurstOnHit(def?.densityBurst ? def : { densityBurst: this.girlHook?.('densityBurst', e, skillId) }, count);   // 女の子のイベントの責め：一気に濃くなる
    if (dg > 0) pl.densityGain = (pl.densityGain ?? 0) + dg;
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
    hs.hp -= hpLoss;
    hs.mp -= mpLoss;
    pl.total.hp += hpLoss;
    pl.total.mp += mpLoss;
    pl.total.exp += expLost;

    const absorbed = expUnits;   // 敵が育つのは、吸った経験値の分だけ（我慢は渡らない。2026-11-27）
    if (absorbed > 0) this.gainDrainExperience(e, absorbed);
    if (absorbed + mpLoss > 0) this.emit('drainPulse', { strength: 0.5 });
    else if (mpWanted > 0) this.emit('drainPulse', { strength: 0.22 });   // 2026-12-01：限界・焦らしで止められても、当たったことは伝わる（弱いパルス）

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
    this.runCues(perf, 'hit', index, { hpLoss, mpLoss, expLost });
    this.onomaBeat(e, pl, index, count, expLost > 0 || mpLoss > 0);   // 拍ごとのオノマトペ（2026-12-16）
    if (LAYERED_KISS[skillId]) this.emit('se', { id: 'kissLayer', tx: e.tx, ty: e.ty, delay: pl.strike ? B.charmStrike.beatLag : 0.08, params: { double: LAYERED_KISS[skillId] === 'double' } });   // 重ねたキスの音
    this.girlHook?.('skillBeat', e, pl, index, count);   // 女の子ごとのしくみ：拍ごと（攻撃の音が鳴る瞬間。あしうら小悪魔の踏みこぼし）
    if (index === 0) pl.spillSerial0 = this.spillSerial ?? 0;   // こぼれ技：この技でこぼれたかを、あとで見る
    if (count > 1) this.spillMultiHit?.(e, skillId, index, count);
    if (count > 1) this.multiHitDebuff?.(e, pl, index, count);   // 多段の技：当たりの途中でも、一時状態（2026-12-01。combatSkillKind.js）   // 多段のこぼれ技：当たるたびに、こぼれる（2026-11-29。combatSpill.js）
    if (index === count - 1) this.spillByStrike?.(e, skillId);   // 脚・お尻で押しつぶす子：最後の拍で、経験値をまき散らす（combatSpill.js）
    // 経験値が漏れ出る音（くちゅくちゅ、ぴゅっぴゅ）。拍が細かい技は 1 拍おき。多く漏れるほど、太く多く
    if (expLost > 0 && (count <= 6 || index % 2 === 0 || index === count - 1)) this.levelSuckFx?.(e, pl.lvBeforeHit ?? hs.level, expLost, { attr: pl.attr });   // レベルを直接吸われる（2026-12-12）
    if (expLost > 0 && (count <= 6 || index % 2 === 0 || index === count - 1)) {
      const need = Math.max(1, expNeededAt(hs.level, B));
      const k = Math.min(1, 0.25 + 0.75 * Math.sqrt(expLost / need));
      this.emit('se', { id: 'expLeak', delay: (pl.strike ? B.charmStrike.beatLag : 0.2) + 0.05, gain: 0.6 + 0.4 * k, params: { k } });
    }
    if (pl.strike) this.girlHook?.('strikeBeat', e, index, count, perf);
    if (pl.lureStyle) this.finisherHitFx(pl, index, count);   // 必殺技：一撃ごとの演出
    if (index === count - 1 && pl.densityGain > 0) this.densityPopup(pl.densityGain, this.densifyMulOf(skillId, def));
    // 焦らし：最後の一撃で、果てさせずに止められたことを見せる
    if (index === count - 1 && pl.edge && !this.bound) {
      const th = this.theme(e);
      this.fx({ type: 'callout', delay: 0.35, x: hb.x, y: headY - 118, text: pl.edgeStopped ? '焦らし♡ ……寸止め（いかせてあげない）' : '焦らし♡ ……まだ、いかせない', color: th.main, size: 22, wobble: 0.08, life: 1.8 });
      this.fx({ type: 'swirl', delay: 0.3, x: hb.x, y: hb.y - 30, shapes: ['heart', 'heartLine'], colors: [th.main, '#ffb347', '#ffffff'], count: 16, r0: 110, r1: 14, turns: 1.1, life: 0.9, size: [5, 9], glow: true });
      this.emit('log', 'edgeSkillHeld', { name: e.name, skill: skillName ?? this.skillLabel(skillId, e), density: Math.round(pl.densityGain ?? 0) });
    }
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

  // 2026-12-01：主人公が自分から受けたもの（イベント・おねだり）の技は、限界の決まりを外す（combatLimit.limitBypassFor）
  onStageEnd(perf, cancelled) {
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
      this.debuffFrom = pl.noCharm ? null : pl.e;   // このあいだに付いたデバフは、その子のチャームポイントの絵の上に出す
      if (!pl.blocked && !this.defeated) this.applySkillEffects(pl);
      if (!pl.blocked && !this.defeated && pl.strike?.status) this.pressStatus(pl);   // ゆっくり押し当てられた：一時状態
      if (pl.flags?.rangedAccept && !this.defeated) this.rangedAcceptFollow(e, pl.flags.timeout);
      if (!pl.blocked && !pl.flags?.gentle && !this.defeated) this.eco.steal(e, pl.skillId);
      // （2026-11-27：盗品の闇取引は削除。装備は盗まれない）   // 盗品の闇取引：装備も盗まれる
      if (!pl.blocked && !pl.flags?.gentle && !this.defeated) onLand(this, pl);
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
    this.emit('se', { id: def.se, tx: e.tx, ty: e.ty, gain: 0.6, params: { variant: `${e.speciesId}:${skillId}` } });
    this.emit('se', { id: 'missWhoosh', tx: hero.tx, ty: hero.ty, delay: 0.2 });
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

  // 主人公を、敵から離れる向きに n マス押し飛ばす
  knockHero(e, n) {
    const hero = this.exp.hero;
    const dx = Math.sign(hero.tx - e.tx);
    const dy = Math.sign(hero.ty - e.ty);
    if (!dx && !dy) return;
    const from = this.body(hero);
    let moved = 0;
    for (let i = 0; i < n; i++) {
      const x = hero.tx + dx;
      const y = hero.ty + dy;
      if (!this.exp.map.isWalkable(x, y) || this.exp.unitAt(x, y)) break;
      if (!climbOk(this.exp.map, hero.tx, hero.ty, x, y)) break;   // 2026-12-12：段差の上へは、押し飛ばさない（下へは落ちる）
      hero.moveTo(x, y);
      moved += 1;
    }
    hero.setDir(-dx, -dy);
    if (!moved) return;
    hero.fromX = hero.tx;
    hero.fromY = hero.ty;
    this.exp.refresh();
    const to = this.body(hero);
    this.fx({ type: 'flow', from, to, shape: 'streak', colors: ['#ffffff', this.theme(e).main], count: 8, life: 0.25, spanSec: 0.1, arc: 0, wobble: 4, size: [6, 10] });
    this.fx({ type: 'burst', x: to.x, y: to.y + 36, shape: 'fluff', colors: ['#ffc2dc', '#ffe3f2'], count: 8, speed: [40, 120], size: [8, 14], life: 0.6, gravity: -20 });
  },

  // 魔力漏出で漏れた分を、まとめて回収する
  collectLeaked(e, mul) {
    const hs = this.hs;
    const run = this.conditions.run;
    const leaked = run.leaked ?? 0;
    const amount = Math.min(this.mpRoom(), this.afterglowCut(Math.round(leaked * mul)));
    run.leaked = 0;
    const hb = this.body(this.exp.hero);
    const eb = this.body(e);
    const theme = this.theme(e);
    if (amount <= 0) {
      this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 30, text: '回収するものがありませんね', color: theme.glow, size: 18 });
      return;
    }
    hs.mp -= amount;
    this.gainDrainExperience(e, amount);
    this.emit('log', 'manaCollected', { name: e.name, amount });
    // まわりに散った魔力が、すべてメイドの手元へ吸い寄せられる
    this.fx({ type: 'swirl', x: eb.x, y: eb.y - 20, shapes: ['dot', 'heart'], colors: ['#c9a6ff', theme.main, '#ffffff'], count: 24, r0: 220, r1: 6, turns: 0.8, life: 0.9, size: [3, 6], glow: true });
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 20 }, to: { x: eb.x, y: eb.y - 20 }, shapes: ['dot', 'heart'], colors: ['#c9a6ff', theme.main], count: 16, life: 0.5, spanSec: 0.3, arc: 30, size: [3, 6], glow: true });
    this.fx({ type: 'damage', delay: 0.3, x: hb.x, y: this.head(this.exp.hero).y - 20, text: `我慢 -${amount}`, style: 'mp', big: true });
    this.emit('se', { id: 'girlMock', gain: 0.8, params: { k: 0.5 } });   // 2026-12-07：音の足りなかった場面
    this.fx({ type: 'callout', delay: 0.5, x: eb.x, y: this.head(e).y - 34, text: '回収完了です', color: theme.main, size: 22 });
  },

  // 主人公のまわりに罠を仕掛ける（踏むと転倒して体勢を崩す）
  placeTraps(e, n) {
    const T = this.B.traps;
    const hero = this.exp.hero;
    const traps = (this.exp.traps ??= []);
    const cells = [];
    for (let dy = -T.radius; dy <= T.radius; dy++) {
      for (let dx = -T.radius; dx <= T.radius; dx++) {
        const x = hero.tx + dx;
        const y = hero.ty + dy;
        if ((!dx && !dy) || !this.exp.map.isWalkable(x, y) || this.exp.unitAt(x, y)) continue;
        if (traps.some((t) => t.x === x && t.y === y)) continue;
        cells.push({ x, y });
      }
    }
    const theme = this.theme(e);
    let placed = 0;
    for (let i = 0; i < n && cells.length && traps.length < T.max; i++) {
      const c = cells.splice(Math.floor(Math.random() * cells.length), 1)[0];
      traps.push({ x: c.x, y: c.y, species: e.speciesId, turns: T.lifeTurns, color: theme.main });
      const p = this.body({ tx: c.x, ty: c.y });
      this.fx({ type: 'glyph', delay: 0.15 * i, x: p.x, y: p.y + 42, style: 'heart', color: theme.main, sub: theme.sub, r: 30, life: 0.8 });
      placed += 1;
    }
    if (placed) this.emit('log', 'trapsSet', { name: e.name, count: placed });
  },

  // 罠を踏んだ
  triggerTrap(trap) {
    const T = this.B.traps;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const owner = this.exp.units.find((u) => u.kind === 'enemy' && u.speciesId === trap.species) ?? null;
    this.emit('se', { id: 'trapSpring', tx: hero.tx, ty: hero.ty });
    this.emit('log', 'trapTriggered', {});
    this.fx({ type: 'glyph', x: hb.x, y: hb.y + 42, style: 'heart', color: trap.color, sub: '#ffffff', r: 50, life: 0.7, spin: 4 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y + 20, shapes: ['heart', 'heartLine'], colors: [trap.color, '#ffd6ec'], count: 16, speed: [120, 260], size: [5, 9], life: 0.7, angle: -Math.PI / 2, spread: Math.PI });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 30, text: 'ひっかかった♡', color: trap.color, size: 30, wobble: 0.12 });
    this.fx({ type: 'shake', power: 0.6 });
    this.emit('anim', { unit: hero, tag: 'hit' });

    this.handleEvents(this.conditions.gain('trapHabit', T.condGain, { floorKey: this.floorKey() }), owner, 'footTrap');
    this.handleEvents(this.conditions.addStatus('offBalance', 2), owner, 'footTrap');
    this.handleEvents(this.conditions.addStatus('tripped', 1), owner, 'footTrap');
    this.emit('persist');
  },

  // 主人公の隣（前後左右）の、敵にいちばん近い空きマスへ一気に詰める（charge: 突進の見た目）
  pullToward(e, charge = false) {
    const hero = this.exp.hero;
    if (Math.abs(e.tx - hero.tx) + Math.abs(e.ty - hero.ty) <= 1 && this.bindReachOk?.(e) !== false) return;
    // 2026-12-12：高台の上と下（主人公に届かないマス）には、詰めない
    const spots = [[0, -1], [1, 0], [0, 1], [-1, 0]]
      .map(([dx, dy]) => ({ x: hero.tx + dx, y: hero.ty + dy }))
      .filter(({ x, y }) => this.exp.map.isWalkable(x, y) && !this.exp.unitAt(x, y) && reachOk(this.exp.map, hero.tx, hero.ty, x, y))
      .sort((a, b) => chebyshev(a.x, a.y, e.tx, e.ty) - chebyshev(b.x, b.y, e.tx, e.ty));
    if (!spots.length) return;
    const from = this.body(e);
    e.moveTo(spots[0].x, spots[0].y);
    e.fromX = e.tx;
    e.fromY = e.ty;
    const to = this.body(e);
    const theme = this.theme(e);
    this.fx({ type: 'flow', from, to, shape: 'streak', colors: [theme.main, theme.glow], count: charge ? 22 : 10, life: 0.25, spanSec: 0.12, arc: 0, wobble: charge ? 14 : 6, size: charge ? [8, 14] : [6, 10], glow: true });
    if (charge) this.fx({ type: 'burst', x: from.x, y: from.y + 36, shape: 'fluff', colors: ['#ffc2dc', '#ffe3f2'], count: 10, speed: [60, 160], size: [10, 16], life: 0.6, gravity: -20 });
    this.fx({ type: 'burst', x: to.x, y: to.y + 30, shapes: ['heart', 'heartLine'], colors: [theme.main, theme.glow], count: 8, speed: [60, 140], size: [5, 8], life: 0.5 });
    this.exp.refresh();
  },

  // 力比べ。勝てば押し返して、相手を1ターンひるませる
  rollContest(e) {
    const { B, hs } = this;
    const c = B.contest;
    let chance = c.base + (1 - e.level) * c.perLevel;   // 主人公のレベルは見ない
    if (this.conditions.has('offBalance')) chance -= c.offBalancePenalty;
    chance -= this.conditions.value('hipPressure') * c.perGauge;
    const win = Math.random() < clamp(chance, c.min, c.max);
    if (!win) {
      this.emit('log', 'contestLose', { name: e.name });
      return false;
    }
    const hero = this.exp.hero;
    const x = e.tx + Math.sign(e.tx - hero.tx);
    const y = e.ty + Math.sign(e.ty - hero.ty);
    if (this.exp.map.isWalkable(x, y) && !this.exp.unitAt(x, y) && climbOk(this.exp.map, e.tx, e.ty, x, y)) e.moveTo(x, y);   // 2026-12-12：段差の上へは、押し返せない
    e.stunTurns = 1;
    this.emit('log', 'contestWin', { name: e.name });
    this.handleEvents(this.conditions.recordResist('hipPressure'), e, 'foxPushContest');
    return true;
  },

  /** 技を当てた子のチャームポイントの絵の上に出す印（main.js が絵の位置へ動かし、絵を少し長く残す）。絵が無ければ、いつもの所 */
  debuffAnchor() {
    const e = this.debuffFrom;
    return e ? { drain: e.id, hold: true } : {};
  },

  // 蓄積デバフ・状態・進化のイベントを、ログ・音・演出にする
  handleEvents(events, e, skillId) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hh = this.head(hero);
    for (const ev of events ?? []) {
      const cond = CONDITIONS[ev.id];
      switch (ev.kind) {
        case 'condWarn':
          this.emit('log', 'condWarn', { cond: cond.name, hint: cond.hint });
          this.emit('se', { id: 'conditionWarn', delay: 0.1 });
          this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: hh.y - 46, text: `${cond.name} 前兆`, color: cond.color, size: 22, ...this.debuffAnchor() });
          this.fx({ type: 'ring', delay: 0.1, x: hb.x, y: hb.y, r: 60, color: cond.color, width: 3, alpha: 0.6 });
          break;
        case 'condOnset':
          this.emit('log', 'condOnset', { cond: cond.name });
          this.later(0.4, () => this.chainOnset(ev.id));   // 連鎖発症：ほかの子の蓄積ゲージも溜まる
          this.emit('se', { id: 'conditionOnset', delay: 0.1 });
          this.fx({ type: 'swirl', delay: 0.1, x: hb.x, y: hb.y - 10, shape: 'heartLine', colors: [cond.color, '#ffffff'], count: 10, r0: 30, r1: 90, turns: 0.6, life: 0.9, size: [7, 11] });
          this.fx({ type: 'wash', delay: 0.1, color: cond.color, alpha: 0.22, life: 1.0 });
          this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hh.y - 46, text: `${cond.name} 発症`, color: cond.color, size: 28, ...this.debuffAnchor() });
          break;
        case 'condDanger':
          this.emit('log', 'condDanger', { cond: cond.name });
          this.emit('se', { id: 'conditionDanger', delay: 0.2 });
          if (e && this.exp.units.includes(e)) this.speak(e, sceneLineFor(e.speciesId, 'danger'));
          this.fx({ type: 'wash', delay: 0.2, color: cond.color, alpha: 0.3, mode: 'full', life: 1.2 });
          break;
        case 'condMax':
          if (!e) break;
          this.handleEvents(recordEvoProgress(this.p, e.speciesId, skillId, SKILL_DEFS[skillId], 'debuff_max'), e, skillId);
          break;
        case 'condPermanent':
          this.emit('log', ev.stage >= 5 ? 'condStage5' : 'condPermanent', { cond: cond.name, stage: PERMANENT_STAGE_NAMES[ev.stage], special: STAGE5_NAMES[ev.id] ?? '' });
          this.deepenDebuff(`cond:${ev.id}`, condStageLabel(ev.id, ev.stage));
          if (ev.stage >= 5) this.stage5Fx(ev.id, e);
          this.emit('se', { id: 'conditionPermanent', delay: 0.3 });
          this.fx({ type: 'flash', delay: 0.3, color: cond.color, alpha: 0.35, life: 0.5 });
          this.fx({ type: 'glyph', delay: 0.3, x: hb.x, y: hb.y + 42, style: 'heart', color: cond.color, sub: '#ffffff', r: 80, life: 1.8 });
          break;
        case 'condRecoverProgress':
          this.emit('log', 'condRecoverProgress', { cond: cond.name, progress: ev.progress, need: ev.need });
          break;
        case 'condRecover':
          this.emit('log', 'condRecover', { cond: cond.name, stage: PERMANENT_STAGE_NAMES[ev.stage] || 'なし' });
          this.emit('se', { id: 'conditionRecover' });
          this.fx({ type: 'sparkle', x: hb.x, y: hh.y, color: RESIST_COLORS.main });
          break;
        case 'statusAdd': {
          const st = STATUSES[ev.id];
          this.emit('log', 'statusAdd', { status: st.name, turns: ev.turns });
          if (Date.now() - (this.statusSeAt ?? 0) > 1200) { this.statusSeAt = Date.now(); this.emit('se', { id: 'statusAfflict', delay: 0.3, gain: 0.8 }); }   // 2026-12-11：状態異常が付いた音（前は無音。core/lossSynth.js）
          this.fx({ type: 'callout', delay: 0.35, x: hb.x, y: hh.y - 70, text: st.name, color: st.color, size: 22, ...this.debuffAnchor() });
          if (st.mult?.attack < 1 && e?.kind === 'enemy') {   // 攻撃力を下げる状態（脱力）：攻撃力のゲージを搾り取る演出（2026-12-12。ui/statSqueezeFx.js）
            const part = SKILL_DEFS[skillId]?.attr && SKILL_DEFS[skillId].attr !== 'all' ? SKILL_DEFS[skillId].attr : ENEMIES_BY_ID[e.speciesId]?.attr;
            const tier = st.mult.attack <= 0.6 ? 'big' : st.mult.attack <= 0.8 ? 'mid' : 'small';   // 下がり方で、大・中・小（2026-12-13）
            this.emit('statSqueeze', { kind: 'atk', part, before: 1, after: st.mult.attack, by: e, tier });
          }
          // 行動を失う状態：拘束中・絶頂中に付いた分は、解放後のターンへ持ち越さない
          if (ev.stun && !this.bound && !this.climax.isClimax()) this.stunTurns += ev.stun;
          break;
        }
        case 'statusLeak': {
          const hs = this.hs;
          const leak = Math.min(this.mpRoom(), this.afterglowCut(Math.max(1, Math.round(this.B.battle.mpDrainBase * ev.rate))));
          if (leak <= 0) break;
          hs.mp -= leak;
          this.conditions.run.leaked = (this.conditions.run.leaked ?? 0) + leak;
          this.fx({ type: 'damage', x: hb.x, y: hh.y - 30, text: `我慢 -${leak}`, style: 'mp' });
          this.fx({ type: 'burst', x: hb.x, y: hb.y - 10, shapes: ['heart', 'dot'], colors: ['#c08bff', '#ffc6e2'],
            count: 6, speed: [30, 80], size: [3, 6], life: 0.9, gravity: 140 });
          break;
        }
        case 'statusEnd':
          this.emit('log', 'statusEnd', { status: STATUSES[ev.id]?.name ?? ev.id });
          break;
        case 'skillEvolved': {
          const unit = e && e.speciesId === ev.raceId ? e : null;
          this.emit('log', 'skillEvolved', { name: ENEMIES_BY_ID[ev.raceId]?.name ?? ev.raceId, skill: this.skillLabel(ev.skillId) });
          this.emit('se', { id: 'skillEvolve', tx: unit?.tx, ty: unit?.ty, delay: 0.3 });
          const line = sceneLineFor(ev.raceId, 'evolved');
          if (unit) {
            this.celebrateEnemy(unit, '技が進化！');
            if (line) this.speak(unit, line);
          }
          break;
        }
        default:
          break;
      }
    }
  },

  useSkill(e, skillId, ctx) {
    const { B, p } = this;
    const def = SKILL_DEFS[skillId];
    if (!def) return;
    // おかわりの誘いの最中は、ほかの子の技は届かない（構えていた技も取りやめる）
    if (this.encore && e !== this.encore.unit) return;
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
    // 選択肢の結果と、演出の条件（台本の when）
    const answer = ctx?.choiceAnswer ?? null;
    const flags = {
      evolved: isEvolved(p, e.speciesId, skillId),
      accepted: answer === 'accept' || answer === 'timeout',
      timeout: answer === 'timeout',
      resisted: answer === 'resist',
      careless: this.conditions.has('careless')
    };
    if (this.girlHook?.('skillGate', e, skillId, flags) === false) return;   // 女の子ごとのしくみ（お尻シーフのイベント：断られたら、やめる）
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
        this.missSkill(e, skillId, flags.resisted);
        return;
      }
      if (flags.resisted) this.emit('log', 'choiceBlocked', { name: e.name });
    }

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

    // 離れた所からの誘惑を受け入れた：自分から、あの子の胸の中へ歩いていく
    const RA = B.temptation.rangedAccept;
    flags.deliberate = Boolean(ctx?.deliberate);
    flags.rangedAccept = Boolean(flags.accepted && !flags.deliberate && def.category === 'special' && !def.pull && !def.chargeBind
      && chebyshev(e.tx, e.ty, this.exp.hero.tx, this.exp.hero.ty) > 1);
    // にじり寄る技：主人公の隣まで一気に詰める
    if (def.pull || def.chargeBind) this.pullToward(e, def.chargeBind);
    if (def.blink && !blocked) this.blinkBehind(e);                     // すり抜け：背中側へ回り込む
    if (def.pullHero && !blocked) this.pullHeroToward(e, def.pullHero);   // 引き寄せ
    // 最初は無害な技：蓄積デバフが発症するか、技が進化するまでは被害を出さない
    flags.gentle = Boolean(def.gentle && !flags.evolved && !flags.rangedAccept
      && (!def.cond || this.conditions.value(def.cond.id) < B.conditioning.onsetAt));
    flags.countdown = Boolean(def.countdown);
    const heroBack = this.exp.hero.dir;
    flags.backstab = (e.tx - this.exp.hero.tx) * heroBack.dx + (e.ty - this.exp.hero.ty) * heroBack.dy < 0;
    const showCharm = this.skillShowsCharm?.(skillId) ?? true;   // 技の種類（2026-12-01。data/skillKinds.js）：結界の技は、チャームポイントの絵を出さない
    if (flags.backstab && !blocked && showCharm && !ownFxOf(skillId) && this.backAttackFx(e, skillId, attr)) crit = true;
    if (ctx?.lure && !crit) crit = this.requestFlashback('strong', e, attr, `lure:${skillId}:${fbN}`);   // 自分から食らいに行った
    flags.critical = Boolean(crit && !blocked);
    // 必殺技が当たった：その子のチャームポイントで、直接責められる（わからせぱふぱふ：胸で、ぽよんぽよん）。台本は下で作り直す
    const strike = !blocked && (showCharm || ownFxOf(skillId)) && def.category === 'special' && attr && attr !== 'all' && !this.bound ? this.strikePlan(skillId, Boolean(crit), e) : null;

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
    const powerMul = (flags.evolved ? B.skillEvolution.powerMul : 1) * bondMul * (flags.rangedAccept ? RA.drainMul : 1);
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
    // 治療と吸精（看護師）：吸う前に、MP を回復させる（選択肢の技は、受け入れたときだけ）
    if (def.mpHeal && !blocked && (!def.acceptStatus || flags.accepted)) {
      const healed = this.mpHealBy(e, def.mpHeal);
      if (def.loan && healed > 0) this.openLoan(e, healed, def.loan);   // 貸し付け：あとで取り立てる
    }
    let stage = normalizeStage(SKILL_STAGES[skillId], def.category, B.stage);
    if (ctx?.preFlashed) stage = { ...stage, flashSec: 0 };
    if (ctx?.finisher) stage = finisherStage(stage, ctx.finisher);   // 必殺技：その子ならではの攻撃回数と間隔
    if (strike) stage = this.strikeStage(stage, strike, attr, def.se);   // チャームポイントで直接：演出がそのまま攻撃（拍 = 攻撃回数）
    if (LAYERED_KISS[skillId]) stage = { ...stage, se: (stage.se ?? []).filter((c) => !KISS_SE.has(c.id)) };
    if (charge) stage = { ...stage, flashSec: stage.flashSec + charge.sec };   // 溜めの時間（演出の頭に足す。当たるのはそのあと）   // 重ねたキスの音（2026-11-28）：台本のキスの音のかわりに、当たるたびに鳴らす
    // 焦らし：予告で「焦らし」（受けても果てない）と出た技は、実際にも果てさせない（MP をとどめの線より上に残す）
    const forcedEdge = this.girlHook?.('edgeMode', e, skillId);   // 女の子のしくみ（イベントの 1・2 回目は焦らし、最後で果てる）
    const edge = def.category !== 'bind' && !this.bound && (forcedEdge ?? (!def.noEdge && (this.isEdgeSkill(e, skillId) || Boolean(this.sigEdgeHolding?.(e)))));   // noEdge：焦らさない技（お尻シーフのハメハメ）
    // 焦らしの技のあいだは、その子のほかの吸い上げ（仕掛け・宣言・じゃれつきなど）でも果てさせない（このターンだけ）
    this.edgeHold = edge ? { owner: e.id, turn: this.exp.turnCount } : (this.edgeHold?.owner === e.id ? null : this.edgeHold);
    this.director.start({
      stage,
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
