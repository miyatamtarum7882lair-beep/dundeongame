// File: src/ui/domainView.js
// 領域（battle/combatDomain.js の domainPlace）の床の絵（2026-12-29）。前は、どの領域も、マスごとの丸い色だけで、何が開いたのか分からなかった。
//   ・領域の種類ごとに、床の模様（data/domainLooks.js の motif）を 1 枚の大きな絵にして覚えておき、マスごとに切り出して貼る（壁・見えないマスには、貼らない）
//   ・開くとき：まん中から外へ、1 マスずつ、明るい輪といっしょに模様が現れる（combatDomain.domainOpenFx の輪と同じ速さ）
//   ・開いたあと：ゆっくり息をするような濃さと、床をすべる花びら・光の粒が少しだけ（点滅しない）
//   ・歩いて入れる所なので、ふちは低く淡い（結界の壁とまちがえない。docs/map-look.md の「入れない所を、入れそうに見せない」の、逆も守る）
//   ・高い床・地下のマスは、床の重ね描き（高さ 0）では、ずれた所に出るので、その床の高さに合わせて、1 マスずつ貼る
import { DOMAIN_OPEN, domainLookOf } from '../data/domainLooks.js';
import { liftAt } from '../dungeon/levels.js';
import { nowSec } from '../core/util.js';
import { gpuCache } from './gpuReset.js';
import { viewZoom } from './viewZoom.js';
import { drawShape } from './fxShapes.js';
import { markHeartPath } from './drawKit.js';

const TAU = Math.PI * 2;
const S = 64;   // 1 マスの絵の大きさ
/** 模様ごとの濃さ（床の絵が、下に見えるくらい） */
const ALPHA = { quilt: 0.62, planks: 0.62, lace: 0.6, school: 0.6, bed: 0.72, parasol: 0.52, petals: 0.62, carpet: 0.6, gold: 0.6, glass: 0.56, mist: 0.4 };
/** 床をすべる粒 */
const MOTES = { quilt: 'star', planks: 'star', lace: 'heart', school: 'note', bed: 'heart', parasol: 'dot', petals: 'petal', carpet: 'heart', gold: 'star', glass: 'star', mist: 'petal' };

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const css = (hex, a = 1) => `rgba(${rgb(hex).join(',')},${a})`;
/** 色 a を b へ k だけ寄せる */
const mix = (a, b, k) => { const A = rgb(a), C = rgb(b); return `#${A.map((v, i) => Math.round(v + (C[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };
/** いつも同じ並びの、でたらめな数（0〜1） */
const rnd = (i, j = 0) => { const v = Math.sin(i * 127.1 + j * 311.7 + 17.3) * 43758.5453; return v - Math.floor(v); };

const heart = (g, x, y, s, fill) => { markHeartPath(g, x, y, s); g.fillStyle = fill; g.fill(); };
const disc = (g, x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); };
const line = (g, x0, y0, x1, y1, stroke, w) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.strokeStyle = stroke; g.lineWidth = w; g.stroke(); };
const frame = (g, W, inset, stroke, w) => { g.strokeStyle = stroke; g.lineWidth = w; g.strokeRect(inset, inset, W - inset * 2, W - inset * 2); };
/** 花びらの輪（牡丹・はなまる） */
function rosette(g, x, y, r, n, fill, edge) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    g.beginPath();
    g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.36, a, 0, TAU);
    g.fillStyle = fill; g.fill();
    if (edge) { g.strokeStyle = edge; g.lineWidth = 1.5; g.stroke(); }
  }
}

/** 模様：g に、1 辺 W（n マス分）の絵。col はその領域の色 */
const MOTIF = {
  /** ベビーサークル：つぎはぎのキルト。縫い目と、星・ハートのアップリケ・まわりにフリル */
  quilt(g, W, n, col) {
    const tones = [mix(col, '#ffffff', 0.55), mix(col, '#fff3d6', 0.7), mix(col, '#d8c8ff', 0.6), mix(col, '#ffffff', 0.25)];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      g.fillStyle = tones[(x + y * 2) % 4];
      g.fillRect(x * S, y * S, S, S);
      g.setLineDash([6, 5]);
      g.strokeStyle = css(mix(col, '#b04878', 0.4), 0.8); g.lineWidth = 2;
      g.strokeRect(x * S + 5, y * S + 5, S - 10, S - 10);
      g.setLineDash([]);
      if ((x + y) % 2) heart(g, (x + 0.5) * S, (y + 0.56) * S, 17, css('#ff8fb8', 0.75));
      else { g.save(); g.translate((x + 0.5) * S, (y + 0.5) * S); drawShape(g, 'star', 13, '#ffffff'); g.restore(); }
    }
    for (let i = 0; i < n * 3; i++) for (const [x, y] of [[(i + 0.5) * S / 3, 0], [(i + 0.5) * S / 3, W], [0, (i + 0.5) * S / 3], [W, (i + 0.5) * S / 3]]) disc(g, x, y, 13, css('#ffffff', 0.85));
  },
  /** 舞台：つやのある板と、金のふち・足もとの灯り・まん中の丸い照明 */
  planks(g, W, n, col) {
    const rows = n * 3, h = W / rows;
    for (let r = 0; r < rows; r++) {
      let x = -rnd(r, 3) * S;
      for (let i = 0; x < W; i++) {
        const w = S * (1.2 + rnd(r, i) * 0.8);
        g.fillStyle = mix('#8a4f2a', col, 0.35 + 0.3 * rnd(i, r + 9));
        g.fillRect(x, r * h, w - 1.5, h - 1.5);
        x += w;
      }
      line(g, 0, r * h + 3, W, r * h + 3, 'rgba(255,240,210,0.18)', 2);
    }
    const c = g.createRadialGradient(W / 2, W / 2, W * 0.05, W / 2, W / 2, W * 0.5);
    c.addColorStop(0, 'rgba(255,246,214,0.62)'); c.addColorStop(0.7, 'rgba(255,220,170,0.2)'); c.addColorStop(1, 'rgba(255,200,150,0)');
    g.fillStyle = c; g.fillRect(0, 0, W, W);
    frame(g, W, 7, '#ffe0a0', 5); frame(g, W, 15, 'rgba(150,40,70,0.9)', 5);
    for (let i = 0; i < n * 2; i++) { const x = (i + 0.5) * S / 2; disc(g, x, W - 8, 9, 'rgba(255,240,190,0.55)'); disc(g, x, W - 8, 4, '#fffbe6'); }
  },
  /** おしおきの足場：放射状のレース（丸い敷物）。黒に近い紅の地に、白い糸の透かし */
  lace(g, W, n, col) {
    const c = W / 2, R = W / 2 - 3;
    g.fillStyle = css(mix(col, '#5a1040', 0.62), 0.75); g.fillRect(0, 0, W, W);
    const w = css(mix(col, '#ffffff', 0.72), 0.95), rings = n + 1, arms = 24;
    for (let i = 1; i <= rings; i++) {
      const r = (R * i) / rings;
      g.beginPath();
      for (let a = 0; a < arms; a++) { const t0 = (a / arms) * TAU, t1 = ((a + 1) / arms) * TAU, tm = (t0 + t1) / 2, out = r * (1 + 0.24 / i); g.moveTo(c + Math.cos(t0) * r, c + Math.sin(t0) * r); g.quadraticCurveTo(c + Math.cos(tm) * out, c + Math.sin(tm) * out, c + Math.cos(t1) * r, c + Math.sin(t1) * r); }
      g.strokeStyle = w; g.lineWidth = i === rings ? 4 : 2.2; g.stroke();
      if (i < rings) for (let a = 0; a < arms; a += 2) disc(g, c + Math.cos((a / arms) * TAU) * r * 1.02, c + Math.sin((a / arms) * TAU) * r * 1.02, 3.4, w);
    }
    for (let a = 0; a < arms; a += 2) { const t = (a / arms) * TAU; line(g, c + Math.cos(t) * R * 0.18, c + Math.sin(t) * R * 0.18, c + Math.cos(t) * R, c + Math.sin(t) * R, css(mix(col, '#ffffff', 0.5), 0.45), 1.6); }
    for (let a = 0; a < 8; a++) { const t = (a / 8) * TAU + TAU / 16; heart(g, c + Math.cos(t) * R * 0.72, c + Math.sin(t) * R * 0.72 + 4, 13, w); }
    for (const [x, y] of [[0, 0], [W, 0], [0, W], [W, W]]) for (const r of [26, 40]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.strokeStyle = w; g.lineWidth = 2; g.stroke(); }
  },
  /** 教室：寄せ木の床と、白いチョークの線・はなまる・ハートと相合い傘 */
  school(g, W, n, col) {
    for (let y = 0; y < n * 2; y++) for (let x = 0; x < n * 2; x++) for (let k = 0; k < 4; k++) {
      g.fillStyle = mix('#b98452', col, 0.12 + 0.24 * rnd(x * 4 + k, y));
      const q = S / 2, b = q / 4;
      if ((x + y) % 2) g.fillRect(x * q, y * q + k * b, q - 1, b - 1); else g.fillRect(x * q + k * b, y * q, b - 1, q - 1);
    }
    const ch = 'rgba(255,252,240,0.92)', c = W / 2;
    g.strokeStyle = ch; g.lineJoin = 'round';
    g.lineWidth = 4; g.strokeRect(10, 10, W - 20, W - 20);
    g.lineWidth = 3.5;
    g.beginPath();   // はなまる：渦と、花びら
    for (let i = 0; i <= 60; i++) { const a = (i / 60) * TAU * 2.4, r = 5 + (i / 60) * S * 0.42; const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; g.beginPath(); g.arc(c + Math.cos(a) * S * 0.58, c + Math.sin(a) * S * 0.58, S * 0.2, a - 1.5, a + 1.5); g.stroke(); }
    for (const [x, y, s] of [[0.17, 0.2, 17], [0.84, 0.18, 13], [0.16, 0.83, 13], [0.85, 0.82, 17]]) { markHeartPath(g, W * x, W * y, s); g.lineWidth = 3; g.stroke(); }
  },
  /** 布団：白いシーツのしわ・ふちの縫い取り・枕 */
  bed(g, W, n, col) {
    g.fillStyle = mix(col, '#ffffff', 0.72); g.fillRect(0, 0, W, W);
    for (let i = 0; i < n * 5; i++) {
      const y = rnd(i, 1) * W, x = rnd(i, 2) * W, w = S * (0.6 + rnd(i, 3)), k = rnd(i, 4) - 0.5;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y + 26 * k, x + w, y + 40 * k);
      g.strokeStyle = i % 2 ? 'rgba(255,255,255,0.95)' : css(mix(col, '#a04070', 0.35), 0.35); g.lineWidth = 5; g.lineCap = 'round'; g.stroke();
    }
    frame(g, W, 9, css(mix(col, '#ffffff', 0.15), 0.95), 8);
    g.setLineDash([3, 7]); frame(g, W, 9, '#ffffff', 3); g.setLineDash([]);
    g.beginPath(); g.roundRect(W * 0.24, S * 0.2, W * 0.52, S * 0.6, 20); g.fillStyle = '#ffffff'; g.fill(); g.strokeStyle = css(col, 0.9); g.lineWidth = 3; g.stroke();
    heart(g, W / 2, S * 0.56, 17, css(mix(col, '#ff4fa3', 0.4), 0.85));
  },
  /** 傘：上から見た、開いた傘の影。骨と、貼り分けた布・ふちのすそ */
  parasol(g, W, n, col) {
    const c = W / 2, R = W / 2 - 2, ribs = 12;
    g.fillStyle = css(mix(col, '#304070', 0.5), 0.35); g.fillRect(0, 0, W, W);
    for (let i = 0; i < ribs; i++) {
      const a0 = (i / ribs) * TAU, a1 = ((i + 1) / ribs) * TAU, am = (a0 + a1) / 2;
      g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a0) * R, c + Math.sin(a0) * R);
      g.quadraticCurveTo(c + Math.cos(am) * R * 0.9, c + Math.sin(am) * R * 0.9, c + Math.cos(a1) * R, c + Math.sin(a1) * R); g.closePath();
      g.fillStyle = i % 2 ? css(mix(col, '#ffffff', 0.62), 0.95) : css(mix(col, '#ffffff', 0.12), 0.95); g.fill();
      line(g, c, c, c + Math.cos(a0) * R, c + Math.sin(a0) * R, css(mix(col, '#502040', 0.55), 0.75), 2.5);
    }
    for (const k of [0.34, 0.7]) { g.beginPath(); g.arc(c, c, R * k, 0, TAU); g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 3; g.stroke(); }
    disc(g, c, c, 9, '#fff6e0'); disc(g, c, c, 4, mix(col, '#502040', 0.5));
  },
  /** 花の庭：若草に、牡丹の花と、散った花びら */
  petals(g, W, n, col) {
    const gd = g.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W * 0.72);
    gd.addColorStop(0, css(mix(col, '#ffffff', 0.4), 0.8)); gd.addColorStop(1, css(mix(col, '#70a070', 0.55), 0.8));
    g.fillStyle = gd; g.fillRect(0, 0, W, W);
    for (let i = 0; i < n * n * 6; i++) {
      g.save(); g.translate(rnd(i, 5) * W, rnd(i, 6) * W); g.rotate(rnd(i, 7) * TAU);
      drawShape(g, 'petal', 7 + 7 * rnd(i, 8), i % 3 ? mix(col, '#ffffff', 0.45) : '#ffffff'); g.restore();
    }
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * TAU, d = W * 0.4, x = W / 2 + Math.cos(a) * d, y = W / 2 + Math.sin(a) * d, r = 19 + 8 * rnd(i, 11);
      for (let k = 0; k < 2; k++) { g.beginPath(); g.ellipse(x + (k ? 1 : -1) * r, y + r * 0.5, r * 0.62, r * 0.26, k ? 0.5 : -0.5, 0, TAU); g.fillStyle = 'rgba(96,150,96,0.85)'; g.fill(); }
      rosette(g, x, y, r, 8, mix(col, '#e0407a', 0.35), 'rgba(255,255,255,0.5)');
      rosette(g, x, y, r * 0.62, 6, mix(col, '#ffffff', 0.45), null);
      disc(g, x, y, r * 0.17, '#ffe28a');
    }
  },
  /** 玉座の前：深紅のじゅうたん。金のふち取りと、ひし形にならぶハート */
  carpet(g, W, n, col) {
    g.fillStyle = mix('#8c1438', col, 0.22); g.fillRect(0, 0, W, W);
    for (let y = 0; y < n * 2; y++) for (let x = 0; x < n * 2; x++) {
      const px = (x + 0.5 + (y % 2 ? 0.5 : 0)) * S / 2, py = (y + 0.5) * S / 2;
      if (px < 26 || py < 26 || px > W - 26 || py > W - 26) continue;
      heart(g, px, py + 3, 9, css(mix('#ff7a9e', col, 0.4), 0.55));
    }
    frame(g, W, 6, '#f0c060', 7); frame(g, W, 17, css('#ffe6a0', 0.9), 2.5); frame(g, W, 23, css('#5a0a24', 0.8), 3);
    for (const [x, y] of [[20, 20], [W - 20, 20], [20, W - 20], [W - 20, W - 20]]) { disc(g, x, y, 13, '#f0c060'); heart(g, x, y + 3, 10, '#a01840'); }
  },
  /** 竜の巣：敷きつめた金貨と、宝石 */
  gold(g, W, n, col) {
    g.fillStyle = css('#7a4a10', 0.7); g.fillRect(0, 0, W, W);
    for (let i = 0; i < n * n * 11; i++) {
      const x = rnd(i, 21) * W, y = rnd(i, 22) * W, r = 9 + 5 * rnd(i, 23);
      g.beginPath(); g.ellipse(x, y, r, r * 0.8, rnd(i, 24) * 3, 0, TAU);
      g.fillStyle = ['#f6c84a', '#ffdf80', '#dba030'][i % 3]; g.fill(); g.strokeStyle = 'rgba(120,70,10,0.7)'; g.lineWidth = 1.6; g.stroke();
      if (i % 4 === 0) heart(g, x, y + 2, r * 0.7, 'rgba(160,96,20,0.6)');
    }
    for (let i = 0; i < n * 3; i++) {
      const x = rnd(i, 31) * W, y = rnd(i, 32) * W, r = 9;
      g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y - 2); g.lineTo(x, y + r); g.lineTo(x - r, y - 2); g.closePath();
      g.fillStyle = [col, '#ff5f9e', '#9fd0ff'][i % 3]; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 1.5; g.stroke();
    }
  },
  /** 聖堂：床に落ちた、ばら窓の光（色ガラスと、黒い桟） */
  glass(g, W, n, col) {
    const c = W / 2, R = W / 2 - 4, tones = [mix(col, '#ff5f9e', 0.5), '#ffc4dc', '#a884ff', '#ffe09a', '#86b8ff', mix(col, '#ffffff', 0.4)];
    g.fillStyle = 'rgba(48,20,60,0.7)'; g.fillRect(0, 0, W, W);
    const rings = [[0, 0.2, 6], [0.2, 0.5, 12], [0.5, 0.78, 16], [0.78, 1, 24]];
    rings.forEach(([a, b, k], j) => {
      for (let i = 0; i < k; i++) {
        const t0 = (i / k) * TAU, t1 = ((i + 1) / k) * TAU;
        g.beginPath(); g.arc(c, c, R * b, t0, t1); g.arc(c, c, R * a, t1, t0, true); g.closePath();
        g.fillStyle = tones[(i * (j + 1) + j) % tones.length]; g.globalAlpha = 0.88; g.fill(); g.globalAlpha = 1;
        g.strokeStyle = 'rgba(30,8,36,0.9)'; g.lineWidth = 3; g.stroke();
      }
    });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + TAU / 24; heart(g, c + Math.cos(a) * R * 0.37, c + Math.sin(a) * R * 0.37 + 4, 11, 'rgba(255,255,255,0.75)'); }
  },
  /** 香り：低くたまった、もや */
  mist(g, W, n, col) {
    for (let i = 0; i < n * n * 3; i++) {
      const x = rnd(i, 41) * W, y = rnd(i, 42) * W, r = S * (0.4 + 0.35 * rnd(i, 43));
      const gd = g.createRadialGradient(x, y, 2, x, y, r);
      gd.addColorStop(0, css(i % 3 ? col : '#ffe6f2', 0.5)); gd.addColorStop(1, css(col, 0));
      g.fillStyle = gd; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
};

const sheets = gpuCache(new Map());
/** 領域 1 つ分の模様（種類・色・大きさごとに 1 枚。覚えておく） */
export function domainSheet(motif, col, n) {
  const id = `${motif}|${col}|${n}`;
  let c = sheets.get(id);
  if (c) return c;
  if (sheets.size > 14) sheets.delete(sheets.keys().next().value);   // 1 つの階で見る領域は、数種類
  c = document.createElement('canvas');
  c.width = c.height = n * S;
  const g = c.getContext('2d');
  (MOTIF[motif] ?? MOTIF.mist)(g, n * S, n, /^#[0-9a-f]{6}$/i.test(col) ? col : '#ff8fc0');
  sheets.set(id, c);
  return c;
}

/** そのマスの模様が、どこまで現れたか（0〜1）。d：まん中からのマス数。ずっと先の時刻は、前に起動したときの記録なので、開いたものとみなす */
export function domainShown(t, d, now) {
  if (t.openAt == null || t.openAt - now > 3) return 1;
  return Math.max(0, Math.min(1, (now - t.openAt - d * DOMAIN_OPEN.perTile) / DOMAIN_OPEN.fade));
}

/** 高さ lift の床のマスに、模様の 1 マス分を貼る（四つ角を写して、いちばん近い平行四辺形に） */
function liftedPiece(g, sheet, sx, sy, p, T, lift, alpha, glow, front) {
  const [a, b, c, d] = [[p.x, p.y], [p.x + T, p.y], [p.x + T, p.y + T], [p.x, p.y + T]].map(([x, y]) => viewZoom.liftedAt(x, y, lift));
  const ex = { x: (b.x - a.x + c.x - d.x) / 2, y: (b.y - a.y + c.y - d.y) / 2 }, ey = { x: (d.x - a.x + c.x - b.x) / 2, y: (d.y - a.y + c.y - b.y) / 2 };
  const m = { x: (a.x + b.x + c.x + d.x) / 4, y: (a.y + b.y + c.y + d.y) / 4 };
  if (![ex.x, ey.y, m.x, m.y].every(Number.isFinite)) return;
  g.save();
  g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.closePath();
  g.clip();
  g.transform(ex.x, ex.y, ey.x, ey.y, m.x, m.y);
  g.globalAlpha = alpha;
  g.drawImage(sheet, sx, sy, S, S, -0.53, -0.53, 1.06, 1.06);
  if (glow > 0) { g.globalAlpha = glow; g.fillStyle = front; g.fillRect(-0.53, -0.53, 1.06, 1.06); }
  g.restore();
}

/**
 * 領域 1 つを、床に描く（signatureView の drawTerrainMarks から）
 *   g：viewZoom.groundBegin の床の絵・t：exp.terrain の領域
 */
export function drawDomain(g, { t, map, vis, tl, T, time, cfg, now = nowSec() }) {
  const n = t.r * 2 + 1, motif = domainLookOf(t.domain).motif;
  const sheet = domainSheet(motif, t.color, n);
  const last = t.turns <= 1 ? 0.55 : 1;   // 次で消える
  const breathe = 1 + 0.08 * Math.sin(time * 1.3 + t.cx);
  const base = (ALPHA[motif] ?? 0.55) * last * breathe;
  const front = /^#[0-9a-f]{6}$/i.test(t.color) ? mix(t.color, '#ffffff', 0.5) : '#ffd6ec';   // 広がる光の色
  const cells = [];
  for (let y = t.cy - t.r; y <= t.cy + t.r; y++) for (let x = t.cx - t.r; x <= t.cx + t.r; x++) {
    if (!vis(x, y) || !map.isWalkable(x, y)) continue;
    const u = domainShown(t, Math.max(Math.abs(x - t.cx), Math.abs(y - t.cy)), now);
    if (u <= 0) continue;
    const sx = (x - t.cx + t.r) * S, sy = (y - t.cy + t.r) * S, p = tl(x, y), alpha = base * (1 - (1 - u) ** 2), glow = u < 1 ? 0.42 * Math.sin(Math.PI * u) : 0;
    const lift = map.height ? liftAt(map, x, y, cfg) : 0;
    if (lift && viewZoom.persp?.on && g.__ground) { g.__ground.low.push((to) => liftedPiece(to, sheet, sx, sy, p, T, lift, alpha, glow, front)); continue; }
    g.globalAlpha = Math.min(1, alpha);
    g.drawImage(sheet, sx, sy, S, S, p.x, p.y, T, T);
    if (glow > 0) { g.globalAlpha = glow; g.fillStyle = front; g.fillRect(p.x, p.y, T, T); }   // 広がる光の輪
    if (u >= 1) cells.push({ x, y, p });
  }
  g.globalAlpha = 1;
  if (!cells.length) return;
  // ふち：外の辺にだけ、細く淡い光の線（歩いて入れるので、壁は立てない）
  const has = new Set(cells.map((c) => c.x * 4096 + c.y));
  g.strokeStyle = t.sub && /^#/.test(t.sub) ? t.sub : '#ffffff';
  g.lineWidth = 2;
  g.globalAlpha = 0.5 * last;
  g.beginPath();
  for (const { x, y, p } of cells) {
    if (!has.has(x * 4096 + y - 1)) { g.moveTo(p.x, p.y + 1); g.lineTo(p.x + T, p.y + 1); }
    if (!has.has(x * 4096 + y + 1)) { g.moveTo(p.x, p.y + T - 1); g.lineTo(p.x + T, p.y + T - 1); }
    if (!has.has((x - 1) * 4096 + y)) { g.moveTo(p.x + 1, p.y); g.lineTo(p.x + 1, p.y + T); }
    if (!has.has((x + 1) * 4096 + y)) { g.moveTo(p.x + T - 1, p.y); g.lineTo(p.x + T - 1, p.y + T); }
  }
  g.stroke();
  // 床をすべる粒：1 つずつ、ゆっくり現れて、流れて、消える
  const shape = MOTES[motif] ?? 'dot';
  for (let i = 0; i < Math.min(10, 2 + n); i++) {
    const cyc = time * (0.16 + 0.05 * rnd(i, 51)) + rnd(i, 52), k = Math.floor(cyc), u = cyc - k;
    const c = cells[Math.floor(rnd(i * 7 + k, t.cx + t.cy) * cells.length)];
    g.save();
    g.translate(c.p.x + T * (0.2 + 0.6 * rnd(k, i)), c.p.y + T * (0.75 - 0.5 * u));
    g.rotate(Math.sin(u * 5 + i) * 0.5);
    g.globalAlpha = 0.85 * Math.sin(Math.PI * u) * last;
    drawShape(g, shape, 5 + 3 * rnd(i, k + 3), '#ffffff');
    g.restore();
  }
}
