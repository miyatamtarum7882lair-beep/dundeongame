// File: src/ui/overlays/tiles.js
// 特別なマスと、予告のマス
import { viewZoom } from '../viewZoom.js';

/** 特別なマスと、予告のマス */
export function createTileOverlays({ battleFx, B, combat, exploration, clock, isTitle, liftXY, depthAt, depthS, behind, drawCauldronPots, drawNpcBinds, drawNpcAbsorbs, drawKissStatues, drawTrapCage, drawPartAltars, drawFountain }) {
  function drawSpecialTiles(g) {
    drawCauldronPots(g);   // 大釜の中身（2026-12-02）
    drawNpcBinds(g);   // 冒険者が吸われている（2026-12-01）
    drawNpcAbsorbs(g);   // 冒険者の吸収（2026-12-02）
    drawFountain(g);
    drawPartAltars(g);   // 部位の祭壇（2026-12-03）
    drawKissStatues(g);
    drawTrapCage(g);
    const tiles = exploration.specialTiles ?? [];
    if (!tiles.length) return;
    const T = B.tile.size;
    const t = clock.time;
    for (const tile of tiles) {
      if (!exploration.map.explored[tile.y * exploration.map.w + tile.x]) continue;
      if (viewZoom.hiddenAt?.(tile.x, tile.y)) continue;   // 手前の壁・高い台・橋に隠れている（2026-12-31）
      const wx = tile.x * T + T / 2, wy = tile.y * T + T - 10;
      const p = battleFx.toScreen(...liftXY(tile.x, tile.y, wx, wy)), k = depthS(wx, wy);
      behind(g, [p.x - 44 * k, p.y - 96 * k, p.x + 44 * k, p.y + 26 * k], tile.y, (f) => {
        f.save();
        depthAt(f, f.getTransform(), p, wx, wy);
        drawSpecialTile(f, tile, p, t);
        f.restore();
      });
    }
  }

  /** 特別なマス 1 つ。p：足もとの画面の点 */
  function drawSpecialTile(g, tile, p, t) {
      if (tile.kind === 'soulScent') {
        // 魂の残り香：その子の色の、ゆらめく甘い霧とハート（期限が近いほど薄く）
        const vis = exploration.map.isVisible(tile.x, tile.y);
        const left = Math.max(0, Math.min(1, ((tile.untilTurn ?? 0) - exploration.turnCount) / (B.elite.traits.soulScent.turns || 1)));
        const bob = Math.sin(t * 2.5 + tile.x + tile.y) * 3;
        g.save();
        g.globalAlpha = (vis ? 0.75 : 0.3) * (0.35 + 0.65 * left);
        const glow = g.createRadialGradient(p.x, p.y - 10, 2, p.x, p.y - 10, 26);
        glow.addColorStop(0, tile.color ?? '#ff7ac0');
        glow.addColorStop(1, 'rgba(255, 122, 192, 0)');
        g.fillStyle = glow;
        g.beginPath();
        g.ellipse(p.x, p.y - 8, 26, 14, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = tile.color ?? '#ff7ac0';
        g.font = `bold 16px ${B.ui.fontFamily}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('♡', p.x, p.y - 22 + bob);
        g.restore();
        return;
      }
      if (tile.kind === 'altar') {
        // 祭壇：白い光の柱と、浮かぶ眼のしるし
        const vis = exploration.map.isVisible(tile.x, tile.y);
        const bob = Math.sin(t * 2 + tile.x) * 3;
        g.save();
        g.globalAlpha = vis ? 1 : 0.4;
        g.fillStyle = 'rgba(60, 40, 70, 0.95)';
        g.strokeStyle = '#fff6c8';
        g.lineWidth = 2;
        g.beginPath();
        g.roundRect(p.x - 16, p.y - 18, 32, 18, 4);
        g.fill();
        g.stroke();
        const glow = g.createLinearGradient(p.x, p.y - 80, p.x, p.y - 18);
        glow.addColorStop(0, 'rgba(255, 246, 200, 0)');
        glow.addColorStop(1, `rgba(255, 246, 200, ${0.35 + 0.15 * Math.sin(t * 3)})`);
        g.fillStyle = glow;
        g.fillRect(p.x - 12, p.y - 80, 24, 62);
        g.shadowColor = '#fff6c8';
        g.shadowBlur = 14;
        g.fillStyle = '#fff6c8';
        g.font = `bold 22px ${B.ui.fontFamily}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('◉', p.x, p.y - 40 + bob);
        g.restore();
        return;
      }
      const pulse = 0.55 + 0.45 * Math.sin(t * 4 + tile.x);
      const color = tile.kind === 'roulette' ? '#ffd36b' : '#ffcf4f';
      g.save();
      g.translate(p.x, p.y);
      g.scale(1, 0.42);
      g.globalAlpha = exploration.map.isVisible(tile.x, tile.y) ? 0.5 + 0.35 * pulse : 0.3;
      g.strokeStyle = color;
      g.lineWidth = 3;
      g.shadowColor = color;
      g.shadowBlur = 12;
      g.beginPath();
      g.arc(0, 0, 24, 0, Math.PI * 2);
      g.stroke();
      if (tile.kind === 'roulette') {
        g.rotate(t * 2);
        for (let i = 0; i < 8; i++) {
          g.fillStyle = i % 2 ? '#ff4fa3' : '#ffd36b';
          g.beginPath();
          g.moveTo(0, 0);
          g.arc(0, 0, 18, (i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2);
          g.closePath();
          g.globalAlpha *= 0.9;
          g.fill();
        }
      } else {
        g.setLineDash([6, 4]);
        g.lineDashOffset = -t * 20;
        g.beginPath();
        g.arc(0, 0, 30, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
        g.fillStyle = color;
        g.font = 'bold 22px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('♥', 0, 0);
      }
      g.restore();
  }

  // 予告のマス（2026-11-23。combat.warnTile）：床に光る印と、ひとこと
  function drawWarnTiles(g) {
    if (isTitle() || !exploration.map || exploration.base) return;
    const list = combat.activeWarnTiles?.() ?? [];
    if (!list.length) return;
    const T = B.tile.size;
    const pulse = 0.5 + 0.5 * Math.sin(clock.time * 7);
    const g0 = g;
    g = viewZoom.groundBegin(g0, B.render.logicalWidth, B.render.logicalHeight);   // 地面のマス：寄り・傾き・遠近（2026-12-02）
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const lifted = [];
    for (const t of list) {
      const s = battleFx.toScreenRaw(t.x * T, t.y * T);
      const lift = viewZoom.persp.on ? combat.liftOf({ tx: t.x, ty: t.y }) : 0;   // 高い床・段・地下のマス：その高さに、あとで（2026-12-03）
      if (lift) { lifted.push({ t, s, lift }); continue; }
      g.globalAlpha = 0.25 + 0.3 * pulse;
      g.fillStyle = t.color;
      g.beginPath();
      g.roundRect?.(s.x + 3, s.y + 3, T - 6, T - 6, 8);
      g.fill();
      g.globalAlpha = 0.6 + 0.4 * pulse;
      g.strokeStyle = t.color;
      g.lineWidth = 3;
      g.stroke();
      if (t.label) {
        g.globalAlpha = 1;
        g.fillStyle = '#ffffff';
        const lb = t.label;
        viewZoom.textAt(g, s.x + T / 2, s.y + T / 2, (gc, px, py) => { gc.font = `bold 13px ${B.ui.fontFamily}`; gc.textAlign = 'center'; gc.textBaseline = 'middle'; gc.fillStyle = '#ffffff'; gc.fillText(lb, px, py); });
      }
    }
    viewZoom.groundEnd(g0, g);
    for (const { t, s, lift } of lifted) {
      g0.save();
      viewZoom.drawUnder(g0, (gc) => {   // 2026-12-23：キャラの足の下に
        gc.save();
        viewZoom.liftedRectPath(gc, s.x + 3, s.y + 3, T - 6, T - 6, lift);
        gc.globalAlpha = 0.25 + 0.3 * pulse;
        gc.fillStyle = t.color;
        gc.fill();
        gc.globalAlpha = 0.6 + 0.4 * pulse;
        gc.strokeStyle = t.color;
        gc.lineWidth = 3;
        gc.stroke();
        gc.restore();
      });
      if (t.label) {
        const q = viewZoom.liftedAt(s.x + T / 2, s.y + T / 2, lift);
        g0.globalAlpha = 1;
        g0.font = `bold 13px ${B.ui.fontFamily}`;
        g0.textAlign = 'center';
        g0.textBaseline = 'middle';
        g0.fillStyle = '#ffffff';
        g0.fillText(t.label, q.x, q.y);
      }
      g0.restore();
    }
  }

  return { drawSpecialTiles, drawWarnTiles };
}
