// File: src/data/girlWebs.js
// 5 人のスキルウェブの中身（2026-11 の見直し。docs/skill-web.md 1 章。書き方は data/skillTrees.js の先頭）
//   charm = チャームポイントのゾーン（その部位の技）・cruel = 系統のゾーン（その系統らしいふるまい）・tease = 固有のゾーン（その子のメーター）
//   各ゾーンの 5 つ目はブリッジ：charm[4] = 必殺技（チャームポイント × 系統）・cruel[4] = 行動 AI（系統 × 固有）・tease[4] = パッシブ（固有 × チャームポイント）
//   complete = 中央：新しい強い技を覚える（中央が開くと、同じ系統・同じステージの子のウェブも進む）
const mul = (key, value) => ({ kind: 'mul', key, value });
const skill = (id) => ({ kind: 'skill', id });
const flag = (id) => ({ kind: 'flag', id });
// しくみの数値を変える（battle/skillTree.js の webCfg。2026-11-28：キス小悪魔の耳拘束）
const cfgAdd = (path, add, lim = {}) => ({ kind: 'cfg', path, add, ...lim });
const cfgMul = (path, value, lim = {}) => ({ kind: 'cfg', path, mul: value, ...lim });

// シーフちゃん（docs/girls/thiefChan.md 6 章）
export const THIEF_TREE = {
  branchNames: { charm: '心泥棒の道', cruel: '背中の道', tease: 'カモの道' },
  favorite: ['selfAccept', 'showTouch'],
  charm: [
    { name: 'ちらり上手', desc: '谷間のお宝ちらり見せが ×1.6。警戒心を盗む', effects: [flag('thief.peek')] },
    { name: '意地泥棒', desc: '心盗みの投げキッスが当たると、誘惑に弱くなる（注意散漫）', effects: [flag('thief.kissSteal'), mul('drain', 1.1)] },
    { name: '好意泥棒', desc: '心盗みの投げキッスで、ときどき魅了される', effects: [flag('thief.like')] },
    { name: '私だけ見て', desc: '彼女が見えているあいだ、ほかの子への攻撃が空振りしやすい', effects: [flag('thief.watchMe'), mul('drain', 1.15)] },
    { name: '全搾りの背面ホールド', desc: '必殺技「全搾りの背面ホールド」を覚える（はじめから「出させる」）', effects: [skill('thiefUltHold'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: '忍び足', desc: '「忍び足の背後取り」を覚える。背後へ回り込み、そのまま抱きつく', effects: [skill('thiefShadow'), flag('thief.shadow')] },
    { name: 'だせだせ♡強化', desc: '背面ホールドの「だせだせ♡」「出させる」が ×1.6', effects: [flag('thief.dasedase')] },
    { name: 'ずっとおんぶ', desc: '拘束が終わっても、背中に張りついて離れない（次の拘束が決まりやすい）', effects: [flag('thief.cling'), mul('drain', 1.1)] },
    { name: '手ずから貢がせ', desc: '拘束中、主人公自身の手で、アイテムやお金を差し出させる', effects: [flag('thief.tribute'), mul('climaxDrain', 1.25)] },
    { name: '隙うかがい', desc: '行動が賢くなる：攻撃した直後や背を向けた瞬間を狙って背後へ回り、攻撃の予告が出たら一歩引いてかわす', effects: [flag('thief.ai'), mul('drain', 1.15)] }
  ],
  tease: [
    { name: 'カモの目利き', desc: 'カモ度の上がり方が 1.5 倍', effects: [flag('thief.kamoFast')] },
    { name: 'カモは逃がさない', desc: 'カモ度が下がりにくい（下がる量が半分）', effects: [flag('thief.kamoSticky'), mul('drain', 1.1)] },
    { name: 'いいカモ発見', desc: 'カモ度 80 で「カモ確定」になる（もう下がらない）', effects: [flag('thief.earlyLock')] },
    { name: 'カモの搾り方', desc: 'カモ度が高いほど、技で吸う量が増える（カモ度 100 で +30%）', effects: [flag('thief.kamoSqueeze'), mul('climaxDrain', 1.2)] },
    { name: 'ないしょの透明化', desc: '離れているあいだは姿が消える（オーラも消える）。1 マスまで近づくと現れ、背後なら抱きつく。離れると、また消える', effects: [flag('thief.cloak'), mul('drain', 1.15)] }
  ],
  complete: {
    name: '大怪盗のハート泥棒',
    desc: '新しい技「大怪盗のハート泥棒」を覚える（遠くから心を盗む）。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [skill('thiefUltHeart'), mul('drain', 1.5), mul('climaxDrain', 1.5)]
  }
};

// キス小悪魔（docs/girls/kissDevil.md 6 章）
export const KISS_TREE = {
  branchNames: { charm: 'くちびるの道', cruel: '小悪魔の道', tease: '印の道' },
  favorite: ['skill', 'gaze'],
  charm: [
    { name: 'どこまでも追いかけキス', desc: '「どこまでも追いかけキス」を覚える（6 マス先まで届く）', effects: [skill('kissHoming')] },
    { name: '寸止めキス', desc: '唇が触れる寸前で止める。絶頂の瞬間の吸い上げ +20%。耳のバキュームが速く吸う（間隔 ×0.8）', effects: [mul('climaxDrain', 1.2), cfgMul('ear.vacuum.every', 0.8, { min: 0.5 })] },
    { name: 'うそのキス', desc: '投げキッス三連射 ×1.3（予告とちがう向きに曲がる）', effects: [flag('kiss.feint'), mul('drain', 1.1)] },
    { name: 'キスしてほしい？', desc: '誘い「キスしてほしい？」を覚える。受けると印 +2', effects: [skill('kissAsk')] },
    { name: 'キスの大嵐', desc: '必殺技「キスの大嵐」を覚える（市松が交互に光る予告）', effects: [skill('kissStorm'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: '吸い込みの波', desc: '深吸いバキュームキス ×1.35。耳のバキュームが強くなる速さ +50%', effects: [flag('kiss.wave'), cfgMul('ear.vacuum.ramp', 1.5, { max: 0.4 })] },
    { name: '長いすくみ', desc: '動けない時間が 3 ターンになる', effects: [flag('kiss.longPin')] },
    { name: '深吸い', desc: '深吸いバキュームキス +60%。耳のバキュームの上限 ×2 → ×2.5', effects: [flag('kiss.deep'), mul('climaxDrain', 1.2), cfgAdd('ear.vacuum.max', 0.5, { max: 4 })] },
    { name: '離れないくちびる', desc: '抱きしめキスのあいだ、3 秒ごとに印 +1。耳から振りほどくのに要る振り向き +1', effects: [flag('kiss.hugMark'), mul('drain', 1.15), cfgAdd('ear.shake', 1, { max: 8 })] },
    { name: '取り囲みキス', desc: '行動が賢くなる：印が少ないうちは離れて投げキッスで印を重ね、印 3 から一気に詰める', effects: [flag('kiss.ai'), mul('drain', 1.15)] }
  ],
  tease: [
    { name: '消えないキス', desc: 'キスの印が減るまで、3 ターンかかる', effects: [flag('kiss.slowDecay'), mul('drain', 1.1)] },
    { name: 'とろける視線', desc: '印 3 から、彼女のほうへ歩いてしまう', effects: [flag('kiss.walk3')] },
    { name: '二重のくちびる', desc: '彼女の技が当たると、印が 2 つつく。印 4 で、わざと止めて焦らす（焦らしが 1.6 倍長い）', effects: [flag('kiss.doubleMark'), flag('kiss.tease'), mul('drain', 1.15)] },
    { name: '閉じこめる、くちびるの檻', desc: '最上位技「閉じこめる、くちびるの檻」を覚える（印が一気に 3 つ）', effects: [skill('kissPrison'), mul('climaxDrain', 1.2)] },
    { name: 'くちびるの女王', desc: '印が 6 まで重なる（印 6 のバキュームキスが、いちばん重い）。耳のバキュームで削れる我慢 ×1.3', effects: [flag('kiss.queen'), mul('drain', 1.15), cfgMul('ear.mpRate', 1.3, { max: 0.08 })] }
  ],
  complete: {
    name: '魂まで吸うバキュームキス',
    desc: '新しい技「魂まで吸うバキュームキス」を覚える。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [skill('kissSoul'), mul('drain', 1.5), mul('climaxDrain', 1.5)]
  }
};

// ももちゃん（docs/girls/peachGal.md 6 章）
export const PEACH_TREE = {
  branchNames: { charm: 'ももの道', cruel: 'ギャルの道', tease: 'とろけの道' },
  favorite: ['selfAccept', 'showTouch'],
  points: { giveUp: { charm: 6 } },   // 自分から負けさせるのが得意：あきらめると、点が 2 倍
  charm: [
    { name: 'ふりふり', desc: 'ももふりふりアピールで、目が離せなくなる', effects: [flag('peach.gaze'), mul('drain', 1.1)] },
    { name: 'ももクッション改', desc: 'ももクッションで吸う量 ×1.4', effects: [flag('peach.cushion'), mul('climaxDrain', 1.2)] },
    { name: 'ぎゅー', desc: '拘束で吸う量 ×1.3', effects: [flag('peach.hug'), mul('drain', 1.15)] },
    { name: 'だいすき全力ダイブ', desc: '最上位技「だいすき全力ダイブ」を覚える（3 マス先から飛びこむ）', effects: [skill('peachDive'), mul('climaxDrain', 1.2)] },
    { name: 'ももの香りの大嵐', desc: '必殺技「ももの香りの大嵐」を覚える（広い安全地帯の予告）', effects: [skill('peachTempest'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: 'すりすり上手', desc: 'すりすりで、とろけ +20', effects: [flag('peach.rubUp')] },
    { name: 'なかよし', desc: '仲良し度の上がり方が 1.5 倍', effects: [flag('peach.friendUp')] },
    { name: 'すねる', desc: 'おねだりを断ると、すねて少し吸う', effects: [flag('peach.sulk'), mul('drain', 1.1)] },
    { name: '聞き直し', desc: '断ったあと、もう一度だけ聞き直す', effects: [flag('peach.reask'), mul('drain', 1.1)] },
    { name: 'すり寄りの間合い', desc: '行動が賢くなる：もやの中に主人公を入れ続けるように付きまとい、離れると先回りする', effects: [flag('peach.ai'), mul('drain', 1.15)] }
  ],
  tease: [
    { name: '甘い残り香ばらまき', desc: '「甘い残り香ばらまき」を覚える（逃げ道をふさぐ匂いのもや）', effects: [skill('peachMist')] },
    { name: 'むんむん', desc: 'まわりのもやが 3 マスになり、とろけが 1.5 倍溜まる', effects: [flag('peach.wide'), mul('drain', 1.1)] },
    { name: 'おねだり上手', desc: 'とろけ 30 から、おねだりを 2 倍使う', effects: [flag('peach.beg'), mul('drain', 1.15)] },
    { name: 'がんばらなくていいよ', desc: 'とろけ 90 で、「あきらめる」をやさしく勧めてくる（選ぶのはプレイヤー）', effects: [flag('peach.giveUp'), mul('climaxDrain', 1.25)] },
    { name: 'ずっとなかよしの香り', desc: 'もやが階全体にうっすら広がる（どこにいても、とろけが溜まる）', effects: [flag('peach.everywhere'), mul('drain', 1.15)] }
  ],
  complete: {
    name: 'ふたりで負けよ♡のおねだり',
    desc: '新しい技「ふたりで負けよ♡のおねだり」を覚える。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [skill('peachTogether'), mul('drain', 1.5), mul('climaxDrain', 1.5)]
  }
};

// メイドさん（docs/girls/jitoMaid.md 6 章）
export const MAID_TREE = {
  branchNames: { charm: '脚線の道', cruel: 'ご奉仕の道', tease: '観察の道' },
  favorite: ['edgeBreak', 'declared'],
  charm: [
    { name: '見とれさせる脚', desc: 'ちらり絶対領域で、目が離せなくなる', effects: [flag('maid.gaze')] },
    { name: '胸元の手帳', desc: '読み上げのとき、手帳を胸元から出す仕草が見せつけになる（読み上げ ×1.4）', effects: [flag('maid.notebook'), mul('drain', 1.1)] },
    { name: '黒タイツの脚線', desc: 'ちらり絶対領域 ×1.5。見とれると、観察 +1', effects: [flag('maid.legs'), flag('maid.gazeWatch'), mul('drain', 1.15)] },
    { name: '脚組みかえの見せつけ', desc: '最上位技「脚組みかえの見せつけ」を覚える（遠距離）', effects: [skill('maidUltLeg'), mul('climaxDrain', 1.2)] },
    { name: '全力の膝ぐりぐりご奉仕', desc: '必殺技「全力の膝ぐりぐりご奉仕」を覚える（拘束）', effects: [skill('maidUltKnee'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: 'ぐりぐり', desc: '膝ぐりぐりの 2 段目・3 段目 ×1.3', effects: [flag('maid.grind')] },
    { name: '絡める脚', desc: '拘束が終わっても、脚を絡めて離さない（次の拘束が決まりやすい）', effects: [flag('maid.cling'), mul('drain', 1.1)] },
    { name: 'ぐりぃっ', desc: '膝ぐりぐりの 3 段目に、すぐ届く（身を任せると、さらに強い）', effects: [flag('maid.grind3'), mul('climaxDrain', 1.2)] },
    { name: '寸止めの膝', desc: '焦らしが 1.6 倍長い（寸止めの決壊を狙う）', effects: [flag('maid.edge'), mul('climaxDrain', 1.2)] },
    { name: '先読み', desc: '行動が賢くなる：主人公のよく歩く方向を覚えてその先に立ち、攻撃の届かないマスへ動く', effects: [flag('maid.ai'), mul('drain', 1.15)] }
  ],
  tease: [
    { name: '先回りの足払い', desc: '「先回りの足払い」を覚える（動く先に立って、足を払う）', effects: [skill('maidTrip')] },
    { name: '観察上手', desc: '観察の上がり方が 1.5 倍', effects: [flag('maid.fastWatch'), mul('drain', 1.1)] },
    { name: '的確', desc: '弱点の部位を突く技 ×1.3', effects: [flag('maid.weakUp')] },
    { name: '早めの宣言', desc: '観察 3 から、果てる宣言をする', effects: [flag('maid.earlyDeclare'), mul('climaxDrain', 1.2)] },
    { name: '完璧な専属メイド', desc: '観察が冒険をまたいで残る（次の冒険は、観察 2 から）', effects: [flag('maid.perfect'), mul('drain', 1.15)] }
  ],
  complete: {
    name: '二重予告の本日の弱点',
    desc: '新しい技「二重予告の本日の弱点」を覚える（広い予告）。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [skill('maidUltReport'), mul('drain', 1.5), mul('climaxDrain', 1.5)]
  }
};

// 甘やかしお姉さん（docs/girls/sweetOnee.md 6 章）
export const SWEET_TREE = {
  branchNames: { charm: 'なでなでの道', cruel: '甘やかしの道', tease: '安心の道' },
  favorite: ['afterglow', 'burst'],
  charm: [
    { name: 'なでなで上手', desc: 'なでなでで、安心 +15', effects: [flag('sweet.pat')] },
    { name: 'あたたかい指先', desc: '指先ハートの贈りもので、見とれやすくなる', effects: [flag('sweet.gaze'), mul('drain', 1.1)] },
    { name: '恋人つなぎ改', desc: '恋人つなぎ ×1.3', effects: [flag('sweet.hold')] },
    { name: '極上の手のなでなで', desc: '最上位技「極上の手のなでなで」を覚える（安心 +40）', effects: [skill('sweetUltPat'), mul('climaxDrain', 1.2)] },
    { name: '二重のよしよし子守唄', desc: '必殺技「二重のよしよし子守唄」を覚える', effects: [skill('sweetUltLull'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: 'とろとろ', desc: 'とろとろ甘やかしドレイン ×1.4', effects: [flag('sweet.drain'), mul('climaxDrain', 1.2)] },
    { name: '離さない腕', desc: '果てたあとも、抱いたまま離さない（追い絶頂が起きやすい）', effects: [flag('sweet.cling')] },
    { name: 'ぜんぶ預けて', desc: '安心 100 で捕まると、さらに深く身を任せてしまう', effects: [flag('sweet.deep'), mul('climaxDrain', 1.25)] },
    { name: 'なぐさめ上手', desc: 'ほかの子に吸われた主人公を慰めると、安心 +20', effects: [flag('sweet.comfort'), mul('drain', 1.1)] },
    { name: '見守り', desc: '行動が賢くなる：安心が低いうちは近づかずに見守り、安心が溜まってから一気に詰める', effects: [flag('sweet.ai'), mul('drain', 1.15)] }
  ],
  tease: [
    { name: '偽の休憩所', desc: '「偽の休憩所」を覚える（回復できそうに見えて、座りこむと吸われる）', effects: [skill('sweetSpot'), mul('drain', 1.1)] },
    { name: '消えない安心', desc: '安心が下がる速さが半分。安心が高いほど、どの技も強い（×1.3 まで）', effects: [flag('sweet.slow'), flag('sweet.soft'), mul('drain', 1.1)] },
    { name: '早めの付け込み', desc: '付け込みが、安心 70 から始まる', effects: [flag('sweet.early')] },
    { name: 'やさしい嘘', desc: '断られても、安心があまり下がらない', effects: [flag('sweet.lie'), mul('climaxDrain', 1.2)] },
    { name: '終わらないゆりかご', desc: '彼女のいる階では、安心が 30 から始まる', effects: [flag('sweet.cradle'), mul('drain', 1.15)] }
  ],
  complete: {
    name: 'ぜんぶ受けとめる抱擁',
    desc: '新しい技「ぜんぶ受けとめる抱擁」を覚える（安心 80 から）。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [skill('sweetUltHug'), mul('drain', 1.5), mul('climaxDrain', 1.5)]
  }
};
