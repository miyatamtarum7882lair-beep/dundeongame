// File: src/ui/hud/slotIcon.js
// 左上の枠を 1 つ描く（ui/hudSlots.js）：印・残りターン・封印の錠・付けられ物の鎖・合わせたときの見た目
//   長さは、枠の大きさ s の割合で決める（スキルは大きい枠、レリックは小さい枠）
import { nowSec } from '../../core/util.js';

const outline = (g, text, x, y, w = 3) => { g.lineWidth = w; g.lineJoin = 'round'; g.strokeStyle = 'rgba(0, 0, 0, 0.9)'; g.strokeText(text, x, y); };

/** 描く所の道具：枠の真ん中と、角の丸み */
const frame = (x, y, s) => ({ x, y, s, cx: x + s / 2, cy: y + s / 2, r: Math.round(s * 0.2) });
const boxPath = (g, f, out = 0) => { g.beginPath(); g.roundRect(f.x - out, f.y - out, f.s + out * 2, f.s + out * 2, f.r + out); };

/** クールタイム：残りの割合だけ、扇形に暗く。真ん中に残りのターン */
function drawWait(g, f, o, font) {
  g.save();
  boxPath(g, f);
  g.clip();
  g.fillStyle = 'rgba(0, 0, 0, 0.55)';
  g.beginPath();
  g.moveTo(f.cx, f.cy);
  g.arc(f.cx, f.cy, f.s * 0.75, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (o.wait / Math.max(1, o.cooldown)));
  g.closePath();
  g.fill();
  g.restore();
  g.font = `bold ${Math.round(f.s * 0.5)}px ${font}`;
  outline(g, String(o.wait), f.cx, f.cy + 1, 4);
  g.fillStyle = '#ffffff';
  g.fillText(String(o.wait), f.cx, f.cy + 1);
}

/** 封印（お尻お姉さんの、おしりでふういん♡）：紫のハートの錠と、残りのターン。slam：錠が落ちてきてからの秒 */
function drawSeal(g, f, o, font, slam) {
  const { s } = f;
  g.save();
  boxPath(g, f);
  g.clip();
  g.fillStyle = 'rgba(42, 15, 74, 0.72)';
  g.fillRect(f.x, f.y, s, s);
  g.strokeStyle = 'rgba(119, 85, 255, 0.9)';
  g.lineWidth = s * 0.1;
  g.beginPath();
  g.moveTo(f.x + s * 0.14, f.y + s * 0.14); g.lineTo(f.x + s * 0.86, f.y + s * 0.86);
  g.moveTo(f.x + s * 0.86, f.y + s * 0.14); g.lineTo(f.x + s * 0.14, f.y + s * 0.86);
  g.stroke();
  g.restore();
  g.font = `bold ${Math.round(s * 0.52)}px ${font}`;
  g.fillStyle = '#d9c2ff';
  g.fillText('🔒', f.cx, f.cy - s * 0.14);
  g.font = `bold ${Math.round(s * 0.34)}px ${font}`;
  outline(g, String(o.sealed), f.cx, f.y + s * 0.8);
  g.fillStyle = '#ffffff';
  g.fillText(String(o.sealed), f.cx, f.y + s * 0.8);
  // 紫のふちが、ゆっくり脈打つ（封印のあいだ、ずっと）
  const pz = 0.5 + 0.5 * Math.sin(nowSec() * 4);
  g.save();
  g.strokeStyle = `rgba(180, 155, 255, ${0.55 + 0.4 * pz})`;
  g.lineWidth = 2 + pz;
  g.shadowColor = '#b49bff';
  g.shadowBlur = 6 + 8 * pz;
  boxPath(g, f, 1);
  g.stroke();
  // 錠が落ちてくる：大きな錠が、上から枠へ（0.35 秒）。着いた瞬間に、白い輪
  if (slam >= 0 && slam < 0.7) {
    const e = Math.min(1, slam / 0.35) ** 2;
    g.shadowBlur = 0;
    g.globalAlpha = Math.min(1, slam / 0.08) * (slam < 0.35 ? 1 : 1 - (slam - 0.35) / 0.35);
    g.font = `bold ${Math.round(s * (0.54 + 0.9 * (1 - e)))}px ${font}`;
    g.fillStyle = '#ffffff';
    g.fillText('🔒', f.cx, f.cy - s * (0.14 + 1.6 * (1 - e)));
    if (slam >= 0.35) { g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.beginPath(); g.arc(f.cx, f.cy, s * (0.5 + 1.2 * (slam - 0.35) / 0.35), 0, Math.PI * 2); g.stroke(); }
  }
  g.restore();
}

/** 解けた：錠がはずれて、金色に光る（0.7 秒） */
function drawOpened(g, f, font, a) {
  if (a < 0 || a >= 0.7) return;
  g.save();
  g.globalAlpha = 1 - a / 0.7;
  g.strokeStyle = '#ffe066'; g.lineWidth = 3; g.shadowColor = '#ffe066'; g.shadowBlur = 12;
  g.beginPath(); g.arc(f.cx, f.cy, f.s * (0.5 + a), 0, Math.PI * 2); g.stroke();
  g.font = `bold ${Math.round(f.s * 0.52)}px ${font}`; g.fillStyle = '#ffffff';
  g.fillText('🔓', f.cx, f.cy - f.s * 0.5 * (a / 0.7));
  g.restore();
}

/** 合わせた枠：白い太いふちと、その色の輪。中も明るく */
function drawHover(g, f, o) {
  g.save();
  g.fillStyle = 'rgba(255, 255, 255, 0.14)';
  boxPath(g, f);
  g.fill();
  g.strokeStyle = '#ffffff';
  g.lineWidth = 3;
  g.stroke();
  g.strokeStyle = o.color;
  g.lineWidth = 3;
  boxPath(g, f, 4);
  g.stroke();
  g.restore();
}

/**
 * @param {CanvasRenderingContext2D} g
 * @param {number} x 左上
 * @param {number} y
 * @param {number} s 大きさ
 * @param {{ icon: string, color: string, ready: boolean, glow?: boolean, wait?: number, cooldown?: number, key?: string, corner?: string, name?: string, hover?: boolean, sealed?: number, chain?: boolean }} o
 *   key：左上の数字キー・corner：右下の小さな字（個数・あと何階）・name：枠の下の名前
 * @param {{ font: string, time: number, seal: { slam: number, deny: number, open: number } }} e seal：封印の出来事からの秒
 */
export function drawSlotIcon(g, x, y, s, o, { font, time, seal }) {
  if (o.sealed && seal.deny >= 0 && seal.deny < 0.32) x += Math.sin(seal.deny * 60) * 4 * (1 - seal.deny / 0.32);   // 押しても開かない：横にゆれる
  const f = o.hover ? frame(x - s * 0.05, y - s * 0.05, s * 1.1) : frame(x, y, s);   // 合わせると、真ん中から少し大きく
  const live = o.ready && o.glow;
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = o.chain ? 'rgba(60, 6, 20, 0.94)' : o.ready ? 'rgba(34, 20, 46, 0.94)' : 'rgba(20, 16, 28, 0.94)';   // 付けられ物：暗い赤
  g.strokeStyle = o.ready ? o.color : 'rgba(160, 160, 190, 0.6)';
  g.lineWidth = Math.max(2, s * 0.05);
  if (live) { g.shadowColor = o.color; g.shadowBlur = 6 + 6 * (0.5 + 0.5 * Math.sin(time * 3)); }
  boxPath(g, f);
  g.fill();
  g.stroke();
  g.shadowBlur = 0;
  if (o.chain) {   // 付けられ物：外側に、鎖の輪の点線
    g.save();
    g.setLineDash([4, 3]);
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(255, 200, 210, 0.8)';
    boxPath(g, f, 3);
    g.stroke();
    g.restore();
  }
  g.font = `bold ${Math.round(f.s * 0.58)}px ${font}`;
  g.fillStyle = o.ready ? o.color : 'rgba(200, 200, 220, 0.45)';
  g.fillText(o.icon, f.cx, f.cy + 1);
  if (o.hover) drawHover(g, f, o);
  if (o.wait > 0) drawWait(g, f, o, font);
  if (o.sealed) drawSeal(g, f, o, font, seal.slam);
  else if (o.glow) drawOpened(g, f, font, seal.open);
  if (o.key) {   // 左上：数字キー（枠のかどに、小さな札で）
    const ks = Math.round(s * 0.34);
    const kw = ks + Math.round(s * 0.13) * (o.key.length - 1);   // 変えたキーが 2・3 文字のとき（Spc・N1）は、札を横に広げる
    g.fillStyle = o.hover ? '#ffffff' : 'rgba(12, 6, 18, 0.92)';
    g.beginPath();
    g.roundRect(f.x - 3, f.y - 3, kw, ks, 4);
    g.fill();
    g.font = `bold ${Math.round(s * 0.25)}px ${font}`;
    g.fillStyle = o.hover ? '#2a1020' : '#ffe3f2';
    g.fillText(o.key, f.x - 3 + kw / 2, f.y - 2 + ks / 2);
  }
  if (o.corner) {
    g.font = `bold ${Math.max(10, Math.round(s * 0.34))}px ${font}`;
    g.textAlign = 'right';
    g.textBaseline = 'bottom';
    outline(g, o.corner, f.x + f.s - 2, f.y + f.s, 3);
    g.fillStyle = '#ffe3f2';
    g.fillText(o.corner, f.x + f.s - 2, f.y + f.s);
  }
  if (o.name) {
    g.font = `bold ${Math.round(s * 0.24)}px ${font}`;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    outline(g, o.name, x + s / 2, y + s + 5, 3.5);
    g.fillStyle = o.hover ? '#ffffff' : o.ready ? '#ffeaf5' : '#b9adc4';
    g.fillText(o.name, x + s / 2, y + s + 5);
  }
  g.restore();
}
