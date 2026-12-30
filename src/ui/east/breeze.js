// File: src/ui/east/breeze.js
// 東洋の町の、木をわたる風（2026-12-31）：ときどき、西から東へ風が通る。通った桜は、こずえが大きくなびいて、花びらがまとまって散り、提灯もかたむく
//   前は、花びらは舞うのに、桜の木がまったく動かなかった。風の場所は、時間と世界の座標だけで決まる（歩いても、跳ばない）。表は data/mapLife.js の breeze
import { lifeOf } from '../life/where.js';
import { hashRoom } from '../cellHash.js';

const LAST = 3.6;   // 散った花びらが見えなくなるまでの秒
/** そのマスに風が来ているか：{ k なびき 0〜1, s 来てからの秒, n 花びらの数 }。来ていなければ null */
export function breezeAt(map, x, y, time) {
  const B = lifeOf(map).breeze;
  if (!B) return null;
  const s = (((time % B[0]) + B[0]) % B[0]) - (x + y * 0.3) / B[1];
  if (s <= 0 || s > LAST) return null;
  const up = Math.min(1, s / 0.7);
  return { k: up * up * (3 - 2 * up) * Math.exp(-Math.max(0, s - 0.7) / 0.9) * (1 + 0.14 * Math.sin(s * 5)), s, n: B[2] };
}
/** 風で散る花びら：こずえから、風しもへ流れて落ちる（木を描く所 ui/sakura3d.js から。cx, cy：木の足もと） */
export function breezePetals(g, P, cx, cy, { s, n }, seed) {
  for (let i = 0; i < n; i++) {
    const h = (k) => hashRoom(seed + 7, i, 40 + k), t = s - 0.15 - 0.9 * h(0), life = 1.7 + 0.8 * h(1);
    const z = 152 - 54 * h(2) - t * (30 + 26 * h(3)) + 7 * Math.sin(t * 3.4 + i);
    if (t <= 0 || t >= life || z <= 1) continue;
    const q = P.ground(cx + (h(4) - 0.4) * 130 + t * (78 + 60 * h(5)), cy + (h(6) - 0.5) * 70 + t * 8, z);
    if (q.z != null && q.z <= 40) continue;
    g.fillStyle = `rgba(${h(7) < 0.5 ? '255,206,226' : '255,234,242'},${(0.92 * Math.min(1, t * 5, (life - t) * 2.2)).toFixed(3)})`;
    g.beginPath(); g.ellipse(q.x, q.y, 3.4 * q.s, 2 * q.s, t * 3 + i, 0, Math.PI * 2); g.fill();
  }
}
