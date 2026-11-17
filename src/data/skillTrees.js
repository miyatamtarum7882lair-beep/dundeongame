// File: src/data/skillTrees.js
// 敵ごとのスキルツリー（docs/rework-plan.md 5 章）。中身は子ごとのキャラ設計書から書く。
//   枝 3 本 × 5 段と、3 本が 5 段に届くとひらく「完全体」。進み具合はゲームをまたいで残る（persistent.skillTrees）
//   点の入り方：絶頂のしかた・負け方ごとに balance.js の climaxKinds・skillTree.defeat。深い絶頂は ×deepClimax.pointMul
//   処理は battle/skillTree.js（点・段・効果）と battle/combatTree.js（戦闘の中の演出）
//
// 書き方
//   charm / cruel / tease：段の配列（5 つ。1 段目から）。complete：完全体
//   段 = { name, desc, effects: [効果, ...] }
//   効果
//     { kind: 'skill', id }            技を覚える（data/skills.js の技。特殊攻撃・拘束技どちらも）
//     { kind: 'mul', key, value }      倍率。key は drain（MP・経験値を吸う量）・climaxDrain（絶頂の瞬間の吸い上げ）
//     { kind: 'flag', id }             その子だけのしくみを開く（battle/girls/<子のID>.js が treeFlag で見る）
//   branchNames：画面に出す枝の名前を、その子だけのものにする（中身の分類は 魅力・凶悪・意地悪 のまま）
//   favorite：得意な絶頂（その種類で果てさせると、点が skillTree.favoriteMul 倍）
//   points：絶頂の種類ごとの点を、その子だけ変える（例: { gaze: { charm: 3 } }）

export const BRANCHES = {
  charm: { label: '魅力', color: '#ff7bb5', desc: 'その子の魅力が際立つ。見とれ・誘惑・チャームポイント' },
  cruel: { label: '凶悪', color: '#b85cff', desc: '吸う量・拘束・とどめが凶悪になる' },
  tease: { label: '意地悪', color: '#ffd36b', desc: '焦らし・うその予告・弱点を突く。意地悪になる' }
};
export const BRANCH_IDS = Object.keys(BRANCHES);

/** その子の枝の名前（branchNames があれば、それ） */
export function branchLabel(speciesId, branch) {
  return SKILL_TREES[speciesId]?.branchNames?.[branch] ?? BRANCHES[branch]?.label ?? branch;
}

const mul = (key, value) => ({ kind: 'mul', key, value });
const skill = (id) => ({ kind: 'skill', id });
const flag = (id) => ({ kind: 'flag', id });

// シーフちゃん（docs/girls/thiefChan.md 6 章）。背中の道 = 凶悪・心泥棒の道 = 魅力・金庫の道 = 意地悪
const THIEF_TREE = {
  branchNames: { charm: '心泥棒の道', cruel: '背中の道', tease: '金庫の道' },
  favorite: ['selfAccept', 'showTouch'],
  charm: [
    { name: 'ちらり上手', desc: '谷間のお宝ちらり見せが ×1.6。警戒心を盗む', effects: [flag('thief.peek')] },
    { name: '意地泥棒', desc: '心盗みの投げキッスが当たると、誘惑に弱くなる（注意散漫）', effects: [flag('thief.kissSteal'), mul('drain', 1.1)] },
    { name: '好意泥棒', desc: '心盗みの投げキッスで、ときどき魅了される', effects: [flag('thief.like')] },
    { name: '私だけ見て', desc: '彼女が見えているあいだ、ほかの子への攻撃が空振りしやすい', effects: [flag('thief.watchMe'), mul('drain', 1.15)] },
    { name: '大怪盗のハート泥棒', desc: '最上位技「大怪盗のハート泥棒」を覚える（遠距離）', effects: [skill('thiefUltHeart'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: '忍び足', desc: '「忍び足の背後取り」を覚える。背後へ回り込み、そのまま抱きつく', effects: [skill('thiefShadow'), flag('thief.shadow')] },
    { name: 'だせだせ♡強化', desc: '背面ホールドの「だせだせ♡」「出させる」が ×1.6', effects: [flag('thief.dasedase')] },
    { name: 'ずっとおんぶ', desc: '拘束が終わっても、背中に張りついて離れない（次の拘束が決まりやすい）', effects: [flag('thief.cling'), mul('drain', 1.1)] },
    { name: '手ずから貢がせ', desc: '拘束中、主人公自身の手で、アイテムやお金を差し出させる', effects: [flag('thief.tribute'), mul('climaxDrain', 1.25)] },
    { name: '全搾りの背面ホールド', desc: '最上位技「全搾りの背面ホールド」を覚える（はじめから「出させる」）', effects: [skill('thiefUltHold'), mul('climaxDrain', 1.3)] }
  ],
  tease: [
    { name: '谷間の金庫', desc: '胸元の金庫に、2 倍の速さで貯まる', effects: [flag('thief.vaultPlus')] },
    { name: '溜め込み癖', desc: '金庫の段ごとに吸う量 +15%。欲張るので、盗んだ直後は隙ができる', effects: [flag('thief.greedy')] },
    { name: '利子', desc: '金庫が、ターンごとに少しずつ増える', effects: [flag('thief.interest'), mul('drain', 1.1)] },
    { name: '山分けの帳簿', desc: '盗むお金が 2 倍', effects: [flag('thief.split'), mul('climaxDrain', 1.2)] },
    { name: '胸元の金庫、大開放', desc: '最上位技「胸元の金庫、大開放」を覚える（貯めた分だけ重い）', effects: [skill('thiefUltVault'), mul('drain', 1.15)] }
  ],
  complete: {
    name: '専属カモ契約',
    desc: '透明化を覚え、背後から現れる（攻撃が当たると解ける）。もう逃げない。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [flag('thief.cloak'), mul('drain', 1.5), mul('climaxDrain', 1.5)]
  }
};

// キス小悪魔（docs/girls/kissDevil.md 6 章）。キスの道 = 魅力・吸い上げの道 = 凶悪・焦らしキスの道 = 意地悪
const KISS_TREE = {
  branchNames: { charm: 'キスの道', cruel: '吸い上げの道', tease: '焦らしキスの道' },
  favorite: ['skill', 'gaze'],
  charm: [
    { name: 'どこまでも追いかけキス', desc: '「どこまでも追いかけキス」を覚える（6 マス先まで届く）', effects: [skill('kissHoming')] },
    { name: '消えないキス', desc: 'キスの印が減るまで、3 ターンかかる', effects: [flag('kiss.slowDecay'), mul('drain', 1.1)] },
    { name: 'とろける視線', desc: '印 3 から、彼女のほうへ歩いてしまう', effects: [flag('kiss.walk3')] },
    { name: '二重のくちびる', desc: '彼女の技が当たると、印が 2 つつく', effects: [flag('kiss.doubleMark'), mul('drain', 1.15)] },
    { name: '閉じこめる、くちびるの檻', desc: '最上位技「閉じこめる、くちびるの檻」を覚える（印が一気に 3 つ）', effects: [skill('kissPrison'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: '吸い込みの波', desc: '深吸いバキュームキス ×1.35', effects: [flag('kiss.wave')] },
    { name: '長いすくみ', desc: '動けない時間が 3 ターンになる', effects: [flag('kiss.longPin')] },
    { name: '深吸い', desc: '深吸いバキュームキス +60%', effects: [flag('kiss.deep'), mul('climaxDrain', 1.2)] },
    { name: '離れないくちびる', desc: '抱きしめキスのあいだ、3 秒ごとに印 +1', effects: [flag('kiss.hugMark'), mul('drain', 1.15)] },
    { name: '魂まで吸うバキュームキス', desc: '最上位技「魂まで吸うバキュームキス」を覚える', effects: [skill('kissSoul'), mul('climaxDrain', 1.3)] }
  ],
  tease: [
    { name: '寸止めキス', desc: '唇が触れる寸前で止める。絶頂の瞬間の吸い上げ +20%', effects: [mul('climaxDrain', 1.2)] },
    { name: 'うそのキス', desc: '投げキッス三連射 ×1.3（予告とちがう向きに曲がる）', effects: [flag('kiss.feint')] },
    { name: 'キスをおあずけ', desc: '印 4 になると、わざと止めて焦らす（焦らしが 1.6 倍長い）', effects: [flag('kiss.tease'), mul('drain', 1.1)] },
    { name: 'キスしてほしい？', desc: '誘い「キスしてほしい？」を覚える。受けると印 +2', effects: [skill('kissAsk')] },
    { name: 'キスの大嵐', desc: '最上位技「キスの大嵐」を覚える（市松が交互に光る予告）', effects: [skill('kissStorm'), mul('drain', 1.15)] }
  ],
  complete: {
    name: 'くちびるの女王',
    desc: '印が 6 まで重なる（印 6 のバキュームキスが、いちばん重い）。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [flag('kiss.queen'), mul('drain', 1.5), mul('climaxDrain', 1.5)]
  }
};

// ももちゃん（docs/girls/peachGal.md 7 章）。甘えんぼの道 = 魅力・むんむんの道 = 凶悪・おねだりの道 = 意地悪
const PEACH_TREE = {
  branchNames: { charm: '甘えんぼの道', cruel: 'むんむんの道', tease: 'おねだりの道' },
  favorite: ['selfAccept', 'showTouch'],
  points: { giveUp: { charm: 6 } },   // 自分から負けさせるのが得意：あきらめると、点が 2 倍
  charm: [
    { name: 'すりすり上手', desc: 'すりすりで、とろけ +20', effects: [flag('peach.rubUp')] },
    { name: 'ふりふり', desc: 'ももふりふりアピールで、目が離せなくなる', effects: [flag('peach.gaze'), mul('drain', 1.1)] },
    { name: 'なかよし', desc: '仲良し度の上がり方が 1.5 倍', effects: [flag('peach.friendUp')] },
    { name: 'ぎゅー', desc: '拘束で吸う量 ×1.3', effects: [flag('peach.hug'), mul('drain', 1.15)] },
    { name: 'だいすき全力ダイブ', desc: '最上位技「だいすき全力ダイブ」を覚える（3 マス先から飛びこむ）', effects: [skill('peachDive'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: '甘い残り香ばらまき', desc: '「甘い残り香ばらまき」を覚える（逃げ道をふさぐ匂いのもや）', effects: [skill('peachMist')] },
    { name: 'むんむん', desc: 'まわりのもやが 3 マスになり、とろけが 1.5 倍溜まる', effects: [flag('peach.wide')] },
    { name: 'ももクッション改', desc: 'ももクッションで吸う量 ×1.4', effects: [flag('peach.cushion'), mul('climaxDrain', 1.2)] },
    { name: '残り香', desc: '彼女が倒れても、もやが残る。吸う量 +15%', effects: [mul('drain', 1.15)] },
    { name: 'ももの香りの大嵐', desc: '最上位技「ももの香りの大嵐」を覚える（広い安全地帯の予告）', effects: [skill('peachTempest'), mul('climaxDrain', 1.3)] }
  ],
  tease: [
    { name: 'すねる', desc: 'おねだりを断ると、すねて少し吸う', effects: [flag('peach.sulk')] },
    { name: '聞き直し', desc: '断ったあと、もう一度だけ聞き直す', effects: [flag('peach.reask'), mul('drain', 1.1)] },
    { name: 'おねだり上手', desc: 'とろけ 30 から、おねだりを 2 倍使う', effects: [flag('peach.beg')] },
    { name: 'がんばらなくていいよ', desc: 'とろけ 90 で、「あきらめる」をやさしく勧めてくる（選ぶのはプレイヤー）', effects: [flag('peach.giveUp'), mul('climaxDrain', 1.25)] },
    { name: 'ふたりで負けよ♡のおねだり', desc: '最上位技「ふたりで負けよ♡のおねだり」を覚える', effects: [skill('peachTogether'), mul('drain', 1.15)] }
  ],
  complete: {
    name: 'ずっとなかよしの香り',
    desc: 'もやが階全体にうっすら広がる（どこにいても、とろけが溜まる）。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [flag('peach.everywhere'), mul('drain', 1.5), mul('climaxDrain', 1.5)]
  }
};

// メイドさん（docs/girls/jitoMaid.md 6 章）。脚線の道 = 魅力・膝の道 = 凶悪・観察の道 = 意地悪
const MAID_TREE = {
  branchNames: { charm: '脚線の道', cruel: '膝の道', tease: '観察の道' },
  favorite: ['edgeBreak', 'declared'],
  charm: [
    { name: '見とれさせる脚', desc: 'ちらり絶対領域で、目が離せなくなる', effects: [flag('maid.gaze')] },
    { name: '胸元の手帳', desc: '読み上げのとき、手帳を胸元から出す仕草が見せつけになる（読み上げ ×1.4）', effects: [flag('maid.notebook'), mul('drain', 1.1)] },
    { name: '観察される視線', desc: '見とれると、観察 +1', effects: [flag('maid.gazeWatch')] },
    { name: '黒タイツの脚線', desc: 'ちらり絶対領域 ×1.5', effects: [flag('maid.legs'), mul('drain', 1.15)] },
    { name: '脚組みかえの見せつけ', desc: '最上位技「脚組みかえの見せつけ」を覚える（遠距離）', effects: [skill('maidUltLeg'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: 'ぐりぐり', desc: '膝ぐりぐりの 2 段目・3 段目 ×1.3', effects: [flag('maid.grind')] },
    { name: '絡める脚', desc: '拘束が終わっても、脚を絡めて離さない（次の拘束が決まりやすい）', effects: [flag('maid.cling'), mul('drain', 1.1)] },
    { name: 'ぐりぃっ', desc: '膝ぐりぐりの 3 段目に、すぐ届く（身を任せると、さらに強い）', effects: [flag('maid.grind3'), mul('climaxDrain', 1.2)] },
    { name: '寸止めの膝', desc: '焦らしが 1.6 倍長い（寸止めの決壊を狙う）', effects: [flag('maid.edge'), mul('climaxDrain', 1.2)] },
    { name: '全力の膝ぐりぐりご奉仕', desc: '最上位技「全力の膝ぐりぐりご奉仕」を覚える（拘束）', effects: [skill('maidUltKnee'), mul('climaxDrain', 1.3)] }
  ],
  tease: [
    { name: '先回りの足払い', desc: '「先回りの足払い」を覚える（動く先に立って、足を払う）', effects: [skill('maidTrip')] },
    { name: '観察上手', desc: '観察の上がり方が 1.5 倍', effects: [flag('maid.fastWatch'), mul('drain', 1.1)] },
    { name: '的確', desc: '弱点の部位を突く技 ×1.3', effects: [flag('maid.weakUp')] },
    { name: '早めの宣言', desc: '観察 3 から、果てる宣言をする', effects: [flag('maid.earlyDeclare'), mul('climaxDrain', 1.2)] },
    { name: '二重予告の本日の弱点', desc: '最上位技「二重予告の本日の弱点」を覚える（広い予告）', effects: [skill('maidUltReport'), mul('drain', 1.15)] }
  ],
  complete: {
    name: '完璧な専属メイド',
    desc: '観察が冒険をまたいで残る（次の冒険は、観察 2 から）。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [flag('maid.perfect'), mul('drain', 1.5), mul('climaxDrain', 1.5)]
  }
};

// 甘やかしお姉さん（docs/girls/sweetOnee.md 6 章）。なでなでの道 = 魅力・抱きしめの道 = 凶悪・あやしの道 = 意地悪
const SWEET_TREE = {
  branchNames: { charm: 'なでなでの道', cruel: '抱きしめの道', tease: 'あやしの道' },
  favorite: ['afterglow', 'burst'],
  charm: [
    { name: 'なでなで上手', desc: 'なでなでで、安心 +15', effects: [flag('sweet.pat')] },
    { name: 'あたたかい指先', desc: '指先ハートの贈りもので、見とれやすくなる', effects: [flag('sweet.gaze'), mul('drain', 1.1)] },
    { name: '消えない安心', desc: '安心が下がる速さが半分', effects: [flag('sweet.slow')] },
    { name: 'やさしい手', desc: '安心が高いほど、どの技も強い（×1.3 まで）', effects: [flag('sweet.soft'), mul('drain', 1.15)] },
    { name: '極上の手のなでなで', desc: '最上位技「極上の手のなでなで」を覚える（安心 +40）', effects: [skill('sweetUltPat'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: '恋人つなぎ改', desc: '恋人つなぎ ×1.3', effects: [flag('sweet.hold')] },
    { name: 'とろとろ', desc: 'とろとろ甘やかしドレイン ×1.4', effects: [flag('sweet.drain'), mul('climaxDrain', 1.2)] },
    { name: '離さない腕', desc: '果てたあとも、抱いたまま離さない（追い絶頂が起きやすい）', effects: [flag('sweet.cling')] },
    { name: 'ぜんぶ預けて', desc: '安心 100 で捕まると、さらに深く身を任せてしまう', effects: [flag('sweet.deep'), mul('climaxDrain', 1.25)] },
    { name: 'ぜんぶ受けとめる抱擁', desc: '最上位技「ぜんぶ受けとめる抱擁」を覚える（安心 80 から）', effects: [skill('sweetUltHug'), mul('climaxDrain', 1.3)] }
  ],
  tease: [
    { name: 'なぐさめ上手', desc: 'ほかの子に吸われた主人公を慰めると、安心 +20', effects: [flag('sweet.comfort')] },
    { name: '偽の休憩所', desc: '「偽の休憩所」を覚える（回復できそうに見えて、座りこむと吸われる）', effects: [skill('sweetSpot'), mul('drain', 1.1)] },
    { name: '早めの付け込み', desc: '付け込みが、安心 70 から始まる', effects: [flag('sweet.early')] },
    { name: 'やさしい嘘', desc: '断られても、安心があまり下がらない', effects: [flag('sweet.lie'), mul('climaxDrain', 1.2)] },
    { name: '二重のよしよし子守唄', desc: '最上位技「二重のよしよし子守唄」を覚える', effects: [skill('sweetUltLull'), mul('drain', 1.15)] }
  ],
  complete: {
    name: '終わらないゆりかご',
    desc: '彼女のいる階では、安心が 30 から始まる。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [flag('sweet.cradle'), mul('drain', 1.5), mul('climaxDrain', 1.5)]
  }
};

export const SKILL_TREES = {
  thiefChan: THIEF_TREE,
  kissDevil: KISS_TREE,
  peachGal: PEACH_TREE,
  jitoMaid: MAID_TREE,
  sweetOnee: SWEET_TREE
};
