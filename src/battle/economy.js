// File: src/battle/economy.js
// お金・貢ぎ・装備・敵からの贈り物（呪いの装備）・アイテム・拠点の強化。
//   所持金        save.currentRun.gold（ランごと。敗北するとすべて貢がされる）
//   装備          save.persistent.equipment = { slots: { mouth, hand, bust, hip, foot }, bag: [] }（ランをまたぐ）
//   アイテム      save.persistent.consumables[id] = 個数
//   盗まれた物    save.persistent.stolenItems = [{ id, raceId }]（行商ちゃんの店で買い戻せる）
//   貢いだ額      save.persistent.tributes[raceId]
//   拠点          save.persistent.baseUpgrades[id] = 段階、雪辱ポイントは persistent.rp
import { ENEMIES_BY_ID, ATTRS } from '../data/enemies.js';
import { CONDITIONS } from '../data/conditioning.js';
import { ITEMS, GEAR, SLOTS, GIFT_LINES, GIFT_ACHE, giftName, BASE_UPGRADES } from '../data/shopCatalog.js';
import { loseHeroExp } from './expDrain.js';
import { expNeeded } from './damage.js';
import { corruptionState } from '../data/corruption.js';
import { applyDreamToRun } from './dream.js';
import { perkMul } from './enemyPerks.js';
import { hasBlessing, fallRpMul } from '../data/fallBlessings.js';
import { shiftCorruption } from '../data/corruption.js';
import { expGainMul, resistBonus } from './heroBonus.js';
import { RELICS, hasCurse } from '../data/relics.js';
import { collectDebuffs } from '../ui/debuffPanel.js';
import { RUN_SKILLS_BY_ID, runSkillCandidates, slotOpenFor } from '../data/runSkills.js';

export function ensureEconomy(p) {
  p.equipment ??= {};
  p.equipment.slots ??= {};
  for (const s of SLOTS) p.equipment.slots[s] ??= null;
  p.equipment.bag ??= [];
  p.consumables ??= {};
  for (const id of Object.keys(ITEMS)) p.consumables[id] ??= 0;
  p.stolenItems ??= [];
  p.tributes ??= {};
  p.baseUpgrades ??= {};
  return p;
}

export function makeGear(id) {
  const g = GEAR[id];
  const item = { kind: 'gear', id, slot: g.slot, name: g.name, resist: g.resist, dur: g.dur, maxDur: g.dur };
  if (g.touchAlways) item.touchAlways = true;
  if (g.attackMul) item.attackMul = g.attackMul;
  return item;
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
    const p = this.p;
    let v = p.resistances[attr] ?? 0;
    if (!forEscape) v -= this.combat.floorResistDrop?.(attr) ?? 0;   // ○の階
    if (!forEscape) v -= this.combat.neonResistDrop?.(attr) ?? 0;    // 繁華街のネオン看板に見とれた
    if (!forEscape) v += resistBonus(this.combat.save, this.B);   // 技能「心の盾」（脱出のクリック数には入れない）
    const item = p.equipment.slots[attr];
    if (item?.kind === 'gear' && item.dur > 0) v += item.resist;
    if (item?.kind === 'gift') v -= this.B.gifts.resistDownPerLevel * item.level;
    v += 3 * (p.baseUpgrades.resistAll ?? 0);
    return v;
  }

  // 攻撃すると必ずチャームポイントに触れてしまう装備（触れたがりの手袋）
  touchGear() {
    for (const s of SLOTS) {
      const it = this.p.equipment.slots[s];
      if (it?.kind === 'gear' && it.dur > 0 && (it.touchAlways || GEAR[it.id]?.touchAlways)) return it;
    }
    return null;
  }

  attackMul() {
    let m = 1;
    for (const s of SLOTS) {
      const it = this.p.equipment.slots[s];
      if (it?.kind === 'gear' && it.dur > 0) m *= it.attackMul ?? GEAR[it.id]?.attackMul ?? 1;
    }
    return m;
  }

  giftsOf(raceId) {
    return SLOTS.map((s) => this.p.equipment.slots[s]).filter((it) => it?.kind === 'gift' && it.raceId === raceId);
  }

  giftLevel(raceId) {
    return this.giftsOf(raceId).reduce((sum, g) => sum + g.level, 0);
  }

  allGiftLevel() {
    return SLOTS.reduce((sum, s) => sum + (this.p.equipment.slots[s]?.kind === 'gift' ? this.p.equipment.slots[s].level : 0), 0);
  }

  // その種族から受ける吸収の倍率（贈り物の呪い・貢いだ額）
  drainMulFrom(raceId) {
    const T = this.B.tribute;
    const tribute = Math.min(T.drainCap, (this.p.tributes[raceId] ?? 0) * T.drainPerGold);
    return (1 + this.B.gifts.drainPerLevel * this.giftLevel(raceId)) * (1 + tribute);
  }

  escapeMulFrom(raceId) {
    return 1 + this.B.gifts.escapePerLevel * this.giftLevel(raceId);
  }

  // ---- お金 ----
  gainGold(amount, x, y) {
    const c = this.combat;
    const n = Math.max(0, Math.round(amount * (1 + this.B.gifts.goldBonusPerLevel * this.allGiftLevel())));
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
    const perfume = (this.run.perfumeTurns ?? 0) > 0 ? this.B.economy.perfumeExpMul : 1;
    return perfume * (1 + this.B.gifts.expBonusPerLevel * this.allGiftLevel()) * expGainMul(this.combat.save, this.B);   // 経験の心得・技能「経験の糧」
  }

  // 盗む技が当たった：お金と、ときどきアイテムを盗まれる
  steal(e, skillId) {
    const S = this.B.economy.steal[skillId];
    if (!S) return;
    const c = this.combat;
    const hb = c.body(c.exp.hero);
    const hy = c.head(c.exp.hero).y;
    const gold = Math.min(this.run.gold, Math.round(this.run.gold * (S.gold ?? 0)));
    if (gold > 0) {
      this.run.gold -= gold;
      this.p.tributes[e.speciesId] = (this.p.tributes[e.speciesId] ?? 0) + gold;
      c.emit('log', 'goldStolen', { name: e.name, amount: gold });
      c.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 10 }, to: c.head(e), shapes: ['dot', 'heart'], colors: ['#ffd36b', '#fff2b0', c.theme(e).main], count: 12, size: [4, 7], life: 0.6, glow: true });
      c.fx({ type: 'damage', delay: 0.2, x: hb.x, y: hy - 70, text: `-${gold}G`, style: 'mp' });
      c.emit('se', { id: 'coinTribute', tx: e.tx, ty: e.ty, gain: 0.7 });
    }
    if (S.item && Math.random() < S.item) {
      const owned = Object.entries(this.p.consumables).filter(([, n]) => n > 0).map(([id]) => id);
      if (owned.length) {
        const id = owned[Math.floor(Math.random() * owned.length)];
        this.p.consumables[id] -= 1;
        this.p.stolenItems.push({ id, raceId: e.speciesId });
        c.emit('log', 'itemStolen', { name: e.name, item: ITEMS[id].name });
        c.fx({ type: 'callout', delay: 0.35, x: c.body(e).x, y: c.head(e).y - 30, text: `${ITEMS[id].name}、もーらい♡`, color: c.theme(e).main, size: 18 });
      }
    }
  }

  // ---- 雪辱ポイントで得た拠点の強化（永続能力）を吸われる ----
  // 段が1つ下がり、吸った子が強くなる。魔力の器なら、いまの最大MPもその場で減る
  drainBaseUpgrade(e) {
    const c = this.combat;
    const p = this.p;
    if (!e) return null;
    const owned = Object.keys(BASE_UPGRADES).filter((id) => (p.baseUpgrades[id] ?? 0) > 0 && !BASE_UPGRADES[id].noDrain);
    if (!owned.length) return null;
    const id = owned[Math.floor(Math.random() * owned.length)];
    const before = p.baseUpgrades[id];
    p.baseUpgrades[id] = before - 1;
    if (id === 'heroPower') p.heroPowerDrained = (p.heroPowerDrained ?? 0) + 1;   // 拠点のレベルもどし薬で戻せる
    if (id === 'maxMp') {
      const hs = c.hs;
      hs.maxMp = Math.max(1, hs.maxMp - this.B.baseUpgradeValues.maxMp);
      hs.mp = Math.min(hs.mp, hs.maxMp);
    }
    const up = BASE_UPGRADES[id];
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
      if (c.exp.units.includes(e)) c.speak(e, 'その強さ、あなたが頑張って手に入れたんでしょ？ ……ふふ、わたしがもらってあげる♡');
      c.gainDrainExperience(e, this.B.rpDrain.expPerLevel);
    });
    c.emit('log', 'baseUpgradeDrained', { name: e.name, upgrade: up.name, from: before, to: before - 1 });
    c.emit('persist');
    return { id, name: up.name, before, after: before - 1 };
  }

  // ---- アイテムを奪われ、その場で使われる ----
  // 隣にいる敵（または拘束している敵）がポーチを漁り、奪ったアイテムを敵の都合のいいように使う
  canSnatch(e) {
    if (!e || e.kind !== 'enemy') return false;
    if ((e.snatchCooldown ?? -Infinity) > this.combat.exp.turnCount) return false;
    return Object.values(this.p.consumables).some((n) => n > 0);
  }

  snatchAndUse(e) {
    if (!this.canSnatch(e)) return null;
    const c = this.combat;
    const S = this.B.itemSnatch;
    const owned = Object.entries(this.p.consumables).filter(([, n]) => n > 0).map(([id]) => id);
    const id = owned[Math.floor(Math.random() * owned.length)];
    this.p.consumables[id] -= 1;
    e.snatchCooldown = c.exp.turnCount + S.cooldownTurns;
    c.actedThisTurn = true;
    const hero = c.exp.hero;
    const hb = c.body(hero);
    const eb = c.body(e);
    const eh = c.head(e);
    const th = c.theme(e);
    const name = ITEMS[id].name;
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    c.emit('anim', { unit: e, tag: 'skill_blowKiss' });
    // 1) ポーチを漁られる → アイテムが敵の手へ
    c.fx({ type: 'ring', x: hb.x, y: hb.y + 6, r: 30, squash: 0.6, color: th.main, width: 3, alpha: 0.7, life: 0.4 });
    c.fx({ type: 'flow', delay: 0.25, from: { x: hb.x, y: hb.y + 4 }, to: { x: eb.x, y: eh.y }, shapes: ['star', 'heart', 'dot'], colors: ['#ffffff', '#9fe3ff', th.main], count: 14, size: [4, 8], life: 0.6, glow: true });
    c.fx({ type: 'callout', delay: 0.3, x: eb.x, y: eh.y - 34, text: `${name}、もーらい♡`, color: th.main, size: 20, life: 1.3 });
    c.emit('se', { id: 'pouchRummage', tx: e.tx, ty: e.ty });
    c.emit('log', 'itemSnatched', { name: e.name, item: name });
    // 2) 敵が、自分の都合のいいように使う
    const effect = this.snatchEffect(e, id);
    c.later(0.9, () => {
      c.fx({ type: 'wash', color: th.main, alpha: 0.2, mode: 'full', life: 1.0 });
      c.fx({ type: 'burst', x: eb.x, y: eh.y, shapes: ['heart', 'star'], colors: [th.main, th.glow, '#ffffff'], count: 16, speed: [50, 150], size: [4, 8], life: 0.9, gravity: -40, glow: true });
      c.fx({ type: 'callout', x: hb.x, y: c.head(hero).y - 70, text: effect.callout, color: th.main, size: 20, life: 1.6 });
      c.emit('se', { id: 'snatchUse', tx: e.tx, ty: e.ty });
      if (c.exp.units.includes(e)) c.speak(e, effect.line);
      c.emit('log', 'itemSnatchUsed', { name: e.name, item: name, text: effect.text });
    });
    c.emit('persist');
    return { id, ...effect };
  }

  snatchEffect(e, id) {
    const c = this.combat;
    const S = this.B.itemSnatch;
    const hs = c.hs;
    const hero = c.exp.hero;
    const hb = c.body(hero);
    const th = c.theme(e);
    const condId = conditionOfRace(e.speciesId);
    const gainCond = (cid, n, unit) => {
      if (cid) c.handleEvents(c.conditions.gain(cid, n, { floorKey: c.floorKey() }), unit, null);
    };
    if (id === 'manaVial') {
      e.hp = Math.min(e.maxHp, e.hp + Math.round(e.maxHp * S.healRate));
      const lose = Math.min(c.mpRoom(), Math.round(this.B.battle.mpDrainBase * S.mpStealRate));
      hs.mp -= lose;
      c.fx({ type: 'flow', delay: 1.1, from: { x: hb.x, y: c.head(hero).y + 4 }, to: c.head(e), shapes: ['heart', 'dot'], colors: [th.main, '#9fe3ff'], count: 14, size: [4, 7], life: 0.7, glow: true });
      c.fx({ type: 'damage', delay: 1.2, x: hb.x, y: c.head(hero).y - 20, text: `MP -${lose}`, style: 'mp' });
      if (lose > 0) c.later(1.2, () => c.gainDrainExperience(e, lose));
      return { text: `魔力の小瓶を飲まれ、口移しで MP を ${lose} 吸われた`, callout: '（口移しで、魔力ごと吸われる……♡）', line: 'んく……ぷは♡ 半分、口移しで返してあげる……ちゅ♡ ……あ、ごめん、ぜんぶ吸っちゃった♡' };
    }
    if (id === 'soothingIncense') {
      gainCond(condId, S.incenseGain, e);
      c.fx({ type: 'cloud', delay: 0.9, from: c.body(e), to: hb, colors: [th.main, th.glow, '#ffd6ec'], count: 16, r: [20, 70], life: 1.6, spread: 70, lift: 16 });
      return { text: '安らぎの香を、その子の匂いに変えて焚かれた', callout: '（甘い匂いが、肺の奥まで……♡）', line: 'このお香、わたしの匂いに変えちゃった♡ ほら、深呼吸して？ もっと、わたしで満たしてあげる' };
    }
    if (id === 'purifyingDrop') {
      c.handleEvents(c.conditions.addStatus('tempted', S.temptTurns), e, null);
      return { text: '浄めの雫を、その子のチャームポイントに垂らして見せつけられた', callout: '（きらきら濡れて……目が、離せない♡）', line: 'ほら、見て♡ 浄めの雫、ここに垂らすと……きらきらしてきれいでしょ？ 触りたい？' };
    }
    if (id === 'lurePerfume') {
      for (const u of c.exp.units) if (u.kind === 'enemy') u.lured = true;
      for (const u of c.exp.units) {
        if (u.kind !== 'enemy' || !c.exp.map.isVisible(u.tx, u.ty)) continue;
        gainCond(conditionOfRace(u.speciesId), S.perfumeGain, u);
      }
      c.handleEvents(c.conditions.addStatus('feinted', 3), e, null);
      c.fx({ type: 'cloud', delay: 0.9, from: c.body(e), to: hb, colors: ['#ff9fd0', '#ffd6ec', th.main], count: 20, r: [30, 90], life: 1.8, spread: 110, lift: 20 });
      return { text: '誘惑の香水を、その子自身に振りかけられた。この階の敵がみんな寄ってくる', callout: '（みんなの匂いが、混ざって……♡）', line: 'しゅっ♡ ふふ、これでみーんな、あなたのところに集まってくるよ？ 楽しみだね♡' };
    }
    if (id === 'fallNectar') {
      // 堕落の蜜：口移しで飲まされる
      const d = shiftCorruption(this.p, this.B.fallItems.nectarPts);
      c.handleEvents(c.conditions.addStatus('charmed', 1), e, null);
      gainCond(condId, 1.5, e);
      return { text: `堕落の蜜を、口移しで飲まされた（堕ち度 +${d}）`, callout: '（甘い……とろとろが、喉の奥まで……♡）', line: 'んー……ちゅ♡ ほら、ぜんぶ飲んで？ もっと、こっちに堕ちておいで♡' };
    }
    if (id === 'purityWater') {
      // 清めの聖水：目の前で捨てられる
      gainCond(condId, 1, e);
      return { text: '清めの聖水を、目の前で地面にこぼされた', callout: '（ああ……清めの水が……）', line: 'こんなの要らないよね？ ……ほら、ぜーんぶこぼしちゃった♡' };
    }
    // 身代わりのお守り：キスで穢されて、砕かれる
    c.later(1.1, () => c.gainDrainExperience(e, S.amuletExp));
    gainCond(condId, 1, e);
    return { text: '身代わりのお守りに口づけされ、砕かれた', callout: '（お守りが……あの子の色に……）', line: 'ちゅ♡ ……はい、もう守ってくれないね。これからは、わたしが守ってあげる♡' };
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
    c.later(0.6, () => c.gainDrainExperience(unit, amount * T.expPerGold));
    c.emit('persist');
    return amount;
  }

  // ---- 敵からの贈り物（呪いの装備）----
  rollGift(enemy, attr, kind) {
    const chance = (this.B.gifts.chance[kind] ?? 0) * (enemy ? perkMul(this.combat.p, enemy.speciesId, 'giftGiver') : 1);
    if (!enemy || Math.random() >= chance) return null;
    return this.forceGift(enemy, attr);
  }

  forceGift(enemy, attr) {
    const c = this.combat;
    const p = this.p;
    const slot = SLOTS.includes(attr) ? attr : (ENEMIES_BY_ID[enemy.speciesId]?.attr ?? 'mouth');
    const slotKey = SLOTS.includes(slot) ? slot : 'mouth';
    const cur = p.equipment.slots[slotKey];
    const G = this.B.gifts;
    let item;
    if (cur?.kind === 'gift' && cur.raceId === enemy.speciesId) {
      if (cur.level >= G.maxLevel) return null;
      cur.level += 1;
      item = cur;
      c.emit('log', 'giftDeepen', { name: enemy.name, item: item.name, level: item.level });
    } else {
      if (cur) p.equipment.bag.push(cur);   // 着けていた物は脱がされる
      item = { kind: 'gift', id: `gift:${enemy.speciesId}:${slotKey}`, slot: slotKey, raceId: enemy.speciesId, name: giftName(enemy.speciesId, slotKey), level: 1 };
      p.equipment.slots[slotKey] = item;
      c.emit('log', 'giftEquip', { name: enemy.name, item: item.name, removed: cur?.name ?? '' });
    }
    // 演出：その子の色で包まれ、名前が刻まれる
    const hero = c.exp.hero;
    const hb = c.body(hero);
    const hy = c.head(hero).y;
    const th = c.theme(enemy);
    const y = { mouth: hy + 6, hand: hb.y + 6, bust: hb.y - 18, hip: hb.y + 14, foot: hb.y + 38 }[slotKey];
    c.later(0.6, () => {
      c.fx({ type: 'wash', color: th.main, alpha: 0.26, mode: 'full', life: 1.3 });
      c.fx({ type: 'swirl', x: hb.x, y, shapes: ['heart', 'ribbon', 'heartLine'], colors: [th.main, th.glow, '#ffd6ec'], count: 18, r0: 90, r1: 8, turns: 1.4, life: 0.9, size: [5, 9], glow: true });
      c.fx({ type: 'burst', delay: 0.85, x: hb.x, y, shapes: ['heart', 'heart'], colors: [th.main, '#ff2d86'], count: 14, speed: [60, 160], size: [5, 9], life: 0.9, glow: true });
      c.fx({ type: 'callout', delay: 0.5, x: hb.x, y: hy - 130, text: item.level > 1 ? `${item.name}が食い込む…（${item.level}段）` : `${item.name}を着けられた…`, color: th.main, size: 24, life: 2.0, rise: 14 });
      c.emit('se', { id: 'giftEquip', tx: enemy.tx, ty: enemy.ty });
      const lines = GIFT_LINES[slotKey];
      c.speak(enemy, lines[Math.min(lines.length - 1, item.level - 1)]);
    });
    c.emit('persist');
    return item;
  }

  // 階の始まり：着けている贈り物が疼いて、その子への負け癖が進むことがある
  onFloorStart() {
    const c = this.combat;
    const p = this.p;
    const G = this.B.gifts;
    for (const s of SLOTS) {
      const g = p.equipment.slots[s];
      if (g?.kind !== 'gift' || Math.random() >= G.acheChancePerLevel * g.level) continue;
      // 負け癖は、自分から選んだときだけ。疼きは、その子の蓄積デバフを溜める
      const cid = conditionOfRace(g.raceId);
      if (cid) c.handleEvents(c.conditions.gain(cid, G.acheCond ?? 2, { floorKey: c.floorKey() }), null, null);
      c.emit('log', 'giftAche', { text: GIFT_ACHE[s], name: ENEMIES_BY_ID[g.raceId]?.name ?? g.raceId, stage: g.level });
    }
  }

  // 贈り物を着けた種族は、匂いをたどって追ってくる
  luresRace(raceId) {
    return this.giftLevel(raceId) > 0;
  }

  // 拘束の吸収1回ごとに、その部位の装備が溶かされる
  wearGear(binders) {
    const c = this.combat;
    for (const { attr, unit } of binders) {
      const item = this.p.equipment.slots[attr];
      if (item?.kind !== 'gear' || item.dur <= 0) continue;
      item.dur = Math.max(0, item.dur - this.B.economy.gearWearPerPulse);
      if (item.dur > 0) continue;
      this.p.equipment.slots[attr] = null;
      const hb = c.body(c.exp.hero);
      c.emit('log', 'gearMelted', { name: unit.name, item: item.name });
      c.emit('se', { id: 'gearMelt', tx: unit.tx, ty: unit.ty });
      c.fx({ type: 'burst', x: hb.x, y: hb.y - 10, shapes: ['bubble', 'heart'], colors: ['#ff9fd0', '#ffd6ec', '#c2006b'], count: 18, speed: [40, 140], size: [4, 9], life: 1.1, gravity: 120 });
      c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 60, text: `${item.name}が溶かされた…`, color: '#ff4fa3', size: 22, life: 1.6 });
    }
  }

  // ---- 装備の付け外し（贈り物は自分では外せない）----
  equipFromBag(index) {
    const p = this.p;
    const item = p.equipment.bag[index];
    if (!item || item.kind !== 'gear') return { ok: false, message: 'それは着けられない' };
    const cur = p.equipment.slots[item.slot];
    if (cur?.kind === 'gift') return { ok: false, message: `${cur.name}が外れない……（行商ちゃんに頼むしかない）` };
    p.equipment.bag.splice(index, 1);
    if (cur) p.equipment.bag.push(cur);
    p.equipment.slots[item.slot] = item;
    return { ok: true, message: `${item.name}を装備した` };
  }

  unequip(slot) {
    const p = this.p;
    const cur = p.equipment.slots[slot];
    if (!cur) return { ok: false, message: '何も着けていない' };
    if (cur.kind === 'gift') return { ok: false, message: `${cur.name}が外れない……（行商ちゃんに頼むしかない）` };
    p.equipment.slots[slot] = null;
    p.equipment.bag.push(cur);
    return { ok: true, message: `${cur.name}を外した` };
  }

  // ---- アイテム ----
  canUseItem(id) {
    if (!ITEMS[id] || ITEMS[id].passive) return false;
    if (id === 'uncurseCharm' && !hasCurse(this.run)) return false;   // 呪いが無ければ使わない
    return (this.p.consumables[id] ?? 0) > 0 && !this.combat.bound && !this.combat.defeated;
  }

  useItem(id) {
    const c = this.combat;
    const E = this.B.economy;
    if (!this.canUseItem(id)) return { ok: false, message: c.bound ? '拘束されていて使えない' : '使えない' };
    this.p.consumables[id] -= 1;
    const hs = c.hs;
    const hb = c.body(c.exp.hero);
    const hy = c.head(c.exp.hero).y;
    let message = '';
    if (id === 'soothingIncense') {
      const gauges = this.run.heroStatus?.gauges ?? {};
      for (const k of Object.keys(gauges)) gauges[k] = Math.max(0, gauges[k] - E.incenseDrop);
      message = '甘い残り香が、少し薄れた';
    } else if (id === 'purifyingDrop') {
      if (this.run.heroStatus) this.run.heroStatus.statuses = [];
      message = '体にまとわりつく誘惑が、すっと消えた';
    } else if (id === 'manaVial') {
      const n = Math.min(hs.maxMp - hs.mp, Math.round(hs.maxMp * E.manaVialRate));
      hs.mp += n;
      c.fx({ type: 'damage', x: hb.x, y: hy - 20, text: `MP +${n}`, style: 'heal' });
      message = `MP が ${n} 回復した`;
    } else if (id === 'fallNectar') {
      const F = this.B.fallItems;
      const d = shiftCorruption(this.p, F.nectarPts);
      const n = Math.min(hs.maxMp - hs.mp, Math.round(hs.maxMp * F.nectarMp));
      hs.mp += n;
      c.fx({ type: 'damage', x: hb.x, y: hy - 20, text: `MP +${n}`, style: 'heal' });
      c.fx({ type: 'wash', color: '#ff4fa3', alpha: 0.3, mode: 'full', life: 1.2 });
      message = `甘い……体の奥まで、とろけていく（堕ち度 +${d}）`;
    } else if (id === 'purityWater') {
      const d = shiftCorruption(this.p, -this.B.fallItems.purityPts);
      c.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 90, color: '#9fe3ff', width: 6, alpha: 0.9, life: 0.9 });
      message = `冷たい水が、甘い熱を洗い流していく（堕ち度 ${d}）`;
    } else if (id === 'uncurseCharm') {
      const off = (this.run.relics ?? []).filter((r) => RELICS[r.id]?.cursed);
      this.run.relics = (this.run.relics ?? []).filter((r) => !RELICS[r.id]?.cursed);
      c.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 100, color: '#ffffff', width: 7, alpha: 0.95, life: 0.9 });
      const names = off.map((r) => RELICS[r.id].name).join('・');
      c.emit('log', 'relicCleansed', { names });
      message = `${names}の呪いが、ほどけて落ちた`;
    } else if (id === 'lurePerfume') {
      this.run.perfumeTurns = E.perfumeTurns;
      for (const u of c.exp.units) if (u.kind === 'enemy') u.lured = true;
      c.fx({ type: 'cloud', from: hb, to: hb, colors: ['#ff9fd0', '#ffd6ec', '#ff4fa3'], count: 16, r: [20, 70], life: 1.6, spread: 80, lift: 20 });
      message = '甘い香りが広がる……この階の敵が、みんな寄ってくる';
    }
    c.fx({ type: 'burst', x: hb.x, y: hy, shapes: ['star', 'heart'], colors: ['#ffffff', '#9fe3ff', '#ffd6ec'], count: 12, speed: [40, 120], size: [4, 7], life: 0.8 });
    c.emit('se', { id: 'itemUse' });
    c.emit('log', 'itemUsed', { item: ITEMS[id].name, text: message });
    c.emit('persist');
    return { ok: true, message: `${ITEMS[id].name}：${message}` };
  }

  // 絶頂の瞬間の吸い上げを、身代わりのお守りが1回だけ防ぐ
  consumeAmulet() {
    if ((this.p.consumables.charmAmulet ?? 0) <= 0) return false;
    this.p.consumables.charmAmulet -= 1;
    const c = this.combat;
    const hb = c.body(c.exp.hero);
    c.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 80, color: '#9fe3ff', width: 6, alpha: 0.9, life: 0.7 });
    c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 90, text: '身代わりのお守りが砕けた！', color: '#9fe3ff', size: 24, life: 1.6 });
    c.emit('se', { id: 'autoGuard' });
    c.emit('log', 'amuletBlock', {});
    return true;
  }

  endTurn() {
    if ((this.run.perfumeTurns ?? 0) > 0) this.run.perfumeTurns -= 1;
    if (this.run.neonGaze?.turns > 0) this.run.neonGaze.turns -= 1;
  }

  // ---- 床で拾った部位の装備 ----
  // 装備する：いま着けている物は持ち物へ。外せない贈り物を着けていたら、拾った物は持ち物へ
  equipPicked(item) {
    const slots = this.p.equipment.slots;
    const cur = slots[item.slot];
    if (cur?.kind === 'gift') {
      this.p.equipment.bag.push(item);
      return { ok: true, bagged: true, message: `${cur.name}が外れないので、${item.name}は持ち物にしまった` };
    }
    if (cur) this.p.equipment.bag.push(cur);
    slots[item.slot] = item;
    return { ok: true, message: `${item.name}を装備した${cur ? `（${cur.name}は持ち物へ）` : ''}` };
  }

  bagPicked(item) {
    this.p.equipment.bag.push(item);
    return { ok: true, message: `${item.name}を持ち物にしまった` };
  }

  // ---- 行商ちゃんの品ぞろえ：階ごとに 5 枠（道具 2・回復・永続デバフの解除・スキル）----
  merchantStock() {
    const run = this.run;
    if (run.merchantStock?.floor === run.floor && run.merchantStock?.stage === run.stageId) return run.merchantStock.slots;
    const S = this.B.merchant.stock;
    const items = Object.keys(ITEMS).filter((id) => !ITEMS[id].passive);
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
    const deb = collectDebuffs({ ...this.p }, { ...this.B, debuffPanel: { ...this.B.debuffPanel, maxRows: Infinity } });
    if (deb.length) {
      const d = deb[Math.floor(Math.random() * deb.length)];
      slots.push({ kind: 'cure', id: d.id, name: d.label, base: S.cure });
    } else {
      const c = pickItem([a, b]);
      slots.push({ kind: 'item', id: c, base: ITEMS[c].price });
    }
    // スキル：持っている武器のスキルと、ほかのスキル（それぞれの枠が空いているものだけ）
    const sk = runSkillCandidates(this.run, this.B, this.p).filter((s) => s.active);
    if (sk.length) {
      const s = sk[Math.floor(Math.random() * sk.length)];
      slots.push({ kind: 'skill', id: s.id, base: S.skill });
    } else {
      const c = pickItem(slots.filter((x) => x.kind === 'item').map((x) => x.id));
      slots.push({ kind: 'item', id: c, base: ITEMS[c].price });
    }
    run.merchantStock = { floor: run.floor, stage: run.stageId, slots };
    return slots;
  }

  buyStock(index, method) {
    const slot = this.merchantStock()[index];
    if (!slot || slot.sold) return { ok: false, message: '売り切れです♡' };
    const c = this.combat;
    if (slot.kind === 'skill' && !slotOpenFor(this.run, this.B, RUN_SKILLS_BY_ID[slot.id])) return { ok: false, message: 'スキルの枠が、もういっぱいみたいですね' };
    const res = this.pay(this.price(slot.base), method);
    if (!res.ok) return res;
    slot.sold = true;
    if (slot.kind === 'item') this.p.consumables[slot.id] = (this.p.consumables[slot.id] ?? 0) + 1;
    else if (slot.kind === 'heal') {
      const hs = c.hs;
      hs.mp = hs.maxMp;
      hs.hp = hs.maxHp;
      this.run.expDensity = 0;
      this.run.heroStatus && (this.run.heroStatus.statuses = []);
    } else if (slot.kind === 'cure') this.cureDebuff(slot.id);
    else if (slot.kind === 'skill') {
      this.run.runSkillOffer = [slot.id];
      c.chooseRunSkill(slot.id);
    }
    c.emit('persist');
    return res;
  }

  /** 永続デバフを 1 段浅くする（debuffPanel の ID） */
  cureDebuff(id) {
    const p = this.p;
    const d = p.debuffs;
    if (id.startsWith('cond:')) {
      const st = p.conditioning?.[id.slice(5)];
      if (st?.stage > 0) st.stage -= 1;
      return true;
    }
    if (id.startsWith('ally_')) {
      const k = id.slice(5);
      d.allyTarget[k] = Math.max(0, (d.allyTarget[k] ?? 0) - 1);
      return true;
    }
    const key = { fall: 'fallHabit', touch: 'touchHabit', beg: 'beggingHabit', levelLeak: 'levelLeakHabit', edge: 'edgeHabit', rubGaze: 'rubGazeHabit' }[id];
    const o = d[key];
    if (!o || !(o.stage > 0)) return false;
    const old = o.stage;
    o.stage -= 1;
    if (typeof o.count === 'number') o.count = Math.floor(o.count * o.stage / old);
    if (typeof o.progress === 'number') o.progress = 0;
    return true;
  }

  /** 品ぞろえの名前と説明 */
  stockInfo(slot) {
    if (slot.kind === 'item') return { name: ITEMS[slot.id].name, desc: ITEMS[slot.id].desc, icon: ITEMS[slot.id].icon ?? '◇' };
    if (slot.kind === 'heal') return { name: '甘い介抱', desc: 'HP・MP を全回復して、経験値の濃さを 0 に。一時的な状態異常も消える', icon: '✚' };
    if (slot.kind === 'cure') return { name: `癖ほどき「${slot.name}」`, desc: `永続デバフ「${slot.name}」を 1 段浅くする`, icon: '❀' };
    const s = RUN_SKILLS_BY_ID[slot.id];
    return { name: `スキル「${s.name}」`, desc: `${s.desc(this.B.runSkills.values, this.B.runSkills.active)}（クールダウン ${this.B.runSkills.active[s.id].cooldown} ターン。この冒険だけ）`, icon: s.icon };
  }

  // ---- 行商ちゃん（味方。お金だけで、値上がりも無い）----
  priceMul() {
    return 1 - 0.05 * (this.p.baseUpgrades.merchantDiscount ?? 0);
  }

  price(base) {
    return Math.max(1, Math.round(base * this.priceMul()));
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
    const used = this.run.merchantRestoreFloor === `${this.run.stageId}:${this.run.floor}`;
    return { lost, n, used, price: this.price(this.B.merchant.restore.price) };
  }

  restoreLevels() {
    const r = this.restoreInfo();
    if (r.used) return { ok: false, message: 'この階では、もう呼び戻してもらった' };
    if (r.n <= 0) return { ok: false, message: '吸われたレベルは無い' };
    const res = this.pay(r.price);
    if (!res.ok) return res;
    const hs = this.combat.hs;
    hs.level += r.n;
    hs.maxMp += r.n * this.B.battle.levelUp.mp;   // 最大MPも、呼び戻したレベルの分だけ戻る
    hs.exp = 0;
    this.run.merchantRestoreFloor = `${this.run.stageId}:${this.run.floor}`;
    this.combat.emit('log', 'merchantRestore', { levels: r.n, level: hs.level });
    this.combat.emit('persist');
    return { ...res, levels: r.n };
  }

  buyItem(id, method) {
    const res = this.pay(this.price(ITEMS[id].price), method);
    if (res.ok) this.p.consumables[id] = (this.p.consumables[id] ?? 0) + 1;
    return res;
  }

  buyGear(id, method) {
    const res = this.pay(this.price(GEAR[id].price), method);
    if (!res.ok) return res;
    const item = makeGear(id);
    const cur = this.p.equipment.slots[item.slot];
    if (!cur) this.p.equipment.slots[item.slot] = item;
    else this.p.equipment.bag.push(item);
    return { ...res, equipped: !cur };
  }

  giftRemovePrice(item) {
    const R = this.B.merchant.removeGift;
    return this.price(R.base + R.perLevel * (item.level - 1));
  }

  removeGift(slot, method) {
    const item = this.p.equipment.slots[slot];
    if (item?.kind !== 'gift') return { ok: false, message: '外す物が無い' };
    const res = this.pay(this.giftRemovePrice(item), method);
    if (res.ok) this.p.equipment.slots[slot] = null;
    return res;
  }

  buyBack(index, method) {
    const st = this.p.stolenItems[index];
    if (!st) return { ok: false, message: 'もう無い' };
    const res = this.pay(this.price(ITEMS[st.id].price * this.B.merchant.buyBackMul), method);
    if (!res.ok) return res;
    this.p.stolenItems.splice(index, 1);
    this.p.consumables[st.id] = (this.p.consumables[st.id] ?? 0) + 1;
    return res;
  }

  // ---- 拠点 ----
  applyNewRun() {
    const p = this.p;
    const u = p.baseUpgrades;
    const amulets = u.amulet ?? 0;
    if ((p.consumables.charmAmulet ?? 0) < amulets) p.consumables.charmAmulet = amulets;
    const vials = u.startVial ?? 0;   // 小瓶の持ち込み
    if ((p.consumables.manaVial ?? 0) < vials) p.consumables.manaVial = vials;
    this.applyBaseStats();
    applyDreamToRun(p, this.run);   // 敗北後の夢で選んだこと
  }

  /**
   * 拠点の強化（魔力の器・体力の器）を、主人公の最大MP・最大HPに反映する。何度呼んでも二重には増えない
   * （hero.upMp・upHp に、反映済みの量を覚えておく）
   */
  applyBaseStats() {
    const hero = this.run.hero;
    if (!hero) return;
    const u = this.p.baseUpgrades ?? {};
    const V = this.B.baseUpgradeValues;
    const mp = V.maxMp * (u.maxMp ?? 0);
    const hp = V.maxHp * (u.maxHp ?? 0);
    const dMp = mp - (hero.upMp ?? 0);
    const dHp = hp - (hero.upHp ?? 0);
    hero.maxMp = Math.max(1, hero.maxMp + dMp);
    hero.maxHp = Math.max(1, hero.maxHp + dHp);
    hero.mp = Math.min(hero.maxMp, hero.mp + Math.max(0, dMp));
    hero.hp = Math.min(hero.maxHp, hero.hp + Math.max(0, dHp));
    hero.upMp = mp;
    hero.upHp = hp;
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
