// File: src/data/approach.js
// 敵が動いてから攻める時の、体の動き（2026-12-29）。数だけの表と、時刻から位置・傾きを出す式。DOM には触らない
//   動かすのは battle/combatApproach.js、描くのは dungeon/unit.js（位置）と ui/view/rushMotion.js（傾き・残像）。決まりは docs/enemy-approach.md
import { clamp01, lerp, smooth } from '../core/util.js';

/**
 * 動きの型。sec ＝ base + per × マス数（max まで）。wind：はじめに身を沈める割合・lean：前のめり（ラジアン）・ghosts：残像の数・dust：土ぼこりの量
 *   step  となりへ回りこむ・1 歩寄る　　run  1 つの番に 2 マス以上　　slink にじり寄る　　dash 突進（飛びつく）
 */
export const RUSH = {
  step: { base: 0.09, per: 0.1, max: 0.3, wind: 0, lean: 0.05, ghosts: 0, dust: 0.45 },
  run: { base: 0.08, per: 0.09, max: 0.62, wind: 0, lean: 0.1, ghosts: 2, dust: 0.8 },
  slink: { base: 0.2, per: 0.07, max: 0.55, wind: 0, lean: 0.07, ghosts: 2, dust: 0.4 },
  dash: { base: 0.22, per: 0.045, max: 0.5, wind: 0.32, lean: 0.2, ghosts: 3, dust: 1 }
};
/** すり抜け：光にほどけて、主人公のわきを回りこんで、反対側に現れる。sec：全体・land：姿が戻って、攻撃を始めてよい割合・arc：回りこむ幅（マス） */
export const BLINK = { sec: 0.56, land: 0.86, arc: 0.85 };
/** これより遠い・道の無い所からは、走らずに、光にほどけて現れる（マス） */
export const RUSH_FAR = 9;
/** 主人公が引っぱられる：秒 ＝ base + per × マス数 */
export const DRAG = { base: 0.14, per: 0.08, max: 0.42 };
const RECOIL = 0.12;   // 突進の前に、うしろへ引く量（マス）

export const rushSec = (how, tiles) => { const R = RUSH[how] ?? RUSH.run; return Math.min(R.max, R.base + R.per * Math.max(1, tiles)); };
export const dragSec = (tiles) => Math.min(DRAG.max, DRAG.base + DRAG.per * Math.max(1, tiles));

/** 道すじの、いまの所（マス。0 〜 n。突進の前は、少しマイナス）。k：0〜1 */
export function rushAt(how, k, n) {
  const R = RUSH[how] ?? RUSH.run, t = clamp01(k);
  if (how === 'slink') return n * smooth(t);
  if (!R.wind) return n * (1 - (1 - t) ** (how === 'step' ? 1.5 : 1.25));
  if (t < R.wind) return -RECOIL * Math.sin((t / R.wind) * Math.PI / 2);
  const u = (t - R.wind) / (1 - R.wind);
  return -RECOIL + (n + RECOIL) * (1 - (1 - u) ** 2.2);
}

/** 体の傾きと、つぶれ。sx：画面の左右のどちらへ進むか（−1・0・1）。{ rot, x, y }（x・y は倍率） */
export function rushPose(how, k, sx) {
  const R = RUSH[how] ?? RUSH.run, t = clamp01(k);
  if (R.wind && t < R.wind) { const c = Math.sin((t / R.wind) * Math.PI / 2); return { rot: -sx * 0.35 * R.lean * c, x: 1 + 0.05 * c, y: 1 - 0.08 * c }; }   // 身を沈める
  const u = R.wind ? (t - R.wind) / (1 - R.wind) : t;
  const a = Math.min(1, u * 6) * (1 - smooth(clamp01((u - 0.55) / 0.45)));   // すぐ前のめりになって、着く手前で、起きる
  return { rot: sx * R.lean * a, x: 1 - 0.03 * a, y: 1 + (sx ? 0.02 : 0.05) * a };
}

/**
 * 踏みこみ：となりから攻める時、当たる瞬間に、体ごと前へ出る（棒立ちのまま当たらないように）。
 *   reach：前へ出る量（マス）・back：下がる秒・bump：当たるたびの、もうひと押し・early：はじめから寄り添う（拍の長い技）
 */
export const LUNGE = {
  attack: { reach: 0.3, pull: 0.07, out: 0.075, back: 0.24, bump: 0.05 },
  special: { reach: 0.17, pull: 0, out: 0.22, back: 0.3, bump: 0.05, early: true },
  miss: { reach: 0.42, pull: 0.07, out: 0.12, back: 0.34, bump: 0 }
};
const HOLD = 0.12;   // 最後の一撃のあと、前へ出たままでいる秒

/** 踏みこみの、いまの量（マス。前が＋）。t：はじめからの秒・hits：当たる時刻の並び。終わっていれば null */
export function lungeAt(kind, t, hits) {
  const L = LUNGE[kind] ?? LUNGE.attack, first = hits[0], end = hits[hits.length - 1] + HOLD;
  if (t < 0) return 0;
  if (t >= end + L.back) return null;
  const go = L.early ? Math.max(0, Math.min(first - L.out, 0.05) ) : Math.max(0, first - L.out);   // 前へ出はじめる時刻
  let v;
  if (t < go) v = -L.pull * Math.sin(clamp01(t / Math.max(0.01, go)) * Math.PI / 2);
  else if (t < end) { const u = clamp01((t - go) / L.out); v = lerp(-L.pull * (go > 0 ? 1 : 0), L.reach, 1 - (1 - u) ** 2); }
  else return L.reach * (1 - smooth(clamp01((t - end) / L.back)));
  if (L.bump) for (const h of hits) if (t >= h && t - h < 0.4) v += L.bump * Math.exp(-(t - h) * 11);
  return v;
}
