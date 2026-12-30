// File: src/ui/lagoon/walls.js
// 水の都の壁と屋根（2026-12-30）：運河の家・温室のガラス・月の水殿
//   壁の絵は、T × 壁の高さ の紙に、ほんとうの縦横の比で描く（街の壁は T × T の絵を縦に伸ばして貼るので、丸い窓やハートがつぶれる）
//   家の窓とガラスは、紙に穴（透明）をあける：うしろの部屋・向こう岸・空が、そのまま見える。壁に囲まれて、女の子や花を見失わないように
//   窓は腰の高さから上だけ。床までの戸は描かない（入れない所を、入れそうに見せない：docs/map-look.md）
import { DECO } from '../../dungeon/tiles.js';
import { hash } from '../cellHash.js';
import { art } from '../dungeonRealism.js';
import { decoHeart } from '../drawKit.js';
import { box, fade } from '../relief/paintKit.js';
import { lagoonWallH } from '../lagoon3d.js';
import { M, decoOf, floorOf, underOf, waterOf } from './where.js';
import { drawLagoonFloor } from './floors.js';
import { paintLagoonWater } from './shore.js';

/** 家ごとの色 [壁, 陰, 飾り] */
const HOUSE = [['#c6bdd6', '#968bb2', '#d877a2'], ['#d3a3ba', '#a07493', '#f2dfe9'], ['#aea2d2', '#8074ae', '#f0b8cf'], ['#bcc1d8', '#8b91b4', '#b083d2']];   // 灯籠と街灯が近くにあるので、昼の白より、ひとつ暗く（白く飛ばないように）
const houseOf = (x, y) => { const L = M?.rooms ?? []; for (let i = 0; i < L.length; i++) { const r = L[i]; if (r.house && x >= r.x - 1 && y >= r.y - 1 && x <= r.x + r.w && y <= r.y + r.h) return { i, r }; } return null; };

function arch(g, x0, x1, top, bot) { const r = (x1 - x0) / 2; g.beginPath(); g.moveTo(x0, bot); g.lineTo(x0, top + r); g.arc(x0 + r, top + r, r, Math.PI, Math.PI * 2); g.lineTo(x1, bot); g.closePath(); }

/** 運河の家：腰板の上に、丸い大きな窓。レースのカーテンと、窓辺の花。kind 0 窓・1 飾り窓（小さな丸窓と灯り） */
function houseFace(T, H, c, kind, v) {
  return art(`lagoon:house:${T}:${H}:${c}:${kind}:${v}`, T, H, (g) => {
    const [wall, shade, trim] = HOUSE[c], sill = H - 46;
    box(g, wall, 0, 0, T, H);
    for (let i = 0; i < 24; i++) box(g, i % 2 ? 'rgba(255,255,255,0.14)' : 'rgba(90,70,130,0.07)', hash(i, v, 31) * (T - 6), 14 + hash(i, v, 32) * (H - 30), 6, 2);
    box(g, '#fbf6ff', 0, 0, T, 9); box(g, shade, 0, 9, T, 2);
    for (let k = 0; k < 8; k++) { g.fillStyle = trim; g.beginPath(); g.arc((k + 0.5) * (T / 8), 13, 3.6, 0, Math.PI); g.fill(); }   // 軒下の、レースの波
    if (kind === 0) {
      const x0 = 8, x1 = T - 8, top = 24;
      g.fillStyle = '#fdf9ff'; arch(g, x0 - 4, x1 + 4, top - 4, sill); g.fill();
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; arch(g, x0, x1, top, sill); g.fill(); g.globalCompositeOperation = 'source-over';
      g.save(); arch(g, x0, x1, top, sill); g.clip();
      box(g, 'rgba(255,214,170,0.16)', x0, top, x1 - x0, sill - top);   // 部屋の灯り
      for (const left of [true, false]) {   // 両わきで結んだ、レースのカーテン
        const X = (q) => (left ? x0 + q : x1 - q), mid = top + (sill - top) * 0.6;
        g.fillStyle = 'rgba(255,248,253,0.78)';
        g.beginPath(); g.moveTo(X(0), top); g.lineTo(X(24), top); g.quadraticCurveTo(X(21), mid - 14, X(6), mid); g.quadraticCurveTo(X(11), mid + 12, X(12), sill); g.lineTo(X(0), sill); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(214,186,220,0.75)'; g.lineWidth = 1; for (const q of [5, 10, 15, 20]) { g.beginPath(); g.moveTo(X(q), top); g.quadraticCurveTo(X(q * 0.9), mid - 14, X(3 + q * 0.12), mid); g.stroke(); }
        g.fillStyle = trim; g.fillRect(left ? x0 : x1 - 8, mid - 2, 8, 4);
      }
      g.restore();
      box(g, 'rgba(253,249,255,0.9)', T / 2 - 1, top, 2, sill - top); box(g, 'rgba(253,249,255,0.9)', x0, top + 26, x1 - x0, 2);
      box(g, '#fdf9ff', 3, sill, T - 6, 4); box(g, shade, 3, sill + 4, T - 6, 1.6);
      box(g, '#8f7fae', 7, sill + 5, T - 14, 9); box(g, '#b5a5d0', 7, sill + 5, T - 14, 2);   // 花の箱
      for (let i = 0; i < 17; i++) { const a = 8 + (i / 16) * (T - 17), b = sill + 1 + hash(i, v, 33) * 7; g.fillStyle = i % 3 === 0 ? '#6ea486' : '#578a72'; g.fillRect(a, b + 2, 3.4, 5); g.fillStyle = ['#ff9cc2', '#ffe3ef', '#d9b8ff'][(i + v) % 3]; g.beginPath(); g.arc(a + 1.6, b, 2.6, 0, Math.PI * 2); g.fill(); }
    } else {
      const cx = T / 2, cy = 50;   // 小さな丸窓と、その下の灯り
      g.fillStyle = '#fdf9ff'; g.beginPath(); g.arc(cx, cy, 16, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffd6a6'; g.beginPath(); g.arc(cx, cy, 12.5, 0, Math.PI * 2); g.fill();
      fade(g, cx - 12.5, cy, 25, 12, 'rgba(255,150,170,0)', 'rgba(255,150,170,0.35)');
      box(g, '#fdf9ff', cx - 1, cy - 13, 2, 26); box(g, '#fdf9ff', cx - 13, cy - 1, 26, 2);
      decoHeart(g, cx, cy, 4, trim);
      for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#6ea486' : '#7fb596'; g.beginPath(); g.ellipse(cx - 17 + i * 4.4, 74 + 5 * Math.sin(i * 1.3) + i * 1.4, 4, 2.6, 0.5, 0, Math.PI * 2); g.fill(); if (i % 2) { g.fillStyle = '#ffb2cf'; g.beginPath(); g.arc(cx - 17 + i * 4.4, 72 + 5 * Math.sin(i * 1.3) + i * 1.4, 2.4, 0, Math.PI * 2); g.fill(); } }
    }
    const f = H - 30;   // 腰板
    box(g, shade, 0, f, T, 30); box(g, '#fdf9ff', 0, f, T, 2);
    for (const q of [4, T / 2 + 2]) { box(g, 'rgba(255,255,255,0.32)', q, f + 6, T / 2 - 6, 17); box(g, shade, q + 1.5, f + 7.5, T / 2 - 9, 14); box(g, 'rgba(255,255,255,0.12)', q + 1.5, f + 7.5, T / 2 - 9, 14); }
    fade(g, 0, H - 12, T, 12, 'rgba(24,14,60,0)', 'rgba(24,14,60,0.45)');
  });
}

/** 温室のガラス：白い鉄の骨と、すける板。v：蔓のからみ方 */
function glassFace(T, H, v) {
  return art(`lagoon:glass:${T}:${H}:${v}`, T, H, (g) => {
    const base = 24, bar = (x, y, w, h) => { box(g, '#8e97bb', x, y, w, h); box(g, '#f3f5fd', x, y, w > h ? w : Math.max(1, w * 0.6), w > h ? Math.max(1, h * 0.6) : h); };
    box(g, 'rgba(188,214,246,0.13)', 0, 0, T, H - base);
    g.fillStyle = 'rgba(255,255,255,0.15)'; g.beginPath(); g.moveTo(6, H - base); g.lineTo(26, 40); g.lineTo(34, 40); g.lineTo(14, H - base); g.fill();   // 斜めの照り
    g.fillStyle = 'rgba(255,220,238,0.1)'; g.beginPath(); g.moveTo(38, 100); g.lineTo(52, 40); g.lineTo(57, 40); g.lineTo(43, 100); g.fill();
    g.strokeStyle = '#eef1fb'; g.lineWidth = 2.6; g.beginPath(); g.arc(T / 2, 40, T / 2 - 2, Math.PI, Math.PI * 2); g.stroke();   // 上の丸い骨と、花の飾り
    g.lineWidth = 1.8; for (const a of [-0.95, -0.45, 0, 0.45, 0.95]) { g.beginPath(); g.moveTo(T / 2, 40); g.lineTo(T / 2 + Math.sin(a) * (T / 2 - 2), 40 - Math.cos(a) * (T / 2 - 2)); g.stroke(); }
    decoHeart(g, T / 2, 40, 6, '#ffb6d3');
    bar(0, 0, T, 5); bar(0, 40, T, 3); bar(0, 104, T, 2.4); bar(0, 0, 3, H - base); bar(T - 2, 0, 2, H - base); bar(T / 2 - 1, 42, 2, H - base - 42);
    box(g, '#cdd2e8', 0, H - base, T, base); box(g, '#ffffff', 0, H - base, T, 2.4); box(g, '#a4abc9', 4, H - base + 6, T - 8, base - 10); box(g, '#bcc3dd', 5.5, H - base + 7.5, T - 11, base - 13);
    if (v < 3) for (let i = 0; i < 30; i++) {   // からんだ蔓と、白と桃の花
      const t = i / 30, a = (v === 1 ? T - 8 : 8) + 9 * Math.sin(t * 9 + v * 2) + (hash(i, v, 34) - 0.5) * 8, b = H - base - t * (v === 2 ? 84 : 140);
      g.fillStyle = i % 2 ? '#5d9a80' : '#478069'; g.beginPath(); g.ellipse(a, b, 5, 3.4, hash(i, v, 35) * 3, 0, Math.PI * 2); g.fill();
      if (i % 5 === 2) { g.fillStyle = i % 2 ? '#fff0f8' : '#ff9fc6'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(a + Math.cos(k * 1.257) * 2.6, b + Math.sin(k * 1.257) * 2.6, 2.1, 0, Math.PI * 2); g.fill(); } g.fillStyle = '#ffdc86'; g.fillRect(a - 1, b - 1, 2, 2); }
    }
    fade(g, 0, H - 10, T, 10, 'rgba(24,14,60,0)', 'rgba(24,14,60,0.4)');
  });
}

/** 月の水殿：白い大理石。kind 0 円柱・1 大きな丸窓（桃と金の灯り） */
function palaceFace(T, H, kind) {
  return art(`lagoon:palace:${T}:${H}:${kind}`, T, H, (g) => {
    box(g, '#d9d1e8', 0, 0, T, H);
    box(g, '#f8f4ff', 0, 0, T, 12); box(g, '#e6c36c', 0, 12, T, 3); box(g, '#b8aed2', 0, 15, T, 3);
    for (let k = 0; k < 4; k++) { g.strokeStyle = '#e6c36c'; g.lineWidth = 1.6; g.beginPath(); g.arc((k + 0.5) * (T / 4), 20, 5, 0, Math.PI); g.stroke(); }
    if (kind === 0) {
      box(g, '#c5bbdb', 0, 30, T, H - 58);
      const gr = g.createLinearGradient(10, 0, T - 10, 0); gr.addColorStop(0, '#b1a7cc'); gr.addColorStop(0.3, '#fffdff'); gr.addColorStop(0.7, '#dcd4ea'); gr.addColorStop(1, '#978cb9');
      g.fillStyle = gr; g.fillRect(12, 44, T - 24, H - 86);
      for (const q of [20, 28, 36, 44]) box(g, 'rgba(96,84,140,0.22)', q, 46, 1.6, H - 90);
      box(g, '#fbf8ff', 6, 34, T - 12, 10); box(g, '#e6c36c', 6, 43, T - 12, 2); box(g, '#fbf8ff', 7, H - 44, T - 14, 12); box(g, '#a79dc4', 7, H - 33, T - 14, 2);
      decoHeart(g, T / 2, 38, 4, '#e98fb6');
    } else {
      const x0 = 9, x1 = T - 9, top = 40, sill = H - 62;
      g.fillStyle = '#fbf8ff'; arch(g, x0 - 5, x1 + 5, top - 5, sill + 3); g.fill();
      g.strokeStyle = '#e6c36c'; g.lineWidth = 1.6; arch(g, x0 - 2.5, x1 + 2.5, top - 2.5, sill + 1); g.stroke();
      g.save(); arch(g, x0, x1, top, sill); g.clip();
      const gr = g.createLinearGradient(0, top, 0, sill); gr.addColorStop(0, '#9a6ac0'); gr.addColorStop(0.45, '#f08fb8'); gr.addColorStop(1, '#ffd9a2'); g.fillStyle = gr; g.fillRect(x0, top, x1 - x0, sill - top);
      for (const s of [-1, 1]) { g.fillStyle = 'rgba(255,246,252,0.6)'; g.beginPath(); g.moveTo(T / 2 + s * 30, top); g.lineTo(T / 2 + s * 2, top); g.quadraticCurveTo(T / 2 + s * 5, sill - 46, T / 2 + s * 20, sill - 34); g.lineTo(T / 2 + s * 13, sill); g.lineTo(T / 2 + s * 30, sill); g.closePath(); g.fill(); }
      g.restore();
      box(g, '#fbf8ff', T / 2 - 1.2, top, 2.4, sill - top); box(g, '#fbf8ff', x0, top + 46, x1 - x0, 2.4);
      box(g, '#fbf8ff', 2, sill + 3, T - 4, 6); box(g, '#a79dc4', 2, sill + 9, T - 4, 2);
      for (let k = 0; k < 6; k++) { box(g, '#f1ebfa', 6 + k * 9.4, sill + 12, 4, 18); box(g, '#a79dc4', 9 + k * 9.4, sill + 12, 1.4, 18); }   // 窓の下の、小さな手すり
    }
    const f = H - 30; box(g, '#b7add0', 0, f, T, 30); box(g, '#fbf8ff', 0, f, T, 3); box(g, 'rgba(255,255,255,0.2)', 5, f + 8, T - 10, 14);
    fade(g, 0, H - 14, T, 14, 'rgba(24,14,60,0)', 'rgba(24,14,60,0.45)');
  });
}

/** 壁 1 マスの絵（T × 壁の高さ）。along：壁に沿った数え（正面は x・横の面は y） */
export function lagoonFace(T, x, y, terrain, side = false) {
  const H = lagoonWallH(terrain, 236), along = side ? y : x;
  if (terrain === 'glassHouse') return glassFace(T, H, Math.floor(hash(x, y, 81) * 8));
  if (terrain === 'moonPalace') return palaceFace(T, H, along % 3 === 0 ? 0 : 1);
  const h = houseOf(x, y), c = h ? Math.floor(hash(h.i, 5, 82) * HOUSE.length) : 0;
  const corner = h && (side ? y < h.r.y || y >= h.r.y + h.r.h : x < h.r.x || x >= h.r.x + h.r.w);
  return houseFace(T, H, c, corner ? 1 : 0, Math.floor(hash(x, y, 83) * 3));
}

/** 霧の奥の家の、窓の中（2026-12-31）：窓は紙の穴なので、奥の家では、もやを通らない空と水が、窓の形にくっきり見えていた。もやの濃い行だけ、灯りのついた部屋の色を、うしろに敷く */
export const lagoonPane = (T, H, terrain) => (terrain === 'glassHouse' || terrain === 'moonPalace' ? null : art(`lagoon:pane:${T}:${H}`, T, H, (g) => {
  const gr = g.createLinearGradient(0, 20, 0, H - 46);
  gr.addColorStop(0, '#8f7cc0'); gr.addColorStop(0.55, '#c99ac4'); gr.addColorStop(1, '#f6c9a8');
  g.fillStyle = gr; g.fillRect(0, 0, T, H);
}));
/** その行の窓に、部屋の色をどれだけ敷くか（もやの濃さから。なめらかに） */
export const paneK = (fog) => Math.max(0, Math.min(1, (fog - 0.25) / 0.3));

/** 壁の上の面・御殿の屋根 */
export function drawLagoonRoof(g, T, x, y, unseen, terrain) {
  const px = x * T, py = y * T;
  if (terrain === 'glassHouse') {   // ガラスの屋根のはし：すける
    box(g, 'rgba(190,214,246,0.24)', px, py, T, T);
    for (const q of [0, T / 2 - 1, T - 3]) { box(g, '#eef1fb', px + q, py, 3, T); box(g, '#eef1fb', px, py + q, T, 3); }
    if (unseen) box(g, 'rgba(8,4,30,0.4)', px, py, T, T);
    return;
  }
  const pal = terrain === 'moonPalace', c = pal ? ['#6d72b4', '#7c82c4', '#5a5f9e'] : ['#d98db0', '#e4a2c0', '#b96f96'];
  box(g, c[2], px, py, T, T);
  const w = T / 4;   // 花びらの形の瓦
  for (let r = 4; r >= -1; r--) for (let k = -1; k < 5; k++) {
    const cx = px + (k + (r % 2 ? 0.5 : 0) + 0.25) * w, cy = py + r * w * 0.95;
    g.save(); g.beginPath(); g.rect(px, py, T, T); g.clip();
    g.fillStyle = 'rgba(40,20,70,0.4)'; g.beginPath(); g.ellipse(cx, cy + 1.6, w * 0.5, w * 0.8, 0, 0, Math.PI); g.fill();
    g.fillStyle = hash(x * 4 + k, y * 4 + r, 84) < 0.5 ? c[0] : c[1]; g.beginPath(); g.ellipse(cx, cy, w * 0.5 - 0.6, w * 0.78, 0, 0, Math.PI); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(cx - w * 0.28, cy + 1, w * 0.4, 1.4); g.restore();
  }
  if (M) for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const d = decoOf(M, x + dx, y + dy), wall = !floorOf(M, x + dx, y + dy) && !waterOf(M, x + dx, y + dy) && d === DECO.NONE;
    if (wall) continue;
    const v = dx !== 0; box(g, '#f7f2fd', dx > 0 ? px + T - 7 : px, dy > 0 ? py + T - 7 : py, v ? 7 : T, v ? T : 7); box(g, pal ? '#e6c36c' : '#c9a5c6', dx < 0 ? px + 7 : dx > 0 ? px + T - 8.6 : px, dy < 0 ? py + 7 : dy > 0 ? py + T - 8.6 : py, v ? 1.6 : T, v ? T : 1.6);
  }
  if (unseen) box(g, 'rgba(8,4,30,0.4)', px, py, T, T);
}

/** 置き物の下・建物の下の床と、正面の絵（ui/districtView.js の drawDistrictWall から） */
export function drawLagoonWall(g, T, x, y, deco, face, terrain) {
  if (face) { const c = lagoonFace(T, x, y, terrain); g.drawImage(c, x * T, y * T, T, T); return true; }
  if (deco === DECO.LAKE || deco === DECO.FLOATLAMP || deco === DECO.BOAT) { paintLagoonWater(g, M, T, x, y); return true; }
  const under = deco === DECO.NONE ? (terrain === 'canalRow' ? DECO.PARLOR : terrain === 'glassHouse' ? DECO.TILEF : DECO.MARBLE) : underOf(M, x, y);
  drawLagoonFloor(g, M, T, x, y, under, terrain);
  if (deco !== DECO.NONE) { g.fillStyle = 'rgba(24,14,56,0.3)'; g.beginPath(); g.ellipse(x * T + T / 2, y * T + T * 0.58, T * 0.4, T * 0.28, 0, 0, Math.PI * 2); g.fill(); }
  return true;
}

