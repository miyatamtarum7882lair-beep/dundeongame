// File: src/battle/combatSignature.js
// Combat のメソッド群：女の子それぞれの「看板の攻め」の共通のしくみ。数値は balance.js の signature、種族の性質は data/signatures.js
//   技の setup（combatGimmick.applySetup から）
//     strike  … A 新しい予告。床に刻み、delay ターン後（主人公の番の終わり）に弾ける。そのマスにいなければ外れ
//                pattern：timed（3・2・1）/ predict（動く先を読む）/ safe（ハートの穴だけ安全）/ ripple（波紋が広がる）/
//                         rhythm（市松が交互に光る）/ bounce（壁で跳ね返る直線）/ feint（うその予告。本命にはしっぽの印）/
//                         landing（跳び上がって、2 ターン後に降ってくる）/ area（範囲の形 area をそのまま）
//     terrain … B 地形を変える。slick（ぬるぬる床）/ scent（漂う香り）/ sofa（座りこむ家具）/ light（寄ってくるスポットライト）/
//                stage（その子の舞台）/ fence（ハートの柵 = 主人公だけ通れない。叩いて壊せる）
//     push    … 押し出し（pull: true で引き寄せ）。壁に押しつけられると、壁ドン
//     dark    … 部屋を暗くする。遠くの子の予告が見えない
//     declare … C 絶頂の宣言。その子の技が count 回当たると、一気にとどめ。叩く・離れて耐えると抗える
//     present … チャームポイントの見せつけ。turns ターンのあいだ、その子を叩くと、必ずそのチャームポイントに触れてしまう
//   チャームポイント技：strike の pattern: 'charm' は、その子のチャームポイントの形（唇・胸・桃尻・足あと・手）に床が光る
//                       strike / terrain に charm: 部位 を書くと、当たったときに部位ごとの余韻が残る（balance.js の signature.charm）
//   種族の性質（data/signatures.js）：edge（寸止め）/ permit（許しのささやき）/ afterglowChase（余韻への追い打ち）/ sync（合わせ技）
//   スキルツリーが魔性の子：演出が豪華になり、setup.awake の数値に置き換わる
//   2026-12-03 作り直し：予告の技は、女の子ごとに見た目・弾け方・当たったときの効き目が違う（data/strikeStyles.js）。
//     高低差を見る（strikeTerrain）：床を伝う技は 2 段ちがう床・手すりを越えない／流れる技は高い床へ上らない／降る技は高台から広く。
//     段・梯子の上で当たると転げ落ちる。その子より 2 段以上低い所で当たると、見下ろされて強い
import { chebyshev, canStep } from '../dungeon/gridMath.js';
import { eventHostOf } from './girls/girlEvent.js';
import { areaTiles } from './combatIntents.js';
import { SKILL_DEFS } from '../data/skills.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { treeComplete } from './skillTree.js';
import { signatureTraitsOf, STRIKE_PATTERNS, TERRAIN_KINDS, CHARM_LOOK } from '../data/signatures.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { strikeStyleOf, IMPACTS } from '../data/strikeStyles.js';
import { standLow, standTop, stairAt, ladderAt, hasLevels, climbOk } from '../dungeon/levels.js';
import { DECO } from '../dungeon/generate.js';
import { earUp, lickAim, lickFree, isEarLicker } from './girls/stage4/earLick.js';
import { spawnFoxClone, foxMain, isFoxClone } from './girls/stage4/foxClones.js';

const SIG_KINDS = new Set(['strike', 'terrain', 'push', 'dark', 'declare', 'present']);
const AWAKE_GOLD = '#ffd36b';
const key = (x, y) => `${x},${y}`;
let serial = 1;

export const signatureMethods = {
  // ---------- 状態 ----------
  /** 階の始め（resetGimmicks から） */
  sigReset() {
    if (this.exp) {
      this.exp.strikes = [];
      this.exp.terrain = [];
    }
    this.declare = null;
    this.darkTurns = 0;
  },

  strikes() {
    return this.exp?.strikes ?? (this.exp ? (this.exp.strikes = []) : []);
  },

  terrain() {
    return this.exp?.terrain ?? (this.exp ? (this.exp.terrain = []) : []);
  },

  /** その子の力が目覚めているか（演出が豪華になる） */
  sigAwake(e) {
    return Boolean(e && e.kind === 'enemy' && treeComplete(this.p, e.speciesId));   // スキルツリーの魔性
  },

  /** 目覚めた子なら、setup.awake の数値に置き換える */
  sigResolve(e, s) {
    return this.sigAwake(e) && s.awake ? { ...s, ...s.awake } : s;
  },

  /** 演出の濃さ（目覚めた子は fxMul 倍） */
  sigFxMul(e) {
    return this.sigAwake(e) ? this.B.signature.awake.fxMul : 1;
  },

  /** 目覚めた子の上乗せ演出：金色の冠と、もう一枚の和音 */
  sigAwakeFlourish(e, text = null) {
    if (!this.sigAwake(e)) return;
    const b = this.body(e);
    const th = this.theme(e);
    this.fx({ type: 'ring', x: b.x, y: b.y + 30, r: 110, squash: 0.45, color: AWAKE_GOLD, width: 7, alpha: 0.9, life: 1.1, glow: true });
    this.fx({ type: 'burst', x: b.x, y: this.head(e).y - 10, shapes: ['star', 'heart'], colors: [AWAKE_GOLD, th.main, '#ffffff'], count: 26, speed: [80, 240], size: [5, 10], life: 1.1, gravity: -30, glow: true });
    this.fx({ type: 'wash', color: th.main, alpha: 0.22, mode: 'edge', life: 0.9, inSec: 0.05 });
    if (text) this.fx({ type: 'callout', delay: 0.15, x: b.x, y: this.head(e).y - 78, text, color: AWAKE_GOLD, size: 17, life: 1.6 });
    this.emit('se', { id: 'sigAwake', tx: e.tx, ty: e.ty, delay: 0.1 });
  },

  ownerOf(id) {
    return this.exp.units.find((u) => u.id === id && u.kind === 'enemy' && u.hp > 0) ?? null;
  },

  /** 主人公が立てる空きマスか（女の子・結界が無い） */
  sigFree(x, y) {
    return this.exp.map.isWalkable(x, y) && !this.exp.unitAt(x, y) && !this.barrierAt?.(x, y);
  },

  // ---------- 技の setup ----------
  /** この仕掛けを、いま使えないか（gimmickSkillBlocked から）。知らない種類は false */
  sigSetupBlocked(e, s) {
    if (!SIG_KINDS.has(s.kind)) return false;
    const S = this.B.signature;
    const hero = this.exp.hero;
    switch (s.kind) {
      case 'strike': {
        const groups = new Set(this.strikes().filter((k) => k.owner === e.id).map((k) => k.group));
        return groups.size >= S.strike.maxPerOwner;
      }
      case 'terrain':
        return this.terrain().some((t) => t.owner === e.id && t.kind === s.terrain);
      case 'push':
        return chebyshev(e.tx, e.ty, hero.tx, hero.ty) > (s.range ?? 1);
      case 'dark':
        return (this.darkTurns ?? 0) > 0;
      case 'declare':
        return Boolean(this.declare) || (e.declareCd ?? -1) > this.exp.turnCount;
      case 'present':
        return (e.presenting?.until ?? -1) >= this.exp.turnCount || chebyshev(e.tx, e.ty, hero.tx, hero.ty) > (s.range ?? 3);
      default:
        return false;
    }
  },

  /** 仕掛けを置く（applySetup から）。知らない種類は null（ほかへ回す） */
  sigSetup(e, s0) {
    if (!SIG_KINDS.has(s0.kind)) return null;
    const s = this.sigResolve(e, s0);
    let ok = false;
    switch (s.kind) {
      case 'strike': ok = this.placeStrike(e, s) > 0; break;
      case 'terrain': ok = this.placeTerrain(e, s) > 0; break;
      case 'push': ok = this.sigPush(e, s); break;
      case 'dark': ok = this.startDark(e, s); break;
      case 'declare': ok = this.startDeclare(e, s); break;
      case 'present': ok = this.startPresent(e, s); break;
      default: break;
    }
    if (ok) this.sigAwakeFlourish(e, '目覚めた力で――♡');
    return ok;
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
      const terr = this.strikeTerrain(e, g.tiles, style, g.holes);   // 高低差（2026-12-03）
      g.tiles = terr.tiles;
      g.blocked = terr.blocked;
      g.high = terr.high;
    }
    if (!groups.some((g) => g.tiles.length)) return 0;
    for (const g of groups) {
      if (!g.tiles.length) continue;   // 高低差で、まるごと届かない組
      this.strikes().push({
        style, blocked: g.blocked ?? [], high: Boolean(g.high), ownerLevel: hasLevels(this.exp.map) ? standTop(this.exp.map, e.tx, e.ty) : 0,
        id: serial++, group, owner: e.id, species: e.speciesId, pattern: s.pattern ?? 'area', born: this.exp.turnCount,
        tiles: g.tiles, holes: g.holes ?? null, center: g.center ?? null, delay: g.delay, total: g.delay, order: g.order ?? 0,
        fake: Boolean(g.fake), real: Boolean(g.real), landing: Boolean(g.landing),
        mpRate: s.mpRate ?? this.B.signature.strike.mpRate, attr: s.attr ?? ENEMIES_BY_ID[e.speciesId]?.attr ?? null,
        status: s.status ?? null, label: s.label ?? P.label, color: th.main, sub: th.glow, awake,
        charm: s.pattern === 'charm' ? (s.charm ?? this.charmOf(e)) : (s.charm ?? null)
      });
    }
    if (groups.some((g) => g.landing)) e.sigCrouch = { group, until: this.exp.turnCount + 99 };   // 跳び上がった：降りてくるまで動かない
    const b = this.body(e);
    const mul = this.sigFxMul(e);
    this.fx({ type: 'swirl', x: b.x, y: b.y - 14, shapes: [style.shape, 'heart', 'heartLine'], colors: [th.main, th.glow, awake ? AWAKE_GOLD : '#ffffff'], count: Math.round(22 * mul), r0: 20, r1: 110, turns: 1.0, life: 1.0, size: [5, 10], glow: true });
    this.strikeCastFx(e, groups, style);
    const hb = this.body(this.exp.hero);
    const hint = {
      timed: `${groups[0].delay} ターン後に弾ける！`, predict: '動く先を読まれている――止まれば外れる', safe: 'ハートの穴へ！',
      ripple: '波紋が広がる――内側へ', rhythm: '拍に合わせて、1 歩ずつ', bounce: '壁で跳ね返る！', feint: 'しっぽの印が、本命……？',
      landing: '跳んだ――！ 降ってくる'
    }[s.pattern] ?? '予告の外へ';
    this.fx({ type: 'callout', delay: 0.25, x: hb.x, y: this.head(this.exp.hero).y - 84, text: `「${s.label ?? P.label}」${hint}`, color: awake ? AWAKE_GOLD : th.main, size: 19, life: 1.9 });
    this.emit('se', { id: 'sigMark', tx: e.tx, ty: e.ty });
    this.emit('log', 'sigStrikeSet', { name: e.name, label: s.label ?? P.label });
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
    if (k.landing && owner.sigCrouch?.group === k.group) {
      owner.sigCrouch = null;
      // 降ってくる：真ん中（空いていなければ近く）へ
      const c = k.center;
      const spot = c && this.sigFree(c.x, c.y) ? c : this.freeTilesAround(c.x, c.y, 1, 1, true)[0];
      if (spot) {
        owner.moveTo(spot.x, spot.y);
        owner.fromX = spot.x; owner.fromY = spot.y;
        owner.setDir?.(hero.tx - owner.tx, hero.ty - owner.ty);
        this.exp.refresh?.();
      }
    }
    if (busy) return;
    const th = this.theme(owner);
    const mul = this.sigFxMul(owner);
    const hit = k.tiles.some((t) => t.x === hero.tx && t.y === hero.ty);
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
    if (hit) this.sigHit(owner, k);
    else if (!this.strikes().some((o) => o.group === k.group && o !== k && o.delay > 0)) {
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
    const tm = this.strikeHeightMul(owner, k);   // 高低差：見下ろされて強い
    this.gimmickDrain(owner, k.mpRate * tm, k.attr, k.label);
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
  strikeTerrain(e, tiles, style, holes = null) {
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
    if (spread === 'air' && hero && top - standTop(map, hero.tx, hero.ty) >= 2) {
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
      this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(hero).y - 104, text: '高い所から、見下ろされて……（強い）', color: '#ffd6ec', size: 15, life: 1.4 });
      return this.B.signature.strike.lookDownMul ?? 1.25;
    }
    return 1;
  },

  /** 予告を刻んだときの演出：その子から予告の真ん中へ、印が飛ぶ。真ん中に大きな魔法陣 */
  strikeCastFx(e, groups, style) {
    const th = this.theme(e);
    const b = this.body(e);
    const all = groups.flatMap((g) => g.tiles ?? []);
    if (!all.length) return;
    const c = all.reduce((a, t) => ({ x: a.x + t.x / all.length, y: a.y + t.y / all.length }), { x: 0, y: 0 });
    const pc = this.body({ tx: Math.round(c.x), ty: Math.round(c.y) });
    this.fx({ type: 'flow', from: { x: b.x, y: this.head(e).y }, to: { x: pc.x, y: pc.y - 20 }, shapes: [style.shape, 'heart'], colors: [th.main, '#ffffff'], count: 22, size: [5, 10], life: 0.5, arc: 60, glow: true });
    this.fx({ type: 'glyph', delay: 0.35, x: pc.x, y: pc.y + 10, style: style.shape, r: 90 + 8 * Math.min(10, all.length / 3), color: th.main, sub: '#ffffff', life: 1.6, spin: 0.8 });
    this.fx({ type: 'callout', delay: 0.1, x: b.x, y: this.head(e).y - 52, text: `${IMPACTS[style.impact]?.label ?? ''}の予告……♡`, color: th.main, size: 16, life: 1.3 });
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
        hero.moveTo(nx, ny);
        hero.fromX = nx; hero.fromY = ny;
        this.exp.refresh?.();
      }
      this.handleEvents(this.conditions.addStatus('pinned', 1), owner, null);
      this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(hero).y - 118, text: ladderAt(map, hero.tx, hero.ty) || stair.ladder ? '梯子から、すべり落ちた……' : '段から、転げ落ちた……', color: '#ffd6ec', size: 17, life: 1.6 });
      this.emit('se', { id: 'thud', gain: 0.8 });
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
  },

  /** 主人公を、その子から遠ざける（n マスまで。段差は、下りだけ） */
  pushHeroFrom(e, n) {
    const hero = this.exp.hero;
    const dx = Math.sign(hero.tx - e.tx);
    const dy = Math.sign(hero.ty - e.ty);
    let moved = 0;
    for (let i = 0; i < n; i++) {
      const nx = hero.tx + dx;
      const ny = hero.ty + dy;
      if (!this.exp.walk(nx, ny) || this.exp.unitAt(nx, ny)) break;
      if (hasLevels(this.exp.map) && standLow(this.exp.map, nx, ny) > standTop(this.exp.map, hero.tx, hero.ty)) break;
      hero.moveTo(nx, ny);
      hero.fromX = nx; hero.fromY = ny;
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
    const hb = this.body(hero);
    const what = { slick: '床が、ぬるぬるに……（踏むと滑る）', scent: '甘い香りが、漂ってくる', sofa: 'ふかふかのソファ……（座ったら、動けない）', light: 'スポットライトに、照らされた', stage: `${e.name}の舞台……（上にいると、技が強い）`, fence: 'ハートの柵で、逃げ道をふさがれた' }[s.terrain];
    this.fx({ type: 'callout', delay: 0.25, x: hb.x, y: this.head(hero).y - 84, text: `「${label}」${what ?? ''}`, color: awake ? AWAKE_GOLD : th.main, size: 19, life: 1.9 });
    this.emit('se', { id: s.terrain === 'slick' ? 'sigSlide' : 'sigMark', tx: e.tx, ty: e.ty });
    this.emit('log', 'sigTerrainSet', { name: e.name, label, turns });
    if (this.exp.travel) this.exp.stopTravel?.('地形');
    return cells.length;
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
    const slick = this.terrainAt(x, y, 'slick')[0];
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
        hero.glide = { fx: x0, fy: y0, at: (globalThis.performance?.now?.() ?? Date.now()) / 1000, dur, ease: 'out', slide: { dx, dy } };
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
      this.gimmickDrain(owner, sofa.mpRate, sofa.attr, sofa.label);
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

  /** 暗闇の中：その子の予告は見えないか（main.js が予告を描くとき） */
  intentHiddenFor(u) {
    if (!((this.darkTurns ?? 0) > 0) || !u) return false;
    const hero = this.exp.hero;
    return chebyshev(u.tx, u.ty, hero.tx, hero.ty) > (this.darkSight ?? this.B.signature.dark.sight);
  },

  // ---------- チャームポイント技 ----------
  /** その子のいちばんのチャームポイント */
  charmOf(e) {
    return charmAttrsOf(e?.speciesId)?.[0] ?? ENEMIES_BY_ID[e?.speciesId]?.attr ?? 'bust';
  },

  /**
   * チャームポイントの形のマス（主人公のまわり）。どれも 1 歩で抜けられる隙間がある
   *   口：唇（上唇の真ん中のくぼみ・口の両わきが隙間）／胸：ふたつのふくらみ（谷間が隙間）／尻：まるい桃（上の割れ目だけが隙間）
   *   足：その子から主人公へ、交互の足あと（足あとの無い横へ）／手：その子のほうから伸びる指（手もとへ寄れば抜けられる）
   */
  charmShape(attr, e, hero) {
    const hx = hero.tx;
    const hy = hero.ty;
    const at = (list) => list.map(([x, y]) => ({ x: hx + x, y: hy + y }));
    // その子から主人公への向き（縦横に丸める）と、その横
    const ax = hx - e.tx;
    const ay = hy - e.ty;
    const d = Math.abs(ax) >= Math.abs(ay) ? { x: Math.sign(ax) || 1, y: 0 } : { x: 0, y: Math.sign(ay) || 1 };
    const pp = { x: -d.y, y: d.x };
    const along = (k, side = 0) => [d.x * k + pp.x * side, d.y * k + pp.y * side];
    switch (attr) {
      case 'mouth': return at([[0, 0], [-2, 0], [2, 0], [-2, -1], [-1, -1], [1, -1], [2, -1], [-1, 1], [0, 1], [1, 1]]);
      case 'bust': return at([[0, 0], [-1, 0], [-2, 0], [-1, -1], [-1, 1], [1, 0], [2, 0], [1, -1], [1, 1]]);
      case 'hip': return at([[0, 0], [-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1], [-2, 0], [2, 0]]);
      case 'foot': return at([along(-2, 1), along(-1, 0), along(0, 0), along(1, -1), along(2, 0), along(3, 1), along(0, -1)]);
      case 'hand': return at([[0, 0], along(1, -1), along(1, 0), along(1, 1), along(2, -1), along(2, 0), along(2, 1), along(0, -1)]);
      default: return at([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]);
    }
  },

  /** チャームポイントの余韻（当たったあと、部位ごとに残る） */
  sigCharmEffect(owner, attr, awake = false) {
    if (!owner || this.bound || this.defeated || this.solo) return;
    const C = this.B.signature.charm[attr];
    if (!C) return;
    const plus = awake ? 1 : 0;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const look = CHARM_LOOK[attr] ?? {};
    for (const st of C.statuses ?? []) this.handleEvents(this.conditions.addStatus(st.id, st.turns + plus), owner, null);
    if (C.pull) this.pullHeroToward(owner, C.pull + plus);
    this.fx({ type: 'callout', delay: 0.35, x: hb.x, y: this.head(hero).y - 74, text: `${look.icon ?? '♥'} ${C.label}`, color: awake ? AWAKE_GOLD : look.color ?? this.theme(owner).main, size: 18, life: 1.6 });
    this.fx({ type: 'burst', delay: 0.3, x: hb.x, y: this.head(hero).y + 10, shapes: [look.shape ?? 'heart', 'heart'], colors: [look.color ?? '#ff7ac8', '#ffffff'], count: awake ? 16 : 10, speed: [40, 140], size: [5, 10], life: 0.8, glow: true });
    this.emit('log', 'sigCharm', { name: owner.name, label: C.label });
  },

  /** チャームポイントの見せつけ：しばらく、叩くと必ずそこに触れてしまう */
  startPresent(e, s) {
    const attr = s.charm ?? this.charmOf(e);
    const turns = s.turns ?? this.B.signature.present.turns;
    e.presenting = { attr, until: this.exp.turnCount + turns, label: s.label ?? '見せつけ', mpRate: s.mpRate ?? this.B.signature.present.mpRate, awake: this.sigAwake(e) };
    const b = this.body(e);
    const th = this.theme(e);
    const look = CHARM_LOOK[attr] ?? {};
    this.emit('anim', { unit: e, tag: 'skill_sexyPose' });
    this.fx({ type: 'burst', x: b.x, y: this.head(e).y + 20, shapes: [look.shape ?? 'heart', 'heart', 'star'], colors: [th.main, look.color ?? '#ffffff', '#ffffff'], count: Math.round(18 * this.sigFxMul(e)), speed: [50, 160], size: [5, 10], life: 1.0, gravity: -30, glow: true });
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', delay: 0.25, x: hb.x, y: this.head(this.exp.hero).y - 84, text: `「${e.presenting.label}」${look.label ?? ''}を見せつけてくる――叩くと、触れてしまう（${turns} ターン）`, color: e.presenting.awake ? AWAKE_GOLD : th.main, size: 18, life: 2.0 });
    this.emit('se', { id: 'sigMark', tx: e.tx, ty: e.ty });
    this.emit('log', 'sigPresent', { name: e.name, part: look.label ?? '', turns });
    return true;
  },

  /** 見せつけている子を叩いた：必ず、そのチャームポイントに触れてしまう（combatHero の攻撃から）。触れたら true */
  sigPresentForce(enemy) {
    const pr = enemy?.presenting;
    if (!pr || pr.until < this.exp.turnCount) return false;
    this.touchAttr = pr.attr;
    return true;
  },

  /** 触れてしまった（combatHero の攻撃から）：見せつけている子なら、深く吸われて余韻が残る */
  sigPresentTouched(enemy) {
    const pr = enemy?.presenting;
    if (!pr || pr.until < this.exp.turnCount) return;
    enemy.presenting = null;   // 一度触れたら、おしまい
    const hb = this.body(this.exp.hero);
    const look = CHARM_LOOK[pr.attr] ?? {};
    this.fx({ type: 'wash', color: this.theme(enemy).main, alpha: pr.awake ? 0.35 : 0.22, mode: 'full', life: 0.9, inSec: 0.04 });
    this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: this.head(this.exp.hero).y - 110, text: `見せつけられた${look.label ?? ''}に、手が……♡`, color: pr.awake ? AWAKE_GOLD : this.theme(enemy).main, size: 24, wobble: 0.1 });
    this.emit('se', { id: 'sigStrike', tx: enemy.tx, ty: enemy.ty, gain: 1 });
    this.gimmickDrain(enemy, pr.mpRate, pr.attr, `${pr.label}（触れてしまった）`);
    this.sigCharmEffect(enemy, pr.attr, pr.awake);
    this.declareTick(enemy);
  },

  // ---------- C 絶頂を誘う ----------
  startDeclare(e, s) {
    const D = this.B.signature.declare;
    if (this.declare) return false;
    const th = this.theme(e);
    const awake = this.sigAwake(e);
    this.declare = { owner: e.id, name: e.name, left: s.count ?? D.count, max: s.count ?? D.count, resist: 0, need: s.resistNeed ?? D.resistNeed, range: s.range ?? D.range, label: s.label ?? '絶頂の宣言', color: th.main, awake };
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'wash', color: th.main, alpha: awake ? 0.35 : 0.2, mode: 'edge', life: 1.2, inSec: 0.1 });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(this.exp.hero).y - 96, text: `「${this.declare.label}」――あと ${this.declare.left} 回で、いかせてあげる♡`, color: awake ? AWAKE_GOLD : th.main, size: 22, wobble: 0.08, life: 2.4 });
    this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: this.head(this.exp.hero).y - 66, text: `叩くか、${this.declare.range} マスより離れて耐える（${this.declare.need} 回）と抗える`, color: '#ffd6ec', size: 15, life: 2.2 });
    this.emit('se', { id: 'sigDeclare', tx: e.tx, ty: e.ty });
    this.emit('log', 'sigDeclare', { name: e.name, count: this.declare.left });
    if (this.exp.travel) this.exp.stopTravel?.('宣言');
    return true;
  },

  /** 宣言した子の攻めが当たった：あと 1 回減る */
  declareTick(owner) {
    const d = this.declare;
    if (!d || !owner || d.owner !== owner.id || this.bound || this.defeated || this.solo) return;
    // 焦らしの技の最中：宣言の最後の 1 回は、まだ使わない（焦らしでは果てさせない）
    if (d.left <= 1 && !d.begged && this.edgeHeldBy?.(owner)) return;   // おねだりした宣言（2026-12-22）は、数えたとおりに
    d.left -= 1;
    const hb = this.body(this.exp.hero);
    if (d.left > 0) {
      this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(this.exp.hero).y - 110, text: `あと ${d.left} 回……♡`, color: d.awake ? AWAKE_GOLD : d.color, size: 26 + (d.max - d.left) * 3, wobble: 0.1 });
      this.emit('se', { id: 'sigTick', delay: 0.3, gain: 0.7 + 0.15 * (d.max - d.left) });
      this.emit('log', 'sigDeclareCount', { name: d.name, left: d.left });
      return;
    }
    this.declareFire(owner);
  },

  /** 宣言どおり：一気にとどめ */
  declareFire(owner) {
    const d = this.declare;
    this.declare = null;
    this.lastDeclareFire = this.exp.turnCount;   // 絶頂のしかた「宣言どおり」
    owner.declareCd = this.exp.turnCount + this.B.signature.declare.cooldown;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const th = this.theme(owner);
    const mul = this.sigFxMul(owner);
    this.fx({ type: 'wash', color: th.main, alpha: 0.5, mode: 'full', life: 1.3, inSec: 0.05 });
    this.fx({ type: 'swirl', x: hb.x, y: hb.y - 30, shapes: ['heart', 'heartLine', 'star'], colors: [th.main, '#ffffff', d.awake ? AWAKE_GOLD : th.glow], count: Math.round(30 * mul), r0: 160, r1: 10, turns: 1.6, life: 1.1, size: [6, 12], glow: true });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 110, text: 'ほら……いっちゃえ♡', color: d.awake ? AWAKE_GOLD : th.main, size: 34, wobble: 0.12, life: 1.8 });
    this.emit('se', { id: 'sigDeclareFire', gain: d.awake ? 1.15 : 1 });
    this.emit('log', 'sigDeclareFire', { name: owner.name });
    this.speak(owner, ['宣言どおり、だね♡', 'ほら、言ったでしょ？ 我慢なんて、できないって', 'いい子……そのまま、ぜんぶ出しちゃお♡', 'ちゃんと数えたとおり。ぴったりだったね', '抗うって言ってたの、だれだっけ？', '離れれば逃げられたのに……待っててくれたんだ'][Math.floor(Math.random() * 6)]);
    if (d.awake) this.sigAwakeFlourish(owner);
    const from = this.hs.mp;
    const mp = this.afterglowCut(this.mpRoom());
    if (mp > 0) {
      this.hs.mp -= mp;
      this.fx({ type: 'damage', delay: 0.2, x: hb.x, y: this.head(hero).y - 30, text: `我慢 -${mp}`, style: 'mp' });
      this.emit('drainPulse', { strength: 1 });
    }
    // 限界のとどめ（2026-12-22。combatLimit.js）：絶頂ゲージが半分を切っているか、自分から数えてもらった宣言なら、拘束の外でも、宣言どおりに果てる
    const begged = Boolean(d.begged && this.limitOn?.());
    if (begged || this.limitFinishReady?.(from)) {
      this.later(0.6, () => {
        if (this.bound || this.solo || this.defeated || !this.exp.units.includes(owner) || !this.limitOn()) return;
        this.lastDeclareFire = this.exp.turnCount;
        const go = () => this.limitFinish(() => this.startSoloScene([owner], { skillName: d.label, kind: 'gaze' }));
        if (begged) this.begScene(go);
        else go();
      });
      return;
    }
    if (this.mpSpent()) this.gimmickFinish(owner, d.label);
  },

  /** 宣言に抗った（叩いた・離れて耐えた） */
  declareResist(why) {
    const d = this.declare;
    if (!d) return;
    d.resist += 1;
    const hb = this.body(this.exp.hero);
    if (d.resist < d.need) {
      this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 70, text: `宣言に抗った（${d.resist}/${d.need}）`, color: '#9fe3ff', size: 18 });
      this.emit('se', { id: 'sigTick', gain: 0.5 });   // 2026-12-11：SE（前は無音）
      return;
    }
    this.declare = null;
    const owner = this.ownerOf(d.owner);
    if (owner) owner.declareCd = this.exp.turnCount + this.B.signature.declare.cooldown;
    this.fx({ type: 'burst', x: hb.x, y: this.head(this.exp.hero).y, shapes: ['star', 'dot'], colors: ['#9fe3ff', '#ffffff'], count: 18, speed: [80, 200], size: [4, 8], life: 0.8 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 70, text: '宣言を、はねのけた！', color: '#9fe3ff', size: 24 });
    this.emit('se', { id: 'senseBreak', gain: 0.9 });   // 2026-12-11：SE（前は無音）
    this.emit('log', 'sigDeclareBroken', { name: d.name, why });
  },

  // ---------- 種族の性質 ----------
  /** 技の威力（gimmickPowerMul から） */
  sigPowerMul(e, def) {
    if (!e || e.kind !== 'enemy') return 1;
    const L = this.B.signature.lure;
    const tr = signatureTraitsOf(e.speciesId);
    let mul = 1;
    if (this.heroOnStage(e)) mul *= this.terrain().find((t) => t.kind === 'stage' && t.owner === e.id)?.powerMul ?? this.B.signature.terrain.stage.powerMul;
    if (def?.category === 'bind') return mul;
    if (tr.edge) {
      if ((e.edge ?? 0) >= L.edgeMax) { e.edgeRelease = true; mul *= 1 + L.edgeReleasePer * L.edgeMax; }
      else mul *= L.edgeHoldMul;
    }
    if (tr.permit) mul *= 1 + L.permitPer * (1 - this.hs.mp / Math.max(1, this.hs.maxMp));
    if (tr.afterglowChase && this.climax?.isAfterglow?.()) mul *= L.afterglowMul;
    if (tr.sync && this.syncReady(e)) mul *= L.syncMul;
    return mul;
  },

  /** 寸止めの子が、まだ溜めている（この技は焦らすだけで、果てさせない）。溜めきって解放する技は false */
  sigEdgeHolding(e) {
    if (!e || !signatureTraitsOf(e.speciesId).edge) return false;
    return (e.edge ?? 0) < this.B.signature.lure.edgeMax && !e.edgeRelease;
  },

  /** 合わせ技：同じ性質の子と二人で、主人公の隣にいる */
  syncReady(e) {
    const hero = this.exp.hero;
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) return false;
    return this.exp.units.some((u) => u !== e && u.kind === 'enemy' && u.hp > 0 && signatureTraitsOf(u.speciesId).sync && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1);
  },

  /** 技が当たったあと（gimmickAfterHit から）：寸止めの積もり・絶頂の宣言 */
  sigAfterHit(pl) {
    const { e, def } = pl;
    if (!e || !def || pl.blocked || this.defeated) return;
    const tr = signatureTraitsOf(e.speciesId);
    if (tr.edge && def.category !== 'bind') {
      const L = this.B.signature.lure;
      const b = this.body(e);
      const th = this.theme(e);
      if (e.edgeRelease) {
        e.edgeRelease = false;
        e.edge = 0;
        const hb = this.body(this.exp.hero);
        this.fx({ type: 'wash', color: th.main, alpha: 0.35, mode: 'full', life: 0.9, inSec: 0.04 });
        this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 100, text: 'がまん、おしまい――解放♡', color: this.sigAwake(e) ? AWAKE_GOLD : th.main, size: 28, wobble: 0.1 });
        this.emit('se', { id: 'sigDeclareFire', gain: 0.8 });
        this.emit('log', 'sigEdgeRelease', { name: e.name });
        this.sigAwakeFlourish(e);
      } else {
        e.edge = Math.min(L.edgeMax, (e.edge ?? 0) + 1);
        this.fx({ type: 'callout', delay: 0.3, x: b.x, y: this.head(e).y - 50, text: `焦らし ${'♥'.repeat(e.edge)}${'♡'.repeat(L.edgeMax - e.edge)}`, color: th.main, size: 15 });
      }
    }
    this.declareTick(e);
  },

  /** 叩かれた（onEnemyDamaged から）：焦らしが 1 つ抜ける・宣言に抗う */
  sigDamaged(e) {
    if (!e) return;
    if ((e.edge ?? 0) > 0) { e.edge -= 1; e.edgeRelease = false; }
    if (this.declare && this.declare.owner === e.id) this.declareResist('hit');
  },

  /** 倒れた（gimmickOnKill から）：その子の予告・地形・宣言を片づける */
  sigOnKill(enemy) {
    if (!this.exp) return;
    this.exp.strikes = this.strikes().filter((k) => k.owner !== enemy.id);
    this.exp.terrain = this.terrain().filter((t) => t.owner !== enemy.id || t.kind === 'slick' || t.kind === 'sofa');
    if (this.declare?.owner === enemy.id) this.declare = null;
  },

  /** 敵の番（exploration.actEnemy から）。動いたら true */
  sigAct(e) {
    // 跳び上がっている：降りてくるまで動かない
    if (e.sigCrouch) {
      if (this.strikes().some((k) => k.group === e.sigCrouch.group)) return true;
      e.sigCrouch = null;
    }
    const tr = signatureTraitsOf(e.speciesId);
    if (tr.afterglowChase && this.climax?.isAfterglow?.() && !this.bound && !this.defeated) {
      const hero = this.exp.hero;
      const d = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
      const turn = this.exp.turnCount;
      if (d >= 2 && d <= 3 && (e.chaseReady ?? -Infinity) <= turn && this.exp.map.isVisible?.(e.tx, e.ty)) {
        const spot = this.defeatJoinSpot?.(e);
        if (spot) {
          e.chaseReady = turn + this.B.signature.lure.afterglowDashEvery;
          const from = this.body(e);
          this.walkUnitTo(e, spot.x, spot.y, { stepSec: 0.07, maxSec: 0.25 });   // 駆け寄る（2026-12-08：前は、パッと移っていた）
          e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
          const th = this.theme(e);
          this.fx({ type: 'flow', from, to: this.spot(spot.x, spot.y, 40), shapes: ['heart', 'dot'], colors: [th.main, '#ffffff'], count: 10, life: 0.3, spanSec: 0.12, arc: 0, size: [4, 8], glow: true });
          this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 34, text: ['まだ余韻、残ってるよね……？ もう一回♡', '休ませてあげない……まだ、ふわふわしてるうちに', 'いまなら、すぐとろけちゃうでしょ？', 'ふらふらのうちに、追いついちゃった'][Math.floor(Math.random() * 4)], color: this.sigAwake(e) ? AWAKE_GOLD : th.main, size: 18 });
          this.emit('se', { id: 'warning', tx: e.tx, ty: e.ty, gain: 0.7 });
          return true;
        }
      }
    }
    return false;
  },

  // ---------- ターンの終わり ----------
  /** 主人公のターンの終わり（gimmickTurn から）：予告が進んで弾ける・地形が漂う・宣言 */
  sigTurn() {
    if (!this.exp) return;
    const busy = Boolean(this.bound || this.solo || this.defeated);
    const hero = this.exp.hero;
    // 予告
    const fire = [];
    const keep = [];
    // 敵の番に刻まれた予告・置かれた地形は、その番の終わりには進まない（主人公が 1 回動いてから数え始める）
    const turn = this.exp.turnCount;
    const host = eventHostOf(this);   // ほかの子のイベントの最中は、その子以外の予告は止まって待つ（2026-11-23）
    for (const k of this.strikes()) {
      if (!this.ownerOf(k.owner)) continue;
      if (k.born === turn || (host && k.owner !== host.id)) { keep.push(k); continue; }
      k.delay -= 1;
      if (k.delay <= 0) fire.push(k);
      else keep.push(k);
    }
    this.exp.strikes = keep;
    for (const k of fire) this.fireStrike(k, busy);
    if (fire.length) this.exp.strikes = this.strikes().filter((k) => !fire.includes(k));
    // 跳んだままの子（予告が消えた）は降りる
    for (const u of this.exp.units) if (u.sigCrouch && !this.strikes().some((k) => k.group === u.sigCrouch.group)) u.sigCrouch = null;
    // 地形
    const T = this.B.signature.terrain;
    const tl = [];
    for (const t of this.terrain()) {
      if (t.born === turn) { tl.push(t); continue; }
      t.turns -= 1;
      if (t.turns <= 0) continue;
      tl.push(t);
      if (!t.cloud) continue;
      if (t.fixed) { if (t.domain) this.domainTurn?.(t, busy); continue; }   // 領域（2026-12-01。combatDomain.js）：漂わない
      // 漂う：中心が主人公へ 1 マス
      const sp = t.kind === 'light' ? T.light.speed : 1;
      for (let i = 0; i < sp; i++) {
        const nx = t.cx + Math.sign(hero.tx - t.cx);
        const ny = t.cy + Math.sign(hero.ty - t.cy);
        if (this.exp.map.isWalkable(nx, ny)) { t.cx = nx; t.cy = ny; }
      }
      if (busy || chebyshev(t.cx, t.cy, hero.tx, hero.ty) > t.r) continue;
      const owner = this.ownerOf(t.owner);
      if (!owner) continue;
      const hb = this.body(hero);
      if (t.kind === 'scent') {
        this.fx({ type: 'cloud', from: { x: hb.x, y: hb.y - 30 }, colors: [t.color, '#ffd6ec'], count: 8, r: [14, 46], life: 1.0 });
        if (Math.random() < (t.temptChance ?? T.scent.temptChance)) {
          this.handleEvents(this.conditions.addStatus('tempted', T.scent.temptTurns), owner, null);
          this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 56, text: ['いい匂いでしょ……頭、ぼうっとしてきた？', 'ほら、深く吸って……ぼうっとしちゃえ♡', 'においで、とろんってなってる'][Math.floor(Math.random() * 3)], color: t.color, size: 17 });
        }
        this.gimmickDrain(owner, t.mpRate, t.attr, t.label);
      } else if (t.kind === 'light') {
        this.handleEvents(this.conditions.addStatus('gazeLocked', T.light.gazeTurns), owner, null);
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 56, text: `ライトの中……${owner.name}から、目が離せない`, color: t.awake ? AWAKE_GOLD : '#fff3c0', size: 17 });
        this.gimmickDrain(owner, t.mpRate, t.attr, t.label);
        if (t.charm && Math.random() < 0.5) this.sigCharmEffect(owner, t.charm, t.awake);
      }
    }
    this.exp.terrain = tl;
    // 暗闇
    if ((this.darkTurns ?? 0) > 0 && this.darkBorn !== turn) {
      this.darkTurns -= 1;
      if (!this.darkTurns) this.emit('log', 'sigDarkEnd', {});
    }
    // 絶頂の宣言：宣言した子がいない → 消える。離れて耐えた → 抗う
    const d = this.declare;
    if (d && !busy) {
      const owner = this.ownerOf(d.owner);
      if (!owner) this.declare = null;
      else if (chebyshev(owner.tx, owner.ty, hero.tx, hero.ty) > d.range) this.declareResist('far');
    }
  }
};
