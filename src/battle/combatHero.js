// File: src/battle/combatHero.js
// Combat のメソッド群：主人公の行動（武器・攻撃・連撃・攻撃時のふれあい・撃破）。combat.js から Combat.prototype へ取り込む。
import { ATTRS } from '../data/enemies.js';
import { recordMarkEvent } from './learning.js';
import { addAbilityProgress } from './raceGrowth.js';
import { touchChanceAddFor } from './softness.js';
import { calcDamage, expNeeded, expReward, expScale } from './damage.js';
import { enemyLevelDrainMul as lvMul } from './drainLevel.js';
import { perkMul, perkAdd } from './enemyPerks.js';
import { damageTakenMul } from './combatElite.js';
import { thiefReturn } from './enemyTraits.js';
import { comboRateFor, maxRateFor, touchChanceAdd, killHealRate, attackKindOf, mainWeaponOf, weaponLabel } from './heroBonus.js';
import { WEAPON_NAMES, TOUCH_GEAR_LINES, attackTag } from './combatShared.js';
import { hasAbility } from './combatAdventurer.js';

export const heroMethods = {
  // ---- 主人公の行動 ----
  toggleWeapon() {
    const hs = this.hs;
    hs.weapon = hs.weapon === 'fist' ? 'sword' : 'fist';
    const name = hs.weapon === 'fist' ? (hs.glove ? `拳（${weaponLabel(hs.glove, this.B)}）` : WEAPON_NAMES.fist) : weaponLabel(mainWeaponOf(this.save), this.B);
    this.emit('log', 'weaponSwitch', { weapon: name });
    this.emit('persist');
  },

  heroGuard() {
    const hero = this.exp.hero;
    this.guarding = true;
    const b = this.body(hero);
    this.emit('anim', { unit: hero, tag: 'guard' });
    this.fx({ type: 'ring', x: b.x, y: b.y, r: 52 });
    this.emit('se', { id: 'tick', tx: hero.tx, ty: hero.ty });
  },

  heroAttack(enemy) {
    const { B, p } = this;
    const hs = this.hs;
    const hero = this.exp.hero;
    const weapon = hs.weapon === 'fist' ? 'fist' : 'sword';

    // 負け癖が深いほど、その種族への攻撃が弱くなる
    const stage = p.debuffs.loseHabit.byRace[enemy.speciesId] ?? 0;
    const cut = Math.min(stage * B.habit.loseAttackPerStage, B.habit.loseAttackCap);
    // レベル差は見ない。武器の割合（装備・技能で上がる）の rollMin〜100%
    const rate = maxRateFor(this.save, B, weapon) * (1 - cut) * (B.weapons.rollMin + (1 - B.weapons.rollMin) * Math.random());
    const touchGear = this.eco.touchGear() ?? (this.conditions.has('handLed') ? { name: '絡められた指', touchAlways: true } : null);
    // チャームポイントに触れてしまったら、ダメージは無い
    const touched = Boolean(touchGear) || (weapon === 'fist' && this.rollTouch(enemy));
    // 冒険者から吸い取った能力：盗賊の身のこなし（ひらりとかわす）・鉄壁（ダメージ半分）
    const dodged = !touched && ((hasAbility(enemy, 'evasive') && Math.random() < B.fallenAbility.evasive.dodge) || this.eliteDodges(enemy));
    // 見せつけ返し：構えている子を正面から叩こうとすると、手が止まる（combatCounter.js）
    const countered = !touched && !dodged && this.checkCounter(enemy);
    const wall = damageTakenMul(this, enemy) * this.charmBurnMul(enemy) * (countered ? B.counter.damageMul : 1);   // エリート・鉄壁・守護・目に焼き付いた子など
    const dmg = touched || dodged ? 0 : Math.max(1, Math.round(calcDamage(enemy.maxHp, rate) * this.eco.attackMul() * this.buffs.mult('damage') * wall));   // スキル「集中」
    enemy.hp = Math.max(0, enemy.hp - dmg);
    this.bonds.interrupt(enemy);

    this.actedThisTurn = true;
    const d = this.nextDelay();
    const dx = enemy.tx - hero.tx;
    const dy = enemy.ty - hero.ty;
    const b = this.body(enemy);

    this.emit('anim', { unit: hero, tag: attackTag(dx, dy) });
    if (weapon === 'sword') this.fx({ type: 'slash', delay: d, x: b.x, y: b.y, dx, dy });
    else this.fx({ type: 'impact', delay: d + 0.04, x: b.x, y: b.y, size: 36 });
    this.fx({ type: 'sparks', delay: d + 0.05, x: b.x, y: b.y, color: '#fff0b8', count: weapon === 'fist' ? 10 : 6 });
    if (touched) this.fx({ type: 'damage', delay: d + 0.06, x: b.x, y: this.head(enemy).y, text: 'ふにっ♡', style: 'mp' });
    else if (dodged) this.fx({ type: 'damage', delay: d + 0.06, x: b.x, y: this.head(enemy).y, text: 'ひらり♡', style: 'heal' });
    else this.fx({ type: 'damage', delay: d + 0.06, x: b.x, y: this.head(enemy).y, text: String(dmg), style: 'enemy' });
    this.emit('se', { id: weapon === 'sword' ? 'slash' : 'thud', tx: enemy.tx, ty: enemy.ty, delay: d });

    if (enemy.hp > 0 && !touched && !dodged) {
      this.emit('anim', { unit: enemy, tag: 'hit', delay: d + 0.05 });
      // 永続能力：仕返しのキス
      if (hs.mp > 0 && Math.random() < perkAdd(p, enemy.speciesId, 'counterKiss')) {
        const back = Math.min(this.mpRoom(), Math.round(B.battle.mpDrainBase * B.battle.touch.mpRate * lvMul(enemy.level, B)));
        hs.mp -= back;
        const hb0 = this.body(hero);
        this.fx({ type: 'hearts', delay: d + 0.2, x: hb0.x, y: hb0.y - 24, count: 5, size: 0.8 });
        this.fx({ type: 'damage', delay: d + 0.25, x: hb0.x, y: this.head(hero).y - 30, text: `MP -${back}`, style: 'mp' });
        this.later(0.2, () => this.speak(enemy, 'いたぁい……仕返し、ちゅっ♡'));
      }
    }
    if (!touched && !dodged) this.eliteThorns(enemy, d);   // エリートの甘い棘
    if (touched) this.touchCheck(enemy, d, touchGear, true);
    if (enemy.hp <= 0) this.killEnemy(enemy, d + 0.1);
    else if (countered) this.counterShowOff(enemy, d + 0.1);
  },

  // 攻撃できるマス：剣は正面と斜め前の 3 マス、槍はそれに正面 2 マス先、斧はまわり 8 マス、拳は正面の 1 マス
  attackTiles(dx, dy, weapon = this.hs.weapon) {
    const hero = this.exp.hero;
    if (!dx && !dy) return [];
    const kind = attackKindOf(this.save, weapon);
    if (kind === 'axe') {
      const all = [];
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (x || y) all.push({ tx: hero.tx + x, ty: hero.ty + y });
      return all;
    }
    const front = [{ dx, dy }];
    if (kind !== 'fist') {
      if (dx && dy) front.push({ dx, dy: 0 }, { dx: 0, dy });
      else if (dx) front.push({ dx, dy: -1 }, { dx, dy: 1 });
      else front.push({ dx: -1, dy }, { dx: 1, dy });
    }
    // 槍：正面の 2 マス先（あいだが壁なら届かない）
    if (kind === 'spear' && this.exp.walk?.(hero.tx + dx, hero.ty + dy) !== false) front.push({ dx: dx * 2, dy: dy * 2 });
    return front.map((d) => ({ tx: hero.tx + d.dx, ty: hero.ty + d.dy }));
  },

  /** 拳で、チャームポイントに触れてしまうか（拳の型・技能「触れない拳」・グローブで下がる） */
  rollTouch(enemy) {
    const { B, p } = this;
    const attr = this.attrOf(enemy.speciesId);
    const chance = Math.max(0, B.weapons.fist.touchChance + touchChanceAddFor(enemy.speciesId, attr, B, p) + perkAdd(p, enemy.speciesId, 'touchTrap') + touchChanceAdd(this.save, B));
    return Math.random() < chance;
  },

  // 向いている方向へ攻撃（剣は 3 マス）。当たった数と、連撃が起きたかを返す
  heroAttackDir(dx, dy) {
    const { B } = this;
    const weapon = this.hs.weapon === 'fist' ? 'fist' : 'sword';
    const targets = this.attackTiles(dx, dy, weapon)
      .map((t) => this.exp.unitAt(t.tx, t.ty))
      .filter((u) => u?.kind === 'enemy' && u.hp > 0);
    if (!targets.length) return { hits: 0, combo: false };
    this.touchedOnAttack = false;
    for (const u of targets) if (this.exp.units.includes(u)) this.heroAttack(u);
    // 連撃：攻撃が当たったとき、もう一度自分のターン。チャームポイントに触れてしまったら止まる
    const chain = this.comboChain ?? 0;
    const combo = !this.touchedOnAttack && !this.bound && !this.defeated && chain < B.turn.comboMax
      && this.exp.units.some((u) => u.kind === 'enemy') && Math.random() < comboRateFor(this.save, B, weapon);   // 剣の型・技能「連撃」で上がる
    this.comboChain = combo ? chain + 1 : 0;
    if (combo) {
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: this.head(this.exp.hero).y - 70, text: chain ? `連撃発生！×${chain + 2}` : '連撃発生！', color: '#ffe066', size: 30, life: 1.1, wobble: 0.08 });
      this.fx({ type: 'ring', delay: 0.1, x: hb.x, y: hb.y, r: 60, color: '#ffe066', width: 4, alpha: 0.8, life: 0.5 });
      this.emit('se', { id: 'skillEvolve', gain: 0.6 });
      this.emit('log', 'heroCombo', { n: chain + 2 });
    } else if (this.touchedOnAttack && chain > 0) {
      this.emit('log', 'heroComboStop', {});
    }
    return { hits: targets.length, combo };
  },

  // 拳で非拘束の敵を殴ったときの接触ペナルティ（5.3）
  // gear: 触れたがりの手袋など。着けていると必ず触れてしまう（剣でも）
  // forced：もう触れてしまったと決まっている（heroAttack で、ダメージを無しにしたとき）
  touchCheck(enemy, d, gear = null, forced = false) {
    // 余韻中でも、癖は進む
    const { B, p } = this;
    const hs = this.hs;
    const hero = this.exp.hero;
    const attr = this.attrOf(enemy.speciesId);
    if (!gear && !forced && !this.rollTouch(enemy)) return;
    this.touchedOnAttack = true;   // チャームポイントに触れてしまった：連撃は止まる
    if (gear) this.gearTouchFx(enemy, attr, d, gear);

    const kind = Math.floor(Math.random() * 3);
    let effect;
    if (kind === 0) {
      this.stunTurns += 1;
      effect = '行動不能';
    } else if (kind === 1) {
      const lose = Math.min(this.mpRoom(), Math.round(B.battle.mpDrainBase * B.battle.touch.mpRate * lvMul(enemy.level, B)));
      hs.mp -= lose;
      effect = `MP -${lose}`;
    } else {
      const cur = p.resistances[attr] ?? 0;
      const next = Math.max(B.resist.floor, cur - B.battle.touch.resistDrop);
      p.resistances[attr] = next;
      effect = `${ATTRS[attr].label}耐性 ${cur} → ${next}`;
    }

    const th = p.debuffs.touchHabit;
    th.count += 1;
    const stage = Math.min(B.habit.touchMax, Math.floor(th.count / B.habit.touchPerStage));
    if (stage > th.stage) {
      th.stage = stage;
      this.emit('log', 'touchHabitUp', { stage });
      this.deepenDebuff('touch', '接触の記憶');
    }

    this.abilityEvents(addAbilityProgress(p, enemy.speciesId, 'weaknessLearn', B, { pts: 1, grownThisBattle: this.grown }));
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
      if (this.exp.units.includes(enemy)) this.speak(enemy, lines[Math.floor(Math.random() * lines.length)]);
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

  killEnemy(enemy, d) {
    const { B } = this;
    const hs = this.hs;
    const hero = this.exp.hero;
    const exp = Math.round(expReward(enemy.level, B) * this.eco.expRewardMul() * Math.max(0.3, perkMul(this.p, enemy.speciesId, 'stingyExp')) * expScale(hs.level, B) * (enemy.elite ? B.elite.expMul : 1));
    if (enemy.elite) this.eliteDeath(enemy, d);   // エリートの置き土産
    hs.exp += exp;
    this.eco.killReward(enemy);
    this.floorOnKill(enemy);   // 組み合わせ技の試練：二人とも倒した
    thiefReturn(this, enemy);   // 盗賊：盗まれていた雪辱ポイントを取り返す

    this.emit('learning', recordMarkEvent(this.p, enemy.speciesId, 'kill', B));
    const b = this.body(enemy);
    this.fx({ type: 'poof', delay: d, x: b.x, y: b.y });
    this.emit('log', 'enemyDown', { name: enemy.name, exp });
    this.exp.removeUnit(enemy);
    // 技能「勝利の一息」：倒すたびに MP が戻る
    const heal = Math.min(hs.maxMp - hs.mp, Math.round(hs.maxMp * killHealRate(this.save, B)));
    if (heal > 0) {
      hs.mp += heal;
      const hb0 = this.body(hero);
      this.fx({ type: 'damage', delay: d + 0.2, x: hb0.x, y: this.head(hero).y - 20, text: `MP +${heal}`, style: 'heal' });
    }
    this.runSkillOnKill();   // 何体か倒すごとに、その冒険だけの技能を選べる

    let ups = 0;
    while (hs.level < B.battle.heroLevelMax && hs.exp >= expNeeded(hs.level, B)) {
      hs.exp -= expNeeded(hs.level, B);
      hs.level += 1;
      ups += 1;
      // 最大HPは、そのランで初めて届いたレベルのときだけ増える（レベルダウンでは減らないため）
      hs.hpLevel = Math.max(hs.hpLevel ?? hs.level - 1, hs.level - 1);
      if (hs.level > hs.hpLevel) {
        hs.maxHp += B.battle.levelUp.hp;
        hs.hpLevel = hs.level;
      }
      hs.maxMp += B.battle.levelUp.mp;
    }
    if (ups > 0) {
      this.runStats();
      hs.hp = Math.min(hs.maxHp, hs.hp + Math.round(hs.maxHp * B.battle.levelUp.healRate));   // 上がったときに 1 回だけ
      this.emit('log', 'heroLevelUp', { level: hs.level, ups });
      const hb = this.body(hero);
      this.fx({ type: 'sparkle', delay: d + 0.15, x: hb.x, y: hb.y });
    }
    this.emit('persist');
  },
};
