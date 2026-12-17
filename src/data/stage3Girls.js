// File: src/data/stage3Girls.js
// ステージ 3（淫魔の繁華街）の 15 人（2026-11-27。docs/stage3/design.md）の、技の表。
//   この表から、技の定義（skills.js）・技の数値（balance.js の skills）・技の名前と演出（stages/stage3.js）・技の台詞（dialogue/stage3.js）を作る。
//   しくみの数値は STAGE3_GIRL_CFG（balance.js の girls）。しくみは battle/girls/stage3/<子のID>.js
//
// 表の書き方：[技の ID, 名前, 部位, 型, 台詞（使うとき）, 中身の一文]
//   型：atk 通常攻撃 / bind 拘束技 / single 一撃の技 / pose 見せる技（離れていても） / big 得意技（その子のシーン） /
//       ask 誘い / sig 看板の攻め（床の予告） / alt ウェブで覚える技 / ult ウェブの必殺技 / center ウェブの中央の技

// ステージ 3 の子の攻めの強さ（ステージ 2 の 1.5 より、少し強い）。自動プレイ（Lv5000）で合わせる
export const STAGE3_POWER = 1.7;
const P = (x) => Math.round(x * STAGE3_POWER * 1000) / 1000;

// 子ごとの表。sig：看板の攻めの名前。color：技の演出の色
export const STAGE3_TABLE = {
  witchSuccubus: {
    color: '#c070ff', sig: '媚薬の魔法陣',
    skills: [
      ['wchHug', '谷間でぎゅっ', 'bust', 'atk', ['ほぉら', 'こぼれちゃう？', 'ぎゅっ……ほら、搾れた', '谷間、あったかいでしょ？']],
      ['wchBind', '胸の中の魔法陣', 'bust', 'bind', '逃がさない♡'],
      ['wchSpillBind', '谷間の搾り瓶', 'bust', 'bind', '一滴残らず、こぼしなさい♡'],   // こぼれ拘束（2026-11-29）
      ['wchLick', '舌の呪文', 'mouth', 'single', ['れろぉ……♡', 'ほら、桃色になった♡'], '垂れた唾液で、雫が桃色に光る……'],
      ['wchRoad', '媚薬の通り道', 'mouth', 'pose', ['こっちしか、通れないわよ', 'ほら、通るなら踏みなさい']],
      ['wchBig', '媚薬漬けの谷間', 'bust', 'big', ['自分の経験値で、溶けちゃいなさい♡', '谷間の中で、ぜんぶとろけて♡']],
      ['wchAsk', '拾ってあげよっか？', 'mouth', 'ask', '拾ってあげよっか？ ……あたしの舌で'],
      ['wchSig', '媚薬の魔法陣', 'bust', 'sig'],
      ['wchSpill', 'こぼれ搾り', 'bust', 'alt', ['ほら、こぼして', 'あらあら、またこぼれた', '拾いたい？ ……拾わせないけど'], '胸で搾られて、経験値がとろっとこぼれる……'],
      ['wchUlt', '媚薬の大釜', 'bust', 'ult', ['ぜんぶ、煮詰めてあげる', 'ぼうやの味、ぐつぐつ煮詰めてあげる']],
      ['wchCenter', '淫夢の玉座・媚薬の宴', 'bust', 'center', 'もう、媚薬なしじゃ生きられないわね']
    ]
  },
  kissBunny: {
    color: '#ff4f7a', sig: '唇の弾幕',
    skills: [
      ['kbPeck', 'ほっぺにちゅっ', 'mouth', 'atk', ['ちゅっ♡', 'あ、当たっちゃった？', 'ほっぺ、いただき♡', 'よけないの？ ……ちゅっ']],
      ['kbBind', '唇でふさぐ', 'mouth', 'bind', 'しゃべっちゃだーめ'],
      ['kbRain', '投げキッスの雨', 'mouth', 'pose', ['いっぱい、あげる♡', 'ほらほら、ぜんぶ受け止めて♡']],
      ['kbLick', '舌なめずり', 'mouth', 'single', ['次、どこにしよっかな～', '跡、なぞっちゃお♡'], '唇の跡を、舌でなぞられる……'],
      // 2026-11-28：吸いつく投げキッス。遠くから当たると、唇が耳に吸い付き、彼女がその耳の側へ飛んでくる（耳拘束。battle/combatEarLock.js）
      ['kbLatch', '吸いつく投げキッス', 'mouth', 'single', ['逃がさない……ちゅっ♡', '耳、もーらい♡'], '飛んできた唇が、耳に吸い付いて離れない……'],
      ['kbBig', '舌を絡める深いキス', 'mouth', 'big', 'もう、よけさせない♡'],
      ['kbAsk', '目、閉じて？', 'mouth', 'ask', 'キスしてほしいなら、目、閉じて？'],
      ['kbSig', '唇の弾幕', 'mouth', 'sig'],
      ['kbWink', 'ウインクのキス', 'mouth', 'alt', ['ちゅっ、ちゅっ♡', 'ウインクつき♡ ……当たった？', 'どっちのキスが当たるかな～'], 'ウインクといっしょに、唇が飛んでくる……'],
      ['kbUlt', 'キスマークだらけ', 'mouth', 'ult', ['ぜんぶ、うちのしるし', 'ほら、もうキスの跡しかないじゃん♡']],
      ['kbCenter', 'バニーの舞台・口づけの嵐', 'mouth', 'center', 'みんなで、キスしてあげる']
    ]
  },
  hypnoSister: {
    color: '#d9b8ff', sig: '揺れるペンダント', unique: true,
    skills: [
      ['hypHug', '祈りの抱擁', 'bust', 'atk', ['こちらへ', '力を、抜いて', '大丈夫……主は、許してくださいます']],
      ['hypBind', '胸の中のお祈り', 'bust', 'bind', '静かに、して……'],
      ['hypSway', '揺れるペンダント', 'bust', 'pose', ['見て……ゆっくり、揺れていますね', 'ゆーら、ゆーら……目で、追ってしまいますね']],
      ['hypWhisper', '耳元の暗示', 'mouth', 'single', ['力を、抜いて', 'そう……いい子ですね', '何も、考えなくていいんですよ'], 'やわらかな声が、頭の中に染みこむ……'],
      // 2026-11-28：おっぱい催眠（胸をゆっくり揺らして、催眠を大きく溜める。演出は催眠：data/strikeFx.js）
      ['hypBustHypno', 'おっぱい催眠', 'bust', 'single', ['見て……わたしの胸だけを、見ていてくださいね', 'ゆっくり……ゆっくり……ほら、目が離せない'], 'ゆっくり揺れる胸から、目が離せない……'],
      ['hypBig', '清らかな搾り', 'bust', 'big', 'さあ、ぜんぶ……出してしまいましょうね'],
      ['hypAsk', 'お祈りの時間です', 'mouth', 'ask', 'お祈りの時間です。いっしょに、目を閉じましょう？'],
      ['hypSig', '揺れるペンダント', 'bust', 'sig'],
      ['hypSleep', 'まどろみの暗示', 'mouth', 'alt', ['ねむく、なってきましたね', 'まぶたが、重たいでしょう？', 'おやすみなさい……少しだけ'], 'まぶたが、重たくなっていく……'],
      ['hypUlt', '堕ちる祈り', 'bust', 'ult', ['わたしは、何もしていませんよ？', '堕ちていくのは、あなたの意思ですよ？']],
      ['hypCenter', '堕落の契り・清らかな堕落', 'bust', 'center', 'あなたは、もうわたしのもの']
    ]
  },
  twinAngel: {
    color: '#9fd0ff', sig: '甘い命令',
    skills: [
      ['twaBlow', '耳ふー', 'mouth', 'atk', ['ふーっ……♡', 'くすぐったい？', 'ふーってされるの、すき？']],
      ['twaBind', '耳元で子守唄', 'mouth', 'bind', 'ねんね、しよ？'],
      ['twaOrder', '甘い命令', 'mouth', 'single', ['止まって……？ ね、いい子だから', 'じっとして……？ おねがい'], '甘い声に、体が止まりそうになる……'],
      ['twaPraise', 'ほめほめ', 'mouth', 'pose', ['えらいね、えらいね', 'いい子、いい子♡', 'ちゃんとできて、えらいね']],
      ['twaBig', '両耳とろかし', 'mouth', 'big', 'おにいさん、もう、なにも考えなくていいよ'],
      ['twaAsk', 'いうこと、聞いてくれる？', 'mouth', 'ask', 'いうこと、聞いてくれる？'],
      ['twaSig', '甘い命令', 'mouth', 'sig'],
      ['twaHum', 'ささやきの子守唄', 'mouth', 'alt', ['ららら……♡', 'ねんねん……いい子だね♡'], 'やさしい歌声が、耳から溶けこむ……'],
      ['twaUlt', 'おやすみのささやき', 'mouth', 'ult', ['おやすみ、おにいさん♡', 'もう、なにも考えなくていいよ']],
      ['twaCenter', '小悪魔の悪だくみ・天使のささやき', 'mouth', 'center', 'ずっと、わたしの声だけ聞いててね']
    ]
  },
  twinDevil: {
    color: '#ff5c9d', sig: 'ないしょ話',
    skills: [
      ['twdBite', '耳かみ', 'mouth', 'atk', ['かぷっ♡', 'ほら、びくってした', 'あむっ♡ ……耳、やわらかーい']],
      ['twdBind', '手で耳をふさいで', 'hand', 'bind', 'こっちの耳、ないしょね'],
      ['twdSecret', 'ないしょ話', 'mouth', 'pose', ['ないしょ、ないしょ♡', 'お姉ちゃん、耳かして……くすくす']],
      ['twdTease', '意地悪な囁き', 'mouth', 'single', ['ほんとは、もっとされたいんでしょ？', 'お姉ちゃんの命令より、こっちのほうが好きでしょ？', '顔、真っ赤だよ？ ……図星だ♡'], '図星を突かれて、顔が熱くなる……'],
      ['twdBig', '両耳いじめ', 'mouth', 'big', 'お兄ちゃん、両方から、とろとろにしてあげる'],
      ['twdAsk', 'お姉ちゃんには、ないしょで', 'hand', 'ask', 'お姉ちゃんには、ないしょで……ね？'],
      ['twdSig', 'ないしょ話', 'mouth', 'sig'],
      ['twdLick', '耳舐め', 'mouth', 'alt', ['れろ……♡', 'ちゅぷ……耳の奥まで、ないしょ話', 'れろれろ……びくってした♡'], '耳の奥まで、舌が入りこむ……'],
      ['twdUlt', '悪魔のないしょ話', 'mouth', 'ult', ['もう、お姉ちゃんの命令、聞けないね', 'どっちの声が、ほんとかな～？']],
      ['twdCenter', 'メイドの誓い・悪魔のご奉仕', 'hand', 'center', 'お兄ちゃんは、あたしたちのもの']
    ]
  },
  meltBunny: {
    color: '#ffb36b', sig: '熱いお尻',
    skills: [
      ['mltRub', 'すりっ', 'hip', 'atk', ['……', 'あつい？', 'すり……ん', 'こぼれても、いいよ']],
      ['mltBind', 'お尻でとろとろ', 'hip', 'bind', '座らせて。……こぼれても、いいよ'],   // こぼれ拘束（2026-11-29）
      ['mltHeat', 'お尻の熱', 'hip', 'single', ['……あつい？', '熱いの、うつしてあげる', 'ほら……とろけてきた'], 'お尻の熱で、体の芯がとろけていく……'],
      ['mltLook', '振り返り', 'hip', 'pose', ['……見てた？', '……ふふ。見てた', '肩ごしでも、わかるよ']],
      ['mltBig', 'とろけ座り', 'hip', 'big', '動かないで。……ぜんぶ、ちょうだい'],
      ['mltAsk', 'もたれて、いいよ', 'hip', 'ask', 'もたれて、いいよ'],
      ['mltSig', '熱いお尻', 'hip', 'sig'],
      ['mltSway', 'とろけ腰', 'hip', 'alt', ['ゆっくり、ね', 'ゆら……ゆら……', 'とろけるまで、ゆらしてあげる'], '腰がゆれるたびに、とろけていく……'],
      ['mltUlt', 'とろとろ座り', 'hip', 'ult', ['もう、ぜんぶ、とろけちゃったね', '……動けないね。ふふ']],
      ['mltCenter', 'ギャルのノリ・とろける夜', 'hip', 'center', '朝まで、このまま']
    ]
  },
  bigHipBunny: {
    color: '#ff8fc0', sig: '大きなお尻の影',
    skills: [
      ['bhPush', 'お尻で押す', 'hip', 'atk', ['えいっ♡', 'ほら、下がって', 'お尻で、ぐいっ♡', 'はい、うしろうしろ～']],
      ['bhBind', '壁際のお尻座り', 'hip', 'bind', 'つかまえた♡'],
      ['bhSpillBind', 'お尻で押し出し', 'hip', 'bind', 'ぜんぶ、押し出してあげる♡'],   // こぼれ拘束
      ['bhShake', 'お尻ふりふり', 'hip', 'pose', ['見て見て～', 'ほら、ふりふり～♡', 'どう？ 大きいでしょ？']],
      ['bhDrop', '振り下ろし', 'hip', 'single', ['よいしょっ……♡', 'どすんっ♡ ……重かった？', 'ゆっくり、乗っちゃうね'], '大きなお尻が、ゆっくり落ちてくる……'],
      ['bhBig', '大きなお尻の下で', 'hip', 'big', 'ぜーんぶ、わたしの下'],
      ['bhAsk', 'さわって、いいよ？', 'hip', 'ask', 'さわって、いいよ？'],
      ['bhSig', '大きなお尻の影', 'hip', 'sig'],
      ['bhWiggle', 'お尻の波', 'hip', 'alt', ['ゆらゆら～♡', '目、離せないでしょ？', 'ほら、右……左……♡'], 'お尻の揺れから、目が離せない……'],
      ['bhUlt', 'お尻の玉座', 'hip', 'ult', ['ずっと、ここに座ってるね', 'ここが、わたしの玉座だもん♡']],
      ['bhCenter', 'バニーの舞台・お尻の大団円', 'hip', 'center', 'みんなのお尻で、つぶしてあげる']
    ]
  },
  pleadBunny: {
    color: '#c8a8ff', sig: 'おねがい',
    skills: [
      ['pldHold', '指をからめる', 'hand', 'atk', ['……', 'あったかい……', '指、からめても……いいですか？', 'はなさないで……ください']],
      ['pldBind', '指をくわえて離さない', 'mouth', 'bind', 'ん……'],
      ['pldPlead', 'おねだり', 'hand', 'pose', ['ちょっとだけ……だめ、ですか？', 'おねがい……もう少しだけ', 'あの……だめ、ですか……？']],
      ['pldStay', '「行かないで」', 'hand', 'single', ['行かないで……', 'おいていかないで……', 'まだ……おねがい、あるのに'], '泣きそうな声に、足が止まる……'],
      ['pldBig', 'さいごのおねだり', 'mouth', 'big', 'ぜんぶ、ください……'],
      ['pldAsk', 'おねがい、きいて？', 'hand', 'ask', 'あの……おねがい、きいてくれますか……？'],
      ['pldSig', 'おねがい', 'hand', 'sig'],
      ['pldSuck', '指ちゅぱ', 'mouth', 'alt', ['ちゅ……', 'ん……ちゅぱ……指、おいしいです', 'もう一本だけ……いいですか？'], '指先を、ちゅぱちゅぱと吸われる……'],
      ['pldUlt', 'もっと、おねがい', 'mouth', 'ult', ['さっきは、いいって言ってくれたのに……', 'いいって、言いましたよね……？']],
      ['pldCenter', 'ステージの熱狂・おねだりの舞台', 'mouth', 'center', 'もう、断れないですよね……？']
    ]
  },
  backBunny: {
    color: '#e6e6ff', sig: 'うしろの気配',
    skills: [
      ['bkPress', '背中にぴとっ', 'bust', 'atk', ['♡', 'うしろ、がら空き♡', 'ぴとっ♡', 'ねえ、気づいてた？']],
      ['bkBind', 'うしろから抱きしめ', 'bust', 'bind', '動かないで'],
      ['bkSpillBind', 'うしろから搾りこぼし', 'hand', 'bind', 'うしろからだと、見えないでしょ？'],   // こぼれ拘束（背後から。2026-11-29）
      ['bkSlip', 'すり抜け', 'bust', 'pose', ['こっち♡', 'こっちだよ♡', 'ばあ♡ ……うしろでした']],
      ['bkStroke', '手のしごき', 'hand', 'single', ['力、抜けてるね……♡', '手、止めてほしい？ やーだ', 'ほら、背中ごしだと、見えないでしょ'], '力の抜けたところを、手がなぞる……'],
      ['bkBig', '背中ごしのとどめ', 'hand', 'big', '最後まで、うしろから'],
      ['bkAsk', 'うしろ、向いててくれる？', 'bust', 'ask', 'うしろ、向いててくれる？'],
      ['bkSig', 'うしろの気配', 'bust', 'sig'],
      ['bkWave', '「またね」', 'hand', 'alt', ['またね～', 'じゃあね♡ ……またすぐ来るけど', 'ばいばーい'], '手を振って、するりと離れていく……'],
      ['bkUlt', '背中の甘い檻', 'bust', 'ult', ['もう、前なんて見なくていいよ', 'うしろは、ずっとわたしの場所']],
      ['bkCenter', 'バニーの舞台・うしろの舞', 'bust', 'center', 'みんな、うしろにいるよ']
    ]
  },
  loveBunny: {
    color: '#ff6fb8', sig: 'ハートのポーズ',
    skills: [
      ['lvHug', 'ぎゅー', 'bust', 'atk', ['すき♡', 'ぎゅーっ', 'だいすき♡', 'ぎゅってすると、どきどきするね']],
      ['lvBind', '谷間に引き寄せ', 'bust', 'bind', '離さない'],
      ['lvHeart', 'ハートのポーズ', 'bust', 'pose', ['見て、見て♡', 'すき、届いた？', 'はい、ハート♡ ……受け取って？']],
      ['lvGaze', '上目づかい', 'bust', 'single', ['……叩くの？', 'すきなひとを、叩くの……？', 'ねえ……こっち、見て？'], '上目づかいに、手が止まる……'],
      ['lvBig', '両想いの抱擁', 'bust', 'big', 'もう、わたしのものだね♡'],
      ['lvAsk', '手、つないでもいい？', 'bust', 'ask', '手、つないでもいい？'],
      ['lvSig', 'ハートのポーズ', 'bust', 'sig'],
      ['lvBlush', '照れ笑い', 'bust', 'alt', ['えへへ……♡', 'すきって、言っちゃった……♡', 'えへへ、顔、あつい……'], '照れた笑顔に、胸が苦しくなる……'],
      ['lvUlt', '恋人つなぎ', 'bust', 'ult', ['ずっと、いっしょだよ', '恋人つなぎ、ほどかないでね♡']],
      ['lvCenter', 'ステージの熱狂・両想いの舞台', 'bust', 'center', 'みんなに、見せてあげよっか']
    ]
  },
  pamperOnee: {
    color: '#ffd6a0', sig: 'おいで',
    skills: [
      ['pmpPat', 'よしよし', 'bust', 'atk', ['いい子ね', 'よしよし', 'えらかったわね', 'いい子、いい子♡']],
      ['pmpBind', '胸の中でおやすみ', 'bust', 'bind', '目を閉じて'],
      ['pmpSpillBind', '膝枕でとろとろ', 'foot', 'bind', 'とろとろ、こぼしちゃいましょうね'],   // こぼれ拘束
      ['pmpHeal', '抱きしめて癒やす', 'bust', 'single', ['ほら、楽になった？', '疲れが、とれたでしょう？', 'ほら、わたしの腕の中なら、大丈夫'], '抱きしめられて、我慢が戻っていく……'],
      ['pmpThigh', '太ももで挟む', 'foot', 'single', ['ここも、温かいでしょう？', 'ほら、やわらかいでしょう？', 'ずっと、挟まれていなさい'], 'やわらかな太ももに、挟まれる……'],
      ['pmpBig', '膝枕の子守唄', 'foot', 'big', 'おやすみなさい。……ぜんぶ、わたしにちょうだい'],
      ['pmpAsk', '膝枕、してあげる', 'foot', 'ask', '膝枕、してあげる'],
      ['pmpSig', 'おいで', 'bust', 'sig'],
      ['pmpCoo', 'あやし声', 'bust', 'alt', ['いい子、いい子……', 'よしよし……ここにいていいのよ', 'ほかの子のことなんて、忘れて'], 'あやす声に、体の力が抜けていく……'],
      ['pmpUlt', 'わたしだけの子', 'bust', 'ult', ['あなたを癒やせるのは、わたしだけ♡', 'ほら、ほかの子じゃだめでしょう？']],
      ['pmpCenter', 'おねえさんの包容・ひとりじめ', 'bust', 'center', 'もう、どこにも行かせない']
    ]
  },
  shrinkWitch: {
    color: '#b48cff', sig: '見下ろす影',
    skills: [
      ['shrSquash', 'お尻でつぶす', 'hip', 'atk', ['えい', 'あら、小さいこと', 'ぺちゃんこね', 'ちょうどいい、おちびさん']],
      ['shrBind', 'お尻の下', 'hip', 'bind', 'ほら、潰れちゃいなさい'],
      ['shrSpillBind', 'お尻の下で、ぜんぶこぼす', 'hip', 'bind', '小さな体から、ぜんぶ出しなさい♡'],   // こぼれ拘束（2026-11-29）：主人公が小さいときだけ。とても強い
      ['shrShrink', '縮める魔法', 'hip', 'pose', ['小さく、おなりなさい', 'ほら、ちょうどいい大きさ', 'さあ、わたくしを見上げなさい']],
      ['shrLook', '見下ろし', 'hip', 'single', ['見上げてごらんなさい', '大きいでしょう？ ……おちびさん', 'あら、首が疲れるかしら？'], '見上げるほどのお尻に、言葉を失う……'],
      ['shrBig', 'お尻の下の世界', 'hip', 'big', 'ずっと、ここにいなさい'],
      ['shrAsk', 'わたくしの影に、入りなさい', 'hip', 'ask', 'わたくしの影に、入りなさい'],
      ['shrSig', '見下ろす影', 'hip', 'sig'],
      ['shrSit', 'ちょこんと座る', 'hip', 'alt', ['あら、ちょうどいい椅子', 'あら、座り心地は悪くないわね', 'おとなしくしていなさい、椅子さん'], '小さな体の上に、お尻が乗る……'],
      ['shrUlt', '巨大なお尻の檻', 'hip', 'ult', ['わたくしの下が、お似合いよ', '檻の中から、ずっと見上げていなさい']],
      ['shrCenter', '淫夢の玉座・見下ろす魔女', 'hip', 'center', 'もう、元の大きさには戻れないわ']
    ]
  },
  gooGirl: {
    color: '#8a6a9e', sig: '粘液の檻', unique: true,
    skills: [
      ['gooHug', 'ぬるっと抱きつく', 'bust', 'atk', ['ん……', 'ぬるぬる、するでしょ', 'ぬる……あったかい？', 'くっついたら、はがれないよ']],
      ['gooBind', '粘液に沈める', 'bust', 'bind', 'とけちゃえ'],
      ['gooCage', '粘液の檻', 'bust', 'pose', ['出さないよ', 'ん……閉じこめちゃった', 'ほら、檻が満ちてくよ']],
      ['gooLick', '舌で舐め取る', 'mouth', 'single', ['れろ……覚えたこと、ちょうだい', 'ん……ひとつ、ちょうだい', 'れろ……これ、おいしそう'], '舌で、覚えたことを舐め取られる……'],
      ['gooBig', 'ぜんぶ飲みこむ', 'mouth', 'big', 'あなたの全部、わたしの中'],
      ['gooAsk', '中、あったかいよ？', 'bust', 'ask', '中、あったかいよ？'],
      ['gooSig', '粘液の檻', 'bust', 'sig'],
      ['gooDrip', '粘液の滴り', 'bust', 'alt', ['とろ……', 'ぬる……ほら、垂れてく', 'とろとろ……'], '黒い粘液が、体を伝って垂れてくる……'],
      ['gooUlt', '黒い沼の底', 'bust', 'ult', ['もう、どこにも出られないよ', '沼の底は、あったかいよ']],
      ['gooCenter', '淫夢の玉座・黒い揺りかご', 'mouth', 'center', 'あなたの覚えたこと、ぜんぶ、わたしのもの']
    ]
  },
  clingBunny: {
    color: '#e0a030', sig: 'つかまえた',
    skills: [
      ['clHug', 'ぎゅっ', 'bust', 'atk', ['えへへ', 'つかまえた♡', 'ぎゅー♡', 'くっついちゃった♡']],
      ['clBind', '全身でくっつく', 'bust', 'bind', '離さないもん'],
      ['clArm', '腕を谷間に', 'bust', 'single', ['ここ、あったかいでしょ', '腕、もーらい♡', 'ほら、むにゅってしてるでしょ'], '腕が、やわらかな谷間に挟まれる……'],
      ['clFingers', '指を絡める', 'hand', 'single', ['にぎにぎ♡', '指、からめちゃお♡', 'ほら、ほどけないでしょ？'], '絡めた指から、少しずつ抜けていく……'],
      ['clBig', 'ずっといっしょ', 'hand', 'big', 'ずーっと、くっついてる♡'],
      ['clAsk', '腕、借りてもいい？', 'hand', 'ask', '腕、借りてもいい？'],
      ['clSig', 'つかまえた', 'hand', 'sig'],
      ['clRub', 'すりすり', 'bust', 'alt', ['すりすり～♡', 'すりすり……あったかーい', 'えへへ、くっつき放題♡'], '胸を腕にすりつけられる……'],
      ['clUlt', '離れられない腕', 'hand', 'ult', ['もう、ほどけないね', 'ずーっと、くっついてるもん♡']],
      ['clCenter', 'ギャルのノリ・くっつき大会', 'hand', 'center', 'みんなで、くっついちゃお']
    ]
  },
  casinoBunny: {
    color: '#ffd36b', sig: '勝負の札', boss: true,
    skills: [
      ['casDeal', 'お配りします', 'hand', 'atk', ['どうぞ', 'あら、悪い手', 'さあ、お手並み拝見', 'カードは、正直ですよ？']],
      ['casBind', '胸でお支払い', 'bust', 'bind', 'お支払いは、こちらで♡'],
      ['casBet', 'ひと勝負', 'hand', 'pose', ['ひと勝負、いかがです？', 'テーブルへ、どうぞ♡', '賭けてみます？ ……ほんの少しだけ']],
      ['casRaise', '賭け金の上乗せ', 'bust', 'single', ['勝ってるうちに、やめられます？', 'もう少し、上乗せしましょうか', '降りるなら、いまのうちですよ？'], '胸元に、賭け金が吸いこまれていく……'],
      ['casBig', '総取り', 'bust', 'big', 'ぜんぶ、いただきます♡'],
      ['casAsk', 'もう一回だけ', 'hand', 'ask', 'もう一回だけ♡ ……ね？'],
      ['casSig', '勝負の札', 'hand', 'sig'],
      ['casShuffle', '手袋のシャッフル', 'hand', 'alt', ['よく、見ていてくださいね', 'どれが当たりか、おわかり？', 'ほら、指先から目を離さないで'], '白い手袋の指先から、目が離せない……'],
      ['casUlt', 'ハウスの勝ち', 'bust', 'ult', ['最後に勝つのは、いつもわたし', 'ハウスの勝ちです♡']],
      ['casCenter', 'バニーの舞台・夜のカジノ', 'bust', 'center', 'あなたのすべてを、賭けていただきます']
    ]
  }
};

// ---- 技の定義（構造。書式は data/skills.js の先頭） ----
const V = { category: 'special' };
const SE = { bust: 'bustRub', hip: 'hipBounce', foot: 'footPress', hand: 'pamperPat', mouth: 'kissAir' };
const BIG_SE = { bust: 'pafuDrain', hip: 'hipBounce', foot: 'footPress', hand: 'pamperPat', mouth: 'deepDrainKiss' };
function defOf(kind, attr) {
  switch (kind) {
    case 'atk': return { category: 'attack', attr, fx: attr === 'mouth' ? 'kiss' : 'embrace', se: SE[attr] };
    case 'bind': return { category: 'bind', attr, fx: 'embrace', se: SE[attr] };
    case 'single': case 'alt': return { ...V, attr, fx: attr === 'mouth' ? 'kiss' : 'embrace', se: SE[attr], motion: 'attack_down' };
    case 'pose': return { ...V, attr, fx: 'pose', se: 'warning', motion: 'charm' };
    case 'big': return { ...V, attr, fx: 'embrace', se: BIG_SE[attr], motion: 'skill_signature', windupSe: 'warning' };
    case 'ult': case 'center': return { ...V, attr, fx: 'embrace', se: BIG_SE[attr], motion: 'skill_signature', windupSe: 'warning', ultimate: true };
    case 'ask': return { ...V, attr, fx: 'pose', se: 'temptAccept', motion: 'charm', resist: 'dodge' };
    default: return null;
  }
}
function sigDef(attr, label) {
  return { ...V, attr, fx: 'pose', se: 'warning', motion: 'skill_signature', windupSe: 'warning',
    setup: { kind: 'strike', pattern: 'charm', charm: attr, delay: 2, mpRate: P(0.12), attr, label, awake: { mpRate: P(0.2) } } };
}

// ---- 技の数値（balance.js の skills に足す） ----
function numsOf(kind) {
  switch (kind) {
    case 'atk': return { hpRate: 0.03, mpRate: 0.045, range: 1 };
    case 'bind': return { mpRate: 0.11, range: 1 };
    case 'single': return { mpRate: 0.07, range: 1 };
    case 'alt': return { mpRate: 0.06, range: 2, evade: 0.2 };
    case 'pose': return { mpRate: 0.05, range: 3, evade: 0.2, allyCharm: 14 };
    case 'big': return { mpRate: 0.46, expRate: 0.05, range: 1 };
    case 'ask': return { mpRate: 0.06, range: 3, evade: 0.1, allyCharm: 18 };
    case 'sig': return { range: 4 };
    case 'ult': return { mpRate: 0.36, expRate: 0.05, range: 1, windup: true, evade: 0.1, allyCharm: 30 };
    case 'center': return { mpRate: 0.62, expRate: 0.07, range: 1 };
    default: return {};
  }
}

// 表の型のままでは合わない技の数値（2026-11-28）
const NUMS_OVERRIDE = {
  kbLatch: { range: 4, evade: 0.15 }   // 吸いつく投げキッス：遠くから
};

export const STAGE3_SKILL_DEFS = {};
export const STAGE3_SKILL_NUMS = {};
// イベントの選択肢だけの技（表の外）：両想いのバニーの告白
STAGE3_SKILL_DEFS.lvConfess = { ...defOf('ask', 'bust'), eventOnly: true };
STAGE3_SKILL_NUMS.lvConfess = { mpRate: 0, range: 8 };
// カジノのバニーの賭け（20 ターンに 1 回）
STAGE3_SKILL_DEFS.casWager = { ...defOf('ask', 'hand'), eventOnly: true };
STAGE3_SKILL_NUMS.casWager = { mpRate: 0, range: 10 };
for (const g of Object.values(STAGE3_TABLE)) {
  for (const [id, , attr, kind] of g.skills) {
    STAGE3_SKILL_DEFS[id] = kind === 'sig' ? sigDef(attr, g.sig) : defOf(kind, attr);
    const n = { ...numsOf(kind), ...(NUMS_OVERRIDE[id] ?? {}) };
    STAGE3_SKILL_NUMS[id] = { ...n, ...(n.mpRate != null ? { mpRate: P(n.mpRate) } : {}), ...(n.expRate != null ? { expRate: P(n.expRate) } : {}) };
  }
}

// 背後から捕まえる拘束（2026-11-29）
STAGE3_SKILL_DEFS.bkSpillBind.alwaysBack = true;

/** 子の技を、型で引く（enemies.js の normalSkill などを作る） */
export function stage3Skills(girlId) {
  const s = STAGE3_TABLE[girlId].skills;
  const of = (kind) => s.filter((x) => x[3] === kind).map((x) => x[0]);
  return {
    normalSkill: of('atk')[0],
    bindSkills: of('bind'),
    skills: [...of('single'), ...of('pose'), ...of('big'), ...of('ask'), ...of('sig')],
    choiceSkill: of('ask')[0],
    alt: of('alt')[0], ult: of('ult')[0], center: of('center')[0]
  };
}

// ---- しくみの数値（balance.js の girls に足す）。数値は仮。しくみの中身は battle/girls/stage3/<子のID>.js ----
export const STAGE3_GIRL_CFG = {
  witchSuccubus: {
    spill: { chance: 0.6, units: 2 },        // 胸の技が当たると、chance で経験値の雫が units 個こぼれる
    potion: { stackMax: 5, mpMaxCut: 0.04, drainUp: 0.06, steamSec: 6, steamRate: 0.01 }   // 媚薬：1 つごとに我慢の最大値 -mpMaxCut・吸われる量 +drainUp。雫は steamSec 秒で湯気に（湯気の中、毎秒 我慢の最大値の steamRate）
  },
  // throw（2026-11-29）：speedTiles を半分に（着くまで 2 倍）。当たると hitMul 倍・まき散らし spill つぶん。
  //   連続で当たる（streakSec 秒のうち・外れると切れる）ほど：吸う量 +streakPer・まき散らし（2 回ごと +1）・3 連で魅了・4 連で目が離せない・5 連から吸われやすい
  kissBunny: { throw: { everySec: 2.5, speedTiles: 2.5, range: 6, mpRate: 0.03, hitMul: 1.5, spill: 1, streakPer: 0.35, streakSec: 8, streakMax: 8 }, marksMax: 5, ear: { style: 'kiss', mpRate: 0.025, shake: 3, everyMul: 1 } },   // ear：耳拘束（balance.earLock を上書き）
  hypnoSister: { hypno: { hit: 5, bind: 1, sway: 15, bustHypno: 20, ask: 30, seeingPerSec: 2, weakAt: 30, closeAt: 60, eventAt: 100, attackCut: 0.2, fovCut: 2 } },
  twinAngel: { ear: { style: 'kiss', mpRate: 0.02, shake: 3, everyMul: 1, prefer: 'L' }, order: { sec: 5, obeyMp: 0.03, disobeyMp: 0.06, train: 10, trainMax: 100 } },   // 両耳（bothPerSec）は、耳拘束に作り替えた（2026-11-28）
  twinDevil: { ear: { style: 'lick', mpRate: 0.025, shake: 3, everyMul: 1, prefer: 'R' } },   // 耳舐め
  // melt（2026-11-29 に作り直し）：とろけ。hit すりっ・heat お尻の熱・sway とろけ腰／とろけ座り・ask 誘い／decay ターンごとに抜ける
  //   bindAt 以上でこぼれ拘束を選びやすく・こぼれ +1／fastAt 以上でこぼれる間隔 1 秒／feastPer：雫を拾った子が強くなる量（feastMax まで）
  //   spillAdd・bindSecAdd・callRange：ウェブで伸びる（こぼれる量・拘束の長さ・呼ぶ距離）
  meltBunny: { melt: { hit: 8, heat: 25, sway: 15, ask: 40, max: 100, decay: 10, bindAt: 50, fastAt: 80, feastPer: 0.06, feastMax: 1.6, spillAdd: 0, bindSecAdd: 0, callRange: 0 } },
  bigHipBunny: { craze: { perSec: 12, hit: 10, max: 100 } },
  pleadBunny: { plead: { max: 5, barrierTurns: 6 } },
  backBunny: { back: { mul: 2.5, limpMul: 3, warnSec: 2.5 } },
  loveBunny: { love: { seePerSec: 3, hit: 5, heart: 15, ask: 30, attackCut: 0.6, hurtMp: 0.04, confessAt: 100, rejectBack: 50 } },
  pamperOnee: { depend: { heal: 15, hit: 3, healCutAtMax: 0.5, lonelyPerSec: 0.004, healRate: 0.15 } },
  shrinkWitch: { shrink: { turns: 3, drainUp: 0.3, barrierHits: 2 } },
  // swamp（2026-11-29）：通った道が沼になる（turns ターン・maxTiles マスまで）。踏むと stuckChance で足を取られ（動けない 1 ターン）、我慢 -mpRate。沼の上にいると、ターンごとに -mpRate
  gooGirl: { absorb: { hitChance: 0.25, bindChance: 0.5, spitChance: 0.25, max: 5, cageFillSec: 4, cageEverySec: 3 }, swamp: { turns: 6, maxTiles: 30, stuckChance: 0.5, mpRate: 0.02 } },
  clingBunny: { cling: { attackCut: 0.4, perTurnMp: 0.02, shakeMp: 0.08, bigAfter: 5 } },
  // 賭けの種類（2026-11-28）：カジノの館に入るたび、くじで 1 つ（combatDistrict.districtSetup → run.casinoBet）
  //   win：勝つ確率（勝ち越し 1 回ごとに -streakDrop。下限 0.15）／winMul：勝ったときに戻る我慢の倍率／loseMul：負けたときに払う量の倍率
  casinoBunny: { bet: { everyTurns: 20, winMp: 0.25, loseMul: 2,
    kinds: {
      coin: { label: 'コイン', desc: '表か裏の半々。勝ち続けるほど勝ちにくく、負けたときが大きい', win: 0.5, streakDrop: 0.05, winMul: 1, loseMul: 1 },
      dice: { label: 'サイコロ', desc: '3 回に 1 回しか勝てない。そのかわり、勝つと我慢が大きく戻り、負けても軽い', win: 0.34, streakDrop: 0, winMul: 2.2, loseMul: 0.6 },
      card: { label: 'カード', desc: '勝ちやすいが、戻る我慢は少し。負けると、胸で大きく払わされる', win: 0.62, streakDrop: 0.06, winMul: 0.6, loseMul: 1.5 }
    } } }
};
