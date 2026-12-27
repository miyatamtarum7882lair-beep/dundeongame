// File: src/ui/aim/drag.js
// 長押しと、引っぱってねらう板
import { padCell } from '../../core/input.js';
import { dir8 } from './dir8.js';

/** 長押しと、引っぱってねらう板 */
export function createAimDrag({ B, input, exploration, combat, battleFx, viewZoom, effects, A, st, ring, arrow, heroScreen }) {
  /** 長押しの最中（2026-12-09）：押した所に、満ちていく輪。満ちたら時間が止まる。なぞれば消える（フリック・移動へ） */
  function drawHold(g, { x, y, k, color = '#3dff7a' }) {
    const R = A().holdCueR ?? 18;
    const a0 = -Math.PI / 2;
    g.save();
    g.globalAlpha = 0.35 + 0.5 * k;
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(10, 0, 20, 0.7)';
    g.lineWidth = 6;
    g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = color;
    g.lineWidth = 3.5;
    g.beginPath(); g.arc(x, y, R, a0, a0 + Math.PI * 2 * k); g.stroke();
    g.fillStyle = color;
    g.globalAlpha = 0.25 + 0.6 * k;
    g.beginPath(); g.arc(x, y, 2.5 + 3 * k, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  /** なぞっている最中（攻撃準備の外）：離すと、どこへ攻撃するか。当たるマス・矢印・当たる子の輪（2026-12-08） */
  function dragDir() {
    const pr = input.press;
    if (st.active || !pr || pr.aim || !input.gestures) return null;
    const p = input.pointer;
    const vx = p.x - pr.x;
    const vy = p.y - pr.y;
    const S = A().padPx ?? 0;
    if (S > 0) { const c = padCell(vx, vy, S); return c.dx || c.dy ? dir8(c.dx, c.dy) : null; }   // 3×3 のます目（2026-12-21）
    if (Math.hypot(vx, vy) < (A().flickPx ?? 26)) return null;
    return dir8(vx, vy);
  }

  /**
   * 押した所の 3×3 のます目（2026-12-21）：なぞったますの向きへ攻撃。まん中へ戻して離すと、やめる。
   *   押してすぐ（padShowMs）か、少し動かしたら出る。長押しの攻撃準備に入ったら、消える
   */
  function padInfo() {
    const pr = input.press;
    const S = A().padPx ?? 0;
    if (!(S > 0) || st.active || !pr || pr.aim || !input.gestures) return null;
    const p = input.pointer;
    const c = padCell(p.x - pr.x, p.y - pr.y, S);
    const left = (pr.maxD ?? 0) >= S / 2;   // いちど、まん中から出た
    const age = (performance.now() - pr.t) / 1000;
    if (!left && age < (A().padShowMs ?? 90) / 1000) return null;
    return { pr, S, c, left, age };
  }

  function drawPad(g, pv) {
    const I = padInfo();
    if (!I) return;
    const { pr, S, c, left, age } = I;
    const GLYPH = ['↖', '↑', '↗', '←', '', '→', '↙', '↓', '↘'];
    const ok = pv && !pv.why;
    const pop = Math.min(1, age / 0.1);
    g.save();
    g.translate(pr.x, pr.y);
    g.scale(0.85 + 0.15 * pop, 0.85 + 0.15 * pop);
    g.globalAlpha = 0.25 + 0.75 * pop;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const on = c.dx === i && c.dy === j;
      const mid = i === 0 && j === 0;
      const x = i * S - S / 2 + 2;
      const y = j * S - S / 2 + 2;
      g.beginPath(); g.roundRect(x, y, S - 4, S - 4, 7);
      g.fillStyle = mid ? (on && left ? 'rgba(255, 90, 120, 0.5)' : 'rgba(30, 16, 40, 0.5)') : on ? (ok ? 'rgba(61, 255, 122, 0.42)' : 'rgba(201, 195, 217, 0.4)') : 'rgba(30, 16, 40, 0.42)';
      g.fill();
      g.lineWidth = on ? 3 : 1.2;
      g.strokeStyle = mid ? (on && left ? '#ff5a78' : 'rgba(255, 255, 255, 0.45)') : on ? (ok ? '#3dff7a' : '#c9c3d9') : 'rgba(255, 255, 255, 0.4)';
      g.stroke();
      g.fillStyle = on ? '#ffffff' : 'rgba(255, 255, 255, 0.7)';
      if (mid) {
        g.font = `bold ${left ? 11 : 10}px ${B.ui.fontFamily}`;
        g.fillText(left ? '✕ やめる' : '・', 0, 0);
      } else {
        g.font = `bold ${on ? 20 : 15}px ${B.ui.fontFamily}`;
        g.fillText(GLYPH[(j + 1) * 3 + (i + 1)], i * S, j * S);
      }
    }
    g.restore();
  }

  function drawDrag(g) {
    const d = dragDir();
    if (!d) { drawPad(g, null); return; }
    drawPad(g, combat.aimPreview(null, d.dx, d.dy));
    const pr = input.press;
    const p = input.pointer;
    const pv = combat.aimPreview(null, d.dx, d.dy);
    const col = pv.why ? '#c9c3d9' : '#3dff7a';
    effects.drawTiles(g, pv.tiles, { color: col, fillA: 0.32, lineA: 1, width: 3 });
    const hero = exploration.hero;
    const hs = heroScreen();
    const sc0 = viewZoom.scaleAt?.(battleFx.toScreenRaw(combat.feetAt(hero).x, combat.feetAt(hero).y)) * (viewZoom.k ?? 1) || 1;
    arrow(g, hs, sc0, d, col);
    for (const u of pv.targets) {
      const fw = combat.feetAt(u);
      const f = battleFx.toScreen(fw.x, fw.y);
      const sc = viewZoom.scaleAt?.(battleFx.toScreenRaw(fw.x, fw.y)) * (viewZoom.k ?? 1) || 1;
      ring(g, f.x, f.y, sc, '#ff2d6f', 4, 0.6);
    }
    // なぞった線と、指先の札
    g.save();
    g.strokeStyle = col;
    g.globalAlpha = 0.6;
    g.lineWidth = 2;
    g.setLineDash([5, 4]);
    g.beginPath(); g.moveTo(pr.x, pr.y); g.lineTo(p.x, p.y); g.stroke();
    g.setLineDash([]);
    const text = pv.why ? `✕ ${pv.why}` : pv.targets.length ? `⚔ 離すと攻撃（${pv.targets.length} 人）` : '⚔ 離すと空振り';
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const w = g.measureText(text).width + 16;
    g.globalAlpha = 0.92;
    g.fillStyle = 'rgba(20, 10, 30, 0.88)';
    g.beginPath(); g.roundRect(p.x - w / 2, p.y - 36, w, 20, 6); g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = col;
    g.lineWidth = 1.5;
    g.stroke();
    g.fillStyle = '#ffffff';
    g.fillText(text, p.x, p.y - 26);
    g.restore();
  }

  return { drawDrag, drawHold, dragDir };
}
