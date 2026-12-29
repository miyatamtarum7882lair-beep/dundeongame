// File: src/data/girlWebs5.js
// ステージ 4 の 16 人のスキルウェブ（docs/stage4/design.md。書き方は data/girlWebs4.js と同じ）
//   2026-12-01：表から作る（どのノードも実際に効く：技の吸う量・一時状態・吸う量・絶頂の瞬間）。
//   しくみの数値（cfg）のノードは MECH（固有の道の 1・3 段目と、系統の道の 5 段目を置きかえる）
import { stage4Skills, STAGE4_TABLE, STAGE4_SPILL_SKILLS, STAGE4_SPILL_BINDS } from './stage4Girls.js';
import { mul, cfgAdd, N, ST } from './girlWebParts.js';
import { isIndirect } from './indirectSkills.js';

const skill = (id) => ({ kind: 'skill', id });
export const skillMul = (skills, value) => ({ kind: 'skillMul', skills: skills.filter(Boolean), value });
/** 吸う技だけ（分身・蜜室・結界などは、吸わない。2026-12-29。data/indirectSkills.js） */
export const drains = (ids) => ids.filter((id) => id && !isIndirect(id));
export const onHit = (skills, status, turns, chance) => ({ kind: 'onHit', skills: skills.filter(Boolean), status, turns, chance });

/**
 * 表から、ウェブを作る
 *   spec：{ branchNames, favorite, st: [一時状態 1, 一時状態 2], kiwami: 極みの名前, words: [魅力の言葉, 系統の言葉, 固有の言葉] }
 */
function web(id, { branchNames, favorite, st, kiwami, words }) {
  const s = stage4Skills(id);
  const name = (sid) => STAGE4_TABLE[id].skills.find((x) => x[0] === sid)?.[1] ?? sid;
  const singles = STAGE4_TABLE[id].skills.filter((x) => x[3] === 'single').map((x) => x[0]);
  const poses = STAGE4_TABLE[id].skills.filter((x) => x[3] === 'pose').map((x) => x[0]);
  const spills = [...singles, ...s.bindSkills].filter((x) => STAGE4_SPILL_SKILLS.includes(x) || STAGE4_SPILL_BINDS[x]);
  const big = s.skills.find((x) => STAGE4_TABLE[id].skills.find((y) => y[0] === x)?.[3] === 'big');
  const [w1, w2, w3] = words;
  const list = (ids) => ids.map(name).join('・');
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

const SPEC = {
  headMaid: { branchNames: { charm: '全身の道', cruel: 'メイドの道', tease: '献立の道' }, favorite: ['skill', 'bind'], st: ['gazeLocked', 'limp'], kiwami: 'お給仕の極み', words: ['全身', 'メイド長', '献立'] },
  brattyMaid: { branchNames: { charm: '胸の道', cruel: 'メイドの道', tease: '耳なめの道' }, favorite: ['skill', 'bind'], st: ['gazeLocked', 'limp'], kiwami: '耳なめの極み', words: ['おっぱい', 'ネコメイド', '耳なめ'] },   // 2026-12-02。2026-12-03：口と胸だけに（胸の道・見とれる）
  wetMaid: { branchNames: { charm: '唇の道', cruel: 'メイドの道', tease: 'しぶきの道' }, favorite: ['skill', 'gaze'], st: ['gazeLocked', 'manaLeak'], kiwami: 'しぶきの極み', words: ['濡れた唇', '濡れたメイド', 'しぶき'] },
  skirtMaid: { branchNames: { charm: '太ももの道', cruel: 'メイドの道', tease: 'たくし上げの道' }, favorite: ['bind', 'gaze'], st: ['gazeLocked', 'footTamed'], kiwami: '太ももの極み', words: ['太もも', '右腕', 'たくし上げ'] },
  maskedNun: { branchNames: { charm: 'お尻の道', cruel: '堕落の道', tease: '懺悔の道' }, favorite: ['bind', 'skill'], st: ['limp', 'footTamed'], kiwami: '懺悔の極み', words: ['お尻', 'シスター', '懺悔'] },
  glassSaint: { branchNames: { charm: '胸の道', cruel: 'サキュバスの道', tease: '苗床の道' }, favorite: ['skill', 'bind'], st: ['manaLeak', 'weakExposed'], kiwami: '苗床の極み', words: ['スライム', '魔女', '苗床'] },
  tamer: { branchNames: { charm: 'お尻の道', cruel: 'ギャルの道', tease: 'しつけの道' }, favorite: ['bind', 'skill'], st: ['handLed', 'limp'], kiwami: 'しつけの極み', words: ['お尻', 'トレーナー', 'しつけ'] },
  hoseOnee: { branchNames: { charm: '足裏の道', cruel: 'おねえさんの道', tease: '踏み跡の道' }, favorite: ['bind', 'skill'], st: ['footTamed', 'limp'], kiwami: '足裏の極み', words: ['足の裏', 'お姉さん', '踏み跡'] },
  milkMama: { branchNames: { charm: '胸の道', cruel: 'おねえさんの道', tease: 'ばぶばぶの道' }, favorite: ['bind', 'gaze'], st: ['handLed', 'limp'], kiwami: 'バブの極み', words: ['ママの胸', 'お姉さん', 'ばぶばぶ'] },
  secretarySucc: { branchNames: { charm: '爆乳の道', cruel: 'サキュバスの道', tease: '乳催眠の道' }, favorite: ['bind', 'gaze'], st: ['gazeLocked', 'limp'], kiwami: '爆乳の極み', words: ['爆乳', 'サキュバス', '乳催眠'] },
  latexDoll: { branchNames: { charm: '密着の道', cruel: '魔物娘の道', tease: '同期の道' }, favorite: ['bind', 'skill'], st: ['limp', 'handLed'], kiwami: '密着の極み', words: ['ラバー', '人形', '同期'] },
  smugAngel: { branchNames: { charm: '唇の道', cruel: '小悪魔の道', tease: '採点の道' }, favorite: ['skill', 'gaze'], st: ['gazeLocked', 'weakExposed'], kiwami: 'ざこ認定の極み', words: ['唇', '天使', '採点'] },
  veilDancer: { branchNames: { charm: '胸と脚の道', cruel: 'ステージの道', tease: '舞台の道' }, favorite: ['gaze', 'skill'], st: ['gazeLocked', 'footTamed'], kiwami: '舞の極み', words: ['胸と脚', '踊り子', '舞台'] },
  bustFox: { branchNames: { charm: '谷間の道', cruel: '魔物娘の道', tease: '分身の道' }, favorite: ['bind', 'skill'], st: ['limp', 'gazeLocked'], kiwami: 'もみくちゃの極み', words: ['谷間', '狐', '分身'] },
  peonyFox: { branchNames: { charm: '牡丹の道', cruel: '魔物娘の道', tease: '行列の道' }, favorite: ['gaze', 'bind'], st: ['gazeLocked', 'footTamed'], kiwami: '百花の極み', words: ['牡丹', '狐', '行列'] },
  oldFox: { branchNames: { charm: '尾の道', cruel: '魔物娘の道', tease: '化かしの道' }, favorite: ['skill', 'bind'], st: ['gazeLocked', 'dreamFog'], kiwami: '九尾の極み', words: ['千年の尾', '狐', '化かし'] }
};

/**
 * しくみの数値を変えるノード（2026-12-01）：その子のしくみ（battle/girls/stage4/）が、スキルウェブで強くなる。
 *   3 つまで。1 つ目・2 つ目は固有の道（tease）の 1・3 段目、3 つ目は系統の道（cruel）の 5 段目を置きかえる
 */
const MECH = {
  headMaid: [N('献立の格', '献立どおりの 1 品の吸う量 +10%', cfgAdd('kit.dishMul', 0.1, { max: 2 })), N('長い言いつけ', '言いつけが 1 ターン長い', cfgAdd('kit.ruleTurns', 1, { max: 5 }))],
  brattyMaid: [N('しつこい舌', '耳舐め魔法で、耳とろけがたまる量 +50%', cfgAdd('kit.lick.earPer', 1, { max: 6 })), N('ためらわせる胸', '近づいて叩こうとすると、胸でためらわせる確率 +10%', cfgAdd('kit.hesit.chance', 0.1, { max: 0.95 })), N('毛糸玉あそび', '下がるとき、毛糸玉の罠を置いていく確率 +15%・置ける数 +1', cfgAdd('kit.yarn.chance', 0.15, { max: 0.8 }), cfgAdd('kit.yarn.max', 1, { max: 4 }))],   // 2026-12-03：間合い・胸・毛糸玉
  wetMaid: [N('びしょ濡れ', '投げキッスで濡れる量 +4', cfgAdd('wet.shotWet', 4, { max: 30 })), N('よく絞る', '絞りでこぼれる量が増える（濡れ度 25 ごとに 1 つ）', cfgAdd('wet.spillPer', -10, { min: 15 })), N('乾かない床', '濡れた床が 3 ターン長く残る', cfgAdd('wet.tileTurns', 3, { max: 15 }))],
  skirtMaid: [N('大胆なたくし上げ', 'ちら見せで上がる高さ +5cm', cfgAdd('skirt.peekStep', 5, { max: 30 })), N('早い見とれ', '見とれる高さが 10cm 低い', cfgAdd('skirt.gazeAt', -10, { min: 10 }))],
  maskedNun: [N('厳しい戒律', 'お仕置きに来る罪の数 -1', cfgAdd('kit.sinAt', -1, { min: 2 })), N('罪の重み', '罪 1 つごとの吸う量 +10%', cfgAdd('kit.sinDrain', 0.1, { max: 0.5 }))],
  glassSaint: [N('よく育つ', '技が当たるたびに、スライムが 2 ターン多く育つ', cfgAdd('kit.feedHit', 2, { max: 9 })), N('早咲き', '早咲きの儀を使える残りのターン +20', cfgAdd('kit.earlyAt', 20, { max: 90 })), N('苗床の母', '自分のスライムが育っているあいだの吸う量 +10%', cfgAdd('kit.slimeDrain', 0.1, { max: 0.6 }))],
  tamer: [N('すぐなつく', 'なつき度の上がる量 +6', cfgAdd('kit.tamePer', 6, { max: 30 })), N('忘れない', 'しつけのあと、なつき度が 20 多く残る', cfgAdd('kit.afterObey', 20, { max: 80 })), N('深い条件反射', '同じ技ほど効く上限 +20%', cfgAdd('kit.trainMax', 0.2, { max: 1 }))],
  hoseOnee: [N('長い足置き', '足置きが 2 ターン長い', cfgAdd('kit.restTurns', 2, { max: 10 })), N('地下の牢番', '牢の扉がひらくまで +3 ターン（8 → 11）', { kind: 'cfg', path: 'kit.cellar.lockTurns', set: 11 })],   // 2026-12-02：地下室の番人
  milkMama: [N('ずっとちいさく', '小さくなるのが 2 ターン長い', cfgAdd('kit.shrinkTurns', 2, { max: 10 })), N('バブのしみこみ', 'バブ度のたまり方 +25%', cfgAdd('kit.babyMul', 0.25, { max: 2 })), N('とけるミルク', '小さいあいだの抱っこでたまるバブ度 +1', cfgAdd('kit.meltSec', 1, { max: 9 }))],
  latexDoll: [N('はがれない', '密着が 2 ターン長い', cfgAdd('kit.stickTurns', 2, { max: 8 })), N('強い再起動', '再起動の HP +20%', cfgAdd('kit.rebootHp', 0.2, { max: 1 })), N('感じやすい同期', 'いちゃいちゃで削られる我慢 +1%', cfgAdd('kit.flirtMp', 0.01, { max: 0.08 }))],
  smugAngel: [N('辛口採点', '採点の減点 +5', cfgAdd('kit.scorePer', 5, { max: 30 })), N('すぐざこ', 'ざこ認定の点が 15 高い', cfgAdd('kit.zakoAt', 15, { max: 70 })), N('ざこ搾り', '点が低いほど吸う量 +20%', cfgAdd('kit.lowDrain', 0.2, { max: 1.5 }))],
  secretarySucc: [N('深い乳催眠', '揺らして見せる技（おっぱい催眠）で、乳催眠がたまる量 +8', cfgAdd('kit.hypno.sway', 8, { max: 50 })), N('長いおっぱい封印', 'おっぱい封印が 1 ターン長い', cfgAdd('kit.hypno.sealTurns', 1, { max: 6 })), N('見とれる距離', '胸を見せて乳催眠がたまる距離 +1・たまる量 +2', cfgAdd('kit.hypno.near', 1, { max: 6 }), cfgAdd('kit.hypno.passive', 2, { max: 12 }))],   // 2026-12-03：爆乳サキュバス
  veilDancer: [N('ほどけない踊りの輪', '踊りの輪・ヴェールの技の吸う量 ×1.15', skillMul(['vdSleeve', 'vdVeil', 'vdBig'], 1.15))],
  bustFox: [N('もう一人', '分身の上限 +1', cfgAdd('fox.max', 1, { max: 5 })), N('弾む分身', '分身を叩くとこぼれる確率 +20%', cfgAdd('fox.cloneSpill', 0.2, { max: 1 })), N('四方の圧', '分身 1 体ごとのもみくちゃ +15%', cfgAdd('fox.mobPer', 0.15, { max: 0.8 }))],
  peonyFox: [N('身代わり上手', '身代わりの確率 +20%', cfgAdd('fox.decoyChance', 0.2, { max: 0.8 })), N('長い行列', '行列の分身 +1', cfgAdd('fox.parade', 1, { max: 4 }))],
  oldFox: [N('早い献上', 'しっぽが増えるまでの献上 -1', cfgAdd('fox.offerPerTail', -1, { min: 1 })), N('尾の力', 'しっぽ 1 本ごとの吸う量 +3%', cfgAdd('fox.tailDrain', 0.03, { max: 0.2 }))]
};

export const STAGE4_TREES = Object.fromEntries(Object.entries(SPEC).map(([id, spec]) => {
  const w = web(id, spec);
  const m = MECH[id] ?? [];
  if (m[0]) w.tease[0] = m[0];
  if (m[1]) w.tease[2] = m[1];
  if (m[2]) w.cruel[4] = m[2];
  return [id, w];
}));
