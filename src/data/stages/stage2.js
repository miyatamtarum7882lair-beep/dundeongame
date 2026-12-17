// File: src/data/stages/stage2.js
// ステージ 2 の 10 人（docs/stage2/design.md）の技の演出台本。書式は data/skillStages.js の先頭
//   床の予告（setup）の技は、名前だけ（演出は combatSignature.js）
import { touch, bind, single, finisher, choice } from '../stageTemplates.js';

const t = (texts, color, impact = 14) => touch({ shapes: ['heart'], impact, extra: [{ at: 'hit', id: 'callout', texts, color, size: 17, ox: 40, oy: -30 }] });
const fin = (hits, dur, intro, outro, wash, shapes = ['heart', 'star']) => finisher({ hits, dur, intro, outro, shapes, style: 'heart',
  extra: [{ at: 'start', id: 'wash', color: wash, alpha: 0.4, mode: 'full', life: dur - 0.2, inSec: 0.3 }] });

const NEKO = '#ffcc33';
const SOLE = '#9966ff';
const BUNNY = '#ff3355';
const TRN = '#ff5577';
const BO = '#ff88aa';
const HO = '#7755ff';
const HTH = '#ff9933';
const IDOL = '#33ccff';
const TB = '#cc6688';
const HIME = '#ffd36b';

export const STAGE2_STAGES = {
  // ---- どの子も：暴発のあとの、出しきりの誘い（combatRelease.js。選択肢だけ） ----
  releaseAsk: { name: '出しきりの誘い' },
  companionLure: { name: '……いまは、わたしを見て' },
  fallenRite: { name: '献上の儀式' },
  keptAsk: { name: '本当は、あなたの勝ちなのに' },   // 2026-12-05（combatTease.js）
  sellAsk: { name: '話せば、楽にしてあげる' },
  pledgeAsk: { name: '二度と倒せなくなる約束' },   // 2026-12-05（combatTease.js）
  surrenderAsk: { name: '見逃して……？' },   // 降参のふり（2026-12-07。combatHunt.js）
  hungryAsk: { name: 'ほんの少しだけ……' },
  pactAsk: { name: '好きになっちゃった' }, pactOrder: { name: '契約の命令' },   // 誓いの契約（2026-12-12。combatRefTricks.js）
  lockAsk: { name: '開けてほしい？' }, lockTribute: { name: '貢ぎ物' },   // おあずけの鍵（2026-12-12）   // お腹を空かせた子（2026-12-07）
  milkAsk: { name: 'ママのミルク' },
  allyCareAsk: { name: 'ご奉仕のお世話' },   // エロ味方（2026-12-10）
  allyBustAsk: { name: 'おっぱいの誘惑' },
  allyMassageAsk: { name: '黒チャイナのマッサージ' },
  allyHomeAsk: { name: 'もう、帰りましょう？' },
  allyLoungeAsk: { name: 'ここで、ひと休み♡' },   // セーフティルームのエロ味方（2026-12-14）
  allyTeaAsk: { name: 'メイドのお茶会' },   // エロ味方の技（2026-12-11）
  allyDareAsk: { name: 'ギャルのゲーム' },
  allySparAsk: { name: 'おねえさんの稽古' },
  allyReleaseAsk: { name: 'こっそり出しちゃお' },
  allyLoveAsk: { name: '恋人ごっこ' },   // 恋人ねこちゃん（2026-12-12）
  allyDateAsk: { name: 'ねこちゃんのデート' },
  chargeAsk: { name: '溜めの最中のささやき' },   // 2026-12-08（combatHeroFinisher.js）   // 2026-12-08（combatMilk.js）
  dealAsk: { name: '寸止め中の、おねだり' },   // 堕ちた仲間の献上を見せつけられる（2026-12-05）   // 仲間が捕まった瞬間の誘い（2026-12-03）
  // ---- ねこみみメイド ----
  nekoPunch: { name: 'ねこパンチ', ...t(['にゃっ♡', 'えいっ、にゃ♡', 'ねこぱーんち♡', 'すきありにゃ♡'], NEKO) },
  nekoRub: { name: 'すりすり', ...bind({ text: 'ごしゅじん、あったかいにゃ〜♡', shapes: ['heart'] }) },
  nekoSnatch: { name: 'つまみ食い', ...single({ pre: 'いただきにゃ〜す♡', text: '何かを、すっと抜き取られた……', shapes: ['heart', 'star'] }) },
  nekoLick: { name: 'ざらざら舌', ...single({ pre: 'なめなめしてあげるにゃ', text: 'ざらっとした舌が、這う……', shapes: ['heart'] }) },
  nekoAll: { name: 'ぜんぶもらうにゃ', ...fin(12, 3.8, 'ごしゅじんの、ぜーんぶ♡', 'ごちそうさまにゃ♡', '#3a2a10') },
  nekoAsk: { name: 'なでてくれたら、返すにゃ？', ...choice({ intro: 'なでてくれたら、返してあげるにゃ？', give: '手が、ふわふわの耳に伸びかける……', accepted: 'にゃふ♡ ……返すなんて、言ってないにゃ', resistText: '手を引っこめた' }) },
  nekoSig: { name: 'ねこの手のいたずら' },
  nekoPounce: { name: 'とびかかり', ...single({ pre: 'にゃっ！', text: '跳びかかられて、胸元に顔をうずめられる……', shapes: ['heart'] }) },
  nekoUltFeast: { name: 'まんぷくの毛づくろい', ...fin(14, 4.0, 'ぜんぶ、なめとってあげるにゃ', 'けぷっ……まんぷくにゃ♡', '#3a2a10') },
  nekoUltCenter: { name: '盗み食い同盟の大宴会', ...fin(16, 4.4, 'みんなで、ごしゅじんを山分けにゃ♡', 'ぜーんぶ、みゃーたちのものにゃ', '#2a1a08') },

  // ---- あしうら小悪魔 ----
  soleTap: { name: 'つんつん', ...t(['えいっ♡', 'つんつーん♡', 'びくってした？', 'つま先で、ちょん♡'], SOLE) },
  soleClamp: { name: '足でぎゅっ', ...bind({ text: '逃げちゃだーめ♡ 足で、ぎゅーっ', shapes: ['heart'] }) },
  soleSpillBind: { name: 'ふみふみ搾り出し', ...bind({ text: 'このまま、ぜーんぶこぼしちゃお♡', shapes: ['heart', 'dot'] }) },
  soleTrip: { name: '足払い', ...single({ pre: 'えいっ、ころん♡', text: '足を払われて、転んだ……', shapes: ['heart', 'star'] }) },
  soleShow: { name: '足裏見せ', ...single({ pre: 'ほら、見て見て♡', text: '足の裏から、目が離せない……', shapes: ['heart'] }) },
  soleNyukko: { name: 'にゅっこにゅっこ按摩', ...fin(14, 4.0, 'にゅっこ、にゅっこ……止めてほしい？ やーだ♡', 'はい、ほぐれました〜♡', '#24123a') },
  soleAsk: { name: 'もっとしてほしい？', ...choice({ intro: 'もっとしてほしいなら、寝ころんで？', give: '自分から、寝ころんでしまいそう……', accepted: 'すなお〜♡ にゅっこにゅっこ、してあげる', resistText: '首を振った' }) },
  soleSig: { name: 'あしうらスタンプ' },
  soleSalon: { name: 'あしうら按摩屋さん、開店〜♡', ...choice({ intro: 'いらっしゃいませ〜♡ おにーさん、お疲れでしょ？ ……寝ころんで？', give: 'お花の上に、寝ころんでしまいそう……', accepted: 'はーい、ご案内〜♡ コースは、あたしにおまかせね', resistText: 'お店の前を、通りすぎた' }) },
  soleCourse1: { name: '足裏つんつんコース' },
  soleCourse2: { name: 'かかとふみふみコース' },
  soleCourse3: { name: 'とろとろにゅっこにゅっこ・特別コース' },
  soleTickle: { name: '足指くすぐり', ...single({ pre: 'こちょこちょ〜♡', text: '足の指で、くすぐられる……', shapes: ['heart'] }) },
  soleUltMassage: { name: 'とろとろ足裏の極楽按摩', ...fin(16, 4.2, 'ぜーんぶ、足の裏でほぐしてあげる', 'とろっとろ〜♡', '#24123a') },
  soleUltCenter: { name: '小悪魔の足踏み大合唱', ...fin(18, 4.4, 'みんなで、にゅっこにゅっこ〜♡', 'あはっ、もう動けないね♡', '#1a0c2a') },

  // ---- セクシーバニー ----
  bunnyBow: { name: 'おじぎ', ...t(['失礼いたします♡', 'お受け取りください', 'ようこそ♡', 'ごあいさつでございます'], BUNNY) },
  bunnyEscort: { name: '胸元へご案内', ...bind({ text: 'こちらへどうぞ♡ ……お離ししませんので', shapes: ['heart'] }) },
  bunnyBeam: { name: 'セクシービーム' },
  bunnyPull: { name: 'もう少し、お近くへ' },
  bunnyZero: { name: 'ゼロ距離セクシービーム', ...fin(10, 3.6, 'ぜったいに、外しません♡', '……命中、でございます', '#3a0a18') },
  bunnyAsk: { name: '近くで、ご覧になりますか？', ...choice({ intro: '近くで、ご覧になりますか？', give: '胸元へ、吸い寄せられそう……', accepted: 'かしこまりました。……ゼロ距離で♡', resistText: '目をそらした' }) },
  bunnySig: { name: '胸元の照準' },
  bunnyShow: { name: 'ショータイム', ...choice({ intro: 'ようこそ、お客さま♡ ……お席へ、どうぞ', give: '客席に、腰を下ろしてしまいそう……', accepted: 'ご着席、ありがとうございます♡ ……最後まで、お楽しみくださいね', resistText: '客席を立った' }) },
  bunnyAct1: { name: '第一幕・ごあいさつのビーム' },
  bunnyAct2: { name: '第二幕・きらめきのレビュー' },
  bunnyAct3: { name: 'フィナーレ・ゼロ距離のアンコール' },
  bunnyWide: { name: '拡散セクシービーム' },
  bunnyUltFull: { name: '全力のセクシービーム', ...fin(14, 4.0, '本日いちばんの、おもてなしを', 'またのお越しを、お待ちしております♡', '#3a0a18') },
  bunnyUltCenter: { name: 'バニーの舞台・最終公演', ...fin(16, 4.4, 'お客さまの経験値、すべて頂戴いたします', '……満員御礼♡', '#2a0612') },

  // ---- 見習いサキュバス ----
  trnTouch: { name: 'おそるおそる', ...t(['さ、さわりますね……', 'し、失礼します……っ', 'こ、こうですか……？', 'え、えいっ……！'], TRN) },
  trnHold: { name: '手で、ぎゅっ', ...bind({ text: 'は、離しません……！', shapes: ['heart'] }) },
  trnStudy: { name: 'お勉強', ...single({ pre: 'メモしておきますね', text: '弱いところを、手帳に書きとめられた……', shapes: ['heart'] }) },
  trnShow: { name: 'はじめての見せつけ', ...single({ pre: 'み、見てください……', text: '照れながら張った胸から、目が離せない……', shapes: ['heart'] }) },
  trnFirst: { name: 'はじめての本気', ...fin(12, 3.8, 'あなたで、一人前になります♡', '……できました。わたし、一人前です', '#3a0a28') },
  trnAsk: { name: '練習台に、なってくれませんか', ...choice({ intro: '練習台に、なってくれませんか……？', give: 'うなずいてしまいそう……', accepted: 'ありがとうございます♡ ……いっぱい、練習しますね', resistText: '首を振った' }) },
  trnSig: { name: 'お勉強の成果' },
  trnLesson: { name: '実習のお願い', ...choice({ intro: 'あ、あの……実習の課題なんです。この技、練習させてもらえませんか……？', give: 'うなずいてしまいそう……', accepted: 'ありがとうございます……！ い、いきますね', resistText: '首を振った' }) },
  trnBold: { name: '大胆なおさわり', ...single({ pre: 'もう、恥ずかしくないです', text: '胸を押しつけられる……', shapes: ['heart'] }) },
  trnUltGrad: { name: '卒業試験', ...fin(14, 4.0, '先輩たちに、見てもらいます', '……合格、ですよね？♡', '#3a0a28') },
  trnUltCenter: { name: '淫夢の新星', ...fin(16, 4.4, 'あなたのおかげで、こんなに……', 'もう、見習いじゃありません♡', '#2a0620') },

  // ---- おっぱいお姉さん ----
  boPat: { name: 'よしよし', ...t(['いい子、いい子', 'よしよし♡', 'がんばったわね', 'えらいえらい♡'], BO) },
  boPillow: { name: 'おっぱい枕', ...bind({ text: 'おやすみなさい♡ ……お姉さんの胸で', shapes: ['heart'] }) },
  boLullaby: { name: '子守唄', ...single({ pre: 'ねんねんころり……', text: 'まぶたが、重くなる……', shapes: ['heart', 'star'] }) },
  boHug: { name: 'おいで？' },
  boPafu: { name: 'ぱふぱふ子守唄', ...fin(12, 4.0, 'お姉さんの胸で、ぜんぶ出しちゃいましょうね', 'はい、おねんね♡', '#3a1a2a') },
  boAsk: { name: 'ちょっと、休んでいかない？', ...choice({ intro: 'ちょっと、休んでいかない？', give: '胸に、顔をうずめたくなる……', accepted: 'いい子ね♡ ほら、おいで', resistText: '首を振った' }) },
  boSig: { name: 'ねんねの子守唄' },
  boDeep: { name: '深いねんね', ...single({ pre: 'もう、がんばらなくていいのよ？', text: '眠りに、落ちていく……', shapes: ['heart', 'star'] }) },
  boUltCradle: { name: 'ゆりかごのおっぱい', ...fin(14, 4.2, 'ずっと、ここにいていいのよ', 'おやすみなさい、ぼく♡', '#3a1a2a') },
  boUltCenter: { name: 'みんなのお姉さん', ...fin(16, 4.4, 'みんなで、甘やかしてあげる', 'もう、帰らなくていいのよ♡', '#2a1020') },

  // ---- お尻お姉さん ----
  hoBump: { name: 'ヒップアタック', ...t(['えい', 'あら、痛かった？', 'ふふ', 'どいてくださる？'], HO, 16) },
  hoSit: { name: 'お尻敷き', ...bind({ text: '動かないで。……お尻の下が、お似合いよ', shapes: ['heart'] }) },
  hoStance: { name: '構え', ...single({ pre: 'どうぞ、叩いてごらんなさい？', text: '突き出されたお尻に、手が伸びそう……', shapes: ['heart'] }) },
  hoShow: { name: '見せつけ', ...single({ pre: '見たいんでしょう？', text: 'お尻の丸みから、目が離せない……', shapes: ['heart'] }) },
  hoCounter: { name: 'お尻カウンター', ...single({ pre: '……はい、残念', text: 'お尻で受け止められて、押しつぶされる……', shapes: ['heart', 'star'], dur: 1.2 }) },
  hoPunish: { name: 'お仕置き尻圧', ...fin(12, 3.8, '手を出した罰よ', '……反省なさい', '#1a0a3a') },
  hoAsk: { name: 'さわれるなら', ...choice({ intro: 'さわってもいいわよ？ ……さわれるなら', give: '手が、勝手に伸びそう……', accepted: '手を出したのは、あなたよ', resistText: '手を引っこめた' }) },
  hoSig: { name: 'お尻のお仕置き' },
  hoSeal: { name: 'おしりでふういん♡', ...single({ pre: '……おいたする手は、ここにしまっておきましょうね？', text: '大きなお尻が覆いかぶさって、逃げ場がない……', shapes: ['heart', 'star'], dur: 1.4 }) },
  hoTease: { name: '流し目のお尻', ...single({ pre: 'ほら……', text: '肩ごしの流し目と、揺れるお尻……', shapes: ['heart'] }) },
  hoUltCrush: { name: '容赦なしの尻圧', ...fin(14, 4.0, '手加減は、もうしないわ', '……これが、大人のお仕置き', '#1a0a3a') },
  hoUltCenter: { name: '女王さまの玉座', ...fin(16, 4.4, '私の下で、ぜんぶ差し出しなさい', '……いい子ね、坊や', '#10062a') },

  // ---- お尻シーフ ----
  hthPush: { name: 'ぷりっ', ...t(['えいっ♡', 'ぷりっ♡', 'どーん♡', 'じゃまじゃま〜♡'], HTH, 16) },
  hthBlock: { name: 'お尻で通せんぼ', ...bind({ text: '通さないよ〜♡ お尻で、ふさいじゃう', shapes: ['heart'] }) },
  hthLure: { name: 'おいでおいで', ...single({ pre: 'こっち〜♡', text: '揺れるお尻を、追いかけたくなる……', shapes: ['heart'] }) },
  hthSwap: { name: '入れ替え', ...single({ pre: 'はい、交代〜♡', text: 'いつのまにか、立っている場所が入れ替わった……', shapes: ['heart', 'star'] }) },
  hthWall: { name: '壁ぎわお尻ばさみ', ...fin(12, 3.8, 'もう逃げ場、ないね♡', 'はい、袋のねずみ〜♡', '#3a1a08') },
  hthAsk: { name: '追いかけてきて？', ...choice({ intro: '追いかけてきて？ ……こっちだよ♡', give: '足が、お尻のほうへ向かう……', accepted: 'すなお〜♡ はい、行き止まり', resistText: '立ち止まった' }) },
  hthSig: { name: 'お尻で通せんぼ' },
  hthTrap: { name: '行き止まりの罠', ...single({ pre: 'ここ、気をつけてね〜？', text: 'どこかに、何かを仕掛けられた……', shapes: ['heart'] }) },
  hthUltPress: { name: '壁とお尻のサンドイッチ', ...fin(14, 4.0, '壁とうちのお尻、どっちがいい？', 'どっちも、だよね〜♡', '#3a1a08') },
  hthUltCenter: { name: '盗賊団の袋小路', ...fin(16, 4.4, 'みんなで、追いつめちゃお♡', 'ぜーんぶ、うちらのもの', '#2a1006') },
  hthHame: { name: 'おしりでハメハメ', ...fin(18, 4.8, 'はい、交代〜♡ ……おしりで、ハメハメ♡', 'ごちそうさま〜♡', '#3a1206') },

  // ---- にぎにぎアイドル ----
  idolShake: { name: '握手', ...t(['よろしくね♡', 'ぎゅっ♡', '来てくれて、ありがと♡', '手、あったかいね♡'], IDOL) },
  idolNigi: { name: 'にぎにぎ', ...bind({ text: 'ぎゅーって、してあげる♡ ……顔、見せて？', shapes: ['heart'] }) },
  idolHold: { name: '恋人つなぎ', ...single({ pre: '離さないよ？', text: '指を絡められて、離れられない……', shapes: ['heart'] }) },
  idolWhisper: { name: '耳元の囁き', ...single({ pre: '（……ねえ、顔、赤いよ？）', text: '耳元で、意地悪に囁かれる……', shapes: ['heart'] }) },
  idolFansa: { name: 'ファンサの握手会', ...fin(14, 4.0, 'その顔、もっと見せて♡', 'いい顔だったよ♡ ……また来てね', '#0a2a3a') },
  idolAsk: { name: 'もうちょっと、つないでる？', ...choice({ intro: 'もうちょっと、手つないでる？', give: '手を、握り返してしまいそう……', accepted: 'うれしい♡ ……ずーっと、離さないから', resistText: '手をほどいた' }) },
  idolSig: { name: 'ファンサの握手' },
  idolWink: { name: 'ウインク', ...single({ pre: '見てたでしょ？', text: 'ウインクに、どきっとした……', shapes: ['heart', 'star'] }) },
  idolUltLive: { name: '最前列の特別握手会', ...fin(16, 4.2, 'きみだけの、特別な握手会♡', '余裕、ぜんぶなくなっちゃったね♡', '#0a2a3a') },
  idolUltCenter: { name: 'ステージの熱狂', ...fin(16, 4.4, 'みんなが、きみを見てるよ♡', 'アンコール、まだまだあるからね', '#06202a') },

  // ---- むちももバニー ----
  tbTouch: { name: 'ももタッチ', ...t(['えいっ', 'やわらかいでしょ？', '痛くないよ〜', 'ぽふっ♡'], TB) },
  tbPillow: { name: '太もも枕', ...bind({ text: 'ここで休んでいいよ？ ……ずっと♡', shapes: ['heart'] }) },
  tbSqueeze: { name: 'むちもも挟み', ...single({ pre: 'ぎゅ〜っ', text: '太ももに挟まれて、刻まれていく……', shapes: ['heart'] }) },
  tbShow: { name: '見せもも', ...single({ pre: '見てもいいよ？', text: 'むっちりした太ももから、目が離せない……', shapes: ['heart'] }) },
  tbCarve: { name: '刻みの太ももしぼり', ...fin(12, 3.8, '忘れられないように、してあげるね', 'また、来てね♡', '#2a1020') },
  tbAsk: { name: 'おいで、やさしくするから', ...choice({ intro: 'おいで、やさしくするから', give: '太ももに、頭をあずけたくなる……', accepted: 'いい子♡ ……ゆっくり、刻んであげる', resistText: '首を振った' }) },
  tbSig: { name: 'むちもものおひざ' },
  tbSoothe: { name: 'なでなで', ...single({ pre: '大丈夫だよ〜', text: 'やさしく撫でられて、力が抜ける……', shapes: ['heart'] }) },
  tbUltForget: { name: '忘れさせない太もも', ...fin(14, 4.0, 'もう、太ももなしじゃ眠れないね', 'ずっと、覚えててね♡', '#2a1020') },
  tbUltCenter: { name: 'バニーの舞台・やさしい終演', ...fin(16, 4.4, 'みんなで、やさしくしてあげる', 'おやすみ……また来てね', '#1a0a14') },

  // ---- おひめさま ----
  himeKiss: { name: '姫の口づけ', ...t(['ちゅっ♡', '光栄に思いなさい', 'ありがたく受け取りなさいな', 'お気に召して？'], HIME) },
  himeEmbrace: { name: '離さない口づけ', ...bind({ text: 'んっ……♡ 逃がしませんわ。わたくしの唇から、離れられるとでも？', shapes: ['heart', 'lips'] }) },
  himeSplit: { name: '分身', ...single({ pre: 'わたくしは、ひとりではありませんのよ？', text: 'おひめさまが、ふたりに……', shapes: ['heart', 'star'] }) },
  himeSwap: { name: '入れ替わり', ...single({ pre: 'どれが本物か、おわかり？', text: '本物と分身が、入れ替わった……', shapes: ['heart', 'star'] }) },
  himeVacuum: { name: 'バキュームキス', ...fin(14, 4.0, 'ちゅ〜〜〜っ♡', '……ぷはっ。ごちそうさまでした', '#3a2a08', ['heart', 'lips', 'star']) },
  himeAsk: { name: 'わたくしの下僕に', ...choice({ intro: 'わたくしの下僕に、なりませんこと？', give: 'ひざまずいてしまいそう……', accepted: 'よろしくてよ♡ ……では、口づけを', resistText: '首を振った' }) },
  himeFeast: { name: '姫の大饗宴', ...fin(18, 4.6, 'みな、あなたを吸いに来ましたのよ', '……満たされましたわ♡', '#2a1a04', ['heart', 'lips', 'star']) },
  himeSig: { name: '姫の口づけ（予告）' },
  himeGrace: { name: '姫のご寵愛', ...single({ pre: '特別に、見せてさしあげますわ', text: 'つやめく唇から、目が離せない……', shapes: ['heart', 'lips'] }) },
  himeUltCenter: { name: '桃花の王宮', ...fin(18, 4.8, 'この草原は、すべてわたくしのもの', '……あなたも、ですわ♡', '#2a1a04', ['heart', 'lips', 'star']) }
};
