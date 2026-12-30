// File: src/ui/camp3d.js
// 拠点の飾り・置き物・魔法陣（2026-12-06。dungeon/baseMap.js の camp.structures・camp.fixtures・camp.circles）を、遠近の画面で、行ごとに描く。
//   ui/landmarks3d.js と同じく、奥の行から、その行のキャラより先に。主人公が後ろにいると、うすく（姿を隠さない）
//   絵：東屋は ui/isle/pavilion.js・星の火や木や灯りは ui/isle/props.js・置き物（門・棚・祭壇…）と祠・持ち場・道しるべ・燭台・天蓋・ハートのアーチは ui/baseFixtures3d.js
//   魔法陣（circles）：地面に、ゆっくり回るハートの魔法陣。行き先の部屋へ（面影の間にもある）
//   点滅はさせない（光は、ゆっくり脈打つだけ）
//   浸食の段（camp.invasion 0〜4）：東屋のハートの飾り（2〜）・星の火から東屋への飾り綱（3〜）・島じゅうの桃色のもや（4）。空・雲海・床の色は ui/isle/tint.js
//   2026-12-28：森の野営地（テント・焚き火・荷車）を、星空の浮島に作り直した
import { drawFixture, drawExtraStructure } from './baseFixtures3d.js';
import { glRaw2D, glInBox } from './glScene.js';
import { glowAt, heartPath, TAU } from './camp3dKit.js';   // 光のにじみは、作っておいた絵を貼るだけ（2026-12-11 軽く）
import { line } from './drawKit.js';
import { drawPavilion } from './isle/pavilion.js';
import { drawIsleProp, ISLE_KINDS } from './isle/props.js';

/** 魔法陣（地面）：ゆっくり回る、ハートの輪。行き先の色 */
export function drawWarpCircle(g, G, cx, cy, T, time) {
  const R = T * 0.62;
  const rot = time * 0.35;
  const ring = (r, n, rr) => Array.from({ length: n }, (_, i) => { const a = rr + (i / n) * TAU; return G(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1); });
  g.save();
  g.globalCompositeOperation = 'lighter';
  const c = G(cx, cy, 1);
  g.save(); g.translate(c.x, c.y); g.scale(1, 0.42);
  glowAt(g, 0, 0, R * 1.6 * c.s, '255,110,190', 0.32 + 0.06 * Math.sin(time * 1.4));
  g.restore();
  g.strokeStyle = 'rgba(255,150,210,0.85)';
  for (const [r, w] of [[R, 2.5], [R * 0.78, 1.5]]) {
    const ps = ring(r, 44, rot);
    g.lineWidth = w * c.s;
    g.beginPath(); ps.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.stroke();
  }
  // 内側の六芒（ふたつの三角）
  for (const off of [0, Math.PI / 3]) {
    const ps = ring(R * 0.74, 3, -rot + off);
    g.lineWidth = 1.5 * c.s;
    g.beginPath(); ps.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.stroke();
  }
  // 輪の上のハート
  ring(R * 0.89, 8, rot * 0.6).forEach((p) => { g.fillStyle = 'rgba(255,200,230,0.9)'; heartPath(g, p.x, p.y, 3.2 * p.s); g.fill(); });
  // まん中から、ゆっくり立ちのぼる光の粒
  for (let i = 0; i < 6; i++) {
    const u = (time * 0.25 + i / 6) % 1;
    const a = i * 2.1 + time * 0.2;
    const p = G(cx + Math.cos(a) * R * 0.5, cy + Math.sin(a) * R * 0.5, 4 + u * 70);
    g.fillStyle = `rgba(255,180,220,${((1 - u) * 0.7).toFixed(2)})`;
    heartPath(g, p.x, p.y, (2 + 2 * (1 - u)) * p.s);
    g.fill();
  }
  g.restore();
}

// ---- 浸食の飾り（2026-12-10） ----
/** 星の火から、東屋へ張りめぐらされたハートの飾り綱（浸食 3〜） */
function drawGarlands(g, G, C, T, time, inv) {
  const f = { x: (C.fire.x + 0.5) * T, y: (C.fire.y + 0.5) * T };
  for (const s of C.structures ?? []) {
    if (s.kind !== 'pavilion') continue;
    const to = { x: (s.x + s.w / 2) * T, y: (s.y + s.h) * T };
    const hA = T * 1.35, hB = T * 1.45;
    const far = Math.hypot(to.x - f.x, to.y - f.y), k = Math.round(far / 44);
    let prev = null;
    for (let i = 0; i <= k; i++) {
      const u = i / k;
      const p = G(f.x + (to.x - f.x) * u, f.y + (to.y - f.y) * u, hA + (hB - hA) * u - Math.sin(u * Math.PI) * T * 0.45);
      if (prev) line(g, prev, p, 'rgba(255,186,218,0.7)', Math.max(1, 1.4 * p.s));
      if (i > 0 && i < k && i % (inv >= 4 ? 1 : 2) === 0) {
        g.fillStyle = i % 4 ? '#ff5fa8' : '#ffe0ee';
        heartPath(g, p.x, p.y + 4 * p.s + Math.sin(time * 1.4 + i + s.x) * 1.5 * p.s, 4.6 * p.s);
        g.fill();
      }
      prev = p;
    }
  }
}
/** 島じゅうの、桃色のもや（いちばん手前の行で、ゆっくり脈打つ。浸食 4） */
function drawHaze(g, G, map, T, time) {
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const p = G((2 + i * 4.6) * T, (map.h * 0.55 + Math.sin(time * 0.3 + i) * 1.5) * T, 20);
    g.save(); g.translate(p.x, p.y); g.scale(1, 0.4);
    glowAt(g, 0, 0, 260 * p.s, '255,110,180', 0.07 + 0.02 * Math.sin(time * 0.5 + i));
    g.restore();
  }
  g.globalCompositeOperation = 'source-over';
}

/**
 * 2D で描く置き物が収まる四角（画面の座標。[x0, y0, x1, y1]）。2026-12-19：ui/glScene.js の glRaw2D・glInBox に渡す。
 *   GPU にためた面（まわりの木）が、この四角にかかっていなければ、貼らずに描ける（拠点で 1 コマに 14 回貼っていた）。
 *   足もとのマス（x0〜x1・y0〜y1）を、左右 mx・奥 back・手前 front（マス）だけ広げ、高さ up（マス）までの箱を、画面に写した外形。
 *   広げる量（CAMP_BOX）は、光のにじみ・立ちのぼるハート・張り綱もふくめて、実際に描いた画素を測って決めた（tools/smoke-camp-box.js が、npm run smoke のときに測って見張る）。down：床より下へ描くとき（雲の中の飛び石）
 */
export const CAMP_BOX = {
  circle: { mx: 0.8, back: 0.5, front: 0.8, up: 1.7 },     // 魔法陣：地面の光（半径 1 マス）と、立ちのぼる粒
  starfire: { mx: 4.8, back: 2.1, front: 2.9, up: 3.4 },   // 星の火：地面の明かり（半径 3 マス）・炎・のぼる星
  lamp: { mx: 1.3, back: 0.6, front: 0.7, up: 3.1 },       // 星の灯り
  pavilion: { mx: 1.1, back: 0.7, front: 1.1, up: 3.6 },   // 東屋：入口の敷物・丸屋根・先の星
  starTree: { mx: 1, back: 0.6, front: 0.8, up: 3 },       // 星の木：花の雲
  boat: { mx: 1.2, back: 0.8, front: 1.4, up: 3 },         // 星の小舟：帆・もやい綱
  other: { mx: 0.9, back: 0.7, front: 0.9, up: 3.2 },      // そのほかの飾り（長椅子・荷・びん・石柱・鉢・人形・祠・道しるべ・持ち場・燭台・日よけ・ハートのアーチ）
  door: { mx: 1.6, back: 0.8, front: 1.5, up: 3.6 },       // 夢の門：柱が、となりのマスまで張り出す
  finalGate: { mx: 2.1, back: 0.8, front: 1.9, up: 4.8 },  // 淫魔城の門：一回り大きい
  exitPath: { mx: 1.5, back: 0.8, front: 5.2, up: 2.6, down: 2.6 },   // 帰り道：桟橋の先から、雲の中へ下りていく飛び石
  fixture: { mx: 1.1, back: 0.8, front: 1, up: 3.5 }       // 置き物（本棚・柱・掲示板・武器の棚・姿見・オルゴール など）
};
/** 置き物の四角 */
export const fixtureBox = (f) => CAMP_BOX[f.kind === 'door' && f.final ? 'finalGate' : f.kind] ?? CAMP_BOX.fixture;
export function campItemBox(G, T, x0, y0, x1, y1, m = CAMP_BOX.other) {
  const xs = [(x0 - m.mx) * T, (x1 + m.mx) * T];
  const ys = [(y0 - m.back) * T, (y1 + m.front) * T];
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  for (let i = 0; i < 8; i++) {
    const p = G(xs[i & 1], ys[(i >> 1) & 1], i & 4 ? m.up * T : -(m.down ?? 0) * T);
    if (p.x < bx0) bx0 = p.x;
    if (p.x > bx1) bx1 = p.x;
    if (p.y < by0) by0 = p.y;
    if (p.y > by1) by1 = p.y;
  }
  return [bx0, by0, bx1, by1];
}

/** 奥（北）の 3 行までかくす、背の高い飾り。ほかは 2 行 */
const HIGH = new Set(['pavilion', 'shrine', 'canopy']);

/**
 * その行に描く、拠点の飾りと魔法陣。G(wx, wy, h)：ワールドの点（カメラを引いた）→ 画面
 *   飾りは、足もとのいちばん手前の行で描く（その行のキャラより先）。主人公が後ろ（奥の 1〜3 行）にいると、うすく
 */
export function drawCampRow(gg, P, map, row, camX, camY, T, time, heroPos) {
  const C = map.camp;
  if (!C) return;
  const G = (wx, wy, h = 0) => P.ground(wx - camX, wy - camY, h);
  G.camX = camX;
  G.camX0 = P.tx + camX;   // カメラのワールドの x（ui/camp3dKit.js の box）
  for (const c of C.circles ?? []) if (row === c.y) glInBox(campItemBox(G, T, c.x, c.y, c.x + 1, c.y + 1, CAMP_BOX.circle), () => drawWarpCircle(gg, G, c.x * T + T / 2, c.y * T + T / 2, T, time));
  const inv = C.invasion ?? 0;
  const lw = (P.SX ?? 640) * 2;
  if (inv >= 3 && C.fire && row === C.fire.y) drawGarlands(gg, G, C, T, time, inv);
  if (inv >= 4 && row === map.h - 1) drawHaze(gg, G, map, T, time);
  const offscreen = (x, w) => { const a = G(x * T, row * T, 0), b = G((x + w) * T, row * T, 0); return Math.max(a.x, b.x) < -160 || Math.min(a.x, b.x) > lw + 160; };   // 画面の外（左右）は描かない
  for (const s of C.structures ?? []) {
    const front = s.y + (s.h ?? 1) - 1;
    if (row !== front || offscreen(s.x, s.w ?? 1)) continue;
    const hidden = heroPos && heroPos.x >= s.x - 1 && heroPos.x <= s.x + (s.w ?? 1) && heroPos.y < front - 0.3 && heroPos.y >= s.y - (HIGH.has(s.kind) ? 3 : 2);   // 主人公が、すぐ後ろにいる
    // 2026-12-19：置き物は、線と塗りを何十回も重ねる。包み（ui/glScene.js の glLazy2D）を外して、じかに描く。
    //   ためた面（面影の間の壁）は、この置き物の四角にかかっているときだけ、ここで貼られる
    const g = glRaw2D(gg, campItemBox(G, T, s.x, s.y, s.x + (s.w ?? 1), s.y + (s.h ?? 1), CAMP_BOX[s.kind] ?? CAMP_BOX.other));
    g.save();
    if (hidden) g.globalAlpha *= 0.38;
    if (s.kind === 'pavilion') drawPavilion(g, G, s, T, time, inv, C.allyPavilions?.[s.variant] ?? null);
    else if (ISLE_KINDS.has(s.kind)) drawIsleProp(g, G, s, T, time, inv);
    else drawExtraStructure(g, G, s, T, time);
    g.restore();
  }
  // 置き物（2026-12-11）：その行のマスにある物。主人公が奥（すぐ北の 1〜2 行）にいると、うすく
  for (const f of C.fixtures ?? []) {
    if (f.y !== row || offscreen(f.x, 1)) continue;
    const tall = f.kind === 'door' || f.kind === 'bookshelf' || f.kind === 'trainPillar' || f.kind === 'board' || f.kind === 'weaponRack';
    const hidden = heroPos && Math.abs(heroPos.x - f.x) <= 1 && heroPos.y < f.y - 0.3 && heroPos.y >= f.y - (tall ? 2 : 1);
    const g = glRaw2D(gg, campItemBox(G, T, f.x, f.y, f.x + 1, f.y + 1, fixtureBox(f)));
    g.save();
    if (hidden) g.globalAlpha *= 0.4;
    drawFixture(g, G, f, T, time);
    g.restore();
  }
}
