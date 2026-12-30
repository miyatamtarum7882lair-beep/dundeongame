// File: src/ui/realism/mirrorRoom.js
// 魔鏡のガラスに映る部屋（2026-12-31）。前は、うす紫に光る 1 枚の板で、明るい空の見える窓に見えた。
//   映るのは、向かいの壁・柱・戸口・灯り・床。部屋より暗く描くので、窓とまちがえない。
//   主人公が動くと、中の絵が少しだけずれる（奥ゆきが出る）。人は、この上に ui/realism/mirrors.js が描く
import { art } from '../dungeonRealism.js';
import { tileHash } from '../mapRealism.js';

const W = 128, H = 128, KINDS = 4;   // 絵の大きさ（鏡の幅は、この半分。残りは、ずらすための余白）・部屋の種類
const roomArt = (v) => art(`mirrorRoom:${v}`, W, H, (g) => {
  const r = (k) => tileHash(v * 7 + k, 3, 9811), FY = 82;
  const wall = g.createLinearGradient(0, 0, 0, FY);
  wall.addColorStop(0, '#1e1533'); wall.addColorStop(0.6, '#40356a'); wall.addColorStop(1, '#54487e');
  g.fillStyle = wall; g.fillRect(0, 0, W, FY);
  g.fillStyle = 'rgba(10,4,22,0.3)';   // 石積みの目地
  for (let y = 10, k = 0; y < FY; y += 9, k++) { g.fillRect(0, y, W, 1); for (let x = (k % 2) * 9; x < W; x += 18) g.fillRect(x, y, 1, 9); }
  const floor = g.createLinearGradient(0, FY, 0, H);
  floor.addColorStop(0, '#30264c'); floor.addColorStop(1, '#4a3e6e');
  g.fillStyle = floor; g.fillRect(0, FY, W, H - FY);
  g.strokeStyle = 'rgba(12,5,26,0.45)'; g.lineWidth = 1;   // 奥へすぼまる床の目地
  g.beginPath();
  for (let k = -7; k <= 7; k++) { g.moveTo(W / 2 + k * 9, FY); g.lineTo(W / 2 + k * 24, H); }
  for (const y of [87, 95, 107, 122]) { g.moveTo(0, y); g.lineTo(W, y); }
  g.stroke();
  const dx = 40 + r(5) * 34;   // 暗い戸口
  g.fillStyle = 'rgba(12,6,24,0.75)';
  g.beginPath(); g.moveTo(dx, FY); g.lineTo(dx, 46); g.quadraticCurveTo(dx + 9, 32, dx + 18, 46); g.lineTo(dx + 18, FY); g.fill();
  g.strokeStyle = 'rgba(180,160,220,0.3)'; g.stroke();
  for (let k = 0; k < 3; k++) {   // 柱
    const x = 8 + k * 46 + r(k) * 10, gr = g.createLinearGradient(x, 0, x + 10, 0);
    gr.addColorStop(0, '#30264e'); gr.addColorStop(0.4, '#9a8cc4'); gr.addColorStop(1, '#2c2248');
    g.fillStyle = gr;
    g.globalAlpha = 0.8;
    g.fillRect(x, 6, 10, FY - 2); g.fillRect(x - 3, 4, 16, 5); g.fillRect(x - 3, FY - 1, 16, 5);
    g.globalAlpha = 1;
  }
  g.globalCompositeOperation = 'lighter';
  const cx = 64 + (r(6) - 0.5) * 34, cy = 24;   // シャンデリアの灯と、床の照り返し
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2, px = cx + Math.cos(a) * 15, py = cy + Math.sin(a) * 4;
    const gl = g.createRadialGradient(px, py, 0, px, py, 7);
    gl.addColorStop(0, 'rgba(255,214,232,0.8)'); gl.addColorStop(0.35, 'rgba(255,140,196,0.35)'); gl.addColorStop(1, 'rgba(255,120,190,0)');
    g.fillStyle = gl; g.fillRect(px - 7, py - 7, 14, 14);
  }
  g.save(); g.translate(cx, 104); g.scale(1, 0.32);
  const pool = g.createRadialGradient(0, 0, 0, 0, 0, 40);
  pool.addColorStop(0, 'rgba(255,170,214,0.3)'); pool.addColorStop(1, 'rgba(255,170,214,0)');
  g.fillStyle = pool; g.fillRect(-40, -40, 80, 80);
  g.restore();
});

/**
 * 鏡のガラスの中（呼ぶ側が、ガラスの形に切りぬいておく）。at(u, h)：鏡の掛かる面の点
 *   l・r・top・bot：ガラスの左右と上下／x・y：鏡のマス／tx：見る人の、鏡のまん中からの横のずれ／side：東と西の面（ずらさない）
 */
export function mirrorGlass(g, at, { T, l, r, top, bot, x, y, tx = 0, side = false }) {
  const c = [at(l, top), at(r, top), at(r, bot), at(l, bot)];
  const xs = c.map((q) => q.x), ys = c.map((q) => q.y);
  g.fillStyle = '#3a3060';
  g.fillRect(Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) - Math.min(...xs) + 2, Math.max(...ys) - Math.min(...ys) + 2);
  const mid = { x: xs.reduce((a, b) => a + b) / 4, y: ys.reduce((a, b) => a + b) / 4 };
  const U = { x: (c[1].x + c[2].x - c[0].x - c[3].x) / 2, y: (c[1].y + c[2].y - c[0].y - c[3].y) / 2 };   // 面の横・縦（遠近の両はしの平均）
  const V = { x: (c[2].x + c[3].x - c[0].x - c[1].x) / 2, y: (c[2].y + c[3].y - c[0].y - c[1].y) / 2 };
  const sh = side ? 0 : Math.max(-0.45, Math.min(0.45, (tx * 0.22) / T)), KV = 1.22;   // KV：上下に、少しはみ出させる
  g.save();
  g.transform((U.x * 2) / W, (U.y * 2) / W, (V.x * KV) / H, (V.y * KV) / H, mid.x - U.x * (1 - sh) - (V.x * KV) / 2, mid.y - U.y * (1 - sh) - (V.y * KV) / 2);
  g.imageSmoothingEnabled = true;
  g.drawImage(roomArt(Math.floor(tileHash(x, y, 9812) * KINDS)), 0, 0);
  g.restore();
}
