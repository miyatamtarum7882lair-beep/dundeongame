// File: src/ui/fireplace3d.js
// 暖炉（2026-12-31）：大食堂と酒場の、北の壁。大理石（酒場は石）の枠・たなの上の置き時計とろうそく・薪の火と、床に広がる火の明かり
//   場所は dungeon/hearths.js（map.hearths）。火のゆれは、ゆっくり（またたきに見えないように、明るさの変化は 1 割まで）
import { glQuad, glFx, glSceneActive } from './glScene.js';
import { persp } from './perspective.js';
import { art } from './dungeonRealism.js';
import { prismGL } from './relief/bars.js';
import { glowArt } from './relief/columnArt.js';
import { tileHash } from './mapRealism.js';
import { heartPath } from './voidScenery.js';

/** 作り：屋敷は白い大理石と金、ほかは、すすけた石 */
const LOOKS = {
  mansion: { stone: '#e6d6de', dark: '#b8a2b0', line: '#d9b45a', breast: '#7a4a5e', clock: true },
  tavern: { stone: '#9a8a7c', dark: '#6e6056', line: '#7a5a38', breast: '#6a5a50', clock: false },
  castle: { stone: '#7a5a78', dark: '#4e3650', line: '#ffd36b', breast: '#3c2238', clock: true }
};
const lookOf = (map) => (map.stageId === 'mansion' ? LOOKS.mansion : map.castleLook ? LOOKS.castle : LOOKS.tavern);

/** 火床：奥のれんが・灰・薪 */
const boxArtOf = () => art('hearthbox', 120, 124, (g) => {
  g.fillStyle = '#1a0c0a'; g.fillRect(0, 0, 120, 124);
  for (let r = 0; r < 12; r++) for (let k = -1; k < 6; k++) {
    const v = tileHash(r, k, 9821);
    g.fillStyle = `rgb(${46 + 26 * v},${22 + 12 * v},${18 + 8 * v})`;
    g.fillRect(k * 24 + (r % 2) * 12 + 1, r * 9 + 1, 22, 7);
  }
  const sh = g.createLinearGradient(0, 0, 0, 124);   // 上は、すすで黒い。下は、火の照り返し
  sh.addColorStop(0, 'rgba(6,2,4,0.86)'); sh.addColorStop(0.55, 'rgba(20,6,4,0.3)'); sh.addColorStop(1, 'rgba(255,120,50,0.4)');
  g.fillStyle = sh; g.fillRect(0, 0, 120, 124);
  g.fillStyle = '#3a302e'; g.beginPath(); g.ellipse(60, 122, 52, 9, 0, 0, Math.PI * 2); g.fill();
  for (const [x, y, a, l] of [[60, 112, 0.08, 74], [48, 104, -0.3, 58], [74, 103, 0.34, 56]]) {   // 薪
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = '#4a2a18'; g.fillRect(-l / 2, -6, l, 11);
    g.fillStyle = 'rgba(255,140,60,0.7)'; g.fillRect(-l / 2 + 4, 2, l - 8, 2.4);
    g.fillStyle = '#c89a66'; g.beginPath(); g.ellipse(l / 2, -0.5, 3, 5.5, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }
});
/** ほのお 1 枚（上へ細くなる） */
export const flameArt = (n) => art(`hearthflame:${n}`, 64, 96, (g) => {
  const lick = (w, h, x, stops) => {
    const gr = g.createLinearGradient(0, 96, 0, 96 - h);
    stops.forEach((c, k) => gr.addColorStop(k / (stops.length - 1), c));
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(x - w, 96); g.bezierCurveTo(x - w * 1.25, 96 - h * 0.42, x - w * 0.3, 96 - h * 0.56, x + (n - 1) * 5, 96 - h); g.bezierCurveTo(x + w * 0.5, 96 - h * 0.6, x + w * 1.3, 96 - h * 0.4, x + w, 96); g.closePath(); g.fill();
  };
  lick(27, 92, 32, ['rgba(255,150,60,0.95)', 'rgba(255,96,60,0.72)', 'rgba(255,70,90,0)']);
  lick(17, 66, 31, ['rgba(255,226,140,1)', 'rgba(255,190,90,0.9)', 'rgba(255,140,60,0)']);
  lick(8, 38, 33, ['rgba(255,255,236,1)', 'rgba(255,246,190,0.95)', 'rgba(255,220,130,0)']);
});
/** 置き時計（たなの上） */
const clockArt = () => art('hearthclock', 48, 52, (g) => {
  g.fillStyle = '#6a3a24'; g.beginPath(); g.moveTo(4, 52); g.lineTo(4, 26); g.quadraticCurveTo(6, 4, 24, 3); g.quadraticCurveTo(42, 4, 44, 26); g.lineTo(44, 52); g.closePath(); g.fill();
  g.strokeStyle = '#d9b45a'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#d9b45a'; g.beginPath(); g.arc(24, 24, 14, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fbf2e0'; g.beginPath(); g.arc(24, 24, 11.6, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#3a2416'; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.fillRect(24 + Math.cos(a) * 9.4 - 0.8, 24 + Math.sin(a) * 9.4 - 0.8, 1.6, 1.6); }
  g.fillStyle = '#ff6fae'; heartPath(g, 24, 46, 3.6); g.fill();
});
/** 壁の額：ハートの紋（たなの上の、壁の飾り） */
const crestArt = () => art('hearthcrest', 64, 56, (g) => {
  g.fillStyle = '#d9b45a'; g.beginPath(); g.ellipse(32, 28, 30, 26, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#5a1c36'; g.beginPath(); g.ellipse(32, 28, 25, 21, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ff7ab8'; heartPath(g, 32, 28, 12); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(27, 22, 4, 2.6, -0.6, 0, Math.PI * 2); g.fill();
});

const tone = (hex, k) => { const n = parseInt(hex.slice(1), 16); return `rgb(${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(Math.max(0, Math.min(255, v * k)))).join(',')})`; };
const swayOf = (time, h) => 1 + 0.05 * Math.sin(time * 1.9 + h.x) + 0.035 * Math.sin(time * 3.1 + h.y * 2);

/** その行の暖炉（壁のあと・キャラの前） */
export function drawHearthRow(F, y) {
  const { map, T, camX, camYt, time } = F;
  if (!map.hearths?.length || F.under || !glSceneActive()) return;
  for (const h of map.hearths) {
    const i = h.y * map.w + h.x;
    if (h.y !== y || !map.explored[i]) continue;
    const a = F.wallA(i);
    if (a <= 0.02) continue;
    const t = map.visible[i] ? 1 : 0.5, L = lookOf(map), K = { alpha: a, tint: [t, t, t] };
    const cx = (h.x + 0.5) * T - camX, y0 = (y + 1) * T - camYt, G = (dx, dy, hh) => persp.ground(cx + dx, y0 + dy, hh);
    if (G(0, 20, 0).z <= 24) continue;
    F.glFlush?.();
    F.fxWall(i, y);
    const col = (k, al = 1) => [t * k, t * k, t * k, a * al];
    const plane = (img, x0, x1, dy, h0, h1, c0 = col(1), c1 = c0, blend) => glQuad(img, G(x0, dy, h1), G(x1, dy, h1), G(x1, dy, h0), G(x0, dy, h0), 0, 0, img.width, img.height, [c0, c0, c1, c1], blend);
    const box = (dx, dy, hw, hd, h0, h1, c, o) => prismGL(persp, { x: cx + dx, y: y0 + dy, h: h0 }, { x: cx + dx, y: y0 + dy, h: h1 }, hw, hd, c, o, K);
    // 煙突の張り出し・火床・炉台
    box(0, 4, 36, 4, 90, F.wallHs - 8, L.breast, { ao: 0.8 });
    plane(crestArt(), -20, 20, 8.6, 116, 152);
    plane(boxArtOf(), -30, 30, 2.4, 0, 62);
    box(0, 22, 50, 11, 0, 5, L.dark);
    // 火：3 枚が、別々にゆれる
    const w = swayOf(time, h);
    [[-13, 0, 0.74], [12, 2, 0.8], [0, 1, 1]].forEach(([dx, n, s], k) => {
      const hh = (44 + 5 * Math.sin(time * (1.7 + 0.4 * k) + k * 2.2)) * s, lean = 3 * Math.sin(time * (1.1 + 0.3 * k) + k * 1.7), im = flameArt(n), hw = 14 * s;
      const c = [1, 1, 1, a * (t > 0.9 ? 0.95 : 0.6)];
      glQuad(im, G(dx - hw + lean, 6, 7 + hh), G(dx + hw + lean, 6, 7 + hh), G(dx + hw, 6, 7), G(dx - hw, 6, 7), 0, 0, im.width, im.height, c);
    });
    // 枠：左右の柱・横木・たな
    for (const s of [-1, 1]) { box(s * 37, 7, 8, 7, 0, 66, L.stone); box(s * 37, 8, 9.5, 8.5, 0, 9, L.dark); box(s * 37, 8, 9, 8, 58, 64, L.line); }
    box(0, 7, 45, 7, 64, 82, L.stone);
    box(0, 9, 54, 10, 82, 89, tone(L.stone, 1.05), { capK: 1.2 });
    box(0, 14.2, 45, 0.6, 77, 79.4, L.line);
    // たなの上：置き時計・ろうそく
    if (L.clock) plane(clockArt(), -11, 11, 13, 89, 113); else box(0, 10, 9, 5, 89, 103, '#7a5030');
    for (const s of [-1, 1]) {
      box(s * 40, 10, 4.4, 4.4, 89, 91.4, L.line); box(s * 40, 10, 2.2, 2.2, 91.4, 104, '#f6ecdc');
      const f = G(s * 40, 10, 105), fw = 3.4 * f.s, fh = 12 * f.s * (1 + 0.08 * Math.sin(time * 1.8 + s)), im = flameArt(1), ox = Math.sin(time * 1.2 + s * 2) * 1.1 * f.s;
      glQuad(im, { x: f.x - fw + ox, y: f.y - fh }, { x: f.x + fw + ox, y: f.y - fh }, { x: f.x + fw, y: f.y }, { x: f.x - fw, y: f.y }, 0, 0, im.width, im.height, [1, 1, 1, a]);
    }
    // 火のにじみ
    const q = G(0, 10, 28), r = 62 * q.s * w, im = glowArt('255,150,80');
    glQuad(im, { x: q.x - r, y: q.y - r * 0.8 }, { x: q.x + r, y: q.y - r * 0.8 }, { x: q.x + r, y: q.y + r * 0.8 }, { x: q.x - r, y: q.y + r * 0.8 }, 0, 0, 64, 64, [1, 1, 1, 0.5 * a * t], 'add');
    glFx();
  }
}

/** 暖炉の明かりを、光の一覧へ（view/lights.js）：床へ手前にのびる光・まわりの壁 */
export function hearthLights(map, { T, xa, xb, ya, yb, at, k, time, out }) {
  for (const h of map.hearths ?? []) {
    if (h.x < xa - 3 || h.x > xb + 3 || h.y < ya - 3 || h.y > yb + 1) continue;
    const i = h.y * map.w + h.x;
    if (!map.explored[i]) continue;
    const m = map.visible[i] ? 1 : 0.6, w = swayOf(time, h);
    const f = at((h.x + 0.5) * T, (h.y + 2) * T), g = at((h.x + 0.5) * T, (h.y + 1) * T, 44);
    out.push({ x: f.x, y: f.y, r: T * 3.4 * f.s * k * w, ry: T * 2 * f.s * k * w, i: 1 * m, col: '255,150,84', glow: 0.15 * m });
    out.push({ x: g.x, y: g.y, r: T * 1.8 * g.s * k * w, i: 0.9 * m, col: '255,170,100', glow: 0.16 * m });
  }
}
