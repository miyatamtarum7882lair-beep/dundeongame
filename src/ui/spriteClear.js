// File: src/ui/spriteClear.js
// 女の子のドット絵を、煙・霧・技の演出で隠さない（2026-12-04）
//   ドット絵はドット層（gPixel）、演出は高解像度層（gHires）に描くので、演出が上に重なると女の子が見えなくなっていた。
//   演出を裏の絵に描いてから、見えている女の子の体のところだけ、やわらかく薄く抜いて（strength）重ねる。
//   女の子が見えていないときは、裏の絵を使わず、そのまま描く（重くしない）
//   使い方：spriteClear.pass(gHires, girls, (g) => { …演出を g に描く… })
//     girls：[{ x, y, s }]（足もとの画面の座標・大きさ。dungeonView.overlays）
const CFG = { strength: 0.82, rx: 30, ry: 54, lift: 48 };

export function createSpriteClear() {
  let cv = null;
  let g2 = null;
  const api = { enabled: true, pass };   // enabled：確かめ用（スモークで、抜く・抜かないを比べる）

  function layerFor(g) {
    const w = g.canvas.width;
    const h = g.canvas.height;
    if (!cv) {
      // 2026-12-08：ふつうの canvas に（OffscreenCanvas は、毎コマの後始末（FinalizeFrame）が重かった）
      cv = Object.assign(document.createElement('canvas'), { width: w, height: h });
      g2 = cv.getContext('2d');
    }
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    g2.setTransform(1, 0, 0, 1, 0, 0);
    g2.globalAlpha = 1;
    g2.globalCompositeOperation = 'source-over';
    g2.clearRect(0, 0, w, h);
    g2.setTransform(g.getTransform());
    g2.imageSmoothingEnabled = g.imageSmoothingEnabled;
    g2.imageSmoothingQuality = g.imageSmoothingQuality;
    return g2;
  }

  /** 演出を描く（女の子の体のところは、薄く抜いて重ねる） */
  function pass(g, girls, draw) {
    if (!girls?.length || !api.enabled) { draw(g); return; }
    const f = layerFor(g);
    draw(f);
    f.save();
    f.globalCompositeOperation = 'destination-out';
    for (const o of girls) {
      const s = o.s ?? 1;
      f.save();
      f.translate(o.x, o.y - CFG.lift * s);
      f.scale(CFG.rx * s, CFG.ry * s);
      const grad = f.createRadialGradient(0, 0, 0, 0, 0, 1);
      grad.addColorStop(0, `rgba(0, 0, 0, ${CFG.strength})`);
      grad.addColorStop(0.65, `rgba(0, 0, 0, ${CFG.strength * 0.85})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      f.fillStyle = grad;
      f.beginPath();
      f.arc(0, 0, 1, 0, Math.PI * 2);
      f.fill();
      f.restore();
    }
    f.restore();
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.drawImage(cv, 0, 0);
    g.restore();
  }

  return api;
}
