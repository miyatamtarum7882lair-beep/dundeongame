// File: src/battle/combatWeaponSkills.js
// Combat のメソッド群：武器のスキル（data/weapons.js の WEAPON_SKILLS。data/runSkills.js の weapon つきの active）。
//   heroSkill(id) から skill_<id>(s, hero, hb, hy) が呼ばれる。使えないときの理由は weaponSkillBlocked(id)。
//   威力は「攻撃力 × mul」（battle/heroBonus.js の attackPower）。数値は balance.js の runSkills.active
import { attackPower, weaponRange } from './heroBonus.js';
import { canStep, chebyshev } from '../dungeon/gridMath.js';

// 8 方向（時計回り）
const DIRS8 = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];

function rotate(dx, dy, k) {
  const i = DIRS8.findIndex(([x, y]) => x === dx && y === dy);
  if (i < 0) return [dx, dy];
  return DIRS8[(i + k + 8) % 8];
}

/** 前 3 マス（正面と、その両隣）の向き */
function front3(dx, dy) {
  if (dx && dy) return [[dx, dy], [dx, 0], [0, dy]];
  if (dx) return [[dx, dy], [dx, -1], [dx, 1]];
  return [[dx, dy], [-1, dy], [1, dy]];
}

export const weaponSkillMethods = {
  /** 武器のスキルの威力（攻撃力 × mul × 装備・集中 × 揺らぎ）。受ける側の硬さは skillHit が掛ける */
  weaponSkillDmg(mul) {
    const B = this.B;
    return attackPower(this.save, B) * mul * this.eco.attackMul() * this.buffs.mult('damage') * (B.weapons.rollMin + (1 - B.weapons.rollMin) * Math.random());
  },

  heroFacing() {
    const d = this.exp.hero.dir ?? { dx: 0, dy: 1 };
    return [Math.sign(d.dx) || 0, Math.sign(d.dy) || (d.dx ? 0 : 1)];
  },

  /** 正面の隣の敵 */
  facingEnemy() {
    const hero = this.exp.hero;
    const [dx, dy] = this.heroFacing();
    const u = this.exp.unitAt(hero.tx + dx, hero.ty + dy);
    return u?.kind === 'enemy' && u.hp > 0 && canStep(this.exp.walk, hero.tx, hero.ty, dx, dy) ? u : null;
  },

  /** 見えている、range マス以内でいちばん近い敵 */
  nearestEnemy(range) {
    const hero = this.exp.hero;
    let best = null;
    for (const u of this.visibleEnemies()) {
      const d = chebyshev(u.tx, u.ty, hero.tx, hero.ty);
      if (d <= range && (!best || d < best.d)) best = { u, d };
    }
    return best?.u ?? null;
  },

  /** 向いている方向へ、空いている床を最大 n マス（行ける先のマス。越えられないなら null） */
  dashCells(dx, dy, n) {
    const hero = this.exp.hero;
    const out = [];
    let x = hero.tx;
    let y = hero.ty;
    for (let i = 0; i < n; i++) {
      if (!canStep(this.exp.walk, x, y, dx, dy) || this.exp.unitAt(x + dx, y + dy)) break;
      x += dx;
      y += dy;
      out.push({ x, y });
    }
    return out;
  },

  /** 主人公を動かす（スキルで跳ぶ・踏み込む） */
  heroJumpTo(x, y) {
    const hero = this.exp.hero;
    hero.moveTo(x, y);
    this.exp.travel = null;
    this.emit('unitStep', hero);
    this.exp.checkPickup?.(x, y);
  },

  /** 前 3 マス・その先の 3 マス（槍の薙ぎ払い） */
  sweepTiles() {
    const hero = this.exp.hero;
    const [dx, dy] = this.heroFacing();
    const out = [];
    for (const [fx, fy] of front3(dx, dy)) {
      out.push({ x: hero.tx + fx, y: hero.ty + fy });
      if (canStep(this.exp.walk, hero.tx, hero.ty, fx, fy)) out.push({ x: hero.tx + fx * 2, y: hero.ty + fy * 2 });
    }
    return out;
  },

  enemiesOn(tiles) {
    const seen = new Set();
    const out = [];
    for (const t of tiles) {
      const u = this.exp.unitAt(t.x ?? t.tx, t.y ?? t.ty);
      if (u?.kind === 'enemy' && u.hp > 0 && !seen.has(u)) {
        seen.add(u);
        out.push(u);
      }
    }
    return out;
  },

  /** 直線上の敵すべて（壁で止まる） */
  lineEnemies(dx, dy, range) {
    return this.enemiesOn(this.lineTiles(dx, dy, range));
  },

  /** 使えないなら、その理由（使えるなら null）。武器のスキルでなければ undefined */
  weaponSkillBlocked(id) {
    const A = this.B.runSkills.active;
    const [dx, dy] = this.heroFacing();
    switch (id) {
      case 'lunge': return this.dashCells(dx, dy, A.lunge.steps).length || this.enemiesOn(front3(dx, dy).map(([x, y]) => ({ x: this.exp.hero.tx + x, y: this.exp.hero.ty + y }))).length ? null : '踏み込めない';
      case 'whirl': return this.enemiesAround(1).length ? null : '隣に敵がいない';
      case 'seiken':
      case 'hakkei':
      case 'barrage': return this.facingEnemy() ? null : '正面に敵がいない（向きを変えてから）';
      case 'sweep': return this.enemiesOn(this.sweepTiles()).length ? null : '払える所に敵がいない';
      case 'thrust': return this.lineEnemies(dx, dy, A.thrust.len).length ? null : '向いている方向に敵がいない';
      case 'vault': return this.vaultCell() ? null : '跳べる場所がない';
      case 'pierceShot': return this.lineEnemies(dx, dy, A.pierceShot.range).length ? null : '向いている方向に敵がいない';
      case 'backstep': return this.dashCells(-dx, -dy, A.backstep.dist).length ? null : 'うしろに下がれない';
      case 'spreadShot': return [-1, 0, 1].some((k) => this.lineTarget(...rotate(dx, dy, k), weaponRange(this.save, this.B))) ? null : '射られる所に敵がいない';
      case 'pinShot': return this.lineTarget(dx, dy, weaponRange(this.save, this.B)) ? null : '向いている方向に敵がいない';
      case 'flamePillar': return this.nearestEnemy(A.flamePillar.range) ? null : '届くところに、見えている敵がいない';
      case 'holyChain': return this.nearestEnemy(A.holyChain.range) ? null : '届くところに、見えている敵がいない';
      case 'meditate': return this.hs.mp < this.hs.maxMp ? null : 'MP は満タン';
      case 'purgeLight': return this.visibleEnemies().length ? null : '見えている敵がいない';
      case 'comboStance':
      case 'parry':
      case 'kiai':
      case 'hedge': return null;
      default: return undefined;
    }
  },

  /** 跳躍の着地点（向いている方向へ dist マス先。間に敵がいても越えられる） */
  vaultCell() {
    const hero = this.exp.hero;
    const [dx, dy] = this.heroFacing();
    const n = this.B.runSkills.active.vault.dist;
    let x = hero.tx;
    let y = hero.ty;
    for (let i = 0; i < n; i++) {
      if (!canStep(this.exp.walk, x, y, dx, dy)) return null;
      x += dx;
      y += dy;
    }
    return this.exp.unitAt(x, y) ? null : { x, y };
  },

  clearHeroStatuses() {
    const st = this.save.currentRun.heroStatus;
    if (st) st.statuses = [];
  },

  // ---- 剣 ----
  skill_lunge(s, hero) {
    const A = this.B.runSkills.active.lunge;
    const [dx, dy] = this.heroFacing();
    const hb0 = this.body(hero);
    const path = this.dashCells(dx, dy, A.steps);
    if (path.length) {
      const last = path[path.length - 1];
      this.fx({ type: 'burst', x: hb0.x, y: hb0.y - 10, shapes: ['dot'], colors: ['#ffe066', '#ffffff'], count: 12, speed: [40, 120], size: [3, 6], life: 0.4 });
      this.heroJumpTo(last.x, last.y);
    }
    this.emit('anim', { unit: hero, tag: 'attack_side' });
    this.emit('se', { id: 'slash', gain: 1 });
    for (const u of this.enemiesOn(front3(dx, dy).map(([x, y]) => ({ x: hero.tx + x, y: hero.ty + y })))) {
      const b = this.body(u);
      this.fx({ type: 'slash', delay: 0.08, x: b.x, y: b.y, dx, dy });
      this.skillHit(u, this.weaponSkillDmg(A.mul), 0.12, s.color);
    }
  },

  skill_comboStance(s, hero, hb) {
    const A = this.B.runSkills.active.comboStance;
    this.buffs.add('comboStance', A.turns + 1);
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 56, color: s.color, width: 5, alpha: 0.9, life: 0.6 });
    this.emit('se', { id: 'buffGain' });
  },

  skill_parry(s, hero, hb) {
    const A = this.B.runSkills.active.parry;
    this.buffs.add('parry', A.turns + 1);
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 48, color: s.color, width: 6, alpha: 0.9, life: 0.7 });
    this.emit('se', { id: 'buffGain' });
  },

  /** 受け流し：捕まえに来た手を、1 回はじく（はじいたら true） */
  tryParry(e) {
    if (!this.buffs.has('parry')) return false;
    this.buffs.remove?.('parry');
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const eb = this.body(e);
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 16, r: 64, color: '#fff6c8', width: 7, alpha: 0.95, life: 0.45 });
    this.fx({ type: 'slash', x: eb.x, y: eb.y, dx: Math.sign(e.tx - hero.tx), dy: Math.sign(e.ty - hero.ty) });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 70, text: '受け流した！', color: '#fff6c8', size: 28, life: 1.1, wobble: 0.06 });
    this.emit('se', { id: 'slash', gain: 1 });
    e.stunTurns = Math.max(e.stunTurns ?? 0, 1);
    this.later(0.3, () => {
      if (this.exp.units.includes(e)) this.speak(e, 'あんっ……はじかれちゃった♡ 次は、逃がさないから');
    });
    this.emit('log', 'parried', { name: e.name });
    return true;
  },

  // ---- 拳 ----
  skill_seiken(s, hero) {
    const A = this.B.runSkills.active.seiken;
    const u = this.facingEnemy();
    const b = this.body(u);
    this.fx({ type: 'impact', delay: 0.05, x: b.x, y: b.y, size: 60 });
    this.fx({ type: 'ring', delay: 0.05, x: b.x, y: b.y - 10, r: 50, color: s.color, width: 6, alpha: 0.9, life: 0.35 });
    this.heroAttack(u, { mul: A.mul, noTouch: true });
  },

  skill_hakkei(s, hero) {
    const A = this.B.runSkills.active.hakkei;
    const u = this.facingEnemy();
    const [dx, dy] = this.heroFacing();
    const b = this.body(u);
    this.fx({ type: 'ring', x: b.x, y: b.y - 10, r: 70, color: s.color, width: 8, alpha: 0.9, life: 0.4 });
    this.heroAttack(u, { mul: A.mul, noTouch: true });
    if (this.exp.units.includes(u) && u.hp > 0) {
      this.pushEnemy(u, dx, dy, A.push);
      this.skillStun(u, A.stun, 0.2, 'ふらっ');
    }
  },

  skill_barrage(s, hero) {
    const A = this.B.runSkills.active.barrage;
    const u = this.facingEnemy();
    for (let i = 0; i < A.hits; i++) {
      if (!this.exp.units.includes(u) || u.hp <= 0) break;
      const r = this.heroAttack(u, { mul: A.mul, noTouch: i > 0 });   // 触れてしまうかは、最初の 1 発だけ
      if (r?.touched) break;
    }
  },

  skill_kiai(s, hero, hb) {
    const A = this.B.runSkills.active.kiai;
    this.clearHeroStatuses();
    this.buffs.add('kiai', A.turns + 1);
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['star', 'dot'], colors: ['#ffe066', '#ffffff'], count: 20, speed: [80, 200], size: [3, 7], life: 0.6 });
    this.emit('se', { id: 'buffGain' });
  },

  // ---- 槍 ----
  skill_sweep(s, hero, hb) {
    const A = this.B.runSkills.active.sweep;
    const [dx, dy] = this.heroFacing();
    this.emit('anim', { unit: hero, tag: 'attack_side' });
    this.fx({ type: 'ring', x: hb.x + dx * 40, y: hb.y - 10 + dy * 30, r: 90, squash: 0.6, color: s.color, width: 7, alpha: 0.85, life: 0.4 });
    this.emit('se', { id: 'slash', gain: 1 });
    for (const u of this.enemiesOn(this.sweepTiles())) {
      const b = this.body(u);
      this.fx({ type: 'slash', x: b.x, y: b.y, dx, dy });
      this.skillHit(u, this.weaponSkillDmg(A.mul), 0.1, s.color);
    }
  },

  skill_thrust(s, hero, hb) {
    const A = this.B.runSkills.active.thrust;
    const [dx, dy] = this.heroFacing();
    this.emit('anim', { unit: hero, tag: 'attack_side' });
    const tiles = this.lineTiles(dx, dy, A.len);
    const end = tiles[tiles.length - 1];
    if (end) {
      const eb = this.body({ tx: end.tx, ty: end.ty, fromX: end.tx, fromY: end.ty });
      this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 20 }, to: { x: eb.x ?? hb.x, y: (eb.y ?? hb.y) - 20 }, shapes: ['dot', 'star'], colors: [s.color, '#ffffff'], count: 14, size: [3, 6], life: 0.25 });
    }
    this.emit('se', { id: 'slash', gain: 1 });
    this.lineEnemies(dx, dy, A.len).forEach((u, i) => this.skillHit(u, this.weaponSkillDmg(A.mul), 0.1 + i * 0.05, s.color));
  },

  skill_vault(s, hero, hb) {
    const cell = this.vaultCell();
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 10, shapes: ['dot', 'star'], colors: [s.color, '#ffffff'], count: 14, speed: [50, 140], size: [3, 6], life: 0.5 });
    this.heroJumpTo(cell.x, cell.y);
    this.emit('se', { id: 'skillEvolve', gain: 0.5 });
  },

  skill_hedge(s, hero, hb) {
    const A = this.B.runSkills.active.hedge;
    this.buffs.add('hedge', A.turns + 1);
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 64, color: s.color, width: 5, alpha: 0.9, life: 0.6 });
    this.emit('se', { id: 'buffGain' });
  },

  /** 槍衾：敵のターンのあと、隣にいる子をすべて突く（exploration.finishHeroTurn から） */
  hedgeStrike() {
    if (!this.buffs.has('hedge') || this.bound || this.defeated) return 0;
    const A = this.B.runSkills.active.hedge;
    const near = this.enemiesAround(1);
    for (const u of near) {
      const b = this.body(u);
      this.fx({ type: 'slash', x: b.x, y: b.y, dx: Math.sign(u.tx - this.exp.hero.tx), dy: Math.sign(u.ty - this.exp.hero.ty) });
      this.skillHit(u, this.weaponSkillDmg(A.mul), 0.1, '#bfe6ff');
    }
    if (near.length) this.emit('se', { id: 'slash', gain: 0.7 });
    return near.length;
  },

  // ---- 弓 ----
  skill_pierceShot(s, hero, hb) {
    const A = this.B.runSkills.active.pierceShot;
    const [dx, dy] = this.heroFacing();
    this.emit('anim', { unit: hero, tag: 'attack_side' });
    this.emit('se', { id: 'bowShot', gain: 1 });
    this.lineEnemies(dx, dy, A.range).forEach((u, i) => {
      const b = this.body(u);
      this.fx({ type: 'flow', delay: i * 0.05, from: { x: hb.x, y: hb.y - 24 }, to: { x: b.x, y: b.y - 20 }, shapes: ['dot', 'star'], colors: [s.color, '#ffffff'], count: 12, size: [2, 5], life: 0.22 });
      this.skillHit(u, this.weaponSkillDmg(A.mul), 0.2 + i * 0.05, s.color);
    });
  },

  skill_backstep(s, hero, hb) {
    const A = this.B.runSkills.active.backstep;
    const [dx, dy] = this.heroFacing();
    const path = this.dashCells(-dx, -dy, A.dist);
    const last = path[path.length - 1];
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 10, shapes: ['dot'], colors: [s.color, '#ffffff'], count: 12, speed: [40, 120], size: [3, 6], life: 0.4 });
    this.heroJumpTo(last.x, last.y);
    hero.setDir?.(dx, dy);   // 向きはそのまま（射れる）
    this.emit('se', { id: 'tick', gain: 0.8 });
  },

  skill_spreadShot(s, hero, hb) {
    const A = this.B.runSkills.active.spreadShot;
    const [dx, dy] = this.heroFacing();
    this.emit('anim', { unit: hero, tag: 'attack_side' });
    this.emit('se', { id: 'bowShot', gain: 1 });
    [-1, 0, 1].forEach((k, i) => {
      const hit = this.lineTarget(...rotate(dx, dy, k), weaponRange(this.save, this.B));
      if (!hit) return;
      const b = this.body(hit.u);
      this.fx({ type: 'flow', delay: i * 0.04, from: { x: hb.x, y: hb.y - 24 }, to: { x: b.x, y: b.y - 20 }, shapes: ['dot', 'star'], colors: [s.color, '#ffffff'], count: 10, size: [2, 5], life: 0.22 });
      this.skillHit(hit.u, this.weaponSkillDmg(A.mul), 0.2 + i * 0.04, s.color);
    });
  },

  skill_pinShot(s, hero, hb) {
    const A = this.B.runSkills.active.pinShot;
    const [dx, dy] = this.heroFacing();
    const hit = this.lineTarget(dx, dy, weaponRange(this.save, this.B));
    const b = this.body(hit.u);
    this.emit('anim', { unit: hero, tag: 'attack_side' });
    this.emit('se', { id: 'bowShot', gain: 1 });
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 24 }, to: { x: b.x, y: b.y - 20 }, shapes: ['dot', 'star'], colors: [s.color, '#ffffff'], count: 12, size: [2, 5], life: 0.22 });
    this.fx({ type: 'ring', delay: 0.25, x: b.x, y: b.y + 30, r: 30, squash: 0.4, color: '#2a1f40', width: 6, alpha: 0.8, life: 0.8 });
    this.bonds?.interrupt?.(hit.u);
    this.skillStun(hit.u, A.stun, 0.3, '影を縫われた');
    this.skillHit(hit.u, this.weaponSkillDmg(A.mul), 0.25, s.color);
  },

  // ---- 杖 ----
  skill_flamePillar(s, hero, hb) {
    const A = this.B.runSkills.active.flamePillar;
    const c = this.nearestEnemy(A.range);
    const cx = c.tx;
    const cy = c.ty;
    this.emit('se', { id: 'staffShot', gain: 1 });
    const tiles = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => ({ x: cx + x, y: cy + y }));
    for (const t of tiles) {
      const b = this.body({ tx: t.x, ty: t.y, fromX: t.x, fromY: t.y });
      if (b?.x === undefined) continue;
      this.fx({ type: 'burst', delay: 0.15, x: b.x, y: b.y - 10, shapes: ['dot', 'heart'], colors: ['#ff9a6b', '#ffd36b', '#ff4fa3'], count: 10, speed: [60, 160], size: [3, 7], life: 0.6, gravity: -120 });
    }
    this.enemiesOn(tiles).forEach((u, i) => this.skillHit(u, this.weaponSkillDmg(A.mul), 0.25 + i * 0.04, s.color));
  },

  skill_holyChain(s, hero, hb) {
    const A = this.B.runSkills.active.holyChain;
    const u = this.nearestEnemy(A.range);
    const b = this.body(u);
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 30 }, to: { x: b.x, y: b.y - 20 }, shapes: ['star', 'dot'], colors: ['#fff0a0', '#ffffff'], count: 16, size: [3, 6], life: 0.35, glow: true });
    this.fx({ type: 'ring', delay: 0.3, x: b.x, y: b.y - 10, r: 40, color: '#fff0a0', width: 5, alpha: 0.9, life: 0.8 });
    this.emit('se', { id: 'holyChime', gain: 0.8 });
    this.bonds?.interrupt?.(u);
    this.skillStun(u, A.stun, 0.35, '縛られた');
  },

  skill_meditate(s, hero, hb) {
    const A = this.B.runSkills.active.meditate;
    this.fx({ type: 'sparkle', x: hb.x, y: hb.y });
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 56, color: s.color, width: 4, alpha: 0.8, life: 0.6 });
    this.emit('se', { id: 'buffGain' });
    this.heroMpGain(this.hs.maxMp * A.mpRate);
  },

  skill_purgeLight(s, hero, hb) {
    const A = this.B.runSkills.active.purgeLight;
    this.clearHeroStatuses();
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 200, color: '#ffffff', width: 10, alpha: 0.9, life: 0.6 });
    this.emit('se', { id: 'holyChime', gain: 1 });
    this.visibleEnemies().forEach((u, i) => this.skillHit(u, this.weaponSkillDmg(A.mul), 0.2 + i * 0.05, s.color));
  }
};
