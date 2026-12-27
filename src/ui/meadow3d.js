// File: src/ui/meadow3d.js
// ステージ 2（甘い香りの草原）を、遠近の見下ろしで描く（2026-12-02。ui/perspective.js・dungeonView.drawPersp）。
//   床（真上から裏の絵に）：芝・土の小道（芝との境目はぎざぎざ）・花畑・川（土手と、ゆれる水面）・橋の板・森の地面と木の影・下り階段
//   立つもの（遠近で）：木（広葉樹・桃色の花の木・針葉樹。何通りかを 1 度だけ作って使い回す）・花の生け垣（低い箱）・草むらの葉（キャラの足もとを隠す）
//   森：壁のマス（と、マップの外）に木が立つ。見たマスの近くだけ（まだ見ていない奥は、闇）
import { tileHash } from './mapRealism.js';
import { glQuad, glSceneActive } from './glScene.js';
import { drawCaveFloor } from './meadowCave.js';
import { canMake } from '../core/util.js';
import { artCache } from './drawKit.js';
import { TILE, DECO } from '../dungeon/tiles.js';
// 2026-12-04：木・生け垣・草むらは、GPU が使えれば GPU にためる（ui/glScene.js）。見えていない所は、色を暗く掛けて
const R = (x, y, w, h) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];   // 画面にまっすぐな四角（GPU）

const cached = artCache();
const rgb = (r, g, b, k = 0) => `rgb(${Math.max(0, Math.min(255, Math.round(r + k)))},${Math.max(0, Math.min(255, Math.round(g + k)))},${Math.max(0, Math.min(255, Math.round(b + k * 0.6)))})`;

// ---------------- 床 ----------------
const GV = 16;
function grassTile(T, v, dark = 0) {
  return cached(`grass:${T}:${v}:${dark}`, T, T, (g) => {
    let n = 0;
    const r = () => tileHash(v, n++, 1201 + dark * 7);
    const base = dark ? { r: 34, g: 70, b: 32 } : { r: 76, g: 138, b: 60 };
    g.fillStyle = rgb(base.r, base.g, base.b);
    g.fillRect(0, 0, T, T);
    // むら（明るい・暗いかたまり）
    for (let i = 0; i < 5; i++) {
      const cx = r() * T;
      const cy = r() * T;
      const rad = T * (0.2 + 0.3 * r());
      const gr = g.createRadialGradient(cx, cy, 1, cx, cy, rad);
      const light = r() < 0.5;
      gr.addColorStop(0, light ? 'rgba(170,220,110,0.07)' : 'rgba(20,50,20,0.08)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, T, T);
    }
    // 草の葉（短い縦の線。明るい先・暗い根もと）
    for (let i = 0; i < 70; i++) {
      const x = Math.floor(r() * T);
      const y = Math.floor(r() * T);
      const h = 2 + Math.floor(r() * 4);
      const k = r();
      g.fillStyle = k < 0.45 ? rgb(base.r, base.g, base.b, -28) : k < 0.85 ? rgb(base.r, base.g, base.b, 22) : rgb(base.r + 40, base.g + 50, base.b, 10);
      g.fillRect(x, y, 1, h);
    }
    // クローバー・小石（たまに）
    if (!dark && r() < 0.3) {
      const cx = 6 + r() * (T - 12);
      const cy = 6 + r() * (T - 12);
      g.fillStyle = '#5fa046';
      for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2]]) g.fillRect(cx + dx, cy + dy, 3, 3);
    }
  });
}
function dirtTile(T, v, mask) {
  return cached(`dirt:${T}:${v}:${mask}`, T, T, (g) => {
    g.drawImage(grassTile(T, v), 0, 0);
    let n = 0;
    const r = () => tileHash(v, n++, 1301);
    // 土（端はぎざぎざ。となりも小道なら、端まで）
    const inset = (open) => (open ? 0 : 7);
    const t = inset(mask & 1), l = inset(mask & 2), rt = inset(mask & 4), b = inset(mask & 8);
    g.save();
    g.beginPath();
    const jag = (a) => a + (r() - 0.5) * 4;
    g.moveTo(jag(l), jag(t));
    for (let x = l; x <= T - rt; x += 8) g.lineTo(x, (mask & 1) ? 0 : jag(t));
    for (let y = t; y <= T - b; y += 8) g.lineTo((mask & 4) ? T : T - jag(rt), y);
    for (let x = T - rt; x >= l; x -= 8) g.lineTo(x, (mask & 8) ? T : T - jag(b));
    for (let y = T - b; y >= t; y -= 8) g.lineTo((mask & 2) ? 0 : jag(l), y);
    g.closePath();
    g.clip();
    const gr = g.createLinearGradient(0, 0, T, T);
    gr.addColorStop(0, '#a5855a');
    gr.addColorStop(1, '#8c6c45');
    g.fillStyle = gr;
    g.fillRect(0, 0, T, T);
    for (let i = 0; i < 50; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(60,40,20,0.25)' : 'rgba(230,200,150,0.18)';
      g.fillRect(Math.floor(r() * T), Math.floor(r() * T), 1 + Math.floor(r() * 2), 1);
    }
    // 小石（影つき）
    for (let i = 0; i < 4; i++) {
      const x = Math.floor(r() * (T - 6));
      const y = Math.floor(r() * (T - 6));
      g.fillStyle = 'rgba(50,30,15,0.35)';
      g.fillRect(x + 1, y + 2, 4, 3);
      g.fillStyle = '#c4a77a';
      g.fillRect(x, y, 4, 3);
      g.fillStyle = '#e6d2a8';
      g.fillRect(x, y, 2, 1);
    }
    // 轍（わだち）
    g.fillStyle = 'rgba(70,45,22,0.2)';
    g.fillRect(0, Math.floor(T * 0.3), T, 2);
    g.fillRect(0, Math.floor(T * 0.7), T, 2);
    g.restore();
    // 2026-12-08：道のへりに、はみ出す草の房（境目をやわらかく）
    const tuft = (x, y) => {
      for (let k = 0; k < 4; k++) {
        const h = 3 + r() * 4;
        g.fillStyle = k % 2 ? 'rgb(98,160,70)' : 'rgb(64,118,48)';
        g.fillRect(x + k * 1.6 - 3, y - h, 1.2, h);
      }
    };
    if (!(mask & 1)) for (let xx = 4; xx < T - 4; xx += 9) tuft(xx + r() * 4, t + 4);
    if (!(mask & 8)) for (let xx = 4; xx < T - 4; xx += 9) tuft(xx + r() * 4, T - b + 2);
    if (!(mask & 2)) for (let yy = 8; yy < T; yy += 10) tuft(l + 2, yy + r() * 3);
    if (!(mask & 4)) for (let yy = 8; yy < T; yy += 10) tuft(T - rt - 1, yy + r() * 3);
  });
}
/** 拠点の浸食の花びら（2026-12-11 軽く：毎コマ描かず、地面のマスの絵に重ねる 1 枚の絵）。inv：浸食の段・v：模様 */
function petalTile(T, inv, v) {
  return cached(`petal:${T}:${inv}:${v}`, T, T, (g) => {
    let n = 0;
    const r = () => tileHash(v, n++, 2203 + inv);
    const k = 2 + inv * 2;
    for (let i = 0; i < k; i++) {
      const x = 6 + r() * (T - 12), y = 6 + r() * (T - 12);
      g.save(); g.translate(x, y); g.rotate(r() * Math.PI * 2);
      g.fillStyle = i % 2 ? 'rgba(255,150,200,0.85)' : 'rgba(255,200,225,0.9)';
      g.beginPath(); g.ellipse(0, 0, 5, 2.6, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    if (inv >= 2 && v % 3 === 0) {   // ハートの形に落ちた花びら
      const cx = T * (0.3 + 0.4 * r()), cy = T * (0.3 + 0.4 * r()), s = 7;
      g.fillStyle = 'rgba(255,110,180,0.75)';
      g.beginPath(); g.moveTo(cx, cy + s * 0.9);
      g.bezierCurveTo(cx - s * 1.25, cy + s * 0.05, cx - s * 0.75, cy - s * 0.95, cx, cy - s * 0.35);
      g.bezierCurveTo(cx + s * 0.75, cy - s * 0.95, cx + s * 1.25, cy + s * 0.05, cx, cy + s * 0.9);
      g.fill();
    }
  });
}

function flowerTile(T, v) {
  return cached(`flower:${T}:${v}`, T, T, (g) => {
    g.drawImage(grassTile(T, v), 0, 0);
    let n = 0;
    const r = () => tileHash(v, n++, 1401);
    const cols = ['#ff9dcc', '#ffffff', '#fff07a', '#ffb0e0', '#ff6fa8', '#ffd0ea'];
    for (let i = 0; i < 11; i++) {
      const x = 3 + Math.floor(r() * (T - 8));
      const y = 3 + Math.floor(r() * (T - 8));
      const c = cols[Math.floor(r() * cols.length)];
      g.fillStyle = 'rgba(20,50,20,0.35)';
      g.fillRect(x, y + 3, 4, 2);
      g.fillStyle = c;
      g.fillRect(x, y, 2, 2); g.fillRect(x + 3, y, 2, 2); g.fillRect(x + 1, y - 2, 3, 2); g.fillRect(x + 1, y + 2, 3, 2);
      g.fillStyle = '#ffe36b';
      g.fillRect(x + 2, y + 1, 1, 1);
    }
  });
}

// ---- 地面の小物（2026-12-08）：芝のマスに、ときどき。花の木の下は花びら ----
const BLOSSOM = new Set(['blossom', 'blossom2']);
/** そのマスの木の種類（drawTreePersp と同じ選び方） */
export const treeKindAt = (x, y) => TREE_KINDS[Math.floor(tileHash(x, y, 62) * TREE_KINDS.length)];
const GD_KINDS = [null, 'petals', 'mushroom', 'rock', 'puff', 'leaves', 'heartflower'];
const gdCache = new WeakMap();
/** マスの小物（地図ごとに、1 度だけ決める） */
function groundDecorAt(map, x, y) {
  let c = gdCache.get(map);
  if (!c) { c = new Uint8Array(map.w * map.h).fill(255); gdCache.set(map, c); }
  const i = y * map.w + x;
  if (c[i] === 255) c[i] = GD_KINDS.indexOf(groundDecorPick(map, x, y));
  return GD_KINDS[c[i]];
}
function groundDecorPick(map, x, y) {
  // 花の木のとなり：花びら（よく）
  for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1], [1, -1], [-1, -1]]) {
    const xx = x + dx; const yy = y + dy;
    if (treeAt(map, xx, yy) && BLOSSOM.has(treeKindAt(xx, yy))) return tileHash(x, y, 801) < 0.75 ? 'petals' : null;
  }
  const h = tileHash(x, y, 802);
  const nearTree = treeAt(map, x, y - 1) || treeAt(map, x - 1, y) || treeAt(map, x + 1, y);
  if (nearTree && h < 0.22) return 'mushroom';
  if (h < 0.04) return 'rock';
  if (h < 0.08) return 'puff';
  if (h < 0.11) return 'leaves';
  if (h < 0.13) return 'heartflower';
  return null;
}
function groundDecorArt(T, kind, v) {
  return cached(`gdecor:${T}:${kind}:${v}`, T, T, (g) => {
    let n = 0;
    const r = () => tileHash(v, n++, 821 + kind.length * 13);
    if (kind === 'petals') {
      for (let k = 0; k < 9; k++) {
        const x = 3 + r() * (T - 6); const y = 3 + r() * (T - 6);
        g.fillStyle = r() < 0.5 ? 'rgba(255,190,220,0.9)' : 'rgba(255,150,200,0.85)';
        g.beginPath(); g.ellipse(x, y, 2.6, 1.5, r() * 3, 0, Math.PI * 2); g.fill();
      }
    } else if (kind === 'mushroom') {
      for (let k = 0; k < 3; k++) {
        const x = 12 + r() * (T - 24); const y = 14 + r() * (T - 26); const s = 3 + r() * 2.5;
        g.fillStyle = 'rgba(10,30,10,0.4)'; g.beginPath(); g.ellipse(x + 1, y + s + 1, s, s * 0.45, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#f0e6d8'; g.fillRect(x - 1, y, 2.5, s + 1);
        g.fillStyle = k % 2 ? '#ff6fae' : '#d86ad8'; g.beginPath(); g.ellipse(x, y, s, s * 0.7, 0, Math.PI, 0); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(x - s * 0.5, y - s * 0.4, 1.5, 1.5); g.fillRect(x + s * 0.2, y - s * 0.55, 1.5, 1.5);
        const gl = g.createRadialGradient(x, y, 0, x, y, s * 3); gl.addColorStop(0, 'rgba(255,120,200,0.25)'); gl.addColorStop(1, 'rgba(255,120,200,0)');
        g.fillStyle = gl; g.fillRect(x - s * 3, y - s * 3, s * 6, s * 6);
      }
    } else if (kind === 'rock') {
      const x = 14 + r() * (T - 30); const y = 16 + r() * (T - 30);
      g.fillStyle = 'rgba(10,30,10,0.4)'; g.beginPath(); g.ellipse(x + 10, y + 12, 12, 6, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#7a7a78'; g.beginPath(); g.ellipse(x + 8, y + 8, 11, 8, -0.2, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#9a9a96'; g.beginPath(); g.ellipse(x + 6, y + 6, 7, 4.5, -0.2, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#5a8a40'; g.beginPath(); g.ellipse(x + 12, y + 4, 5, 3, 0.3, 0, Math.PI * 2); g.fill();   // 苔
    } else if (kind === 'puff') {
      for (let k = 0; k < 2; k++) {
        const x = 10 + r() * (T - 20); const y = 10 + r() * (T - 20);
        g.strokeStyle = 'rgba(80,120,60,0.8)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y + 8); g.lineTo(x, y); g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.arc(x, y, 3.5, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.5)';
        for (let p = 0; p < 8; p++) { const a = (p / 8) * Math.PI * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); g.stroke(); }
      }
    } else if (kind === 'leaves') {
      for (let k = 0; k < 5; k++) {
        const x = 4 + r() * (T - 8); const y = 4 + r() * (T - 8);
        g.fillStyle = ['#c87a3a', '#a85a2a', '#d8a040'][k % 3];
        g.beginPath(); g.ellipse(x, y, 3.5, 2, r() * 3, 0, Math.PI * 2); g.fill();
      }
    } else if (kind === 'heartflower') {
      const x = 16 + r() * (T - 32); const y = 16 + r() * (T - 32);
      g.strokeStyle = '#4a8a3a'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y + 10); g.lineTo(x, y + 2); g.stroke();
      g.fillStyle = '#ff5fa8';
      g.beginPath(); g.moveTo(x, y + 3); g.bezierCurveTo(x - 6, y - 1, x - 3, y - 6, x, y - 2.5); g.bezierCurveTo(x + 3, y - 6, x + 6, y - 1, x, y + 3); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(x - 3, y - 3, 1.5, 1.5);
    }
  });
}

/** 川：ゆれる水面と、土手（水でないとなりの側） */
function drawWater(g, map, x, y, T, time) {
  const px = x * T;
  const py = y * T;
  const water = (dx, dy) => map.tileAt(x + dx, y + dy) === TILE.WALL && map.decoAt?.(x + dx, y + dy) === DECO.WATER;
  g.fillStyle = '#336fa6';   // 水面（マスの境目が出ないように、一色。模様は世界の座標で）
  g.fillRect(px, py, T, T);
  g.save();
  g.beginPath(); g.rect(px, py, T, T); g.clip();
  g.strokeStyle = 'rgba(190,230,255,0.25)';
  g.lineWidth = 1.5;
  for (let k = 0; k < 4; k++) {
    const yy = py + 8 + k * 16;
    g.beginPath();
    for (let j = 0; j <= 8; j++) {
      const xx = px + (j / 8) * T;
      const w = x * T + (j / 8) * T;
      const yv = yy + Math.sin(time * 1.5 + w * 0.06 + k * 1.9) * 3;
      if (j) g.lineTo(xx, yv); else g.moveTo(xx, yv);
    }
    g.stroke();
  }
  // きらめき
  for (let i = 0; i < 2; i++) {
    const sx = px + Math.floor(tileHash(x, y, 60 + i) * (T - 12)) + Math.round(Math.sin(time * 1.6 + x * 0.7 + i) * 3);
    const sy = py + 10 + i * 22 + Math.floor(tileHash(x, y, 62 + i) * 6);
    g.globalAlpha = 0.5 + 0.3 * Math.sin(time * 2 + y + i);
    g.fillStyle = '#d8f0ff';
    g.fillRect(sx, sy, 9, 2);
    g.globalAlpha = 1;
  }
  // 2026-12-08：岸からの深さ（岸に近いほど明るく浅い）・月の映りこみ・睡蓮の葉と桃色の花
  {
    const shore = !water(0, -1) || !water(0, 1) || !water(-1, 0) || !water(1, 0);
    // 岸ぎわの浅瀬（岸から内へ、明るい帯がうすれていく。マスの境目は出ない）
    const shallow = (x0, y0, x1, y1) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(120,200,220,0.35)'); gr.addColorStop(1, 'rgba(120,200,220,0)'); g.fillStyle = gr; g.fillRect(px, py, T, T); };
    if (!water(0, -1)) shallow(px, py, px, py + 18);
    if (!water(0, 1)) shallow(px, py + T, px, py + T - 18);
    if (!water(-1, 0)) shallow(px, py, px + 18, py);
    if (!water(1, 0)) shallow(px + T, py, px + T - 18, py);
    // 月の映りこみ（世界の縦の帯。ゆれる）
    const mx = Math.floor((x * T) / (T * 9));
    const band = (x * T) % (T * 9);
    if (band < T && tileHash(mx, 0, 831) < 0.6) {
      for (let k = 0; k < 6; k++) {
        const yy = py + k * (T / 6) + 3;
        const w = 10 + 6 * Math.sin(time * 2 + y * 3 + k);
        g.fillStyle = `rgba(255,240,220,${(0.18 + 0.1 * Math.sin(time * 3 + k + y)).toFixed(3)})`;
        g.fillRect(px + T / 2 - w / 2 + Math.sin(time * 1.4 + k) * 2, yy, w, 2);
      }
    }
    if (shore && tileHash(x, y, 841) < 0.35) {
      const cx = px + T * (0.25 + 0.5 * tileHash(x, y, 842)); const cy = py + T * (0.3 + 0.4 * tileHash(x, y, 843));
      const bob = Math.sin(time * 1.2 + x + y) * 0.8;
      g.fillStyle = 'rgba(10,30,20,0.35)'; g.beginPath(); g.ellipse(cx + 1, cy + 2 + bob, 9, 5, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#3f8a4a'; g.beginPath(); g.moveTo(cx, cy + bob); g.ellipse(cx, cy + bob, 9, 5, 0, 0.35, Math.PI * 2 - 0.35); g.closePath(); g.fill();
      g.fillStyle = 'rgba(160,220,140,0.35)'; g.fillRect(cx - 5, cy - 2 + bob, 6, 1);
      if (tileHash(x, y, 844) < 0.5) {
        for (let p = 0; p < 5; p++) { const a2 = (p / 5) * Math.PI * 2; g.fillStyle = p % 2 ? '#ffb0d8' : '#ff7ab8'; g.beginPath(); g.ellipse(cx + 2 + Math.cos(a2) * 2.5, cy - 1 + bob + Math.sin(a2) * 1.6, 2.4, 1.4, a2, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = '#ffe36b'; g.fillRect(cx + 1.5, cy - 1.5 + bob, 1.5, 1.5);
      }
    }
  }
  g.restore();
  // 土手：芝のへりと、水ぎわの泥・水面に落ちる影
  const edge = (cond, fx, fy, fw, fh, sx, sy, sw, sh) => {
    if (!cond) return;
    g.fillStyle = 'rgba(10,30,50,0.35)';
    g.fillRect(sx, sy, sw, sh);
    g.fillStyle = '#6a5432';
    g.fillRect(fx, fy, fw, fh);
  };
  edge(!water(0, -1), px, py, T, 5, px, py + 5, T, 8);
  edge(!water(-1, 0), px, py, 5, T, px + 5, py, 6, T);
  edge(!water(1, 0), px + T - 4, py, 4, T, px + T - 8, py, 4, T);
  edge(!water(0, 1), px, py + T - 3, T, 3, px, py + T - 6, T, 3);
  // 水ぎわの白い泡（岸に沿って、ゆっくり寄せては返す）
  g.fillStyle = `rgba(220,240,255,${(0.25 + 0.15 * Math.sin(time * 1.3 + x * 0.8 + y)).toFixed(3)})`;
  if (!water(0, -1)) g.fillRect(px, py + 5 + 2 * Math.sin(time * 1.3 + x), T, 1.5);
  if (!water(0, 1)) g.fillRect(px, py + T - 5 - 2 * Math.sin(time * 1.3 + x), T, 1.5);
  // 葦（北と南の岸。ところどころ）
  if ((!water(0, -1) || !water(-1, 0) || !water(1, 0)) && tileHash(x, y, 851) < 0.4) {
    for (let k = 0; k < 5; k++) {
      const rx = px + 4 + tileHash(x, y, 852 + k) * (T - 8);
      const ry = !water(0, -1) ? py + 6 : py + T * 0.5;
      const hh = 8 + tileHash(x, y, 860 + k) * 8;
      const sway = Math.sin(time * 1.1 + k + x) * 1.2;
      g.strokeStyle = '#4a7a3a'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(rx, ry + hh); g.quadraticCurveTo(rx + sway, ry + hh / 2, rx + sway * 1.6, ry); g.stroke();
      if (k % 2 === 0) { g.fillStyle = '#7a4a2a'; g.fillRect(rx + sway * 1.6 - 1, ry - 4, 2.5, 5); }
    }
  }
}

/** 橋：板が渡る（川の流れに直角） */
function drawBridge(g, map, x, y, T) {
  const px = x * T;
  const py = y * T;
  const wv = (dx, dy) => map.decoAt?.(x + dx, y + dy) === DECO.WATER;
  const vertical = wv(-1, 0) || wv(1, 0);   // 左右が川 → 縦に渡る（板は横向き）
  g.fillStyle = '#2f6aa0';
  g.fillRect(px, py, T, T);
  for (let i = 0; i < 6; i++) {
    const k = tileHash(x, y, 500 + i);
    g.fillStyle = rgb(168, 122, 74, (k - 0.5) * 30);
    if (vertical) g.fillRect(px + 4, py + i * (T / 6) + 1, T - 8, T / 6 - 2);
    else g.fillRect(px + i * (T / 6) + 1, py + 4, T / 6 - 2, T - 8);
    g.fillStyle = 'rgba(255,230,190,0.25)';
    if (vertical) g.fillRect(px + 4, py + i * (T / 6) + 1, T - 8, 1); else g.fillRect(px + i * (T / 6) + 1, py + 4, 1, T - 8);
  }
  g.fillStyle = '#5a3b24';
  if (vertical) { g.fillRect(px + 2, py, 3, T); g.fillRect(px + T - 5, py, 3, T); }
  else { g.fillRect(px, py + 2, T, 3); g.fillRect(px, py + T - 5, T, 3); }
}

/** 下り階段（草原）：木の枠と、土の段（2026-12-15：遠近では使わない。2D の絵のために残す） */
export function drawMeadowStairs(g, x, y, T) {
  const px = x * T;
  const py = y * T;
  g.fillStyle = '#4a331c';
  g.fillRect(px, py, T, T);
  for (let i = 0; i < 6; i++) {
    const k = i / 6;
    g.fillStyle = rgb(150, 112, 70, -90 * k);
    g.fillRect(px + 6 + i * 1.5, py + 6 + i * ((T - 12) / 6), T - 12 - i * 3, (T - 12) / 6 * 0.6);
  }
  g.fillStyle = '#7a5432';
  g.fillRect(px, py, T, 4); g.fillRect(px, py, 4, T); g.fillRect(px + T - 4, py, 4, T);
}

/** 木を描くマスか：壁（川・生け垣・お茶の席を除く）か、マップの外。見たマスの近くだけ */
export function treeAt(map, x, y) {
  const inside = x >= 0 && y >= 0 && x < map.w && y < map.h;
  if (inside) {
    if (map.tiles[y * map.w + x] !== TILE.WALL) return false;
    const d = map.deco[y * map.w + x];
    if (d === DECO.WATER || d === DECO.HEDGE || d === DECO.TABLE || d === DECO.CAMP) return false;   // CAMP：拠点の野営地のテントなど（2026-12-06）
    if (map.height?.[y * map.w + x] < 0) return false;   // 2026-12-18：地下の柱（ほら穴の中の土の柱・太い根）は、木ではない
    // 森の奥（床にとなり合わない壁）は、ところどころ間を空ける（木が詰まりすぎないように）
    if (!map.edge[y * map.w + x] && tileHash(x, y, 63) < 0.4) return false;
    if (map.explored[y * map.w + x]) return true;
  } else if (tileHash(x, y, 63) < 0.4) return false;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const xx = x + dx;
    const yy = y + dy;
    if (xx >= 0 && yy >= 0 && xx < map.w && yy < map.h && map.explored[yy * map.w + xx] && map.tiles[yy * map.w + xx] !== TILE.WALL) return true;
  }
  return false;
}

/** 木の影（右下へ） */
function treeShade(g, x, y, T) {
  const cx = x * T + T * 0.55 + (tileHash(x, y, 71) - 0.5) * T * 0.5;
  const cy = y * T + T * 0.62;
  const gr = g.createRadialGradient(cx, cy, 2, cx, cy, T * 0.7);
  gr.addColorStop(0, 'rgba(5,15,5,0.45)');
  gr.addColorStop(1, 'rgba(5,15,5,0)');
  g.fillStyle = gr;
  g.fillRect(cx - T * 0.7, cy - T * 0.7, T * 1.4, T * 1.4);
}

/**
 * 床のマス (x, y) の中身の印（2026-12-27。view/floorRing.js で、覚えた床をそのまま使ってよいか）。水・橋は、毎コマ描くので -1
 *   右どなりも見る：右の木の影が、このマスへ少しはみ出す（paintMeadowGround）
 */
export function meadowGroundSig(map, x, y, softDim) {
  const inside = x >= 0 && y >= 0 && x < map.w && y < map.h;
  if (!inside) return 0;
  const i = y * map.w + x, d = map.deco[i];
  if (d === DECO.WATER || d === DECO.BRIDGE) return -1;
  const right = x + 1 < map.w ? map.tiles[i + 1] * 256 + map.deco[i + 1] : 0;
  let path = 0;
  if (d === DECO.PATH) path = (map.decoAt?.(x, y - 1) === DECO.PATH ? 1 : 0) | (map.decoAt?.(x - 1, y) === DECO.PATH ? 2 : 0) | (map.decoAt?.(x + 1, y) === DECO.PATH ? 4 : 0) | (map.decoAt?.(x, y + 1) === DECO.PATH ? 8 : 0);
  const lit = map.visible[i] || (softDim && !(map.under && map.height?.[i] < 0)) ? 1 : 0;   // 見えていない所の暗さを、マスの絵に入れるとき（地下・まとめて暗くしないとき）
  return (map.explored[i] ? 1 : 0) | lit << 1 | path << 2 | d << 6 | right << 13 | map.tiles[i] << 23 | Math.min(4, map.camp?.invasion ?? 0) << 25;   // 置き物の番号は 127 まで（tools/test-floor-ring.mjs）
}

/** 床のマス 1 つぶんの、止まった絵（右の木の影の、はみ出しも） */
export function paintMeadowGround(g, map, x, y, T, softDim) {
  drawMeadowGround(g, map, x, y, T, 0, softDim);
  if (treeAt(map, x + 1, y)) treeShade(g, x + 1, y, T);
}

/** 草原の床 1 マス（真上から。裏の絵に） */
export function drawMeadowGround(g, map, x, y, T, time, softDim = false) {   // softDim：見えていない所の暗さは、あとでまとめて（ui/atmosphere.js。2026-12-24）
  if (!canMake()) return;
  const inside = x >= 0 && y >= 0 && x < map.w && y < map.h;
  const i = y * map.w + x;
  const v = Math.floor(tileHash(x, y, 3) * GV);
  // 2026-12-18：地下（ほら穴・洞窟・地下の小川）の床と水の下：しめった土（ui/meadowCave.js）。水面・橋は、地下の高さで別に描く
  if (inside && map.under && map.height?.[i] <= -(map.under.depth ?? 6) && map.deco[i] !== DECO.BRIDGE) {
    if (!map.explored[i]) { unknownGround(g, x, y, T, v); return; }
    if (map.tiles[i] !== TILE.WALL || map.deco[i] === DECO.WATER) { drawCaveFloor(g, map.terrain, x, y, T, !map.visible[i]); return; }
  }
  if (!inside || map.tiles[i] === TILE.WALL) {
    const d = inside ? map.deco[i] : 0;
    if (inside && d === DECO.WATER) { drawWater(g, map, x, y, T, time); return; }
    if (inside && d === DECO.CAMP) { g.drawImage(grassTile(T, v), x * T, y * T); return; }   // 野営地のテント・焚き火の下（2026-12-06）：ふつうの芝
    if (!inside || !map.explored[i]) { if (!treeAt(map, x, y)) { unknownGround(g, x, y, T, v); return; } }   // 2026-12-02：黒く抜かず、霧の草地
    g.drawImage(grassTile(T, v, softDim ? 0 : 1), x * T, y * T);   // 森の地面（2026-12-24：暗さは、あとでなめらかに。前は、草地とのさかいが、マスの階段の形になっていた）
    if (treeAt(map, x, y)) {
      treeShade(g, x, y, T);
    }
    return;
  }
  if (!map.explored[i]) { unknownGround(g, x, y, T, v); return; }   // まだ行っていない草地：道・階段は見せず、霧のかかった草だけ
  const d = map.deco[i];
  const px = x * T;
  const py = y * T;
  if (map.tiles[i] === TILE.STAIRS) g.drawImage(grassTile(T, v), px, py);   // 口と段は、遠近で立体に（drawStairwellPersp。2026-12-15）
  else if (d === DECO.BRIDGE) drawBridge(g, map, x, y, T);
  else if (d === DECO.PATH) {
    const path = (dx, dy) => { const dd = map.decoAt?.(x + dx, y + dy); return dd === DECO.PATH || dd === DECO.BRIDGE || map.tileAt(x + dx, y + dy) === TILE.STAIRS; };
    const mask = (path(0, -1) ? 1 : 0) | (path(-1, 0) ? 2 : 0) | (path(1, 0) ? 4 : 0) | (path(0, 1) ? 8 : 0);
    g.drawImage(dirtTile(T, v, mask), px, py);
  } else if (d === DECO.FLOWER) g.drawImage(flowerTile(T, v), px, py);
  else {
    g.drawImage(grassTile(T, v), px, py);
    const gd = groundDecorAt(map, x, y);   // 2026-12-08：花びら・きのこ・苔の石・綿毛・落ち葉・ハートの花
    if (gd) g.drawImage(groundDecorArt(T, gd, Math.floor(tileHash(x, y, 811) * 3)), px, py);
    if (d === DECO.GRASS) {   // 草むらの根もと（濃い）
      g.fillStyle = 'rgba(20,60,20,0.45)';
      g.fillRect(px, py, T, T);
    }
  }
  const inv = map.camp?.invasion ?? 0;   // 拠点の浸食（2026-12-11）：花びらは、地面の絵の上に
  if (inv >= 1 && tileHash(x, y, 907) < [0, 0.18, 0.3, 0.45, 0.6][Math.min(4, inv)]) g.drawImage(petalTile(T, Math.min(4, inv), Math.floor(tileHash(x, y, 911) * 6)), px, py);
  if (!softDim && !map.visible[i]) { g.fillStyle = 'rgba(0,8,0,0.5)'; g.fillRect(px, py, T, T); }
}

/** まだ行っていない草地（2026-12-02）：暗い草に、うっすら霧。道や階段は描かない */
function unknownGround(g, x, y, T, v) {
  // 2026-12-08：霧をかけた草の絵を覚えておく（前は 1 マスごとに草 ＋ 霧の 2 回。毎コマ 550 回ほど）
  g.drawImage(cached(`grassFog:${T}:${v}`, T, T, (cg) => {
    cg.drawImage(grassTile(T, v, 1), 0, 0);
    cg.fillStyle = 'rgba(14,24,30,0.5)';
    cg.fillRect(0, 0, T, T);
  }), x * T, y * T);
}

/**
 * 草原の夜空と、遠くの森（2026-12-02）：地平線（床の奥の端 top）より上を、黒で埋めずに描く。
 *   紺から桃色がかった地平のもやへ・星・遠い森の影（カメラの横の動きで、少しずれる）
 */
export function drawMeadowSky(g, lw, top, camX, time) {
  const hz = Math.max(0, top);
  const sky = g.createLinearGradient(0, 0, 0, hz + 30);
  sky.addColorStop(0, '#0b1030');
  sky.addColorStop(0.6, '#2a2050');
  sky.addColorStop(1, '#6a3c6e');
  g.fillStyle = sky;
  g.fillRect(0, 0, lw, hz + 30);
  // 星（ゆっくりまたたく）
  for (let k = 0; k < 60; k++) {
    const sx = ((tileHash(k, 1, 2101) * (lw + 400) - camX * 0.05) % (lw + 400) + lw + 400) % (lw + 400) - 200;
    const sy = tileHash(k, 2, 2102) * hz * 0.85;
    const a = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(time * (1 + tileHash(k, 3, 2103) * 2) + k));
    g.fillStyle = k % 9 === 0 ? `rgba(255,190,220,${a.toFixed(2)})` : `rgba(255,255,255,${a.toFixed(2)})`;
    g.fillRect(sx, sy, k % 7 === 0 ? 2 : 1, k % 7 === 0 ? 2 : 1);
  }
  // 遠い森の影（ふたつの層。奥ほど淡い）
  for (const [layer, col, hh, par] of [[0, '#2c2a4a', 46, 0.15], [1, '#16261c', 30, 0.3]]) {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, hz + 30);
    const step = 18;
    const off = camX * par;
    for (let x = -step; x <= lw + step; x += step / 2) {
      const wx = Math.floor((x + off) / step);
      const h = hh * (0.55 + 0.45 * tileHash(wx, layer, 2111)) + (layer ? 0 : 10);
      const bump = Math.sin(((x + off) / step) * Math.PI) ** 2;
      g.lineTo(x, hz + 2 - h * (0.75 + 0.25 * bump));
    }
    g.lineTo(lw + step, hz + 30);
    g.closePath();
    g.fill();
  }
  // 桃色の花の木が、ところどころ
  for (let k = 0; k < 14; k++) {
    const x = ((tileHash(k, 5, 2121) * (lw + 300) - camX * 0.3) % (lw + 300) + lw + 300) % (lw + 300) - 150;
    const r = 8 + tileHash(k, 6, 2122) * 8;
    g.fillStyle = 'rgba(200,110,160,0.55)';
    g.beginPath(); g.arc(x, hz - 14 - r * 0.6, r, 0, Math.PI * 2); g.fill();
  }
}

// ---------------- 立つもの ----------------
const TREE_W = 152;   // 2026-12-24：梢のかたまりは、中心から左右 75 まで届く。前は 120 で、梢のはしが縦にまっすぐ切れていた
const TREE_H = 190;
const TREE_SCALE = 1.45;
const TREE_KINDS = ['oak', 'oak2', 'blossom', 'pine', 'oak3', 'blossom2'];
function treeSprite(kind) {
  return cached(`tree:${kind}`, TREE_W, TREE_H, (g) => {
    let n = 0;
    const r = () => tileHash(kind.length * 7 + kind.charCodeAt(0), n++, 1501);
    const cx = TREE_W / 2;
    const base = TREE_H - 4;
    // 幹
    const tw = kind === 'pine' ? 10 : 14;
    const th = kind === 'pine' ? 54 : 70;
    const tg = g.createLinearGradient(cx - tw / 2, 0, cx + tw / 2, 0);
    tg.addColorStop(0, '#6e4a2c');
    tg.addColorStop(0.4, '#8a5f3a');
    tg.addColorStop(1, '#3e2716');
    g.fillStyle = tg;
    g.fillRect(cx - tw / 2, base - th, tw, th);
    g.fillStyle = 'rgba(30,18,8,0.5)';
    for (let i = 0; i < 6; i++) g.fillRect(cx - tw / 2 + 2 + Math.floor(r() * (tw - 4)), base - th + Math.floor(r() * th), 2, 6);
    // 根
    g.fillStyle = '#4e321c';
    g.fillRect(cx - tw / 2 - 4, base - 6, 5, 6);
    g.fillRect(cx + tw / 2 - 1, base - 5, 5, 5);
    if (kind === 'pine') {
      // 針葉樹：重なる三角
      for (let k = 0; k < 4; k++) {
        const y0 = 20 + k * 30;
        const w = 34 + k * 12;
        const gr = g.createLinearGradient(cx - w, 0, cx + w, 0);
        gr.addColorStop(0, '#3a7a3a');
        gr.addColorStop(0.5, '#2c6430');
        gr.addColorStop(1, '#1a3f1e');
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(cx, y0);
        g.lineTo(cx + w, y0 + 52);
        g.lineTo(cx - w, y0 + 52);
        g.closePath();
        g.fill();
        g.fillStyle = 'rgba(160,220,140,0.25)';
        g.beginPath(); g.moveTo(cx, y0 + 2); g.lineTo(cx - w * 0.7, y0 + 46); g.lineTo(cx - w * 0.4, y0 + 46); g.closePath(); g.fill();
      }
      return;
    }
    // 広葉樹・花の木：丸いかたまりを重ねる（左上が明るく、右下が暗い）
    const blossom = kind.startsWith('blossom');
    const pal = blossom ? ['#c86a9a', '#e58ab5', '#ffb3d6', '#ffd6ea'] : kind === 'oak2' ? ['#2f6a2c', '#3f8536', '#58a346', '#8fd06a'] : kind === 'oak3' ? ['#3a6a2a', '#4c8030', '#6a9c3c', '#a8cc6a'] : ['#2c6430', '#3a7d36', '#4f9a43', '#7fc05a'];
    const blobs = [];
    for (let i = 0; i < 16; i++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r());
      blobs.push({ x: cx + Math.cos(a) * d * 40, y: 66 + Math.sin(a) * d * 40, rad: 18 + r() * 14 });
    }
    blobs.sort((p, q) => p.y - q.y);
    // 影の層 → 中の層 → 光の層
    for (const [k, off] of [[0, 4], [1, 0], [2, -4]]) {
      for (const b of blobs) {
        g.fillStyle = pal[k];
        g.beginPath();
        g.arc(b.x + (k === 0 ? 3 : k === 2 ? -3 : 0), b.y + off, b.rad * (k === 2 ? 0.65 : k === 1 ? 0.9 : 1), 0, Math.PI * 2);
        g.fill();
      }
    }
    // 葉のつぶ（いちばん明るい）・花
    for (let i = 0; i < 70; i++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * 50;
      const x = cx + Math.cos(a) * d - 6;
      const y = 60 + Math.sin(a) * d - 6;
      g.fillStyle = r() < 0.6 ? pal[3] : pal[1];
      g.fillRect(Math.round(x), Math.round(y), 2, 2);
    }
    if (blossom) {
      for (let i = 0; i < 26; i++) {
        const a = r() * Math.PI * 2;
        const d = Math.sqrt(r()) * 52;
        g.fillStyle = r() < 0.5 ? '#ffffff' : '#ff6fa8';
        g.fillRect(Math.round(cx + Math.cos(a) * d), Math.round(64 + Math.sin(a) * d), 2, 2);
      }
    }
    // 下側の暗がり（葉の下の影）
    const sh = g.createLinearGradient(0, 70, 0, 112);
    sh.addColorStop(0, 'rgba(0,0,0,0)');
    sh.addColorStop(1, 'rgba(10,25,10,0.35)');
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = sh;
    g.fillRect(0, 70, TREE_W, 60);
    g.globalCompositeOperation = 'source-over';
  });
}

/** 木 1 本（遠近）。マスの中で少しずらし、大きさも少し変える。alpha：主人公が後ろにいると透ける */
export function drawTreePersp(g, map, x, y, T, P, cam, { alpha = 1, dim = false, time = 0 } = {}) {
  if (!canMake()) return;
  const h = tileHash(x, y, 61);
  const kind = TREE_KINDS[Math.floor(tileHash(x, y, 62) * TREE_KINDS.length)];
  const wx = x * T + T / 2 + (tileHash(x, y, 71) - 0.5) * T * 0.5 - cam.x;
  const wy = y * T + T * 0.62 - cam.y;
  const q = P.ground(wx, wy);
  const k = q.s * (0.85 + 0.35 * h) * TREE_SCALE;   // 2026-12-15：人の 3 倍ほど（前は 2 倍で、梢が頭の高さ。若木に見えた）
  const img = treeSprite(kind);
  const sway = Math.sin(time * 0.9 + x * 0.7 + y * 0.4) * 1.5 * k;
  if (glSceneActive()) {
    const W = TREE_W * k;
    const H = TREE_H * k;
    const split = 118;
    const t = dim ? 0.55 : 1;
    const c = [t, t, t, alpha];
    glQuad(img, ...R(q.x - W / 2, q.y - H + split * k, W, (TREE_H - split) * k), 0, split, TREE_W, TREE_H, c);
    glQuad(img, ...R(q.x - W / 2 + sway, q.y - H, W, split * k), 0, 0, TREE_W, split, c);
    return;
  }
  g.save();
  if (alpha < 1) g.globalAlpha = alpha;
  // 幹は動かず、梢だけ少しゆれる（上下 2 つに分けて描く）
  const W = TREE_W * k;
  const H = TREE_H * k;
  const split = 118;
  g.drawImage(img, 0, split, TREE_W, TREE_H - split, q.x - W / 2, q.y - H + split * k, W, (TREE_H - split) * k);
  g.drawImage(img, 0, 0, TREE_W, split, q.x - W / 2 + sway, q.y - H, W, split * k);
  g.restore();
  if (dim) {
    g.save();
    g.globalAlpha = 0.45 * alpha;
    g.fillStyle = '#000';
    g.beginPath();
    g.ellipse(q.x, q.y - H * 0.6, W * 0.42, H * 0.38, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}

/** 花の生け垣（遠近）：低い箱。手前の面と上面に葉と花 */
function hedgeFace(T) {
  return cached(`hedgeFace:${T}`, T, 40, (g) => {
    g.fillStyle = '#2f6a2c';
    g.fillRect(0, 0, T, 40);
    for (let i = 0; i < 60; i++) {
      const k = tileHash(i, 3, 1601);
      g.fillStyle = k < 0.4 ? '#245624' : k < 0.8 ? '#3f8536' : '#58a346';
      g.fillRect(Math.floor(tileHash(i, 1, 1602) * T), Math.floor(tileHash(i, 2, 1603) * 40), 3, 3);
    }
    const cols = ['#ff9dcc', '#ffffff', '#ffb0e0', '#ff6fa8'];
    for (let i = 0; i < 9; i++) {
      g.fillStyle = cols[i % cols.length];
      g.fillRect(Math.floor(tileHash(i, 5, 1604) * (T - 3)), Math.floor(tileHash(i, 6, 1605) * 34), 3, 3);
    }
    const ao = g.createLinearGradient(0, 28, 0, 40);
    ao.addColorStop(0, 'rgba(0,0,0,0)');
    ao.addColorStop(1, 'rgba(0,0,0,0.45)');
    g.fillStyle = ao;
    g.fillRect(0, 28, T, 12);
  });
}
function hedgeTop(T) {
  return cached(`hedgeTop:${T}`, T, T, (g) => {
    g.fillStyle = '#3a7d36';
    g.fillRect(0, 0, T, T);
    for (let i = 0; i < 90; i++) {
      const k = tileHash(i, 7, 1606);
      g.fillStyle = k < 0.35 ? '#2c6430' : k < 0.8 ? '#4f9a43' : '#7fc05a';
      g.fillRect(Math.floor(tileHash(i, 8, 1607) * T), Math.floor(tileHash(i, 9, 1608) * T), 3, 3);
    }
    const cols = ['#ff9dcc', '#ffffff', '#fff07a', '#ff6fa8'];
    for (let i = 0; i < 12; i++) {
      g.fillStyle = cols[i % cols.length];
      g.fillRect(Math.floor(tileHash(i, 10, 1609) * (T - 4)), Math.floor(tileHash(i, 11, 1610) * (T - 4)), 4, 4);
    }
  });
}
export function drawHedgePersp(g, map, x, y, T, P, cam, { alpha = 1, dim = false } = {}) {
  const H = T * 0.62;
  const x0 = x * T - cam.x;
  const y0 = y * T - cam.y + 6;
  const x1 = x0 + T;
  const y1 = y0 + T - 12;
  const hedge = (dx, dy) => map.decoAt?.(x + dx, y + dy) === DECO.HEDGE && map.tileAt(x + dx, y + dy) === TILE.WALL;
  if (glSceneActive()) {
    const t = dim ? 0.6 : 1;
    const sideC = [(0x24 / 255) * t, (0x56 / 255) * t, (0x24 / 255) * t, alpha];
    const side = (sx) => glQuad(null, P.ground(sx, y0, H), P.ground(sx, y1, H), P.ground(sx, y1, 0), P.ground(sx, y0, 0), 0, 0, 0, 0, sideC);
    if (!hedge(-1, 0) && P.tx < x0) side(x0);
    if (!hedge(1, 0) && P.tx > x1) side(x1);
    glQuad(hedgeTop(T), P.ground(x0, y0, H), P.ground(x1, y0, H), P.ground(x1, y1, H), P.ground(x0, y1, H), 0, 0, T, T, [t, t, t, alpha]);
    if (!hedge(0, 1)) {
      const tl = P.ground(x0, y1, H);
      const br = P.ground(x1, y1, 0);
      glQuad(hedgeFace(T), ...R(tl.x, tl.y, br.x - tl.x, br.y - tl.y), 0, 0, T, 40, [t, t, t, alpha]);
    }
    return;
  }
  g.save();
  if (alpha < 1) g.globalAlpha = alpha;
  const side = (sx) => {
    const a = P.ground(sx, y0, H), b = P.ground(sx, y1, H), c = P.ground(sx, y1, 0), d = P.ground(sx, y0, 0);
    g.fillStyle = '#245624';
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.closePath(); g.fill();
  };
  if (!hedge(-1, 0) && P.tx < x0) side(x0);
  if (!hedge(1, 0) && P.tx > x1) side(x1);
  // 上面
  const top = hedgeTop(T);
  P.flat(g, top, 0, 0, T, T, x0, y0, x1, y1, H);   // 2026-12-04：外形で切りぬいて（ギザギザを無くした）
  // 手前の面
  if (!hedge(0, 1)) {
    const tl = P.ground(x0, y1, H);
    const br = P.ground(x1, y1, 0);
    g.drawImage(hedgeFace(T), tl.x, tl.y, br.x - tl.x, br.y - tl.y);
  }
  if (dim) {
    const a = P.ground(x0, y0, H), b = P.ground(x1, y1, 0);
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
  }
  g.restore();
}

/** 草むらの葉（遠近）：マスの奥の列（front=false）と、手前の列（front=true。キャラの足もとを隠す） */
function grassTuft(v) {
  return cached(`tuft:${v}`, 72, 40, (g) => {
    for (let i = 0; i < 16; i++) {
      const x = 2 + Math.floor((i / 16) * 66 + tileHash(v, i, 1701) * 4);
      const h = 18 + Math.floor(tileHash(v, i, 1702) * 20);
      const lean = (tileHash(v, i, 1703) - 0.5) * 8;
      g.strokeStyle = i % 3 === 0 ? '#3f7d34' : i % 3 === 1 ? '#5fa646' : '#4a8f3a';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x, 40);
      g.quadraticCurveTo(x + lean * 0.3, 40 - h * 0.6, x + lean, 40 - h);
      g.stroke();
      g.fillStyle = '#8fd06a';
      g.fillRect(x + lean - 1, 40 - h, 3, 3);
    }
  });
}
export function drawGrassPersp(g, x, y, T, P, cam, front, time) {
  const yy = y * T - cam.y + (front ? T * 0.98 : T * 0.45);
  for (let k = 0; k < 2; k++) {
    const xx = x * T - cam.x + T * (k ? 0.68 : 0.28);
    const q = P.ground(xx, yy);
    const img = grassTuft((x * 7 + y * 3 + k + (front ? 5 : 0)) % 6);
    const sway = Math.sin(time * 1.3 + x + k) * 2 * q.s;
    const w = 72 * 0.62 * q.s;
    const h = 40 * 0.9 * q.s;
    if (glSceneActive() && glQuad(img, ...R(q.x - w / 2 + sway, q.y - h, w, h), 0, 0, 72, 40, [1, 1, 1, 1])) continue;
    g.drawImage(img, q.x - w / 2 + sway, q.y - h, w, h);
  }
}

/**
 * 蛍（2026-12-08）：夜の草原の、ふわふわ飛ぶ小さな光（桃色と黄緑）。主人公のまわりの、決まった場所から（時間で、ゆっくり漂う）
 *   主人公のすぐそばは薄く（主人公に重ねない）
 */
export function drawFirefliesPersp(g, P, hero, camX, camY, T, time) {
  const N = 34;
  const span = 11;   // マス
  const hx = hero.x; const hy = hero.y;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < N; k++) {
    // 主人公のまわりの格子に、1 匹ずつ（主人公が歩いても、世界に留まって見える）
    const gx = Math.floor(hx / span) * span + tileHash(k, 1, 901) * span * 2 - span * 0.5;
    const gy = Math.floor(hy / span) * span + tileHash(k, 2, 901) * span * 2 - span * 1.2;
    const wx = (gx + Math.sin(time * 0.31 + k * 1.7) * 1.4 + Math.sin(time * 0.77 + k) * 0.4) * T;
    const wy = (gy + Math.cos(time * 0.27 + k * 2.1) * 1.2) * T;
    const h = 26 + 40 * tileHash(k, 3, 901) + Math.sin(time * 1.3 + k) * 10;
    const q = P.ground(wx - camX, wy - camY, h);
    if (q.s <= 0.05) continue;
    const blink = Math.max(0, Math.sin(time * (1.1 + tileHash(k, 4, 901)) + k * 3));
    let a = 0.25 + 0.75 * blink;
    const dh = Math.hypot(wx / T - (hx + 0.5), wy / T - (hy + 0.5));
    if (dh < 1.6) a *= Math.max(0.1, (dh - 0.4) / 1.2);
    const pink = k % 3 === 0;
    const r = 13 * q.s;
    const gr = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, r);
    gr.addColorStop(0, pink ? `rgba(255,170,220,${(0.9 * a).toFixed(3)})` : `rgba(220,255,150,${(0.85 * a).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(q.x - r, q.y - r, r * 2, r * 2);
    g.fillStyle = pink ? `rgba(255,235,245,${(0.95 * a).toFixed(3)})` : `rgba(250,255,220,${(0.95 * a).toFixed(3)})`;
    g.fillRect(q.x - 1.5 * q.s, q.y - 1.5 * q.s, 3 * q.s, 3 * q.s);
  }
  g.restore();
}
