// File: src/data/ultimateSkills.js
// 最上位技：敵 1 体に 1 つ。上位技が「改」になり、その子のレベルが B.ultimate.minLevel 以上になると使ってくる。
// ここから skills.js（定義）・defeatSkills.js（名前）・skillStages.js（演出の台本）・balance.js（数値）へ配る。
// 演出は共通の型（ultimateStage）を、部位ごとの形と、その子の掛け声・決め台詞で変える。
import { CONDITIONS } from './conditioning.js';
import { ENEMIES } from './enemies.js';

// [敵ID, 技名, 部位, 射程, 構えの台詞, 決め台詞, 掛け声]
const LIST = [
  ['kitten', '小悪魔の永遠支配キッス', 'mouth', 1, 'ねえ、最後まで……ぜーんぶ、わたしのものにしてあげる♡', 'ざぁこ♡ もう一生、わたしのペット♡', 'ざぁこ♡'],
  ['blackRibbon', '桃源郷の吐息・終焉', 'mouth', 3, 'ふぅー……♡ 頭の中まで、桃色にしてあげる', 'もう、桃色しか見えないね♡', 'ふぅ……♡'],
  ['pinkFox', '九尾の天墜ヒッププレス', 'hip', 1, 'ほら、尻尾の数だけ……潰してあげる♡', 'きつねのお尻の下が、いちばん似合うよ♡', 'どすっ♡'],
  ['thiefGirl', 'ハートジャック・グランドフィナーレ', 'hip', 2, 'さあ、最後の大仕事……あんたの全部、いただきっ♡', 'ぜーんぶ盗んだ。もう返さないよ♡', 'いただきっ♡'],
  ['mikuGirl', 'ミクの永遠ラブソング・キッス', 'mouth', 1, 'お兄さん……ミクの全部、受け取って♡', 'ずっとずっと、ミクのものだよ♡', 'ちゅっ♡'],
  ['pleadingBunny', 'おねだり天国・極', 'mouth', 1, 'おねがい……ぜんぶ、ちょうだい……♡', 'えへへ……ぜんぶ、もらっちゃった♡', 'おねがい♡'],
  ['angelGirl', '堕天使の終末祝福', 'bust', 3, '神さまの代わりに……わたしが、あなたを堕としてあげる', 'ほら、もう天国には戻れないね♡', '祝福を♡'],
  ['blondeBunny', 'クイーンズ・ぱふぱふ・エターナル', 'bust', 1, 'いらっしゃい……もう二度と、出してあげない♡', '谷間の中で、おやすみなさい♡', 'むにゅ～♡'],
  ['blueHairGal', 'むちむちパラダイス・ロスト', 'bust', 1, 'あーしのむちむちに、溺れちゃえ♡', 'もう、むちむちなしじゃ生きられないっしょ♡', 'むちっ♡'],
  ['darkSister', '最後の審判・永劫懺悔', 'foot', 1, 'カウントは、もう要りません。……永遠に、懺悔なさい', '赦しは、来世でどうぞ♡', '懺悔なさい'],
  ['dreamLady', '永劫の子守唄・夢の檻', 'foot', 1, 'おやすみなさい……もう、起きなくていいのよ', 'ずっと、夢の中でいっしょ♡', 'ねんね♡'],
  ['kissHunter', 'ラスト・ハント・ディープキッス', 'mouth', 1, '狩りの終わりは……いちばん深いキスで', '狩り、完了♡ ごちそうさま', 'ちゅぅっ♡'],
  ['littleDevilLady', 'ロイヤル・ドミネーション', 'bust', 3, 'ひざまずきなさい。……これが、本物の誘惑よ', 'あなたは、わたくしの所有物♡', 'ひざまずいて♡'],
  ['pamperingLady', '甘やかし地獄の膝下天国', 'foot', 1, 'もう頑張らなくていいの……一生、甘やかしてあげる', 'ずーっと、ここにいなさい♡', 'いいこいいこ♡'],
  ['powerBunny', 'ギガ・バニーロケット・メテオ', 'bust', 6, 'いっくよー！ 全力全開、受け止めてね♡', 'えへへ、受け止めきれなかったね♡', 'どーん♡'],
  ['silverFoxMaid', '魔力徴収・完全清算', 'foot', 2, 'お客様、本日の魔力……すべて清算させていただきます', 'お支払い、ありがとうございました♡', '徴収♡'],
  ['velvetBunny', 'ベルベット・アブソリュート', 'hip', 1, '重さで、心まで押しつぶしてあげる', 'ほら、もう立ち上がれない♡', 'ずしっ♡'],
  ['whisperDevil', '秘密の囁き・永久洗脳', 'mouth', 1, 'ぽしょぽしょ……もう、わたしの声しか聞こえないよ', 'ないしょ、ね？ ずーっと♡', 'ぽしょ♡'],
  ['demonicChinaGirl', '妖手・経験値大収穫祭', 'hand', 1, 'ふふ、収穫の時間ネ……一粒残らず、いただくヨ', 'ごちそうさまヨ♡', 'いただくヨ♡'],
  ['sakuraEnchantress', '終焉の見返り', 'hip', 4, '最後まで……わたしの後ろ姿だけを見ていなさい', '振り向いてくれるのは、もう、わたしだけよ♡', 'ふりっ♡'],
  ['tricksterDevil', 'デビルズ・エンドレストラップ', 'foot', 1, 'ずるっこの集大成、見せてあげる♡', 'ほーら、また引っかかった♡', 'ずるっ♡'],
  ['blondeMaid', 'メイド隊・完全包囲ホールド', 'bust', 1, 'ご主人様、もう逃げ道はございません', '永遠にお仕えいたします♡', '確保♡'],
  ['sweetBunny', 'ごほうび無限ループ', 'bust', 1, 'がんばったね……ごほうび、終わらないよ♡', 'ずーっと、ごほうびの中♡', 'えらいえらい♡'],
  ['yandereGirl', '永遠独占・心中ホールド', 'hip', 1, 'ねえ……もう、誰にも渡さない。ずっと、ずっと', 'これで永遠に、わたしだけのもの♡', 'すき♡'],
  ['littleDevilMaid', '小悪魔メイドの究極ご奉仕', 'mouth', 1, 'ご主人様、最後のご奉仕……とろけてくださいね♡', 'ご奉仕、完了です♡', 'ご奉仕♡'],
  ['jiangshiGirl', '永久封印キョンシーハグ', 'bust', 1, 'お札、貼っちゃった……もう永遠にぎゅーだよ', 'ずっといっしょ、カチコチ♡', 'ぎゅー♡'],
  ['silverDevil', '白銀の絶対命令おねだり', 'mouth', 1, 'ねえ……おねがい、じゃなくて、命令♡', 'ほら、言うこと聞けたね♡', 'ちょうだい♡'],
  ['expressionlessSuccubus', '無表情の完全踏破', 'foot', 1, '……抵抗、不要。すべて、いただく', '……完了。', '……ぐり'],
  ['sweetCatMaid', 'にゃんにゃん極楽ご奉仕', 'bust', 1, 'にゃ～♡ ご主人さま、ぜんぶお世話するにゃ', 'もうお世話なしじゃ無理にゃ♡', 'にゃん♡'],
  ['demonicLady', '魔眼・永劫隷属', 'bust', 4, 'わたくしの瞳を見なさい……二度と、逸らせないわ', 'ふふ、永遠にわたくしの僕♡', '見つめて♡'],
  ['mischievousDevil', '完全攻略・レベル根こそぎドレイン', 'hand', 1, 'ぜんぶ知ってるよ、弱いところ……根こそぎもらうね♡', 'レベル、すっからかん♡', 'ほらほら♡'],
  ['shyIdol', 'ファイナル・センターステージ', 'bust', 5, '……最後の曲、あなただけのために歌うね', 'アンコール、ずっと続けるね♡', '見てて♡'],
  ['corruptionLady', '破滅の堕落ヒッププレス・極', 'hip', 1, 'いっしょに、どこまでも堕ちましょう♡', 'もう這い上がれないわね♡', '堕ちて♡'],
  ['pinkSuccubus', '魔力吸精・永久機関', 'bust', 1, 'あなたの魔力、永遠にわたしの糧にしてあげる', '吸っても吸っても、まだ出るね♡', 'じゅるっ♡'],
  ['curvyLittleDevil', '絶対視線ヒップ・エクリプス', 'hip', 1, 'ほら、目を離したら……ぜんぶ見逃しちゃうよ♡', '最後まで見てたね、えらい♡', '見て見て♡'],
  ['bluePrincess', '王女の絶対徴収令', 'bust', 1, '王女の命令です。あなたのすべてを献上なさい', '献上、ご苦労さま♡', '献上なさい'],
  ['blackSister', '絶対重圧・神罰の聖座', 'hip', 1, '神に代わって、その罪……重みで裁きます', '裁きは、下されました', 'ずしん'],
  ['silverBunny', '白銀の完全収奪・極', 'bust', 1, '背中も前も、ぜんぶもらうね♡', '白銀に、染まっちゃったね♡', 'ぎゅっ♡'],
  ['assertiveMaid', '桃色エスコート・永遠の寝室', 'bust', 1, 'さあ、参りましょう。……二度と出られないお部屋へ', 'ようこそ、永遠のお部屋へ♡', 'こちらへ♡'],
  ['amaamaOtete', '大海賊の全財産略奪', 'hand', 1, '旦那のお宝、最後の一枚まで……ぜーんぶ、あたしの指でいただくね♡', '略奪完了♡ もう何も残ってないね', 'いただき♡'],
  ['muniMuni', '永遠の甘やかしご奉仕', 'bust', 1, 'ご主人様……これからはずっと、わたくしの胸の中でお過ごしくださいませ', 'おやすみなさいませ、永遠に……♡', 'むにっ♡'],
  ['cosplayer', '極濃煮詰め・わる～い子の全身しぼり', 'mouth', 1, 'イライラも経験値も、ぐつぐつ煮詰めて……どろっどろの極濃にしてから、ぜーんぶ吸ってあげる♡', 'はい、極濃いただきました♡ ……もう、あたしに煮詰められないとダメだね', 'ぐつぐつ♡'],
  ['chapatsuJD', '女子大生の極上テクニック', 'bust', 1, 'あたしの本気のテク……覚悟してね？♡', 'ほら、上手だったでしょ？♡', 'むにゅ♡'],
  ['majo', '大魔女の千年の味見', 'mouth', 1, '坊やの魔力、骨の髄まで……千年かけて味わってあげる♡', 'ごちそうさま……永遠に、わたしの常備食よ♡', 'れろ♡'],
  ['odoriko', '終わらない夜の舞', 'hip', 1, 'この踊りが終わるとき……あなたはもう、立てません♡', 'お粗末さまでした……永遠に、わたしの観客です♡', 'しゃらん♡'],
  ['teisatu', '終身刑・取り調べ室', 'bust', 1, '判決を言い渡します。……終身、わたしの取り調べ室で過ごすこと♡', '収監完了です♡', '確保♡'],
  ['tia', 'ずっ友ぱふぱふ・無限', 'bust', 1, 'もう、ずーっと離さないよ？ 一生くっついてよ～ね♡', 'ずっ友確定～♡', 'ぎゅっ♡'],
  ['yellowHip', '永遠のもちもち尻枕', 'hip', 1, 'これからは、ずっと……わたしのおしりの下で、暮らしてくださいね♡', 'おやすみなさい……おしりの下で、永遠に♡', 'どすっ♡'],
  ['silverBob', '真祖の夜宴・永遠の眷属', 'bust', 1, 'あなた様……今夜から、わたしの眷属になっていただきます', 'これで、永遠にわたしのものです……♡', 'こくん♡'],
  ['whipDemoness', '千夜の寸止め調教', 'hand', 1, '千夜かけて焦らしてあげる。……一度も、イかせないで', 'ほら、やっと許してあげる……♡ 一生分、出しなさい', 'ぴしっ♡'],
  ['fangTwintail', 'パンクロック・ぜんぶ搾りライブ', 'hand', 1, 'おにぃ、ラストライブだよ♡ ぜーんぶ搾って、アンコールなし～', 'あはっ、完売～♡', 'にひっ♡'],
  ['mercenary', '世紀の大盗賊・根こそぎ強奪', 'bust', 1, 'お兄さんの全部……経験値も、ポイントも、根こそぎいただくよ♡', '強奪完了♡ もう何も残ってないね', 'いただき♡'],
  ['backlessBeauty', '振り向かない黄金の後ろ姿', 'hip', 1, '……最後まで、わたしの後ろ姿だけ、見てて', '……ずっと、見てていいよ', 'むにっ♡'],
  ['succubusNun', '堕天の大聖堂・永劫の黒ミサ', 'bust', 1, '大聖堂の鐘が鳴ります……あなたは、永遠にわたくしの信徒', '主よ……この子羊は、わたくしがいただきました♡', 'アーメン♡'],
  ['heartEyeDevil', '無限谷間・おっぱい天国', 'bust', 1, 'おっぱい天国へようこそ♡ ……もう、二度と出られないよ？', 'ずっと、おっぱいの中にいようね♡', 'たぷんっ♡'],
  ['nurse', '終わらない集中治療室', 'bust', 1, '治して、吸って、また治して……永遠の入院です♡', '退院は、ありません♡', '採取♡'],
  ['latexGal', 'エナメル尻の永久座布団', 'hip', 1, 'あんた、今日からうちの座布団ね。……一生', 'すわり心地、さいこ～', 'ぎゅむっ♡'],
  ['bedroomDevil', '一人前サキュバスの卒業吸精', 'bust', 1, 'おにいさんのおかげで、一人前になれました……だから、ぜんぶください♡', '卒業、です……♡ ずっと、わたしの練習台でいてくださいね', 'えいっ♡'],
  ['roseMaid', '永遠の薔薇園・終身ご奉仕', 'bust', 1, 'ご主人様……これからは、永遠に薔薇園でお過ごしくださいませ', 'ずっと、わたくしがお世話いたします……♡', 'むにゅ♡'],
  // 堕ちた冒険者（第4弾）
  ['angelSister', '共に堕ちる祈り・片翼の楽園', 'bust', 1, '勇者さま……もう、こわくありません。一緒に、堕ちましょう', 'これで、ずっと一緒です……♡', '主よ……♡'],
  ['indigoIdol', 'ワンマンライブ・永遠のアンコール', 'foot', 1, '勇者さんだけのワンマンライブ、開演です♡ ……終わらないよ？', 'アンコール、アンコール……♡ ずっと最前列ね', 'むにっ♡'],
  ['pinkCat', '狩りの夜・獲物はあなた', 'bust', 1, 'にゃ……♡ 今夜の獲物は、勇者さまに決めた', 'ごちそうさま……♡ ずっと、あたしのごはんね', 'むぎゅっ♡'],
  // 強敵・第5弾
  ['lilacNeko', '永遠のおひるね・ねこ胸まくら', 'bust', 1, 'ふあぁ……キミ、ずぅっと、ボクの胸で寝てていいよ', 'おやすみ……もう、起きなくていいからねぇ♡', 'ふにゃ♡'],
  ['cautionHood', '全域封鎖・危険信号プレス', 'bust', 1, '全域、立入禁止。……おにーさんの逃げ道、ぜんぶ封鎖', 'はい、永久確保♡', 'むぎゅっ♡'],
  ['wetSilverLady', '深海の谷間・溺愛', 'bust', 2, '坊や、息を止めて。……二度と浮かんでこられないくらい、深くまで', 'ふふ……もう、わたくしの中から出られないわね', 'ぬるっ♡'],
  ['jitoTwintail', 'お姉ちゃんの絶対監視・じと踏み', 'foot', 1, '……ミクより、わたしを見て。ずっと', '……じと。もう、へんたいさんは、わたしのもの', 'ふみっ'],
  ['tongueBunny', '投げキッス千本・べろちゅー天国', 'mouth', 4, 'ザコくん、投げキッス千本、ぜーんぶ受け止めて♡', 'ザコくん、もうあたしのベロなしじゃ生きてけないね♡', 'ちゅっ♡'],
  ['hornedEmpress', '女帝の玉座・永久の足置き台', 'foot', 3, '跪け。……そして、永遠に妾の足を支えよ', '良い。……おまえは、生涯、妾の足置き台じゃ', '跪け'],
  ['fangPuppy', 'わんこの群れ・全力甘噛み', 'mouth', 3, 'センパイ、群れのみんなで……ぜんぶ、いただくっす！', 'センパイは、うちらの群れのごはんっす♡', 'かぷっ♡'],
  ['heartHandBunny', 'ラブハート・エターナル', 'bust', 3, 'お兄さん、ハートの中に、ずっといてね♡', 'もう、ハートの外の世界は、いらないよね♡', 'ハート♡'],
  ['crimsonDemonMaid', '悪魔メイドの永遠のご奉仕', 'mouth', 2, 'ご主人さま、最後のフルコースでございます……一生分の', 'ごちそうさまでした。……一生、お仕えいたします♡', 'れろぉ♡'],
  ['ribbonMaid', '紅いリボンの贈りもの・永遠結び', 'bust', 2, '旦那さま、ほどけないリボンで、結んで差し上げますね', '蝶結び、完成です♡ ……ずっと、わたしのもの', 'きゅっ♡'],
  ['crimsonTwintail', '紅月の晩餐・永夜', 'mouth', 3, 'おバカさん、今宵は明けない夜。……口と胸で、骨の髄まで', 'ごきげんよう。……もう、紅い夜から出られませんわ', 'はぁ……♡'],
  ['furWolf', 'こわくないよ・満月の搾り取り', 'hand', 2, 'こわくないよー♡ ……レベル、ぜーんぶ、出しちゃおうね', 'えらかったねぇ♡ ……もう、なんにも残ってないね', 'よしよし♡'],
  ['beretDevil', '小悪魔の最終いたずら', 'mouth', 3, 'おにーさん、さいごの、さいごのいたずら……♡', 'ひっかかった～♡ もう、ずっとあたしのおもちゃ', 'ぺろっ♡'],
  ['momoImp', '桃色インプの楽園・うずまり', 'bust', 1, 'キミ、ちっちゃくてかわいい～……ぜんぶ、胸の中にしまっちゃうね', 'ぽわぁ……♡ もう、出てこなくていいよ～', 'ぽよん♡'],
  ['smirkSuccubus', '完全ざこ認定・背後支配', 'bust', 3, 'ねえざこさん、うしろから、ぜーんぶ奪ってあげる♡', 'はい、一生ざこさん♡ にやにや', 'むにゅ♡'],
  ['shushCat', 'しーっ……の夜・ないしょの全部', 'mouth', 3, '……しー。声を出さないで。ぜんぶ、ないしょでもらうから', '……今夜のことは、永遠に、ないしょ', 'しー……♡'],
  ['whisperTwins', '双子のステレオ・永遠の囁き', 'mouth', 1, '（ささめ）おにーさん、右から……（ひそか）……左から、ずっと', '（ささめ）もう、わたしたちの声しか（ひそか）……聞こえないね♡', 'ぽしょ♡'],
  // 強敵・第6弾
  ['shackleAne', '鎖の双子・永遠の鎖', 'bust', 1, 'りーど、反対側持って。……きみ、もう二度と鎖の外には出られないよ', 'つながれたまま、ずーっと二人のもの♡', 'じゃらっ♡'],
  ['leashImo', '終わらないおさんぽ', 'mouth', 3, 'おにーさん、リード短くしたよ！ ……おさんぽ、一生続けよ？', 'もう首輪、はずさないからね～♡', 'わんっ♡'],
  ['peachHorn', '写し身の双子・ふたつでひとつ', 'bust', 1, 'すみれ、ハート合わせよ。……あなたも、わたしたちの間で、ひとつになって', '二人分、ぜーんぶもらったよ♡', 'ぎゅっ♡'],
  ['violetHorn', 'すみれ色の永い眠り', 'hand', 1, '……もも、今日はわたしがとどめ。……あなた、すみれ色に染まって', '……ずっと、ここで、眠ってて', '……ふふ'],
  ['tasteAo', '……ぜんぶ、あじみ', 'mouth', 1, '……しるし、ぜんぶ。……きみのあじ、ぜんぶ', '……おいしかった。……また', '……ぺろ'],
  ['tasteKii', '美食の双子・永遠のおかわり', 'mouth', 1, 'お姉ちゃんの印、ぜーんぶ使って……いっただっきまーす♡', 'おかわり、何回でもしていいよね♡', 'もぐっ♡'],
  ['streamerGal', '24時間耐久・公開搾り配信', 'bust', 3, 'はーい、本日は 24 時間耐久配信！ ゲストくん、最後まで出し続けてね♡', 'バズり確定～♡ 一生アーカイブに残るよ', '神回♡'],
  ['kunoichi', 'くノ一秘伝・桃色百連吸精', 'mouth', 3, '秘伝の中の秘伝……見た人は、もう二度と里の外には出られないの♡', '任務完了♡ ……あなたは、ずっと里のもの', 'にんっ♡'],
  ['casinoBunny', '破産確定・オールインの座布団', 'hip', 1, 'お客様、全額ベットですわ。……あなたの全部、わたくしのお尻の下に', '配当は、あなたの一生。……ごちそうさま', 'ずしっ♡'],
  ['whimCat', 'ねこの胸の中・永住権', 'bust', 1, 'にゃは♡ 武器も、帰り道も、ぜーんぶもらった。……あとは、きみだけ', 'あたしの胸が、きみのおうちね♡', 'むにゅっ♡'],
  ['secretaryBunny', '無期限残業・終身契約', 'bust', 1, 'あなた様との契約、更新いたしました。……期限は、ございません', '本日も、明日も、予定は敗北です', '承知しました'],
  ['maskDJ', 'エンドレス・ドロップ', 'bust', 2, '……マスク、外す。……朝まで、終わらない', '……♪ フロアは、きみひとり', '……ドロップ♡'],
  ['bunChina', '全身極楽・百八の点穴', 'bust', 1, '百八のツボ、ぜんぶいっぺんに押すネ……二度と、起き上がれないヨ♡', 'お兄サン、もう全身、ワタシのツボネ', 'ハイヤッ♡'],
  ['foxMiko', '千年の神隠し', 'hip', 1, '晴れておるのに雨が降る……おぬしは今日から、千年わらわの婿じゃ', 'もう帰り道は、どこにも無いぞえ', 'こん♡'],
  ['clingyDevil', '一生ぴったり・離れない谷間', 'bust', 1, 'ずーっと、ずーっと、ぴったり……一生、わたしの胸の中だよ♡', 'もう、わたしなしじゃ息もできないね♡', 'ぴったり♡'],
  ['poleBunny', '永遠のラストダンス', 'hip', 1, '最後のダンスは、あなたの上で。……一生、目をそらさないで', 'お代は、あなたの一生分', 'くるっ♡'],
  ['sheerFairy', '妖精の国・帰れないゆりかご', 'hip', 3, 'ふわぁ……妖精の国へ、ようこそ。……もう、地面には帰れないよ', 'ずっと、ふわふわ……♡', 'ふわぁ♡'],
  ['fallenTutor', '永久補習・卒業なし', 'hip', 1, 'あなたは今日から、永久に居残りです。……卒業は、ありません', 'はい、よくできました。……明日も、明後日も', 'ずしっ♡'],
  ['maskedNun', '終わらない懺悔', 'hip', 1, 'あなたの罪、すべて数えました。……一生かけて、償いなさい', '主よ……この子羊は、永遠にわたくしのもの', 'ずしっ'],
  ['barBunny', '一生分のツケ', 'hip', 1, '閉店よ。……あなたのツケ、一生かけて払ってもらうわ', 'まいど。……一生、カウンターの下ね', 'ずしっ♡'],
  ['nappingMaid', '永遠の添い寝', 'hip', 1, 'おやすみなさいませ、ご主人様。……もう、お目覚めになることはございません', 'ずっと、わたくしの下で、お眠りくださいませ', 'ねんね♡'],
  ['headMaid', 'メイド総出・終身おもてなし', 'hip', 1, '皆さん、総員でおもてなしを。……お客様は、一生お帰りになりません', 'またのお越しを。……いえ、もうお帰りにはなれませんね', 'お座りなさい']
];

// 部位ごとの見せ方
const LOOK = {
  mouth: { fx: 'kiss', motion: 'skill_blowKiss', shapes: ['lips', 'heart', 'heartLine'] },
  bust: { fx: 'embrace', motion: 'skill_sexyPose', shapes: ['heart', 'bubble', 'heartLine'] },
  hip: { fx: 'hit', motion: 'skill_sexyPose', shapes: ['heart', 'petal', 'heartLine'] },
  foot: { fx: 'stomp', motion: 'skill_sexyPose', shapes: ['heart', 'ribbon', 'heartLine'] },
  hand: { fx: 'kiss', motion: 'skill_sexyPose', shapes: ['heart', 'star', 'heartLine'] }
};

// その子ならではの、最上位技の追加の性質
const ULT_EXTRA = {
  // 濃くする専門：一気に煮詰めてから吸う（MP がいくつでも）
  cosplayer: { densify: 6, densityBurst: { flat: 80, pct: 0.6, fretMul: 1.6 } },
  // 焦らしの名人：MP に関係なく、よく濃くする
  whipDemoness: { densify: 4 },
  // 盗賊：最上位技で、雪辱ポイントをごっそり盗む
  mercenary: { steal: 6 },
  // 看護師：吸う前に、たっぷり回復させる
  nurse: { mpHeal: 0.4 }
};

const condOf = (raceId) => Object.keys(CONDITIONS).find((id) => CONDITIONS[id].source === raceId) ?? null;

export const ULTIMATES = LIST.map(([raceId, name, attr, range, windup, finish, cry]) => ({
  raceId, id: `ult_${raceId}`, name, attr, range, windup, finish, cry
}));
export const ULTIMATE_BY_RACE = Object.fromEntries(ULTIMATES.map((u) => [u.raceId, u]));
// 技を借りている子（堕ちた冒険者。enemies.js の kitFrom）は、最上位技も借りる
for (const e of ENEMIES) if (e.kitFrom && !ULTIMATE_BY_RACE[e.id] && ULTIMATE_BY_RACE[e.kitFrom]) ULTIMATE_BY_RACE[e.id] = ULTIMATE_BY_RACE[e.kitFrom];
export const ULTIMATE_IDS = new Set(ULTIMATES.map((u) => u.id));

// skills.js へ
export const ULTIMATE_SKILL_DEFS = Object.fromEntries(ULTIMATES.map((u) => {
  const cond = condOf(u.raceId);
  return [u.id, {
    category: 'special', attr: u.attr, fx: LOOK[u.attr].fx, se: 'ultimateBoom', motion: LOOK[u.attr].motion,
    windupSe: 'ultimateCharge', ultimate: true, ...(cond ? { cond: { id: cond, gain: 4 } } : {}), ...(ULT_EXTRA[u.raceId] ?? {})
  }];
}));

// defeatSkills.js へ（技の名前）
export const ULTIMATE_SKILL_NAMES = Object.fromEntries(ULTIMATES.map((u) => [u.id, { name: u.name, kind: 'special', attr: u.attr }]));

// balance.js の skills へ（数値）
export const ULTIMATE_SKILL_NUMS = Object.fromEntries(ULTIMATES.map((u) => [u.id, {
  mpRate: 1.1, expRate: 0.55, range: u.range, windup: true, evade: 0.01, allyCharm: 60
}]));

// 演出の台本（skillStages.js へ）：暗転 → 魔法陣 → 吸い上げ 16 連 → 決め
function ultimateStage(u) {
  const sh = LOOK[u.attr].shapes;
  const hitFx = {
    mouth: [{ at: 'hit', id: 'kissMark', every: 3 }, { at: 'hit', id: 'kissStream', every: 2 }],
    bust: [{ at: 'hit', id: 'ring', every: 3, r: 70, color: '$main' }, { at: 'hit', id: 'hearts', every: 2, count: 4, size: 0.7 }],
    hip: [{ at: 'hit', id: 'impact', every: 3, size: 48 }, { at: 'hit', id: 'shake', every: 3, power: 0.6 }],
    foot: [{ at: 'hit', id: 'impact', every: 4, size: 40 }, { at: 'hit', id: 'ring', every: 2, r: 56, color: '$glow' }],
    hand: [{ at: 'hit', id: 'sparks', every: 2, color: '$glow', count: 8 }, { at: 'hit', id: 'hearts', every: 3, count: 3, size: 0.6 }]
  }[u.attr];
  return {
    name: u.name,
    banner: true,
    flashSec: 0.6,
    durationSec: 6.6,
    hits: { count: 16, startSec: 1.1, endSec: 5.6 },
    perHit: { mp: 1 / 16, exp: 1 / 16 },
    hitNumbers: false,
    se: [
      { at: 'start', id: 'ultimateBoom' },
      { at: 'hit', id: 'temptSuck', gain: 0.5, gainEnd: 1.1 },
      { at: 'end', id: 'climaxPulse', gain: 1.2 }
    ],
    windup: [
      { at: 'start', id: 'wash', color: '#12000c', alpha: 0.35, mode: 'full', life: 1.4, inSec: 0.2 },
      { at: 'start', id: 'glyph', anchor: 'enemyFeet', style: 'heart', mark: 'heart', color: '$main', sub: '#ffd36b', r: 74, life: 1.6, spin: 3 },
      { at: 'start', id: 'swirl', anchor: 'enemy', shapes: ['star', ...sh], colors: ['#ffd36b', '$main', '$glow'], count: 26, r0: 130, r1: 10, turns: 2, life: 1.2, size: [5, 10], glow: true },
      { at: 'start', id: 'callout', anchor: 'enemyHead', oy: -50, text: '最上位技の気配……', color: '#ffd36b', size: 22, life: 1.4 }
    ],
    fx: [
      { at: 'start', id: 'flash', color: '#ffffff', alpha: 0.6 },
      { at: 'start', id: 'wash', color: '#1a000f', alpha: 0.45, mode: 'full', life: 6.6, inSec: 0.3 },
      { at: 'start', id: 'wash', color: '$main', alpha: 0.22, mode: 'edge', life: 6.6, inSec: 0.6 },
      { at: 'start', id: 'glyph', anchor: 'heroFeet', style: 'heart', mark: 'heart', color: '$main', sub: '#ffd36b', r: 150, life: 6.6, spin: 3 },
      { at: 'start', id: 'glyph', anchor: 'enemyFeet', style: 'heart', color: '#ffd36b', sub: '$main', r: 90, life: 6.4, spin: -2 },
      { at: 'start', id: 'speedLines', color: '#ffd36b', count: 80, alpha: 0.6, life: 0.9 },
      { at: 'start', id: 'shake', power: 1.4 },
      { at: 'start', id: 'callout', anchor: 'enemyHead', oy: -40, text: u.windup, color: '$main', size: 22, life: 2.4 },
      { at: 'hit', id: 'drainStream', count: 5 },
      { at: 'hit', id: 'flow', from: 'heroHead', to: 'enemyHead', shapes: sh, colors: ['$main', '#ffd36b', '$glow'], count: 8, life: 0.55, spanSec: 0.3, arc: 40, size: [5, 10], glow: true },
      { at: 'hit', id: 'burst', anchor: 'hero', every: 2, shapes: sh, colors: ['$main', '$glow', '#ffd36b'], count: 10, speed: [80, 220], size: [6, 11], life: 0.8, glow: true },
      ...hitFx,
      { at: 'hit', id: 'speedLines', every: 5, color: '$main', count: 40, alpha: 0.45 },
      { at: 'hit', id: 'callout', every: 4, text: u.cry, color: '$main', size: 34, oy: -40 },
      { at: 'end', id: 'flash', color: '#ffd36b', alpha: 0.55 },
      { at: 'end', id: 'shake', power: 1.8 },
      { at: 'end', id: 'burst', anchor: 'hero', shapes: ['star', ...sh], colors: ['#ffd36b', '$main', '$glow', '#ffffff'], count: 70, speed: [180, 460], size: [8, 16], life: 1.4, glow: true },
      { at: 'end', id: 'ring', r: 140, color: '#ffd36b' },
      { at: 'end', id: 'callout', text: u.finish, color: '$main', size: 40, wobble: 0.1, life: 2.0 }
    ]
  };
}
export const ULTIMATE_STAGES = Object.fromEntries(ULTIMATES.map((u) => [u.id, ultimateStage(u)]));
