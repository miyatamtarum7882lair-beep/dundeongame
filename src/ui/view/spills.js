// File: src/ui/view/spills.js
// 床に落ちた物：こぼれ経験値・こぼれた加護・抜き取られたノード・ワープの光
import { drawSlimeSpill, markGooLite, drawGoo } from './goo.js';

/**
 * 踏みこぼし（2026-11-23。combatSpill.js）：床に落ちた、こぼれ経験値（ピンクのしずく）・こぼれた加護（青いかけら）。
 *   ふわふわ揺れて光る。見えたことのあるマスだけ
 */
export const SPILL_RGB = { exp: '255,122,184', skill: '255,211,107', node: '127,216,255', rare: '127,240,255', rp: '184,245,216', mpMax: '201,160,255', guard: '255,179,138', resist: '214,220,239', npc: '159,227,255' };
export function drawSpills(g, exp, T, time, part = 'all', view = null) {
  // 黒い粘液の子の沼（2026-11-29）：黒紫の、ぬらっとした水面。泡がぷくっと上がる
  for (const m of exp.gooSwamp ?? []) {
    if (!exp.map.explored?.[m.y * exp.map.w + m.x]) continue;
    const cx = m.x * T + T / 2;
    const cy = m.y * T + T * 0.6;
    const left = Math.max(0, Math.min(1, ((m.until ?? 0) - (exp.turnCount ?? 0)) / 3));
    g.save();
    g.globalAlpha = 0.55 + 0.35 * left;
    const grad = g.createRadialGradient(cx, cy, 2, cx, cy, T * 0.55);
    grad.addColorStop(0, 'rgba(20,6,28,0.95)');
    grad.addColorStop(0.7, 'rgba(58,32,72,0.85)');
    grad.addColorStop(1, 'rgba(58,32,72,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(cx, cy, T * 0.55, T * 0.32, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(184,154,208,0.35)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.ellipse(cx - T * 0.08, cy - T * 0.05, T * 0.3, T * 0.1, 0, Math.PI * 1.1, Math.PI * 1.8);
    g.stroke();
    for (let k = 0; k < 2; k++) {
      const u = (time * (0.5 + 0.2 * k) + m.x * 0.3 + m.y * 0.7 + k * 0.5) % 1;
      g.strokeStyle = `rgba(184,154,208,${(0.6 * (1 - u)).toFixed(3)})`;
      g.beginPath();
      g.arc(cx + (k ? 8 : -6), cy - u * 6, 2 + u * 3, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
  }
  // 媚薬の湯気（ウィッチサキュバス）：桃色のもやが、ゆっくり立ちのぼる
  for (const m of exp.witchSteam ?? []) {
    if (!exp.map.explored?.[m.y * exp.map.w + m.x]) continue;
    const cx = m.x * T + T / 2;
    const cy = m.y * T + T / 2;
    const a = Math.min(1, m.sec / 2);
    const grad = g.createRadialGradient(cx, cy, 4, cx, cy, T * 1.6);
    grad.addColorStop(0, `rgba(255,120,200,${(0.38 * a).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255,120,200,0)');
    g.fillStyle = grad;
    g.fillRect(cx - T * 1.6, cy - T * 1.6, T * 3.2, T * 3.2);
    for (let k = 0; k < 3; k++) {
      const up = ((time * 0.5 + k / 3 + m.x * 0.1) % 1);
      g.fillStyle = `rgba(255,200,235,${(0.35 * a * (1 - up)).toFixed(3)})`;
      g.beginPath();
      g.arc(cx + Math.sin(time + k * 2) * T * 0.3, cy - up * T * 1.2, T * (0.18 + 0.2 * up), 0, Math.PI * 2);
      g.fill();
    }
  }
  const list = exp.spills ?? [];
  if (!list.length) return;
  if (part !== 'body') markGooLite(list, exp);   // 床を描くとき（コマのはじめ）に、そのコマの軽く描く雫を決める
  g.save();
  for (const [i, s] of list.entries()) {
    if (!exp.map.explored?.[s.y * exp.map.w + s.x]) continue;
    if (view && (s.x < view.xa - 2 || s.x > view.xb + 2 || s.y < view.ya - 2 || s.y > view.yb + 2)) continue;
    if (view?.skip?.(s)) continue;
    drawGoo(g, s, T, time, i, part);
    if (s.slime) drawSlimeSpill(g, s, T, time, i, part);   // ドレインスライムの大噴出（2026-12-01）
  }
  g.restore();
}

/** 感覚共有の誘いの印（2026-11-30）：冒険者のそばの床に、脈打つ桃色のハート。乗れば、つながる */
export function drawSenseInvite(g, exp, T, time) {
  const inv = exp.save?.currentRun?.senseInvite;
  if (!inv || !exp.map.explored?.[inv.y * exp.map.w + inv.x]) return;
  const cx = inv.x * T + T / 2;
  const cy = inv.y * T + T * 0.62;
  const beat = 0.5 + 0.5 * Math.sin(time * 4);
  g.save();
  const grad = g.createRadialGradient(cx, cy, 2, cx, cy, T * 0.7);
  grad.addColorStop(0, `rgba(255,110,190,${(0.28 + 0.2 * beat).toFixed(3)})`);
  grad.addColorStop(1, 'rgba(255,110,190,0)');
  g.fillStyle = grad;
  g.fillRect(cx - T * 0.7, cy - T * 0.7, T * 1.4, T * 1.4);
  g.strokeStyle = `rgba(255,120,200,${(0.6 + 0.35 * beat).toFixed(3)})`;
  g.lineWidth = 2.5;
  const r = T * (0.26 + 0.04 * beat);
  g.beginPath();
  g.moveTo(cx, cy + r * 0.9);
  g.bezierCurveTo(cx - r * 1.6, cy - r * 0.2, cx - r * 0.7, cy - r * 1.3, cx, cy - r * 0.45);
  g.bezierCurveTo(cx + r * 0.7, cy - r * 1.3, cx + r * 1.6, cy - r * 0.2, cx, cy + r * 0.9);
  g.stroke();
  g.restore();
}

/**
 * シャンデリアの場所（2026-12-03。マップごとに 1 度だけ）：天井の高い広間（map.halls）と、ある程度広い部屋（map.rooms）のまん中。
 *   H(WH)：吊る高さ（壁の高さから。カメラの高さを越えない）
 */
/**
 * ワープの光の柱（2026-12-04）：足もと q から立ちのぼる桃色の光。m：0〜1（1 で、いちばん強い＝姿が消えきったとき）
 *   ゆっくり流れる帯と、昇るハート。点滅はさせない
 */
/** ワープの途中（2026-12-13）：光の玉（中に白いハート）と、うしろに伸びる光の尾 */
export function drawWarpOrb(g, q, color, t, time) {
  const s = q.s;
  const n = parseInt(String(color).slice(1, 7), 16);
  const rgb = `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
  const y = q.y - 70 * s - Math.sin(Math.PI * t) * 40 * s;   // 山なりに
  const R = (22 + 4 * Math.sin(time * 18)) * s;
  g.save();
  g.globalCompositeOperation = 'lighter';
  const gl = g.createRadialGradient(q.x, y, 1, q.x, y, R * 2.6);
  gl.addColorStop(0, 'rgba(255,250,253,0.95)');
  gl.addColorStop(0.35, `rgba(${rgb},0.8)`);
  gl.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gl;
  g.beginPath(); g.arc(q.x, y, R * 2.6, 0, Math.PI * 2); g.fill();
  // 足もとの影（どこを飛んでいるか、床でもわかるように）
  g.fillStyle = `rgba(${rgb},0.35)`;
  g.beginPath(); g.ellipse(q.x, q.y, 26 * s, 9 * s, 0, 0, Math.PI * 2); g.fill();
  g.restore();
  // 白いハート
  g.save();
  g.translate(q.x, y); g.scale(R / 14, R / 14);
  g.fillStyle = '#ffffff';
  g.beginPath(); g.moveTo(0, 5); g.bezierCurveTo(-12, -3, -6, -13, 0, -6); g.bezierCurveTo(6, -13, 12, -3, 0, 5); g.fill();
  g.restore();
}

export function drawWarpColumn(g, q, color, m, time) {
  if (m <= 0.01) return;
  const s = q.s;
  const H = 230 * s;
  const W = (26 + 30 * m) * s;
  g.save();
  g.globalCompositeOperation = 'lighter';
  const n = parseInt(String(color).slice(1, 7), 16);
  const rgb = `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
  // 床の輪
  const fl = g.createRadialGradient(q.x, q.y, 2, q.x, q.y, W * 2);
  fl.addColorStop(0, `rgba(${rgb},${0.55 * m})`);
  fl.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = fl;
  g.beginPath(); g.ellipse(q.x, q.y, W * 2, W * 0.7, 0, 0, Math.PI * 2); g.fill();
  // 柱（横に、まん中が明るい）
  const col = g.createLinearGradient(q.x - W, 0, q.x + W, 0);
  col.addColorStop(0, `rgba(${rgb},0)`);
  col.addColorStop(0.35, `rgba(${rgb},${0.45 * m})`);
  col.addColorStop(0.5, `rgba(255,245,252,${0.75 * m})`);
  col.addColorStop(0.65, `rgba(${rgb},${0.45 * m})`);
  col.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = col;
  g.fillRect(q.x - W, q.y - H, W * 2, H);
  // 上へ流れる帯
  for (let k = 0; k < 3; k++) {
    const u = (time * 0.8 + k / 3) % 1;
    const y = q.y - u * H;
    g.fillStyle = `rgba(255,240,250,${0.35 * m * (1 - u)})`;
    g.beginPath(); g.ellipse(q.x, y, W * 0.9, W * 0.22, 0, 0, Math.PI * 2); g.fill();
  }
  // 昇るハート
  g.fillStyle = `rgba(255,190,225,${0.85 * m})`;
  for (let k = 0; k < 5; k++) {
    const u = (time * 0.6 + k / 5) % 1;
    const hx = q.x + Math.sin(time * 2 + k * 1.9) * W * 0.6;
    const hy = q.y - u * H * 0.9;
    const r = (3 + 3 * (1 - u)) * s;
    g.beginPath();
    g.moveTo(hx, hy + r);
    g.bezierCurveTo(hx - r * 1.3, hy, hx - r * 0.7, hy - r, hx, hy - r * 0.35);
    g.bezierCurveTo(hx + r * 0.7, hy - r, hx + r * 1.3, hy, hx, hy + r);
    g.fill();
  }
  g.restore();
}

/**
 * こぼれたスキルウェブのノード（2026-12-11）：雫の上に、ウェブのかけら（小さなくもの巣を閉じこめた結晶）が浮かんで、ゆっくり回る。
 *   結晶から雫へ、ちぎれた糸が 3 本たれ下がり、まわりを小さな光が回る。「自分のウェブが、ここに落ちている」と分かるように
 */
export function drawSpilledNodeCrystal(g, s, cx, topY, R, time, seed, rgb) {
  const bob = Math.sin(time * 2.2 + seed) * R * 0.12;
  const y = topY - R * 0.9 + bob;
  const r = R * 0.62;
  const spin = time * 0.6 + seed;
  g.save();
  // ちぎれた糸（結晶から雫へ、ゆれながら）
  g.strokeStyle = `rgba(${rgb},0.7)`;
  g.lineWidth = 1;
  for (let k = 0; k < 3; k++) {
    const a = spin + (k / 3) * Math.PI * 2;
    const sx = cx + Math.cos(a) * r * 0.8;
    const sy2 = y + Math.sin(a) * r * 0.35;
    g.beginPath();
    g.moveTo(sx, sy2);
    g.quadraticCurveTo(sx + Math.sin(time * 3 + k) * 4, (sy2 + topY) / 2 + 4, cx + (k - 1) * R * 0.3, topY + R * 0.2);
    g.stroke();
  }
  // うしろの光
  g.globalCompositeOperation = 'lighter';
  const halo = g.createRadialGradient(cx, y, 1, cx, y, r * 2.2);
  halo.addColorStop(0, `rgba(${rgb},0.45)`);
  halo.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = halo;
  g.fillRect(cx - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);
  g.globalCompositeOperation = 'source-over';
  // 結晶：六角形（横に回る＝幅が伸び縮み）
  const w = Math.abs(Math.cos(spin)) * 0.55 + 0.45;
  g.translate(cx, y);
  g.scale(w, 1);
  g.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 - Math.PI / 2;
    if (k) g.lineTo(Math.cos(a) * r, Math.sin(a) * r); else g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
  g.fillStyle = 'rgba(20,10,34,0.75)';
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = `rgba(${rgb},0.95)`;
  g.stroke();
  // 中の小さなくもの巣：6 本の糸と 2 重の輪（中央が赤く脈打つ＝もとは、あなたのノード）
  g.strokeStyle = `rgba(${rgb},0.6)`;
  g.lineWidth = 0.8;
  g.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 - Math.PI / 2;
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85);
  }
  for (const rr of [0.35, 0.65]) {
    for (let k = 0; k <= 6; k++) {
      const a = (k / 6) * Math.PI * 2 - Math.PI / 2;
      if (k) g.lineTo(Math.cos(a) * r * rr, Math.sin(a) * r * rr); else g.moveTo(Math.cos(a) * r * rr, Math.sin(a) * r * rr);
    }
  }
  g.stroke();
  const beat = 0.5 + 0.5 * Math.sin(time * 4 + seed);
  g.fillStyle = `rgba(255,42,61,${(0.55 + 0.4 * beat).toFixed(3)})`;
  g.beginPath();
  g.arc(0, 0, r * (0.18 + 0.05 * beat), 0, Math.PI * 2);
  g.fill();
  // つや
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.fillRect(-r * 0.55, -r * 0.6, r * 0.3, r * 0.08);
  g.restore();
  // まわりを回る小さな光
  g.save();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  for (let k = 0; k < 3; k++) {
    const a = time * 1.8 + seed + (k / 3) * Math.PI * 2;
    g.globalAlpha = 0.4 + 0.4 * Math.sin(time * 3 + k);
    g.beginPath();
    g.arc(cx + Math.cos(a) * r * 1.5, y + Math.sin(a) * r * 0.5, 1.4, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/**
 * 高さの違う床にいる子の足もとの枠（2026-12-11）：下の床は水色・上の床は金。点線の楕円がゆっくり回り、内側をうっすら塗る（点滅はしない）
 *   q：足もとの画面の点（persp.ground。s は遠近の大きさ）
 */
export function drawLevelMark(g, q, diff, time, T) {
  const col = diff < 0 ? '127,216,255' : '255,211,107';
  const rx = T * 0.44 * q.s;
  const ry = rx * 0.36;
  g.save();
  g.fillStyle = `rgba(${col},0.16)`;
  g.beginPath();
  g.ellipse(q.x, q.y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = `rgba(${col},0.85)`;
  g.lineWidth = Math.max(1.2, 2 * q.s);
  g.setLineDash([6 * q.s, 4 * q.s]);
  g.lineDashOffset = -time * 10;
  g.stroke();
  g.setLineDash([]);
  // 段の数だけ、小さな山形（▼ 下・▲ 上）を枠の手前に
  const n = Math.min(3, Math.abs(diff));
  g.fillStyle = `rgba(${col},0.9)`;
  for (let i = 0; i < n; i++) {
    const cx = q.x + (i - (n - 1) / 2) * 9 * q.s;
    const cy = q.y + ry + 7 * q.s;
    const h = 5 * q.s;
    g.beginPath();
    if (diff < 0) { g.moveTo(cx - h, cy - h * 0.6); g.lineTo(cx + h, cy - h * 0.6); g.lineTo(cx, cy + h * 0.6); }
    else { g.moveTo(cx - h, cy + h * 0.6); g.lineTo(cx + h, cy + h * 0.6); g.lineTo(cx, cy - h * 0.6); }
    g.closePath();
    g.fill();
  }
  g.restore();
}

/**
 * ふつうに描くキャラ（drawUnitBody：影・絵・オーラ・胸元の光・分身のぶれ）が収まる四角（画面の座標。ui/glScene.js の glInBox）。2026-12-19
 *   絵は、いちばん大きい子で 幅 115・高さ 128（× 身長の倍率）。拘束で相手へ寄る（0.45 マス）・滑る床で傾く・オーラは高さの 1.35 倍まで。
 *   足もとから、左右 2.5 マス・上 3.6 マス・下 1.2 マス（その子の遠近の大きさで）。
 *   これより外まで描く光を足したら、ここも広げること（いまは、ももちゃんの甘い匂いのもや：半径 aura.r + 0.5 マス）
 */
/**
 * こぼれた雫・ドレインスライム（drawGoo・drawSlimeSpill）が収まる四角（画面の座標）。2026-12-19
 *   body：立つ本体だけ（平らな床。水たまり・しぶきは、床の絵の層に描く）。雫の半径は 0.6 マスまで・ふちのうねりと糸で 0.8 マス・
 *     落ちた直後は上へ 2.3 マスまで伸びる・レアスキルの光の柱は 2.6 マス。
 *   ground：高さのある床（段・台・窪地）の雫。水たまり・しぶき（2 マス先まで）・特大の光（1.4 マス）も、ここで描く。
 *   足もとから、左右 rx・上 up・下 down マス（その雫の遠近の大きさで）。tools/smoke-spill-box.js が、描いた範囲と比べる。
 *   雫の絵を大きくしたら、ここも広げること
 */
const SPILL_BOX = { body: { rx: 1.25, up: 3.1, down: 0.8 }, ground: { rx: 2.1, up: 3.1, down: 1.3 } };
export function spillBox(q, T, ground = false) {
  const k = T * q.s;
  const m = ground ? SPILL_BOX.ground : SPILL_BOX.body;
  return [q.x - m.rx * k, q.y - m.up * k, q.x + m.rx * k, q.y + m.down * k];
}
/** 雫の、床の部分だけ（水たまり・しぶき・光）。高さのある床の雫と、確かめ（tools/smoke-spill-box.js）が使う */
export function drawSpillGround(g, s, T, time, i) {
  drawGoo(g, s, T, time, i, 'ground');
  if (s.slime) drawSlimeSpill(g, s, T, time, i, 'ground');
}
