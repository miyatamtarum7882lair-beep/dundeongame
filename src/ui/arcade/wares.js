// File: src/ui/arcade/wares.js
// アーケード通りの店の表（2026-12-31）：看板の名前・色と、飾り窓や棚にならぶ品の絵
//   名前は dungeon/arcadeTerrain.js の SHOP_KINDS と同じ。品は、足もとのまん中 (x, y)・大きさ s（およその高さ）・番号 k（色ちがい）で描く
//   どれも、ふつうの商店街の店
import { heart } from '../drawKit.js';

const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const disc = (g, c, x, y, r, ry = r) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, Math.PI * 2); g.fill(); };
const poly = (g, c, ...p) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < p.length; i += 2) if (i) g.lineTo(p[i], p[i + 1]); else g.moveTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
const pick = (a, k) => a[((k % a.length) + a.length) % a.length];
const PASTEL = ['#ff9fc4', '#ffe0a0', '#c9b0ff', '#a8e0d8', '#fff4ec', '#ffb48c'];
const RICH = ['#d8447e', '#7a5ad8', '#e8a23c', '#3f9a94', '#c23a4c', '#5a7ad8'];

const goods = {
  cake(g, x, y, s, k) {
    const w = s * 0.62;
    box(g, '#fff6ee', x - w * 0.68, y - 2, w * 1.36, 2);   // 皿
    box(g, pick(['#fff0e2', '#5a3226', '#ffd0dc'], k), x - w / 2, y - s * 0.52, w, s * 0.5);
    box(g, pick(['#ff8fb2', '#8a4a34', '#fff8f0'], k), x - w / 2, y - s * 0.32, w, s * 0.09);
    box(g, pick(['#ffffff', '#f2d8c0', '#ff8fb2'], k), x - w / 2 - 0.6, y - s * 0.58, w + 1.2, s * 0.13);
    disc(g, '#e0284c', x, y - s * 0.68, s * 0.11); box(g, 'rgba(255,255,255,0.7)', x - s * 0.05, y - s * 0.74, 1.4, 1.4);
  },
  flower(g, x, y, s, k) {
    poly(g, pick(['#8aa4b4', '#c8a07a', '#a0b4a0'], k), x - s * 0.26, y - s * 0.42, x + s * 0.26, y - s * 0.42, x + s * 0.18, y, x - s * 0.18, y);
    box(g, 'rgba(255,255,255,0.35)', x - s * 0.2, y - s * 0.4, s * 0.06, s * 0.36);
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.42, l = s * (0.42 + 0.08 * (i % 2)); g.strokeStyle = '#4f8a4a'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y - s * 0.4); g.lineTo(x + Math.cos(a) * l, y - s * 0.4 + Math.sin(a) * l); g.stroke(); }
    for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.36, l = s * (0.36 + 0.14 * ((i * 7 + k) % 3) / 2), c = pick(['#ff7fae', '#fff0f4', '#ffd36b', '#c9a0ff', '#ff5c80'], i + k); const fx = x + Math.cos(a) * l, fy = y - s * 0.44 + Math.sin(a) * l; disc(g, c, fx, fy, s * 0.105); disc(g, 'rgba(120,20,60,0.35)', fx, fy, s * 0.04); }
  },
  book(g, x, y, s, k) {
    let px = x - s * 0.5;
    for (let i = 0; i < 6; i++) { const w = s * (0.13 + 0.05 * ((i * 5 + k) % 3)), h = s * (0.72 + 0.1 * ((i * 3 + k) % 4)); box(g, pick(RICH, i * 2 + k), px, y - h, w, h); box(g, 'rgba(255,240,210,0.65)', px + w * 0.25, y - h * 0.8, w * 0.5, 1.6); box(g, 'rgba(0,0,0,0.28)', px + w - 1, y - h, 1, h); px += w + 0.4; }
  },
  dress(g, x, y, s, k) {   // 衣紋掛けの服
    const c = pick(['#ff8fb8', '#8fb4ff', '#fff0f4', '#c89aff', '#ffcf7a'], k);
    g.strokeStyle = '#8a7060'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x, y - s * 0.92); g.moveTo(x - s * 0.2, y - s * 0.84); g.lineTo(x, y - s * 0.92); g.lineTo(x + s * 0.2, y - s * 0.84); g.stroke();
    poly(g, c, x - s * 0.17, y - s * 0.86, x + s * 0.17, y - s * 0.86, x + s * 0.13, y - s * 0.52, x + s * 0.32, y - s * 0.08, x - s * 0.32, y - s * 0.08, x - s * 0.13, y - s * 0.52);
    box(g, 'rgba(120,30,70,0.5)', x - s * 0.135, y - s * 0.55, s * 0.27, s * 0.06);
    for (const d of [-0.16, 0, 0.16]) { g.strokeStyle = 'rgba(80,20,60,0.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + d * s * 0.6, y - s * 0.48); g.lineTo(x + d * s * 1.4, y - s * 0.1); g.stroke(); }
  },
  perfume(g, x, y, s, k) {
    const c = pick(['#ffb0d0', '#c8b0ff', '#ffe0a0', '#a8e4e4'], k);
    box(g, c, x - s * 0.21, y - s * 0.52, s * 0.42, s * 0.52); box(g, 'rgba(255,255,255,0.55)', x - s * 0.16, y - s * 0.46, s * 0.07, s * 0.38); box(g, 'rgba(120,30,80,0.28)', x - s * 0.21, y - s * 0.22, s * 0.42, s * 0.22);
    box(g, '#d8b060', x - s * 0.08, y - s * 0.64, s * 0.16, s * 0.12); g.fillStyle = '#ff5f98'; heart(g, x, y - s * 0.78, s * 0.13);
  },
  toy(g, x, y, s, k) {
    if (k % 3 === 0) {   // くまのぬいぐるみ
      const c = pick(['#c89060', '#e8b8c8', '#a88870'], k >> 1);
      disc(g, c, x, y - s * 0.26, s * 0.24, s * 0.26); disc(g, c, x - s * 0.15, y - s * 0.76, s * 0.09); disc(g, c, x + s * 0.15, y - s * 0.76, s * 0.09); disc(g, c, x, y - s * 0.62, s * 0.2);
      disc(g, '#fff0dc', x, y - s * 0.56, s * 0.09, s * 0.07); box(g, '#3a2418', x - s * 0.09, y - s * 0.68, 1.6, 1.8); box(g, '#3a2418', x + s * 0.06, y - s * 0.68, 1.6, 1.8); g.fillStyle = '#ff5f90'; heart(g, x, y - s * 0.36, s * 0.07);
    } else if (k % 3 === 1) { for (const [i, c] of ['#ff7fae', '#ffd36b', '#7fb8ff'].entries()) { const bx = x - s * 0.3 + (i % 2) * s * 0.3, by = y - (i === 2 ? s * 0.3 : 0), o = i === 2 ? s * 0.12 : 0; box(g, c, bx + o, by - s * 0.3, s * 0.29, s * 0.29); box(g, 'rgba(255,255,255,0.5)', bx + o, by - s * 0.3, s * 0.29, 1.4); } }
    else { disc(g, '#ff6f9c', x, y - s * 0.28, s * 0.28); disc(g, '#fff4ec', x, y - s * 0.28, s * 0.28, s * 0.1); disc(g, 'rgba(255,255,255,0.6)', x - s * 0.1, y - s * 0.42, s * 0.06); }
  },
  tea(g, x, y, s, k) {
    const c = pick(['#fff4ec', '#ffc8d8', '#c8dcf0'], k);
    disc(g, c, x, y - s * 0.26, s * 0.27, s * 0.24); poly(g, c, x + s * 0.2, y - s * 0.3, x + s * 0.46, y - s * 0.48, x + s * 0.42, y - s * 0.52, x + s * 0.16, y - s * 0.4);
    g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.arc(x - s * 0.3, y - s * 0.28, s * 0.13, Math.PI * 0.4, Math.PI * 1.6); g.stroke();
    box(g, '#d8a850', x - s * 0.17, y - s * 0.51, s * 0.34, 1.8); disc(g, '#d8a850', x, y - s * 0.56, s * 0.05); g.fillStyle = '#ff6f9c'; heart(g, x, y - s * 0.26, s * 0.09);
  },
  hat(g, x, y, s, k) {
    const c = pick(['#5a3a6a', '#c86a5a', '#f0dcb8', '#3f6a8a', '#ff9fc0'], k);
    box(g, '#a07a50', x - 1, y - s * 0.4, 2, s * 0.4); disc(g, '#a07a50', x, y, s * 0.14, 1.8);
    disc(g, c, x, y - s * 0.42, s * 0.38, s * 0.1); g.fillStyle = c; g.beginPath(); g.ellipse(x, y - s * 0.46, s * 0.22, s * 0.3, 0, Math.PI, Math.PI * 2); g.fill(); box(g, 'rgba(255,220,150,0.85)', x - s * 0.22, y - s * 0.52, s * 0.44, s * 0.07); disc(g, 'rgba(255,255,255,0.3)', x - s * 0.08, y - s * 0.64, s * 0.05);
  },
  candy(g, x, y, s, k) {
    box(g, 'rgba(214,232,244,0.5)', x - s * 0.24, y - s * 0.62, s * 0.48, s * 0.62);
    for (let i = 0; i < 14; i++) disc(g, pick(PASTEL.concat(RICH), i * 5 + k * 3), x - s * 0.17 + ((i % 4) * s) * 0.115, y - s * 0.07 - Math.floor(i / 4) * s * 0.12, s * 0.06);
    box(g, 'rgba(255,255,255,0.6)', x - s * 0.2, y - s * 0.58, s * 0.05, s * 0.5); box(g, pick(['#ff7fae', '#8a6ad8', '#e8a23c'], k), x - s * 0.26, y - s * 0.74, s * 0.52, s * 0.13);
  },
  record(g, x, y, s, k) {
    const w = s * 0.7; box(g, pick(RICH, k), x - w / 2, y - w, w, w); disc(g, '#1a1420', x, y - w / 2, w * 0.4); disc(g, 'rgba(255,255,255,0.14)', x, y - w / 2, w * 0.3); disc(g, pick(PASTEL, k + 1), x, y - w / 2, w * 0.14); box(g, 'rgba(255,255,255,0.4)', x - w / 2, y - w, w, 1.2);
  }
};

/** 店：name 看板の字・wall 2 階の壁・sign 看板の色・ink 字の色・awn 日よけのしま・trim 枠・floor 床の色 2 つ・paper 店の中の壁 */
export const SHOPS = {
  cake: { name: 'ケーキ', wall: '#e8b9c4', sign: '#c8486f', ink: '#fff4e6', awn: ['#ff86ac', '#fff4ea'], trim: '#8a3a52', floor: ['#f0d3cc', '#d9a6a6'], paper: '#f2d2d2' },
  flower: { name: 'お花', wall: '#c2cdb0', sign: '#4f8a63', ink: '#fff6e4', awn: ['#7fb489', '#fff8ec'], trim: '#3c5c44', floor: ['#c79a7e', '#b5876c'], paper: '#dfe3c8' },
  book: { name: '古本', wall: '#c3a184', sign: '#6b4230', ink: '#ffe6b0', awn: ['#8a5a44', '#e8d2b0'], trim: '#4a2c20', floor: ['#9c7354', '#8b6448'], paper: '#d8c2a2' },
  dress: { name: '洋服', wall: '#c9bcdc', sign: '#7a5ab0', ink: '#fff2fa', awn: ['#a88ad8', '#fff2fa'], trim: '#4c3a70', floor: ['#dccfd8', '#c3b0c4'], paper: '#e4d6e8' },
  perfume: { name: '香水', wall: '#d8b2cc', sign: '#a13a86', ink: '#ffe9c4', awn: ['#c85aa0', '#ffe4ee'], trim: '#5e2250', floor: ['#c7a6be', '#b08ca8'], paper: '#e6c6da' },
  toy: { name: 'おもちゃ', wall: '#e5cd94', sign: '#e07a34', ink: '#fff8e0', awn: ['#ffb14e', '#fff6e0'], trim: '#8a4a20', floor: ['#dcc79a', '#c6a878'], paper: '#f0dfb4' },
  tea: { name: '紅茶', wall: '#d6bfa6', sign: '#93482f', ink: '#ffe9c8', awn: ['#b8603c', '#fff0dc'], trim: '#54281c', floor: ['#a87c58', '#96694a'], paper: '#e6d2b4' },
  hat: { name: '帽子', wall: '#a9bccb', sign: '#38607f', ink: '#fff0d4', awn: ['#5f8fb4', '#f4f4ee'], trim: '#283f58', floor: ['#b7a89a', '#a29284'], paper: '#d2dce2' },
  candy: { name: 'あめ玉', wall: '#efc4d4', sign: '#f05f92', ink: '#fffbe8', awn: ['#ff9ac0', '#fff3c8'], trim: '#a03c68', floor: ['#f2dfe0', '#ecc0cf'], paper: '#f8dce2' },
  record: { name: 'レコード', wall: '#9d96b8', sign: '#3a3460', ink: '#ffc9e2', awn: ['#5c5490', '#e8dcf4'], trim: '#241f44', floor: ['#6f5f72', '#5f5062'], paper: '#a99ebc' }
};
export const shopOfKind = (k) => SHOPS[k] ?? SHOPS.book;
/** 品を 1 つ */
export const drawWare = (g, kind, x, y, s, k) => (goods[kind] ?? goods.book)(g, x, y, s, k);
