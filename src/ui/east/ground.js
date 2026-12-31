// File: src/ui/east/ground.js
// 東洋の町の床と、置き物の足もと（2026-12-31）：苔・砂・土・畳・桟橋。止まった絵なので、床の層が 1 マス 1 回だけ描いて覚える
//   苔・砂・土は、大きな濃淡で（ui/east/soft.js）。畳は、1 枚が 2 マスの、角の集まらない並べ方。桟橋は、横板が 2 マス通り、梁と杭は、水に面した側だけ
import { DECO, TILE } from '../../dungeon/tiles.js';
import { tileHash } from '../mapRealism.js';
import { softArt, softFill } from './soft.js';

const TAU = Math.PI * 2;
/** 小さな粒をちらす（色・数・大きさ） */
const dots = (col, n, r0, r1, seed, a = 1) => (g, S, wrap) => {
  g.globalAlpha = a;
  for (let k = 0; k < n; k++) {
    const x = tileHash(k, seed, 9811) * S, y = tileHash(seed, k, 9812) * S, r = r0 + (r1 - r0) * tileHash(k, seed, 9813);
    g.fillStyle = col[k % col.length];
    wrap(x, y, r, r, (ox, oy) => { g.beginPath(); g.ellipse(x + ox, y + oy, r, r * 0.72, 0, 0, TAU); g.fill(); });
  }
  g.globalAlpha = 1;
};
const many = (...f) => (g, S, wrap) => f.forEach((q) => q(g, S, wrap));
/** 風の跡：砂の上の、うすい横の筋 */
const ripples = (g, S, wrap) => {
  g.lineCap = 'round';
  for (let k = 0; k < 150; k++) {
    const x = tileHash(k, 1, 9821) * S, y = Math.round((tileHash(k, 2, 9822) * S) / 11) * 11 + 3 * Math.sin(x * 0.03), l = 18 + 34 * tileHash(k, 3, 9823);
    wrap(x, y, l, 6, (ox, oy) => {
      for (const [d, c] of [[0, 'rgba(120,94,58,0.16)'], [1.8, 'rgba(255,246,222,0.2)']]) { g.strokeStyle = c; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x + ox - l, y + oy + d); g.quadraticCurveTo(x + ox, y + oy + d - 4, x + ox + l, y + oy + d); g.stroke(); }
    });
  }
};
const mossTone = () => softArt('moss', '#33472f', [['78,104,58', 0.4, 20, 74, 0.7], ['20,34,22', 0.42, 18, 82, 0.7], ['118,136,72', 0.2, 12, 44, 0.7]], many(dots(['#4d6a3c', '#5f7c46', '#253a24'], 1300, 1.1, 2.6, 1, 0.5), dots(['#86a05a', '#a2b56e'], 260, 0.9, 1.6, 2, 0.55)));
const sandTone = () => softArt('sand', '#c5b086', [['230,212,172', 0.42, 16, 88, 0.6], ['160,134,96', 0.32, 16, 96, 0.6], ['214,182,150', 0.24, 10, 64, 0.6]], many(ripples, dots(['#8f7650', '#a58a60'], 520, 0.7, 1.5, 3, 0.4), dots(['#fff6e2'], 240, 0.6, 1.2, 4, 0.6)));
const earthTone = () => softArt('earth', '#594a3d', [['104,84,64', 0.36, 18, 78, 0.6], ['42,32,26', 0.4, 18, 88, 0.6], ['130,104,78', 0.18, 10, 50, 0.6]], many(dots(['#3a2c22', '#46382c'], 420, 0.9, 2.2, 5, 0.5), dots(['#8b7863', '#a08c74', '#77685a'], 170, 1.2, 2.8, 6, 0.6)));

function petals(g, px, py, T, x, y, n, seed = 0) {
  for (let i = 0; i < n; i++) {
    const h = (k) => tileHash(x * 7 + i, y * 5 + seed, 9830 + k);
    g.fillStyle = h(0) < 0.5 ? 'rgba(255,190,215,0.9)' : 'rgba(255,226,238,0.86)';
    g.beginPath(); g.ellipse(px + 4 + h(1) * (T - 8), py + 4 + h(2) * (T - 8), 2.6, 1.6, h(3) * 3, 0, TAU); g.fill();
  }
}
/** 桜の木の下ほど、散った花びらが厚い（0〜1） */
function underTree(map, x, y) {
  let k = 0;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (map.decoAt?.(x + dx, y + dy) === DECO.SAKURA) k = Math.max(k, 1.15 - Math.hypot(dx, dy) * 0.42);
  return Math.max(0, Math.min(1, k));
}
function drift(g, map, px, py, T, x, y) {
  const k = underTree(map, x, y);
  if (k > 0) petals(g, px, py, T, x, y, Math.round(4 + 22 * k), 7);
}

/** 畳：1 枚が 2 マス。縦と横が組み合い、角が 4 つ集まらない（祝儀敷き）。い草の目は、へりからへりへ */
function tatami(g, T, px, py, x, y) {
  const d = (((x - y) % 4) + 4) % 4, flat = d < 2;   // 0・1：横の畳の左と右 ／ 3・2：縦の畳の上と下
  const mx = d === 1 ? x - 1 : x, my = d === 2 ? y - 1 : y, v = tileHash(mx, my, 9841);   // 畳 1 枚ごとの、日焼けの違い
  g.fillStyle = v < 0.34 ? '#a09a62' : v < 0.7 ? '#99955c' : '#a69c68';
  g.fillRect(px, py, T, T);
  for (let k = 0; k < T; k += 4) {
    g.fillStyle = k % 8 ? 'rgba(58,56,20,0.2)' : 'rgba(255,252,214,0.1)';
    if (flat) g.fillRect(px + k, py, 1.4, T); else g.fillRect(px, py + k, T, 1.4);
  }
  const heri = (a, b, w, h) => {
    g.fillStyle = '#33203c'; g.fillRect(a, b, w, h);
    g.fillStyle = 'rgba(214,170,96,0.6)';   // 金の糸の小さな紋
    if (w > h) for (let k = 5; k < w; k += 12) g.fillRect(a + k, b + h / 2 - 0.8, 4, 1.6); else for (let k = 5; k < h; k += 12) g.fillRect(a + w / 2 - 0.8, b + k, 1.6, 4);
  };
  if (flat) { heri(px, py, T, 4); heri(px, py + T - 4, T, 4); } else { heri(px, py, 4, T); heri(px + T - 4, py, 4, T); }
  g.fillStyle = 'rgba(30,24,10,0.55)';   // 畳と畳の合わせめ
  if (d === 0) g.fillRect(px, py, 1.4, T); else if (d === 1) g.fillRect(px + T - 1.4, py, 1.4, T); else if (d === 3) g.fillRect(px, py, T, 1.4); else g.fillRect(px, py + T - 1.4, T, 1.4);
}

/** 桟橋・橋：横板は、となりのマスへ通る。梁と杭は、水に面した側だけ */
function pier(g, map, T, px, py, x, y) {
  const on = (dx, dy) => map.decoAt?.(x + dx, y + dy) === DECO.BRIDGE, wet = (dx, dy) => { const k = map.decoAt?.(x + dx, y + dy); return k === DECO.LAKE || k === DECO.ONSEN || k === DECO.WATER; };
  const N = 5, h = T / N;
  g.fillStyle = '#14202e';
  g.fillRect(px, py, T, T);
  for (let i = 0; i < N; i++) {
    const r = y * N + i, v = tileHash(3, r, 9851), y0 = py + i * h;
    g.fillStyle = v < 0.3 ? '#7f6044' : v < 0.62 ? '#745539' : v < 0.86 ? '#6a4d34' : '#8a6a4c';
    g.fillRect(px, y0 + 1.2, T, h - 2);
    g.fillStyle = 'rgba(255,228,186,0.16)'; g.fillRect(px, y0 + 1.2, T, 1.4);
    g.fillStyle = 'rgba(30,16,8,0.28)'; g.fillRect(px, y0 + h - 2.6, T, 1.8);
    for (let k = 0; k < 3; k++) { g.fillStyle = 'rgba(40,22,10,0.2)'; g.fillRect(px + tileHash(x * 5 + k, r, 9852) * (T - 18), y0 + 3 + tileHash(r, x + k, 9853) * (h - 7), 10 + 12 * tileHash(k, r + x, 9854), 1); }   // 木目
  }
  const side = (dx) => { if (on(dx, 0)) return; const a = dx < 0 ? px : px + T - 6; g.fillStyle = '#3c2a1c'; g.fillRect(a, py, 6, T); g.fillStyle = 'rgba(255,224,180,0.2)'; g.fillRect(a, py, 1.6, T); };
  side(-1); side(1);
  if (!on(0, -1) && wet(0, -1)) { g.fillStyle = '#3c2a1c'; g.fillRect(px, py, T, 6); g.fillStyle = 'rgba(255,224,180,0.2)'; g.fillRect(px, py, T, 1.6); }
  const pile = (cx, cy) => {
    g.fillStyle = 'rgba(0,0,0,0.42)'; g.beginPath(); g.arc(cx + 1.6, cy + 2, 7, 0, TAU); g.fill();
    g.fillStyle = '#4e3826'; g.beginPath(); g.arc(cx, cy, 6.4, 0, TAU); g.fill();
    g.fillStyle = '#8c6c4c'; g.beginPath(); g.arc(cx - 0.6, cy - 0.8, 4.6, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(60,36,18,0.7)'; g.lineWidth = 1; g.beginPath(); g.arc(cx - 0.6, cy - 0.8, 2.4, 0, TAU); g.stroke();
  };
  if (y % 2 === 0) { if (!on(-1, 0) && wet(-1, 0)) pile(px + 6, py + T / 2); if (!on(1, 0) && wet(1, 0)) pile(px + T - 6, py + T / 2); }
}

function sand(g, map, T, px, py, x, y) {
  g.fillStyle = softFill(g, 'sand', sandTone());
  g.fillRect(px, py, T, T);
  const h = tileHash(x, y, 9855);
  if (h < 0.07) {   // 貝がら
    const cx = px + T * (0.25 + 0.5 * tileHash(y, x, 9856)), cy = py + T * 0.5;
    g.fillStyle = 'rgba(90,64,40,0.4)'; g.beginPath(); g.ellipse(cx + 1, cy + 2, 5, 3, 0, 0, TAU); g.fill();
    g.fillStyle = h < 0.035 ? '#f6dbe4' : '#f4ead8'; g.beginPath(); g.arc(cx, cy, 4.6, Math.PI, 0); g.lineTo(cx, cy + 4); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(160,100,110,0.6)'; g.lineWidth = 0.9; for (const a of [-2.4, 0, 2.4]) { g.beginPath(); g.moveTo(cx, cy + 3.4); g.lineTo(cx + a, cy - 3.6); g.stroke(); }
  }
  const lake = (dx, dy) => map.decoAt?.(x + dx, y + dy) === DECO.LAKE;
  const damp = (gr, x0, y0, w) => {   // 波打ち際は、ぬれて暗い
    gr.addColorStop(0, 'rgba(84,72,62,0.1)'); gr.addColorStop(0.42, 'rgba(78,68,62,0.5)'); gr.addColorStop(0.6, 'rgba(84,72,62,0.4)'); gr.addColorStop(1, 'rgba(84,72,62,0)');   // 水とのさかいは、うすく（まっすぐな段に見えない）
    g.fillStyle = gr;
    g.fillRect(x0, y0, w, T * 0.95);
  };
  if (lake(0, -1)) damp(g.createLinearGradient(0, py, 0, py + T * 0.95), px, py, T);
  else for (const s of [-1, 1]) if (lake(s, -1) && !lake(s, 0)) {   // 岸が折れる角は、まるく消す（となりのマスのぬれが、まっすぐ切れて見えた）
    const k = 0.46, w = T / k;   // たて長のだ円：上は、横の岸のぬれ（ui/relief/shore.js。幅 26）と同じくらいの幅
    g.save(); g.translate(s < 0 ? px : px + T, py); g.scale(k, 1);
    damp(g.createRadialGradient(0, 0, 0, 0, 0, T * 0.95), s < 0 ? 0 : -w, 0, w);
    g.restore();
  }
}

const HOME = { onsen: DECO.PAVE, inn: DECO.TATAMI, apothecary: DECO.ROAD, sakura: DECO.MOSS, lakeside: DECO.SAND, pavilion: DECO.GRAVEL, bamboo: DECO.GROVE, festival: DECO.GRAVEL };
/** 舞台の手前と横：板の側面と影（見た目だけ 1 段高く。歩ける所は変えない） */
export function stageSkirt(g, map, T, x, y, deco) {
  if (deco === DECO.EBUTAI) return;
  const px = x * T, py = y * T, on = (dx, dy) => map.decoAt?.(x + dx, y + dy) === DECO.EBUTAI;
  if (on(0, -1)) {
    g.fillStyle = '#7a2228'; g.fillRect(px, py, T, 3);
    g.fillStyle = '#5c3a24'; g.fillRect(px, py + 3, T, 13);
    g.fillStyle = 'rgba(255,214,160,0.14)'; g.fillRect(px, py + 3, T, 1.6);
    g.fillStyle = 'rgba(20,8,6,0.5)'; for (let k = 0; k < 4; k++) g.fillRect(px + k * (T / 4), py + 3, 1.6, 13);
    const gr = g.createLinearGradient(0, py + 16, 0, py + 34);
    gr.addColorStop(0, 'rgba(8,2,10,0.6)'); gr.addColorStop(1, 'rgba(8,2,10,0)');
    g.fillStyle = gr; g.fillRect(px, py + 16, T, 18);
  }
  for (const s of [-1, 1]) if (on(s, 0)) {
    const a = s < 0 ? px : px + T, gr = g.createLinearGradient(a, 0, a - s * 16, 0);
    gr.addColorStop(0, 'rgba(8,2,10,0.5)'); gr.addColorStop(1, 'rgba(8,2,10,0)');
    g.fillStyle = gr; g.fillRect(s < 0 ? px : px + T - 16, py, 16, T);
  }
}
/** 床 1 マス。ここで描く種類なら true（石畳・砂利・板・飛び石・舞台は、ui/east3d.js の絵のまま） */
export function paintEastGround(g, map, T, x, y, deco, terrain) {
  const px = x * T, py = y * T;
  switch (deco || HOME[terrain]) {
    case DECO.MOSS: g.fillStyle = softFill(g, 'moss', mossTone()); g.fillRect(px, py, T, T); if (tileHash(x, y, 9857) < 0.4) petals(g, px, py, T, x, y, 2); drift(g, map, px, py, T, x, y); return true;
    case DECO.SAND: sand(g, map, T, px, py, x, y); return true;
    case DECO.PETALS: g.fillStyle = softFill(g, 'earth', earthTone()); g.fillRect(px, py, T, T); petals(g, px, py, T, x, y, 9); drift(g, map, px, py, T, x, y); return true;
    case DECO.ROAD: g.fillStyle = softFill(g, 'earth', earthTone()); g.fillRect(px, py, T, T); return true;
    case DECO.TATAMI: tatami(g, T, px, py, x, y); return true;
    case DECO.BRIDGE: pier(g, map, T, px, py, x, y); return true;
    default: return false;
  }
}

/** 置き物の下の床の種類：まわりの、いちばん多い床（無ければ、その街区の地面） */
export function groundUnder(map, x, y, terrain) {
  const votes = new Map();
  for (const [dx, dy, w] of [[0, 1, 3], [1, 0, 3], [-1, 0, 3], [0, -1, 2], [1, 1, 1], [-1, 1, 1], [1, -1, 1], [-1, -1, 1]]) {
    const xx = x + dx, yy = y + dy, k = yy * map.w + xx;
    if (xx < 0 || yy < 0 || xx >= map.w || yy >= map.h || map.tiles[k] !== TILE.FLOOR || map.height?.[k] || !map.deco[k] || map.deco[k] === DECO.STONES || map.deco[k] === DECO.LADDER || map.deco[k] === DECO.STEPS || map.deco[k] === DECO.EBUTAI) continue;
    votes.set(map.deco[k], (votes.get(map.deco[k]) ?? 0) + w);
  }
  let best = HOME[terrain] ?? DECO.PAVE, top = 0;
  for (const [d, n] of votes) if (n > top) { best = d; top = n; }
  return best;
}
/** 足もとの影 [濃さ, 横, 縦]：置き物ごと */
const SHADE = { [DECO.SAKURA]: [0.4, 0.66, 0.5], [DECO.LANTERN]: [0.5, 0.42, 0.34], [DECO.PARASOL]: [0.34, 0.7, 0.56], [DECO.BAMBOO]: [0.5, 0.8, 0.42], [DECO.KUSURI]: [0.62, 0.78, 0.74], [DECO.ZATAKU]: [0.5, 0.7, 0.62] };
/** 置き物の下：まわりと同じ床と、やわらかい影。floor(d)：床の絵を描く（ui/east3d.js の drawEastFloor） */
export function paintEastUnder(g, map, T, x, y, terrain, floor) {
  floor(groundUnder(map, x, y, terrain));
  const [a, rx, ry] = SHADE[map.deco[y * map.w + x]] ?? [0.5, 0.6, 0.5];
  g.save();
  g.beginPath(); g.rect(x * T, y * T, T, T); g.clip();
  g.translate((x + 0.5) * T, (y + 0.54) * T);
  g.scale(rx * T, ry * T);
  const gr = g.createRadialGradient(0, 0, 0.15, 0, 0, 1);
  gr.addColorStop(0, `rgba(8,4,12,${a})`); gr.addColorStop(1, 'rgba(8,4,12,0)');
  g.fillStyle = gr;
  g.fillRect(-2, -2, 4, 4);
  g.restore();
}
