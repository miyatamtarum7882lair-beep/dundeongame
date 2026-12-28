// File: src/core/freshPick.js
// せりふの選び方（2026-12-28）：並びから 1 つ選ぶとき、最近言ったものを避ける
//   前は、毎回まったくのでたらめで、3 つしか無い並びだと、3 回に 1 回は同じ文が続いていた
//   ・並びの半分（切り捨て）まで、いちばん最近言ったものを外して、残りからでたらめに選ぶ。2 つの並びは、かわりばんこになる
//   ・覚えるのは文そのもの。だれが言っても、どの表から出ても、同じ文なら「最近言った」になる
//   ・日本語の文の並びだけ。技の番号や、マス・敵の並びは、これまでどおりのでたらめ（しくみの運には触らない）
//   ・乱数は、これまでと同じく 1 回だけ使う（同じ種の自動プレイで、結果が変わらない）

const KEEP = 4000;              // 覚えておく文の数（多すぎたら、古いものから忘れる）
const said = new Map();         // 文 → 何番目に言ったか（言うたびに、いちばん後ろへ）
let seq = 0;
const isLine = (v) => typeof v === 'string' && /[^\x00-\xff]/.test(v);

/** この文を、いま言った */
export function noteSaid(line) {
  if (!isLine(line)) return line;
  said.delete(line);
  said.set(line, ++seq);
  if (said.size > KEEP) said.delete(said.keys().next().value);
  return line;
}

/** 並びから 1 つ。せりふの並びなら、最近言ったものを避ける（空なら undefined） */
export function freshPick(list) {
  const n = list.length;
  const r = Math.random();
  if (n < 2 || !isLine(list[0])) return list[Math.floor(r * n)];
  const recent = list.map((l) => said.get(l) ?? 0).filter((t) => t > 0).sort((a, b) => b - a).slice(0, n >> 1);
  const after = recent.length ? recent[recent.length - 1] : Infinity;   // これより後に言ったものは、外す
  const pool = recent.length ? list.filter((l) => (said.get(l) ?? 0) < after) : list;
  return noteSaid((pool.length ? pool : list)[Math.floor(r * (pool.length || n))]);
}

/** 順に全部言う並び：しばらく言っていないものを前へ（同じくらいなら、もとの順のまま） */
export const freshOrder = (list) => list.map((l, i) => [said.get(l) ?? 0, i, l]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);

/** 覚えたことを忘れる（テスト用） */
export function forgetSaid() { said.clear(); seq = 0; }
