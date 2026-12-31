// File: src/battle/signature/ground.js
// 床を変える・押す・暗くする
import { hasLevels, standLow, standTop, climbOk } from '../../dungeon/levels.js';
import { TERRAIN_KINDS } from '../../data/signatures.js';
import { ENEMIES_BY_ID } from '../../data/enemies.js';
import { areaTiles } from '../combatIntents.js';
import { key, AWAKE_GOLD } from './common.js';
import { chebyshev, slideStep } from '../../dungeon/gridMath.js';
import { nowSec } from '../../core/util.js';
import { TILE } from '../../dungeon/tiles.js';
import { pillar, ripples, rise, PALE } from '../indirectFx.js';

export const signatureGroundMethods = {
  terrain() {
    return this.exp?.terrain ?? (this.exp ? (this.exp.terrain = []) : []);
  },

  /** 主人公を、その子から遠ざける（n マスまで。段差は、下りだけ） */
  pushHeroFrom(e, n) {
    const hero = this.exp.hero;
    const dx = Math.sign(hero.tx - e.tx);
    const dy = Math.sign(hero.ty - e.ty);
    let moved = 0;
    for (let i = 0; i < n; i++) {
      const map = this.exp.map;
      const to = slideStep(this.exp.walk, (x, y) => !this.exp.unitAt(x, y) && !(hasLevels(map) && standLow(map, x, y) > standTop(map, hero.tx, hero.ty)), hero.tx, hero.ty, dx, dy);
      if (!to) break;
      hero.moveTo(to.x, to.y);
      hero.fromX = to.x; hero.fromY = to.y;
      moved += 1;
    }
    if (moved) this.exp.refresh?.();
    return moved;
  },

  // ---------- B 地形を変える ----------
  /** 地形を置く。置いたマスの数 */
  placeTerrain(e, s) {
    const T = this.B.signature.terrain[s.terrain];
    if (!T) return 0;
    const hero = this.exp.hero;
    const th = this.theme(e);
    const awake = this.sigAwake(e);
    const K = TERRAIN_KINDS[s.terrain];
    const label = s.label ?? K?.label ?? '';
    const turns = s.turns ?? T.turns;
    const base = { kind: s.terrain, owner: e.id, species: e.speciesId, turns, born: this.exp.turnCount, label, color: th.main, sub: th.glow, awake,
      mpRate: s.mpRate ?? T.mpRate ?? 0, attr: s.attr ?? ENEMIES_BY_ID[e.speciesId]?.attr ?? null,
      temptChance: s.temptChance ?? null, pinTurns: s.pinTurns ?? null, powerMul: s.powerMul ?? null, charm: s.charm ?? null };
    const list = this.terrain();
    let cells = [];
    switch (s.terrain) {
      case 'slick': {
        const cand = this.freeTilesAround(hero.tx, hero.ty, 1, s.r ?? T.r, true);
        const n = s.n ?? T.n;
        while (cells.length < n && cand.length) cells.push(cand.splice(Math.floor(Math.random() * cand.length), 1)[0]);
        break;
      }
      case 'sofa': {
        const cand = this.freeTilesAround(hero.tx, hero.ty, 1, 2, true);
        const n = s.n ?? T.n;
        while (cells.length < n && cand.length) cells.push(cand.splice(Math.floor(Math.random() * cand.length), 1)[0]);
        break;
      }
      case 'scent':
      case 'light': {
        // ひとかたまり（中心と半径）。毎ターン、主人公のほうへ漂う
        const c = s.terrain === 'light' ? { x: hero.tx, y: hero.ty } : { x: Math.round((e.tx + hero.tx) / 2), y: Math.round((e.ty + hero.ty) / 2) };
        list.push({ ...base, cx: c.x, cy: c.y, r: s.r ?? T.r, cloud: true });
        cells = [c];
        break;
      }
      case 'stage': {
        // その子のまわり（carpet：その子から主人公へまっすぐ、先まで）
        if (s.shape === 'carpet') {
          // その子から主人公へまっすぐ（主人公の足もとを通って、その先まで）
          const ray = areaTiles({ shape: 'line', len: s.len ?? 7 }, e.tx, e.ty, hero.tx, hero.ty).filter((t) => this.exp.map.isWalkable(t.x, t.y));
          cells = [{ x: e.tx, y: e.ty }, ...ray];
        } else {
          const r = s.r ?? T.r;
          for (let y = e.ty - r; y <= e.ty + r; y++) for (let x = e.tx - r; x <= e.tx + r; x++) if (this.exp.map.isWalkable(x, y)) cells.push({ x, y });
        }
        break;
      }
      case 'fence': {
        // 主人公の、その子から遠い側（逃げ道）を、ハートの柵でふさぐ
        const ax = Math.sign(hero.tx - e.tx);
        const ay = Math.sign(hero.ty - e.ty);
        const cand = [[ax, ay], [ax, 0], [0, ay], [ax || 1, ay ? 0 : 1], [ax || -1, ay ? 0 : -1], [ay ? 1 : 0, ax ? 1 : 0], [ay ? -1 : 0, ax ? -1 : 0]]
          .filter(([dx, dy]) => dx || dy).map(([dx, dy]) => ({ x: hero.tx + dx, y: hero.ty + dy }));
        const seen = new Set();
        for (const c of cand) {
          const k = key(c.x, c.y);
          if (seen.has(k) || !this.sigFree(c.x, c.y)) continue;
          seen.add(k);
          cells.push(c);
          if (cells.length >= (s.n ?? 3)) break;
        }
        const bl = this.barriers();
        for (const c of cells) bl.push({ x: c.x, y: c.y, turns, hp: s.hp ?? T.hp, maxHp: s.hp ?? T.hp,  owner: e.id, color: th.main, sub: awake ? AWAKE_GOLD : th.glow, label, heartCage: false, untilOwnerDies: true, chain: false, sigFence: true });
        if (cells.length) this.emit('se', { id: 'lockClick', tx: hero.tx, ty: hero.ty, delay: 0.2 });
        break;
      }
      default:
        break;
    }
    if (s.terrain !== 'fence' && s.terrain !== 'scent' && s.terrain !== 'light') {
      for (const c of cells) {
        const old = list.findIndex((t) => !t.cloud && t.x === c.x && t.y === c.y);
        if (old >= 0) list.splice(old, 1);
        list.push({ ...base, x: c.x, y: c.y, ready: 0 });
      }
    }
    if (!cells.length) return 0;
    const mul = this.sigFxMul(e);
    cells.slice(0, 12).forEach((c, i) => {
      const p = this.body({ tx: c.x, ty: c.y });
      this.fx({ type: 'glyph', delay: 0.05 * i, x: p.x, y: p.y + 42, style: 'heart', color: th.main, sub: awake ? AWAKE_GOLD : th.glow, r: 26 * Math.min(1.4, mul), life: 0.7 });
    });
    this.terrainOpenFx(e, s.terrain, cells, s.r ?? T.r ?? 1, th.main);
    const hb = this.body(hero);
    const what = { slick: '床が、ぬるぬるに……（踏むと滑る）', scent: '甘い香りが、漂ってくる', sofa: 'ふかふかのソファ……（座ったら、動けない）', light: 'スポットライトに、照らされた', stage: `${e.name}の舞台……（上にいると、技が強い）`, fence: 'ハートの柵で、逃げ道をふさがれた' }[s.terrain];
    this.fx({ type: 'callout', delay: 0.25, x: hb.x, y: this.head(hero).y - 84, text: `「${label}」${what ?? ''}`, color: awake ? AWAKE_GOLD : th.main, size: 19, life: 1.9 });
    this.emit('se', { id: s.terrain === 'slick' ? 'sigSlide' : 'sigMark', tx: e.tx, ty: e.ty });
    this.emit('log', 'sigTerrainSet', { name: e.name, label, turns });
    if (this.exp.travel) this.exp.stopTravel?.('地形');
    return cells.length;
  },

  /** 地形を置くところ（2026-12-29）：その子から、置いた所へ。何が置かれたかで、違う動きにする（攻める技ではないので、絵も当たりも無い） */
  terrainOpenFx(e, kind, cells, r, col) {
    const f = this.upAt(e, 0), hand = this.upAt(e, 58), T = this.B.tile.size, first = cells[0];
    if (kind === 'scent') {
      // 香り：体から、もやが低く流れ出て、そこにたまる
      const p = this.spot(first.x, first.y, 14);
      this.fx({ type: 'cloud', from: hand, to: p, colors: [col, PALE, '#ffffff'], count: 14, r: [18, 54], life: 1.6, spread: 46, lift: 6, alpha: 0.34 });
      this.fx({ type: 'flow', from: hand, to: p, shapes: ['petal', 'dot'], colors: [col, PALE], count: 14, size: [3, 7], life: 0.9, spanSec: 0.5, arc: 22, spread: 26, glow: true });
      ripples(this, p, col, { n: 3, r: T * 0.6, step: T * 0.6, delay: 0.35, gap: 0.2, life: 1.0 });
    } else if (kind === 'light') {
      // 照らす：真上から光の筒が降りて、床に丸く落ちる
      const p = this.spot(first.x, first.y), top = this.spot(first.x, first.y, 260);
      this.fx({ type: 'shaft', from: p, up: 260, color: '#fff3c0', width: T * 2, alpha: 0.6, life: 1.6 });
      this.fx({ type: 'ring', delay: 0.1, x: p.x, y: p.y, r: T * (r + 0.4), r1: T * 0.8, shrink: true, squash: 0.45, color: '#fff3c0', width: 5, alpha: 0.85, life: 0.6 });
      this.fx({ type: 'flow', from: top, to: p, shapes: ['star', 'dot'], colors: ['#fff3c0', '#ffffff', col], count: 14, size: [3, 6], life: 0.9, spanSec: 0.5, arc: 0, spread: 40, glow: true });
    } else if (kind === 'sofa') {
      // 家具：手もとから弧を描いて飛び、ぽふっと落ちる
      cells.slice(0, 6).forEach((t, i) => {
        const p = this.spot(t.x, t.y), at = 0.08 * i;
        this.fx({ type: 'flow', delay: at, from: hand, to: p, shapes: ['heart', 'dot'], colors: [col, '#ffffff'], count: 7, size: [4, 8], life: 0.42, spanSec: 0.1, arc: 80, glow: true });
        this.fx({ type: 'ring', delay: at + 0.42, x: p.x, y: p.y, r: T * 0.75, squash: 0.45, color: col, width: 5, alpha: 0.85, life: 0.5 });
        rise(this, t.x, t.y, col, { delay: at + 0.42, shapes: ['dot', 'heart'], count: 7, life: 0.7 });
        if (i < 3) this.emit('se', { id: 'placeDrop', tx: t.x, ty: t.y, gain: 0.8 - 0.15 * i, delay: at + 0.4 });
      });
    } else if (kind === 'stage') {
      // 舞台：足もとから、輪が外へ走る。端に、細い光の柱
      ripples(this, f, col, { n: 3, r: T * 0.7, step: T * 0.8, gap: 0.14, life: 0.7, width: 5 });
      const far = [...cells].sort((a, b) => chebyshev(b.x, b.y, e.tx, e.ty) - chebyshev(a.x, a.y, e.tx, e.ty)).slice(0, 3);
      far.forEach((t, i) => pillar(this, t.x, t.y, col, 0.35 + 0.08 * i, 0.8));
    } else if (kind === 'slick') ripples(this, this.spot(first.x, first.y), '#9fe3ff', { n: 2, r: T * 0.6, step: T * 0.5, life: 0.6 });
  },

  /** そのマスの地形（雲のような、かたまりも含む） */
  terrainAt(x, y, kind = null) {
    return this.terrain().filter((t) => (!kind || t.kind === kind) && (t.cloud ? chebyshev(t.cx, t.cy, x, y) <= t.r : t.x === x && t.y === y));
  },

  /** 主人公が、そのマスへ歩いた（exploration.doMove から。dx, dy は動いた向き）：滑る・座りこむ */
  sigHeroStepped(x, y, dx = 0, dy = 0, depth = 0) {
    if (!depth && !this.defeated && this.sandwichStep?.(x, y)) return;   // こすり合わせの二人の間に入った：イベント（combatSandwich.js）
    if (!depth && !this.defeated) this.spillHeroStep?.(x, y);   // 踏みこぼし：こぼれたものを踏んだら、拾い戻す（combatSpill.js）
    if (!depth && !this.defeated) this.senseHeroStep?.(x, y);   // 感覚共有の誘いの印に乗った（combatSenseShare.js）
    if (!depth && !this.defeated) this.earLockFollow?.();   // 耳拘束：吸い付いている子が、耳の側について来る
    if (!depth && !this.defeated) this.girlEach('heroStep', x, y);   // 女の子ごとのしくみ（床に残った投げキッス など）
    if (!depth && !this.defeated) this.bellStep?.();   // 鈴（2026-11-30。combatTactics.js）：歩くたびに鳴る
    if (!depth && !this.defeated) this.surroundCheck?.();   // 包囲（2026-11-30）
    if (this.bound || this.defeated || this.solo || depth > 1) return;
    const T = this.B.signature.terrain;
    const hero = this.exp.hero;
    const slick = this.exp.map.tileAt(x, y) === TILE.STAIRS ? null : this.terrainAt(x, y, 'slick')[0];   // 出口の上では、すべらない（2026-12-31。女の子がぬらした床が出口に重なると、乗れなかった）
    if (slick && (dx || dy)) {
      let n = 0;
      let bump = null;
      const x0 = hero.tx;
      const y0 = hero.ty;
      const path = [];
      while (n < T.slick.maxSlide) {
        const nx = hero.tx + dx;
        const ny = hero.ty + dy;
        const u = this.exp.unitAt(nx, ny);
        if (u && u.kind === 'enemy') { bump = u; break; }
        if (!this.sigFree(nx, ny)) break;
        if (!climbOk(this.exp.map, hero.tx, hero.ty, nx, ny)) break;   // 2026-12-12：段差の上へは、すべり上がらない
        path.push(this.body(hero));
        hero.moveTo(nx, ny);
        hero.fromX = nx; hero.fromY = ny;
        n += 1;
      }
      // 2026-12-04：一瞬で移らず、床の上をすうっと滑っていく（はじめ速く、だんだん遅く。体は後ろへ傾く。dungeon/unit.js の glide・ui/dungeonView.js）
      if (n) {
        const dur = (T.slick.slideSec ?? 0.09) * n + 0.14;
        hero.glide = { fx: x0, fy: y0, at: nowSec(), dur, ease: 'out', slide: { dx, dy } };
        this.exp.turnLockSec = Math.max(this.exp.turnLockSec ?? 0, dur * 0.8);
        path.push(this.body(hero));
        for (let i = 0; i + 1 < path.length; i++) {
          // 通ったマスに、しぶき（滑るのに合わせて、順に）
          const k = 1 - Math.sqrt(1 - (i + 1) / n);
          this.later(dur * k, () => this.fx({ type: 'burst', x: path[i].x, y: path[i].y + 30, shapes: ['bubble', 'dot'], colors: ['#9fe3ff', '#ffffff', slick.color], count: 7, speed: [30, 90], size: [3, 6], life: 0.45, gravity: 120 }));
        }
        this.fx({ type: 'flow', from: path[0], to: path[path.length - 1], shapes: ['bubble', 'dot'], colors: ['#9fe3ff', '#ffffff', slick.color], count: 10, life: dur, spanSec: dur * 0.6, arc: 0, size: [3, 6] });
      }
      if (n || bump) {
        const hb = this.body(hero);
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 50, text: bump ? 'ぬるっ――！' : `ぬるっ……（${n} マス滑った）`, color: '#9fe3ff', size: 19 });
        this.emit('se', { id: 'sigSlide', tx: hero.tx, ty: hero.ty });
        this.emit('log', 'sigSlide', { n });
        this.exp.refresh?.();
        this.exp.checkPickup?.(hero.tx, hero.ty);
        if (bump) this.boobDive?.(bump);   // おっぱいダイブ（2026-12-01。combatTrapHarvest.js）：胸に飛びこみ、そのまま胸で拘束
      }
    }
    const sofa = this.terrainAt(hero.tx, hero.ty, 'sofa')[0];
    if (sofa && (sofa.ready ?? 0) <= this.exp.turnCount) {
      sofa.ready = this.exp.turnCount + T.sofa.rearm;
      const owner = this.ownerOf(sofa.owner);
      const hb = this.body(hero);
      this.fx({ type: 'burst', x: hb.x, y: hb.y - 10, shapes: ['heart', 'fluff'], colors: [sofa.color, '#ffffff', sofa.awake ? AWAKE_GOLD : sofa.sub], count: sofa.awake ? 20 : 12, speed: [30, 100], size: [5, 10], life: 0.9, gravity: -20 });
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 50, text: `ふかっ……「${sofa.label}」に、沈みこんだ`, color: sofa.color, size: 20 });
      this.emit('se', { id: 'harpLullaby', tx: hero.tx, ty: hero.ty });
      this.emit('log', 'sigSofa', { label: sofa.label });
      this.handleEvents(this.conditions.addStatus('pinned', sofa.pinTurns ?? T.sofa.pinTurns), owner, null);
      if (sofa.charm) this.sigCharmEffect(owner, sofa.charm, sofa.awake);
    }
  },

  /** 主人公が乗っている、その子の舞台 */
  heroOnStage(e) {
    const hero = this.exp.hero;
    return this.terrainAt(hero.tx, hero.ty, 'stage').some((t) => t.owner === e.id);
  },

  // ---------- 押し出し・暗闇 ----------
  /** 押し出す（pull なら引き寄せる）。壁に押しつけたら壁ドン */
  sigPush(e, s) {
    const P = this.B.signature.push;
    const hero = this.exp.hero;
    const th = this.theme(e);
    if (s.pull) return this.pullHeroToward(e, s.n ?? P.n) > 0;
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > (s.range ?? 1)) return false;   // 押せるのは、隣（range）から
    if ((s.range ?? 1) <= 1 && this.bindReachOk?.(e) === false) return false;   // 2026-12-12：高台の上と下からは、手が届かない
    const dx = Math.sign(hero.tx - e.tx);
    const dy = Math.sign(hero.ty - e.ty);
    if (!dx && !dy) return false;
    let n = 0;
    let wall = false;
    let bump = null;
    for (let i = 0; i < (s.n ?? P.n); i++) {
      const nx = hero.tx + dx;
      const ny = hero.ty + dy;
      const u = this.exp.unitAt(nx, ny);
      if (u && u.kind === 'enemy') { bump = u; break; }
      if (!this.sigFree(nx, ny)) { wall = !u; break; }
      if (!climbOk(this.exp.map, hero.tx, hero.ty, nx, ny)) { wall = true; break; }   // 2026-12-12：段差の上へは、押し上げない（段差に押しつけられる）
      hero.moveTo(nx, ny);
      hero.fromX = nx; hero.fromY = ny;
      n += 1;
    }
    hero.setDir?.(-dx, -dy);
    this.exp.refresh?.();
    const hb = this.body(hero);
    const mul = this.sigFxMul(e);
    this.emit('anim', { unit: e, tag: 'skill_sexyPose' });
    this.fx({ type: 'flow', from: this.body(e), to: hb, shapes: ['heart', 'streak'], colors: [th.main, '#ffffff'], count: Math.round(12 * mul), life: 0.35, spanSec: 0.15, arc: 0, size: [5, 10], glow: true });
    this.fx({ type: 'shake', power: 0.5 * mul });
    this.emit('se', { id: 'muchiPress', tx: hero.tx, ty: hero.ty });
    this.emit('log', 'sigPush', { name: e.name, n });
    if (n) {
      this.sigHeroStepped(hero.tx, hero.ty, dx, dy, 1);
    }
    if (wall) {
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 50, text: `壁ドン♡（${s.label ?? '押しつけ'}）`, color: this.sigAwake(e) ? AWAKE_GOLD : th.main, size: 24, wobble: 0.1 });
      this.emit('se', { id: 'dokkan', tx: hero.tx, ty: hero.ty });
      this.emit('log', 'sigWallSlam', { name: e.name });
      this.handleEvents(this.conditions.addStatus('pinned', s.wallPin ?? P.wallPin), e, null);
      this.gimmickDrain(e, s.wallMpRate ?? P.wallMpRate, s.attr ?? ENEMIES_BY_ID[e.speciesId]?.attr ?? null, '壁ドン');
      if (s.charm) this.sigCharmEffect(e, s.charm, this.sigAwake(e));   // 胸で押しつける・お尻でのしかかる
      this.declareTick(e);
    } else if (bump) {
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 50, text: `${bump.name}に、押しつけられた♡`, color: this.theme(bump).main, size: 20 });
      this.gimmickDrain(bump, P.bumpMpRate, 'bust', 'はさまれた');
    } else {
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 50, text: `押し出された（${n} マス）`, color: th.main, size: 18 });
    }
    return true;
  },

  startDark(e, s) {
    const D = this.B.signature.dark;
    this.darkTurns = Math.max(this.darkTurns ?? 0, s.turns ?? D.turns);
    this.darkBorn = this.exp.turnCount;
    this.darkSight = s.sight ?? D.sight;
    this.darkOwner = e.id;
    this.fx({ type: 'wash', color: '#12041a', alpha: 0.55, mode: 'full', life: 1.4, inSec: 0.3 });
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(this.exp.hero).y - 84, text: `「${s.label ?? '闇'}」……（${this.darkTurns} ターン、${this.darkSight} マスより遠い子の予告が見えない）`, color: this.sigAwake(e) ? AWAKE_GOLD : '#d9a6ff', size: 18, life: 2.2 });
    this.emit('se', { id: 'sigDark', tx: e.tx, ty: e.ty });
    this.emit('log', 'sigDark', { name: e.name, turns: this.darkTurns });
    return true;
  },

  /** 暗闇の中：その子の予告は見えないか（src/app が予告を描くとき） */
  intentHiddenFor(u) {
    if (!((this.darkTurns ?? 0) > 0) || !u) return false;
    const hero = this.exp.hero;
    return chebyshev(u.tx, u.ty, hero.tx, hero.ty) > (this.darkSight ?? this.B.signature.dark.sight);
  }
};
