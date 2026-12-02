// File: src/ui/magic3d.js
// 女の子の魔法の見た目（2026-12-02。battle/combatMagic.js）
//   drawHeroDollPersp：身代わり人形（主人公そっくりの小さな布の人形。茶色い髪・青い服・胸にハート。撫でられると揺れる）
//   drawRitualCircle：堕落の儀式の魔法陣（足もとの床に寝た、二重の円と星。完成に近いほど明るく、速く回る）

/** q：足もとの画面の点（persp.ground）。hp・maxHp：ほつれ */
export function drawHeroDollPersp(g, q, time, { hp = 2, maxHp = 2, visible = true } = {}) {
  const s = q.s;
  const sway = Math.sin(time * 4) * 0.08;
  g.save();
  if (!visible) g.globalAlpha = 0.5;
  // 影
  g.fillStyle = 'rgba(30,0,30,0.35)';
  g.beginPath(); g.ellipse(q.x, q.y, 16 * s, 5 * s, 0, 0, Math.PI * 2); g.fill();
  // 紫の光（呪いの気配）
  const gl = g.createRadialGradient(q.x, q.y - 22 * s, 2, q.x, q.y - 22 * s, 34 * s);
  gl.addColorStop(0, 'rgba(180,107,255,0.45)');
  gl.addColorStop(1, 'rgba(180,107,255,0)');
  g.fillStyle = gl;
  g.beginPath(); g.arc(q.x, q.y - 22 * s, 34 * s, 0, Math.PI * 2); g.fill();
  g.translate(q.x, q.y);
  g.rotate(sway);
  g.scale(s, s);
  // 足
  g.fillStyle = '#6b4a8a';
  g.fillRect(-6, -10, 4, 10); g.fillRect(2, -10, 4, 10);
  // 体（青い服）
  g.fillStyle = '#4a78c8';
  g.beginPath(); g.roundRect(-9, -30, 18, 22, 5); g.fill();
  g.fillStyle = '#8a5a3a';
  g.fillRect(-9, -20, 18, 3);
  // 腕
  g.fillStyle = '#f0c8a8';
  g.fillRect(-13, -28, 4, 12); g.fillRect(9, -28, 4, 12);
  // 頭と髪（とがった茶色）
  g.fillStyle = '#f0c8a8';
  g.beginPath(); g.arc(0, -38, 9, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#8a5a2a';
  g.beginPath();
  g.moveTo(-10, -40); g.lineTo(-8, -50); g.lineTo(-3, -45); g.lineTo(0, -52); g.lineTo(4, -45); g.lineTo(9, -49); g.lineTo(10, -38);
  g.quadraticCurveTo(0, -44, -10, -40);
  g.fill();
  // ボタンの目（人形らしく）
  g.fillStyle = '#2a1030';
  g.beginPath(); g.arc(-3.5, -38, 1.6, 0, Math.PI * 2); g.arc(3.5, -38, 1.6, 0, Math.PI * 2); g.fill();
  // 胸のハート（呪いの印）
  const pulse = 0.7 + 0.3 * Math.sin(time * 6);
  g.fillStyle = `rgba(255,79,163,${pulse.toFixed(2)})`;
  g.beginPath();
  g.moveTo(0, -18); g.bezierCurveTo(-6, -22, -4, -27, 0, -24); g.bezierCurveTo(4, -27, 6, -22, 0, -18);
  g.fill();
  // 縫い目・ほつれ
  g.strokeStyle = 'rgba(255,240,250,0.8)';
  g.lineWidth = 1;
  g.setLineDash([2, 2]);
  g.beginPath(); g.moveTo(-9, -30); g.lineTo(9, -30); g.stroke();
  g.setLineDash([]);
  const torn = Math.max(0, maxHp - hp);
  if (torn > 0) {
    g.strokeStyle = '#2a1030';
    g.lineWidth = 1.5;
    for (let i = 0; i < torn; i++) { g.beginPath(); g.moveTo(-6 + 6 * i, -28); g.lineTo(-2 + 6 * i, -22); g.lineTo(-5 + 6 * i, -16); g.stroke(); }
  }
  g.restore();
  // 名札
  if (visible) {
    g.save();
    g.font = `bold ${Math.max(8, Math.round(11 * s))}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(40,0,40,0.85)';
    g.strokeText('身代わり人形', q.x, q.y + 12 * s);
    g.fillStyle = '#e8c8ff';
    g.fillText('身代わり人形', q.x, q.y + 12 * s);
    g.restore();
  }
}

/** 堕落の儀式の魔法陣。P：persp・cx, cy：足もと（ワールド − カメラ）・k：進み（0〜1） */
export function drawRitualCircle(g, P, cx, cy, T, k, time, lift = 0) {
  const R = T * (1.1 + 0.3 * k);
  const pts = (r, n, rot) => Array.from({ length: n }, (_, i) => {
    const a = rot + (i / n) * Math.PI * 2;
    return P.ground(cx + Math.cos(a) * r, cy + Math.sin(a) * r, lift);
  });
  const ring = (r, rot) => pts(r, 40, rot);
  const rot = time * (0.4 + 1.6 * k);
  g.save();
  g.globalCompositeOperation = 'lighter';
  const col = `rgba(255,${Math.round(60 + 120 * k)},${Math.round(140 - 60 * k)},${(0.35 + 0.45 * k).toFixed(2)})`;
  g.strokeStyle = col;
  g.lineWidth = 2 + 2 * k;
  for (const r of [R, R * 0.82]) {
    const ps = ring(r, rot);
    g.beginPath();
    ps.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.closePath();
    g.stroke();
  }
  // 五芒星
  const star = pts(R * 0.8, 5, -rot);
  g.beginPath();
  for (let i = 0; i <= 5; i++) { const p = star[(i * 2) % 5]; i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }
  g.stroke();
  // 外の輪の上のハート（進みのぶんだけ灯る）
  const marks = pts(R * 1.08, 12, rot * 0.5);
  marks.forEach((p, i) => {
    if (i / 12 > k) return;
    g.fillStyle = 'rgba(255,211,107,0.9)';
    g.beginPath(); g.arc(p.x, p.y, 3 * p.s, 0, Math.PI * 2); g.fill();
  });
  g.restore();
}
