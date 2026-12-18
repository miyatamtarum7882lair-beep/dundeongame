// File: src/ui/voidStage2.js
// ステージ 2（草原）のマップの外・森の奥の景色（2026-12-10）。前は、どこも同じ木だった所の一部を、マップごとの景色に。
//   meadow     草原：苔と桃色の花の岩・崩れた大理石の柱（ハートの彫り）・木の柵・野ばらの茂み
//   forest     森：桃色に光る大きなきのこ・倒れた丸太・小さな灯りの切り株・野ばらの茂み
//   riverside  川辺：葦の群れ・水ぎわの丸石・倒れた丸太・苔の岩
//   flowerField お花畑：薔薇のアーチ（すき間から奥が見える）・野ばらの茂み・木の柵・ハートの花の鉢
//   boss       姫の庭園：ハートの形の植え込み・大理石の壺の台・庭の灯（街灯）・薔薇のアーチ
//   もう 1 つ：森の「蔦の帳」（DECO.HEDGE。木と木のあいだに垂れる蔦。すき間から奥が見える）
import { TILE } from '../dungeon/generate.js';
import { tileHash } from './mapRealism.js';
import { glQuad, glSceneActive, glSceneFlush } from './glScene.js';
import { gpuCache } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる

const SC = 2;
const canMake = () => typeof document !== 'undefined';
const cache = gpuCache(new Map());
function art(key, w, h, paint) {
  let c = cache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = Math.round(w * SC);
    c.height = Math.round(h * SC);
    const g = c.getContext('2d');
    g.scale(SC, SC);
    paint(g);
    cache.set(key, c);
  }
  return c;
}
function heartPath(g, cx, cy, s) {
  g.beginPath();
  g.moveTo(cx, cy + s * 0.9);
  g.bezierCurveTo(cx - s * 1.3, cy - s * 0.1, cx - s * 0.6, cy - s * 1.1, cx, cy - s * 0.35);
  g.bezierCurveTo(cx + s * 0.6, cy - s * 1.1, cx + s * 1.3, cy - s * 0.1, cx, cy + s * 0.9);
  g.closePath();
}
function flower(g, x, y, r, c1, c2) {
  for (let p = 0; p < 5; p++) { const a = (p / 5) * Math.PI * 2; g.fillStyle = p % 2 ? c1 : c2; g.beginPath(); g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.8, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#ffe36b'; g.fillRect(x - r * 0.35, y - r * 0.35, r * 0.7, r * 0.7);
}

// ---------------- 絵 ----------------
function boulder(v) {
  return art(`m2boulder:${v}`, 70, 50, (g) => {
    const gr = g.createLinearGradient(0, 10, 0, 50);
    gr.addColorStop(0, '#8a8498'); gr.addColorStop(1, '#4a4658');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(6, 48); g.quadraticCurveTo(2, 22, 24, 12); g.quadraticCurveTo(42, 4, 58, 18); g.quadraticCurveTo(70, 34, 64, 48); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.15)'; g.beginPath(); g.ellipse(28, 20, 12, 5, -0.3, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3f7a3a'; for (let k = 0; k < 8; k++) { g.beginPath(); g.ellipse(14 + k * 6, 14 + (k % 3) * 3, 5, 3, 0, 0, Math.PI * 2); g.fill(); }
    if (v % 2 === 0) { flower(g, 20, 12, 2.2, '#ffb0d6', '#ff6fb0'); flower(g, 48, 14, 2, '#ffd6ec', '#ff8cc8'); }
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(35, 48, 30, 3, 0, 0, Math.PI * 2); g.fill();
  });
}
function ruinPillar(v) {
  return art(`m2pillar:${v}`, 40, 116, (g) => {
    const h = v % 2 ? 80 : 104;
    const top = 112 - h;
    g.fillStyle = '#d8d0dc'; g.fillRect(4, 104, 32, 10);
    const gr = g.createLinearGradient(8, 0, 32, 0);
    gr.addColorStop(0, '#9a90a4'); gr.addColorStop(0.4, '#f0e8f2'); gr.addColorStop(1, '#a89eb2');
    g.fillStyle = gr; g.fillRect(8, top, 24, h - 8);
    g.strokeStyle = 'rgba(0,0,0,0.15)'; for (let k = 12; k < 32; k += 5) { g.beginPath(); g.moveTo(k, top); g.lineTo(k, 104); g.stroke(); }
    // 折れた上
    g.fillStyle = '#c8c0cc'; g.beginPath(); g.moveTo(8, top); g.lineTo(14, top - 6); g.lineTo(20, top - 1); g.lineTo(27, top - 8); g.lineTo(32, top); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,120,180,0.7)'; heartPath(g, 20, top + h * 0.4, 4); g.fill();   // ハートの彫り
    g.strokeStyle = '#2f6a34'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(10, 104); for (let y = 100; y > top + 10; y -= 6) g.lineTo(10 + Math.sin(y * 0.3) * 6 + 6, y); g.stroke();
    for (let y = 98; y > top + 14; y -= 9) { g.fillStyle = '#3f7a4a'; g.beginPath(); g.ellipse(16 + Math.sin(y * 0.3) * 6, y, 3.4, 2, 0.5, 0, Math.PI * 2); g.fill(); }
    flower(g, 18, top + h * 0.7, 2, '#ffb0d6', '#ff6fb0');
  });
}
function fence(v) {
  return art(`m2fence:${v}`, 64, 36, (g) => {
    g.fillStyle = '#7a5434';
    for (const x of [4, 30, 56]) { g.fillRect(x, 6, 5, 30); g.fillStyle = '#9a7048'; g.fillRect(x, 6, 1.5, 30); g.fillStyle = '#7a5434'; }
    g.fillRect(0, 12, 64, 4); g.fillRect(0, 24, 64, 4);
    g.fillStyle = 'rgba(255,230,190,0.25)'; g.fillRect(0, 12, 64, 1); g.fillRect(0, 24, 64, 1);
    if (v % 2) { g.strokeStyle = '#2f6a34'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 30); g.quadraticCurveTo(20, 8, 40, 26); g.stroke(); flower(g, 22, 15, 2, '#ffb0d6', '#ff5f9e'); }
  });
}
function roseBush(v) {
  return art(`m2rosebush:${v}`, 70, 56, (g) => {
    let n = 0;
    const r = () => tileHash(v, n++, 9101);
    for (let k = 0; k < 26; k++) { g.fillStyle = ['#245624', '#2f6a2c', '#3f8536', '#4f9a43'][k % 4]; g.beginPath(); g.arc(8 + r() * 54, 14 + r() * 36, 6 + r() * 5, 0, Math.PI * 2); g.fill(); }
    for (let k = 0; k < 9; k++) flower(g, 10 + r() * 50, 12 + r() * 32, 2.2 + r(), k % 3 ? '#ff5f9e' : '#ffd6ec', k % 2 ? '#ff8cc8' : '#ff3f86');
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(35, 52, 30, 3, 0, 0, Math.PI * 2); g.fill();
  });
}
function bigMushroom(v) {
  return art(`m2mush:${v}`, 64, 104, (g) => {
    const h = v % 2 ? 70 : 92;
    g.fillStyle = '#e8dcea'; g.fillRect(28, 104 - h + 18, 9, h - 18);
    g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(28, 104 - h + 18, 2, h - 18);
    const cy = 104 - h + 18;
    const gr = g.createRadialGradient(32, cy - 6, 2, 32, cy, 30);
    gr.addColorStop(0, '#ffd6ec'); gr.addColorStop(0.5, '#ff6fb8'); gr.addColorStop(1, '#8a2a6a');
    g.fillStyle = gr; g.beginPath(); g.ellipse(32, cy, 30, 18, 0, Math.PI, 0); g.closePath(); g.fill();
    g.fillStyle = '#5a1a44'; g.fillRect(4, cy - 1, 56, 3);
    g.fillStyle = 'rgba(255,255,255,0.85)'; for (const [x, y] of [[20, cy - 10], [36, cy - 14], [46, cy - 6], [28, cy - 5]]) { g.beginPath(); g.arc(x, y, 2.4, 0, Math.PI * 2); g.fill(); }
    // 光の粒
    g.fillStyle = 'rgba(255,180,230,0.35)'; g.beginPath(); g.ellipse(32, cy + 6, 26, 8, 0, 0, Math.PI * 2); g.fill();
  });
}
function log(v) {
  return art(`m2log:${v}`, 84, 36, (g) => {
    const gr = g.createLinearGradient(0, 10, 0, 32);
    gr.addColorStop(0, '#8a6040'); gr.addColorStop(1, '#4a2e1a');
    g.fillStyle = gr; g.fillRect(8, 12, 68, 20);
    g.fillStyle = '#c8a070'; g.beginPath(); g.ellipse(76, 22, 6, 10, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#8a6040'; g.beginPath(); g.ellipse(76, 22, 3, 6, 0, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(30,16,8,0.5)'; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(10, 16 + k * 4); g.lineTo(72, 15 + k * 4); g.stroke(); }
    g.fillStyle = '#3f7a3a'; for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(14 + k * 10, 12, 5, 2.5, 0, 0, Math.PI * 2); g.fill(); }
    if (v % 2) { g.fillStyle = '#ff8cc8'; for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(24 + k * 14, 32, 3, 2, 0, Math.PI, 0); g.fill(); } }
  });
}
function stumpLights(v) {
  return art(`m2stump:${v}`, 44, 44, (g) => {
    g.fillStyle = '#5a3a22'; g.fillRect(10, 20, 24, 22);
    g.fillStyle = '#b8885a'; g.beginPath(); g.ellipse(22, 20, 12, 5, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#8a6040'; g.beginPath(); g.ellipse(22, 20, 6, 2.5, 0, 0, Math.PI * 2); g.stroke();
    for (let k = 0; k < 7; k++) { g.fillStyle = k % 2 ? '#ffd6ec' : '#ff9ad0'; g.beginPath(); g.arc(8 + k * 5, 8 + Math.sin(k) * 5, 1.6, 0, Math.PI * 2); g.fill(); }
  });
}
function reeds(v) {
  return art(`m2reeds:${v}`, 52, 64, (g) => {
    let n = 0;
    const r = () => tileHash(v, n++, 9111);
    for (let k = 0; k < 14; k++) {
      const x = 4 + r() * 44, h = 30 + r() * 30, lean = (r() - 0.5) * 10;
      g.strokeStyle = k % 2 ? '#4a7a3a' : '#5f9046'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(x, 62); g.quadraticCurveTo(x + lean * 0.4, 62 - h / 2, x + lean, 62 - h); g.stroke();
      if (k % 3 === 0) { g.fillStyle = '#7a4a2a'; g.fillRect(x + lean - 1.5, 62 - h - 6, 3, 8); }
    }
  });
}
function rock(v) {
  return art(`m2rock:${v}`, 40, 24, (g) => {
    g.fillStyle = '#6a6478'; g.beginPath(); g.ellipse(20, 16, 17, 8, 0, Math.PI, 0); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.ellipse(15, 11, 7, 2.5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(80,140,190,0.35)'; g.fillRect(2, 16, 36, 3);
  });
}
function roseArch(v) {
  return art(`m2arch:${v}`, 72, 116, (g) => {
    // 白い格子のアーチ（すき間は透ける）
    g.strokeStyle = '#f2e6f0'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(8, 114); g.lineTo(8, 44); g.arc(36, 44, 28, Math.PI, 0); g.lineTo(64, 114); g.stroke();
    g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(14, 114); g.lineTo(14, 44); g.arc(36, 44, 22, Math.PI, 0); g.lineTo(58, 114); g.stroke();
    for (let y = 54; y < 112; y += 10) { g.beginPath(); g.moveTo(8, y); g.lineTo(14, y); g.moveTo(58, y); g.lineTo(64, y); g.stroke(); }
    let n = 0;
    const r = () => tileHash(v, n++, 9121);
    // 蔓と薔薇（上ほど多い）
    for (let k = 0; k < 30; k++) {
      const a = Math.PI + r() * Math.PI;
      const rad = 22 + r() * 8;
      const x = 36 + Math.cos(a) * rad, y = 44 + Math.sin(a) * rad;
      g.fillStyle = k % 2 ? '#2f6a2c' : '#3f8536'; g.beginPath(); g.ellipse(x, y, 4, 2.4, a, 0, Math.PI * 2); g.fill();
    }
    for (let k = 0; k < 14; k++) { const side = k % 2 ? 11 : 61; const y = 50 + r() * 60; g.fillStyle = '#2f6a2c'; g.beginPath(); g.ellipse(side + (r() - 0.5) * 6, y, 3.5, 2.2, r() * 3, 0, Math.PI * 2); g.fill(); }
    for (let k = 0; k < 11; k++) {
      const a = Math.PI + r() * Math.PI;
      const x = 36 + Math.cos(a) * 25, y = 44 + Math.sin(a) * 25;
      flower(g, x, y, 2.4, k % 3 ? '#ff5f9e' : '#ffd6ec', '#ff3f86');
    }
    for (let k = 0; k < 6; k++) flower(g, k % 2 ? 11 : 61, 60 + r() * 50, 2, '#ff8cc8', '#ff5f9e');
  });
}
function topiaryHeart(v) {
  return art(`m2topi:${v}`, 64, 96, (g) => {
    g.fillStyle = '#c8a070'; g.fillRect(22, 80, 20, 14);
    g.fillStyle = '#e8c890'; g.fillRect(20, 78, 24, 4);
    g.fillStyle = '#5a3a22'; g.fillRect(30, 56, 4, 24);
    const gr = g.createRadialGradient(28, 24, 4, 32, 34, 30);
    gr.addColorStop(0, '#5fae4e'); gr.addColorStop(1, '#1f4a20');
    g.fillStyle = gr; heartPath(g, 32, 34, 26); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.1)'; for (let k = 0; k < 20; k++) g.fillRect(14 + tileHash(v, k, 9131) * 36, 14 + tileHash(k, v, 9132) * 36, 2, 2);
    for (let k = 0; k < 5; k++) flower(g, 18 + tileHash(v, k, 9133) * 28, 20 + tileHash(k, v, 9134) * 26, 2, '#ffd6ec', '#ff5f9e');
  });
}
function urnStand(v) {
  return art(`m2urn:${v}`, 40, 100, (g) => {
    const gr = g.createLinearGradient(10, 0, 30, 0);
    gr.addColorStop(0, '#a89eb2'); gr.addColorStop(0.45, '#f4ecf6'); gr.addColorStop(1, '#a89eb2');
    g.fillStyle = gr; g.fillRect(12, 50, 16, 46);
    g.fillStyle = '#e0d6e4'; g.fillRect(8, 92, 24, 6); g.fillRect(9, 46, 22, 5);
    g.fillStyle = gr; g.beginPath(); g.moveTo(10, 46); g.quadraticCurveTo(4, 28, 14, 20); g.lineTo(26, 20); g.quadraticCurveTo(36, 28, 30, 46); g.closePath(); g.fill();
    g.fillStyle = '#d8b060'; g.fillRect(12, 20, 16, 2);
    for (let k = 0; k < 7; k++) flower(g, 10 + tileHash(v, k, 9141) * 20, 8 + tileHash(k, v, 9142) * 12, 2.2, '#ff5f9e', '#ffd6ec');
    g.strokeStyle = '#2f6a34'; g.lineWidth = 1; g.beginPath(); g.moveTo(12, 22); g.quadraticCurveTo(6, 34, 8, 44); g.stroke();
  });
}
function lampPost(v) {
  return art(`m2lamp:${v}`, 30, 116, (g) => {
    g.fillStyle = '#2a2430'; g.fillRect(13, 24, 4, 88); g.fillRect(9, 108, 12, 6);
    g.fillStyle = '#4a4058'; g.fillRect(13, 24, 1.2, 88);
    g.fillStyle = '#2a2430'; g.beginPath(); g.moveTo(6, 22); g.lineTo(15, 12); g.lineTo(24, 22); g.closePath(); g.fill();
    g.fillStyle = '#ffd6a0'; g.fillRect(9, 22, 12, 12);
    g.fillStyle = '#ffb0d6'; heartPath(g, 15, 28, 3.5); g.fill();
    g.strokeStyle = '#2a2430'; g.lineWidth = 1.2; g.strokeRect(9, 22, 12, 12);
  });
}
function heartPot(v) {
  return art(`m2pot:${v}`, 44, 46, (g) => {
    g.fillStyle = '#c86a4a'; g.beginPath(); g.moveTo(10, 26); g.lineTo(34, 26); g.lineTo(30, 44); g.lineTo(14, 44); g.closePath(); g.fill();
    g.fillStyle = '#e8906a'; g.fillRect(8, 24, 28, 4);
    for (let k = 0; k < 6; k++) { g.strokeStyle = '#3f8536'; g.lineWidth = 1.2; const x = 12 + k * 4; g.beginPath(); g.moveTo(22, 26); g.lineTo(x, 10 + (k % 2) * 4); g.stroke(); }
    for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#ff5fa8' : '#ff8cc8'; heartPath(g, 12 + k * 4, 9 + (k % 2) * 4, 3); g.fill(); }
  });
}

// ---------------- 選び方 ----------------
const KINDS = {
  boulder: { img: boulder, w: 70, h: 50, n: 2 },
  pillar: { img: ruinPillar, w: 40, h: 116, n: 2 },
  fence: { img: fence, w: 64, h: 36, n: 2 },
  rosebush: { img: roseBush, w: 70, h: 56, n: 3 },
  mushroom: { img: bigMushroom, w: 64, h: 104, n: 2, glow: '255,140,210' },
  log: { img: log, w: 84, h: 36, n: 2 },
  stump: { img: stumpLights, w: 44, h: 44, n: 1, glow: '255,190,230' },
  reeds: { img: reeds, w: 52, h: 64, n: 3 },
  rock: { img: rock, w: 40, h: 24, n: 1 },
  arch: { img: roseArch, w: 72, h: 116, n: 2 },
  topiary: { img: topiaryHeart, w: 64, h: 96, n: 2 },
  urn: { img: urnStand, w: 40, h: 100, n: 2 },
  lamp: { img: lampPost, w: 30, h: 116, n: 1, glow: '255,214,160', glowAt: 0.24 },
  pot: { img: heartPot, w: 44, h: 46, n: 1 }
};
/** 地形ごとの景色：[種類, 割合]。残りは、これまでどおり木 */
const SETS = {
  meadow: [['boulder', 0.14], ['pillar', 0.08], ['fence', 0.08], ['rosebush', 0.12]],
  forest: [['mushroom', 0.13], ['log', 0.08], ['stump', 0.07], ['rosebush', 0.05]],
  riverside: [['reeds', 0.16], ['rock', 0.1], ['log', 0.07], ['boulder', 0.07]],
  flowerField: [['arch', 0.09], ['rosebush', 0.18], ['fence', 0.08], ['pot', 0.07]],
  boss: [['topiary', 0.14], ['urn', 0.08], ['lamp', 0.08], ['arch', 0.07], ['rosebush', 0.1]]
};

/** 木のかわりに景色を描くか（森の奥・マップの外だけ。床にとなり合う木はそのまま）：種類の名前か null */
export function meadowSceneryAt(map, x, y) {
  if (map.look === 'camp') return null;
  const set = SETS[map.terrain] ?? SETS.meadow;
  const inside = x >= 0 && y >= 0 && x < map.w && y < map.h;
  if (inside && map.edge[y * map.w + x]) return null;
  let u = tileHash(x, y, 9201);
  for (const [k, p] of set) { if (u < p) return k; u -= p; }
  return null;
}

export function drawMeadowSceneryPersp(g, kind, x, y, T, P, cam, { alpha = 1, dim = false, time = 0 } = {}) {
  if (!canMake()) return;
  const K = KINDS[kind];
  if (!K) return;
  const v = Math.floor(tileHash(x, y, 9202) * K.n);
  const img = K.img(v);
  const wx = x * T + T / 2 + (tileHash(x, y, 9203) - 0.5) * T * 0.4 - cam.x;
  const wy = y * T + T * 0.6 - cam.y;
  const q = P.ground(wx, wy);
  if (q.z <= 1) return;
  const s = q.s * (0.9 + 0.25 * tileHash(x, y, 9204));
  const w = K.w * s, h = K.h * s;
  const left = q.x - w / 2, top = q.y - h + 3 * s;
  const t = dim ? 0.55 : 1;
  if (glSceneActive()) {
    glQuad(img, { x: left, y: top }, { x: left + w, y: top }, { x: left + w, y: top + h }, { x: left, y: top + h }, 0, 0, img.width, img.height, [t, t, t, alpha]);
    if (K.glow && !dim) {
      const gi = glowImg(K.glow);
      const cy = top + h * (K.glowAt ?? 0.3);
      const R = w * 0.9 * (1 + 0.08 * Math.sin(time * 2 + x));
      glQuad(gi, { x: q.x - R, y: cy - R }, { x: q.x + R, y: cy - R }, { x: q.x + R, y: cy + R }, { x: q.x - R, y: cy + R }, 0, 0, gi.width, gi.height, [1, 1, 1, 0.45 * alpha], 'add');
    }
    return;
  }
  g.save();
  g.globalAlpha *= alpha * (dim ? 0.7 : 1);
  g.drawImage(img, left, top, w, h);
  if (K.glow && !dim) {
    g.globalCompositeOperation = 'lighter';
    const gi = glowImg(K.glow);
    const cy = top + h * (K.glowAt ?? 0.3);
    const R = w * 0.9;
    g.globalAlpha *= 0.45;
    g.drawImage(gi, q.x - R, cy - R, R * 2, R * 2);
  }
  g.restore();
}
function glowImg(rgb) {
  return art(`m2glow:${rgb}`, 32, 32, (g) => {
    const gr = g.createRadialGradient(16, 16, 1, 16, 16, 16);
    gr.addColorStop(0, `rgba(${rgb},0.8)`); gr.addColorStop(0.4, `rgba(${rgb},0.3)`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  });
}

// ---------------- 森の蔦の帳 ----------------
const VH = 150;
function vineCurtain(T, v) {
  return art(`m2vine:${v}:${T}`, T, VH, (g) => {
    let n = 0;
    const r = () => tileHash(v, n++, 9301);
    // 両はしの幹と、上を渡る枝
    const bark = (x0) => { const gr = g.createLinearGradient(x0, 0, x0 + 9, 0); gr.addColorStop(0, '#3a2414'); gr.addColorStop(0.5, '#6a4a2e'); gr.addColorStop(1, '#2a180c'); g.fillStyle = gr; g.fillRect(x0, 0, 9, VH); };
    bark(-2); bark(T - 7);
    g.strokeStyle = '#4a3020'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 16); g.quadraticCurveTo(T / 2, 4 + r() * 10, T, 14); g.stroke();
    // 上の葉の茂み
    for (let k = 0; k < 40; k++) { g.fillStyle = ['#1d4a22', '#2f6a34', '#3e8a40'][k % 3]; g.beginPath(); g.ellipse(r() * T, 4 + r() * 22, 5 + r() * 4, 3 + r() * 2, r() * 3, 0, Math.PI * 2); g.fill(); }
    // 垂れる蔦（長さまちまち。下はすき間が多い）
    for (let s = 0; s < 9; s++) {
      const x0 = 6 + (s + r() * 0.7) * ((T - 12) / 9);
      const len = VH * (0.3 + 0.55 * r());
      let x = x0;
      g.strokeStyle = '#2a4a28'; g.lineWidth = 1.3;
      g.beginPath(); g.moveTo(x, 18);
      const pts = [];
      for (let y = 18; y < len; y += 6) { x = x0 + Math.sin(y * 0.09 + s) * 2.5; g.lineTo(x, y); pts.push([x, y]); }
      g.stroke();
      for (const [px, py] of pts) {
        if (r() < 0.6) { const side = r() < 0.5 ? -1 : 1; g.fillStyle = r() < 0.5 ? '#3f7a4a' : '#2f6038'; g.beginPath(); g.ellipse(px + side * 3, py, 3.2, 1.9, side * 0.6, 0, Math.PI * 2); g.fill(); }
        if (r() < 0.07) flower(g, px, py + 2, 1.6, '#ffb0d6', '#ff6fb0');
      }
      if (r() < 0.5) { const [px, py] = pts[pts.length - 1] ?? [x0, len]; g.fillStyle = 'rgba(255,170,220,0.4)'; g.beginPath(); g.arc(px, py + 3, 3.5, 0, Math.PI * 2); g.fill(); g.fillStyle = '#ffd6ec'; g.beginPath(); g.arc(px, py + 3, 1.4, 0, Math.PI * 2); g.fill(); }
    }
    // 根もとの下草
    for (let k = 0; k < 12; k++) { g.fillStyle = k % 2 ? '#2f6a2c' : '#3f8536'; g.beginPath(); g.ellipse(r() * T, VH - 4, 5, 4, 0, Math.PI, 0); g.fill(); }
  });
}

/** 森の蔦の帳 1 マス（壁の行・木と同じ所で） */
export function drawVineCurtainPersp(g, map, x, y, T, P, cam, { alpha = 1, dim = false } = {}) {
  if (!canMake()) return;
  glSceneFlush(g);
  const v = Math.floor(tileHash(x, y, 9302) * 4);
  const open = (dx, dy) => map.tileAt(x + dx, y + dy) !== TILE.WALL;
  const ew = open(0, -1) || open(0, 1);
  const img = vineCurtain(T, v);
  const x0 = x * T - cam.x, y0 = y * T - cam.y;
  g.save();
  if (alpha < 1) g.globalAlpha *= alpha;
  g.imageSmoothingEnabled = true;
  if (ew) {
    const yc = y0 + T / 2;
    const tl = P.ground(x0, yc, VH), br = P.ground(x0 + T, yc, 0);
    g.drawImage(img, tl.x, tl.y, br.x - tl.x, br.y - tl.y);
    if (dim) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y); }
  } else P.side(g, img, x0 + T / 2, y0, y0 + T, VH, 0, { reps: 1, n: 6 });
  g.restore();
}
