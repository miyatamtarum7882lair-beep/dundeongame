// File: src/battle/finisherFx.js
// 必殺技の一撃ごとの演出。その子の型（motif：data/finisherSignatures.js）ごとに、まるで違う見せ方をする。
//   open：最初の一撃の前に一度だけ（紋様・画面の色）／hit：一撃ごと／fin：最後の一撃に重ねる締め
//   言葉の出し方も型ごとに変えられる（say: false なら、型の中で自分で出す）
const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

/** 演出の道具箱：位置（主人公・その子）と、よく使う fx を短く書けるように */
function kit(c, pl, index, count) {
  const e = pl.e;
  const st = pl.lureStyle;
  const th = c.theme(e);
  const hero = c.exp.hero;
  const H = c.body(hero);
  const hy = c.head(hero).y;
  const E = c.body(e);
  const ey = c.head(e).y;
  const cols = st.colors ?? [th.main, th.glow, '#ffffff'];
  const fx = (o) => c.fx(o);
  const k = {
    c, e, st, th, H, hy, E, ey, cols, i: index, n: count, last: index === count - 1,
    t: index / Math.max(1, count - 1),          // 0 → 1（だんだん強く）
    alt: index % 2 === 0 ? 1 : -1,               // 左右に振る
    main: cols[0], sub: cols[1] ?? th.glow, shapes: st.shapes ?? ['heart'],
    fx,
    text(i = index) { return st.texts[i % st.texts.length]; },
    say(text, o = {}) {
      fx({ type: 'callout', x: o.x ?? H.x + rand(-45, 45), y: o.y ?? hy - 30 + rand(-25, 25), text, color: o.color ?? th.main, size: o.size ?? 22, life: o.life ?? 0.9, rise: o.rise ?? 14, wobble: o.wobble ?? 0.08, delay: o.delay });
    },
    burst(x, y, o = {}) {
      fx({ type: 'burst', x, y, shapes: o.shapes ?? k.shapes, colors: o.colors ?? cols, count: o.count ?? 12, speed: o.speed ?? [60, 180], size: o.size ?? [5, 9], life: o.life ?? 0.8, gravity: o.gravity ?? -30, glow: o.glow ?? true, angle: o.angle, spread: o.spread, stagger: o.stagger, delay: o.delay });
    },
    ring(x, y, r, o = {}) {
      fx({ type: 'ring', x, y, r, color: o.color ?? k.main, width: o.width ?? 5, squash: o.squash ?? 1, alpha: o.alpha ?? 0.75, fill: o.fill, glow: o.glow, life: o.life ?? 0.5, delay: o.delay });
    },
    swirl(x, y, o = {}) {
      fx({ type: 'swirl', x, y, shapes: o.shapes ?? k.shapes, colors: o.colors ?? cols, count: o.count ?? 14, r0: o.r0 ?? 120, r1: o.r1 ?? 10, turns: o.turns ?? 1, life: o.life ?? 0.8, size: o.size ?? [4, 8], glow: true, clockwise: o.clockwise, squash: o.squash, rise: o.rise, delay: o.delay });
    },
    flow(from, to, o = {}) {
      fx({ type: 'flow', from, to, shapes: o.shapes ?? k.shapes, colors: o.colors ?? cols, count: o.count ?? 8, life: o.life ?? 0.55, spanSec: o.spanSec ?? 0.3, arc: o.arc ?? 40, size: o.size ?? [5, 9], glow: true, spread: o.spread, wobble: o.wobble, delay: o.delay });
    },
    cloud(x, y, o = {}) {
      fx({ type: 'cloud', from: { x, y }, to: o.to ?? { x, y: y - 30 }, colors: o.colors ?? cols, count: o.count ?? 8, r: o.r ?? [10, 34], life: o.life ?? 1.0, spread: o.spread ?? 30, lift: o.lift ?? 18, alpha: o.alpha, delay: o.delay });
    },
    glyph(x, y, style, o = {}) {
      fx({ type: 'glyph', x, y, style, mark: o.mark ?? 'heart', color: o.color ?? k.main, sub: o.sub ?? k.sub, r: o.r ?? 70, life: o.life ?? 1.2, spin: o.spin ?? 1.5, squash: o.squash, alpha: o.alpha, delay: o.delay });
    },
    impact(x, y, size = 40, o = {}) { fx({ type: 'impact', x, y, size, color: o.color, delay: o.delay }); },
    wash(color, alpha, o = {}) { fx({ type: 'wash', color, alpha, mode: o.mode ?? 'edge', life: o.life ?? 0.8, inSec: o.inSec ?? 0.1, delay: o.delay }); },
    flash(color = '#ffffff', alpha = 0.4, o = {}) { fx({ type: 'flash', color, alpha, life: o.life ?? 0.22, delay: o.delay }); },
    lines(color = k.main, count = 40, alpha = 0.5, o = {}) { fx({ type: 'speedLines', color, count, alpha, life: o.life, delay: o.delay }); },
    shake(power) { fx({ type: 'shake', power }); },
    se(id, gain = 0.6, delay) { c.emit('se', { id, tx: e.tx, ty: e.ty, gain, delay }); },
    heroPt(dx = 0, dy = 0) { return { x: H.x + dx, y: H.y + dy }; },
    headPt(dx = 0, dy = 0) { return { x: H.x + dx, y: hy + dy }; },
    enemyPt(dx = 0, dy = 0) { return { x: E.x + dx, y: ey + dy }; }
  };
  return k;
}

// ---- 演出の型 ----
// 一撃ごとの言葉は、say が false の型を除いて、主人公のまわりに自動で出す
export const FINISHER_MOTIFS = {
  // キスの雨：唇が飛んできて、画面にキスマーク
  kiss: {
    hit(k) {
      k.flow(k.enemyPt(0, 10), k.headPt(0, 10), { shapes: ['lips', 'heart'], count: 5, arc: 30 * k.alt });
      k.fx({ type: 'kiss', delay: 0.35 });
      k.ring(k.H.x, k.hy + 5, 26 + 6 * k.i, { squash: 0.8, width: 3, life: 0.35, delay: 0.35 });
      k.shake(0.3);
    },
    fin(k) {
      for (let j = 0; j < 3; j++) k.fx({ type: 'kiss', delay: 0.12 * j });
      k.burst(k.H.x, k.hy, { shapes: ['lips', 'heart'], count: 40, speed: [120, 320], size: [7, 13] });
    }
  },
  // キスで印をつける狩り：狙いの輪が絞られ、そこへ唇が刺さる
  mark: {
    hit(k) {
      const x = k.H.x + rand(-38, 38);
      const y = k.H.y + rand(-50, 10);
      k.ring(x, y, 46, { width: 2, alpha: 0.9, life: 0.3 });
      k.ring(x, y, 18, { width: 3, alpha: 0.9, life: 0.3, delay: 0.12 });
      k.burst(x, y, { shapes: ['lips'], count: 4, speed: [10, 40], size: [9, 12], gravity: 0, life: 1.0, delay: 0.2 });
      k.fx({ type: 'kiss', delay: 0.2 });
    },
    fin(k) {
      k.swirl(k.H.x, k.H.y - 20, { shapes: ['lips', 'heartLine'], count: 24, r0: 160, r1: 20, turns: 1.6 });
      k.lines(k.main, 60, 0.6);
    }
  },
  // 吐息：その子の口から、もやが吹きかかる
  breath: {
    open(k) { k.wash(k.main, 0.18, { life: k.n * 0.5 + 1.2, mode: 'edge' }); },
    hit(k) {
      k.fx({ type: 'breath', from: k.enemyPt(0, 6), to: k.headPt(0, 0), color: k.main });
      k.cloud(k.H.x, k.hy, { count: 6, r: [14, 40], lift: 26 });
    },
    fin(k) {
      k.wash(k.main, 0.4, { mode: 'full', life: 1.6, inSec: 0.3 });
      k.swirl(k.H.x, k.hy, { shapes: ['fluff', 'heart'], count: 30, r0: 200, r1: 10, turns: 2, life: 1.3 });
    }
  },
  // 耳もとの囁き：小さな言葉が、耳のまわりに次々に浮かぶ
  whisper: {
    say: false,
    open(k) { k.wash('#2a0830', 0.25, { life: k.n * 0.3 + 1.6 }); },
    hit(k) {
      for (let j = 0; j < 2; j++) k.say(k.text(k.i + j), { x: k.H.x + k.alt * rand(30, 70), y: k.hy - 10 + rand(-20, 20), size: 14, life: 1.2, rise: 6, color: k.sub, delay: j * 0.1 });
      k.burst(k.H.x + k.alt * 30, k.hy, { count: 5, speed: [10, 40], size: [3, 5], gravity: -20 });
    },
    fin(k) {
      for (let j = 0; j < 8; j++) {
        const a = (j / 8) * Math.PI * 2;
        k.say(k.text(j), { x: k.H.x + Math.cos(a) * 110, y: k.hy - 20 + Math.sin(a) * 60, size: 15, life: 1.6, rise: 4, color: k.sub, delay: j * 0.05 });
      }
    }
  },
  // おねだり：ハートのしゃぼん玉が、だんだん大きく
  plead: {
    hit(k) {
      k.burst(k.H.x + rand(-30, 30), k.hy + 10, { shapes: ['bubble', 'heart'], count: 4 + k.i, speed: [20, 60], size: [6 + 4 * k.t, 12 + 8 * k.t], gravity: -80, life: 1.1 });
      k.shake(0.2);
    },
    fin(k) { k.burst(k.H.x, k.hy, { shapes: ['bubble', 'heart'], count: 30, speed: [60, 200], size: [10, 22], gravity: -90, life: 1.4 }); }
  },
  // 胸で挟む：まわりから輪が締まる
  squeeze: {
    hit(k) {
      k.ring(k.H.x, k.H.y - 10, 120 - 12 * k.i, { squash: 0.55, width: 7, life: 0.45 });
      k.burst(k.H.x, k.H.y - 10, { shapes: ['bubble', 'heart'], count: 10, speed: [40, 120] });
      k.shake(0.5);
    },
    fin(k) {
      k.ring(k.H.x, k.H.y - 10, 200, { squash: 0.6, width: 10, fill: true, glow: true, alpha: 0.5, life: 0.9 });
      k.fx({ type: 'hearts', x: k.H.x, y: k.hy, count: 30, size: 1.5 });
    }
  },
  // たぷんっ：胸が弾み、大きなハートが跳ね返る
  bounce: {
    hit(k) {
      k.fx({ type: 'heartProjectile', from: k.heroPt(k.alt * 60, -80), to: k.headPt(0, 0), durSec: 0.35, arcPx: 50, size: 1.2 + 0.2 * k.i });
      k.ring(k.H.x, k.hy + 10, 50, { squash: 0.5, width: 4, delay: 0.35 });
      k.shake(0.6);
    },
    fin(k) {
      for (let j = 0; j < 4; j++) k.fx({ type: 'heartProjectile', from: k.heroPt((j - 1.5) * 70, -140), to: k.headPt(0, 0), durSec: 0.5, arcPx: 80, size: 2, delay: j * 0.08 });
      k.flash(k.main, 0.35, { delay: 0.5 });
    }
  },
  // 太ももで挟む：左右から交互に
  muchi: {
    hit(k) {
      k.impact(k.H.x + 34 * k.alt, k.H.y, 34);
      k.burst(k.H.x + 34 * k.alt, k.H.y, { count: 8, angle: k.alt > 0 ? 0 : Math.PI, spread: 1.4 });
      k.ring(k.H.x, k.H.y + 10, 60, { squash: 0.3, width: 4, life: 0.3 });
      k.shake(0.5);
    },
    fin(k) {
      k.impact(k.H.x - 40, k.H.y, 70);
      k.impact(k.H.x + 40, k.H.y, 70);
      k.shake(1.4);
    }
  },
  // お尻で潰す：上から落ちてくる、重い一撃
  crush: {
    hit(k) {
      k.flash('#ffffff', 0.45);
      k.shake(1.5);
      k.lines(k.main, 40, 0.5);
      k.impact(k.H.x, k.H.y - 10, 56 + 10 * k.i);
      k.ring(k.H.x, k.H.y + 22, 90, { squash: 0.3, width: 6, life: 0.45 });
    },
    fin(k) {
      k.impact(k.H.x, k.H.y, 96);
      k.ring(k.H.x, k.H.y + 22, 240, { squash: 0.3, width: 9, life: 0.8 });
      k.burst(k.H.x, k.H.y + 20, { shapes: ['star', ...k.shapes], count: 50, speed: [160, 420], gravity: 120 });
    }
  },
  // じわじわ押しつぶす：重みが増して、画面が暗く沈む
  press: {
    open(k) { k.wash('#1a0010', 0.2, { mode: 'full', life: k.n * 0.8 + 1.2, inSec: 0.6 }); },
    hit(k) {
      k.ring(k.H.x, k.H.y + 20, 140 - 30 * k.i, { squash: 0.35, width: 10, alpha: 0.6, life: 0.7 });
      k.impact(k.H.x, k.H.y - 30, 40 + 16 * k.i);
      k.shake(0.8 + 0.4 * k.i);
    },
    fin(k) {
      k.flash(k.main, 0.4);
      k.burst(k.H.x, k.H.y + 24, { count: 40, angle: 0, spread: Math.PI * 2, speed: [200, 380], gravity: 300 });
    }
  },
  // ジャンプして体当たり：ハートの弾が飛んでくる
  rocket: {
    hit(k) {
      k.fx({ type: 'heartProjectile', from: k.enemyPt(0, -40), to: k.headPt(0, 10), durSec: 0.4, arcPx: 120, size: 2 });
      k.lines(k.main, 70, 0.6, { delay: 0.35 });
      k.impact(k.H.x, k.H.y - 10, 80, { delay: 0.4 });
      k.flash('#ffffff', 0.5, { delay: 0.4 });
    },
    fin(k) {
      k.burst(k.H.x, k.H.y, { shapes: ['star', 'heart'], count: 80, speed: [240, 560], size: [8, 16], delay: 0.4 });
      k.fx({ type: 'shake', power: 2.2, delay: 0.4 });
    }
  },
  // 足で踏む：足元に衝撃と輪
  stomp: {
    hit(k) {
      const x = k.H.x + rand(-20, 20);
      k.impact(x, k.H.y + 24, 40);
      k.ring(x, k.H.y + 24, 56, { squash: 0.3, width: 4, life: 0.35 });
      k.fx({ type: 'sparks', x, y: k.H.y + 24, count: 8, color: k.main });
      k.shake(0.5);
    },
    fin(k) {
      for (let j = 0; j < 3; j++) k.impact(k.H.x + (j - 1) * 40, k.H.y + 24, 60, { delay: j * 0.1 });
      k.glyph(k.H.x, k.H.y + 24, k.st.glyph ?? 'heart', { r: 120, life: 1.4 });
    }
  },
  // 冷たく踏む：音も色も静か。青白い粒が、正確に刻まれる
  cold: {
    say: false,
    open(k) { k.wash('#8aa0ff', 0.16, { life: k.n * 0.4 + 1.4 }); },
    hit(k) {
      k.say(k.text(), { x: k.E.x, y: k.ey - 40, size: 16, color: '#cfd8ff', rise: 4, life: 1.0 });
      k.impact(k.H.x, k.H.y + 24, 26, { color: '#cfd8ff' });
      k.burst(k.H.x, k.H.y + 24, { shapes: ['star', 'dot'], count: 6, speed: [20, 50], gravity: 40, glow: false });
    },
    fin(k) { k.flash('#cfd8ff', 0.3); k.ring(k.H.x, k.H.y + 24, 180, { squash: 0.3, color: '#cfd8ff', width: 3, life: 1.2 }); }
  },
  // 指先：主人公のあちこちが、小さく光る
  fingers: {
    hit(k) {
      for (let j = 0; j < 2; j++) k.fx({ type: 'sparkle', x: k.H.x + rand(-40, 40), y: k.H.y + rand(-50, 10), color: k.main });
      k.burst(k.H.x + rand(-20, 20), k.H.y - 10, { count: 6, speed: [30, 90], size: [4, 7] });
    },
    fin(k) { k.swirl(k.H.x, k.H.y - 20, { count: 30, r0: 150, r1: 10, turns: 1.6, life: 1.1 }); }
  },
  // 妖手：いくつもの手で撫で回し、最後に銅鑼が鳴る
  harvest: {
    hit(k) {
      for (let j = 0; j < 3; j++) k.fx({ type: 'sparkle', x: k.H.x + rand(-50, 50), y: k.H.y + rand(-60, 10), color: pick(k.cols) });
      k.flow(k.heroPt(rand(-30, 30), -20), k.enemyPt(0, 20), { shapes: ['coin', 'petal'], count: 4, arc: 50 });
    },
    fin(k) {
      k.se('chinaGong', 0.9);
      k.ring(k.H.x, k.H.y - 20, 260, { width: 12, color: '#ffd36b', alpha: 0.8, life: 1.0 });
      k.burst(k.E.x, k.ey, { shapes: ['coin', 'petal'], count: 40, speed: [100, 300] });
    }
  },
  // 弱点を探る：狙いの十字が、次々に弱いところへ
  probe: {
    hit(k) {
      const x = k.H.x + rand(-40, 40);
      const y = k.H.y + rand(-60, 10);
      k.ring(x, y, 30, { width: 2, color: '#ff4040', alpha: 1, life: 0.5 });
      k.fx({ type: 'callout', x, y: y - 10, text: '弱点♡', color: '#ff4040', size: 14, life: 0.7, rise: 8 });
      k.fx({ type: 'sparks', x, y, count: 6, color: '#ff4040' });
    },
    fin(k) {
      for (let j = 0; j < 6; j++) k.ring(k.H.x + rand(-50, 50), k.H.y + rand(-60, 10), 24, { width: 3, color: '#ff4040', alpha: 1, life: 0.9, delay: j * 0.05 });
      k.flash('#ff4040', 0.3, { delay: 0.3 });
    }
  },
  // 盗む：主人公から、その子へ金貨が吸い寄せられていく
  steal: {
    hit(k) {
      k.flow(k.heroPt(0, -20), k.enemyPt(0, 10), { shapes: ['coin', 'heart'], count: 6, arc: -50 * k.alt });
      k.fx({ type: 'sparks', x: k.H.x, y: k.H.y - 20, count: 8, color: '#ffd36b' });
    },
    fin(k) {
      k.burst(k.E.x, k.ey, { shapes: ['coin', 'star'], count: 40, speed: [100, 280], gravity: 200 });
      k.fx({ type: 'callout', x: k.E.x, y: k.ey - 60, text: 'いただきっ♡', color: '#ffd36b', size: 30, life: 1.4, wobble: 0.12 });
    }
  },
  // 根こそぎ：横なぎの一閃で、まとめてかっさらう
  sweep: {
    hit(k) {
      k.fx({ type: 'slash', x: k.H.x, y: k.H.y - 20, dx: k.alt, dy: 0.3 });
      k.burst(k.H.x, k.H.y - 20, { shapes: ['coin'], count: 10, angle: k.alt > 0 ? 0 : Math.PI, spread: 1.0, speed: [150, 300], gravity: 300 });
      k.flow(k.heroPt(0, -20), k.enemyPt(0, 10), { shapes: ['coin'], count: 5, arc: 30 });
    },
    fin(k) {
      for (let j = 0; j < 3; j++) k.fx({ type: 'slash', x: k.H.x, y: k.H.y - 20, dx: Math.cos(j), dy: Math.sin(j), delay: j * 0.08 });
      k.flow(k.heroPt(0, -20), k.enemyPt(0, 10), { shapes: ['coin', 'star'], count: 24, spanSec: 0.6 });
    }
  },
  // 徴収：金貨を引き取るたびに、足元に判子
  collect: {
    hit(k) {
      k.flow(k.heroPt(0, -10), k.enemyPt(0, 10), { shapes: ['coin'], count: 4, arc: 20 });
      k.impact(k.H.x, k.H.y + 22, 30);
      k.ring(k.H.x, k.H.y + 22, 36, { squash: 0.4, width: 6, alpha: 0.9, life: 0.4 });
    },
    fin(k) {
      k.glyph(k.H.x, k.H.y + 22, 'coin', { r: 120, life: 1.6, spin: 0.5 });
      k.burst(k.H.x, k.H.y - 160, { shapes: ['coin'], count: 30, angle: Math.PI / 2, spread: 1.2, speed: [40, 120], gravity: 380, life: 1.2 });
    }
  },
  // 王女・お嬢様の命令：上から王冠と金貨が降る
  royal: {
    open(k) { k.wash('#ffd36b', 0.16, { life: k.n * 0.5 + 1.4 }); },
    hit(k) {
      k.burst(k.H.x + rand(-40, 40), k.H.y - 150, { shapes: ['coin', 'crown'], count: 8, angle: Math.PI / 2, spread: 0.8, speed: [30, 90], gravity: 360, life: 1.0 });
      k.se('royalBell', 0.4);
    },
    fin(k) {
      k.glyph(k.H.x, k.H.y + 22, 'crown', { r: 140, life: 1.6, color: '#ffd36b' });
      k.flash('#ffd36b', 0.4);
      k.burst(k.H.x, k.hy - 40, { shapes: ['crown', 'star'], count: 30, speed: [100, 260] });
    }
  },
  // 魔眼：その子から主人公へ、視線の線が刺さる
  gaze: {
    open(k) { k.wash('#4a0060', 0.22, { life: k.n * 0.6 + 1.4 }); },
    hit(k) {
      k.fx({ type: 'telegraph', from: k.enemyPt(0, 10), to: k.headPt(0, 0), color: k.main, width: 6 + 2 * k.i, alpha: 0.8, life: 0.5 });
      k.burst(k.H.x, k.hy, { shapes: ['eye'], count: 3, speed: [20, 60], size: [8, 12], gravity: 0 });
      k.fx({ type: 'tint' });
    },
    fin(k) {
      k.glyph(k.H.x, k.hy, 'eye', { r: 160, life: 1.6, spin: 0.3 });
      k.flash(k.main, 0.45);
      k.lines(k.main, 80, 0.6);
    }
  },
  // 見返り・のぞかせ：瞳とハートが、左右に揺れながら
  peek: {
    hit(k) {
      k.flow(k.enemyPt(k.alt * 40, 30), k.headPt(0, 0), { shapes: ['eye', 'heart'], count: 4, arc: 60 * k.alt });
      k.fx({ type: 'callout', x: k.E.x + k.alt * 40, y: k.ey - 30, text: 'ふりっ♡', color: k.main, size: 16, life: 0.6, rise: 6 });
    },
    fin(k) { k.glyph(k.H.x, k.hy, 'eye', { r: 120, life: 1.4 }); k.fx({ type: 'hearts', x: k.H.x, y: k.hy, count: 24, size: 1.3 }); }
  },
  // 後ろ姿：金の光の中で、ゆっくり揺れる
  sway: {
    open(k) { k.wash('#ffd36b', 0.2, { life: k.n * 0.6 + 1.6, inSec: 0.6 }); },
    hit(k) {
      k.swirl(k.E.x, k.E.y, { count: 8, r0: 50, r1: 50, turns: 0.5 * k.alt, life: 0.8, squash: 0.4 });
      k.flow(k.enemyPt(0, 30), k.headPt(0, 0), { shapes: ['star', 'heart'], count: 4, arc: 80 * k.alt });
    },
    fin(k) { k.flash('#ffd36b', 0.4); k.burst(k.E.x, k.E.y, { shapes: ['star', 'chain'], count: 40, speed: [80, 220] }); }
  },
  // 歌：音符が波になって流れ込み、スポットライトの色が変わる
  song: {
    hit(k) {
      k.flow(k.enemyPt(0, 0), k.headPt(0, 0), { shapes: ['note', 'heart'], count: 6, arc: 40 * k.alt, wobble: 20 });
      k.wash(k.i % 2 ? k.main : k.sub, 0.16, { life: 0.4 });
      k.ring(k.E.x, k.ey + 10, 40, { width: 3, life: 0.4 });
    },
    fin(k) {
      k.lines('#ffd36b', 70, 0.5);
      k.burst(k.H.x, k.hy, { shapes: ['note', 'star', 'heart'], count: 60, speed: [120, 340] });
      k.fx({ type: 'callout', x: k.H.x, y: k.hy - 90, text: 'アンコール♡', color: '#ffd36b', size: 32, life: 1.6 });
    }
  },
  // ステージのビーム：ハートの光線が、まっすぐ届く
  beam: {
    open(k) { k.wash('#30006a', 0.25, { life: k.n * 0.5 + 1.6 }); },
    hit(k) {
      k.fx({ type: 'telegraph', from: k.enemyPt(0, 10), to: k.headPt(0, 0), color: k.cols[k.i % 2], width: 14, alpha: 0.85, life: 0.35 });
      k.fx({ type: 'heartProjectile', from: k.enemyPt(0, 10), to: k.headPt(0, 0), durSec: 0.25, arcPx: 0, size: 1 });
      k.fx({ type: 'sparkle', x: k.E.x, y: k.ey, color: k.sub });
    },
    fin(k) {
      k.fx({ type: 'telegraph', from: k.enemyPt(0, 10), to: k.headPt(0, 0), color: '#ffffff', width: 30, alpha: 0.9, life: 0.8 });
      k.flash('#ffffff', 0.5, { delay: 0.1 });
      k.burst(k.H.x, k.hy, { shapes: ['note', 'star'], count: 50, speed: [120, 320] });
    }
  },
  // パンクのライブ：拍に合わせて集中線、牙と音符が弾ける
  punk: {
    hit(k) {
      k.lines(k.cols[k.i % 2], 50, 0.55, { life: 0.25 });
      k.burst(k.H.x, k.hy, { shapes: ['note', 'fang'], count: 10, speed: [120, 260] });
      k.shake(0.9);
    },
    fin(k) { k.flash(k.main, 0.5); k.burst(k.H.x, k.hy, { shapes: ['note', 'fang', 'star'], count: 60, speed: [200, 480] }); k.shake(1.8); }
  },
  // 自撮り：パシャッと光り、星が散る
  selfie: {
    hit(k) {
      k.flash('#ffffff', 0.55, { life: 0.12 });
      k.fx({ type: 'callout', x: k.E.x + 30, y: k.ey - 50, text: 'パシャ', color: '#ffffff', size: 18, life: 0.5, rise: 4 });
      k.burst(k.H.x, k.hy, { shapes: ['star', 'heart'], count: 10, speed: [80, 200] });
    },
    fin(k) {
      for (let j = 0; j < 3; j++) k.flash('#ffffff', 0.6, { life: 0.1, delay: j * 0.15 });
      k.fx({ type: 'hearts', x: k.H.x, y: k.hy, count: 30, size: 1.4 });
    }
  },
  // カウントダウン：大きな数字が、鐘とともに減っていく
  count: {
    say: false,
    open(k) { k.wash('#1a1030', 0.3, { mode: 'full', life: k.n * 0.7 + 1.6, inSec: 0.4 }); },
    hit(k) {
      k.fx({ type: 'callout', x: k.H.x, y: k.hy - 80, text: k.text(), color: '#d8c8ff', size: 52 + 6 * k.i, life: 0.9, rise: 0, wobble: 0.02 });
      k.ring(k.H.x, k.H.y, 200 - 30 * k.i, { squash: 0.4, width: 3, color: '#d8c8ff', life: 0.6 });
      k.burst(k.H.x, k.hy - 80, { shapes: ['bell', 'cross'], count: 6, speed: [40, 100] });
    },
    fin(k) {
      k.flash('#ffffff', 0.6, { delay: 0.2 });
      k.burst(k.H.x, k.hy, { shapes: ['cross', 'feather'], count: 50, speed: [120, 360], delay: 0.2 });
    }
  },
  // 聖なる光：羽根が舞い降り、足元に金の輪
  holy: {
    open(k) { k.wash('#fff0c0', 0.18, { life: k.n * 0.5 + 1.4 }); },
    hit(k) {
      k.burst(k.H.x + rand(-50, 50), k.H.y - 160, { shapes: ['feather', 'star'], count: 8, angle: Math.PI / 2, spread: 1.0, speed: [20, 60], gravity: 60, life: 1.4 });
      k.ring(k.H.x, k.H.y + 22, 60 + 10 * k.i, { squash: 0.35, color: '#ffd36b', width: 4, life: 0.5 });
    },
    fin(k) {
      k.wash('#fff0c0', 0.4, { mode: 'full', life: 1.4 });
      k.burst(k.H.x, k.H.y - 40, { shapes: ['feather', 'cross'], count: 60, speed: [80, 260], gravity: 40, life: 1.6 });
    }
  },
  // 神罰：大きな十字が、上から落ちてくる
  judgment: {
    hit(k) {
      k.burst(k.H.x, k.H.y - 200, { shapes: ['cross'], count: 1, angle: Math.PI / 2, spread: 0, speed: [600, 600], size: [26, 26], gravity: 0, life: 0.3 });
      k.impact(k.H.x, k.H.y - 10, 70, { delay: 0.28 });
      k.flash('#ffffff', 0.4, { delay: 0.28 });
      k.fx({ type: 'shake', power: 1.6, delay: 0.28 });
      k.se('repentToll', 0.4, 0.28);
    },
    fin(k) {
      k.glyph(k.H.x, k.H.y + 22, 'cross', { r: 170, life: 1.8, color: '#ffd36b' });
      k.burst(k.H.x, k.H.y, { shapes: ['cross', 'star'], count: 50, speed: [160, 400], delay: 0.3 });
    }
  },
  // 黒ミサ：紫の炎が立ちのぼり、こうもりが舞う
  ritual: {
    open(k) { k.wash('#1a0020', 0.35, { mode: 'full', life: k.n * 0.6 + 1.8, inSec: 0.5 }); },
    hit(k) {
      k.burst(k.H.x + rand(-40, 40), k.H.y + 20, { shapes: ['flame'], count: 8, angle: -Math.PI / 2, spread: 0.6, speed: [60, 140], gravity: -140, life: 1.0 });
      k.se('repentToll', 0.35);
    },
    fin(k) {
      k.swirl(k.H.x, k.H.y - 20, { shapes: ['bat', 'flame'], count: 30, r0: 200, r1: 30, turns: 1.4, life: 1.3 });
      k.flash('#8a2aff', 0.45);
    }
  },
  // 子守唄：夜の色。三日月と星が、ゆっくり昇る
  dream: {
    open(k) { k.wash('#0a1040', 0.35, { mode: 'full', life: k.n * 0.7 + 1.8, inSec: 0.6 }); },
    hit(k) {
      k.burst(k.H.x + rand(-40, 40), k.H.y, { shapes: ['moon', 'star'], count: 5, speed: [10, 30], gravity: -30, life: 1.6, size: [6, 11] });
      k.cloud(k.H.x, k.hy, { count: 4, colors: ['#a8b8ff', '#e6d6ff'], alpha: 0.4 });
    },
    fin(k) {
      k.glyph(k.H.x, k.hy - 20, 'moon', { r: 150, life: 2.0, spin: 0.3 });
      k.cloud(k.H.x, k.hy, { count: 16, r: [20, 60], colors: ['#a8b8ff', '#ffd6ec'], life: 1.8 });
    }
  },
  // 甘やかし：頭をぽんぽん。やわらかい光と、ふわふわ
  pamper: {
    hit(k) {
      k.impact(k.H.x, k.hy - 14, 22, { color: '#fff0d0' });
      k.cloud(k.H.x, k.hy - 10, { count: 4, r: [10, 26], colors: ['#fff0d0', '#ffb3c8'] });
      k.fx({ type: 'hearts', x: k.H.x, y: k.hy - 10, count: 4, size: 0.7 });
    },
    fin(k) { k.cloud(k.H.x, k.H.y - 10, { count: 18, r: [20, 50], colors: ['#fff0d0', '#ffb3c8'], life: 1.6 }); k.fx({ type: 'hearts', x: k.H.x, y: k.hy, count: 26, size: 1.2 }); }
  },
  // ごほうび：金の星がひとつずつ積もる
  reward: {
    hit(k) {
      k.burst(k.H.x - 60 + 24 * k.i, k.hy - 70, { shapes: ['star'], count: 1, speed: [0, 0], size: [12, 12], gravity: 0, life: 1.6 + 0.3 * (k.n - k.i) });
      k.fx({ type: 'sparkle', x: k.H.x, y: k.hy, color: '#ffd36b' });
    },
    fin(k) { k.burst(k.H.x, k.hy - 70, { shapes: ['star', 'heart'], count: 40, speed: [100, 260] }); k.flash('#ffd36b', 0.3); }
  },
  // 鞭：しなる一閃が、交差しながら
  whip: {
    hit(k) {
      k.fx({ type: 'slash', x: k.H.x, y: k.H.y - 20, dx: k.alt, dy: k.alt * 0.6 });
      k.impact(k.H.x + 10 * k.alt, k.H.y - 20, 28, { color: '#ff2050' });
      k.flash('#ff2050', 0.15, { life: 0.1 });
      k.shake(0.6);
    },
    fin(k) {
      for (let j = 0; j < 4; j++) k.fx({ type: 'slash', x: k.H.x, y: k.H.y - 20, dx: j % 2 ? 1 : -1, dy: (j - 1.5) * 0.4, delay: j * 0.06 });
      k.flash('#ff2050', 0.45, { delay: 0.25 });
    }
  },
  // お札：ぺたぺた貼りつき、まわりを回る
  seal: {
    hit(k) {
      k.burst(k.H.x + rand(-30, 30), k.H.y + rand(-50, 0), { shapes: ['talisman'], count: 1, speed: [0, 10], size: [12, 12], gravity: 0, life: 1.4 + 0.25 * (k.n - k.i) });
      k.impact(k.H.x, k.H.y - 20, 24, { color: '#ffe27a' });
    },
    fin(k) {
      k.swirl(k.H.x, k.H.y - 20, { shapes: ['talisman'], count: 12, r0: 80, r1: 80, turns: 1, life: 1.4, squash: 0.5, size: [10, 12] });
      k.flash('#ffe27a', 0.35);
    }
  },
  // 命令の判子：大きなハートが、ばんっと押される
  stamp: {
    hit(k) {
      k.burst(k.H.x + rand(-30, 30), k.hy + rand(-20, 20), { shapes: ['heart'], count: 1, speed: [0, 0], size: [18 + 3 * k.i, 18 + 3 * k.i], gravity: 0, life: 0.6 });
      k.ring(k.H.x, k.hy, 34, { width: 6, life: 0.25 });
      k.shake(0.7);
    },
    fin(k) { k.burst(k.H.x, k.hy, { shapes: ['heart'], count: 1, speed: [0, 0], size: [60, 60], gravity: 0, life: 1.0 }); k.flash(k.main, 0.4); }
  },
  // 吸血：牙と赤いしずく
  bite: {
    open(k) { k.wash('#300010', 0.3, { mode: 'full', life: k.n * 0.6 + 1.6, inSec: 0.5 }); },
    hit(k) {
      k.burst(k.H.x + 10, k.hy + 12, { shapes: ['fang'], count: 1, speed: [0, 0], size: [10, 10], gravity: 0, life: 0.5 });
      k.burst(k.H.x + 10, k.hy + 16, { shapes: ['drop'], count: 4, angle: Math.PI / 2, spread: 0.6, speed: [20, 60], gravity: 200, colors: ['#c0103a', '#ff3b6b'] });
      k.flow(k.headPt(10, 14), k.enemyPt(0, 10), { shapes: ['drop', 'heart'], colors: ['#c0103a', '#ff7ac0'], count: 4, arc: 20 });
    },
    fin(k) { k.swirl(k.H.x, k.H.y - 20, { shapes: ['bat'], count: 20, r0: 60, r1: 240, turns: 1, life: 1.2 }); k.flash('#c0103a', 0.4); }
  },
  // 舞：リボンが主人公のまわりを回る（向きを交互に変えて）
  dance: {
    hit(k) {
      k.swirl(k.H.x, k.H.y - 10, { shapes: ['ribbon', 'petal'], count: 10, r0: 110, r1: 90, turns: 0.7, clockwise: k.alt > 0, squash: 0.45, life: 0.8 });
      k.fx({ type: 'sparkle', x: k.E.x, y: k.ey, color: '#ffd36b' });
    },
    fin(k) {
      k.swirl(k.H.x, k.H.y - 10, { shapes: ['ribbon', 'bell', 'petal'], count: 30, r0: 180, r1: 180, turns: 1.2, squash: 0.45, rise: 40, life: 1.4 });
      k.burst(k.H.x, k.hy, { shapes: ['petal'], count: 40, speed: [100, 260] });
    }
  },
  // 花吹雪：花びらの渦が、だんだん大きく
  petals: {
    hit(k) { k.swirl(k.H.x, k.H.y - 10, { shapes: ['petal'], count: 12 + 3 * k.i, r0: 160, r1: 20, turns: 1.2, life: 0.9 }); },
    fin(k) {
      k.wash('#ffc0d8', 0.35, { mode: 'full', life: 1.4 });
      k.burst(k.H.x, k.H.y - 60, { shapes: ['petal'], count: 90, speed: [120, 420], gravity: 40, life: 1.6 });
    }
  },
  // 独占：鎖が締まり、画面がだんだん赤黒くなり、言葉が大きくなる
  obsess: {
    say: false,
    hit(k) {
      k.say(k.text(), { size: 18 + 4 * k.i, color: k.i % 2 ? '#ff3b6b' : '#a00038', life: 1.0, rise: 4 });
      k.wash('#300010', 0.1 + 0.05 * k.i, { life: 0.9 });
      k.swirl(k.H.x, k.H.y - 20, { shapes: ['chain'], count: 6 + k.i, r0: 140, r1: 50, turns: 0.6, life: 0.8, size: [6, 9] });
    },
    fin(k) {
      k.swirl(k.H.x, k.H.y - 20, { shapes: ['chain', 'heart'], count: 26, r0: 220, r1: 30, turns: 1.6, life: 1.3 });
      k.wash('#300010', 0.5, { mode: 'full', life: 1.6 });
      k.fx({ type: 'callout', x: k.H.x, y: k.hy - 100, text: 'ずっと', color: '#ff3b6b', size: 54, life: 1.8, wobble: 0.02 });
    }
  },
  // 包囲：四方からリボンが集まる
  surround: {
    hit(k) {
      const a = (k.i / k.n) * Math.PI * 2;
      k.flow({ x: k.H.x + Math.cos(a) * 180, y: k.H.y - 20 + Math.sin(a) * 100 }, k.heroPt(0, -20), { shapes: ['ribbon', 'heart'], count: 6, arc: 20 });
      k.se('maidBell', 0.35);
    },
    fin(k) {
      for (let j = 0; j < 4; j++) {
        const a = (j / 4) * Math.PI * 2 + 0.4;
        k.flow({ x: k.H.x + Math.cos(a) * 220, y: k.H.y - 20 + Math.sin(a) * 120 }, k.heroPt(0, -20), { shapes: ['ribbon'], count: 8, arc: 10, delay: j * 0.05 });
      }
      k.ring(k.H.x, k.H.y - 10, 70, { width: 8, glow: true, life: 0.9, delay: 0.4 });
    }
  },
  // 確保：鎖が締まって、鍵がかかる
  capture: {
    hit(k) {
      k.swirl(k.H.x, k.H.y - 10, { shapes: ['chain'], count: 8, r0: 120, r1: 60, turns: 0.5, squash: 0.5, life: 0.7 });
      k.flash('#4060ff', 0.12, { life: 0.1 });
      k.flash('#ff3b5c', 0.12, { life: 0.1, delay: 0.12 });
    },
    fin(k) {
      k.glyph(k.H.x, k.H.y + 20, 'chain', { r: 120, life: 1.6, spin: 0.2 });
      k.fx({ type: 'callout', x: k.H.x, y: k.hy - 90, text: '確保♡', color: '#4060ff', size: 40, life: 1.6, wobble: 0.04 });
    }
  },
  // 手を引いて連れていく：主人公からその子へ、ハートの道
  pull: {
    hit(k) {
      k.flow(k.heroPt(0, -10), k.enemyPt(0, 20), { shapes: ['heart', 'ribbon'], count: 8, arc: 10, spanSec: 0.4 });
      k.ring(k.E.x, k.E.y, 40, { squash: 0.4, width: 3 });
    },
    fin(k) { k.wash('#2a0820', 0.4, { mode: 'full', life: 1.4 }); k.glyph(k.E.x, k.E.y + 20, 'heart', { r: 110, life: 1.6 }); }
  },
  // ご奉仕：お茶の湯気・リボン・呼び鈴が順番に
  service: {
    hit(k) {
      const step = k.i % 3;
      if (step === 0) k.cloud(k.H.x + 30, k.hy, { count: 4, colors: ['#ffffff', '#ffd6ec'], r: [6, 18], lift: 30 });
      if (step === 1) k.burst(k.H.x, k.hy, { shapes: ['ribbon', 'heart'], count: 8, speed: [60, 140] });
      if (step === 2) k.burst(k.H.x, k.hy - 40, { shapes: ['bell'], count: 3, speed: [20, 60], size: [8, 11] });
    },
    fin(k) { k.swirl(k.H.x, k.H.y - 20, { shapes: ['ribbon', 'bell', 'heart'], count: 24, r0: 140, r1: 20, turns: 1.4, life: 1.1 }); }
  },
  // 薔薇園：薔薇がひらき、花びらが散る
  rose: {
    open(k) { k.wash('#300010', 0.22, { life: k.n * 0.5 + 1.6 }); },
    hit(k) {
      k.burst(k.H.x + rand(-40, 40), k.H.y + rand(-40, 10), { shapes: ['rose'], count: 1, speed: [0, 10], size: [10, 14], gravity: 0, life: 1.0 });
      k.burst(k.H.x, k.H.y - 20, { shapes: ['petal'], count: 8, speed: [40, 120], gravity: 60 });
    },
    fin(k) { k.glyph(k.H.x, k.H.y + 20, 'rose', { r: 130, life: 1.8 }); k.burst(k.H.x, k.H.y - 40, { shapes: ['rose', 'petal'], count: 50, speed: [100, 300], gravity: 60 }); }
  },
  // 肉球：ぽふぽふと、足あとが増えていく
  paw: {
    hit(k) {
      k.burst(k.H.x + rand(-40, 40), k.H.y + rand(-50, 10), { shapes: ['paw'], count: 1, speed: [0, 0], size: [10, 12], gravity: 0, life: 1.0 });
      k.fx({ type: 'poof', x: k.H.x + rand(-20, 20), y: k.hy });
    },
    fin(k) { k.swirl(k.H.x, k.H.y - 20, { shapes: ['paw', 'heart'], count: 24, r0: 150, r1: 20, turns: 1.2, life: 1.1 }); }
  },
  // 飛びかかり：その子が跳んで、肉球と牙
  pounce: {
    hit(k) {
      k.fx({ type: 'heartProjectile', from: k.enemyPt(0, -20), to: k.headPt(0, 10), durSec: 0.3, arcPx: 90, size: 1 });
      k.burst(k.H.x, k.hy, { shapes: ['paw', 'fang'], count: 6, speed: [60, 160], delay: 0.3 });
      k.fx({ type: 'shake', power: 0.8, delay: 0.3 });
    },
    fin(k) { k.burst(k.H.x, k.hy, { shapes: ['paw', 'heart'], count: 40, speed: [120, 320] }); k.flash(k.main, 0.3); }
  },
  // ずるっこの罠：あちこちで「ぽんっ」。最後はトランプが舞う
  trick: {
    hit(k) {
      k.fx({ type: 'poof', x: k.H.x + rand(-70, 70), y: k.H.y + rand(-50, 10) });
      k.burst(k.H.x + rand(-30, 30), k.H.y - 20, { shapes: ['card'], count: 3, speed: [60, 160], size: [8, 11] });
    },
    fin(k) {
      for (let j = 0; j < 3; j++) k.fx({ type: 'poof', x: k.H.x + (j - 1) * 50, y: k.H.y - 10, delay: j * 0.08 });
      k.swirl(k.H.x, k.H.y - 20, { shapes: ['card'], count: 20, r0: 40, r1: 200, turns: 1, life: 1.2, size: [9, 12] });
    }
  },
  // 舌の味見：しずくが垂れ、舌の色の霧
  lick: {
    hit(k) {
      k.flow(k.enemyPt(0, 10), k.headPt(0, 10), { shapes: ['drop'], count: 4, arc: 20 * k.alt });
      k.burst(k.H.x, k.hy + 10, { shapes: ['drop'], count: 4, angle: Math.PI / 2, spread: 0.8, speed: [20, 60], gravity: 220 });
    },
    fin(k) { k.cloud(k.H.x, k.hy, { count: 14, r: [16, 46], life: 1.6 }); k.glyph(k.H.x, k.H.y + 22, 'flame', { r: 120, life: 1.6 }); }
  },
  // とろける技：ハートがとろりと溶け落ちる
  melt: {
    hit(k) {
      k.burst(k.H.x + rand(-30, 30), k.hy, { shapes: ['drop', 'heart'], count: 6, angle: Math.PI / 2, spread: 1.2, speed: [10, 40], gravity: 120, life: 1.2 });
      k.ring(k.H.x, k.H.y - 10, 70, { squash: 0.6, width: 5, alpha: 0.5, life: 0.6 });
    },
    fin(k) { k.wash(k.main, 0.35, { mode: 'full', life: 1.4, inSec: 0.4 }); k.burst(k.H.x, k.hy, { shapes: ['drop', 'heart'], count: 40, speed: [40, 160], gravity: 160, life: 1.6 }); }
  },
  // 沈む：画面が暗く沈み、粒が下へ落ちていく
  sink: {
    hit(k) {
      k.wash('#1a0010', 0.15 + 0.07 * k.i, { mode: 'full', life: 1.0, inSec: 0.3 });
      k.burst(k.H.x, k.H.y - 30, { shapes: ['heart', 'drop'], count: 10, angle: Math.PI / 2, spread: 1.6, speed: [40, 120], gravity: 220 });
      k.ring(k.H.x, k.H.y + 22, 120 - 20 * k.i, { squash: 0.3, width: 5, life: 0.7 });
    },
    fin(k) { k.wash('#1a0010', 0.6, { mode: 'full', life: 1.6 }); k.swirl(k.H.x, k.H.y + 10, { count: 30, r0: 200, r1: 5, turns: 2, squash: 0.3, life: 1.3 }); }
  },
  // 吸精：主人公からその子へ、太いハートの流れ
  vacuum: {
    hit(k) {
      k.flow(k.heroPt(0, -10), k.enemyPt(0, 10), { shapes: ['heart', 'drop', 'dot'], count: 12, arc: 15, spanSec: 0.4 });
      k.swirl(k.E.x, k.ey + 10, { count: 8, r0: 60, r1: 4, turns: 1, life: 0.5 });
    },
    fin(k) {
      k.flow(k.heroPt(0, -10), k.enemyPt(0, 10), { shapes: ['heart', 'drop'], count: 40, arc: 20, spanSec: 0.8 });
      k.burst(k.E.x, k.ey, { count: 40, speed: [80, 260], delay: 0.6 });
    }
  },
  // 抱きつき：前と後ろから、交互に包まれる
  hug: {
    hit(k) {
      k.ring(k.H.x + 20 * k.alt, k.H.y - 10, 60, { squash: 0.6, width: 8, alpha: 0.6, life: 0.4 });
      k.burst(k.H.x - 20 * k.alt, k.H.y - 10, { count: 8, angle: k.alt > 0 ? Math.PI : 0, spread: 1.4 });
    },
    fin(k) { k.ring(k.H.x, k.H.y - 10, 90, { squash: 0.6, width: 14, fill: true, glow: true, alpha: 0.5, life: 1.0 }); k.fx({ type: 'hearts', x: k.H.x, y: k.hy, count: 26, size: 1.3 }); }
  },
  // 治療：緑の十字（回復）のあと、ピンクに変わって吸われる
  heal: {
    hit(k) {
      const healing = k.i % 2 === 1;
      k.burst(k.H.x, k.hy, { shapes: ['cross'], count: 6, colors: healing ? ['#7affc0', '#ffffff'] : ['#ff7ac0', '#ffd6ec'], speed: [30, 90], gravity: healing ? -60 : 60 });
      if (healing) k.fx({ type: 'callout', x: k.H.x + 40, y: k.hy - 40, text: '♡回復♡', color: '#7affc0', size: 15, life: 0.7, rise: 10 });
      else k.flow(k.heroPt(0, -10), k.enemyPt(0, 10), { shapes: ['drop', 'heart'], count: 5 });
    },
    fin(k) { k.glyph(k.H.x, k.H.y + 20, 'cross', { r: 130, color: '#7affc0', sub: '#ff7ac0', life: 1.6 }); }
  },
  // エナメルのつや：光の筋が走る
  shine: {
    hit(k) {
      k.burst(k.H.x, k.H.y - 10, { shapes: ['streak'], count: 10, speed: [200, 380], size: [6, 9], gravity: 0, life: 0.4 });
      k.impact(k.H.x, k.H.y - 10, 50);
      k.shake(1.0);
    },
    fin(k) { k.ring(k.H.x, k.H.y - 10, 200, { width: 6, glow: true, color: '#d0d8ff', life: 0.8 }); k.burst(k.H.x, k.H.y - 10, { shapes: ['streak', 'star'], count: 40, speed: [260, 520], gravity: 0 }); }
  },
  // 練習中：はじめは空振り（ぽふっ）、だんだん上手に
  practice: {
    hit(k) {
      if (k.t < 0.4) {
        k.fx({ type: 'poof', x: k.H.x + 50 * k.alt, y: k.hy });
        k.fx({ type: 'callout', x: k.H.x + 50 * k.alt, y: k.hy - 30, text: 'すかっ', color: '#c8a2ff', size: 14, life: 0.6, rise: 6 });
      } else {
        k.flow(k.enemyPt(0, 10), k.headPt(0, 10), { shapes: ['heart', 'lips'], count: 4 + Math.round(6 * k.t) });
        k.fx({ type: 'kiss', delay: 0.3 });
      }
    },
    fin(k) { k.burst(k.H.x, k.hy, { shapes: ['star', 'heart'], count: 40, speed: [100, 280] }); k.fx({ type: 'callout', x: k.H.x, y: k.hy - 90, text: '合格♡', color: '#ffd36b', size: 34, life: 1.6 }); }
  },
  // 煮詰め（濃くする専門の子）：ぐつぐつの湯気
  brew: {
    hit(k) { k.cloud(k.H.x, k.H.y - 10, { to: { x: k.H.x, y: k.H.y - 40 }, colors: ['#ffb347', k.th.main], count: 8, r: [10, 34] }); },
    fin(k) { k.cloud(k.H.x, k.H.y - 10, { colors: ['#ffb347', k.th.main], count: 20, r: [20, 60], life: 1.6 }); }
  }
};

/** 最初の一撃の前：その子の紋様が、主人公の足元に浮かぶ */
function openFx(k) {
  const life = k.st.spread + 1.4;
  k.glyph(k.H.x, k.H.y + 22, k.st.glyph ?? 'heart', { r: 90, life, spin: 1.2, alpha: 0.7 });
}

/** 一撃ごとの演出（言葉・その型の演出・音）。最後の一撃では、型の締めも */
export function playFinisherHit(c, pl, index, count, { quiet = false, open = true, fin = true } = {}) {
  const k = kit(c, pl, index, count);
  const m = FINISHER_MOTIFS[k.st.motif] ?? FINISHER_MOTIFS.kiss;
  if (index === 0 && open) {
    openFx(k);
    m.open?.(k);
  }
  // quiet：言葉はほかで出している（連携行動の連撃）
  if (m.say !== false && !quiet) k.say(k.text(), { size: 22 + (k.last ? 6 : 0) });
  m.hit(k);
  if (k.st.se) k.se(k.st.se, 0.45 + 0.25 * k.t);
  if (k.last && fin) m.fin?.(k);
  return k;
}
