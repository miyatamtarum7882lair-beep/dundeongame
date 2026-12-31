// File: src/battle/combatWeaponSkills.js
// Combat のメソッド群：武器技（data/weapons.js の WEAPON_SKILLS。固有技・範囲技の 2 つ）と、動きのスキル（汎用スキルの跳躍・飛び退き・入れ替わり・駆け抜け）。
//   heroSkill(id) から skill_<id>(s, hero, hb, hy) が呼ばれる。使えないときの理由は weaponSkillBlocked(id)。
//   威力は「攻撃力 × mul」（battle/heroBonus.js の attackPower）。数値は this.skillA(id)（balance.js の runSkills.active ＋ レベル）
//   2026-11-24：武器技は冒険中に Lv1→5 まで上がる。stun（ひるませる）・push（押し返す）などは、レベルで増える（切り捨てなので、Lv3・Lv5 で増える）
import { attackPower, weaponRange } from './heroBonus.js';
import { canStep, chebyshev, AROUND8, RING8 } from '../dungeon/gridMath.js';
import { climbOk } from '../dungeon/levels.js';

function rotate(dx, dy, k) {
  const i = RING8.findIndex(([x, y]) => x === dx && y === dy);
  if (i < 0) return [dx, dy];
  return RING8[(i + k + 8) % 8];
}

/** 前 3 マス（正面と、その両隣）の向き */
function front3(dx, dy) {
  if (dx && dy) return [[dx, dy], [dx, 0], [0, dy]];
  if (dx) return [[dx, dy], [dx, -1], [dx, 1]];
  return [[dx, dy], [-1, dy], [1, dy]];
}

/** 拡散矢の向き（正面と、左右 side 本ずつ） */
function spreadDirs(dx, dy, side) {
  const out = [];
  for (let k = -side; k <= side; k++) out.push(rotate(dx, dy, k));
  return out;
}

export const weaponSkillMethods = {
  /** 武器技の威力（攻撃力 × mul × 装備・集中 × 揺らぎ）。受ける側の硬さは skillHit が掛ける */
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
      if (!climbOk(this.exp.map, x, y, x + dx, y + dy)) break;   // 2026-12-12：段差の上へは、駆け上がれない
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

  /** 向いているほうの、となりのマスの、体のまん中 */
  frontPoint(dx, dy) {
    const { tx, ty } = this.exp.hero, x = tx + dx, y = ty + dy;
    return this.body({ tx: x, ty: y, fromX: x, fromY: y });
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

  /** 炎の柱のマス（十字。wide があれば 3×3 も） */
  pillarTiles(cx, cy, wide) {
    const pts = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
    if (wide >= 1) pts.push([1, 1], [1, -1], [-1, 1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]);
    return pts.map(([x, y]) => ({ x: cx + x, y: cy + y }));
  },

  /** 使えないなら、その理由（使えるなら null）。ここのスキルでなければ undefined */
  weaponSkillBlocked(id) {
    const [dx, dy] = this.heroFacing();
    const A = () => this.skillA(id);
    switch (id) {
      case 'lunge': return this.dashCells(dx, dy, A().steps).length || this.enemiesOn(front3(dx, dy).map(([x, y]) => ({ x: this.exp.hero.tx + x, y: this.exp.hero.ty + y }))).length ? null : '踏み込めない';
      case 'whirl': return this.enemiesAround(1).length ? null : '隣に敵がいない';
      case 'seiken':
      case 'hakkei': return this.facingEnemy() ? null : '正面に敵がいない（向きを変えてから）';
      case 'sweep': return this.enemiesOn(this.sweepTiles()).length ? null : '払える所に敵がいない';
      case 'thrust': return this.lineEnemies(dx, dy, A().len).length ? null : '向いている方向に敵がいない';
      case 'pierceShot': return this.lineEnemies(dx, dy, A().range).length ? null : '向いている方向に敵がいない';
      case 'spreadShot': return spreadDirs(dx, dy, A().side).some(([x, y]) => this.lineTarget(x, y, weaponRange(this.save, this.B))) ? null : '射られる所に敵がいない';
      case 'flamePillar': return this.nearestEnemy(A().range) ? null : '届くところに、見えている敵がいない';
      case 'purgeLight': return this.visibleEnemies().length ? null : '見えている敵がいない';
      // 動きのスキル（汎用）
      case 'vault': return this.vaultCell() ? null : '跳べる場所がない';
      case 'backstep': return this.dashCells(-dx, -dy, A().dist).length ? null : 'うしろに下がれない';
      case 'sprint': return this.dashCells(dx, dy, A().dist).length >= 2 ? null : '走れる道がない';
      case 'swap': return this.swapTarget() ? null : '届くところに、入れ替われる子がいない';
      default: return undefined;
    }
  },

  /** 武器技のおまけ：押し返す（push）・ひるませる（stun）。レベルで増える */
  techExtra(u, A, dx, dy, delay = 0.2) {
    if (!u || u.hp <= 0 || !this.exp.units.includes(u)) return;
    if ((A.push ?? 0) >= 1) this.pushEnemy(u, dx, dy, Math.floor(A.push));
    if ((A.stun ?? 0) >= 1) {
      this.bonds?.interrupt?.(u);
      this.skillStun(u, Math.floor(A.stun), delay, 'ふらっ');
    }
  },

  // ---- 剣 ----
  /** 固有技：踏み込み斬り */
  skill_lunge(s, hero) {
    const A = this.skillA('lunge');
    const [dx, dy] = this.heroFacing();
    const hb0 = this.body(hero);
    const path = this.dashCells(dx, dy, A.steps);
    if (path.length) {
      const last = path[path.length - 1];
      this.fx({ type: 'burst', x: hb0.x, y: hb0.y - 10, shapes: ['dot'], colors: ['#ffe066', '#ffffff'], count: 12, speed: [40, 120], size: [3, 6], life: 0.4 });
      this.heroJumpTo(last.x, last.y);
    }
    const { out, hit } = this.swingTimes(path.length ? this.B.heroSwing.dash : 0);   // 踏み込んで、着くころに振る
    this.swingPose(dx, dy, out);
    this.emit('se', { id: 'slash', gain: 1, delay: out });
    this.blade({ at: out, to: this.frontPoint(dx, dy), dx, dy, look: 'finish', shape: 'great' });   // 前の 3 マスを、ひと振りで
    for (const u of this.enemiesOn(front3(dx, dy).map(([x, y]) => ({ x: hero.tx + x, y: hero.ty + y })))) {
      this.skillHit(u, this.weaponSkillDmg(A.mul), hit, s.color);
      this.techExtra(u, A, Math.sign(u.tx - hero.tx), Math.sign(u.ty - hero.ty));
    }
  },

  /** 範囲技：旋風斬り（まわり 8 マス） */
  skill_whirl(s, hero, hb) {
    const A = this.skillA('whirl');
    const { out, hit } = this.swingTimes();
    this.swingPose();
    this.blade({ at: out, to: hb, dx: hero.dir.dx, dy: hero.dir.dy, shape: 'whirl' });   // まわりを 1 周する刃（2026-12-31。前は、丸い輪）
    this.emit('se', { id: 'slash', delay: out });
    for (const [dx, dy] of AROUND8) {
      const u = this.exp.unitAt(hero.tx + dx, hero.ty + dy);
      if (u?.kind !== 'enemy' || u.hp <= 0) continue;
      this.skillHit(u, this.weaponSkillDmg(A.mul), hit, s.color);
      this.techExtra(u, A, dx, dy);
    }
  },

  // ---- 拳 ----
  /** 固有技：正拳（触れてしまわない） */
  skill_seiken(s, hero) {
    const A = this.skillA('seiken');
    const u = this.facingEnemy();
    const [dx, dy] = this.heroFacing();
    const b = this.body(u);
    const { hit } = this.swingTimes();
    this.fx({ type: 'impact', delay: hit, x: b.x, y: b.y, size: 60 });
    this.fx({ type: 'ring', delay: hit, x: b.x, y: b.y - 10, r: 50, color: s.color, width: 6, alpha: 0.9, life: 0.35 });
    this.heroAttack(u, { mul: A.mul, noTouch: true });
    this.techExtra(u, A, dx, dy);
  },

  /** 2 つ目の技：発勁（吹き飛ばして、ひるませる） */
  skill_hakkei(s, hero) {
    const A = this.skillA('hakkei');
    const u = this.facingEnemy();
    const [dx, dy] = this.heroFacing();
    const b = this.body(u);
    this.fx({ type: 'ring', delay: this.swingTimes().hit, x: b.x, y: b.y - 10, r: 70, color: s.color, width: 8, alpha: 0.9, life: 0.4 });
    this.heroAttack(u, { mul: A.mul, noTouch: true });
    this.techExtra(u, A, dx, dy);
  },

  // ---- 槍 ----
  /** 固有技：突進突き（直線を貫く） */
  skill_thrust(s, hero, hb) {
    const A = this.skillA('thrust');
    const [dx, dy] = this.heroFacing();
    const { out, hit } = this.swingTimes();
    this.swingPose();
    const tiles = this.lineTiles(dx, dy, A.len);
    const end = tiles[tiles.length - 1];
    if (end) {
      const eb = this.body({ tx: end.tx, ty: end.ty, fromX: end.tx, fromY: end.ty });
      this.fx({ type: 'flow', delay: out, from: { x: hb.x, y: hb.y - 20 }, to: { x: eb.x ?? hb.x, y: (eb.y ?? hb.y) - 20 }, shapes: ['dot', 'star'], colors: [s.color, '#ffffff'], count: 14, size: [3, 6], life: 0.25 });
      if (eb.x !== undefined) this.blade({ at: out, to: eb, dx, dy, look: 'spear', size: 1.8 });
    }
    this.emit('se', { id: 'slash', gain: 1, delay: out });
    this.lineEnemies(dx, dy, A.len).forEach((u, i) => {
      this.skillHit(u, this.weaponSkillDmg(A.mul), hit + i * 0.05, s.color);
      this.techExtra(u, A, dx, dy);
    });
  },

  /** 範囲技：薙ぎ払い（前 3 マス ＋ その先の 3 マス） */
  skill_sweep(s, hero, hb) {
    const A = this.skillA('sweep');
    const [dx, dy] = this.heroFacing();
    const { out, hit } = this.swingTimes();
    this.swingPose();
    this.blade({ at: out, to: this.frontPoint(dx, dy), dx, dy, look: 'spear', shape: 'wide' });
    this.emit('se', { id: 'slash', gain: 1, delay: out });
    for (const u of this.enemiesOn(this.sweepTiles())) {
      this.skillHit(u, this.weaponSkillDmg(A.mul), hit, s.color);
      this.techExtra(u, A, Math.sign(u.tx - hero.tx), Math.sign(u.ty - hero.ty));
    }
  },

  // ---- 弓 ----
  /** 固有技：貫通矢 */
  skill_pierceShot(s, hero, hb) {
    const A = this.skillA('pierceShot');
    const [dx, dy] = this.heroFacing();
    const { out, shot } = this.swingTimes();
    this.swingPose();
    this.emit('se', { id: 'bowShot', gain: 1, delay: out });
    this.lineEnemies(dx, dy, A.range).forEach((u, i) => {
      const b = this.body(u);
      this.fx({ type: 'flow', delay: out + i * 0.05, from: { x: hb.x, y: hb.y - 24 }, to: { x: b.x, y: b.y - 20 }, shapes: ['dot', 'star'], colors: [s.color, '#ffffff'], count: 12, size: [2, 5], life: 0.22 });
      this.skillHit(u, this.weaponSkillDmg(A.mul), shot + i * 0.05, s.color);
      this.techExtra(u, A, dx, dy, shot + 0.1);
    });
  },

  /** 範囲技：拡散矢（正面と、左右 side 本ずつ。Lv3 で 5 方向、Lv5 で 7 方向） */
  skill_spreadShot(s, hero, hb) {
    const A = this.skillA('spreadShot');
    const [dx, dy] = this.heroFacing();
    const { out, shot } = this.swingTimes();
    this.swingPose();
    this.emit('se', { id: 'bowShot', gain: 1, delay: out });
    spreadDirs(dx, dy, A.side).forEach(([x, y], i) => {
      const hit = this.lineTarget(x, y, weaponRange(this.save, this.B));
      if (!hit) return;
      const b = this.body(hit.u);
      this.fx({ type: 'flow', delay: out + i * 0.04, from: { x: hb.x, y: hb.y - 24 }, to: { x: b.x, y: b.y - 20 }, shapes: ['dot', 'star'], colors: [s.color, '#ffffff'], count: 10, size: [2, 5], life: 0.22 });
      this.skillHit(hit.u, this.weaponSkillDmg(A.mul), shot + i * 0.04, s.color);
    });
  },

  // ---- 杖 ----
  /** 固有技：炎の柱（いちばん近い子を中心に十字。Lv5 で広がる） */
  skill_flamePillar(s, hero, hb) {
    const A = this.skillA('flamePillar');
    const c = this.nearestEnemy(A.range);
    this.emit('se', { id: 'staffShot', gain: 1 });
    const tiles = this.pillarTiles(c.tx, c.ty, A.wide ?? 0);
    for (const t of tiles) {
      const b = this.body({ tx: t.x, ty: t.y, fromX: t.x, fromY: t.y });
      if (b?.x === undefined) continue;
      this.fx({ type: 'burst', delay: 0.15, x: b.x, y: b.y - 10, shapes: ['dot', 'heart'], colors: ['#ff9a6b', '#ffd36b', '#ff4fa3'], count: 10, speed: [60, 160], size: [3, 7], life: 0.6, gravity: -120 });
    }
    this.enemiesOn(tiles).forEach((u, i) => this.skillHit(u, this.weaponSkillDmg(A.mul), 0.25 + i * 0.04, s.color));
  },

  /** 範囲技：浄化の光（見えている子すべて ＋ 自分の状態異常を消す） */
  skill_purgeLight(s, hero, hb) {
    const A = this.skillA('purgeLight');
    this.clearHeroStatuses();
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 200, color: '#ffffff', width: 10, alpha: 0.9, life: 0.6 });
    this.emit('se', { id: 'holyChime', gain: 1 });
    this.visibleEnemies().forEach((u, i) => {
      this.skillHit(u, this.weaponSkillDmg(A.mul), 0.2 + i * 0.05, s.color);
      this.techExtra(u, A, 0, 0, 0.3);
    });
  },

  clearHeroStatuses() {
    this.conditions.clearStatuses();
  },

  // ---- 動きのスキル（汎用） ----
  /** 跳躍の着地点（向いている方向へ dist マス先。間に敵がいても越えられる。先がふさがっていれば、手前に） */
  vaultCell() {
    const hero = this.exp.hero;
    const [dx, dy] = this.heroFacing();
    const n = this.skillA('vault').dist;
    let x = hero.tx;
    let y = hero.ty;
    let best = null;
    for (let i = 0; i < n; i++) {
      if (!canStep(this.exp.walk, x, y, dx, dy)) break;
      if (!climbOk(this.exp.map, x, y, x + dx, y + dy)) break;   // 2026-12-12：段差の上へは、跳び上がれない
      x += dx;
      y += dy;
      if (!this.exp.unitAt(x, y) && i >= 1) best = { x, y };
    }
    return best;
  },

  skill_vault(s, hero, hb) {
    const cell = this.vaultCell();
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 10, shapes: ['dot', 'star'], colors: [s.color, '#ffffff'], count: 14, speed: [50, 140], size: [3, 6], life: 0.5 });
    this.heroJumpTo(cell.x, cell.y);
  },

  skill_backstep(s, hero, hb) {
    const A = this.skillA('backstep');
    const [dx, dy] = this.heroFacing();
    const path = this.dashCells(-dx, -dy, A.dist);
    const last = path[path.length - 1];
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 10, shapes: ['dot'], colors: [s.color, '#ffffff'], count: 12, speed: [40, 120], size: [3, 6], life: 0.4 });
    this.heroJumpTo(last.x, last.y);
    hero.setDir?.(dx, dy);   // 向きはそのまま
  },

  /** 駆け抜け：向いている方向へ、まっすぐ最大 dist マス走る（敵の手前で止まる） */
  skill_sprint(s, hero, hb) {
    const A = this.skillA('sprint');
    const [dx, dy] = this.heroFacing();
    const path = this.dashCells(dx, dy, A.dist);
    const last = path[path.length - 1];
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 10 }, to: { x: hb.x - dx * 60, y: hb.y - 10 - dy * 40 }, shapes: ['dot'], colors: [s.color, '#ffffff'], count: 14, size: [3, 6], life: 0.4 });
    this.heroJumpTo(last.x, last.y);
  },

  /** 入れ替わりの相手（range マス以内の、見えている、いちばん近い子。動かせない子は除く） */
  swapTarget() {
    const A = this.skillA('swap');
    const hero = this.exp.hero;
    let best = null;
    for (const u of this.visibleEnemies()) {
      if (u.caged || u.teaSeat || u.npcHold || u.immobile) continue;
      const d = chebyshev(u.tx, u.ty, hero.tx, hero.ty);
      if (d <= A.range && (!best || d < best.d)) best = { u, d };
    }
    return best?.u ?? null;
  },

  /** 入れ替わり：その子と場所を入れ替える。入れ替わった子は、stun ターン戸惑う */
  skill_swap(s, hero, hb) {
    const A = this.skillA('swap');
    const u = this.swapTarget();
    const ub = this.body(u);
    const hx = hero.tx;
    const hy = hero.ty;
    const ux = u.tx;
    const uy = u.ty;
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 20 }, to: { x: ub.x, y: ub.y - 20 }, shapes: ['star', 'dot'], colors: [s.color, '#ffffff'], count: 12, size: [3, 6], life: 0.35, glow: true });
    this.fx({ type: 'flow', from: { x: ub.x, y: ub.y - 20 }, to: { x: hb.x, y: hb.y - 20 }, shapes: ['heart', 'dot'], colors: ['#ff9bd0', '#ffffff'], count: 10, size: [3, 6], life: 0.35 });
    u.tx = -999;   // いったんどかす（unitAt に引っかからないように）
    this.heroJumpTo(ux, uy);
    u.tx = ux;
    u.moveTo(hx, hy);
    this.domainShoved(u);
    u.intent = null;
    u.pendingSkill = null;
    this.bonds?.interrupt?.(u);
    if ((A.stun ?? 0) >= 1) this.skillStun(u, Math.floor(A.stun), 0.3, 'あれっ？');
  }
};
