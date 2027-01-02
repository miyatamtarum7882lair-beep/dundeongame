// File: tools/test-stand-pose.mjs
// 立ち方（2026-12-26。src/data/standPoses.js・src/ui/standMove.js・tools/sprite-stand.mjs）
//   いちばん守ること：背の高さが変わらない・足の裏が動かない
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { STAND_KINDS, STAND_OF } from '../src/data/standPoses.js';
import { SpriteActor } from '../src/ui/spriteActor.js';
import { drawFrame } from '../src/ui/spriteSheet.js';
import { leanLine, NODES, standAt, standMove, standMoveDebug } from '../src/ui/standMove.js';
import { cutFrame, fromModel, readSheet } from './sprite-eyes.mjs';
import { GEOM, standOf, writeStand } from './sprite-stand.mjs';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'sprites');
const DIRS = ['front', 'side', 'up'];

// 1. 表：いる子・ある立ち方
for (const [id, s] of Object.entries(STAND_OF)) { assert.ok(ENEMIES_BY_ID[id], `${id}：いない子`); assert.ok(STAND_KINDS[s.kind], `${id}：無い立ち方 ${s.kind}`); assert.ok(s.tempo > 0.5 && s.tempo < 1.6, `${id}：速さ`); }
assert.ok(new Set(Object.values(STAND_OF).map((s) => s.kind)).size >= 4, '全員を同じ立ち方にしない');
// 絵のある女の子は、全員、立ち方が決まっている（2026-12-28。docs/stand-table.md）
{ const drawn = new Set(fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.split('.')[0])); for (const id of Object.keys(ENEMIES_BY_ID)) if (drawn.has(id)) assert.ok(STAND_OF[id], `${id}：立ち方が決まっていない（src/data/standPoses.js）`); }
// 動かない子：頭も腰も、ずっと 0
for (const dir of DIRS) for (let i = 0; i < 40; i++) { const p = standAt('still', dir, i / 40); assert.ok(Math.abs(p.head) + Math.abs(p.hip) === 0, '動かない'); }

// 2. 動き：1 往復で元へ戻る・決めた幅まで・急に飛ばない。片脚に体重の子の腰は、体重を乗せた脚のほうへだけ
for (const kind of Object.keys(STAND_KINDS)) for (const dir of DIRS) {
  const K = STAND_KINDS[kind], N = Math.round(K.per * 60);   // 1 秒 60 コマ
  let was = standAt(kind, dir, 0);
  for (let i = 1; i <= N; i++) {
    const p = standAt(kind, dir, i / N);
    assert.deepEqual(Object.keys(p).sort(), ['head', 'hip'], '左右のずれだけ（上下は無い）');
    assert.ok(Math.abs(p.head) <= K.head * 1.02 && Math.abs(p.hip) <= K.hip * 1.02, `${kind} ${dir}：幅 ${JSON.stringify(p)}`);
    assert.ok(Math.abs(p.head - was.head) < 0.75 && Math.abs(p.hip - was.hip) < 0.4, `${kind} ${dir}：1 コマで飛びすぎ`);
    if (kind === 'one' && dir !== 'front') assert.ok(dir === 'side' ? p.hip <= 1e-9 : p.hip >= -1e-9, '体重を乗せた脚のほう');
    was = p;
  }
  const a = standAt(kind, dir, 0), b = standAt(kind, dir, 1);
  assert.ok(Math.abs(a.head - b.head) + Math.abs(a.hip - b.hip) < 1e-6, `${kind} ${dir}：元へ戻る`);
}
// 体の節：足首から下は動かない
for (const n of NODES) if (n.k >= 0.9) assert.deepEqual([n.head, n.hip], [0, 0]);
// 立ち止まった直後は 0 から。決まっていない子・止める設定なら null
assert.deepEqual(standMove('thiefChan', 'side', 3, 0), null);
assert.ok(standMove('jitoMaid', 'side', 1.5, 9).head !== 0);
assert.equal(standMove('slime', 'side', 3, 9), null);
standMoveDebug.enabled = false; assert.equal(standMove('thiefChan', 'side', 3, 9), null); standMoveDebug.enabled = true;

// 3. 描き方：帯は、すき間なく・足の裏は動かず・高さは同じ・となりの帯と、ずれがつながる
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
function record(opt, alpha = 1) {
  const out = []; let m = [1, 0, 0, 1, 0, 0]; const st = [];
  const mul = (a, b, c, d, e, f) => { const [A, B2, C, D, E, F] = m; m = [A * a + C * b, B2 * a + D * b, A * c + C * d, B2 * c + D * d, A * e + C * f + E, B2 * e + D * f + F]; };
  const g = { globalAlpha: alpha, save() { st.push(m); }, restore() { m = st.pop(); }, transform: mul, translate: (x, y) => mul(1, 0, 0, 1, x, y), scale: (x, y) => mul(x, 0, 0, y, 0, 0), getTransform: () => ({ a: m[0], b: m[1], c: m[2], d: m[3], e: m[4], f: m[5] }),
    drawImage(im, sx, sy, sw, sh, x, y, w, h) { const at = (X, Y) => [m[0] * X + m[2] * Y + m[4], m[1] * X + m[3] * Y + m[5]]; out.push({ sy, sh, a: at(x, y), b: at(x, y + h), c: at(x + w, y) }); } };
  drawFrame(g, { image: {}, meta: { frameW: 200, frameH: 220, scale: 2, padTop: 20, tags: {} } }, 0, 100, 300, opt);
  return out;
}
for (const flip of [false, true]) for (const jiggle of [null, { d: 1.1, band: [0.33, 0.42, 0.5] }, { d: -1.1, band: [0.5, 0.57, 0.65] }]) for (const lean of [{ head: 6, hip: 0 }, { head: -1.5, hip: -3 }, { head: 0, hip: 3 }]) {
  const still = record({ flip, jiggle }), seg = record({ flip, jiggle, lean }).reverse();
  const x0 = still[0].a[0];
  let row = 0;
  seg.forEach((s, i) => {
    const last = i === seg.length - 1, len = s.sh - (last ? 0 : 1);
    assert.equal(s.sy, row, '帯の続き'); row += len;
    assert.equal(s.a[1], s.c[1], '横の線は、横のまま（上下に傾かない）');
    if (!last) {   // 重ねた 1 行を除いた、下の端が、次の帯の上の端
      const t = len / s.sh, bx = s.a[0] + (s.b[0] - s.a[0]) * t, by = s.a[1] + (s.b[1] - s.a[1]) * t;
      assert.ok(near(bx, seg[i + 1].a[0]) && near(by, seg[i + 1].a[1]), `つなぎ目 ${bx},${by} → ${seg[i + 1].a}`);
    }
  });
  assert.equal(row, 220);
  assert.ok(near(seg[0].a[1], 190) && near(seg.at(-1).b[1], 300), '頭の上と、足の裏の高さは、同じ');
  const foot = seg.at(-1); assert.ok(near(foot.a[0], x0) && near(foot.b[0], x0), '足首から下は、動かない');
  const thin = record({ flip, jiggle, lean }, 0.5); assert.equal(thin.reduce((n, s) => n + s.sh, 0), 220, 'うすく描くときは、重ねない');
  // 向き：右向きの絵の ＋ は、左向きでは −
  const head = seg[0].a[0] - x0; if (lean.head) assert.equal(Math.sign(head), Math.sign(lean.head) * (flip ? -1 : 1));
}
{ const L = leanLine({ head: 6, hip: 3 }, 220, 20); for (let i = 1; i < L.length; i++) assert.ok(L[i][0] > L[i - 1][0] && Math.abs((L[i][1] - L[i - 1][1]) / (L[i][0] - L[i - 1][0])) < 0.12, '体が、急に曲がらない'); }

// 4. 絵：頭のてっぺん・足の裏の行は、元の立ち姿と同じ。横向きは、服のすそより上は、1 画素も変わらない。道具で作り直しても同じ
const rowsOf = ({ d, w, h }) => { let a = -1, b = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]) { if (a < 0) a = y; b = y; } return [a, b]; };
await Promise.all(Object.keys(GEOM).map(async (id) => {
  assert.ok(STAND_OF[id.split('.')[0]], `${id}：立ち方`);
  const sheet = await readSheet(id), { tags, frameCount, frameW: w, frameH: h, eyes } = sheet.meta, { geom } = standOf(id, w, h);
  assert.equal(await writeStand(id, { dry: true }), false, `${id}：絵が、道具の作る物と違う。node tools/sprite-stand.mjs ${id}`);
  for (const [dir, from, tag] of [['side', 'walk_side', 'stand_side'], ['up', 'walk_up', 'stand_up']]) {
    if (tags[tag]?.made) continue;   // 頼んで描いてもらった立ち姿（tools/idle-pose-docs.mjs）
    assert.equal(Boolean(tags[tag]), Boolean(GEOM[id][dir]), `${id} ${tag}`); if (!tags[tag]) continue;
    assert.ok(tags[tag].to < frameCount);
    const a = cutFrame(sheet, tags[from].from), b = cutFrame(sheet, tags[tag].from);
    assert.deepEqual(rowsOf(b), rowsOf(a), `${id} ${tag}：背の高さが変わった`);
    if (dir === 'side') { let n = 0; for (let i = 0; i < (geom.side.cut - 6) * w * 4; i++) if (a.d[i] !== b.d[i] && (a.d[i | 3] || b.d[i | 3])) n++; assert.equal(n, 0, `${id}：すそより上が変わった`); assert.deepEqual(eyes?.[tags[tag].from], eyes?.[tags[from].from], `${id}：目の場所`); }
  }
}));
for (const f of fs.readdirSync(DIR).filter((n) => n.endsWith('.json'))) { const meta = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), t = meta.tags; if (fromModel(meta)) continue; /* 立体から書き出した絵は、立ち姿も立体から */ if ((t?.stand_side && !t.stand_side.made) || (t?.stand_up && !t.stand_up.made)) assert.ok(GEOM[f.slice(0, -5)], `${f}：表に無い立ち方の絵`); }

// 絵のコマが広がったとき（新しい絵を足したとき。2026-12-27）：脚の場所も、下の真ん中を基準に、同じだけずれる
{
  const id = 'bustSuccubus.long', [w, h] = GEOM[id].size, a = standOf(id).geom.side, b = standOf(id, w + 20, h + 11).geom.side;
  assert.equal(a, GEOM[id].side);
  assert.deepEqual([b.cut - a.cut, b.ank - a.ank, b.x[0] - a.x[0], b.over[0][0][0] - a.over[0][0][0], b.over[0][0][1] - a.over[0][0][1], b.near[0][0] - a.near[0][0], b.near[0][1] - a.near[0][1]], [11, 11, 10, 10, 11, 11, 10]);
}

// 5. キャラ：横・後ろは立ち方の絵で立つ。歩き・技・石像・横向き（2026-12-31）では、動かない
{
  const v = new SpriteActor({ id: 'thiefChan', name: '', x: 0, y: 0, speed: 0 }), tags = { idle: { from: 0, to: 1, fps: 2 }, walk_side: { from: 10, to: 13 }, walk_up: { from: 20, to: 23 }, walk_diag_down: { from: 30, to: 33 }, stand_side: { from: 40, to: 40 } }, sheet = { meta: { tags } };
  v.facing = 'left'; assert.equal(v.standingFrame(sheet), 40);
  v.diag = 'down'; assert.equal(v.standingFrame(sheet), 30, '斜めの絵があれば、斜めの立ち姿');
  v.diag = 'up'; assert.equal(v.standingFrame(sheet), 40);
  v.diag = null; v.facing = 'up'; assert.equal(v.standingFrame(sheet), 20, '後ろの立ち方の絵が無ければ、前のまま');
  for (let i = 0; i < 120; i++) v.update(1 / 60);
  v.facing = 'right'; assert.equal(v.leanNow(), null, '横向きの体は、傾けない'); v.facing = 'up';
  assert.ok(v.leanNow()); v.still = true; assert.equal(v.leanNow(), null); v.still = false;
  v.moving = true; assert.equal(v.leanNow(), null); v.update(1 / 60); assert.equal(v.stood, 0); v.moving = false;
  v.action = { tag: 'hit', elapsed: 0, loop: false, duration: 1 }; assert.equal(v.leanNow(), null);
}
console.log(`立ち方：${Object.keys(STAND_OF).length} 人・${Object.keys(GEOM).length} 枚 OK`);
