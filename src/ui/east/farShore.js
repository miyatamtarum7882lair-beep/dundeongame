// File: src/ui/east/farShore.js
// 湖のほとりの、向こう岸の小さな灯り（2026-12-31）：宵から、遠い山のすそに、宿場の灯りが 7 つほど。水に、短い光の筋がのびる
//   歩いて行けそうな岸や桟橋は描かない（入れない所を、入れそうに見せない）。数は data/atmosphere.js の farLights
//   場所は、遠くの景色（ui/atmosphere.js の drawSky）といっしょに動く。描くのは、地平のもやのあと（drawHaze の終わり）：もやの下に描くと、紫の点にしか見えなかった
import { artCache } from '../drawKit.js';
import { tileHash } from '../mapRealism.js';

const art = artCache(1);
const WARM = '255,206,136', PINK = '255,164,196';
const glow = (rgb) => art(`farlight:${rgb}`, 24, 24, (g) => {
  const gr = g.createRadialGradient(12, 12, 0, 12, 12, 12);
  gr.addColorStop(0, `rgba(${rgb},0.9)`); gr.addColorStop(0.16, `rgba(${rgb},0.5)`); gr.addColorStop(0.4, `rgba(${rgb},0.14)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 24, 24);
});
let at = null;
const spots = [];   // いまのコマの灯り（光の場へ渡す）
/** このコマの、遠くの景色の置き方。hz 地平の高さ・wide 絵がくり返す幅・shift いまのずれ */
export const farShoreAt = (A, lw, hz, wide, shift, time) => { at = { A, lw, hz, wide, shift, time }; };
export function farShoreLights(g, A) {
  spots.length = 0;
  if (!at || at.A !== A || !A.stars) return;   // 日のある階では、まだ灯っていない
  const { lw, hz, wide, shift, time } = at, k0 = Math.min(1, A.stars * 1.7);
  at = null;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < A.farLights; k++) {
    const x0 = (0.12 + 0.36 * Math.floor(k / 3) + 0.022 * (k % 3) + 0.016 * tileHash(k, 1, 9941)) * wide, y = hz - 30 - Math.round(5 * tileHash(k, 2, 9941)), col = k % 4 === 2 ? PINK : WARM, im = glow(col), r = 7 + 3 * tileHash(k, 3, 9941);
    for (let x = (((x0 - shift) % wide) + wide) % wide; x < lw + 12; x += wide) {
      g.globalAlpha = 0.85 * k0;
      g.drawImage(im, x - r, y - r, r * 2, r * 2);
      g.fillStyle = `rgb(${col})`;
      g.fillRect(Math.round(x) - 1, y - 1, 2, 2);
      spots.push({ x, y, r, k: k0 * (0.6 + 0.4 * tileHash(k, 4, 9941)), col });
      for (let q = 0; q < 4; q++) {   // 水にのびる筋：切れて、ゆっくりずれる
        g.globalAlpha = (0.4 - 0.09 * q) * k0;
        g.fillRect(Math.round(x + Math.sin(time * 0.9 + k + q * 1.6) * (0.6 + 0.5 * q)) - 1, hz - 25 + q * 5, 2, 3);
      }
    }
  }
  g.restore();
}
/** 光の場へ：夜の青を掛けられて紫の点に見えないように、小さく暖かく照らす（ui/east/lights.js） */
export const farShoreGlow = (out) => { for (const q of spots) out.push({ x: q.x, y: q.y, r: q.r * 1.15, i: 0.9 * q.k, col: q.col, glow: 0.42 * q.k }); };
