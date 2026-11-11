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
    if (this.exp.arena || run.kills % R.everyKills !== 0) return null;
    return this.offerRunSkill();
  },

  /** 選択肢を作って、画面に出してもらう（選び終わるまで run.runSkillOffer に残る） */
  offerRunSkill() {
    const run = this.save.currentRun;
    const pool = runSkillCandidates(run);
    if (!pool.length) return null;
    const picks = [];
    while (picks.length < this.B.runSkills.offer && pool.length) picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0].id);
    run.runSkillOffer = picks;
    this.emit('log', 'runSkillOffer', { kills: run.kills });
    this.emit('runSkillOffer', { options: picks, kills: run.kills });
    return picks;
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
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: `${s.icon} ${s.name}`, color: '#ffe066', size: 26, life: 1.6, wobble: 0.06 });
    }
    this.emit('se', { id: 'skillEvolve', gain: 0.8 });
    this.emit('log', 'runSkillGet', { name: s.name, stack: run.runSkills[id] });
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

  /** 魔法の矢を撃てないなら、その理由（撃てるなら null） */
  magicBlocked() {
    const m = magicOf(this.save, this.B);
    if (!m) return 'まだ魔法は使えない（敵を倒して、技能「魔法の矢」を選ぶと使える）';
    if (this.bound || this.defeated) return '今は使えない';
    const hs = this.hs;
    if (hs.mp <= Math.max(1, Math.round(hs.maxMp * m.mpCost))) return 'MP が足りない';
    if (!this.magicTarget()) return '届くところに、見えている敵がいない';
    return null;
  },

  /**
   * 魔法の矢を撃つ。撃てなかったら理由の文字列（ターンは進まない）、撃てたら null
   */
  heroMagic() {
    const why = this.magicBlocked();
    if (why) return why;
    const m = magicOf(this.save, this.B);
    const hs = this.hs;
    const cost = Math.max(1, Math.round(hs.maxMp * m.mpCost));
    const target = this.magicTarget();
    hs.mp -= cost;
    const hero = this.exp.hero;
    hero.setDir?.(Math.sign(target.tx - hero.tx), Math.sign(target.ty - hero.ty));
    const dmg = Math.max(1, Math.round(target.maxHp * m.rate * (0.9 + Math.random() * 0.2)));
    target.hp = Math.max(0, target.hp - dmg);
    this.bonds?.interrupt?.(target);
    this.actedThisTurn = true;
    const hb = this.body(hero);
    const tb = this.body(target);
    this.emit('anim', { unit: hero, tag: 'attack_side' });
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 30 }, to: { x: tb.x, y: tb.y - 20 }, shapes: ['star', 'dot', 'star'], colors: ['#9fe3ff', '#ffffff', '#c9a6ff'], count: 18, size: [4, 8], life: 0.45, glow: true });
    this.fx({ type: 'burst', delay: 0.4, x: tb.x, y: tb.y - 20, shapes: ['star', 'dot'], colors: ['#9fe3ff', '#ffffff'], count: 14, speed: [80, 200], size: [4, 8], life: 0.6 });
    this.fx({ type: 'damage', delay: 0.4, x: tb.x, y: this.head(target).y - 10, text: String(dmg), style: 'enemy' });
    this.fx({ type: 'damage', x: hb.x, y: this.head(hero).y - 30, text: `MP -${cost}`, style: 'mp' });
    this.emit('se', { id: 'skillEvolve', gain: 0.7 });
    this.emit('log', 'heroMagic', { name: target.name, dmg, mp: cost });
    if (target.hp <= 0) this.killEnemy(target, 0.45);
    return null;
  }
};
