// File: src/data/girlSkillKit.js
// 女の子の技の表（stage1Girls.js〜stage5Girls.js・eastGirls.js・academyGirls.js・summonGirls.js）で使う、技の種類ごとの形と数値
//   技の種類：atk 通常 ／ bind 拘束 ／ single・alt 1 回の技 ／ pose 見せる ／ big 強い技 ／ ask お願い ／ sig 看板の攻め ／ ult・center 最上位技

// ---- ステージ 3 から先：表の「種類」と「部位」だけで決まる ----
const V = { category: 'special' };
export const SE = { bust: 'bustRub', hip: 'hipBounce', foot: 'footPress', hand: 'pamperPat', mouth: 'kissAir' };
export const BIG_SE = { bust: 'pafuDrain', hip: 'hipBounce', foot: 'footPress', hand: 'pamperPat', mouth: 'deepDrainKiss' };
/** 技の定義（書式は data/skills.js の先頭） */
export function defOf(kind, attr) {
  switch (kind) {
    case 'atk': return { category: 'attack', attr, fx: attr === 'mouth' ? 'kiss' : 'embrace', se: SE[attr] };
    case 'bind': return { category: 'bind', attr, fx: 'embrace', se: SE[attr] };
    case 'single': case 'alt': return { ...V, attr, fx: attr === 'mouth' ? 'kiss' : 'embrace', se: SE[attr], motion: 'attack_down' };
    case 'pose': return { ...V, attr, fx: 'pose', se: 'warning', motion: 'charm' };
    case 'big': return { ...V, attr, fx: 'embrace', se: BIG_SE[attr], motion: 'skill_signature', windupSe: 'warning' };
    case 'ult': case 'center': return { ...V, attr, fx: 'embrace', se: BIG_SE[attr], motion: 'skill_signature', windupSe: 'warning', ultimate: true };
    case 'ask': return { ...V, attr, fx: 'pose', se: 'temptAccept', motion: 'charm', resist: 'dodge' };
    default: return null;
  }
}
/** 看板の攻めの定義を作る。P：そのステージの強さを掛ける関数 */
export const sigDefOf = (P) => (attr, label) => ({ ...V, attr, fx: 'pose', se: 'warning', motion: 'skill_signature', windupSe: 'warning',
  setup: { kind: 'strike', pattern: 'charm', charm: attr, delay: 2, mpRate: P(0.12), attr, label, awake: { mpRate: P(0.2) } } });
/** 技の数値（balance の skills に足す） */
export function numsOf(kind) {
  switch (kind) {
    case 'atk': return { hpRate: 0.03, mpRate: 0.045, range: 1 };
    case 'bind': return { mpRate: 0.11, range: 1 };
    case 'single': return { mpRate: 0.07, range: 1 };
    case 'alt': return { mpRate: 0.06, range: 2, evade: 0.2 };
    case 'pose': return { mpRate: 0.05, range: 3, evade: 0.2, allyCharm: 14 };
    case 'big': return { mpRate: 0.46, expRate: 0.05, range: 1 };
    case 'ask': return { mpRate: 0.06, range: 3, evade: 0.1, allyCharm: 18 };
    case 'sig': return { range: 4 };
    case 'ult': return { mpRate: 0.36, expRate: 0.05, range: 1, windup: true, evade: 0.1, allyCharm: 30 };
    case 'center': return { mpRate: 0.62, expRate: 0.07, range: 1 };
    default: return {};
  }
}

// ---- ステージ 1・2：技ごとに、数値を少しずつ変えて書く ----
export const atk = (mp = 0.04) => ({ hpRate: 0.03, mpRate: mp, range: 1 });
export const bind = (mp = 0.1) => ({ mpRate: mp, range: 1 });
export const ranged = (mp, range, charm = 12, evade = 0.2) => ({ mpRate: mp, range, evade, allyCharm: charm });
export const ask = () => ({ mpRate: 0.06, range: 3, evade: 0.1, allyCharm: 18 });
export const center = (mp = 0.62, range = 1) => ({ mpRate: mp, expRate: 0.07, range });
