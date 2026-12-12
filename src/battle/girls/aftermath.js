// File: src/battle/girls/aftermath.js
// 絶頂のあと、主人公から移った力の、その子ならではの使い道（2026-11-23。battle/combatAftermath.js から）。
//   AFTERMATHS[子のID](c, e, info, cfg) → 何かしたら true。c は Combat、info = { taken, levels, before, after, k（0〜1：強さ）, bound }
//   数値は B.girls.<子>.after（data/stage2Girls.js）、台詞は data/aftermathLines.js
//   型：生み出す（おひめさま）・溜める（セクシーバニー・むちももバニー）・刻む（あしうら小悪魔）・配る（ねこみみメイド・にぎにぎアイドル）・
//       化ける（見習いサキュバス）・持ち逃げ（お尻シーフ）・分け合う（お尻お姉さん）・包む（おっぱいお姉さん）
import { afterLine } from '../../data/aftermathLines.js';
import { spawnClone } from './princess.js';
import { chebyshev } from '../../dungeon/gridMath.js';
import { reachOk } from '../../dungeon/levels.js';
import { AFTERMATHS1 } from './aftermath1.js';

const GOLD = '#ffd36b';
const say = (c, e, key, delay = 0) => {
  const line = afterLine(e.speciesId, key);
  if (line) c.later(delay, () => { if (c.exp.units.includes(e)) c.speak(e, line); });
};
/** 勇者の光が、その子から相手へ渡る */
const passFx = (c, from, to, color = GOLD) => {
  const a = c.body(from);
  const b = c.body(to);
  c.fx({ type: 'flow', from: { x: a.x, y: a.y - 20 }, to: { x: b.x, y: b.y - 20 }, shapes: ['star', 'heart', 'dot'], colors: [GOLD, '#ffffff', color], count: 16, size: [4, 8], life: 0.6, arc: 30, glow: true });
  c.fx({ type: 'burst', delay: 0.5, x: b.x, y: c.head(to).y, shapes: ['star', 'heart'], colors: [GOLD, color], count: 12, speed: [40, 140], size: [3, 7], life: 0.8, glow: true });
};
const girlsNear = (c, e, r, self = false) => c.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && (self || u !== e) && !u.decoyOf && chebyshev(u.tx, u.ty, e.tx, e.ty) <= r);
const callout = (c, u, text, size = 22, color = GOLD, delay = 0.2) => c.fx({ type: 'callout', delay, x: c.body(u).x, y: c.head(u).y - 60, text, color, size, wobble: 0.08, life: 2.0 });

export const AFTERMATHS = {
  ...AFTERMATHS1,   // ステージ 1 の 10 人（girls/aftermath1.js）
  // 生み出す：あなたの力で、分身を生む（たくさん吸うほど 2 体・強く）。分身にも、勇者の力の印
  princess(c, e, info, cfg) {
    const n = info.k >= cfg.twoAt ? 2 : 1;
    let made = 0;
    for (let i = 0; i < n; i++) {
      const u = spawnClone(c, e, cfg.cap);   // 同時に cap 体まで（分身が果てさせて、また分身……で、ふくらみすぎないように）
      if (!u) break;
      u.girlBoost = (u.girlBoost ?? 1) * (1 + cfg.boost * info.k);
      u.heroPower = { left: c.B.aftermath.auraTurns, k: info.k };
      passFx(c, e, u, '#ffb3c8');
      made += 1;
    }
    if (!made) return false;
    callout(c, e, made > 1 ? 'あなたの力から、分身がふたり' : 'あなたの力から、分身が生まれた', 22);
    say(c, e, 'use', 0.3);
    c.emit('log', 'girlNote', { text: `おひめさまが、主人公の力で分身を ${made} 体生んだ（分身の吸う量 +${Math.round(cfg.boost * info.k * 100)}%）` });
    return true;
  },

  // 溜める：胸元にビームを充填。次の光線（予告の床）は、主人公の力のぶん強い（uses 回まで）
  sexyBunny(c, e, info, cfg) {
    e.afterCharge = { mul: 1 + cfg.mul * info.k, uses: cfg.uses, label: 'お客さまの力・充填済み' };
    e.afterPrefer = { skills: ['bunnyBeam', 'bunnyWide', 'bunnySig'], mul: cfg.prefer, until: (c.exp.turnCount ?? 0) + cfg.turns };
    const b = c.body(e);
    c.fx({ type: 'swirl', x: b.x, y: b.y - 30, shapes: ['star', 'heart'], colors: [GOLD, '#ff3355', '#ffffff'], count: 28, r0: 140, r1: 8, turns: -1.4, life: 1.2, size: [3, 8], glow: true });
    c.emit('se', { id: 'beamCharge', tx: e.tx, ty: e.ty, params: { sec: 1.2 } });
    callout(c, e, `胸元に、充填 ×${e.afterCharge.mul.toFixed(1)}`, 22);
    say(c, e, 'use', 0.3);
    c.emit('log', 'girlNote', { text: `セクシーバニーが、主人公の力を胸元に溜めた……（次の光線 ×${e.afterCharge.mul.toFixed(1)}）` });
    return true;
  },

  // 溜める：太ももに溜める。次に離れようとしたら、必ずつかまえる（uses 回）。つかまえたとき、少し多く吸う
  thighBunny(c, e, info, cfg) {
    e.tbSure = { uses: cfg.uses, mul: 1 + cfg.mul * info.k };
    const b = c.body(e);
    c.fx({ type: 'ring', x: b.x, y: b.y + 20, r: 70, squash: 0.45, color: GOLD, width: 6, alpha: 0.9, life: 0.8 });
    c.emit('se', { id: 'thighSquish', tx: e.tx, ty: e.ty });
    callout(c, e, '太ももに、きみの力がぱんぱん', 20);
    say(c, e, 'use', 0.3);
    c.emit('log', 'girlNote', { text: `むちももバニーが、主人公の力を太ももに溜めた……（次に離れようとしたら、必ずつかまる。${cfg.uses} 回）` });
    return true;
  },

  // 刻む：主人公の力で、光る足あとを床に刻む（予告の床。踏んだまま弾けると、主人公の力で吸われる）
  soleImp(c, e, info, cfg) {
    let n = 0;
    for (let i = 0; i < cfg.marks; i++) {
      n += c.placeStrike?.(e, { kind: 'strike', pattern: 'charm', charm: 'foot', attr: 'foot', delay: cfg.delay + i, mpRate: cfg.mpRate * (1 + info.k), label: 'おにーさんの力の足あと' }) ?? 0;
    }
    if (!n) return false;
    say(c, e, 'use', 0.4);
    c.emit('log', 'girlNote', { text: 'あしうら小悪魔が、主人公の力で足あとを刻んだ……（踏んだまま弾けると、吸われる）' });
    return true;
  },

  // 配る：近くの子へ「おすそわけ」（主人公の力のぶん、レベルが上がる）。あげる子がいなければ、ぜんぶ自分のもの
  nekoMaid(c, e, info, cfg) {
    const mates = girlsNear(c, e, cfg.range).slice(0, cfg.max);
    if (!mates.length) {
      e.girlBoost = (e.girlBoost ?? 1) * (1 + cfg.keepBoost * info.k);
      callout(c, e, 'ぜーんぶ、みゃーのもの', 20);
      say(c, e, 'keep', 0.3);
      return true;
    }
    const share = Math.max(1, info.taken * cfg.share);
    mates.forEach((u, i) => c.later(0.35 * i, () => {
      if (!c.exp.units.includes(u)) return;
      passFx(c, e, u, '#ffcc33');
      c.gainDrainExperience(u, share, { shared: true, fromHero: false });
      u.heroPower = { left: Math.ceil(c.B.aftermath.auraTurns / 2), k: info.k * 0.6 };
      c.fx({ type: 'callout', delay: 0.5, x: c.body(u).x, y: c.head(u).y - 40, text: 'おすそわけ♡', color: '#ffcc33', size: 16, life: 1.4 });
    }));
    say(c, e, 'use', 0.2);
    c.emit('log', 'girlNote', { text: `ねこみみメイドが、主人公の力を ${mates.length} 人におすそわけした` });
    return true;
  },

  // 配る：ミニライブ。まわりの子（自分も）が、しばらく声援で強くなる
  nigiIdol(c, e, info, cfg) {
    const fans = girlsNear(c, e, cfg.range, true);
    const turns = cfg.turns + Math.round(cfg.turnsUp * info.k);
    const until = (c.exp.turnCount ?? 0) + turns;
    for (const u of fans) {
      u.cheerUntil = Math.max(u.cheerUntil ?? -1, until);
      const b = c.body(u);
      c.fx({ type: 'burst', delay: 0.3, x: b.x, y: c.head(u).y, shapes: ['star', 'heart'], colors: ['#33ccff', GOLD, '#ffffff'], count: 10, speed: [40, 140], size: [3, 7], life: 0.9, glow: true });
    }
    c.emit('se', { id: 'idolSparkle', tx: e.tx, ty: e.ty, gain: 1.1 });
    callout(c, e, `ミニライブ♡（${turns} ターン）`, 22, '#33ccff');
    say(c, e, 'use', 0.3);
    c.emit('log', 'girlNote', { text: `にぎにぎアイドルが、主人公の力でミニライブを開いた（まわりの ${fans.length} 人が ${turns} ターン、吸う量 ×${c.B.tactics.dancerCheer.mul}）` });
    return true;
  },

  // 化ける：主人公の力で「一人前」に進級（その階のあいだ。吸う量が上がる）。もう一人前なら、さらに上へ
  traineeSuccubus(c, e, info, cfg) {
    const again = Boolean(e.trnPromoted);
    e.trnPromoted = (e.trnPromoted ?? 0) + 1;
    e.girlBoost = (e.girlBoost ?? 1) * (1 + cfg.boost * (0.5 + info.k));
    e.name = '一人前のサキュバス';
    const b = c.body(e);
    c.fx({ type: 'wash', color: '#ff5577', alpha: 0.22, mode: 'edge', life: 1.4, inSec: 0.1 });
    c.fx({ type: 'flow', from: { x: b.x - 70, y: b.y - 50 }, to: { x: b.x - 10, y: b.y - 30 }, shapes: ['heartLine', 'star'], colors: ['#ff5577', GOLD], count: 12, size: [5, 9], life: 0.6, glow: true });
    c.fx({ type: 'flow', from: { x: b.x + 70, y: b.y - 50 }, to: { x: b.x + 10, y: b.y - 30 }, shapes: ['heartLine', 'star'], colors: ['#ff5577', GOLD], count: 12, size: [5, 9], life: 0.6, glow: true });
    c.emit('se', { id: 'masteredSkill', tx: e.tx, ty: e.ty, params: { n: Math.min(3, e.trnPromoted + 1) } });
    callout(c, e, again ? 'もっと上へ……♡' : '一人前に、進級♡', 24, '#ff5577');
    say(c, e, again ? 'already' : 'use', 0.3);
    c.emit('log', 'girlNote', { text: `見習いサキュバスが、主人公の力で一人前に進級した……（この階のあいだ、吸う量 ×${e.girlBoost.toFixed(2)}）` });
    return true;
  },

  // 持ち逃げ：主人公の力を持って逃げる。逃げきったら、次の階でその力で強くなって出てくる（捕まえても、力は戻らない）
  hipThief(c, e, info, cfg) {
    e.hthLoot = { levels: Math.max(cfg.minLevels, info.levels), steps: cfg.steps };
    e.hthHaming = false;
    callout(c, e, '持ち逃げ〜♡', 22, '#ff9933');
    say(c, e, 'use', 0.2);
    c.emit('log', 'girlNote', { text: 'お尻シーフが、主人公の力を持って逃げ出した……（逃げきられると、次の階で強くなって出てくる）' });
    return true;
  },

  // 分け合う：弟子（お尻シーフ）か、近くの子を呼んで、こすり合わせて分け合う（ふつうの「こすり合わせ」の、お尻お姉さん版）
  hipOnee(c, e, info, cfg) {
    const mates = girlsNear(c, e, cfg.range).filter((u) => !u.bonding);
    mates.sort((a, b) => (b.speciesId === 'hipThief') - (a.speciesId === 'hipThief') || chebyshev(a.tx, a.ty, e.tx, e.ty) - chebyshev(b.tx, b.ty, e.tx, e.ty));
    const mate = mates[0];
    if (!mate) {
      e.girlBoost = (e.girlBoost ?? 1) * (1 + cfg.aloneBoost * info.k);
      callout(c, e, 'ぜんぶ、私のもの', 20, '#7755ff');
      say(c, e, 'alone', 0.3);
      return true;
    }
    const pair = c.afterRubPair?.(e, mate, { a: Math.max(1, info.taken), b: 1 });
    if (!pair) return false;
    passFx(c, e, mate, '#7755ff');
    say(c, e, 'use', 0.3);
    c.emit('log', 'girlNote', { text: `お尻お姉さんが、${mate.name}と主人公の力を分け合いはじめた` });
    return true;
  },

  // 包む：まわりの子を抱き寄せて、元気にする（HP がもどり、主人公の力を少しずつ分ける）
  bustOnee(c, e, info, cfg) {
    const kids = girlsNear(c, e, cfg.range);
    const share = Math.max(1, info.taken * cfg.share);
    kids.forEach((u, i) => c.later(0.3 * i, () => {
      if (!c.exp.units.includes(u)) return;
      // 抱き寄せる：お姉さんの隣へ
      if (chebyshev(u.tx, u.ty, e.tx, e.ty) > 1) {
        const p = c.exp.freeNear(e.tx, e.ty);
        if (p && chebyshev(p.x, p.y, e.tx, e.ty) <= 1 && reachOk(c.exp.map, p.x, p.y, e.tx, e.ty)) { u.moveTo(p.x, p.y); u.fromX = p.x; u.fromY = p.y; }
      }
      u.hp = u.maxHp;
      passFx(c, e, u, '#ff88aa');
      c.gainDrainExperience(u, share, { shared: true, fromHero: false });
      c.exp.refresh?.();
    }));
    e.hp = e.maxHp;
    callout(c, e, kids.length ? `みんな、おいで♡（${kids.length} 人）` : 'よしよし……♡', 22, '#ff88aa');
    say(c, e, kids.length ? 'use' : 'hug', 0.3);
    c.emit('se', { id: 'pafuBounce', tx: e.tx, ty: e.ty });
    c.emit('log', 'girlNote', { text: `おっぱいお姉さんが、まわりの子を抱き寄せた（HP がもどり、主人公の力を分けた。${kids.length} 人）` });
    return true;
  }
};
