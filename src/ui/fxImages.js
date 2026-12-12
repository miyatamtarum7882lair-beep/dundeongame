// File: src/ui/fxImages.js
// 演出の画像（public/assets/fx/<名前>.png）を、使うときに読みこむ（2026-12-13）。
//   読みこめたら、絵のある範囲（透明でない所の外枠 box）も測っておく。画像の余白に左右されずに、絵の端で位置を合わせるため。
//   無い画像は null のまま（呼ぶ側は、コードの絵で描く）

const cache = new Map();

/** @returns {{ im: HTMLImageElement, w: number, h: number, box: { x0: number, y0: number, x1: number, y1: number } } | null} */
export function fxImg(name) {
  let e = cache.get(name);
  if (!e) {
    e = { ready: null };
    cache.set(name, e);
    if (typeof Image !== 'undefined') {
      const im = new Image();
      im.onload = () => { e.ready = { im, w: im.width, h: im.height, box: measure(im) }; };
      im.onerror = () => {};
      im.src = `assets/fx/${name}.png`;
    }
  }
  return e.ready;
}

/** 透明でない所の外枠 */
function measure(im) {
  const full = { x0: 0, y0: 0, x1: im.width, y1: im.height };
  if (typeof document === 'undefined') return full;
  try {
    const cv = document.createElement('canvas');
    cv.width = im.width;
    cv.height = im.height;
    const c = cv.getContext('2d', { willReadFrequently: true });
    c.drawImage(im, 0, 0);
    const d = c.getImageData(0, 0, im.width, im.height).data;
    let x0 = im.width, y0 = im.height, x1 = -1, y1 = -1;
    for (let y = 0; y < im.height; y++) {
      for (let x = 0; x < im.width; x++) {
        if (d[(y * im.width + x) * 4 + 3] > 24) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    return x1 < 0 ? full : { x0, y0, x1: x1 + 1, y1: y1 + 1 };
  } catch {
    return full;
  }
}

/**
 * 絵の範囲（box）を、画面の点 (ax, ay) に合わせて描く。
 *   fx・fy：box の中のどこを (ax, ay) に合わせるか（0 = 左・上、1 = 右・下）。h：box の高さを何 px にするか
 */
export function drawFxBox(g, img, ax, ay, h, fx = 0.5, fy = 0.5) {
  const { im, box } = img;
  const s = h / (box.y1 - box.y0);
  const bw = (box.x1 - box.x0) * s;
  const x = ax - fx * bw - box.x0 * s;
  const y = ay - fy * h - box.y0 * s;
  g.drawImage(im, x, y, im.width * s, im.height * s);
  return { s, bw };
}

/** 9 分割で伸ばして描く（四すみ c px はそのまま） */
export function drawNineSlice(g, img, x, y, w, h, c = 64, drawC = c) {
  const { im } = img;
  const W = im.width;
  const H = im.height;
  const sx = [0, c, W - c, W];
  const sy = [0, c, H - c, H];
  const dx = [x, x + drawC, x + w - drawC, x + w];
  const dy = [y, y + drawC, y + h - drawC, y + h];
  for (let r = 0; r < 3; r++) {
    for (let k = 0; k < 3; k++) {
      const sw = sx[k + 1] - sx[k];
      const sh = sy[r + 1] - sy[r];
      const dw = dx[k + 1] - dx[k];
      const dh = dy[r + 1] - dy[r];
      if (sw > 0 && sh > 0 && dw > 0 && dh > 0) g.drawImage(im, sx[k], sy[r], sw, sh, dx[k], dy[r], dw, dh);
    }
  }
}
