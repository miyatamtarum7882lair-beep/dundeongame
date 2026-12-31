// File: src/ui/east/grove.js
// 竹の林と、杉の林（2026-12-31。竹林の小道・縁日の参道の壁）
//   面：壁の高さ（236）ぶんの 1 枚。奥のうす暗い幹 → 中の幹 → 手前の太い幹・葉のかたまり・足もとの熊笹か竹の垣（杉は、石の玉垣）。面ごとに 6 通り
//   上：葉の海（真上から）。その上に、立てた葉のかたまりと、背の高い穂（groveRow）。箱の角が、葉でかくれる
//   足もとに中のつまった垣と笹を置くのは、入れそうに見せないため（docs/map-look.md）
import { artCache } from '../drawKit.js';
import { hash } from '../cellHash.js';
import { glFx, glQuad, glSceneActive } from '../glScene.js';
import { domainCovers } from '../domain/cover.js';
import { groveAt, seenK, WOODS } from './woods.js';

const art = artCache(2), W = 64, H = 236, TAU = Math.PI * 2;
const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const vfade = (g, x, y, w, h, a, b) => { const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(x, y, w, h); };
const R = (seed) => { let k = 0; return () => hash(seed, (k += 1), 1201); };

// ---------------------------------------------------------------- 竹
const TONE = { back: ['#17342a', '#28513c', '#356b49', '#12281f'], mid: ['#27542f', '#46833f', '#6cae57', '#1f4225'], front: ['#35652f', '#6ea648', '#b6df7c', '#2b4f25'] };
/** 幹 1 本：丸みの光・節（ふし）と、節の下の白い粉 */
function culm(g, x, w, y0, y1, tone, step, off) {
  const [edge, body, light, knot] = TONE[tone], q = g.createLinearGradient(x, 0, x + w, 0);
  q.addColorStop(0, edge); q.addColorStop(0.3, light); q.addColorStop(0.58, body); q.addColorStop(1, edge);
  g.fillStyle = q; g.fillRect(x, y0, w, y1 - y0);
  for (let y = y1 - off; y > y0 + 4; y -= step) { box(g, knot, x - w * 0.06, y, w * 1.12, Math.max(1.2, w * 0.16)); box(g, 'rgba(238,255,214,0.5)', x, y - Math.max(1, w * 0.13), w * 0.9, Math.max(0.8, w * 0.1)); if (tone !== 'back') vfade(g, x + w * 0.1, y + w * 0.16, w * 0.7, 6, 'rgba(236,246,226,0.34)', 'rgba(236,246,226,0)'); }
}
/** 笹の葉 1 枚（先の細い形。a：向き） */
function blade(g, x, y, len, wide, a, col) { const c = Math.cos(a), s = Math.sin(a), nx = -s * wide, ny = c * wide; g.fillStyle = col; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + c * len * 0.4 + nx, y + s * len * 0.4 + ny, x + c * len, y + s * len); g.quadraticCurveTo(x + c * len * 0.4 - nx, y + s * len * 0.4 - ny, x, y); g.fill(); }
/** 葉の房：1 つの枝先から、下へ垂れる 5〜8 枚 */
function spray(g, rnd, x, y, k, cols, n = 7) { for (let i = 0; i < n; i++) blade(g, x + (rnd() - 0.5) * 5 * k, y + (rnd() - 0.5) * 3 * k, (11 + 8 * rnd()) * k, (1.5 + rnd()) * k, Math.PI * (0.1 + 0.8 * ((i + rnd()) / n)), cols[Math.floor(rnd() * cols.length)]); }
const LEAF = { dark: ['#1d4430', '#255238', '#2c5f3c'], mid: ['#35733f', '#458647', '#5a9c4c'], light: ['#7dbb5c', '#9fd273', '#c9ec9c'] };

/** 足もとの垣：割り竹を黒い縄で結んだ、四つ目垣（高さ 54） */
function lattice(g) {
  for (const x of [5, 21, 37, 53]) { const q = g.createLinearGradient(x, 0, x + 6, 0); q.addColorStop(0, '#7d7038'); q.addColorStop(0.4, '#dccb84'); q.addColorStop(1, '#6d6030'); g.fillStyle = q; g.fillRect(x, H - 54, 6, 54); box(g, '#5e5228', x, H - 55, 6, 2); box(g, 'rgba(70,58,24,0.6)', x, H - 30, 6, 1.4); }
  for (const y of [H - 46, H - 30, H - 14]) { box(g, 'rgba(8,18,12,0.45)', 0, y + 5, W, 2.4); const q = g.createLinearGradient(0, y, 0, y + 5.4); q.addColorStop(0, '#e6d794'); q.addColorStop(1, '#8a7c40'); g.fillStyle = q; g.fillRect(0, y, W, 5.4); for (const x of [6.4, 22.4, 38.4, 54.4]) { box(g, '#241c16', x, y - 1, 3.2, 7.6); } }
}
/** 足もとの熊笹：ふちの白い、広い葉 */
function sasa(g, rnd) {
  vfade(g, 0, H - 46, W, 46, 'rgba(10,28,18,0)', 'rgba(10,28,18,0.85)');
  for (let i = 0; i < 26; i++) { const x = rnd() * W, y = H - 2 - rnd() * 24, a = -Math.PI * (0.12 + 0.76 * rnd()), l = 13 + 11 * rnd(), k = y > H - 14; blade(g, x, y, l, 4.4, a, k ? '#b9cf9a' : '#6f9a62'); blade(g, x, y, l * 0.94, 3.1, a, k ? (i % 2 ? '#3f7a44' : '#4d8c4c') : '#2b5a38'); }
}
const bambooArt = (v, side) => art(`grvBam:${v}:${side ? 1 : 0}`, W, H, (g) => {
  const rnd = R(v * 17 + (side ? 90 : 3));
  const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#20483a'); q.addColorStop(0.4, '#1b3d33'); q.addColorStop(0.75, '#142c25'); q.addColorStop(1, '#0c1b16'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 4; i++) { const x = rnd() * W, y = 50 + rnd() * 90, r = 16 + 12 * rnd(), m = g.createRadialGradient(x, y, 0, x, y, r); m.addColorStop(0, 'rgba(158,216,206,0.3)'); m.addColorStop(1, 'rgba(158,216,206,0)'); g.fillStyle = m; g.fillRect(x - r, y - r, r * 2, r * 2); }   // 奥にもれる月明かり
  for (let i = 0; i < 9; i++) culm(g, (i + 0.15 + 0.6 * rnd()) * (W / 9), 2.6 + 1.5 * rnd(), 0, H - 8, 'back', 17 + 8 * rnd(), 8 + 14 * rnd());
  vfade(g, 0, 110, W, H - 110, 'rgba(8,22,18,0)', 'rgba(8,22,18,0.5)');
  for (let i = 0; i < 5; i++) spray(g, rnd, rnd() * W, 6 + rnd() * 110, 0.8, LEAF.dark, 6);
  for (let i = 0; i < 5; i++) culm(g, (i + 0.1 + 0.5 * rnd()) * (W / 5), 5 + 1.8 * rnd(), 0, H - 4, 'mid', 24 + 8 * rnd(), 10 + 18 * rnd());
  for (let i = 0; i < 6; i++) spray(g, rnd, rnd() * W, 4 + rnd() * 84, 0.95, LEAF.mid, 7);
  const n = v % 3 === 0 ? 3 : 2;
  for (let i = 0; i < n; i++) culm(g, 4 + (i + 0.55 * rnd()) * ((W - 12) / n), 8.4 + 2.4 * rnd(), 0, H, 'front', 34 + 8 * rnd(), 14 + 22 * rnd());
  for (let i = 0; i < 7; i++) spray(g, rnd, rnd() * W, 2 + rnd() * 52, 1.1, i % 3 ? LEAF.mid : LEAF.light, 7);
  vfade(g, 0, 0, W, 24, 'rgba(206,236,170,0.22)', 'rgba(206,236,170,0)');
  if (v % 2) { vfade(g, 0, H - 70, W, 70, 'rgba(8,22,16,0)', 'rgba(8,22,16,0.62)'); lattice(g); } else sasa(g, rnd);
  vfade(g, 0, H - 9, W, 9, 'rgba(4,10,8,0)', 'rgba(4,10,8,0.6)');
  if (side) lift(g, '#1e3226');
});

// ---------------------------------------------------------------- 杉
/** 太い幹：赤茶の皮の、縦のひび */
function trunk(g, rnd, x, w, tone) {
  const [a, b, c] = tone, q = g.createLinearGradient(x, 0, x + w, 0); q.addColorStop(0, a); q.addColorStop(0.34, c); q.addColorStop(0.62, b); q.addColorStop(1, a); g.fillStyle = q; g.fillRect(x, 0, w, H);
  for (let i = 0; i < w * 1.1; i++) { const u = x + rnd() * w, y = rnd() * H, l = 16 + 34 * rnd(); g.strokeStyle = i % 3 ? 'rgba(30,14,10,0.42)' : 'rgba(255,214,176,0.2)'; g.lineWidth = 0.8 + rnd(); g.beginPath(); g.moveTo(u, y); g.quadraticCurveTo(u + (rnd() - 0.5) * 3, y + l / 2, u + (rnd() - 0.5) * 2, y + l); g.stroke(); }
}
/** 杉の葉：ふさふさと垂れる枝 */
function frond(g, rnd, x, y, r, cols) { for (let i = 0; i < 15; i++) { const a = Math.PI * (0.06 + 0.88 * rnd()), l = r * (0.55 + 0.55 * rnd()); g.strokeStyle = cols[Math.floor(rnd() * cols.length)]; g.lineWidth = 2 + 1.6 * rnd(); g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.7, y + Math.sin(a) * l * 0.25, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } }
const FIR = { dark: ['#1d3e37', '#24493e', '#2c5546'], mid: ['#376a50', '#437c5a', '#528c62'], light: ['#6ba26c', '#8cbc7a', '#aad08e'] };
/** 石の玉垣（高さ 52）：角の柱と、横の石 */
function stoneFence(g) {
  for (const y of [H - 42, H - 16]) { box(g, '#4b4654', 0, y + 7, W, 3); box(g, '#9d96a4', 0, y, W, 8); box(g, 'rgba(255,240,226,0.4)', 0, y, W, 1.6); }
  for (const x of [3, 19, 35, 51]) { const q = g.createLinearGradient(x, 0, x + 10, 0); q.addColorStop(0, '#8d8694'); q.addColorStop(0.35, '#c6bec8'); q.addColorStop(1, '#6e6876'); g.fillStyle = q; g.fillRect(x, H - 52, 10, 52); box(g, '#e2dade', x, H - 52, 10, 2.4); box(g, 'rgba(60,30,40,0.5)', x + 3.4, H - 34, 3, 15); box(g, 'rgba(96,130,84,0.5)', x, H - 8, 10, 4); }
}
const cedarArt = (v, side) => art(`grvCed:${v}:${side ? 1 : 0}`, W, H, (g) => {
  const rnd = R(v * 23 + (side ? 140 : 41));
  const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#24473f'); q.addColorStop(0.5, '#22403a'); q.addColorStop(1, '#2c2622'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 4; i++) trunk(g, rnd, rnd() * (W - 6), 5 + 3 * rnd(), ['#2c2628', '#463833', '#5c4840']);
  vfade(g, 0, 90, W, H - 90, 'rgba(255,150,80,0)', 'rgba(255,150,80,0.2)');   // 奥にもれる、提灯の明かり
  for (let i = 0; i < 5; i++) frond(g, rnd, rnd() * W, rnd() * 100, 24, FIR.dark);
  const x = 8 + rnd() * 20; trunk(g, rnd, x, 21 + 6 * rnd(), ['#54332a', '#8c5c46', '#c08a68']); if (v % 3 === 1) trunk(g, rnd, x < 16 ? 46 : 1, 11, ['#482c25', '#784e3d', '#a47354']);
  for (let i = 0; i < 6; i++) frond(g, rnd, rnd() * W, rnd() * 62, 26, FIR.mid);
  for (let i = 0; i < 4; i++) frond(g, rnd, rnd() * W, rnd() * 30, 22, FIR.light);
  vfade(g, 0, H - 80, W, 80, 'rgba(14,10,12,0)', 'rgba(14,10,12,0.6)');
  if (v % 2) stoneFence(g); else sasa(g, rnd);
  vfade(g, 0, H - 9, W, 9, 'rgba(4,8,8,0)', 'rgba(4,8,8,0.6)');
  lift(g, side ? '#3a302c' : '#1c1816');
});
/** 全体を少し明るく（横の面は、あとで暗くかけられるので、真っ黒に見えないように） */
function lift(g, col) { g.save(); g.globalCompositeOperation = 'screen'; g.fillStyle = col; g.fillRect(0, 0, W, H); g.restore(); }

/** 林の壁の面（ui/cityFaces.js から）。side：0 南・-1 西・1 東 */
export function groveFace(map, x, y, side) {
  const v = side ? Math.floor(hash(x, y, 1204) * 4) : Math.floor(hash(x, y, 1203) * 6);
  const im = (map.terrain === 'festival' ? cedarArt : bambooArt)(v, side !== 0);
  im.whole = true;
  return im;
}

/** 溶けた壁の切り口（ui/view/cutRow.js）：垣の無い、幹の並び */
export const groveCut = (map, x, y) => (map.terrain === 'festival' ? cedarArt : bambooArt)(Math.floor(hash(x, y, 1205) * 3) * 2, false);

// ---------------------------------------------------------------- 真上から
const topArt = (kind, v) => art(`grvTop:${kind}:${v}`, W, W, (g) => {
  const rnd = R(v * 31 + (kind === 'cedar' ? 7 : 77)), cols = kind === 'cedar' ? [FIR.dark, FIR.mid, FIR.light] : [LEAF.dark, LEAF.mid, LEAF.light];
  const LONG = 1.8, D = W / LONG;   // ほとんど真横から見る面なので、奥行きの向きにのばす（画面では、丸い株に見える。のばしすぎると、手前の行で、引っかき傷に見える）
  const cedar = kind === 'cedar', around = (x, y, r, fn) => { for (const ox of [-W, 0, W]) for (const oy of [-D, 0, D]) if (x + ox > -r && x + ox < W + r && y + oy > -r && y + oy < D + r) fn(x + ox, y + oy); };
  const blob = (x, y, r, rgb, a) => around(x, y, r, (X, Y) => { const q = g.createRadialGradient(X - r * 0.2, Y - r * 0.25, r * 0.1, X, Y, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(X - r, Y - r, r * 2, r * 2); });
  box(g, cedar ? '#24473a' : '#2c5a3a', 0, 0, W, W);
  g.save(); g.scale(1, LONG);
  for (let i = 0; i < 3; i++) blob(rnd() * W, rnd() * D, 9 + 5 * rnd(), cedar ? '10,26,24' : '10,32,22', 0.5);
  const tops = Array.from({ length: 7 }, () => [rnd() * W, rnd() * D, 6 + 5 * rnd()]).sort((a, b) => a[1] - b[1]);
  for (const [x, y, r] of tops) {   // 1 つの株：下の影 → 葉のふさ → 光の当たる所
    blob(x + 1.6, y + r * 0.5, r * 1.15, cedar ? '8,22,20' : '8,28,18', 0.5); blob(x, y, r * 1.1, cedar ? '70,122,86' : '88,148,78', 0.9);
    for (let i = 0; i < 20; i++) { const a = rnd() * TAU, d = r * Math.sqrt(rnd()) * 0.9, lit = Math.cos(a + 2.2) * d > r * 0.46 ? 2 : rnd() < 0.3 ? 0 : 1, len = (cedar ? 3.6 : 4.2) + 1.8 * rnd(), set = cols[lit]; around(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.9, 12, (X, Y) => blade(g, X, Y, len, 1.6, a + (hash(i, r, 1207) - 0.5), set[i % set.length])); }
  }
  g.restore();
});
/** 林の上の面（ui/cityFaces.js の cityCap から。箱に、この細かさのまま貼る） */
export const groveCap = (map, x, y) => topArt(map.terrain === 'festival' ? 'cedar' : 'bamboo', Math.floor(hash(x, y, 1206) * 4));
/** 林の上の面 1 マス（ui/east3d.js の drawEastRoof から） */
export function drawGroveRoof(g, T, x, y, unseen, terrain) {
  g.drawImage(topArt(terrain === 'festival' ? 'cedar' : 'bamboo', Math.floor(hash(x, y, 1206) * 4)), x * T, y * T, T, T);
  if (unseen) box(g, 'rgba(4,2,16,0.42)', x * T, y * T, T, T);
}

// ---------------------------------------------------------------- 立てた葉（壁のあと・キャラの前）
const TW = 128, TH = 116;
/** 葉のかたまり（128×116。下のはしが、壁の上のふち） */
const tuft = (v) => art(`grvTuft:${v}`, TW, TH, (g) => {
  const rnd = R(v * 41 + 5);
  for (let i = 0; i < 3; i++) { const x = TW * (0.3 + 0.2 * i) + (rnd() - 0.5) * 12, lean = (rnd() - 0.5) * 26, q = g.createLinearGradient(x - 3, 0, x + 3, 0); q.addColorStop(0, '#35652f'); q.addColorStop(0.4, '#a5d06e'); q.addColorStop(1, '#2f5a2a'); g.strokeStyle = q; g.lineWidth = 4.6 - i; g.beginPath(); g.moveTo(x, TH); g.quadraticCurveTo(x, TH * 0.5, x + lean, 10 + 16 * rnd()); g.stroke(); }
  for (const [set, n, k] of [[LEAF.dark, 15, 1.15], [LEAF.mid, 17, 1.05], [LEAF.light, 8, 0.95]]) for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()); spray(g, rnd, TW / 2 + Math.cos(a) * r * 44, 44 + Math.sin(a) * r * 34 - (set === LEAF.light ? 8 : 0), k, set, 7); }
});
/** 杉のこずえ（112×150。段々にすそのひろがる、とがった形） */
const crown = (v) => art(`grvCrown:${v}`, 112, 150, (g) => {
  const rnd = R(v * 43 + 11), cx = 56;
  box(g, '#3a2620', cx - 3, 40, 6, 110);
  for (const [set, w, dy] of [[FIR.dark, 1, 6], [FIR.mid, 0.84, 0], [FIR.light, 0.55, -4]]) for (let i = 0; i < 9; i++) { const t = i / 8, y = 12 + t * 112 + dy, r = (6 + 44 * t) * w; for (let k = 0; k < 7; k++) { const u = (k / 6) * 2 - 1; frond(g, rnd, cx + u * r * 0.8, y + Math.abs(u) * 7, 9 + 9 * t, set); } }
});
/**
 * 1 行ぶんの、林の葉：手前がひらいた壁は、上のふちから。林の奥は、ところどころ
 *   主人公より手前の行は、画面をふさぐので、消していく。buildingAt：まだ見ていない壁が建っているか（district3d.js を取り込むと、取り込みが輪になるので、もらう）
 */
export function groveRow(map, y, { T, P, camX, camY, xa, xb, AL, hero, time = 0, fogOf, buildingAt }) {
  if (!WOODS.has(map.terrain) || !glSceneActive() || y < -2 || y > map.h + 1) return;
  const near = hero ? Math.max(0, Math.min(1, 1.3 - (y - hero.y))) : 1;
  if (near <= 0.02) return;
  const cedar = map.terrain === 'festival';
  for (let x = xa - 1; x <= xb + 1; x++) {
    if (!groveAt(map, x, y)) continue;
    const k = seenK(map, x, y) || (buildingAt(map, x, y, map.terrain) ? 0.5 : 0);   // まだ見ていない林も、壁が建っていれば
    if (!k || domainCovers(map, x, y)) continue;
    const inside = x >= 0 && y >= 0 && x < map.w && y < map.h, i = y * map.w + x, open = !groveAt(map, x, y + 1), u = hash(x, y, 1210);
    if (!open && u > (cedar ? 0.3 : 0.46)) continue;
    if (inside) AL.fxWall(i, y); else glFx(y, 0, fogOf?.(y) ?? 0);
    const a = (inside ? AL.wallA(i) : 1) * near;
    if (a <= 0.02) continue;
    const v = Math.floor(hash(y, x, 1211) * 4), sway = 2.2 * Math.sin(time * 1.1 + x * 1.7 + y), x0 = x * T - camX, y0 = y * T - camY, c = [k, k, k, a], flip = hash(x, y, 1212) < 0.5;
    const im = cedar && !open ? crown(v) : cedar ? skirt(v) : tuft(v);
    const w = cedar && !open ? 118 : 116 + 16 * u, h = cedar && !open ? 150 + 60 * u : cedar ? 78 : 92 + 26 * u, bot = cedar && !open ? 214 : cedar ? 168 : open ? 186 : 214, Y = y0 + (open ? T - 3 : T * (0.35 + 0.4 * u)), cx = x0 + T / 2 + (hash(x, y, 1213) - 0.5) * 22;
    const [p, q, r, s] = P.front(cx - w / 2, cx + w / 2, Y, bot + h, bot);
    p.x += sway * p.s; q.x += sway * q.s;
    glQuad(im, p, q, r, s, flip ? im.width : 0, 0, flip ? 0 : im.width, im.height, c);
  }
  glFx();
}
/** 杉の、下枝のすそ（128×86） */
const skirt = (v) => art(`grvSkirt:${v}`, 128, 86, (g) => { const rnd = R(v * 47 + 19); for (const [set, n, r] of [[FIR.dark, 16, 24], [FIR.mid, 15, 21], [FIR.light, 7, 17]]) for (let i = 0; i < n; i++) { const u = rnd(); frond(g, rnd, 14 + u * 100, 8 + rnd() * 34 * (1 - Math.abs(u - 0.5)), r, set); } });
