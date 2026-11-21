// File: src/battle/girls/sexyBunny.js
// セクシーバニー（docs/stage2/design.md 3-3。ユニーク）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   セクシービーム：胸から直線（1 ターン前に床に予告）。当たったときの距離で吸う量が変わる：隣 ×3・3 マス以内 ×1.6・遠い ×1
//   ゼロ距離セクシービーム：隣にいるときだけ。溜めて、むわっ
//   撃ち抜かれて果てる：ビーム・ゼロ距離のすぐあとに果てた（climaxKind.js の girlTag）
//   数値は balance.js の girls.sexyBunny（data/stage2Girls.js）、台詞は data/dialogue/stage2.js の BUNNY_DIALOGUE
import { BUNNY_DIALOGUE } from '../../data/dialogue/stage2.js';
import { treeFlag } from '../skillTree.js';
import { STAGE2_BIND_WEIGHT } from '../../data/stage2Girls.js';
import { sayLater, pick } from './common.js';

const ID = 'sexyBunny';
const SYS = BUNNY_DIALOGUE.sys;
const ZERO = ['bunnyZero', 'bunnyUltFull', 'bunnyUltCenter'];

const cfg = (c) => c.B.girls.sexyBunny;
const flag = (c, id) => treeFlag(c.p, ID, `bunny.${id}`, c.B);
const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));

/** 絶頂の種類の目印（撃ち抜かれて果てる） */
function tag(c) {
  c.save.currentRun.girlClimaxTag = { kind: 'beamed', turn: c.exp.turnCount ?? 0, by: ID };
}

/** 距離の倍率（隣・近い・遠い） */
export function beamMul(c, d) {
  const B = cfg(c).beam;
  if (d <= 1) return flag(c, 'zero') ? 3.5 : B.zeroMul;
  if (d <= B.near) return B.nearMul * (flag(c, 'near') ? 1.25 : 1);
  return 1;
}

// ---------- 演出（2026-11-21）：胸元に光が集まる → 光線が伸びる。ゼロ距離は、溜めて震えて、至近距離で弾ける ----------

/** 胸元（撃つ所） */
const chest = (c, e) => { const b = c.body(e); return { x: b.x, y: b.y - 18 }; };
/** マスの真ん中（光線の先） */
const tileAt = (c, t) => { const T = c.B.tile.size; return { x: t.x * T + T / 2, y: t.y * T + T / 2 - 14 }; };

/** 胸元に光が集まる（予告・溜め）。sec：溜めの秒数 */
function gather(c, e, sec, big = false) {
  const p = chest(c, e);
  c.fx({ type: 'swirl', x: p.x, y: p.y, shapes: ['heart', 'star', 'dot'], colors: ['#ff3355', '#ffd36b', '#ffffff'], count: big ? 34 : 18, r0: big ? 150 : 90, r1: 6, turns: -1.2, life: sec, size: [3, big ? 8 : 6], glow: true });
  c.fx({ type: 'ring', x: p.x, y: p.y, r: big ? 70 : 44, color: '#ff3355', width: big ? 6 : 4, alpha: 0.85, life: sec });
  c.emit('se', { id: big ? 'zeroBeamCharge' : 'beamCharge', tx: e.tx, ty: e.ty, params: { sec } });
}

/** 光線を撃つ（from 胸元 → to）。near：近さ（0〜1。近いほど太く・低く） */
function fireBeam(c, e, to, near = 0, big = false) {
  const p = chest(c, e);
  c.fx({ type: 'beam', from: p, to, color: '#ff3d7a', width: big ? 36 : 12 + 10 * near, life: big ? 1.3 : 0.8 });
  c.fx({ type: 'flash', color: big ? '#ffffff' : '#ffe3f2', alpha: big ? 0.5 : 0.16 + 0.14 * near, life: big ? 0.35 : 0.18 });
  c.fx({ type: 'shake', power: big ? 1.3 : 0.35 + 0.5 * near });
  c.fx({ type: 'burst', x: to.x, y: to.y, shapes: ['heart', 'star'], colors: ['#ff3355', '#ffffff', '#ffd36b'], count: big ? 30 : 12, speed: [60, big ? 260 : 160], size: [4, big ? 11 : 7], life: 0.7, glow: true });
  if (big) {
    c.fx({ type: 'wash', color: '#ff3d7a', alpha: 0.38, mode: 'full', life: 1.2, inSec: 0.03 });
    c.fx({ type: 'speedLines', color: '#ffd6ec', x: to.x, y: to.y, count: 60, alpha: 0.6, life: 0.6 });
    c.fx({ type: 'bindHeartWave', x: to.x, y: to.y });
    c.emit('se', { id: 'zeroBeam', tx: e.tx, ty: e.ty });
  } else c.emit('se', { id: 'sexyBeam', tx: e.tx, ty: e.ty, params: { near } });
}

/** 予告の線の、いちばん遠いマス */
function farTile(e, tiles) {
  let best = null;
  let bd = -1;
  for (const t of tiles ?? []) {
    const d = Math.max(Math.abs(t.x - e.tx), Math.abs(t.y - e.ty));
    if (d > bd) { bd = d; best = t; }
  }
  return best;
}

export const bunnyKit = {
  id: ID,

  drainMul(e, skillId) {
    let m = 1;
    if (ZERO.includes(skillId)) {
      m *= flag(this, 'zeroUp') ? 1.3 : 1;
      tag(this);
    }
    return m;
  },

  bindMul(e, b) {
    return b.skillId === 'bunnyEscort' && flag(this, 'escort') ? 1.3 : 1;
  },

  /** 接客の作法（ウェブ）：胸元へご案内のあいだ、3 秒ごとに小さなゼロ距離ビーム（吸う量は bindMul） */
  bindSecond(e, b) {
    if (b.skillId !== 'bunnyEscort' || !flag(this, 'escort')) return;
    b.bunnySec = (b.bunnySec ?? 0) + 1;
    if (b.bunnySec % 3) return;
    tag(this);
    this.charmGlimpse(e, 'bust', 'glimpse', { key: ID, gap: 0, scale: 0.85, sec: 0.9 });
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 70, text: 'ゼロ距離♡', color: '#ff3355', size: 18, wobble: 0.06, life: 0.9 });
  },

  /** ゼロ距離：溜めて、むわっ */
  strikePlan(e, skillId, plan) {
    if (skillId === 'bunnyZero') return { ...plan, pattern: 'heavy2' };
    return plan;
  },

  /** ゼロ距離・全力のビーム：溜めのあいだ、胸元に光が集まって震える */
  strikeStart(e, perf) {
    const id = perf?.payload?.skillId;
    if (!ZERO.includes(id)) return;
    const strike = perf.payload.strike;
    const sec = Math.max(0.6, (strike?.charge ?? 0.9) + (strike?.at?.at(-1) ?? 0) * 0.5);
    gather(this, e, sec, true);
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 120, text: 'ゼロ距離……♡', color: '#ff3355', size: 26, wobble: 0.08, life: sec });
  },

  /** 拍ごとの光線。最後の拍（むわっ）で、至近距離の大きな光線 */
  strikeBeat(e, index, count, perf) {
    const id = perf?.payload?.skillId;
    if (!ZERO.includes(id)) return;
    const h = this.exp.hero;
    const hb = this.body(h);
    // 主人公を突き抜けて、向こうまで
    const dx = Math.sign(h.tx - e.tx) || 1;
    const dy = Math.sign(h.ty - e.ty);
    const T = this.B.tile.size;
    const to = { x: hb.x + dx * T * 4, y: hb.y - 14 + dy * T * 4 };
    const last = index >= count - 1;
    fireBeam(this, e, last ? to : { x: hb.x, y: hb.y - 14 }, 1, last);
    if (last) this.fx({ type: 'callout', delay: 0.1, x: hb.x, y: this.head(h).y - 140, text: '命中♡', color: '#ffd36b', size: 34, wobble: 0.1, life: 1.6 });
  },

  /** ビームに当たった：距離の分だけ、さらに吸う */
  strikeHit(e, k) {
    const d = cheb(e, this.exp.hero);
    const m = beamMul(this, d);
    tag(this);
    const hb = this.body(this.exp.hero);
    if (m > 1) {
      this.gimmickDrain(e, k.mpRate * (m - 1 + (flag(this, 'range') ? 0.2 : 0)), 'bust', k.label);
      this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(this.exp.hero).y - 70, text: d <= 1 ? `ゼロ距離 ×${m}` : `近い ×${m}`, color: '#ff3355', size: d <= 1 ? 24 : 18, wobble: 0.08, life: 1.4 });
      this.charmGlimpse(e, 'bust', 'glimpse', { key: ID, gap: d <= 1 ? 0 : 2, force: d <= 1, scale: d <= 1 ? 1.25 : 0.9, sec: d <= 1 ? 1.8 : 1.0 });
      if (d <= 1) {
        sayLater(this, e, 0.2, pick(SYS.zero));
        if (flag(this, 'pierce')) this.gainWeakness('bust', 1, { delay: 1.0 });
        if (cfg(this).beam.zeroWeak) this.fx({ type: 'shake', power: 0.6 });
      }
    } else if (Math.random() < 0.4) sayLater(this, e, 0.2, SYS.far);
    if (flag(this, 'double')) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, null);   // 命中率：撃ち抜かれて、見とれる
  },

  /** 照準の余波（ウェブ）：ビームの線の隣にいても、半分当たる */
  strikePop(e, k) {
    const t = farTile(e, k?.tiles);
    if (t) {
      const h = this.exp.hero;
      const onLine = k.tiles.some((x) => x.x === h.tx && x.y === h.ty);
      const d = cheb(e, h);
      const near = onLine ? Math.max(0, Math.min(1, (cfg(this).beam.near + 1 - d) / cfg(this).beam.near)) : 0;
      fireBeam(this, e, tileAt(this, onLine ? { x: h.tx, y: h.ty } : t), near);
    }
    if (!flag(this, 'splash') || !k?.tiles?.length) return;
    const h = this.exp.hero;
    if (k.tiles.some((t) => t.x === h.tx && t.y === h.ty)) return;   // 当たった（ふつうの当たり）
    if (!k.tiles.some((t) => Math.max(Math.abs(t.x - h.tx), Math.abs(t.y - h.ty)) === 1)) return;
    const mp = this.gimmickDrain(e, (k.mpRate ?? 0) * 0.5, 'bust', '照準の余波');
    if (mp > 0) this.fx({ type: 'callout', x: this.body(h).x, y: this.head(h).y - 60, text: 'かすった……♡', color: '#ff3355', size: 16, life: 1.2 });
  },

  /** お見送り（ウェブ）：拘束を抜け出した背中に、予告なしの小さなビーム */
  bindEnd(e, b, reason) {
    if (reason !== 'escape' || !flag(this, 'sendoff')) return;
    this.later(0.6, () => {
      if (!this.exp.units.includes(e) || e.hp <= 0 || this.bound || this.defeated) return;
      const mp = this.gimmickDrain(e, 0.06 * beamMul(this, cheb(e, this.exp.hero)), 'bust', 'お見送り');
      if (mp > 0) {
        sayLater(this, e, 0.1, 'お気をつけて、お帰りくださいませ♡');
        tag(this);
      }
    });
  },

  choice(e, skillId, answer) {
    if (answer === 'resist' && flag(this, 'seat')) {   // お席へご案内（ウェブ）
      this.pullHeroToward(e, 1);
      sayLater(this, e, 0.2, 'では、お席へ♡');
    }
  },

  setupCast(e, skillId, ok) {
    if (!ok) return;
    if (['bunnyBeam', 'bunnyWide', 'bunnySig'].includes(skillId)) {
      gather(this, e, 0.8);
      const mine = (this.strikes?.() ?? []).filter((k) => k.owner === e.id);
      const last = mine.at(-1);
      const t = farTile(e, last?.tiles);
      if (t) this.fx({ type: 'telegraph', from: chest(this, e), to: tileAt(this, t), color: '#ff3355', width: 6, alpha: 0.7, life: 1.4 });
    }
    if (skillId === 'bunnyPull' && flag(this, 'pull3')) this.pullHeroToward(e, 1);
  },

  skillHit(e, pl) {
    if (ZERO.includes(pl.skillId)) {
      tag(this);
      this.charmGlimpse(e, 'bust', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.3, sec: 2.0 });
    }
    if (pl.skillId === 'bunnyBow' && flag(this, 'gloss') && Math.random() < 0.25) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, pl.skillId);
  },

  damaged(e) {
    if (Math.random() < 0.3) this.speak(e, pick(SYS.hit));
  },

  killed(e) {
    this.speak(e, SYS.killed);
  },

  /** 狙い撃ち（ウェブのブリッジ）：縦・横・斜めに並ぶ位置へ回りこむ */
  act(e) {
    if (!flag(this, 'ai') || this.bound) return false;
    const hero = this.exp.hero;
    const dx = hero.tx - e.tx;
    const dy = hero.ty - e.ty;
    const aligned = dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy);
    if (aligned || cheb(e, hero) <= 1) return false;
    // 並ぶマスへ 1 歩
    const opts = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]
      .map(([ox, oy]) => ({ x: e.tx + ox, y: e.ty + oy }))
      .filter((p) => this.exp.map.isWalkable(p.x, p.y) && !this.exp.unitAt(p.x, p.y))
      .filter((p) => { const ax = hero.tx - p.x; const ay = hero.ty - p.y; return ax === 0 || ay === 0 || Math.abs(ax) === Math.abs(ay); });
    if (!opts.length) return false;
    e.moveTo(opts[0].x, opts[0].y);
    return true;
  },

  weights(e, actions, dist) {
    for (const a of actions) {
      if (a.category === 'bind') a.weight *= STAGE2_BIND_WEIGHT;   // ステージ 2：拘束を選びやすい
      if (a.skillId === 'bunnyZero') a.weight = dist <= 1 ? a.weight * 6 : 0;   // 隣のときだけ
      if (a.skillId === 'bunnyBeam') a.weight *= dist >= 2 ? 2.2 : 0.8;
      if (a.skillId === 'bunnyPull') a.weight *= dist >= 2 ? 1.4 : 0;
      if (['bunnyUltFull', 'bunnyUltCenter'].includes(a.skillId)) a.weight *= 1.6;
    }
  }
};
