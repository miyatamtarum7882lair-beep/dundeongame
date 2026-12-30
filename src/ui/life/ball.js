// File: src/ui/life/ball.js
// 鏡の玉（2026-12-31）：クラブのダンスフロアのまん中に、天井から下がる銀の玉。玉のはね返した光の粒が、床をゆっくり流れる
//   粒の明るさは変えない（場所だけが動く）。点滅に見えないように、1 回りは 12 秒より長く。床の上だけ（キャラの下）なので、だれの姿も隠さない
import { DECO, TILE } from '../../dungeon/tiles.js';
import { levelAt } from '../../dungeon/levels.js';
import { tileHash } from '../mapRealism.js';
import { persp } from '../perspective.js';
import { artCache } from '../drawKit.js';
import { domainCovers } from '../domain/cover.js';

const art = artCache();
const COLS = ['255,196,232', '236,214,255', '198,222,255', '255,244,250'];
const fleck = (col) => art(`ball:fleck:${col}`, 32, 32, (g) => {
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, `rgba(${col},1)`); gr.addColorStop(0.45, `rgba(${col},0.75)`); gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
});
/** 玉：四角い鏡を、丸みに沿って並べる */
const orb = () => art('ball:orb', 96, 96, (g) => {
  g.save();
  g.beginPath(); g.arc(48, 48, 46, 0, Math.PI * 2); g.clip();
  const base = g.createLinearGradient(20, 6, 70, 92);
  base.addColorStop(0, '#fdf2ff'); base.addColorStop(0.45, '#b79ac8'); base.addColorStop(1, '#4a3560');
  g.fillStyle = base; g.fillRect(0, 0, 96, 96);
  const N = 11;
  for (let r = 0; r < N; r++) {
    const a0 = -Math.PI / 2 + (Math.PI * r) / N, a1 = -Math.PI / 2 + (Math.PI * (r + 1)) / N, y0 = 48 + 46 * Math.sin(a0), y1 = 48 + 46 * Math.sin(a1), R = 46 * Math.cos((a0 + a1) / 2);
    for (let c = 0; c < N; c++) {
      const b0 = -Math.PI / 2 + (Math.PI * c) / N, b1 = -Math.PI / 2 + (Math.PI * (c + 1)) / N, x0 = 48 + R * Math.sin(b0), x1 = 48 + R * Math.sin(b1), v = tileHash(r, c, 9871);
      g.fillStyle = v < 0.22 ? 'rgba(255,255,255,0.6)' : v < 0.5 ? 'rgba(255,150,214,0.32)' : v < 0.72 ? 'rgba(130,170,255,0.3)' : 'rgba(30,10,46,0.26)';
      g.fillRect(x0 + 0.7, y0 + 0.7, Math.max(0.5, x1 - x0 - 1.2), Math.max(0.5, y1 - y0 - 1.2));
    }
  }
  g.restore();
});

const cache = new WeakMap();
/** いちばん広いダンスフロアのまん中と広さ（マス）。無ければ null */
export function ballSpot(map) {
  if (cache.has(map)) return cache.get(map);
  const seen = new Set();
  let best = null;
  for (let i = 0; i < (map.deco?.length ?? 0); i++) {
    if (map.deco[i] !== DECO.DANCE || seen.has(i)) continue;
    const st = [i];
    seen.add(i);
    for (let k = 0; k < st.length; k++) for (const d of [1, -1, map.w, -map.w]) if (map.deco[st[k] + d] === DECO.DANCE && !seen.has(st[k] + d)) { seen.add(st[k] + d); st.push(st[k] + d); }
    if (st.length < 12 || st.length <= (best?.n ?? 0)) continue;
    const X = st.map((j) => j % map.w), Y = st.map((j) => Math.floor(j / map.w)), lo = Math.min(...X), hi = Math.max(...X), to = Math.min(...Y), bo = Math.max(...Y);
    best = { n: st.length, x: (lo + hi + 1) / 2, y: (to + bo + 1) / 2, rx: Math.min(8, (hi - lo + 1) / 2 + 1.5), ry: Math.min(6, (bo - to + 1) / 2 + 1.5) };   // 広いフロアでは、まん中だけ
  }
  cache.set(map, best);
  return best;
}

/** 床の段：流れる光の粒 */
export function drawBallSpots(g, F, [, turn]) {
  const { map, T, time, camX, camYt, xa, xb, ya, yb } = F, s = F.under ? null : ballSpot(map);
  if (!s) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 72; k++) {
    const u = tileHash(k, map.w, 9872), a = (k * 2.39996) + (time / turn) * Math.PI * 2, r = 0.18 + 0.82 * Math.sqrt(u);   // ひまわりの種の並び方：かたよらない
    const wx = s.x + Math.cos(a) * r * s.rx, wy = s.y + Math.sin(a) * r * s.ry, tx = Math.floor(wx), ty = Math.floor(wy), i = ty * map.w + tx;
    if (tx < xa || tx > xb || ty < ya || ty > yb || map.tiles[i] === TILE.WALL || !map.visible[i] || levelAt(map, tx, ty) || domainCovers(map, tx, ty)) continue;
    const q = persp.ground(wx * T - camX, wy * T - camYt);
    if (q.z != null && q.z <= 40) continue;
    const w = (6 + 6 * r) * q.s, h = w * 0.55, edge = Math.min(1, (1 - r) * 6 + 0.25);
    g.globalAlpha = 0.42 * edge * F.farFade(ty);
    g.drawImage(fleck(COLS[k % COLS.length]), q.x - w, q.y - h, w * 2, h * 2);
  }
  g.restore();
}
/** 宙の段：天井から下がる玉。主人公に重なるときは、うすく */
export function drawBall(g, F, [high]) {
  const { map, T, time, camX, camYt, hr } = F, s = F.under ? null : ballSpot(map);
  if (!s || !map.explored[Math.floor(s.y) * map.w + Math.floor(s.x)]) return;
  const q = persp.ground(s.x * T - camX, s.y * T - camYt, high), top = persp.ground(s.x * T - camX, s.y * T - camYt, high + 70);
  if (q.z != null && q.z <= 60) return;
  const dx = Math.abs(s.x - hr.x - 0.5), dy = s.y - hr.y - 0.5, near = dy > -0.4 && dy < 5 && dx < 1.6 ? 0.22 : 1;   // 手前に下がっているとき
  const R = 15 * q.s, A = F.farFade(Math.floor(s.y)) * near;
  if (A <= 0.02) return;
  g.save();
  g.globalAlpha = A;
  const cord = g.createLinearGradient(0, top.y, 0, q.y - R);   // ひもは、上へ消える
  cord.addColorStop(0, 'rgba(200,170,220,0)'); cord.addColorStop(1, 'rgba(200,170,220,0.8)');
  g.strokeStyle = cord; g.lineWidth = Math.max(1, 1.2 * q.s);
  g.beginPath(); g.moveTo(top.x, top.y); g.lineTo(q.x, q.y - R); g.stroke();
  g.drawImage(orb(), q.x - R, q.y - R, R * 2, R * 2);
  g.beginPath(); g.arc(q.x, q.y, R, 0, Math.PI * 2); g.clip();
  g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 3; k++) {   // 回る照り：玉の丸みに沿って、左から右へ
    const a = (time / 15 + k / 3) % 1 * Math.PI * 2, c = Math.cos(a);
    if (c <= 0) continue;
    const x = q.x + Math.sin(a) * R * 0.86, w = R * (0.16 + 0.3 * c), im = fleck(COLS[k]);
    g.globalAlpha = 0.6 * c * A;
    g.drawImage(im, x - w, q.y - R * (0.7 - 0.45 * k), w * 2, R * 0.8);
  }
  g.restore();
}
