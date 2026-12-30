// File: src/ui/stone/props.js
// 石の迷宮の見た目：湯・回廊・段・棚の飾り
import { DECO } from '../../dungeon/tiles.js';
import { RISE, rgb } from '../dungeon3d.js';
import { tileHash } from '../mapRealism.js';
import { cachedArt } from '../room3dKit.js';
import { isPool, innerOf, clampTo, caustics, paintPetals } from '../poolWater.js';

/** 回廊の下（1 階の床）：上の回廊の縁が、段（大理石の面）になり、影を落とす。床を描いたあとに */
export function drawBalconyDrop(g, map, x, y, T) {
  const up = (dx, dy) => { const d = map.decoAt?.(x + dx, y + dy); return d === DECO.BALCONY || d === DECO.RAIL; };
  if (map.decoAt?.(x, y) === DECO.BALCONY || map.decoAt?.(x, y) === DECO.RAIL || map.decoAt?.(x, y) === DECO.STEPS) return;
  const px = x * T;
  const py = y * T;
  if (up(0, -1)) {
    const H = Math.round(RISE * 0.7);
    const gr = g.createLinearGradient(0, py, 0, py + H);
    gr.addColorStop(0, '#c88aa9');
    gr.addColorStop(1, '#8a5374');
    g.fillStyle = gr;
    g.fillRect(px, py, T, H);
    g.fillStyle = 'rgba(255,240,248,0.5)';
    g.fillRect(px, py, T, 2);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    for (let k = 0; k < 2; k++) g.fillRect(px + (k ? T * 0.5 : 0), py + H * 0.5, 1, H * 0.5);
    const sh = g.createLinearGradient(0, py + H, 0, py + H + T * 0.45);
    sh.addColorStop(0, 'rgba(20,4,16,0.55)');
    sh.addColorStop(1, 'rgba(20,4,16,0)');
    g.fillStyle = sh;
    g.fillRect(px, py + H, T, T * 0.45);
  }
  if (up(-1, 0)) {
    const sh = g.createLinearGradient(px, 0, px + T * 0.5, 0);
    sh.addColorStop(0, 'rgba(20,4,16,0.5)');
    sh.addColorStop(1, 'rgba(20,4,16,0)');
    g.fillStyle = sh;
    g.fillRect(px, py, T * 0.5, T);
  }
  if (up(1, 0)) {
    const sh = g.createLinearGradient(px + T, 0, px + T * 0.7, 0);
    sh.addColorStop(0, 'rgba(20,4,16,0.35)');
    sh.addColorStop(1, 'rgba(20,4,16,0)');
    g.fillStyle = sh;
    g.fillRect(px + T * 0.7, py, T * 0.3, T);
  }
}

/** 湯船 1 マスの動かない所（真上から。覚えておく絵）：床より一段低い水面と、まわりの縁石 */
export function paintPoolTile(g, map, x, y, T) {
  const px = x * T;
  const py = y * T;
  const water = (dx, dy) => isPool(map, x + dx, y + dy);
  // 水：つながった水面（縁に近いほど明るく浅い・真ん中は深く濃い）
  g.fillStyle = '#9c4f80';
  g.fillRect(px, py, T, T);
  const edgeGlow = (x0, y0, x1, y1) => {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, 'rgba(240,150,200,0.45)');
    gr.addColorStop(1, 'rgba(240,150,200,0)');
    g.fillStyle = gr;
    g.fillRect(px, py, T, T);
  };
  if (!water(0, -1)) edgeGlow(px, py, px, py + T * 0.6);
  if (!water(0, 1)) edgeGlow(px, py + T, px, py + T * 0.4);
  if (!water(-1, 0)) edgeGlow(px, py, px + T * 0.5, py);
  if (!water(1, 0)) edgeGlow(px + T, py, px + T * 0.5, py);
  // 縁石と、縁が水面に落とす影（奥の縁は影が深い）
  const rim = '#d8b4c8';
  const rimDark = '#8a6278';
  if (!water(0, -1)) {   // 奥のふち：縁石の下に、湯まで下りる、タイルの内壁（2026-12-31：前は、湯が床と同じ高さで、じゅうたんに見えた）
    const w = g.createLinearGradient(0, py + 4, 0, py + 20);
    w.addColorStop(0, '#f0d4e2');
    w.addColorStop(1, '#a4688c');
    g.fillStyle = w;
    g.fillRect(px, py + 4, T, 16);
    g.fillStyle = 'rgba(110,60,92,0.5)';
    for (let k = 0; k < 4; k++) g.fillRect(px + k * 16 + ((y + k) % 2 ? 0 : 0.5), py + 4, 1, 16);
    g.fillRect(px, py + 11.5, T, 1);
    g.fillStyle = rimDark;
    g.fillRect(px, py + 3, T, 2);
    g.fillStyle = rim;
    g.fillRect(px, py, T, 3.5);
    g.fillStyle = 'rgba(255,236,246,0.85)';   // 湯の際の、明るい線
    g.fillRect(px, py + 19.5, T, 1.2);
    const s = g.createLinearGradient(0, py + 20, 0, py + 32);
    s.addColorStop(0, 'rgba(60,14,44,0.42)');
    s.addColorStop(1, 'rgba(60,14,44,0)');
    g.fillStyle = s;
    g.fillRect(px, py + 20.7, T, 12);
  }
  if (!water(-1, 0)) {
    g.fillStyle = 'rgba(40,10,30,0.3)';
    g.fillRect(px, py, 12, T);
    g.fillStyle = '#b87e9e';
    g.fillRect(px + 4, py, 5, T);
    g.fillStyle = rim;
    g.fillRect(px, py, 4, T);
  }
  if (!water(1, 0)) {
    g.fillStyle = rimDark;
    g.fillRect(px + T - 4, py, 4, T);
  }
  if (!water(0, 1)) {
    // 手前の縁：縁石の上面と、内側の壁（水面より上の段）
    g.fillStyle = '#6e4a60';
    g.fillRect(px, py + T - 10, T, 4);
    g.fillStyle = rim;
    g.fillRect(px, py + T - 6, T, 6);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(px, py + T - 6, T, 1);
  }
}

const POOL_RIM = { l: 9, t: 21, r: 4, b: 10 };   // 縁石と内壁の幅
const POOL_PETAL = ['#e0306e', '#ff4f94'];
/** 湯船の動く所（見えている湯のマスぜんぶ。cells：[x, y, x, y, …]。ui/poolWater.js）：光の網・さざ波・薔薇の花びら・花の灯籠 */
export function poolAnim(g, map, cells, T, time) {
  const inner = innerOf(map, T, POOL_RIM);
  g.save();
  caustics(g, cells, inner, T, time, 'rgba(255,200,230,0.12)', 1.2);
  const petals = [], lotus = [];
  g.fillStyle = '#ffe6f2';
  for (let c = 0; c < cells.length; c += 2) {
    const x = cells[c], y = cells[c + 1], px = x * T, py = y * T;
    for (let i = 0; i < 2; i++) {   // さざ波の光
      g.globalAlpha = 0.45 + 0.25 * Math.sin(time * 2 + y + i);
      g.fillRect(px + Math.floor(tileHash(x, y, 60 + i) * (T - 14)) + Math.round(Math.sin(time * 1.6 + x * 0.7 + i) * 3), py + 12 + i * 22 + Math.floor(tileHash(x, y, 62 + i) * 6), 10, 2);
    }
    const [x0, y0, x1, y1] = inner(x, y);
    for (let k = 0; k < 3; k++) {   // 2026-12-08：浮かぶ薔薇の花びら（その場で、ゆっくり回る）
      if (tileHash(x, y, 70 + k) > 0.55) continue;
      const a = time * 0.35 + k * 2.1 + x;
      petals.push({ x: clampTo(px + 10 + tileHash(x, y, 73 + k) * (T - 20) + Math.cos(a) * 3, x0 + 3, x1 - 3), y: clampTo(py + 12 + tileHash(x, y, 76 + k) * (T - 22) + Math.sin(a) * 2, y0 + 2, y1 - 2), rot: a * 0.6, c: k % 2 });
    }
    if (tileHash(x, y, 80) < 0.22 && isPool(map, x, y - 1) && isPool(map, x - 1, y) && isPool(map, x + 1, y) && isPool(map, x, y + 1)) lotus.push([x, y]);
  }
  g.globalAlpha = 1;
  paintPetals(g, petals, { rx: 3.4, ry: 2, cols: POOL_PETAL, shade: 'rgba(60,10,40,0.3)' });
  g.fillStyle = 'rgba(255,200,225,0.5)';
  for (const p of petals) g.fillRect(p.x - 1, p.y - 1, 1.5, 1);
  g.imageSmoothingEnabled = true;
  for (const [x, y] of lotus) drawLotus(g, x, y, T, time);
  g.restore();
}
/** 花の灯籠の台（桃色の蓮）と、灯りの丸いにじみ */
const lotusArt = () => cachedArt('pool:lotus', 48, 36, (g) => {
  g.scale(2, 2);
  g.translate(12, 9);
  for (let p = 0; p < 8; p++) {
    const ang = (p / 8) * Math.PI * 2;
    g.fillStyle = p % 2 ? '#ffb6d6' : '#ff86b8';
    g.beginPath(); g.ellipse(Math.cos(ang) * 5, Math.sin(ang) * 3, 4, 2.2, ang, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = '#fff0f6'; g.beginPath(); g.ellipse(0, -1, 3.5, 2.4, 0, 0, Math.PI * 2); g.fill();
});
const haloArt = () => cachedArt('pool:halo', 40, 40, (g) => {
  const gr = g.createRadialGradient(20, 20, 1, 20, 20, 20);
  gr.addColorStop(0, 'rgba(255,190,150,0.35)');
  gr.addColorStop(1, 'rgba(255,120,180,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 40, 40);
});
/** 花の灯籠（ろうそくの小さな炎と、水面の映りこみ） */
function drawLotus(g, x, y, T, time) {
  const cx = x * T + T / 2 + (tileHash(x, y, 81) - 0.5) * 18;
  const cy = y * T + T / 2 + (tileHash(x, y, 82) - 0.5) * 14 + Math.sin(time * 1.1 + x * 1.7 + y) * 1.2;
  const fl = 0.85 + 0.15 * Math.sin(time * 9 + x * 3) + 0.08 * Math.sin(time * 14 + y);
  const halo = haloArt(), base = lotusArt();
  if (!halo || !base) return;
  g.globalCompositeOperation = 'lighter';
  g.drawImage(halo, cx - 20 * fl, cy + 6 - 20 * fl, 40 * fl, 40 * fl);
  g.fillStyle = `rgba(255,220,170,${(0.35 * fl).toFixed(3)})`;   // 炎の映りこみ（下へ、ゆれる）
  g.fillRect(cx - 1, cy + 8, 2, 7 + 2 * Math.sin(time * 4 + x));
  g.globalCompositeOperation = 'source-over';
  g.drawImage(base, cx - 12, cy - 9, 24, 18);
  g.fillStyle = '#ffe9a0'; g.beginPath(); g.ellipse(cx, cy - 4 - fl, 1.6, 3 * fl, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fffbe8'; g.fillRect(cx - 0.5, cy - 4, 1, 1.6);
}

/** 回廊（2 階の床）：桃色の大理石。手前の縁は、一段高い */
export function drawBalconyTile(g, map, x, y, T) {
  const px = x * T;
  const py = y * T;
  const v = tileHash(x, y, 41);
  const gr = g.createLinearGradient(px, py, px + T, py + T);
  gr.addColorStop(0, v < 0.5 ? '#efd2e1' : '#ead0dd');
  gr.addColorStop(1, '#d9b3c7');
  g.fillStyle = gr;
  g.fillRect(px, py, T, T);
  // 大理石の筋
  g.strokeStyle = 'rgba(170,110,140,0.25)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(px + v * T, py);
  g.bezierCurveTo(px + T * 0.3, py + T * 0.4, px + T * 0.7, py + T * 0.5, px + T * (1 - v), py + T);
  g.stroke();
  // 目地
  g.fillStyle = 'rgba(150,90,120,0.35)';
  g.fillRect(px, py, T, 1);
  g.fillRect(px, py, 1, T);
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.fillRect(px + 1, py + 1, T - 1, 1);
  if (tileHash(x, y, 200) < 0.15) {   // 桃色の石の象嵌（ハート）
    g.fillStyle = '#ff9dcc';
    const cx = px + T / 2;
    const cy = py + T / 2;
    g.beginPath();
    g.moveTo(cx, cy + 5);
    g.bezierCurveTo(cx - 8, cy - 1, cx - 4, cy - 7, cx, cy - 3);
    g.bezierCurveTo(cx + 4, cy - 7, cx + 8, cy - 1, cx, cy + 5);
    g.fill();
  }
}

/** 上がる階段：段ごとに、踏み面（明るい）と蹴上げ（暗い） */
export function drawStepsTile(g, x, y, T) {
  const px = x * T;
  const py = y * T;
  const n = 5;
  const sh = T / n;
  for (let i = 0; i < n; i++) {
    const sy = py + i * sh;
    const k = i / n;
    g.fillStyle = rgb(236, 206, 222, -40 * k);   // 踏み面
    g.fillRect(px + 2, sy, T - 4, sh * 0.6);
    g.fillStyle = rgb(170, 120, 150, -40 * k);   // 蹴上げ
    g.fillRect(px + 2, sy + sh * 0.6, T - 4, sh * 0.4);
    g.fillStyle = 'rgba(255,255,255,0.4)';
    g.fillRect(px + 2, sy, T - 4, 1);
  }
  g.fillStyle = '#8a5a76';
  g.fillRect(px, py, 2, T);
  g.fillRect(px + T - 2, py, 2, T);
  g.fillStyle = '#ffd36b';
  g.font = 'bold 13px sans-serif';
  g.textAlign = 'center';
  g.fillText('▲', px + T / 2, py + T / 2 + 5);
}
