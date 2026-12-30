// File: src/ui/life/steam.js
// 湯気（2026-12-31）：湯船・釜・湯の出る所から、やわらかいかたまりが、ゆらぎながら上って消える。湯の上に集まる（前は、部屋じゅうに、まばらに浮いていた）
//   主人公のそばでは、うすく（姿を隠さない）
import { DECO } from '../../dungeon/tiles.js';
import { liftAt, inUnder } from '../../dungeon/levels.js';
import { tileHash } from '../mapRealism.js';
import { persp } from '../perspective.js';
import { artCache } from '../drawKit.js';
import { domainCovers } from '../domain/cover.js';

const art = artCache();
const puff = (col) => art(`life:puff:${col}`, 64, 64, (g) => {
  for (const [x, y, r, a] of [[32, 34, 28, 0.55], [22, 30, 16, 0.4], [43, 28, 15, 0.4], [32, 20, 14, 0.35]]) {   // いくつかの丸を重ねて、まん丸に見えないように
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${col},${a})`);
    gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  }
});

const cache = new WeakMap();
function spots(map, conf, under) {
  let m = cache.get(map);
  if (!m) cache.set(map, m = new Map());
  let list = m.get(conf);
  if (list) return list;
  m.set(conf, list = []);
  const want = new Set(conf[0].map((n) => DECO[n]));
  for (let i = 0; i < map.deco.length; i++) {
    if (!want.has(map.deco[i])) continue;
    const x = i % map.w, y = (i - x) / map.w;
    if (Boolean(inUnder(map, x, y)) === Boolean(under) && tileHash(x, y, 9741) < conf[1] / 10) list.push({ x, y, u: tileHash(y, x, 9742) });
  }
  return list;
}

/** 宙の段：湯気。conf：[置き物の名前, 10 マスあたりの数, 濃さ, のぼる高さ, 色, 出る所の高さ（卓の上・屋根の上から。無ければ 6）] */
export function drawLifeSteam(g, F, conf) {
  const { map, T, PC, camX, camYt, time, xa, xb, ya, yb, hr } = F;
  const [, , A, H, col, low = 6] = conf, im = puff(col);
  g.save();
  g.imageSmoothingEnabled = true;
  for (const s of spots(map, conf, F.under)) {
    if (s.x < xa || s.x > xb || s.y < ya || s.y > yb || !map.explored[s.y * map.w + s.x] || domainCovers(map, s.x, s.y)) continue;
    const per = 5 + 4 * s.u, ph = (time / per + s.u * 7) % 1, n = Math.floor(time / per + s.u * 7);
    const wx = (s.x + 0.2 + 0.6 * tileHash(n, s.x, 9743)) * T + Math.sin(time * 0.5 + s.u * 9) * 9 * ph, wy = (s.y + 0.2 + 0.6 * tileHash(s.y, n, 9744)) * T;
    const q = persp.ground(wx - camX, wy - camYt, liftAt(map, s.x, s.y, PC) + low + ph * H);
    if (q.z != null && q.z <= 40) continue;
    const d = Math.hypot(wx / T - hr.x - 0.5, wy / T - hr.y - 0.5);
    const a = A * Math.sin(Math.min(1, ph * 1.1) * Math.PI) * F.farFade(s.y) * (map.visible[s.y * map.w + s.x] ? 1 : 0.6) * Math.min(1, Math.max(0.12, (d - 0.5) / 1.4));
    if (a <= 0.01) continue;
    const R = (18 + 34 * ph) * q.s;
    g.globalAlpha = a;
    g.drawImage(im, q.x - R, q.y - R * 0.9, R * 2, R * 1.8);
  }
  g.restore();
}
