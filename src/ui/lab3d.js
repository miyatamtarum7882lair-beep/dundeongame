// File: src/ui/lab3d.js
// 魔女の研究室（2026-12-03）：薬の匂いと、紫の灯の部屋
//   床：濃い石の敷石に、白墨の走り書き（記号と矢印）。こぼれた薬の、桃色と紫のしみ
//   魔法陣（3×3 の床）：桃色と紫の、二重の円と星と、まわりを巡る文字。ゆっくり回る（点滅はしない）
//   囲い：くすんだ紫の石の壁。薬瓶の棚（光る瓶）・吊るした薬草・羊皮紙の図
//   大釜（立体）：三本脚の鉄の大釜。下で火が燃え、桃色の薬がぶくぶく煮える。ハートの泡と、紫の湯気
//   x0, y0：マスの左上（カメラからの、ワールドの量）。P：persp（ui/perspective.js）
import { DECO } from '../dungeon/generate.js';
import { hash, roomOfKindAt, cachedArt, box, shadowEllipse } from './room3dKit.js';

export const labRoomAt = (exp, x, y) => roomOfKindAt(exp, 'lab', x, y);

function heart(g, cx, cy, s, col) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(cx, cy + s * 0.9);
  g.bezierCurveTo(cx - s * 1.3, cy - s * 0.1, cx - s * 0.6, cy - s * 1.1, cx, cy - s * 0.35);
  g.bezierCurveTo(cx + s * 0.6, cy - s * 1.1, cx + s * 1.3, cy - s * 0.1, cx, cy + s * 0.9);
  g.fill();
}

/** 魔法陣の真ん中のマス（まわり 8 マスが、ぜんぶ魔法陣）。明かりの地図でも使う */
export function runeCenterAt(map, x, y) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (map.decoAt?.(x + dx, y + dy) !== DECO.RUNE) return false;
  return true;
}
/** そのマスを含む魔法陣の真ん中（なければ null） */
function runeCenterNear(map, x, y) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (runeCenterAt(map, x + dx, y + dy)) return { x: x + dx, y: y + dy };
  return null;
}

/** 魔法陣の絵（真ん中が原点）。円・巡る文字・星・ハート */
function runeCircle(g, T, time) {
  g.shadowColor = '#c08aff';
  g.shadowBlur = 8;
  // 外の二重の円と、巡る文字（ゆっくり、左回り）
  g.strokeStyle = 'rgba(214,180,255,0.85)';
  g.lineWidth = 2;
  for (const r of [T * 1.42, T * 1.18]) { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); }
  g.save();
  g.rotate(-time * 0.15);
  g.fillStyle = 'rgba(255,190,235,0.9)';
  g.font = `${Math.round(T * 0.2)}px serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    g.save();
    g.translate(Math.cos(a) * T * 1.3, Math.sin(a) * T * 1.3);
    g.rotate(a + Math.PI / 2);
    g.fillText(GLYPHS[k % GLYPHS.length], 0, 0);
    g.restore();
  }
  g.restore();
  // 星（右回り）と、内の円
  g.save();
  g.rotate(time * 0.25);
  g.strokeStyle = 'rgba(255,140,210,0.9)';
  g.lineWidth = 2.5;
  g.beginPath();
  for (let k = 0; k <= 5; k++) {
    const a = (k * 4 * Math.PI) / 5 - Math.PI / 2;
    const p = [Math.cos(a) * T * 1.18, Math.sin(a) * T * 1.18];
    if (k) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]);
  }
  g.stroke();
  g.strokeStyle = 'rgba(214,180,255,0.8)';
  g.lineWidth = 1.5;
  g.beginPath(); g.arc(0, 0, T * 0.46, 0, Math.PI * 2); g.stroke();
  g.restore();
  // 真ん中のハート（息をするように、ふくらむ）
  g.shadowBlur = 14;
  const b = 1 + 0.08 * Math.sin(time * 2);
  heart(g, 0, 2, T * 0.2 * b, 'rgba(255,111,174,0.85)');
}
const rune = { c: null, T: 0, time: NaN };
/** その時刻の魔法陣の絵（3 マス四方。同じフレームの、ほかの魔法陣・マスでも使う） */
function runeArt(T, time) {
  if (typeof document === 'undefined') return null;
  if (!rune.c || rune.T !== T) {
    rune.c = document.createElement('canvas');
    rune.c.width = rune.c.height = T * 3;
    rune.T = T;
    rune.time = NaN;
  }
  if (rune.time !== time) {
    const g = rune.c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, T * 3, T * 3);
    g.save();
    g.translate(T * 1.5, T * 1.5);
    runeCircle(g, T, time);
    g.restore();
    rune.time = time;
  }
  return rune.c;
}

const GLYPHS = ['♡', '☽', '✶', '♀', '☿', '✧', '♢', '☾'];

// ---------------- 床（真上から）----------------
export function drawLabFloor(g, exp, map, x, y, T, stairs, time) {
  const px = x * T;
  const py = y * T;
  // 濃い敷石（大きな石 4 枚）
  g.fillStyle = '#231a2e';
  g.fillRect(px, py, T, T);
  for (let k = 0; k < 4; k++) {
    const sx = (k % 2) * (T / 2);
    const sy = (k >> 1) * (T / 2);
    const v = hash(x * 2 + (k % 2), y * 2 + (k >> 1), 3);
    g.fillStyle = v < 0.33 ? '#2e2440' : v < 0.66 ? '#2a2038' : '#32284a';
    g.fillRect(px + sx + 1, py + sy + 1, T / 2 - 2, T / 2 - 2);
  }
  // 白墨の走り書き
  if (hash(x, y, 1) < 0.3) {
    g.strokeStyle = 'rgba(230,220,255,0.28)';
    g.lineWidth = 1.2;
    const cx = px + 12 + hash(x, y, 2) * (T - 24);
    const cy = py + 12 + hash(y, x, 2) * (T - 24);
    g.beginPath(); g.arc(cx, cy, 7, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(cx - 10, cy + 10); g.lineTo(cx + 14, cy + 4); g.lineTo(cx + 10, cy); g.stroke();
    g.fillStyle = 'rgba(230,220,255,0.35)';
    g.font = '10px serif';
    g.fillText(GLYPHS[Math.floor(hash(x, y, 4) * GLYPHS.length)], cx - 3, cy + 3.5);
  }
  // こぼれた薬のしみ
  if (hash(x, y, 7) < 0.14) {
    const cx = px + 12 + hash(x, y, 8) * (T - 24);
    const cy = py + 12 + hash(y, x, 8) * (T - 24);
    const col = hash(x, y, 9) < 0.5 ? 'rgba(255,90,170,0.35)' : 'rgba(160,110,255,0.35)';
    g.fillStyle = col;
    g.beginPath(); g.ellipse(cx, cy, 11, 7, hash(x, y, 10) * 3, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(cx + 12, cy + 4, 3, 0, Math.PI * 2); g.fill();
  }
  // 魔法陣：3×3 の真ん中を中心に、マスごとに切り取って描く
  if (map.decoAt?.(x, y) === DECO.RUNE) {
    const c = runeCenterNear(map, x, y);
    g.fillStyle = 'rgba(155,107,255,0.12)';
    g.fillRect(px, py, T, T);
    if (c) {
      const cx = c.x * T + T / 2;
      const cy = c.y * T + T / 2;
      g.save();
      g.beginPath(); g.rect(px, py, T, T); g.clip();
      // うすい光のたまり
      const gl = g.createRadialGradient(cx, cy, 0, cx, cy, T * 1.5);
      gl.addColorStop(0, 'rgba(255,120,200,0.25)');
      gl.addColorStop(1, 'rgba(155,107,255,0)');
      g.fillStyle = gl;
      g.fillRect(px, py, T, T);
      // 2026-12-04（軽量化）：魔法陣は、フレームごとに 1 回だけ描いて、マスごとに切り取って貼る（前は 9 マスそれぞれで、ぼかしと文字を描き直していた）
      const art = runeArt(T, time);
      if (art) g.drawImage(art, px - (cx - art.width / 2), py - (cy - art.height / 2), T, T, px, py, T, T);
      else {
        g.translate(cx, cy);
        runeCircle(g, T, time);
      }
      g.restore();
    }
  }
  if (stairs) {
    const S = ['#8a78a8', '#76648f', '#625278', '#4e4062'];
    for (let s = 0; s < S.length; s++) { g.fillStyle = S[s]; g.fillRect(px + 8 + s * 3, py + 8 + s * 13, T - 16 - s * 6, 9); }
  }
}

// ---------------- 壁（紫の石・薬瓶の棚・薬草・羊皮紙）----------------
function labWallFace(T, WH, v) {
  return cachedArt(`lab:wall:${T}:${WH}:${v}`, T, WH, (g) => {
    // 石積み
    g.fillStyle = '#2a2034';
    g.fillRect(0, 0, T, WH);
    for (let yy = 0, row = 0; yy < WH; yy += 18, row++) {
      const off = row % 2 ? T / 4 : 0;
      for (let xx = -off; xx < T; xx += T / 2) {
        const sh = hash(Math.round(xx), row, v);
        g.fillStyle = sh < 0.33 ? '#3a2e48' : sh < 0.66 ? '#342a42' : '#40344e';
        g.fillRect(xx + 1, yy + 1, T / 2 - 2, 16);
      }
    }
    const top = 22;
    if (v === 0) {
      // 薬瓶の棚（三段）。瓶は、桃色・紫・水色に光る
      g.fillStyle = '#3a2416';
      g.fillRect(6, top - 4, T - 12, Math.min(WH - top - 30, 96) + 8);
      for (let s = 0; s < 3; s++) {
        const sy = top + s * 30;
        g.fillStyle = '#5a3a24';
        g.fillRect(6, sy + 24, T - 12, 4);
        for (let k = 0; k < 4; k++) {
          const bx = 12 + k * ((T - 24) / 4) + 3;
          const hh = 10 + hash(k, s, v) * 10;
          const col = ['#ff6fae', '#b88aff', '#8ae0ff', '#ffb0e0'][(k + s) % 4];
          const gl = g.createRadialGradient(bx + 4, sy + 24 - hh / 2, 0, bx + 4, sy + 24 - hh / 2, 10);
          gl.addColorStop(0, col + '88');
          gl.addColorStop(1, col + '00');
          g.fillStyle = gl;
          g.fillRect(bx - 6, sy + 24 - hh - 6, 20, hh + 12);
          g.fillStyle = 'rgba(255,255,255,0.35)';
          g.fillRect(bx, sy + 24 - hh, 8, hh);
          g.fillStyle = col;
          g.fillRect(bx + 1, sy + 24 - hh * 0.6, 6, hh * 0.6);
          g.fillStyle = '#8a6a48';
          g.fillRect(bx + 2, sy + 24 - hh - 3, 4, 3);
          if ((k + s) % 3 === 0) heart(g, bx + 4, sy + 24 - hh * 0.3, 2, 'rgba(255,255,255,0.8)');
        }
      }
    } else if (v === 1) {
      // 吊るした薬草の束と、羊皮紙の図（星と円）
      g.fillStyle = '#5a3a24';
      g.fillRect(4, top, T - 8, 3);
      for (let k = 0; k < 3; k++) {
        const hx = 14 + k * ((T - 28) / 2);
        g.strokeStyle = '#5a3a24';
        g.lineWidth = 1;
        g.beginPath(); g.moveTo(hx, top + 3); g.lineTo(hx, top + 9); g.stroke();
        g.fillStyle = ['#6a8a4a', '#c87aa0', '#8a7ac0'][k];
        g.beginPath(); g.moveTo(hx - 6, top + 9); g.lineTo(hx + 6, top + 9); g.lineTo(hx + 2, top + 30); g.lineTo(hx - 2, top + 30); g.closePath(); g.fill();
      }
      const py0 = top + 40;
      const ph = Math.min(WH - py0 - 36, 60);
      g.fillStyle = '#e8d8b0';
      g.fillRect(12, py0, T - 24, ph);
      g.fillStyle = '#c8b088';
      g.fillRect(10, py0 - 2, T - 20, 4);
      g.fillRect(10, py0 + ph - 2, T - 20, 4);
      g.strokeStyle = 'rgba(120,40,80,0.7)';
      g.lineWidth = 1;
      const cx = T / 2;
      const cy = py0 + ph / 2;
      const R = Math.min(T - 32, ph - 8) / 2;
      g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
      g.beginPath();
      for (let k = 0; k <= 5; k++) {
        const a = (k * 4 * Math.PI) / 5 - Math.PI / 2;
        if (k) g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); else g.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      }
      g.stroke();
      heart(g, cx, cy + 1, 4, 'rgba(220,60,120,0.8)');
    } else {
      // 細いアーチ窓（紫の夜空と、星）
      const wx = T / 2 - 14, wy = top + 6, ww = 28, wh = Math.min(WH - wy - 40, 72);
      g.fillStyle = '#1a1424';
      g.beginPath(); g.moveTo(wx - 4, wy + wh + 4); g.lineTo(wx - 4, wy + 14); g.arc(T / 2, wy + 14, ww / 2 + 4, Math.PI, 0); g.lineTo(wx + ww + 4, wy + wh + 4); g.closePath(); g.fill();
      const sky = g.createLinearGradient(0, wy, 0, wy + wh);
      sky.addColorStop(0, '#2a1850');
      sky.addColorStop(1, '#6a3a8a');
      g.fillStyle = sky;
      g.beginPath(); g.moveTo(wx, wy + wh); g.lineTo(wx, wy + 14); g.arc(T / 2, wy + 14, ww / 2, Math.PI, 0); g.lineTo(wx + ww, wy + wh); g.closePath(); g.fill();
      g.fillStyle = '#fff';
      for (let k = 0; k < 5; k++) g.fillRect(wx + 3 + hash(k, 1) * (ww - 6), wy + 6 + hash(1, k) * (wh - 12), 1.5, 1.5);
      g.fillStyle = '#1a1424';
      g.fillRect(T / 2 - 1, wy, 2, wh);
    }
    // 床ぎわ
    g.fillStyle = '#1a1424';
    g.fillRect(0, WH - 12, T, 12);
    g.fillStyle = 'rgba(190,140,255,0.45)';
    g.fillRect(0, WH - 13, T, 1.5);
  });
}
function labCap(T) {
  return cachedArt(`lab:cap:${T}`, T, T, (g) => {
    g.fillStyle = '#3a2e48';
    g.fillRect(0, 0, T, T);
    g.fillStyle = 'rgba(190,140,255,0.5)';
    g.fillRect(0, T - 3, T, 2);
  });
}
export function labWallArt(T, WH, x, y) {
  return { face: labWallFace(T, WH, (x + y * 2) % 3), cap: labCap(T) };
}

// ---------------- 大釜（立体）----------------
export const CAULDRON_H = 50;
export function drawCauldronPersp(g, P, x0, y0, T, time, seed = 0, { alpha = 1, dim = false } = {}) {
  const cx = x0 + T / 2;
  const cy = y0 + T / 2 + 2;
  const R = T * 0.36;
  const H0 = 10;
  const H1 = CAULDRON_H;
  g.save();
  g.globalAlpha *= alpha;
  if (dim) g.filter = 'brightness(0.55)';
  shadowEllipse(g, P, cx, cy + 3, R + 6, R * 0.5, 0.4);
  // 三本脚
  for (const a of [Math.PI * 0.5, Math.PI * 1.17, Math.PI * 1.83]) {
    const lx = cx + Math.cos(a) * R * 0.7;
    const ly = cy + Math.sin(a) * R * 0.5;
    box(g, P, lx - 2.5, ly - 2.5, lx + 2.5, ly + 2.5, 0, H0 + 6, null, '#2a2430', '#1a1620');
  }
  // 火（薪と、桃色がかった炎）
  {
    const f = P.ground(cx, cy, 2);
    g.fillStyle = '#5a3a24';
    g.fillRect(f.x - 10 * f.s, f.y - 2 * f.s, 20 * f.s, 3 * f.s);
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) {
      const fl = 0.75 + 0.25 * Math.sin(time * 11 + k * 1.9 + seed);
      const q = P.ground(cx + (k - 1.5) * 5, cy, 4);
      g.fillStyle = k % 2 ? `rgba(255,120,200,${0.75 * fl})` : `rgba(255,190,110,${0.8 * fl})`;
      g.beginPath();
      g.moveTo(q.x - 3.5 * q.s, q.y);
      g.quadraticCurveTo(q.x, q.y - 14 * q.s * fl, q.x + 3.5 * q.s, q.y);
      g.closePath(); g.fill();
    }
    const gl = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, 26 * f.s);
    gl.addColorStop(0, 'rgba(255,150,170,0.45)');
    gl.addColorStop(1, 'rgba(255,120,160,0)');
    g.fillStyle = gl;
    g.fillRect(f.x - 26 * f.s, f.y - 26 * f.s, 52 * f.s, 52 * f.s);
    g.restore();
  }
  // 胴：丸くふくらんだ鉄の釜（横から見た丸みを、上下の楕円と、ふくらんだ輪郭で）
  const b = P.ground(cx, cy, H0);
  const m = P.ground(cx, cy, (H0 + H1) * 0.5);
  const t = P.ground(cx, cy, H1);
  const rb = R * 0.72;
  const rm = R * 1.08;
  const body = g.createLinearGradient(m.x - rm * m.s, 0, m.x + rm * m.s, 0);
  body.addColorStop(0, '#5a4a70');
  body.addColorStop(0.35, '#3e3452');
  body.addColorStop(1, '#241e30');
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(t.x - R * t.s, t.y);
  g.quadraticCurveTo(m.x - rm * m.s * 1.05, m.y, b.x - rb * b.s, b.y);
  g.ellipse(b.x, b.y, rb * b.s, rb * 0.42 * b.s, 0, Math.PI, 0, true);
  g.quadraticCurveTo(m.x + rm * m.s * 1.05, m.y, t.x + R * t.s, t.y);
  g.closePath(); g.fill();
  // 紫の縁の光（暗い床に沈まないように）
  g.strokeStyle = 'rgba(200,150,255,0.55)';
  g.lineWidth = Math.max(1, 1.5 * m.s);
  g.stroke();
  // 火の照り返しと、つや
  g.fillStyle = 'rgba(255,120,170,0.22)';
  g.beginPath(); g.ellipse(b.x, b.y - 2 * b.s, rb * b.s, rb * 0.3 * b.s, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(220,200,255,0.25)';
  g.beginPath(); g.ellipse(m.x - R * 0.55 * m.s, m.y - 2 * m.s, 3 * m.s, 7 * m.s, 0.2, 0, Math.PI * 2); g.fill();
  // 縁と、煮える薬
  g.fillStyle = '#3a3444';
  g.beginPath(); g.ellipse(t.x, t.y, (R + 2) * t.s, (R + 2) * 0.42 * t.s, 0, 0, Math.PI * 2); g.fill();
  const pot = g.createRadialGradient(t.x, t.y, 0, t.x, t.y, R * t.s);
  pot.addColorStop(0, '#ff9ad0');
  pot.addColorStop(1, '#c03a8a');
  g.fillStyle = pot;
  g.beginPath(); g.ellipse(t.x, t.y + 0.5 * t.s, (R - 2) * t.s, (R - 2) * 0.42 * t.s, 0, 0, Math.PI * 2); g.fill();
  // ぶくぶく（泡が、ふくらんで弾ける）
  for (let k = 0; k < 5; k++) {
    const ph = (time * 0.8 + k / 5 + hash(k, seed)) % 1;
    const bx = t.x + (hash(seed, k) - 0.5) * R * 1.2 * t.s;
    const by = t.y + (hash(k, seed + 1) - 0.5) * R * 0.4 * t.s;
    g.fillStyle = `rgba(255,200,235,${0.85 * (1 - ph)})`;
    g.beginPath(); g.arc(bx, by - ph * 3 * t.s, (1.5 + ph * 3) * t.s, 0, Math.PI * 2); g.fill();
  }
  // 立ちのぼる湯気と、ハートの泡
  for (let k = 0; k < 5; k++) {
    const ph = (time * 0.3 + k / 5 + hash(seed, k, 2)) % 1;
    const q = P.ground(cx + Math.sin(time * 1.2 + k * 2.3 + seed) * 10, cy, H1 + 6 + ph * 80);
    const a = Math.sin(ph * Math.PI);
    g.fillStyle = `rgba(190,150,255,${0.25 * a})`;
    g.beginPath(); g.ellipse(q.x, q.y, (8 + ph * 12) * q.s, (5 + ph * 7) * q.s, 0, 0, Math.PI * 2); g.fill();
    if (k % 2 === 0) heart(g, q.x, q.y, (3 + ph * 2) * q.s, `rgba(255,111,174,${0.8 * a})`);
  }
  g.restore();
}
