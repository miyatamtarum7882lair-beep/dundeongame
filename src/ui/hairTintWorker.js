// File: src/ui/hairTintWorker.js
// 髪の色の塗り替えを、画面と別の所（Worker）で計算する（2026-12-27）。1 枚 20〜40ms かかり、階に入るとき・題名で、画面が止まっていた。
//   受け取る：{ id, bitmap（もとの絵）, hex }　返す：{ id, bitmap（塗り替えた絵） } か { id, error }
import { tintPixels } from './hairTint.js';

self.onmessage = ({ data: { id, bitmap, hex } }) => {
  try {
    const cv = new OffscreenCanvas(bitmap.width, bitmap.height);
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.drawImage(bitmap, 0, 0);
    bitmap.close();
    const img = g.getImageData(0, 0, cv.width, cv.height);
    tintPixels(img.data, hex);
    g.putImageData(img, 0, 0);
    const out = cv.transferToImageBitmap();
    self.postMessage({ id, bitmap: out }, [out]);
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
};
