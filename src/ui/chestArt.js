// File: src/ui/chestArt.js
// 学園の子の、胸の演出の絵（2026-12-20。依頼文は docs/fx/chest-prompts.md）。
//   public/assets/fx/chest_<名前>_base.png（768×512：鎖骨と服。胸は無い）・_breast.png（512×512：左の胸 1 つ。右は、裏返して使う）・
//   _breast_press.png（同じ位置の、つぶれた形）・_gloss.png（つやだけ。無くてもよい）。
//   名前：press（化学部長）・pafu（メイド喫茶）・cleavage（魔女）・bosom（狐巫女）・scale（生徒会長）。
//   _breast が読みこめるまで・無いときは null（呼ぶ側は、コードの絵で描く）。
//   胸の絵は、512 の中に、半径 215 の丸みで入っている（まん中 256, 256）。描くときは、その丸みを R に合わせる。
import { fxImg } from './fxImages.js';
import { gpuCache } from './gpuReset.js';

const SIZE = 512;
const BALL = 215;   // 絵の中の、胸の丸みの半径
let off = false;

/** 確かめ用：絵を使わず、コードの絵に戻す */
export function chestArtOff(v = true) {
  off = Boolean(v);
}

/** @returns {{ breast: object, base: object | null, press: object | null, gloss: object | null } | null} */
export function chestArt(name) {
  const breast = fxImg(`chest_${name}_breast`);
  const base = fxImg(`chest_${name}_base`);
  const press = fxImg(`chest_${name}_breast_press`);
  const gloss = fxImg(`chest_${name}_gloss`);
  return breast && !off ? { breast, base, press, gloss } : null;
}

const c01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * 胸を 1 つ描く。(bx, by)：丸みのまん中。R：丸みの半径。side：-1 左（絵のまま）・1 右（裏返し）。
 *   press：つぶれぐあい 0〜1（_breast_press へ、なめらかに替わる）。sx・sy：ゆれの伸び縮み。
 *   glow：ふちの光の色（無ければ光らせない）。glossDy：つやを、少し遅らせる量（px）
 */
export function drawChestBreast(g, art, bx, by, R, side, { press = 0, sx = 1, sy = 1, glow = null, glowBlur = 10, gloss = 1, glossDy = 0 } = {}) {
  const S = (R / BALL) * SIZE;
  const p = art.press ? c01(press) : 0;
  g.save();
  g.translate(bx, by);
  g.scale((side > 0 ? -1 : 1) * sx, sy);
  const a0 = g.globalAlpha;
  if (glow) {
    g.shadowColor = glow;
    g.shadowBlur = glowBlur;
  }
  // もとの形 → つぶれた形：まん中あたりでは、両方を濃く重ねる（うしろが透けない）
  if (p < 0.999) {
    g.globalAlpha = a0 * Math.min(1, 2 * (1 - p));
    g.drawImage(art.breast.im, -S / 2, -S / 2, S, S);
    g.shadowBlur = 0;
  }
  if (p > 0.001) {
    g.globalAlpha = a0 * Math.min(1, 2 * p);
    g.drawImage(art.press.im, -S / 2, -S / 2, S, S);
    g.shadowBlur = 0;
  }
  if (art.gloss && gloss > 0.01) {
    g.globalAlpha = a0 * c01(gloss);
    g.drawImage(art.gloss.im, -S / 2, -S / 2 + glossDy / (sy || 1), S, S);
  }
  g.restore();
}

const softBases = gpuCache(new Map());

/** 土台の絵の、左右と下のふちを、薄く消したもの（四角い切り口が見えないように。いちど作って覚える） */
function softBase(base) {
  let cv = softBases.get(base.im);
  if (cv) return cv;
  if (typeof document === 'undefined') return base.im;
  const w = base.w;
  const h = base.h;
  cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d');
  c.drawImage(base.im, 0, 0);
  c.globalCompositeOperation = 'destination-in';
  const side = c.createLinearGradient(0, 0, w, 0);
  side.addColorStop(0, 'rgba(0, 0, 0, 0)');
  side.addColorStop(0.14, 'rgba(0, 0, 0, 1)');
  side.addColorStop(0.86, 'rgba(0, 0, 0, 1)');
  side.addColorStop(1, 'rgba(0, 0, 0, 0)');
  c.fillStyle = side;
  c.fillRect(0, 0, w, h);
  const down = c.createLinearGradient(0, 0, 0, h);
  down.addColorStop(0, 'rgba(0, 0, 0, 0)');
  down.addColorStop(0.2, 'rgba(0, 0, 0, 1)');
  down.addColorStop(0.8, 'rgba(0, 0, 0, 1)');
  down.addColorStop(1, 'rgba(0, 0, 0, 0)');
  c.fillStyle = down;
  c.fillRect(0, 0, w, h);
  softBases.set(base.im, cv);
  return cv;
}

/** 土台（鎖骨と服）を描く。(cx, bottom)：下のふちのまん中。W：幅（高さは 2/3）。左右・上下のふちは、薄く消える */
export function drawChestBase(g, art, cx, bottom, W) {
  if (!art.base) return false;
  const H = (W * art.base.h) / art.base.w;
  g.drawImage(softBase(art.base), cx - W / 2, bottom - H, W, H);
  return true;
}

let scratch = null;

/**
 * 小さな別の面に描いてから、貼る（下のふちを薄く消す・まるく切りぬく、など、うしろを透かす仕上げのため）。
 *   paint(c)：別の面に描く（座標は、画面と同じ）。node のテストなど、面を作れない所では false（呼ぶ側は、コードの絵で描く）
 */
export function chestLayer(g, x0, y0, w, h, paint) {
  if (typeof document === 'undefined') return false;
  if (!(w > 0 && h > 0)) return true;
  const m = g.getTransform?.();
  const k = m ? Math.min(3, Math.max(1, Math.hypot(m.a, m.b))) : 1;
  const W = Math.ceil(w * k);
  const H = Math.ceil(h * k);
  scratch ??= document.createElement('canvas');
  if (scratch.width < W) scratch.width = W + 32;
  if (scratch.height < H) scratch.height = H + 32;
  const c = scratch.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, scratch.width, scratch.height);
  c.save();
  c.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
  paint(c);
  c.restore();
  g.drawImage(scratch, 0, 0, W, H, x0, y0, w, h);
  return true;
}
