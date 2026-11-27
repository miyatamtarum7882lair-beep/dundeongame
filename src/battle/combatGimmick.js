// File: src/battle/combatGimmick.js
// Combat のメソッド群：強敵（第5弾・data/skillsWave9.js）の仕掛け。数値は balance.js の gimmick。
//   結界（barrier）  主人公だけを通さないマス。ぶつかると叩いて壊せる（exploration.doMove）。exp.barriers
//   場・罠・投げキッス（zone / trap / missile）  exp.hazards。場は中にいるあいだ毎ターン、罠は踏むと、投げキッスは 1 マスずつ追ってくる
//   分身（decoy）    HP の無い偽物。どの攻撃でも消える。本体には目印（tell）。本体が倒れると消える
//   しーっ（silence）しばらく、敵の予告が見えない（main.js が予告を描かない）
//   入れ替え・リボン・守り・封印・双子（ステレオ・入れ替わり・起こしあい）
import { chebyshev } from '../dungeon/gridMath.js';
import { SKILL_DEFS } from '../data/skills.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { ENEMY_DIALOGUE } from '../data/enemyDialogue.js';
import { enemyLevelDrainMul as lvMul } from './drainLevel.js';
import { drainTakenMul } from './heroBonus.js';
import { TILE, DECO } from '../dungeon/generate.js';

const DIRS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const pickLine = (list) => (Array.isArray(list) ? list[Math.floor(Math.random() * list.length)] : list) ?? null;

export const gimmickMethods = {
  // ---------- 状態 ----------
  /** 階の始め：仕掛けを片づける */
  resetGimmicks() {
    if (this.exp) {
      this.exp.barriers = [];
      this.exp.hazards = [];
    }
    this.silenceTurns = 0;
    this.sigReset?.();   // 看板の攻め：予告・地形・宣言
  },

  barriers() {
    return this.exp?.barriers ?? (this.exp ? (this.exp.barriers = []) : []);
  },

  hazards() {
    return this.exp?.hazards ?? (this.exp ? (this.exp.hazards = []) : []);
  },

  /** 双子の片割れ（生きていれば） */
  twinOf(e) {
    if (e?.twinId == null) return null;
    return this.exp.units.find((u) => u.id === e.twinId && u.kind === 'enemy' && u.hp > 0) ?? null;
  },

  decoysOf(e) {
    return this.exp.units.filter((u) => u.kind === 'enemy' && u.decoyOf === e.id && u.hp > 0);
  },

  gimmickLine(e, skillId, key = 'use') {
    return pickLine(ENEMY_DIALOGUE[e.speciesId]?.skillLines?.[skillId]?.[key]);
  },

  // ---------- 技の選び方 ----------
  /** この技を、いま選べないか（仕掛けの連発・分身の仕掛け・相方のいない双子技） */
  gimmickSkillBlocked(e, skillId) {
    const def = SKILL_DEFS[skillId];
    if (!def) return false;
    if (!def.setup) return false;
    if (e.decoyOf != null) return true;   // 分身は、仕掛けを使わない
    if ((e.gimmickCd?.[skillId] ?? -1) > this.exp.turnCount) return true;
    const turn = this.exp.turnCount;
    for (const s of Array.isArray(def.setup) ? def.setup : [def.setup]) {
      switch (s.kind) {
        case 'decoy':
          if (this.decoysOf(e).length) return true;
          break;
        case 'shield':
          if ((e.shield?.until ?? -1) >= turn) return true;
          break;
        default:
          if (this.sigSetupBlocked?.(e, s)) return true;   // 看板の攻め（combatSignature.js）
          break;
      }
    }
    return false;
  },

  // ---------- 仕掛けを置く ----------
  /** 仕掛けの技を使う（useSkill から）。当てて吸う技の流れには乗らない */
  castSetup(e, skillId) {
    const def = SKILL_DEFS[skillId];
    const hero = this.exp.hero;
    const th = this.theme(e);
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    this.emit('anim', { unit: e, tag: def.motion ?? 'skill_sexyPose' });
    this.emit('se', { id: def.se ?? 'warning', tx: e.tx, ty: e.ty });
    this.emitSkillName(e, skillId, 0.9);
    const eb = this.body(e);
    this.fx({ type: 'swirl', x: eb.x, y: eb.y - 14, shapes: ['heart', 'heartLine', 'star'], colors: [th.main, th.glow, th.accent], count: 14, r0: 20, r1: 90, turns: 0.8, life: 0.8, size: [4, 8], glow: true });
    let ok = false;
    for (const s of Array.isArray(def.setup) ? def.setup : [def.setup]) {
      try {
        ok = this.applySetup(e, s, skillId) || ok;
      } catch (err) {
        console.warn('setup failed', skillId, err);
      }
    }
    this.girlHook?.('setupCast', e, skillId, ok);   // 女の子ごとのしくみ（見せつけの延長・舞台 など）
    (e.gimmickCd ??= {})[skillId] = this.exp.turnCount + (this.B.skills[skillId]?.cooldown ?? 6);
    const line = ok ? this.gimmickLine(e, skillId) : null;
    if (line && this.exp.map.isVisible?.(e.tx, e.ty)) this.later(0.3, () => this.speak(e, line));
    if (!ok) this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 30, text: 'あれ……？', color: th.glow, size: 18 });
    this.emit('log', ok ? 'gimmickSet' : 'gimmickFailed', { name: e.name, skill: this.skillLabel(skillId, e) });
    this.actedThisTurn = true;
    this.exp.refresh?.();
    this.emit('persist');
  },

  applySetup(e, s, skillId) {
    switch (s.kind) {
      case 'decoy': return this.spawnDecoys(e, s) > 0;
      case 'shield': {
        e.shield = { mul: s.mul, until: this.exp.turnCount + s.turns };
        const b = this.body(e);
        this.fx({ type: 'ring', x: b.x, y: b.y - 20, r: 64, color: this.theme(e).main, width: 6, alpha: 0.85, life: 0.9 });
        this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 46, text: `${s.label ?? '守り'}（HP ×${(1 / s.mul).toFixed(1)}）`, color: this.theme(e).main, size: 18, life: 1.6 });
        return true;
      }
      case 'sealRelic': {
        // 2026-11-24：レリック封印の一時状態は、作り直しでまとめた（付かない）。今の女の子は使っていない
        return false;
      }
      case 'status':
        this.handleEvents(this.conditions.addStatus(s.id, s.turns), e, skillId);
        return true;
      case 'hop': return this.hopWithImages(e, s) > 0;
      default:
        return this.sigSetup?.(e, s, skillId) ?? false;   // 看板の攻め（combatSignature.js）・強敵・第6弾（combatWave10.js）
    }
  },

  // ---------- 結界 ----------

  /** 大娼館のお代：果てるたびに、持っているお金のいくらか（combatClimax から） */
  brothelClimaxFee() {
    const S = this.B.stages?.[this.save.currentRun.stageId];
    if (!S?.climaxFee || !this.exp?.brothel) return 0;
    const run = this.save.currentRun;
    const fee = Math.floor((run.gold ?? 0) * S.climaxFee);
    if (fee <= 0) return 0;
    run.gold -= fee;
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'damage', delay: 0.6, x: hb.x, y: this.head(this.exp.hero).y - 60, text: `お代 -${fee}G`, style: 'mp', big: true });
    this.later(0.8, () => this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 100, text: 'お代は、いただきますね♡', color: '#ff6fae', size: 22 }));
    this.emit('log', 'climaxFee', { amount: fee });
    return fee;
  },

  barrierAt(x, y) {
    return this.barriers().find((b) => b.x === x && b.y === y) ?? null;
  },

  /** 主人公が結界にぶつかった：叩いて、ひびを入れる（壊れたら消える） */
  hitBarrier(x, y) {
    const b = this.barrierAt(x, y);
    if (!b) return false;
    b.hp -= 1;
    const p = this.body({ tx: x, ty: y });
    this.emit('anim', { unit: this.exp.hero, tag: 'attack_side' });
    this.emit('se', { id: 'thud', tx: x, ty: y });
    this.fx({ type: 'impact', x: p.x, y: p.y - 10, size: 40, color: b.color });
    if (b.hp <= 0) {
      this.exp.barriers = this.barriers().filter((o) => o !== b);
      if (b.latticeRoom != null) this.exp.onLatticeBroken?.(b.latticeRoom);   // 格子見世：中の子が出てくる
      this.fx({ type: 'burst', x: p.x, y: p.y - 10, shapes: ['heartLine', 'heart', 'dot'], colors: [b.color, '#ffffff', b.sub], count: 18, speed: [80, 220], size: [4, 9], life: 0.7 });
      this.fx({ type: 'callout', x: p.x, y: p.y - 60, text: 'パリンッ', color: '#ffffff', size: 22 });
      this.emit('log', 'barrierBroken', {});
    } else {
      this.fx({ type: 'callout', x: p.x, y: p.y - 60, text: `ピシッ（あと ${b.hp}）`, color: '#ffd6ec', size: 18 });
    }
    this.actedThisTurn = true;
    return true;
  },

  // ---------- 分身 ----------
  freeTilesAround(cx, cy, rMin, rMax, avoidHero = true) {
    const out = [];
    const hero = this.exp.hero;
    for (let r = rMin; r <= rMax; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = cx + dx;
          const y = cy + dy;
          if (!this.exp.map.isWalkable(x, y) || this.exp.unitAt(x, y)) continue;
          if (avoidHero && x === hero.tx && y === hero.ty) continue;
          if (this.barrierAt(x, y)) continue;
          out.push({ x, y });
        }
      }
    }
    return out;
  },

  spawnDecoys(e, s) {
    const hero = this.exp.hero;
    let cells;
    if (s.place === 'aroundHero') cells = this.freeTilesAround(hero.tx, hero.ty, 1, 2);
    else if (s.place === 'behindHero') {
      const d = hero.dir ?? { dx: 0, dy: 1 };
      cells = [{ x: hero.tx - d.dx, y: hero.ty - d.dy }].filter((c) => this.exp.map.isWalkable(c.x, c.y) && !this.exp.unitAt(c.x, c.y));
      if (!cells.length) cells = this.freeTilesAround(hero.tx, hero.ty, 1, 1);
    } else if (s.cellsOverride) cells = s.cellsOverride;
    else cells = this.freeTilesAround(e.tx, e.ty, 1, 2);
    // 近いマスから（主人公のまわりは、ぐるりと散らす）
    if (s.place !== 'aroundHero') cells.sort((a, b) => chebyshev(a.x, a.y, e.tx, e.ty) - chebyshev(b.x, b.y, e.tx, e.ty));
    else cells.sort(() => Math.random() - 0.5);
    const th = this.theme(e);
    let n = 0;
    this.exp.noTwin = true;
    try {
      for (const c of cells) {
        if (n >= s.n) break;
        const d = this.exp.spawnEnemy(e.speciesId, c.x, c.y, e.level);
        if (!d) continue;
        d.decoyOf = e.id;
        d.decoyUntil = this.exp.turnCount + s.turns;
        d.decoyLook = s.look ?? 'clone';
        d.name = e.name;
        d.maxHp = e.maxHp;
        d.hp = e.hp;
        d.lured = true;
        d.advancedSkillUnlocked = false;
        d.elite = null;
        d.toughMul = 1;
        d.twinId = null;
        d.setDir?.(hero.tx - d.tx, hero.ty - d.ty);
        const p = this.body(d);
        this.fx({ type: 'burst', delay: 0.05 * n, x: p.x, y: p.y - 30, shapes: ['heart', 'star', 'dot'], colors: [th.main, th.glow, '#ffffff'], count: 12, speed: [40, 140], size: [4, 8], life: 0.7, glow: true });
        n += 1;
      }
    } finally {
      this.exp.noTwin = false;
    }
    if (n > 0 && s.silent) {
      for (const d of this.decoysOf(e)) d.reflection = Boolean(s.reflection);
      return n;
    }
    if (n > 0) {
      e.decoyTell = s.tell ?? 'none';
      e.decoyShuffle = Boolean(s.shuffle);
      const hb = this.body(hero);
      const tellText = { puddle: '本物の足元には、水たまり', eyes: '本物は、目が紅く光っている', none: '本物は、どれ……？' }[e.decoyTell] ?? '';
      this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(hero).y - 80, text: `分身が ${n} 人！ ${tellText}`, color: th.main, size: 20, life: 2.0 });
      this.emit('log', 'decoysSpawned', { name: e.name, count: n });
      this.exp.refresh?.();
    }
    return n;
  },

  /** 跳んで背後へ。跳んだ跡に、残像を残す（舌出しバニー） */
  hopWithImages(e, s) {
    const from = { x: e.tx, y: e.ty };
    if (!this.blinkBehind(e)) return 0;
    // 跳ぶ前の場所とその隣に、残像
    const cells = [from, ...this.freeTilesAround(from.x, from.y, 1, 1)].filter((c) => this.exp.map.isWalkable(c.x, c.y) && !this.exp.unitAt(c.x, c.y));
    return this.spawnDecoys(e, { ...s, look: 'ghost', tell: 'none', place: 'fixed', cellsOverride: cells }) || 1;
  },

  /** 分身が叩かれた：消える（killEnemy から。消したら true） */
  decoyKilled(enemy, d = 0) {
    if (enemy.decoyOf == null) return false;
    const b = this.body(enemy);
    const owner = this.exp.units.find((u) => u.id === enemy.decoyOf);
    const th = owner ? this.theme(owner) : { main: '#ff9fd0', glow: '#ffffff' };
    this.fx({ type: 'burst', delay: d, x: b.x, y: b.y - 30, shapes: ['heartLine', 'dot', 'star'], colors: [th.main, '#ffffff', th.glow], count: 18, speed: [60, 200], size: [4, 8], life: 0.7 });
    this.fx({ type: 'callout', delay: d, x: b.x, y: this.head(enemy).y - 20, text: 'ざんねん、にせもの♡', color: th.main, size: 20 });
    this.emit('se', { id: 'bubblePop', tx: enemy.tx, ty: enemy.ty, delay: d });
    this.emit('log', 'decoyPopped', { name: enemy.name });
    const bound = this.bound;
    const wasBinding = bound?.binders?.some((x) => x.unit === enemy);
    this.exp.removeUnit(enemy);
    if (wasBinding && !bound.defeatShow) {
      bound.binders = bound.binders.filter((x) => x.unit !== enemy);
      if (!bound.binders.length) {
        this.fx({ type: 'callout', delay: d + 0.2, x: this.body(this.exp.hero).x, y: this.head(this.exp.hero).y - 80, text: '抱きついていた分身が、消えた……', color: th.main, size: 20, life: 1.6 });
        this.escapeBound('decoyGone');
      } else {
        this.refreshBoundRequirement?.();
        this.emit('boundChanged', { binders: bound.binders.map((x) => x.unit) });
      }
    }
    return true;
  },

  // ---------- 場 ----------

  zoneContains(z, x, y) {
    return chebyshev(z.cx, z.cy, x, y) <= z.r;
  },

  /** 主人公が入っている場（kind を指定すると、その種類だけ） */
  heroZones(kind = null) {
    const hero = this.exp.hero;
    return this.hazards().filter((h) => h.kind === 'zone' && (!kind || h.zone === kind) && this.zoneContains(h, hero.tx, hero.ty));
  },

  /** 主人公が、そのマスへ歩いた（exploration.doMove）。投げキッスを踏みつぶす・罠を踏む */
  heroSteppedGimmick() {
    // 2026-11-27：投げキッス・罠（第5・6弾の強敵）は無くなった。踏んで起きる仕掛けは、今は無い（呼ぶ側の互換のため残す）
  },

  /**
   * 仕掛けで吸う（場・罠・投げキッス）。MP が尽きたら、その子のシーンへ
   */
  gimmickDrain(owner, rate, attr = null, label = '') {
    if (!(rate > 0) || this.bound || this.solo || this.defeated) return 0;
    const { B, hs } = this;
    const lv = owner ? lvMul(owner.level, B) : 1;
    let mp = Math.round(B.battle.mpDrainBase * rate * lv * drainTakenMul(this.save, B) * this.weakDrainMul(attr) * this.conditions.mult('drainTaken') * this.wetMul());
    mp = Math.min(this.mpRoom(), this.afterglowCut(mp));
    const held = this.edgeHeldBy(owner);   // 焦らしの技のあいだ：その子の吸い上げでも果てさせない
    if (held) mp = Math.min(mp, this.edgeMpRoom());
    const hero = this.exp.hero;
    const hb = this.body(hero);
    if (mp > 0) {
      hs.mp -= mp;
      if (owner && this.exp.units.includes(owner)) {
        this.gainDrainExperience(owner, mp);
        const th = this.theme(owner);
        this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 30 }, to: this.head(owner), shapes: ['dot', 'heart'], colors: ['#c08bff', th.main], count: 8, life: 0.5, spanSec: 0.25, arc: 26, size: [3, 6], glow: true });
      }
      this.fx({ type: 'damage', delay: 0.15, x: hb.x, y: this.head(hero).y - 30, text: `MP -${mp}`, style: 'mp' });
      this.emit('drainPulse', { strength: 0.4 });
      this.emit('log', 'gimmickDrained', { label, amount: mp });
    }
    if (this.mpSpent() && !held) this.gimmickFinish(owner, label);
    return mp;
  },

  /** その子が、このターン焦らしの技を使っている（果てさせない） */
  edgeHeldBy(owner) {
    const h = this.edgeHold;
    return Boolean(owner && h && h.owner === owner.id && h.turn === this.exp.turnCount && !this.bound);
  },

  /** 仕掛けで MP が尽きた：仕掛けた子のシーン（見とれて果てる） */
  gimmickFinish(owner, label = '') {
    if (!owner || this.bound || this.solo || this.defeated || !this.exp.units.includes(owner)) return false;
    this.later(0.6, () => {
      if (this.bound || this.solo || this.defeated || !this.exp.units.includes(owner) || !this.mpSpent()) return;
      this.startSoloScene([owner], { skillName: label || null, kind: 'gaze' });
    });
    return true;
  },

  // ---------- 技の威力 ----------
  /** 濡れた床にいると、受ける吸い上げが重い */
  wetMul() {
    return this.heroZones('wet').length ? this.B.gimmick.zone.wet.drainMul : 1;
  },

  /** 技の威力に掛かる、仕掛けの倍率（useSkill から） */
  gimmickPowerMul(e, def, flags = {}) {
    const G = this.B.gimmick;
    let mul = 1;
    if (e.decoyOf != null) mul *= G.decoyPower;
    mul *= this.wetMul();
    mul *= this.synergyPowerMul?.(e, def, flags) ?? 1;
    mul *= this.sigPowerMul?.(e, def) ?? 1;   // 看板の攻め：舞台・寸止め・許し・余韻・合わせ技
    return mul;
  },

  /** 主人公の攻撃の倍率：ラブハート結界の中では、強く叩ける（閉じ込めた子を押し切れ） */
  heroGimmickAttackMul() {
    const hero = this.exp.hero;
    return this.barriers().some((b) => b.heartCage && chebyshev(b.x, b.y, hero.tx, hero.ty) <= 1) ? this.B.gimmick.heartCageAttackMul : 1;
  },

  /** 守りの硬さ（HP の倍率の逆数）。combatElite.toughMulOf から */
  gimmickShieldMul(u) {
    return u?.shield && u.shield.until >= this.exp.turnCount ? u.shield.mul : 1;
  },

  /** 技が当たったあと（applySkillEffects から）：飛びかかって着地する */
  gimmickAfterHit(pl) {
    const { e, def } = pl;
    if (def?.landAfter && this.exp.units.includes(e)) this.pullToward(e, true);
    this.synergyAfterHit?.(pl);   // 相乗効果：癖の上塗り・味比べ
    this.sigAfterHit?.(pl);   // 看板の攻め：寸止めの積もり・絶頂の宣言
  },

  /** 分身にダメージ：どんな一撃でも消える（onEnemyDamaged から） */
  gimmickDamaged(e, dmg) {
    if (e?.decoyOf != null && dmg > 0) e.hp = 0;
  },

  /** 敵が倒れた（killEnemy の最後）：分身・結界・場を片づけ、双子は起こしあう */
  gimmickOnKill(enemy) {
    for (const d of this.decoysOf(enemy)) this.decoyKilled(d, 0.2);
    this.exp.barriers = this.barriers().filter((b) => !(b.owner === enemy.id && b.untilOwnerDies));
    this.exp.hazards = this.hazards().filter((h) => !(h.owner === enemy.id && (h.follow || h.kind === 'zone')));
    this.synergyOnKill?.(enemy);   // 相乗効果：仇討ち・支えあい
    this.sigOnKill?.(enemy);   // 看板の攻め：その子の予告・地形・宣言を片づける
    this.girlHook?.('killed', enemy);   // 女の子ごとのしくみ
  },

  // ---------- ターンの終わり ----------
  /** 主人公のターンの終わり（combat.endTurn から）：仕掛けが進む */
  gimmickTurn() {
    const turn = this.exp.turnCount;
    const hero = this.exp.hero;
    const busy = Boolean(this.bound || this.solo || this.defeated);
    const alive = (id) => this.exp.units.some((u) => u.id === id && u.kind === 'enemy' && u.hp > 0);
    // 結界：時間で消える
    const bs = this.barriers();
    for (const b of bs) b.turns -= 1;
    this.exp.barriers = bs.filter((b) => b.turns > 0 && (!b.untilOwnerDies || alive(b.owner)));
    // 場・罠・投げキッス
    const keep = [];
    for (const h of this.hazards()) {
      h.turns -= 1;
      if (h.kind === 'zone') {
        const owner = this.exp.units.find((u) => u.id === h.owner && u.kind === 'enemy');
        if (h.follow) {
          if (!owner) continue;
          h.cx = owner.tx;
          h.cy = owner.ty;
        }
        if (!busy && this.zoneContains(h, hero.tx, hero.ty)) this.applyZone(h, owner);
      }
      if (h.turns > 0) keep.push(h);
    }
    this.exp.hazards = keep;
    // 分身：時間で消える・本体がいなくなったら消える。気まぐれな子は、分身と入れ替わる
    for (const u of [...this.exp.units]) {
      if (u.kind !== 'enemy' || u.decoyOf == null) continue;
      if (turn >= u.decoyUntil || !alive(u.decoyOf)) this.decoyKilled(u, 0);
    }
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || !u.decoyShuffle || u.decoyOf != null) continue;
      const ds = this.decoysOf(u);
      if (!ds.length || Math.random() < 0.4) continue;
      const d = ds[Math.floor(Math.random() * ds.length)];
      const a = { x: u.tx, y: u.ty };
      u.moveTo(d.tx, d.ty);
      d.moveTo(a.x, a.y);
      u.fromX = u.tx; u.fromY = u.ty;
      d.fromX = d.tx; d.fromY = d.ty;
    }
    // 分身の見た目の体力は、本体と同じ（体力の棒では見分けられない）
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.decoyOf == null) continue;
      const o = this.exp.units.find((x) => x.id === u.decoyOf);
      if (o) { u.maxHp = o.maxHp; u.hp = Math.max(1, o.hp); u.name = o.name; }
    }
    this.synergyTurn?.();   // 敵どうしの相乗効果
    this.sigTurn?.();   // 看板の攻め：予告が弾ける・地形が漂う・宣言
    this.exp.refresh?.();
  },

  /** 場の効き目（主人公が中にいる） */
  applyZone(z, owner) {
    const Z = this.B.gimmick.zone;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    switch (z.zone) {
      case 'sun':
        this.handleEvents(this.conditions.addStatus('slowed', 2), owner, null);
        this.fx({ type: 'burst', x: hb.x, y: hb.y - 40, shapes: ['star', 'dot'], colors: ['#fff3c0', z.color], count: 6, speed: [20, 50], size: [3, 6], life: 1.0, gravity: -30 });
        this.gimmickDrain(owner, Z.sun.mpRate, z.attr, z.label);
        break;
      case 'mist':
        this.addDensity?.(Z.mist.density);
        this.gimmickDrain(owner, Z.mist.mpRate, z.attr, z.label);
        break;
      case 'domain':
        if (Math.random() < Z.domain.kneelChance) {
          this.handleEvents(this.conditions.addStatus('pinned', 1), owner, null);
          this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: '膝が、勝手に……', color: z.color, size: 20 });
        }
        this.gimmickDrain(owner, Z.domain.mpRate, z.attr, z.label);
        break;
      case 'heavy':
        if (owner && chebyshev(owner.tx, owner.ty, hero.tx, hero.ty) <= 1) {
          this.emit('anim', { unit: owner, tag: 'skill_sexyPose' });
          this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 50, text: 'むぎゅっ♡', color: z.color, size: 22 });
          if (Math.random() < Z.heavy.statusChance) this.handleEvents(this.conditions.addStatus('cornered', 2), owner, null);
          this.gimmickDrain(owner, Z.heavy.mpRate, z.attr ?? 'bust', z.label);
        }
        break;
      default:
        break;
    }
  },

  /** 予告を隠すか（しーっ……） */
  intentsHidden() {
    return false;   // しーっ（第5弾の強敵）は無くなった
  }
};
