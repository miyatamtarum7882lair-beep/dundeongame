// File: src/ui/tubeBust.js
// 胸で、濃さの管を挟んで、こする置き方（2026-12-20）。胸の演出 4 つ（乳圧 bustPressFx・ぱふぱふ pafuFx・谷間 cleavageFx・天秤 bustScaleFx）が、同じ置き方を使う。
//   2026-12-20（8）：オーブには、乗せない。胸は、管の下のほうを包んで、上下にこする（こすられて、経験値が濃くなる）。
//   挟む（参考motion：はさまれた物は、左右の胸に包まれて、谷間の上から、先だけが出る）：
//     左右の胸は、管の手前で合わさる（谷間の線）。はさんだ所の管は、胸に隠れて見えない。はさんでいない上のほうは、太さも、中の濃さも、そのまま見える。
//     管ぜんたいを細く見せることは、しない（前は、すきまから細い管だけが見えていた）。胸もとの土台は、管の奥（管の所は、描かない）。
//   2026-12-20（9）：胸が、とぎれとぎれに見えたのを直す。前は、胸の絵の上のふち（薄く消してある所）から、うしろの管が透けて、胸が、管の所で切れて見えた。
//     いまは、胸もと（土台 ＋ 左右の胸）を、ひと続きの絵として描く。管が見えるのは、谷間の上のふち（V 字の線）より上だけ。そこから下は、肌と胸が、管を隠す。
//   2026-12-20（11）：はさんだ形の絵（_pair。左右の胸を、押しあわせたまま 1 枚に描いたもの）が届いた。合わさっているあいだは、それを 1 枚で貼る（谷間が、切り口でなく、押しあった谷間になる）。
//     左右の高さのずれ（ぱふぱふ・天秤）は、たがいちがいの形 _pair_alt へ替える。合わさる前・絵が無いときは、片方ずつの絵 2 枚。
//   まだ挟んでいないとき（pinch が小さい。のぞくだけ・近づく途中）：左右の胸は、管の両わきに離れていて、管が、あいだに見える。
//   絵は、届いた絵（ui/chestArt.js）。読みこめるまで・無いときは、色だけ合わせた、まるい仮の絵。
import { clamp01, rgba, tubeCutout } from './academyParts.js';
import { chestArt, drawChestBase, drawChestBreast, drawChestHand, drawChestPair, PAIR_ALT } from './chestArt.js';

const BALL = 215;   // 届いた絵（512×512）の中の、丸みの半径
const HALF = 256;
const CLOSE = 0.22; // pinch が、ここまで来ると、左右の胸が、管の手前で合わさる
const pair = (v, d) => (Array.isArray(v) ? v : [v ?? d, v ?? d]);
const R_OF = 0.24;        // 胸の丸みの半径（2 つのオーブに、またがる幅の何倍か）
/** はさんでいるあいだ、谷間の上に見えている管の割合（2026-12-20（10）：管の上 1 割だけが、谷間から出る） */
export const PINCH_SHOW = 0.1;
/**
 * はさんでいるあいだの、管の高さ（main.js が、管を、この高さまで縮める）。w：2 つのオーブに、またがる幅
 *   胸の下のふちが、管の根もと（＋2）・谷間の上のふちが、胸のまん中から 0.5R 上 → 見えているのは、高さ − 1.5R ＋ 2。これが、高さの PINCH_SHOW 倍になる高さ
 */
export const pinchTubeH = (w) => (1.5 * R_OF * w - 2) / (1 - PINCH_SHOW);

/**
 * 置き場所：cx（管のまん中）・w（2 つのオーブに、またがる幅）・top（オーブの上のふち）・R（胸の丸み）・tw（管の太さ）
 *   foot：管の根もと／rest：こすっていないときの、胸のまん中の高さ（胸の下のふちが、管の根もと。オーブには、かからない）
 */
export function tubeBustGeo({ tube = null, level, web }) {
  const w = (web.x + web.r) - (level.x - level.r);
  const top = Math.min(level.y - level.r, web.y - web.r);
  const R = w * R_OF;
  const foot = tube ? Math.min(top - 6, tube.y + tube.h) : top - 18;
  return {
    cx: tube ? tube.x + tube.w / 2 : (level.x + web.x) / 2,
    w,
    top,
    R,
    foot,
    rest: foot + 2 - R,
    tw: tube?.w ?? 30
  };
}

/**
 * 管のうち、谷間より上（見えている所）だけを、描かない所にする。下のふちは、谷間の V 字（左右のふちの高さ yL・yR から、まん中 yC へ下がる）
 */
function tubeTopPath(g, tube, yL, yR, yC) {
  const r = tube.w / 2 + 1;
  const cx = tube.x + tube.w / 2;
  const top = tube.y - 10;
  g.moveTo(cx - r, Math.max(top + r, yL));
  g.lineTo(cx - r, top + r);
  g.arc(cx, top + r, r, Math.PI, 0);
  g.lineTo(cx + r, Math.max(top + r, yR));
  g.quadraticCurveTo(cx + r * 0.35, yC, cx, yC);
  g.quadraticCurveTo(cx - r * 0.35, yC, cx - r, Math.max(top + r, yL));
  g.closePath();
}

function tubeTopCutout(g, tube, yL, yR, yC) {
  g.beginPath();
  g.rect(-4000, -4000, 8000, 8000);
  tubeTopPath(g, tube, yL, yR, yC);
  g.clip('evenodd');
}

/**
 * @param {CanvasRenderingContext2D} g
 * @param {string} name  絵の名前（press・pafu・cleavage・scale）
 * @param {{ tube?: object, join?: object }} A
 * @param {object} o
 *   G：tubeBustGeo の答え／y：左右の胸のまん中の高さ／alpha／color：彼女の色（ふちの光）／glowBlur
 *   dy・pinch・press・lift・squeeze・sx・sy・glossDy：数、または [左, 右]
 *     pinch 0〜1：挟みぐあい（CLOSE から上で、管の手前で合わさる。大きいほど、谷間の線が濃い）
 *     press：底がつぶれた形／lift：持ち上げた形／squeeze：寄せた形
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
  const close = (i) => clamp01(clamp01(pinch[i]) / CLOSE);                 // 閉じぐあい（1：管の手前で、合わさる）
  const slit = (i) => (tw / 2 + 3) * (1 - close(i));                       // 見えている管の、半分の幅（まん中から、胸の内がわのふちまで）
  // 合わさったら、左右の胸を、まん中へ、もう少し寄せて重ねる（届いた絵の内がわのふちは、丸い。寄せないと、ふちのすきまから、細い管が見える）。重なった所は、まん中の線で切る
  const bxOf = (i) => cx + (i ? 1 : -1) * (slit(i) + inner - R * 0.2 * close(i));
  const shut = Math.min(close(0), close(1));
  const open = Math.min(slit(0), slit(1));
  // 管が見えるのは、谷間の上のふちより上だけ（合わさるまでは、管ぜんぶが手前）。胸もとの土台と、左右の胸を、同じ切り抜きで、ひと続きに描く
  const foot = tube ? tube.y + tube.h + 14 : 0;
  const edge = (i) => foot + (y + dy[i] - R * 0.5 - foot) * shut;          // 谷間の上のふち（左・右）
  const notch = Math.max(edge(0), edge(1)) + R * 0.26 * shut;               // V 字の底
  g.save();
  g.globalAlpha *= alpha;
  if (tube) {
    if (shut > 0.02) tubeTopCutout(g, tube, edge(0), edge(1), notch);
    else tubeCutout(g, tube, join, Math.min(0, open - tw / 2));
  }
  if (art && base) drawChestBase(g, art, cx, y + R * 0.55, R * 4.5 + Math.min(tw, 40));
  const whole = Boolean(art?.pair) && shut > 0.6;   // はさんだ形の絵 1 枚で描く
  const mean = (v) => (v[0] + v[1]) / 2;
  if (whole) {
    drawChestPair(g, art, cx, y + mean(dy), R, {
      lift: mean(lift), press: mean(press), alt: (dy[1] - dy[0]) / (2 * PAIR_ALT * R),
      sx: mean(sx) * (1 - 0.03 * clamp01(mean(squeeze))), sy: mean(sy) * (1 + 0.02 * clamp01(mean(squeeze))), glow: rgba(color, 0.65), glowBlur
    });
    if (hands) {
      const grip = pair(hands.grip, 0);
      g.globalAlpha *= hands.alpha ?? 1;
      for (const i of [0, 1]) drawChestHand(g, art, cx + (i ? 1 : -1) * R, y + dy[i], R, i ? 1 : -1, { grip: grip[i], dy: -R * 0.14 });
    }
  } else if (art) {
    for (const i of [0, 1]) {
      g.save();
      if (shut > 0.6) { g.beginPath(); g.rect(i ? cx : cx - 4000, -4000, 4000, 8000); g.clip(); }   // 合わさった所は、まん中の線まで（切り抜きは、重ねて効く）
      drawChestBreast(g, art, bxOf(i), y + dy[i], R, i ? 1 : -1, { soft: true, press: press[i], lift: lift[i], squeeze: squeeze[i], sx: sx[i], sy: sy[i], glow: rgba(color, 0.65), glowBlur, glossDy: glossDy[i] });
      g.restore();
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
  if (!tube) return;
  // 合わさった所：谷間の線（まん中）と、その両わきの、やわらかい影。挟みぐあいが強いほど、濃い
  // 管が、谷間へ入っていく所（参考motion：はさまれた物の根もとは、左右の胸のふくらみの影に沈み、ふくらみの肩に、つやが乗る）
  if (shut > 0.5) {
    const k = alpha * clamp01((shut - 0.5) * 2);
    const deep = R * 0.5;
    g.save();
    g.beginPath();
    tubeTopPath(g, tube, edge(0), edge(1), notch);
    g.clip();
    const sh = g.createLinearGradient(0, notch - deep, 0, notch);
    sh.addColorStop(0, 'rgba(70, 12, 44, 0)');
    sh.addColorStop(0.6, `rgba(70, 12, 44, ${0.22 * k})`);
    sh.addColorStop(1, `rgba(70, 12, 44, ${0.62 * k})`);
    g.fillStyle = sh;
    g.fillRect(cx - tw, notch - deep, tw * 2, deep + 2);
    g.restore();
    // ふくらみの肩の、つや（管の両わき。管に押されて、盛り上がった所）
    for (const i of [0, 1]) {
      const s = i ? 1 : -1;
      const hx = cx + s * (tw / 2 + R * 0.2);
      const hy = edge(i) + R * 0.12;
      g.save();
      g.globalAlpha *= k * 0.34;
      g.translate(hx, hy);
      g.rotate(s * 0.5);
      g.scale(R * 0.26, R * 0.11);
      const hl = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      hl.addColorStop(0, 'rgba(255, 255, 255, 1)');
      hl.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = hl;
      g.beginPath();
      g.arc(0, 0, 1, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }
  if (shut > 0.02) {
    const p = clamp01((pinch[0] + pinch[1]) / 2);
    const k = shut * (0.7 + 0.3 * p);
    const yc = y + (dy[0] + dy[1]) / 2;
    const y0 = Math.max(tube.y + 4, notch - 3);
    const y1 = yc + R * 0.82;
    if (y1 > y0) {
      g.save();
      g.globalAlpha *= alpha * k;
      // 谷間の線の両わきの、やわらかい影（上下は、薄く消える）
      g.save();
      g.translate(cx, (y0 + y1) / 2);
      g.scale(Math.max(5, Math.min(tw, 44) * 0.2), (y1 - y0) / 2);
      const sh = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      sh.addColorStop(0, 'rgba(70, 12, 44, 0.42)');
      sh.addColorStop(1, 'rgba(70, 12, 44, 0)');
      g.fillStyle = sh;
      g.beginPath();
      g.arc(0, 0, 1, 0, Math.PI * 2);
      g.fill();
      g.restore();
      const ln = g.createLinearGradient(0, y0, 0, y1);
      ln.addColorStop(0, 'rgba(70, 12, 44, 0)');
      ln.addColorStop(0.2, 'rgba(70, 12, 44, 0.8)');
      ln.addColorStop(0.85, 'rgba(70, 12, 44, 0.8)');
      ln.addColorStop(1, 'rgba(70, 12, 44, 0)');
      g.strokeStyle = ln;
      g.lineWidth = 1.6;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(cx, y0);
      g.lineTo(cx, y1);
      g.stroke();
      g.restore();
    }
  }
}
