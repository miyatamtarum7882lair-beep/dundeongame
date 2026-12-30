// File: src/ui/basePropsView.js
// 拠点マップの置き物（dungeon/baseMap.js）の見た目。dungeonView が、キャラと同じ奥行きの順で呼ぶ（ワールド座標）。
//   扉（ステージ）・武器の棚・雪辱の祭壇・レベルもどし薬・姿見・本棚・回想の水晶・オルゴール・立て札・帰り道。立ち姿の台座
import { STAGES_BY_ID, stageUnlocked } from '../data/stages.js';

function glow(g, x, y, r, color, a) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, `${color}${Math.round(a * 255).toString(16).padStart(2, '0')}`);
  grad.addColorStop(1, `${color}00`);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function shadow(g, x, y, w) {
  g.fillStyle = 'rgba(0, 0, 0, 0.35)';
  g.beginPath();
  g.ellipse(x, y - 2, w, w * 0.32, 0, 0, Math.PI * 2);
  g.fill();
}

function box(g, x, y, w, h, fill, stroke, r = 6) {
  g.fillStyle = fill;
  g.strokeStyle = stroke;
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
  g.stroke();
}

/**
 * 夢の門（2026-12-06。平らな絵。拠点では、ui/baseFixtures3d.js の立体を使う）：古い石のアーチ。中に、ステージの色の夢が渦を巻く。入れない門は、蔦にふさがれて錠前
 */
function drawGate(g, x, y, prop, persistent, t) {
  const s = STAGES_BY_ID[prop.stageId];
  const open = s && stageUnlocked(persistent, s.id) && !s.planned;
  const c = s?.color ?? '#ff9dcc';
  const w = 66;
  const h = 118;
  const top = y - h;
  if (open) glow(g, x, y - 56, 80, c, 0.24 + 0.06 * Math.sin(t * 1.5 + x));
  shadow(g, x, y, 40);
  g.save();
  // 石の柱と、アーチ（積んだ石）
  const stone = (sx, sy, sw, sh, k) => { g.fillStyle = k % 2 ? '#7c7088' : '#8e8298'; g.fillRect(sx, sy, sw, sh); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(sx, sy, sw, 2); g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(sx, sy + sh - 2, sw, 2); };
  for (let i = 0; i < 5; i++) { stone(x - w / 2, y - 16 - i * 16, 14, 16, i); stone(x + w / 2 - 14, y - 16 - i * 16, 14, 16, i + 1); }
  const ar = w / 2;
  for (let i = 0; i < 9; i++) {
    const a0 = Math.PI + (i / 9) * Math.PI;
    const a1 = Math.PI + ((i + 1) / 9) * Math.PI;
    const cy = top + ar;
    g.fillStyle = i % 2 ? '#7c7088' : '#8e8298';
    g.beginPath();
    g.moveTo(x + Math.cos(a0) * ar, cy + Math.sin(a0) * ar);
    g.lineTo(x + Math.cos(a1) * ar, cy + Math.sin(a1) * ar);
    g.lineTo(x + Math.cos(a1) * (ar - 14), cy + Math.sin(a1) * (ar - 14));
    g.lineTo(x + Math.cos(a0) * (ar - 14), cy + Math.sin(a0) * (ar - 14));
    g.closePath();
    g.fill();
  }
  // 中：入れる門は、ステージの色の夢がゆっくり渦を巻く。入れない門は、暗く、蔦にふさがれる
  g.beginPath();
  g.moveTo(x - ar + 14, y);
  g.lineTo(x - ar + 14, top + ar);
  g.arc(x, top + ar, ar - 14, Math.PI, 0);
  g.lineTo(x + ar - 14, y);
  g.closePath();
  g.save();
  g.clip();
  const inner = g.createLinearGradient(x, top, x, y);
  inner.addColorStop(0, open ? `${c}dd` : '#2a2430');
  inner.addColorStop(1, open ? '#2a0c2a' : '#18141c');
  g.fillStyle = inner;
  g.fillRect(x - ar, top, w, h);
  if (open) {
    g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 3; k++) {
      g.strokeStyle = `rgba(255,220,240,${0.22 - k * 0.05})`;
      g.lineWidth = 3;
      g.beginPath();
      for (let i = 0; i <= 40; i++) { const a = i * 0.32 + t * 0.6 + k * 2.1; const r = 2 + i * 0.75; const px = x + Math.cos(a) * r; const py = y - 46 + Math.sin(a) * r * 1.3; i ? g.lineTo(px, py) : g.moveTo(px, py); }
      g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
  } else {
    g.strokeStyle = '#3e6a3a';
    g.lineWidth = 3;
    for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(x - ar + 14 + k * 9, y); g.bezierCurveTo(x - 10 + k * 6, y - 40, x + 20 - k * 8, y - 60, x - ar + 20 + k * 10, top + 20); g.stroke(); }
  }
  g.restore();
  // 柱にからむ蔦と、桃色の小さな花
  g.fillStyle = '#3e6a3a';
  for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(x - w / 2 + 6 + (i % 2) * 4, y - 12 - i * 14, 5, 3, 0.6, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(x + w / 2 - 6 - (i % 2) * 4, y - 20 - i * 13, 5, 3, -0.6, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#ff9fd0';
  for (const [fx, fy] of [[-w / 2 + 9, -40], [w / 2 - 8, -64], [-w / 2 + 5, -78], [w / 2 - 10, -28]]) { g.beginPath(); g.arc(x + fx, y + fy, 2.5, 0, Math.PI * 2); g.fill(); }
  g.font = 'bold 22px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (open) {
    g.fillStyle = '#ffffff';
    g.globalAlpha = 0.75 + 0.2 * Math.sin(t * 1.6 + x);
    g.fillText('♥', x, y - 46);
  } else {
    g.fillStyle = '#c8b8d0';
    g.fillText('🔒', x, y - 46);
  }
  g.restore();
}

/** 扉：ステージの色の、丸いアーチ。入れないステージは錠前 */
function drawDoor(g, x, y, prop, persistent, t) {
  const s = STAGES_BY_ID[prop.stageId];
  const open = s && stageUnlocked(persistent, s.id) && !s.planned;
  const c = s?.color ?? '#ff9dcc';
  const w = 52;
  const h = 104;
  const top = y - h;
  if (open) glow(g, x, y - 52, 70, c, 0.28 + 0.1 * Math.sin(t * 2 + x));
  g.save();
  // 枠
  g.fillStyle = '#2a1c33';
  g.strokeStyle = open ? c : '#5a4a60';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(x - w / 2, y);
  g.lineTo(x - w / 2, top + w / 2);
  g.arc(x, top + w / 2, w / 2, Math.PI, 0);
  g.lineTo(x + w / 2, y);
  g.closePath();
  g.fill();
  g.stroke();
  // 中の光（入れる扉は、甘い色が揺らめく）
  const inner = g.createLinearGradient(x, top, x, y);
  inner.addColorStop(0, open ? `${c}cc` : '#3a3040');
  inner.addColorStop(1, open ? '#1a0c20' : '#201a24');
  g.fillStyle = inner;
  g.beginPath();
  g.moveTo(x - w / 2 + 7, y - 2);
  g.lineTo(x - w / 2 + 7, top + w / 2 + 2);
  g.arc(x, top + w / 2 + 2, w / 2 - 7, Math.PI, 0);
  g.lineTo(x + w / 2 - 7, y - 2);
  g.closePath();
  g.fill();
  g.font = 'bold 22px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (open) {
    g.fillStyle = '#ffffff';
    g.globalAlpha = 0.7 + 0.3 * Math.sin(t * 3 + x);
    g.fillText('♥', x, y - 46);
  } else {
    g.fillStyle = '#9a8aa0';
    g.fillText('🔒', x, y - 46);
  }
  g.restore();
}

const DRAW = {
  // 鍛錬の柱（2026-11-29）：紫に光る石の柱。まわりを、小さなハートの輪がめぐる
  trainPillar(g, x, y, t) {
    shadow(g, x, y, 20);
    box(g, x - 14, y - 70, 28, 66, '#2a1840', '#c9a0ff', 5);
    const glow = 0.55 + 0.45 * Math.sin(t * 2.4);
    g.fillStyle = `rgba(201,160,255,${(0.35 + 0.4 * glow).toFixed(3)})`;
    g.fillRect(x - 8, y - 62, 16, 50);
    g.font = 'bold 13px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.fillText('我', x, y - 50);
    g.fillText('守', x, y - 26);
    for (let i = 0; i < 4; i++) {
      const a = t * 1.4 + (i * Math.PI) / 2;
      g.fillStyle = i % 2 ? '#ff9fd0' : '#c9a0ff';
      g.font = 'bold 11px sans-serif';
      g.fillText('♥', x + Math.cos(a) * 22, y - 40 + Math.sin(a) * 7);
    }
  },
  // カジノの台（2026-11-28。繁華街の最後の階）
  casinoSlot(g, x, y, t) {
    shadow(g, x, y, 24);
    box(g, x - 22, y - 64, 44, 60, '#3a0c28', '#ffd36b', 6);
    const syms = ['♥', '胸', '尻'];
    g.font = 'bold 12px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    syms.forEach((s, i) => {
      g.fillStyle = '#14060f';
      g.fillRect(x - 18 + i * 12.5, y - 50, 11, 18);
      g.fillStyle = ['#ff2d86', '#ff7ab8', '#ff9f6b'][i % 3];   // 止まっているあいだは、色を変えない（2026-12-31：1 秒に 6 回またたいていた）
      g.fillText(s, x - 12.5 + i * 12.5, y - 41);
    });
    g.fillStyle = `rgba(255,211,107,${(0.85 + 0.15 * Math.sin(t * 1.57)).toFixed(3)})`;
    g.fillRect(x - 18, y - 60, 36, 5);
    g.fillStyle = '#ffd36b';
    g.fillRect(x + 20, y - 46, 4, 18);
  },
  casinoRoulette(g, x, y, t) {
    shadow(g, x, y, 28);
    box(g, x - 26, y - 22, 52, 18, '#2a0c20', '#ffd36b', 5);
    g.save();
    g.translate(x, y - 30);
    g.scale(1, 0.5);
    g.rotate(t * 1.5);
    const cols = ['#ff7ab8', '#ffd36b', '#c58bff', '#ff4f7a', '#9fd0ff', '#ff9f6b'];
    cols.forEach((col, i) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, 24, (i / 6) * Math.PI * 2, ((i + 1) / 6) * Math.PI * 2);
      g.closePath();
      g.fill();
    });
    g.restore();
  },
  casinoHighLow(g, x, y, t) {
    shadow(g, x, y, 26);
    box(g, x - 26, y - 24, 52, 20, '#0c3020', '#ffd36b', 5);
    g.fillStyle = '#fff6f9';
    g.fillRect(x - 14, y - 46, 12, 18);
    g.fillRect(x + 2, y - 46 - 2 * Math.sin(t * 3), 12, 18);
    g.fillStyle = '#c2186b';
    g.font = 'bold 10px sans-serif';
    g.textAlign = 'center';
    g.fillText('A', x - 8, y - 36);
    g.fillText('?', x + 8, y - 36 - 2 * Math.sin(t * 3));
  },
  weaponRack(g, x, y) {
    shadow(g, x, y, 26);
    box(g, x - 26, y - 70, 52, 66, '#4a3020', '#c99a5a', 5);
    // 剣・拳・槍・弓・杖
    const items = [['#fff0b2', 'sword'], ['#ffd7aa', 'fist'], ['#bfe6ff', 'spear'], ['#c8f7a8', 'bow'], ['#d9b8ff', 'staff']];
    items.forEach(([col, k], i) => {
      const ix = x - 20 + i * 10;
      g.strokeStyle = col;
      g.fillStyle = col;
      g.lineWidth = 3;
      g.beginPath();
      if (k === 'bow') g.arc(ix, y - 38, 14, -1.2, 1.2);
      else { g.moveTo(ix, y - 64); g.lineTo(ix, y - 12); }
      g.stroke();
      if (k === 'staff') { g.beginPath(); g.arc(ix, y - 64, 4, 0, Math.PI * 2); g.fill(); }
    });
  },
  upgradeAltar(g, x, y, t) {
    glow(g, x, y - 50, 56, '#9fe3ff', 0.3 + 0.1 * Math.sin(t * 2));
    shadow(g, x, y, 30);
    box(g, x - 28, y - 30, 56, 28, '#3a3a5a', '#9fe3ff', 4);
    box(g, x - 18, y - 46, 36, 18, '#4a4a70', '#9fe3ff', 4);
    g.save();
    g.fillStyle = '#dff6ff';
    g.shadowColor = '#9fe3ff';
    g.shadowBlur = 16;
    g.font = 'bold 26px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('✦', x, y - 68 + 4 * Math.sin(t * 2));
    g.restore();
  },
  // 補充の箱：ふたの開いた宝箱から、小瓶がのぞく
  supplyBox(g, x, y, t) {
    glow(g, x, y - 30, 40, '#b8f28f', 0.22 + 0.08 * Math.sin(t * 2.2));
    shadow(g, x, y, 26);
    box(g, x - 24, y - 26, 48, 24, '#5a3a24', '#e8b86a', 4);
    box(g, x - 24, y - 36, 48, 10, '#6a4a2a', '#e8b86a', 3);
    g.fillStyle = 'rgba(190, 240, 160, 0.8)';
    g.beginPath(); g.ellipse(x - 8, y - 40, 6, 7, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255, 180, 230, 0.85)';
    g.beginPath(); g.ellipse(x + 8, y - 41 + Math.sin(t * 3) * 1.5, 6, 7, 0, 0, Math.PI * 2); g.fill();
  },
  // 織り直しの祭壇：糸の掛かった台と、くもの巣の光
  webAltar(g, x, y, t) {
    glow(g, x, y - 46, 52, '#ff6fb5', 0.28 + 0.1 * Math.sin(t * 1.7));
    shadow(g, x, y, 28);
    box(g, x - 26, y - 26, 52, 24, '#3a2440', '#ff9fd0', 4);
    g.save();
    g.translate(x, y - 58);
    g.rotate(Math.sin(t * 0.8) * 0.15);
    g.strokeStyle = '#ffd6ec';
    g.shadowColor = '#ff4fa3';
    g.shadowBlur = 12;
    g.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 18, Math.sin(a) * 18); g.stroke();
    }
    for (const r of [7, 13, 18]) {
      g.beginPath();
      for (let i = 0; i <= 6; i++) { const a = (Math.PI / 3) * i; if (i) g.lineTo(Math.cos(a) * r, Math.sin(a) * r); else g.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      g.stroke();
    }
    g.restore();
  },
  // 野営の焚き火（2026-12-05。battle/combatCompanionEvents.js）：薪と、揺れる火と、敷き布
  camp(g, x, y, t) {
    glow(g, x, y - 20, 70, '#ffb36b', 0.3 + 0.08 * Math.sin(t * 7) + 0.05 * Math.sin(t * 13));
    box(g, x - 34, y - 6, 22, 9, '#5a3a5a', '#a07aa0', 3);   // 敷き布
    box(g, x + 12, y - 6, 22, 9, '#5a3a5a', '#a07aa0', 3);
    g.strokeStyle = '#6a4a30';
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x - 12, y - 2); g.lineTo(x + 12, y - 10);
    g.moveTo(x + 12, y - 2); g.lineTo(x - 12, y - 10);
    g.stroke();
    for (const [c, s, k] of [['#ff7a3a', 1, 0], ['#ffb36b', 0.7, 1.7], ['#fff0c0', 0.4, 3.1]]) {
      const f = 1 + 0.12 * Math.sin(t * 9 + k);
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(x - 10 * s, y - 8);
      g.quadraticCurveTo(x - 9 * s, y - 24 * s * f, x + Math.sin(t * 5 + k) * 3, y - 8 - 30 * s * f);
      g.quadraticCurveTo(x + 9 * s, y - 24 * s * f, x + 10 * s, y - 8);
      g.closePath();
      g.fill();
    }
  },
  levelPotion(g, x, y, t) {
    glow(g, x, y - 36, 44, '#ffd36b', 0.28 + 0.1 * Math.sin(t * 3));
    shadow(g, x, y, 20);
    box(g, x - 22, y - 16, 44, 14, '#5a4030', '#c99a5a', 3);
    // 小瓶
    g.fillStyle = 'rgba(255, 230, 160, 0.35)';
    g.strokeStyle = '#fff0c0';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(x, y - 34, 15, 17, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#ffd36b';
    g.beginPath();
    g.ellipse(x, y - 28, 12, 9, 0, 0, Math.PI * 2);
    g.fill();
    box(g, x - 5, y - 60, 10, 12, '#c99a5a', '#fff0c0', 2);
  },
  techBasin(g, x, y, t) {   // 2026-12-18：技の水盤（ふだんは立体の絵。これは予備）
    glow(g, x, y - 30, 44, '#ff9fd0', 0.22 + 0.06 * Math.sin(t * 1.4));
    shadow(g, x, y, 22);
    box(g, x - 8, y - 26, 16, 22, '#6c6280', '#a59ab4', 3);
    g.fillStyle = '#ff8fc8';
    g.strokeStyle = '#e8dcf0';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(x, y - 30, 26, 9, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  },
  memoryCrystal(g, x, y, t) {
    glow(g, x, y - 44, 50, '#ff9fd0', 0.26 + 0.1 * Math.sin(t * 2.2));
    shadow(g, x, y, 20);
    box(g, x - 20, y - 16, 40, 14, '#4a3050', '#ff9fd0', 4);
    // 水晶（中で、ハートがゆっくり揺れる）
    const cy = y - 44 + 3 * Math.sin(t * 1.6);
    const grad = g.createRadialGradient(x - 6, cy - 8, 2, x, cy, 22);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.4, '#ffc4e1');
    grad.addColorStop(1, '#a0508a');
    g.fillStyle = grad;
    g.strokeStyle = '#ffd6ec';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x, cy, 20, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = 'rgba(255, 79, 163, 0.85)';
    g.font = 'bold 18px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.globalAlpha = 0.6 + 0.4 * Math.sin(t * 3);
    g.fillText('♥', x, cy + 1);
    g.globalAlpha = 1;
  },
  mirror(g, x, y, t) {
    shadow(g, x, y, 18);
    box(g, x - 18, y - 86, 36, 82, '#4a3040', '#ffd36b', 16);
    const m = g.createLinearGradient(x - 14, y - 82, x + 14, y - 8);
    m.addColorStop(0, '#d8f0ff');
    m.addColorStop(0.5 + 0.2 * Math.sin(t), '#8aa8c8');
    m.addColorStop(1, '#ffd6ec');
    g.fillStyle = m;
    g.beginPath();
    g.roundRect(x - 13, y - 81, 26, 72, 12);
    g.fill();
  },
  bookshelf(g, x, y) {
    shadow(g, x, y, 28);
    box(g, x - 28, y - 84, 56, 80, '#4a3020', '#c99a5a', 4);
    const cols = ['#ff9fd0', '#9fe3ff', '#ffd36b', '#c8f7a8', '#d9b8ff', '#ff6b8a'];
    for (let r = 0; r < 3; r++) {
      for (let i = 0; i < 6; i++) {
        g.fillStyle = cols[(i + r * 2) % cols.length];
        g.fillRect(x - 24 + i * 8, y - 78 + r * 25, 6, 20);
      }
    }
  },
  musicBox(g, x, y, t) {
    shadow(g, x, y, 22);
    box(g, x - 22, y - 30, 44, 26, '#5a3060', '#ff9fd0', 5);
    box(g, x - 22, y - 42, 44, 12, '#7a4080', '#ff9fd0', 5);
    g.fillStyle = '#ffd6ec';
    g.font = 'bold 18px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('♪', x - 10 + 6 * Math.sin(t * 2), y - 60 + 4 * Math.cos(t * 2));
    g.fillText('♫', x + 12 + 5 * Math.cos(t * 1.7), y - 70 + 4 * Math.sin(t * 1.7));
  },
  debugSign(g, x, y) {
    shadow(g, x, y, 14);
    g.fillStyle = '#8a6a40';
    g.fillRect(x - 3, y - 50, 6, 48);
    box(g, x - 22, y - 70, 44, 26, '#c9a46a', '#6a4a20', 4);
    g.fillStyle = '#3a2a10';
    g.font = 'bold 13px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('DEBUG', x, y - 57);
  },
  debuffWipe(g, x, y, t) {
    glow(g, x, y - 30, 46, '#9fe3ff', 0.25 + 0.1 * Math.sin(t * 2));
    shadow(g, x, y, 26);
    box(g, x - 26, y - 22, 52, 20, '#3a4a6a', '#9fe3ff', 8);
    g.fillStyle = 'rgba(160, 230, 255, 0.75)';
    g.beginPath();
    g.ellipse(x, y - 22, 20, 6, 0, 0, Math.PI * 2);
    g.fill();
    for (let i = 0; i < 3; i++) {
      const k = (t * 1.2 + i / 3) % 1;
      g.globalAlpha = 1 - k;
      g.fillStyle = '#dff6ff';
      g.beginPath();
      g.arc(x - 8 + i * 8, y - 26 - k * 30, 3, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  },
  // デバッグの装備棚：剣と盾と指輪が掛かった棚に、DEBUG の札
  debugArmory(g, x, y) {
    shadow(g, x, y, 26);
    box(g, x - 26, y - 64, 52, 60, '#4a3a2a', '#c9a46a', 5);
    g.strokeStyle = '#fff0b2';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x - 14, y - 56);
    g.lineTo(x - 14, y - 18);
    g.moveTo(x - 20, y - 26);
    g.lineTo(x - 8, y - 26);
    g.stroke();
    g.fillStyle = '#9fe3ff';
    g.strokeStyle = '#dff6ff';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x + 2, y - 54);
    g.lineTo(x + 18, y - 54);
    g.lineTo(x + 18, y - 36);
    g.lineTo(x + 10, y - 26);
    g.lineTo(x + 2, y - 36);
    g.closePath();
    g.fill();
    g.stroke();
    g.strokeStyle = '#d9a6ff';
    g.beginPath();
    g.arc(x + 10, y - 16, 5, 0, Math.PI * 2);
    g.stroke();
    box(g, x - 22, y - 80, 44, 16, '#c9a46a', '#6a4a20', 3);
    g.fillStyle = '#3a2a10';
    g.font = 'bold 11px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('DEBUG', x, y - 72);
  },
  // 案内猫：座って、しっぽをゆらゆら。ときどき「?」
  guideCat(g, x, y, t) {
    glow(g, x, y - 26, 40, '#ffb9dc', 0.2 + 0.08 * Math.sin(t * 2));
    shadow(g, x, y, 18);
    const body = '#f4e6f0';
    const line = '#5a3a5a';
    g.lineWidth = 2;
    g.strokeStyle = line;
    // しっぽ
    g.beginPath();
    g.moveTo(x + 12, y - 8);
    g.quadraticCurveTo(x + 30, y - 14 + 6 * Math.sin(t * 2.4), x + 24, y - 34 + 4 * Math.sin(t * 2.4));
    g.lineWidth = 6;
    g.strokeStyle = body;
    g.stroke();
    g.lineWidth = 2;
    g.strokeStyle = line;
    // からだ
    g.fillStyle = body;
    g.beginPath();
    g.ellipse(x, y - 14, 16, 14, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // 頭と耳
    const hy = y - 36 + 1.2 * Math.sin(t * 1.5);
    g.beginPath();
    g.moveTo(x - 13, hy - 4);
    g.lineTo(x - 11, hy - 20);
    g.lineTo(x - 2, hy - 10);
    g.lineTo(x + 2, hy - 10);
    g.lineTo(x + 11, hy - 20);
    g.lineTo(x + 13, hy - 4);
    g.closePath();
    g.fill();
    g.stroke();
    g.beginPath();
    g.ellipse(x, hy, 14, 11, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#ff9fd0';
    g.beginPath();
    g.moveTo(x - 10, hy - 8); g.lineTo(x - 9, hy - 16); g.lineTo(x - 4, hy - 10); g.closePath();
    g.moveTo(x + 10, hy - 8); g.lineTo(x + 9, hy - 16); g.lineTo(x + 4, hy - 10); g.closePath();
    g.fill();
    // 目（ときどき、まばたき）・鼻・首輪
    const blink = (t % 4) < 0.15;
    g.fillStyle = '#3a2040';
    if (blink) { g.fillRect(x - 7, hy - 1, 5, 1.5); g.fillRect(x + 2, hy - 1, 5, 1.5); }
    else { g.beginPath(); g.arc(x - 5, hy - 1, 2.2, 0, Math.PI * 2); g.arc(x + 5, hy - 1, 2.2, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#ff6fae';
    g.beginPath(); g.arc(x, hy + 3, 1.6, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ff4fa3';
    g.fillRect(x - 9, hy + 9, 18, 3);
    g.fillStyle = '#ffd36b';
    g.beginPath(); g.arc(x, hy + 13, 2.6, 0, Math.PI * 2); g.fill();
    // ふきだしの「?」
    g.globalAlpha = 0.6 + 0.4 * Math.sin(t * 3);
    g.fillStyle = '#ffffff';
    g.font = 'bold 16px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('?', x + 16, hy - 22 + 2 * Math.sin(t * 3));
    g.globalAlpha = 1;
  },
  // 旅の掲示板（2026-12-11。遠近を切ったときの絵。ふだんは ui/baseFixtures3d.js の立体）
  board(g, x, y) {
    shadow(g, x, y, 26);
    g.fillStyle = '#6a4428';
    g.fillRect(x - 24, y - 80, 5, 78);
    g.fillRect(x + 19, y - 80, 5, 78);
    box(g, x - 28, y - 76, 56, 40, '#a8784a', '#6a4428', 3);
    for (const [dx, dy, c] of [[-20, -70, '#fff4e0'], [-4, -68, '#ffc6e2'], [10, -71, '#f0f6ff']]) { g.fillStyle = c; g.fillRect(x + dx, y + dy, 12, 16); }
  },
  // エロ味方の家具（2026-12-11。遠近を切ったときの絵）
  allyNook(g, x, y, t) {
    glow(g, x, y - 26, 40, '#ff9fd0', 0.2 + 0.06 * Math.sin(t * 1.5));
    shadow(g, x, y, 24);
    box(g, x - 22, y - 28, 44, 24, '#3a2440', '#ff9fd0', 6);
    g.fillStyle = '#ff6fae';
    g.font = 'bold 16px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('♥', x, y - 40);
  },
  exitPath(g, x, y, t) {
    glow(g, x, y - 30, 40, '#ffffff', 0.18 + 0.08 * Math.sin(t * 2));
    g.fillStyle = 'rgba(255, 255, 255, 0.85)';
    g.font = 'bold 28px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('↩', x, y - 30);
  }
};

/**
 * 空いた場所（2026-12-04）：さらわれて戻らなかった仲間の、残していった物。色の抜けた、うす暗い光
 *   僧侶ちゃん：祈りの台と白いヘッドドレス・魔法使いちゃん：積まれた本と魔女の帽子・武闘家ちゃん：稽古の杭と、金の髪飾り
 */
function drawMemento(g, x, y, id, t) {
  glow(g, x, y - 30, 40, '#c9a6ff', 0.14 + 0.06 * Math.sin(t * 1.2));
  shadow(g, x, y, 20);
  if (id === 'priest') {
    box(g, x - 16, y - 34, 32, 32, '#4a4050', '#9a8aa0', 4);   // 祈りの台
    box(g, x - 20, y - 40, 40, 8, '#5a5060', '#b0a0b8', 3);
    g.fillStyle = '#e8e4ee';   // フリルのヘッドドレス（小さな金の十字）
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.arc(x + i * 5, y - 44, 3.4, Math.PI, 0); g.fill(); }
    g.fillRect(x - 12, y - 44, 24, 4);
    g.strokeStyle = '#c9a65a';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, y - 54); g.lineTo(x, y - 45);
    g.moveTo(x - 3.5, y - 51); g.lineTo(x + 3.5, y - 51);
    g.stroke();
  } else if (id === 'mage') {
    const books = [['#3a3a6a', 0], ['#5a3a7a', -2], ['#2e3a7a', 3], ['#4a3060', -1]];
    books.forEach(([c, dx], i) => box(g, x - 18 + dx, y - 10 - i * 9, 36, 8, c, '#8a80b0', 2));
    g.fillStyle = '#2a2430';   // つばの広い魔女の帽子（赤い宝石）
    g.beginPath();
    g.ellipse(x, y - 46, 26, 6, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(x - 10, y - 47);
    g.quadraticCurveTo(x - 4, y - 66, x + 9, y - 70);
    g.quadraticCurveTo(x + 4, y - 60, x + 10, y - 47);
    g.closePath();
    g.fill();
    g.fillStyle = '#8a8490';
    g.fillRect(x - 10, y - 51, 20, 4);
    g.fillStyle = '#d83a4a';
    g.beginPath();
    g.moveTo(x, y - 53); g.lineTo(x + 2.5, y - 49); g.lineTo(x, y - 45); g.lineTo(x - 2.5, y - 49);
    g.closePath();
    g.fill();
  } else {
    box(g, x - 5, y - 58, 10, 56, '#6a4a30', '#a08060', 3);   // 稽古の杭
    box(g, x - 12, y - 46, 24, 6, '#7a5a40', '#a08060', 2);
    g.fillStyle = '#e8c36a';   // 落ちた金の髪飾り
    g.strokeStyle = '#8a6a2a';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(x + 8, y - 4); g.lineTo(x + 26, y - 4); g.lineTo(x + 24, y - 9); g.lineTo(x + 19, y - 7 + Math.sin(t) * 0.3); g.lineTo(x + 17, y - 11); g.lineTo(x + 15, y - 7); g.lineTo(x + 10, y - 9);
    g.closePath();
    g.fill();
    g.stroke();
  }
  // 小さな、色の抜けたハート
  g.globalAlpha = 0.35 + 0.25 * Math.sin(t * 1.5);
  g.fillStyle = '#c9a6ff';
  g.font = 'bold 14px sans-serif';
  g.textAlign = 'center';
  g.fillText('♡', x, y - 72 - 3 * Math.sin(t));
  g.globalAlpha = 1;
}

/** 置き物を描く（dungeonView から。x, y は足元のワールド座標） */
export function drawBaseProp(g, unit, x, y, persistent, t) {
  const p = unit.prop;
  if (!p) return;
  g.save();
  if (p.kind === 'door') (p.camp ? drawGate : drawDoor)(g, x, y, p, persistent, t);
  else if (p.kind === 'memento') drawMemento(g, x, y, p.id, t);
  else DRAW[p.kind]?.(g, x, y, t);
  g.restore();
}

/** 立ち姿の台座（キャラの足元） */
export function drawStatuePedestal(g, x, y, color) {
  g.save();
  g.fillStyle = 'rgba(40, 24, 50, 0.9)';
  g.strokeStyle = color;
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(x, y - 3, 24, 8, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.restore();
}
