// File: src/ui/life/spout.js
// 湯口（2026-12-31）：湯船の奥のふちから、湯が落ちて、輪が広がる。湯の音の出どころが、目で見えるように（data/mapLife.js の spout）
//   床の段で描く（低い物なので、壁とキャラの下）。look：heart 石のハートの口・lion 金の獅子・bamboo 竹の筧
import { DECO, TILE } from '../../dungeon/tiles.js';
import { inUnder } from '../../dungeon/levels.js';
import { tileHash } from '../mapRealism.js';
import { poly } from '../drawKit.js';
import { heartPath } from '../camp3dKit.js';
import { persp } from '../perspective.js';
import { domainCovers } from '../domain/cover.js';

const LOOKS = {
  heart: { top: '#f2d6e2', front: '#c79ab2', dark: '#8a6278', mouth: '#5a2a44', water: '255,214,234', h: 24 },
  lion: { top: '#f4e6cc', front: '#d8c2a0', dark: '#9a7c4e', mouth: '#e8b850', water: '236,240,255', h: 28 },
  bamboo: { top: '#a8b070', front: '#7e8a4c', dark: '#4e5a2e', mouth: '#2e3a1c', water: '255,238,232', h: 26 }
};
const cache = new WeakMap();
/** 湯船（つながった湯のマス）ごとに、奥のふちのまん中へ 1 つ。横に 9 マスより長い湯船は 2 つ */
export function spoutSpots(map, conf) {
  let list = cache.get(map);
  if (list) return list;
  cache.set(map, list = []);
  const want = DECO[conf.of], seen = new Uint8Array(map.w * map.h);
  const is = (i) => map.deco[i] === want && map.tiles[i] === TILE.WALL;
  for (let i = 0; i < seen.length; i++) {
    if (seen[i] || !is(i)) continue;
    const st = [i], rows = new Map();
    let n = 0;
    seen[i] = 1;
    while (st.length) {
      const j = st.pop(), x = j % map.w, y = (j - x) / map.w;
      n++;
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y).push(x);
      for (const [dx, k] of [[1, j + 1], [-1, j - 1], [0, j + map.w], [0, j - map.w]]) {
        if (k < 0 || k >= seen.length || seen[k] || !is(k) || (dx && Math.floor(k / map.w) !== y)) continue;
        seen[k] = 1;
        st.push(k);
      }
    }
    if (n < 6) continue;
    const top = Math.min(...rows.keys()), xs = rows.get(top).sort((a, b) => a - b);
    if (inUnder(map, xs[0], top) || xs.length < 2) continue;
    for (const f of xs.length > 9 ? [0.25, 0.75] : [0.5]) list.push({ x: xs[Math.min(xs.length - 1, Math.floor(xs.length * f))], y: top });
  }
  return list;
}

/** 床の段：湯口・落ちる湯・泡・輪 */
export function drawSpouts(g, F, conf) {
  const { map, T, camX, camYt, time } = F, C = conf.water ? { ...(LOOKS[conf.look] ?? LOOKS.heart), water: conf.water } : LOOKS[conf.look] ?? LOOKS.heart;   // water：水の色を変える（宿の庭の筧は、湯でなく水）
  g.save();
  for (const s of spoutSpots(map, conf)) {
    if (s.x < F.xa || s.x > F.xb || s.y < F.ya || s.y > F.yb || !map.explored[s.y * map.w + s.x] || domainCovers(map, s.x, s.y)) continue;
    const cx = (s.x + 0.5) * T - camX, y = s.y * T + 5 - camYt, G = (x, yy, h = 0) => persp.ground(x, yy, h);
    const o = G(cx, y);
    if (o.z != null && o.z <= 40) continue;
    g.globalAlpha = F.farFade(s.y) * (map.visible[s.y * map.w + s.x] ? 1 : 0.6);
    const hot = `rgba(${C.water},`, z = o.s;
    // 輪と泡（湯の面）
    const land = G(cx, y + 17);
    g.lineWidth = Math.max(1, 1.4 * z);
    for (let k = 0; k < 3; k++) {
      const u = (time / 3.6 + k / 3 + tileHash(s.x, s.y, 9751)) % 1;
      g.strokeStyle = `${hot}${(0.42 * (1 - u)).toFixed(3)})`;
      g.beginPath(); g.ellipse(land.x, land.y, (9 + 40 * u) * z, (5 + 20 * u) * z, 0, 0, Math.PI * 2); g.stroke();
    }
    g.fillStyle = 'rgba(255,250,252,0.55)';
    for (let k = 0; k < 7; k++) {
      const a = tileHash(k, 3, 9752) * 6.283 + time * 0.5, r = 5 + 6 * tileHash(k, 5, 9753);
      g.beginPath(); g.ellipse(land.x + Math.cos(a) * r * z, land.y + Math.sin(a) * r * 0.5 * z, (2.2 + 1.2 * Math.sin(time * 1.7 + k)) * z, 1.7 * z, 0, 0, Math.PI * 2); g.fill();
    }
    // 台
    const w = conf.look === 'bamboo' ? 5 : 13, H = C.h;
    const box = (x0, x1, y0, y1, h, top, front) => { poly(g, [G(x0, y0, h), G(x1, y0, h), G(x1, y1, h), G(x0, y1, h)], top); poly(g, [G(x0, y1, h), G(x1, y1, h), G(x1, y1, 0), G(x0, y1, 0)], front); };
    if (conf.look === 'bamboo') {   // 支えの杭と、前へ下がる筧
      box(cx - 12, cx - 7, y - 10, y - 6, 20, C.top, C.dark);
      box(cx + 7, cx + 12, y - 10, y - 6, 20, C.top, C.dark);
      const a = G(cx, y - 26, 27), b = G(cx, y + 5, 19);
      g.lineCap = 'round';
      g.strokeStyle = C.dark; g.lineWidth = 9 * z; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      g.strokeStyle = C.top; g.lineWidth = 5 * z; g.beginPath(); g.moveTo(a.x - z, a.y - z); g.lineTo(b.x - z, b.y - z); g.stroke();
      g.fillStyle = C.mouth; g.beginPath(); g.ellipse(b.x, b.y, 3.4 * z, 2.6 * z, 0, 0, Math.PI * 2); g.fill();
    } else {
      box(cx - w - 5, cx + w + 5, y - 15, y, 6, C.top, C.dark);
      box(cx - w, cx + w, y - 12, y - 2, H, C.top, C.front);
      const m = G(cx, y - 1, H * 0.62);
      if (conf.look === 'lion') {
        g.fillStyle = C.dark; g.beginPath(); g.arc(m.x, m.y - z, 10 * z, 0, Math.PI * 2); g.fill();
        g.fillStyle = C.mouth; g.beginPath(); g.arc(m.x, m.y - z, 7.4 * z, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#5a3a14'; for (const d of [-1, 1]) g.fillRect(m.x + d * 3 * z - 0.7 * z, m.y - 4 * z, 1.4 * z, 1.6 * z);
        g.beginPath(); g.ellipse(m.x, m.y + 2.4 * z, 3 * z, 2.2 * z, 0, 0, Math.PI * 2); g.fill();
      } else {
        g.fillStyle = C.dark; heartPath(g, m.x, m.y, 9 * z); g.fill();
        g.fillStyle = C.mouth; heartPath(g, m.x, m.y, 6 * z); g.fill();
      }
    }
    // 落ちる湯
    const h0 = H * 0.6, y0 = conf.look === 'bamboo' ? y + 5 : y, L = [], R = [];
    for (let k = 0; k <= 6; k++) { const t = k / 6, p = G(cx, y0 + (y + 17 - y0) * t, h0 * (1 - t * t)), hw = (4.6 - 1.2 * t) * p.s; L.push({ x: p.x - hw, y: p.y }); R.push({ x: p.x + hw, y: p.y }); }
    const gr = g.createLinearGradient(0, L[0].y, 0, L[6].y);
    gr.addColorStop(0, `${hot}0.62)`); gr.addColorStop(0.7, `${hot}0.8)`); gr.addColorStop(1, 'rgba(255,255,255,0.95)');
    poly(g, [...L, ...R.reverse()], gr);
    g.fillStyle = 'rgba(255,255,255,0.75)';
    for (let k = 0; k < 4; k++) {   // 流れる筋
      const t = (time * 1.7 + k / 4) % 1, p = G(cx + (k - 1.5) * 2.1, y0 + (y + 17 - y0) * t, h0 * (1 - t * t));
      g.fillRect(p.x - 0.6 * z, p.y - 2.5 * z, 1.2 * z, 5 * z);
    }
  }
  g.restore();
}
