// File: src/ui/overlays/floorThings.js
// 床のトラップ・落ちている物・仕掛けの罠
import { viewZoom } from '../viewZoom.js';
import { FLOOR_TRAPS } from '../../data/floorTraps.js';
import { heartPath, drawTwinkle, RELIC_COLOR, drawChestIcon, drawTreatIcon, drawYarnIcon, drawDropIcon, drawStoneIcon, drawSwordIcon, drawArmorIcon } from './shapes.js';

/** 床のトラップ・落ちている物・仕掛けの罠 */
export function createFloorThings({ battleFx, B, exploration, clock, liftXY, depthAt }) {
  // 見えている床のトラップ（罠見の水晶で見えたもの）：床に光る円と 1 文字（良い効果は水色の縁、悪い効果はピンクの縁）
  function drawFloorTraps(g) {
    const list = (exploration.floorTraps ?? []).filter((t) => t.revealed);
    if (!list.length) return;
    const T = B.tile.size;
    const t = clock.time;
    g.save();
    const m0 = g.getTransform();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const k of list) {
      if (!exploration.map.isVisible(k.x, k.y)) continue;
      if (viewZoom.hiddenAt?.(k.x, k.y)) continue;   // 遠近：手前の壁に隠れている
      const def = FLOOR_TRAPS[k.id];
      if (!def) continue;
      const p = battleFx.toScreen(...liftXY(k.x, k.y, k.x * T + T / 2, k.y * T + T / 2));
      depthAt(g, m0, p, k.x * T + T / 2, k.y * T + T / 2);
      const edge = def.good ? '#9fe3ff' : '#ff4fa3';
      g.globalAlpha = 0.28 + 0.1 * Math.sin(t * 3 + k.x);
      g.fillStyle = def.color;
      g.beginPath();
      g.ellipse(p.x, p.y + 8, T * 0.38, T * 0.2, 0, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 0.9;
      g.strokeStyle = edge;
      g.lineWidth = 2;
      g.setLineDash([4, 3]);
      g.stroke();
      g.setLineDash([]);
      g.font = `bold 15px ${B.ui.fontFamily}`;
      g.fillStyle = edge;
      g.shadowColor = edge;
      g.shadowBlur = 8;
      g.fillText(def.icon, p.x, p.y + 6);
      g.shadowBlur = 0;
    }
    g.restore();
  }

  function drawPickups(g) {
    const list = exploration.pickups ?? [];
    if (!list.length) return;
    const T = B.tile.size;
    const t = clock.time;
    g.save();
    const m0 = g.getTransform();
    for (const pk of list) {
      if (!exploration.map.isVisible(pk.x, pk.y)) continue;
      if (viewZoom.hiddenAt?.(pk.x, pk.y)) continue;   // 遠近：手前の壁に隠れている（2026-12-02）
      const p = battleFx.toScreen(...liftXY(pk.x, pk.y, pk.x * T + T / 2, pk.y * T + T - 14));
      depthAt(g, m0, p, pk.x * T + T / 2, pk.y * T + T - 14);
      const bob = Math.sin(t * 3 + pk.x * 1.7) * 3;
      if (pk.kind === 'gold') {
        g.save();
        g.shadowColor = '#ffd36b';
        g.shadowBlur = 10;
        // 金貨の小山（縁取り・ハートの刻印・つや）
        for (let i = 0; i < 3; i++) {
          const cx = p.x - 8 + i * 8, cy = p.y - 4 - (i === 1 ? 5 : 0) + bob * 0.3;
          g.fillStyle = '#c98a1e';
          g.beginPath();
          g.ellipse(cx, cy + 1.5, 6, 4, 0, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = i === 1 ? '#fff0a8' : '#ffc94a';
          g.beginPath();
          g.ellipse(cx, cy, 6, 4, 0, 0, Math.PI * 2);
          g.fill();
          if (i === 0) g.shadowBlur = 0;
          g.fillStyle = 'rgba(214,120,40,0.75)';
          heartPath(g, cx, cy, 1.8);
          g.fill();
        }
        drawTwinkle(g, p.x + 6 + Math.sin(t * 0.8 + pk.x) * 3, p.y - 13, 2 + Math.sin(t * 1.2 + pk.y) * 0.6, '#fffbe0');
        g.restore();
        continue;
      }
      if (pk.kind === 'levelPotion') {
        // セーフティルームのレベルもどし薬（2026-12-12）：金色の小瓶・ハートの栓・きらめき
        const x = p.x;
        const y = p.y + bob - 8;
        g.save();
        g.shadowColor = '#ffd36b';
        g.shadowBlur = 14;
        g.fillStyle = 'rgba(255,240,190,0.35)';
        g.beginPath();
        g.ellipse(x, p.y + 6, 10, 3.5, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#ffe48a';
        g.strokeStyle = '#a8742a';
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(x, y + 2, 7, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillRect(x - 2.5, y - 9, 5, 6);
        g.strokeRect(x - 2.5, y - 9, 5, 6);
        g.shadowBlur = 0;
        g.fillStyle = '#ff6f9e';
        heartPath(g, x, y - 11, 2.6);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.8)';
        g.beginPath();
        g.ellipse(x - 2.5, y, 1.6, 3, -0.4, 0, Math.PI * 2);
        g.fill();
        drawTwinkle(g, x + 8 + Math.sin(t * 0.9) * 2, y - 8, 2.4 + Math.sin(t * 1.4) * 0.7, '#fffbe0');
        drawTwinkle(g, x - 9, y + 4 + Math.sin(t * 1.1) * 2, 1.6, '#ffe6a8');
        g.restore();
        continue;
      }
      const rare = pk.kind === 'weapon';
      const chest = pk.kind === 'chest';
      const arm = pk.kind === 'weaponItem';
      const mine = pk.kind === 'brattyBait';   // ネコメイドの「おあずけ」の雫（2026-12-01）
      const treat = pk.kind === 'treat';   // トレーナーのごほうび（2026-12-01）
      const yarn = pk.kind === 'catYarn';   // ネコメイドの毛糸玉の罠（2026-12-03）
      const color = treat ? '#ffb020' : mine || yarn ? '#ff5fa8' : chest ? (pk.item?.tier === 'gold' ? '#7ff0ff' : RELIC_COLOR) : rare || arm ? '#ffd36b' : '#9fe3ff';
      const y = p.y - 22 + bob;
      g.save();
      // 足もとの影と、色の灯り（ゆっくり息をするように。点滅はさせない）
      g.globalAlpha = 0.3 + 0.06 * Math.sin(t * 1.6 + pk.x);
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(p.x, p.y, 16, 6, 0, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 0.35;
      g.fillStyle = '#12060f';
      g.beginPath();
      g.ellipse(p.x, p.y, 10 - bob * 0.4, 3.5, 0, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
      g.shadowColor = color;
      g.shadowBlur = 10 + 4 * Math.sin(t * 1.6 + pk.y);
      if (chest) drawChestIcon(g, p.x, y, color, pk.item?.tier === 'gold', t);
      else if (treat) drawTreatIcon(g, p.x, y, color, t);
      else if (yarn) drawYarnIcon(g, p.x, y, color, t);
      else if (mine) drawDropIcon(g, p.x, y, color);
      else if (rare) drawStoneIcon(g, p.x, y, color);
      else if (arm) drawSwordIcon(g, p.x, y, color);
      else drawArmorIcon(g, p.x, y, color);
      g.shadowBlur = 0;
      // きらめき（ゆっくり回る小さな星）
      const sa = t * 0.9 + pk.x * 2.3;
      drawTwinkle(g, p.x + Math.cos(sa) * 15, y - 6 + Math.sin(sa) * 6, 2.5 + Math.sin(t * 1.3 + pk.y) * 0.8, '#fff6fb');
      if (rare && pk.item.plus) {
        g.font = `bold 10px ${B.ui.fontFamily}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = '#ffffff';
        g.fillText(`+${pk.item.plus}`, p.x + 13, y - 12);
      }
      g.restore();
    }
    g.restore();
  }

  function drawTraps(g) {
    const traps = exploration.traps ?? [];
    if (!traps.length) return;
    const T = B.tile.size;
    const t = clock.time;
    g.save();
    const m0 = g.getTransform();
    for (const trap of traps) {
      if (!exploration.map.isVisible(trap.x, trap.y)) continue;
      const p = battleFx.toScreen(...liftXY(trap.x, trap.y, trap.x * T + T / 2, trap.y * T + T - 10));
      depthAt(g, m0, p, trap.x * T + T / 2, trap.y * T + T - 10);
      const pulse = 0.55 + 0.45 * Math.sin(t * 4 + trap.x);
      g.save();
      g.translate(p.x, p.y);
      g.scale(1, 0.42);
      g.globalAlpha = 0.35 + 0.35 * pulse;
      g.strokeStyle = trap.color;
      g.lineWidth = 3;
      g.shadowColor = trap.color;
      g.shadowBlur = 10;
      g.beginPath();
      g.arc(0, 0, 22, 0, Math.PI * 2);
      g.stroke();
      g.rotate(t * 1.5);
      g.beginPath();
      g.moveTo(0, 9);
      g.bezierCurveTo(-14, 0, -10, -11, 0, -4);
      g.bezierCurveTo(10, -11, 14, 0, 0, 9);
      g.stroke();
      g.restore();
    }
    g.restore();
  }

  return { drawFloorTraps, drawPickups, drawTraps };
}
