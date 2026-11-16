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
    if (def.stereo && !this.twinOf(e) && Math.random() < 0.5) return true;   // 片割れがいないと、ステレオは半分
    if (!def.setup) return false;
    if (e.decoyOf != null) return true;   // 分身は、仕掛けを使わない
    if ((e.gimmickCd?.[skillId] ?? -1) > this.exp.turnCount) return true;
    const turn = this.exp.turnCount;
    for (const s of Array.isArray(def.setup) ? def.setup : [def.setup]) {
      switch (s.kind) {
        case 'barrier':
          if (this.barriers().some((b) => b.owner === e.id)) return true;
          if (s.shape === 'line') {
            const sib = this.twinOf(e);
            if (!sib || chebyshev(sib.tx, sib.ty, e.tx, e.ty) < 2) return true;
          }
          break;
        case 'decoy':
          if (this.decoysOf(e).length) return true;
          break;
        case 'zone':
          if (this.hazards().some((h) => h.kind === 'zone' && h.owner === e.id && h.zone === s.zone)) return true;
          break;
        case 'silence':
          if ((this.silenceTurns ?? 0) > 0) return true;
          break;
        case 'swapHero':
          if (!this.swapCandidates(e, s.range).length) return true;
          break;
        case 'twinSwap':
          if (!this.twinOf(e)) return true;
          break;
        case 'ribbon':
          if (!this.exp.units.some((u) => u !== e && u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && chebyshev(u.tx, u.ty, e.tx, e.ty) <= s.range)) return true;
          break;
        case 'shield':
          if ((e.shield?.until ?? -1) >= turn) return true;
          break;
        case 'missile':
          if (this.hazards().filter((h) => h.kind === 'missile').length >= this.B.gimmick.missile.max) return true;
          break;
        default:
          if (this.sigSetupBlocked?.(e, s)) return true;   // 看板の攻め（combatSignature.js）
          if (this.w10SetupBlocked?.(e, s)) return true;   // 強敵・第6弾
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
      case 'barrier': return this.placeBarrier(e, s);
      case 'decoy': return this.spawnDecoys(e, s) > 0;
      case 'zone': return this.placeZone(e, s);
      case 'trap': return this.placeGimmickTraps(e, s) > 0;
      case 'missile': return this.launchMissiles(e, s) > 0;
      case 'silence': return this.startSilence(e, s);
      case 'swapHero': return this.swapHeroWith(e, s);
      case 'twinSwap': return this.swapTwins(e);
      case 'ribbon': return this.tieRibbons(e, s) > 0;
      case 'shield': {
        e.shield = { mul: s.mul, until: this.exp.turnCount + s.turns };
        const b = this.body(e);
        this.fx({ type: 'ring', x: b.x, y: b.y - 20, r: 64, color: this.theme(e).main, width: 6, alpha: 0.85, life: 0.9 });
        this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 46, text: `${s.label ?? '守り'}（HP ×${(1 / s.mul).toFixed(1)}）`, color: this.theme(e).main, size: 18, life: 1.6 });
        return true;
      }
      case 'sealRelic': {
        this.handleEvents(this.conditions.addStatus('relicSealed', s.turns), e, skillId);
        const hb = this.body(this.exp.hero);
        this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(this.exp.hero).y - 96, text: '装飾品が、黙らされた', color: '#c9a6ff', size: 20, life: 1.6 });
        return true;
      }
      case 'status':
        this.handleEvents(this.conditions.addStatus(s.id, s.turns), e, skillId);
        return true;
      case 'hop': return this.hopWithImages(e, s) > 0;
      default:
        return this.sigSetup?.(e, s, skillId) ?? this.w10Setup?.(e, s, skillId) ?? false;   // 看板の攻め（combatSignature.js）・強敵・第6弾（combatWave10.js）
    }
  },

  // ---------- 結界 ----------
  barrierTiles(e, s) {
    const hero = this.exp.hero;
    const hx = hero.tx;
    const hy = hero.ty;
    const out = [];
    const add = (x, y) => { if (!out.some((t) => t.x === x && t.y === y)) out.push({ x, y }); };
    // 敵から主人公への向き。重なっているときは、主人公の向きの逆
    let dx = Math.sign(hx - e.tx);
    let dy = Math.sign(hy - e.ty);
    if (!dx && !dy) { dx = -(hero.dir?.dx ?? 0); dy = -(hero.dir?.dy ?? 1); }
    if (s.shape === 'behind' || s.shape === 'sides') {
      const bx = hx + dx;
      const by = hy + dy;
      add(bx, by);
      if (dx && dy) { add(hx + dx, hy); add(hx, hy + dy); } else { add(bx - dy, by + dx); add(bx + dy, by - dx); }
      if (s.shape === 'sides') {
        if (dx && dy) { add(hx - dx, hy + dy); add(hx + dx, hy - dy); } else { add(hx - dy, hy + dx); add(hx + dy, hy - dx); }
      }
    } else if (s.shape === 'cage') {
      const r = s.r ?? 1;
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.max(Math.abs(x), Math.abs(y)) === r) add(hx + x, hy + y);
    } else if (s.shape === 'line') {
      const sib = this.twinOf(e);
      if (!sib) return [];
      const n = Math.max(Math.abs(sib.tx - e.tx), Math.abs(sib.ty - e.ty));
      for (let i = 1; i < n; i++) add(Math.round(e.tx + (sib.tx - e.tx) * i / n), Math.round(e.ty + (sib.ty - e.ty) * i / n));
    }
    const map = this.exp.map;
    return out.filter((t) => map.isWalkable(t.x, t.y) && !this.exp.unitAt(t.x, t.y) && !(t.x === hx && t.y === hy));
  },

  placeBarrier(e, s) {
    const tiles = this.barrierTiles(e, s);
    if (!tiles.length) return false;
    const th = this.theme(e);
    const list = this.barriers();
    for (const [i, t] of tiles.entries()) {
      const old = list.findIndex((b) => b.x === t.x && b.y === t.y);
      if (old >= 0) list.splice(old, 1);
      list.push({ x: t.x, y: t.y, turns: s.turns, hp: s.hp ?? 1, maxHp: s.hp ?? 1, owner: e.id, color: th.main, sub: th.glow, label: s.label ?? '', heartCage: Boolean(s.heartCage), untilOwnerDies: Boolean(s.untilOwnerDies || s.chain), chain: Boolean(s.chain) });
      const p = this.body({ tx: t.x, ty: t.y });
      this.fx({ type: 'glyph', delay: 0.04 * i, x: p.x, y: p.y + 42, style: 'heart', color: th.main, sub: th.glow, r: 28, life: 0.7 });
    }
    this.mirrorBarrier(e, s, tiles);   // 大娼館：鏡のそばなら、結界が鏡に映ってもう 1 組
    const hb = this.body(this.exp.hero);
    const what = s.shape === 'cage' ? '囲まれた' : s.shape === 'line' ? '道をふさがれた' : '退路をふさがれた';
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(this.exp.hero).y - 80, text: `${s.label ? `「${s.label}」の結界に、` : '結界に、'}${what}`, color: th.main, size: 20, life: 1.8 });
    this.emit('se', { id: 'lockClick', tx: this.exp.hero.tx, ty: this.exp.hero.ty, delay: 0.2 });
    this.emit('log', 'barrierSet', { name: e.name, count: tiles.length, turns: s.turns });
    return true;
  },

  /**
   * 大娼館：主人公の近く（barrierMirrorRange マス以内）に鏡張りの壁があると、結界が鏡に映って、主人公をはさんだ反対側にもう 1 組できる
   *   囲い（cage）は、ひとまわり大きな輪。その鏡を割れば、映った結界は消える（exploration.smashMirror）
   */
  mirrorBarrier(e, s, tiles) {
    if (!this.exp.brothel) return 0;
    const map = this.exp.map;
    const hero = this.exp.hero;
    const R = this.B.stages?.brothel?.barrierMirrorRange ?? 3;
    let key = null;
    let best = Infinity;
    for (let y = hero.ty - R; y <= hero.ty + R; y++) {
      for (let x = hero.tx - R; x <= hero.tx + R; x++) {
        if (map.tileAt(x, y) !== TILE.WALL || map.decoAt(x, y) !== DECO.MIRROR) continue;
        const d = chebyshev(x, y, hero.tx, hero.ty);
        if (d < best) { best = d; key = { k: y * map.w + x, x, y }; }
      }
    }
    if (!key) return 0;
    let extra;
    if (s.shape === 'cage') {
      const r = (s.r ?? 1) + 1;
      extra = [];
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.max(Math.abs(x), Math.abs(y)) === r) extra.push({ x: hero.tx + x, y: hero.ty + y });
    } else extra = tiles.map((t) => ({ x: 2 * hero.tx - t.x, y: 2 * hero.ty - t.y }));
    const list = this.barriers();
    extra = extra.filter((t) => map.isWalkable(t.x, t.y) && !this.exp.unitAt(t.x, t.y) && !(t.x === hero.tx && t.y === hero.ty) && !list.some((b) => b.x === t.x && b.y === t.y));
    if (!extra.length) return 0;
    const from = this.body({ tx: key.x, ty: key.y });
    for (const t of extra) {
      list.push({ x: t.x, y: t.y, turns: s.turns, hp: s.hp ?? 1, maxHp: s.hp ?? 1, owner: e.id, color: '#c9b8ff', sub: '#ffffff', label: '鏡の結界', untilOwnerDies: Boolean(s.untilOwnerDies), mirrorKey: key.k });
      this.fx({ type: 'flow', from: { x: from.x, y: from.y - 30 }, to: this.body({ tx: t.x, ty: t.y }), shapes: ['heartLine', 'star'], colors: ['#c9b8ff', '#ffffff'], count: 4, life: 0.35, spanSec: 0.15, arc: 20, size: [4, 7] });
    }
    const hb = this.body(hero);
    this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: this.head(hero).y - 110, text: '結界が鏡に映った……！（その鏡を割れば消える）', color: '#c9b8ff', size: 20, life: 2.0 });
    this.emit('log', 'barrierMirrored', { count: extra.length });
    return extra.length;
  },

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
    // 手錠の鎖：ぶつかると、締めつけられる（強敵・第6弾）
    if (b.chain) this.gimmickDrain(this.exp.units.find((u) => u.id === b.owner && u.kind === 'enemy') ?? null, this.B.wave10.chain.mpRate, 'foot', '手錠の鎖');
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

  // ---------- 場・罠・投げキッス ----------
  placeZone(e, s) {
    const th = this.theme(e);
    const z = { kind: 'zone', zone: s.zone, cx: e.tx, cy: e.ty, r: s.r, turns: s.turns, follow: Boolean(s.follow), owner: e.id, color: th.main, sub: th.glow, label: s.label ?? '', attr: s.attr ?? null };
    this.exp.hazards = this.hazards().filter((h) => !(h.kind === 'zone' && h.owner === e.id && h.zone === s.zone));
    this.exp.hazards.push(z);
    const b = this.body(e);
    this.fx({ type: 'ring', x: b.x, y: b.y + 30, r: 60 * (s.r + 0.5), squash: 0.45, color: th.main, width: 6, alpha: 0.8, life: 1.0 });
    this.fx({ type: 'callout', delay: 0.2, x: b.x, y: this.head(e).y - 50, text: `「${z.label}」`, color: th.main, size: 22, life: 1.6 });
    this.emit('log', 'zoneSet', { name: e.name, label: z.label, turns: s.turns });
    return true;
  },

  zoneContains(z, x, y) {
    return chebyshev(z.cx, z.cy, x, y) <= z.r;
  },

  /** 主人公が入っている場（kind を指定すると、その種類だけ） */
  heroZones(kind = null) {
    const hero = this.exp.hero;
    return this.hazards().filter((h) => h.kind === 'zone' && (!kind || h.zone === kind) && this.zoneContains(h, hero.tx, hero.ty));
  },

  placeGimmickTraps(e, s) {
    const hero = this.exp.hero;
    const c = s.around === 'self' ? { x: e.tx, y: e.ty } : { x: hero.tx, y: hero.ty };
    const cells = this.freeTilesAround(c.x, c.y, 1, s.r ?? 2).filter((t) => !this.hazards().some((h) => h.kind === 'trap' && h.x === t.x && h.y === t.y));
    const th = this.theme(e);
    let n = 0;
    while (n < s.n && cells.length) {
      const t = cells.splice(Math.floor(Math.random() * cells.length), 1)[0];
      this.hazards().push({ kind: 'trap', trap: s.trap, x: t.x, y: t.y, turns: s.turns, owner: e.id, species: e.speciesId, attr: s.attr, mpRate: s.mpRate, status: s.status ?? null, color: th.main, sub: th.glow, label: s.label ?? '' });
      const p = this.body({ tx: t.x, ty: t.y });
      this.fx({ type: 'glyph', delay: 0.12 * n, x: p.x, y: p.y + 42, style: s.trap === 'claw' ? 'star' : 'heart', color: th.main, sub: th.glow, r: 30, life: 0.8, spin: 2 });
      n += 1;
    }
    if (n) this.emit('log', 'gimmickTraps', { name: e.name, label: s.label ?? '', count: n });
    return n;
  },

  launchMissiles(e, s) {
    const th = this.theme(e);
    const cells = this.freeTilesAround(e.tx, e.ty, 1, 1);
    let n = 0;
    for (const c of cells.sort(() => Math.random() - 0.5)) {
      if (n >= s.n) break;
      this.hazards().push({ kind: 'missile', x: c.x, y: c.y, turns: s.turns, owner: e.id, species: e.speciesId, attr: s.attr, mpRate: s.mpRate, status: s.status ?? null, color: th.main, sub: th.glow, label: s.label ?? '', seed: Math.random() * 10 });
      const from = this.body(e);
      const to = this.body({ tx: c.x, ty: c.y });
      this.fx({ type: 'flow', delay: 0.08 * n, from: { x: from.x, y: from.y - 40 }, to: { x: to.x, y: to.y - 30 }, shapes: ['lips', 'heart'], colors: [th.main, '#ffffff'], count: 6, life: 0.35, spanSec: 0.15, arc: 30, size: [5, 9], glow: true });
      n += 1;
    }
    if (n) {
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(this.exp.hero).y - 80, text: `投げキッスが ${n} つ、追ってくる！（踏めば消せる）`, color: th.main, size: 20, life: 1.8 });
      this.emit('log', 'missilesLaunched', { name: e.name, count: n });
    }
    return n;
  },

  /** 主人公が、そのマスへ歩いた（exploration.doMove）。投げキッスを踏みつぶす・罠を踏む */
  heroSteppedGimmick(x, y) {
    const hz = this.hazards();
    for (const m of hz.filter((h) => h.kind === 'missile' && h.x === x && h.y === y)) {
      this.exp.hazards = this.hazards().filter((h) => h !== m);
      const p = this.body({ tx: x, ty: y });
      this.fx({ type: 'burst', x: p.x, y: p.y - 24, shapes: ['heartLine', 'lips', 'dot'], colors: [m.color, '#ffffff'], count: 12, speed: [60, 180], size: [4, 8], life: 0.6 });
      this.fx({ type: 'callout', x: p.x, y: p.y - 70, text: 'ぺしっ（払いのけた）', color: '#ffd6ec', size: 18 });
      this.emit('se', { id: 'bubblePop', tx: x, ty: y });
      this.emit('log', 'missilePopped', {});
    }
    const trap = this.hazards().find((h) => h.kind === 'trap' && h.x === x && h.y === y);
    if (trap) {
      this.exp.hazards = this.hazards().filter((h) => h !== trap);
      this.springGimmickTrap(trap);
    }
  },

  springGimmickTrap(t) {
    const owner = this.exp.units.find((u) => u.id === t.owner && u.kind === 'enemy') ?? null;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.emit('se', { id: t.trap === 'bed' ? 'harpLullaby' : 'trapSpring', tx: hero.tx, ty: hero.ty });
    this.fx({ type: 'glyph', x: hb.x, y: hb.y + 42, style: t.trap === 'claw' ? 'star' : 'heart', color: t.color, sub: '#ffffff', r: 56, life: 0.8, spin: 4 });
    const text = t.trap === 'claw' ? 'なでなで……♡（爪痕を踏んだ）' : t.trap === 'bed' ? 'ふかふか……（ベッドに倒れこんだ）' : 'ご奉仕陣、発動♡';
    if (t.trap === 'bed') this.w10AddDrowsy?.(this.B.wave10.drowsy.bed, owner);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 40, text, color: t.color, size: 24, wobble: 0.1 });
    this.emit('anim', { unit: hero, tag: 'hit' });
    this.emit('log', 'gimmickTrapSprung', { label: t.label });
    if (owner) {
      const cond = SKILL_DEFS[ENEMIES_BY_ID[owner.speciesId]?.normalSkill]?.cond;
      if (cond) this.handleEvents(this.conditions.gain(cond.id, 1, { floorKey: this.floorKey() }), owner, null);
    }
    if (t.status) this.handleEvents(this.conditions.addStatus(t.status.id, t.status.turns), owner, null);
    this.gimmickDrain(owner, t.mpRate, t.attr, t.label);
    this.emit('persist');
  },

  /**
   * 仕掛けで吸う（場・罠・投げキッス）。MP が尽きたら、その子のシーンへ
   */
  gimmickDrain(owner, rate, attr = null, label = '') {
    if (!(rate > 0) || this.bound || this.solo || this.defeated) return 0;
    const { B, hs } = this;
    const lv = owner ? lvMul(owner.level, B) : 1;
    let mp = Math.round(B.battle.mpDrainBase * rate * lv * drainTakenMul(this.save, B) * this.conditions.mult('drainTaken') * this.wetMul());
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

  // ---------- しーっ・入れ替え・リボン ----------
  startSilence(e, s) {
    this.silenceTurns = Math.max(this.silenceTurns ?? 0, s.turns);
    for (const u of this.exp.units) if (u.kind === 'enemy') u.intent = null;
    this.fx({ type: 'wash', color: '#1a1030', alpha: 0.4, mode: 'full', life: 1.4, inSec: 0.2 });
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(this.exp.hero).y - 80, text: `しーっ……（${s.turns} ターン、敵の予告が見えない）`, color: '#ffd36b', size: 20, life: 2.0 });
    this.emit('log', 'silenceStart', { name: e.name, turns: s.turns });
    return true;
  },

  swapCandidates(e, range) {
    const hero = this.exp.hero;
    return this.exp.units.filter((u) => u !== e && u.kind === 'enemy' && u.hp > 0 && !u.npcHold && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= range && chebyshev(u.tx, u.ty, hero.tx, hero.ty) >= 2);
  },

  /** いたずら入れ替え：ほかの子と、主人公の位置を入れ替える（囲まれたところへ放り込まれる） */
  swapHeroWith(e, s) {
    const cands = this.swapCandidates(e, s.range);
    if (!cands.length) return false;
    // まわりに子が多いところへ
    const crowd = (u) => this.exp.units.filter((o) => o.kind === 'enemy' && o !== u && chebyshev(o.tx, o.ty, u.tx, u.ty) <= 1).length;
    cands.sort((a, b) => crowd(b) - crowd(a));
    const u = cands[0];
    const hero = this.exp.hero;
    const hp = { x: hero.tx, y: hero.ty };
    const from = this.body(hero);
    hero.moveTo(u.tx, u.ty);
    u.moveTo(hp.x, hp.y);
    hero.fromX = hero.tx; hero.fromY = hero.ty;
    u.fromX = u.tx; u.fromY = u.ty;
    const to = this.body(hero);
    const th = this.theme(e);
    this.fx({ type: 'flow', from, to, shapes: ['star', 'heart'], colors: [th.main, th.accent], count: 14, life: 0.4, spanSec: 0.2, arc: 60, size: [5, 9], glow: true });
    this.fx({ type: 'callout', x: to.x, y: this.head(hero).y - 70, text: 'いたずら入れ替え♡', color: th.main, size: 24, wobble: 0.1 });
    this.emit('log', 'heroSwapped', { name: e.name, other: u.name });
    this.exp.refresh?.();
    return true;
  },

  swapTwins(e) {
    const sib = this.twinOf(e);
    if (!sib) return false;
    const a = { x: e.tx, y: e.ty };
    e.moveTo(sib.tx, sib.ty);
    sib.moveTo(a.x, a.y);
    e.fromX = e.tx; e.fromY = e.ty;
    sib.fromX = sib.tx; sib.fromY = sib.ty;
    const hero = this.exp.hero;
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    sib.setDir?.(hero.tx - sib.tx, hero.ty - sib.ty);
    const th = this.theme(e);
    for (const u of [e, sib]) {
      const p = this.body(u);
      this.fx({ type: 'burst', x: p.x, y: p.y - 30, shapes: ['heart', 'star'], colors: [th.main, th.glow], count: 10, speed: [40, 130], size: [4, 8], life: 0.6 });
    }
    // 入れ替わった足元に、ハートが残る（見分けるヒント）。目覚めた双子（写し身の極み）は、跡を残さず、しばらく技が強い
    if (this.awakenOf?.(e, 'mirrorTwins')) {
      e.mirrorBoost = sib.mirrorBoost = this.exp.turnCount + this.B.awaken.mirrorTurns;
    } else this.hazards().push({ kind: 'mark', x: a.x, y: a.y, turns: 2, owner: e.id, color: th.main, label: '入れ替わりの跡' });
    this.exp.refresh?.();
    return true;
  },

  tieRibbons(e, s) {
    const th = this.theme(e);
    let n = 0;
    for (const u of this.exp.units) {
      if (u === e || u.kind !== 'enemy' || u.hp <= 0 || u.decoyOf != null || chebyshev(u.tx, u.ty, e.tx, e.ty) > s.range) continue;
      u.ribbonBuff = { mul: s.mul, until: this.exp.turnCount + s.turns, from: e.id };
      this.fx({ type: 'flow', delay: 0.08 * n, from: this.body(e), to: this.body(u), shapes: ['ribbon', 'heart'], colors: [th.main, th.accent], count: 8, life: 0.45, spanSec: 0.2, arc: 40, size: [5, 9], glow: true });
      this.fx({ type: 'callout', delay: 0.3 + 0.08 * n, x: this.body(u).x, y: this.head(u).y - 30, text: `リボン（技 ×${s.mul}）`, color: th.main, size: 16 });
      n += 1;
    }
    if (n) this.emit('log', 'ribbonTied', { name: e.name, count: n });
    return n;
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
    if (e.ribbonBuff && e.ribbonBuff.until >= this.exp.turnCount) mul *= e.ribbonBuff.mul;
    mul *= this.wetMul();
    if (def?.stereo && this.stereoReady(e)) {
      mul *= G.stereoMul;
      flags.stereo = true;
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(this.exp.hero).y - 96, text: '両耳から――ステレオ囁き♡', color: this.theme(e).main, size: 24, wobble: 0.08, life: 1.6 });
      this.handleEvents(this.conditions.addStatus('gazeLocked', 2), e, null);
    }
    mul *= this.w10PowerMul?.(e, def, flags) ?? 1;
    mul *= this.synergyPowerMul?.(e, def, flags) ?? 1;
    mul *= this.awakenPowerMul?.(e) ?? 1;   // 目覚めた力
    mul *= this.reworkPowerMul?.(e) ?? 1;   // リワーク：むちむち小悪魔の見とれ狙い
    mul *= this.sigPowerMul?.(e, def) ?? 1;   // 看板の攻め：舞台・寸止め・許し・余韻・合わせ技
    return mul;
  },

  /** 双子が、主人公を左右（前後・斜め）から挟んでいるか */
  stereoReady(e) {
    const sib = this.twinOf(e);
    const hero = this.exp.hero;
    if (!sib) return false;
    const ax = e.tx - hero.tx;
    const ay = e.ty - hero.ty;
    const bx = sib.tx - hero.tx;
    const by = sib.ty - hero.ty;
    return Math.max(Math.abs(ax), Math.abs(ay)) === 1 && Math.max(Math.abs(bx), Math.abs(by)) === 1 && ax === -bx && ay === -by;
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
    this.w10AfterHit?.(pl);   // 強敵・第6弾
    this.synergyAfterHit?.(pl);   // 相乗効果：癖の上塗り・味比べ
    this.eventsAfterHit?.(pl);   // 目覚めた力：秘伝の点穴・押収
    this.reworkAfterHit?.(pl);   // リワーク：気まぐれ猫のじゃれつき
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
    this.fenceOnKill?.(enemy);   // 盗品の闇取引：盗品を取り返す
    this.eventsOnKill?.(enemy);   // 目覚めた子：雪辱ポイントが多め
    this.w10OnKill?.(enemy);   // 強敵・第6弾：奪われた武器・賭け・双子
    this.synergyOnKill?.(enemy);   // 相乗効果：仇討ち・支えあい
    this.sigOnKill?.(enemy);   // 看板の攻め：その子の予告・地形・宣言を片づける
    const sib = this.twinOf(enemy);
    if (sib && ENEMIES_BY_ID[enemy.speciesId]?.twin) {
      const G = this.B.gimmick;
      sib.reviveTwin = { turn: this.exp.turnCount + G.reviveTurns, name: enemy.name, level: enemy.level, maxHp: enemy.maxHp };
      this.later(0.5, () => this.speak(sib, `${enemy.twinName ?? ''}……！ 起きて……！ ${G.reviveTurns} ターンで、起こしてあげる`));
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: this.head(this.exp.hero).y - 90, text: `${G.reviveTurns} ターン以内に、もう片方も倒さないと……`, color: this.theme(sib).main, size: 20, life: 2.0 });
      this.emit('log', 'twinDown', { name: enemy.name, turns: G.reviveTurns });
    }
  },

  /** 双子：階に出たとき、片割れも隣に出す（exploration.spawnEnemy から） */
  spawnTwin(e) {
    const def = ENEMIES_BY_ID[e.speciesId];
    const names = def?.twin?.names ?? ['姉', '妹'];
    const spot = this.exp.freeNear(e.tx, e.ty);
    if (spot.x === e.tx && spot.y === e.ty) return null;
    this.exp.noTwin = true;
    let sib = null;
    try {
      sib = this.exp.spawnEnemy(e.speciesId, spot.x, spot.y, e.level);
    } finally {
      this.exp.noTwin = false;
    }
    if (!sib) return null;
    e.twinName = names[0];
    sib.twinName = names[1];
    e.name = `${def.name}・${names[0]}`;
    sib.name = `${def.name}・${names[1]}`;
    e.twinId = sib.id;
    sib.twinId = e.id;
    sib.lured = e.lured;
    sib.pairSpawned = true;   // 自動で出た片割れ（階の敵の数をそろえるとき、最後に帰せる）
    return sib;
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
      } else if (h.kind === 'missile' && !busy) {
        if (this.moveMissile(h)) continue;   // 当たった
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
    // 双子：倒れた片割れを、起こしにくる
    for (const u of [...this.exp.units]) {
      const rv = u.reviveTwin;
      if (!rv || u.kind !== 'enemy' || u.hp <= 0) continue;
      if (turn < rv.turn) continue;
      u.reviveTwin = null;
      if (busy) continue;
      const spot = this.exp.freeNear(u.tx, u.ty);
      if (spot.x === u.tx && spot.y === u.ty) continue;
      this.exp.noTwin = true;
      let sib = null;
      try {
        sib = this.exp.spawnEnemy(u.speciesId, spot.x, spot.y, rv.level);
      } finally {
        this.exp.noTwin = false;
      }
      if (!sib) continue;
      const def = ENEMIES_BY_ID[u.speciesId];
      sib.twinName = (def?.twin?.names ?? []).find((n) => n !== u.twinName) ?? '';
      sib.name = rv.name;
      sib.maxHp = rv.maxHp;
      sib.hp = Math.max(1, Math.round(rv.maxHp * this.B.gimmick.reviveHpRate));
      sib.twinId = u.id;
      u.twinId = sib.id;
      sib.lured = true;
      const p = this.body(sib);
      this.fx({ type: 'burst', x: p.x, y: p.y - 30, shapes: ['heart', 'star'], colors: [this.theme(sib).main, '#ffffff'], count: 16, speed: [60, 180], size: [5, 9], life: 0.8, glow: true });
      this.fx({ type: 'callout', x: p.x, y: this.head(sib).y - 30, text: 'ふっかつ♡', color: this.theme(sib).main, size: 24 });
      this.speak(sib, '……ぽしょ。起こしてくれて、ありがと');
      this.emit('log', 'twinRevived', { name: sib.name });
    }
    if ((this.silenceTurns ?? 0) > 0) {
      this.silenceTurns -= 1;
      if (this.silenceTurns === 0) this.emit('log', 'silenceEnd', {});
    }
    this.w10Turn?.();   // 強敵・第6弾
    this.eventsTurn?.();   // イベント：見かけた子を覚えておく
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
      case 'spot':
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: 'スポットライトの中……目が、離せない', color: z.color, size: 18 });
        this.gimmickDrain(owner, this.B.wave10.zone.spot.mpRate, z.attr ?? 'hip', z.label);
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

  /** 投げキッスが 1 マス寄る。主人公に届いたら当たって消える（true） */
  moveMissile(m) {
    const hero = this.exp.hero;
    const steps = this.B.gimmick.missile.speed;
    for (let i = 0; i < steps; i++) {
      const dx = Math.sign(hero.tx - m.x);
      const dy = Math.sign(hero.ty - m.y);
      const nx = m.x + dx;
      const ny = m.y + dy;
      if (nx === hero.tx && ny === hero.ty) {
        this.missileHit(m);
        return true;
      }
      const opts = [[dx, dy], [dx, 0], [0, dy]].filter(([a, b]) => a || b).map(([a, b]) => ({ x: m.x + a, y: m.y + b }))
        .filter((c) => this.exp.map.isWalkable(c.x, c.y));   // ほかの子の上は、飛び越える
      if (!opts.length) break;
      m.x = opts[0].x;
      m.y = opts[0].y;
    }
    return false;
  },

  missileHit(m) {
    const owner = this.exp.units.find((u) => u.id === m.owner && u.kind === 'enemy') ?? null;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.emit('se', { id: 'kissDrain', tx: hero.tx, ty: hero.ty });
    this.fx({ type: 'burst', x: hb.x, y: this.head(hero).y, shapes: ['lips', 'heart'], colors: [m.color, '#ffffff', m.sub], count: 14, speed: [60, 180], size: [5, 10], life: 0.7, glow: true });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 40, text: 'ちゅっ♡（投げキッスが当たった）', color: m.color, size: 22 });
    if (m.status && Math.random() < (m.status.chance ?? 1)) this.handleEvents(this.conditions.addStatus(m.status.id, m.status.turns), owner, null);
    if (owner) {
      const cond = SKILL_DEFS[ENEMIES_BY_ID[owner.speciesId]?.normalSkill]?.cond;
      if (cond) this.handleEvents(this.conditions.gain(cond.id, 0.8, { floorKey: this.floorKey() }), owner, null);
    }
    this.gimmickDrain(owner, m.mpRate, m.attr, m.label);
  },

  /** 予告を隠すか（しーっ……） */
  intentsHidden() {
    return (this.silenceTurns ?? 0) > 0;
  }
};
