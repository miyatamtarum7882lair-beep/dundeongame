// File: src/ui/domain/walls.js
// 女の子の蜜室の壁（docs/girl-domains.md）：壁 1 マスぶんの手前の面を、床から上のはしまで 1 枚の絵で描く（はば 64・高さは、そのマップの壁の高さ）
//   WALL[壁](g, W, H, P, v)：v は 0〜3 の変わり（となり同士で、窓・絵・棚がかわる）。上のはしの面（天板）は capOf
//   通れない壁に見えるように：入口・開いた戸・奥へ続く道は描かない（docs/map-look.md）
import { TAU, css, dark, disc, flower, glow, heart, light, line, mix, oval, poly, rect, rnd, round, shape, vgrad } from './kit.js';

const base = (g, W, H, c) => { g.fillStyle = vgrad(g, 0, H, light(c, 0.14), c, dark(c, 0.3)); g.fillRect(0, 0, W, H); };
/** 上のはしと、下のはしの、ふち */
const rails = (g, W, H, trim, foot, top = 10, bot = 14) => { rect(g, 0, 0, W, top, trim); rect(g, 0, 0, W, 2, light(trim, 0.5)); rect(g, 0, top, W, 2, 'rgba(10,2,16,0.4)'); rect(g, 0, H - bot, W, bot, foot); rect(g, 0, H - bot, W, 2, light(foot, 0.35)); };
/** 布のひだ */
const folds = (g, W, y0, y1, c, n, k = 0) => { for (let i = 0; i < n; i++) { const x = (i * W) / n, w = W / n, d = g.createLinearGradient(x, 0, x + w, 0); d.addColorStop(0, dark(c, 0.38)); d.addColorStop(0.4, light(c, 0.22)); d.addColorStop(0.65, c); d.addColorStop(1, dark(c, 0.42)); g.fillStyle = d; g.fillRect(x, y0, w + 0.5, y1 - y0 + (k ? 4 * Math.sin(i * 2 + k) : 0)); } };
/** 上から下がる、半円の飾り布 */
const swags = (g, W, y, r, c, trim, n = 2) => { for (let i = 0; i < n; i++) { const x = ((i + 0.5) * W) / n; g.beginPath(); g.ellipse(x, y, W / n / 2 + 1, r, 0, 0, Math.PI); g.fillStyle = c; g.fill(); g.strokeStyle = trim; g.lineWidth = 3; g.stroke(); } };
const niche = (g, W, H, y, h, c) => { round(g, 7, y, W - 14, h, 5, dark(c, 0.5), light(c, 0.24), 2.5); };
/** 棚と、のせた物 */
function shelves(g, W, H, wood, n, put) {
  rect(g, 0, 0, W, H, dark(wood, 0.55));
  const h = (H - 12) / n;
  for (let r = 0; r < n; r++) { const y = 8 + h * (r + 1); put(r, y - 5, h - 9); rect(g, 0, y - 5, W, 6, light(wood, 0.16)); rect(g, 0, y + 1, W, 3, 'rgba(8,2,12,0.5)'); }
  rect(g, 0, 0, 5, H, wood); rect(g, W - 5, 0, 5, H, dark(wood, 0.25)); rect(g, 0, 0, W, 8, light(wood, 0.24));
}

export const WALL = {
  gold(g, W, H, P, v) {
    base(g, W, H, P.wallCol);
    for (let r = 0, y = 12; y < H - 14; r++, y += 22) for (let i = 0; i < 4; i++) { const x = 3 + i * 15.5 + (r % 2 ? 0 : 1); round(g, x, y, 13.5, 19, 2, mix(P.trim, dark(P.trim, 0.5), 0.2 + 0.5 * rnd(i + v * 4, r)), css(dark(P.trim, 0.7), 0.8), 1.4); rect(g, x + 2, y + 2, 9, 2, 'rgba(255,255,230,0.65)'); }   // 積んだ金の延べ板
    if (v % 2) { niche(g, W, H, H * 0.3, H * 0.34, P.wallCol); shape(g, 'crown', W / 2, H * 0.44, 15, P.trim); poly(g, [[W / 2, H * 0.5], [W / 2 + 12, H * 0.55], [W / 2, H * 0.62], [W / 2 - 12, H * 0.55]], P.bloom, '#fff', 1.5); }
    rails(g, W, H, P.trim, dark(P.trim, 0.55));
  },
  night(g, W, H, P, v) {
    g.fillStyle = vgrad(g, 0, H, dark(P.wallCol, 0.45), P.wallCol, mix(P.wallCol, P.col, 0.36)); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) disc(g, rnd(i, v) * W, rnd(i, v + 9) * H * 0.9, 0.7 + 1.1 * rnd(i, v + 19), css('#ffffff', 0.4 + 0.5 * rnd(i, 3)));
    for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(0, H * (0.52 + 0.14 * k)); g.bezierCurveTo(W * 0.3, H * (0.42 + 0.14 * k), W * 0.7, H * (0.62 + 0.14 * k), W, H * (0.52 + 0.14 * k)); g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fillStyle = css(mix(P.wallCol, P.trim, 0.2 + 0.14 * k), 0.34); g.fill(); }
    if (v === 1) { disc(g, W / 2, H * 0.26, 15, '#fff4d0'); disc(g, W / 2 + 7, H * 0.245, 13, dark(P.wallCol, 0.35)); } else if (v === 3) { heart(g, W / 2, H * 0.3, 12, css(P.bloom, 0.8)); glow(g, W / 2, H * 0.3, 26, P.bloom, 0.5); }
    rect(g, 0, H - 5, W, 5, css(P.trim, 0.6));
  },
  hedge(g, W, H, P, v) {
    rect(g, 0, 0, W, H, dark(P.wallCol, 0.45));
    for (let i = 0; i < 130; i++) { const x = rnd(i, v) * (W + 10) - 5, y = rnd(i, v + 5) * H, c = mix(dark(P.wallCol, 0.3), light(P.wallCol, 0.35), rnd(i, v + 7) * (1 - (y / H) * 0.5)); g.save(); g.translate(x, y); g.rotate(rnd(i, v + 8) * 3); oval(g, 0, 0, 7, 3.6, c); line(g, [[-5, 0], [5, 0]], css(light(c, 0.4), 0.4), 0.8); g.restore(); }
    for (let i = 0; i < 6; i++) flower(g, 6 + rnd(i, v + 11) * (W - 12), H * (0.08 + 0.8 * rnd(i, v + 12)), 8 + 4 * rnd(i, v + 13), 6, i % 3 ? P.bloom : light(P.bloom, 0.6));
    rect(g, 0, H - 9, W, 9, dark('#5a4030', 0.25));
  },
  panel(g, W, H, P, v) {
    base(g, W, H, P.wallCol);
    const w = H * 0.36;
    for (let i = 0; i < 4; i++) rect(g, i * 16, 0, 8, H - w, css(light(P.wallCol, 0.3), 0.18));
    for (let y = 22, r = 0; y < H - w - 6; y += 22, r++) for (let i = 0; i < 2; i++) heart(g, 16 + i * 32 + (r % 2 ? 0 : 16) - (r % 2 ? 0 : i * 0), y, 5, css(P.trim, 0.42));
    if (v === 1) { round(g, 12, 24, W - 24, (H - w) * 0.6, 3, dark(P.wallCol, 0.45), P.trim, 4); heart(g, W / 2, 24 + (H - w) * 0.34, 12, P.bloom); } else if (v === 3) { disc(g, W / 2, 24 + (H - w) * 0.28, 15, '#fff8ec', P.trim, 4); line(g, [[W / 2, 24 + (H - w) * 0.28 - 9], [W / 2, 24 + (H - w) * 0.28], [W / 2 + 7, 24 + (H - w) * 0.28 + 3]], '#4a2030', 2); }   // 絵・時計
    rect(g, 0, H - w, W, w, dark(P.wallCol, 0.18)); rect(g, 0, H - w - 4, W, 6, P.trim); rect(g, 0, H - w - 4, W, 1.5, light(P.trim, 0.6));
    for (const x of [5, 35]) round(g, x, H - w + 9, 24, w - 30, 2, light(P.wallCol, 0.06), css(dark(P.wallCol, 0.55), 0.9), 2);
    rails(g, W, H, P.trim, dark(P.wallCol, 0.4), 9, 12);
  },
  drape(g, W, H, P, v) {
    folds(g, W, 0, H, P.wallCol, 5, 1); 
    for (let i = 0; i < 5; i++) heart(g, rnd(i, v) * W, H * (0.3 + 0.55 * rnd(i, v + 3)), 6, css(P.shine, 0.24));
    swags(g, W, 9, H * 0.15, light(P.wallCol, 0.1), P.trim, 2); for (const x of [0, W / 2, W]) { line(g, [[x, 12], [x, H * 0.2]], P.trim, 3); disc(g, x, H * 0.21, 4.5, P.trim); }
    rect(g, 0, 0, W, 9, P.trim); rect(g, 0, 0, W, 2, light(P.trim, 0.6)); rect(g, 0, H - 8, W, 5, P.trim);
  },
  curtain(g, W, H, P, v) {
    folds(g, W, 0, H, P.wallCol, 6, 0);
    swags(g, W, 14, H * 0.18, dark(P.wallCol, 0.1), P.trim, 1); for (let i = 0; i < 9; i++) line(g, [[4 + i * 7, 14 + H * 0.18 * Math.sin(((i + 0.5) / 9) * Math.PI)], [4 + i * 7, 22 + H * 0.18 * Math.sin(((i + 0.5) / 9) * Math.PI)]], P.trim, 2);
    rect(g, 0, 0, W, 14, dark(P.trim, 0.25)); for (let i = 0; i < 4; i++) { glow(g, 8 + i * 16, 7, 10, '#fff0b0', 0.9); disc(g, 8 + i * 16, 7, 3.6, '#fffbe0'); }
    rect(g, 0, H - 12, W, 8, P.trim); rect(g, 0, H - 4, W, 4, dark(P.wallCol, 0.6));
  },
  gothic(g, W, H, P, v) {
    base(g, W, H, P.wallCol);
    for (let y = 0, r = 0; y < H; y += 20, r++) { rect(g, 0, y, W, 1.5, css(dark(P.wallCol, 0.6), 0.6)); for (let i = 0; i < 2; i++) rect(g, i * 32 + (r % 2 ? 16 : 0), y, 1.5, 20, css(dark(P.wallCol, 0.6), 0.5)); }
    if (v % 2 === 0) {   // ステンドグラスの窓（とがったアーチ。光っている）
      const x0 = 14, x1 = W - 14, y1 = H * 0.72, y0 = H * 0.3, top = H * 0.1;
      const arch = (k) => { g.beginPath(); g.moveTo(x0 - k, y1 + k); g.lineTo(x0 - k, y0); g.quadraticCurveTo(x0 - k, top + 14 - k, W / 2, top - k); g.quadraticCurveTo(x1 + k, top + 14 - k, x1 + k, y0); g.lineTo(x1 + k, y1 + k); g.closePath(); };
      arch(5); g.fillStyle = light(P.wallCol, 0.25); g.fill(); g.save(); arch(0); g.clip();
      const c = [P.bloom, '#ffd98a', '#9a86ff', light(P.col, 0.3), '#86b8ff'];
      for (let r = 0; r < 9; r++) for (let i = 0; i < 3; i++) { rect(g, x0 + i * 12.5, top + r * 14, 12, 13.5, c[(r * 2 + i + v) % 5]); }
      heart(g, W / 2, H * 0.36, 14, '#ffffff', '#3a1040', 2.5); glow(g, W / 2, H * 0.4, 44, '#fff0f8', 0.45); g.restore(); arch(0); g.strokeStyle = '#2a1030'; g.lineWidth = 3; g.stroke();
    } else { rect(g, W / 2 - 13, 0, 26, H, light(P.wallCol, 0.13)); rect(g, W / 2 - 13, 0, 5, H, light(P.wallCol, 0.32)); rect(g, W / 2 + 8, 0, 5, H, dark(P.wallCol, 0.3)); rect(g, W / 2 - 18, H * 0.14, 36, 8, P.trim); shape(g, 'cross', W / 2, H * 0.4, 14, P.trim); }
    rails(g, W, H, light(P.wallCol, 0.3), dark(P.wallCol, 0.4), 8, 14);
  },
  banner(g, W, H, P, v) {
    base(g, W, H, P.wallCol);
    for (let y = 0, r = 0; y < H; y += 26, r++) { rect(g, 0, y, W, 2, css(dark(P.wallCol, 0.6), 0.7)); rect(g, r % 2 ? 32 : 0, y, 2, 26, css(dark(P.wallCol, 0.6), 0.6)); }
    if (v % 2 === 0) { const c = mix(P.base, P.col, 0.2); poly(g, [[12, 16], [W - 12, 16], [W - 12, H * 0.66], [W / 2, H * 0.78], [12, H * 0.66]], c, P.trim, 3.5); shape(g, 'crown', W / 2, H * 0.28, 13, P.trim); heart(g, W / 2, H * 0.48, 15, P.bloom, P.trim, 2); rect(g, 6, 11, W - 12, 6, P.trim); disc(g, 6, 14, 4.5, P.trim); disc(g, W - 6, 14, 4.5, P.trim); }
    else { const d = g.createLinearGradient(W / 2 - 15, 0, W / 2 + 15, 0); d.addColorStop(0, light(P.wallCol, 0.3)); d.addColorStop(1, dark(P.wallCol, 0.35)); g.fillStyle = d; g.fillRect(W / 2 - 15, 12, 30, H - 28); rect(g, W / 2 - 19, 18, 38, 9, P.trim); rect(g, W / 2 - 19, H - 30, 38, 9, P.trim); }
    rails(g, W, H, P.trim, dark(P.wallCol, 0.5), 9, 15);
  },
  tiles(g, W, H, P, v) {
    rect(g, 0, 0, W, H, light(P.wallCol, 0.6));
    for (let y = 0, r = 0; y < H; y += 16, r++) for (let i = 0; i < 4; i++) { const band = r === 3 || r === 4, c = band ? P.bloom : mix(P.wallCol, '#ffffff', 0.16 + 0.24 * rnd(i + v * 4, r)); rect(g, i * 16 + 1, y + 1, 14, 14, c); rect(g, i * 16 + 2, y + 2, 12, 3, 'rgba(255,255,255,0.5)'); if (band && (i + r) % 2) heart(g, i * 16 + 8, y + 9.5, 4.4, '#ffffff'); }
    if (v === 1) { round(g, 13, H * 0.44, W - 26, H * 0.26, 4, '#e8f8ff', P.trim, 4); poly(g, [[18, H * 0.68], [28, H * 0.68], [44, H * 0.46], [34, H * 0.46]], 'rgba(255,255,255,0.8)'); }
    for (let i = 0; i < 5; i++) { const x = rnd(i, v) * W, y = H * rnd(i, v + 4); line(g, [[x, y], [x, y + 16]], css('#ffffff', 0.55), 2); disc(g, x, y + 17, 2.4, '#ffffff'); }
    rails(g, W, H, P.trim, dark(P.wallCol, 0.28), 6, 11);
  },
  neon(g, W, H, P, v) {
    base(g, W, H, P.wallCol);
    for (let i = 0; i < 4; i++) { rect(g, i * 16, 0, 1.5, H, 'rgba(0,0,0,0.5)'); rect(g, i * 16 + 2, 0, 5, H, 'rgba(255,255,255,0.035)'); }
    const tube = (c, fn) => { g.save(); g.shadowColor = c; g.shadowBlur = 14; g.strokeStyle = c; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); fn(); g.stroke(); g.shadowBlur = 0; g.strokeStyle = '#ffffff'; g.lineWidth = 1.7; g.stroke(); g.restore(); };
    if (v === 0) { glow(g, W / 2, H * 0.38, 42, P.col, 0.4); g.save(); g.shadowColor = P.trim; g.shadowBlur = 14; heart(g, W / 2, H * 0.42, 20, null, P.trim, 5); heart(g, W / 2, H * 0.42, 20, null, '#ffffff', 1.7); g.restore(); }
    else if (v === 2) { glow(g, W / 2, H * 0.36, 40, P.shine, 0.35); tube(P.shine, () => { g.moveTo(W / 2, H * 0.5); g.lineTo(W / 2, H * 0.34); g.lineTo(W * 0.24, H * 0.22); g.lineTo(W * 0.76, H * 0.22); g.lineTo(W / 2, H * 0.34); g.moveTo(W * 0.36, H * 0.5); g.lineTo(W * 0.64, H * 0.5); }); }   // グラス
    else for (const [k, c] of [[0.24, P.bloom], [0.34, P.trim], [0.44, P.shine]]) tube(c, () => { g.moveTo(8, H * k); g.lineTo(W - 8, H * k + (v === 1 ? 12 : -12)); });
    tube(P.trim, () => { g.moveTo(0, H - 20); g.lineTo(W, H - 20); });
    rails(g, W, H, '#1a1024', '#0c0614', 7, 12);
  },
  lacewall(g, W, H, P, v) {
    folds(g, W, 0, H, P.wallCol, 5, 1);
    const w = css(P.shine, 0.85);
    for (let r = 0; r < 5; r++) for (let i = 0; i < 3; i++) { const x = i * 32 - (r % 2 ? 0 : 16) + 16, y = H * 0.3 + r * H * 0.12; disc(g, x, y, 11, null, css(P.shine, 0.35), 1.6); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; disc(g, x + Math.cos(a) * 7, y + Math.sin(a) * 7, 2.6, null, css(P.shine, 0.35), 1.2); } }
    for (const [y, r] of [[12, 13], [H - 12, -12]]) for (let i = 0; i < 4; i++) { const x = 8 + i * 16; g.beginPath(); g.ellipse(x, y, 8, Math.abs(r), 0, r > 0 ? 0 : Math.PI, r > 0 ? Math.PI : TAU); g.fillStyle = w; g.fill(); disc(g, x, y + r * 0.45, 3, P.wallCol); }
    rect(g, 0, 0, W, 12, P.trim); shape(g, 'ribbon', W / 2, 15, 13, P.bloom);
  },
  potions(g, W, H, P, v) {
    shelves(g, W, H, P.wallCol, 4, (r, y, h) => { for (let i = 0; i < 4; i++) { const c = [P.bloom, P.deepCol, P.trim, '#ffd070', '#80c8ff'][(i + r * 2 + v) % 5], x = 13 + i * 13, t = (i + r + v) % 3, hh = h * (0.5 + 0.34 * rnd(i + v, r)); if (t === 0) { disc(g, x, y - hh * 0.36, 6.2, c); rect(g, x - 2, y - hh, 4, hh * 0.5, css('#e8f4ff', 0.7)); } else if (t === 1) { round(g, x - 5, y - hh * 0.8, 10, hh * 0.8, 3, c); rect(g, x - 2.5, y - hh, 5, hh * 0.24, '#c8a070'); } else { round(g, x - 5.5, y - hh, 11, hh, 1, dark(c, 0.35)); rect(g, x - 3.5, y - hh * 0.75, 7, 2, P.trim); } oval(g, x - 2.5, y - hh * 0.45, 1.3, 3.2, 'rgba(255,255,255,0.75)'); glow(g, x, y - hh * 0.4, 11, c, 0.22); } });
  },
  books(g, W, H, P, v) {
    const C = ['#b03a5e', '#4a5ab0', '#6a9a50', '#c89040', '#8a50a8', '#e0d4c0', P.bloom];
    shelves(g, W, H, P.wallCol, 5, (r, y, h) => { let x = 7; for (let i = 0; x < W - 11; i++) { const w = 5 + 4 * rnd(i, r + v * 5), hh = h * (0.68 + 0.3 * rnd(r, i + v)), c = C[Math.floor(rnd(i + v * 3, r) * 7)]; rect(g, x, y - hh, w - 0.8, hh, c); rect(g, x, y - hh, 1.4, hh, light(c, 0.35)); rect(g, x + 1, y - hh * 0.78, w - 3, 2, '#ffe6a8'); x += w; } if (r === v) heart(g, W / 2, y - h * 0.35, 8, css(P.bloom, 0.95), '#fff', 1.5); });
  },
  stripes(g, W, H, P, v) {
    for (let i = 0; i < 4; i++) rect(g, i * 16, 0, 16, H, i % 2 ? light(P.wallCol, 0.72) : light(P.wallCol, 0.12));
    const w = H * 0.3; round(g, 0, H - w, W, w, 0, '#fffaf6'); for (let i = 0; i < 4; i++) round(g, i * 16 + 2.5, H - w + 8, 11, w - 22, 5, light(P.wallCol, 0.5), css(P.wallCol, 0.8), 1.4); rect(g, 0, H - w, W, 5, P.bloom);
    if (v === 0) heart(g, W / 2, H * 0.4, 17, P.bloom, '#ffffff', 3.5); else if (v === 2) { disc(g, W / 2, H * 0.36, 17, '#ffffff', P.bloom, 4); shape(g, 'star', W / 2, H * 0.36, 9, P.bloom); } else if (v === 1) { for (let i = 0; i < 3; i++) poly(g, [[4 + i * 20, H * 0.2 + i * 3], [20 + i * 20, H * 0.2 + i * 3], [12 + i * 20, H * 0.32 + i * 3]], [P.bloom, '#ffffff', P.trim][i], P.bloom, 1.4); }
    swags(g, W, 8, 13, '#ffffff', P.bloom, 4); rect(g, 0, 0, W, 8, P.bloom); rect(g, 0, H - 9, W, 9, dark(P.wallCol, 0.25));
  },
  brick(g, W, H, P, v) {
    rect(g, 0, 0, W, H, dark(P.wallCol, 0.55));
    for (let r = 0, y = 0; y < H; r++, y += 11) for (let i = -1; i < 3; i++) { const c = mix(dark(P.wallCol, 0.22), light(P.wallCol, 0.18), rnd(i + v * 3 + 2, r)); rect(g, i * 26 + (r % 2 ? 13 : 0) + 1, y + 1, 24, 9, c); rect(g, i * 26 + (r % 2 ? 13 : 0) + 1, y + 1, 24, 1.6, 'rgba(255,255,255,0.14)'); }
    if (v === 1) { round(g, 13, H * 0.2, 38, H * 0.26, 2, '#ffd890', '#2a1a24', 4); glow(g, W / 2, H * 0.33, 40, '#ffc870', 0.45); rect(g, W / 2 - 1.5, H * 0.2, 3, H * 0.26, '#2a1a24'); rect(g, 13, H * 0.32, 38, 3, '#2a1a24'); }   // 灯りのついた窓
    else if (v === 2) { round(g, 15, H * 0.36, 34, H * 0.28, 1, '#f8e8dc', dark(P.wallCol, 0.4), 1.5); heart(g, W / 2, H * 0.49, 12, P.bloom); rect(g, 20, H * 0.57, 24, 2.5, css('#5a3040', 0.7)); }   // 貼り紙
    else if (v === 3) { rect(g, W - 17, 0, 9, H, '#4e4a60'); rect(g, W - 16, 0, 2.5, H, '#8a86a0'); for (const k of [0.2, 0.6]) rect(g, W - 20, H * k, 15, 7, '#3a3648'); }
    rails(g, W, H, light(P.wallCol, 0.22), dark(P.wallCol, 0.5), 7, 9);
  },
  cloud(g, W, H, P, v) {
    g.fillStyle = vgrad(g, 0, H, '#a8c8ff', '#dfeaff', mix(P.wallCol, P.bloom, 0.24)); g.fillRect(0, 0, W, H);
    if (v % 2) { const d = g.createLinearGradient(W / 2 - 15, 0, W / 2 + 15, 0); d.addColorStop(0, '#ffffff'); d.addColorStop(0.6, '#eef0ff'); d.addColorStop(1, '#b8c0e0'); g.fillStyle = d; g.fillRect(W / 2 - 14, 18, 28, H - 30); for (let i = 0; i < 4; i++) rect(g, W / 2 - 10 + i * 6.4, 28, 1.6, H - 46, 'rgba(140,150,200,0.35)'); rect(g, W / 2 - 20, 10, 40, 11, '#ffffff'); rect(g, W / 2 - 20, 19, 40, 4, P.trim); }
    for (let i = 0; i < 12; i++) { const x = rnd(i, v) * W, y = H * (0.6 + 0.4 * rnd(i, v + 3)), r = 11 + 10 * rnd(i, v + 5); disc(g, x, y + 3, r, css('#b0bce8', 0.35)); disc(g, x, y, r, css('#ffffff', 0.92)); }
    for (let i = 0; i < 4; i++) { const x = rnd(i, v + 9) * W, y = H * 0.1 * rnd(i, v + 10); disc(g, x, y, 12, css('#ffffff', 0.9)); }
  },
  mirror(g, W, H, P, v) {
    base(g, W, H, P.wallCol);
    const y0 = 16, y1 = H - 22; round(g, 8, y0, W - 16, y1 - y0, 18, '#c8dcf4', P.trim, 6); g.save(); g.beginPath(); g.roundRect(11, y0 + 3, W - 22, y1 - y0 - 6, 15); g.clip();
    g.fillStyle = vgrad(g, y0, y1, '#eaf4ff', '#b8c8ec', mix('#8a8ac0', P.col, 0.3)); g.fillRect(0, y0, W, y1 - y0);
    for (const [a, w] of [[6, 13], [27, 5]]) poly(g, [[a, y1], [a + w, y1], [a + w + 34, y0], [a + 34, y0]], 'rgba(255,255,255,0.55)');
    g.restore(); round(g, 8, y0, W - 16, y1 - y0, 18, null, light(P.trim, 0.4), 1.6);
    heart(g, W / 2, 17, 9, P.bloom, P.trim, 2); if (v % 2) for (const x of [4, W - 4]) { glow(g, x, H * 0.35, 13, '#ffe8c0', 0.9); disc(g, x, H * 0.35, 4, '#fffbe8'); }
    rails(g, W, H, P.trim, dark(P.wallCol, 0.4), 7, 12);
  },
  goo(g, W, H, P, v) {
    g.fillStyle = vgrad(g, 0, H, light(P.wallCol, 0.13), P.wallCol, dark(P.wallCol, 0.45)); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 7; i++) { const x = (i + 0.3 + 0.5 * rnd(i, v)) * W / 7, h = H * (0.28 + 0.6 * rnd(i, v + 3)), r = 5 + 5 * rnd(i, v + 5), c = mix(P.wallCol, P.col, 0.2 + 0.24 * rnd(i, v + 8)); g.beginPath(); g.moveTo(x - r * 1.7, 0); g.quadraticCurveTo(x - r, h * 0.3, x - r, h); g.arc(x, h, r, Math.PI, 0, true); g.quadraticCurveTo(x + r, h * 0.3, x + r * 1.7, 0); g.closePath(); g.fillStyle = c; g.fill(); line(g, [[x - r * 0.45, h * 0.24], [x - r * 0.45, h * 0.9]], css(P.shine, 0.55), 2.2); disc(g, x - r * 0.35, h, 1.9, '#ffffff'); }   // たれてくる粘液
    for (let i = 0; i < 6; i++) { const x = rnd(i, v + 11) * W, y = H * (0.45 + 0.5 * rnd(i, v + 12)), r = 3 + 6 * rnd(i, v + 13); disc(g, x, y, r, css(mix(P.wallCol, P.col, 0.45), 0.7), css(P.shine, 0.5), 1.3); disc(g, x - r * 0.3, y - r * 0.35, r * 0.24, '#ffffff'); }
    g.beginPath(); g.moveTo(0, H); for (let i = 0; i <= 8; i++) g.lineTo(i * 8, H - 9 - 6 * Math.sin(i * 1.4 + v)); g.lineTo(W, H); g.closePath(); g.fillStyle = dark(P.deepCol, 0.1); g.fill();
  },
  gym(g, W, H, P, v) {
    base(g, W, H, P.wallCol); for (let i = 0; i < 5; i++) rect(g, i * 13, 0, 1.5, H, css(dark(P.wallCol, 0.5), 0.5));
    if (v % 2) { for (const x of [7, W - 12]) rect(g, x, 20, 5, H - 34, dark(P.wallCol, 0.35)); for (let y = 26; y < H - 20; y += 15) { round(g, 5, y, W - 10, 5, 2.5, light(P.wallCol, 0.4), dark(P.wallCol, 0.5), 1); } }   // ろく木
    else { round(g, 8, H * 0.18, W - 16, H * 0.24, 2, '#ffffff', P.bloom, 4); heart(g, W / 2, H * 0.32, 12, P.bloom); }
    const w = H * 0.26; round(g, 1, H - w - 6, W - 2, w, 3, mix(P.bloom, '#4a6ae0', 0.6), dark(P.wallCol, 0.4), 2); rect(g, 4, H - w - 3, W - 8, 3, 'rgba(255,255,255,0.4)');   // 当たってもいたくない、マット
    rails(g, W, H, P.trim, dark(P.wallCol, 0.4), 8, 7);
  },
  rubber(g, W, H, P, v) {
    rect(g, 0, 0, W, H, dark(P.wallCol, 0.4));
    const q = 32;
    for (let r = -1; r * q * 0.5 < H; r++) for (let i = -1; i < 3; i++) { const x = i * q + (r % 2 ? q / 2 : 0), y = r * q * 0.5, d = g.createRadialGradient(x + q / 2 - 5, y + q / 2 - 7, 1, x + q / 2, y + q / 2, q * 0.6); d.addColorStop(0, light(P.wallCol, 0.55)); d.addColorStop(0.4, light(P.wallCol, 0.12)); d.addColorStop(1, dark(P.wallCol, 0.65)); poly(g, [[x + q / 2, y], [x + q, y + q / 2], [x + q / 2, y + q], [x, y + q / 2]], d); disc(g, x + q / 2, y, 2.6, P.trim); }
    if (v === 1) { line(g, [[0, H * 0.4], [W, H * 0.4]], P.bloom, 9); round(g, W / 2 - 11, H * 0.4 - 11, 22, 22, 4, null, '#e8e0f0', 4); }
    rails(g, W, H, P.trim, '#0a0610', 7, 9);
  },
  fence(g, W, H, P, v) {
    base(g, W, H, mix('#f6e8d8', P.wallCol, 0.12));
    for (const x of [0, W / 2 - 4, W - 8]) { rect(g, x, 0, 9, H, P.wallCol); rect(g, x, 0, 2.5, H, light(P.wallCol, 0.35)); }
    for (const y of [H * 0.22, H * 0.62]) { rect(g, 0, y, W, 11, P.wallCol); rect(g, 0, y, W, 2.5, light(P.wallCol, 0.4)); rect(g, 0, y + 11, W, 3, 'rgba(40,6,10,0.35)'); }
    for (const [x, k] of v % 2 ? [[18, 0], [46, 1]] : [[32, 0]]) shape(g, 'talisman', x, H * 0.44 + 6 * k, 15, '#fffdf0', 0.06 - 0.12 * k);
    if (v === 2) { for (let i = 0; i < 3; i++) { shape(g, 'bell', 14 + i * 18, H * 0.3, 7, '#f0c050'); } } line(g, [[0, H * 0.13], [W / 2, H * 0.19], [W, H * 0.13]], '#e8d8a8', 6); for (let i = 0; i < 3; i++) poly(g, [[12 + i * 20, H * 0.17], [18 + i * 20, H * 0.17], [15 + i * 20, H * 0.25]], '#ffffff');
    rect(g, 0, 0, W, 10, dark('#3a4050', 0.1)); for (let i = 0; i < 5; i++) disc(g, 6 + i * 13, 8, 5, '#4a5264'); rect(g, 0, H - 9, W, 9, '#6a5a58');
  },
  train(g, W, H, P, v) {
    base(g, W, H, P.wallCol); round(g, 6, H * 0.16, W - 12, H * 0.42, 8, '#141a38', '#8a90a8', 4);
    g.save(); g.beginPath(); g.roundRect(8, H * 0.16 + 2, W - 16, H * 0.42 - 4, 6); g.clip(); for (let i = 0; i < 12; i++) rect(g, rnd(i, v) * W, H * (0.2 + 0.36 * rnd(i, v + 3)), 9 + 16 * rnd(i, v + 5), 2.6, ['#ffd890', P.bloom, '#a8d8ff'][i % 3]); poly(g, [[14, H * 0.58], [24, H * 0.58], [44, H * 0.16], [34, H * 0.16]], 'rgba(255,255,255,0.16)'); g.restore();   // 流れる、夜の灯り
    rect(g, 0, H * 0.075, W, 4, '#9aa0b4'); for (let i = 0; i < 2; i++) { const x = 16 + i * 32; rect(g, x - 1, H * 0.08, 2, 13, '#c8a080'); disc(g, x, H * 0.08 + 18, 6, null, '#ffffff', 3); }   // つり革
    round(g, 1, H * 0.66, W - 2, H * 0.22, 6, mix(P.trim, P.col, 0.4), dark(P.wallCol, 0.4), 2); for (let i = 1; i < 3; i++) rect(g, i * 21, H * 0.67, 1.6, H * 0.2, 'rgba(90,20,50,0.35)'); heart(g, W / 2, H * 0.79, 7, 'rgba(255,255,255,0.6)');
    rails(g, W, H, '#ffffff', '#4a5068', 6, 10);
  },
  board(g, W, H, P, v) {
    base(g, W, H, P.wallCol); const y = H * 0.16, h = H * 0.42;
    rect(g, 0, y - 6, W, h + 12, P.trim); rect(g, 0, y, W, h, '#2a5a48'); g.strokeStyle = 'rgba(255,255,255,0.86)'; g.lineWidth = 2.2; g.lineCap = 'round';
    if (v === 0) { heart(g, W / 2, y + h * 0.56, 14, null, 'rgba(255,180,205,0.95)', 2.6); line(g, [[W / 2, y + 7], [W / 2, y + h - 7]], 'rgba(255,255,255,0.8)', 2); } else if (v === 1) for (let i = 0; i < 4; i++) line(g, [[8, y + 11 + i * h / 5], [W - 12 - 18 * rnd(i, 2), y + 11 + i * h / 5]], 'rgba(255,255,255,0.75)', 2.4); else if (v === 2) { disc(g, W / 2, y + h / 2, 15, null, 'rgba(255,240,170,0.9)', 2.4); line(g, [[W / 2 - 15, y + h / 2], [W / 2 + 15, y + h / 2]], 'rgba(255,240,170,0.9)', 2.2); } else { g.fillStyle = 'rgba(255,255,255,0.88)'; g.font = '700 24px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♡=∞', W / 2, y + h / 2); }
    rect(g, 0, y + h + 4, W, 6, light(P.trim, 0.2)); rect(g, 12, y + h + 1, 13, 4, '#ffffff'); rect(g, 30, y + h + 1, 9, 4, '#ffb0cc');
    const w = H * 0.26; for (let i = 0; i < 4; i++) rect(g, i * 16 + 1, H - w, 14.5, w, mix(P.trim, '#d8a870', 0.4)); rails(g, W, H, light(P.wallCol, 0.4), dark(P.trim, 0.35), 6, 10);
  },
  bars(g, W, H, P, v) {
    base(g, W, H, P.wallCol); for (let y = 0, r = 0; y < H; y += 24, r++) { rect(g, 0, y, W, 2, css('#0a0412', 0.6)); rect(g, (r % 2 ? 40 : 14), y, 2, 24, css('#0a0412', 0.5)); }
    if (v % 2 === 0) { rect(g, 7, 16, W - 14, H - 34, '#0e0816'); for (let i = 0; i < 6; i++) { const x = 9 + i * 8.8; rect(g, x, 14, 4.6, H - 30, P.trim); rect(g, x, 14, 1.4, H - 30, light(P.trim, 0.5)); } for (const y of [H * 0.26, H * 0.68]) { rect(g, 4, y, W - 8, 6, dark(P.trim, 0.12)); rect(g, 4, y, W - 8, 1.6, light(P.trim, 0.4)); } round(g, W / 2 - 9, H * 0.44, 18, 17, 3, '#e0b050', '#5a3a10', 2); heart(g, W / 2, H * 0.44 + 11, 5, '#5a2030'); }   // 鍵のかかった格子
    else { for (const x of [18, 46]) { for (let k = 0; k < 5; k++) oval(g, x, H * 0.24 + k * 11, 3.4, 6.2, null, P.trim, 2.6); disc(g, x, H * 0.24 + 60, 9, null, P.bloom, 5); } }
    rails(g, W, H, light(P.wallCol, 0.18), dark(P.wallCol, 0.4), 9, 12);
  },
  ship(g, W, H, P, v) {
    for (let y = 0, r = 0; y < H; y += 19, r++) { const c = mix(dark(P.wallCol, 0.2), light(P.wallCol, 0.18), rnd(v, r)); rect(g, 0, y, W, 18, c); rect(g, 0, y, W, 2.4, 'rgba(255,240,210,0.24)'); rect(g, 0, y + 17, W, 2, 'rgba(20,6,0,0.6)'); disc(g, 6, y + 9, 2, '#2a1408'); disc(g, W - 6, y + 9, 2, '#2a1408'); }
    if (v % 2 === 0) { disc(g, W / 2, H * 0.4, 18, '#7ad0ec', P.trim, 7); rect(g, W / 2 - 15, H * 0.41, 30, 13, '#3a8ac0'); poly(g, [[W / 2 - 11, H * 0.45], [W / 2 - 4, H * 0.45], [W / 2 + 10, H * 0.33], [W / 2 + 3, H * 0.33]], 'rgba(255,255,255,0.55)'); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; disc(g, W / 2 + Math.cos(a) * 18, H * 0.4 + Math.sin(a) * 18, 2, dark(P.trim, 0.5)); } }
    else { for (const k of [0.3, 0.44]) { g.beginPath(); g.moveTo(0, H * k); g.quadraticCurveTo(W / 2, H * (k + 0.14), W, H * k); g.strokeStyle = '#5a4020'; g.lineWidth = 8; g.stroke(); g.strokeStyle = '#d8b070'; g.lineWidth = 5; g.stroke(); } disc(g, W / 2, H * 0.62, 13, null, '#f4f0e8', 7); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; g.beginPath(); g.arc(W / 2, H * 0.62, 13, a, a + 0.7); g.strokeStyle = P.bloom; g.lineWidth = 7; g.stroke(); } }
    rails(g, W, H, light(P.wallCol, 0.36), dark(P.wallCol, 0.45), 12, 10);
  },
  curtainwhite(g, W, H, P, v) {
    base(g, W, H, P.wallCol); folds(g, W, H * 0.12, H * 0.86, light(P.wallCol, 0.35), 5, 1); for (let i = 0; i < 5; i++) disc(g, 6 + i * 13, H * 0.115, 3.4, null, '#8a98a8', 2); rect(g, 0, H * 0.075, W, 5, '#a8b4c0');
    if (v === 1) { round(g, 15, H * 0.3, 34, 34, 6, '#ffffff', P.trim, 3); shape(g, 'cross', W / 2, H * 0.3 + 17, 11, P.bloom); } else if (v === 3) { round(g, 12, H * 0.26, 40, H * 0.32, 3, '#ffffff', '#a8b4c0', 2.5); for (let i = 0; i < 5; i++) { heart(g, W / 2 - 9 + i * 1.5, H * 0.31 + i * 9, 6.5 - i, '#3a4a5a'); } }
    rails(g, W, H, '#ffffff', P.trim, 7, 11);
  },
  shoji(g, W, H, P, v) {
    base(g, W, H, dark(P.wallCol, 0.1)); const y0 = H * 0.17, y1 = H * 0.86;
    rect(g, 3, y0, W - 6, y1 - y0, '#fff6de'); glow(g, W / 2, (y0 + y1) / 2, 60, '#ffdca0', 0.5);
    if (v === 0) { line(g, [[8, y1 - 8], [22, y1 - 44], [40, y1 - 66]], css('#5a3a34', 0.35), 5); for (let i = 0; i < 7; i++) flower(g, 14 + 6 * i, y1 - 30 - 8 * i + 8 * rnd(i, 3), 6, 5, css(P.bloom, 0.5), css('#fff', 0.5)); } else if (v === 2) { disc(g, W / 2, y0 + 34, 15, css('#ffd070', 0.45)); }   // 影絵の梅・月
    for (let i = 0; i <= 3; i++) rect(g, 3 + i * ((W - 9) / 3), y0, 3, y1 - y0, P.wallCol); for (let y = y0; y < y1; y += 18) rect(g, 3, y, W - 6, 2.4, P.wallCol);
    rect(g, 0, y0 - 7, W, 8, dark(P.wallCol, 0.3)); rect(g, 0, y1 - 2, W, 6, dark(P.wallCol, 0.3)); rect(g, 0, y1 + 4, W, H - y1, light(P.wallCol, 0.1)); rails(g, W, H, dark(P.wallCol, 0.35), dark(P.wallCol, 0.4), 8, 7);
  },
  reed(g, W, H, P, v) {
    for (let i = 0; i < 13; i++) { const c = mix(dark(P.wallCol, 0.14), light(P.wallCol, 0.3), rnd(i, v)); rect(g, i * 5, 0, 4.6, H, c); rect(g, i * 5, 0, 1.4, H, 'rgba(255,250,220,0.4)'); for (let k = 0; k < 4; k++) rect(g, i * 5, H * (0.14 + 0.24 * k + 0.1 * rnd(i, k)), 4.6, 2, css(dark(P.wallCol, 0.5), 0.6)); }   // よしず
    for (const k of [0.14, 0.5, 0.84]) rect(g, 0, H * k, W, 5, css(dark(P.wallCol, 0.55), 0.85));
    if (v === 1) { g.save(); g.translate(W / 2, H * 0.52); g.rotate(0.05); oval(g, 0, 0, 14, H * 0.36, '#fff8ec', dark(P.bloom, 0.3), 2); rect(g, -13, -9, 26, 7, P.bloom); rect(g, -13, 3, 26, 4, P.trim); line(g, [[0, -H * 0.34], [0, H * 0.34]], css(P.bloom, 0.8), 2); g.restore(); }   // 立てかけた板
    else if (v === 3) { for (let i = 0; i < 4; i++) { const x = 9 + i * 15; disc(g, x, H * 0.2 + 4 * Math.sin(i * 2), 7, [P.bloom, P.trim, '#ffe070', '#8ae0d8'][i]); } line(g, [[0, H * 0.15], [W / 2, H * 0.2], [W, H * 0.15]], '#6a4a20', 2); }
    rect(g, 0, 0, W, 9, light(P.wallCol, 0.35)); rect(g, 0, H - 8, W, 8, '#e8c888');
  },
  wafer(g, W, H, P, v) {
    base(g, W, H, P.wallCol);
    for (let y = 26, r = 0; y < H - 14; y += 21, r++) for (let i = 0; i < 3; i++) { round(g, i * 21.3 + 2, y, 18, 18, 3, dark(P.wallCol, 0.16), css(light(P.wallCol, 0.5), 0.9), 2); if ((i + r + v) % 4 === 0) disc(g, i * 21.3 + 11, y + 9, 6, [P.bloom, '#8fe0d8', '#ffe070'][(r + i) % 3], '#ffffff', 1.8); }
    g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, 16); for (let i = 4; i >= 0; i--) { const x = i * 16; g.quadraticCurveTo(x + 14, 26 + 15 * rnd(i, v), x + 8, 27 + 15 * rnd(i, v)); g.quadraticCurveTo(x + 1, 26 + 15 * rnd(i, v), x, 16); } g.closePath(); g.fillStyle = P.bloom; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 2; g.stroke();   // 上からかかった、いちごのチョコ
    for (let i = 0; i < 8; i++) { g.save(); g.translate(rnd(i, v + 3) * W, 3 + 15 * rnd(i, v + 4)); g.rotate(rnd(i, 5) * 3); round(g, -4, -1.4, 8, 2.8, 1.4, ['#ffffff', '#ffe070', '#8fe0d8'][i % 3]); g.restore(); }
    rect(g, 0, H - 9, W, 9, '#7a4a30');
  }
};

/** 壁の手前の面の絵（v：0〜3）。はば 64 の 2 倍の細かさで */
export function wallFace(P, H, v) {
  const c = document.createElement('canvas'), h = Math.round(H);
  c.width = 128; c.height = h * 2;
  const g = c.getContext('2d');
  g.scale(2, 2);
  g.save(); g.beginPath(); g.rect(0, 0, 64, h); g.clip();
  (WALL[P.wall] ?? WALL.night)(g, 64, h, P, v);
  g.restore();
  return c;
}
/** 壁の上の面 */
const CAP = { hedge: (P) => P.wallCol, cloud: () => '#eef4ff', night: (P) => dark(P.wallCol, 0.2), goo: (P) => P.wallCol, wafer: (P) => P.bloom, reed: (P) => light(P.wallCol, 0.1) };
export function wallCap(P) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), col = CAP[P.wall]?.(P) ?? dark(P.wallCol, 0.18);
  rect(g, 0, 0, 64, 64, col);
  for (let i = 0; i < 40; i++) disc(g, rnd(i, 1) * 64, rnd(i, 2) * 64, 2 + 5 * rnd(i, 3), css(i % 2 ? light(col, 0.3) : dark(col, 0.3), 0.2));
  if (P.wall === 'hedge') for (let i = 0; i < 6; i++) flower(g, rnd(i, 5) * 64, rnd(i, 6) * 64, 7, 6, P.bloom);
  else if (P.wall === 'cloud') for (let i = 0; i < 9; i++) disc(g, rnd(i, 5) * 64, rnd(i, 6) * 64, 11, css('#ffffff', 0.6));
  else if (P.wall !== 'goo' && P.wall !== 'wafer') { g.strokeStyle = css(P.trim, 0.5); g.lineWidth = 3; g.strokeRect(1.5, 1.5, 61, 61); }
  return c;
}
