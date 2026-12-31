// File: src/app/wire/hudFx.js
// 配線：左下の管のまわりの演出（2026-12-27。src/main.js から切り出し）
import { battleFx, combat } from '../core.js';
import { levelHud, crest } from '../battleViews.js';
import {
  duoPinchFx, kneadFx, kickFx, otamaFx, heroWebHud, tentacleFx, sealTagFx, ringStrokeFx, syringeFx, tipScratchFx, academyFx, slimeSleeveFx,
  offerDrainFx, statSqueeze, hudBarFx
} from '../gaugeViews.js';
import { hud } from '../mapViews.js';
import { clusterAt } from '../draw/gaugeCluster.js';

// 魔力を吸われた：左上のゲージから、吸った子へ流れていく（2026-12-31。ui/hudBarFx.js）
combat.on('manaTaken', ({ unit }) => hudBarFx.takenBy(() => { const p = combat.body(unit); return battleFx.toScreen(p.x, p.y - 20); }));

combat.on('duoPinch', (ev) => duoPinchFx.event(ev));

combat.on('knead', (ev) => kneadFx.start(ev));

combat.on('kickWindup', ({ color, type }) => kickFx.windup(color, type));
combat.on('kickCancel', () => kickFx.cancel());
combat.on('kick', ({ color, type }) => kickFx.kick(color, type));
combat.on('kickWhiff', ({ type } = {}) => kickFx.whiff(type));
combat.on('kickAche', (ev) => kickFx.acheEvent(ev));   // 当たったあとの、じんじん（2026-12-18）

combat.on('otama', ({ color, stacks }) => otamaFx.cast({ color, stacks }));
combat.on('otamaEnd', ({ quiet } = {}) => { if (quiet) otamaFx.clear(); else otamaFx.end(); });
combat.on('otamaRub', ({ stacks = 1 }) => {
  kickFx.nudge(Math.min(0.6, 0.2 + 0.12 * stacks));   // 2026-12-18：はね返りは小さく（押し合ったまま、上下にすれ違ってこすれる。otamaFx.press）
  otamaFx.rub();
  levelHud.onFeed(1);
  heroWebHud.onFeed(1);
});
combat.on('kneadTick', () => kneadFx.tick());

combat.on('tentacle', (ev) => tentacleFx.on(ev));

combat.on('sealTag', (ev) => sealTagFx.event(ev));

combat.on('ringStroke', (ev) => ringStrokeFx.event(ev));

combat.on('syringe', (ev) => {
  syringeFx.event(ev);
  if (ev.target === 'fall' && !ev.end) { crest.inject({ from: ev.from ?? 0, up: ev.up ?? 0 }); crest.setSwell(ev.swell ?? 0, Boolean(ev.swelled)); }   // 堕ち度のハートが満ちる・肥大する（2026-12-18）
  if ((ev.target === 'fall' && ev.end) || ev.clear) crest.setSwell(0);
});

combat.on('tipScratch', (ev) => tipScratchFx.start(ev));

combat.on('aca', (ev) => academyFx.event(ev));

combat.on('slime', (ev) => slimeSleeveFx.event(ev));

combat.on('offerDrain', (ev) => offerDrainFx.event(ev));

levelHud.afterOrb = (g) => { const at = clusterAt(); if (at) academyFx.drawOverLevel(g, at); };   // 谷間の魔女の胸：オーブの前・EXP の札の後ろ

combat.on('statSqueeze', (ev) => {
  // 2026-12-13：何人もに拘束されているときは、正面の子 → 後ろ → 横の順に、その子のチャームポイントで搾る（combat.squeezeLead）
  const L = (combat.bound?.binders?.length ?? 0) >= 2 ? combat.squeezeLead?.() : null;
  const e = L ? { ...ev, by: L.unit, part: L.tail ? 'tail' : L.part, tail: L.tail } : ev;
  statSqueeze.push({ ...e, by: e.by ? { name: e.by.name } : null, color: e.by ? combat.theme(e.by)?.main ?? '#ff6fb8' : '#ff6fb8' });
});

combat.on('finSuck', (ev) => hud.finSuck(ev));   // 必殺ゲージに吸いつく（2026-12-16。ui/finGauge.js）
