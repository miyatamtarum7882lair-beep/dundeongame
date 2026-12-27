// File: src/ui/view/castleVoid.js
// DungeonView のメソッド：淫魔城の吹き抜け（下の階が見える）・壁・天窓
import { castleBelowUnits } from '../../dungeon/castleLevels.js';
import { persp } from '../perspective.js';
import { castleWallStyle, drawCastleFloor } from '../castleView.js';
import { castleFaceImg } from '../brothel3d.js';
import { tileHash } from '../mapRealism.js';
import { tileFeet } from '../../dungeon/gridMath.js';
import { castleRailImg } from './castleAir.js';
import { heartAt } from './groundKit.js';
import { TILE, DECO } from '../../dungeon/tiles.js';

/** 感覚共有の糸（2026-11-30）：主人公の胸と、つながった冒険者の胸を結ぶ、たわんだ桃色の糸。冒険者から主人公へ、小さなハートが流れてくる */
/** 高台・段・窪地の色（2026-12-02。ステージごと）：face 手前の面・side 横の面・edge ふちの光・stair 段・pit* 窪地の内側 */
/** 淫魔城の大階段のマスか（踊り場とまわりの壁も） */
export function castleHallCell(map, x, y) {
  return Boolean(map.castleHalls?.some((sh) => x >= sh.x0 - 1 && x <= sh.x1 + 1 && y >= sh.yTop - 1 && y <= sh.yBot + 1));
}

/** 城の吹き抜けと、天窓 */
const RAIL_H = 30;   // 欄干の高さ

const ease = (v) => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); };
/** 光の絵を作る：点 (u, v)（0〜1）の濃さ k(u, v)・色 col(v) */
function lightArt(w, h, k, col) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x + 0.5) / w, v = (y + 0.5) / h, o = (y * w + x) * 4;
    [img.data[o], img.data[o + 1], img.data[o + 2]] = col(v);
    img.data[o + 3] = Math.round(255 * k(u, v));
  }
  g.putImageData(img, 0, 0);
  return c;
}
let beamArt = null, poolArt = null;
/** 天窓からの光の柱（2026-12-27）：左右と足もとは、なめらかに消える（前は、四角く切れたふちが、床に見えていた）。p0・p1：上の端、q0・q1：床 */
function beamOfLight(g, p0, p1, q0, q1) {
  beamArt ??= lightArt(48, 128, (u, v) => ease(u / 0.42) * ease((1 - u) / 0.42) * (v < 0.35 ? (v / 0.35) * 0.71 : 0.71 + (v - 0.35) * 0.45) * ease((1 - v) / 0.22), (v) => [255, 200 - 30 * v, 230 - 15 * v]);
  const w = (p1.x - p0.x) * 0.25 + (q1.x - q0.x) * 0.75;   // 見えているのは、床に近いほう
  const mx = (p0.x + p1.x) / 2, my = (p0.y + p1.y) / 2, k = 1.08;   // 消えていく足もとの分、床より少し下まで
  const dx = ((q0.x + q1.x) / 2 - mx) * k, dy = ((q0.y + q1.y) / 2 - my) * k;
  g.transform(w / 48, 0, dx / 128, dy / 128, mx - w / 2, my);
  g.drawImage(beamArt, 0, 0);
}
/** 床の光だまり（同じ日）：穴の形（a・b：奥、c・d：手前）。4 つのふちが、なめらかに消える */
function poolOfLight(g, a, b, c, d) {
  poolArt ??= lightArt(64, 64, (u, v) => ease(u / 0.3) * ease((1 - u) / 0.3) * ease(v / 0.3) * ease((1 - v) / 0.3), () => [255, 162, 211]);
  const N = 16;   // 奥ほど狭いので、横の帯に分けて貼る
  for (let i = 0; i < N; i++) {
    const v = (i + 0.5) / N, x0 = a.x + (d.x - a.x) * v, x1 = b.x + (c.x - b.x) * v, y0 = a.y + (d.y - a.y) * (i / N);
    g.drawImage(poolArt, 0, i * (64 / N), 64, 64 / N, x0, y0, x1 - x0, (d.y - a.y) / N);
  }
}

export const castleVoidMethods = {
  /** 淫魔城の上の階（2026-12-05）：吹き抜けの下（下の階）の子（2D の地図用） */
  castleLevelFrame(exp, map, brothel) {
    const below = brothel ? castleBelowUnits(exp) : [];
    this._below = below.length ? new Map(below.map((u) => [u.y * map.w + u.x, u])) : null;
  },

  /** 吹き抜けの下の部屋 1 つ：奥と横の壁・床・柱・下の階の子 */
  atriumRoom({ A, g, map, xa, xb, ya, yb, camX, camY, camYt, p, time, T, H, isVoid, G, quad, below, bm, bc, lit }) {
    const r = A.room;
    if (r.x > xb + 1 || r.x + r.w < xa - 1 || r.y > yb + 2 || r.y + r.h < ya - 1) return;
    let roomLit = false;
    for (let y = A.y0; y <= A.y1 && !roomLit; y++) for (let x = A.x0; x <= A.x1; x++) if (isVoid(x, y) && lit(x, y)) { roomLit = true; break; }
    const x0 = r.x * T; const x1 = (r.x + r.w) * T; const y0 = r.y * T; const y1 = (r.y + r.h) * T;
    // 下の部屋の壁（2026-12-06）：下の階の、その部屋の壁の絵（2 段）。上のほうは、回廊の床の陰で暗い
    const style = bc && bm ? castleWallStyle(bc, bm, r.x + 1, r.y - 1) : 'stone';
    const face = castleFaceImg(T, Math.floor(tileHash(r.x, r.y, 61) * 4), style);
    const wallShade = (pts) => {   // 上（天井の際）ほど暗く、床の際も少し暗い
      const top = Math.min(pts[0].y, pts[1].y); const bot = Math.max(pts[2].y, pts[3].y);
      const gr = g.createLinearGradient(0, top, 0, bot);
      gr.addColorStop(0, 'rgba(14,2,14,0.78)'); gr.addColorStop(0.35, 'rgba(14,2,14,0.3)'); gr.addColorStop(0.85, 'rgba(14,2,14,0.12)'); gr.addColorStop(1, 'rgba(14,2,14,0.45)');
      quad(pts, gr);
    };
    // 奥の壁（y 一定 → 画面では長方形）。2026-12-08（軽量化）：部屋ごとに 1 枚の絵（壁の絵を並べ、陰も焼きこむ）にしまって、1 回で貼る
    const farImg = face ? this.castleAtriumWallImg(bm, face, r, T, 'far') : null;
    if (farImg) { const tl = G(x0, y0, 0); const br = G(x1, y0, -H); g.drawImage(farImg, tl.x, tl.y, br.x - tl.x + 0.6, br.y - tl.y + 0.6); }
    else { quad([G(x0, y0, 0), G(x1, y0, 0), G(x1, y0, -H), G(x0, y0, -H)], '#3c1834'); wallShade([G(x0, y0, 0), G(x1, y0, 0), G(x1, y0, -H), G(x0, y0, -H)]); }
    // 横の壁（見える側だけ）
    for (const [wx, show] of [[x0, persp.tx > x0 - camX], [x1, persp.tx < x1 - camX]]) {
      if (!show) continue;
      const sideImg = face ? this.castleAtriumWallImg(bm, face, r, T, 'side') : null;
      if (sideImg) persp.side(g, sideImg, wx - camX, y0 - camYt, y1 - camYt, 0, -H, { reps: 1, n: Math.max(4, r.h) });
      else { quad([G(wx, y0, 0), G(wx, y1, 0), G(wx, y1, -H), G(wx, y0, -H)], '#2e1229'); wallShade([G(wx, y0, 0), G(wx, y1, 0), G(wx, y1, -H), G(wx, y0, -H)]); }
    }
    // 下の部屋の床：下の階の床の絵（陰を焼きこんで、しまっておく）
    const floorImg = this.castleBelowFloorImg(bm, bc, map, r, T);
    if (floorImg) persp.flat(g, floorImg, 0, 0, floorImg.width, floorImg.height, x0 - camX, y0 - camYt, x1 - camX, y1 - camYt, -H, Math.max(8, r.h * 4), 3);   // 細切れを細かく（深くしたので、ふちのぎざぎざが見えた。2026-12-08）
    else for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) quad([G(x * T, y * T, -H), G(x * T + T, y * T, -H), G(x * T + T, y * T + T, -H), G(x * T, y * T + T, -H)], (x + y) % 2 ? '#7a3a68' : '#5e2a54');
    // 吹き抜けの真下は、上からの明かりで、ほんのり桃色（ゆっくり揺れる）
    {
      const c0 = G((A.x0 + A.x1 + 1) * T / 2, (A.y0 + A.y1 + 1) * T / 2, -H);
      const rad = Math.max(40, Math.abs(G((A.x1 + 1) * T, A.y0 * T, -H).x - G(A.x0 * T, A.y0 * T, -H).x) * 0.6);
      const gr = g.createRadialGradient(c0.x, c0.y, 0, c0.x, c0.y, rad);
      gr.addColorStop(0, `rgba(255,150,205,${(0.2 + 0.04 * Math.sin(time * 1.3)).toFixed(3)})`); gr.addColorStop(1, 'rgba(255,150,205,0)');
      g.fillStyle = gr; g.fillRect(c0.x - rad, c0.y - rad, rad * 2, rad * 2);
    }
    // 行ごと：柱（下の床から上の階の床まで。丸みの陰と金の帯）→ 下の階の子
    const units = (below?.units ?? []).filter((u) => u.kind === 'enemy' && u.hp > 0 && u.tx >= r.x && u.tx < r.x + r.w && u.ty >= r.y && u.ty < r.y + r.h);
    for (let y = r.y; y < r.y + r.h; y++) {
      for (const q of r.pillars ?? []) {
        if (q.y !== y) continue;
        const px0 = q.x * T + 4; const px1 = (q.x + 1) * T - 4; const py0 = q.y * T + 4; const py1 = (q.y + 1) * T - 4;
        const fb = G(px0, py1, -H);   // 根もとの影
        g.fillStyle = 'rgba(10,0,12,0.4)'; g.beginPath(); g.ellipse(fb.x + (G(px1, py1, -H).x - fb.x) / 2, fb.y, (G(px1, py1, -H).x - fb.x) * 0.75, 7 * fb.s, 0, 0, Math.PI * 2); g.fill();
        if (persp.tx < px0 - camX) quad([G(px0, py0, 0), G(px0, py1, 0), G(px0, py1, -H), G(px0, py0, -H)], '#2c0f27');
        if (persp.tx > px1 - camX) quad([G(px1, py0, 0), G(px1, py1, 0), G(px1, py1, -H), G(px1, py0, -H)], '#2c0f27');
        const a0 = G(px0, py1, 0); const a1 = G(px1, py1, -H);
        const gr = g.createLinearGradient(a0.x, 0, a1.x, 0);
        gr.addColorStop(0, '#3a1534'); gr.addColorStop(0.3, '#7a3468'); gr.addColorStop(0.55, '#5a2250'); gr.addColorStop(1, '#2a0d25');
        quad([a0, G(px1, py1, 0), a1, G(px0, py1, -H)], gr);
        for (const hh of [-H + 10, -H + 16, -14, -8]) quad([G(px0 - 3, py1 + 1, hh), G(px1 + 3, py1 + 1, hh), G(px1 + 3, py1 + 1, hh - 3), G(px0 - 3, py1 + 1, hh - 3)], 'rgba(255,211,107,0.55)');   // 柱頭と台座の金の帯
        quad([G(px0, py1, 0), G(px1, py1, 0), G(px1, py1, -H * 0.4), G(px0, py1, -H * 0.4)], 'rgba(10,0,12,0.35)');   // 上は回廊の陰
      }
      if (!roomLit) continue;
      for (const u of units) {
        const rt = u.renderTile(p);
        if (Math.round(rt.y) !== y) continue;
        const feet = tileFeet(rt.x, rt.y, T);
        const q = persp.ground(feet.x - camX, feet.y - camY, -H);
        g.fillStyle = 'rgba(10,0,12,0.35)'; g.beginPath(); g.ellipse(q.x, q.y, 16 * q.s, 5 * q.s, 0, 0, Math.PI * 2); g.fill();   // 足もとの影
        const v = this.viewFor(u);
        v.x = q.x; v.y = q.y;
        g.save();
        g.translate(q.x, q.y); g.scale(q.s, q.s); g.translate(-q.x, -q.y);
        v.draw(g);
        g.restore();
      }
    }
    if (!roomLit) quad([G(x0, y0, -H), G(x1, y0, -H), G(x1, y1, -H), G(x0, y1, -H)], 'rgba(0,0,0,0.5)');
  },

  /** 回廊の床板の断面（金の縁・化粧の帯・歯飾り・下の陰） */
  atriumSlabs({ camX, T, isVoid, cells, G, quad }) {
    // 回廊の床板の断面（2026-12-06：厚く。上から金の縁・化粧の帯・歯飾り・下の陰）
    const SL = 34;
    const slab = (a, b, side) => {   // a・b：穴の口のふちの 2 点（床の高さ）
      const P = (h) => [G(a[0], a[1], h), G(b[0], b[1], h)];
      const band = (h0, h1, col) => { const [p0, p1] = P(h0); const [q1, q0] = [G(b[0], b[1], h1), G(a[0], a[1], h1)]; quad([p0, p1, q1, q0], col); };
      band(0, -SL, side ? '#22091d' : '#2e1028');
      band(-4, -13, side ? '#3a1532' : '#4c1c42');
      band(0, -3, '#ffd36b');
      band(-13, -15, 'rgba(255,211,107,0.55)');
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = Math.max(1, Math.round(len / 8));
      for (let k = 0; k < n; k += 1) {   // 歯飾り
        const t0 = (k + 0.2) / n; const t1 = (k + 0.65) / n;
        const u0 = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0]; const u1 = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1];
        quad([G(u0[0], u0[1], -18), G(u1[0], u1[1], -18), G(u1[0], u1[1], -24), G(u0[0], u0[1], -24)], 'rgba(255,190,225,0.22)');
      }
      band(-28, -SL, 'rgba(8,0,10,0.55)');
    };
    for (const c of cells) {
      const X0 = c.x * T; const X1 = X0 + T; const Y0 = c.y * T; const Y1 = Y0 + T;
      if (!isVoid(c.x, c.y - 1)) slab([X0, Y0], [X1, Y0], false);
      if (!isVoid(c.x - 1, c.y) && persp.tx > X0 - camX) slab([X0, Y0], [X0, Y1], true);
      if (!isVoid(c.x + 1, c.y) && persp.tx < X1 - camX) slab([X1, Y0], [X1, Y1], true);
    }
  },

  /** 吹き抜けのまわりの欄干 */
  atriumRails({ g, camX, camYt, T, isVoid, cells, G }) {
    // 吹き抜けのまわりの欄干（2026-12-06：台座・ずらりと並ぶ手すり子・笠木。穴のふちから少し内側）
    const IN = 3;
    const rails = [];
    for (const c of cells) {
      const X0 = c.x * T; const X1 = X0 + T; const Y0 = c.y * T; const Y1 = Y0 + T;
      if (!isVoid(c.x, c.y - 1)) rails.push([[X0, Y0 - IN], [X1, Y0 - IN], 'far']);
      if (!isVoid(c.x - 1, c.y)) rails.push([[X0 - IN, Y0], [X0 - IN, Y1], 'side']);
      if (!isVoid(c.x + 1, c.y)) rails.push([[X1 + IN, Y0], [X1 + IN, Y1], 'side']);
      if (!isVoid(c.x, c.y + 1)) rails.push([[X0, Y1 + IN], [X1, Y1 + IN], 'near']);
    }
    // 2026-12-08（軽量化）：まっすぐ続く辺は 1 本にまとめ、手すり子は、組（奥・横・手前）ごとに 1 つの形にまとめて塗る
    const runs = [];
    {
      const key = (r) => r[2] + (r[2] === 'side' ? 'x' + r[0][0] : 'y' + r[0][1]);
      const byKey = new Map();
      for (const r of rails) { const k = key(r); if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(r); }
      for (const list of byKey.values()) {
        const side = list[0][2] === 'side';
        list.sort((u, v) => side ? u[0][1] - v[0][1] : u[0][0] - v[0][0]);
        let cur = null;
        for (const r of list) {
          if (cur && (side ? cur[1][1] === r[0][1] : cur[1][0] === r[0][0])) cur[1] = r[1];
          else { cur = [r[0].slice(), r[1].slice(), r[2]]; runs.push(cur); }
        }
      }
    }
    const order = { far: 0, side: 1, near: 2 };
    runs.sort((u, v) => order[u[2]] - order[v[2]] || u[0][1] - v[0][1]);
    // 欄干は、1 本ずつ、しまっておいた絵（台座・手すり子・笠木）を貼る。奥・手前の辺は画面で長方形、横の辺は遠近の縦の面
    for (const [a, b, kind] of runs) {
      const near = kind === 'near';
      const nT = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / T));
      const img = castleRailImg(nT, near, T, RAIL_H);
      if (!img) continue;
      if (kind === 'side') persp.side(g, img, a[0] - camX, a[1] - camYt, b[1] - camYt, RAIL_H + 1, 0, { reps: 1, n: Math.max(2, nT) });
      else { const tl = G(a[0], a[1], RAIL_H + 1); const br = G(b[0], b[1], 0); g.drawImage(img, tl.x, tl.y, br.x - tl.x, br.y - tl.y); }
    }
  },

  /** 欄干の角の親柱 */
  atriumPosts({ g, T, isVoid, cells, G, quad }) {
    // 欄干の角の親柱
    const posts = new Set();
    for (const c of cells) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const gx = c.x + dx; const gy = c.y + dy;
      const n4 = [isVoid(gx - 1, gy - 1), isVoid(gx, gy - 1), isVoid(gx - 1, gy), isVoid(gx, gy)].filter(Boolean).length;
      if (n4 === 1 || n4 === 3) posts.add(gx + ',' + gy);
    }
    for (const k of posts) {
      const [gx, gy] = k.split(',').map(Number);
      const cx = gx * T; const cy = gy * T;
      const b0 = G(cx - 4, cy + 4, 0); const b1 = G(cx + 4, cy + 4, RAIL_H + 6);
      quad([b0, { x: b1.x, y: b0.y }, b1, { x: b0.x, y: b1.y }], '#7a2c64');
      quad([{ x: b0.x - 1, y: b1.y }, { x: b1.x + 1, y: b1.y }, { x: b1.x + 1, y: b1.y + 3 }, { x: b0.x - 1, y: b1.y + 3 }], '#ffd36b');
      const tip = G(cx, cy + 4, RAIL_H + 12);
      g.fillStyle = '#ff8fc0'; g.beginPath(); g.arc(tip.x, tip.y, 3 * tip.s, 0, Math.PI * 2); g.fill();
    }
  },

  /**
   * 淫魔城の上の階の吹き抜け（2026-12-05 作り直し 2）：穴の口の中だけに、はるか下（1 階ぶん = 大階段の 10 段）の下の階を描く。
   *   下の部屋の床（回廊の下まで続く）・奥の壁・柱（上の階の柱と同じ所）・下の階の子（いま動いている）・回廊の床板のふち
   */
  castleVoidPersp(g, exp, map, xa, xb, ya, yb, camX, camY, camYt, p, time) {
    const L = exp.castleLv;
    this._voidStat = { L: Boolean(L), lv: L?.level, at: L?.atrium?.length ?? 0 };
    if (!L || L.level !== 'upper' || !L.atrium?.length) return;
    const T = this.B.tile.size;
    // 見かけの深さ：ほんとうは 1 階ぶん（大階段の 10 段 = 300）だが、斜め上からのカメラでは、それだと穴の奥の壁しか見えない。
    //   下の部屋の床と子が見えるよう、浅めに描く（voidDepth。数値は仮。2026-12-06：壁の絵 2 段ぶん = 152）
    const H = this.B.render.persp.voidDepth ?? 152;
    const inside = (x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h;
    const isVoid = (x, y) => inside(x, y) && map.deco[y * map.w + x] === DECO.VOID;
    const cells = [];
    for (let y = Math.max(0, ya); y <= Math.min(map.h - 1, yb + 1); y++) for (let x = Math.max(0, xa); x <= Math.min(map.w - 1, xb); x++) {
      if (isVoid(x, y) && map.explored[y * map.w + x]) cells.push({ x, y });
    }
    this._voidStat.cells = cells.length;
    if (!cells.length) return;
    const G = (wx, wy, h) => persp.ground(wx - camX, wy - camYt, h);
    const poly = (pts) => { g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (let k = 1; k < pts.length; k++) g.lineTo(pts[k].x, pts[k].y); g.closePath(); };
    const quad = (pts, col) => { poly(pts); g.fillStyle = col; g.fill(); };
    const below = exp.castleBelow?.() ?? null;
    const bm = below?.map ?? null;
    const bc = below?.castle ?? null;
    g.save();
    // 穴の口（床の高さ）で切りぬく
    // 2026-12-08（軽量化）：マスごとではなく、行ごとの、つながった区間で（切りぬきの形が単純になる）
    g.beginPath();
    for (let k = 0; k < cells.length;) {
      const c = cells[k]; let e = k;
      while (e + 1 < cells.length && cells[e + 1].y === c.y && cells[e + 1].x === cells[e].x + 1) e++;
      const xe = cells[e].x + 1;
      const p0 = G(c.x * T, c.y * T, 0); const p1 = G(xe * T, c.y * T, 0); const p2 = G(xe * T, c.y * T + T, 0); const p3 = G(c.x * T, c.y * T + T, 0);
      g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.lineTo(p2.x, p2.y); g.lineTo(p3.x, p3.y); g.closePath();
      k = e + 1;
    }
    g.clip();
    const lit = (x, y) => map.visible[y * map.w + x];
    for (const A of L.atrium) this.atriumRoom({ A, g, map, xa, xb, ya, yb, camX, camY, camYt, p, time, T, H, isVoid, G, quad, below, bm, bc, lit });
    // 下の階は、少し暗く・奥ほど霞む
    {
      const top = G(0, -99999, 0).y;
      g.fillStyle = 'rgba(24,0,26,0.08)'; g.fillRect(-9999, top - 9999, 99999, 99999);
    }
    this.atriumSlabs({ camX, T, isVoid, cells, G, quad });
    g.restore();
    this.atriumRails({ g, camX, camYt, T, isVoid, cells, G });
    this.atriumPosts({ g, T, isVoid, cells, G, quad });
  },

  /** 吹き抜けの下の部屋の壁の絵（2026-12-08）：壁の絵を横に並べ・縦に 2 段。上（天井の際）ほど暗い陰を焼きこむ。横の壁は、さらに暗く */
  castleAtriumWallImg(bm, face, r, T, kind) {
    if (typeof document === 'undefined') return null;
    this._atriumWallImgs ??= new WeakMap();
    const key = bm ?? this;
    let M = this._atriumWallImgs.get(key);
    if (!M) { M = new Map(); this._atriumWallImgs.set(key, M); }
    const id = r.x + ',' + r.y + ',' + r.w + ',' + r.h + ',' + kind;
    if (M.has(id)) return M.get(id);
    const n = kind === 'far' ? r.w : r.h;
    const fw = Math.max(8, Math.round(face.width / 2)); const fh = Math.max(8, Math.round(face.height / 2));
    const c = document.createElement('canvas');
    c.width = n * fw; c.height = fh * 2;
    const g = c.getContext('2d');
    for (let k = 0; k < n; k++) { g.drawImage(face, k * fw, 0, fw, fh); g.drawImage(face, k * fw, fh, fw, fh); }
    const gr = g.createLinearGradient(0, 0, 0, c.height);
    gr.addColorStop(0, 'rgba(14,2,14,0.78)'); gr.addColorStop(0.35, 'rgba(14,2,14,0.3)'); gr.addColorStop(0.85, 'rgba(14,2,14,0.12)'); gr.addColorStop(1, 'rgba(14,2,14,0.45)');
    g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
    if (kind === 'side') { g.fillStyle = 'rgba(10,0,14,0.22)'; g.fillRect(0, 0, c.width, c.height); }   // 横の壁は、光が当たりにくい
    M.set(id, c);
    return c;
  },

  /**
   * 淫魔城の下の階の、吹き抜けのある広間（2026-12-08）：上の階の穴から落ちる、桃色がかった光。
   *   光の柱（少し斜め）・床の光だまり・ゆっくり降りる光の粒。キャラより先に描く（キャラの上には重ねない）
   */
  castleSkylightPersp(g, exp, map, xa, xb, ya, yb, camX, camYt, time) {
    const L = exp.castleLv;
    if (!L || L.level !== 'lower' || this._castle?.theme === 'garden') return;
    const T = this.B.tile.size;
    const G = (wx, wy, h) => persp.ground(wx - camX, wy - camYt, h);
    const TOP = 560;   // 光の柱の上の高さ（画面の上へ抜ける）
    const SX = -T * 1.2; const SY = -T * 0.9;   // 光の傾き（北西の高窓から）
    for (const r of map.rooms ?? []) {
      if (!r.openAbove) continue;
      const vx0 = r.x + 2; const vx1 = r.x + r.w - 3; const vy0 = r.y + 2; const vy1 = r.y + r.h - 3;
      if (vx1 < xa - 6 || vx0 > xb + 6 || vy1 < ya - 4 || vy0 > yb + 3) continue;
      if (!map.explored[(r.y + (r.h >> 1)) * map.w + r.x + (r.w >> 1)]) continue;
      const X0 = vx0 * T; const X1 = (vx1 + 1) * T; const Y0 = vy0 * T; const Y1 = (vy1 + 1) * T;
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.imageSmoothingEnabled = true;   // 小さな絵を、なめらかに広げる
      // 床の光だまり（穴の形。ふちは、やわらかく）
      {
        const o = T * 0.5;   // ぼけるふちの分、少し外まで
        const a = G(X0 - o, Y0 - o, 0); const b = G(X1 + o, Y0 - o, 0); const c = G(X1 + o, Y1 + o, 0); const d = G(X0 - o, Y1 + o, 0);
        g.save();
        g.globalAlpha *= 0.13 + 0.02 * Math.sin(time * 0.9 + r.x);
        poolOfLight(g, a, b, c, d);
        g.restore();
      }
      // 光の柱：何本かの帯（上の穴のふち → 床）。ゆっくり明るさが揺れる
      const bands = Math.max(3, Math.min(7, Math.round((vx1 - vx0 + 1) / 2.5)));
      for (let k = 0; k < bands; k++) {
        const u0 = k / bands; const u1 = (k + 1) / bands;
        const bx0 = X0 + (X1 - X0) * u0; const bx1 = X0 + (X1 - X0) * u1;
        const al = 0.045 + 0.035 * (0.5 + 0.5 * Math.sin(time * 0.55 + k * 1.9 + r.y));
        const fy = Y0 + (Y1 - Y0) * (0.25 + 0.5 * ((k * 0.37) % 1));   // 帯の床の奥行き（帯ごとに少しずらす）
        const p0 = G(bx0 + SX, fy + SY, TOP); const p1 = G(bx1 + SX, fy + SY, TOP);
        const q1 = G(bx1, fy, 0); const q0 = G(bx0, fy, 0);
        g.save();
        g.globalAlpha *= al * 1.4;
        beamOfLight(g, p0, p1, q0, q1);
        g.restore();
      }
      // 光の粒（ゆっくり降りて、消える。ときどきハート）
      const nMote = Math.min(26, Math.round((vx1 - vx0 + 1) * (vy1 - vy0 + 1) / 6));
      for (let k = 0; k < nMote; k++) {
        const h0 = tileHash(r.x + k, r.y, 3101); const h1 = tileHash(r.y, r.x + k, 3102); const h2 = tileHash(k, r.x * 3 + r.y, 3103);
        const life = 9 + h2 * 6;
        const t = ((time + h0 * life) % life) / life;   // 0 → 1：上から床へ
        const hgt = TOP * 0.55 * (1 - t);
        const wx = X0 + (X1 - X0) * h0 + SX * (hgt / TOP) + Math.sin(time * 0.7 + k) * 6;
        const wy = Y0 + (Y1 - Y0) * h1 + SY * (hgt / TOP);
        const q = G(wx, wy, hgt);
        const fa = Math.sin(t * Math.PI) * 0.55;
        if (k % 7 === 0) { g.fillStyle = `rgba(255,160,210,${fa.toFixed(2)})`; heartAt(g, q.x, q.y, 3.2 * q.s); }
        else { g.fillStyle = `rgba(255,235,245,${fa.toFixed(2)})`; g.beginPath(); g.arc(q.x, q.y, Math.max(0.8, 1.5 * q.s), 0, Math.PI * 2); g.fill(); }
      }
      g.restore();
    }
  },

  /** 吹き抜けの下の部屋の床の絵（2026-12-06）：下の階の床の模様に、回廊の下の陰・壁ぎわの陰・置き物の暗がりを焼きこむ。下の地図ごとにしまう */
  castleBelowFloorImg(bm, bc, upMap, r, T) {
    if (!bm || !bc || typeof document === 'undefined') return null;
    this._belowFloorImgs ??= new WeakMap();
    let M = this._belowFloorImgs.get(bm);
    if (!M) { M = new Map(); this._belowFloorImgs.set(bm, M); }
    const key = r.x + ',' + r.y + ',' + r.w + ',' + r.h;
    if (M.has(key)) return M.get(key);
    const c = document.createElement('canvas');
    c.width = r.w * T; c.height = r.h * T;
    const g = c.getContext('2d');
    g.translate(-r.x * T, -r.y * T);
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      drawCastleFloor(g, T, bc, bm, x, y, false);
      if (bm.tileAt(x, y) === TILE.WALL) { g.fillStyle = 'rgba(16,4,16,0.85)'; g.fillRect(x * T, y * T, T, T); }
      // 回廊（上の階の床）の真下：上からの明かりが届かない
      if (upMap.deco[y * upMap.w + x] !== DECO.VOID) { g.fillStyle = 'rgba(12,0,14,0.32)'; g.fillRect(x * T, y * T, T, T); }
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    // 壁ぎわの陰（4 辺）
    const E = T * 0.6;
    const edge = (x, y, w, h, x2, y2) => { const gr = g.createLinearGradient(x, y, x2, y2); gr.addColorStop(0, 'rgba(8,0,10,0.55)'); gr.addColorStop(1, 'rgba(8,0,10,0)'); g.fillStyle = gr; g.fillRect(x, y, w, h); };
    edge(0, 0, c.width, E, 0, E); edge(0, c.height - E, c.width, E, 0, c.height - E < 0 ? 0 : c.height);
    edge(0, 0, E, c.height, E, 0); edge(c.width - E, 0, E, c.height, c.width, 0);
    // 回廊の陰のふちを、少しぼかす
    g.filter = 'blur(6px)'; g.globalAlpha = 0.6; g.drawImage(c, 0, 0); g.filter = 'none'; g.globalAlpha = 1;
    M.set(key, c);
    return c;
  }
};
