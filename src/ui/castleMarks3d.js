// File: src/ui/castleMarks3d.js
// 淫魔城の、歩ける床の家具（2026-12-31）：低いベッド・腰かけ・書見台・祭壇・衣装掛け・搾りの台・金貨の山
//   前は、床に貼った絵で、紙が落ちているように見えた。どれも乗れる床のマスなので、膝より低くするか、マスの奥の端に寄せる（立っても、足が隠れない）
//   場所としくみは dungeon/castleRooms.js の marks と battle/combatCastle.js。平らな物（絨毯・胎内の芯）は、床の絵のまま（castleView.js）
import { persp } from './perspective.js';
import { glQuad, glFx, glSceneActive } from './glScene.js';
import { art } from './dungeonRealism.js';
import { prismGL } from './relief/bars.js';
import { latheGL } from './relief/shapes.js';
import { footShade, glowArt } from './relief/columnArt.js';
import { rgba01 } from './pitGL.js';
import { drawLowBedGL } from './bed3d.js';
import { heartPath } from './voidScenery.js';
import { tileHash } from './mapRealism.js';
import { DECO, TILE } from '../dungeon/tiles.js';

/** 立体で描く印（床の絵には描かない） */
export const SOLID_MARKS = new Set(['bed', 'cbed', 'chair', 'desk', 'altar', 'dress', 'pump', 'coins']);

/** 開いた教本（上から） */
const bookArt = () => art('cmark:book', 64, 44, (g) => {
  g.fillStyle = '#3a1f52'; g.fillRect(0, 2, 64, 42);
  for (const [x, s] of [[4, 1], [33, -1]]) {
    const gr = g.createLinearGradient(x, 0, x + 27, 0);
    gr.addColorStop(s > 0 ? 0 : 1, '#fbf6ff'); gr.addColorStop(s > 0 ? 1 : 0, '#d6cbe6');
    g.fillStyle = gr; g.fillRect(x, 4, 27, 36);
    g.fillStyle = 'rgba(80,50,120,0.55)';
    for (let k = 0; k < 6; k++) g.fillRect(x + 4, 9 + k * 5, 12 + tileHash(x, k, 9861) * 8, 1.6);
  }
  g.fillStyle = '#ff7ab8'; heartPath(g, 47, 32, 4); g.fill();
});
/** 祭壇の前掛け：白い布・金のふち・ハートの紋 */
const clothArt = () => art('cmark:altar', 112, 48, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 48); gr.addColorStop(0, '#fff8ff'); gr.addColorStop(1, '#cfc0dc');
  g.fillStyle = gr; g.fillRect(0, 0, 112, 48);
  g.fillStyle = '#e2b84e'; g.fillRect(0, 0, 112, 4); g.fillRect(0, 40, 112, 3);
  g.fillStyle = 'rgba(120,90,150,0.18)'; for (let k = 1; k < 9; k++) g.fillRect(k * 12.4, 4, 2, 36);
  g.fillStyle = '#ff5fa0'; heartPath(g, 56, 21, 9); g.fill();
  g.fillStyle = '#ff9fcb'; for (const x of [24, 88]) { heartPath(g, x, 22, 4.5); g.fill(); }
});
/** 掛けてある衣装 1 着（肩から裾へ広がる） */
const DRESS = [['#3a1432', '#ff8fc8'], ['#e86aae', '#fff0f8'], ['#e6b84a', '#fff6d6'], ['#6a4ab0', '#e6d8ff']];
const dressArt = (n) => art(`cmark:dress:${n}`, 40, 72, (g) => {
  const [c, trim] = DRESS[n];
  g.strokeStyle = '#c9a24a'; g.lineWidth = 2; g.beginPath(); g.moveTo(8, 9); g.lineTo(20, 4); g.lineTo(32, 9); g.stroke();
  const gr = g.createLinearGradient(0, 0, 40, 0); gr.addColorStop(0, c); gr.addColorStop(0.35, trim); gr.addColorStop(0.55, c); gr.addColorStop(1, c);
  g.fillStyle = c; g.beginPath(); g.moveTo(9, 9); g.lineTo(31, 9); g.lineTo(27, 30); g.lineTo(38, 68); g.quadraticCurveTo(20, 74, 2, 68); g.lineTo(13, 30); g.closePath(); g.fill();
  g.globalAlpha = 0.28; g.fillStyle = gr; g.fill(); g.globalAlpha = 1;
  g.fillStyle = trim; g.fillRect(12, 29, 16, 3);
  g.beginPath(); g.moveTo(2, 68); for (let k = 0; k < 6; k++) g.quadraticCurveTo(5 + k * 6, 60, 8 + k * 6, 68); g.quadraticCurveTo(20, 76, 2, 68); g.fill();
  heartPath(g, 20, 17, 4); g.fill();
});
/** 金貨の山（上から見た 1 枚。まわりにこぼれた分まで） */
const coinArt = () => art('cmark:coins', 96, 72, (g) => {
  for (let k = 0; k < 46; k++) {
    const a = tileHash(k, 1, 9871) * Math.PI * 2, r = 42 * Math.sqrt(tileHash(k, 2, 9872)), x = 48 + Math.cos(a) * r, y = 36 + Math.sin(a) * r * 0.72;
    g.fillStyle = '#8a641e'; g.beginPath(); g.ellipse(x, y + 1.6, 6, 3.6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = k % 3 ? '#f0c458' : '#ffe49a'; g.beginPath(); g.ellipse(x, y, 6, 3.6, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(150,104,24,0.7)'; g.lineWidth = 0.9; g.beginPath(); g.ellipse(x, y, 3.8, 2.2, 0, 0, Math.PI * 2); g.stroke();
  }
});

const rowsOf = new WeakMap();   // castle.marks → Map(y → 印の並び)
function marksAt(castle, y) {
  let R = rowsOf.get(castle.marks);
  if (!R) {
    rowsOf.set(castle.marks, R = new Map());
    for (const m of castle.marks) if (SOLID_MARKS.has(m.id)) { if (!R.has(m.y)) R.set(m.y, []); R.get(m.y).push(m); }
  }
  return R.get(y);
}

/** 印 1 つを描く道具：マスの左上からの長さ（dx・dy）と高さで書ける */
function kit(F, m, a, t) {
  const { T, camX, camYt } = F, x0 = m.x * T - camX, y0 = m.y * T - camYt, K = { alpha: a, tint: [t, t, t] };
  const G = (dx, dy, h) => persp.ground(x0 + dx, y0 + dy, h), c = [t, t, t, a];
  return {
    x0, y0, T, K, G, a, t, time: F.time, m,
    box: (dx, dy, hw, hd, h0, h1, col, o) => prismGL(persp, { x: x0 + dx, y: y0 + dy, h: h0 }, { x: x0 + dx, y: y0 + dy, h: h1 }, hw, hd, col, o, K),
    round: (dx, dy, rings, col, lid, o = {}) => latheGL(persp, x0 + dx, y0 + dy, rings, { seg: 12, col: (j) => rgba01(typeof col === 'string' ? col : col[Math.min(col.length - 1, j)]), lid, ...o }, K),
    /** 立てた絵（ox：上の端の横のずれ。揺れる布） */
    plane: (img, xa, xb, dy, h0, h1, ox = 0) => glQuad(img, G(xa + ox, dy, h1), G(xb + ox, dy, h1), G(xb, dy, h0), G(xa, dy, h0), 0, 0, img.width, img.height, c),
    /** 裾だけが揺れる絵（上は動かない） */
    hem: (img, xa, xb, dy, h0, h1, ox) => glQuad(img, G(xa, dy, h1), G(xb, dy, h1), G(xb + ox, dy + 1, h0), G(xa + ox, dy + 1, h0), 0, 0, img.width, img.height, c),
    lay: (img, xa, xb, ya, yb, h) => glQuad(img, G(xa, ya, h), G(xb, ya, h), G(xb, yb, h), G(xa, yb, h), 0, 0, img.width, img.height, c),
    shade: (xa, xb, ya, yb, k = 0.8) => { const s = footShade(); glQuad(s, G(xa, ya, 0.4), G(xb, ya, 0.4), G(xb, yb, 0.4), G(xa, yb, 0.4), 0, 0, 64, 64, [1, 1, 1, a * k]); },
    glow: (dx, dy, h, r, rgb, k) => { const q = G(dx, dy, h), R = r * q.s; glQuad(glowArt(rgb), { x: q.x - R, y: q.y - R }, { x: q.x + R, y: q.y - R }, { x: q.x + R, y: q.y + R }, { x: q.x - R, y: q.y + R }, 0, 0, 64, 64, [1, 1, 1, k * a * t], 'add'); }
  };
}

const DRAW = {
  bed: (q, F) => drawLowBedGL(persp, q.x0, q.y0, q.T, q.m.y, { alpha: q.a, dim: q.t < 1, look: F.map.castleLook === 'servants' ? 'maid' : 'rose' }),
  cbed: (q) => drawLowBedGL(persp, q.x0, q.y0, q.T, q.m.y, { alpha: q.a, dim: q.t < 1, look: 'wine', messy: true }),
  /** 腰かけ：猫脚の丸い座。金のふち */
  chair(q) {
    const c = q.T / 2, y = c + 2;
    q.shade(c - 22, c + 22, y - 14, y + 18);
    for (const [dx, dy] of [[-9, -5], [9, -5], [-9, 7], [9, 7]]) q.box(c + dx, y + dy, 1.8, 1.8, 0, 11, '#b98a36');
    q.round(c, y, [{ h: 10, r: 14 }, { h: 12, r: 15 }, { h: 16, r: 14.5 }, { h: 18, r: 11 }], ['#e2b84e', '#a02450', '#c03a68', '#c03a68'], '#d2527e', { sy: 0.8 });
  },
  /** 書見台（机の列の席では、低い腰かけだけ） */
  desk(q, F) {
    const c = q.T / 2, up = (q.m.y - 1) * F.map.w + q.m.x;
    if (F.map.tiles[up] === TILE.WALL && F.map.deco[up] === DECO.DESK) {
      q.shade(c - 20, c + 20, c - 12, c + 18);
      for (const [dx, dy] of [[-9, -4], [9, -4], [-9, 9], [9, 9]]) q.box(c + dx, c + dy, 1.8, 1.8, 0, 11, '#5a3a26');
      q.box(c, c + 2, 13, 9, 11, 13.5, '#7a5236');
      q.box(c, c + 2, 12, 8, 13.5, 17, '#8a62d0', { capK: 1.2 });
      return;
    }
    q.shade(4, 60, 2, 38);
    for (const dx of [12, 52]) q.box(dx, 17, 3, 9, 0, 19, '#4a3324');
    q.box(c, 17, 25, 12, 19, 22, '#6b4a32', { capK: 1.25 });
    q.lay(bookArt(), 19, 45, 9, 25, 22.6);
    q.box(12, 12, 2, 2, 22, 30, '#f6ecdc');
    q.glow(12, 12, 34, 9, '206,176,255', 0.6);
  },
  /** 祭壇：2 段の低い台と、前掛け */
  altar(q) {
    const c = q.T / 2;
    q.shade(0, 64, 2, 50);
    q.box(c, 24, 29, 17, 0, 6, '#a89cc0', { capK: 1.12 });
    q.box(c, 19, 23, 10, 6, 21, '#cfc4e0', { capK: 1.15 });
    q.plane(clothArt(), 10, 54, 29.6, 8, 21.4);
    for (const dx of [13, 51]) {
      q.box(dx, 15, 2, 2, 21, 31, '#fff2e0');
      const w = 1 + 0.08 * Math.sin(q.time * 1.7 + dx), f = q.G(dx, 15, 31);
      glQuad(glowArt('255,206,140'), { x: f.x - 3 * f.s, y: f.y - 11 * f.s * w }, { x: f.x + 3 * f.s, y: f.y - 11 * f.s * w }, { x: f.x + 3 * f.s, y: f.y + f.s }, { x: f.x - 3 * f.s, y: f.y + f.s }, 0, 0, 64, 64, [1, 1, 1, q.a]);
      q.glow(dx, 15, 35, 15 * w, '255,190,120', 0.5);
    }
  },
  /** 衣装掛け：マスの奥の端に。衣装の裾が、ゆっくり揺れる */
  dress(q) {
    q.shade(2, 62, 2, 26, 0.6);
    for (const dx of [6, 58]) { q.box(dx, 10, 1.6, 1.6, 0, 62, '#c9a24a'); q.box(dx, 10, 2.4, 9, 0, 3, '#a5802f'); }
    q.box(32, 10, 27, 1.4, 60, 62.6, '#e6c468');
    for (let k = 0; k < 3; k++) {
      const n = (k + Math.floor(tileHash(q.m.x, q.m.y, 9881) * 4)) % 4, x = 10 + k * 15, sw = Math.sin(q.time * 1.1 + k * 1.4 + q.m.x) * 1.6;
      q.hem(dressArt(n), x, x + 16, 11 + k * 0.6, 14, 60, sw);
    }
  },
  /** 搾りの台：丸い金属の台と、桃色の液のたまる、ガラスの瓶 */
  pump(q) {
    const c = q.T / 2, y = 26, lv = 0.5 + 0.28 * Math.sin(q.time * 0.9 + q.m.x * 1.7);
    q.shade(6, 58, 4, 48);
    q.round(c, y, [{ h: 0, r: 20 }, { h: 4, r: 21 }, { h: 12, r: 17 }, { h: 15, r: 17 }], ['#4e4048', '#7a6a74', '#9a8a94', '#9a8a94'], '#b8a8b2', { sy: 0.72 });
    q.round(c, y, [{ h: 15, r: 8 }, { h: 15 + 24 * lv, r: 9 }], ['#d85a9a', '#ff9ccc'], '#ffc2e0', { sy: 0.72 });
    q.round(c, y, [{ h: 15, r: 10 }, { h: 34, r: 10.5 }, { h: 41, r: 6 }, { h: 45, r: 6 }], '#f0e2ff', null, { sy: 0.72, col: () => [0.94, 0.88, 1, 0.2] });
    q.round(c, y, [{ h: 44, r: 7.5 }, { h: 48, r: 7 }], ['#c9a24a', '#ffe08a'], '#ffe6a0', { sy: 0.72 });
    q.glow(c, y, 28, 22, '255,150,205', 0.34);
  },
  /** 金貨の山 */
  coins(q) {
    if (q.m.gone) return;
    const c = q.T / 2, img = coinArt();
    q.shade(8, 56, 14, 54, 0.6);
    q.lay(img, 8, 56, 14, 50, 0.8);
    q.round(c, c + 2, [{ h: 0, r: 15 }, { h: 5, r: 10 }, { h: 9, r: 4 }], ['#b98a2c', '#e6b84a', '#ffe08a'], '#fff0b8', { sy: 0.74 });
    q.lay(img, c - 11, c + 11, c - 6, c + 10, 5.4);
    const w = Math.max(0, Math.sin(q.time * 0.8 + q.m.x * 2 + q.m.y)) ** 6;   // ときどき、ゆっくり光る
    if (w > 0.02) q.glow(c + 3, c, 9, 9, '255,240,190', 0.8 * w);
  }
};

/** その行の、床の家具（壁のあと・キャラの前） */
export function drawCastleMarksRow(F, castle, y) {
  if (!castle?.marks?.length || F.under || !glSceneActive()) return;
  const list = marksAt(castle, y);
  if (!list) return;
  const { map, xa, xb, T, camX, camYt } = F;
  if (persp.ground(0, (y + 1) * T - camYt, 0).z <= 24) return;
  let any = false;
  for (const m of list) {
    const i = y * map.w + m.x;
    if (m.hidden || m.x < xa || m.x > xb || !map.explored[i] || (map.height?.[i] ?? 0) < 0) continue;
    const a = F.cellarA(i) * F.farCut(y);
    if (a <= 0.02) continue;
    if (!any) { F.glFlush?.(); any = true; }
    glFx(y - 0.5, 1, F.farFog(y));
    DRAW[m.id](kit(F, m, a, map.visible[i] ? 1 : 0.5), F);
  }
  if (any) glFx();
  void camX;
}
