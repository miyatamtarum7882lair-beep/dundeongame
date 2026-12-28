// File: src/battle/climax/selfLoss.js
// 見せつけ・堕ち度・自分から負けたとき
import { charmAttrsOf } from '../../data/charmAttrs.js';
import { ATTRS } from '../../data/enemies.js';
import { SO_CRIT, SHOW_OFF_LINES } from '../combatShared.js';
import { enemyLevelMpMul as mpLvMul } from '../drainLevel.js';
import { conditionOfRace } from '../economy.js';
import { chebyshev } from '../../dungeon/gridMath.js';
import { climbOk } from '../../dungeon/levels.js';
import { pickLine } from '../../core/util.js';
import { corruptionState, addFallPts, fallLevelOf, CORRUPTION } from '../../data/corruption.js';

export const selfLossMethods = {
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
      this.later(0.3, () => this.speak(e, pickLine(SHOW_OFF_LINES[attr]) ?? 'ほら、見て♡'));
    }
    // 効果
    const mp = Math.min(this.mpRoom(), this.afterglowCut(Math.round(B.battle.mpDrainBase * SO.mpRate * cm * (counter ? B.counter.mpMul : 1) * mpLvMul(e.level, B) * this.defMul({ soft: true, e }))));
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
      this.emit('log', 'girlNote', { text: `堕ち度が ${lv}「${CORRUPTION.names[lv]}」に上がった（自分から負けに向かったぶん。防御力が下がり、吸われる経験値・絶頂で減る HP が増える）` });
    }
    this.companionSawSelfLoss?.(kind, pts);
    this.emit('persist');
    return up;
  }
};
