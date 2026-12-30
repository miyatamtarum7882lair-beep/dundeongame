// File: src/ui/lagoon/marks.js
// 水の都の子が、床に残した物の絵（2026-12-30。battle/combatLagoon.js の lagoonMark）。床を貼ったすぐあとに描く（ui/dungeonView.js の drawFrame。柱・家の壁・欄干・鉢の前に出ないように）
//   リボン：床を横切る、ひとつながりの帯（向きは dx・dy。端のマスは、すぼまる）。またげない所に見えないように、床にぴったり寝かせて描く
//   粉・甘い香り：うすい色の、粉のたまりと、小さな花びら。消えかけは薄く。動きは、ゆっくりだけ（点滅させない）
import { viewZoom } from '../viewZoom.js';

const TAU = Math.PI * 2;
const KINDS = new Set(['ribbon', 'powder', 'sweet']);
export const isLagoonMark = (t) => KINDS.has(t.kind);

/** リボンの 1 マス。t.ends：[手前の端か, 先の端か] */
function ribbon(g, t, c, T, time, ends) {
  const ax = t.dx || (t.dy ? 0 : 1), ay = t.dy || 0, px = -ay, py = ax, h = T / 2, w = T * 0.15, a = 0.08 * T;
  const wave = (k) => a * Math.sin((t.x * ax + t.y * ay + k / 2) * 2.6 + time * 0.9);   // 帯に沿った場所で決める：となりのマスと、つながって見える
  const at = (k, side) => { const s = wave(k) + side * w; return [c.x + ax * h * k + px * s, c.y + ay * h * k + py * s]; };
  const from = ends[0] ? -0.72 : -1, to = ends[1] ? 0.72 : 1, N = 8;
  const path = (ox = 0, oy = 0) => {
    g.beginPath();
    for (let i = 0; i <= N; i++) { const [x, y] = at(from + ((to - from) * i) / N, -1); if (i) g.lineTo(x + ox, y + oy); else g.moveTo(x + ox, y + oy); }
    if (ends[1]) { const [x, y] = at(to - 0.16, 0); g.lineTo(x + ox, y + oy); }   // 端は、燕の尾の形に切ってある
    for (let i = N; i >= 0; i--) { const [x, y] = at(from + ((to - from) * i) / N, 1); g.lineTo(x + ox, y + oy); }
    if (ends[0]) { const [x, y] = at(from + 0.16, 0); g.lineTo(x + ox, y + oy); }
    g.closePath();
  };
  g.fillStyle = 'rgba(50, 10, 50, 0.45)'; if (ay && !ax) path(3, 0); else path(0, 4); g.fill();   // 南北の帯の影は、横へ（下へずらすと、南どなりのマスの帯にかぶって、横線に見える）
  g.fillStyle = t.color; path(); g.fill();
  g.strokeStyle = 'rgba(255, 255, 255, 0.95)'; g.lineWidth = 3;   // 夕方の明かりが上に乗るので、濃いめに
  for (const side of [-1, 1]) { g.beginPath(); for (let i = 0; i <= N; i++) { const [x, y] = at(from + ((to - from) * i) / N, side); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }   // 縁は、長い辺だけ（マスの境目に、線を入れない）
  const base = g.globalAlpha, a0 = from + (ends[0] ? 0.2 : 0), a1 = to - (ends[1] ? 0.2 : 0);   // 端の切れこみから、筋が出ないように
  g.strokeStyle = t.sub ?? '#ffffff'; g.globalAlpha = base * 0.8; g.lineWidth = T * 0.05;
  g.beginPath();
  for (let i = 0; i <= N; i++) { const [x, y] = at(a0 + ((a1 - a0) * i) / N, -0.35); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
  g.stroke();
  g.globalAlpha = base;
}
/** 蝶結び（帯のまん中のマス） */
function bow(g, t, c, T) {
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(c.x, c.y);
    g.bezierCurveTo(c.x + s * T * 0.12, c.y - T * 0.5, c.x + s * T * 0.56, c.y - T * 0.44, c.x + s * T * 0.46, c.y);
    g.bezierCurveTo(c.x + s * T * 0.56, c.y + T * 0.4, c.x + s * T * 0.12, c.y + T * 0.42, c.x, c.y);
    g.fillStyle = t.color; g.fill();
    g.strokeStyle = 'rgba(255, 255, 255, 0.95)'; g.lineWidth = 2.6; g.stroke();
  }
  g.fillStyle = t.sub ?? '#ffffff'; g.beginPath(); g.ellipse(c.x, c.y, T * 0.1, T * 0.13, 0, 0, TAU); g.fill();
}
/** 粉・香り：やわらかいたまりと、花びら */
function haze(g, t, c, T, time) {
  const seed = t.x * 1.7 + t.y * 2.9, sweet = t.kind === 'sweet';
  const gr = g.createRadialGradient(c.x, c.y, 2, c.x, c.y, T * 0.62);
  gr.addColorStop(0, t.color); gr.addColorStop(0.6, t.color); gr.addColorStop(1, 'rgba(255, 200, 230, 0)');
  const base = g.globalAlpha;
  g.globalAlpha = base * 0.95; g.fillStyle = gr;
  g.beginPath(); g.ellipse(c.x, c.y, T * 0.62, T * 0.56, 0, 0, TAU); g.fill();
  for (let i = 0; i < 6; i++) {
    const a = seed + i * 1.05 + time * 0.12, r = T * (0.16 + 0.05 * i), x = c.x + Math.cos(a * 1.9) * r, y = c.y + Math.sin(a * 1.9) * r * 0.86;
    g.globalAlpha = base * (0.5 + 0.2 * Math.sin(time * 0.8 + i + seed));
    g.fillStyle = i % 2 ? '#ffffff' : (t.sub ?? '#ffe6f2');
    g.beginPath();
    if (sweet) { g.arc(x, y, T * 0.035, 0, TAU); } else { g.ellipse(x, y, T * 0.06, T * 0.032, a, 0, TAU); }
    g.fill();
  }
  g.globalAlpha = base;
}

/** 1 マス分。描いたら true。list：床に残った物ぜんぶ（リボンの端を見る）・seen(x, y)：見えているマスか（蝶結びは、見えている所のまん中に） */
export function drawLagoonMark(g, t, c, T, time, list, seen = () => true) {
  if (!KINDS.has(t.kind)) return false;
  g.save();
  g.globalAlpha = Math.min(1, 0.5 + 0.25 * Math.max(0, t.turns));
  if (t.kind === 'ribbon') {
    const row = list.filter((o) => o.group === t.group), has = (s) => row.some((o) => o.x === t.x + t.dx * s && o.y === t.y + t.dy * s);
    ribbon(g, t, c, T, time, [!has(-1), !has(1)]);
    const shown = row.filter((o) => seen(o.x, o.y));
    if (t === shown[shown.length - 1]) { const m = [...shown].sort((p, q) => p.x - q.x || p.y - q.y)[shown.length >> 1]; bow(g, m, { x: c.x + (m.x - t.x) * T, y: c.y + (m.y - t.y) * T }, T); }   // 蝶結びは、帯をぜんぶ描いたあとで、まん中に
  } else haze(g, t, c, T, time);
  g.restore();
  return true;
}

/** 見えているマスの分を、床にまとめて描く（dungeonView.drawFrame から。寄りは、もう g に掛かっている） */
export function paintLagoonMarks({ g, exp, map, T, time, camX, camY, lw, lh }) {
  const list = exp.terrain;
  if (!list?.some((t) => KINDS.has(t.kind))) return;
  const { under, k } = viewZoom, seen = (x, y) => map.isVisible(x, y);
  viewZoom.under = null; viewZoom.k = 1;   // キャラより先に描くので、キャラの形で抜かなくてよい・寄りを二重に掛けない
  try {
    const gg = viewZoom.groundBegin(g, lw, lh);
    for (const t of list) if (KINDS.has(t.kind) && seen(t.x, t.y)) drawLagoonMark(gg, t, { x: (t.x + 0.5) * T - camX, y: (t.y + 0.5) * T - camY }, T, time, list, seen);
    viewZoom.groundEnd(g, gg);
  } finally { viewZoom.under = under; viewZoom.k = k; }
}
