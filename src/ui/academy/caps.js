// File: src/ui/academy/caps.js
// サキュバス学園の見た目：置き物の上面
import { hash } from '../cellHash.js';
import { dAt, zoneKind } from './where.js';
import { decoHeart } from '../drawKit.js';
import { DECO } from '../../dungeon/tiles.js';
import { glyph } from '../academy3d.js';

function woodTop(g, T, px, py, x, y, rim, top, k) {
  g.fillStyle = rim; g.fillRect(px, py, T, T);
  g.fillStyle = top; g.fillRect(px + 3, py + 3, T - 6, T - 6);
  g.fillStyle = 'rgba(60,30,10,0.16)';
  for (let i = 0; i < 4; i++) g.fillRect(px + 3, py + 8 + i * (T / 4.4) + Math.floor(hash(x, y, k + i) * 5), T - 6, 1);
  g.fillStyle = 'rgba(255,240,210,0.22)'; g.fillRect(px + 3, py + 3, T - 6, 4);
}
/** つながった家具の、外がわの辺にだけ色（ふち） */
function rimEdges(g, T, px, py, x, y, deco, col, w = 4) {
  const e = (dx, dy) => dAt(x + dx, y + dy) !== deco;
  g.fillStyle = col;
  if (e(0, -1)) g.fillRect(px, py, T, w);
  if (e(0, 1)) g.fillRect(px, py + T - w, T, w);
  if (e(-1, 0)) g.fillRect(px, py, w, T);
  if (e(1, 0)) g.fillRect(px + T - w, py, w, T);
}
const paper = (g, x0, y0, w, h, line = 'rgba(120,130,160,0.5)') => { g.fillStyle = '#f6f2ea'; g.fillRect(x0, y0, w, h); g.fillStyle = line; for (let i = 1; i < 4; i++) g.fillRect(x0 + 2, y0 + (h * i) / 4, w - 4, 1); };

function sdeskCap(g, T, px, py, x, y) {
  woodTop(g, T, px, py, x, y, '#6e4e2e', '#c9a36c', 1060);
  g.fillStyle = 'rgba(80,50,20,0.35)'; g.fillRect(px + T * 0.2, py + 7, T * 0.6, 3);   // 鉛筆の溝
  const v = hash(x, y, 1065);
  if (v < 0.4) { paper(g, px + T * 0.18, py + T * 0.28, T * 0.42, T * 0.5); g.fillStyle = '#ff8fb8'; g.fillRect(px + T * 0.18, py + T * 0.28, T * 0.42, 4); g.fillStyle = '#e8c040'; g.fillRect(px + T * 0.68, py + T * 0.3, 4, T * 0.4); }
  else if (v < 0.55) { g.fillStyle = '#ffb4cf'; g.fillRect(px + T * 0.26, py + T * 0.36, T * 0.48, T * 0.32); g.fillStyle = '#ffd0e0'; g.beginPath(); g.moveTo(px + T * 0.26, py + T * 0.36); g.lineTo(px + T * 0.5, py + T * 0.54); g.lineTo(px + T * 0.74, py + T * 0.36); g.closePath(); g.fill(); decoHeart(g, px + T * 0.5, py + T * 0.54, T * 0.07, '#e0457a'); }   // 手紙
  else if (v < 0.78) { g.fillStyle = ['#5a78b8', '#b85a78', '#5a9a78'][Math.floor(hash(x, y, 1066) * 3)]; g.fillRect(px + T * 0.22, py + T * 0.3, T * 0.4, T * 0.5); g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(px + T * 0.27, py + T * 0.38, T * 0.3, 5); }
}

function cafeCap(g, T, px, py, x, y) {
  const cx = px + T / 2, cy = py + T / 2, r = T * 0.48;
  g.save();
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
  g.fillStyle = '#ffe6ee'; g.fillRect(px, py, T, T);
  g.fillStyle = 'rgba(255,130,170,0.4)';
  for (let k = 0; k < 4; k++) { g.fillRect(px + k * (T / 4), py, T / 8, T); g.fillRect(px, py + k * (T / 4), T, T / 8); }
  g.restore();
  g.strokeStyle = '#ffffff'; g.lineWidth = 3;
  g.beginPath(); g.arc(cx, cy, r - 1.5, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx - T * 0.12, cy + T * 0.04, T * 0.12, 0, Math.PI * 2); g.fill();   // カップ
  g.fillStyle = '#b8744a'; g.beginPath(); g.arc(cx - T * 0.12, cy + T * 0.04, T * 0.08, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff6e0'; g.beginPath(); g.arc(cx + T * 0.16, cy - T * 0.08, T * 0.1, 0, Math.PI * 2); g.fill();     // 小皿のケーキ
  decoHeart(g, cx + T * 0.16, cy - T * 0.08, T * 0.06, '#ff6f9f');
}

/** 机の種類（部屋の種類と区画から） */
export function tableKind(x, y, terrain) {
  const z = zoneKind(x, y);
  if (terrain === 'clinicLab') return z === 'lab' ? 'lab' : z === 'ward' ? 'office' : 'teacher';
  if (terrain === 'canteen') return z === 'kitchen' ? 'kitchen' : z === 'homeEc' ? 'teacher' : 'dining';
  if (terrain === 'bookMusic') return 'reading';
  if (terrain === 'councilRoom') return z === 'staff' ? 'teacher' : 'tea';
  return 'teacher';
}
function tableCap(g, T, px, py, x, y, terrain) {
  const kind = tableKind(x, y, terrain);
  const v = hash(x, y, 1070);
  if (kind === 'lab') {
    g.fillStyle = '#2a2c34'; g.fillRect(px, py, T, T);
    rimEdges(g, T, px, py, x, y, DECO.TDESK, '#d8dce4', 3);
    if (v < 0.45) {   // フラスコ（桃色の薬）
      // フラスコは立っている（./life.js）。ここは、下の白い敷き紙と、書きつけだけ
      g.fillStyle = 'rgba(236,244,250,0.85)'; g.beginPath(); g.ellipse(px + T * 0.4, py + T * 0.6, T * 0.17, T * 0.12, 0, 0, Math.PI * 2); g.fill();
      paper(g, px + T * 0.64, py + T * 0.36, T * 0.24, T * 0.34);
    } else if (v < 0.7) {   // 流し
      g.fillStyle = '#9aa0ae'; g.fillRect(px + T * 0.22, py + T * 0.28, T * 0.56, T * 0.46);
      g.fillStyle = '#6a7080'; g.fillRect(px + T * 0.27, py + T * 0.34, T * 0.46, T * 0.34);
      g.fillStyle = '#c8ccd8'; g.fillRect(px + T * 0.47, py + T * 0.18, T * 0.06, T * 0.2);
    } else {   // 試験管立て
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(px + T * 0.24, py + T * 0.5, T * 0.56, T * 0.1);   // 立てた試験管立て（./life.js）の影
    }
    return;
  }
  if (kind === 'dining') {
    g.fillStyle = '#d6c4a0'; g.fillRect(px, py, T, T);
    rimEdges(g, T, px, py, x, y, DECO.TDESK, '#a89068', 3);
    if (v < 0.5) {   // お盆と皿
      g.fillStyle = '#e08a4a'; g.fillRect(px + T * 0.16, py + T * 0.24, T * 0.68, T * 0.52);
      g.fillStyle = '#fff8f0'; g.beginPath(); g.arc(px + T * 0.4, py + T * 0.5, T * 0.16, 0, Math.PI * 2); g.fill();
      g.fillStyle = ['#e8b060', '#c86a5a', '#8ab860'][Math.floor(hash(x, y, 1071) * 3)]; g.beginPath(); g.arc(px + T * 0.4, py + T * 0.5, T * 0.1, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff'; g.fillRect(px + T * 0.62, py + T * 0.34, T * 0.14, T * 0.14);
      g.fillStyle = '#ffb0cc'; g.fillRect(px + T * 0.64, py + T * 0.36, T * 0.1, T * 0.1);
    }
    return;
  }
  if (kind === 'kitchen') {
    g.fillStyle = '#b4b8c4'; g.fillRect(px, py, T, T);
    g.fillStyle = 'rgba(255,255,255,0.18)'; for (let i = 0; i < 6; i++) g.fillRect(px, py + 4 + i * (T / 6), T, 1);
    rimEdges(g, T, px, py, x, y, DECO.TDESK, '#8a8e9c', 3);
    if (v < 0.4) { g.fillStyle = '#c89a62'; g.fillRect(px + T * 0.18, py + T * 0.28, T * 0.6, T * 0.44); g.fillStyle = '#ff8fb0'; g.beginPath(); g.arc(px + T * 0.42, py + T * 0.5, T * 0.09, 0, Math.PI * 2); g.fill(); g.fillStyle = '#d8dce6'; g.fillRect(px + T * 0.58, py + T * 0.34, 3, T * 0.3); }   // まな板
    else if (v < 0.7) { g.fillStyle = '#3a3e4a'; g.beginPath(); g.arc(px + T * 0.5, py + T * 0.56, T * 0.34, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#ff9a6a'; g.lineWidth = 2; g.beginPath(); g.arc(px + T * 0.5, py + T * 0.56, T * 0.27, 0, Math.PI * 2); g.stroke(); }   // こんろ（鍋は立っている。./life.js）
    return;
  }
  if (kind === 'reading') {
    g.fillStyle = '#5a3a26'; g.fillRect(px, py, T, T);
    g.fillStyle = 'rgba(255,220,180,0.08)'; g.fillRect(px, py + 4, T, 5);
    rimEdges(g, T, px, py, x, y, DECO.TDESK, '#3a2418', 3);
    if (v < 0.55) {   // ひらいた本
      g.fillStyle = '#f4eee0'; g.fillRect(px + T * 0.2, py + T * 0.32, T * 0.6, T * 0.4);
      g.fillStyle = 'rgba(90,70,50,0.5)'; g.fillRect(px + T * 0.495, py + T * 0.32, 2, T * 0.4);
      for (let i = 0; i < 3; i++) { g.fillRect(px + T * 0.24, py + T * (0.4 + 0.08 * i), T * 0.22, 1); g.fillRect(px + T * 0.54, py + T * (0.4 + 0.08 * i), T * 0.22, 1); }
    } else if (v < 0.8) {   // 緑の笠の灯り
      const gr = g.createRadialGradient(px + T / 2, py + T / 2, 2, px + T / 2, py + T / 2, T * 0.46);
      gr.addColorStop(0, 'rgba(255,230,160,0.4)'); gr.addColorStop(1, 'rgba(255,230,160,0)');
      g.fillStyle = gr; g.fillRect(px, py, T, T);
    }
    return;
  }
  if (kind === 'tea') {
    g.fillStyle = '#3a1c18'; g.fillRect(px, py, T, T);
    rimEdges(g, T, px, py, x, y, DECO.TDESK, '#d8b04a', 3);
    if (v < 0.6) {
      g.fillStyle = '#fff8f4'; g.beginPath(); g.arc(px + T * 0.36, py + T * 0.5, T * 0.13, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#c87a4a'; g.beginPath(); g.arc(px + T * 0.36, py + T * 0.5, T * 0.085, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 3; i++) { g.fillStyle = ['#ff9fc0', '#c8a0ff', '#ffe08a'][i]; g.beginPath(); g.arc(px + T * (0.6 + 0.07 * i), py + T * (0.42 + 0.08 * (i % 2)), T * 0.045, 0, Math.PI * 2); g.fill(); }
    }
    return;
  }
  // 教卓・事務の机
  woodTop(g, T, px, py, x, y, '#5a3820', kind === 'office' ? '#b89468' : '#9a6a40', 1075);
  if (v < 0.5) { paper(g, px + T * 0.16, py + T * 0.26, T * 0.36, T * 0.46); paper(g, px + T * 0.24, py + T * 0.32, T * 0.36, T * 0.46, 'rgba(255,120,160,0.5)'); }
  else if (v < 0.8) { g.fillStyle = '#3a5a8a'; g.fillRect(px + T * 0.2, py + T * 0.3, T * 0.36, T * 0.44); g.fillStyle = '#b84a6a'; g.fillRect(px + T * 0.24, py + T * 0.26, T * 0.36, T * 0.44); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(px + T * 0.29, py + T * 0.34, T * 0.26, 4); }
  if (hash(x, y, 1076) < 0.3) decoHeart(g, px + T * 0.76, py + T * 0.34, T * 0.07, '#e84a6a');
}

function bedCap(g, T, px, py, x, y) {
  g.fillStyle = '#e8e4ee'; g.fillRect(px, py, T, T);
  g.fillStyle = '#b8b4c4'; g.fillRect(px, py, T, 5);   // 頭の柵
  g.fillStyle = '#ffffff'; g.fillRect(px + T * 0.2, py + 9, T * 0.6, T * 0.22);
  g.fillStyle = 'rgba(0,0,0,0.07)'; g.fillRect(px + T * 0.2, py + 9 + T * 0.18, T * 0.6, 3);
  g.fillStyle = hash(x, y, 1080) < 0.6 ? '#f4a8c2' : '#a8d8d0'; g.fillRect(px + 2, py + T * 0.44, T - 4, T * 0.56 - 2);
  g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(px + 2, py + T * 0.44, T - 4, 5);
  g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(px + T * 0.3, py + T * 0.5, 2, T * 0.46); g.fillRect(px + T * 0.66, py + T * 0.5, 2, T * 0.46);
}

function vaultCap(g, T, px, py) {
  g.fillStyle = '#b08a4e'; g.fillRect(px, py, T, T);
  g.fillStyle = '#ece4d0'; g.fillRect(px + 5, py + 4, T - 10, T - 8);
  g.fillStyle = 'rgba(120,100,70,0.35)'; g.fillRect(px + 5, py + T / 2 - 1, T - 10, 2);
  g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(px + 5, py + 4, T - 10, 4);
}

/** グランドピアノのかたまり（2×2。1 マスだけでも描ける）の中での、このマスの位置 */
export function pianoBlock(x, y) {
  const ox = dAt(x - 1, y) === DECO.GPIANO ? 1 : 0;
  const oy = dAt(x, y - 1) === DECO.GPIANO ? 1 : 0;
  return { ox, oy, bw: ox || dAt(x + 1, y) === DECO.GPIANO ? 2 : 1, bh: oy || dAt(x, y + 1) === DECO.GPIANO ? 2 : 1 };
}
function pianoCap(g, T, px, py, x, y) {
  const b = pianoBlock(x, y);
  const X = px - b.ox * T, Y = py - b.oy * T, W = b.bw * T, H = b.bh * T;
  g.save();
  g.beginPath(); g.rect(px, py, T, T); g.clip();
  // 胴（鍵盤は南。右の奥がくびれる）
  g.fillStyle = '#15131b';
  g.beginPath();
  g.moveTo(X + W * 0.04, Y + H);   // 胴は、手前の面とつながる所まで（2026-12-31：0.96 で終わっていて、すき間から床が見えた）
  g.lineTo(X + W * 0.04, Y + H * 0.3);
  g.quadraticCurveTo(X + W * 0.04, Y + H * 0.03, X + W * 0.36, Y + H * 0.03);
  g.quadraticCurveTo(X + W * 0.66, Y + H * 0.03, X + W * 0.7, Y + H * 0.32);
  g.quadraticCurveTo(X + W * 0.74, Y + H * 0.5, X + W * 0.96, Y + H * 0.56);
  g.lineTo(X + W * 0.96, Y + H);
  g.closePath(); g.fill();
  // 屋根のつや
  g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(X + W * 0.12, Y + H * 0.62); g.lineTo(X + W * 0.12, Y + H * 0.32); g.quadraticCurveTo(X + W * 0.12, Y + H * 0.12, X + W * 0.36, Y + H * 0.11); g.stroke();
  if (b.bh > 1) {
    g.strokeStyle = 'rgba(255,255,255,0.07)';
    g.beginPath(); g.moveTo(X + W * 0.2, Y + H * 0.56); g.quadraticCurveTo(X + W * 0.5, Y + H * 0.5, X + W * 0.86, Y + H * 0.6); g.stroke();
    // 譜面台と楽譜
    g.fillStyle = '#2a2632'; g.fillRect(X + W * 0.3, Y + H * 0.61, W * 0.4, H * 0.09);
    g.fillStyle = '#f4efe2'; g.fillRect(X + W * 0.34, Y + H * 0.62, W * 0.14, H * 0.07); g.fillRect(X + W * 0.52, Y + H * 0.62, W * 0.14, H * 0.07);
    g.fillStyle = 'rgba(60,50,70,0.55)';
    for (let k = 0; k < 3; k++) { g.fillRect(X + W * 0.355, Y + H * (0.632 + k * 0.018), W * 0.11, 1); g.fillRect(X + W * 0.535, Y + H * (0.632 + k * 0.018), W * 0.11, 1); }
  }
  // 金の帯と鍵盤
  g.fillStyle = '#c8a040'; g.fillRect(X + W * 0.04, Y + H * 0.72, W * 0.92, 2);
  g.fillStyle = '#f4f2ec'; g.fillRect(X + W * 0.08, Y + H * 0.8, W * 0.84, H * 0.12);
  const nk = 11 * b.bw;
  g.fillStyle = '#15131b';
  for (let k = 0; k < nk - 1; k++) if (k % 7 !== 2 && k % 7 !== 6) g.fillRect(X + W * 0.08 + (k + 0.7) * (W * 0.84) / nk, Y + H * 0.8, Math.max(2, W * 0.04 / b.bw), H * 0.07);
  g.restore();
}

/** 図書館の貸し出しカウンター：返却された本の山・貸し出し札の箱（2026-12-31：購買のパンのかごが置いてあった） */
function loanCap(g, T, px, py, x, y) {
  woodTop(g, T, px, py, x, y, '#4a3020', '#8a5e3e', 1088);
  const v = hash(x, y, 1090), B = ['#8a3a4a', '#3a5a7a', '#5a7a4a', '#b8863a', '#6a4a7a'];
  if (v < 0.4) for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(px + T * 0.25 + i * 3, py + T * 0.32 + i * 4, T * 0.4, T * 0.34); g.fillStyle = B[Math.floor(hash(x + i, y, 1092) * 5)]; g.fillRect(px + T * 0.23 + i * 3, py + T * 0.28 + i * 4, T * 0.4, T * 0.34); g.fillStyle = 'rgba(255,240,210,0.6)'; g.fillRect(px + T * 0.28 + i * 3, py + T * 0.34 + i * 4, T * 0.22, 2); }
  else if (v < 0.65) { g.fillStyle = '#5a3a24'; g.fillRect(px + T * 0.24, py + T * 0.34, T * 0.52, T * 0.32); for (let i = 0; i < 7; i++) { g.fillStyle = i % 3 ? '#f6eeda' : '#ffb0c8'; g.fillRect(px + T * (0.27 + 0.065 * i), py + T * 0.37, T * 0.045, T * 0.26); } }
  else if (v < 0.8) paper(g, px + T * 0.3, py + T * 0.28, T * 0.34, T * 0.44);
}
function counterCap(g, T, px, py, x, y, terrain) {
  if (terrain === 'bookMusic') { loanCap(g, T, px, py, x, y); return; }
  g.fillStyle = '#eadfc8'; g.fillRect(px, py, T, T);
  rimEdges(g, T, px, py, x, y, DECO.KCOUNTER, '#8a5a38', 4);
  const v = hash(x, y, 1090);
  if (v < 0.3) {   // パンのかご
    g.fillStyle = '#b8864a'; g.beginPath(); g.ellipse(px + T / 2, py + T / 2, T * 0.3, T * 0.22, 0, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 3; i++) { g.fillStyle = i % 2 ? '#e8b060' : '#d89848'; g.beginPath(); g.ellipse(px + T * (0.36 + 0.14 * i), py + T * (0.46 + 0.06 * (i % 2)), T * 0.1, T * 0.07, 0.4, 0, Math.PI * 2); g.fill(); }
  } else if (v < 0.55) {   // 牛乳びん
    for (let i = 0; i < 3; i++) { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(px + T * (0.3 + 0.2 * i), py + T * 0.5, T * 0.08, 0, Math.PI * 2); g.fill(); g.fillStyle = i === 1 ? '#ff8fb8' : '#8fc8ff'; g.beginPath(); g.arc(px + T * (0.3 + 0.2 * i), py + T * 0.5, T * 0.045, 0, Math.PI * 2); g.fill(); }
  } else if (v < 0.72) {   // 飴のびん
    g.fillStyle = 'rgba(230,245,255,0.7)'; g.beginPath(); g.arc(px + T / 2, py + T / 2, T * 0.2, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 5; i++) { g.fillStyle = ['#ff7fa8', '#ffd060', '#a08fff', '#7fd8b0', '#ff9f70'][i]; g.beginPath(); g.arc(px + T * (0.42 + 0.16 * hash(x, y, 1091 + i)), py + T * (0.42 + 0.16 * hash(x, y, 1096 + i)), T * 0.04, 0, Math.PI * 2); g.fill(); }
  } else if (v < 0.82) { g.fillStyle = '#5a5e6c'; g.fillRect(px + T * 0.24, py + T * 0.3, T * 0.52, T * 0.4); g.fillStyle = '#b8f0c8'; g.fillRect(px + T * 0.3, py + T * 0.34, T * 0.4, T * 0.1); }   // レジ
}

function flowerCap(g, T, px, py, x, y) {
  g.fillStyle = '#8a5648'; g.fillRect(px, py, T, T);
  g.fillStyle = '#3a281e'; g.fillRect(px + 5, py + 5, T - 10, T - 10);
  for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#3e7a3a' : '#4e8a42'; g.beginPath(); g.ellipse(px + 8 + hash(x, y, 1100 + i) * (T - 16), py + 8 + hash(x, y, 1110 + i) * (T - 16), T * 0.11, T * 0.07, hash(x, y, 1120 + i) * 3, 0, Math.PI * 2); g.fill(); }
  const cols = ['#ff8fb8', '#ffffff', '#ffd86a', '#ff6f9f', '#e0a8ff'];
  for (let i = 0; i < 6; i++) {
    const fx = px + 10 + hash(x, y, 1130 + i) * (T - 20), fy = py + 10 + hash(x, y, 1140 + i) * (T - 20);
    g.fillStyle = cols[Math.floor(hash(x, y, 1150 + i) * cols.length)];
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; g.beginPath(); g.arc(fx + Math.cos(a) * 3.2, fy + Math.sin(a) * 3.2, 2.6, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#ffe9a0'; g.beginPath(); g.arc(fx, fy, 1.8, 0, Math.PI * 2); g.fill();
  }
}

export const benchVertical = (x, y) => dAt(x, y - 1) === DECO.BENCH || dAt(x, y + 1) === DECO.BENCH;
function benchCap(g, T, px, py, x, y) {
  const vert = benchVertical(x, y);
  g.fillStyle = '#5a3c24'; g.fillRect(px, py, T, T);
  for (let i = 0; i < 3; i++) {
    g.fillStyle = i === 1 ? '#b0845a' : '#a87c52';
    if (vert) g.fillRect(px + 2 + i * (T / 3), py, T / 3 - 4, T); else g.fillRect(px, py + 2 + i * (T / 3), T, T / 3 - 4);
    g.fillStyle = 'rgba(255,235,200,0.2)';
    if (vert) g.fillRect(px + 2 + i * (T / 3), py, 2, T); else g.fillRect(px, py + 2 + i * (T / 3), T, 2);
  }
}

function presCap(g, T, px, py, x, y) {
  g.fillStyle = '#4a1a18'; g.fillRect(px, py, T, T);
  g.fillStyle = 'rgba(255,200,160,0.06)'; g.fillRect(px, py + 5, T, 6);
  rimEdges(g, T, px, py, x, y, DECO.PRESDESK, '#d8b04a', 3);
  const mid = dAt(x - 1, y) === DECO.PRESDESK && dAt(x + 1, y) === DECO.PRESDESK && dAt(x - 2, y) === DECO.PRESDESK && dAt(x + 2, y) === DECO.PRESDESK;
  if (mid) {   // 名札と、ハートの文鎮
    g.fillStyle = '#d8b04a'; g.fillRect(px + T * 0.2, py + T * 0.62, T * 0.6, T * 0.18);
    g.fillStyle = '#2a1010'; g.fillRect(px + T * 0.23, py + T * 0.65, T * 0.54, T * 0.12);
    glyph(g, '会長', px + T / 2, py + T * 0.715, T * 0.11, '#f0d070');
    decoHeart(g, px + T / 2, py + T * 0.34, T * 0.11, '#ff5f95');
    decoHeart(g, px + T * 0.47, py + T * 0.31, T * 0.035, 'rgba(255,255,255,0.7)');
  } else if (hash(x, y, 1160) < 0.6) { paper(g, px + T * 0.2, py + T * 0.26, T * 0.4, T * 0.5); paper(g, px + T * 0.28, py + T * 0.32, T * 0.4, T * 0.5, 'rgba(255,120,160,0.5)'); g.fillStyle = '#c8323a'; g.beginPath(); g.arc(px + T * 0.6, py + T * 0.72, T * 0.05, 0, Math.PI * 2); g.fill(); }   // 書類と判子
  else { g.fillStyle = '#fff8f4'; g.beginPath(); g.arc(px + T / 2, py + T / 2, T * 0.14, 0, Math.PI * 2); g.fill(); g.fillStyle = '#c87a4a'; g.beginPath(); g.arc(px + T / 2, py + T / 2, T * 0.09, 0, Math.PI * 2); g.fill(); }
}

/** 棚の種類（ロッカー・薬品棚・商品棚） */
export function lockerKind(x, y, terrain) {
  if (terrain === 'clinicLab') return 'medicine';
  if (terrain === 'canteen') return 'goods';
  return 'locker';
}
function lockerCap(g, T, px, py, x, y, terrain) {
  const kind = lockerKind(x, y, terrain);
  g.fillStyle = kind === 'medicine' ? '#d4d8e0' : kind === 'goods' ? '#7a5234' : '#6c7890';
  g.fillRect(px, py, T, T);
  g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(px, py, T, 4);
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(px, py + T - 5, T, 5);
}
function bookCap(g, T, px, py) {
  g.fillStyle = '#4a2e1e'; g.fillRect(px, py, T, T);
  g.fillStyle = 'rgba(255,220,180,0.1)'; g.fillRect(px, py, T, 4);
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(px, py + T - 6, T, 6);
}

const CAPS = {
  [DECO.SDESK]: sdeskCap, [DECO.CAFETBL]: cafeCap, [DECO.TDESK]: tableCap, [DECO.SICKBED]: bedCap, [DECO.VAULT]: vaultCap, [DECO.GPIANO]: pianoCap,
  [DECO.KCOUNTER]: counterCap, [DECO.FLOWERBED]: flowerCap, [DECO.BENCH]: benchCap, [DECO.PRESDESK]: presCap, [DECO.LOCKER]: lockerCap, [DECO.BOOKCASE]: bookCap
};
/** 置き物の上面（箱の上に貼る絵）。描いたら true */
export function drawAcademyCap(g, T, x, y, deco, terrain) {
  const fn = CAPS[deco];
  if (!fn) return false;
  fn(g, T, x * T, y * T, x, y, terrain);
  return true;
}
