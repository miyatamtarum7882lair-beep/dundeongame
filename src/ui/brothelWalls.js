// File: src/ui/brothelWalls.js
// 淫魔城の、部屋ごとの壁の絵（style ごとに 1 つ。どの部屋がどれかは、ui/castleView.castleWallStyle）
//   渡るもの：g 描く先（幅 T・高さ H）・v 絵の種類（0〜。マスごとに変わる）・style 名前
//   壁を足すとき：ここに 1 つ足す。下地はいつもの石積み（stone）。下地がいらない壁は、brothel3d.roomWall の BARE に
import { winSky } from './atmosphere.js';   // 窓の外の空は、その階の時刻（2026-12-24）
import { tileHash } from './mapRealism.js';

/** 葉の層（生け垣・蔦）：n 枚の葉を、まだらに。r：葉の大きさ */
export function leafLayer(g, w, h, v, n, cols, r, seed) {
  for (let k = 0; k < n; k++) {
    const lx = tileHash(k, v, seed) * w;
    const ly = tileHash(v, k, seed + 1) * h;
    g.fillStyle = cols[k % cols.length];
    g.beginPath(); g.ellipse(lx, ly, r + tileHash(k, 7, seed + 2) * 2, r * 0.7, tileHash(k, 9, seed + 3) * Math.PI, 0, Math.PI * 2); g.fill();
  }
}

/** 小さなハート（8 × 8） */
function heart(g, x, y) {
  g.fillRect(x, y, 3, 3); g.fillRect(x + 5, y, 3, 3); g.fillRect(x, y + 2, 8, 3); g.fillRect(x + 1, y + 5, 6, 1); g.fillRect(x + 2, y + 6, 4, 1); g.fillRect(x + 3, y + 7, 2, 1);
}

export const ROOM_WALLS = {
  /** 寝室の垂れ布。curtain（嬌声の寝所）は、布の向こうに影 */
  velvet({ g, T, H, v, style }) {
    const base = style === 'curtain' ? ['#c0306e', '#7a1840'] : ['#7a1a48', '#3e0c26'];
    for (let i = 0; i < 6; i++) {   // ひだ
      const x0 = Math.round(i * T / 6);
      const gr = g.createLinearGradient(x0, 0, x0 + T / 6, 0);
      gr.addColorStop(0, base[1]); gr.addColorStop(0.5, base[0]); gr.addColorStop(1, base[1]);
      g.fillStyle = gr;
      g.fillRect(x0, 4, Math.ceil(T / 6), H - 18);
    }
    g.fillStyle = '#ffd36b';
    g.fillRect(0, 4, T, 2);
    if (style === 'curtain') {
      // 布の向こうの、重なった影（ゆれているように見える二つの形）
      g.fillStyle = 'rgba(40,0,20,0.45)';
      const sx = 14 + (v % 3) * 6;
      g.beginPath(); g.ellipse(sx, 34, 7, 10, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(sx + 2, 54, 11, 14, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(sx + 22, 40, 7, 10, -0.3, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(sx + 18, 58, 12, 12, -0.3, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,214,236,0.5)';
      heart(g, T / 2 - 4, 12);
    } else if (v % 2 === 0) {
      g.fillStyle = '#c9a24a';   // 金のふさ（たばね紐）
      g.fillRect(T / 2 - 2, H * 0.45, 4, 6);
    }
  },

  /** 魔香の間：壁のくぼみに香炉 */
  incense({ g, T, H, v }) {
    // 魔香の間：壁のくぼみに香炉。立ちのぼる桃色の煙が、壁を這う
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, 'rgba(255,143,192,0.35)'); gr.addColorStop(1, 'rgba(255,143,192,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, T, H);
    g.fillStyle = '#1a0a18';
    g.fillRect(T / 2 - 10, 30, 20, 26);
    g.beginPath(); g.arc(T / 2, 30, 10, Math.PI, 0); g.fill();
    g.fillStyle = '#c9a24a';   // 金の香炉
    g.fillRect(T / 2 - 6, 46, 12, 6);
    g.fillRect(T / 2 - 4, 52, 8, 2);
    g.fillStyle = '#ff4f9a';
    g.fillRect(T / 2 - 2, 43, 4, 3);
    g.strokeStyle = 'rgba(255,190,220,0.7)';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(T / 2, 42);
    for (let k = 1; k <= 6; k++) g.lineTo(T / 2 + Math.sin(k * 1.3 + v) * (3 + k), 42 - k * 6);
    g.stroke();
  },

  /** 城門前の生け垣：葉を重ねて、奥ほど暗く・手前の葉に光。ばら */
  hedge({ g, T, H, v }) {
    // 城門前の生け垣（2026-12-05。2026-12-06：葉を重ねて、奥ほど暗く・手前の葉に光。ばらと、這う蔦）
    const base = g.createLinearGradient(0, 0, 0, H);
    base.addColorStop(0, '#2a5a2c'); base.addColorStop(1, '#10281a');
    g.fillStyle = base;
    g.fillRect(0, 0, T, H);
    leafLayer(g, T, H, v, 90, ['#173c1c', '#1d4a22', '#24562a'], 3, 3311);   // 奥の葉
    leafLayer(g, T, H, v, 70, ['#2f6a34', '#3a7a3c', '#2a6030'], 4, 3312);   // 中の葉
    leafLayer(g, T, H, v, 34, ['#4f9a4a', '#5fae52', '#3e8a40'], 4, 3313);   // 手前の葉（光が当たる）
    for (let k = 0; k < 4; k++) {   // ばら
      const rx = 6 + Math.floor(tileHash(k, v, 3303) * (T - 12));
      const ry = 10 + Math.floor(tileHash(v, k, 3304) * (H - 30));
      g.fillStyle = k === 1 ? '#ffd6ec' : '#ff5f9e';
      g.beginPath(); g.arc(rx, ry, 3.2, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(120,0,40,0.5)'; g.fillRect(rx - 1, ry - 1, 2, 2);
      g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(rx - 2, ry - 2, 1, 1);
    }
    const gr = g.createLinearGradient(0, H, 0, 0);
    gr.addColorStop(0, 'rgba(0,10,0,0.45)'); gr.addColorStop(0.5, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(255,255,230,0.08)');
    g.fillStyle = gr;
    g.fillRect(0, 0, T, H);
  },

  /** 浴場のタイル */
  tile({ g, T, H, v }) {
    g.fillStyle = '#3a3a5e';
    g.fillRect(0, 4, T, H - 18);
    for (let y = 4; y < H - 14; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < T; x += 8) {
      g.fillStyle = tileHash(x, y, 3101 + v) < 0.5 ? '#4a4a72' : '#44446a';
      g.fillRect(x, y, 7, 7);
    }
    const gr = g.createLinearGradient(0, H, 0, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, T, H);
  },

  /** 宝物庫：棚に積まれた金貨 */
  gold({ g, T, H, v }) {
    // 棚に積まれた金貨と、宝箱
    g.fillStyle = '#2a1e10';
    g.fillRect(4, 14, T - 8, H - 30);
    for (const sy of [30, 50]) {
      g.fillStyle = '#5a3e20';
      g.fillRect(4, sy, T - 8, 3);
      for (let k = 0; k < 7; k++) {
        g.fillStyle = tileHash(k, sy, 3201 + v) < 0.5 ? '#ffe08a' : '#c9a24a';
        const hh = 3 + Math.floor(tileHash(sy, k, 3202) * 8);
        g.fillRect(7 + k * 7, sy - hh, 6, hh);
      }
    }
  },

  /** 地下牢：鉄の輪と、垂れた鎖 */
  cell({ g, T, H, v }) {
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(0, 0, T, H);
    // 鉄の輪と、垂れた鎖
    g.strokeStyle = '#6a6070';
    g.lineWidth = 2;
    g.beginPath(); g.arc(T / 2, 22, 5, 0, Math.PI * 2); g.stroke();
    for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(T / 2 + (k % 2 ? 1 : -1), 31 + k * 5, 2, 3, 0, 0, Math.PI * 2); g.stroke(); }
    if (v % 2) { g.fillStyle = 'rgba(255,79,163,0.35)'; heart(g, T / 2 - 4, 12); }
  },

  /** 教室の黒板 */
  board({ g, T, H, v }) {
    g.fillStyle = '#1e3028';
    g.fillRect(6, 12, T - 12, H - 34);
    g.strokeStyle = '#6b4a32';
    g.lineWidth = 3;
    g.strokeRect(6, 12, T - 12, H - 34);
    g.strokeStyle = 'rgba(244,236,255,0.6)';
    g.lineWidth = 1;
    if (v % 2) { g.beginPath(); g.arc(T / 2, 12 + (H - 34) / 2, 12, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(T / 2 - 10, 12 + (H - 34) / 2 + 6); g.lineTo(T / 2, 12 + (H - 34) / 2 - 11); g.lineTo(T / 2 + 10, 12 + (H - 34) / 2 + 6); g.closePath(); g.stroke(); }
    else { g.fillStyle = 'rgba(255,159,208,0.7)'; heart(g, 14, 20); heart(g, 34, 30); g.fillStyle = 'rgba(244,236,255,0.6)'; g.fillRect(12, 38, 30, 1); g.fillRect(12, 42, 22, 1); }
  },

  /** 外壁の高窓：夜空と月明かり・金の縁・桃色のカーテン */
  window({ g, T, H, v }) {
    // 外壁の高窓（2026-12-08）：夜空と月明かり。アーチの縁は金、両脇に桃色のカーテン
    const ww = Math.round(T * 0.5); const wx = Math.round(T / 2 - ww / 2); const top = 8; const bot = H - 16;
    g.fillStyle = '#1b1330'; g.fillRect(wx - 3, top - 2, ww + 6, bot - top + 4);
    g.save();
    g.beginPath(); g.moveTo(wx, bot); g.lineTo(wx, top + ww / 2); g.arc(wx + ww / 2, top + ww / 2, ww / 2, Math.PI, 0); g.lineTo(wx + ww, bot); g.closePath();
    g.clip();
    const sky = g.createLinearGradient(0, top, 0, bot);
    sky.addColorStop(0, winSky.sky[0]); sky.addColorStop(0.55, winSky.sky[1]); sky.addColorStop(1, winSky.sky[2]);
    g.fillStyle = sky; g.fillRect(wx, top, ww, bot - top);
    if (v % 2 === 0) { const mg = g.createRadialGradient(wx + ww * 0.65, top + 14, 1, wx + ww * 0.65, top + 14, 12); mg.addColorStop(0, 'rgba(255,250,235,0.95)'); mg.addColorStop(0.35, 'rgba(230,220,255,0.6)'); mg.addColorStop(1, 'rgba(200,190,255,0)'); g.fillStyle = mg; g.fillRect(wx, top, ww, 30); }
    g.fillStyle = 'rgba(255,255,255,0.8)';
    for (let k = 0; k < 6; k++) g.fillRect(wx + Math.floor(tileHash(v, k, 3401) * ww), top + 4 + Math.floor(tileHash(k, v, 3402) * (bot - top - 20)), 1, 1);   // 星
    g.restore();
    g.fillStyle = '#ffd36b';   // 格子と縁
    g.fillRect(wx + ww / 2 - 1, top + 4, 2, bot - top - 4);
    g.fillRect(wx, top + Math.round((bot - top) * 0.55), ww, 2);
    g.strokeStyle = '#ffd36b'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(wx - 1, bot + 1); g.lineTo(wx - 1, top + ww / 2); g.arc(wx + ww / 2, top + ww / 2, ww / 2 + 1, Math.PI, 0); g.lineTo(wx + ww + 1, bot + 1); g.stroke();
    g.fillStyle = '#4a1a3e'; g.fillRect(wx - 5, bot, ww + 10, 4);   // 窓台
    for (const sgn of [-1, 1]) {   // カーテン（たっぷりのひだ。下で、まとめてある）
      const cx = sgn < 0 ? wx - 2 : wx + ww + 2;
      const gr = g.createLinearGradient(cx - 6, 0, cx + 6, 0);
      gr.addColorStop(0, '#7a1840'); gr.addColorStop(0.5, '#d04a86'); gr.addColorStop(1, '#7a1840');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(cx - 6, top - 4); g.lineTo(cx + 6, top - 4); g.quadraticCurveTo(cx + 2 * sgn, (top + bot) / 2, cx + 4, bot - 6); g.lineTo(cx - 4, bot - 6); g.quadraticCurveTo(cx - 2 * sgn, (top + bot) / 2, cx - 6, top - 4); g.fill();
      g.fillStyle = '#ffd36b'; g.fillRect(cx - 4, bot - 12, 8, 2);
    }
    g.fillStyle = '#c0306e'; g.fillRect(wx - 8, top - 6, ww + 16, 4);   // カーテンの竿
  },

  /** 礼拝堂の色ガラス */
  glass({ g, T, H, v }) {
    const ww = 18;
    const wx = Math.round(T / 2 - ww / 2);
    const cols = ['#ff7ac0', '#c98aff', '#ffd36b', '#8fd0ff'];
    for (let y = 14; y < H - 20; y += 4) for (let x = 0; x < ww; x += 4) {
      g.globalAlpha = 0.8;
      g.fillStyle = cols[(x / 4 + y / 4 + v) % cols.length];
      g.fillRect(wx + x, y, 4, 4);
    }
    g.globalAlpha = 1;
    g.fillStyle = '#1a0a12';
    for (let x = 0; x <= ww; x += 6) g.fillRect(wx + x, 14, 1, H - 34);
    g.fillRect(wx - 1, 12, ww + 2, 2);
    g.fillStyle = '#ff4f9a';
    heart(g, T / 2 - 4, 30);
  },

  /** 搾りの間：桃色の液のタンク */
  tank({ g, T, H, v }) {
    // 鉄の壁に、ガラスのタンク。中は桃色の液（壁ごとに、たまり方が違う）
    g.fillStyle = '#2e262c';
    g.fillRect(0, 0, T, H);
    g.fillStyle = 'rgba(255,255,255,0.05)';
    for (let x = 0; x < T; x += 16) g.fillRect(x, 0, 1, H);
    const tx = 12;
    const tw = T - 24;
    const ty = 10;
    const th = H - 30;
    g.fillStyle = 'rgba(200,220,255,0.12)';
    g.fillRect(tx, ty, tw, th);
    const lv = 0.25 + 0.6 * tileHash(v, 3, 3301);
    const gr = g.createLinearGradient(0, ty + th * (1 - lv), 0, ty + th);
    gr.addColorStop(0, '#ffb3d9'); gr.addColorStop(1, '#e05a9a');
    g.fillStyle = gr;
    g.fillRect(tx, ty + th * (1 - lv), tw, th * lv);
    g.fillStyle = 'rgba(255,255,255,0.5)';
    for (let k = 0; k < 4; k++) g.fillRect(tx + 3 + Math.floor(tileHash(k, v, 3302) * (tw - 6)), ty + th * (1 - lv) + 4 + Math.floor(tileHash(v, k, 3303) * th * lv * 0.8), 2, 2);
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.fillRect(tx + 2, ty, 2, th);
    g.strokeStyle = '#8a7a82';
    g.lineWidth = 2;
    g.strokeRect(tx, ty, tw, th);
    for (let k = 1; k < 5; k++) { g.fillStyle = '#c9b8c0'; g.fillRect(tx + tw - 5, ty + (th * k) / 5, 5, 1); }   // 目盛り
    g.fillStyle = '#5a4a52';   // 下へ伸びる管
    g.fillRect(T / 2 - 2, ty + th, 4, H - ty - th);
  },

  /** 肉の壁。womb（胎内）は、色が濃く、まん中に光るハート */
  flesh({ g, T, H, v, style }) {
    // 肉の壁：桃色〜赤の肉。太い血管・ひだ・濡れた光。胎内は濃く、まん中に光るハート
    const womb = style === 'womb';
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, womb ? '#8a1a44' : '#9a3a52');
    gr.addColorStop(0.5, womb ? '#b02a5a' : '#c0506a');
    gr.addColorStop(1, womb ? '#5a0c2a' : '#6a2034');
    g.fillStyle = gr;
    g.fillRect(0, 0, T, H);
    // ひだ（横に、ゆるく波打つ）
    for (let k = 0; k < 5; k++) {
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
    for (let k = 0; k < 5; k++) { const dx = Math.floor(tileHash(k, v, 3403) * (T - 4)); const dy = Math.floor(tileHash(v, k, 3404) * (H - 10)); g.fillRect(dx, dy, 3, 2); g.fillRect(dx + 1, dy + 2, 1, 3 + (k % 3)); }
    if (!womb && v === 2) {
      // 唇のような、縦のひだ（少し開いている）
      g.fillStyle = '#5a0c24';
      g.beginPath(); g.ellipse(T / 2, H * 0.45, 5, 13, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ff8fb0';
      g.lineWidth = 2;
      g.beginPath(); g.ellipse(T / 2, H * 0.45, 6, 14, 0, 0, Math.PI * 2); g.stroke();
    }
    if (womb && (v === 0 || v === 3)) {
      g.fillStyle = 'rgba(255,79,138,0.35)';
      g.beginPath(); g.arc(T / 2, H * 0.42, 14, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffd6e4';
      heart(g, T / 2 - 4, H * 0.42 - 4);
    }
    g.fillStyle = 'rgba(40,0,15,0.4)';
    g.fillRect(0, H - 8, T, 8);
  }
};
ROOM_WALLS.curtain = ROOM_WALLS.velvet;
ROOM_WALLS.womb = ROOM_WALLS.flesh;
