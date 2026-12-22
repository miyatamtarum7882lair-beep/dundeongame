// File: tools/climax-audit.mjs
// 絶頂のしかたの総ざらい（2026-12-22）：性格のちがう遊び方（tools/sim/personas.mjs）× ステージ を、並べて自動プレイして、まとめる。
//
//   npm run audit                                   … 4 人の性格 × 全 7 ステージ × 4 回
//   npm run audit -- --stages east,academy --runs 8 … ステージと、1 つの組の回数
//   npm run audit -- --personas waver,tempted       … 性格（resist 断る ／ waver 迷う ／ tempted 誘われたら乗る ／ seek 自分から負けに行く）
//   npm run audit -- --out work/audit/前            … 1 回ごとの結果（JSON）の置き場。--read で、回さずに、その結果だけをまとめ直す
//   npm run audit -- --web-lap 1                    … 女の子のウェブを、その周まで回り終えた状態で（奥義・覚えた技が出る。tools/simulate.mjs と同じ）
//   npm run audit -- --jobs 8 --level 5000 --minutes 15
//
// 見るもの：絶頂のしかたの割合と、散らばり（いくつの種類が、同じだけ出ているのと同じか）・2 つ重ねた名乗り・条件は満たしたのに、隠れた数・
//   誘いに乗ったあと／断ったあと（拘束・絶頂・敗北）・階ごとの重さ・子ごとの、出た数と、仕事をした数
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { STAGES } from '../src/data/stages.js';
import { PERSONAS } from './sim/personas.mjs';
import { summary, printSummary } from './sim/tally.mjs';
import { CLIMAX_KINDS } from '../src/data/climaxKinds.js';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(`--${name}`); if (i < 0) return def; const v = args[i + 1]; return v === undefined || v.startsWith('--') ? true : v; };
const stageList = Array.isArray(STAGES) ? STAGES : Object.values(STAGES);
const stages = String(opt('stages', stageList.map((s) => s.id).join(','))).split(',');
const personas = String(opt('personas', Object.keys(PERSONAS).join(','))).split(',');
const RUNS = Number(opt('runs', 4));
const SEED = Number(opt('seed', 1));
const JOBS = Number(opt('jobs', Math.max(2, Math.min(10, os.cpus().length - 4))));
const OUT = String(opt('out', 'work/audit/latest'));
const READ = Boolean(opt('read', false));
const PER = 2;   // 1 つのプロセスで回す回数（少ないほど、最後の待ちが短い）
for (const p of personas) if (!PERSONAS[p]) { console.error(`そんな性格は無い：${p}`); process.exit(2); }
for (const s of stages) if (!stageList.some((x) => x.id === s)) { console.error(`そんなステージは無い：${s}`); process.exit(2); }

fs.mkdirSync(OUT, { recursive: true });
const tasks = [];
for (const stage of stages) for (const persona of personas) for (let i = 0; i < Math.ceil(RUNS / PER); i++) {
  tasks.push({ stage, persona, seed: SEED + i * 101, runs: Math.min(PER, RUNS - i * PER), file: path.join(OUT, `${stage}_${persona}_${SEED + i * 101}.json`) });
}

const t0 = Date.now();
if (!READ) {
  let done = 0;
  const failed = [];
  const queue = [...tasks];
  const work = async () => {
    for (let t = queue.shift(); t; t = queue.shift()) {
      await new Promise((ok) => {
        fs.rmSync(t.file, { force: true });
        const p = spawn(process.execPath, ['tools/simulate.mjs', '--stage', t.stage, '--persona', t.persona, '--runs', String(t.runs), '--seed', String(t.seed), '--skills', '--level', String(opt('level', 5000)), '--minutes', String(opt('minutes', 15)), ...(opt('web-lap', null) == null ? [] : ['--web-lap', String(opt('web-lap', 1))]), '--json', t.file], { stdio: ['ignore', 'ignore', 'pipe'] });
        let err = '';
        p.stderr.on('data', (d) => { err += d; });
        p.on('close', (code) => { done += 1; if (code) failed.push(`${t.stage}・${t.persona}・種 ${t.seed}：${err.slice(0, 600)}`); process.stdout.write(`\r${done}/${tasks.length}（${Math.round((Date.now() - t0) / 1000)} 秒）   `); ok(); });
      });
    }
  };
  await Promise.all(Array.from({ length: JOBS }, work));
  process.stdout.write('\n');
  if (failed.length) { console.log(`落ちた ${failed.length} 件`); for (const f of failed.slice(0, 5)) console.log(f); }
}

const cells = {};
for (const t of tasks) if (fs.existsSync(t.file)) (cells[`${t.stage}/${t.persona}`] ??= []).push(...JSON.parse(fs.readFileSync(t.file, 'utf8')));
const of = (f) => Object.entries(cells).filter(([k]) => f(...k.split('/'))).flatMap(([, v]) => v);
const nameOf = (id) => stageList.find((s) => s.id === id)?.short ?? id;
const pc = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '—');
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

// 1. 性格ごと（全ステージ）
for (const p of personas) printSummary(summary(of((_, q) => q === p)), `${PERSONAS[p].name}（${stages.map(nameOf).join('・')}）`);

// 2. ステージ × 性格：クリア・絶頂の数・いちばん多いしかた・散らばり
console.log('\n■ ステージ × 性格');
console.table(stages.flatMap((s) => personas.map((p) => {
  const x = summary(cells[`${s}/${p}`] ?? []);
  const top = Object.entries(x.kinds).sort((a, b) => b[1] - a[1]).slice(0, 2);
  return { ステージ: nameOf(s), 性格: PERSONAS[p].name, クリア: pc(x.clear, x.runs), 敗北: pc(x.defeat, x.runs), 到達: x.floor.toFixed(1), 絶頂: (x.climaxes / Math.max(1, x.runs)).toFixed(1), 散らばり: x.even.toFixed(1), 名乗り: x.evenPairs.toFixed(1), 多いしかた: top.map(([k, v]) => `${CLIMAX_KINDS[k].label} ${pc(v, x.climaxes)}`).join('・') };
})));

// 3. しかた × 性格
console.log('\n■ しかた × 性格（1 つめで出た割合 ＋ 2 つめに重なった割合。かっこの中は、3 つめより下に隠れた数）');
const sums = Object.fromEntries(personas.map((p) => [p, summary(of((_, q) => q === p))]));
console.table(Object.keys(CLIMAX_KINDS).map((k) => ({ しかた: CLIMAX_KINDS[k].label, ...Object.fromEntries(personas.map((p) => [PERSONAS[p].name, `${pc(sums[p].kinds[k] ?? 0, sums[p].climaxes)} ＋ ${pc((sums[p].shown[k] ?? 0) - (sums[p].kinds[k] ?? 0), sums[p].climaxes)}（${sums[p].hidden[k] ?? 0}）`])) })));

// 4. 階ごと：ターン・拘束・絶頂・そこで敗れた割合（断る人・迷う人だけ：ふつうに遊んだときの重さ）
console.log('\n■ 階ごとの重さ（断る人・迷う人）');
for (const s of stages) {
  const runs = of((q, p) => q === s && (p === 'resist' || p === 'waver'));
  if (!runs.length) continue;
  const by = {};
  for (const r of runs) for (const f of r.floors ?? []) { const g = (by[f.floor] ??= { n: 0, turns: [], binds: [], cl: [], lost: 0, out: 0 }); g.n += 1; g.turns.push(f.turns ?? 0); g.binds.push(f.binds); g.cl.push(f.climaxes); if (f === r.floors.at(-1)) { if (r.outcome === 'defeat') g.lost += 1; if (r.outcome === 'timeout') g.out += 1; } }
  console.log(`${nameOf(s)}：` + Object.entries(by).map(([f, g]) => `${f}階 ${avg(g.turns).toFixed(0)}ターン 拘束${avg(g.binds).toFixed(1)} 絶頂${avg(g.cl).toFixed(1)}${g.lost ? ` 敗北${pc(g.lost, g.n)}` : ''}${g.out ? ` 時間切れ${pc(g.out, g.n)}` : ''}`).join('／'));
}

// 5. 子ごと：目に入った 1 人あたりの、拘束・絶頂・吸った経験値。強い順と、目立たない順
console.log('\n■ 子ごと（全部の性格。目に入った 1 人あたり）');
for (const s of stages) {
  const by = {};
  for (const r of of((q) => q === s)) for (const [n, g] of Object.entries(r.girls ?? {})) { const t = (by[n] ??= { seen: 0, bind: 0, climax: 0, exp: 0 }); for (const k of ['seen', 'bind', 'climax', 'exp']) t[k] += g[k]; }
  const rows = Object.entries(by).filter(([, g]) => g.seen >= 6).map(([n, g]) => ({ n, seen: g.seen, bind: g.bind / g.seen, climax: g.climax / g.seen, exp: g.exp / g.seen }));
  if (!rows.length) continue;
  const mean = avg(rows.map((r) => r.climax));
  rows.sort((a, b) => b.climax - a.climax);
  const f = (r) => `${r.n}（出 ${r.seen}・拘束 ${r.bind.toFixed(2)}・絶頂 ${r.climax.toFixed(2)}）`;
  console.log(`${nameOf(s)}（${rows.length} 人・絶頂の平均 ${mean.toFixed(2)}）\n  多い：${rows.slice(0, 5).map(f).join('・')}\n  少ない：${rows.slice(-5).reverse().map(f).join('・')}`);
}
console.log(`\n${Object.values(cells).flat().length} 回の冒険・${Math.round((Date.now() - t0) / 1000)} 秒。1 回ごとの結果：${OUT}`);
