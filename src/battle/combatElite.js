// File: src/battle/combatElite.js
// エリート個体：ときどき現れる、オーラをまとった強い子。どの種族でもなりうる（種族の格ではなく、その個体だけ）。
// みなタフ（主人公から受けるダメージが減る）で、さらに厄介な能力を 1 つ持つ（balance.js の elite.traits）。
// 見た目はオーラ（ui/dungeonView.js）と頭上の札（ui/enemyLabels.js）、ミニマップでは、見えていなくても場所が分かる（ui/minimap.js）。
// あわせて、敵の HP の回復は「主人公が絶頂したとき、絶頂させた子が最大 HP の半分」だけ（enemyClimaxHeal）。
import { chebyshev } from '../dungeon/gridMath.js';
import { hasAbility } from './combatAdventurer.js';
import { perkMul } from './enemyPerks.js';
import { conditionOfRace } from './economy.js';
import { styleToughMul } from './enemyStyle.js';

export const isElite = (u) => Boolean(u?.elite);
export const eliteHas = (u, trait) => u?.elite?.trait === trait;

/**
 * 主人公から受けるダメージの倍率（攻撃・スキル・魔法、すべて）。
 * 主人公の攻撃は最大 HP の割合で入るので、硬さは HP の多さではなく、この倍率で出す
 */
export function damageTakenMul(c, u) {
  const B = c.B;
  let mul = u.toughMul ?? 1;
  if (isElite(u)) mul *= B.elite.toughMul;
  if (hasAbility(u, 'ironWall')) mul *= B.fallenAbility.ironWall.damageMul;
  if (hasAbility(u, 'vigorous')) mul *= B.fallenAbility.vigorous.damageMul;
  mul *= styleToughMul(c, u);   // 戦い方（どっしり・群れたがり など）
  // まわりの子を守る：エリートの「守護」（自分には効かない）
  let guard = 1;
  for (const o of c.exp.units) {
    if (o === u || o.kind !== 'enemy' || o.hp <= 0) continue;
    const d = chebyshev(o.tx, o.ty, u.tx, u.ty);
    if (eliteHas(o, 'guardian') && d <= B.elite.traits.guardian.range) guard = Math.min(guard, B.elite.traits.guardian.damageMul);
  }
  return mul * guard;
}

/** しぶとさ（永続能力）：受けるダメージが減る。出たときに決める */
export function spawnToughness(persistent, speciesId) {
  return 1 / perkMul(persistent, speciesId, 'stubbornLife');
}

export const eliteMethods = {
  /** この子をエリートにする（trait を省くと、ランダム） */
  makeElite(e, trait = null) {
    const T = this.B.elite.traits;
    const ids = Object.keys(T);
    e.elite = { trait: trait ?? ids[Math.floor(Math.random() * ids.length)], called: false };
    if (e.elite.trait === 'leech') e.bondPower = (e.bondPower ?? 1) * T.leech.mul;   // 吸精：吸う力が強い（拘束・技）
    return e;
  },

  /** 階の始まり：出た子のなかから、ときどきエリートを選ぶ（深い階ほど出やすい） */
  rollFloorElites(enemies) {
    const E = this.B.elite;
    const floor = this.save.currentRun?.floor ?? 1;
    const pool = enemies.filter((e) => e && !e.elite && !e.tout && !e.dojoRole && !e.comboId);
    let n = 0;
    for (let i = 0; i < E.maxPerFloor && pool.length; i++) {
      const chance = (E.floorChance + E.perFloor * (floor - 1)) * (i ? E.secondMul : 1);
      if (Math.random() >= chance) break;
      const e = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      this.makeElite(e);
      n += 1;
    }
    return n;
  },

  /** 援軍・声を聞きつけた子：まれにエリート（階の上限まで） */
  rollReinforceElite(e) {
    const E = this.B.elite;
    if (!e || e.elite) return false;
    const now = this.exp.units.filter((u) => u.kind === 'enemy' && u.elite).length;
    if (now >= E.maxPerFloor || Math.random() >= E.reinforceChance) return false;
    this.makeElite(e);
    if (this.exp.map.isVisible(e.tx, e.ty)) this.eliteNotice(e);
    return true;
  },

  /** 主人公がはじめてエリートを見た：知らせる */
  eliteNotice(e) {
    if (!e.elite || e.elite.noticed) return;
    e.elite.noticed = true;
    const T = this.B.elite.traits[e.elite.trait];
    const b = this.body(e);
    this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 40, text: `エリート・${T.name}`, color: '#ffd36b', size: 22, life: 1.6 });
    this.fx({ type: 'ring', x: b.x, y: b.y + 30, r: 70, squash: 0.45, color: '#ffd36b', width: 4, alpha: 0.8, life: 0.6 });
    this.emit('se', { id: 'pairStage', tx: e.tx, ty: e.ty, gain: 0.6 });
    this.emit('log', 'eliteSeen', { name: e.name, trait: T.name, desc: T.desc });
  },

  /** エリートの、ターンごとの能力（exploration.actEnemy の始めに） */
  eliteTurn(e) {
    if (!e.elite || e.hp <= 0) return;
    const E = this.B.elite;
    const hero = this.exp.hero;
    const seen = this.exp.map.isVisible(e.tx, e.ty);
    if (seen) this.eliteNotice(e);
    const d = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
    if (eliteHas(e, 'allure') && d <= E.traits.allure.range && !this.defeated && !this.climax.isClimax()) {
      // 魅惑の香：近くにいるだけで、MP が漏れ、その子の蓄積デバフが溜まる
      const A = E.traits.allure;
      const lose = Math.min(this.mpRoom(), Math.max(1, Math.round(this.hs.maxMp * A.mpRate)));
      if (lose > 0) {
        this.hs.mp -= lose;
        this.gainDrainExperience(e, lose, { shown: 0 });
        const hb = this.body(hero);
        const th = this.theme(e);
        this.fx({ type: 'flow', from: { x: hb.x, y: this.head(hero).y + 6 }, to: this.head(e), shapes: ['heart', 'dot'], colors: [th.main, '#ffd36b'], count: 6, size: [3, 6], life: 0.7, glow: true });
        this.fx({ type: 'damage', delay: 0.1, x: hb.x + 20, y: this.head(hero).y - 14, text: `MP -${lose}`, style: 'mp' });
      }
      const cid = conditionOfRace(e.speciesId);
      if (cid) this.handleEvents(this.conditions.gain(cid, A.cond, { floorKey: this.floorKey() }), e, null);
    }
    if (eliteHas(e, 'regen')) {
      // 再生：数ターンごとに少し回復
      const R = E.traits.regen;
      e.elite.regenT = (e.elite.regenT ?? 0) + 1;
      if (e.elite.regenT >= R.everyTurns && e.hp < e.maxHp) {
        e.elite.regenT = 0;
        const heal = Math.min(e.maxHp - e.hp, Math.max(1, Math.round(e.maxHp * R.rate)));
        e.hp += heal;
        if (seen) {
          const b = this.body(e);
          this.fx({ type: 'damage', delay: 0.1, x: b.x + 22, y: this.head(e).y - 6, text: `HP +${heal}`, style: 'heal' });
          this.fx({ type: 'burst', x: b.x, y: b.y - 24, shapes: ['heart', 'dot'], colors: ['#9dffb0', '#ffd36b'], count: 8, speed: [30, 80], size: [4, 7], life: 0.8, gravity: -50 });
        }
      }
    }
    if (eliteHas(e, 'gaze') && seen && d <= E.traits.gaze.range && !this.bound && !this.defeated && !this.climax.isClimax()) {
      // 魅了の眼：目が合うと、ときどき魅了される
      const G = E.traits.gaze;
      if ((e.elite.gazeCd ?? 0) > 0) e.elite.gazeCd -= 1;
      else if (Math.random() < G.chance && !this.conditions.has('charmed')) {
        e.elite.gazeCd = G.cooldown;
        const b = this.body(e);
        const th = this.theme(e);
        this.fx({ type: 'flow', from: this.head(e), to: this.head(hero), shapes: ['heart', 'heartLine'], colors: [th.main, '#ffd36b'], count: 10, size: [4, 7], life: 0.6, glow: true });
        this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 34, text: '……こっち、見て♡', color: th.main, size: 20, life: 1.3 });
        this.handleEvents(this.conditions.addStatus('charmed', 1), e, null);
        this.emit('log', 'eliteGaze', { name: e.name });
      }
    }
    if (eliteHas(e, 'caller') && !e.elite.called && seen && d <= E.traits.caller.sightRange) {
      // 呼び声：主人公を見つけると、仲間を呼ぶ（1 回だけ）
      e.elite.called = true;
      const come = this.exp.eliteCall?.(e, E.traits.caller.count) ?? 0;
      const b = this.body(e);
      this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 34, text: 'みんなー、こっちこっち♡', color: this.theme(e).main, size: 20, life: 1.5 });
      this.fx({ type: 'ring', x: b.x, y: b.y - 20, r: 120, color: '#ffd36b', width: 3, alpha: 0.6, life: 0.8 });
      this.emit('se', { id: 'holyChime', tx: e.tx, ty: e.ty, gain: 0.6 });
      if (come > 0) this.emit('log', 'eliteCall', { name: e.name, count: come });
    }
  },

  /** 幻惑の身のこなし：通常攻撃をかわすか */
  eliteDodges(e) {
    return eliteHas(e, 'elusive') && Math.random() < this.B.elite.traits.elusive.dodge;
  },

  /** 甘い棘：通常攻撃を当てたら、MP を吸い返される */
  eliteThorns(e, delay = 0) {
    if (!eliteHas(e, 'thorns') || e.hp <= 0) return;
    const T = this.B.elite.traits.thorns;
    const hero = this.exp.hero;
    const back = Math.min(this.mpRoom(), Math.max(1, Math.round(this.hs.maxMp * T.mpRate)));
    if (back > 0) {
      this.hs.mp -= back;
      this.gainDrainExperience(e, back, { shown: 0 });
      const hb = this.body(hero);
      this.fx({ type: 'flow', delay: delay + 0.15, from: { x: hb.x, y: this.head(hero).y + 6 }, to: this.head(e), shapes: ['heart', 'dot'], colors: [this.theme(e).main, '#ffd36b'], count: 6, size: [3, 6], life: 0.5, glow: true });
      this.fx({ type: 'damage', delay: delay + 0.25, x: hb.x - 20, y: this.head(hero).y - 30, text: `MP -${back}`, style: 'mp' });
    }
    const cid = conditionOfRace(e.speciesId);
    if (cid) this.handleEvents(this.conditions.gain(cid, T.cond, { floorKey: this.floorKey() }), e, null);
  },

  /** 置き土産：エリートを倒すと、甘い香りが弾ける */
  eliteDeath(e, delay = 0) {
    if (!eliteHas(e, 'lastWish')) return;
    const T = this.B.elite.traits.lastWish;
    const hero = this.exp.hero;
    const lose = Math.min(this.mpRoom(), Math.max(1, Math.round(this.hs.maxMp * T.mpRate)));
    this.hs.mp -= lose;
    const gain = this.addDensity(T.density);
    const b = this.body(e);
    const hb = this.body(hero);
    const th = this.theme(e);
    this.fx({ type: 'cloud', delay, from: b, to: hb, colors: [th.main, '#ffd36b', '#ffd6ec'], count: 16, r: [20, 70], life: 1.4, spread: 70, lift: 16 });
    this.fx({ type: 'callout', delay, x: b.x, y: this.head(e).y - 30, text: 'おみやげ、あげる……♡', color: th.main, size: 20, life: 1.4 });
    if (lose > 0) this.fx({ type: 'damage', delay: delay + 0.4, x: hb.x, y: this.head(hero).y - 20, text: `MP -${lose}`, style: 'mp' });
    if (gain > 0) this.densityPopup(gain, 2);
    this.emit('log', 'eliteLastWish', { name: e.name, mp: lose, density: Math.round(gain) });
  },

  /** 主人公が絶頂した：絶頂させた子たちの HP が、最大 HP の半分だけ戻る（敵の HP が戻るのは、このときだけ） */
  enemyClimaxHeal() {
    const rate = this.B.enemy.climaxHealRate;
    for (const { unit } of this.climaxBinders()) {
      if (!unit || unit.hp <= 0 || unit.hp >= unit.maxHp) continue;
      const heal = Math.min(unit.maxHp - unit.hp, Math.max(1, Math.round(unit.maxHp * rate)));
      unit.hp += heal;
      if (!this.exp.units.includes(unit)) continue;
      const b = this.body(unit);
      this.fx({ type: 'damage', delay: 0.5, x: b.x + 22, y: this.head(unit).y - 6, text: `HP +${heal}`, style: 'heal' });
      this.fx({ type: 'burst', delay: 0.5, x: b.x, y: b.y - 24, shapes: ['heart', 'dot'], colors: [this.theme(unit).main, '#9dffb0'], count: 8, speed: [30, 90], size: [4, 7], life: 0.8, gravity: -50 });
    }
  }
};
