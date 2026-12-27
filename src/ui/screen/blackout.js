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

  function drawBlackout(g) {
    if (blackout.a <= 0) return;
    g.save();
    g.globalAlpha = Math.min(1, blackout.a);
    g.fillStyle = '#000000';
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
