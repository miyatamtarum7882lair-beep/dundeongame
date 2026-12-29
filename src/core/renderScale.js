// File: src/core/renderScale.js
// ドット層（マップとキャラ。補間なし）と高解像度層（演出と文字。画面の実ピクセル・補間あり）を重ねる。
// どちらも、描画コードは論理座標（1280×720）で書く。
// 2026-12-30：ドット層も、画面の実ピクセルまで細かくした（balance の render.worldRes・設定 mapFine）。
//   前は 1280×720 に描いて、画面へ引きのばしていたので、大きな画面ほど、顔や髪の点が欠けて粗く見えた。倍率は layers.worldK

export function createLayers(container, B) {
  container.style.position = 'absolute';

  const pixel = document.createElement('canvas');
  const hires = document.createElement('canvas');
  for (const canvas of [pixel, hires]) {
    canvas.style.position = 'absolute';
    canvas.style.left = '0';
    canvas.style.top = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
  }
  pixel.style.imageRendering = 'pixelated';
  container.append(pixel, hires);

  pixel.width = B.render.logicalWidth;
  pixel.height = B.render.logicalHeight;

  return {
    container,
    pixel,
    hires,
    gPixel: pixel.getContext('2d'),
    gHires: hires.getContext('2d'),
    scale: 1
  };
}

// 起動時と、ウィンドウのリサイズのたびに呼ぶ
// fine：ドット層を細かく描くか（設定 mapFine。切ると、前と同じ 1280×720）
export function fitLayers(layers, B, integerOnly = false, fine = true) {
  const lw = B.render.logicalWidth;
  const lh = B.render.logicalHeight;

  let scale = Math.min(window.innerWidth / lw, window.innerHeight / lh);
  if (integerOnly && scale >= 1) scale = Math.floor(scale);
  const cssW = Math.floor(lw * scale);
  const cssH = Math.floor(lh * scale);

  const style = layers.container.style;
  style.width = `${cssW}px`;
  style.height = `${cssH}px`;
  style.left = `${Math.floor((window.innerWidth - cssW) / 2)}px`;
  style.top = `${Math.floor((window.innerHeight - cssH) / 2)}px`;

  // 高解像度層は、画面の実ピクセルに合わせる（負荷を抑えるため上限あり）
  const dpr = Math.min(window.devicePixelRatio || 1, B.hires.maxDpr);
  resize(layers.hires, cssW * dpr, cssH * dpr);
  const k = worldScale(layers.hires.width / lw, fine ? B.render.worldRes : 1);
  layers.worldK = k;
  resize(layers.pixel, lw * k, lh * k);
  layers.scale = scale;
  return layers;
}

/** 大きさが変わるときだけ入れる（同じ大きさでも、入れ直すと、絵が消えて作り直しになる） */
function resize(canvas, w, h) {
  const [pw, ph] = [Math.round(w), Math.round(h)];
  if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
}

/** ドット層の細かさ（論理 1 に、何画素か）。画面の実ピクセル（screen）より細かくはしない。max：上限 */
export const worldScale = (screen, max = 1) => Math.max(1, Math.min(max, screen));

// 毎フレームの最初に呼ぶ。戻り値の gPixel と gHires に描く
export function beginFrame(layers, B) {
  const lw = B.render.logicalWidth;
  const lh = B.render.logicalHeight;
  const { gPixel, gHires, pixel, hires } = layers;

  gPixel.setTransform(pixel.width / lw, 0, 0, pixel.height / lh, 0, 0);
  gPixel.imageSmoothingEnabled = false;
  gPixel.clearRect(0, 0, lw, lh);

  gHires.setTransform(hires.width / lw, 0, 0, hires.height / lh, 0, 0);
  gHires.imageSmoothingEnabled = true;
  gHires.imageSmoothingQuality = 'high';
  gHires.clearRect(0, 0, lw, lh);

  return { gPixel, gHires };
}

// マウスの画面座標 → 論理座標。layers.hires を渡す
export function clientToLogical(canvas, B, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (clientX - rect.left) * (B.render.logicalWidth / rect.width),
    y: (clientY - rect.top) * (B.render.logicalHeight / rect.height)
  };
}