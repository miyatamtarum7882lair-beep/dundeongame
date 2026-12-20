// File: tools/test-offer-drain.mjs
// 2026-12-20：管から捧げる（捧げの泉・部位の祭壇）。合図（combat の 'offerDrain'）・祭壇の儀式の印（altar.rite）・HUD の演出（ui/offerDrainFx.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { OfferDrainFx } from '../src/ui/offerDrainFx.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.fountain = null;
  exp.partAltars = [];
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero };
}

// ---- 祭壇の儀式：つながる合図（hold）→ 捧げるたびの合図 → 最後。儀式のあいだ altar.rite ----
{
  const t = setup();
  const laters = [];
  t.c.later = (sec, fn) => laters.push({ sec, fn });
  const altar = { x: t.hero.tx + 1, y: t.hero.ty, attr: 'hip', offered: 0 };
  t.exp.partAltars = [altar];
  const e = t.exp.spawnEnemy('bustSuccubus', t.hero.tx - 1, t.hero.ty, 30);
  const evs = [];
  t.c.on('offerDrain', (ev) => evs.push(ev));
  t.c.altarRite(e, t.c.altarSpots()[0]);
  assert.equal(altar.rite, true, '儀式のあいだ、祭壇に印（寝かされた姿を描く）');
  assert.ok(evs[0]?.hold && evs[0].site === 'altar' && evs[0].attr === 'hip' && evs[0].sec > 3, 'はじめに、つながる合図（儀式の長さ）');
  assert.equal(evs[0].label, 'お尻の祭壇');
  // 予約を、時間の順に、ぜんぶ流す（流すあいだに足された予約も）
  for (let guard = 0; laters.length && guard < 400; guard++) { laters.sort((a, b) => a.sec - b.sec); laters.shift().fn(); }
  assert.equal(altar.rite, false, '儀式が終わると、印は消える');
  const pours = evs.filter((ev) => !ev.hold);
  assert.equal(pours.length, B.partAltar.beats + 1, '捧げるたびに、合図（beats 回と、最後）');
  assert.ok(pours.every((ev) => ev.exp > 0 && ev.color === evs[0].color), '捧げた経験値と、祭壇の色');
  assert.equal(pours.filter((ev) => ev.last).length, 1, '最後の合図は 1 回');
  assert.ok(altar.offered >= pours.length, '祭壇の捧げものが増える');
}

// ---- 泉の絞り：つながる合図 → 拍ごとの合図 ----
{
  const t = setup();
  t.c.later = (_s, fn) => fn();
  t.exp.fountain = { x: t.hero.tx + 2, y: t.hero.ty, offered: 0 };
  const e = t.exp.spawnEnemy('milkMama', t.hero.tx - 1, t.hero.ty, 30);
  t.hero.moveTo(t.exp.fountain.x, t.exp.fountain.y);
  const evs = [];
  t.c.on('offerDrain', (ev) => evs.push(ev));
  t.c.fountainSqueeze(e, {});
  assert.ok(evs[0]?.hold && evs[0].site === 'fountain', 'つながる合図');
  const beats = evs.filter((ev) => !ev.hold);
  assert.ok(beats.length >= B.fountain.squeeze.pulses, '拍ごとに、合図');
  assert.ok(beats.at(-1).last, '最後の拍');
  assert.ok(beats.at(-1).total >= beats[0].total, '合計は、増えていく');
}

// ---- HUD の演出 ----
{
  const fakeG = () => new Proxy({}, {
    get: (o, k) => (k === 'measureText' ? () => ({ width: 10 }) : /Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : (k in o ? o[k] : () => {})),
    set: (o, k, v) => { o[k] = v; return true; }
  });
  const A = { tube: { x: 109, y: 300, w: 26, h: 150 }, labelLeft: 147, labelY: 300 };
  const fx = new OfferDrainFx({});
  const g = fakeG();
  assert.equal(fx.active(), false);
  fx.draw(g, A);
  fx.event({ site: 'altar', attr: 'bust', color: '#ff7bb5', label: 'おっぱいの祭壇', hold: true, sec: 3 });
  assert.equal(fx.active(), true);
  assert.equal(fx.labelOn(), true);
  assert.equal(fx.sum, 0, 'つながっただけでは、数えない');
  for (let i = 0; i < 15; i++) { fx.update(1 / 30); fx.draw(g, A); }
  assert.ok(fx.k > 0.9, '吸い口が、かぶさる');
  const fill0 = fx.fill;
  fx.event({ site: 'altar', color: '#ff7bb5', label: 'おっぱいの祭壇', n: 3, exp: 1234, sec: 1.4 });
  assert.equal(fx.sum, 3);
  assert.ok(fx.fill > fill0, '器の中身が増える');
  assert.ok(fx.bits.length > 0 && fx.bits.list.every((b) => b.vy < 0), '管の中の粒は、上（吸い口）へ');
  assert.ok(/1,234/.test(fx.popText), '捧げた経験値を出す');
  fx.event({ site: 'altar', color: '#ff7bb5', label: 'おっぱいの祭壇', n: 7, last: true, sec: 1.4 });
  assert.equal(fx.sum, 10);
  assert.ok(fx.fill <= 1);
  for (let i = 0; i < 30 * 5; i++) { fx.update(1 / 30); fx.draw(g, A); }
  assert.equal(fx.labelOn(), false, '時間がたつと、外れる');
  assert.equal(fx.active(), false, '消える');
  // つなぎ直すと、器は空から
  fx.event({ site: 'fountain', color: '#ff9fd0', label: '捧げの泉', n: 2, sec: 1.6 });
  assert.equal(fx.sum, 2);
  assert.equal(fx.site, 'fountain');
  fx.event({ clear: true });
  assert.equal(fx.active(), false);
}
console.log('offer drain: ok');
