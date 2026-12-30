// File: src/ui/relief/faceArt.js
// 高台・段の、手前と横の面の絵（2026-12-27）。幅 T（1 マス）・高さ H（ドット＝ワールドの 1）。左右のはしは、となりのマスとつながる
//   前は、ステージ 3 から先の高い所の面が、どれも一色の板で、のっぺりしていた。マップごとに、石・腰板・大理石・鉄・タイル・びろうど・板・れんがで作る
//   光は上から：上のふちの下に、ふち石の影。下ほど陰る。どの絵も、さいごに finish を通す
import { tileHash } from '../mapRealism.js';
import { box, bevel, fade, wrap, smallHeart } from './paintKit.js';

/** 切り石：段ごとに半分ずれる。arch：とがったアーチの浮き彫り（礼拝堂）・moss：苔 */
function ashlar(g, T, H, C, v) {
  box(g, C.mortar, 0, 0, T, H);
  const n = Math.max(1, Math.round(H / 20)), ch = H / n, bw = T / 2;
  for (let r = 0; r < n; r++) for (let k = -1; k < 2; k++) {
    const x = k * bw + (r % 2 ? bw / 2 : 0), y = r * ch;
    const t = tileHash(r * 3 + v, (k + 2) % 2, 9201);
    wrap(T, x + bw / 2, bw / 2, (cx) => {
      const ax = cx - bw / 2 + 0.5, w = bw - 1, h = ch - 1;
      box(g, C.stones[Math.floor(t * C.stones.length)], ax, y + 0.5, w, h);
      fade(g, ax, y + 0.5, w, h, 'rgba(255,240,255,0.10)', 'rgba(10,0,20,0.20)');
      bevel(g, ax, y + 0.5, w, h);
      for (let d = 0; d < 5; d++) box(g, d % 2 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.16)', ax + 2 + tileHash(r * 7 + d, k + v * 3, 9202) * (w - 4), y + 2 + tileHash(d, r + v * 5, 9203) * (h - 4), 2, 1);
    });
  }
  if (C.arch && H >= 54) {   // 盲アーチ：奥まった面と、ふちの光
    const w = T * 0.3, top = 12, bot = H - 14, cx = T / 2;
    const path = (o) => { g.beginPath(); g.moveTo(cx - w - o, bot); g.lineTo(cx - w - o, top + w * 0.9); g.quadraticCurveTo(cx - w * 0.8 - o, top + 2 - o, cx, top - o - 3); g.quadraticCurveTo(cx + w * 0.8 + o, top + 2 - o, cx + w + o, top + w * 0.9); g.lineTo(cx + w + o, bot); g.closePath(); };
    path(3); g.fillStyle = C.stones[C.stones.length - 1]; g.fill(); g.strokeStyle = 'rgba(255,244,255,0.35)'; g.lineWidth = 1; g.stroke();
    path(0); g.fillStyle = C.arch; g.fill();
    g.save(); path(0); g.clip(); fade(g, 0, top - 4, T, 16, 'rgba(6,0,16,0.55)', 'rgba(6,0,16,0)'); box(g, 'rgba(6,0,16,0.3)', cx - w, top, 3, H); g.restore();
  }
  if (C.moss) moss(g, T, H, C.moss, v);
}
/** 苔（目地と、下のほう） */
function moss(g, T, H, col, v) {
  for (let k = 0; k < 9; k++) {
    const x = tileHash(k, v, 9211) * T, y = H - 2 - tileHash(v, k, 9212) ** 2 * H * 0.6, r = 2 + 4 * tileHash(k, 3, 9213);
    wrap(T, x, r * 2, (sx) => { g.fillStyle = `rgba(${col},0.5)`; g.beginPath(); g.ellipse(sx, y, r * 1.6, r * 0.7, 0, 0, Math.PI * 2); g.fill(); });
  }
}
/** 腰板：柱・くぼんだ鏡板・金の縁取り・幅木。高い面は、上下 2 枚に分ける */
function panel(g, T, H, C, v) {
  box(g, C.base, 0, 0, T, H);
  for (let k = 0; k < 14; k++) box(g, k % 2 ? 'rgba(0,0,0,0.08)' : 'rgba(255,240,240,0.04)', tileHash(k, v, 9221) * T, 0, 1, H);   // 木目・筋
  const foot = Math.min(10, H * 0.24), n = H > 100 ? 2 : 1, top = 5, area = H - foot - top;
  for (let r = 0; r < n; r++) {
    const y = top + (area * r) / n + 3, h = area / n - 6, x = 8, w = T - 16;
    if (h < 6) continue;
    box(g, 'rgba(8,0,14,0.55)', x - 2, y - 2, w + 4, h + 4);
    box(g, 'rgba(255,240,240,0.22)', x - 2, y + h + 1, w + 4, 1);
    box(g, C.panel, x, y, w, h);
    fade(g, x, y, w, h, 'rgba(8,0,14,0.30)', 'rgba(255,240,240,0.07)');
    if (h > 14) {
      g.strokeStyle = C.gold; g.lineWidth = 1;
      g.globalAlpha = 0.85; g.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7); g.globalAlpha = 1;
      g.fillStyle = C.gold;
      if (h > 26) { if (C.heart) smallHeart(g, T / 2, y + h / 2, 4.5); else { g.beginPath(); g.moveTo(T / 2, y + h / 2 - 6); g.lineTo(T / 2 + 4, y + h / 2); g.lineTo(T / 2, y + h / 2 + 6); g.lineTo(T / 2 - 4, y + h / 2); g.fill(); } }
    }
  }
  for (const x of [0, T - 3]) {   // 柱（となりと合わさって、1 本）
    box(g, C.post, x, 0, 3, H - foot);
    box(g, x ? 'rgba(255,240,240,0.25)' : 'rgba(8,0,14,0.35)', x ? x : x + 2, 0, 1, H - foot);
  }
  box(g, C.post, 0, H - foot, T, foot);
  box(g, 'rgba(255,240,240,0.28)', 0, H - foot, T, 1);
  box(g, 'rgba(8,0,14,0.4)', 0, H - foot + 3, T, 1);
}
/** 縦の板：板ごとに色ちがい・すき間・節・釘。上下に横木 */
function plank(g, T, H, C, v) {
  const n = 6, w = T / n;
  for (let k = 0; k < n; k++) {
    const t = tileHash(k, v, 9231);
    box(g, C.stones[Math.floor(t * C.stones.length)], k * w, 0, w, H);
    for (let d = 0; d < 4; d++) box(g, 'rgba(10,0,8,0.14)', k * w + 1 + tileHash(k * 5 + d, v, 9232) * (w - 3), 0, 1, H);
    box(g, 'rgba(255,230,200,0.14)', k * w + 0.5, 0, 1, H);
    box(g, 'rgba(8,0,6,0.6)', (k + 1) * w - 1, 0, 1, H);
    if (t > 0.6) { g.fillStyle = 'rgba(10,0,6,0.4)'; g.beginPath(); g.ellipse(k * w + w / 2, H * (0.3 + 0.4 * tileHash(v, k, 9233)), 1.8, 3, 0, 0, Math.PI * 2); g.fill(); }
  }
  for (const [y, h] of H > 26 ? [[4, 7], [H - 11, 7]] : [[4, 6]]) {
    box(g, C.beam, 0, y, T, h);
    bevel(g, 0, y, T, h, 0.24, 0.5);
    box(g, 'rgba(8,0,6,0.35)', 0, y + h, T, 2);
    for (let k = 0; k < n; k += 2) { box(g, 'rgba(20,10,14,0.8)', k * w + w / 2, y + h / 2 - 1, 2, 2); box(g, 'rgba(255,240,220,0.5)', k * w + w / 2, y + h / 2 - 1, 1, 1); }
  }
}
/** 大理石：大きな板・すじ・磨いた照り・台座。flute：柱のたて溝 */
function marble(g, T, H, C, v) {
  box(g, C.base, 0, 0, T, H);
  const n = Math.max(1, Math.round(H / 46)), sh = H / n;
  for (let k = 0; k < 5; k++) {   // すじ（となりとつながる、ゆるい波）
    const y = tileHash(k, v, 9241) * H, a = 3 + 6 * tileHash(v, k, 9242), ph = tileHash(k, 7, 9243) * 6.28;
    g.strokeStyle = k % 2 ? C.vein : 'rgba(255,255,255,0.4)'; g.globalAlpha = 0.5; g.lineWidth = k % 3 ? 0.8 : 1.6;
    g.beginPath(); for (let x = 0; x <= T; x += 4) { const yy = y + Math.sin((x / T) * Math.PI * 2 + ph) * a + Math.sin((x / T) * Math.PI * 4 + ph) * a * 0.4; if (x) g.lineTo(x, yy); else g.moveTo(x, yy); } g.stroke();
  }
  g.globalAlpha = 1;
  for (let r = 0; r < n; r++) { bevel(g, 0, r * sh, T, sh, 0.5, 0.25); fade(g, 0, r * sh, T, sh, 'rgba(255,255,255,0.16)', 'rgba(60,10,50,0.10)'); }
  g.fillStyle = 'rgba(255,255,255,0.13)'; g.beginPath(); g.moveTo(T * 0.2, 0); g.lineTo(T * 0.42, 0); g.lineTo(T * 0.12, H); g.lineTo(-T * 0.1, H); g.fill();
  if (C.flute && H > 40) for (const x0 of [0, T - 6]) { box(g, C.flute, x0, 0, 6, H); for (const x of [x0 + 1, x0 + 4]) { box(g, 'rgba(60,10,50,0.32)', x, 6, 1, H - 18); box(g, 'rgba(255,255,255,0.5)', x + 1, 6, 1, H - 18); } }
  const f = Math.min(9, H * 0.25); box(g, C.dark, 0, H - f, T, f); box(g, 'rgba(255,255,255,0.5)', 0, H - f, T, 1); if (C.gold) box(g, C.gold, 0, H - f - 3, T, 2);
}
/** 鉄の板：継ぎ目・びょう・錆。pipe：横の管・gear：歯車（時計塔）・glow：光る管（研究室・搾精場） */
function iron(g, T, H, C, v) {
  const n = Math.max(1, Math.round(H / 44)), sh = H / n;
  for (let r = 0; r < n; r++) for (let k = 0; k < 2; k++) {
    const x = (k * T) / 2, y = r * sh;
    box(g, C.stones[Math.floor(tileHash(r, k + v * 2, 9251) * C.stones.length)], x, y, T / 2, sh);
    fade(g, x, y, T / 2, sh, 'rgba(255,255,255,0.10)', 'rgba(0,0,10,0.22)');
    bevel(g, x, y, T / 2, sh, 0.28, 0.55);
    for (let d = 0; d < 3; d++) for (const yy of [y + 4, y + sh - 5]) { const px = x + 5 + d * ((T / 2 - 10) / 2); box(g, 'rgba(0,0,10,0.55)', px, yy + 1, 2, 2); box(g, C.rivet, px, yy, 2, 2); }
  }
  if (C.gear && H > 40) {
    const cx = T * 0.5, cy = H * 0.52, R = Math.min(T * 0.32, H * 0.3);
    for (const [col, o] of [['rgba(0,0,8,0.5)', 2], [C.gear, 0]]) {
      g.fillStyle = col; g.beginPath();
      for (let k = 0; k < 20; k++) { const a = (k / 20) * Math.PI * 2 + v, rr = k % 2 ? R : R * 0.82; g.lineTo(cx + Math.cos(a) * rr, cy + o + Math.sin(a) * rr); }
      g.closePath(); g.arc(cx, cy + o, R * 0.42, 0, Math.PI * 2, true); g.fill();
    }
    g.strokeStyle = 'rgba(255,240,200,0.5)'; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, R * 0.6, Math.PI * 1.05, Math.PI * 1.8); g.stroke();
    g.fillStyle = C.gear; g.fillRect(cx - 1.5, cy - R * 0.45, 3, R * 0.9); g.fillRect(cx - R * 0.45, cy - 1.5, R * 0.9, 3);
  }
  if (C.pipe && H > 26) {
    const y = H * 0.62; box(g, 'rgba(0,0,10,0.45)', 0, y + 5, T, 3); box(g, C.pipe, 0, y, T, 6); box(g, 'rgba(255,255,255,0.45)', 0, y + 1, T, 1); box(g, 'rgba(0,0,10,0.35)', 0, y + 4, T, 2);
    box(g, C.rivet, T * 0.5 - 3, y - 2, 6, 10); bevel(g, T * 0.5 - 3, y - 2, 6, 10);
    if (C.glow) { box(g, C.glow, T * 0.12, y + 2, T * 0.26, 2); fade(g, T * 0.08, y - 6, T * 0.34, 9, 'rgba(0,0,0,0)', C.glow.replace('rgb(', 'rgba(').replace(')', ',0.28)')); }
  }
}
/** 釉薬のタイル：照り・目地・色の帯 */
function tiles(g, T, H, C, v) {
  box(g, C.mortar, 0, 0, T, H);
  const s = T / 4, rows = Math.ceil(H / s);
  for (let r = 0; r < rows; r++) for (let c = 0; c < 4; c++) {
    const x = c * s + 0.5, y = r * s + 0.5, w = s - 1, band = r === 1 && H > 30;
    box(g, band ? (c % 2 ? C.band : C.band2 ?? C.band) : C.stones[Math.floor(tileHash(r + v * 7, c, 9261) * C.stones.length)], x, y, w, w);
    const gr = g.createLinearGradient(x, y, x + w, y + w); gr.addColorStop(0, 'rgba(255,255,255,0.45)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.06)'); gr.addColorStop(1, 'rgba(60,20,60,0.18)');
    g.fillStyle = gr; g.fillRect(x, y, w, w);
    box(g, 'rgba(255,255,255,0.75)', x + 2, y + 2, 4, 1);
    if (band && c % 2 === 0) { g.fillStyle = 'rgba(255,255,255,0.9)'; smallHeart(g, x + w / 2, y + w / 2, 3); }
  }
}
/** びろうどの布張り：ひし形のくぼみ・金のびょう・上下の金の縁 */
function velvet(g, T, H, C, v) {
  box(g, C.base, 0, 0, T, H);
  const s = T / 4;
  for (let r = -1; r * s < H + s; r++) for (let c = 0; c <= 4; c++) {
    const cx = c * s, cy = r * s + (c % 2 ? s / 2 : 0) + s / 2;
    const gr = g.createRadialGradient(cx - 2, cy - 3, 0, cx, cy, s * 0.72); gr.addColorStop(0, C.hi); gr.addColorStop(1, 'rgba(10,0,10,0)');
    g.globalAlpha = 0.6; g.fillStyle = gr; g.beginPath(); g.moveTo(cx, cy - s / 2); g.lineTo(cx + s, cy); g.lineTo(cx, cy + s / 2); g.lineTo(cx - s, cy); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = 'rgba(12,0,12,0.38)'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx - s, cy); g.lineTo(cx, cy - s / 2); g.lineTo(cx + s, cy); g.stroke();
    box(g, 'rgba(12,0,12,0.6)', cx - 1.5, cy - s / 2 - 0.5, 3, 3); box(g, C.gold, cx - 1, cy - s / 2 - 1, 2, 2);
  }
  box(g, C.gold, 0, 5, T, 2); box(g, 'rgba(12,0,12,0.5)', 0, 7, T, 1);
  box(g, C.dark, 0, H - 9, T, 9); box(g, C.gold, 0, H - 10, T, 2); box(g, 'rgba(255,255,255,0.4)', 0, H - 10, T, 1);
  void v;
}
/** 野面積み：不ぞろいな石と、深い目地 */
function rubble(g, T, H, C, v) {
  box(g, C.mortar, 0, 0, T, H);
  const n = Math.max(1, Math.round(H / 21)), ch = H / n;
  for (let r = 0; r < n; r++) {
    const m = 2 + ((r + v) % 2), off = tileHash(r, v, 9271) * T;
    let x = 0;
    for (let k = 0; k < m; k++) {
      const w = k === m - 1 ? T - x : (T / m) * (0.8 + 0.4 * tileHash(r, k + v, 9272));
      const x0 = x; x += w;
      const col = C.stones[Math.floor(tileHash(k + v * 3, r, 9273) * C.stones.length)];
      wrap(T, (x0 + off) % T + w / 2, w / 2, (cx) => {
        const a = cx - w / 2 + 1, b = cx + w / 2 - 1, y0 = r * ch + 1, y1 = (r + 1) * ch - 1;
        const j = (q) => (tileHash(r * 11 + q, k + v, 9274) - 0.5) * 4;
        const P = [[a + 3, y0 + j(1) * 0.4], [b - 4, y0 + 0.5], [b, y0 + ch * 0.35 + j(2)], [b - 1, y1 - 3], [b - 5, y1], [a + 4, y1 - 0.5], [a, y1 - ch * 0.3 + j(3)], [a + 0.5, y0 + 4]];
        const path = () => { g.beginPath(); P.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath(); };
        path(); g.fillStyle = col; g.fill();
        g.save(); path(); g.clip();
        fade(g, a, y0, w, ch, 'rgba(255,244,250,0.20)', 'rgba(8,0,16,0.36)');
        for (let d = 0; d < 7; d++) box(g, d % 3 ? 'rgba(0,0,8,0.2)' : 'rgba(255,255,255,0.12)', a + tileHash(d, r * 3 + k, 9275) * w, y0 + tileHash(r, d * 3 + k, 9276) * ch, 2, 1.5);
        box(g, 'rgba(255,244,250,0.30)', a, y0, w, 1.5);
        g.restore();
      });
    }
  }
  if (C.moss) moss(g, T, H, C.moss, v);
}
/** れんが。neon：上のほうに光る管・ivy：つた（0〜1）と小さな花 */
function brick(g, T, H, C, v) {
  box(g, C.mortar, 0, 0, T, H);
  const bh = 7.5, bw = T / 4, rows = Math.ceil(H / bh);
  for (let r = 0; r < rows; r++) for (let k = 0; k < 5; k++) {
    const x = k * bw - (r % 2 ? bw / 2 : 0);
    const col = C.stones[Math.floor(tileHash(r + v * 13, (k + (r % 2 ? 4 : 0)) % 4, 9281) * C.stones.length)];
    box(g, col, x + 0.5, r * bh + 0.5, bw - 1, bh - 1);
    box(g, 'rgba(255,240,250,0.18)', x + 0.5, r * bh + 0.5, bw - 1, 1);
    box(g, 'rgba(8,0,14,0.32)', x + 0.5, r * bh + bh - 1.5, bw - 1, 1);
  }
  if (C.neon && H > 26) { fade(g, 0, 6, T, 10, 'rgba(0,0,0,0)', C.neon[1]); fade(g, 0, 16, T, 16, C.neon[1], 'rgba(0,0,0,0)'); box(g, C.neon[0], 0, 14, T, 3); box(g, '#ffffff', 0, 15, T, 1); for (const x of [T * 0.25, T * 0.75]) box(g, 'rgba(14,6,20,0.9)', x, 12, 3, 7); }
  if (C.ivy) ivy(g, T, H, C, v);
}
/** つた：上から垂れて、葉が重なる */
function ivy(g, T, H, C, v) {
  const n = Math.round(5 * C.ivy);
  for (let k = 0; k < n; k++) {
    const x0 = ((k + 0.2 + 0.6 * tileHash(k, v, 9291)) / n) * T, len = H * (0.35 + 0.6 * tileHash(v, k, 9292)) * (0.6 + 0.4 * C.ivy);
    for (let y = 0, s = 0; y < len; y += 4, s++) {
      const x = x0 + Math.sin(s * 0.9 + k * 2) * 3, r = (3.4 - 1.6 * (y / len)) * (0.8 + 0.5 * tileHash(k, s, 9293));
      wrap(T, x, 7, (sx) => {
        const dx = s % 2 ? 2.4 : -2.4;
        g.fillStyle = 'rgba(6,14,8,0.45)'; g.beginPath(); g.ellipse(sx + dx, y + 2, r * 1.3, r, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = C.leaf[(s + k) % C.leaf.length]; g.beginPath(); g.ellipse(sx + dx, y + 0.5, r * 1.2, r * 0.9, s % 2 ? 0.5 : -0.5, 0, Math.PI * 2); g.fill();
        box(g, 'rgba(230,255,210,0.35)', sx + dx - 1, y - 0.5, 1.5, 1);
        if (C.bloom && tileHash(s, k + v * 5, 9294) < 0.13) { g.fillStyle = C.bloom; for (let q = 0; q < 5; q++) { const a = q * 1.257; g.beginPath(); g.arc(sx - dx + Math.cos(a) * 1.7, y + Math.sin(a) * 1.7, 1.3, 0, Math.PI * 2); g.fill(); } box(g, '#ffe9a8', sx - dx - 0.5, y - 0.5, 1.5, 1.5); }
      });
    }
  }
}
/** コンクリート：打ち継ぎ・穴・雨だれ。neon：光る管 */
function concrete(g, T, H, C, v) {
  box(g, C.base, 0, 0, T, H);
  for (let k = 0; k < 40; k++) box(g, k % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,10,0.10)', tileHash(k, v, 9301) * T, tileHash(v, k, 9302) * H, 3, 2);
  const n = Math.max(1, Math.round(H / 50)), sh = H / n;
  for (let r = 0; r < n; r++) { bevel(g, 0, r * sh, T, sh, 0.2, 0.45); for (const x of [T * 0.25, T * 0.75]) { box(g, 'rgba(0,0,10,0.5)', x, r * sh + sh * 0.5, 3, 3); box(g, 'rgba(255,255,255,0.2)', x, r * sh + sh * 0.5 + 3, 3, 1); } }
  for (let k = 0; k < 4; k++) { const x = tileHash(k, v + 3, 9303) * T; fade(g, x, 0, 3 + 3 * tileHash(k, 5, 9304), H * (0.4 + 0.5 * tileHash(v, k, 9305)), 'rgba(8,0,18,0.34)', 'rgba(8,0,18,0)'); }
  if (C.neon && H > 26) { fade(g, 0, 6, T, 10, 'rgba(0,0,0,0)', C.neon[1]); fade(g, 0, 16, T, 16, C.neon[1], 'rgba(0,0,0,0)'); box(g, C.neon[0], 0, 14, T, 3); box(g, '#ffffff', 0, 15, T, 1); }
}
/** 中のつまった漆喰・コンクリート（溶けた壁の切り口。2026-12-31）：目地も積み方も無い。細かい砂つぶと、うすいむらだけ */
function solid(g, T, H, C, v) {
  box(g, C.base, 0, 0, T, H);
  for (let k = 0; k < 5; k++) { const x = tileHash(k, v, 9311) * T, y = tileHash(v, k, 9312) * H, r = 12 + 14 * tileHash(k, 3, 9313); wrap(T, x, r, (cx) => { const gr = g.createRadialGradient(cx, y, 0, cx, y, r); gr.addColorStop(0, k % 2 ? 'rgba(255,240,230,0.07)' : 'rgba(0,0,10,0.10)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(cx - r, y - r, r * 2, r * 2); }); }
  for (let k = 0; k < 60; k++) box(g, k % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,10,0.10)', tileHash(k, v, 9314) * T, tileHash(v, k, 9315) * H, 2, 1.4);
}
/** すでにある絵（ステージ 1 の、2 段ぶんの面）を、上から重ねる */
function tiled(g, T, H, C) {
  const src = C.src();
  if (!src) { box(g, C.base ?? '#4a3c5e', 0, 0, T, H); return; }
  for (let y = 0; y < H; y += src.height) g.drawImage(src, 0, y);
}

const PAINT = { ashlar, panel, plank, marble, iron, tiles, velvet, rubble, brick, concrete, solid, tiled };

/**
 * 仕上げ：上のふち石の影・下ほど陰る・床と接する所の暗さ
 *   under・foot：影の濃さ（0 なら無し）／lip：ふち石の前の面の高さ（影は、そのすぐ下から）
 */
function finish(g, T, H, { under = 0.62, foot = 0.5 } = {}, lip = 0) {
  g.save();
  g.globalCompositeOperation = 'multiply';
  if (under && H > lip + 4) {
    const u = `rgba(60,36,84,${under})`;
    if (lip > 2) box(g, u, 0, 0, T, lip - 1);
    fade(g, 0, lip - 1, T, Math.min(14, H - lip), u, 'rgba(60,36,84,0)');
  }
  fade(g, 0, H * 0.35, T, H * 0.65, 'rgba(66,42,92,0)', `rgba(66,42,92,${foot})`);
  g.restore();
  fade(g, 0, H - 6, T, 6, 'rgba(8,0,14,0)', 'rgba(8,0,14,0.45)');
}

/** 面の絵を描く（g：幅 T・高さ H のまっさらな絵）。lip：上のふち石の高さ（0 なら、ふち石の無い面） */
export function paintFace(g, T, H, face, v = 0, lip = 0) {
  PAINT[face.kind](g, T, H, face, v);
  if (face.kind === 'solid') return;   // 切り口：マスごとの影を付けると、積み木の目に見える
  finish(g, T, H, lip ? face : { ...face, under: 0 }, lip);
}
