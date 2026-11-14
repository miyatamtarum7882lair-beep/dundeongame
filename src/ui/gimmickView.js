// File: src/ui/gimmickView.js
// 強敵の仕掛け（battle/combatGimmick.js）を床に描く：結界・場・罠・追いかけてくる投げキッス・分身の本体の目印・しーっ……
//   どれも「見て、避けられる」ように、はっきり描く（ピンクとハートを基調に）

function heartPath(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x - s * 0.9, y - s * 0.2, x - s * 0.45, y - s * 0.95, x, y - s * 0.4);
  g.bezierCurveTo(x + s * 0.45, y - s * 0.95, x + s * 0.9, y - s * 0.2, x, y + s * 0.35);
  g.closePath();
}

const ZONE_LOOK = {
  sun: { fill: 'rgba(255, 214, 120, 0.16)', edge: '#ffd36b', icon: '☀' },
  wet: { fill: 'rgba(120, 200, 255, 0.16)', edge: '#9fe3ff', icon: '💧' },
  mist: { fill: 'rgba(255, 140, 200, 0.2)', edge: '#ff9fd0', icon: '♨' },
  domain: { fill: 'rgba(200, 40, 80, 0.14)', edge: '#e8b84a', icon: '♛' },
  heavy: { fill: 'rgba(255, 90, 160, 0.18)', edge: '#ff4fa3', icon: '♥' }
};

export function drawGimmicks(g, exp, combat, fx, B, time, overlays = []) {
  if (!exp?.map || exp.base) return;
  const T = B.tile.size;
  const map = exp.map;
  const vis = (x, y) => map.isVisible(x, y);
  const tl = (x, y) => fx.toScreen(x * T, y * T);
  g.save();

  // 1. 場：届くマスを、うっすら塗る
  for (const z of exp.hazards ?? []) {
    if (z.kind !== 'zone') continue;
    const L = ZONE_LOOK[z.zone] ?? ZONE_LOOK.heavy;
    const beat = 0.6 + 0.4 * Math.sin(time * 2.4 + z.cx);
    for (let y = z.cy - z.r; y <= z.cy + z.r; y++) {
      for (let x = z.cx - z.r; x <= z.cx + z.r; x++) {
        if (!vis(x, y) || !map.isWalkable(x, y)) continue;
        const p = tl(x, y);
        g.globalAlpha = 0.6 + 0.4 * beat;
        g.fillStyle = L.fill;
        g.fillRect(p.x + 1, p.y + 1, T - 2, T - 2);
        const edge = Math.max(Math.abs(x - z.cx), Math.abs(y - z.cy)) === z.r;
        if (edge) {
          g.globalAlpha = 0.55;
          g.strokeStyle = L.edge;
          g.lineWidth = 2;
          g.setLineDash([6, 6]);
          g.lineDashOffset = -time * 16;
          g.strokeRect(p.x + 2, p.y + 2, T - 4, T - 4);
          g.setLineDash([]);
        }
      }
    }
    if (vis(z.cx, z.cy)) {
      const c = fx.toScreen(z.cx * T + T / 2, z.cy * T - 8);
      g.globalAlpha = 0.9;
      g.font = `bold 15px ${B.ui.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(40, 0, 30, 0.85)';
      const label = `${L.icon} ${z.label}（${Math.max(0, z.turns)}）`;
      g.strokeText(label, c.x, c.y - 70);
      g.fillStyle = L.edge;
      g.fillText(label, c.x, c.y - 70);
    }
  }

  // 2. 罠：ご奉仕陣（魔法陣）・爪痕（三本線）・入れ替わりの跡
  for (const h of exp.hazards ?? []) {
    if ((h.kind !== 'trap' && h.kind !== 'mark') || !vis(h.x, h.y)) continue;
    const p = fx.toScreen(h.x * T + T / 2, h.y * T + T - 14);
    const pulse = 0.55 + 0.45 * Math.sin(time * 4 + h.x * 1.3);
    g.save();
    g.translate(p.x, p.y);
    g.scale(1, 0.45);
    g.globalAlpha = 0.45 + 0.4 * pulse;
    g.strokeStyle = h.color;
    g.shadowColor = h.color;
    g.shadowBlur = 12;
    g.lineWidth = 3;
    if (h.kind === 'mark') {
      heartPath(g, 0, 0, 16);
      g.stroke();
    } else if (h.trap === 'claw') {
      for (let i = -1; i <= 1; i++) {
        g.beginPath();
        g.moveTo(-14 + i * 10, -18);
        g.quadraticCurveTo(-4 + i * 10, 0, -10 + i * 10, 20);
        g.stroke();
      }
    } else {
      g.beginPath();
      g.arc(0, 0, 26, 0, Math.PI * 2);
      g.stroke();
      g.rotate(time * 1.2);
      g.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
        const x = Math.cos(a) * 22;
        const y = Math.sin(a) * 22;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath();
      g.stroke();
      heartPath(g, 0, 2, 9);
      g.stroke();
    }
    g.restore();
  }

  // 3. 結界：ハートの格子の壁（残りの固さの印）
  for (const b of exp.barriers ?? []) {
    if (!vis(b.x, b.y)) continue;
    const p = tl(b.x, b.y);
    const beat = 0.5 + 0.5 * Math.sin(time * 3 + b.x + b.y);
    g.save();
    g.globalAlpha = 0.32 + 0.12 * beat;
    g.fillStyle = b.color;
    g.fillRect(p.x + 3, p.y - T * 0.35, T - 6, T * 1.25);
    g.globalAlpha = 0.85;
    g.strokeStyle = b.sub ?? '#ffffff';
    g.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      const x = p.x + 3 + ((T - 6) * i) / 4;
      g.beginPath();
      g.moveTo(x, p.y - T * 0.35);
      g.lineTo(x, p.y + T * 0.9);
      g.stroke();
    }
    g.shadowColor = b.color;
    g.shadowBlur = 14;
    g.lineWidth = 3;
    g.strokeStyle = b.heartCage ? '#ffffff' : b.color;
    heartPath(g, p.x + T / 2, p.y + T * 0.28 + Math.sin(time * 3 + b.x) * 2, 13);
    g.stroke();
    g.shadowBlur = 0;
    // ひび：叩かれた分
    if (b.hp < b.maxHp) {
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(p.x + T * 0.3, p.y - T * 0.2);
      g.lineTo(p.x + T * 0.55, p.y + T * 0.2);
      g.lineTo(p.x + T * 0.4, p.y + T * 0.5);
      g.lineTo(p.x + T * 0.7, p.y + T * 0.8);
      g.stroke();
    }
    g.restore();
  }

  // 4. 追いかけてくる投げキッス
  for (const m of exp.hazards ?? []) {
    if (m.kind !== 'missile' || !vis(m.x, m.y)) continue;
    const p = fx.toScreen(m.x * T + T / 2, m.y * T + T / 2);
    const bob = Math.sin(time * 5 + m.seed) * 5;
    g.save();
    g.globalAlpha = 0.95;
    g.shadowColor = m.color;
    g.shadowBlur = 18;
    g.fillStyle = m.color;
    heartPath(g, p.x, p.y - 24 + bob, 16 + 2 * Math.sin(time * 8 + m.seed));
    g.fill();
    g.shadowBlur = 0;
    g.fillStyle = '#ffffff';
    g.font = `bold 15px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('ちゅ', p.x, p.y - 28 + bob);
    // 尾を引く小さなハート
    for (let i = 1; i <= 3; i++) {
      g.globalAlpha = 0.4 - i * 0.1;
      g.fillStyle = m.sub ?? '#ffd6ec';
      heartPath(g, p.x - Math.cos(time * 2 + m.seed) * i * 9, p.y - 18 + bob + i * 6, 6 - i);
      g.fill();
    }
    g.restore();
  }

  // 5. 分身の本体の目印（水たまり・紅く光る目）
  for (const o of overlays) {
    const u = o.unit;
    if (!u || u.decoyOf != null || !u.decoyTell || u.decoyTell === 'none') continue;
    if (!exp.units.some((d) => d.decoyOf === u.id && d.hp > 0)) continue;
    g.save();
    if (u.decoyTell === 'puddle') {
      g.globalAlpha = 0.55 + 0.15 * Math.sin(time * 3);
      g.fillStyle = '#9fe3ff';
      g.beginPath();
      g.ellipse(o.x + 4, o.y + 2, 30, 9, 0, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 0.8;
      g.strokeStyle = '#ffffff';
      g.lineWidth = 1.5;
      g.beginPath();
      g.ellipse(o.x - 6, o.y, 10, 3, 0, 0, Math.PI * 2);
      g.stroke();
    } else if (u.decoyTell === 'eyes') {
      const y = o.y - B.tile.spriteH * 0.78;
      g.globalAlpha = 0.6 + 0.4 * Math.sin(time * 6);
      g.fillStyle = '#ff2d5a';
      g.shadowColor = '#ff2d5a';
      g.shadowBlur = 14;
      for (const dx of [-5, 5]) {
        g.beginPath();
        g.arc(o.x + dx, y, 2.5, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }

  // 6. 大娼館：個室の扉の札と、呼び鈴
  const br = exp.brothel;
  if (br) {
    const shown = new Set();
    const TAG = { vacant: ['空室', '#bcd6ff'], busy: ['接客中', '#ff9fd0'], nominate: ['指名待ち♡', '#ff4f9a'] };
    for (const d of br.doors) {
      if (d.opened || d.kind === 'lattice' || shown.has(d.room) || !map.explored[d.y * map.w + d.x]) continue;
      shown.add(d.room);
      const [label, color] = TAG[d.kind] ?? TAG.vacant;
      const p = fx.toScreen(d.x * T + T / 2, d.y * T);
      g.save();
      g.globalAlpha = vis(d.x, d.y) ? 0.95 : 0.6;
      g.font = `bold 15px ${B.ui.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const w = g.measureText(label).width + 14;
      g.fillStyle = 'rgba(30, 6, 20, 0.85)';
      g.fillRect(p.x - w / 2, p.y - 14, w, 20);
      g.strokeStyle = color;
      g.lineWidth = 2;
      g.strokeRect(p.x - w / 2, p.y - 14, w, 20);
      g.fillStyle = color;
      g.fillText(label, p.x, p.y - 4);
      g.restore();
    }
    for (const b of br.bells) {
      if (b.used || !map.explored[b.y * map.w + b.x]) continue;
      const p = fx.toScreen(b.x * T + T / 2, b.y * T + T / 2);
      const sway = Math.sin(time * 3 + b.x) * 0.25;
      g.save();
      g.globalAlpha = vis(b.x, b.y) ? 1 : 0.5;
      g.translate(p.x, p.y - 6);
      g.rotate(sway);
      g.shadowColor = '#ffd36b';
      g.shadowBlur = 12;
      g.fillStyle = '#ffd36b';
      g.beginPath();
      g.moveTo(-11, 8);
      g.quadraticCurveTo(-11, -12, 0, -12);
      g.quadraticCurveTo(11, -12, 11, 8);
      g.closePath();
      g.fill();
      g.fillStyle = '#b8862a';
      g.beginPath();
      g.arc(0, 10, 3, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }

  // 7. しーっ……（予告が見えない）
  const quiet = combat?.silenceTurns ?? 0;
  if (quiet > 0) {
    const W = B.render.logicalWidth;
    g.globalAlpha = 0.92;
    g.font = `bold 20px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const text = `しーっ……　敵の予告が見えない（あと ${quiet} ターン）`;
    g.lineWidth = 5;
    g.strokeStyle = 'rgba(20, 10, 30, 0.9)';
    g.strokeText(text, W / 2, 96);
    g.fillStyle = '#ffd36b';
    g.fillText(text, W / 2, 96);
  }
  g.restore();
}
