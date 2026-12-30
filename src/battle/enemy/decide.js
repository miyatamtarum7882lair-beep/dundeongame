// File: src/battle/enemy/decide.js
// 敵が、番に何をするか決める（追う・待つ・技をためる・離れる）
import { evOutsider, evAssistHolding } from '../girls/girlEvent.js';
import { pickWeighted, applyLearning, getMarkScore, getRememberedSkill } from '../learning.js';
import { ENEMIES_BY_ID } from '../../data/enemies.js';
import { treeSkillsOf } from '../skillTree.js';
import { SKILL_DEFS } from '../../data/skills.js';
import { isSpillBind } from '../../data/spillSkills.js';
import { ULTIMATE_BY_RACE } from '../../data/ultimateSkills.js';
import { applyStyleWeights } from '../enemyStyle.js';
import { pick } from '../../core/util.js';
import { sceneLineFor } from '../../data/enemyDialogue.js';
import { DECO } from '../../dungeon/tiles.js';

// 敵の番の決め方（enemyDecide）：上から順に。予告を取り出す前に聞くもの・取り出したあとに聞くもの
const DECIDE_FIRST = ['decideInScene', 'spillFinaleAct', 'squeezeAct', 'tacticAct', 'decideSpill', 'decideStopped'];   // spillFinaleAct：こぼれ連鎖の大技／squeezeAct：搾り出し（combatHarvest.js）／tacticAct：運ぶ・鈴・声真似（combatTactics.js）
const DECIDE_PLANNED = ['decidePending', 'decideAnswer', 'decideUnite', 'decideMockRub', 'decideShowOff'];

export const enemyDecideMethods = {
  // ---- 敵の行動 ----
  // 戻り値: 'move'（呼び出し側で近づく）または null（行動した・何もしない）
  //   決め方は、上から順に聞いていく（DECIDE_FIRST → 予告を取り出す → DECIDE_PLANNED → くじ）。undefined＝自分の出番ではないので、次へ
  enemyDecide(e, { dist, sees, bindImmediately = false }) {
    if (this.encore) return null;   // おかわりの誘いの最中は、ほかの子は様子を見ている（誘いを邪魔しない）
    const st = { dist, sees, bindImmediately, intent: null };
    for (const step of DECIDE_FIRST) { const r = this[step]?.(e, dist); if (r !== undefined) return r; }
    // 予告していた行動（このターンで使い切る）
    st.intent = e.intent ?? null;
    e.intent = null;
    for (const step of DECIDE_PLANNED) { const r = this[step](e, st); if (r !== undefined) return r; }
    return this.decideByRoll(e, st);
  },

  /** 予告と違う技は出さない：離れていれば近づく、近ければ様子を見る */
  closeOrIdle(e, dist) {
    if (dist > 1) return 'move';
    this.enemyIdle(e);
    return null;
  },

  /** イベント・お茶会・加勢の最中 */
  decideInScene(e) {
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
    return undefined;
  },

  /** こぼれた経験値を拾いに行く */
  decideSpill(e, dist) {
    // 踏みこぼし（combatSpill.js）：予告「こぼれを拾う」なら、拾いに行く（2026-11-30）。予告していない子（見えていない など）は、これまでどおり確率で
    if (!this.bound && e.intent?.kind === 'spillPick') {
      const tile = e.intent.tile;
      e.intent = null;
      if (this.spillPickAct?.(e, tile)) return null;
      // 2026-12-12：雫がもう無い・歩けない：くじを引き直さず（予告と違う技を出さない）、様子見か、近づく
      return this.closeOrIdle(e, dist);
    } else if (!this.bound && !e.planned && this.spillSeek?.(e, dist)) {
      e.intent = null;
      return null;
    }
    return undefined;
  },

  /** 封印されている・もう動いた */
  decideStopped(e) {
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
    return undefined;
  },

  /** 構えていた技（予告のあいだに離れられたら、空振りして近づく） */
  decidePending(e, { dist }) {
    if (!e.pendingSkill) return undefined;
    const pending = e.pendingSkill;
    e.pendingSkill = null;
    const range = this.skillRangeOf(e, pending.skillId);
    if (dist > range || (pending.category === 'bind' && dist > 1)) {
      this.girlHook('skillMiss', e, pending.skillId, dist);   // 予告のあいだに離れられた（2026-12-19：ヒップドロップの空振り）
      return 'move';
    }
    if (pending.category === 'bind' && (this.escapeInvulnTurns > 0 || e.bindImmune)) return this.closeOrIdle(e, dist);   // 抜け出した直後：予告していた拘束でも、捕まえられない（2026-12-31）
    if (pending.category === 'bind') this.startBound(e, pending.skillId, pending.ctx?.preFlashed);
    else this.useSkill(e, pending.skillId, pending.ctx);
    return null;
  },

  /** 予告の答え：溜め・誘いの印・組み合わせ技・相方を待つ */
  decideAnswer(e, { intent, dist }) {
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
      return this.closeOrIdle(e, dist);
    }
    // 連携待ち：相方が始めるのを待つ（自分では攻撃しない。離れていれば近づく）
    if (intent?.kind === 'comboPartner') return dist > 1 && !intent.duet ? 'move' : null;   // 重ね看板（水の都）：寄るのは、始める子の番に、いっしょに（combatLagoonDuo.resolveDuet）
    // こすり合わせの相方：呼ばれるのを待つ（その場で、相手のほうを向いて）
    if (intent?.kind === 'mockRubPartner') {
      const mate = this.exp.units.find((u) => u.id === intent.partnerId);
      if (mate) e.setDir?.(mate.tx - e.tx, mate.ty - e.ty);
      return null;
    }
    return undefined;
  },

  /** 絆を結んだ相方との、二人の技 */
  decideUnite(e, { intent, dist }) {
    const { B } = this;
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
    if (intent?.kind === 'unite') return this.closeOrIdle(e, dist);
    return undefined;
  },

  /** 目の前で、仲間とこすり合わせてみせる */
  decideMockRub(e, { intent, dist, sees, bindImmediately }) {
    const { B } = this;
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
    return undefined;
  },

  /** 離れたところから、チャームポイントを見せつける */
  decideShowOff(e, { intent, dist, sees, bindImmediately }) {
    const { B } = this;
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
    return undefined;
  },

  /** ふつうの手：予告した手か、重みつきのくじ */
  decideByRoll(e, { intent, dist, sees, bindImmediately }) {
    const { B } = this;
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

    const skillIds = this.domainSkillIds(e, [...new Set([...def.skills, ...treeSkillsOf(p, e.speciesId, B).filter((id) => SKILL_DEFS[id]?.category === 'special')])]);   // スキルツリーで覚えた技も。蜜室の技は、ここでは選ばない（予告してから開く。combatDomainMulti.js）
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
    this.indirectWeights(e, actions);             // 分身・蜜室・結界など、直接は攻めない技は、続けて使わない（2026-12-29。combatIndirect.js）
    this.begSpamWeights?.(e, actions);   // おねだりを聞いてもらえなかった：こぼれ技の連発（2026-12-01。combatLimit.js）
    this.burstAimWeights?.(e, actions, dist);       // 暴発させる子：経験値が濃いと、軽く触れる技を狙う（combatRelease.js）
    this.aftermathWeights?.(e, actions);             // 主人公の力を溜めた子：それを使う技を狙う（combatAftermath.js）
    this.girlAllyWeights(e, actions, dist);       // ほかの子の立ち回り（メイドさんが弱点を教える など）
    this.perchWeights(e, actions);                // 吹き抜けの大広間：回廊の子は、上から撃つだけ
    this.dirWeights?.(e, actions);                // 背中に胸が当たった次のターン：拘束されやすい（combatDirection.js）
    this.spillChainWeights?.(e, actions);         // こぼれ技が連鎖しているあいだは、こぼれ技を選びやすい（combatSpill.js）
    this.schemeWeights?.(e, actions, dist);       // 意地悪な作戦：こぼれのとどめ・こぼし続ける・濃さを育てる（combatScheme.js）
    this.spiteWeights?.(e, actions);              // いちばん嫌な行動：弱い部位・我慢が少ないときの拘束・背中から（combatSpite.js）
    this.defenseWeights(e, actions);              // 守りが固いと、守りくずしの技・触れない技を選ぶ（2026-12-29。combatDefense.js）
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
  }
};
