// File: src/battle/combatRunSkill.js
// Combat のメソッド群：その冒険だけの技能（data/runSkills.js）と、魔法の矢。
//   敵を balance.runSkills.everyKills 体倒すごとに 'runSkillOffer' を出す → 画面で選ぶ → chooseRunSkill(id か null)
import { RUN_SKILLS_BY_ID, runSkillCandidates } from '../data/runSkills.js';
import { magicOf } from './heroBonus.js';
import { chebyshev } from '../dungeon/gridMath.js';

export const runSkillMethods = {
  /** 敵を倒した（killEnemy から）。区切りの数に届いたら、技能を選ばせる */
  runSkillOnKill() {
    const run = this.save.currentRun;
    const R = this.B.runSkills;
    run.kills = (run.kills ?? 0) + 1;
    // 拠点の強化「戦いの勘」：選べるまでの撃破数が減る
    const every = Math.max(3, R.everyKills - this.B.baseUpgradeValues.battleSense * (this.p.baseUpgrades?.battleSense ?? 0));
    if (this.exp.arena || run.kills % every !== 0) return null;
    return this.offerRunSkill();
  },

  /** 選択肢を作って、画面に出してもらう（選び終わるまで run.runSkillOffer に残る）。title：画面の見出し（寄り道など） */
  offerRunSkill(title = null) {
    const run = this.save.currentRun;
    run.runSkillOfferTitle = title;
    const pool = runSkillCandidates(run, this.B, this.p);
    if (!pool.length) return null;
    const picks = [];
    // スキル（押して使う）を必ず 1 つ入れる（枠が空いていれば）
    const act = pool.filter((x) => x.active);
    if (act.length) {
      const a = act[Math.floor(Math.random() * act.length)];
      pool.splice(pool.indexOf(a), 1);
      picks.push(a.id);
    }
    while (picks.length < this.B.runSkills.offer && pool.length) picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0].id);
    picks.sort(() => Math.random() - 0.5);
    run.runSkillOffer = picks;
    this.emit('log', 'runSkillOffer', { kills: run.kills });
    this.emit('runSkillOffer', { options: picks, kills: run.kills });
    return picks;
  },

  /** ダンジョンに入ったとき：ランダムなスキルを 1 つ（拠点の強化「夢の選び手」があれば、候補から選ぶ） */
  grantEntrySkill() {
    const run = this.save.currentRun;
    // 入り口のスキルは、武器のスキルから（武器ごとの戦い方を、最初から）
    //   選べるとき（夢の選び手）、武器のスキルが足りなければ、ほかのスキルで埋める
    const all = runSkillCandidates(run, this.B, this.p).filter((s) => s.active);
    const weaponSk = all.filter((s) => s.weapon);
    const others = all.filter((s) => !s.weapon);
    const pool = weaponSk.length ? weaponSk : others;
    if (!pool.length) return null;
    const pickN = 1 + this.B.baseUpgradeValues.entryPick * (this.save.persistent.baseUpgrades?.entryPick ?? 0);
    if (pickN > 1 && all.length > 1) {
      const picks = [];
      const take = (list) => list.splice(Math.floor(Math.random() * list.length), 1)[0].id;
      while (picks.length < pickN && weaponSk.length) picks.push(take(weaponSk));
      while (picks.length < pickN && others.length) picks.push(take(others));
      run.runSkillOffer = picks;
      run.runSkillOfferTitle = '☾ 夢の入り口で、スキルを 1 つ選ぶ ☾';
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
    if (!id || !offered.includes(id)) {
      this.emit('log', 'runSkillSkip', {});
      return false;
    }
    const s = RUN_SKILLS_BY_ID[id];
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
    if (id === 'levelRestore') this.restoreEntryLevel();
    const hero = this.exp.hero;
    if (hero) {
      const hb = this.body(hero);
      this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 90, color: '#ffe066', width: 6, alpha: 0.9, life: 0.8 });
      this.fx({ type: 'burst', x: hb.x, y: this.head(hero).y, shapes: ['star', 'heart'], colors: ['#ffe066', '#ffffff', '#9fe3ff'], count: 18, speed: [60, 180], size: [4, 8], life: 0.9 });
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: `${s.icon} ${s.name}${s.active && s.max > 1 && run.runSkills[id] > 1 ? ` Lv${run.runSkills[id]}！` : ''}`, color: '#ffe066', size: 26, life: 1.6, wobble: 0.06 });
    }
    this.emit('se', { id: 'skillEvolve', gain: 0.8 });
    this.emit('log', 'runSkillGet', { name: s.name, stack: s.active && s.max > 1 ? `Lv${run.runSkills[id]}` : run.runSkills[id] });
    this.emit('persist');
    return true;
  },

  /** レベルと経験値を、ステージに入ったときに戻す（取り戻す） */
  restoreEntryLevel() {
    const run = this.save.currentRun;
    const e = run.entryHero;
    if (!e) return false;
    const hs = this.hs;
    const temp = hs.tempMaxMp ?? 0;
    hs.level = e.level;
    hs.exp = e.exp;
    hs.hpLevel = Math.max(hs.hpLevel ?? e.level, e.hpLevel ?? e.level);
    hs.maxHp = Math.max(hs.maxHp, e.maxHp);
    hs.maxMp = e.maxMp + temp;
    hs.mp = Math.min(hs.maxMp, hs.mp);
    this.emit('log', 'runSkillRestore', { level: e.level });
    return true;
  },

  /** 装身具が呪われていた：紫に沈む光と、甘い声 */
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

  /** 主人公のターンが終わった：スキルのクールダウンが進む（名前は昔のまま） */
  magicTick() {
    this.skillTick();
    this.skillTurnEnd();
  },

  /** 魔法の矢の的（射程内の、見えている、いちばん近い敵） */
  magicTarget() {
    const m = magicOf(this.save, this.B);
    if (!m) return null;
    const hero = this.exp.hero;
    let best = null;
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || !this.exp.map.isVisible(u.tx, u.ty)) continue;
      const d = chebyshev(u.tx, u.ty, hero.tx, hero.ty);
      if (d > m.range) continue;
      if (!best || d < best.d) best = { u, d };
    }
    return best?.u ?? null;
  },

  magicBlocked() {
    return this.skillBlocked('magic');
  },

  heroMagic() {
    return this.heroSkill('magic');
  }
};
