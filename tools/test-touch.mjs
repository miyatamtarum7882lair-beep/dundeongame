// 拳のさわり率（battle/touchRate.js・data/touchTiers.js）と、自分のターンの予想ダメージ
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Combat } from '../src/battle/combat.js';
import { Unit } from '../src/dungeon/unit.js';
import { ENEMIES } from '../src/data/enemies.js';
import { TOUCH_TIERS, TOUCH_TIER_DEFAULT } from '../src/data/touchTiers.js';
import { touchProfile, baseTouchRate, pickTouchAttr } from '../src/battle/touchRate.js';
import { charmAttrsOf } from '../src/data/charmAttrs.js';

// ---- 名簿：ふだん出る子は、チャームポイントごとに 3 段階。胸・尻は少なくとも「ふつう」 ----
for (const e of ENEMIES) {
  if (e.npcOnly) continue;
  const attrs = charmAttrsOf(e.id).filter((a) => a !== 'all');
  for (const a of attrs) {
    const t = TOUCH_TIERS[e.id]?.[a] ?? TOUCH_TIER_DEFAULT[a];
    assert.ok(['low', 'mid', 'high'].includes(t), `${e.id}.${a}: ${t}`);
    if (a === 'bust' || a === 'hip') assert.notEqual(t, 'low', `${e.id}.${a}: 胸・尻は高め`);
  }
}
// 胸・尻は、口より高い（全体の平均で）
const avg = (attr) => {
  const v = ENEMIES.flatMap((e) => touchProfile(e.id, B).filter((x) => x.attr === attr).map((x) => x.rate));
  return v.reduce((s, x) => s + x, 0) / Math.max(1, v.length);
};
assert.ok(avg('bust') > avg('mouth') && (avg('hip') === 0 || avg('hip') > avg('mouth')), `胸 ${avg('bust')}・尻 ${avg('hip')} > 口 ${avg('mouth')}`);
// どの子も、前（基本 10% ＋ 柔らかさ）よりずっと低い
for (const e of ENEMIES) assert.ok(baseTouchRate(e.id, B) <= B.touch.tierRate.high, e.id);

// 触れた部位は、段階の高い部位ほど選ばれやすい
{
  const id = ENEMIES.find((e) => { const p = touchProfile(e.id, B); return p.some((x) => x.tier === 'high') && p.some((x) => x.tier !== 'high'); })?.id;
  assert.ok(id, '高い部位と、それより低い部位を持つ子');
  const count = {};
  for (let i = 0; i < 4000; i++) { const a = pickTouchAttr(id, B); count[a] = (count[a] ?? 0) + 1; }
  const prof = touchProfile(id, B);
  const hi = prof.find((x) => x.tier === 'high').attr;
  const lo = prof.find((x) => x.tier !== 'high').attr;
  assert.ok(count[hi] > count[lo] * 1.3, `${id}: ${hi} ${count[hi]} > ${lo} ${count[lo]}`);
}

function setup(specs) {
  const hero = new Unit({ id: 1, kind: 'hero', speciesId: 'hero', name: '主人公', tx: 5, ty: 5 });
  const enemies = specs.map(([raceId, tx, ty], i) => new Unit({ id: 2 + i, kind: 'enemy', speciesId: raceId, name: raceId, tx, ty, level: 1, maxHp: 1000 }));
  const units = [hero, ...enemies];
  const walk = (x, y) => x >= 0 && y >= 0 && x < 30 && y < 30;
  const exp = {
    hero, units, walk, turnCount: 0, map: { isWalkable: walk, isVisible: () => true },
    unitAt: (x, y) => units.find((u) => u.tx === x && u.ty === y) ?? null, refresh: () => {}, removeUnit: (u) => units.splice(units.indexOf(u), 1), stepToward: () => false,
    enemyDist: (e) => Math.max(Math.abs(e.tx - hero.tx), Math.abs(e.ty - hero.ty))
  };
  const save = createDefaultSave();
  const combat = new Combat(B, save, exp);
  return { combat, save, hero, enemies };
}

// ---- 拳：頭上・予想の「さわり率」は、その子のチャームポイントの平均 ＋ 技能など ----
{
  const s = setup([['thiefChan', 6, 5]]);
  s.save.currentRun.hero.weapon = 'fist';
  const e = s.enemies[0];
  assert.ok(Math.abs(s.combat.touchRateFor(e) - baseTouchRate('thiefChan', B)) < 1e-9);
  s.save.currentRun.runSkills = { steadyHand: 1 };
  assert.ok(s.combat.touchRateFor(e) < baseTouchRate('thiefChan', B), '触れない拳で下がる');
  // 剣では null
  s.save.currentRun.hero.weapon = 'sword';
  assert.equal(s.combat.touchRateFor(e), null);
}

// ---- 予想ダメージ：実際の 1 撃が、その幅に入る ----
{
  for (const weapon of ['sword', 'fist', 'spear']) {
    const s = setup([['kissDevil', 6, 5]]);
    s.save.currentRun.hero.weapon = weapon;
    const e = s.enemies[0];
    const pv = s.combat.damagePreview(e);
    assert.ok(pv && pv.min <= pv.max, weapon);
    for (const r of [0, 0.5, 0.999]) {
      e.hp = e.maxHp = 1000;
      const real = (() => { const m = Math.random; Math.random = () => (r === 0 ? 0.999 : r); try { return s.combat.heroAttack(e, { noTouch: true }).dmg; } finally { Math.random = m; } })();
      if (real > 0) assert.ok(real >= pv.min - 1 && real <= pv.max + 1, `${weapon}: ${pv.min}〜${pv.max} に ${real}`);
    }
  }
}
console.log('touch / damage preview: ok');
