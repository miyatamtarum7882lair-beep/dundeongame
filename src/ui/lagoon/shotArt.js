// File: src/ui/lagoon/shotArt.js
// 水の都の子が、遠くから投げる小物の絵（2026-12-30。data/lagoonShots.js の look.art。描く所は ui/view/shots.js）
//   ほかの子の弾は、ハートや唇の字 1 つ。この 15 人は、その子の小物（マカロン・靴・ひつじ・パフ……）が飛んでくる。何が飛んできたかで、だれが投げたか分かる
//   どれも、まん中が (0,0)・大きさ 1 の絵。呼ぶ側が、場所・大きさ・向きを決めてから呼ぶ。g・時刻・種（色ちがい）だけで決まる（ゲームの状態は見ない）

const TAU = Math.PI * 2;
const ell = (g, x, y, rx, ry = rx, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); };
const fill = (g, c) => { g.fillStyle = c; g.fill(); };
const line = (g, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
/** 上が明るい玉の色 */
const ball = (g, a, b, c = a, r = 1) => {
  const k = g.createRadialGradient(-0.3 * r, -0.4 * r, 0.05 * r, 0, 0, 1.15 * r);
  k.addColorStop(0, a);
  k.addColorStop(0.55, c);
  k.addColorStop(1, b);
  return k;
};

/** 花びら 1 枚（根もとが (0,0)、先が上） */
function petal(g, len, wide, color, edge) {
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(-wide, -len * 0.35, -wide * 0.8, -len, 0, -len * 0.92);
  g.bezierCurveTo(wide * 0.8, -len, wide, -len * 0.35, 0, 0);
  fill(g, color);
  if (edge) line(g, edge, 0.04);
}
/** 小さな花（5 枚） */
function flower(g, x, y, r, color, heart = '#ffe27a', rot = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  for (let i = 0; i < 5; i++) {
    g.save();
    g.rotate((i / 5) * TAU);
    petal(g, r, r * 0.62, color);
    g.restore();
  }
  ell(g, 0, 0, r * 0.28);
  fill(g, heart);
  g.restore();
}
/** ちょう結び（まん中が結び目） */
function bow(g, x, y, r, color, dark) {
  g.save();
  g.translate(x, y);
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(s * r * 0.5, -r * 0.9, s * r * 1.25, -r * 0.7, s * r * 1.1, 0);
    g.bezierCurveTo(s * r * 1.25, r * 0.6, s * r * 0.5, r * 0.6, 0, 0);
    fill(g, color);
    line(g, dark, 0.05);
    g.beginPath();   // 垂れ
    g.moveTo(0, 0);
    g.quadraticCurveTo(s * r * 0.35, r * 0.7, s * r * 0.75, r * 1.25);
    line(g, color, r * 0.28);
  }
  ell(g, 0, 0, r * 0.26, r * 0.3);
  fill(g, dark);
  g.restore();
}

const MACARON = [['#ffa9c4', '#e8779f'], ['#bfe3b4', '#8dbf83'], ['#ffe39a', '#e0b858'], ['#d3bdf5', '#a68bd8']];
const BUTTON = [['#fff4e6', '#d9b98a'], ['#9dbdff', '#5479c8'], ['#ffc2d6', '#d77c9c']];
const POSY = ['#ff9fc4', '#fff3f7', '#ffd36b', '#c9b2ff', '#ff7f9f'];

export const SHOT_ART = {
  /** できたてマカロン：上下のふたと、はさんだクリーム */
  macaron(g, t, seed) {
    const [c, d] = MACARON[Math.abs(seed | 0) % MACARON.length];
    for (const s of [1, -1]) {   // 下のふた → 上のふた
      g.beginPath();
      g.moveTo(-0.95, s * 0.16);
      g.bezierCurveTo(-0.98, s * 0.92, 0.98, s * 0.92, 0.95, s * 0.16);
      g.closePath();
      const k = g.createLinearGradient(0, -0.75, 0, 0.75);
      k.addColorStop(0, '#ffffff');
      k.addColorStop(0.28, c);
      k.addColorStop(1, d);
      g.fillStyle = k;
      g.fill();
      line(g, d, 0.05);
      g.beginPath();   // ふちの、ふくらみ
      for (let i = -4; i <= 4; i++) g.ellipse(i * 0.21, s * 0.2, 0.13, 0.1, 0, 0, TAU);
      fill(g, d);
    }
    g.beginPath();
    g.roundRect(-0.86, -0.15, 1.72, 0.3, 0.14);
    fill(g, '#fff6ea');
    ell(g, -0.35, -0.46, 0.22, 0.09, -0.35);
    fill(g, 'rgba(255,255,255,0.75)');
  },

  /** 靴とばし：リボンの付いた、かかとの靴（横から。つま先が右） */
  shoe(g) {
    g.beginPath();   // 足を入れる口（うす暗い）
    g.moveTo(-0.92, -0.62);
    g.quadraticCurveTo(-0.3, -0.42, 0.24, 0.06);
    g.lineTo(-0.3, 0.2);
    g.lineTo(-0.86, -0.1);
    g.closePath();
    fill(g, '#7f8fc4');
    g.beginPath();
    g.moveTo(-0.98, -0.66);
    g.bezierCurveTo(-1.02, -0.2, -1.0, 0.1, -0.94, 0.86);   // かかと
    g.lineTo(-0.72, 0.86);
    g.quadraticCurveTo(-0.66, 0.42, -0.44, 0.24);
    g.bezierCurveTo(-0.1, 0.3, 0.02, 0.8, 0.5, 0.86);   // 土ふまず → 底
    g.lineTo(1.04, 0.86);
    g.bezierCurveTo(1.3, 0.84, 1.24, 0.52, 0.98, 0.42);   // つま先
    g.bezierCurveTo(0.66, 0.3, 0.46, 0.22, 0.24, 0.0);
    g.bezierCurveTo(-0.1, 0.2, -0.56, 0.02, -0.98, -0.66);
    g.closePath();
    const k = g.createLinearGradient(0, -0.5, 0, 0.9);
    k.addColorStop(0, '#ffffff');
    k.addColorStop(0.55, '#dfe8ff');
    k.addColorStop(1, '#9fb2ea');
    g.fillStyle = k;
    g.fill();
    g.lineJoin = 'round';
    line(g, '#7a8cc8', 0.07);
    bow(g, 0.34, 0.02, 0.4, '#8fb4ff', '#5f82d6');
    ell(g, 0.86, 0.56, 0.2, 0.07, 0.35);
    fill(g, 'rgba(255,255,255,0.95)');
  },

  /** ねむりのひつじ：わたのような体と、閉じた目 */
  sheep(g, t) {
    const b = Math.sin(t * 5) * 0.03;
    for (const [x, w] of [[-0.42, 0.13], [-0.12, 0.13], [0.26, 0.13], [0.5, 0.13]]) {   // 足
      g.beginPath();
      g.roundRect(x - w / 2, 0.42, w, 0.42 + b, 0.06);
      fill(g, '#8a78b8');
    }
    const puffs = [[-0.62, 0.02, 0.36], [-0.34, -0.36, 0.4], [0.1, -0.46, 0.42], [0.5, -0.24, 0.38], [0.56, 0.18, 0.34], [0.16, 0.34, 0.38], [-0.32, 0.32, 0.38], [0, -0.04, 0.58]];
    for (const [x, y, r] of puffs) { ell(g, x, y + b, r + 0.05); fill(g, '#cfc0f2'); }
    for (const [x, y, r] of puffs) { ell(g, x - 0.02, y - 0.05 + b, r); fill(g, '#fffaff'); }
    ell(g, 0.62, 0 + b, 0.33, 0.36, 0.12);   // 顔
    fill(g, '#f5d9e6');
    line(g, '#c9a6c2', 0.04);
    ell(g, 0.36, -0.1 + b, 0.17, 0.09, 0.6);
    fill(g, '#e3bcd2');
    for (const x of [0.53, 0.78]) {   // 閉じた目
      g.beginPath();
      g.arc(x, -0.02 + b, 0.085, 0.15, Math.PI - 0.15);
      line(g, '#6b567f', 0.05);
    }
    ell(g, 0.46, -0.33 + b, 0.2, 0.15);
    fill(g, '#fffaff');
  },

  /** とばしパフ：ふわふわの丸と、つまむリボン */
  puff(g, t) {
    const n = 13;
    for (const [r, c] of [[0.3, '#ff9fc6'], [0.25, '#ffe6f1']]) {   // ふちの、わた毛
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + 0.03 * Math.sin(t * 6 + i);
        ell(g, Math.cos(a) * 0.74, Math.sin(a) * 0.66, r);
        fill(g, c);
      }
    }
    ell(g, 0, 0, 0.8, 0.72);
    g.fillStyle = ball(g, '#ffffff', '#ffc2dc', '#ffe9f3');
    g.fill();
    ell(g, 0, -0.04, 0.52, 0.44);
    fill(g, '#ffb3d2');
    line(g, '#f08fb8', 0.05);
    bow(g, 0, -0.1, 0.46, '#ff7fb4', '#d95592');
  },

  /** 紅のこうもり：口紅の色の、小さな羽ばたき */
  bat(g, t) {
    const f = Math.sin(t * 17);   // 羽ばたき
    for (const s of [-1, 1]) {
      g.save();
      g.scale(s, 1);
      g.rotate(-0.22 * f);
      g.beginPath();
      g.moveTo(0.12, -0.08);
      g.quadraticCurveTo(0.6, -0.82 - 0.16 * f, 1.32, -0.34 - 0.34 * f);
      g.quadraticCurveTo(1.06, -0.1, 1.08, 0.26 - 0.2 * f);
      g.quadraticCurveTo(0.84, 0.0, 0.66, 0.36);
      g.quadraticCurveTo(0.46, 0.1, 0.12, 0.34);
      g.closePath();
      const k = g.createLinearGradient(0, -0.8, 0.9, 0.4);
      k.addColorStop(0, '#ff8aa2');
      k.addColorStop(0.5, '#e0305a');
      k.addColorStop(1, '#8e1236');
      g.fillStyle = k;
      g.fill();
      line(g, '#7a0f2e', 0.05);
      g.restore();
    }
    for (const s of [-1, 1]) {   // 耳
      g.beginPath();
      g.moveTo(s * 0.06, -0.3);
      g.lineTo(s * 0.25, -0.68);
      g.lineTo(s * 0.32, -0.22);
      g.closePath();
      fill(g, '#c02149');
    }
    ell(g, 0, 0.02, 0.34, 0.42);
    g.fillStyle = ball(g, '#ff9fb2', '#a5183f', '#e0305a', 0.42);
    g.fill();
    for (const s of [-1, 1]) { ell(g, s * 0.12, -0.1, 0.06, 0.08); fill(g, '#fff4d8'); }
  },

  /** 飾りボタン：くるくる回る、4 つ穴のボタン */
  button(g, t, seed) {
    const [c, d] = BUTTON[Math.abs(seed | 0) % BUTTON.length];
    const w = Math.max(0.22, Math.abs(Math.cos(t * 5)));   // 横を向くと、細く見える
    ell(g, 0.08 * (1 - w), 0.06, 0.95 * w, 0.95);
    fill(g, d);
    ell(g, 0, 0, 0.92 * w, 0.92);
    g.fillStyle = ball(g, '#ffffff', d, c);
    g.fill();
    ell(g, 0, 0, 0.68 * w, 0.68);
    line(g, d, 0.07);
    for (const [x, y] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) { ell(g, x * w, y, 0.1 * w, 0.1); fill(g, d); }
    g.beginPath();   // 通した糸
    g.moveTo(-0.2 * w, -0.2);
    g.lineTo(0.2 * w, 0.2);
    line(g, '#ffffff', 0.06);
  },

  /** マニキュアの雫：つやのある、ひとしずく（とがったほうが、うしろ） */
  polish(g, t, seed) {
    const [a, b, c] = [['#ffb7a8', '#d9432f', '#ff7a6a'], ['#ffc0dc', '#d94f8d', '#ff86b8'], ['#ffd6a0', '#d98a2a', '#ffb45c']][Math.abs(seed | 0) % 3];
    const s = 1 + 0.05 * Math.sin(t * 11);
    g.beginPath();
    g.moveTo(-1.15 * s, 0);
    g.bezierCurveTo(-0.5, -0.2, -0.1, -0.68 / s, 0.36, -0.62 / s);
    g.bezierCurveTo(1.0, -0.5, 1.0, 0.5, 0.36, 0.62 / s);
    g.bezierCurveTo(-0.1, 0.68 / s, -0.5, 0.2, -1.15 * s, 0);
    g.closePath();
    const k = g.createLinearGradient(0, -0.7, 0, 0.7);
    k.addColorStop(0, a);
    k.addColorStop(0.45, c);
    k.addColorStop(1, b);
    g.fillStyle = k;
    g.fill();
    line(g, b, 0.05);
    ell(g, 0.34, -0.3, 0.3, 0.11, 0.25);
    fill(g, 'rgba(255,255,255,0.9)');
    ell(g, 0.66, 0.04, 0.07);
    fill(g, 'rgba(255,255,255,0.8)');
  },

  /** うきわ：赤と白の輪に、綱 */
  buoy(g) {
    const R = 0.74;
    g.lineCap = 'butt';
    for (let i = 0; i < 8; i++) {
      g.beginPath();
      g.arc(0, 0, R, (i / 8) * TAU - 0.02, ((i + 1) / 8) * TAU + 0.02);
      line(g, i % 2 ? '#ffffff' : '#f0506a', 0.46);
    }
    ell(g, 0, 0, R + 0.23);
    line(g, '#a83248', 0.05);
    ell(g, 0, 0, R - 0.23);
    line(g, '#a83248', 0.05);
    g.beginPath();
    g.arc(0, 0, R, Math.PI * 1.08, Math.PI * 1.62);
    line(g, 'rgba(255,255,255,0.75)', 0.1);
    for (let i = 0; i < 4; i++) {   // 綱：止め具のあいだで、外へたるむ
      const a = (i / 4) * TAU + 0.39;
      const b = a + TAU / 4;
      g.beginPath();
      g.moveTo(Math.cos(a) * (R + 0.22), Math.sin(a) * (R + 0.22));
      g.quadraticCurveTo(Math.cos((a + b) / 2) * (R + 0.62), Math.sin((a + b) / 2) * (R + 0.62), Math.cos(b) * (R + 0.22), Math.sin(b) * (R + 0.22));
      line(g, '#e8d2a0', 0.09);
    }
  },

  /** 投げ薔薇：重なった花びらと、葉 */
  rose(g, t, seed) {
    const deep = (seed | 0) % 2 ? '#c22a62' : '#b81f4e';
    for (const s of [-1, 1]) {
      g.save();
      g.translate(s * 0.55, 0.62);
      g.rotate(s * 2.1);
      petal(g, 0.62, 0.26, '#6fae7a', '#3f7d55');
      g.restore();
    }
    for (const [n, r, c] of [[6, 1.0, deep], [5, 0.78, '#dd4078'], [4, 0.54, '#f26a97']]) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + r * 2;
        ell(g, Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, r * 0.52, r * 0.44, a);
        fill(g, c);
        line(g, 'rgba(110, 12, 46, 0.35)', 0.035);
      }
    }
    g.beginPath();   // まん中の巻き
    for (let i = 0; i <= 26; i++) {
      const a = i * 0.42;
      const r = 0.03 + i * 0.0105;
      if (i) g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else g.moveTo(0, 0);
    }
    line(g, '#8e1236', 0.06);
    ell(g, -0.3, -0.42, 0.2, 0.09, -0.6);
    fill(g, 'rgba(255,220,232,0.6)');
  },

  /** ブーケトス：包み紙から、花がのぞく */
  bouquet(g, t) {
    g.beginPath();
    g.moveTo(-0.78, -0.12);
    g.lineTo(-0.1, 1.05);
    g.lineTo(0.1, 1.05);
    g.lineTo(0.78, -0.12);
    g.quadraticCurveTo(0, 0.28, -0.78, -0.12);
    g.closePath();
    const k = g.createLinearGradient(-0.7, 0, 0.7, 0);
    k.addColorStop(0, '#ffe3f1');
    k.addColorStop(0.5, '#ffffff');
    k.addColorStop(1, '#ffc7e2');
    g.fillStyle = k;
    g.fill();
    line(g, '#e39ac4', 0.05);
    const at = [[-0.52, -0.3], [0.5, -0.32], [0, -0.16], [-0.28, -0.66], [0.3, -0.68]];
    at.forEach(([x, y], i) => flower(g, x, y, 0.42, POSY[i], '#ffe27a', i * 0.7 + Math.sin(t * 3 + i) * 0.08));
    bow(g, 0, 0.5, 0.36, '#ff8fc4', '#d95fa0');
  },

  /** ウインクの星：角の丸い星と、ウインク */
  winkStar(g, t) {
    g.beginPath();
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * TAU - Math.PI / 2;
      const r = i % 2 ? 0.5 : 1.02;
      if (i) g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    g.lineJoin = 'round';
    line(g, '#e08420', 0.26);
    line(g, '#ffd873', 0.16);
    g.fillStyle = ball(g, '#fffbe0', '#ffa53d', '#ffd45e');
    g.fill();
    ell(g, -0.2, -0.04, 0.075, 0.12);   // あいた目
    fill(g, '#8a4a12');
    g.beginPath();   // 閉じた目
    g.arc(0.22, 0.02, 0.13, Math.PI * 1.1, Math.PI * 1.9);
    line(g, '#8a4a12', 0.07);
    g.beginPath();
    g.arc(0, 0.12, 0.17, 0.25, Math.PI - 0.25);
    line(g, '#8a4a12', 0.06);
    void t;
  },

  /** 花まり：小さな花を編んだ、はずむ玉 */
  flowerBall(g) {
    ell(g, 0, 0, 0.96);
    g.fillStyle = ball(g, '#d9f0a8', '#6f9c3e', '#a3cc66');
    g.fill();
    const at = [[0, 0], [0.56, 0.1], [-0.5, 0.24], [0.2, 0.58], [-0.24, -0.56], [0.36, -0.48], [-0.64, -0.26], [-0.18, 0.66], [0.7, -0.24]];
    at.forEach(([x, y], i) => flower(g, x, y, 0.34, ['#ffd45e', '#fffbe8', '#ffa9c8'][i % 3], i % 3 === 0 ? '#ff9a3c' : '#ffcf4a', i));
    ell(g, 0, 0, 0.96);
    line(g, 'rgba(72, 98, 30, 0.45)', 0.05);
  },

  /** 月の輪：片がわが太い、光の輪 */
  moonRing(g, t) {
    g.save();
    g.rotate(t * 0.9);
    g.beginPath();
    g.arc(0, 0, 1, 0, TAU);
    g.arc(0.14, 0, 0.76, 0, TAU, true);
    const k = g.createLinearGradient(-1, 0, 1, 0);
    k.addColorStop(0, '#ffffff');
    k.addColorStop(0.5, '#dfe6ff');
    k.addColorStop(1, 'rgba(190, 202, 255, 0.55)');
    g.fillStyle = k;
    g.fill();
    line(g, 'rgba(150, 166, 235, 0.8)', 0.04);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI + (i - 1.5) * 0.5;
      sparkle(g, Math.cos(a) * 0.92, Math.sin(a) * 0.92, 0.17 + 0.05 * Math.sin(t * 6 + i * 2), '#ffffff');
    }
    g.restore();
  },

  /** 宝石の光の、先につく石：角を落とした宝石 */
  gem(g, t) {
    const pts = [[-0.62, -0.42], [-0.32, -0.74], [0.32, -0.74], [0.62, -0.42], [0, 0.82]];
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    const k = g.createLinearGradient(-0.5, -0.7, 0.4, 0.8);
    k.addColorStop(0, '#ffffff');
    k.addColorStop(0.4, '#b9b6ff');
    k.addColorStop(1, '#5a55d8');
    g.fillStyle = k;
    g.fill();
    line(g, '#6f6af0', 0.05);
    g.beginPath();
    g.moveTo(-0.62, -0.42); g.lineTo(0.62, -0.42);
    g.moveTo(-0.32, -0.74); g.lineTo(-0.2, -0.42); g.lineTo(0, 0.82); g.lineTo(0.2, -0.42); g.lineTo(0.32, -0.74);
    line(g, 'rgba(255,255,255,0.7)', 0.045);
    sparkle(g, -0.3, -0.5, 0.26 + 0.08 * Math.sin(t * 8), '#ffffff');
  }
};

/** 四つ角の光 */
function sparkle(g, x, y, r, color) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU - Math.PI / 2;
    const k = i % 2 ? r * 0.28 : r;
    if (i) g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
    else g.moveTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  g.closePath();
  fill(g, color);
}

/** 回り方（1 秒に回る角度。無い物は、少し揺れるだけ） */
const SPIN = { shoe: 8, macaron: 3.2, buoy: 4.5, rose: 2.6, winkStar: 5, flowerBall: 7, bouquet: 2.2 };
/** 進むほうを向く物（しずく） */
const FACE = new Set(['polish']);

/** 飛んでいる小物を 1 つ描く。x・y：まん中（画面の px）・r：大きさ・ang：進む向き */
export function drawShotArt(g, name, { x, y, r, t = 0, ang = 0, seed = 0, alpha = 1 }) {
  const art = SHOT_ART[name];
  if (!art) return false;
  g.save();
  g.globalAlpha *= alpha;
  g.translate(x, y);
  if (FACE.has(name)) g.rotate(ang);
  else if (SPIN[name]) g.rotate(t * SPIN[name] * (Math.cos(ang) < 0 ? -1 : 1));
  else g.rotate(Math.sin(t * 6) * 0.1);
  if (name === 'sheep' && Math.cos(ang) < -0.2) g.scale(-1, 1);   // ひつじは、進むほうを向く
  g.scale(r, r);
  art(g, t, seed);
  g.restore();
  return true;
}

/** うしろに残る、小さなかけら。kind：petal 花びら・spark 光・crumb くず・dust 粉・fluff わた・drop しずく */
export function drawShotBit(g, kind, x, y, r, color, k, t = 0) {
  g.save();
  g.globalAlpha *= k;
  g.translate(x, y);
  if (kind === 'petal') { g.rotate(t * 5 + x * 0.05); petal(g, r * 1.5, r * 0.7, color); }
  else if (kind === 'spark') sparkle(g, 0, 0, r * 1.25, color);
  else if (kind === 'drop') { ell(g, 0, 0, r * 0.55, r * 0.8); fill(g, color); ell(g, -r * 0.15, -r * 0.3, r * 0.16); fill(g, 'rgba(255,255,255,0.9)'); }
  else if (kind === 'fluff') { for (const [dx, dy, q] of [[-0.5, 0.1, 0.6], [0.45, 0.1, 0.6], [0, -0.25, 0.75]]) { ell(g, dx * r, dy * r, q * r); fill(g, color); } }
  else if (kind === 'dust') { ell(g, 0, 0, r * 1.5); fill(g, color); }
  else { g.rotate(t * 4 + x); g.beginPath(); g.rect(-r * 0.4, -r * 0.4, r * 0.8, r * 0.8); fill(g, color); }
  g.restore();
}

/** のびる巻き尺：a（手もと）から b（先）まで。目盛りつきの帯と、先の金具 */
export function drawTapeShot(g, a, b, scale = 1, alpha = 1) {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 2) return;
  const w = 7 * scale;
  g.save();
  g.globalAlpha *= alpha;
  g.translate(a.x, a.y);
  g.rotate(Math.atan2(b.y - a.y, b.x - a.x));
  g.fillStyle = '#fff6d8';
  g.fillRect(0, -w / 2, len, w);
  g.fillStyle = '#ffb3cf';
  g.fillRect(0, w / 2 - Math.max(1, w * 0.22), len, Math.max(1, w * 0.22));
  g.strokeStyle = '#4a8a80';
  g.lineWidth = Math.max(1, scale);
  g.beginPath();
  const gap = 9 * scale;
  for (let i = 1; i * gap < len; i++) {
    g.moveTo(i * gap, -w / 2);
    g.lineTo(i * gap, -w / 2 + w * (i % 5 ? 0.35 : 0.7));
  }
  g.stroke();
  g.strokeStyle = 'rgba(74, 138, 128, 0.55)';
  g.strokeRect(0, -w / 2, len, w);
  g.fillStyle = '#d9b45e';   // 先の金具
  g.fillRect(len - 3 * scale, -w * 0.8, 6 * scale, w * 1.6);
  g.restore();
}
