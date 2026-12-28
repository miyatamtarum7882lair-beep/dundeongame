// File: src/dungeon/climbTime.js
// 梯子の上り下り・高い所から落ちる動き（2026-12-28）。どう動くか（verticalMove）・かかる秒（verticalSec）・その途中の姿（verticalPose）
//   前は、梯子の途中の高さに立って（足もとは空中）、0.12 秒で台の上へ跳んでいた。落ちるときも 0.12 秒で、体が線を引くように下がるだけだった
//   いまは：梯子のマス＝梯子の足もとに立つ。上る＝梯子に手をかけ、横木を 1 本ずつ → ふちをまたいで、台の上へ。
//     下りる＝ふちで背を向けて、横木を 1 本ずつ。落ちる＝ふちを蹴って、弧を描いて落ち、着地で沈む
//   見た目だけ（どのマスにいるか・行けるかは dungeon/levels.js）。描くのは ui/view/vertMotion.js、番の長さは explore/heroActions.js
import { hasLevels, ladderAt, levelAt, stairAt, stairWalk, standLow, standTop } from './levels.js';
import { clamp } from '../core/util.js';

/** 秒：lead 梯子へ寄る・up／down 高さ 1 ごと・over ふちをまたぐ・most 長くても・hop ふちを蹴る高さ（px）・g 落ちる速さの増え方（px／秒²） */
export const CLIMB = { lead: 0.12, up: 0.13, down: 0.105, over: 0.2, most: 1.05, hop: 9, vy: 120, g: 1500, dropMost: 0.75, fromLv: 1.5 };

/**
 * (x0, y0) から (x1, y1) へ動くときの、縦の動き。ふつうに歩ける（段・同じ高さ・離れたマス）なら null
 *   { kind: 'up'｜'down'｜'drop', top, bot（段の数）, wx, wy（梯子の壁の向き） }
 *   落ちるのは、fromLv 段より高い所から（1 段の台を下りるのは、ただの 1 歩）。段をそのまま上り下りするのは、1 マスで何段ぶん下りても、ただの歩き（stairWalk。2026-12-28）
 */
export function verticalMove(map, x0, y0, x1, y1) {
  if (!hasLevels(map) || (x0 === x1 && y0 === y1)) return null;
  const dx = x1 - x0, dy = y1 - y0;
  const far = Math.max(Math.abs(dx), Math.abs(dy));
  if (far > 3) return null;
  const a = ladderAt(map, x0, y0);
  if (a && far === 1 && dx === -a.dx && dy === -a.dy && standLow(map, x1, y1) > a.bot) return { kind: 'up', top: a.top, bot: a.bot, wx: dx, wy: dy };
  const b = ladderAt(map, x1, y1);
  if (b && far === 1 && dx === b.dx && dy === b.dy && standLow(map, x0, y0) > b.bot) return { kind: 'down', top: b.top, bot: b.bot, wx: -dx, wy: -dy };
  if (far === 1 && stairWalk(map, x0, y0, x1, y1) != null) return null;
  const h0 = a ? a.bot : stairAt(map, x0, y0) ? (standTop(map, x0, y0) + standLow(map, x0, y0)) / 2 : levelAt(map, x0, y0);
  const h1 = b ? b.bot : stairAt(map, x1, y1) ? (standTop(map, x1, y1) + standLow(map, x1, y1)) / 2 : levelAt(map, x1, y1);
  return h0 - h1 >= CLIMB.fromLv ? { kind: 'drop', top: h0, bot: h1, wx: 0, wy: 0 } : null;
}

/** ふちを蹴ってから、着地まで（秒）。H：落ちる高さ（px） */
const fallSec = (H) => (CLIMB.vy + Math.sqrt(CLIMB.vy * CLIMB.vy + 2 * CLIMB.g * Math.max(0, H))) / CLIMB.g;

/** その動きにかかる秒。RH：1 段の高さ（px） */
export function verticalSec(m, RH) {
  if (!m) return 0;
  const lv = m.top - m.bot;
  if (m.kind === 'drop') return Math.min(CLIMB.dropMost, fallSec(lv * RH));
  return Math.min(CLIMB.most, CLIMB.lead + CLIMB.over + lv * (m.kind === 'up' ? CLIMB.up : CLIMB.down));
}

const ease = (t) => t * t * (3 - 2 * t);
const LEAN = 0.3;   // 梯子の足もとは、壁からこれだけ手前（マス。ui/relief/stair.js の ladderGL と同じ）
const GRIP = 0.12;  // 体は、梯子のこれだけ手前

/**
 * 途中の姿。k：0〜1。返り値：{ x, y マス（小数）, lift px, face 向き or null, grip 梯子につかまっているか, rung いくつめの横木か（足の左右）, row 描く行 or null }
 *   x0…y1：動く前と後のマス
 */
export function verticalPose(m, x0, y0, x1, y1, k, RH) {
  const t = clamp(k, 0, 1);
  const hi = m.top * RH, lo = m.bot * RH;
  if (m.kind === 'drop') {
    const sec = verticalSec(m, RH), s = t * sec, full = fallSec(hi - lo), q = (s / sec) * full;   // 高すぎる所は、時間を縮めて落ちる
    const y = hi + CLIMB.vy * q - 0.5 * CLIMB.g * q * q;
    return { x: x0 + (x1 - x0) * Math.min(1, t * 1.15), y: y0 + (y1 - y0) * Math.min(1, t * 1.15), lift: Math.max(lo, y), face: null, grip: false, air: true, rung: 0, row: null };
  }
  const sec = verticalSec(m, RH);
  const lx = m.kind === 'up' ? x0 : x1, ly = m.kind === 'up' ? y0 : y1;   // 梯子のマス
  const at = (v) => { const off = 0.5 - (LEAN * (1 - v) + GRIP); return { x: lx + m.wx * off, y: ly + m.wy * off }; };   // v：0 足もと 〜 1 ふち
  const lead = CLIMB.lead / sec, over = CLIMB.over / sec;
  // 上る向きにそろえる（下りるのは、逆再生。ただし、はじめに寄る分が「ふちをまたぐ」になる）
  const u = m.kind === 'up' ? t : 1 - t;
  const rungs = Math.max(3, Math.round((hi - lo) / 16));
  const face = { dx: m.wx, dy: m.wy };
  if (u < lead) { const e = ease(u / lead), p = at(0); return { x: lx + (p.x - lx) * e, y: ly + (p.y - ly) * e, lift: lo, face, grip: false, rung: 0, row: ly }; }
  if (u < 1 - over) {
    const v = (u - lead) / (1 - over - lead);
    const n = v * rungs, i = Math.floor(n), f = n - i;
    const w = Math.min(1, (i + ease(Math.min(1, f * 1.5))) / rungs);   // 横木を 1 本ずつ：上がって、ひと息
    const p = at(w);
    return { ...p, lift: lo + (hi - lo) * w, face, grip: true, rung: i, row: ly };
  }
  const v = (u - (1 - over)) / over, e = ease(v), p = at(1), px = lx + m.wx, py = ly + m.wy;
  return { x: p.x + (px - p.x) * e, y: p.y + (py - p.y) * e, lift: hi + Math.sin(v * Math.PI) * 7, face, grip: false, rung: rungs, row: v < 0.35 ? ly : null };
}
