// File: tools/simulate.mjs
// バランスの自動チェック：画面を出さずに、ボットが冒険を何度もくり返し、結果をまとめる。
//
//   npm run sim                       … 既定（20回・新しいセーブで毎回・Lv1から）
//   npm run sim -- --runs 50 --seed 7 … 回数と乱数の種（同じ種なら同じ結果）
//   npm run sim -- --carry            … 永続の成長（負け癖・種族レベル・腕前など）を、回をまたいで持ち越す（堕ちていく様子を見る）
//   npm run sim -- --level 10         … 主人公のレベル
//   npm run sim -- --cps 6            … 拘束中にもがく速さ（1秒あたりのクリック数。0 で身を任せる）
//   npm run sim -- --choice accept    … 誘い（選択肢）への答え（resist ／ accept）
//   npm run sim -- --minutes 20       … 1回の冒険の上限（ゲーム内の分）
//   npm run sim -- --json out.json    … 1回ごとの結果を JSON で保存
//   npm run sim -- --theme darkness   … 毎階、その特別な階にする（data/floorThemes.js の ID）
//   npm run sim -- --stage meadow     … そのステージで遊ぶ（data/stages.js の ID）
//
// ボットの動き：階段までの道を地図から計算して1歩ずつ進み、隣に敵がいれば攻撃する。おかわりの誘いは断る。
// 演出の待ち（later）は、ゲームと同じくゲーム内の時間で待つ。
import fs from 'node:fs';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { resetRun } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';

// ---- 引数 ----
const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return def;
  const v = args[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
};
const RUNS = Number(opt('runs', 20));
const SEED = Number(opt('seed', 1));
const CARRY = Boolean(opt('carry', false));
const LEVEL = Number(opt('level', 1));
const CPS = Number(opt('cps', 5));
const CHOICE = String(opt('choice', 'resist'));
const MINUTES = Number(opt('minutes', 15));
const JSON_OUT = opt('json', null);
const THEME = opt('theme', null);
const STAGE = opt('stage', null);
const DEBUG = Boolean(opt('debug', false));   // 時間切れのとき、止まっている理由を書き出す   // 特別な階を決め打ち（data/floorThemes.js の ID）
const DT = 1 / 20;

// ---- 乱数（種を固定できる） ----
function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
Math.random = mulberry32(SEED);

// ---- 1回の冒険 ----
function runOnce(save, index) {
  // 拠点の「ダンジョンに入る」と同じ準備
  save.persistent.enemyLevels = {};
  if (STAGE) save.currentRun.stageId = String(STAGE);   // ステージ（data/stages.js）
  if (THEME) save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), floorTheme: String(THEME) };
  save.currentRun.seed = (Math.random() * 0xffffffff) >>> 0;
  save.currentRun.floor = 1;
  if (LEVEL > 1) Object.assign(save.currentRun.hero, { level: LEVEL, hpLevel: LEVEL });
  save.currentRun.hero.hp = save.currentRun.hero.maxHp;
  save.currentRun.hero.mp = save.currentRun.hero.maxMp;

  const exp = new Exploration(B, save);
  const combat = exp.combat;
  combat.stage.live = () => true;
  // 演出の待ち（later）：ゲームと同じく、ゲーム内の時間で待ってから実行する
  const timers = [];
  combat.on('later', ({ sec, fn }) => timers.push({ t: sec, fn }));   // 画面は無いが、演出が見えている扱いにする（焦らし・見せつけなどが起きる）
  const stat = {
    run: index + 1, outcome: 'timeout', floor: 1, sec: 0, turns: 0, binds: 0, escapes: 0, climaxes: 0, combos: 0, comboKinds: {},
    edges: 0, maxDensity: 0, expLost: 0, peakLevel: save.currentRun.hero.level, endLevel: 0, defeatBy: null, choices: 0, encores: 0
  };
  let ended = false;
  let choiceT = -1;
  let clickCarry = 0;
  combat.on('boundStart', () => { stat.binds += 1; });
  combat.on('boundEnd', ({ escaped } = {}) => { if (escaped) stat.escapes += 1; });
  combat.on('enemyChoiceStart', () => { stat.choices += 1; choiceT = 0.8; });
  combat.on('heroExpDrained', ({ amount } = {}) => { stat.expLost += amount ?? 0; });
  combat.on('log', (kind, p) => {
    if (kind === 'climaxStart') stat.climaxes += 1;
    if (kind === 'edgeStart') stat.edges += 1;
    if (kind === 'uniteAttack') { stat.combos += 1; stat.comboKinds[p.label] = (stat.comboKinds[p.label] ?? 0) + 1; }
    if (kind === 'heroDefeated' || kind === 'expExhausted') stat.defeatBy = p.name;
  });
  exp.on('floorStart', () => { stat.floor = save.currentRun.floor; });
  exp.on('dungeonClear', () => { stat.outcome = 'clear'; ended = true; });
  exp.on('runReset', () => { stat.outcome = 'defeat'; ended = true; });
  exp.startFloor(1);

  const input = { heldCodes: new Set(), pointer: {}, isDown: () => false, drain: () => [], drainRaw: () => [] };
  const limit = MINUTES * 60;
  while (!ended && stat.sec < limit) {
    stat.sec += DT;
    for (const tm of timers.splice(0)) { tm.t -= DT; if (tm.t <= 0) tm.fn(); else timers.push(tm); }
    const bound = combat.bound;
    if (bound) {
      combat.selfPress.update(DT, false);
      combat.boundUpdate(DT);
      // もがく（絶頂中・焦らしの合図のあとなどは、関数の中で無視される）
      if (CPS > 0 && !combat.climax.isClimax()) {
        clickCarry += CPS * DT;
        while (clickCarry >= 1) { clickCarry -= 1; combat.struggle(); if (!combat.bound) break; }
      }
      if (combat.defeated) exp.handleDefeat();
    }
    combat.climax.update(DT);
    combat.encoreUpdate(DT);
    if (combat.encore) { combat.answerEncore('refuse'); stat.encores += 1; }
    if (combat.defeated && !exp.defeatSeq) exp.handleDefeat();
    combat.bonds.update(DT);
    combat.flashback.update(DT);
    if (combat.choice && choiceT >= 0) {
      choiceT -= DT;
      if (choiceT < 0 && !combat.choice.prelude) combat.resolveChoice(CHOICE);
      else if (choiceT < 0) choiceT = 0.1;
    }
    combat.director.update(DT);
    combat.stage.update(DT);
    exp.updatePhase();
    const canAct = !combat.bound && !combat.climax.isClimax() && !combat.choice && !combat.encore && !exp.phaseBusy();
    if (canAct && exp.busySec <= 0 && !exp.buffer && !exp.travel) botAct(exp);
    exp.update(DT, input, canAct);
    stat.maxDensity = Math.max(stat.maxDensity, combat.expDensity());
    stat.peakLevel = Math.max(stat.peakLevel, save.currentRun.hero.level ?? 1);
    stat.turns = exp.turnCount;
  }
  if (DEBUG && !ended) {
    const h = exp.hero;
    const near = exp.units.filter((u) => u !== h && Math.max(Math.abs(u.tx - h.tx), Math.abs(u.ty - h.ty)) <= 1).map((u) => `${u.kind}:${u.name}`);
    console.log(`
[時間切れ ${index + 1}] 主人公(${h.tx},${h.ty}) 階段(${exp.map.stairs.x},${exp.map.stairs.y}) 道=${JSON.stringify(nextStepToward(exp, exp.map.stairs))} ターン=${exp.turnCount}`);
    { const wk = (exp.specialTiles ?? []).filter((t) => t.kind === "wake"); console.log("  wakeSteps", JSON.stringify(wk.map((t) => [t.x, t.y, nextStepToward(exp, t), nextStepToward(exp, t, true), exp.map.tileAt(t.x, t.y)]))); }
    console.log(`  夢=${JSON.stringify(exp.dream ? { w: exp.dream.wakes, n: exp.dream.need, exit: exp.dream.exit, ph: exp.dream.phase } : null)} しるし=${JSON.stringify((exp.specialTiles ?? []).map((t) => [t.kind, t.x, t.y]))}`);
    console.log(`  拘束=${Boolean(combat.bound)} 絶頂=${combat.climax.isClimax()} 選択肢=${Boolean(combat.choice)} おかわり=${Boolean(combat.encore)} 敵の番=${Boolean(exp.enemyPhase)} 敗北中=${Boolean(exp.defeatSeq)} 引き寄せ=${Boolean(combat.rangedPull)}`);
    console.log(`  busy=${exp.busySec.toFixed(2)} lock=${(exp.turnLockSec ?? 0).toFixed(2)} buffer=${JSON.stringify(exp.buffer)} travel=${Boolean(exp.travel)} 行動不能=${combat.stunTurns} 演出中=${combat.director.busy()} 舞台=${JSON.stringify(combat.stage.current ?? combat.stage.active ?? null)} 隣=${near.join(",")}`);
  }
  stat.endLevel = save.currentRun.hero.level ?? 1;
  if (stat.outcome === 'timeout' && combat.defeated) stat.outcome = 'defeat';
  return stat;
}

// ---- ボット：隣の敵を攻撃。いなければ、階段へ1歩 ----
// 攻撃が空振りした（壁の角をはさんだ斜めなど）ターン：次は足踏みする
const bot = { triedTurn: -1 };
function botAct(exp) {
  const hero = exp.hero;
  if (!hero) return;
  if (exp.onStairs) { exp.buffer = { kind: 'interact', age: 0 }; return; }
  const move = (dx, dy) => { exp.buffer = { kind: 'move', dx, dy, shift: false, age: B.explore.diagonalGraceSec }; };
  const stuck = bot.triedTurn === exp.turnCount;
  const near = exp.units.find((u) => u.kind === 'enemy' && u.hp > 0 && Math.max(Math.abs(u.tx - hero.tx), Math.abs(u.ty - hero.ty)) === 1);
  if (near && !stuck) {
    bot.triedTurn = exp.turnCount;
    move(near.tx - hero.tx, near.ty - hero.ty);
    return;
  }
  // 階段へ。敵が通路をふさいでいれば、敵を無視した道で進み、ふさいでいる敵を攻撃する
  // 夢魔の寝室：出口が灯るまでは、いちばん近い目覚めのしるしへ
  let goal = exp.map.stairs;
  if (exp.dream && !exp.dream.exit) {
    const h = exp.hero;
    const wakes = (exp.specialTiles ?? []).filter((t) => t.kind === 'wake');
    wakes.sort((a, b) => (Math.abs(a.x - h.tx) + Math.abs(a.y - h.ty)) - (Math.abs(b.x - h.tx) + Math.abs(b.y - h.ty)));
    if (wakes[0]) goal = wakes[0];
  }
  const step = nextStepToward(exp, goal) ?? (stuck ? null : nextStepToward(exp, goal, true));
  if (step && (step.dx || step.dy)) {   // 繁華街：出口の場所に着いても、夜までは足踏み
    if (exp.unitAt(hero.tx + step.dx, hero.ty + step.dy)?.kind === 'enemy') bot.triedTurn = exp.turnCount;
    move(step.dx, step.dy);
  } else {
    exp.buffer = { kind: 'wait', age: 0 };
  }
}

// 幅優先探索で、目的地への最初の1歩
function nextStepToward(exp, goal, throughEnemies = false) {
  const { hero, map } = exp;
  const W = map.w;
  const start = hero.ty * W + hero.tx;
  const target = goal.y * W + goal.x;
  const prev = new Map([[start, -1]]);
  const fakes = new Set((exp.specialTiles ?? []).filter((t) => t.kind === 'fakeExit').map((t) => t.y * W + t.x));
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    if (cur === target) break;
    const cx = cur % W;
    const cy = (cur - cx) / W;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= map.h || !exp.walk(nx, ny)) continue;
        if (dx && dy && (!exp.walk(cx + dx, cy) || !exp.walk(cx, cy + dy))) continue;   // 角は切らない
        const k = ny * W + nx;
        if (prev.has(k)) continue;
        if (fakes.has(k) && k !== target) continue;   // 夢魔の寝室：偽の出口は避けて通る（出口が灯る前の「出口」は、みな偽物）
        const occ = exp.unitAt(nx, ny);
        if (occ && occ.kind !== 'ally' && !(throughEnemies && occ.kind === 'enemy') && k !== target) continue;   // 仲間とは入れ替われる
        prev.set(k, cur);
        queue.push(k);
      }
    }
  }
  if (!prev.has(target)) return null;
  let k = target;
  while (prev.get(k) !== start && prev.get(k) !== -1) k = prev.get(k);
  return { dx: (k % W) - hero.tx, dy: Math.floor(k / W) - hero.ty };
}

// ---- まとめ ----
const stats = [];
let save = createDefaultSave();
const t0 = Date.now();
for (let i = 0; i < RUNS; i++) {
  if (!CARRY) save = createDefaultSave();
  else resetRun(save);
  const s = runOnce(save, i);
  stats.push(s);
  process.stdout.write(`\r${i + 1}/${RUNS} 回目 … ${s.outcome === 'clear' ? 'クリア' : s.outcome === 'defeat' ? `敗北（${s.floor}階）` : `時間切れ（${s.floor}階）`}        `);
}
process.stdout.write('\n');

const num = (xs) => xs.filter((x) => Number.isFinite(x));
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const row = (label, xs, fmt = (v) => v.toFixed(1)) => {
  const v = num(xs);
  return { 項目: label, 平均: fmt(avg(v)), 中央: fmt(med(v)), 最小: fmt(Math.min(...v)), 最大: fmt(Math.max(...v)) };
};
const pct = (n) => `${Math.round((n / Math.max(1, stats.length)) * 100)}%`;
console.log(`\nシミュレーション：${RUNS}回（種 ${SEED}${STAGE ? `・ステージ「${STAGE}」` : ""}${THEME ? `・特別な階「${THEME}」` : ''}・Lv${LEVEL}・もがく ${CPS}回/秒・誘いには「${CHOICE}」${CARRY ? '・成長を持ち越す' : ''}）　${((Date.now() - t0) / 1000).toFixed(1)}秒`);
console.log(`クリア ${pct(stats.filter((s) => s.outcome === 'clear').length)}　敗北 ${pct(stats.filter((s) => s.outcome === 'defeat').length)}　時間切れ ${pct(stats.filter((s) => s.outcome === 'timeout').length)}`);
console.table([
  row('到達した階', stats.map((s) => s.floor)),
  row('かかった時間（分）', stats.map((s) => s.sec / 60)),
  row('ターン数', stats.map((s) => s.turns), (v) => v.toFixed(0)),
  row('拘束された回数', stats.map((s) => s.binds)),
  row('抜け出した回数', stats.map((s) => s.escapes)),
  row('絶頂した回数', stats.map((s) => s.climaxes)),
  row('焦らされた回数', stats.map((s) => s.edges)),
  row('組み合わせ技を受けた回数', stats.map((s) => s.combos)),
  row('経験値の濃さ（最大）', stats.map((s) => s.maxDensity), (v) => v.toFixed(0)),
  row('吸われた経験値', stats.map((s) => s.expLost), (v) => v.toFixed(0)),
  row('最高レベル', stats.map((s) => s.peakLevel), (v) => v.toFixed(0)),
  row('選択肢の数', stats.map((s) => s.choices))
]);
const causes = {};
for (const s of stats) if (s.defeatBy) causes[s.defeatBy] = (causes[s.defeatBy] ?? 0) + 1;
if (Object.keys(causes).length) {
  console.log('とどめを刺した子');
  console.table(Object.entries(causes).sort((a, b) => b[1] - a[1]).map(([name, n]) => ({ 名前: name, 回数: n })));
}
const kinds = {};
for (const s of stats) for (const [k, n] of Object.entries(s.comboKinds)) kinds[k] = (kinds[k] ?? 0) + n;
if (Object.keys(kinds).length) console.log('組み合わせ技の種類：', Object.entries(kinds).map(([k, n]) => `${k} ${n}回`).join('・'));
if (JSON_OUT) {
  fs.writeFileSync(String(JSON_OUT), JSON.stringify(stats, null, 2));
  console.log(`1回ごとの結果：${JSON_OUT}`);
}
