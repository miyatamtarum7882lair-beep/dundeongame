// File: src/ui/lab3d.js
// 魔女の研究室（2026-12-03）：薬の匂いと、紫の灯の部屋
//   床：濃い石の敷石に、白墨の走り書き（記号と矢印）。こぼれた薬の、桃色と紫のしみ
//   魔法陣（3×3 の床）：桃色と紫の、二重の円と星と、まわりを巡る文字。ゆっくり回る（点滅はしない）
//   囲い：くすんだ紫の石の壁。薬瓶の棚（光る瓶）・吊るした薬草・羊皮紙の図
//   大釜（立体）：三本脚の鉄の大釜。下で火が燃え、桃色の薬がぶくぶく煮える。ハートの泡と、紫の湯気
//   x0, y0：マスの左上（カメラからの、ワールドの量）。P：persp（ui/perspective.js）
import { cachedArt, box, shadowEllipse, heart } from './room3dKit.js';
import { hashRoom } from './cellHash.js';
import { DECO } from '../dungeon/tiles.js';
import { dimPen } from './dimPen.js';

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

/**
 * 魔法陣の絵（真ん中が原点）。2026-12-27：円と文字の輪・星・ハートの 3 枚を、いちどだけ描いておき、回して重ねる。
 *   前は、毎コマ、ぼかし付きの線と文字を裏の絵に描き直して、9 マスに切り分けて貼っていた（1 コマ 4〜7 ms）
 */
const RUNE_K = 2;   // 回すとにじむので、2 倍の細かさで描いておく
const runeLayer = (name, T, blur, paint) => cachedArt(`lab:rune:${name}:${T}`, T * 3 * RUNE_K, T * 3 * RUNE_K, (g) => {
  g.scale(RUNE_K, RUNE_K);
  g.translate(T * 1.5, T * 1.5);
  g.shadowColor = '#c08aff';
  g.shadowBlur = blur * RUNE_K;
  paint(g);
});
/** 外の二重の円と、巡る文字 */
const runeRing = (T) => runeLayer('ring', T, 8, (g) => {
  g.strokeStyle = 'rgba(214,180,255,0.85)';
  g.lineWidth = 2;
  for (const r of [T * 1.42, T * 1.18]) { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); }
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
});
/** 星と、内の円 */
const runeStar = (T) => runeLayer('star', T, 8, (g) => {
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
});
const runeHeart = (T) => runeLayer('heart', T, 14, (g) => heart(g, 0, 0, T * 0.2, 'rgba(255,111,174,0.85)'));

/** 魔法陣 1 つ（cx, cy が真ん中） */
function runeCircle(g, cx, cy, T, time) {
  g.save();
  g.imageSmoothingEnabled = true;
  g.translate(cx, cy);
  const put = (img, rot, k = 1) => { if (!img) return; const S = T * 1.5 * k; g.rotate(rot); g.drawImage(img, -S, -S, S * 2, S * 2); g.rotate(-rot); };
  put(runeRing(T), -time * 0.15);   // ゆっくり、左回り
  put(runeStar(T), time * 0.25);    // 右回り
  g.translate(0, 2);
  put(runeHeart(T), 0, 1 + 0.08 * Math.sin(time * 2));   // 息をするように、ふくらむ
  g.restore();
}
/** 見えている魔法陣のマス（cells：[x, y, x, y, …]）に、魔法陣を描く。はしのマスがまだ見えていなければ、見えているマスだけに */
export function drawRunes(g, map, cells, T, time) {
  const by = new Map();
  for (let i = 0; i < cells.length; i += 2) {
    const c = runeCenterNear(map, cells[i], cells[i + 1]);
    if (!c) continue;
    const key = c.y * map.w + c.x;
    if (!by.has(key)) by.set(key, { c, at: [] });
    by.get(key).at.push(cells[i], cells[i + 1]);
  }
  for (const { c, at } of by.values()) {
    g.save();
    if (at.length < 18) { g.beginPath(); for (let i = 0; i < at.length; i += 2) g.rect(at[i] * T, at[i + 1] * T, T, T); g.clip(); }
    runeCircle(g, (c.x + 0.5) * T, (c.y + 0.5) * T, T, time);
    g.restore();
  }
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
    const v = hashRoom(x * 2 + (k % 2), y * 2 + (k >> 1), 3);
    g.fillStyle = v < 0.33 ? '#2e2440' : v < 0.66 ? '#2a2038' : '#32284a';
    g.fillRect(px + sx + 1, py + sy + 1, T / 2 - 2, T / 2 - 2);
  }
  // 白墨の走り書き
  if (hashRoom(x, y, 1) < 0.3) {
    g.strokeStyle = 'rgba(230,220,255,0.28)';
    g.lineWidth = 1.2;
    const cx = px + 12 + hashRoom(x, y, 2) * (T - 24);
    const cy = py + 12 + hashRoom(y, x, 2) * (T - 24);
    g.beginPath(); g.arc(cx, cy, 7, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(cx - 10, cy + 10); g.lineTo(cx + 14, cy + 4); g.lineTo(cx + 10, cy); g.stroke();
    g.fillStyle = 'rgba(230,220,255,0.35)';
    g.font = '10px serif';
    g.fillText(GLYPHS[Math.floor(hashRoom(x, y, 4) * GLYPHS.length)], cx - 3, cy + 3.5);
  }
  // こぼれた薬のしみ
  if (hashRoom(x, y, 7) < 0.14) {
    const cx = px + 12 + hashRoom(x, y, 8) * (T - 24);
    const cy = py + 12 + hashRoom(y, x, 8) * (T - 24);
    const col = hashRoom(x, y, 9) < 0.5 ? 'rgba(255,90,170,0.35)' : 'rgba(160,110,255,0.35)';
    g.fillStyle = col;
    g.beginPath(); g.ellipse(cx, cy, 11, 7, hashRoom(x, y, 10) * 3, 0, Math.PI * 2); g.fill();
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
      if (time >= 0) runeCircle(g, cx, cy, T, time);   // time < 0：覚えておく絵（魔法陣は、あとで drawRunes が重ねる）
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
        const sh = hashRoom(Math.round(xx), row, v);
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
          const hh = 10 + hashRoom(k, s, v) * 10;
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
    } else if (v === 2) {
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
      for (let k = 0; k < 5; k++) g.fillRect(wx + 3 + hashRoom(k, 1) * (ww - 6), wy + 6 + hashRoom(1, k) * (wh - 12), 1.5, 1.5);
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
export function labWallArt(T, WH, x, y, bare = 0) {
  return { face: labWallFace(T, WH, bare ? 3 : (x + y * 2) % 3), cap: labCap(T) };
}

// ---------------- 大釜（立体）----------------
// 2026-12-04：大きく、豪華に作り直し。床に回る魔法陣・金の獣の脚・大きな桃色の炎・紫の胴に金の帯と宝石・
//   ハートの取っ手・金の縁・光る薬・ひとりでにかき混ぜる金のおたま・足もとの薬瓶。点滅はさせない（どれも、ゆっくり動く）
export const CAULDRON_H = 64;
/** 床の魔法陣 */
function drawMagicRing({ g, P, time, TAU, cx, cy, R }) {
  // ---- 床の魔法陣（ゆっくり回る） ----
  const ring = (rr, col, w) => {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    for (let i = 0; i <= 48; i++) {
      const an = (i / 48) * TAU;
      const q = P.ground(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr, 0.5);
      if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y);
    }
    g.stroke();
  };
  ring(R * 1.85, 'rgba(200,140,255,0.6)', 2);
  ring(R * 1.6, 'rgba(255,140,200,0.5)', 1.2);
  for (let i = 0; i < 10; i++) {
    const an = time * 0.18 + (i / 10) * TAU;
    const q = P.ground(cx + Math.cos(an) * R * 1.72, cy + Math.sin(an) * R * 1.72, 1);
    heart(g, q.x, q.y, 3.2 * q.s, i % 2 ? 'rgba(255,214,120,0.85)' : 'rgba(255,111,174,0.9)');
  }
  shadowEllipse(g, P, cx, cy + 3, R + 10, R * 0.55, 0.45);
}

/** 金の獣の脚 */
function drawFeet({ g, P, TAU, cx, cy, R, H0 }) {
  // ---- 金の獣の脚（三本・玉の足） ----
  for (const an of [Math.PI * 0.5, Math.PI * 1.17, Math.PI * 1.83]) {
    const lx = cx + Math.cos(an) * R * 0.72;
    const ly = cy + Math.sin(an) * R * 0.52;
    box(g, P, lx - 3, ly - 3, lx + 3, ly + 3, 3, H0 + 10, null, '#c99a3a', '#a07828', '#7a5a1c');
    const f = P.ground(lx, ly, 3);
    g.fillStyle = '#e8c060';
    g.beginPath(); g.arc(f.x, f.y - 1 * f.s, 4.2 * f.s, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.beginPath(); g.arc(f.x - 1.3 * f.s, f.y - 2.4 * f.s, 1.3 * f.s, 0, TAU); g.fill();
  }
}

/** 火：薪と桃色の炎 */
function drawFire({ g, P, time, seed, cx, cy }) {
  // ---- 火（薪と、大きな桃色の炎） ----
  {
    const f = P.ground(cx, cy, 2);
    g.fillStyle = '#5a3a24';
    g.fillRect(f.x - 14 * f.s, f.y - 2 * f.s, 28 * f.s, 4 * f.s);
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 6; k++) {
      const fl = 0.86 + 0.14 * Math.sin(time * 2.7 + k * 1.7 + seed);
      const q = P.ground(cx + (k - 2.5) * 5, cy, 4);
      g.fillStyle = k % 2 ? `rgba(255,110,200,${0.8 * fl})` : `rgba(255,180,110,${0.85 * fl})`;
      g.beginPath();
      g.moveTo(q.x - 4 * q.s, q.y);
      g.quadraticCurveTo(q.x, q.y - 20 * q.s * fl, q.x + 4 * q.s, q.y);
      g.closePath(); g.fill();
    }
    const gl = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, 38 * f.s);
    gl.addColorStop(0, 'rgba(255,150,180,0.55)');
    gl.addColorStop(1, 'rgba(255,120,160,0)');
    g.fillStyle = gl;
    g.fillRect(f.x - 38 * f.s, f.y - 38 * f.s, 76 * f.s, 76 * f.s);
    g.restore();
  }
}

/** 煮える薬・うず・泡 */
function drawBrew({ g, time, seed, TAU, R, t }) {
  // 煮える薬（光る）
  const pot = g.createRadialGradient(t.x, t.y, 0, t.x, t.y, R * t.s);
  pot.addColorStop(0, '#ffc2e4');
  pot.addColorStop(0.5, '#ff6fb8');
  pot.addColorStop(1, '#9a2a78');
  g.fillStyle = pot;
  g.beginPath(); g.ellipse(t.x, t.y + 0.5 * t.s, (R - 1.5) * t.s, (R - 1.5) * 0.42 * t.s, 0, 0, TAU); g.fill();
  g.save();
  g.globalCompositeOperation = 'lighter';
  const pg = g.createRadialGradient(t.x, t.y - 6 * t.s, 0, t.x, t.y - 6 * t.s, R * 1.5 * t.s);
  pg.addColorStop(0, 'rgba(255,150,210,0.35)');
  pg.addColorStop(1, 'rgba(255,150,210,0)');
  g.fillStyle = pg;
  g.fillRect(t.x - R * 1.5 * t.s, t.y - R * 1.5 * t.s - 6 * t.s, R * 3 * t.s, R * 3 * t.s);
  g.restore();
  // うず（ゆっくり回る）
  g.strokeStyle = 'rgba(255,230,245,0.55)';
  g.lineWidth = Math.max(1, 1.2 * t.s);
  for (let k = 0; k < 2; k++) {
    g.beginPath();
    for (let i = 0; i <= 20; i++) {
      const u = i / 20;
      const an = time * 1.1 + k * Math.PI + u * Math.PI * 1.6;
      const rr = (R - 4) * (0.25 + 0.7 * u);
      const px = t.x + Math.cos(an) * rr * t.s;
      const py = t.y + Math.sin(an) * rr * 0.42 * t.s;
      if (i) g.lineTo(px, py); else g.moveTo(px, py);
    }
    g.stroke();
  }
  // ぶくぶく（泡が、ふくらんで弾ける）
  for (let k = 0; k < 8; k++) {
    const ph = (time * 0.8 + k / 8 + hashRoom(k, seed)) % 1;
    const bx = t.x + (hashRoom(seed, k) - 0.5) * R * 1.3 * t.s;
    const by = t.y + (hashRoom(k, seed + 1) - 0.5) * R * 0.45 * t.s;
    g.fillStyle = `rgba(255,210,240,${0.85 * (1 - ph)})`;
    g.beginPath(); g.arc(bx, by - ph * 4 * t.s, (1.6 + ph * 3.5) * t.s, 0, TAU); g.fill();
  }
}

/** ひとりでにかき混ぜる、金のおたま */
function drawLadle({ g, P, time, seed, TAU, cx, cy, R, H1 }) {
  // ひとりでにかき混ぜる、金のおたま
  {
    const an = time * 0.9 + seed;
    const tip = P.ground(cx + Math.cos(an) * R * 0.42, cy + Math.sin(an) * R * 0.42, H1 - 2);
    const top = P.ground(cx + Math.cos(an) * R * 0.78, cy + Math.sin(an) * R * 0.78, H1 + 36);
    g.strokeStyle = '#8a6420';
    g.lineWidth = Math.max(2, 3.6 * tip.s);
    g.beginPath(); g.moveTo(tip.x, tip.y); g.lineTo(top.x, top.y); g.stroke();
    g.strokeStyle = '#ffd36b';
    g.lineWidth = Math.max(1, 1.6 * tip.s);
    g.beginPath(); g.moveTo(tip.x, tip.y); g.lineTo(top.x, top.y); g.stroke();
    heart(g, top.x, top.y - 2 * top.s, 4.5 * top.s, '#ff4fa3');
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.beginPath(); g.ellipse(tip.x, tip.y, 6 * tip.s, 2.4 * tip.s, 0, 0, TAU); g.fill();
  }
}

/** 立ちのぼる湯気 */
function drawSteam({ g, P, time, seed, TAU, cx, cy, H1 }) {
  // 立ちのぼる湯気と、ハートの泡
  for (let k = 0; k < 7; k++) {
    const ph = (time * 0.3 + k / 7 + hashRoom(seed, k, 2)) % 1;
    const q = P.ground(cx + Math.sin(time * 1.2 + k * 2.3 + seed) * 12, cy, H1 + 6 + ph * 95);
    const a = Math.sin(ph * Math.PI);
    g.fillStyle = `rgba(200,150,255,${0.26 * a})`;
    g.beginPath(); g.ellipse(q.x, q.y, (9 + ph * 14) * q.s, (6 + ph * 8) * q.s, 0, 0, TAU); g.fill();
    if (k % 2 === 0) heart(g, q.x, q.y, (3.5 + ph * 2.5) * q.s, `rgba(255,111,174,${0.85 * a})`);
  }
}

/** 足もとの薬瓶 */
function drawBottles({ g, P, TAU, cx, cy, R }) {
  // 足もとの薬瓶（三本）
  const bottle = (bx, by, col) => {
    const q = P.ground(bx, by, 0);
    const s = q.s;
    g.fillStyle = 'rgba(20,8,14,0.3)';
    g.beginPath(); g.ellipse(q.x, q.y, 6 * s, 2.4 * s, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath(); g.arc(q.x, q.y - 5.5 * s, 5.5 * s, 0, TAU); g.fill();
    g.fillStyle = col;
    g.beginPath(); g.arc(q.x, q.y - 4.5 * s, 4.5 * s, 0, Math.PI); g.fill();
    g.fillRect(q.x - 4.5 * s, q.y - 6 * s, 9 * s, 1.6 * s);
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.fillRect(q.x - 1.6 * s, q.y - 14 * s, 3.2 * s, 4.5 * s);
    heart(g, q.x, q.y - 15.5 * s, 2.6 * s, '#ffd36b');
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.beginPath(); g.arc(q.x - 2 * s, q.y - 7.5 * s, 1.2 * s, 0, TAU); g.fill();
  };
  bottle(cx - R * 1.15, cy + R * 1.2, 'rgba(255,79,163,0.9)');
  bottle(cx + R * 1.3, cy + R * 1.05, 'rgba(155,107,255,0.9)');
  bottle(cx - R * 1.55, cy + R * 0.1, 'rgba(255,211,107,0.9)');
}

export function drawCauldronPersp(g, P, x0, y0, T, time, seed = 0, { alpha = 1, dim = false } = {}) {
  const TAU = Math.PI * 2;
  const cx = x0 + T / 2;
  const cy = y0 + T / 2 + 2;
  const R = T * 0.46;
  const H0 = 12;
  const H1 = CAULDRON_H;
  g.save();
  g.globalAlpha *= alpha;
  if (dim) g = dimPen(g);
  drawMagicRing({ g, P, time, TAU, cx, cy, R });
  drawFeet({ g, P, TAU, cx, cy, R, H0 });
  drawFire({ g, P, time, seed, cx, cy });
  // ---- 胴：丸くふくらんだ紫の釜 ----
  const b = P.ground(cx, cy, H0);
  const m = P.ground(cx, cy, (H0 + H1) * 0.5);
  const t = P.ground(cx, cy, H1);
  const rb = R * 0.72;
  const rm = R * 1.1;
  const body = g.createLinearGradient(m.x - rm * m.s, 0, m.x + rm * m.s, 0);
  body.addColorStop(0, '#6a4a8a');
  body.addColorStop(0.32, '#4a3568');
  body.addColorStop(1, '#22182e');
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(t.x - R * t.s, t.y);
  g.quadraticCurveTo(m.x - rm * m.s * 1.05, m.y, b.x - rb * b.s, b.y);
  g.ellipse(b.x, b.y, rb * b.s, rb * 0.42 * b.s, 0, Math.PI, 0, true);
  g.quadraticCurveTo(m.x + rm * m.s * 1.05, m.y, t.x + R * t.s, t.y);
  g.closePath(); g.fill();
  g.strokeStyle = 'rgba(210,160,255,0.6)';
  g.lineWidth = Math.max(1, 1.5 * m.s);
  g.stroke();
  // 火の照り返しと、つや
  g.fillStyle = 'rgba(255,120,170,0.25)';
  g.beginPath(); g.ellipse(b.x, b.y - 2 * b.s, rb * b.s, rb * 0.3 * b.s, 0, 0, TAU); g.fill();
  g.fillStyle = 'rgba(230,210,255,0.28)';
  g.beginPath(); g.ellipse(m.x - R * 0.55 * m.s, m.y - 3 * m.s, 3.5 * m.s, 9 * m.s, 0.2, 0, TAU); g.fill();
  // 金の帯と宝石（いちばんふくらんだ所）
  const bandY = m.y + 2 * m.s;
  const bw = rm * m.s * 1.02;
  g.strokeStyle = '#e8b84f';
  g.lineWidth = Math.max(2, 3.2 * m.s);
  g.beginPath(); g.ellipse(m.x, bandY, bw, bw * 0.3, 0, 0.02 * Math.PI, 0.98 * Math.PI); g.stroke();
  g.strokeStyle = 'rgba(255,240,190,0.7)';
  g.lineWidth = Math.max(1, 1 * m.s);
  g.beginPath(); g.ellipse(m.x, bandY - 1.4 * m.s, bw, bw * 0.3, 0, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();
  for (let i = 0; i < 7; i++) {
    const an = 0.12 * Math.PI + (i / 6) * 0.76 * Math.PI;
    const gx = m.x + Math.cos(an) * bw;
    const gy = bandY + Math.sin(an) * bw * 0.3;
    if (i % 2) heart(g, gx, gy, 2.6 * m.s, '#ff4fa3');
    else { g.fillStyle = '#c9a6ff'; g.beginPath(); g.arc(gx, gy, 2.2 * m.s, 0, TAU); g.fill(); }
  }
  // ハートの取っ手（左右）
  for (const dir of [-1, 1]) {
    const q = P.ground(cx + dir * R * 1.12, cy, H1 - 14);
    g.strokeStyle = '#e8b84f';
    g.lineWidth = Math.max(1.5, 2.4 * q.s);
    const sz = 7 * q.s;
    g.beginPath();
    g.moveTo(q.x, q.y + sz * 0.9);
    g.bezierCurveTo(q.x - sz * 1.3, q.y - sz * 0.1, q.x - sz * 0.6, q.y - sz * 1.1, q.x, q.y - sz * 0.35);
    g.bezierCurveTo(q.x + sz * 0.6, q.y - sz * 1.1, q.x + sz * 1.3, q.y - sz * 0.1, q.x, q.y + sz * 0.9);
    g.stroke();
  }
  // 金の縁
  const rimG = g.createLinearGradient(t.x - (R + 3) * t.s, 0, t.x + (R + 3) * t.s, 0);
  rimG.addColorStop(0, '#a07828');
  rimG.addColorStop(0.4, '#ffe08a');
  rimG.addColorStop(1, '#8a6420');
  g.fillStyle = rimG;
  g.beginPath(); g.ellipse(t.x, t.y, (R + 3.5) * t.s, (R + 3.5) * 0.42 * t.s, 0, 0, TAU); g.fill();
  drawBrew({ g, time, seed, TAU, R, t });
  drawLadle({ g, P, time, seed, TAU, cx, cy, R, H1 });
  drawSteam({ g, P, time, seed, TAU, cx, cy, H1 });
  drawBottles({ g, P, TAU, cx, cy, R });
  g.restore();
}
