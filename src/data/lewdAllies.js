// File: src/data/lewdAllies.js
// エロ味方（2026-12-10。docs/lewd-allies.md）：仲間がさらわれて戻らなかったら、その子のいた場所に現れる、味方の女の子。
//   メイド（maidAlly）＝僧侶ちゃんのあと・おっぱいギャル（gyaruAlly）＝魔法使いちゃんのあと・黒チャイナ（chinaAlly）＝武闘家ちゃんのあと。
//   戦いでは助けない。連れていくと損しかない：そばで誘惑し（我慢は削るが、自分では果てさせない＝生殺し）、
//   悪い選択肢へ誘い、敵の女の子とこすり合わせて強くし、ステージごとの相性のいい子と組み合わせ技を仕掛ける。
//   育つほど（ウェブ）、拠点が、この子たちに浸食されていく（INVASION）。
//   しくみは battle/combatLewdAlly.js、数値は balance.lewdAllies（仮）、拠点の画面は ui/lewdAllyView.js
//   2026-12-12：4 人目「恋人ねこちゃん」（loverAlly）：仲間の代わりではなく、魔性に堕ちた子が appearAt 人を超えると、勇者の東屋の前に現れる。
//     勇者の恋人になりたがる（恋人の段）・仲間にやきもちを焼いて遠ざけ、仲間の心まで染める（泥棒猫・恋人宣言・拠点に戻るたびの穢れ）。battle/combatLewdAllyLover.js
//   保存：persistent.lewdAllies[id] = { met, join, web: { pts: { <枝>: 点 }, core }, runs, teases }
//         currentRun.lewdAllies = { [id]: { status: 'ACTIVE', t, ... } }・currentRun.lewdStacks = { doting, sense, relax }
import { COMPANION_IDS } from './companions.js';
import { MAID_LINES, MAID_COURSES } from './dialogue/lewdAllyMaid.js';
import { GYARU_LINES, GYARU_COURSES, GYARU_MAGIC } from './dialogue/lewdAllyGyaru.js';
import { CHINA_LINES, CHINA_COURSES } from './dialogue/lewdAllyChina.js';
import { LOVER_LINES, LOVER_COURSES } from './dialogue/lewdAllyLover.js';

export const LEWD_ALLY_IDS = ['maidAlly', 'gyaruAlly', 'chinaAlly', 'loverAlly'];
/** 仲間の ID → 、その子のあとに現れるエロ味方 */
export const ALLY_OF = { priest: 'maidAlly', mage: 'gyaruAlly', monk: 'chinaAlly' };

export const LEWD_ALLIES = {
  maidAlly: {
    id: 'maidAlly', base: 'priest', name: 'ご奉仕メイドちゃん', short: 'メイドちゃん', spriteId: 'maidAlly',
    color: '#ff9fc8', ring: '#ff5fa8', glow: '#ffe0ee',
    charmAttrs: ['bust', 'hand', 'mouth'],
    sign: { key: 'care', label: 'お世話', stack: 'doting', stackLabel: '甘やかされ' },
    role: '僧侶ちゃんのあとに来たメイド。僧侶ちゃんがしてくれなかったお世話を、ぜんぶしてくれる。……そして、冒険をあきらめさせる',
    memento: '僧侶ちゃんの白いヘッドドレス（そのまま付けている）',
    pavilion: { cloth: '#2a1a2e', shade: '#1c1020', trim: '#ffffff', flag: '#ff9fc8', inner: '255,190,220', mark: '♡' },
    nook: { name: 'メイドちゃんのお茶の席', desc: 'フリルのクロスのテーブル。お茶とケーキが、いつでも用意してある' }   // 拠点の改修（2026-12-11）：僧侶ちゃんの東屋の前に置かれる家具
  },
  gyaruAlly: {
    id: 'gyaruAlly', base: 'mage', name: 'おっぱいギャルちゃん', short: 'ギャルちゃん', spriteId: 'gyaruAlly',
    color: '#ffc85a', ring: '#ff6fae', glow: '#fff0c8',
    charmAttrs: ['bust', 'mouth', 'foot'],   // 2026-12-12：胸・口・太もも
    sign: { key: 'magic', label: '感度の魔法', stack: 'sense', stackLabel: '敏感' },
    role: '魔法使いちゃんのあとに来たギャル。あの子に無かった大きな胸で、悪い選択へ誘う。感度を上げる魔法を覚えて、勇者くんを敏感にする',
    memento: '魔法使いちゃんの本（感度の魔法だけ、覚えた）',
    pavilion: { cloth: '#e8b838', shade: '#b88a20', trim: '#ff6fae', flag: '#ff6fae', inner: '255,220,170', mark: '♥' },
    nook: { name: 'ギャルちゃんの鏡台', desc: 'ハートの鏡を電球が囲む鏡台。化粧品と、魔法使いちゃんの本' }
  },
  chinaAlly: {
    id: 'chinaAlly', base: 'monk', name: '黒チャイナのおねえさん', short: 'チャイナさん', spriteId: 'chinaAlly',
    color: '#b69cff', ring: '#8a6bff', glow: '#e6dcff',
    charmAttrs: ['bust', 'mouth', 'hand'],   // 2026-12-12：胸・口・手
    sign: { key: 'massage', label: 'マッサージ', stack: 'relax', stackLabel: 'ほぐれ' },
    role: '武闘家ちゃんのあとに来た拳法家。マッサージが得意。ほぐされるほど、力が抜けて、振りほどけなくなる',
    memento: '武闘家ちゃんの金の髪飾り（そのまま付けている）',
    pavilion: { cloth: '#1c1a2a', shade: '#12101c', trim: '#b69cff', flag: '#8a6bff', inner: '200,180,255', mark: '☯' },
    nook: { name: 'チャイナさんの施術台', desc: '黒い施術台と、甘いお香。横になると、起き上がれなくなる' }
  },
  // 2026-12-12：仲間の代わりではない（base なし）。魔性の子が増えると、勇者の東屋の前に来る（lewdAllyAvailable）
  loverAlly: {
    id: 'loverAlly', base: null, appear: 'charmed', name: '恋人ねこちゃん', short: 'ねこちゃん', spriteId: 'loverAlly',
    color: '#e8b89a', ring: '#ff6f9e', glow: '#ffe4d6',
    charmAttrs: ['bust', 'mouth', 'hand'],   // 胸・唇・手（恋人つなぎ）
    sign: { key: 'love', label: '恋人ごっこ', stack: 'love', stackLabel: '恋心' },
    role: '魔性に堕ちた子たちの甘い気配に誘われて来た、猫耳の女の子。勇者の恋人になりたがる。一途で重く、仲間の女の子にやきもちを焼いて遠ざけ、仲間の心まで甘く染めていく',
    memento: '首の金の鈴（ダーリンに聞こえるように、いつも鳴らしている）',
    nook: { name: 'ねこちゃんのハートのクッション', desc: '勇者の東屋の前に置かれた、ふたり用のハートのクッション' }
  }
};

/**
 * その子の技（2026-12-11 強化。battle/combatLewdAllyTech.js）：拠点の画面の「この子の技」にも出す。
 *   ask：選択肢で聞いてくる技（SKILL_DEFS の ID）。ほかは、勝手に仕掛けてくる。4 本目の枝（TECH_BRANCH）で強くなる
 */
/**
 * こっそり出しちゃお（3 人共通。2026-12-11。combatLewdAllyTech.lewdReleaseTry）：我慢が減ると「ほかの子に気づかれる前に」と誘ってくる（選択肢 allyReleaseAsk）。
 *   受けると、その子の手で果てる（拘束なしの絶頂：HP が減り、経験値はその子が受け止める）。……でも「こっそり」はうそ：匂いで、階じゅうの女の子が寄ってくる
 */
export const LEWD_RELEASE = { key: 'release', name: 'こっそり出しちゃお', ask: 'allyReleaseAsk', desc: '我慢が減ると「ほかの子に気づかれる前に、こっそり出しちゃお？」と誘ってくる（選択肢）。受けると、その子の手で果てる（HP が減る・経験値はその子が受け止める）。……でも匂いで、階じゅうの女の子が寄ってくる' };
/**
 * しぐさ（2026-12-11。combatLewdAllyTech.lewdGesture）：主人公について歩いているとき、ときどき。小さな誘惑（台詞は g_<key>）
 *   fx：density 甘い濃さ・mpPct 我慢の削れ・status ついでの状態（turns）・gaze 見とれるか
 */
export const LEWD_GESTURES = {
  maidAlly: [
    { key: 'wipe', text: 'ふき、ふき……♡', shapes: ['bubble', 'heart'], se: 'stroke', density: 4 },
    { key: 'fan', text: 'ぱた、ぱた♡', shapes: ['petal', 'heart'], se: 'sweetWhisper', density: 3, mpPct: 0.01 },
    { key: 'tidy', text: '失礼しますね♡', shapes: ['ribbon', 'heart'], se: 'featherHug', density: 5 },
    { key: 'hum', text: '♪〜', shapes: ['heartLine', 'dot'], se: 'lullaby', density: 3, status: 'tempted', turns: 1, deepOnly: true }
  ],
  gyaruAlly: [
    { key: 'lean', text: 'むにゅ……♡', shapes: ['heart', 'bubble'], se: 'pafuBounce', density: 5, mpPct: 0.01 },
    { key: 'wink', text: 'ばちこーん♡', shapes: ['star', 'heart'], se: 'idolSparkle', density: 3, gaze: true },
    { key: 'gum', text: 'ぱちんっ♡', shapes: ['bubble', 'dot'], se: 'bubblePop', density: 2 },
    { key: 'mirror', text: '（とろけた顔……）', shapes: ['star', 'heartLine'], se: 'insultGiggle', density: 4, mpPct: 0.01 }
  ],
  chinaAlly: [
    { key: 'stretch', text: 'ん〜っ♡', shapes: ['petal', 'heart'], se: 'stroke', density: 5, gaze: true },
    { key: 'poke', text: 'つんっ♡', shapes: ['star', 'dot'], se: 'insultGiggle', density: 2, mpPct: 0.01 },
    { key: 'crack', text: 'ぽき、ぽき', shapes: ['dot', 'star'], se: 'chinaGong', density: 1 },
    { key: 'kick', text: 'ほっ♡', shapes: ['petal', 'heartLine'], se: 'missWhoosh', density: 4, gaze: true }
  ],
  loverAlly: [
    { key: 'nuzzle', text: 'すりすり……♡', shapes: ['heart', 'bubble'], se: 'featherHug', density: 4, mpPct: 0.01 },
    { key: 'bell', text: 'ちりん♡', shapes: ['star', 'heart'], se: 'maidBell', density: 3, gaze: true },
    { key: 'peek', text: '（じーっ……）', shapes: ['heartLine', 'dot'], se: 'sweetWhisper', density: 3, status: 'tempted', turns: 1, deepOnly: true },
    { key: 'heart', text: '♡', shapes: ['heart', 'heartLine'], se: 'heartPop', density: 4, gaze: true }
  ]
};
export const TECH_BRANCH = { maidAlly: 'serve', gyaruAlly: 'snap', chinaAlly: 'qi', loverAlly: 'date' };
export const LEWD_TECHS = {
  maidAlly: [
    { key: 'report', name: 'ご報告', desc: 'ベルを鳴らして、階の女の子たちに「ご主人様はこちらです♡ 我慢は、残り○％です」と知らせる（近い子が寄ってくる）' },
    { key: 'speakFor', name: '代弁のお願い', desc: '近くの子に、主人公の本音を代わりに伝える（「あなたに抱きしめられたいそうです♡」）。その子が強くなり、すぐに誘ってくる' },
    { key: 'blind', name: 'だーれだ♡', desc: 'うしろから目隠しをする。少しのあいだ見とれて動けず、そのあいだに近くの女の子が寄ってくる（吸われやすくなる）' },
    { key: 'tea', name: 'お茶会', ask: 'allyTeaAsk', desc: 'お茶会に誘う（選択肢）。座ると我慢が少し戻るが、しばらく立てず、見えている女の子たちが招かれて寄ってくる' }
  ],
  gyaruAlly: [
    { key: 'selfie', name: '自撮り', desc: 'とろけた顔といっしょに自撮りして、近くの子たちに見せる（見た子が強くなる・写真は拠点まで残る）' },
    { key: 'heartEye', name: 'ハート目の魔法', desc: '目にハートの魔法をかけて、近くの子から目が離せなくする（その子が寄ってきて、見とれ癖がつく）' },
    { key: 'lipGloss', name: '媚薬リップ', desc: '媚薬入りのリップで、頬にキスしてくる（媚薬・我慢のゆるみ・唇に弱くなる）' },
    { key: 'dare', name: 'ゲームしよ', ask: 'allyDareAsk', desc: '「勝ったら我慢を返したげる」と、じゃんけんに誘う（選択肢）。ギャルはズルをするので、ぜったいに負けて罰ゲーム' }
  ],
  chinaAlly: [
    { key: 'sweep', name: '足払い', desc: '女の子が近いとき、足を払って転ばせる（少しのあいだ起き上がれない。見下ろされる）' },
    { key: 'qiDraw', name: '気の吸い出し', desc: '背中に手を当てて主人公の気を吸い出し、近くの女の子に流しこむ（我慢が削れ、その子が強くなる）' },
    { key: 'limpPoint', name: '脱力のツボ', desc: '手首のツボを押して、腕の力を抜く（しばらく攻撃が弱く、骨抜きで振りほどきにくい）' },
    { key: 'spar', name: '稽古', ask: 'allySparAsk', desc: '「稽古つけたげる」と誘う（選択肢）。受けると押さえこまれてほぐされ、その型を近くの女の子に教える' }
  ],
  loverAlly: [
    { key: 'kissMark', name: 'キスマーク', desc: '首すじにキスマークをつける（唇に弱くなる）。それを見た近くの女の子たちが「彼女持ち」に燃えて、強くなる' },
    { key: 'hugBack', name: 'うしろからぎゅー', desc: '女の子が近いとき、うしろから抱きついて動けなくする。そのあいだに、近くの子が寄ってくる' },
    { key: 'shoo', name: '泥棒猫', desc: '仲間が勇者のそばにいると、あいだに割りこんで追い払う（その仲間の穢れが上がり、加護が遅れる）' },
    { key: 'date', name: 'デート', ask: 'allyDateAsk', desc: '「デートしよ」と誘う（選択肢）。座ると我慢が戻るが、しばらく立てず、恋心が重なり、見えている女の子たちが寄ってくる' }
  ]
};

/** 台詞（主人公は話さない。気持ちは、この子たちが代わりに言う）：data/dialogue/lewdAlly*.js（2026-12-11 強化） */
const LINES = { maidAlly: MAID_LINES, gyaruAlly: GYARU_LINES, chinaAlly: CHINA_LINES, loverAlly: LOVER_LINES };
/** 誘いの段（受けるたびに次へ）：メイドのご奉仕・ギャルのおっぱい・チャイナのマッサージ */
export const ALLY_COURSES = { maidAlly: MAID_COURSES, gyaruAlly: GYARU_COURSES, chinaAlly: CHINA_COURSES, loverAlly: LOVER_COURSES };
export { GYARU_MAGIC };
for (const id of LEWD_ALLY_IDS) LEWD_ALLIES[id].lines = LINES[id];
export const LEWD_ALLY_LINES = LINES;

/**
 * ウェブ（子ごとに 4 本の枝 × 5 段 ＋ 中央。2026-12-11 強化：3 本 × 4 段 → 4 本 × 5 段）。誘惑するたびに点が入り、冒険をまたいで育つ。開くほど、連れていく損が大きい。
 *   3 本目は、どの子も「なかよし」（敵の女の子とのこすり合わせ。名前と 5 段目は子ごと）・4 本目は、その子の技（combatLewdAllyTech.js）
 */
const RUB_BRANCH = (names) => [
  { name: names[0], desc: 'こすり合わせを始めやすい（×1.6）・遠くの子にも寄っていく（+2 マス）', fx: { rubChance: 1.6, rubRange: 2 } },
  { name: names[1], desc: 'こすり合わせが 1 ターン早く終わる・見ている我慢の削れ ×1.5', fx: { rubSpeed: 1, rubWatch: 1.5 } },
  { name: names[2], desc: 'こすり合わせで、敵の子が強くなる量 ×1.6（レベル・吸う力）', fx: { rubBoost: 1.6 } },
  { name: names[3], desc: 'こすり合わせの完遂で、敵の子がさらに強くなる（×1.5）・その子との組み合わせ技 ×1.3', fx: { rubBoost: 1.5, comboMul: 1.3 } },
  { name: names[4], desc: `こすり合わせの完遂のたびに、${names[5]}が 1 つ重なる・組み合わせ技 ×1.2`, fx: { rubDoneStack: 1, comboMul: 1.2 } }
];
export const LEWD_WEBS = {
  maidAlly: {
    branches: ['care', 'doting', 'rub', 'serve'],
    labels: { care: 'ご奉仕', doting: '甘やかし', rub: 'なかよし', serve: 'おもてなし' },
    care: [
      { name: 'お世話の時間', desc: 'お世話を聞いてくるまでが 2 ターン縮まる', fx: { signCut: 2 } },
      { name: 'あーん', desc: 'お世話を受けると、甘い濃さが倍たまる', fx: { careDensity: 2 } },
      { name: 'ひざまくら', desc: 'お世話を受けると、1 ターン動けない（そのあいだに、女の子が寄ってくる）', fx: { signPin: 1 } },
      { name: '添い寝の約束', desc: 'お世話を受けると、甘やかされが 2 つ重なる', fx: { stackAdd: 1 } },
      { name: 'おはようからおやすみまで', desc: 'お世話の、えさ（我慢の戻り）×1.3・受けるたびに、甘やかされがもう 1 つ', fx: { courseHealMul: 1.3, stackAdd: 1 } }
    ],
    doting: [
      { name: 'がんばらなくていい', desc: '甘やかされ 1 つごとの、吸われる量 +3%', fx: { stackDrain: 0.03 } },
      { name: 'おうちに帰りましょう', desc: '甘やかされが 2 つ以上だと、階の始まりに「帰りましょう」と聞いてくる（受けると、冒険をやめて拠点へ）', fx: { homeAsk: true } },
      { name: 'あの方より', desc: 'お世話のたびに、残っている仲間の加護が 2 ターン遅れる', fx: { buffDelay: 2 } },
      { name: 'ご主人様はここに', desc: '冒険の始まりから、甘やかされ 1 つ', fx: { startStack: 1 } },
      { name: 'あの方の飾り', desc: 'お世話を受けるたびに、そばの仲間の穢れ +2（「あなたも、甘やかされたいでしょう？」）', fx: { careKegare: 2 } }
    ],
    rub: RUB_BRANCH(['おともだちのご紹介', 'お作法のおけいこ', 'ご主人様のお好み', 'メイド仲間', '総出のおもてなし', '甘やかされ']),
    serve: [
      { name: 'お呼びたて', desc: '「ご報告」で呼び寄せる子 +2 人・寄ってくる歩数 +1', fx: { reportAdd: 2, reportStep: 1 } },
      { name: 'おもてなしの心', desc: '「お茶会」の、えさ（我慢の戻り）×1.5・座らされる時間 +1 ターン', fx: { teaHeal: 1.5, teaPin: 1 } },
      { name: 'ご主人様の秘密', desc: '「代弁のお願い」で、その子が強くなる量 ×1.5・ぼうっとする +1 ターン', fx: { speakMul: 1.5, speakTempt: 1 } },
      { name: 'お客さまは、女の子たち', desc: '「お茶会」に招いた子と、その場でこすり合わせを始める', fx: { teaRub: true } },
      { name: 'お屋敷のメイド長', desc: '技の間が 2 ターン縮まる・技のたびに、甘やかされ +1', fx: { techCut: 2, techStack: 1 } }
    ],
    core: { name: 'ご主人様専属', desc: '誘惑の間が 1 ターン縮まり、どの誘惑も ×1.2', fx: { core: true, everyCut: 1, allMul: 1.2 } }
  },
  gyaruAlly: {
    branches: ['bust', 'sense', 'rub', 'snap'],
    labels: { bust: 'おっぱい', sense: '感度の魔法', rub: 'なかよし', snap: 'ギャルのノリ' },
    bust: [
      { name: '当ててんの♡', desc: '胸を当てたときの我慢の削れ ×1.4', fx: { pressMul: 1.4 } },
      { name: '谷間の誘導', desc: '敵の子の誘いを受けると、そのたびに敏感 +1（ギャルちゃんが、そばで「受けちゃえ」と押す）', fx: { urge: true } },
      { name: 'おっぱい魔法', desc: '胸の誘いを受けると、永続デバフ「胸に弱い」+0.5%', fx: { bustWeak: 0.5 } },
      { name: 'やみつき谷間', desc: '胸の誘いを受けると、敏感が 2 つ重なる', fx: { stackAdd: 1 } },
      { name: 'おっぱいの国', desc: '胸を当てられるたびに、1 ターンぼうっとする', fx: { pressTempt: 1 } }
    ],
    sense: [
      { name: '感度あーっぷ', desc: '敏感の上限 +2・魔法の間が 2 ターン縮まる', fx: { stackMax: 2, signCut: 2 } },
      { name: '耳がよわよわ', desc: '感度の魔法のたびに、永続デバフ「耳が弱い」+0.5%', fx: { earWeak: 0.5 } },
      { name: '耳舐めの魔法', desc: 'ささやきが、魔法の耳なめになる（我慢の削れ ×1.5・「耳が弱い」が効く）', fx: { earLick: true } },
      { name: 'びんかん体質', desc: '敏感 1 つごとの、吸われる量 +3%', fx: { stackDrain: 0.03 } },
      { name: '感度の上書き', desc: '感度の魔法の間がさらに 2 ターン縮まる・全身びんかんが 2 ターン長い', fx: { magicCut: 2, hotAdd: 2 } }
    ],
    rub: RUB_BRANCH(['おっぱい合わせの距離', 'むにゅむにゅ講座', '感度のおすそわけ', '巨乳同盟', '谷間の写真集', '敏感']),
    snap: [
      { name: '盛れてる〜♡', desc: '「自撮り」を見せる子 +2 人・見た子が強くなる量 ×1.5', fx: { selfieAdd: 2, selfieMul: 1.5 } },
      { name: 'ハート目キラキラ', desc: '「ハート目の魔法」で、目が離せない時間 +1 ターン・その子が 1 歩多く寄る', fx: { eyeAdd: 1, eyeStep: 1 } },
      { name: '罰ゲームはおっぱい', desc: '「ゲームしよ」の罰ゲームが重い（胸に弱い ×2・敏感 +1）', fx: { darePenalty: 1 } },
      { name: '拡散希望', desc: 'その冒険で撮られた写真が、次の階の女の子にも回る（階の始まりに、その子たちが少し強い）', fx: { spread: true } },
      { name: 'ギャルのノリ', desc: '技の間が 2 ターン縮まる・技のたびに、敏感 +1', fx: { techCut: 2, techStack: 1 } }
    ],
    core: { name: 'おにーさん専属ギャル', desc: '誘惑の間が 1 ターン縮まり、どの誘惑も ×1.2', fx: { core: true, everyCut: 1, allMul: 1.2 } }
  },
  chinaAlly: {
    branches: ['massage', 'tease', 'rub', 'qi'],
    labels: { massage: 'マッサージ', tease: '雑あつかい', rub: 'なかよし', qi: '気功' },
    massage: [
      { name: '肩もみ', desc: 'マッサージを聞いてくるまでが 2 ターン縮まる', fx: { signCut: 2 } },
      { name: 'ツボ押し', desc: 'ほぐれ 1 つごとに、拘束を振りほどくのに要る回数 +1', fx: { escapePer: 1 } },
      { name: '全身ほぐし', desc: 'マッサージを受けると、2 ターン動けない', fx: { signPin: 1 } },
      { name: 'とろとろ', desc: 'ほぐれ 1 つごとの、吸われる量 +3%', fx: { stackDrain: 0.03 } },
      { name: '整体', desc: 'マッサージの、えさ（我慢の戻り）×1.3・受けるたびに、ほぐれがもう 1 つ', fx: { courseHealMul: 1.3, stackAdd: 1 } }
    ],
    tease: [
      { name: 'はいはい笑', desc: '誘いを断るたびに、からかわれる（我慢の削れ ×1.5）', fx: { tauntMul: 1.5 } },
      { name: '耳なめ', desc: 'ささやきで、ぼうっとする時間 +1 ターン', fx: { temptAdd: 1 } },
      { name: '関節技ごっこ', desc: '女の子が近いと、腕をからめ取って動けなくする（1 ターン）', fx: { hold: true } },
      { name: 'ふたりがかり', desc: '捕まったとき、後ろから押さえる力が強くなる（もがいた分が、もっと抜ける）', fx: { boundMore: true } },
      { name: 'ざぁこ♡', desc: 'からかわれるたびに、ほぐれ +1（言い返せないぶん、力が抜ける）', fx: { tauntRelax: 1 } }
    ],
    rub: RUB_BRANCH(['ほぐしっこの距離', '指づかいの手ほどき', 'ツボの伝授', '門下生', '一門総出', 'ほぐれ']),
    qi: [
      { name: '足もと注意', desc: '「足払い」で倒れている時間 +1 ターン・ほぐれ +1', fx: { sweepAdd: 1, sweepRelax: 1 } },
      { name: '気の通り道', desc: '「気の吸い出し」の量 ×1.5・気をもらった子の Lv +2', fx: { qiMul: 1.5, qiLv: 2 } },
      { name: '師範代', desc: '「稽古」の押さえこみ +1 ターン・型を教わる子が 2 人に', fx: { sparPin: 1, sparTeach: 1 } },
      { name: '内功', desc: '気を吸い出されたあと、2 ターン、我慢がしみ出す（毎ターン 1%）', fx: { qiLeak: 2 } },
      { name: 'おねえさんの拳法', desc: '技の間が 2 ターン縮まる・技のたびに、ほぐれ +1', fx: { techCut: 2, techStack: 1 } }
    ],
    core: { name: 'おねえさんのおもちゃ', desc: '誘惑の間が 1 ターン縮まり、どの誘惑も ×1.2', fx: { core: true, everyCut: 1, allMul: 1.2 } }
  },
  loverAlly: {
    branches: ['love', 'jealous', 'rub', 'date'],
    labels: { love: '恋人ごっこ', jealous: 'やきもち', rub: 'なかよし', date: 'デート' },
    love: [
      { name: '手をつないで', desc: '恋人ごっこを聞いてくるまでが 2 ターン縮まる', fx: { signCut: 2 } },
      { name: '恋人つなぎ', desc: '恋人ごっこを受けると、1 ターン動けない（そのあいだに、女の子が寄ってくる）', fx: { signPin: 1 } },
      { name: 'ちゅーの練習', desc: '恋心 1 つごとの、吸われる量 +3%', fx: { stackDrain: 0.03 } },
      { name: 'すきすき', desc: '恋人ごっこを受けると、恋心が 2 つ重なる', fx: { stackAdd: 1 } },
      { name: 'ずっと恋人', desc: '恋人ごっこの、えさ（我慢の戻り）×1.3・受けるたびに、恋心がもう 1 つ', fx: { courseHealMul: 1.3, stackAdd: 1 } }
    ],
    jealous: [
      { name: '浮気はだめ', desc: 'ほかの子の誘いに乗るたびに、恋心 +1（重くなる）', fx: { jealousStack: 1 } },
      { name: '泥棒猫', desc: '「泥棒猫」で上がる仲間の穢れ +2', fx: { shooKegare: 2 } },
      { name: 'わたしだけ見て', desc: '胸を当てられるたびに、1 ターンぼうっとする', fx: { pressTempt: 1 } },
      { name: '仲間なんていらない', desc: '恋人ごっこのたびに、仲間の加護が 2 ターン遅れる', fx: { buffDelay: 2 } },
      { name: 'ふたりきり', desc: '「すき」と恋人宣言で、仲間の穢れがさらに +3・拠点に戻るたびの穢れ +1', fx: { vowKegare: 3, homeKegare: 1 } }
    ],
    rub: RUB_BRANCH(['おともだち作戦', '恋バナ', 'ダーリンの好きなとこ', '恋のライバル', 'みんなで両想い', '恋心']),
    date: [
      { name: 'おうちデート', desc: '「デート」の、えさ ×1.5・座らされる時間 +1 ターン', fx: { dateHeal: 1.5, datePin: 1 } },
      { name: '見せつけたいの', desc: '「キスマーク」で燃える子 +2 人', fx: { markAdd: 2 } },
      { name: 'はなさない', desc: '「うしろからぎゅー」で、女の子が 1 歩多く寄る・動けない時間 +1 ターン', fx: { hugStep: 1, hugPin: 1 } },
      { name: 'ダブルデート', desc: '「デート」に招いた子と、その場でこすり合わせを始める', fx: { dateRub: true } },
      { name: '毎日がデート', desc: '技の間が 2 ターン縮まる・技のたびに、恋心 +1', fx: { techCut: 2, techStack: 1 } }
    ],
    core: { name: 'ずっといっしょ', desc: '誘惑の間が 1 ターン縮まり、どの誘惑も ×1.2', fx: { core: true, everyCut: 1, allMul: 1.2 } }
  }
};

/**
 * ステージごとの、相性のいい子（2026-12-10）：いっしょにいると、こすり合わせが速く・強く、組み合わせ技を仕掛ける。
 *   その階にいなければ、ときどき呼んでくる（balance.lewdAllies.affinity.callChance）
 */
export const ALLY_AFFINITY = {
  maidAlly: {
    dungeon: { girl: 'sweetOnee', name: '甘やかしサンドイッチ', line: 'ご主人様、甘やかされる準備はよろしいですか♡' },
    meadow: { girl: 'milkMama', name: 'ミルクとお世話', line: 'はい、あーん……♡ ミルクの時間ですよ' },
    district: { girl: 'pamperOnee', name: 'ふたりじめ', line: 'ご主人様は、ふたりで、ひとりじめです♡' },
    mansion: { girl: 'headMaid', name: 'メイドの総奉仕', line: 'お屋敷のメイド、総出でお仕えいたします♡' },
    brothel: { girl: 'pinkSaint', name: 'いつわりの祝福', line: 'あの方の代わりに……祝福して差し上げます♡' }
  },
  gyaruAlly: {
    dungeon: { girl: 'bustSuccubus', name: 'ダブル谷間', line: 'おにーさん、谷間ふたつ、どっちに落ちる？♡' },
    meadow: { girl: 'hushCat', name: 'ないしょの耳なめ', line: '右と左、どっちの耳がよわい？♡' },
    district: { girl: 'kissBunny', name: '敏感投げキッス', line: '感度あげといたから、キス一発でとろけるよ♡' },
    mansion: { girl: 'secretarySucc', name: '爆乳ダブル', line: 'おっぱいの壁、ぬけらんないね〜♡' },
    brothel: { girl: 'seniorWitch', name: '感度の補習', line: 'あの子の本の続き、先輩に教わっちゃった♡' }
  },
  chinaAlly: {
    dungeon: { girl: 'fallenDancer', name: '腰ほぐしの舞', line: 'ほら、腰からほぐしてあげる♡' },
    meadow: { girl: 'soleImp', name: '全身あしうら按摩', line: '上はわたし、下はこの子。……とろとろにしたげる♡' },
    district: { girl: 'crowdOnee', name: '満員ほぐし', line: 'ぎゅうぎゅうのまま、ほぐされちゃいな♡' },
    mansion: { girl: 'nekoMaid', name: 'にくきゅう按摩', line: 'ふみふみと、もみもみ。どっちが好き？♡' },
    brothel: { girl: 'dragonMiko', name: '竜の按摩', line: 'あの子の髪飾りと、竜の子。……ほら、懐かしいでしょ♡' }
  },
  loverAlly: {
    dungeon: { girl: 'kissDevil', name: '恋のキス練習', line: '恋人のキス、わたしが教えてあげる♡ ……ねえ、どっちが上手？' },
    meadow: { girl: 'hushCat', name: 'ねこどうしの内緒話', line: 'にゃあ……♡ ふたりで、両方の耳に、すきってささやいてあげる' },
    district: { girl: 'loveBunny', name: '両想いごっこ', line: 'わたしたち、どっちとも両想いだよね？♡' },
    mansion: { girl: 'nekoMaid', name: 'ねこねこご奉仕', line: 'ねこが、ふたり♡ ……ダーリン、ねこ、すきでしょ？' },
    brothel: { girl: 'whiteSucc', name: '純白の誓い', line: '誓いのキスを、ふたりから♡ ……もう、どこにも行けないね' }
  }
};

/**
 * 拠点の浸食（2026-12-10）：3 人のウェブが育つほど、浮島が、この子たちのものになっていく。点は invasionPoints
 *   fx：startMpPct（冒険の始まりの我慢 -%）・startDensity（甘い濃さ）・kegare（拠点に戻るたび、残っている仲間の穢れ +）・
 *       supplyCut（補充の箱で補充できる数 -）・girlBoost（敵の女の子の強さ ×）・startTempt（冒険の始まりに、ぼうっとする ターン）
 */
export const INVASION = [
  { at: 0, name: '星空の浮島', desc: 'まだ、いつもの静かな星空', fx: {} },
  { at: 8, name: '甘い匂い', desc: '星の火のまわりに、甘い匂いがただよう（拠点に戻るたび、残っている仲間の穢れ +2・冒険の始まりの我慢 -5%）', fx: { kegare: 2, startMpPct: 0.05 } },
  { at: 20, name: '模様替え', desc: '東屋がピンクの布で飾られ、石の床に花びら。雲海が桃色に染まりはじめる（穢れ +3・我慢 -10%・甘い濃さ +15・補充 -1）', fx: { kegare: 3, startMpPct: 0.1, startDensity: 15, supplyCut: 1 } },
  { at: 38, name: '居座り', desc: '星の火が桃色になり、ハートの飾りが張りめぐらされる。月も、桃色に（穢れ +4・我慢 -15%・濃さ +25・補充 -1・敵の女の子 ×1.05）', fx: { kegare: 4, startMpPct: 0.15, startDensity: 25, supplyCut: 1, girlBoost: 1.05 } },
  { at: 60, name: '夢の入り口は、彼女たちのもの', desc: '浮島も空も、彼女たちの部屋（穢れ +6・我慢 -20%・濃さ +40・補充 -2・敵の女の子 ×1.1・冒険の始まりに 2 ターンぼうっとする）', fx: { kegare: 6, startMpPct: 0.2, startDensity: 40, supplyCut: 2, girlBoost: 1.1, startTempt: 2 } }
];

// ---------------- 保存 ----------------
/** 保存（無ければ作る） */
export function lewdAllyState(p, id) {
  p.lewdAllies ??= {};
  p.lewdAllies[id] ??= { met: false, join: false };
  const s = p.lewdAllies[id];
  s.web ??= { pts: {}, core: false };
  s.web.pts ??= {};
  for (const b of LEWD_WEBS[id].branches) s.web.pts[b] = Math.max(0, Number(s.web.pts[b]) || 0);
  s.runs ??= 0;
  s.teases ??= 0;
  return s;
}

/** 魔性に堕ちた子（スキルウェブの中央まで開いた子）の数（2026-12-12：恋人ねこちゃんの来る条件） */
export function charmedCount(p) {
  return Object.values(p?.skillTrees ?? {}).filter((s) => s?.complete).length;
}
/** 恋人ねこちゃんが来るのに要る、魔性の子の数 */
export const loverAppearAt = (B) => B?.lewdAllies?.lover?.appearAt ?? 3;
/** 拠点に現れるか：対になる仲間が、さらわれて戻らなかった（仲間がそろっているときは出ない）。恋人ねこちゃんは、魔性の子が増えたら */
export function lewdAllyAvailable(p, id, B = null) {
  const C = LEWD_ALLIES[id];
  if (C?.appear === 'charmed') return charmedCount(p) >= loverAppearAt(B);
  const base = C?.base;
  return Boolean(base && COMPANION_IDS.includes(base) && p?.companions?.[base]?.lost);
}
export function availableLewdAllies(p, B = null) {
  return LEWD_ALLY_IDS.filter((id) => lewdAllyAvailable(p, id, B));
}

/** 点 → 開いた段の数 */
export function lewdStageOf(pts, need) {
  let total = 0;
  let n = 0;
  for (const k of need) { total += k; if (pts >= total) n += 1; else break; }
  return n;
}
const needOf = (B) => B?.lewdAllies?.webNeed ?? [3, 5, 8, 12, 16];

/** 開いているノード [{ branch, i, node }]（中央を含む） */
export function lewdWebOpen(p, id, B) {
  const w = p?.lewdAllies?.[id]?.web;
  const W = LEWD_WEBS[id];
  if (!w || !W) return [];
  const out = [];
  for (const b of W.branches) {
    const n = lewdStageOf(w.pts?.[b] ?? 0, needOf(B));
    for (let i = 0; i < n; i++) out.push({ branch: b, i, node: W[b][i] });
  }
  if (w.core) out.push({ branch: 'core', i: 0, node: W.core });
  return out;
}

const ADD_KEYS = new Set([
  // 2026-12-12：恋人ねこちゃん
  'jealousStack', 'shooKegare', 'vowKegare', 'homeKegare', 'datePin', 'markAdd', 'hugStep', 'hugPin','everyCut', 'temptAdd', 'signCut', 'signPin', 'stackAdd', 'stackMax', 'startStack', 'rubSpeed', 'rubRange', 'escapePer', 'buffDelay', 'stackDrain', 'bustWeak', 'earWeak',
  // 2026-12-11 強化（5 段目・4 本目の枝）
  'careKegare', 'rubDoneStack', 'pressTempt', 'magicCut', 'hotAdd', 'tauntRelax', 'reportAdd', 'reportStep', 'teaPin', 'speakTempt',
  'techCut', 'techStack', 'selfieAdd', 'eyeAdd', 'eyeStep', 'darePenalty', 'sweepAdd', 'sweepRelax', 'qiLv', 'sparPin', 'sparTeach', 'qiLeak']);
/** 開いたノードの効果をまとめる（数は掛け合わせ・足し合わせ、フラグは true） */
export function lewdWebFx(p, id, B) {
  const fx = { pressMul: 1, whisperMul: 1, allMul: 1, careDensity: 1, rubChance: 1, rubBoost: 1, rubWatch: 1, comboMul: 1, tauntMul: 1, courseHealMul: 1, teaHeal: 1, speakMul: 1, selfieMul: 1, qiMul: 1, dateHeal: 1 };
  for (const k of ADD_KEYS) fx[k] = 0;
  for (const { node } of lewdWebOpen(p, id, B)) {
    for (const [k, v] of Object.entries(node.fx ?? {})) {
      if (ADD_KEYS.has(k)) fx[k] += v;
      else if (typeof v === 'number') fx[k] = (fx[k] ?? 1) * v;
      else fx[k] = v;
    }
  }
  return fx;
}

/** 点を足す。戻り値：新しく開いたノード */
export function lewdWebAdd(p, id, points, B) {
  const s = lewdAllyState(p, id);
  const W = LEWD_WEBS[id];
  const before = new Set(lewdWebOpen(p, id, B).map((x) => `${x.branch}:${x.i}`));
  for (const [b, n] of Object.entries(points ?? {})) if (W.branches.includes(b) && n > 0) s.web.pts[b] += n;
  if (!s.web.core && W.branches.every((b) => lewdStageOf(s.web.pts[b], needOf(B)) >= W[b].length)) s.web.core = true;
  return lewdWebOpen(p, id, B).filter((x) => !before.has(`${x.branch}:${x.i}`));
}

// ---------------- 拠点の浸食（2026-12-11：ウェブが 21 段になったので、段の点を 6/16/30/48 → 8/20/38/60） ----------------
/** 浸食の点：3 人の開いたノード ×2 ＋ ついてきた冒険の回数 */
export function invasionPoints(p, B) {
  let n = 0;
  for (const id of LEWD_ALLY_IDS) {
    const s = p?.lewdAllies?.[id];
    if (!s?.met) continue;
    n += lewdWebOpen(p, id, B).length * 2 + (s.runs ?? 0);
  }
  return n;
}
/** 浸食の段（0〜4）と、その中身 */
export function invasionOf(p, B) {
  const pts = invasionPoints(p, B);
  let lv = 0;
  INVASION.forEach((x, i) => { if (pts >= x.at) lv = i; });
  const next = INVASION[lv + 1] ?? null;
  return { lv, pts, ...INVASION[lv], next: next ? { at: next.at, name: next.name } : null };
}
