// File: src/data/domainLooks.js
// 技で床に広がる場所の、模様とひとこと（2026-12-29。描くのは ui/domainView.js・開くのは battle/combatDomain.js）。kind は domainPlace の種類。
//   魔性の子の 9×9 の蜜室は、地形ごと変わるので、ここの模様は使わない（data/girlDomains.js・ui/domain/）
//   motif：床の模様（quilt キルト・planks 舞台の板・lace レース・school 教室の床・bed 布団・parasol 傘・petals 花びら・carpet 玉座のじゅうたん・gold 宝の床・glass 聖堂の床・mist 香り）
//   note：開いたときの、ひとこと（中で何が起きるか。短く）
export const DOMAIN_LOOKS = {
  cradle: { motif: 'quilt', note: '中では、バブ度がたまる' },
  stage: { motif: 'planks', note: '中では、歩くのに 2 ターン' },
  sole: { motif: 'lace', note: '中では、足がもつれる' },
  classroom: { motif: 'school', note: '中で捕まると、まわりの子が育つ' },
  bed: { motif: 'bed', note: '休める……でも、妹が来る' },
  umbrella: { motif: 'parasol', note: '中では、技が強い。出ると濡れる' },
  garden: { motif: 'petals', note: '中では、花にまぎれて身代わり' },
  throne: { motif: 'carpet', note: '前では、歩くのに 2 ターン' },
  seat: { motif: 'carpet', note: null },
  nest: { motif: 'gold', note: '中で捕まると、深く吸われる' },
  chapel: { motif: 'glass', note: '中では、技が強い' },
  scent: { motif: 'mist', note: null }
};
export const domainLookOf = (kind) => DOMAIN_LOOKS[kind] ?? { motif: 'mist', note: null };
/** 開くときに、まん中から外へ 1 マス広がる秒・ふちが立つまでの秒 */
export const DOMAIN_OPEN = { perTile: 0.16, fade: 0.32, edge: 0.45, spread: 0.95, show: 2.0 };
/** 結界の壁：全部の壁が立ちはじめるまでの秒（その子の側から、両回りに）・1 枚が伸びきるまでの秒 */
export const BARRIER_RISE = { spread: 0.5, up: 0.35 };
