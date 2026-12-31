// File: src/ui/tubeLiquid.js
// 管の内側の経験値。縁に残る液と中央の液で動く速さを変え、液面の奥と手前を描き分ける。
export function drawTubeLiquid(g, inner, wide, { frac, layer, color, time, surge, bend, pinch }) {
  const { x, y, w, h } = inner;
  const cx = x + w / 2;
  const base = y + h;
  const height = h * frac;
  const surface = base - height;
  const right = wide.x + wide.w;
  const depth = Math.min(1, height / 12);
  // 新しく入った分の勢いは、壁に沿う縁よりも中央に大きく現れる。
  const tilt = depth * (Math.sin(time * 1.8) * 1.25 + 2 * surge * Math.sin((1 - surge) * 5));
  const wave = depth * (Math.sin(time * 1.25 + 0.7) * 1.1 + 36 * bend + surge * 2);
  const leftY = surface - depth * (3 + w * 0.055) + tilt;
  const rightY = surface - depth * (3 + w * 0.055) - tilt;
  const crest = (dy) => {
    g.moveTo(wide.x, leftY);
    g.lineTo(x, leftY);
    g.bezierCurveTo(x + w * 0.12, surface + tilt, cx - w * 0.26, surface + dy + wave, cx, surface + dy + wave);
    g.bezierCurveTo(cx + w * 0.26, surface + dy + wave, x + w * 0.88, surface - tilt, x + w, rightY);
    g.lineTo(right, rightY);
  };
  const fill = (n, level) => {
    const [light, shade] = color(n);
    const liquid = g.createLinearGradient(0, level, 0, base);
    liquid.addColorStop(0, '#fffdf5');
    liquid.addColorStop(0.21, light);
    liquid.addColorStop(1, shade);
    g.fillStyle = liquid;
    g.fillRect(wide.x, y, wide.w, h);
    // 濃い層の中にも、奥をゆっくり移動する筋を残す。
    for (let i = 0; i < 2; i++) {
      const phase = time * 0.62 + i * 2.6;
      g.beginPath();
      for (let j = 0; j <= 16; j++) {
        const t = j / 16;
        const xx = cx + w * (0.22 * Math.sin(phase + 8 * t) + 0.09 * Math.sin(phase - 6 * t));
        if (j === 0) g.moveTo(xx, y);
        else g.lineTo(xx, y + t * h);
      }
      const ribbon = g.createLinearGradient(0, y, 0, base);
      const middle = 0.5 + 0.29 * Math.sin(phase);
      ribbon.addColorStop(0, 'rgba(255,216,229,0)');
      ribbon.addColorStop(middle, i ? 'rgba(255,255,247,0.64)' : 'rgba(234,104,163,0.26)');
      ribbon.addColorStop(1, 'rgba(255,216,229,0)');
      g.strokeStyle = ribbon;
      g.lineWidth = w * (i ? 0.1 : 0.23);
      g.stroke();
    }
  };

  if (layer > 0) fill(layer - 1, y);
  if (height > 0.5) {
    g.save();
    g.beginPath();
    crest(-2.5 * depth);
    g.lineTo(right, base);
    g.lineTo(wide.x, base);
    g.closePath();
    g.clip();
    fill(layer, surface);
    // 手前の弧の下に屈折した影を落とす。上の層も白いときに、層の境目を見失わないようにする。
    g.beginPath();
    crest(1.7 * depth);
    g.strokeStyle = 'rgba(166,56,115,0.38)';
    g.lineWidth = 4;
    g.stroke();
    g.beginPath();
    crest(0);
    g.strokeStyle = '#fffdf4';
    g.lineWidth = 2;
    g.stroke();
    g.restore();
  }
  if (pinch > 0 && frac > 0) {
    // 特殊な技で胴が隠れたときは、先端からも進みが分かるようにする。
    const cap = Math.min(h, w * 1.12);
    g.save();
    g.globalAlpha *= pinch;
    g.fillStyle = color(layer)[0];
    g.fillRect(wide.x, y + cap * (1 - frac), wide.w, cap * frac);
    g.restore();
  }
  // 液の中に残った小さな気泡。じわじわ持ち上がり、表面に着く手前で溶ける。
  const wet = layer ? h : height;
  if (wet > 10) {
    g.save();
    for (let j = 0; j < 8; j++) {
      const age = (time * (0.07 + 0.012 * (j % 4)) + j * 0.382) % 1;
      const rise = h * age;
      if (rise + 6 >= wet) continue;
      const bx = cx + w * (0.24 * Math.cos(j * 2.4) + 0.055 * Math.sin(age * 10 + j));
      const by = base - rise;
      const r = w * (0.027 + 0.015 * (j % 3));
      g.globalAlpha = Math.min(0.85, (wet - rise - 6) / 12, rise / 10);
      g.fillStyle = 'rgba(176,67,122,0.38)';
      g.beginPath();
      g.ellipse(bx, by, r, r * 1.25, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fffefa';
      g.beginPath();
      g.arc(bx - r * 0.2, by - r * 0.34, r * 0.76, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
  // 反射は液面と別に動く。ガラスの暗い縁と、細く白い照り返しを空の部分にも残す。
  const sheen = g.createLinearGradient(x, 0, x + w, 0);
  const glint = 0.24 + 0.035 * Math.sin(time * 0.85) + bend * 0.35;
  sheen.addColorStop(0, 'rgba(48,13,70,0.5)');
  sheen.addColorStop(0.1, 'rgba(164,84,157,0.23)');
  sheen.addColorStop(glint - 0.05, 'rgba(255,255,255,0.03)');
  sheen.addColorStop(glint, 'rgba(255,255,253,0.56)');
  sheen.addColorStop(glint + 0.07, 'rgba(255,235,255,0.11)');
  sheen.addColorStop(0.53, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.73, 'rgba(221,110,171,0.12)');
  sheen.addColorStop(0.86, 'rgba(115,37,96,0.34)');
  sheen.addColorStop(0.93, 'rgba(255,225,255,0.32)');
  sheen.addColorStop(1, 'rgba(54,22,83,0.55)');
  g.fillStyle = sheen;
  g.fillRect(wide.x, y, wide.w, h);
  g.fillStyle = 'rgba(255,255,255,0.8)';
  g.beginPath();
  g.ellipse(cx - w * 0.18, y + w * 0.18, w * 0.15, w * 0.06, -0.45, 0, 2 * Math.PI);
  g.fill();
  const reflection = g.createLinearGradient(0, y, 0, base);
  reflection.addColorStop(0, 'rgba(255,255,255,0)');
  reflection.addColorStop(0.28, 'rgba(255,255,255,0.67)');
  reflection.addColorStop(0.46, 'rgba(255,255,255,0.05)');
  reflection.addColorStop(0.78, 'rgba(255,255,246,0.8)');
  reflection.addColorStop(1, 'rgba(255,255,255,0.04)');
  g.fillStyle = reflection;
  g.beginPath();
  g.roundRect(x + w * glint, y + w * 0.35, w * 0.055, Math.max(0, h - w * 0.55), 2);
  g.fill();
  return surface;
}
