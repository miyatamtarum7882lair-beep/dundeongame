// File: src/ui/heroWebDraw.js
// 勇者のスキルウェブの絵（2026-12-16）。女の子のウェブ（ui/webDraw.js の drawWeb）とは別の、勇者らしい立派な描き方：
//   ・うしろ：深い紺の盤に、金の光の筋（放射）と、金の細工の輪（ゾーンの境目ごと）。いちばん外に、鋲を打った金の額縁
//   ・糸：開いた糸は金の光の帯と白金の芯、中央から外へ流れる光の粒。まだの糸は、くすんだ金の細い糸
//   ・ノード：金の台座にはめた宝石。色は効き目の種類（data/heroWeb.js の HERO_CATS）。開いていれば、多面にカットされて光る
//   ・中央：盾・剣・王冠の紋章
//   ・吸われた（view の lost）：割れて空になった台座に、桃色のしみと垂れ。つながる糸はちぎれて垂れ下がる。
//     吸われた割合（view.lostRatio）が大きいほど、金はくすみ、盤は桃色のもやに侵され、紋章にひびが入る（落差）
import { nodeRadius, drawIcon } from './webDraw.js';
import { heroLayout, webNodeInfo } from '../data/webLayout.js';
import { seeded, nowSec } from '../core/util.js';

const GOLD = '#ffcf5a';
const GOLD_HI = '#fff4cf';
const GOLD_DK = '#8a5a12';
const PINK = '#ff4fa3';

/** #rrggbb → [r, g, b] */
function rgbOf(hex) {
  const h = (hex ?? '#ffffff').replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgba = (hex, a) => { const [r, g, b] = rgbOf(hex); return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a)).toFixed(3)})`; };
/** 2 色を混ぜる（k：b の割合） */
function mix(a, b, k) {
  const A = rgbOf(a);
  const Bc = rgbOf(b);
  const c = A.map((v, i) => Math.round(v + (Bc[i] - v) * k));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** うしろ：盤・光の筋・細工の輪・額縁 */
function drawBack({ g, x, y, scale, seed, T, screenR, rich, lw, corrupt, gold, goldHi }) {

  // ---- うしろ：盤・光の筋・細工の輪・額縁 ----
  if (rich) {
    const plate = g.createRadialGradient(x, y, 0, x, y, screenR);
    plate.addColorStop(0, mix('#26305e', '#3a1030', corrupt));
    plate.addColorStop(0.55, mix('#121733', '#240a1e', corrupt));
    plate.addColorStop(1, mix('#080a18', '#12040e', corrupt));
    g.fillStyle = plate;
    g.beginPath();
    g.arc(x, y, screenR, 0, Math.PI * 2);
    g.fill();
    // 中央からの光の筋（ゆっくり回る）
    g.save();
    g.globalCompositeOperation = 'lighter';
    const rays = 32;
    for (let k = 0; k < rays; k++) {
      const a = (k / rays) * Math.PI * 2 + T * 0.02;
      const wA = (k % 2 ? 0.018 : 0.04);
      const len = screenR * (k % 2 ? 0.78 : 0.97);
      const gr = g.createLinearGradient(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len);
      gr.addColorStop(0, rgba(gold, 0.16 * (1 - corrupt * 0.6)));
      gr.addColorStop(1, rgba(gold, 0));
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(x, y);
      g.arc(x, y, len, a - wA, a + wA);
      g.closePath();
      g.fill();
    }
    g.restore();
    // 細工の輪：芯と 2 の輪の外・5 の輪の外・いちばん外の輪と星のあいだ
    for (const [rr, w, dots] of [[250, 1.4, 36], [550, 1.8, 60], [850, 2.2, 90]]) {
      const R = rr * scale;
      g.strokeStyle = rgba(gold, 0.22);
      g.lineWidth = lw(w);
      g.setLineDash([lw(10), lw(6)]);
      g.beginPath();
      g.arc(x, y, R, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = rgba(gold, 0.35);
      for (let k = 0; k < dots; k++) {
        const a = (k / dots) * Math.PI * 2;
        g.beginPath();
        g.arc(x + Math.cos(a) * R, y + Math.sin(a) * R, lw(k % 3 === 0 ? 2.8 : 1.4), 0, Math.PI * 2);
        g.fill();
      }
    }
    // 額縁：金の二重の輪 ＋ 鋲 ＋ 3 つのゾーンの向きに、ひし形の飾り
    const FR = screenR * 0.985;
    const fr = g.createLinearGradient(x, y - FR, x, y + FR);
    fr.addColorStop(0, goldHi);
    fr.addColorStop(0.5, gold);
    fr.addColorStop(1, mix(GOLD_DK, '#3a2030', corrupt));
    g.strokeStyle = fr;
    g.lineWidth = lw(14);
    g.beginPath();
    g.arc(x, y, FR, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = rgba('#1a0f04', 0.7);
    g.lineWidth = lw(3);
    g.beginPath();
    g.arc(x, y, FR - lw(9), 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = rgba(goldHi, 0.8);
    g.lineWidth = lw(2);
    g.beginPath();
    g.arc(x, y, FR + lw(5), 0, Math.PI * 2);
    g.stroke();
    for (let k = 0; k < 48; k++) {
      const a = (k / 48) * Math.PI * 2;
      const px = x + Math.cos(a) * FR;
      const py = y + Math.sin(a) * FR;
      g.fillStyle = k % 4 === 0 ? goldHi : rgba('#2a1606', 0.85);
      g.beginPath();
      g.arc(px, py, lw(k % 4 === 0 ? 4.5 : 2.4), 0, Math.PI * 2);
      g.fill();
    }
    for (const deg of [-90, 30, 150]) {
      const a = (deg * Math.PI) / 180;
      const px = x + Math.cos(a) * FR;
      const py = y + Math.sin(a) * FR;
      const s = lw(26);
      g.save();
      g.translate(px, py);
      g.rotate(a + Math.PI / 2);
      g.fillStyle = fr;
      g.beginPath();
      g.moveTo(0, -s); g.lineTo(s * 0.6, 0); g.lineTo(0, s); g.lineTo(-s * 0.6, 0); g.closePath();
      g.fill();
      g.strokeStyle = rgba('#2a1606', 0.9);
      g.lineWidth = lw(2);
      g.stroke();
      g.fillStyle = mix('#ff3a5a', '#5a2040', corrupt);
      g.beginPath();
      g.arc(0, 0, s * 0.28, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    // 吸われた：盤のふちから、桃色のもやが侵してくる
    if (corrupt > 0.01) {
      const hz = g.createRadialGradient(x, y, screenR * (0.75 - 0.45 * corrupt), x, y, screenR);
      hz.addColorStop(0, rgba(PINK, 0));
      hz.addColorStop(1, rgba(PINK, 0.32 * corrupt));
      g.fillStyle = hz;
      g.beginPath();
      g.arc(x, y, screenR, 0, Math.PI * 2);
      g.fill();
      // 額縁のひび
      g.strokeStyle = rgba('#1a0410', 0.8 * corrupt);
      g.lineWidth = lw(2.4);
      const cracks = Math.round(3 + 9 * corrupt);
      for (let k = 0; k < cracks; k++) {
        const a = seeded(seed, `fc${k}`) * Math.PI * 2;
        let r0 = FR + lw(7);
        g.beginPath();
        g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
        for (let j = 1; j <= 4; j++) {
          r0 -= lw(8);
          const aj = a + (seeded(seed, `fc${k}_${j}`) - 0.5) * 0.03;
          g.lineTo(x + Math.cos(aj) * r0, y + Math.sin(aj) * r0);
        }
        g.stroke();
      }
    }
  }
}

/** 糸：たわんだ曲線・ちぎれた糸・光る糸 */
function drawThreads({ g, x, y, seed, L, T, P, open, lostOf, rich, lw, corrupt, goldHi, glow }) {

  // ---- 糸 ----
  const curve = (pa, pb, sag) => {
    const mx = (pa.x + pb.x) / 2;
    const my = (pa.y + pb.y) / 2;
    const d = Math.hypot(x - mx, y - my) || 1;
    const len = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    return { x: mx + ((x - mx) / d) * len * sag, y: my + ((y - my) / d) * len * sag };
  };
  const qp = (pa, c, pb, u) => ({ x: (1 - u) * (1 - u) * pa.x + 2 * (1 - u) * u * c.x + u * u * pb.x, y: (1 - u) * (1 - u) * pa.y + 2 * (1 - u) * u * c.y + u * u * pb.y });
  const lits = [];
  const broken = [];
  L.edges.forEach(([a, b], k) => {
    const pa = P(L.byId[a]);
    const pb = P(L.byId[b]);
    const sag = 0.04 + 0.05 * seeded(seed, `sag${k}`);
    const c = curve(pa, pb, sag);
    if (open(a) && open(b)) { lits.push({ pa, pb, c, k }); return; }
    // 吸われた糸：片方が吸われていて、もう片方が開いている（吸われている）
    if ((lostOf(a) || lostOf(b)) && (open(a) || lostOf(a)) && (open(b) || lostOf(b))) { broken.push({ pa, pb, c, k }); return; }
    g.strokeStyle = rgba(mix('#b89a5a', '#7a5070', corrupt), 0.2);
    g.lineWidth = lw(1.6);
    g.beginPath();
    g.moveTo(pa.x, pa.y);
    g.quadraticCurveTo(c.x, c.y, pb.x, pb.y);
    g.stroke();
  });
  // ちぎれた糸：両端から途中まで、桃色に濁って、切れ目から垂れる
  for (const e of broken) {
    const cut = 0.38 + 0.24 * seeded(seed, `cut${e.k}`);
    g.strokeStyle = rgba('#a0306a', 0.55);
    g.lineWidth = lw(2.2);
    for (const [u0, u1] of [[0, cut - 0.07], [cut + 0.07, 1]]) {
      g.beginPath();
      for (let j = 0; j <= 8; j++) {
        const q = qp(e.pa, e.c, e.pb, u0 + ((u1 - u0) * j) / 8);
        if (j) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y);
      }
      g.stroke();
    }
    if (rich) {
      for (const u of [cut - 0.07, cut + 0.07]) {
        const q = qp(e.pa, e.c, e.pb, u);
        const len = lw(10 + 10 * seeded(seed, `dl${e.k}${u}`));
        g.strokeStyle = rgba(PINK, 0.6);
        g.lineWidth = lw(1.6);
        g.beginPath();
        g.moveTo(q.x, q.y);
        g.lineTo(q.x, q.y + len);
        g.stroke();
        g.fillStyle = rgba('#ff8fc6', 0.85);
        g.beginPath();
        g.arc(q.x, q.y + len, lw(2.6), 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  if (lits.length) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const [w, a] of rich ? [[14, 0.13], [7, 0.3]] : [[7, 0.32]]) {
      g.strokeStyle = glow;
      g.globalAlpha = a * (1 - corrupt * 0.35);
      g.lineWidth = lw(w);
      g.beginPath();
      for (const e of lits) { g.moveTo(e.pa.x, e.pa.y); g.quadraticCurveTo(e.c.x, e.c.y, e.pb.x, e.pb.y); }
      g.stroke();
    }
    g.globalAlpha = 0.95;
    g.strokeStyle = goldHi;
    g.lineWidth = lw(2);
    g.beginPath();
    for (const e of lits) { g.moveTo(e.pa.x, e.pa.y); g.quadraticCurveTo(e.c.x, e.c.y, e.pb.x, e.pb.y); }
    g.stroke();
    if (rich) {
      for (const e of lits) {
        const inward = Math.hypot(e.pa.x - x, e.pa.y - y) <= Math.hypot(e.pb.x - x, e.pb.y - y);
        const u0 = (T * 0.4 + seeded(seed, `fl${e.k}`)) % 1;
        const q = qp(e.pa, e.c, e.pb, inward ? u0 : 1 - u0);
        const fade = Math.sin(u0 * Math.PI);
        g.globalAlpha = 0.9 * fade;
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(q.x, q.y, lw(3), 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 0.35 * fade;
        g.fillStyle = glow;
        g.beginPath();
        g.arc(q.x, q.y, lw(9), 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }
}

/** ノード：金の台座の宝石 */
function drawNodes({ g, scale, seed, hover, L, info, T, P, rich, lw, corrupt, gold, goldHi }) {

  // ---- ノード：金の台座の宝石 ----
  const facets = (n) => (n.kind === 'bridge' || n.kind === 'deepBridge' ? 4 : n.kind === 'deepKey' ? 8 : n.kind === 'rare' || n.kind === 'socket' ? 6 : n.kind === 'fin' ? 5 : n.kind === 'guard' ? 6 : 0);
  const shapePath = (n, p, r, rot = 0) => {
    const f = facets(n);
    g.beginPath();
    if (!f) { g.arc(p.x, p.y, r, 0, Math.PI * 2); return; }
    const off = f === 4 ? -Math.PI / 2 : f === 8 ? Math.PI / 8 : -Math.PI / 2;
    for (let k = 0; k < f; k++) {
      const a = (k * Math.PI * 2) / f + off + rot;
      if (k) g.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); else g.moveTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
    }
    g.closePath();
  };
  for (const n of L.nodes) {
    if (n.kind === 'center') continue;
    const it = info[n.id];
    const p = P(n);
    const got = it.got;
    const lost = !got && it.lost;
    const col = it.color ?? '#ff8fd0';
    const r = Math.max(nodeRadius(n.kind) * scale, 1.6);   // 小さく見えるときも、色の粒は見えるように
    const small = r < 5;
    g.save();
    if (n.kind === 'star') {
      g.fillStyle = '#ffdb54';
      if (!small) {
        g.shadowBlur = r;
        g.shadowColor = '#ffab35';
      }
      g.strokeStyle = '#fff9dc';
      g.lineWidth = 1;
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5 - Math.PI / 2, d = r * (i % 2 ? 0.54 : 1.37);
        g.lineTo(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d);
      }
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
      continue;
    }
    if (got) {
      // 色の光（脈打つ）
      const beat = 0.5 + 0.5 * Math.sin(T * 2 + seeded(seed, `bt${n.id}`) * 6.28);
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = (rich ? 0.22 + 0.12 * beat : 0.3) * (1 - corrupt * 0.3);
      g.fillStyle = col;
      g.beginPath();
      g.arc(p.x, p.y, r * (1.7 + 0.2 * beat), 0, Math.PI * 2);
      g.fill();
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
    }
    // 台座（金の縁）
    const bez = r * 1.18;
    if (!small) {
      const bg = g.createLinearGradient(p.x, p.y - bez, p.x, p.y + bez);
      if (lost) { bg.addColorStop(0, '#5a3a48'); bg.addColorStop(1, '#1e0c16'); }
      else if (got) { bg.addColorStop(0, goldHi); bg.addColorStop(0.45, gold); bg.addColorStop(1, GOLD_DK); }
      else { bg.addColorStop(0, '#6a5838'); bg.addColorStop(1, '#2a2012'); }
      shapePath(n, p, bez);
      g.fillStyle = bg;
      g.fill();
      g.strokeStyle = rgba('#140a02', 0.85);
      g.lineWidth = lw(1.4);
      g.stroke();
    }
    // 中の石
    if (lost) {
      // 割れて空になった台座：暗いくぼみ・ひび・桃色のしみと垂れ
      shapePath(n, p, r);
      g.fillStyle = '#0e050b';
      g.fill();
      if (!small) {
        g.strokeStyle = rgba(PINK, 0.75);
        g.lineWidth = lw(1.3);
        for (let k = 0; k < 3; k++) {
          const a = seeded(seed, `ck${n.id}${k}`) * Math.PI * 2;
          g.beginPath();
          g.moveTo(p.x, p.y);
          const m1 = { x: p.x + Math.cos(a + 0.3) * r * 0.5, y: p.y + Math.sin(a + 0.3) * r * 0.5 };
          g.lineTo(m1.x, m1.y);
          g.lineTo(p.x + Math.cos(a) * r * 1.05, p.y + Math.sin(a) * r * 1.05);
          g.stroke();
        }
        drawIcon(g, it.icon, p.x, p.y, r * 0.55, rgba(col, 0.28));
      }
      // しみと垂れ（その色が、桃色に濁って垂れている）
      const stain = mix(col, PINK, 0.6);
      g.fillStyle = rgba(stain, 0.55);
      g.beginPath();
      g.ellipse(p.x, p.y + r * 0.95, r * 0.95, r * 0.42, 0, 0, Math.PI * 2);
      g.fill();
      const dl = r * (1.2 + 0.8 * seeded(seed, `dd${n.id}`)) * (0.85 + 0.15 * Math.sin(T * 1.4 + p.x));
      g.fillStyle = rgba(stain, 0.8);
      g.beginPath();
      g.roundRect(p.x - r * 0.12, p.y + r * 0.9, r * 0.24, dl, r * 0.12);
      g.fill();
      g.beginPath();
      g.arc(p.x, p.y + r * 0.9 + dl, r * 0.24, 0, Math.PI * 2);
      g.fill();
    } else if (got) {
      // カットした宝石：明るい上 → 色 → 暗い下。面のすじ・テーブル・つや
      const gr = g.createRadialGradient(p.x - r * 0.3, p.y - r * 0.35, r * 0.05, p.x, p.y, r);
      gr.addColorStop(0, mix(col, '#ffffff', 0.75));
      gr.addColorStop(0.45, col);
      gr.addColorStop(1, mix(col, '#000000', 0.55));
      shapePath(n, p, r);
      g.fillStyle = gr;
      g.fill();
      if (!small) {
        const fn = facets(n) || 8;
        g.strokeStyle = rgba('#ffffff', 0.32);
        g.lineWidth = lw(0.9);
        g.beginPath();
        for (let k = 0; k < fn; k++) {
          const a = (k * Math.PI * 2) / fn - Math.PI / 2;
          g.moveTo(p.x + Math.cos(a) * r * 0.5, p.y + Math.sin(a) * r * 0.5);
          g.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
        }
        g.stroke();
        shapePath(n, p, r * 0.5);
        if (!facets(n)) { g.beginPath(); for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4 - Math.PI / 2; if (k) g.lineTo(p.x + Math.cos(a) * r * 0.5, p.y + Math.sin(a) * r * 0.5); else g.moveTo(p.x + Math.cos(a) * r * 0.5, p.y + Math.sin(a) * r * 0.5); } g.closePath(); }
        g.fillStyle = rgba(mix(col, '#ffffff', 0.4), 0.35);
        g.fill();
        g.stroke();
        drawIcon(g, it.icon, p.x, p.y, r * 0.5, rgba('#fffaf0', 0.95));
        g.fillStyle = 'rgba(255,255,255,0.7)';
        g.beginPath();
        g.ellipse(p.x - r * 0.4, p.y - r * 0.45, r * 0.24, r * 0.11, -0.6, 0, Math.PI * 2);
        g.fill();
      }
    } else {
      // まだ：くもった石（色はうっすら）
      shapePath(n, p, r);
      g.fillStyle = rich ? mix(col, '#0a0a14', 0.82) : rgba(col, 0.25);
      g.fill();
      if (!small) {
        g.strokeStyle = rgba(col, 0.35);
        g.lineWidth = lw(1.2);
        g.stroke();
        drawIcon(g, it.icon, p.x, p.y, r * 0.55, rgba(col, 0.5));
      }
    }
    if (it.equipped) {
      g.lineWidth = Math.max(1.5, 3 * scale);
      g.strokeStyle = GOLD;
      g.beginPath();
      g.arc(p.x, p.y, bez + 9 * scale, 0, Math.PI * 2);
      g.stroke();
    }
    if (hover === n.id) {
      g.lineWidth = Math.max(1.5, 3 * scale);
      g.strokeStyle = '#ffffff';
      g.beginPath();
      g.arc(p.x, p.y, bez + 5 * scale, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
  }
}

/**
 * 勇者のウェブを描く（文字は描かない）。引数は drawWeb と同じ。view は battle/heroWeb.js の heroWebView
 */
export function drawHeroWeb(g, view, { x, y, scale = 1, seed = '', hover = null, hide = null, time = null } = {}) {
  const L = heroLayout(view.stars);
  const info = Object.fromEntries(L.nodes.map((n) => [n.id, webNodeInfo(view, n.id, seed)]));
  if (hide?.size) for (const id of hide) if (info[id]) info[id] = { ...info[id], got: false };
  const T = time ?? nowSec();
  const P = (n) => ({ x: x + n.x * scale, y: y + n.y * scale });
  const open = (id) => (id === 'c' ? true : info[id]?.got);
  const lostOf = (id) => Boolean(info[id]?.lost);
  const screenR = L.radius * scale;
  const rich = screenR >= 70;
  const lw = (v) => Math.max(0.7, v * scale);
  // 吸われた割合 → くすみ（0〜1）
  const corrupt = Math.min(1, (view?.lostRatio ?? 0) * 1.8);
  const gold = mix(GOLD, '#7a6a55', corrupt * 0.75);
  const goldHi = mix(GOLD_HI, '#c9a7b4', corrupt * 0.7);
  const glow = gold;
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  drawBack({ g, x, y, scale, seed, T, screenR, rich, lw, corrupt, gold, goldHi });
  drawThreads({ g, x, y, seed, L, T, P, open, lostOf, rich, lw, corrupt, goldHi, glow });
  drawNodes({ g, scale, seed, hover, L, info, T, P, rich, lw, corrupt, gold, goldHi });

  // ---- 中央：盾・剣・王冠の紋章 ----
  drawCrest(g, P(L.byId.c), nodeRadius('center') * scale * 1.35, { got: info.c?.got, corrupt, gold, goldHi, T, rich, hover: hover === 'c', lw });
  g.restore();
}

/** 中央の紋章 */
function drawCrest(g, c, R, { got, corrupt, gold, goldHi, T, rich, hover, lw }) {
  g.save();
  g.translate(c.x, c.y);
  if (rich) {
    // 後光（ゆっくり回る、金の点の輪）
    for (const [rr, n, dir] of [[R * 1.55, 16, 1], [R * 1.95, 24, -1]]) {
      g.fillStyle = rgba(gold, got ? 0.85 : 0.3);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + T * 0.25 * dir;
        g.beginPath();
        g.arc(Math.cos(a) * rr, Math.sin(a) * rr, lw(k % 4 === 0 ? 2.8 : 1.4), 0, Math.PI * 2);
        g.fill();
      }
    }
    g.save();
    g.globalCompositeOperation = 'lighter';
    const hl = g.createRadialGradient(0, 0, 0, 0, 0, R * 2.2);
    hl.addColorStop(0, rgba(gold, got ? 0.35 : 0.12));
    hl.addColorStop(1, rgba(gold, 0));
    g.fillStyle = hl;
    g.beginPath();
    g.arc(0, 0, R * 2.2, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  // 盾
  const shield = (s) => {
    g.beginPath();
    g.moveTo(-0.78 * s, -0.7 * s);
    g.quadraticCurveTo(0, -0.95 * s, 0.78 * s, -0.7 * s);
    g.lineTo(0.74 * s, 0.05 * s);
    g.quadraticCurveTo(0.6 * s, 0.7 * s, 0, 1.0 * s);
    g.quadraticCurveTo(-0.6 * s, 0.7 * s, -0.74 * s, 0.05 * s);
    g.closePath();
  };
  const fr = g.createLinearGradient(0, -R, 0, R);
  fr.addColorStop(0, goldHi);
  fr.addColorStop(0.5, gold);
  fr.addColorStop(1, GOLD_DK);
  shield(R);
  g.fillStyle = fr;
  g.fill();
  g.strokeStyle = 'rgba(20,10,2,0.9)';
  g.lineWidth = lw(1.6);
  g.stroke();
  shield(R * 0.8);
  const field = g.createLinearGradient(0, -R, 0, R);
  field.addColorStop(0, mix('#3550b8', '#8a2a6a', corrupt));
  field.addColorStop(1, mix('#141c52', '#3a0a2a', corrupt));
  g.fillStyle = field;
  g.fill();
  // 剣
  g.fillStyle = '#e8eef8';
  g.beginPath();
  g.moveTo(0, -R * 0.62); g.lineTo(R * 0.09, -R * 0.48); g.lineTo(R * 0.07, R * 0.42); g.lineTo(-R * 0.07, R * 0.42); g.lineTo(-R * 0.09, -R * 0.48); g.closePath();
  g.fill();
  g.fillStyle = gold;
  g.fillRect(-R * 0.34, R * 0.36, R * 0.68, R * 0.1);
  g.fillRect(-R * 0.05, R * 0.46, R * 0.1, R * 0.26);
  g.beginPath();
  g.arc(0, R * 0.76, R * 0.07, 0, Math.PI * 2);
  g.fill();
  // 王冠（盾の上）
  const cy = -R * 1.02;
  g.fillStyle = fr;
  g.beginPath();
  g.moveTo(-R * 0.5, cy + R * 0.18);
  g.lineTo(-R * 0.55, cy - R * 0.22);
  g.lineTo(-R * 0.25, cy - R * 0.02);
  g.lineTo(0, cy - R * 0.34);
  g.lineTo(R * 0.25, cy - R * 0.02);
  g.lineTo(R * 0.55, cy - R * 0.22);
  g.lineTo(R * 0.5, cy + R * 0.18);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(20,10,2,0.9)';
  g.lineWidth = lw(1.2);
  g.stroke();
  g.fillStyle = mix('#ff3a5a', '#5a2040', corrupt);
  for (const px of [-0.55, 0, 0.55]) { g.beginPath(); g.arc(px * R, cy - (px ? 0.22 : 0.34) * R, R * 0.07, 0, Math.PI * 2); g.fill(); }
  // 吸われた：紋章にひびと、桃色の垂れ
  if (corrupt > 0.05) {
    g.strokeStyle = rgba(PINK, 0.9 * corrupt);
    g.lineWidth = lw(1.6);
    g.beginPath();
    g.moveTo(R * 0.1, -R * 0.85); g.lineTo(-R * 0.12, -R * 0.35); g.lineTo(R * 0.16, R * 0.05); g.lineTo(-R * 0.05, R * 0.55);
    if (corrupt > 0.5) { g.moveTo(-R * 0.12, -R * 0.35); g.lineTo(-R * 0.55, -R * 0.2); }
    g.stroke();
    g.fillStyle = rgba(PINK, 0.75 * corrupt);
    const dl = R * (0.3 + 0.5 * corrupt) * (0.9 + 0.1 * Math.sin(T * 1.3));
    g.beginPath();
    g.roundRect(-R * 0.05, R * 0.9, R * 0.1, dl, R * 0.05);
    g.fill();
    g.beginPath();
    g.arc(0, R * 0.9 + dl, R * 0.1, 0, Math.PI * 2);
    g.fill();
  }
  if (hover) {
    g.strokeStyle = '#ffffff';
    g.lineWidth = lw(3);
    g.beginPath();
    g.arc(0, 0, R * 1.3, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
}
