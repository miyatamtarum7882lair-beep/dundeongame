// File: src/ui/life/steps.js
// ぬれた足あと（2026-12-31）：水たまり・水ぎわを歩いたあと、乾いた床へ、6 歩ぶん残って消える。大きさは、キャラの足に合わせる
import { TILE } from '../../dungeon/tiles.js';
import { liftAt } from '../../dungeon/levels.js';
import { persp } from '../perspective.js';
import { drawnPuddles, inPuddle } from '../realism/puddles.js';
import { isWatery } from './drips.js';

const WET = 6;           // 何歩ぶん、足がぬれているか
const prints = [];       // { x, y（世界）, dx, dy, h, t0, k 濃さ, map }
const was = new Map();   // 子 → { map, x, y, left 残りの歩数 }

function wetHere(map, look, T, under, x, y) {
  if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isWatery(map, x + dx, y + dy))) return true;
  return Boolean(look) && drawnPuddles(map, look, T, under).some((p) => Math.abs(p.tx - x) <= 1 && Math.abs(p.ty - y) <= 1 && inPuddle(p, (x + 0.5) * T, (y + 0.5) * T, 1.15));
}

/** 歩いた子を見て、足あとを足す。sec：残る秒 */
export function trackSteps(F, sec) {
  const { exp, map, T, PC, time } = F;
  for (const u of exp.units) {
    if (u.kind === 'prop' || u.cloaked) continue;
    const w = was.get(u.id);
    if (w && w.map === map && w.x === u.tx && w.y === u.ty) continue;
    const near = w && w.map === map && Math.abs(w.x - u.tx) <= 1 && Math.abs(w.y - u.ty) <= 1;
    let left = near ? w.left : 0;
    if (near && left > 0 && map.isVisible(u.tx, u.ty) && map.tiles[u.ty * map.w + u.tx] === TILE.FLOOR) {
      const dx = u.tx - w.x, dy = u.ty - w.y, n = Math.hypot(dx, dy);
      for (let s = 0; s < 2; s++) {   // 1 マスに、左と右
        const f = 0.3 + 0.5 * s, side = (s ? 1 : -1) * 6;
        prints.push({ map, x: (w.x + 0.5 + dx * f) * T - (dy / n) * side, y: (w.y + 0.56 + dy * f) * T + (dx / n) * side, dx: dx / n, dy: dy / n, h: liftAt(map, u.tx, u.ty, PC), t0: time + 0.06 + 0.06 * s, k: left / WET, sec });
      }
      left -= 1;
    }
    if (wetHere(map, F.RL, T, F.under, u.tx, u.ty)) left = WET;
    was.set(u.id, { map, x: u.tx, y: u.ty, left });
  }
  if (was.size > 300) was.clear();
  for (let i = prints.length - 1; i >= 0; i--) if (prints[i].map !== map || time - prints[i].t0 > prints[i].sec) prints.splice(i, 1);
}

/** 床の段：足あと（ぬれて濃くなった石と、ふちの小さな照り） */
export function drawSteps(g, F) {
  if (!prints.length) return;
  const { camX, camYt, time } = F;
  g.save();
  g.lineCap = 'round';
  for (const p of prints) {
    const u = (time - p.t0) / p.sec;
    if (u < 0) continue;
    const a = persp.ground(p.x - p.dx * 4 - camX, p.y - p.dy * 4 - camYt, p.h), b = persp.ground(p.x + p.dx * 4 - camX, p.y + p.dy * 4 - camYt, p.h);
    if (a.z != null && a.z <= 40) continue;
    const k = (0.35 + 0.65 * p.k) * (1 - u * u);
    g.strokeStyle = `rgba(14,8,28,${(0.3 * k).toFixed(3)})`;
    g.lineWidth = 6 * a.s;
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x + 0.01, b.y); g.stroke();
    g.strokeStyle = `rgba(226,232,255,${(0.16 * k).toFixed(3)})`;
    g.lineWidth = 1.4 * a.s;
    g.beginPath(); g.moveTo(a.x - 1.2 * a.s, a.y - 1.2 * a.s); g.lineTo(b.x - 1.2 * a.s, b.y - 1.2 * a.s); g.stroke();
  }
  g.restore();
}
