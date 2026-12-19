// File: src/ui/tubeBust.js
// 胸で、濃さの管を挟んで、2 つのオーブに乗る置き方（2026-12-20）。胸の演出 4 つ（乳圧 bustPressFx・ぱふぱふ pafuFx・谷間 cleavageFx・天秤 bustScaleFx）が、同じ置き方を使う。
//   重ね順（奥 → 手前）：オーブ → 胸もとの土台 → 左右の胸 → 管。管は、いちばん手前に立ったまま（濃さは、いつも読める）。
//   挟む：左右の胸の内がわのふちが、管のふちに、少しかぶる（pinch が大きいほど、深く）。かぶった所に、押しあう影。
//   乗る：胸の下のふちが、オーブの上のふちに、かかる（どれだけ沈むかは、呼ぶ側が y・dy で決める）。
//   絵は、届いた絵（ui/chestArt.js）。読みこめるまで・無いときは、色だけ合わせた、まるい仮の絵。
import { clamp01, rgba, tubeCutout } from './academyParts.js';
import { chestArt, drawChestBase, drawChestBreast, drawChestHand } from './chestArt.js';

const BALL = 215;   // 届いた絵（512×512）の中の、丸みの半径
const HALF = 256;
const pair = (v, d) => (Array.isArray(v) ? v : [v ?? d, v ?? d]);

/** 置き場所：cx（管のまん中）・w（2 つのオーブに、またがる幅）・top（オーブの上のふち）・R（胸の丸み） */
export function tubeBustGeo({ tube = null, level, web }) {
  const w = (web.x + web.r) - (level.x - level.r);
  return {
    cx: tube ? tube.x + tube.w / 2 : (level.x + web.x) / 2,
    w,
    top: Math.min(level.y - level.r, web.y - web.r),
    R: w * 0.285,
    tw: tube?.w ?? 30
  };
}

/**
 * @param {CanvasRenderingContext2D} g
 * @param {string} name  絵の名前（press・pafu・cleavage・scale）
 * @param {{ tube?: object, join?: object }} A
 * @param {object} o
 *   G：tubeBustGeo の答え／y：左右の胸のまん中の高さ／alpha／color：彼女の色（ふちの光）／glowBlur
 *   dy・pinch・press・lift・squeeze・sx・sy・glossDy：数、または [左, 右]
 *     pinch 0〜1：管を挟む深さ／press：底がつぶれた形／lift：持ち上げた形／squeeze：寄せた形
 *   hands：null、または { grip: 数 | [左, 右], alpha }（外・下から添える手）
 *   base：胸もとの土台を描くか（既定 true）／skin：仮の絵の色 { light, mid, shade, deep }
 */
export function drawTubeBust(g, name, { tube = null, join = null }, o) {
  const { G, y, alpha = 1, color = '#ff8fc0', glowBlur = 10, hands = null, base = true, skin = null } = o;
  if (!(alpha > 0.01)) return;
  const dy = pair(o.dy, 0), pinch = pair(o.pinch, 0), press = pair(o.press, 0), lift = pair(o.lift, 0), squeeze = pair(o.squeeze, 0);
  const sx = pair(o.sx, 1), sy = pair(o.sy, 1), glossDy = pair(o.glossDy, 0);
  const { cx, R, tw } = G;
  const art = chestArt(name);
  // 内がわのふちが、丸みのまん中から、どれだけ内にあるか（届いた絵は、まん中の線で切ってある）
  const inner = art ? ((art.breast.box.x1 - HALF) / BALL) * R : R * 0.96;
  const over = (i) => 3 + 7 * clamp01(pinch[i]);            // 管のふちに、かぶる量
  const bxOf = (i) => cx + (i ? 1 : -1) * (tw / 2 - over(i) + inner);
  g.save();
  g.globalAlpha *= alpha;
  // 管は手前：管の所は描かない。ただし、ふちは、挟んだぶんだけ、胸がかぶる
  if (tube) tubeCutout(g, tube, join, -Math.max(over(0), over(1)));
  if (art) {
    if (base) drawChestBase(g, art, cx, y + R * 0.55, R * 4.5 + tw);
    for (const i of [0, 1]) {
      drawChestBreast(g, art, bxOf(i), y + dy[i], R, i ? 1 : -1, { soft: true, press: press[i], lift: lift[i], squeeze: squeeze[i], sx: sx[i], sy: sy[i], glow: rgba(color, 0.65), glowBlur, glossDy: glossDy[i] });
    }
    if (hands) {
      const grip = pair(hands.grip, 0);
      g.globalAlpha *= hands.alpha ?? 1;
      for (const i of [0, 1]) drawChestHand(g, art, bxOf(i), y + dy[i], R, i ? 1 : -1, { grip: grip[i], dy: -R * 0.14 });
    }
  } else {
    const C = skin ?? { light: '#ffe9e2', mid: '#ffd0c4', shade: '#f0a59c', deep: '#d9807f' };
    for (const i of [0, 1]) {
      const s = i ? 1 : -1;
      const bx = bxOf(i);
      const by = y + dy[i];
      const gr = g.createRadialGradient(bx - R * 0.3, by - R * 0.4, R * 0.06, bx, by, R * 1.04);
      gr.addColorStop(0, C.light);
      gr.addColorStop(0.45, C.mid);
      gr.addColorStop(0.85, C.shade);
      gr.addColorStop(1, C.deep);
      g.fillStyle = gr;
      g.shadowColor = rgba(color, 0.65);
      g.shadowBlur = glowBlur;
      g.beginPath();
      g.ellipse(bx, by, R * sx[i] * (1 + 0.05 * press[i]), R * sy[i] * (1 - 0.06 * press[i]), 0, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
      g.fillStyle = 'rgba(255, 255, 255, 0.55)';
      g.beginPath();
      g.ellipse(bx - s * R * 0.1 - R * 0.22, by - R * 0.55, R * 0.22, R * 0.1, -0.5, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
  // 押しあう影：管のふちの、すぐ外（胸が、管に、むにっと当たっている所）
  if (tube) {
    for (const i of [0, 1]) {
      const p = clamp01(pinch[i]);
      if (!(p > 0.02)) continue;
      const s = i ? 1 : -1;
      const ex = cx + s * (tw / 2 - over(i));
      const y0 = Math.max(tube.y + 6, y + dy[i] - R * 0.7);
      const y1 = Math.min(tube.y + tube.h, y + dy[i] + R * 0.8);
      if (!(y1 > y0)) continue;
      g.save();
      g.globalAlpha *= alpha * (0.25 + 0.45 * p);
      const gr = g.createLinearGradient(ex, 0, ex + s * 9, 0);
      gr.addColorStop(0, 'rgba(70, 12, 44, 0.85)');
      gr.addColorStop(1, 'rgba(70, 12, 44, 0)');
      g.fillStyle = gr;
      g.fillRect(Math.min(ex, ex + s * 9), y0, 9, y1 - y0);
      g.strokeStyle = rgba(color, 0.9);
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(ex, y0 + 4);
      g.lineTo(ex, y1 - 4);
      g.stroke();
      g.restore();
    }
  }
}
