// File: src/ui/castleView.js
// 淫魔城の部屋の絵（2026-12-05。data/castleRooms.js・dungeon/castleRooms.js）
//   床：部屋ごとの床（石畳・絨毯・湯殿のタイル・肉・胎内の膜・搾りの間の格子など）と、印（寝台・机・祭壇・搾りの台など）
//     動かない絵は dungeonView の tileSlot に覚えさせる（drawCastleFloor）。動くもの（胎内の鼓動・台の光・金貨）は毎フレーム（drawCastleFloorAnim）
//   壁：となりの部屋の種類で、壁の絵を変える（castleWallStyle → ui/brothel3d.js の wallpaper）
import { CASTLE_ROOMS, CASTLE_ROOM_BY_ID } from '../data/castleRooms.js';
import { tileHash } from './mapRealism.js';
import { winSky } from './atmosphere.js';   // 窓の外の空は、その階の時刻（2026-12-24）。窓の光は ui/windowLight.js
import { gpuCache } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる
import { TILE, DECO } from '../dungeon/tiles.js';
import { persp } from './perspective.js';
import { SOLID_MARKS } from './castleMarks3d.js';   // 立体の家具（2026-12-31）

const roomOf = (castle, w, x, y) => {
  const k = castle?.kindMap?.[y * w + x] ?? 0;
  return k ? CASTLE_ROOMS[k - 1] : null;
};
/** 部屋か、その階の種類の廊下（2026-12-05：その種類だけの階は、廊下も同じ） */
const kindOf = (castle, w, x, y) => roomOf(castle, w, x, y) ?? (castle?.corridor ? CASTLE_ROOM_BY_ID[castle.corridor] ?? null : null);
const markAt = (castle, x, y) => castle?.marks?.find((m) => m.x === x && m.y === y) ?? null;

/** 壁の絵の種類：南（手前）→ 東西 → 北のとなりの床の部屋。廊下だけなら、棟の廊下（肉）か、ふつうの石 */
export function castleWallStyle(castle, map, x, y) {
  if (!castle) return 'stone';
  const st = castleWallBase(castle, map, x, y);
  // 外壁の高窓（2026-12-08。dungeon/castleLayout.castleFloorDecor）：肉の壁・胎内・地下牢・タンクの部屋には、窓は無い
  if (castle.windows?.has(y * map.w + x) && !NO_WINDOW.has(st)) return 'window';
  return st;
}
const NO_WINDOW = new Set(['flesh', 'womb', 'cell', 'tank', 'hedge']);
function castleWallBase(castle, map, x, y) {
  for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) {
    const xx = x + dx;
    const yy = y + dy;
    if (xx < 0 || yy < 0 || xx >= map.w || yy >= map.h || map.tiles[yy * map.w + xx] === TILE.WALL) continue;
    const r = kindOf(castle, map.w, xx, yy);
    if (r) return r.wall;
  }
  return castle.corridor ? CASTLE_ROOM_BY_ID[castle.corridor]?.wall ?? 'stone' : 'stone';
}

// ---- 床 ----
function stone(g, px, py, T, x, y, a, b, line) {
  const h0 = tileHash(x, y, 2201);
  g.fillStyle = h0 < 0.5 ? a : b;
  g.fillRect(px, py, T, T);
  g.fillStyle = 'rgba(0, 0, 0, 0.35)';
  g.fillRect(px, py, T, 1);
  g.fillRect(px + (y % 2 ? T / 2 : 0), py, 1, T);
  g.fillStyle = 'rgba(255, 255, 255, 0.05)';
  g.fillRect(px, py + 1, T, 1);
  if ((x + y) % 4 === 0) {
    g.globalAlpha = 0.18;
    g.fillStyle = line;
    const cx = px + T / 2;
    const cy = py + T / 2;
    g.beginPath(); g.moveTo(cx, cy - 10); g.lineTo(cx + 10, cy); g.lineTo(cx, cy + 10); g.lineTo(cx - 10, cy); g.closePath(); g.fill();
    g.globalAlpha = 1;
  }
}
function carpet(g, px, py, T, x, y, a, b, line, motif = 'heart') {
  g.fillStyle = a;
  g.fillRect(px, py, T, T);
  // 毛足のまだら
  for (let k = 0; k < 10; k++) {
    g.fillStyle = tileHash(x * 3 + k, y, 2301) < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.04)';
    g.fillRect(px + Math.floor(tileHash(k, x, 2302 + y) * (T - 3)), py + Math.floor(tileHash(y, k, 2303 + x) * (T - 3)), 3, 2);
  }
  g.globalAlpha = 0.22;
  g.fillStyle = b;
  g.fillRect(px, py, T, 3);
  g.fillRect(px, py, 3, T);
  g.globalAlpha = 0.3;
  g.fillStyle = line;
  if (motif === 'heart' && (x + y * 2) % 3 === 0) heartPx(g, px + T / 2 - 4, py + T / 2 - 4, 1);
  if (motif === 'swirl' && (x + y) % 2 === 0) { g.beginPath(); g.arc(px + T / 2, py + T / 2, 10, 0, Math.PI * 1.5); g.lineWidth = 2; g.strokeStyle = line; g.stroke(); }
  g.globalAlpha = 1;
}
function heartPx(g, x, y, s = 1) {
  g.fillRect(x, y, 3 * s, 3 * s); g.fillRect(x + 5 * s, y, 3 * s, 3 * s); g.fillRect(x, y + 2 * s, 8 * s, 3 * s); g.fillRect(x + s, y + 5 * s, 6 * s, s); g.fillRect(x + 2 * s, y + 6 * s, 4 * s, s); g.fillRect(x + 3 * s, y + 7 * s, 2 * s, s);
}
/** 肉の床：桃色の肉に、濃い血管と、濡れた光。ところどころ、ひだ */
function flesh(g, px, py, T, x, y, a, b, deep = false) {
  const gr = g.createRadialGradient(px + T / 2, py + T / 2, 4, px + T / 2, py + T / 2, T * 0.8);
  gr.addColorStop(0, deep ? '#a02858' : '#8e3048');
  gr.addColorStop(1, tileHash(x, y, 2401) < 0.5 ? a : b);
  g.fillStyle = gr;
  g.fillRect(px, py, T, T);
  // 血管：マスの端から端へ、ゆるい曲線（となりのマスとつながるように、辺のまん中あたりを通す）
  g.lineCap = 'round';
  for (let k = 0; k < 2; k++) {
    const s = tileHash(x + k * 17, y, 2402);
    const hor = tileHash(x, y + k, 2403) < 0.5;
    const o = T * (0.3 + 0.4 * s);
    g.strokeStyle = deep ? 'rgba(90, 0, 40, 0.55)' : 'rgba(110, 10, 40, 0.45)';
    g.lineWidth = 2 + (k === 0 ? 1 : 0);
    g.beginPath();
    if (hor) { g.moveTo(px, py + o); g.bezierCurveTo(px + T * 0.35, py + o - 10 + 20 * s, px + T * 0.65, py + o + 8 - 16 * s, px + T, py + o); }
    else { g.moveTo(px + o, py); g.bezierCurveTo(px + o + 9 - 18 * s, py + T * 0.35, px + o - 8 + 16 * s, py + T * 0.65, px + o, py + T); }
    g.stroke();
  }
  // ひだ（柔らかい盛り上がり）と、濡れた光
  if (tileHash(x, y, 2404) < 0.35) {
    g.fillStyle = 'rgba(60, 0, 20, 0.25)';
    g.beginPath(); g.ellipse(px + T * 0.5, py + T * 0.55, T * 0.3, T * 0.1, tileHash(y, x, 2405) * 3, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = 'rgba(255, 220, 235, 0.22)';
  for (let k = 0; k < 3; k++) g.fillRect(px + Math.floor(tileHash(k, x, 2406 + y) * (T - 6)), py + Math.floor(tileHash(y, k, 2407 + x) * (T - 3)), 5, 2);
  g.lineCap = 'butt';
}

/** 1 マスの床（動かない絵）。room：CASTLE_ROOMS の項目（廊下なら null）。flat：立体で描く家具も、床の絵に（吹き抜けから見下ろす、下の階） */
export function drawCastleFloor(g, T, castle, map, x, y, stairs, flat = false) {
  const px = x * T;
  const py = y * T;
  const r = kindOf(castle, map.w, x, y);
  const id = r?.id ?? null;
  const [a, b] = r?.floor ?? ['#2e1c36', '#2a1932'];
  const line = r?.line ?? '#ff8fc0';
  // 地下室（部屋の外の、地面より低いマス。2026-12-05）：暗い部屋の床だと見えないので、少し明るい冷たい石畳
  const i = y * map.w + x;
  const cellar = !(castle.kindMap?.[i]) && (map.height?.[i] ?? 0) < 0;
  if (cellar) {
    stone(g, px, py, T, x, y, '#4a4252', '#443c4c', '#b8a2d8');
    if (tileHash(x, y, 2711) < 0.18) { g.fillStyle = 'rgba(159,208,255,0.12)'; g.beginPath(); g.ellipse(px + T * 0.5, py + T * 0.6, T * 0.28, T * 0.09, 0, 0, Math.PI * 2); g.fill(); }   // しずくの水たまり
  }
  switch (cellar ? 'cellar' : id) {
    case 'cellar': break;
    case 'flesh': flesh(g, px, py, T, x, y, '#7a2a3e', '#73283a'); break;
    case 'womb': flesh(g, px, py, T, x, y, a, b, true); break;
    case 'bedchamber': case 'wardrobe': carpet(g, px, py, T, x, y, a, b, line, 'heart'); break;
    case 'moan': carpet(g, px, py, T, x, y, a, b, line, 'heart'); break;
    case 'incense': carpet(g, px, py, T, x, y, a, b, line, 'swirl'); break;
    case 'bath': {
      g.fillStyle = (x + y) % 2 ? a : b;
      g.fillRect(px, py, T, T);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(px, py, T, 1); g.fillRect(px, py, 1, T);
      g.fillStyle = 'rgba(159,227,255,0.12)';
      g.fillRect(px + 6, py + 8, T * 0.4, 2);
      break;
    }
    case 'banquet': {
      g.fillStyle = (x + y) % 2 ? '#3e2430' : '#d8c8c0';
      g.fillRect(px, py, T, T);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(px, py, T, 1); g.fillRect(px, py, 1, T);
      break;
    }
    case 'classroom': {
      // 板の床（紫がかった木）
      g.fillStyle = a;
      g.fillRect(px, py, T, T);
      for (let k = 0; k < 4; k++) {
        g.fillStyle = 'rgba(0,0,0,0.3)';
        g.fillRect(px, py + k * (T / 4), T, 1);
        g.fillStyle = 'rgba(184,155,255,0.06)';
        g.fillRect(px, py + k * (T / 4) + 1, T, 2);
        g.fillStyle = 'rgba(0,0,0,0.2)';
        g.fillRect(px + Math.floor(tileHash(x, y + k, 2501) * T), py + k * (T / 4), 1, T / 4);
      }
      break;
    }
    case 'treasury': {
      stone(g, px, py, T, x, y, a, b, line);
      for (let k = 0; k < 4; k++) {   // こぼれた金粉
        g.fillStyle = 'rgba(255,224,138,0.35)';
        g.fillRect(px + Math.floor(tileHash(k, x, 2601 + y) * (T - 2)), py + Math.floor(tileHash(y, k, 2602 + x) * (T - 2)), 2, 2);
      }
      break;
    }
    case 'dungeon': {
      stone(g, px, py, T, x, y, a, b, line);
      if (tileHash(x, y, 2701) < 0.3) {   // 藁くず
        g.strokeStyle = 'rgba(200,170,90,0.35)';
        g.lineWidth = 1;
        for (let k = 0; k < 4; k++) { const sx = px + tileHash(k, x, 2702) * T; const sy = py + tileHash(y, k, 2703) * T; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + 8, sy + 3 - 6 * tileHash(k, y, 2704)); g.stroke(); }
      }
      break;
    }
    case 'milking': {
      // 金属の格子の床（下に、桃色の液が流れる）
      g.fillStyle = '#2a1e24';
      g.fillRect(px, py, T, T);
      g.fillStyle = 'rgba(255,179,217,0.16)';
      g.fillRect(px, py + T * 0.35, T, T * 0.3);
      g.fillStyle = '#4a3a42';
      for (let k = 0; k < T; k += 8) { g.fillRect(px + k, py, 2, T); g.fillRect(px, py + k, T, 2); }
      g.fillStyle = 'rgba(255,255,255,0.06)';
      for (let k = 0; k < T; k += 8) g.fillRect(px + k, py, 1, T);
      break;
    }
    case 'chapel': {
      stone(g, px, py, T, x, y, a, b, line);
      if ((x + y) % 3 === 0) { g.globalAlpha = 0.18; g.fillStyle = ['#ff7ac0', '#c98aff', '#ffd36b'][(x * 7 + y) % 3]; g.fillRect(px + 8, py + 8, T - 16, T - 16); g.globalAlpha = 1; }   // ステンドグラスの色の光
      break;
    }
    case 'garden': {
      // 城門前の庭（2026-12-05）：芝。ところどころ、花（桃・白）と、敷石の小道
      g.fillStyle = tileHash(x, y, 2801) < 0.5 ? a : b;
      g.fillRect(px, py, T, T);
      for (let k = 0; k < 7; k++) {   // 草の葉先
        g.fillStyle = k % 2 ? 'rgba(120,200,110,0.35)' : 'rgba(20,60,24,0.35)';
        g.fillRect(px + Math.floor(tileHash(k, x, 2802 + y) * (T - 3)), py + Math.floor(tileHash(y, k, 2803 + x) * (T - 6)), 2, 5);
      }
      const hf = tileHash(x, y, 2804);
      if (hf < 0.14) {   // 花
        for (let k = 0; k < 3; k++) {
          const fx = px + 8 + Math.floor(tileHash(k, y, 2805 + x) * (T - 16));
          const fy = py + 8 + Math.floor(tileHash(x, k, 2806 + y) * (T - 16));
          g.fillStyle = k === 1 ? '#fff0f6' : '#ff8fc0';
          g.fillRect(fx - 2, fy, 5, 2); g.fillRect(fx, fy - 2, 2, 5);
          g.fillStyle = '#ffd36b'; g.fillRect(fx, fy, 1, 1);
        }
      } else if (hf > 0.9) {   // 敷石
        g.fillStyle = 'rgba(210,200,190,0.55)';
        g.beginPath(); g.ellipse(px + T / 2, py + T / 2, T * 0.26, T * 0.18, 0, 0, Math.PI * 2); g.fill();
      }
      break;
    }
    case 'mirror': {
      stone(g, px, py, T, x, y, a, b, line);
      g.fillStyle = 'rgba(201,184,255,0.08)';
      g.beginPath(); g.moveTo(px, py + T); g.lineTo(px + 10, py + T); g.lineTo(px + T, py + 10); g.lineTo(px + T, py); g.closePath(); g.fill();
      break;
    }
    default: stone(g, px, py, T, x, y, a, b, line); break;
  }
  // 床の飾り（2026-12-08。dungeon/castleLayout.castleFloorDecor）：広間の敷物・絨毯
  if (castle.rugs?.length && !cellar) {
    const rug = castle.rugs.find((q) => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1);
    if (rug) drawRugTile(g, T, px, py, rug, x, y);
  }
  const mo = castle.moon?.[i] ?? 0;
  if (mo && !cellar && !winSky.on) drawMoonPatch(g, T, px, py, mo, x, y);
  const rn = castle.runner?.[i] ?? 0;
  if (rn && !cellar) drawRunnerTile(g, T, px, py, castle, map, x, y, rn);
  const m = markAt(castle, x, y);
  if (m && !m.hidden && (flat || !persp.useGL || !SOLID_MARKS.has(m.id))) drawMark(g, T, px, py, m, id);
  if (stairs) drawStairsUp(g, T, px, py);
}

/** 高窓からの月明かり（2026-12-08）：窓の格子の形の、青白い光（窓に近いほど強い） */
function drawMoonPatch(g, T, px, py, k, x, y) {
  const a = [0, 0.05, 0.09, 0.13][k];
  g.save();
  g.globalCompositeOperation = 'lighter';
  const gr = g.createLinearGradient(0, py, 0, py + T);
  gr.addColorStop(0, `rgba(170,180,255,${a.toFixed(3)})`); gr.addColorStop(1, `rgba(170,180,255,${(a * 0.65).toFixed(3)})`);
  g.fillStyle = gr;
  const sh = (3 - k) * 3;   // 奥ほど、すこし細い（光の台形）
  g.beginPath(); g.moveTo(px + 8 - sh, py); g.lineTo(px + T - 8 + sh, py); g.lineTo(px + T - 6 + sh + 3, py + T); g.lineTo(px + 6 - sh - 3, py + T); g.closePath(); g.fill();
  // 格子の影（十字）
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = `rgba(20,10,40,${(a * 1.4).toFixed(3)})`;
  g.fillRect(px + T / 2 - 1, py, 2, T);
  if (k === 2) g.fillRect(px + 8, py + T / 2 - 1, T - 16, 2);
  g.restore();
}

// ---- 敷物・絨毯（2026-12-08） ----
const RUG_PAL = [
  { field: '#6e1230', field2: '#801a3a', band: '#2a0612', gold: '#d9a441', motif: '#ff8fc0', light: '#ffd6ec' },   // 深紅と金
  { field: '#3a1a5e', field2: '#46226e', band: '#16081e', gold: '#cbb8ff', motif: '#ff7ac0', light: '#efe6ff' },   // 紫と銀
  { field: '#8a2a52', field2: '#9a3660', band: '#30081c', gold: '#ffd36b', motif: '#ffe6a0', light: '#fff0f6' }    // 薔薇と象牙
];
const rugArt = gpuCache(new Map());
function heartPath(g, cx, cy, s) {
  g.beginPath();
  g.moveTo(cx, cy + s * 0.9);
  g.bezierCurveTo(cx - s * 1.3, cy + s * 0.1, cx - s * 0.9, cy - s * 1.1, cx, cy - s * 0.35);
  g.bezierCurveTo(cx + s * 0.9, cy - s * 1.1, cx + s * 1.3, cy + s * 0.1, cx, cy + s * 0.9);
  g.closePath();
}
/** 敷物 1 枚の絵（敷物ごとに、1 回だけ描いて、しまう） */
function rugImage(T, rug) {
  const key = `${rug.x0},${rug.y0},${rug.x1},${rug.y1},${rug.pal},${T}`;
  let c = rugArt.get(key);
  if (c) return c;
  if (typeof document === 'undefined') return null;
  const W = (rug.x1 - rug.x0 + 1) * T;
  const H = (rug.y1 - rug.y0 + 1) * T;
  c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const P = RUG_PAL[rug.pal % RUG_PAL.length];
  const m = 6;   // 床との、すき間
  // 外の帯（濃い色）と、金の線
  g.fillStyle = P.band;
  g.fillRect(m, m, W - m * 2, H - m * 2);
  g.strokeStyle = P.gold; g.lineWidth = 2;
  g.strokeRect(m + 3, m + 3, W - m * 2 - 6, H - m * 2 - 6);
  // 帯の唐草（小さなハートを、ぐるりと）
  g.fillStyle = P.motif; g.globalAlpha = 0.55;
  const bandW = 14;
  for (let x = m + 18; x < W - m - 12; x += 22) { heartPath(g, x, m + bandW / 2 + 4, 3.5); g.fill(); heartPath(g, x, H - m - bandW / 2 - 4, 3.5); g.fill(); }
  for (let y = m + 22; y < H - m - 14; y += 22) { heartPath(g, m + bandW / 2 + 4, y, 3.5); g.fill(); heartPath(g, W - m - bandW / 2 - 4, y, 3.5); g.fill(); }
  g.globalAlpha = 1;
  // 中の地（ゆるい斜めの格子）
  const fx = m + bandW + 6; const fy = m + bandW + 6; const fw = W - fx * 2; const fh = H - fy * 2;
  const gr = g.createRadialGradient(W / 2, H / 2, 4, W / 2, H / 2, Math.max(fw, fh) * 0.7);
  gr.addColorStop(0, P.field2); gr.addColorStop(1, P.field);
  g.fillStyle = gr;
  g.fillRect(fx, fy, fw, fh);
  g.save();
  g.beginPath(); g.rect(fx, fy, fw, fh); g.clip();
  g.strokeStyle = 'rgba(255,214,236,0.08)'; g.lineWidth = 1;
  for (let k = -fh; k < fw; k += 18) { g.beginPath(); g.moveTo(fx + k, fy); g.lineTo(fx + k + fh, fy + fh); g.stroke(); g.beginPath(); g.moveTo(fx + k + fh, fy); g.lineTo(fx + k, fy + fh); g.stroke(); }
  g.restore();
  g.strokeStyle = P.gold; g.lineWidth = 1.5;
  g.strokeRect(fx, fy, fw, fh);
  // 四隅の飾り（扇）
  g.fillStyle = P.gold; g.globalAlpha = 0.6;
  for (const [cx, cy, a0] of [[fx, fy, 0], [fx + fw, fy, Math.PI / 2], [fx + fw, fy + fh, Math.PI], [fx, fy + fh, Math.PI * 1.5]]) {
    g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, Math.min(26, fw * 0.18, fh * 0.25), a0, a0 + Math.PI / 2); g.closePath(); g.fill();
  }
  g.globalAlpha = 1;
  // まん中の大きな紋章：ハートの中のハート、まわりに花弁
  const R = Math.min(fw, fh) * 0.34;
  if (R > 10) {
    g.fillStyle = P.band; g.globalAlpha = 0.55;
    g.beginPath(); g.ellipse(W / 2, H / 2, R * 1.45, R * 1.1, 0, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = P.gold; g.lineWidth = 2;
    g.beginPath(); g.ellipse(W / 2, H / 2, R * 1.45, R * 1.1, 0, 0, Math.PI * 2); g.stroke();
    for (let k = 0; k < 8; k++) {   // 花弁
      const a = (k / 8) * Math.PI * 2;
      g.fillStyle = k % 2 ? P.motif : P.gold; g.globalAlpha = 0.5;
      g.beginPath(); g.ellipse(W / 2 + Math.cos(a) * R * 0.95, H / 2 + Math.sin(a) * R * 0.72, R * 0.22, R * 0.1, a, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    g.fillStyle = P.motif; heartPath(g, W / 2, H / 2 + R * 0.05, R * 0.55); g.fill();
    g.strokeStyle = P.gold; g.lineWidth = 2; g.stroke();
    g.fillStyle = P.light; heartPath(g, W / 2, H / 2 + R * 0.05, R * 0.24); g.fill();
  }
  // 毛足のまだら（少し）
  for (let k = 0; k < (W * H) / 400; k++) {
    g.fillStyle = tileHash(k, rug.x0, 2901 + rug.y0) < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.035)';
    g.fillRect(Math.floor(tileHash(k, rug.y0, 2902) * W), Math.floor(tileHash(rug.x0, k, 2903) * H), 3, 2);
  }
  // ふさ（短い辺）
  g.fillStyle = P.light; g.globalAlpha = 0.5;
  for (let y = m + 2; y < H - m - 2; y += 3) { g.fillRect(m - 4, y, 4, 1); g.fillRect(W - m, y, 4, 1); }
  g.globalAlpha = 1;
  rugArt.set(key, c);
  return c;
}
function drawRugTile(g, T, px, py, rug, x, y) {
  const img = rugImage(T, rug);
  if (!img) return;
  g.drawImage(img, (x - rug.x0) * T, (y - rug.y0) * T, T, T, px, py, T, T);
}
/** 絨毯：1 は回廊のまん中の細い絨毯（向きは、となりの絨毯で決める）。2 は広間の出入り口からの、幅 3 の絨毯 */
function drawRunnerTile(g, T, px, py, castle, map, x, y, kind) {
  const R = (dx, dy) => { const xx = x + dx; const yy = y + dy; return xx >= 0 && yy >= 0 && xx < map.w && yy < map.h ? castle.runner[yy * map.w + xx] : 0; };
  const red = '#7a1430'; const red2 = '#8e1c3c'; const gold = '#d9a441';
  if (kind === 1) {
    const hor = R(1, 0) === 1 || R(-1, 0) === 1;
    const ver = R(0, 1) === 1 || R(0, -1) === 1;
    const inset = Math.round(T * 0.16);
    const drawStrip = (h) => {
      if (h) { g.fillStyle = red; g.fillRect(px, py + inset, T, T - inset * 2); g.fillStyle = gold; g.fillRect(px, py + inset, T, 2); g.fillRect(px, py + T - inset - 2, T, 2); g.fillStyle = red2; g.fillRect(px, py + inset + 5, T, 2); g.fillRect(px, py + T - inset - 7, T, 2); }
      else { g.fillStyle = red; g.fillRect(px + inset, py, T - inset * 2, T); g.fillStyle = gold; g.fillRect(px + inset, py, 2, T); g.fillRect(px + T - inset - 2, py, 2, T); g.fillStyle = red2; g.fillRect(px + inset + 5, py, 2, T); g.fillRect(px + T - inset - 7, py, 2, T); }
    };
    if (hor || !ver) drawStrip(true);
    if (ver) drawStrip(false);
    if ((x + y) % 2 === 0) { g.fillStyle = 'rgba(255,159,208,0.35)'; heartPx(g, px + T / 2 - 4, py + T / 2 - 4, 1); }
    return;
  }
  // 幅 3：ふちは金、外側の辺だけ
  g.fillStyle = red;
  g.fillRect(px, py, T, T);
  for (let k = 0; k < 6; k++) { g.fillStyle = tileHash(x * 3 + k, y, 2911) < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.04)'; g.fillRect(px + Math.floor(tileHash(k, x, 2912 + y) * (T - 3)), py + Math.floor(tileHash(y, k, 2913 + x) * (T - 3)), 3, 2); }
  g.fillStyle = gold;
  if (R(0, -1) !== 2) g.fillRect(px, py, T, 3);
  if (R(0, 1) !== 2) g.fillRect(px, py + T - 3, T, 3);
  if (R(-1, 0) !== 2) g.fillRect(px, py, 3, T);
  if (R(1, 0) !== 2) g.fillRect(px + T - 3, py, 3, T);
  if ((x * 3 + y) % 3 === 0) { g.fillStyle = 'rgba(255,214,107,0.4)'; heartPx(g, px + T / 2 - 4, py + T / 2 - 4, 1); }
}

/** 上り階段（2026-12-05：淫魔城は上へ進む）：手前（下）が広く暗い段、奥（上）ほど細く明るい段。いちばん上から、桃色の光がさす */
export function drawStairsUp(g, T, px, py) {
  const SH = ['#6a5a2c', '#8a783e', '#b09c55', '#d6c27a', '#f2e3a6'];
  const n = SH.length;
  const h = (T - 12) / n;
  for (let i = 0; i < n; i++) {
    const inset = 4 + i * 2.5;
    const y = py + T - 6 - (i + 1) * h;
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(px + inset, y + h - 2, T - inset * 2, 2);   // 段の影（蹴上げ）
    g.fillStyle = SH[i];
    g.fillRect(px + inset, y, T - inset * 2, h - 2);
  }
  // いちばん上の光と、小さなハート
  const gr = g.createLinearGradient(0, py, 0, py + T * 0.5);
  gr.addColorStop(0, 'rgba(255,170,215,0.55)');
  gr.addColorStop(1, 'rgba(255,170,215,0)');
  g.fillStyle = gr;
  g.fillRect(px + 6, py + 2, T - 12, T * 0.5);
  g.fillStyle = '#ff8fc0';
  heartPx(g, px + T / 2 - 4, py + 3, 1);
}

function drawMark(g, T, px, py, m, room) {
  const cx = px + T / 2;
  const cy = py + T / 2;
  switch (m.id) {
    case 'carpet': {
      g.fillStyle = '#9a1838';
      g.fillRect(px + 8, py, T - 16, T);
      g.fillStyle = '#ffd36b';
      g.fillRect(px + 8, py, 2, T); g.fillRect(px + T - 10, py, 2, T);
      g.fillStyle = 'rgba(255,214,236,0.25)';
      heartPx(g, cx - 4, cy - 4, 1);
      break;
    }
    case 'bed': case 'cbed': {
      // 寝台：枠・桃色の掛け布・枕（cbed は乱れた布と、誰かの形のふくらみ）
      g.fillStyle = '#3a1a2a';
      g.fillRect(px + 4, py + 4, T - 8, T - 6);
      g.fillStyle = m.id === 'cbed' ? '#c0407a' : '#e86aa6';
      g.fillRect(px + 7, py + 14, T - 14, T - 20);
      g.fillStyle = '#ffe6f2';
      g.fillRect(px + 9, py + 7, T - 18, 8);
      if (m.id === 'cbed') {
        g.fillStyle = 'rgba(255,255,255,0.25)';
        g.beginPath(); g.ellipse(cx, cy + 6, 12, 6, 0.3, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(255,214,236,0.6)';
        g.lineWidth = 1;
        g.beginPath(); g.moveTo(px + 9, py + 26); g.quadraticCurveTo(cx, py + 34, px + T - 9, py + 24); g.stroke();
      } else {
        g.fillStyle = '#ffd36b';
        heartPx(g, cx - 4, cy + 4, 1);
      }
      break;
    }
    case 'chair': {
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.beginPath(); g.ellipse(cx, cy + 6, 14, 6, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#7a2038';
      g.beginPath(); g.arc(cx, cy, 13, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffb020';
      g.beginPath(); g.arc(cx, cy, 13, 0, Math.PI * 2); g.lineWidth = 2; g.strokeStyle = '#ffb020'; g.stroke();
      break;
    }
    case 'desk': {
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.fillRect(px + 8, py + 18, T - 14, T - 22);
      g.fillStyle = '#4a3324';
      g.fillRect(px + 6, py + 12, T - 12, T - 24);
      g.fillStyle = '#6b4a32';
      g.fillRect(px + 6, py + 12, T - 12, 3);
      g.fillStyle = '#f4ecff';
      g.fillRect(cx - 8, py + 18, 14, 10);   // 開いた教本
      g.fillStyle = '#9b6bff';
      g.fillRect(cx - 1, py + 18, 1, 10);
      break;
    }
    case 'altar': {
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.fillRect(px + 6, py + 14, T - 10, T - 16);
      g.fillStyle = '#d8d0e8';
      g.fillRect(px + 4, py + 10, T - 8, T - 20);
      g.fillStyle = '#ffe6a0';
      g.fillRect(px + 4, py + 10, T - 8, 3);
      g.fillStyle = '#ff5fa0';
      heartPx(g, cx - 4, cy - 2, 1);
      break;
    }
    case 'dress': {
      // 衣装掛け：横棒と、小さな衣装
      g.fillStyle = '#c9a24a';
      g.fillRect(px + 6, py + 10, T - 12, 3);
      const cols = ['#2a0d24', '#ff7ac8', '#ffd36b'];
      for (let k = 0; k < 3; k++) {
        const x0 = px + 10 + k * 16;
        g.fillStyle = cols[k];
        g.beginPath(); g.moveTo(x0, py + 13); g.lineTo(x0 + 10, py + 13); g.lineTo(x0 + 12, py + 40); g.lineTo(x0 - 2, py + 40); g.closePath(); g.fill();
      }
      break;
    }
    case 'pump': {
      // 搾りの台：丸い金属の台座と、上へ伸びる透明な管（中の液は毎フレーム）
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.beginPath(); g.ellipse(cx, cy + 8, 22, 9, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#5a4a52';
      g.beginPath(); g.ellipse(cx, cy + 4, 20, 9, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#8a7a82';
      g.beginPath(); g.ellipse(cx, cy + 2, 16, 6, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#2a1e24';
      g.beginPath(); g.ellipse(cx, cy + 2, 8, 3, 0, 0, Math.PI * 2); g.fill();
      break;
    }
    case 'core': {
      g.fillStyle = 'rgba(60,0,20,0.5)';
      g.beginPath(); g.arc(cx, cy, 22, 0, Math.PI * 2); g.fill();
      break;
    }
    default: break;
  }
  void room;
}

/** 動く床：胎内と肉の脈・芯の鼓動・搾りの台の光・宝物庫の金貨（毎フレーム。少ないマスだけ） */
export function drawCastleFloorAnim(g, T, castle, map, x, y, time) {
  const px = x * T;
  const py = y * T;
  const r = kindOf(castle, map.w, x, y);
  const rawFloor = r?.id === 'flesh' || r?.id === 'womb';
  if (rawFloor) {
    // 脈：ゆっくり、マスごとに少しずれて、明るく・暗く（胎内は強く）
    const k = r?.id === 'womb' ? 0.14 : 0.08;
    const ph = Math.sin(time * (r?.id === 'womb' ? 2.4 : 1.6) - (x + y) * 0.35);
    g.fillStyle = ph > 0 ? `rgba(255,120,170,${(k * ph).toFixed(3)})` : `rgba(40,0,15,${(-k * ph).toFixed(3)})`;
    g.fillRect(px, py, T, T);
  }
  if ((r?.id === 'bath' || r?.id === 'incense') && tileHash(x, y, 2801) < 0.45) {
    // 湯けむり（白）・魔香の煙（桃色）：マスごとに、ゆっくり流れてふくらむ
    const ph = time * 0.5 + tileHash(y, x, 2802) * 6.28;
    const a = 0.1 + 0.08 * Math.sin(ph);
    g.fillStyle = r.id === 'bath' ? `rgba(235,245,255,${a.toFixed(3)})` : `rgba(255,143,192,${(a * 1.2).toFixed(3)})`;
    g.beginPath();
    g.ellipse(px + T / 2 + Math.sin(ph * 0.7) * 10, py + T / 2 + Math.cos(ph * 0.5) * 6, T * (0.45 + 0.1 * Math.sin(ph)), T * 0.28, 0, 0, Math.PI * 2);
    g.fill();
  }
  const m = markAt(castle, x, y);
  if (!m || m.hidden || (persp.useGL && SOLID_MARKS.has(m.id))) return;
  const cx = px + T / 2;
  const cy = py + T / 2;
  if (m.id === 'core') {
    const beat = Math.max(0, Math.sin(time * 2.8)) ** 3;   // 2026-12-31：ゆっくり（1 拍 2 秒あまり）
    const s = 1.6 + beat * 0.8;
    g.fillStyle = `rgba(255,79,138,${(0.5 + 0.4 * beat).toFixed(3)})`;
    g.beginPath(); g.arc(cx, cy, 14 + beat * 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffd6e4';
    heartPx(g, cx - 4 * s, cy - 4 * s, s);
  } else if (m.id === 'pump') {
    const lv = (Math.sin(time * 2.2 + x) + 1) / 2;
    g.fillStyle = `rgba(255,179,217,${(0.35 + 0.3 * lv).toFixed(3)})`;
    g.beginPath(); g.ellipse(cx, cy + 2, 8, 3, 0, 0, Math.PI * 2); g.fill();
  } else if (m.id === 'coins' && !m.gone) {
    for (let k = 0; k < 6; k++) {
      const ox = (k % 3) * 9 - 9;
      const oy = Math.floor(k / 3) * 6 - 3;
      g.fillStyle = '#c9a24a';
      g.beginPath(); g.ellipse(cx + ox, cy + oy + 2, 6, 3, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffe08a';
      g.beginPath(); g.ellipse(cx + ox, cy + oy, 6, 3, 0, 0, Math.PI * 2); g.fill();
    }
    if (Math.sin(time * 3 + x * 2) > 0.92) { g.fillStyle = '#ffffff'; g.fillRect(cx + 4, cy - 6, 2, 2); }
  }
}

/**
 * 吹き抜け（2026-12-05。淫魔城の上の階）：はるか下に、下の階の床が見える。下から桃色の光。縁は暗い落ちこみと、桃色の手すりの光
 *   below：真下の階にいる子（{ color }）。小さな影が、うごめいて見える
 */
export function drawVoidTile(g, map, x, y, T, time = 0, { dim = false, below = null } = {}) {
  const px = x * T;
  const py = y * T;
  g.fillStyle = '#07030c';
  g.fillRect(px, py, T, T);
  const ins = Math.round(T * 0.12);
  g.fillStyle = (x + y) % 2 ? '#1e1026' : '#1a0d21';   // はるか下の、下の階の石畳
  g.fillRect(px + ins, py + ins, T - ins * 2, T - ins * 2);
  g.fillStyle = 'rgba(255,143,192,0.08)';
  g.fillRect(px + ins, py + ins, T - ins * 2, 1);
  const a = 0.09 + 0.05 * Math.sin(time * 1.6 + x * 0.7 + y * 0.4);
  g.fillStyle = `rgba(255,95,176,${a.toFixed(3)})`;
  g.fillRect(px, py, T, T);
  if (below) {   // 下の階の子（小さく、ぼんやり）
    g.save();
    g.globalAlpha = 0.5;
    g.fillStyle = below.color ?? '#ff8fc0';
    g.beginPath(); g.ellipse(px + T / 2, py + T * 0.56, T * 0.11, T * 0.14, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(px + T / 2, py + T * 0.36, T * 0.07, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  // 縁：となりが床なら、その側に落ちこみの影と、手すりの光
  const isVoid = (xx, yy) => xx >= 0 && yy >= 0 && xx < map.w && yy < map.h && map.deco[yy * map.w + xx] === DECO.VOID;
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    if (isVoid(x + dx, y + dy)) continue;
    const gx = dx === 1 ? px + T : px; const gy = dy === 1 ? py + T : py;
    const gr = dx ? g.createLinearGradient(gx, 0, gx - dx * T * 0.45, 0) : g.createLinearGradient(0, gy, 0, gy - dy * T * 0.45);
    gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(px, py, T, T);
    g.fillStyle = 'rgba(255,111,174,0.75)';
    if (dx === 0) g.fillRect(px, dy < 0 ? py : py + T - 2, T, 2);
    else g.fillRect(dx < 0 ? px : px + T - 2, py, 2, T);
  }
  if (dim) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(px, py, T, T); }
}

