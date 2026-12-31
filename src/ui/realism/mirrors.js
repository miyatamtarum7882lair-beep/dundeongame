// File: src/ui/realism/mirrors.js
// 本物らしい床と壁：古い鏡と、下の階の明かり
import { canMake } from '../../core/util.js';
import { tileHash } from '../mapRealism.js';
import { heartPath } from '../voidScenery.js';
import { TILE } from '../../dungeon/tiles.js';
import { waterOf } from './places.js';
import { WATER_DROP } from './puddles.js';

const MIRROR = { inset: 0.15, h0: 30, h1: 168, arch: 0.5 };
/** 鏡のガラスの外形（壁の面の上の点の列。ワールド：x・高さ） */
function glassOutline(x0, x1, h0, h1, grow = 0) {
  const ax = x0 - grow, bx = x1 + grow;
  const r = (bx - ax) / 2;
  const hs = h1 - r * 0.9 + grow;
  const pts = [[ax, h0 - grow], [bx, h0 - grow], [bx, hs]];
  for (let k = 1; k < 14; k++) {
    const a = (k / 14) * Math.PI;
    pts.push([ax + r + Math.cos(a) * r, hs + Math.sin(a) * r * 0.9]);
  }
  pts.push([ax, hs]);
  return pts;
}
/**
 * 壁の鏡（壁を描いたあと）。ctx：{ map, P, T, camX, camY, camYt, time, units, alpha, dim, heroLight }
 *   鏡の面（壁の南の面）で、前のキャラを前後に折り返して写す（奥ほど小さく・左右逆）
 */
const TURNED = { up: 'down', down: 'up', left: 'right', right: 'left' };
/** 壁の鏡に映るキャラ（鏡の面 ymR で前後に折り返す。鏡から遠い子＝鏡の奥の子から。左右逆）。cx：鏡のまん中（カメラからの座標） */
function reflectUnits(g, P, T, units, ymR, cx, spread = 1.2) {
  const near = units.filter((d) => d.fy > ymR - T * 0.2 && d.fy < ymR + T * 6.5 && Math.abs(d.fx - cx) < T * (spread + (d.fy - ymR) / T * 0.45));
  near.sort((a, b) => b.fy - a.fy);
  for (const d of near) {
    const qm = P.ground(d.fx, 2 * ymR - d.fy, 0);
    if (qm.z != null && qm.z <= 1) continue;
    g.save();
    g.globalAlpha *= 0.82;
    g.translate(qm.x, qm.y);
    g.scale(-qm.s, qm.s);
    g.translate(-qm.x, -qm.y);
    d.v.x = qm.x; d.v.y = qm.y;
    const v = d.v, was = [v.facing, v.diag];
    v.facing = TURNED[v.facing] ?? v.facing; v.diag = TURNED[v.diag] ?? v.diag;   // 半回りさせて、左右を逆に描く＝鏡に映った姿（2026-12-31：前は、鏡の中も背中のままだった）
    v.noShadow = true;
    try { v.draw(g); } finally { v.noShadow = false; [v.facing, v.diag] = was; }
    g.restore();
    if (d.unit.kind === 'hero') {   // 主人公の手もとの明かりも映る
      const R = 40 * qm.s;
      g.save();
      g.globalCompositeOperation = 'lighter';
      const lg = g.createRadialGradient(qm.x, qm.y - 30 * qm.s, 0, qm.x, qm.y - 30 * qm.s, R);
      lg.addColorStop(0, 'rgba(255,190,225,0.22)');
      lg.addColorStop(1, 'rgba(255,190,225,0)');
      g.fillStyle = lg;
      g.fillRect(qm.x - R, qm.y - 30 * qm.s - R, R * 2, R * 2);
      g.restore();
    }
  }
}
/**
 * 淫魔城の魔鏡（2026-12-18。ui/brothel3d.drawBrothelWallPersp の鏡の面）：ガラス（quad：四隅）の中に、前のキャラを映す。
 *   x, y：鏡の壁のマス。ctx：{ P, T, camX, camYt, units }。映ったあとに、魔鏡の薄紫を少し重ねる
 */
export function reflectMirrorUnits(g, ctx, x, y, quad) {
  if (!canMake() || !ctx?.units?.length) return;
  const { P, T, camX, camYt, units } = ctx;
  const ymR = (y + 1) * T - camYt + 0.6;
  const cx = x * T - camX + T / 2;
  if (!units.some((d) => d.fy > ymR - T * 0.2 && d.fy < ymR + T * 6.5 && Math.abs(d.fx - cx) < T * 4)) return;
  g.save();
  g.beginPath(); g.moveTo(quad[0].x, quad[0].y); for (let i = 1; i < quad.length; i++) g.lineTo(quad[i].x, quad[i].y); g.closePath();
  g.clip();
  reflectUnits(g, P, T, units, ymR, cx, 0.9);
  g.fillStyle = 'rgba(201,184,255,0.16)';   // 魔鏡の薄紫
  g.fill();
  g.restore();
}

export function drawMirrorPersp(g, ctx, m) {
  const { P, T, camX, camYt, time, units } = ctx;
  if (!canMake()) return;
  const ymR = (m.y + 1) * T - camYt + 0.6;   // 鏡の面（カメラからの座標）
  const xL = m.x * T - camX + T * MIRROR.inset, xR = (m.x + 1) * T - camX - T * MIRROR.inset;
  const W = (pts) => pts.map(([wx, h]) => P.ground(wx, ymR, h));
  const glass = W(glassOutline(xL, xR, MIRROR.h0, MIRROR.h1));
  if (glass.some((q) => q.z != null && q.z <= 1)) return;
  const frame = W(glassOutline(xL, xR, MIRROR.h0, MIRROR.h1, 7));
  const path = (pts) => { g.beginPath(); pts.forEach((q, k) => (k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y))); g.closePath(); };
  const s = glass[0].s;
  g.save();
  if (ctx.alpha < 1) g.globalAlpha *= ctx.alpha;
  // 額の影（壁に落ちる）
  g.fillStyle = 'rgba(6,0,14,0.45)';
  path(frame.map((q) => ({ x: q.x + 3 * s, y: q.y + 4 * s })));
  g.fill();
  // ガラス：奥の部屋（暗い）
  g.save();
  path(glass);
  g.clip();
  let gy0 = Infinity, gy1 = -Infinity, gx0 = Infinity, gx1 = -Infinity;
  for (const q of glass) { gy0 = Math.min(gy0, q.y); gy1 = Math.max(gy1, q.y); gx0 = Math.min(gx0, q.x); gx1 = Math.max(gx1, q.x); }
  const bg = g.createLinearGradient(0, gy0, 0, gy1);
  bg.addColorStop(0, ctx.dim ? '#3c3458' : '#6a5c92');   // 銀のガラス（2026-12-29：前は黒に近く、金の枠の中が、奥へ続く暗いアーチの抜け道に見えた）
  bg.addColorStop(0.62, ctx.dim ? '#4a4068' : '#8678a8');
  bg.addColorStop(1, ctx.dim ? '#544a70' : '#9a8cb6');
  g.fillStyle = bg;
  g.fillRect(gx0 - 2, gy0 - 2, gx1 - gx0 + 4, gy1 - gy0 + 4);
  if (!ctx.dim) {
    // 映った床（鏡の奥へ続く床：遠いほど暗い）と、床の目地
    const fl = [P.ground(xL - T * 2, ymR - 1, 0), P.ground(xR + T * 2, ymR - 1, 0), P.ground(xR + T * 2, ymR - T * 5, 0), P.ground(xL - T * 2, ymR - T * 5, 0)];
    const fg = g.createLinearGradient(0, fl[0].y, 0, fl[2].y);
    fg.addColorStop(0, 'rgba(110,90,140,0.55)');
    fg.addColorStop(1, 'rgba(40,28,64,0.2)');
    g.fillStyle = fg;
    path(fl);
    g.fill();
    g.strokeStyle = 'rgba(20,10,34,0.4)';
    g.lineWidth = 1;
    g.beginPath();
    for (let k = 1; k <= 5; k++) { const a = P.ground(xL - T * 2, ymR - k * T * 0.5, 0), b = P.ground(xR + T * 2, ymR - k * T * 0.5, 0); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); }
    g.stroke();
    reflectUnits(g, P, T, units, ymR, (xL + xR) / 2);   // 映ったキャラ（2026-12-18：城の魔鏡でも使う）
    // ガラスの色（ほんのり桃色）・ふちのくもり（古い鏡の銀のはがれ）
    g.fillStyle = 'rgba(255,180,225,0.07)';
    g.fillRect(gx0 - 2, gy0 - 2, gx1 - gx0 + 4, gy1 - gy0 + 4);
    for (let k = 0; k < 9; k++) {
      const u = tileHash(m.x, k, 9701), v = tileHash(k, m.y, 9702);
      const edge = u < 0.5 ? u * 0.3 : 1 - (1 - u) * 0.3;
      const q = P.ground(xL + (xR - xL) * edge, ymR, MIRROR.h0 + (MIRROR.h1 - MIRROR.h0) * v);
      const R = (5 + 7 * tileHash(k, k, 9703)) * q.s;
      const sg = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, R);
      sg.addColorStop(0, 'rgba(200,180,200,0.22)');
      sg.addColorStop(1, 'rgba(200,180,200,0)');
      g.fillStyle = sg;
      g.fillRect(q.x - R, q.y - R, R * 2, R * 2);
    }
    // 流れる照り（斜めの光の帯）
    const ph = ((time * 0.08 + m.x * 0.13) % 1.6) - 0.3;
    const at = P.ground(xL + (xR - xL) * ph, ymR, (MIRROR.h0 + MIRROR.h1) / 2);   // 帯のまん中と太さは、鏡の面の上で決める（囲む四角で決めると、画面の端で太くなっていた。2026-12-27）
    const gw = (xR - xL) * at.s, tall = (MIRROR.h1 - MIRROR.h0) * at.s;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.translate(at.x, at.y);
    g.rotate(-0.5);
    const bw = gw * 0.18;
    const sh = g.createLinearGradient(-bw, 0, bw, 0);
    sh.addColorStop(0, 'rgba(255,240,250,0)');
    sh.addColorStop(0.5, 'rgba(255,240,250,0.16)');
    sh.addColorStop(1, 'rgba(255,240,250,0)');
    g.fillStyle = sh;
    g.fillRect(-bw, -tall, bw * 2, tall * 2);
    g.fillStyle = 'rgba(255,240,250,0.06)';
    g.fillRect(bw * 1.4, -tall, bw * 0.5, tall * 2);
    g.restore();
  }
  // 動かない照り（ななめの白い筋 2 本。見えていない所でも、鏡だと分かるように）
  for (const [u, w, a] of [[0.2, 0.16, 0.34], [0.46, 0.06, 0.26]]) {
    const at = (du, h) => P.ground(xL + (xR - xL) * (u + du), ymR, h);
    g.fillStyle = `rgba(255,246,255,${ctx.dim ? a * 0.45 : a})`;
    path([at(0.34, MIRROR.h1 - 8), at(0.34 + w, MIRROR.h1 - 8), at(w, MIRROR.h0 + 40), at(0, MIRROR.h0 + 40)]);
    g.fill();
  }
  // ふちの内がわの陰（ガラスの厚み）
  g.strokeStyle = 'rgba(0,0,0,0.45)';
  g.lineWidth = Math.max(1.5, 4 * s);
  path(glass);
  g.stroke();
  g.restore();
  // 額（金と桃色の飾り）：外形をぬって、ガラスの所を抜く
  g.save();
  g.beginPath();
  frame.forEach((q, k) => (k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
  g.closePath();
  glass.slice().reverse().forEach((q, k) => (k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
  g.closePath();
  const top = P.ground((xL + xR) / 2, ymR, MIRROR.h1 + 7), bot = P.ground((xL + xR) / 2, ymR, MIRROR.h0 - 7);
  const fgd = g.createLinearGradient(0, top.y, 0, bot.y);
  if (ctx.dim) { fgd.addColorStop(0, '#4a3a24'); fgd.addColorStop(1, '#2e2216'); } else { fgd.addColorStop(0, '#f2d27a'); fgd.addColorStop(0.4, '#c09040'); fgd.addColorStop(0.7, '#e8c066'); fgd.addColorStop(1, '#8a6228'); }
  g.fillStyle = fgd;
  g.fill('evenodd');
  g.strokeStyle = ctx.dim ? 'rgba(0,0,0,0.5)' : 'rgba(90,50,20,0.8)';
  g.lineWidth = Math.max(1, 1.2 * s);
  path(frame);
  g.stroke();
  if (!ctx.dim) {
    g.strokeStyle = 'rgba(255,246,210,0.7)';   // 額の内がわの照り
    g.lineWidth = Math.max(1, 1 * s);
    path(W(glassOutline(xL, xR, MIRROR.h0, MIRROR.h1, 2.5)));
    g.stroke();
  }
  // 額の上の飾り：ハートの宝石
  const crest = P.ground((xL + xR) / 2, ymR, MIRROR.h1 + 9);
  g.fillStyle = ctx.dim ? '#3a2a1c' : '#d8a848';
  heartPath(g, crest.x, crest.y, 11 * crest.s);
  g.fill();
  g.fillStyle = ctx.dim ? '#4a1a34' : '#ff4fa3';
  heartPath(g, crest.x, crest.y + 0.5 * crest.s, 7 * crest.s);
  g.fill();
  if (!ctx.dim) {
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.fillRect(crest.x - 3 * crest.s, crest.y - 2.5 * crest.s, 1.6 * crest.s, 1.6 * crest.s);
    const gl = 0.25 + 0.12 * Math.sin(time * 1.4 + m.x);
    g.globalCompositeOperation = 'lighter';
    const R = 18 * crest.s;
    const cg = g.createRadialGradient(crest.x, crest.y, 0, crest.x, crest.y, R);
    cg.addColorStop(0, `rgba(255,120,200,${gl.toFixed(3)})`);
    cg.addColorStop(1, 'rgba(255,120,200,0)');
    g.fillStyle = cg;
    g.fillRect(crest.x - R, crest.y - R, R * 2, R * 2);
    g.globalCompositeOperation = 'source-over';
  }
  // 足もとの小さな棚（ろうそく台）
  const sh0 = P.ground(xL - 4, ymR, MIRROR.h0 - 8), sh1 = P.ground(xR + 4, ymR, MIRROR.h0 - 8);
  const sh2 = P.ground(xR + 4, ymR + 7, MIRROR.h0 - 8), sh3 = P.ground(xL - 4, ymR + 7, MIRROR.h0 - 8);
  g.fillStyle = ctx.dim ? '#2a2016' : '#7a5a30';
  path([sh0, sh1, sh2, sh3]);
  g.fill();
  g.fillStyle = ctx.dim ? '#1a120c' : '#4a3018';
  path([sh3, sh2, P.ground(xR + 4, ymR + 7, MIRROR.h0 - 13), P.ground(xL - 4, ymR + 7, MIRROR.h0 - 13)]);
  g.fill();
  g.restore();
  g.restore();   // 2026-12-24：外がわの分（前は抜けていて、鏡の濃さが残り、鏡より手前の壁・主人公まで薄くなっていた）
}

/** 地下の水面の明かり（明かりの地図に。水が闇に沈まないよう、水面がほんのり光を返す）。主人公が地下にいるときだけ */
/**
 * 地下の灯り（2026-12-18 ステージ 3）：街の地下には燭台が無いので、通路の壁ぎわに吊り灯（look.lamp の色）。地下にいるときだけ
 *   灯の位置は、通路のマスのうち、となりが壁のマス（壁に掛ける）。4〜5 マスに 1 つ
 */
export function underLampSpots(map, look) {
  const U = map.under;
  if (!U || !look?.lamp) return [];
  if (U._lamps) return U._lamps;
  const out = [];
  const wallN = (x, y) => y > 0 && map.tiles[(y - 1) * map.w + x] === TILE.WALL && !map.deco[(y - 1) * map.w + x];   // 樽・格子・本棚の前には、掛けない（2026-12-31）
  for (const q of U.walks ?? []) {
    if (!wallN(q.x, q.y) || out.some((p) => Math.abs(p.x - q.x) + Math.abs(p.y - q.y) < 3)) continue;
    if (tileHash(q.x, q.y, 9701) < 0.75) out.push({ x: q.x, y: q.y });
  }
  if (!out.length && U.walks?.length) out.push(U.walks.find((q) => wallN(q.x, q.y)) ?? U.walks[Math.floor(U.walks.length / 2)]);
  U._lamps = out;
  return out;
}
export function underLampLights(map, look, T, xa, xb, ya, yb, at, k, RH, time, melt = () => 1) {   // melt：灯の掛かった壁の、残る濃さ（2026-12-31）
  const out = [];
  const lv = -(map.under?.depth ?? 6) * RH;
  for (const q of underLampSpots(map, look)) {
    if (q.x < xa - 2 || q.x > xb + 2 || q.y < ya - 2 || q.y > yb + 1 || !map.explored[q.y * map.w + q.x]) continue;
    const flick = 1 + 0.05 * Math.sin(time * 7 + q.x * 13 + q.y) + 0.03 * Math.sin(time * 13.1 + q.x);
    const dim = map.visible[q.y * map.w + q.x] ? 1 : 0.55;
    const f = at((q.x + 0.5) * T, (q.y + 0.3) * T, lv);
    out.push({ x: f.x, y: f.y, r: T * 2.8 * f.s * k * flick, ry: T * 1.5 * f.s * k * flick, i: 0.9 * dim, col: look.lamp, glow: 0.1 * dim });
    const w = at((q.x + 0.5) * T, q.y * T + 2, lv + 70);
    const m = dim * melt((q.x + 0.5) * T, q.y * T + 2, lv + 70, q.y - 1);
    out.push({ x: w.x, y: w.y, r: T * 1.5 * w.s * k * flick, i: 0.95 * m, col: look.lamp, glow: 0.3 * m });
  }
  return out;
}
export function waterLights(map, look, T, xa, xb, ya, yb, at, k, RH = 30) {
  const out = [];
  for (const p of waterOf(map, look, T)) {
    const r = p.rect;
    const hw = p.lv * RH - WATER_DROP;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      if ((x + y) % 2 || x < xa - 2 || x > xb + 2 || y < ya - 2 || y > yb + 1 || !map.explored[y * map.w + x]) continue;
      const q = at((x + 0.5) * T, (y + 0.5) * T, hw);
      out.push({ x: q.x, y: q.y, r: T * 1.25 * q.s * k, ry: T * 0.9 * q.s * k, i: map.visible[y * map.w + x] ? 0.42 : 0.2, col: look.caustic ?? '170,190,255', glow: 0.03 });
    }
  }
  return out;
}
