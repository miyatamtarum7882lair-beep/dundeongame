// File: src/data/girlWebParts.js
// 女の子のウェブの表（girlWebs*.js・girlWebExtras.js・kiwami12.js など）で使う、ノードの効果の書き方
/** 倍率（drain・charm など。key は battle/skillTree.js の webMul） */
export const mul = (key, value) => ({ kind: 'mul', key, value });
/** しくみを開ける印 */
export const flag = (id) => ({ kind: 'flag', id });
/** その技だけの倍率 */
export const skillMul = (skills, value) => ({ kind: 'skillMul', skills, value });
/** 技が当たったとき、ときどき状態異常 */
export const onHit = (skills, status, turns, chance) => ({ kind: 'onHit', skills, status, turns, chance });
/** しくみの数値を変える（balance の girls[子] の path。lim：上限・下限） */
export const cfgAdd = (path, add, lim = {}) => ({ kind: 'cfg', path, add, ...lim });
export const cfgMul = (path, value, lim = {}) => ({ kind: 'cfg', path, mul: value, ...lim });
/** 守りをすり抜ける：防御力を、その割合だけ無視する（2026-12-29。battle/combatDefense.js） */
export const defPierce = (value) => ({ kind: 'defPierce', value });
/** 守りくずし：その技（'any' なら、どの技でも）が当たると、ときどき守りくずれ */
export const defBreak = (skills, chance) => ({ kind: 'defBreak', skills, chance });
/** たまるものが、たまりやすい ／ たまっているほど、吸う量が増える */
export const meterGain = (meter, value) => ({ kind: 'meterGain', meter, value });
export const meterDrain = (meter, per, max = 100) => ({ kind: 'meterDrain', meter, per, max });
/** ノード 1 つ（名前・説明・効果…） */
export const N = (name, desc, ...effects) => ({ name, desc, effects });
/** 状態異常の、説明に使う言い方 */
export const ST = { gazeLocked: '見とれる', weakExposed: '吸われやすくなる', handLed: '脱力する', limp: '骨抜きになる', manaLeak: '我慢がゆるむ', footTamed: '足どめされる', dreamFog: '夢の霧に包まれる' };
