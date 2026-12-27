// File: src/ui/overlays/sky.js
// 画面ぜんたいの色と暗さ：夜・夕暮れ・暗闇・夢の霧

/** 画面ぜんたいの色と暗さ：夜・夕暮れ・暗闇・夢の霧 */
export function createSkyOverlays({ battleFx, B, combat, exploration, clock, isTitle }) {
  function drawNightTint(g) {
    const n = exploration.night;
    if (!n) return;
    const k = n.fallen ? 1 : Math.min(1, n.turns / Math.max(1, n.at));
    const w = B.render.logicalWidth;
    const h = B.render.logicalHeight;
    g.save();
    g.globalAlpha = 0.08 + 0.17 * k;
    g.fillStyle = '#1a0630';
    g.fillRect(0, 0, w, h);
    if (n.fallen) {
      const grad = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
      grad.addColorStop(0, 'rgba(255, 95, 210, 0)');
      grad.addColorStop(1, 'rgba(255, 95, 210, 0.22)');
      g.globalAlpha = 0.8 + 0.2 * Math.sin(clock.time * 1.5);
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    }
    g.restore();
  }

  // 夕暮れの野ばら：日が傾くほど、橙から紫に染まり、主人公のまわりだけが明るい
  function drawDusk(g) {
    const map = exploration.map;
    if (isTitle() || map?.duskR == null || map.theme?.id !== 'duskRoses') return;
    const k = map.duskK ?? 0;
    const hero = exploration.hero;
    const T = B.tile.size;
    const c = battleFx.toScreen(combat.body(hero).x, combat.feetY(hero) - T / 2);
    const W = B.render.logicalWidth;
    const H = B.render.logicalHeight;
    g.save();
    // 空の色：橙 → 茜 → 紫
    const tint = k < 0.5 ? `rgba(255, ${Math.round(150 - 80 * k * 2)}, 70, ${0.08 + 0.12 * k * 2})` : `rgba(${Math.round(255 - 140 * (k - 0.5) * 2)}, 70, ${Math.round(70 + 110 * (k - 0.5) * 2)}, ${0.2 + 0.1 * (k - 0.5) * 2})`;
    g.fillStyle = tint;
    g.fillRect(0, 0, W, H);
    if (k > 0.2) {
      const r = map.duskR * T;
      const grad = g.createRadialGradient(c.x, c.y, r * 0.6, c.x, c.y, r * 1.6);
      grad.addColorStop(0, 'rgba(20, 4, 30, 0)');
      grad.addColorStop(1, `rgba(20, 4, 30, ${(0.85 * (k - 0.2)) / 0.8})`);
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
    }
    g.restore();
  }

  // 暗闇の階：主人公のまわりだけ見える
  function drawDarkness(g) {
    if (isTitle() || exploration.map?.theme?.id !== 'darkness') return;
    const hero = exploration.hero;
    const T = B.tile.size;
    const c = battleFx.toScreen(combat.body(hero).x, combat.feetY(hero) - T / 2);
    const r = B.floorThemes.themes.darkness.fovRadius * T;
    const grad = g.createRadialGradient(c.x, c.y, r * 0.55, c.x, c.y, r * 1.5);
    grad.addColorStop(0, 'rgba(8, 0, 14, 0)');
    grad.addColorStop(1, 'rgba(8, 0, 14, 0.92)');
    g.save();
    g.fillStyle = grad;
    g.fillRect(0, 0, B.render.logicalWidth, B.render.logicalHeight);
    g.restore();
  }

  // 視界を奪う（夢の霧）：主人公のまわりだけが見え、外側は桃色の霧に沈む（ふわふわ揺れる）
  function drawDreamFog(g) {
    const dazzled = false;   // 目がくらむ（白い霧）は外した。夢の霧だけ
    if (isTitle() || (!combat.conditions.has('dreamFog') && !dazzled)) return;
    const hero = exploration.hero;
    const T = B.tile.size;
    const c = battleFx.toScreen(combat.body(hero).x, combat.feetY(hero) - T / 2);
    const t = clock.time;
    const r = T * (B.skillTypes.fog.radius + 0.25 * Math.sin(t * 1.3));
    const grad = g.createRadialGradient(c.x, c.y, r * 0.5, c.x, c.y, r * 1.6);
    grad.addColorStop(0, dazzled ? 'rgba(255, 250, 235, 0)' : 'rgba(255, 170, 220, 0)');
    grad.addColorStop(0.6, dazzled ? 'rgba(255, 245, 220, 0.6)' : 'rgba(255, 140, 205, 0.55)');
    grad.addColorStop(1, dazzled ? 'rgba(255, 236, 200, 0.94)' : 'rgba(120, 40, 110, 0.93)');
    g.save();
    g.fillStyle = grad;
    g.fillRect(0, 0, B.render.logicalWidth, B.render.logicalHeight);
    // 漂うハートの泡
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + t * 0.15;
      const rr = r * (1.25 + 0.25 * Math.sin(t * 0.7 + i));
      g.globalAlpha = 0.35 + 0.25 * Math.sin(t * 2 + i);
      g.fillStyle = i % 2 ? '#ffd6ec' : '#ff9fd0';
      g.beginPath();
      g.arc(c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr * 0.7, 3 + (i % 3), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  return { drawNightTint, drawDusk, drawDarkness, drawDreamFog };
}
