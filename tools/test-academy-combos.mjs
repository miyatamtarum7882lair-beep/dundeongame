// File: tools/test-academy-combos.mjs
// 2026-12-20：サキュバス学園の組み合わせ（data/academyCombos.js・docs/academy/combos.md）と、ふたりはさみ（効果 pinch。battle/combatGirlCombo.js・ui/duoPinchFx.js）
//   ・学園の子は、みんな、どれかの組に入っている。いじめっ子は、どの組にも入らない。学園の組は、学園（ボスの組は、ボス戦）でだけ組む
//   ・ふたりはさみ：左右は、胸・お尻・足・手。口の子は、管の先。毎ターン、濃くなる（最後は多い）。レベルも雫も取らない
//   ・かならず、ほどける：ターンが尽きる・離れる・倒す
//   ・学園の子が、管・オーブを押さえているあいだは、はさめない。はさんでいるあいだは、学園の子も、押さえられない
//   ・演出：どの局面でも描ける。はさんでいるあいだ、管を小さくする（pinching）。終わったら、消える
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_COMBOS, COMBO_BY_ID2 } from '../src/data/girlCombos.js';
import { ACADEMY_COMBOS, ACADEMY_PINCH_COMBOS } from '../src/data/academyCombos.js';
import { COMBO_HOMES, comboFormsIn } from '../src/data/comboHome.js';
import { STAGE_GUESTS } from '../src/data/stageGuests.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { stageRoster } from '../src/data/stages.js';
import { COMBO_SHOWS } from '../src/battle/comboShows.js';
import { COMBO_STYLES } from '../src/battle/comboStyles.js';
import { orbHeld } from '../src/battle/girls/academy/common.js';
import { DuoPinchFx } from '../src/ui/duoPinchFx.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'academy';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  assert.ok(s, '開けた所がある');
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  const evs = [];
  exp.combat.on('duoPinch', (ev) => evs.push(ev));
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun, evs };
}
/** その組を出して、ふたりはさみを始める（技そのものは通さず、効果だけ） */
function pinchOf(t, id) {
  const E = COMBO_BY_ID2[id];
  const us = E.members.map((m, i) => t.exp.spawnEnemy(m, t.hero.tx + [1, -1, 0][i], t.hero.ty + [0, 0, 1][i], 20));
  assert.ok(us.every(Boolean), `${id}：みんな出た`);
  const combo = t.c.comboOf(us[0], us[1], us[2] ? { entry: E, unit: us[2] } : null);
  assert.equal(t.c.comboEntry(combo)?.id, id, `${id}：組として選ばれる`);
  const f = E.fx.find((x) => x.do === 'pinch');
  return { E, us, combo, f, ok: t.c.duoPinchStart(combo, f) };
}

// ---- データ ----
{
  assert.equal(ACADEMY_COMBOS.length, 23, '学園の組 23（学園どうし 15・ゲストと 6・生徒会長と 2）');
  const roster = stageRoster('academy');
  for (const id of roster) assert.ok(ACADEMY_COMBOS.some((c) => c.members.includes(id)), `学園の ${id} は、組がある`);
  const boss = Object.values(ENEMIES_BY_ID).find((e) => e.stage === 7 && e.boss).id;
  assert.ok(ACADEMY_COMBOS.some((c) => c.members.includes(boss)), '生徒会長の組がある');
  assert.ok(!GIRL_COMBOS.some((c) => c.members.includes('bully')), 'いじめっ子は、組に入らない');
  const guests = STAGE_GUESTS.academy.girls;
  for (const c of ACADEMY_COMBOS) {
    const hasBoss = c.members.includes(boss);
    assert.deepEqual(COMBO_HOMES[c.id], [hasBoss ? 'boss' : 'academy'], `${c.id}：そろう所`);
    assert.equal(comboFormsIn(COMBO_BY_ID2[c.id], 'academy'), true, `${c.id}：学園で組める`);
    assert.equal(comboFormsIn(COMBO_BY_ID2[c.id], 'district'), hasBoss, `${c.id}：ほかのステージでは組まない（ボスの組だけ、どこでも）`);
    for (const m of c.members) assert.ok(roster.has(m) || m === boss || guests.includes(m), `${c.id}：${m} は、学園の子かゲスト`);
    assert.equal(Boolean(c.guest), c.members.some((m) => guests.includes(m)), `${c.id}：ゲストの印`);
    const S = COMBO_SHOWS[c.show];
    assert.ok(S?.start && S.hit && S.finish && COMBO_STYLES[S.style], `${c.id}：固有の演出と動きの型`);
  }
  assert.deepEqual([...STAGE_GUESTS.academy.combos].sort(), ACADEMY_COMBOS.filter((c) => c.guest).map((c) => c.id).sort(), 'ゲストとの組の表');
  assert.ok(ACADEMY_PINCH_COMBOS.length >= 12, `ふたりはさみの組が 12 以上（${ACADEMY_PINCH_COMBOS.length}）`);
}

// ---- 置き方：左右は、胸・お尻・足・手。口は、管の先 ----
for (const id of ACADEMY_PINCH_COMBOS) {
  const t = setup();
  const { E, ok } = pinchOf(t, id);
  assert.equal(ok, true, `${id}：はさめた`);
  const dp = t.exp.duoPinch;
  for (const s of [dp.left, dp.right]) assert.ok(['bust', 'hip', 'foot', 'hand'].includes(s.part), `${id}：左右は、胸・お尻・足・手（${s.part}）`);
  if (dp.tip) assert.ok(['mouth', 'foot', 'hip'].includes(dp.tip.part), `${id}：管の先は、口・足・お尻（${dp.tip.part}）`);
  assert.ok(dp.owners.length >= 2, `${id}：2 人以上で、はさむ`);
  assert.equal(t.evs[0]?.phase, 'on', `${id}：演出へ`);
  assert.equal(t.evs[0].name, E.name);
}
{
  const t = setup();
  pinchOf(t, 'bustHipPress');
  assert.deepEqual([t.exp.duoPinch.left.part, t.exp.duoPinch.right.part, t.exp.duoPinch.tip], ['bust', 'hip', null], '実験台と診察台：左が胸・右がお尻');
  const t2 = setup();
  pinchOf(t2, 'dressCheck');
  assert.deepEqual([t2.exp.duoPinch.left.id, t2.exp.duoPinch.right.id, t2.exp.duoPinch.tip.id], ['stockingHonor', 'stockingHonor', 'prefect'], '服装検査：優等生が両足ではさみ、風紀委員長が先をくわえる');
  const t3 = setup();
  pinchOf(t3, 'facultyMeeting');
  assert.deepEqual([t3.exp.duoPinch.left.id, t3.exp.duoPinch.right.id, t3.exp.duoPinch.tip.id], ['thighSensei', 'hipDropNurse', 'brushSensei'], '三者面談：太もも・お尻・口');
  const t4 = setup();
  pinchOf(t4, 'councilAudit');
  assert.deepEqual([t4.exp.duoPinch.left.id, t4.exp.duoPinch.right.id, t4.exp.duoPinch.tip.id], ['bustPresident', 'heartbeatLibrarian', 'stockingHonor'], '監査：胸と胸・上から足');
}

// ---- 毎ターン、濃くなる（最後は多い）。レベルも雫も取らない。ターンが尽きると、ほどける ----
{
  const t = setup();
  const { f } = pinchOf(t, 'bustHipPress');
  const lv0 = t.run.hero.level;
  const spills0 = (t.exp.spills ?? t.exp.map.spills ?? []).length;
  const gains = [];
  for (let i = 0; i < f.turns; i++) {
    const d0 = t.run.expDensity ?? 0;
    assert.ok(t.exp.duoPinch, `${i + 1} ターン目：まだ、はさんでいる`);
    t.c.duoPinchTurn();
    gains.push((t.run.expDensity ?? 0) - d0);
  }
  assert.ok(gains.every((g) => g > 0), `毎ターン、濃くなる（${gains.map((g) => g.toFixed(1)).join('・')}）`);
  assert.ok(gains.at(-1) > gains[0] * 1.3, '最後のターンは、多い');
  assert.equal(t.run.hero.level, lv0, 'レベルは取られない');
  assert.equal((t.exp.spills ?? t.exp.map.spills ?? []).length, spills0, '雫は、こぼれない');
  assert.equal(t.exp.duoPinch, null, 'ターンが尽きたら、ほどける');
  assert.deepEqual(t.evs.map((e) => e.phase), ['on', ...Array(f.turns).fill('rub'), 'off'], '演出：on → rub × ターン → off');
  assert.equal(t.evs.at(-2).last, true);
  assert.equal(t.evs.at(-1).why, 'done');
  t.c.duoPinchTurn();   // もう無い：何も起きない
  assert.equal(t.evs.length, f.turns + 2);
}

// ---- 離れる・倒すと、ほどける ----
{
  const t = setup();
  const { us } = pinchOf(t, 'cafeWelcome');
  t.c.duoPinchTurn();
  assert.ok(t.exp.duoPinch, 'そばにいるあいだは、続く');
  us[1].moveTo(t.hero.tx - 4, t.hero.ty);
  const d0 = t.run.expDensity;
  t.c.duoPinchTurn();
  assert.equal(t.exp.duoPinch, null, '片方が 2 マスより離れたら、ほどける');
  assert.equal(t.run.expDensity, d0, 'ほどけたターンは、濃くならない');
  assert.equal(t.evs.at(-1).why, 'away');
}
{
  const t = setup();
  const { us } = pinchOf(t, 'cafeWelcome');
  us[0].hp = 0;
  t.exp.units = t.exp.units.filter((u) => u !== us[0]);
  t.c.duoPinchTurn();
  assert.equal(t.exp.duoPinch, null, '片方を倒したら、ほどける');
  assert.equal(t.evs.at(-1).phase, 'off');
}
{
  // 3 人組：管の先の子が離れても、左右の 2 人がいれば続く
  const t = setup();
  const { us } = pinchOf(t, 'facultyMeeting');
  us[2].moveTo(t.hero.tx, t.hero.ty + 4);
  t.c.duoPinchTurn();
  assert.ok(t.exp.duoPinch, '2 人いれば、続く');
}

// ---- 1 本の管を、2 組が同時にはさまない。学園の子のしくみとも、ゆずり合う ----
{
  const t = setup();
  pinchOf(t, 'bustHipPress');
  assert.equal(orbHeld(t.c, 'level'), true, 'はさんでいるあいだ、学園の子は、オーブ・管を押さえられない');
  assert.equal(orbHeld(t.c, 'web'), true);
  assert.equal(orbHeld(t.c, 'level', 'duoPinch'), false);
  const again = pinchOf(t, 'cafeWelcome');
  assert.equal(again.ok, false, 'はさんでいるあいだ、ほかの組は、はさめない');
  assert.equal(t.exp.duoPinch.id, 'bustHipPress');
}
{
  const t = setup();
  t.c.acaStates = { ...(t.c.acaStates ?? {}), bustPress: { active: true } };
  assert.equal(pinchOf(t, 'cafeWelcome').ok, false, '学園の子が管をはさんでいるあいだは、はさめない');
  assert.equal(t.exp.duoPinch ?? null, null);
}

// ---- 技を通しで：組み合わせ技のあと、はさまれている ----
{
  const t = setup();
  const E = COMBO_BY_ID2.thighGate;
  const us = E.members.map((m, i) => t.exp.spawnEnemy(m, t.hero.tx + [1, -1][i], t.hero.ty, 20));
  t.c.comboAttack(us[0], us[1], {});
  assert.equal(t.exp.duoPinch?.id, 'thighGate', '技の決めで、はさむ');
  assert.equal(t.exp.duoPinch.mode, 'sync');
}

// ---- 演出（ui/duoPinchFx.js） ----
{
  const fakeG = () => new Proxy({}, {
    get: (o, k) => (k === 'measureText' ? () => ({ width: 10 }) : /Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : (k in o ? o[k] : () => {})),
    set: (o, k, v) => { o[k] = v; return true; }
  });
  const A = { tube: { x: 109, y: 380, w: 26, h: 82 }, labelLeft: 147, labelY: 300 };
  const slot = (id, part) => ({ id, part, color: '#ff6fb5' });
  const LAYOUTS = [
    [slot('pressChemist', 'bust'), slot('hipDropNurse', 'hip'), null],
    [slot('thighSensei', 'foot'), slot('thighClampAdventurer', 'foot'), null],
    [slot('fanserviceIdol', 'hand'), slot('nigiIdol', 'hand'), null],
    [slot('stockingHonor', 'foot'), slot('stockingHonor', 'foot'), slot('prefect', 'mouth')],
    [slot('bustPresident', 'bust'), slot('heartbeatLibrarian', 'bust'), slot('stockingHonor', 'foot')],
    [slot('thighSensei', 'foot'), slot('hipDropNurse', 'hip'), slot('hipSwayDancer', 'hip')]
  ];
  for (const [left, right, tip] of LAYOUTS) for (const mode of ['alt', 'sync']) {
    const fx = new DuoPinchFx({});
    const g = fakeG();
    assert.equal(fx.active(), false);
    assert.equal(fx.pinching(), false);
    fx.draw(g, A);
    fx.event({ phase: 'on', name: 'ためし', left, right, tip, turns: 3, mode });
    assert.equal(fx.pinching(), true, 'はさんでいるあいだ、管を小さくする');
    assert.equal(fx.labelOn(), true);
    for (let n = 1; n <= 3; n++) {
      for (let i = 0; i < 30; i++) { fx.update(1 / 30); fx.draw(g, A); for (const s of [-1, 0, 1]) assert.ok(fx.press(s) >= 0 && fx.press(s) <= 1, '押しこみは 0〜1'); }
      fx.event({ phase: 'rub', n, left: 3 - n, gain: 6, last: n === 3 });
      assert.ok(fx.bits.length > 0, 'こするたびに、ハートが、管をのぼる');
      assert.ok(fx.bits.list.every((b) => b.vy < 0), 'ハートは、上へ');
    }
    fx.event({ phase: 'off', why: 'done' });
    assert.equal(fx.pinching(), false, 'ほどけたら、管は戻る');
    for (let i = 0; i < 120; i++) { fx.update(1 / 30); fx.draw(g, A); }
    assert.equal(fx.active(), false, 'しばらくして、消える');
  }
  // かわりばんこ：左が押しこむとき、右はゆるむ。そろえて：ほぼ同じ
  const alt = new DuoPinchFx({});
  alt.event({ phase: 'on', name: 'x', left: LAYOUTS[0][0], right: LAYOUTS[0][1], turns: 3, mode: 'alt' });
  const syn = new DuoPinchFx({});
  syn.event({ phase: 'on', name: 'x', left: LAYOUTS[0][0], right: LAYOUTS[0][1], turns: 3, mode: 'sync' });
  let dAlt = 0, dSyn = 0;
  for (let i = 0; i < 60; i++) { alt.update(1 / 30); syn.update(1 / 30); dAlt += Math.abs(alt.press(-1) - alt.press(1)); dSyn += Math.abs(syn.press(-1) - syn.press(1)); }
  assert.ok(dAlt > dSyn * 2, `かわりばんこは、左右がずれる（${dAlt.toFixed(1)}・${dSyn.toFixed(1)}）`);
  // clear
  alt.event({ clear: true });
  assert.equal(alt.active(), false);
}

console.log('academy combos: ok');
