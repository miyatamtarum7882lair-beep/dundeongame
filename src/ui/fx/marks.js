// File: src/ui/fx/marks.js
// 戦闘の演出（ui/battleFx.js）：床と体の印：魔法陣・予告の線・光線・鎖・マス
import { easeOut, fadeInOut } from './ease.js';
import { drawShape, drawGlyphCore } from '../fxShapes.js';

export function drawGlyph(g, it, t) {
  const appear = easeOut(Math.min(1, it.age / 0.25));
  const alpha = it.alpha * fadeInOut(t, 0.15, 0.3);
  const r = it.r * (0.7 + 0.3 * appear);
  const spin = it.age * it.spin;
  g.save();
  g.translate(it.x, it.y);
  g.scale(1, it.squash);
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = alpha;
  const grad = g.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.05);
  grad.addColorStop(0, `${it.color}00`);
  grad.addColorStop(0.8, `${it.color}33`);
  grad.addColorStop(1, `${it.color}00`);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(0, 0, r * 1.05, 0, Math.PI * 2);
  g.fill();
  // 光のにじみ（2026-12-08）：前は shadowBlur をつけたまま、目盛り・紋様まで全部ぼかしていて、重なると 1 コマ 10ms 以上かかった。
  //   太く薄い輪を重ねて、にじみに見せる（'lighter' なので、重なると明るくなる）
  g.strokeStyle = it.color;
  g.globalAlpha = alpha * 0.16;
  g.lineWidth = 16;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.stroke();
  g.globalAlpha = alpha * 0.28;
  g.lineWidth = 8;
  g.stroke();
  g.globalAlpha = alpha;
  g.lineWidth = 3;
  g.stroke();
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(0, 0, r * 0.82, 0, Math.PI * 2);
  g.stroke();
  // 外周の目盛りと小さな印（回転）
  g.save();
  g.rotate(spin);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.save();
    g.translate(Math.cos(a) * r * 0.91, Math.sin(a) * r * 0.91);
    g.rotate(a + Math.PI / 2);
    if (i % 3 === 0) drawShape(g, it.mark, r * 0.07, it.color);
    else {
      g.fillStyle = it.color;
      g.fillRect(-1, -r * 0.04, 2, r * 0.08);
    }
    g.restore();
  }
  g.restore();
  g.rotate(-spin * 0.6);
  g.strokeStyle = it.sub;
  drawGlyphCore(g, it.style, r);
  g.restore();
}

/**
 * 鎖・リード・操り糸・鞭（2026-12-17）：その子の手（from）から、のびていく（0.3 秒）。たるんで、ゆっくり揺れる。
 *   拍のたびに、くいっと張って（たるみが消える）、先が少し引かれる。鞭は、拍の前にしなって振りかぶり、拍で床を打つ（主人公には当てない）
 *   chain：桃色の輪をつないだ鎖と、先にハートの留め具／thread：光る細い糸と、きらめき／whip：しなる革ひも
 */
export function drawTether(g, it, t) {
  const T = it.age;
  const grow = Math.min(1, T / 0.3);
  const fade = Math.min(1, (it.life - T) / 0.3);
  if (fade <= 0) return;
  let tug = 0;   // 拍のあと、0.25 秒で張って、ゆるむ
  let wind = 0;  // 鞭：拍の前の振りかぶり
  for (const b of it.beats ?? []) {
    const d = T - b;
    if (d >= 0 && d < 0.35) tug = Math.max(tug, Math.sin(Math.PI * Math.min(1, d / 0.35)));
    if (d < 0 && d > -0.35) wind = Math.max(wind, 1 + d / 0.35);
  }
  const whip = it.style === 'whip';
  const f = it.from;
  const pull = whip ? 0 : 7 * tug;   // 先が、その子のほうへ引かれる
  const dx0 = it.to.x - f.x, dy0 = it.to.y - f.y;
  const len0 = Math.hypot(dx0, dy0) || 1;
  const to = { x: it.to.x - (dx0 / len0) * pull, y: it.to.y - (dy0 / len0) * pull };
  const dx = to.x - f.x, dy = to.y - f.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;   // 横向き
  // たるみ：下へ。張ると消える。鞭は、振りかぶりで上へ大きく弧を描き、打つ瞬間にまっすぐ
  let sag = (whip ? 0.18 : 0.22) * len * (1 - 0.9 * tug) + 4 * Math.sin(T * 2.4);
  if (whip) sag = -0.5 * len * wind + (1 - tug) * 0.12 * len;
  const mx = (f.x + to.x) / 2 + (whip ? nx * sag : 0);
  const my = (f.y + to.y) / 2 + (whip ? ny * sag : sag);
  const pt = (u) => {
    const a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
    return { x: a * f.x + b * mx + c * to.x, y: a * f.y + b * my + c * to.y };
  };
  const U = grow;
  g.save();
  g.globalAlpha *= fade;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (it.style === 'chain') {
    const n = Math.max(6, Math.round(len / 9));
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      if (u > U) break;
      const p = pt(u);
      const q = pt(Math.min(1, u + 0.01));
      const ang = Math.atan2(q.y - p.y, q.x - p.x);
      g.save();
      g.translate(p.x, p.y);
      g.rotate(ang);
      const flat = i % 2 === 0;
      g.strokeStyle = 'rgba(90, 20, 60, 0.55)';
      g.lineWidth = 3.4;
      g.beginPath(); g.ellipse(0, 0, 5.2, flat ? 3.1 : 1.3, 0, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = it.color;
      g.lineWidth = 2.2;
      g.beginPath(); g.ellipse(0, 0, 5.2, flat ? 3.1 : 1.3, 0, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(255, 240, 250, 0.85)';
      g.lineWidth = 0.9;
      g.beginPath(); g.ellipse(0, -0.4, 4.2, flat ? 2.2 : 0.8, 0, Math.PI * 1.1, Math.PI * 1.8); g.stroke();
      g.restore();
    }
    if (U >= 1) {   // 首もとの、ハートの留め具（張るたびに、ちょっと揺れる）
      const p = pt(1);
      g.save();
      g.translate(p.x, p.y + 4);
      g.rotate(0.25 * Math.sin(T * 6) * (0.3 + tug));
      g.fillStyle = it.color;
      g.strokeStyle = 'rgba(90, 20, 60, 0.7)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(0, 6); g.bezierCurveTo(-8, 0, -5, -7, 0, -3); g.bezierCurveTo(5, -7, 8, 0, 0, 6);
      g.fill(); g.stroke();
      g.restore();
    }
  } else {
    // 糸・鞭：外の光 → 色 → 白い芯
    const path = () => {
      g.beginPath();
      const steps = 24;
      for (let i = 0; i <= steps; i++) {
        const p = pt((i / steps) * U);
        if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y);
      }
    };
    const thin = it.style === 'thread';
    g.globalCompositeOperation = thin ? 'lighter' : 'source-over';
    g.strokeStyle = thin ? 'rgba(255, 180, 230, 0.35)' : 'rgba(70, 20, 50, 0.6)';
    g.lineWidth = thin ? 5 : 5.5;
    path(); g.stroke();
    g.strokeStyle = it.color;
    g.lineWidth = thin ? 1.6 : 3.2;
    path(); g.stroke();
    g.strokeStyle = 'rgba(255, 245, 252, 0.8)';
    g.lineWidth = thin ? 0.7 : 1;
    path(); g.stroke();
    if (thin) {   // 糸の上を、きらめきが流れる
      for (let k = 0; k < 3; k++) {
        const p = pt(((T * 0.8 + k / 3) % 1) * U);
        g.fillStyle = 'rgba(255, 255, 255, 0.9)';
        g.beginPath(); g.arc(p.x, p.y, 1.8, 0, Math.PI * 2); g.fill();
      }
    }
    if (whip && tug > 0.05) {   // 打った所：小さなハートの火花（床）
      const p = pt(1);
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = 'rgba(255, 214, 236, ' + (0.8 * tug).toFixed(3) + ')';
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k - 2) * 0.5;
        const r = 6 + 14 * tug;
        g.beginPath(); g.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * 0.6, 1.8, 0, Math.PI * 2); g.fill();
      }
    }
  }
  g.restore();
}

/** 光線：外のにじみ・色の帯・白い芯の三重。伸びる→ゆらめく→細くなって消える。流れるハートと、撃った所・当たった所の光 */
export function drawBeam(g, it, t) {
  const dx = it.to.x - it.from.x;
  const dy = it.to.y - it.from.y;
  const len = Math.hypot(dx, dy) || 1;
  const grow = Math.min(1, t / 0.12);
  const out = t > 0.6 ? Math.max(0, 1 - (t - 0.6) / 0.4) : 1;
  const fade = out * (it.alpha ?? 1);   // alpha（2026-12-23）：うすい光
  const wob = 1 + 0.12 * Math.sin(it.age * 60) + 0.06 * Math.sin(it.age * 23);
  const w = it.width * wob * (0.35 + 0.65 * out);
  const L = len * grow;
  g.save();
  g.translate(it.from.x, it.from.y);
  g.rotate(Math.atan2(dy, dx));
  g.globalCompositeOperation = 'lighter';
  // 外のにじみ
  g.globalAlpha = 0.35 * fade;
  g.fillStyle = it.color;
  g.fillRect(0, -w * 1.3, L, w * 2.6);
  // 色の帯
  g.globalAlpha = 0.85 * fade;
  const band = g.createLinearGradient(0, -w * 0.7, 0, w * 0.7);
  band.addColorStop(0, `${it.color}00`);
  band.addColorStop(0.5, it.color);
  band.addColorStop(1, `${it.color}00`);
  g.fillStyle = band;
  g.fillRect(0, -w * 0.7, L, w * 1.4);
  // 白い芯
  g.globalAlpha = fade;
  g.fillStyle = '#ffffff';
  g.fillRect(0, -w * 0.18, L, w * 0.36);
  // 流れるハート
  g.globalAlpha = 0.9 * fade;
  g.fillStyle = '#ffe3f2';
  const step = 46;
  const shift = (it.age * 520) % step;
  g.font = `bold ${Math.round(10 + w * 0.6)}px sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let x = shift; x < L - 8; x += step) g.fillText('♥', x, Math.sin(x * 0.08 + it.age * 20) * w * 0.4);
  // 撃った所（胸元）と、当たった所の光
  for (const [px, r] of [[0, w * 1.6], [L, w * (1.8 + 0.6 * Math.sin(it.age * 40))]]) {
    const gl = g.createRadialGradient(px, 0, 0, px, 0, r * 1.6);
    gl.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    gl.addColorStop(0.4, `${it.color}cc`);
    gl.addColorStop(1, `${it.color}00`);
    g.fillStyle = gl;
    g.beginPath();
    g.arc(px, 0, r * 1.6, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/**
 * 光の柱・光の糸（2026-12-29）：from から to へ、やわらかい光の帯。予告線（telegraph）とちがって、矢じりも山形も、明滅も無い
 *   fade 'end'：先が消えていく（床から立ちのぼる柱・上から降る光）／'none'：先まで同じ（二つを結ぶ糸）
 */
export function drawShaft(g, it, t) {
  const dx = it.to.x - it.from.x, dy = it.to.y - it.from.y;
  const len = (Math.hypot(dx, dy) || 1) * (1 - (1 - Math.min(1, t / 0.25)) ** 3);   // すっと伸びて
  g.save();
  g.translate(it.from.x, it.from.y);
  g.rotate(Math.atan2(dy, dx));
  g.globalCompositeOperation = 'lighter';
  const grad = (c, a) => { const l = g.createLinearGradient(0, 0, len, 0); const [p, q, r] = it.fade === 'none' ? [a, a, a] : [a, a * 0.6, 0]; const h = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0'); l.addColorStop(0, `${c}${h(p)}`); l.addColorStop(0.5, `${c}${h(q)}`); l.addColorStop(1, `${c}${h(r)}`); return l; };
  g.globalAlpha = it.alpha * fadeInOut(t, 0.12, 0.5);   // ゆっくり消える
  const w = it.width * (1 - 0.35 * t);
  for (const [k, c, a] of [[1, it.color, 0.28], [0.68, it.color, 0.34], [0.4, it.color, 0.45], [0.16, '#ffffff', 0.7]]) { g.fillStyle = grad(c, a); g.fillRect(0, -w * k / 2, len, w * k); }
  g.restore();
}

export function drawTelegraph(g, it, t) {
  const dx = it.to.x - it.from.x;
  const dy = it.to.y - it.from.y;
  const len = Math.hypot(dx, dy) || 1;
  const pulse = 0.65 + 0.35 * Math.sin(it.age * 18);
  g.save();
  g.translate(it.from.x, it.from.y);
  g.rotate(Math.atan2(dy, dx));
  g.globalAlpha = it.alpha * fadeInOut(t, 0.1, 0.25) * pulse;
  g.globalCompositeOperation = 'lighter';
  const grad = g.createLinearGradient(0, 0, len, 0);
  grad.addColorStop(0, `${it.color}00`);
  grad.addColorStop(0.3, `${it.color}88`);
  grad.addColorStop(1, `${it.color}ee`);
  g.fillStyle = grad;
  g.fillRect(0, -it.width / 2, Math.max(0, len - 14), it.width);
  // 流れる山形
  g.fillStyle = it.color;
  const step = 34;
  const shift = (it.age * 140) % step;
  for (let x = shift; x < len - 20; x += step) {
    g.beginPath();
    g.moveTo(x, -it.width * 0.9);
    g.lineTo(x + 10, 0);
    g.lineTo(x, it.width * 0.9);
    g.lineTo(x + 5, 0);
    g.closePath();
    g.fill();
  }
  g.beginPath();
  g.moveTo(len, 0);
  g.lineTo(len - 22, -it.width * 1.4);
  g.lineTo(len - 22, it.width * 1.4);
  g.closePath();
  g.fill();
  g.restore();
}

export function drawTileMark(g, it, t) {
  const half = it.size / 2;
  const pulse = 0.55 + 0.45 * Math.sin(it.age * 14);
  g.save();
  g.translate(it.x, it.y);
  g.scale(1, 0.55);
  g.globalAlpha = it.alpha * fadeInOut(t, 0.1, 0.3) * pulse;
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = `${it.color}44`;
  g.fillRect(-half, -half, it.size, it.size);
  g.strokeStyle = it.color;
  g.lineWidth = 4;
  const c = half * 0.45;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    g.beginPath();
    g.moveTo(sx * half, sy * (half - c));
    g.lineTo(sx * half, sy * half);
    g.lineTo(sx * (half - c), sy * half);
    g.stroke();
  }
  g.restore();
}
