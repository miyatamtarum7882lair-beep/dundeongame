// File: src/ui/lagoon/fountain.js
// 噴水の宮の、2 段の大きな噴水（2026-12-31）：上の蓮の花から水がふき上がって傘のようにひらき、受け皿のふちから、下の池へ落ちる
//   ほかのマップの小さな噴水（props.js）と同じ 1 マスの置き物。高さだけを 2 倍に。歩ける広さは変わらない
import { hash } from '../cellHash.js';
import { art } from '../dungeonRealism.js';
import { lineGL, ovalGL, shadowGL } from '../boxGL.js';
import { rgba01 } from '../pitGL.js';
import { box } from '../relief/paintKit.js';
import { latheGL } from '../relief/shapes.js';

const SY = 0.86, FLOW = 2.4;   // 奥行きのつぶれ・水のつぶが、上から下まで落ちる秒
const pool = (d) => art(`lagoon:pool:${d}`, 64, 64, (g) => {
  g.beginPath(); g.arc(32, 32, 32, 0, Math.PI * 2); g.clip(); box(g, '#f4effb', 0, 0, 64, 64);
  g.fillStyle = '#5a7ac4'; g.beginPath(); g.arc(32, 32, d, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(146,176,236,0.5)'; g.beginPath(); g.arc(32, 32, d * 0.72, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(226,240,255,0.7)'; g.lineWidth = 1.6; for (const r of [0.4, 0.62, 0.86]) { g.beginPath(); g.arc(32, 32, d * r, 0, Math.PI * 2); g.stroke(); }
});

/** 1 すじの水：k（0 出る所 〜 1 落ちる所）→ [中心からの距離, 高さ] の折れ線と、その上を下る光のつぶ */
function stream(P, cx, cy, a, path, w, alpha, t, seed, K) {
  const dx = Math.cos(a), dy = Math.sin(a) * SY, at = (k) => { const [r, h] = path(k); return P.ground(cx + dx * r, cy + dy * r, h); }, N = 4;
  for (let i = 0; i < N; i++) { const p = at(i / N), q = at((i + 1) / N); lineGL(p, q, w * (1 - 0.1 * i) * p.s, `rgba(206,226,255,${(alpha * (1 - 0.12 * i)).toFixed(2)})`, K); }
  for (const o of [0, 0.5]) { const u = (t / FLOW + seed + o) % 1, p = at(u); ovalGL(p.x, p.y, 1.5 * p.s, 2.5 * p.s, `rgba(255,255,255,${(0.75 * Math.sin(Math.PI * u)).toFixed(2)})`, K); }
}

export function grandFountain(P, x0, y0, T, o, K) {
  const cx = x0 + T / 2, cy = y0 + T / 2, t = o.time ?? 0, stone = rgba01('#e2dbef'), shade = rgba01('#b6adcd'), gold = rgba01('#efdfb6'), rose = rgba01('#f3b6cf');
  const breath = 1 + 0.06 * Math.sin(t * 0.9);   // 水の勢いが、7 秒でゆっくり変わる
  shadowGL(P, cx + 5, cy + 5, 35, 23, 0.32, K);
  latheGL(P, cx, cy, [{ h: 0, r: 30.5 }, { h: 5, r: 28 }, { h: 15, r: 29 }, { h: 17, r: 31 }, { h: 21, r: 31 }], { seg: 18, sy: SY, col: (j) => (j < 1 ? shade : j === 2 ? gold : stone), lid: pool(27) }, K);
  const lower = (a, i) => stream(P, cx, cy, a, (k) => [20 + 5 * k, 47 + 3 * Math.sin(k * 2.4) - 27 * k * k], 2, 0.5, t, i * 0.37, K);
  const upper = (a, i) => stream(P, cx, cy, a, (k) => [2 + 17 * k, 84 + 14 * breath * Math.sin(k * 2.5) - 36 * k * k * 1.12], 1.7, 0.5, t, i * 0.23 + 0.1, K);
  const ring = (n, f, back) => { for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2; if ((Math.sin(a) < 0) === back) f(a, i); } };
  ring(10, lower, true);
  latheGL(P, cx, cy, [{ h: 18, r: 8 }, { h: 24, r: 5 }, { h: 38, r: 5.5 }, { h: 42, r: 13 }, { h: 46, r: 19.5 }, { h: 49, r: 20 }], { seg: 14, sy: SY, col: (j) => (j === 4 ? gold : stone), lid: pool(26) }, K);
  ring(8, upper, true);
  latheGL(P, cx, cy, [{ h: 47, r: 5 }, { h: 62, r: 3.4 }, { h: 66, r: 8 }, { h: 70, r: 12 }, { h: 72, r: 12.4 }], { seg: 12, sy: SY, col: (j) => (j === 3 ? gold : stone), lid: pool(25) }, K);
  latheGL(P, cx, cy, [{ h: 71, r: 3 }, { h: 76, r: 6 }, { h: 81, r: 5 }, { h: 85, r: 1.6 }], { seg: 8, sy: SY, col: () => rose, lid: '#ffe0ec' }, K);   // 蓮のつぼみ
  ring(8, upper, false);
  ring(10, lower, false);
  for (let i = 0; i < 7; i++) {   // 池に落ちた所の、小さなしぶき
    const a = (i / 7) * Math.PI * 2 + 0.3, u = (t / 1.9 + hash(i, 3, 711)) % 1, p = P.ground(cx + Math.cos(a) * 25, cy + Math.sin(a) * 25 * SY, 21 + 5 * Math.sin(Math.PI * u));
    ovalGL(p.x, p.y, 2.2 * p.s, 1.7 * p.s, `rgba(240,247,255,${(0.6 * (1 - u)).toFixed(2)})`, K);
  }
  const m = P.ground(cx, cy, 96); ovalGL(m.x, m.y, 15 * m.s, 11 * m.s, 'rgba(214,230,255,0.10)', K);
}
