// File: tools/test-cell-box.mjs
// 2026-12-23：段・穴の 1 マスの絵が、決めた四角（src/ui/cellBox.js の levelCellBox）に収まる。
//   地下への階段は 1 マスで 2 段下りる。四角を、そのマスの高さだけで決めていたので、下の段が 8 px まで外へ出て、壁の絵が重なっていた（npm run smoke が、たまに見つけた）
//   四角の外へ描いてよいのは 2 px まで（ui/glScene.js の chkJudge と同じ）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { levelAt, levelH, stairAt } from '../src/dungeon/levels.js';
import { cellBox, levelCellBox } from '../src/ui/cellBox.js';
import { persp } from '../src/ui/perspective.js';
import { SAKURA_BOX, SAKURA_REACH } from '../src/ui/sakura3d.js';

const T = B.tile.size;
const cfg = B.render.persp;
const LW = 1280, LH = 720;
const clamp = (v, hi) => Math.max(0, Math.min(hi, v));

/** 点の集まりが、四角の外へ何 px 出ているか（画面に見えている分だけ。見えなければ null） */
function overflow(pts, b) {
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const x0 = clamp(Math.min(...xs), LW), x1 = clamp(Math.max(...xs), LW), y0 = clamp(Math.min(...ys), LH), y1 = clamp(Math.max(...ys), LH);
  return x0 >= x1 || y0 >= y1 ? null : Math.max(b[0] - x0, b[1] - y0, x1 - b[2], y1 - b[3]);
}

/** 段のマスを、まわりのいろいろな所に主人公がいるときに見て、いちばん外へ出た量。box(cx, cy)：四角 */
function worstOf(x, y, st, RH, box) {
  let worst = -Infinity;
  for (let hy = -2; hy <= 8; hy += 2) for (let hx = -6; hx <= 6; hx += 3) for (const th of [0, st.bot * RH]) {
    persp.setup(cfg, LW, LH, LW / 2, LH / 2, T, th);
    const cx = (x + hx + 0.5) * T - LW / 2, cy = (y + hy + 1) * T - LH / 2;
    const pts = [];
    for (const h of [Math.min(0, st.bot * RH), st.bot * RH, st.top * RH]) for (const gx of [x, x + 1]) for (const gy of [y, y + 1]) pts.push(persp.ground(gx * T - cx, gy * T - cy, h));
    const o = overflow(pts, box(cx, cy));
    if (o != null) worst = Math.max(worst, o);
  }
  return worst;
}

// 1. 2 段下りる階段：前の決め方では、外へ出る（この確かめが、効いていること）
{
  const map = { w: 3, h: 3, tiles: new Uint8Array(9), deco: new Uint8Array(9), height: new Int8Array(9), stairMeta: null };
  const st = { top: 0, bot: -2 };
  const RH = levelH(map, cfg);
  const old = worstOf(1, 1, st, RH, (cx, cy) => cellBox(persp, 1, 1, T, cx, cy, { h0: -RH, h1: RH }));
  assert.ok(old > 2, `前の決め方だと、外へ出る（${old.toFixed(1)} px）`);
}

// 2. 実際のマップの、段ぜんぶ
let deep = 0, all = 0;
for (const stageId of ['dungeon', 'meadow', 'district', 'mansion', 'brothel']) for (let rep = 0; rep < 3; rep++) {
  const save = createDefaultSave();
  save.currentRun.stageId = stageId;
  save.currentRun.brothelTop = 10;
  const exp = new Exploration(B, save);
  exp.combat.on('later', ({ fn }) => fn());
  exp.startFloor(1 + rep);
  const map = exp.map;
  const RH = levelH(map, cfg);
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
    const st = stairAt(map, x, y);
    if (!st || st.ladder) continue;   // 梯子は、別の描き方（drawLadderPersp）
    all++;
    if (st.bot < Math.min(0, levelAt(map, x, y)) - 1) deep++;
    const o = worstOf(x, y, st, RH, (cx, cy) => levelCellBox(persp, map, x, y, T, cx, cy, RH));
    assert.ok(o <= 2, `${stageId} ${1 + rep} 階 (${x}, ${y})：段（上 ${st.top}・下 ${st.bot}）が、四角の外へ ${o.toFixed(1)} px`);
  }
}
assert.ok(all > 50, `段を確かめた（${all}）`);
// 3. 桜（2026-12-31）：いちばん大きい木の冠が、風になびいても、決めた四角に収まる（前は 1.25 マスで、大きい木のはしが、まっすぐ切れていた）
assert.ok((0.5 + 1.25) * T < SAKURA_REACH.half, '前の四角では、外へ出る');
assert.ok((0.5 + SAKURA_BOX.mx) * T >= SAKURA_REACH.half, `桜の横：${SAKURA_REACH.half.toFixed(1)} px`);
assert.ok(SAKURA_BOX.h1 >= SAKURA_REACH.top, `桜の高さ：${SAKURA_REACH.top.toFixed(1)} px`);
console.log(`cell box: ok（段 ${all} 個・うち 2 段下りる ${deep} 個）`);
