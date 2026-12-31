// File: tools/se/scenes.mjs
// 効果音の場面（2026-12-31。tools/se-scene.mjs が使う）：本物のゲームを、決まった場面まで進めて、そこで鳴る効果音を書き留めるための一覧
//   id・title・who（そばに置く子）・near（置く場所。先頭から順に）・sec（書き留める長さ）
//   prep：場面の前にすること／lead：そのあと待つ秒／tick：待つあいだ、くり返すこと／wait：これが真になるまで待つ（waitSec まで）／go：書き留めはじめる瞬間にすること／back：始まりを、この秒だけ前へ／skip：後ろへ（技の溜めを飛ばして、当たる少し前から）
//   events：ゲームを動かさず、並べて聞くだけ（before：--tag before のときの並び）
//   式の中では g・ex・c と、置いた子 u（window.__u）・us（window.__us）・技を必ず当てる lab(子, 技) が使える
import { B } from '../../src/data/balance.js';

const TO_CLIMAX = 'if (!c.climax.isClimax()) c.hs.mp = 0;';
const BIND = "c.startBound(u, 'kissHug', true, { answer: 'resist', drainMul: 1 });";
const BURST = "window.__se.some((e) => e[1] === 'climaxStart')";

// 吸った分のほかに、同じ瞬間に、吸った子が得た分まで主人公の経験値が減る（battle/combatBind.js の loseMatchedExp）。題の割合は、合わせて下がるレベル
const LOSE = (rate) => `const r = c.drainHeroExp(0, { focus: true, exact: c.expForLevels(Math.max(1, Math.round(c.hs.level * ${rate}))) }); c.gainDrainExperience(u, r.units);`;

// 部位ごとの「ぐにっ」だけを、並べて聞く（いちばん小さい吸い取り。前は expSquish、いまは drainPull）
const PARTS = ['mouth', 'bust', 'hip', 'foot', 'hand', 'thigh'], PULL0 = B.audio.drain.gain.pull[0];

export const SE_SCENES = [
  { id: 'parts', title: '「ぐにっ」だけ：口・胸・尻・足・手・ふともも', sec: 3.6, events: PARTS.map((a, i) => [0.6 * i, 'drainPull', { gain: PULL0, pan: 0, dist: 1, near: 0.25, params: { s: 0, a, n: 0 }, focus: 0, hold: 0.3 }]), before: PARTS.map((a, i) => [0.6 * i, 'expSquish', { gain: 0.81, params: { attr: a, big: 0.02 } }]) },
  { id: 'will', title: '我慢を削る技が当たる', sec: 2.4, go: "lab(u, 'kissPeck');" },
  { id: 'hit', title: '経験値を吸う技が当たる', sec: 3.0, skip: 1.2, go: "lab(u, 'kissVacuum');" },
  { id: 'hitBust', title: '経験値を吸う技が当たる（胸の子）', who: 'bustSuccubus', sec: 3.0, skip: 1.2, go: "lab(u, 'succWakarase');" },
  { id: 'ult', title: '奥義で、どっと吸われる', who: 'pinkBreathImp', sec: 4.2, skip: 1.2, go: "lab(u, 'impUltWorld');" },
  { id: 'crowd', title: '3 人に、続けて吸われる', near: [[1, 0], [-1, 0], [0, 1]], sec: 3.0, skip: 1.4, go: "us.forEach((v, i) => c.later(0.6 * i, () => lab(v, 'kissVacuum')));" },
  // 大きさの段：小・中・大・特大（同じ吸い取りで、下がるレベルの割合だけがちがう）
  { id: 'size0', title: '大きさの段：小（レベルが 0.2% 下がる）', sec: 3.0, go: LOSE(0.001) },
  { id: 'size1', title: '大きさの段：中（1%。ふつうの技 1 発）', sec: 3.0, go: LOSE(0.005) },
  { id: 'size2', title: '大きさの段：大（2%）', sec: 3.0, go: LOSE(0.01) },
  { id: 'many', title: '大きさの段：特大（2 割が、一度に下がる）', sec: 4.2, go: LOSE(0.1) },
  { id: 'mana', title: '魔力を吸われる', sec: 2.0, go: 'c.loseManaFraction(0.15, u);' },
  { id: 'bound', title: '拘束の中で、じわじわ吸われる', sec: 3.0, prep: BIND, lead: 2.6, go: '' },
  { id: 'climax', title: '絶頂の瞬間（溜めが明けてから）', sec: 3.0, prep: `c.addDensity?.(300); ${BIND}`, tick: TO_CLIMAX, wait: BURST, back: 0.06, go: '' },
  { id: 'beat', title: '絶頂の拍（ふたりに吸われる）', near: [[1, 0], [-1, 0]], sec: 3.0, prep: `c.addDensity?.(300); ${BIND} c.addBoundBinder(us[1], 'kissHug');`, tick: TO_CLIMAX, wait: BURST, lead: 3.2, go: '' },
  { id: 'deep', title: '深い絶頂', sec: 3.0, prep: `c.save.currentRun.expDensity = c.B.deepClimax.densityAt * 1.4; ${BIND}`, tick: TO_CLIMAX, wait: BURST, back: 0.06, go: '' },
  { id: 'final', title: '最後のドレイン（いちばん深い所）', sec: 3.0, prep: `window.__fin = 0; const e0 = c.emit.bind(c); c.emit = (t, ...a) => { if (t === 'finalSqueeze' && a[0].last) window.__fin = 1; return e0(t, ...a); }; c.addDensity?.(400); ${BIND}`, tick: TO_CLIMAX, wait: 'window.__fin', waitSec: 45, back: 0.7, go: '' },
  { id: 'defeat', title: '敗北（最後の一滴まで吸われた瞬間から）', sec: 4.2, go: 'c.hs.level = 1; c.hs.exp = 40; const r = c.drainHeroExp(5, { focus: true }); c.gainDrainExperience(u, r.units); c.hs.exp = 0; c.exhaustDefeat(u);' },
  { id: 'node', title: '勇者のウェブのノードを、吸われる', sec: 3.0, go: 'c.absorbHeroNode(u, { points: { charm: 4, cruel: 4, tease: 4 }, talk: 1 });' },
  { id: 'spill', title: 'こぼれた経験値を、飲まれる', sec: 2.6, prep: 'for (const t of c.spillTiles(6)) c.spillPiece(u, t, { force: true });', lead: 1.6, go: 'for (const [i, s] of [...c.spills()].slice(0, 5).entries()) c.later(0.18 * i, () => c.spillPick(u, s));' },
  { id: 'room', title: '蜜室の中で、よけいに吸われる', sec: 3.0, skip: 1.2, prep: "const D = await import('/src/data/girlDomains.js'); lab(u, D.domainSkillOf(u.speciesId));", lead: 5, go: "lab(u, 'kissVacuum');" },
  // 音を並べて聞くだけの場面（events：[秒, 音, 指定]。ゲームは動かさない）。2026-12-31 に足した音
  { id: 'new-talent1', title: '素質：速い・届く・離さない・守る・よけられない', sec: 3.0, events: [[0, 'talSwift'], [0.5, 'talReach'], [1.1, 'talHold'], [1.8, 'talGuard'], [2.4, 'talSure']] },
  { id: 'new-talent2', title: '素質：治る・分ける・もう一回・拾う・もうひと粒', sec: 3.0, events: [[0, 'talMend'], [0.75, 'talShare'], [1.45, 'talAgain'], [2.05, 'talGather'], [2.5, 'talPluck']] },
  { id: 'new-talent3', title: '素質：熱い・起きあがる', sec: 3.0, events: [[0, 'talHeat'], [0.85, 'talRise']] },
  { id: 'new-mana', title: '魔力：吸われる・足りない・もどる', sec: 3.0, events: [[0, 'manaPull', { gain: B.audio.drain.gain.mana[1], params: { k: 1 } }], [1.1, 'manaEmpty'], [1.7, 'manaBack']] },
  { id: 'new-petal', title: '水の都：花びらの道が開く・沈む', sec: 3.0, events: [[0, 'petalLay', { params: { n: 3 } }], [1.7, 'petalSink']] },
  { id: 'new-boss', title: 'ボスのそばへ来た', sec: 3.0, events: [[0, 'bossPresence']] },
  { id: 'new-stairs', title: 'ボスを倒して、階段が現れた', sec: 2.6, events: [[0, 'stairsRise']] },
  { id: 'new-night', title: '夜になった', sec: 3.0, events: [[0, 'nightFall']] },
  { id: 'new-gate', title: '淫魔城の門が開いた', sec: 3.0, events: [[0, 'castleGate']] },
  { id: 'new-dream', title: '城を抜けても、夢は続く', sec: 3.0, events: [[0, 'dreamSink']] }
];

/** 聞き比べのページ（tools/se-scene.mjs --page）の、並べる順 */
export const SCENE_GROUPS = [
  ['吸われる', ['parts', 'size0', 'size1', 'size2', 'many', 'hit', 'hitBust', 'ult', 'crowd', 'bound', 'room', 'mana']],
  ['絶頂・敗北', ['climax', 'beat', 'deep', 'final', 'defeat']],
  ['ほかの場面', ['will', 'node', 'spill']],
  ['足した音', SE_SCENES.filter((s) => s.id.startsWith('new-')).map((s) => s.id)]
];
