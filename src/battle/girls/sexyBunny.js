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
