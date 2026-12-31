// File: src/ui/realism/puddles.js
// 本物らしい床と壁：水たまりと、映りこみ
import { canMake } from '../../core/util.js';
import { puddlesOf, inView, waterOf } from './places.js';
import { tileHash } from '../mapRealism.js';
import { TILE } from '../../dungeon/tiles.js';
import { torchAt } from '../stone/walls.js';
import { skyRgb } from '../atmosphere.js';

/** 床の絵（真上から。ワールドの座標）に：まわりの湿り・水の暗さ */
export function drawPuddleFloor(g, map, look, T, xa, xb, ya, yb) {
  if (!canMake() || !look) return;
  for (const p of puddlesOf(map, look, T)) {
    if (p.under || !inView(p, xa, xb, ya, yb) || !map.explored[p.ty * map.w + p.tx]) continue;
    wetPatch(g, p, look, map.visible[p.ty * map.w + p.tx] ? 1 : 0.55);
  }
}
const DAMP = [1.42, 1.32, 1.22, 1.12];   // 水たまりのまわりの湿りの、外から内への大きさ
function wetPatch(g, p, look, vis) {
  g.save();
  // 湿り（石が濃く見える）。草原は、まわりのぬかるみの泥（2026-12-18）。外ほどうすく、4 つ重ねる（2026-12-31。1 つだと、ふちのくっきりした灰色の輪に見えた）
  const damp = 1 - (1 - (look.mud ? 0.42 : 0.16) * vis) ** (1 / DAMP.length);
  g.fillStyle = `rgba(${look.mud ?? '6,0,16'},${damp.toFixed(3)})`;
  for (const k of DAMP) {
    g.beginPath();
    for (const b of p.blobs) { g.moveTo(p.cx + b.dx + b.rx * k, p.cy + b.dy); g.ellipse(p.cx + b.dx, p.cy + b.dy, b.rx * k, b.ry * (k + 0.05), 0, 0, Math.PI * 2); }
    g.fill();
  }
  g.fillStyle = `rgba(${look.water},${(0.5 * vis).toFixed(3)})`;
  g.beginPath();
  for (const b of p.blobs) { g.moveTo(p.cx + b.dx + b.rx, p.cy + b.dy); g.ellipse(p.cx + b.dx, p.cy + b.dy, b.rx, b.ry, 0, 0, Math.PI * 2); }
  g.fill();
  if (look.glow) {   // 搾精場（2026-12-18）：こぼれた経験値の雫。桃色にほのかに光る
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = `rgba(255,120,200,${(0.16 * vis).toFixed(3)})`;
    g.beginPath();
    for (const b of p.blobs) { g.moveTo(p.cx + b.dx + b.rx * 0.7, p.cy + b.dy); g.ellipse(p.cx + b.dx, p.cy + b.dy, b.rx * 0.7, b.ry * 0.7, 0, 0, Math.PI * 2); }
    g.fill();
    g.restore();
  }
  if (look.suds) {   // 洗濯場の石けん水（2026-12-18）：ふちに寄った泡のつぶ（白・照り）
    for (const [bi, b] of p.blobs.entries()) {
      const n = 5 + Math.floor(tileHash(bi, p.tx, 9261) * 5);
      for (let k = 0; k < n; k++) {
        const a = tileHash(p.tx + k, p.ty + bi, 9262) * Math.PI * 2;
        const rr = 0.72 + 0.3 * tileHash(k, bi + p.ty, 9263);
        const bx = p.cx + b.dx + Math.cos(a) * b.rx * rr, by = p.cy + b.dy + Math.sin(a) * b.ry * rr;
        const r = 1.4 + 2.6 * tileHash(bi, k + p.tx, 9264);
        g.fillStyle = `rgba(245,250,255,${(0.55 * vis).toFixed(3)})`;
        g.beginPath(); g.arc(bx, by, r, 0, Math.PI * 2); g.fill();
        g.fillStyle = `rgba(255,190,230,${(0.5 * vis).toFixed(3)})`;   // 泡の虹色の照り（桃色）
        g.beginPath(); g.arc(bx - r * 0.3, by - r * 0.35, r * 0.35, 0, Math.PI * 2); g.fill();
      }
    }
  }
  g.restore();
}
/** 地下の床のマス（sx, sy）の絵に、そのマスにかかる水たまりのぬれを（低い床の絵。dungeonView.levelsRowPersp の capOf から） */
export function drawPuddleCap(g, map, look, T, sx, sy) {
  if (!canMake() || !look || !map.under) return;
  for (const p of puddlesOf(map, look, T)) {
    if (!p.under || Math.abs(p.tx - sx) > 1 || Math.abs(p.ty - sy) > 1) continue;
    g.save();
    g.beginPath(); g.rect(sx * T, sy * T, T, T); g.clip();
    wetPatch(g, p, look, 1);
    g.restore();
  }
}

/** 水面が通路より低い量（地下の水路・水槽。ワールドの高さ） */
export const WATER_DROP = 14;

const ripples = [];   // { x, y（ワールド）, t0, big }
const lastTile = new Map();
/** その水たまりの、いま描く分（地上・地下） */
export const drawnPuddles = (map, look, T, under) => puddlesOf(map, look, T).filter((p) => p.under === Boolean(under));
export function inPuddle(p, wx, wy, k = 1.05) {
  for (const b of p.blobs) {
    const dx = (wx - p.cx - b.dx) / (b.rx * k);
    const dy = (wy - p.cy - b.dy) / (b.ry * k);
    if (dx * dx + dy * dy <= 1) return true;
  }
  return false;
}
/** 水面の形（画面の点の列）：水たまりはブロブ、水路・水槽は四角。hw：水面の高さ */
function patchPath(g, P, p, camX, camYt, hw) {
  g.beginPath();
  if (p.rect) {
    const q = [P.ground(p.x0 - camX, p.y0 - camYt, hw), P.ground(p.x1 - camX, p.y0 - camYt, hw), P.ground(p.x1 - camX, p.y1 - camYt, hw), P.ground(p.x0 - camX, p.y1 - camYt, hw)];
    q.forEach((a, k) => (k ? g.lineTo(a.x, a.y) : g.moveTo(a.x, a.y)));
    g.closePath();
    return;
  }
  for (const b of p.blobs) {
    const N = 18;
    for (let k = 0; k <= N; k++) {
      const a = (k / N) * Math.PI * 2;
      const q = P.ground(p.cx + b.dx + Math.cos(a) * b.rx - camX, p.cy + b.dy + Math.sin(a) * b.ry - camYt, hw);
      if (k === 0) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y);
    }
    g.closePath();
  }
}

/** 奥の壁（手前を向いた面）と燭台：高さ h の点は 2hw − h に映る */
function mirrorWalls({ p, g, map, look, P, T, camX, camYt, time, WH, under, vis, base, hw }) {
  // 2. 奥の壁（手前を向いた面）と燭台：高さ h → 2hw − h（外の水たまりは、壁のかわりに夜空と木の影）
  if (vis) {
    const tyMin = Math.floor(p.y0 / T) - 5, tyMax = look.outdoor && !under ? tyMin - 1 : Math.floor(p.y0 / T);
    const txMin = Math.floor(p.x0 / T) - 1, txMax = Math.floor((p.x1 - 1) / T) + 1;
    for (let y = tyMin; y <= tyMax; y++) {
      if (y < 0 || y + 1 >= map.h) continue;
      for (let x = Math.max(0, txMin); x <= Math.min(map.w - 1, txMax); x++) {
        const i = y * map.w + x;
        const j = i + map.w;
        if (map.tiles[i] !== TILE.WALL || map.deco[i] === 10 || !map.explored[i]) continue;
        if (map.tiles[j] === TILE.WALL && map.deco[j] !== 10) continue;
        const yw = (y + 1) * T - camYt;
        const hb = under ? base : 0;               // 壁の足もと
        const hTop = under ? 0 : WH * 0.9;          // 壁の上（地下は、地上の床の高さまで）
        const r0 = 2 * hw - hb, r1 = 2 * hw - hTop;
        const q0 = P.ground(x * T - camX, yw, r0), q1 = P.ground((x + 1) * T - camX, yw, r0);
        const q2 = P.ground((x + 1) * T - camX, yw, r1), q3 = P.ground(x * T - camX, yw, r1);
        const wg = g.createLinearGradient(0, q0.y, 0, q3.y);
        wg.addColorStop(0, `rgba(${look.reflWall ?? '70,56,100'},0.5)`);   // 2026-12-18：草原の地下は土の色
        wg.addColorStop(0.6, 'rgba(40,30,64,0.32)');
        wg.addColorStop(1, 'rgba(20,10,40,0)');
        g.fillStyle = wg;
        g.beginPath(); g.moveTo(q0.x, q0.y); g.lineTo(q1.x, q1.y); g.lineTo(q2.x, q2.y); g.lineTo(q3.x, q3.y); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(14,6,26,0.35)';   // 目地の横線（壁の石積みが、さかさに）
        g.lineWidth = 1;
        g.beginPath();
        for (let hh = 24; hh < (hTop - hb) * 0.8; hh += 24) { const a = P.ground(x * T - camX, yw, r0 - hh), b = P.ground((x + 1) * T - camX, yw, r0 - hh); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); }
        g.stroke();
        if (!under && torchAt(map, x, y)) {
          const f = P.ground(x * T + T / 2 - camX, yw, 2 * hw - Math.min(WH * 0.6, 110));
          const flick = 1 + 0.08 * Math.sin(time * 9 + x * 31 + y) + 0.05 * Math.sin(time * 15.3 + x * 7);
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.translate(f.x + Math.sin(time * 2.3 + x) * 1.2 * f.s, f.y);
          g.scale(1, 2.6);
          const R = 14 * f.s * flick;
          const rg = g.createRadialGradient(0, 0, 0, 0, 0, R);
          rg.addColorStop(0, 'rgba(255,200,230,0.75)');
          rg.addColorStop(0.35, 'rgba(255,140,200,0.4)');
          rg.addColorStop(1, 'rgba(255,120,190,0)');
          g.fillStyle = rg;
          g.fillRect(-R, -R, R * 2, R * 2);
          g.restore();
        }
      }
    }
  }
}

/** キャラ：水面で上下に折り返す。奥の子から */
function mirrorUnits({ p, g, P, T, camX, camYt, time, units, RH, vis, base, hw }) {
  // 3. キャラ（水面で上下に折り返す。奥の子から）
  if (vis) {
    const near = units.filter((d) => d.fx + camX > p.x0 - T * 0.9 && d.fx + camX < p.x1 + T * 0.9 && d.fy + camYt > p.y0 - T * 3.2 && d.fy + camYt < p.y1 + T * 0.6 && Math.abs(d.hf - base) < RH * 1.5);
    near.sort((a, b) => a.fy - b.fy);
    for (const d of near) {
      const qr = P.ground(d.fx, d.fy, 2 * hw - d.hf);
      if (qr.z != null && qr.z <= 1) continue;
      g.save();
      g.globalAlpha *= p.rect ? 0.55 : 0.62;
      const wob = Math.sin(time * (p.rect ? 3.1 : 2.2) + p.seed * 9 + d.fy * 0.02) * (p.rect ? 1.6 : 0.8) * qr.s;
      g.translate(qr.x + wob, qr.y);
      g.scale(qr.s, -qr.s * 0.94);
      g.translate(-qr.x, -qr.y);
      d.v.x = qr.x; d.v.y = qr.y;
      d.v.noShadow = true;
      try { d.v.draw(g); } finally { d.v.noShadow = false; }
      g.restore();
    }
  }
}

/** 水の色（映りこみを沈める）と、ゆらぐ照りの筋 */
function waterShine({ p, g, look, P, T, camX, camYt, time, hw, bx0, bx1, by0, bh }) {
  // 4. 水の色（映りこみを沈める）・ゆらぐ照りの筋
  g.fillStyle = `rgba(${look.water},${p.rect ? 0.12 : 0.16})`;
  g.fillRect(bx0, by0, bx1 - bx0, bh);
  g.save();
  g.globalCompositeOperation = 'lighter';
  if (p.rect) {
    // 流れる水：流れの向きに、明るい筋がゆっくり流れる（水槽は、ゆらぐだけ）
    const flow = p.flow;
    const ew = p.axis === 'ew';
    const len = ew ? p.x1 - p.x0 : p.y1 - p.y0;
    const wid = ew ? p.y1 - p.y0 : p.x1 - p.x0;
    for (let k = 0; k < Math.max(6, Math.round(len / T) * 4); k++) {
      const lane = (0.15 + 0.7 * tileHash(k, Math.round(p.seed * 99), 9231)) * wid;
      const sp = flow ? 26 + 18 * tileHash(k, 7, 9232) : 0;
      const along = (((tileHash(k, 3, 9233) * len + time * sp) % len) + len) % len;
      const sl = T * (0.25 + 0.3 * tileHash(k, 5, 9234));
      const a = (0.14 + 0.1 * Math.sin(time * 1.7 + k * 1.3)) * (flow ? 1 : 0.7);
      const wx0 = ew ? p.x0 + along : p.x0 + lane, wy0 = ew ? p.y0 + lane : p.y0 + along;
      const qa = P.ground(wx0 - camX, wy0 - camYt, hw), qb = P.ground((ew ? wx0 + sl : wx0) - camX, (ew ? wy0 : wy0 + sl) - camYt, hw);
      g.strokeStyle = `rgba(255,232,250,${a.toFixed(3)})`;
      g.lineWidth = Math.max(1, 1.3 * qa.s);
      g.beginPath(); g.moveTo(qa.x, qa.y); g.lineTo(qb.x, qb.y); g.stroke();
    }
  } else {
    for (let k = 0; k < 3; k++) {
      // 筋の両はしは、水面の上の点で決める（前は、画面で水を囲む四角の割合。水の形がななめになる画面の端ほど、筋が長くなって、ずれていた。2026-12-27）
      const wy = p.y0 + (p.y1 - p.y0) * (0.2 + 0.25 * k) - camYt, wx = p.x0 + (p.x1 - p.x0) * (0.15 + 0.1 * k) - camX;
      const qa = P.ground(wx, wy, hw), qb = P.ground(wx + (p.x1 - p.x0) * (0.4 - 0.08 * k), wy, hw);
      g.fillStyle = `rgba(255,230,250,${(0.05 + 0.03 * Math.sin(time * 1.3 + k)).toFixed(3)})`;
      g.fillRect(qa.x, qa.y + Math.sin(time * 0.9 + k * 2 + p.seed * 5) * 1.5, qb.x - qa.x, Math.max(1, qa.s * 1.2));
    }
  }
  g.restore();
}

/** 波紋：歩いた所・天井からのしずく。水たまりだけ */
function rippleRings({ p, g, P, T, camX, camYt, time, hw, top }) {
  // 5. 波紋（歩いた所・天井からのしずく）。水たまりだけ
  if (!p.rect) {
    const drip = (time + p.seed * 7) % p.drip;
    const rs = ripples.filter((r) => r.x > p.x0 - T && r.x < p.x1 + T && r.y > p.y0 - T && r.y < p.y1 + T && time >= r.t0);
    if (drip < 1.4) {
      const n = Math.floor((time + p.seed * 7) / p.drip);
      const b = p.blobs[0];
      rs.push({ x: p.cx + (tileHash(n, p.tx, 9501) - 0.5) * b.rx * 1.2, y: p.cy + (tileHash(p.ty, n, 9502) - 0.5) * b.ry * 1.2, t0: time - drip, big: false });
    }
    for (const r of rs) {
      const age = time - r.t0;
      for (let w = 0; w < (r.big ? 3 : 2); w++) {
        const a2 = age - w * 0.22;
        if (a2 <= 0) continue;
        const R = (r.big ? T * 0.75 : T * 0.45) * Math.min(1, a2 / 1.1) ** 0.7;
        const al = (r.big ? 0.55 : 0.4) * Math.max(0, 1 - a2 / 1.25) * (1 - w * 0.25);
        if (al <= 0.01) continue;
        g.strokeStyle = `rgba(255,226,246,${al.toFixed(3)})`;
        g.lineWidth = Math.max(1, 1.3 * top.s);
        g.beginPath();
        for (let k = 0; k <= 20; k++) {
          const a = (k / 20) * Math.PI * 2;
          const q = P.ground(r.x + Math.cos(a) * R - camX, r.y + Math.sin(a) * R * 0.9 - camYt, hw);
          if (k === 0) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y);
        }
        g.stroke();
      }
    }
  }
}

/** ふちの光：遠い側の水ぎわに、細い照り */
function rimLight({ p, g, P, camX, camYt, hw, fade, top }) {
  // 6. ふちの光（遠い側の水ぎわに、細い照り）
  g.save();
  if (fade < 1) g.globalAlpha *= fade;
  g.strokeStyle = 'rgba(255,232,250,0.22)';
  g.lineWidth = Math.max(1, top.s);
  g.beginPath();
  if (p.rect) {
    const a = P.ground(p.x0 - camX, p.y0 - camYt + 1, hw), b = P.ground(p.x1 - camX, p.y0 - camYt + 1, hw);
    g.moveTo(a.x, a.y); g.lineTo(b.x, b.y);
  } else {
    const b = p.blobs[0];
    for (let k = 0; k <= 12; k++) {
      const a = Math.PI + (k / 12) * Math.PI * 0.95 + 0.05;
      const q = P.ground(p.cx + b.dx + Math.cos(a) * b.rx * 0.98 - camX, p.cy + b.dy + Math.sin(a) * b.ry * 0.98 - camYt, hw);
      if (k === 0) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y);
    }
  }
  g.stroke();
  g.restore();
}

/** 水面 1 つぶん：照り・奥の壁と燭台・キャラ・水の色・波紋・ふちの光 */
function reflectOne({ p, g, ctx, map, look, P, T, camX, camYt, time, WH, units, RH, under }) {
  const i0 = p.ty * map.w + p.tx;
  if (!map.explored[i0]) return;
  const vis = map.visible[i0];
  const base = p.lv * RH;   // 立っている床の高さ
  const hw = p.rect ? base - WATER_DROP : base;   // 水面
  const a0 = P.ground(p.x0 - camX, p.y0 - camYt, hw);
  const a1 = P.ground(p.x1 - camX, p.y1 - camYt, hw);
  if ((a0.z != null && a0.z <= 1) || (a1.z != null && a1.z <= 1)) return;
  if (a1.y < -40 || a0.y > 4000 || a1.x < -400 || a0.x > 4000) return;
  const fade = (ctx.fade ? ctx.fade(p.ty) : 1) * (vis ? 1 : 0.45);
  if (fade <= 0) return;
  g.save();
  if (fade < 1) g.globalAlpha *= fade;
  patchPath(g, P, p, camX, camYt, hw);
  g.clip();
  const top = P.ground((p.x0 + p.x1) / 2 - camX, p.y0 - camYt, hw);
  const bot = P.ground((p.x0 + p.x1) / 2 - camX, p.y1 - camYt, hw);
  const bx0 = Math.min(a0.x, P.ground(p.x0 - camX, p.y1 - camYt, hw).x) - 4;
  const bx1 = Math.max(a1.x, P.ground(p.x1 - camX, p.y0 - camYt, hw).x) + 4;
  const by0 = top.y - 4, bh = bot.y - top.y + 8;
  // 1. 水面の照り（遠い側ほど、よく映す）
  const gr = g.createLinearGradient(0, top.y, 0, bot.y);
  gr.addColorStop(0, `rgba(${look.sheen},${p.rect ? 0.22 : 0.34})`);
  gr.addColorStop(0.55, `rgba(${look.sheen},0.10)`);
  gr.addColorStop(1, `rgba(${look.sheen},0.03)`);
  g.fillStyle = gr;
  g.fillRect(bx0, by0, bx1 - bx0, bh);
  if (vis && look.outdoor && !under) outdoorReflect(g, ctx, p, hw, bx0, bx1, top, bot);   // 外：夜空と木の影（2026-12-18）
  mirrorWalls({ p, g, map, look, P, T, camX, camYt, time, WH, under, vis, base, hw });
  mirrorUnits({ p, g, P, T, camX, camYt, time, units, RH, vis, base, hw });
  waterShine({ p, g, look, P, T, camX, camYt, time, hw, bx0, bx1, by0, bh });
  rippleRings({ p, g, P, T, camX, camYt, time, hw, top });
  g.restore();
  rimLight({ p, g, P, camX, camYt, hw, fade, top });
  if (p.rect && look.hot) hotSteam(g, P, p, camX, camYt, hw, time, fade);
}

/**
 * 水面の映りこみ（画面に。床を貼ったあと、壁・キャラの前）：水たまり・地下の水路と水槽。
 *   ctx：{ map, look, P, T, RH, camX, camY, camYt, time, WH, units: [{ unit, v, q, fx, fy, hf }]（fx・fy：足もとの、カメラからの座標。hf：立っている床の高さ）, under（主人公が地下にいる）, fade }
 *   平らな鏡の決まり：水面の高さ hw に対して、高さ h の点は 2hw − h に映る
 */
export function drawPuddleReflections(g, ctx) {
  const { map, look, P, T, camX, camYt, time, WH, units } = ctx;
  if (!canMake() || !look) return;
  const RH = ctx.RH ?? 30;
  const under = Boolean(ctx.under);
  const pud = puddlesOf(map, look, T).filter((p) => p.under === under);
  const wat = under ? waterOf(map, look, T) : [];
  if (!pud.length && !wat.length) return;
  // 歩くと波紋（水たまりのマスへ入ったとき）
  for (const d of units) {
    const u = d.unit;
    const key = u.tx * 4096 + u.ty;
    if (lastTile.get(u.id) === key) continue;
    lastTile.set(u.id, key);
    const wx = (u.tx + 0.5) * T, wy = (u.ty + 0.5) * T;
    for (const p of pud) if (Math.abs(p.tx - u.tx) <= 2 && Math.abs(p.ty - u.ty) <= 2 && inPuddle(p, wx, wy, 1.2)) { ripples.push({ x: wx, y: wy, t0: time, big: true }); ripples.push({ x: wx, y: wy, t0: time + 0.18, big: false }); break; }
  }
  if (lastTile.size > 400) lastTile.clear();
  for (let i = ripples.length - 1; i >= 0; i--) if (time - ripples[i].t0 > 1.6 || ripples[i].t0 - time > 1) ripples.splice(i, 1);
  for (const p of [...wat, ...pud]) reflectOne({ p, g, ctx, map, look, P, T, camX, camYt, time, WH, units, RH, under });
}
/**
 * 外の水たまりの映りこみ（2026-12-18。ステージ 2）：夜空（遠い側ほど濃く・星のまたたき・月の照り）と、奥の木の影（幹と梢が、さかさに）。
 *   ctx.treeAt：木の立つマスか（ui/meadow3d.js）。水面の形で切りぬいた中で呼ぶ
 */
function outdoorReflect(g, ctx, p, hw, bx0, bx1, top, bot) {
  const { map, P, T, camX, camYt, time } = ctx;
  if (ctx.look?.city) { cityReflect(g, ctx, p, hw, bx0, bx1, top, bot); return; }
  // 2026-12-31：その時刻の空の色（前は、西日の階でも、紺の夜空と星が映って、黒い穴に見えた）。奥ほど地平の色・手前ほど高い所の色
  const A = ctx.A, tone = (k, m) => (A ? skyRgb(A, k).map((v) => Math.round(v * m)).join(',') : ['52,46,112', '30,26,70', '16,12,40'][2 - k]);
  const night = A ? Math.min(1, (A.stars ?? 0) * 1.6) : 1, day = 1 - night;
  const sky = g.createLinearGradient(0, top.y, 0, bot.y);
  sky.addColorStop(0, `rgba(${tone(2, 0.92)},${0.6 + 0.12 * day})`);
  sky.addColorStop(0.6, `rgba(${tone(1, 0.85)},${0.36 + 0.2 * day})`);
  sky.addColorStop(1, `rgba(${tone(0, 0.8)},${0.18 + 0.2 * day})`);
  g.fillStyle = sky;
  g.fillRect(bx0, top.y - 4, bx1 - bx0, bot.y - top.y + 8);
  // 奥の木の影（水たまりの北 1〜4 行の木）
  if (ctx.treeAt) {
    const txa = Math.floor(p.x0 / T) - 1, txb = Math.floor((p.x1 - 1) / T) + 1;
    for (let y = Math.floor(p.y0 / T) - 4; y <= Math.floor(p.y0 / T) - 1; y++) for (let x = txa; x <= txb; x++) {
      if (y < 0 || !ctx.treeAt(map, x, y)) continue;
      const wx = (x + 0.5 + (tileHash(x, y, 71) - 0.5) * 0.5) * T - camX, wy = (y + 0.8) * T - camYt;
      const a = P.ground(wx, wy, 2 * hw), b = P.ground(wx, wy, 2 * hw - 70), c = P.ground(wx, wy, 2 * hw - 150);
      if (a.z != null && a.z <= 1) continue;
      g.fillStyle = A ? `rgba(${skyRgb(A, 2).map((v, n) => Math.round(v * 0.18 + [6, 14, 10][n])).join(',')},0.5)` : 'rgba(6,12,10,0.5)';
      const tw = 6 * a.s;
      g.beginPath(); g.moveTo(a.x - tw, a.y); g.lineTo(a.x + tw, a.y); g.lineTo(b.x + tw * 0.7, b.y); g.lineTo(b.x - tw * 0.7, b.y); g.closePath(); g.fill();
      g.beginPath(); g.ellipse(c.x, c.y, T * 0.85 * c.s, T * 0.6 * c.s, 0, 0, Math.PI * 2); g.fill();
    }
  }
  // 星のまたたき・月の照り
  g.save();
  g.globalCompositeOperation = 'lighter';
  if (night > 0.3) for (let k = 0; k < 5; k++) {
    const u = tileHash(k, Math.round(p.seed * 97), 9611), v = tileHash(Math.round(p.seed * 53), k, 9612);
    const q = P.ground(p.x0 + (p.x1 - p.x0) * u - camX, p.y0 + (p.y1 - p.y0) * v * 0.7 - camYt, hw);
    const tw = 0.5 + 0.5 * Math.sin(time * (1.3 + k * 0.4) + k * 2 + p.seed * 9);
    g.fillStyle = 'rgba(230,236,255,' + ((0.25 + 0.5 * tw) * night).toFixed(3) + ')';
    g.fillRect(q.x - 0.8, q.y - 0.8, 1.6, 1.6);
  }
  const m = P.ground(p.x0 + (p.x1 - p.x0) * (0.3 + 0.4 * tileHash(3, Math.round(p.seed * 31), 9613)) - camX, p.y0 + (p.y1 - p.y0) * 0.3 - camYt, hw);
  const R = T * 0.5 * m.s;
  const mg = g.createRadialGradient(m.x, m.y, 0, m.x, m.y, R);
  const lit = A?.key ?? '240,236,255';   // 月・太陽の照り
  mg.addColorStop(0, `rgba(${lit},${0.32 + 0.12 * day})`);
  mg.addColorStop(1, `rgba(${lit},0)`);
  g.fillStyle = mg;
  g.beginPath(); g.ellipse(m.x, m.y, R, R * 0.45, 0, 0, Math.PI * 2); g.fill();
  g.restore();
}
/**
 * 夜の街の映りこみ（2026-12-18。ステージ 3）：もやった桃色の夜空・奥の建物の影（さかさ）・窓の明かりとネオンの色が、縦ににじんで映る。
 *   雨の水たまりは、ときどき雨粒の波紋（ripple は drawPuddleReflections の しずく）
 */
function cityReflect(g, ctx, p, hw, bx0, bx1, top, bot) {
  const { map, P, T, camX, camYt, time } = ctx;
  const sky = g.createLinearGradient(0, top.y, 0, bot.y);
  sky.addColorStop(0, 'rgba(90,40,110,0.55)');
  sky.addColorStop(0.6, 'rgba(50,24,76,0.32)');
  sky.addColorStop(1, 'rgba(20,10,40,0.14)');
  g.fillStyle = sky;
  g.fillRect(bx0, top.y - 4, bx1 - bx0, bot.y - top.y + 8);
  const NEON = ['255,90,200', '120,200,255', '255,200,90', '190,120,255'];
  const txa = Math.floor(p.x0 / T) - 1, txb = Math.floor((p.x1 - 1) / T) + 1;
  const WH = ctx.WH ?? 128;
  for (let y = Math.floor(p.y0 / T) - 4; y <= Math.floor(p.y0 / T) - 1; y++) for (let x = txa; x <= txb; x++) {
    if (y < 0 || x < 0 || x >= map.w || y + 1 >= map.h) continue;
    const i = y * map.w + x;
    if (map.tiles[i] !== TILE.WALL || map.deco[i] || (map.height && map.height[i] < 0)) continue;
    if (map.tiles[i + map.w] === TILE.WALL) continue;   // 通りに面した建物の面だけ
    const yw = (y + 1) * T - camYt;
    const q0 = P.ground(x * T - camX, yw, 2 * hw), q1 = P.ground((x + 1) * T - camX, yw, 2 * hw);
    const q2 = P.ground((x + 1) * T - camX, yw, 2 * hw - WH), q3 = P.ground(x * T - camX, yw, 2 * hw - WH);
    if (q0.z != null && q0.z <= 1) continue;
    g.fillStyle = 'rgba(14,8,24,0.6)';
    g.beginPath(); g.moveTo(q0.x, q0.y); g.lineTo(q1.x, q1.y); g.lineTo(q2.x, q2.y); g.lineTo(q3.x, q3.y); g.closePath(); g.fill();
    // 窓の明かり・ネオン：縦ににじむ
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 2; k++) {
      if (tileHash(x * 3 + k, y, 9621) > 0.75) continue;
      const col = NEON[Math.floor(tileHash(x, y + k, 9622) * NEON.length)];
      const u = 0.2 + 0.6 * tileHash(x, k, 9623);
      const hgt = WH * (0.3 + 0.5 * tileHash(k, x + y, 9624));
      const c = P.ground(x * T + T * u - camX, yw, 2 * hw - hgt);
      const flick = 0.75 + 0.25 * Math.sin(time * (1.1 + k * 0.7) + x * 3 + y);
      // 2026-12-31：左右のふちも消えていく、にじんだ光。水のゆれで、3 秒に 1 回、少しだけ左右へ（前は、かたい縦の棒だった）
      const rw = T * 0.26 * c.s, rh = T * 0.56 * c.s;
      g.save();
      g.translate(c.x + Math.sin(time * 2.1 + x * 2.3 + k * 1.7) * 1.5 * c.s, c.y);
      g.scale(rw, rh);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      gr.addColorStop(0, `rgba(${col},${(0.66 * flick).toFixed(3)})`);
      gr.addColorStop(0.45, `rgba(${col},${(0.3 * flick).toFixed(3)})`);
      gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
    g.restore();
  }
}
/** 地下の湯の湯気（水面から、やわらかい白桃色のかたまりが、ゆらぎながら上って消える） */
function hotSteam(g, P, p, camX, camYt, hw, time, fade) {
  const n = Math.max(4, Math.round(((p.x1 - p.x0) * (p.y1 - p.y0)) / (48 * 48)) * 3);
  g.save();
  if (fade < 1) g.globalAlpha *= fade;
  for (let k = 0; k < n; k++) {
    const per = 4 + 3 * tileHash(k, 1, 9261);
    const ph = ((time + tileHash(k, 2, 9262) * per) % per) / per;   // 0 → 1：上りながら消える
    const wx = p.x0 + (p.x1 - p.x0) * tileHash(k, 3, 9263) + Math.sin(time * 0.6 + k) * 6;
    const wy = p.y0 + (p.y1 - p.y0) * tileHash(k, 4, 9264);
    const q = P.ground(wx - camX, wy - camYt, hw + ph * 70);
    if (q.z != null && q.z <= 1) continue;
    const R = (10 + 18 * ph) * q.s;
    const al = 0.26 * Math.sin(ph * Math.PI);
    const rg = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, R);
    rg.addColorStop(0, `rgba(255,236,246,${al.toFixed(3)})`);
    rg.addColorStop(1, 'rgba(255,236,246,0)');
    g.fillStyle = rg;
    g.fillRect(q.x - R, q.y - R, R * 2, R * 2);
  }
  g.restore();
}

/**
 * 水路・水槽の水面の絵（真上から・T × T・毎フレーム）。暗い水に、底のゆらめき。流れは描かない（流れの筋は映りこみの中で）
 *   使い回しのキャンバス（persp.flat ですぐに貼る）
 */
let waterCv = null;
export function waterCapArt(look, T, x, y, time) {
  if (!canMake()) return null;
  waterCv ??= document.createElement('canvas');
  if (waterCv.width !== T) { waterCv.width = T; waterCv.height = T; }
  const g = waterCv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  const wc = look.waterCap ?? ['#2c3a6e', '#33306a', '#241c4c'];
  const gr = g.createLinearGradient(0, 0, 0, T);
  gr.addColorStop(0, wc[0]);
  gr.addColorStop(0.5, wc[1]);
  gr.addColorStop(1, wc[2]);
  g.fillStyle = gr;
  g.fillRect(0, 0, T, T);
  // 水底のゆらめく光（となりのマスとつながるよう、ワールドの座標で）
  for (let k = 0; k < 5; k++) {
    const wx = x * T + ((tileHash(x, y, 9241 + k) * T + Math.sin(time * 0.7 + k) * 6) % T);
    const wy = y * T + tileHash(y, x, 9246 + k) * T + Math.cos(time * 0.6 + k * 2) * 4;
    const R = T * (0.18 + 0.12 * tileHash(k, x, 9251));
    const rg = g.createRadialGradient(wx - x * T, wy - y * T, 0, wx - x * T, wy - y * T, R);
    rg.addColorStop(0, `rgba(${look.caustic ?? '170,200,255'},${(0.16 + 0.07 * Math.sin(time * 1.3 + k + x)).toFixed(3)})`);
    rg.addColorStop(1, `rgba(${look.sheen},0)`);
    g.fillStyle = rg;
    g.fillRect(0, 0, T, T);
  }
  return waterCv;
}
