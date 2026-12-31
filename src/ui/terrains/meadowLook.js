// File: src/ui/terrains/meadowLook.js
// 草原の 2 枚（2026-12-31）の、地面と麦と泉：風車の丘＝金色の麦と、日にやけた草／苔むした遺跡＝草にのまれた石畳と、石のふちの泉
//   石畳は、1 枚ごとに石の形と欠け方がちがう。道のはし（となりが石畳でない側）ほど、石が抜けて草が見える
import { cached } from '../dungeon3d.js';
import { tileHash } from '../mapRealism.js';
import { footShade } from '../relief/columnArt.js';
import { latheGL, withK } from '../relief/shapes.js';
import { glQuad } from '../glScene.js';

/** 地形 → 草の色（無ければ、いつもの緑） */
export const GRASS_HUE = { windmill: { r: 104, g: 142, b: 58 } };

const css = (c, d = 0) => `rgb(${c.map((v) => Math.max(0, Math.min(255, Math.round(v + d)))).join(',')})`;

/** 苔の石畳 1 マス。grass：下の草の絵／mask：となりも石畳（1 北・2 西・4 東・8 南） */
export function paveTile(T, v, mask, grass) {
  return cached(`mossPave:${T}:${v}:${mask}`, T, T, (g) => {
    g.drawImage(grass, 0, 0);
    let n = 0;
    const r = () => tileHash(v, n++, 8501);
    const cut = Math.round(T * (0.4 + 0.2 * r())), rows = [[0, cut], [cut, T]];
    for (const [y0, y1] of rows) {
      const m = Math.round(T * (0.34 + 0.32 * r()));
      for (const [x0, x1] of r() < 0.22 ? [[0, T]] : [[0, m], [m, T]]) {
        const rim = (y0 === 0 && !(mask & 1)) || (x0 === 0 && !(mask & 2)) || (x1 === T && !(mask & 4)) || (y1 === T && !(mask & 8));
        const gone = r() < (rim ? 0.4 : 0.07), t = (r() - 0.5) * 26, mossy = r() < 0.4;
        if (gone) continue;
        g.fillStyle = 'rgba(38,48,34,0.42)'; g.fillRect(x0, y0, x1 - x0, y1 - y0);   // 石のまわりの、湿った土
        const j = () => 1.2 + r() * 2.6, P = [[x0 + j(), y0 + j()], [x1 - j(), y0 + j()], [x1 - j(), y1 - j()], [x0 + j(), y1 - j()]], c = mossy ? [128, 142, 116] : [148, 150, 140];
        const path = (dx, dy) => { g.beginPath(); P.forEach(([a, b], k) => (k ? g.lineTo(a + dx, b + dy) : g.moveTo(a + dx, b + dy))); g.closePath(); };
        path(0.8, 2.2); g.fillStyle = 'rgba(12,20,12,0.5)'; g.fill();   // 石の厚みの影
        const gr = g.createLinearGradient(x0, y0, x1, y1);
        gr.addColorStop(0, css(c, t + 14)); gr.addColorStop(1, css(c, t - 12));
        path(0, 0); g.fillStyle = gr; g.fill();
        g.lineWidth = 1.2; g.strokeStyle = 'rgba(246,250,232,0.32)'; g.beginPath(); g.moveTo(...P[3]); g.lineTo(...P[0]); g.lineTo(...P[1]); g.stroke();
        g.strokeStyle = 'rgba(20,28,20,0.36)'; g.beginPath(); g.moveTo(...P[1]); g.lineTo(...P[2]); g.lineTo(...P[3]); g.stroke();
        g.save(); path(0, 0); g.clip();
        for (let k = 0; k < 16; k++) { g.fillStyle = r() < 0.6 ? 'rgba(24,30,24,0.16)' : 'rgba(244,250,232,0.14)'; g.fillRect(x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), 1 + r(), 1); }
        for (let k = 0; k < (mossy ? 6 : 2); k++) {   // 目地から上ってくる苔
          const e = r(), a = e < 0.5 ? x0 + r() * (x1 - x0) : r() < 0.5 ? x0 : x1, b = e < 0.5 ? (r() < 0.5 ? y0 : y1) : y0 + r() * (y1 - y0);
          g.fillStyle = r() < 0.5 ? 'rgba(84,128,62,0.72)' : 'rgba(116,158,80,0.6)'; g.beginPath(); g.ellipse(a, b, 4 + r() * 7, 3 + r() * 4, r() * 3, 0, Math.PI * 2); g.fill();
        }
        if (r() < 0.3) { let a = x0 + r() * (x1 - x0), b = y0 + 2; g.strokeStyle = 'rgba(18,24,18,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(a, b); for (let k = 0; k < 4; k++) { a += (r() - 0.5) * 12; b += (y1 - y0) / 4; g.lineTo(a, b); } g.stroke(); }   // ひび
        g.restore();
      }
    }
    for (let k = 0; k < 9; k++) {   // 目地の草・小さな花
      const a = r() * T, b = r() < 0.6 ? cut + (r() - 0.5) * 6 : r() * T;
      g.fillStyle = k % 3 ? '#6fa04a' : '#4d7f3a'; g.fillRect(a, b - 4, 1.2, 4); g.fillRect(a + 2, b - 3, 1.2, 3);
      if (k === 8 && v % 4 === 0) { g.fillStyle = '#ffb6d6'; g.beginPath(); g.arc(a + 1, b - 5, 1.9, 0, Math.PI * 2); g.fill(); g.fillStyle = '#ffe9a0'; g.fillRect(a + 0.4, b - 5.6, 1.2, 1.2); }
    }
  });
}

/** 麦の根もとの土（刈りあとの色）。grass：下の草の絵 */
export function wheatSoil(T, v, grass) {
  return cached(`wheatSoil:${T}:${v}`, T, T, (g) => {
    g.drawImage(grass, 0, 0);
    let n = 0;
    const r = () => tileHash(v, n++, 8521);
    g.fillStyle = 'rgba(152,112,44,0.66)'; g.fillRect(0, 0, T, T);
    for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(70,46,16,0.2)'; g.fillRect(0, (k + 0.5) * (T / 6), T, 3); }   // うね
    for (let k = 0; k < 90; k++) { const h = 3 + r() * 6; g.fillStyle = r() < 0.5 ? 'rgba(240,206,110,0.5)' : 'rgba(96,66,22,0.4)'; g.fillRect(r() * T, r() * (T - h), 1.2, h); }
  });
}

/** 麦のひと株（草むらの葉の代わり。72×48） */
export function wheatTuft(v) {
  return cached(`wheat:${v}`, 72, 48, (g) => {
    for (let i = 0; i < 17; i++) {
      const x = 3 + Math.floor((i / 17) * 64 + tileHash(v, i, 8531) * 4), h = 26 + Math.floor(tileHash(v, i, 8532) * 15), lean = (tileHash(v, i, 8533) - 0.5) * 9, tx = x + lean, ty = 48 - h;
      g.strokeStyle = i % 3 === 0 ? '#a97f34' : i % 3 === 1 ? '#d8b254' : '#c0943e'; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(x, 48); g.quadraticCurveTo(x + lean * 0.3, 48 - h * 0.6, tx, ty + 6); g.stroke();
      if (i % 4 === 2) { g.strokeStyle = '#b79a48'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, 40); g.quadraticCurveTo(x + 5, 33, x + 8, 36); g.stroke(); }   // 葉
      g.fillStyle = '#8a6424'; g.beginPath(); g.ellipse(tx + 0.7, ty + 5.6, 2.7, 6.4, lean * 0.05, 0, Math.PI * 2); g.fill();   // 穂
      g.fillStyle = i % 2 ? '#f2cf78' : '#e8bd5c'; g.beginPath(); g.ellipse(tx, ty + 5, 2.2, 5.8, lean * 0.05, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff0bd'; for (let k = 0; k < 3; k++) g.fillRect(tx - 1.4 + (k % 2) * 1.4, ty + 1.6 + k * 2.9, 1.2, 1.4);
      g.strokeStyle = 'rgba(255,236,170,0.75)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(tx - 0.6, ty); g.lineTo(tx - 2 + lean * 0.2, ty - 4); g.moveTo(tx + 0.8, ty); g.lineTo(tx + 2 + lean * 0.2, ty - 4); g.stroke();   // のぎ
    }
  });
}

/** 遺跡の泉の、石のふちの色（ui/terrains/canal.js の stoneBank に渡す） */
export const BASIN_LOOK = { curb: ['#d3d9c8', '#a3ab9a', '#4d5648'], wall: ['#949d8c', '#36423c'], deep: '6,30,44' };
export const inBasin = (map, x, y) => { const b = map.own?.basin; return Boolean(b && x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h); };

const STONE = [0.6, 0.63, 0.55], MOSS = [0.4, 0.5, 0.3], WET = [0.36, 0.42, 0.4];
/** 泉のまん中の、苔むした石の水盤（柱の代わり。ui/relief/columns.js から）。上の皿から、細い水が 4 すじ */
export function fountGL(P, cx, cy, h0, st, c, K, time) {
  if (P.ground(cx, cy, h0).z <= 24) return;
  const sh = footShade(), e = 34, G = (dx, dy, h = 0.4) => P.ground(cx + dx, cy + dy, h0 + h);
  glQuad(sh, G(-e, -e), G(e, -e), G(e, e), G(-e, e), 0, 0, sh.width, sh.height, [1, 1, 1, K.alpha]);
  const rough = (k, j) => 1 + 0.035 * Math.sin(k * 2.7 + j * 1.7), at = (h, r) => ({ h: h0 + h, r });
  latheGL(P, cx, cy, [at(0, 24), at(9, 22), at(11, 17)], { seg: 12, noise: rough, col: (j) => [WET, STONE, MOSS][j], lid: [0.42, 0.46, 0.38] }, K);
  latheGL(P, cx, cy, [at(9, 10), at(30, 7.4), at(46, 8.6), at(52, 25), at(60, 29), at(63, 28)], { seg: 14, noise: rough, col: (j) => [MOSS, STONE, STONE, WET, STONE, [0.74, 0.77, 0.68]][j], lid: [0.2, 0.44, 0.52] }, K);
  latheGL(P, cx, cy, [at(60, 7), at(76, 4.6), at(82, 9), at(90, 11), at(98, 7), at(104, 1.4)], { seg: 10, col: (j) => (j < 2 ? STONE : [[0.86, 0.5, 0.66], [0.98, 0.66, 0.8], [1, 0.78, 0.88], [1, 0.9, 0.95]][j - 2]) }, K);   // 蓮のつぼみ
  for (let k = 0; k < 4; k++) {   // 皿のふちから落ちる水
    const a = 0.6 + k * 1.57 + 0.3 * tileHash(k, c.x, 8541), x = Math.cos(a) * 28, y = Math.sin(a) * 28, w = 2.6, q = [G(x - w, y, 61), G(x + w, y, 61), G(x * 1.12 + w * 0.7, y * 1.12, 1), G(x * 1.12 - w * 0.7, y * 1.12, 1)];
    const f = 0.5 + 0.12 * Math.sin(time * 3 + k * 2);
    glQuad(null, ...q, 0, 0, 0, 0, [withK([0.8, 0.96, 1, f], K), withK([0.8, 0.96, 1, f], K), withK([0.86, 1, 1, f * 0.7], K), withK([0.86, 1, 1, f * 0.7], K)]);
  }
}
