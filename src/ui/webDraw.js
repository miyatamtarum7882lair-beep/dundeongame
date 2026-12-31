// File: src/ui/webDraw.js
// スキルウェブ 1 人分の描き方（全体図・図鑑で共通。canvas に描く）。形と、ノードの中身は data/webLayout.js
//   ノードは種類ごとのアイコン（技・必殺技・パッシブ・デバフ・数値・中央）。文字は描かない（カーソルを合わせたときに出す）。
//   開いた道は赤く光る（中央から、開いたノードどうしの線）
import { drawHeroWeb } from './heroWebDraw.js';
import { seeded, nowSec } from '../core/util.js';
import { layoutFor, webNodeInfo, HERO_LAYOUT_SEED } from '../data/webLayout.js';
import { shapeRadius } from '../data/webShapes.js';

const rad = (d) => (d * Math.PI) / 180;

/** アイコンを描く（中心 x, y・大きさ r・色 col） */
const MARK_FONT = '"Noto Sans JP", "Yu Gothic UI", "Hiragino Sans", "Meiryo", sans-serif';
/** mark：素質の 1 文字（kind が 'talent' のとき） */
export function drawIcon(g, kind, x, y, r, col, mark = '素') {
  g.save();
  g.translate(x, y);
  g.fillStyle = col;
  g.strokeStyle = col;
  g.lineWidth = Math.max(1, r * 0.18);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const s = r;
  g.beginPath();
  if (kind === 'skill') {   // いなずま
    g.moveTo(0.15 * s, -0.75 * s); g.lineTo(-0.4 * s, 0.1 * s); g.lineTo(0.02 * s, 0.1 * s); g.lineTo(-0.15 * s, 0.75 * s); g.lineTo(0.45 * s, -0.12 * s); g.lineTo(0.03 * s, -0.12 * s); g.closePath(); g.fill();
  } else if (kind === 'ult') {   // とげのある星
    for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8 - Math.PI / 2; const rr = i % 2 ? 0.32 * s : 0.8 * s; if (i) g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    g.closePath(); g.fill();
  } else if (kind === 'passive') {   // 盾
    g.moveTo(0, -0.72 * s); g.lineTo(0.6 * s, -0.45 * s); g.lineTo(0.5 * s, 0.25 * s); g.lineTo(0, 0.75 * s); g.lineTo(-0.5 * s, 0.25 * s); g.lineTo(-0.6 * s, -0.45 * s); g.closePath(); g.fill();
  } else if (kind === 'debuff') {   // しずく
    g.moveTo(0, -0.75 * s); g.quadraticCurveTo(0.65 * s, 0.05 * s, 0.45 * s, 0.38 * s); g.arc(0, 0.28 * s, 0.45 * s, 0.2, Math.PI - 0.2); g.quadraticCurveTo(-0.65 * s, 0.05 * s, 0, -0.75 * s); g.fill();
  } else if (kind === 'stat') {   // ＋
    g.lineWidth = Math.max(1, r * 0.3);
    g.moveTo(-0.5 * s, 0); g.lineTo(0.5 * s, 0); g.moveTo(0, -0.5 * s); g.lineTo(0, 0.5 * s); g.stroke();
  } else if (kind === 'core') {   // ハート
    g.moveTo(0, 0.7 * s); g.bezierCurveTo(-0.9 * s, 0, -0.55 * s, -0.8 * s, 0, -0.35 * s); g.bezierCurveTo(0.55 * s, -0.8 * s, 0.9 * s, 0, 0, 0.7 * s); g.fill();
  } else if (kind === 'link') {   // 結ばれた輪 2 つ
    g.arc(-0.25 * s, 0, 0.42 * s, 0, Math.PI * 2); g.moveTo(0.67 * s, 0); g.arc(0.25 * s, 0, 0.42 * s, 0, Math.PI * 2); g.stroke();
  } else if (kind === 'weapon') {   // 剣
    g.lineWidth = Math.max(1, r * 0.22);
    g.moveTo(-0.55 * s, 0.55 * s); g.lineTo(0.6 * s, -0.6 * s); g.stroke();
    g.beginPath(); g.moveTo(-0.55 * s, 0.1 * s); g.lineTo(-0.1 * s, 0.55 * s); g.stroke();
  } else if (kind === 'item') {   // 小瓶
    g.moveTo(-0.18 * s, -0.7 * s); g.lineTo(0.18 * s, -0.7 * s); g.lineTo(0.18 * s, -0.3 * s); g.lineTo(0.5 * s, 0.1 * s); g.arc(0, 0.25 * s, 0.5 * s, -0.3, Math.PI + 0.3); g.lineTo(-0.18 * s, -0.3 * s); g.closePath(); g.fill();
  } else if (kind === 'rare') {   // 宝石
    g.moveTo(-0.6 * s, -0.2 * s); g.lineTo(-0.3 * s, -0.6 * s); g.lineTo(0.3 * s, -0.6 * s); g.lineTo(0.6 * s, -0.2 * s); g.lineTo(0, 0.7 * s); g.closePath(); g.fill();
  } else if (kind === 'knot') {   // 三つの輪の結び目（2026-12-11）
    for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3; g.moveTo(Math.cos(a) * 0.38 * s + 0.36 * s, Math.sin(a) * 0.38 * s); g.arc(Math.cos(a) * 0.38 * s, Math.sin(a) * 0.38 * s, 0.36 * s, 0, Math.PI * 2); }
    g.stroke();
  } else if (kind === 'edge') {   // 尖り：細い、とがったひし形
    g.moveTo(0, -0.85 * s); g.lineTo(0.3 * s, 0); g.lineTo(0, 0.85 * s); g.lineTo(-0.3 * s, 0); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-0.7 * s, 0); g.lineTo(-0.42 * s, 0); g.moveTo(0.42 * s, 0); g.lineTo(0.7 * s, 0); g.stroke();
  } else if (kind === 'dense') {   // 濃くする：管（中身が、下にたまっている）
    g.lineWidth = Math.max(1, r * 0.16);
    g.moveTo(-0.3 * s, -0.7 * s); g.lineTo(-0.3 * s, 0.4 * s); g.arc(0, 0.4 * s, 0.3 * s, Math.PI, 0, true); g.lineTo(0.3 * s, -0.7 * s); g.stroke();
    g.beginPath(); g.moveTo(-0.3 * s, 0); g.lineTo(-0.3 * s, 0.4 * s); g.arc(0, 0.4 * s, 0.3 * s, Math.PI, 0, true); g.lineTo(0.3 * s, 0); g.closePath(); g.fill();
  } else if (kind === 'lick') {   // 耳舐め魔法：耳と、音の波
    g.lineWidth = Math.max(1, r * 0.2);
    g.arc(-0.1 * s, -0.1 * s, 0.5 * s, -Math.PI * 0.95, Math.PI * 0.35); g.quadraticCurveTo(0.05 * s, 0.75 * s, -0.35 * s, 0.6 * s); g.stroke();
    g.beginPath(); g.arc(-0.1 * s, -0.1 * s, 0.2 * s, -Math.PI * 0.8, Math.PI * 0.3); g.stroke();
    g.beginPath(); g.arc(0.55 * s, -0.1 * s, 0.3 * s, -0.9, 0.9); g.stroke();
  } else if (kind === 'kick') {   // 金的：下から突き上げる山形と、はじける点
    g.lineWidth = Math.max(1, r * 0.24);
    g.moveTo(-0.55 * s, 0.6 * s); g.lineTo(0, 0.05 * s); g.lineTo(0.55 * s, 0.6 * s); g.stroke();
    g.beginPath(); g.arc(0, -0.45 * s, 0.24 * s, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(-0.5 * s, -0.5 * s, 0.1 * s, 0, Math.PI * 2); g.arc(0.5 * s, -0.5 * s, 0.1 * s, 0, Math.PI * 2); g.fill();
  } else if (kind === 'knead') {   // もみほぐし：両がわから、はさむ手（かっこ 2 つ）と、まん中の玉
    g.lineWidth = Math.max(1, r * 0.22);
    g.arc(-0.2 * s, 0, 0.6 * s, Math.PI * 0.62, Math.PI * 1.38); g.stroke();
    g.beginPath(); g.arc(0.2 * s, 0, 0.6 * s, -Math.PI * 0.38, Math.PI * 0.38); g.stroke();
    g.beginPath(); g.arc(0, 0, 0.26 * s, 0, Math.PI * 2); g.fill();
  } else if (kind === 'talent' || kind?.length <= 2) {   // 素質：1 文字。覚えたスキルの記号（✚・⚡ など）も（2026-12-31。前は、失った札の左が空いていた）
    if (kind !== 'talent') mark = kind;
    g.font = `900 ${Math.max(6, Math.round(s * 1.75))}px ${MARK_FONT}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(mark, 0, s * 0.08);
  } else if (kind === 'lineage') {   // かんむり
    g.moveTo(-0.7 * s, 0.45 * s); g.lineTo(-0.7 * s, -0.35 * s); g.lineTo(-0.35 * s, 0.05 * s); g.lineTo(0, -0.6 * s); g.lineTo(0.35 * s, 0.05 * s); g.lineTo(0.7 * s, -0.35 * s); g.lineTo(0.7 * s, 0.45 * s); g.closePath(); g.fill();
  }
  g.restore();
}

/** ノードの大きさ（ウェブの座標） */
export function nodeRadius(kind) {
  if (kind === 'star') return 31;
  return kind === 'center' ? 32 : kind === 'deepKey' ? 31 : kind === 'bridge' || kind === 'rare' || kind === 'deepBridge' ? 27 : kind === 'major' || kind === 'outer' || kind === 'deep' ? 23 : kind === 'rimKey' ? 25 : kind === 'socket' ? 19 : kind === 'fin' || kind === 'guard' || kind === 'rim' ? 18 : kind === 'edge' ? 16 : 14;
}

/** 画面でこの半径より小さいウェブは、軽い描き方（動かない）。動かないので、絵にして使い回せる（ui/densityFeedFx.js の窓） */
export const RICH_R = 70;
/** うしろ：桃色のもやと、地の糸 */
function drawBack({ g, x, y, scale, ghost, seed, L, RED, screenR, rich, lw }) {
  // ---- うしろ：桃色のもや・螺旋の捕らえ糸 ----
  if (rich) {
    const hazeR = screenR * (L.silk ? 1.4 : 1.05);
    const haze = g.createRadialGradient(x, y, 0, x, y, hazeR);
    haze.addColorStop(0, `${RED}2e`);
    haze.addColorStop(0.45, 'rgba(255,79,163,0.07)');
    haze.addColorStop(1, 'rgba(255,79,163,0)');
    g.fillStyle = haze;
    g.beginPath();
    g.arc(x, y, hazeR, 0, Math.PI * 2);
    g.fill();
  }
  if (L.silk && !ghost && screenR >= 40) {   // 地の糸：外枠まで張る（2026-12-25。前は、内がわだけの、まるい螺旋）
    g.beginPath();
    for (const [p, q] of L.silk.spokes) { g.moveTo(x + p.x * scale, y + p.y * scale); g.lineTo(x + q.x * scale, y + q.y * scale); }
    for (const [p, c, q] of L.silk.rings) { g.moveTo(x + p.x * scale, y + p.y * scale); g.quadraticCurveTo(x + c.x * scale, y + c.y * scale, x + q.x * scale, y + q.y * scale); }
    g.strokeStyle = 'rgba(255,206,230,0.13)';
    g.lineWidth = lw(1.4);
    g.stroke();
  } else if (rich) {
    g.strokeStyle = 'rgba(255,214,236,0.07)';
    g.lineWidth = lw(1.2);
    const turns = 5;
    const steps = 140;
    g.beginPath();
    for (let k = 0; k <= steps; k++) {
      const u = k / steps;
      const ang = u * turns * Math.PI * 2 + seeded(seed, 'spi') * 6;
      const rr = screenR * (0.12 + 0.8 * u) * (1 + 0.04 * Math.sin(ang * 6));   // 6 本の糸のあいだで、少しずつたわむ
      const px = x + Math.cos(ang) * rr;
      const py = y + Math.sin(ang) * rr;
      if (k) g.lineTo(px, py); else g.moveTo(px, py);
    }
    g.stroke();
  }
}

/** 外枠：その子の形 */
function drawOutline({ g, x, y, scale, ghost, L, info, RED, rich, lw }) {
  // ---- 外枠（2026-12-20）：その子の形（ハート・星・花……）。縁のノードが、ぜんぶ開くと、金色に光る ----
  if (L.outline) {
    const rimIds = L.nodes.filter((n) => n.onRim).map((n) => n.id);
    const gotN = ghost ? 0 : rimIds.filter((id) => info[id]?.got).length;
    const full = gotN === rimIds.length;
    g.save();
    g.lineJoin = 'round';
    g.beginPath();
    L.outline.forEach((q, k) => { const px = x + q.x * scale; const py = y + q.y * scale; if (k) g.lineTo(px, py); else g.moveTo(px, py); });
    g.closePath();
    if (rich && !ghost) {
      g.fillStyle = full ? 'rgba(255,211,107,0.05)' : `${RED}0a`;
      g.fill();
      g.strokeStyle = full ? 'rgba(255,211,107,0.3)' : `${RED}22`;
      g.lineWidth = lw(full ? 16 : 10);
      g.stroke();
    }
    g.strokeStyle = ghost ? 'rgba(255,255,255,0.05)' : full ? '#ffd36b' : 'rgba(255,214,236,0.22)';
    g.lineWidth = lw(full ? 3 : 2);
    g.stroke();
    // となり合う縁のノードが、両方開いていれば、そのあいだの外枠が、光る
    if (!ghost && gotN && !full) {
      const ring = L.nodes.filter((n) => n.onRim).map((n) => ({ id: n.id, a: (Math.atan2(n.y, n.x) * 180) / Math.PI })).sort((p, q) => p.a - q.a);
      g.beginPath();
      ring.forEach((p, k) => {
        const q = ring[(k + 1) % ring.length];
        if (!info[p.id]?.got || !info[q.id]?.got) return;
        const end = q.a > p.a ? q.a : q.a + 360;
        for (let d = p.a; d <= end + 0.01; d += Math.min(2, Math.max(0.5, end - d) || 2)) {
          const rr = shapeRadius(L.shape, d) * scale;
          const px = x + Math.cos(rad(d)) * rr;
          const py = y + Math.sin(rad(d)) * rr;
          if (d === p.a) g.moveTo(px, py); else g.lineTo(px, py);
          if (d >= end) break;
        }
      });
      g.globalCompositeOperation = 'lighter';
      g.strokeStyle = RED; g.globalAlpha = 0.3; g.lineWidth = lw(9); g.stroke();
      g.globalAlpha = 0.95; g.strokeStyle = '#ffd0dc'; g.lineWidth = lw(2); g.stroke();
    }
    g.restore();
  }
}

/** 糸：たわんだ曲線・光の帯 */
function drawThreads({ g, x, y, scale, ghost, seed, L, T, P, open, RED, PREV, rich, lw }) {
  // ---- 糸：たわんだ曲線（中央へ少したるむ） ----
  const curve = (pa, pb, sag) => {
    const mx = (pa.x + pb.x) / 2;
    const my = (pa.y + pb.y) / 2;
    const dx = x - mx;
    const dy = y - my;
    const d = Math.hypot(dx, dy) || 1;
    const len = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    return { x: mx + (dx / d) * len * sag, y: my + (dy / d) * len * sag };
  };
  const qp = (pa, c, pb, u) => ({ x: (1 - u) * (1 - u) * pa.x + 2 * (1 - u) * u * c.x + u * u * pb.x, y: (1 - u) * (1 - u) * pa.y + 2 * (1 - u) * u * c.y + u * u * pb.y });
  const lits = [];
  L.edges.forEach(([a, b], k) => {
    const pa = P(L.byId[a]);
    const pb = P(L.byId[b]);
    const lit = !ghost && open(a) && open(b);
    const sag = 0.04 + 0.05 * seeded(seed, `sag${k}`);
    const c = curve(pa, pb, sag);
    if (lit) { lits.push({ pa, pb, c, k, a }); return; }
    g.strokeStyle = ghost ? 'rgba(255,255,255,0.06)' : PREV ? `${PREV}55` : 'rgba(255,255,255,0.15)';
    g.lineWidth = lw(1.8);
    g.beginPath();
    g.moveTo(pa.x, pa.y);
    g.quadraticCurveTo(c.x, c.y, pb.x, pb.y);
    g.stroke();
    if (rich) {
      // 2 本目の細い糸（少しずれて）と、露の粒
      g.strokeStyle = 'rgba(255,255,255,0.06)';
      g.lineWidth = lw(1);
      g.beginPath();
      g.moveTo(pa.x, pa.y);
      g.quadraticCurveTo(c.x + 3 * scale, c.y + 3 * scale, pb.x, pb.y);
      g.stroke();
      const dews = 1 + Math.floor(seeded(seed, `dw${k}`) * 2);
      for (let j = 0; j < dews; j++) {
        const u = 0.25 + 0.5 * seeded(seed, `du${k}_${j}`);
        const q = qp(pa, c, pb, u);
        const tw = 0.5 + 0.5 * Math.sin(T * 1.3 + k * 1.7 + j);
        g.fillStyle = `rgba(220,235,255,${(0.18 + 0.22 * tw).toFixed(3)})`;
        g.beginPath();
        g.arc(q.x, q.y + 1.5 * scale, lw(2.2), 0, Math.PI * 2);
        g.fill();
      }
    }
  });
  // 開いた糸：光の帯（重ねて明るく）→ 芯 → 流れる光の粒
  if (lits.length) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const pass of rich ? [[12, 0.16], [6, 0.32]] : [[7, 0.3]]) {
      g.strokeStyle = RED;
      g.globalAlpha = pass[1];
      g.lineWidth = lw(pass[0]);
      g.beginPath();
      for (const e of lits) { g.moveTo(e.pa.x, e.pa.y); g.quadraticCurveTo(e.c.x, e.c.y, e.pb.x, e.pb.y); }
      g.stroke();
    }
    g.globalAlpha = 0.95;
    g.strokeStyle = '#ffd0dc';
    g.lineWidth = lw(1.8);
    g.beginPath();
    for (const e of lits) { g.moveTo(e.pa.x, e.pa.y); g.quadraticCurveTo(e.c.x, e.c.y, e.pb.x, e.pb.y); }
    g.stroke();
    if (rich) {
      // 中央から外へ流れる光の粒（糸ごとに、ずらして）
      for (const e of lits) {
        const inward = Math.hypot(e.pa.x - x, e.pa.y - y) <= Math.hypot(e.pb.x - x, e.pb.y - y);
        const u0 = (T * 0.45 + seeded(seed, `fl${e.k}`)) % 1;
        const u = inward ? u0 : 1 - u0;
        const q = qp(e.pa, e.c, e.pb, u);
        const fade = Math.sin(u0 * Math.PI);
        g.globalAlpha = 0.85 * fade;
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(q.x, q.y, lw(3), 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 0.35 * fade;
        g.fillStyle = RED;
        g.beginPath();
        g.arc(q.x, q.y, lw(8), 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }
}

/** ノード：宝石 */
function drawNodes({ g, scale, ghost, seed, hover, L, info, T, P, RED, PREV, rich, lw }) {
  // ---- ノード：宝石 ----
  const shapePath = (n, p, r) => {
    g.beginPath();
    if (n.kind === 'bridge' || n.kind === 'deepBridge') { g.moveTo(p.x, p.y - r); g.lineTo(p.x + r, p.y); g.lineTo(p.x, p.y + r); g.lineTo(p.x - r, p.y); g.closePath(); } else if (n.kind === 'deepKey') { for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4 + Math.PI / 8; if (k) g.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); else g.moveTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); } g.closePath(); } else if (n.kind === 'rare' || n.kind === 'socket') { for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3 - Math.PI / 2; if (k) g.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); else g.moveTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); } g.closePath(); } else g.arc(p.x, p.y, r, 0, Math.PI * 2);
  };
  for (const n of L.nodes) {
    const it = info[n.id];
    const p = P(n);
    const got = !ghost && it.got;
    const r = nodeRadius(n.kind) * scale;
    const ring = got ? (n.kind === 'socket' ? '#7ff0ff' : RED) : null;
    g.save();
    if (got && rich) {
      // 脈打つ光の輪（ノードごとに、ずらして）
      const beat = 0.5 + 0.5 * Math.sin(T * 2.2 + seeded(seed, `bt${n.id}`) * 6.28);
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.18 + 0.14 * beat;
      g.fillStyle = ring;
      g.beginPath();
      g.arc(p.x, p.y, r * (1.55 + 0.2 * beat), 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 0.3;
      g.beginPath();
      g.arc(p.x, p.y, r * 1.22, 0, Math.PI * 2);
      g.fill();
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
    } else if (got) { g.shadowColor = ring; g.shadowBlur = 10 * scale; }
    // 地の色：暗い縁 → 色の層 → 内側の明るい層
    shapePath(n, p, r);
    g.fillStyle = ghost ? 'rgba(40,32,48,0.45)' : got ? '#3a0d1c' : '#17111d';
    g.fill();
    g.shadowBlur = 0;
    if (!ghost && rich) {
      shapePath(n, { x: p.x, y: p.y + r * 0.08 }, r * 0.74);
      g.fillStyle = got ? `${ring}55` : `${it.color}14`;
      g.fill();
      if (got) {
        shapePath(n, { x: p.x, y: p.y - r * 0.12 }, r * 0.42);
        g.fillStyle = `${ring}40`;
        g.fill();
      }
    }
    shapePath(n, p, r);
    g.lineWidth = lw(got ? 3.2 : 1.8);
    g.strokeStyle = ghost ? 'rgba(255,255,255,0.07)' : got ? ring : PREV ? `${PREV}aa` : `${it.color}66`;   // 奪った力の枠は、水色に光る
    if (n.kind === 'socket' && !got && !ghost) g.setLineDash([4 * scale, 3 * scale]);
    g.stroke();
    g.setLineDash([]);
    if (got && rich) {   // 縁の内側の、細い明るい線
      shapePath(n, p, r * 0.86);
      g.lineWidth = lw(1);
      g.strokeStyle = 'rgba(255,230,240,0.45)';
      g.stroke();
    }
    if (it.equipped) {   // 持っていくレアスキル：金の二重の輪
      g.lineWidth = Math.max(1.5, 3 * scale);
      g.strokeStyle = '#ffd36b';
      g.beginPath();
      g.arc(p.x, p.y, r + 11 * scale, 0, Math.PI * 2);
      g.stroke();
    }
    if (hover === n.id) {
      g.lineWidth = Math.max(1.5, 3 * scale);
      g.strokeStyle = '#ffffff';
      g.beginPath();
      g.arc(p.x, p.y, r + 6 * scale, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
    if (!ghost && r >= 5) drawIcon(g, it.icon, p.x, p.y, r * 0.62, got ? it.color : `${it.color}88`, it.mark ?? undefined);
    if (got && rich && r >= 6) {   // 上のつや
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.beginPath();
      g.ellipse(p.x - r * 0.38, p.y - r * 0.45, r * 0.26, r * 0.13, -0.6, 0, Math.PI * 2);
      g.fill();
    }
  }
}

/**
 * 1 人分のウェブを描く（文字は描かない）。o.x, o.y：中央の位置（画面）。o.scale：大きさ。o.ghost：まだいない子（暗い影）
 * o.seed：形のゆらぎ（子の ID）。o.hover：カーソルの下のノードの ID
 * o.hide：まだ光らせないノードの ID（Set。進んだ演出で、1 つずつ光らせるため）
 * o.time：動き（糸を流れる光・ノードの脈・中央の紋）の時刻（秒。無ければ、いまの時刻）
 * 2026-12-11：絵を凝らした。くもの糸はたわみ（中央へ少したるむ）、開いた糸は、やわらかな光の帯 ＋ 芯 ＋ 中央から外へ流れる光の粒。
 *   開いていない糸は、細い 2 本の糸と、露の粒。ノードは宝石（暗い縁・色の層・上のつや）で、開いたノードは、ゆっくり脈打つ光の輪。
 *   中央は、ゆっくり回る点の紋。うしろに、桃色のもやと、うすい螺旋の糸（捕らえ糸）。
 *   画面の上で小さいウェブ（半径 70px 未満）は、軽い描き方（もや・露・流れる光・つやを省く）
 */
export function drawWeb(g, view, { x, y, scale = 1, ghost = false, seed = '', hover = null, hide = null, time = null } = {}) {
  // 勇者のウェブ（2026-12-16）：金の額縁・紋章・色分けの宝石・吸われた跡（ui/heroWebDraw.js）
  if (view?.hero && seed === HERO_LAYOUT_SEED && !ghost) { drawHeroWeb(g, view, { x, y, scale, seed, hover, hide, time }); return; }
  const L = layoutFor(seed);
  const info = Object.fromEntries(L.nodes.map((n) => [n.id, webNodeInfo(view, n.id, seed)]));
  if (hide?.size) for (const id of hide) if (info[id]) info[id] = { ...info[id], got: false };
  const T = time ?? nowSec();
  const P = (n) => ({ x: x + n.x * scale, y: y + n.y * scale });
  const open = (id) => (id === 'c' ? true : info[id]?.got);
  const RED = view?.lapColor ?? '#ff2a3d';   // 開いたノードの色（周回：1 周目 赤・2 周目 桃色・3 周目 金）
  const PREV = view?.lapPrevColor ?? null;    // 回り終えた周の色（まだ開いていないノードの縁に、うっすら）
  const screenR = L.radius * scale;
  const rich = !ghost && screenR >= RICH_R;       // 大きく見えているときだけ、凝った描き方
  const lw = (v) => Math.max(0.8, v * scale);
  g.save();
  g.lineCap = 'round';
  drawBack({ g, x, y, scale, ghost, seed, L, RED, screenR, rich, lw });
  drawOutline({ g, x, y, scale, ghost, L, info, RED, rich, lw });
  drawThreads({ g, x, y, scale, ghost, seed, L, T, P, open, RED, PREV, rich, lw });
  drawNodes({ g, scale, ghost, seed, hover, L, info, T, P, RED, PREV, rich, lw });
  // ---- 中央の紋：ゆっくり回る点の輪（開いていれば金、閉じていれば、うすく） ----
  if (rich) {
    const c = P(L.byId.c);
    const rc = nodeRadius('center') * scale;
    const gotC = info.c?.got;
    g.save();
    g.translate(c.x, c.y);
    for (const [rr, n, dir, col] of [[rc * 1.6, 16, 1, gotC ? '#ffd36b' : 'rgba(255,214,236,0.35)'], [rc * 2.05, 24, -1, gotC ? 'rgba(255,211,107,0.55)' : 'rgba(255,214,236,0.18)']]) {
      g.fillStyle = col;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + T * 0.25 * dir;
        g.beginPath();
        g.arc(Math.cos(a) * rr, Math.sin(a) * rr, lw(k % 4 === 0 ? 2.6 : 1.4), 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }
  g.restore();
}

/**
 * とても小さなウェブ（半径 30px まで。2026-12-25）：外枠の形・開いた糸・開いたノードの点だけ。細かい絵（drawWeb）を縮めると、何も見えなくなるので
 *   R：半径・hide：まだ光らせないノード（Set）
 */
export function drawWebTiny(g, view, { x, y, R, seed = '', hide = null }) {
  const L = layoutFor(seed);
  const s = R / Math.max(...L.nodes.map((n) => Math.hypot(n.x, n.y)));
  const got = new Set(L.nodes.filter((n) => (n.kind === 'center' || webNodeInfo(view, n.id, seed)?.got) && !hide?.has(n.id)).map((n) => n.id));
  const col = view?.lapColor ?? '#ff2a3d';
  const line = (a, b) => { g.moveTo(x + a.x * s, y + a.y * s); g.lineTo(x + b.x * s, y + b.y * s); };
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (L.outline) {
    g.beginPath();
    L.outline.forEach((q, k) => { if (k) g.lineTo(x + q.x * s, y + q.y * s); else g.moveTo(x + q.x * s, y + q.y * s); });
    g.closePath();
    g.fillStyle = `${col}1c`;
    g.fill();
    g.strokeStyle = 'rgba(255,190,222,0.75)';
    g.lineWidth = R * 0.05;
    g.stroke();
  }
  g.strokeStyle = 'rgba(255,214,236,0.2)';
  g.lineWidth = R * 0.03;
  g.beginPath();
  for (const [a, b] of L.edges) if (!(got.has(a) && got.has(b))) line(L.byId[a], L.byId[b]);
  g.stroke();
  g.strokeStyle = col;
  g.lineWidth = R * 0.085;
  g.beginPath();
  for (const [a, b] of L.edges) if (got.has(a) && got.has(b)) line(L.byId[a], L.byId[b]);
  g.stroke();
  g.fillStyle = '#ffd9e8';
  g.beginPath();
  for (const id of got) { const n = L.byId[id]; const r = R * (id === 'c' ? 0.1 : 0.06); g.moveTo(x + n.x * s + r, y + n.y * s); g.arc(x + n.x * s, y + n.y * s, r, 0, Math.PI * 2); }
  g.fill();
  g.restore();
}

/** 糸のたわみ（drawWeb と同じ形）：a→b の糸の制御点。演出で、糸の上を動かすのに使う */
export function edgeCurve(seed, a, b, { x, y, scale = 1 }) {
  const L = layoutFor(seed);
  const k = L.edges.findIndex(([p, q]) => (p === a && q === b) || (p === b && q === a));
  const na = L.byId[a];
  const nb = L.byId[b];
  if (!na || !nb) return null;
  const pa = { x: x + na.x * scale, y: y + na.y * scale };
  const pb = { x: x + nb.x * scale, y: y + nb.y * scale };
  const sag = k >= 0 ? 0.04 + 0.05 * seeded(seed, `sag${k}`) : 0.05;
  const mx = (pa.x + pb.x) / 2;
  const my = (pa.y + pb.y) / 2;
  const d = Math.hypot(x - mx, y - my) || 1;
  const len = Math.hypot(pb.x - pa.x, pb.y - pa.y);
  const c = { x: mx + ((x - mx) / d) * len * sag, y: my + ((y - my) / d) * len * sag };
  return { pa, pb, c, at: (u) => ({ x: (1 - u) * (1 - u) * pa.x + 2 * (1 - u) * u * c.x + u * u * pb.x, y: (1 - u) * (1 - u) * pa.y + 2 * (1 - u) * u * c.y + u * u * pb.y }) };
}

/** そのノードにつながる糸の、相手のノード ID */
export function edgeNeighbors(seed, id) {
  const out = [];
  for (const [a, b] of layoutFor(seed).edges) { if (a === id) out.push(b); else if (b === id) out.push(a); }
  return out;
}

/** 画面の点が、どのノードに当たっているか（無ければ null） */
export function hitWebNode(px, py, { x, y, scale = 1, seed = '', layout = null }) {
  const L = layout ?? layoutFor(seed);
  let best = null;
  let bestD = Infinity;
  for (const n of L.nodes) {
    const d = Math.hypot(px - (x + n.x * scale), py - (y + n.y * scale));
    const r = Math.max(seed === HERO_LAYOUT_SEED ? 8 : 0, (nodeRadius(n.kind) + 6) * scale);
    if (d <= r && d < bestD) { best = n.id; bestD = d; }
  }
  return best;
}
