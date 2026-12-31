// File: src/battle/domainStageFx.js
// 女の子の蜜室の演出を出すところ（2026-12-30。docs/girl-domains.md）：構え・開く・閉じる・重ねる・奪い合う
//   見せ場（幕・鳥居・波・鎖 など）は、子ごとの表（data/domainStages.js）から、ui/domain/stages.js が描く。ここでは、いつ・どこに・だれの、だけを決める
import { domainStageOf } from '../data/domainStages.js';
import { DOMAIN_OPEN } from '../data/domainLooks.js';
import { DOMAIN_TRAITS, girlDomainOf } from '../data/girlDomains.js';
import { pillar, ripples, seenAt, thread } from './indirectFx.js';

const center = (c, z) => c.spot(z.cx, z.cy);
/** 見せ場 1 つ（ui/fx/fire.js の domainStage）。z：色と見た目を読む蜜室（まだ無いときは、その子の表から作った仮のもの） */
const stage = (c, z, species, more) => c.fx({ type: 'domainStage', ...center(c, z), z, r: z.r, stage: domainStageOf(species), ...more });
const toneOf = (c, e) => { const D = girlDomainOf(e.speciesId), th = c.theme(e); return { look: D.look, tone: D.tone, color: th.main, glow: th.glow }; };

/** 構え（開く前）：頭の上に、その子の見せ場の、小さな形が生まれる。まわりに、その子の粒が集まってくる */
export function domainCastFx(c, e, T, col) {
  const f = c.upAt(e, 0), S = domainStageOf(e.speciesId);
  c.fx({ type: 'domainCast', ...f, z: toneOf(c, e), stage: S, life: T.peak + 0.12 });
  ripples(c, f, col, { n: 3, r: 40, step: 34, gap: T.peak / 3, life: 0.8, width: 4 });
  c.fx({ type: 'wash', color: col, alpha: 0.18, mode: 'edge', life: T.sec, inSec: T.peak * 0.8 });
  c.emit('se', { id: 'domainSwell', tx: e.tx, ty: e.ty, gain: 1, params: { big: 1 } });
}

/** 開く：その子の広がり方で床が変わり、見せ場が立ち上がる。名前は、画面の上の帯（skillName）に出ているので、ここでは効き目だけ */
export function domainOpenFx(c, e, z) {
  if (!seenAt(c, z.cx, z.cy) && !seenAt(c, e.tx, e.ty)) return;
  const S = domainStageOf(e.speciesId), m = c.spot(z.cx, z.cy, 96);
  stage(c, z, e.speciesId, { life: DOMAIN_OPEN.show, from: { x: e.tx - z.cx, y: e.ty - z.cy } });
  c.fx({ type: 'callout', delay: 0.1, x: m.x, y: m.y - 26, text: z.dice ? '吸われる経験値は、賽の目で' : `吸われる経験値 ×${c.domainMul(z)}`, color: z.color, size: 27, life: 2.8, wobble: 0.03 });
  c.fx({ type: 'callout', delay: 0.25, x: m.x, y: m.y + 6, text: z.traits.map((t) => DOMAIN_TRAITS[t].label).join('・'), color: '#ffe6f2', size: 17, life: 2.8 });
  c.fx({ type: 'wash', color: z.color, alpha: 0.2, mode: 'edge', life: DOMAIN_OPEN.show, inSec: 0.2 });
  c.emit('se', { id: 'domainBloom', tx: z.cx, ty: z.cy, gain: 0.8, params: { big: 1 } });
  c.emit('se', { id: 'domainShift', tx: z.cx, ty: z.cy, gain: 1, params: { mat: S.mat } });
  c.exp.holdBusy?.(DOMAIN_OPEN.spread + DOMAIN_OPEN.fade + 0.4);
}

/** 賽の目：振った結果が、その蜜室の倍率になる。床のまん中に、出た目が残る（ui/domain/layer.js の domainDie） */
export function domainDiceFx(c, e, z, delay = 0) {
  const at = z.dice.at;
  if (!seenAt(c, at.x, at.y) && !seenAt(c, e.tx, e.ty)) return;
  const p = c.spot(at.x, at.y, 70), f = c.spot(at.x, at.y), mul = c.domainMul(z), good = z.dice.mul >= 2;
  ripples(c, f, good ? '#ffd36b' : '#9fd0ff', { n: 3, r: 34, step: 30, gap: 0.1, delay, life: 0.7, width: 5 });
  c.fx({ type: 'callout', delay, x: p.x, y: p.y, text: `吸われる経験値 ×${mul}`, color: good ? '#ffd36b' : '#9fd0ff', size: 28, life: 2.4 });
  c.emit('se', { id: 'diceSet', tx: at.x, ty: at.y, gain: 0.9, delay });
}

/** 広がる・縮む（こぼれるほど、広がる子）：ふちの輪が、1 マスぶん動く。床は、layer.js が塗りかえる */
export function domainSwellFx(c, z, d) {
  if (!seenAt(c, z.cx, z.cy)) return;
  const f = c.spot(z.cx, z.cy), T = c.B.tile.size, r0 = (z.r - d + 0.5) * T, r1 = (z.r + 0.5) * T, m = c.spot(z.cx, z.cy, 90);
  for (let i = 0; i < 2; i++) c.fx({ type: 'ring', delay: 0.12 * i, x: f.x, y: f.y, r: r0, r1, shrink: d < 0, squash: 0.5, color: i ? '#ffffff' : z.color, width: i ? 3 : 7, alpha: 0.8, life: 0.7 });
  c.fx({ type: 'callout', x: m.x, y: m.y, text: d > 0 ? '蜜室が、広がった' : '蜜室が、縮んだ！', color: d > 0 ? z.color : '#9fe3ff', size: 20, life: 1.6 });
  c.emit('se', { id: d > 0 ? 'domainShift' : 'domainFold', tx: z.cx, ty: z.cy, gain: 0.6, params: { mat: domainStageOf(z.species).mat } });
}

/** 閉じる：見せ場を、逆回しに。床は、来た順と逆に、もとへ戻る */
export function domainCloseFx(c, z) {
  if (!seenAt(c, z.cx, z.cy)) return;
  const S = domainStageOf(z.species), m = c.spot(z.cx, z.cy, 80);
  stage(c, z, z.species, { life: DOMAIN_OPEN.show * 0.62, back: true });
  c.fx({ type: 'callout', delay: 0.2, x: m.x, y: m.y, text: `蜜室「${z.name}」が、消えた`, color: z.color, size: 22, life: 2.0 });
  c.emit('se', { id: 'domainFold', tx: z.cx, ty: z.cy, gain: 1, params: { mat: S.mat } });
  c.exp.holdBusy?.(0.6);
}

/** 重ねる：二人のあいだに光の糸。もう 1 人の見せ場が、その子の側の半分に立ち上がる */
export function domainJoinFx(c, e, host, z) {
  const g = z.guest, m = c.spot(z.cx, z.cy, 96), S = domainStageOf(e.speciesId);
  if (!seenAt(c, z.cx, z.cy) && !seenAt(c, e.tx, e.ty)) return;
  for (const u of [e, host]) pillar(c, u.tx, u.ty, c.theme(u).main, 0, 0.9, { up: 170, width: 52 });
  thread(c, c.upAt(e, 50), c.upAt(host, 50), g.color, 0.1, 1.2);
  stage(c, { ...g, cx: z.cx, cy: z.cy, r: z.r }, e.speciesId, { delay: 0.3, life: DOMAIN_OPEN.show, shift: { x: g.dir.x * 1.6, y: g.dir.y * 1.6 }, from: { x: e.tx - z.cx, y: e.ty - z.cy } });
  c.fx({ type: 'callout', delay: 0.2, x: m.x, y: m.y - 34, text: `「${z.name}」＋「${g.name}」`, color: g.color, size: 26, life: 2.8, wobble: 0.04 });
  c.fx({ type: 'callout', delay: 0.16, x: m.x, y: m.y + 2, text: `吸われる経験値 ×${c.domainMul(z)}・${z.traits.map((t) => DOMAIN_TRAITS[t].label).join('・')}`, color: '#ffe6f2', size: 15, life: 2.8 });
  c.emit('se', { id: 'domainSwell', tx: e.tx, ty: e.ty, gain: 0.8, params: { big: 0 } });
  c.emit('se', { id: 'domainShift', tx: z.cx, ty: z.cy, gain: 0.95, delay: 0.3, params: { mat: S.mat } });
  c.exp.holdBusy?.(DOMAIN_OPEN.spread + 0.8);
}
/** 重ねていた分が、消える */
export function domainPartFx(c, z, g) {
  if (!seenAt(c, z.cx, z.cy)) return;
  const m = c.spot(z.cx, z.cy, 80);
  stage(c, { ...g, cx: z.cx, cy: z.cy, r: z.r }, g.species, { life: DOMAIN_OPEN.show * 0.62, back: true, shift: { x: g.dir.x * 1.6, y: g.dir.y * 1.6 } });
  c.fx({ type: 'callout', delay: 0.15, x: m.x, y: m.y, text: `「${g.name}」が、消えた`, color: g.color, size: 20, life: 1.8 });
  c.emit('se', { id: 'domainFold', tx: z.cx, ty: z.cy, gain: 0.8, params: { mat: domainStageOf(g.species).mat } });
}

/** 奪い合い：二人の光が、まん中でぶつかって、負けたほうへ押しこまれる → 勝ったほうの見せ場 */
export function domainClashFx(c, { from, host, win, lose, zone, sec, took }) {
  if (!seenAt(c, zone.cx, zone.cy) && !seenAt(c, from.tx, from.ty)) return;
  const wcol = c.theme(win).main, lcol = c.theme(lose).main, a = c.upAt(win, 46), b = c.upAt(lose, 46), m = c.spot(zone.cx, zone.cy, 100);
  c.fx({ type: 'domainClash', from: a, to: b, color: wcol, sub: lcol, z: toneOf(c, win), stage: domainStageOf(win.speciesId), other: { z: toneOf(c, lose), stage: domainStageOf(lose.speciesId) }, life: sec + 0.25 });
  for (const u of [from, host]) { ripples(c, c.upAt(u, 0), c.theme(u).main, { n: 3, r: 44, step: 30, gap: sec / 4, life: 0.8, width: 5 }); }
  c.fx({ type: 'callout', x: m.x, y: m.y - 30, text: '蜜室の奪い合い！', color: '#ffe08a', size: 30, life: sec + 0.4, wobble: 0.06 });
  c.fx({ type: 'callout', delay: sec + 0.1, x: m.x, y: m.y - 30, text: took ? `蜜室「${zone.name}」` : `「${zone.name}」が、守りきった`, color: wcol, size: 30, life: 2.4, wobble: 0.04 });
  c.fx({ type: 'callout', delay: sec + 0.2, x: c.body(lose).x, y: c.head(lose).y - 34, text: '負けて、動けない！', color: '#9fe3ff', size: 20, life: 2.0 });
  c.emit('se', { id: 'domainSwell', tx: zone.cx, ty: zone.cy, gain: 1.05, params: { big: 1 } });
  c.emit('se', { id: 'domainShift', tx: win.tx, ty: win.ty, gain: 0.8, params: { mat: domainStageOf(win.speciesId).mat } });
  c.emit('se', { id: 'domainShift', tx: lose.tx, ty: lose.ty, gain: 0.55, delay: 0.25, params: { mat: domainStageOf(lose.speciesId).mat } });
  c.emit('se', { id: 'domainBloom', tx: zone.cx, ty: zone.cy, gain: 1, delay: sec, params: { big: 1 } });
  if (took) stage(c, zone, win.speciesId, { delay: sec, life: DOMAIN_OPEN.show });
  c.exp.holdBusy?.(sec + (took ? DOMAIN_OPEN.spread : 0) + 0.5);
}
