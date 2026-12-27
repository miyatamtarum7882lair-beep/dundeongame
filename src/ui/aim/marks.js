// File: src/ui/aim/marks.js
// ねらいの印：輪・矢印・高さの札・チップの説明
import { standLow, standTop, hasLevels, stairAt, reachOk } from '../../dungeon/levels.js';

// ---- 段差（2026-12-13）：攻撃準備のあいだ、主人公から見た高さを床に塗る ----
//   高い床：あたたかい色（段の数だけ濃く）・低い床：青・階段と梯子：白い枠。主人公と同じ高さは塗らない
const LV = { up: '#ffc46b', down: '#6f9dff', stair: '#ffffff' };

/** ねらいの印：輪・矢印・高さの札・チップの説明 */
export function createAimMarks({ B, exploration, effects }) {
  function heroLevels() {
    const h = exploration.hero;
    const m = exploration.map;
    return { lo: standLow(m, h.tx, h.ty), hi: standTop(m, h.tx, h.ty) };
  }

  function drawLevels(g) {
    const m = exploration.map;
    if (!hasLevels(m)) return;
    const h = exploration.hero;
    const me = heroLevels();
    const R = 11;
    const tiles = [];
    for (let y = h.ty - R; y <= h.ty + R; y++) {
      for (let x = h.tx - R; x <= h.tx + R; x++) {
        if (x < 0 || y < 0 || x >= m.w || y >= m.h || !m.isWalkable(x, y) || !m.isVisible(x, y)) continue;
        const st = stairAt(m, x, y);
        if (st) { tiles.push({ tx: x, ty: y, color: LV.stair, a: 0.1, la: 0.85, w: 2 }); continue; }
        const lo = standLow(m, x, y);
        const hi = standTop(m, x, y);
        if (lo > me.hi) tiles.push({ tx: x, ty: y, color: LV.up, a: Math.min(0.32, 0.14 * (lo - me.hi) + 0.1), la: 0.55, w: 1.5 });
        else if (hi < me.lo) tiles.push({ tx: x, ty: y, color: LV.down, a: Math.min(0.32, 0.14 * (me.lo - hi) + 0.1), la: 0.5, w: 1.5 });
      }
    }
    effects.drawTiles(g, tiles, { inset: 2 });
  }

  /** 名札に添える高さ：主人公と触れ合えない（高台の上・下）なら ▲ 上の段／▼ 下の段 */
  function levelNote(u) {
    const m = exploration.map;
    const h = exploration.hero;
    if (!hasLevels(m) || reachOk(m, h.tx, h.ty, u.tx, u.ty)) return '';
    return standLow(m, u.tx, u.ty) > standTop(m, h.tx, h.ty) ? '▲ 上の段' : '▼ 下の段';
  }

  /** 主人公の足もとから、向きの矢印 */
  function arrow(g, hs, sc0, dir, color) {
    const T = B.tile.size;
    const len = T * 0.9 * sc0;
    const n = Math.hypot(dir.dx, dir.dy * 0.6);
    const ux = dir.dx / n;
    const uy = (dir.dy * 0.6) / n;
    const x0 = hs.x + ux * T * 0.3 * sc0;
    const y0 = hs.y - 8 + uy * T * 0.3 * sc0;
    const x1 = x0 + ux * len;
    const y1 = y0 + uy * len;
    g.save();
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.globalAlpha = 0.9;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    const ang = Math.atan2(y1 - y0, x1 - x0);
    g.beginPath();
    g.moveTo(x1 + Math.cos(ang) * 10, y1 + Math.sin(ang) * 10);
    g.lineTo(x1 + Math.cos(ang + 2.4) * 12, y1 + Math.sin(ang + 2.4) * 12);
    g.lineTo(x1 + Math.cos(ang - 2.4) * 12, y1 + Math.sin(ang - 2.4) * 12);
    g.closePath();
    g.fill();
    g.restore();
  }

  function ring(g, x, y, sc, color, width, glow = 0) {
    const T = B.tile.size;
    g.save();
    g.strokeStyle = color;
    g.lineWidth = width;
    g.globalAlpha = 0.95;
    g.beginPath();
    g.ellipse(x, y - 2, T * 0.42 * sc, T * 0.17 * sc, 0, 0, Math.PI * 2);
    g.stroke();
    if (glow > 0) {
      g.globalAlpha = glow * 0.5;
      g.fillStyle = color;
      g.fill();
    }
    g.restore();
  }

  return { drawLevels, ring, arrow, levelNote };
}
