// File: src/ui/levels3d.js
// 遠近の画面の、床の高低（2026-12-02。dungeon/levels.js の高さ）：
//   drawStairPersp：階段のマス。段ごとの踏み面（明るい）と蹴上げ（暗い）の、立った段の箱
//   drawPitPersp：一段低い床（湯船の通り道）。手前の縁より奥だけに、沈んだ床と内側の壁の面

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

/** 手前の縁（h = 0 の南の辺）より奥だけに描く（低い所が、手前の床に隠れるように） */
function clipAboveSouth(g, P, x0, y0, T) {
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
export function drawStairPersp(g, P, x0, y0, T, RH, st, { alpha = 1, dim = false, open = {}, tread = '#ecd2e0', riser = '#a8668a', side = '#7a4766', noClip = false } = {}) {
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
  if (lo < 0 && !noClip) clipAboveSouth(g, P, x0, y0, T);
  for (const s of strips) {
    const G = (x, y, h) => P.ground(x, y, h);
    // 横の面（西・東）：マスの端は、となりが開いているときだけ
    const westEdge = s.ax <= x0 + 0.01;
    const eastEdge = s.bx >= x0 + T - 0.01;
    if (P.tx < s.ax && (!westEdge || open.w)) face(g, [G(s.ax, s.ay, s.h), G(s.ax, s.by, s.h), G(s.ax, s.by, base), G(s.ax, s.ay, base)], st.dx === -1 && !westEdge ? riser : side);
    if (P.tx > s.bx && (!eastEdge || open.e)) face(g, [G(s.bx, s.ay, s.h), G(s.bx, s.by, s.h), G(s.bx, s.by, base), G(s.bx, s.ay, base)], st.dx === 1 && !eastEdge ? riser : side);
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
  if (dim) {
    const a = P.ground(x0, y0, hi);
    const b = P.ground(x0 + T, y0 + T, base);
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
  }
  g.restore();
}

/**
 * 一段低い床。D：深さ。cap：真上から描いた床の絵（T × T）。walls：{ n, w, e } 内側の壁の面を描くか
 */
export function drawPitPersp(g, P, x0, y0, T, D, { cap = null, walls = {}, dim = false, wallCol = '#8a5a78', northCol = '#b0789a', lipCol = 'rgba(255,240,248,0.6)', noClip = false, wallsAlpha = 1 } = {}) {
  g.save();
  if (!noClip) clipAboveSouth(g, P, x0, y0, T);   // noClip：地下室の中にいる（上の階は透けている）
  const h = -D;
  if (cap) {
    for (let k = 0; k < 4; k++) {
      const ya = y0 + (T * k) / 4;
      const yb = y0 + (T * (k + 1)) / 4;
      const p0 = P.ground(x0, ya, h);
      const p1 = P.ground(x0 + T, ya, h);
      const p2 = P.ground(x0, yb, h);
      P.quad(g, cap, 0, (T * k) / 4, T, T / 4, p0, p1, { x: p2.x, y: p2.y + 0.6 });
    }
  }
  // 沈んだ床の陰り
  face(g, [P.ground(x0, y0, h), P.ground(x0 + T, y0, h), P.ground(x0 + T, y0 + T, h), P.ground(x0, y0 + T, h)], dim ? 'rgba(0,0,0,0.55)' : 'rgba(20,10,40,0.28)');
  if (wallsAlpha < 1) g.globalAlpha *= wallsAlpha;   // 地下室にいる：手前の土の壁は薄く（2026-12-02）
  const wallFace = (pts) => {
    face(g, pts, wallCol);
    face(g, pts, 'rgba(10,0,20,0.35)');
  };
  if (walls.w && P.tx > x0) wallFace([P.ground(x0, y0, 0), P.ground(x0, y0 + T, 0), P.ground(x0, y0 + T, h), P.ground(x0, y0, h)]);
  if (walls.e && P.tx < x0 + T) wallFace([P.ground(x0 + T, y0, 0), P.ground(x0 + T, y0 + T, 0), P.ground(x0 + T, y0 + T, h), P.ground(x0 + T, y0, h)]);
  if (walls.n) {
    const pts = [P.ground(x0, y0, 0), P.ground(x0 + T, y0, 0), P.ground(x0 + T, y0, h), P.ground(x0, y0, h)];
    face(g, pts, northCol);
    const a = pts[0];
    g.fillStyle = lipCol;
    g.fillRect(a.x, a.y, pts[1].x - a.x, Math.max(1, 1.5 * a.s));
  }
  g.restore();
}
