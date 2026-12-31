// File: src/ui/relief/shore.js
// 水ぎわ・縁側・舞台のふち（東洋の町・サキュバス学園。2026-12-27）：真上から描く床の絵に、段差の「手前を向いた面」と影を足す
//   前は、水も縁側も、床の色が変わるだけだった（紙を切って貼ったように見えた）。
//   カメラの向きは決まっているので、北がわの岸の面を絵で描けば、ほんとうに低く見える。物の位置・当たりは変えない
//   水のマス（動く）：岸の絵を 1 枚に覚えて、水の絵の上に貼る（shoreOver）／陸のマス（動かない）：床の絵といっしょに覚える（landEdge）
import { DECO, TILE } from '../../dungeon/tiles.js';
import { hash } from '../cellHash.js';
import { art } from '../dungeonRealism.js';
import { isEast } from '../east3d.js';
import { isAcademy } from '../academy3d.js';
import { box, fade } from './paintKit.js';

const WET = new Set([DECO.LAKE, DECO.ONSEN, DECO.POOLW]);
export const isWet = (d) => WET.has(d);
const PIER = new Set([DECO.BRIDGE, DECO.PLANK]);
const STONES = {
  rock: { mid: '#77727e', hi: '#a09aa8', lo: '#45414c', moss: '#6d8450' },
  cut: { mid: '#8d8892', hi: '#b7b2bc', lo: '#514d58' }
};
/** 横へのぼかし（x から幅 w。a → b） */
function fadeX(g, x, y, w, h, a, b) {
  const gr = g.createLinearGradient(x, 0, x + w, 0);
  gr.addColorStop(0, a); gr.addColorStop(1, b);
  g.fillStyle = gr; g.fillRect(x, y, w, h);
}
/** 岸の石を 1 列（横：y = at・縦：x = at を中心に 4 つ） */
function stones(g, T, v, at, r, vertical, dark = 0, moss = true) {
  const P = STONES.rock, n = 4;
  for (let k = 0; k < n; k++) {
    const c = ((k + 0.5) * T) / n + (hash(k, v, 21) - 0.5) * 5, q = r * (0.82 + 0.36 * hash(k, v, 22)), l = T / n / 2 + 1.6;
    const e = (col, dx, dy, s) => { g.fillStyle = col; g.beginPath(); if (vertical) g.ellipse(at + dx, c + dy, q * s, l * s, 0, 0, Math.PI * 2); else g.ellipse(c + dx, at + dy, l * s, q * s, 0, 0, Math.PI * 2); g.fill(); };
    e('rgba(20,16,28,0.5)', 1.2, 2, 1.08);
    e(P.lo, 0, 0, 1);
    e(P.mid, -0.6, -1, 0.88);
    e(moss && hash(k, v, 23) < 0.35 ? P.moss : P.hi, -1.6, -2.2, 0.48);
    if (dark) e(`rgba(16,20,40,${dark})`, 0, 0, 1);
  }
}
const foam = (g, x0, y0, x1, y1, bend, a, w = 1.6) => { g.strokeStyle = `rgba(255,250,255,${a})`; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + (y1 !== y0 ? bend : 0), (y0 + y1) / 2 + (y1 === y0 ? bend : 0), x1, y1); g.stroke(); };

/** 岸の種類：砂浜・桟橋・切り石・自然の石 */
function kindOf(map, x, y, terrain, pool) {
  const d = map.decoAt?.(x, y);
  if (x < 0 || y < 0 || x >= map.w || y >= map.h || isWet(d)) return '';
  if (pool) return 'p';
  if (PIER.has(d)) return 'w';
  if (d === DECO.SAND || d === DECO.PARASOL) return 's';
  if (map.tileAt(x, y) === TILE.WALL && !d) return 'c';   // 建物の土台
  return terrain === 'pavilion' ? 'c' : (terrain === 'poolBeach' || terrain === 'lakeside') ? 's' : 'r';
}

function paintShore(g, T, k, corners, v, hot) {
  const sh = hot ? '40,70,86' : '6,12,32', deep = hot ? 0.34 : 0.55;
  const [n, s, w, e] = k;
  // 左右（先に。手前と奥の石が上に重なる）
  for (const [kind, left] of [[w, true], [e, false]]) {
    if (!kind) continue;
    const X = (a, b = 0) => (left ? a : T - a - b);
    const side = (width, a) => fadeX(g, left ? 0 : T - width, 0, width, T, left ? `rgba(${sh},${a})` : `rgba(${sh},0)`, left ? `rgba(${sh},0)` : `rgba(${sh},${a})`);
    if (kind === 's') {
      const c0 = 'rgba(196,176,138,0.75)', c1 = 'rgba(150,176,170,0)';
      fadeX(g, left ? 0 : T - 26, 0, 26, T, left ? c0 : c1, left ? c1 : c0);
      foam(g, X(8), 0, X(8), T, left ? 7 : -7, 0.5); foam(g, X(19), 0, X(19), T, left ? -5 : 5, 0.22, 1.2);
    } else if (kind === 'w') { side(20, 0.7); box(g, '#6b4e34', X(0, 3.5), 0, 3.5, T); box(g, 'rgba(255,226,180,0.3)', X(left ? 2.4 : 2.4, 1.1), 0, 1.1, T); }
    else if (kind === 'c') { side(16, deep); box(g, STONES.cut.lo, X(0, 6), 0, 6, T); box(g, STONES.cut.mid, X(0, 4), 0, 4, T); for (const q of [0.3, 0.8]) box(g, 'rgba(20,16,28,0.6)', X(0, 6), T * q, 6, 1.2); foam(g, X(7), 0, X(7), T, 2, 0.28, 1.2); }
    else if (kind === 'r') { side(18, deep); stones(g, T, v + 7, X(1), 7, true, 0.18); foam(g, X(10), 0, X(10), T, left ? 3 : -3, 0.26, 1.2); }
  }
  // 奥（北）：岸の面が見える
  if (n === 'r') {
    fade(g, 0, 10, T, 22, `rgba(${sh},${deep + 0.1})`, `rgba(${sh},0)`);
    box(g, '#332f3a', 0, 0, T, 13);
    stones(g, T, v + 3, 11, 6, false, 0.42, false);
    stones(g, T, v, 1, 8, false);
    foam(g, 0, 17, T, 17, 3, hot ? 0.55 : 0.34);
  } else if (n === 'c') {
    fade(g, 0, 14, T, 20, `rgba(${sh},${deep + 0.1})`, `rgba(${sh},0)`);
    box(g, STONES.cut.lo, 0, 0, T, 15); box(g, STONES.cut.mid, 0, 0, T, 14); box(g, STONES.cut.hi, 0, 0, T, 2);
    box(g, 'rgba(20,16,28,0.6)', 0, 7.2, T, 1.2); box(g, 'rgba(20,16,28,0.6)', T * 0.3, 0, 1.2, 7); box(g, 'rgba(20,16,28,0.6)', T * 0.74, 8, 1.2, 7);
    fade(g, 0, 4, T, 11, 'rgba(16,20,40,0)', 'rgba(16,20,40,0.6)');
    foam(g, 0, 16.5, T, 16.5, 2, 0.32);
  } else if (n === 's') {
    fade(g, 0, 0, T, 30, 'rgba(196,176,138,0.8)', 'rgba(150,176,170,0)');
    foam(g, 0, 9, T, 9, 7, 0.55); foam(g, 0, 21, T, 21, -5, 0.24, 1.2);
  } else if (n === 'w') {
    fade(g, 0, 6, T, 26, 'rgba(4,6,18,0.86)', 'rgba(4,6,18,0)');
    for (const px of [7, T - 14]) { box(g, '#4a3422', px, 4, 7, 19); box(g, '#6b4e34', px, 4, 2.4, 17); foam(g, px - 4, 22, px + 11, 22, 4, 0.4, 1.4); }
    box(g, '#7d5c3e', 0, 0, T, 6.5); box(g, 'rgba(255,226,180,0.45)', 0, 0, T, 1.4); box(g, 'rgba(20,10,4,0.55)', 0, 5.4, T, 1.6);
  }
  // 手前（南）：岸の上だけが見える
  if (s === 'r') { foam(g, 0, T - 9, T, T - 9, -3, 0.24, 1.2); stones(g, T, v + 5, T, 7, false, 0.1); }
  else if (s === 'c') { box(g, STONES.cut.lo, 0, T - 5, T, 5); box(g, STONES.cut.mid, 0, T - 4, T, 4); foam(g, 0, T - 6.5, T, T - 6.5, -2, 0.24, 1.2); }
  else if (s === 's') { fade(g, 0, T - 34, T, 34, 'rgba(150,176,170,0)', 'rgba(196,176,138,0.82)'); foam(g, 0, T - 9, T, T - 9, 6, 0.6, 2); foam(g, 0, T - 22, T, T - 22, -5, 0.26, 1.2); }
  else if (s === 'w') box(g, 'rgba(6,8,20,0.6)', 0, T - 2.5, T, 2.5);
  // 角（となりは水で、ななめだけ陸）
  corners.forEach((c, i) => {
    if (!c || c === 'w') return;
    const X = i % 2 ? T : 0, Y = i < 2 ? 0 : T;
    if (c === 's') { const gr = g.createRadialGradient(X, Y, 2, X, Y, 26); gr.addColorStop(0, 'rgba(196,176,138,0.8)'); gr.addColorStop(1, 'rgba(150,176,170,0)'); g.fillStyle = gr; g.fillRect(X ? T - 26 : 0, Y ? T - 26 : 0, 26, 26); return; }
    if (i < 2) { const gr = g.createRadialGradient(X, Y + 8, 2, X, Y + 8, 22); gr.addColorStop(0, `rgba(${sh},${deep})`); gr.addColorStop(1, `rgba(${sh},0)`); g.fillStyle = gr; g.fillRect(X ? T - 22 : 0, 0, 22, 32); }
    if (c === 'c') { box(g, STONES.cut.mid, X ? T - 6 : 0, Y ? T - 5 : 0, 6, Y ? 5 : 14); if (i < 2) box(g, STONES.cut.hi, X ? T - 6 : 0, 0, 6, 2); return; }
    g.fillStyle = STONES.rock.lo; g.beginPath(); g.ellipse(X, Y + (i < 2 ? 6 : 0), 10, i < 2 ? 12 : 8, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = STONES.rock.mid; g.beginPath(); g.ellipse(X, Y, 9, 8, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = STONES.rock.hi; g.beginPath(); g.ellipse(X - 1.5, Y - 2, 4.5, 3.4, 0, 0, Math.PI * 2); g.fill();
  });
}

/** 水のマスの、岸（水の絵の上に） */
export function shoreOver(g, map, T, x, y, dk, terrain) {
  if (!isWet(dk) || dk === DECO.POOLW || !(isEast(terrain) || isAcademy(terrain))) return;
  const K = (dx, dy) => kindOf(map, x + dx, y + dy, terrain, false);
  const k = [K(0, -1), K(0, 1), K(-1, 0), K(1, 0)];
  const cs = [[-1, -1, 0, 2], [1, -1, 0, 3], [-1, 1, 1, 2], [1, 1, 1, 3]].map(([dx, dy, a, b]) => (!k[a] && !k[b] ? K(dx, dy) : ''));
  if (!k.some(Boolean) && !cs.some(Boolean)) return;
  const v = Math.floor(hash(x, y, 24) * 3), hot = dk === DECO.ONSEN;
  g.drawImage(art(`shore:${T}:${hot ? 1 : 0}:${v}:${k.map((q) => q || '-').join('')}:${cs.map((q) => q || '-').join('')}`, T, T, (cg) => paintShore(cg, T, k, cs, v * 11, hot)), x * T, y * T);
}

/** 一段高い床：h（面の高さ）・face（面の色）・top（ふちの光）・over（この床の上に、段差が見える） */
const LOW = [DECO.GRAVEL, DECO.STONES, DECO.MOSS, DECO.PETALS, DECO.ROAD, DECO.SAND, DECO.GROUND, DECO.GROVE];   // GROVE：竹林の土（庵の縁側の段差。2026-12-31）
const HIGH = {
  [DECO.PLANK]: { h: 10, face: '#4e3422', top: '#a07850', gap: true, over: new Set([...LOW, DECO.PAVE, DECO.LANE, DECO.SANDO]) },
  [DECO.EBUTAI]: { h: 12, face: '#8e2430', top: '#e0606a', gap: false, over: new Set([...LOW, DECO.PAVE, DECO.LANE, DECO.GYMFLOOR, DECO.CLASSFLOOR]) },
  [DECO.TATAMI]: { h: 4, face: '#5a4028', top: '#8a7a4a', gap: false, over: new Set([DECO.PLANK]) },
  [DECO.PAVE]: { h: 4, face: '#4c4854', top: '#a8a2ae', gap: false, over: new Set(LOW) },
  [DECO.POOLDECK]: { h: 6, face: '#7f8d99', top: '#eef4f8', gap: false, over: new Set([DECO.SAND, DECO.PAVE]) }
};

/** 陸のマス：岸の石の上半分・波うちぎわ・となりの一段高い床の面と影。床の絵の上に */
export function landEdge(g, map, T, x, y, dk, terrain) {
  if (!(isEast(terrain) || isAcademy(terrain))) return;
  const px = x * T, py = y * T;
  const at = (dx, dy) => map.decoAt?.(x + dx, y + dy);
  const floor = (dx, dy) => map.tileAt(x + dx, y + dy) !== TILE.WALL;
  g.save();
  g.translate(px, py);
  g.beginPath(); g.rect(0, 0, T, T); g.clip();
  const wet = (dx, dy) => isWet(at(dx, dy)) && at(dx, dy) !== DECO.POOLW;
  if (dk === DECO.SAND && terrain === 'poolBeach') {   // 臨海の浜：ぬれた砂の色だけ。泡は、寄せる波が動かす（academy/water.js）
    const c = 'rgba(96,78,74,0.46)', z = 'rgba(96,78,74,0)';
    if (wet(0, -1)) fade(g, 0, 0, T, 30, c, z);
    if (wet(-1, 0)) fadeX(g, 0, 0, 16, T, c, z);
    if (wet(1, 0)) fadeX(g, T - 16, 0, 16, T, z, c);
  } else if (dk === DECO.SAND || (dk !== DECO.BRIDGE && dk !== DECO.PLANK && terrain === 'lakeside' && wet(0, -1))) {
    const c = 'rgba(92,84,84,0.62)', z = 'rgba(92,84,84,0)';
    if (wet(0, -1) && !(terrain === 'lakeside' && dk === DECO.SAND)) { fade(g, 0, 0, T, 34, c, z); foam(g, 0, 3, T, 3, 9, 0.75, 2.4); foam(g, 0, 15, T, 15, -6, 0.2, 1.2); }
    if (wet(0, 1)) { fade(g, 0, T - 24, T, 24, z, c); foam(g, 0, T - 3, T, T - 3, -7, 0.7, 2.2); }
    if (wet(-1, 0)) { fadeX(g, 0, 0, 26, T, c, z); foam(g, 3, 0, 3, T, 7, 0.7, 2.2); }
    if (wet(1, 0)) { fadeX(g, T - 26, 0, 26, T, z, c); foam(g, T - 3, 0, T - 3, T, -7, 0.7, 2.2); }
  } else if (!PIER.has(dk)) {
    const cut = terrain === 'pavilion', v = (dx, dy) => Math.floor(hash(x + dx, y + dy, 24) * 3) * 11;
    if (wet(0, 1)) { if (cut) { box(g, STONES.cut.lo, 0, T - 9, T, 9); box(g, STONES.cut.hi, 0, T - 8, T, 8); box(g, STONES.cut.mid, 0, T - 6, T, 6); box(g, 'rgba(20,16,28,0.5)', T * 0.3, T - 8, 1.2, 8); } else stones(g, T, v(0, 1), T + 1, 8, false); }
    if (wet(0, -1)) { if (cut) { box(g, STONES.cut.mid, 0, 0, T, 7); box(g, STONES.cut.lo, 0, 7, T, 1.4); } else stones(g, T, v(0, -1) + 5, 0, 7, false, 0.1); }
    if (wet(-1, 0)) { if (cut) { box(g, STONES.cut.mid, 0, 0, 7, T); box(g, STONES.cut.lo, 7, 0, 1.4, T); } else stones(g, T, v(-1, 0) + 7, -1, 7, true, 0.1); }
    if (wet(1, 0)) { if (cut) { box(g, STONES.cut.mid, T - 7, 0, 7, T); box(g, STONES.cut.lo, T - 8.4, 0, 1.4, T); } else stones(g, T, v(1, 0) + 7, T + 1, 7, true, 0.1); }
  }
  // となりの、一段高い床
  const high = (dx, dy) => { const H = floor(dx, dy) ? HIGH[at(dx, dy)] : null; return H?.over.has(dk) ? H : null; };
  const w = high(-1, 0), e = high(1, 0), n = high(0, -1), s = high(0, 1);
  if (w) { fadeX(g, 0, 0, w.h * 1.5, T, 'rgba(8,2,14,0.5)', 'rgba(8,2,14,0)'); box(g, w.face, 0, 0, Math.max(1.5, w.h * 0.25), T); }
  if (e) { fadeX(g, T - e.h, 0, e.h, T, 'rgba(8,2,14,0)', 'rgba(8,2,14,0.34)'); box(g, e.face, T - Math.max(1.5, e.h * 0.25), 0, Math.max(1.5, e.h * 0.25), T); }
  if (n) {
    fade(g, 0, n.h, T, n.h * 1.6 + 4, 'rgba(8,2,14,0.58)', 'rgba(8,2,14,0)');
    box(g, n.face, 0, 0, T, n.h);
    if (n.gap) { box(g, 'rgba(6,2,10,0.75)', 0, n.h * 0.5, T, n.h * 0.5); for (const q of [4, T - 11]) box(g, n.face, q, n.h * 0.4, 7, n.h * 0.6); }   // 縁の下
    box(g, n.top, 0, 0, T, Math.max(1.2, n.h * 0.16));
  }
  if (s) box(g, 'rgba(8,2,14,0.3)', 0, T - 1.6, T, 1.6);
  // このマスが高いとき：ふちの板・石を 1 本
  const me = HIGH[dk];
  if (me && me.h >= 4) {
    const low = (dx, dy) => (floor(dx, dy) && me.over.has(at(dx, dy))) || (dk === DECO.PLANK && wet(dx, dy)), t = me.h >= 10 ? 6 : 3;
    const edge = (X, Y, W, H, lx, ly, lw, lh) => { box(g, 'rgba(20,8,6,0.4)', X, Y, W, H); box(g, me.top, X + (W > H ? 0 : 0.8), Y + (W > H ? 0.8 : 0), W > H ? W : W - 1.6, W > H ? H - 1.6 : H); g.globalAlpha = 0.35; box(g, '#fff4e0', lx, ly, lw, lh); g.globalAlpha = 1; };
    if (low(0, 1)) edge(0, T - t, T, t, 0, T - t + 1, T, 1);
    if (low(0, -1)) edge(0, 0, T, t * 0.7, 0, 1, T, 1);
    if (low(-1, 0)) edge(0, 0, t * 0.8, T, 1, 0, 1, T);
    if (low(1, 0)) edge(T - t * 0.8, 0, t * 0.8, T, T - 2, 0, 1, T);
  }
  g.restore();
}
