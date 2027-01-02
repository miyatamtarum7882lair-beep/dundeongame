// File: tools/test-walk-view.mjs
// 歩きの見え方（2026-12-26）：足の出た絵が、ちゃんと出ること・右足と左足が替わること・歩いていない動きでは出ないこと・コマごとの左右のずれを戻すこと
//   ui/spriteActor.js の gaitStep・walkFrame と、ui/dungeonView.js の update、tools/sprite-walk.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { B } from '../src/data/balance.js';
import { Unit } from '../src/dungeon/unit.js';
import { DungeonView } from '../src/ui/dungeonView.js';
import { SpriteActor } from '../src/ui/spriteActor.js';
import { WALK_TAGS, writeWalk } from './sprite-walk.mjs';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'sprites');
const hero = { meta: JSON.parse(fs.readFileSync(path.join(DIR, 'hero.a.json'), 'utf8')) };
const T = hero.meta.tags;
const four = Object.fromEntries(Object.entries(T).filter(([k]) => !/^stand_|_loop$|^walk_diag_/.test(k)));
/** 4 枚の歩きだけの子（いまの女の子のほとんど）。主人公のシートから、なめらかな歩き・ななめ・立ち姿の印を外して作る。主人公は 12 枚の歩きになったので、主人公だけで確かめると、4 枚の歩きを見ていないことになる（2027-01-02） */
const plain = { meta: { ...hero.meta, profile: undefined, tags: four } };
const KINDS = [['なめらかな歩き', hero], ['4 枚の歩き', plain]];
const actor = () => new SpriteActor({ id: 'hero', x: 0, y: 0, speed: 1 });
/** いま見せるコマ（draw と同じ選び方） */
const shown = (v, sheet = hero) => (v.moving ? v.walkFrame(sheet) : v.standingFrame(sheet));
const legOf = (f, tag = 'walk_side', sheet = hero) => { const c = sheet.meta.profile?.cycles?.[tag] ?? sheet.meta.tags[`${tag}_loop`]; if (c) { const i = Array.isArray(c) ? c.indexOf(f) : f - c.from; return i >= 1 && i <= 4 ? 'A' : i >= 7 && i <= 10 ? 'B' : null; } const i = f - sheet.meta.tags[tag].from; return i === 1 ? 'A' : i === 3 ? 'B' : null; };

/** 1 マス moveSec 秒で n マス歩き、1 コマごとの足（A・B・null）を返す。gap：マスとマスのあいだで、場所の動かないコマの数 */
function walk(n, moveSec, { fps = 60, gap = 1, v = actor(), after = 0.2, sheet = hero } = {}) {
  const dt = 1 / fps, out = [], leg = () => legOf(shown(v, sheet), 'walk_side', sheet);
  v.face(1, 0);
  let x = v.gait?.x ?? 0;
  v.gaitStep(x, 0, dt);
  for (let i = 0; i < n; i++, x++) {
    for (let t = dt; t < moveSec + dt; t += dt) { v.gaitStep(x + Math.min(1, t / moveSec), 0, dt); out.push(leg()); }
    for (let k = 0; k < gap; k++) { v.gaitStep(x + 1, 0, dt); out.push(leg()); }
  }
  const end = out.length;
  for (let t = 0; t < after; t += dt) { v.gaitStep(x, 0, dt); out.push(leg()); }
  return { v, walked: out.slice(0, end), rest: out.slice(end), steps: out.filter((l, i) => l && l !== out[i - 1]) };
}

// 1. 足の出た絵が、歩いている時間の 45〜80%（前は 0〜5%）。探索の速さ・戦闘の速さ・30 コマ・120 コマのどれでも
for (const [kind, sheet] of KINDS) for (const sec of [B.explore.moveSec, 0.22, 0.15]) for (const fps of [30, 60, 120]) {
  const { walked, steps, rest } = walk(10, sec, { fps, sheet }), at = `${kind}・1 マス ${sec} 秒・${fps} コマ`;
  const share = walked.filter(Boolean).length / walked.length;
  assert.ok(share >= 0.45 && share <= 0.8, `${at}：足の出た絵が ${Math.round(share * 100)}%`);
  assert.ok(steps.length >= 4 && steps.every((l, i) => !i || l !== steps[i - 1]), `${at}：右足と左足が、順に出る ${steps.join('')}`);
  assert.equal(rest.at(-1), null, `${at}：止まったら、立ち姿`);
}

// 2. 1 マスだけの移動でも、すぐ足が出る。続けて 1 マスずつなら、反対の足
for (const [kind, sheet] of KINDS) {
  const v = actor(), seen = [];
  for (let i = 0; i < 4; i++) { const r = walk(1, 0.22, { v, sheet }); assert.ok(r.walked[0], `${kind}：動き出した、そのコマから足が出る`); seen.push(r.steps.join('')); }
  assert.deepEqual(seen, ['A', 'B', 'A', 'B'], kind);
}

// 3. ポーズ中（時間が進まない）は、そのままの絵。遠くへ動いたとき（階の移動）は、歩かない
for (const [kind, sheet] of KINDS) {
  const { v } = walk(1, 0.22, { after: 0, sheet });
  v.gaitStep(1.4, 0, 1 / 60);
  const f = shown(v, sheet);
  for (let i = 0; i < 60; i++) v.gaitStep(1.4, 0, 0);
  assert.equal(shown(v, sheet), f, `${kind}：ポーズ中は、絵が変わらない`);
  v.gaitStep(20, 8, 1 / 60);
  assert.equal(v.moving, false, '階の移動は、歩きではない');
}

// 4. 斜め：斜めの絵があれば使い、無ければ横の絵。攻撃などの向き（facing）は 4 方向のまま
{
  const v = actor();
  const diag = { meta: { ...hero.meta, profile: undefined, tags: { ...four, walk_diag_down: { from: 90, to: 93, fps: 6, loop: true }, walk_diag_up: { from: 94, to: 97, fps: 6, loop: true } } } };
  for (const [dx, dy, facing, from] of [[1, 1, 'right', 90], [-1, 1, 'left', 90], [1, -1, 'right', 94], [-1, -1, 'left', 94], [1, 0, 'right', T.walk_side.from], [0, -1, 'up', T.walk_up.from], [0, 1, 'down', null]]) {
    v.face(dx, dy);
    assert.equal(v.facing, facing);
    if (from != null) assert.equal(v.standingFrame(diag), from, `向き ${dx},${dy} の立ち姿`);
    assert.equal(v.standingFrame(plain), dx ? T.walk_side.from : dy < 0 ? T.walk_up.from : v.standingFrame(plain), '斜めの絵が無ければ、横の絵');
    v.gaitStep(0, 0, 0.016); v.gaitStep(0.1, 0, 0.016);
    if (from != null) assert.ok([from + 1, from + 3].includes(v.walkFrame(diag)), `向き ${dx},${dy} の歩き`);
    v.moving = false; v.gait = null;
  }
}

// 5. ゲームの見た目（DungeonView.update）：歩く・引き寄せられる・滑る・ワープ・道すじに沿って歩く
{
  let now = 100;
  const real = performance.now.bind(performance);
  performance.now = () => now * 1000;
  try {
    const run = (kind, start) => {
      const u = new Unit({ id: `${kind}-1`, kind, speciesId: null, name: '', spriteId: 'hero', tx: 2, ty: 2 });
      const view = Object.assign(Object.create(DungeonView.prototype), { views: new Map(), fallen: [], drawnUnits: () => [u], updateFallen() {}, kegareOf: null });
      const v = actor();
      view.viewFor = () => { view.views.set(u.id, v); return v; };
      let t0 = null;
      const exp = { map: null, progress: () => (t0 == null ? 1 : Math.min(1, (now - t0) / 0.22)) };
      const step = () => { now += 1 / 60; view.update(1 / 60, exp); };
      step();
      u.beginTurn();
      t0 = now;
      start(u);
      let legs = 0;
      for (let i = 0; i < 60; i++) { step(); if (v.moving) legs++; }
      return legs;
    };
    const at = () => now;
    assert.ok(run('hero', (u) => u.moveTo(3, 2)) >= 10, 'ふつうの移動は、歩く');
    assert.ok(run('hero', (u) => u.walkAlong([{ x: 2, y: 2 }, { x: 3, y: 2 }, { x: 4, y: 2 }])) >= 14, '道すじに沿って歩く');
    assert.ok(run('enemy', (u) => { u.moveTo(3, 2); u.glide = { fx: 2, fy: 2, at: at(), dur: 0.6 }; }) >= 25, '女の子が、ゆっくり寄ってくる');
    assert.equal(run('hero', (u) => { u.moveTo(5, 2); u.glide = { fx: 2, fy: 2, at: at(), dur: 0.6 }; }), 0, '主人公が引き寄せられているあいだは、足を出さない');
    assert.equal(run('enemy', (u) => { u.moveTo(5, 2); u.glide = { fx: 2, fy: 2, at: at(), dur: 0.6, ease: 'out' }; }), 0, '滑る床');
    assert.equal(run('enemy', (u) => { u.moveTo(5, 5); u.warpFx = { fx: 2, fy: 2, at: at(), dur: 0.7 }; }), 0, 'ワープ');
  } finally { performance.now = real; }
}

// 6. コマごとの左右のずれ：左向きでは、反対へ戻す。シートの JSON は、絵のとおり（絵を組み込み直したら書き直される）
{
  const f = T.walk_side.from + 1;
  const sheet = { meta: { ...hero.meta, profile: undefined, walkDx: { [f]: 8 } }, img: null };
  const v = actor();
  Object.defineProperty(v, 'sheet', { get: () => sheet });
  const xs = [];
  const g = new Proxy({}, { get: (_, k) => (k === 'getTransform' ? () => ({ a: 1, b: 0 }) : k === 'drawImage' ? (...a) => xs.push(a) : k === 'translate' ? (x) => xs.push(['t', x]) : () => {}), set: () => true });
  v.x = 100; v.y = 100;
  const drawX = (dx) => { xs.length = 0; v.face(dx, 0); v.moving = false; v.gait = null; v.gaitStep(0, 0, 0.016); v.gaitStep(0.1, 0, 0.016); v.gait.leg = 0; assert.equal(v.walkFrame(sheet), f); v.draw(g, 1); return xs; };
  const right = drawX(1).find((a) => a[0] !== 't');
  const shift = 8 / (hero.meta.scale ?? 1) * v.heightK;
  assert.ok(right, '絵が描かれる');
  const W = hero.meta.frameW / (hero.meta.scale ?? 1) * v.heightK;
  assert.ok(Math.abs(right.at(-4) - (100 + shift - W / 2)) < 0.01, `右向きは、右へ ${shift} px（${right.at(-4)}）`);
  assert.ok(drawX(-1).some((a) => a[0] === 't' && Math.abs(a[1] - (100 - shift)) < 0.01), '左向きは、左へ');
}
const ids = fs.readdirSync(DIR).filter((n) => n.endsWith('.json')).map((n) => n.slice(0, -5)).filter((id) => fs.existsSync(path.join(DIR, `${id}.png`)));
const old = [];
for (const id of ids) if (await writeWalk(id, { check: true })) old.push(id);
assert.deepEqual(old, [], `歩きのずれが、絵と合っていないシート（node tools/sprite-walk.mjs で書き直す）：${old.join('・')}`);
assert.ok(WALK_TAGS.includes('walk_diag_down'));

console.log(`test-walk-view：OK（シート ${ids.length} 枚）`);
