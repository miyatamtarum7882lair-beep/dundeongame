// File: src/ui/rooftop/edge.js
// 屋上のネオン（2026-12-31）：谷のふちの、中のつまった低い塀とネオン管・渡り板の手すりと灯りの綱（ui/view/stageRows.js の街の行から。GPU の面）
//   塀は、谷のマスの側に立てる（歩ける床には置かない）。渡り板の口には、塀が無い＝通れる所だけ、ふちが切れて見える
import { artCache } from '../drawKit.js';
import { glFx, glQuad, glSceneActive } from '../glScene.js';
import { lineGL } from '../boxGL.js';
import { domainCovers } from '../domain/cover.js';
import { roofPlan } from './plan.js';

const art = artCache(2);
const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const UP = 46, D = 12;   // 塀の高さと厚み
/** 塀の面（64×46）：コンクリートの板。上のほうに、ネオン管（out：外の面だけ） */
const face = (v, tone, out) => art(`roofEdge:${v}:${tone.c}:${out ? 1 : 0}`, 64, UP, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, UP); gr.addColorStop(0, '#8d88a8'); gr.addColorStop(1, '#645e80'); g.fillStyle = gr; g.fillRect(0, 0, 64, UP);
  box(g, 'rgba(255,255,255,0.35)', 0, 0, 64, 2); box(g, 'rgba(18,8,40,0.4)', 0, 6, 64, 1.6); box(g, 'rgba(18,8,40,0.34)', 0, 0, 1.6, UP); box(g, 'rgba(255,255,255,0.12)', 1.6, 7, 1.2, UP - 7);
  for (let k = 0; k < 6; k++) box(g, k % 2 ? 'rgba(255,255,255,0.08)' : 'rgba(18,8,40,0.12)', (k * 23 + v * 17) % 56, 10 + ((k * 13 + v * 7) % 30), 7, 2);
  if (v === 1) box(g, 'rgba(18,8,40,0.25)', 30, 8, 3, 24);
  box(g, 'rgba(18,8,40,0.4)', 0, UP - 5, 64, 5);
  if (out) { const q = g.createLinearGradient(0, 8, 0, 34); q.addColorStop(0, `rgba(${tone.rgb},0.1)`); q.addColorStop(0.35, `rgba(${tone.rgb},0.6)`); q.addColorStop(1, `rgba(${tone.rgb},0)`); g.fillStyle = q; g.fillRect(0, 8, 64, 26); box(g, tone.c, 0, 14, 64, 4); box(g, '#ffffff', 0, 15.2, 64, 1.4); }
});
const lum = (map, x, y) => { let k = 0; for (const [a, b] of [[x, y], [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) { if (a < 0 || b < 0 || a >= map.w || b >= map.h) continue; const i = b * map.w + a; if (map.explored[i]) k = Math.max(k, map.visible[i] ? 1 : 0.55); } return k; };

/** その行の塀（キャラの前に描く） */
export function roofEdgeRow(map, y, { T, P, camX, camY, xa, xb, AL }) {
  if (map.terrain !== 'rooftop' || !glSceneActive() || y < 0 || y > map.h) return;
  const plan = roofPlan(map), y0 = y * T - camY;
  AL.fxLow(y);
  for (let x = Math.max(0, xa - 1); x <= Math.min(map.w - 1, xb + 1); x++) {
    if (!plan.gap(x, y) || domainCovers(map, x, y)) continue;
    const n = plan.solid(x, y - 1), s = y + 1 < map.h && plan.solid(x, y + 1), w = plan.solid(x - 1, y), e = plan.solid(x + 1, y);
    const nw = !n && !w && plan.solid(x - 1, y - 1), ne = !n && !e && plan.solid(x + 1, y - 1), sw = !s && !w && y + 1 < map.h && plan.solid(x - 1, y + 1), se = !s && !e && y + 1 < map.h && plan.solid(x + 1, y + 1);
    if (!(n || s || w || e || nw || ne || sw || se)) continue;
    const k = lum(map, x, y);
    if (!k) continue;
    const x0 = x * T - camX, x1 = x0 + T, a = Math.max(0.35, AL.solidA?.(Math.min(map.h - 1, y) * map.w + x, UP) ?? 1), v = (x * 3 + y) % 3, c = [k, k, k, a], d = [k * 0.6, k * 0.6, k * 0.66, a], t = [0.72 * k, 0.69 * k, 0.86 * k, a];
    const toneN = plan.tone(plan.roofAt(x, y - 1)), toneW = plan.tone(plan.roofAt(x - 1, y)), toneE = plan.tone(plan.roofAt(x + 1, y)), toneS = plan.tone(plan.roofAt(x, y + 1));
    const G = (a1, b1, h) => P.ground(a1, b1, h);
    const run = (X0, X1, Y0, Y1, tone, out) => {   // 東西に走る塀
      const im = face(v, tone, out);
      glQuad(null, G(X0, Y0, UP), G(X1, Y0, UP), G(X1, Y1, UP), G(X0, Y1, UP), 0, 0, 0, 0, t);
      glQuad(im, ...P.front(X0, X1, Y1, UP, out ? -8 : 0), 0, 0, (im.width * (X1 - X0)) / T, im.height, c);
      if (!out) { const l = [...tone.f.map((q) => q * k), 0.9 * a], z = G(x0 + 32, Y0, UP).s; lineGL(G(X0, Y0 + 2, UP + 1), G(X1, Y0 + 2, UP + 1), 3 * z, `rgba(${tone.rgb},${(l[3] * k).toFixed(3)})`); }
    };
    const col = (X0, X1, Y0, Y1, tone, dir) => {   // 南北に走る塀。dir：屋上のある側（-1 西・1 東）
      const seeW = P.tx < X0, seeE = P.tx > X1, outer = dir < 0 ? seeE : seeW;
      glQuad(null, G(X0, Y0, UP), G(X1, Y0, UP), G(X1, Y1, UP), G(X0, Y1, UP), 0, 0, 0, 0, t);
      if (seeW || seeE) { const X = seeW ? X0 : X1, im = face(v, tone, outer); glQuad(im, G(X, Y0, UP), G(X, Y1, UP), G(X, Y1, outer ? -8 : 0), G(X, Y0, outer ? -8 : 0), 0, 0, (im.width * (Y1 - Y0)) / T, im.height, outer ? [k * 0.84, k * 0.84, k * 0.9, a] : d); }
      glQuad(null, ...P.front(X0, X1, Y1, UP, 0), 0, 0, 0, 0, [0.5 * k, 0.47 * k, 0.62 * k, a]);
      const z = G(X0, (Y0 + Y1) / 2, UP).s, X = dir < 0 ? X1 - 2 : X0 + 2; lineGL(G(X, Y0, UP + 1), G(X, Y1, UP + 1), 2.6 * z, `rgba(${tone.rgb},${(0.85 * a * k).toFixed(3)})`);
    };
    if (n) run(x0, x1, y0, y0 + D, toneN, true);
    if (w) col(x0, x0 + D, y0 + (n ? D : 0), y0 + T - (s ? D : 0), toneW, -1);
    if (e) col(x1 - D, x1, y0 + (n ? D : 0), y0 + T - (s ? D : 0), toneE, 1);
    if (nw) run(x0, x0 + D, y0, y0 + D, plan.tone(plan.roofAt(x - 1, y - 1)), true);
    if (ne) run(x1 - D, x1, y0, y0 + D, plan.tone(plan.roofAt(x + 1, y - 1)), true);
    if (s) run(x0, x1, y0 + T - D, y0 + T, toneS, false);
    if (sw) run(x0, x0 + D, y0 + T - D, y0 + T, plan.tone(plan.roofAt(x - 1, y + 1)), false);
    if (se) run(x1 - D, x1, y0 + T - D, y0 + T, plan.tone(plan.roofAt(x + 1, y + 1)), false);
  }
  glFx();
}

const POST = 78, SAG = 13;
/** 渡り板の、手すりの柱と灯りの綱：奥がわはキャラの前、手前がわはキャラのあと（front） */
export function plankRopeRow(map, y, { T, P, camX, camY, xa, xb, hero, fade = 1, front }) {
  if (map.terrain !== 'rooftop' || !glSceneActive() || fade <= 0.02) return;
  const plan = roofPlan(map), G = (x, wy, h) => P.ground(x * T - camX, wy * T - camY, h);
  let set = false;
  for (const q of plan.R.planks) {
    if (q.x > xb + 1 || q.x + q.w < xa - 1 || domainCovers(map, q.x, q.y)) continue;
    const rope = (xA, yA, xB, yB) => {
      const k = Math.max(lum(map, Math.floor(xA), Math.min(map.h - 1, Math.floor(yA))), lum(map, Math.floor(xB), Math.min(map.h - 1, Math.floor(yB))));
      if (!k) return;
      const near = hero ? Math.max(0, Math.min(1, 1.5 - (Math.max(yA, yB) - hero.y - 0.6))) : 1, al = fade * k * near;
      if (al <= 0.03) return;
      if (!set) { glFx(-1000, 0, 0); set = true; }
      const s = G(xA, yA, 40).s, len = Math.hypot(xB - xA, yB - yA), n = Math.max(3, Math.round(len * 2));
      for (const [px, py] of [[xA, yA], [xB, yB]]) { const b = G(px, py, 0), t = G(px, py, POST); lineGL(b, t, 4.4 * b.s, `rgba(92,86,120,${al.toFixed(3)})`); lineGL({ ...b, x: b.x - 1.1 * b.s }, { ...t, x: t.x - 1.1 * t.s }, 1.3 * b.s, `rgba(196,190,220,${(0.8 * al).toFixed(3)})`); }
      let pv = null;
      for (let i = 0; i <= n; i++) {
        const u = i / n, c = G(xA + (xB - xA) * u, yA + (yB - yA) * u, POST - 4 - SAG * 4 * u * (1 - u));
        if (pv) lineGL(pv, c, 1.4 * s, `rgba(60,50,84,${al.toFixed(3)})`);
        if (i && i < n) { const r = 4.2 * c.s; glQuad(null, { x: c.x - r * 2, y: c.y - r }, { x: c.x + r * 2, y: c.y - r }, { x: c.x + r * 2, y: c.y + r * 3 }, { x: c.x - r * 2, y: c.y + r * 3 }, 0, 0, 0, 0, [1, 0.8, 0.5, 0.12 * al]); lineGL({ x: c.x, y: c.y + r * 0.1 }, { x: c.x, y: c.y + r * 1.9 }, r * 1.5, `rgba(255,232,186,${al.toFixed(3)})`); }
        pv = c;
      }
    };
    if (q.dir === 'h') { if (!front && y === q.y) rope(q.x, q.y + 0.04, q.x + q.w, q.y + 0.04); if (front && y === q.y + q.h - 1) rope(q.x, q.y + q.h - 0.04, q.x + q.w, q.y + q.h - 0.04); }
    else if (!front && y === q.y) for (const px of [q.x + 0.04, q.x + q.w - 0.04]) rope(px, q.y, px, q.y + q.h);
  }
  if (set) glFx();
}

const lampsOf = new WeakMap();
function lamps(map) {
  let L = lampsOf.get(map);
  if (L) return L;
  L = [];
  const plan = roofPlan(map);
  for (const q of plan.R.planks) L.push(...(q.dir === 'h' ? [[q.x, q.y + 1], [q.x + q.w, q.y + 1]] : [[q.x + 1, q.y], [q.x + 1, q.y + q.h]]).map(([x, y]) => ({ x, y, h: 66, r: 2.1, i: 0.72, col: '255,214,160' })));
  for (const r of plan.R.roofs) {
    const n = plan.tone(r), mx = r.x + r.w / 2, my = r.y + r.h / 2;
    for (const [x, y] of [[r.x + 1.2, r.y + 1.2], [r.x + r.w - 1.2, r.y + 1.2], [r.x + 1.2, r.y + r.h - 1.2], [r.x + r.w - 1.2, r.y + r.h - 1.2]]) L.push({ x, y, h: 40, r: 2.7, i: 0.46, col: n.rgb, floor: true });
    L.push({ x: mx, y: my, h: 90, r: Math.max(r.w, r.h) * 0.44, i: 0.42, col: '206,214,255', floor: true });   // 月の光
  }
  lampsOf.set(map, L);
  return L;
}
/** 光の場へ渡す灯り（ui/lampSources.js から） */
export function rooftopLights(out, map, { T, xa, xb, ya, yb, at, pool, k, dimOf }) {
  for (const L of lamps(map)) {
    const x = Math.min(map.w - 1, Math.floor(L.x)), y = Math.min(map.h - 1, Math.floor(L.y)), i = y * map.w + x;
    if (L.x < xa - 4 || L.x > xb + 4 || L.y < ya - 4 || L.y > yb + 3 || !map.explored[i] || domainCovers(map, x, y)) continue;
    const v = (map.visible[i] ? 1 : 0.6) * dimOf(x, y);
    if (v < 0.03) continue;
    if (!L.floor) { const q = at(L.x * T, L.y * T, L.h); out.push({ x: q.x, y: q.y, r: T * 1.1 * q.s * k, i: 0.5 * L.i * v, col: L.col, glow: 0.07 * L.i * v }); }
    pool(L.x * T, L.y * T, L.r, L.col, L.i * v, 0.03 * L.i * v);
  }
}
