// File: src/ui/npcRiteMarks.js
// 捧げの儀式の印（2026-12-04。battle/combatNpcRite.js）：NPC が連れていかれる先・儀式の最中・飢えた祭壇を、地図とミニマップに出す
//   連れていかれる先（drag）：桃色の点線の輪「◯◯の行き先」
//   儀式（rite）：赤い輪と、減っていく残りターンの弧「捧げの儀式 あと N」
//   飢えた祭壇（hunger）：暗い赤の輪と「近づくと捧げられる」
//   画面の外なら、ふちに矢印（冒険者の SOS と同じ形。ui/dungeonView.drawNpcSos）
import { viewZoom } from './viewZoom.js';

const COLOR = { drag: '#ff7ab8', rite: '#ff2d6a', hunger: '#b0103c' };

function textOf(m) {
  if (m.phase === 'rite') return `捧げの儀式 あと${m.left}`;
  if (m.phase === 'hunger') return `${m.label}：近づくと捧げられる`;
  return `${m.name}が連れていかれる先`;
}

/** 地図の上の印（proj があれば遠近の投影。dungeonView の drawNpcSos と同じ受け取り方） */
export function drawRiteMarks(g, exp, camX, camY, lw, lh, T, time, proj = null) {
  const marks = exp.combat?.npcRiteMarks?.() ?? [];
  for (const m of marks) {
    const color = COLOR[m.phase] ?? m.color;
    const pj = proj?.({ tx: m.x, ty: m.y });
    const sp = pj ?? viewZoom.apply({ x: m.x * T + T / 2 - camX, y: m.y * T + T / 2 - camY });
    const pad = 30;
    const inside = (pj ? pj.within : true) && sp.x >= pad && sp.y >= pad && sp.x <= lw - pad && sp.y <= lh - pad;
    const fast = m.phase === 'rite' ? 4 + 6 * (1 - m.left / Math.max(1, m.total)) : 3;
    const beat = 0.5 + 0.5 * Math.sin(time * fast);
    const text = textOf(m);
    g.save();
    g.shadowColor = color;
    g.shadowBlur = 8 + 8 * beat;
    if (inside) {
      // 危ない範囲（2026-12-04）：飢えた祭壇は入ると捧げられるマス（赤く塗る）・儀式は終わる瞬間にいると捧げられるマス（点線）。マスの大きさのまま
      if (m.r > 0) {
        const pt = (tx, ty) => proj?.({ tx, ty }) ?? viewZoom.apply({ x: tx * T + T / 2 - camX, y: ty * T + T / 2 - camY });
        const L = pt(m.x - m.r - 0.5, m.y);
        const R = pt(m.x + m.r + 0.5, m.y);
        const U = pt(m.x, m.y - m.r - 0.5);
        const D = pt(m.x, m.y + m.r + 0.5);
        const rx = Math.max(10, (R.x - L.x) / 2);
        const ry = Math.max(6, (D.y - U.y) / 2);
        g.save();
        g.beginPath();
        g.ellipse((L.x + R.x) / 2, (U.y + D.y) / 2, rx, ry, 0, 0, Math.PI * 2);
        if (m.phase === 'hunger') { g.globalAlpha = 0.16 + 0.12 * beat; g.fillStyle = color; g.fill(); }
        g.globalAlpha = 0.5 + 0.3 * beat;
        g.strokeStyle = color;
        g.lineWidth = 2.5;
        if (m.phase === 'rite') { g.setLineDash([8, 7]); g.lineDashOffset = -time * 20; }
        g.stroke();
        g.restore();
      }
      g.translate(sp.x, sp.y);
      g.scale(1, 0.5);   // 床に寝かせた輪
      g.strokeStyle = color;
      g.lineWidth = 4;
      g.globalAlpha = 0.55 + 0.35 * beat;
      if (m.phase === 'drag') { g.setLineDash([10, 8]); g.lineDashOffset = -time * 30; }
      g.beginPath();
      g.arc(0, 0, 44 + 6 * beat, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
      if (m.phase === 'rite') {   // 残りの弧（減っていく）
        g.globalAlpha = 0.95;
        g.lineWidth = 7;
        g.strokeStyle = '#ffd6ec';
        g.beginPath();
        g.arc(0, 0, 58, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (m.left / Math.max(1, m.total)));
        g.stroke();
      }
      g.scale(1, 2);
      // ハート
      g.globalAlpha = 0.85;
      g.fillStyle = color;
      g.font = `bold ${22 + 4 * beat}px sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('♥', 0, -44);
      g.shadowBlur = 0;
      g.globalAlpha = 1;
      g.font = 'bold 13px sans-serif';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(30, 0, 14, 0.9)';
      g.strokeText(text, 0, -68);
      g.fillStyle = '#ffe3f2';
      g.fillText(text, 0, -68);
    } else {
      const cx = lw / 2;
      const cy = lh / 2;
      const ang = pj && !pj.within ? Math.atan2(pj.dy, pj.dx) : Math.atan2(sp.y - cy, sp.x - cx);
      const k = Math.min((lw / 2 - pad) / Math.max(1e-6, Math.abs(Math.cos(ang))), (lh / 2 - pad) / Math.max(1e-6, Math.abs(Math.sin(ang))));
      const ax = cx + Math.cos(ang) * k;
      const ay = Math.max(150, cy + Math.sin(ang) * k);
      g.translate(ax, ay);
      g.rotate(ang);
      g.globalAlpha = 0.75 + 0.25 * beat;
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(18, 0);
      g.lineTo(-8, -12);
      g.lineTo(-3, 0);
      g.lineTo(-8, 12);
      g.closePath();
      g.fill();
      g.rotate(-ang);
      g.shadowBlur = 0;
      g.globalAlpha = 1;
      g.font = 'bold 12px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(30, 0, 14, 0.9)';
      const lx = -Math.cos(ang) * 60;
      const ly = -Math.sin(ang) * 26 + 16;   // SOS の文字と重ならないよう、少し下
      g.strokeText(`♥ ${text}`, lx, ly);
      g.fillStyle = '#ffe3f2';
      g.fillText(`♥ ${text}`, lx, ly);
    }
    g.restore();
  }
}

/** ミニマップの印（見ていない場所でも、いつも出す） */
export function drawRiteMinimap(g, exp, x0, y0, s, t) {
  const marks = exp.combat?.npcRiteMarks?.() ?? [];
  for (const m of marks) {
    const color = COLOR[m.phase] ?? m.color;
    const cx = x0 + m.x * s + s / 2;
    const cy = y0 + m.y * s + s / 2;
    const beat = 0.5 + 0.5 * Math.sin(t * (m.phase === 'rite' ? 8 : 4));
    g.save();
    g.shadowColor = color;
    g.shadowBlur = 6 + 6 * beat;
    g.strokeStyle = color;
    g.lineWidth = 2;
    if (m.phase === 'drag') g.setLineDash([3, 2]);
    g.beginPath();
    g.arc(cx, cy, s + 4 + 2 * beat, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = color;
    g.font = `bold ${s + 7}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('♥', cx, cy);
    if (m.phase === 'rite') {
      g.shadowBlur = 0;
      g.font = `bold ${s + 6}px sans-serif`;
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(30, 0, 14, 0.9)';
      g.strokeText(String(m.left), cx, cy - s - 8);
      g.fillStyle = '#ffe3f2';
      g.fillText(String(m.left), cx, cy - s - 8);
    }
    g.restore();
  }
}

/** カーソルを合わせたマスが危ないとき、そばに一言（2026-12-04）。tile：combat.pointerTile／p：カーソルの画面の座標 */
export function drawRiteHover(g, combat, tile, p, B) {
  const font = B.ui.fontFamily;
  if (!tile || !p) return;
  const d = combat.riteDangerAt?.(tile.tx, tile.ty);
  if (!d) return;
  const text = d.kind === 'hunger' ? `♥ 入ると捧げられる（飢えた${d.label}・あと ${d.left} ターン）` : `♥ 儀式が終わる瞬間にここにいると、捧げられる（あと ${d.left} ターン）`;
  g.save();
  g.font = `700 13px ${font}`;
  const w = g.measureText(text).width + 20;
  const x = Math.max(4, Math.min(B.render.logicalWidth - w - 4, p.x + 16));
  const y = p.y + 22;
  g.fillStyle = 'rgba(40, 0, 16, 0.88)';
  g.strokeStyle = d.kind === 'hunger' ? '#ff2d6a' : '#ff7ab8';
  g.lineWidth = 1.5;
  g.beginPath();
  g.rect(x, y - 13, w, 26);
  g.fill();
  g.stroke();
  g.fillStyle = '#ffe3f2';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(text, x + 10, y);
  g.restore();
}
