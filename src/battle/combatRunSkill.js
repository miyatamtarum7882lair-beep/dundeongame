// File: src/battle/combatRunSkill.js
// Combat のメソッド群：その冒険だけの技能（data/runSkills.js）。
//   敵を balance.runSkills.everyKills 体倒すごとに 'runSkillOffer' を出す → 画面で選ぶ → chooseRunSkill(id か null)
import { shuffle } from '../core/util.js';
import { RUN_SKILLS_BY_ID, runSkillCandidates, weaponTechIds } from '../data/runSkills.js';
import { techStartLevel } from '../data/weapons.js';
import { relicCandidates, relicDef, addRelic, relicCount } from './relicSystem.js';
import { RELICS } from '../data/relics.js';
import { RARE_SKILLS } from '../data/rareSkills.js';
import { rareChestCandidates, rareEquipped, equipRare } from './rareSkill.js';
import { hasMark } from './defeatMarks.js';
import { heroOfferPlus } from './heroUps.js';
import { heroMissing } from './heroWeb.js';

export const runSkillMethods = {
  /** 敵を倒した（killEnemy から）。区切りの数に届いたら、技能を選ばせる */
  runSkillOnKill() {
    const run = this.save.currentRun;
    const R = this.B.runSkills;
    run.kills = (run.kills ?? 0) + 1;
    this.winGuard();   // 勇者のウェブ「勝ちの勢い」（2026-12-29。combatDefense.js）
    // 拠点の強化「戦いの勘」：選べるまでの撃破数が減る
    const every = Math.max(3, R.everyKills - this.B.baseUpgradeValues.battleSense * (this.p.baseUpgrades?.battleSense ?? 0));
    if (this.exp.arena || run.kills % every !== 0) return null;
    return this.offerRunSkill();
  },

  // 階を進むときに 1 回だけ。候補を階の控えに含め、再開・城の往復・ボス前の門では引き直さない。
  offerFloorSkill(floor) {
    const run = this.save.currentRun;
    if (this.exp.arena || floor <= Math.max(run.floor, run.skillFloor ?? 1)) return null;
    run.skillFloor = floor;
    return this.offerRunSkill('次の階へ　スキルを 1 つ選ぶ', true);
  },

  /** 同じターンに撃破・お礼・階の選択が重なったら、先に届いた札を残す。 */
  offerRunSkill(title = null, floor = false) {
    const run = this.save.currentRun;
    if (!this.p.baseUpgrades?.skillMemory) return null;
    if (run.runSkillOffer?.length) {
      (run.skillQueue ??= []).push({ title, floor });
      return run.runSkillOffer;
    }
    const pool = runSkillCandidates(run, this.B, this.p);
    if (!pool.length) return null;
    run.runSkillOfferTitle = title;
    const picks = [];
    const R = this.B.runSkills;
    const V = R.values;
    const extra = run.runSkills?.openSeat && heroMissing(this.p) >= V.openSeatAt ? V.openSeat : 0;
    const count = (floor ? R.floorOffer : R.offer + heroOfferPlus(this.p, this.B, 'skillOffer')) + extra;
    const take = (list) => {
      if (!list.length) return;
      const a = list[Math.floor(Math.random() * list.length)];
      pool.splice(pool.indexOf(a), 1);
      picks.push(a.id);
    };
    if (floor) {
      // 降りるときは常時スキルと、枠に入れるスキルを 1 枚ずつ。尽きた種類のぶんは残りから。
      take(pool.filter((x) => x.trait));
      take(pool.filter((x) => x.active));
    } else {
      take(pool.filter((x) => x.active && !x.weapon));
      take(pool.filter((x) => x.active && x.weapon));
    }
    while (picks.length < count && pool.length) take(pool);
    shuffle(picks, Math.random);
    run.runSkillOffer = picks;
    if (!title) this.emit('log', 'runSkillOffer', { kills: run.kills });
    this.emit('runSkillOffer', { options: picks, kills: run.kills });
    return picks;
  },

  /** 武器技（固有技・範囲技）を持たせる（ダンジョンに入ったとき。熟練の段で、はじめのレベルが上がる） */
  grantWeaponTechs() {
    const run = this.save.currentRun;
    const weapon = run.hero?.weapon ?? 'sword';
    run.runSkills ??= {};
    const lv = Math.min(this.B.runSkills.levels.weaponMax, techStartLevel(this.p, weapon));
    for (const id of weaponTechIds(weapon)) run.runSkills[id] = Math.max(run.runSkills[id] ?? 0, lv);
    run.skillSlots = this.skillSlotIds();
    this.grantPressSelf();   // 負けの証「押し付け自慰」：汎用スキルの枠を 1 つふさぐ
    return weaponTechIds(weapon);
  },

  /** 負けの証「押し付け自慰」（清楚なシスター）：持っていれば、汎用スキルの枠を 1 つふさぐ（外せない） */
  grantPressSelf() {
    if (!hasMark(this.p, 'hypnoSister')) return false;
    const run = this.save.currentRun;
    run.runSkills ??= {};
    if ((run.runSkills.pressSelf ?? 0) > 0) return false;
    run.runSkills.pressSelf = 1;
    run.skillSlots = this.skillSlotIds();
    if (!run.skillSlots.includes('pressSelf')) run.skillSlots.push('pressSelf');
    return true;
  },

  /** ダンジョンに入ったとき：武器技と、汎用スキルを 1 つ（拠点の強化「夢の選び手」があれば、候補から選ぶ） */
  grantEntrySkill() {
    const run = this.save.currentRun;
    this.grantWeaponTechs();
    if (!this.p.baseUpgrades?.skillMemory) return null;
    const pool = runSkillCandidates(run, this.B, this.p).filter((s) => s.active && !s.weapon);
    if (!pool.length) return null;
    const pickN = 1 + this.B.baseUpgradeValues.entryPick * (this.save.persistent.baseUpgrades?.entryPick ?? 0);
    if (pickN > 1 && pool.length > 1) {
      const picks = [];
      while (picks.length < pickN && pool.length) picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0].id);
      run.runSkillOffer = picks;
      run.runSkillOfferTitle = '夢の入り口：スキルを 1 つ選ぶ';
      this.emit('runSkillOffer', { options: picks, kills: run.kills ?? 0 });
      return picks;
    }
    const s = pool[Math.floor(Math.random() * pool.length)];
    run.runSkillOffer = [s.id];
    this.chooseRunSkill(s.id);
    this.emit('log', 'entrySkill', { name: s.name });
    return s.id;
  },

  /** 選んだ（null なら選ばない） */
  chooseRunSkill(id) {
    const run = this.save.currentRun;
    const offered = run.runSkillOffer ?? [];
    run.runSkillOffer = null;
    run.runSkillOfferTitle = null;
    let learned = false;
    if (id && offered.includes(id)) learned = this.learnRunSkill(id);
    else this.emit('log', 'runSkillSkip', {});
    while (!run.runSkillOffer && run.skillQueue?.length) {
      const next = run.skillQueue.shift();
      this.offerRunSkill(next.title, next.floor);
    }
    return learned;
  },

  // 店で覚えるときも、選んでいる途中の札は上書きしない。
  learnRunSkill(id) {
    const run = this.save.currentRun;
    const s = RUN_SKILLS_BY_ID[id];
    if (!this.p.baseUpgrades?.skillMemory || !s || (run.runSkills?.[id] ?? 0) >= s.max) return false;
    const V = this.B.runSkills.values;
    run.runSkills ??= {};
    run.runSkills[id] = (run.runSkills[id] ?? 0) + 1;
    if (s.active) {
      // 覚えた順に枠へ（レベル上げのときは、枠の場所はそのまま）
      run.skillSlots = this.skillSlotIds();
      if (!run.skillSlots.includes(id)) run.skillSlots.push(id);
    }
    const hs = this.hs;
    // 取った瞬間に効くもの
    if (id === 'mpUp') {
      hs.tempMaxMp = (hs.tempMaxMp ?? 0) + V.mpUp;   // その冒険だけ（拠点に戻ると外れる）
      hs.maxMp += V.mpUp;
      hs.mp = Math.min(hs.maxMp, hs.mp + V.mpUp);
    }
    if (id === 'coolHead') run.expDensity = Math.round((run.expDensity ?? 0) / 2);
    const hero = this.exp.hero;
    if (hero) {
      const hb = this.body(hero);
      this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 90, color: '#ffe066', width: 6, alpha: 0.9, life: 0.8 });
      this.fx({ type: 'burst', x: hb.x, y: this.head(hero).y, shapes: ['star', 'heart'], colors: ['#ffe066', '#ffffff', '#9fe3ff'], count: 18, speed: [60, 180], size: [4, 8], life: 0.9 });
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: `${s.icon} ${s.name}${s.active && s.max > 1 && run.runSkills[id] > 1 ? ` Lv${run.runSkills[id]}！` : ''}`, color: '#ffe066', size: 26, life: 1.6, wobble: 0.06 });
    }
    this.emit('se', { id: 'uiGain', gain: 0.9, params: { k: 0.5 } });   // 2026-12-11：前は skillEvolve（敵が強くなった音）
    this.emit('log', 'runSkillGet', { name: s.name, stack: s.active && s.max > 1 ? `Lv${run.runSkills[id]}` : run.runSkills[id] });
    this.emit('persist');
    return true;
  },

  /** 宝箱を開ける：レリックの候補を出す（選び終わるまで run.relicOffer に残る）。title：画面の見出し */
  openChest(title = null) {
    const run = this.save.currentRun;
    const picks = relicCandidates(run, this.B, this.B.relics.offer + heroOfferPlus(this.save.persistent, this.B, 'relicOffer'));   // 深層「宝の目利き」
    const hero = this.exp.hero;
    if (hero) {
      const hb = this.body(hero);
      this.fx({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['star', 'heart'], colors: ['#ffd36b', '#ffffff', '#ff9bd0'], count: 18, speed: [60, 170], size: [4, 8], life: 0.8 });
    }
    this.emit('se', { id: 'coinTribute', gain: 0.8 });
    if (!picks.length) {
      this.emit('log', 'girlNote', { text: '宝箱は、からっぽだった（もう持ちきれない）' });
      return null;
    }
    run.relicOffer = picks;
    run.relicOfferTitle = title;
    this.emit('relicOffer', { options: picks, title });
    return picks;
  },

  /** 金の宝箱を開ける：開いたレアスキルから offer 個（1 つも開いていなければ、ふつうの宝箱） */
  openGoldChest() {
    // 蜜はレアスキルの抽選と別枠。すでに持ち込んだり使ったりした回は入らない。
    if (this.eco.receiveItem('levelHoney')) {
      this.emit('log', 'girlNote', { text: '金の宝箱から取り戻しの蜜を手に入れた' });
      this.emit('persist');
    }
    return this.openRareReward();
  },

  // イベントのごほうびはスキルの抽選だけ。蜜を受け取れるのは実物の金の宝箱。
  openRareReward() {
    const run = this.save.currentRun;
    const picks = rareChestCandidates(this.p, this.B.rareSkills.offer);
    if (!picks.length) return this.openChest('金の宝箱：レリックを 1 つ選ぶ');
    const hero = this.exp.hero;
    if (hero) {
      const hb = this.body(hero);
      this.fx({ type: 'wash', color: '#7ff0ff', alpha: 0.18, mode: 'full', life: 0.8, inSec: 0.05 });
      this.fx({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['star', 'heart'], colors: ['#ffd36b', '#7ff0ff', '#ffffff'], count: 26, speed: [80, 220], size: [4, 9], life: 1.0 });
    }
    this.emit('se', { id: 'ultimateCharge', gain: 0.6 });
    run.rareOffer = picks;
    this.emit('rareOffer', { options: picks, current: rareEquipped(this.p) });
    return picks;
  },

  /** 金の宝箱のレアスキルを選んだ（null なら選ばない）。持っていたものとは持ち替え */
  chooseRare(id) {
    const run = this.save.currentRun;
    const offered = run.rareOffer ?? [];
    run.rareOffer = null;
    if (!id || !offered.includes(id) || !equipRare(this.p, id)) return false;
    const r = RARE_SKILLS[id];
    const hero = this.exp.hero;
    if (hero) {
      const hb = this.body(hero);
      this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 110, color: '#7ff0ff', width: 7, alpha: 0.95, life: 0.9 });
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 70, text: `◆ レアスキル「${r.name}」`, color: '#7ff0ff', size: 28, life: 1.8, wobble: 0.06 });
    }
    this.emit('se', { id: 'uiGain', gain: 1, params: { k: 1 } });   // 2026-12-11：前は skillEvolve
    this.emit('log', 'girlNote', { text: `レアスキル「${r.name}」を手に入れた（${r.desc}）。この冒険のあいだだけ` });
    if (id === 'rareGuide' && !this.exp.stairsRevealed && !this.exp.arena) this.exp.revealStairs?.('guide');
    this.emit('persist');
    return true;
  },

  /** 宝箱のレリックを選んだ（null なら選ばない） */
  chooseRelic(id) {
    const run = this.save.currentRun;
    const offered = run.relicOffer ?? [];
    run.relicOffer = null;
    run.relicOfferTitle = null;
    if (!id || !offered.includes(id) || !addRelic(run, id, this.B)) return false;
    const d = relicDef(id, this.B);
    if (id === 'mpUp') {   // 魔力の泉：取った瞬間に、最大MPも
      const V = this.B.runSkills.values;
      const hs = this.hs;
      hs.tempMaxMp = (hs.tempMaxMp ?? 0) + V.mpUp;
      hs.maxMp += V.mpUp;
      hs.mp = Math.min(hs.maxMp, hs.mp + V.mpUp);
    }
    if (id === 'coolHead') run.expDensity = Math.round((run.expDensity ?? 0) / 2);
    const hero = this.exp.hero;
    if (d.cursed) this.cursedFx(RELICS[id]);
    else if (hero) {
      const hb = this.body(hero);
      const n = relicCount(run, id);
      this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 90, color: '#d9a6ff', width: 6, alpha: 0.9, life: 0.8 });
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: `${d.icon} ${d.name}${n > 1 ? ` ×${n}` : ''}`, color: '#e8c6ff', size: 26, life: 1.6, wobble: 0.06 });
      this.emit('se', { id: 'uiGain', gain: 0.9, params: { k: 0.7 } });   // 2026-12-11：前は skillEvolve
    }
    this.emit('log', 'girlNote', { text: `レリック「${d.name}」を手に入れた（${d.desc}${d.cost ? `。代償：${d.cost}` : ''}）` });
    this.emit('persist');
    return true;
  },

  /** 呪いのレリックを手に取った：紫に沈む光と、甘い声 */
  cursedFx(def) {
    const hero = this.exp.hero;
    if (!hero) return;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.fx({ type: 'wash', color: '#7a2a8f', alpha: 0.35, mode: 'full', life: 1.4, inSec: 0.1 });
    this.fx({ type: 'swirl', x: hb.x, y: hb.y - 20, shapes: ['heart', 'heartLine', 'dot'], colors: ['#b85cff', '#ff4fa3', '#2a1f40'], count: 26, r0: 110, r1: 8, turns: 1.4, life: 1.0, size: [4, 9], glow: true });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 90, text: `${def.name}が、肌に吸いついて離れない……`, color: '#d9a6ff', size: 24, life: 2.0, rise: 10 });
    this.emit('se', { id: 'cursed' });
    this.emit('log', 'relicCursed', { name: def.name, cost: def.cost });
  },

  /** 主人公のターンが終わった：魔力回復と技能のターン処理 */
  magicTick() {
    this.manaTick();
    this.skillTurnEnd();
  },

  /** 昔の「魔法」キー：枠 1 のスキル */
  heroMagic() {
    const id = this.skillSlotIds()[0];
    return id ? this.heroSkill(id) : '使えるスキルがない';
  }
};
