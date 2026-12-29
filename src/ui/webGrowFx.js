// File: src/ui/webGrowFx.js
// 女の子のスキルウェブが進んだときの演出の部品（2026-12-11）。ui/webMini.js（拘束中・その子の横）と ui/webProgressToast.js（右上）で共通。
//   ・weaveIn：新しく開いたノードへ、となりの開いたノードから光の糸が「編まれて」伸びていき（先に白い火花）、
//              届いたところでノードが咲く（ひらく輪・6 枚の花びらのハート・十字の光）。k：光りはじめてからの秒
//   ・wave：周がそろった・大きく進んだとき、中央から外へ広がる光の輪と、うしろでゆっくり回る六芒の紋
import { nodeRadius, edgeCurve, edgeNeighbors } from './webDraw.js';
import { layoutFor, webNodeInfo } from '../data/webLayout.js';
import { drawShape } from './fxShapes.js';

const WEAVE = 0.22;   // 糸が伸びきるまでの秒
const BLOOM = 0.7;    // 咲いている秒

/** そのノードへ糸を伸ばす元（開いているとなりのノードのうち、中央にいちばん近いもの。無ければ中央） */
export function weaveSource(seed, id, view, hide = null) {
  const L = layoutFor(seed);
  let best = null;
  let bestD = Infinity;
  for (const nb of edgeNeighbors(seed, id)) {
    if (hide?.has(nb)) continue;
    const ok = nb === 'c' || webNodeInfo(view, nb, seed)?.got;
    if (!ok) continue;
    const n = L.byId[nb];
    const d = Math.hypot(n.x, n.y);
    if (d < bestD) { best = nb; bestD = d; }
  }
  return best;
}

/**
 * 新しく開いたノードの演出。cam：{ x, y, scale }（drawWeb と同じ）・from：weaveSource の結果（null なら、咲くだけ）
 */
export function drawWeaveIn(g, { seed, id, from, cam, k, color = '#ff6fb5' }) {
  const L = layoutFor(seed);
  const n = L.byId[id];
  if (!n || k < 0 || k > WEAVE + BLOOM) return;
  const p = { x: cam.x + n.x * cam.scale, y: cam.y + n.y * cam.scale };
  const r = nodeRadius(n.kind) * cam.scale;
  g.save();
  g.lineCap = 'round';
  // ① 糸が伸びる
  if (from) {
    const e = edgeCurve(seed, from, id, cam);
    if (e) {
      const u = Math.min(1, k / WEAVE);
      const fade = k < WEAVE ? 1 : Math.max(0, 1 - (k - WEAVE) / 0.4);
      g.globalCompositeOperation = 'lighter';
      for (const [w, al, col] of [[8, 0.3, color], [2.5, 1, '#ffffff']]) {
        g.globalAlpha = al * fade;
        g.strokeStyle = col;
        g.lineWidth = Math.max(1, w * Math.max(0.35, cam.scale * 2.2));
        g.beginPath();
        for (let j = 0; j <= 12; j++) {
          const q = e.at(u * (j / 12));
          if (j) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y);
        }
        g.stroke();
      }
      if (k < WEAVE) {   // 先の火花
        const tip = e.at(u);
        g.globalAlpha = 1;
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(tip.x, tip.y, 3, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 0.5;
        g.fillStyle = color;
        g.beginPath();
        g.arc(tip.x, tip.y, 8, 0, Math.PI * 2);
        g.fill();
      }
      g.globalCompositeOperation = 'source-over';
    }
  }
  // ② 咲く
  const b = (k - (from ? WEAVE : 0)) / BLOOM;
  if (b >= 0 && b <= 1) {
    const ease = 1 - Math.pow(1 - b, 3);
    g.globalCompositeOperation = 'lighter';
    // ひらく輪（2 重）
    g.globalAlpha = 1 - b;
    g.strokeStyle = color;
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(p.x, p.y, r + 3 + 18 * ease, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 0.6 * (1 - b);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(p.x, p.y, r + 2 + 10 * ease, 0, Math.PI * 2);
    g.stroke();
    // 十字の光
    if (b < 0.5) {
      const f = 1 - b / 0.5;
      g.globalAlpha = f;
      g.fillStyle = '#ffffff';
      const len = r * (1.2 + 2.2 * ease);
      g.fillRect(p.x - len, p.y - 0.8, len * 2, 1.6);
      g.fillRect(p.x - 0.8, p.y - len, 1.6, len * 2);
      g.globalAlpha = 0.5 * f;
      g.fillStyle = color;
      g.beginPath();
      g.arc(p.x, p.y, r * 1.5, 0, Math.PI * 2);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    // 6 枚の花びら（ハート）が、ノードから外へ
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + n.x * 0.01;
      const d = r + 4 + 16 * ease;
      g.save();
      g.globalAlpha = Math.max(0, 1 - b * 1.2);
      g.translate(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d);
      g.rotate(a + Math.PI / 2);
      drawShape(g, 'heart', 2.5 + 1.5 * (1 - b), i % 2 ? color : '#ffd6ec');
      g.restore();
    }
  }
  g.restore();
}

/** 中央から外へ広がる光の輪と、うしろの六芒の紋（周がそろった・大きく進んだ）。k：0〜1。R：ウェブの半径（画面 px） */
export function drawWebWave(g, { x, y, R, k, color = '#ffd36b', time = 0 }) {
  if (k < 0 || k > 1) return;
  const ease = 1 - Math.pow(1 - k, 2);
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = (1 - k) * 0.85;
  g.strokeStyle = color;
  g.lineWidth = 3;
  g.beginPath();
  g.arc(x, y, R * 1.05 * ease, 0, Math.PI * 2);
  g.stroke();
  g.globalAlpha = (1 - k) * 0.25;
  g.lineWidth = 12;
  g.beginPath();
  g.arc(x, y, R * 1.05 * ease, 0, Math.PI * 2);
  g.stroke();
  // 六芒の紋
  g.globalAlpha = Math.sin(k * Math.PI) * 0.45;
  g.lineWidth = 1.5;
  g.translate(x, y);
  g.rotate(time * 0.6);
  for (const off of [0, Math.PI / 3]) {
    g.beginPath();
    for (let i = 0; i <= 3; i++) {
      const a = off + (i / 3) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * R * 0.9;
      const py = Math.sin(a) * R * 0.9;
      if (i) g.lineTo(px, py); else g.moveTo(px, py);
    }
    g.stroke();
  }
  g.beginPath();
  g.arc(0, 0, R * 0.9, 0, Math.PI * 2);
  g.stroke();
  g.restore();
}
