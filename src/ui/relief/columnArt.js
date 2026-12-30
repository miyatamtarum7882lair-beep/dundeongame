// File: src/ui/relief/columnArt.js
// 柱の胴と、柱のあいだに渡すもの（アーチ・梁・綱・花綱・垂れ幕…）の絵（2026-12-28）
//   胴（shaftArt）：丸い柱は 1 周ぶん、四角い柱は 1 面ぶん。陰影（丸み）は、面の色（ui/relief/columns.js）で付けるので、ここでは材料だけを描く
//   渡すもの（linkArt）：柱から柱までの 1 枚。すき間は透明。単位は、どれもワールドの px
import { art } from '../dungeonRealism.js';
import { tileHash } from '../mapRealism.js';
import { box, bevel, fade, smallHeart, grain } from './paintKit.js';
import { mix } from './styles.js';

const S = 1.25;   // 絵の細かさ（1 px を何点で）
const INK = 'rgba(16,4,26,';
const rnd = (a, b, k) => tileHash(a, b, 7700 + k);
const PINK = '#ff8fc8';

/** 絵を 1 枚（w × h はワールドの px） */
const sheet = (key, w, h, paint) => art(key, Math.max(4, Math.round(w * S)), Math.max(4, Math.round(h * S)), (g, cw, ch) => { g.scale((cw ?? w * S) / w, (ch ?? h * S) / h); paint(g); });

// ---------------- 胴の材料 ----------------
const MATS = {
  /** 切り石を積んだ柱：輪ごとに色が少し違い、つなぎ目に影と照り */
  drum(g, W, H, p, v) {
    box(g, p.c, 0, 0, W, H);
    const n = Math.max(3, Math.round(H / 27)), dh = H / n;
    for (let k = 0; k < n; k++) {
      const y = k * dh, t = rnd(k, v, 1);
      g.globalAlpha = 0.34; box(g, t > 0.5 ? p.l : p.d, 0, y, W, dh * (0.4 + t * 0.5)); g.globalAlpha = 1;
      const m = p.square ? 1 : 3;
      for (let q = 0; q < m; q++) { const x = ((q + rnd(k, v, 2)) / m) * W; box(g, `${INK}0.4)`, x, y + 1, 1.4, dh - 2); box(g, 'rgba(255,244,252,0.16)', x + 1.4, y + 1, 1, dh - 2); }
      box(g, 'rgba(255,244,252,0.26)', 0, y + 1.2, W, 1.3);
      box(g, `${INK}0.5)`, 0, y - 0.8, W, 2);
      if (rnd(k, v, 3) > 0.45) { const cx = rnd(k, v, 4) * W; g.fillStyle = `${INK}0.34)`; g.beginPath(); g.moveTo(cx - 5, y); g.lineTo(cx + 6, y); g.lineTo(cx + 1, y + 5); g.fill(); }
    }
    grain(g, W, H, Math.round((W * H) / 70), 31 + v, 0.1, 0.13);
  },
  /** 縦みぞの柱 */
  flute(g, W, H, p, v) {
    box(g, p.c, 0, 0, W, H);
    const n = p.square ? 4 : 14, w = W / n;
    for (let k = 0; k < n; k++) {
      const gr = g.createLinearGradient(k * w, 0, (k + 1) * w, 0);
      gr.addColorStop(0, p.l); gr.addColorStop(0.16, p.c); gr.addColorStop(0.5, p.d); gr.addColorStop(0.82, p.c); gr.addColorStop(1, p.l);
      g.globalAlpha = 0.62; g.fillStyle = gr; g.fillRect(k * w, 7, w, H - 14); g.globalAlpha = 1;
      for (const y of [7, H - 7]) { g.fillStyle = p.c; g.beginPath(); g.ellipse((k + 0.5) * w, y, w * 0.42, 3.4, 0, 0, Math.PI * 2); g.fill(); }
    }
    for (let k = 0; k < 7; k++) { g.strokeStyle = `rgba(255,255,255,${0.1 + rnd(k, v, 5) * 0.12})`; g.lineWidth = 0.9; const y = rnd(k, v, 6) * H; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W * 0.3, y + 16, W * 0.6, y - 14, W, y + 8 * rnd(k, v, 7)); g.stroke(); }
    grain(g, W, H, Math.round((W * H) / 130), 57 + v, 0.09, 0.08);
  },
  /** 磨いた大理石：流れる筋 */
  marble(g, W, H, p, v) {
    box(g, p.c, 0, 0, W, H);
    for (let k = 0; k < 9; k++) { g.globalAlpha = 0.16 + rnd(k, v, 8) * 0.16; g.fillStyle = k % 2 ? p.l : p.d; g.beginPath(); g.ellipse(rnd(k, v, 9) * W, rnd(k, v, 10) * H, W * 0.4, 9 + 18 * rnd(k, v, 11), 0.5, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
    for (let k = 0; k < 12; k++) {
      g.strokeStyle = k % 3 === 0 ? p.l : k % 3 === 1 ? p.d : p.a;
      g.globalAlpha = 0.3 + rnd(k, v, 12) * 0.3; g.lineWidth = 0.7 + rnd(k, v, 13) * 1.1;
      const y = (k / 12) * H + rnd(k, v, 14) * 12;
      g.beginPath(); g.moveTo(-4, y); g.bezierCurveTo(W * 0.25, y + 26 * (rnd(k, v, 15) - 0.3), W * 0.6, y - 20 * rnd(k, v, 16), W + 4, y + 22 * (rnd(k, v, 17) - 0.4)); g.stroke();
    }
    g.globalAlpha = 1;
  },
  brick(g, W, H, p, v) {
    box(g, mix(p.d, '#000000', 0.25), 0, 0, W, H);
    const bh = 9, bw = 19;
    for (let r = 0, y = 0; y < H; r++, y += bh) for (let c = -1; c * bw < W + bw; c++) {
      const x = c * bw + (r % 2) * (bw / 2), t = rnd(r, c, 18 + v);
      g.fillStyle = mix(p.c, t > 0.5 ? p.l : p.d, Math.abs(t - 0.5) * 0.9);
      g.fillRect(x + 0.7, y + 0.7, bw - 1.4, bh - 1.4);
      box(g, 'rgba(255,240,250,0.16)', x + 0.7, y + 0.7, bw - 1.4, 1); box(g, `${INK}0.26)`, x + 0.7, y + bh - 1.8, bw - 1.4, 1.1);
    }
    if (p.square) for (const x of [0, W - 7]) for (let y = 0, k = 0; y < H; y += 18, k++) { box(g, mix(p.l, p.c, 0.45), x, y + 1, 7 + (k % 2 ? 0 : 0), 15); bevel(g, x, y + 1, 7, 15, 0.22, 0.4); }   // 角の石
    grain(g, W, H, Math.round((W * H) / 80), 11 + v, 0.09, 0.14);
  },
  timber(g, W, H, p, v) {
    box(g, p.c, 0, 0, W, H);
    for (let k = 0; k < W / 1.7; k++) {
      const x = k * 1.7, t = rnd(k, v, 19);
      g.strokeStyle = t > 0.6 ? p.l : p.d; g.globalAlpha = 0.12 + t * 0.3; g.lineWidth = 0.6 + rnd(k, v, 20);
      g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 2.4 * (rnd(k, v, 21) - 0.5) * 2, H * 0.33, x - 2.2, H * 0.66, x + 2 * (rnd(k, v, 22) - 0.5), H); g.stroke();
    }
    g.globalAlpha = 1;
    for (let k = 0; k < 3; k++) { const x = (0.2 + 0.6 * rnd(k, v, 23)) * W, y = (0.12 + 0.76 * rnd(k, v, 24)) * H; for (let q = 3; q >= 0; q--) { g.strokeStyle = q % 2 ? p.l : p.d; g.globalAlpha = 0.5; g.lineWidth = 0.9; g.beginPath(); g.ellipse(x, y, 1.2 + q * 1.3, 2.4 + q * 2.4, 0, 0, Math.PI * 2); g.stroke(); } }
    g.globalAlpha = 1;
    if (p.square) { fade(g, 0, 0, W, H, 'rgba(255,240,220,0.06)', `${INK}0.1)`); box(g, 'rgba(255,238,214,0.34)', 0, 0, 1.6, H); box(g, `${INK}0.34)`, W - 1.8, 0, 1.8, H); }   // 角の面取り
  },
  lacquer(g, W, H, p) {
    box(g, p.c, 0, 0, W, H);
    for (const [x, a] of [[0.2, 0.2], [0.55, 0.12], [0.82, 0.16]]) { const gr = g.createLinearGradient((x - 0.09) * W, 0, (x + 0.09) * W, 0); gr.addColorStop(0, 'rgba(255,220,210,0)'); gr.addColorStop(0.5, `rgba(255,220,210,${a})`); gr.addColorStop(1, 'rgba(255,220,210,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    box(g, '#1b1318', 0, H - 24, W, 24); box(g, 'rgba(255,220,230,0.2)', 0, H - 24, W, 1.4);   // 根巻き
    for (const y of [H - 28, 20]) { box(g, p.a, 0, y, W, 4); box(g, 'rgba(255,250,220,0.6)', 0, y, W, 1); box(g, `${INK}0.4)`, 0, y + 3.2, W, 1); }
  },
  concrete(g, W, H, p, v) {
    box(g, p.c, 0, 0, W, H);
    for (let y = 0, k = 0; y < H; y += 43, k++) { g.globalAlpha = 0.18; box(g, rnd(k, v, 25) > 0.5 ? p.l : p.d, 0, y, W, 43); g.globalAlpha = 1; box(g, `${INK}0.28)`, 0, y, W, 1.2); box(g, 'rgba(255,255,255,0.18)', 0, y + 1.2, W, 1); for (let x = W * 0.16; x < W; x += W * (p.square ? 0.68 : 0.25)) { g.fillStyle = `${INK}0.36)`; g.beginPath(); g.arc(x, y + 21, 1.7, 0, Math.PI * 2); g.fill(); } }
    for (let k = 0; k < 6; k++) { const x = rnd(k, v, 26) * W, y = rnd(k, v, 27) * H * 0.5; fade(g, x, y, 2 + 5 * rnd(k, v, 28), 30 + 50 * rnd(k, v, 29), `${INK}0.16)`, `${INK}0)`); }
    grain(g, W, H, Math.round((W * H) / 60), 77 + v, 0.08, 0.1);
  },
  tile(g, W, H, p, v) {
    box(g, p.d, 0, 0, W, H);
    const n = Math.max(2, Math.round(W / 9)), w = W / n, m = Math.round(H / 9), th = H / m;
    for (let r = 0; r < m; r++) for (let c = 0; c < n; c++) {
      const t = rnd(r, c, 30 + v), band = r === 2 || r === m - 3;
      g.fillStyle = band ? (c % 2 ? p.a : mix(p.a, p.l, 0.5)) : mix(p.c, t > 0.5 ? p.l : p.d, Math.abs(t - 0.5) * 0.6);
      g.fillRect(c * w + 0.6, r * th + 0.6, w - 1.2, th - 1.2);
      box(g, 'rgba(255,255,255,0.4)', c * w + 1.2, r * th + 1.1, w * 0.5, 1.1);
    }
  },
  iron(g, W, H, p, v) {
    box(g, p.c, 0, 0, W, H);
    fade(g, 0, 0, W, H, 'rgba(255,255,255,0.1)', `${INK}0.24)`);
    for (let y = 10; y < H; y += 38) { box(g, p.d, 0, y, W, 7); box(g, 'rgba(255,255,255,0.3)', 0, y, W, 1.1); box(g, `${INK}0.4)`, 0, y + 6, W, 1.2); for (let x = 3; x < W; x += 9) { g.fillStyle = p.l; g.beginPath(); g.arc(x, y + 3.6, 1.5, 0, Math.PI * 2); g.fill(); } }
    if (p.square) { box(g, `${INK}0.3)`, W * 0.3, 0, 1.4, H); box(g, 'rgba(255,255,255,0.24)', W * 0.3 + 1.4, 0, 1, H); box(g, `${INK}0.3)`, W * 0.7, 0, 1.4, H); }
    grain(g, W, H, Math.round((W * H) / 110), 91 + v, 0.1, 0.12);
  },
  bark(g, W, H, p, v) {
    box(g, p.c, 0, 0, W, H);
    for (let k = 0; k < W / 4; k++) {
      const x = k * 4 + rnd(k, v, 31) * 3;
      for (const [dx, col, a, lw] of [[0, p.d, 0.75, 2.2], [2, p.l, 0.42, 1]]) { g.strokeStyle = col; g.globalAlpha = a; g.lineWidth = lw; g.beginPath(); g.moveTo(x + dx, 0); for (let y = 0; y <= H; y += 14) g.lineTo(x + dx + 2.6 * Math.sin(y * 0.09 + k * 1.7) + 2 * (rnd(k, y, 32) - 0.5), y); g.stroke(); }
    }
    g.globalAlpha = 1;
    for (let k = 0; k < 14; k++) { g.fillStyle = p.a; g.globalAlpha = 0.24 + rnd(k, v, 33) * 0.3; g.beginPath(); g.ellipse(rnd(k, v, 34) * W, H * (0.5 + 0.5 * rnd(k, v, 35)), 5 + 7 * rnd(k, v, 36), 3 + 5 * rnd(k, v, 37), 0, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
  },
  /** 黒い塔に、縦のネオン管 */
  neon(g, W, H, p) {
    box(g, p.c, 0, 0, W, H); fade(g, 0, 0, W, H, 'rgba(255,160,230,0.12)', `${INK}0.3)`);
    for (const k of p.square ? [0.24, 0.76] : [0.1, 0.35, 0.6, 0.85]) {
      const x = k * W;
      const gr = g.createLinearGradient(x - 7, 0, x + 7, 0); gr.addColorStop(0, 'rgba(255,80,190,0)'); gr.addColorStop(0.5, 'rgba(255,80,190,0.6)'); gr.addColorStop(1, 'rgba(255,80,190,0)');
      g.fillStyle = gr; g.fillRect(x - 7, 8, 14, H - 16);
      box(g, '#ff6fcf', x - 1.7, 10, 3.4, H - 20); box(g, '#fff0fa', x - 0.7, 11, 1.4, H - 22);
    }
    g.fillStyle = p.a; for (const y of [0.3, 0.5, 0.7]) smallHeart(g, W * 0.5, H * y, 4.4);
  },
  chrome(g, W, H, p) {
    const n = 4; for (let k = 0; k < n; k++) { const gr = g.createLinearGradient((k / n) * W, 0, ((k + 1) / n) * W, 0); gr.addColorStop(0, p.c); gr.addColorStop(0.22, p.l); gr.addColorStop(0.4, p.c); gr.addColorStop(0.62, p.d); gr.addColorStop(0.84, mix(p.c, PINK, 0.35)); gr.addColorStop(1, p.c); g.fillStyle = gr; g.fillRect((k / n) * W, 0, W / n + 0.5, H); }
    fade(g, 0, H * 0.55, W, H * 0.45, 'rgba(70,30,90,0)', 'rgba(70,30,90,0.4)');
    for (const y of [H * 0.2, H * 0.8]) { box(g, 'rgba(255,255,255,0.75)', 0, y, W, 1.2); box(g, `${INK}0.35)`, 0, y + 1.2, W, 2); }
  },
  velvet(g, W, H, p) {
    const n = p.square ? 4 : 12;
    for (let k = 0; k < n; k++) { const gr = g.createLinearGradient((k / n) * W, 0, ((k + 1) / n) * W, 0); gr.addColorStop(0, p.d); gr.addColorStop(0.4, p.c); gr.addColorStop(0.56, p.l); gr.addColorStop(0.7, p.c); gr.addColorStop(1, p.d); g.fillStyle = gr; g.fillRect((k / n) * W, 0, W / n + 0.5, H); }
    g.strokeStyle = p.a; g.lineWidth = 3.4;   // 金の紐を、ぐるぐる巻いて
    for (let k = -1; k < 5; k++) { const y = (k / 4) * H; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y + H / 4); g.stroke(); }
    g.strokeStyle = 'rgba(255,250,214,0.6)'; g.lineWidth = 1; for (let k = -1; k < 5; k++) { const y = (k / 4) * H - 1; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y + H / 4); g.stroke(); }
  },
  /** ねじれた柱：帯が斜めに上る */
  spiral(g, W, H, p) {
    box(g, p.c, 0, 0, W, H);
    const pitch = 44, n = Math.ceil(H / pitch) + 2;
    for (let k = -1; k < n; k++) {
      const y = k * pitch;
      const q = (a, b, col, al) => { g.fillStyle = col; g.globalAlpha = al; g.beginPath(); g.moveTo(0, y + a); g.lineTo(W, y + a + pitch); g.lineTo(W, y + b + pitch); g.lineTo(0, y + b); g.fill(); g.globalAlpha = 1; };
      q(0, 9, p.l, 0.75); q(9, 18, p.l, 0.28); q(26, 38, p.d, 0.5); q(38, 44, p.d, 0.8); q(-1.6, 1, p.a, 0.95);
      g.fillStyle = 'rgba(255,246,252,0.85)'; for (let m = 0; m < 5; m++) smallHeart(g, ((m + 0.5) / 5) * W, y + 20 + ((m + 0.5) / 5) * pitch, 3.4);
    }
  },
  /** ガラスの筒：桃色の液と泡、上下は金属の輪 */
  glass(g, W, H, p, v) {
    fade(g, 0, 0, W, H, p.l, p.c); fade(g, 0, H * 0.5, W, H * 0.5, 'rgba(120,20,90,0)', 'rgba(120,20,90,0.42)');
    for (let k = 0; k < 34; k++) { const x = rnd(k, v, 38) * W, y = rnd(k, v, 39) * H, r = 1 + 2.6 * rnd(k, v, 40); g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 0.8; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fill(); }
    for (let k = 0; k < 4; k++) { const x = ((k + 0.2) / 4) * W; box(g, 'rgba(255,255,255,0.42)', x, 0, 3, H); box(g, 'rgba(255,255,255,0.2)', x + 5, 0, 1.4, H); }
    for (const [y, hh] of [[0, 15], [H * 0.5 - 4, 8], [H - 18, 18]]) { box(g, p.b, 0, y, W, hh); box(g, 'rgba(255,255,255,0.42)', 0, y, W, 1.6); box(g, `${INK}0.4)`, 0, y + hh - 2, W, 2); for (let x = 4; x < W; x += 10) { g.fillStyle = p.a; g.beginPath(); g.arc(x, y + hh / 2, 1.4, 0, Math.PI * 2); g.fill(); } }
  }
};

// ---------------- 胴の上に重ねるもの ----------------
const leaf = (g, x, y, r, a, col) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(0, -r); g.quadraticCurveTo(r * 0.9, -r * 0.2, 0, r); g.quadraticCurveTo(-r * 0.9, -r * 0.2, 0, -r); g.fill(); g.restore(); };
const rose = (g, x, y, r, col) => { g.fillStyle = mix(col, '#5a0a30', 0.4); g.beginPath(); g.arc(x, y + 0.6, r, 0, Math.PI * 2); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(x, y, r * 0.9, 0, Math.PI * 2); g.fill(); g.fillStyle = mix(col, '#ffffff', 0.55); g.beginPath(); g.arc(x - r * 0.25, y - r * 0.25, r * 0.4, 0, Math.PI * 2); g.fill(); };
const OVERS = {
  ivy(g, W, H, p, v) {
    const G = p.leaf ?? '#6f9a50';
    for (let s = 0; s < 3; s++) {
      let x = rnd(s, v, 41) * W; const top = H * (0.15 + 0.55 * rnd(s, v, 42));
      g.strokeStyle = '#33441f'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, H);
      const pts = [];
      for (let y = H; y > top; y -= 7) { x += 6 * (rnd(s, y, 43) - 0.5); g.lineTo(x, y); pts.push([x, y]); }
      g.stroke();
      pts.forEach(([a, b], k) => { for (const d of [-1, 1]) leaf(g, a + d * 4, b, 4.4, d * 0.9 + rnd(k, s, 44), k % 2 ? G : mix(G, '#1c3010', 0.4)); });
    }
  },
  vine(g, W, H, p, v) { OVERS.ivy(g, W, H, p, v); for (let k = 0; k < 13; k++) rose(g, rnd(k, v, 45) * W, H * (0.1 + 0.86 * rnd(k, v, 46)), 2.8 + 1.6 * rnd(k, v, 47), k % 4 ? p.a : '#fff0f6'); },
  hearts(g, W, H, p) { for (const y of [H * 0.24]) { box(g, mix(p.c, p.d, 0.5), 0, y - 7, W, 14); box(g, p.l, 0, y - 7, W, 1.3); box(g, `${INK}0.4)`, 0, y + 6, W, 1.3); const n = Math.max(2, Math.round(W / 13)); g.fillStyle = PINK; for (let k = 0; k < n; k++) smallHeart(g, ((k + 0.5) / n) * W, y + 0.6, 4); } },
  gold(g, W, H, p) { for (const [y, t] of [[H * 0.1, 4], [H * 0.87, 6]]) { box(g, p.a, 0, y, W, t); box(g, 'rgba(255,252,226,0.75)', 0, y, W, 1.1); box(g, `${INK}0.45)`, 0, y + t, W, 1.2); } },
  rope(g, W, H, p) { const y = H * 0.4; for (let r = 0; r < 3; r++) { box(g, mix(p.a, '#5a4020', 0.2), 0, y + r * 4.4, W, 4.2); for (let x = -4; x < W; x += 4.5) { g.strokeStyle = 'rgba(90,60,24,0.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y + r * 4.4 + 4); g.lineTo(x + 3.4, y + r * 4.4); g.stroke(); } } },
  chain(g, W, H) { for (let k = -1; k < 3; k++) for (let x = 0, q = 0; x < W + 6; x += 6, q++) { const y = H * 0.2 + k * 52 + x * (52 / W); g.strokeStyle = q % 2 ? '#c4bcd6' : '#7a7190'; g.lineWidth = 1.8; g.beginPath(); g.ellipse(x, y, 4, q % 2 ? 1.5 : 2.7, 0.5, 0, Math.PI * 2); g.stroke(); } },
  poster(g, W, H, p, v) {
    const n = p.square ? 1 : 4;
    for (let k = 0; k < n; k++) {
      const w = Math.min(24, (W / n) * 0.8), x = ((k + 0.5) / n) * W - w / 2, y = H * (0.3 + 0.12 * rnd(k, v, 48)), hh = 36;
      const col = ['#e0508f', '#7a4fd0', '#e8a04a', '#46a6b8'][Math.floor(rnd(k, v, 49) * 4)];
      box(g, `${INK}0.35)`, x + 1.5, y + 1.5, w, hh); box(g, '#f6e8ee', x, y, w, hh); box(g, col, x + 1.6, y + 1.6, w - 3.2, hh - 11);
      g.fillStyle = '#fff2f8'; smallHeart(g, x + w / 2, y + hh * 0.34, w * 0.23); box(g, mix(col, '#000000', 0.3), x + 3, y + hh - 7, w - 6, 1.6); box(g, `${INK}0.4)`, x + 3, y + hh - 4, w - 11, 1.4);
    }
  },
  stain(g, W, H, p, v) { for (let k = 0; k < 7; k++) fade(g, rnd(k, v, 50) * W, H * 0.2 * rnd(k, v, 51), 2 + 3 * rnd(k, v, 52), H * 0.7, 'rgba(120,70,36,0.34)', 'rgba(120,70,36,0)'); fade(g, 0, H - 26, W, 26, 'rgba(30,60,60,0)', 'rgba(24,44,50,0.5)'); },
  rust(g, W, H, p, v) { for (let k = 0; k < 16; k++) { g.fillStyle = rnd(k, v, 53) > 0.5 ? p.a : p.d; g.globalAlpha = 0.45; g.beginPath(); g.ellipse(rnd(k, v, 54) * W, rnd(k, v, 55) * H, 3 + 4 * rnd(k, v, 56), 4 + 9 * rnd(k, v, 57), 0, 0, Math.PI * 2); g.fill(); } g.globalAlpha = 1; },
  stripe(g, W, H, p) { for (let y = H * 0.72; y < H - 8; y += 1e9) { box(g, p.a, 0, y, W, 9); box(g, 'rgba(255,255,255,0.4)', 0, y, W, 1.4); box(g, `${INK}0.2)`, 0, y + 8, W, 1.2); } box(g, p.a, 0, H * 0.66, W, 2.4); },
  ribbon(g, W, H, p) { g.fillStyle = PINK; for (const k of [0.25, 0.75]) smallHeart(g, W * k, H * 0.3, 6); void p; },
  pad(g, W, H, p) { const y = H * 0.45; box(g, p.b, 0, y, W, H - y); fade(g, 0, y, W, H - y, 'rgba(255,255,255,0.2)', `${INK}0.24)`); for (let k = 1; k < 4; k++) box(g, `${INK}0.24)`, 0, y + ((H - y) * k) / 4, W, 1.4); g.fillStyle = '#fff0f7'; smallHeart(g, W / 2, y + 17, 5); }
};

/** 胴の絵。st：COLUMN_STYLES の 1 つ（id つき）／v：模様の種類 */
export function shaftArt(st, v) {
  const square = st.form === 'square';
  const W = square ? st.r * 2 : Math.max(48, Math.round(st.r * Math.PI * 2)), H = st.H;
  const p = { ...st, b: st.b ?? st.l, square };
  return sheet(`col:${st.id}:${v}`, W, H, (g) => {
    (MATS[st.mat] ?? MATS.drum)(g, W, H, p, v);
    for (const o of st.over ?? []) OVERS[o]?.(g, W, H, p, v);
    fade(g, 0, 0, W, 16, `${INK}0.34)`, `${INK}0)`);   // 柱頭の影
    fade(g, 0, H * 0.7, W, H * 0.3, `${INK}0)`, `${INK}0.26)`);   // 下ほど暗い
  });
}
/** 柱頭の上の面（面取りと、ハートの彫り） */
export const lidArt = (st) => sheet(`collid:${st.id}`, 40, 40, (g) => {
  const b = st.b ?? st.l;
  box(g, b, 0, 0, 40, 40); fade(g, 0, 0, 40, 40, 'rgba(255,255,255,0.22)', 'rgba(20,0,30,0.12)');
  bevel(g, 0, 0, 40, 40, 0.5, 0.4); bevel(g, 5, 5, 30, 30, 0.3, 0.3);
  g.fillStyle = `${INK}0.3)`; smallHeart(g, 20.6, 21.4, 8); g.fillStyle = mix(b, PINK, 0.4); smallHeart(g, 20, 20.4, 7.4);
});
/** 柱の足もとの、床の影 */
export const footShade = () => art('colshade', 64, 64, (g) => { const r = g.createRadialGradient(32, 32, 6, 32, 32, 31); r.addColorStop(0, 'rgba(10,2,18,0.72)'); r.addColorStop(0.45, 'rgba(10,2,18,0.42)'); r.addColorStop(1, 'rgba(10,2,18,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
/** 大木の枝葉（画面に向けて貼る。まわりの木と同じ、丸い葉のかたまり） */
export const crownArt = (v) => sheet(`colcrown:${v}`, 190, 130, (g) => {
  const cols = [['#2f5a2c', '#4f8a3c', '#79b254'], ['#2c5236', '#48804a', '#74aa62']][v % 2];
  const blobs = [[44, 74, 34], [92, 88, 36], [146, 76, 34], [66, 46, 34], [122, 44, 36], [95, 60, 38]];
  for (const [x, y, r] of blobs) { g.fillStyle = cols[0]; g.beginPath(); g.arc(x, y + 4, r, 0, Math.PI * 2); g.fill(); }
  for (const [x, y, r] of blobs) { g.fillStyle = cols[1]; g.beginPath(); g.arc(x, y, r * 0.93, 0, Math.PI * 2); g.fill(); }
  for (const [x, y, r] of blobs) { g.fillStyle = cols[2]; g.globalAlpha = 0.75; g.beginPath(); g.ellipse(x - r * 0.2, y - r * 0.34, r * 0.56, r * 0.4, -0.3, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
  for (let k = 0; k < 46; k++) { const b = blobs[k % 6], a = rnd(k, v, 90) * 6.28, d = rnd(k, v, 91) * b[2] * 0.8; leaf(g, b[0] + Math.cos(a) * d, b[1] + Math.sin(a) * d, 3.6, a, k % 5 === 0 ? '#ff9fca' : k % 2 ? '#8cc766' : cols[0]); }
});
/** 灯りのにじみ */
export const glowArt = (rgb) => art(`colglow:${rgb}`, 64, 64, (g) => { const r = g.createRadialGradient(32, 32, 1, 32, 32, 31); r.addColorStop(0, `rgba(255,250,240,0.95)`); r.addColorStop(0.16, `rgba(${rgb},0.75)`); r.addColorStop(0.5, `rgba(${rgb},0.22)`); r.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });

// ---------------- 柱のあいだに渡すもの（W：柱のまん中からまん中まで・H：高さ） ----------------
/** 石のアーチ：丸・とがり。積んだくさび石と、まん中のハートのかなめ石 */
function archPath(g, W, H, r, point, y0 = 10) {   // 下のすき間（透ける所）の形
  const a = r, b = W - r;
  g.beginPath(); g.moveTo(a, H + 1);
  if (point) { g.quadraticCurveTo(a, H * 0.42 + y0 * 0.4, W / 2, y0); g.quadraticCurveTo(b, H * 0.42 + y0 * 0.4, b, H + 1); }
  else g.bezierCurveTo(a, y0 - (H - y0) * 0.33, b, y0 - (H - y0) * 0.33, b, H + 1);
  g.closePath();
}
function cutArch(g, W, H, r, point, y0) { g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; archPath(g, W, H, r, point, y0); g.fill(); g.restore(); }
const catenary = (W, H, sag, x) => H * 0 + sag * 4 * (x / W) * (1 - x / W);
const LINKS = {
  arch(g, W, H, p, L, v) {
    const b = p.b;
    box(g, p.c, 0, 0, W, H);
    if (L.wood) { for (let y = 0; y < H; y += 3) { g.globalAlpha = 0.24; box(g, y % 6 ? p.l : p.d, 0, y, W, 1.4); } g.globalAlpha = 1; } else for (let r = 0, y = 0; y < H; y += 13, r++) for (let x = -(r % 2) * 13; x < W; x += 26) { const t = rnd(r, x, 60 + v); g.globalAlpha = 0.3; box(g, t > 0.5 ? p.l : p.d, x + 0.7, y + 0.7, 24.6, 11.6); g.globalAlpha = 1; box(g, `${INK}0.3)`, x, y, 1.1, 13); box(g, `${INK}0.3)`, x, y, 26, 1.1); }
    const y0 = 13;
    g.save(); g.lineWidth = 17; g.strokeStyle = mix(b, p.d, 0.18); archPath(g, W, H, p.r, L.kind === 'point', y0); g.stroke();
    g.lineWidth = 17; g.strokeStyle = `${INK}0.4)`; g.setLineDash([1.2, 11]); g.stroke(); g.setLineDash([]);
    g.restore();
    g.save(); archPath(g, W, H, p.r, L.kind === 'point', y0); g.lineWidth = 2.6; g.strokeStyle = L.gold ? p.a : p.l; g.stroke(); g.restore();
    cutArch(g, W, H, p.r, L.kind === 'point', y0);
    if (L.open) {   // 三角の所の、小さな丸い抜き（2026-12-31：前は大きく低い所にあって、アーチの脚に空いた穴に見えた）
      const at = [0.06, 0.94].map((s) => [W * s, H * 0.3]), R = Math.min(W * 0.034, H * 0.1, 7);
      g.save(); g.lineWidth = 3; g.strokeStyle = mix(b, p.d, 0.35); for (const [x, y] of at) { g.beginPath(); g.arc(x, y, R + 1.6, 0, Math.PI * 2); g.stroke(); }
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; for (const [x, y] of at) { g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill(); } g.restore();
    }
    box(g, L.gold ? p.a : b, 0, 0, W, 6); box(g, 'rgba(255,255,255,0.42)', 0, 0, W, 1.4); box(g, `${INK}0.44)`, 0, 6, W, 2);
    g.fillStyle = mix(b, '#ffffff', 0.12); g.beginPath(); g.moveTo(W / 2 - 9, 1); g.lineTo(W / 2 + 9, 1); g.lineTo(W / 2 + 6, y0 + 5); g.lineTo(W / 2 - 6, y0 + 5); g.fill();
    g.strokeStyle = `${INK}0.45)`; g.lineWidth = 1; g.stroke(); g.fillStyle = PINK; smallHeart(g, W / 2, 9.4, 4.6);
    if (L.ivy) for (let k = 0; k < W / 9; k++) { const x = rnd(k, v, 61) * W, d = 8 + 16 * rnd(k, v, 62); g.strokeStyle = '#3a5024'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 1, d); g.stroke(); for (let y = 2; y < d; y += 4.4) leaf(g, x + (y % 2 ? 2.4 : -2.4), y, 3.6, y, y % 3 ? '#7fae5a' : '#4c7434'); }
  },
  point(g, W, H, p, L, v) {
    LINKS.arch(g, W, H, p, L, v);
    g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; for (const s of [0.11, 0.89]) { g.beginPath(); for (let q = 0; q < 3; q++) { const a = q * 2.094 - 1.57; g.moveTo(W * s, H * 0.4); g.arc(W * s + 3.4 * Math.cos(a), H * 0.4 + 3.4 * Math.sin(a), 3.6, 0, Math.PI * 2); } g.fill(); } g.restore();
  },
  /** 梁：太い横木と、両わきの方杖 */
  beam(g, W, H, p, L) {
    const t = L.flat ? H : 15;
    if (!L.flat) for (const s of [0, 1]) { g.save(); if (s) { g.translate(W, 0); g.scale(-1, 1); } g.strokeStyle = p.d; g.lineWidth = 9; g.beginPath(); g.moveTo(p.r - 2, H); g.quadraticCurveTo(p.r + 4, t + 6, p.r + H - 8, t - 2); g.stroke(); g.strokeStyle = p.c; g.lineWidth = 6.4; g.stroke(); g.strokeStyle = 'rgba(255,240,220,0.3)'; g.lineWidth = 1.2; g.stroke(); g.restore(); }
    box(g, p.c, 0, 0, W, t);
    if (L.iron) { box(g, p.d, 0, t * 0.3, W, t * 0.4); for (let x = 6; x < W; x += 13) { g.fillStyle = p.a; g.beginPath(); g.arc(x, 2.8, 1.6, 0, Math.PI * 2); g.arc(x, t - 2.8, 1.6, 0, Math.PI * 2); g.fill(); } } else if (L.flat) { grain(g, W, t, W, 7, 0.08, 0.08); for (let x = 32; x < W; x += 64) box(g, `${INK}0.18)`, x, 0, 1.2, t); } else for (let k = 0; k < 6; k++) { g.globalAlpha = 0.3; box(g, k % 2 ? p.l : p.d, 0, 2 + k * 2.2, W, 0.9); g.globalAlpha = 1; }
    box(g, 'rgba(255,246,236,0.42)', 0, 0, W, 1.6); box(g, `${INK}0.5)`, 0, t - 2, W, 2);
    if (!L.flat) { g.fillStyle = p.a; smallHeart(g, W / 2, t / 2 + 0.5, 4.6); }
  },
  /** 鉄骨：上下の弦材と斜めの材。lit：照明と桃色の灯り */
  truss(g, W, H, p, L) {
    const t = L.thin ? 3.4 : 5, y1 = H - (L.lit ? 13 : t);
    const n = Math.max(2, Math.round(W / (y1 * 1.1)));
    const bar = (x0, y0, x2, y2, w) => { g.strokeStyle = p.d; g.lineWidth = w + 1.6; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x2, y2); g.stroke(); g.strokeStyle = p.c; g.lineWidth = w; g.stroke(); g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(x0, y0 - w * 0.3); g.lineTo(x2, y2 - w * 0.3); g.stroke(); };
    for (let k = 0; k < n; k++) { const a = (k / n) * W, b = ((k + 1) / n) * W, m = (a + b) / 2; bar(a, y1, m, t, t * 0.6); bar(m, t, b, y1, t * 0.6); }
    bar(0, t / 2 + 0.8, W, t / 2 + 0.8, t); bar(0, y1, W, y1, t);
    if (L.lit) for (let k = 0; k < Math.max(2, Math.round(W / 60)); k++) { const x = ((k + 0.5) / Math.max(2, Math.round(W / 60))) * W; box(g, '#1a1024', x - 5, y1 + 2, 10, 7); g.fillStyle = '#ffd2f2'; g.beginPath(); g.ellipse(x, y1 + 9.4, 5, 2.6, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(255,110,210,0.55)'; g.beginPath(); g.ellipse(x, y1 + 9.4, 9, 4, 0, 0, Math.PI * 2); g.fill(); }
  },
  /** 綱と、下がる灯り */
  rope(g, W, H, p) {
    g.strokeStyle = '#5a4020'; g.lineWidth = 3; const c = (o) => { g.beginPath(); for (let x = 0; x <= W; x += 4) g.lineTo(x, 2 + o + catenary(W, H, H * 0.5, x)); };
    c(0); g.stroke(); g.strokeStyle = p.a; g.lineWidth = 1.8; c(-0.4); g.stroke();
    const n = Math.max(1, Math.round(W / 58)); for (let k = 0; k < n; k++) { const x = ((k + 0.5) / n) * W, y = 2 + catenary(W, H, H * 0.5, x); lantern(g, x, y + 2, 6.6); }
  },
  garland(g, W, H, p) {
    const n = Math.max(1, Math.round(W / 300)), w = W / n;
    for (let s = 0; s < n; s++) for (let x = 0; x <= w; x += 3.2) { const y = 5 + catenary(w, H, H * 0.62, x); const k = Math.round(x); leaf(g, s * w + x, y + 2.4, 5, x, k % 2 ? '#5c8e44' : '#3d6a30'); leaf(g, s * w + x, y - 2, 4.4, -x, '#7db062'); }
    for (let s = 0; s < n; s++) for (let x = 5; x < w; x += 14) rose(g, s * w + x, 5 + catenary(w, H, H * 0.62, x), 4.2 + 2 * rnd(x, s, 63), rnd(x, s, 64) > 0.3 ? p.a : '#fff2f7');
  },
  /** 垂れ幕：ひだと、金のふち飾り */
  swag(g, W, H, p) {
    const n = Math.max(1, Math.round(W / 120)), w = W / n, col = p.drape ?? '#c23a76', dk = mix(col, '#2a0418', 0.55), lt = mix(col, '#ffd6ea', 0.5);
    box(g, p.b, 0, 0, W, 7); box(g, 'rgba(255,255,255,0.45)', 0, 0, W, 1.4); box(g, `${INK}0.4)`, 0, 6, W, 1.6);
    for (let s = 0; s < n; s++) {
      const x0 = s * w, sag = H * 0.74;
      const edge = (k, x) => 7 + (sag - 6) * k * (0.22 + 0.78 * 4 * (x / w) * (1 - x / w));
      for (let k = 7; k >= 1; k--) { g.beginPath(); g.moveTo(x0 + 2, 6); for (let x = 0; x <= w; x += 4) g.lineTo(x0 + x, edge(k / 7, x)); g.lineTo(x0 + w - 2, 6); g.closePath(); g.fillStyle = k % 2 ? col : dk; g.fill(); g.strokeStyle = lt; g.globalAlpha = 0.4; g.lineWidth = 1; g.stroke(); g.globalAlpha = 1; }
      g.strokeStyle = p.a; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= w; x += 4) g.lineTo(x0 + x, edge(1, x)); g.stroke();
      g.strokeStyle = mix(p.a, '#7a4a10', 0.3); g.lineWidth = 1; for (let x = 3; x < w; x += 3.4) { const y = edge(1, x); g.beginPath(); g.moveTo(x0 + x, y); g.lineTo(x0 + x, y + 5); g.stroke(); }
    }
    for (let s = 0; s <= n; s++) { const x = Math.min(W - 6, Math.max(6, s * w)); g.fillStyle = col; g.beginPath(); g.moveTo(x - 6, 5); g.lineTo(x + 6, 5); g.lineTo(x + 4, H * 0.8); g.lineTo(x - 4, H * 0.8); g.fill(); box(g, lt, x - 1.4, 6, 1.6, H * 0.7); box(g, p.a, x - 4.6, H * 0.8 - 2, 9.2, 4); g.fillStyle = p.a; smallHeart(g, x, 9, 5.4); }
  },
  vine(g, W, H, p, L, v) {
    for (let s = 0; s < 3; s++) {
      const sag = H * (0.2 + 0.18 * s); g.strokeStyle = s ? '#4a3a22' : p.d; g.lineWidth = 5 - s * 1.2; g.beginPath(); for (let x = 0; x <= W; x += 5) g.lineTo(x, 5 + catenary(W, H, sag, x) + 2.4 * Math.sin(x * 0.09 + s * 2)); g.stroke();
      for (let x = 2; x < W; x += 6) leaf(g, x, 5 + catenary(W, H, sag, x) + 4 * (rnd(x, s, 65) - 0.3), 5.4, x + s, rnd(x, s, 66) > 0.4 ? p.a : mix(p.a, '#16280c', 0.4));
    }
    for (let k = 0; k < W / 16; k++) { const x = rnd(k, v, 67) * W, y0 = 6 + catenary(W, H, H * 0.4, x), d = (H - y0) * (0.4 + 0.6 * rnd(k, v, 68)); g.strokeStyle = '#4c6a30'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(x, y0); g.lineTo(x + 2, y0 + d); g.stroke(); for (let y = y0; y < y0 + d; y += 5) leaf(g, x + (y % 2 > 1 ? 2.6 : -2.4), y, 3.8, y, k % 2 ? p.a : '#8fbf66'); if (k % 3 === 0) rose(g, x + 2, y0 + d, 3.6, '#ffa6cf'); }
  },
  /** 配管：太い管と細い管、つぎ手 */
  pipe(g, W, H, p, L) {
    const tube = (y, t, c) => { const gr = g.createLinearGradient(0, y, 0, y + t); gr.addColorStop(0, mix(c, '#ffffff', 0.25)); gr.addColorStop(0.3, mix(c, '#ffffff', 0.45)); gr.addColorStop(0.6, c); gr.addColorStop(1, mix(c, '#0a0014', 0.6)); g.fillStyle = gr; g.fillRect(0, y, W, t); };
    tube(1, 14, L.glow ? '#ff86c8' : p.b ?? p.c); tube(18, 7, p.a);
    for (let x = 14; x < W; x += 46) { box(g, mix(p.d, p.c, 0.4), x, 0, 7, 16); box(g, 'rgba(255,255,255,0.4)', x, 0, 1.4, 16); box(g, `${INK}0.4)`, x + 6, 0, 1.4, 16); box(g, p.d, x + 1, 17, 5, 9); }
    if (H > 30) for (const x of [W * 0.3, W * 0.72]) { g.strokeStyle = p.d; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 25); g.lineTo(x, H - 6); g.stroke(); g.fillStyle = L.glow ? '#ff9fd6' : p.a; g.beginPath(); g.arc(x, H - 5, 4, 0, Math.PI * 2); g.fill(); g.strokeStyle = `${INK}0.4)`; g.lineWidth = 1; g.stroke(); }
  },
  /** 鳥居：反った笠木と貫 */
  torii(g, W, H, p) {
    g.fillStyle = '#1d1418'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(W / 2, 9, W, 0); g.lineTo(W, 6); g.quadraticCurveTo(W / 2, 14, 0, 6); g.fill();
    g.fillStyle = p.c; g.beginPath(); g.moveTo(0, 6); g.quadraticCurveTo(W / 2, 14, W, 6); g.lineTo(W, 14); g.quadraticCurveTo(W / 2, 21, 0, 14); g.fill(); box(g, 'rgba(255,220,210,0.35)', 0, 9, W, 1.2);
    box(g, p.c, 0, H - 11, W, 8); box(g, 'rgba(255,220,210,0.4)', 0, H - 11, W, 1.3); box(g, `${INK}0.4)`, 0, H - 4.4, W, 1.6);
    box(g, p.d, W / 2 - 8, 13, 16, H - 21); box(g, p.a === '#1d1418' ? '#e9bd57' : p.a, W / 2 - 6, 14.6, 12, H - 24); g.fillStyle = '#c0306a'; smallHeart(g, W / 2, 13 + (H - 21) / 2, 4);
  },
  nuki(g, W, H, p, L) {
    for (const [y, t] of [[0, 11], [H - 12, 8]]) { box(g, p.c, 0, y, W, t); box(g, 'rgba(255,220,210,0.4)', 0, y, W, 1.4); box(g, `${INK}0.42)`, 0, y + t - 1.8, W, 1.8); }
    for (let x = W / 6; x < W; x += W / 3) { box(g, p.d, x - 4, 11, 8, H - 23); box(g, p.a, x - 2.6, 12, 5.2, H - 25); }   // 束
    if (L.gold) for (let x = 0; x < W; x += 21) { box(g, p.a, x, 3.4, 9, 4); }
    lantern(g, W / 2, H - 5, 5.6);
  },
  /** 欄間：桟と透かし彫り */
  ranma(g, W, H, p) {
    box(g, p.c, 0, 0, W, 8); box(g, p.c, 0, H - 7, W, 7); for (const y of [0, H - 7]) { box(g, 'rgba(255,244,222,0.45)', 0, y, W, 1.3); box(g, `${INK}0.34)`, 0, y + 6, W, 1.6); }
    for (let x = 4; x < W; x += 7) box(g, mix(p.c, p.d, 0.35), x, 8, 2.2, H - 15);
    const m = W / 2; box(g, mix(p.c, p.l, 0.3), m - 17, 8, 34, H - 15); g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; smallHeart(g, m, H / 2, 7); g.restore(); g.strokeStyle = `${INK}0.4)`; g.strokeRect(m - 17, 8, 34, H - 15);
  },
  /** 軒：瓦の小さな屋根（手前へ下がる） */
  eaves(g, W, H, p) {
    box(g, p.d, 0, H * 0.52, W, 5); for (let x = 5; x < W; x += 12) box(g, mix(p.c, p.l, 0.3), x, H * 0.5, 4, H * 0.24);
    box(g, '#3e4556', 0, 0, W, H * 0.5); for (let x = 0; x < W; x += 11) { const gr = g.createLinearGradient(x, 0, x + 11, 0); gr.addColorStop(0, '#2a2f3d'); gr.addColorStop(0.4, '#727b92'); gr.addColorStop(1, '#343a4a'); g.fillStyle = gr; g.fillRect(x, 0, 11, H * 0.5); g.fillStyle = '#8a93a8'; g.beginPath(); g.arc(x + 5.5, H * 0.5, 4.2, 0, Math.PI); g.fill(); }
    for (let y = 6; y < H * 0.5; y += 6) box(g, `${INK}0.3)`, 0, y, W, 1.2);
  },
  herbs(g, W, H, p, L, v) {
    g.strokeStyle = '#b89c66'; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= W; x += 4) g.lineTo(x, 2 + catenary(W, H, 9, x)); g.stroke();
    for (let x = 9, k = 0; x < W; x += 13, k++) { const y = 2 + catenary(W, H, 9, x), d = 15 + 14 * rnd(k, v, 69), c = ['#88a860', '#a88a4c', '#b46a8c', '#6d9a7c'][k % 4]; for (let q = 0; q < 6; q++) leaf(g, x + (q - 2.5) * 1.5, y + d * 0.6 + q % 2, d * 0.44, (q - 2.5) * 0.16, q % 2 ? c : mix(c, '#20140a', 0.3)); box(g, '#d8c08a', x - 2.6, y + 2, 5.2, 3); }
  },
  laundry(g, W, H, p, L, v) {
    g.strokeStyle = '#d8ccb8'; g.lineWidth = 1.8; g.beginPath(); for (let x = 0; x <= W; x += 4) g.lineTo(x, 2 + catenary(W, H, 7, x)); g.stroke();
    let x = 12; for (let k = 0; x < W - 20; k++) { const w = 20 + 16 * rnd(k, v, 70), d = 24 + (H - 36) * rnd(k, v, 71), y = 3 + catenary(W, H, 7, x + w / 2), c = ['#ffffff', '#ffd3e6', '#e2ecff', '#fff1d6'][k % 4]; const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, c); gr.addColorStop(0.5, mix(c, '#8a86b0', 0.26)); gr.addColorStop(1, c); g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.quadraticCurveTo(x + w + 1.4, y + d * 0.6, x + w - 1, y + d); g.quadraticCurveTo(x + w / 2, y + d + 4, x + 1, y + d); g.closePath(); g.fill(); box(g, 'rgba(120,110,160,0.3)', x, y + 3, w, 1); box(g, '#b98a56', x + 2, y - 2, 2.2, 6); box(g, '#b98a56', x + w - 4, y - 2, 2.2, 6); x += w + 7; }
  },
  pergola(g, W, H, p, L, v) {
    box(g, p.c, 0, 0, W, 10); box(g, 'rgba(255,255,255,0.6)', 0, 0, W, 1.5); box(g, `${INK}0.24)`, 0, 8.4, W, 1.8);
    for (let k = 0; k < W / 10; k++) { const x = rnd(k, v, 72) * W, d = 12 + (H - 16) * rnd(k, v, 73); for (let y = 8; y < d; y += 3.6) { const w = 4.4 * (1 - y / (d + 6)); g.fillStyle = y % 2 > 1 ? '#ff9fcb' : '#d79bf0'; g.beginPath(); g.arc(x + (rnd(k, y, 74) - 0.5) * w * 1.7, y, 2.6, 0, Math.PI * 2); g.fill(); } leaf(g, x, 7, 5, x, '#79ac5c'); }
    for (let x = 2; x < W; x += 8) leaf(g, x, 3 + 3 * rnd(x, v, 75), 5, x, x % 3 > 1 ? '#5f9246' : '#86b868');
  },
  /** 日よけの布：しま模様（手前へ下がる） */
  awning(g, W, H, p) { for (let x = 0, k = 0; x < W; x += 15, k++) { g.fillStyle = k % 2 ? '#ffffff' : p.a; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 15, 0); g.lineTo(x + 15, H - 6); g.arc(x + 7.5, H - 6, 7.5, 0, Math.PI); g.lineTo(x, 0); g.fill(); } fade(g, 0, 0, W, H - 4, 'rgba(255,255,255,0.25)', `${INK}0.16)`); },
  /** ネオンの門：ハートの看板 */
  neonGate(g, W, H, p) {
    LINKS.truss(g, W, 26, p, { thin: true });
    const m = W / 2, y = H * 0.56, s = Math.min(18, W * 0.2);
    for (const [k, c, lw] of [[1, 'rgba(255,60,180,0.3)', 11], [1, 'rgba(255,90,200,0.55)', 6], [1, '#ffb0e4', 2.6]]) { g.strokeStyle = c; g.lineWidth = lw; g.lineJoin = 'round'; g.beginPath(); g.moveTo(m, y + s * k); g.bezierCurveTo(m - s * 1.5, y - s * 0.2, m - s * 0.7, y - s * 1.2, m, y - s * 0.4); g.bezierCurveTo(m + s * 0.7, y - s * 1.2, m + s * 1.5, y - s * 0.2, m, y + s); g.stroke(); }
    for (let x = 8; x < W - 4; x += 14) if (Math.abs(x - m) > s * 1.3) { g.fillStyle = x % 28 < 14 ? '#ff9fdd' : '#9fd8ff'; g.beginPath(); g.arc(x, 29, 2.4, 0, Math.PI * 2); g.fill(); g.globalAlpha = 0.3; g.beginPath(); g.arc(x, 29, 5.4, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
  }
};
function lantern(g, x, y, r) {
  g.fillStyle = 'rgba(255,190,120,0.3)'; g.beginPath(); g.arc(x, y + r, r * 2, 0, Math.PI * 2); g.fill();
  const gr = g.createRadialGradient(x, y + r, 1, x, y + r, r * 1.2); gr.addColorStop(0, '#fff4d8'); gr.addColorStop(1, '#ff8a6a'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y + r, r * 0.86, r, 0, 0, Math.PI * 2); g.fill();
  box(g, '#3a1c18', x - r * 0.5, y - 1, r, 2.4); box(g, '#3a1c18', x - r * 0.5, y + r * 2 - 1.4, r, 2.4); g.fillStyle = '#d2386e'; smallHeart(g, x, y + r, r * 0.42);
}
/** 渡すものの絵（W：まん中からまん中まで） */
export function linkArt(st, W, v) {
  const L = st.link;
  return sheet(`collink:${st.id}:${W}:${v % 3}`, W, L.h, (g) => (LINKS[L.kind] ?? LINKS.beam)(g, W, L.h, { ...st, b: st.b ?? st.l }, L, v % 3));
}
/** 上から見える厚み（綱・花綱など、厚みの無いものは null） */
export const FLAT_LINKS = new Set(['rope', 'garland', 'vine', 'herbs', 'laundry', 'neonGate']);
/** 手前へ下がる屋根になるもの（軒・日よけ） */
export const ROOF_LINKS = new Set(['eaves', 'awning']);
