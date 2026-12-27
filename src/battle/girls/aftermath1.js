// File: src/battle/girls/aftermath1.js
// ステージ 1 の 10 人の「絶頂のあと、主人公の力の使い道」（2026-11-23。docs/stage1/design.md 3 章）。girls/aftermath.js の AFTERMATHS に足す。
//   (c, e, info, cfg) → 何かしたら true。info = { taken, levels, k（0〜1：強さ）, bound }。数値は B.girls.<子>.after（data/stage1Rework.js）
//   「その階のあいだ下がらない」は、c.holdMeter（combatGirls.js）で、その子の値を止める
import { afterLine } from '../../data/aftermathLines.js';
import { chebyshev } from '../../dungeon/gridMath.js';
import { placeMist } from './pinkBreathImp.js';
import { lineageOf } from '../../data/lineages.js';

const GOLD = '#ffd36b';
export const say = (c, e, key, delay = 0) => {
  const line = afterLine(e.speciesId, key);
  if (line) c.later(delay, () => { if (c.exp.units.includes(e)) c.speak(e, line); });
};
export const callout = (c, u, text, size = 22, color = GOLD, delay = 0.2) => c.fx({ type: 'callout', delay, x: c.body(u).x, y: c.head(u).y - 60, text, color, size, wobble: 0.08, life: 2.0 });
const heroCallout = (c, text, color, size = 20, delay = 0.4) => {
  const h = c.exp.hero;
  c.fx({ type: 'callout', delay, x: c.body(h).x, y: c.head(h).y - 80, text, color, size, wobble: 0.06, life: 2.2 });
};
export const girlsNear = (c, e, r, self = false) => c.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && (self || u !== e) && !u.decoyOf && chebyshev(u.tx, u.ty, e.tx, e.ty) <= r);
const passFx = (c, from, to, color = GOLD) => {
  const a = c.body(from);
  const b = c.body(to);
  c.fx({ type: 'flow', from: { x: a.x, y: a.y - 20 }, to: { x: b.x, y: b.y - 20 }, shapes: ['star', 'heart', 'dot'], colors: [GOLD, '#ffffff', color], count: 16, size: [4, 8], life: 0.6, arc: 30, glow: true });
};
/** その子の値を増やす（上限 max） */
const bump = (c, key, n, max = 100) => c.setMeter(key, Math.max(0, Math.min(max, c.meter(key) + n)));

export const AFTERMATHS1 = {
  // 盗み取る：カモ度がその階のあいだ下がらない（+）。シーフ系統の仲間がそばにいれば、力を手渡す
  thiefChan(c, e, info, cfg) {
    bump(c, 'thiefChan.kamo', cfg.kamo + cfg.kamoUp * info.k, c.B.girls.thiefChan.kamo.max);
    c.holdMeter('thiefChan.kamo', { noDown: true });
    heroCallout(c, 'カモ認定……（この階のあいだ、カモ度が下がらない）', '#ff9933');
    callout(c, e, '盗み取り♡', 22, '#ff9933');
    say(c, e, 'use', 0.3);
    const mate = girlsNear(c, e, cfg.passRange).find((u) => lineageOf(u.speciesId) === 'thief');
    if (mate) {
      c.later(0.8, () => {
        if (!c.exp.units.includes(mate)) return;
        passFx(c, e, mate, '#ff9933');
        c.gainDrainExperience(mate, Math.max(1, info.taken * cfg.passShare), { shared: true, fromHero: false });
        mate.heroPower = { left: Math.ceil(c.B.aftermath.auraTurns / 2), k: info.k * 0.6 };
        say(c, e, 'pass', 0.2);
      });
    }
    c.emit('log', 'girlNote', { text: `シーフちゃんが、主人公の力を盗み取った……（この階のあいだ、カモ度が下がらない${mate ? `。${mate.name}にも手渡した` : ''}）` });
    return true;
  },

  // 印を残す：その階のあいだ、キスの印は marks より下がらない（すぐ動けなくなる）
  kissDevil(c, e, info, cfg) {
    const key = 'kissDevil.mark';
    const n = Math.max(c.meter(key), cfg.marks);
    c.setMeter(key, n);
    c.holdMeter(key, { min: cfg.marks });
    const h = c.exp.hero;
    c.fx({ type: 'burst', delay: 0.3, x: c.body(h).x, y: c.head(h).y - 10, shapes: ['lips'], colors: ['#ff4f9a', '#b04fff', GOLD], count: 10, speed: [30, 100], size: [6, 10], life: 1.0, gravity: -30 });
    heroCallout(c, `唇の印が残った 💋×${cfg.marks}（この階のあいだ）`, '#ff4f9a');
    say(c, e, 'use', 0.3);
    c.emit('log', 'girlNote', { text: `キス小悪魔が、主人公の力で唇の印を残した……（この階のあいだ、印は ${cfg.marks} より減らない）` });
    return true;
  },

  // 匂いが広がる：もやが広く（+rAdd マス）、とろけ +
  peachGal(c, e, info, cfg) {
    const turns = cfg.turns + Math.round(cfg.turnsUp * info.k);
    c.save.currentRun.peachWideUntil = (c.exp.turnCount ?? 0) + turns;
    bump(c, 'peachGal.melt', cfg.melt, c.B.girls.peachGal.melt.max);
    const b = c.body(e);
    c.fx({ type: 'ring', x: b.x, y: b.y + 20, r: 140, squash: 0.45, color: '#ff9fd0', width: 6, alpha: 0.7, life: 1.0 });
    c.fx({ type: 'burst', x: b.x, y: b.y, shapes: ['heart', 'dot'], colors: ['#ff9fd0', '#ffd6ec', GOLD], count: 24, speed: [60, 200], size: [4, 8], life: 1.1 });
    callout(c, e, `甘い匂いが広がる（${turns} ターン）`, 20, '#ff9fd0');
    say(c, e, 'use', 0.3);
    c.emit('log', 'girlNote', { text: `ももちゃんの甘い匂いが、主人公の力で広がった（${turns} ターン、もやが広い）` });
    return true;
  },

  // 記録に残す：いま果てた部位を記録。その部位を突く技が、その冒険のあいだ強い
  jitoMaid(c, e, info, cfg) {
    const attr = c.drainAttr ?? c.solo?.attr ?? info.bound?.binders?.[0]?.attr ?? 'foot';
    const run = c.save.currentRun;
    run.maidRecord = { attr, mul: 1 + cfg.mul + cfg.mulUp * info.k };
    const label = { mouth: '口', bust: '胸', hip: 'お尻', foot: '足', hand: '手' }[attr] ?? attr;
    c.fx({ type: 'callout', x: c.body(e).x, y: c.head(e).y - 100, text: `記録：${label}`, color: '#9fe3ff', size: 26, life: 1.8, wobble: 0.04 });
    callout(c, e, `記録しました：${label}`, 20, '#9fe3ff');
    say(c, e, 'use', 0.3);
    c.emit('log', 'girlNote', { text: `メイドさんが、主人公の果てた部位を記録した……（この冒険のあいだ、${label}の攻めが ×${run.maidRecord.mul.toFixed(2)}）` });
    return true;
  },

  // 甘やかしが続く：安心がその階のあいだ下がらない（+）
  sweetOnee(c, e, info, cfg) {
    bump(c, 'sweetOnee.relief', cfg.relief, c.B.girls.sweetOnee.relief?.max ?? 100);
    c.holdMeter('sweetOnee.relief', { noDown: true });
    const h = c.exp.hero;
    c.fx({ type: 'ring', delay: 0.3, x: c.body(h).x, y: c.body(h).y + 20, r: 80, squash: 0.45, color: '#ffd6ec', width: 6, alpha: 0.8, life: 1.2 });
    heroCallout(c, '甘やかされたまま……（この階のあいだ、安心が下がらない）', '#ffb3d9');
    say(c, e, 'use', 0.3);
    c.emit('log', 'girlNote', { text: '甘やかしお姉さんに、主人公の力を包まれた……（この階のあいだ、安心が下がらない）' });
    return true;
  },

  // 審判が近づく：カウント -cut（1 まで）。数えていなければ、数えはじめる
  fallenSister(c, e, info, cfg) {
    const key = 'fallenSister.count';
    const run = c.save.currentRun;
    const start = c.B.girls.fallenSister.count.start;
    const before = run.sisterCounting ? c.meter(key) : start;
    const after = Math.max(1, before - cfg.cut);
    run.sisterCounting = true;
    c.setMeter(key, after);
    c.fx({ type: 'callout', delay: 0.3, x: c.body(e).x, y: c.head(e).y - 70, text: `審判まで、あと ${after}`, color: '#b48aff', size: 24, wobble: 0.05, life: 2.0 });
    c.emit('se', { id: 'holyChime', gain: 0.7 });
    say(c, e, 'use', 0.4);
    c.emit('log', 'girlNote', { text: `堕ちたシスターが、主人公の力で審判を早めた……（カウント ${before} → ${after}）` });
    return true;
  },

  // 主人公の力で踊る：まわりの子（自分も）が、しばらく声援で強くなる
  fallenDancer(c, e, info, cfg) {
    const fans = girlsNear(c, e, cfg.range, true);
    const turns = cfg.turns + Math.round(cfg.turnsUp * info.k);
    const until = (c.exp.turnCount ?? 0) + turns;
    for (const u of fans) {
      u.cheerUntil = Math.max(u.cheerUntil ?? -1, until);
      const b = c.body(u);
      c.fx({ type: 'burst', delay: 0.3, x: b.x, y: c.head(u).y, shapes: ['star', 'heart'], colors: ['#ffb347', GOLD, '#ffffff'], count: 10, speed: [40, 140], size: [3, 7], life: 0.9, glow: true });
    }
    c.emit('se', { id: 'sigMark', tx: e.tx, ty: e.ty, gain: 0.9 });
    callout(c, e, `もう一曲♡（${turns} ターン）`, 22, '#ffb347');
    say(c, e, 'use', 0.3);
    c.emit('log', 'girlNote', { text: `堕ちた踊り子が、主人公の力で踊った（まわりの ${fans.length} 人が ${turns} ターン、吸う量 ×${c.B.tactics.dancerCheer.mul}）` });
    return true;
  },

  // もやがたまる：その子のまわりに、主人公の力でできたもや
  pinkBreathImp(c, e, info, cfg) {
    const r = cfg.r + (info.k >= 0.5 ? cfg.rUp : 0);
    const tiles = [];
    for (let y = e.ty - r; y <= e.ty + r; y++) for (let x = e.tx - r; x <= e.tx + r; x++) tiles.push({ x, y });
    const n = placeMist(c, e, tiles);
    if (!n) return false;
    const b = c.body(e);
    c.fx({ type: 'burst', x: b.x, y: b.y, shapes: ['dot', 'heart'], colors: ['#ff8fd0', '#ffd6ec', GOLD], count: 26, speed: [40, 160], size: [5, 10], life: 1.3, gravity: -20 });
    callout(c, e, 'ふーっ……♡ もや、いっぱい', 20, '#ff8fd0');
    say(c, e, 'use', 0.3);
    c.emit('log', 'girlNote', { text: `桃色吐息小悪魔が、主人公の力で、まわりにもやをためた（${n} マス）` });
    return true;
  },

  // わからせが残る：おっぱい中毒 +・「胸に弱い」+
  bustSuccubus(c, e, info, cfg) {
    bump(c, 'bustSuccubus.addict', cfg.addict, c.B.girls.bustSuccubus.addict?.max ?? 100);
    c.gainWeakness('bust', cfg.weak, { delay: 0.8 });
    heroCallout(c, `わからされた……（おっぱい中毒 +${cfg.addict}）`, '#ff5fa0');
    say(c, e, 'use', 0.3);
    c.emit('log', 'girlNote', { text: `おっぱいサキュバスに、主人公の力でわからせが残った（おっぱい中毒 +${cfg.addict}・胸に弱い +${cfg.weak}%）` });
    return true;
  },

  // ときめきが移る：ときめき +、まわりの子が、その階のあいだ少し強い
  plumpGal(c, e, info, cfg) {
    bump(c, 'plumpGal.thrill', cfg.thrill, c.B.girls.plumpGal.thrill?.max ?? 100);
    const mates = girlsNear(c, e, cfg.range);
    const mul = 1 + cfg.boost * (0.5 + info.k);
    mates.forEach((u, i) => c.later(0.3 * i, () => {
      if (!c.exp.units.includes(u)) return;
      u.girlBoost = (u.girlBoost ?? 1) * mul;
      passFx(c, e, u, '#ff7ac8');
    }));
    callout(c, e, mates.length ? 'みんなで遊ぼ♡' : 'ときめき、とまんない♡', 22, '#ff7ac8');
    say(c, e, 'use', 0.3);
    c.emit('log', 'girlNote', { text: `むちむちギャルのときめきが、主人公の力で広がった（${mates.length} 人の吸う量 ×${mul.toFixed(2)}）` });
    return true;
  }
};
