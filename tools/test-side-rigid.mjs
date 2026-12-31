// File: tools/test-side-rigid.mjs
// 横向きの体は、伸び縮みも、傾きもしない（2026-12-31、利用者の決定）。動くのは、髪と目と、描いてあるコマだけ。
//   見ること：立ち方の揺れ・胸の帯・当たったときのつぶれ・見ているほうへ寄る頭が、左右（斜めも）では 0・正面では今までどおり・当たると、形はそのまま、うしろへ押されて戻る
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SpriteActor } from '../src/ui/spriteActor.js';
import { STAND_OF } from '../src/data/standPoses.js';
import { B } from '../src/data/balance.js';

const id = Object.keys(STAND_OF).find((k) => STAND_OF[k].kind === 'open') ?? Object.keys(STAND_OF)[0];
const make = (facing, diag = null) => { const a = new SpriteActor({ id, name: id, x: 0, y: 0, speed: 60, color: '#fff' }); a.facing = facing; a.diag = diag; a.jiggleK = 1; a.idleSway = 1.1; return a; };

/** 3 秒のあいだの、いちばん大きい動き */
function most(a, look) {
  const top = { lean: 0, jiggle: 0, squash: 0, turn: 0, push: 0 };
  a.look = look;
  for (let i = 0; i < 180; i++) {
    if (i === 60) { a.bounce(1); a.hitSquash(0.2); }
    a.update(1 / 60);
    const l = a.leanNow(), life = a.lifeNow();
    top.lean = Math.max(top.lean, Math.abs(l?.head ?? 0) + Math.abs(l?.hip ?? 0));
    top.jiggle = Math.max(top.jiggle, Math.abs(a.jiggleNow()));
    top.squash = Math.max(top.squash, Math.abs(a.squashNow()));
    top.turn = Math.max(top.turn, Math.abs(life?.turn ?? 0));
    if (Math.abs(a.pushNow()) > Math.abs(top.push)) top.push = a.pushNow();
  }
  return top;
}

for (const [facing, diag] of [['left', null], ['right', null], ['left', 'down'], ['right', 'up']]) {
  const a = make(facing, diag), t = most(a, { x: facing === 'left' ? -1 : 1, y: 0.6 });
  assert.deepEqual([t.lean, t.jiggle, t.squash, t.turn], [0, 0, 0, 0], `${facing}/${diag} 横向きの体が、伸び縮みか、傾いた`);
  assert.ok(Math.sign(t.push) === (facing === 'left' ? 1 : -1) && Math.abs(t.push) > 3 && Math.abs(t.push) < 9, `${facing} 当たったら、うしろへ押される：${t.push}`);
  assert.equal(a.pushNow(), 0, '押されたあとは、もとの場所へ戻る');
}
const f = most(make('down'), { x: 1, y: 0 });
assert.ok(f.lean > 0 && f.jiggle > 0.5 && f.squash > 0.1 && f.push === 0, '正面は、今までどおり');

// 走る・滑る・出てくる・ワープ・倒れて消える：横向きなら、傾けず、伸び縮みさせない
const rows = fs.readFileSync('src/ui/view/unitRows.js', 'utf8'), enter = fs.readFileSync('src/ui/view/enterMotion.js', 'utf8');
for (const [name, src, re] of [
  ['走る', rows, /v\.rigid \? null : this\.rushLean/], ['滑る', rows, /sk < 1 && !v\.rigid/], ['倒れて消える', rows, /if \(!v\.rigid\) g\.scale\(1 \+ 0\.3/],
  ['ワープ', rows, /v\.rigid \? 1 : Math\.max\(0\.02/], ['出てくる', enter, /v\.rigid \? 1 : p\.sx/], ['召喚', enter, /v\.rigid \? 1 : 0\.08/]
]) assert.match(src, re, `${name}ときも、横向きは変形しない`);
assert.ok(B.hitSquash.pushPx > 0);
console.log('OK side-rigid');
