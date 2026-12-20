// File: tools/test-academy-fx.mjs
// 2026-12-19：サキュバス学園の子の HUD の演出（ui/academyFx.js と、その下の 23 こ）
//   ・どの局面でも、描ける（node には canvas が無いので、何もしない偽の 2D で）
//   ・始まったら動いていて、札が出る。終わったら（off・clear）、しばらくして、かならず消える
//   ・オーブの伸び縮み・管の揺れは、いつも ふつうの数（NaN・無限にならない）。何も無いときは 1・0
//   ・管の揺れ（腰振り）は、ひと振りで傾いて、止めたら、まっすぐへ戻る
//   ・跡（キスマーク）は、レベルの数字（オーブのまん中）に かぶらない
import assert from 'node:assert/strict';
import { AcademyFx, ACADEMY_FX_KEYS } from '../src/ui/academyFx.js';
import { strokeWave, Stroke, ChestSway } from '../src/ui/academyParts.js';
import { ACADEMY_MECHS } from '../src/battle/girls/academy/index.js';

const fakeG = () => new Proxy({}, {
  get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : /Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : (k in t ? t[k] : () => {})),
  set: (t, k, v) => { t[k] = v; return true; }
});
const A = {
  tube: { x: 109, y: 300, w: 30, h: 170 },
  surfY: 380,
  level: { x: 66, y: 520, r: 42 },
  web: { x: 182, y: 520, r: 48 },
  join: { x: 124, y: 476 },
  labelLeft: 147,
  labelYs: Object.fromEntries(ACADEMY_FX_KEYS.map((k, i) => [`aca_${k}`, 300 + i * 22]))
};
const finite = (q, what) => { for (const k of ['sx', 'sy', 'dx', 'dy']) assert.ok(Number.isFinite(q[k]), `${what} の ${k} は ふつうの数（${q[k]}）`); };
/** 進めながら、毎コマ描く */
function run(fx, sec, step = 1 / 30) {
  const g = fakeG();
  for (let t = 0; t < sec; t += step) {
    fx.update(step);
    fx.drawBack(g, A);
    fx.drawOverLevel(g, A);
    fx.draw(g, A);
    finite(fx.squash('level'), 'レベルのオーブ');
    finite(fx.squash('web'), 'ウェブのオーブ');
    assert.ok(Number.isFinite(fx.tubeSwing()), '管の揺れは ふつうの数');
  }
}

// ---- しくみ（battle）と、演出（ui）の鍵は、同じ ----
assert.deepEqual([...ACADEMY_FX_KEYS].sort(), Object.keys(ACADEMY_MECHS).sort(), 'しくみ 1 つに、演出 1 つ');

// ---- 何も無いとき：動いていない・札なし・オーブも管も そのまま。描いても落ちない ----
{
  const fx = new AcademyFx({ font: 'sans-serif' });
  assert.equal(fx.active(), false);
  assert.deepEqual(fx.labelKeys(), []);
  assert.deepEqual(fx.squash('level'), { sx: 1, sy: 1, dx: 0, dy: 0 });
  assert.deepEqual(fx.squash('web'), { sx: 1, sy: 1, dx: 0, dy: 0 });
  assert.equal(fx.tubeSwing(), 0);
  run(fx, 0.2);
  fx.event(null);
  fx.event({ key: 'noSuchGirl', phase: 'on' });   // 知らない鍵は、何もしない
  assert.equal(fx.active(), false);
  fx.draw(fakeG(), { ...A, tube: null });   // 管の場所が まだ無くても、落ちない
}

// ---- 1 つずつ：局面を順に。始まる → 札 → 終わる → 消える ----
const SCRIPTS = {
  hipSway: {
    start: [{ phase: 'on', left: 4, color: '#ff7fb0' }],
    mid: [{ phase: 'swing', side: 1 }, { phase: 'swing', side: -1 }, { phase: 'pause' }, { phase: 'swing', side: 1, final: true, solo: true }],
    end: [{ phase: 'off' }]
  },
  crest: {
    start: [{ phase: 'stroke', strokes: 1, max: 3, color: '#ff5fa2' }],
    mid: [{ phase: 'stroke', strokes: 2, max: 3 }, { phase: 'stroke', strokes: 3, max: 3 }, { phase: 'done' }, { phase: 'air', text: 'ざこ' }, { phase: 'harvest' }],
    end: [{ phase: 'off', why: 'wash' }]
  },
  cleavage: {
    start: [{ phase: 'on', depth: 1, left: 5 }],
    mid: [{ phase: 'squeeze', depth: 1 }, { phase: 'deep', depth: 2 }, { phase: 'tease' }, { phase: 'deep', depth: 3 }, { phase: 'squeeze', depth: 3 }],
    end: [{ phase: 'off', small: 2 }, { phase: 'restore' }]
  },
  kissMark: {
    start: [{ phase: 'kiss', id: 1, which: 'level', slot: 0, color: '#ff4f9a' }],
    mid: [{ phase: 'kiss', id: 2, which: 'web', slot: 1 }, { phase: 'suck', ids: [1, 2], nodeIds: [2] }, { phase: 'kiss', id: 1, which: 'level', slot: 0, again: true }, { phase: 'fade', id: 2 }],
    end: [{ phase: 'off' }]
  },
  toePick: {
    start: [{ phase: 'pinch', taken: 0, max: 3 }],
    mid: [{ phase: 'pull', k: 0.5 }, { phase: 'pull', k: 1 }, { phase: 'pluck', taken: 1, max: 3 }, { phase: 'pinch', taken: 1, max: 3 }, { phase: 'snap' }, { phase: 'wave' }],
    end: [{ phase: 'off' }]
  },
  padlock: {
    start: [{ phase: 'on', left: 10 }],
    mid: [{ phase: 'tick', left: 9 }, { phase: 'leak' }, { phase: 'strain', k: 0.8 }, { phase: 'waver' }],
    end: [{ phase: 'open' }, { phase: 'off' }]
  },
  // ---- 2 回目の 6 人 ----
  heartHands: {
    start: [{ phase: 'on', left: 6, color: '#ff8fc0' }],
    mid: [{ phase: 'tick', left: 5 }, { phase: 'poke' }, { phase: 'sad' }, { phase: 'poke' }, { phase: 'catch' }],
    end: [{ phase: 'drink' }, { phase: 'off', why: 'drink' }]
  },
  hipDrop: {
    start: [{ phase: 'drop', sit: true, left: 2 }],
    mid: [{ phase: 'grind', left: 1 }, { phase: 'drop', sit: true, again: true, left: 2 }, { phase: 'grind' }],
    end: [{ phase: 'off' }]
  },
  lickUp: {
    start: [{ phase: 'on', stage: 1 }, { phase: 'lick', stage: 1, lost: 30 }],
    mid: [{ phase: 'lick', stage: 1 }, { phase: 'stage', stage: 2 }, { phase: 'lick', stage: 2 }, { phase: 'wait' }, { phase: 'tilt' }, { phase: 'lick', stage: 3 }],
    end: [{ phase: 'off' }]
  },
  candy: {
    start: [{ phase: 'in', left: 4 }],
    mid: [{ phase: 'roll', side: 1, n: 1, left: 3 }, { phase: 'roll', side: -1, n: 2, left: 2 }, { phase: 'tease' }, { phase: 'in', left: 4, extend: true }, { phase: 'roll', side: 1, n: 3 }],
    end: [{ phase: 'off', small: 8 }, { phase: 'restore' }]
  },
  stocking: {
    start: [{ phase: 'wrap', taken: 0, max: 3 }],
    mid: [{ phase: 'twist', k: 0.5 }, { phase: 'twist', k: 1 }, { phase: 'wring', taken: 1, max: 3 }, { phase: 'twirl' }, { phase: 'twist', k: 0.5 }, { phase: 'wring', taken: 2, max: 3 }],
    end: [{ phase: 'off' }]
  },
  flick: {
    start: [{ phase: 'aim', which: 'level', stage: 1, n: 0, max: 6 }],
    mid: [{ phase: 'flick', which: 'level', n: 1, max: 6 }, { phase: 'aim', which: 'web' }, { phase: 'flick', which: 'web', n: 2 }, { phase: 'flick', which: 'level', big: true, stage: 2, n: 3 }, { phase: 'wait' }, { phase: 'open' }, { phase: 'whiff' }],
    end: [{ phase: 'off' }]
  },
  // ---- 3 回目の 6 人 ----
  fanService: {
    start: [{ phase: 'on', oshi: 0, max: 5, color: '#ff8fc0' }],
    mid: [{ phase: 'fan', kind: 'heart', oshi: 1, max: 5 }, { phase: 'fan', kind: 'beckon', oshi: 2, max: 5 }, { phase: 'fan', kind: 'point', oshi: 3, max: 5 }, { phase: 'oshi', oshi: 5, max: 5 }, { phase: 'fan', kind: 'beckon', oshi: 5, max: 5, rows: 2 }, { phase: 'cool', oshi: 4, max: 5 }, { phase: 'wink' }],
    end: [{ phase: 'off' }]
  },
  bustPress: {
    start: [{ phase: 'on', stage: 0, max: 3, color: '#ff5f8f' }],
    mid: [{ phase: 'stage', stage: 1, max: 3 }, { phase: 'stage', stage: 2, max: 3 }, { phase: 'tease' }, { phase: 'stage', stage: 3, max: 3, final: true, nodes: 1 }],
    end: [{ phase: 'off', why: 'done' }]
  },
  pafu: {
    start: [{ phase: 'on', left: 8, n: 0, melt: 0, mul: 1, speed: 1 }],
    mid: [{ phase: 'pafu', which: 'level', n: 1, mul: 1.03 }, { phase: 'pafu', which: 'web', n: 2, mul: 1.06 }, { phase: 'fast', speed: 2 }, { phase: 'pafu', which: 'level', n: 6, node: true, melt: 1, mul: 1.18 }, { phase: 'stop', why: 'done' }, { phase: 'pout' }, { phase: 'on', left: 8 }, { phase: 'pafu', which: 'web', n: 7 }],
    end: [{ phase: 'harvest' }, { phase: 'off', why: 'harvest' }]
  },
  thighPinch: {
    start: [{ phase: 'on', n: 0, max: 3, color: '#e88fb0' }],
    mid: [{ phase: 'hold', k: 0.5 }, { phase: 'squeeze', n: 1, max: 3, node: true, lost: 20 }, { phase: 'hold', k: 0.5 }, { phase: 'squeeze', n: 2, max: 3, node: false, lost: 10 }, { phase: 'tease' }],
    end: [{ phase: 'off' }]
  },
  heartbeat: {
    start: [{ phase: 'on', need: 2, left: 6, color: '#c8a8f0' }],
    mid: [{ phase: 'sync', k: 0.5 }, { phase: 'synced', left: 6 }, { phase: 'beat', lost: 30, left: 5 }, { phase: 'drift', k: 0.5 }, { phase: 'back', synced: true }, { phase: 'beat', lost: 30, left: 4 }, { phase: 'hide' }],
    end: [{ phase: 'off' }]
  },
  stringPull: {
    start: [{ phase: 'pinch', left: 8, fat: 1 }],
    mid: [{ phase: 'stretch', k: 0.5, fat: 1.2 }, { phase: 'slurp', len: 14, n: 1, lost: 30 }, { phase: 'stretch', k: 0.5 }, { phase: 'slurp', len: 18, n: 2, longer: true, fat: 2 }, { phase: 'shh' }, { phase: 'stretch', k: 1 }],
    end: [{ phase: 'snap', k: 1 }, { phase: 'off', why: 'snap' }]
  },
  // 4 回目（2026-12-19）
  scale: {
    start: [{ phase: 'on', heavy: 'even', tilt: 0, n: 0, max: 3, tight: 0, color: '#ff8fc0' }],
    mid: [{ phase: 'weigh', heavy: 'level', tilt: 0.8, k: 0.33, n: 0, max: 3 }, { phase: 'seize', heavy: 'level', n: 1, max: 3, tight: 1, lost: 40 }, { phase: 'weigh', heavy: 'web', tilt: -0.7, n: 1, max: 3 }, { phase: 'seize', heavy: 'web', n: 2, max: 3, tight: 2, node: true }, { phase: 'tight', tight: 3 }, { phase: 'pause' }, { phase: 'rage', n: 2, max: 0, tight: 3 }, { phase: 'seize', heavy: 'even', n: 3, max: 0, tight: 3, node: true, lost: 20, rage: true }, { phase: 'tease' }],
    end: [{ phase: 'off', why: 'done' }]
  },
  loosen: {
    start: [{ phase: 'add', hearts: 1, max: 4, gained: 1, left: 6, color: '#ff8fc8' }],
    mid: [{ phase: 'add', hearts: 2, max: 4, gained: 1, left: 6 }, { phase: 'tick', hearts: 2, max: 4, left: 5 }, { phase: 'add', hearts: 4, max: 4, gained: 2, left: 6 }, { phase: 'tease' }],
    end: [{ phase: 'burst', hearts: 4 }, { phase: 'off', why: 'burst' }]
  },
  bosom: {
    start: [{ phase: 'on', left: 6, melt: 0, max: 3, color: '#ff8fb0' }],
    mid: [{ phase: 'warm', left: 5, melt: 0 }, { phase: 'melt', melt: 1, max: 3, made: 1, left: 4 }, { phase: 'melt', melt: 3, max: 3, made: 2, left: 2 }, { phase: 'stop', why: 'done', keep: 8, melt: 3 }, { phase: 'keep', keep: 7, melt: 3 }, { phase: 'close' }, { phase: 'on', left: 6, melt: 3, max: 3 }, { phase: 'harvest', melt: 3 }],
    end: [{ phase: 'off', why: 'harvest' }]
  },
  thighClamp: {
    start: [{ phase: 'on', left: 8, n: 0, stage: 1, mul: 1, color: '#ff8fb8' }],
    mid: [{ phase: 'squeeze', n: 1, stage: 1, mul: 1.04, left: 8 }, { phase: 'squeeze', n: 3, stage: 2, mul: 1.12, left: 6, up: true }, { phase: 'tight', stage: 3, n: 3, mul: 1.12, left: 6 }, { phase: 'squeeze', n: 4, stage: 3, mul: 1.16, left: 5 }, { phase: 'harvest', mul: 1.16 }, { phase: 'tease' }],
    end: [{ phase: 'off', why: 'harvest' }]
  },
  lift: {
    start: [{ phase: 'on', left: 6, n: 0, stage: 1, color: '#ff8fc0' }],
    mid: [{ phase: 'bounce', which: 'level', n: 1, stage: 1, part: 'foot', made: 1, left: 6 }, { phase: 'bounce', which: 'web', n: 2, stage: 1, part: 'foot', made: 1, left: 6 }, { phase: 'bounce', which: 'level', n: 5, stage: 2, part: 'knee', made: 1, up: true, left: 4 }, { phase: 'bounce', which: 'web', n: 8, stage: 3, part: 'chest', made: 1, node: true, up: true, left: 3 }, { phase: 'tease' }, { phase: 'bounce', which: 'level', n: 9, stage: 3, part: 'chest', made: 1, left: 3 }],
    end: [{ phase: 'off', why: 'done' }]
  }
};
assert.deepEqual(Object.keys(SCRIPTS).sort(), [...ACADEMY_FX_KEYS].sort(), 'ぜんぶを試す');
for (const key of ACADEMY_FX_KEYS) {
  const S = SCRIPTS[key];
  const fx = new AcademyFx({ font: 'sans-serif' });
  for (const ev of S.start) fx.event({ key, ...ev });
  run(fx, 0.6);
  assert.equal(fx.active(), true, `${key}：始まったら、動いている`);
  assert.deepEqual(fx.labelKeys(), [key], `${key}：札は、その子のぶんだけ`);
  for (const ev of S.mid) { fx.event({ key, ...ev }); run(fx, 0.45); }
  assert.equal(fx.active(), true, `${key}：途中も、動いている`);
  for (const ev of S.end) { fx.event({ key, ...ev }); run(fx, 0.3); }
  assert.deepEqual(fx.labelKeys(), [], `${key}：終わったら、札は すぐ消える`);
  run(fx, 8);
  assert.equal(fx.active(), false, `${key}：終わったら、かならず消える`);
  assert.deepEqual(fx.squash('level'), { sx: 1, sy: 1, dx: 0, dy: 0 }, `${key}：レベルのオーブは 元どおり`);
  assert.deepEqual(fx.squash('web'), { sx: 1, sy: 1, dx: 0, dy: 0 }, `${key}：ウェブのオーブは 元どおり`);
  assert.ok(Math.abs(fx.tubeSwing()) < 0.002, `${key}：管は まっすぐ`);

  // 途中で、拠点へ（{ clear: true }）：その場で、ぜんぶ消える
  for (const ev of [...S.start, ...S.mid]) { fx.event({ key, ...ev }); run(fx, 0.2); }
  assert.equal(fx.active(), true);
  fx.event({ clear: true });
  assert.equal(fx.active(), false, `${key}：clear で、その場で消える`);
  assert.deepEqual(fx.labelKeys(), []);
  assert.equal(fx.tubeSwing(), 0);
}

// ---- 腰振り：ひと振りで 管が傾く（左右で 逆）。画面をはみ出すほどは 傾かない ----
{
  const peak = (side) => {
    const fx = new AcademyFx();
    fx.event({ key: 'hipSway', phase: 'on', left: 4 });
    fx.event({ key: 'hipSway', phase: 'swing', side });
    let best = 0;
    for (let i = 0; i < 40; i++) { fx.update(1 / 30); if (Math.abs(fx.tubeSwing()) > Math.abs(best)) best = fx.tubeSwing(); }
    return best;
  };
  const r = peak(1);
  const l = peak(-1);
  assert.ok(Math.abs(r) > 0.05 && Math.abs(l) > 0.05, `ひと振りで、目に見えて傾く（${r.toFixed(3)}・${l.toFixed(3)}）`);
  assert.ok(Math.sign(r) === -Math.sign(l), '左右で、逆へ');
  assert.ok(Math.abs(r) < 0.35 && Math.abs(l) < 0.35, '傾きすぎない（管は約 13cm。根もとは動かない）');
}

// ---- 管に付く演出（淫紋・南京錠）は、管が揺れていても、札が出る ----
{
  const fx = new AcademyFx();
  fx.event({ key: 'hipSway', phase: 'on', left: 4 });
  fx.event({ key: 'hipSway', phase: 'swing', side: 1 });
  fx.event({ key: 'crest', phase: 'stroke', strokes: 1, max: 3 });
  fx.event({ key: 'padlock', phase: 'on', left: 10 });
  for (let i = 0; i < 6; i++) fx.update(1 / 30);
  assert.ok(Math.abs(fx.tubeSwing()) > 0.01);
  assert.deepEqual(fx.labelKeys(), ['hipSway', 'crest', 'padlock'], '札は、決まった順に積む');
  const texts = [];
  const g = fakeG();
  g.fillText = (s) => { texts.push(String(s)); };
  fx.draw(g, A);
  assert.ok(texts.some((s) => s.includes('南京錠')), `南京錠の札が出る（${texts.join('／')}）`);
  assert.ok(texts.some((s) => s.includes('淫紋')), `淫紋の札が出る（${texts.join('／')}）`);
}

// ---- 管を胸ではさむ 4 つ（谷間・乳圧・ぱふぱふ・天秤。2026-12-20）：オーブには、乗せない。こすっているあいだも、2 つのオーブは、動かない・つぶれない ----
{
  const ONE = { sx: 1, sy: 1, dx: 0, dy: 0 };
  const RUB = {
    cleavage: [{ phase: 'on', depth: 1 }, { phase: 'squeeze', depth: 2, gain: 8 }, { phase: 'deep', depth: 3 }, { phase: 'squeeze', depth: 3, gain: 12 }, { phase: 'off' }],
    bustPress: [{ phase: 'on', stage: 0, max: 3 }, { phase: 'stage', stage: 1, max: 3 }, { phase: 'stage', stage: 3, max: 3, final: true }, { phase: 'off' }],
    pafu: [{ phase: 'on' }, { phase: 'pafu', which: 'level', n: 1 }, { phase: 'pafu', which: 'web', n: 2, node: true }, { phase: 'stop' }, { phase: 'off' }],
    scale: [{ phase: 'on', heavy: 'level', tilt: 1 }, { phase: 'seize', heavy: 'level', n: 1, tight: 1 }, { phase: 'seize', heavy: 'web', n: 2, tight: 2, node: true }, { phase: 'off' }]
  };
  for (const [key, list] of Object.entries(RUB)) {
    const fx = new AcademyFx();
    for (const ev of list) {
      fx.event({ key, ...ev });
      for (let n = 0; n < 24; n++) {
        fx.update(1 / 30);
        for (const w of ['level', 'web']) assert.deepEqual(fx.squash(w), ONE, `${key}（${ev.phase}）：${w} のオーブは、動かない`);
      }
    }
  }
}

// ---- 足指：引っぱるほど、ウェブのオーブが 上へ伸びる。レベルのオーブは動かさない ----
{
  const fx = new AcademyFx();
  fx.event({ key: 'toePick', phase: 'pinch', taken: 0, max: 3 });
  for (let i = 0; i < 20; i++) fx.update(1 / 30);
  const q0 = fx.squash('web');
  fx.event({ key: 'toePick', phase: 'pull', k: 1 });
  for (let i = 0; i < 30; i++) fx.update(1 / 30);
  const q1 = fx.squash('web');
  assert.ok(q1.sy > q0.sy || q1.dy < q0.dy, `引っぱると、上へ（sy ${q0.sy.toFixed(3)} → ${q1.sy.toFixed(3)}・dy ${q0.dy.toFixed(2)} → ${q1.dy.toFixed(2)}）`);
  assert.deepEqual(fx.squash('level'), { sx: 1, sy: 1, dx: 0, dy: 0 });
}

// ---- キスマーク：跡は、オーブのまん中（レベルの数字）を空けて、ふち寄りに ----
{
  const fx = new AcademyFx();
  const marks = fx.fx.kissMark;
  for (let slot = 0; slot < 4; slot++) fx.event({ key: 'kissMark', phase: 'kiss', id: slot + 1, which: slot % 2 ? 'web' : 'level', slot });
  run(fx, 0.8);
  for (const m of marks.marks) {
    const p = marks.pos(m);
    const o = A[m.which];
    const d = Math.hypot(p.x - o.x, p.y - o.y) / o.r;
    assert.ok(d > 0.6 && d < 0.95, `跡 ${m.id} は、ふち寄り（まん中から 半径の ${d.toFixed(2)} 倍）`);
    assert.ok(Math.abs(p.y - o.y) > o.r * 0.45, `跡 ${m.id} は、数字の行に かぶらない`);
  }
}

// ---- 南京錠：倒したら 鍵が落ちる（drop）。あく・落ちる のどちらでも、錠は消える ----
for (const how of ['open', 'drop']) {
  const fx = new AcademyFx();
  fx.event({ key: 'padlock', phase: 'on', left: 10 });
  run(fx, 0.5);
  fx.event({ key: 'padlock', phase: how });
  assert.deepEqual(fx.labelKeys(), [], `${how}：札は すぐ消える`);
  run(fx, 6);
  assert.equal(fx.active(), false, `${how}：錠は かならず消える`);
}

// ==== 2 回目の 6 人 ====
const after = (fx, sec, step = 1 / 30) => { for (let t = 0; t < sec; t += step) fx.update(step); return fx; };
const draws = (fx) => {
  const texts = [];
  const g = fakeG();
  g.fillText = (s) => { texts.push(String(s)); };
  fx.drawBack(g, A);
  fx.drawOverLevel(g, A);
  fx.draw(g, A);
  return texts;
};

// ---- 管に付く演出（お手々・舐めあげ）も、管が揺れていても、札が出る ----
{
  const fx = new AcademyFx();
  fx.event({ key: 'hipSway', phase: 'on', left: 4 });
  fx.event({ key: 'hipSway', phase: 'swing', side: 1 });
  fx.event({ key: 'heartHands', phase: 'on', left: 6 });
  fx.event({ key: 'lickUp', phase: 'lick', stage: 2 });
  after(fx, 0.2);
  assert.ok(Math.abs(fx.tubeSwing()) > 0.01);
  const texts = draws(fx);
  assert.ok(texts.some((s) => s.includes('お手々')), `お手々の札が出る（${texts.join('／')}）`);
  assert.ok(texts.some((s) => s.includes('舐めあげ（速さ 2）')), `舐めあげの札が出る（${texts.join('／')}）`);
  assert.equal(texts.filter((s) => s.includes('お手々')).length, 1, '札は、1 回だけ描く');
}

// ---- お手々：誘いを断られたら、手を出していなくても、しょんぼりが見えて、すぐ消える ----
{
  const fx = new AcademyFx();
  fx.event({ key: 'heartHands', phase: 'sad' });
  after(fx, 0.3);
  assert.equal(fx.active(), true, 'しょんぼりが見える');
  assert.deepEqual(fx.labelKeys(), [], '札は出ない（包んでいない）');
  after(fx, 5);
  assert.equal(fx.active(), false);
}

// ---- ヒップドロップ：落ちてくるあいだは つぶれない。どすんで、2 つのオーブが つぶれる（縦に低く・横に広く）。座っているあいだ、沈んだまま ----
{
  const fx = new AcademyFx();
  fx.event({ key: 'hipDrop', phase: 'drop', sit: true, left: 2 });
  after(fx, 0.05);
  assert.deepEqual(fx.squash('level'), { sx: 1, sy: 1, dx: 0, dy: 0 }, '落ちてくるあいだは、まだ つぶれない');
  let low = { level: 1, web: 1 };
  for (let i = 0; i < 40; i++) { fx.update(1 / 30); for (const w of ['level', 'web']) low[w] = Math.min(low[w], fx.squash(w).sy); }
  assert.ok(low.level < 0.9 && low.web < 0.9, `どすんで、2 つとも つぶれる（${low.level.toFixed(3)}・${low.web.toFixed(3)}）`);
  after(fx, 2);
  const q = fx.squash('level');
  assert.ok(q.sy < 1 && q.sx > 1 && q.dy > 0, '座っているあいだ、沈んだまま');
  assert.deepEqual(fx.labelKeys(), ['hipDrop']);
  // ぐりぐり：左右に ずれる
  fx.event({ key: 'hipDrop', phase: 'grind' });
  let side = 0;
  for (let i = 0; i < 20; i++) { fx.update(1 / 30); side = Math.max(side, Math.abs(fx.squash('web').dx)); }
  assert.ok(side > 1, `ぐりぐりで、左右に ずれる（${side.toFixed(2)}）`);
  fx.event({ key: 'hipDrop', phase: 'off' });
  after(fx, 3);
  assert.equal(fx.active(), false);
}
// 座れなかった（オーブを、ほかの子が押さえている）：はずんで、ひとりでに消える。札は出ない
{
  const fx = new AcademyFx();
  fx.event({ key: 'hipDrop', phase: 'drop', sit: false });
  assert.deepEqual(fx.labelKeys(), []);
  after(fx, 0.3);
  assert.equal(fx.active(), true);
  after(fx, 4);
  assert.equal(fx.active(), false, '座らないときは、ひとりでに消える');
}
// 空振り：オーブは つぶれない。ひとりでに消える
{
  const fx = new AcademyFx();
  fx.event({ key: 'hipDrop', phase: 'miss' });
  for (let i = 0; i < 20; i++) { fx.update(1 / 30); draws(fx); assert.deepEqual(fx.squash('level'), { sx: 1, sy: 1, dx: 0, dy: 0 }, '空振りでは、つぶれない'); }
  after(fx, 3);
  assert.equal(fx.active(), false);
}

// ---- 飴玉：転がすほっぺへ、レベルのオーブが寄る（左右）。溶けるほど小さく。出たあとは、戻るまで小さい。ウェブのオーブは動かさない ----
{
  const fx = new AcademyFx();
  fx.event({ key: 'candy', phase: 'in', left: 4 });
  after(fx, 0.5);
  fx.event({ key: 'candy', phase: 'roll', side: 1, n: 1 });
  after(fx, 1);
  const r = fx.squash('level');
  fx.event({ key: 'candy', phase: 'roll', side: -1, n: 2 });
  after(fx, 1);
  const l = fx.squash('level');
  assert.ok(r.dx > 1 && l.dx < -1, `ほっぺからほっぺへ（${r.dx.toFixed(1)} → ${l.dx.toFixed(1)}）`);
  assert.ok(Math.abs(r.dx) < A.level.r * 0.3, '寄りすぎない（画面の左下の角から はみ出さない）');
  assert.ok(l.sx < r.sx && l.sx < 1, '転がすほど、小さく');
  assert.deepEqual(fx.squash('web'), { sx: 1, sy: 1, dx: 0, dy: 0 });
  fx.event({ key: 'candy', phase: 'off', small: 8 });
  after(fx, 3);
  assert.ok(fx.squash('level').sx < 0.95, '出たあとも、しばらく小さい');
  assert.equal(fx.active(), true);
  fx.event({ key: 'candy', phase: 'restore' });
  after(fx, 4);
  assert.deepEqual(fx.squash('level'), { sx: 1, sy: 1, dx: 0, dy: 0 }, '戻ったら、元の大きさ');
  assert.equal(fx.active(), false);
}

// ---- ストッキング：ねじるほど、ウェブのオーブが しぼられる（横に細く）。絞る瞬間が いちばん。レベルのオーブは動かさない ----
{
  const fx = new AcademyFx();
  fx.event({ key: 'stocking', phase: 'wrap', taken: 0, max: 3 });
  after(fx, 1);
  assert.deepEqual(fx.squash('web'), { sx: 1, sy: 1, dx: 0, dy: 0 }, '包んだだけでは、しぼらない');
  fx.event({ key: 'stocking', phase: 'twist', k: 1 });
  after(fx, 1.5);
  const tw = fx.squash('web').sx;
  fx.event({ key: 'stocking', phase: 'wring', taken: 1, max: 3 });
  let low = 1;
  for (let i = 0; i < 40; i++) { fx.update(1 / 30); low = Math.min(low, fx.squash('web').sx); }
  assert.ok(tw < 1 && low < tw, `ねじって細く、絞って もっと細く（${tw.toFixed(3)} → ${low.toFixed(3)}）`);
  assert.deepEqual(fx.squash('level'), { sx: 1, sy: 1, dx: 0, dy: 0 });
  assert.ok(draws(fx).some((s) => s.includes('ストッキング 1/3')), '札に、こした数');
}

// ---- でこぴん：弾かれたオーブだけが揺れる（外へ）。本気のほうが大きい。ねらっていないときの ひと弾きは、ひとりでに消える ----
{
  const peak = (ev) => {
    const fx = new AcademyFx();
    fx.event({ key: 'flick', phase: 'aim', which: ev.which, n: 0, max: 6 });
    after(fx, 0.5);
    fx.event({ key: 'flick', phase: 'flick', ...ev });
    const out = { level: 0, web: 0 };
    for (let i = 0; i < 30; i++) { fx.update(1 / 30); for (const w of ['level', 'web']) if (Math.abs(fx.squash(w).dx) > Math.abs(out[w])) out[w] = fx.squash(w).dx; }
    return out;
  };
  const lv = peak({ which: 'level' });
  const wb = peak({ which: 'web' });
  const big = peak({ which: 'level', big: true });
  assert.ok(lv.level < -1 && lv.web === 0, `レベルを弾くと、レベルだけ、左へ（${lv.level.toFixed(2)}）`);
  assert.ok(wb.web > 1 && wb.level === 0, `ウェブを弾くと、ウェブだけ、右へ（${wb.web.toFixed(2)}）`);
  assert.ok(Math.abs(big.level) > Math.abs(lv.level), '本気のほうが、大きく揺れる');
  const fx = new AcademyFx();
  fx.event({ key: 'flick', phase: 'flick', which: 'web', solo: true });
  after(fx, 0.3);
  assert.equal(fx.active(), true);
  assert.deepEqual(fx.labelKeys(), [], 'ひと弾きだけなら、札は出ない');
  after(fx, 5);
  assert.equal(fx.active(), false, 'ひと弾きは、ひとりでに消える');
}

// ================= 3 回目の 6 人 =================
const ONE = { sx: 1, sy: 1, dx: 0, dy: 0 };
// EXP の札・堕ち度のハートの場所も渡したとき（main.js が渡す形）
const A2 = { ...A, exp: { x: 66, y: 580 }, fall: { hearts: [0, 1, 2, 3, 4].map((i) => ({ x: 91, y: 452 - i * 24 })), level: 3 } };
const draws2 = (fx) => { const texts = []; const g = fakeG(); g.fillText = (t) => { texts.push(String(t)); }; fx.drawBack(g, A2); fx.drawOverLevel(g, A2); fx.draw(g, A2); return texts; };
const after2 = (fx, sec) => { for (let t = 0; t < sec; t += 1 / 30) { fx.update(1 / 30); draws2(fx); } };

// ---- ファンサ：ハートが、手のひらへ届く。ガチ恋の手招きは 2 列。札に星。オーブは動かさない ----
{
  const fx = new AcademyFx();
  fx.event({ key: 'fanService', phase: 'on', oshi: 0, max: 5 });
  after2(fx, 0.5);
  fx.event({ key: 'fanService', phase: 'fan', kind: 'heart', oshi: 3, max: 5 });
  const one = fx.fx.fanService.fly.length;
  assert.ok(one >= 5, `ファンサで、ハートが流れる（${one}）`);
  assert.ok(draws2(fx).some((t) => t.includes('推し度 ★★★☆☆')), '札に、推し度の星');
  for (let i = 0; i < 75; i++) { fx.update(1 / 30); draws2(fx); assert.deepEqual(fx.squash('level'), ONE); assert.deepEqual(fx.squash('web'), ONE); }
  assert.equal(fx.fx.fanService.got, one, 'ハートは、ぜんぶ、手のひらへ届く');
  assert.equal(fx.fx.fanService.fly.length, 0);
  fx.event({ key: 'fanService', phase: 'fan', kind: 'beckon', oshi: 5, max: 5, rows: 2 });
  assert.ok(fx.fx.fanService.fly.length >= one * 2, 'ガチ恋の手招きは、ハートが 2 列');
  assert.ok(draws2(fx).some((t) => t.includes('ガチ恋')), '札が「ガチ恋」に');
  // 断られて固まる：始まっていなくても見えて、ひとりでに消える。札は出ない
  const w = new AcademyFx();
  w.event({ key: 'fanService', phase: 'wink' });
  after2(w, 0.4);
  assert.equal(w.active(), true);
  assert.deepEqual(w.labelKeys(), []);
  after2(w, 4);
  assert.equal(w.active(), false, '固まった手は、ひとりでに消える');
}

// ---- 乳圧（2026-12-20：管をはさんで、こする）：段が進むほど、強くこする。段ごとに、ハートが、管をのぼる。オーブは、つぶれない ----
{
  const fx = new AcademyFx();
  const P = fx.fx.bustPress;
  fx.event({ key: 'bustPress', phase: 'on', stage: 0, max: 3 });
  after2(fx, 1.5);
  const w0 = P.weight();
  assert.equal(P.bits.length, 0, 'はさんだだけでは、ハートは出ない');
  fx.event({ key: 'bustPress', phase: 'stage', stage: 1, max: 3 });
  const b1 = P.bits.length;
  assert.ok(b1 >= 4, 'こすられると、ハートが、管をのぼる');
  assert.ok(P.bits.list.every((b) => b.vy < 0), 'ハートは、上へ');
  after2(fx, 1.5);
  const w1 = P.weight();
  fx.event({ key: 'bustPress', phase: 'stage', stage: 3, max: 3, final: true });
  assert.ok(P.bits.length > b1, '最後の段は、ハートが多い');
  for (let i = 0; i < 60; i++) { fx.update(1 / 30); draws2(fx); assert.deepEqual(fx.squash('level'), ONE, 'オーブは、つぶれない'); assert.deepEqual(fx.squash('web'), ONE); }
  const w3 = P.weight();
  assert.ok(w0 === 0 && w1 > w0 && w3 > w1 && w3 > 0.95, `段が進むほど、強くこする（${w0.toFixed(2)} → ${w1.toFixed(2)} → ${w3.toFixed(2)}）`);
  assert.ok(draws2(fx).some((t) => t.includes('乳圧 3/3 段')), '札に、段');
  fx.event({ key: 'bustPress', phase: 'off' });
  after2(fx, 4);
  assert.equal(fx.active(), false, '持ち上がれば、消える');
  // 揺らすだけ：はさまない
  const t = new AcademyFx();
  t.event({ key: 'bustPress', phase: 'tease' });
  for (let i = 0; i < 20; i++) { t.update(1 / 30); draws2(t); assert.deepEqual(t.squash('level'), ONE, '揺らすだけでは、つぶれない'); }
  assert.equal(t.active(), true);
  after2(t, 4);
  assert.equal(t.active(), false);
}

// ---- ぱふぱふ（2026-12-20：管をはさんで、こする）：ぱふっ、の側の胸だけが、こすり上げる。オーブは沈まない。やめても、溶けこみの札は残る。消えたら、札も消える ----
{
  const top = (which) => {
    const fx = new AcademyFx();
    fx.event({ key: 'pafu', phase: 'on', left: 8 });
    after2(fx, 0.5);
    fx.event({ key: 'pafu', phase: 'pafu', which, n: 1, mul: 1.03 });
    assert.ok(fx.fx.pafu.bits.length >= 3, 'ぱふっ、で、ハートが、管をのぼる');
    assert.equal(fx.fx.pafu.flows.length, 0, 'ノードが溶けこまない回は、枝管を流れない');
    const out = { level: 0, web: 0 };
    for (let i = 0; i < 20; i++) { fx.update(1 / 30); draws2(fx); for (const k of ['level', 'web']) { out[k] = Math.max(out[k], fx.fx.pafu.press(k)); assert.deepEqual(fx.squash(k), ONE, 'オーブは、沈まない'); } }
    return out;
  };
  const lv = top('level');
  const wb = top('web');
  assert.ok(lv.level > 0.9 && lv.web === 0, `左へ、ぱふっ：左の胸だけ、こすり上げる（${lv.level.toFixed(2)}）`);
  assert.ok(wb.web > 0.9 && wb.level === 0, `右へ、ぱふっ：右の胸だけ、こすり上げる（${wb.web.toFixed(2)}）`);
  const fx = new AcademyFx();
  fx.event({ key: 'pafu', phase: 'on', left: 8 });
  fx.event({ key: 'pafu', phase: 'pafu', which: 'web', n: 6, node: true, melt: 1, mul: 1.18, left: 5 });
  assert.ok(fx.fx.pafu.flows.some((f) => f.node), 'ノードが溶けこむときは、青い流れ');
  after2(fx, 1);
  assert.ok(draws2(fx).some((t) => t.includes('ぱふぱふ ×1.18・ノード 1（あと 5）')), '札に、倍率とノード');
  fx.event({ key: 'pafu', phase: 'stop' });
  after2(fx, 3);
  assert.deepEqual(fx.labelKeys(), ['pafu'], 'やめても、溶けこみの札は残る');
  assert.ok(draws2(fx).some((t) => t.includes('溶けこみ ×1.18')), '札は「溶けこみ」に');
  assert.equal(fx.fx.pafu.k < 0.02, true, '胸は、上がって消える');
  fx.event({ key: 'pafu', phase: 'off', why: 'fade' });
  after2(fx, 3);
  assert.deepEqual(fx.labelKeys(), []);
  assert.equal(fx.active(), false);
}

// ---- 太もも：きゅっ、で、2 つのオーブが、たがいに寄せられて、縦につぶれる ----
{
  const fx = new AcademyFx();
  fx.event({ key: 'thighPinch', phase: 'on', n: 0, max: 3 });
  after2(fx, 1.2);
  const hold = { level: fx.squash('level'), web: fx.squash('web') };
  fx.event({ key: 'thighPinch', phase: 'squeeze', n: 1, max: 3, node: true, lost: 12 });
  const peak = { level: { ...ONE }, web: { ...ONE } };
  for (let i = 0; i < 24; i++) { fx.update(1 / 30); draws2(fx); for (const k of ['level', 'web']) if (Math.abs(fx.squash(k).dx) > Math.abs(peak[k].dx)) peak[k] = fx.squash(k); }
  assert.ok(hold.level.dx > 0 && hold.web.dx < 0, 'はさまれているあいだ、少し寄る');
  assert.ok(peak.level.dx > hold.level.dx + 3 && peak.web.dx < hold.web.dx - 3, `きゅっ、で、たがいに寄る（${peak.level.dx.toFixed(1)}・${peak.web.dx.toFixed(1)}）`);
  assert.ok(peak.level.sx < 0.92 && peak.level.sy > 1, '横につぶれて、縦にのびる');
  assert.ok(peak.level.dx < A.web.x - A.level.x - A.level.r - A.web.r + 12, '寄りすぎない（2 つのオーブは、重ならない）');
  assert.ok(draws2(fx).some((t) => t.includes('太もも 1/3')), '札に、回数');
  fx.event({ key: 'thighPinch', phase: 'off' });
  after2(fx, 4);
  assert.deepEqual(fx.squash('level'), ONE);
  assert.deepEqual(fx.squash('web'), ONE);
}

// ---- 心音：重なるまでは「重なるまで」、重なったら「心音のポンプ」。ひと打ちで、脈が流れて、彼女のハートへ届く。オーブは動かさない ----
{
  const fx = new AcademyFx();
  const H = fx.fx.heartbeat;
  fx.event({ key: 'heartbeat', phase: 'on', need: 2, left: 6 });
  after2(fx, 0.5);
  assert.ok(draws2(fx).some((t) => t.includes('心音（重なるまで 2）')), '札：重なるまで');
  assert.notEqual(H.hp, H.ph, 'はじめは、ずれている');
  fx.event({ key: 'heartbeat', phase: 'sync', k: 0.5 });
  after2(fx, 0.5);
  assert.ok(draws2(fx).some((t) => t.includes('心音（重なるまで 1）')));
  fx.event({ key: 'heartbeat', phase: 'synced', left: 6 });
  after2(fx, 0.5);
  assert.equal(H.hp, H.ph, '重なったら、ぴったり同じ');
  assert.ok(draws2(fx).some((t) => t.includes('心音のポンプ（あと 6）')), '札：心音のポンプ');
  fx.event({ key: 'heartbeat', phase: 'beat', lost: 30, left: 5 });
  assert.equal(H.pulses.length, 3, 'ひと打ちで、脈が流れる');
  for (let i = 0; i < 60; i++) { fx.update(1 / 30); draws2(fx); assert.deepEqual(fx.squash('level'), ONE); assert.deepEqual(fx.squash('web'), ONE); }
  assert.equal(H.pulses.length, 0, '脈は、彼女のハートへ届く');
  fx.event({ key: 'heartbeat', phase: 'drift', k: 0.5 });
  after2(fx, 1);
  assert.notEqual(H.hp, H.ph, 'ずれていく');
  assert.ok(draws2(fx).some((t) => t.includes('ずれ')), '札に「ずれ」');
  fx.event({ key: 'heartbeat', phase: 'back', synced: true });
  after2(fx, 0.2);
  assert.equal(H.hp, H.ph, '見える所へ戻れば、また重なる');
  // 堕ち度のハートの場所が無くても、描ける（管の左に、あるものとして）
  const g = fakeG();
  fx.draw(g, A);
  fx.draw(g, { ...A, tube: null, join: null });
}

// ---- 糸引き：のばすほど、糸がのびる。すすったら、長さが札に出て、つまみなおす。管が揺れていても、札は出る ----
{
  const fx = new AcademyFx();
  const S = fx.fx.stringPull;
  fx.event({ key: 'stringPull', phase: 'pinch', left: 8, fat: 1 });
  after2(fx, 1);
  const a = S.shown;
  fx.event({ key: 'stringPull', phase: 'stretch', k: 0.5 });
  after2(fx, 2.5);
  const b = S.shown;
  assert.ok(a < 0.2 && b > a + 0.3, `のばすと、のびる（${a.toFixed(2)} → ${b.toFixed(2)}）`);
  fx.event({ key: 'stringPull', phase: 'slurp', len: 14, n: 1, lost: 30, left: 6 });
  after2(fx, 0.4);
  assert.ok(S.slurp > 0, 'すすっている');
  after2(fx, 2);
  assert.equal(S.slurp, 0);
  assert.ok(S.shown < 0.3, 'すすったあと、つまみなおす（糸は短い）');
  assert.ok(draws2(fx).some((t) => t.includes('糸引き（あと 6）・14cm')), '札に、糸の長さ');
  fx.event({ key: 'stringPull', phase: 'slurp', len: 18, n: 2, longer: true });
  after2(fx, 1.2);
  assert.ok(draws2(fx).some((t) => t.includes('前回より長い')), '3 本目からは「前回より長い♡」');
  for (let i = 0; i < 30; i++) { assert.deepEqual(fx.squash('level'), ONE); assert.deepEqual(fx.squash('web'), ONE); fx.update(1 / 30); }
  // 管が揺れていても、札は出る
  fx.event({ key: 'hipSway', phase: 'on', left: 4 });
  fx.event({ key: 'hipSway', phase: 'swing', side: 1 });
  for (let i = 0; i < 6; i++) fx.update(1 / 30);
  assert.ok(Math.abs(fx.tubeSwing()) > 0.01);
  assert.ok(draws2(fx).some((t) => t.includes('糸引き')), '管が揺れていても、糸引きの札が出る');
  // 切れる：ひとりでに消える
  fx.event({ key: 'stringPull', phase: 'snap', k: 1 });
  fx.event({ key: 'stringPull', phase: 'off', why: 'snap' });
  fx.event({ key: 'hipSway', phase: 'off' });
  after2(fx, 6);
  assert.equal(fx.active(), false, '切れたら、消える');
}

// =====================================================================
// 4 回目の 5 人（2026-12-19）
// =====================================================================
// ---- 胸の天秤（2026-12-20：胸が、濃さの管をはさむ。オーブには、乗せない）：重いほうの側の胸が下がる。没収で、しごき上げて、ハートが管をのぼる。オーブは、動かない ----
{
  const fx = new AcademyFx();
  const S = fx.fx.scale;
  const still = () => { assert.deepEqual(fx.squash('level'), ONE, 'オーブは、動かない'); assert.deepEqual(fx.squash('web'), ONE); };
  fx.event({ key: 'scale', phase: 'on', heavy: 'even', tilt: 0, n: 0, max: 3, tight: 0 });
  after2(fx, 1.5);
  assert.ok(Math.abs(S.sinkOf('level') - S.sinkOf('web')) < 0.5, '釣り合っていれば、同じ高さ');
  still();
  fx.event({ key: 'scale', phase: 'weigh', heavy: 'level', tilt: 1, n: 0, max: 3 });
  after2(fx, 3);
  assert.ok(S.sinkOf('level') > S.sinkOf('web') + 10, `重いほう（レベル：左）の胸が、下がる（${S.sinkOf('level').toFixed(1)}・${S.sinkOf('web').toFixed(1)}）`);
  assert.ok(draws2(fx).some((t) => t.includes('没収 0/3') && t.includes('重：レベル')), '札に、回数と、重いほう');
  // 没収：しごき上げて、ハートが、管をのぼる
  fx.event({ key: 'scale', phase: 'seize', heavy: 'level', n: 1, max: 3, tight: 1, gain: 30 });
  assert.ok(S.bits.length >= 6 && S.bits.list.every((b) => b.vy < 0), 'ハートが、管をのぼる');
  let peak = 0;
  for (let i = 0; i < 30; i++) { fx.update(1 / 30); draws2(fx); peak = Math.max(peak, S.press()); still(); }
  assert.ok(peak > 0.95, 'むぎゅっ、と締まる');
  assert.ok(draws2(fx).some((t) => t.includes('没収 1/3') && t.includes('締め 1')), '札に、締めつけ');
  // ウェブが重い：右の胸が下がる。青いノードが、ウェブのオーブから谷間へ
  fx.event({ key: 'scale', phase: 'weigh', heavy: 'web', tilt: -1, n: 1, max: 3 });
  after2(fx, 3);
  assert.ok(S.sinkOf('web') > S.sinkOf('level') + 10, '重いほう（ウェブ：右）の胸が、下がる');
  fx.event({ key: 'scale', phase: 'seize', heavy: 'web', n: 2, max: 3, tight: 2, node: true });
  assert.ok(S.bits.list.some((b) => b.kind === 'dot' && b.size === 5), 'ノードは、青い粒');
  after2(fx, 1.5);
  fx.event({ key: 'scale', phase: 'seize', heavy: 'even', n: 3, max: 3, tight: 3, node: true });
  after2(fx, 1.75);
  still();
  // 見えない所：傾きが、戻る
  fx.event({ key: 'scale', phase: 'pause' });
  after2(fx, 3);
  assert.ok(Math.abs(S.sinkOf('level') - S.sinkOf('web')) < 1, '見えないあいだは、天秤が止まる（水平）');
  // 本気：札に「本気」
  fx.event({ key: 'scale', phase: 'rage', n: 3, max: 0, tight: 3 });
  fx.event({ key: 'scale', phase: 'seize', heavy: 'level', n: 4, max: 0, tight: 3, rage: true });
  assert.ok(draws2(fx).some((t) => t.includes('（本気）没収 4')), '本気の札');
  fx.event({ key: 'scale', phase: 'off', why: 'killed' });
  after2(fx, 4);
  still();
  // 誘いを断る（はさんでいない）：胸がのぞくだけ
  fx.event({ key: 'scale', phase: 'tease' });
  after2(fx, 0.4);
  assert.equal(fx.active(), true);
  assert.deepEqual(fx.labelKeys(), []);
  assert.deepEqual(fx.squash('level'), ONE, '断ったら、オーブは動かない');
  after2(fx, 4);
  assert.equal(fx.active(), false);
}

// ---- ほぐれ：ハートが、数だけ灯る。はじけると、ぜんぶ雫になって、オーブが、ぷるんっ。札にハート ----
{
  const fx = new AcademyFx();
  const L = fx.fx.loosen;
  fx.event({ key: 'loosen', phase: 'add', hearts: 1, max: 4, left: 6 });
  after2(fx, 0.6);
  assert.equal(L.pop.filter((k) => k > 0.9).length, 1, 'ハートが 1 つ灯る');
  assert.ok(draws2(fx).some((t) => t.includes('ほぐれ ♥♡♡♡（あと 6）')), '札に、ハートの数');
  fx.event({ key: 'loosen', phase: 'add', hearts: 3, max: 4, left: 6 });
  after2(fx, 0.6);
  assert.equal(L.pop.filter((k) => k > 0.9).length, 3);
  fx.event({ key: 'loosen', phase: 'tick', hearts: 3, max: 4, left: 4 });
  assert.ok(draws2(fx).some((t) => t.includes('ほぐれ ♥♥♥♡（あと 4）')), 'ターンごとに、のこりが減る');
  const soft = fx.squash('level');
  assert.ok(Math.abs(soft.sx - 1) < 0.04 && soft.dx === 0 && soft.dy === 0, 'ほぐれたオーブは、やわらかく揺れるだけ（動かない）');
  fx.event({ key: 'loosen', phase: 'burst', hearts: 3 });
  assert.ok(L.bits.length >= 3 * 5, `ハート 1 つが、雫とハートに（${L.bits.length}）`);
  assert.equal(L.pop.filter((k) => k > 0.01).length, 0, 'ハートは、ぜんぶはじける');
  let wob = 0;
  for (let i = 0; i < 12; i++) { fx.update(1 / 30); draws2(fx); wob = Math.max(wob, Math.abs(fx.squash('web').sx - 1)); }
  assert.ok(wob > 0.02, 'はじけた瞬間、オーブが、ぷるんっ');
  fx.event({ key: 'loosen', phase: 'off', why: 'burst' });
  assert.deepEqual(fx.labelKeys(), []);
  after2(fx, 3);
  assert.equal(fx.active(), false);
  assert.deepEqual(fx.squash('web'), ONE);
  // 6 つまで（ウェブが育って、上限が増えたとき）
  fx.event({ key: 'loosen', phase: 'add', hearts: 6, max: 6, left: 6 });
  after2(fx, 0.6);
  assert.equal(L.pop.filter((k) => k > 0.9).length, 6);
  fx.event({ clear: true });
}

// ---- 懐のぬくもり（2026-12-20：胸と衣の演出は消した）：オーブは動かさない。溶けるたびに、青い粒と、お守りのハート。出ても、札とハートは残る ----
{
  const fx = new AcademyFx();
  const Bf = fx.fx.bosom;
  fx.event({ key: 'bosom', phase: 'on', left: 6, melt: 0, max: 3 });
  after2(fx, 1.2);
  assert.deepEqual(fx.squash('web'), ONE, 'ウェブのオーブは、動かさない');
  assert.deepEqual(fx.squash('level'), ONE, 'レベルのオーブは、さわらない');
  assert.ok(draws2(fx).some((t) => t.includes('懐のぬくもり（あと 6）・溶け 0/3')));
  fx.event({ key: 'bosom', phase: 'melt', melt: 1, max: 3, made: 1, left: 4 });
  assert.ok(Bf.flows.length >= 4, '溶けたノードが、枝管を流れる');
  after2(fx, 1.2);
  assert.equal(Bf.flows.length, 0, '流れは、管へ届いて消える');
  assert.equal(Bf.lit.filter((v) => v > 0.9).length, 1, 'お守りのハートが、1 つ灯る');
  fx.event({ key: 'bosom', phase: 'melt', melt: 3, max: 3, made: 2, left: 2 });
  after2(fx, 1.2);
  assert.equal(Bf.lit.filter((v) => v > 0.9).length, 3);
  // 懐から出る：札とハートは残る
  fx.event({ key: 'bosom', phase: 'stop', why: 'done', keep: 8, melt: 3 });
  after2(fx, 2);
  assert.deepEqual(fx.labelKeys(), ['bosom'], '出ても、溶けたぶんの札は残る');
  assert.equal(Bf.lit.filter((v) => v > 0.9).length, 3, 'お守りのハートも、残る');
  fx.event({ key: 'bosom', phase: 'keep', keep: 5, melt: 3 });
  assert.ok(draws2(fx).some((t) => t.includes('ぬくもりの残り（あと 5）・溶け 3')));
  // 果てた：管の先から、彼女のほうへ
  fx.event({ key: 'bosom', phase: 'harvest', melt: 3 });
  assert.ok(Bf.bits.length >= 10 && Bf.bits.list.some((b) => b.kind === 'dot'), '収穫：青い粒とハート');
  fx.event({ key: 'bosom', phase: 'off', why: 'harvest' });
  assert.deepEqual(fx.labelKeys(), []);
  after2(fx, 4);
  assert.equal(fx.active(), false);
  // 誘いを断る：何も出さない
  fx.event({ key: 'bosom', phase: 'close' });
  after2(fx, 0.4);
  assert.equal(fx.active(), false);
  assert.deepEqual(fx.squash('web'), ONE);
}

// ---- 太もも挟み：オーブは動かさない。きゅっ、で、管の中を、泡が押し上がる。管が揺れていても、札は出る。札に、上乗せ ----
{
  const fx = new AcademyFx();
  const T = fx.fx.thighClamp;
  fx.event({ key: 'thighClamp', phase: 'on', left: 8, n: 0, stage: 1, mul: 1 });
  after2(fx, 1);
  assert.ok(draws2(fx).some((t) => t.includes('太もも挟み ×1.00（あと 8）')));
  fx.event({ key: 'thighClamp', phase: 'squeeze', n: 1, stage: 1, mul: 1.04, left: 8 });
  assert.ok(T.bits.length >= 5, '泡とハートが、押し上がる');
  assert.ok(T.bits.list.every((b) => b.vy < 0 && b.x > A.tube.x && b.x < A.tube.x + A.tube.w), '管の中を、上へ');
  let press = 0;
  for (let i = 0; i < 20; i++) { fx.update(1 / 30); draws2(fx); press = Math.max(press, T.press()); assert.deepEqual(fx.squash('level'), ONE); assert.deepEqual(fx.squash('web'), ONE); }
  assert.ok(press > 0.99, 'きゅっ、と締まる');
  fx.event({ key: 'thighClamp', phase: 'squeeze', n: 3, stage: 2, mul: 1.12, left: 6, up: true });
  assert.ok(T.up > 0.9, '段が上がった');
  after2(fx, 1);
  assert.ok(draws2(fx).some((t) => t.includes('太もも挟み ×1.12（あと 6）・締め 2')), '札に、上乗せと、締めつけの段');
  // 管が揺れていても（腰振り）、札は出る
  fx.event({ key: 'hipSway', phase: 'on', left: 4 });
  fx.event({ key: 'hipSway', phase: 'swing', side: 1 });
  after2(fx, 0.2);
  assert.ok(Math.abs(fx.tubeSwing()) > 0.01);
  assert.ok(draws2(fx).some((t) => t.includes('太もも挟み')), '管が揺れていても、札が出る');
  fx.event({ key: 'hipSway', phase: 'off' });
  // 果てた：締めきって、管の先からハート
  const b0 = T.bits.length;
  fx.event({ key: 'thighClamp', phase: 'harvest', mul: 1.12 });
  assert.ok(T.bits.length >= b0 + 12 && T.hard, '収穫');
  fx.event({ key: 'thighClamp', phase: 'off', why: 'harvest' });
  after2(fx, 4);
  assert.equal(fx.active(), false);
  fx.event({ key: 'thighClamp', phase: 'tease' });
  after2(fx, 0.4);
  assert.equal(fx.active(), true);
  assert.deepEqual(fx.labelKeys(), []);
  after2(fx, 4);
  assert.equal(fx.active(), false);
}

// ---- リフティング：乗せられて少し持ち上がる。ぽーん、で、そのオーブだけが、はずんで戻る。段が進むほど、高い。胸でトラップは、青い粒 ----
{
  const fx = new AcademyFx();
  const Lf = fx.fx.lift;
  fx.event({ key: 'lift', phase: 'on', left: 6, n: 0, stage: 1 });
  after2(fx, 1.2);
  const rest = { level: fx.squash('level'), web: fx.squash('web') };
  assert.ok(rest.level.dy < -8 && rest.web.dy < -8, `甲に乗せられて、少し持ち上がる（${rest.level.dy.toFixed(1)}）`);
  const apex = (which, part, stage, node = false) => {
    fx.event({ key: 'lift', phase: 'bounce', which, n: 1, stage, part, node, left: 6 });
    let top = 0;
    let other = 0;
    const o = which === 'level' ? 'web' : 'level';
    for (let i = 0; i < 30; i++) { fx.update(1 / 30); draws2(fx); top = Math.min(top, fx.squash(which).dy); other = Math.min(other, fx.squash(o).dy); }
    return { top, other };
  };
  const a1 = apex('level', 'foot', 1);
  assert.ok(a1.top < rest.level.dy - 18, `ぽーん、と、はずむ（${a1.top.toFixed(1)}）`);
  assert.ok(a1.other > rest.web.dy - 4, 'もう片方は、はずまない');
  assert.ok(Math.abs(fx.squash('level').dy - rest.level.dy) < 3, 'はずんだら、甲へ戻る');
  const a2 = apex('web', 'knee', 2);
  assert.ok(a2.top < a1.top - 8, `ひざは、もっと高い（${a2.top.toFixed(1)}）`);
  const a3 = apex('level', 'chest', 3, true);
  assert.ok(a3.top < a2.top - 6, `胸でトラップは、いちばん高い（${a3.top.toFixed(1)}）`);
  fx.event({ key: 'lift', phase: 'bounce', which: 'web', n: 9, stage: 3, part: 'chest', node: true, left: 3 });
  assert.ok(Lf.bits.list.some((b) => b.kind === 'dot'), '胸でトラップ：青いノードの粒');
  assert.ok(draws2(fx).some((t) => t.includes('リフティング 9 回（あと 3）・胸')), '札に、回数と、段');
  after2(fx, 1.2);
  fx.event({ key: 'lift', phase: 'off', why: 'done' });
  after2(fx, 3);
  assert.equal(fx.active(), false);
  assert.deepEqual(fx.squash('level'), ONE);
  assert.deepEqual(fx.squash('web'), ONE);
  // 誘いを断る：つま先で、ちょん（はずませない）
  fx.event({ key: 'lift', phase: 'tease' });
  after2(fx, 0.3);
  assert.equal(fx.active(), true);
  assert.ok(Math.abs(fx.squash('level').dy) < 6 && fx.squash('web').dy === 0, 'ちょん、と、つつくだけ');
  after2(fx, 3);
  assert.equal(fx.active(), false);
}

// ---- 23 こ いっぺんに出ても、描けて、札は 決まった順 ----
{
  const fx = new AcademyFx();
  for (const key of ACADEMY_FX_KEYS) for (const ev of [...SCRIPTS[key].start, ...SCRIPTS[key].mid.slice(0, 2)]) fx.event({ key, ...ev });
  run(fx, 1.2);
  assert.deepEqual(fx.labelKeys(), [...ACADEMY_FX_KEYS], '札は、決まった順に ぜんぶ');
  fx.event({ clear: true });
  assert.equal(fx.active(), false);
}

// ---- 胸のリズム（2026-12-20。参考の動きを測った波）
{
  assert.equal(strokeWave(0), -1, '波：はじめは、持ち上げた所');
  assert.equal(strokeWave(0.45), 1, '波：下で止まる');
  assert.equal(strokeWave(0.9), -1, '波：上で止まる');
  assert.equal(strokeWave(3.45), 1, '波：くり返す');
  for (let u = 0; u < 1; u += 0.01) assert.ok(Math.abs(strokeWave(u)) <= 1, '波は -1〜1');
  const st = new Stroke({ period: 1, lag: 0.5 });
  assert.ok(st.at(-1) === 0, 'リズム：始まる前は、動かない');
  for (let i = 0; i < 90; i++) st.tick(1 / 60, true);
  assert.ok(Math.abs(st.at(-1) - 1) < 1e-9 && Math.abs(st.at(1) + 1) < 1e-9, 'リズム：半拍ずれると、左右が逆');
  for (let i = 0; i < 60; i++) st.tick(1 / 60, false);
  assert.ok(st.at(-1) === 0, 'リズム：やめると、止まる');
  const sw = new ChestSway({ period: 1, lag: 0.5 });
  const rest = sw.follow(100, 40, 100, 6);
  assert.ok(rest[0].dy === 0 && rest[1].dy === 0 && rest[0].sx === 1, 'ゆれ：始まる前は、目ざす高さのまま');
  for (let i = 0; i < 90; i++) { sw.tick(1 / 60, true); sw.follow(100, 40, 100, 6); }
  const J = sw.follow(100, 40, 100, 6);
  assert.ok(J[0].dy > 2 && J[1].dy < -2, `ゆれ：リズムで、左は下・右は上（${J[0].dy.toFixed(1)}・${J[1].dy.toFixed(1)}）`);
  assert.ok(Math.abs(J[0].dy - J[0].lag - 6 * J[0].wave) < 1e-9, 'ゆれ：dy は、リズム ＋ 遅れ');
}

console.log('academy fx ok');
