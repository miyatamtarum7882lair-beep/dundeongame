// File: tools/test-wall-melt.mjs
// 手前の壁を溶かす穴（ui/wallMelt.js・ui/glScene.js。2026-12-24）：
//   主人公の姿は、手前に壁や木が何枚重なっても、はっきり見える／画面の端の壁は、不透明のまま／主人公より奥・同じ行の壁は、溶けない／
//   歩いても、急に消えたり現れたりしない／置き物は、体にかかる所だけ／薄い壁だけの穴／穴が多すぎるときは、主人公が先／
//   2D で描く物の式（JS）と、GPU のシェーダーの式が同じ／鏡の描画が、濃さを残さない（前は、鏡より手前の主人公まで薄くなった）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MELT, THIN, topKind, meltBegin, meltHole, meltAt, holeKeep, holesOver, meltNear } from '../src/ui/wallMelt.js';
import { HOLES, HOLE_IN } from '../src/ui/glScene.js';

const at = { x: 640, y: 490, s: 1.52 };   // 主人公の足もと（画面の論理の座標）
const ROW = 20;
const heroHoles = (row = ROW, a = at) => [meltHole(MELT.hero, a, row, 0), meltHole(MELT.body, a, row, 2), meltHole(MELT.ahead, a, row - 4, 3)];
const body = [[640, 480], [640, 440], [640, 400], [622, 440], [658, 440]];   // 足もと・胸・頭・左右の腕

// 1. 主人公の体：手前の壁 1 枚なら、ほとんど見えない。木が 6 本重なっても、姿は 9 割より多く見える
meltBegin(heroHoles(), { gpu: false });
for (const [x, y] of body) {
  assert.ok(meltAt(x, y, ROW + 2, 0) < 0.05, `(${x},${y})：手前の壁が、体にかかっている`);
  let seen = 1;
  for (let k = 1; k <= 6; k++) seen *= 1 - meltAt(x, y, ROW + k, 0);
  assert.ok(seen > 0.9, `(${x},${y})：6 枚重なったときの見え方 ${seen.toFixed(2)}`);
}
// 体のまわり（行く先）も見えるが、壁があることは分かる（消しきらない）
const side = meltAt(at.x + 190, at.y - 60, ROW + 2, 0);
assert.ok(side > 0.05 && side < 0.3, `体の横の壁：${side.toFixed(2)}`);

// 2. 画面の端・主人公の足もとと同じ行・奥の行は、不透明
for (const [x, y] of [[10, 300], [1270, 300], [1270, 700], [10, 700]]) assert.equal(meltAt(x, y, ROW + 5, 0), 1, `(${x},${y})：画面の端の壁が透けている`);
for (const row of [ROW, ROW - 1, ROW - 6]) assert.equal(meltAt(at.x, at.y - 60, row, 0), 1, `行 ${row}：主人公より手前でない壁が溶けている`);

// 3. なめらか：画面の 4 画素・行の 0.05 で、濃さが急に変わらない（となりのマスとの境目が、四角く切れない）
let prev = null;
for (let x = 0; x <= 1280; x += 4) { const v = meltAt(x, 430, ROW + 3, 0); if (prev !== null) assert.ok(Math.abs(v - prev) < 0.09, `x=${x}：${prev} → ${v}`); prev = v; }
prev = null;
for (let y = 0; y <= 720; y += 4) { const v = meltAt(640, y, ROW + 3, 0); if (prev !== null) assert.ok(Math.abs(v - prev) < 0.09, `y=${y}：${prev} → ${v}`); prev = v; }
prev = null;
for (let r = ROW - 2; r <= ROW + 4; r += 0.05) { const v = holeKeep(heroHoles()[0], 640, 440, r, 0); if (prev !== null) assert.ok(Math.abs(v - prev) < 0.06, `行 ${r}：${prev} → ${v}`); prev = v; }

// 4. 種類：置き物（1）は、体にかかる所だけ。薄い壁（THIN）は、すぐ奥でも半分溶ける。ふつうの壁は、奥では溶けない
assert.ok(meltAt(640, 440, ROW + 1, 1) < 0.2, '体にかかる机は、溶ける');
assert.equal(meltAt(640 + 190, 440, ROW + 1, 1), 1, '横の机は、溶けない');
const ay = at.y - MELT.ahead.up * at.s;
assert.ok(Math.abs(meltAt(640, ay, ROW - 2, THIN) - (1 - MELT.ahead.k)) < 0.01, 'すぐ奥の、薄い壁');
assert.equal(meltAt(640, ay, ROW - 2, 0), 1, 'すぐ奥の、厚い壁');
assert.equal(meltAt(640, ay, ROW - 2, 1), 1, 'すぐ奥の、置き物');

// 5. 女の子の体のまわりだけ、壁も置き物も溶ける。主人公から遠くても効く・6 行より手前の壁には、効かない
const girl = { x: 1000, y: 300, s: 1.1 };
meltBegin([...heroHoles(), meltHole(MELT.unit, girl, ROW - 5, 2)], { gpu: false });
for (const kind of [0, THIN, 1]) assert.ok(meltAt(1000, 260, ROW - 4, kind) < 0.15, `女の子にかかる物（種類 ${kind}）`);
assert.equal(meltAt(1000 + 100, 260, ROW - 4, 0), 1, '女の子の横の壁は、そのまま');

// 6. 穴が多すぎるときは、うしろから捨てる（主人公の穴は、いつも残る）
const many = [...heroHoles()];
for (let i = 0; i < HOLES + 10; i++) many.push(meltHole(MELT.unit, { x: 60 + i * 40, y: 200, s: 1 }, 4, 2));
meltBegin(many, { gpu: false });
assert.ok(meltAt(640, 440, ROW + 2, 0) < 0.05);
assert.equal(meltAt(60 + (HOLES + 9) * 40, 156, 5, 0), 1, 'あふれた穴は、効かない');
meltBegin([], { gpu: false });
assert.equal(meltAt(640, 440, ROW + 2, 0), 1, '穴が無ければ、不透明');

// 6b. 2D の置き物（桜・灯籠・鳥居・社。ui/meltLayer.js）にあける穴：体にかかる四角にだけ。奥の行の置き物・横の置き物は、そのまま描く
meltBegin(heroHoles(), { gpu: false });
assert.equal(holesOver([560, 300, 760, 600], ROW + 1).length, 1, '主人公にかかる桜');
assert.ok(holesOver([560, 300, 760, 600], ROW + 1)[0].k > 0.8);
assert.equal(holesOver([900, 300, 1100, 600], ROW + 1).length, 0, '横の桜');
assert.equal(holesOver([560, 300, 760, 600], ROW - 1).length, 0, '奥の桜');

// 6c. 高い床・段・橋（topKind）：体の穴は、足もとより高い面だけにあく（2026-12-31。立っている台の床つづきに、灰色の半円があいていた）
{
  const on = (lv, top) => { meltBegin([meltHole(MELT.hero, at, ROW, 0), meltHole(MELT.body, at, ROW, 2, 1, lv)], { gpu: false }); return meltAt(640, 440, ROW + 1, topKind(top)); };
  for (const lv of [0, 2, 5]) {
    assert.equal(on(lv, lv), 1, `高さ ${lv} に立つ：同じ高さの床は、溶けない`);
    if (lv) assert.equal(on(lv, lv - 1), 1, '低い床も、溶けない');
    assert.ok(on(lv, lv + 1) < 0.2, `高さ ${lv} に立つ：1 段高い台は、体の所だけ溶ける`);
  }
  assert.ok(on(-6, 0) < 0.2, '地下にいるとき：地上の高さの段は、溶ける');
  assert.equal(on(0, 0), 1, '地上にいるとき：下りる段（上が地面の高さ）は、溶けない');
  assert.ok(Math.abs(on(1.5, 2) - (1 - MELT.body.k * 0.5)) < 0.02, '段の途中：なめらかに');
  meltBegin(heroHoles(), { gpu: false });
  assert.ok(meltAt(640, 440, ROW + 1, topKind(2)) < 0.2, '高さを知らせない穴は、地面に立っているとみる');
  assert.equal(holesOver([560, 300, 760, 600], ROW + 1, topKind(3)).length, 1, '橋にも、体の所に穴');
  assert.equal(holesOver([560, 300, 760, 600], ROW + 1, topKind(0)).length, 0, '同じ高さの橋には、あかない');
}

// WebGL が無いとき：主人公にかかる木は、まん中がずれていても、丸ごと薄く。かからない木は、そのまま
assert.ok(meltNear([600, 250, 900, 640], ROW + 2) < 0.05);
assert.equal(meltNear([1240, 250, 1400, 640], ROW + 2), 1);

// 7. シェーダーと同じ式（ui/glScene.js の FS）。どちらかだけを直したら、ここで分かる
const gl = fs.readFileSync(new URL('../src/ui/glScene.js', import.meta.url), 'utf8');
for (const line of [
  'if (b.w < 1.5 ? abs(b.w - vFx.y) > 0.5 : b.w > 2.5 && (vFx.y < 0.1 || vFx.y > 0.5)) continue;',
  'float r = clamp(vFx.x - b.x, 0.0, 1.0) * clamp(b.x + b.y + 1.0 - vFx.x, 0.0, 1.0);',
  'if (b.w > 1.5 && b.w < 2.5 && vFx.y > 1.002) r *= clamp((vFx.y - b.w + 1.0) * 64.0 - 0.5, 0.0, 1.0);',
  'k *= 1.0 - b.z * r * (1.0 - smoothstep(${HOLE_IN}, 1.0, length((q - uHoleA[i].xy) * uHoleA[i].zw)));'
]) assert.ok(gl.includes(line), `シェーダーの式が変わった：${line}`);
assert.ok(THIN >= 0.1 && THIN <= 0.5 && HOLE_IN > 0 && HOLE_IN < 1);
assert.equal(HOLES, 16);
assert.ok(MELT.hero.k < 0.95, '壁を消しきると、そこに壁があると分からない');

// 8. 壁の鏡：描く前と後で、濃さ・保存の深さが同じ（2026-12-24：restore が 1 つ足りず、鏡より手前が全部薄くなっていた）
{
  const gradient = { addColorStop() {} };
  const stack = [];
  const base = { globalAlpha: 1, globalCompositeOperation: 'source-over', canvas: { width: 1280, height: 720 } };
  const ctx = new Proxy(base, {
    get(t, k) {
      if (k === 'save') return () => { stack.push({ ...t }); };
      if (k === 'restore') return () => { const s = stack.pop(); assert.ok(s, 'restore が多すぎる'); Object.assign(t, s); };
      if (/^create.*Gradient$/.test(String(k))) return () => gradient;
      return k in t ? t[k] : () => {};
    },
    set(t, k, v) { t[k] = v; return true; }
  });
  const hadDoc = globalThis.document;
  globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => ctx, addEventListener() {} }) };
  const { drawMirrorPersp } = await import('../src/ui/realism/mirrors.js');
  const P = { ground: (x, y, h = 0) => ({ x, y: y - h, z: 5, s: 1 }) };
  for (const dim of [false, true]) for (const alpha of [1, 0.4]) {
    drawMirrorPersp(ctx, { P, T: 64, camX: 0, camYt: 0, time: 1, units: [{ unit: { kind: 'hero' }, v: { draw() {} }, fx: 160, fy: 280 }], alpha, dim }, { x: 2, y: 3 });
    assert.equal(stack.length, 0, `鏡（dim ${dim}・濃さ ${alpha}）：save と restore の数がちがう`);
    assert.equal(base.globalAlpha, 1, '鏡の濃さが、あとの絵に残る');
  }
  globalThis.document = hadDoc;
}
console.log('wall melt: ok');
