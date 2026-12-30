// File: src/ui/life/gust.js
// 草をわたる風の帯（2026-12-31）：明るい帯が、風の向きへ流れ、通った所の草と花が、大きくゆれる
//   前は、風の音がいちばん大きいのに、草はほとんど止まっていた。表は data/mapLife.js の gust [明るさ, 帯の幅（マス）, 色]
//   帯の場所は、時間と世界の座標だけで決まる（画面の外から来て、画面の外へ出ていく。歩いても、跳ばない）
import { lifeOf } from './where.js';

const GAP = 30, SPEED = 4, LEAN = 0.38;   // 帯と帯のあいだ（マス）・1 秒に何マス・かたむき（縦 1 マスで、横に何マス）

/** そのマスに、いま帯がかかっているか（0〜1） */
export function gustAt(map, x, y, time) {
  const G = lifeOf(map).gust;
  if (!G) return 0;
  const p = x + y * LEAN - time * SPEED, u = (((p % GAP) + GAP) % GAP) / G[1];
  return u < 1 ? Math.sin(u * Math.PI) ** 2 : 0;
}

/** 床の絵（真上から）に、帯の明るみを */
export function drawGusts(g, map, { xa, xb, ya, yb, T, time }) {
  const G = lifeOf(map).gust;
  if (!G) return;
  const [a, w, rgb = '222,240,160'] = G, now = time * SPEED;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.transform(1, 0, -LEAN, 1, 0, 0);
  for (let k = Math.floor((xa + ya * LEAN - now - w) / GAP); k <= Math.floor((xb + 1 + (yb + 1) * LEAN - now) / GAP); k++) {
    const X = (k * GAP + now) * T, gr = g.createLinearGradient(X, 0, X + w * T, 0);
    for (const [u, m] of [[0, 0], [0.22, 0.35], [0.5, 1], [0.78, 0.35], [1, 0]]) gr.addColorStop(u, `rgba(${rgb},${(a * m).toFixed(3)})`);
    g.fillStyle = gr;
    g.fillRect(X, ya * T, w * T, (yb - ya + 1) * T);
  }
  g.restore();
}
