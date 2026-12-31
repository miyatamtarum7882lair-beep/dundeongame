// File: src/battle/combatHero.js
// Combat のメソッド群：主人公の行動（武器・攻撃・連撃・攻撃時のふれあい・撃破）。combat.js から Combat.prototype へ取り込む。
import { ATTRS, ENEMIES_BY_ID } from '../data/enemies.js';
import { STATUSES, ATTACK_FLOOR } from '../data/conditioning.js';
import { recordMarkEvent } from './learning.js';
import { baseTouchRate, pickTouchAttr } from './touchRate.js';
import { expNeeded, expReward, expScale } from './damage.js';
import { enemyLevelMpMul as mpLvMul } from './drainLevel.js';
import { damageTakenMul } from './combatElite.js';
import { comboRateFor, comboMaxFor, touchChanceAdd, killHealRate, heroWeapon, attackPower, fullBladeMul, weaponRange, staffSplashMul, spearFar, relicEff } from './heroBonus.js';
import { TOUCH_GEAR_LINES, attackTag } from './combatShared.js';
import { hasBlade } from './heroBlade.js';

// 武器ごとの、振る音（空振りでも鳴る。2026-12-08）
const SWING_SE = { sword: 'swingSword', spear: 'swingSpear', fist: 'swingFist', bow: 'bowLoose', staff: 'staffFizzle' };
import { canStep, chebyshev } from '../dungeon/gridMath.js';
import { climbOk } from '../dungeon/levels.js';
import { hasAbility } from './combatAdventurer.js';
import { heroAttackUpMul, heroKeyBladeCrit } from './heroUps.js';

import { rareOn } from './rareSkill.js';
import { pamperHealMul } from './girls/stage3/pamperOnee.js';
import { pickLine } from '../core/util.js';
import { isCopy } from './unitQuery.js';

export const heroMethods = {
  // ---- 主人公の行動 ----
  heroGuard() {
    const hero = this.exp.hero;
    this.guarding = true;
    const b = this.body(hero);
    this.emit('anim', { unit: hero, tag: 'guard' });
    this.fx({ type: 'ring', x: b.x, y: b.y, r: 52 });
    this.emit('se', { id: 'tick', tx: hero.tx, ty: hero.ty });
    this.guardTease?.();   // 我慢を見抜かれる・後ろから踏ん張りをほどかれる（2026-12-05。combatTease.js）
  },

  /** いま持っている武器（sword / fist / spear / bow / staff） */
  heroWeaponId() {
    return heroWeapon(this.save);
  },

  /**
   * 1 体に、武器で攻撃する。
   *   mul：この一撃の倍率（剣の連撃・槍の 2 マス先・弓の距離・杖の弾けなど） / splash：杖の弾け（見た目を小さく）
   *   noTouch：触れてしまう判定をしない（正拳など）
   */
  heroAttack(enemy, { mul = 1, splash = false, noTouch = false, far = false } = {}) {
    const { B, p } = this;
    enemy = this.coverFor(enemy);   // かばう：弱った仲間への攻撃を、隣の子が受ける
    this.save.currentRun.lastHeroAttackTurn = this.exp.turnCount;   // シーフちゃんの「隙うかがい」が見る
    const hs = this.hs;
    const hero = this.exp.hero;
    const weapon = this.heroWeaponId();
    const rel = relicEff(this.save);

    const cut = 0;   // 前の「負け癖で攻撃が弱くなる」は外した（弱さは、吸われる量だけに効く）
    // 攻撃力（武器・砥石・技能・装身具）の rollMin〜100%。レベル差は見ない
    // 装飾品：先手の指輪（無傷の子）・狩人の徽章（エリート）・狂戦士の首飾り（MP が 3 割以下）
    const relicMul = (enemy.hp >= enemy.maxHp ? rel.firstStrike : 1) * (enemy.elite ? rel.eliteMul : 1) * (hs.mp <= hs.maxMp * 0.3 ? rel.lowMpAttack : 1)
      * (rareOn(this.save, 'rareBlade') ? B.rareSkills.bladeMul : 1)   // レアスキル「勇者の剣気」
      * (this.skillTargets ? 1 : fullBladeMul(this.save, B))
      * heroAttackUpMul(this.save, B, enemy)
      * (this.pledgeAttackMul?.(enemy) ?? 1);   // 二度と倒せなくなる約束（2026-12-05。combatTease.js）   // 勇者のウェブの外周：攻めの心得・レアスキル「先手の極意」
    const weak = Math.max(ATTACK_FLOOR, this.conditions.mult('attack'));   // 脱力：攻撃力が下がる（半分より下がらない）
    const power = attackPower(this.save, B) * mul * (1 - cut) * relicMul * weak * (B.weapons.rollMin + (1 - B.weapons.rollMin) * Math.random());
    // 杖は、触れてしまうことが無い
    const staff = weapon === 'staff';
    const touchGear = staff ? null : this.eco.touchGear() ?? (this.conditions.has('handLed') && Math.random() < (STATUSES.handLed.touchChance ?? 0.3) ? { name: '力が入らない手', touchAlways: true } : null);   // 脱力（2026-11-24：前は毎回触れていた）
    // チャームポイントに触れてしまったら、ダメージは無い
    this.touchAttr = null;
    const girlTouch = !noTouch && !staff && !splash ? (this.girlHook('forceTouch', enemy) ?? this.weakTouch(enemy)) : null;   // おっぱい中毒・「おっぱいに逆らえない」：触れてしまう部位
    if (girlTouch) this.touchAttr = girlTouch;
    const touched = !noTouch && !staff && !splash && (Boolean(girlTouch) || Boolean(this.sigPresentForce?.(enemy)) || Boolean(touchGear)   // 看板の攻め：チャームポイントの見せつけ
      || (weapon === 'fist' && this.rollTouch(enemy))
      || (rel.touchAny > 0 && Math.random() < rel.touchAny));   // 呪い「甘える手」
    // 強敵・第6弾：変わり身・ふわり・胸の押しつけ（武器を取り返そうとした）・密着で鈍る
    let w10 = null;   // 守りの変化（よける・押しつけ・倍率）。いまは女の子ごとのしくみ（girlMod）だけ
    const bodyMod = touched || splash ? null : this.bodyDefendMod?.(enemy);   // 弾力（2026-12-01。combatBigBody.js）
    const girlMod0 = touched || splash ? null : this.girlDefendMod?.(enemy);
    const girlMod = bodyMod || girlMod0 ? { ...(girlMod0 ?? {}), mul: (girlMod0?.mul ?? 1) * (bodyMod?.mul ?? 1) } : null;   // 女の子ごとのしくみ（私だけ見て・欲張りの隙）
    if (girlMod) w10 = { ...(w10 ?? {}), ...girlMod, dodge: Boolean(w10?.dodge || girlMod.dodge), mul: (w10?.mul ?? 1) * (girlMod.mul ?? 1) };   // press（胸で止められた。2026-12-03 生意気なネコメイド）も渡す
    const pressed = Boolean(w10?.press);
    // 冒険者から吸い取った能力：盗賊の身のこなし（ひらりとかわす）・鉄壁（ダメージ半分）
    const pleaded = !touched && !splash && Boolean(this.pleaStop?.(enemy));   // 甘えられて、剣を握る手が止まる（2026-12-05。combatTease.js）
    const dodged = pleaded || !touched && (Boolean(w10?.dodge) || pressed || (hasAbility(enemy, 'evasive') && Math.random() < B.fallenAbility.evasive.dodge) || this.eliteDodges(enemy));
    // 見せつけ返し：構えている子を正面から叩こうとすると、手が止まる（combatCounter.js）
    const countered = !touched && !dodged && !splash && this.checkCounter(enemy);
    const wall = damageTakenMul(this, enemy) * this.charmBurnMul(enemy) * (countered ? B.counter.damageMul : 1) * (w10?.mul ?? 1);   // エリート・鉄壁・守護・目に焼き付いた子など
    // 肉球ミトン：触れてしまっても、いくらかのダメージは入る（手袋や指絡めで触れたときは入らない）
    const touchHit = touched && !touchGear && weapon === 'fist' ? rel.touchDamage : 0;
    const crit = !dodged && !touched && heroKeyBladeCrit(p, B);
    const dmg = dodged || (touched && !touchHit) ? 0 : Math.max(1, Math.round((crit ? B.heroWebDeep.bladeMul : 1) * power * this.eco.attackMul() * this.buffs.mult('damage') * wall * (this.heroGimmickAttackMul?.() ?? 1) * (touched ? touchHit : 1)));   // スキル「集中」「気合」
    const was = enemy.hp;
    enemy.hp = Math.max(0, enemy.hp - dmg);
    this.onEnemyDamaged(enemy, dmg);   // 溜め・呼ぶ・おめかしは、崩れる
    this.bonds.interrupt(enemy);

    this.actedThisTurn = true;
    const d = this.nextDelay();
    const dx = enemy.tx - hero.tx;
    const dy = enemy.ty - hero.ty;
    const b = this.body(enemy);
    const hb = this.body(hero);

    // 2026-12-31：腕が出た瞬間（out）に刃と矢が出て、hit に当たる。のけぞり・数字・当たりの音・ヒットストップは、ぜんぶ td に
    const { out, hit, shot } = this.swingTimes(d);
    const ranged = weapon === 'bow' || weapon === 'staff';
    const td = ranged ? shot : hit;
    if (!splash) this.emit('anim', { unit: hero, tag: attackTag(Math.sign(dx), Math.sign(dy)), swing: out });
    if (hasBlade(weapon)) this.blade({ at: out, to: b, dx, dy, look: weapon, size: crit || enemy.hp <= 0 ? 1.15 : 1 });
    else if (weapon === 'fist') this.fx({ type: 'impact', delay: hit, x: b.x, y: b.y, size: 36 });
    else if (weapon === 'bow' && !splash) {
      this.fx({ type: 'flow', delay: out, from: { x: hb.x, y: hb.y - 24 }, to: { x: b.x, y: b.y - 20 }, shapes: ['dot', 'dot', 'star'], colors: ['#c8f7a8', '#ffffff'], count: 10, size: [2, 4], life: 0.22, spread: 4 });
    } else if (weapon === 'staff' && !splash) {
      this.fx({ type: 'flow', delay: out, from: { x: hb.x, y: hb.y - 30 }, to: { x: b.x, y: b.y - 20 }, shapes: ['star', 'heart', 'dot'], colors: ['#d9b8ff', '#ffffff', '#ff9bd0'], count: 16, size: [3, 7], life: 0.3, glow: true });
      this.fx({ type: 'ring', delay: shot, x: b.x, y: b.y - 16, r: 70, color: '#d9b8ff', width: 5, alpha: 0.85, life: 0.4 });
    }
    this.fx({ type: 'sparks', delay: td, x: b.x, y: b.y, color: '#fff0b8', count: weapon === 'fist' ? 10 : 6 });
    if (touched) this.fx({ type: 'damage', delay: td, x: b.x, y: this.head(enemy).y, text: 'ふにっ♡', style: 'mp' });
    else if (dodged) this.fx({ type: 'damage', delay: td, x: b.x, y: this.head(enemy).y, text: pleaded ? 'お願い♡' : pressed ? 'むにゅっ♡' : w10?.kawarimi ? '丸太♡' : 'ひらり♡', style: pressed ? 'mp' : 'heal' });
    else this.fx({ type: 'damage', delay: td, x: b.x, y: this.head(enemy).y, text: crit ? `会心 ${dmg}` : String(dmg), style: 'enemy', big: crit });
    if (!splash) {
      const se = { sword: 'slash', spear: 'slash', fist: 'thud', bow: 'bowShot', staff: 'staffShot' }[weapon] ?? 'slash';
      this.emit('se', { id: se, tx: enemy.tx, ty: enemy.ty, delay: weapon === 'fist' ? hit : out });
      if (ranged) this.emit('se', { id: 'thud', tx: enemy.tx, ty: enemy.ty, delay: td, gain: 0.5 });
      this.emit('se', { id: SWING_SE[weapon] ?? 'swingSword', tx: hero.tx, ty: hero.ty, delay: Math.max(0, out - 0.04), gain: 0.7 });   // 振る音（2026-12-08）
    }
    // 手応え（2026-12-08）：会心・ひらり・胸で止められた・刃が入った
    if (crit) this.emit('se', { id: 'critHit', tx: enemy.tx, ty: enemy.ty, delay: td, params: { w: this.hitWeight(enemy, dmg) } });
    else if (pressed) this.emit('se', { id: 'pressBounce', tx: enemy.tx, ty: enemy.ty, delay: td });
    else if (dodged) this.emit('se', { id: 'dodgeFlit', tx: enemy.tx, ty: enemy.ty, delay: td - 0.04 });
    else if (!touched && (weapon === 'sword' || weapon === 'spear')) this.emit('se', { id: 'hitCut', tx: enemy.tx, ty: enemy.ty, delay: td, gain: splash ? 0.5 : 0.8 });


    // ヒットストップ（2026-12-13）：当たった瞬間に、時間が一瞬止まる（会心・倒した一撃は長く）
    if (!touched && !dodged && dmg > 0) {
      if (was > 0 && !isCopy(enemy)) {   // 分身・幻では、必殺ゲージはたまらない
        // 正拳・発勁は通常攻撃の当たり判定を使うが、必殺と捨て身はスキル扱い。
        if (this.skillTargets) this.skillTargets.add(enemy);
        else this.finGain('weapon');
      }
      const w = this.hitWeight(enemy, dmg);   // 2026-12-23：重い一撃ほど、長く止まり、大きく弾む
      this.hitStopAt(td, enemy.hp <= 0 ? 'kill' : crit ? 'crit' : splash ? 'splash' : 'normal', w);
      this.hitSquashAt(enemy, td, w, { big: crit || enemy.hp <= 0, splash });
    }
    if (!touched && !dodged && dmg > 0) this.heroHitFx?.(enemy, { td, out, crit, kill: enemy.hp <= 0, splash, weapon, dx, dy, w: this.hitWeight(enemy, dmg) });   // 当たりの演出と手応えの音（2026-12-21。heroSkillFx.js）
    if (enemy.hp > 0 && !touched && !dodged) {
      this.emit('anim', { unit: enemy, tag: 'hit', delay: td });
      // 槍：2 マス先の子は、ときどき 1 マス押し返す
      if (far && weapon === 'spear' && Math.random() < spearFar(this.save, B).push) this.pushEnemy(enemy, Math.sign(dx), Math.sign(dy), 1);
    }
    if (!touched && !dodged) this.eliteThorns(enemy, out);
    if (!touched && !dodged) this.bodyUnderHit?.(enemy);   // 下敷き：叩くと早く抜ける
    if (!touched && !dodged && enemy.hp > 0) this.bodyBounceAfter?.(enemy, out); else if (enemy) enemy.bodyBounced = false;   // 弾力：押し戻され、こぼれる   // エリートの甘い棘
    if (touched) this.touchCheck(enemy, out, touchGear, true);
    if (touched) this.sigPresentTouched?.(enemy);   // 見せつけている子に触れてしまった
    if (enemy.hp <= 0 && this.exp.units.includes(enemy)) this.killEnemy(enemy, td + 0.1, was);
    else if (countered) this.counterShowOff(enemy, out + 0.1);
    return { dmg, touched, dodged };
  },

  /** その子を倒すまでの、いまの武器での目安の回数（平均のダメージ。槍・弓の間合いは見ない） */
  hitsToKill(u) {
    if (!u || u.hp <= 0) return 0;
    const { B, p } = this;
    const rel = relicEff(this.save);
    const cut = 0;
    const avg = attackPower(this.save, B) * (1 - cut) * ((1 + B.weapons.rollMin) / 2) * this.eco.attackMul() * this.buffs.mult('damage') * damageTakenMul(this, u) * this.charmBurnMul(u);
    if (!(avg > 0)) return 0;
    // 素質の「攻撃が通りにくい」は、はじめの何回かだけ。「立ちなおる」子は、立ちなおったぶんも（2026-12-31）
    const guard = this.talentGuardMul(u), soft = guard < 1 ? this.talentGuardLeft(u) : 0, held = Math.min(soft, Math.ceil(u.hp / avg));
    const full = avg / guard;
    return held + Math.ceil(Math.max(0, u.hp - held * avg) / full) + Math.ceil(this.talentRiseHp(u) / full);
  },

  /**
   * 予想ダメージ（自分のターンの表示）：いまの武器で、その子を 1 回叩いたときの幅 { min, max, kill }
   *   距離による倍率（槍の 2 マス先・弓の近い／遠い）も入れる。連撃・触れてしまう・かわされるは入れない
   */
  damagePreview(u) {
    if (!u || u.hp <= 0) return null;
    const { B, p } = this;
    const hs = this.hs;
    const hero = this.exp.hero;
    const rel = relicEff(this.save);
    const cut = 0;
    const relicMul = (u.hp >= u.maxHp ? rel.firstStrike : 1) * (u.elite ? rel.eliteMul : 1) * (hs.mp <= hs.maxMp * 0.3 ? rel.lowMpAttack : 1);
    const weapon = this.heroWeaponId();
    const d = chebyshev(u.tx, u.ty, hero.tx, hero.ty);
    let mul = 1;
    if (weapon === 'spear' && d >= 2) mul = spearFar(this.save, B).mul;
    if (weapon === 'bow') {
      const W = B.weapons.bow;
      mul = d <= 1 ? Math.min(1, W.nearMul + rel.nearMulAdd) : d >= W.farFrom ? W.farMul : 1;
    }
    const top = attackPower(this.save, B) * mul * (1 - cut) * relicMul * this.eco.attackMul() * this.buffs.mult('damage')
      * damageTakenMul(this, u) * this.charmBurnMul(u) * (this.heroGimmickAttackMul?.() ?? 1) * (this.exp.map?.domains ? this.domainGuard(u) : 1) * this.lagoonGuess(u);
    const max = Math.max(1, Math.round(top));
    const min = Math.max(1, Math.round(top * B.weapons.rollMin));
    return { min, max, kill: min >= u.hp && !this.talentRiseHp(u) };   // 立ちなおる子には、「撃破」と出さない
  },

  /** 敵を n マス押す（壁やほかの子で止まる） */
  pushEnemy(u, dx, dy, n) {
    if (ENEMIES_BY_ID[u?.speciesId]?.heavyHip) return 0;   // お尻がずっしり重い子は、押し返せない
    let moved = 0;
    for (let i = 0; i < n; i++) {
      const nx = u.tx + dx;
      const ny = u.ty + dy;
      if (!canStep(this.exp.walk, u.tx, u.ty, dx, dy) || this.exp.unitAt(nx, ny)) break;
      if (!climbOk(this.exp.map, u.tx, u.ty, nx, ny)) break;   // 2026-12-12：段差の上へは、押し上げない
      u.moveTo(nx, ny);
      u.setDir?.(-dx, -dy);
      moved += 1;
    }
    if (moved) { this.bonds?.interrupt?.(u); this.domainShoved(u); }
    return moved;
  },

  /** 向いている方向の直線（壁で止まる）。range マスまでのマス */
  lineTiles(dx, dy, range) {
    const hero = this.exp.hero;
    const out = [];
    let x = hero.tx;
    let y = hero.ty;
    for (let i = 0; i < range; i++) {
      if (!canStep(this.exp.walk, x, y, dx, dy)) break;
      x += dx;
      y += dy;
      out.push({ tx: x, ty: y });
    }
    return out;
  },

  /** 直線のいちばん手前の敵（見えている子だけ。ほかの子が先にいたら、そこで止まる） */
  lineTarget(dx, dy, range) {
    for (const [i, t] of this.lineTiles(dx, dy, range).entries()) {
      const u = this.exp.unitAt(t.tx, t.ty);
      if (!u) continue;
      if (u.kind === 'enemy' && u.hp > 0 && this.exp.map.isVisible(t.tx, t.ty)) return { u, d: i + 1 };
      return null;
    }
    return null;
  },

  // 攻撃できるマス：剣は前 3 マス、槍はそれに正面 2 マス先、拳は正面の 1 マス、弓・杖は向いている方向の直線
  attackTiles(dx, dy) {
    const hero = this.exp.hero;
    if (!dx && !dy) return [];
    const weapon = this.heroWeaponId();
    if (weapon === 'bow' || weapon === 'staff') {
      const hit = this.lineTarget(dx, dy, weaponRange(this.save, this.B));
      return hit ? [{ tx: hit.u.tx, ty: hit.u.ty }] : [];
    }
    const front = [{ dx, dy }];
    if (weapon !== 'fist') {
      if (dx && dy) front.push({ dx, dy: 0 }, { dx: 0, dy });
      else if (dx) front.push({ dx, dy: -1 }, { dx, dy: 1 });
      else front.push({ dx: -1, dy }, { dx: 1, dy });
    }
    // 槍：正面の 2 マス先（あいだが壁なら届かない）
    if (weapon === 'spear' && this.exp.walk?.(hero.tx + dx, hero.ty + dy) !== false) front.push({ dx: dx * 2, dy: dy * 2 });
    return front.map((d) => ({ tx: hero.tx + d.dx, ty: hero.ty + d.dy }));
  },

  /** 攻撃できないなら、その理由（杖の MP など）。できるなら null */
  attackBlocked() {
    return null;
  },

  /** 拳で、チャームポイントに触れてしまうか（技能「触れない拳」で下がる）。触れたら、その部位（胸・尻ほど選ばれやすい）を this.touchAttr に */
  rollTouch(enemy) {
    const chance = this.touchChanceOf(enemy);
    if (!(Math.random() < chance)) return false;
    this.touchAttr = pickTouchAttr(enemy.speciesId, this.B);
    return true;
  },

  /** その子に触れてしまう確率（チャームポイントの段階の平均 ＋ 技能・武器・装飾品・永続能力・相乗効果） */
  touchChanceOf(enemy) {
    const { B, p } = this;
    return Math.max(0, Math.min(1, baseTouchRate(enemy.speciesId, B) + touchChanceAdd(this.save, B) + (this.synergyTouchAdd?.(enemy) ?? 0)));   // 相乗効果：柔らかさ自慢
  },

  /** 拳で、その子に触れてしまう確率（頭上の「さわり率」）。拳でなければ null */
  touchRateFor(enemy) {
    if (!enemy || this.heroWeaponId() !== 'fist') return null;
    return this.touchChanceOf(enemy);
  },

  // 向いている方向へ攻撃（武器ごとの届き方）。当たった数と、連撃が起きたかを返す
  heroAttackDir(dx, dy) {
    const { B } = this;
    this.densityAction?.('attack');   // 攻撃すると、経験値の濃さが少し抜ける（2026-11-23）
    this.tetherFire?.('attack');   // 紐付け：剣を振るたびに、あの子の声（2026-12-05）
    const weapon = this.heroWeaponId();
    const hero = this.exp.hero;
    const chain = this.comboChain ?? 0;
    this.touchedOnAttack = false;
    this.bladeGather();
    let hits = 0;
    if (weapon === 'bow' || weapon === 'staff') {
      const hit = this.lineTarget(dx, dy, weaponRange(this.save, B));
      if (!hit) { this.bladeHold = null; return { hits: 0, combo: false }; }
      hits = 1;
      if (weapon === 'bow') {
        const W = B.weapons.bow;
        const mul = hit.d <= 1 ? Math.min(1, W.nearMul + relicEff(this.save).nearMulAdd) : hit.d >= W.farFrom ? W.farMul : 1;   // 寄られると弱い・離れているほど強い（短弓は弱くなりにくい）
        this.heroAttack(hit.u, { mul });
      } else {
        const cx = hit.u.tx;
        const cy = hit.u.ty;
        this.heroAttack(hit.u);
        // まわりにも弾ける
        const sm = staffSplashMul(this.save, B);
        for (const u of this.exp.units.filter((x) => x.kind === 'enemy' && x.hp > 0 && x !== hit.u && chebyshev(x.tx, x.ty, cx, cy) === 1)) {
          if (this.exp.units.includes(u)) this.heroAttack(u, { mul: sm, splash: true });
          hits += 1;
        }
      }
    } else {
      const tiles = this.attackTiles(dx, dy);
      const targets = tiles
        .map((t) => ({ u: this.exp.unitAt(t.tx, t.ty), far: chebyshev(t.tx, t.ty, hero.tx, hero.ty) >= 2 }))
        .filter((t) => t.u?.kind === 'enemy' && t.u.hp > 0);
      if (!targets.length) { this.bladeHold = null; return { hits: 0, combo: false }; }
      hits = targets.length;
      // 剣：連撃が続くほど、一撃ごとに強くなる
      const chainMul = weapon === 'sword' ? 1 + (B.weapons.sword.chainMul + relicEff(this.save).chainAdd) * chain : 1;   // 連鎖のサーベル
      for (const t of targets) {
        if (!this.exp.units.includes(t.u)) continue;
        const farMul = weapon === 'spear' && t.far ? spearFar(this.save, B).mul : 1;
        this.heroAttack(t.u, { mul: chainMul * farMul, far: t.far });
      }
    }
    // 連撃：攻撃が当たったとき、もう一度自分のターン。チャームポイントに触れてしまったら止まる（拳は止まらない）
    const stopped = this.touchedOnAttack && weapon !== 'fist';
    const rate = comboRateFor(this.save, B);
    const combo = !stopped && !this.bound && !this.defeated && chain < comboMaxFor(this.save, B)
      && this.exp.units.some((u) => u.kind === 'enemy') && Math.random() < (relicEff(this.save).noCombo ? 0 : rate);
    this.comboChain = combo ? chain + 1 : 0;
    this.bladeRelease(chain > 0 && !combo);   // 連撃の最後の一撃は、大きい刃
    if (combo) {
      const hb = this.body(hero);
      this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: this.head(hero).y - 70, text: chain ? `連撃発生！×${chain + 2}` : '連撃発生！', color: '#ffe066', size: 30, life: 1.1, wobble: 0.08 });
      this.fx({ type: 'ring', delay: 0.1, x: hb.x, y: hb.y, r: 60, color: '#ffe066', width: 4, alpha: 0.8, life: 0.5 });
      this.emit('se', { id: 'skillEvolve', gain: 0.6 });
      this.emit('log', 'heroCombo', { n: chain + 2 });
    } else if (stopped && chain > 0) {
      this.emit('log', 'heroComboStop', {});
    }
    return { hits, combo };
  },

  /** 空振り（2026-12-08）：誰もいない向きへ振る。ターンは使う。連撃は途切れる */
  heroSwing(dx, dy) {
    this.girlEach?.('heroSwing', dx, dy);   // 床に残った物を切る（花束のバニーのリボン。2026-12-30）
    const weapon = this.heroWeaponId();
    const hero = this.exp.hero;
    this.comboChain = 0;
    this.actedThisTurn = true;
    const d = this.nextDelay();
    const far = weapon === 'bow' || weapon === 'staff' || weapon === 'spear' ? 2 : 1;
    const p = this.spot(hero.tx + dx * far, hero.ty + dy * far, 44);
    const hb = this.body(hero);
    const { out, hit } = this.swingTimes(d);
    this.emit('anim', { unit: hero, tag: attackTag(dx, dy), swing: out });
    this.bladeCount = -1;
    if (hasBlade(weapon)) this.blade({ at: out, to: p, dx, dy, look: weapon });
    else if (weapon === 'fist') this.fx({ type: 'ring', delay: hit, x: p.x, y: p.y, r: 26, color: '#ffffff', width: 3, alpha: 0.5, life: 0.25 });
    else {
      const q = this.spot(hero.tx + dx * 4, hero.ty + dy * 4, 44);
      this.fx({ type: 'flow', delay: out, from: { x: hb.x, y: hb.y - 24 }, to: { x: q.x, y: q.y - 20 }, shapes: weapon === 'staff' ? ['star', 'heart', 'dot'] : ['dot', 'dot', 'star'], colors: weapon === 'staff' ? ['#d9b8ff', '#ffffff'] : ['#c8f7a8', '#ffffff'], count: 10, size: [2, 5], life: 0.4, spread: 4 });
    }
    this.emit('se', { id: SWING_SE[weapon] ?? 'swingSword', tx: hero.tx + dx, ty: hero.ty + dy, delay: Math.max(0, out - 0.04) });
  },

  // 拳で非拘束の敵を殴ったときの接触ペナルティ（5.3）
  // gear: 触れたがりの手袋など。着けていると必ず触れてしまう（剣でも）
  // forced：もう触れてしまったと決まっている（heroAttack で、ダメージを無しにしたとき）
  touchCheck(enemy, d, gear = null, forced = false) {
    // 余韻中でも、癖は進む
    const { B, p } = this;
    const hs = this.hs;
    const hero = this.exp.hero;
    if (!forced) this.touchAttr = null;
    if (!gear && !forced && !this.rollTouch(enemy)) return;
    const attr = !gear && this.touchAttr ? this.touchAttr : this.attrOf(enemy.speciesId);   // 拳で触れてしまった部位
    this.touchedOnAttack = true;   // チャームポイントに触れてしまった：連撃は止まる
    if (gear) this.gearTouchFx(enemy, attr, d, gear);

    const kind = Math.floor(Math.random() * 3);
    let effect;
    if (kind === 0) {
      this.stunTurns += 1;
      effect = '行動不能';
    } else if (kind === 1) {
      const lose = Math.min(this.mpRoom(), this.afterglowCut(Math.round(B.battle.mpDrainBase * B.battle.touch.mpRate * mpLvMul(enemy.level, B) * this.defMul({ e: enemy }))));
      hs.mp -= lose;
      effect = `我慢 -${lose}`;
    } else {
      // 前は「その部位の耐性が下がる」だった。永続デバフは果てたときだけ付くので、ここは経験値を吸われる
      const res = this.drainHeroExp(B.battle.touch.expRate ?? 0.05);
      effect = `EXP -${res.lost}`;
    }

    const hb = this.body(hero);
    this.fx({ type: 'hearts', delay: d + 0.1, x: hb.x, y: hb.y - 20, count: 7, size: 0.9 });
    this.emit('log', 'touchPenalty', { name: enemy.name, effect });
    this.requestFlashback('touch', enemy, attr);
    this.emit('persist');
  },

  // 触れたがりの手袋：攻撃の手が、そのまま敵のチャームポイントへ吸い寄せられる
  gearTouchFx(enemy, attr, d, gear) {
    const th = this.theme(enemy);
    const b = this.body(enemy);
    const hy = this.head(enemy).y;
    const y = { mouth: hy + 6, hand: b.y + 4, bust: b.y - 16, hip: b.y + 14, foot: b.y + 36 }[attr] ?? b.y;
    const label = ATTRS[attr]?.label ?? '';
    this.fx({ type: 'swirl', delay: d + 0.08, x: b.x, y, shapes: ['heart', 'heartLine'], colors: [th.main, th.glow, '#ffd6ec'], count: 12, r0: 50, r1: 6, turns: 1.1, life: 0.6, size: [4, 7], glow: true });
    this.fx({ type: 'ring', delay: d + 0.12, x: b.x, y, r: 34, squash: 0.7, color: th.main, width: 4, alpha: 0.8, life: 0.45 });
    this.fx({ type: 'callout', delay: d + 0.15, x: b.x, y: hy - 46, text: `（${label}に、手が勝手に……♡）`, color: th.main, size: 18, life: 1.3 });
    this.emit('se', { id: 'heartPop', tx: enemy.tx, ty: enemy.ty, delay: d + 0.12 });
    const lines = TOUCH_GEAR_LINES[attr] ?? TOUCH_GEAR_LINES.bust;
    this.later(d + 0.35, () => {
      if (this.exp.units.includes(enemy)) this.speak(enemy, pickLine(lines));
    });
    this.emit('log', 'gearTouch', { name: enemy.name, item: gear.name, attr: label });
  },

  // フラッシュバックが実際に出たら true（クリティカル）
  requestFlashback(kind, enemy, attr, skillId = null) {
    return this.flashback.request({
      kind,
      enemyId: enemy.id ?? enemy.speciesId,
      speciesId: enemy.speciesId,
      attr,
      skillId,
      tx: enemy.tx,
      ty: enemy.ty
    });
  },

  /** d：弾けて消える時刻（当たりの 0.1 秒あと）。was：この一撃の前の HP（消えるまでのあいだの、名札の HP） */
  killEnemy(enemy, d, was = 0) {
    if (this.talentRise?.(enemy, d)) return;   // 素質「立ちなおる」（2026-12-31。combatTalents.js）
    const { B } = this;
    const hs = this.hs;
    const hero = this.exp.hero;
    const exp = hs.level >= B.battle.heroLevelMax ? 0 : Math.round(expReward(enemy.level, B) * this.eco.expRewardMul() * expScale(hs.level, B) * (enemy.elite ? B.elite.expMul : 1));
    if (enemy.elite) this.eliteDeath(enemy, d);   // エリートの置き土産
    hs.exp += exp;
    const kd = relicEff(this.save).killDensity;   // 呪い「渇望の刃」：倒すたびに、経験値が濃くなる
    if (kd > 0) this.addDensity?.(kd);
    this.eco.killReward(enemy);
    this.floorOnKill(enemy);   // 組み合わせ技の試練：二人とも倒した

    this.emit('learning', recordMarkEvent(this.p, enemy.speciesId, 'kill', B));
    const b = this.body(enemy);
    this.fx({ type: 'poof', delay: d, x: b.x, y: b.y });
    this.emit('log', exp > 0 ? 'enemyDown' : 'enemyDownMax', { name: enemy.name, exp });
    this.uniqueOnKill?.(enemy);   // ユニーク：雪辱ポイント（combatUnique.js）
    this.companionFallenKilled?.(enemy);   // 堕ちた仲間（2026-12-04）：また会いに来る
    this.emit('enemyFell', { unit: enemy, hitAt: Math.max(0, d - 0.1), was });   // 2026-12-22：しくみの上では、もういない。絵は、当たるまで残す（ui/dungeonView.js の addFallen）
    this.exp.removeUnit(enemy);
    // 技能「勝利の一息」：倒すたびに MP が戻る
    const heal = Math.min(hs.maxMp - hs.mp, Math.round(hs.maxMp * killHealRate(this.save, B) * pamperHealMul(this)));   // ひとりじめのお姉さんの依存
    if (heal > 0) {
      hs.mp += heal;
      const hb0 = this.body(hero);
      this.fx({ type: 'damage', delay: d + 0.2, x: hb0.x, y: this.head(hero).y - 20, text: `我慢 +${heal}`, style: 'heal' });
    }
    if (!isCopy(enemy) && this.save.currentRun.runSkills?.victoryMana) {
      const n = this.restoreMana(B.runSkills.values.victoryMana);
      if (n) {
        this.fx({ type: 'damage', delay: d, x: this.body(hero).x, y: this.head(hero).y - 30, text: `魔力 +${n}`, style: 'heal' });
        this.emit('se', { id: 'manaBack', delay: d + 0.25, gain: 0.7 });   // 2026-12-31：前は、音が無かった
      }
    }
    this.runSkillOnKill();   // 何体か倒すごとに、その冒険だけの技能を選べる
    this.gearOnKill?.(enemy);
    this.drainSlimeOnKill?.(enemy);
    this.magicOnKill?.(enemy);   // 身代わり人形を作った子：人形が崩れる（2026-12-02）   // ドレインスライムを植えつけた魔女：解ける（2026-12-01）
    this.bodyOnKill?.(enemy);   // 谷間にしまった雫がこぼれ出る・下敷きが解ける（2026-12-01）
    this.domainOnKill?.(enemy);   // 領域（2026-12-01）：持ち主が倒れると消える   // 付けられ物（2026-12-01）：その子が付けたものは、全部外れる
    this.gimmickOnKill?.(enemy);   // 強敵：分身・結界を片づける。双子は起こしあう

    let ups = 0;
    while (hs.level < B.battle.heroLevelMax && hs.exp >= expNeeded(hs.level, B)) {
      hs.exp -= expNeeded(hs.level, B);
      hs.level += 1;
      ups += 1;
      hs.maxMp += B.battle.levelUp.mp;
    }
    if (hs.level >= B.battle.heroLevelMax) hs.exp = 0;
    if (ups > 0) {
      this.runStats();
      this.emit('log', 'heroLevelUp', { level: hs.level, ups });
      const hb = this.body(hero);
      this.fx({ type: 'sparkle', delay: d + 0.15, x: hb.x, y: hb.y });
    }
    this.emit('persist');
  },
};
