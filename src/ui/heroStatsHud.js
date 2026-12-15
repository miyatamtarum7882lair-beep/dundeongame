// File: src/ui/heroStatsHud.js
// 左の HUD：攻撃力と、部位の耐性（-100〜100）（2026-12-12）。経験値の濃さの管の下に描く。
//   耐性は縦のゲージ 5 本：0 が真ん中。プラスは上へ（青緑）、マイナスは下へ（桃色。吸われやすい）
//   搾り取りの演出（ui/statSqueezeFx.js）でゲージを取り出している間は、その場所は空く（out）
import { ATTRS } from '../data/enemies.js';
import { TRAIN_PARTS } from '../battle/heroTrain.js';

const W = 150;
const TOP = 26;       // 攻撃力の行
const COL = 26;       // ゲージ 1 本の幅（すき間こみ）
const GW = 10;        // ゲージの太さ
const GH = 64;        // ゲージの高さ

/** ゲージ 1 本を描く（演出からも使う）。cx：中心・top：上端・h：高さ・r：耐性・fill：0〜1 の見た目の残り（省略で r どおり） */
export function drawResistGauge(g, { cx, top, w = GW, h = GH, r, color, alpha = 1 }) {
  const mid = top + h / 2;
  g.save();
  g.globalAlpha *= alpha;
  g.fillStyle = 'rgba(255,255,255,0.12)';
  g.beginPath();
  g.roundRect(cx - w / 2, top, w, h, w / 2);
  g.fill();
  const len = (Math.min(100, Math.abs(r)) / 100) * (h / 2);
  g.fillStyle = r >= 0 ? '#7fe0d0' : '#ff6fa8';
  if (r >= 0) g.fillRect(cx - w / 2 + 1, mid - len, w - 2, len);
  else g.fillRect(cx - w / 2 + 1, mid, w - 2, len);
  g.strokeStyle = color;
  g.lineWidth = 1;
  g.beginPath();
  g.roundRect(cx - w / 2, top, w, h, w / 2);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.fillRect(cx - w / 2 - 2, mid - 0.5, w + 4, 1);
  g.restore();
}

export const resistText = (r) => (r > 0 ? `+${r}` : String(r));
export const resistTextColor = (r) => (r > 0 ? '#bff3ea' : r < 0 ? '#ff9fd0' : '#d8c8e0');

/**
 * @param {CanvasRenderingContext2D} g
 * @param {{ x: number, y: number, atk: number, resistOf: (attr: string) => number, font: string, out?: Set<string> }} o
 * @returns {{ atk: object, resist: Record<string, object> }} 取り出しの演出が使う、それぞれの場所（この関数の座標）
 */
/**
 * 攻撃力の剣のゲージ（2026-12-13）。刃が金色に満ちている割合 = いまの攻撃力 ÷ 本来の攻撃力（吸われる・脱力で減る）。
 *   減った分の刃は、桃色に濁って、ひびが入る。演出（statSqueezeFx）からも使う
 */
export function drawAtkSword(g, { x, y, w, h = 10, mul = 1, alpha = 1, t = 0 }) {
  const k = Math.max(0, Math.min(1, mul));
  const hilt = Math.round(h * 1.6);
  const bx = x + hilt;
  const bw = Math.max(8, w - hilt);
  const tip = h * 0.9;
  const blade = (len) => {
    g.beginPath();
    g.moveTo(bx, y - h / 2);
    g.lineTo(bx + len - tip, y - h / 2);
    g.lineTo(bx + len, y);
    g.lineTo(bx + len - tip, y + h / 2);
    g.lineTo(bx, y + h / 2);
    g.closePath();
  };
  g.save();
  g.globalAlpha *= alpha;
  // 刃の器（暗い）
  blade(bw);
  g.fillStyle = 'rgba(255,255,255,0.10)';
  g.fill();
  // 減った分：桃色に濁る
  if (k < 1) {
    g.save();
    blade(bw);
    g.clip();
    g.fillStyle = 'rgba(255,79,154,0.28)';
    g.fillRect(bx + bw * k, y - h, bw * (1 - k) + 2, h * 2);
    g.strokeStyle = 'rgba(255,159,208,0.7)';
    g.lineWidth = 1;
    for (let i = 0; i < 3; i++) {   // ひび
      const cx = bx + bw * k + (bw * (1 - k)) * (0.2 + 0.3 * i);
      g.beginPath();
      g.moveTo(cx, y - h / 2);
      g.lineTo(cx + 3, y - 1);
      g.lineTo(cx - 2, y + 1);
      g.lineTo(cx + 1, y + h / 2);
      g.stroke();
    }
    g.restore();
  }
  // 残っている分：金の刃（光が流れる）
  if (k > 0) {
    g.save();
    blade(bw);
    g.clip();
    const gr = g.createLinearGradient(bx, y - h / 2, bx, y + h / 2);
    gr.addColorStop(0, '#fff6c8');
    gr.addColorStop(0.45, '#ffd36b');
    gr.addColorStop(1, '#c8902a');
    g.fillStyle = gr;
    g.fillRect(bx, y - h, bw * k, h * 2);
    const sx = bx + ((t * 0.6) % 1.4) * bw * k - 10;
    const sh = g.createLinearGradient(sx - 10, 0, sx + 10, 0);
    sh.addColorStop(0, 'rgba(255,255,255,0)');
    sh.addColorStop(0.5, 'rgba(255,255,255,0.55)');
    sh.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sh;
    g.fillRect(Math.max(bx, sx - 10), y - h, Math.min(20, bx + bw * k - (sx - 10)), h * 2);
    g.restore();
  }
  // ふち
  blade(bw);
  g.strokeStyle = k < 1 ? '#ff9fd0' : '#ffd36b';
  g.lineWidth = 1;
  g.stroke();
  // つば・柄
  g.fillStyle = '#ffd36b';
  g.fillRect(bx - 3, y - h * 0.85, 3, h * 1.7);
  g.fillStyle = '#8a5a3a';
  g.fillRect(x + 2, y - h * 0.28, hilt - 5, h * 0.56);
  g.beginPath();
  g.arc(x + 2, y, h * 0.32, 0, Math.PI * 2);
  g.fillStyle = '#ffd36b';
  g.fill();
  g.restore();
}

export const HERO_STATS_W = W;   // 欄の幅（右寄せで置くとき。2026-12-15）

export function drawHeroStats(g, { x, y, atk, atkMul = 1, resistOf, font, out = new Set(), time = 0 }) {
  const h = TOP + 14 + GH + 18 + 6;
  const slots = { atk: { x: x + 8, y: y + 4, w: W - 16, h: 20 }, resist: {} };
  g.save();
  g.fillStyle = 'rgba(20, 8, 26, 0.62)';
  g.strokeStyle = 'rgba(255, 159, 208, 0.35)';
  g.lineWidth = 1;
  g.beginPath();
  g.roundRect(x, y, W, h, 8);
  g.fill();
  g.stroke();
  g.textBaseline = 'middle';
  // 攻撃力
  const ay = y + 14;
  g.globalAlpha = out.has('atk') ? 0.25 : 1;
  g.font = `bold 12px ${font}`;
  g.fillStyle = '#d8c8e0';
  g.textAlign = 'left';
  g.fillText('攻撃力', x + 8, ay);
  g.font = `bold 14px ${font}`;
  g.fillStyle = atkMul < 0.995 ? '#ff9fd0' : '#ffd36b';
  g.textAlign = 'right';
  g.fillText(String(Math.round(atk)), x + W - 8, ay);
  // 2026-12-13：攻撃力を、剣のゲージで（減った分は桃色に濁る）
  drawAtkSword(g, { x: x + 50, y: ay, w: W - 50 - 40, h: 9, mul: atkMul, t: time });
  g.globalAlpha = 1;
  // 耐性：縦のゲージ 5 本
  const x0 = x + (W - COL * TRAIN_PARTS.length) / 2 + COL / 2;
  const vy = y + TOP + 6;
  const top = vy + 10;
  TRAIN_PARTS.forEach((a, i) => {
    const A = ATTRS[a];
    const cx = x0 + i * COL;
    const r = Math.max(-100, Math.min(100, Math.round(resistOf(a) ?? 0)));
    slots.resist[a] = { cx, top, w: GW, h: GH, r };
    g.textAlign = 'center';
    if (out.has(`resist.${a}`)) {   // 取り出されている：空の枠
      g.setLineDash([3, 3]);
      g.strokeStyle = `${A.color}99`;
      g.beginPath();
      g.roundRect(cx - GW / 2, top, GW, GH, GW / 2);
      g.stroke();
      g.setLineDash([]);
    } else {
      g.font = `bold 11px ${font}`;
      g.fillStyle = resistTextColor(r);
      g.fillText(resistText(r), cx, vy);
      drawResistGauge(g, { cx, top, r, color: A.color });
    }
    g.font = `bold 12px ${font}`;
    g.fillStyle = A.color;
    g.fillText(A.label, cx, top + GH + 10);
  });
  g.restore();
  return slots;
}
