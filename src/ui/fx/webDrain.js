// File: src/ui/fx/webDrain.js
// 戦闘の演出（ui/battleFx.js）：勇者のウェブのノードを、女の子に吸われる（2026-12-31）
//   落差を見せる：主人公の側は、小さな網が色を失って、ぷつぷつ切れて落ちるだけ（webCrest）。
//   女の子の側は、奪った宝石が光の帯を引いて飛び（webGem）、うしろに大きなばら窓が開き（webBloom）、宝石がその冠に収まって、最後は、窓ごと体の中へ吸いこまれる。
//   続けて吸うと、同じ窓が、段を重ねて大きくなる（負けの場面では、拍ごとに 1 段ずつ、満開へ）。体のうしろの層に描く（顔・体を隠さない）
import { seeded } from '../../core/util.js';
import { slimHeart } from '../drawKit.js';
import { FONT } from '../fonts.js';
import { gpuCache } from '../gpuReset.js';

/** 時刻（秒。すべて、吸われた瞬間から） */
export const WEB_DRAIN = { pull: 0.3, snap: 0.42, fly: 0.62, open: 0.72, land: 1.04, hold: 1.7, fold: 0.46, crest: 1.7 };
const R0 = 128;          // ばら窓の半径（1 段）
const STEP = 0.07;       // 1 段ごとに、大きくなる割合
const MAX_LEVEL = 6;
const MAX_GEMS = 12;     // 冠に並ぶ宝石
const SPOKES = 16;
const BANNER_Y = 86;     // 名前の帯：足もとのすぐ下（窓に合わせて下げると、画面の左下の文字・敗北の場面のせりふの箱に、重なる）
const GOLD = '#ffd77a';
const TAU = Math.PI * 2;
const clamp = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => { const k = clamp(t); return k * k * (3 - 2 * k); };
const outBack = (t) => { const k = clamp(t) - 1; return 1 + 2.2 * k * k * k + 1.2 * k * k; };

export function levelRadius(level) {
  return R0 * (1 + STEP * (Math.min(MAX_LEVEL, level) - 1));
}
/** 冠に収まる場所（ばら窓の中心から）。真ん中の上から、左右へ交互に */
export function gemSeat(i, r) {
  const k = i % MAX_GEMS;
  const side = k % 2 ? 1 : -1;
  const a = -Math.PI / 2 + side * Math.ceil(k / 2) * (TAU / SPOKES);
  return { x: Math.cos(a) * r * 0.93, y: Math.sin(a) * r * 0.93 };
}

/** いま見せている一打（宝石が冠に着いたもの。続けて吸われると、次々に着く） */
const hitNow = (it) => { let h = null; for (const q of it.hits) if (q.at <= it.age) h = q; return h; };

/** 毎コマ（ui/battleFx.js の update）：一打ごとに、窓がふわっと大きくなる・次の子のうしろへ、すべって移る */
function glide(it, dt) {
  const h = hitNow(it);
  if (h) it.r += (levelRadius(h.level) - it.r) * (1 - Math.exp(-7 * dt));
  const m = it.move;
  if (!m) return;
  const k = smooth((it.age - m.at) / 0.42);
  it.x = m.x + (m.to.x - m.x) * k;
  it.y = m.y + (m.to.y - m.y) * k;
  it.tone = k;
  if (k >= 1) { it.move = null; it.prev = null; }
}

/** 吸われた：主人公の網・飛んでいく宝石・女の子のうしろのばら窓。e は battle/combatWebDrain.js の webDrainFx */
export function webDrainItems(e, fx) {
  const nodes = e.nodes.slice(0, MAX_GEMS);
  const away = e.from.x >= e.to.x ? 1 : -1;   // 女の子と反対の側に、主人公の網
  const crest = { x: e.from.x + away * 58, y: e.from.y - 8 };
  const live = fx.items.find((it) => it.kind === 'webBloom' && it.age < it.end);   // 窓は、いつも 1 つ。ほかの子が吸ったら、その子のうしろへ移って、段だけ重なる
  const level = (e.level = Math.min(MAX_LEVEL, Math.max(e.n ?? 1, (live?.level ?? 0) + 1)));
  const gems0 = live?.gems.length ?? 0;
  const out = [];
  for (const it of fx.items) if (it.kind === 'webCrest') it.life = Math.min(it.life, it.age + 0.35);   // 前の網は、早めに消す（名前が重ならないように）
  if (!e.taken) out.push({ kind: 'webCrest', x: crest.x, y: crest.y, color: nodes[0]?.color ?? GOLD, label: e.label, left: e.left ?? 1, seed: e.seed ?? 1, age: 0, life: WEB_DRAIN.crest });
  const land = e.taken ? 0.4 : WEB_DRAIN.land;
  if (live) {
    live.level = level;
    live.hits.push({ at: live.age + land, level, title: e.title });
    if (live.key !== e.key || Math.hypot(live.x - e.to.x, live.y - e.to.y) > 2) {
      live.key = e.key;
      live.move = { x: live.x, y: live.y, to: { ...e.to }, at: live.age + land - 0.46 };
      if (live.color !== e.color) { live.prev = live.color; live.color = e.color; }
    }
    live.end = live.age + land + WEB_DRAIN.hold;
    live.life = live.end + WEB_DRAIN.fold;
    live.done = live.done || Boolean(e.done);
    live.gems.push(...nodes.map((n, i) => ({ color: n.color, at: live.age + land + i * 0.05 })));
    live.gems = live.gems.slice(-MAX_GEMS);
  } else {
    const at = land - (WEB_DRAIN.land - WEB_DRAIN.open);
    out.push({
      kind: 'webBloom', key: e.key, x: e.to.x, y: e.to.y, step: glide, color: e.color, level, r: levelRadius(level), at, done: Boolean(e.done), hits: [{ at: land, level, title: e.title }],
      gems: nodes.map((n, i) => ({ color: n.color, at: land + i * 0.05 })), age: 0, end: land + WEB_DRAIN.hold, life: land + WEB_DRAIN.hold + WEB_DRAIN.fold
    });
  }
  const r = levelRadius(level);
  if (!e.taken) nodes.forEach((n, i) => {
    const s = gemSeat(gems0 + i, r);
    out.push({ kind: 'webGem', x: e.to.x, y: e.to.y, from: crest, seat: s, color: n.color, trail: e.color, seed: i, start: WEB_DRAIN.pull + i * 0.05, age: 0, life: WEB_DRAIN.land + i * 0.05 + 0.25 });
  });
  return out;
}

/** 開いているばら窓の、画面での場所と大きさ（敗北の暗がりを、そこだけ明るく残す。ui/screen/blackout.js） */
export function webDrainSpot(fx) {
  const it = fx.items.find((q) => q.kind === 'webBloom' && q.age > q.at && q.age < q.life);
  if (!it) return null;
  const p = fx.toScreen(it.x, it.y);
  const k = Math.min(1, (it.age - it.at) / 0.4, (it.life - it.age) / WEB_DRAIN.fold);
  return { x: p.x, y: p.y, r: it.r * fx.scaleAt(it.x, it.y) * 2, k: Math.max(0, k) * 0.9 };
}

// ---- 作り置きの絵 ----
const cache = gpuCache(new Map());
function canvas(size) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}
const SIZE = 720;        // 絵の一辺（ばら窓の半径 300）
const PR = 300;

/** ばら窓（光の筋・ハートの花びら・くもの巣・真珠）。色ごとに 1 枚 */
function roseImage(color) {
  if (cache.has(color)) return cache.get(color);
  const c = canvas(SIZE);
  const g = c?.getContext('2d');
  if (!g) return null;
  g.translate(SIZE / 2, SIZE / 2);
  // 花びら：外の 8 枚（ハート）と、あいだの 8 枚（しずく）
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate((i / 8) * TAU + TAU / 16);
    const drop = g.createLinearGradient(0, -PR * 0.95, 0, -PR * 0.2);
    drop.addColorStop(0, 'rgba(255,236,246,0.75)');
    drop.addColorStop(1, `${color}22`);
    g.fillStyle = drop;
    g.beginPath();
    g.moveTo(0, -PR * 0.97);
    g.bezierCurveTo(PR * 0.16, -PR * 0.74, PR * 0.13, -PR * 0.42, 0, -PR * 0.24);
    g.bezierCurveTo(-PR * 0.13, -PR * 0.42, -PR * 0.16, -PR * 0.74, 0, -PR * 0.97);
    g.fill();
    g.strokeStyle = 'rgba(255,233,190,0.75)';
    g.lineWidth = 2.5;
    g.stroke();
    g.restore();
  }
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate((i / 8) * TAU);
    g.translate(0, -PR * 0.63);
    g.rotate(Math.PI);
    const p = g.createRadialGradient(0, -PR * 0.05, 4, 0, 0, PR * 0.36);
    p.addColorStop(0, 'rgba(255,246,251,0.92)');
    p.addColorStop(0.45, `${color}c8`);
    p.addColorStop(1, `${color}55`);
    g.fillStyle = p;
    slimHeart(g, 0, 0, PR * 0.27);
    g.strokeStyle = GOLD;
    g.lineWidth = 4;
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.8)';
    g.lineWidth = 1.4;
    g.stroke();
    g.restore();
  }
  // くもの巣：縦糸 16 本と、内へたるむ横糸 4 本
  g.lineCap = 'round';
  for (const [w, col] of [[5, `${color}66`], [1.8, 'rgba(255,248,226,0.95)']]) {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    for (let i = 0; i < SPOKES; i++) {
      const a = (i / SPOKES) * TAU;
      g.moveTo(Math.cos(a) * PR * 0.1, Math.sin(a) * PR * 0.1);
      g.lineTo(Math.cos(a) * PR * 0.93, Math.sin(a) * PR * 0.93);
    }
    for (const rr of [0.26, 0.46, 0.7, 0.93]) for (let i = 0; i < SPOKES; i++) {
      const a = (i / SPOKES) * TAU;
      const b = ((i + 1) / SPOKES) * TAU;
      const m = (a + b) / 2;
      g.moveTo(Math.cos(a) * PR * rr, Math.sin(a) * PR * rr);
      g.quadraticCurveTo(Math.cos(m) * PR * rr * 0.9, Math.sin(m) * PR * rr * 0.9, Math.cos(b) * PR * rr, Math.sin(b) * PR * rr);
    }
    g.stroke();
  }
  // 真珠
  for (let i = 0; i < SPOKES; i++) {
    const a = (i / SPOKES) * TAU;
    const x = Math.cos(a) * PR * 0.93;
    const y = Math.sin(a) * PR * 0.93;
    const q = g.createRadialGradient(x - 3, y - 3, 1, x, y, 11);
    q.addColorStop(0, '#ffffff');
    q.addColorStop(0.5, '#ffe9bf');
    q.addColorStop(1, 'rgba(255,190,110,0)');
    g.fillStyle = q;
    g.beginPath();
    g.arc(x, y, 11, 0, TAU);
    g.fill();
  }
  cache.set(color, c);
  if (cache.size > 24) cache.delete(cache.keys().next().value);
  return c;
}

/** 光の筋（ゆっくり、逆に回す） */
function raysImage(color) {
  const key = `rays${color}`;
  if (cache.has(key)) return cache.get(key);
  const c = canvas(SIZE);
  const g = c?.getContext('2d');
  if (!g) return null;
  g.translate(SIZE / 2, SIZE / 2);
  for (let i = 0; i < 24; i++) {
    const long = i % 3 === 0;
    const L = (SIZE / 2) * (long ? 1 : 0.82);
    const gr = g.createLinearGradient(0, 0, 0, -L);
    gr.addColorStop(0, `${i % 2 ? color : GOLD}00`);
    gr.addColorStop(0.35, `${i % 2 ? color : GOLD}${long ? 'aa' : '66'}`);
    gr.addColorStop(1, `${i % 2 ? color : GOLD}00`);
    g.save();
    g.rotate((i / 24) * TAU);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(-3, 0);
    g.lineTo(-L * (long ? 0.055 : 0.035), -L);
    g.lineTo(L * (long ? 0.055 : 0.035), -L);
    g.lineTo(3, 0);
    g.fill();
    g.restore();
  }
  cache.set(key, c);
  return c;
}

/** 宝石（奪ったノード） */
export function drawGem(g, x, y, r, color, shine = 0) {
  g.save();
  g.translate(x, y);
  const glow = g.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 2.6);
  glow.addColorStop(0, `${color}aa`);
  glow.addColorStop(1, `${color}00`);
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = glow;
  g.beginPath();
  g.arc(0, 0, r * 2.6, 0, TAU);
  g.fill();
  g.globalCompositeOperation = 'source-over';
  const cut = (k) => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + TAU / 16; g.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k); } g.closePath(); };
  const body = g.createLinearGradient(0, -r, 0, r);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.4, color);
  body.addColorStop(1, '#5a1440');
  cut(1);
  g.fillStyle = body;
  g.fill();
  g.strokeStyle = GOLD;
  g.lineWidth = Math.max(1.2, r * 0.2);
  g.stroke();
  cut(0.52);
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.fill();
  if (shine > 0.02) {   // 十字の光（ゆっくり大きくなって、しぼむ）
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha *= shine;
    g.fillStyle = '#fff6df';
    const L = r * 3.4;
    g.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU - Math.PI / 2; const d = i % 2 ? r * 0.35 : L; g.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
    g.closePath();
    g.fill();
  }
  g.restore();
}

/** 女の子のうしろの、ばら窓 */
export function drawWebBloom(g, it) {
  const t = it.age - it.at;
  if (t <= 0) return;
  const fold = clamp((it.age - it.end) / (it.life - it.end));
  const open = outBack(t / 0.5);
  const hit = hitNow(it);
  const r = it.r * Math.max(0.02, open) * (1 - 0.9 * smooth(fold));
  const a = Math.min(1, t / 0.3) * (1 - 0.55 * fold);
  const beat = hit ? Math.max(0, 1 - (it.age - hit.at) / 0.45) : 0;   // 着いた瞬間に、ふくらむ
  g.save();
  g.translate(it.x, it.y);
  // 地：深い紅の、やわらかい影（明るい床の上でも、光が沈まない）
  const back = g.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 1.12);
  back.addColorStop(0, 'rgba(74, 6, 48, 0.62)');
  back.addColorStop(0.7, 'rgba(92, 10, 62, 0.42)');
  back.addColorStop(1, 'rgba(92, 10, 62, 0)');
  g.globalAlpha = a;
  g.fillStyle = back;
  g.beginPath();
  g.arc(0, 0, r * 1.12, 0, TAU);
  g.fill();
  g.globalCompositeOperation = 'lighter';
  const halo = g.createRadialGradient(0, 0, 0, 0, 0, r * 1.3);
  halo.addColorStop(0, `${it.color}${it.done ? '99' : '66'}`);
  halo.addColorStop(1, `${it.color}00`);
  g.fillStyle = halo;
  g.beginPath();
  g.arc(0, 0, r * 1.3, 0, TAU);
  g.fill();
  const put = (img, rot, k, alpha) => {
    if (!img) return;
    const s = (SIZE * r * k) / PR;
    g.save();
    g.globalAlpha = a * alpha;
    g.rotate(rot);
    g.drawImage(img, -s / 2, -s / 2, s, s);
    g.restore();
  };
  const rays = raysImage(it.color);
  put(rays, -it.age * 0.16, 1.16 + 0.05 * it.level, 0.75);
  if (it.level >= 3) put(rays, it.age * 0.11 + 0.4, 1.3 + 0.05 * it.level, 0.55);
  g.globalCompositeOperation = 'source-over';
  const rose = roseImage(it.color);
  if (it.level >= 4) put(rose, -it.age * 0.05 + TAU / 32, 1.16, 0.5);   // 段が上がると、外にもう 1 枚
  const tone = it.prev ? it.tone ?? 0 : 1;   // 移っているあいだは、前の子の色から、次の子の色へ
  if (tone < 1) put(roseImage(it.prev), 0, 1, 0.95 * (1 - tone));
  put(rose, 0, 1 + 0.04 * beat, 0.95 * tone);
  // 冠に収まった宝石
  g.globalAlpha = a;
  it.gems.forEach((gem, i) => {
    const u = it.age - gem.at;
    if (u < 0) return;
    const s = gemSeat(i, r);
    drawGem(g, s.x, s.y, (i ? 7 : 10) * (r / R0) * (1 + 0.5 * Math.max(0, 1 - u / 0.3)), gem.color, Math.max(0, Math.sin(clamp(u / 0.7) * Math.PI)));
  });
  if (hit?.title && fold < 0.5) drawBanner(g, BANNER_Y, hit.title, it.age - hit.at, it.color, a * (1 - fold * 2));
  // 吸いこむ：窓が縮むあいだ、体の真ん中へ光が集まる
  if (fold > 0) {
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = Math.sin(fold * Math.PI) * 0.9;
    const core = g.createRadialGradient(0, 0, 0, 0, 0, R0 * 0.7);
    core.addColorStop(0, '#fff4fb');
    core.addColorStop(0.35, it.color);
    core.addColorStop(1, `${it.color}00`);
    g.fillStyle = core;
    g.beginPath();
    g.arc(0, 0, R0 * 0.7, 0, TAU);
    g.fill();
  }
  g.restore();
}

/** 足もとの帯：奪った力の名前。金の文字・ワイン色のリボン・左右に折れた端。名前が替わると、ふわっと開き直す */
function drawBanner(g, y, text, t, color, alpha) {
  const open = 1 - Math.pow(1 - clamp(t / 0.32), 3);
  if (open <= 0 || alpha <= 0) return;
  g.save();
  g.translate(0, y);
  g.globalAlpha = alpha * Math.min(1, t / 0.12);
  g.font = `24px ${FONT.strong}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const w = (g.measureText(text).width / 2 + 24) * (0.35 + 0.65 * open);
  const h = 18;
  // 折れた端（うしろ）
  g.fillStyle = '#4c0a2e';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * (w - 12), -h + 9);
    g.lineTo(s * (w + 26 * open), -h + 9);
    g.lineTo(s * (w + 14 * open), 9);
    g.lineTo(s * (w + 26 * open), h + 9);
    g.lineTo(s * (w - 12), h + 9);
    g.closePath();
    g.fill();
  }
  const cloth = g.createLinearGradient(0, -h, 0, h);
  cloth.addColorStop(0, '#c22f74');
  cloth.addColorStop(0.5, '#8e1650');
  cloth.addColorStop(1, '#650c39');
  g.fillStyle = cloth;
  g.strokeStyle = GOLD;
  g.lineWidth = 2.2;
  g.beginPath();
  g.moveTo(-w, -h);
  g.quadraticCurveTo(0, -h - 7, w, -h);
  g.lineTo(w, h);
  g.quadraticCurveTo(0, h - 7, -w, h);
  g.closePath();
  g.fill();
  g.stroke();
  for (const s of [-1, 1]) { g.fillStyle = GOLD; slimHeart(g, s * (w - 11), 0, 8); }
  if (open > 0.6) {
    g.globalAlpha *= clamp((open - 0.6) / 0.4);
    const ty = -3;
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(58, 4, 34, 0.9)';
    g.strokeText(text, 0, ty);
    const gold = g.createLinearGradient(0, -13, 0, 11);
    gold.addColorStop(0, '#fffdf0');
    gold.addColorStop(0.5, '#ffe28f');
    gold.addColorStop(1, '#ffb46e');
    g.fillStyle = gold;
    g.shadowColor = color;
    g.shadowBlur = 12;
    g.fillText(text, 0, ty);
  }
  g.restore();
}

/** 主人公の側：小さな網。宝石を抜かれると、色を失って、糸が 1 本ずつ切れて落ちる */
export function drawWebCrest(g, it) {
  const t = it.age;
  const R = 34;
  const grey = clamp((t - WEB_DRAIN.pull) / 0.35);
  const a = Math.min(1, t / 0.18) * clamp((it.life - t) / 0.5);
  const mix = (p, q) => Math.round(p + (q - p) * grey);
  const col = `rgb(${mix(255, 122)}, ${mix(214, 128)}, ${mix(120, 146)})`;
  g.save();
  g.translate(it.x, it.y);
  g.lineCap = 'round';
  g.strokeStyle = col;
  const N = 8;
  const pt = (i, rr) => { const q = (i / N) * TAU - Math.PI / 2; return { x: Math.cos(q) * R * rr, y: Math.sin(q) * R * rr }; };
  const segs = [];
  for (let i = 0; i < N; i++) {
    segs.push([pt(i, 0.12), pt(i, 1)]);
    for (const rr of [0.4, 0.7, 1]) segs.push([pt(i, rr), pt(i + 1, rr)]);
  }
  segs.forEach(([p, q], k) => {
    const s = WEB_DRAIN.snap + 0.55 * seeded(it.seed, `s${k}`);
    const fall = Math.max(0, t - s);
    g.globalAlpha = a * (fall ? clamp(1 - fall / 0.55) : 1) * 0.95;
    if (g.globalAlpha < 0.02) return;
    const dy = 170 * fall * fall;
    const rot = fall * (seeded(it.seed, `r${k}`) - 0.5) * 3;
    const mx = (p.x + q.x) / 2;
    const my = (p.y + q.y) / 2;
    g.save();
    g.translate(mx, my + dy);
    g.rotate(rot);
    g.lineWidth = 3.6;
    g.strokeStyle = `rgba(20, 16, 34, ${0.55 * (1 - 0.5 * grey)})`;
    g.beginPath();
    g.moveTo(p.x - mx, p.y - my);
    g.lineTo(q.x - mx, q.y - my);
    g.stroke();
    g.lineWidth = 1.8;
    g.strokeStyle = col;
    g.stroke();
    g.restore();
  });
  // 抜かれる前の宝石（ここから飛んでいく）と、抜けたあとの空の台座
  g.globalAlpha = a;
  const seat = pt(0, 1);
  if (t < WEB_DRAIN.pull) drawGem(g, seat.x, seat.y, 6, it.color, 0);
  // 名前：細く、灰色に。しぼんで落ちる
  if (it.label) {
    const sink = Math.max(0, t - WEB_DRAIN.snap);
    g.globalAlpha = a * (1 - 0.35 * grey);
    g.font = '600 15px "Noto Sans JP", "Yu Gothic UI", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(18, 14, 30, 0.8)';
    const y = R + 16 + 16 * sink;
    g.strokeText(it.label, 0, y);
    g.fillStyle = `rgb(${mix(255, 168)}, ${mix(236, 172)}, ${mix(190, 190)})`;
    g.fillText(it.label, 0, y);
  }
  g.restore();
}

/** 飛んでいく宝石：主人公の網 → 弧を描いて、ばら窓の冠へ。飛ぶほど大きく、光の帯とハートを引く */
export function drawWebGem(g, it) {
  const t = it.age - it.start;
  if (t < 0) return;
  const flight = it.life - 0.25 - it.start;
  const to = { x: it.x + it.seat.x, y: it.y + it.seat.y };
  const from = { x: it.from.x, y: it.from.y - 34 };
  const lift = 70 + 16 * (it.seed % 4);
  const c1 = { x: from.x + (from.x - to.x) * 0.12, y: from.y - lift };
  const c2 = { x: to.x + (from.x - to.x) * 0.3, y: to.y - lift * 0.7 };
  const at = (u) => {
    const v = 1 - u;
    return { x: v * v * v * from.x + 3 * v * v * u * c1.x + 3 * v * u * u * c2.x + u * u * u * to.x, y: v * v * v * from.y + 3 * v * v * u * c1.y + 3 * v * u * u * c2.y + u * u * u * to.y };
  };
  const head = smooth(t / flight);
  const out = clamp((it.age - (it.life - 0.25)) / 0.25);
  g.save();
  // 帯：2 本がよじれる（女の子の色と、金）
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  const tail = Math.max(0, head - 0.5);
  const from2 = tail + (head - tail) * out;
  const n = 16;
  for (const [col, sign, w] of [[it.trail, 1, 9], [GOLD, -1, 6], ['#ffffff', 0, 2.4]]) {
    g.strokeStyle = col;
    for (let i = 0; i < n; i++) {
      const u0 = from2 + (head - from2) * (i / n);
      const u1 = from2 + (head - from2) * ((i + 1) / n);
      if (u1 <= u0) continue;
      const p = at(u0);
      const q = at(u1);
      const k = (i + 1) / n;
      const sw = (u) => Math.sin(u * 22 + it.seed) * 7 * sign * (1 - u * 0.6);
      g.globalAlpha = 0.75 * k * k;
      g.lineWidth = w * k * (0.5 + 0.5 * head);
      g.beginPath();
      g.moveTo(p.x, p.y + sw(u0));
      g.lineTo(q.x, q.y + sw(u1));
      g.stroke();
    }
  }
  g.globalCompositeOperation = 'source-over';
  // こぼれるハート
  for (let i = 0; i < 6; i++) {
    const u = 0.12 + i * 0.14;
    if (head < u) continue;
    const since = t - flight * Math.sqrt(u) * 0.8;
    const k = clamp(1 - since / 0.55);
    if (k <= 0) continue;
    const p = at(u);
    g.globalAlpha = k * 0.95;
    g.fillStyle = i % 2 ? '#fff0f8' : it.trail;
    slimHeart(g, p.x + (seeded(it.seed, `x${i}`) - 0.5) * 16, p.y + 26 * (1 - k), 5 + 3 * seeded(it.seed, `h${i}`));
  }
  if (out < 1) {
    const p = at(head);
    g.globalAlpha = 1 - out;
    drawGem(g, p.x, p.y, 5 + 7 * head, it.color, 0.35 + 0.5 * head);
  }
  g.restore();
}
