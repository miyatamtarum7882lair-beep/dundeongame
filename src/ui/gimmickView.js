// File: src/ui/gimmickView.js
// 強敵の仕掛け（battle/combatGimmick.js）を床に描く：結界・場・罠・追いかけてくる投げキッス・分身の本体の目印・しーっ……
//   どれも「見て、避けられる」ように、はっきり描く（ピンクとハートを基調に）

import { SYNERGY_KINDS } from '../data/enemySynergies.js';
import { viewZoom } from './viewZoom.js';
import { drawShape } from './fxShapes.js';
import { foxDoomView, DOOM_NAME } from '../battle/girls/stage4/foxDoom.js';

// 半 3D の傾き（2026-12-02）：文字は縮みを打ち消して、まっすぐ
//   遠近（2026-12-02）：地面の絵の中の文字は、画面に、あとから（そのときの書き方を写しておく）
function textUp(g, method, text, x, y) {
  const st = { font: g.font, fillStyle: g.fillStyle, strokeStyle: g.strokeStyle, lineWidth: g.lineWidth, textAlign: g.textAlign, textBaseline: g.textBaseline, globalAlpha: g.globalAlpha, lineJoin: g.lineJoin };
  viewZoom.textAt(g, x, y, (gc, px, py) => { Object.assign(gc, st); gc[method](text, px, py); });
}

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
  const tl = (x, y) => fx.toScreenRaw(x * T, y * T);
  const g0 = g;
  g = viewZoom.groundBegin(g0, B.render.logicalWidth, B.render.logicalHeight);   // 地面に描くもの：寄り・傾き・遠近（2026-12-02）

  // 1. 場：届くマスを、うっすら塗る
  for (const z of exp.hazards ?? []) {
    if (z.kind !== 'zone') continue;
    const L = ZONE_LOOK[z.zone] ?? ZONE_LOOK.heavy;
    const beat = 0.6 + 0.4 * Math.sin(time * 2.4 + z.cx);
    for (let y = z.cy - z.r; y <= z.cy + z.r; y++) {
      for (let x = z.cx - z.r; x <= z.cx + z.r; x++) {
        if (!vis(x, y) || !map.isWalkable(x, y)) continue;
        if (map.heightAt?.(x, y)) continue;   // 窪地・高台のマスは塗らない（地面の高さに浮いて見えた。2026-12-05）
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
      const c = fx.toScreenRaw(z.cx * T + T / 2, z.cy * T - 8);
      g.globalAlpha = 0.9;
      g.font = `bold 15px ${B.ui.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(40, 0, 30, 0.85)';
      const label = `${L.icon} ${z.label}（${Math.max(0, z.turns)}）`;
      textUp(g, 'strokeText', label, c.x, c.y - 70);
      g.fillStyle = L.edge;
      textUp(g, 'fillText', label, c.x, c.y - 70);
    }
  }

  // 3. 結界（2026-11-29：リアルに）：足元から立ちのぼる光の膜。上ほど透ける・六角の網目・のぼる光の帯・ゆらぐ屈折・足元の光の輪・ハートの紋。
  //   女の子は通り抜けられる（膜の上にいると、波紋が立って薄くなる）。叩かれた分だけ、ガラスのように割れる
  for (const b of exp.barriers ?? []) {
    if (!vis(b.x, b.y)) continue;
    const p = tl(b.x, b.y);
    const seedB = b.x * 7 + b.y * 13;
    const beat = 0.5 + 0.5 * Math.sin(time * 3 + seedB);
    const girl = (exp.units ?? []).some((u) => u.kind === 'enemy' && u.hp > 0 && u.tx === b.x && u.ty === b.y);
    const k = girl ? 0.45 : 1;   // 女の子がすり抜けているあいだは、うすく
    const top = p.y - T * 0.55;
    const bot = p.y + T * 0.92;
    const x0 = p.x + 4;
    const w = T - 8;
    // 2026-12-02：遠近では、立った膜として（画面に、奥ほど小さく）。傾きでは、そのまま
    const paint = (g) => {
    g.save();
    // 膜：下ほど濃く、上で消える（色の付いたガラスのよう）
    const mem = g.createLinearGradient(0, bot, 0, top);
    mem.addColorStop(0, `${b.color}${Math.round(150 * k).toString(16).padStart(2, '0')}`);
    mem.addColorStop(0.55, `${b.color}${Math.round(70 * k).toString(16).padStart(2, '0')}`);
    mem.addColorStop(1, `${b.color}00`);
    g.fillStyle = mem;
    g.fillRect(x0, top, w, bot - top);
    // 屈折のゆらぎ（縦にゆれる、うすい光の筋）
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const sx = x0 + ((i + 0.5) / 3) * w + Math.sin(time * 1.7 + seedB + i * 2.1) * 5;
      const grd = g.createLinearGradient(sx - 4, 0, sx + 4, 0);
      grd.addColorStop(0, 'rgba(255,255,255,0)');
      grd.addColorStop(0.5, `rgba(255,255,255,${(0.1 * k).toFixed(3)})`);
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.fillRect(sx - 4, top + 6, 8, bot - top - 6);
    }
    // のぼる光の帯
    const band = top + (bot - top) * (1 - ((time * 0.5 + seedB * 0.13) % 1));
    const bg = g.createLinearGradient(0, band - 8, 0, band + 8);
    bg.addColorStop(0, `${b.sub ?? '#ffffff'}00`);
    bg.addColorStop(0.5, `${b.sub ?? '#ffffff'}${Math.round(110 * k).toString(16).padStart(2, '0')}`);
    bg.addColorStop(1, `${b.sub ?? '#ffffff'}00`);
    g.fillStyle = bg;
    g.fillRect(x0, band - 8, w, 16);
    g.globalCompositeOperation = 'source-over';
    // 六角の網目（うすく）
    g.strokeStyle = `rgba(255,255,255,${(0.16 * k * (0.7 + 0.3 * beat)).toFixed(3)})`;
    g.lineWidth = 1;
    const hs = 8;
    g.beginPath();
    for (let row = 0; row * hs * 1.5 < bot - top; row++) {
      const yy = top + 10 + row * hs * 1.5;
      for (let col = 0; col * hs * 1.73 < w; col++) {
        const xx = x0 + col * hs * 1.73 + (row % 2 ? hs * 0.87 : 0);
        if (xx > x0 + w - 2) continue;
        for (let s = 0; s < 6; s++) {
          const a0 = (Math.PI / 3) * s + Math.PI / 6;
          const a1 = a0 + Math.PI / 3;
          g.moveTo(xx + Math.cos(a0) * hs * 0.5, yy + Math.sin(a0) * hs * 0.5);
          g.lineTo(xx + Math.cos(a1) * hs * 0.5, yy + Math.sin(a1) * hs * 0.5);
        }
      }
    }
    g.stroke();
    // ふち（左右の光の線）と、足元の光の輪
    g.shadowColor = b.color;
    g.shadowBlur = 10;
    g.strokeStyle = `rgba(255,255,255,${(0.55 * k).toFixed(3)})`;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(x0 + 0.5, bot);
    g.lineTo(x0 + 0.5, top + 14);
    g.moveTo(x0 + w - 0.5, bot);
    g.lineTo(x0 + w - 0.5, top + 14);
    g.stroke();
    g.strokeStyle = b.color;
    g.lineWidth = 2.5;
    g.beginPath();
    g.ellipse(p.x + T / 2, bot - 2, w * 0.55, 7, 0, 0, Math.PI * 2);
    g.stroke();
    // ハートの紋（ゆっくり脈打つ）
    g.lineWidth = 2;
    g.strokeStyle = b.heartCage ? '#ffffff' : (b.sub ?? '#ffffff');
    g.globalAlpha = (0.55 + 0.35 * beat) * k;
    heartPath(g, p.x + T / 2, p.y + T * 0.22 + Math.sin(time * 2 + seedB) * 2, 9 + beat * 2);
    g.stroke();
    g.globalAlpha = 1;
    g.shadowBlur = 0;
    // のぼる光の粒
    for (let i = 0; i < 3; i++) {
      const u = (time * (0.35 + 0.1 * i) + seedB * 0.37 + i * 0.33) % 1;
      g.fillStyle = `rgba(255,255,255,${(0.7 * (1 - u) * k).toFixed(3)})`;
      g.fillRect(x0 + 6 + ((i * 17 + seedB * 5) % (w - 12)), bot - u * (bot - top), 2, 2);
    }
    // 女の子が、すり抜けている：波紋
    if (girl) {
      for (let i = 0; i < 2; i++) {
        const u = (time * 1.2 + i * 0.5) % 1;
        g.strokeStyle = `rgba(255,255,255,${(0.6 * (1 - u)).toFixed(3)})`;
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(p.x + T / 2, p.y + T * 0.3, 8 + u * w * 0.5, 4 + u * 20, 0, 0, Math.PI * 2);
        g.stroke();
      }
    }
    // ひび：叩かれた分だけ、ガラスのように割れる（枝分かれ）
    if (b.hp < b.maxHp) {
      const n = Math.min(4, 1 + (b.maxHp - b.hp));
      g.strokeStyle = 'rgba(255,255,255,0.9)';
      g.lineWidth = 1.5;
      g.shadowColor = '#ffffff';
      g.shadowBlur = 6;
      const ox = p.x + T * 0.5;
      const oy = p.y + T * 0.25;
      g.beginPath();
      for (let s = 0; s < n * 2; s++) {
        const a = (s / (n * 2)) * Math.PI * 2 + seedB;
        let cx = ox;
        let cy = oy;
        g.moveTo(cx, cy);
        for (let j = 0; j < 3; j++) {
          cx += Math.cos(a + (j % 2 ? 0.4 : -0.3)) * 9;
          cy += Math.sin(a + (j % 2 ? 0.4 : -0.3)) * 11;
          g.lineTo(cx, cy);
        }
      }
      g.stroke();
      g.shadowBlur = 0;
    }
    g.restore();
    };
    if (g.__ground) {
      const ax = p.x + T / 2;
      const ay = bot;
      viewZoom.textAt(g, ax, ay, (gc, px, py) => {
        const sc = viewZoom.scaleAt({ x: ax, y: ay }) * viewZoom.k;
        gc.translate(px, py);
        gc.scale(sc, sc);
        gc.translate(-ax, -ay);
        paint(gc);
      });
    } else paint(g);
  }

  // 3b. こすり合わせの、二人の間（2026-11-29。battle/combatSandwich.js）：「間に入る♡」の印。踏むと、二人に挟まれる（果てない。損だけ）
  for (const pair of combat?.bonds?.active ?? []) {
    const t = combat.sandwichTile?.(pair);
    if (!t || !vis(t.x, t.y)) continue;
    const p = tl(t.x, t.y);
    const cx = p.x + T / 2;
    const cy = p.y + T * 0.66;
    const beat = 0.5 + 0.5 * Math.sin(time * 4 + t.x);
    const col = combat.theme?.(pair.a)?.main ?? '#ff4fa3';
    const col2 = combat.theme?.(pair.b)?.main ?? '#ff9fd0';
    g.save();
    g.globalAlpha = 0.25 + 0.2 * beat;
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(cx, cy, T * 0.42, T * 0.17, 0, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 0.9;
    g.shadowColor = col;
    g.shadowBlur = 12;
    g.strokeStyle = col2;
    g.lineWidth = 2.5;
    g.setLineDash([6, 5]);
    g.lineDashOffset = -time * 20;
    g.beginPath();
    g.ellipse(cx, cy, T * (0.4 + 0.05 * beat), T * (0.16 + 0.02 * beat), 0, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#ffffff';
    heartPath(g, cx, cy - T * 0.42 - 4 * beat, 10 + 2 * beat);
    g.fill();
    g.shadowBlur = 0;
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const label = pair.combo ? `ここへ歩くと、間に入る♡（${pair.combo.name}）` : 'ここへ歩くと、間に入る♡';
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(30,6,20,0.9)';
    textUp(g, 'strokeText', label, cx, cy - T * 0.78);
    g.fillStyle = '#ffd6ec';
    textUp(g, 'fillText', label, cx, cy - T * 0.78);
    g.restore();
  }

  // 5c. 敵どうしの相乗効果（battle/combatSynergy.js）：二人のあいだを、ハートの点線でつなぐ
  for (const l of combat?.synergyLinks?.() ?? []) {
    if (!vis(l.a.tx, l.a.ty) || !vis(l.b.tx, l.b.ty)) continue;
    const a = fx.toScreenRaw(l.a.tx * T + T / 2, l.a.ty * T + T / 2);
    const b = fx.toScreenRaw(l.b.tx * T + T / 2, l.b.ty * T + T / 2);
    const color = SYNERGY_KINDS[l.kinds[0]]?.color ?? '#ff7ac0';
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2 - 34;
    g.save();
    g.globalAlpha = 0.55 + 0.25 * Math.sin(time * 3);
    g.strokeStyle = color;
    g.lineWidth = 2;
    g.setLineDash([4, 6]);
    g.lineDashOffset = -time * 14;
    g.beginPath();
    g.moveTo(a.x, a.y - 24);
    g.quadraticCurveTo(mx, my - 18, b.x, b.y - 24);
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha = 0.95;
    g.fillStyle = color;
    heartPath(g, mx, my - 6, 10);
    g.fill();
    g.font = `bold 12px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const t = l.kinds.map((k) => SYNERGY_KINDS[k]?.label ?? k).join('・');
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(30, 6, 20, 0.9)';
    textUp(g, 'strokeText', t, mx, my + 10);
    g.fillStyle = '#ffffff';
    textUp(g, 'fillText', t, mx, my + 10);
    g.restore();
  }

  // 6. 大娼館：個室の扉の札と、呼び鈴
  const br = exp.brothel;
  if (br) {
    const shown = new Set();
    const TAG = { vacant: ['空き部屋', '#bcd6ff'], busy: ['お楽しみ中', '#ff9fd0'], nominate: ['お待ちかね♡', '#ff4f9a'] };
    for (const d of br.doors) {
      if (d.opened || d.kind === 'lattice' || shown.has(d.room) || !map.explored[d.y * map.w + d.x]) continue;
      shown.add(d.room);
      const [label, color] = TAG[d.kind] ?? TAG.vacant;
      const p = fx.toScreenRaw(d.x * T + T / 2, d.y * T);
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
      textUp(g, 'fillText', label, p.x, p.y - 4);
      g.restore();
    }
    for (const b of br.bells) {
      if (b.used || !map.explored[b.y * map.w + b.x]) continue;
      const p = fx.toScreenRaw(b.x * T + T / 2, b.y * T + T / 2);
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

  // 9. もみくちゃの狐の「神隠しもみくちゃ」（2026-12-03）：主人公の前後左右に、狐の胸の印。数えるほど濃く、大きく（点滅しない）
  const doom = foxDoomView(combat);
  if (doom && exp.hero) {
    const hero = exp.hero;
    const k = 1 - (doom.left - 1) / Math.max(1, doom.total);   // 0 → 1（次で弾ける）
    const beat = 0.5 + 0.5 * Math.sin(time * (doom.left <= 1 ? 4.5 : 2.2));
    const hc = fx.toScreenRaw(hero.tx * T + T / 2, hero.ty * T + T / 2);
    // 囲いの輪：数えるほど、主人公へ縮む
    g.save();
    g.globalAlpha = 0.45 + 0.4 * k;
    g.strokeStyle = '#ff5fae';
    g.lineWidth = 3 + 3 * k;
    g.shadowColor = '#ff5fae';
    g.shadowBlur = 10 + 10 * k;
    g.setLineDash([10, 8]);
    g.lineDashOffset = -time * 20;
    g.beginPath();
    g.arc(hc.x, hc.y, T * (2.6 - 1.1 * k), 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    g.restore();
    for (const t of doom.tiles) {
      if (!vis(t.x, t.y)) continue;
      const p = tl(t.x, t.y);
      const c = fx.toScreenRaw(t.x * T + T / 2, t.y * T + T / 2);
      const grd = g.createRadialGradient(c.x, c.y, 2, c.x, c.y, T * 0.8);
      grd.addColorStop(0, '#ff5fae');
      grd.addColorStop(1, 'rgba(255, 95, 174, 0)');
      g.globalAlpha = 0.25 + 0.45 * k + 0.1 * beat;
      g.fillStyle = grd;
      g.fillRect(p.x, p.y, T, T);
      g.globalAlpha = 0.7 + 0.25 * k;
      g.strokeStyle = doom.left <= 1 ? '#ffffff' : '#ffd36b';
      g.lineWidth = 2 + 2 * k;
      g.strokeRect(p.x + 3, p.y + 3, T - 6, T - 6);
      // 狐の分身が立つ印：胸（ハートふたつ）と、しっぽの炎
      g.save();
      g.translate(c.x, c.y + 2);
      g.globalAlpha = 0.5 + 0.45 * k;
      drawShape(g, 'heart', T * (0.16 + 0.14 * k), '#ffffff');
      g.translate(T * 0.2, -T * 0.18);
      drawShape(g, 'flame', T * (0.08 + 0.06 * k), '#ffd36b');
      g.restore();
    }
    // 残り：主人公の足もとの手前に、大きく
    g.globalAlpha = 0.95;
    g.font = `bold ${doom.left <= 1 ? 26 : 20}px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 5;
    g.strokeStyle = 'rgba(40, 0, 30, 0.9)';
    const label = `${DOOM_NAME}　あと ${doom.left}`;
    textUp(g, 'strokeText', label, hc.x, hc.y + T * 1.55);
    g.fillStyle = doom.left <= 1 ? '#ffffff' : '#ff8fc8';
    textUp(g, 'fillText', label, hc.x, hc.y + T * 1.55);
    g.font = `bold 13px ${B.ui.fontFamily}`;
    const sub = `本体を叩く（${doom.hits}/${doom.breakHits}）・${doom.escape} マスより遠くへ`;
    textUp(g, 'strokeText', sub, hc.x, hc.y + T * 1.95);
    g.fillStyle = '#ffd6ec';
    textUp(g, 'fillText', sub, hc.x, hc.y + T * 1.95);
    // 本体の目印：足もとの金の輪
    const o = doom.owner;
    if (vis(o.tx, o.ty)) {
      const oc = fx.toScreenRaw(o.tx * T + T / 2, o.ty * T + T / 2);
      g.globalAlpha = 0.6 + 0.3 * beat;
      g.strokeStyle = '#ffd36b';
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(oc.x, oc.y + T * 0.3, T * 0.5, T * 0.22, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
  }

  viewZoom.groundEnd(g0, g);
}
