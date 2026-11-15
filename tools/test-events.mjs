// イベント（data/events.js・battle/combatEvents.js）と、目覚めた力（data/awakenings.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { EVENTS, EVENT_IDS } from '../src/data/events.js';
import { AWAKENINGS } from '../src/data/awakenings.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { RELICS } from '../src/data/relics.js';
import { WEAPON_ITEMS } from '../src/data/equipment.js';

// ---- 名簿：イベントはどれも、同じ id の力を目覚めさせる ----
for (const id of EVENT_IDS) {
  const ev = EVENTS[id];
  assert.ok(ENEMIES_BY_ID[ev.enemy], `${id}: 敵`);
  assert.equal(AWAKENINGS[id]?.enemy, ev.enemy, `${id}: 目覚める力`);
  assert.equal(ev.steps.length, ev.goal, `${id}: ひとこと`);
  assert.ok(ev.how.length > 5);
}
for (const [id, a] of Object.entries(AWAKENINGS)) assert.ok(ENEMIES_BY_ID[a.enemy] && a.name && a.desc, id);
for (const id of B.fence.thieves) assert.ok(AWAKENINGS[`fence_${id}`], `闇取引の力 ${id}`);
assert.ok(SE_TABLE.awakenUnlock && SE_TABLE.eventProgress, '特別な音');

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(3);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.map.isWalkable = () => true;
  exp.walk = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.hazards = [];
  exp.combat.on('later', ({ fn }) => fn());
  const logs = [];
  const se = [];
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  exp.combat.on('se', (x) => se.push(x.id));
  return { save, exp, c: exp.combat, hero: exp.hero, logs, se, p: save.persistent, run: save.currentRun };
}
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const put = (t, sp, dx, dy) => {
  t.exp.noTwin = true;
  try { return t.exp.spawnEnemy(sp, t.hero.tx + dx, t.hero.ty + dy, 10); } finally { t.exp.noTwin = false; }
};
const stepOn = (t, h) => { t.hero.moveTo(h.x, h.y); t.c.eventsHeroMoved(); };

// ---- 進む → 知らせる → 達成で目覚める（特別な音）。進め方はステータス画面に出る ----
{
  const t = setup();
  for (let i = 0; i < EVENTS.apprenticeDebut.goal; i++) t.c.eventAdvance('apprenticeDebut');
  assert.ok(t.logs.some((l) => l.kind === 'w10' && l.p.text.includes('イベント「見習いサキュバスの初仕事」が進んだ（1 / 3）')));
  assert.ok(t.se.includes('eventProgress'));
  assert.ok(t.p.events.apprenticeDebut.done && t.p.awakened.apprenticeDebut, '達成：力が目覚める');
  assert.ok(t.se.includes('awakenUnlock'));
  assert.equal(t.c.eventAdvance('apprenticeDebut'), false, '達成したら、もう進まない');
  // 一人前のサキュバス：失敗しない・技が強い
  const e = put(t, 'bedroomDevil', 1, 0);
  assert.equal(t.c.awakenPowerMul(e), B.awaken.apprenticeMul);
  // 目覚めた子を倒すと、雪辱ポイントが多め
  const rp0 = t.p.rp ?? 0;
  t.c.killEnemy(e, 0);
  assert.equal((t.p.rp ?? 0) - rp0, B.awaken.rpKill, '倒すと雪辱ポイント');
  // 誘惑をはねのけても
  const e2 = put(t, 'bedroomDevil', 1, 0);
  const rp1 = t.p.rp;
  t.c.awakenResisted(e2);
  assert.equal(t.p.rp - rp1, B.awaken.rpResist);
}

// ---- 見習いサキュバス：HP を 0 にすると、選択肢（見逃す・とどめをさす）。階を降りても進まない ----
{
  const t = setup();
  const offers = [];
  t.c.on('eventChoice', (spec) => offers.push(spec));
  const d = put(t, 'bedroomDevil', 1, 0);
  const exp0 = t.c.hs.exp;
  d.hp = 0;
  t.c.killEnemy(d, 0);
  assert.equal(offers.length, 1, '選択肢が出る');
  assert.deepEqual(offers[0].options.map((o) => o.id), ['spare', 'finish']);
  assert.ok(t.exp.units.includes(d) && d.hp > 0, '選ぶまでは倒れない');
  t.c.resolveEventChoice('spare');
  assert.equal(t.p.events.apprenticeDebut.n, 1, '見逃した：イベントが進む');
  assert.ok(!t.exp.units.includes(d), '飛んでいった');
  assert.equal(t.c.hs.exp, exp0, '経験値は手に入らない');
  // とどめをさす：ふつうに倒れる
  const d2 = put(t, 'bedroomDevil', 1, 0);
  d2.hp = 0;
  t.c.killEnemy(d2, 0);
  t.c.resolveEventChoice('finish');
  assert.ok(!t.exp.units.includes(d2) && t.c.hs.exp > exp0, 'とどめ：経験値');
  assert.equal(t.p.events.apprenticeDebut.n, 1);
  // 画面が無いとき（自動プレイ）は、とどめをさす
  const t2 = setup();
  const d3 = put(t2, 'bedroomDevil', 1, 0);
  d3.hp = 0;
  t2.c.killEnemy(d3, 0);
  assert.ok(!t2.exp.units.includes(d3));
  assert.equal(t2.p.events?.apprenticeDebut?.n ?? 0, 0);
  // 階を降りても、見習いは進まない
  const d4 = put(t2, 'bedroomDevil', 3, 0);
  d4.everSeen = true;
  t2.c.eventsFloorLeave(t2.exp.units.slice());
  assert.equal(t2.p.events?.apprenticeDebut?.n ?? 0, 0);
}
// ---- 気まぐれ猫：叩かずに階を降りる（叩いた猫は数えない） ----
{
  const t = setup();
  const cat = put(t, 'whimCat', -3, 0);
  t.c.eventsTurn();
  assert.ok(t.p.events.catAttach.seen, '見つけた');
  t.c.eventsFloorLeave(t.exp.units.slice());
  assert.equal(t.p.events.catAttach.n, 1);
  cat.hitByHero = true;
  t.c.eventsFloorLeave(t.exp.units.slice());
  assert.equal(t.p.events.catAttach.n, 1, '叩いた猫は、なつかない');
}

// ---- 裏カジノ：賭けに負けると進む。仕組まれた賭け：期限が短く、負けが重い ----
{
  const t = setup();
  const e = put(t, 'casinoBunny', 3, 0);
  e.wager = { until: t.exp.turnCount };
  t.c.w10Turn();
  assert.equal(t.p.events.casinoBet.n, 1);
  t.p.awakened = { casinoBet: true };
  assert.equal(t.c.awakenSetup(e, { kind: 'wager', turns: 5 }).turns, 5 - B.awaken.casinoTurns);
}
// ---- 補習：間違えると進む。居残り補習：檻が長い ----
{
  const t = setup();
  const e = put(t, 'fallenTutor', 2, 0);
  t.c.w10Quiz = { owner: e.id };
  t.c.w10EndQuiz(false);
  assert.equal(t.p.events.tutorDetention.n, 1);
  t.c.w10Quiz = { owner: e.id };
  t.c.w10EndQuiz(true);
  assert.equal(t.p.events.tutorDetention.n, 1, '正解なら進まない');
}
// ---- 写し身の双子：入れ替わりの跡の上の子（写し身）を叩くと進む。写し身の極み：跡が残らず、技が強い ----
{
  const t = setup();
  const a = put(t, 'peachHorn', 1, 0);
  const b = put(t, 'violetHorn', 3, 0);
  a.twinId = b.id; b.twinId = a.id;
  if (t.c.twinOf(a) !== b) { a.twin = b; b.twin = a; }
  assert.equal(t.c.twinOf(a), b, '双子');
  t.c.swapTwins(a);
  const mark = t.exp.hazards.find((h) => h.label === '入れ替わりの跡');
  assert.ok(mark && mark.x === b.tx && mark.y === b.ty, '写し身（すみれ）は跡の上');
  t.c.onEnemyDamaged(b, 5);
  assert.equal(t.p.events.mirrorTwins.n, 1, '写し身を叩いた');
  t.c.onEnemyDamaged(b, 5);
  assert.equal(t.p.events.mirrorTwins.n, 1, '1 つの跡で 1 回');
  t.p.awakened = { mirrorTwins: true };
  t.exp.hazards = [];
  t.c.swapTwins(a);
  assert.ok(!t.exp.hazards.some((h) => h.label === '入れ替わりの跡'), '跡が残らない');
  assert.equal(t.c.awakenPowerMul(b), B.awaken.mirrorMul, 'すみれも強い');
}
// ---- 味見の双子：印が最大になると進む（1 つの階で 1 回）。おかわり自由：上限 +3 ----
{
  const t = setup();
  const ao = put(t, 'tasteAo', 1, 0);
  t.c.w10AddTaste(B.wave10.taste.max, ao);
  t.c.w10AddTaste(1, ao);
  assert.equal(t.p.events.tasteTwins.n, 1);
  t.p.awakened = { tasteTwins: true };
  t.c.w10AddTaste(99, ao);
  assert.equal(t.c.w10Run().taste, B.wave10.taste.max + B.awaken.tasteMaxAdd);
}
// ---- 秘伝書：スキルを選べる・魔性のチャイナ娘が来る。秘伝の点穴 ----
{
  const t = setup();
  const offers = [];
  t.c.on('runSkillOffer', (o) => offers.push(o));
  const h = { kind: 'eventSpot', ev: 'chinaScroll', x: t.hero.tx + 2, y: t.hero.ty, turns: 999 };
  t.exp.hazards.push(h);
  stepOn(t, h);
  assert.equal(offers.length, 1, 'スキルを選べる');
  const g = t.exp.units.find((u) => u.speciesId === 'demonicChinaGirl');
  assert.ok(g);
  assert.equal(t.p.events.chinaScroll.n, 1);
  t.p.awakened = { chinaScroll: true };
  t.c.eventsAfterHit({ e: g });
  assert.ok(t.c.pointSeal && t.c.pointSeal.until > t.exp.turnCount, '点穴');
}
// ---- 検問：呪いの装飾品が見つかると押収（外れる）・婦警に捕まりに来られる。無ければ通れる ----
{
  const t = setup();
  const g0 = t.run.gold ?? 0;
  const h = { kind: 'eventSpot', ev: 'policeCheck', x: t.hero.tx + 2, y: t.hero.ty, turns: 999 };
  t.exp.hazards.push(h);
  stepOn(t, h);
  assert.ok((t.run.gold ?? 0) > g0, '問題なし：お金');
  assert.equal(t.p.events?.policeCheck?.n ?? 0, 0);
  t.run.relics = [{ id: 'cravingBlade' }];
  const h2 = { kind: 'eventSpot', ev: 'policeCheck', x: t.hero.tx + 1, y: t.hero.ty, turns: 999 };
  t.exp.hazards.push(h2);
  stepOn(t, h2);
  assert.equal(t.run.relics.length, 0, '呪いの装飾品が押収された');
  const p = t.exp.units.find((u) => u.speciesId === 'teisatu');
  assert.ok(p && p.pendingSkill?.category === 'bind', '捕まえに来る');
  assert.equal(t.p.events.policeCheck.n, 1);
  // 押収（目覚めた力）
  t.p.awakened = { policeCheck: true };
  t.run.relics = [{ id: Object.keys(RELICS).find((id) => !RELICS[id].cursed) }];
  t.run.fencedGear = [];
  withRandom(0, () => t.c.eventsAfterHit({ e: p }));
  assert.equal(t.run.relics.length, 0);
  assert.equal(t.run.fencedGear[0].kind, 'relic', '買い戻しへ');
}

// ---- 寝室：全回復・添い寝メイド・眠気 ----
{
  const t = setup();
  t.c.hs.mp = 1;
  const h = { kind: 'eventSpot', ev: 'napRoom', x: t.hero.tx + 2, y: t.hero.ty, turns: 999 };
  t.exp.hazards.push(h);
  stepOn(t, h);
  assert.equal(t.c.hs.mp, t.c.hs.maxMp, '全回復');
  assert.ok(t.exp.units.some((u) => u.speciesId === 'nappingMaid'), '添い寝メイドが来る');
  assert.equal(t.p.events.napRoom.n, 1);
  assert.ok(!t.exp.hazards.includes(h), '一度きり');
}

// ---- 隠し金庫：盗品が戻る・盗賊お姉さんが帰ってくる ----
{
  const t = setup();
  t.run.fencedGear = [{ kind: 'weapon', item: { ...WEAPON_ITEMS.roseRapier, id: 'roseRapier', kind: 'weapon' }, raceId: 'thiefGirl' }];
  t.p.stolenItems = [{ id: 'manaVial', raceId: 'thiefGirl' }];
  const v0 = t.p.consumables.manaVial ?? 0;
  const h = { kind: 'eventSpot', ev: 'thiefVault', x: t.hero.tx + 2, y: t.hero.ty, turns: 999 };
  t.exp.hazards.push(h);
  stepOn(t, h);
  assert.equal(t.run.hero.weaponItem?.name, WEAPON_ITEMS.roseRapier.name, '武器が戻る');
  assert.equal(t.p.consumables.manaVial, v0 + 1, 'アイテムが戻る');
  assert.equal(t.run.fencedGear.length + t.p.stolenItems.length, 0);
  assert.ok(t.exp.units.some((u) => u.speciesId === 'mercenary'), '盗賊お姉さんが帰ってくる');
  assert.equal(t.p.events.thiefVault.n, 1);
  // 金庫番の執念：HP ×1.6
  const plain = put(t, 'mercenary', -3, 0).maxHp;
  t.p.awakened = { thiefVault: true };
  const m = put(t, 'mercenary', -3, 2);
  assert.ok(Math.abs(m.maxHp - Math.round(plain * B.awaken.vaultHp)) <= 2, `金庫番の執念 ${plain} → ${m.maxHp}`);
}

// ---- 狐の社：凶・大凶でイベントが進む。大吉は良いことだけ ----
{
  const t = setup();
  const lot = (v) => withRandom(v, () => { const h = { kind: 'eventSpot', ev: 'foxOmikuji', x: t.hero.tx + 1, y: t.hero.ty, turns: 999 }; return t.c.eventOmikuji(h); });
  assert.equal(lot(0), 'daikichi');
  assert.equal(t.p.events?.foxOmikuji?.n ?? 0, 0);
  assert.equal(lot(0.99), 'daikyou');
  assert.equal(t.p.events.foxOmikuji.n, 1);
  assert.ok(t.exp.units.some((u) => u.speciesId === 'foxMiko'));
}

// ---- 行商ちゃん？：格安で買うと、呪いの装飾品をつかまされ、狐の巫女さまが現れる ----
{
  const t = setup();
  const npc = t.exp.spawn({ kind: 'npc', speciesId: 'merchant', name: '行商ちゃん？', spriteId: 'gyousyoumaid', color: '#ffd36b' }, t.hero.tx + 2, t.hero.ty);
  npc.fakeMerchant = true;
  const offers = t.c.fakeMerchantOffers(npc);
  assert.equal(offers.length, B.events.fakeMerchant.offers);
  assert.ok(offers.every((o) => !RELICS[o.id].cursed), '見た目は、呪いの無い品');
  t.run.gold = 0;
  assert.equal(t.c.fakeMerchantBuy(npc, 0).ok, false, 'お金が足りない');
  t.run.gold = 100;
  assert.ok(t.c.fakeMerchantBuy(npc, 0).ok);
  assert.ok([...(t.run.relics ?? []), ...(t.run.relicBag ?? [])].some((r) => RELICS[r.id].cursed), '呪いの装飾品');
  assert.ok(!t.exp.units.includes(npc) && t.exp.units.some((u) => u.speciesId === 'foxMiko'), '正体を現す');
  assert.equal(t.p.events.fakeMerchant.n, 1);
  // 化け狐の変化：かわす
  t.p.awakened = { fakeMerchant: true };
  const fox = t.exp.units.find((u) => u.speciesId === 'foxMiko');
  assert.ok(withRandom(0, () => t.c.awakenDodges(fox)));
}

// ---- 採用面接の階：メイドに捕まると進む（1 つの階で 1 回） ----
{
  const t = setup();
  t.exp.eventFloor = { interview: true, interviewCaught: false };
  const maid = put(t, 'blondeMaid', 1, 0);
  t.c.eventsOnBound(maid);
  t.c.eventsOnBound(maid);
  assert.equal(t.p.events.maidInterview.n, 1);
  // 完璧な采配：指揮が長く、強い
  t.p.awakened = { maidInterview: true };
  const boss = put(t, 'headMaid', 3, 0);
  const s = t.c.awakenSetup(boss, { kind: 'command', turns: 4, mul: 1.2 });
  assert.equal(s.turns, 4 + B.awaken.commandTurns);
  assert.equal(s.mul, B.awaken.commandMul);
}

// ---- 階の始め：イベントの場所が置かれる（たくさん試す） ----
{
  const seen = new Set();
  for (let i = 0; i < 320; i++) {   // 場所の種類が増えたので、多めに
    const save = createDefaultSave();
    save.currentRun.floor = 3;
    if (i % 2) save.persistent.stolenItems = [{ id: 'manaVial', raceId: 'thiefGirl' }];
    const exp = new Exploration(B, save);
    exp.startFloor(3);
    for (const h of exp.hazards ?? []) if (h.kind === 'eventSpot') seen.add(h.ev);
    if (exp.units.some((u) => u.fakeMerchant)) seen.add('fakeMerchant');
    if (exp.eventFloor?.interview) seen.add('maidInterview');
  }
  for (const id of Object.keys(B.events.weights)) assert.ok(seen.has(id), `場所が出る：${id}`);
}
// ---- 懺悔室：選択肢（懺悔する・立ち去る）。懺悔すると永続デバフが浅くなり、堕ち度が上がる ----
{
  const t = setup();
  const offers = [];
  t.c.on('eventChoice', (spec) => offers.push(spec));
  t.p.debuffs.fallHabit = { ...(t.p.debuffs.fallHabit ?? {}), stage: 2 };
  const fall0 = t.p.runFall ?? 0;
  const h = { kind: 'eventSpot', ev: 'confession', x: t.hero.tx + 2, y: t.hero.ty, turns: 999 };
  t.exp.hazards.push(h);
  stepOn(t, h);
  assert.equal(offers.length, 1);
  t.c.resolveEventChoice('leave');
  assert.equal(t.p.events.confession.n, 0, '立ち去る：何も起きない');
  t.c.eventConfessionOffer(h);
  t.c.resolveEventChoice('confess');
  assert.equal(t.p.events.confession.n, 1);
  assert.equal(t.p.runFall, fall0 + 1, '堕ち度が上がる');
  assert.ok(t.exp.units.some((u) => u.speciesId === 'darkSister'));
  t.p.awakened = { confession: true };
  const s0 = t.exp.units.find((u) => u.speciesId === 'darkSister');
  assert.equal(t.c.awakenPowerMul(s0), B.awaken.sisterMul);
}
// ---- 調合台：飲むとイベントが進む。悪い薬は魅了・魔女。惚れ薬の調合 ----
{
  const t = setup();
  t.c.on('eventChoice', () => {});   // 画面があるつもり（すぐには選ばない）
  const h = { kind: 'eventSpot', ev: 'witchPotion', x: t.hero.tx + 2, y: t.hero.ty, turns: 999 };
  t.c.eventPotionOffer(h);
  assert.equal(t.c.resolveEventChoice('leave'), 'leave');
  assert.equal(t.p.events?.witchPotion?.n ?? 0, 0);
  t.c.eventPotionOffer(h);
  withRandom(0.99, () => t.c.resolveEventChoice('drink'));
  assert.equal(t.p.events.witchPotion.n, 1);
  assert.ok(t.c.conditions.has('charmed') && t.exp.units.some((u) => u.speciesId === 'majo'), '悪い薬');
  t.c.conditions.consume('charmed');
  t.p.awakened = { witchPotion: true };
  const m = t.exp.units.find((u) => u.speciesId === 'majo');
  withRandom(0, () => t.c.eventsAfterHit({ e: m }));
  assert.ok(t.c.conditions.has('charmed'), '惚れ薬');
}
// ---- 内緒話：双子に左右から挟まれて 3 ターン（1 つの階で 1 回）。囁きの重奏 ----
{
  const t = setup();
  t.exp.eventFloor = {};
  const a = put(t, 'whisperTwins', 1, 0);
  const b = put(t, 'whisperTwins', -1, 0);
  a.twinId = b.id; b.twinId = a.id;
  assert.ok(t.c.stereoReady(a), '左右から挟んでいる');
  for (let i = 0; i < B.events.whisperTurns + 3; i++) t.c.eventsTurn();
  assert.equal(t.p.events.whisperSecret.n, 1);
  t.p.awakened = { whisperSecret: true };
  assert.equal(t.c.awakenPowerMul(a), B.awaken.whisperMul);
  b.moveTo(t.hero.tx + 1, t.hero.ty + 1);
  assert.equal(t.c.awakenPowerMul(a), 1, '挟んでいなければ、ふつう');
}
// ---- ダブルご奉仕：二人同時に拘束される（1 つの階で 1 回）。ご奉仕の連携 ----
{
  const t = setup();
  t.exp.eventFloor = {};
  const a = put(t, 'blondeMaid', 1, 0);
  const b = put(t, 'sweetCatMaid', -1, 0);
  const c = put(t, 'sweetCatMaid', 4, 0);
  t.c.bound = { binders: [{ unit: a }, { unit: b }] };
  t.c.eventsTurn();
  t.c.eventsTurn();
  assert.equal(t.p.events.doubleService.n, 1);
  t.p.awakened = { doubleService: true };
  t.c.bound = { binders: [{ unit: a }] };
  t.c.eventsTurn();
  assert.ok(c.rushUntil > t.exp.turnCount && c.rushMul === B.awaken.maidMul, '相方が急かされる');
  t.c.bound = null;
}
// ---- 監査で見つけた不具合の再発防止 ----
{
  // 模擬戦（回想）の階からは、見逃しを数えない
  const t = setup();
  t.exp.arena = { enemies: [{ speciesId: 'whimCat', level: 1 }] };
  t.exp.startFloor(1);
  t.exp.map.isVisible = () => true;
  t.c.eventsTurn();
  t.exp.arena = null;
  t.exp.startFloor(3);
  assert.equal(t.p.events?.catAttach?.n ?? 0, 0, '模擬戦の猫は数えない');
  assert.equal((t.exp.arena = { enemies: [] }, t.c.eventAdvance('napRoom')), false, '模擬戦ではイベントが進まない');
  t.exp.arena = null;
}
{
  // 選択肢の場所は、立ち去っても残る。選択肢は一度にひとつ
  const t = setup();
  t.c.on('eventChoice', () => {});
  const h = { kind: 'eventSpot', ev: 'confession', x: t.hero.tx + 2, y: t.hero.ty, turns: 999 };
  t.exp.hazards.push(h);
  stepOn(t, h);
  assert.ok(t.c.pendingEventChoice);
  const d = put(t, 'bedroomDevil', 1, 1);
  d.hp = 0;
  t.c.killEnemy(d, 0);
  assert.ok(!t.exp.units.includes(d), 'ほかの選択肢が出ている間、見習いはふつうに倒れる');
  t.c.resolveEventChoice('leave');
  assert.ok(t.exp.hazards.includes(h), '立ち去っても、懺悔室は残る');
}
{
  // 見習いサキュバス：見逃すほど出やすい（達成したら、ふつうに戻る）
  const { spawnWeightsFor } = await import('../src/data/stages.js');
  const p = createDefaultSave().persistent;
  const base = spawnWeightsFor(p, B, 'dungeon').bedroomDevil;
  p.events = { apprenticeDebut: { n: 1, seen: true, done: false } };
  assert.equal(spawnWeightsFor(p, B, 'dungeon').bedroomDevil, base * (1 + B.events.spawnBoost.bedroomDevil.perStep));
  p.events.apprenticeDebut.done = true;
  assert.equal(spawnWeightsFor(p, B, 'dungeon').bedroomDevil, base);
}
{
  // 採用面接：あとから拘束に加わったメイドでも進む
  const t = setup();
  t.exp.eventFloor = { interview: true, interviewCaught: false };
  const k = put(t, 'kitten', 1, 0);
  const m = put(t, 'blondeMaid', -1, 0);
  t.c.startBound(k, ENEMIES_BY_ID.kitten.bindSkills[0], true, { answer: 'resist', drainMul: 1 });
  assert.ok(t.c.bound, '子猫に捕まった');
  assert.equal(t.p.events?.maidInterview?.n ?? 0, 0, 'メイドではないので、まだ');
  t.c.addBoundBinder(m, ENEMIES_BY_ID.blondeMaid.bindSkills[0], false);
  assert.equal(t.p.events.maidInterview.n, 1, 'あとから加わったメイド');
}
// ---- 暴発の余韻は少なめ ----
{
  const { afterglowTurnsFor } = await import('../src/battle/climaxController.js');
  const t = setup();
  const cc = t.c.climax;
  const before = cc.getCount();
  assert.ok(cc.tryStart({ bound: true, mp: 0, durationMul: 0.4, afterglowMul: B.solo.burstAfterglowMul }));
  cc.phase = 'climax';
  cc.finish();
  const burst = cc.afterglowLeft;
  const { fallLevelOf } = await import('../src/data/corruption.js');
  const withFall = (n) => Math.max(B.climax.afterglowFallMin, n - B.climax.afterglowPerFall * fallLevelOf(t.p));   // 堕ち度が深いほど短い
  assert.equal(burst, Math.max(1, Math.round(withFall(afterglowTurnsFor(before)) * B.solo.burstAfterglowMul)));
  assert.ok(burst < afterglowTurnsFor(before), `暴発の余韻 ${burst} < ふつう ${afterglowTurnsFor(before)}`);
  // 次のふつうの絶頂は、ふつうの長さ
  cc.afterglowLeft = 0;
  const b2 = cc.getCount();
  cc.tryStart({ bound: true, mp: 0 });
  cc.phase = 'climax';
  cc.finish();
  assert.equal(cc.afterglowLeft, withFall(afterglowTurnsFor(b2)));
}
console.log('events: ok');
