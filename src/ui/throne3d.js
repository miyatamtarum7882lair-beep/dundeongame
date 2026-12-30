// File: src/ui/throne3d.js
// ボスの玉座（2026-12-31）：姫の庭園・夢見の屋敷の主の間・淫魔城の主の間。席の 1 マス北に、幅 3 マス（歩けない。dungeon/floorMap.js の map.throne）
//   前は「玉座の前」「玉座のうしろに道」と文に出るのに、玉座の絵が無かった
//   2 段の台・じゅうたん・座面・ひじ掛け・背もたれは、立体の面。うしろの天蓋の幕と薔薇のアーチは、立てた 1 枚の絵
import { art } from './dungeonRealism.js';
import { glFx, glQuad, glSceneActive } from './glScene.js';
import { persp } from './perspective.js';
import { prismGL } from './relief/bars.js';
import { glowArt } from './relief/columnArt.js';
import { heartPath } from './camp3dKit.js';
import { tileHash } from './mapRealism.js';

const TAU = Math.PI * 2;
// stone 台の石・edge 台のふち・gold 枠・cloth 座面と背もたれ・drape 天蓋の幕（無ければ、薔薇のアーチ）・lamp 灯りの色
const LOOKS = {
  meadow: { stone: '#ded4dc', edge: '#f6dce8', gold: '#f0dcae', cloth: '#d8508e', carpet: '#e88ab4', drape: null, lamp: '255,176,214' },
  mansion: { stone: '#b49aac', edge: '#e6cc9a', gold: '#e2b44c', cloth: '#b82a5c', carpet: '#a8264e', drape: '#7c1c46', lamp: '255,200,160' },
  brothel: { stone: '#6c3450', edge: '#e0b060', gold: '#ffd36b', cloth: '#9a1838', carpet: '#8a1436', drape: '#640f34', lamp: '255,150,170' }
};
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const tone = (h, k) => `rgb(${hex(h).map((v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))))).join(',')})`;

/** 背もたれ：金の枠・ボタン留めの布・ハートの冠（幅 80・高さ 128 の 2 倍） */
const backArt = (id, L) => art(`throneback:${id}`, 160, 256, (g) => {
  const body = () => { g.beginPath(); g.moveTo(20, 256); g.lineTo(14, 92); g.quadraticCurveTo(16, 44, 56, 40); g.quadraticCurveTo(74, 38, 80, 26); g.quadraticCurveTo(86, 38, 104, 40); g.quadraticCurveTo(144, 44, 146, 92); g.lineTo(140, 256); g.closePath(); };
  const gold = g.createLinearGradient(0, 20, 160, 256);
  gold.addColorStop(0, tone(L.gold, 0.45)); gold.addColorStop(0.45, L.gold); gold.addColorStop(1, tone(L.gold, -0.4));
  body(); g.fillStyle = gold; g.fill(); g.strokeStyle = tone(L.gold, -0.6); g.lineWidth = 3; g.stroke();
  g.save();
  g.translate(80, 146); g.scale(0.8, 0.84); g.translate(-80, -146);
  const c = g.createLinearGradient(0, 40, 0, 256);
  c.addColorStop(0, tone(L.cloth, 0.22)); c.addColorStop(0.6, L.cloth); c.addColorStop(1, tone(L.cloth, -0.35));
  body(); g.fillStyle = c; g.fill(); g.clip();
  g.strokeStyle = tone(L.cloth, -0.34); g.lineWidth = 3;   // ひし形の縫い目と、金のボタン
  for (let k = -4; k < 9; k++) { g.beginPath(); g.moveTo(k * 32 - 60, 256); g.lineTo(k * 32 + 100, 20); g.moveTo(k * 32 + 100, 256); g.lineTo(k * 32 - 60, 20); g.stroke(); }
  for (let r = 0; r < 6; r++) for (let q = 0; q < 6; q++) { const x = 4 + q * 32 + (r % 2 ? 16 : 0), y = 66 + r * 38; g.fillStyle = tone(L.gold, 0.3); g.beginPath(); g.arc(x, y, 3.4, 0, TAU); g.fill(); }
  g.fillStyle = 'rgba(255,255,255,0.13)'; g.beginPath(); g.ellipse(52, 110, 20, 66, 0.18, 0, TAU); g.fill();
  g.restore();
  for (const [x, y, r] of [[24, 74, 8], [136, 74, 8]]) { g.fillStyle = tone(L.gold, 0.35); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.strokeStyle = tone(L.gold, -0.5); g.lineWidth = 2; g.stroke(); }
  g.fillStyle = '#ff5f9e'; heartPath(g, 80, 22, 17); g.fill(); g.strokeStyle = tone(L.gold, 0.2); g.lineWidth = 4; g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.ellipse(73, 15, 4, 3, -0.5, 0, TAU); g.fill();
});
/** うしろ：天蓋の幕（布のひだ・左右に束ねた幕・金のふさ） */
const drapeArt = (id, L) => art(`thronedrape:${id}`, 384, 400, (g) => {
  const W = 384, H = 400, c = L.drape;
  g.fillStyle = tone(c, -0.5); g.fillRect(40, 34, W - 80, H - 34);
  for (let k = 0; k < 15; k++) { const x = 40 + k * 20.3, d = g.createLinearGradient(x, 0, x + 20.3, 0); d.addColorStop(0, tone(c, -0.62)); d.addColorStop(0.45, tone(c, -0.28)); d.addColorStop(1, tone(c, -0.62)); g.fillStyle = d; g.fillRect(x, 34, 20.8, H - 34); }
  for (const s of [0, 1]) {   // 左右に束ねた幕
    g.save();
    if (s) { g.translate(W, 0); g.scale(-1, 1); }
    const d = g.createLinearGradient(14, 0, 118, 0);
    for (let k = 0; k <= 6; k++) d.addColorStop(k / 6, tone(c, k % 2 ? -0.24 : 0.2));
    g.fillStyle = d;
    g.beginPath(); g.moveTo(14, 20); g.lineTo(128, 20); g.quadraticCurveTo(118, 140, 52, 206); g.lineTo(26, 206); g.quadraticCurveTo(12, 120, 14, 20); g.fill();
    g.beginPath(); g.moveTo(26, 214); g.lineTo(52, 214); g.quadraticCurveTo(86, 300, 78, H); g.lineTo(12, H); g.quadraticCurveTo(8, 300, 26, 214); g.fill();
    g.strokeStyle = tone(L.gold, -0.1); g.lineWidth = 3; g.beginPath(); g.moveTo(128, 20); g.quadraticCurveTo(118, 140, 52, 206); g.stroke();
    g.fillStyle = L.gold; g.beginPath(); g.ellipse(39, 210, 17, 7, 0, 0, TAU); g.fill();
    for (let k = 0; k < 4; k++) g.fillRect(30 + k * 5, 214, 2.6, 24);
    g.restore();
  }
  for (let k = 0; k < 4; k++) {   // 上の飾り幕と、金のふさ
    const x = 22 + k * 85, w = 85, d = g.createLinearGradient(0, 20, 0, 84);
    d.addColorStop(0, tone(c, 0.28)); d.addColorStop(1, tone(c, -0.2));
    g.fillStyle = d; g.beginPath(); g.moveTo(x, 18); g.lineTo(x + w, 18); g.quadraticCurveTo(x + w / 2, 122, x, 18); g.fill();
    g.strokeStyle = L.gold; g.lineWidth = 4; g.beginPath(); g.moveTo(x, 20); g.quadraticCurveTo(x + w / 2, 122, x + w, 20); g.stroke();
    g.fillStyle = tone(L.gold, 0.2); heartPath(g, x + w / 2, 78, 8); g.fill();
  }
  const bar = g.createLinearGradient(0, 6, 0, 26); bar.addColorStop(0, tone(L.gold, 0.5)); bar.addColorStop(1, tone(L.gold, -0.35));
  g.fillStyle = bar; g.fillRect(8, 8, W - 16, 18);
  for (const x of [14, W - 14]) { g.fillStyle = tone(L.gold, 0.2); g.beginPath(); g.arc(x, 12, 11, 0, TAU); g.fill(); }
});
/** うしろ：薔薇のアーチ（葉のかたまりと、大きな薔薇） */
const archArt = () => art('thronearch', 384, 400, (g) => {
  const at = (u) => { const a = Math.PI * (1 + u), k = u * 3.2; return k < 0.9 ? { x: 44, y: 400 - 232 * (k / 0.9) } : k > 2.3 ? { x: 340, y: 168 + 232 * ((k - 2.3) / 0.9) } : { x: 192 - 148 * Math.cos(Math.PI * (k - 0.9) / 1.4), y: 168 - 124 * Math.sin(Math.PI * (k - 0.9) / 1.4) + a * 0 }; };
  g.strokeStyle = '#7c5a44'; g.lineWidth = 12; g.lineJoin = 'round'; g.beginPath(); for (let k = 0; k <= 60; k++) { const p = at(k / 60); if (k) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); } g.stroke();
  for (let k = 0; k < 420; k++) {
    const p = at(tileHash(k, 1, 9811)), r = 25 * Math.sqrt(tileHash(k, 2, 9812)), a = tileHash(k, 3, 9813) * TAU;
    g.fillStyle = ['#2c5f30', '#3f7d3a', '#5c9c48', '#86bf62'][Math.min(3, Math.floor(k / 420 * 2.4 + tileHash(k, 4, 9814) * 1.8))];
    g.beginPath(); g.ellipse(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 9, 4.6, a * 3, 0, TAU); g.fill();
  }
  for (let k = 0; k < 34; k++) {
    const p = at((k + 0.5) / 34), x = p.x + (tileHash(k, 5, 9815) - 0.5) * 30, y = p.y + (tileHash(k, 6, 9816) - 0.5) * 26, r = 9 + 6 * tileHash(k, 7, 9817), c = ['#ff8fc0', '#ffd4e6', '#e8508e'][k % 3];
    g.fillStyle = tone(c, -0.3); g.beginPath(); g.arc(x + 1.5, y + 2, r, 0, TAU); g.fill();
    g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.strokeStyle = tone(c, -0.32); g.lineWidth = 1.8;
    for (let q = 0; q < 3; q++) { g.beginPath(); g.arc(x, y, r * (0.72 - q * 0.24), q * 2, q * 2 + 4.2); g.stroke(); }
  }
});
/** 小さな炎（ろうそく） */
const flameArt = () => art('throneflame', 16, 28, (g) => { const r = g.createLinearGradient(0, 2, 0, 27); r.addColorStop(0, 'rgba(255,190,110,0.9)'); r.addColorStop(0.5, '#fff0c0'); r.addColorStop(1, '#ffb070'); g.fillStyle = r; g.beginPath(); g.moveTo(8, 1); g.quadraticCurveTo(15, 15, 12, 22); g.quadraticCurveTo(8, 29, 4, 22); g.quadraticCurveTo(1, 15, 8, 1); g.fill(); });

const lookOf = (map) => LOOKS[map.stageId] ?? LOOKS.brothel;

/** その行の玉座（壁のあと・キャラの前） */
export function drawThroneRow(F, y) {
  const { map, T, camX, camYt, time } = F, S = map.throne;
  if (!S || S.y !== y || !glSceneActive()) return;
  const i = y * map.w + S.x;
  if (!map.explored[i] || F.under) return;
  const id = map.stageId, L = lookOf(map), t = map.visible[i] ? 1 : 0.55, K = { alpha: F.farCut(y), tint: [t, t, t] };
  if (K.alpha <= 0.02) return;
  const cx = (S.x + 0.5) * T - camX, y0 = y * T - camYt, G = (dx, dy, h) => persp.ground(cx + dx, y0 + dy, h);
  if (G(0, T, 0).z <= 24) return;
  const col = (k = 1) => [t * k, t * k, t * k, K.alpha];
  const plane = (img, w, dy, h0, h1, k = 1) => glQuad(img, G(-w, dy, h1), G(w, dy, h1), G(w, dy, h0), G(-w, dy, h0), 0, 0, img.width, img.height, [col(k), col(k), col(k * 0.8), col(k * 0.8)]);
  const box = (dx, dy, hw, hd, h0, h1, c, o) => prismGL(persp, { x: cx + dx, y: y0 + dy, h: h0 }, { x: cx + dx, y: y0 + dy, h: h1 }, hw, hd, c, o, K);
  const flat = (x0, x1, a, b, h, c) => { const [r, gg, bb] = hex(c).map((v) => (v / 255) * t); glQuad(null, G(x0, a, h), G(x1, a, h), G(x1, b, h), G(x0, b, h), 0, 0, 0, 0, [r, gg, bb, K.alpha]); };
  const riser = (x0, x1, dy, h1, h0, c) => { const [r, gg, bb] = hex(c).map((v) => (v / 255) * t * 0.76); glQuad(null, G(x0, dy, h1), G(x1, dy, h1), G(x1, dy, h0), G(x0, dy, h0), 0, 0, 0, 0, [r, gg, bb, K.alpha]); };
  F.glFlush?.();
  glFx(y, 1, F.farFog(y));
  plane(L.drape ? drapeArt(id, L) : archArt(), 92, 6, 0, L.drape ? 190 : 184);
  // 台：2 段。ふちは明るい帯、まん中は、じゅうたん
  box(0, 33, 90, 29, 0, 9, L.stone); riser(-90, 90, 62.2, 9, 6.6, L.edge);
  box(0, 28, 64, 21, 9, 19, L.stone); riser(-64, 64, 49.2, 19, 16.6, L.edge);
  flat(-20, 20, 8, 49, 19.3, L.carpet); riser(-20, 20, 49.4, 19.3, 9.2, L.carpet); flat(-20, 20, 49, 62, 9.3, L.carpet); riser(-20, 20, 62.4, 9.3, 0, L.carpet);
  // 椅子
  box(0, 15, 33, 3, 19, 104, tone(L.gold, -0.4).replace('rgb', 'rgba').replace(')', ',1)'));
  plane(backArt(id, L), 40, 18.4, 19, 150);
  for (const s of [-1, 1]) box(s * 27, 41, 3, 3, 19, 40, L.gold);
  box(0, 30, 27, 12, 24, 40, L.gold);
  box(0, 31, 24, 11, 40, 49, L.cloth, { capK: 1.3 });
  for (const s of [-1, 1]) { box(s * 29, 41, 3.4, 3.4, 40, 60, L.gold); box(s * 29, 31, 4.6, 13, 60, 65, L.gold, { capK: 1.3 }); }
  // 左右の灯り：燭台（屋敷・城）／花の玉灯り（庭園）
  for (const s of [-1, 1]) {
    const dx = s * 78, h0 = 9;
    box(dx, 46, 6, 6, h0, h0 + 4, L.gold); box(dx, 46, 1.8, 1.8, h0 + 4, h0 + 74, L.gold);
    const heads = L.drape ? [[-12, 74], [0, 84], [12, 74]] : [[0, 80]];
    if (L.drape) box(dx, 46, 14, 1.4, h0 + 66, h0 + 69, L.gold);
    heads.forEach(([ox, h], n) => {
      const sw = 1 + 0.06 * Math.sin(time * 1.7 + s + n * 2.1), top = h0 + h;
      if (L.drape) { box(dx + ox, 46, 2.4, 2.4, h0 + 69, top, '#f6ecdc'); const q = G(dx + ox, 46, top), w = 4.4 * q.s, hh = 15 * q.s * sw, lean = Math.sin(time * 1.3 + n + s) * 1.3 * q.s; glQuad(flameArt(), { x: q.x - w + lean, y: q.y - hh }, { x: q.x + w + lean, y: q.y - hh }, { x: q.x + w, y: q.y }, { x: q.x - w, y: q.y }, 0, 0, 16, 28, [1, 1, 1, K.alpha]); }
      const q = G(dx + ox, 46, top + (L.drape ? 7 : 0)), r = (L.drape ? 26 : 44) * q.s * sw;
      if (!L.drape) box(dx, 46, 7, 7, top - 7, top + 7, '#ffe4f0', { ao: 0.95 });
      glQuad(glowArt(L.lamp), { x: q.x - r, y: q.y - r }, { x: q.x + r, y: q.y - r }, { x: q.x + r, y: q.y + r }, { x: q.x - r, y: q.y + r }, 0, 0, 64, 64, [1, 1, 1, 0.55 * K.alpha * t], 'add');
    });
  }
  glFx();
}
/** 玉座の灯りを、光の一覧へ（view/lights.js） */
export function throneLights(map, { T, at, k, time, out }) {
  const S = map.throne;
  if (!S || !map.explored[S.y * map.w + S.x]) return;
  const m = map.visible[S.y * map.w + S.x] ? 1 : 0.6, { lamp } = lookOf(map), w = 1 + 0.04 * Math.sin(time * 1.5);
  for (const s of [-1, 1]) {
    const f = at((S.x + 0.5) * T + s * 78, (S.y + 0.8) * T), h = at((S.x + 0.5) * T + s * 78, (S.y + 0.7) * T, 92);
    out.push({ x: f.x, y: f.y, r: T * 2.1 * f.s * k * w, ry: T * 1.1 * f.s * k * w, i: 0.8 * m, col: lamp, glow: 0.12 * m });
    out.push({ x: h.x, y: h.y, r: T * 1.5 * h.s * k * w, i: 0.75 * m, col: lamp, glow: 0.14 * m });
  }
}
