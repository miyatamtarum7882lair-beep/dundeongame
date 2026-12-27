// File: src/ui/overlays/shapes.js
// マップの上の印に使う、小さな形：ハート・きらめき・落ちている物の絵

/** たるんだホース（p0 → p3。まん中が sag 下がる）。中を、粒が p0 から p3 へ流れる（flow 0〜1 で濃く） */
export const hose = (g, p0, p3, sag, col, t, flow) => {
  const p1 = { x: p0.x + (p3.x - p0.x) * 0.3, y: p0.y + (p3.y - p0.y) * 0.3 + sag };
  const p2 = { x: p0.x + (p3.x - p0.x) * 0.7, y: p0.y + (p3.y - p0.y) * 0.7 + sag };
  const path = () => { g.beginPath(); g.moveTo(p0.x, p0.y); g.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y); };
  g.save();
  g.lineCap = 'round';
  path(); g.strokeStyle = 'rgba(70, 10, 45, 0.6)'; g.lineWidth = 7; g.stroke();
  path(); g.strokeStyle = 'rgba(255, 228, 242, 0.9)'; g.lineWidth = 5; g.stroke();
  path(); g.strokeStyle = hexA(col, 0.35 + 0.5 * flow); g.lineWidth = 3; g.stroke();
  if (flow > 0.01) {
    for (let i = 0; i < 6; i++) {
      const u = (t * 0.8 + i / 6) % 1;
      const a = (1 - u) ** 3; const b = 3 * (1 - u) ** 2 * u; const c = 3 * (1 - u) * u * u; const d = u ** 3;
      g.globalAlpha = flow * Math.sin(Math.PI * u);
      g.fillStyle = i % 2 ? '#ffffff' : col;
      g.beginPath();
      g.arc(a * p0.x + b * p1.x + c * p2.x + d * p3.x, a * p0.y + b * p1.y + c * p2.y + d * p3.y, 2.2, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
};

// ── 床に落ちている物の形（2026-12-09：1 文字の札から、物の形に） ──
export function drawTwinkle(g, x, y, r, c) {
  g.save();
  g.fillStyle = c;
  g.globalAlpha = 0.85;
  g.beginPath();
  g.moveTo(x, y - r * 2);
  g.quadraticCurveTo(x, y, x + r * 2, y);
  g.quadraticCurveTo(x, y, x, y + r * 2);
  g.quadraticCurveTo(x, y, x - r * 2, y);
  g.quadraticCurveTo(x, y, x, y - r * 2);
  g.fill();
  g.restore();
}

export function heartPath(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.9);
  g.bezierCurveTo(x - s * 1.3, y + s * 0.1, x - s * 0.8, y - s * 0.9, x, y - s * 0.35);
  g.bezierCurveTo(x + s * 0.8, y - s * 0.9, x + s * 1.3, y + s * 0.1, x, y + s * 0.9);
  g.closePath();
}

// 宝箱：丸い蓋・金の帯・ハートの錠。金の箱は水色の宝石、遺物の箱は紫
export function drawChestIcon(g, x, y, color, gold, t) {
  const w = 26, h = 14;
  const by = y - 2;
  // 隙間から漏れる光
  g.save();
  g.globalAlpha = 0.5 + 0.15 * Math.sin(t * 1.4);
  g.fillStyle = color;
  g.fillRect(x - w / 2 + 2, by - 1.5, w - 4, 3);
  g.restore();
  // 本体
  const grd = g.createLinearGradient(0, by, 0, by + h);
  grd.addColorStop(0, gold ? '#7a3f5c' : '#5d2f63');
  grd.addColorStop(1, gold ? '#40182e' : '#2c1236');
  g.fillStyle = grd;
  g.strokeStyle = '#ffd36b';
  g.lineWidth = 1.6;
  g.beginPath();
  g.roundRect(x - w / 2, by, w, h, 3);
  g.fill();
  g.stroke();
  // 蓋（丸い）
  const lg = g.createLinearGradient(0, by - 11, 0, by);
  lg.addColorStop(0, gold ? '#a5577c' : '#8a4b94');
  lg.addColorStop(1, gold ? '#6a2a4c' : '#4b2257');
  g.fillStyle = lg;
  g.beginPath();
  g.moveTo(x - w / 2, by);
  g.lineTo(x - w / 2, by - 5);
  g.quadraticCurveTo(x - w / 2, by - 12, x, by - 12);
  g.quadraticCurveTo(x + w / 2, by - 12, x + w / 2, by - 5);
  g.lineTo(x + w / 2, by);
  g.closePath();
  g.fill();
  g.stroke();
  // 金の帯
  g.shadowBlur = 0;
  g.fillStyle = '#ffd36b';
  for (const dx of [-8, 8]) {
    g.fillRect(x + dx - 1.5, by - 11, 3, h + 11);
  }
  // ハートの錠
  g.fillStyle = gold ? '#7ff0ff' : '#ff7ac0';
  heartPath(g, x, by + 3, 4.2);
  g.fill();
  g.strokeStyle = '#fff3c4';
  g.lineWidth = 1;
  g.stroke();
  // 蓋のつや
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(x - 9, by - 9);
  g.quadraticCurveTo(x - 4, by - 11, x - 1, by - 11);
  g.stroke();
}

// ごほうび：包み紙のハートの飴
export function drawTreatIcon(g, x, y, color, t) {
  g.fillStyle = '#ffd9ec';
  for (const sd of [-1, 1]) {
    g.beginPath();
    g.moveTo(x + sd * 7, y);
    g.lineTo(x + sd * 14, y - 5);
    g.lineTo(x + sd * 13, y);
    g.lineTo(x + sd * 14, y + 5);
    g.closePath();
    g.fill();
  }
  const hg = g.createRadialGradient(x - 3, y - 3, 1, x, y, 10);
  hg.addColorStop(0, '#fff1c8');
  hg.addColorStop(1, color);
  g.fillStyle = hg;
  heartPath(g, x, y, 8.5);
  g.fill();
  g.strokeStyle = '#ff5fa8';
  g.lineWidth = 1.4;
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.7)';
  g.beginPath();
  g.arc(x - 3, y - 2, 3, Math.PI * 1.1, Math.PI * 1.6);
  g.stroke();
}

// 毛糸玉：糸の巻きと、ほどけた糸
export function drawYarnIcon(g, x, y, color, t) {
  const yg = g.createRadialGradient(x - 3, y - 3, 1, x, y, 11);
  yg.addColorStop(0, '#ffc2e0');
  yg.addColorStop(1, '#d13d86');
  g.fillStyle = yg;
  g.beginPath();
  g.arc(x, y, 10, 0, Math.PI * 2);
  g.fill();
  g.shadowBlur = 0;
  g.strokeStyle = 'rgba(255,230,245,0.75)';
  g.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.ellipse(x, y, 10, 4 + i * 1.5, -0.6 + i * 0.5, 0, Math.PI * 2);
    g.stroke();
  }
  g.strokeStyle = color;
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(x + 8, y + 6);
  g.bezierCurveTo(x + 14, y + 12, x + 4, y + 16, x + 12 + Math.sin(t) * 2, y + 20);
  g.stroke();
}

// おあずけの雫：ピンクの涙形に小さなハート
export function drawDropIcon(g, x, y, color) {
  const dg = g.createLinearGradient(0, y - 12, 0, y + 10);
  dg.addColorStop(0, '#ffd1e8');
  dg.addColorStop(1, color);
  g.fillStyle = dg;
  g.beginPath();
  g.moveTo(x, y - 13);
  g.bezierCurveTo(x + 4, y - 5, x + 10, y, x + 10, y + 4);
  g.arc(x, y + 4, 10, 0, Math.PI, false);
  g.bezierCurveTo(x - 10, y, x - 4, y - 5, x, y - 13);
  g.fill();
  g.shadowBlur = 0;
  g.fillStyle = 'rgba(255,255,255,0.8)';
  heartPath(g, x, y + 4, 3.5);
  g.fill();
}

// 砥石：斜めの石と、研いだ刃の光
export function drawStoneIcon(g, x, y, color) {
  g.save();
  g.translate(x, y);
  g.rotate(-0.35);
  const sg = g.createLinearGradient(0, -6, 0, 6);
  sg.addColorStop(0, '#c9c3d8');
  sg.addColorStop(1, '#6c6580');
  g.fillStyle = sg;
  g.strokeStyle = color;
  g.lineWidth = 1.6;
  g.beginPath();
  g.roundRect(-12, -6, 24, 12, 3);
  g.fill();
  g.stroke();
  g.shadowBlur = 0;
  g.strokeStyle = 'rgba(255,255,255,0.6)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(-9, -3);
  g.lineTo(8, -3);
  g.stroke();
  g.restore();
  g.fillStyle = color;
  heartPath(g, x + 9, y - 10, 3.5);
  g.fill();
}

// 武器：細身の剣（金の鍔・ハートの柄頭）
export function drawSwordIcon(g, x, y, color) {
  g.save();
  g.translate(x, y);
  g.rotate(-Math.PI / 4);
  const bg = g.createLinearGradient(-2, 0, 2, 0);
  bg.addColorStop(0, '#f4f0ff');
  bg.addColorStop(1, '#9d96b8');
  g.fillStyle = bg;
  g.beginPath();
  g.moveTo(0, -16);
  g.lineTo(2.6, -12);
  g.lineTo(2.6, 4);
  g.lineTo(-2.6, 4);
  g.lineTo(-2.6, -12);
  g.closePath();
  g.fill();
  g.shadowBlur = 0;
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(-7, 4, 14, 3, 1.5);
  g.fill();
  g.fillStyle = '#7a2f5c';
  g.fillRect(-1.6, 7, 3.2, 7);
  g.fillStyle = '#ff7ac0';
  heartPath(g, 0, 16, 3);
  g.fill();
  g.restore();
}

// 防具：胸当て（リボンとハートの飾り）
export function drawArmorIcon(g, x, y, color) {
  const ag = g.createLinearGradient(0, y - 11, 0, y + 12);
  ag.addColorStop(0, '#e9f8ff');
  ag.addColorStop(1, '#7fb9d6');
  g.fillStyle = ag;
  g.strokeStyle = color;
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(x - 11, y - 9);
  g.quadraticCurveTo(x - 5, y - 6, x, y - 9);
  g.quadraticCurveTo(x + 5, y - 6, x + 11, y - 9);
  g.lineTo(x + 9, y + 4);
  g.quadraticCurveTo(x + 5, y + 11, x, y + 12);
  g.quadraticCurveTo(x - 5, y + 11, x - 9, y + 4);
  g.closePath();
  g.fill();
  g.stroke();
  g.shadowBlur = 0;
  g.fillStyle = '#ff7ac0';
  heartPath(g, x, y + 1, 4);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.6)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x - 7, y - 5);
  g.lineTo(x - 6, y + 3);
  g.stroke();
}

// 床に落ちている物：お金（金色の粒）と装備（ふわふわ浮かぶ札）
export const RELIC_COLOR = '#d9a6ff';

/** #rrggbb に透明度を付けた rgba（部位の祭壇。2026-12-03） */
export const hexA = (hex, a) => { const n = parseInt(String(hex).slice(1, 7), 16); return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Math.max(0, Math.min(1, a))})`; };
