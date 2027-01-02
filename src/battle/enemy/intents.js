// File: src/battle/enemy/intents.js
// 敵の予告：階の全員の予告を組む、技を選ぶ、とどめを狙う、技をためはじめる
import { evOutsider } from '../girls/girlEvent.js';
import { chebyshev } from '../../dungeon/gridMath.js';
import { enemyLevelMpMul as mpLvMul } from '../drainLevel.js';
import { SKILL_DEFS } from '../../data/skills.js';
import { isIndirect } from '../../data/indirectSkills.js';
import { tasteCfg, tasteOf } from '../../data/expTaste.js';
import { hasAbility } from '../combatAdventurer.js';
import { ambushWaiting } from '../enemyStyle.js';
import { pickWeighted, applyLearning, markTier, getMarkScore } from '../learning.js';
import { weakStageTo } from '../weakness.js';
import { reachOk } from '../../dungeon/levels.js';
import { pick } from '../../core/util.js';
import { bindTag } from '../combatShared.js';
import { SKILL_STAGES } from '../../data/skillStages.js';
import { windupLineFor } from '../../data/enemyDialogue.js';
import { normalizeStage } from '../skillStage.js';

export const enemyIntentMethods = {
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
    this.domainPlanStart();    // 蜜室：この番に、予告を出す子を 1 人だけ（2026-12-30。combatDomainMulti.js）
    if (this.domainNext) plan.leaders.add(this.domainNext.id);   // その子を、ほかの子の連携の相方に選ばない
    for (const u of this.exp.units) if (u.kind === 'enemy' && this.stillIntent(u)) plan.leaders.add(u.id);   // 動けない・襲ってこない子も
    this.duetPlan?.(plan);   // 水の都の「重ね看板」：近くにそろっている組を、1 ターンに 1 つまで（2026-12-30。combatLagoonDuo.js）
    this.brainPlanStart?.();   // 女の子の AI：この番の場面・拘束を予告した数（2026-12-02。combatBrain.js）
    for (const e of this.exp.units) {
      if (e.kind !== 'enemy' || e.intent?.duet) continue;
      if (this.bound || this.defeated || e.hp <= 0 || e.bonding || e.dormant || e.seated || !this.exp.map.isVisible(e.tx, e.ty)) continue;   // 繁華街：眠っている・踊っている・座っている子は、予告しない
      if (evOutsider(this, e)) continue;   // ほかの子のイベントの最中：予告もしない
      if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > B.intent.maxDist) continue;
      if (plan.partners.has(e.id)) continue;   // ほかの子の連携に入っている（あとで「連携待ち」）
      // 2026-11-30：耳に吸い付いている子・封印の印で封じられた子は、技を予告しない（実際に、技を使わない）
      if (this.earLockActs?.(e)) { e.intent = { kind: 'idle', label: '耳に吸いついている', sub: '耳元から離れない（この番は、ほかのことをしない）' }; e.planned = true; continue; }
      { const st = this.girlStateIntent?.(e) ?? this.companionFallenIntent?.(e); if (st) { if (st.hold) e.npcTarget = null; e.intent = st; e.planned = true; continue; } }   // イベント・持ち逃げの最中（2026-11-30）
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
      { const dom = this.domainIntent(e); if (dom) { e.intent = dom; e.planned = true; continue; } }   // 蜜室を開く・重ねる・奪い合う（2026-12-30）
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
      if (this.kitRooted(e) && ['move', 'spillPick', undefined].includes(e.intent?.kind)) e.intent = { kind: 'idle', label: 'おめかし中', sub: 'この番は、歩かない' };   // 着せかえの令嬢の相手（2026-12-30。combatLagoon.js）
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
      if (p && !p.pendingSkill && !e.intent.duet) p.intent = { kind: 'comboPartner', partnerId: e.id, comboName: e.intent.comboName };   // duet：重ね看板の相方の札は、もう出してある
    }
    this.tacticSync?.();   // 相方の札で予告が変わった子の手を取り消す（2026-11-30）
    this.herdPlan?.();     // 追い込み漁：予告が「接近」の子だけ、回り込む（2026-11-30。combatSpite.js）
    this.comboMovePlan?.();   // 組の位置取り：予告が「接近」の子のうち、組の動き方をする子の札に、その動きを書く（2026-12-10。combatGirlCombo.js）
    this.ringPlan?.();     // ハーレムの輪：閉じかけたら、すきまを埋めに来る（2026-12-03。combatLossEvents.js）
    this.companionBlockPlan?.();   // 通せんぼ：仲間が捕まっていると、あいだをふさぐ（2026-12-03。combatCompanion.js）
    this.brainPlanEnd?.();
  },

  /** その技で、勇者の MP がいくら減りそうか（見積もり。技の MP・HP の割合 × 敵のレベル × 部位の弱さ × 防御力） */
  estimateSkillMp(e, skillId) {
    const { B } = this;
    const n = B.skills[skillId] ?? {};
    const base = (n.mpRate ?? 0) + (n.hpRate ?? 0) * B.battle.hpToMpRate;
    return Math.round(B.battle.mpDrainBase * base * mpLvMul(e.level, B) * this.weakDrainMul(SKILL_DEFS[skillId]?.attr ?? null) * this.defMul({ e, skillId }));
  },

  /** 予告の印：技で果てない（MP が尽きない・とどめの線より上に残る）なら、焦らし（intent.edge） */
  markIntentEdge(e) {
    const it = e.intent;
    if (it) it.finish = Boolean(this.limitIntentFinishes?.(e, it));   // 限界のとどめ（2026-12-22）：札に「（受けると果てる）」
    if (!it?.skillId || !['special', 'tempt', 'ranged', 'ultimate', 'finisher', 'backTease'].includes(it.kind)) return;
    if (isIndirect(it.skillId)) { it.edge = false; it.toLimit = false; it.finish = false; return; }   // 直接は攻めない技（2026-12-29）：焦らしも、限界も無い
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
    if (isIndirect(skillId)) return false;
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
    this.fx({ type: 'callout', se: ['girlClaim', 0.9, { k: 0.7 }], x: hb.x, y: this.head(hero).y - 104, text: 'とどめ♡', color: th.main, size: 30, life: 1.3, rise: 12, wobble: 0.06 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 10, shapes: ['heart', 'heart', 'heartLine'], colors: [th.main, th.glow, '#ff2d86'], count: 24, speed: [120, 280], size: [6, 12], life: 0.9, glow: true });
    this.emit('log', 'skillFinish', { name: e.name, skill: pl.skillName ?? this.skillLabel(pl.skillId, e) });
    return true;
  },

  /** 技の射程。遠間の狙い（冒険者から吸い取った能力）があれば、離れて使う技（射程 2 以上）はさらに遠くまで */
  skillRangeOf(e, skillId) {
    const r0 = this.girlHook?.('sigRange', e, skillId) ?? this.B.skills[skillId]?.range ?? 1;   // 看板の届くマスは、その子のしくみの数値（ウェブで育つ。水の都の子）
    const r = r0 + this.styleRangeAdd(e, r0);   // 間合い取り：離れて使う技の射程が伸びる
    return Math.max(this.talentRange(e, r), this.domainRange(e, r >= 2 && hasAbility(e, 'longReach') ? r + this.B.fallenAbility.longReach.rangeAdd : r));   // 自分の蜜室では、どこへでも届く（2026-12-30）・素質「離れても触れてくる」（2026-12-31）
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
    const ok = (u) => u !== e && u.kind === 'enemy' && !u.bonding && !u.npcHold && !u.pendingSkill && !this.kitBusy(u) && !this.shoreHolds(u) && u.hp > 0 && this.exp.map.isVisible(u.tx, u.ty)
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

  /** 不意打ち（声真似で振り向いた・飛び降り・偽の SOS など）で、次の番の拘束を決める。頭上の予告も「拘束」に書き換える（2026-12-12。前は古い予告のまま、別の技が出ていた） */
  armBind(e, skillId) {
    if (!e || !skillId) return;
    e.pendingSkill = { skillId, category: 'bind' };
    e.intent = { kind: 'bind', skillId, pending: true };
    e.planned = true;
    this.markIntentEdge?.(e);
  },

  prepareSkill(e, skillId, ctx) { return this.leading(e, () => this.prepareSkillNow(e, skillId, ctx)); },   // 動いてきた子は、着いてから構える（2026-12-29）

  prepareSkillNow(e, skillId, ctx) {
    const def = SKILL_DEFS[skillId];
    // 構え（予告）：技の予告のコマ（skill_tell。2026-12-08）。絵が無ければ、その技のコマで
    const motion = def.category === 'bind' ? bindTag(this.exp.hero.tx - e.tx, this.exp.hero.ty - e.ty) : 'skill_tell';
    const motionAlt = def.category === 'bind' ? undefined : def.motionAlt ?? def.motion ?? 'skill_sexyPose';
    const target = this.body(this.exp.hero);
    e.pendingSkill = { skillId, category: def.category, ctx: { ...ctx, preFlashed: true } };
    e.setDir(this.exp.hero.tx - e.tx, this.exp.hero.ty - e.ty);
    this.actedThisTurn = true;
    this.emit('anim', { unit: e, tag: motion, alt: motionAlt, skillId });
    this.emit('se', { id: def.windupSe ?? 'warning', tx: e.tx, ty: e.ty, params: { variant: `${e.speciesId}:${skillId}:windup` } });
    this.voiceTell?.(e, skillId);   // 技に重ねる音：予告（battle/skillVoice.js）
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
      lead: this.leadSec ?? 0,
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
  }
};
