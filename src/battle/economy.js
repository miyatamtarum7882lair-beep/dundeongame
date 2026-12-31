// File: src/battle/economy.js
import { heroNodePick } from './spill/common.js';
import { heroNodeDef } from './heroWeb.js';
// お金・貢ぎ・装備・アイテム・拠点の強化。
//   所持金        save.currentRun.gold（ランごと。敗北するとすべて貢がされる）
//   装備          武器 hero.weaponItem・防具 persistent.equipment.armor・装飾品 currentRun.relics / relicBag（data/equipment.js。どれもその冒険だけ）
//   アイテム      save.persistent.consumables[id] = 個数
//   貢いだ額      save.persistent.tributes[raceId]
//   拠点          save.persistent.baseUpgrades[id] = 段階、雪辱ポイントは persistent.rp
import { ATTRS } from '../data/enemies.js';
import { CONDITIONS } from '../data/conditioning.js';
import { ITEMS } from '../data/shopCatalog.js';
import { honeyPlan, openDreamMap } from './items.js';
import { ARMORS, armorMpRate } from '../data/equipment.js';
import { fallRpMul } from '../data/fallBlessings.js';
import { shiftCorruption } from '../data/corruption.js';
import { expGainMul, resistBonus, relicEff, manaCostMul, heroCapacityBonus } from './heroBonus.js';
import { easePermanentDebuff, listPermanentDebuffs } from './permanentDebuffs.js';
import { RUN_SKILLS_BY_ID, runSkillCandidates, slotOpenFor, runSkillDesc, skillLevelDiff } from '../data/runSkills.js';
import { pamperHealMul } from './girls/stage3/pamperOnee.js';
import { heroGoldMul, heroVialMul } from './heroUps.js';
import { pick } from '../core/util.js';

// 拠点で積み上げた強化を、吸い取ったときの台詞
const UPGRADE_DRAIN_LINES = [
  'その強さ、あなたが頑張って手に入れたんでしょ？ ……ふふ、わたしがもらってあげる♡',
  '拠点で、こつこつ鍛えてたんだ？ ……それ、いただくね',
  'ほら、ひとつ減った。せっかく積み上げたのにね♡',
  'この力、あったかい……あなたの努力の味がする',
  '取られてるのに、止めないんだ？ ふふ、ありがと♡'
];

export function ensureEconomy(p) {
  p.equipment ??= {};
  // 前の「部位ごとの装備・袋・贈り物」は、防具 1 枠になった（どれもその冒険だけの物なので、引き継がない）
  if ('slots' in p.equipment || 'bag' in p.equipment) {
    delete p.equipment.slots;
    delete p.equipment.bag;
  }
  if (p.equipment.armor === undefined) p.equipment.armor = null;
  p.consumables ??= {};
  for (const id of Object.keys(ITEMS)) p.consumables[id] ??= 0;
  p.tributes ??= {};
  p.baseUpgrades ??= {};
  return p;
}

export class Economy {
  /** @param {import('./combat.js').Combat} combat */
  constructor(combat) {
    this.combat = combat;
  }

  get B() { return this.combat.B; }
  get p() { return ensureEconomy(this.combat.p); }
  get run() { return this.combat.save.currentRun; }

  // ---- 耐性（基本値 + 装備 + 拠点）----
  // forEscape：脱出のクリック数に使うとき（特別な階の耐性ダウンは入れない）
  resistanceOf(attr, { forEscape = false } = {}) {
    const v = (this.p.resistances[attr] ?? 0) + this.resistOffset(attr, { forEscape });   // 2026-12-12：耐性は -100〜100。下がった耐性（マイナス）も、そのまま効く（前は 0 で止めていた）
    return this.clampResistShown(v);   // 耐性は -100〜100（2026-12-12）
  }

  clampResistShown(v) { return Math.max(this.B.resist?.floor ?? -100, Math.min(this.B.resist?.cap ?? 100, v)); }

  /** 素の耐性（p.resistances）に足される分：○の階・技能やレリック・防具・拠点の強化（2026-12-13：デバッグの立て札が、左の表示と同じ値で書けるように） */
  resistOffset(attr, { forEscape = false } = {}) {
    let v = 0;
    if (!forEscape) v -= this.combat.floorResistDrop?.(attr) ?? 0;   // ○の階
    if (!forEscape) v += resistBonus(this.combat.save, this.B);   // 技能「心の盾」（脱出のクリック数には入れない）
    v += this.armorResist(attr);
    // 拠点の強化「心の鎧」は 2026-12-16 にやめた（吸われる量を減らすノードはない。段が残っていても効かない）
    return v;
  }

  /** 着けている防具（溶かされていなければ） */
  armor() {
    const a = this.p.equipment.armor;
    return a?.kind === 'armor' && a.dur > 0 ? a : null;
  }

  armorResist(attr) {
    return this.armor()?.resists?.[attr] ?? 0;
  }

  /**
   * 防具の最大MPを、いま着ている物に合わせる（着替え・溶けた・冒険の始まり・拠点）。
   * hero.armorMp：防具で足している分。着ていない時の最大MP × mpRate
   */
  syncArmorMp() {
    const hero = this.run.hero;
    if (!hero) return 0;
    const had = hero.armorMp ?? 0;
    const base = Math.max(1, hero.maxMp - had);
    const want = Math.round(base * armorMpRate(this.armor()));
    const d = want - had;
    if (!d) return 0;
    hero.maxMp = Math.max(1, hero.maxMp + d);
    hero.mp = Math.max(0, Math.min(hero.maxMp, hero.mp + Math.max(0, d)));
    hero.armorMp = want;
    return d;
  }

  // 攻撃すると必ずチャームポイントに触れてしまう防具（触れたがりの手袋）
  touchGear() {
    const a = this.armor();
    return a && (a.touchAlways || ARMORS[a.id]?.touchAlways) ? a : null;
  }

  attackMul() {
    const a = this.armor();
    return a ? (a.attackMul ?? ARMORS[a.id]?.attackMul ?? 1) : 1;
  }

  // その種族から受ける吸収の倍率（貢いだ額。永続能力「貢がせ上手」で伸びる）
  drainMulFrom(raceId) {
    const T = this.B.tribute;
    const tribute = Math.min(T.drainCap, (this.p.tributes[raceId] ?? 0) * T.drainPerGold);
    return 1 + tribute;
  }

  // ---- お金 ----
  gainGold(amount, x, y) {
    const c = this.combat;
    const n = Math.max(0, Math.round(amount * relicEff(this.combat.save).goldMul * heroGoldMul(this.combat.save, this.B)));   // 招き猫の根付・黄金の首輪・金運・黄金の夢
    if (!n) return 0;
    this.run.gold += n;
    if (x !== undefined) c.fx({ type: 'damage', delay: 0.3, x, y, text: `+${n}G`, style: 'heal' });
    c.emit('log', 'goldGain', { amount: n, total: this.run.gold });
    return n;
  }

  killReward(enemy) {
    const K = this.B.economy.killGold;
    const b = this.combat.body(enemy);
    this.gainGold((K.base + K.perLevel * enemy.level) * (enemy.elite ? this.B.elite.goldMul : 1), b.x, this.combat.head(enemy).y - 20);
  }

  expRewardMul() {
    return expGainMul(this.combat.save, this.B);   // 経験の心得・技能「経験の糧」
  }

  // 盗む技が当たった：お金と、ときどきアイテムを盗まれる
  steal(e, skillId) {
    const S = this.B.economy.steal[skillId];
    if (!S) return;
    const c = this.combat;
    const hb = c.body(c.exp.hero);
    const hy = c.head(c.exp.hero).y;
    const itemChance = S.item;
    const gold = Math.min(this.run.gold, Math.round(this.run.gold * Math.min(1, S.gold ?? 0)));
    if (gold > 0) {
      this.run.gold -= gold;
      this.p.tributes[e.speciesId] = (this.p.tributes[e.speciesId] ?? 0) + gold;
      c.emit('log', 'goldStolen', { name: e.name, amount: gold });
      c.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 10 }, to: c.head(e), shapes: ['dot', 'heart'], colors: ['#ffd36b', '#fff2b0', c.theme(e).main], count: 12, size: [4, 7], life: 0.6, glow: true });
      c.fx({ type: 'damage', delay: 0.2, x: hb.x, y: hy - 70, text: `-${gold}G`, style: 'mp' });
      c.emit('se', { id: 'coinTribute', tx: e.tx, ty: e.ty, gain: 0.7 });
      c.emit('se', { id: 'itemStolen', tx: e.tx, ty: e.ty, delay: 0.15, gain: 0.7 });   // 2026-12-11：くすねられた音
    }
    if (itemChance && Math.random() < itemChance) {
      const owned = Object.entries(this.p.consumables).filter(([, n]) => n > 0).map(([id]) => id);
      if (owned.length) {
        const id = owned[Math.floor(Math.random() * owned.length)];
        this.p.consumables[id] -= 1;
        // 2026-11-27：盗まれた物は、それきり（取り返す・買い戻すクエストは削除）
        c.emit('log', 'itemStolen', { name: e.name, item: ITEMS[id].name });
        c.emit('se', { id: 'itemStolen', tx: e.tx, ty: e.ty, delay: 0.35 });   // 2026-12-11：前は無音
        c.fx({ type: 'callout', delay: 0.35, x: c.body(e).x, y: c.head(e).y - 30, text: pick([`${ITEMS[id].name}、もーらい♡`, `${ITEMS[id].name}、いただき♡`, `あ、${ITEMS[id].name}みっけ♡`, `${ITEMS[id].name}、借りてくね？`, `${ITEMS[id].name}、返してほしい？ ふふ`]), color: c.theme(e).main, size: 18 });
      }
    }
  }

  // 勇者のウェブは、星から外の輪の順に奪う。
  // 器を失うと、いまの上限もその場で下がる。
  drainBaseUpgrade(e) {
    const c = this.combat;
    const p = this.p;
    if (!e) return null;
    const id = heroNodePick(p, this.run);
    if (!id || !c.closeHeroNode(id, { mode: 'absorb', by: e })) return null;
    const after = id.startsWith('s:') ? this.run.runSkills[id.slice(2)] ?? 0 : 0;
    const up = heroNodeDef(id);
    const hero = c.exp.hero;
    const hb = c.body(hero);
    const hy = c.head(hero).y;
    const th = c.theme(e);
    // 演出：主人公の体から、淡い青の加護が抜け出て、その子の色に染まって吸い込まれる
    c.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 70, color: '#9fe3ff', width: 5, alpha: 0.9, life: 0.6 });
    c.fx({ type: 'flow', delay: 0.2, from: { x: hb.x, y: hb.y - 10 }, to: c.head(e), shapes: ['star', 'heart', 'dot'], colors: ['#9fe3ff', '#ffffff', th.main], count: 28, size: [5, 10], life: 0.9, glow: true });
    c.fx({ type: 'callout', delay: 0.1, x: hb.x, y: hy - 120, text: `「${up.name}」が、吸われていく……`, color: '#9fe3ff', size: 24, life: 2.0, rise: 12 });
    c.fx({ type: 'burst', delay: 1.0, x: c.body(e).x, y: c.head(e).y, shapes: ['heart', 'star'], colors: [th.main, '#9fe3ff', '#ffffff'], count: 18, speed: [60, 160], size: [5, 9], life: 1.0, gravity: -40, glow: true });
    c.emit('se', { id: 'levelDown', gain: 0.9 });
    c.emit('se', { id: 'succubusSuck', delay: 0.2, tx: e.tx, ty: e.ty });
    c.later(0.8, () => {
      if (c.exp.units.includes(e)) c.speak(e, pick(UPGRADE_DRAIN_LINES));
      c.gainDrainExperience(e, this.B.rpDrain.expPerLevel, { fromHero: false });
    });
    c.emit('log', 'baseUpgradeDrained', { name: e.name, upgrade: up.name });
    c.emit('persist');
    return { id, name: up.name, before: after + 1, after };
  }

  // 拘束中のおねだりに、お金を差し出す（貢ぎ）。脱出が進む代わりに、その敵が強くなる
  tribute(unit) {
    const c = this.combat;
    const T = this.B.tribute;
    const bound = c.bound;
    if (!bound || this.run.gold < T.min) return 0;
    const amount = Math.max(T.min, Math.round(this.run.gold * T.rate));
    this.run.gold -= amount;
    this.p.tributes[unit.speciesId] = (this.p.tributes[unit.speciesId] ?? 0) + amount;
    bound.escapeProgress = Math.min(bound.requiredClicks, bound.escapeProgress + bound.requiredClicks * T.escapeGain);
    const hb = c.body(c.exp.hero);
    const th = c.theme(unit);
    c.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 10 }, to: c.head(unit), shapes: ['dot', 'dot', 'heart'], colors: ['#ffd36b', '#fff2b0', th.main], count: 22, size: [4, 8], life: 0.7, glow: true });
    c.fx({ type: 'callout', delay: 0.2, x: c.body(unit).x, y: c.head(unit).y - 34, text: `${amount}G、ごちそうさま♡`, color: th.main, size: 22 });
    c.emit('se', { id: 'coinTribute', tx: unit.tx, ty: unit.ty });
    c.emit('log', 'tribute', { name: unit.name, amount, total: this.p.tributes[unit.speciesId] });
    c.later(0.6, () => c.gainDrainExperience(unit, amount * T.expPerGold, { fromHero: false }));
    c.emit('persist');
    return amount;
  }

  // 拘束の吸収1回ごとに、責められた部位を覆う防具が溶かされる
  wearGear(binders) {
    const c = this.combat;
    for (const { attr, unit } of binders) {
      const item = this.armor();
      if (!item || !item.resists?.[attr]) continue;
      item.dur = Math.max(0, item.dur - this.B.economy.gearWearPerPulse);
      if (item.dur > 0) continue;
      this.p.equipment.armor = null;
      this.syncArmorMp();   // 溶けたら、増えていた最大MPも戻る
      const hb = c.body(c.exp.hero);
      c.emit('log', 'gearMelted', { name: unit.name, item: item.name });
      c.emit('se', { id: 'gearMelt', tx: unit.tx, ty: unit.ty });
      c.fx({ type: 'burst', x: hb.x, y: hb.y - 10, shapes: ['bubble', 'heart'], colors: ['#ff9fd0', '#ffd6ec', '#c2006b'], count: 18, speed: [40, 140], size: [4, 9], life: 1.1, gravity: 120 });
      c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 60, text: `${item.name}が溶かされた…`, color: '#ff4fa3', size: 22, life: 1.6 });
    }
  }

  // ---- レリック（2026-11-24。装飾品をまとめた）----

  // ---- アイテム ----
  itemBlocked(id) {
    const c = this.combat;
    if (!this.p.baseUpgrades?.itemUse) return '道具の心得を失っている';
    if (!ITEMS[id] || ITEMS[id].passive || !(this.p.consumables[id] > 0)) return '持っていない';
    if (c.bound) return '拘束されていて使えない';
    if (c.defeated || c.climax?.isClimax?.()) return '今は使えない';
    const sealed = c.heroSealed?.({ items: true });
    if (sealed) return `${this.run.heroSeal?.label ?? '封印'}で使えない（あと ${sealed} ターン）`;
    if (id === 'dreamMap' && (!c.exp?.map || c.exp.map.dreamMap)) return 'この階の地図は開いている';
    if (id === 'levelHoney') {
      if (this.run.limit) return '限界中は使えない';
      if (!honeyPlan(c.hs, this.B).gain) return 'レベルは最大';
    }
    return '';
  }

  canUseItem(id) {
    return !this.itemBlocked(id);
  }

  useItem(id) {
    const why = this.itemBlocked(id);
    if (why) return { ok: false, message: why };
    const c = this.combat;
    const E = this.B.economy;
    this.p.consumables[id] -= 1;
    const hs = c.hs;
    const hb = c.body(c.exp.hero);
    const hy = c.head(c.exp.hero).y;
    let message = '';
    if (id === 'purifyingDrop') {
      c.conditions.clearStatuses();
      message = '体にまとわりつく誘惑が、すっと消えた';
    } else if (id === 'manaVial') {
      const n = Math.min(hs.maxMp - hs.mp, Math.round(hs.maxMp * E.manaVialRate * pamperHealMul(c) * heroVialMul(this.combat.save.persistent, this.B)));   // 深層「小瓶の心得」   // ひとりじめのお姉さんの依存
      hs.mp += n;
      c.fx({ type: 'damage', x: hb.x, y: hy - 20, text: `我慢 +${n}`, style: 'heal' });
      message = `我慢が ${n} 回復した`;
    } else if (id === 'purityWater') {
      const d = shiftCorruption(this.p, -this.B.fallItems.purityPts);
      c.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 90, color: '#9fe3ff', width: 6, alpha: 0.9, life: 0.9 });
      message = `冷たい水が、甘い熱を洗い流していく（堕ち度 ${d}）`;
    } else if (id === 'levelHoney') {
      const plan = honeyPlan(hs, this.B);
      this.run.honeyTaken = true;
      this.regainLevels(plan.gain);
      message = plan.text;
      c.fx({ type: 'damage', x: hb.x, y: hy - 20, text: `Lv +${plan.gain.toLocaleString('ja-JP')}`, style: 'heal' });
    } else if (id === 'dreamMap') {
      openDreamMap(c);
      c.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 140, color: '#c9f0ff', width: 6, alpha: 0.9, life: 1.1 });
      c.fx({ type: 'wash', color: '#9fe3ff', alpha: 0.18, mode: 'full', life: 0.8, inSec: 0.05 });
      message = 'この階の地形・階段・罠が見えるようになった';
    }
    c.fx({ type: 'burst', x: hb.x, y: hy, shapes: ['star', 'heart'], colors: ['#ffffff', '#9fe3ff', '#ffd6ec'], count: 12, speed: [40, 120], size: [4, 7], life: 0.8 });
    c.emit('se', { id: 'itemUse' });
    c.emit('log', 'itemUsed', { item: ITEMS[id].name, text: message });
    c.emit('persist');
    return { ok: true, message: `${ITEMS[id].name}：${message}` };
  }

  endTurn() {
  }

  // ---- 床で拾った武器・防具：拾ったときだけ持ち替えられる。いままでの物は、その場に置いていく ----
  equipPicked(item) {
    if (item.kind === 'weapon') {
      const hero = this.run.hero;
      const before = hero.weaponItem?.name ?? this.B.weapons[hero.weapon]?.name ?? '';
      hero.weapon = item.type;
      hero.weaponItem = item;
      delete hero.weaponLost;   // 盗まれて素手だった：新しい武器を拾えば、また戦える
      return { ok: true, message: `${item.name}に持ち替えた（${before}は置いていった）` };
    }
    const cur = this.p.equipment.armor;
    this.p.equipment.armor = item;
    const d = this.syncArmorMp();
    return { ok: true, message: `${item.name}を着た${d > 0 ? `（我慢の最大値 +${d}）` : ''}${cur ? `（${cur.name}は置いていった）` : ''}` };
  }

  /** 店の「この階」の名前。ボス戦の前のセーフティルームは、階の数に入らないので、手前の階と分ける（2026-12-31。手前の階で買うと、部屋の店が売り切れだった） */
  get shopFloor() { return this.run.haven ? `haven${this.run.haven}` : this.run.floor; }

  // 金の宝箱と行商の購入判定をそろえる。店を開いたあとに蜜を入手した場合も再確認する。
  itemFull(id) {
    return id === 'levelHoney' && (this.run.honeyTaken || this.p.consumables[id] >= ITEMS[id].max);
  }

  receiveItem(id) {
    if (this.itemFull(id)) return false;
    if (id === 'levelHoney') this.run.honeyTaken = true;
    this.p.consumables[id] += 1;
    return true;
  }

  // ---- 行商ちゃんの品ぞろえ：階ごとに 5 枠（道具 2・回復・永続デバフの解除・スキル）----
  merchantStock() {
    const run = this.run;
    if (run.merchantStock?.floor === this.shopFloor && run.merchantStock?.stage === run.stageId) return run.merchantStock.slots;
    const S = this.B.merchant.stock;
    const items = Object.keys(ITEMS).filter((id) => !ITEMS[id].passive && !this.itemFull(id));
    const pickItem = (not) => {
      const pool = items.filter((id) => !not.includes(id));
      return pool[Math.floor(Math.random() * pool.length)];
    };
    const slots = [];
    const a = pickItem([]);
    slots.push({ kind: 'item', id: a, base: ITEMS[a].price });
    const b = pickItem([a]);
    slots.push({ kind: 'item', id: b, base: ITEMS[b].price });
    slots.push({ kind: 'heal', base: S.heal });
    const deb = listPermanentDebuffs(this.p, this.B);   // 消せる永続デバフ（台帳）
    if (deb.length) {
      const d = deb[Math.floor(Math.random() * deb.length)];
      slots.push({ kind: 'cure', id: d.id, name: d.label, base: S.cure });
    } else {
      const c = pickItem([a, b]);
      slots.push({ kind: 'item', id: c, base: ITEMS[c].price });
    }
    // スキル：持っている武器のスキルと、ほかのスキル（それぞれの枠が空いているものだけ）
    const sk = this.p.baseUpgrades?.skillMemory ? runSkillCandidates(this.run, this.B, this.p).filter((s) => s.active) : [];
    if (sk.length) {
      const s = sk[Math.floor(Math.random() * sk.length)];
      slots.push({ kind: 'skill', id: s.id, base: S.skill });
    } else {
      const c = pickItem(slots.filter((x) => x.kind === 'item').map((x) => x.id));
      slots.push({ kind: 'item', id: c, base: ITEMS[c].price });
    }
    run.merchantStock = { floor: this.shopFloor, stage: run.stageId, slots };
    return slots;
  }

  buyStock(index, method) {
    const slot = this.merchantStock()[index];
    if (!slot || slot.sold) return { ok: false, message: '売り切れです♡' };
    const c = this.combat;
    if (slot.kind === 'item' && this.itemFull(slot.id)) return { ok: false, message: '蜜は冒険に 1 個まで' };
    if (slot.kind === 'skill' && !this.p.baseUpgrades?.skillMemory) return { ok: false, message: '技の記憶を失っている' };
    if (slot.kind === 'skill' && (this.run.runSkills?.[slot.id] ?? 0) >= RUN_SKILLS_BY_ID[slot.id].max) return { ok: false, message: 'すでに覚えている' };
    if (slot.kind === 'skill' && !slotOpenFor(this.run, this.B, RUN_SKILLS_BY_ID[slot.id])) return { ok: false, message: 'スキルの枠が、もういっぱいみたいですね' };
    const res = this.pay(this.price(slot.base), method);
    if (!res.ok) return res;
    slot.sold = true;
    if (slot.kind === 'item') this.receiveItem(slot.id);
    else if (slot.kind === 'heal') {
      const hs = c.hs;
      hs.mp = hs.maxMp;
      this.run.expDensity = 0;
      c.conditions.clearStatuses();
    } else if (slot.kind === 'cure') this.cureDebuff(slot.id);
    else if (slot.kind === 'skill') c.learnRunSkill(slot.id);
    c.emit('persist');
    return res;
  }

  /** 永続デバフを 1 段浅くする（debuffPanel の ID） */
  cureDebuff(id) {
    return easePermanentDebuff(this.p, this.B, id, 1);   // 台帳（battle/permanentDebuffs.js）
  }

  /** 品ぞろえの名前と説明 */
  stockInfo(slot) {
    if (slot.kind === 'item') return { name: ITEMS[slot.id].name, desc: ITEMS[slot.id].desc, icon: ITEMS[slot.id].icon ?? '◇' };
    if (slot.kind === 'heal') return { name: '甘い介抱', desc: '我慢を全回復して、経験値の濃さを 0 に。一時的な状態異常も消える', icon: '✚' };
    if (slot.kind === 'cure') return { name: `癖ほどき：${slot.name}`, desc: 'この永続デバフを、1 段浅くする', icon: '❀' };
    const s = RUN_SKILLS_BY_ID[slot.id];
    const n = this.run.runSkills?.[s.id] ?? 0;
    const lvTag = s.max > 1 && n > 0 ? ` Lv${n}→${n + 1}` : '';
    const manaMul = manaCostMul(this.combat.save, this.B);
    const diff = n > 0 ? skillLevelDiff(this.B, s.id, n, n + 1, manaMul).map((d) => `${d.label} ${d.before}→${d.after}`).join('・') : '';
    return { name: `スキル「${s.name}」${lvTag}`, desc: `${runSkillDesc(s, this.B, n + 1, manaMul)}（この冒険だけ）${diff ? `。次のレベル：${diff}` : ''}`, icon: s.icon };
  }

  // ---- 行商ちゃん（味方。お金だけで、値上がりも無い）----
  priceMul() {
    return 1 - 0.05 * (this.p.baseUpgrades.merchantDiscount ?? 0);
  }

  price(base) {
    return Math.max(1, Math.round(base * this.priceMul()));
  }

  /** いまの所持金で、買える・お願いできるものが、ひとつでもあるか（閉じたときの引き止め。ui/merchantPlea.js） */
  canBuyAny() {
    const r = this.restoreInfo();
    return this.merchantStock().some((s) => !s.sold && !(s.kind === 'item' && this.itemFull(s.id)) && this.price(s.base) <= this.run.gold) || (!r.used && r.n > 0 && r.price <= this.run.gold);
  }

  pay(gold) {
    if (this.run.gold < gold) return { ok: false, message: 'お金が足りない' };
    this.run.gold -= gold;
    return { ok: true, paidGold: gold };
  }

  /** この冒険で吸われたレベル（入ったときより下がった分） */
  levelsLostThisRun() {
    const e = this.run.entryHero;
    return e ? Math.max(0, e.level - this.combat.hs.level) : 0;
  }

  /** 力を呼び戻す：吸われたレベルの半分を戻す（階ごとに 1 回） */
  restoreInfo() {
    const lost = this.levelsLostThisRun();
    const n = Math.ceil(lost * Math.min(1, this.B.merchant.restore.share + this.B.baseUpgradeValues.restoreUp * (this.p.baseUpgrades?.restoreUp ?? 0)));
    const used = this.run.merchantRestoreFloor === `${this.run.stageId}:${this.shopFloor}`;
    return { lost, n, used, price: this.price(this.B.merchant.restore.price) };
  }

  restoreLevels() {
    const r = this.restoreInfo();
    if (r.used) return { ok: false, message: 'この階では、もうレベルを戻してもらった' };
    if (r.n <= 0) return { ok: false, message: '吸われたレベルは無い' };
    const res = this.pay(r.price);
    if (!res.ok) return res;
    this.regainLevels(r.n);
    this.run.merchantRestoreFloor = `${this.run.stageId}:${this.shopFloor}`;
    this.combat.emit('log', 'merchantRestore', { levels: r.n, level: this.combat.hs.level });
    this.combat.emit('persist');
    return { ...res, levels: r.n };
  }

  // 店と蜜で共通。吸収で減った最大我慢も元に戻し、いまの我慢と魔力はそのまま。
  regainLevels(n) {
    const hero = this.combat.hs;
    hero.level += n;
    hero.maxMp += n * this.B.battle.levelUp.mp;
    hero.exp = 0;
  }

  buyItem(id, method) {
    if (this.itemFull(id)) return { ok: false, message: '蜜は冒険に 1 個まで' };
    const res = this.pay(this.price(ITEMS[id].price), method);
    if (res.ok) this.receiveItem(id);
    return res;
  }

  // ---- 拠点 ----
  applyNewRun() {
    const p = this.p;
    const u = p.baseUpgrades;
    const drops = u.startDrop ?? 0;   // 雫の持ち込み
    if ((p.consumables.purifyingDrop ?? 0) < drops) p.consumables.purifyingDrop = drops;
    const vials = u.startVial ?? 0;   // 小瓶の持ち込み
    if ((p.consumables.manaVial ?? 0) < vials) p.consumables.manaVial = vials;
    this.applyBaseStats();
  }

  /** 器を奪われたときと、拾い戻したときは、上限だけを動かす。 */
  syncCapacity(keys, delay = 0.25) {
    if (!keys.some((k) => k === 'maxMp' || k === 'maxMana' || k === 'dreamDepth')) return;
    const hero = this.run.hero;
    const { maxMp, maxMana } = hero;
    this.applyBaseStats({ refill: false });
    for (const [kind, loss] of [['maxMp', maxMp - hero.maxMp], ['maxMana', maxMana - hero.maxMana]]) {
      if (loss > 0) this.combat.lossPopup?.(kind, loss, { delay });
    }
  }

  /** 反映済みの量との差だけを加える。再開時に消費した魔力まで戻さない。 */
  applyBaseStats({ refill = true } = {}) {
    const hero = this.run.hero;
    if (!hero) return;
    const { mp, mana } = heroCapacityBonus(this.p, this.B);
    const dMp = mp - (hero.upMp ?? 0);
    const dMana = mana - (hero.upMana ?? 0);
    hero.maxMp = Math.max(1, hero.maxMp + dMp);
    hero.maxMana = Math.max(1, hero.maxMana + dMana);
    hero.mp = Math.min(hero.maxMp, hero.mp + (refill ? Math.max(0, dMp) : 0));
    hero.mana = Math.min(hero.maxMana, hero.mana + (refill ? Math.max(0, dMana) : 0));
    hero.upMp = mp;
    hero.upMana = mana;
  }

  rpForDefeat(floor, climaxes) {
    const R = this.B.baseCamp.rpOnDefeat;
    return Math.round((R.base + R.perFloor * Math.max(0, floor - 1) + R.perClimax * climaxes) * fallRpMul(this.p, this.B));
  }
}

export function conditionOfRace(raceId) {
  return Object.keys(CONDITIONS).find((id) => CONDITIONS[id].source === raceId) ?? null;
}

export { ATTRS };
