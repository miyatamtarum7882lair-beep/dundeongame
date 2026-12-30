// File: src/ui/manor3d.js
// ステージ 4「夢見の屋敷」の、廊下・玄関ホール・客室の作りこみ（2026-12-08）。ほかの部屋は、それぞれの *3d.js
//   前は、廊下（部屋を混ぜる 1 階・最後の階）と、玄関ホール・客室（どの階にもある始まりの部屋）が、無地の板の床と、縦縞だけの壁だった
//   床：
//     廊下：磨いたくるみの矢筈張り。まん中に、深い薔薇色の絨毯（壁ぎわは、板を見せて金の線）。部屋の戸口に、真鍮の敷居
//     玄関ホール：薔薇色がかった大理石（白い筋）と、黒い菱の象嵌。まん中に、金の縁の深紅の大きな敷物
//     客室：やわらかい薔薇色の毛足の絨毯。まん中に、丸い花の敷物
//     外の高窓の手前：格子の形の、青白い月明かり（窓に近いほど強い）
//   壁（手前の面。T × 壁の高さの絵。引き伸ばさない）：
//     廊下：葡萄色のダマスク模様の壁紙・金の回り縁・腰板。ところどころ、金の額の絵（夜の庭・貴婦人の影・薔薇の静物）・楕円の鏡・
//       花瓶の飾り棚（2026-12-29：前は両開きの扉の絵。入れる部屋に見えたので、やめた）・外の壁には、カーテンの掛かった高窓
//     玄関ホール：大理石の付け柱と、深紅のドレープ・大きな金の額の肖像（影絵）
//     客室：淡い薔薇色の小花の壁紙・ストライプ・レースのカーテンの窓・化粧台の鏡
//   どれも 1 度だけ描いて、しまう（room3dKit.cachedArt）。床の絵も、マスごとに覚えておかれる（dungeonView.tileSlot）
//   決まった場所は dungeon/mansionRooms.mansionFloorDecor（廊下の絨毯・戸口・窓・月明かり・敷物）
import { cachedArt, wallOfKindAt } from './room3dKit.js';
import { winSky } from './atmosphere.js';   // 窓の外の空は、その階の時刻（2026-12-24）
import { hashRoom } from './cellHash.js';
import { decoHeart } from './drawKit.js';
import { TILE } from '../dungeon/tiles.js';

const GOLD = '#d9a441';
const GOLD_D = '#8a6420';

const decorOf = (exp) => exp?.mansion?.decor ?? null;

// ================= 床（真上から） =================

/** 屋敷の、ふつうの床（廊下・玄関ホール・客室）。kind：'hall' | 'guest' | null（廊下）。描いたら true */
export function drawManorFloor(g, exp, map, x, y, T, kind) {
  const px = x * T;
  const py = y * T;
  const D = decorOf(exp);
  const i = y * map.w + x;
  if (kind === 'hall') drawMarble(g, px, py, T, x, y);
  else if (kind === 'guest') drawPlush(g, px, py, T, x, y);
  else drawParquet(g, px, py, T, x, y);
  if (!D) return true;
  // 敷物（玄関ホール・客室）
  if (kind && D.rugs?.length) {
    const rug = D.rugs.find((q) => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1);
    if (rug) { const img = rugImage(T, rug); if (img) g.drawImage(img, (x - rug.x0) * T, (y - rug.y0) * T, T, T, px, py, T, T); }
  }
  if (!kind && D.runner?.[i]) drawRunner(g, px, py, T, map, D, x, y);
  const mo = D.moon?.[i] ?? 0;
  if (mo && !winSky.on) drawMoon(g, px, py, T, mo);   // 2026-12-24：窓の光は、ui/windowLight.js が時刻に合わせて描く
  const s = D.sill?.[i] ?? 0;
  if (s) drawSill(g, px, py, T, s);
  return true;
}

/** 磨いたくるみの矢筈張り（廊下） */
function drawParquet(g, px, py, T, x, y) {
  g.fillStyle = '#3a2418';
  g.fillRect(px, py, T, T);
  const B = 8;   // 板の幅
  const L = 24;  // 板の長さ
  g.save();
  g.beginPath(); g.rect(px, py, T, T); g.clip();
  // 斜めの板を、ジグザグに（ワールドの座標で続くように）
  const wx0 = x * T;
  const wy0 = y * T;
  for (let col = Math.floor((wx0 - L) / L) * L; col < wx0 + T + L; col += L) {
    const k = Math.round(col / L);
    for (let row = Math.floor((wy0 - L) / B) * B; row < wy0 + T + L; row += B) {
      const r = Math.round(row / B);
      const shade = hashRoom(k, r, 41);
      g.fillStyle = shade < 0.33 ? '#4a2e1e' : shade < 0.66 ? '#44291b' : '#503321';
      const ox = col - wx0 + px;
      const oy = row - wy0 + py;
      g.beginPath();
      if (k % 2 === 0) { g.moveTo(ox, oy); g.lineTo(ox + L, oy + L / 2); g.lineTo(ox + L, oy + L / 2 + B - 1); g.lineTo(ox, oy + B - 1); }
      else { g.moveTo(ox, oy + L / 2); g.lineTo(ox + L, oy); g.lineTo(ox + L, oy + B - 1); g.lineTo(ox, oy + L / 2 + B - 1); }
      g.closePath();
      g.fill();
    }
  }
  g.restore();
  // 艶（ななめの、ぼんやりした光）
  const gr = g.createLinearGradient(px, py, px + T, py + T);
  gr.addColorStop(0, 'rgba(255,220,200,0.05)');
  gr.addColorStop(0.5, 'rgba(255,220,200,0)');
  gr.addColorStop(1, 'rgba(0,0,0,0.08)');
  g.fillStyle = gr;
  g.fillRect(px, py, T, T);
}

/** 薔薇色がかった大理石と、黒い菱の象嵌（玄関ホール） */
function drawMarble(g, px, py, T, x, y) {
  const even = (x + y) % 2 === 0;
  g.fillStyle = even ? '#d6b8c4' : '#c9a8b6';
  g.fillRect(px, py, T, T);
  // 筋（ワールドで続く、ゆるい曲線）
  g.strokeStyle = 'rgba(150,90,110,0.28)';
  g.lineWidth = 1;
  for (let k = 0; k < 3; k++) {
    const a = hashRoom(x, y, 60 + k);
    const sy = py + a * T;
    g.beginPath();
    g.moveTo(px, sy);
    g.bezierCurveTo(px + T * 0.3, sy + (hashRoom(x, y, 70 + k) - 0.5) * 30, px + T * 0.7, sy + (hashRoom(x, y, 80 + k) - 0.5) * 30, px + T, sy + (hashRoom(x + 1, y, 60 + k) - 0.5) * 10);
    g.stroke();
  }
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.beginPath(); g.moveTo(px + hashRoom(x, y, 90) * T, py); g.lineTo(px + hashRoom(x, y, 91) * T, py + T); g.stroke();
  // 目地
  g.fillStyle = 'rgba(120,70,90,0.35)';
  g.fillRect(px, py, T, 1);
  g.fillRect(px, py, 1, T);
  // 四すみの黒い菱（4 マスの角で、1 つの菱になる）
  g.fillStyle = '#2a1420';
  const d = 9;
  for (const [cx, cy] of [[px, py], [px + T, py], [px, py + T], [px + T, py + T]]) {
    g.beginPath(); g.moveTo(cx, cy - d); g.lineTo(cx + d, cy); g.lineTo(cx, cy + d); g.lineTo(cx - d, cy); g.closePath(); g.fill();
  }
  g.fillStyle = GOLD;
  for (const [cx, cy] of [[px, py], [px + T, py], [px, py + T], [px + T, py + T]]) { g.fillRect(cx - 1, cy - 1, 2, 2); }
}

/** やわらかい薔薇色の絨毯（客室） */
function drawPlush(g, px, py, T, x, y) {
  g.fillStyle = '#7a3556';
  g.fillRect(px, py, T, T);
  for (let k = 0; k < 22; k++) {
    g.fillStyle = hashRoom(x * 5 + k, y, 51) < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,200,225,0.06)';
    g.fillRect(px + Math.floor(hashRoom(k, x, 52 + y) * (T - 3)), py + Math.floor(hashRoom(y, k, 53 + x) * (T - 2)), 3, 2);
  }
  // 小さな地模様（ハートの点）
  if ((x + y * 2) % 3 === 0) decoHeart(g, px + T / 2, py + T / 2, 3.2, 'rgba(255,170,210,0.22)');
}

/** 廊下の絨毯：となりが壁（か段・置き物）の辺だけ、板を見せて金の線 */
function drawRunner(g, px, py, T, map, D, x, y) {
  const R = (dx, dy) => { const xx = x + dx; const yy = y + dy; return xx >= 0 && yy >= 0 && xx < map.w && yy < map.h && (D.runner[yy * map.w + xx] || map.tiles[yy * map.w + xx] !== TILE.WALL); };
  const m = Math.round(T * 0.14);
  const n = R(0, -1); const s = R(0, 1); const w = R(-1, 0); const e = R(1, 0);
  const x0 = px + (w ? 0 : m); const x1 = px + T - (e ? 0 : m);
  const y0 = py + (n ? 0 : m); const y1 = py + T - (s ? 0 : m);
  g.fillStyle = '#6a1530';
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
  // 内角（ななめが壁）：その角だけ板を見せない（絨毯の角がそろう）
  // 毛足
  for (let k = 0; k < 10; k++) {
    g.fillStyle = hashRoom(x * 3 + k, y, 61) < 0.5 ? 'rgba(0,0,0,0.09)' : 'rgba(255,190,215,0.05)';
    g.fillRect(x0 + Math.floor(hashRoom(k, x, 62 + y) * Math.max(1, x1 - x0 - 3)), y0 + Math.floor(hashRoom(y, k, 63 + x) * Math.max(1, y1 - y0 - 2)), 3, 2);
  }
  // 金の縁（壁の側）と、内側の細い桃色の線
  g.fillStyle = GOLD;
  if (!n) g.fillRect(x0, y0, x1 - x0, 2);
  if (!s) g.fillRect(x0, y1 - 2, x1 - x0, 2);
  if (!w) g.fillRect(x0, y0, 2, y1 - y0);
  if (!e) g.fillRect(x1 - 2, y0, 2, y1 - y0);
  g.fillStyle = 'rgba(255,143,192,0.45)';
  if (!n) g.fillRect(x0 + (w ? 0 : 5), y0 + 5, x1 - x0 - (w ? 0 : 5) - (e ? 0 : 5), 1);
  if (!s) g.fillRect(x0 + (w ? 0 : 5), y1 - 6, x1 - x0 - (w ? 0 : 5) - (e ? 0 : 5), 1);
  if (!w) g.fillRect(x0 + 5, y0 + (n ? 0 : 5), 1, y1 - y0 - (n ? 0 : 5) - (s ? 0 : 5));
  if (!e) g.fillRect(x1 - 6, y0 + (n ? 0 : 5), 1, y1 - y0 - (n ? 0 : 5) - (s ? 0 : 5));
  // 地のハートの連なり（ひとつおき）
  if ((x + y) % 2 === 0) decoHeart(g, px + T / 2, py + T / 2, 4.5, 'rgba(255,150,200,0.35)');
  else { g.fillStyle = 'rgba(217,164,65,0.35)'; g.fillRect(px + T / 2 - 1.5, py + T / 2 - 1.5, 3, 3); }
}

/** 部屋の戸口の、真鍮の敷居（部屋の側の辺） */
function drawSill(g, px, py, T, b) {
  const th = 5;
  const paint = (x, y, w, h) => {
    g.fillStyle = '#6a4a1a'; g.fillRect(x, y, w, h);
    g.fillStyle = '#e8c06a'; g.fillRect(x, y + (h > w ? 0 : 1), w > h ? w : 2, w > h ? 2 : h);
  };
  if (b & 1) paint(px, py, T, th);
  if (b & 2) paint(px, py + T - th, T, th);
  if (b & 4) paint(px, py, th, T);
  if (b & 8) paint(px + T - th, py, th, T);
}

/** 高窓からの月明かり（窓に近いほど強い。格子の影） */
function drawMoon(g, px, py, T, k) {
  const a = [0, 0.05, 0.085, 0.12][k];
  g.save();
  g.globalCompositeOperation = 'lighter';
  const gr = g.createLinearGradient(0, py, 0, py + T);
  gr.addColorStop(0, `rgba(175,180,255,${a.toFixed(3)})`);
  gr.addColorStop(1, `rgba(175,180,255,${(a * 0.65).toFixed(3)})`);
  g.fillStyle = gr;
  const sh = (3 - k) * 3;
  g.beginPath(); g.moveTo(px + 10 - sh, py); g.lineTo(px + T - 10 + sh, py); g.lineTo(px + T - 7 + sh + 3, py + T); g.lineTo(px + 7 - sh - 3, py + T); g.closePath(); g.fill();
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = `rgba(20,10,40,${(a * 1.3).toFixed(3)})`;
  g.fillRect(px + T / 2 - 1, py, 2, T);
  if (k === 2) g.fillRect(px + 10, py + T / 2 - 1, T - 20, 2);
  g.restore();
}

// ---- 敷物（玄関ホール：深紅と金の長方形／客室：丸い花の敷物） ----
const RUGS = [
  { field: '#6e1230', field2: '#86203e', band: '#2a0612', gold: GOLD, motif: '#ff8fc0', light: '#ffd6ec' },
  { field: '#c86a92', field2: '#dc87a8', band: '#7a2a50', gold: '#ffe0a0', motif: '#fff0f6', light: '#ffffff' },
  { field: '#5a2a6e', field2: '#6e3a84', band: '#2a1034', gold: '#e0c8ff', motif: '#ff9fd0', light: '#fff0ff' }
];
function rugImage(T, rug) {
  return cachedArt(`manorRug:${rug.x0},${rug.y0},${rug.x1},${rug.y1},${rug.pal},${T}`, (rug.x1 - rug.x0 + 1) * T, (rug.y1 - rug.y0 + 1) * T, (g, W, H) => {
    const P = RUGS[rug.pal % RUGS.length];
    if (rug.pal === 0) {
      // 長方形：外の帯・金の線・ハートの唐草・菱の地・まん中の紋章
      const m = 6;
      g.fillStyle = P.band; g.fillRect(m, m, W - m * 2, H - m * 2);
      g.strokeStyle = P.gold; g.lineWidth = 2; g.strokeRect(m + 3, m + 3, W - m * 2 - 6, H - m * 2 - 6);
      g.globalAlpha = 0.55;
      for (let x = m + 18; x < W - m - 12; x += 22) { decoHeart(g, x, m + 11, 3.5, P.motif); decoHeart(g, x, H - m - 11, 3.5, P.motif); }
      for (let y = m + 22; y < H - m - 14; y += 22) { decoHeart(g, m + 11, y, 3.5, P.motif); decoHeart(g, W - m - 11, y, 3.5, P.motif); }
      g.globalAlpha = 1;
      const fx = m + 20; const fy = m + 20; const fw = W - fx * 2; const fh = H - fy * 2;
      const gr = g.createRadialGradient(W / 2, H / 2, 4, W / 2, H / 2, Math.max(fw, fh) * 0.7);
      gr.addColorStop(0, P.field2); gr.addColorStop(1, P.field);
      g.fillStyle = gr; g.fillRect(fx, fy, fw, fh);
      g.save(); g.beginPath(); g.rect(fx, fy, fw, fh); g.clip();
      g.strokeStyle = 'rgba(255,214,236,0.09)'; g.lineWidth = 1;
      for (let k = -fh; k < fw; k += 18) { g.beginPath(); g.moveTo(fx + k, fy); g.lineTo(fx + k + fh, fy + fh); g.stroke(); g.beginPath(); g.moveTo(fx + k + fh, fy); g.lineTo(fx + k, fy + fh); g.stroke(); }
      g.restore();
      g.strokeStyle = P.gold; g.lineWidth = 1.5; g.strokeRect(fx, fy, fw, fh);
      const R = Math.min(fw, fh) * 0.32;
      if (R > 10) {
        g.strokeStyle = P.gold; g.lineWidth = 2;
        g.beginPath(); g.ellipse(W / 2, H / 2, R * 1.45, R * 1.05, 0, 0, Math.PI * 2); g.stroke();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          g.fillStyle = k % 2 ? P.motif : P.gold; g.globalAlpha = 0.5;
          g.beginPath(); g.ellipse(W / 2 + Math.cos(a) * R * 0.95, H / 2 + Math.sin(a) * R * 0.7, R * 0.22, R * 0.1, a, 0, Math.PI * 2); g.fill();
        }
        g.globalAlpha = 1;
        decoHeart(g, W / 2, H / 2 + R * 0.05, R * 0.55, P.motif);
        decoHeart(g, W / 2, H / 2 + R * 0.05, R * 0.24, P.light);
      }
      g.fillStyle = P.light; g.globalAlpha = 0.5;
      for (let y = m + 2; y < H - m - 2; y += 3) { g.fillRect(m - 4, y, 4, 1); g.fillRect(W - m, y, 4, 1); }
      g.globalAlpha = 1;
    } else {
      // 楕円：花びらの縁取り・花輪・まん中のハート
      const cx = W / 2; const cy = H / 2; const rx = W / 2 - 8; const ry = H / 2 - 8;
      g.fillStyle = P.band; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill();
      const gr = g.createRadialGradient(cx, cy, 4, cx, cy, Math.max(rx, ry));
      gr.addColorStop(0, P.field2); gr.addColorStop(1, P.field);
      g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, rx - 8, ry - 8, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = P.gold; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, cy, rx - 4, ry - 4, 0, 0, Math.PI * 2); g.stroke();
      const n = Math.max(10, Math.round((rx + ry) / 9));
      for (let k = 0; k < n; k++) {   // 花輪
        const a = (k / n) * Math.PI * 2;
        const qx = cx + Math.cos(a) * (rx - 20); const qy = cy + Math.sin(a) * (ry - 20);
        g.fillStyle = k % 3 === 0 ? P.motif : 'rgba(255,255,255,0.55)';
        for (let p = 0; p < 5; p++) { const b = (p / 5) * Math.PI * 2; g.beginPath(); g.arc(qx + Math.cos(b) * 3, qy + Math.sin(b) * 3, 2.4, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = P.gold; g.beginPath(); g.arc(qx, qy, 1.5, 0, Math.PI * 2); g.fill();
      }
      const R = Math.min(rx, ry) * 0.38;
      if (R > 8) { decoHeart(g, cx, cy, R * 0.8, P.band); decoHeart(g, cx, cy, R * 0.6, P.motif); decoHeart(g, cx, cy - 1, R * 0.25, P.light); }
      g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1;
      for (let k = 1; k < 4; k++) { g.beginPath(); g.ellipse(cx, cy, (rx - 8) * k / 4.4 + R, (ry - 8) * k / 4.4 + R * 0.7, 0, 0, Math.PI * 2); g.stroke(); }
    }
  });
}

// ================= 壁（手前の面） =================

/**
 * 廊下・玄関ホール・客室の壁の絵（ほかの部屋の壁でなければ）。{ face, cap, side } か null
 *   side：横の面（窓・扉の絵を横に貼らない）
 */
export function manorWallArt(exp, map, T, WH, x, y, torch) {
  if (!exp?.mansion) return null;
  const i = y * map.w + x;
  const D = decorOf(exp);
  const win = Boolean(D?.windows?.has(i));
  if (wallOfKindAt(exp, map, 'hall', x, y)) {
    const v = win ? 'win' : (x % 2 === 0 ? 'pilaster' : torch ? 'drape' : hashRoom(x, y, 7) < 0.5 ? 'portrait' : 'drape');
    return { face: hallFace(T, WH, v, x), cap: capArt(T, '#2a1020'), side: hallFace(T, WH, 'pilaster', 0), noTorch: v === 'win' || v === 'pilaster' };
  }
  if (wallOfKindAt(exp, map, 'guest', x, y)) {
    const v = win ? 'win' : torch ? 'plain' : guestVariant(x, y);
    return { face: guestFace(T, WH, v, x + y), cap: capArt(T, '#3a1a2a'), side: guestFace(T, WH, 'plain', 0), noTorch: v === 'win' };
  }
  if (exp.mansion.theme) return null;   // 部屋をまるごと広げた階：廊下の壁は、その部屋の壁（ほかで描く）
  const v = win ? 'win' : torch ? 'plain' : corridorVariant(map, x, y);
  return { face: corridorFace(T, WH, v, (x * 3 + y) % 4), cap: capArt(T, '#2a1024'), side: corridorFace(T, WH, 'plain', 0), noTorch: v === 'win' };
}

// 飾りは、となりと続かないように（左のとなりが飾りなら、無地）
function corridorRaw(x, y) {
  const h = hashRoom(x, y, 811);
  return h < 0.13 ? 'painting' : h < 0.22 ? 'mirror' : h < 0.28 ? 'shelf' : 'plain';
}
function corridorVariant(map, x, y) {
  const v = corridorRaw(x, y);
  if (v === 'plain') return v;
  if (corridorRaw(x - 1, y) !== 'plain' && map.tiles[y * map.w + x - 1] === TILE.WALL) return 'plain';
  return v;
}
function guestVariant(x, y) {
  const h = hashRoom(x, y, 821);
  if (h < 0.16) return 'vanity';
  if (h < 0.3 && hashRoom(x - 1, y, 821) >= 0.3) return 'frames';
  return 'plain';
}

function capArt(T, col) {
  return cachedArt(`manor:cap:${T}:${col}`, T, T, (g) => {
    g.fillStyle = col;
    g.fillRect(0, 0, T, T);
    g.fillStyle = GOLD_D;
    g.fillRect(0, T - 4, T, 3);
    g.fillStyle = 'rgba(217,164,65,0.4)';
    g.fillRect(0, 0, T, 1);
  });
}

// ---- 廊下の壁 ----
const CROWN = 22;   // 回り縁の高さ
const WAINS = 46;   // 腰板の高さ

/** 葡萄色のダマスク：x が変わっても、模様がつながる（1 マスで 2 つの模様） */
function damask(g, T, WH, base, base2, ink, top, bot) {
  const gr = g.createLinearGradient(0, top, 0, bot);
  gr.addColorStop(0, base);
  gr.addColorStop(1, base2);
  g.fillStyle = gr;
  g.fillRect(0, top, T, bot - top);
  g.fillStyle = ink;
  for (let row = 0, yy = top + 14; yy < bot - 8; row++, yy += 30) {
    for (let k = 0; k < 2; k++) {
      const cx = (row % 2 ? 0 : T / 4) + k * (T / 2);
      // 百合の紋（ハートを 3 つ・茎）
      decoHeart(g, cx, yy, 4.2, ink);
      g.beginPath(); g.ellipse(cx - 5, yy + 6, 3.2, 1.6, -0.6, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(cx + 5, yy + 6, 3.2, 1.6, 0.6, 0, Math.PI * 2); g.fill();
      g.fillRect(cx - 0.5, yy + 3, 1, 9);
      g.beginPath(); g.arc(cx, yy - 7, 1.4, 0, Math.PI * 2); g.fill();
    }
  }
}
function crownAndWainscot(g, T, WH, dark, panel) {
  // 回り縁
  g.fillStyle = '#2a0e20';
  g.fillRect(0, 0, T, CROWN);
  g.fillStyle = GOLD_D; g.fillRect(0, CROWN - 6, T, 2);
  g.fillStyle = GOLD; g.fillRect(0, CROWN - 3, T, 3);
  g.fillStyle = 'rgba(217,164,65,0.45)';
  for (let k = 3; k < T; k += 8) g.fillRect(k, 7, 4, 5);   // 歯飾り
  // 腰板
  const y0 = WH - WAINS;
  g.fillStyle = dark;
  g.fillRect(0, y0, T, WAINS);
  g.fillStyle = GOLD; g.fillRect(0, y0 - 2, T, 3);   // 腰の見切り
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, y0 + 1, T, 2);
  g.strokeStyle = panel; g.lineWidth = 1.5;
  g.strokeRect(6, y0 + 8, T / 2 - 9, WAINS - 18);
  g.strokeRect(T / 2 + 3, y0 + 8, T / 2 - 9, WAINS - 18);
  g.fillStyle = 'rgba(255,255,255,0.05)';
  g.fillRect(7, y0 + 9, T / 2 - 11, 2);
  g.fillRect(T / 2 + 4, y0 + 9, T / 2 - 11, 2);
  // 幅木
  g.fillStyle = '#1a0810'; g.fillRect(0, WH - 6, T, 6);
}
function goldFrame(g, x, y, w, h, t = 4) {
  g.fillStyle = '#5a3a10'; g.fillRect(x - t, y - t, w + t * 2, h + t * 2);
  g.fillStyle = GOLD; g.fillRect(x - t + 1, y - t + 1, w + t * 2 - 2, h + t * 2 - 2);
  g.fillStyle = '#f2d98a'; g.fillRect(x - t + 1, y - t + 1, w + t * 2 - 2, 1.5);
  g.fillStyle = GOLD_D; g.fillRect(x - 1, y - 1, w + 2, h + 2);
}
function corridorFace(T, WH, v, s) {
  return cachedArt(`manor:corr:${T}:${WH}:${v}:${v === 'plain' ? 0 : s}${v === 'win' ? `:${winSky.id}` : ''}`, T, WH, (g) => {
    damask(g, T, WH, '#4a1a3a', '#3a1230', 'rgba(255,170,210,0.09)', CROWN, WH - WAINS);
    // 壁紙の縦のつなぎ目と、上の陰り
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, CROWN, 1, WH - WAINS - CROWN);
    const sh = g.createLinearGradient(0, CROWN, 0, CROWN + 30);
    sh.addColorStop(0, 'rgba(0,0,0,0.35)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sh; g.fillRect(0, CROWN, T, 30);
    crownAndWainscot(g, T, WH, '#2e1420', 'rgba(217,164,65,0.4)');
    const top = CROWN + 10;
    const bot = WH - WAINS - 8;
    if (v === 'painting') paintingArt(g, T, top, bot, s);
    else if (v === 'mirror') mirrorArt(g, T, top, bot);
    else if (v === 'shelf') shelfArt(g, T, top, bot, s);
    else if (v === 'win') windowArt(g, T, WH, 'corr');
  });
}

/** 金の額の絵：0 夜の庭と月・1 貴婦人の影・2 薔薇の静物・3 桃色の湖 */
function paintingArt(g, T, top, bot, s) {
  const w = T - 22;
  const h = Math.min((bot - top) * 0.72, w * 1.3);
  const x = 11;
  const y = top + ((bot - top) - h) * 0.4;
  goldFrame(g, x, y, w, h);
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  if (s === 0) {
    const sky = g.createLinearGradient(0, y, 0, y + h);
    sky.addColorStop(0, '#1a1438'); sky.addColorStop(1, '#4a2a5a');
    g.fillStyle = sky; g.fillRect(x, y, w, h);
    g.fillStyle = '#fff3c8'; g.beginPath(); g.arc(x + w * 0.7, y + h * 0.25, w * 0.12, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1e2a1e';
    g.beginPath(); g.moveTo(x, y + h * 0.75); g.quadraticCurveTo(x + w * 0.3, y + h * 0.55, x + w * 0.6, y + h * 0.72); g.quadraticCurveTo(x + w * 0.85, y + h * 0.62, x + w, y + h * 0.7); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.closePath(); g.fill();
    for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#ff8fc0' : '#ffd0e6'; g.beginPath(); g.arc(x + 4 + hashRoom(k, 3) * (w - 8), y + h * 0.8 + hashRoom(3, k) * h * 0.15, 1.6, 0, Math.PI * 2); g.fill(); }
  } else if (s === 1) {
    // 貴婦人の影絵（横顔・結い上げた髪・肩のライン）
    g.fillStyle = '#f0d6e0'; g.fillRect(x, y, w, h);
    const gr = g.createRadialGradient(x + w / 2, y + h * 0.45, 2, x + w / 2, y + h * 0.45, w * 0.7);
    gr.addColorStop(0, 'rgba(255,200,225,0.9)'); gr.addColorStop(1, 'rgba(200,120,160,0.6)');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.fillStyle = '#3a1030';
    const cx = x + w * 0.5; const cy = y + h * 0.42; const r = w * 0.2;
    g.beginPath();
    g.ellipse(cx - r * 0.1, cy - r * 1.15, r * 0.75, r * 0.6, 0, 0, Math.PI * 2);   // 結い髪
    g.fill();
    g.beginPath();
    g.moveTo(cx - r * 0.6, cy - r * 0.9);
    g.quadraticCurveTo(cx + r * 0.75, cy - r * 1.1, cx + r * 0.7, cy - r * 0.2);   // 額・鼻
    g.lineTo(cx + r * 0.95, cy + r * 0.05);
    g.lineTo(cx + r * 0.7, cy + r * 0.25);
    g.quadraticCurveTo(cx + r * 0.8, cy + r * 0.45, cx + r * 0.55, cy + r * 0.6);   // 唇・顎
    g.quadraticCurveTo(cx + r * 0.25, cy + r * 0.85, cx + r * 0.2, cy + r * 1.2);   // 首
    g.quadraticCurveTo(cx + r * 1.6, cy + r * 1.5, cx + r * 1.9, y + h);   // 肩
    g.lineTo(cx - r * 1.9, y + h);
    g.quadraticCurveTo(cx - r * 1.4, cy + r * 1.4, cx - r * 0.5, cy + r * 1.1);
    g.quadraticCurveTo(cx - r * 1.0, cy + r * 0.2, cx - r * 0.6, cy - r * 0.9);
    g.closePath(); g.fill();
    decoHeart(g, cx + r * 0.2, cy + r * 1.55, 2.4, '#ff6fae');   // 首飾り
  } else if (s === 2) {
    g.fillStyle = '#2a1a22'; g.fillRect(x, y, w, h);
    g.fillStyle = '#6a4a3a'; g.fillRect(x, y + h * 0.78, w, h * 0.22);   // 卓
    g.fillStyle = '#c8b8d8';
    g.beginPath(); g.moveTo(x + w * 0.38, y + h * 0.78); g.quadraticCurveTo(x + w * 0.3, y + h * 0.55, x + w * 0.44, y + h * 0.48); g.lineTo(x + w * 0.56, y + h * 0.48); g.quadraticCurveTo(x + w * 0.7, y + h * 0.55, x + w * 0.62, y + h * 0.78); g.closePath(); g.fill();
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI - Math.PI;
      const bx = x + w * 0.5 + Math.cos(a) * w * 0.22; const by = y + h * 0.4 + Math.sin(a) * h * 0.18;
      g.fillStyle = k % 2 ? '#ff6fae' : '#e0306e'; g.beginPath(); g.arc(bx, by, w * 0.09, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,220,235,0.5)'; g.beginPath(); g.arc(bx - 1, by - 1, w * 0.035, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#ff9fc8'; g.beginPath(); g.ellipse(x + w * 0.8, y + h * 0.82, 4, 2, 0.3, 0, Math.PI * 2); g.fill();   // 落ちた花びら
  } else {
    const sky = g.createLinearGradient(0, y, 0, y + h);
    sky.addColorStop(0, '#ffb0d0'); sky.addColorStop(0.55, '#ffe0ea'); sky.addColorStop(0.56, '#c86a9a'); sky.addColorStop(1, '#6a2a5a');
    g.fillStyle = sky; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,0.6)';
    for (let k = 0; k < 4; k++) g.fillRect(x + 4 + hashRoom(k, 9) * (w - 14), y + h * (0.6 + k * 0.08), 8, 1);
    g.fillStyle = '#4a1a40'; g.beginPath(); g.moveTo(x, y + h * 0.56); g.lineTo(x + w * 0.25, y + h * 0.4); g.lineTo(x + w * 0.45, y + h * 0.56); g.closePath(); g.fill();
    decoHeart(g, x + w * 0.7, y + h * 0.3, 4, 'rgba(255,111,174,0.8)');
  }
  // ニスの艶
  g.fillStyle = 'rgba(255,255,255,0.08)';
  g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.4, y); g.lineTo(x, y + h * 0.5); g.closePath(); g.fill();
  g.restore();
  // 額の上の小さなランプ（真鍮）
  g.fillStyle = '#8a6420'; g.fillRect(x + w / 2 - 8, y - 9, 16, 3);
  g.fillStyle = 'rgba(255,230,170,0.18)'; g.beginPath(); g.moveTo(x + w / 2 - 8, y - 6); g.lineTo(x + w / 2 + 8, y - 6); g.lineTo(x + w + 4, y + h * 0.5); g.lineTo(x - 4, y + h * 0.5); g.closePath(); g.fill();
}

/** 楕円の鏡：金の飾り枠・桃色にくもる鏡面・斜めの光・上にハートの紋 */
function mirrorArt(g, T, top, bot) {
  const cx = T / 2;
  const rx = T * 0.3;
  const ry = Math.min((bot - top) * 0.36, rx * 1.6);
  const cy = top + (bot - top) * 0.5;
  g.fillStyle = '#5a3a10'; g.beginPath(); g.ellipse(cx, cy, rx + 6, ry + 6, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = GOLD; g.beginPath(); g.ellipse(cx, cy, rx + 5, ry + 5, 0, 0, Math.PI * 2); g.fill();
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.fillStyle = '#f2d98a'; g.beginPath(); g.arc(cx + Math.cos(a) * (rx + 4), cy + Math.sin(a) * (ry + 4), 1.6, 0, Math.PI * 2); g.fill(); }
  const gr = g.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
  gr.addColorStop(0, '#d8c0e0'); gr.addColorStop(0.45, '#8a6a9a'); gr.addColorStop(1, '#4a2a5a');
  g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill();
  g.save();
  g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.clip();
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.beginPath(); g.moveTo(cx - rx, cy - ry * 0.2); g.lineTo(cx - rx * 0.4, cy - ry); g.lineTo(cx - rx * 0.15, cy - ry); g.lineTo(cx - rx, cy + ry * 0.15); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.18)';
  g.beginPath(); g.moveTo(cx - rx * 0.2, cy + ry); g.lineTo(cx + rx, cy - ry * 0.1); g.lineTo(cx + rx, cy + ry * 0.1); g.lineTo(cx + rx * 0.1, cy + ry); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,111,174,0.18)'; g.beginPath(); g.ellipse(cx + rx * 0.2, cy + ry * 0.35, rx * 0.5, ry * 0.3, 0, 0, Math.PI * 2); g.fill();   // 映りこんだ桃色の灯り
  g.restore();
  decoHeart(g, cx, cy - ry - 9, 5.5, GOLD);
  decoHeart(g, cx, cy - ry - 9, 3, '#ff6fae');
}

/** 飾り棚：大理石の棚板と金の持ち送り。上に、薔薇を生けた花瓶（s が奇数なら、香水びん 3 本） */
function shelfArt(g, T, top, bot, s) {
  const cx = T / 2, y = top + (bot - top) * 0.74;
  // うしろの、金の線の飾り（丸い額）
  g.strokeStyle = 'rgba(217,164,65,0.55)'; g.lineWidth = 1.6;
  g.beginPath(); g.ellipse(cx, y - 30, 25, 33, 0, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(217,164,65,0.25)'; g.lineWidth = 1;
  g.beginPath(); g.ellipse(cx, y - 30, 21, 29, 0, 0, Math.PI * 2); g.stroke();
  // 棚板と持ち送り
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(cx - 21, y + 6, 44, 4);
  g.fillStyle = '#e6d8e0'; g.fillRect(cx - 23, y, 46, 5);
  g.fillStyle = '#fff6fa'; g.fillRect(cx - 23, y, 46, 1.4);
  g.fillStyle = GOLD;
  for (const side of [-1, 1]) { g.beginPath(); g.moveTo(cx + side * 17, y + 5); g.quadraticCurveTo(cx + side * 16, y + 15, cx + side * 8, y + 17); g.lineTo(cx + side * 11, y + 5); g.closePath(); g.fill(); }
  decoHeart(g, cx, y + 13, 3.4, '#ff6fae');
  if (s % 2 === 0) {
    // 花瓶
    const vg = g.createLinearGradient(cx - 9, 0, cx + 9, 0);
    vg.addColorStop(0, '#8a6a9a'); vg.addColorStop(0.4, '#f4e8f6'); vg.addColorStop(1, '#9a7aaa');
    g.fillStyle = vg;
    g.beginPath(); g.moveTo(cx - 5, y); g.quadraticCurveTo(cx - 13, y - 11, cx - 5, y - 20); g.lineTo(cx - 6, y - 24); g.lineTo(cx + 6, y - 24); g.lineTo(cx + 5, y - 20); g.quadraticCurveTo(cx + 13, y - 11, cx + 5, y); g.closePath(); g.fill();
    decoHeart(g, cx, y - 10, 3.2, '#e0407a');
    // 薔薇と葉
    for (let k = 0; k < 9; k++) { const a = Math.PI + (k / 8) * Math.PI; g.fillStyle = k % 2 ? '#2f5a34' : '#3f7a44'; g.beginPath(); g.ellipse(cx + Math.cos(a) * 14, y - 29 + Math.sin(a) * 11, 5, 2.6, a, 0, Math.PI * 2); g.fill(); }
    for (const [dx, dy, r, c] of [[-11, -32, 5, '#e0306e'], [10, -33, 5, '#ff6fae'], [0, -29, 5.4, '#ff8fc0'], [-5, -41, 5, '#ff6fae'], [6, -42, 4.8, '#e0306e'], [0, -50, 4.4, '#ffb0d0']]) {
      g.fillStyle = c; g.beginPath(); g.arc(cx + dx, y + dy, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(90,0,40,0.4)'; g.lineWidth = 0.9; g.beginPath(); g.arc(cx + dx, y + dy, r * 0.55, 0.3, Math.PI * 1.7); g.stroke();
      g.fillStyle = 'rgba(255,240,248,0.5)'; g.beginPath(); g.arc(cx + dx - r * 0.3, y + dy - r * 0.35, r * 0.24, 0, Math.PI * 2); g.fill();
    }
    return;
  }
  // 香水びん 3 本
  for (const [dx, w, h, c] of [[-13, 9, 17, '#c86ab0'], [0, 11, 25, '#ff8fc4'], [13, 9, 14, '#a88ae0']]) {
    g.fillStyle = c; g.globalAlpha = 0.9; g.beginPath(); g.moveTo(cx + dx - w / 2, y); g.lineTo(cx + dx - w / 2, y - h * 0.7); g.quadraticCurveTo(cx + dx, y - h * 1.1, cx + dx + w / 2, y - h * 0.7); g.lineTo(cx + dx + w / 2, y); g.closePath(); g.fill(); g.globalAlpha = 1;
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(cx + dx - w * 0.3, y - h * 0.62, 1.6, h * 0.48);
    g.fillStyle = GOLD; g.fillRect(cx + dx - 2, y - h * 1.04, 4, 4); decoHeart(g, cx + dx, y - h * 1.04 - 3.6, 2.8, '#ffd36b');
  }
}

/** 高窓：夜空と月・格子・桃色のカーテン（タッセルで留める）・上の飾り布。style：'corr' | 'hall' | 'guest' */
function windowArt(g, T, WH, style) {
  const x0 = 8; const x1 = T - 8;
  const yt = CROWN + 14;
  const yb = style === 'hall' ? WH - WAINS - 6 : WH - WAINS - 12;
  const w = x1 - x0;
  // 窓枠（アーチ）
  g.fillStyle = style === 'guest' ? '#f4e6ee' : '#3a1a20';
  g.beginPath(); g.moveTo(x0 - 3, yb + 3); g.lineTo(x0 - 3, yt + w / 2); g.arc(T / 2, yt + w / 2, w / 2 + 3, Math.PI, 0); g.lineTo(x1 + 3, yb + 3); g.closePath(); g.fill();
  // 夜空
  const sky = g.createLinearGradient(0, yt, 0, yb);
  sky.addColorStop(0, winSky.sky[0]); sky.addColorStop(0.6, winSky.sky[1]); sky.addColorStop(1, winSky.sky[2]);
  g.fillStyle = sky;
  g.beginPath(); g.moveTo(x0, yb); g.lineTo(x0, yt + w / 2); g.arc(T / 2, yt + w / 2, w / 2, Math.PI, 0); g.lineTo(x1, yb); g.closePath(); g.fill();
  // 月（窓ごとに少しずれる。欠けた月は、欠けて）と星
  if (winSky.orb) {
    const mx = T / 2 + 6, my = yt + w * 0.5;
    g.fillStyle = 'rgba(255,246,216,0.18)'; g.beginPath(); g.arc(mx, my, 13, 0, Math.PI * 2); g.fill();
    g.fillStyle = winSky.orb; g.beginPath(); g.arc(mx, my, 7, 0, Math.PI * 2); g.fill();
    if (winSky.phase < 0.9) { g.fillStyle = winSky.sky[1]; g.beginPath(); g.arc(mx - 5, my - 2, 6.4, 0, Math.PI * 2); g.fill(); }
  }
  g.fillStyle = '#fff';
  for (let k = 0; k < 7 * winSky.stars; k++) g.fillRect(x0 + 3 + hashRoom(k, 5) * (w - 6), yt + 8 + hashRoom(5, k) * (yb - yt - 20), 1.2, 1.2);
  // 遠くの庭の木立
  g.fillStyle = winSky.sil;
  g.beginPath(); g.moveTo(x0, yb); for (let k = 0; k <= 6; k++) g.lineTo(x0 + (w * k) / 6, yb - 10 - hashRoom(k, 8) * 14); g.lineTo(x1, yb); g.closePath(); g.fill();
  // 格子
  g.strokeStyle = style === 'guest' ? '#f4e6ee' : '#2a1218'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(T / 2, yt); g.lineTo(T / 2, yb); g.stroke();
  for (let yy = yt + w / 2 + 8; yy < yb - 4; yy += 22) { g.beginPath(); g.moveTo(x0, yy); g.lineTo(x1, yy); g.stroke(); }
  // ガラスの反射
  g.fillStyle = 'rgba(200,210,255,0.12)';
  g.beginPath(); g.moveTo(x0 + 2, yb - 10); g.lineTo(x0 + 12, yt + w / 2); g.lineTo(x0 + 18, yt + w / 2); g.lineTo(x0 + 8, yb - 10); g.closePath(); g.fill();
  // 窓台
  g.fillStyle = style === 'guest' ? '#e8d0dc' : '#5a3a2a'; g.fillRect(x0 - 6, yb, w + 12, 5);
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x0 - 6, yb + 5, w + 12, 2);
  // カーテン（左右。上で寄せて、下でタッセルで留める）
  const cc = style === 'guest' ? ['#ffd0e4', '#f0a8c8', 'rgba(255,255,255,0.4)'] : style === 'hall' ? ['#9a1838', '#6e1028', 'rgba(255,180,200,0.25)'] : ['#a8306a', '#7a1e4c', 'rgba(255,190,220,0.25)'];
  for (const side of [-1, 1]) {
    const ex = side < 0 ? x0 - 6 : x1 + 6;
    const inX = side < 0 ? x0 + w * 0.22 : x1 - w * 0.22;
    const ty = yt + (yb - yt) * 0.62;
    g.fillStyle = cc[0];
    g.beginPath();
    g.moveTo(ex, yt - 6);
    g.lineTo(side < 0 ? x0 + w * 0.34 : x1 - w * 0.34, yt - 6);
    g.quadraticCurveTo(inX, ty - 20, inX + side * -4, ty);
    g.quadraticCurveTo(inX + side * 2, ty + 14, side < 0 ? x0 + 2 : x1 - 2, yb + 6);
    g.lineTo(ex, yb + 8);
    g.closePath(); g.fill();
    g.strokeStyle = cc[1]; g.lineWidth = 1.5;
    for (let k = 1; k < 3; k++) { g.beginPath(); g.moveTo(ex + side * -k * 4, yt - 4); g.quadraticCurveTo(inX + side * (k * 3 - 6), ty - 10, ex + side * -k * 3, yb + 6); g.stroke(); }
    g.strokeStyle = cc[2]; g.lineWidth = 1;
    g.beginPath(); g.moveTo(ex + side * -2, yt - 4); g.lineTo(ex + side * -2, yb + 6); g.stroke();
    // タッセル
    g.fillStyle = GOLD; g.beginPath(); g.arc(inX + side * -3, ty, 2.5, 0, Math.PI * 2); g.fill();
    g.fillRect(inX + side * -3 - 1, ty, 2, 8);
  }
  // 上の飾り布（スワッグ）
  g.fillStyle = cc[0];
  g.beginPath(); g.moveTo(x0 - 8, yt - 10); g.lineTo(x1 + 8, yt - 10); g.lineTo(x1 + 8, yt - 2);
  g.quadraticCurveTo(T / 2, yt + 12, x0 - 8, yt - 2); g.closePath(); g.fill();
  g.strokeStyle = GOLD; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(x0 - 8, yt - 2); g.quadraticCurveTo(T / 2, yt + 12, x1 + 8, yt - 2); g.stroke();
  decoHeart(g, T / 2, yt - 6, 3.5, GOLD);
}

// ---- 玄関ホールの壁 ----
function hallFace(T, WH, v, x) {
  return cachedArt(`manor:hall:${T}:${WH}:${v}${v === 'win' ? `:${winSky.id}` : ''}`, T, WH, (g) => {
    // 深紅の絹の壁
    const gr = g.createLinearGradient(0, 0, 0, WH);
    gr.addColorStop(0, '#4a0e22'); gr.addColorStop(1, '#5e1430');
    g.fillStyle = gr; g.fillRect(0, 0, T, WH);
    g.fillStyle = 'rgba(255,160,190,0.05)';
    for (let k = 2; k < T; k += 6) g.fillRect(k, CROWN, 2, WH - CROWN);
    crownAndWainscot(g, T, WH, '#d8c0c8', 'rgba(120,60,80,0.5)');   // 腰は大理石
    if (v === 'pilaster') {
      // 大理石の付け柱：柱頭（金）・縦溝・台座
      const a = T / 2 - 12; const b = T / 2 + 12;
      g.fillStyle = '#e8d6dc'; g.fillRect(a, CROWN, b - a, WH - CROWN - 6);
      g.fillStyle = 'rgba(120,70,90,0.25)';
      for (let k = a + 4; k < b - 2; k += 5) g.fillRect(k, CROWN + 22, 1.5, WH - CROWN - WAINS - 30);
      g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(a + 2, CROWN, 2, WH - CROWN - 6);
      g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(b - 3, CROWN, 3, WH - CROWN - 6);
      g.fillStyle = GOLD; g.fillRect(a - 4, CROWN, b - a + 8, 6); g.fillRect(a - 2, CROWN + 6, b - a + 4, 4);
      g.beginPath(); g.arc(a - 1, CROWN + 12, 3.5, 0, Math.PI * 2); g.arc(b + 1, CROWN + 12, 3.5, 0, Math.PI * 2); g.fill();   // 渦巻き
      g.fillStyle = '#c8b0b8'; g.fillRect(a - 4, WH - WAINS - 4, b - a + 8, 8);
      decoHeart(g, T / 2, CROWN + 26, 3.5, '#ff6fae');
    } else if (v === 'drape') {
      // 深紅のドレープ（たっぷりのひだ）
      const yt = CROWN + 2;
      const yb = WH - WAINS - 4;
      for (let k = 0; k < 5; k++) {
        const x0 = k * (T / 5);
        const gg = g.createLinearGradient(x0, 0, x0 + T / 5, 0);
        gg.addColorStop(0, '#7a1030'); gg.addColorStop(0.5, '#b02048'); gg.addColorStop(1, '#5a0a24');
        g.fillStyle = gg;
        g.fillRect(x0, yt, T / 5 + 0.5, yb - yt);
      }
      g.fillStyle = 'rgba(255,200,215,0.12)';
      for (let k = 0; k < 5; k++) g.fillRect(k * (T / 5) + T / 10 - 1, yt, 2, yb - yt);
      g.fillStyle = GOLD;
      for (let k = 0; k < T; k += 6) { g.beginPath(); g.arc(k + 3, yb, 2.2, 0, Math.PI); g.fill(); }   // 房飾り
    } else if (v === 'portrait') {
      // 大きな金の額の肖像（この屋敷の女主人。影絵）
      const top = CROWN + 10; const bot = WH - WAINS - 8;
      paintingArt(g, T, top, bot, 1);
    } else if (v === 'win') windowArt(g, T, WH, 'hall');
  });
}

// ---- 客室の壁 ----
function guestFace(T, WH, v, s) {
  return cachedArt(`manor:guest:${T}:${WH}:${v}${v === 'win' ? `:${winSky.id}` : ''}`, T, WH, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, WH);
    gr.addColorStop(0, '#d48aa8'); gr.addColorStop(1, '#c07094');
    g.fillStyle = gr; g.fillRect(0, CROWN, T, WH - CROWN);
    // 白いストライプと、小花
    g.fillStyle = 'rgba(255,240,246,0.22)';
    for (let k = 0; k < T; k += 16) g.fillRect(k + 2, CROWN, 4, WH - CROWN);
    for (let yy = CROWN + 12, row = 0; yy < WH - WAINS; yy += 20, row++) {
      const cx = (row % 2 ? 12 : 4) + 8;
      for (let xx = cx; xx < T; xx += 16) {
        g.fillStyle = row % 2 ? 'rgba(255,90,150,0.55)' : 'rgba(255,255,255,0.5)';
        for (let p = 0; p < 4; p++) { const a = (p / 4) * Math.PI * 2; g.beginPath(); g.arc(xx + Math.cos(a) * 2, yy + Math.sin(a) * 2, 1.6, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = 'rgba(120,170,110,0.6)'; g.fillRect(xx - 0.5, yy + 3, 1, 4);
      }
    }
    // 上の陰り
    const sh = g.createLinearGradient(0, CROWN, 0, CROWN + 26);
    sh.addColorStop(0, 'rgba(60,10,30,0.35)'); sh.addColorStop(1, 'rgba(60,10,30,0)');
    g.fillStyle = sh; g.fillRect(0, CROWN, T, 26);
    // 白い回り縁と腰板
    g.fillStyle = '#f4e6ee'; g.fillRect(0, 0, T, CROWN);
    g.fillStyle = '#d8b8c8'; g.fillRect(0, CROWN - 5, T, 2);
    g.fillStyle = GOLD; g.fillRect(0, CROWN - 2, T, 2);
    const y0 = WH - WAINS;
    g.fillStyle = '#f0dce6'; g.fillRect(0, y0, T, WAINS);
    g.fillStyle = '#ffffff'; g.fillRect(0, y0 - 2, T, 3);
    g.strokeStyle = 'rgba(180,120,150,0.6)'; g.lineWidth = 1.5;
    g.strokeRect(6, y0 + 8, T / 2 - 9, WAINS - 18); g.strokeRect(T / 2 + 3, y0 + 8, T / 2 - 9, WAINS - 18);
    g.fillStyle = '#b0889c'; g.fillRect(0, WH - 6, T, 6);
    const top = CROWN + 10; const bot = WH - WAINS - 8;
    if (v === 'win') windowArt(g, T, WH, 'guest');
    else if (v === 'vanity') {
      // 化粧台の鏡（白い枠・リボン）と、台の上の香水瓶
      const cx = T / 2; const rx = T * 0.27; const ry = (bot - top) * 0.3; const cy = top + (bot - top) * 0.42;
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(cx, cy, rx + 5, ry + 5, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = GOLD; g.lineWidth = 1.5; g.beginPath(); g.ellipse(cx, cy, rx + 3, ry + 3, 0, 0, Math.PI * 2); g.stroke();
      const mg = g.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
      mg.addColorStop(0, '#f0e0f0'); mg.addColorStop(1, '#a080b0');
      g.fillStyle = mg; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.4)'; g.beginPath(); g.ellipse(cx - rx * 0.35, cy - ry * 0.3, rx * 0.18, ry * 0.5, 0.5, 0, Math.PI * 2); g.fill();
      decoHeart(g, cx, cy - ry - 8, 5, '#ff6fae');   // リボン
      g.fillStyle = '#ff6fae'; g.beginPath(); g.moveTo(cx - 9, cy - ry - 12); g.lineTo(cx, cy - ry - 7); g.lineTo(cx - 9, cy - ry - 2); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(cx + 9, cy - ry - 12); g.lineTo(cx, cy - ry - 7); g.lineTo(cx + 9, cy - ry - 2); g.closePath(); g.fill();
      const ty = bot - 4;   // 台の天板
      g.fillStyle = '#ffffff'; g.fillRect(6, ty, T - 12, 5);
      g.fillStyle = '#e8d0dc'; g.fillRect(8, ty + 5, T - 16, 3);
      g.fillStyle = 'rgba(255,111,174,0.8)'; g.fillRect(14, ty - 9, 5, 9); g.fillStyle = GOLD; g.fillRect(15, ty - 12, 3, 3);
      g.fillStyle = 'rgba(200,160,255,0.85)'; g.beginPath(); g.arc(T - 18, ty - 4, 4, 0, Math.PI * 2); g.fill(); g.fillStyle = GOLD; g.fillRect(T - 19, ty - 11, 2, 3);
      g.fillStyle = '#ff9fc8'; g.beginPath(); g.arc(T / 2 + 4, ty - 2, 2.5, 0, Math.PI * 2); g.fill();   // 口紅
    } else if (v === 'frames') {
      // 小さな額 2 つ（薔薇の静物・夜の庭）
      const w = (T - 26) / 2;
      for (let k = 0; k < 2; k++) {
        const x = 9 + k * (w + 8);
        const y = top + (bot - top) * 0.25 + k * 10;
        const h = w * 1.25;
        goldFrame(g, x, y, w, h, 3);
        g.fillStyle = k ? '#2a2050' : '#3a1a28'; g.fillRect(x, y, w, h);
        if (k) { g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(x + w * 0.6, y + h * 0.3, 3, 0, Math.PI * 2); g.fill(); g.fillStyle = '#1e2a1e'; g.fillRect(x, y + h * 0.7, w, h * 0.3); }
        else for (let p = 0; p < 4; p++) { g.fillStyle = p % 2 ? '#ff6fae' : '#e0306e'; g.beginPath(); g.arc(x + w * (0.3 + (p % 2) * 0.4), y + h * (0.35 + Math.floor(p / 2) * 0.25), 3.2, 0, Math.PI * 2); g.fill(); }
      }
    }
  });
}

/** その壁の燭台を、出さない（窓・扉・付け柱の上。2026-12-08）：明かりの地図（dungeonView.lightsPersp）も、これで消す */
export function manorNoTorch(exp, map, x, y) {
  if (!exp?.mansion?.decor) return false;
  if (wallOfKindAt(exp, map, 'greenhouse', x, y)) return true;   // 温室のガラスの壁（2026-12-31）
  return Boolean(manorWallArt(exp, map, exp.mansion.decor.T ?? 64, 184, x, y, true)?.noTorch);
}
