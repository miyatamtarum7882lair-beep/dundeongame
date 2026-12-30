// File: src/core/util.js
import { freshPick } from './freshPick.js';

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const clamp01 = (v) => clamp(v, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;

// シード付きの乱数（ダンジョン生成など、再現したい場面で使う）
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 小さなイベント通知。ハンドラのエラーで全体が止まらないようにしている
export class Emitter {
  constructor() {
    this.handlers = new Map();
  }

  on(name, fn) {
    if (!this.handlers.has(name)) this.handlers.set(name, new Set());
    this.handlers.get(name).add(fn);
    return () => this.off(name, fn);
  }

  off(name, fn) {
    this.handlers.get(name)?.delete(fn);
  }

  emit(name, ...args) {
    for (const fn of [...(this.handlers.get(name) ?? [])]) {
      try {
        fn(...args);
      } catch (error) {
        console.error(`イベント「${name}」の処理でエラーが起きました`, error);
      }
    }
  }
}

// ---- どこでも使う、小さな道具（2026-12-20：あちこちに同じ物があったので、ここへ） ----
/** 並びから、でたらめに 1 つ（せりふの並びなら、最近言ったものを避ける。freshPick.js） */
export const pick = (a) => freshPick(a);
/** lo 以上・hi 未満の、でたらめな数 */
export const rand = (lo, hi) => lo + Math.random() * (hi - lo);
/** いまの時刻（秒） */
/** 並べかえ（その場で。どの並びも同じ出やすさ）。sort(() => 乱数 - 0.5) は、はじめの並びにかたよるので使わない（2026-12-31） */
export const shuffle = (a, rnd = Math.random) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export const nowSec = () => (globalThis.performance?.now?.() ?? Date.now()) / 1000;
/** 小数 1 けたに丸める */
export const round1 = (v) => Math.round(v * 10) / 10;
/** キャンバスを作れるか（node のテストでは false） */
export const canMake = () => typeof document !== 'undefined';

/** 並びから、でたらめに 1 つ（並びが無いときは undefined） */
export const pickSafe = (a) => (a ? freshPick(a) : undefined);
/** 台詞など：並びなら 1 つ選ぶ。1 つだけなら、そのまま */
export const pickLine = (a) => (Array.isArray(a) ? freshPick(a) : a);
/** 0〜1 を、なめらかに（行きも帰りもゆっくり。2 次） */
export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
/** 0〜1 を、なめらかに（3 次の補間） */
export const smooth = (t) => t * t * (3 - 2 * t);
/** 3 けた区切りの整数 */
export const fmt = (n) => Math.round(n).toLocaleString('ja-JP');
/** 種（文字か数）と番号から、いつも同じ 0〜1 */
export function seeded(seed, k) {
  let h = 2166136261;
  const str = `${seed}:${k}`;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 10000) / 10000;
}
