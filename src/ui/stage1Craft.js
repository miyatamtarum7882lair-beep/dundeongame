// File: src/ui/stage1Craft.js
// ステージ 1（桃色の地下迷宮）のマップの作りこみ（2026-12-10）
//   ・根と蔦の帳（DECO.HEDGE）：薄い壁のところどころ。石の楣から垂れる根と蔦。すき間から、奥の床・キャラが少し見える（通れない）
//   ・奈落の裂け目の底（地形ごと）：abyss 桃色に光る奈落／spring 桃色の湯／books 崩れ落ちた本の山／oubliette 地下牢の底（鎖と錠）
//   ・裂け目から昇るもの（行ごと）：火の粉・湯気・舞う頁・赤い燠
//   ・橋の形（地形ごと）：石橋／鉄の渡り廊下／朱塗りの太鼓橋／木の橋
import { TILE, DECO } from '../dungeon/generate.js';
import { levelAt } from '../dungeon/levels.js';
import { tileHash } from './mapRealism.js';
import { glPlates, glQuad, glSceneFlush, glUnder } from './glScene.js';
import { gpuCache } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる
import { canMake } from '../core/util.js';
import { heartPath } from './voidScenery.js';

const SC = 2;
const cache = gpuCache(new Map());
function art(key, w, h, paint, sc = SC) {
  let c = cache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = Math.round(w * sc);
    c.height = Math.round(h * sc);
    const g = c.getContext('2d');
    g.scale(sc, sc);
    paint(g);
    cache.set(key, c);
  }
  return c;
}

/** 橋の形（地形ごと） */
export function stage1SpanStyle(map) {
  const t = map?.terrain;
  return t === 'prison' ? 'iron' : t === 'bath' ? 'lacquer' : t === 'library' ? 'wood' : 'stone';
}

// ---------------- 根と蔦の帳 ----------------
const CH = 176;   // 帳の高さ（ワールドの量。壁と同じ）
function curtainImg(T, v, terrain) {
  return art(`s1curtain:${terrain}:${v}:${T}`, T, CH, (g) => {
    let n = 0;
    const r = () => tileHash(v, n++, 8101);
    // 石の楣（上の横石）と、両はしの柱の名残
    const lintel = terrain === 'prison' ? ['#3c3644', '#5c5468'] : terrain === 'library' ? ['#5a3c26', '#8a6440'] : ['#4a3c62', '#7a68a2'];
    g.fillStyle = lintel[0]; g.fillRect(0, 0, T, 14);
    g.fillStyle = lintel[1]; g.fillRect(0, 0, T, 2.5);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 12, T, 2);
    for (let k = 8; k < T; k += 16) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(k, 2, 1, 10); }
    g.fillStyle = lintel[0]; g.fillRect(0, 0, 4, CH); g.fillRect(T - 4, 0, 4, CH);
    g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, 0, 1, CH);
    // 足もとの低い石の敷居と苔
    g.fillStyle = lintel[0]; g.fillRect(0, CH - 10, T, 10);
    g.fillStyle = lintel[1]; g.fillRect(0, CH - 10, T, 1.5);
    for (let k = 0; k < 10; k++) { g.fillStyle = k % 2 ? '#3a5a3c' : '#2a4a30'; g.beginPath(); g.ellipse(r() * T, CH - 10, 4 + r() * 4, 2.5, 0, Math.PI, 0); g.fill(); }
    // 垂れる根（太く、先が細い）。長さはまちまち：下ほど、すき間が多い
    const strands = 7 + Math.floor(r() * 3);
    for (let s = 0; s < strands; s++) {
      const x0 = 6 + (s + r() * 0.6) * ((T - 12) / strands);
      const len = CH * (0.35 + 0.6 * r());
      const root = r() < 0.45;
      let x = x0;
      const pts = [[x, 12]];
      for (let y = 12; y < len; y += 7) { x += (r() - 0.5) * 3.2; pts.push([x, y]); }
      g.lineCap = 'round';
      for (let k = 1; k < pts.length; k++) {
        const u = k / pts.length;
        g.strokeStyle = root ? (u < 0.5 ? '#4a3226' : '#5e4232') : (u < 0.5 ? '#24402a' : '#2f5a36');
        g.lineWidth = (root ? 3.4 : 1.8) * (1 - u * 0.7);
        g.beginPath(); g.moveTo(pts[k - 1][0], pts[k - 1][1]); g.lineTo(pts[k][0], pts[k][1]); g.stroke();
      }
      if (!root) {   // 蔦の葉と花
        for (let k = 1; k < pts.length; k++) {
          if (r() < 0.55) {
            const [px, py] = pts[k];
            const side = r() < 0.5 ? -1 : 1;
            g.fillStyle = r() < 0.5 ? '#3f7a4a' : '#2f6038';
            g.beginPath(); g.ellipse(px + side * 3.4, py, 3.4, 2, side * 0.6, 0, Math.PI * 2); g.fill();
          }
          if (r() < 0.12) {
            const [px, py] = pts[k];
            for (let p = 0; p < 5; p++) { const a = (p / 5) * Math.PI * 2; g.fillStyle = p % 2 ? '#ffb0d6' : '#ff6fb0'; g.beginPath(); g.arc(px + Math.cos(a) * 1.9, py + Math.sin(a) * 1.9, 1.5, 0, Math.PI * 2); g.fill(); }
            g.fillStyle = '#ffe36b'; g.fillRect(px - 0.6, py - 0.6, 1.2, 1.2);
          }
        }
      } else if (r() < 0.6) {   // 根の先の、桃色に光るつぼみ
        const [px, py] = pts[pts.length - 1];
        g.fillStyle = 'rgba(255,120,190,0.35)'; g.beginPath(); g.arc(px, py + 2, 4, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ff8cc8'; g.beginPath(); g.arc(px, py + 2, 1.8, 0, Math.PI * 2); g.fill();
      }
    }
    // 地形ごとの小物
    if (terrain === 'prison') {   // 錆びた鎖が 2 本
      g.strokeStyle = '#7a7088'; g.lineWidth = 1.2;
      for (const cx of [T * 0.3, T * 0.72]) for (let k = 0; k < 8; k++) { g.beginPath(); g.ellipse(cx, 18 + k * 6, 1.8, 3, 0, 0, Math.PI * 2); g.stroke(); }
    } else if (terrain === 'library') {   // 引っかかった頁
      for (let k = 0; k < 3; k++) { g.save(); g.translate(10 + r() * (T - 20), 40 + r() * 70); g.rotate((r() - 0.5) * 1.2); g.fillStyle = '#d8ccb4'; g.fillRect(-4, -5, 8, 10); g.fillStyle = 'rgba(60,40,40,0.4)'; g.fillRect(-3, -3, 6, 0.6); g.fillRect(-3, -1, 6, 0.6); g.restore(); }
    } else if (terrain === 'bath') {   // しずく
      for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(200,220,255,0.6)'; g.beginPath(); g.ellipse(6 + r() * (T - 12), 20 + r() * 120, 1, 1.8, 0, 0, Math.PI * 2); g.fill(); }
    }
  });
}

/** 根と蔦の帳 1 マス（壁の行で。g は 2D） */
export function drawRootCurtainPersp(g, map, x, y, T, P, cam, { alpha = 1, dim = false, WH = CH } = {}) {
  if (!canMake()) return;
  const v = Math.floor(tileHash(x, y, 8102) * 4);
  const open = (dx, dy) => map.tileAt(x + dx, y + dy) !== TILE.WALL || map.decoAt?.(x + dx, y + dy) === DECO.HEDGE;
  const ew = open(0, -1) && open(0, 1);   // 北と南が通り道 → 東西にのびる帳
  const img = curtainImg(T, v, map.terrain ?? 'stone');
  const x0 = x * T - cam.x, y0 = y * T - cam.y;
  if (glPlates()) {   // 2026-12-25：壁といっしょに GPU へためる（前は、帳 1 枚ごとに、ためた壁を画面いっぱいに貼り直していた。1 コマ 3 回）
    const k = dim ? 0.5 : 1;
    const c = [k, k, k, alpha];
    if (ew) {
      const tl = P.ground(x0, y0 + T / 2, WH), br = P.ground(x0 + T, y0 + T / 2, 0);
      glQuad(img, { x: tl.x, y: tl.y }, { x: br.x, y: tl.y }, { x: br.x, y: br.y }, { x: tl.x, y: br.y }, 0,   // 奥行き（z）は渡さない：画面に平らな板
        0, img.width, img.height, c);
    } else glQuad(img, P.ground(x0 + T / 2, y0, WH), P.ground(x0 + T / 2, y0 + T, WH), P.ground(x0 + T / 2, y0 + T, 0), P.ground(x0 + T / 2, y0, 0), 0, 0, img.width, img.height, c);
    return;
  }
  glSceneFlush(g);
  g.save();
  if (alpha < 1) g.globalAlpha *= alpha;
  g.imageSmoothingEnabled = true;
  if (ew) {
    const yc = y0 + T / 2;
    const tl = P.ground(x0, yc, WH), br = P.ground(x0 + T, yc, 0);
    g.drawImage(img, tl.x, tl.y, br.x - tl.x, br.y - tl.y);
    if (dim) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y); }
  } else {
    const xc = x0 + T / 2;
    P.side(g, img, xc, y0, y0 + T, WH, 0, { reps: 1, n: 6 });
    if (dim) { g.globalCompositeOperation = 'source-atop'; const a = P.ground(xc, y0, WH), b = P.ground(xc, y0 + T, 0); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(Math.min(a.x, b.x) - 4, a.y, Math.abs(b.x - a.x) + 8, b.y - a.y); }
  }
  g.restore();
}

// ---------------- 奈落の裂け目 ----------------
const chasmCache = new WeakMap();
/** そのマスが裂け目の底なら、その底の種類（abyss/spring/books/oubliette）。でなければ null */
export function chasmAt(map, x, y) {
  if (!map?.scenery?.length || !map.height) return null;
  let c = chasmCache.get(map);
  if (!c) {
    c = new Map();
    for (const lm of map.scenery) {
      if (lm.kind !== 'chasm') continue;
      for (let yy = lm.y; yy < lm.y + lm.h; yy++) for (let xx = lm.x; xx < lm.x + lm.w; xx++) c.set(yy * map.w + xx, lm.fill ?? 'abyss');
    }
    chasmCache.set(map, c);
  }
  if (levelAt(map, x, y) >= 0) return null;
  return c.get(y * map.w + x) ?? null;
}

/** 裂け目の底の絵（真上から。毎フレーム。levelsRowPersp の capOf） */
export function drawChasmFloor(g, map, x, y, T, time, fill) {
  const x0 = x * T, y0 = y * T;
  const v = Math.floor(tileHash(x, y, 8201) * 4);
  g.drawImage(chasmBase(T, fill, v), x0, y0, T, T);
  if (time == null) return;   // 動かない所だけ（動く光は、chasmGlowGL で。2026-12-25）
  if (fill === 'abyss') {   // 底の、ゆっくり明滅する桃色の光
    const k = 0.5 + 0.5 * Math.sin(time * 1.3 + x * 0.9 + y * 1.7);
    const gr = g.createRadialGradient(x0 + T / 2, y0 + T / 2, 2, x0 + T / 2, y0 + T / 2, T * 0.7);
    gr.addColorStop(0, `rgba(255,80,170,${(0.18 + 0.16 * k).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(255,80,170,0)');
    g.fillStyle = gr; g.fillRect(x0, y0, T, T);
  } else if (fill === 'spring') {   // 湯の波紋
    g.strokeStyle = 'rgba(255,220,240,0.35)'; g.lineWidth = 1;
    for (let k = 0; k < 2; k++) {
      const u = ((time * 0.4 + tileHash(x, y, 8202 + k)) % 1);
      const cx = x0 + tileHash(x, y, 8204 + k) * T, cy = y0 + tileHash(x, y, 8206 + k) * T;
      g.globalAlpha = 1 - u;
      g.beginPath(); g.ellipse(cx, cy, 3 + u * 14, 2 + u * 9, 0, 0, Math.PI * 2); g.stroke();
    }
    g.globalAlpha = 1;
  }
}

/** 裂け目の底の、動く光・波紋を GPU で（2026-12-25。上の drawChasmFloor の time のある所と同じ絵。底の絵を毎コマ送らないように）。h：底の高さ */
export function chasmGlowGL(P, x0, y0, T, h, { x, y, time, fill }, alpha = 1) {
  const quad = (img, ax, ay, bx, by, u0, v0, u1, v1, a) => glQuad(img, P.ground(x0 + ax, y0 + ay, h), P.ground(x0 + bx, y0 + ay, h), P.ground(x0 + bx, y0 + by, h), P.ground(x0 + ax, y0 + by, h), u0, v0, u1, v1, [1, 1, 1, a * alpha]);
  if (fill === 'abyss') {
    const k = 0.5 + 0.5 * Math.sin(time * 1.3 + x * 0.9 + y * 1.7);
    const img = art(`s1chasmGlow:${T}`, T, T, (g) => {
      const gr = g.createRadialGradient(T / 2, T / 2, 2, T / 2, T / 2, T * 0.7);
      gr.addColorStop(0, 'rgba(255,80,170,1)'); gr.addColorStop(1, 'rgba(255,80,170,0)');
      g.fillStyle = gr; g.fillRect(0, 0, T, T);
    });
    quad(img, 0, 0, T, T, 0, 0, img.width, img.height, 0.18 + 0.16 * k);
  } else if (fill === 'spring') {
    const img = art('s1chasmRing', 72, 48, (g) => { g.strokeStyle = 'rgba(255,220,240,0.35)'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(36, 24, 34, 22, 0, 0, Math.PI * 2); g.stroke(); });
    for (let k = 0; k < 2; k++) {
      const u = ((time * 0.4 + tileHash(x, y, 8202 + k)) % 1);
      const cx = tileHash(x, y, 8204 + k) * T, cy = tileHash(x, y, 8206 + k) * T, rx = 3.5 + u * 14, ry = 2.5 + u * 9;
      const ax = Math.max(0, cx - rx), bx = Math.min(T, cx + rx), ay = Math.max(0, cy - ry), by = Math.min(T, cy + ry);   // マスの外へは出さない
      const U = (v) => ((v - cx + rx) / (2 * rx)) * img.width, V = (v) => ((v - cy + ry) / (2 * ry)) * img.height;   // art は、絵を細かく焼くことがある（画素の数は img から）
      if (bx > ax && by > ay) quad(img, ax, ay, bx, by, U(ax), V(ay), U(bx), V(by), 1 - u);
    }
  }
}

function chasmBase(T, fill, v) {
  return art(`s1chasm:${fill}:${v}:${T}`, T, T, (g) => {
    let n = 0;
    const r = () => tileHash(v, n++, 8211);
    if (fill === 'spring') {
      const gr = g.createLinearGradient(0, 0, T, T);
      gr.addColorStop(0, '#c0568a'); gr.addColorStop(1, '#8a2a62');
      g.fillStyle = gr; g.fillRect(0, 0, T, T);
      for (let k = 0; k < 8; k++) { g.fillStyle = 'rgba(255,214,236,0.18)'; g.beginPath(); g.ellipse(r() * T, r() * T, 8 + r() * 8, 2, 0, 0, Math.PI * 2); g.fill(); }
      for (let k = 0; k < 5; k++) { g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(r() * T, r() * T, 1.5, 1.5); }
      if (v === 0) { g.fillStyle = 'rgba(255,120,180,0.5)'; g.beginPath(); g.ellipse(T / 2, T / 2, 6, 3, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#ff7ab8'; heartPath(g, T / 2, T / 2 - 1, 3); g.fill(); }   // 浮いている花びら
      return;
    }
    if (fill === 'books') {
      g.fillStyle = '#2a1e24'; g.fillRect(0, 0, T, T);
      const cols = ['#7a2a4a', '#4a2a6a', '#2a4a5a', '#8a5a2a', '#5a2a3a', '#2f5a3a'];
      for (let k = 0; k < 16; k++) {
        g.save(); g.translate(r() * T, r() * T); g.rotate(r() * Math.PI);
        g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(-8, -5, 16, 10);
        g.fillStyle = '#e8dcc0'; g.fillRect(-7, 4, 14, 1);
        g.restore();
      }
      for (let k = 0; k < 6; k++) { g.save(); g.translate(r() * T, r() * T); g.rotate(r() * Math.PI); g.fillStyle = '#d8ccb4'; g.fillRect(-4, -6, 8, 12); g.restore(); }
      return;
    }
    if (fill === 'oubliette') {
      g.fillStyle = '#1e1a22'; g.fillRect(0, 0, T, T);
      for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#2a2430' : '#24202a'; g.fillRect(r() * T, r() * T, 18, 10); }
      g.strokeStyle = 'rgba(200,170,90,0.45)'; g.lineWidth = 1;   // わら
      for (let k = 0; k < 18; k++) { const px = r() * T, py = r() * T, a = r() * Math.PI; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * 7, py + Math.sin(a) * 7); g.stroke(); }
      g.strokeStyle = '#6a6078'; g.lineWidth = 1.2;
      let px = r() * 10, py = 10 + r() * 40;
      for (let k = 0; k < 7; k++) { g.beginPath(); g.ellipse(px, py, 3, 2, k % 2 ? 0.4 : -0.4, 0, Math.PI * 2); g.stroke(); px += 5; py += (r() - 0.5) * 5; }
      if (v === 1) { g.fillStyle = '#ff4fa3'; heartPath(g, T * 0.6, T * 0.6, 5); g.fill(); g.strokeStyle = '#ffd36b'; g.beginPath(); g.arc(T * 0.6, T * 0.6 - 5, 3, Math.PI, 0); g.stroke(); }   // ハートの錠
      return;
    }
    // abyss：深い闇。紫の岩のかけらと、光る水晶
    const gr = g.createRadialGradient(T / 2, T / 2, 2, T / 2, T / 2, T * 0.8);
    gr.addColorStop(0, '#2a0e2e'); gr.addColorStop(1, '#0c0410');
    g.fillStyle = gr; g.fillRect(0, 0, T, T);
    for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(90,60,120,0.35)'; g.beginPath(); g.ellipse(r() * T, r() * T, 4 + r() * 6, 3 + r() * 3, r() * 3, 0, Math.PI * 2); g.fill(); }
    for (let k = 0; k < 4; k++) {
      const cx = r() * T, cy = r() * T, s = 3 + r() * 4;
      g.fillStyle = k % 2 ? '#ff9ad0' : '#d0509e';
      g.beginPath(); g.moveTo(cx, cy - s); g.lineTo(cx + s * 0.6, cy); g.lineTo(cx, cy + s); g.lineTo(cx - s * 0.6, cy); g.closePath(); g.fill();
    }
    for (let k = 0; k < 10; k++) { g.fillStyle = 'rgba(255,170,220,0.5)'; g.fillRect(r() * T, r() * T, 1, 1); }
  }, 1);
}

const MOTE = { page: [0xe8 / 255, 0xdc / 255, 0xc0 / 255], red: [1, 90 / 255, 110 / 255], pink: [1, 130 / 255, 200 / 255] };
/** 裂け目から昇る粒 1 つを GPU で：q まん中（画面）・rx, ry 半分の大きさ・rot 傾き */
function moteGL(kind, q, rx, ry, rot, a) {
  const c = Math.cos(rot), s = Math.sin(rot);
  const p = (x, y) => ({ x: q.x + x * c - y * s, y: q.y + x * s + y * c });
  const img = kind === 'mist' ? art('s1mist', 32, 32, (g) => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,226,240,1)'); gr.addColorStop(1, 'rgba(255,226,240,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); })
    : kind === 'heart' ? art('s1moteHeart', 32, 32, (g) => { g.fillStyle = 'rgb(255,130,200)'; heartPath(g, 16, 16, 8); g.fill(); }) : null;
  const col = MOTE[kind] ?? [1, 1, 1];
  glQuad(img, p(-rx, -ry), p(rx, -ry), p(rx, ry), p(-rx, ry), 0, 0, img?.width ?? 0, img?.height ?? 0, [...col, a], kind === 'page' ? 'normal' : 'light');
}

/** 裂け目から昇るもの（landmarks3d の行ごと）。G：(wx, wy, h) → 画面 */
export function drawChasmRow(g, G, lm, row, T, RH, time, seen) {
  if (row < lm.y || row >= lm.y + lm.h || row === lm.by) return;
  const fill = lm.fill ?? 'abyss';
  const onGpu = glUnder(), al0 = onGpu ? g.globalAlpha : 1;   // 2026-12-25：GPU にためる（前は、行ごとに 2D で描くので、そのたびに、ためた壁を貼っていた）
  g.save();
  g.globalCompositeOperation = fill === 'books' ? 'source-over' : 'lighter';
  for (let x = lm.x; x < lm.x + lm.w; x++) {
    if (!seen(x, row)) continue;
    for (let k = 0; k < 2; k++) {
      const life = fill === 'spring' ? 3.6 : fill === 'books' ? 5 : 2.8;
      const t = (time + tileHash(x, row, 8301 + k) * life) % life;
      const u = t / life;
      const wx = x * T + T * (0.2 + 0.6 * tileHash(x, row, 8303 + k)) + Math.sin(time * 1.2 + k * 3 + x) * 6;
      const wy = row * T + T * (0.3 + 0.4 * tileHash(row, x, 8305 + k));
      const q = G(wx, wy, -4 * RH + u * (4 * RH + 70));
      const al = Math.sin(u * Math.PI);
      if (fill === 'spring') {   // やわらかい湯気（ふちのぼけた丸）
        const R = Math.min(40, (5 + u * 10) * q.s);
        if (onGpu) { moteGL('mist', q, R, R, 0, al * 0.16 * al0); continue; }
        const gr = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, R);
        gr.addColorStop(0, `rgba(255,226,240,${(al * 0.16).toFixed(3)})`);
        gr.addColorStop(1, 'rgba(255,226,240,0)');
        g.fillStyle = gr;
        g.fillRect(q.x - R, q.y - R, R * 2, R * 2);
      } else if (fill === 'books') {   // 舞う頁
        if (onGpu) { moteGL('page', q, 4 * q.s, 5 * q.s, Math.sin(time * 2 + x + k) * 0.8, al * 0.85 * al0); continue; }
        g.save(); g.translate(q.x, q.y); g.rotate(Math.sin(time * 2 + x + k) * 0.8);
        g.globalAlpha = al * 0.85;
        g.fillStyle = '#e8dcc0'; g.fillRect(-4 * q.s, -5 * q.s, 8 * q.s, 10 * q.s);
        g.restore();
      } else {
        const col = fill === 'oubliette' ? '255,90,110' : '255,130,200';
        g.fillStyle = `rgba(${col},${(al * 0.75).toFixed(3)})`;
        const sz = Math.max(1, 2.2 * q.s);
        if (onGpu) { if (k === 0 && fill === 'abyss') moteGL('heart', q, sz * 3.2, sz * 3.2, 0, al * 0.75 * al0); else moteGL(fill === 'oubliette' ? 'red' : 'pink', q, sz / 2, sz / 2, 0, al * 0.75 * al0); continue; }
        if (k === 0 && fill === 'abyss') { heartPath(g, q.x, q.y, sz * 1.6); g.fill(); } else g.fillRect(q.x - sz / 2, q.y - sz / 2, sz, sz);
      }
    }
  }
  g.restore();
}
