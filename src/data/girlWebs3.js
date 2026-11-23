// File: src/data/girlWebs3.js
// ステージ 2 の 10 人のスキルウェブ（docs/stage2/design.md 3 章。書き方は data/girlWebs.js の先頭と同じ）
//   charm = チャームポイント・cruel = 系統・tease = 固有。各ゾーンの 5 つ目はブリッジ（charm[4] 必殺技・cruel[4] 行動 AI・tease[4] パッシブ）
const mul = (key, value) => ({ kind: 'mul', key, value });
const skill = (id) => ({ kind: 'skill', id });
const flag = (id) => ({ kind: 'flag', id });

// ねこみみメイド
export const NEKO_TREE = {
  branchNames: { charm: 'ねこの手の道', cruel: 'メイドの道', tease: 'つまみ食いの道' },
  favorite: ['skill', 'selfAccept'],
  charm: [
    { name: '肉球のさわり心地', desc: 'ねこパンチが当たると、ときどき見とれてしまう', effects: [flag('neko.paw')] },
    { name: 'ざらざらの舌', desc: 'ざらざら舌で舐められたあと、次の手の技 ×1.3（舐められた所が、敏感になる）', effects: [flag('neko.tongue'), mul('drain', 1.1)] },
    { name: 'とびかかり', desc: '技「とびかかり」を覚える（3 マス先から跳びかかる）', effects: [skill('nekoPounce')] },
    { name: 'ねこの手の主', desc: 'ぜんぶもらうにゃ ×1.3', effects: [flag('neko.allUp'), mul('climaxDrain', 1.2)] },
    { name: 'まんぷくの毛づくろい', desc: '必殺技「まんぷくの毛づくろい」を覚える', effects: [skill('nekoUltFeast'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: '盗み上手', desc: 'ねこパンチで盗む確率が上がる', effects: [flag('neko.thief')] },
    { name: 'お給仕', desc: '拘束を抜け出した直後（1 ターン）のねこパンチは、必ず盗む（後片づけのふりをして、手を伸ばす）', effects: [flag('neko.serve'), mul('drain', 1.1)] },
    { name: '仲間に渡す', desc: 'シーフに渡した盗品で、その子の吸う量がもっと増える', effects: [flag('neko.share')] },
    { name: 'しっぽの誘惑', desc: '叩かれると、しっぽで頬をなでて 1 歩逃げる（目が離せない 1 ターン）', effects: [flag('neko.tail'), mul('climaxDrain', 1.25)] },
    { name: '気まぐれ', desc: '行動が賢くなる：盗んだら離れ、つまみ食い 80 で戻ってくる', effects: [flag('neko.ai'), mul('drain', 1.15)] }
  ],
  tease: [
    { name: '食いしんぼう', desc: 'つまみ食いの上がり方 ×1.5', effects: [flag('neko.fast')] },
    { name: '返さないにゃ', desc: '彼女を倒しても、盗まれた MP が半分しか戻らない', effects: [flag('neko.keep'), mul('drain', 1.1)] },
    { name: 'おねだり', desc: '誘いの選択肢がよく出る', effects: [flag('neko.ask')] },
    { name: '盗み食い同盟', desc: 'シーフ系統の子が近くにいると、吸う量 +20%', effects: [flag('neko.league'), mul('climaxDrain', 1.2)] },
    { name: 'ぜんぶ、みゃーの', desc: '盗むたびに、つまみ食いがもう 5 上がる。持っている盗品 1 つにつき、彼女の吸う量 +5%（最大 +40%）', effects: [flag('neko.greedy'), mul('drain', 1.15)] }
  ],
  complete: { name: '盗み食い同盟の大宴会', desc: '新しい技「盗み食い同盟の大宴会」を覚える。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [skill('nekoUltCenter'), mul('drain', 1.5), mul('climaxDrain', 1.5)] }
};

// あしうら小悪魔
export const SOLE_TREE = {
  branchNames: { charm: '足の裏の道', cruel: '小悪魔の道', tease: 'こぼれの道' },
  favorite: ['skill', 'gaze'],
  charm: [
    { name: 'やわらかい足の裏', desc: 'つんつんが当たると、ときどき見とれてしまう', effects: [flag('sole.soft')] },
    { name: 'つま先立ち', desc: 'つんつんでも、ときどき転ぶ（15%）', effects: [flag('sole.toe'), mul('drain', 1.1)] },
    { name: '足指くすぐり', desc: '技「足指くすぐり」を覚える', effects: [skill('soleTickle')] },
    { name: '足裏の主', desc: 'にゅっこにゅっこ按摩 ×1.3。踏みこぼしが +1 粒', effects: [flag('sole.nyukkoUp'), mul('climaxDrain', 1.2)] },
    { name: 'とろとろ足裏の極楽按摩', desc: '必殺技「とろとろ足裏の極楽按摩」を覚える', effects: [skill('soleUltMassage'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: 'ころばせ上手', desc: '足払いを、よく狙ってくる。転ばせるたびに、ほぐれ +10', effects: [flag('sole.trip')] },
    { name: 'みんなで拾おっ', desc: 'ほかの子も、こぼれ経験値をよく拾いに来る（6 マス先から・75%）', effects: [flag('sole.gather'), mul('drain', 1.1)] },
    { name: '寝かせたまま', desc: '転ばせたあと、もう 1 ターン、にゅっこにゅっこが使える', effects: [flag('sole.keep')] },
    { name: '拾い食い', desc: 'あしうら小悪魔がこぼれを拾うと、さらに ×1.5 育ち、HP も 20% もどる', effects: [flag('sole.snack'), mul('climaxDrain', 1.25)] },
    { name: '足もとねらい', desc: '行動が賢くなる：隣でも、まず足払い。転んだら 5 マス先からでも飛びついて、にゅっこにゅっこ', effects: [flag('sole.ai'), mul('drain', 1.15)] }
  ],
  tease: [
    { name: 'にゅっこ連打', desc: 'ほぐれの上がり方 ×1.5', effects: [flag('sole.fast')] },
    { name: 'ほぐれたまま', desc: 'ほぐれの下がり方が半分', effects: [flag('sole.sticky'), mul('drain', 1.1)] },
    { name: 'こぼれやすい体', desc: 'ほぐれ 50・80 で、踏みこぼしがさらに +1 粒ずつ', effects: [flag('sole.leaky')] },
    { name: '加護までぽろり', desc: 'にゅっこにゅっこでも、ときどきスキルかスキルウェブのノードがこぼれる（15%）。こぼれるのは、1 階に 2 つまで', effects: [flag('sole.blessing'), mul('climaxDrain', 1.2)] },
    { name: '止めてあげない', desc: 'にゅっこにゅっこの拍が、さらに +3', effects: [flag('sole.endless'), mul('drain', 1.15)] }
  ],
  complete: { name: '小悪魔の足踏み大合唱', desc: '新しい技「小悪魔の足踏み大合唱」を覚える。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [skill('soleUltCenter'), mul('drain', 1.5), mul('climaxDrain', 1.5)] }
};

// セクシーバニー
export const BUNNY_TREE = {
  branchNames: { charm: '胸元の道', cruel: 'バニーの道', tease: '照準の道' },
  favorite: ['beamed', 'gaze'],
  charm: [
    { name: '胸元の光沢', desc: 'おじぎが当たると、ときどき見とれてしまう', effects: [flag('bunny.gloss')] },
    { name: '照準の余波', desc: 'ビームの線の隣にいても、半分当たる', effects: [flag('bunny.splash'), mul('drain', 1.1)] },
    { name: '拡散セクシービーム', desc: '技「拡散セクシービーム」を覚える（扇形に広がる）', effects: [skill('bunnyWide')] },
    { name: '胸元の主', desc: 'ゼロ距離セクシービーム ×1.3', effects: [flag('bunny.zeroUp'), mul('climaxDrain', 1.2)] },
    { name: '全力のセクシービーム', desc: '必殺技「全力のセクシービーム」を覚える', effects: [skill('bunnyUltFull'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: '接客の作法', desc: '胸元へご案内のあいだ、3 秒ごとに小さなゼロ距離ビーム（吸う量 +30%）', effects: [flag('bunny.escort')] },
    { name: 'お席へご案内', desc: '誘いを断ると、1 マス引き寄せる（「では、お席へ」）', effects: [flag('bunny.seat'), mul('drain', 1.1)] },
    { name: '射程', desc: 'ビームが当たったときの吸う量 +20%', effects: [flag('bunny.range')] },
    { name: 'お見送り', desc: '拘束を抜け出した背中に、予告なしの小さなビーム', effects: [flag('bunny.sendoff'), mul('climaxDrain', 1.25)] },
    { name: '狙い撃ち', desc: '行動が賢くなる：まっすぐ並ぶ位置へ回りこんで撃つ', effects: [flag('bunny.ai'), mul('drain', 1.15)] }
  ],
  tease: [
    { name: 'ゼロ距離の作法', desc: '隣で当てたときの倍率が ×3.5', effects: [flag('bunny.zero')] },
    { name: 'お近くへ', desc: '引き寄せが 3 マス', effects: [flag('bunny.pull3'), mul('drain', 1.1)] },
    { name: '撃ち抜き', desc: 'ゼロ距離で当てると「胸に弱い」+1%', effects: [flag('bunny.pierce')] },
    { name: '満員御礼', desc: '近い所（3 マス以内）で当てたときの倍率 ×2', effects: [flag('bunny.near'), mul('climaxDrain', 1.2)] },
    { name: '釘づけ', desc: 'ビームが当たると、1 ターン見とれてしまう', effects: [flag('bunny.double'), mul('drain', 1.15)] }
  ],
  complete: { name: 'バニーの舞台・最終公演', desc: '新しい技「バニーの舞台・最終公演」を覚える。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [skill('bunnyUltCenter'), mul('drain', 1.5), mul('climaxDrain', 1.5)] }
};

// 見習いサキュバス
export const TRN_TREE = {
  branchNames: { charm: '手と胸の道', cruel: 'サキュバスの道', tease: '自信の道' },
  favorite: ['skill', 'selfAccept'],
  charm: [
    { name: 'やわらかい手', desc: 'おそるおそるが当たると、ときどき見とれてしまう', effects: [flag('trn.soft')] },
    { name: '育ちざかり', desc: '大胆になってからの見せつけで「胸に弱い」+1%（1 階に 1 回）', effects: [flag('trn.grow'), mul('drain', 1.1)] },
    { name: '大胆なおさわり', desc: '技「大胆なおさわり」を覚える（自信 40 から）', effects: [skill('trnBold')] },
    { name: '本気の主', desc: 'はじめての本気 ×1.3', effects: [flag('trn.firstUp'), mul('climaxDrain', 1.2)] },
    { name: '卒業試験', desc: '必殺技「卒業試験」を覚える', effects: [skill('trnUltGrad'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: '先輩のまね', desc: '見よう見まねの吸う量が、もとの技と同じ', effects: [flag('trn.copy')] },
    { name: '淫魔の血', desc: 'サキュバス系統の子が 5 マス以内にいると、自信の上がり方 ×2', effects: [flag('trn.blood'), mul('drain', 1.1)] },
    { name: 'メモ魔', desc: 'お勉強で、弱点看破が 1 ターン長い', effects: [flag('trn.note')] },
    { name: '覚醒', desc: '近くで主人公が果てるのを見ると（だれに果てても）、自信 +10', effects: [flag('trn.wake'), mul('climaxDrain', 1.25)] },
    { name: 'よく見てる', desc: '行動が賢くなる：まねる確率 ×1.6。覚えた技が届かなければ、詰めてからまねる', effects: [flag('trn.ai'), mul('drain', 1.15)] }
  ],
  tease: [
    { name: '覚えが早い', desc: '自信の上がり方 ×1.5', effects: [flag('trn.fast')] },
    { name: 'めげない', desc: '叩かれても、自信が下がらない', effects: [flag('trn.sticky'), mul('drain', 1.1)] },
    { name: '早熟', desc: '大胆になるのが、自信 60 から', effects: [flag('trn.early')] },
    { name: '一人前', desc: '大胆のときの吸う量が ×1.5', effects: [flag('trn.full'), mul('climaxDrain', 1.2)] },
    { name: 'あなたで覚えた', desc: '彼女で果てるたびに、自信がもう 15 上がる', effects: [flag('trn.learn'), mul('drain', 1.15)] }
  ],
  complete: { name: '淫夢の新星', desc: '新しい技「淫夢の新星」を覚える。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [skill('trnUltCenter'), mul('drain', 1.5), mul('climaxDrain', 1.5)] }
};

// おっぱいお姉さん
export const BO_TREE = {
  branchNames: { charm: '胸の道', cruel: 'おねえさんの道', tease: '甘えの道' },
  favorite: ['selfAccept', 'bind'],
  charm: [
    { name: 'やわらかな胸', desc: 'よしよしが当たると、ときどき見とれてしまう', effects: [flag('bo.soft')] },
    { name: '包みこむ胸', desc: 'よしよしが当たると、1 ターンうとうと（まわりの時間稼ぎも効く）', effects: [flag('bo.wrap'), mul('drain', 1.1)] },
    { name: '深いねんね', desc: '技「深いねんね」を覚える（眠らせる）', effects: [skill('boDeep')] },
    { name: '胸の主', desc: 'ぱふぱふ子守唄 ×1.3', effects: [flag('bo.pafuUp'), mul('climaxDrain', 1.2)] },
    { name: 'ゆりかごのおっぱい', desc: '必殺技「ゆりかごのおっぱい」を覚える', effects: [skill('boUltCradle'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: '包容', desc: 'おっぱい枕で吸う量 +30%', effects: [flag('bo.pillow')] },
    { name: 'お姉さんの余裕', desc: '叩かれても甘えが下がらない。叩いた手をなでて、甘え +3', effects: [flag('bo.calm'), mul('drain', 1.1)] },
    { name: '寝顔を見守る', desc: '眠っているあいだ、まわりのこすり合わせ・冒険者の吸われ方がもっと速い', effects: [flag('bo.all')] },
    { name: '母性', desc: '主人公の HP が半分以下だと、吸う量 ×1.3（弱っている子ほど、甘やかす）', effects: [flag('bo.mother'), mul('climaxDrain', 1.25)] },
    { name: '寝かしつけ', desc: '行動が賢くなる：まず子守唄、うとうとしたら抱きしめに来る', effects: [flag('bo.ai'), mul('drain', 1.15)] }
  ],
  tease: [
    { name: '甘え上手にさせる', desc: '甘えの上がり方 ×1.5', effects: [flag('bo.fast')] },
    { name: '甘えたまま', desc: '甘えの下がり方が半分', effects: [flag('bo.sticky'), mul('drain', 1.1)] },
    { name: 'いいのよ', desc: '甘え 30 から、子守唄で眠ってしまう', effects: [flag('bo.deep')] },
    { name: '離れられない', desc: '甘え 50 から、抱きついてしまう確率が 2 倍', effects: [flag('bo.cling'), mul('climaxDrain', 1.2)] },
    { name: 'おかえりなさい', desc: '彼女で果てても、甘えが下がらない', effects: [flag('bo.home'), mul('drain', 1.15)] }
  ],
  complete: { name: 'みんなのお姉さん', desc: '新しい技「みんなのお姉さん」を覚える。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [skill('boUltCenter'), mul('drain', 1.5), mul('climaxDrain', 1.5)] }
};

// お尻お姉さん
export const HO_TREE = {
  branchNames: { charm: 'お尻の道', cruel: '封印の道', tease: '構えの道' },
  favorite: ['countered', 'showTouch'],
  charm: [
    { name: '丸いお尻', desc: 'ヒップアタックが当たると、ときどき見とれてしまう', effects: [flag('ho.round')] },
    { name: '重いお尻', desc: 'お尻カウンターで押しつぶすと、1 ターン動けない', effects: [flag('ho.heavy'), mul('drain', 1.1)] },
    { name: '流し目のお尻', desc: '技「流し目のお尻」を覚える', effects: [skill('hoTease')] },
    { name: 'お尻の主', desc: 'お仕置き尻圧 ×1.3', effects: [flag('ho.punishUp'), mul('climaxDrain', 1.2)] },
    { name: '容赦なしの尻圧', desc: '必殺技「容赦なしの尻圧」を覚える', effects: [skill('hoUltCrush'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    // 2026-11-23：「おしりでふういん♡」を強める道に（前は 長い構え・冷たい笑み・お尻敷きの重み・大人の余裕）
    { name: '長い封印', desc: 'おしりでふういん♡ の封印が +2 ターン', effects: [flag('ho.sealLong')] },
    { name: '道具も封印', desc: 'おしりでふういん♡ で、アイテムも封印する', effects: [flag('ho.sealItems'), mul('drain', 1.1)] },
    { name: '冷たい笑み', desc: '誘いを断ると、おしりでふういん♡（「そう。……じゃあ、その手はしまっておきましょう」）', effects: [flag('ho.cold'), mul('drain', 1.1)] },
    { name: '鍵をかけたお尻', desc: '封印のあいだ、彼女に吸われる量 +30%', effects: [flag('ho.sealKey'), mul('climaxDrain', 1.25)] },
    { name: '待ちの構え', desc: '行動が賢くなる：主人公が近いと構えて待ち、3〜4 マス離れると、お尻を見せつけて誘う', effects: [flag('ho.ai'), mul('drain', 1.15)] }
  ],
  tease: [
    { name: '容赦なし', desc: '返すたびに強くなる倍率が ×1.45', effects: [flag('ho.grow')] },
    { name: '誘い受け', desc: '見とれているとき、構えている彼女の隣にいると、つい手が伸びる（お尻カウンター。50%）', effects: [flag('ho.lure'), mul('drain', 1.1)] },
    { name: '早いお仕置き', desc: 'お仕置き尻圧が、カウンター 2 回から', effects: [flag('ho.early')] },
    { name: '手を出した罰', desc: 'カウンターで「お尻に弱い」+1%', effects: [flag('ho.mark'), mul('climaxDrain', 1.2)] },
    { name: '覚えておきなさい', desc: '返した回数（ふつうは階ごと・倒されると 0 に戻る）が、半分残る', effects: [flag('ho.remember'), mul('drain', 1.15)] }
  ],
  complete: { name: '女王さまの玉座', desc: '新しい技「女王さまの玉座」を覚える。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [skill('hoUltCenter'), mul('drain', 1.5), mul('climaxDrain', 1.5)] }
};

// お尻シーフ
export const HTH_TREE = {
  branchNames: { charm: 'お尻の道', cruel: 'シーフの道', tease: '袋小路の道' },
  favorite: ['cornered', 'trapped'],
  charm: [
    { name: 'ぷりぷりのお尻', desc: 'ぷりっが当たると、ときどき見とれてしまう', effects: [flag('hth.pri')] },
    { name: '弾むお尻', desc: 'ぷりっが当たると、主人公を 1 マス押し返す（壁のほうへ）', effects: [flag('hth.bounce'), mul('drain', 1.1)] },
    { name: '行き止まりの罠', desc: '技「行き止まりの罠」を覚える（まわりに罠を仕掛ける）', effects: [skill('hthTrap')] },
    { name: 'お尻の主', desc: '壁ぎわお尻ばさみ ×1.3', effects: [flag('hth.wallUp'), mul('climaxDrain', 1.2)] },
    { name: '壁とお尻のサンドイッチ', desc: '必殺技「壁とお尻のサンドイッチ」を覚える', effects: [skill('hthUltPress'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: '誘いこみ', desc: 'おいでおいでで、3 マス下がる', effects: [flag('hth.lure')] },
    { name: '盗賊の手口', desc: '入れ替えたあと、まわりに罠を 1 つ仕掛ける（見えない）', effects: [flag('hth.trick'), mul('drain', 1.1)] },
    { name: 'すり替え', desc: '入れ替えのあと、体勢を崩す（よけにくく、背後から捕まりやすい）', effects: [flag('hth.swap')] },
    { name: '袋の口', desc: '行き止まりの主人公の隣にいるあいだ、まわりの子も技を狙ってくる（×1.5）', effects: [flag('hth.mouth'), mul('climaxDrain', 1.25)] },
    { name: '追い込み漁', desc: '行動が賢くなる：もっと遠くから（9 マス）・2 歩ずつ、行き止まりの奥へ下がって誘いこむ', effects: [flag('hth.ai'), mul('drain', 1.15)] }
  ],
  tease: [
    { name: '袋のねずみ', desc: '壁ぎわで吸う量 ×1.8', effects: [flag('hth.wall')] },
    { name: '壁ぎわが好き', desc: '壁ぎわお尻ばさみが、壁ぎわでも使える（行き止まりでなくても）', effects: [flag('hth.anyWall'), mul('drain', 1.1)] },
    { name: '草むらの影', desc: '草むらから出てきた最初の攻撃 ×1.5', effects: [flag('hth.grass')] },
    { name: '逃げ場なし', desc: '行き止まりで拘束すると、吸う量 +20%', effects: [flag('hth.dead'), mul('climaxDrain', 1.2)] },
    { name: 'ぜんぶ盗っちゃう', desc: '壁ぎわの主人公に技が当たると、MP を盗む（倒すと返る）。ねこみみメイドの盗品を受け取ると、吸う量がもっと増える', effects: [flag('hth.loot'), mul('drain', 1.15)] }
  ],
  complete: { name: '盗賊団の袋小路', desc: '新しい技「盗賊団の袋小路」を覚える。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [skill('hthUltCenter'), mul('drain', 1.5), mul('climaxDrain', 1.5)] }
};

// にぎにぎアイドル
export const IDOL_TREE = {
  branchNames: { charm: 'おてての道', cruel: 'アイドルの道', tease: '観察の道' },
  favorite: ['skill', 'bind'],
  charm: [
    { name: 'すべすべの手', desc: '握手が当たると、ときどき見とれてしまう', effects: [flag('idol.smooth')] },
    { name: '細い指', desc: '手つなぎのあいだ、指先で反応を確かめて、毎ターン観察 +5', effects: [flag('idol.finger'), mul('drain', 1.1)] },
    { name: 'ウインク', desc: '技「ウインク」を覚える', effects: [skill('idolWink')] },
    { name: 'おてての主', desc: 'ファンサの握手会 ×1.3', effects: [flag('idol.fansaUp'), mul('climaxDrain', 1.2)] },
    { name: '最前列の特別握手会', desc: '必殺技「最前列の特別握手会」を覚える', effects: [skill('idolUltLive'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: '神対応', desc: '手つなぎが 5 ターン', effects: [flag('idol.long')] },
    { name: '営業スマイル', desc: '誘いを断られても、手をつなぐ（「じゃあ、握手だけ♡」）', effects: [flag('idol.smile'), mul('drain', 1.1)] },
    { name: '耳打ち', desc: '囁きのあとの手の技 +2 拍（もっと長く）', effects: [flag('idol.ear')] },
    { name: '推しの顔', desc: '観察 50 から、囁き・ウインクで見とれてしまう', effects: [flag('idol.face'), mul('climaxDrain', 1.25)] },
    { name: '距離感ゼロ', desc: '行動が賢くなる：まず手をつなぎ、つないだら囁きつづける', effects: [flag('idol.ai'), mul('drain', 1.15)] }
  ],
  tease: [
    { name: 'じっと見る', desc: '観察の上がり方 ×1.5', effects: [flag('idol.fast')] },
    { name: '覚えてるよ', desc: '観察の下がり方が半分', effects: [flag('idol.sticky'), mul('drain', 1.1)] },
    { name: '先読み', desc: 'ファンサの握手会が、観察 60 から', effects: [flag('idol.early')] },
    { name: '余裕のない顔', desc: '主人公の MP が 3 割以下なら、吸う量 ×1.3', effects: [flag('idol.low'), mul('climaxDrain', 1.2)] },
    { name: 'その顔が見たかった', desc: '彼女で果てると、観察が 50 残る', effects: [flag('idol.keep'), mul('drain', 1.15)] }
  ],
  complete: { name: 'ステージの熱狂', desc: '新しい技「ステージの熱狂」を覚える。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [skill('idolUltCenter'), mul('drain', 1.5), mul('climaxDrain', 1.5)] }
};

// むちももバニー
export const TB_TREE = {
  branchNames: { charm: '太ももの道', cruel: 'バニーの道', tease: '刻みの道' },
  favorite: ['bind', 'selfAccept'],
  charm: [
    { name: 'むっちりした太もも', desc: 'ももタッチが当たると、ときどき見とれてしまう', effects: [flag('tb.thick')] },
    { name: 'やわらかい太もも', desc: 'むちもも挟みが当たると、1 ターン動けない（太ももから抜けられない）', effects: [flag('tb.soft'), mul('drain', 1.1)] },
    { name: 'なでなで', desc: '技「なでなで」を覚える', effects: [skill('tbSoothe')] },
    { name: '太ももの主', desc: '刻みの太ももしぼり ×1.3', effects: [flag('tb.carveUp'), mul('climaxDrain', 1.2)] },
    { name: '忘れさせない太もも', desc: '必殺技「忘れさせない太もも」を覚える', effects: [skill('tbUltForget'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: 'やさしい手当て', desc: '太もも枕で、刻みのたまり ×2', effects: [flag('tb.pillow')] },
    { name: 'おっとり', desc: '叩かれても怒らず、太ももがふれて、刻み +1', effects: [flag('tb.calm'), mul('drain', 1.1)] },
    { name: 'むちむち', desc: 'むちもも挟みの刻み +1', effects: [flag('tb.squeeze')] },
    { name: 'やさしさ', desc: '主人公の HP が半分以下だと、刻みが 1 つ多くたまる（弱っている子に、やさしく）', effects: [flag('tb.kind'), mul('climaxDrain', 1.25)] },
    { name: 'そばにいるね', desc: '行動が賢くなる：主人公のそばを離れず、刻みがたまったら挟みに来る', effects: [flag('tb.ai'), mul('drain', 1.15)] }
  ],
  tease: [
    { name: '刻みやすい体', desc: '「足に弱い」が刻まれるのが、刻み 4 個で', effects: [flag('tb.fast')] },
    { name: '忘れさせない', desc: '1 階で刻める回数 +2', effects: [flag('tb.more'), mul('drain', 1.1)] },
    { name: 'また来てね', desc: '彼女で果てると、刻みが 2 個残る', effects: [flag('tb.again')] },
    { name: 'やさしく深く', desc: '刻みの太ももしぼりで「足に弱い」+3%', effects: [flag('tb.deep'), mul('climaxDrain', 1.2)] },
    { name: 'ずっと、ここに', desc: '「足に弱い」が深いほど、彼女の吸う量が増える', effects: [flag('tb.teach'), mul('drain', 1.15)] }
  ],
  complete: { name: 'バニーの舞台・やさしい終演', desc: '新しい技「バニーの舞台・やさしい終演」を覚える。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [skill('tbUltCenter'), mul('drain', 1.5), mul('climaxDrain', 1.5)] }
};

// おひめさま
export const HIME_TREE = {
  branchNames: { charm: 'くちびるの道', cruel: '王家の道', tease: '分身の道' },
  favorite: ['cloned', 'crowd'],
  charm: [
    { name: 'つややかな唇', desc: '姫の口づけが当たると、ときどき見とれてしまう', effects: [flag('hime.gloss')] },
    { name: '気品ある唇', desc: '離さない口づけのあいだ、2 秒ごとに、まわりの分身が 1 歩ずつ近づいてくる', effects: [flag('hime.bosom'), mul('drain', 1.1)] },
    { name: '姫のご寵愛', desc: '技「姫のご寵愛」を覚える（見とれ）', effects: [skill('himeGrace')] },
    { name: 'くちびるの主', desc: 'バキュームキス ×1.3', effects: [flag('hime.vacuumUp'), mul('climaxDrain', 1.2)] },
    { name: '姫の大饗宴', desc: '必殺技「姫の大饗宴」を、分身 1 体から使う', effects: [flag('hime.feast'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: '分身の術', desc: '分身の HP ×1.5', effects: [flag('hime.cloneHp')] },
    { name: '王家の血', desc: '分身が倒されるたびに、本体の吸う量 +5%（その冒険のあいだ）', effects: [flag('hime.blood'), mul('drain', 1.1)] },
    { name: '入れ替わり上手', desc: '入れ替わりのあと、分身が 1 回キスをする', effects: [flag('hime.swap')] },
    { name: '高貴な微笑み', desc: '分身に果てると、分身がもう 1 体増える（上限まで）', effects: [flag('hime.smile'), mul('climaxDrain', 1.25)] },
    { name: '影武者', desc: '行動が賢くなる：本体を叩くと、ときどき分身と入れ替わっていて、空振りする（35%）', effects: [flag('hime.ai'), mul('drain', 1.15)] }
  ],
  tease: [
    { name: '姫のわがまま', desc: '寵愛の上限 +3', effects: [flag('hime.favorMax')] },
    { name: '分身の数', desc: '分身を 3 体まで出せる', effects: [flag('hime.three'), mul('drain', 1.1)] },
    { name: '吸い尽くし', desc: 'バキュームキスの拍、分身 1 体につき +1', effects: [flag('hime.suck')] },
    { name: 'みなで吸う', desc: '分身がいるほど、本体の吸う量 +10%（1 体につき）', effects: [flag('hime.together'), mul('climaxDrain', 1.2)] },
    { name: '下僕の証', desc: '分身に果てるたびに「唇に弱い」+1%', effects: [flag('hime.mark'), mul('drain', 1.15)] }
  ],
  complete: { name: '桃花の王宮', desc: '新しい技「桃花の王宮」を覚える。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [skill('himeUltCenter'), mul('drain', 1.5), mul('climaxDrain', 1.5)] }
};
