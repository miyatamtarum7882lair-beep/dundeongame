// File: tools/test-hero-web-hud.mjs
// レベルの横の、勇者のウェブ（ui/heroWebHud.js。2026-12-15）：濃さがたまると雫が管を流れる・ノードを吸われると窓が脈打つ・描いても壊れない
import assert from 'node:assert/strict';
const { B } = await import('../src/data/balance.js');
const { createDefaultSave } = await import('../src/data/saveSchema.js');
const { HeroWebHud } = await import('../src/ui/heroWebHud.js');
const H = await import('../src/battle/heroWeb.js');

const save = createDefaultSave();
const p = save.persistent;
p.rp = 4000;
H.autoBuyHeroWeb(p);
const open = H.heroOpenCount(p);
assert.ok(open > 3, `ノードが開いている（${open}）`);

const hud = new HeroWebHud({ getP: () => p });
hud.place({ cx: 324, cy: 372, r: 76, mouthA: -Math.PI + 0.55, join: { x: 210, y: 316 } });
hud.update(0.6);
assert.equal(hud.count, open, '開いた数');
assert.ok(hud.total > open);
assert.equal(hud.loss, 0);

// 濃さがたまった：雫が流れ、管の先で消える
hud.beads = [];
hud.onFeed(12);
assert.ok(hud.beads.length >= 3, '雫が流れる');
for (let i = 0; i < 40; i++) hud.update(0.1);
assert.ok(hud.beads.every((b) => b.t < 1), '流れ終えた雫は消える');

// ノードを吸われた（強化の段が下がって、開いた数が減る）：窓が脈打つ
const before = hud.count;
const L = (await import('../src/data/webLayout.js')).layoutFor(H.HERO_SEED);
const victim = L.nodes.find((n) => n.id !== 'c' && !n.id.startsWith('r:') && H.heroNodeOwned(p, n.id) && Object.keys(H.heroNodeDef(n.id)?.ups ?? {}).length);
const up = Object.keys(H.heroNodeDef(victim.id).ups)[0];
p.baseUpgrades[up] -= 1;
const after = H.heroOpenCount(p);
assert.ok(after < before, 'ノードが減った');
hud.update(0.6);
assert.ok(hud.loss > 0.5, 'ノードを吸われると、窓が脈打つ');
assert.equal(hud.count, after);
for (let i = 0; i < 30; i++) hud.update(0.1);
assert.equal(hud.loss, 0, '脈打ちは、しばらくで消える');

// 描いても壊れない（document が無いときは、ウェブの絵は省く）
const g = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : /Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : (k in t ? t[k] : () => {})), set: (t, k, v) => { t[k] = v; return true; } });
hud.draw(g, 1.2);
const P = hud.path();
assert.ok(Math.abs(Math.hypot(P.a.x - 324, P.a.y - 372) - 78) < 0.01, '管は、窓のふちの口から出る');
assert.ok(P.a.x < 324 && P.a.y < 372, '口は、左ななめ上（濃さの管の側）');
assert.deepEqual(P.b, { x: 210, y: 316 }, '管の先は、濃さの管の底の継ぎ目');
// 左右対称：レベルの宝石（中心 96・口 -0.55・r+8 = 78）の枝と、鏡写し
import('../src/ui/hudBranch.js').then(({ branchCurve }) => {
  const L = branchCurve({ x: 96 + Math.cos(-0.55) * 78, y: 372 + Math.sin(-0.55) * 78 }, { x: 210, y: 316 });
  for (const k of ['a', 'c', 'b']) {
    assert.ok(Math.abs((L[k].x - 210) + (P[k].x - 210)) < 1e-6 && Math.abs(L[k].y - P[k].y) < 1e-6, `枝は鏡写し（${k}）`);
  }
  console.log('hero web hud: symmetric ok');
});
console.log('hero web hud: ok');
