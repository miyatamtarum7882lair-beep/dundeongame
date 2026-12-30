// File: src/data/girlShots.js
// リアルタイムの遠距離攻撃（2026-11-29。battle/combatShots.js）。投げキッスのバニーの投げキッス（battle/girls/stage3/kissBunny.js）と同じしくみを、ほかの子にも。
//   見えていて range マス以内なら、ターンに関係なく everySec 秒ごとに：aimSec 秒の予告 → 投げた瞬間の主人公のマスへ、speedTiles マス/秒で飛ぶ → 着いたときに、そのマス（area マス以内）にいれば当たり
//   当たると：我慢 mpRate（投げキッスでは果てない）。当たった向きで、画面・デバフが変わる（正面：大きなキスマーク・背後：まき散らし・左右：耳に弱い・音が耳に残る）
//   kind：kiss 投げキッス／heart ハート／breath 吐息（着いた先のまわりにも当たる）／beam ビーム（速い。予告に線）
//   look：glyph（飛ぶ形）・size（大きさの倍率）・color・trail（軌跡の色）
//   se：throw 投げた音（彼女の方向から）・fly 飛んでいる音・hit 当たった音（投げた子の方向から。並びの中から）
//     投げキッス（isBlownKiss）は、fly のかわりに、近づく合図を鳴らす（2026-12-25。battle/blownKiss.js。設定を切ると fly）。pitch：投げた音の高さ（無ければ 1。特大は低く、速い子は高く）
//   スキルウェブで強くなる（battle/skillTree.js の webShot：開いたノード・周回・外周の「遠くからの◯◯」）。速さは変わらない。
//   grow（2026-11-29）：育ち方（育ち具合 g＝webShot().grow で、子ごとに違う形で強くなる）
//     size   ：弾が大きくなる（×1 + 0.5g）。g が sizeAreaAt 以上で、まわり 1 マスにも当たる。画面のキスマークも大きい
//     area   ：吐息が広がる（当たる範囲 +1。g が 1 以上で、さらに +1）
//     double ：2 連射（g が 0.6 以上。2 発目は、1 発目を撃ったあとの主人公のマスを狙い直す）
//     volley ：一度に飛ばす数が増える（1 + g/0.6。最大 3。2 つ目からは主人公のまわりへ）
//     homing ：途中で、主人公のいまのマスへ曲がる（g が 0.5 以上。1 マスまで）
//     echo   ：左右から当たったときの残響が長く、「耳に弱い」が深い（×1 + g）
//   heavy（2026-12-01）：一発が重い弾。当たると、重い音（se.heavy）・広がる輪（rings）・主人公がよろける・一時状態（status を turns ターン）
//   streak（2026-12-01。battle/combatShots.js の shotStreak*）：その子の弾が need 回つづけて当たると、その子だけが act をする（外れると数え直し）。
//     つづけて当たるほど、その子は「どうせ、よけない」と思って、溜めが長く・ハートが大きく・遅い弾を投げてくる（balance.shots.streak）
//     act：snatch 飛びついてスリ／fog 吐息の霧／fullBurst 全力のビーム／pull 両想いの引き寄せ／kissStorm キスの嵐／callTwin 双子を呼ぶ／earWhisper 耳元のいじわる／lipsRain 唇の雨
//   水の都の 15 人は、その子の小物を投げる（2026-12-30。data/lagoonShots.js。look.art・hold・streak.line は、そこだけの欄）
import { LAGOON_SHOTS } from './lagoonShots.js';

export const SHOTS = {
  ...LAGOON_SHOTS,
  thiefChan: {
    label: '特大の投げキッス', kind: 'kiss', grow: 'size', growText: '特大の♡が、もっと大きくなる（大きくなると、まわりにも当たる）', everySec: 6.5, aimSec: 0.9, speedTiles: 1.5, range: 7, mpRate: 0.06, area: 0, attr: 'mouth',
    look: { glyph: '♥', size: 2.2, color: '#ff3d7f', trail: '#ffb3d0' },
    se: { throw: 'kittenBlowKiss', pitch: 0.82, fly: 'kissAir', hit: ['deepDrainKiss', 'kissLayer'] },
    lines: { throw: ['とっておき、あげる♡', 'よけてみて？ ……おっきいよ♡', 'おにーさんのハート、ねらい撃ち♡', 'はい、特大のいくよ〜♡'], hit: ['命中♡ 心、いただき♡', 'あは、命中じゃん♡ ……ぼーっとしてる', 'よけないとか、カモすぎ♡'] },
    streak: { need: 3, act: 'snatch', label: '飛びついてスリ' }
  },
  pinkBreathImp: {
    label: '桃色の吐息', kind: 'breath', grow: 'area', growText: '吐息が広がる（当たる範囲が広い）', everySec: 2.4, aimSec: 0.5, speedTiles: 2.2, range: 3, mpRate: 0.025, area: 1, attr: 'mouth',
    look: { glyph: '●', size: 1.4, color: '#ff9fd0', trail: '#ffd6ec' },
    se: { throw: 'peachBreath', fly: 'closeBreath', hit: ['sweetWhisper', 'peachBreathHold'] },
    lines: { throw: ['ふぅ～……♡', 'あまい匂い、届いた？', 'ふぅ〜〜……♡ 届くかな〜？', 'きみのほうに、ふわ〜って'], hit: ['吸いこんじゃったね♡', 'あまいでしょ〜？ ……とろけちゃお〜', 'きみ、もう、ぽわ〜ってしてる〜♡'] },
    streak: { need: 4, act: 'fog', label: '吐息の霧' }
  },
  sexyBunny: {
    label: 'セクシービーム', kind: 'beam', grow: 'double', growText: '2 連射（2 発目は、よけた先を狙い直す）', everySec: 4.5, aimSec: 1.1, speedTiles: 14, range: 7, mpRate: 0.05, area: 0, attr: 'bust',
    look: { glyph: '✦', size: 1.2, color: '#ff4fd8', trail: '#ffe0fb' },
    se: { throw: 'sexyBeam', fly: null, hit: ['heartBeam', 'pafuBounce'], aim: 'beamCharge' },
    lines: { throw: ['セクシー、ビーム♡', 'ずきゅーん♡', 'お客さま、ご注目ください♡', '照準、お客さまの胸元に♡'], hit: ['撃ち抜いちゃった♡', 'お受け取りいただけましたね♡', '失礼いたしました♡ ……お顔、真っ赤です'] },
    streak: { need: 3, act: 'fullBurst', label: '全力のビーム' }
  },
  loveBunny: {
    label: '手のハート', kind: 'heart', grow: 'volley', growText: '一度に飛ばすハートが増える（まわりへ散らばる）', everySec: 2.8, aimSec: 0.4, speedTiles: 3, range: 6, mpRate: 0.03, area: 0, attr: 'bust',
    look: { glyph: '♥', size: 1.1, color: '#ff7ab8', trail: '#ffd0e6' },
    se: { throw: 'heartPop', fly: 'missWhoosh', hit: ['heartBurst', 'heartPop'] },
    lines: { throw: ['すき、届け～♡', 'はい、ハート♡', 'ハート、いっぱいあげる♡', '受け取って〜♡'], hit: ['受け取ってくれた♡', 'わたしの気持ち、届いた？', 'えへへ、両想い♡'] },
    streak: { need: 4, act: 'pull', label: '両想いの引き寄せ' }
  },
  kissDevil: {
    label: '投げキッス', kind: 'kiss', grow: 'size', growText: '唇が大きくなる（画面のキスマークも大きい）', everySec: 2.9, aimSec: 0.4, speedTiles: 2.8, range: 6, mpRate: 0.03, area: 0, attr: 'mouth',
    look: { glyph: '💋', size: 1, color: '#ff4f7a', trail: '#ffb3c8' },
    se: { throw: 'kittenBlowKiss', pitch: 1.06, fly: 'kissAir', hit: ['kissLayer', 'kissSample'] },
    lines: { throw: ['ちゅっ♡', 'えいっ、キス♡', 'ちゅ〜っ、えいっ♡', 'くちびる、飛んでけ♡'], hit: ['当たり♡', 'ほっぺに、ちゅ♡ ……とれないよ？', 'また印、ふえた♡'] },
    streak: { need: 4, act: 'kissStorm', label: 'キスの嵐' }
  },
  twinAngel: {
    label: '天使の投げキッス', kind: 'kiss', grow: 'homing', growText: 'キスが追いかけてくる（途中で、いまの場所へ曲がる）', everySec: 3.2, aimSec: 0.45, speedTiles: 2.6, range: 6, mpRate: 0.028, area: 0, attr: 'mouth',
    look: { glyph: '💋', size: 0.95, color: '#ff9fd0', trail: '#cfeaff' },
    se: { throw: 'kittenBlowKiss', pitch: 1.03, fly: 'kissAir', hit: ['kissLayer', 'lipSmack'] },
    lines: { throw: ['いい子には、キス♡', 'ちゅ……♡', 'がんばったから、ごほうび♡', 'ほら、逃げなくていいよ？'], hit: ['えらいね、ちゃんと受け取った', 'ちゃんとこっち向いてて、いい子♡', 'ふふ、キスのあと、ついてるよ'] },
    streak: { need: 3, act: 'callTwin', label: '妹を呼ぶ' }
  },
  twinDevil: {
    label: '悪魔の投げキッス', kind: 'kiss', grow: 'echo', growText: '左右から当たると、耳にずっと残る（耳に弱いが深い）', everySec: 3.2, aimSec: 0.45, speedTiles: 2.6, range: 6, mpRate: 0.03, area: 0, attr: 'mouth',
    look: { glyph: '💋', size: 0.95, color: '#ff5c9d', trail: '#2a1018' },
    se: { throw: 'kittenBlowKiss', pitch: 0.95, fly: 'kissAir', hit: ['hunterKiss', 'lipSmack'] },
    lines: { throw: ['はい、意地悪なキス♡', 'よけたら、お仕置き', 'くすくす……よけられる？', 'はい、もう一回♡'], hit: ['くすくす……当たった', 'ほら、また当たった。……わざと？', 'よけるの、へたくそ♡'] },
    streak: { need: 3, act: 'earWhisper', label: '耳元のいじわる' }
  },
  // ---- ステージ 4（2026-12-01。docs/stage4/design.md 3-2）：どれもハートか、魅了を運ぶもの ----
  wetMaid: {
    label: '濡れたハートの投げキッス', kind: 'kiss', grow: 'homing', growText: '濡れたキスが、途中で曲がって追いかけてくる', everySec: 1.9, aimSec: 0.35, speedTiles: 3, range: 7, mpRate: 0.028, area: 0, attr: 'mouth',
    look: { glyph: '💋', size: 1.05, color: '#ff7ab8', trail: '#9fdcff' },
    se: { throw: 'kittenBlowKiss', pitch: 1.1, fly: 'kissAir', hit: ['kissLayer', 'lipSmack'] },
    lines: { throw: ['ちゅっ♡', 'はい、もう一つ♡', 'よけないんですか？', '濡れたキス、お届けします♡'], hit: ['あ、当たっちゃった♡', 'お顔、濡れてしまいましたね♡', '乾くまで、わたしのことを考えてくださいね'] },
    streak: { need: 4, act: 'kissStorm', label: 'ハートのしぶきの嵐' }
  },
  smugAngel: {
    label: '恋の矢', kind: 'heart', grow: 'volley', growText: 'ハートの矢じりが、一度にたくさん飛んでくる', everySec: 3.0, aimSec: 0.45, speedTiles: 3.4, range: 7, mpRate: 0.03, area: 0, attr: 'bust',
    look: { glyph: '💘', size: 1.1, color: '#ff5fc8', trail: '#ffe0f6' },
    se: { throw: 'heartPop', fly: 'missWhoosh', hit: ['heartBurst', 'heartPop'] },
    lines: { throw: ['ほい、ほい、ほい♡', 'ざこには恋の矢～', 'ほらほら、よけてみなよ〜', 'ざこ用の矢、いっぱいあるよ♡'], hit: ['命中～♡ ざっこ', 'ぷぷっ、また当たった♡', 'よけられないとか、ざこすぎ♡'] },
    streak: { need: 3, act: 'pull', label: '恋わずらい' }
  },
  glassSaint: {   // 2026-12-01：ドレインスライムの魔女。当たると、お腹のスライムが育つ（girls/stage4/domainGirls.js の shotHit）
    label: 'スライムの投げ雫', kind: 'breath', grow: 'area', growText: 'スライムが広く飛び散って、まわりにも当たる', everySec: 4.0, aimSec: 0.7, speedTiles: 1.8, range: 6, mpRate: 0.03, area: 0, attr: 'mouth',
    look: { glyph: '●', size: 1.5, color: '#9b6bff', trail: '#c9ff9f' },
    se: { throw: 'slimePlant', fly: 'closeBreath', hit: ['slimeCrawl', 'heartPop'] },
    lines: { throw: ['受けとめて♡', 'お腹の子に、ごはん♡', 'ぽたっ……♡ はい、どうぞ', 'お腹の子が、待ってるわ'], hit: ['ほら、また育った♡', 'ちゃんと受けとめたわね。……いい苗床♡', 'お腹の中で、ぷるぷるしてる♡'] },
    streak: { need: 3, act: 'fog', label: 'スライムの霧' }
  },
  secretarySucc: {   // 2026-12-03：爆乳サキュバス。谷間から押し出す、重たいハート（当たると乳催眠がたまる）
    label: '谷間のハート', kind: 'breath', grow: 'size', growText: '谷間のハートが大きく・重くなる（大きくなると、まわりにも当たる）',
    everySec: 6.0, aimSec: 1.1, speedTiles: 1.7, range: 7, mpRate: 0.075, area: 0, attr: 'bust',
    heavy: { status: 'gazeLocked', turns: 1, rings: 3 },
    look: { glyph: '♥', size: 2.2, color: '#ff4fa3', trail: '#ffd6ec' },
    se: { throw: 'heartPop', fly: 'closeBreath', hit: ['pafuDrain', 'heartPop'], heavy: 'thud' },
    lines: { throw: ['谷間から、どうぞ♡', 'むぎゅっ……えいっ♡', '重たいよ？ ……わたしのハート', '谷間の奥から、とっておき♡'], hit: ['当たったね♡ ……目、とろんってしてる', 'ほら、もっと胸を見て？', 'ずしっと来たでしょ？ ……胸の重さよ'] },
    streak: { need: 3, act: 'pull', label: '谷間の呼び声' }
  },

  veilDancer: {
    label: 'ハート模様の投げヴェール', kind: 'breath', grow: 'area', growText: 'ヴェールが大きく広がって、まわりにもかかる', everySec: 3.6, aimSec: 0.6, speedTiles: 1.6, range: 5, mpRate: 0.03, area: 1, attr: 'bust',
    look: { glyph: '♥', size: 1.6, color: '#e0b060', trail: '#fff0d0' },
    se: { throw: 'heartPop', fly: 'closeBreath', hit: ['sweetWhisper', 'heartPop'] },
    lines: { throw: ['ふわり……', 'ヴェールを、あなたに', 'ひらり……ほら、見て？', '舞うヴェールに、つかまって'], hit: ['見とれたのね♡', 'ヴェールの香り、残ったでしょう？', 'ほら、もう目が離せない'] },
    streak: { need: 4, act: 'fog', label: '舞うヴェール' }
  },
  peonyFox: {
    label: '牡丹のハートの花びら', kind: 'breath', grow: 'area', growText: '花びらが広く舞って、まわりにも当たる', everySec: 3.4, aimSec: 0.6, speedTiles: 1.4, range: 5, mpRate: 0.028, area: 1, attr: 'bust',
    look: { glyph: '♥', size: 1.3, color: '#ff8fb0', trail: '#ffe0ea' },
    se: { throw: 'peachBreath', fly: 'closeBreath', hit: ['sweetWhisper', 'heartPop'] },
    lines: { throw: ['ひらひら……', '香りを、嗅ぎなんし', '花びら、受けてくんなまし'], hit: ['甘い香り、届きなんした♡', '香りに、酔いなんしたか？', '牡丹の色に、染まりなんし♡'] },
    streak: { need: 4, act: 'fog', label: '牡丹の香り' }
  },
  oldFox: {
    label: 'ハートの狐火', kind: 'heart', grow: 'homing', growText: '狐火が、追いかけてくる', everySec: 3.6, aimSec: 0.6, speedTiles: 2.4, range: 7, mpRate: 0.035, area: 0, attr: 'bust',
    look: { glyph: '♥', size: 1.3, color: '#ff6fa0', trail: '#ffd36b' },
    se: { throw: 'heartPop', fly: 'missWhoosh', hit: ['heartBurst', 'pafuBounce'] },
    lines: { throw: ['ほれ', '狐火じゃ', 'ほれ、もう一つ', '逃げてみよ'], hit: ['見とれたな、小僧♡', 'ほっほ、化かされおったな', 'ほれ、狐火の痕じゃ'] },
    streak: { need: 3, act: 'snatch', label: '狐の化かし' }
  },
  // ---- 最後のステージ（2026-12-05。docs/final-girls/design.md 4-24）：どれもハートと魅了の形 ----
  dragonMiko: {   // 桃色の竜の息：着いた先のまわりにも当たる。当たるとこぼれる（背後でなくても）
    label: '桃色の竜の息', kind: 'breath', grow: 'area', growText: '竜の息が、もっと広く吹きわたる', everySec: 5.0, aimSec: 0.9, speedTiles: 1.6, range: 6, mpRate: 0.04, area: 1, attr: 'mouth',
    heavy: { status: 'limp', turns: 1, rings: 2 },
    look: { glyph: '●', size: 1.8, color: '#ff7aa8', trail: '#ffd0a0' },
    se: { throw: 'peachBreath', fly: 'closeBreath', hit: ['supremePeachBreath', 'heartPop'], heavy: 'thud' },
    lines: { throw: ['ふぅー……♡', 'ほれ、竜の息じゃ', 'わらわの息、受けてみよ', 'すぅ……ふぅーっ♡'], hit: ['こぼれたのう♡ ……宝が増える', 'ほれ、またこぼした♡', 'いい宝じゃ……ありがたく拾うぞ'] },
    streak: { need: 3, act: 'fog', label: '竜の息の霧' }
  },
  lickOnee: {   // 見せなめ：舌の音が届く。背を向けても止まらない（音は背中から）
    label: '見せなめ', kind: 'kiss', grow: 'echo', growText: '舌の音が耳に長く残り、口に弱くなる', everySec: 3.0, aimSec: 0.4, speedTiles: 2.8, range: 6, mpRate: 0.025, area: 0, attr: 'mouth',
    look: { glyph: '💋', size: 1.0, color: '#ff5fa8', trail: '#a0c0ff' },
    se: { throw: 'tasteLick', fly: 'kissAir', hit: ['lipSmack', 'chupo'] },
    lines: { throw: ['ん……ちゅぱ♡', '見てて', 'れろ……♡ ほら、音、聞こえる？', '舌の動き、よく見てて'], hit: ['いま、想像したでしょ？', '耳に残ったでしょ、いまの音', '何を想像したか、顔に出てるわよ'] },
    streak: { need: 3, act: 'earWhisper', label: '耳もとの音' }
  },
  crestGal: {   // 淫紋の光：離れていても、紋を光らせて削る
    label: '淫紋の光', kind: 'heart', grow: 'homing', growText: '紋の光が、追いかけてくる', everySec: 3.6, aimSec: 0.5, speedTiles: 2.6, range: 8, mpRate: 0.03, area: 0, attr: 'bust',
    look: { glyph: '♥', size: 1.2, color: '#ff3fa0', trail: '#ffd36b' },
    se: { throw: 'glyphHum', fly: 'missWhoosh', hit: ['heartBurst', 'markLock'] },
    lines: { throw: ['光れ～♡', 'ほら、紋がうずくでしょ', 'ウチの紋、光らせちゃお〜♡', 'いくよ〜、ぴかっ♡'], hit: ['あ、また光った♡', '紋、うずいてるじゃん♡', 'また反応した〜♡ ……わかりやす'] },
    streak: { need: 3, act: 'pull', label: '紋の共鳴' }
  },
  bellGirl: {   // 鈴の音の輪：ハートの形の音の輪が広がる
    label: '鈴の音の輪', kind: 'breath', grow: 'area', growText: '音の輪が、もっと広がる', everySec: 4.0, aimSec: 0.6, speedTiles: 2.0, range: 6, mpRate: 0.028, area: 1, attr: 'bust',
    look: { glyph: '♥', size: 1.5, color: '#ffd040', trail: '#fff4c0' },
    se: { throw: 'countBell', fly: 'closeBreath', hit: ['bellAttach', 'heartPop'] },
    lines: { throw: ['ちりーん♪', 'ほら、聞こえる？', 'ちりちり〜ん♪', '鈴の音、とどけ〜♪'], hit: ['ちりん♪ ……鳴っちゃったね', 'ほら、また鳴った♪ ……力、抜けたね', '音、耳に残っちゃうでしょ？♪'] },
    streak: { need: 4, act: 'pull', label: '鈴の呼び声' }
  },
  rainOnee: {   // ハートの雨だれ：主人公のマスへ降る
    label: 'ハートの雨だれ', kind: 'heart', grow: 'volley', growText: '雨だれが、一度にたくさん降ってくる', everySec: 3.0, aimSec: 0.5, speedTiles: 3.0, range: 7, mpRate: 0.026, area: 0, attr: 'bust',
    look: { glyph: '♥', size: 1.0, color: '#ff8fc0', trail: '#a0c8ff' },
    se: { throw: 'wetSplash', fly: 'missWhoosh', hit: ['wetPuddle', 'heartPop'] },
    lines: { throw: ['ぽつ、ぽつ……', '雨、強くなるよ', 'ぱらぱら……♡', '雨宿り、していく？'], hit: ['濡れちゃったね……傘、入る？', 'びしょびしょ……♡ 風邪ひいちゃうよ？', 'ほら、雨のにおい。……わたしのにおい'] },
    streak: { need: 4, act: 'fog', label: '雨のとばり' }
  },
  peachHorn: {   // 投げキッス
    label: '甘やかしの投げキッス', kind: 'kiss', grow: 'double', growText: '投げキッスが、2 つつづけて飛んでくる', everySec: 3.2, aimSec: 0.45, speedTiles: 2.6, range: 7, mpRate: 0.03, area: 0, attr: 'mouth',
    look: { glyph: '💋', size: 1.1, color: '#ff88c0', trail: '#ffe0f0' },
    se: { throw: 'kittenBlowKiss', pitch: 0.92, fly: 'kissAir', hit: ['kissLayer', 'lipSmack'] },
    lines: { throw: ['ちゅっ♡ ……届いた？', 'おねえちゃんのキス♡', 'もう一つ、おまけ♡', 'ほら、こっちおいで〜♡'], hit: ['えらいえらい、受けとめたね♡', 'ほら、ぎゅーってしたくなったでしょ？', 'ほっぺに、おねえちゃんの印♡'] },
    streak: { need: 3, act: 'pull', label: 'おいでのキス' }
  },
  pinkSaint: {   // 祈りの光：ハートの光の玉が、ゆっくり飛ぶ（強いので、予告が長い）
    label: '祈りの光', kind: 'heart', grow: 'size', growText: '光の玉が大きく・重くなる', everySec: 5.5, aimSec: 1.2, speedTiles: 1.3, range: 8, mpRate: 0.07, area: 0, attr: 'bust',
    heavy: { status: 'gazeLocked', turns: 1, rings: 3 },
    look: { glyph: '♥', size: 2.0, color: '#ff70c0', trail: '#fff4fa' },
    se: { throw: 'holyChime', fly: 'closeBreath', hit: ['heartBurst', 'holyChime'], heavy: 'thud' },
    lines: { throw: ['光を、あなたに', '祈りましょう', 'ゆっくり参ります。……よけますか？', '光よ……あの方を、包んで'], hit: ['受けとめましたね♡ ……台帳に、書いておきます', 'その光、もう抜けませんよ♡', '記帳しておきますね。……命中、と'] },
    streak: { need: 3, act: 'pull', label: '告解の呼び声' }
  },
  // ---- サキュバス学園（2026-12-20）：口・ハートの子が、遠くからも ----
  kissmarkCheer: {   // 応援の投げキッス：2 つつづけて
    label: '応援の投げキッス', kind: 'kiss', grow: 'double', growText: '投げキッスが、2 つつづけて飛んでくる（2 つ目は、よけた先へ）', everySec: 3.0, aimSec: 0.45, speedTiles: 2.7, range: 6, mpRate: 0.028, area: 0, attr: 'mouth',
    look: { glyph: '💋', size: 1.05, color: '#ff5fa8', trail: '#ffd0e6' },
    se: { throw: 'kittenBlowKiss', pitch: 1.08, fly: 'kissAir', hit: ['kissLayer', 'lipSmack'] },
    lines: { throw: ['ふれー♡ ……ちゅっ！', 'エール、とどけー♡', 'はい、応援のキス♡', 'よけたら、応援にならないよ？'], hit: ['命中♡ ……元気、出た？ 力は、抜けたみたいだけど', 'ほら、印がついた♡', 'ちゃんと受け取って、えらい♡'] },
    streak: { need: 4, act: 'kissStorm', label: '応援のキスの嵐' }
  },
  fanserviceIdol: {   // ファンサの投げキッス：客席へ、いくつも
    label: 'ファンサの投げキッス', kind: 'kiss', grow: 'volley', growText: '投げキッスが、一度にいくつも飛んでくる（まわりへ散らばる）', everySec: 3.4, aimSec: 0.5, speedTiles: 2.6, range: 7, mpRate: 0.028, area: 0, attr: 'mouth',
    look: { glyph: '💋', size: 1.0, color: '#ffb0d8', trail: '#fff0b0' },
    se: { throw: 'kittenBlowKiss', fly: 'kissAir', hit: ['kissLayer', 'heartPop'] },
    lines: { throw: ['いちばん後ろまで、とどけ♡', 'はい、投げキッス♡', 'いま、目が合ったよね？ ……ちゅっ', 'ファンサ、いくよー♡'], hit: ['受け取ってくれた♡ ……推し、決まりだね', 'いまの、きみにだけだよ？', 'えへへ、顔に出てる♡'] },
    streak: { need: 4, act: 'pull', label: '最前列へ、おいで' }
  },
  heartHandsMaid: {   // 萌え萌えのハート：ゆっくり追いかけてくる
    label: '萌え萌えのハート', kind: 'heart', grow: 'homing', growText: 'ハートが追いかけてくる（途中で、いまの場所へ曲がる）', everySec: 3.2, aimSec: 0.5, speedTiles: 2.6, range: 6, mpRate: 0.028, area: 0, attr: 'bust',
    look: { glyph: '♥', size: 1.15, color: '#ff8fc8', trail: '#bfe8ff' },
    se: { throw: 'heartPop', fly: 'missWhoosh', hit: ['heartBurst', 'heartPop'] },
    lines: { throw: ['おいしくなーれ♡', 'ハート、お届けします♡', 'はい、もえもえ……♡', 'よけないでくださいね？'], hit: ['お受け取り、ありがとうございます♡', 'あ、お顔がゆるみました♡', 'ハート、ちゃんと届きましたね♡'] },
    streak: { need: 4, act: 'pull', label: 'おかえりなさいませ' }
  }
};

/**
 * 子の弾ではない弾（2026-12-01）：はち切れた留め具（battle/combatBigBody.js）。投げる子はいない（SHOOTERS には入らない）
 */
export const SHOT_EXTRA = {
  // ちいさくなあれ（2026-12-02。battle/combatMagic.js）：当たると小さくなる魔法の玉
  shrinkOrb: {
    label: 'ちいさくなあれ', kind: 'heart', everySec: 99, aimSec: 0, speedTiles: 4, range: 0, mpRate: 0.01, area: 0, attr: 'mouth',
    look: { glyph: '✦', size: 1.3, color: '#ffb36b', trail: '#ffe6c0' },
    se: { throw: 'heartPop', fly: 'missWhoosh', hit: ['heartPop'] },
    lines: {}
  },
  // 罠「ハートの檻」の弾（2026-12-01。battle/combatTrapHarvest.js）：吸った分は、いちばん近い子へ
  trapHeart: {
    label: 'ハートの檻の弾', kind: 'heart', everySec: 99, aimSec: 0, speedTiles: 9, range: 0, mpRate: 0.035, area: 0, attr: 'bust', ownerless: true,
    look: { glyph: '♥', size: 1.3, color: '#ff4fa3', trail: '#ffd6ec' },
    se: { throw: 'heartPop', fly: 'missWhoosh', hit: ['heartPop', 'kissLayer'] },
    lines: {}
  },
  // 口づけの像の投げキッス（2026-12-01）
  statueKiss: {
    label: '口づけの像の投げキッス', kind: 'kiss', everySec: 99, aimSec: 0, speedTiles: 5, range: 0, mpRate: 0.07, area: 0, attr: 'mouth', ownerless: true,   // 2026-12-02：0.03 → 0.07（痕で、さらに重く）
    look: { glyph: '💋', size: 1.5, color: '#ff4f7a', trail: '#ffe0ea' },
    se: { throw: 'statueKiss', fly: 'missWhoosh', hit: ['kissLayer', 'lipSmack'] },
    lines: {}
  },
  bodyButton: {
    label: 'はち切れた留め具', kind: 'heart', everySec: 99, aimSec: 0, speedTiles: 4, range: 0, mpRate: 0.02, area: 0, attr: 'bust',
    look: { glyph: '♥', size: 0.9, color: '#ffd36b', trail: '#ffe0f0' },
    se: { throw: 'heartPop', fly: 'missWhoosh', hit: ['heartPop', 'pafuBounce'] },
    lines: {}
  }
};
/** 弾の決まり（子の弾・子の弾ではない弾） */
export const shotDef = (sp) => SHOTS[sp] ?? SHOT_EXTRA[sp] ?? null;

/** 投げキッスの弾か（2026-12-25）：投げる音が「ちゅっ」のもの（女の子・口づけの像）。見せなめの舌の音・ハートは、ちがう */
const BLOWN_THROW = new Set(['kittenBlowKiss', 'statueKiss']);
export const isBlownKiss = (D) => D?.kind === 'kiss' && BLOWN_THROW.has(D.se?.throw);

/** リアルタイムの遠距離攻撃をする子（投げキッスのバニーも） */
export const SHOOTERS = new Set([...Object.keys(SHOTS), 'kissBunny']);
/** 投げキッスのバニーの育ち方（battle/girls/stage3/kissBunny.js） */
/** 投げキッスのバニーの連続ヒット（2026-12-01） */
export const KISS_BUNNY_STREAK = { need: 5, act: 'lipsRain', label: '唇の雨' };
/** その子の連続ヒットの決まり（無ければ null） */
export const streakOf = (speciesId) => SHOTS[speciesId]?.streak ?? (speciesId === 'kissBunny' ? KISS_BUNNY_STREAK : null);
export const KISS_BUNNY_GROW = { grow: 'size', growText: '唇が大きくなる（画面のキスマークが大きく、多い）' };
export const growOf = (speciesId) => SHOTS[speciesId] ?? (speciesId === 'kissBunny' ? KISS_BUNNY_GROW : null);
export const isShooter = (speciesId) => SHOOTERS.has(speciesId);
