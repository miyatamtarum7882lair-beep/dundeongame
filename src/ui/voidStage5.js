// File: src/ui/voidStage5.js
// ステージ 5（淫魔城）のマップの作りこみ（2026-12-10）
//   部屋と部屋のあいだ・城の外（ui/voidScenery.js のテーマ b_castle）：城の屋根と城壁の上を見下ろす
//   上面は、いちばん近い部屋の種類で変わる（地図・部屋ごと）：
//     城門前の庭：生け垣の天辺と薔薇／城門・謁見・宴・魔鏡：黒い石の胸壁（狭間）／寝室・衣装室・嬌声の寝所：深紅の瓦と金のハート
//     浴場：青い瓦と湯気／宝物庫：金箔の屋根／地下牢：鉄格子と鎖／魔香の間：紫の瓦と香の煙
//     教室：黒板色の瓦と星の天窓／礼拝堂：ステンドグラス／肉の回廊・胎内：脈打つ肉の膜／搾りの間：白い槽と桃色の管
//   飾り：尖塔（桃色の円錐の屋根とハートの旗）・垂れ幕・翼のハートの像・ハートの灯籠・香炉（煙）・金貨の山・鎖の檻・脈打つ肉のこぶ・乳白の槽・薔薇のアーチ
import { registerVoidTheme, registerVoidPicker, voidArt, heartPath, glowDot } from './voidScenery.js';
import { tileHash } from './mapRealism.js';
import { CASTLE_ROOMS } from '../data/castleRooms.js';

const N = 8;
let CUR = null;
/** 今の階の城の部屋（exploration.brothel.castle。描く前に dungeonView から） */
export function setCastleRooms(c) { CUR = c ?? null; }

const nearCache = new WeakMap();
function nearKindMap(map) {
  const C = CUR;
  if (!C?.kindMap || C.kindMap.length !== map.w * map.h) return null;
  let e = nearCache.get(C);
  if (e) return e;
  const { w, h } = map;
  e = new Uint8Array(w * h);
  const q = [];
  for (let i = 0; i < w * h; i++) if (C.kindMap[i]) { e[i] = C.kindMap[i]; q.push(i); }
  for (let qi = 0; qi < q.length; qi++) {
    const i = q[qi], x = i % w, y = (i - x) / w;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      const j = yy * w + xx;
      if (!e[j]) { e[j] = e[i]; q.push(j); }
    }
  }
  nearCache.set(C, e);
  return e;
}
/** そのマスの屋根の部屋の種類 */
export function castleRoofKind(map, x, y) {
  const corr = CUR?.corridor ?? CUR?.theme ?? 'gate';
  const e = nearKindMap(map);
  if (!e) return corr;
  const cx = Math.max(0, Math.min(map.w - 1, x)), cy = Math.max(0, Math.min(map.h - 1, y));
  const k = e[cy * map.w + cx];
  return k ? CASTLE_ROOMS[k - 1]?.id ?? corr : corr;
}
const FAMILY = {
  garden: 'hedge', gate: 'keep', audience: 'keep', banquet: 'keep', mirror: 'keep',
  bedchamber: 'velvet', wardrobe: 'velvet', moan: 'velvet', bath: 'bath', treasury: 'gold', dungeon: 'cell',
  incense: 'incense', classroom: 'board', chapel: 'glass', flesh: 'flesh', womb: 'flesh', milking: 'tank'
};
const famAt = (map, x, y) => FAMILY[castleRoofKind(map, x, y)] ?? 'keep';

// ---------------- 上面 ----------------
function tiles(g, T, v, base, hi, lo, salt) {
  g.fillStyle = base; g.fillRect(0, 0, T, T);
  const rows = 5, rh = T / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (T / 8);
    for (let k = -1; k < 5; k++) {
      const x = k * (T / 4) + off, y = r * rh;
      const t = tileHash(v * 7 + k, r, salt);
      g.fillStyle = t < 0.3 ? hi : t > 0.85 ? lo : base;
      g.beginPath(); g.moveTo(x + 1, y); g.lineTo(x + T / 4 - 1, y); g.lineTo(x + T / 4 - 1, y + rh - 3); g.quadraticCurveTo(x + T / 8, y + rh + 1, x + 1, y + rh - 3); g.closePath(); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.32)'; g.fillRect(x + 1, y + rh - 2, T / 4 - 2, 1.5);
    }
  }
}
function capOf(fam, v, T) {
  return voidArt(`b5cap:${fam}:${v}:${T}`, T, T, (g) => {
    const c = T / 2;
    switch (fam) {
      case 'hedge':
        g.fillStyle = '#122814'; g.fillRect(0, 0, T, T);   // 2026-12-31：芝より暗く
        for (let k = 0; k < 26; k++) { g.fillStyle = k % 3 ? '#1c401d' : '#265325'; g.beginPath(); g.arc(tileHash(v, k, 8111) * T, tileHash(v, k, 8112) * T, 4 + (k % 4), 0, Math.PI * 2); g.fill(); }
        for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#a3365c' : '#ad6e8f'; g.beginPath(); g.arc(tileHash(v, k, 8113) * T, tileHash(v, k, 8114) * T, 2.4, 0, Math.PI * 2); g.fill(); }
        break;
      case 'keep': {
        g.fillStyle = '#2a2230'; g.fillRect(0, 0, T, T);
        for (let r = 0; r < 4; r++) for (let k = -1; k < 3; k++) { const x = k * 32 + (r % 2) * 16, y = r * (T / 4); g.fillStyle = tileHash(k + v, r, 8121) < 0.3 ? '#3a3044' : '#322a3a'; g.fillRect(x + 1, y + 1, 30, T / 4 - 2); }
        if (v % 3 === 0) {   // 胸壁の狭間（凹凸）
          for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#1a141e' : '#4a3e54'; g.fillRect(k * (T / 4), 0, T / 4, 8); }
        }
        if (v % 4 === 1) { g.strokeStyle = 'rgba(255,111,174,0.5)'; g.lineWidth = 1.4; heartPath(g, c, c, 7); g.stroke(); }
        break;
      }
      case 'velvet':
        tiles(g, T, v, '#6a1838', '#8a2448', '#3a0c20', 8131);
        if (v % 3 === 0) { g.fillStyle = '#ffd36b'; heartPath(g, c, c, 6); g.fill(); g.fillStyle = '#c9a24a'; g.fillRect(0, c - 1, T, 2); }
        break;
      case 'bath':
        tiles(g, T, v, '#34507a', '#4a6c98', '#1e3050', 8141);
        if (v % 3 === 0) { g.fillStyle = '#c8dce8'; g.beginPath(); g.arc(c, c, 11, 0, Math.PI * 2); g.fill(); g.fillStyle = '#6fb8d8'; g.beginPath(); g.arc(c, c, 8, 0, Math.PI * 2); g.fill(); }
        break;
      case 'gold': {
        const gr = g.createLinearGradient(0, 0, T, T);
        gr.addColorStop(0, '#c89a3a'); gr.addColorStop(0.5, '#ffe08a'); gr.addColorStop(1, '#8a6a24');
        g.fillStyle = gr; g.fillRect(0, 0, T, T);
        g.strokeStyle = 'rgba(90,60,10,0.5)'; for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(0, k * T / 4); g.lineTo(T, k * T / 4); g.stroke(); }
        for (let k = 0; k < 5; k++) { g.fillStyle = 'rgba(255,255,230,0.8)'; g.fillRect(tileHash(v, k, 8151) * T, tileHash(v, k, 8152) * T, 2, 2); }
        break;
      }
      case 'cell':
        g.fillStyle = '#1e1a22'; g.fillRect(0, 0, T, T);
        g.fillStyle = '#3a3440'; for (let k = 4; k < T; k += 8) { g.fillRect(k, 0, 3, T); } g.fillRect(0, 10, T, 3); g.fillRect(0, T - 13, T, 3);
        if (v % 2 === 0) { g.strokeStyle = '#6a6070'; g.lineWidth = 2; for (let k = 0; k < 7; k++) { g.beginPath(); g.ellipse(6 + k * 8, c + Math.sin(k) * 3, 4, 2.4, 0, 0, Math.PI * 2); g.stroke(); } }
        break;
      case 'incense':
        tiles(g, T, v, '#4a1e46', '#5e2a58', '#2a0e28', 8161);
        if (v % 3 === 0) { g.fillStyle = 'rgba(255,143,192,0.25)'; g.beginPath(); g.ellipse(c, c, 22, 12, 0.4, 0, Math.PI * 2); g.fill(); }
        break;
      case 'board':
        tiles(g, T, v, '#24283a', '#30364c', '#141824', 8171);
        if (v % 3 === 0) { g.fillStyle = '#2a2440'; g.fillRect(c - 12, c - 12, 24, 24); g.fillStyle = '#9b6bff'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 - Math.PI / 2, r = k % 2 ? 4 : 10; g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); } g.closePath(); g.fill(); }
        break;
      case 'glass': {
        tiles(g, T, v, '#2e2a40', '#3e3a54', '#1a1828', 8181);
        if (v % 2 === 0) {
          g.fillStyle = '#1a1828'; g.beginPath(); g.arc(c, c, 15, 0, Math.PI * 2); g.fill();
          const cols = ['#ff4fa3', '#7f9cff', '#ffe6a0', '#b46bff'];
          for (let k = 0; k < 8; k++) { g.fillStyle = cols[k % 4]; g.beginPath(); g.moveTo(c, c); g.arc(c, c, 13, (k / 8) * Math.PI * 2, ((k + 1) / 8) * Math.PI * 2); g.closePath(); g.fill(); }
          g.fillStyle = '#ffd6ec'; heartPath(g, c, c, 4); g.fill();
        }
        break;
      }
      case 'flesh': {
        const gr = g.createRadialGradient(c, c, 2, c, c, T * 0.75);
        gr.addColorStop(0, '#c04a68'); gr.addColorStop(1, '#6a1830');
        g.fillStyle = gr; g.fillRect(0, 0, T, T);
        let n = 0; const r = () => tileHash(v, n++, 8191);
        g.strokeStyle = 'rgba(255,120,160,0.55)'; g.lineWidth = 1.6;
        for (let k = 0; k < 3; k++) { let x = r() * T, y = r() * T; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 5; j++) { x += (r() - 0.5) * 20; y += (r() - 0.5) * 20; g.lineTo(x, y); } g.stroke(); }
        g.fillStyle = 'rgba(255,200,215,0.25)'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(r() * T, r() * T, 3 + r() * 4, 0, Math.PI * 2); g.fill(); }
        break;
      }
      case 'tank': {   // 桃色の液の管は、マスの列にそって、ずっと続く（v の 1 横・2 縦。2026-12-31：前は、マスごとのくじで、短い棒が散らばっていた）
        tiles(g, T, v >> 2, '#3a3038', '#4a3e46', '#241e24', 8201);
        const pipe = (x, y, w, h) => { g.fillStyle = '#1c141a'; g.fillRect(x - (w < h ? 2 : 0), y - (w < h ? 0 : 2), w + (w < h ? 5 : 0), h + (w < h ? 0 : 5)); g.fillStyle = '#c05f92'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,214,236,0.55)'; g.fillRect(x, y, w < h ? 2 : w, w < h ? h : 2); };
        if (v & 1) pipe(0, c - 4, T, 8);
        if (v & 2) pipe(c - 4, 0, 8, T);
        if (v & 1 && v & 2) { g.fillStyle = '#6a5a62'; g.fillRect(c - 8, c - 8, 16, 16); g.fillStyle = '#a08a94'; g.fillRect(c - 8, c - 8, 16, 3); }   // つなぎ目
        else if (v & 1 && (v >> 2) % 2 === 0) { g.fillStyle = '#6a5a62'; g.fillRect(4, c - 7, 7, 14); }   // 留め金
        break;
      }
    }
  }, 1);
}
function capCastle(x, y, T, map) {
  const fam = map ? famAt(map, x, y) : 'keep', v = Math.floor(tileHash(x, y, 8001) * N);
  return capOf(fam, fam === 'tank' ? v * 4 + (y % 4 === 1 ? 1 : 0) + (x % 9 === 4 ? 2 : 0) : v, T);
}

// ---------------- 飾り ----------------
const art = (k, w, h, f) => voidArt(k, w, h, f);
const spireSpr = (v) => art(`b5spire:${v}`, 40, 110, (g) => {
  const body = v ? '#3a2e44' : '#4a3a50';
  g.fillStyle = body; g.fillRect(8, 44, 24, 66);
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(24, 44, 8, 66);
  g.fillStyle = '#ffb0d8'; g.fillRect(17, 60, 6, 10); g.fillStyle = body; g.fillRect(19.5, 60, 1, 10);
  g.fillStyle = '#ff6fae'; g.beginPath(); g.moveTo(4, 46); g.lineTo(20, 8); g.lineTo(36, 46); g.closePath(); g.fill();
  g.fillStyle = '#c84a86'; g.beginPath(); g.moveTo(20, 8); g.lineTo(36, 46); g.lineTo(24, 46); g.closePath(); g.fill();
  g.fillStyle = '#c9a24a'; g.fillRect(19, 0, 2, 10);
  g.fillStyle = '#ff4f8a'; g.beginPath(); g.moveTo(21, 1); g.quadraticCurveTo(30, 0, 34, 4); g.quadraticCurveTo(30, 7, 21, 6); g.fill();
  g.fillStyle = '#ffd6ec'; heartPath(g, 27, 3.6, 1.6); g.fill();
});
const bannerSpr = (v) => art(`b5ban:${v}`, 26, 70, (g) => {
  g.fillStyle = '#2a2230'; g.fillRect(12, 0, 2, 70);
  g.fillStyle = v ? '#7a1a44' : '#4a1a5a'; g.beginPath(); g.moveTo(14, 4); g.lineTo(26, 4); g.lineTo(26, 40); g.lineTo(20, 34); g.lineTo(14, 40); g.closePath(); g.fill();
  g.fillStyle = '#ffd36b'; heartPath(g, 20, 18, 4); g.fill();
});
const statueSpr = () => art('b5statue', 44, 50, (g) => {
  g.fillStyle = '#4a4254'; g.fillRect(12, 38, 20, 12);
  g.fillStyle = '#8a8098';
  g.beginPath(); g.moveTo(22, 26); g.quadraticCurveTo(4, 10, 2, 30); g.quadraticCurveTo(10, 24, 18, 32); g.fill();
  g.beginPath(); g.moveTo(22, 26); g.quadraticCurveTo(40, 10, 42, 30); g.quadraticCurveTo(34, 24, 26, 32); g.fill();
  g.fillStyle = '#ff6fae'; heartPath(g, 22, 28, 9); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(18, 25, 2, 0, Math.PI * 2); g.fill();
});
const lanternSpr = () => art('b5lan', 22, 52, (g) => {
  g.fillStyle = '#2a2230'; g.fillRect(10, 20, 2, 32); g.fillRect(6, 48, 10, 4);
  g.fillStyle = '#ff6fae'; heartPath(g, 11, 12, 8); g.fill();
  g.fillStyle = '#ffd6ec'; heartPath(g, 11, 12, 4.5); g.fill();
});
const censerSpr = () => art('b5cens', 30, 34, (g) => {
  g.fillStyle = '#c9a24a'; g.beginPath(); g.ellipse(15, 22, 11, 6, 0, 0, Math.PI); g.fill();
  g.fillRect(4, 20, 22, 3); g.fillRect(13, 28, 4, 4); g.fillRect(8, 31, 14, 3);
  g.fillStyle = '#8a6a24'; g.beginPath(); g.moveTo(8, 20); g.quadraticCurveTo(15, 8, 22, 20); g.fill();
  g.fillStyle = '#ffd36b'; g.beginPath(); g.arc(15, 9, 2, 0, Math.PI * 2); g.fill();
});
const coinSpr = () => art('b5coin', 40, 34, (g) => {
  g.fillStyle = '#b8862a'; g.beginPath(); g.moveTo(2, 34); g.quadraticCurveTo(20, 2, 38, 34); g.fill();
  for (let k = 0; k < 18; k++) { g.fillStyle = k % 3 ? '#ffd36b' : '#fff0b0'; g.beginPath(); g.ellipse(6 + (k * 7) % 28, 14 + (k * 5) % 18, 3.4, 1.6, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#ff4f8a'; g.fillRect(17, 6, 6, 6);
});
const cageSpr = () => art('b5cage', 32, 52, (g) => {
  g.strokeStyle = '#6a6070'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(16, 0); g.lineTo(16, 10); g.stroke();
  g.strokeStyle = '#4a4254'; g.lineWidth = 2;
  for (let k = 0; k <= 5; k++) { const x = 4 + k * 4.8; g.beginPath(); g.moveTo(x, 14); g.lineTo(x, 48); g.stroke(); }
  g.beginPath(); g.ellipse(16, 13, 12, 4, 0, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.ellipse(16, 48, 12, 4, 0, 0, Math.PI * 2); g.stroke();
  g.fillStyle = 'rgba(255,79,163,0.6)'; heartPath(g, 16, 32, 4); g.fill();
});
const lumpSpr = () => art('b5lump', 40, 30, (g) => {
  const gr = g.createRadialGradient(18, 14, 2, 20, 18, 18);
  gr.addColorStop(0, '#ff9ab4'); gr.addColorStop(1, '#8a2a44');
  g.fillStyle = gr; g.beginPath(); g.ellipse(20, 18, 18, 12, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,230,240,0.5)'; g.beginPath(); g.ellipse(14, 12, 4, 2, -0.4, 0, Math.PI * 2); g.fill();
});
const tankSpr = () => art('b5tank', 32, 56, (g) => {
  g.fillStyle = '#c8c0cc'; g.fillRect(4, 8, 24, 44);
  g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(7, 26, 18, 24);
  g.fillStyle = '#ffeef6'; g.fillRect(7, 24, 18, 3);
  g.fillStyle = '#8a8098'; g.fillRect(2, 6, 28, 4); g.fillRect(2, 50, 28, 4);
  g.fillStyle = '#ff9fd0'; g.fillRect(14, 0, 4, 7);
  g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(8, 10, 2, 40);
});
const arborSpr = () => art('b5arbor', 48, 64, (g) => {
  g.strokeStyle = '#2a2230'; g.lineWidth = 3; g.beginPath(); g.moveTo(6, 64); g.lineTo(6, 24); g.quadraticCurveTo(24, 0, 42, 24); g.lineTo(42, 64); g.stroke();
  for (let k = 0; k < 18; k++) {
    const t = k / 17, a = Math.PI * (1 - t);
    const x = k < 4 ? 6 : k > 13 ? 42 : 24 + Math.cos(a) * 18, y = k < 4 ? 60 - k * 9 : k > 13 ? 24 + (k - 13) * 9 : 24 - Math.sin(a) * 14;
    g.fillStyle = '#2f6a2c'; g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill();
    g.fillStyle = k % 2 ? '#ff4f8a' : '#ff9fd0'; g.beginPath(); g.arc(x + 1, y - 1, 2.2, 0, Math.PI * 2); g.fill();
  }
});

const glow = (fx, fy, r, rgb, base = 0.45, sp = 2) => (c) => {
  const k = 0.7 + 0.3 * Math.sin(c.time * sp + c.seed);
  glowDot(c, c.left + fx * c.s, c.top + fy * c.s, r * c.s, rgb, base * k * c.a);
};
const smoke = (fx, fy, rgb, a0) => (c) => {
  for (let k = 0; k < 3; k++) {
    const u = ((c.time + k * 1.33 + (c.seed % 5) * 0.4) % 4) / 4;
    glowDot(c, c.left + (fx + Math.sin(u * 6 + c.seed) * 5) * c.s, c.top + (fy - u * 44) * c.s, (5 + u * 12) * c.s, rgb, Math.sin(u * Math.PI) * a0 * c.a);
  }
};
const fam = (...fs) => (map, x, y) => fs.includes(famAt(map, x, y));

registerVoidTheme('b_castle', {
  R: 4, cap: capCastle,
  props: [
    { salt: 8301, rate: 0.03, need: fam('keep', 'velvet', 'glass', 'board'), sprite: spireSpr, variants: 2, w: 40, h: 110, light: { col: '255,176,216', i: 0.4, r: 1, h: 70 }, anim: glow(20, 65, 10, '255,190,220', 0.4) },
    { salt: 8302, rate: 0.05, need: fam('keep', 'velvet'), sprite: bannerSpr, variants: 2, w: 26, h: 70 },
    { salt: 8303, rate: 0.04, need: fam('keep', 'glass', 'incense'), sprite: statueSpr, variants: 1, w: 44, h: 50, anim: glow(22, 28, 14, '255,111,174', 0.3) },
    { salt: 8304, rate: 0.05, need: fam('velvet', 'bath', 'hedge', 'keep'), sprite: lanternSpr, variants: 1, w: 22, h: 52, light: { col: '255,120,180', i: 0.55, r: 1.2, h: 44, flick: true }, anim: glow(11, 12, 14, '255,130,190', 0.5, 3) },
    { salt: 8305, rate: 0.08, need: fam('incense'), sprite: censerSpr, variants: 1, w: 30, h: 34, anim: smoke(15, 8, '255,150,200', 0.32) },
    { salt: 8306, rate: 0.08, need: fam('gold'), sprite: coinSpr, variants: 1, w: 40, h: 34, anim: glow(20, 16, 18, '255,220,120', 0.35) },
    { salt: 8307, rate: 0.07, need: fam('cell'), sprite: cageSpr, variants: 1, w: 32, h: 52 },
    { salt: 8308, rate: 0.1, need: fam('flesh'), sprite: lumpSpr, variants: 1, w: 40, h: 30, anim: (c) => { const b = Math.max(0, Math.sin(c.time * 3.2 + c.seed)) ** 6; glowDot(c, c.left + 20 * c.s, c.top + 18 * c.s, 20 * c.s, '255,90,140', (0.15 + 0.4 * b) * c.a); } },
    { salt: 8309, rate: 0.08, need: fam('tank'), sprite: tankSpr, variants: 1, w: 32, h: 56, anim: glow(16, 36, 14, '255,240,250', 0.25) },
    { salt: 8310, rate: 0.07, need: fam('hedge'), sprite: arborSpr, variants: 1, w: 48, h: 64 },
    { salt: 8311, rate: 0.06, need: fam('bath'), sprite: () => art('b5vent', 1, 1, () => {}), variants: 1, w: 1, h: 1, anim: smoke(0, 0, '230,240,255', 0.3) }
  ]
});
registerVoidPicker('brothel', () => 'b_castle');
