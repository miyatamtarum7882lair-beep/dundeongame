// File: tools/test-sim-persona.mjs
// 2026-12-22：遊ぶ人の性格（tools/sim/personas.mjs）と、誘惑・絶頂の台帳（tools/sim/tally.mjs）
//   ・4 人とも、最後まで動く・台帳の中身がそろう
//   ・絶頂の「当てはまった種類」の先頭が、いつも、出た種類
//   ・断る人は乗らない／自分から負けに行く人は断らない（委ねかけて引き返すのは別）
//   ・台帳は 'soloScene' を聞かない（聞くと「画面がある」扱いになって、シーンが止まる）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { PERSONAS } from './sim/personas.mjs';
import { summary } from './sim/tally.mjs';
import { CLIMAX_KINDS } from '../src/data/climaxKinds.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'persona-'));
const run = (persona, seed = 6) => new Promise((ok, no) => {
  const file = path.join(dir, `${persona}-${seed}.json`);
  execFile(process.execPath, ['tools/simulate.mjs', '--stage', 'meadow', '--persona', persona, '--runs', '1', '--seed', String(seed), '--minutes', '4', '--skills', '--json', file], (err, out, serr) => {
    if (err) return no(new Error(`${persona}：${serr.slice(0, 800)}`));
    ok(JSON.parse(fs.readFileSync(file, 'utf8')));
  });
});
try {
  const ids = Object.keys(PERSONAS);
  const [more, ...got] = await Promise.all([Promise.all([7, 8, 9].map((s) => run('seek', s))), ...ids.map((id) => run(id))]);
  const by = Object.fromEntries(ids.map((id, i) => [id, got[i]]));
  for (const id of ids) {
    const [r] = by[id];
    assert.ok(r.floors.length >= 1 && r.floors.every((f) => f.turns >= 0 && f.sec >= 0), `${id}：階ごとの記録`);
    assert.equal(r.climaxList.length, r.floors.reduce((a, f) => a + f.climaxes, 0), `${id}：絶頂の数が、階ごとの合計と同じ`);
    for (const c of r.climaxList) {
      assert.equal(c.all[0], c.kind, '先頭が、出た種類');
      assert.ok(c.all.every((k) => CLIMAX_KINDS[k]), '知らない種類は無い');
    }
    for (const o of r.offers) assert.ok(['accept', 'timeout', 'refuse', 'resist'].includes(o.answer) && o.sec >= 0, `${id}：答えと、そのあと`);
    const s = summary(by[id]);
    assert.equal(Object.values(s.kinds).reduce((a, b) => a + b, 0), s.climaxes);
  }
  assert.ok(by.resist[0].offers.every((o) => o.answer === 'resist' || o.answer === 'refuse'), '断る人は、乗らない');
  const seek = [by.seek, ...more].flatMap((r) => r[0].offers);   // 身を任せる機会が来るかは、階の作りしだい。種を変えて 4 回分で見る
  assert.ok(seek.some((o) => o.kind === 'yield'), '負けに行く人は、身を任せる');
  assert.ok(seek.every((o) => o.answer !== 'resist'), '負けに行く人は、誘いを断らない');
  assert.ok(!/combat\.on\('soloScene'/.test(fs.readFileSync('tools/sim/tally.mjs', 'utf8')), 'soloScene は聞かない');
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
console.log('test-sim-persona: ok');
