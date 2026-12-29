// File: tools/test-girl-growth.mjs
// 2026-12-25：女の子が育ったことを、レベルではなく、ウェブの進みで見せる（battle/combatGrowth.js・ui/webProgress.js の webStatus）
//   捧げの泉・拘束などで：カードの中身・頭の上の札・少しだけの点では知らせない・右上の知らせと重ねない・「Lv」と書かない
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { addTreePoints, webOpenCount, WEB_NODE_TOTAL } from '../src/battle/skillTree.js';
import { webStatus, webStatusText, webMoved } from '../src/battle/webProgress.js';
import { ENEMIES } from '../src/data/enemies.js';

const all = (n) => ({ charm: n, cruel: n, tease: n });

// ---- 進みの数え方 ----
{
  const p = createDefaultSave().persistent;
  const w0 = webStatus(p, 'kissDevil', B);
  assert.deepEqual([w0.laps, w0.lap, w0.open, w0.size, w0.frac, w0.total], [0, 1, 0, WEB_NODE_TOTAL, 0, 0], 'はじめは、0');
  addTreePoints(p, 'kissDevil', all(0.5), B);
  const w1 = webStatus(p, 'kissDevil', B);
  assert.equal(w1.open, 0, '少しの点では、ノードは開かない');
  assert.ok(w1.frac > 0 && webMoved(w0, w1), 'それでも、進みは増えている');
  addTreePoints(p, 'kissDevil', all(30), B);
  const w2 = webStatus(p, 'kissDevil', B);
  assert.equal(w2.open, webOpenCount(p, 'kissDevil', B), 'ノードの数は、図鑑と同じ');
  assert.equal(webStatusText(w2, w1), `ウェブ 0→${w2.open}/${w2.size}`);
  assert.equal(webStatusText(w2, w2), `ウェブ ${w2.open}/${w2.size}`, '開いていなければ、いまの数だけ');
  assert.equal(webMoved(w2, w2), false);
  addTreePoints(p, 'kissDevil', all(60), B);   // 1 周の終わり（82 点）を越える
  const w3 = webStatus(p, 'kissDevil', B);
  assert.deepEqual([w3.laps, w3.lap], [1, 2]);
  assert.ok(w3.total > w2.total && w3.frac < w2.frac, '周をまたいでも、合計は増える');
  assert.equal(webStatusText(w3, w2), `ウェブ 1 周！ ${w3.open}/${w3.size}`);
  assert.match(webStatusText(w3), /^ウェブ 2 周目 /);
  addTreePoints(p, 'kissDevil', all(1e5), B);   // 最後の周まで
  const end = webStatus(p, 'kissDevil', B);
  assert.deepEqual([end.laps, end.frac, end.open, end.total], [B.skillTree.laps.max, 1, WEB_NODE_TOTAL, B.skillTree.laps.max * WEB_NODE_TOTAL], '最後まで回り終えた');
  assert.equal(webStatus(p, 'noSuchGirl', B), null);
  assert.equal(webStatusText(null), '', 'ウェブの無い子は、何も書かない');
}

function setup(species) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'brothel';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  const c = exp.combat;
  const wait = [];
  c.later = (sec, fn) => wait.push({ at: c.testT + sec, fn });   // 時計を手で進める
  c.testT = 0;
  const run = (sec) => { const end = c.testT + sec; for (;;) { const i = wait.reduce((b, w, k) => (w.at <= end && (b < 0 || w.at < wait[b].at) ? k : b), -1); if (i < 0) break; const [w] = wait.splice(i, 1); c.testT = Math.max(c.testT, w.at); w.fn(); } c.testT = end; };
  let s = null;
  for (let y = 6; y < exp.map.h - 6 && !s; y++) for (let x = 6; x < exp.map.w - 6 && !s; x++) if ([-3, 0, 3].every((d) => exp.map.isWalkable(x + d, y) && exp.map.isWalkable(x, y + d))) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.fountain = { x: s.x + 3, y: s.y, offered: 0 };
  const girls = species.map((id, i) => exp.spawnEnemy(id, s.x + (i % 2 ? 3 : -3) * (i < 2 ? 1 : 0), s.y + (i < 2 ? 0 : 3), 30));
  const cards = []; const web = []; const texts = [];
  c.on('girlGrowth', (x) => cards.push(x));
  c.on('webProgress', (x) => web.push(x));
  const fx = c.fx.bind(c);
  c.fx = (o, ...r) => { if (o?.type === 'callout') texts.push(String(o.text)); return fx(o, ...r); };
  const drops = (n) => Array.from({ length: n }, () => { const d = { kind: 'exp', x: exp.fountain.x, y: exp.fountain.y, size: 1 }; c.spills().push(d); return d; });
  return { save, exp, c, girls, cards, web, texts, run, drops };
}

// ---- 捧げの泉：カードにも、頭の上の札にも、ウェブの進み。レベルは出ない。右上の知らせとは重ねない ----
{
  const t = setup(['milkMama', 'bustFox']);
  addTreePoints(t.save.persistent, 'milkMama', all(10), B);
  t.c.fountainOffer(t.drops(12));
  t.run(4);
  assert.equal(t.cards.length, 1, 'カードは 1 枚');
  const rows = t.cards[0].rows;
  assert.deepEqual(rows.map((r) => r.sid).sort(), ['bustFox', 'milkMama']);
  for (const r of rows) {
    assert.ok(r.web && r.web[1].open > r.web[0].open && r.web[1].frac > r.web[0].frac, `${r.sid}：ウェブの、前と後`);
    assert.equal(r.nodes[1] - r.nodes[0], r.web[1].open - r.web[0].open);
    assert.ok(t.texts.some((x) => x.startsWith('▲ ') && x.includes(webStatusText(r.web[1], r.web[0]))), `${r.sid}：頭の上の札（${t.texts.join(' ／ ')}）`);
  }
  assert.ok(!t.texts.some((x) => /Lv/.test(x)), `レベルは出ない（${t.texts.filter((x) => /Lv/.test(x)).join(' ／ ')}）`);
  assert.ok(t.web.length >= 2 && t.web.every((w) => w.carded), '右上の小さな知らせは、カードにまかせる');
  // カードのあと、別のことで進んだら、右上に出る
  t.web.length = 0;
  t.c.treeGain(t.girls[0], all(12), t.girls[0]);
  t.run(3);
  assert.ok(t.web.length && t.web.every((w) => !w.carded), 'カードに出ていない進みは、右上に');
}

// ---- ほんの少し（1 つぶ）：点は入るが、カードは出さない。ノードが開いたときは出す ----
{
  const t = setup(['milkMama']);
  addTreePoints(t.save.persistent, 'milkMama', all(0.1), B);
  const before = webStatus(t.save.persistent, 'milkMama', B);
  t.c.fountainOffer(t.drops(1));
  t.run(4);
  const now = webStatus(t.save.persistent, 'milkMama', B);
  assert.ok(now.frac > before.frac, '点は入った');
  assert.equal(t.cards.length, now.open > before.open ? 1 : 0, 'ノードが開かなければ、知らせない');
}

// ---- レベルだけが上がった子は、カードに出さない（吸う力が 1% 以上伸びたときは出す） ----
{
  const t = setup(['milkMama']);
  t.girls[0].level = 300;
  t.c.growthMark('x', { label: 'ためし', sids: ['milkMama'], closeIn: 1 });
  t.girls[0].level += 1;
  const up = t.c.growthPower('milkMama').drain;
  t.run(2);
  const grew = t.cards.length;
  assert.equal(grew, 0, `レベル +1 だけ（吸う力 ×${up.toFixed(2)}）では、出ない`);
  t.c.growthMark('y', { label: 'ためし', sids: ['milkMama'], closeIn: 1 });
  t.girls[0].girlBoost = 1.2;
  t.run(2);
  assert.equal(t.cards.length, 1, '吸う力が 2 割伸びたら、出る');
}

// ---- 女の子の育ちを知らせる文に、レベルを書いていない ----
{
  const allow = [
    /combatCarryDest\.js/,        // 大釜：召喚された子の強さ（育ちではない）
    /girls\/summon\/index\.js/,   // レベルが目の前で移る技（移った数そのものが、技の中身）
    /companion\/\w+\.js|plumpGal\.js|combatRunSkill\.js|combatSkills\.js|combatScent\.js/,   // 仲間・冒険者・勇者のスキル・焦らしの腕前
    /combatDistrict\.js/          // 街の子が「この階のあいだ」強くなる
  ];
  const bad = [];
  for (const f of fs.readdirSync('src/battle', { recursive: true }).map((x) => String(x).replaceAll('\\', '/')).filter((x) => x.endsWith('.js'))) {
    if (allow.some((re) => re.test(f)) || /fxLab|combatFx/.test(f)) continue;
    fs.readFileSync(`src/battle/${f}`, 'utf8').split('\n').forEach((line, i) => {
      const code = line.replace(/\s\/\/.*$/, '');
      if (/(callout|emit\('(log|skillName)').*Lv ?[+$]/.test(code) && !/hs\.level|safeRoom/.test(code)) bad.push(`${f}:${i + 1} ${code.trim().slice(0, 120)}`);
    });
  }
  assert.deepEqual(bad, [], '女の子が育った文は、combatGrowth の webWord・growWord で書く');
}
assert.ok(ENEMIES.length > 0);
console.log('girl growth: ok');
