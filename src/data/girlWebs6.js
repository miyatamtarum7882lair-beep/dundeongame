// File: src/data/girlWebs5.js
// 最後のステージの 23 人のスキルウェブ（docs/final-girls/design.md。書き方は data/girlWebs5.js と同じ）
//   2026-12-01：表から作る（どのノードも実際に効く：技の吸う量・一時状態・吸う量・絶頂の瞬間）。
//   しくみの数値（cfg）のノードは MECH（固有の道の 1・3 段目と、系統の道の 5 段目を置きかえる）
import { stage5Skills, GIRL5_TABLE as STAGE5_TABLE, STAGE5_SPILL_SKILLS, STAGE5_SPILL_BINDS } from './stage5Girls.js';   // 召喚の子（2026-12-12）も
import { SUMMON_TABLE, DOPPYUN_SKILLS } from './summonGirls.js';
import { mul, cfgAdd, N, ST } from './girlWebParts.js';
import { skillMul, onHit, drains } from './girlWebs5.js';

const skill = (id) => ({ kind: 'skill', id });

/**
 * 表から、ウェブを作る
 *   spec：{ branchNames, favorite, st: [一時状態 1, 一時状態 2], kiwami: 極みの名前, words: [魅力の言葉, 系統の言葉, 固有の言葉] }
 */
function web(id, { branchNames, favorite, st, kiwami, words }) {
  const s = stage5Skills(id);
  const name = (sid) => STAGE5_TABLE[id].skills.find((x) => x[0] === sid)?.[1] ?? sid;
  const singles = STAGE5_TABLE[id].skills.filter((x) => x[3] === 'single').map((x) => x[0]);
  const poses = STAGE5_TABLE[id].skills.filter((x) => x[3] === 'pose').map((x) => x[0]);
  const spills = [...singles, ...s.bindSkills].filter((x) => STAGE5_SPILL_SKILLS.includes(x) || STAGE5_SPILL_BINDS[x]);
  const big = s.skills.find((x) => STAGE5_TABLE[id].skills.find((y) => y[0] === x)?.[3] === 'big');
  const [w1, w2, w3] = words;
  const list = (ids) => ids.map((x) => `「${name(x)}」`).join('');
  const hits = drains(singles).length ? drains(singles) : [s.normalSkill];
  const hitMul = hits.length < singles.length ? 1.3 : 1.2;   // 吸わない技が入っている子は、残りの 1 つを強く
  return {
    branchNames, favorite,
    charm: [
      N(`${w1}のひと押し`, `${list([s.normalSkill, s.bindSkills[0]])}の吸う量 ×1.2`, skillMul([s.normalSkill, s.bindSkills[0]], 1.2)),
      N(`${w1}の誘惑`, `${list([s.normalSkill, singles[0]])}が当たると、3 割の確率で${ST[st[0]]}（1 ターン）`, onHit([s.normalSkill, singles[0]], st[0], 1, 0.3)),
      N(name(s.alt), `技「${name(s.alt)}」を覚える`, skill(s.alt)),
      N(`${w1}の主`, `${list([big])}の吸う量 ×1.3`, skillMul([big], 1.3)),
      N(name(s.ult), `必殺技「${name(s.ult)}」を覚える。絶頂の瞬間の吸い上げ ×1.3`, skill(s.ult), mul('climaxDrain', 1.3))
    ],
    cruel: [
      N(`${w2}の技`, `${list(hits)}の吸う量 ×${hitMul}`, skillMul(hits, hitMul)),
      N(`${w2}の追い打ち`, `${list(singles.slice(0, 2))}が当たると、4 割の確率で${ST[st[1]]}（2 ターン）`, onHit(singles.slice(0, 2), st[1], 2, 0.4)),
      N(`${w2}の拘束`, `${list(s.bindSkills)}の吸う量 ×1.25`, skillMul(s.bindSkills, 1.25)),
      N(`${w2}の大技`, `${list(drains([s.ult, big]))}の吸う量 ×1.2。絶頂の瞬間の吸い上げ ×1.2`, skillMul(drains([s.ult, big]), 1.2), mul('climaxDrain', 1.2)),
      N(`${w2}のこぼさせ上手`, 'こぼれ技でこぼれる量 +0.5 つぶん・こぼれに気づくマス +2（2026-12-01：前は 吸う量 ×1.1）', { kind: 'spillAdd', add: 0.5 }, { kind: 'pickReach', add: 2 })
    ],
    tease: [
      N(`${w3}の見せ場`, `${list(drains([...poses, s.choiceSkill]))}の吸う量 ×1.3`, skillMul(drains([...poses, s.choiceSkill]), 1.3)),
      N(`${w3}の甘い罠`, `${list([s.choiceSkill])}が当たると、半分の確率で吸われやすくなる（2 ターン）`, onHit([s.choiceSkill], 'weakExposed', 2, 0.5)),
      N(`${w3}のこぼし上手`, spills.length ? `${list(spills)}の吸う量 ×1.3` : '吸う量 ×1.05', ...(spills.length ? [skillMul(spills, 1.3)] : [mul('drain', 1.05)])),
      N(`${w3}の目の前の収穫`, '拾ったこぼれで育つ量 ×1.4・こぼれに気づくマス +1（主人公の目の前で、ゆっくり拾って見せる。2026-12-01：前は 絶頂の瞬間 ×1.15）', { kind: 'pickMul', value: 1.4 }, { kind: 'pickReach', add: 1 }),
      N(`${w3}の虜`, `吸う量 ×1.1・${list([big])}が当たると、半分の確率で我慢がゆるむ（3 ターン）（2026-12-01：屈辱を長引かせる）`, mul('drain', 1.1), onHit([big], 'manaLeak', 3, 0.5))
    ],
    complete: N(name(s.center), `新しい技「${name(s.center)}」を覚える。吸う量 ×1.5・絶頂の瞬間 ×1.5`, skill(s.center), mul('drain', 1.5), mul('climaxDrain', 1.5)),
    laps: { 3: N(kiwami, `吸う量 ×1.3・絶頂の瞬間 ×1.3。組み合わせ技 ×1.25`, mul('drain', 1.3), mul('climaxDrain', 1.3), mul('combo', 1.25)) }
  };
}

/**
 * 召喚の子のウェブ（2026-12-12 リワーク）：ほかの子と同じ 3 本の道の形で、中身は「主人公の能力を搾る」ことに寄せる
 *   魅力の道：その子の部位の技（技・必殺技を覚える）
 *   系統の道 → 搾りの道：耐性を搾る量・まとめてどっぴゅん♡（1 つから搾る量・鍛えた攻撃力も）・拘束のはじめに搾る回数
 *   固有の道：その子の看板のしくみ（MECH の 2 つ）・レベルのひと口・会心率も搾る・虜
 *   中央：中央の技・吸う量 ×1.5・絶頂 ×1.5・耐性を搾る量 +50%
 */
function summonWeb(id, { branchNames, favorite, st, kiwami, words }, mech) {
  const s = stage5Skills(id);
  const name = (sid) => STAGE5_TABLE[id].skills.find((x) => x[0] === sid)?.[1] ?? sid;
  const singles = STAGE5_TABLE[id].skills.filter((x) => x[3] === 'single' && !DOPPYUN_SKILLS.has(x[0])).map((x) => x[0]);
  const dop = STAGE5_TABLE[id].skills.find((x) => DOPPYUN_SKILLS.has(x[0]))?.[0];
  const big = s.skills.find((x) => STAGE5_TABLE[id].skills.find((y) => y[0] === x)?.[3] === 'big');
  const [w1, , w3] = words;
  const list = (ids) => ids.filter(Boolean).map(name).join('・');
  const tail = SUMMON_TABLE[id]?.tail;
  return {
    branchNames: { ...branchNames, cruel: tail ? 'しっぽの吸い口の道' : 'ぴゅっぴゅの道' }, favorite,
    charm: [
      N(`${w1}のひと押し`, `${list([s.normalSkill, s.bindSkills[0]])}の吸う量 ×1.25`, skillMul([s.normalSkill, s.bindSkills[0]], 1.25)),
      N(`${w1}の誘惑`, `${list([s.normalSkill, singles[0]])}が当たると、3 割の確率で${ST[st[0]]}（2 ターン）`, onHit([s.normalSkill, singles[0]], st[0], 2, 0.3)),
      N(name(s.alt), `技「${name(s.alt)}」を覚える`, skill(s.alt)),
      N(`${w1}の主`, `${list([big, ...singles])}の吸う量 ×1.35`, skillMul([big, ...singles], 1.35)),
      N(name(s.ult), `必殺技「${name(s.ult)}」を覚える。絶頂の瞬間の吸い上げ ×1.3`, skill(s.ult), mul('climaxDrain', 1.3))
    ],
    cruel: [
      N(tail ? 'しっぽの吸い口' : 'ぴゅっぴゅ上手', '技が当たるたび・拘束のはじめに搾る耐性 +50%', cfgAdd('kit.squeezeMul', 0.5, { max: 3 })),
      N('まとめて、もっと', `${list([dop])}で、耐性 1 つから搾る量 +4`, cfgAdd('kit.doppyunPer', 4, { max: 20 })),
      N('拘束でも、ぴゅっぴゅ', '拘束のはじめに、耐性を搾る回数 +1', cfgAdd('kit.bindSqueeze', 1, { max: 3 })),
      N('力ごと、どっぴゅん', `${list([dop])}で、鍛えた攻撃力も 2 段いっしょに搾る。${list([dop])}の吸う量 ×1.5`, cfgAdd('kit.doppyunAtk', 2, { max: 6 }), skillMul([dop], 1.5)),
      mech[2] ?? N('搾りの極み', '耐性を搾る量 +50%', cfgAdd('kit.squeezeMul', 0.5, { max: 3 }))
    ],
    tease: [
      mech[0] ?? N(`${w3}の見せ場`, `${list([s.choiceSkill])}の吸う量 ×1.3`, skillMul([s.choiceSkill], 1.3)),
      N('レベルのひと口', '技が当たるたびに、2 割の確率で、レベルをひと口もらう（目の前で、数字が移る）', cfgAdd('kit.levelSip', 0.2, { max: 0.6 })),
      mech[1] ?? N(`${w3}の甘い罠`, `${list([s.choiceSkill])}が当たると、半分の確率で吸われやすくなる（2 ターン）`, onHit([s.choiceSkill], 'weakExposed', 2, 0.5)),
      N('会心ごと、どっぴゅん', `${list([dop])}で、鍛えた会心率も 2 段いっしょに搾る`, cfgAdd('kit.doppyunCrit', 2, { max: 6 })),
      N(`${w3}の虜`, `吸う量 ×1.15・${list([big])}が当たると、半分の確率で我慢がゆるむ（3 ターン）`, mul('drain', 1.15), onHit([big], 'manaLeak', 3, 0.5))
    ],
    complete: N(name(s.center), `新しい技「${name(s.center)}」を覚える。吸う量 ×1.5・絶頂の瞬間 ×1.5・耐性を搾る量 +50%`, skill(s.center), mul('drain', 1.5), mul('climaxDrain', 1.5), cfgAdd('kit.squeezeMul', 0.5, { max: 3.5 })),
    laps: { 3: N(kiwami, `吸う量 ×1.3・絶頂の瞬間 ×1.3。組み合わせ技 ×1.25。まとめてどっぴゅん♡で搾る量 +4`, mul('drain', 1.3), mul('climaxDrain', 1.3), mul('combo', 1.25), cfgAdd('kit.doppyunPer', 4, { max: 24 })) }
  };
}

const SPEC = {
  queenSucc: { branchNames: { charm: '足裏の道', cruel: 'サキュバスの道', tease: '命令の道' }, favorite: ['skill', 'bind'], st: ['footTamed', 'gazeLocked'], kiwami: '女王の極み', words: ['ヒール', '女王', '命令'] },
  hushCat: { branchNames: { charm: '唇の道', cruel: '魔物娘の道', tease: 'ないしょの道' }, favorite: ['skill', 'bind'], st: ['gazeLocked', 'handLed'], kiwami: 'ないしょの極み', words: ['ねこの舌', '猫娘', 'ないしょ'] },
  dragonMiko: { branchNames: { charm: '胸の道', cruel: '魔物娘の道', tease: '宝物庫の道' }, favorite: ['bind', 'skill'], st: ['limp', 'gazeLocked'], kiwami: '竜の極み', words: ['竜の胸', '竜娘', '宝物庫'] },
  lickOnee: { branchNames: { charm: '舌の道', cruel: 'おねえさんの道', tease: '想像の道' }, favorite: ['gaze', 'skill'], st: ['gazeLocked', 'manaLeak'], kiwami: '見せなめの極み', words: ['舌', 'お姉さん', '想像'] },
  dropoutMage: { branchNames: { charm: '胸の道', cruel: '学園の道', tease: '失敗魔法の道' }, favorite: ['skill', 'bind'], st: ['weakExposed', 'limp'], kiwami: '大失敗の極み', words: ['ローブの胸', '魔導師', '失敗魔法'] },
  crestGal: { branchNames: { charm: '胸の道', cruel: 'ギャルの道', tease: '淫紋の道' }, favorite: ['skill', 'gaze'], st: ['weakExposed', 'manaLeak'], kiwami: '淫紋の極み', words: ['ビキニの胸', 'ギャル', '淫紋'] },
  fallingAngel: { branchNames: { charm: '胸の道', cruel: '小悪魔の道', tease: '借りの道' }, favorite: ['bind', 'skill'], st: ['handLed', 'limp'], kiwami: '堕天の極み', words: ['天使の胸', '天使', '借り'] },
  scentBunny: { branchNames: { charm: '胸の道', cruel: 'バニーの道', tease: '香りの道' }, favorite: ['bind', 'gaze'], st: ['dreamFog', 'manaLeak'], kiwami: '香りの極み', words: ['香る胸', 'バニー', '残り香'] },
  squatBunny: { branchNames: { charm: 'お尻の道', cruel: 'バニーの道', tease: '順番待ちの道' }, favorite: ['bind', 'skill'], st: ['limp', 'footTamed'], kiwami: '特等席の極み', words: ['お尻', 'バニーメイド', '順番待ち'] },
  whiteSucc: { branchNames: { charm: '胸の道', cruel: 'サキュバスの道', tease: '清めの道' }, favorite: ['skill', 'bind'], st: ['weakExposed', 'handLed'], kiwami: '純白の極み', words: ['白い胸', '純白', '清め'] },
  bellGirl: { branchNames: { charm: '胸の道', cruel: 'アイドルの道', tease: '鈴の道' }, favorite: ['skill', 'gaze'], st: ['gazeLocked', 'footTamed'], kiwami: '鈴の極み', words: ['揺れる胸', '鈴の子', '鈴'] },
  crowdOnee: { branchNames: { charm: 'お尻の道', cruel: 'おねえさんの道', tease: '人混みの道' }, favorite: ['bind', 'skill'], st: ['limp', 'weakExposed'], kiwami: '満員の極み', words: ['お尻', 'お姉さん', '人混み'] },
  copyImp: { branchNames: { charm: '唇と胸の道', cruel: '小悪魔の道', tease: '魅了の道' }, favorite: ['skill', 'bind'], st: ['gazeLocked', 'weakExposed'], kiwami: '小悪魔の極み', words: ['ちゅー', '小悪魔', '魅了'] },
  prefect: { branchNames: { charm: '唇と胸の道', cruel: '学園の道', tease: '違反ノートの道' }, favorite: ['bind', 'gaze'], st: ['gazeLocked', 'handLed'], kiwami: '規律の極み', words: ['指導の唇', '委員長', '違反ノート'] },
  clawFiend: { branchNames: { charm: '胸と足の道', cruel: 'サキュバスの道', tease: '献上の道' }, favorite: ['bind', 'skill'], st: ['limp', 'footTamed'], kiwami: '玉座の極み', words: ['爪と胸', '大悪魔', '献上'] },
  collarImp: { branchNames: { charm: '唇の道', cruel: '小悪魔の道', tease: '首輪の道' }, favorite: ['bind', 'skill'], st: ['handLed', 'gazeLocked'], kiwami: '飼い主の極み', words: ['甘噛み', '小悪魔', '首輪'] },
  rainOnee: { branchNames: { charm: '胸の道', cruel: 'おねえさんの道', tease: '雨の道' }, favorite: ['bind', 'gaze'], st: ['limp', 'manaLeak'], kiwami: '雨宿りの極み', words: ['濡れた胸', 'お姉さん', '雨'] },
  pirate: { branchNames: { charm: '手の道', cruel: 'シーフの道', tease: '略奪の道' }, favorite: ['skill', 'bind'], st: ['handLed', 'weakExposed'], kiwami: '総取りの極み', words: ['早業', '女海賊', '略奪'] },
  seniorWitch: { branchNames: { charm: '胸の道', cruel: '学園の道', tease: '授業の道' }, favorite: ['bind', 'gaze'], st: ['gazeLocked', 'weakExposed'], kiwami: '教鞭の極み', words: ['上級生の胸', '上級生', '授業'] },
  bully: { branchNames: { charm: '胸と手の道', cruel: '学園の道', tease: 'いじめの道' }, favorite: ['skill', 'bind'], st: ['weakExposed', 'footTamed'], kiwami: 'いじめの極み', words: ['セーターの胸', 'いじめっ子', 'あだ名'] },
  peachHorn: { branchNames: { charm: '唇と胸の道', cruel: 'サキュバスの道', tease: 'ベッドの道' }, favorite: ['bind', 'gaze'], st: ['limp', 'dreamFog'], kiwami: '甘やかしの極み', words: ['唇と胸', '姉', 'ベッド'] },
  violetHorn: { branchNames: { charm: '胸と手の道', cruel: 'サキュバスの道', tease: '吸い上げの道' }, favorite: ['bind', 'skill'], st: ['handLed', 'manaLeak'], kiwami: '吸い上げの極み', words: ['指先', '妹', '吸い上げ'] },
  pinkSaint: { branchNames: { charm: '胸と唇の道', cruel: 'サキュバスの道', tease: '台帳の道' }, favorite: ['bind', 'skill'], st: ['gazeLocked', 'limp'], kiwami: '総決算の極み', words: ['胸と唇', '聖女', '台帳'] },
  // 召喚の子（2026-12-12。data/summonGirls.js）
  tongueFiend: { branchNames: { charm: '舌の道', cruel: '大悪魔の道', tease: 'レベル移しの道' }, favorite: ['bind', 'skill'], st: ['manaLeak', 'gazeLocked'], kiwami: '舐め尽くしの極み', words: ['長い舌', '大悪魔', 'レベル移し'] },
  hornNun: { branchNames: { charm: '胸の道', cruel: '背教の道', tease: '懺悔の道' }, favorite: ['bind', 'skill'], st: ['weakExposed', 'limp'], kiwami: '背教の極み', words: ['ヴェールの胸', 'シスター', '罪'] },
  goldEmpress: { branchNames: { charm: '胸と脚の道', cruel: '女帝の道', tease: '買い取りの道' }, favorite: ['bind', 'skill'], st: ['handLed', 'weakExposed'], kiwami: '黄金の極み', words: ['毛皮の胸', '女帝', '値札'] },
  throneHips: { branchNames: { charm: 'お尻の道', cruel: '玉座の道', tease: '入れ替わりの道' }, favorite: ['bind', 'skill'], st: ['limp', 'footTamed'], kiwami: '玉座の極み', words: ['大きなお尻', '玉座', '入れ替わり'] },
  roseBride: { branchNames: { charm: '胸の道', cruel: '花嫁の道', tease: '誓いの道' }, favorite: ['bind', 'gaze'], st: ['gazeLocked', 'dreamFog'], kiwami: '永遠の誓いの極み', words: ['花嫁の胸', '花嫁', 'メロメロ'] },
  moonWolf: { branchNames: { charm: '胸と手の道', cruel: '狼の道', tease: '写しの道' }, favorite: ['bind', 'skill'], st: ['gazeLocked', 'handLed'], kiwami: 'アルバムの極み', words: ['レースの胸', '狼', '写し'] },
  tailMaw: { branchNames: { charm: '口の道', cruel: 'サキュバスの道', tease: '尾の口の道' }, favorite: ['bind', 'skill'], st: ['limp', 'manaLeak'], kiwami: '底なしの極み', words: ['ふたつの口', 'サキュバス', '尾の口'] },
  // 東洋の町の子（2026-12-15。data/eastGirls.js）
  sealNymph: { branchNames: { charm: 'お尻の道', cruel: '魔物娘の道', tease: 'おあずけの道' }, favorite: ['skill', 'bind'], st: ['manaLeak', 'footTamed'], kiwami: 'おあずけの極み', words: ['羽衣のお尻', '仙女', 'おあずけ'] },
  yuFox: { branchNames: { charm: '胸とお尻の道', cruel: '魔物娘の道', tease: '分身の道' }, favorite: ['bind', 'skill'], st: ['gazeLocked', 'dreamFog'], kiwami: '九尾の極み', words: ['着物の胸', '九尾', '分身'] },
  fallenPaladin: { branchNames: { charm: '口と手の道', cruel: '堕ちた冒険者の道', tease: '指わっかの道' }, favorite: ['gaze', 'skill'], st: ['weakExposed', 'gazeLocked'], kiwami: 'わっかの極み', words: ['舌と指', '聖騎士', '指わっか'] },
  nurseImp: { branchNames: { charm: '胸と手の道', cruel: '小悪魔の道', tease: '注射の道' }, favorite: ['skill', 'bind'], st: ['weakExposed', 'manaLeak'], kiwami: '投薬の極み', words: ['ナースの胸', 'ナース', 'おくすり'] },
  pandaMaid: { branchNames: { charm: '足の道', cruel: 'メイドの道', tease: 'お世話の道' }, favorite: ['bind', 'skill'], st: ['footTamed', 'limp'], kiwami: 'お世話の極み', words: ['パンストの足', 'お世話係', 'ちっちゃく'] },
  goldBikini: { branchNames: { charm: '胸と手の道', cruel: 'ギャルの道', tease: 'カリカリの道' }, favorite: ['skill', 'bind'], st: ['handLed', 'weakExposed'], kiwami: 'ざこの極み', words: ['金ビキニの胸', 'ギャル', '先っぽ'] },
  // サキュバス学園の子（2026-12-18。data/academyGirls.js）
  hipSwayDancer: { branchNames: { charm: 'お尻の道', cruel: '学園の道', tease: '腰振りの道' }, favorite: ['skill', 'gaze'], st: ['gazeLocked', 'limp'], kiwami: '艶舞の極み', words: ['舞姫のお尻', '舞姫', '腰振り'] },
  brushSensei: { branchNames: { charm: '口と手の道', cruel: '学園の道', tease: '淫紋の道' }, favorite: ['skill', 'bind'], st: ['weakExposed', 'manaLeak'], kiwami: '淫紋の極み', words: ['舌と筆', '書道教師', '淫紋'] },
  cleavageWitch: { branchNames: { charm: '胸の道', cruel: 'サキュバスの道', tease: '谷間の道' }, favorite: ['bind', 'skill'], st: ['dreamFog', 'limp'], kiwami: '谷間の極み', words: ['魔女の谷間', '魔女', '谷間'] },
  kissmarkCheer: { branchNames: { charm: '口と胸の道', cruel: 'アイドル・プリンセスの道', tease: '吸い口の道' }, favorite: ['skill', 'gaze'], st: ['gazeLocked', 'weakExposed'], kiwami: 'キスマークの極み', words: ['応援団長の唇', '応援団長', '吸い口'] },
  toeGymnast: { branchNames: { charm: '足の道', cruel: '学園の道', tease: '足指の道' }, favorite: ['bind', 'skill'], st: ['footTamed', 'handLed'], kiwami: '足指の極み', words: ['白いタイツの足', '新体操部', '足指'] },
  padlockMaid: { branchNames: { charm: '胸と手の道', cruel: 'メイドの道', tease: '南京錠の道' }, favorite: ['bind', 'skill'], st: ['manaLeak', 'gazeLocked'], kiwami: '南京錠の極み', words: ['つないだ手', '地雷メイド', '南京錠'] },
  heartHandsMaid: { branchNames: { charm: '胸と手の道', cruel: 'メイドの道', tease: 'お手々の道' }, favorite: ['skill', 'bind'], st: ['handLed', 'manaLeak'], kiwami: 'お手々の極み', words: ['ハートのお手々', 'メイド', 'お手々'] },
  hipDropNurse: { branchNames: { charm: '胸とお尻の道', cruel: 'おねえさんの道', tease: 'ヒップドロップの道' }, favorite: ['skill', 'bind'], st: ['limp', 'gazeLocked'], kiwami: 'ヒップドロップの極み', words: ['先生のお尻', '保健の先生', 'ヒップドロップ'] },
  lickClerk: { branchNames: { charm: '口と胸の道', cruel: '小悪魔の道', tease: '舐めあげの道' }, favorite: ['skill', 'bind'], st: ['weakExposed', 'manaLeak'], kiwami: '舐めあげの極み', words: ['購買部の舌', '購買部', '舐めあげ'] },
  candyBunny: { branchNames: { charm: '口と胸の道', cruel: 'バニーの道', tease: '飴玉の道' }, favorite: ['bind', 'skill'], st: ['dreamFog', 'limp'], kiwami: '飴玉の極み', words: ['うさぎのくちびる', '飼育委員', '飴玉'] },
  stockingHonor: { branchNames: { charm: '胸と足の道', cruel: '学園の道', tease: 'ストッキングの道' }, favorite: ['skill', 'bind'], st: ['footTamed', 'weakExposed'], kiwami: 'ストッキングの極み', words: ['黒いストッキング', '優等生', 'ストッキング'] },
  flickRunner: { branchNames: { charm: '手と口の道', cruel: '学園の道', tease: 'でこぴんの道' }, favorite: ['skill', 'gaze'], st: ['handLed', 'limp'], kiwami: 'でこぴんの極み', words: ['陸上部の指', '陸上部', 'でこぴん'] },
  fanserviceIdol: { branchNames: { charm: '胸と手の道', cruel: 'アイドルの道', tease: 'ファンサの道' }, favorite: ['skill', 'gaze'], st: ['gazeLocked', 'handLed'], kiwami: 'ファンサの極み', words: ['アイドルの指先', '軽音部アイドル', 'ファンサ'] },
  pressChemist: { branchNames: { charm: '胸の道', cruel: '学園の道', tease: '乳圧の道' }, favorite: ['skill', 'bind'], st: ['limp', 'weakExposed'], kiwami: '乳圧の極み', words: ['ラテックスの胸', '化学部長', '乳圧'] },
  pafuMaid: { branchNames: { charm: '胸の道', cruel: 'メイドの道', tease: 'ぱふぱふの道' }, favorite: ['skill', 'bind'], st: ['dreamFog', 'manaLeak'], kiwami: 'ぱふぱふの極み', words: ['ぱふぱふの胸', 'メイド喫茶', 'ぱふぱふ'] },
  thighSensei: { branchNames: { charm: '足の道', cruel: 'おねえさんの道', tease: '太ももの道' }, favorite: ['bind', 'skill'], st: ['footTamed', 'limp'], kiwami: '太ももの極み', words: ['タイツの太もも', '古文教師', '太もも'] },
  heartbeatLibrarian: { branchNames: { charm: '胸の道', cruel: '学園の道', tease: '心音の道' }, favorite: ['skill', 'gaze'], st: ['dreamFog', 'gazeLocked'], kiwami: '心音の極み', words: ['ニットの胸', '図書委員', '心音'] },
  stringSensei: { branchNames: { charm: '口と手の道', cruel: 'おねえさんの道', tease: '糸引きの道' }, favorite: ['skill', 'bind'], st: ['handLed', 'weakExposed'], kiwami: '糸引きの極み', words: ['先生の指先', '数学教師', '糸引き'] },
  // 4 回目（2026-12-19）
  bustPresident: { branchNames: { charm: '胸と手の道', cruel: '学園の道', tease: '天秤の道' }, favorite: ['skill', 'gaze'], st: ['gazeLocked', 'weakExposed'], kiwami: '天秤の極み', words: ['会長の胸', '生徒会長', '天秤'] },
  kneadKickSwimmer: { branchNames: { charm: '手と足の道', cruel: '学園の道', tease: 'ほぐし蹴りの道' }, favorite: ['skill', 'bind'], st: ['handLed', 'limp'], kiwami: 'ほぐし蹴りの極み', words: ['水泳部の手と脚', '水泳部', 'ほぐし蹴り'] },
  bosomMiko: { branchNames: { charm: '胸の道', cruel: '魔物娘の道', tease: '懐の道' }, favorite: ['bind', 'skill'], st: ['dreamFog', 'manaLeak'], kiwami: '懐の極み', words: ['狐巫女の懐', '狐巫女', '懐'] },
  thighClampAdventurer: { branchNames: { charm: '足の道', cruel: '堕ちた冒険者の道', tease: '太もも挟みの道' }, favorite: ['bind', 'skill'], st: ['footTamed', 'limp'], kiwami: '太もも挟みの極み', words: ['冒険部の太もも', '冒険部', '太もも挟み'] },
  liftGal: { branchNames: { charm: '足と胸の道', cruel: 'ギャルの道', tease: 'リフティングの道' }, favorite: ['skill', 'gaze'], st: ['footTamed', 'gazeLocked'], kiwami: 'リフティングの極み', words: ['ギャルの素足', '臨海ギャル', 'リフティング'] },
  // ---- 花ひらく水の都（2026-12-30。data/lagoonGirls.js） ----
  sweetsBunny: { branchNames: { charm: 'お尻と口の道', cruel: 'バニーの道', tease: 'お菓子の道' }, favorite: ['skill','bind'], st: ['limp','weakExposed'], kiwami: 'あーんの極み', words: ['売り子の腰つき','菓子舟のバニー','お菓子'] },
  shoeCat: { branchNames: { charm: '足と口の道', cruel: 'メイドの道', tease: 'くぐり抜けの道' }, favorite: ['bind','skill'], st: ['footTamed','gazeLocked'], kiwami: '脱げない靴の極み', words: ['つま先','橋下のメイド','くぐり抜け'] },
  beddingOnee: { branchNames: { charm: '胸と口の道', cruel: 'おねえさんの道', tease: '寝ごこちの道' }, favorite: ['bind','gaze'], st: ['dreamFog','limp'], kiwami: '朝寝坊の極み', words: ['寝起きの抱っこ','お姉さん','天蓋'] },
  powderImp: { branchNames: { charm: 'お尻の道', cruel: '小悪魔の道', tease: 'おしろいの道' }, favorite: ['skill','gaze'], st: ['gazeLocked','weakExposed'], kiwami: '粉雪の極み', words: ['お化粧の後ろ姿','小悪魔','おしろい'] },
  jewelSeer: { branchNames: { charm: '手と胸の道', cruel: 'アイドル・プリンセスの道', tease: '占いの道' }, favorite: ['skill','gaze'], st: ['dreamFog','gazeLocked'], kiwami: '予言の極み', words: ['指輪の指先','占い師','宝石'] },
  rougeVampire: { branchNames: { charm: '口と手の道', cruel: 'サキュバスの道', tease: '紅の道' }, favorite: ['bind','skill'], st: ['manaLeak','weakExposed'], kiwami: '晩餐の極み', words: ['紅い唇','吸血鬼','紅の跡'] },
  tapeCat: { branchNames: { charm: '手とお尻の道', cruel: 'メイドの道', tease: '採寸の道' }, favorite: ['skill','bind'], st: ['handLed','limp'], kiwami: 'お仕立ての極み', words: ['巻き尺の手','採寸のメイド','採寸'] },
  windupLady: { branchNames: { charm: '足の道', cruel: 'アイドル・プリンセスの道', tease: 'おめかしの道' }, favorite: ['gaze','skill'], st: ['gazeLocked','footTamed'], kiwami: '飾り棚の極み', words: ['令嬢の靴先','令嬢','おめかし'] },
  nailArtist: { branchNames: { charm: '手の道', cruel: 'おねえさんの道', tease: 'お手入れの道' }, favorite: ['bind','skill'], st: ['handLed','manaLeak'], kiwami: '桃色の極み', words: ['塗りたての指','お姉さん','お手入れ'] },
  ferryCaptain: { branchNames: { charm: '足とお尻の道', cruel: 'アイドル・プリンセスの道', tease: '渡し舟の道' }, favorite: ['bind','gaze'], st: ['limp','footTamed'], kiwami: '最終便の極み', words: ['船長の立ち姿','船長','出航の合図'] },
  roseWitch: { branchNames: { charm: '口と胸の道', cruel: 'サキュバスの道', tease: '薔薇の道' }, favorite: ['skill','gaze'], st: ['dreamFog','manaLeak'], kiwami: '満開の極み', words: ['花びらの唇','魔女','薔薇'] },
  wrapBunny: { branchNames: { charm: '足と手の道', cruel: 'バニーの道', tease: 'リボンの道' }, favorite: ['gaze','bind'], st: ['handLed','footTamed'], kiwami: 'ちょう結びの極み', words: ['リボンの足もと','花束のバニー','リボン'] },
  railingGal: { branchNames: { charm: '足と手の道', cruel: 'ギャルの道', tease: '通せんぼの道' }, favorite: ['skill','gaze'], st: ['footTamed','gazeLocked'], kiwami: '通せんぼの極み', words: ['組んだ脚','ギャル','通せんぼ'] },
  flowerWolf: { branchNames: { charm: '手と口の道', cruel: '魔物娘の道', tease: 'じゃれつきの道' }, favorite: ['bind','skill'], st: ['limp','handLed'], kiwami: '満月の極み', words: ['狼の抱きつき','狼','花冠'] },
  parasolSuccubus: { branchNames: { charm: 'お尻と胸の道', cruel: 'サキュバスの道', tease: '手まねきの道' }, favorite: ['gaze','bind'], st: ['gazeLocked','dreamFog'], kiwami: '散歩の極み', words: ['日傘の後ろ姿','サキュバス','手まねき'] }
};

// しくみの数値のノード（2026-12-05。battle/girls/stage5/ が読む balance.girls[子].kit）。数値は仮
//   1 つ目 → 固有の道の 1 段目、2 つ目 → 固有の道の 3 段目、3 つ目 → 系統の道の 5 段目
const MECH = {
  queenSucc: [N('長い命令', '命令が 1 ターン長い', cfgAdd('kit.orderTurns', 1, { max: 4 })), N('従順の味', '従順 1 つごとの吸う量 +3%', cfgAdd('kit.obeyDrain', 0.03, { max: 0.25 })), N('早い玉座', '足置きの玉座に必要な従順 -1', cfgAdd('kit.bigAt', -1, { min: 3 }))],
  hushCat: [N('ふたりきりの味', '仲間の目が届かないときの吸う量 +20%', cfgAdd('kit.hiddenMul', 0.2, { max: 2.5 })), N('移り香', '戻ったとき、仲間に移る穢れ +2', cfgAdd('kit.kegareBack', 2, { max: 9 })), N('深い秘密', 'ふたりだけの秘密で、仲間に移る穢れ +3', cfgAdd('kit.bigKegare', 3, { max: 15 }))],
  dragonMiko: [N('広い巣', '巣の広さ +1', cfgAdd('kit.nestR', 1, { max: 4 })), N('宝の重み', '宝物 1 つごとの吸う量 +1%', cfgAdd('kit.hoardDrain', 0.01, { max: 0.06 })), N('巣ごもり', '巣の中の拘束の吸う量 +20%', cfgAdd('kit.nestBindMul', 0.2, { max: 2.5 }))],
  lickOnee: [N('ありありと', '見せなめ 1 回でたまる想像 +1', cfgAdd('kit.imaginePerShot', 1, { max: 4 })), N('耳元の想像', '耳をふさがれているときの想像のたまり方 +50%', cfgAdd('kit.earMul', 0.5, { max: 4 })), N('口に染みる', '口に弱くなるまでの想像 -2', cfgAdd('kit.weakEvery', -2, { min: 4 }))],
  dropoutMage: [N('ほどけない封印', '失敗の封印が 1 ターン長い', cfgAdd('kit.sealTurns', 1, { max: 6 })), N('ずっと小さく', '小さくなあれが 1 ターン長い', cfgAdd('kit.shrinkTurns', 1, { max: 6 }))],
  fallingAngel: [N('すぐの取り立て', '取り立てに来る借りの割合 -10%', cfgAdd('kit.debtAt', -0.1, { min: 0.3 })), N('厳しい取り立て', '取り立てで吸う量 +50%', cfgAdd('kit.collectMul', 0.5, { max: 4 })), N('施し上手', '取り立てまでの施しの回数 -1', cfgAdd('kit.maxGifts', -1, { min: 2 }))],
  scentBunny: [N('残る香り', '残り香が 2 ターン長い', cfgAdd('kit.trailTurns', 2, { max: 12 })), N('濃い香り', '香りの中の濃さ +4', cfgAdd('kit.densityPerTurn', 4, { max: 24 })), N('香りの誘い', '誘いに乗ったときの吸う量 +25%', cfgAdd('kit.askMul', 0.25, { max: 2.5 }))],
  whiteSucc: [N('深い清め', '清めで和らぐ弱さ +3', cfgAdd('kit.cleanseWeak', 3, { max: 20 })), N('早く満ちる器', '器が満ちるまで -5', cfgAdd('kit.vesselMax', -5, { min: 10 }))],
  bellGirl: [N('もうひとつの鈴', '付けられる鈴 +1', cfgAdd('kit.bellMax', 1, { max: 6 }))],
  crowdOnee: [N('もっと混む', '人混みの分身の上限 +1', cfgAdd('kit.cloneMax', 1, { max: 7 })), N('押しくらまんじゅう', '囲まれたときの吸う量 +10%', cfgAdd('kit.packMul', 0.1, { max: 1.8 }))],
  copyImp: [N('甘い耳なめ', '耳をなめているあいだ、口の技の吸う量 +20%', cfgAdd('kit.lickMul', 0.2, { max: 2.5 })), N('見とれさせ上手', '見とれているあいだ、口の技の吸う量 +15%', cfgAdd('kit.gazeMul', 0.15, { max: 2.2 })), N('長いちらっ', '胸の技のあと、見とれるのが 1 ターン長い', cfgAdd('kit.peekGaze', 1, { max: 5 }))],
  prefect: [N('厳しい校則', '居残りになる違反の数 -1', cfgAdd('kit.detentionAt', -1, { min: 2 })), N('長い反省文', '反省文（封印）が 1 ターン長い', cfgAdd('kit.sealTurns', 1, { max: 6 })), N('長い停学', '停学が 2 ターン長い', cfgAdd('kit.suspendTurns', 2, { max: 14 }))],
  clawFiend: [N('広い玉座', '玉座の広さ +1', cfgAdd('kit.throneR', 1, { max: 3 })), N('長い爪', '爪で引き寄せる距離 +2', cfgAdd('kit.clawRange', 2, { max: 10 }))],
  collarImp: [N('高い上納', 'ほかの子に吸われるたびに取るお金 +1%', cfgAdd('kit.tributePct', 0.01, { max: 0.06 }))],
  rainOnee: [N('大きな傘', '傘の広さ +1', cfgAdd('kit.umbrellaR', 1, { max: 3 }))],
  seniorWitch: [N('よく通る声', '授業で呼び集める距離 +2', cfgAdd('kit.callR', 2, { max: 14 })), N('熱心な生徒', '自分の蜜室の教室で、見ている子の育ち方 +1', cfgAdd('kit.studentMul', 1, { max: 4 }))],
  bully: [N('しつこいあだ名', 'あだ名 1 つごとの吸う量 +2%', cfgAdd('kit.nickDrain', 0.02, { max: 0.16 })), N('あだ名だらけ', '覚えておけるあだ名 +2', cfgAdd('kit.nickMax', 2, { max: 12 }))],
  peachHorn: [N('長いお昼寝', 'ベッドが 3 ターン長く残る', cfgAdd('kit.bedTurns', 3, { max: 20 }))],
  // 召喚の子（2026-12-12）
  tongueFiend: [N('長い舌', '舌の届く間合い +1', cfgAdd('kit.reach', 1, { max: 5 })), N('甘いレベル', '舌巻きのキスで移るレベル +25%', cfgAdd('kit.levelPerSec', 0.001, { max: 0.01 })), N('広い雨', '舐めとりの雨で舐めとる広さ +1', cfgAdd('kit.lickR', 1, { max: 5 }))],
  hornNun: [N('重い罪', '罪 1 つごとの吸う量 +2%', cfgAdd('kit.sinMul', 0.02, { max: 0.12 })), N('深い告解', '我慢が少ないときの告解室 +20%', cfgAdd('kit.confessLowMul', 0.2, { max: 2.4 })), N('早い刻印', '罪が永続の弱さになるまで -1', cfgAdd('kit.sinWeakAt', -1, { min: 2 }))],
  goldEmpress: [N('高い買い取り', '買い取りで払わされるお金 +5%', cfgAdd('kit.buyGold', 0.05, { max: 0.4 })), N('重い鎖', '金の鎖で引き寄せる +1 マス', cfgAdd('kit.pullN', 1, { max: 4 })), N('育つ財産', '払わせたもの 1 つごとの強さ +2%', cfgAdd('kit.boostPer', 0.02, { max: 0.1 }))],
  throneHips: [N('重い玉座', '押すたびに入れ替わるレベル +30%', cfgAdd('kit.levelPerPress', 0.001, { max: 0.008 })), N('遠くまで運ぶ', '玉座へ運べる距離 +2', cfgAdd('kit.carryFar', 2, { max: 10 }))],
  roseBride: [N('すぐメロメロ', 'メロメロが溢れるまで -2', cfgAdd('kit.meroMax', -2, { min: 6 })), N('深い誓い', '誓いのキスのメロメロ +1', cfgAdd('kit.vowAdd', 1, { max: 6 })), N('長い檻', 'ハートの檻が 1 ターン長い', cfgAdd('kit.cageTurns', 1, { max: 6 }))],
  moonWolf: [N('いい写し', '写し 1 枚ごとの、ほかの子の強さ +1%', cfgAdd('kit.photoBoost', 0.01, { max: 0.05 })), N('分厚いアルバム', '写しの上限 +10', cfgAdd('kit.photoMax', 10, { max: 60 }))],
  tailMaw: [N('長い尾', '尾の丸呑みの届く距離 +1', cfgAdd('kit.swallowR', 1, { max: 6 })), N('よく吸う尾', '呑まれているあいだの吸う量 +25%', cfgAdd('kit.perSec', 0.003, { max: 0.03 })), N('ふたつの口の極み', 'ふたつの口の倍率 +0.5', cfgAdd('kit.twinMul', 0.5, { max: 3.5 }))],
  // 東洋の町の子（2026-12-15）：看板のしくみが、もっと強くなる
  sealNymph: [N('長いおあずけ', 'おあずけの札が 2 ターン長い', cfgAdd('kit.sealTurns', 2, { max: 14 })), N('札の効き目', '札のあいだ濃くなる量 +0.2 倍', cfgAdd('kit.sealMul', 0.2, { max: 2.2 })), N('よく鳴る鈴', '鈴の札で寄ってくるマス +2', cfgAdd('kit.bellR', 2, { max: 12 }))],
  yuFox: [N('もうひとりのわたし', '分身の上限 +1', cfgAdd('kit.cloneMax', 1, { max: 6 })), N('すばやい入れ替わり', '入れ替わりの間隔 -1 ターン', cfgAdd('kit.swapEvery', -1, { min: 2 })), N('みんなで抱擁', '九尾の抱擁で、となりの分身 1 体ごとの吸う量 +10%', cfgAdd('kit.hugPer', 0.1, { max: 0.7 }))],
  fallenPaladin: [N('遠くからのわっか', '指わっかの届くマス +1', cfgAdd('kit.ringR', 1, { max: 8 })), N('しごき上手', '指わっか 1 回の濃さ +3', cfgAdd('kit.ringDensity', 3, { max: 24 })), N('重なるわっか', '指わっかの重なり +1', cfgAdd('kit.ringMax', 1, { max: 7 }))],
  nurseImp: [N('多めの処方', 'おくすりの上限 +1', cfgAdd('kit.doseMax', 1, { max: 6 })), N('長い効き目', '堕ちるおくすりが 2 ターン長い', cfgAdd('kit.fallTurns', 2, { max: 12 })), N('きついおくすり', '堕ちるおくすりの効き目 +0.25 倍', cfgAdd('kit.fallMul', 0.25, { max: 2.5 }))],
  pandaMaid: [N('ずっと赤ちゃん', 'ちっちゃくしまちゅが 3 ターン長い', cfgAdd('kit.shrinkTurns', 3, { max: 20 })), N('小さい子のお世話', '小さいあいだの技 +0.1 倍', cfgAdd('kit.smallMul', 0.1, { max: 1.8 }))],
  goldBikini: [N('しつこいカリカリ', '先っぽカリカリの回数 +1', cfgAdd('kit.scratchN', 1, { max: 6 })), N('鋭いネイル', 'カリカリ 1 回の濃さ +4', cfgAdd('kit.scratchDensity', 4, { max: 30 })), N('もみもみ上手', 'もみもみの重ね 1 つごとのカリカリ +0.1 倍', cfgAdd('kit.kneadSyn', 0.1, { max: 0.8 }))],
  // サキュバス学園の子（2026-12-18）：看板の搾り取りが、もっと強くなる
  hipSwayDancer: [N('長い舞', '腰振りが 1 ターン長い', cfgAdd('kit.swayTurns', 1, { max: 7 })), N('大きなひと振り', '決めの一振りでこぼれる数 +1', cfgAdd('kit.finalDrops', 1, { max: 5 })), N('遠くまで届く舞', '離れても、揺れが止まらないマス +1', cfgAdd('kit.swayR', 1, { max: 7 }))],
  brushSensei: [N('速筆', '淫紋の完成までの画数 -1', cfgAdd('kit.strokes', -1, { min: 3 })), N('濃い墨', '一画の濃さ +3', cfgAdd('kit.strokeDensity', 3, { max: 20 })), N('紋の収穫', '完成した紋で果てたときの吸う量 +0.1 倍', cfgAdd('kit.harvestMul', 0.1, { max: 2 }))],
  cleavageWitch: [N('長い夜', '谷間の夜が 1 ターン長い', cfgAdd('kit.sinkTurns', 1, { max: 8 })), N('早く深く', '深くなるまでのターン -1', cfgAdd('kit.deepEvery', -1, { min: 1 }))],
  kissmarkCheer: [N('消えない口紅', 'キスマークが 2 ターン長く残る', cfgAdd('kit.fadeTurns', 2, { max: 14 })), N('強い吸い口', 'キスマーク 1 つが吸う量 +25%', cfgAdd('kit.suck', 0.05, { max: 0.4 })), N('もうひとつの吸い口', 'キスマークの上限 +1', cfgAdd('kit.markMax', 1, { max: 6 }))],
  toeGymnast: [N('器用な足の指', '抜き取るノードの上限 +1', cfgAdd('kit.pickMax', 1, { max: 5 })), N('のびる脚', '離れても、ノードが戻らないマス +1', cfgAdd('kit.leaveR', 1, { max: 5 }))],
  padlockMaid: [N('重い錠', '南京錠が 2 ターン長い', cfgAdd('kit.lockTurns', 2, { max: 16 })), N('よく回る鍵', '鍵を回す 1 回で漏れる量 +30%', cfgAdd('kit.leak', 0.15, { max: 1.1 })), N('離さない', '鍵を回しに来るマス +1', cfgAdd('kit.leakR', 1, { max: 7 }))],
  heartHandsMaid: [N('待てるお手々', 'ハートのお手々が 1 ターン長い', cfgAdd('kit.handsTurns', 1, { max: 10 })), N('上手なちょん', '1 回つつく濃さ +2', cfgAdd('kit.pokeDensity', 2, { max: 14 })), N('こぼさない手', '手の中で果てたときの吸う量 +0.1 倍', cfgAdd('kit.catchMul', 0.1, { max: 1.9 }))],
  hipDropNurse: [N('長い診察', '押しつけているターン +1', cfgAdd('kit.sitTurns', 1, { max: 4 })), N('次の患者', '次のどすんまでのターン -1', cfgAdd('kit.dropEvery', -1, { min: 2 })), N('重いお尻', 'ぐりぐり 1 回で濃くなる量 +2', cfgAdd('kit.grindDensity', 2, { max: 14 }))],
  lickClerk: [N('大きなひと舐め', '1 回で舐めとる量 +20%', cfgAdd('kit.lick', 0.06, { max: 0.6 })), N('底なしのおなか', 'おなかいっぱいになるまでの回数 +1', cfgAdd('kit.lickMax', 1, { max: 10 })), N('待てる舌', 'となりにいないまま待つターン +1', cfgAdd('kit.waitTurns', 1, { max: 6 }))],
  candyBunny: [N('長いおやつ', '飴玉が 1 ターン長い', cfgAdd('kit.candyTurns', 1, { max: 7 })), N('離さないおくち', '離れても、出さないマス +1', cfgAdd('kit.leaveR', 1, { max: 5 }))],
  stockingHonor: [N('もうひと絞り', '絞る回数 +1', cfgAdd('kit.wringMax', 1, { max: 5 })), N('のびる生地', '離れても、ほどけないマス +1', cfgAdd('kit.leaveR', 1, { max: 6 }))],
  flickRunner: [N('スタミナ', '弾く回数 +1', cfgAdd('kit.flickMax', 1, { max: 9 })), N('待てる指', 'となりにいないまま待つターン +1', cfgAdd('kit.waitTurns', 1, { max: 6 })), N('本気の一発', '本気のでこぴんのノード +1', cfgAdd('kit.bigNodes', 1, { max: 2 }))],
  fanserviceIdol: [N('神ファンサ', '1 回で吸い寄せる量 +20%', cfgAdd('kit.fan', 0.05, { max: 0.5 })), N('冷めない熱', '推し度が冷めるまでのターン +2', cfgAdd('kit.coolEvery', 2, { max: 14 })), N('遠くの席まで', 'ファンサの届くマス +1', cfgAdd('kit.fanR', 1, { max: 10 }))],
  pressChemist: [N('追加の荷重', '最大荷重の段 +1', cfgAdd('kit.bigStages', 1, { max: 3 })), N('次の実験', '次にはさむまでのターン -1', cfgAdd('kit.pressEvery', -1, { min: 3 })), N('押しきる', 'しごききったときの濃さ +0.25 倍', cfgAdd('kit.finalMul', 0.25, { max: 2 }))],
  pafuMaid: [N('延長ぱふぱふ', 'ぱふぱふが 1 ターン長い', cfgAdd('kit.pafuTurns', 1, { max: 11 })), N('とろとろ', '1 回で増える、果てたときの吸う量 +0.01 倍', cfgAdd('kit.pafuMul', 0.01, { max: 0.06 })), N('冷めないおかわり', '溶けこんだぶんが残るターン +2', cfgAdd('kit.keepTurns', 2, { max: 14 }))],
  thighSensei: [N('もう一度、きゅっ', '閉じる回数 +1', cfgAdd('kit.pinchMax', 1, { max: 5 })), N('伝う雫', '1 回で伝う経験値 +25%', cfgAdd('kit.trickle', 0.1, { max: 0.8 }))],
  heartbeatLibrarian: [N('長い読書', '重なっているターン +1', cfgAdd('kit.beatTurns', 1, { max: 9 })), N('大きな鼓動', 'ひと打ちでくむ量 +20%', cfgAdd('kit.beat', 0.06, { max: 0.6 })), N('はずれない音', '見えなくても外れないターン +1', cfgAdd('kit.driftTurns', 1, { max: 4 }))],
  stringSensei: [N('長い補習', '手袋をはめなおすまでのターン +2', cfgAdd('kit.pullTurns', 2, { max: 12 })), N('太い糸', '1 本ですする量 +20%', cfgAdd('kit.slurp', 0.1, { max: 1.0 })), N('切れない糸', '離れても切れないマス +1', cfgAdd('kit.snapR', 1, { max: 5 }))],
  // 4 回目（2026-12-19）
  bustPresident: [N('長い審議', '没収の回数 +1', cfgAdd('kit.seizeMax', 1, { max: 5 })), N('重い没収', '1 回で濃くなる量 +20%', cfgAdd('kit.seizeDensity', 6, { max: 54 })), N('きつい腕組み', '締めつけの段ごとの倍率 +0.05', cfgAdd('kit.tightMul', 0.05, { max: 1.45 }))],
  kneadKickSwimmer: [N('よくほぐれる', 'ほぐれのハートの上限 +1', cfgAdd('kit.heartMax', 1, { max: 6 })), N('さめないほぐれ', 'ハートが消えるまでのターン +2', cfgAdd('kit.heartTurns', 2, { max: 12 })), N('深い当たり', 'ほぐし蹴りのあとの、じんじん +1 歩', cfgAdd('kit.acheAdd', 1, { max: 5 }))],
  bosomMiko: [N('長いおつとめ', '懐のぬくもりが 1 ターン長い', cfgAdd('kit.bosomTurns', 1, { max: 9 })), N('あついご利益', '懐の中で果てたときの吸う量 +0.05 倍', cfgAdd('kit.harvestMul', 0.05, { max: 1.4 })), N('さめない懐', '溶けたぶんが残るターン +2', cfgAdd('kit.keepTurns', 2, { max: 14 }))],
  thighClampAdventurer: [N('長い訓練', '太もも挟みが 1 ターン長い', cfgAdd('kit.clampTurns', 1, { max: 11 })), N('きつい締め', '1 回の濃さ +2', cfgAdd('kit.clampDensity', 2, { max: 14 })), N('戦利品', '果てたときの上乗せの上限 +0.05 倍', cfgAdd('kit.mulCap', 0.05, { max: 0.5 }))],
  liftGal: [N('ラリー', 'リフティングが 1 ターン長い', cfgAdd('kit.liftTurns', 1, { max: 9 })), N('すぐ高く', '高くなるまでの回数 -1', cfgAdd('kit.stageEvery', -1, { min: 2 })), N('ナイストラップ', '胸でトラップしたときのノード +1', cfgAdd('kit.trapNodes', 1, { max: 2 }))],
  // 花ひらく水の都（2026-12-30。battle/girls/lagoon/ が読む数値）
  sweetsBunny: [N('甘い道', 'ワゴンの通ったマスに残る、甘い香り +2 ターン', cfgAdd('kit.scentTurns', 2, { max: 4 })), N('早い補充', 'ワゴンが戻るまでのターン -1', cfgAdd('kit.cartBack', -1, { min: 1 })), N('大きなひと口', 'ワゴンで濃くなる量 +5', cfgAdd('kit.cartDensity', 5, { max: 30 }))],
  shoeCat: [N('長い抜け道', 'くぐれるマス +1', cfgAdd('kit.dive', 1, { max: 3 })), N('何度でも', 'くぐる間隔 -1 ターン', cfgAdd('kit.diveEvery', -1, { min: 2 })), N('背中のないしょ話', '背後から吸う量 +0.1 倍', cfgAdd('kit.backMul', 0.1, { max: 2 }))],
  beddingOnee: [N('大きな寝台', '引き入れるマス +1', cfgAdd('kit.reach', 1, { max: 2 })), N('眠たい歌', '子守歌で濃くなる量 +4', cfgAdd('kit.lullDensity', 4, { max: 20 }))],
  powderImp: [N('大きなパフ', '粉の届くマス +1', cfgAdd('kit.fanLen', 1, { max: 5 })), N('いい匂い', 'そばにいるだけで濃くなる量 +1', cfgAdd('kit.auraDensity', 1, { max: 8 })), N('たっぷりの粉', '粉でこぼれる数 +1', cfgAdd('kit.spill', 1, { max: 3 }))],
  jewelSeer: [N('五つの宝石', '落ちる宝石 +2', cfgAdd('kit.gems', 2, { max: 5 })), N('よく当たる占い', '宝石で吸われる経験値 +25%', cfgAdd('kit.levels', 0.2, { max: 1.8 }))],
  rougeVampire: [N('消えない跡', '跡が 3 ターン長い', cfgAdd('kit.markTurns', 3, { max: 15 })), N('おいしい跡', '跡から治る量 +2%', cfgAdd('kit.markHeal', 0.02, { max: 0.12 })), N('長いひとっ飛び', '飛んでくるマス +1', cfgAdd('kit.flyLen', 1, { max: 5 }))],
  tapeCat: [N('折り返し', '駆けぬけるマス +3。壁に当たると、はね返る', cfgAdd('kit.bounces', 1, { max: 1 })), N('長い巻き尺', '駆けぬけるマス +1', cfgAdd('kit.dashLen', 1, { max: 7 })), N('大いそぎ', '駆けぬけたときにこぼれる数 +1', cfgAdd('kit.spill', 1, { max: 3 }))],
  windupLady: [N('二人いっしょに', '一度におめかしする子 +1', cfgAdd('kit.dressN', 1, { max: 3 })), N('遠くまで目が届く', 'おめかしの届くマス +1', cfgAdd('kit.dressR', 1, { max: 7 }))],
  nailArtist: [N('重ね塗り', '力の入らない攻撃の回数 +1', cfgAdd('kit.wetHits', 1, { max: 5 })), N('手厚いお手入れ', 'となりの子を治す量 +1%', cfgAdd('kit.tendHeal', 0.01, { max: 0.07 }))],
  ferryCaptain: [N('大きな合図', '合図で詰めよるマス +1', cfgAdd('kit.callSteps', 1, { max: 4 })), N('遠くまで届く声', '合図の届くマス +2', cfgAdd('kit.callR', 2, { max: 14 }))],
  roseWitch: [N('はじめの一輪', 'はじめから咲いている薔薇 +1 輪', cfgAdd('kit.roseStart', 1, { max: 3 })), N('濃い香り', '薔薇 1 輪ごとの吸う量 +2%', cfgAdd('kit.rosePer', 0.02, { max: 0.16 })), N('長い花びら', '花びらの届くマス +1', cfgAdd('kit.petalLen', 1, { max: 7 }))],
  wrapBunny: [N('もう一本', '張るリボン +1 本', cfgAdd('kit.ribbonN', 1, { max: 3 })), N('ほどけにくい結び', 'リボンが 2 ターン長く残る', cfgAdd('kit.ribbonTurns', 2, { max: 11 })), N('きついちょう結び', 'リボンで濃くなる量 +5', cfgAdd('kit.ribbonDensity', 5, { max: 36 }))],
  railingGal: [N('のびのびした脚', '脚の届くはば +2 マス（左右に 1 ずつ）', cfgAdd('kit.rowHalf', 1, { max: 2 })), N('大きなひとなで', '脚でこぼれる数 +1', cfgAdd('kit.spill', 1, { max: 3 }))],
  flowerWolf: [N('身軽な着地', '飛びつきが外れても、隙ができない', cfgAdd('kit.missGap', -1, { min: 0 })), N('大跳び', '飛びつけるマス +1', cfgAdd('kit.leapLen', 1, { max: 6 })), N('よく利く鼻', '速くなりはじめる濃さ -10', cfgAdd('kit.keenDensity', -10, { min: 20 }))],
  parasolSuccubus: [N('遠くの手まねき', '手まねきの届くマス +1', cfgAdd('kit.beckonR', 1, { max: 5 })), N('ゆったりした夜', '落ち着いているあいだの吸う量 +10%', cfgAdd('kit.calmMul', 0.1, { max: 1.65 }))]
};

export const STAGE5_TREES = Object.fromEntries(Object.entries(SPEC).map(([id, spec]) => {
  const m = MECH[id] ?? [];
  if (SUMMON_TABLE[id]) return [id, summonWeb(id, spec, m)];   // 召喚の子（2026-12-12 リワーク）
  const w = web(id, spec);
  if (m[0]) w.tease[0] = m[0];
  if (m[1]) w.tease[2] = m[1];
  if (m[2]) w.cruel[4] = m[2];
  return [id, w];
}));
