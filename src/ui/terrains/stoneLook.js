// File: src/ui/terrains/stoneLook.js
// 地下迷宮の 2 枚（2026-12-31）の、壁・上面・床の絵：地下水路＝ぬれた大きな切り石／光るきのこの洞＝自然の岩肌と、土と苔の床
//   石の回廊の紫のれんがと、ひと目で違うように。壁は、高さぶんを 1 枚で描く（stone/walls.js の faceTile と同じ。ui/stone/gpu.js の faceImg に渡す）
//   となりのマスとの境目で、色と線がつながるように：境目をまたぐ石は、いつも同じ色・地層の線は、左右のはしで同じ高さ
import { cached, RISE } from '../dungeon3d.js';
import { tileHash } from '../mapRealism.js';
import { DECO, TILE } from '../../dungeon/tiles.js';

const N = 10;
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const css = (c, d = 0, a = 1) => `rgba(${c.map((v) => Math.max(0, Math.min(255, Math.round(v + d)))).join(',')},${a})`;
const rnd = (v, salt) => { let n = 0; return () => tileHash(v, n++, salt); };
const blob = (g, x, y, rx, ry, c0, c1) => { const gr = g.createRadialGradient(x - rx * 0.3, y - ry * 0.35, 1, x, y, Math.max(rx, ry)); gr.addColorStop(0, c0); gr.addColorStop(1, c1); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); };

// ---------------- 地下水路：ぬれた大きな切り石 ----------------
const CUT_TOP = [132, 150, 160], CUT_BOT = [58, 74, 84];
/** 切り石 1 つ：面の明暗・面取り・のみの跡 */
function block(g, x0, y0, x1, y1, k, tone, r, seam) {
  const c = mix(CUT_TOP, CUT_BOT, k), gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, css(c, tone + 9)); gr.addColorStop(1, css(c, tone - 9));
  g.fillStyle = gr; g.fillRect(x0, y0, x1 - x0, y1 - y0);
  g.fillStyle = 'rgba(226,250,255,0.2)'; g.fillRect(x0, y0, x1 - x0, 2);
  g.fillStyle = 'rgba(4,14,22,0.34)'; g.fillRect(x0, y1 - 2.4, x1 - x0, 2.4);
  if (!(seam & 1)) { g.fillStyle = 'rgba(226,250,255,0.12)'; g.fillRect(x0, y0, 1.6, y1 - y0); }
  if (!(seam & 2)) { g.fillStyle = 'rgba(4,14,22,0.26)'; g.fillRect(x1 - 1.8, y0, 1.8, y1 - y0); }
  g.lineWidth = 1;
  for (let n = 0; n < 4; n++) {   // のみの跡
    const x = x0 + 4 + r() * Math.max(1, x1 - x0 - 12), y = y0 + 5 + r() * Math.max(1, y1 - y0 - 12), l = 3 + r() * 6;
    g.strokeStyle = r() < 0.5 ? 'rgba(6,18,26,0.22)' : 'rgba(220,244,250,0.1)';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y - l * 0.35); g.stroke();
  }
}
function cutFace(T, v, tall) {
  return cached(`aqFace:${T}:${v}:${tall}`, T, RISE * tall, (g) => {
    const r = rnd(v, 8101), H = RISE * tall, rows = Math.round(H / 34), rh = H / rows;
    g.fillStyle = '#141f27'; g.fillRect(0, 0, T, H);
    for (let row = 0; row < rows; row++) {
      const y0 = Math.round(row * rh) + 1, y1 = Math.round((row + 1) * rh) - 1, k = row / (rows - 1);
      if (row % 2) block(g, 1, y0, T - 1, y1, k, (r() - 0.5) * 20, r, 0);
      else { const t = tileHash(row, 3, 8102) * 10 - 5; block(g, 0, y0, T / 2 - 1, y1, k, t, r, 1); block(g, T / 2 + 1, y0, T, y1, k, t, r, 2); }
    }
    // 横に走る帯（水路の石の目印）
    const by = Math.round(rh * 2) - 4;
    const gr = g.createLinearGradient(0, by, 0, by + 13);
    gr.addColorStop(0, '#b4c8ce'); gr.addColorStop(0.6, '#8298a2'); gr.addColorStop(1, '#4c626c');
    g.fillStyle = gr; g.fillRect(0, by, T, 13);
    g.fillStyle = 'rgba(240,255,255,0.4)'; g.fillRect(0, by, T, 1.6);
    g.fillStyle = 'rgba(4,14,22,0.42)'; g.fillRect(0, by + 13, T, 6);
    g.fillStyle = 'rgba(4,14,22,0.5)'; g.fillRect(T / 2 - 0.7, by, 1.4, 13);
    // 帯から垂れる苔と、つる
    if (v % 5 === 1 || v % 5 === 3) for (let n = 0; n < 7; n++) {
      const x = 4 + r() * (T - 8), l = 14 + r() * 40;
      g.strokeStyle = r() < 0.5 ? 'rgba(74,128,84,0.85)' : 'rgba(110,164,98,0.75)'; g.lineWidth = 1.6 + r() * 1.6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, by + 10); g.quadraticCurveTo(x + (r() - 0.5) * 7, by + 10 + l * 0.6, x + (r() - 0.5) * 5, by + 10 + l); g.stroke();
      if (r() < 0.4) { g.fillStyle = '#ff9cc8'; g.beginPath(); g.arc(x, by + 10 + l * 0.7, 1.9, 0, Math.PI * 2); g.fill(); }
    }
    // 水のしみた跡（すじ）と、ぬれた照り
    for (let n = 0; n < 2 + (v % 2); n++) {
      const x = 4 + r() * (T - 12), w = 3 + r() * 6, s = g.createLinearGradient(0, by + 14, 0, H);
      s.addColorStop(0, 'rgba(8,24,30,0.34)'); s.addColorStop(1, 'rgba(8,24,30,0.02)');
      g.fillStyle = s; g.fillRect(x, by + 14, w, H - by - 14);
      g.fillStyle = 'rgba(190,240,246,0.12)'; g.fillRect(x + w * 0.4, by + 20, 1.2, (H - by) * (0.4 + 0.4 * r()));
    }
    // 足もと：水気でぬれて暗く、苔が上ってくる
    const wet = g.createLinearGradient(0, H * 0.7, 0, H);
    wet.addColorStop(0, 'rgba(6,30,34,0)'); wet.addColorStop(1, 'rgba(6,30,34,0.5)');
    g.fillStyle = wet; g.fillRect(0, H * 0.7, T, H * 0.3);
    for (let n = 0; n < 15; n++) {
      const x = r() * T, y = H - 3 - Math.pow(r(), 1.8) * 46, s = 3 + r() * 7;
      g.fillStyle = n % 3 ? 'rgba(70,124,84,0.55)' : 'rgba(120,176,104,0.5)';
      for (const ox of [-T, 0, T]) { g.beginPath(); g.ellipse(x + ox, y, s, s * 0.5, 0, 0, Math.PI * 2); g.fill(); }
    }
    g.fillStyle = 'rgba(0,0,0,0.34)'; g.fillRect(0, 0, T, 2);
    const ao = g.createLinearGradient(0, H - 10, 0, H); ao.addColorStop(0, 'rgba(0,0,0,0)'); ao.addColorStop(1, 'rgba(0,0,0,0.45)');
    g.fillStyle = ao; g.fillRect(0, H - 10, T, 10);
  });
}
function cutCap(T, v) {
  return cached(`aqCap:${T}:${v}`, T, T, (g) => {
    const r = rnd(v, 8111);
    g.fillStyle = '#2c3a44'; g.fillRect(0, 0, T, T);
    for (let n = 0; n < 7; n++) blob(g, r() * T, r() * T, T * (0.12 + 0.16 * r()), T * (0.1 + 0.12 * r()), 'rgba(150,190,200,0.1)', 'rgba(150,190,200,0)');
    g.fillStyle = 'rgba(8,18,24,0.42)'; g.fillRect(0, T / 2 - 0.8, T, 1.6); g.fillRect(v % 2 ? T * 0.3 : T * 0.68, 0, 1.6, T / 2); g.fillRect(v % 2 ? T * 0.6 : T * 0.4, T / 2, 1.6, T / 2);
    for (let n = 0; n < 50; n++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.22)' : 'rgba(190,226,230,0.08)'; g.fillRect(Math.floor(r() * T), Math.floor(r() * T), r() < 0.8 ? 1 : 2, 1); }
    if (v % 3 === 0) for (let n = 0; n < 9; n++) { g.fillStyle = 'rgba(82,132,88,0.3)'; g.beginPath(); g.ellipse(10 + r() * (T - 20), 10 + r() * (T - 20), 3 + r() * 7, 2 + r() * 4, r() * 3, 0, Math.PI * 2); g.fill(); }
  });
}
/** 水ぎわの通路と小部屋の床：大きな敷石・目地の苔・水の側の縁石 */
function cutFloor(g, map, x, y, T) {
  const v = Math.floor(tileHash(x, y, 8121) * 14), px = x * T, py = y * T;
  g.drawImage(cached(`aqFloor:${T}:${v}`, T, T, (c) => {
    const r = rnd(v, 8122);
    c.fillStyle = '#1b262d'; c.fillRect(0, 0, T, T);
    const slab = (x0, y0, w, h) => {
      const t = (r() - 0.5) * 20, b = r() < 0.25 ? [82, 102, 104] : [84, 98, 110], gr = c.createLinearGradient(x0, y0, x0 + w, y0 + h);
      gr.addColorStop(0, css(b, t + 8)); gr.addColorStop(1, css(b, t - 8));
      c.fillStyle = gr; c.fillRect(x0 + 1, y0 + 1, w - 2, h - 2);
      c.fillStyle = 'rgba(226,250,255,0.16)'; c.fillRect(x0 + 1, y0 + 1, w - 2, 1.2); c.fillRect(x0 + 1, y0 + 1, 1.2, h - 2);
      c.fillStyle = 'rgba(2,10,16,0.34)'; c.fillRect(x0 + 1, y0 + h - 2.4, w - 2, 1.4); c.fillRect(x0 + w - 2.4, y0 + 1, 1.4, h - 2);
      for (let n = 0; n < w * h / 90; n++) { c.fillStyle = r() < 0.6 ? 'rgba(0,0,0,0.13)' : 'rgba(220,246,250,0.08)'; c.fillRect(x0 + 2 + r() * (w - 5), y0 + 2 + r() * (h - 5), 1.4, 1); }
    };
    const a = Math.round(T * (0.42 + 0.16 * r()));
    if (v % 4 === 0) slab(0, 0, T, T);
    else if (v % 4 === 1) { slab(0, 0, a, T); slab(a, 0, T - a, T); }
    else if (v % 4 === 2) { slab(0, 0, T, a); slab(0, a, T, T - a); }
    else { slab(0, 0, T, a); slab(0, a, T - a, T - a); slab(T - a, a, a, T - a); }
    if (r() < 0.5) { c.fillStyle = 'rgba(84,140,92,0.4)'; for (let n = 0; n < 6; n++) { c.beginPath(); c.ellipse(r() < 0.5 ? r() * 5 : T - r() * 5, r() * T, 2 + r() * 3, 3 + r() * 5, 0, 0, Math.PI * 2); c.fill(); } }
    if (r() < 0.55) blob(c, T * (0.3 + 0.4 * r()), T * (0.3 + 0.4 * r()), T * 0.3, T * 0.17, 'rgba(176,232,240,0.16)', 'rgba(176,232,240,0)');   // ぬれた照り
  }), px, py, T, T);
  // 縁石：水に面した側（水の深さと、歩ける所のはしが、ひと目で分かるように）
  const wet = (dx, dy) => map.tileAt(x + dx, y + dy) === TILE.WALL && map.decoAt(x + dx, y + dy) === DECO.WATER, B = 10;
  const curb = (x0, y0, w, h, lit) => {
    g.fillStyle = '#9fb3ba'; g.fillRect(x0, y0, w, h);
    g.fillStyle = 'rgba(238,254,255,0.5)'; if (lit) g.fillRect(x0, y0, w > h ? w : 1.4, w > h ? 1.4 : h);
    g.fillStyle = 'rgba(8,20,28,0.55)';
    if (w > h) { g.fillRect(x0, y0 + (lit ? h - 1.2 : 0), w, 1.2); g.fillRect(x0 + (y % 2 ? T * 0.25 : T * 0.75), y0, 1.2, h); } else { g.fillRect(x0 + (lit ? w - 1.2 : 0), y0, 1.2, h); g.fillRect(x0, y0 + (x % 2 ? T * 0.25 : T * 0.75), w, 1.2); }
  };
  if (wet(0, 1)) curb(px, py + T - B, T, B, true);
  if (wet(0, -1)) curb(px, py, T, B, false);
  if (wet(1, 0)) curb(px + T - B, py, B, T, true);
  if (wet(-1, 0)) curb(px, py, B, T, false);
}

// ---------------- 光るきのこの洞：自然の岩肌と、土の床 ----------------
const GLOWS = [[120, 240, 210], [178, 156, 255], [255, 146, 214]];
/** 小さな光る菌（壁の棚・床の丸） */
function spark(g, x, y, s, c) { blob(g, x, y, s * 3.4, s * 3.4, css(c, 0, 0.34), css(c, 0, 0)); g.fillStyle = css(c, 30); g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(x - s * 0.4, y - s * 0.5, s * 0.6, s * 0.6); }
function rockFace(T, v, tall) {
  return cached(`fuFace:${T}:${v}:${tall}`, T, RISE * tall, (g) => {
    const r = rnd(v, 8131), H = RISE * tall, L = 7, top = [142, 126, 110], bot = [50, 44, 46];
    g.fillStyle = css(top); g.fillRect(0, 0, T, H);
    // 地層：はしの高さはどの絵も同じ。まん中で、うねる
    const edge = Array.from({ length: L + 1 }, (_, n) => H * (n / L) * (0.9 + 0.1 * (n / L)) + (n && n < L ? tileHash(n, 5, 8132) * 12 - 6 : 0));
    for (let n = 0; n < L; n++) {
      const y0 = edge[n], c = mix(top, bot, n / (L - 1)), t = tileHash(n, 7, 8133) * 18 - 9, a = r() * 9 - 4.5, b = r() * 11 - 5.5, line = (yy, ka, kb) => { g.moveTo(0, yy); g.bezierCurveTo(T * 0.3, yy + ka * 2, T * 0.66, yy + kb * 2, T, yy); };
      g.fillStyle = css(c, t); g.beginPath(); line(y0, a, b); g.lineTo(T, H); g.lineTo(0, H); g.closePath(); g.fill();
      if (!n) continue;
      g.lineWidth = 2.6; g.strokeStyle = 'rgba(12,8,20,0.42)'; g.beginPath(); line(y0 - 1.6, a, b); g.stroke();
      g.lineWidth = 1.5; g.strokeStyle = 'rgba(246,232,240,0.2)'; g.beginPath(); line(y0 + 1.2, a, b); g.stroke();
    }
    for (let n = 0; n < 7; n++) { const x = 9 + r() * (T - 18), y = 14 + r() * (H - 30), s = 7 + r() * 11; blob(g, x, y, s, s * 0.8, `rgba(255,240,250,${(0.13 * (1 - y / H) + 0.05).toFixed(3)})`, 'rgba(255,240,250,0)'); g.strokeStyle = 'rgba(10,6,18,0.26)'; g.lineWidth = 1.3; g.beginPath(); g.ellipse(x, y, s, s * 0.8, 0, 0.3, 2.3); g.stroke(); }   // こぶ
    g.lineWidth = 1.1; g.strokeStyle = 'rgba(8,4,16,0.4)';
    for (let n = 0; n < 2; n++) { let x = 8 + r() * (T - 16), y = r() * H * 0.8; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 4; j++) { x = Math.max(3, Math.min(T - 3, x + (r() - 0.5) * 16)); y += 8 + r() * 12; g.lineTo(x, y); } g.stroke(); }
    for (let n = 0; n < 2 + (v % 3); n++) {   // 垂れる根
      const x = 5 + r() * (T - 10), l = 26 + r() * 74;
      g.lineCap = 'round'; g.strokeStyle = '#4a3840'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 5, l * 0.4, x - 6, l * 0.7, x + 2, l); g.stroke();
      g.strokeStyle = 'rgba(206,172,176,0.4)'; g.lineWidth = 0.9; g.stroke();
    }
    if (v % 5 < 3) for (let n = 0, c = GLOWS[v % 3], x0 = 12 + r() * (T - 24), y0 = H * (0.42 + 0.34 * r()); n < 3 + (v % 2); n++) {   // 棚になった、光るきのこ
      const x = Math.max(9, Math.min(T - 9, x0 + (r() - 0.5) * 26)), y = y0 + n * 11 - 12, w = 5 + r() * 5;
      blob(g, x, y, w * 3.2, w * 2.8, css(c, 0, 0.26), css(c, 0, 0));
      g.fillStyle = css(c, -50); g.beginPath(); g.ellipse(x, y, w, w * 0.62, 0, 0, Math.PI); g.fill();
      g.fillStyle = css(c, 10); g.beginPath(); g.ellipse(x, y, w, w * 0.34, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(x - w * 0.25, y - 0.6, w * 0.45, w * 0.12, 0, 0, Math.PI * 2); g.fill();
    }
    for (let n = 0; n < 14; n++) { const x = r() * T, y = H - 2 - Math.pow(r(), 1.7) * 38, s = 3 + r() * 6; g.fillStyle = n % 3 ? 'rgba(52,106,96,0.5)' : 'rgba(96,160,132,0.42)'; for (const ox of [-T, 0, T]) { g.beginPath(); g.ellipse(x + ox, y, s, s * 0.55, 0, 0, Math.PI * 2); g.fill(); } }
    const ao = g.createLinearGradient(0, H - 12, 0, H); ao.addColorStop(0, 'rgba(0,0,0,0)'); ao.addColorStop(1, 'rgba(0,0,0,0.5)');
    g.fillStyle = ao; g.fillRect(0, H - 12, T, 12);
  });
}
function rockCap(T, v) {
  return cached(`fuCap:${T}:${v}`, T, T, (g) => {
    const r = rnd(v, 8141);
    g.fillStyle = '#332d2c'; g.fillRect(0, 0, T, T);
    for (let n = 0; n < 9; n++) { const s = T * (0.1 + 0.14 * r()), x = s + r() * (T - s * 2), y = s + r() * (T - s * 2); blob(g, x, y, s, s * 0.8, 'rgba(214,190,214,0.13)', 'rgba(214,190,214,0)'); }
    for (let n = 0; n < 60; n++) { g.fillStyle = r() < 0.55 ? 'rgba(0,0,0,0.24)' : 'rgba(220,206,230,0.07)'; g.fillRect(Math.floor(r() * T), Math.floor(r() * T), r() < 0.8 ? 1 : 2, 1); }
    for (let n = 0; n < 8; n++) { g.fillStyle = 'rgba(58,110,98,0.26)'; g.beginPath(); g.ellipse(8 + r() * (T - 16), 8 + r() * (T - 16), 3 + r() * 7, 2 + r() * 5, r() * 3, 0, Math.PI * 2); g.fill(); }
    if (v % 3 === 0) for (let n = 0; n < 3; n++) spark(g, 12 + r() * (T - 24), 12 + r() * (T - 24), 1.6 + r() * 1.2, GLOWS[(v + n) % 3]);
  });
}
/** 洞の床：踏みかためた土・苔・小石・白い菌の糸。マスの境目に、線を作らない */
function soilFloor(g, map, x, y, T) {
  const v = Math.floor(tileHash(x, y, 8151) * 16), px = x * T, py = y * T;
  g.drawImage(cached(`fuFloor:${T}:${v}`, T, T, (c) => {
    const r = rnd(v, 8152);
    c.fillStyle = '#625a50'; c.fillRect(0, 0, T, T);
    for (let n = 0; n < 10; n++) { const s = 8 + r() * 14, X = s + r() * (T - s * 2), Y = s * 0.7 + r() * (T - s * 1.4), k = n % 3; blob(c, X, Y, s, s * 0.7, k === 0 ? 'rgba(30,22,36,0.28)' : k === 1 ? 'rgba(150,132,150,0.2)' : 'rgba(74,126,112,0.3)', 'rgba(90,80,96,0)'); }
    for (let n = 0; n < 70; n++) { c.fillStyle = r() < 0.55 ? 'rgba(18,12,24,0.26)' : 'rgba(226,212,230,0.12)'; c.fillRect(r() * (T - 2), r() * (T - 2), r() < 0.8 ? 1.2 : 2, 1.1); }
    for (let n = 0; n < 3 + (v % 3); n++) { const X = 7 + r() * (T - 14), Y = 7 + r() * (T - 14), s = 1.8 + r() * 2.6; c.fillStyle = 'rgba(12,8,18,0.4)'; c.beginPath(); c.ellipse(X + 1, Y + 1.4, s * 1.2, s * 0.8, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = r() < 0.5 ? '#8a7e8e' : '#766a7c'; c.beginPath(); c.ellipse(X, Y, s * 1.2, s * 0.8, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = 'rgba(255,246,255,0.3)'; c.fillRect(X - s * 0.6, Y - s * 0.6, s * 0.8, 0.9); }
    if (v % 4 === 1) { c.strokeStyle = 'rgba(236,226,240,0.2)'; c.lineWidth = 0.9; for (let n = 0; n < 5; n++) { let X = T / 2 + (r() - 0.5) * 12, Y = T / 2 + (r() - 0.5) * 12; c.beginPath(); c.moveTo(X, Y); for (let j = 0; j < 4; j++) { X += (r() - 0.5) * 18; Y += (r() - 0.5) * 18; c.lineTo(Math.max(3, Math.min(T - 3, X)), Math.max(3, Math.min(T - 3, Y))); } c.stroke(); } }
  }), px, py, T, T);
  // 光る小さな菌：マスごとに、数も並びも変える（床の絵の種類に描くと、同じかたまりが並んで見えた）
  if (tileHash(y, x, 8154) < 0.2) { const h = (k) => tileHash(x * 3 + k, y * 5 + k, 8155), n = 2 + Math.floor(h(0) * 4), a0 = h(1) * 6.28, c = GLOWS[Math.floor(tileHash(x >> 2, y >> 2, 8156) * 3)]; for (let k = 0; k < n; k++) { const a = a0 + k * (1.2 + h(k + 2)), q = T * (0.06 + 0.2 * h(k + 9)); spark(g, px + T * (0.34 + 0.32 * h(20)) + Math.cos(a) * q, py + T * (0.34 + 0.32 * h(21)) + Math.sin(a) * q * 0.7, 1 + 1.7 * h(k + 15), c); } }
}

/** 地形 → 絵。bare：石積みの出っぱり・燭台・旗を付けない（自然の岩） */
/** 溶けた岩の中（切り口。ui/view/cutRow.js）：土と、うまった石。石積みに見せない。4 段ぶんの高さを 1 枚で・5 通り。左右のはしには石を置かないので、どれもつながる */
const rockSect = (T, at) => cached(`fuSect:${T}:${Math.floor(tileHash(at, 7, 8170) * 5)}`, T, T * 4, (g) => {
  const H = T * 4, r = rnd(Math.floor(tileHash(at, 7, 8170) * 5), 8171), wrap = (f) => { for (const oy of [-H, 0, H]) { g.save(); g.translate(0, oy); f(); g.restore(); } };
  g.fillStyle = '#6a5a4c'; g.fillRect(0, 0, T, H);
  for (let n = 0; n < 22; n++) { const s = 11 + r() * 10, x = s + r() * (T - 2 * s), y = r() * H, c = n % 2 ? '40,30,26' : '176,150,124'; wrap(() => blob(g, x, y, s, s * 0.7, `rgba(${c},0.3)`, `rgba(${c},0)`)); }
  for (let n = 0; n < 25; n++) {
    const rx = 3 + r() ** 1.6 * 11, x = rx + 2 + r() * (T - 2 * rx - 4), y = r() * H, ry = rx * (0.5 + 0.25 * r()), a = (r() - 0.5) * 0.9, t = (r() - 0.5) * 24;
    wrap(() => { g.fillStyle = 'rgba(24,16,16,0.5)'; g.beginPath(); g.ellipse(x + 0.8, y + 1.8, rx + 1, ry + 1, a, 0, Math.PI * 2); g.fill(); g.fillStyle = css([136, 120, 104], t); g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(255,240,222,0.34)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(x, y, rx - 1, ry - 1, a, Math.PI * 1.05, Math.PI * 1.75); g.stroke(); });
  }
  for (let n = 0; n < 240; n++) { g.fillStyle = r() < 0.6 ? 'rgba(20,12,12,0.26)' : 'rgba(255,236,214,0.12)'; g.fillRect(Math.floor(r() * T), Math.floor(r() * H), r() < 0.8 ? 1 : 2, 1); }
});
const LOOKS = {
  aqueduct: { face: (x, y, T, tall) => cutFace(T, Math.floor(tileHash(x, y, 8161) * N), tall), cap: (x, y, T) => cutCap(T, Math.floor(tileHash(x, y, 8162) * N)), floor: cutFloor, rim: '#a9c0c6' },
  fungus: { face: (x, y, T, tall) => rockFace(T, Math.floor(tileHash(x, y, 8163) * N), tall), cap: (x, y, T) => rockCap(T, Math.floor(tileHash(x, y, 8164) * N)), floor: soilFloor, rim: '#978872', foot: 'cave', bare: true, sect: rockSect }
};
export const stoneLookOf = (map) => (map.stageId === 'dungeon' && LOOKS[map.terrain]) || null;
