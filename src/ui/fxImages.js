// File: src/ui/fxImages.js
// 演出の画像（public/assets/fx/<名前>.png）を、使うときに読みこむ（2026-12-13）。
//   読みこめたら、絵のある範囲（透明でない所の外枠 box）も測っておく。画像の余白に左右されずに、絵の端で位置を合わせるため。
//   無い画像は null のまま（呼ぶ側は、コードの絵で描く）

const cache = new Map();

/** @returns {{ im: HTMLImageElement, w: number, h: number, box: { x0: number, y0: number, x1: number, y1: number } } | null} */
export function fxImg(name) {
  const e = cache.get(name);
  if (e) return e.ready;
  void read(name);
  return null;
}

function read(name) {
  const e = { ready: null };
  cache.set(name, e);
  if (typeof Image === 'undefined') return Promise.resolve();
  return new Promise((done) => {
    const im = new Image();
    // 絵をほどくのは、うらで（2026-12-27）。前は、大きさを測るときに、その場でほどいて、起動のときに合わせて 0.3 秒ほど止まっていた
    im.onload = async () => { await im.decode?.().catch(() => {}); e.ready = { im, w: im.width, h: im.height, box: measure(im) }; done(); };
    im.onerror = () => done();
    im.src = `assets/fx/${name}.png`;
  });
}

// ---- 先に読んでおく絵（2026-12-27）：前は、起動のときに 80 枚ほど、まとめて読んでいた ----
//   いまは名前だけを覚えて、題名の画面を出たあと（startFxPreload）、2 枚ずつ読む。それより前に使えば、そのとき読む（fxImg）
const later = [];
let started = false;
/** はじめの 1 回から絵で出したい物の名前（各 〜Fx.js の、読みこまれたときに） */
export function fxPreload(...names) {
  later.push(...names);
  if (started) void readLater();
}
export function startFxPreload() {
  if (started) return;
  started = true;
  void readLater();
  void readLater();
}
async function readLater() {
  while (later.length) {
    const name = later.shift();
    if (!cache.has(name)) await read(name);
  }
}

/** 透明でない所の外枠 */
function measure(im) {
  const full = { x0: 0, y0: 0, x1: im.width, y1: im.height };
  if (typeof document === 'undefined') return full;
  try {
    // 2026-12-14：小さく縮めて測る（大きな画像をそのまま 1 ピクセルずつ見ると、読みこんだ瞬間に 30ms ほど止まっていた）。
    //   縮めた 1 ピクセル分だけ外側へ丸めるので、絵の端が欠けることはない
    const k = Math.min(1, 256 / Math.max(im.width, im.height));
    const w = Math.max(1, Math.round(im.width * k));
    const h = Math.max(1, Math.round(im.height * k));
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const c = cv.getContext('2d', { willReadFrequently: true });
    c.drawImage(im, 0, 0, w, h);
    const d = c.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (d[(y * w + x) * 4 + 3] > (k < 1 ? 6 : 24)) {   // 縮めると、ふちの薄い所は平均されて薄くなるので、しきいを下げる
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return full;
    const sx = im.width / w;
    const sy = im.height / h;
    return { x0: Math.max(0, Math.floor(x0 * sx)), y0: Math.max(0, Math.floor(y0 * sy)), x1: Math.min(im.width, Math.ceil((x1 + 1) * sx)), y1: Math.min(im.height, Math.ceil((y1 + 1) * sy)) };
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

/** 絵の中の点 (px, py)（画像の画素）を、画面の点 (ax, ay) に合わせて、倍率 s で描く（形ちがいの 2 枚を、同じ点・同じ倍率で重ねるとき） */
export function drawFxAt(g, img, ax, ay, s, px, py) {
  const { im } = img;
  g.drawImage(im, ax - px * s, ay - py * s, im.width * s, im.height * s);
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

/**
 * 2 枚の絵を、なめらかに替える（p = 0：a、1：b。まん中では両方を濃く重ねて、うしろを透かさない）。b が無ければ、a だけ。
 *   draw(絵)：その絵を描く（置き場所・大きさは、呼ぶ側が決める）。2026-12-20：手・足・口・太ももの演出に、同じ物があったので、ここへ
 */
export function drawFxMorph(g, a, b, p, draw) {
  const q = b ? Math.max(0, Math.min(1, p)) : 0;
  const a0 = g.globalAlpha;
  if (q < 0.999) { g.globalAlpha = a0 * Math.min(1, 2 * (1 - q)); draw(a); }
  if (q > 0.001) { g.globalAlpha = a0 * Math.min(1, 2 * q); draw(b); }
  g.globalAlpha = a0;
}
