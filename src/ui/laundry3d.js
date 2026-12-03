// File: src/ui/laundry3d.js
// 洗濯場（2026-12-03）：昼の光の入る、石けんの匂いの干し場
//   床：青みがかった濡れた石畳。真ん中の通り道に、木のすのこ。水たまりと、石けんの泡（ハート）
//   囲い：白い漆喰と、水色のタイルの腰。明るい窓・洗濯板と石けんの棚・干し籠
//   干したシーツ（立体）：物干し綱に、洗濯ばさみで留めた大きな布。白・水色・桃色。風に、ゆっくりはためく。
//     列の端には、木の柱。主人公が裏（北）にいると、透ける（シーツの陰に入っても、見失わない）
//   洗濯桶（立体）：部屋の手前のすみの、木の桶。石けんの泡が、ふわふわと立つ
//   x0, y0：マスの左上（カメラからの、ワールドの量）。P：persp（ui/perspective.js）
import { DECO, TILE } from '../dungeon/generate.js';
import { hash, roomOfKindAt, cachedArt, box, shadowEllipse } from './room3dKit.js';

export const laundryRoomAt = (exp, x, y) => roomOfKindAt(exp, 'laundry', x, y);

function heart(g, cx, cy, s, col) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(cx, cy + s * 0.9);
  g.bezierCurveTo(cx - s * 1.3, cy - s * 0.1, cx - s * 0.6, cy - s * 1.1, cx, cy - s * 0.35);
  g.bezierCurveTo(cx + s * 0.6, cy - s * 1.1, cx + s * 1.3, cy - s * 0.1, cx, cy + s * 0.9);
  g.fill();
}
const isSheet = (map, x, y) => map.decoAt?.(x, y) === DECO.SHEET && map.tileAt(x, y) === TILE.WALL;

// ---------------- 床（真上から）----------------
export function drawLaundryFloor(g, exp, map, x, y, T, stairs, time) {
  const px = x * T;
  const py = y * T;
  const r = laundryRoomAt(exp, x, y);
  // 濡れた石畳（大きさのちがう石）
  g.fillStyle = '#6e7f8e';
  g.fillRect(px, py, T, T);
  for (let k = 0; k < 4; k++) {
    const sx = (k % 2) * (T / 2);
    const sy = (k >> 1) * (T / 2);
    const v = hash(x * 2 + (k % 2), y * 2 + (k >> 1));
    g.fillStyle = v < 0.33 ? '#7a8b9a' : v < 0.66 ? '#748594' : '#82929f';
    g.fillRect(px + sx + 1.5, py + sy + 1.5, T / 2 - 3, T / 2 - 3);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(px + sx + 3, py + sy + 3, T / 2 - 10, 2);
  }
  // 木のすのこ（真ん中の縦の通り道）
  if (r) {
    const cx = r.x + Math.floor(r.w / 2);
    if (x === cx || x === cx + 1) {
      g.fillStyle = 'rgba(40,40,50,0.35)';
      g.fillRect(px + 4, py, T - 8, T);
      for (let s = 2; s < T; s += 10) {
        g.fillStyle = '#b08a5e';
        g.fillRect(px + 5, py + s, T - 10, 7);
        g.fillStyle = 'rgba(255,240,220,0.25)';
        g.fillRect(px + 5, py + s, T - 10, 1.5);
      }
    }
  }
  // 水たまり（空の映りこみ）と、石けんの泡
  if (hash(x, y, 5) < 0.22) {
    const cx = px + 14 + hash(x, y, 6) * (T - 28);
    const cy = py + 14 + hash(y, x, 6) * (T - 28);
    g.fillStyle = 'rgba(200,230,255,0.4)';
    g.beginPath(); g.ellipse(cx, cy, 14, 8, hash(x, y, 7), 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.fillRect(cx - 6, cy - 3, 6, 1.5);
  }
  if (hash(x, y, 9) < 0.18) {
    for (let k = 0; k < 4; k++) {
      const bx = px + 8 + hash(x + k, y, 10) * (T - 16);
      const by = py + 8 + hash(x, y + k, 10) * (T - 16);
      const rr = 2 + hash(k, x + y) * 3;
      g.strokeStyle = 'rgba(255,255,255,0.65)';
      g.lineWidth = 1;
      g.beginPath(); g.arc(bx, by, rr, 0, Math.PI * 2); g.stroke();
      if (k === 0) heart(g, bx + 6, by + 3, 2.5, 'rgba(255,170,210,0.7)');
    }
  }
  if (stairs) {
    const S = ['#c9d6e0', '#aebdca', '#94a4b2', '#7a8a98'];
    for (let s = 0; s < S.length; s++) { g.fillStyle = S[s]; g.fillRect(px + 8 + s * 3, py + 8 + s * 13, T - 16 - s * 6, 9); }
  }
}

// ---------------- 壁（漆喰と水色のタイル・窓・洗濯板の棚・干し籠）----------------
function laundryWallFace(T, WH, v) {
  return cachedArt(`laundry:wall:${T}:${WH}:${v}`, T, WH, (g) => {
    g.fillStyle = '#eef0f2';
    g.fillRect(0, 0, T, WH);
    g.fillStyle = 'rgba(160,170,180,0.15)';
    for (let k = 0; k < 12; k++) g.fillRect(hash(k, v) * T, hash(v, k) * WH * 0.55, 6 + hash(k, k) * 10, 2);
    // 腰：水色のタイル
    const ty = Math.round(WH * 0.62);
    g.fillStyle = '#a8d4e4';
    g.fillRect(0, ty, T, WH - ty);
    g.fillStyle = 'rgba(255,255,255,0.45)';
    for (let yy = ty; yy < WH; yy += 10) g.fillRect(0, yy, T, 1);
    for (let xx = 0; xx < T; xx += 10) g.fillRect(xx, ty, 1, WH - ty);
    g.fillStyle = '#ff9ac8';
    g.fillRect(0, ty - 2, T, 2);
    const top = 16;
    if (v === 0) {
      // 明るい窓（昼の光）
      const wx = 10, wy = top, ww = T - 20, wh = Math.min(ty - top - 10, 64);
      g.fillStyle = '#c8b090';
      g.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
      const sky = g.createLinearGradient(0, wy, 0, wy + wh);
      sky.addColorStop(0, '#9fd0ff');
      sky.addColorStop(1, '#e8f6ff');
      g.fillStyle = sky;
      g.fillRect(wx, wy, ww, wh);
      g.fillStyle = '#ffffff';
      g.beginPath(); g.ellipse(wx + ww * 0.3, wy + wh * 0.3, 10, 4, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#c8b090';
      g.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
      g.fillRect(wx, wy + wh / 2 - 1.5, ww, 3);
      g.fillStyle = 'rgba(255,255,255,0.5)';
      g.beginPath(); g.moveTo(wx + 4, wy + wh - 4); g.lineTo(wx + 14, wy + 4); g.lineTo(wx + 20, wy + 4); g.lineTo(wx + 10, wy + wh - 4); g.closePath(); g.fill();
    } else if (v === 1) {
      // 木の掛け釘に掛けたタオル（桃色と白）と、石けんの棚
      g.fillStyle = '#8a6a48';
      g.fillRect(T * 0.08, top + 6, T * 0.42, 4);
      for (const [k, col, col2] of [[0, '#ffc0dc', '#ff9ac8'], [1, '#ffffff', '#dfe6ee']]) {
        const tx = T * 0.1 + k * T * 0.2;
        g.fillStyle = col;
        g.fillRect(tx, top + 10, T * 0.17, 34);
        g.fillStyle = col2;
        g.fillRect(tx, top + 36, T * 0.17, 3);
        g.fillRect(tx + T * 0.08, top + 10, 1.5, 26);
      }
      g.fillStyle = '#8a6a48';
      g.fillRect(T * 0.55, top + 28, T * 0.38, 3);
      for (const [k, col] of [[0, '#ffc0dc'], [1, '#c8f0e0'], [2, '#fff0c0']]) {
        g.fillStyle = col;
        g.fillRect(T * 0.57 + k * 10, top + 20, 8, 8);
      }
      heart(g, T * 0.74, top + 42, 4, 'rgba(255,111,174,0.6)');
    } else {
      // 壁の釘に掛けた、桃色のリボンと、干し籠
      g.strokeStyle = '#8a6a48';
      g.lineWidth = 2;
      g.beginPath(); g.ellipse(T / 2, top + 36, 18, 14, 0, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#d8b88a';
      g.fillRect(T / 2 - 18, top + 36, 36, 18);
      g.fillStyle = 'rgba(120,80,40,0.5)';
      for (let k = 0; k < 6; k++) g.fillRect(T / 2 - 16 + k * 6, top + 38, 1.5, 14);
      g.fillStyle = '#ff8ac0';
      g.fillRect(T / 2 - 14, top + 30, 10, 8);
      g.fillStyle = '#fff';
      g.fillRect(T / 2 + 2, top + 30, 12, 8);
    }
    g.fillStyle = '#8a98a6';
    g.fillRect(0, WH - 6, T, 6);
  });
}
function laundryCap(T) {
  return cachedArt(`laundry:cap:${T}`, T, T, (g) => {
    g.fillStyle = '#c8ccd2';
    g.fillRect(0, 0, T, T);
    g.fillStyle = '#ff9ac8';
    g.fillRect(0, T - 4, T, 3);
  });
}
export function laundryWallArt(T, WH, x, y) {
  return { face: laundryWallFace(T, WH, (x + y * 2) % 3), cap: laundryCap(T) };
}

// ---------------- 干したシーツ（立体。マスごと。となりとつながる）----------------
const SHEET_COLS = [['#fbfbfd', '#e4e6ee'], ['#e6f2fb', '#c8dcea'], ['#ffe6f0', '#f2c4d8'], ['#fbfbfd', '#e4e6ee']];
export function drawSheetPersp(g, map, x, y, T, P, cam, time, { alpha = 1, dim = false, fade = false } = {}) {
  const x0 = x * T - cam.x;
  const y0 = y * T - cam.y;
  const cy = y0 + T / 2;
  const wE = isSheet(map, x - 1, y);
  const eE = isSheet(map, x + 1, y);
  const ROPE = 92;
  const BOT = 14;
  g.save();
  g.globalAlpha *= alpha * (fade ? 0.3 : 1);
  if (dim) g.filter = 'brightness(0.55)';
  // 柱（列の端）
  for (const [edge, px] of [[!wE, x0 + 3], [!eE, x0 + T - 3]]) {
    if (!edge) continue;
    shadowEllipse(g, P, px, cy + 2, 7, 3, 0.3);
    box(g, P, px - 2.5, cy - 2.5, px + 2.5, cy + 2.5, 0, ROPE + 8, '#c8a070', '#a07848', '#8a6638');
  }
  // 綱
  const ra = P.ground(x0 + (wE ? 0 : 3), cy, ROPE);
  const rb = P.ground(x0 + T - (eE ? 0 : 3), cy, ROPE);
  // 布：マスの中に 1 枚（端は柱から少し離す）。下の端が、風で手前と奥へ揺れる
  const cols = SHEET_COLS[Math.floor(hash(x, y, 1) * SHEET_COLS.length)];
  const u0 = x0 + (wE ? 1 : 7);
  const u1 = x0 + T - (eE ? 1 : 7);
  const N = 6;
  const top = [];
  const bot = [];
  for (let k = 0; k <= N; k++) {
    const u = u0 + ((u1 - u0) * k) / N;
    const sag = Math.sin((k / N) * Math.PI) * 3;
    const wave = Math.sin(time * 1.4 + (x * T + u) * 0.05) * 6;
    top.push(P.ground(u, cy, ROPE - 1 - sag));
    bot.push(P.ground(u, cy + wave, BOT + Math.sin(time * 2 + k) * 1.5));
  }
  // ひだ（細長い帯を、明るさを変えて）
  for (let k = 0; k < N; k++) {
    g.fillStyle = k % 2 ? cols[1] : cols[0];
    g.beginPath();
    g.moveTo(top[k].x, top[k].y); g.lineTo(top[k + 1].x, top[k + 1].y);
    g.lineTo(bot[k + 1].x, bot[k + 1].y); g.lineTo(bot[k].x, bot[k].y);
    g.closePath(); g.fill();
  }
  // すそのレース（桃色）と、ひとつおきのハートの刺繍
  g.strokeStyle = '#ff9ac8';
  g.lineWidth = Math.max(1, 1.5 * bot[0].s);
  g.beginPath(); bot.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke();
  if ((x + y) % 2 === 0) {
    const m = P.ground((u0 + u1) / 2, cy, (ROPE + BOT) * 0.45);
    heart(g, m.x, m.y, 5 * m.s, 'rgba(255,111,174,0.55)');
  }
  // 綱と、洗濯ばさみ
  g.strokeStyle = '#9a8a70';
  g.lineWidth = Math.max(1, 1.2 * ra.s);
  g.beginPath(); g.moveTo(ra.x, ra.y); g.lineTo(rb.x, rb.y); g.stroke();
  for (const k of [1, N - 1]) {
    const p = top[k];
    g.fillStyle = k === 1 ? '#ff8ac0' : '#8ad0f0';
    g.fillRect(p.x - 1.5 * p.s, p.y - 4 * p.s, 3 * p.s, 7 * p.s);
  }
  g.restore();
}

// ---------------- 洗濯桶（立体）----------------
export function drawTubPersp(g, P, x0, y0, T, time, { alpha = 1, dim = false } = {}) {
  const cx = x0 + T / 2;
  const cy = y0 + T / 2;
  const R = T * 0.36;
  const H = 30;
  g.save();
  g.globalAlpha *= alpha;
  if (dim) g.filter = 'brightness(0.55)';
  shadowEllipse(g, P, cx, cy + 4, R + 4, R * 0.45, 0.35);
  // 胴（板の縦じまと、たが）
  const b = P.ground(cx, cy, 0);
  const t = P.ground(cx, cy, H);
  const rx = R * b.s;
  const ry = R * 0.42 * b.s;
  g.fillStyle = '#a07848';
  g.beginPath();
  g.ellipse(b.x, b.y, rx, ry, 0, 0, Math.PI);
  g.lineTo(t.x - R * t.s, t.y);
  g.ellipse(t.x, t.y, R * t.s, R * 0.42 * t.s, 0, Math.PI, 0, true);
  g.closePath(); g.fill();
  g.fillStyle = 'rgba(60,40,20,0.35)';
  for (let k = -3; k <= 3; k++) { const u = (k / 4) * rx; g.fillRect(b.x + u, t.y, 1.2, b.y - t.y); }
  for (const hh of [0.25, 0.75]) {
    const q = P.ground(cx, cy, H * hh);
    g.strokeStyle = '#6a6e78';
    g.lineWidth = Math.max(1, 2 * q.s);
    g.beginPath(); g.ellipse(q.x, q.y, R * q.s, R * 0.42 * q.s, 0, 0, Math.PI); g.stroke();
  }
  // 縁と、水面の泡
  g.fillStyle = '#7a5430';
  g.beginPath(); g.ellipse(t.x, t.y, R * t.s, R * 0.42 * t.s, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#d8eef8';
  g.beginPath(); g.ellipse(t.x, t.y + 1 * t.s, (R - 3) * t.s, (R - 3) * 0.42 * t.s, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff';
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    g.beginPath(); g.arc(t.x + Math.cos(a) * R * 0.5 * t.s, t.y + Math.sin(a) * R * 0.2 * t.s - 2 * t.s, (4 + hash(k, 3) * 3) * t.s, 0, Math.PI * 2); g.fill();
  }
  // 立ちのぼるシャボン玉
  for (let k = 0; k < 5; k++) {
    const ph = (time * 0.3 + k / 5) % 1;
    const q = P.ground(cx + Math.sin(time + k * 2.1) * R * 0.6, cy, H + 4 + ph * 70);
    const a = Math.sin(ph * Math.PI);
    g.strokeStyle = `rgba(255,255,255,${0.75 * a})`;
    g.lineWidth = Math.max(0.8, q.s);
    g.beginPath(); g.arc(q.x, q.y, (3 + k % 3) * q.s, 0, Math.PI * 2); g.stroke();
    if (k % 2 === 0) heart(g, q.x, q.y, 2.2 * q.s, `rgba(255,150,200,${0.6 * a})`);
  }
  g.restore();
}
