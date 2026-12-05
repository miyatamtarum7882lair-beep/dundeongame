// File: src/data/girlWebs5.js
// 最後のステージの 23 人のスキルウェブ（docs/final-girls/design.md。書き方は data/girlWebs5.js と同じ）
//   2026-12-01：表から作る（どのノードも実際に効く：技の吸う量・一時状態・吸う量・絶頂の瞬間）。
//   しくみの数値（cfg）のノードは MECH（固有の道の 1・3 段目と、系統の道の 5 段目を置きかえる）
import { stage5Skills, STAGE5_TABLE, STAGE5_SPILL_SKILLS, STAGE5_SPILL_BINDS } from './stage5Girls.js';

const mul = (key, value) => ({ kind: 'mul', key, value });
const skill = (id) => ({ kind: 'skill', id });
const skillMul = (skills, value) => ({ kind: 'skillMul', skills: skills.filter(Boolean), value });
const onHit = (skills, status, turns, chance) => ({ kind: 'onHit', skills: skills.filter(Boolean), status, turns, chance });
const N = (name, desc, ...effects) => ({ name, desc, effects });
const cfgAdd = (path, add, lim = {}) => ({ kind: 'cfg', path, add, ...lim });
const ST = { gazeLocked: '見とれる', weakExposed: '吸われやすくなる', handLed: '脱力する', limp: '骨抜きになる', manaLeak: '我慢がゆるむ', footTamed: '足どめされる', dreamFog: '夢の霧に包まれる' };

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
  const list = (ids) => ids.map(name).join('・');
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
      N(`${w2}の技`, `${list(singles)}の吸う量 ×1.2`, skillMul(singles, 1.2)),
      N(`${w2}の追い打ち`, `${list(singles.slice(0, 2))}が当たると、4 割の確率で${ST[st[1]]}（2 ターン）`, onHit(singles.slice(0, 2), st[1], 2, 0.4)),
      N(`${w2}の拘束`, `${list(s.bindSkills)}の吸う量 ×1.25`, skillMul(s.bindSkills, 1.25)),
      N(`${w2}の大技`, `${list([s.ult, big])}の吸う量 ×1.2。絶頂の瞬間の吸い上げ ×1.2`, skillMul([s.ult, big], 1.2), mul('climaxDrain', 1.2)),
      N(`${w2}のこぼさせ上手`, 'こぼれ技でこぼれる量 +0.5 つぶん・こぼれに気づくマス +2（2026-12-01：前は 吸う量 ×1.1）', { kind: 'spillAdd', add: 0.5 }, { kind: 'pickReach', add: 2 })
    ],
    tease: [
      N(`${w3}の見せ場`, `${list([...poses, s.choiceSkill])}の吸う量 ×1.3`, skillMul([...poses, s.choiceSkill], 1.3)),
      N(`${w3}の甘い罠`, `${list([s.choiceSkill])}が当たると、半分の確率で吸われやすくなる（2 ターン）`, onHit([s.choiceSkill], 'weakExposed', 2, 0.5)),
      N(`${w3}のこぼし上手`, spills.length ? `${list(spills)}の吸う量 ×1.3` : '吸う量 ×1.05', ...(spills.length ? [skillMul(spills, 1.3)] : [mul('drain', 1.05)])),
      N(`${w3}の目の前の収穫`, '拾ったこぼれで育つ量 ×1.4・こぼれに気づくマス +1（主人公の目の前で、ゆっくり拾って見せる。2026-12-01：前は 絶頂の瞬間 ×1.15）', { kind: 'pickMul', value: 1.4 }, { kind: 'pickReach', add: 1 }),
      N(`${w3}の虜`, `吸う量 ×1.1・${list([big])}が当たると、半分の確率で我慢がゆるむ（3 ターン）（2026-12-01：屈辱を長引かせる）`, mul('drain', 1.1), onHit([big], 'manaLeak', 3, 0.5))
    ],
    complete: N(name(s.center), `新しい技「${name(s.center)}」を覚える。吸う量 ×1.5・絶頂の瞬間 ×1.5`, skill(s.center), mul('drain', 1.5), mul('climaxDrain', 1.5)),
    laps: { 3: N(kiwami, `吸う量 ×1.3・絶頂の瞬間 ×1.3。組み合わせ技 ×1.25`, mul('drain', 1.3), mul('climaxDrain', 1.3), mul('combo', 1.25)) }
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
  crowdOnee: { branchNames: { charm: 'お尻と脚の道', cruel: 'おねえさんの道', tease: '人混みの道' }, favorite: ['bind', 'skill'], st: ['footTamed', 'limp'], kiwami: '満員の極み', words: ['お尻', 'お姉さん', '人混み'] },
  copyImp: { branchNames: { charm: '手の道', cruel: '小悪魔の道', tease: 'まねっこの道' }, favorite: ['skill', 'bind'], st: ['handLed', 'weakExposed'], kiwami: 'まねっこの極み', words: ['おてて', '小悪魔', 'まねっこ'] },
  prefect: { branchNames: { charm: '手と胸の道', cruel: '学園の道', tease: '違反ノートの道' }, favorite: ['bind', 'gaze'], st: ['footTamed', 'handLed'], kiwami: '規律の極み', words: ['指導の手', '委員長', '違反ノート'] },
  clawFiend: { branchNames: { charm: '胸と足の道', cruel: 'サキュバスの道', tease: '献上の道' }, favorite: ['bind', 'skill'], st: ['limp', 'footTamed'], kiwami: '玉座の極み', words: ['爪と胸', '大悪魔', '献上'] },
  collarImp: { branchNames: { charm: '唇の道', cruel: '小悪魔の道', tease: '首輪の道' }, favorite: ['bind', 'skill'], st: ['handLed', 'gazeLocked'], kiwami: '飼い主の極み', words: ['甘噛み', '小悪魔', '首輪'] },
  rainOnee: { branchNames: { charm: '胸の道', cruel: 'おねえさんの道', tease: '雨の道' }, favorite: ['bind', 'gaze'], st: ['limp', 'manaLeak'], kiwami: '雨宿りの極み', words: ['濡れた胸', 'お姉さん', '雨'] },
  pirate: { branchNames: { charm: '手の道', cruel: 'シーフの道', tease: '略奪の道' }, favorite: ['skill', 'bind'], st: ['handLed', 'weakExposed'], kiwami: '総取りの極み', words: ['早業', '女海賊', '略奪'] },
  seniorWitch: { branchNames: { charm: '胸の道', cruel: '学園の道', tease: '授業の道' }, favorite: ['bind', 'gaze'], st: ['gazeLocked', 'weakExposed'], kiwami: '教鞭の極み', words: ['上級生の胸', '上級生', '授業'] },
  bully: { branchNames: { charm: '胸と手の道', cruel: '学園の道', tease: 'いじめの道' }, favorite: ['skill', 'bind'], st: ['weakExposed', 'footTamed'], kiwami: 'いじめの極み', words: ['セーターの胸', 'いじめっ子', 'あだ名'] },
  peachHorn: { branchNames: { charm: '唇と胸の道', cruel: 'サキュバスの道', tease: 'ベッドの道' }, favorite: ['bind', 'gaze'], st: ['limp', 'dreamFog'], kiwami: '甘やかしの極み', words: ['唇と胸', '姉', 'ベッド'] },
  violetHorn: { branchNames: { charm: '胸と手の道', cruel: 'サキュバスの道', tease: '吸い上げの道' }, favorite: ['bind', 'skill'], st: ['handLed', 'manaLeak'], kiwami: '吸い上げの極み', words: ['指先', '妹', '吸い上げ'] },
  pinkSaint: { branchNames: { charm: '全身の道', cruel: 'サキュバスの道', tease: '台帳の道' }, favorite: ['bind', 'skill'], st: ['gazeLocked', 'limp'], kiwami: '総決算の極み', words: ['全身', '聖女', '台帳'] }
};

export const STAGE5_TREES = Object.fromEntries(Object.entries(SPEC).map(([id, spec]) => [id, web(id, spec)]));
