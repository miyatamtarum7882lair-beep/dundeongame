// File: tools/fps-sweep.mjs
// コマ数の総ざらい（2026-12-22）：同じ場面を、ゲーム内の同じ秒だけ、30 コマ/秒と 120 コマ/秒で進めて、セーブの数字の変わり方を比べる。
//   毎コマ「1 回ぶん」を足す書き方（経過時間を掛けていない）があると、120 コマ/秒で 4 倍に増える。それを見つける。
//   npm run sweep                    … 全部の場面（tools/proof/sweeps.mjs）
//   npm run sweep -- lick bound      … id に、この字を含む場面だけ
//   --sec 12（進める秒）・--seeds 1,2,3・--fps 30,120・--jobs 3（同時に立てるブラウザの数）
//   結果：画面と work/proof/sweep.json。くわしくは docs/proof.md
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './proof/harness.mjs';
import { SWEEPS } from './proof/sweeps.mjs';

const args = process.argv.slice(2);
const VALUED = new Set(['--sec', '--seeds', '--fps', '--jobs', '--out']);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const words = args.filter((a, i) => !a.startsWith('--') && !VALUED.has(args[i - 1]));
const SEC = Number(opt('sec', 12));
const SEEDS = opt('seeds', '1,2,3').split(',').map(Number);
const FPS = opt('fps', '30,120').split(',').map(Number);
const JOBS = Math.max(1, Number(opt('jobs', 3)));
const OUT = opt('out', 'work/proof/sweep.json');
const list = words.length ? SWEEPS.filter((s) => words.some((w) => s.id.includes(w))) : SWEEPS;
if (!list.length) { console.error('そんな場面は無い'); process.exit(2); }

// セーブの、数の葉を、平らに集める（深さ 4 まで。長い配列は先頭だけ）
const SNAP = `${'const g = window.__game; const ex = g.exploration; const c = g.combat;'}
  const out = {};
  const walk = (o, p, d) => {
    if (o == null || d > 4) return;
    if (typeof o === 'number') { if (Number.isFinite(o)) out[p] = o; return; }
    if (typeof o === 'boolean') { out[p] = o ? 1 : 0; return; }
    if (typeof o !== 'object') return;
    if (Array.isArray(o)) { out[p + '.length'] = o.length; for (let i = 0; i < Math.min(o.length, 12); i++) walk(o[i], p + '[' + i + ']', d + 1); return; }
    for (const k of Object.keys(o)) walk(o[k], p ? p + '.' + k : k, d + 1);
  };
  walk(g.save.currentRun, 'run', 0);
  walk(g.save.persistent, 'per', 0);
  out['@mp'] = c.hs.mp; out['@mana'] = c.hs.mana; out['@density'] = c.expDensity();
  const h = g.save.currentRun.hero; const L = h.level ?? 1;
  out['@expTotal'] = 45 * (L - 1) + 20 * (L - 1) * (L - 2) + (h.exp ?? 0);   // 1 レベルに 45＋40×(Lv−1)
  out['@turn'] = ex.turnCount; out['@climax'] = c.climax.isClimax() ? 1 : 0; out['@bound'] = c.bound ? 1 : 0;
  return JSON.stringify(out);`;
// 時刻や、乱数で決まるだけの数（比べても意味がない）
const SKIP = /(seed|Seed|time|Time|At$|At\b|\.t$|\.age$|playSec|lastSeen|stamp|Stamp|\.id$|Id$|serial|Serial|\.x$|\.y$|\.tx$|\.ty$)/;

async function one(game, s, seed, fps) {
  const p = await game.open({ seed, stage: s.stage ?? 'dungeon', outDir: 'work/proof/tmp', scale: 0.25 });
  await p.run(`${'const g = window.__game; const ex = g.exploration; const c = g.combat;'}
    g.save.currentRun.hero.mp = g.save.currentRun.hero.maxMp = ${s.mp === 0 ? 'Math.max(1, g.save.currentRun.hero.maxMp)' : '1e7'};
    c.hs.mp = ${s.mp === 0 ? 0 : '1e7'};
    ${s.setup}
    return 1;`);
  const a = JSON.parse(await p.run(SNAP));
  for (let t = 0; t < SEC; t += 1) {
    if (s.turns) await p.run(`${'const g = window.__game; const ex = g.exploration; const c = g.combat;'} if (!ex.enemyPhase && !ex.phaseBusy() && !c.bound && !c.choice) ex.endHeroAction(null); return 1;`);
    if (s.mp === 0) await p.run(`${'const g = window.__game; const c = g.combat;'} if (!c.climax.isClimax()) c.hs.mp = 0; return 1;`);
    await p.run(`await window.__vt.step(1000, ${1000 / fps}); return 1;`);
  }
  const b = JSON.parse(await p.run(SNAP));
  const d = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (SKIP.test(k)) continue;
    const v = (b[k] ?? 0) - (a[k] ?? 0);
    if (v !== 0) d[k] = v;
  }
  return { delta: d, end: { turn: b['@turn'], climax: b['@climax'], bound: b['@bound'] } };
}

// 仕事を並べて、JOBS 台のブラウザで、手分けする
const tasks = [];
for (const s of list) for (const seed of SEEDS) for (const fps of FPS) tasks.push({ s, seed, fps });
const results = [];
const errors = [];
let done = 0;
const t0 = Date.now();
async function worker(w) {
  const game = await launch({ width: 960, height: 540 });
  try {
    for (;;) {
      const task = tasks.shift();
      if (!task) break;
      const before = game.problems.length;
      try {
        const r = await one(game, task.s, task.seed, task.fps);
        results.push({ id: task.s.id, seed: task.seed, fps: task.fps, ...r, errs: game.problems.slice(before) });
      } catch (e) {
        errors.push({ id: task.s.id, seed: task.seed, fps: task.fps, err: String(e).slice(0, 200) });
      }
      done++;
      if (done % 10 === 0) process.stdout.write(`  ${done} / ${done + tasks.length}（${Math.round((Date.now() - t0) / 1000)} 秒）\n`);
    }
  } finally { await game.close(); }
}
await Promise.all(Array.from({ length: Math.min(JOBS, tasks.length) }, (_, i) => worker(i)));

// まとめ：場面ごと・数ごとに、コマ数で変わり方が、そろって変わっているか
const [LO, HI] = [Math.min(...FPS), Math.max(...FPS)];
const report = [];
for (const s of list) {
  const rs = results.filter((r) => r.id === s.id);
  const keys = new Set(rs.flatMap((r) => Object.keys(r.delta)));
  const sus = [];
  for (const k of keys) {
    const per = SEEDS.map((seed) => {
      const lo = rs.find((r) => r.seed === seed && r.fps === LO)?.delta[k] ?? 0;
      const hi = rs.find((r) => r.seed === seed && r.fps === HI)?.delta[k] ?? 0;
      return { lo, hi };
    });
    const mLo = per.reduce((n, x) => n + x.lo, 0) / per.length;
    const mHi = per.reduce((n, x) => n + x.hi, 0) / per.length;
    const big = Math.max(Math.abs(mLo), Math.abs(mHi));
    if (big < 1e-6) continue;
    const ratio = Math.abs(mLo) < 1e-9 ? Infinity : mHi / mLo;
    // どの種でも、同じ向きに、1.5 倍より大きく（または 2/3 より小さく）ちがう
    const up = per.every((x) => Math.abs(x.hi) > Math.abs(x.lo) * 1.5 + 1e-9);
    const down = per.every((x) => Math.abs(x.hi) * 1.5 + 1e-9 < Math.abs(x.lo));
    if (up || down) sus.push({ key: k, lo: +mLo.toPrecision(4), hi: +mHi.toPrecision(4), ratio: Number.isFinite(ratio) ? +ratio.toFixed(2) : '∞' });
  }
  sus.sort((a, b) => Math.abs(Math.log(Math.abs(Number(b.ratio) || 1e3))) - Math.abs(Math.log(Math.abs(Number(a.ratio) || 1e3))));
  const errs = rs.flatMap((r) => r.errs ?? []).slice(0, 3);
  report.push({ id: s.id, title: s.title, runs: rs.length, changed: keys.size, suspects: sus, errs, ends: rs.map((r) => `${r.fps}:${r.end.turn}t${r.end.climax ? '・絶頂' : ''}${r.end.bound ? '・拘束' : ''}`).join(' ') });
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({ sec: SEC, seeds: SEEDS, fps: FPS, report, errors, results }, null, 1));

console.log(`\nコマ数の総ざらい：${SEC} 秒 × 種 ${SEEDS.join('・')} × ${FPS.join('・')} コマ/秒（${Math.round((Date.now() - t0) / 1000)} 秒）`);
const control = new Set(report.find((r) => r.id === 'control')?.suspects.map((x) => x.key) ?? []);
for (const r of report) {
  const sus = r.suspects.filter((x) => r.id === 'control' || !control.has(x.key));
  const mark = r.errs.length ? '✗' : sus.length ? '△' : '・';
  console.log(`${mark} ${r.id.padEnd(26)} 変わった数 ${String(r.changed).padStart(3)}　${r.ends}`);
  for (const x of sus.slice(0, 8)) console.log(`      ${LO}→${HI}：${String(x.lo).padStart(10)} → ${String(x.hi).padEnd(10)} ×${x.ratio}　${x.key}`);
  for (const e of r.errs) console.log(`      ✗ ${e.kind}: ${String(e.text).slice(0, 160)}`);
}
for (const e of errors) console.log(`✗ ${e.id} 種 ${e.seed} ${e.fps}：${e.err}`);
console.log(`くわしく：${path.resolve(OUT)}`);
