// File: src/ui/gimmickView.js
// 強敵の仕掛け（battle/combatGimmick.js）を床に描く：結界・場・罠・追いかけてくる投げキッス・分身の本体の目印・しーっ……
//   どれも「見て、避けられる」ように、はっきり描く（ピンクとハートを基調に）

import { SYNERGY_KINDS } from '../data/enemySynergies.js';
import { viewZoom } from './viewZoom.js';
import { drawShape } from './fxShapes.js';
import { foxDoomView, DOOM_NAME } from '../battle/girls/stage4/foxDoom.js';
import { markHeartPath } from './drawKit.js';
import { BARRIER_RISE } from '../data/domainLooks.js';
import { nowSec } from '../core/util.js';

/**
 * 結界の壁が、どこまで伸びたか（0 まだ〜1 伸びきった。2026-12-29）。b.rise は、伸びはじめる時（nowSec）。
 *   ずっと先の時刻は、前に起動したときの記録（続きから再開）なので、伸びきったものとみなす
 */
export function barrierUp(b, now = nowSec()) {
  if (b.rise == null || b.rise - now > 3) return 1;
  const u = Math.max(0, Math.min(1, (now - b.rise) / BARRIER_RISE.up));
  return 1 - (1 - u) ** 3;
}

// 半 3D の傾き（2026-12-02）：文字は縮みを打ち消して、まっすぐ
//   遠近（2026-12-02）：地面の絵の中の文字は、画面に、あとから（そのときの書き方を写しておく）
function textUp(g, method, text, x, y, o) {
  const st = { font: g.font, fillStyle: g.fillStyle, strokeStyle: g.strokeStyle, lineWidth: g.lineWidth, textAlign: g.textAlign, textBaseline: g.textBaseline, globalAlpha: g.globalAlpha, lineJoin: g.lineJoin };
  viewZoom.textAt(g, x, y, (gc, px, py) => { Object.assign(gc, st); gc[method](text, px, py); }, o);
}

const ZONE_LOOK = {
  sun: { fill: 'rgba(255, 214, 120, 0.16)', edge: '#ffd36b', icon: '☀' },
  wet: { fill: 'rgba(120, 200, 255, 0.16)', edge: '#9fe3ff', icon: '💧' },
  mist: { fill: 'rgba(255, 140, 200, 0.2)', edge: '#ff9fd0', icon: '♨' },
  domain: { fill: 'rgba(200, 40, 80, 0.14)', edge: '#e8b84a', icon: '♛' },
  heavy: { fill: 'rgba(255, 90, 160, 0.18)', edge: '#ff4fa3', icon: '♥' }
};

/** 場：届くマスを、うっすら塗る */
function drawZones({ g, exp, fx, B, time, T, map, vis, tl }) {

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
      const label = `${L.icon} ${z.label}${z.turns >= 1000 ? '' : `（${Math.max(0, z.turns)}）`}`;   // ずっとある場（淫魔城の魔香など）は、名前だけ（2026-12-31）
      textUp(g, 'strokeText', label, c.x, c.y - 70);
      g.fillStyle = L.edge;
      textUp(g, 'fillText', label, c.x, c.y - 70);
    }
  }
}

/** 結界：床・ふちの光の壁・ひび */
function drawBarriers({ g, exp, time, T, vis, tl }) {

  // 3. 結界（2026-12-13：囲いの「線」で見せる）：マスごとの背の高い膜はやめた（囲いの形が分かりにくく、後ろの子や床が隠れていた）。
  //   床：結界のマスを、桃色に薄く塗る（ハートの紋がゆっくり脈打つ）／ふち：つながった結界の外側のふちにだけ、低い光の壁（下が濃く上で消える）。
  //   女の子は通り抜けられる（そのマスは薄く・床に波紋）。叩かれた分だけ、床にガラスのひび（数字は出さない）
  const barrierAt = new Map();
  for (const b of exp.barriers ?? []) barrierAt.set(`${b.x},${b.y}`, b);
  const fullH = T * 0.42, now = nowSec();
  const hex2 = (a) => Math.round(Math.max(0, Math.min(255, a))).toString(16).padStart(2, '0');
  for (const b of exp.barriers ?? []) {
    if (!vis(b.x, b.y)) continue;
    const up = barrierUp(b, now);
    if (up <= 0) continue;
    const wallH = fullH * up;
    const p = tl(b.x, b.y);
    const seedB = b.x * 7 + b.y * 13;
    const beat = 0.5 + 0.5 * Math.sin(time * 2.4 + seedB * 0.3);
    const girl = (exp.units ?? []).some((u) => u.kind === 'enemy' && u.hp > 0 && u.tx === b.x && u.ty === b.y);
    const k = (girl ? 0.45 : 1) * up;
    const sub = b.sub ?? '#ffffff';
    // 床：桃色の面・まん中が少し明るい
    g.save();
    const cx = p.x + T / 2;
    const cy = p.y + T / 2;
    const fl = g.createRadialGradient(cx, cy, 2, cx, cy, T * 0.75);
    fl.addColorStop(0, `${b.color}${hex2((105 + 35 * beat) * k)}`);
    fl.addColorStop(1, `${b.color}${hex2(70 * k)}`);
    g.fillStyle = fl;
    g.fillRect(p.x, p.y, T, T);
    // ハートの紋（床に寝かせて）
    g.globalAlpha = (0.35 + 0.3 * beat) * k;
    g.strokeStyle = b.heartCage ? '#ffffff' : sub;
    g.lineWidth = 2;
    markHeartPath(g, cx, cy + 2, 10 + 2 * beat);
    g.stroke();
    g.globalAlpha = 1;
    // 女の子が、すり抜けている：床の波紋
    if (girl) {
      for (let i = 0; i < 2; i++) {
        const u = (time * 1.2 + i * 0.5) % 1;
        g.strokeStyle = `rgba(255,255,255,${(0.6 * (1 - u)).toFixed(3)})`;
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(cx, cy, 6 + u * T * 0.45, 3 + u * T * 0.3, 0, 0, Math.PI * 2);
        g.stroke();
      }
    }
    // ひび：叩かれた分だけ、床の面がガラスのように割れる
    if (b.hp < b.maxHp) {
      const n = Math.min(4, 1 + (b.maxHp - b.hp));
      g.strokeStyle = 'rgba(255,255,255,0.9)';
      g.lineWidth = 1.5;
      g.shadowColor = '#ffffff';
      g.shadowBlur = 6;
      g.beginPath();
      for (let s = 0; s < n * 2; s++) {
        const a = (s / (n * 2)) * Math.PI * 2 + seedB;
        let x = cx;
        let y = cy;
        g.moveTo(x, y);
        for (let j = 0; j < 3; j++) {
          x += Math.cos(a + (j % 2 ? 0.4 : -0.3)) * 8;
          y += Math.sin(a + (j % 2 ? 0.4 : -0.3)) * 8;
          g.lineTo(x, y);
        }
      }
      g.stroke();
      g.shadowBlur = 0;
    }
    g.restore();
    // ふち：となりが結界でない辺にだけ、低い光の壁（up：上の辺・down：下の辺・left・right）
    const edges = [];
    if (!barrierAt.has(`${b.x},${b.y - 1}`)) edges.push({ ax: p.x, ay: p.y, bx: p.x + T, by: p.y });
    if (!barrierAt.has(`${b.x},${b.y + 1}`)) edges.push({ ax: p.x, ay: p.y + T, bx: p.x + T, by: p.y + T });
    if (!barrierAt.has(`${b.x - 1},${b.y}`)) edges.push({ ax: p.x, ay: p.y, bx: p.x, by: p.y + T });
    if (!barrierAt.has(`${b.x + 1},${b.y}`)) edges.push({ ax: p.x + T, ay: p.y, bx: p.x + T, by: p.y + T });
    for (const [i, E] of edges.entries()) {
      // A・B：辺の両端（画面の座標）・hA・hB：その端での壁の高さ（遠近では、奥ほど低い）
      const paint = (gc, A, Bp, hA, hB) => {
        gc.save();
        const lo = Math.max(A.y, Bp.y);
        const mem = gc.createLinearGradient(0, lo, 0, Math.min(A.y - hA, Bp.y - hB));
        mem.addColorStop(0, `${b.color}${hex2(150 * k)}`);
        mem.addColorStop(0.6, `${b.color}${hex2(55 * k)}`);
        mem.addColorStop(1, `${b.color}00`);
        gc.fillStyle = mem;
        gc.beginPath();
        gc.moveTo(A.x, A.y); gc.lineTo(Bp.x, Bp.y); gc.lineTo(Bp.x, Bp.y - hB); gc.lineTo(A.x, A.y - hA); gc.closePath();
        gc.fill();
        // のぼる光の帯
        gc.globalCompositeOperation = 'lighter';
        const u = (time * 0.6 + seedB * 0.13 + i * 0.25) % 1;
        gc.strokeStyle = `${sub}${hex2(120 * (1 - u) * k)}`;
        gc.lineWidth = 2;
        gc.beginPath();
        gc.moveTo(A.x, A.y - u * hA); gc.lineTo(Bp.x, Bp.y - u * hB);
        gc.stroke();
        gc.globalCompositeOperation = 'source-over';
        // 足もとの光の線（いちばん目立つ。ここが通れない境い目）
        gc.shadowColor = b.color;
        gc.shadowBlur = 12;
        gc.strokeStyle = `rgba(255,240,250,${(0.9 * k).toFixed(3)})`;
        gc.lineWidth = 3;
        gc.beginPath();
        gc.moveTo(A.x, A.y); gc.lineTo(Bp.x, Bp.y);
        gc.stroke();
        gc.globalAlpha = 0.35 * k;
        gc.strokeStyle = b.color;
        gc.lineWidth = 1.5;
        gc.beginPath();
        gc.moveTo(A.x, A.y - hA); gc.lineTo(Bp.x, Bp.y - hB);
        gc.stroke();
        gc.globalAlpha = 1;
        gc.shadowBlur = 0;
        // のぼるハートの粒
        const hu = (time * 0.45 + seedB * 0.37 + i * 0.41) % 1;
        gc.fillStyle = `rgba(255,255,255,${(0.75 * (1 - hu) * k).toFixed(3)})`;
        markHeartPath(gc, (A.x + Bp.x) / 2 + Math.sin(time * 2 + i) * 4, (A.y + Bp.y) / 2 - hu * (hA + hB) * 0.55, 3.5);
        gc.fill();
        gc.restore();
      };
      if (g.__ground) {
        // 遠近：辺の両端を、それぞれ画面へ（あとから、画面に描く）
        const G = g.__ground;
        G.texts.push((to) => {
          const A = viewZoom.apply({ x: E.ax, y: E.ay + (G.sh ?? 0) });
          const Bp = viewZoom.apply({ x: E.bx, y: E.by + (G.sh ?? 0) });
          const hA = wallH * viewZoom.scaleAt({ x: E.ax, y: E.ay }) * viewZoom.k;
          const hB = wallH * viewZoom.scaleAt({ x: E.bx, y: E.by }) * viewZoom.k;
          to.save(); paint(to, A, Bp, hA, hB); to.restore();
        });
      } else paint(g, { x: E.ax, y: E.ay }, { x: E.bx, y: E.by }, wallH, wallH);
    }
  }
}

/** こすり合わせの二人のあいだ：「間に入る♡」の印 */
function drawBetweenPairs({ g, combat, B, time, T, vis, tl }) {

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
    markHeartPath(g, cx, cy - T * 0.42 - 4 * beat, 10 + 2 * beat);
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
}

/** 敵どうしの相乗効果：二人をつなぐハートの点線 */
function drawSynergyLinks({ g, combat, fx, B, time, T, vis }) {

  // 5c. 敵どうしの相乗効果（battle/combatSynergy.js）：二人のあいだを、ハートの点線でつなぐ
  const tags = [];   // 置いた札（2026-12-31：3 人が集まると、札どうしが重なっていた。下へずらして積む）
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
    markHeartPath(g, mx, my - 6, 10);
    g.fill();
    g.font = `bold 12px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const t = l.kinds.map((k) => SYNERGY_KINDS[k]?.label ?? k).join('・');
    let ty = Math.max(a.y, b.y) + 24;   // 2026-12-23：二人の足もとの床に（前は、二人のあいだに立っている子・主人公の胴に重なっていた）
    const w = g.measureText(t).width / 2 + 5;
    for (let n = 0; n < 6 && tags.some((q) => Math.abs(q.x - mx) < q.w + w && Math.abs(q.y - ty) < 16); n++) ty += 16;
    tags.push({ x: mx, y: ty, w });
    if (!(mx + w > 1016 && ty < 196)) {   // 右上の小さい地図の下には、書かない
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(30, 6, 20, 0.9)';
      textUp(g, 'strokeText', t, mx, ty, { low: true });
      g.fillStyle = '#ffffff';
      textUp(g, 'fillText', t, mx, ty, { low: true });
    }
    g.restore();
  }
}

/** 大娼館：個室の扉の札と、呼び鈴 */
function drawRoomDoors({ g, exp, fx, B, time, T, map, vis }) {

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
}

/** もみくちゃの狐の「神隠しもみくちゃ」：主人公の前後左右の印 */
function drawFoxDoom({ g, exp, combat, fx, B, time, T, vis, tl }) {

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
}

export function drawGimmicks(g, exp, combat, fx, B, time, overlays = []) {
  if (!exp?.map || exp.base) return;
  const T = B.tile.size;
  const map = exp.map;
  const vis = (x, y) => map.isVisible(x, y);
  const tl = (x, y) => fx.toScreenRaw(x * T, y * T);
  const g0 = g;
  g = viewZoom.groundBegin(g0, B.render.logicalWidth, B.render.logicalHeight);   // 地面に描くもの：寄り・傾き・遠近（2026-12-02）
  drawZones({ g, exp, fx, B, time, T, map, vis, tl });
  drawBarriers({ g, exp, time, T, vis, tl });
  drawBetweenPairs({ g, combat, B, time, T, vis, tl });
  drawSynergyLinks({ g, combat, fx, B, time, T, vis });
  drawRoomDoors({ g, exp, fx, B, time, T, map, vis });
  drawFoxDoom({ g, exp, combat, fx, B, time, T, vis, tl });

  viewZoom.groundEnd(g0, g);
}
