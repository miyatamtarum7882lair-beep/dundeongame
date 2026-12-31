// File: src/ui/screen/blackout.js
// 敗北の暗転（一時停止の小窓は ui/pauseView.js）

export function createBlackout({ B, exploration }) {
  // ---- 敗北の暗転：倒れたらだんだん暗くなり、吸い尽くされたあと真っ暗になってから回想へ ----
  const blackout = { a: 0, target: 0, rate: 0, hold: 0, then: null };

  function liftBlackout(sec = 1.2) {
    Object.assign(blackout, { target: 0, rate: Math.max(0.05, blackout.a) / sec, then: null });
  }

  function updateBlackout(dt) {
    const b = blackout;
    if (b.a < b.target) b.a = Math.min(b.target, b.a + b.rate * dt);
    else if (b.a > b.target) b.a = Math.max(b.target, b.a - b.rate * dt);
    if (b.then && b.a >= 1) {
      b.hold -= dt;
      if (b.hold <= 0) { const fn = b.then; b.then = null; fn(); }
    }
  }

  /** spot：明るく残す所 { x, y, r, k }（力を奪う子の、ばら窓。2026-12-31）。まっ暗にする所では、いっしょに暗くなる */
  function drawBlackout(g, spot = null) {
    if (blackout.a <= 0) return;
    const a = Math.min(1, blackout.a);
    const hole = spot ? spot.k * Math.max(0, Math.min(1, (0.8 - a) / 0.25)) : 0;
    g.save();
    if (hole > 0) {
      const s = g.createRadialGradient(spot.x, spot.y, spot.r * 0.4, spot.x, spot.y, spot.r);
      s.addColorStop(0, `rgba(0, 0, 0, ${a * (1 - hole)})`);
      s.addColorStop(1, `rgba(0, 0, 0, ${a})`);
      g.fillStyle = s;
    } else {
      g.globalAlpha = a;
      g.fillStyle = '#000000';
    }
    g.fillRect(0, 0, B.render.logicalWidth, B.render.logicalHeight);
    g.restore();
  }

  // 敗北：吸われているあいだは、まだ見える暗さまで。終わりに、まっ暗へ
  exploration.on('defeatStart', () => {
    Object.assign(blackout, { target: 0.5, rate: 0.5 / 6, then: null });
  });
  exploration.defeatFade = (fn) => {
    Object.assign(blackout, { target: 1, rate: Math.max(0.2, 1 - blackout.a) / 2.4, hold: 0.6, then: fn });
  };

  return { blackout, liftBlackout, updateBlackout, drawBlackout };
}
