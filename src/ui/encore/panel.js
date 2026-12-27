// File: src/ui/encore/panel.js
// 「おかわりの誘い」の札（2026-12-27）：上に、その子の声と、主人公の胸の内。下に、心の綱引きと、2 つの大きな答え
//   答えの札には、失うもの・残るものを書く。誘いに乗るのが損なのは、はじめから見えている
import { clamp01 } from '../../core/util.js';
import { heart, slimHeart, wrapText } from '../drawKit.js';

export const ACCEPT = { title: ['もう一回……♡', '……もう一回だけ♡', '自分から、抱きつく♡'], dark: '#5a0f3c', light: '#b4246f', edge: '#ff6fb8', text: '#ffd6ec' };
export const REFUSE = { title: ['離れる', '……離れる', 'ふりきって、離れる'], dark: '#141d3e', light: '#2c4178', edge: '#8fb8ff', text: '#d3e2ff' };
const STRIP = { x: 436, y: 114, w: 572, h: 114 };
const BAR = { x: 330, y: 546, w: 620, h: 14 };
const CARD = { y: 574, h: 136, gap: 24, w: 316 };

/** 上の帯：その子の名前・台詞（1 字ずつ出る）・胸の内。しっぽは、その子の頭のほうへ */
export function drawVoice(g, { font, name, line, shown, inner, innerK, color, tail, fresh, chime }) {
  const { x, y, w, h } = STRIP;
  g.save();
  g.fillStyle = 'rgba(30, 7, 32, 0.93)';
  g.strokeStyle = color;
  g.lineWidth = 2 + 1.5 * fresh;
  const tx = Math.max(x + 40, Math.min(x + w - 40, tail.x));
  g.beginPath();
  g.roundRect(x, y, w, h, 16);
  g.fill();
  g.stroke();
  g.beginPath();   // しっぽ（帯のふちを、上から塗りつぶしてつなぐ）
  g.moveTo(tx - 13, y + h - 1.5);
  g.lineTo(tx + (tail.x >= tx ? 9 : -9), y + h + 22);
  g.lineTo(tx + 13, y + h - 1.5);
  g.fill();
  g.beginPath();
  g.moveTo(tx - 13, y + h);
  g.lineTo(tx + (tail.x >= tx ? 9 : -9), y + h + 22);
  g.lineTo(tx + 13, y + h);
  g.stroke();
  // 名前の札
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.font = `bold 15px ${font}`;
  const nw = g.measureText(name).width + 38;
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(x + 18, y - 13, nw, 26, 13);
  g.fill();
  g.fillStyle = '#2a0a24';
  slimHeart(g, x + 33, y + 1, 11);
  g.fillText(name, x + 44, y + 1);
  // 台詞
  g.font = `bold 23px ${font}`;
  const lines = wrapText(g, `「${line}」`, w - 40);
  if (lines.length > 2) { g.font = `bold 19px ${font}`; lines.splice(0, lines.length, ...wrapText(g, `「${line}」`, w - 40)); }
  const lh = lines.length > 2 ? 24 : 29;
  let left = shown;
  g.fillStyle = '#fff2f8';
  lines.forEach((t, i) => {
    if (left <= 0) return;
    g.fillText(t.slice(0, left), x + 20, y + (lines.length === 1 ? 46 : 33) + i * lh);
    left -= t.length;
  });
  // いちばん下の行：まわりの子の声か、胸の内（地の文）
  if (chime) {
    g.globalAlpha *= chime.k;
    g.font = `bold 15px ${font}`;
    g.fillStyle = chime.color;
    g.fillText(`${chime.name}「${chime.line}」`, x + 20, y + h - 15, w - 40);
    g.restore();
    return;
  }
  g.globalAlpha *= innerK;
  g.font = `italic 600 15px ${font}`;
  g.fillStyle = '#ff9fd0';
  g.fillText(inner, x + 20, y + h - 15, w - 40);
  g.restore();
}

/** 心の綱引き：桃色（もう一回）が、青（負けたくない）を押していく。ハートが右のはしに着いたら、流される */
export function drawTug(g, { font, k, marks, beat, pulse, note, color }) {
  const { x, y, w, h } = BAR;
  const m = x + w * clamp01(k);
  g.save();
  g.fillStyle = 'rgba(14, 4, 20, 0.85)';
  g.beginPath();
  g.roundRect(x - 4, y - 4, w + 8, h + 8, 11);
  g.fill();
  g.save();
  g.beginPath();
  g.roundRect(x, y, w, h, 7);
  g.clip();
  const blue = g.createLinearGradient(m, 0, x + w, 0);
  blue.addColorStop(0, '#5f86d8');
  blue.addColorStop(1, '#a9ccff');
  g.fillStyle = blue;
  g.fillRect(m, y, x + w - m, h);
  const pink = g.createLinearGradient(x, 0, m, 0);
  pink.addColorStop(0, '#ff9fd0');
  pink.addColorStop(1, '#ff2d86');
  g.fillStyle = pink;
  g.fillRect(x, y, m - x, h);
  g.fillStyle = 'rgba(255, 255, 255, 0.22)';
  g.fillRect(x, y + 1, w, 4);
  g.restore();
  for (const [i, at] of marks.entries()) {   // 段の境め
    g.fillStyle = i < beat ? '#ffd6ec' : 'rgba(255, 255, 255, 0.75)';
    slimHeart(g, x + w * at, y + h / 2 + 2, 13);
  }
  // ハートの目印（胸の音で、ふくらむ）
  g.fillStyle = 'rgba(40, 0, 30, 0.9)';
  heart(g, m, y + h / 2 + 5, 23 + 4 * pulse);
  g.fillStyle = color;
  heart(g, m, y + h / 2 + 4, 18 + 4 * pulse);
  g.fillStyle = 'rgba(255, 255, 255, 0.75)';
  g.beginPath();
  g.ellipse(m - 5, y + h / 2 - 4, 3.4, 2.2, -0.6, 0, Math.PI * 2);
  g.fill();
  // 両はしの名前
  g.textBaseline = 'alphabetic';
  g.lineJoin = 'round';
  g.lineWidth = 4;
  g.strokeStyle = 'rgba(24, 4, 28, 0.9)';
  for (const [text, tx, align, col, size] of [['もう一回……♡', x, 'left', '#ff9fd0', 16], ['負けたくない', x + w, 'right', '#bcd6ff', 16], [note, x + w / 2, 'center', '#f3dcea', 14]]) {
    g.textAlign = align;
    g.font = `bold ${size}px ${font}`;
    g.strokeText(text, tx, y - 12);
    g.fillStyle = col;
    g.fillText(text, tx, y - 12);
  }
  g.restore();
}

/** 答えの札の場所（受け入れる側は、段が進むほど広く、離れる側は、少しせまくなる） */
export function cardRects(beat) {
  const yes = CARD.w + 18 * beat;
  const no = CARD.w - 12 * beat;
  return [
    { answer: 'accept', x: 640 - CARD.gap / 2 - yes, y: CARD.y, w: yes, h: CARD.h },
    { answer: 'refuse', x: 640 + CARD.gap / 2, y: CARD.y, w: no, h: CARD.h }
  ];
}

/**
 * 答えの札 1 枚
 * @param {{ rows: string[], pushed: number, need: number, hover: boolean, dim: boolean, pulse: number, beat: number }} o
 */
export function drawAnswer(g, rect, { font, rows, pushed = 0, need = 1, hover, dim, pulse, beat }) {
  const S = rect.answer === 'accept' ? ACCEPT : REFUSE;
  const { x, y, w, h } = rect;
  g.save();
  g.globalAlpha *= dim ? 0.5 : 1;
  const bg = g.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, hover ? S.light : S.dark);
  bg.addColorStop(1, hover ? S.dark : '#1a0a22');
  if (hover || (rect.answer === 'accept' && !dim)) {   // 色のにじみ（合わせている札・応じる札）
    g.strokeStyle = S.edge;
    g.globalAlpha *= 0.35;
    g.lineWidth = hover ? 14 : 5 + 5 * pulse;
    g.beginPath();
    g.roundRect(x, y, w, h, 16);
    g.stroke();
    g.globalAlpha /= 0.35;
  }
  g.fillStyle = bg;
  g.strokeStyle = hover ? '#ffffff' : S.edge;
  g.lineWidth = hover ? 3 : 2;
  g.beginPath();
  g.roundRect(x, y, w, h, 14);
  g.fill();
  g.stroke();
  // 番号と、答え
  g.textBaseline = 'middle';
  g.fillStyle = S.edge;
  g.beginPath();
  g.roundRect(x + 14, y + 14, 26, 26, 7);
  g.fill();
  g.textAlign = 'center';
  g.fillStyle = '#1c0a22';
  g.font = `900 17px ${font}`;
  g.fillText(rect.answer === 'accept' ? '1' : '2', x + 27, y + 28);
  g.textAlign = 'left';
  g.fillStyle = '#ffffff';
  g.font = `bold 23px ${font}`;
  g.fillText(S.title[beat], x + 52, y + 28, w - 64);
  // 失うもの・残るもの
  g.font = `16px ${font}`;
  rows.forEach((t, i) => {
    const ty = y + 63 + i * 25;
    g.fillStyle = S.edge;
    g.beginPath();
    if (rect.answer === 'accept') { g.moveTo(x + 19, ty - 4); g.lineTo(x + 31, ty - 4); g.lineTo(x + 25, ty + 5); } else g.arc(x + 25, ty, 4.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = S.text;
    g.fillText(t, x + 40, ty + 1, w - 54);
  });
  // ふりきる回数
  if (rect.answer === 'refuse' && need > 1) {
    const ty = y + 63 + rows.length * 25;
    for (let i = 0; i < need; i++) {
      g.beginPath();
      g.roundRect(x + 18 + i * 22, ty - 5, 17, 10, 5);
      g.fillStyle = i < pushed ? '#ffffff' : 'rgba(150, 180, 240, 0.3)';
      g.fill();
    }
    g.fillStyle = '#ffffff';
    g.font = `bold 15px ${font}`;
    g.fillText(`あと ${need - pushed} 回、ふりきる`, x + 26 + need * 22, ty + 1);
  }
  g.restore();
}
