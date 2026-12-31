// File: src/battle/signature/strikes.js
// 床に出る狙い（一撃）：場所・重なり・跳ね返り・当たり
import { nowSec } from '../../core/util.js';
import { key, AWAKE_GOLD } from './common.js';
import { areaTiles } from '../combatIntents.js';
import { canStep, chebyshev } from '../../dungeon/gridMath.js';
import { climbOk, hasLevels, standTop, standLow, stairAt, ladderAt } from '../../dungeon/levels.js';
import { STRIKE_PATTERNS } from '../../data/signatures.js';
import { strikeStyleOf, IMPACTS } from '../../data/strikeStyles.js';
import { ENEMIES_BY_ID } from '../../data/enemies.js';
import { SKILL_DEFS } from '../../data/skills.js';
import { earUp, isEarLicker, lickFree, lickAim } from '../girls/stage4/earLick.js';
import { isFoxClone, foxMain, spawnFoxClone } from '../girls/stage4/foxClones.js';
import { DECO } from '../../dungeon/tiles.js';
import { softWebMul } from '../drainLevel.js';
import { webSkillMul } from '../skillTree.js';

let serial = 1;

export const signatureStrikeMethods = {
  strikes() {
    return this.exp?.strikes ?? (this.exp ? (this.exp.strikes = []) : []);
  },

  // ---------- A 新しい予告 ----------
  /** 予告のマスの組を作る：[{ tiles, delay, order, fake, holes }] */
  strikeGroups(e, s) {
    const S = this.B.signature.strike;
    const hero = this.exp.hero;
    const map = this.exp.map;
    const walk = (t) => map.isWalkable(t.x, t.y);
    const uniq = (list) => { const seen = new Set(); return list.filter((t) => { const k = key(t.x, t.y); if (seen.has(k)) return false; seen.add(k); return true; }); };
    const around = (cx, cy, r, f = () => true) => { const out = []; for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (f(x, y)) out.push({ x, y }); return out; };
    const delay = s.delay ?? S.delay;
    switch (s.pattern) {
      case 'timed': {
        const tiles = areaTiles(s.area ?? { shape: 'blast', r: 1 }, e.tx, e.ty, hero.tx, hero.ty).filter(walk);
        return [{ tiles: uniq(tiles), delay: s.delay ?? S.timedDelay }];
      }
      case 'predict': {
        // 主人公が向いている先（＝次に動きそうなマス）を中心に十字。いまのマスは塗らない（止まれば外れる）
        const d = hero.dir ?? { dx: 0, dy: 1 };
        let cx = hero.tx + (d.dx || 0);
        let cy = hero.ty + (d.dy || 0);
        if (!map.isWalkable(cx, cy)) { cx = hero.tx; cy = hero.ty; }
        const tiles = [{ x: cx, y: cy }, { x: cx + 1, y: cy }, { x: cx - 1, y: cy }, { x: cx, y: cy + 1 }, { x: cx, y: cy - 1 }]
          .filter((t) => walk(t) && !(t.x === hero.tx && t.y === hero.ty));
        return [{ tiles: uniq(tiles), delay, center: { x: cx, y: cy } }];
      }
      case 'safe': {
        const r = s.r ?? S.safeR;
        // 穴のうち 1 つは、必ず 1 歩で入れる隣のマス（壁の角を斜めに抜けない）。残りは 2 マス先まで
        const near = around(hero.tx, hero.ty, 1, (x, y) => (x !== hero.tx || y !== hero.ty) && this.sigFree(x, y) && canStep(this.exp.walk.bind(this.exp), hero.tx, hero.ty, x - hero.tx, y - hero.ty)
          && climbOk(map, hero.tx, hero.ty, x, y));   // 2026-12-12：よじ登れない高台の上は、逃げ場にしない
        if (!near.length) return [];
        const holes = [near[Math.floor(Math.random() * near.length)]];
        const cand = around(hero.tx, hero.ty, 2, (x, y) => chebyshev(x, y, hero.tx, hero.ty) >= 1 && this.sigFree(x, y) && !holes.some((h) => h.x === x && h.y === y));
        const n = s.holes ?? S.safeHoles;
        while (holes.length < n && cand.length) holes.push(cand.splice(Math.floor(Math.random() * cand.length), 1)[0]);
        const isHole = (x, y) => holes.some((h) => h.x === x && h.y === y);
        const tiles = around(hero.tx, hero.ty, r, (x, y) => map.isWalkable(x, y) && !isHole(x, y));
        return [{ tiles, delay, holes }];
      }
      case 'ripple': {
        // その子から、波紋が 1 ターンに 1 マスずつ広がる（すでに弾けた内側へ入れば、よけられる）
        const waves = s.waves ?? S.waves;
        const d0 = Math.max(1, chebyshev(e.tx, e.ty, hero.tx, hero.ty) - 1);
        const out = [];
        for (let k = 0; k < waves; k++) {
          const ring = d0 + k;
          out.push({ tiles: around(e.tx, e.ty, ring, (x, y) => chebyshev(x, y, e.tx, e.ty) === ring && map.isWalkable(x, y)), delay: delay + k, order: k + 1 });
        }
        return out.filter((g) => g.tiles.length);
      }
      case 'rhythm': {
        // 市松が、拍ごとに交互に光る（1 拍目は主人公のいる色）。縦か横に 1 歩ずつ踊ればよけられる
        const waves = s.waves ?? S.waves;
        const r = s.r ?? S.rhythmR;
        const par = (hero.tx + hero.ty) & 1;
        const out = [];
        for (let k = 0; k < waves; k++) {
          const p = (par + k) & 1;
          out.push({ tiles: around(hero.tx, hero.ty, r, (x, y) => ((x + y) & 1) === p && map.isWalkable(x, y)), delay: delay + k, order: k + 1 });
        }
        return out;
      }
      case 'bounce': {
        const tiles = this.bounceRay(e.tx, e.ty, hero.tx, hero.ty, s.len ?? S.bounceLen, s.bounces ?? S.bounces);
        return tiles.length ? [{ tiles, delay }] : [];
      }
      case 'feint': {
        // 目立つ予告（十字）は、うそ。本命は斜めの 4 マス（しっぽの印）。動かなければ、どちらにも当たらない
        const fake = [{ x: hero.tx, y: hero.ty }, { x: hero.tx + 1, y: hero.ty }, { x: hero.tx - 1, y: hero.ty }, { x: hero.tx, y: hero.ty + 1 }, { x: hero.tx, y: hero.ty - 1 },
          { x: hero.tx + 2, y: hero.ty }, { x: hero.tx - 2, y: hero.ty }, { x: hero.tx, y: hero.ty + 2 }, { x: hero.tx, y: hero.ty - 2 }].filter(walk);
        const real = [[1, 1], [1, -1], [-1, 1], [-1, -1], [2, 2], [2, -2], [-2, 2], [-2, -2]].map(([dx, dy]) => ({ x: hero.tx + dx, y: hero.ty + dy })).filter(walk);
        return [{ tiles: fake, delay, fake: true }, { tiles: real, delay, real: true }];
      }
      case 'charm': {
        const tiles = this.charmShape(s.charm ?? this.charmOf(e), e, hero).filter(walk);
        return tiles.length ? [{ tiles: uniq(tiles), delay }] : [];
      }
      case 'landing': {
        const tiles = around(hero.tx, hero.ty, s.r ?? 1, (x, y) => map.isWalkable(x, y));
        return [{ tiles, delay: s.delay ?? S.landDelay, center: { x: hero.tx, y: hero.ty }, landing: true }];
      }
      case 'kit': {
        // その子のしくみが決めるマス（2026-12-30。水の都の子。battle/girls/lagoon/ の strikeTiles）
        const tiles = (this.duetTiles?.(e) ?? this.girlHook('strikeTiles', e, s) ?? []).filter(walk);   // duetTiles：重ね看板で、形が変わる子（combatLagoonDuo.js）
        return tiles.length ? [{ tiles: uniq(tiles), delay }] : [];
      }
      default: {
        const tiles = areaTiles(s.area ?? { shape: 'blast', r: 1 }, e.tx, e.ty, hero.tx, hero.ty).filter(walk);
        return [{ tiles: uniq(tiles), delay }];
      }
    }
  },

  /** 壁で跳ね返る直線（(x0,y0) から (tx,ty) の向きへ len マス。bounces 回まで跳ね返る） */
  bounceRay(x0, y0, tx, ty, len, bounces) {
    const map = this.exp.map;
    let dx = Math.sign(tx - x0);
    let dy = Math.sign(ty - y0);
    if (!dx && !dy) return [];
    const out = [];
    let x = x0;
    let y = y0;
    let left = bounces;
    for (let guard = 0; out.length < len && guard < 64; guard++) {
      const nx = x + dx;
      const ny = y + dy;
      if (!map.isWalkable(nx, ny)) {
        if (left <= 0) break;
        left -= 1;
        // 斜めは、ぶつかった面で跳ね返る。まっすぐは、来た道を戻る
        const bx = dx && !map.isWalkable(x + dx, y);
        const by = dy && !map.isWalkable(x, y + dy);
        if (dx && dy && bx && !by) dx = -dx;
        else if (dx && dy && by && !bx) dy = -dy;
        else { dx = -dx; dy = -dy; }
        continue;
      }
      x = nx;
      y = ny;
      out.push({ x, y, reflected: left < bounces });
    }
    return out;
  },

  /** 予告を刻む。刻んだ組の数 */
  placeStrike(e, s) {
    s = this.aftermathStrikeBoost?.(e, s) ?? s;   // 主人公の力を溜めていれば、そのぶん強い（セクシーバニーの充填）
    const groups = this.strikeGroups(e, s);
    if (!groups.length) return 0;
    const th = this.theme(e);
    const awake = this.sigAwake(e);
    const group = serial++;
    const P = STRIKE_PATTERNS[s.pattern] ?? STRIKE_PATTERNS.area;
    const style = strikeStyleOf(e.speciesId, s.attr ?? ENEMIES_BY_ID[e.speciesId]?.attr);
    for (const g of groups) {
      const terr = this.strikeTerrain(e, g.tiles, style, g.holes, s.pattern !== 'kit' && !this.duetCasting);   // 高低差（2026-12-03）。水の都の子の形は、1 歩でよけられるように決めてあるので、高い所からも広げない
      g.tiles = terr.tiles;
      g.blocked = terr.blocked;
      g.high = terr.high;
    }
    if (!groups.some((g) => g.tiles.length)) return 0;
    for (const g of groups) {
      if (!g.tiles.length) continue;   // 高低差で、まるごと届かない組
      this.strikes().push({
        style, blocked: g.blocked ?? [], high: Boolean(g.high), ownerLevel: hasLevels(this.exp.map) ? standTop(this.exp.map, e.tx, e.ty) : 0,
        id: serial++, group, owner: e.id, ox: e.tx, oy: e.ty, skillId: this.castingId ?? null, species: e.speciesId, pattern: s.pattern ?? 'area', born: this.exp.turnCount,
        tiles: g.tiles, holes: g.holes ?? null, center: g.center ?? null, delay: this.duetCasting ? 1 : g.delay, total: this.duetCasting ? 1 : g.delay, order: g.order ?? 0,   // 重ね看板：みんな、次の番に弾ける
        fake: Boolean(g.fake), real: Boolean(g.real), landing: Boolean(g.landing), mark: Boolean(s.mark),   // mark：味方への合図（主人公には当たらない）
        mpRate: s.mpRate ?? this.B.signature.strike.mpRate, attr: s.attr ?? ENEMIES_BY_ID[e.speciesId]?.attr ?? null,
        status: s.status ?? null, label: s.label ?? P.label, color: th.main, sub: th.glow, awake,
        charm: s.pattern === 'charm' ? (s.charm ?? this.charmOf(e)) : (s.charm ?? null)
      });
    }
    if (groups.some((g) => g.landing)) e.sigCrouch = { group, until: this.exp.turnCount + 99 };   // 跳び上がった：降りてくるまで動かない
    const b = this.body(e);
    const mul = this.sigFxMul(e);
    this.fx({ type: 'swirl', x: b.x, y: b.y - 14, shapes: [style.shape, 'heart', 'heartLine'], colors: [th.main, th.glow, awake ? AWAKE_GOLD : '#ffffff'], count: Math.round(22 * mul), r0: 20, r1: 110, turns: 1.0, life: 1.0, size: [5, 10], glow: true });
    this.strikeCastFx(e, groups, style, s.pattern);
    const hint = {
      timed: `${groups[0].delay} ターン後に弾ける！`, predict: '動く先を読まれている――止まれば外れる', safe: 'ハートの穴へ！',
      ripple: '波紋が広がる――内側へ', rhythm: '拍に合わせて、1 歩ずつ', bounce: '壁で跳ね返る！', feint: 'しっぽの印が、本命……？',
      landing: '跳ぶ構え――！ 印の上に、降ってくる'
    }[s.pattern] ?? s.hint ?? '予告の外へ';
    this.emit('se', { id: 'sigMark', tx: e.tx, ty: e.ty });
    if (!this.duetCasting) {   // 重ね看板：よけ方と記録は、二人ぶんを 1 つにまとめて出す（combatLagoonDuo.duetShow）
      // よけ方は、上の技名の札の下の行に（2026-12-31：前は主人公の頭の上にも出していて、吹き出しや「あと 1」と重なって読めなかった）
      this.emit('skillName', { key: this.castingId ?? `strike:${e.speciesId}`, title: s.label ?? P.label, sub: hint, tip: true, attr: s.attr ?? ENEMIES_BY_ID[e.speciesId]?.attr ?? null, color: awake ? AWAKE_GOLD : th.main, holdSec: 2.4 });
      this.emit('log', s.mark ? 'sigMarkSet' : 'sigStrikeSet', { name: e.name, label: s.label ?? P.label, hint: s.hint });
    }
    if (this.exp.travel) this.exp.stopTravel?.('予告');
    if (groups.some((g) => g.landing)) {
      this.emit('anim', { unit: e, tag: 'skill_sexyPose' });
      this.fx({ type: 'flow', from: b, to: { x: b.x, y: b.y - 220 }, shapes: ['heart', 'dot'], colors: [th.main, '#ffffff'], count: 12, life: 0.4, spanSec: 0.2, arc: 0, size: [5, 9], glow: true });
    }
    return groups.length;
  },

  /** 予告が弾ける（sigTurn から） */
  fireStrike(k, busy) {
    const owner = this.ownerOf(k.owner);
    const hero = this.exp.hero;
    if (!owner) return;
    if (k.pattern === 'kit' && (owner.bonding || owner.tx !== k.ox || owner.ty !== k.oy)) { owner.dressing = null; return; }   // 構えた所から動かされた・ほかのことを始めた：光は、弾けずに消える（2026-12-30）
    if (k.landing && owner.sigCrouch?.group === k.group) {
      owner.sigCrouch = null;
      // 降ってくる：真ん中（空いていなければ近く）へ
      const c = k.center;
      const spot = c && this.sigFree(c.x, c.y) ? c : this.freeTilesAround(c.x, c.y, 1, 1, true)[0];
      if (spot) {
        const x0 = owner.tx, y0 = owner.ty;
        owner.moveTo(spot.x, spot.y);
        owner.fromX = spot.x; owner.fromY = spot.y;
        this.girlLeap(owner, x0, y0, { sec: 0.42 });   // 2026-12-28：弧を描いて跳んでくる（前は、ぱっと移っていた）
        owner.setDir?.(hero.tx - owner.tx, hero.ty - owner.ty);
        this.exp.refresh?.();
      }
    }
    if (k.mark) { this.girlHook?.('strikePop', owner, k); return; }
    if (busy) return;
    const th = this.theme(owner);
    const mul = this.sigFxMul(owner);
    const at = this.duetAt?.(k) ?? { x: hero.tx, y: hero.ty };   // 重ね看板：先の子に引き寄せられても、弾けたときのマスで決める
    let hit = k.tiles.some((t) => t.x === at.x && t.y === at.y);
    k.hit = hit;
    if (k.fake) {
      const step = Math.max(1, Math.ceil(k.tiles.length / 14));
      k.tiles.forEach((t, i) => {
        if (i % step) return;
        const p = this.body({ tx: t.x, ty: t.y });
        this.fx({ type: 'burst', x: p.x, y: p.y - 10, shapes: ['dot', 'heartLine'], colors: ['#ffffff', th.glow], count: 4, speed: [20, 60], size: [3, 5], life: 0.5 });
      });
    } else this.strikeImpactFx(owner, k, hit);   // 2026-12-03：その子ならではの弾け方
    if (k.fake) {
      if (k.tiles.some((t) => t.x === hero.tx && t.y === hero.ty)) {
        const hb = this.body(hero);
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: 'うっそー♡（そっちは、うそ）', color: th.main, size: 20 });
      }
      return;
    }
    if (k.landing) {
      this.fx({ type: 'shake', power: 0.9 * mul });
      this.fx({ type: 'ring', x: this.body(owner).x, y: this.body(owner).y + 30, r: 120, squash: 0.45, color: th.main, width: 8, alpha: 0.9, life: 0.7 });
      this.emit('se', { id: 'dokkan', tx: owner.tx, ty: owner.ty });
    }
    this.girlHook?.('strikePop', owner, k);   // 女の子ごとのしくみ（弾けたマスに、もやが残る など）
    if (k.noLand) hit = false;   // 跳びついて着く所が無かった（花冠の狼）：体が着いていないので、当たらない
    if (hit) {
      if (k.duet) this.duetHit(k);   // 重ね看板：だれの光に当たったか
      this.voiceCast?.(owner, k.skillId, { at: 0.55, k: 0.6, over: { m: k.mpRate > 0 ? 'drain' : 'charm' } });   // 予告の、続き（battle/skillVoice.js）
      this.sigHit(owner, k);
    } else if (k.duet) this.voiceCast?.(owner, k.skillId, { cut: true });   // 「よけた！」は、みんなの光が弾けてから 1 回（duetSettle）
    else if (!this.strikes().some((o) => o.group === k.group && o !== k && o.delay > 0)) {
      this.voiceCast?.(owner, k.skillId, { cut: true });
      const hb = this.body(hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: 'よけた！', color: '#9fe3ff', size: 20 });
      this.emit('log', 'sigStrikeDodged', { label: k.label });
    }
  },

  /** 予告に当たった */
  sigHit(owner, k) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const th = this.theme(owner);
    const mul = this.sigFxMul(owner);
    this.fx({ type: 'burst', x: hb.x, y: this.head(hero).y, shapes: ['heart', 'lips', 'heartLine'], colors: [th.main, '#ffffff', k.awake ? AWAKE_GOLD : th.glow], count: Math.round(16 * mul), speed: [70, 200 * mul], size: [5, 11], life: 0.8, glow: true });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 40, text: `「${k.label}」――${k.style?.hitText ?? 'つかまった'}♡`, color: k.awake ? AWAKE_GOLD : th.main, size: 24 + (k.awake ? 4 : 0), wobble: 0.1 });
    this.fx({ type: 'burst', delay: 0.1, x: hb.x, y: this.head(hero).y + 10, shapes: [k.style?.shape ?? 'heart', 'heart'], colors: [th.main, '#ffffff', th.glow], count: Math.round(22 * mul), speed: [60, 220], size: [6, 13], life: 1.0, gravity: -20, glow: true });
    this.fx({ type: 'ring', x: hb.x, y: hb.y + 16, r: 100, squash: 0.45, color: th.main, width: 7, alpha: 0.9, life: 0.7 });
    this.fx({ type: 'wash', color: th.main, alpha: 0.2, mode: 'edge', life: 0.9, inSec: 0.04 });
    if (k.awake) this.fx({ type: 'wash', color: th.main, alpha: 0.28, mode: 'full', life: 0.7, inSec: 0.04 });
    this.emit('anim', { unit: hero, tag: 'hit' });
    this.emit('log', 'sigStrikeHit', { label: k.label });
    if (k.status && Math.random() < (k.status.chance ?? 1)) this.handleEvents(this.conditions.addStatus(k.status.id, k.status.turns), owner, null);
    const cond = SKILL_DEFS[ENEMIES_BY_ID[owner.speciesId]?.normalSkill]?.cond;
    if (cond) this.handleEvents(this.conditions.gain(cond.id, 1, { floorKey: this.floorKey() }), owner, null);
    const web = owner?.speciesId ? softWebMul(webSkillMul(this.p, owner.speciesId, k.skillId, this.B), this.B) : 1;   // スキルウェブの「◯◯の吸う量」（2026-12-31：前は、床の予告の技のノードが、効いていなかった）
    const tm = this.strikeHeightMul(owner, k) * web;   // 高低差：見下ろされて強い
    this.lagoonDrained(owner, this.gimmickDrain(owner, k.mpRate * tm, k.attr, k.label, { noFinish: Boolean(k.duet) }));   // 紅の跡・薔薇（combatLagoon.js）。重ね看板：果てるかは、みんなの光が弾けてから
    this.sigStyleHit(owner, k);   // 2026-12-03：その子ならではの効き目（部位ごとの余韻の代わり）
    this.declareTick(owner);
    this.girlHook?.('strikeHit', owner, k);   // 女の子ごとのしくみ（うしろから抱きつき など）
  },

  // ---------- 予告の技：高低差・演出・効き目（2026-12-03） ----------
  /**
   * 高低差で、届くマスを決める：{ tiles, blocked, high }
   *   ground：その子の高さから 2 段以上ちがう床・手すりには届かない／liquid：その子より高い床には届かない／
   *   air：高さに関係なく届く。その子が主人公より 2 段以上高い所にいると、ひとまわり広い（安全の穴はそのまま）
   */
  strikeTerrain(e, tiles, style, holes = null, widen = true) {
    const map = this.exp.map;
    if (!hasLevels(map) || !tiles?.length) return { tiles: tiles ?? [], blocked: [], high: false };
    const spread = IMPACTS[style?.impact]?.spread ?? 'air';
    const top = standTop(map, e.tx, e.ty);
    const low = standLow(map, e.tx, e.ty);
    const keep = [];
    const blocked = [];
    for (const t of tiles) {
      const tl = standLow(map, t.x, t.y);
      const tt = standTop(map, t.x, t.y);
      let ok = true;
      if (spread === 'ground') ok = tl <= top + 1 && tt >= low - 1 && map.decoAt?.(t.x, t.y) !== DECO.RAIL;
      else if (spread === 'liquid') ok = tl <= top;
      (ok ? keep : blocked).push(t);
    }
    let high = false;
    const hero = this.exp.hero;
    if (widen && spread === 'air' && hero && top - standTop(map, hero.tx, hero.ty) >= 2) {
      high = true;
      const seen = new Set(keep.map((t) => key(t.x, t.y)));
      const isHole = (x, y) => (holes ?? []).some((h) => h.x === x && h.y === y);
      for (const t of [...keep]) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = t.x + dx;
        const y = t.y + dy;
        if (seen.has(key(x, y)) || !map.isWalkable(x, y) || isHole(x, y)) continue;
        seen.add(key(x, y));
        keep.push({ x, y, high: true });
      }
    }
    return { tiles: keep, blocked, high };
  },

  /** 当たったときの高低差の倍率：その子より 2 段以上低い所 → 見下ろされて強い */
  strikeHeightMul(owner, k) {
    const map = this.exp.map;
    const hero = this.exp.hero;
    if (!hasLevels(map) || !owner) return 1;
    const diff = (k.ownerLevel ?? standTop(map, owner.tx, owner.ty)) - standTop(map, hero.tx, hero.ty);
    if (diff >= 2) {
      const hb = this.body(hero);
      this.fx({ type: 'callout', se: ['heelStep', 1.2], delay: 0.2, x: hb.x, y: this.head(hero).y - 104, text: '高い所から、見下ろされて……（強い）', color: '#ffd6ec', size: 15, life: 1.4 });
      return this.B.signature.strike.lookDownMul ?? 1.25;
    }
    return 1;
  },

  /** 予告を刻んだときの演出：その子から予告の真ん中へ、印が飛ぶ。真ん中に大きな魔法陣 */
  strikeCastFx(e, groups, style, pattern = null) {
    const th = this.theme(e);
    const b = this.body(e);
    const all = groups.flatMap((g) => g.tiles ?? []);
    if (!all.length) return;
    const c = all.reduce((a, t) => ({ x: a.x + t.x / all.length, y: a.y + t.y / all.length }), { x: 0, y: 0 });
    const pc = this.body({ tx: Math.round(c.x), ty: Math.round(c.y) });
    this.fx({ type: 'flow', from: { x: b.x, y: this.head(e).y }, to: { x: pc.x, y: pc.y - 20 }, shapes: [style.shape, 'heart'], colors: [th.main, '#ffffff'], count: 22, size: [5, 10], life: 0.5, arc: 60, glow: true });
    this.fx({ type: 'glyph', delay: 0.35, x: pc.x, y: pc.y + 10, style: style.shape, r: 90 + 8 * Math.min(10, all.length / 3), color: th.main, sub: '#ffffff', life: 1.6, spin: 0.8 });
    if (pattern !== 'kit' && !this.duetCasting) this.fx({ type: 'callout', delay: 0.1, x: b.x, y: this.head(e).y - 52, text: `${IMPACTS[style.impact]?.label ?? ''}の予告……♡`, color: th.main, size: 16, life: 1.3 });
  },

  /** 弾ける演出：女の子ごとの弾け方（data/strikeStyles.js の impact） */
  strikeImpactFx(owner, k, hit) {
    const st = k.style ?? strikeStyleOf(owner.speciesId, k.attr);
    const th = this.theme(owner);
    const mul = this.sigFxMul(owner);
    const gold = k.awake ? AWAKE_GOLD : th.glow;
    const cols = [th.main, '#ffffff', gold];
    const sh = [st.shape, 'heart'];
    const tiles = k.tiles;
    if (!tiles.length) return;
    const step = Math.max(1, Math.ceil(tiles.length / 16));
    const at = (t) => this.body({ tx: t.x, ty: t.y });
    const c = tiles.reduce((a, t) => ({ x: a.x + t.x / tiles.length, y: a.y + t.y / tiles.length }), { x: 0, y: 0 });
    const pc = this.body({ tx: Math.round(c.x), ty: Math.round(c.y) });
    const ob = this.body(owner);
    const each = (fn) => tiles.forEach((t, i) => { if (i % step === 0) fn(at(t), i / step); });
    switch (st.impact) {
      case 'stamp':
        each((p, i) => {
          this.fx({ type: 'glyph', delay: 0.03 * i, x: p.x, y: p.y + 6, style: st.shape, r: 46, color: th.main, sub: '#ffffff', life: 0.9, spin: 0.4 });
          this.fx({ type: 'burst', delay: 0.03 * i + 0.05, x: p.x, y: p.y - 10, shapes: sh, colors: cols, count: Math.round(5 * mul), speed: [50, 140], size: [5, 10], life: 0.6, glow: true });
        });
        this.fx({ type: 'flow', from: { x: pc.x, y: pc.y - 360 }, to: { x: pc.x, y: pc.y - 10 }, shapes: [st.shape], colors: [th.main, '#ffffff'], count: 6, size: [26, 40], life: 0.28, spread: 4, glow: true });
        break;
      case 'drop':
        each((p, i) => {
          this.fx({ type: 'flow', delay: 0.04 * i, from: { x: p.x + 10, y: p.y - 300 }, to: { x: p.x, y: p.y - 12 }, shapes: [st.shape], colors: [th.main, gold], count: 3, size: [14, 22], life: 0.32, spread: 3, glow: true });
          this.fx({ type: 'ring', delay: 0.04 * i + 0.32, x: p.x, y: p.y + 14, r: 44, squash: 0.45, color: th.main, width: 6, alpha: 0.9, life: 0.5 });
          this.fx({ type: 'burst', delay: 0.04 * i + 0.34, x: p.x, y: p.y, shapes: sh, colors: cols, count: Math.round(6 * mul), speed: [70, 180], size: [5, 10], life: 0.6, gravity: 160 });
        });
        this.fx({ type: 'ring', delay: 0.36, x: pc.x, y: pc.y + 20, r: 160, squash: 0.45, color: '#ffffff', width: 4, alpha: 0.7, life: 0.8 });
        break;
      case 'rain':
        each((p, i) => {
          for (let r = 0; r < 2; r++) this.fx({ type: 'flow', delay: Math.random() * 0.45, from: { x: p.x - 40 + Math.random() * 30, y: p.y - 280 }, to: { x: p.x, y: p.y - 8 }, shapes: [st.shape], colors: [th.main, '#ffffff'], count: 2, size: [8, 14], life: 0.3, spread: 6, glow: true });
          this.fx({ type: 'burst', delay: 0.3 + Math.random() * 0.4, x: p.x, y: p.y - 6, shapes: sh, colors: cols, count: Math.round(4 * mul), speed: [30, 110], size: [4, 8], life: 0.5, gravity: -30 });
        });
        break;
      case 'pillar':
        each((p, i) => {
          this.fx({ type: 'beam', delay: 0.04 * i, from: { x: p.x, y: p.y + 8 }, to: { x: p.x, y: p.y - 260 }, color: th.main, width: 16, life: 0.55 });
          this.fx({ type: 'burst', delay: 0.04 * i, x: p.x, y: p.y - 30, shapes: sh, colors: cols, count: Math.round(6 * mul), speed: [40, 120], size: [5, 9], life: 0.9, gravity: -120, glow: true });
        });
        break;
      case 'foxfire':
        each((p, i) => {
          this.fx({ type: 'swirl', delay: 0.05 * i, x: p.x, y: p.y - 24, shapes: ['flame', st.shape], colors: [th.main, '#ffd36b', '#ffffff'], count: Math.round(8 * mul), r0: 40, r1: 6, turns: 1.2, life: 0.6, size: [6, 11], glow: true });
          this.fx({ type: 'burst', delay: 0.05 * i + 0.5, x: p.x, y: p.y - 20, shapes: ['flame', 'heart'], colors: ['#ffd36b', th.main], count: Math.round(6 * mul), speed: [40, 140], size: [5, 10], life: 0.7, gravity: -90 });
        });
        break;
      case 'feather':
        each((p, i) => {
          this.fx({ type: 'flow', delay: 0.05 * i, from: { x: p.x - 30, y: p.y - 240 }, to: { x: p.x, y: p.y - 10 }, shapes: [st.shape, 'heart'], colors: [th.main, '#ffffff', gold], count: 4, size: [8, 14], life: 0.7, arc: 40, spread: 10 });
          this.fx({ type: 'ring', delay: 0.05 * i + 0.6, x: p.x, y: p.y + 12, r: 34, squash: 0.45, color: '#ffffff', width: 3, alpha: 0.8, life: 0.5 });
        });
        break;
      case 'notes':
        each((p, i) => {
          this.fx({ type: 'burst', delay: 0.05 * i, x: p.x, y: p.y - 18, shapes: ['note', st.shape, 'heart'], colors: cols, count: Math.round(7 * mul), speed: [40, 130], size: [6, 11], life: 0.9, gravity: -80, glow: true });
          this.fx({ type: 'ring', delay: 0.05 * i, x: p.x, y: p.y + 12, r: 38, squash: 0.45, color: th.main, width: 4, alpha: 0.85, life: 0.6 });
        });
        break;
      case 'cards':
        each((p, i) => {
          this.fx({ type: 'flow', delay: 0.03 * i, from: { x: ob.x, y: this.head(owner).y }, to: { x: p.x, y: p.y - 12 }, shapes: [st.shape], colors: ['#ffffff', th.main], count: 2, size: [10, 14], life: 0.35, arc: 80 });
          this.fx({ type: 'burst', delay: 0.03 * i + 0.35, x: p.x, y: p.y - 10, shapes: ['coin', 'heart', 'star'], colors: ['#ffd36b', th.main, '#ffffff'], count: Math.round(6 * mul), speed: [60, 160], size: [5, 9], life: 0.7, gravity: 120 });
        });
        break;
      case 'wave':
        for (let i = 0; i < 4; i++) this.fx({ type: 'ring', delay: 0.1 * i, x: ob.x, y: ob.y + 18, r: 70 + 90 * i, squash: 0.45, color: i % 2 ? '#ffffff' : th.main, width: 12 - 2 * i, alpha: 0.9, life: 0.7 });
        each((p, i) => this.fx({ type: 'burst', delay: 0.05 + 0.02 * i, x: p.x, y: p.y - 8, shapes: sh, colors: cols, count: Math.round(6 * mul), speed: [50, 150], size: [6, 12], life: 0.8, gravity: -40, glow: true }));
        break;
      case 'stomp':
        each((p, i) => {
          this.fx({ type: 'glyph', delay: 0.06 * i, x: p.x, y: p.y + 6, style: st.shape, r: 52, color: th.main, sub: '#ffffff', life: 0.8, spin: 0 });
          this.fx({ type: 'ring', delay: 0.06 * i + 0.08, x: p.x, y: p.y + 14, r: 56, squash: 0.4, color: '#ffffff', width: 5, alpha: 0.8, life: 0.5 });
          this.fx({ type: 'burst', delay: 0.06 * i + 0.08, x: p.x, y: p.y + 6, shapes: ['dot', 'heart'], colors: [th.glow, '#ffffff'], count: Math.round(5 * mul), speed: [40, 110], size: [3, 7], life: 0.5, gravity: 60 });
        });
        break;
      case 'grab':
        each((p, i) => {
          this.fx({ type: 'flow', delay: 0.04 * i, from: { x: p.x, y: p.y + 14 }, to: { x: p.x, y: p.y - 70 }, shapes: [st.shape], colors: [th.main, '#ffffff'], count: 3, size: [10, 16], life: 0.3, spread: 8, glow: true });
          this.fx({ type: 'burst', delay: 0.04 * i + 0.28, x: p.x, y: p.y - 60, shapes: sh, colors: cols, count: Math.round(5 * mul), speed: [30, 100], size: [5, 9], life: 0.6 });
        });
        break;
      case 'liquid':
      case 'slime':
        each((p, i) => {
          this.fx({ type: 'burst', delay: 0.03 * i, x: p.x, y: p.y - 10, shapes: ['drop', st.shape, 'bubble'], colors: [th.main, '#ffffff', gold], count: Math.round(8 * mul), speed: [60, 190], size: [5, 11], life: 0.8, gravity: 260 });
          this.fx({ type: 'ring', delay: 0.03 * i + 0.1, x: p.x, y: p.y + 14, r: 40, squash: 0.4, color: th.main, width: 5, alpha: 0.75, life: 0.7 });
        });
        this.fx({ type: 'cloud', from: { x: pc.x, y: pc.y - 10 }, colors: [th.main, th.glow], count: 10, r: [20, 60], life: 1.2 });
        break;
      default:
        each((p, i) => this.fx({ type: 'burst', delay: 0.02 * i, x: p.x, y: p.y - 14, shapes: sh, colors: cols, count: Math.round(6 * mul), speed: [60, 170 * mul], size: [4, 9], life: 0.6, glow: true }));
    }
    // 擬音：予告の真ん中に、大きく
    this.fx({ type: 'callout', delay: 0.25, x: pc.x, y: pc.y - 90, text: st.word, color: k.awake ? AWAKE_GOLD : th.main, size: 30 + (hit ? 4 : 0), life: 1.4, wobble: 0.08 });
    this.emit('se', { id: st.se ?? 'sigStrike', tx: Math.round(c.x), ty: Math.round(c.y), gain: k.awake ? 1.1 : 0.9 });
    this.emit('se', { id: 'sigStrike', tx: Math.round(c.x), ty: Math.round(c.y), delay: 0.15, gain: 0.6 });
  },

  /** 当たったときの、その子ならではの効き目（data/strikeStyles.js の hit）。段・梯子の上なら、転げ落ちる */
  sigStyleHit(owner, k) {
    if (!owner || this.bound || this.defeated || this.solo) return;
    const hero = this.exp.hero;
    const map = this.exp.map;
    const hb = this.body(hero);
    const st = k.style ?? strikeStyleOf(owner.speciesId, k.attr);
    const plus = k.awake ? 1 : 0;
    // 段・梯子の上：転げ落ちる（低い側へ 1 マス。動けない）
    const stair = hasLevels(map) ? stairAt(map, hero.tx, hero.ty) : null;
    if (stair) {
      const nx = hero.tx + stair.dx;
      const ny = hero.ty + stair.dy;
      if (this.exp.walk(nx, ny) && !this.exp.unitAt(nx, ny)) {
        const x0 = hero.tx, y0 = hero.ty;
        hero.moveTo(nx, ny);
        hero.fromX = nx; hero.fromY = ny;
        hero.glide = { fx: x0, fy: y0, at: nowSec(), dur: 0.42, ease: 'out', slide: { dx: stair.dx, dy: stair.dy } };   // すべり落ちる（2026-12-28。前は、下のマスへ、ぱっと移った）
        this.exp.refresh?.();
      }
      this.handleEvents(this.conditions.addStatus('pinned', 1), owner, null);
      this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(hero).y - 118, text: ladderAt(map, hero.tx, hero.ty) || stair.ladder ? '梯子から、すべり落ちた……' : '段から、転げ落ちた……', color: '#ffd6ec', size: 17, life: 1.6 });
      this.emit('se', { id: 'tumble', gain: 1 });
    }
    const notes = [];
    for (const h of st.hit ?? []) {
      switch (h.do) {
        case 'status':
          this.handleEvents(this.conditions.addStatus(h.id, (h.turns ?? 2) + plus), owner, null);
          break;
        case 'pull':
          if (this.pullHeroToward?.(owner, h.n + plus)) notes.push('引き寄せられた');
          break;
        case 'push':
          if (this.pushHeroFrom(owner, h.n)) notes.push('突き飛ばされた');
          break;
        case 'turn':
          hero.setDir(Math.sign(hero.tx - owner.tx) || 1, Math.sign(hero.ty - owner.ty));
          notes.push('背中を向けさせられた');
          break;
        case 'spill':
          this.later(0.3, () => this.spillFrom?.(owner, h.n, { near: true, noCallout: true, log: `「${k.label}」で、経験値がこぼれた` }));
          break;
        case 'weak':
          this.gainWeakness?.(h.id, h.pct ?? 1, { delay: 0.9 });
          break;
        case 'ear':
          earUp(this, h.n);
          if (isEarLicker(owner, this) && lickFree(this, owner)) lickAim(this, owner, { fast: true });
          notes.push('耳がとろける');
          break;
        case 'lure': {
          let n = 0;
          for (const u of this.exp.units) if (u.kind === 'enemy' && u.hp > 0 && u !== owner && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= h.r) { u.lured = true; u.noticed = true; n += 1; }
          if (n) notes.push(`まわりの子 ${n} 人に気づかれた`);
          break;
        }
        case 'mp':
          this.gimmickDrain(owner, h.rate, k.attr, k.label, { noFinish: true, quiet: true });
          break;
        case 'shrink': {
          const run = this.save.currentRun;
          run.shrinkUntil = Math.max(run.shrinkUntil ?? -1, (this.exp.turnCount ?? 0) + h.turns + plus);
          this.exp.refresh?.();
          notes.push('小さくされた');
          break;
        }
        case 'seal':
          this.sealHero?.({ turns: h.turns, by: owner, label: `${owner.name}の封印`, color: this.theme(owner).main });
          break;
        case 'clone': {
          const main = isFoxClone(owner) ? foxMain(this, owner) : owner;
          if (!main) break;
          const spots = this.freeTilesAround?.(hero.tx, hero.ty, 1, 1, true) ?? [];
          let n = 0;
          for (const t of spots.slice(0, h.n + plus)) if (spawnFoxClone(this, main, { at: t, hpMul: 0.3, max: 4 })) n += 1;
          if (n) notes.push(`となりに、分身が ${n} 体`);
          break;
        }
        default: break;
      }
    }
    if (notes.length) this.fx({ type: 'callout', delay: 0.45, x: hb.x, y: this.head(hero).y - 78, text: notes.join('・'), color: k.awake ? AWAKE_GOLD : this.theme(owner).main, size: 17, life: 1.8 });
    this.emit('log', 'girlNote', { text: `${owner.name}の「${k.label}」：${st.hitText}${notes.length ? `（${notes.join('・')}）` : ''}` });
  }
};
