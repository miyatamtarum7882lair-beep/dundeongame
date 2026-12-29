// File: src/ui/domain/floors.js
// 女の子の蜜室の床（docs/girl-domains.md）：9×9 マスを 1 枚の大きな絵で描く（マスごとに切り出して貼るのは layer.js）
//   FLOOR[床](g, W, n, P)：g に 1 辺 W（n マス）の絵。P は looks.js の色。DEEP[濃い床]：濃い床のマス（歩くと 2 ターン）だけに重ねる絵
//   前からある床の模様（ui/domainView.js の MOTIF）も、下地を敷いて使う
import { domainSheet } from '../domainView.js';
import { S, TAU, css, dark, disc, flower, glow, grain, heart, light, line, mix, oval, poly, rect, rnd, round, shape, vgrad } from './kit.js';

const each = (n, fn) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) fn(x, y, x * S, y * S); };
/** 前からある模様を、下地の上に重ねる */
const motif = (g, W, n, P, name, under, a = 1) => { rect(g, 0, 0, W, W, under); g.globalAlpha = a; g.drawImage(domainSheet(name, P.col, n), 0, 0, W, W); g.globalAlpha = 1; };
/** 石・タイル：1 枚ずつ、色を少し変えて、上のはしに光・下のはしに影 */
function slabs(g, W, q, base, { gap = 2, vary = 0.16, line: ln = null, shift = 0 } = {}) {
  rect(g, 0, 0, W, W, ln ?? dark(base, 0.45));
  for (let r = 0, y = 0; y < W; r++, y += q) for (let x = shift && r % 2 ? -q / 2 : 0, c = 0; x < W; c++, x += q) {
    const k = rnd(c + 3, r + 7), col = k < 0.5 ? dark(base, vary * (0.5 - k) * 2) : light(base, vary * (k - 0.5) * 1.6);
    rect(g, x + gap / 2, y + gap / 2, q - gap, q - gap, col);
    rect(g, x + gap / 2, y + gap / 2, q - gap, 2, css(light(col, 0.5), 0.5));
    rect(g, x + gap / 2, y + q - gap / 2 - 3, q - gap, 3, css(dark(col, 0.6), 0.35));
  }
}
/** 板：横に長い板を、ずらして並べる */
function boards(g, W, h, base, { len = 2.2, vary = 0.22 } = {}) {
  rect(g, 0, 0, W, W, dark(base, 0.55));
  for (let r = 0, y = 0; y < W; r++, y += h) {
    let x = -rnd(r, 3) * S * len;
    for (let i = 0; x < W; i++) {
      const w = S * len * (0.7 + 0.6 * rnd(r, i)), col = mix(dark(base, vary), light(base, vary * 0.7), rnd(i, r + 9));
      rect(g, x, y, w - 1.5, h - 1.5, col);
      rect(g, x, y, w - 1.5, 2, css(light(col, 0.5), 0.35));
      for (let k = 0; k < 2; k++) line(g, [[x + 8, y + h * (0.35 + 0.3 * k)], [x + w - 14, y + h * (0.32 + 0.3 * k) + 3 * rnd(k, i)]], css(dark(col, 0.5), 0.22), 1.5);
      disc(g, x + 5, y + h / 2, 1.8, css(dark(col, 0.7), 0.6)); disc(g, x + w - 7, y + h / 2, 1.8, css(dark(col, 0.7), 0.6));
      x += w;
    }
  }
}
const frame = (g, W, inset, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.strokeRect(inset, inset, W - inset * 2, W - inset * 2); };
/** 床に落ちた丸い照明 */
const spotlight = (g, x, y, r, col, a) => { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x, y, r, col, a); g.restore(); };
/** しきつめた敷物（まん中。ふち取りと、すみのハート） */
function rug(g, W, k, base, trim) {
  const i = (W * (1 - k)) / 2, w = W * k;
  round(g, i - 4, i - 2, w + 8, w + 10, 10, 'rgba(10,2,16,0.3)');
  round(g, i, i, w, w, 8, base, trim, 6);
  round(g, i + 13, i + 13, w - 26, w - 26, 4, null, css(trim, 0.7), 2.5);
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) heart(g, i + 30 + (w - 60) * x, i + 34 + (w - 60) * y, 12, trim);
}

export const FLOOR = {
  coins(g, W, n, P) {
    slabs(g, W, S, P.base, { vary: 0.2 });
    for (let i = 0; i < n * n * 9; i++) {
      const a = rnd(i, 81) * TAU, d = W * (0.12 + 0.56 * Math.sqrt(rnd(i, 82))), x = W / 2 + Math.cos(a) * d, y = W / 2 + Math.sin(a) * d, r = 7 + 4 * rnd(i, 83);
      oval(g, x + 1.5, y + 3, r, r * 0.8, 'rgba(20,8,0,0.35)');
      oval(g, x, y, r, r * 0.78, [P.trim, light(P.trim, 0.4), dark(P.trim, 0.25)][i % 3], css(dark(P.trim, 0.7), 0.8), 1.5);
      if (i % 3 === 0) heart(g, x, y + 2, r * 0.55, css(dark(P.trim, 0.5), 0.55));
    }
    for (let i = 0; i < n * 4; i++) { const x = rnd(i, 84) * W, y = rnd(i, 85) * W, r = 8 + 3 * rnd(i, 86); poly(g, [[x, y - r], [x + r, y - 2], [x, y + r], [x - r, y - 2]], [P.bloom, '#9fd0ff', '#c8a0ff'][i % 3], 'rgba(255,255,255,0.9)', 1.5); }
  },
  stars(g, W, n, P) {
    g.fillStyle = vgrad(g, 0, W, dark(P.base, 0.15), P.base, mix(P.base, P.col, 0.24)); g.fillRect(0, 0, W, W);
    for (let i = 0; i < 12; i++) glow(g, rnd(i, 1) * W, rnd(i, 2) * W, S * (1.2 + rnd(i, 3) * 1.6), i % 2 ? P.col : P.trim, 0.22);
    for (let i = 0; i < n * n * 5; i++) disc(g, rnd(i, 4) * W, rnd(i, 5) * W, 0.8 + 1.4 * rnd(i, 6), css(i % 4 ? '#ffffff' : P.glow, 0.4 + 0.5 * rnd(i, 7)));
    for (let i = 0; i < n * 2; i++) shape(g, 'star', rnd(i, 8) * W, rnd(i, 9) * W, 5 + 5 * rnd(i, 10), i % 3 ? '#ffffff' : P.bloom);
    // 星座：点と線で、ハート
    for (const [cx, cy, s] of [[0.3, 0.32, 58], [0.72, 0.62, 74]]) {
      const pts = Array.from({ length: 13 }, (_, i) => { const t = (i / 12) * TAU; return [W * cx + (s / 16) * 16 * Math.sin(t) ** 3, W * cy - (s / 16) * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; });
      line(g, pts, css(P.glow, 0.5), 2);
      for (const [x, y] of pts) { glow(g, x, y, 10, P.bloom, 0.8); disc(g, x, y, 2.6, '#ffffff'); }
    }
  },
  grass(g, W, n, P) {
    rect(g, 0, 0, W, W, P.base);
    grain(g, W, W, n * n * 30, dark(P.base, 0.5), 0.3, 3); grain(g, W, W, n * n * 24, light(P.base, 0.5), 0.35, 3);
    for (let i = 0; i < n * n * 5; i++) { const x = rnd(i, 1) * W, y = rnd(i, 2) * W, h = 6 + 7 * rnd(i, 3); for (const k of [-1, 0, 1]) line(g, [[x + k * 2, y], [x + k * 5, y - h]], i % 2 ? dark(P.base, 0.28) : light(P.base, 0.24), 2); }
    g.save(); g.globalAlpha = 0.55;   // 踏み固めた小道（輪）
    g.beginPath(); g.arc(W / 2, W / 2, W * 0.29, 0, TAU); g.strokeStyle = mix(P.base, '#f0dcae', 0.6); g.lineWidth = S * 0.7; g.stroke(); g.restore();
    for (let i = 0; i < n * n * 3; i++) shape(g, 'petal', rnd(i, 11) * W, rnd(i, 12) * W, 5 + 5 * rnd(i, 13), i % 3 ? P.bloom : light(P.bloom, 0.6), rnd(i, 14) * TAU);
    for (let i = 0; i < n * 4; i++) { const x = rnd(i, 21) * W, y = rnd(i, 22) * W, r = 9 + 7 * rnd(i, 23); if (Math.abs(Math.hypot(x - W / 2, y - W / 2) - W * 0.29) < S * 0.5) continue; for (const k of [-1, 1]) oval(g, x + k * r * 0.9, y + r * 0.5, r * 0.6, r * 0.28, css(dark(P.base, 0.35), 0.9)); flower(g, x, y, r, 6, i % 3 ? P.bloom : light(P.bloom, 0.55)); }
  },
  parquet(g, W, n, P) {
    rect(g, 0, 0, W, W, dark(P.base, 0.5));
    const q = S / 4;
    for (let y = -4; y < n * 4 + 4; y++) for (let x = -4; x < n * 4 + 4; x++) {   // 杉綾
      if ((x + y) % 4 !== 0) continue;
      const k = rnd(x, y + 50), col = mix(dark(P.base, 0.16), light(P.base, 0.18), k);
      rect(g, x * q, y * q, q * 3 - 1, q - 1, col); rect(g, x * q + q * 3, y * q - q * 2, q - 1, q * 3 - 1, mix(dark(P.base, 0.2), light(P.base, 0.12), 1 - k));
    }
    grain(g, W, W, n * n * 8, '#ffffff', 0.1, 2);
    rug(g, W, 0.62, mix(P.deepCol, P.col, 0.2), P.trim);
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) heart(g, W * (0.29 + 0.105 * x), W * (0.3 + 0.105 * y), (x + y) % 2 ? 9 : 14, css(P.shine, 0.35));
  },
  carpet(g, W, n, P) {
    rect(g, 0, 0, W, W, P.base);
    for (let i = 0; i < n * n * 40; i++) { const x = rnd(i, 1) * W, y = rnd(i, 2) * W; line(g, [[x, y], [x + 3 * (rnd(i, 3) - 0.5), y + 5]], css(rnd(i, 4) < 0.5 ? light(P.base, 0.4) : dark(P.base, 0.4), 0.28), 2); }
    each(n, (x, y, px, py) => { if ((x + y) % 2) heart(g, px + S / 2, py + S * 0.56, 15, css(P.shine, 0.3)); else { disc(g, px + S / 2, py + S / 2, 19, null, css(P.trim, 0.3), 2); heart(g, px + S / 2, py + S * 0.53, 8, css(P.trim, 0.35)); } });
    frame(g, W, 8, P.trim, 6); frame(g, W, 20, css(P.shine, 0.8), 2.5);
    glow(g, W / 2, W / 2, W * 0.5, '#fff0e0', 0.2);
  },
  glass(g, W, n, P) {
    slabs(g, W, S, P.base, { vary: 0.14 });
    g.globalAlpha = 0.72; g.drawImage(domainSheet('glass', P.col, n), 0, 0, W, W); g.globalAlpha = 1;
    for (let i = 1; i < n; i++) { line(g, [[i * S, 0], [i * S, W]], css(dark(P.base, 0.6), 0.35), 1.5); line(g, [[0, i * S], [W, i * S]], css(dark(P.base, 0.6), 0.35), 1.5); }
  },
  planks(g, W, n, P) {
    boards(g, W, S / 3, P.base);
    frame(g, W, 7, P.trim, 5); frame(g, W, 15, css(dark(P.wallCol, 0.1), 0.9), 4);
    spotlight(g, W / 2, W / 2, W * 0.46, '#fff0c8', 0.34);
    for (let i = 0; i < n * 2; i++) { const x = (i + 0.5) * S / 2; glow(g, x, W - 9, 16, '#fff0b8', 0.8); disc(g, x, W - 9, 4, '#fffbe6'); }
  },
  tiles(g, W, n, P) {
    slabs(g, W, S / 2, P.base, { gap: 2, vary: 0.1, line: light(P.base, 0.6) });
    for (let y = 0; y < n * 2; y++) for (let x = 0; x < n * 2; x++) if ((x * 3 + y * 5) % 11 === 0) heart(g, (x + 0.5) * S / 2, (y + 0.58) * S / 2, 8, css(P.bloom, 0.65));
    for (let i = 0; i < n * 3; i++) { const x = rnd(i, 1) * W, y = rnd(i, 2) * W, r = 12 + 26 * rnd(i, 3); oval(g, x, y, r, r * 0.6, css('#ffffff', 0.2)); g.beginPath(); g.ellipse(x, y, r * 0.8, r * 0.42, 0, 3.4, 4.9); g.strokeStyle = css('#ffffff', 0.7); g.lineWidth = 2; g.stroke(); }
    for (let i = 0; i < n * 8; i++) disc(g, rnd(i, 5) * W, rnd(i, 6) * W, 1.5 + 2 * rnd(i, 7), css('#ffffff', 0.7));
  },
  royal(g, W, n, P) {
    slabs(g, W, S, dark(P.wallCol, 0.1), { vary: 0.2 });
    const w = W * 0.66, i = (W - w) / 2;
    round(g, i, 0, w, W, 2, P.base); rect(g, i, 0, 9, W, P.trim); rect(g, i + w - 9, 0, 9, W, P.trim); rect(g, i + 14, 0, 3, W, css(light(P.trim, 0.4), 0.8)); rect(g, i + w - 17, 0, 3, W, css(light(P.trim, 0.4), 0.8));
    for (let y = 0; y < n * 2; y++) for (let x = 0; x < 5; x++) { const px = i + w * (0.14 + 0.18 * x) + (y % 2 ? w * 0.045 : -w * 0.045), py = (y + 0.5) * S / 2; if (x % 2) shape(g, 'crown', px, py, 7, css(P.trim, 0.6)); else heart(g, px, py + 3, 9, css(P.bloom, 0.5)); }
    for (let k = 0; k < n * n * 3; k++) line(g, [[i + 12 + rnd(k, 1) * (w - 24), rnd(k, 2) * W], [i + 12 + rnd(k, 1) * (w - 24), rnd(k, 2) * W + 5]], css('#200010', 0.2), 2);
  },
  neon(g, W, n, P) {
    slabs(g, W, S, P.base, { gap: 3, vary: 0.12, line: '#08030e' });
    const c = [P.deepCol, P.bloom, P.col];
    each(n, (x, y, px, py) => { const k = c[(x + y * 2) % 3]; if ((x * 7 + y * 3) % 5 < 2) { round(g, px + 7, py + 7, S - 14, S - 14, 6, css(k, 0.24), css(k, 0.9), 2.5); glow(g, px + S / 2, py + S / 2, S * 0.5, k, 0.35); } });
    g.save(); g.shadowBlur = 14;
    for (const [r, k] of [[0.4, 0], [0.31, 1]]) { g.shadowColor = c[k]; heart(g, W / 2, W * 0.55, W * r, null, c[k], 6); heart(g, W / 2, W * 0.55, W * r, null, '#ffffff', 1.6); }
    g.restore();
  },
  lace(g, W, n, P) { motif(g, W, n, P, 'lace', P.base); for (let i = 0; i < n * n; i++) { const x = rnd(i, 1) * W, y = rnd(i, 2) * W; line(g, [[x, y], [x + 26, y + 10 * (rnd(i, 3) - 0.5)]], css(P.shine, 0.12), 3); } },
  felt(g, W, n, P) {
    rect(g, 0, 0, W, W, P.base); grain(g, W, W, n * n * 60, '#000000', 0.16, 2); grain(g, W, W, n * n * 40, '#ffffff', 0.1, 2);
    frame(g, W, 9, P.trim, 7); frame(g, W, 22, css(P.trim, 0.8), 2);
    disc(g, W / 2, W / 2, W * 0.3, css(P.deepCol, 0.55), P.trim, 5);
    for (let i = 0; i < 24; i++) { const a0 = (i / 24) * TAU; g.beginPath(); g.arc(W / 2, W / 2, W * 0.28, a0, a0 + TAU / 24); g.arc(W / 2, W / 2, W * 0.2, a0 + TAU / 24, a0, true); g.closePath(); g.fillStyle = i % 2 ? '#1c1018' : P.deepCol; g.fill(); }   // 回る円盤（ルーレット）
    disc(g, W / 2, W / 2, W * 0.2, light(P.base, 0.1), P.trim, 3); heart(g, W / 2, W / 2 + 10, 42, P.bloom, P.trim, 3);
    each(n, (x, y, px, py) => { if (Math.hypot(x - 4, y - 4) < 3.2 || (x + y) % 2) return; g.fillStyle = css(P.shine, 0.62); g.font = '900 34px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♠♥♣♦'[(x + y * 3) % 4], px + S / 2, py + S / 2); });
  },
  labtiles(g, W, n, P) { slabs(g, W, S / 2, P.base, { gap: 2, vary: 0.16 }); magicRing(g, W, P, W * 0.4); for (let i = 0; i < n * 3; i++) { const x = rnd(i, 1) * W, y = rnd(i, 2) * W, r = 6 + 12 * rnd(i, 3); oval(g, x, y, r * 1.3, r, css([P.deepCol, P.bloom, P.trim][i % 3], 0.5)); oval(g, x - r * 0.3, y - r * 0.3, r * 0.4, r * 0.2, 'rgba(255,255,255,0.6)'); } },
  quilt(g, W, n, P) { motif(g, W, n, P, 'quilt', light(P.base, 0.3)); },
  brick(g, W, n, P) {
    rect(g, 0, 0, W, W, dark(P.base, 0.5));
    const h = S / 4;
    for (let r = 0; r < n * 4; r++) for (let c = -1; c < n * 2; c++) { const x = c * S / 2 + (r % 2 ? S / 4 : 0), col = mix(dark(P.base, 0.24), light(P.base, 0.14), rnd(c + 5, r)); round(g, x + 1, r * h + 1, S / 2 - 2, h - 2, 3, col); rect(g, x + 3, r * h + 2, S / 2 - 6, 1.5, css('#ffffff', 0.12)); }
    for (let i = 0; i < n * 2; i++) { const x = rnd(i, 1) * W, y = rnd(i, 2) * W; g.save(); g.translate(x, y); g.rotate(rnd(i, 3) * 3); rect(g, -9, -12, 18, 24, css('#f4e8d8', 0.55)); heart(g, 0, 2, 7, css(P.bloom, 0.7)); g.restore(); }   // 散らばった、紙
    glow(g, W * 0.3, W * 0.35, S * 2, P.shine, 0.3); glow(g, W * 0.72, W * 0.66, S * 2, P.shine, 0.26);
  },
  sigil(g, W, n, P) { boards(g, W, S / 2, P.base, { len: 3 }); magicRing(g, W, P, W * 0.45); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, x = W / 2 + Math.cos(a) * W * 0.45, y = W / 2 + Math.sin(a) * W * 0.45; glow(g, x, y, 26, '#ffd08a', 0.7); disc(g, x, y, 5, '#fff4d8'); } },
  cloud(g, W, n, P) {
    g.fillStyle = vgrad(g, 0, W, mix(P.base, '#9fc0ff', 0.25), P.base, mix(P.base, P.deepCol, 0.35)); g.fillRect(0, 0, W, W);
    for (let i = 0; i < n * n * 2; i++) { const x = rnd(i, 1) * W, y = rnd(i, 2) * W, r = S * (0.3 + 0.35 * rnd(i, 3)); oval(g, x, y + r * 0.22, r, r * 0.6, css(mix('#a8b8e8', P.deepCol, 0.4), 0.2)); oval(g, x, y, r, r * 0.58, css('#ffffff', 0.42)); oval(g, x - r * 0.25, y - r * 0.18, r * 0.55, r * 0.26, css('#ffffff', 0.6)); }
    for (let i = 0; i < n * 2; i++) shape(g, i % 2 ? 'feather' : 'heart', rnd(i, 7) * W, rnd(i, 8) * W, 9, i % 2 ? '#ffffff' : css(P.bloom, 0.7), rnd(i, 9) * 3);
    frame(g, W, 5, css(P.trim, 0.55), 4);
  },
  gloss(g, W, n, P) {
    each(n * 2, (x, y) => { const q = S / 2, col = (x + y) % 2 ? light(P.base, 0.5) : dark(P.base, 0.2); rect(g, x * q, y * q, q, q, col); });
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n + 4; i++) { const x = i * S * 1.1 - S * 2; poly(g, [[x, W], [x + S * 0.5, W], [x + S * 3.2, 0], [x + S * 2.7, 0]], css(P.shine, 0.1)); }
    g.restore();
    for (let i = 0; i < n * 2; i++) shape(g, 'star', rnd(i, 1) * W, rnd(i, 2) * W, 5 + 4 * rnd(i, 3), css('#ffffff', 0.8));
    frame(g, W, 6, P.trim, 5);
  },
  goo(g, W, n, P) {
    g.fillStyle = vgrad(g, 0, W, light(P.base, 0.06), P.base, dark(P.base, 0.3)); g.fillRect(0, 0, W, W);
    for (let i = 0; i < n * 7; i++) {   // ねっとりした流れ
      const x = rnd(i, 1) * W, y = rnd(i, 2) * W, w = S * (0.7 + 1.4 * rnd(i, 3)), k = rnd(i, 4) - 0.5;
      g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + w * 0.3, y - 26 * k, x + w * 0.7, y + 40 * k, x + w, y + 10 * k); g.strokeStyle = css(i % 3 ? mix(P.base, P.shine, 0.2) : dark(P.base, 0.4), 0.55); g.lineWidth = 7 + 8 * rnd(i, 5); g.lineCap = 'round'; g.stroke();
      g.beginPath(); g.moveTo(x + 4, y - 3); g.bezierCurveTo(x + w * 0.3, y - 3 - 26 * k, x + w * 0.6, y - 4 + 34 * k, x + w * 0.9, y - 3 + 10 * k); g.strokeStyle = css(P.shine, 0.34); g.lineWidth = 2; g.stroke();
    }
    for (let i = 0; i < n * 5; i++) { const x = rnd(i, 11) * W, y = rnd(i, 12) * W, r = 5 + 13 * rnd(i, 13); disc(g, x, y, r, css(mix(P.base, P.col, 0.35), 0.75), css(P.shine, 0.45), 1.5); oval(g, x - r * 0.35, y - r * 0.4, r * 0.3, r * 0.18, css('#ffffff', 0.85)); }
  },
  water(g, W, n, P) {
    slabs(g, W, S / 2, P.base, { gap: 2, vary: 0.08, line: light(P.base, 0.4) });
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n * n * 2; i++) { const x = rnd(i, 1) * W, y = rnd(i, 2) * W, r = 16 + 20 * rnd(i, 3); g.beginPath(); for (let k = 0; k <= 6; k++) { const a = (k / 6) * TAU, q = r * (0.75 + 0.4 * rnd(i, k + 5)); if (k) g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.7); else g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.7); } g.closePath(); g.strokeStyle = css(P.shine, 0.2); g.lineWidth = 3; g.lineJoin = 'round'; g.stroke(); }
    g.restore();
    for (const k of [0.22, 0.5, 0.78]) { rect(g, 0, W * k - 6, W, 12, css(dark(P.base, 0.3), 0.35)); for (let i = 0; i < n * 2; i++) disc(g, (i + 0.5) * S / 2, W * k, 7, i % 2 ? P.bloom : '#ffffff'); }   // コースの浮き
  },
  court(g, W, n, P) {
    boards(g, W, S / 5, P.base, { len: 3, vary: 0.12 });
    const c = W / 2, w = 7;
    g.lineWidth = w; g.strokeStyle = '#ffffff'; g.strokeRect(24, 24, W - 48, W - 48);
    g.strokeStyle = P.bloom; g.beginPath(); g.arc(c, c, W * 0.17, 0, TAU); g.stroke(); line(g, [[24, c], [W - 24, c]], P.bloom, w);
    g.strokeStyle = mix(P.bloom, '#4a80ff', 0.7); g.strokeRect(W * 0.3, 24, W * 0.4, W * 0.24); g.strokeRect(W * 0.3, W * 0.76 - 24, W * 0.4, W * 0.24);
    heart(g, c, c + 12, 44, css(P.bloom, 0.85), '#ffffff', 5);
    for (let i = 0; i < 9; i++) poly(g, [[rnd(i, 1) * W, 0], [rnd(i, 1) * W + 40, 0], [rnd(i, 1) * W + 10, W], [rnd(i, 1) * W - 30, W]], css('#ffffff', 0.05));
  },
  officecarpet(g, W, n, P) {
    each(n, (x, y, px, py) => { rect(g, px, py, S, S, (x + y) % 2 ? P.base : light(P.base, 0.09)); for (let k = 0; k < 10; k++) { const v = (x + y) % 2; rect(g, px + (v ? k * 6.4 : 0), py + (v ? 0 : k * 6.4), v ? 2 : S, v ? S : 2, css('#ffffff', 0.05)); } });
    for (let i = 0; i < n * 5; i++) { g.save(); g.translate(rnd(i, 1) * W, rnd(i, 2) * W); g.rotate(rnd(i, 3) * TAU); rect(g, -13, -16, 28, 36, 'rgba(10,6,20,0.3)'); rect(g, -15, -19, 28, 36, '#fbf6ff'); for (let k = 0; k < 5; k++) rect(g, -11, -14 + k * 5, 20 - 8 * rnd(i, k + 6), 1.6, css('#6a5a8a', 0.6)); if (i % 3 === 0) heart(g, 6, 12, 7, P.bloom); g.restore(); }
  },
  rubber(g, W, n, P) {
    rect(g, 0, 0, W, W, P.base);
    const q = S / 2;
    for (let y = -1; y <= n * 2; y++) for (let x = -1; x <= n * 2; x++) {   // ひし形に張った、つやのある詰め物
      const cx = x * q + (y % 2 ? q / 2 : 0), cy = y * q / 1.0;
      const d = g.createRadialGradient(cx + q / 2 - 5, cy + q / 2 - 7, 1, cx + q / 2, cy + q / 2, q * 0.75); d.addColorStop(0, css(light(P.base, 0.45), 1)); d.addColorStop(0.35, css(light(P.base, 0.12), 1)); d.addColorStop(1, css(dark(P.base, 0.6), 1));
      poly(g, [[cx + q / 2, cy - 1], [cx + q + 1, cy + q / 2], [cx + q / 2, cy + q + 1], [cx - 1, cy + q / 2]], null); g.fillStyle = d; g.fillRect(cx, cy, q, q);
      disc(g, cx, cy, 3, P.trim); disc(g, cx - 1, cy - 1, 1, '#ffffff');
    }
    for (let i = 0; i < 7; i++) line(g, [[rnd(i, 1) * W, rnd(i, 2) * W], [rnd(i, 1) * W + S * 1.4, rnd(i, 2) * W - S * 0.4]], css(P.shine, 0.18), 9);
  },
  path(g, W, n, P) {
    rect(g, 0, 0, W, W, mix(P.base, '#d8ccc0', 0.45)); grain(g, W, W, n * n * 90, '#5a4a50', 0.4, 3); grain(g, W, W, n * n * 60, '#ffffff', 0.4, 3);   // 玉砂利
    for (let r = 0; r < n * 2; r++) for (let c = 0; c < 4; c++) { const w = W * 0.115, x = W * 0.27 + c * w + (r % 2 ? 3 : 0), y = r * S / 2; round(g, x + 2, y + 2, w - 3, S / 2 - 3, 4, mix(dark(P.base, 0.12), light(P.base, 0.24), rnd(c, r))); rect(g, x + 5, y + 3, w - 10, 2, css('#ffffff', 0.25)); }
    for (let i = 0; i < 6; i++) { const y = (i + 0.5) * W / 6; rect(g, W * 0.14, y, W * 0.72, 9, css(P.wallCol, 0.16)); rect(g, W * 0.19, y + 6, 8, W / 6 - 8, css(P.wallCol, 0.13)); rect(g, W * 0.8, y + 6, 8, W / 6 - 8, css(P.wallCol, 0.13)); }   // ならんだ鳥居の影
    for (let i = 0; i < n * 7; i++) shape(g, 'petal', rnd(i, 1) * W, rnd(i, 2) * W, 5 + 4 * rnd(i, 3), i % 2 ? P.bloom : P.deepCol, rnd(i, 4) * TAU);
  },
  train(g, W, n, P) {
    rect(g, 0, 0, W, W, P.base); grain(g, W, W, n * n * 40, '#ffffff', 0.12, 2);
    each(n, (x, y, px, py) => { for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) { g.save(); g.translate(px + 8 + k * 16, py + 8 + j * 16); g.rotate((k + j) % 2 ? 0.8 : -0.8); rect(g, -5, -1.4, 10, 2.8, css('#ffffff', 0.2)); g.restore(); } });   // すべり止めの、しま鋼板
    for (const x of [S * 0.62, W - S * 0.62 - 26]) { rect(g, x, 0, 26, W, P.bloom); for (let i = 0; i < n * 4; i++) for (const k of [7, 19]) disc(g, x + k, i * S / 4 + 8, 3.4, light(P.bloom, 0.5), dark(P.bloom, 0.3), 1); }
    for (let i = 0; i < 5; i++) poly(g, [[W * 0.2 * i, 0], [W * 0.2 * i + 60, 0], [W * 0.2 * i + 150, W], [W * 0.2 * i + 60, W]], css(P.shine, 0.09));   // 流れる窓の灯り
  },
  school(g, W, n, P) { motif(g, W, n, P, 'school', P.base); },
  flag(g, W, n, P) {
    slabs(g, W, S, P.base, { vary: 0.24, gap: 3 }); grain(g, W, W, n * n * 24, '#000000', 0.25, 3);
    for (let i = 0; i < n * 2; i++) { let x = rnd(i, 1) * W, y = rnd(i, 2) * W; const pts = [[x, y]]; for (let k = 0; k < 4; k++) { x += 14 * (rnd(i, k + 3) - 0.3); y += 12 * rnd(i, k + 8); pts.push([x, y]); } line(g, pts, css('#0a0412', 0.5), 1.6); }
    for (const [x, y] of [[2, 2], [6, 6]]) { round(g, x * S + 8, y * S + 8, S - 16, S - 16, 4, '#120a18', P.trim, 4); for (let k = 1; k < 5; k++) { rect(g, x * S + 8 + k * 9.6 - 2, y * S + 8, 4, S - 16, P.trim); } }   // 床の、鉄の格子
    for (let i = 0; i < n; i++) shape(g, 'chain', rnd(i, 21) * W, rnd(i, 22) * W, 12, css(P.trim, 0.8), rnd(i, 23) * 3);
    magicRing(g, W, P, W * 0.26, 0.5);
  },
  wet(g, W, n, P) {
    rect(g, 0, 0, W, W, P.base); grain(g, W, W, n * n * 60, '#ffffff', 0.12, 2); grain(g, W, W, n * n * 60, '#000000', 0.25, 3);
    for (let i = 0; i < 6; i++) rect(g, W * 0.12 + i * W * 0.13, W * 0.4, W * 0.075, W * 0.2, css('#e8ecff', 0.4));   // 横断歩道
    for (let i = 0; i < n * 3; i++) { const x = rnd(i, 1) * W, y = rnd(i, 2) * W, r = 18 + 34 * rnd(i, 3); oval(g, x, y, r, r * 0.55, css(mix(P.deepCol, P.shine, 0.24), 0.8)); g.save(); g.beginPath(); g.ellipse(x, y, r, r * 0.55, 0, 0, TAU); g.clip(); rect(g, x - 5, y - r, 8, r * 2, css(i % 2 ? P.bloom : '#ffd890', 0.45)); g.restore(); for (const k of [0.4, 0.75]) oval(g, x + r * 0.1, y, r * k, r * 0.5 * k, null, css('#ffffff', 0.3), 1.3); }
  },
  silver(g, W, n, P) {
    FLOOR.grass(g, W, n, { ...P, bloom: light(P.bloom, 0.4) });
    g.fillStyle = 'rgba(20,34,90,0.42)'; g.fillRect(0, 0, W, W);
    const c = W / 2; oval(g, c, c, W * 0.23, W * 0.17, css(mix(P.base, '#18285a', 0.6), 1), css('#dcecff', 0.6), 4);   // 月の映る池
    disc(g, c - 8, c - 4, W * 0.085, '#fffbe8'); glow(g, c - 8, c - 4, W * 0.2, '#fff4d0', 0.6);
    for (let i = 0; i < 6; i++) line(g, [[c - W * 0.12 + 20 * rnd(i, 1), c - 40 + i * 17], [c + W * 0.1 - 20 * rnd(i, 2), c - 40 + i * 17]], css('#dcecff', 0.4), 2);
    spotlight(g, c, c, W * 0.55, '#b8d0ff', 0.25);
  },
  tatami(g, W, n, P) {
    for (let y = 0; y * 2 < n + 1; y++) for (let x = 0; x < n; x++) {   // たたみ（1 枚 = 2×1 マス。たがいちがい）
      const px = x * S * 2 - (y % 2 ? S : 0), py = y * S;
      for (const [ox, oy] of [[0, 0], [0, W / 2 + S / 2]]) { const X = px + ox, Y = py + oy; rect(g, X, Y, S * 2, S, mix(P.base, '#e8d890', 0.12 + 0.2 * rnd(x, y))); for (let k = 0; k < 16; k++) rect(g, X, Y + k * 4, S * 2, 1, css(dark(P.base, 0.4), 0.22)); rect(g, X, Y, S * 2, 6, P.deepCol); rect(g, X, Y + S - 6, S * 2, 6, P.deepCol); for (let k = 0; k < 8; k++) { heart(g, X + 8 + k * 16, Y + 4.5, 3.4, css(P.bloom, 0.8)); } }
    }
    if (P.ink) for (let i = 0; i < 7; i++) {   // 墨の書きつけ・はね
      g.save(); g.translate(W * (0.14 + 0.72 * rnd(i, 1)), W * (0.14 + 0.72 * rnd(i, 2))); g.rotate(rnd(i, 3) - 0.5); rect(g, -30, -44, 60, 88, '#fdf8ec'); g.fillStyle = '#1a1420'; g.font = '900 46px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('恋虜墨艶堕夢恋'[i], 0, 0); g.restore();
      for (let k = 0; k < 5; k++) disc(g, W * rnd(i, k + 11), W * rnd(k, i + 21), 3 + 9 * rnd(i, k + 31), 'rgba(24,16,30,0.85)');
    } else for (let i = 0; i < n * 2; i++) shape(g, 'petal', rnd(i, 1) * W, rnd(i, 2) * W, 7, P.bloom, rnd(i, 3) * TAU);
  },
  sand(g, W, n, P) {
    rect(g, 0, 0, W, W, P.base); grain(g, W, W, n * n * 80, '#a87a40', 0.3, 2); grain(g, W, W, n * n * 60, '#ffffff', 0.4, 2);
    for (let r = 0; r < n * 3; r++) { g.beginPath(); for (let x = -10; x <= W + 10; x += 16) { const y = r * S / 3 + 7 * Math.sin(x / 38 + r * 1.7) + 3 * Math.sin(x / 13 + r); if (x < 0) g.moveTo(x, y); else g.lineTo(x, y); } g.strokeStyle = css(dark(P.base, 0.4), 0.2); g.lineWidth = 3; g.stroke(); g.strokeStyle = css('#ffffff', 0.3); g.translate(0, 3); g.stroke(); g.translate(0, -3); }
    g.fillStyle = vgrad(g, 0, S * 1.3, css('#5ad0e0', 0.95), css('#a8f0ec', 0.7), css('#ffffff', 0)); g.fillRect(0, 0, W, S * 1.3);   // 波打ちぎわ
    for (let i = 0; i < n * 2; i++) { g.beginPath(); g.arc((i + 0.5) * S / 2, S * 0.85, S * 0.32, 0.2, Math.PI - 0.2); g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.stroke(); }
    heart(g, W * 0.5, W * 0.58, 74, null, css(dark(P.base, 0.35), 0.6), 8); heart(g, W * 0.5, W * 0.575, 74, null, css('#ffffff', 0.35), 2);
    for (let i = 0; i < n * 2; i++) { const x = rnd(i, 1) * W, y = S * 1.5 + rnd(i, 2) * (W - S * 1.6); if (i % 2) shape(g, 'star', x, y, 9, P.bloom, rnd(i, 3)); else { for (let k = -2; k <= 2; k++) line(g, [[x, y + 8], [x + k * 5, y - 7 + Math.abs(k) * 2]], '#fff4ec', 4); } }
  },
  checker(g, W, n, P) {
    each(n * 2, (x, y) => { const q = S / 2; rect(g, x * q, y * q, q, q, (x + y) % 2 ? P.base : light(P.base, 0.75)); rect(g, x * q, y * q, q, 1.5, 'rgba(255,255,255,0.6)'); if ((x + y) % 2 && (x + 2 * y) % 5 === 0) heart(g, (x + 0.5) * q, (y + 0.58) * q, 9, css(P.bloom, 0.75)); });
    frame(g, W, 6, P.bloom, 5); disc(g, W / 2, W / 2, S * 1.5, css(light(P.base, 0.5), 0.95), P.bloom, 5); for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; disc(g, W / 2 + Math.cos(a) * S * 1.62, W / 2 + Math.sin(a) * S * 1.62, 8, '#ffffff'); }
    heart(g, W / 2, W / 2 + 14, 50, P.bloom, '#ffffff', 5);
  },
  biscuit(g, W, n, P) {
    each(n, (x, y, px, py) => { rect(g, px, py, S, S, dark(P.base, 0.25)); round(g, px + 2, py + 2, S - 4, S - 4, 9, mix(P.base, '#fff0d0', 0.12 + 0.2 * rnd(x, y))); for (const [a, b] of [[16, 16], [48, 16], [32, 32], [16, 48], [48, 48]]) disc(g, px + a, py + b, 2.6, css(dark(P.base, 0.5), 0.55)); });
    for (let i = 0; i < n * 3; i++) { const x = rnd(i, 1) * W, y = rnd(i, 2) * W, r = 20 + 24 * rnd(i, 3), c = [P.bloom, '#ffffff', P.deepCol][i % 3]; for (let k = 0; k < 5; k++) disc(g, x + Math.cos(k * 1.26 + i) * r * 0.6, y + Math.sin(k * 1.26 + i) * r * 0.45, r * 0.5, css(c, 0.92)); oval(g, x - r * 0.3, y - r * 0.4, r * 0.3, r * 0.13, 'rgba(255,255,255,0.85)'); }   // とろりとした、アイシング
    for (let i = 0; i < n * n * 3; i++) { g.save(); g.translate(rnd(i, 11) * W, rnd(i, 12) * W); g.rotate(rnd(i, 13) * TAU); round(g, -5, -1.7, 10, 3.4, 1.7, ['#ff7aa8', '#7ad8f0', '#ffe070', '#a8e08a'][i % 4]); g.restore(); }
  },
  darkwood(g, W, n, P) { boards(g, W, S / 3, P.base, { len: 2.6 }); rug(g, W, 0.56, mix('#6a1f38', P.col, 0.25), P.trim); for (let i = 0; i < n * 3; i++) { g.save(); g.translate(rnd(i, 1) * W, rnd(i, 2) * W); g.rotate(rnd(i, 3) * TAU); rect(g, -10, -13, 20, 26, '#f6e8cc'); for (let k = 0; k < 5; k++) rect(g, -7, -9 + k * 4, 14 - 4 * rnd(k, i), 1.2, css('#5a4030', 0.6)); g.restore(); } }
};
/** 魔法陣：二重の輪・星・ハート・文字の印 */
function magicRing(g, W, P, R, a = 0.9) {
  const c = W / 2, col = css(mix(P.col, P.shine, 0.35), a);
  g.save(); g.shadowColor = P.col; g.shadowBlur = 12;
  for (const [k, w] of [[1, 5], [0.86, 2.5], [0.42, 3]]) disc(g, c, c, R * k, null, col, w);
  for (let j = 0; j < 2; j++) poly(g, Array.from({ length: 3 }, (_, i) => { const t = (i / 3) * TAU - Math.PI / 2 + j * Math.PI; return [c + Math.cos(t) * R * 0.86, c + Math.sin(t) * R * 0.86]; }), null, col, 3);
  for (let i = 0; i < 16; i++) { const t = (i / 16) * TAU; if (i % 2) heart(g, c + Math.cos(t) * R * 0.93, c + Math.sin(t) * R * 0.93 + 2, 6, col); else shape(g, ['moon', 'eye', 'star', 'drop'][(i / 2) % 4], c + Math.cos(t) * R * 0.93, c + Math.sin(t) * R * 0.93, 7, col, t); }
  heart(g, c, c + R * 0.08, R * 0.3, css(P.bloom, a * 0.55), col, 3);
  g.restore();
}

/**
 * 濃い床：つながったマスを、ひとつの形に（丸と、つなぎの帯）。list：[{ x, y }]（蜜室の左上からのマス）・has(x, y)
 */
function blob(g, list, has, r) {
  g.beginPath();
  for (const { x, y } of list) {
    const cx = (x + 0.5) * S, cy = (y + 0.5) * S;
    g.moveTo(cx + r, cy); g.arc(cx, cy, r, 0, TAU);
    if (has(x + 1, y)) g.rect(cx, cy - r * 0.86, S, r * 1.72);
    if (has(x, y + 1)) g.rect(cx - r * 0.86, cy, r * 1.72, S);
    if (has(x + 1, y) && has(x, y + 1) && has(x + 1, y + 1)) g.rect(cx, cy, S, S);
  }
}
const DEEP_FILL = {
  pool: (g, P) => [P.deepCol, 0.86], goo: (g, P) => [dark(P.deepCol, 0.05), 0.95], water: (g, P) => [P.deepCol, 0.82], sand: (g, P) => [dark(P.deepCol, 0.12), 0.6],
  cloth: (g, P) => [light(P.deepCol, 0.1), 0.92], mist: (g, P) => [mix(P.deepCol, P.col, 0.25), 0.62], beam: (g, P) => [mix(P.shine, P.col, 0.4), 0.42], charm: (g, P) => [mix(P.deepCol, P.col, 0.2), 0.5], petals: (g, P) => [P.deepCol, 0.8], paper: (g, P) => ['#f4eefc', 0.85], ink: (g, P) => [mix('#2a2034', P.deepCol, 0.3), 0.72]
};
/** 濃い床のマスに、上から重ねる */
export function paintDeep(g, list, P) {
  if (!list.length) return;
  const keys = new Set(list.map((c) => c.x * 64 + c.y)), has = (x, y) => keys.has(x * 64 + y), kind = P.deep;
  const [col, a] = (DEEP_FILL[kind] ?? DEEP_FILL.pool)(g, P), wet = ['pool', 'goo', 'water', 'ink'].includes(kind);
  g.save();
  g.translate(0, 3); blob(g, list, has, S * 0.52); g.fillStyle = css('#0a0214', wet ? 0.4 : 0.2); g.fill(); g.translate(0, -3);
  if (wet) { blob(g, list, has, S * 0.51); g.fillStyle = css(light(col, 0.45), 0.9); g.fill(); }
  blob(g, list, has, S * 0.47); g.fillStyle = css(col, a); g.fill();
  g.clip();
  for (const { x, y } of list) {
    const px = x * S, py = y * S, i = x * 13 + y * 7;
    if (wet) {
      for (let k = 0; k < 3; k++) { const cx = px + S * (0.25 + 0.5 * rnd(i, k)), cy = py + S * (0.25 + 0.5 * rnd(k, i)), r = 7 + 12 * rnd(i, k + 5); g.beginPath(); g.ellipse(cx, cy, r, r * 0.5, 0, 3.3, 5.6); g.strokeStyle = css(P.shine, 0.75); g.lineWidth = 2.6; g.lineCap = 'round'; g.stroke(); }
      if (kind !== 'ink') { const r = 4 + 6 * rnd(i, 9); disc(g, px + S * rnd(i, 10), py + S * rnd(i, 11), r, css(P.shine, 0.25), css(P.shine, 0.8), 1.4); }
    } else if (kind === 'cloth') { for (let k = 0; k < 3; k++) { const y0 = py + S * (0.2 + 0.3 * k); g.beginPath(); g.moveTo(px - 4, y0); g.bezierCurveTo(px + S * 0.3, y0 + 14 * (rnd(i, k) - 0.5), px + S * 0.7, y0 + 18 * (rnd(k, i) - 0.5), px + S + 4, y0 + 4); g.strokeStyle = css(k % 2 ? dark(col, 0.35) : '#ffffff', 0.45); g.lineWidth = 4; g.stroke(); } }
    else if (kind === 'petals') for (let k = 0; k < 12; k++) shape(g, 'petal', px + S * rnd(i, k), py + S * rnd(k, i), 8 + 4 * rnd(i, k + 3), k % 3 ? P.bloom : light(P.bloom, 0.6), rnd(i, k + 9) * TAU);
    else if (kind === 'paper') for (let k = 0; k < 4; k++) { g.save(); g.translate(px + S * (0.2 + 0.6 * rnd(i, k)), py + S * (0.2 + 0.6 * rnd(k, i))); g.rotate(rnd(i, k + 4) * TAU); rect(g, -13, -17, 26, 34, '#ffffff'); g.strokeStyle = css('#6a5a8a', 0.5); g.lineWidth = 1; g.strokeRect(-13, -17, 26, 34); for (let j = 0; j < 5; j++) rect(g, -9, -12 + j * 5, 17, 1.4, css('#6a5a8a', 0.5)); g.restore(); }
    else if (kind === 'charm') { for (const [dx, dy] of [[0.28, 0.3], [0.7, 0.68]]) shape(g, 'talisman', px + S * dx, py + S * dy, 15, '#fff6dc', rnd(i, 3) - 0.5); }
    else if (kind === 'sand') for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(px + S / 2, py + S / 2, S * (0.12 + 0.14 * k), S * (0.08 + 0.1 * k), 0, 0, TAU); g.strokeStyle = css(dark(P.base, 0.45), 0.5); g.lineWidth = 3; g.stroke(); }
    else if (kind === 'beam') { glow(g, px + S / 2, py + S / 2, S * 0.62, P.shine, 0.55); heart(g, px + S / 2, py + S * 0.56, 13, css('#ffffff', 0.7)); }
    else { for (let k = 0; k < 4; k++) { const cx = px + S * rnd(i, k), cy = py + S * rnd(k, i); glow(g, cx, cy, S * 0.4, k % 2 ? P.shine : P.col, 0.4); } heart(g, px + S / 2, py + S * 0.56, 9, css('#ffffff', 0.4)); }
  }
  g.restore();
  blob(g, list, has, S * 0.47);
}

/** 床 1 枚ぶんの絵を作る。deep：濃い床のマスの並び・props：置き物のマスの並び（どちらも、蜜室の左上から数えたマス） */
export function floorSheet(P, n, deep, props) {
  const c = document.createElement('canvas');
  c.width = c.height = n * S;
  const g = c.getContext('2d');
  (FLOOR[P.floor] ?? FLOOR.stars)(g, n * S, n, P);
  paintDeep(g, deep, P);
  for (const { x, y } of props) oval(g, (x + 0.5) * S, (y + 0.72) * S, S * 0.46, S * 0.26, 'rgba(8,2,16,0.42)');
  return c;
}
