// File: src/ui/realism/shafts.js
// 本物らしい床と壁：光の差しこみ
import { canMake } from '../../core/util.js';
import { shaftsOf, inView } from './places.js';
import { art } from '../dungeonRealism.js';
import { tileHash } from '../mapRealism.js';
import { glPlates, glSceneFlush, glFx, glQuad } from '../glScene.js';
import { WATER_DROP } from './puddles.js';

/** 床の光だまり（床の絵に。足し合わせ） */
export function drawShaftPools(g, map, look, T, xa, xb, ya, yb, time) {
  if (!canMake() || !look) return;
  g.save();
  g.globalCompositeOperation = 'screen';   // 明るい床でも、白く飛ばない（2026-12-31）
  for (const s of shaftsOf(map, look, T)) {
    if (s.under || !inView(s, xa, xb, ya, yb) || !map.explored[s.ty * map.w + s.tx]) continue;
    const vis = map.visible[s.ty * map.w + s.tx] ? 1 : 0.4;
    const br = (0.9 + 0.1 * Math.sin(time * 0.35 + s.seed)) * vis * (s.under ? 1 : map.light?.k ?? 1);   // k：雲のかげり
    const w = s.w * 0.62, d = s.d * 0.62;
    const col = beamOf(map, look, s);
    g.save();
    g.translate(s.wx, s.wy);
    g.scale(1, d / w);
    const R = w * 2.1;   // 2026-12-24：まわりの石に、広くやわらかく照り返す
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, R);
    gr.addColorStop(0, `rgba(${col},${(0.34 * br).toFixed(3)})`);
    gr.addColorStop(0.35, `rgba(${col},${(0.2 * br).toFixed(3)})`);
    gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr;
    g.fillRect(-R, -R, R * 2, R * 2);
    g.restore();
    if (!look.stained) {   // 光の落ちた形（天井の割れ目・窓の形。ふちは少しぼける）。光の向きへ、ななめにのびる
      const pa = poolArt(look.shaftBars ? 'bars' : look.outdoor ? 'leaf' : 'crack', Math.floor(s.seed) % 3, col);
      const sk = -(s.lean.x / Math.max(1, Math.abs(s.lean.y))) * 0.55;
      g.save();
      g.imageSmoothingEnabled = true;
      g.translate(s.wx, s.wy);
      g.transform(1, 0, sk, 1, 0, 0);
      g.globalAlpha = 0.62 * br;
      g.drawImage(pa, -w * 1.5, -d * 1.55, w * 3, d * 3.1);
      g.restore();
    }
    if (look.stained && look.beams) {   // 礼拝堂のステンドグラス（2026-12-18）：床の光だまりに、ひし形の色ガラスの模様と、鉛の線
      g.save();
      g.beginPath(); g.ellipse(s.wx, s.wy, w * 0.98, d * 0.98, 0, 0, Math.PI * 2); g.clip();
      const cell = w * 0.42;
      for (let j = -3; j <= 3; j++) for (let k2 = -3; k2 <= 3; k2++) {
        const px = s.wx + (j + (k2 % 2 ? 0.5 : 0)) * cell, py = s.wy + k2 * cell * (d / w) * 0.5;
        const c = look.beams[Math.abs(j * 3 + k2 * 5 + Math.floor(s.seed)) % look.beams.length];
        g.fillStyle = `rgba(${c},${(0.2 * br).toFixed(3)})`;
        g.beginPath(); g.moveTo(px, py - cell * 0.5 * (d / w)); g.lineTo(px + cell * 0.5, py); g.lineTo(px, py + cell * 0.5 * (d / w)); g.lineTo(px - cell * 0.5, py); g.closePath(); g.fill();
      }
      g.globalCompositeOperation = 'source-over';
      g.strokeStyle = `rgba(10,4,20,${(0.28 * br).toFixed(3)})`;
      g.lineWidth = 1.2;
      for (let j = -4; j <= 4; j++) { g.beginPath(); g.moveTo(s.wx + j * cell - w, s.wy - d); g.lineTo(s.wx + j * cell + w, s.wy + d); g.moveTo(s.wx + j * cell + w, s.wy - d); g.lineTo(s.wx + j * cell - w, s.wy + d); g.stroke(); }
      g.restore();
    }
  }
  g.restore();
}

/** 光の色（2026-12-24）：色ガラスは、その色。ほかは、その階の時刻の光（map.light）、無ければマップの表の色 */
const beamOf = (map, look, s) => s.beam ?? map.light?.beam ?? look.beam;
/** 床に落ちた光の形（96×64。白に近い光の色。ふちはぼける）：crack 天井の割れ目・bars 鉄格子の窓・leaf 梢のすき間 */
function poolArt(kind, v, col) {
  return art(`pool:${kind}:${v}:${col}`, 96, 64, (g) => {
    const soft = (paint) => { for (const [b, a] of [[5, 0.35], [2, 0.75]]) { g.save(); g.filter = `blur(${b}px)`; g.globalAlpha = a; g.fillStyle = `rgb(${col})`; paint(); g.restore(); } };
    if (kind === 'bars') soft(() => { for (let j = 0; j < 4; j++) { g.fillRect(21 + j * 14, 15, 10, 15); g.fillRect(21 + j * 14, 34, 10, 15); } });
    else if (kind === 'leaf') soft(() => { for (let k = 0; k < 11; k++) { g.beginPath(); g.ellipse(48 + (tileHash(k, v, 9651) - 0.5) * 54, 32 + (tileHash(v, k, 9652) - 0.5) * 30, 4 + 9 * tileHash(k, v, 9653), 3 + 5 * tileHash(k, v, 9654), tileHash(k, 2, 9655) * 3, 0, Math.PI * 2); g.fill(); } });
    else soft(() => { g.beginPath(); for (let k = 0; k < 11; k++) { const a = (k / 11) * Math.PI * 2; const r = 0.72 + 0.34 * tileHash(k, v, 9656); const x = 48 + Math.cos(a) * 27 * r, y = 32 + Math.sin(a) * 17 * r; if (k) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); g.fill(); });
  });
}
/**
 * 光の柱の絵（64×128。上が濃く、下へ消える・左右のふちはぼける・中に、ほこりの濃淡の筋）。bars：鉄格子のすき間ごとの筋
 */
function beamArt(kind, v, col) {   // GPU は、なめらかに引きのばさない（ui/glScene.js は、画素をそのまま写す）ので、2D の 2 倍の細かさで
  return art(`beam:${kind}:${v}:${col}`, BEAM_W, BEAM_H, (g, w = BEAM_W, h = BEAM_H) => {
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      const e = Math.min(1, u / 0.3, (1 - u) / 0.3);
      let a = e * e * (3 - 2 * e);
      if (kind === 'bars') a *= 0.35 + 0.65 * Math.max(0, Math.sin(u * Math.PI * 8 - 0.4)) ** 0.7;
      else a *= 0.62 + 0.24 * Math.sin(u * 17 + v * 2) + 0.2 * Math.sin(u * 39 + v * 5);
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, `rgba(${col},0)`);   // 上の口：闇からにじみ出る（前は、横一文字に切れていた）
      gr.addColorStop(0.1, `rgba(${col},${(a * 0.72).toFixed(3)})`);
      gr.addColorStop(0.5, `rgba(${col},${(a * 0.4).toFixed(3)})`);
      gr.addColorStop(0.85, `rgba(${col},${(a * 0.2).toFixed(3)})`);
      gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr;
      g.fillRect(x, 0, 1, h);
    }
  });
}

const BEAM_W = 128, BEAM_H = 256;
/** まるい光（真ん中が濃く、ふちで消える。createRadialGradient の 0 → R と同じ）：GPU で貼る用 */
function glowArt(col) {
  return art(`shaftGlow:${col}`, 128, 128, (g) => {
    const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0, `rgba(${col},1)`);
    rg.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = rg;
    g.fillRect(0, 0, 128, 128);
  });
}

/** その行に、光の柱があるか */
export function shaftRowHas(map, look, T, y, under = false) {
  return look ? shaftsOf(map, look, T).some((s) => s.ty === y && s.under === under) : false;
}
/**
 * 光の柱（行ごと。その行の壁のあと、キャラの前）：天井の割れ目（高さ Hc）から床の光だまりへ、斜めの光。
 *   体積：上の口と床の口を結んだ外形を、足し合わせで淡く。中に細い筋が数本（ゆっくり明るさが変わる）・舞うほこり
 */
export function drawShaftRow(g, ctx, y) {
  const { map, look, P, T, camX, camYt, time, WH } = ctx;
  if (!canMake() || !look) return;
  const under = Boolean(ctx.under);
  const RH = ctx.RH ?? 30;
  // 2026-12-25：地上の柱は、壁といっしょに GPU へためる（前は、柱のある行ごとに、ためた壁を画面いっぱいに貼ってから、2D で描いていた。1 コマ 2 回）。
  //   地下の柱（床の光だまり・格子の影の縞）は、2D のまま
  const gl = !under && glPlates();
  if (!gl) glSceneFlush(g); else glFx();
  for (const s of shaftsOf(map, look, T)) {
    if (s.ty !== y || s.under !== under || !map.explored[s.ty * map.w + s.tx]) continue;
    // 光の口（天井。地下は、地上の床の高さの格子）と、光が落ちる面（床・水面）の高さ
    const hb = s.lv * RH - (map.deco[s.ty * map.w + s.tx] === 10 ? WATER_DROP : 0);
    const Hc = s.under ? 0 : WH * 1.08 * (look.shaftTop ?? 1);   // shaftTop：森の梢のすき間（2026-12-18）
    const vis = map.visible[s.ty * map.w + s.tx] ? 1 : 0.35;
    // 主人公が光の柱のなか・すぐ後ろにいるときは、薄く（姿が白くかすまないように。2026-12-24）
    const hd = ctx.hero && ctx.hero.y < s.ty + 0.6 && ctx.hero.y > s.ty - 3.5 ? Math.abs(ctx.hero.x + 0.5 - s.wx / T) : 9;
    const fade = (ctx.fade ? ctx.fade(y) : 1) * vis * (0.16 + 0.84 * Math.max(0, Math.min(1, (hd - 1) / 1.2)));
    if (fade <= 0) continue;
    const tcx = s.wx + s.lean.x, tcy = s.wy + s.lean.y;
    const G = (wx, wy, h) => P.ground(wx - camX, wy - camYt, h);
    const corner = (u, v, k) => {   // k：0 天井・1 床
      const w = s.w * (0.5 + 0.12 * k), d = s.d * (0.5 + 0.12 * k);
      const cx = tcx + (s.wx - tcx) * k, cy = tcy + (s.wy - tcy) * k;
      return G(cx + (u - 0.5) * 2 * w, cy + (v - 0.5) * 2 * d, hb + (Hc - hb) * (1 - k));
    };
    const pts = [];
    for (const k of [0, 1]) for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) pts.push(corner(u, v, k));
    if (pts.some((q) => q.z != null && q.z <= 1)) continue;
    const top = G(tcx, tcy, Hc), bot = G(s.wx, s.wy, hb);
    const br = (0.85 + 0.15 * Math.sin(time * 0.35 + s.seed)) * fade * (s.under ? 0.6 : map.light?.k ?? 1);   // 地下の格子からの光は、細く淡く
    g.save();
    g.globalCompositeOperation = 'screen';
    if (s.under) {
      // 地下：床（水面）の光だまりは、ここで（地下の床は、床の絵に描かないので）。格子の影の縞も
      const N = 20;
      const rx = s.w * 0.75, ry = s.d * 0.75;
      g.beginPath();
      for (let j = 0; j <= N; j++) { const a = (j / N) * Math.PI * 2; const q = G(s.wx + Math.cos(a) * rx, s.wy + Math.sin(a) * ry, hb); if (j) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }
      g.closePath();
      const pg = g.createRadialGradient(bot.x, bot.y, 0, bot.x, bot.y, rx * bot.s * 1.1);
      pg.addColorStop(0, `rgba(${beamOf(map, look, s)},${(0.3 * br).toFixed(3)})`);
      pg.addColorStop(1, `rgba(${beamOf(map, look, s)},0)`);
      g.fillStyle = pg;
      g.fill();
      g.save();
      g.clip();
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = `rgba(10,0,24,${(0.18 * br).toFixed(3)})`;
      for (let j = -2; j <= (look.outdoor ? -3 : 2); j++) {   // 格子の影（草原のほら穴は、根のすき間から差すので格子は無し。2026-12-18）
        const a = G(s.wx + j * rx * 0.36, s.wy - ry, hb), b = G(s.wx + j * rx * 0.36, s.wy + ry, hb);
        const bw = Math.max(1, 2.2 * bot.s);
        g.beginPath(); g.moveTo(a.x - bw, a.y); g.lineTo(a.x + bw, a.y); g.lineTo(b.x + bw, b.y); g.lineTo(b.x - bw, b.y); g.closePath(); g.fill();
      }
      g.restore();
    }
    // 2026-12-24：前は、くっきりした外形を塗った「ガラスの筒」に見えた。ふちのぼけた光の絵を、上の口から床へ、ななめに貼る（広い淡い光 ＋ 中の濃い光 ＋ ゆっくり動く筋）
    const bars = look.shaftBars && !s.under;
    const kind = bars ? 'bars' : 'soft';
    const shaft = (im, u0, u1, a) => {
      if (a <= 0.004) return;
      const tl = corner(u0, 0.5, 0), tr = corner(u1, 0.5, 0), bl = corner(u0, 0.5, 1), br2 = corner(u1, 0.5, 1);
      const m0 = { x: (tl.x + tr.x) / 2, y: (tl.y + tr.y) / 2 }, m1 = { x: (bl.x + br2.x) / 2, y: (bl.y + br2.y) / 2 };
      const wd = ((tr.x - tl.x) + (br2.x - bl.x)) / 2;
      if (gl) {
        glQuad(im, { x: m0.x - wd / 2, y: m0.y }, { x: m0.x + wd / 2, y: m0.y }, { x: m1.x + wd / 2, y: m1.y }, { x: m1.x - wd / 2, y: m1.y }, 0, 0, BEAM_W, BEAM_H, [1, 1, 1, Math.min(1, a)], 'light');
        return;
      }
      g.save();
      g.globalAlpha = Math.min(1, a);
      g.imageSmoothingEnabled = true;
      g.transform(wd / BEAM_W, 0, (m1.x - m0.x) / BEAM_H, (m1.y - m0.y) / BEAM_H, m0.x - wd / 2, m0.y);
      g.drawImage(im, 0, 0);
      g.restore();
    };
    const glow = (x, y1, R, col, a) => {
      if (gl) { glQuad(glowArt(col), { x: x - R, y: y1 - R }, { x: x + R, y: y1 - R }, { x: x + R, y: y1 + R }, { x: x - R, y: y1 + R }, 0, 0, 128, 128, [1, 1, 1, a], 'light'); return; }
      const rg = g.createRadialGradient(x, y1, 0, x, y1, R);
      rg.addColorStop(0, `rgba(${col},${a.toFixed(3)})`);
      rg.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = rg;
      g.fillRect(x - R, y1 - R, R * 2, R * 2);
    };
    const bc = beamOf(map, look, s);
    const v = Math.floor(s.seed) % 3;
    shaft(beamArt('soft', v, bc), -0.65, 1.65, 0.3 * br);
    shaft(beamArt(kind, v, bc), -0.12, 1.12, 0.62 * br);
    if (!bars) for (let k = 0; k < 2; k++) { const c0 = 0.5 + 0.34 * Math.sin(time * (0.11 + 0.05 * k) + k * 2.6 + s.seed); shaft(beamArt('soft', (v + k + 1) % 3, '255,244,248'), c0 - 0.14, c0 + 0.14, (0.16 + 0.07 * Math.sin(time * (0.4 + 0.2 * k) + s.seed)) * br); }
    // 湯気の中の光（霧の浴場）：光の中を、やわらかい湯気のかたまりが、ゆっくり上る
    if (look.mist && !s.under) {
      for (let k = 0; k < 9; k++) {
        const per = 6 + 4 * tileHash(k, s.tx, 9621);
        const kk = 1 - ((time + tileHash(k, 1, 9622) * per) % per) / per;   // 下から上へ
        const c0 = corner(0.2 + 0.6 * tileHash(k, s.ty, 9623) + 0.08 * Math.sin(time * 0.4 + k), 0.3 + 0.4 * tileHash(s.ty, k, 9624), kk);
        const R = (14 + 12 * tileHash(k, 5, 9625)) * c0.s;
        const al = 0.12 * Math.sin(kk * Math.PI) * br;
        if (al <= 0.01) continue;
        glow(c0.x, c0.y, R, '255,240,248', al);
      }
    }
    // 舞うほこり（光の中だけ、ゆっくり漂う）
    for (let k = 0; k < (look.dust ?? 22); k++) {
      const u = tileHash(k, s.tx, 9611), v = tileHash(s.ty, k, 9612);
      const sp = 0.012 + 0.02 * tileHash(k, k, 9613);
      const kk = ((tileHash(k, 3, 9614) + time * sp) % 1 + 1) % 1;   // 上から下へ、ゆっくり
      const uu = u + 0.06 * Math.sin(time * 0.5 + k);
      const vv = v + 0.06 * Math.cos(time * 0.43 + k * 1.3);
      const c0 = corner(uu, vv, kk);
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * (0.8 + 0.6 * u) + k));
      const edge = Math.min(1, kk / 0.12, (1 - kk) / 0.12);
      const al = 0.6 * tw * edge * br;
      if (al <= 0.02) continue;
      const r = Math.max(0.8, 1.4 * c0.s);
      const l = c0.x - r / 2, t = c0.y - r / 2;
      if (gl) { glQuad(null, { x: l, y: t }, { x: l + r, y: t }, { x: l + r, y: t + r }, { x: l, y: t + r }, 0, 0, 0, 0, [1, 0.965, 0.988, al], 'light'); continue; }
      g.fillStyle = `rgba(255,246,252,${al.toFixed(3)})`;
      g.fillRect(l, t, r, r);
    }
    // 天井の割れ目（窓）の光
    glow(top.x, top.y, 26 * top.s, '255,246,252', 0.45 * br);
    g.restore();
  }
}
/** 明かりの地図に足す光（床の光だまり・光の柱のなか）。at(wx, wy, h)：画面の点 */
export function shaftLights(map, look, T, xa, xb, ya, yb, at, k, WH, under = false, RH = 30) {
  const out = [];
  if (!look) return out;
  for (const s of shaftsOf(map, look, T)) {
    if (s.under !== Boolean(under) || !inView(s, xa, xb, ya, yb) || !map.explored[s.ty * map.w + s.tx]) continue;
    const vis = map.visible[s.ty * map.w + s.tx] ? 1 : 0.4;
    const hb = s.lv * RH;
    const Hc = s.under ? 0 : WH * 1.08 * (look.shaftTop ?? 1);   // shaftTop：森の梢のすき間（2026-12-18）
    const f = at(s.wx, s.wy, hb);
    const bc = beamOf(map, look, s);
    out.push({ x: f.x, y: f.y, r: s.w * 2.4 * f.s * k, ry: s.d * 2.2 * f.s * k, i: 0.95 * vis, col: bc, glow: 0.12 * vis });
    out.push({ x: f.x, y: f.y - T * 0.3 * f.s * k, r: T * 4.2 * f.s * k, ry: T * 2.4 * f.s * k, i: 0.26 * vis, col: bc, glow: 0.03 * vis });   // 2026-12-24：まわりへの照り返し
    for (const t of [0.25, 0.5, 0.75]) {   // 光の柱のなか（柱そのものが、闇に沈まないように）
      const m = at(s.wx + s.lean.x * t, s.wy + s.lean.y * t, hb + (Hc - hb) * t);
      out.push({ x: m.x, y: m.y, r: s.w * 1.3 * m.s * k, i: 0.5 * vis, col: bc, glow: 0 });
    }
  }
  return out;
}
