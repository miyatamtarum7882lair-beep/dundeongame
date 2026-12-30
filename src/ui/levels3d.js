// File: src/ui/levels3d.js
// 遠近の画面の、床の高低（2026-12-02。dungeon/levels.js の高さ）：
//   drawStairPersp：階段のマス。段ごとの踏み面（明るい）と蹴上げ（暗い）の、立った段の箱
//   drawPitPersp：一段低い床（湯船の通り道）。手前の縁より奥だけに、沈んだ床と内側の壁の面
import { drawFaceTrap } from './stone/light.js';
import { line } from './drawKit.js';

const STAIR_N = 4;

/** 面（4 点の多角形）をぬる */
function face(g, pts, fill) {
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let k = 1; k < pts.length; k++) g.lineTo(pts[k].x, pts[k].y);
  g.closePath();
  g.fill();
}

/**
 * 階段の横の面（2026-12-03）：前は一色の板で、横から見ると平らな坂に見えた。
 *   段ごとに：下ほど暗い陰り・上の縁の光（段の形が分かる）・段の境の縦の線・石の目地
 *   profile：南北に上る階段を、横から見ている（段の輪郭が横の面に出る）
 */
function stairSide(g, G, sx, s, base, col, profile) {
  const tA = G(sx, s.ay, s.h), tB = G(sx, s.by, s.h), bB = G(sx, s.by, base), bA = G(sx, s.ay, base);
  face(g, [tA, tB, bB, bA], col);
  // 下ほど暗く（床に近いほど、陰る）
  const gr = g.createLinearGradient(0, Math.min(tA.y, tB.y), 0, Math.max(bA.y, bB.y));
  gr.addColorStop(0, 'rgba(255,235,250,0.10)');
  gr.addColorStop(1, 'rgba(10,0,20,0.42)');
  face(g, [tA, tB, bB, bA], gr);
  // 石の目地（横の線。段の高さの 1/2 ごと）
  const H = s.h - base;
  if (H > 8) {
    g.strokeStyle = 'rgba(20,6,30,0.35)';
    g.lineWidth = Math.max(0.6, 0.8 * tA.s);
    const n = Math.max(1, Math.round(H / 22));
    g.beginPath();
    for (let k = 1; k < n + 1; k++) {
      const h = s.h - (H * k) / (n + 1);
      const a = G(sx, s.ay, h), b = G(sx, s.by, h);
      g.moveTo(a.x, a.y); g.lineTo(b.x, b.y);
    }
    g.stroke();
  }
  if (!profile) return;
  // 段の上の縁（踏み面の横の端）の光と、段の境の縦の線：段の形が、横から読める
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(255,240,250,0.7)';
  g.lineWidth = Math.max(1, 1.6 * tA.s);
  g.beginPath(); g.moveTo(tA.x, tA.y); g.lineTo(tB.x, tB.y); g.stroke();
  g.strokeStyle = 'rgba(25,6,30,0.55)';
  g.lineWidth = Math.max(1, 1.2 * tA.s);
  g.beginPath(); g.moveTo(tA.x, tA.y); g.lineTo(bA.x, bA.y); g.moveTo(tB.x, tB.y); g.lineTo(bB.x, bB.y); g.stroke();
}

/** 手前の縁（h = 0 の南の辺）より奥だけに描く（低い所が、手前の床に隠れるように） */
export function clipAboveSouth(g, P, x0, y0, T) {
  const a = P.ground(x0 - T * 3, y0 + T, 0);
  const b = P.ground(x0 + T * 4, y0 + T, 0);
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.lineTo(b.x, -99999);
  g.lineTo(a.x, -99999);
  g.closePath();
  g.clip();
}

/**
 * 階段 1 マス。x0, y0：マスの左上（ワールド − カメラ）。RH：1 段の高さ。st：stairAt の { top, bot, dx, dy }
 *   open：{ w, e, s } そのがわの横の面を見せるか（となりが壁でない）
 */
export function drawStairPersp(g, P, x0, y0, T, RH, st, { alpha = 1, dim = false, open = {}, tread = '#ecd2e0', riser = '#a8668a', side = '#7a4766', noClip = false, rim = 0 } = {}) {
  const hi = st.top * RH;
  const lo = st.bot * RH;
  const base = Math.min(0, lo);
  const strips = [];
  for (let k = 0; k < STAIR_N; k++) {
    const h = lo + ((hi - lo) * (STAIR_N - k)) / STAIR_N;   // k = 0：高い側
    const t0 = (k / STAIR_N) * T;
    const t1 = ((k + 1) / STAIR_N) * T;
    let r;
    if (st.dy === 1) r = { ax: x0, bx: x0 + T, ay: y0 + t0, by: y0 + t1 };
    else if (st.dy === -1) r = { ax: x0, bx: x0 + T, ay: y0 + T - t1, by: y0 + T - t0 };
    else if (st.dx === 1) r = { ax: x0 + t0, bx: x0 + t1, ay: y0, by: y0 + T };
    else r = { ax: x0 + T - t1, bx: x0 + T - t0, ay: y0, by: y0 + T };
    strips.push({ ...r, h, k });
  }
  // 奥から手前へ（横向きの階段は、カメラの列から遠い段から）
  if (st.dy) strips.sort((a, b) => a.ay - b.ay);
  else strips.sort((a, b) => Math.abs((b.ax + b.bx) / 2 - P.tx) - Math.abs((a.ax + a.bx) / 2 - P.tx));
  g.save();
  if (alpha < 1) g.globalAlpha = alpha;
  if (lo < 0 && !noClip) clipAboveSouth(g, P, x0, y0 + rim, T);
  for (const s of strips) {
    const G = (x, y, h) => P.ground(x, y, h);
    // 横の面（西・東）：マスの端は、となりが開いているときだけ
    const westEdge = s.ax <= x0 + 0.01;
    const eastEdge = s.bx >= x0 + T - 0.01;
    if (P.tx < s.ax && (!westEdge || open.w)) stairSide(g, G, s.ax, s, base, st.dx === -1 && !westEdge ? riser : side, Boolean(st.dy));
    if (P.tx > s.bx && (!eastEdge || open.e)) stairSide(g, G, s.bx, s, base, st.dx === 1 && !eastEdge ? riser : side, Boolean(st.dy));
    // 踏み面
    face(g, [G(s.ax, s.ay, s.h), G(s.bx, s.ay, s.h), G(s.bx, s.by, s.h), G(s.ax, s.by, s.h)], tread);
    if (s.k) face(g, [G(s.ax, s.ay, s.h), G(s.bx, s.ay, s.h), G(s.bx, s.by, s.h), G(s.ax, s.by, s.h)], `rgba(60,20,50,${(0.06 * s.k).toFixed(2)})`);   // 低い段ほど、少し陰る
    // 段の鼻（低い側の縁）の光
    const nose = st.dy === 1 ? [G(s.ax, s.by, s.h), G(s.bx, s.by, s.h)] : st.dy === -1 ? [G(s.ax, s.ay, s.h), G(s.bx, s.ay, s.h)] : st.dx === 1 ? [G(s.bx, s.ay, s.h), G(s.bx, s.by, s.h)] : [G(s.ax, s.ay, s.h), G(s.ax, s.by, s.h)];
    g.strokeStyle = 'rgba(255,248,252,0.75)';
    g.lineWidth = Math.max(1, 1.5 * nose[0].s);
    g.beginPath(); g.moveTo(nose[0].x, nose[0].y); g.lineTo(nose[1].x, nose[1].y); g.stroke();
    // 手前の面（南）：段の蹴上げ・いちばん手前の段の面
    const southEdge = s.by >= y0 + T - 0.01;
    if (!southEdge || open.s || s.h > 0) face(g, [G(s.ax, s.by, s.h), G(s.bx, s.by, s.h), G(s.bx, s.by, base), G(s.ax, s.by, base)], st.dy === 1 ? riser : side);
  }
  if (dim) shadeBoxPersp(g, P, x0, y0, x0 + T, y0 + T, base, hi, 'rgba(0,0,0,0.45)');   // 2026-12-03：段の輪郭で
  g.restore();
}

/**
 * 一段低い床。D：深さ。cap：真上から描いた床の絵（T × T）。walls：{ n, w, e } 内側の壁の面を描くか
 */
export function drawPitPersp(g, P, x0, y0, T, D, { cap = null, walls = {}, dim = false, wallCol = '#8a5a78', northCol = '#b0789a', lipCol = 'rgba(255,240,248,0.6)', noClip = false, rim = 0, wallsAlpha = 1, masonry = false, wallArt = null } = {}) {
  // wallArt（2026-12-18 ステージ 2）：内がわの壁の絵（幅 T・高さ D。上が地面のふち）。あれば一色の面のかわりに貼る（草原の土と岩の壁）
  g.save();
  if (!noClip) clipAboveSouth(g, P, x0, y0 + rim, T);   // noClip：地下室の中にいる（上の階は透けている）・rim：手前のふちまで（view/pitRim.js）
  const h = -D;
  // 2026-12-15：石積みの目地（横の目地と、段ごとにずれる縦の目地）・下ほど暗く。のっぺりした一枚の面に見えないように
  const courses = (ax, ay, bx, by) => {
    if (!masonry) return;
    const row = 22;
    g.strokeStyle = 'rgba(20,6,20,0.32)';
    g.lineWidth = 1;
    g.beginPath();
    for (let k = 1; k * row < D; k++) {
      const p = P.ground(ax, ay, -k * row); const q = P.ground(bx, by, -k * row);
      g.moveTo(p.x, p.y); g.lineTo(q.x, q.y);
    }
    for (let k = 0; k * row < D; k++) {
      for (const f of k % 2 ? [0.25, 0.75] : [0.5]) {
        const wx = ax + (bx - ax) * f; const wy = ay + (by - ay) * f;
        const p = P.ground(wx, wy, -k * row); const q = P.ground(wx, wy, -Math.min(D, (k + 1) * row));
        g.moveTo(p.x, p.y); g.lineTo(q.x, q.y);
      }
    }
    g.stroke();
    g.strokeStyle = 'rgba(255,230,240,0.07)';
    g.beginPath();
    for (let k = 1; k * row < D; k++) {
      const p = P.ground(ax, ay, -k * row + 1.5); const q = P.ground(bx, by, -k * row + 1.5);
      g.moveTo(p.x, p.y); g.lineTo(q.x, q.y);
    }
    g.stroke();
    const t = P.ground(ax, ay, 0); const u = P.ground(ax, ay, h);
    if (Math.abs(u.y - t.y) > 2) {
      const gr = g.createLinearGradient(0, t.y, 0, u.y);
      gr.addColorStop(0, 'rgba(10,0,16,0)'); gr.addColorStop(1, 'rgba(10,0,16,0.28)');
      face(g, [P.ground(ax, ay, 0), P.ground(bx, by, 0), P.ground(bx, by, h), P.ground(ax, ay, h)], gr);
    }
  };
  if (cap) P.flat(g, cap.img ?? cap, cap.sx ?? 0, cap.sy ?? 0, T, T, x0, y0, x0 + T, y0 + T, h);   // cap：絵か、ページの一部（{ img, sx, sy }）   // 2026-12-04：外形で切りぬいて（ギザギザを無くした）
  // 沈んだ床の陰り
  face(g, [P.ground(x0, y0, h), P.ground(x0 + T, y0, h), P.ground(x0 + T, y0 + T, h), P.ground(x0, y0 + T, h)], dim ? 'rgba(0,0,0,0.55)' : 'rgba(20,10,40,0.28)');
  if (wallsAlpha < 1) g.globalAlpha *= wallsAlpha;   // 地下室にいる：手前の土の壁は薄く（2026-12-02）
  const wallFace = (pts, sx) => {
    if (wallArt) { P.side(g, wallArt, sx, y0, y0 + T, 0, h, { n: 4 }); face(g, pts, 'rgba(10,0,20,0.42)'); return; }
    face(g, pts, wallCol);
    face(g, pts, 'rgba(10,0,20,0.35)');
  };
  if (walls.w && P.tx > x0) { wallFace([P.ground(x0, y0, 0), P.ground(x0, y0 + T, 0), P.ground(x0, y0 + T, h), P.ground(x0, y0, h)], x0); courses(x0, y0, x0, y0 + T); }
  if (walls.e && P.tx < x0 + T) { wallFace([P.ground(x0 + T, y0, 0), P.ground(x0 + T, y0 + T, 0), P.ground(x0 + T, y0 + T, h), P.ground(x0 + T, y0, h)], x0 + T); courses(x0 + T, y0, x0 + T, y0 + T); }
  if (walls.n) {
    const pts = [P.ground(x0, y0, 0), P.ground(x0 + T, y0, 0), P.ground(x0 + T, y0, h), P.ground(x0, y0, h)];
    if (wallArt) { drawFaceTrap(g, wallArt, pts[0], pts[1], pts[3], pts[2], 1); face(g, pts, 'rgba(10,0,20,0.12)'); } else face(g, pts, northCol);
    courses(x0, y0, x0 + T, y0);
    const a = pts[0];
    g.fillStyle = lipCol;
    g.fillRect(a.x, a.y, pts[1].x - a.x, Math.max(1, 1.5 * a.s));
  }
  g.restore();
}

// ---- 2026-12-03：見えていない所の暗さ・梯子・段差の影 ----

/** 点の凸包（反時計回り） */
function hull(pts) {
  const p = pts.map((q) => ({ x: q.x, y: q.y })).sort((a, b) => a.x - b.x || a.y - b.y);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lo = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  const up = [];
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

/**
 * 箱（ax..bx × ay..by、高さ h0..h1）の、画面の輪郭をぬる（2026-12-03）。
 *   見えていない所を暗くするのに使う（前は画面の四角でぬっていたので、箱の外の床まで黒い板のように暗くなっていた）
 */
export function shadeBoxPersp(g, P, ax, ay, bx, by, h0, h1, color = 'rgba(0,0,0,0.5)') {
  const pts = [];
  for (const h of [h0, h1]) for (const [x, y] of [[ax, ay], [bx, ay], [bx, by], [ax, by]]) {
    const q = P.ground(x, y, h);
    if (q.z > 1) pts.push(q);
  }
  const hp = hull(pts);
  if (hp.length < 3) return;
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(hp[0].x, hp[0].y);
  for (let k = 1; k < hp.length; k++) g.lineTo(hp[k].x, hp[k].y);
  g.closePath();
  g.fill();
}

/**
 * 梯子 1 マス（2026-12-03）：高い台（-dx, -dy の向き）の壁に立てかけた木の梯子。st：{ top, bot, dx, dy }。
 *   足は、マスの手前寄り。上は、台のふち（壁の面）にかかる
 */
export function drawLadderPersp(g, P, x0, y0, T, RH, st, { dim = false, rail = '#8a5a3a', rung = '#c9965a', glow = '#ffd6a0' } = {}) {
  const ux = -st.dx;
  const uy = -st.dy;
  const hb = st.bot * RH;
  const ht = st.top * RH + 14;
  // 壁の面の位置（台のある側の、マスのふち）と、足の位置（そこから手前へ）
  const wallX = ux > 0 ? x0 + T : ux < 0 ? x0 : null;
  const wallY = uy > 0 ? y0 + T : uy < 0 ? y0 : null;
  const lean = T * 0.32;
  const railsAt = (k) => {   // k：0〜1（横の位置）
    if (wallY != null) {
      const x = x0 + T * (0.22 + 0.56 * k);
      return { top: { x, y: wallY + uy * -2 }, foot: { x, y: wallY - uy * lean } };
    }
    const y = y0 + T * (0.22 + 0.56 * k);
    return { top: { x: wallX + ux * -2, y }, foot: { x: wallX - ux * lean, y } };
  };
  const L = railsAt(0);
  const R = railsAt(1);
  g.save();
  // 影（床に、細い帯）
  const wide = wallY != null ? { x: 3, y: 0 } : { x: 0, y: 3 };   // 足もとから、左右へ 3 ずつ
  const s0 = P.ground(L.foot.x - wide.x, L.foot.y - wide.y, hb);
  const s1 = P.ground(R.foot.x + wide.x, R.foot.y + wide.y, hb);
  line(g, s0, s1, 'rgba(20,0,20,0.35)', 5 * s0.s);
  const at = (side, v) => {   // 柱の上の点（v：0 足もと 〜 1 上）
    const fx = side.foot.x + (side.top.x - side.foot.x) * v;
    const fy = side.foot.y + (side.top.y - side.foot.y) * v;
    return P.ground(fx, fy, hb + (ht - hb) * v);
  };
  // 段（横木）
  const n = Math.max(3, Math.round((ht - hb) / 16));
  for (let k = 1; k < n; k++) {
    const v = k / n;
    const a = at(L, v);
    const b = at(R, v);
    g.strokeStyle = rung;
    g.lineWidth = Math.max(1.5, 4 * a.s);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    g.strokeStyle = 'rgba(255,240,220,0.35)';
    g.lineWidth = Math.max(1, 1.2 * a.s);
    g.beginPath(); g.moveTo(a.x, a.y - 1.5 * a.s); g.lineTo(b.x, b.y - 1.5 * a.s); g.stroke();
  }
  // 柱
  for (const side of [L, R]) {
    const a = at(side, 0);
    const b = at(side, 1);
    g.strokeStyle = rail;
    g.lineWidth = Math.max(2, 6 * a.s);
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    g.strokeStyle = glow;
    g.globalAlpha = 0.35;
    g.lineWidth = Math.max(1, 1.5 * a.s);
    g.beginPath(); g.moveTo(a.x - 1.5 * a.s, a.y); g.lineTo(b.x - 1.5 * b.s, b.y); g.stroke();
    g.globalAlpha = 1;
  }
  // 上のかぎ（ハート形の金具）
  for (const side of [L, R]) {
    const b = at(side, 1);
    g.fillStyle = '#ff7ab8';
    const r = 3.2 * b.s;
    g.beginPath();
    g.moveTo(b.x, b.y + r * 1.2);
    g.bezierCurveTo(b.x - r * 2, b.y - r * 0.2, b.x - r * 0.8, b.y - r * 1.6, b.x, b.y - r * 0.5);
    g.bezierCurveTo(b.x + r * 0.8, b.y - r * 1.6, b.x + r * 2, b.y - r * 0.2, b.x, b.y + r * 1.2);
    g.fill();
  }
  if (dim) {
    const a = at(L, 0);
    const b = at(R, 1);
    shadeBoxPersp(g, P, Math.min(L.foot.x, R.top.x), Math.min(L.top.y, L.foot.y), Math.max(R.foot.x, R.top.x), Math.max(L.top.y, L.foot.y), hb, ht, 'rgba(0,0,0,0.45)');
    void a; void b;
  }
  g.restore();
}

/**
 * 段差の影（2026-12-03）：真上から描いた床の絵に、となりの高い所（壁のような段差）の足もとの影を、ふちに沿って落とす。
 *   lv：このマスの高さ。hi(dx, dy)：となりの高さ（無ければ null）。光は左上の奥から（北と西の段差が、濃い影を落とす）
 */
export function paintLevelShade(g, px, py, T, lv, hi) {
  const edge = (dx, dy, strength) => {
    const n = hi(dx, dy);
    if (n == null || n <= lv) return;
    const k = Math.min(1, (n - lv) / 4);
    const a = (0.18 + 0.32 * k) * strength;
    const w = T * (0.22 + 0.3 * k);
    let gr;
    if (dy < 0) { gr = g.createLinearGradient(0, py, 0, py + w); g.fillStyle = gr; }
    else if (dy > 0) { gr = g.createLinearGradient(0, py + T, 0, py + T - w); }
    else if (dx < 0) { gr = g.createLinearGradient(px, 0, px + w, 0); }
    else { gr = g.createLinearGradient(px + T, 0, px + T - w, 0); }
    gr.addColorStop(0, `rgba(74,50,104,${Math.min(1, a * 1.5).toFixed(3)})`);   // 2026-12-03：乗算の影（呼ぶ側で multiply）
    gr.addColorStop(1, 'rgba(74,50,104,0)');
    g.fillStyle = gr;
    if (dy < 0) g.fillRect(px, py, T, w);
    else if (dy > 0) g.fillRect(px, py + T - w, T, w);
    else if (dx < 0) g.fillRect(px, py, w, T);
    else g.fillRect(px + T - w, py, w, T);
  };
  edge(0, -1, 1);     // 奥（北）の段差の足もと
  edge(-1, 0, 0.85);  // 左（西）
  edge(1, 0, 0.6);    // 右（東）
  edge(0, 1, 0.35);   // 手前（南）：ほんのり
  // 2026-12-27：ななめのとなりだけが高いとき（段差の角）：角にも丸い影。前は、影の帯が、角のマスでぷつりと切れていた
  for (const [dx, dy, strength] of [[-1, -1, 0.9], [1, -1, 0.75], [-1, 1, 0.3], [1, 1, 0.3]]) {
    const n = hi(dx, dy);
    if (n == null || n <= lv || (hi(dx, 0) ?? lv) > lv || (hi(0, dy) ?? lv) > lv) continue;
    const k = Math.min(1, (n - lv) / 4), w = T * (0.22 + 0.3 * k);
    const cx = dx < 0 ? px : px + T, cy = dy < 0 ? py : py + T;
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, w);
    gr.addColorStop(0, `rgba(74,50,104,${Math.min(1, (0.18 + 0.32 * k) * 1.5 * strength).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(74,50,104,0)');
    g.fillStyle = gr;
    g.fillRect(dx < 0 ? px : px + T - w, dy < 0 ? py : py + T - w, w, w);
  }
}
