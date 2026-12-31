// File: tools/test-girl-domains.mjs
// 女の子の蜜室（2026-12-30。docs/girl-domains.md）：魔性の子だけが覚える・予告してから開く・主人公が内側にいるときだけ開く・9×9 のマップが変わる・もとに戻る・誘い出しても消えない・押し出すと消える・中で強くなる
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { STAGES } from '../src/data/stages.js';
import { DECO, TILE } from '../src/dungeon/tiles.js';
import { chebyshev, bfsDistances } from '../src/dungeon/gridMath.js';
import { DOM, domainAt, domainKind, domainKinds } from '../src/dungeon/domainGround.js';
import { DOMAIN_TRAITS, GIRL_DOMAIN_IDS, domainSkillOf, girlDomainOf, isDomainSkill } from '../src/data/girlDomains.js';
import { treeMul, treeSkillsOf, webFieldOf } from '../src/battle/skillTree.js';
import { mulberry32 } from '../src/core/util.js';
import { always, awake, onFloor, room } from './domain-fixture.mjs';

const G = B.girlDomain;
const snap = (m) => ({ tiles: [...m.tiles], deco: [...m.deco], cols: m.columns?.size ?? 0, links: m.columnLinks.length, arches: m.arches.length });

// ---- 表：全員に、見た目・名前・効き目・ひとことがある。名前とひとことは、かぶらない ----
{
  const names = new Set(), lines = new Set();
  for (const id of Object.keys(ENEMIES_BY_ID)) {
    assert.ok(GIRL_DOMAIN_IDS.includes(id), `${id}：蜜室が、表に無い`);
    const D = girlDomainOf(id);
    assert.ok(D.traits.length >= 1 && D.traits.length <= 2 && D.traits.every((t) => DOMAIN_TRAITS[t]), `${id}：効き目`);
    assert.ok(D.name.length <= 13 && D.line.length <= 42, `${id}：長すぎる（${D.name}・${D.line}）`);
    assert.ok(!names.has(D.name) && !lines.has(D.line), `${id}：ほかの子と同じ`);
    names.add(D.name); lines.add(D.line);
  }
}

// ---- 覚えるのは、魔性の子（ウェブの中央が開いた子）だけ。予告してから、予告した所に開く ----
{
  for (const id of ['gooGirl', 'milkMama', 'peonyFox', 'thiefChan']) {
    const t = room(id), { c, e } = t;
    e.noticed = true;
    e.perfect = true;   // 冒険者を吸いつくした「完全体」は、関係ない
    const plan = () => always(() => { e.intent = null; e.tactic = null; c.planIntents(); return e.intent; });
    assert.ok(plan()?.kind !== 'domain' && !c.domainNext, `${id}：魔性でなければ、蜜室の予告は出ない`);
    assert.equal(c.girlDomainOpen(e), null, `${id}：魔性でなければ、開けない`);
    c.useSkill(e, domainSkillOf(id), {});
    assert.ok(!t.map.domains && !c.director.busy(), `${id}：使おうとしても、始まらない`);
    awake(t);
    assert.ok(!c.enemyActions(e, 2, true).actions.some((a) => isDomainSkill(a.skillId)), `${id}：くじでは選ばない（予告なしには開かない）`);
    const it = plan(), A = it?.area;
    assert.equal(it?.kind, 'domain', `${id}：予告が出る`);
    const size = c.domainSize(id);
    assert.equal(size.r, id === 'gooGirl' ? 2 : 4, 'ふつうは 9×9・広がる子は 5×5 から');
    assert.ok(it.label.includes(girlDomainOf(id).name) && A.r === size.r && A.kinds.length === (2 * size.r + 1) ** 2, '名前と、開く範囲');
    assert.ok(chebyshev(A.cx, A.cy, t.hero.tx, t.hero.ty) <= Math.max(1, A.r - G.inset) && !t.map.domains, '主人公は、ふちより内側。予告のあいだは、まだ変わらない');
    // 叩かれると、ほどける
    e.intentBroken = true;
    assert.equal(c.resolveDomainIntent(e, it, 2), null);
    assert.ok(!t.map.domains?.length && !c.canOpenDomain(e), `${id}：叩くと、止まる`);
    e.intentBroken = false;
    t.exp.turnCount += G.broken;
    assert.ok(c.canOpenDomain(e), `${id}：しばらくすると、また開ける`);
    // 主人公が、光るマスの外へ出てしまった：開かない。休みは無いので、追いつけば、また予告する
    const it1 = plan(), at = [t.hero.tx, t.hero.ty];
    assert.equal(it1?.kind, 'domain');
    t.hero.moveTo(2, t.cx);
    c.resolveDomainIntent(e, it1, 9);
    assert.ok(!t.map.domains?.some((z) => z.live) && !c.director.busy() && c.canOpenDomain(e), `${id}：だれも入らない蜜室は、開かない`);
    t.hero.moveTo(...at);
    // 予告どおりの所に開く（その子が、少し動いていても）
    const it2 = plan();
    assert.equal(it2?.kind, 'domain');
    if (chebyshev(it2.area.cx, it2.area.cy, t.cx - 2, t.cx) <= it2.area.r) t.hero.moveTo(t.cx - 2, t.cx);
    c.resolveDomainIntent(e, it2, 3);
    for (let i = 0; i < 400 && !c.domainOf(e); i++) c.director.update(0.05);
    const z = c.domainOf(e);
    assert.ok(z, `${id}：予告のあと、開いた`);
    assert.deepEqual([z.cx, z.cy], [it2.area.cx, it2.area.cy], '予告した所');
    for (let i = 0, K = domainKinds(z).kinds; i < K.length; i++) { const on = (k) => k !== DOM.NONE && k !== DOM.WALL; assert.equal(on(K[i]), on(it2.area.kinds[i]), '光っていたマスが、変わる'); }
  }
  // 魔性になったとき：覚えたことを知らせる
  const t = room('gooGirl'), notes = [];
  t.c.on('log', (k, d) => { if (k === 'girlNote') notes.push(d?.text ?? ''); });
  t.c.showTreeEvent?.({ kind: 'treeComplete', speciesId: 'gooGirl', node: null }, t.e);
  assert.ok(!t.c.showTreeEvent || notes.some((x) => x.includes('覚えた') && x.includes(girlDomainOf('gooGirl').name)), '「蜜室を覚えた」');
}

// ---- 9×9 のマップが変わり、その子を外へ押し出すと、もとに戻る ----
{
  const t = room('stringSensei'), { map, c, exp } = t;
  awake(t);
  const s0 = snap(map), floor0 = s0.tiles.filter((v) => v !== TILE.WALL).length;
  const z = c.girlDomainOpen(t.e);
  assert.ok(z && z.r === 4 && z.n === 9, '9×9');
  const cells = [...map.deco].filter((d) => d === DECO.DOMAIN || d === DECO.DOMDEEP || d === DECO.DOMPROP).length;
  assert.equal(cells, 81, '9×9 マスが、ぜんぶその子の場所（床・濃い床・置き物）');
  assert.ok([...map.tiles].filter((v) => v !== TILE.WALL).length > floor0 + 40, '壁が開いて、広くなった');
  assert.ok(z.props.length >= 3 && z.props.every((p) => !map.isWalkable(p.x, p.y) && !map.isOpaque(p.x, p.y)), '置き物：通れないが、向こうは見える');
  assert.ok([...map.deco].some((d) => d === DECO.DOMDEEP), '解の出ない教室：濃い床がある');
  for (let y = z.cy - 4; y <= z.cy + 4; y++) for (let x = z.cx - 4; x <= z.cx + 4; x++) assert.ok(map.isVisible(x, y), '中にいると、すみまで見える');
  // 中では、ウェブがぜんぶ開いて、強くなる
  assert.equal(webFieldOf(c.p, 'stringSensei'), G.webBoost);
  assert.ok(treeMul(c.p, 'stringSensei', 'drain', B) > 1.5 && treeSkillsOf(c.p, 'stringSensei', B).length >= 3, 'ウェブの効果と技が、ぜんぶ使える');
  assert.equal(c.domainExpMul(), G.power, '中では、だれに吸われても、同じ倍率');
  assert.equal(c.skillRangeOf(t.e, 'ssString'), 1 + G.traits.reach.add, '離れていても、触れてくる');
  // 濃い床は、1 マスに 2 ターン
  const deep = [...map.deco].findIndex((d) => d === DECO.DOMDEEP);
  assert.ok(c.domainSlow(deep % map.w, Math.floor(deep / map.w)));
  // 主人公だけが外へ：効き目は止まるが、蜜室は残る
  t.hero.moveTo(t.cx - 10, t.cx);
  exp.refresh();
  assert.ok(z.live && webFieldOf(c.p, 'stringSensei') == null, '主人公が外なら、強くならない');
  assert.equal(c.domainExpMul(), 1, '外では、増えない');
  assert.equal(c.girlUnitMul(t.e), t.e.girlBoost ?? 1);
  // その子が、技で外へ飛び出した：消えない。ターンの終わりに、中へもどる
  t.e.moveTo(z.cx - z.r - 1, t.cx);
  exp.refresh();
  assert.ok(z.live && !z.ending && !c.domainOn(t.e), '外へ出ただけでは、消えない（効き目は、切れる）');
  c.girlDomainTurn(t.e, false);
  assert.ok(z.live && chebyshev(z.cx, z.cy, t.e.tx, t.e.ty) === z.r, '中へもどる');
  // 主人公の技で、外へ押し出された：消えて、もとの地図に戻る
  t.e.moveTo(z.cx - z.r, z.cy);
  assert.equal(c.pushEnemy(t.e, -1, 0, 1), 1);
  exp.refresh();
  assert.ok(!z.live && !c.domainOf(t.e), '外へ押し出したら、消える');
  assert.deepEqual(snap(map), s0, 'もとの地図に戻った');
  assert.ok(!exp.terrain.some((x) => x.kind === 'domain'));
  assert.ok(!c.canOpenDomain(t.e), '閉じてから、しばらくは開けない');
  exp.turnCount += G.cooldown;
  assert.ok(c.canOpenDomain(t.e));
  assert.ok(map.domainRest <= exp.turnCount && G.rest < G.cooldown, 'ほかの子は、それより先に開ける');
}

// ---- 倒しても消える。壁に戻るマスにいた主人公・子・雫は、近くの床へ ----
{
  const t = room('thiefChan'), { map, c, exp } = t;
  awake(t);
  const s0 = snap(map), z = c.girlDomainOpen(t.e);
  const corner = [];
  for (let y = z.cy - 4; y <= z.cy + 4; y++) for (let x = z.cx - 4; x <= z.cx + 4; x++) if (map.isWalkable(x, y) && s0.tiles[y * map.w + x] === TILE.WALL) corner.push({ x, y });
  assert.ok(corner.length > 10);
  t.hero.moveTo(corner[0].x, corner[0].y);
  const other = exp.spawnEnemy('peachGal', corner[5].x, corner[5].y, 10);
  c.spills().push({ x: corner[8].x, y: corner[8].y, kind: 'exp', amount: 5, born: 0, seed: 1 });
  exp.refresh();
  c.killEnemy(t.e);
  exp.refresh();
  assert.ok(!z.live, '倒すと消える');
  assert.deepEqual(snap(map).tiles, s0.tiles);
  for (const u of [t.hero, other]) assert.ok(map.isWalkable(u.tx, u.ty), `${u.name ?? '主人公'}は、床の上にいる`);
  assert.ok(!(t.hero.tx === other.tx && t.hero.ty === other.ty));
  for (const s of c.spills()) assert.ok(map.isWalkable(s.x, s.y), '雫も、床の上');
  assert.equal(webFieldOf(c.p, 'thiefChan'), null);
}

// ---- 誘い出しても、消せない：持ち主は、自分からは外へ踏み出さない。主人公が外なら、奥で手まねき・外からの攻撃は効きにくい。wait ターンで、たたんで追ってきて、すぐまた予告する ----
{
  const t = room('thiefChan'), { c, exp } = t;
  awake(t);
  const z = c.girlDomainOpen(t.e);
  assert.ok(exp.leashBlocked(t.e, z.cx - z.r - 1, z.cy), '外へは出ない');
  assert.ok(!exp.leashBlocked(t.e, z.cx, z.cy));
  t.hero.moveTo(2, t.cx);
  exp.refresh();
  assert.ok(c.domainVeiled(t.e) && c.girlDefendMod(t.e)?.mul === G.veil, '外からは、効きにくい');
  const say = [];
  c.on('fx', (f) => { if (f.type === 'callout') say.push(f.text); });
  c.domainHurt(t.e); c.domainHurt(t.e);
  assert.equal(say.filter((x) => /効きにくい/.test(x)).length, 1, '1 回だけ知らせる');
  for (let i = 0; i < G.wait; i++) { assert.ok(c.girlDomainAct(t.e), '待つ'); assert.ok(z.live && exp.leashBlocked(t.e, z.cx - z.r - 1, z.cy)); exp.turnCount += 1; }
  assert.ok(chebyshev(t.e.tx, t.e.ty, z.cx, z.cy) <= 1, '奥へ下がって、手まねき');
  assert.ok(!c.girlDomainAct(t.e) && !z.live, '待ちくたびれて、たたむ');
  assert.ok(!exp.leashBlocked(t.e, z.cx - z.r - 1, z.cy) && c.canOpenDomain(t.e), '追ってくる。休みは無い');
  t.hero.moveTo(t.cx - 1, t.cx);
  exp.refresh();
  c.domainPlanStart();
  assert.ok(always(() => { t.e.intent = null; c.planIntents(); return t.e.intent?.kind === 'domain'; }, 0.999), '追いつけば、かならず、また予告する');
}
{
  const t = room('thiefChan'), { c, exp } = t;
  awake(t);
  const z = c.girlDomainOpen(t.e);
  // 遠くまで行ってしまった（捕まえて運んだあとなど）：もどらずに、たたむ
  // 拘束のあいだは、地図を戻さない（戻すと、壁の中で捕まっていることになる）
  t.hero.moveTo(z.cx, z.cy);
  exp.refresh();
  c.bound = { binders: [] };
  t.e.moveTo(z.cx - z.r - 1, z.cy);
  c.domainShoved(t.e);
  exp.refresh();
  assert.ok(z.live && z.ending && webFieldOf(c.p, 'thiefChan') == null, '拘束のあいだは、効き目だけ切れる');
  c.bound = null;
  exp.refresh();
  assert.ok(!z.live);
}

// ---- 効き目 ----
{
  const open = (id) => { const t = room(id); awake(t); t.z = t.c.girlDomainOpen(t.e); assert.ok(t.z, id); return t; };
  { const t = open('hipOnee'); assert.equal(t.c.girlDefendMod(t.e)?.mul, G.traits.guard.mul, '守られている'); }
  { const t = open('loveBunny'); t.e.hp = 1; t.c.girlDomainTurn(t.e, true); assert.ok(t.e.hp > 1, '傷がふさがる'); assert.ok(t.c.domainHas(t.e, 'sure')); }
  { const t = open('pinkBreathImp'); const d0 = t.c.expDensity(), mp = t.c.hs.mp, xp = t.c.hs.exp, lv = t.c.hs.level; for (let i = 0; i < 5; i++) t.c.girlDomainTurn(t.e, true); assert.ok(t.c.expDensity() > d0, '濃くなる'); assert.deepEqual([t.c.hs.mp, t.c.hs.exp, t.c.hs.level], [mp, xp, lv], '中にいるだけでは、我慢も経験値も減らない'); }
  { // 賽の目：開いたときに 1 回だけ振る。出た目が、消えるまで、そのまま倍率になる
    const seen = new Set();
    for (let k = 0; k < 6; k++) {
      const r = Math.random, t = room('casinoBunny'), say = [];
      awake(t);
      t.c.on('log', (kind, d) => { if (kind === 'girlNote') say.push(d?.text ?? ''); });
      Math.random = () => (k + 0.5) / 6;
      try { t.z = t.c.girlDomainOpen(t.e); } finally { Math.random = r; }
      const mul = G.traits.dice.mul[k];
      assert.deepEqual([t.z.dice.k, t.z.dice.mul], [k, mul]);
      assert.ok(say.some((x) => x.includes(`×${mul}`)), '出た目を知らせる');
      for (let i = 0; i < 6; i++) { t.exp.turnCount += 1; t.c.girlDomainTurn(t.e, true); }
      assert.equal(t.c.domainMul(t.z), mul, '何ターンたっても、同じ倍率');
      seen.add(t.z.dice.mul);
    }
    assert.equal(seen.size, 6);
    assert.ok(G.traits.dice.mul.every((v, i, l) => !i || v > l[i - 1]), '目が大きいほど、強い');
  }
  { const t = open('dragonMiko'); t.c.spills().push({ x: t.z.cx, y: t.z.cy, kind: 'exp', amount: 5, born: 0, seed: 1 }); t.c.girlDomainTurn(t.e, true); assert.equal(t.c.spills().length, 0, 'こぼれが集まる'); }
  { const t = open('princess'); const u = t.exp.spawnEnemy('peachGal', t.z.cx + 2, t.z.cy + 2, 10); t.exp.refresh(); assert.equal(t.c.domainMul(t.z), G.power + G.traits.crowd.add, 'ほかの子が入ってくるほど、吸われる量が増える'); t.exp.turnCount = t.z.born + G.traits.crowd.every; t.c.girlDomainTurn(t.e, true); assert.ok(u.lured, '集まってくる'); }
  { // 置き物から、置き物へ
    const t = open('backBunny');
    const far = t.z.props.length ? [t.z.cx + 4, t.z.cy + 1] : null;
    t.e.moveTo(...far); t.hero.moveTo(t.z.cx - 3, t.z.cy); t.exp.refresh();
    if (chebyshev(t.e.tx, t.e.ty, t.hero.tx, t.hero.ty) > 2) { const d0 = chebyshev(t.e.tx, t.e.ty, t.hero.tx, t.hero.ty); const ok = t.c.girlDomainAct(t.e); assert.ok(!ok || chebyshev(t.e.tx, t.e.ty, t.hero.tx, t.hero.ty) < d0); if (ok) assert.ok(t.z.props.some((p) => chebyshev(p.x, p.y, t.e.tx, t.e.ty) === 1), '置き物のとなりに出る'); }
  }
  { // 捕まると、ほどきにくい
    const t = open('sweetOnee');
    assert.equal(t.c.domainHold([{ unit: t.e }]), G.traits.hold.mul);
  }
}

// ---- ボスの階：倒すと階段が現れる所には、置き物を立てない。中に現れた階段は、蜜室が消えても残る ----
{
  let near = 0;
  for (const stage of ['meadow', 'brothel', 'academy']) for (const species of ['gooGirl', 'thiefChan', 'queenSucc', 'peachGal', 'kissDevil']) {
    const { exp, c, hero, map } = onFloor(stage, B.stages[stage].dungeon?.floorsPerDungeon ?? B.dungeon.floorsPerDungeon, species, 31);
    const g = exp.bossGate;
    assert.ok(g && !g.open, `${stage}：ボスの出口がある`);
    const at = [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, -1]].map(([x, y]) => ({ x: g.x + x, y: g.y + y })).filter((q) => map.isWalkable(q.x, q.y) && !map.heightAt(q.x, q.y));
    if (at.length < 2) continue;
    hero.moveTo(at[0].x, at[0].y);
    const e = awake({ c }, exp.spawnEnemy(species, at[1].x, at[1].y, 30));
    const z = c.girlDomainOpen(e);
    if (!z || domainKind(z, g.x, g.y) === DOM.NONE) continue;
    near += 1;
    assert.notEqual(domainKind(z, g.x, g.y), DOM.PROP, '出口の現れる所は、空けておく');
    exp.openBossGate();
    c.girlDomainDrop();
    assert.equal(map.tileAt(g.x, g.y), TILE.STAIRS, '蜜室が消えても、階段は残る');
  }
  assert.ok(near >= 3, `出口のそばで開けた回数が、少ない（${near}）`);
}

// ---- ほんとうの階：どのステージでも、道がつながったまま・閉じると、もとどおり ----
{
  const stat = {};
  for (const s of STAGES) for (let floor = 1; floor <= 3; floor++) {
    const t = onFloor(s.id, floor, 'glassSaint', 4000 + floor), { map, exp, c, hero } = t;
    const rnd = mulberry32(floor * 97 + s.id.length);
    const dist = () => bfsDistances(map.w, map.h, (x, y) => map.isWalkable(x, y), hero.tx, hero.ty);
    const spots = [];
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (map.isWalkable(x, y) && map.tileAt(x, y) === TILE.FLOOR && !map.heightAt(x, y) && dist()[y * map.w + x] >= 0) spots.push({ x, y });
    for (let k = 0; k < 6; k++) {
      const a = spots[Math.floor(rnd() * spots.length)], near = spots.filter((q) => chebyshev(q.x, q.y, a.x, a.y) <= 3 && (q.x !== a.x || q.y !== a.y));
      if (!near.length) continue;
      const b = near[Math.floor(rnd() * near.length)];
      exp.units = [hero];
      hero.moveTo(a.x, a.y);
      const e = awake({ c }, exp.spawnEnemy('glassSaint', b.x, b.y, 30));
      exp.refresh();
      const before = snap(map), reach0 = dist();
      const st = (stat[s.id] ??= { try: 0, open: 0, floor: 0 });
      st.try += 1;
      const z = c.girlDomainOpen(e);
      if (!z) continue;
      st.open += 1;
      st.floor += z.floor;
      const reach1 = dist();
      for (let i = 0; i < reach0.length; i++) if (reach0[i] >= 0 && map.deco[i] !== DECO.DOMPROP && reach1[i] < 0) assert.fail(`${s.id} ${floor} 階：行けた所へ、行けなくなった（${i % map.w},${Math.floor(i / map.w)}）`);
      for (const p of z.props) assert.ok(!(p.x === hero.tx && p.y === hero.ty) && !(p.x === e.tx && p.y === e.ty));
      for (let y = z.cy - z.r; y <= z.cy + z.r; y++) for (let x = z.cx - z.r; x <= z.cx + z.r; x++) {
        const kind = domainKind(z, x, y), i = y * map.w + x;
        if (kind === DOM.NONE && map.inBounds(x, y)) assert.ok(map.tiles[i] === before.tiles[i] && map.deco[i] === before.deco[i], '残す所は、変えない');
        if (kind === DOM.OPENED) assert.ok(map.isWalkable(x, y));
      }
      assert.ok(domainAt(map, hero.tx, hero.ty) === z);
      c.girlDomainDrop();
      assert.deepEqual(snap(map), before, `${s.id} ${floor} 階：もとの地図に戻る`);
      assert.ok(map.isWalkable(hero.tx, hero.ty) && map.isWalkable(e.tx, e.ty));
    }
  }
  const all = Object.values(stat).reduce((n, s) => ({ try: n.try + s.try, open: n.open + s.open }), { try: 0, open: 0 });
  assert.ok(all.open / all.try > 0.6, `開ける所が、少なすぎる（${all.open}/${all.try}）`);
  if (process.argv.includes('--stat')) console.table(stat);
}
console.log('girl-domains: ok');
