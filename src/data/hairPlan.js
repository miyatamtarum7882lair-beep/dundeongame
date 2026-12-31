// File: src/data/hairPlan.js
// 描き直しの髪型（2026-12-27）。依頼文だけに使う（tools/sprite-prompts.mjs の hairOf・tools/idle-pose-docs.mjs）。ゲームには効かない。
//   前は、241 枚のうち 73 枚が下ろしたロングで、短髪（外はね）の子もいた。形・長さ・前髪を 1 人ずつ決めて、同じステージでかぶらないようにする。
//   決まり（tools/test-hair-plan.mjs が見張る）：
//     ・1 つ目の髪型の形は、同じステージ（絵の組と、ゲームで出る場所の両方）に 1 人だけ。2 つ目も合わせて 3 人まで。形と前髪の組は、同じステージに 1 つだけ
//     ・短くても、あごより下まで。耳とえり足の出る短髪・外はね・無造作な髪・アホ毛にしない（満員のお姉さんだけは、いまの髪型のまま。利用者の指定）
//     ・正面から見て、違いが分かる形にする（後ろでまとめる髪は、顔の横に長い房を残す）
//   2026-12-31：形を 11 種類・前髪を 4 種類ふやした（利用者：髪型にも種類がほしい）。それまでは、大きな波・毛先だけ内巻き・丸いボブ・低いふたつ結び・三つ編み 2 本の 5 つで、全体の 4 分の 1 だった。
//     まだ描き直していないお城の組だけに使った。できあがった絵のある子（水の都の 15 人も）は変えていない（記録は docs/girls/variety-ideas.md）
//   書いていない子（仲間 7 人・堕ちた仲間・行商ちゃん）は、いまの髪型のまま（12-26 に描き直したばかり。KEEP_HAIR の子も）
//   ゲームの設定に出る髪型の名前（data/girlLooks.js）は、いまの絵の名前のまま。新しい絵を組み込むときに、HAIR_KINDS の名前へ替える

/** 髪の形：[名前, 文（L：長さ）] */
export const HAIR_KINDS = {
  // 下ろす
  straight: ['まっすぐなロング', (L) => `${L}まで届く、まっすぐなロング。毛先は、まっすぐ切りそろえた太い束にする`],
  hime: ['姫カット', (L) => `${L}まで届く、まっすぐなロングの姫カット。顔の横の髪だけ、あごの下で横にまっすぐ切りそろえる`],
  longcurl: ['毛先だけ内巻きのロング', (L) => `${L}まで届くロング。上はまっすぐで、毛先だけ、内へ大きくひと巻きする`],
  wave: ['大きな波のロング', (L) => `${L}まで届く、大きな波のロング。波は左右とも 2 つだけ（細かいくせ毛にしない）`],
  drill: ['縦ロール', (L) => `左右に 1 本ずつの、${L}まで届く太い縦ロール。巻きは 4 段で、下ほど細くなる（左右同じ）`],
  half: ['ハーフアップ', (L) => `上の髪だけを、頭のてっぺんの後ろで小さなおだんごにまとめ、残りは${L}まで、まっすぐ下ろす。おだんごは、正面からも頭の上に少し見える`],
  halftwin: ['上だけふたつ結び', (L) => `上の髪だけを、頭の左右の高い位置で細く結び、残りは${L}まで下ろす。結んだ細い房は、肩まで（左右同じ）`],
  braidband: ['編みこみカチューシャのロング', (L) => `こめかみからこめかみへ、前髪のすぐ上に、太い三つ編みをカチューシャのように 1 本わたす。残りは${L}まで、まっすぐ下ろす`],
  oneside: ['片側へ流すロング', (L) => `${L}まで届く髪を、全部、片方の肩の前へ寄せて流す。毛先は、ゆるく内へ巻く`],
  jelly: ['段のあるロング', (L) => `上の段は、あごの下で丸く内へ巻いた、ボブのような形。その下から、細くまとまった長い髪を、${L}まで、まっすぐ下ろす。段の境目が、正面からはっきり分かる`],
  aline: ['前下がりの長いボブ', () => '後ろは首がかくれる長さで、前へいくほど長くなり、顔の横の先は胸まで届く、まっすぐな髪。すその線は、ななめの 1 本（左右同じ）'],
  victory: ['こめかみ巻きのロング', (L) => `こめかみの上の髪を、左右に 1 つずつ、内へ巻いて、横向きの短い筒にする（高さは、頭の高さの 5 分の 1 まで。左右同じ）。残りは${L}まで下ろし、毛先だけ内へ巻く`],
  wraplock: ['布で巻いた横の房のロング', (L) => `${L}まで届く、まっすぐなロング。顔の横の太い房を、体の前へ 1 本ずつ流し、胸の下で、細い布を巻いて 1 か所とめる（左右同じ）`],
  medium: ['肩下の内巻き', () => '肩の少し下までの、まっすぐな髪。毛先は、内へひと巻きして、丸くそろえる'],
  roundbob: ['編みこみつきの丸いボブ', () => 'あごの下までの、毛先が内へ丸まるボブ（耳は髪で隠す）。こめかみに、細い三つ編みを 1 本ずつ（左右同じ）'],
  // 2026-12-31（2 回目）：利用者の参考の絵 23 枚から。片側だけの小さな結び目・おだんご
  bobtail: ['小さな横結びのボブ', () => 'あごの下までの、毛先が内へ丸まるボブ（耳は髪で隠す）。片方のこめかみの上の髪だけを少し取って結び、あごまで届く、細くて小さな房にする'],
  sidebun: ['横のおだんごと下ろした髪', (L) => `片方の耳の後ろの低い位置に、丸いおだんごを 1 つ（正面からも、首の横に見える）。残りの髪は、${L}まで、まっすぐ下ろす`],
  // 結ぶ
  hightwin: ['高いツインテール', (L) => `頭の左右の高い位置で結んだ、${L}まで届く、まっすぐなツインテール（左右同じ）`],
  lowtwin: ['低いふたつ結び', (L) => `耳の下の低い位置で結んだ、${L}まで届くふたつ結び。肩の前へ垂らす（左右同じ）`],
  curltwin: ['巻いたツインテール', (L) => `頭の左右の高い位置で結んだ、${L}まで届くツインテール。房は、大きならせんに巻く（左右同じ）`],
  looptwin: ['輪にしたふたつ結び', (L) => `耳の上で結んだふたつ結び。房の先を結び目へ折り返して、${L}まで届く大きな輪にする（左右同じ）`],
  bubbletwin: ['玉のふたつ結び', (L) => `耳の上で結んだ、${L}まで届くふたつ結び。房を 3 か所でとめて、玉が並んだような形にする（左右同じ）`],
  pony: ['高いポニーテール', (L) => `頭の後ろの高い位置で結んだ、${L}まで届く、まっすぐなポニーテール。結び目は、正面からも頭の上に見える`],
  curlpony: ['巻いたポニーテール', (L) => `頭の後ろの高い位置で結んだ、${L}まで届くポニーテール。房は、大きくゆるく巻く。結び目は、正面からも頭の上に見える`],
  bubblepony: ['玉のポニーテール', (L) => `頭の後ろの高い位置で結んだ、${L}まで届くポニーテール。房を 3 か所でとめて、玉が並んだような形にする。結び目は、正面からも頭の上に見える`],
  sidepony: ['横のひとつ結び', (L) => `片方の耳の上で結んだ、${L}まで届くひとつ結び。肩の前へ垂らして、体のまん中寄りに置く`],
  lowpony: ['低いひとつ結び', (L) => `首の後ろで結んだ、${L}まで届くひとつ結び。房は、肩の前へ流して、正面からも見せる`],
  onebuntail: ['おだんごと長い房', (L) => `頭の後ろの高い位置に、おだんごを 1 つ（正面からも、頭の上に見える）。おだんごの根もとから、まっすぐな長い房を 1 本、${L}まで垂らして、肩の前へ流す`],
  // 編む
  ropetwin: ['ねじり編みのふたつ結び', (L) => `耳の下から、2 つの束をねじり合わせた、縄のような房を 1 本ずつ、${L}まで垂らす。ななめのすじが、上から下まで、同じ向きに並ぶ（左右同じ）`],
  dutchtwin: ['編みこみおさげ', (L) => `前髪の両わきから、頭に沿って太く編みこみ、耳の下から先は、${L}まで届く三つ編みにして、肩の前へ垂らす（左右同じ）。頭に沿った編み目が、正面からも見える`],
  loopbraid: ['輪にした三つ編み', () => '左右の三つ編みを、耳の下で大きな輪にして、耳の後ろへとめる。輪の下のはしは、肩に届く（左右同じ）'],
  fishtail: ['平たい編み髪 1 本', (L) => `${L}まで届く、平たくて幅の広い編み髪 1 本。細かい「V」の形の編み目が、縦にそろって並ぶ。肩の前へ垂らして、体のまん中寄りに置く`],
  onebraid: ['太い三つ編み 1 本', (L) => `${L}まで届く、太い三つ編み 1 本。肩の前へ垂らして、体のまん中寄りに置く`],
  twobraid: ['三つ編み 2 本', (L) => `${L}まで届く、太い三つ編み 2 本。肩の前へ垂らす（左右同じ）`],
  crown: ['冠の編みこみ', (L) => `太い三つ編みを、頭のまわりに冠のように 1 周巻いてまとめる。顔の横に、${L}まで届く房を 1 本ずつ残す（左右同じ）`],
  // まとめる
  twobun: ['おだんご 2 つと下ろした髪', (L) => `頭の左右の高い位置に、丸いおだんごを 1 つずつ。残りの髪は、${L}まで、まっすぐ下ろす（左右同じ）`],
  buntail: ['おだんご 2 つと長い房', (L) => `頭の左右の高い位置に、丸いおだんごを 1 つずつ。おだんごの下から、${L}まで届く、まっすぐな房を 1 本ずつ垂らす（左右同じ）`],
  bunbraid: ['おだんご 2 つと細い三つ編み', (L) => `頭の左右の高い位置に、丸いおだんごを 1 つずつ。おだんごの下から、${L}まで届く、細い三つ編みを 1 本ずつ垂らす（左右同じ）`],
  lowbun: ['低いおだんご', (L) => `うなじの低い位置で、丸いおだんごにまとめる（正面からも、首の横に少し見える）。顔の横に、${L}まで届く房を 1 本ずつ残す（左右同じ）`],
  highbun: ['高いおだんご', (L) => `頭の後ろの高い位置で、大きなおだんごにまとめる（正面からも、頭の上に見える）。顔の横に、${L}まで届く房を 1 本ずつ残す（左右同じ）`],
  ribbonbun: ['リボンの形の結び髪', (L) => `頭の後ろの高い位置で、上の髪をリボンの形に結ぶ（左右に輪が 1 つずつ。正面からも、頭の上に見える）。残りは${L}まで、まっすぐ下ろす`],
  twist: ['ねじり上げたまとめ髪', (L) => `後ろの髪を、下から上へねじり上げてまとめる（正面からも、頭の後ろの上にふくらみが見える）。顔の横に、${L}まで届く、ゆるく巻いた房を 1 本ずつ残す（左右同じ）`],
  tuck: ['うなじの巻きこみ髪', (L) => `後ろの髪を、うなじで、横に長い 1 本の筒の形に巻きこむ。正面からは、首の左右に、筒のはしが丸く見える。顔の横に、${L}まで届く細い房を 1 本ずつ残す（左右同じ）`],
  ringlets: ['細い縦巻きの房', (L) => `後ろの髪を、頭の後ろの高い位置でまとめる。顔の横に、細い縦巻きの房を 3 本ずつ垂らす。外側ほど短く、いちばん長い房は${L}まで（左右同じ）`],
  rollbun: ['耳の下の巻き髪', () => '耳の下の低い位置に、くるくると巻いた、うず巻きのおだんごを 1 つずつ（左右同じ）。おだんごの下から、胸まで届く細い房を 1 本ずつ垂らす']
};
/** 前髪：[名前, 文]。片目を隠す形は無い（2026-12-30、利用者の指定。前は 8 人が「片目かくし」だった。いまの絵の直しは docs/girls/prompts/bangs/） */
export const HAIR_BANGS = {
  p: ['ぱっつん', '前髪は、眉の下で、まっすぐ切りそろえる'],
  r: ['丸い前髪', '前髪は、まん中を短く、両端を長く、丸く切りそろえる'],
  t: ['すき間のある前髪', '前髪は、3 つの束に分けて、束の間から額を少し見せる'],
  s: ['流し前髪', '前髪は、額の上から大きくななめに流す（両目は隠さない）'],
  c: ['まん中分け', '前髪は、まん中で分けて左右へ流し、額を見せる'],
  x: ['まん中の束', '前髪は、まん中の長い束を目の間へ垂らし、左右は眉の下へ流す'],
  // 2026-12-31 に足した 4 つ
  m: ['ふたつの束', '前髪は、目頭の上へ落ちる細い束を 2 本。束の間から額を細く見せ、左右は眉の下へ流す'],
  d: ['ななめぱっつん', '前髪は、画面左の眉の上から、画面右の眉の下へ、ななめにまっすぐ切りそろえる（両目は隠さない）'],
  b: ['編みこみ前髪', '前髪を、額の画面左から画面右のこめかみへ、細い三つ編みにして横へ流す。額は、編み目の下に細く見えるだけ（両目は隠さない）'],
  g: ['分け目のあるぱっつん', '前髪は、眉の下で、まっすぐ切りそろえる。画面右の目尻の上に、細い分け目を 1 つ入れて、額を少し見せる']
};

/** いまの髪型のままにする子（利用者の指定。2026-12-27）。依頼文は、前の髪の文のまま */
export const KEEP_HAIR = new Set(['crowdOnee']);
/** 2 つ目の髪型だけ、いまの丸いボブのまま（同じく、残してよい、の指定） */
export const KEEP_BOB = new Set(['goldBikini', 'kneadKickSwimmer', 'gooGirl']);

// 1 行に 1 人：ID ｜ 1 つ目（形 長さ 前髪 ; 足す文）｜ 2 つ目。長さは、体のどこまで届くか
const TABLE = `
thiefChan ｜ straight 太もも p ｜ bubbletwin 腰 p
bustSuccubus ｜ hightwin 太もも x ｜ wave 胸 s
fallenDancer ｜ twobun 背中 x ｜ pony 腰 s ; 結び目に金の輪
fallenSister ｜ hime 腰 p ; ヴェールの下から、胸の前へ流す ｜ twobraid 胸 r ; ヴェールの下から垂らす
jitoMaid ｜ roundbob あご p ｜ lowtwin 腰 r
kissDevil ｜ halftwin 腰 p ; 結び目は、角のすぐ後ろ ｜ curlpony 背中 x
peachGal ｜ longcurl 胸 t ｜ onebraid 胸 s
pinkBreathImp ｜ bunbraid 胸 p ; 三つ編みの先に、白っぽいピンクのリボン ｜ curltwin 胸 r
plumpGal ｜ half 胸 p ; おだんごの根もとに、ピンクの髪ゴム ｜ hightwin 胸 r ; 結び目に、ピンクの髪ゴム
sweetOnee ｜ braidband 腰 c ｜ lowbun 胸 c

bustOnee ｜ wave 腰 s ｜ onebraid 胸 s
hipOnee ｜ highbun 胸 s ｜ longcurl 腰 s
hipThief ｜ pony 背中 x ｜ half 背中 x
nekoMaid ｜ roundbob あご p ｜ lowtwin 胸 p
nigiIdol ｜ curltwin 腰 x ｜ twobun 胸 x
princess ｜ drill 腰 x ｜ looptwin 腰 t
sexyBunny ｜ buntail 腰 p ｜ bubblepony 腰 p
soleImp ｜ halftwin 背中 t ｜ bunbraid 胸 t
thighBunny ｜ medium 肩 p ｜ hightwin ひざ r
traineeSuccubus ｜ twobraid 胸 x ｜ longcurl 胸 t

backBunny ｜ straight ひざ x ; 白い蝶の髪飾りを、左右に 1 つずつ ｜ half 腰 x ; 白い蝶の髪飾りを、左右に 1 つずつ
bigHipBunny ｜ hime 腰 p ｜ onebraid 腰 r
casinoBunny ｜ twobraid 腰 s ; 四つ葉のクローバーの金の髪飾り（左右に 1 つずつ） ｜ highbun 肩 s ; 四つ葉のクローバーの金の髪飾り（左右に 1 つずつ）
clingBunny ｜ longcurl 腰 x ｜ curlpony 腰 x
gooGirl ｜ bubbletwin 胸 s ｜ roundbob あご s
hypnoSister ｜ roundbob あご r ; 修道女のベールの下から見える ｜ longcurl 胸 r ; 修道女のベールの下から、肩の前へ流す
kissBunny ｜ medium 肩 p ｜ curltwin 胸 p
loveBunny ｜ halftwin 腰 t ; 結び目に、青いリボン ｜ hightwin 腰 t ; 結び目に、青いリボン
meltBunny ｜ pony 腰 t ｜ wave 腰 r
pamperOnee ｜ lowbun 胸 s ; おだんごに、白い花の髪飾り ｜ wave 胸 s
pleadBunny ｜ wave 腰 c ｜ lowtwin 胸 s ; 結び目に、黄色いリボン
shrinkWitch ｜ ropetwin ひざ x ; 毛先に、金の筒の飾り（左右同じ） ｜ lowpony 腰 x ; 毛先に、金の筒の飾り
twinAngel ｜ looptwin 胸 p ; 結び目に、白い小さな羽根の飾り（左右同じ） ｜ twobraid 胸 p ; 結び目に、白い小さな羽根の飾り（左右同じ）
twinDevil ｜ drill 胸 p ; 縦ロールの根もとに、赤いリボン（左右同じ） ｜ hime 背中 r
witchSuccubus ｜ lowpony 腰 s ; 結び目に、黒いリボン ｜ longcurl 腰 s

brattyMaid ｜ looptwin 胸 p ｜ hightwin 胸 p
bustFox ｜ wave 腰 s ; 耳の前に、細い三つ編みの房（左右同じ） ｜ curlpony 腰 s
glassSaint ｜ twobraid 腰 x ｜ wave 腰 x
headMaid ｜ roundbob あご p ｜ lowbun 胸 p
hoseOnee ｜ longcurl 腰 x ｜ half 腰 x
latexDoll ｜ hime 腰 p ; こめかみに、黒い縞のリボン（左右同じ） ｜ curltwin 腰 p ; 結び目に、黒い縞のリボン
maskedNun ｜ lowtwin 腰 p ; 結び目に、細い黒いリボン ｜ onebraid 腰 p
milkMama ｜ lowpony 胸 s ; 房は、ゆるく巻く ｜ lowtwin 胸 s
oldFox ｜ straight 足首 p ; 顔の横に、胸まで届く房（左右同じ） ｜ highbun 胸 p
peonyFox ｜ half 腰 s ｜ highbun 胸 s
secretarySucc ｜ twist 胸 p ｜ longcurl 腰 p
skirtMaid ｜ highbun 胸 r ｜ halftwin 腰 p
smugAngel ｜ medium 肩 x ; こめかみに、細い三つ編み（左右同じ） ｜ curltwin 胸 x
tamer ｜ hightwin ひざ t ｜ pony 腰 t
veilDancer ｜ braidband 腰 c ｜ twobraid 腰 c
wetMaid ｜ sidepony 胸 x ｜ pony 腰 x

queenSucc ｜ roundbob あご p ｜ ringlets 胸 x
hushCat ｜ aline 胸 m ; 猫の耳のすぐ下から、細い三つ編みを 1 本ずつ（左右同じ） ｜ ropetwin 胸 r ; 毛先に、小さなリボン
dragonMiko ｜ twobraid ひざ s ｜ straight ひざ s
lickOnee ｜ onebuntail 腰 m ｜ aline 胸 d
dropoutMage ｜ loopbraid 肩 p ; 帽子の下に見える ｜ longcurl 腰 s
crestGal ｜ hightwin 腰 p ｜ jelly 腰 m
fallingAngel ｜ crown 胸 r ｜ dutchtwin 胸 p
scentBunny ｜ straight 足首 p ｜ curlpony ひざ p
squatBunny ｜ bubblepony ひざ p ｜ halftwin 腰 r
whiteSucc ｜ sidebun 胸 x ｜ victory 腰 x
bellGirl ｜ ringlets 胸 t ｜ hightwin 腰 t
copyImp ｜ bubbletwin 腰 p ｜ hime 背中 r
prefect ｜ onebraid 腰 p ｜ fishtail 腰 g ; 毛先に、赤いリボン
clawFiend ｜ oneside 腰 s ｜ bubblepony 腰 s
collarImp ｜ ribbonbun 胸 p ｜ bobtail あご p ; 結び目に、えんじ色の細いリボン
rainOnee ｜ curltwin ひざ x ｜ wraplock 腰 x
pirate ｜ fishtail 腰 s ; 帽子の下から編む ｜ sidebun 腰 s ; おだんごの根もとに、えんじ色の細い布を巻く。帽子のふちの下に見える
seniorWitch ｜ lowpony 腰 x ｜ tuck 胸 x
bully ｜ looptwin 胸 p ｜ jelly 背中 p
peachHorn ｜ halftwin 胸 x ; 毛先は、内へゆるく巻く ｜ lowpony 胸 b
violetHorn ｜ twist 胸 x ｜ onebuntail 腰 g
pinkSaint ｜ bunbraid 胸 r ｜ wraplock ひざ r

tongueFiend ｜ straight 腰 x ; 顔の横に、胸まで届く、触角のような細い房（左右同じ） ｜ bubbletwin 腰 x ; とめる所は、桃色の輪
hornNun ｜ longcurl 腰 s ; ヴェールの下から、肩の前へ流す ｜ lowpony ひざ s ; 結び目に、白い筒の髪どめ
goldEmpress ｜ wave 腰 s ｜ curlpony 腰 s
throneHips ｜ hightwin 腰 p ; 前髪は、目かくしの上まで ｜ roundbob あご p ; 前髪は、目かくしの上まで
roseBride ｜ halftwin 腰 x ; 結び目に、小さな桃色のリボン ｜ lowtwin 腰 x ; 結び目に、小さな桃色のリボン
moonWolf ｜ braidband 腰 x ; 顔の横の髪に、小さな銀の星の髪留め（左右同じ） ｜ onebraid 腰 x ; 毛先に、水色のリボン
tailMaw ｜ medium 肩 t ; 前髪の横に、黒い細いヘアピンを 2 本ずつ（左右同じ） ｜ twobun 胸 t ; 前髪の横に、黒い細いヘアピンを 2 本ずつ（左右同じ）

sealNymph ｜ looptwin ほお p ; 輪の根もとに、小さな銀の鈴。輪にしない残りの髪は、胸まで下ろす ｜ hime 腰 p
yuFox ｜ ribbonbun 腰 p ; 顔の横に、胸まで届く房（左右同じ） ｜ pony 背中 r
fallenPaladin ｜ lowtwin 腰 c ; 結び目に、金の輪 ｜ half 腰 c
nurseImp ｜ buntail 胸 p ｜ drill 胸 r
pandaMaid ｜ twobun 腰 p ｜ twobraid 胸 p
goldBikini ｜ sidepony 胸 s ; 結び目に、黒いリボン。毛先は、ゆるく内へ巻く ｜ roundbob あご s

hipSwayDancer ｜ buntail 胸 c ｜ oneside 腰 c
brushSensei ｜ highbun 胸 c ｜ lowpony 腰 c
heartHandsMaid ｜ wave 腰 p ; 耳の上に、赤いリボンを 1 つずつ ｜ looptwin 胸 p ; 結び目に、赤いリボン
hipDropNurse ｜ longcurl 腰 s ｜ onebraid 胸 s ; 毛先に、桃色のリボン
cleavageWitch ｜ straight 腰 s ｜ medium 肩 s
kissmarkCheer ｜ bubbletwin 腰 s ; とめる所は、黒い細いリボン ｜ curlpony 腰 s ; 結び目に、黒いリボン
lickClerk ｜ roundbob あご r ｜ lowtwin 胸 r
candyBunny ｜ halftwin 腰 x ; 結び目に、黒いリボン ｜ curltwin 胸 x ; 結び目に、黒いリボン
bustPresident ｜ half ひざ x ｜ pony 腰 x
fanserviceIdol ｜ curltwin 腰 t ｜ wave 腰 t
pressChemist ｜ twist 胸 c ｜ straight 腰 c
pafuMaid ｜ lowtwin 胸 p ; 毛先は、内へ丸く巻く ｜ longcurl 腰 p
toeGymnast ｜ bunbraid 胸 r ｜ bubblepony 背中 r
stockingHonor ｜ braidband 背中 c ｜ half 背中 c ; おだんごの根もとに、桃色のリボン
thighSensei ｜ lowbun 胸 s ｜ onebraid 胸 c
heartbeatLibrarian ｜ twobraid 胸 c ｜ wave 腰 c
kneadKickSwimmer ｜ hightwin 太もも p ｜ roundbob あご x
stringSensei ｜ hime 腰 r ; 後ろの毛先を、白いリボンで 1 つに束ねる ｜ highbun 胸 r
flickRunner ｜ bubblepony 背中 s ｜ twobraid 胸 s
bosomMiko ｜ ribbonbun 腰 p ; 結び目に、赤いひも ｜ lowpony ひざ p ; 結び目に、白い紙のひも
thighClampAdventurer ｜ pony 背中 p ｜ crown 胸 r
liftGal ｜ sidepony 胸 t ; 結び目に、黒いリボン ｜ medium 肩 t
padlockMaid ｜ drill 胸 p ; 縦ロールの根もとに、黒いリボン（左右同じ） ｜ halftwin 腰 p ; 結び目に、黒いリボン
sweetsBunny ｜ bubblepony 腰 t ; とめる所は、桃色の細いリボン ｜ half 背中 p
shoeCat ｜ twobraid 腰 r ; 毛先に、藤色の細いリボン ｜ medium 肩 s
beddingOnee ｜ wave 腰 r ｜ onebraid 胸 s
powderImp ｜ hightwin 腰 x ; 結び目は、角のすぐ後ろ ｜ sidepony 胸 s ; 結び目に、赤い髪ゴム
jewelSeer ｜ lowbun 胸 x ; ベールの下に見える ｜ straight 背中 p ; ベールの下から流す
rougeVampire ｜ halftwin 腰 p ; 結び目に、こうもりの髪飾り ｜ crown 胸 x
tapeCat ｜ roundbob あご t ｜ twobun 背中 r
windupLady ｜ drill 腰 p ｜ hime 腰 r
nailArtist ｜ lowpony 胸 s ; 結び目に、紺色の細いひも ｜ braidband 背中 t
ferryCaptain ｜ curlpony 腰 s ; 結び目は、帽子のすぐ下 ｜ twist 胸 x
roseWitch ｜ longcurl 太もも x ｜ highbun 胸 s ; おだんごは、帽子の下に見える
wrapBunny ｜ rollbun 胸 r ｜ oneside 胸 p
railingGal ｜ curltwin 腰 s ; 結び目は、角のすぐ後ろ ｜ pony 腰 x ; 結び目に、珊瑚色の髪ゴム
flowerWolf ｜ bubbletwin 腰 t ; とめる所は、クリーム色の細いリボン ｜ buntail 背中 p
parasolSuccubus ｜ looptwin 胸 x ｜ wave 背中 s
`;

const part = (s) => { const [head, extra = ''] = s.split(';').map((x) => x.trim()), [kind, len, bangs] = head.split(/\s+/); return { kind, len, bangs, extra }; };
/** 髪の文にする */
export function hairText({ kind, len, bangs, extra }) {
  return `${HAIR_KINDS[kind][1](len)}。${HAIR_BANGS[bangs][1]}。${extra ? `${extra}。` : ''}`;
}
const toStyle = (p) => ({ ...p, label: `${HAIR_KINDS[p.kind][0]}・${HAIR_BANGS[p.bangs][0]}`, text: hairText(p) });

/** id → { a, b }（kind・len・bangs・extra・label・text）。決めていない子は無い */
export const HAIR_PLAN = Object.fromEntries(TABLE.split('\n').filter((l) => l.trim()).map((l) => { const [id, a, b] = l.split('｜').map((x) => x.trim()); return [id, { a: toStyle(part(a)), b: toStyle(part(b)) }]; }));

/** 描き直しの髪型を重ねる（ID＝絵の置き場所は、前のまま） */
export function plannedHair(id, hair) {
  const p = KEEP_HAIR.has(id) ? null : HAIR_PLAN[id];
  if (!p || !hair) return hair;
  const over = (k) => ({ ...hair[k], label: p[k].label, text: p[k].text });
  return { a: over('a'), b: KEEP_BOB.has(id) ? hair.b : over('b') };
}
/** 髪型が、いまの絵のままの子か */
export const keepsHair = (id) => !HAIR_PLAN[id] || KEEP_HAIR.has(id);

// 髪型の名前が、髪の文のほか（後ろ姿の説明・ポーズ）に出てくる所を、形を言わない言葉に替える。髪型を替えると食い違うため
const NAME_FIXES = [
  [/お団子の下の房/g, '髪'],
  [/お団子と髪の後ろ姿/g, '髪の後ろ姿'],
  [/低いお団子とかんざし/g, '髪の後ろ姿とかんざし'],
  [/お団子と花飾りの後ろ姿/g, '髪の後ろ姿と花飾り'],
  [/(ツインテール|ポニーテール|お団子|三つ編み)の後ろ姿/g, '髪の後ろ姿'],
  [/結んだ房と羽根の飾り/g, '髪の後ろ姿と羽根の飾り'],
  [/おだんごの横に、/g, 'こめかみの上に、'],
  [/、(ツインテール|ポニーテール|三つ編み)(?=$|、|）)/g, '、髪の後ろ姿'],
  [/ツインテールが跳ねる/g, '髪が跳ねる'],
  [/お団子が少しゆるむ/g, '髪が少しゆるむ']
];
export function fixHairWords(id, text) {
  if (!text || keepsHair(id)) return text;
  return NAME_FIXES.reduce((s, [re, to]) => s.replace(re, to), text);
}
