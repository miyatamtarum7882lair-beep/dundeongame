// File: src/battle/combatBind.js
// Combat のメソッド群：拘束の開始・陣形・脱出・拘束中に触れる。combat.js から Combat.prototype へ取り込む。
import { trainEscapeMul } from './heroTrain.js';
import { ATTRS } from '../data/enemies.js';
import { DEFEAT_SKILLS } from '../data/defeatSkills.js';
import { SKILL_DEFS } from '../data/skills.js';
import { joinEffectFor } from '../data/flashbackData.js';
import { recordSkillSeen } from './learning.js';
import { getSoftness, bindersSoftness } from './softness.js';
import { calcRequiredClicks } from './escape.js';
import { enemyExpNeeded, enemyLevelUp } from './enemyStats.js';
import { expNeeded } from './damage.js';
import { BURST_MOCK } from '../data/burstMock.js';
import { loseHeroExp } from './expDrain.js';
import { SKILL_STAGES } from '../data/skillStages.js';
import { speechFor, sceneLineFor } from '../data/enemyDialogue.js';
import { CONDITIONS, STATUSES } from '../data/conditioning.js';
import { isEvolved } from './skillEvolution.js';
import { formationFor } from '../data/bindFormations.js';
import { bindSideOf } from '../dungeon/gridMath.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { conditionOfRace } from './economy.js';
import { enemyLevelDrainMul as lvMul } from './drainLevel.js';
import { softCrit } from './softness.js';
import { bindPatternFor } from '../data/bindPatterns.js';
import { bindTag, BOUND_TOUCH_LINES } from './combatShared.js';
import { heroEscapeInvulnTurns } from './heroUps.js';
import { reachOk } from '../dungeon/levels.js';

import { tentacleOf } from '../data/tentacles.js';   // 触手（2026-12-17）
import { nowSec, pickLine } from '../core/util.js';
export const bindMethods = {
  startBound(e, skillId, preFlashed = false, choiceResult = null) { return this.leading(e, () => this.startBoundNow(e, skillId, preFlashed, choiceResult)); },   // 動いてきた子は、着いてから抱きつく（2026-12-29。combatApproach.js）

  startBoundNow(e, skillId, preFlashed, choiceResult) {
    if (this.solo) return;
    if (!this.bindReachOk(e)) return;   // 2026-12-11：高台の上と下からは、拘束できない（体が届かない）
    this.later?.(0.8, () => { if (this.bound && this.exp.units.includes(e)) this.gearOnSkill?.(e, skillId); });
    this.later?.(1.0, () => { if (this.bound && this.exp.units.includes(e)) this.defBreakBySkill(e, skillId); });   // 付けられ物（2026-12-01。combatGear.js）：付ける拘束技   // その子のシーン（技で果てた）の最中は、拘束されない
    if (e.npcHold) return;   // 冒険者を吸っている子は、そちらをやめない（技の途中で冒険者に群がった子など）
    if (this.climax.blocksBinding()) {
      this.autoGuardBind(e);
      return;
    }
    if (this.bound?.spill) return;   // こぼれ拘束のあいだは、ほかの子は加われない（2026-11-29。雫を拾いに回る）
    if (this.bound) return this.addBoundBinder(e, skillId);
    if (!choiceResult && this.offerChoice(e, skillId, (result) => this.startBound(e, skillId, preFlashed, result))) return;
    // 拘束の台詞は、拘束の演出（大きな文字）と重なるので吹き出しは出さない
    if (!choiceResult) this.speak(e, sceneLineFor(e.speciesId, 'bind') ?? speechFor(e.speciesId, this.attrOf(e.speciesId)), { bubble: !SKILL_STAGES[skillId]?.bind });
    const bindAttr = SKILL_DEFS[skillId]?.attr ?? this.attrOf(e.speciesId);
    if (!preFlashed) {
      this.emitSkillName(e, skillId, 0.9);
      const body = this.body(e);
      const flashSec = this.B.stage.defaults.special.flashSec;
      this.emit('skillFlash', { x: body.x, y: body.y, attr: bindAttr, color: this.theme(e).main, sec: flashSec });
      if (this.save.settings.flashback !== 'off') this.emit('se', { id: 'skillFlash', tx: e.tx, ty: e.ty });
    }
    const dx = e.tx - this.exp.hero.tx;
    const dy = e.ty - this.exp.hero.ty;
    const heroDir = this.exp.hero.dir;
    // 体勢崩し中は、尻の拘束が背面からになる
    const isBackBind = dx * heroDir.dx + dy * heroDir.dy < 0 || this.conditions.backBind(bindAttr) || Boolean(SKILL_DEFS[skillId]?.alwaysBack);   // 背面ホールドなどは、いつも背後から
    this.clearIntents();   // 拘束前の行動予告は、もう当てにならない
    this.bound = {
      binders: [],
      isBackBind,
      elapsed: 0,
      sincePulse: 0,
      pulseTimer: Math.max(0, this.B.bound.pulseSec - this.B.bound.firstPulseDelaySec),
      idleSec: 0,
      surrenderRate: isBackBind ? this.B.bound.backSurrenderGain : 0,
      escapeProgress: 0,
      requiredClicks: 0,
      choiceDrainMul: choiceResult?.drainMul ?? 1,
      arriveAt: this.leadSec > 0 ? nowSec() + this.leadSec : 0,   // 抱きつく姿は、着いてから（combat.js の holdTag）
      answer: choiceResult?.answer ?? null   // accept：誘惑を受け入れて捕まった（絶頂のしかた「自分から」）
    };
    this.applyBindStyle(e, choiceResult);   // 戦い方の強み（どっしり・待ち伏せ・べったり・間合い取り。skillTypes.js）
    this.bound.wall = this.wallBindInfo();   // 壁際：囲める子は少ないぶん、ひとりひとりが強く吸う
    this.addBoundBinder(e, skillId, false);
    this.spillBindStart?.(e, skillId);   // こぼれ拘束（2026-11-29。combatSpill.js）：果てない・こぼれ続ける
    this.announceWallBind(e);
    this.densityBindWarn(e);   // 濃いまま捕まった：宣言される
    recordSkillSeen(this.p, e.speciesId, skillId);
    this.bound.requiredClicks = this.getRequiredClicks();
    if (choiceResult?.answer === 'accept') this.applyTemptBind(this.bound, e, Boolean(choiceResult.streak));
    // 選択肢付きの拘束を受け入れたら、その敵の蓄積デバフが進む
    const bindDef = SKILL_DEFS[skillId];
    if (choiceResult && choiceResult.answer !== 'resist' && bindDef?.cond) {
      const mulC = choiceResult.answer === 'timeout' ? this.B.temptation.timeoutCondMul : this.B.temptation.acceptCondMul;
      this.handleEvents(this.conditions.gain(bindDef.cond.id, bindDef.cond.gain * mulC, {
        floorKey: this.floorKey(), voluntary: choiceResult.answer === 'accept'
      }), e, skillId);
    }
    this.actedThisTurn = true;
    this.emit('anim', { unit: this.exp.hero, tag: 'bound' });
    this.emit('boundStart', { binder: e, skillId, isBackBind });
    this.emit('se', { id: 'bindLock', tx: e.tx, ty: e.ty, gain: 1 });   // ガチャ（2026-12-13）：捕まった
    this.growthWins?.delete('bind');   // 前の拘束の窓が残っていたら捨てる（古い強さと比べないように）
    this.growthMark?.('bind', { label: '拘束で吸われた分', color: this.theme(e).main, sids: [e.speciesId], closeIn: null });   // 2026-12-11：拘束が終わったら、吸った子がどれだけ強くなったか（combatGrowth.js）
    if (this.exp.map.domains) this.planGain('caught');   // 蜜室の中で捕まった：その子の間取りがふえる（2026-12-31。combatDomainPlan.js）
    // 気配を感じ取って集まっていた子が、そろって加わる（連携）
    if (e.sensing === 'pack') this.later(0.5, () => this.packJoin(e));
    if (!this.bound) return;   // 始まった直後に終わった（吸い尽くされて倒れた など）
    if (this.requestFlashback('bind', e, SKILL_DEFS[skillId]?.attr ?? this.attrOf(e.speciesId), isBackBind ? `${skillId}:back:${this.exp.turnCount}` : skillId)) {
      // クリティカル：この拘束は、深く吸われる（絶頂中も）
      this.bound.critical = true;
      this.bound.choiceDrainMul = (this.bound.choiceDrainMul ?? 1) * this.B.critical.bindMul;
      this.criticalFx(e, skillId);
    }
    this.emit('se', { id: SKILL_DEFS[skillId]?.se ?? 'bind', tx: e.tx, ty: e.ty });
    this.voiceCast?.(e, skillId, { at: 1.1, over: { m: 'hold' }, clear: true });   // 捕まった：衣ずれと鼓動が、すぐそばで、ゆっくり閉じる（battle/skillVoice.js）
    if (isBackBind) {
      // 背後から抱きすくめられる：最初から少し身を任せてしまう
      this.bound.surrenderRate = Math.min(1, this.bound.surrenderRate + this.B.backAttack.bindSurrender);
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'wash', color: '#7a0050', alpha: 0.35, mode: 'edge', life: 1.2, inSec: 0.05 });
      this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(this.exp.hero).y - 100, text: '背後から、抱きすくめられた……', color: this.theme(e).main, size: 26, life: 1.8, rise: 10 });
      this.fx({ type: 'swirl', x: hb.x, y: hb.y - 10, shapes: ['ribbon', 'heartLine', 'heart'], colors: [this.theme(e).main, '#7a0050', '#ffd6ec'], count: 22, r0: 110, r1: 10, turns: -1.4, life: 1.0, size: [5, 10], glow: true });
      this.emit('se', { id: 'backAttack', tx: e.tx, ty: e.ty });
    }
    this.girlHook('bindStart', e, skillId);   // 女の子ごとのしくみ
    this.refBindStart?.(e, skillId);   // 慣れきった子・スイッチ・捕食中（2026-12-12。combatRefTricks.js）
    this.webCoreBindStart?.(e);   // 魔性の力：見物・貢がせ（2026-12-01）
    if (this.mocked?.() && this.bound) this.later(0.6, () => { if (this.bound && this.exp.units.includes(e)) this.speak(e, pickLine(BURST_MOCK.bind)); });   // なめられ：わざと優しく
    this.bindEffect(e, skillId, false);
    this.fx({ type: 'tint', delay: 0.15 });
    this.emit('persist');
  },

  /** 主人公に、体が届くか（2026-12-11）：となり合っていて、高さの上で触れ合える（dungeon/levels.js の reachOk）。離れている子は、ここでは止めない（引き寄せる技など） */
  bindReachOk(e) {
    const hero = this.exp?.hero;
    const map = this.exp?.map;
    if (!hero || !map || !e) return true;
    if (Math.max(Math.abs(e.tx - hero.tx), Math.abs(e.ty - hero.ty)) > 1) return true;
    return reachOk(map, e.tx, e.ty, hero.tx, hero.ty);
  },

  addBoundBinder(e, skillId, pushBack = true, attrOverride = null) { return this.leading(e, () => this.addBinderNow(e, skillId, pushBack, attrOverride)); },

  addBinderNow(e, skillId, pushBack, attrOverride) {
    if (this.bound?.spill && !this.bound.binders.some((b) => b.unit === e)) return;   // こぼれ拘束は、ひとりきり（2026-11-29）
    const bound = this.bound;
    if (!bound || bound.binders.length >= this.B.bound.maxBinders) return false;
    if (bound.binders.some((b) => b.unit === e)) return false;
    if (e.npcHold) return false;
    if (!this.bindReachOk(e)) return false;   // 2026-12-11：高さの上で触れ合えない子は、加われない   // 冒険者を吸っている子は、そちらをやめない
    const skill = SKILL_DEFS[skillId];
    const ratio = bound.requiredClicks ? bound.escapeProgress / bound.requiredClicks : 0;
    const attr = attrOverride ?? skill.attr ?? this.attrOf(e.speciesId);
    bound.binders.push({ unit: e, skillId, attr });
    this.growthAddSid?.('bind', e.speciesId);
    // 拘束攻撃を受けるたびに、その子専用の蓄積デバフ（→ 永続段階）が進む
    this.bindCondGain(e, skillId, this.B.conditioning.bindHitGain);
    e.setDir(this.exp.hero.tx - e.tx, this.exp.hero.ty - e.ty);
    this.emit('anim', { unit: e, tag: bindTag(this.exp.hero.tx - e.tx, this.exp.hero.ty - e.ty) });
    bound.requiredClicks = this.getRequiredClicks();
    if (pushBack) {
      bound.escapeProgress = Math.max(
        0,
        Math.min(bound.requiredClicks, ratio * bound.requiredClicks - this.B.bound.unitePushback * bound.requiredClicks)
      );
      this.emit('log', 'uniteJoin', { name: e.name });
      const effect = joinEffectFor(attr);
      this.emit('se', {
        id: effect?.se ?? 'unite',
        tx: e.tx,
        ty: e.ty,
        gain: effect?.gain ?? 1
      });
      this.emit('se', { id: 'bindJoin', tx: e.tx, ty: e.ty });
      this.voiceCast?.(e, skillId, { at: 0.9, over: { m: 'hold' }, gain: 0.8, clear: true });   // 加わった子の音が、重なる
      this.joinEffect(e, bound.binders.length);
      this.bindEffect(e, skillId, false);
      if (Math.random() < this.B.bound.joinSkillChance) {
        this.emitSkillName(e, skillId, 1.2);
        const me = bound.binders.find((b) => b.unit === e);
        const P = bindPatternFor(skillId, attr);
        this.later(0.5, () => { if (this.bound?.binders.includes(me)) this.binderPulse(me, P, Math.max(P.everySec, 1.2) * this.B.bound.joinSkillMul); });
      }
      this.emit('boundChanged', { binders: bound.binders.map((b) => b.unit) });
      this.climax.extend();
    }
    this.updateFormation();
    this.updateCharmTier();
    return true;
  },

  // 別の敵が拘束に加わったときの演出。人数が増えるほど派手になる
  joinEffect(e, count) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hh = this.head(hero);
    const theme = this.theme(e);
    const k = Math.min(1, (count - 1) / 3);
    this.fx({ type: 'flow', from: this.head(e), to: { x: hb.x, y: hb.y - 16 }, shapes: ['heart', 'heart', 'heartLine'],
      colors: [theme.main, theme.glow, theme.accent], count: 14, life: 0.45, spanSec: 0.3, arc: 30, size: [6, 10], glow: true });
    this.fx({ type: 'speedLines', delay: 0.15, x: hb.x, y: hb.y, color: theme.main, count: 40 + 20 * k, alpha: 0.5 });
    this.fx({ type: 'flash', delay: 0.15, color: theme.main, alpha: 0.2 + 0.2 * k });
    this.fx({ type: 'ring', delay: 0.15, x: hb.x, y: hb.y + 40, r: 90 + 30 * k, squash: 0.45, color: theme.main, width: 7, alpha: 0.75, life: 0.5 });
    this.fx({ type: 'burst', delay: 0.18, x: hb.x, y: hb.y - 10, shapes: ['heart', 'heartLine'], colors: [theme.main, theme.glow, '#ff2d86'],
      count: 16 + 14 * k, speed: [120, 300], size: [6, 12], life: 0.8, glow: true });
    this.fx({ type: 'shake', delay: 0.15, power: 0.6 + 0.6 * k });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hh.y - 40, text: `追加拘束！ ×${count}`, color: theme.main, size: 30 + 8 * k, wobble: 0.1 });
    this.fx({ type: 'callout', delay: 0.45, x: this.body(e).x, y: this.head(e).y - 30, text: `${e.name}も♡`, color: theme.glow, size: 20 });
    this.emit('drainPulse', { strength: 1, delay: 0.15 });
  },

  // 主人公から見た、拘束している敵の向き
  binderSides() {
    const hero = this.exp.hero;
    return (this.bound?.binders ?? []).map(({ unit }) => bindSideOf(unit.tx - hero.tx, unit.ty - hero.ty, hero.dir));
  },

  /**
   * 搾り取り・濃さのぴゅっぴゅの演出で、どの子の部位で見せるか（2026-12-13）：
   *   正面の子 → いなければ後ろ → 横（左・右）の順。その子のチャームポイント（しっぽのある召喚の子は、しっぽ）
   *   拘束されていなければ、その子のシーンの主役。だれもいなければ null
   */
  squeezeLead() {
    const hero = this.exp?.hero;
    const binders = (this.bound?.binders ?? []).map((b) => b.unit).filter((u) => u && u.kind === 'enemy' && this.exp.units.includes(u));
    let unit = null;
    if (binders.length && hero) {
      const rank = { front: 0, back: 1, left: 2, right: 2 };
      unit = [...binders].sort((a, b) => rank[bindSideOf(a.tx - hero.tx, a.ty - hero.ty, hero.dir)] - rank[bindSideOf(b.tx - hero.tx, b.ty - hero.ty, hero.dir)])[0];
    } else unit = this.solo?.units?.[0] ?? null;
    if (!unit) return null;
    const tail = tentacleOf(unit.speciesId);
    const part = charmAttrsOf(unit.speciesId)?.[0] ?? this.attrOf?.(unit.speciesId) ?? 'bust';
    return { unit, part: ATTRS[part] && part !== 'all' ? part : 'bust', tail, binders: binders.length };
  },

  // 複数方向からの拘束の陣形を求め直す。新しく成立した陣形は演出で知らせる
  updateFormation() {
    const bound = this.bound;
    if (!bound) return;
    const before = new Set(bound.formation?.ids ?? []);
    bound.formation = formationFor(this.binderSides());
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hh = this.head(hero);
    bound.formation.active.forEach((f, i) => {
      if (before.has(f.id)) return;
      const d = 0.5 + i * 0.35;
      this.emit('log', 'formationOn', { name: f.name, desc: f.desc });
      this.emit('se', { id: 'formationOn', delay: d });
      this.fx({ type: 'callout', delay: d, x: hb.x, y: hh.y - 80, text: `【${f.name}】`, color: f.color, size: 30, wobble: 0.06, life: 1.6 });
      this.fx({ type: 'wash', delay: d, color: f.color, alpha: 0.3, life: 1.0 });
      this.fx({ type: 'swirl', delay: d, x: hb.x, y: hb.y - 10, shapes: ['heart', 'heartLine'], colors: [f.color, '#ffd6ec'],
        count: 16, r0: 130, r1: 30, turns: 1.2, life: 0.9, size: [6, 10], glow: true });
      const sides = this.binderSides();
      for (const [side, line] of Object.entries(f.lines ?? {})) {
        const i = sides.indexOf(side);
        if (i >= 0) this.later(d + 0.3, () => { const u = this.bound?.binders[i]?.unit; if (u) this.speak(u, line); });
      }
      if (f.chorus) {
        this.fx({ type: 'callout', delay: d + 0.6, x: hb.x, y: hh.y - 120, text: f.chorus, color: f.color, size: 34, wobble: 0.08, life: 2.0 });
        this.emit('log', 'formationChorus', { line: f.chorus });
      }
    });
    if (before.size !== bound.formation.ids.length || bound.formation.ids.some((id) => !before.has(id))) {
      this.refreshBoundRequirement();
    }
    this.emit('bindFormation', { formation: bound.formation });
  },

  bindEffect(e, skillId, pulse = false) {
    // 台本に拘束の演出があれば、そちらを使う
    const custom = SKILL_STAGES[skillId]?.bind?.[pulse ? 'pulse' : 'start'];
    if (custom) {
      this.runCueList(e, custom, pulse ? 'hit' : 'start', { evolved: isEvolved(this.p, e.speciesId, skillId) });
      return;
    }
    const hero = this.exp.hero;
    const body = this.body(hero);
    const head = this.head(hero);
    const dx = Math.sign(e.tx - hero.tx);
    const dy = Math.sign(e.ty - hero.ty);
    const attr = SKILL_DEFS[skillId]?.attr ?? this.attrOf(e.speciesId);
    const scale = pulse ? 0.72 : 1;
    if (attr === 'mouth') {
      this.fx({ type: 'kiss', x: body.x + dx * 16, y: head.y + 8 + dy * 8, dx, dy });
    } else if (attr === 'bust') {
      this.fx({ type: pulse ? 'hearts' : 'bindHeartWave', x: body.x, y: body.y - 22, count: 5, size: scale, color: '#ff9dcc' });
      if (!pulse) this.fx({ type: 'impact', x: body.x, y: body.y - 20, size: 38 });
    } else if (attr === 'hip') {
      this.fx({ type: 'slash', x: body.x, y: body.y + 8, dx: dx || 1, dy: dy || 0 });
      if (!pulse) this.fx({ type: 'ring', x: body.x, y: body.y + 8, r: 42 });
    } else if (skillId === 'footStomp') {
      this.fx({ type: 'impact', x: body.x, y: body.y + 34, size: 42 });
      this.fx({ type: 'shake', power: pulse ? 0.35 : 0.7 });
    } else {
      this.fx({ type: 'sparkle', x: body.x, y: body.y + 34, color: '#ffe38a' });
    }
  },

  refreshBoundRequirement() {
    const bound = this.bound;
    if (!bound) return;
    const ratio = bound.requiredClicks ? bound.escapeProgress / bound.requiredClicks : 0;
    bound.requiredClicks = this.getRequiredClicks();
    bound.escapeProgress = Math.min(bound.requiredClicks, ratio * bound.requiredClicks);
  },

  getRequiredClicks() {
    const bound = this.bound;
    const binders = bound.binders;
    const first = binders[0];
    const res = this.eco.resistanceOf(first.attr, { forEscape: true });
    const softness = bindersSoftness(
      binders.map(({ unit, attr }) => ({ raceId: unit.speciesId, attr })),
      this.B,
      this.p
    );
    const unite = this.B.escape.uniteCoef[Math.min(binders.length, this.B.escape.uniteCoef.length) - 1];
    const base = calcRequiredClicks({
      unite,
      resCoef: res < 0 ? 1 + Math.max(0, -Math.max(res, this.B.resist.escapeFloor ?? this.B.resist.floor)) / 100 * 0.5 : 1 - res / 100 * 0.25,   // 脱出のクリック数は -80 までで頭打ち。プラスの耐性は、+100 で ×0.75（2026-12-12）
      yieldCoef: 1 / (1 - 0.35 * bound.surrenderRate),
      softEscapeMul: softness.escapeMul,
      isBackBind: bound.isBackBind
    }, this.B);
    // 一時状態（油断・誘惑受容など）と、発症中の蓄積デバフで脱出しにくくなる
    const condMul = this.conditions.mult('escapeNeed') * this.conditions.boost(first.unit.speciesId, 'escape')
      * (bound.formation?.escape ?? 1)
      * (bound.temptEscapeMul ?? 1)   // 誘惑に乗って拘束に入った
      * (bound.styleEscapeMul ?? 1)  // 戦い方（どっしり・飛びつき・追いすがり）
      * (bound.vetEscapeMul ?? 1);   // 慣れきった子（2026-12-12。combatRefTricks.js）
    // デバフ・記憶などで増える分は弱める（増えすぎて抜け出せないのを防ぐ）
    const raw = this.buffs.mult('escapeNeed') * condMul;
    const damp = this.B.escape.debuffDamp ?? 1;
    const mul = Math.min(this.B.escape.maxMul ?? 1.5, raw > 1 ? 1 + (raw - 1) * damp : raw);   // 2026-11-24：増えても +50% まで
    return Math.max(1, Math.round(base * mul * this.domainHold(binders) * trainEscapeMul(this.p, this.B)) + (this.lewdEscapeAdd?.() ?? 0));   // 鍛錬：振りほどく力（2026-12-12）   // エロ味方：ほぐれ（2026-12-10）
  },

  struggle() {
    const bound = this.bound;
    if (!bound) return false;
    if (this.climax.escapeLocked()) return true;
    if (bound.selfLocked) return true;   // 自分から溺れている間は、もがけない
    if (this.limitOn?.() && !bound.giveUp) { this.limitNoStruggleFx?.(); return true; }   // 限界（2026-12-01）：もがけない（収穫される時間。早く終わらせるには、おねだり）
    // なめられ（暴発のあと）：焦らされている最中は、もがいても力が入らない
    if (this.mocked?.() && bound.edge?.phase === 'edge') {
      const now = this.exp.turnCount * 1000 + Math.floor((bound.edge.t ?? 0) * 2);
      if (bound.mockSaidAt !== now) {
        bound.mockSaidAt = now;
        const hb = this.body(this.exp.hero);
        this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 80, text: pickLine(BURST_MOCK.noEscape), color: '#ff9fd0', size: 16, life: 0.9, rise: 8 });
      }
      return true;
    }
    bound.idleSec = 0;
    bound.surrenderRate = Math.max(0, bound.surrenderRate - 0.01);
    this.refreshBoundRequirement();
    // 集中力低下などで、もがき1回の効きが落ちる
    bound.escapeProgress = Math.min(bound.requiredClicks, bound.escapeProgress + this.conditions.mult('struggle'));
    this.refStruggle?.();   // 慣れきった子のあしらい（2026-12-12）
    this.emit('se', { id: 'tick', tx: this.exp.hero.tx, ty: this.exp.hero.ty });
    this.fx({ type: 'ring', x: this.body(this.exp.hero).x, y: this.body(this.exp.hero).y, r: 36 });
    if (bound.escapeProgress >= bound.requiredClicks) this.escapeBound();
    return true;
  },

  // 拘束で吸われている間も、その子専用の蓄積デバフ（→ 永続段階）が進む
  bindCondGain(unit, skillId, amount) {
    if (!(amount > 0)) return;
    const condId = SKILL_DEFS[skillId]?.cond?.id ?? conditionOfRace(unit.speciesId);
    if (!condId || !CONDITIONS[condId]) return;
    this.handleEvents(this.conditions.gain(condId, amount, { floorKey: this.floorKey() }), unit, skillId);
  },

  /**
   * 吸われる瞬間（大きいパルス）に、その子が溜めているデバフを出す（2026-11-30）：「♡ 魅了 42%」を、その子の絵の上に（なければ主人公の上）。
   *   上がったときだけ（同じ % なら出さない）。ついている一時状態（魅了・見とれ など）も、ひとつずつ順に
   */
  pulseDebuffShow(unit, b) {
    const condId = SKILL_DEFS[b.skillId]?.cond?.id ?? conditionOfRace(unit.speciesId);
    const def = condId ? CONDITIONS[condId] : null;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const y = this.head(hero).y - 70;
    if (def) {
      const max = this.conditions.cfg?.max ?? 100;
      const pct = Math.min(100, Math.round((this.conditions.value(condId) / max) * 100));
      if (pct > (b.debuffShown ?? -1)) {
        b.debuffShown = pct;
        this.fx({ type: 'callout', delay: 0.12, x: hb.x - 60, y, text: `♡ ${def.name} ${pct}%`, color: def.color ?? '#ff9fd0', size: 17, life: 1.0, rise: 10, wobble: 0, drain: unit.id });
      }
    }
    // 一時状態：パルスごとに、ひとつずつ順に（多すぎないように）
    const st = (this.conditions.run?.statuses ?? []).filter((s) => (s.turns ?? 1) > 0);
    if (st.length) {
      b.statusShowIdx = ((b.statusShowIdx ?? -1) + 1) % st.length;
      const s = st[b.statusShowIdx];
      const name = STATUSES[s.id]?.name ?? s.name ?? s.id;
      this.fx({ type: 'callout', delay: 0.2, x: hb.x + 60, y: y + 22, text: `${name}`, color: '#ffd6ec', size: 15, life: 0.9, rise: 8, wobble: 0, drain: unit.id });
    }
  },

  // 余韻中の拘束攻撃は自動防御する（敵のターンだけ消費する）
  autoGuardBind(e) {
    this.actedThisTurn = true;
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'ring', x: hb.x, y: hb.y, r: 60, color: '#96dcff' });
    this.fx({ type: 'sparks', x: hb.x, y: hb.y - 20, color: '#96dcff', count: 8 });
    this.emit('se', { id: 'autoGuard', tx: e.tx, ty: e.ty });
    this.emit('log', 'autoGuard', { name: e.name });
  },

  boundSecond() {
    if (this.bound?.defeatShow) return;
    const bound = this.bound;
    if (!bound) return;
    if (this.mocked?.() && !bound.edged && !this.climax.isClimax() && this.hs.mp <= this.hs.maxMp * this.B.burst.mockEdgeMpAt && !this.edgeHeldForLimit?.()) this.startEdge?.();   // なめられ：早めに焦らす（限界の前は焦らさない。2026-12-02）
    const wasClimax = this.climax.isClimax();
    this.checkClimaxStart();
    if (!this.bound) return;
    if (wasClimax) return;
    if (this.climax.isClimax()) return;
    bound.elapsed += 1;
    bound.idleSec += 1;
    if (bound.idleSec >= this.B.bound.idleSurrenderSec) {
      bound.surrenderRate = Math.min(1, bound.surrenderRate + this.B.bound.surrenderPerIdleSec);
      this.refreshBoundRequirement();
    }
    // もがかない（自分から溺れている）：拘束している子のウェブが、毎秒進む。数秒ごとに、その子の上に見せる
    if (bound.idleSec >= (this.B.web?.bindIdleAfter ?? Infinity) || bound.selfLocked) {
      const show = bound.idleSec % 3 === 0;   // 3 秒ぶんを、まとめて入れて見せる
      const seen = new Set();
      for (const b of bound.binders) if (show && !seen.has(b.unit.speciesId)) { seen.add(b.unit.speciesId); this.webDeed?.(b.unit, 'bindIdle', { mul: 3 }); }
    }
    for (const b of [...bound.binders]) if (this.bound === bound) this.girlHook('bindSecond', b.unit, b, bound);   // 女の子ごとのしくみ
    for (const b of [...bound.binders]) if (this.bound === bound) this.webCoreBindSecond?.(b.unit);   // 魔性の力：貢がせ（2026-12-01）
    if (this.bound === bound) this.spillBindSecond?.(bound);   // こぼれ拘束：こぼれ続ける（combatSpill.js）
    if (this.bound === bound) this.padlockBindSecond?.();   // 愛の南京錠：錠の下で濃さが溜まる・底についたまま続くと、彼女があけにくる（2026-12-18。battle/girls/academy/padlockMaid.js）
    if (this.bound === bound) this.sealBindSecond?.();   // おあずけの札：札の下で濃さが溜まる・底についたまま続くと、はがされる（2026-12-15。combatEast.js）
    if (this.bound === bound) this.refBindSecond?.();   // おあずけの鍵の見張り・二人のささやき（2026-12-12。combatRefTricks.js）
  },

  // 拘束中の吸収パルス。毎フレーム呼ぶ（dtSec はポーズ中 0）。
  // 1回の吸収量は前回からの秒数に比例するので、間隔を変えても毎秒の吸収量は変わらない
  boundUpdate(dtSec) {
    const bound = this.bound;
    if (!bound || !(dtSec > 0)) return;
    this.limitUpdate?.(dtSec);   // 限界（2026-12-01。combatLimit.js）：焦らしながら削る持ち分・こぼれ
    this.lostWebDrainUpdate?.(dtSec);   // あきらめた・倒れたあと：スキルウェブを、しきりに吸い出される（2026-12-11）
    if (!this.bound) return;
    // 拘束の間は、主人公と拘束役をいまのマスに留める（ターンの初めの位置が古いままだと、敵の番のたびに
    // 「前の位置 → いまの位置」へ滑り直して、位置がぶれて見える。引き寄せ・押し出しのあとに捕まったときなど）
    for (const u of [this.exp.hero, ...bound.binders.map((b) => b.unit)]) {
      if (u && (u.fromX !== u.tx || u.fromY !== u.ty)) { u.fromX = u.tx; u.fromY = u.ty; }
    }
    bound.blissSec = Math.max(0, (bound.blissSec ?? 0) - dtSec);
    bound.touchCdSec = Math.max(0, (bound.touchCdSec ?? 0) - dtSec);
    // 絶頂の搾り取り：感じ取って、ためているあいだは吸わない
    if (this.updateSqueeze(dtSec) || !this.bound) return;
    // 絶頂が近い：経験値を凝縮させるために焦らす（combatScent.js）
    this.updateEdge(dtSec);
    this.updateTeachBind(dtSec);   // 先輩が後輩に、吸い方を教える
    this.updateComboBind(dtSec);   // 組み合わせ技の連携拘束：「せーの♡」で二人そろって吸う
    if (!this.bound) return;
    if (this.climax.isClimax()) {
      this.climaxPulses(dtSec);
      return;
    }
    // 拘束役ごとに、それぞれのリズムで吸う（自分から押し付けていると、間隔が詰まる）
    const speed = bound.pressing ? this.B.selfPress.pulseRateMul : 1;
    if (bound.edge?.phase !== 'edge' && !bound.spill) this.updateBoundSpecial(dtSec);   // こぼれ拘束のあいだは、技を重ねない（果てない）   // 焦らしている間は、技を出さない
    if (!this.bound) return;
    const R = this.B.softness.rhythm;
    for (const b of [...bound.binders]) {
      const P = this.binderPattern(b);
      // 柔らかい子：吸ったあと、少し遅れて、もう一度小さく吸う（1回ぶんの量を分けるだけ）
      if (b.trickleSec > 0) {
        b.trickleSec -= dtSec * speed;
        if (b.trickleSec <= 0) {
          this.binderPulse(b, { ...P, amountMul: P.amountMul * R.trickleShare, minor: true }, P.everySec);
          if (!this.bound || this.hs.mp <= 0) break;
        }
      }
      if (b.surgeSec > 0) b.surgeSec = Math.max(0, b.surgeSec - dtSec);
      const surge = b.surgeSec > 0 ? this.B.boundSpecial.bindSurgePulseMul : 1;
      b.pulseTimer = (b.pulseTimer ?? Math.max(0, P.everySec - this.B.bound.firstPulseDelaySec)) + dtSec * speed * surge;
      if (b.pulseTimer < P.everySec) continue;
      b.pulseTimer = Math.min(P.everySec, b.pulseTimer - P.everySec);   // 1フレームで吸うのは1回まで
      if (P.trickle) {
        this.binderPulse(b, { ...P, amountMul: P.amountMul * (1 - R.trickleShare) }, P.everySec);
        b.trickleSec = P.everySec * R.trickleAt;
      } else {
        this.binderPulse(b, P, P.everySec);
      }
      if (!this.bound || this.hs.mp <= 0) break;
    }
    this.checkClimaxStart();
  },

  // ---- 拘束中に、拘束役のチャームポイントへ触れる ----
  // 自分から触れてしまう（デメリットしかない）。背後から抱きついている子には、手が届かない
  /** 手が届くか（背後から抱きついている子には届かない） */
  boundTouchReachable(unit) {
    const bound = this.bound;
    if (!bound || this.defeated || this.encore) return false;
    const b = bound.binders.find((x) => x.unit === unit);
    if (!b) return false;
    const hero = this.exp.hero;
    const behind = (unit.tx - hero.tx) * hero.dir.dx + (unit.ty - hero.ty) * hero.dir.dy < 0;
    return !(behind || (bound.isBackBind && bound.binders[0] === b));
  },

  canBoundTouch(unit) {
    return this.boundTouchReachable(unit) && (this.bound.touchCdSec ?? 0) <= 0;
  },

  boundTouch(unit) {
    if (!this.canBoundTouch(unit)) return false;
    const { B, p, hs } = this;
    const T = B.boundTouch;
    const bound = this.bound;
    const b = bound.binders.find((x) => x.unit === unit);
    const attr = b.attr === 'all' ? this.attrOf(unit.speciesId) : b.attr;
    const label = ATTRS[attr]?.label ?? '';
    bound.touchCdSec = T.cooldownSec;
    bound.touchCount = (bound.touchCount ?? 0) + 1;
    bound.blissSec = T.blissSec;
    const n = bound.touchCount;
    // 柔らかいほど・触れるほど・唇を重ねられているほど、深く吸われる
    const soft = bindersSoftness([{ raceId: unit.speciesId, attr }], B, p);
    const lips = this.charmTierOf(bound);
    const lipsMul = lips.tier && lips.attr === 'mouth' ? 1 + B.sameAttrEffects.mouth.touchDrainPerLevel * lips.tier.level : 1;
    let mul = soft.drainMul * lvMul(unit.level, B) * lipsMul * (1 + T.chainPer * Math.min(T.chainMax, n - 1));
    const crit = Math.random() < T.critChance * softCrit(unit.speciesId, attr, B, p).chanceMul
      && this.requestFlashback('touch', unit, attr, `boundTouch:${attr}:${n}`);
    if (crit) mul *= B.critical.touchMul ?? 1.5;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const th = this.theme(unit);
    // 吸われる
    const mp = this.limitCap(Math.min(hs.mp, Math.round(B.battle.mpDrainBase * T.mpRate * mul * this.defMul({ e: unit }))));   // 限界：ゆっくり
    hs.mp -= mp;
    this.drainSoft = getSoftness(unit.speciesId, attr, B, p) / 100;
    const res = this.drainHeroExp(T.expRate * mul);
    this.later(0.4, () => this.gainDrainExperience(unit, res.units * 2));   // 育つのは、吸った経験値の分だけ（我慢は渡らない）
    this.emit('bindDrainPopup', { unit, exp: res.lost, mp, pressing: true, soft: this.drainSoft });
    this.drainSoft = null;
    // 脱出が遠のき、身を任せていく
    bound.escapeProgress = Math.max(0, bound.escapeProgress - bound.requiredClicks * T.pushback);
    bound.surrenderRate = Math.min(1, bound.surrenderRate + T.surrender);
    this.refreshBoundRequirement();
    // その子の蓄積デバフ・その部位の耐性・接触癖
    this.bindCondGain(unit, b.skillId, T.condGain * mul);
    p.stats.requestAcceptCount = (p.stats.requestAcceptCount ?? 0) + 1;   // 堕ち度：自分から求めた
    // 演出
    this.fallSting(0.6 + 0.1 * Math.min(4, n));
    this.emit('se', { id: 'heartPop', tx: unit.tx, ty: unit.ty });
    this.emit('se', { id: 'temptAccept', gain: 0.7 });
    this.emit('selfPressPulse', {});
    this.emit('drainPulse', { strength: 1 });
    this.fx({ type: 'wash', color: th.main, alpha: 0.22 + (crit ? 0.15 : 0), mode: 'full', life: 1.0 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['heart', 'heart', 'heartLine'], colors: [th.main, th.glow, '#ff2d86'], count: 18 + 4 * Math.min(4, n), speed: [100, 260], size: [6, 12], life: 1.0, glow: true });
    this.fx({ type: 'callout', x: hb.x, y: hy - 70, text: n > 1 ? `（また、${label}に……触れてしまった ×${n}）` : `（${unit.name}の${label}に……触れてしまった）`, color: th.main, size: 20, life: 1.6 });
    if (crit) this.criticalFx(unit, b.skillId);
    const lines = BOUND_TOUCH_LINES[attr] ?? BOUND_TOUCH_LINES.bust;
    this.later(0.3, () => this.speak(unit, lines[Math.min(lines.length - 1, n - 1)]));
    this.emit('log', 'boundTouched', { name: unit.name, attr: label, n });
    this.emit('persist');
    return true;
  },

  /** 敵が得た量にそろえるため、主人公の経験値をさらに n 減らす（レベルも下がる） */
  loseMatchedExp(n, enemy) {
    const { B, hs } = this;
    const res = loseHeroExp(hs, Math.round(n), { needFn: (lv) => expNeeded(lv, B), levelUp: B.battle.levelUp, minLevel: B.bound.expDrainMinLevel, keepHp: true });
    if (!(res.lost > 0)) return;
    const rs = this.runStats();
    rs.expLost += res.lost;
    if (this.harvest) { this.harvest.expLost += res.lost; this.harvest.levelsLost += res.levelsLost; }
    this.emit('heroExpDrained', { amount: res.lost, levelsLost: res.levelsLost, level: hs.level, soft: this.drainSoft ?? null, quiet: true, attr: null });
    if (hs.level <= 1 && hs.exp <= 0 && !this.defeated) {
      this.exhausted = true;
      if (enemy) this.exhaustDefeat(enemy);
    }
  },

  /** 吸って育った子の頭の上の、小さな札「▲ ウェブ 18→23/55」（まとめて出す。combatGrowth の札より小さく。2026-12-25：前は「Lv ▲」） */
  drainLvTag(unit) {
    const now = Date.now();
    if (now - (unit.lvTagAt ?? 0) < 1500) return;
    unit.lvTagAt = now;
    const from = unit.webTagFrom ?? null;   // 前の札のときの進み
    unit.webTagFrom = this.webNow(unit.speciesId);
    const b = this.body(unit);
    const th = this.theme(unit);
    this.fx({ type: 'callout', x: b.x + 26, y: this.head(unit).y - 56, text: `▲ ${this.webWord(unit.speciesId, from) || '強くなった♡'}`, color: th.main, size: 15, life: 1.3, rise: 18 });
    this.fx({ type: 'burst', x: b.x, y: this.head(unit).y - 6, shapes: ['heart', 'star'], colors: [th.main, '#ffffff'], count: 5, speed: [30, 70], size: [3, 5], life: 0.7, gravity: -140, glow: true });
    this.emit('se', { id: 'girlGrowTick', tx: unit.tx, ty: unit.ty, gain: 0.45 });
  },

  // npc：冒険者から吸った分（主人公の敗北にはつながらない）
  // shown：ポップアップに見せる量（主人公の経験値の単位。冒険者から吸った分など、育つ量と見せる量が違うとき）
  // fromHero：主人公から吸った分か（false：誘いを受けた・お金や雪辱ポイントを貢いだなど、経験値は減らない育ち）
  // 主人公から吸った分は、敵が得た経験値（見せる量）と、主人公が失った経験値をそろえる（2026-11-20）：
  //   失った量（帳簿 expLedger）が足りなければ、足りない分を主人公から吸う。多ければ、敵が得る量をそこまで増やす
  // 戻り値：見せる量（主人公が失った量と同じ）
  gainDrainExperience(enemy, amount, { shared = false, npc = false, shown = null, fromHero = true } = {}) {
    if (fromHero && !npc && !shared) enemy = this.academyHarvester?.(enemy) ?? enemy;   // あいた南京錠：絶頂の収穫は、ぜんぶ鍵の彼女へ（2026-12-18。combatAcademy.js）
    if (amount > 0 && fromHero && !npc) this.bodyOnDrain?.(enemy);   // 大きな胸・お尻が育つ（2026-12-01。combatBigBody.js）
    if (this.exhausted && !this.defeated && enemy && !npc) this.exhaustDefeat(enemy);
    if (!(amount > 0)) return;
    if (!shared) this.fireDrainDebuffs(enemy);   // 吸われた瞬間：その子の永続デバフが光る
    // この拘束で、それぞれの子が吸い取った量（おかわりの誘いで見せびらかす）
    if (!shared && this.bound?.binders.some((b) => b.unit === enemy)) {
      this.bound.taken ??= new Map();
      this.bound.taken.set(enemy, (this.bound.taken.get(enemy) ?? 0) + amount);
    }
    // 吸われた経験値の行き先（種族ごとの累計。図鑑・オーラ）
    // 分けてもらった分（絶頂のあとのこすり合わせ）は、吸った累計には数えない
    if (!shared && !npc) enemy.floorDrained = (enemy.floorDrained ?? 0) + amount;
    if (!shared && !npc && fromHero) this.ledgerExp?.(enemy, amount);   // 奪われたものの台帳（2026-12-04）
    if (!shared && !npc) this.aftermathTrack?.(enemy, amount);   // 絶頂のあと、いちばん吸った子に力が移る   // この階で吸った量（いちばん吸った子は、次の階まで追ってくる）
    if (!shared) {
      this.p.drainedBy ??= {};
      this.p.drainedBy[enemy.speciesId] = (this.p.drainedBy[enemy.speciesId] ?? 0) + amount;
    }
    let absorbedExp = amount * (this.B.enemy.absorbExpMultiplier ?? 1);
    let show = shown;
    if (show == null && !shared && !npc && fromHero) {
      const fallMul = this.stackedFallMul();
      const target = Math.round(absorbedExp * fallMul);
      const lost = this.expLedger ?? 0;
      this.expLedger = 0;
      const final = Math.max(target, lost);
      if (final > lost) this.loseMatchedExp(final - lost, enemy);   // 足りない分を、主人公から
      if (final > target && target > 0) absorbedExp *= final / target;   // 多く失っていれば、敵もそこまで得る
      show = final;
    }
    if (!shared && !npc) this.harvestTrack?.(enemy, show ?? absorbedExp * this.stackedFallMul());   // 収穫祭：搾った量くらべ
    enemy.exp += absorbedExp;
    if (!shared && !npc && fromHero && enemy.fallenCompanion) this.companionFallenFed?.(enemy, show ?? absorbedExp);   // 堕ちた仲間：献上ぶんに貯める（2026-12-05。combatFallenTribute.js）
    this.emit('enemyExperience', { enemy, amount: absorbedExp, shown: show ?? absorbedExp * this.stackedFallMul(), big: Boolean(this.drainBig) });
    // 一気に何レベルも上がっても、演出とログは1回にまとめる
    let gained = 0;
    const raceId = enemy.speciesId;
    while (enemy.exp >= enemyExpNeeded(enemy.level + gained, this.B)) {
      enemy.exp -= enemyExpNeeded(enemy.level + gained, this.B);
      gained += 1;
    }
    if (gained > 0) {
      this.p.enemyLevels[raceId] = (this.p.enemyLevels[raceId] ?? 0) + gained;
      const raceUnits = this.exp.units.filter((unit) => unit.kind === 'enemy' && unit.speciesId === raceId);
      if (!raceUnits.includes(enemy)) raceUnits.push(enemy);
      for (const unit of raceUnits) {
        const lvBefore = unit.level;
        enemyLevelUp(unit, gained, this.B);
        if (!this.exp.units.includes(unit)) continue;
        // ポップアップと音は、100 の区切り（Lv100・200・……）を越えたときだけ（何度も鳴らないように）
        const step = this.B.enemy.levelPopupStep ?? 100;
        if (Math.floor(unit.level / step) <= Math.floor(lvBefore / step)) {
          // 2026-12-11：区切りでなくても、吸った本人には小さな札（1.5 秒にいちど、そのあいだの分をまとめて）
          if (unit === enemy && this.exp.map.isVisible?.(unit.tx, unit.ty)) this.drainLvTag(unit);
          continue;
        }
        this.emit('anim', { unit, tag: 'skill_sexyPose' });
        this.emit('se', { id: 'enemyLvMilestone', tx: unit.tx, ty: unit.ty });
        const pos = this.body(unit);
        const th = this.theme(unit);
        const big = Math.min(3, gained);
        this.fx({ type: 'burst', x: pos.x, y: this.head(unit).y, shapes: ['heart', 'heartLine'], colors: [th.main, th.glow, th.accent], count: 10 + 6 * big, speed: [60, 140 + 30 * big], size: [5, 8 + big], life: 0.9, gravity: -50, glow: true });
        this.fx({ type: 'ring', x: pos.x, y: pos.y + 40, r: 50 + 8 * big, squash: 0.45, color: th.main, width: 5, alpha: 0.7, life: 0.5 });
        this.fx({ type: 'callout', x: pos.x, y: this.head(unit).y - 34, text: '強くなった♡', color: th.main, size: 28 + 3 * big, life: 1.6, rise: 16, wobble: 0.06 });
        const web = this.webWord(unit.speciesId);   // 2026-12-25：「Lv 300 UP♡」をやめて、ウェブの進みを下に小さく
        if (web) this.fx({ type: 'callout', delay: 0.1, x: pos.x, y: this.head(unit).y - 4, text: web, color: '#ffd6ec', size: 16, life: 1.5, rise: 16 });
      }
      // レベルが上がっただけのログは流さない（ポップアップで見せる）。永続能力など、レベルに関わる出来事のログは別に流れる
    }
    if (!enemy.advancedSkill || enemy.advancedSkillUnlocked) return show ?? 0;
    enemy.drainExp += amount;
    if (enemy.drainExp < this.B.enemy.specialUnlockDrain) return;
    enemy.drainExp = this.B.enemy.specialUnlockDrain;
    enemy.advancedSkillUnlocked = true;
    const skillName = DEFEAT_SKILLS[enemy.advancedSkill]?.name ?? enemy.advancedSkill;
    this.emit('log', 'enemySkillLearn', { name: enemy.name, skill: skillName });
    this.emit('anim', { unit: enemy, tag: 'skill_sexyPose' });
    this.fx({ type: 'sparkle', x: this.body(enemy).x, y: this.head(enemy).y });
    return show ?? 0;
  },

  escapeBound(reason = 'escape') {
    const bound = this.bound;
    if (!bound) return;
    if (reason === 'escape' && this.limitOn?.() && !bound.giveUp) return;   // 限界：主人公の側からは抜け出せない（もがく・貢ぎ）。女の子が放す・果てるときだけ
    if (bound.defeatShow) {
      if (reason === 'climax') this.endDefeatShow();
      return;
    }
    const byClimax = reason === 'climax';
    if (!byClimax && this.climax.escapeLocked()) return;
    if (!byClimax && bound.selfLocked) return;   // 絶頂するまで、離れられない
    const hero = this.exp.hero;
    for (const { unit } of bound.binders) {
      const dx = Math.sign(unit.tx - hero.tx);
      const dy = Math.sign(unit.ty - hero.ty);
      const x = unit.tx + dx;
      const y = unit.ty + dy;
      if (this.exp.map.isWalkable(x, y) && !this.exp.unitAt(x, y)) unit.moveTo(x, y);
      unit.setDir(hero.tx - unit.tx, hero.ty - unit.ty);   // 離れても、こちらを向いたまま
      unit.bindImmune = true;
      this.emit('anim', { unit, tag: 'stop' });   // 2026-12-12：拘束の姿をやめる（前は、解いたあとも拘束の姿のまま残った）
    }
    if (!byClimax) {
      this.condenseAfterEscape(bound);   // 焦らされたまま逃げた：凝縮が残る（D・暴発）
      this.onBindEscaped(bound);         // べったりの子は、追いすがってくる
      this.showOffPriority = true;   // 抜け出したら、次は見せつけ
      this.lewdOnEscape?.();   // エロ味方：チャイナのからかい・ひとこと（2026-12-11）
      if (!bound.noEscapeMp) this.hs.mp = Math.min(this.hs.maxMp, this.hs.mp + Math.round(this.B.bound.escapeRecoverMp));
    }
    for (const b of bound.binders) this.girlHook('bindEnd', b.unit, b, byClimax ? 'climax' : 'escape');   // 女の子ごとのしくみ
    this.webCoreBindEnd?.(bound);   // 魔性の力：見ていた子は、見て覚える（2026-12-01）
    this.escapeInvulnTurns = heroEscapeInvulnTurns(this.save, this.B);   // レアスキル「解き放ち」：3 ターン
    const aftermath = bound.sameAttr;
    if (aftermath?.attr === 'foot') this.lastFootTameLevel = aftermath.level;
    this.bound = null;
    this.stunTurns = 0;   // 拘束中に溜まった行動不能は持ち越さない（腰が抜けた分は、このあと足す）
    this.sameAttrAftermath(aftermath);
    for (const [id, def] of Object.entries(STATUSES)) if (def.consumeOnBind) this.conditions.consume(id);
    this.emit('bindFormation', { formation: null });
    this.emit('anim', { unit: hero, tag: 'stop' });   // 2026-12-26：前は正面の待機を 1 秒あまり見せていて、すぐ歩き出すと、立ったまま滑って見えた
    this.emit('boundEnd', { escaped: true, reason: byClimax ? 'climax' : 'escape' });
    this.growthFinish?.('bind', 0.6);
    this.comboRelay?.(bound, byClimax);   // 交代搾り：抜けた瞬間、相方がすぐに拘束し直す（combatGirlCombo.js）
    // 拘束が解けたあとの順番：おかわりの誘い → 見せつけ → ほかの行動
    // 絶頂のあと：おかわりの誘いが来なければ、拘束していた子たちが二人ずつこすり合わせて、吸った経験値を分け合う。
    // おかわりを断ったときも、そのあとで始める（受け入れたら、次の絶頂のあとに）
    this.pendingAfterRub = null;
    if (byClimax && !this.defeated && Math.random() < this.encoreChance(bound.binders.map((b) => b.unit))) {
      this.pendingAfterRub = bound;
      this.startEncore(bound.binders.map((b) => b.unit), bound);
    } else if (byClimax && !this.defeated) {
      if (!this.afterClimaxAct(bound)) this.showOffPriority = true;   // 主人公の力の使い道（その子ならでは。無ければ、こすり合わせて分け合う）
    }
    else if (!this.defeated) this.showOffPriority = true;
    // 行動予告は、拘束が解けたいまの状況で決め直す（拘束前の予告を残さない）
    this.clearIntents();
    if (!this.defeated) this.planIntents();
    this.emit('se', { id: 'bindRelease', tx: hero.tx, ty: hero.ty });
    this.emit('persist');
  },

  boundTurnElapsed() {
    this.exp.refresh();
    this.exp.turnCount += 1;
    if (this.bound) this.lagoonDrained(this.bound.binders?.[0]?.unit, 1);   // 紅の跡・薔薇：拘束で吸われても、1 ターンに 1 回（2026-12-30。combatLagoon.js）
  },
};
