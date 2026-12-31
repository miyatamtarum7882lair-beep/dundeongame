// File: tools/difficulty.mjs
// 難しさの順番と、召喚の子の出番を測る（2026-12-28。docs/difficulty.md）：全ステージを、並べて自動プレイして、クリアの割合を出す。
//
//   npm run difficulty                              … 断る人で、全 8 ステージ × 16 回（2 分ほど）
//   npm run difficulty -- --runs 48 --seed 3        … 回数と、乱数の種（同じ種なら同じ結果）。16 回では ±12% ほど、ぶれる。決めるときは 48 回より多く
//   npm run difficulty -- --stages dungeon,meadow   … ステージ
//   npm run difficulty -- --persona waver           … 遊ぶ人の性格（tools/sim/personas.mjs）
//   npm run difficulty -- --boss                    … ボスの強さだけを測る（2026-12-28）：最後の階に着いた冒険の控え（work/last-floor/）から、最後の階だけを遊ぶ。--runs は 1 ステージの回数
//   npm run difficulty -- --keep                    … ふつうに測りながら、その控えをためる（--boss の前に 1 回。前の控えは、先に消すこと）
//   npm run difficulty -- --set '{"stages.dungeon.dungeon.hpPerFloor":0.2}'   … src を変えずに、値を差し替えて試す（balance の中の場所を「.」でつなぐ）
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { STAGES } from '../src/data/stages.js';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i < 0 ? def : args[i + 1]; };
const RUNS = Number(opt('runs', 16));
const SEED = Number(opt('seed', 1));
const stages = String(opt('stages', STAGES.map((s) => s.id).join(','))).split(',');
const persona = String(opt('persona', 'resist'));
const set = String(opt('set', '{}'));
JSON.parse(set);
const JOBS = Number(opt('jobs', Math.max(2, os.cpus().length - 3)));
const BOSS = args.includes('--boss'), KEEP = args.includes('--keep');
const LAST = 'work/last-floor';
if (KEEP) fs.mkdirSync(LAST, { recursive: true });
if (BOSS && !(fs.existsSync(LAST) && fs.readdirSync(LAST).length)) { console.error('控えが無い：先に npm run difficulty -- --keep --runs 48'); process.exit(2); }
const PER = 2;   // 1 つのプロセスで回す回数（少ないほど、最後の待ちが短い）
for (const s of stages) if (!STAGES.some((x) => x.id === s)) { console.error(`そんなステージは無い：${s}`); process.exit(2); }

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'difficulty-'));
const queue = stages.flatMap((st) => Array.from({ length: Math.ceil(RUNS / PER) }, (_, k) => ({ st, seed: SEED * 1000 + k, f: path.join(dir, `${st}-${k}.json`) })));
const total = queue.length;
const res = {};
let done = 0;
const t0 = Date.now();
await Promise.all(Array.from({ length: JOBS }, async () => {
  for (let j = queue.shift(); j; j = queue.shift()) {
    await new Promise((ok) => {
      const c = spawn(process.execPath, ['--import', './tools/sim/override.mjs', 'tools/simulate.mjs', '--stage', j.st, '--runs', String(PER), '--seed', String(j.seed), '--persona', persona, '--skills', '--json', j.f, ...(KEEP ? ['--keep-last', LAST] : []), ...(BOSS ? ['--from-last', LAST] : [])], { env: { ...process.env, BAL: set }, stdio: ['ignore', 'ignore', 'pipe'] });
      let err = '';
      c.stderr.on('data', (d) => { err += d; });
      c.on('close', (code) => {
        done += 1;
        if (code) { console.error(`\n落ちた：${j.st}・種 ${j.seed}：${err.slice(0, 400)}`); process.exitCode = 1; }
        else (res[j.st] ??= []).push(...JSON.parse(fs.readFileSync(j.f, 'utf8')));
        if (process.stderr.isTTY) process.stderr.write(`\r${done}/${total}（${Math.round((Date.now() - t0) / 1000)} 秒）`);
        ok();
      });
    });
  }
}));
process.stderr.write('\n');
fs.rmSync(dir, { recursive: true, force: true });

const avg = (l, f) => (l.length ? l.reduce((n, s) => n + f(s), 0) / l.length : 0);
const pct = (l, f) => `${Math.round((100 * l.filter(f).length) / Math.max(1, l.length))}%`;
console.log(`遊び方：${persona}・Lv5000・種 ${SEED}${set === '{}' ? '' : `・差し替え ${set}`}`);
console.table(stages.map((id) => {
  const l = res[id] ?? [];
  const lose = {};
  for (const s of l) if (s.outcome !== 'clear') lose[s.floor] = (lose[s.floor] ?? 0) + 1;
  if (BOSS) {
    const b = l.map((s) => s.boss).filter(Boolean);
    return {
      ステージ: STAGES.find((s) => s.id === id).name, 回数: b.length, 倒した: pct(b, (x) => x.down), 出口から出た: pct(l, (s) => s.outcome === 'clear'), 着いたときの魔力: `${Math.round(100 * avg(b, (x) => x.heroMana))}%`,
      残ったボスのHP: `${Math.round(100 * avg(b, (x) => x.left))}%`, この階のターン: Math.round(avg(b, (x) => x.turns)), この階の絶頂: avg(b, (x) => x.climaxes).toFixed(1), 分: avg(l, (s) => s.sec / 60).toFixed(1)
    };
  }
  return {
    ステージ: STAGES.find((s) => s.id === id).name, 回数: l.length, クリア: pct(l, (s) => s.outcome === 'clear'), 時間切れ: pct(l, (s) => s.outcome === 'timeout'),
    着いた階: avg(l, (s) => s.floor).toFixed(1), 絶頂: avg(l, (s) => s.climaxes).toFixed(1), 分: avg(l, (s) => s.sec / 60).toFixed(1),
    ボスを倒した: l.some((s) => s.boss) ? `${l.filter((s) => s.boss?.down).length}/${l.filter((s) => s.boss).length}` : '－',
    召喚の子が出た: pct(l, (s) => s.summons.length > 0), 負けた階: Object.entries(lose).map(([f, n]) => `${f}階 ${n}`).join('・')
  };
}));
