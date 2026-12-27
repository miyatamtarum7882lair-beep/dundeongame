// File: src/data/comboParts.js
// 女の子の組み合わせ技の表（girlCombos.js・academyCombos.js）で使う、効果の書き方
export const W = (id, pct = 14) => ({ do: 'weak', id, pct });

export const ST = (id, turns) => ({ do: 'status', id, turns });
