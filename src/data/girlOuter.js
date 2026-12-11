// File: src/data/girlOuter.js
// 女の子のスキルウェブの外周（2026-11-29。docs/skill-web.md 1 章「外周」）。
//   各ゾーンの先（大きなノード 4 の、さらに外）に 2 つずつ、1 人 6 つ。段は 6・7（balance.skillTree.stageNeed の 6・7 番目）
//   中身は、その子の技・しくみから組み立てる（名前だけ子ごとに書く）。最初に使うときに作る（読み込みの順で困らないように）
//
//   チャームポイント：外周 1「◯◯の極み」その子の部位の技 ×1.25 ／ 外周 2「こぼれ」
//     こぼれ技を持つ子：こぼれ技でこぼれる量 +1 つぶん（spillAdd）
//     持たない子：技を 1 つ、こぼれ技にする（spillSkill。我慢は 3% まで・経験値は直接吸わず、必ずこぼれる）
//   系統：外周 1 絶頂の瞬間 ×1.1・吸う量 ×1.05 ／ 外周 2 拘束で吸う量 ×1.3
//   固有：外周 1 その子のしくみの溜まり方 ×1.3（無ければ吸う量 ×1.06）／ 外周 2「拾い」こぼれを拾うと ×1.5 で育つ・3 マス遠くのこぼれにも気づく
import { ENEMIES_BY_ID, ATTRS } from './enemies.js';
import { SKILL_DEFS } from './skills.js';
import { SKILL_STAGES } from './skillStages.js';
import { isSpillSkill, SPILL_BINDS } from './spillSkills.js';
import { GIRL_METERS } from './girlMeters.js';
import { isShooter, growOf } from './girlShots.js';
import { METER_NO_GAIN, autoOuterNames } from './girlWebAuto.js';

// 遠距離攻撃をする子の、系統の外周 2（2026-11-29）：拘束のかわりに「遠くからの◯◯」
const SHOT_NAMES = { thiefChan: '特大の投げキッス・改', pinkBreathImp: '届く吐息', sexyBunny: 'ビームの集束', loveBunny: 'ハートの連射', kissDevil: '投げキッスの名手', twinAngel: '天使のキスの雨', twinDevil: '悪魔のキスの雨', kissBunny: '唇の連射',
  dragonMiko: '吹きわたる竜の息', lickOnee: '届く舌の音', crestGal: '紋の光の矢', bellGirl: '響く鈴の輪', rainOnee: 'どしゃぶりの雨だれ', peachHorn: '甘やかしのキスの雨', pinkSaint: '祈りの光の雨' };

// 名前：[チャーム 1, チャーム 2（こぼれ）, 系統 1, 系統 2, 固有 1, 固有 2（拾い）]
export const OUTER_NAMES = {
  thiefChan: ['ちらりの胸元', 'すれ違いのこぼし', '手慣れた抜き取り', '背中の羽交い締め', 'カモの目利き', '落とし物ひろい'],
  kissDevil: ['唇の極み', 'こぼれるキス', '吸い尽くす唇', '離さない口づけ', 'キスマークの印', '口移しの名人'],
  peachGal: ['ももの極み', 'ふりふりこぼし上手', 'もものぬくもり搾り', 'おしりクッション', 'とろけ友だち', 'もも色の拾い食い'],
  jitoMaid: ['じと目の極み', '踏みこぼしの作法', 'お仕置きの踏みつけ', '膝の上のお説教', '観察日誌', 'お掃除の拾い上げ'],
  sweetOnee: ['よしよしの極み', '甘やかしこぼし', 'とろかす抱擁', '離さない腕の中', '安らぎの手ほどき', '落とし物はお姉さんに'],
  fallenSister: ['踏みしめの極み', '審判のこぼれ', '罪の搾り取り', '脚の十字架', '数えの儀', 'お布施の拾い集め'],
  fallenDancer: ['腰つきの極み', 'ばらまきの舞', '舞台の搾り', '鈴の拘束', '熱狂の舞台', 'おひねり拾い'],
  pinkBreathImp: ['吐息の極み', 'もやの中のこぼし', '肺まで甘く', '唇の封', '桃色の霧', 'もやの中の拾い食い'],
  bustSuccubus: ['谷間の極み', 'わからせこぼし', '深い谷間の搾り', '谷間の牢', '中毒の刻印', '谷間の受け皿'],
  plumpGal: ['むちむちの極み', 'むちむちこぼし上手', '太ももの搾り', 'ぎゅうぎゅう抱っこ', '見られたがり', 'こぼれたの、ちょうだい'],
  nekoMaid: ['肉球の極み', 'ねこの手こぼし', 'ざらざら舌の搾り', 'すりすり拘束', 'つまみ食いの腕', '拾い食いのねこ'],
  soleImp: ['足裏の極み', 'こぼし上手', 'にゅっこの搾り', '足かせ', 'ほぐしの腕', 'こぼれたの、いただき'],
  sexyBunny: ['バニーの極み', 'ビームでこぼす', 'お見送りの搾り', 'お見送りの抱擁', 'ゼロ距離の誘い', 'ご祝儀ひろい'],
  traineeSuccubus: ['見習いの極み', 'はじめてのこぼし', '覚えたての搾り', '練習台の拘束', '自信の芽', 'お手本ひろい'],
  bustOnee: ['ぱふぱふの極み', 'ぱふぱふこぼし上手', '胸の中の搾り', '胸枕', '甘えさせ上手', 'こぼれたの、胸で受ける'],
  hipOnee: ['お尻の極み', 'おしおきこぼし上手', 'お尻の下の搾り', 'お尻の座布団', '構えの読み', 'おしおきの取り立て'],
  hipThief: ['ゆさゆさの極み', '壁際こぼし上手', '行き止まりの搾り', '壁とお尻の挟み', '行き止まりの勘', 'ひろい屋の手'],
  nigiIdol: ['にぎにぎの極み', '握手会のこぼし', 'ファンの搾り', '離さない握手', '推しの視線', '差し入れひろい'],
  thighBunny: ['むちももの極み', 'むちももこぼし上手', 'ひざの搾り', 'ひざ枕', '刻まれた印', 'ひざ下の拾い集め'],
  princess: ['姫の口づけの極み', '姫の吸い出し', '姫の宴の搾り', '姫の抱擁', '姫のわがまま', '献上の受け取り'],
  witchSuccubus: ['魔女の谷間の極み', '媚薬のこぼし上手', '大釜の搾り', '魔法陣の檻', '媚薬の調合', '雫の採集'],
  kissBunny: ['投げキッスの極み', 'こぼれる投げキッス', '深いキスの搾り', '唇の封印', 'キスマーク集め', '唇で拾う'],
  hypnoSister: ['祈りの胸の極み', '暗示のこぼし', '清らかな搾り', 'お祈りの抱擁', '深い催眠', 'お布施の受け取り'],
  twinAngel: ['ささやきの極み', '子守唄のこぼし', 'とろかしの搾り', '子守唄の拘束', 'しつけの手ほどき', '半分こ'],
  twinDevil: ['耳かみの極み', '意地悪なこぼし', '両耳の搾り', '耳ふさぎ', 'ないしょの手口', '姉のぶんも拾う'],
  meltBunny: ['熱いお尻の極み', 'とろけこぼし上手', 'とろけ座りの搾り', 'お尻でとろとろ', 'とろけさせ上手', 'とろけた雫すすり'],
  bigHipBunny: ['大きなお尻の極み', '押し出し上手', 'お尻の下の搾り', '壁際の座り込み', '熱狂の舞台', 'お尻の下の拾い物'],
  pleadBunny: ['おねだりの極み', 'おねだりこぼし', 'さいごのおねだりの搾り', '指くわえ', 'おねだりの重ね', 'ちょうだいの手'],
  backBunny: ['背中の極み', 'しごきこぼし上手', '背中ごしの搾り', 'うしろからの抱擁', 'すり抜けの手口', '背中で受ける'],
  loveBunny: ['両想いの極み', '好きがこぼれる', '両想いの搾り', '谷間に引き寄せ', '恋心の深まり', '好きな人のもの拾い'],
  pamperOnee: ['ひとりじめの極み', '膝枕こぼし上手', '膝枕の搾り', '胸の中のおやすみ', '依存の深まり', 'わたしだけが拾う'],
  shrinkWitch: ['見下ろしの極み', '小さくつぶし上手', 'お尻の下の世界の搾り', 'お尻の檻', '縮める魔法の冴え', '小さなこぼれの採集'],
  gooGirl: ['粘液の極み', '滴りこぼし上手', '飲みこみの搾り', '粘液の沼', '吸いこみの腕', '粘液でからめ取る'],
  clingBunny: ['くっつきの極み', 'くっつきこぼし', 'ずっといっしょの搾り', '全身でくっつく', 'くっつき癖', 'くっついて拾う'],
  // ステージ 4（2026-12-01）
  headMaid: ['全身のご奉仕の極み', '献立のこぼし', 'フルコースの搾り', 'ご奉仕の抱擁', '言いつけの重み', 'お片付けの拾い'],
  brattyMaid: ['ざらざら舌の極み', 'じゃれつきのこぼし', '耳なめの搾り', '耳なめおさえこみ', 'とろける耳', 'ねこの拾い食い'],
  wetMaid: ['濡れた唇の極み', 'しぶきのこぼし', '絞りの搾り', 'びしょ濡れの抱擁', '跳ねるキス', 'しぶきの拾い'],
  skirtMaid: ['太ももの極み', '太もものこぼし', 'たくし上げの搾り', '太ももの檻', 'ちら見せ', '太ももの間の拾い'],
  maskedNun: ['お尻の祝福の極み', '喜捨のこぼし', 'お仕置きの搾り', '懺悔室', '罪の重み', '献金の拾い'],
  glassSaint: ['苗床の極み', 'スライムまきのこぼし', '早咲きの搾り', 'スライムの抱擁', '子守歌', 'スライムの拾い'],
  tamer: ['お尻の極み', 'なでなでのこぼし', 'しつけの搾り', 'ひざの上', 'なつき度', 'ごほうびの拾い'],
  hoseOnee: ['足の裏の極み', '踏みこぼし上手', '塗りこみの搾り', '足裏の搾り', '踏み跡', '足の裏の拾い'],
  milkMama: ['ママの胸の極み', 'とろとろのこぼし', 'ばぶばぶの搾り', '抱っこ', 'ベビーサークル', 'ミルクの拾い'],
  secretarySucc: ['爆乳の極み', 'のしかかりのこぼし', '爆乳プレスの搾り', '谷間の奥', '乳催眠', '乳封印の拾い'],
  latexDoll: ['密着の極み', '真空のこぼし', '全身密着の搾り', '密着', '同期', '再起動の拾い'],
  smugAngel: ['唇の極み', 'ざこのこぼし', 'おしおきの搾り', '羽でくるむ', '採点', 'ざこ認定の拾い'],
  veilDancer: ['胸と脚の極み', '踏みのこぼし', '千夜の舞の搾り', '脚のからみ', '踊りの拍', '踊りの輪の拾い'],
  bustFox: ['谷間の極み', 'もみくちゃのこぼし', '四方の搾り', '埋める', '分身の術', '分身の拾い'],
  peonyFox: ['牡丹の極み', '牡丹散らし上手', '牡丹の床の搾り', '行列の囲い', '流し目', 'お供の拾い'],
  oldFox: ['千年の尾の極み', '尾払いのこぼし', '九尾の搾り', '尾で包む', '化かし', '献上の拾い'],
  casinoBunny: ['ハウスの極み', '総取りこぼし上手', '総取りの搾り', '胸でお支払い', '賭けの読み', 'チップの回収'],
  // 最後のステージ（2026-12-05）
  queenSucc: ['足裏の極み', '踏みこぼし', '女王の踏みしだき', '足の下の拘束', '従順の札', '足で寄せる拾い'],
  hushCat: ['ないしょの舌の極み', 'こっそりこぼし', '物陰の搾り', '口ふさぎのぎゅー', '仲間はずれ', '物陰の拾い'],
  dragonMiko: ['竜の胸の極み', '息のこぼし', '巣ごもりの搾り', '抱き枕の拘束', '宝の山', '宝物庫の拾い'],
  lickOnee: ['舌の極み', '数えこぼし', '想像の搾り', '耳の奥の拘束', '想像の札', 'なめとりの拾い'],
  dropoutMage: ['ローブの胸の極み', '魔力漏れのこぼし', '暴発の搾り', '魔力補給の拘束', '失敗のくじ', '魔力の拾い'],
  crestGal: ['ビキニの胸の極み', 'なぞりこぼし', '紋の搾り', '刻みこみの拘束', '育つ紋', '紋の拾い'],
  fallingAngel: ['天使の胸の極み', '羽のこぼし', '取り立ての搾り', '天使の抱擁', '借りの帳簿', '羽の中の拾い'],
  scentBunny: ['香る胸の極み', 'とろかしこぼし', '香りの搾り', '香りの抱擁', '残り香の道', '香りの拾い'],
  squatBunny: ['お尻の極み', '腰落としのこぼし', '重みの搾り', 'お尻の下の拘束', '順番待ちの列', '列の拾い'],
  whiteSucc: ['白い胸の極み', '洗い流しのこぼし', '清めの搾り', '白い羽の拘束', '白い器', '器の拾い'],
  bellGirl: ['揺れる胸の極み', '拍子のこぼし', '鈴の搾り', 'ちりんちりんの拘束', '鈴の音', '鈴の拾い'],
  crowdOnee: ['お尻の極み', '押しくらこぼし', '満員の搾り', '満員の密着', '人混み', '人混みの拾い'],
  copyImp: ['唇と胸の極み', '吸いつきのこぼし', '小悪魔の搾り', 'ぎゅーの拘束', '魅了の帳', '小悪魔の拾い'],
  prefect: ['唇と胸の極み', '持ち物検査のこぼし', '指導の搾り', '反省の拘束', '違反ノート', '没収の拾い'],
  clawFiend: ['爪と胸の極み', '味見のこぼし', '玉座の搾り', '爪の檻', '献上の列', '献上品の拾い'],
  collarImp: ['甘噛みの極み', 'お手のこぼし', 'しつけの搾り', 'リードの拘束', '上納の帳面', '上納の拾い'],
  rainOnee: ['濡れた胸の極み', '雨だれのこぼし', '雨宿りの搾り', '相合い傘の拘束', 'やまない雨', '雨の拾い'],
  pirate: ['早業の極み', 'ポケットのこぼし', '略奪の搾り', '身体検査の拘束', '積み荷の山', '積み荷の拾い'],
  seniorWitch: ['上級生の胸の極み', '実習のこぼし', '授業の搾り', '実演の拘束', '弱点の講義', '生徒の拾い'],
  bully: ['セーターの胸の極み', '蹴り飛ばしのこぼし', 'いじめの搾り', 'ヘッドロック', 'あだ名帳', '横取りの拾い'],
  peachHorn: ['唇と胸の極み', '抱っこのこぼし', '甘やかしの搾り', '抱っこの拘束', 'ふかふかのベッド', 'ベッドの拾い'],
  violetHorn: ['指先の極み', '搾りきりのこぼし', '吸い上げの搾り', '吸い上げの拘束', '能力の収穫', '吸い上げの拾い'],
  pinkSaint: ['胸と唇の極み', '懺悔のこぼし', '洗礼の搾り', '抱擁の拘束', '奪われたものの台帳', '台帳の拾い']
};

const nameOfSkill = (id) => SKILL_STAGES[id]?.name ?? id;
/** その子の、こぼれ技（数値で決まっているもの・こぼれ拘束） */
export function spillSkillsOfGirl(id) {
  const e = ENEMIES_BY_ID[id];
  if (!e) return [];
  return [e.normalSkill, ...(e.skills ?? []), ...(e.bindSkills ?? [])].filter((s) => s && (isSpillSkill(s) || SPILL_BINDS[s]));
}
// その子の決め技（こぼれ技にすると、我慢を 3% までしか削らなくなって弱くなる。2026-12-11）
const FINISHERS = new Set(['succWakarase', 'bunnyZero', 'himeVacuum', 'sweetDrain', 'nekoAll', 'idolFansa', 'dancerShow']);
/** 外周の「こぼれ」で、こぼれ技にする技（こぼれ技を持たない子）：見せる技・誘い・看板の攻め・大技・決め技を除いた、はじめの技。無ければ通常攻撃 */
function learnTarget(e) {
  const ok = (s) => SKILL_DEFS[s] && !/Ask$|Sig$|Big$/.test(s) && !FINISHERS.has(s) && s !== e.choiceSkill && SKILL_DEFS[s].fx !== 'pose' && SKILL_DEFS[s].category !== 'bind';
  return (e.skills ?? []).find(ok) ?? e.normalSkill;
}

const cache = new Map();
/** その子の外周（{ charm: [n0, n1], cruel: [...], tease: [...] }。名前が無い子は null） */
export function outerNodes(id) {
  if (cache.has(id)) return cache.get(id);
  const names = OUTER_NAMES[id] ?? autoOuterNames(id);   // 名前が書かれていない子（あとから足した子）は、データから
  const e = ENEMIES_BY_ID[id];
  if (!names || !e) { cache.set(id, null); return null; }
  const attr = e.attr;
  const all = [e.normalSkill, ...(e.skills ?? []), ...(e.bindSkills ?? [])].filter((s) => SKILL_DEFS[s]);
  const mine = all.filter((s) => SKILL_DEFS[s].attr === attr && SKILL_DEFS[s].category !== 'bind');
  const binds = (e.bindSkills ?? []).filter((s) => SKILL_DEFS[s]);
  const spills = spillSkillsOfGirl(id);
  // たまっていくもの：溜まり方（meterGain）が効くもの。効かないもの（数え直す・倒すと戻る）は「多いほど吸う」（meterDrain）
  const meters = Object.keys(GIRL_METERS).filter((k) => k.startsWith(`${id}.`));
  const meter = meters.find((k) => !METER_NO_GAIN.has(k));
  const dMeter = !meter ? meters.find((k) => !['fallenSister.count', 'collarImp.tribute', 'fallingAngel.debt'].includes(k)) : null;
  const N = (i, desc, effects, icon = null) => ({ name: names[i], desc, effects, outer: true, ...(icon ? { icon } : {}) });
  const learn = learnTarget(e);
  const out = {
    charm: [
      N(0, `${ATTRS[attr]?.label ?? ''}の技の吸う量 ×1.25`, [{ kind: 'skillMul', skills: mine.length ? mine : all, value: 1.25 }]),
      spills.length
        ? N(1, 'こぼれ技でこぼれる量 +1 つぶん（主人公の経験値・能力が、床にまき散らされる）', [{ kind: 'spillAdd', add: 1 }], 'debuff')
        : N(1, `「${nameOfSkill(learn)}」がこぼれ技になる（我慢は 3% までしか削らないかわりに、主人公の経験値・能力が必ずこぼれる）`, [{ kind: 'spillSkill', skills: [learn] }], 'skill')
    ],
    cruel: [
      N(2, '絶頂の瞬間の吸い上げ ×1.1・吸う量 ×1.05', [{ kind: 'mul', key: 'climaxDrain', value: 1.1 }, { kind: 'mul', key: 'drain', value: 1.05 }]),
      isShooter(id)
        ? { ...N(3, `リアルタイムの遠距離攻撃：威力 ×1.3・間隔 ×0.85・育ち方 +0.5（${growOf(id)?.growText ?? ''}）`, [{ kind: 'shot', power: 1.3, every: 0.85, grow: 0.5 }], 'skill'), name: SHOT_NAMES[id] ?? names[3] }
        : N(3, '拘束で吸う量 ×1.3', [{ kind: 'skillMul', skills: binds, value: 1.3 }])
    ],
    tease: [
      meter
        ? N(4, `「${GIRL_METERS[meter].label}」の溜まり方 ×1.3`, [{ kind: 'meterGain', meter, value: 1.3 }])
        : dMeter
          ? N(4, `「${GIRL_METERS[dMeter].label}」が多いほど吸う量が増える（いっぱいで ×1.3）`, [{ kind: 'meterDrain', meter: dMeter, per: 0.3, max: GIRL_METERS[dMeter].max }])
          : N(4, '吸う量 ×1.06', [{ kind: 'mul', key: 'drain', value: 1.06 }]),
      N(5, 'こぼれを拾うと ×1.5 で育つ・3 マス遠くのこぼれにも気づいて、拾いに来る', [{ kind: 'pickMul', value: 1.5 }, { kind: 'pickReach', add: 3 }], 'passive')
    ]
  };
  cache.set(id, out);
  return out;
}
