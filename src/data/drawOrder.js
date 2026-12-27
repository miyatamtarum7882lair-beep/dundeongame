// File: src/data/drawOrder.js
// 描き直す絵を頼む順（2026-12-28。利用者が決めた）。依頼書（tools/sprite-prompts.mjs・idle-pose-docs.mjs・walk8-docs.mjs）が使う。
//   自動プレイ 56 回で、どの絵がどれだけ使われるかを数えて決めた（npm run sim -- --poses）。技の種類ごとの絵は、7 種類を合わせても 1 回の冒険に 5 回ほど
export const DRAW_ORDER = [
  { mark: '①', title: '先に頼む', why: 'ずっと見えている絵と、いちばんよく使う絵', mids: ['idle', 'stand_dirs', 'walk_down', 'walk_side', 'walk_up', 'hit', 'attack_down', 'attack_side', 'skill_signature', 'charm'] },
  { mark: '②', title: '次に頼む', why: 'ここまでそろったら、ゲームに組み込める', mids: ['bind_side', 'bind_down', 'bind_up', 'walk_diag_down', 'walk_diag_up', 'cute', 'skill_tell', 'attack_up', 'skill_sexyPose', 'skill_blowKiss', 'skill_pinkBreath'] },
  { mark: '③', title: 'あとで頼む', why: '出番が少ない。無いあいだは、近い絵で代わりに見せる', mids: ['skill_kiss', 'skill_cast', 'skill_breath', 'skill_stomp', 'skill_hip', 'skill_clone', 'skill_tail', 'skill_carry', 'beg', 'down'] }
];
const RANK = Object.fromEntries(DRAW_ORDER.flatMap((s, i) => s.mids.map((mid, j) => [mid, { i, n: i * 100 + j }])));
export const drawStep = (mid) => DRAW_ORDER[RANK[mid]?.i ?? DRAW_ORDER.length - 1];
export const byDrawOrder = (mids) => [...mids].sort((a, b) => (RANK[a]?.n ?? 999) - (RANK[b]?.n ?? 999));
