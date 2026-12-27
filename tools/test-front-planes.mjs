// File: tools/test-front-planes.mjs
// 正面を向いた板の形（2026-12-27）：主人公のいる場所で、板のはば・傾きが変わらないこと
//   高い所ほどカメラに近く、大きく映る。だから、立った板は、画面では上が広い台形になる（画面のまん中から離れるほど、外へ傾く）。
//   左上と右下の 2 点だけで四角を作ると、板のはばが、主人公のいる場所で変わる（淫魔城の門の格子で起きていた）
//   1. persp.front・post・slope・board の角が、世界の決まった点に来ること（数で）
//   2. src に、2 点だけで作った四角が、もどっていないこと（字で）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { persp } from '../src/ui/perspective.js';
import { leaning } from '../src/ui/drawKit.js';

const T = 64, CFG = { height: 300, dist: 400, focal: 760, targetY: 0.68, ahead: 11, behind: 3 };
const at = (tx, ty) => persp.setup(CFG, 1280, 720, tx, ty, T);
const mul = (a, b) => ({ a: a.a * b.a + a.c * b.b, b: a.b * b.a + a.d * b.b, c: a.a * b.c + a.c * b.d, d: a.b * b.c + a.d * b.d, e: a.a * b.e + a.c * b.f + a.e, f: a.b * b.e + a.d * b.f + a.f });
/** 貼った絵と、そのときの変形をためる、にせの画面 */
function pen(M = { a: 1.5, b: 0, c: 0, d: 1.5, e: 0, f: 0 }) {
  const stack = [], calls = [];
  return {
    calls, M0: { ...M },
    getTransform: () => ({ ...M }), setTransform: (t) => { M = { ...t }; }, transform: (a, b, c, d, e, f) => { M = mul(M, { a, b, c, d, e, f }); },
    save: () => stack.push({ ...M }), restore: () => { M = stack.pop(); },
    drawImage: (im, sx, sy, sw, sh) => calls.push({ M: { ...M }, sx, sy, sw, sh }),
    point: (x, y) => ({ x: M.a * x + M.c * y + M.e, y: M.b * x + M.d * y + M.f })
  };
}

// ---- 1. 数で ----
// front：4 つの角が、世界の点。どこから見ても、上のはば ÷ 下のはば ＝ 大きさの比（主人公が左右に動いても、変わらない）
{
  const ratios = [];
  for (const tx of [200, 400, 632, 860, 1100]) {
    at(tx, 420);
    const [a, b, c, d] = persp.front(600, 664, 300, 184);
    assert.deepEqual([a, b, c, d], [persp.ground(600, 300, 184), persp.ground(664, 300, 184), persp.ground(664, 300, 0), persp.ground(600, 300, 0)]);
    ratios.push([b.x - a.x, c.x - d.x]);
  }
  for (const [top, bot] of ratios) { assert.ok(Math.abs(top - ratios[0][0]) < 1e-6 && Math.abs(bot - ratios[0][1]) < 1e-6, 'front のはばが、主人公の場所で変わる'); assert.ok(top > bot, '上が広い'); }
}
// slope（board も）：貼った帯の角が、面の上の決まった点に来る。帯の境目に、すき間が無い
{
  at(500, 400);
  const worst = (x0, x1, yA, hA, yB, hB, iw, ih) => {
    const g = pen(), k = g.M0;
    persp.slope(g, { width: iw, height: ih }, x0, x1, yA, hA, yB, hB);
    assert.ok(g.calls.length, '何も貼らない');
    let e = 0, last = null;
    for (const c of g.calls) {
      for (const [u, v] of [[0, 0], [c.sw, 0], [c.sw, c.sh], [0, c.sh], [c.sw / 2, c.sh / 2]]) {
        const wu = (c.sx + u) / iw, wv = (c.sy + v) / ih;
        const q = persp.ground(x0 + (x1 - x0) * wu, yA + (yB - yA) * wv, hA + (hB - hA) * wv);
        e = Math.max(e, Math.hypot(c.M.a * u + c.M.c * v + c.M.e - (q.x * k.a + k.e), c.M.b * u + c.M.d * v + c.M.f - (q.y * k.d + k.f)));
      }
      if (last != null) assert.ok(Math.abs(c.M.f - last) < 1e-3, '帯のあいだに、すき間がある');
      last = c.M.f + c.M.d * c.sh;
    }
    return e;
  };
  for (const x of [100, 300, 480, 700, 900]) assert.ok(worst(x, x + T, 300, 184, 300, 0, 64, 152) < 1, `1 マスの板（x ${x}）が、1 ピクセルより大きくずれる`);
  assert.ok(worst(480, 544, 200, 120, 260, 84, 64, 64) < 1, '斜めの屋根が、ずれる');
  assert.ok(worst(-400, 1400, 300, 0, 300, -210, 1800, 210) < 2.5, '部屋いっぱいの壁が、ずれる');
}
// leaning：bot の真上へ立てた柱の上の端が、top へ来る
for (const tx of [200, 500, 900]) {
  at(tx, 400);
  const top = persp.ground(620, 300, 195), bot = persp.ground(620, 300, 0), g = pen({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
  leaning(g, top, bot, () => {
    const p = g.point(bot.x, top.y), q = g.point(bot.x, bot.y);
    assert.ok(Math.hypot(p.x - top.x, p.y - top.y) < 1e-6 && Math.hypot(q.x - bot.x, q.y - bot.y) < 1e-6, '柱の上下の端が、外れる');
  });
}

// ---- 2. 字で：fillRect(a.x, a.y, b.x - a.x, b.y - a.y) のような、2 点だけの四角 ----
const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/ui');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []));
const twoCorner = /(?:fillRect|strokeRect|drawImage|\.rect)\([^;]*?\b(\w+)\.x - (\w+)\.x[^;]*?\b\1\.y - \2\.y/;
assert.match('g.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);', twoCorner);
assert.doesNotMatch('g.fillRect(a.x, a.y, b.x - a.x, 3 * a.s);', twoCorner);
const found = [];
for (const f of walk(SRC)) fs.readFileSync(f, 'utf8').split(/\r?\n/).forEach((s, i) => { if (twoCorner.test(s)) found.push(`${path.relative(SRC, f)}:${i + 1} ${s.trim().slice(0, 120)}`); });
assert.deepEqual(found, [], `2 点だけで作った四角がある。立った板は P.front（GPU は glQuad、2D は P.board か drawKit の poly）で描く：\n${found.join('\n')}`);

console.log('正面の板：角はどこから見ても同じ点・帯のずれ 1 ピクセル未満・2 点だけの四角 0 か所');
