// File: tools/test-beg-tools.mjs
// 2026-12-23：深呼吸・おねだりの画面（ui/begTools.js。main.js から切り出し）
//   深呼吸：使えない場面・拘束の最中・理由の表示／おねだりできるか／画面：数字キー・やめる・聞いてもらえない・放っておいたとき／二重に開かない／キーの登録が残らない
import assert from 'node:assert/strict';
import { createBegTools } from '../src/ui/begTools.js';

// ---- 画面とタイマーの代わり ----
class El {
  constructor(tag) { this.tag = tag; this.style = {}; this.children = []; this.on = {}; this.text = ''; this.parent = null; this.style.setProperty = () => {}; this.classList = { toggle() {}, add() {}, remove() {} }; this.offsetHeight = 100; }
  get textContent() { return this.text + this.children.map((c) => c.textContent).join(''); }
  set textContent(v) { this.text = v; this.children = []; }
  append(...list) { for (const c of list) { c.parent = this; this.children.push(c); } }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this); this.parent = null; }
  addEventListener(t, fn) { (this.on[t] ??= []).push(fn); }
  get isConnected() { return Boolean(this.parent); }
  removeEventListener(t, fn) { this.on[t] = (this.on[t] ?? []).filter((f) => f !== fn); }
  fire(t, ev = {}) { for (const fn of [...(this.on[t] ?? [])]) fn({ preventDefault() {}, stopPropagation() {}, ...ev }); }
  all() { return [this, ...this.children.flatMap((c) => c.all())]; }
}
const win = new El('window');
globalThis.window = win;
Object.assign(globalThis, { innerWidth: 1280, innerHeight: 720 });
globalThis.document = { body: new El('body'), head: new El('head'), createElement: (t) => new El(t) };
let timers = [];
globalThis.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
/** ms までのタイマーを、早い順に進める */
const pass = (ms) => { const due = timers.filter((t) => t.ms <= ms).sort((a, b) => a.ms - b.ms); timers = timers.filter((t) => t.ms > ms); for (const t of due) t.fn(); };
const press = (code, o = {}) => win.fire('keydown', { code, ...o });

/** src/app の部品の代わり。over で場面を変える */
function setup() {
  const s = { title: false, base: false, explore: true, act: true, aim: false, recap: false, mode: 'TURN', reasons: new Set(), log: [], se: [], did: [], breaths: 0, refuse: false, breathWhy: null };
  const girl = { name: 'テスト', speciesId: 'jitoMaid' };
  const combat = {
    bound: null, choice: null, encore: null, breathKnown: () => true, heroBreath: () => { s.breaths++; return s.breathWhy; },
    begTarget: () => s.girl, begOptions: () => s.opts, begWillRefuse: () => s.refuse, begUniqueOf: () => ({ refuse: { line: 'まだ、だめ' } })
  };
  s.girl = girl;
  s.opts = [{ way: 'ひとつめ（部位）', desc: 'a' }, { way: 'ふたつめ', desc: 'b' }];
  const exploration = { phaseBusy: () => false, enemyPhase: false, doBeg: (e, opt) => s.did.push([e, opt]) };
  const begBtn = new El('button');
  const clock = { get paused() { return s.reasons.size > 0; }, pause: (r) => s.reasons.add(r), resume: (r) => s.reasons.delete(r) };
  win.on = {}; document.body.children = []; timers = [];
  const api = createBegTools({
    B: { ui: { fontFamily: 'x' } }, uiScale: () => 1.2, clock, combat, exploration, audio: { playSE: (id) => s.se.push(id) }, input: { is: (a, code) => a === 'beg' && code === 'KeyB' },
    floatLog: { push: (l) => s.log.push(l.text) }, timeMode: { get mode() { return s.mode; } }, inputGate: { canAct: () => s.act }, aim: { active: () => s.aim },
    recapView: { active: () => s.recap }, begBtn, isTitleActive: () => s.title, atBase: () => s.base, canExplore: () => s.explore
  });
  return { ...api, s, combat, exploration, begBtn, clock, girl };
}

// 1. 深呼吸
{
  const t = setup();
  assert.equal(t.tryBreath(), true);
  assert.deepEqual([t.s.breaths, t.s.log.length], [1, 0]);
  // 何も言わずに使えない：題名・時間が止まっている・拠点・回想
  for (const [name, on, off] of [
    ['題名', () => { t.s.title = true; }, () => { t.s.title = false; }], ['停止中', () => t.clock.pause('x'), () => t.clock.resume('x')], ['拠点', () => { t.s.base = true; }, () => { t.s.base = false; }],
    ['回想', () => { t.s.recap = true; }, () => { t.s.recap = false; }]
  ]) { on(); assert.equal(t.tryBreath(), false, name); assert.equal(t.s.log.length, 0, `${name}：知らせは出さない`); off(); }
  // 失っている（2026-12-31：前は、キーを押しても、何も出なかった）
  t.combat.breathKnown = () => false; t.combat.breathBlocked = () => '深呼吸を失っている';
  assert.equal(t.tryBreath(), false);
  assert.equal(t.s.log.pop(), '深呼吸を失っている');
  t.combat.breathKnown = () => true;
  // 理由を出して使えない：自分の番でない
  for (const [name, on, off] of [
    ['歩けない', () => { t.s.explore = false; }, () => { t.s.explore = true; }], ['動けない', () => { t.s.act = false; }, () => { t.s.act = true; }], ['攻撃の準備', () => { t.s.aim = true; }, () => { t.s.aim = false; }],
    ['敵の番', () => { t.exploration.enemyPhase = true; }, () => { t.exploration.enemyPhase = false; }], ['演出中', () => { t.exploration.phaseBusy = () => true; }, () => { t.exploration.phaseBusy = () => false; }],
    ['選択肢', () => { t.combat.choice = {}; }, () => { t.combat.choice = null; }], ['おかわり', () => { t.combat.encore = {}; }, () => { t.combat.encore = null; }]
  ]) { on(); assert.equal(t.tryBreath(), false, name); assert.equal(t.s.log.pop(), '今は使えない（自分の番に）', name); off(); }
  assert.equal(t.s.breaths, 1, 'ここまで、1 回しか使っていない');
  // 拘束の最中：BOUND のときだけ（歩けなくてもよい）
  t.combat.bound = {}; t.s.explore = false;
  assert.equal(t.tryBreath(), false);
  assert.equal(t.s.log.pop(), '今は使えない');
  t.s.mode = 'BOUND';
  assert.equal(t.tryBreath(), true);
  t.s.breathWhy = 'まだ息が整わない';
  assert.equal(t.tryBreath(), false);
  assert.equal(t.s.log.pop(), 'まだ息が整わない', '技の側の理由も、そのまま出す');
}

// 2. おねだりできるか
{
  const t = setup();
  assert.equal(t.begReady(), true);
  t.s.title = true; assert.equal(t.begReady(), false); t.s.title = false;
  t.clock.pause('x'); assert.equal(t.begReady(), false); t.clock.resume('x');
  t.exploration.enemyPhase = true; assert.equal(t.begReady(), false, '敵の番');
  t.combat.bound = {}; assert.equal(t.begReady(), true, '拘束の最中は、敵の番でもよい');
  t.s.girl = null; assert.equal(t.begReady(), false, '相手がいない');
  press('KeyB'); t.begBtn.fire('click');
  assert.equal(document.body.children.length, 0, 'できないときは、キーでもボタンでも開かない');
}

// 3. 画面：キーで開く → 数字で選ぶ → 答え → つづける
for (const refuse of [false, true]) {
  const t = setup();
  t.s.refuse = refuse;
  const keys0 = win.on.keydown.length;
  press('KeyB', { repeat: true });
  assert.equal(document.body.children.length, 0, '押しっぱなしでは開かない');
  press('KeyB');
  assert.equal(document.body.children.length, 1);
  assert.deepEqual([...t.s.reasons], ['beg'], '時間を止める');
  t.openBegView(); t.begBtn.fire('click');
  assert.equal(document.body.children.length, 1, '二重に開かない');
  const root = document.body.children[0];
  assert.ok(root.textContent.includes('ひとつめ') && root.textContent.includes('ふたつめ') && root.textContent.includes('おねだりしない（0）'));
  press('Digit9');
  assert.ok(root.textContent.includes('ふたつめ'), '無い番号は、何も起きない');
  press('Digit2');
  assert.equal(t.s.did.length, 0, '選んでも、答えを見るまでは始まらない');
  assert.ok(!root.textContent.includes('おねだりしない'), '選択肢は消える');
  press('Enter');
  assert.equal(t.s.did.length, 0, '答えが出る前の Enter では、進まない');
  pass(1100);
  assert.ok(root.textContent.includes(refuse ? 'だーめ♡' : 'いいよ♡') && (!refuse || root.textContent.includes('まだ、だめ')), root.textContent);
  press('Enter');
  assert.deepEqual(t.s.did, [[t.girl, { way: 'ふたつめ', desc: 'b', refused: refuse, shown: true }]]);
  assert.equal(document.body.children.length, 0);
  assert.equal(t.s.reasons.size, 0, '時間が動きだす');
  assert.equal(win.on.keydown.length, keys0, 'キーの登録が残らない');
  pass(9999);
  assert.equal(t.s.did.length, 1, '放っておいたときのタイマーで、2 回始まらない');
  assert.deepEqual(t.s.se, ['begPlead', refuse ? 'smugBuzz' : 'heartPop']);
  assert.equal(t.begReady(), true, 'また開ける');
}

// 4. やめる（0・Esc・ボタン）と、放っておいたとき
for (const how of ['Digit0', 'Escape', 'button']) {
  const t = setup();
  t.begBtn.fire('click');
  const root = document.body.children[0];
  if (how === 'button') root.all().find((e) => e.tag === 'button' && e.textContent.startsWith('おねだりしない')).fire('click'); else press(how);
  assert.deepEqual([t.s.did.length, document.body.children.length, t.s.reasons.size], [0, 0, 0], how);
}
{
  const t = setup();
  t.openBegView();
  document.body.children[0].all().find((e) => e.tag === 'button' && e.textContent.includes('ひとつめ')).fire('click');
  pass(4200);
  assert.equal(t.s.did.length, 1, '放っておいても、つづく');
  assert.equal(document.body.children.length, 0);
}
// 5. 選べるものが無いときは、開かない（時間も止めない）
{
  const t = setup();
  t.s.opts = [];
  t.openBegView();
  assert.deepEqual([document.body.children.length, t.s.reasons.size], [0, 0]);
}
console.log('beg tools: ok');
