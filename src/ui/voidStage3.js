// File: src/ui/voidStage3.js
// ステージ 3（淫魔の繁華街）のマップの作りこみ（2026-12-10）
//   屋内の街区の「何も無い所」（ui/voidScenery.js のテーマ）：
//     c_club   地下のクラブ：鉄骨の天井と、行にのびるネオン管・スピーカーの格子。上に、照明の櫓・スピーカーの山・ハートのネオン看板
//     c_tavern 酒場：屋根裏の板と梁。上に、樽の山・木箱・吊りランプ
//     c_casino カジノの館：金の縁の赤い天井板（ハート・ダイヤ・スペード）。上に、金貨の山・大きなさいころ・スロット台
//     東洋の町の宿・サキュバス学園の中の区画（2026-12-28）：部屋の天井を、そのままつづける
//   外の街区の屋上の飾り（建物の上。cellOk で建物のマスだけ）：
//     c_roof_plaza 噴水の広場：ハートのネオン看板・屋上のパラソル・鉢植えの木
//     c_roof_rain  雨の裏通り：傘・給水タンク・「OPEN」の小さなネオン
//     c_roof_slum  スラム街：洗濯物の綱・パラボラ・煙の出るトタンの煙突・木箱
//   低い塀の上の、金網のフェンス（DECO.HEDGE。外の街区の薄い壁のところどころ）：すき間から奥が見える（通れない）
import { registerVoidTheme, registerVoidPicker, voidArt, heartPath, glowDot } from './voidScenery.js';
import { tileHash } from './mapRealism.js';
import { drawGapScreen } from './gapScreen.js';
import { drawGapBase, GAP_BASE_H } from './gapBase.js';
import { buildingAt } from './district3d.js';
import { drawDistrictCeiling } from './districtView.js';
import { ACADEMY_INDOOR } from '../dungeon/academyTerrains.js';
import { canMake } from '../core/util.js';
import { TILE, DECO } from '../dungeon/tiles.js';

const N = 12;

// ---------------- 光る（動き） ----------------
function pulse(fx, fy, r, rgb, base = 0.45) {
  return (c) => {
    const k = 0.75 + 0.25 * Math.sin(c.time * 2.2 + c.seed);
    glowDot(c, c.left + fx * c.s, c.top + fy * c.s, r * c.s, rgb, base * k * c.a);
  };
}
function smoke(fx, fy) {
  return (c) => {
    for (let k = 0; k < 3; k++) {
      const life = 4;
      const u = ((c.time + k * 1.33 + (c.seed % 5) * 0.4) % life) / life;
      glowDot(c, c.left + (fx + u * 10) * c.s, c.top + (fy - u * 40) * c.s, (5 + u * 12) * c.s, '200,190,210', Math.sin(u * Math.PI) * 0.28 * c.a);
    }
  };
}

// ---------------- 飾りの絵 ----------------
const art = (k, w, h, f) => voidArt(k, w, h, f);
function speakerStack(v) {
  return art(`c3spk:${v}`, 40, 62, (g) => {
    for (const [y, h] of [[34, 26], [8, 26]]) {
      g.fillStyle = '#16121c'; g.fillRect(4, y, 32, h);
      g.fillStyle = '#2a2434'; g.fillRect(4, y, 32, 2);
      g.fillStyle = '#0a080e'; g.beginPath(); g.arc(20, y + h / 2 + 2, 8, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ff4fa3'; g.lineWidth = 1; g.beginPath(); g.arc(20, y + h / 2 + 2, 8.5, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#3a3048'; g.beginPath(); g.arc(20, y + h / 2 + 2, 3, 0, Math.PI * 2); g.fill();
    }
  });
}
function lightRig(v) {
  return art(`c3rig:${v}`, 40, 84, (g) => {
    g.strokeStyle = '#4a4458'; g.lineWidth = 1.5;
    for (const x of [10, 30]) { g.beginPath(); g.moveTo(x, 82); g.lineTo(x, 16); g.stroke(); }
    for (let y = 80; y > 18; y -= 10) { g.beginPath(); g.moveTo(10, y); g.lineTo(30, y - 10); g.stroke(); }
    g.fillStyle = '#2a2434'; g.fillRect(4, 10, 32, 6);
    const cols = ['#ff4fa3', '#b46bff', '#7f9cff', '#ffd36b'];
    for (let k = 0; k < 4; k++) { g.fillStyle = '#1a1620'; g.fillRect(5 + k * 8, 2, 6, 8); g.fillStyle = cols[(k + v) % 4]; g.beginPath(); g.arc(8 + k * 8, 9, 2.4, 0, Math.PI * 2); g.fill(); }
  });
}
function neonHeart(v) {
  return art(`c3neon:${v}`, 60, 54, (g) => {
    g.fillStyle = '#120c1a'; g.fillRect(4, 4, 52, 42);
    g.fillStyle = '#2a2434'; g.fillRect(28, 46, 4, 8);
    const col = v % 2 ? '#ff5fd2' : '#ff4fa3';
    g.strokeStyle = col; g.lineWidth = 3; heartPath(g, 30, 25, 14); g.stroke();
    g.strokeStyle = 'rgba(255,214,236,0.9)'; g.lineWidth = 1; heartPath(g, 30, 25, 14); g.stroke();
    g.fillStyle = '#ffd6ec'; g.fillRect(12, 39, 36, 2);
  });
}
function barrels(v) {
  return art(`c3barrel:${v}`, 54, 52, (g) => {
    const barrel = (x, y) => {
      const gr = g.createLinearGradient(x - 11, 0, x + 11, 0);
      gr.addColorStop(0, '#4a2e1a'); gr.addColorStop(0.5, '#9a6a40'); gr.addColorStop(1, '#4a2e1a');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, 11, 15, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#2a2a2e'; g.lineWidth = 1.6; for (const dy of [-8, 8]) { g.beginPath(); g.ellipse(x, y + dy, 10.5, 2.5, 0, 0, Math.PI); g.stroke(); }
    };
    barrel(15, 36); barrel(39, 36); barrel(27, 16);
    g.fillStyle = '#c8a070'; g.beginPath(); g.ellipse(27, 4, 8, 3, 0, 0, Math.PI * 2); g.fill();
  });
}
function crates(v) {
  return art(`c3crate:${v}`, 44, 40, (g) => {
    const box = (x, y, s) => {
      g.fillStyle = '#8a6040'; g.fillRect(x, y, s, s);
      g.strokeStyle = '#5a3a22'; g.lineWidth = 1.4; g.strokeRect(x + 1, y + 1, s - 2, s - 2);
      g.beginPath(); g.moveTo(x + 1, y + 1); g.lineTo(x + s - 1, y + s - 1); g.stroke();
      g.fillStyle = 'rgba(255,230,190,0.2)'; g.fillRect(x, y, s, 1.5);
    };
    box(2, 18, 20); box(22, 22, 18); box(10, 2, 16);
  });
}
function hangLamp(v) {
  return art(`c3lamp:${v}`, 26, 64, (g) => {
    g.fillStyle = '#4a3020'; g.fillRect(11, 6, 4, 58); g.fillRect(4, 4, 18, 4);
    g.strokeStyle = '#2a1a10'; g.beginPath(); g.moveTo(20, 8); g.lineTo(20, 18); g.stroke();
    g.fillStyle = '#2a2430'; g.fillRect(15, 18, 10, 2);
    g.fillStyle = '#ffc890'; g.fillRect(16, 20, 8, 10);
    g.fillStyle = '#2a2430'; g.fillRect(15, 30, 10, 2);
  });
}
function coinStack(v) {
  return art(`c3coin:${v}`, 44, 46, (g) => {
    for (const [x, n] of [[12, 6], [26, 9], [36, 4]]) {
      for (let k = 0; k < n; k++) {
        const y = 42 - k * 4;
        g.fillStyle = '#b8862a'; g.beginPath(); g.ellipse(x, y + 1, 8, 3, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffd36b'; g.beginPath(); g.ellipse(x, y, 8, 3, 0, 0, Math.PI * 2); g.fill();
      }
    }
    g.fillStyle = '#ff4fa3'; heartPath(g, 26, 6, 3); g.fill();
  });
}
function dice(v) {
  return art(`c3dice:${v}`, 40, 40, (g) => {
    g.fillStyle = '#f4eef6'; g.beginPath(); g.moveTo(6, 14); g.lineTo(20, 6); g.lineTo(34, 14); g.lineTo(34, 30); g.lineTo(20, 38); g.lineTo(6, 30); g.closePath(); g.fill();
    g.fillStyle = '#d8ccdc'; g.beginPath(); g.moveTo(20, 22); g.lineTo(34, 14); g.lineTo(34, 30); g.lineTo(20, 38); g.closePath(); g.fill();
    g.strokeStyle = '#b8a8bc'; g.beginPath(); g.moveTo(6, 14); g.lineTo(20, 22); g.lineTo(34, 14); g.moveTo(20, 22); g.lineTo(20, 38); g.stroke();
    g.fillStyle = '#ff3f86'; heartPath(g, 20, 13, 2.6); g.fill();
    g.fillStyle = '#2a1a2a'; for (const [x, y] of [[12, 24], [14, 28], [26, 24], [29, 30]]) { g.beginPath(); g.arc(x, y, 1.4, 0, Math.PI * 2); g.fill(); }
  });
}
function slot(v) {
  return art(`c3slot:${v}`, 36, 58, (g) => {
    g.fillStyle = '#7a1a3a'; g.fillRect(4, 10, 28, 46);
    g.fillStyle = '#ffd36b'; g.fillRect(4, 10, 28, 3); g.fillRect(4, 30, 28, 2);
    g.fillStyle = '#f4eef6'; g.fillRect(8, 16, 20, 12);
    g.fillStyle = '#ff3f86'; for (let k = 0; k < 3; k++) { heartPath(g, 11.5 + k * 6.5, 22, 2.4); g.fill(); }
    g.fillStyle = '#ff9ad0'; g.beginPath(); g.ellipse(18, 6, 12, 5, 0, Math.PI, 0); g.fill();
    g.strokeStyle = '#c8c0cc'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(32, 28); g.lineTo(35, 18); g.stroke();
    g.fillStyle = '#ff4fa3'; g.beginPath(); g.arc(35, 17, 2, 0, Math.PI * 2); g.fill();
  });
}
function billboard(v) {
  return art(`c3bill:${v}`, 64, 60, (g) => {
    g.fillStyle = '#2a2434'; g.fillRect(14, 40, 4, 20); g.fillRect(46, 40, 4, 20);
    g.fillStyle = '#120c1a'; g.fillRect(2, 4, 60, 38);
    g.strokeStyle = v % 2 ? '#b46bff' : '#ff4fa3'; g.lineWidth = 2; g.strokeRect(4, 6, 56, 34);
    g.fillStyle = '#ff4fa3'; heartPath(g, 20, 22, 8); g.fill();
    g.fillStyle = '#ffd6ec'; for (let k = 0; k < 3; k++) g.fillRect(34, 14 + k * 8, 20 - k * 4, 3);
  });
}
function parasol(v) {
  return art(`c3para:${v}`, 48, 50, (g) => {
    g.fillStyle = '#e8dce8'; g.fillRect(23, 14, 2, 34);
    g.fillStyle = v % 2 ? '#ff8cc8' : '#c89bff';
    g.beginPath(); g.moveTo(2, 18); g.quadraticCurveTo(24, -2, 46, 18); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.4)'; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(24, 6); g.lineTo(6 + k * 12, 18); g.lineTo(12 + k * 12, 18); g.closePath(); g.fill(); }
    g.fillStyle = '#f4eef6'; g.beginPath(); g.ellipse(24, 40, 12, 4, 0, 0, Math.PI * 2); g.fill(); g.fillRect(22, 40, 4, 8);
  });
}
function pottedTree(v) {
  return art(`c3tree:${v}`, 32, 60, (g) => {
    g.fillStyle = '#7a4a3a'; g.fillRect(8, 46, 16, 12);
    g.fillStyle = '#5a3a22'; g.fillRect(15, 28, 2, 18);
    g.fillStyle = '#2f6a2c'; g.beginPath(); g.arc(16, 22, 13, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#4f9a43'; g.beginPath(); g.arc(12, 18, 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ff8cc8'; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(8 + k * 6, 16 + (k % 2) * 8, 1.8, 0, Math.PI * 2); g.fill(); }
  });
}
function umbrella(v) {
  return art(`c3umb:${v}`, 40, 40, (g) => {
    g.fillStyle = ['#ff6fb5', '#7f9cff', '#2a2434'][v % 3];
    g.beginPath(); g.moveTo(2, 24); g.quadraticCurveTo(20, 2, 38, 24); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(8, 14, 6, 1.5);
    g.strokeStyle = '#2a2430'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(20, 24); g.lineTo(20, 36); g.quadraticCurveTo(20, 39, 23, 38); g.stroke();
  });
}
function waterTank(v) {
  return art(`c3tank:${v}`, 44, 66, (g) => {
    g.strokeStyle = '#3a3040'; g.lineWidth = 2;
    for (const x of [8, 36]) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x + (x < 20 ? 4 : -4), 34); g.stroke(); }
    g.beginPath(); g.moveTo(10, 50); g.lineTo(34, 50); g.stroke();
    const gr = g.createLinearGradient(6, 0, 38, 0);
    gr.addColorStop(0, '#3a2818'); gr.addColorStop(0.5, '#7a5a3a'); gr.addColorStop(1, '#3a2818');
    g.fillStyle = gr; g.fillRect(6, 10, 32, 26);
    g.strokeStyle = '#2a2a2e'; for (const y of [16, 26]) { g.beginPath(); g.moveTo(6, y); g.lineTo(38, y); g.stroke(); }
    g.fillStyle = '#2a1a10'; g.beginPath(); g.moveTo(4, 10); g.lineTo(22, 0); g.lineTo(40, 10); g.closePath(); g.fill();
  });
}
function openSign(v) {
  return art(`c3open:${v}`, 50, 30, (g) => {
    g.fillStyle = '#120c1a'; g.fillRect(2, 2, 46, 22); g.fillStyle = '#2a2434'; g.fillRect(23, 24, 4, 6);
    g.strokeStyle = '#7f9cff'; g.lineWidth = 1.6; g.strokeRect(4, 4, 42, 18);
    g.fillStyle = '#ff5fd2'; heartPath(g, 25, 13, 6); g.fill();
  });
}
function laundry(v) {
  return art(`c3wash:${v}`, 66, 44, (g) => {
    g.fillStyle = '#4a4058'; g.fillRect(2, 8, 3, 36); g.fillRect(61, 8, 3, 36);
    g.strokeStyle = '#c8c0cc'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(4, 10); g.quadraticCurveTo(33, 18, 62, 10); g.stroke();
    const cols = ['#ff8cc8', '#ffffff', '#c89bff', '#ffd6ec', '#7f9cff'];
    for (let k = 0; k < 5; k++) {
      const x = 9 + k * 11, y = 12 + Math.sin((k / 4) * Math.PI) * 4;
      g.fillStyle = cols[(k + v) % cols.length];
      if (k % 2) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8, y); g.lineTo(x + 7, y + 14); g.lineTo(x + 1, y + 14); g.closePath(); g.fill(); }
      else { g.fillRect(x, y, 8, 10); g.fillRect(x - 2, y, 2, 5); g.fillRect(x + 8, y, 2, 5); }
    }
  });
}
function dish(v) {
  return art(`c3dish:${v}`, 36, 36, (g) => {
    g.fillStyle = '#5a5468'; g.fillRect(16, 20, 4, 14);
    g.fillStyle = '#c8c0cc'; g.beginPath(); g.ellipse(18, 16, 14, 10, -0.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#9a90a4'; g.beginPath(); g.ellipse(19, 17, 9, 6, -0.5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#4a4458'; g.beginPath(); g.moveTo(18, 16); g.lineTo(26, 8); g.stroke();
  });
}
function chimney(v) {
  return art(`c3chim:${v}`, 22, 46, (g) => {
    g.fillStyle = '#6a6070'; g.fillRect(6, 10, 10, 36);
    g.fillStyle = '#8a8090'; g.fillRect(6, 10, 2, 36);
    g.fillStyle = '#3a3040'; g.fillRect(4, 6, 14, 5);
  });
}

/** 室外機（2026-12-31）：正面に羽根の格子、上に板。2 台ならぶ物も */
function acUnit(v) {
  return art(`c3ac:${v}`, 56, 40, (g) => {
    const one = (x, y, s) => {
      g.fillStyle = '#2e2838'; g.fillRect(x + 2, y + s * 0.82, 4, 5); g.fillRect(x + s - 6, y + s * 0.82, 4, 5);
      g.fillStyle = '#c9c6d4'; g.fillRect(x, y, s, 4); g.fillStyle = '#9c98ac'; g.fillRect(x, y + 4, s, s * 0.8);
      g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(x, y + 4, s, 1); g.fillStyle = '#4a4658'; g.beginPath(); g.arc(x + s * 0.42, y + 4 + s * 0.4, s * 0.32, 0, 7); g.fill();
      g.strokeStyle = '#7d788e'; g.lineWidth = 1; for (let k = 0; k < 6; k++) { const a = k * 1.05; g.beginPath(); g.moveTo(x + s * 0.42, y + 4 + s * 0.4); g.lineTo(x + s * 0.42 + Math.cos(a) * s * 0.3, y + 4 + s * 0.4 + Math.sin(a) * s * 0.3); g.stroke(); }
      g.fillStyle = '#6a6578'; for (let k = 0; k < 4; k++) g.fillRect(x + s * 0.8, y + 8 + k * 4, s * 0.13, 1.6);
    };
    if (v % 2) one(14, 4, 30); else { one(1, 8, 26); one(29, 8, 26); }
  });
}

// ---------------- 上面の絵 ----------------
const neonRow = (y) => tileHash(0, y, 9411) < 0.25;
function capClub(x, y, T) {
  const v = Math.floor(tileHash(x, y, 9401) * N);
  const nr = neonRow(y);
  return voidArt(`c_club:${v}:${nr ? 1 : 0}:${T}`, T, T, (g) => {
    g.fillStyle = '#100a16'; g.fillRect(0, 0, T, T);
    g.strokeStyle = '#2a2234'; g.lineWidth = 3;   // 鉄骨
    g.beginPath(); g.moveTo(0, T / 2); g.lineTo(T, T / 2); g.moveTo(T / 2, 0); g.lineTo(T / 2, T); g.stroke();
    g.lineWidth = 1; g.strokeStyle = '#1e1828';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(T / 2, T / 2); g.lineTo(T, 0); g.moveTo(0, T); g.lineTo(T / 2, T / 2); g.lineTo(T, T); g.stroke();
    if (v % 4 === 0) { g.fillStyle = '#0a080e'; g.fillRect(10, 10, 20, 20); g.strokeStyle = '#3a3048'; for (let k = 12; k < 30; k += 3) { g.beginPath(); g.moveTo(10, k); g.lineTo(30, k); g.stroke(); } }
    if (nr) {
      const cols = ['#ff4fa3', '#b46bff'];
      const c = cols[v % 2];
      g.fillStyle = c; g.fillRect(0, T * 0.28, T, 3);
      g.fillStyle = 'rgba(255,214,236,0.85)'; g.fillRect(0, T * 0.28 + 1, T, 1);
      g.fillStyle = v % 2 ? 'rgba(180,107,255,0.18)' : 'rgba(255,79,163,0.18)'; g.fillRect(0, T * 0.28 - 5, T, 13);
    }
  }, 1);
}
const beamRow = (y) => tileHash(0, y, 9421) < 0.3;
function capTavern(x, y, T) {
  const v = Math.floor(tileHash(x, y, 9422) * N);
  const br = beamRow(y);
  return voidArt(`c_tavern:${v}:${br ? 1 : 0}:${T}`, T, T, (g) => {
    for (let k = 0; k < 4; k++) {
      g.fillStyle = (k + v) % 2 ? '#4a301e' : '#54381f'; g.fillRect(k * (T / 4), 0, T / 4, T);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(k * (T / 4), 0, 1, T);
      g.fillStyle = 'rgba(255,220,180,0.05)'; g.fillRect(k * (T / 4) + 2, 0, 1, T);
    }
    g.fillStyle = '#2a1a10'; for (let k = 0; k < 4; k++) { g.fillRect(k * (T / 4) + 4, 6, 2, 2); g.fillRect(k * (T / 4) + 4, T - 8, 2, 2); }
    if (v % 5 === 0) { g.fillStyle = 'rgba(200,180,150,0.12)'; g.beginPath(); g.ellipse(T / 2, T / 2, 18, 10, 0, 0, Math.PI * 2); g.fill(); }   // 埃
    if (br) {
      const gr = g.createLinearGradient(0, T / 2 - 8, 0, T / 2 + 8);
      gr.addColorStop(0, '#3a2414'); gr.addColorStop(0.5, '#6a4a2e'); gr.addColorStop(1, '#2a180c');
      g.fillStyle = gr; g.fillRect(0, T / 2 - 8, T, 16);
    }
  }, 1);
}
function capCasino(x, y, T) {
  const v = Math.floor(tileHash(x, y, 9431) * N);
  return voidArt(`c_casino:${v}:${T}`, T, T, (g) => {
    const gr = g.createLinearGradient(0, 0, T, T);
    gr.addColorStop(0, '#5a0e26'); gr.addColorStop(1, '#3a0618');
    g.fillStyle = gr; g.fillRect(0, 0, T, T);
    g.strokeStyle = '#d8b060'; g.lineWidth = 2; g.strokeRect(3, 3, T - 6, T - 6);
    g.strokeStyle = 'rgba(216,176,96,0.4)'; g.lineWidth = 1; g.strokeRect(7, 7, T - 14, T - 14);
    const m = v % 4;
    g.fillStyle = 'rgba(216,176,96,0.65)';
    if (m === 0) { heartPath(g, T / 2, T / 2, 8); g.fill(); }
    else if (m === 1) { g.beginPath(); g.moveTo(T / 2, T / 2 - 10); g.lineTo(T / 2 + 7, T / 2); g.lineTo(T / 2, T / 2 + 10); g.lineTo(T / 2 - 7, T / 2); g.closePath(); g.fill(); }
    else if (m === 2) { g.beginPath(); g.moveTo(T / 2, T / 2 - 9); g.bezierCurveTo(T / 2 + 12, T / 2, T / 2 + 5, T / 2 + 8, T / 2, T / 2 + 3); g.bezierCurveTo(T / 2 - 5, T / 2 + 8, T / 2 - 12, T / 2, T / 2, T / 2 - 9); g.fill(); g.fillRect(T / 2 - 1, T / 2 + 2, 2, 7); }
    else { g.beginPath(); g.arc(T / 2, T / 2, 6, 0, Math.PI * 2); g.fill(); }
  }, 1);
}

// ---------------- 登録 ----------------
registerVoidTheme('c_club', {
  R: 4, skipExplored: true, cap: capClub,
  props: [
    { salt: 9501, rate: 0.06, sprite: speakerStack, variants: 2, w: 40, h: 62 },
    { salt: 9502, rate: 0.04, sprite: lightRig, variants: 4, w: 40, h: 84, light: { col: '255,80,170', i: 0.5, r: 1.4, h: 78 }, anim: pulse(20, 8, 26, '255,79,163') },
    { salt: 9503, rate: 0.04, sprite: neonHeart, variants: 2, w: 60, h: 54, light: { col: '255,90,200', i: 0.6, r: 1.5, h: 30 }, anim: pulse(30, 25, 34, '255,95,210', 0.5) }
  ]
});
registerVoidTheme('c_tavern', {
  R: 4, skipExplored: true, cap: capTavern,
  props: [
    { salt: 9511, rate: 0.07, sprite: barrels, variants: 1, w: 54, h: 52 },
    { salt: 9512, rate: 0.06, sprite: crates, variants: 1, w: 44, h: 40 },
    { salt: 9513, rate: 0.04, sprite: hangLamp, variants: 1, w: 26, h: 64, light: { col: '255,190,130', i: 0.6, r: 1.3, h: 40, flick: true }, anim: pulse(20, 25, 20, '255,190,130', 0.55) }
  ]
});
registerVoidTheme('c_casino', {
  R: 4, skipExplored: true, cap: capCasino,
  props: [
    { salt: 9521, rate: 0.06, sprite: coinStack, variants: 1, w: 44, h: 46, anim: pulse(26, 30, 22, '255,211,107', 0.3) },
    { salt: 9522, rate: 0.05, sprite: dice, variants: 1, w: 40, h: 40 },
    { salt: 9523, rate: 0.05, sprite: slot, variants: 1, w: 36, h: 58, light: { col: '255,140,200', i: 0.5, r: 1.2, h: 40 }, anim: pulse(18, 22, 20, '255,150,210', 0.45) }
  ]
});
// 屋上の飾り：建物のマス（見たことのある所の近く）
const roofCell = (terrain) => (map, x, y) => buildingAt(map, x, y, terrain) && !(x >= 0 && y >= 0 && x < map.w && y < map.h && map.deco[y * map.w + x] === DECO.HEDGE);
registerVoidTheme('c_roof_plaza', {
  propsOnly: true, cellOk: roofCell('plaza'),
  props: [
    { salt: 9531, rate: 0.05, sprite: billboard, variants: 2, w: 64, h: 60, anim: pulse(20, 22, 30, '255,79,163', 0.5) },
    { salt: 9532, rate: 0.05, sprite: parasol, variants: 2, w: 48, h: 50 },
    { salt: 9533, rate: 0.05, sprite: pottedTree, variants: 1, w: 32, h: 60 }
  ]
});
registerVoidTheme('c_roof_rain', {
  propsOnly: true, cellOk: roofCell('rain'),
  props: [
    { salt: 9541, rate: 0.05, sprite: umbrella, variants: 3, w: 40, h: 40 },
    { salt: 9542, rate: 0.045, sprite: waterTank, variants: 1, w: 44, h: 66 },
    { salt: 9543, rate: 0.045, sprite: openSign, variants: 1, w: 50, h: 30, anim: pulse(25, 13, 22, '255,95,210', 0.5) }
  ]
});
registerVoidTheme('c_roof_slum', {
  propsOnly: true, cellOk: roofCell('slum'),
  props: [
    { salt: 9551, rate: 0.06, sprite: laundry, variants: 3, w: 66, h: 44 },
    { salt: 9552, rate: 0.04, sprite: dish, variants: 1, w: 36, h: 36 },
    { salt: 9553, rate: 0.05, sprite: chimney, variants: 1, w: 22, h: 46, anim: smoke(11, 6) },
    { salt: 9554, rate: 0.04, sprite: crates, variants: 1, w: 44, h: 40 }
  ]
});
registerVoidTheme('c_roof_arcade', {   // アーケード通り（2026-12-31）
  propsOnly: true, cellOk: roofCell('arcade'),
  props: [
    { salt: 9561, rate: 0.07, sprite: acUnit, variants: 2, w: 56, h: 40 },
    { salt: 9562, rate: 0.03, sprite: waterTank, variants: 1, w: 44, h: 66 },
    { salt: 9563, rate: 0.03, sprite: billboard, variants: 2, w: 64, h: 60, anim: pulse(20, 22, 30, '255,79,163', 0.4) },
    { salt: 9564, rate: 0.03, sprite: pottedTree, variants: 1, w: 32, h: 60 }
  ]
});
registerVoidPicker('district', (map) => {
  const t = map.terrain;
  if (t === 'club' || t === 'tavern' || t === 'casino') return `c_${t}`;
  return null;
});
// 東洋の町の宿・サキュバス学園の中の区画（2026-12-28）：部屋のあいだにも、同じ天井をつづける（前は無くて、壁が真っ黒な中に立っていた）
const indoorCap = (t) => (x, y, T) => {
  const u = ((x % 12) + 12) % 12, v = ((y % 12) + 12) % 12;
  return voidArt(`c_in:${t}:${u},${v}:${T}`, T, T, (g) => { g.translate(-u * T, -v * T); drawDistrictCeiling(g, T, u, v, t, false); }, 1);
};
for (const [stage, list] of [['east', ['inn']], ['academy', [...ACADEMY_INDOOR]]]) {
  for (const t of list) registerVoidTheme(`c_${t}`, { R: 4, skipExplored: true, cap: indoorCap(t) });
  registerVoidPicker(stage, (map) => (list.includes(map.terrain) ? `c_${map.terrain}` : null));
}
/** 外の街区の屋上の飾りのテーマ（null：無い） */
export function roofThemeOf(map) {
  const t = map?.terrain;
  return t === 'plaza' || t === 'rain' || t === 'slum' || t === 'arcade' ? `c_roof_${t}` : null;
}

// ---------------- 金網のフェンス ----------------
const FH = 84;   // 塀の上の、金網の高さ
function fenceImg(T, v, terrain) {
  return voidArt(`c3fence:${terrain}:${v}:${T}`, T, FH, (g) => {
    const plaza = terrain === 'plaza';
    const post = plaza ? '#2a2430' : '#5a5468';
    g.fillStyle = post; g.fillRect(0, 4, 4, FH - 4); g.fillRect(T - 4, 4, 4, FH - 4);
    g.fillRect(0, 4, T, 3); g.fillRect(0, FH - 8, T, 3);
    if (plaza) {   // 鉄の飾り柵：縦の棒とハート
      for (let x = 8; x < T - 4; x += 7) { g.fillStyle = '#2a2430'; g.fillRect(x, 7, 2, FH - 15); g.beginPath(); g.moveTo(x - 2, 9); g.lineTo(x + 1, 3); g.lineTo(x + 4, 9); g.fill(); }
      g.strokeStyle = '#ff4fa3'; g.lineWidth = 1.6; heartPath(g, T / 2, FH * 0.45, 9); g.stroke();
      return;
    }
    // 金網（ななめの目）
    g.strokeStyle = terrain === 'rain' ? 'rgba(190,200,230,0.75)' : 'rgba(150,140,160,0.8)';
    g.lineWidth = 0.7;
    for (let d = -FH; d < T + FH; d += 6) {
      g.beginPath(); g.moveTo(d, 7); g.lineTo(d + FH, FH + 7); g.stroke();
      g.beginPath(); g.moveTo(d + FH, 7); g.lineTo(d, FH + 7); g.stroke();
    }
    let n = 0;
    const r = () => tileHash(v, n++, 9601);
    if (terrain === 'slum') {   // 錆・はりついた蔦・破れ目
      for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(140,80,40,0.35)'; g.fillRect(r() * T, r() * FH, 4, 3); }
      g.strokeStyle = '#2f6a34'; g.lineWidth = 1.4;
      g.beginPath(); let x = r() * T; g.moveTo(x, FH - 6); for (let y = FH - 6; y > 20; y -= 6) { x += (r() - 0.5) * 6; g.lineTo(x, y); } g.stroke();
      for (let k = 0; k < 10; k++) { g.fillStyle = '#3f7a4a'; g.beginPath(); g.ellipse(x + (r() - 0.5) * 10, 24 + r() * (FH - 30), 3, 2, r() * 3, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(T * 0.55, FH * 0.55, 10, 14);
    } else {   // 雨：しずくのきらめき・桃色の注意のテープ
      for (let k = 0; k < 10; k++) { g.fillStyle = 'rgba(220,230,255,0.7)'; g.fillRect(r() * T, 10 + r() * (FH - 20), 1, 2); }
      g.save(); g.translate(T / 2, FH * 0.4); g.rotate(-0.12);
      g.fillStyle = '#ff6fb5'; g.fillRect(-T / 2 - 4, -3, T + 8, 6);
      g.fillStyle = '#2a2430'; for (let k = -T / 2; k < T / 2; k += 8) g.fillRect(k, -3, 3, 6);
      g.restore();
    }
  });
}

/** 低い塀の上の、金網のフェンス 1 マス（建物の行で）。2026-12-29：前は、道の上に金網だけが立っていて、奥へ続く路地に見えた */
export function drawFencePersp(g, map, x, y, T, P, cam, { alpha = 1, screenAlpha = alpha, dim = false, terrain = 'slum' } = {}) {
  if (!canMake()) return;
  const v = Math.floor(tileHash(x, y, 9602) * 4);
  const open = (dx, dy) => map.tileAt(x + dx, y + dy) !== TILE.WALL;
  const ew = open(0, -1) || open(0, 1);
  const x0 = x * T - cam.x, y0 = y * T - cam.y, k = dim ? 0.55 : 1, base = GAP_BASE_H[terrain];
  drawGapBase(g, P, terrain, { x0, y0, T, x, y, ew, low: { w: open(-1, 0), e: open(1, 0), s: map.decoAt?.(x, y + 1) !== DECO.HEDGE }, alpha, k });
  drawGapScreen(g, P, fenceImg(T, v, terrain), { x0, y0, T, H: base + FH, base, ew, alpha: screenAlpha, k });
}
