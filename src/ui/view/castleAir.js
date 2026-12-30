// File: src/ui/view/castleAir.js
// 城の外の景色と空気：霧・湯気・城の影・手すりの絵
import { gpuCache } from '../gpuReset.js';
import { tileHash } from '../mapRealism.js';

/** 城門前の、まだ見ていない所・マップの外（2026-12-06）：黒ではなく、夜の暗い芝（形は出さない） */
// 城門前の暗い芝（2026-12-08）：8×8 マスの絵を 1 枚作って、模様（パターン）で、床の絵ぜんぶを 1 回で塗る。
//   マップの外・まだ見ていない所は、その上に何も描かない（見えている所は、ふつうの床がその上に描かれる）
export const gardenFogCache = { T: 0, pat: null, ctx: null };
/** 湯気の玉（2026-12-24） */
const steamCache = gpuCache(new Map());
export function steamPuff() {
  let c = steamCache.get('puff');
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 48;
  const cg = c.getContext('2d');
  const gr = cg.createRadialGradient(24, 24, 1, 24, 24, 24);
  gr.addColorStop(0, 'rgba(255, 226, 240, 0.34)');
  gr.addColorStop(0.5, 'rgba(255, 226, 240, 0.16)');
  gr.addColorStop(1, 'rgba(255, 226, 240, 0)');
  cg.fillStyle = gr;
  cg.fillRect(0, 0, 48, 48);
  steamCache.set('puff', c);
  return c;
}

export function gardenFogFill(g, bd, camX, camY, T) {
  if (gardenFogCache.T !== T || gardenFogCache.ctx !== g) {
    const N = 8;
    const c = document.createElement('canvas');
    c.width = N * T;
    c.height = N * T;
    const cg = c.getContext('2d');
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) drawGardenFog(cg, x, y, T);
    Object.assign(gardenFogCache, { T, ctx: g, pat: g.createPattern(c, 'repeat') });
  }
  g.save();
  g.fillStyle = gardenFogCache.pat;
  g.fillRect(bd.x0 + camX, bd.y0 + camY, bd.x1 - bd.x0, bd.y1 - bd.y0);
  g.restore();
}

function drawGardenFog(g, x, y, T) {
  const px = x * T; const py = y * T;
  g.fillStyle = tileHash(x, y, 4101) < 0.5 ? '#13261a' : '#11231a';
  g.fillRect(px, py, T, T);
  for (let k = 0; k < 6; k++) {
    g.fillStyle = k % 2 ? 'rgba(80,140,90,0.10)' : 'rgba(0,0,0,0.18)';
    g.fillRect(px + Math.floor(tileHash(x + k, y, 4102) * (T - 3)), py + Math.floor(tileHash(x, y + k, 4103) * (T - 3)), 3, 2);
  }
}

/** 城門前の空（2026-12-06）：見上げると、淫魔の城の影。窓に桃色の灯り。いちばん上の塔の先に、ハート */
export function drawCastleSilhouette(g, lw, top, camX, time) {
  const hz = Math.max(0, top);
  if (hz < 20) return;
  const cx = lw * 0.5 - camX * 0.04;
  const base = hz + 4;
  const H = Math.min((hz - 16) / 1.2, 220);   // 塔の先のハートまで、空の中におさまる高さ（2026-12-31：前は、先が画面の上に切れていた）
  g.save();
  g.fillStyle = 'rgba(30,14,42,0.92)';
  const TOWERS = [[-0.8, 0.16, 0.5, 0.18], [-0.45, 0.2, 0.68, 0.22], [0, 0.26, 0.92, 0.26], [0.45, 0.2, 0.68, 0.22], [0.8, 0.16, 0.5, 0.18]];   // [中心からの左右, 幅, 高さ, 屋根]（H の割合）
  g.fillRect(cx - H * 0.9, base - H * 0.32, H * 1.8, H * 0.32);   // 城壁
  for (let k = 0; k < 24; k++) g.fillRect(cx - H * 0.9 + (k + 0.2) * H * 0.075, base - H * 0.32 - 3, H * 0.045, 4);   // 狭間
  for (const [dx, tw, th, tr] of TOWERS) {
    const x = cx + dx * H, w = tw * H, h = th * H;
    g.fillRect(x - w / 2, base - h, w, h);
    g.beginPath(); g.moveTo(x - w / 2 - 3, base - h); g.lineTo(x, base - h - tr * H); g.lineTo(x + w / 2 + 3, base - h); g.closePath(); g.fill();
  }
  // 窓の灯り：塔と城壁の中に、段をそろえて（2026-12-31：前は、塔の外の空にも浮いていた）。明るさは 4〜8 秒で、少しだけ変わる
  const win = (x, y, k) => {
    const a = 0.8 + 0.18 * Math.sin((time * Math.PI * 2) / (4 + 4 * tileHash(k, 3, 4113)) + k * 2.1), gold = tileHash(k, 5, 4114) < 0.35, w = Math.max(2, H * 0.022), h = w * 1.8;
    g.fillStyle = gold ? `rgba(255,190,110,${(a * 0.22).toFixed(3)})` : `rgba(255,110,190,${(a * 0.22).toFixed(3)})`;
    g.fillRect(x - w * 1.1, y - h * 0.8, w * 2.2, h * 1.6);
    g.fillStyle = gold ? `rgba(255,214,140,${a.toFixed(3)})` : `rgba(255,170,218,${a.toFixed(3)})`;
    g.fillRect(x - w / 2, y - h / 2, w, h);
  };
  let n = 0;
  for (const [dx, tw, th] of TOWERS) {
    const cols = tw >= 0.2 ? [-0.24, 0.24] : [0];
    for (let r = 0; 0.4 + r * 0.13 < th - 0.04; r++) for (const c of cols) if (tileHash(n++, 1, 4111) < 0.72) win(cx + (dx + c * tw) * H, base - H * (0.4 + r * 0.13), n);
  }
  for (const u of [-0.62, -0.28, -0.14, 0.14, 0.28, 0.62]) win(cx + u * H, base - H * 0.17, 40 + Math.round(u * 50));
  const hy = base - H * 1.18 - 7;   // 塔の先のハート
  const pulse = 1 + 0.12 * Math.sin(time * 2.2);
  g.translate(cx, hy); g.scale(pulse, pulse);
  g.fillStyle = '#ff5fb0';
  g.beginPath(); g.moveTo(0, 5); g.bezierCurveTo(-8, -2, -4, -8, 0, -3); g.bezierCurveTo(4, -8, 8, -2, 0, 5); g.fill();
  g.restore();
  const mist = g.createLinearGradient(0, base - 30, 0, base + 4);   // 城の足もとの、桃色のもや
  mist.addColorStop(0, 'rgba(255,120,190,0)'); mist.addColorStop(1, 'rgba(255,120,190,0.18)');
  g.fillStyle = mist;
  g.fillRect(0, base - 30, lw, 34);
}

/** 吹き抜けの欄干の絵（2026-12-08）：nT マスぶん。高さ 0 → RH+1 を、絵の下 → 上に（2 倍の細かさ）。手すり子は 7 ごと */
const railImgs = gpuCache(new Map());
export function castleRailImg(nT, near, T, RH) {
  const key = nT + (near ? 'n' : 'f');
  if (railImgs.has(key)) return railImgs.get(key);
  if (typeof document === 'undefined') return null;
  const K = 2;
  const c = document.createElement('canvas');
  c.width = nT * T * K; c.height = (RH + 1) * K;
  const g = c.getContext('2d');
  const Y = (h) => (RH + 1 - h) * K;
  const band = (h0, h1, col) => { g.fillStyle = col; g.fillRect(0, Y(Math.max(h0, h1)), c.width, Math.abs(h1 - h0) * K); };
  band(5, 0, near ? '#5a2050' : '#4a1a42');   // 台座
  band(7, 5, '#ffd36b');
  const n = Math.max(2, Math.round((nT * T) / 7));
  for (let k = 0; k < n; k++) {   // 手すり子（壺の形）
    const x = ((k + 0.5) / n) * c.width; const w = 2.2 * K;
    const y0 = Y(7); const y1 = Y(RH - 4);
    g.fillStyle = near ? '#e88ab8' : '#c46a9a';
    g.beginPath(); g.moveTo(x - w * 0.8, y0); g.lineTo(x + w * 0.8, y0);
    g.quadraticCurveTo(x + w * 1.6, y0 * 0.6 + y1 * 0.4, x + w * 0.6, y1); g.lineTo(x - w * 0.6, y1);
    g.quadraticCurveTo(x - w * 1.6, y0 * 0.6 + y1 * 0.4, x - w * 0.8, y0); g.fill();
    g.fillStyle = 'rgba(255,230,245,0.45)'; g.fillRect(x - w * 0.5, y1 + 2, Math.max(1, w * 0.5), y0 - y1 - 4);
  }
  band(RH, RH - 4, near ? '#d0659c' : '#a84c80');   // 笠木
  band(RH + 1, RH, '#ffd36b');
  band(RH - 4, RH - 5, 'rgba(40,0,30,0.5)');
  railImgs.set(key, c);
  return c;
}
