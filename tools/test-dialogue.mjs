// せりふの表と、せりふの選び方（2026-12-28）
//   ・ステージ 4・5 の足したせりふ（data/dialogue/stage4More.js・stage5More.js）が、ある技・あるしくみに付いているか、ほかの子と同じ文が無いか、長すぎないか
//   ・もう一度の誘いが「こっちへ」だけになっていないか
//   ・同じ文が続かない選び方（core/freshPick.js）が、乱数の回数と、しくみの抽選を変えないか
import assert from 'node:assert/strict';
import { ENEMIES } from '../src/data/enemies.js';
import { ENEMY_DIALOGUE, sceneLineFor, speechFor, windupLineFor, midLineFor, familiarLineFor, drainLinesFor } from '../src/data/enemyDialogue.js';
import { STAGE4_MORE } from '../src/data/dialogue/stage4More.js';
import { STAGE5_MORE } from '../src/data/dialogue/stage5More.js';
import { STAGE4_TABLE } from '../src/data/stage4Girls.js';
import { GIRL5_TABLE } from '../src/data/stage5Girls.js';
import { FOUR_TABLE } from '../src/data/fourGirls.js';
import { FOUR_MORE } from '../src/data/dialogue/four.js';
import { freshPick, freshOrder, noteSaid, forgetSaid } from '../src/core/freshPick.js';
import { pick, pickLine } from '../src/core/util.js';
import { choiceMethods } from '../src/battle/combatChoice.js';
import { B } from '../src/data/balance.js';

const MAX = 46;   // 足した 1 文の長さ（吹き出しで 3 行まで）
const strings = (o, out = []) => { if (typeof o === 'string') out.push(o); else if (o && typeof o === 'object') Object.values(o).forEach((v) => strings(v, out)); return out; };
const stageOf = Object.fromEntries(ENEMIES.map((e) => [e.id, e.homeStage ?? e.stage]));

// ---- 表 ----
const owner = new Map();
for (const [id, d] of Object.entries(ENEMY_DIALOGUE)) for (const l of new Set(strings({ ...d, choice: { ...d.choice, skillId: null } }))) owner.set(l, [...(owner.get(l) ?? []), id]);
const SCENES = new Set(['sk', 'c', 'req', 'dgr', 'low', 'fam', 'idle', 'bind', 'drain', 'mid', 'defeat', 'hit', 'sys']);
// 2026-12-31：もと仲間の 4 人（data/dialogue/four.js の FOUR_MORE）も、同じ決まり
for (const [no, MORE, TABLE] of [[4, STAGE4_MORE, STAGE4_TABLE], [5, STAGE5_MORE, GIRL5_TABLE], ['もと仲間', FOUR_MORE, FOUR_TABLE]]) {
  const girls = ENEMIES.filter((e) => stageOf[e.id] === no && ENEMY_DIALOGUE[e.id]).map((e) => e.id);
  assert.deepEqual(girls.filter((id) => !MORE[id] && !FOUR_MORE[id]), [], `ステージ ${no}：足したせりふの無い子`);
  for (const [id, more] of Object.entries(MORE)) {
    const d = ENEMY_DIALOGUE[id];
    assert.ok(d && TABLE[id], `${id}：いない子`);
    assert.deepEqual(Object.keys(more).filter((k) => !SCENES.has(k)), [], `${id}：知らない場面`);
    const ids = new Set(TABLE[id].skills.map((s) => s[0]));
    for (const [sid, list] of Object.entries(more.sk)) {
      assert.ok(ids.has(sid), `${id}：${sid} という技は無い`);
      assert.ok(list.every((l) => d.skillLines[sid].use.includes(l)), `${id}・${sid}：せりふがつながっていない`);
    }
    for (const [k, list] of Object.entries(more.sys ?? {})) assert.ok(d.sys[k].length > list.length, `${id}：sys.${k} は、もとの表に無い`);
    for (const s of TABLE[id].skills) if (s[3] === 'sig') assert.ok(windupLineFor(id, s[0]) && speechFor(id, s[2], s[0]) !== d.speech, `${id}・${s[0]}：看板の技のせりふ`);
    assert.ok(!d.lines.request.includes('こっちへ') && !d.lines.danger.includes('こっちへ'), `${id}：もう一度の誘いが「こっちへ」`);
    // 誘いの技：言い出しがいくつか。負けたこと・乗ったことがある人には、もう一度の誘い
    const ask = d.choice.skillId;
    for (const l of more.c ?? []) assert.ok(d.skillLines[ask].use.includes(l), `${id}：誘いの言い出しがつながっていない`);
    for (let i = 0; i < 6; i++) { assert.ok(more.req.includes(speechFor(id, 'all', ask, { known: true })), `${id}：もう一度の誘い`); assert.ok(d.skillLines[ask].use.includes(speechFor(id, 'all', ask))); }
    assert.ok(d.lines.familiar.length === 3 && d.lines.familiar.every((t) => t.length >= 2), `${id}：再会は 3 段・2 つずつ`);
    const all = strings(more);
    assert.equal(new Set(all).size, all.length, `${id}：同じ文が 2 つ — ${all.find((l, i) => all.indexOf(l) !== i)}`);
    for (const l of all) {
      assert.deepEqual(owner.get(l), [id], `「${l}」を、ほかの子も言う`);
      assert.ok([...l].length <= MAX, `${id}：長い（${[...l].length} 文字）「${l}」`);
    }
    // もとの並びの決まった場所（最初＝言い切り、最後＝拘束の絶頂）は動いていない
    assert.equal(d.lines.complete, d.lines.climaxStart[0]);
    assert.equal(d.lines.climax_bind[0], d.lines.climaxStart[d.lines.climaxStart.length - 1]);
    assert.equal(strings(d).length >= 90, true, `${id}：せりふが少ない（${strings(d).length}）`);
  }
}

// ---- 選び方 ----
const real = Math.random;
let n = 0;
Math.random = () => { n++; return real(); };
forgetSaid();
for (const list of [['あ', 'い'], ['か', 'き', 'く'], ['さ', 'し', 'す', 'せ', 'そ', 'た', 'ち']]) {
  let last = null; const count = {};
  for (let i = 0; i < 700; i++) {
    n = 0; const l = freshPick(list);
    assert.equal(n, 1, '乱数は 1 回だけ');
    assert.notEqual(l, last, '同じ文が続かない');
    last = l; count[l] = (count[l] ?? 0) + 1;
  }
  for (const l of list) assert.ok(Math.abs(count[l] / 700 - 1 / list.length) < 0.08, `${l}：かたよっている（${count[l]}）`);
}
// 並びを作り直しても（場面ごとの絞り込み・その場で書いた並び）、文で覚えている
for (let i = 0, last = null; i < 200; i++) { const l = pickLine(['は', 'ひ', 'ふ'].slice()); assert.notEqual(l, last); last = l; }
// 技の番号・マス・敵の並びは、前と同じ選び方
Math.random = () => 0;
for (const list of [['bust', 'hip'], [{ x: 1 }, { x: 2 }], [3, 4]]) for (let i = 0; i < 5; i++) assert.equal(pick(list), list[0]);
Math.random = real;
assert.equal(pick([]), undefined);
assert.equal(pickLine('ひとつ'), 'ひとつ');
assert.equal(pickLine(undefined), undefined);
// 同じ文が 2 つ入った並びでも、止まらない
for (let i = 0; i < 20; i++) assert.equal(freshPick(['ま', 'ま']), 'ま');
// 順に言う並び：言ったばかりのものは、後ろへ
forgetSaid(); noteSaid('み'); noteSaid('む');
assert.deepEqual(freshOrder(['み', 'む', 'め', 'も']), ['め', 'も', 'み', 'む']);

// ---- どの子・どの場面でも、同じ文が続かない ----
for (const id of [...Object.keys(STAGE4_MORE), ...Object.keys(STAGE5_MORE)]) {
  const say = { 再会: () => familiarLineFor(id, 1), 誘い: () => sceneLineFor(id, 'request'), 我慢: () => sceneLineFor(id, 'lowMp'), 手すき: () => sceneLineFor(id, 'idle') };
  for (const [name, fn] of Object.entries(say)) for (let i = 0, last = null; i < 12; i++) { const l = fn(); assert.ok(l); assert.notEqual(l, last, `${id}・${name}`); last = l; }
  const sk = Object.keys(ENEMY_DIALOGUE[id].skillLines)[0], said = speechFor(id, 'all', sk);
  assert.notEqual(midLineFor(id, sk, said), said, `${id}：まん中のひとことは、最初と別の文`);
  assert.equal(drainLinesFor(id).length, ENEMY_DIALOGUE[id].lines.drain.length);
}
// ---- 選択肢の言い出し：その子の誘いは入れ替わる。場面のある誘い（降参のふり など）は、その場面のまま ----
const introOf = (accept, own) => {
  const id = 'queenSucc', choice = own ? ENEMY_DIALOGUE[id].choice : { skillId: 'surrenderAsk', intro: '場面の言い出し' };
  const me = { ...choiceMethods, B, exp: {}, temptMemory: () => ({ accept, refuse: 0, sulk: false }), activeChoiceFor: () => choice, choiceBlocked: () => false, stage: { canStart: () => true, begin() {} }, director: { start() {} }, skillLabel: () => '', choiceNotes: () => ({}), theme: () => ({}), choiceTempt: () => ({}) };
  assert.equal(me.offerChoice({ speciesId: id, name: '女王' }, choice.skillId, () => {}), true);
  return me.choice.info.choice.intro;
};
const Q = ENEMY_DIALOGUE.queenSucc;
const seen = new Set(Array.from({ length: 40 }, () => introOf(0, true)));
assert.deepEqual([...seen].sort(), [Q.choice.intro, ...Q.choice.intros].sort(), '言い出しは、いくつかの中から');
for (let i = 0; i < 6; i++) assert.ok(Q.lines.request.includes(introOf(2, true)));
assert.equal(introOf(2, false), '場面の言い出し');

console.log('test-dialogue: OK');
