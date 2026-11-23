// File: src/battle/combatSkills.js
// Combat のメソッド群：スキル（押して使う技能。data/runSkills.js の active）。
//   ・クールダウンは currentRun.skillCd[id]（主人公のターンごとに 1 減る）。値は balance.runSkills.active
//   ・heroSkill(id)：使えなかったら理由の文字列、使えたら null（ターンは exploration が進める）
import { RUN_SKILLS_BY_ID, activeSkillIds, skillParams } from '../data/runSkills.js';
import { magicOf, relicEff } from './heroBonus.js';
import { hasAbility } from './combatAdventurer.js';
import { chebyshev, canStep } from '../dungeon/gridMath.js';
import { TILE } from '../dungeon/generate.js';
import { damageTakenMul } from './combatElite.js';

const AROUND = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

export const skillMethods = {
  /** 覚えているスキル（左上の枠の順） */
  skillSlotIds() {
    return activeSkillIds(this.save.currentRun, this.B.runSkills.maxActive);
  },

  hasSkill(id) {
    return this.skillSlotIds().includes(id);
  },

  /** スキルのレベル（覚えていなければ 1） */
  skillLevel(id) {
    return Math.max(1, this.save.currentRun.runSkills?.[id] ?? 1);
  },

  /** いまのレベルでのスキルの数値（balance.runSkills.active ＋ levels） */
  skillA(id) {
    return skillParams(this.B, id, this.skillLevel(id));
  },

  skillCooldown(id) {
    const base = this.skillA(id).cooldown ?? 10;
    const quick = 1 - (this.save.currentRun.runSkills?.quickMind ?? 0) * this.B.runSkills.values.quickMind;   // 早い立ち直り
    return Math.max(1, Math.round(base * relicEff(this.save).skillCdMul * quick));   // 時の砂時計
  },

  /** あと何ターンで使えるか */
  skillWait(id) {
    return Math.max(0, this.save.currentRun.skillCd?.[id] ?? 0);
  },

  /** 主人公のターンが終わった：クールダウンが進む */
  skillTick() {
    const cd = this.save.currentRun.skillCd;
    if (!cd) return;
    for (const k of Object.keys(cd)) {
      cd[k] -= 1;
      if (cd[k] <= 0) delete cd[k];
    }
  },

  /** 主人公のターンの終わり（magicTick から）：静かな呼吸・封印の残り */
  skillTurnEnd() {
    const run = this.save.currentRun;
    const breath = (run.runSkills?.calmBreath ?? 0) * this.B.runSkills.values.calmBreath;
    if (breath > 0 && !this.bound && !this.defeated) {
      const hs = this.hs;
      hs.mp = Math.min(hs.maxMp, hs.mp + Math.max(1, Math.round(hs.maxMp * breath)));
    }
    for (const u of this.exp.units ?? []) if (u.kind === 'enemy' && u.sealTurns > 0) u.sealTurns -= 1;
  },

  /** 封印の印の的（射程内の、見えている、いちばん近い敵） */
  sealTarget() {
    const A = this.skillA('seal');
    const hero = this.exp.hero;
    let best = null;
    for (const u of this.visibleEnemies()) {
      const d = chebyshev(u.tx, u.ty, hero.tx, hero.ty);
      if (d <= A.range && (!best || d < best.d)) best = { u, d };
    }
    return best?.u ?? null;
  },

  /** 聖なる棘：技を当ててきた子を覚えておく（applySkillEffects から）。敵のターンのあとに返す */
  thornAuraMark(e) {
    if (!this.buffs.has('thornAura') || !e || e.hp <= 0) return;
    this.thornQueue ??= [];
    if (!this.thornQueue.includes(e)) this.thornQueue.push(e);
  },

  /** 聖なる棘：敵のターンのあと（exploration.finishHeroTurn から） */
  thornStrike() {
    const q = this.thornQueue ?? [];
    this.thornQueue = [];
    if (!q.length || this.defeated) return 0;
    const A = this.skillA('thornAura');
    let n = 0;
    for (const u of q) {
      if (u.hp <= 0 || !this.exp.units.includes(u)) continue;
      const b = this.body(u);
      this.fx({ type: 'burst', x: b.x, y: b.y - 20, shapes: ['star', 'dot'], colors: ['#fff0a0', '#ffffff'], count: 10, speed: [60, 150], size: [3, 6], life: 0.5 });
      this.skillHit(u, this.B.enemy.hpBase * A.rate, 0.1 + n * 0.08, '#fff0a0');
      n += 1;
    }
    if (n) this.emit('se', { id: 'slash', gain: 0.6 });
    return n;
  },

  // ---- 的 ----
  enemiesAround(range = 1, { visible = false } = {}) {
    const hero = this.exp.hero;
    return this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0
      && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= range
      && (!visible || this.exp.map.isVisible(u.tx, u.ty)));
  },

  visibleEnemies() {
    return this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && this.exp.map.isVisible(u.tx, u.ty));
  },

  /** 瞬間移動の行き先（離れていて、近くに敵がいない床） */
  blinkCell() {
    const A = this.skillA('blink');
    const exp = this.exp;
    const w = exp.map.w;
    const enemies = exp.units.filter((u) => u.kind === 'enemy');
    const cells = [];
    let far = null;
    for (let y = 0; y < exp.map.h; y++) {
      for (let x = 0; x < w; x++) {
        const d = exp.heroDist?.[y * w + x] ?? -1;
        if (d < 0 || exp.map.tileAt(x, y) !== TILE.FLOOR || exp.unitAt(x, y)) continue;
        if (enemies.some((e) => chebyshev(e.tx, e.ty, x, y) <= A.safeRange)) continue;
        if (d >= A.minDist) cells.push({ x, y });
        if (!far || d > far.d) far = { x, y, d };
      }
    }
    if (cells.length) return cells[Math.floor(Math.random() * cells.length)];
    return far && far.d >= 3 ? far : null;
  },

  /** スキルを使えないなら、その理由（使えるなら null） */
  /**
   * スキルの封印（2026-11-23。お尻お姉さんの「おしりでふういん♡」）：turns ターンのあいだ、スキルが使えない。items：アイテムも
   *   save.currentRun.heroSeal = { until（このターンまで）, items, by, label, color }
   */
  sealHero({ turns, items = false, by = null, label = '封印', color = '#7755ff' }) {
    const now = this.exp?.turnCount ?? 0;
    const cur = this.save.currentRun.heroSeal;
    const until = Math.max(cur && cur.until >= now ? cur.until : -1, now + turns - 1);   // このターンから turns ターン
    this.save.currentRun.heroSeal = { until, items: Boolean(items || (cur && cur.until >= now && cur.items)), by: by?.name ?? null, label, color };
    this.emit('persist');
  },

  /** 封印されているか（items：アイテムの封印か）。残りのターン数（0 なら、されていない） */
  heroSealed({ items = false } = {}) {
    const s = this.save.currentRun.heroSeal;
    const now = this.exp?.turnCount ?? 0;
    if (!s || s.until < now) return 0;
    if (items && !s.items) return 0;
    return s.until - now + 1;
  },

  skillBlocked(id) {
    const s = RUN_SKILLS_BY_ID[id];
    if (!s?.active || !this.hasSkill(id)) return s ? `まだ「${s.name}」は使えない（敵を倒して、技能で選ぶと覚える）` : '使えない';
    if (this.bound || this.defeated) return '今は使えない';
    const sealed = this.heroSealed();
    if (sealed) return `${this.save.currentRun.heroSeal.label}で、スキルが使えない（あと ${sealed} ターン）`;
    const wait = this.skillWait(id);
    if (wait > 0) return `${s.name}は、あと ${wait} ターンで使える`;
    const ws = this.weaponSkillBlocked(id);   // 武器のスキル（combatWeaponSkills.js）
    if (ws !== undefined) return ws;
    switch (id) {
      case 'magic': return this.magicTarget() ? null : '届くところに、見えている敵がいない';
      case 'shockwave':
      case 'drainBack': return this.enemiesAround(1).length ? null : '隣に敵がいない';
      case 'flash': return this.enemiesAround(this.skillA('flash').range, { visible: true }).length ? null : '近くに、見えている敵がいない';
      case 'seal': return this.sealTarget() ? null : '届くところに、見えている敵がいない';
      case 'thunder': return this.visibleEnemies().length ? null : '見えている敵がいない';
      case 'heal': return this.hs.mp < this.hs.maxMp ? null : 'MP は満タン';
      case 'coolSplash': return (this.save.currentRun.expDensity ?? 0) > 0 ? null : '経験値は濃くなっていない';
      case 'blink': return this.blinkCell() ? null : '跳べる場所がない';
      default: return null;
    }
  },

  /**
   * スキルを使う。使えなかったら理由の文字列（ターンは進まない）、使えたら null
   */
  heroSkill(id) {
    const why = this.skillBlocked(id);
    if (why) return why;
    const s = RUN_SKILLS_BY_ID[id];
    const run = this.save.currentRun;
    run.skillCd ??= {};
    run.skillCd[id] = this.skillCooldown(id);
    this.actedThisTurn = true;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.fx({ type: 'callout', x: hb.x, y: hy - 56, text: `${s.icon} ${s.name}`, color: s.color ?? '#ffe066', size: 22, life: 1.1, wobble: 0.05 });
    if (id === 'magic') this.skillMagic();
    else this[`skill_${id}`]?.(s, hero, hb, hy);
    if (id !== 'magic') this.emit('log', 'skillUse', { name: s.name, cd: run.skillCd[id] });
    this.emit('persist');
    return null;
  },

  // 敵にダメージ（スキル）。倒したら killEnemy
  skillHit(u, dmg, delay = 0.25, color = '#ffe066') {
    u = this.coverFor(u);   // かばう
    const countered = this.checkCounter(u);   // 見せつけ返し：隣の子を技で叩こうとしても、手が止まる（離れていれば来ない）
    dmg *= damageTakenMul(this, u) * this.charmBurnMul(u) * (countered ? this.B.counter.damageMul : 1);   // エリート・鉄壁・守護・目に焼き付いた子など
    dmg = Math.max(1, Math.round(dmg));
    u.hp = Math.max(0, u.hp - dmg);
    this.onEnemyDamaged(u, dmg);   // 溜め・呼ぶ・おめかしは、崩れる
    this.bonds?.interrupt?.(u);
    const b = this.body(u);
    this.fx({ type: 'burst', delay, x: b.x, y: b.y - 20, shapes: ['star', 'dot'], colors: [color, '#ffffff'], count: 12, speed: [70, 180], size: [3, 7], life: 0.55 });
    this.fx({ type: 'damage', delay: delay + 0.02, x: b.x, y: this.head(u).y - 10, text: String(dmg), style: 'enemy' });
    if (u.hp > 0) this.emit('anim', { unit: u, tag: 'hit', delay });
    else this.killEnemy(u, delay + 0.1);
    if (countered && u.hp > 0) this.counterShowOff(u, delay + 0.1);
  },

  // 敵をひるませる（動けない）
  skillStun(u, turns, delay = 0.2, label = 'ひるんだ') {
    u.stunTurns = Math.max(u.stunTurns ?? 0, turns);
    const b = this.body(u);
    this.fx({ type: 'damage', delay, x: b.x, y: this.head(u).y - 24, text: label, style: 'heal' });
  },

  heroMpGain(n) {
    const hs = this.hs;
    n = Math.min(hs.maxMp - hs.mp, Math.max(0, Math.round(n)));
    hs.mp += n;
    const hero = this.exp.hero;
    this.fx({ type: 'damage', delay: 0.2, x: this.body(hero).x, y: this.head(hero).y - 18, text: `MP +${n}`, style: 'heal' });
    return n;
  },

  // ---- それぞれのスキル ----
  skillMagic() {
    const m = magicOf(this.save, this.B);
    const target = this.magicTarget();
    const hero = this.exp.hero;
    hero.setDir?.(Math.sign(target.tx - hero.tx), Math.sign(target.ty - hero.ty));
    const dmg = Math.max(1, Math.round(this.B.enemy.hpBase * m.rate * (0.9 + Math.random() * 0.2)));   // 攻撃力（敵の HP は hpBase ×階の増え幅）
    const hb = this.body(hero);
    const tb = this.body(target);
    this.emit('anim', { unit: hero, tag: 'attack_side' });
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 30 }, to: { x: tb.x, y: tb.y - 20 }, shapes: ['star', 'dot', 'star'], colors: ['#9fe3ff', '#ffffff', '#c9a6ff'], count: 18, size: [4, 8], life: 0.45, glow: true });
    this.emit('se', { id: 'skillEvolve', gain: 0.7 });
    this.emit('log', 'heroMagic', { name: target.name, dmg, cd: m.cooldown });
    this.skillHit(target, dmg, 0.4, '#9fe3ff');
  },

  skill_shockwave(s, hero, hb) {
    const A = this.skillA('shockwave');
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 80, color: s.color, width: 7, alpha: 0.9, life: 0.45 });
    this.emit('anim', { unit: hero, tag: 'guard' });
    this.emit('se', { id: 'thud', gain: 0.9 });
    for (const u of this.enemiesAround(1)) {
      const dx = Math.sign(u.tx - hero.tx);
      const dy = Math.sign(u.ty - hero.ty);
      for (let i = 0; i < A.push; i++) {
        const nx = u.tx + dx;
        const ny = u.ty + dy;
        if (!canStep(this.exp.walk, u.tx, u.ty, dx, dy) || this.exp.unitAt(nx, ny)) break;
        u.moveTo(nx, ny);
        u.setDir(-dx, -dy);
      }
      this.bonds?.interrupt?.(u);
      this.skillStun(u, A.stun, 0.15, 'ふらっ');
      this.skillHit(u, this.B.enemy.hpBase * A.rate, 0.15, s.color);
    }
  },

  skill_heal(s, hero, hb) {
    const A = this.skillA('heal');
    this.fx({ type: 'sparkle', x: hb.x, y: hb.y });
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 56, color: s.color, width: 4, alpha: 0.8, life: 0.6 });
    this.emit('se', { id: 'buffGain' });
    this.heroMpGain(this.hs.maxMp * A.mpRate);
  },

  skill_coolSplash(s, hero, hb) {
    const A = this.skillA('coolSplash');
    const run = this.save.currentRun;
    run.expDensity = Math.floor((run.expDensity ?? 0) * A.densityMul);
    this.fx({ type: 'burst', x: hb.x, y: this.head(hero).y, shapes: ['dot'], colors: ['#7fd0ff', '#ffffff'], count: 20, speed: [60, 160], size: [3, 6], life: 0.7 });
    this.emit('se', { id: 'buffGain', gain: 0.7 });
  },

  skill_cleanse(s, hero, hb) {
    const A = this.skillA('cleanse');
    const st = this.save.currentRun.heroStatus;
    if (st) {
      st.statuses = [];
      const floor = this.conditions?.cfg?.stageFloor ?? 0;
      for (const k of Object.keys(st.gauges ?? {})) st.gauges[k] = Math.max((this.conditions?.stage?.(k) ?? 0) * floor, st.gauges[k] - A.gaugeDrop);
    }
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['star', 'heart'], colors: ['#ffffff', '#dff6ff'], count: 18, speed: [50, 150], size: [3, 7], life: 0.8 });
    this.emit('se', { id: 'buffGain' });
  },

  skill_drainBack(s, hero, hb) {
    const A = this.skillA('drainBack');
    const u = this.enemiesAround(1).sort((a, b) => b.hp - a.hp)[0];
    const tb = this.body(u);
    hero.setDir?.(Math.sign(u.tx - hero.tx), Math.sign(u.ty - hero.ty));
    this.fx({ type: 'flow', from: { x: tb.x, y: tb.y - 20 }, to: { x: hb.x, y: hb.y - 20 }, shapes: ['heart', 'dot'], colors: ['#ff9bd0', '#ffffff'], count: 14, size: [4, 7], life: 0.5, glow: true });
    this.emit('se', { id: 'heartPop', gain: 0.8 });
    this.skillHit(u, this.B.enemy.hpBase * A.rate, 0.1, s.color);
    this.heroMpGain(this.hs.maxMp * A.mpRate);
  },

  skill_whirl(s, hero, hb) {
    const A = this.skillA('whirl');
    this.emit('anim', { unit: hero, tag: 'attack_side' });
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 70, color: s.color, width: 9, alpha: 0.85, life: 0.4 });
    this.emit('se', { id: 'slash' });
    for (const [dx, dy] of AROUND) {
      const u = this.exp.unitAt(hero.tx + dx, hero.ty + dy);
      if (u?.kind !== 'enemy' || u.hp <= 0) continue;
      const b = this.body(u);
      this.fx({ type: 'slash', x: b.x, y: b.y, dx, dy });
      this.skillHit(u, this.weaponSkillDmg(A.mul), 0.1, s.color);   // 剣のスキル：攻撃力 × mul
    }
  },

  skill_focus(s, hero, hb) {
    const A = this.skillA('focus');
    this.buffs.add('focus', A.turns + 1, { damage: A.damageMul });   // このターンの終わりに 1 減るぶん。倍率はレベルで変わる
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 48, color: s.color, width: 5, alpha: 0.9, life: 0.6 });
    this.emit('se', { id: 'buffGain' });
  },

  skill_flash(s, hero, hb) {
    const A = this.skillA('flash');
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 160, color: s.color, width: 10, alpha: 0.95, life: 0.5 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 30, shapes: ['star'], colors: ['#ffffff', '#fff6a8'], count: 24, speed: [120, 280], size: [4, 8], life: 0.6 });
    this.emit('se', { id: 'skillEvolve', gain: 0.8 });
    for (const u of this.enemiesAround(A.range, { visible: true })) {
      this.bonds?.interrupt?.(u);
      this.skillStun(u, A.stun, 0.25, 'まぶしっ');
    }
  },

  skill_stealth(s, hero, hb) {
    const A = this.skillA('stealth');
    this.buffs.add('stealth', A.turns + 1);
    for (const u of this.exp.units) if (u.kind === 'enemy' && chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1) u.lured = false;   // 呼び寄せられていた子も、見失う
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['dot'], colors: ['#b9a6ff', '#2a1f40'], count: 18, speed: [30, 90], size: [4, 8], life: 0.9 });
    this.emit('se', { id: 'tick', gain: 0.8 });
  },

  skill_blink(s, hero, hb) {
    const cell = this.blinkCell();
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['star', 'dot'], colors: ['#9ff0ff', '#ffffff'], count: 18, speed: [60, 160], size: [3, 7], life: 0.6 });
    hero.tx = cell.x;
    hero.ty = cell.y;
    hero.fromX = cell.x;
    hero.fromY = cell.y;
    this.exp.travel = null;
    this.emit('se', { id: 'skillEvolve', gain: 0.6 });
    const nb = this.body(hero);
    this.fx({ type: 'ring', delay: 0.1, x: nb.x, y: nb.y - 10, r: 60, color: s.color, width: 5, alpha: 0.9, life: 0.5 });
  },

  skill_barrier(s, hero, hb) {
    const A = this.skillA('barrier');
    this.buffs.add('barrier', A.turns + 1, { drainTaken: A.drainMul });
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 64, color: s.color, width: 6, alpha: 0.9, life: 0.8 });
    this.fx({ type: 'sparkle', x: hb.x, y: hb.y });
    this.emit('se', { id: 'buffGain' });
  },

  skill_thunder(s, hero, hb) {
    const A = this.skillA('thunder');
    this.emit('se', { id: 'skillEvolve', gain: 1 });
    this.visibleEnemies().forEach((u, i) => {
      const b = this.body(u);
      const d = 0.1 + i * 0.06;
      this.fx({ type: 'flow', delay: d, from: { x: b.x, y: b.y - 200 }, to: { x: b.x, y: b.y - 20 }, shapes: ['star', 'dot'], colors: ['#c9a6ff', '#ffffff'], count: 10, size: [4, 8], life: 0.25, glow: true });
      this.skillHit(u, this.B.enemy.hpBase * A.rate, d + 0.25, s.color);
    });
  },

  skill_mikiri(s, hero, hb) {
    const A = this.skillA('mikiri');
    this.buffs.add('mikiri', A.turns + 1, { evadeAdd: A.evade });
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 52, color: s.color, width: 4, alpha: 0.9, life: 0.6 });
    this.fx({ type: 'burst', x: hb.x, y: this.head(hero).y, shapes: ['star', 'dot'], colors: ['#c8f0ff', '#ffffff'], count: 14, speed: [80, 180], size: [3, 6], life: 0.5 });
    this.emit('se', { id: 'buffGain' });
  },

  skill_seal(s, hero, hb) {
    const A = this.skillA('seal');
    const u = this.sealTarget();
    const tb = this.body(u);
    hero.setDir?.(Math.sign(u.tx - hero.tx), Math.sign(u.ty - hero.ty));
    u.sealTurns = Math.max(u.sealTurns ?? 0, A.turns + 1);   // このターンの終わりに 1 減るぶん
    u.intent = null;
    u.pendingSkill = null;
    this.bonds?.interrupt?.(u);
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 30 }, to: { x: tb.x, y: tb.y - 20 }, shapes: ['star', 'dot'], colors: ['#e0c0ff', '#ffffff'], count: 14, size: [4, 7], life: 0.4, glow: true });
    this.fx({ type: 'ring', delay: 0.35, x: tb.x, y: tb.y - 20, r: 44, color: s.color, width: 6, alpha: 0.95, life: 0.6 });
    this.fx({ type: 'damage', delay: 0.4, x: tb.x, y: this.head(u).y - 24, text: '封印', style: 'heal' });
    this.emit('se', { id: 'skillEvolve', gain: 0.7 });
  },

  skill_thornAura(s, hero, hb) {
    const A = this.skillA('thornAura');
    this.buffs.add('thornAura', A.turns + 1);
    this.thornQueue = [];
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 60, color: s.color, width: 5, alpha: 0.9, life: 0.7 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['star'], colors: ['#fff0a0', '#ffffff'], count: 16, speed: [90, 200], size: [3, 6], life: 0.5 });
    this.emit('se', { id: 'buffGain' });
  },

  skill_steadfast(s, hero, hb) {
    const A = this.skillA('steadfast');
    const st = this.save.currentRun.heroStatus;
    if (st) st.statuses = [];
    this.buffs.add('steadfast', A.turns + 1);
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 58, color: s.color, width: 7, alpha: 0.9, life: 0.8 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 10, shapes: ['dot'], colors: ['#ffd6a0', '#ffffff'], count: 16, speed: [40, 110], size: [4, 7], life: 0.8 });
    this.emit('se', { id: 'buffGain' });
  }
};

