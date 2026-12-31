// File: src/data/indirectSkills.js
// 直接は攻めない技（2026-12-29。docs/skill-kinds.md）：分身・入れ替わり・蜜室・結界・仕掛け・呼び寄せ・構え・祝福。
//   前は、これらの技でも、チャームポイントの絵が画面のまん中に出て、我慢を少し吸っていた。何をした技なのか（分身が出た・蜜室が開いた）が、絵に隠れて伝わらなかった。
//   ここに並べた技は、
//     ・チャームポイントの絵・部位の光・フラッシュバックを出さない（battle/combatIndirect.js の流れに乗る）
//     ・我慢も経験値も減らさない（data/balance.js が、mpRate・expRate を取り除く。よける・クリティカル・溜め・焦らしも、当たりが無いので関係ない）
//     ・種類ごとの、専用の演出（battle/combatIndirect.js）。しくみ（その子の skillHit）は、演出の山で起きる
//   置いた蜜室・結界・霧も、中にいるだけでは、我慢も経験値も減らさない（動きにくい・こぼれやすい・その子の技が強くなる・一時状態 で困らせる）
//   このファイルは何も取り込まない（balance.js・skillKinds.js の両方から使う）

/** 種類ごとの拍（秒）：peak しくみが起きる山・sec 全体の長さ */
export const INDIRECT_TIMING = {
  clone: { peak: 0.75, sec: 2.0 },
  swap: { peak: 0.55, sec: 1.3 },
  domain: { peak: 0.9, sec: 2.6 },
  barrier: { peak: 0.65, sec: 2.0 },
  place: { peak: 0.7, sec: 1.5 },
  call: { peak: 0.5, sec: 1.7 },
  stance: { peak: 0.45, sec: 1.3 },
  bless: { peak: 0.6, sec: 1.6 }
};

/** 技ごと：type 種類・note 頭の上に出す、短いひとこと（何が起きたか。見れば分かるものは、書かない） */
export const INDIRECT = {
  // 分身：本体から分かれ出る
  himeSplit: { type: 'clone' },
  bfClone: { type: 'clone' },
  ofClone: { type: 'clone' },
  yfClone: { type: 'clone' },
  pfSig: { type: 'clone' },
  pfDecoy: { type: 'clone', note: '影を残して、抜け出した' },
  // 入れ替わり・すり抜け・離れて誘う
  himeSwap: { type: 'swap' },
  ofSwap: { type: 'swap' },
  hthSwap: { type: 'swap' },
  bkSlip: { type: 'swap', note: '背中へ、すり抜けた' },
  hthLure: { type: 'swap', note: '離れて、誘っている' },
  lvrShoo: { type: 'swap', note: 'その場所を、とられた' },   // 恋人ねこちゃん（2026-12-31）：主人公のとなりの子・仲間と、入れ替わる
  // 蜜室：9×9 のマップを、その子の場所に変える。魔性の子だけ（2026-12-30。data/girlDomains.js。girlDomain は、みんなで使う 1 つ）
  girlDomain: { type: 'domain' },
  mmCradle: { type: 'domain' },
  vdStage: { type: 'domain' },
  phBed: { type: 'domain' },
  roUmbrella: { type: 'domain' },
  pfGarden: { type: 'domain' },
  // 結界：主人公だけを通さない壁
  wchRoad: { type: 'barrier', note: '1 か所だけ、空いている' },
  hypSway: { type: 'barrier' },
  pldStay: { type: 'barrier' },
  gooCage: { type: 'barrier' },
  casBet: { type: 'barrier' },
  mnRoom: { type: 'barrier' },
  saCage: { type: 'barrier' },
  byBlock: { type: 'barrier' },
  // 仕掛け：床に物を置く・床の物を集める
  hthTrap: { type: 'place', note: '罠を、仕掛けた' },
  wmPuddle: { type: 'place', note: '床が、濡れた' },
  ofTrick: { type: 'place' },
  tmTreat: { type: 'place', note: 'ごほうびを、置いた' },
  dmHoard: { type: 'place' },
  vdCircle: { type: 'place' },
  hsTrace: { type: 'place' },
  // 呼び寄せ：ほかの子を集める・主人公を呼びつける予告
  sqNext: { type: 'call' },
  bgCall: { type: 'call' },
  ckLend: { type: 'call' },
  swClass: { type: 'call' },
  hmCall: { type: 'call' },
  tmCall: { type: 'call' },
  mdaBell: { type: 'call' },   // ご奉仕メイドちゃんのベル（2026-12-31）
  cfThrone: { type: 'call' },
  // 構え・祝福
  hoStance: { type: 'stance' },
  lxSync: { type: 'stance' },
  faBless: { type: 'bless' },
  psBless: { type: 'bless' },
  wsLamb: { type: 'bless' }
};

/** その技が、直接は攻めない技なら、その種類（clone・domain など）。ちがえば null */
export const indirectTypeOf = (skillId) => INDIRECT[skillId]?.type ?? null;
export const isIndirect = (skillId) => Boolean(INDIRECT[skillId]);

// 当たりにかかわる数値。直接は攻めない技からは、ぜんぶ取り除く
const HIT_NUMS = ['hpRate', 'mpRate', 'expRate', 'evade', 'backBonus', 'carelessBonus', 'windup'];
/** 技の数値の表（balance.js の skills）から、直接は攻めない技の、我慢・経験値・よけやすさを取り除く */
export function withoutHits(skills) {
  const out = { ...skills };
  for (const id of Object.keys(INDIRECT)) {
    if (!out[id]) continue;
    out[id] = Object.fromEntries(Object.entries(out[id]).filter(([k]) => !HIT_NUMS.includes(k)));
  }
  return out;
}
