// File: src/battle/girls/sexyBunny.js
// セクシーバニー（docs/stage2/design.md 3-3。ユニーク）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   セクシービーム：胸から直線（1 ターン前に床に予告）。当たったときの距離で吸う量が変わる：隣 ×3・3 マス以内 ×1.6・遠い ×1
//   ゼロ距離セクシービーム：隣にいるときだけ。溜めて、むわっ
//   撃ち抜かれて果てる：ビーム・ゼロ距離のすぐあとに果てた（climaxKind.js の girlTag）
//   イベント「ショータイム」（1 階に 1 回。docs/stage2/design.md 14 章）：見つかると、その場に舞台と客席（光る床）を出す。
//     客席に入ると「お席へどうぞ」。断らない・黙っていると、席に着かされて第一幕 → 第二幕 → フィナーレ（ゼロ距離で果てる）
//   数値は balance.js の girls.sexyBunny（data/stage2Girls.js）、台詞は data/dialogue/stage2.js の BUNNY_DIALOGUE
import { BUNNY_DIALOGUE } from '../../data/dialogue/stage2.js';
import { treeFlag, webCfg } from '../skillTree.js';
import { STAGE2_BIND_WEIGHT } from '../../data/stage2Girls.js';
import { sayLater, pick } from './common.js';
import { climbOk } from '../../dungeon/levels.js';
import { evCanStart, evMark, evRunning, evBored, evClose, evBeg, evAnswer, evRoundGate, evEdge, evRoundEnd, evStrikePlan, evRealtime, evStepTo, evZone, inZone, cheb as evCheb, evBoost, evDensity, evBesideHero } from './girlEvent.js';

const ID = 'sexyBunny';
const SYS = BUNNY_DIALOGUE.sys;
const ZERO = ['bunnyZero', 'bunnyUltFull', 'bunnyUltCenter'];

const cfg = (c) => webCfg(c.p, 'sexyBunny', c.B) ?? c.B.girls.sexyBunny;   // 2026-12-11：スキルウェブの cfg の効果を重ねる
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
const tileAt = (c, t) => { const T = c.B.tile.size; return c.spot(t.x, t.y, 14); };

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

// ---------- イベント「ショータイム」 ----------
const EV = 'bunnyShow';
const ACTS = ['bunnyAct1', 'bunnyAct2', 'bunnyAct3'];
const ecfg = (c) => cfg(c).event;
const STAGE = { text: 'ショータイム♡（客席へどうぞ）', name: 'セクシーバニー', color: '#ff3355' };

function openShow(c, e) {
  evMark(c, EV);
  e.gev = { phase: 'open' };
  e.eventMark = { ...STAGE };
  e.eventZone = { r: ecfg(c).zoneR, color: '#ff3355', tiles: evZone(c, e.tx, e.ty, ecfg(c).zoneR, [{ x: e.tx, y: e.ty }]) };   // 舞台はその子のまわり（動けば、ついてくる）
  const b = c.body(e);
  c.fx({ type: 'ring', x: b.x, y: b.y + 20, r: 90, squash: 0.45, color: '#ffd36b', width: 6, alpha: 0.9, life: 1.2 });
  c.fx({ type: 'burst', x: b.x, y: c.head(e).y, shapes: ['star', 'heart'], colors: ['#ffd36b', '#ff3355', '#ffffff'], count: 24, speed: [60, 200], size: [4, 9], life: 1.1, glow: true });
  c.fx({ type: 'callout', x: b.x, y: c.head(e).y - 56, text: '開演♡', color: '#ffd36b', size: 24, wobble: 0.06, life: 1.8 });
  c.emit('se', { id: 'beamCharge', tx: e.tx, ty: e.ty, params: { sec: 0.8 } });
  sayLater(c, e, 0.3, pick(SYS.showOpen));
  c.emit('log', 'girlNote', { text: 'セクシーバニーの「ショータイム」が始まる……（光る客席に入ると、席に着かされる）' });
  c.exp.refresh?.();
}

/** 主人公の胸のあたり（光線の先） */
const heroPoint = (c) => { const hb = c.body(c.exp.hero); return { x: hb.x, y: hb.y - 14 }; };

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

  /** ゼロ距離：溜めて、むわっ。ショータイムの幕：回を追うごとに、多く・速く */
  strikePlan(e, skillId, plan) {
    const act = evStrikePlan(e, skillId, plan, ecfg(this));
    if (act) return act;
    if (skillId === 'bunnyZero') return { ...plan, pattern: 'heavy2' };
    return plan;
  },

  /** ゼロ距離・全力のビーム：溜めのあいだ、胸元に光が集まって震える */
  strikeStart(e, perf) {
    const id = perf?.payload?.skillId;
    if (ACTS.includes(id)) {
      // 幕が上がる：胸元に光が集まる（フィナーレは大きく）
      const i = ACTS.indexOf(id);
      gather(this, e, 0.9 + 0.3 * i, i === 2);
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 130, text: ['第一幕', '第二幕', 'フィナーレ'][i], color: '#ffd36b', size: 26 + 4 * i, wobble: 0.06, life: 1.6 });
      return;
    }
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
    if (id === 'bunnyAct1' || id === 'bunnyAct2') {
      // 第一幕：まっすぐ撃ち抜く／第二幕：きらめきのレビュー（左右に振れながら、何本も）
      const p = heroPoint(this);
      if (id === 'bunnyAct2') {
        const T = this.B.tile.size;
        const k = (index % 2 ? 1 : -1) * T * (0.5 + 0.3 * (index % 3));
        fireBeam(this, e, { x: p.x + k, y: p.y - k * 0.4 }, 0.4);
      }
      fireBeam(this, e, p, id === 'bunnyAct2' ? 0.7 : 0.5);
      return;
    }
    if (!ZERO.includes(id) && id !== 'bunnyAct3') return;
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
    if (skillId === EV) return;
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

  /** ショータイム：「お席へどうぞ」の答え／幕の始まり */
  skillGate(e, skillId, flags) {
    const E = ecfg(this);
    if (skillId === EV) {
      return evAnswer(this, e, flags, {
        E, skill: ACTS[0],
        onResist: () => this.speak(e, SYS.showLeft),
        onStart: () => {
          const hero = this.exp.hero;
          hero.setDir?.(Math.sign(e.tx - hero.tx), Math.sign(e.ty - hero.ty));
          this.handleEvents(this.conditions.addStatus('pinned', 1), e, null);
          const hb = this.body(hero);
          this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(hero).y - 70, text: '客席に、座らされた……（最後まで、立てない）', color: '#ff3355', size: 18, life: 1.8 });
          this.emit('log', 'girlNote', { text: 'ショータイムの客席に、着いてしまった……（3 つの幕）' });
        }
      });
    }
    if (evRunning(e) && skillId === e.gev.skill) return evRoundGate(this, e, E);
    return true;
  },

  /** 第一幕・第二幕は焦らし。フィナーレで撃ち抜いて果てさせる */
  edgeMode(e, skillId) {
    return evEdge(e, skillId);
  },

  /** イベントの責めのあいだ：吸う量・上限が大きい（おしりでハメハメと同じ） */
  expBoost(o = {}) {
    return evBoost(this, ID, ecfg(this), o);   // 責めが進むほど、どんどん増える
  },

  /** イベントの責めの技：一気に濃くなる */
  densityBurst(e, skillId) {
    return evDensity(e, skillId, ecfg(this));
  },

  /** 次の幕へ。フィナーレは、ゼロ距離（隣まで寄る） */
  realtime(dt) {
    const E = ecfg(this);
    evRealtime(this, dt, {
      id: ID, E, near: false, skillOf: (e, n) => ACTS[Math.min(ACTS.length - 1, n - 1)], call: SYS.actCall, tease: SYS.actTease,
      onRound: (e, n) => {
        const hero = this.exp.hero;
        hero.setDir?.(e.tx - hero.tx, e.ty - hero.ty);   // 客席から、舞台のほうを向いたまま
        if (n < E.rounds || cheb(e, hero) <= 1) return;
        // フィナーレ：舞台から、主人公の目の前へ降りてくる（舞台の側の隣。背中側へは回らない）
        const p = evBesideHero(this, e);
        if (!p) return;
        const from = this.body(e);
        e.moveTo(p.x, p.y);
        e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
        hero.setDir?.(e.tx - hero.tx, e.ty - hero.ty);   // 向かい合う
        e.fromX = e.tx;
        e.fromY = e.ty;
        this.exp.refresh?.();
        this.fx({ type: 'flow', from: { x: from.x, y: from.y - 20 }, to: { x: this.body(e).x, y: this.body(e).y - 20 }, shapes: ['heart', 'star'], colors: ['#ff3355', '#ffd36b'], count: 14, size: [4, 8], life: 0.4, glow: true });
      },
      onDone: (e) => {
        sayLater(this, e, 0.1, SYS.showDone);
        this.gainWeakness('showBeam', 1, { delay: 0.8 });   // 2026-11-24：専用デバフ「セクシービームに弱い」（前は「胸に弱い」+4%）
        this.treeGain(e, E.treePoints, e);
        const b = this.body(e);
        this.fx({ type: 'burst', delay: 0.4, x: b.x, y: this.head(e).y, shapes: ['star', 'heart'], colors: ['#ffd36b', '#ff3355', '#ffffff'], count: 26, speed: [60, 200], size: [4, 9], life: 1.2, glow: true });
        this.fx({ type: 'callout', delay: 0.4, x: b.x, y: this.head(e).y - 56, text: '終演♡', color: '#ffd36b', size: 24, life: 1.8 });
        this.emit('log', 'girlNote', { text: `ショータイムが終演した……「胸に弱い」+${E.weakPct}%。セクシーバニーのウェブが進む` });
      }
    });
  },

  /** フィナーレで果てたときの台詞 */
  soloLines(e) {
    return e.gev?.phase === 'runEnd' ? { ...SYS.showScene, drain: SYS.showDrain } : null;
  },

  skillHit(e, pl) {
    if (evRunning(e) && pl.skillId === e.gev.skill) {
      tag(this);
      const i = Math.max(0, (e.gev.round ?? 1) - 1);
      this.charmGlimpse(e, 'bust', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.1 + 0.15 * i, sec: 1.6 + 0.3 * i });
      evRoundEnd(this, e, ecfg(this));
      return;
    }
    if (ZERO.includes(pl.skillId)) {
      tag(this);
      this.charmGlimpse(e, 'bust', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.3, sec: 2.0 });
    }
    if (pl.skillId === 'bunnyBow' && flag(this, 'gloss') && Math.random() < 0.25) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, pl.skillId);
  },

  damaged(e) {
    if (e.gev?.phase === 'open') {   // 舞台の上で叩かれた：終演
      evClose(this, e);
      this.speak(e, SYS.showLeft);
      return;
    }
    if (Math.random() < 0.3) this.speak(e, pick(SYS.hit));
  },

  killed(e) {
    this.speak(e, SYS.killed);
  },

  /** 狙い撃ち（ウェブのブリッジ）：縦・横・斜めに並ぶ位置へ回りこむ */
  act(e) {
    // ---- イベント「ショータイム」 ----
    const E = ecfg(this);
    const ev = e.gev;
    if (evRunning(e) || ev?.phase === 'beg') return true;
    if (!ev && evCanStart(this, e, EV, E)) { openShow(this, e); return true; }
    if (ev?.phase === 'open') {
      const h = this.exp.hero;
      if (inZone(e, h.tx, h.ty)) { evBeg(this, e, EV); return true; }
      if (evBored(this, e, E, e, SYS.showBored)) return false;
      if (Math.random() < 0.3 && this.exp.map.isVisible?.(e.tx, e.ty)) sayLater(this, e, 0.1, pick(SYS.showCall));
      return true;
    }
    if (!flag(this, 'ai') || this.bound) return false;
    const hero = this.exp.hero;
    const dx = hero.tx - e.tx;
    const dy = hero.ty - e.ty;
    const aligned = dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy);
    if (aligned || cheb(e, hero) <= 1) return false;
    // 並ぶマスへ 1 歩
    const opts = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]
      .map(([ox, oy]) => ({ x: e.tx + ox, y: e.ty + oy }))
      .filter((p) => this.exp.map.isWalkable(p.x, p.y) && !this.exp.unitAt(p.x, p.y) && climbOk(this.exp.map, e.tx, e.ty, p.x, p.y))   // 2026-12-12：段差をよじ登らない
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
