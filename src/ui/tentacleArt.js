// File: src/ui/tentacleArt.js
// 触手の画像（2026-12-17。public/assets/fx/tentacle_*.png。依頼文：docs/fx/tentacle-prompts.md）。
//   tentacle_<型>_body・_tip・_tip_suck：ゲージ・濃さの管・宝石とウェブを吸う触手（ui/statSqueezeFx.js）
//   tentacle_portal：根もとの魔法陣（白とピンク。その子の色に染めて使う）
//   tentacle_swallow_open・_closed・_bulge：冒険者を丸呑みにする触手（ui/swallowFx.js）
//   読みこみ中・無い画像は null（呼ぶ側は、コードの絵で描く）
import { fxImg } from './fxImages.js';

/** その型の 3 枚（胴・開いた先端・吸っている先端）。そろわなければ null */
export function tentacleArt(type) {
  const body = fxImg(`tentacle_${type}_body`);
  const tip = fxImg(`tentacle_${type}_tip`);
  const suck = fxImg(`tentacle_${type}_tip_suck`);
  return body && tip && suck ? { body, tip, suck } : null;
}

/** 丸呑みの 3 枚（開いた口・閉じたつぼみ・胴を上るふくらみ）。そろわなければ null */
export function swallowArt() {
  const open = fxImg('tentacle_swallow_open');
  const closed = fxImg('tentacle_swallow_closed');
  const bulge = fxImg('tentacle_swallow_bulge');
  return open && closed && bulge ? { open, closed, bulge } : null;
}

// 魔法陣の画像を、その子の色に染めたもの（色ごとに 1 枚つくって使い回す）
const portalTint = new Map();
export function tintedPortal(color) {
  const img = fxImg('tentacle_portal');
  if (!img || typeof document === 'undefined') return null;
  let cv = portalTint.get(color);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = img.w;
    cv.height = img.h;
    const c = cv.getContext('2d');
    c.drawImage(img.im, 0, 0);
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = color;
    c.fillRect(0, 0, img.w, img.h);
    c.globalCompositeOperation = 'screen';
    c.globalAlpha = 0.35;
    c.drawImage(img.im, 0, 0);   // 光の輪とハートの紋は、明るさを少し残す
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'destination-in';
    c.drawImage(img.im, 0, 0);
    portalTint.set(color, cv);
  }
  return cv;
}
