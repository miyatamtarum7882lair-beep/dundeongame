// File: src/ui/arcade/roofTop.js
// アーケード通りの、店の屋根の上（真上から。2026-12-31）：灰桃色の防水の床に、板の継ぎ目・天窓・点検の板・水のあと
//   背のある物（給水塔・室外機・看板）は、立体で ui/voidStage3.js の c_roof_arcade に置く（真上からの絵だと、平らな輪に見えた）
import { hash } from '../cellHash.js';
import { fade } from '../relief/paintKit.js';
import { streetBuildingAt } from '../street3d.js';

const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

export function drawArcadeRoof(g, T, x, y, unseen, map) {
  const px = x * T, py = y * T, k = hash(x, y, 141);
  box(g, ['#57506a', '#524b65', '#5c546f'][Math.floor(hash(x >> 1, y >> 1, 142) * 3)], px, py, T, T);
  for (let n = 0; n < 7; n++) box(g, n % 2 ? 'rgba(255,240,255,0.05)' : 'rgba(20,8,34,0.14)', px + hash(x, n, 143) * (T - 14), py + hash(y, n, 144) * (T - 6), 8 + 6 * hash(n, x, 145), 2.4);
  if (y % 2 === 0) { box(g, 'rgba(20,8,34,0.4)', px, py, T, 1.6); box(g, 'rgba(255,240,255,0.1)', px, py + 1.6, T, 1); }
  if (x % 3 === 0) { box(g, 'rgba(20,8,34,0.34)', px, py, 1.6, T); box(g, 'rgba(255,240,255,0.08)', px + 1.6, py, 1, T); }
  const open = (dx, dy) => !streetBuildingAt(map, x + dx, y + dy);
  if (k < 0.12) {   // 天窓：下の店の灯り
    box(g, 'rgba(16,6,28,0.45)', px + 13, py + 15, T - 22, T - 26); box(g, '#8d85a4', px + 10, py + 11, T - 20, T - 24);
    const gr = g.createLinearGradient(px, py + 14, px, py + T - 18); gr.addColorStop(0, '#fff0c8'); gr.addColorStop(1, '#ffb68a');
    g.globalAlpha = unseen ? 0.35 : 0.9; g.fillStyle = gr; g.fillRect(px + 13, py + 14, T - 26, T - 30); g.globalAlpha = 1;
    box(g, '#6d6586', px + T / 2 - 1, py + 14, 2, T - 30); box(g, '#6d6586', px + 13, py + T / 2 - 4, T - 26, 2);
  } else if (k < 0.2) {   // 点検の板
    box(g, 'rgba(16,6,28,0.4)', px + 19, py + 21, 28, 28); box(g, '#7b738f', px + 17, py + 18, 28, 28); box(g, 'rgba(255,255,255,0.24)', px + 17, py + 18, 28, 1.6); for (let n = 0; n < 4; n++) box(g, 'rgba(20,8,34,0.28)', px + 20, py + 23 + n * 6, 22, 1.4); box(g, '#3a3250', px + 38, py + 30, 4, 7);
  } else if (k < 0.27) { g.fillStyle = 'rgba(150,170,214,0.16)'; g.beginPath(); g.ellipse(px + T * 0.5, py + T * 0.54, 20, 12, 0.3, 0, 7); g.fill(); g.strokeStyle = 'rgba(214,224,255,0.16)'; g.lineWidth = 1; g.beginPath(); g.ellipse(px + T * 0.46, py + T * 0.5, 12, 6, 0.3, 3.4, 5.6); g.stroke(); }   // 水のあと
  if (open(0, -1)) fade(g, px, py, T, 16, 'rgba(16,6,28,0.42)', 'rgba(16,6,28,0)');
  if (open(-1, 0)) { const gr = g.createLinearGradient(px, 0, px + 14, 0); gr.addColorStop(0, 'rgba(16,6,28,0.4)'); gr.addColorStop(1, 'rgba(16,6,28,0)'); g.fillStyle = gr; g.fillRect(px, py, 14, T); }
  if (unseen) { g.fillStyle = 'rgba(4, 0, 10, 0.45)'; g.fillRect(px, py, T, T); }
}
