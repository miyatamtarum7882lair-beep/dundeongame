// File: src/ui/life/flowers.js
// 立って咲く花（2026-12-31）：主人公のそばの花のマスにだけ、1 マス 3 本。風の帯（gust.js）が来ると、大きくゆれる
//   床の絵の花は、真上から見た点なので、近くで見ると、貼り紙に見えた。遠くは、点のまま（枚数を増やさない）
import { DECO } from '../../dungeon/tiles.js';
import { art } from '../dungeonRealism.js';
import { glQuad, glSceneActive } from '../glScene.js';
import { tileHash } from '../mapRealism.js';
import { gustAt } from './gust.js';

const NEAR = 3.4, FAR = 4.8, W = 30, H = 42;   // 何マスまで立てるか・絵の大きさ
const KINDS = [['#ff9dcc', '#ff6fa8'], ['#ffffff', '#ffd6ea'], ['#fff07a', '#ffc94a'], ['#ff7ab8', '#d83a86'], ['#e0b8ff', '#b27ae0']];

/** 花 1 本：くき・葉 2 枚・花びら 5 枚 */
const flowerArt = (k) => art(`lifeflower:${k}`, W, H, (g) => {
  const [a, b] = KINDS[k], cx = W / 2, cy = 12;
  g.lineCap = 'round';
  g.strokeStyle = '#3c7634';
  g.lineWidth = 2.6;
  g.beginPath(); g.moveTo(cx, H); g.quadraticCurveTo(cx - 2, 28, cx, cy + 4); g.stroke();
  g.fillStyle = '#579a48';
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 6, 31 + s * 2, 6.4, 2.7, s * -0.55, 0, Math.PI * 2); g.fill(); }
  for (const [r, c, off] of [[6.2, b, 1], [5.4, a, 0]]) for (let i = 0; i < 5; i++) {
    const t = (i / 5) * Math.PI * 2 - Math.PI / 2;
    g.fillStyle = c;
    g.beginPath(); g.ellipse(cx + Math.cos(t) * 5.6, cy + Math.sin(t) * 5 + off, r * 0.78, r * 0.62, t, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = k === 2 ? '#b8702a' : '#ffe36b';
  g.beginPath(); g.arc(cx, cy, 2.9, 0, Math.PI * 2); g.fill();
});

/** 1 行ぶん。front：キャラのあとに描く、手前の列（足もとにかかる） */
export function drawFlowersRow(g, map, y, { xa, xb, T, P, cam, time, hero, front }) {
  if (!hero || Math.abs(y - hero.y) > FAR || y < 0 || y >= map.h) return;
  const gl = glSceneActive();
  for (let x = Math.max(xa, 0, Math.floor(hero.x - FAR)); x <= Math.min(xb, map.w - 1, Math.ceil(hero.x + FAR)); x++) {
    const i = y * map.w + x;
    if (map.deco[i] !== DECO.FLOWER || !map.visible[i]) continue;
    const a = Math.min(1, (FAR - Math.hypot(x - hero.x, y - hero.y)) / (FAR - NEAR));
    if (a <= 0.02) continue;
    const gust = gustAt(map, x, y, time);
    for (let k = 0; k < 3; k++) {
      if ((k === 2) !== front) continue;
      const wx = (x + 0.14 + 0.72 * tileHash(x, y, 9741 + k)) * T - cam.x, wy = (y + [0.24, 0.56, 0.9][k] + 0.08 * tileHash(y, x, 9745 + k)) * T - cam.y;
      const q = P.ground(wx, wy);
      if (q.z != null && q.z <= 24) continue;
      const s = q.s * (0.44 + 0.16 * tileHash(x + k, y, 9749)), w = W * s, h = H * s;
      const sway = (1.5 * Math.sin(time * (1.7 + 0.3 * k) + x * 1.3 + y) + 5.5 * gust) * q.s;
      const img = flowerArt(Math.floor(tileHash(x, y + k * 5, 9753) * KINDS.length));
      if (gl && glQuad(img, { x: q.x - w / 2 + sway, y: q.y - h }, { x: q.x + w / 2 + sway, y: q.y - h }, { x: q.x + w / 2, y: q.y }, { x: q.x - w / 2, y: q.y }, 0, 0, W, H, [1, 1, 1, a])) continue;
      g.save();
      g.globalAlpha *= a;
      g.drawImage(img, q.x - w / 2 + sway * 0.6, q.y - h, w, h);
      g.restore();
    }
  }
}
