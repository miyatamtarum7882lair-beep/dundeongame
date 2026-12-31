// File: tools/test-mana-bar.mjs
// 魔力のゲージ（ui/hud/manaBar.js・heroBars.js・ui/hudBarFx.js。2026-12-31）
//   見ること：管は細い（文字は上）・下の枠と武器のボタンに重ならない・戻ると光が走る・減ると跡と星・女の子に吸われた分は、その子へ流れる・どの量でも、描いて落ちない
import assert from 'node:assert/strict';
import { HERO_BARS, HERO_BARS_BOTTOM, drawHeroBars } from '../src/ui/hud/heroBars.js';
import { WEAPON_BUTTON } from '../src/ui/exploreHud.js';
import { HudBarFx } from '../src/ui/hudBarFx.js';
import { B } from '../src/data/balance.js';

const r = HERO_BARS.mana;
assert.ok(r.h >= 12 && r.h <= 20, `管の太さ：${r.h}`);
assert.ok(r.y + r.h + 3 <= HERO_BARS_BOTTOM && r.x + r.w + 4 < WEAPON_BUTTON.x, '下の枠・武器のボタンに重ならない');

/** 何でも受け取る、にせの描く物。数だけ数える */
const calls = { n: 0, bad: [] };
const grad = { addColorStop: (k, c) => { if (!(k >= 0 && k <= 1) || /NaN|undefined/.test(c)) calls.bad.push([k, c]); } };
const g = new Proxy({}, {
  get: (o, k) => (k in o ? o[k] : k === 'measureText' ? (t) => ({ width: t.length * 8 }) : (...a) => { calls.n++; if (a.some((v) => typeof v === 'number' && !Number.isFinite(v))) calls.bad.push([k, a]); return /Gradient/.test(String(k)) ? grad : undefined; }),
  set: (o, k, v) => { if (/NaN|undefined/.test(String(v))) calls.bad.push([k, v]); o[k] = v; return true; }
});

const fx = new HudBarFx(), hero = { mana: 200, maxMana: 280, mp: 50, maxMp: 100 }, tick = (sec = 1 / 60, n = 1) => { for (let i = 0; i < n; i++) fx.update(sec, hero); };
tick();
for (const mana of [0, 1, 140, 279, 280]) for (const cost of [0, 13, 400]) for (const still of [false, true]) drawHeroBars(g, { mana, maxMana: 280 }, { B, fx: fx.s.mana, cost, still });
drawHeroBars(g, { mana: 0, maxMana: 0 }, { B });

const s = fx.s.mana;
hero.mana = 206; tick();
assert.ok(s.gain > 0.9 && s.chips.length === 0, '戻ると、光が走る');
tick(1 / 60, 60);
assert.equal(s.gain, 0);
hero.mana = 150; tick();
assert.ok(s.ghost !== null && s.glow > 0.4 && s.pops[0].n === 56 && s.chips.length >= 6 && s.chips.every((c) => !c.pull), '使うと、跡と星');
drawHeroBars(g, hero, { B, fx: s }); fx.draw(g);
tick(1 / 60, 150);
assert.ok(s.ghost === null && !s.chips.length && !s.pops.length, '跡は、残らない');

fx.takenBy(() => ({ x: 700, y: 400 }));
hero.mana = 110; tick();
assert.ok(s.chips.length >= 10 && s.chips.every((c) => c.pull && Math.hypot(c.pull.x - 700, c.pull.y - 400) < 25), '吸われた魔力は、その子へ流れる');
const far = Math.max(...s.chips.map((c) => c.x));
tick(1 / 60, 50); fx.draw(g);
assert.ok(Math.max(...s.chips.map((c) => c.x), 0) > far + 60, '流れが進む');
tick(1 / 60, 60); hero.mana = 100; tick();
assert.ok(s.chips.some((c) => !c.pull) && s.chips.filter((c) => c.t < 0.02).every((c) => !c.pull), 'そのあとに使った分は、ふつうにほどける');
fx.reset();
assert.ok(s.last === null && s.gain === 0 && !s.chips.length);
assert.deepEqual(calls.bad, []);
console.log(`魔力のゲージ OK（描く命令 ${calls.n}）`);
