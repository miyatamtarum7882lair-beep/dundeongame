// File: src/ui/bed3d.js
// 客室の低いベッド（2026-12-31）：木の枠・敷布・枕・桃色のキルトの掛け布団・ハートの頭板。GPU の面でためる
//   前は、床に貼った白と桃色の四角で、紙が落ちているように見えた。横になれる床のマスなので、低くする（立っても、足が隠れない）
import { glQuad, glFx, glSceneActive } from './glScene.js';
import { art } from './dungeonRealism.js';
import { boxArt } from './relief/shapes.js';
import { footShade } from './relief/columnArt.js';
import { heartPath } from './voidScenery.js';

/** 色：maid 屋敷の客室・rose 城の寝室（深紅と金）・wine 嬌声の寝所（紫の、乱れた寝床）。quilt 掛け布団の上と下・line 縫い目・fold 折り返し・side 横・frame 木の枠・head 頭板・pad 頭板の布 */
const LOOKS = {
  maid: { sheet: '#fff6fa', quilt: ['#ffb6d6', '#f088b8'], line: 'rgba(190,60,120,0.4)', fold: '#ffe4f0', side: ['#f0a0c4', '#d888ae'], frame: ['#7a4630', '#5e3424'], pad: '#c85a90', heart: '#ffd0e6' },
  rose: { sheet: '#fff0f4', quilt: ['#d8447c', '#a4245a'], line: 'rgba(255,196,110,0.5)', fold: '#ffd6e6', side: ['#b02c62', '#8a1e4c'], frame: ['#3e2030', '#2c1622'], pad: '#8a1c46', heart: '#ffd36b' },
  wine: { sheet: '#f6e8f6', quilt: ['#9a4ab4', '#6a2a86'], line: 'rgba(255,170,220,0.4)', fold: '#e8c8f0', side: ['#7c3696', '#5a2470'], frame: ['#34203c', '#24162a'], pad: '#6a2464', heart: '#ff9fd0' }
};
/** 上から見た寝具：白い敷布と、ひし形のキルト */
const quiltArt = (id, L) => art(`lowbed:quilt:${id}`, 112, 112, (g) => {
  g.fillStyle = L.sheet; g.fillRect(0, 0, 112, 112);
  const gr = g.createLinearGradient(0, 38, 0, 112);
  gr.addColorStop(0, L.quilt[0]); gr.addColorStop(1, L.quilt[1]);
  g.fillStyle = gr; g.fillRect(0, 38, 112, 74);
  g.strokeStyle = L.line; g.lineWidth = 1.4;
  for (let k = -112; k < 224; k += 22) { g.beginPath(); g.moveTo(k, 112); g.lineTo(k + 74, 38); g.stroke(); g.beginPath(); g.moveTo(k, 38); g.lineTo(k + 74, 112); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,0.75)';
  for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) { heartPath(g, k * 22 + (r % 2) * 11 + 4, 48 + r * 19, 2.6); g.fill(); }
  g.fillStyle = L.fold; g.fillRect(0, 34, 112, 8);   // 折り返し
  g.fillStyle = 'rgba(150,60,110,0.25)'; g.fillRect(0, 42, 112, 2);
});
const headArt = (id, L) => art(`lowbed:head:${id}`, 112, 72, (g) => {
  g.fillStyle = L.frame[0]; g.beginPath(); g.moveTo(0, 72); g.lineTo(0, 26); g.quadraticCurveTo(20, 20, 34, 12); g.quadraticCurveTo(56, -6, 78, 12); g.quadraticCurveTo(92, 20, 112, 26); g.lineTo(112, 72); g.closePath(); g.fill();
  g.strokeStyle = '#d9b45a'; g.lineWidth = 3; g.stroke();
  g.fillStyle = L.pad; g.beginPath(); g.moveTo(10, 72); g.lineTo(10, 34); g.quadraticCurveTo(56, 4, 102, 34); g.lineTo(102, 72); g.closePath(); g.fill();
  g.fillStyle = L.heart; heartPath(g, 56, 38, 9); g.fill();
});
/** めくれた掛け布（乱れた寝床の、しわ） */
const rumpleArt = (id, L) => art(`lowbed:rumple:${id}`, 96, 56, (g) => {
  g.fillStyle = L.quilt[0]; g.beginPath(); g.moveTo(4, 30); g.bezierCurveTo(10, 2, 40, 10, 52, 4); g.bezierCurveTo(76, -2, 96, 18, 90, 34); g.bezierCurveTo(84, 56, 58, 46, 44, 52); g.bezierCurveTo(20, 58, 0, 50, 4, 30); g.fill();
  g.strokeStyle = L.fold; g.lineWidth = 2.4; g.lineCap = 'round';
  for (const [a, b, c, d, e, f] of [[12, 32, 30, 14, 52, 16], [22, 44, 42, 24, 70, 28], [48, 44, 62, 34, 82, 36]]) { g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(c, d, e, f); g.stroke(); }
  g.strokeStyle = 'rgba(30,0,40,0.35)'; g.lineWidth = 2;
  for (const [a, b, c, d, e, f] of [[14, 37, 32, 20, 54, 21], [26, 48, 46, 30, 72, 33]]) { g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(c, d, e, f); g.stroke(); }
});

/** x0, y0：マスの左上（ワールド − カメラ） */
export function drawLowBedGL(P, x0, y0, T, y, { alpha = 1, dim = false, look = 'maid', messy = false } = {}) {
  if (!glSceneActive() || P.ground(x0, y0 + T, 0).z <= 24) return false;
  const t = dim ? 0.5 : 1, K = { alpha, tint: [t, t, t] }, G = (dx, dy, h) => P.ground(x0 + dx, y0 + dy, h), c = [t, t, t, alpha];
  const sh = footShade();
  glQuad(sh, G(-6, -4, 0.4), G(T + 6, -4, 0.4), G(T + 6, T + 6, 0.4), G(-6, T + 6, 0.4), 0, 0, sh.width, sh.height, [1, 1, 1, alpha * 0.8]);
  const L = LOOKS[look] ?? LOOKS.maid, hd = headArt(look, L);
  glQuad(hd, G(3, 5, 40), G(T - 3, 5, 40), G(T - 3, 5, 0), G(3, 5, 0), 0, 0, hd.width, hd.height, c);
  boxArt(P, x0 + 4, y0 + 6, x0 + T - 4, y0 + T - 4, 0, 7, { top: null, front: L.frame[0], side: L.frame[1] }, K);
  boxArt(P, x0 + 5, y0 + 7, x0 + T - 5, y0 + T - 5, 7, 13, { top: quiltArt(look, L), front: L.side[0], side: L.side[1] }, K);
  boxArt(P, x0 + 13, y0 + 9, x0 + T - 13, y0 + 21, 13, 17, { top: '#ffffff', front: '#f4e2ec', side: '#e2ccd8' }, K);
  if (messy) { const r = rumpleArt(look, L); glQuad(r, G(12, 27, 16), G(T - 9, 25, 14), G(T - 7, T - 10, 14), G(14, T - 6, 13.4), 0, 0, r.width, r.height, c); }   // めくれた掛け布
  glFx();
  void y;
  return true;
}
