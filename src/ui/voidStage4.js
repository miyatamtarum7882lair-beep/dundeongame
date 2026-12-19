// File: src/ui/voidStage4.js
// ステージ 4（夢見の屋敷）のマップの作りこみ（2026-12-10）
//   部屋と部屋のあいだ・屋敷の外（ui/voidScenery.js のテーマ m_manor）：屋敷の屋根の上を見下ろす
//   上面は、いちばん近い部屋の種類で変わる（部屋ごとの屋根）：
//     ふつう（客室・ホール・食堂・肖像画の回廊・寮）：桃紫のスレート瓦と金の棟
//     庭園：生け垣の天辺と花壇／温室：ガラスの屋根（中に緑）
//     大浴場：青い瓦と湯気の出る天窓／書庫・研究室：暗い瓦と紫の天窓
//     狐の社：檜皮葺と朱の棟／礼拝堂・音楽室：ステンドグラスの丸窓
//     厨房・洗濯場：レンガと煙突／舞踏室：金の骨のガラスの丸屋根／時計塔：緑青の銅板と歯車／お仕置き部屋：鉄板とびょう
//   飾りも部屋ごと：煙突（煙）・ハートの風見・灯る屋根窓・温室の鉢・狐の石像（狐火）・鐘・時計の文字盤・物干し・湯気・魔女の釜（紫の煙）
import { registerVoidTheme, registerVoidPicker, voidArt, heartPath, glowDot } from './voidScenery.js';
import { tileHash } from './mapRealism.js';
import { glQuad } from './glScene.js';
import { MANSION_ROOMS } from '../data/mansionRooms.js';

const N = 8;

// ---------------- いちばん近い部屋の種類 ----------------
const nearCache = new WeakMap();
let CUR = null;
/** 今の階の屋敷の部屋（exploration.mansion。描く前に dungeonView から） */
export function setManorRooms(m) { CUR = m ?? null; }
const roomsOf = (map) => map.mansion ?? CUR;
function nearKindMap(map) {
  const M = roomsOf(map);
  if (!M?.kindMap) return null;
  let e = nearCache.get(M);
  if (e) return e;
  const { w, h } = map;
  e = new Uint8Array(w * h);
  const q = [];
  for (let i = 0; i < w * h; i++) if (M.kindMap[i]) { e[i] = M.kindMap[i]; q.push(i); }
  for (let qi = 0; qi < q.length; qi++) {
    const i = q[qi], x = i % w, y = (i - x) / w;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      const j = yy * w + xx;
      if (!e[j]) { e[j] = e[i]; q.push(j); }
    }
  }
  nearCache.set(M, e);
  return e;
}
/** そのマスの屋根の種類（部屋の id か 'corridor'） */
export function manorRoofKind(map, x, y) {
  const e = nearKindMap(map);
  const theme = roomsOf(map)?.theme ?? null;
  if (!e) return theme ?? 'corridor';
  const cx = Math.max(0, Math.min(map.w - 1, x)), cy = Math.max(0, Math.min(map.h - 1, y));
  const k = e[cy * map.w + cx];
  return k ? MANSION_ROOMS[k - 1]?.id ?? 'corridor' : theme ?? 'corridor';
}
const FAMILY = {
  hall: 'slate', guest: 'slate', dining: 'slate', portrait: 'slate', dorm: 'slate', corridor: 'slate',
  garden: 'hedge', greenhouse: 'glass', bath: 'bath', library: 'dark', lab: 'dark', shrine: 'shrine',
  chapel: 'rose', music: 'rose', kitchen: 'brick', laundry: 'brick', ballroom: 'dome', clock: 'copper', punish: 'iron'
};
const famAt = (map, x, y) => FAMILY[manorRoofKind(map, x, y)] ?? 'slate';

// ---------------- 上面 ----------------
function shingles(g, T, v, base, hi, lo, rows = 5) {
  g.fillStyle = base; g.fillRect(0, 0, T, T);
  const rh = T / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (T / 8);
    for (let k = -1; k < 5; k++) {
      const x = k * (T / 4) + off, y = r * rh;
      const t = tileHash(v * 7 + k, r, 7101);
      g.fillStyle = t < 0.3 ? hi : t > 0.85 ? lo : base;
      g.beginPath(); g.moveTo(x + 1, y); g.lineTo(x + T / 4 - 1, y); g.lineTo(x + T / 4 - 1, y + rh - 3); g.quadraticCurveTo(x + T / 8, y + rh + 1, x + 1, y + rh - 3); g.closePath(); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x + 1, y + rh - 2, T / 4 - 2, 1.5);
    }
  }
}
function capOf(fam, v, T) {
  return voidArt(`m4cap:${fam}:${v}:${T}`, T, T, (g) => {
    switch (fam) {
      case 'slate':
        shingles(g, T, v, '#4a3352', '#5d4266', '#2e1f36');
        if (v % 3 === 0) { g.fillStyle = '#c9a24a'; g.fillRect(0, T / 2 - 2, T, 4); g.fillStyle = '#ffe6a0'; g.fillRect(0, T / 2 - 2, T, 1); for (let k = 4; k < T; k += 12) { heartPath(g, k, T / 2 - 4, 2.4); g.fillStyle = '#c9a24a'; g.fill(); } }
        break;
      case 'hedge': {
        g.fillStyle = '#244a26'; g.fillRect(0, 0, T, T);
        for (let k = 0; k < 26; k++) { const t1 = tileHash(v, k, 7111), t2 = tileHash(v, k, 7112); g.fillStyle = k % 3 ? '#3a7a3a' : '#4f9a48'; g.beginPath(); g.arc(t1 * T, t2 * T, 4 + (k % 4), 0, Math.PI * 2); g.fill(); }
        if (v % 2 === 0) for (let k = 0; k < 7; k++) { g.fillStyle = ['#ff8cc8', '#ffd6ec', '#ff4fa3'][k % 3]; g.beginPath(); g.arc(tileHash(v, k, 7113) * T, tileHash(v, k, 7114) * T, 2, 0, Math.PI * 2); g.fill(); }
        break;
      }
      case 'glass': {
        g.fillStyle = '#1e3a2a'; g.fillRect(0, 0, T, T);
        for (let k = 0; k < 8; k++) { g.fillStyle = 'rgba(90,170,90,0.6)'; g.beginPath(); g.arc(tileHash(v, k, 7121) * T, tileHash(v, k, 7122) * T, 5, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = 'rgba(200,240,255,0.18)'; g.fillRect(0, 0, T, T);
        g.strokeStyle = '#e8e4d8'; g.lineWidth = 1.6;
        for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(k * T / 4, 0); g.lineTo(k * T / 4, T); g.stroke(); }
        g.beginPath(); g.moveTo(0, T / 2); g.lineTo(T, T / 2); g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.moveTo(2, 2); g.lineTo(10, 2); g.lineTo(2, 12); g.fill();
        break;
      }
      case 'bath':
        shingles(g, T, v, '#355a72', '#4a7894', '#20384a');
        if (v % 3 === 0) { g.fillStyle = '#c8dce8'; g.fillRect(T / 2 - 11, T / 2 - 9, 22, 18); g.fillStyle = '#6fb8d8'; g.fillRect(T / 2 - 9, T / 2 - 7, 18, 14); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(T / 2 - 9, T / 2 - 7, 18, 3); }
        break;
      case 'dark':
        shingles(g, T, v, '#2a2236', '#3a3048', '#16101e');
        if (v % 3 === 0) { g.fillStyle = '#4a3a5a'; g.fillRect(T / 2 - 10, T / 2 - 10, 20, 20); g.fillStyle = '#9b6bff'; g.fillRect(T / 2 - 8, T / 2 - 8, 16, 16); g.strokeStyle = '#2a2236'; g.beginPath(); g.moveTo(T / 2, T / 2 - 8); g.lineTo(T / 2, T / 2 + 8); g.moveTo(T / 2 - 8, T / 2); g.lineTo(T / 2 + 8, T / 2); g.stroke(); }
        break;
      case 'shrine': {
        g.fillStyle = '#5a3a2a'; g.fillRect(0, 0, T, T);
        for (let y = 0; y < T; y += 3) { g.fillStyle = (y / 3 + v) % 2 ? '#6a4632' : '#52341f'; g.fillRect(0, y, T, 2); }
        if (v % 2 === 0) { g.fillStyle = '#c23b3b'; g.fillRect(0, T / 2 - 3, T, 6); g.fillStyle = '#ffd36b'; g.fillRect(T / 2 - 2, T / 2 - 3, 4, 6); }
        break;
      }
      case 'rose': {
        shingles(g, T, v, '#3e3a52', '#504a68', '#26223a');
        if (v % 3 === 0) {
          const c = T / 2;
          g.fillStyle = '#2a2236'; g.beginPath(); g.arc(c, c, 14, 0, Math.PI * 2); g.fill();
          const cols = ['#ff4fa3', '#7f9cff', '#ffd36b', '#b46bff'];
          for (let k = 0; k < 8; k++) { g.fillStyle = cols[k % 4]; g.beginPath(); g.moveTo(c, c); g.arc(c, c, 12, (k / 8) * Math.PI * 2, ((k + 1) / 8) * Math.PI * 2); g.closePath(); g.fill(); }
          g.strokeStyle = '#2a2236'; g.lineWidth = 1.2; for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a) * 12, c + Math.sin(a) * 12); g.stroke(); }
          g.fillStyle = '#ff9ad0'; heartPath(g, c, c, 4); g.fill();
        }
        break;
      }
      case 'brick': {
        g.fillStyle = '#5a2e26'; g.fillRect(0, 0, T, T);
        for (let r = 0; r < 8; r++) for (let k = -1; k < 4; k++) { const x = k * 16 + (r % 2) * 8, y = r * (T / 8); g.fillStyle = tileHash(k + v, r, 7131) < 0.3 ? '#7a3e30' : '#6a3428'; g.fillRect(x + 1, y + 1, 14, T / 8 - 2); }
        break;
      }
      case 'dome': {
        const gr = g.createRadialGradient(T / 2, T / 2, 2, T / 2, T / 2, T * 0.7);
        gr.addColorStop(0, '#ffe6b0'); gr.addColorStop(0.5, '#a87a3a'); gr.addColorStop(1, '#4a3420');
        g.fillStyle = gr; g.fillRect(0, 0, T, T);
        g.strokeStyle = '#ffd36b'; g.lineWidth = 1.4;
        for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo((k / 5) * T, 0); g.quadraticCurveTo(T / 2, T / 2, (k / 5) * T, T); g.stroke(); }
        g.fillStyle = 'rgba(255,240,200,0.25)'; g.fillRect(0, 0, T, T);
        break;
      }
      case 'copper': {
        g.fillStyle = '#3f7a6a'; g.fillRect(0, 0, T, T);
        for (let k = 0; k <= 4; k++) { g.fillStyle = '#2f5e52'; g.fillRect(k * (T / 4) - 1, 0, 2, T); }
        for (let k = 0; k < 10; k++) { g.fillStyle = 'rgba(140,220,190,0.35)'; g.fillRect(tileHash(v, k, 7141) * T, tileHash(v, k, 7142) * T, 3, 2); }
        if (v % 3 === 0) {   // 歯車
          const c = T / 2;
          g.fillStyle = '#c9a24a';
          for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; g.fillRect(c + Math.cos(a) * 11 - 2, c + Math.sin(a) * 11 - 2, 4, 4); }
          g.beginPath(); g.arc(c, c, 10, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#3f7a6a'; g.beginPath(); g.arc(c, c, 4, 0, Math.PI * 2); g.fill();
        }
        break;
      }
      case 'iron': {
        g.fillStyle = '#2a2230'; g.fillRect(0, 0, T, T);
        g.strokeStyle = '#18121e'; g.lineWidth = 1.4; g.strokeRect(1, 1, T / 2 - 1, T - 2); g.strokeRect(T / 2, 1, T / 2 - 1, T - 2);
        g.fillStyle = '#5a4a64'; for (const [x, y] of [[4, 4], [T / 2 - 4, 4], [4, T - 4], [T / 2 - 4, T - 4], [T / 2 + 4, 4], [T - 4, 4], [T / 2 + 4, T - 4], [T - 4, T - 4]]) { g.beginPath(); g.arc(x, y, 1.6, 0, Math.PI * 2); g.fill(); }
        if (v % 3 === 0) { g.strokeStyle = 'rgba(255,79,163,0.55)'; g.lineWidth = 1.5; heartPath(g, T / 2, T / 2, 8); g.stroke(); }
        break;
      }
    }
  }, 1);
}
function capManor(x, y, T, map) {
  const fam = map ? famAt(map, x, y) : 'slate';
  const v = Math.floor(tileHash(x, y, 7001) * N);
  return capOf(fam, v, T);
}

// ---------------- 飾り ----------------
const art = (k, w, h, f) => voidArt(k, w, h, f);
const chimneySpr = (v) => art(`m4chim:${v}`, 26, 56, (g) => {
  g.fillStyle = v ? '#6a3428' : '#5a4a64'; g.fillRect(6, 12, 14, 44);
  g.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 16; y < 56; y += 6) g.fillRect(6, y, 14, 1);
  g.fillStyle = '#2a1a22'; g.fillRect(4, 8, 18, 5);
  g.fillStyle = '#c9a24a'; g.fillRect(4, 8, 18, 1);
});
const vaneSpr = () => art('m4vane', 30, 70, (g) => {
  g.fillStyle = '#c9a24a'; g.fillRect(14, 20, 2, 50);
  g.fillRect(4, 34, 22, 1.5); g.fillRect(14.5 - 0.75, 26, 1.5, 16);
  g.font = 'bold 6px sans-serif'; g.fillText('N', 13, 25);
  g.fillStyle = '#ff6fb5'; heartPath(g, 15, 12, 7); g.fill();
  g.fillStyle = '#ffe6a0'; g.beginPath(); g.arc(15, 46, 3, 0, Math.PI * 2); g.fill();
});
const dormerSpr = (v) => art(`m4dorm:${v}`, 40, 44, (g) => {
  g.fillStyle = '#3a2840'; g.fillRect(6, 16, 28, 26);
  g.fillStyle = '#2a1a30'; g.beginPath(); g.moveTo(2, 18); g.lineTo(20, 2); g.lineTo(38, 18); g.closePath(); g.fill();
  g.fillStyle = '#c9a24a'; g.fillRect(2, 17, 36, 1.5);
  g.fillStyle = v ? '#ffb0d8' : '#ffd6a0'; g.fillRect(12, 22, 16, 16);
  g.fillStyle = '#3a2840'; g.fillRect(19, 22, 2, 16); g.fillRect(12, 29, 16, 2);
  if (v) { g.fillStyle = 'rgba(60,20,50,0.7)'; g.beginPath(); g.ellipse(24, 33, 3, 5, 0, 0, Math.PI * 2); g.fill(); }   // 窓の人影
});
const potSpr = () => art('m4pot', 30, 40, (g) => {
  g.fillStyle = '#a85a3a'; g.beginPath(); g.moveTo(6, 26); g.lineTo(24, 26); g.lineTo(21, 40); g.lineTo(9, 40); g.closePath(); g.fill();
  g.fillStyle = '#3a8a3e'; for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(15 + (k - 2.5) * 3, 16 + (k % 2) * 4, 3, 9, (k - 2.5) * 0.3, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#ff6fb5'; for (const [x, y] of [[10, 10], [19, 8], [15, 4]]) { heartPath(g, x, y, 2.4); g.fill(); }
});
const foxSpr = () => art('m4fox', 30, 46, (g) => {
  g.fillStyle = '#7a7268'; g.fillRect(5, 36, 20, 10);
  g.fillStyle = '#d8d0c4'; g.beginPath(); g.ellipse(15, 28, 7, 9, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(15, 16, 6, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(10, 13); g.lineTo(11, 5); g.lineTo(14, 11); g.fill(); g.beginPath(); g.moveTo(20, 13); g.lineTo(19, 5); g.lineTo(16, 11); g.fill();
  g.beginPath(); g.ellipse(23, 28, 4, 9, 0.5, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#c23b3b'; g.fillRect(10, 21, 10, 3);
});
const bellSpr = () => art('m4bell', 36, 60, (g) => {
  g.fillStyle = '#4f4a5e'; g.fillRect(4, 18, 4, 42); g.fillRect(28, 18, 4, 42);
  g.fillStyle = '#3a3448'; g.beginPath(); g.moveTo(0, 20); g.lineTo(18, 2); g.lineTo(36, 20); g.closePath(); g.fill();
  g.fillStyle = '#ffe6a0'; g.beginPath(); g.moveTo(18, 22); g.quadraticCurveTo(10, 24, 9, 40); g.lineTo(27, 40); g.quadraticCurveTo(26, 24, 18, 22); g.fill();
  g.fillStyle = '#c9a24a'; g.fillRect(8, 39, 20, 2);
});
const clockSpr = () => art('m4clock', 40, 56, (g) => {
  g.fillStyle = '#2f5e52'; g.fillRect(6, 14, 28, 42);
  g.fillStyle = '#3f7a6a'; g.beginPath(); g.moveTo(2, 16); g.lineTo(20, 0); g.lineTo(38, 16); g.closePath(); g.fill();
  g.fillStyle = '#f4eee0'; g.beginPath(); g.arc(20, 30, 10, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#c9a24a'; g.lineWidth = 1.6; g.beginPath(); g.arc(20, 30, 10, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#2a2230'; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.fillRect(20 + Math.cos(a) * 8 - 0.5, 30 + Math.sin(a) * 8 - 0.5, 1, 1); }
});
const CLOCK_HAND_RGB = [0x2a / 255, 0x22 / 255, 0x30 / 255];
/** 時計の針 2 本（長い針・短い針）：[角度, 長さ] */
const clockHandLines = (time) => { const t = time * 0.4; return [[t, 7], [t / 12, 4.5]]; };
const clockHands = (c) => {   // 時計の針（動く）
  const { g, gl, left, top, s, a } = c;
  const cx = left + 20 * s, cy = top + 30 * s;
  const lw = Math.max(1, 1.2 * s);
  if (gl) {
    // 2026-12-19：GPU にためる（細い四角 2 枚）。前は 2D の線で、時計 1 つごとに、ためた面を画面いっぱいに貼っていた（時計の間で 1 コマ 3〜4 回）
    const col = [...CLOCK_HAND_RGB, a];
    for (const [ang, len] of clockHandLines(c.time)) {
      const dx = Math.cos(ang), dy = Math.sin(ang);
      const nx = -dy * lw / 2, ny = dx * lw / 2;
      const ex = cx + dx * len * s, ey = cy + dy * len * s;
      glQuad(null, { x: cx + nx, y: cy + ny }, { x: ex + nx, y: ey + ny }, { x: ex - nx, y: ey - ny }, { x: cx - nx, y: cy - ny }, 0, 0, 0, 0, col);
    }
    return;
  }
  g.save(); g.globalAlpha *= a; g.strokeStyle = '#2a2230'; g.lineWidth = lw;
  for (const [ang, len] of clockHandLines(c.time)) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(ang) * len * s, cy + Math.sin(ang) * len * s); g.stroke(); }
  g.restore();
};
const lineSpr = (v) => art(`m4line:${v}`, 64, 40, (g) => {
  g.fillStyle = '#5a4a3a'; g.fillRect(2, 6, 3, 34); g.fillRect(59, 6, 3, 34);
  g.strokeStyle = '#d8d0c4'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(4, 8); g.quadraticCurveTo(32, 14, 60, 8); g.stroke();
  for (let k = 0; k < 4; k++) {
    const x = 9 + k * 13, y = 10 + Math.sin(((k + 0.5) / 4) * Math.PI) * 3;
    g.fillStyle = (k + v) % 2 ? '#ffffff' : '#ffd6ec';
    if (k % 2) { g.fillRect(x, y, 10, 18); g.fillStyle = '#ff8cc8'; g.fillRect(x, y + 14, 10, 2); }   // シーツ
    else { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 10, y); g.lineTo(x + 11, y + 12); g.lineTo(x - 1, y + 12); g.closePath(); g.fill(); g.fillStyle = '#2a2230'; g.fillRect(x + 2, y, 6, 3); }   // エプロン
  }
});
const cauldronSpr = () => art('m4caul', 36, 36, (g) => {
  g.fillStyle = '#1a1620'; g.beginPath(); g.ellipse(18, 24, 14, 10, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2a2430'; g.fillRect(6, 32, 3, 4); g.fillRect(27, 32, 3, 4);
  g.fillStyle = '#b46bff'; g.beginPath(); g.ellipse(18, 17, 12, 4, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#e0c8ff'; g.beginPath(); g.arc(14, 16, 2, 0, Math.PI * 2); g.fill();
});
const urnSpr = () => art('m4urn', 30, 46, (g) => {
  g.fillStyle = '#d8d0c4'; g.fillRect(9, 36, 12, 10); g.beginPath(); g.moveTo(5, 18); g.quadraticCurveTo(15, 44, 25, 18); g.closePath(); g.fill();
  g.fillStyle = '#c9a24a'; g.fillRect(5, 17, 20, 2);
  g.fillStyle = '#ff4fa3'; for (const [x, y] of [[9, 12], [15, 8], [21, 12], [12, 15], [18, 15]]) { g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#2f6a2c'; g.fillRect(6, 15, 4, 2); g.fillRect(20, 15, 4, 2);
});

const smoke = (fx, fy, rgb = '210,200,220', a0 = 0.26) => (c) => {
  for (let k = 0; k < 3; k++) {
    const life = 4;
    const u = ((c.time + k * 1.33 + (c.seed % 5) * 0.4) % life) / life;
    glowDot(c, c.left + (fx + u * 8) * c.s, c.top + (fy - u * 40) * c.s, (5 + u * 12) * c.s, rgb, Math.sin(u * Math.PI) * a0 * c.a);
  }
};
const glow = (fx, fy, r, rgb, base = 0.45) => (c) => {
  const k = 0.75 + 0.25 * Math.sin(c.time * 2 + c.seed);
  glowDot(c, c.left + fx * c.s, c.top + fy * c.s, r * c.s, rgb, base * k * c.a);
};
const fam = (...fs) => (map, x, y) => fs.includes(famAt(map, x, y));

registerVoidTheme('m_manor', {
  R: 4, cap: capManor,
  props: [
    { salt: 7201, rate: 0.05, need: fam('slate', 'brick', 'bath', 'dark'), sprite: chimneySpr, variants: 2, w: 26, h: 56, anim: smoke(13, 6) },
    { salt: 7202, rate: 0.035, need: fam('slate', 'dome', 'rose'), sprite: vaneSpr, variants: 1, w: 30, h: 70, anim: glow(15, 12, 12, '255,111,181', 0.35) },
    { salt: 7203, rate: 0.06, need: fam('slate', 'dark', 'bath'), sprite: dormerSpr, variants: 2, w: 40, h: 44, light: { col: '255,180,210', i: 0.45, r: 1.1, h: 20 }, anim: glow(20, 30, 16, '255,190,220', 0.4) },
    { salt: 7204, rate: 0.09, need: fam('glass', 'hedge'), sprite: potSpr, variants: 1, w: 30, h: 40 },
    { salt: 7205, rate: 0.07, need: fam('hedge'), sprite: urnSpr, variants: 1, w: 30, h: 46 },
    { salt: 7206, rate: 0.07, need: fam('shrine'), sprite: foxSpr, variants: 1, w: 30, h: 46, light: { col: '150,200,255', i: 0.5, r: 1.1, h: 46 }, anim: (c) => { const t = c.time * 1.5 + c.seed; glowDot(c, c.left + (15 + Math.cos(t) * 12) * c.s, c.top + (6 + Math.sin(t * 1.3) * 4) * c.s, 8 * c.s, '140,190,255', 0.6 * c.a); } },
    { salt: 7207, rate: 0.05, need: fam('rose'), sprite: bellSpr, variants: 1, w: 36, h: 60, anim: glow(18, 32, 14, '255,230,160', 0.25) },
    { salt: 7208, rate: 0.06, need: fam('copper'), sprite: clockSpr, variants: 1, w: 40, h: 56, anim: clockHands },
    { salt: 7209, rate: 0.08, need: fam('brick'), sprite: lineSpr, variants: 2, w: 64, h: 40 },
    { salt: 7210, rate: 0.06, need: (map, x, y) => manorRoofKind(map, x, y) === 'lab', sprite: cauldronSpr, variants: 1, w: 36, h: 36, light: { col: '180,107,255', i: 0.55, r: 1.2, h: 20 }, anim: smoke(18, 12, '180,120,255', 0.35) },
    { salt: 7211, rate: 0.05, need: fam('bath'), sprite: () => art('m4vent', 1, 1, () => {}), variants: 1, w: 1, h: 1, anim: smoke(0, 0, '230,240,255', 0.3) }
  ]
});
registerVoidPicker('mansion', () => 'm_manor');
