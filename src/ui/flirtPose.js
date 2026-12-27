// File: src/ui/flirtPose.js
// 誘うしぐさ（skill_sexyPose）の絵を、順番に替える（2026-12-28）。
//   専用の絵がある子は 1 人だけで、ほかの子は、いつも必殺技の絵で代わりに見せていた（1 回の冒険に 160 回ほど、同じ 2 コマ）。
//   かわいいポーズ 2 つ（cute_a・cute_b）がある子は、必殺技の絵 → ポーズ 1 → ポーズ 2 と替える。まだ無い子は、いままでどおり
export const FLIRT_TAG = 'skill_sexyPose';
const OWN = ['skill_signature', 'charm'], CUTE = ['cute_a', 'cute_b'];
const count = new WeakMap();   // 見た目ごとの、次に見せる番号

/**
 * 今回見せる絵のタグ。替えないときは null（いつもの代わりの絵で）
 * @param view 見た目（ui/spriteActor.js）。はじめの番号は、子ごとにずらす（みんなが同時に同じポーズにならないように）
 */
export function flirtTag(view, tags) {
  const cute = CUTE.filter((t) => tags?.[t]);
  if (!cute.length || tags[FLIRT_TAG]) return null;
  const list = [OWN.find((t) => tags[t]), ...cute].filter(Boolean);
  const n = count.get(view) ?? Math.floor((view.life?.seed ?? 0) * list.length);
  count.set(view, n + 1);
  const tag = list[n % list.length], diag = `${tag}_diag`;
  return view.diag === 'down' && view.facing !== 'down' && view.facing !== 'up' && tags[diag] ? diag : tag;   // 斜め前を向いている子は、斜め前の絵で
}
export const isCutePose = (tag) => tag.startsWith('cute_');
