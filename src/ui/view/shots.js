// File: src/ui/view/shots.js
// 飛んでいる物：遠距離攻撃（battle/combatShots.js）と、投げキッス
import { flatPlace, AIR_H, liftedEllipse } from './groundKit.js';
import { shotDef } from '../../data/girlShots.js';
import { B } from '../../data/balance.js';
import { drawShotArt, drawShotBit, drawTapeShot } from '../lagoon/shotArt.js';

/**
 * 2026-12-03：弾の立体感。床に落ちる影（高いほど小さく薄い）・影と弾をつなぐ細い線・飛ぶ向きに伸びる光の筋・玉の光。
 *   撃った子と主人公の床の高さ（高台・段・地下）で、弾道も上下する（liftOf(x, y)：その床の高さ）
 */
function shotShadow(g, sh, r, k, color = '40, 0, 30') {
  g.save();
  g.globalAlpha = 1;
  const grd = g.createRadialGradient(sh.x, sh.y, 0, sh.x, sh.y, r);
  grd.addColorStop(0, `rgba(${color}, ${(0.42 * k).toFixed(3)})`);
  grd.addColorStop(1, `rgba(${color}, 0)`);
  g.fillStyle = grd;
  g.beginPath();
  g.ellipse(sh.x, sh.y, r, r * 0.42, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
}
function shotStreak(g, pts, color, width) {
  if (pts.length < 2) return;
  g.save();
  g.lineCap = 'round';
  for (let i = 1; i < pts.length; i++) {
    const k = i / (pts.length - 1);
    g.globalAlpha = 0.08 + 0.5 * k;
    g.strokeStyle = color;
    g.lineWidth = Math.max(1, width * (0.25 + 0.75 * k));
    g.beginPath();
    g.moveTo(pts[i - 1].x, pts[i - 1].y);
    g.lineTo(pts[i].x, pts[i].y);
    g.stroke();
  }
  g.restore();
}
/**
 * 2026-12-30：小物を投げる子（水の都。look.art）の飛び方。v：0 手もと〜1 着く所。戻り値：高さ（胸の高さ AIR_H からの差ではなく、床から）と、横のずれ（マス）
 *   hop 床を、小さくはねてくる（ひつじ）・bounce 床ではずむ（花まり）・flutter ふらふら（こうもり）・high 高く投げ上げる（靴・ブーケ）・無し ゆるい弧
 */
export function artPath(path, v, h0, T) {
  const base = h0 + (AIR_H - h0) * v;
  const arc = Math.sin(v * Math.PI);
  if (path === 'hop') {
    const low = Math.min(1, v / 0.14, (1 - v) / 0.14);   // 手もとから床へ下り、最後に、胸へ飛びこむ
    return { h: base * (1 - low) + (T * 0.2 + Math.abs(Math.sin(v * Math.PI * 5)) * T * 0.34) * low, side: 0 };
  }
  if (path === 'bounce') return { h: T * 0.12 + (base - T * 0.12 + arc * T * 0.25) * Math.abs(Math.cos(v * Math.PI * 2)), side: 0 };
  if (path === 'flutter') return { h: base + arc * T * 0.45 + Math.sin(v * Math.PI * 6) * T * 0.14 * arc, side: Math.sin(v * Math.PI * 4) * 0.26 * arc };
  return { h: base + arc * T * (path === 'high' ? 1.35 : 0.7), side: 0 };
}
/** 構えているあいだ、手もとで小物がふくらむ（何が飛んでくるか、先に分かる） */
function drawAiming(g, exp, T, time, place, liftOf) {
  const hero = exp.hero, k = exp.progress?.() ?? 1;
  for (const e of exp.units ?? []) {
    if (e.shotAim == null) continue;
    const L = shotDef(e.speciesId)?.look;
    if (!L?.art || L.art === 'tape' || !exp.map.isVisible(e.tx, e.ty)) continue;
    const at = e.renderTile?.(k) ?? { x: e.tx, y: e.ty };
    const dx = hero.tx - at.x, dy = hero.ty - at.y, d = Math.hypot(dx, dy) || 1;
    const u = 1 - Math.max(0, Math.min(1, e.shotAim / Math.max(0.01, e.shotAimLen ?? 1)));
    const p = place((at.x + (dx / d) * 0.34) * T + T / 2, (at.y + (dy / d) * 0.34) * T + T / 2, (liftOf ? liftOf(e.tx, e.ty) : 0) + AIR_H + Math.sin(time * 5) * 2);
    const r = T * 0.24 * (L.size ?? 1) * (0.35 + 0.65 * Math.sqrt(u)) * p.s;
    const glow = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 1.9);
    glow.addColorStop(0, `${L.color}66`);
    glow.addColorStop(1, `${L.color}00`);
    g.fillStyle = glow;
    g.beginPath(); g.arc(p.x, p.y, r * 1.9, 0, Math.PI * 2); g.fill();
    drawShotArt(g, L.art, { x: p.x, y: p.y, r, t: 0, ang: Math.atan2(dy, dx), seed: e.tx + e.ty, alpha: 0.5 + 0.5 * u });
  }
}
export function drawShots(g, exp, T, time, part = 'all', place = flatPlace, liftOf = null) {
  if (part !== 'ground') drawAiming(g, exp, T, time, place, liftOf);
  const list = exp.shots ?? [];
  if (!list.length) return;
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const s of list) {
    const D = shotDef(s.sp);
    if (!D) continue;
    const L = { ...D.look, size: Math.min(B.render.shotSizeMax ?? 3, (D.look.size ?? 1) * (s.size ?? 1)) };   // 育って大きくなった弾（2026-12-07：大きくなりすぎない）
    const u = Math.min(1, s.t / Math.max(0.01, s.dur));
    const arc = D.kind === 'beam' ? 0 : D.kind === 'breath' ? 0.25 : 0.8;
    const l0 = liftOf ? liftOf(s.fx, s.fy) : 0;
    const l1 = liftOf ? liftOf(s.tx, s.ty) : 0;
    // 2026-12-03：像・肖像画の弾は、唇の高さ（h0）・位置（fdy：マスの真ん中から南へ）から飛び出し、胸の高さへ下りてくる
    const fy0 = s.fy + (s.fdy ?? 0);
    const h0 = part === 'all' ? 0 : s.h0 ?? AIR_H;
    const len = Math.hypot(s.tx - s.fx, s.ty - fy0) || 1;
    const off = (v) => (L.path === 'flutter' ? artPath('flutter', v, 0, T).side : 0);   // 横のずれ（飛ぶ向きに直角に）
    const gx = (v) => (s.fx + (s.tx - s.fx) * v - ((s.ty - fy0) / len) * off(v)) * T + T / 2;
    const gy = (v) => (fy0 + (s.ty - fy0) * v + ((s.tx - s.fx) / len) * off(v)) * T + T / 2;
    const floorH = (v) => l0 + (l1 - l0) * v;
    const own = L.art && D.kind !== 'beam' ? (v) => artPath(L.path, v, part === 'all' ? AIR_H : h0, T) : null;   // 小物（2026-12-30）
    const airH = own ? (v) => own(v).h : (v) => (part === 'all' ? 0 : h0 + (AIR_H - h0) * v) + Math.sin(v * Math.PI) * T * arc;
    // 床の点（マスの真ん中）と、高さ（弧＋床の高さ）。平らな絵では、高さのぶん上にずらす
    const pos = (v) => place(gx(v), gy(v), floorH(v) + airH(v));
    const ground = (v) => (part === 'all' ? { x: gx(v), y: gy(v) + T * 0.25, s: 1 } : place(gx(v), gy(v), floorH(v)));
    // 落ちる先の印。高い床・段の上なら、宙の層で、その高さに（2026-12-03）
    if (part === 'all' || (part === 'ground' ? !l1 : l1)) {
    g.strokeStyle = `${L.color}${Math.round((0.35 + 0.45 * u) * 255).toString(16).padStart(2, '0')}`;
    g.lineWidth = 2;
    const rx = T * (0.3 + 0.8 * (s.area ?? D.area ?? 0)) * (L.size ?? 1) ** 0.5;
    const ry = T * (0.12 + 0.25 * (s.area ?? D.area ?? 0));
    if (part === 'air') liftedEllipse(g, place, s.tx * T + T / 2, s.ty * T + T / 2, l1, rx, ry);
    else { g.beginPath(); g.ellipse(s.tx * T + T / 2, s.ty * T + (part === 'all' ? T * 0.75 : T / 2), rx, ry, 0, 0, Math.PI * 2); }
    g.stroke();
    }
    if (part === 'ground') continue;
    const hNow = airH(u);
    const hk = Math.max(0, Math.min(1, hNow / (AIR_H + T * 0.8)));   // 0 床〜1 いちばん高い
    if (L.art === 'tape') {   // 巻き尺：光ではなく、手もとからのびる帯（2026-12-30）
      const a = pos(0), b = pos(u);
      const ga = ground(0), gb = ground(u);
      g.save();
      g.globalAlpha = 0.28;
      g.strokeStyle = 'rgb(40, 0, 30)';
      g.lineWidth = 5 * gb.s;
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(ga.x, ga.y); g.lineTo(gb.x, gb.y); g.stroke();
      g.restore();
      drawTapeShot(g, a, b, (a.s + b.s) / 2);
      continue;
    }
    if (D.kind === 'beam') {
      const v0 = Math.max(0, u - 0.5);
      const a = pos(v0);
      const b = pos(u);
      // 床に落ちる光の線（ビームの影）
      const ga = ground(v0);
      const gb = ground(u);
      g.save();
      g.globalAlpha = 0.35;
      g.strokeStyle = L.color;
      g.lineWidth = 10 * gb.s;
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(ga.x, ga.y); g.lineTo(gb.x, gb.y); g.stroke();
      g.restore();
      // 光の管：外の光・中の色・白い芯（奥ほど細く）
      g.save();
      g.lineCap = 'round';
      g.globalCompositeOperation = 'lighter';
      const grad = g.createLinearGradient(a.x, a.y, b.x, b.y);
      grad.addColorStop(0, `${L.color}00`);
      grad.addColorStop(1, L.color);
      g.strokeStyle = grad;
      for (const [w, al] of [[20, 0.25], [11, 0.55]]) {
        g.globalAlpha = al;
        g.lineWidth = w * b.s;
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      }
      g.globalAlpha = 1;
      g.strokeStyle = '#ffffff';
      g.lineWidth = 3 * b.s;
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      // 先の玉
      const head = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, 16 * b.s);
      head.addColorStop(0, 'rgba(255,255,255,0.95)');
      head.addColorStop(0.4, L.color);
      head.addColorStop(1, `${L.color}00`);
      g.fillStyle = head;
      g.beginPath(); g.arc(b.x, b.y, 16 * b.s, 0, Math.PI * 2); g.fill();
      g.restore();
      if (L.art) { const h = pos(0); drawShotArt(g, L.art, { x: h.x, y: h.y, r: T * 0.24 * (L.size ?? 1) * h.s, t: time }); }   // 光の出ている宝石（手もと）
      continue;
    }
    // 床の影と、影から弾へ下りる細い線（どの高さにあるか、分かるように）
    const sh = ground(u);
    const p0 = pos(u);
    shotShadow(g, sh, T * 0.3 * Math.sqrt(L.size ?? 1) * sh.s * (1 - 0.45 * hk), 1 - 0.55 * hk);
    g.save();
    g.globalAlpha = 0.16;
    g.strokeStyle = L.color;
    g.lineWidth = 1;
    g.setLineDash([3, 4]);
    g.beginPath(); g.moveTo(sh.x, sh.y); g.lineTo(p0.x, p0.y); g.stroke();
    g.restore();
    if (L.art) {   // 小物：玉の光を弱くして、形が見えるように。うしろに、かけらが残る（2026-12-30）
      const r = T * 0.24 * (L.size ?? 1) * (1 + 0.15 * u);
      for (let j = 1; j <= 5; j++) {
        const q = pos(Math.max(0, u - j * 0.055));
        if (u - j * 0.055 > 0 && L.bit) drawShotBit(g, L.bit, q.x + Math.sin(j * 2.4 + s.t * 5) * r * 0.35 * q.s, q.y + (0.2 + j * 0.12) * r * q.s, r * (0.42 - j * 0.05) * q.s, L.trail ?? L.color, 0.75 - j * 0.12, s.t + j);
      }
      const q = pos(u), qb = pos(Math.max(0, u - 0.03));
      const glow = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, r * 1.7 * q.s);
      glow.addColorStop(0, `${L.color}59`);
      glow.addColorStop(1, `${L.color}00`);
      g.fillStyle = glow;
      g.beginPath(); g.arc(q.x, q.y, r * 1.7 * q.s, 0, Math.PI * 2); g.fill();
      drawShotArt(g, L.art, { x: q.x, y: q.y, r: r * q.s, t: s.t, ang: Math.atan2(q.y - qb.y, q.x - qb.x), seed: Math.round(s.fx * 3 + s.fy * 5 + (s.delay ?? 0) * 40) });
      continue;
    }
    // 飛ぶ向きに伸びる光の筋（速さ）
    const streak = [];
    for (let j = 8; j >= 0; j--) streak.push(pos(Math.max(0, u - j * 0.018)));
    shotStreak(g, streak, L.trail ?? L.color, T * 0.16 * (L.size ?? 1) * p0.s);
    for (let j = 1; j <= 5; j++) {
      const p = pos(Math.max(0, u - j * 0.05));
      g.fillStyle = `${L.trail}${Math.round((0.5 - j * 0.09) * 255).toString(16).padStart(2, '0')}`;
      if (D.kind === 'breath') { g.beginPath(); g.arc(p.x, p.y, T * 0.12 * (L.size ?? 1) * (1 + j * 0.15) * p.s, 0, Math.PI * 2); g.fill(); continue; }
      g.font = `bold ${Math.max(4, Math.round(T * (0.36 - j * 0.04) * (L.size ?? 1) * p.s))}px sans-serif`;
      g.fillText('♥', p.x, p.y);
    }
    const p = pos(u);
    const pb = pos(Math.max(0, u - 0.03));
    const ang = Math.atan2(p.y - pb.y, p.x - pb.x);
    // 玉の光（立体の球のように、上が明るい）
    const R = T * 0.34 * (L.size ?? 1) * (1 + 0.25 * u) * p.s;
    const orb = g.createRadialGradient(p.x - R * 0.25, p.y - R * 0.3, R * 0.05, p.x, p.y, R);
    orb.addColorStop(0, 'rgba(255,255,255,0.55)');
    orb.addColorStop(0.45, `${L.color}66`);
    orb.addColorStop(1, `${L.color}00`);
    g.fillStyle = orb;
    g.beginPath(); g.arc(p.x, p.y, R, 0, Math.PI * 2); g.fill();
    g.shadowColor = L.color;
    g.shadowBlur = 10 + 8 * u;
    g.fillStyle = L.color;
    if (D.kind === 'breath') {
      // 膨らみながら流れる、柔らかい雲（3 つの塊）
      for (let k = 0; k < 3; k++) {
        const ph = time * 2.2 + k * 2.1;
        const cx = p.x + Math.cos(ph) * R * 0.35;
        const cy = p.y + Math.sin(ph) * R * 0.2;
        const rr = T * 0.18 * (L.size ?? 1) * (1 + 0.35 * u) * p.s * (0.8 + 0.25 * k);
        const cl = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
        cl.addColorStop(0, `${L.color}cc`);
        cl.addColorStop(1, `${L.color}00`);
        g.fillStyle = cl;
        g.beginPath(); g.arc(cx, cy, rr, 0, Math.PI * 2); g.fill();
      }
    } else {
      g.save();
      g.translate(p.x, p.y);
      g.rotate(Math.max(-0.6, Math.min(0.6, Math.sin(ang) * 0.5)) + Math.sin(time * 9 + s.t * 7) * 0.12);   // 進む向きに傾き、ふるえる
      g.font = `bold ${Math.max(4, Math.round(T * 0.45 * (L.size ?? 1) * (1 + 0.25 * u) * p.s))}px sans-serif`;
      g.fillText(L.glyph, 0, 0);
      g.restore();
    }
    g.shadowBlur = 0;
  }
  g.restore();
}

/** 投げキッス（2026-11-27。battle/girls/stage3/kissBunny.js）：ハートが弧を描いて飛ぶ。床に残ったキスは、唇の形にほんのり光る */
export function drawKisses(g, exp, T, time, part = 'all', place = flatPlace, liftOf = null) {
  const lips = exp.kbLips ?? [];
  const flying = exp.kbKisses ?? [];
  if (!lips.length && !flying.length) return;
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (part !== 'air') for (const l of lips) {
    if (!exp.map.explored?.[l.y * exp.map.w + l.x]) continue;
    if (part === 'ground' && liftOf?.(l.x, l.y)) continue;   // 高い床の上のキスは、宙の層で（下）
    const cx = l.x * T + T / 2;
    const cy = l.y * T + T * 0.62;
    g.fillStyle = `rgba(255,79,122,${(0.55 + 0.25 * Math.sin(time * 3 + l.x)).toFixed(3)})`;
    g.font = `bold ${Math.round(T * 0.45)}px sans-serif`;
    g.fillText('💋', cx, cy);
  }
  if (part === 'air' && liftOf) for (const l of lips) {   // 高い床・段の上に残ったキス（2026-12-03）
    const lh = liftOf(l.x, l.y);
    if (!lh || !exp.map.explored?.[l.y * exp.map.w + l.x]) continue;
    const p = place(l.x * T + T / 2, l.y * T + T / 2, lh + 4);
    g.fillStyle = `rgba(255,79,122,${(0.55 + 0.25 * Math.sin(time * 3 + l.x)).toFixed(3)})`;
    g.font = `bold ${Math.max(4, Math.round(T * 0.45 * p.s))}px sans-serif`;
    g.fillText('💋', p.x, p.y);
  }
  const kl = (k, v) => (liftOf ? liftOf(k.fx, k.fy) + (liftOf(k.tx, k.ty) - liftOf(k.fx, k.fy)) * v : 0);   // 床の高さ（2026-12-03）
  const kpos = (k, v) => place((k.fx + (k.tx - k.fx) * v) * T + T / 2, (k.fy + (k.ty - k.fy) * v) * T + T / 2, kl(k, v) + (part === 'all' ? 0 : AIR_H) + Math.sin(v * Math.PI) * T * 0.8);
  const kground = (k, v) => (part === 'all' ? { x: (k.fx + (k.tx - k.fx) * v) * T + T / 2, y: (k.fy + (k.ty - k.fy) * v) * T + T * 0.75, s: 1 } : place((k.fx + (k.tx - k.fx) * v) * T + T / 2, (k.fy + (k.ty - k.fy) * v) * T + T / 2, kl(k, v)));
  for (const k of flying) {
    const u = Math.min(1, k.t / Math.max(0.01, k.dur));
    // 落ちる先の印（よけられるように）。高い床・段の上なら、宙の層で、その高さに（2026-12-03）
    const lt = liftOf ? liftOf(k.tx, k.ty) : 0;
    if (part === 'all' || (part === 'ground' ? !lt : lt)) {
      g.strokeStyle = `rgba(255,79,122,${(0.35 + 0.4 * u).toFixed(3)})`;
      g.lineWidth = 2;
      if (part === 'air') liftedEllipse(g, place, k.tx * T + T / 2, k.ty * T + T / 2, lt, T * 0.32, T * 0.12);
      else { g.beginPath(); g.ellipse(k.tx * T + T / 2, k.ty * T + (part === 'all' ? T * 0.75 : T / 2), T * 0.32, T * 0.12, 0, 0, Math.PI * 2); }
      g.stroke();
    }
    if (part === 'ground') continue;
    { const sh = kground(k, u); shotShadow(g, sh, T * 0.3 * sh.s * (1 - 0.4 * Math.sin(u * Math.PI)), 1 - 0.5 * Math.sin(u * Math.PI)); }   // 床の影（2026-12-03）
    // 2026-11-29：飛んでくる軌跡（うしろに、薄れていく桃色のハート）。近づくほど大きく
    for (let j = 1; j <= 5; j++) {
      const p2 = kpos(k, Math.max(0, u - j * 0.05));
      g.fillStyle = `rgba(255,143,192,${(0.45 - j * 0.08).toFixed(3)})`;
      g.font = `bold ${Math.max(4, Math.round(T * (0.42 - j * 0.04) * p2.s))}px sans-serif`;
      g.fillText('♥', p2.x, p2.y);
    }
    const p = kpos(k, u);
    g.shadowColor = '#ff4f7a';
    g.shadowBlur = 10 + 8 * u;
    g.fillStyle = '#ff4f7a';
    g.font = `bold ${Math.max(4, Math.round(T * (0.45 + 0.2 * u) * (k.size ?? 1) * p.s))}px sans-serif`;   // 連続ヒット（2026-12-01）：大きいキス
    g.fillText('💋', p.x, p.y);
    g.shadowBlur = 0;
  }
  g.restore();
}
