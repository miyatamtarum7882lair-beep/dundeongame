// File: src/ui/voidStage1.js
// ステージ 1（桃色の地下迷宮）の「何も無い所」の景色（2026-12-10。ui/voidScenery.js のテーマ）
//   d_stone   石の回廊：ごつごつした岩・紫の苔・桃色に光る脈・平たい水晶のかけら・這う根。上に、水晶の群れ・石筍・光る茸
//   d_prison  牢獄の区画：灰色の岩・下が赤く光る鉄の格子・落ちた鎖・崩れた煉瓦。上に、ハートを閉じこめた鉄の檻・篝火・鎖の杭
//   d_bath    霧の浴場：濡れた岩・水たまり・行と列にのびる銅の配管・湯気の格子。上に、湯気の噴き出し口・石灯籠・ハートの弁
//   d_library 崩れた書庫：埃をかぶった岩・散らばった頁・倒れた本・行にのびる古い梁。上に、本の山・本の上のろうそく・インク壺と羽根ペン
//   d_atrium  吹き抜けの大広間：桃色の大理石・金の目地・ハートの象嵌。上に、炎のハートの壺・薔薇の花瓶
import { registerVoidTheme, voidArt, paintRock, paintVein, heartPath, glowDot, blit } from './voidScenery.js';
import { tileHash } from './mapRealism.js';

const N = 12;   // 上面の絵の種類

// ---------------- 炎・湯気（動き） ----------------
const FL = 8;
function flameImg(lv, rgb = '255,95,174') {
  return voidArt(`vflame:${rgb}:${lv}`, 12, 20, (g) => {
    const f = 0.8 + (0.4 * lv) / (FL - 1);
    const cx = 6, by = 18;
    const h = 13 * f;
    g.fillStyle = `rgb(${rgb})`;
    g.beginPath(); g.moveTo(cx, by - h); g.quadraticCurveTo(cx + 5.5, by - 4, cx, by); g.quadraticCurveTo(cx - 5.5, by - 4, cx, by - h); g.fill();
    g.fillStyle = '#ffd6ec';
    g.beginPath(); g.moveTo(cx, by - h * 0.55); g.quadraticCurveTo(cx + 2.6, by - 2, cx, by - 1); g.quadraticCurveTo(cx - 2.6, by - 2, cx, by - h * 0.55); g.fill();
  });
}
/** 絵の中の (fx, fy) に炎（fs：炎の大きさの倍率） */
function flameAnim(fx, fy, fs = 1, rgb = '255,95,174') {
  return (c) => {
    const f = 1 + 0.12 * Math.sin(c.time * 9 + c.seed) + 0.08 * Math.sin(c.time * 15.3 + c.seed * 2);
    const lv = Math.max(0, Math.min(FL - 1, Math.round(((f - 0.8) / 0.4) * (FL - 1))));
    const s = c.s;
    const px = c.left + fx * s, py = c.top + fy * s;
    glowDot(c, px, py - 6 * s * fs, 22 * s * fs * f, rgb, 0.5 * c.k * c.a);
    const img = flameImg(lv, rgb);
    blit(c, img, px - 6 * s * fs, py - 18 * s * fs, 12 * s * fs, 20 * s * fs, c.a);
  };
}
/** 湯気：ゆっくり昇って消える丸い湯気 */
function steamAnim(fx, fy, n = 3) {
  return (c) => {
    const s = c.s;
    for (let k = 0; k < n; k++) {
      const life = 3.4;
      const t = (c.time + k * (life / n) + (c.seed % 7) * 0.31) % life;
      const u = t / life;
      const px = c.left + (fx + Math.sin(c.time * 0.9 + k * 2 + c.seed) * 5 * u) * s;
      const py = c.top + (fy - u * 46) * s;
      glowDot(c, px, py, (8 + u * 16) * s, '255,226,240', Math.sin(u * Math.PI) * 0.32 * c.a);
    }
  };
}
/** 水晶の明滅 */
function crystalGlow(fx, fy, r = 24, rgb = '255,120,200') {
  return (c) => {
    const k = 0.7 + 0.3 * Math.sin(c.time * 1.6 + c.seed);
    glowDot(c, c.left + fx * c.s, c.top + fy * c.s, r * c.s, rgb, 0.4 * k * c.k * c.a);
  };
}

// ---------------- 飾りの絵 ----------------
function crystalCluster(v) {
  return voidArt(`v1crys:${v}`, 44, 64, (g) => {
    let n = 0;
    const r = () => tileHash(v, n++, 7101);
    // 根もとの岩
    g.fillStyle = '#2a2038';
    g.beginPath(); g.ellipse(22, 58, 18, 5, 0, 0, Math.PI * 2); g.fill();
    const k = 3 + (v % 3);
    for (let i = 0; i < k; i++) {
      const bx = 10 + r() * 24, h = 22 + r() * 34, w = 5 + r() * 5, lean = (r() - 0.5) * 12;
      const top = { x: bx + lean, y: 58 - h };
      const gr = g.createLinearGradient(bx - w, 0, bx + w, 0);
      gr.addColorStop(0, '#9a2f78'); gr.addColorStop(0.45, '#ff9ad0'); gr.addColorStop(1, '#c4489a');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(bx - w, 58); g.lineTo(top.x - w * 0.6, top.y + 6); g.lineTo(top.x, top.y); g.lineTo(top.x + w * 0.6, top.y + 6); g.lineTo(bx + w, 58);
      g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,240,250,0.8)';
      g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(top.x, top.y + 1); g.lineTo(bx, 57); g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.fillRect(18 + r() * 8, 14 + r() * 10, 1.5, 1.5);
  });
}
function stalagmite(v) {
  return voidArt(`v1stal:${v}`, 30, 56, (g) => {
    const h = 40 + (v % 3) * 6;
    const gr = g.createLinearGradient(4, 0, 26, 0);
    gr.addColorStop(0, '#2c2238'); gr.addColorStop(0.4, '#6a5a84'); gr.addColorStop(1, '#2a2034');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(3, 54); g.quadraticCurveTo(12, 30, 15, 54 - h); g.quadraticCurveTo(18, 30, 27, 54); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    for (let y = 48; y > 54 - h + 8; y -= 7) { g.beginPath(); g.moveTo(15 - (54 - y) * 0.18 - 3, y); g.quadraticCurveTo(15, y + 2, 15 + (54 - y) * 0.18 + 3, y); g.stroke(); }
    if (v % 2) { g.fillStyle = 'rgba(255,140,200,0.65)'; g.beginPath(); g.ellipse(11, 50, 2, 1.4, 0, 0, Math.PI * 2); g.fill(); }
  });
}
function mushrooms(v) {
  return voidArt(`v1mush:${v}`, 36, 30, (g) => {
    let n = 0;
    const r = () => tileHash(v, n++, 7103);
    for (let i = 0; i < 4; i++) {
      const x = 6 + r() * 24, h = 6 + r() * 12, cw = 4 + r() * 4;
      g.fillStyle = '#d8c8e8'; g.fillRect(x - 1, 28 - h, 2, h);
      const gr = g.createRadialGradient(x, 28 - h, 0, x, 28 - h, cw);
      gr.addColorStop(0, '#ffe6f6'); gr.addColorStop(0.5, '#ff7ac0'); gr.addColorStop(1, '#8a2a6a');
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(x, 28 - h, cw, cw * 0.55, 0, Math.PI, 0); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(x - cw * 0.4, 28 - h - cw * 0.3, 1, 1);
    }
  });
}
function cage(v) {
  return voidArt(`v1cage:${v}`, 40, 62, (g) => {
    g.fillStyle = '#1e1a24'; g.fillRect(6, 54, 28, 6);
    g.strokeStyle = '#5c5468'; g.lineWidth = 1.6;
    for (let i = 0; i <= 6; i++) { const x = 8 + i * 4; g.beginPath(); g.moveTo(x, 54); g.lineTo(x, 22); g.quadraticCurveTo(x, 10, 20, 8); g.stroke(); }
    g.strokeStyle = '#8a809c'; g.lineWidth = 1.2;
    g.beginPath(); g.ellipse(20, 22, 12, 3, 0, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.ellipse(20, 40, 12, 3, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ff4fa3';
    heartPath(g, 20, 40, 6.5); g.fill();
    g.fillStyle = 'rgba(255,214,236,0.8)'; g.fillRect(17, 36, 2, 2);
    g.fillStyle = '#3a3242'; g.fillRect(19, 2, 2, 7);
    g.beginPath(); g.arc(20, 3, 2.5, 0, Math.PI * 2); g.strokeStyle = '#8a809c'; g.stroke();
  });
}
function brazier(v) {
  return voidArt(`v1braz:${v}`, 34, 44, (g) => {
    g.strokeStyle = '#2a2430'; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(9, 42); g.lineTo(14, 26); g.moveTo(25, 42); g.lineTo(20, 26); g.moveTo(17, 42); g.lineTo(17, 26); g.stroke();
    const gr = g.createLinearGradient(5, 0, 29, 0);
    gr.addColorStop(0, '#2a2430'); gr.addColorStop(0.5, '#6a6078'); gr.addColorStop(1, '#2a2430');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(4, 18); g.lineTo(30, 18); g.quadraticCurveTo(28, 28, 17, 28); g.quadraticCurveTo(6, 28, 4, 18); g.fill();
    g.fillStyle = '#ff5fae'; g.fillRect(7, 16, 20, 3);
    g.fillStyle = '#ffd6ec'; g.fillRect(11, 16, 6, 1.5);
  });
}
function chainPost(v) {
  return voidArt(`v1post:${v}`, 30, 60, (g) => {
    g.fillStyle = '#3a3442'; g.fillRect(12, 8, 6, 50);
    g.fillStyle = '#6a6078'; g.fillRect(12, 8, 2, 50);
    g.fillStyle = '#8a809c'; g.beginPath(); g.moveTo(10, 10); g.lineTo(15, 0); g.lineTo(20, 10); g.fill();
    g.strokeStyle = '#7a7088'; g.lineWidth = 1.3;
    for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(18 + k * 2, 18 + k * 6, 2.4, 3.4, 0.5, 0, Math.PI * 2); g.stroke(); }
  });
}
function lantern(v) {
  return voidArt(`v1lant:${v}`, 30, 56, (g) => {
    const stone = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x, y, w, 1); };
    stone(9, 46, 12, 8, '#5a5068');
    stone(12, 30, 6, 16, '#6a6078');
    stone(6, 26, 18, 4, '#5a5068');
    stone(8, 14, 14, 12, '#4a4058');
    g.fillStyle = '#ffb8de'; g.fillRect(11, 16, 8, 8);
    g.fillStyle = '#ff6fb8'; g.fillRect(13, 18, 4, 5);
    g.fillStyle = '#6a6078'; g.beginPath(); g.moveTo(3, 14); g.lineTo(15, 4); g.lineTo(27, 14); g.closePath(); g.fill();
    g.fillStyle = '#7a7088'; g.fillRect(14, 1, 2, 4);
  });
}
function valve(v) {
  return voidArt(`v1valve:${v}`, 30, 40, (g) => {
    g.fillStyle = '#8a4a2a'; g.fillRect(13, 14, 5, 26);
    g.fillStyle = '#d0905a'; g.fillRect(13, 14, 1.5, 26);
    g.strokeStyle = '#c87a4a'; g.lineWidth = 2.4;
    heartPath(g, 15.5, 12, 9); g.stroke();
    g.strokeStyle = '#ffd0a0'; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(15.5, 4); g.lineTo(15.5, 20); g.moveTo(6, 11); g.lineTo(25, 11); g.stroke();
    g.fillStyle = '#ffd36b'; g.beginPath(); g.arc(15.5, 11, 2, 0, Math.PI * 2); g.fill();
  });
}
function ventGrate(v) {
  return voidArt(`v1vent:${v}`, 34, 16, (g) => {
    g.fillStyle = '#2a2430'; g.beginPath(); g.ellipse(17, 10, 15, 5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,170,210,0.35)'; g.beginPath(); g.ellipse(17, 10, 11, 3.4, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#6a6078'; g.lineWidth = 1.2;
    for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(17 + k * 4, 6); g.lineTo(17 + k * 4, 14); g.stroke(); }
  });
}
const BOOK_COLS = ['#7a2a4a', '#4a2a6a', '#2a4a5a', '#8a5a2a', '#5a2a3a', '#2f5a3a', '#9a3a6a'];
function bookStack(v) {
  return voidArt(`v1books:${v}`, 36, 48, (g) => {
    let n = 0;
    const r = () => tileHash(v, n++, 7111);
    let y = 46;
    const k = 4 + Math.floor(r() * 4);
    for (let i = 0; i < k; i++) {
      const bw = 18 + r() * 12, bh = 4 + r() * 3, bx = 18 - bw / 2 + (r() - 0.5) * 5;
      g.fillStyle = BOOK_COLS[Math.floor(r() * BOOK_COLS.length)];
      g.fillRect(bx, y - bh, bw, bh);
      g.fillStyle = '#e8dcc0'; g.fillRect(bx + 1, y - bh + 1, bw - 3, 1);
      g.fillStyle = '#ffd36b'; g.fillRect(bx + bw - 4, y - bh, 1, bh);
      y -= bh;
    }
  });
}
function candleBooks(v) {
  return voidArt(`v1cbook:${v}`, 30, 44, (g) => {
    g.drawImage(bookStack(v + 3), 0, 14, 30, 30);
    g.fillStyle = '#f4e8f0'; g.fillRect(13, 10, 5, 14);
    g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(13, 10, 1.5, 14);
    g.fillStyle = '#f4e8f0'; g.beginPath(); g.ellipse(14, 24, 5, 2, 0, 0, Math.PI * 2); g.fill();   // 垂れたろう
    g.fillStyle = '#2a2030'; g.fillRect(15, 7, 1, 3);
  });
}
function inkpot(v) {
  return voidArt(`v1ink:${v}`, 26, 32, (g) => {
    g.fillStyle = '#1e1a2a'; g.beginPath(); g.ellipse(12, 26, 7, 4, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2a2440'; g.fillRect(8, 18, 8, 8);
    g.fillStyle = '#ffd36b'; g.fillRect(8, 18, 8, 1.5);
    g.strokeStyle = '#ffe8f4'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(13, 19); g.quadraticCurveTo(18, 8, 23, 2); g.stroke();
    g.fillStyle = '#ffb8de'; g.beginPath(); g.ellipse(20, 7, 2.5, 6, 0.6, 0, Math.PI * 2); g.fill();
  });
}
function heartUrn(v) {
  return voidArt(`v1urn:${v}`, 36, 56, (g) => {
    g.fillStyle = '#d8b060'; g.fillRect(12, 48, 12, 6);
    const gr = g.createLinearGradient(6, 0, 30, 0);
    gr.addColorStop(0, '#b0507e'); gr.addColorStop(0.45, '#ffc8e2'); gr.addColorStop(1, '#a04070');
    g.fillStyle = gr;
    heartPath(g, 18, 36, 14); g.fill();
    g.fillStyle = '#d8b060'; g.fillRect(9, 24, 18, 3);
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(12, 30, 2, 6);
  });
}
function roseVase(v) {
  return voidArt(`v1rose:${v}`, 34, 52, (g) => {
    g.fillStyle = '#e8dce8'; g.beginPath(); g.moveTo(11, 50); g.quadraticCurveTo(6, 36, 13, 28); g.lineTo(21, 28); g.quadraticCurveTo(28, 36, 23, 50); g.closePath(); g.fill();
    g.fillStyle = '#d8b060'; g.fillRect(12, 28, 10, 2); g.fillRect(11, 48, 12, 2);
    g.strokeStyle = '#2f6a34'; g.lineWidth = 1.2;
    for (const [x, y] of [[10, 10], [17, 6], [24, 11], [14, 16], [21, 17]]) { g.beginPath(); g.moveTo(17, 28); g.quadraticCurveTo((17 + x) / 2, (28 + y) / 2 + 3, x, y); g.stroke(); }
    for (const [x, y, c] of [[10, 10, '#ff4f8f'], [17, 6, '#ffb0d6'], [24, 11, '#ff4f8f'], [14, 16, '#ff7ab6'], [21, 17, '#ffd6ec']]) {
      g.fillStyle = c; g.beginPath(); g.arc(x, y, 3.4, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(120,0,40,0.5)'; g.lineWidth = 0.6; g.beginPath(); g.arc(x, y, 1.6, 0, Math.PI * 1.5); g.stroke();
    }
  });
}

// ---------------- 上面の絵 ----------------
const ROCK = { base: [44, 35, 60], hi: 'rgba(130,110,170,0.16)', lo: 'rgba(8,4,16,0.5)' };
const GREY = { base: [42, 38, 50], hi: 'rgba(150,140,170,0.14)', lo: 'rgba(6,4,10,0.55)' };
const WET = { base: [38, 36, 62], hi: 'rgba(150,170,230,0.18)', lo: 'rgba(4,4,18,0.5)' };
const DUST = { base: [52, 42, 56], hi: 'rgba(200,180,170,0.12)', lo: 'rgba(14,8,12,0.5)' };

function capStone(x, y, T) {
  const v = Math.floor(tileHash(x, y, 7001) * N);
  return voidArt(`d_stone:${v}:${T}`, T, T, (g) => {
    paintRock(g, T, v, 7002, ROCK);
    let n = 0;
    const r = () => tileHash(v, n++, 7003);
    if (v === 5 || v === 6) {   // 紫の苔と、小さな桃色の花
      for (let k = 0; k < 7; k++) { g.fillStyle = k % 2 ? 'rgba(96,52,104,0.55)' : 'rgba(70,40,84,0.6)'; g.beginPath(); g.ellipse(r() * T, r() * T, 6 + r() * 8, 4 + r() * 5, r() * 3, 0, Math.PI * 2); g.fill(); }
      for (let k = 0; k < 5; k++) { g.fillStyle = '#ff8cc8'; g.fillRect(r() * T, r() * T, 1.5, 1.5); }
    } else if (v === 7 || v === 8) paintVein(g, T, v, 7004);
    else if (v === 9) {   // 平たい水晶のかけら
      for (let k = 0; k < 6; k++) {
        const cx = r() * T, cy = r() * T, s = 3 + r() * 4;
        g.fillStyle = k % 2 ? '#ff9ad0' : '#c4489a';
        g.beginPath(); g.moveTo(cx, cy - s); g.lineTo(cx + s * 0.6, cy); g.lineTo(cx, cy + s); g.lineTo(cx - s * 0.6, cy); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(cx - 0.5, cy - s * 0.6, 1, s * 0.6);
      }
    } else if (v === 10 || v === 11) {   // 這う根
      g.strokeStyle = '#3a2a24'; g.lineWidth = 2.2;
      for (let k = 0; k < 3; k++) {
        let px = r() * T, py = 0;
        g.beginPath(); g.moveTo(px, py);
        while (py < T) { px += (r() - 0.5) * 14; py += 8 + r() * 6; g.lineTo(px, py); }
        g.stroke();
      }
      g.strokeStyle = 'rgba(160,120,100,0.3)'; g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(r() * T, 0); g.lineTo(r() * T, T); g.stroke();
    }
  }, 1);
}

function capPrison(x, y, T) {
  const v = Math.floor(tileHash(x, y, 7011) * N);
  return voidArt(`d_prison:${v}:${T}`, T, T, (g) => {
    paintRock(g, T, v, 7012, GREY);
    let n = 0;
    const r = () => tileHash(v, n++, 7013);
    if (v % 5 === 0) {   // 下が赤く光る鉄の格子
      const gx = 12 + r() * 16, gy = 12 + r() * 16, gs = 22;
      g.fillStyle = '#0c0608'; g.fillRect(gx, gy, gs, gs);
      const gr = g.createRadialGradient(gx + gs / 2, gy + gs / 2, 1, gx + gs / 2, gy + gs / 2, gs * 0.7);
      gr.addColorStop(0, 'rgba(255,70,130,0.65)'); gr.addColorStop(1, 'rgba(120,10,50,0.1)');
      g.fillStyle = gr; g.fillRect(gx, gy, gs, gs);
      g.strokeStyle = '#6a6078'; g.lineWidth = 2;
      for (let k = 0; k <= gs; k += 5.5) { g.beginPath(); g.moveTo(gx + k, gy); g.lineTo(gx + k, gy + gs); g.stroke(); }
      g.strokeRect(gx, gy, gs, gs);
    } else if (v % 5 === 1) {   // 落ちた鎖
      g.strokeStyle = '#7a7088'; g.lineWidth = 1.3;
      let px = r() * 10, py = 10 + r() * 40;
      for (let k = 0; k < 10; k++) { g.beginPath(); g.ellipse(px, py, 3.2, 2, k % 2 ? 0.4 : -0.4, 0, Math.PI * 2); g.stroke(); px += 5.5; py += (r() - 0.5) * 4; }
    } else if (v % 5 === 2) {   // 崩れた煉瓦
      for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#5a4a52' : '#4a3a46'; const bx = r() * (T - 12), by = r() * (T - 6); g.fillRect(bx, by, 10, 5); g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(bx, by, 10, 1); }
    } else if (v % 5 === 3) {   // 引っかいた傷（日を数えた跡）
      g.strokeStyle = 'rgba(200,180,210,0.25)'; g.lineWidth = 1;
      const bx = 14 + r() * 24, by = 18 + r() * 24;
      for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(bx + k * 3, by); g.lineTo(bx + k * 3 + 1, by + 10); g.stroke(); }
      g.beginPath(); g.moveTo(bx - 2, by + 8); g.lineTo(bx + 12, by + 2); g.stroke();
    }
  }, 1);
}

/** 配管：行・列ごとに決めて、となりのマスへ続く */
const pipeRow = (y) => tileHash(0, y, 7021) < 0.22;
const pipeCol = (x) => tileHash(x, 0, 7022) < 0.18;
function capBath(x, y, T) {
  const v = Math.floor(tileHash(x, y, 7023) * N);
  const pr = pipeRow(y), pc = pipeCol(x);
  return voidArt(`d_bath:${v}:${pr ? 1 : 0}${pc ? 1 : 0}:${T}`, T, T, (g) => {
    paintRock(g, T, v, 7024, WET);
    let n = 0;
    const r = () => tileHash(v, n++, 7025);
    // 濡れた光
    for (let k = 0; k < 3; k++) {
      const cx = r() * T, cy = r() * T;
      g.fillStyle = 'rgba(170,190,255,0.12)'; g.beginPath(); g.ellipse(cx, cy, 8 + r() * 6, 3 + r() * 3, 0, 0, Math.PI * 2); g.fill();
    }
    if (v % 4 === 0) {   // 水たまり
      const cx = 16 + r() * 32, cy = 16 + r() * 32;
      g.fillStyle = 'rgba(30,30,70,0.8)'; g.beginPath(); g.ellipse(cx, cy, 12, 7, r(), 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,170,220,0.22)'; g.beginPath(); g.ellipse(cx - 3, cy - 2, 6, 2.5, r(), 0, Math.PI * 2); g.fill();
    }
    const pipe = (horiz) => {
      const c = T / 2 + (horiz ? -8 : 8);
      const gr = horiz ? g.createLinearGradient(0, c - 4, 0, c + 4) : g.createLinearGradient(c - 4, 0, c + 4, 0);
      gr.addColorStop(0, '#5a2a1a'); gr.addColorStop(0.4, '#e0905a'); gr.addColorStop(1, '#4a2010');
      g.fillStyle = gr;
      if (horiz) g.fillRect(0, c - 4, T, 8); else g.fillRect(c - 4, 0, 8, T);
      g.fillStyle = '#ffd0a0';
      for (let k = 0; k < T; k += 32) { if (horiz) g.fillRect(k + 4, c - 5, 3, 10); else g.fillRect(c - 5, k + 4, 10, 3); }   // 継ぎ手
    };
    if (pc) pipe(false);
    if (pr) pipe(true);
  }, 1);
}

const beamRow = (y) => tileHash(0, y, 7031) < 0.2;
function capLibrary(x, y, T) {
  const v = Math.floor(tileHash(x, y, 7032) * N);
  const br = beamRow(y);
  return voidArt(`d_library:${v}:${br ? 1 : 0}:${T}`, T, T, (g) => {
    paintRock(g, T, v, 7033, DUST);
    let n = 0;
    const r = () => tileHash(v, n++, 7034);
    for (let k = 0; k < 14; k++) { g.fillStyle = 'rgba(220,200,180,0.06)'; g.beginPath(); g.arc(r() * T, r() * T, 3 + r() * 5, 0, Math.PI * 2); g.fill(); }   // 埃
    if (v % 3 === 0) {   // 散らばった頁
      for (let k = 0; k < 4; k++) {
        g.save(); g.translate(r() * T, r() * T); g.rotate(r() * Math.PI);
        g.fillStyle = '#d8ccb4'; g.fillRect(-5, -7, 10, 14);
        g.fillStyle = 'rgba(60,40,40,0.4)'; for (let l = -4; l < 6; l += 2.5) g.fillRect(-3.5, l, 7, 0.7);
        g.restore();
      }
    } else if (v % 3 === 1) {   // 倒れた本
      for (let k = 0; k < 3; k++) {
        g.save(); g.translate(8 + r() * (T - 16), 8 + r() * (T - 16)); g.rotate(r() * Math.PI);
        g.fillStyle = BOOK_COLS[Math.floor(r() * BOOK_COLS.length)]; g.fillRect(-7, -5, 14, 10);
        g.fillStyle = '#e8dcc0'; g.fillRect(-6, 4, 12, 1); g.fillStyle = '#ffd36b'; g.fillRect(-7, -1, 14, 1);
        g.restore();
      }
    }
    if (br) {   // 古い梁
      const c = T / 2;
      const gr = g.createLinearGradient(0, c - 7, 0, c + 7);
      gr.addColorStop(0, '#6a4a2e'); gr.addColorStop(0.5, '#8a6440'); gr.addColorStop(1, '#3a2616');
      g.fillStyle = gr; g.fillRect(0, c - 7, T, 14);
      g.strokeStyle = 'rgba(30,16,8,0.5)'; g.lineWidth = 0.8;
      for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(0, c - 4 + k * 4); g.lineTo(T, c - 4 + k * 4 + (r() - 0.5) * 2); g.stroke(); }
      g.fillStyle = '#2a2030'; g.fillRect(T / 2 - 2, c - 2, 4, 4);   // 釘
    }
  }, 1);
}

function capAtrium(x, y, T) {
  const v = Math.floor(tileHash(x, y, 7041) * N);
  return voidArt(`d_atrium:${v}:${T}`, T, T, (g) => {
    const gr = g.createLinearGradient(0, 0, T, T);
    gr.addColorStop(0, '#6a3a5e'); gr.addColorStop(1, '#4a2444');
    g.fillStyle = gr; g.fillRect(0, 0, T, T);
    let n = 0;
    const r = () => tileHash(v, n++, 7042);
    g.strokeStyle = 'rgba(255,214,236,0.14)'; g.lineWidth = 1;   // 大理石の筋
    for (let k = 0; k < 3; k++) { g.beginPath(); let px = 0, py = r() * T; g.moveTo(px, py); while (px < T) { px += 8; py += (r() - 0.5) * 8; g.lineTo(px, py); } g.stroke(); }
    g.strokeStyle = 'rgba(216,176,96,0.6)'; g.lineWidth = 1.5;   // 金の目地
    g.strokeRect(0.75, 0.75, T - 1.5, T - 1.5);
    if (v % 3 === 0) { g.fillStyle = 'rgba(255,120,180,0.45)'; heartPath(g, T / 2, T / 2, 9); g.fill(); g.strokeStyle = 'rgba(216,176,96,0.7)'; g.stroke(); }
    else if (v % 3 === 1) { g.fillStyle = 'rgba(216,176,96,0.5)'; g.beginPath(); g.moveTo(T / 2, 10); g.lineTo(T - 10, T / 2); g.lineTo(T / 2, T - 10); g.lineTo(10, T / 2); g.closePath(); g.fill(); }
  }, 1);
}

// ---------------- 登録 ----------------
registerVoidTheme('d_stone', {
  R: 4,
  cap: capStone,
  props: [
    { salt: 7201, rate: 0.07, sprite: crystalCluster, variants: 4, w: 44, h: 64, light: { col: '255,120,200', i: 0.55, r: 1.3, h: 26 }, anim: crystalGlow(22, 34, 30) },
    { salt: 7202, rate: 0.07, sprite: stalagmite, variants: 4, w: 30, h: 56 },
    { salt: 7203, rate: 0.05, sprite: mushrooms, variants: 3, w: 36, h: 30, light: { col: '255,150,215', i: 0.35, r: 0.9, h: 10 }, anim: crystalGlow(18, 18, 18, '255,140,210') }
  ]
});
registerVoidTheme('d_prison', {
  R: 4,
  cap: capPrison,
  props: [
    { salt: 7211, rate: 0.05, sprite: cage, variants: 2, w: 40, h: 62, light: { col: '255,80,150', i: 0.4, r: 0.9, h: 22 }, anim: crystalGlow(20, 40, 18, '255,79,163') },
    { salt: 7212, rate: 0.045, sprite: brazier, variants: 1, w: 34, h: 44, light: { col: '255,110,180', i: 0.75, r: 1.6, h: 34, flick: true }, anim: flameAnim(17, 18, 1.3) },
    { salt: 7213, rate: 0.05, sprite: chainPost, variants: 1, w: 30, h: 60 }
  ]
});
registerVoidTheme('d_bath', {
  R: 4,
  cap: capBath,
  props: [
    { salt: 7221, rate: 0.08, sprite: ventGrate, variants: 1, w: 34, h: 16, sink: 8, anim: steamAnim(17, 8, 3) },
    { salt: 7222, rate: 0.035, sprite: lantern, variants: 1, w: 30, h: 56, light: { col: '255,150,205', i: 0.6, r: 1.4, h: 36, flick: true }, anim: crystalGlow(15, 20, 16, '255,150,205') },
    { salt: 7223, rate: 0.04, sprite: valve, variants: 1, w: 30, h: 40, need: (m, x, y) => pipeRow(y) || pipeCol(x) }
  ]
});
registerVoidTheme('d_library', {
  R: 4,
  cap: capLibrary,
  props: [
    { salt: 7231, rate: 0.09, sprite: bookStack, variants: 6, w: 36, h: 48 },
    { salt: 7232, rate: 0.04, sprite: candleBooks, variants: 3, w: 30, h: 44, light: { col: '255,190,140', i: 0.6, r: 1.3, h: 34, flick: true }, anim: flameAnim(15.5, 8, 0.8, '255,170,110') },
    { salt: 7233, rate: 0.03, sprite: inkpot, variants: 1, w: 26, h: 32 }
  ]
});
registerVoidTheme('d_atrium', {
  R: 5,
  cap: capAtrium,
  props: [
    { salt: 7241, rate: 0.06, sprite: heartUrn, variants: 1, w: 36, h: 56, light: { col: '255,110,180', i: 0.7, r: 1.5, h: 44, flick: true }, anim: flameAnim(18, 24, 1.4) },
    { salt: 7242, rate: 0.06, sprite: roseVase, variants: 1, w: 34, h: 52 }
  ]
});
