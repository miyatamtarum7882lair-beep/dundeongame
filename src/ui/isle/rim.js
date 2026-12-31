// File: src/ui/isle/rim.js
// 星空の浮島の縁（2026-12-28）：床の下の、切り石の帯と岩の崖（下は雲へ溶ける）・石の橋の横・縁の手すり
//   崖は、床を貼る前に描く（床が、その上のふちを隠す）。手すりは、行ごとに（キャラの前後が合うように）
//   手すりの高さ：手前（南）の縁は低く。その行に立つ子の足を隠さない（足はマスのまん中、縁はマスの南のふちの外）
import { tileHash } from '../mapRealism.js';
import { isLand } from './shape.js';
import { css, lerp3 } from './tint.js';

const H = (a, b, n) => tileHash(a, b, 7800 + n);
const BAND = 20;   // 切り石の帯の高さ

/** 縁の外に、すぐ別の島があるか（せまいすき間では、岩を浅くして、あいだの雲を見せる） */
function gapAt(map, T, p) {
  for (let k = 1; k <= 7; k++) { const x = Math.floor((p.x + p.nx * k * T * 0.5) / T), y = Math.floor((p.y + p.ny * k * T * 0.5) / T); if (k > 1 && isLand(map, x, y)) return k * 0.5; }
  for (let k = 1; k <= 3; k++) if (p.ny > 0.3 && isLand(map, Math.floor(p.x / T), Math.floor((p.y + 6) / T) + k)) return k;
  return 9;
}

/** 線の 1 点ごとの、崖の深さ（1 度だけ決める） */
function depths(map, S, T) {
  if (S.depth) return;
  S.depth = true;
  for (const L of S.loops) {
    L.pts.forEach((p, i) => {
      const side = Math.abs(p.ny) < 0.5;
      const gap = gapAt(map, T, p);
      const base = gap <= 1.5 ? 20 : gap < 4 ? 36 : side ? 92 : 132;
      p.d = base * (0.72 + 0.56 * H(i, 1, 1)) + (H(Math.floor(i / 4), 2, 1) > 0.66 && base > 60 ? 54 : 0);
    });
    const n = L.pts.length, d0 = L.pts.map((p) => p.d);
    L.pts.forEach((p, i) => { p.d = d0[(i + n - 1) % n] * 0.25 + d0[i] * 0.5 + d0[(i + 1) % n] * 0.25; });
  }
}

/** 崖：カメラから見える側だけ。G(x, y, h)：ワールド → 画面 */
export function drawCliffs(g, G, L, map, S, T, eyeX, eyeY) {
  depths(map, S, T);
  const band = lerp3([206, 199, 228], [240, 190, 218], L.k * 0.6), bandDark = lerp3([150, 141, 186], [190, 128, 166], L.k * 0.6);
  for (const loop of S.loops) {
    const n = loop.pts.length;
    const see = loop.pts.map((p) => p.nx * (eyeX - p.x) + p.ny * (eyeY - p.y) > 0);
    // 続いて見える区間に分ける
    let s0 = see.findIndex((v, i) => v && !see[(i + n - 1) % n]);
    if (s0 < 0) continue;
    for (let i = 0; i < n;) {
      if (!see[(s0 + i) % n]) { i++; continue; }
      const run = [];
      while (i < n && see[(s0 + i) % n]) { run.push(loop.pts[(s0 + i) % n]); i++; }
      if (run.length < 2) continue;
      // 岩：下ほど島の内へすぼまる。層ごとに、雲の色へ
      const at = (p, k, u) => { const j = u * p.d; const inn = 0.42 * j + 5 * Math.sin(k * 1.7 + u * 6); return G(p.x - p.nx * inn, p.y - p.ny * inn, -BAND - j); };
      const NL = 6;
      let up = run.map((p, k) => at(p, k, 0));
      for (let q = 1; q <= NL; q++) {
        const u = q / NL;
        const dn = run.map((p, k) => at(p, k, Math.min(1, u * (0.9 + 0.2 * H(k, q, 2)))));
        const f = u ** 1.4;
        g.fillStyle = css(lerp3(lerp3(L.rock, L.rockDark, Math.min(1, u * 1.5)), L.cloudBody, f * 0.6), q === NL ? 0.5 : 1);
        g.beginPath();
        up.forEach((p, k) => (k ? g.lineTo(p.x, p.y - 1) : g.moveTo(p.x, p.y - 1)));
        for (let k = dn.length - 1; k >= 0; k--) g.lineTo(dn[k].x, dn[k].y);
        g.closePath(); g.fill();
        up = dn;
      }
      // 岩の面：ところどころに、暗いひだと明るい稜線
      for (const [m, col] of [[0, css(L.rockDark, 0.34)], [1, css([255, 255, 255], 0.13)]]) {
        g.fillStyle = col;
        g.beginPath();
        for (let k = 1; k < run.length - 1; k++) {
          if (H(k, m, 3) > 0.4) continue;
          const a = at(run[k - 1 + m], k, 0.02), b = at(run[k], k, 0.02), c = at(run[k], k, 0.5 + 0.35 * H(k, m, 4));
          g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.closePath();
        }
        g.fill();
      }
      // 切り石の帯
      const top = run.map((p) => G(p.x, p.y, 0)), mid = run.map((p) => G(p.x, p.y, -BAND * 0.32)), bot = run.map((p) => G(p.x - p.nx * 3, p.y - p.ny * 3, -BAND));
      const strip = (a, b, col) => { g.fillStyle = col; g.beginPath(); a.forEach((p, k) => (k ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); for (let k = b.length - 1; k >= 0; k--) g.lineTo(b[k].x, b[k].y); g.closePath(); g.fill(); };
      strip(top, bot, css(bandDark));
      strip(top, mid, css(band));
      g.strokeStyle = css(L.rockDark, 0.4);
      g.lineWidth = 1;
      g.beginPath();
      for (let k = 0; k < run.length; k += 3) { g.moveTo(mid[k].x, mid[k].y); g.lineTo(bot[k].x, bot[k].y); }
      g.stroke();
    }
  }
}

/** 石の橋の横と、下のアーチ（床を貼る前） */
export function drawBridgeSides(g, G, L, S, eyeX) {
  const c0 = css(lerp3([188, 180, 214], [224, 170, 202], L.k * 0.6)), c1 = css(lerp3([132, 122, 172], [170, 110, 154], L.k * 0.6));
  for (const b of S.bridges) {
    const D = 16;
    const face = (pt) => {   // pt(u, h)：橋の横の面。u 0〜1（橋の長さの向き）
      g.fillStyle = c1;
      g.beginPath();
      let p = pt(0, 0); g.moveTo(p.x, p.y);
      p = pt(1, 0); g.lineTo(p.x, p.y);
      for (let i = 0; i <= 10; i++) { const u = 1 - i / 10; p = pt(u, -D - 22 * (2 * u - 1) ** 2); g.lineTo(p.x, p.y); }
      g.closePath(); g.fill();
      g.fillStyle = c0;
      g.beginPath();
      for (const [u, h] of [[0, 0], [1, 0], [1, -7], [0, -7]]) { p = pt(u, h); g.lineTo(p.x, p.y); }
      g.closePath(); g.fill();
    };
    if (b.vert) {
      if (eyeX < b.x0) face((u, h) => G(b.x0, b.y0 + (b.y1 - b.y0) * u, h));
      if (eyeX > b.x1) face((u, h) => G(b.x1, b.y0 + (b.y1 - b.y0) * u, h));
    } else face((u, h) => G(b.x0 + (b.x1 - b.x0) * u, b.y1, h));
  }
}

/** 手すりの 1 列の線（橋の両わき）を、島の縁と同じ切れ目に */
function bridgeSegs(S, T) {
  if (S.bridgeRails) return S.bridgeRails;
  const by = new Map();
  const put = (a, b, nx, ny, at) => { const row = Math.floor((a.y + b.y) / 2 / T); if (!by.has(row)) by.set(row, []); by.get(row).push({ a, b, nx, ny, len: Math.hypot(b.x - a.x, b.y - a.y), at, bridge: true }); };
  const line = (x0, y0, x1, y1, nx, ny) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.round(L / 16); for (let i = 0; i < n; i++) put({ x: x0 + ((x1 - x0) * i) / n, y: y0 + ((y1 - y0) * i) / n }, { x: x0 + ((x1 - x0) * (i + 1)) / n, y: y0 + ((y1 - y0) * (i + 1)) / n }, nx, ny, (L * i) / n); };
  for (const b of S.bridges) {
    if (b.vert) { line(b.x0 + 2, b.y0 + 8, b.x0 + 2, b.y1 - 8, -1, 0); line(b.x1 - 2, b.y0 + 8, b.x1 - 2, b.y1 - 8, 1, 0); }
    else { line(b.x0 + 8, b.y0 + 2, b.x1 - 8, b.y0 + 2, 0, -1); line(b.x0 + 8, b.y1 - 2, b.x1 - 8, b.y1 - 2, 0, 1); }
  }
  return (S.bridgeRails = by);
}

/** 手すりの、その行のぶん：低い土台・手すり子・親柱（先に小さな星の玉）・上の手すり */
export function drawRailRow(g, G, L, S, T, row) {
  const list = [...(S.segsByRow.get(row) ?? []), ...(bridgeSegs(S, T).get(row) ?? [])];
  if (!list.length) return;
  const w = lerp3([255, 255, 255], [255, 214, 232], L.k), m = lerp3([204, 196, 226], [236, 176, 206], L.k * 0.8), d = lerp3([146, 137, 184], [190, 122, 164], L.k * 0.8);
  const quads = (col, each) => { g.fillStyle = col; g.beginPath(); for (const s of list) each(s, (a, b, c, e) => { g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(e.x, e.y); g.closePath(); }); g.fill(); };
  // 高さは、縁の点ごとに（南を向くほど低く）。区切りごとに決めると、向きの変わる所で段がつき、上の手すりが切れて見えた（2026-12-31）
  const hAt = (s, p) => (s.bridge ? 24 : 30 - 7 * Math.max(0, Math.min(1, ((p.ny ?? s.ny) - 0.1) / 0.6)));
  // 土台
  quads(css(d), (s, q) => q(G(s.a.x, s.a.y, 0), G(s.b.x, s.b.y, 0), G(s.b.x, s.b.y, 5), G(s.a.x, s.a.y, 5)));
  // 手すり子（上ほど少し細い）
  quads(css(m), (s, q) => {
    const x = (s.a.x + s.b.x) / 2, y = (s.a.y + s.b.y) / 2, h = (hAt(s, s.a) + hAt(s, s.b)) / 2 - 4;
    q(G(x - 2.6, y, 4), G(x + 2.6, y, 4), G(x + 1.9, y, h), G(x - 1.9, y, h));
  });
  // 上の手すり：手前の面と、上の面
  const across = (p, s, k) => [p.x + (p.nx ?? s.nx) * k, p.y + (p.ny ?? s.ny) * k];   // 点ごとの外向き（2026-12-31：区切りごとの向きだと、曲がり角で面のあいだが開いて、ギザギザに見えた）
  quads(css(m), (s, q) => { const h = hAt(s, s.a), e = hAt(s, s.b); q(G(s.a.x, s.a.y + 3, h), G(s.b.x, s.b.y + 3, e), G(s.b.x, s.b.y + 3, e - 6), G(s.a.x, s.a.y + 3, h - 6)); });
  quads(css(w), (s, q) => { const h = hAt(s, s.a), e = hAt(s, s.b); q(G(...across(s.a, s, -4), h), G(...across(s.b, s, -4), e), G(...across(s.b, s, 4), e), G(...across(s.a, s, 4), h)); });
  // 親柱：およそ 2 マスごと
  for (const s of list) {
    const every = s.bridge ? 1e9 : 132;
    if (!(Math.floor(s.at / every) !== Math.floor((s.at + s.len) / every) || (s.bridge && s.at < 1))) continue;
    const { x, y } = s.b, h = hAt(s, s.b) + 6;
    const face = [G(x - 6, y + 5, 0), G(x + 6, y + 5, 0), G(x + 6, y + 5, h), G(x - 6, y + 5, h)];
    g.fillStyle = css(m); g.beginPath(); face.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill();
    const cap = [G(x - 7.5, y - 6, h), G(x + 7.5, y - 6, h), G(x + 7.5, y + 6.5, h), G(x - 7.5, y + 6.5, h)];
    g.fillStyle = css(w); g.beginPath(); cap.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill();
    const o = G(x, y, h + 6);
    g.fillStyle = css(L.lamp); g.beginPath(); g.arc(o.x, o.y, 4.6 * o.s, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(o.x - 1.2 * o.s, o.y - 1.4 * o.s, 1.8 * o.s, 0, Math.PI * 2); g.fill();
  }
}

/** 島のすそにかかる雲（崖の下・床を貼る前）と、島の影 */
export function drawIsleFoot(g, G, L, S, hz, glowAt, liftedCss) {
  // 影：雲海の上に落ちる、島の形のやわらかな影。雲海の果て（hz）より上へは、はみ出さない（月や星空が沈む）
  for (const loop of S.loops) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of loop.pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    const c = G((x0 + x1) / 2, (y0 + y1) / 2 + 120, -400), e = G(x1, (y0 + y1) / 2 + 120, -400), f = G((x0 + x1) / 2, y1 + 120, -400);
    const rx = (e.x - c.x) * 1.35, ry = Math.min(Math.max(20, (f.y - c.y) * 1.6), (c.y - hz) * 0.94);
    if (!(ry > 4)) continue;
    g.save(); g.translate(c.x, c.y); g.scale(1, ry / rx);
    glowAt(g, 0, 0, rx, liftedCss(L.cloudDeep), 0.5);
    g.restore();
  }
}
/** 崖の下のふちに、うすい雲（崖を描いたあと、床を貼る前） */
export function drawSkirtMist(g, G, L, S, time, glowAt, rgb) {
  for (const loop of S.loops) for (let i = 0; i < loop.pts.length; i += 9) {
    const p = loop.pts[i];
    if (p.ny < 0.2) continue;
    const q = G(p.x + 10 * Math.sin(time * 0.2 + i), p.y - 30, -BAND - p.d * 1.02);
    g.save(); g.translate(q.x, q.y); g.scale(1, 0.5);
    glowAt(g, 0, 0, (78 + 34 * H(i, 5, 6)) * q.s, rgb, 0.42);
    g.restore();
  }
}
