// File: src/ui/bodyMarks.js
// 2026-12-02：画面に残る、体の痕（数値は balance.bodyMark）。キスマーク（ui/kissmark.js）の、ほかの部位版。
//   チャームポイントで直接責められると（combatClimax.charmStrike → 'bodyMark'）、押し当てられた所に痕が残り、ゆっくり消える。
//   強い技ほど、数が多く・大きく・長く残る。画面の真ん中（主人公のまわり：avoid）には置かない
//   部位ごとの形（画像は使わず、その場で描く）：
//     bust  胸の押し痕：丸い桃色の押し痕が 2 つ。ふちが少し濃く、照りと、汗の粒
//     hip   お尻の痕：桃の形の、ぼんやり赤い痕と、真ん中の線
//     foot  足裏の痕：足の裏の形と、指の跡（ストッキングの細かい網目）
//     thigh 太ももの擦れ：2 本の、長い擦れた跡（挟まれた跡）
//     hand  手形：手のひらと 5 本の指
//     suck  吸い痕：赤紫の、まだらな吸い痕（吸い付きの型なら、どの部位でも）
//     all   ハートの押し痕
//   2026-12-12：画像の差し替え（public/assets/fx/bodymark_<部位>_01〜08.png。透過 PNG・正方形）。あれば、その部位は画像からえらぶ。無ければ、これまでどおり描く
//     依頼文：docs/fx/mark-prompts.md

const TAU = Math.PI * 2;
const KINDS = ['bust', 'hip', 'foot', 'thigh', 'hand', 'suck', 'all'];
let overrides = {};

function loadImage(url) {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

/** 部位ごとの痕の画像を読む（無い部位は、描いた痕のまま） */
export async function loadBodyMarkOverrides() {
  const out = {};
  await Promise.all(KINDS.map(async (k) => {
    const list = await Promise.all(Array.from({ length: 8 }, (_, i) => loadImage(`assets/fx/bodymark_${k}_${String(i + 1).padStart(2, '0')}.png`)));
    const ok = list.filter(Boolean);
    if (ok.length) out[k] = ok;
  }));
  overrides = out;
}
const rnd = (a, b) => a + Math.random() * (b - a);

/** ぼんやりした押し痕（中が淡く、ふちが少し濃い）。色は rgb の文字列 */
function blot(g, rx, ry, rgb, a = 1, rim = 0.35) {
  g.save();
  g.scale(1, ry / rx);
  const grd = g.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
  grd.addColorStop(0, `rgba(${rgb}, ${(0.32 * a).toFixed(3)})`);
  grd.addColorStop(0.72, `rgba(${rgb}, ${(0.5 * a).toFixed(3)})`);
  grd.addColorStop(0.9, `rgba(${rgb}, ${((0.5 + rim) * a).toFixed(3)})`);
  grd.addColorStop(1, `rgba(${rgb}, 0)`);
  g.fillStyle = grd;
  g.beginPath();
  g.arc(0, 0, rx, 0, TAU);
  g.fill();
  g.restore();
}

/** 照り（白い、細い三日月） */
function shine(g, x, y, r, a) {
  g.save();
  g.strokeStyle = `rgba(255, 245, 250, ${(0.55 * a).toFixed(3)})`;
  g.lineWidth = r * 0.12;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(x, y, r, -2.4, -1.5);
  g.stroke();
  g.restore();
}

/** 汗・湿りの粒 */
function drops(g, n, R, a, seed) {
  for (let i = 0; i < n; i++) {
    const ang = seed * 7.3 + i * 2.17;
    const rr = R * (0.55 + 0.45 * ((seed * 13 + i * 0.61) % 1));
    const x = Math.cos(ang) * rr;
    const y = Math.sin(ang) * rr * 0.8;
    const s = R * (0.03 + 0.03 * ((i * 0.37 + seed) % 1));
    const grd = g.createRadialGradient(x - s * 0.3, y - s * 0.3, 0, x, y, s);
    grd.addColorStop(0, `rgba(255, 255, 255, ${(0.75 * a).toFixed(3)})`);
    grd.addColorStop(0.6, `rgba(255, 210, 230, ${(0.35 * a).toFixed(3)})`);
    grd.addColorStop(1, 'rgba(255, 180, 210, 0)');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(x, y, s, 0, TAU);
    g.fill();
  }
}

const DRAW = {
  bust(g, R, a, m) {
    for (const sx of [-1, 1]) {
      g.save();
      g.translate(sx * R * 0.42, 0);
      g.rotate(sx * 0.12);
      blot(g, R * 0.48, R * 0.44, '255, 110, 160', a, 0.25);
      blot(g, R * 0.12, R * 0.1, '220, 70, 120', a * 0.6, 0.1);   // 先の、少し濃い所
      shine(g, -R * 0.08, -R * 0.08, R * 0.32, a);
      g.restore();
    }
    drops(g, 6, R * 0.95, a, m.seed);
  },
  hip(g, R, a, m) {
    g.save();
    g.scale(1.15, 1);
    for (const sx of [-1, 1]) {
      g.save();
      g.translate(sx * R * 0.3, 0);
      blot(g, R * 0.42, R * 0.5, '255, 90, 130', a, 0.3);
      g.restore();
    }
    g.restore();
    g.strokeStyle = `rgba(190, 40, 90, ${(0.45 * a).toFixed(3)})`;
    g.lineWidth = R * 0.03;
    g.beginPath();
    g.moveTo(0, -R * 0.4);
    g.quadraticCurveTo(R * 0.04, 0, 0, R * 0.45);
    g.stroke();
    shine(g, -R * 0.35, -R * 0.1, R * 0.3, a * 0.8);
    shine(g, R * 0.3, -R * 0.12, R * 0.28, a * 0.8);
  },
  foot(g, R, a, m) {
    g.save();
    g.rotate(m.flip ? 0.25 : -0.25);
    if (m.flip) g.scale(-1, 1);
    // 足の裏（かかと・土踏まず・指のつけ根）
    blot(g, R * 0.22, R * 0.2, '235, 95, 140', a, 0.3);   // かかと
    g.save(); g.translate(0, -R * 0.36); blot(g, R * 0.18, R * 0.26, '235, 95, 140', a * 0.6, 0.15); g.restore();   // 土踏まず（薄い）
    g.save(); g.translate(R * 0.03, -R * 0.68); blot(g, R * 0.27, R * 0.17, '235, 95, 140', a, 0.3); g.restore();   // つけ根
    // 指
    [[-0.2, -0.95, 0.075], [-0.06, -1.0, 0.065], [0.07, -0.99, 0.058], [0.18, -0.95, 0.05], [0.27, -0.88, 0.045]].forEach(([x, y, r]) => {
      g.save(); g.translate(R * x, R * y); blot(g, R * r, R * r * 1.15, '230, 85, 130', a, 0.3); g.restore();
    });
    // ストッキングの網目（ごく薄く）
    g.globalAlpha = 0.22 * a;
    g.strokeStyle = '#ffd6e6';
    g.lineWidth = 1;
    for (let i = -6; i <= 6; i++) {
      g.beginPath(); g.moveTo(i * R * 0.06 - R * 0.3, R * 0.25); g.lineTo(i * R * 0.06 + R * 0.3, -R * 0.85); g.stroke();
    }
    g.restore();
  },
  thigh(g, R, a, m) {
    for (const sx of [-1, 1]) {
      g.save();
      g.translate(sx * R * 0.32, 0);
      g.rotate(sx * 0.1);
      // 長い擦れ跡：縦長の、ふちのはっきりしない帯（何本かの細い筋）
      blot(g, R * 0.2, R * 0.75, '255, 100, 150', a * 0.85, 0.2);
      g.strokeStyle = `rgba(255, 230, 240, ${(0.35 * a).toFixed(3)})`;
      g.lineWidth = R * 0.015;
      for (let k = -2; k <= 2; k++) {
        g.beginPath(); g.moveTo(k * R * 0.05, -R * 0.6); g.quadraticCurveTo(k * R * 0.07, 0, k * R * 0.05, R * 0.6); g.stroke();
      }
      g.restore();
    }
    drops(g, 4, R * 0.7, a, m.seed);
  },
  hand(g, R, a, m) {
    g.save();
    g.rotate(m.flip ? 0.3 : -0.3);
    if (m.flip) g.scale(-1, 1);
    blot(g, R * 0.36, R * 0.4, '255, 105, 150', a, 0.3);   // 手のひら
    [[-0.32, -0.62, 0.28, -0.3], [-0.12, -0.78, 0.32, -0.08], [0.08, -0.8, 0.33, 0.06], [0.26, -0.7, 0.29, 0.2], [0.46, -0.1, 0.24, 0.9]].forEach(([x, y, l, rot]) => {
      g.save();
      g.translate(R * x, R * y);
      g.rotate(rot);
      blot(g, R * 0.075, R * l * 0.55, '250, 95, 145', a, 0.3);
      g.restore();
    });
    g.restore();
  },
  suck(g, R, a, m) {
    // 吸い痕：赤紫のまだら。中心が濃く、ふちに細かい点
    blot(g, R * 0.34, R * 0.28, '185, 40, 110', a, 0.15);
    blot(g, R * 0.2, R * 0.16, '150, 20, 90', a * 0.9, 0.05);
    for (let i = 0; i < 14; i++) {
      const ang = m.seed * 5 + i * 0.45;
      const rr = R * rnd(0.18, 0.36);
      g.fillStyle = `rgba(170, 30, 100, ${(0.35 * a).toFixed(3)})`;
      g.beginPath();
      g.arc(Math.cos(ang) * rr, Math.sin(ang) * rr * 0.82, R * rnd(0.01, 0.025), 0, TAU);
      g.fill();
    }
    shine(g, -R * 0.05, -R * 0.05, R * 0.18, a * 0.7);
  },
  all(g, R, a) {
    g.save();
    g.scale(R / 1.1, R / 1.1);
    const grd = g.createRadialGradient(0, 0, 0.1, 0, 0, 1.1);
    grd.addColorStop(0, `rgba(255, 110, 170, ${(0.3 * a).toFixed(3)})`);
    grd.addColorStop(0.85, `rgba(255, 79, 163, ${(0.55 * a).toFixed(3)})`);
    grd.addColorStop(1, 'rgba(255, 79, 163, 0)');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(0, 0.7);
    g.bezierCurveTo(-1.2, -0.05, -0.65, -1, 0, -0.45);
    g.bezierCurveTo(0.65, -1, 1.2, -0.05, 0, 0.7);
    g.fill();
    g.restore();
  }
};

export class BodyMarkLayer {
  constructor(B, getSettings = () => ({})) {
    this.cfg = B.bodyMark ?? {};
    this.getSettings = getSettings;
    this.marks = [];
    this.W = B.render.logicalWidth;
    this.H = B.render.logicalHeight;
  }

  off() {
    const s = this.getSettings();
    return s.flashback === 'reduced' || s.kissMarks === false;
  }

  clearNow() {
    this.marks = [];
  }

  /** 痕を置く場所（主人公 hero：画面の座標 のまわりと、ほかの痕のすぐそばは避ける）。見つからなければ null */
  pickSpot(size, hero = null) {
    const C = this.cfg;
    const W = this.W;
    const H = this.H;
    const av = C.avoid ?? { w: 0.2, h: 0.24 };
    const hx = hero?.x ?? W / 2;
    const hy = hero?.y ?? H * 0.58;
    for (let k = 0; k < 24; k++) {
      const x = rnd(size * 0.35, W - size * 0.35);
      const y = rnd(size * 0.4, H - size * 0.35);
      const nx = (x - hx) / (W * av.w);
      const ny = (y - hy) / (H * av.h);
      if (nx * nx + ny * ny < 1) continue;   // 主人公のまわりには、置かない
      if (y < H * 0.17 || (x < W * 0.2 && y < H * 0.75) || (x > W * 0.72 && y < H * 0.34)) continue;   // HUD（上・左・右上）の上には置かない
      if (this.marks.some((m) => Math.hypot(m.x - x, m.y - y) < size * 0.55) && k < 18) continue;
      return { x, y };
    }
    return null;
  }

  /** 痕を押す。kind：部位（bust・hip・foot・thigh・hand・suck・all）・power：技の強さの段（0〜4）・hero：主人公の画面の座標（避ける） */
  stamp({ kind = 'all', power = 1, hero = null } = {}) {
    if (this.off()) return;
    const C = this.cfg;
    const size = (C.sizePx ?? 220) * (0.8 + 0.14 * power) * rnd(0.88, 1.12);
    const p = this.pickSpot(size, hero);
    if (!p) return;
    if (this.marks.length >= (C.max ?? 14)) this.marks.shift();
    this.marks.push({
      kind: DRAW[kind] ? kind : 'all', x: p.x, y: p.y, size, age: 0,
      image: (() => { const l = overrides[DRAW[kind] ? kind : 'all']; return l?.length ? l[Math.floor(Math.random() * l.length)] : null; })(),
      life: (C.lifeSec ?? 9) + (C.lifePerPower ?? 3) * power,
      angle: rnd(-0.35, 0.35), seed: Math.random(), flip: Math.random() < 0.5,
      alpha: (C.alpha ?? 0.78) * (0.75 + 0.08 * power)
    });
  }

  update(dt) {
    for (const m of this.marks) m.age += dt;
    this.marks = this.marks.filter((m) => m.age < m.life);
  }

  draw(g) {
    if (this.off() || !this.marks.length) return;
    for (const m of this.marks) {
      const fadeStart = m.life * 0.35;
      const f = m.age < fadeStart ? 1 : Math.pow(Math.max(0, 1 - (m.age - fadeStart) / (m.life - fadeStart)), 1.5);
      const pop = m.age < 0.14 ? 1.12 - 0.12 * (m.age / 0.14) : 1;   // 押された瞬間、少し広がってから落ち着く
      const a = m.alpha * f;
      if (a <= 0.01) continue;
      g.save();
      g.translate(m.x, m.y);
      g.rotate(m.angle);
      g.scale(pop, pop);
      g.globalCompositeOperation = 'source-over';
      if (m.image) {   // 差し替えの画像：縦横の比はそのまま。向きは左右だけ反転
        const w = m.size;
        const h = w * (m.image.naturalHeight || m.image.height || 1) / (m.image.naturalWidth || m.image.width || 1);
        if (m.flip) g.scale(-1, 1);
        g.globalAlpha = Math.min(1, a);
        g.drawImage(m.image, -w / 2, -h / 2, w, h);
      } else DRAW[m.kind](g, m.size * 0.5, a, m);
      g.restore();
    }
  }
}
