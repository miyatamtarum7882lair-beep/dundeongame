// File: src/ui/academy/walls.js
// サキュバス学園の見た目：建物の正面・天井・屋根
import { hash } from '../cellHash.js';
import { decoHeart } from '../drawKit.js';
import { glyph, isAcademy, waterCached, rockTop, ACADEMY_FURN, academyIndoor, speck } from '../academy3d.js';
import { dAt, underDeco } from './where.js';
import { DECO, TILE } from '../../dungeon/tiles.js';
import { paintFloor, poolTile } from './floors.js';
import { FRONTS } from './faces.js';
import { drawEastRoof } from '../east3d.js';

/** 夕焼けを映す窓（枠つき） */
function sunsetWindow(g, x0, y0, w, h, frame = '#f0e8dc', panes = 2) {
  g.fillStyle = frame; g.fillRect(x0 - 3, y0 - 3, w + 6, h + 6);
  const gr = g.createLinearGradient(0, y0, 0, y0 + h);
  gr.addColorStop(0, '#ffb884'); gr.addColorStop(0.55, '#ff8fa8'); gr.addColorStop(1, '#8a6ab0');
  g.fillStyle = gr; g.fillRect(x0, y0, w, h);
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.beginPath(); g.moveTo(x0 + w * 0.12, y0 + h); g.lineTo(x0 + w * 0.42, y0); g.lineTo(x0 + w * 0.58, y0); g.lineTo(x0 + w * 0.28, y0 + h); g.closePath(); g.fill();
  g.fillStyle = frame;
  for (let k = 1; k < panes; k++) g.fillRect(x0 + (w * k) / panes - 1, y0, 2, h);
  g.fillRect(x0, y0 + h * 0.5 - 1, w, 2);
}
function poster(g, x0, y0, w, h, x, y, k) {
  g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x0 + 2, y0 + 2, w, h);
  g.fillStyle = '#f6f0e4'; g.fillRect(x0, y0, w, h);
  g.fillStyle = ['#ff8fb8', '#8fb8ff', '#ffc86a', '#b89aff'][Math.floor(hash(x, y, k) * 4)]; g.fillRect(x0, y0, w, h * 0.28);
  g.fillStyle = 'rgba(90,80,100,0.5)'; for (let i = 0; i < 3; i++) g.fillRect(x0 + 3, y0 + h * (0.42 + 0.16 * i), w - 6, 1.5);
  decoHeart(g, x0 + w / 2, y0 + h * 0.14, Math.min(w, h) * 0.1, '#ffffff');
  g.fillStyle = '#e84a6a'; g.beginPath(); g.arc(x0 + w / 2, y0 + 2, 2, 0, Math.PI * 2); g.fill();
}
/** 中の壁の土台：上は漆喰（plaster）・下は腰板（wain）。x が 3 の倍数に柱 */
function wallBase(g, T, px, py, x, { plaster, wain, rail, split = 0.64, groove = true }) {
  g.fillStyle = plaster; g.fillRect(px, py, T, T * split);
  g.fillStyle = 'rgba(0,0,0,0.1)'; g.fillRect(px, py, T, 5);
  g.fillStyle = wain; g.fillRect(px, py + T * split, T, T * (1 - split));
  if (groove) { g.fillStyle = 'rgba(0,0,0,0.16)'; for (let k = 0; k < 4; k++) g.fillRect(px + k * (T / 4), py + T * split, 1.5, T * (1 - split)); }
  g.fillStyle = rail; g.fillRect(px, py + T * split - 2, T, 4);
  g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(px, py + T - 5, T, 5);
  if (x % 3 === 0) { g.fillStyle = 'rgba(0,0,0,0.1)'; g.fillRect(px, py, 5, T); }
}
const BASES = {
  classWing: { plaster: '#d6cbb6', wain: '#7a5a3c', rail: '#5a3e28' },
  clinicLab: { plaster: '#dfe3e8', wain: '#c4ccd4', rail: '#8fd0c0', groove: false },
  canteen: { plaster: '#e0d2b0', wain: '#b8763e', rail: '#8a5228' },
  bookMusic: { plaster: '#5a4030', wain: '#3e2a1e', rail: '#2a1a12' },
  councilRoom: { plaster: '#5e1c30', wain: '#3a2218', rail: '#d8b04a', split: 0.66 }
};
/** 建物の中の壁の、窓のあるマス（窓の光。ui/windowLight.js）：FACES の、窓を描く所と同じ決め方。hw：幅の半分・v0・v1：壁の上からの割合 */
const WIN_AT = { classWing: [1300, 0.28, 0.34, 0.14, 0.54], clinicLab: [1310, 0.24, 0.31, 0.14, 0.54], canteen: [1321, 0.24, 0.34, 0.14, 0.54], bookMusic: [1330, 0.22, 0.25, 0.11, 0.59], councilRoom: [1340, 0.2, 0.25, 0.14, 0.58] };
export function academyWindowAt(terrain, x, y) {
  const W = WIN_AT[terrain];
  return W && hash(x, y, W[0]) < W[1] ? { hw: W[2], v0: W[3], v1: W[4] } : null;
}
const FACES = {
  classWing(g, T, px, py, x, y, plain) {
    wallBase(g, T, px, py, x, BASES.classWing);
    if (plain) return;
    const v = hash(x, y, 1300);
    if (v < 0.28) sunsetWindow(g, px + 10, py + 9, T - 20, T * 0.4);
    else if (v < 0.42) poster(g, px + T * 0.26, py + T * 0.14, T * 0.48, T * 0.4, x, y, 1301);
    else if (v < 0.5) { g.fillStyle = '#6a4a30'; g.fillRect(px + 8, py + T * 0.12, T - 16, T * 0.42); g.fillStyle = '#b89a6a'; g.fillRect(px + 11, py + T * 0.15, T - 22, T * 0.36); poster(g, px + 14, py + T * 0.19, T * 0.24, T * 0.26, x, y, 1302); poster(g, px + T * 0.52, py + T * 0.22, T * 0.22, T * 0.22, x, y, 1303); }   // 掲示板
  },
  clinicLab(g, T, px, py, x, y, plain) {
    wallBase(g, T, px, py, x, BASES.clinicLab);
    g.fillStyle = 'rgba(120,140,160,0.18)';
    for (let k = 0; k < 4; k++) g.fillRect(px + k * (T / 4), py + T * 0.64, 1, T * 0.36);
    g.fillRect(px, py + T * 0.82, T, 1);
    if (plain) return;
    const v = hash(x, y, 1310);
    if (v < 0.24) sunsetWindow(g, px + 12, py + 9, T - 24, T * 0.4, '#f4f6f8');
    else if (v < 0.36) {   // 桃色の十字の札
      g.fillStyle = '#ffffff'; g.fillRect(px + T * 0.3, py + T * 0.16, T * 0.4, T * 0.34);
      g.fillStyle = '#ff6f9f'; g.fillRect(px + T * 0.46, py + T * 0.21, T * 0.08, T * 0.24); g.fillRect(px + T * 0.38, py + T * 0.29, T * 0.24, T * 0.08);
    } else if (v < 0.44) {   // 視力の表
      g.fillStyle = '#f6f6f0'; g.fillRect(px + T * 0.32, py + T * 0.1, T * 0.36, T * 0.46);
      g.fillStyle = '#2a2a34'; for (let r = 0; r < 4; r++) for (let c = 0; c <= r; c++) g.fillRect(px + T * 0.5 - (r + 1) * 3 + c * 6, py + T * (0.15 + 0.1 * r), 4 - r * 0.6, 4 - r * 0.6);
    }
  },
  canteen(g, T, px, py, x, y, plain) {
    wallBase(g, T, px, py, x, { ...BASES.canteen, groove: false });
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { g.fillStyle = hash(x * 4 + c, y * 3 + r, 1320) < 0.5 ? 'rgba(255,220,170,0.14)' : 'rgba(60,30,10,0.12)'; g.fillRect(px + c * (T / 4) + 1, py + T * 0.66 + r * (T * 0.1) + 1, T / 4 - 2, T * 0.1 - 2); }
    if (plain) return;
    const v = hash(x, y, 1321);
    if (v < 0.24) sunsetWindow(g, px + 10, py + 9, T - 20, T * 0.4);
    else if (v < 0.4) {   // 品書きの黒板
      g.fillStyle = '#6a4a30'; g.fillRect(px + 8, py + T * 0.12, T - 16, T * 0.42);
      g.fillStyle = '#22362c'; g.fillRect(px + 11, py + T * 0.15, T - 22, T * 0.36);
      g.fillStyle = 'rgba(255,255,255,0.75)'; for (let i = 0; i < 3; i++) g.fillRect(px + 15, py + T * (0.21 + 0.09 * i), T * 0.3 + 8 * hash(x, y, 1322 + i), 2);
      g.fillStyle = 'rgba(255,150,190,0.9)'; for (let i = 0; i < 3; i++) g.fillRect(px + T - 26, py + T * (0.21 + 0.09 * i), 10, 2);
    }
  },
  bookMusic(g, T, px, py, x, y, plain) {
    wallBase(g, T, px, py, x, BASES.bookMusic);
    g.fillStyle = 'rgba(255,220,180,0.05)'; g.fillRect(px + 6, py + 8, T - 12, T * 0.5);
    if (plain) return;
    const v = hash(x, y, 1330);
    if (v < 0.22) {   // 縦長の窓と、ワインのカーテン
      sunsetWindow(g, px + 16, py + 7, T - 32, T * 0.48, '#3a2418', 1);
      g.fillStyle = '#6a1c30'; g.fillRect(px + 10, py + 5, 9, T * 0.54); g.fillRect(px + T - 19, py + 5, 9, T * 0.54);
      g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(px + 14, py + 5, 2, T * 0.54); g.fillRect(px + T - 15, py + 5, 2, T * 0.54);
    } else if (v < 0.38) {   // 金の額（音符）
      g.fillStyle = '#c8a040'; g.fillRect(px + T * 0.26, py + T * 0.14, T * 0.48, T * 0.36);
      g.fillStyle = '#efe6d2'; g.fillRect(px + T * 0.3, py + T * 0.18, T * 0.4, T * 0.28);
      g.fillStyle = 'rgba(60,50,60,0.6)'; for (let i = 0; i < 4; i++) g.fillRect(px + T * 0.32, py + T * (0.23 + 0.05 * i), T * 0.36, 1);
      glyph(g, '♪', px + T * 0.5, py + T * 0.32, T * 0.18, '#c84a7a');
    }
  },
  councilRoom(g, T, px, py, x, y, plain) {
    wallBase(g, T, px, py, x, BASES.councilRoom);
    g.fillStyle = 'rgba(255,170,190,0.08)';
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const cx = px + (c + 0.5 + (r % 2) * 0.5) * (T / 3) - (r % 2) * (T / 6), cy = py + (r + 0.5) * (T * 0.2) + 3; g.beginPath(); g.moveTo(cx, cy - 6); g.lineTo(cx + 5, cy); g.lineTo(cx, cy + 6); g.lineTo(cx - 5, cy); g.closePath(); g.fill(); }
    g.fillStyle = '#d8b04a'; g.fillRect(px, py + 3, T, 2);
    if (plain) return;
    const v = hash(x, y, 1340);
    if (v < 0.2) {
      sunsetWindow(g, px + 16, py + 9, T - 32, T * 0.44, '#d8b04a', 1);
      g.fillStyle = '#3a1020'; g.fillRect(px + 9, py + 6, 10, T * 0.54); g.fillRect(px + T - 19, py + 6, 10, T * 0.54);
      g.fillStyle = '#d8b04a'; g.fillRect(px + 9, py + T * 0.38, 10, 3); g.fillRect(px + T - 19, py + T * 0.38, 10, 3);
    } else if (v < 0.34) {   // 金の額の肖像
      g.fillStyle = '#d8b04a'; g.fillRect(px + T * 0.28, py + T * 0.1, T * 0.44, T * 0.46);
      g.fillStyle = '#2a1420'; g.fillRect(px + T * 0.32, py + T * 0.14, T * 0.36, T * 0.38);
      g.fillStyle = '#ff9fc0'; g.beginPath(); g.arc(px + T * 0.5, py + T * 0.28, T * 0.07, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(px + T * 0.5, py + T * 0.46, T * 0.12, T * 0.09, 0, Math.PI, Math.PI * 2); g.fill();
    } else if (v < 0.42) {   // 壁の灯り
      const gr = g.createRadialGradient(px + T / 2, py + T * 0.3, 2, px + T / 2, py + T * 0.3, T * 0.4);
      gr.addColorStop(0, 'rgba(255,210,150,0.45)'); gr.addColorStop(1, 'rgba(255,210,150,0)');
      g.fillStyle = gr; g.fillRect(px, py, T, T * 0.64);
      g.fillStyle = '#d8b04a'; g.fillRect(px + T / 2 - 2, py + T * 0.3, 4, T * 0.14);
      g.fillStyle = '#fff0c8'; g.beginPath(); g.ellipse(px + T / 2, py + T * 0.28, T * 0.06, T * 0.08, 0, 0, Math.PI * 2); g.fill();
    }
  },
  // 校舎の外壁（2 段に重ねる）：クリーム色のコンクリートと、横長の窓
  gymField(g, T, px, py, x, y) {
    g.fillStyle = '#cfc6b4'; g.fillRect(px, py, T, T);
    g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(px, py, T, 4);
    g.fillStyle = '#a49c8c'; g.fillRect(px, py + T - 8, T, 8);
    if (hash(x, y, 1350) < 0.72) {
      sunsetWindow(g, px + 7, py + 12, T - 14, T * 0.46, '#e8ecf0', 2);
      g.fillStyle = '#b8b0a0'; g.fillRect(px + 4, py + 12 + T * 0.46 + 3, T - 8, 3);
    }
    if (x % 4 === 0) { g.fillStyle = '#9a9488'; g.fillRect(px + 1, py, 4, T); }
  },
  // プールの建物：白い壁と青い帯・丸い窓
  poolBeach(g, T, px, py, x, y) {
    g.fillStyle = '#e6eaee'; g.fillRect(px, py, T, T);
    g.fillStyle = '#4aa0d0'; g.fillRect(px, py + T * 0.68, T, T * 0.12);
    g.fillStyle = '#7ac0e4'; g.fillRect(px, py + T * 0.8, T, 3);
    g.fillStyle = 'rgba(0,0,0,0.07)'; g.fillRect(px, py, T, 4);
    const v = hash(x, y, 1360);
    if (v < 0.4) {
      g.fillStyle = '#c8d0d8'; g.beginPath(); g.arc(px + T / 2, py + T * 0.34, T * 0.2, 0, Math.PI * 2); g.fill();
      const gr = g.createLinearGradient(0, py + T * 0.16, 0, py + T * 0.52);
      gr.addColorStop(0, '#ffb884'); gr.addColorStop(1, '#ff8fa8');
      g.fillStyle = gr; g.beginPath(); g.arc(px + T / 2, py + T * 0.34, T * 0.15, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.3)'; g.beginPath(); g.arc(px + T * 0.46, py + T * 0.3, T * 0.05, 0, Math.PI * 2); g.fill();
    } else if (v < 0.6) { g.fillStyle = '#b8c0c8'; for (let k = 0; k < 5; k++) g.fillRect(px + 12, py + 12 + k * 6, T - 24, 3); }   // よろい戸
    g.fillStyle = '#b4bcc4'; g.fillRect(px, py + T - 6, T, 6);
  },
  // 寮：あたたかいれんがと、桃色のカーテンの窓
  dormShrine(g, T, px, py, x, y) {
    g.fillStyle = '#6a3c30'; g.fillRect(px, py, T, T);
    for (let r = 0; r < 6; r++) for (let c = -1; c < 4; c++) {
      const bx = px + c * (T / 3) + (r % 2) * (T / 6);
      const x0 = Math.max(px, bx + 1), x1 = Math.min(px + T, bx + T / 3 - 1);
      if (x1 <= x0) continue;
      g.fillStyle = hash(x * 4 + c, y * 6 + r, 1370) < 0.5 ? '#a0604e' : '#945646';
      g.fillRect(x0, py + r * (T / 6) + 1, x1 - x0, T / 6 - 2);
    }
    const v = hash(x, y, 1371);
    if (v < 0.58) {
      const lit = hash(x, y, 1372) < 0.65;
      g.fillStyle = '#f0e6d6'; g.fillRect(px + 11, py + 10, T - 22, T * 0.5);
      g.fillStyle = lit ? '#ffd9a0' : '#3a3048'; g.fillRect(px + 14, py + 13, T - 28, T * 0.5 - 6);
      g.fillStyle = lit ? '#ff9fc0' : '#6a4a6a';
      g.beginPath(); g.moveTo(px + 14, py + 13); g.lineTo(px + T * 0.42, py + 13); g.quadraticCurveTo(px + T * 0.3, py + T * 0.36, px + 14, py + T * 0.5 + 7); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(px + T - 14, py + 13); g.lineTo(px + T * 0.58, py + 13); g.quadraticCurveTo(px + T * 0.7, py + T * 0.36, px + T - 14, py + T * 0.5 + 7); g.closePath(); g.fill();
      g.fillStyle = '#f0e6d6'; g.fillRect(px + T / 2 - 1, py + 13, 2, T * 0.5 - 6);
      if (hash(x, y, 1373) < 0.4) { g.fillStyle = '#7a4a34'; g.fillRect(px + 9, py + 10 + T * 0.5, T - 18, 6); for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#ff8fb8' : '#ffffff'; g.beginPath(); g.arc(px + 15 + k * ((T - 30) / 3), py + 10 + T * 0.5, 3, 0, Math.PI * 2); g.fill(); } }
    }
    g.fillStyle = '#4a2a22'; g.fillRect(px, py + T - 6, T, 6);
  }
};

/** 黒板（校舎の壁の手前の面）：緑の板・木の枠・チョークの受け。つながった黒板の、はしにだけ枠 */
function blackboard(g, T, px, py, x, y, terrain) {
  (FACES[terrain] ?? FACES.classWing)(g, T, px, py, x, y, true);
  const L = dAt(x - 1, y) !== DECO.BBOARD, R = dAt(x + 1, y) !== DECO.BBOARD;
  const x0 = px + (L ? 5 : 0), x1 = px + T - (R ? 5 : 0);
  const y0 = py + T * 0.13, y1 = py + T * 0.58;
  g.fillStyle = '#7a5634'; g.fillRect(x0, y0 - 3, x1 - x0, y1 - y0 + 6);
  g.fillStyle = '#24503e'; g.fillRect(x0 + (L ? 3 : 0), y0, x1 - x0 - (L ? 3 : 0) - (R ? 3 : 0), y1 - y0);
  g.fillStyle = 'rgba(255,255,255,0.05)';
  g.beginPath(); g.ellipse(px + T * (0.3 + 0.4 * hash(x, y, 1380)), (y0 + y1) / 2, T * 0.3, (y1 - y0) * 0.3, 0.2, 0, Math.PI * 2); g.fill();
  const v = hash(x, y, 1381);
  if (v < 0.35) { g.strokeStyle = 'rgba(255,170,200,0.9)'; g.lineWidth = 1.6; const hx = px + T / 2, hy = (y0 + y1) / 2, s = T * 0.11; g.beginPath(); g.moveTo(hx, hy + s * 0.9); g.bezierCurveTo(hx - s * 1.3, hy + s * 0.1, hx - s * 0.9, hy - s * 1.1, hx, hy - s * 0.35); g.bezierCurveTo(hx + s * 0.9, hy - s * 1.1, hx + s * 1.3, hy + s * 0.1, hx, hy + s * 0.9); g.stroke(); }
  else { g.fillStyle = 'rgba(255,255,255,0.7)'; for (let i = 0; i < 3; i++) g.fillRect(px + 9 + 4 * hash(x, y, 1382 + i), y0 + (y1 - y0) * (0.22 + 0.24 * i), T * (0.3 + 0.35 * hash(x, y, 1385 + i)), 1.6); }
  g.fillStyle = '#8a6440'; g.fillRect(x0, y1 + 3, x1 - x0, 4);
  g.fillStyle = '#ffffff'; g.fillRect(px + T * 0.24, y1 + 1, 7, 2.5);
  g.fillStyle = '#ffa8c8'; g.fillRect(px + T * 0.6, y1 + 1, 6, 2.5);
}

/** ソファ（生徒会室・応接室）：ワイン色の革。真上からの絵（箱の上面にも使う） */
function sofaTop(g, T, px, py, x, y, terrain) {
  paintFloor(g, T, x, y, underDeco(x, y, terrain), terrain);
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(px + 3, py + 8, T - 2, T - 8);
  g.fillStyle = '#7a1c38'; g.fillRect(px + 1, py + 5, T - 2, T - 9);
  g.fillStyle = '#9a2a4a'; g.fillRect(px + 3, py + T * 0.34, T - 6, T * 0.46);
  g.fillStyle = 'rgba(255,190,210,0.2)'; g.fillRect(px + 3, py + T * 0.34, T - 6, 4);
  g.fillStyle = '#d8b04a'; g.beginPath(); g.arc(px + T / 2, py + T * 0.2, 2.5, 0, Math.PI * 2); g.fill();
}

function shadowUnder(g, T, px, py, inset = 6) {
  g.fillStyle = 'rgba(0,0,0,0.26)';
  g.fillRect(px + inset + 2, py + inset + 4, T - inset * 2, T - inset * 2);
}

/** 置き物の下の床（真上から）・手前の面（face）・建物。描いたら true（繁華街の家具は false：districtView のいままでの絵） */
export function drawAcademyWall(g, T, x, y, deco, face, terrain, time) {
  if (!isAcademy(terrain)) return false;
  const px = x * T;
  const py = y * T;
  if (deco === DECO.POOLW) { poolTile(g, T, px, py, x, y); return true; }
  if (deco === DECO.LAKE) { waterCached(g, T, px, py, x, y, time, false); return true; }
  if (deco === DECO.SOFA) { sofaTop(g, T, px, py, x, y, terrain); return true; }
  if (deco === DECO.ROCK) { paintFloor(g, T, x, y, underDeco(x, y, terrain), terrain); rockTop(g, T, px, py, x, y); return true; }
  if (deco === DECO.BARREL) { paintFloor(g, T, x, y, underDeco(x, y, terrain), terrain); g.fillStyle = '#6a4422'; g.beginPath(); g.arc(px + T / 2, py + T / 2, T * 0.32, 0, Math.PI * 2); g.fill(); return true; }
  const F = ACADEMY_FURN[deco];
  if (F) {
    if (face && FRONTS[deco]) { FRONTS[deco](g, T, px, py, x, y, terrain); return true; }
    paintFloor(g, T, x, y, underDeco(x, y, terrain), terrain);
    if (!F.prop) shadowUnder(g, T, px, py, F.inset ?? 0);
    return true;
  }
  if (deco === DECO.SAKURA || deco === DECO.LANTERN || deco === DECO.PARASOL) { paintFloor(g, T, x, y, underDeco(x, y, terrain), terrain); return true; }
  if (deco !== DECO.NONE && deco !== DECO.BBOARD) return false;
  // 建物
  if (face) {
    if (deco === DECO.BBOARD) blackboard(g, T, px, py, x, y, terrain);
    else (FACES[terrain] ?? FACES.classWing)(g, T, px, py, x, y, false);
    const foot = g.createLinearGradient(0, py + T - 12, 0, py + T);
    foot.addColorStop(0, 'rgba(0,0,0,0)');
    foot.addColorStop(1, 'rgba(0,0,0,0.35)');
    g.fillStyle = foot;
    g.fillRect(px, py + T - 12, T, 12);
    return true;
  }
  if (academyIndoor(terrain)) drawAcademyCeiling(g, T, x, y, false, terrain);
  else drawAcademyRoof(g, T, x, y, false, time, null, terrain);
  return true;
}

/** 中の区画の天井：暗い板の天井と、蛍光灯。生徒会室は、木の格天井 */
export function drawAcademyCeiling(g, T, x, y, unseen, terrain) {
  const px = x * T;
  const py = y * T;
  if (terrain === 'councilRoom' || terrain === 'bookMusic') {
    g.fillStyle = (x + y) % 2 ? '#2e1c16' : '#2a1914';
    g.fillRect(px, py, T, T);
    g.fillStyle = '#1e120e'; g.fillRect(px, py, T, 3); g.fillRect(px, py, 3, T);
    if (terrain === 'councilRoom') { g.fillStyle = 'rgba(216,176,74,0.35)'; g.fillRect(px + 5, py + 5, T - 7, 1); g.fillRect(px + 5, py + 5, 1, T - 7); }
  } else {
    g.fillStyle = (x + y) % 2 ? '#34313c' : '#302d38';
    g.fillRect(px, py, T, T);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(px, py, T, 1); g.fillRect(px, py, 1, T);
    speck(g, px, py, T, x, y, 1400, 6, 'rgba(255,255,255,0.05)', 2);
    if (x % 3 === 1 && y % 2 === 0) {
      g.fillStyle = 'rgba(255,236,214,0.06)'; g.fillRect(px + 4, py + T / 2 - 9, T - 8, 18);
      g.fillStyle = unseen ? 'rgba(138,132,144,0.45)' : 'rgba(232,224,216,0.26)'; g.fillRect(px + 8, py + T / 2 - 3, T - 16, 6);   // 溶けた手前の壁の上で、白い線だけが浮いて見えたので、うすく（2026-12-31）
    }
  }
  if (unseen) { g.fillStyle = 'rgba(4,0,10,0.45)'; g.fillRect(px, py, T, T); }
}

/** 屋上（真上から）：校舎は平らなコンクリートの屋上（ふちに立ち上がり）。寮は瓦 */
export function drawAcademyRoof(g, T, x, y, unseen, time, map, terrain = map?.terrain) {
  if (terrain === 'dormShrine') {
    drawEastRoof(g, T, x, y, unseen, time, map);
    if (map) {   // 学園の置き物（机・花壇）のとなりにも、軒のふち（東洋の町の屋根は、東洋の町の置き物しか見ない。2026-12-19）
      const furn = (dx, dy) => { const xx = x + dx, yy = y + dy; return xx >= 0 && yy >= 0 && xx < map.w && yy < map.h && map.tiles[yy * map.w + xx] === TILE.WALL && Boolean(ACADEMY_FURN[map.deco[yy * map.w + xx]]); };
      g.fillStyle = unseen ? '#15171f' : '#1e212c';
      if (furn(0, -1)) g.fillRect(x * T, y * T, T, 5);
      if (furn(0, 1)) g.fillRect(x * T, y * T + T - 5, T, 5);
      if (furn(-1, 0)) g.fillRect(x * T, y * T, 5, T);
      if (furn(1, 0)) g.fillRect(x * T + T - 5, y * T, 5, T);
    }
    return;
  }
  const px = x * T;
  const py = y * T;
  const pool = terrain === 'poolBeach';
  g.fillStyle = (Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? (pool ? '#566270' : '#4e4c58') : (pool ? '#525e6c' : '#4a4854');
  g.fillRect(px, py, T, T);
  g.fillStyle = 'rgba(0,0,0,0.2)';
  if (x % 2 === 0) g.fillRect(px, py, 1.5, T);
  if (y % 2 === 0) g.fillRect(px, py, T, 1.5);
  speck(g, px, py, T, x, y, 1410, 6, 'rgba(255,255,255,0.05)', 2);
  const v = hash(x, y, 1411);
  if (v < 0.035) { g.fillStyle = '#7a7c88'; g.fillRect(px + 14, py + 16, T - 28, T - 32); g.fillStyle = '#3a3c46'; for (let k = 0; k < 4; k++) g.fillRect(px + 18, py + 21 + k * 6, T - 36, 2); }   // 室外機
  else if (v < 0.06) { g.fillStyle = 'rgba(255,170,190,0.28)'; g.fillRect(px + 12, py + 12, T - 24, T - 24); g.fillStyle = '#8a8c98'; g.fillRect(px + 12, py + T / 2 - 1, T - 24, 2); g.fillRect(px + T / 2 - 1, py + 12, 2, T - 24); }   // 天窓（夕焼け）
  if (map) {
    const open = (dx, dy) => { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= map.w || yy >= map.h) return false; const d = map.deco[yy * map.w + xx]; return map.tiles[yy * map.w + xx] !== TILE.WALL || (d !== DECO.NONE && d !== DECO.BBOARD); };
    g.fillStyle = pool ? '#dfe6ec' : '#8a8894';
    if (open(0, -1)) g.fillRect(px, py, T, 5);
    if (open(0, 1)) g.fillRect(px, py + T - 5, T, 5);
    if (open(-1, 0)) g.fillRect(px, py, 5, T);
    if (open(1, 0)) g.fillRect(px + T - 5, py, 5, T);
  }
  if (unseen) { g.fillStyle = 'rgba(4,0,10,0.35)'; g.fillRect(px, py, T, T); }
}
