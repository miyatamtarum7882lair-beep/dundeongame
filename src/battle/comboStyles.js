// File: src/battle/comboStyles.js
// 組み合わせ技の、動きの型（2026-12-02）。前は、どの組も「チャームポイントの一枚絵が左右から現れて押し当てる」同じ演出だった
//   いまは、マップの上の女の子と主人公のまわりで見せる。組ごとに型が決まる（固有の演出 comboShows.js の style・無ければ技の名前から）
//   start：連撃の前（構え）／hit(i, n, u)：一撃ごと（u：その拍の子）／finish：決め
//   画面は揺らさない・点滅させない。一枚絵は出さない
import { reachOk } from '../dungeon/levels.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];

const unitsOf = (combo) => [combo.a, combo.b, combo.c].filter(Boolean);
const alive = (c, u) => u && c.exp.units.includes(u);
const heroAt = (c) => c.body(c.exp.hero);
const colorsOf = (c, combo) => unitsOf(combo).map((u) => c.theme(u).main);
const shapesOf = (combo) => combo.def?.shapes?.length ? combo.def.shapes : ['heart'];
const word = (c, text, color, { dx = 0, dy = -120, size = 26, delay = 0.1, life = 1.2 } = {}) => {
  const hb = heroAt(c);
  c.fx({ type: 'callout', delay, x: hb.x + dx, y: c.head(c.exp.hero).y + dy, text, color, size, life, wobble: 0.06 });
};
/** その子が、主人公のほうを向いて身を乗り出す */
const lean = (c, u) => {
  if (!alive(c, u)) return;
  const h = c.exp.hero;
  u.setDir?.(h.tx - u.tx, h.ty - u.ty);
  c.emit('anim', { unit: u, tag: 'attack' });
};
/** その子を、主人公のとなりの空いたマスへ（ゆっくり歩いて） */
const stepBeside = (c, u, prefer) => {
  if (!alive(c, u)) return;
  const ex = c.exp;
  const h = ex.hero;
  if (Math.max(Math.abs(u.tx - h.tx), Math.abs(u.ty - h.ty)) <= 1 && !prefer && reachOk(ex.map, u.tx, u.ty, h.tx, h.ty)) return;   // 2026-12-12：高台の上と下なら、寄り直す
  const cand = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]
    .map(([dx, dy]) => ({ x: h.tx + dx, y: h.ty + dy }))
    .filter((p) => ex.walk(p.x, p.y) && (!ex.unitAt(p.x, p.y) || ex.unitAt(p.x, p.y) === u) && reachOk(ex.map, h.tx, h.ty, p.x, p.y));
  if (!cand.length) return;
  const goal = prefer ?? { x: u.tx, y: u.ty };
  cand.sort((p, q) => Math.max(Math.abs(p.x - goal.x), Math.abs(p.y - goal.y)) - Math.max(Math.abs(q.x - goal.x), Math.abs(q.y - goal.y)));
  const p = cand[0];
  if (p.x === u.tx && p.y === u.ty) return;
  const fx = u.tx;
  const fy = u.ty;
  u.moveTo(p.x, p.y);
  u.fromX = p.x;
  u.fromY = p.y;
  u.glide = { fx, fy, at: (globalThis.performance?.now?.() ?? Date.now()) / 1000, dur: 0.45 };
  u.setDir?.(h.tx - u.tx, h.ty - u.ty);
};

export const COMBO_STYLES = {
  /** 挟み撃ち：二人が主人公の両どなりに回りこみ、交互に、ぎゅっと挟む（縮む輪） */
  pincer: {
    word: 'はさんじゃお♡',
    start(c, combo) {
      const h = c.exp.hero;
      const [a, b] = [combo.a, combo.b];
      if (alive(c, a)) {
        const sx = Math.sign(a.tx - h.tx) || -1;
        stepBeside(c, a, { x: h.tx + sx, y: h.ty });
        if (alive(c, b)) stepBeside(c, b, { x: h.tx - sx, y: h.ty });
      }
      c.exp.refresh?.();
    },
    hit(c, combo, i, n, u) {
      lean(c, u);
      const hb = heroAt(c);
      const ub = c.body(u);
      const col = c.theme(u).main;
      c.fx({ type: 'flow', from: { x: ub.x, y: ub.y - 26 }, to: { x: hb.x, y: hb.y - 26 }, shapes: shapesOf(combo), colors: [col, '#ffffff'], count: 10, size: [5, 9], life: 0.3, arc: 6, glow: true });
      c.fx({ type: 'ring', delay: 0.12, x: hb.x, y: hb.y - 20, r: 90, r1: 20, shrink: true, squash: 0.8, color: col, width: 4, alpha: 0.85, life: 0.4 });
      c.fx({ type: 'burst', delay: 0.3, x: hb.x, y: hb.y - 30, shapes: ['heart'], colors: [col, '#ffd6ec'], count: 6 + i, speed: [20, 70], size: [4, 8], life: 0.6, gravity: -60 });
    },
    finish(c, combo) {
      const hb = heroAt(c);
      for (const [k, u] of unitsOf(combo).entries()) {
        if (!alive(c, u)) continue;
        const ub = c.body(u);
        c.fx({ type: 'flow', delay: 0.05 * k, from: { x: ub.x, y: ub.y - 26 }, to: { x: hb.x, y: hb.y - 30 }, shapes: ['heart'], colors: [c.theme(u).main, '#ffffff'], count: 16, size: [6, 10], life: 0.35, arc: 0, glow: true });
      }
      c.fx({ type: 'burst', delay: 0.4, x: hb.x, y: hb.y - 40, shapes: ['heart', 'star'], colors: [...colorsOf(c, combo), '#ffffff'], count: 34, speed: [80, 220], size: [5, 11], life: 1.0, gravity: -40, glow: true });
    }
  },

  /** 受け渡し：ハートの「バトン」が、子から主人公を通って、次の子へ渡っていく */
  relay: {
    word: 'はい、パス♡',
    start(c, combo) {
      const us = unitsOf(combo).filter((u) => alive(c, u));
      for (let k = 0; k < us.length; k++) {
        const p = c.body(us[k]);
        const q = c.body(us[(k + 1) % us.length]);
        c.fx({ type: 'beam', delay: 0.1 * k, from: { x: p.x, y: p.y - 30 }, to: { x: q.x, y: q.y - 30 }, color: c.theme(us[k]).main, width: 3, life: 1.0 });
      }
    },
    hit(c, combo, i, n, u) {
      lean(c, u);
      const us = unitsOf(combo).filter((x) => alive(c, x));
      const next = us[(us.indexOf(u) + 1) % Math.max(1, us.length)] ?? u;
      const hb = heroAt(c);
      const ub = c.body(u);
      const nb = c.body(next);
      const col = c.theme(u).main;
      c.fx({ type: 'flow', from: { x: ub.x, y: ub.y - 30 }, to: { x: hb.x, y: hb.y - 30 }, shapes: ['heart'], colors: [col, '#ffffff'], count: 6, size: [8, 12], life: 0.28, arc: 40, glow: true });
      c.fx({ type: 'ring', delay: 0.28, x: hb.x, y: hb.y - 30, r: 46, color: col, width: 4, alpha: 0.8, life: 0.35 });
      c.fx({ type: 'flow', delay: 0.32, from: { x: hb.x, y: hb.y - 30 }, to: { x: nb.x, y: nb.y - 30 }, shapes: shapesOf(combo), colors: [c.theme(next).main, '#9fe3ff'], count: 8, size: [5, 9], life: 0.3, arc: 40, glow: true });
      c.fx({ type: 'callout', delay: 0.3, x: hb.x + (Math.random() - 0.5) * 60, y: c.head(c.exp.hero).y - 34, text: pick(['ほいっ', 'ぱすっ', 'つぎ♡']), color: col, size: 14, life: 0.6, rise: 10 });
    },
    finish(c, combo) {
      const hb = heroAt(c);
      c.fx({ type: 'swirl', x: hb.x, y: hb.y - 30, shapes: ['heart', 'heartLine'], colors: [...colorsOf(c, combo), '#ffffff'], count: 30, r0: 200, r1: 10, turns: 1.4, life: 1.0, size: [6, 11], glow: true });
    }
  },

  /** 降り注ぐ：一撃ごとに、上から形が降ってきて、足もとに波紋 */
  rain: {
    word: 'ふりそそげ♡',
    start(c, combo) {
      const hb = heroAt(c);
      c.fx({ type: 'burst', x: hb.x, y: hb.y - 230, shapes: ['dot', 'heart'], colors: [...colorsOf(c, combo), '#ffffff'], count: 24, speed: [10, 50], size: [3, 7], life: 1.4, gravity: -10, glow: true });
    },
    hit(c, combo, i, n, u) {
      lean(c, u);
      const hb = heroAt(c);
      const col = c.theme(u).main;
      for (let k = 0; k < 3; k++) {
        const dx = (Math.random() - 0.5) * 120;
        c.fx({ type: 'flow', delay: 0.06 * k, from: { x: hb.x + dx, y: hb.y - 240 }, to: { x: hb.x + dx * 0.3, y: hb.y - 20 }, shapes: shapesOf(combo), colors: [col, '#ffffff'], count: 3, size: [6, 10], life: 0.35, arc: 0, glow: true });
      }
      c.fx({ type: 'ring', delay: 0.38, x: hb.x, y: hb.y + 18, r: 40 + 12 * i, squash: 0.4, color: col, width: 3, alpha: 0.8, life: 0.6 });
    },
    finish(c, combo) {
      const hb = heroAt(c);
      for (let k = 0; k < 10; k++) {
        const dx = (k - 4.5) * 26;
        c.fx({ type: 'flow', delay: 0.04 * k, from: { x: hb.x + dx, y: hb.y - 260 }, to: { x: hb.x + dx * 0.4, y: hb.y - 10 }, shapes: shapesOf(combo), colors: [...colorsOf(c, combo), '#ffffff'], count: 3, size: [7, 12], life: 0.4, arc: 0, glow: true });
      }
      for (let k = 0; k < 3; k++) c.fx({ type: 'ring', delay: 0.45 + 0.12 * k, x: hb.x, y: hb.y + 18, r: 90 + 40 * k, squash: 0.4, color: colorsOf(c, combo)[k % 2] ?? '#ff9fd0', width: 4, alpha: 0.8, life: 0.7 });
    }
  },

  /** 渦：一撃ごとに、渦がだんだん小さく速く、主人公を締めていく */
  spiral: {
    word: 'まわって、まわって♡',
    start(c, combo) {
      const hb = heroAt(c);
      c.fx({ type: 'glyph', x: hb.x, y: hb.y + 20, style: 'heart', color: colorsOf(c, combo)[0], sub: colorsOf(c, combo)[1] ?? '#ffd6ec', r: 110, life: 1.8, spin: 3 });
    },
    hit(c, combo, i, n, u) {
      lean(c, u);
      const hb = heroAt(c);
      const k = i / Math.max(1, n - 1);
      c.fx({ type: 'swirl', x: hb.x, y: hb.y - 30, shapes: shapesOf(combo), colors: [c.theme(u).main, '#ffffff'], count: 12 + 2 * i, r0: 190 - 90 * k, r1: 16, turns: 0.8 + 0.8 * k, life: 0.55, size: [4, 9], glow: true });
    },
    finish(c, combo) {
      const hb = heroAt(c);
      c.fx({ type: 'swirl', x: hb.x, y: hb.y - 30, shapes: ['heart', 'star'], colors: [...colorsOf(c, combo), '#ffffff'], count: 40, r0: 90, r1: 4, turns: 2.4, life: 0.8, size: [5, 10], glow: true });
      c.fx({ type: 'burst', delay: 0.7, x: hb.x, y: hb.y - 30, shapes: ['heart'], colors: [...colorsOf(c, combo), '#ffffff'], count: 30, speed: [100, 260], size: [5, 10], life: 0.9, gravity: -30, glow: true });
    }
  },

  /** 糸：二人から主人公へ光の糸。一撃ごとに、その子の糸がくいっと引かれる */
  tether: {
    word: 'つかまえた♡',
    start(c, combo) {
      const hb = heroAt(c);
      for (const u of unitsOf(combo)) {
        if (!alive(c, u)) continue;
        const ub = c.body(u);
        c.fx({ type: 'beam', from: { x: ub.x, y: ub.y - 30 }, to: { x: hb.x, y: hb.y - 30 }, color: c.theme(u).main, width: 3, life: 1.4 });
      }
    },
    hit(c, combo, i, n, u) {
      lean(c, u);
      const hb = heroAt(c);
      const ub = c.body(u);
      const col = c.theme(u).main;
      c.fx({ type: 'beam', from: { x: ub.x, y: ub.y - 30 }, to: { x: hb.x, y: hb.y - 30 }, color: col, width: 4 + (i === n - 1 ? 3 : 0), life: 0.5 });
      c.fx({ type: 'flow', delay: 0.05, from: { x: hb.x, y: hb.y - 30 }, to: { x: ub.x, y: ub.y - 30 }, shapes: ['dot', 'heart'], colors: ['#9fe3ff', col, '#ffffff'], count: 8, size: [3, 6], life: 0.35, arc: 0, glow: true });
      c.emit('anim', { unit: c.exp.hero, tag: 'hit' });
    },
    finish(c, combo) {
      const hb = heroAt(c);
      for (const u of unitsOf(combo)) {
        if (!alive(c, u)) continue;
        const ub = c.body(u);
        c.fx({ type: 'beam', from: { x: ub.x, y: ub.y - 30 }, to: { x: hb.x, y: hb.y - 30 }, color: c.theme(u).main, width: 8, life: 0.9 });
      }
      c.fx({ type: 'glyph', delay: 0.2, x: hb.x, y: hb.y + 20, style: 'heart', color: colorsOf(c, combo)[0], sub: '#ffffff', r: 80, life: 1.2, spin: 2 });
    }
  },

  /** 花開く：足もとから花びらの輪が、一撃ごとに大きく咲いていく */
  bloom: {
    word: '咲いちゃえ♡',
    start(c, combo) {
      const hb = heroAt(c);
      c.fx({ type: 'ring', x: hb.x, y: hb.y + 18, r: 30, squash: 0.4, color: colorsOf(c, combo)[0], width: 3, alpha: 0.9, life: 1.2 });
    },
    hit(c, combo, i, n, u) {
      lean(c, u);
      const hb = heroAt(c);
      const col = c.theme(u).main;
      const m = 8;
      const R = 40 + 18 * i;
      for (let k = 0; k < m; k++) {
        const a = (k / m) * Math.PI * 2 + i * 0.4;
        c.fx({ type: 'burst', delay: 0.02 * k, x: hb.x + Math.cos(a) * R, y: hb.y + 16 + Math.sin(a) * R * 0.4, shapes: ['petal', 'heart'], colors: [col, '#ffffff'], count: 2, speed: [10, 40], size: [5, 9], life: 0.8, gravity: -50 });
      }
      c.fx({ type: 'ring', x: hb.x, y: hb.y + 16, r: R, squash: 0.4, color: col, width: 3, alpha: 0.75, life: 0.6 });
    },
    finish(c, combo) {
      const hb = heroAt(c);
      c.fx({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['petal', 'heart'], colors: [...colorsOf(c, combo), '#ffffff'], count: 46, speed: [60, 200], size: [5, 11], life: 1.4, gravity: 40, glow: true });
      c.fx({ type: 'glyph', x: hb.x, y: hb.y + 20, style: 'heart', color: colorsOf(c, combo)[0], sub: '#ffd6ec', r: 120, life: 1.4, spin: 1 });
    }
  },

  /** 鼓動：主人公の胸のハートが、一撃ごとに、どくん……と大きくなっていく */
  heartbeat: {
    word: 'どきどき、させてあげる♡',
    start(c) {
      const hb = heroAt(c);
      c.fx({ type: 'ring', x: hb.x, y: hb.y - 30, r: 40, color: '#ff4f9a', width: 3, alpha: 0.8, life: 0.8 });
    },
    hit(c, combo, i, n, u) {
      lean(c, u);
      const hb = heroAt(c);
      const col = c.theme(u).main;
      const k = 1 + i / Math.max(1, n - 1);
      c.fx({ type: 'hearts', x: hb.x, y: hb.y - 30, count: 3 + i, size: 0.6 + 0.3 * k, color: col });
      c.fx({ type: 'ring', x: hb.x, y: hb.y - 30, r: 30 * k + 20, color: col, width: 3 + k, alpha: 0.8, life: 0.45 });
      c.fx({ type: 'callout', x: hb.x + 46, y: c.head(c.exp.hero).y - 20, text: i % 2 ? 'どくん' : 'どきっ', color: '#ff4f9a', size: 12 + 3 * k, life: 0.6, rise: 6 });
      c.emit('se', { id: 'lowMpHeartbeat', gain: 0.4 + 0.2 * k });
    },
    finish(c, combo) {
      const hb = heroAt(c);
      c.fx({ type: 'hearts', x: hb.x, y: hb.y - 30, count: 24, size: 1.4, color: colorsOf(c, combo)[0] });
      c.fx({ type: 'bindHeartWave', x: hb.x, y: hb.y - 20 });
    }
  },

  /** 踊り：女の子の色の形が、主人公のまわりを左右逆に回り、一撃ごとに、輪が重なっていく */
  waltz: {
    word: 'いっしょに、踊ろ♡',
    start(c, combo) {
      const hb = heroAt(c);
      c.fx({ type: 'swirl', x: hb.x, y: hb.y - 30, shapes: ['ribbon', 'note'], colors: [...colorsOf(c, combo), '#ffffff'], count: 16, r0: 150, r1: 130, turns: 0.6, life: 1.2, size: [5, 9], glow: true });
    },
    hit(c, combo, i, n, u) {
      lean(c, u);
      const hb = heroAt(c);
      const col = c.theme(u).main;
      c.fx({ type: 'swirl', x: hb.x, y: hb.y - 30, shapes: i % 2 ? ['ribbon', 'heart'] : ['note', 'heart'], colors: [col, '#ffffff'], count: 10, r0: 120, r1: 100, turns: i % 2 ? -0.6 : 0.6, life: 0.7, size: [5, 9], glow: true });
      c.fx({ type: 'ring', delay: 0.2, x: hb.x, y: hb.y + 16, r: 70, squash: 0.4, color: col, width: 3, alpha: 0.7, life: 0.5 });
    },
    finish(c, combo) {
      const hb = heroAt(c);
      for (let k = 0; k < 3; k++) c.fx({ type: 'swirl', delay: 0.1 * k, x: hb.x, y: hb.y - 30, shapes: ['ribbon', 'heart', 'note'], colors: [...colorsOf(c, combo), '#ffffff'], count: 14, r0: 160 - 30 * k, r1: 10, turns: k % 2 ? -1.2 : 1.2, life: 0.9, size: [5, 10], glow: true });
    }
  }
};

export const STYLE_IDS = Object.keys(COMBO_STYLES);

/** その組の型：固有の演出が決めていれば、それ。無ければ、技の名前から（同じ技は、いつも同じ型） */
export function comboStyleOf(combo, show = null) {
  if (show?.style && COMBO_STYLES[show.style]) return show.style;
  const key = `${combo.def?.id ?? ''}${combo.def?.name ?? ''}`;
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return STYLE_IDS[h % STYLE_IDS.length];
}
