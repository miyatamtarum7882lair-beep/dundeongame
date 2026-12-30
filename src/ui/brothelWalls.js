// File: src/ui/brothelWalls.js
// 淫魔城の、部屋ごとの壁の絵（style ごとに 1 つ。どの部屋がどれかは、ui/castleView.castleWallStyle）
//   渡るもの：g 描く先（幅 T・高さ H）・v 絵の種類（0〜。マスごとに変わる）・style 名前・bare 飾りを描かない（鏡・燭台の掛かるマス）
//   2026-12-31：H は、壁の高さいっぱい（76 ドット × 段の数）。前は 76 ドットの絵を段の数だけ縦に重ねていて、窓・黒板・タンクが上下に
//     2 つずつ並び、ビルの窓のように見えた。いまは、窓は 1 つの壁に 1 つ。人の背の高さの飾りは、床から数える（H - …）
//   壁を足すとき：ここに 1 つ足す。下地はいつもの石積み（stone）。下地がいらない壁は BARE に、腰板のいらない壁は NO_DADO に
import { winSky } from './atmosphere.js';   // 窓の外の空は、その階の時刻（2026-12-24）
import { tileHash } from './mapRealism.js';

const TIER = 76;   // 壁の 1 段（絵のドット）
export const BARE = new Set(['flesh', 'womb', 'hedge', 'tank', 'tile']);   // 石積みの下地がいらない壁
export const NO_DADO = new Set([...BARE, 'cell', 'velvet', 'curtain', 'gold']);   // 腰板を描かない壁
/** 腰板の上のはし（絵のドット。上から）。人の腰の高さまで */
const dadoTop = (H) => H - Math.min(36, Math.round(H * 0.24));
/** 高窓の上と下（壁の高さの割合。上から）。床に落ちる窓の光（ui/windowLight.js）も、ここから */
export const castleWindowSpan = (tall) => { const H = TIER * tall; return { v0: 0.11, v1: (dadoTop(H) - 12) / H }; };
export const CASTLE_WINDOW_W = 0.5;   // 窓の幅（マスの割合）

/** 葉の層（生け垣・蔦）：n 枚の葉を、まだらに。r：葉の大きさ */
export function leafLayer(g, w, h, v, n, cols, r, seed) {
  for (let k = 0; k < n; k++) {
    const lx = tileHash(k, v, seed) * w;
    const ly = tileHash(v, k, seed + 1) * h;
    g.fillStyle = cols[k % cols.length];
    g.beginPath(); g.ellipse(lx, ly, r + tileHash(k, 7, seed + 2) * 2, r * 0.7, tileHash(k, 9, seed + 3) * Math.PI, 0, Math.PI * 2); g.fill();
  }
}

/** 小さなハート（8 × 8。s：倍） */
function heart(g, x, y, s = 1) {
  for (const [a, b, w, h] of [[0, 0, 3, 3], [5, 0, 3, 3], [0, 2, 8, 3], [1, 5, 6, 1], [2, 6, 4, 1], [3, 7, 2, 1]]) g.fillRect(x + a * s, y + b * s, w * s, h * s);
}
/** 縦のぼかし */
function fade(g, x, y, w, h, stops) {
  const gr = g.createLinearGradient(0, y, 0, y + h);
  stops.forEach(([at, c]) => gr.addColorStop(at, c));
  g.fillStyle = gr;
  g.fillRect(x, y, w, h);
}
/** 先のとがったアーチの形（窓・色ガラス） */
function lancet(g, x, y0, w, y1) {
  g.beginPath(); g.moveTo(x, y1); g.lineTo(x, y0 + w * 0.8);
  g.quadraticCurveTo(x, y0 + w * 0.25, x + w / 2, y0); g.quadraticCurveTo(x + w, y0 + w * 0.25, x + w, y0 + w * 0.8);
  g.lineTo(x + w, y1); g.closePath();
}

/** 石積みの下地（上ほど明るい）。tone：上と下の色 */
export function stoneCourses(g, T, H, v, tone = ['#3a2244', '#1e1026']) {
  fade(g, 0, 0, T, H, [[0, tone[0]], [1, tone[1]]]);
  const rowH = 12;
  for (let r = 0, y = 4; y < H; r++, y += rowH) {   // 段ごとに半分ずらした目地
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(0, y, T, 1);
    for (let x = (r % 2) * (T / 4); x < T; x += T / 2) g.fillRect(Math.round(x), y, 1, rowH);
    g.fillStyle = 'rgba(255,190,230,0.06)';
    g.fillRect(0, y + 1, T, 1);
    for (let k = 0; k < 3; k++) {   // 石のまだら
      g.fillStyle = tileHash(r, k + v * 7, 1911) < 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(200,150,220,0.07)';
      g.fillRect(Math.floor(tileHash(r, k, 1912 + v) * (T - 4)), y + 3 + Math.floor(tileHash(k, r, 1913) * (rowH - 5)), 3, 2);
    }
  }
  g.fillStyle = 'rgba(0,0,0,0.4)';   // 天井の際の影
  g.fillRect(0, 0, T, 4);
}
/** 腰板：沈んだ鏡板と、金の線 */
export function dado(g, T, H) {
  const y = dadoTop(H), h = H - y, ph = h - 13;
  g.fillStyle = '#160a1b'; g.fillRect(0, y, T, h);
  fade(g, 0, y, T, h, [[0, 'rgba(255,190,230,0.08)'], [1, 'rgba(0,0,0,0.35)']]);
  if (ph > 8) for (const x of [4, T / 2 + 2]) {
    const w = T / 2 - 6;
    g.fillStyle = 'rgba(0,0,0,0.38)'; g.fillRect(x, y + 6, w, ph);
    g.fillStyle = 'rgba(255,190,230,0.12)'; g.fillRect(x, y + 5 + ph, w, 1); g.fillRect(x + w - 1, y + 6, 1, ph);
  }
  g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, y - 2, T, 2);
  g.fillStyle = '#c9a24a'; g.fillRect(0, y, T, 1.5);
}

export const ROOM_WALLS = {
  /** いつもの石積み：0・3 は桃色の垂れ幕（ハートの紋章）、5 は色ガラスの細い窓 */
  stone({ g, T, H, v, bare }) {
    if (bare) return;
    if (v === 0 || v === 3) {   // 上から下がって、先がとがる
      const bw = Math.round(T * 0.42), bx = Math.round((T - bw) / 2), y0 = 9;
      const bh = Math.round((dadoTop(H) - y0) * 0.72), mid = bx + bw / 2;
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.moveTo(bx + 3, y0 + 3); g.lineTo(bx + bw + 3, y0 + 3); g.lineTo(bx + bw + 3, y0 + bh + 3); g.lineTo(mid + 3, y0 + bh + 13); g.lineTo(bx + 3, y0 + bh + 3); g.fill();   // 壁に落ちる影
      const gr = g.createLinearGradient(bx, 0, bx + bw, 0);
      gr.addColorStop(0, '#8c2256'); gr.addColorStop(0.3, '#c03a7c'); gr.addColorStop(0.62, '#a82c68'); gr.addColorStop(1, '#7c1c4a');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(bx, y0); g.lineTo(bx + bw, y0); g.lineTo(bx + bw, y0 + bh); g.lineTo(mid, y0 + bh + 10); g.lineTo(bx, y0 + bh); g.fill();
      g.strokeStyle = '#ffd36b'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(bx + 2, y0 + 3); g.lineTo(bx + 2, y0 + bh - 1); g.lineTo(mid, y0 + bh + 7); g.lineTo(bx + bw - 2, y0 + bh - 1); g.lineTo(bx + bw - 2, y0 + 3); g.stroke();
      g.fillStyle = '#caa04a'; g.fillRect(bx - 3, y0 - 2, bw + 6, 3);   // 竿
      const s = H > TIER ? 1.5 : 1;
      g.fillStyle = '#ffd6ec'; heart(g, mid - 4 * s, y0 + bh * 0.3, s);
      return;
    }
    if (v !== 5) return;
    const ww = 12, wx = T / 2 - ww / 2, y0 = Math.round(H * 0.14), y1 = Math.round(H * 0.62), cols = ['#ff7ac0', '#c98aff', '#ffd36b', '#8fd0ff'];
    g.fillStyle = '#1a0a12'; lancet(g, wx - 2, y0 - 3, ww + 4, y1 + 2); g.fill();
    g.save(); lancet(g, wx, y0, ww, y1); g.clip();
    g.globalAlpha = 0.8;
    for (let y = y0, r = 0; y < y1; y += 5, r++) for (let x = 0; x < ww; x += 4) { g.fillStyle = cols[(x / 4 + r) % cols.length]; g.fillRect(wx + x, y, 3.4, 4.4); }
    g.restore();
  },

  /** 寝室の垂れ布。curtain（嬌声の寝所）は、布の向こうに影 */
  velvet({ g, T, H, v, style, bare }) {
    const base = style === 'curtain' ? ['#c0306e', '#7a1840'] : ['#7a1a48', '#3e0c26'];
    for (let i = 0; i < 6; i++) {   // ひだ
      const x0 = Math.round(i * T / 6);
      const gr = g.createLinearGradient(x0, 0, x0 + T / 6, 0);
      gr.addColorStop(0, base[1]); gr.addColorStop(0.5, base[0]); gr.addColorStop(1, base[1]);
      g.fillStyle = gr;
      g.fillRect(x0, 4, Math.ceil(T / 6), H - 10);
    }
    fade(g, 0, 4, T, H - 10, [[0, 'rgba(0,0,0,0.28)'], [0.12, 'rgba(0,0,0,0)'], [0.7, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.42)']]);
    g.fillStyle = '#ffd36b';
    g.fillRect(0, 4, T, 2);
    for (let x = 4; x < T; x += T / 6) g.fillRect(x - 1, 2, 2, 4);   // 吊り輪
    if (bare) return;
    if (style === 'curtain') {
      // 布の向こうの、重なった影（ゆれているように見える二つの形）
      const oy = H - TIER;
      g.fillStyle = 'rgba(40,0,20,0.45)';
      const sx = 14 + (v % 3) * 6;
      for (const [dx, dy, a, b, r] of [[0, 34, 7, 10, 0], [2, 54, 11, 14, 0], [22, 40, 7, 10, -0.3], [18, 58, 12, 12, -0.3]]) { g.beginPath(); g.ellipse(sx + dx, oy + dy, a, b, r, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = 'rgba(255,214,236,0.5)';
      heart(g, T / 2 - 6, H * 0.16, 1.5);
    } else if (v % 2 === 0) {
      const y = H * 0.55;   // 金のふさ（たばね紐）
      g.fillStyle = '#c9a24a'; g.fillRect(T / 2 - 8, y, 16, 2.5); g.fillRect(T / 2 - 2, y, 4, 12);
      g.fillStyle = '#ffe08a'; g.fillRect(T / 2 - 2, y + 3, 4, 2);
    }
  },

  /** 魔香の間：壁のくぼみに香炉。立ちのぼる桃色の煙が、壁を這う */
  incense({ g, T, H, v, bare }) {
    fade(g, 0, 0, T, H, [[0, 'rgba(255,143,192,0.32)'], [1, 'rgba(255,143,192,0)']]);
    if (bare) return;
    const y = H - 46;   // 香炉の足もと（腰板の少し上）
    g.fillStyle = '#1a0a18';
    g.fillRect(T / 2 - 10, y - 26, 20, 26);
    g.beginPath(); g.arc(T / 2, y - 26, 10, Math.PI, 0); g.fill();
    g.fillStyle = 'rgba(255,190,230,0.16)'; g.fillRect(T / 2 - 12, y, 24, 2);
    g.fillStyle = '#c9a24a';   // 金の香炉
    g.fillRect(T / 2 - 6, y - 10, 12, 6);
    g.fillRect(T / 2 - 4, y - 4, 8, 3);
    g.fillStyle = '#ff4f9a';
    g.fillRect(T / 2 - 2, y - 13, 4, 3);
    const n = Math.max(6, Math.floor((y - 24) / 6));
    for (const [w, a] of [[4, 0.16], [1.8, 0.55]]) {
      g.strokeStyle = `rgba(255,190,220,${a})`;
      g.lineWidth = w;
      g.beginPath(); g.moveTo(T / 2, y - 14);
      for (let k = 1; k <= n; k++) g.lineTo(T / 2 + Math.sin(k * 0.9 + v) * Math.min(12, 2 + k), y - 14 - k * 6);
      g.stroke();
    }
  },

  /** 城門前の生け垣：葉を重ねて、奥ほど暗く・手前の葉に光。ばら */
  hedge({ g, T, H, v }) {
    const n = H / TIER;
    fade(g, 0, 0, T, H, [[0, '#2a5a2c'], [1, '#10281a']]);
    leafLayer(g, T, H, v, Math.round(90 * n), ['#173c1c', '#1d4a22', '#24562a'], 3, 3311);   // 奥の葉
    leafLayer(g, T, H, v, Math.round(70 * n), ['#2f6a34', '#3a7a3c', '#2a6030'], 4, 3312);   // 中の葉
    leafLayer(g, T, H, v, Math.round(34 * n), ['#4f9a4a', '#5fae52', '#3e8a40'], 4, 3313);   // 手前の葉（光が当たる）
    for (let k = 0; k < Math.round(4 * n); k++) {   // ばら
      const rx = 6 + Math.floor(tileHash(k, v, 3303) * (T - 12));
      const ry = 10 + Math.floor(tileHash(v, k, 3304) * (H - 26));
      g.fillStyle = k % 4 === 1 ? '#ffd6ec' : '#ff5f9e';
      g.beginPath(); g.arc(rx, ry, 3.2, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(120,0,40,0.5)'; g.fillRect(rx - 1, ry - 1, 2, 2);
      g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(rx - 2, ry - 2, 1, 1);
    }
    fade(g, 0, 0, T, H, [[0, 'rgba(255,255,230,0.1)'], [0.4, 'rgba(0,0,0,0)'], [1, 'rgba(0,10,0,0.5)']]);
  },

  /** 浴場のタイル：腰の高さに、金の線の帯 */
  tile({ g, T, H, v }) {
    g.fillStyle = '#3a3a5e';
    g.fillRect(0, 0, T, H);
    const band = dadoTop(H);
    for (let y = 4, r = 0; y < H - 4; y += 8, r++) for (let x = r % 2 ? 4 : 0; x < T; x += 8) {
      const low = y > band;
      g.fillStyle = tileHash(x, y, 3101 + v) < 0.5 ? (low ? '#5a4a7a' : '#4a4a72') : (low ? '#524470' : '#44446a');
      g.fillRect(x, y, 7, 7);
      g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x, y, 7, 1);
    }
    g.fillStyle = '#c9a24a'; g.fillRect(0, band, T, 2);
    fade(g, 0, 0, T, H, [[0, 'rgba(10,0,24,0.4)'], [0.3, 'rgba(0,0,0,0)'], [1, 'rgba(255,255,255,0.16)']]);
  },

  /** 宝物庫：棚に積まれた金貨と、宝の小箱 */
  gold({ g, T, H, v, bare }) {
    if (bare) return;
    g.fillStyle = '#2a1e10';
    g.fillRect(4, 14, T - 8, H - 28);
    for (let sy = 32, r = 0; sy < H - 16; sy += 21, r++) {
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(4, sy - 18, T - 8, 4);
      g.fillStyle = '#5a3e20'; g.fillRect(4, sy, T - 8, 3);
      g.fillStyle = '#8a6434'; g.fillRect(4, sy, T - 8, 1);
      if ((r + v) % 4 === 1) {   // 宝の小箱
        const x = 10 + Math.floor(tileHash(r, v, 3203) * (T - 34));
        g.fillStyle = '#7a1c40'; g.fillRect(x, sy - 11, 16, 11); g.fillStyle = '#ffd36b'; g.fillRect(x, sy - 7, 16, 2); g.fillRect(x + 6, sy - 8, 4, 5);
        continue;
      }
      for (let k = 0; k < 6; k++) {
        const hh = 3 + Math.floor(tileHash(sy, k, 3202 + v) * 9);
        g.fillStyle = tileHash(k, sy, 3201 + v) < 0.5 ? '#ffe08a' : '#c9a24a';
        g.fillRect(7 + k * 6, sy - hh, 5, hh);
        g.fillStyle = 'rgba(90,50,0,0.35)'; for (let q = 2; q < hh; q += 2) g.fillRect(7 + k * 6, sy - q, 5, 0.7);
      }
    }
  },

  /** 地下牢：鉄の輪と、垂れた鎖 */
  cell({ g, T, H, v, bare }) {
    fade(g, 0, 0, T, H, [[0, 'rgba(0,0,0,0.5)'], [0.5, 'rgba(0,0,0,0.3)'], [1, 'rgba(0,0,0,0.42)']]);
    if (bare) return;
    const y = H - TIER + 16;
    g.strokeStyle = '#6a6070';
    g.lineWidth = 2;
    g.beginPath(); g.arc(T / 2, y, 5, 0, Math.PI * 2); g.stroke();
    for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(T / 2 + (k % 2 ? 1 : -1), y + 9 + k * 5, 2, 3, 0, 0, Math.PI * 2); g.stroke(); }
    if (v % 2) { g.fillStyle = 'rgba(255,79,163,0.35)'; heart(g, T / 2 - 4, y - 24); }
  },

  /** 教室の黒板：となりのマスへつながる、長い 1 枚。字と絵は、マスごとに */
  board({ g, T, H, v, bare }) {
    if (bare) return;
    const y1 = dadoTop(H) - 8, h = Math.min(56, Math.round(H * 0.44)), y = y1 - h;
    g.fillStyle = '#6b4a32'; g.fillRect(0, y - 4, T, h + 8);
    g.fillStyle = '#8a6444'; g.fillRect(0, y - 4, T, 1.5);
    g.fillStyle = '#1e3028'; g.fillRect(0, y, T, h);
    fade(g, 0, y, T, h, [[0, 'rgba(255,255,255,0.05)'], [1, 'rgba(255,255,255,0.12)']]);   // 消したあとの粉
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, y, 1, h);   // 板の継ぎ目
    g.fillStyle = '#7d5a3c'; g.fillRect(0, y1 + 1, T, 4); g.fillStyle = '#f4ecff'; g.fillRect(10 + (v * 7) % 20, y1, 7, 1.6);   // 粉受けと白墨
    const cx = T / 2, cy = y + h / 2;
    g.strokeStyle = 'rgba(244,236,255,0.7)'; g.fillStyle = 'rgba(244,236,255,0.6)'; g.lineWidth = 1;
    const line = (yy, w, x = 6) => { for (let q = x; q < x + w; q += 5) g.fillRect(q, yy + ((q * 3) % 2), 3.4, 1.1); };
    if (v === 1) { g.beginPath(); g.arc(cx, cy, 13, 0, Math.PI * 2); g.moveTo(cx - 11, cy + 7); g.lineTo(cx, cy - 13); g.lineTo(cx + 11, cy + 7); g.closePath(); g.stroke(); }
    else if (v === 3) { g.beginPath(); g.moveTo(8, y + 8); g.lineTo(8, y1 - 8); g.lineTo(T - 6, y1 - 8); g.moveTo(9, y1 - 11); g.quadraticCurveTo(cx, y1 - 14, T - 10, y + 10); g.stroke(); g.fillStyle = 'rgba(255,159,208,0.75)'; heart(g, T - 16, y + 5); }
    else { for (let k = 0; k < 4; k++) line(y + 9 + k * 9, [34, 26, 30, 18][(k + v) % 4]); if (v % 2 === 0) { g.fillStyle = 'rgba(255,159,208,0.75)'; heart(g, T - 15, y1 - 14); } }
  },

  /** 外壁の高窓：夜空と月明かり・金の縁・桃色のカーテン */
  window({ g, T, H, v }) {
    const S = castleWindowSpan(H / TIER);
    const ww = Math.round(T * CASTLE_WINDOW_W), wx = Math.round(T / 2 - ww / 2), top = Math.round(S.v0 * H), bot = Math.round(S.v1 * H);
    g.fillStyle = '#1b1330'; g.fillRect(wx - 3, top - 2, ww + 6, bot - top + 4);
    g.save();
    g.beginPath(); g.moveTo(wx, bot); g.lineTo(wx, top + ww / 2); g.arc(wx + ww / 2, top + ww / 2, ww / 2, Math.PI, 0); g.lineTo(wx + ww, bot); g.closePath();
    g.clip();
    fade(g, wx, top, ww, bot - top, [[0, winSky.sky[0]], [0.55, winSky.sky[1]], [1, winSky.sky[2]]]);
    if (v % 2 === 0) {   // 月
      const mx = wx + ww * 0.65, my = top + (bot - top) * 0.26, mg = g.createRadialGradient(mx, my, 1, mx, my, 14);
      mg.addColorStop(0, 'rgba(255,250,235,0.95)'); mg.addColorStop(0.35, 'rgba(230,220,255,0.6)'); mg.addColorStop(1, 'rgba(200,190,255,0)');
      g.fillStyle = mg; g.fillRect(wx, top, ww, bot - top);
    }
    g.fillStyle = 'rgba(255,255,255,0.8)';
    for (let k = 0; k < 9; k++) g.fillRect(wx + Math.floor(tileHash(v, k, 3401) * ww), top + 4 + Math.floor(tileHash(k, v, 3402) * (bot - top) * 0.6), 1, 1);   // 星
    g.restore();
    g.fillStyle = '#ffd36b';   // 格子と縁
    g.fillRect(wx + ww / 2 - 1, top + 2, 2, bot - top - 2);
    const bars = Math.max(1, Math.round((bot - top) / 34));
    for (let k = 1; k <= bars; k++) g.fillRect(wx, top + ww / 2 + Math.round((bot - top - ww / 2) * (k / (bars + 1))), ww, 1.6);
    g.strokeStyle = '#ffd36b'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(wx - 1, bot + 1); g.lineTo(wx - 1, top + ww / 2); g.arc(wx + ww / 2, top + ww / 2, ww / 2 + 1, Math.PI, 0); g.lineTo(wx + ww + 1, bot + 1); g.stroke();
    g.fillStyle = '#4a1a3e'; g.fillRect(wx - 5, bot, ww + 10, 4);   // 窓台
    g.fillStyle = 'rgba(255,200,230,0.3)'; g.fillRect(wx - 5, bot, ww + 10, 1);
    for (const sgn of [-1, 1]) {   // カーテン（たっぷりのひだ。中ほどで、まとめてある）
      const cx = sgn < 0 ? wx - 2 : wx + ww + 2, tie = top + (bot - top) * 0.66, end = bot + 6;
      const gr = g.createLinearGradient(cx - 7, 0, cx + 7, 0);
      gr.addColorStop(0, '#7a1840'); gr.addColorStop(0.5, '#d04a86'); gr.addColorStop(1, '#7a1840');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(cx - 6, top - 5); g.lineTo(cx + 6, top - 5); g.quadraticCurveTo(cx + 6 - 3 * sgn, tie - 14, cx + 3, tie); g.lineTo(cx + 5, end); g.lineTo(cx - 5, end); g.lineTo(cx - 3, tie); g.quadraticCurveTo(cx - 6 - 3 * sgn, tie - 14, cx - 6, top - 5); g.fill();
      g.fillStyle = '#ffd36b'; g.fillRect(cx - 4, tie - 1, 8, 2.5);
    }
    g.fillStyle = '#c0306e'; g.fillRect(wx - 8, top - 8, ww + 16, 4);   // カーテンの竿
    g.fillStyle = '#ffd36b'; g.fillRect(wx - 10, top - 8, 2, 4); g.fillRect(wx + ww + 8, top - 8, 2, 4);
  },

  /** 礼拝堂の色ガラス：先のとがった、背の高い窓。まん中にハート */
  glass({ g, T, H, v, bare }) {
    if (bare) return;
    const ww = 24, wx = T / 2 - ww / 2, y0 = Math.round(H * 0.1), y1 = dadoTop(H) - 10, cols = ['#ff7ac0', '#c98aff', '#ffd36b', '#8fd0ff'];
    g.fillStyle = '#1a0a12'; lancet(g, wx - 3, y0 - 4, ww + 6, y1 + 3); g.fill();
    g.save(); lancet(g, wx, y0, ww, y1); g.clip();
    g.globalAlpha = 0.82;
    for (let y = y0 - 6, r = 0; y < y1 + 6; y += 7, r++) for (let x = -6; x < ww + 6; x += 8) {   // ひし形のガラス
      const px = wx + x + (r % 2 ? 4 : 0);
      g.fillStyle = cols[(Math.round(x / 8) + r + v + 8) % cols.length];
      g.beginPath(); g.moveTo(px, y - 6.4); g.lineTo(px + 3.6, y); g.lineTo(px, y + 6.4); g.lineTo(px - 3.6, y); g.fill();
    }
    g.globalAlpha = 1;
    g.fillStyle = '#1a0a12'; for (const x of [ww / 3, ww * 2 / 3]) g.fillRect(wx + x, y0, 1, y1 - y0);
    g.fillStyle = 'rgba(26,10,18,0.75)'; g.beginPath(); g.arc(T / 2, y0 + (y1 - y0) * 0.36, 9, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ff4f9a'; heart(g, T / 2 - 6, y0 + (y1 - y0) * 0.36 - 5, 1.5);
    g.restore();
  },

  /** 搾りの間：鉄の壁に、壁の高さいっぱいのガラスのタンク。中は桃色の液（壁ごとに、たまり方が違う） */
  tank({ g, T, H, v, bare }) {
    fade(g, 0, 0, T, H, [[0, '#3a3038'], [1, '#231c22']]);
    g.fillStyle = 'rgba(0,0,0,0.3)';
    for (let y = 26; y < H; y += 38) { g.fillRect(0, y, T, 1); for (let x = 4; x < T; x += 13) g.fillRect(x, y - 4, 2, 2); }   // 鉄の板の継ぎ目と鋲
    g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(0, 0, 1, H);
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(0, 0, T, 4);
    if (bare) return;
    const tx = 11, tw = T - 22, ty = 14, th = H - 34;
    fade(g, tx, ty, tw, th, [[0, 'rgba(200,220,255,0.2)'], [1, 'rgba(200,220,255,0.08)']]);
    const lv = 0.3 + 0.5 * tileHash(v, 3, 3301), ly = ty + th * (1 - lv);
    fade(g, tx, ly, tw, th * lv, [[0, '#ffb3d9'], [0.12, '#f58cc0'], [1, '#c23f80']]);
    g.fillStyle = 'rgba(255,240,250,0.75)'; g.beginPath(); g.ellipse(T / 2, ly, tw / 2, 2.4, 0, 0, Math.PI * 2); g.fill();   // 液面
    g.fillStyle = 'rgba(255,255,255,0.5)';
    for (let k = 0; k < 7; k++) { g.beginPath(); g.arc(tx + 4 + tileHash(k, v, 3302) * (tw - 8), ly + 6 + tileHash(v, k, 3303) * th * lv * 0.85, 1 + tileHash(k, k, 3304), 0, Math.PI * 2); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(tx + 3, ty + 2, 2.5, th - 4);   // ガラスの光
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(tx + tw - 5, ty, 5, th);
    for (let k = 1; k < 8; k++) { g.fillStyle = '#d9c8d0'; g.fillRect(tx + tw - 6, ty + (th * k) / 8, k % 2 ? 3 : 5, 1); }   // 目盛り
    for (const y of [ty - 4, ty + th]) { fade(g, tx - 3, y, tw + 6, 5, [[0, '#a8949c'], [1, '#5a4a52']]); }   // 上と下の金具
    g.fillStyle = '#8a7a82'; g.fillRect(tx - 1, ty, 1.5, th); g.fillRect(tx + tw, ty, 1.5, th);
    g.fillStyle = '#5a4a52'; g.fillRect(T / 2 - 3, 0, 6, ty - 4); g.fillRect(T / 2 - 3, ty + th + 5, 6, H - ty - th - 5);   // 天井と床へのびる管
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(T / 2 - 2, 0, 1, ty - 4); g.fillRect(T / 2 - 2, ty + th + 5, 1, H - ty - th - 5);
  },

  /** 肉の壁。womb（胎内）は、色が濃く、まん中に光るハート */
  flesh({ g, T, H, v, style, bare }) {
    // 桃色〜赤の肉。太い血管・ひだ・濡れた光。胎内は濃く、まん中に光るハート
    const womb = style === 'womb', n = H / TIER;
    fade(g, 0, 0, T, H, [[0, womb ? '#8a1a44' : '#9a3a52'], [0.5, womb ? '#b02a5a' : '#c0506a'], [1, womb ? '#5a0c2a' : '#6a2034']]);
    // ひだ（横に、ゆるく波打つ）
    for (let k = 0; k < Math.round(5 * n); k++) {
      const y0 = 8 + k * 14 + tileHash(k, v, 3401) * 4;
      g.strokeStyle = 'rgba(60,0,20,0.35)';
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(0, y0); g.bezierCurveTo(T * 0.3, y0 - 5, T * 0.6, y0 + 6, T, y0 - 1); g.stroke();
      g.strokeStyle = 'rgba(255,190,210,0.25)';
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(0, y0 - 2); g.bezierCurveTo(T * 0.3, y0 - 7, T * 0.6, y0 + 4, T, y0 - 3); g.stroke();
    }
    // 血管（縦に枝分かれ）
    g.strokeStyle = womb ? 'rgba(70,0,40,0.6)' : 'rgba(90,10,50,0.5)';
    g.lineWidth = 2;
    const vx = 10 + tileHash(v, 1, 3402) * (T - 20);
    g.beginPath(); g.moveTo(vx, 0); g.bezierCurveTo(vx + 8, H * 0.3, vx - 10, H * 0.6, vx + 4, H); g.stroke();
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(vx + 3, H * 0.35); g.quadraticCurveTo(vx + 16, H * 0.45, vx + 22, H * 0.6); g.stroke();
    // 濡れた光（しずく）
    g.fillStyle = 'rgba(255,230,240,0.45)';
    for (let k = 0; k < Math.round(5 * n); k++) { const dx = Math.floor(tileHash(k, v, 3403) * (T - 4)), dy = Math.floor(tileHash(v, k, 3404) * (H - 10)); g.fillRect(dx, dy, 3, 2); g.fillRect(dx + 1, dy + 2, 1, 2); }
    if (womb && !bare && (v === 0 || v === 3)) {
      const y = H - 44;
      g.fillStyle = 'rgba(255,79,138,0.35)';
      g.beginPath(); g.arc(T / 2, y, 14, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffd6e4';
      heart(g, T / 2 - 4, y - 4);
    }
    g.fillStyle = 'rgba(40,0,15,0.4)';
    g.fillRect(0, H - 8, T, 8);
  }
};
ROOM_WALLS.banner = ({ v, ...o }) => ROOM_WALLS.stone({ ...o, v: v % 3 === 0 ? 0 : v === 5 ? 5 : 1 });
ROOM_WALLS.curtain = ROOM_WALLS.velvet;
ROOM_WALLS.womb = ROOM_WALLS.flesh;
