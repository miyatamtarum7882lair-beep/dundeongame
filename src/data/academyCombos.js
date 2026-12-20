// File: src/data/academyCombos.js
// サキュバス学園の組み合わせ（2026-12-20。docs/academy/combos.md）。data/girlCombos.js が、GIRL_COMBOS の後ろに足す（項目の書き方は、そちらの頭を見る）
//   学園の子どうし 15（2 人組 12・3 人組 3）・学園のゲストと 6（guest: 'academy'。2 人組 5・3 人組 1）・ボス（生徒会長）と 2
//   組は、学園でだけ組む（data/comboHome.js。ボスの組は、ボス戦で）。いじめっ子は、組に入らない（docs/combo-reform.md）
//   新しい効果 pinch（ふたりはさみ）：組の子のチャームポイント（胸・お尻・足・手）が、経験値の濃さの管を左右からはさんで、こする。口の子は、管の先をくわえる
//     { do: 'pinch', turns, density, finalMul, range, parts, tip, mode }（battle/combatGirlCombo.js の duoPinchStart・ui/duoPinchFx.js。数字は balance.girlCombo.pinch。仮）
//   主人公はしゃべらない（女の子が、気持ちを代わりに言う）。数字・名前は、どれも仮
const W = (id, pct = 14) => ({ do: 'weak', id, pct });
const ST = (id, turns) => ({ do: 'status', id, turns });
const PINCH = (o = {}) => ({ do: 'pinch', ...o });

export const ACADEMY_COMBOS = [
  // ================= 学園の子どうし：2 人組 =================
  {
    id: 'bustHipPress', members: ['pressChemist', 'hipDropNurse'], name: '実験台と診察台', attr: 'bust', shapes: ['heart', 'bubble'], show: 'bustHipPress',
    ai: 'pincer', climax: true, syn: ['soft', 'pincer'],
    intro: ['左から、胸の荷重。……測定を始める', '右からは、お尻の診察。……はい、力を抜いてね♡'],
    texts: ['むにゅ', 'どすん♡', '荷重、追加', 'ぐりぐり♡', '数値、上昇', 'いい子ね♡', 'まだ、耐える？'],
    finish: '胸とお尻の間で、こんなに濃くなった。……記録しておく',
    chant: ['せーの、ぎゅっ', '左が胸、右がお尻♡', '逃げ場、なくなったね♡', '濃さ、また上がった', 'はさまれるの、好きなんでしょう？'],
    fx: [PINCH({ turns: 4, density: 7 }), W('bust'), W('hip', 7), ST('limp', 3)],
    mark: '胸とお尻にはさまれ癖',
    event: {
      title: '保健室の荷重実験',
      see: '「診察台に寝かせて。……上から、二人ぶんの荷重をかける」',
      tease: ['化学部長の胸が、左から、ゆっくりのしかかる', '「はい、次は先生の番。……どすん、って座るわよ♡」', '「数値が振り切れる。……出していい、と言うまで、出さないで」'],
      peak: '「「はい、実験成功……♡」」',
      after: '「次の診察でも、同じ姿勢でね♡」',
      fx: [{ do: 'density', n: 30 }, W('bust', 21), W('hip', 14)]
    }
  },
  {
    id: 'thighGate', members: ['thighSensei', 'thighClampAdventurer'], name: '太ももの関所', attr: 'foot', shapes: ['heartLine', 'heart'], show: 'thighGate',
    ai: 'crowd', climax: false, syn: ['soft', 'pincer'],
    intro: ['ここから先は、太ももの関所です。……通行料を、いただきます', '右はあたしだ。……抜けられるもんなら、抜けてみろ'],
    texts: ['きゅっ', 'ぎゅうっ', 'すり……', '逃がさん', 'あら、震えて', 'もう一段、締める', '通しません♡'],
    finish: '四本の太ももの間で、こんなに濃く。……またのお越しを',
    chant: ['左右から、きゅっ', '締めるぞ。……せーの', '通りたい、とは言わないのですね', 'ほら、力が抜けてきた', '関所は、まだ開きません♡'],
    fx: [PINCH({ turns: 5, density: 6, mode: 'sync' }), W('foot'), ST('footTamed', 3)]
  },
  {
    id: 'cheerTasting', members: ['kissmarkCheer', 'lickClerk'], name: '応援と味見', attr: 'mouth', shapes: ['lips', 'heart'], show: 'cheerTasting',
    ai: 'stalk', climax: true, syn: ['breath', 'taste'],
    intro: ['フレー、フレー♡ がんばって、がまんして！', '応援されてるところ、味見しちゃお。……れろ♡'],
    texts: ['ちゅっ♡', 'れろ……♡', 'フレー♡', '味、濃い♡', 'がんばれ♡', 'もうひとくち', 'ちゅー、もう一個♡'],
    finish: '応援されて、味見されて……どっちに負けたの？♡',
    chant: ['がんばれ、がんばれ♡', 'いただきます♡', 'せーの、ちゅー♡', '応援されると、出したくなるんだ？', '売り切れるまで、舐めるね'],
    fx: [ST('charmed', 3), W('mouth'), { do: 'density', n: 16 }, W('tempt', 7)],
    mark: '応援されると負ける癖',
    event: {
      title: '負けるための応援',
      see: '「みんなー！ この人が負けるとこ、応援してあげて♡」',
      tease: ['応援団長が、耳もとで、負けるまでの数をかぞえはじめる', '「がんばって、がまんして。……でも、舌は止めてあげない」', '「さん、にー、いち……はい、負けていいよ♡」'],
      peak: '「「フレー、フレー……ぴゅっ♡」」',
      after: '「次の試合も、負けるほうを応援してあげるね♡」',
      fx: [W('mouth', 21), W('tempt', 14), ST('charmed', 5)]
    }
  },
  {
    id: 'cafeWelcome', members: ['pafuMaid', 'heartHandsMaid'], name: 'おかえりなさいませの二人', attr: 'bust', shapes: ['heart', 'ribbon'], show: 'cafeWelcome',
    ai: 'guard', climax: true, syn: ['soft', 'guard'],
    intro: ['おかえりなさいませ♡ 本日は、ぱふぱふと', 'お手々の、ダブルご奉仕でございます♡'],
    texts: ['ぱふっ♡', 'にぎっ♡', 'ぱふぱふ♡', 'おいしくなぁれ♡', 'もえもえ♡', 'きゅん♡', 'おかわり、どうぞ♡'],
    finish: '胸とお手々で、おいしくなりましたね。……ごちそうさまです♡',
    chant: ['せーの、ぱふっ♡', 'おいしくなぁれ♡', '左は胸、右はお手々です♡', 'ご主人さま、もう、とろとろ♡', 'お代は、濃さでいただきます♡'],
    fx: [PINCH({ turns: 4, density: 6 }), W('bust'), W('hand', 7), ST('charmed', 3)],
    mark: 'ダブルご奉仕の癖',
    event: {
      title: '萌え萌えの仕上げ',
      see: '「仕上げの魔法、かけますね。……ご主人さまも、ごいっしょに♡」',
      tease: ['ぱふぱふの胸が、左から、ゆっくり包みこむ', '「お手々のハートの中に、ぜんぶ、どうぞ♡」', '「「おいしくなぁれ、もえもえ……」」'],
      peak: '「「きゅんっ♡」」',
      after: '「またのお帰りを、お待ちしておりますね♡」',
      fx: [{ do: 'density', n: 25 }, W('bust', 21), W('hand', 14)]
    }
  },
  {
    id: 'lockString', members: ['padlockMaid', 'stringSensei'], name: '鍵と糸の宿題', attr: 'hand', shapes: ['heartLine', 'star'], show: 'lockString',
    ai: 'leash', climax: false, syn: ['gaze', 'guard'],
    intro: ['かちゃ。……鍵は、わたしが持ってるからね♡', 'では、宿題です。糸が切れるまでに、解いてごらんなさい'],
    texts: ['かちゃ♡', 'つー……', 'まだ、だめ', '引きますよ', 'あけてほしい？', '不正解', 'もう一問'],
    finish: '時間切れ。……鍵は、また明日ね♡',
    chant: ['鍵、あけてほしい？ ……だめ♡', 'この糸、どこまで伸びるかしら', '答えは、出させてあげません', 'がまんの宿題、追加です', 'わたしの前でしか、あかないよ♡'],
    fx: [{ at: 'start', do: 'leash', who: 0, turns: 8, range: 3, drain: 0.04 }, ST('handLed', 3), W('hand'), W('edge', 7)]
  },
  {
    id: 'stageFront', members: ['hipSwayDancer', 'fanserviceIdol'], name: '舞台と最前列', attr: 'hip', shapes: ['heart', 'star'], show: 'stageFront',
    ai: 'bait', climax: true, syn: ['gaze', 'pincer'],
    intro: ['目の前で、振ってあげる。……目をそらさないで♡', '最前列のきみに、ファンサ♡ ……手、にぎっててあげる'],
    texts: ['ふりふり♡', 'ぎゅっ♡', 'こっち見て♡', 'もっと近く♡', 'ウインク♡', 'くいっ♡', 'アンコール♡'],
    finish: 'お尻と手にはさまれて……いちばんのファンになっちゃったね♡',
    chant: ['右見て、左見て♡', 'せーの、ふりふり♡', '最前列は、逃げられないよ♡', '舞台の上まで、濃くなって', 'アンコール、言えるでしょう？'],
    fx: [PINCH({ turns: 4, density: 6 }), W('hip'), W('gaze', 7), ST('gazeLocked', 3)],
    mark: '最前列の癖',
    event: {
      title: 'ふたりだけのアンコール',
      see: '「アンコール、ありがとう♡ ……今度は、きみだけのために」',
      tease: ['舞姫のお尻が、目の前で、ゆっくり円をかく', '「手、はなさないで。……いちばん近くで、見ててほしいな♡」', '「最後の曲よ。……声は出さなくていいわ。体で、こたえて」'],
      peak: '「「アンコール……ぴゅっ♡」」',
      after: '「次の舞台も、最前列で待ってるね♡」',
      fx: [W('hip', 21), W('gaze', 14), ST('gazeLocked', 5)]
    }
  },
  {
    id: 'clubHopping', members: ['flickRunner', 'kneadKickSwimmer'], name: '部活のはしご', attr: 'hand', shapes: ['star', 'drop'], show: 'clubHopping',
    ai: 'wave', climax: false, syn: ['hunt', 'soak'],
    intro: ['陸上部、一本目！ ……でこぴん、いっとく？', '次、水泳部ね。……ほぐしてから、蹴ってあげる♡'],
    texts: ['ぴんっ', 'もみもみ', 'もう一発', 'ばしゃっ', 'こぼれた', 'やわらかい♡', '交代！'],
    finish: 'はしごして、すっからかん。……いい汗かいたね',
    chant: ['よーい、ぴんっ', 'ほぐれたとこ、もらうよ♡', 'はい、バトンタッチ', 'こぼしたぶん、拾っとくね', '次の部活、行っとく？'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.5 }, { do: 'spill', n: 2 }, { do: 'pick', range: 6 }, W('hand'), ST('limp', 3)]
  },
  {
    id: 'beachJuggle', members: ['liftGal', 'toeGymnast'], name: '浜辺のつま先あそび', attr: 'foot', shapes: ['bubble', 'heart'], show: 'beachJuggle',
    ai: 'herd', climax: false, syn: ['soak', 'pincer'],
    intro: ['いくよー、ぽーん♡ 落としたら、罰ゲームね', 'わたしは、足の指で。……じっとしててね♡'],
    texts: ['ぽーん♡', 'つまみっ♡', 'とんっ', 'くにくに♡', 'ないすー♡', 'もう一回♡', 'はさんじゃお♡'],
    finish: '足と足の間で、こんなになっちゃった。……たのしかったね♡',
    chant: ['せーの、ぽーん♡', '足の裏、あったかいでしょ♡', 'つま先で、きゅっ♡', '落とさないよ。……はさんでるから', 'もっと遊んでほしい顔♡'],
    fx: [PINCH({ turns: 4, density: 6 }), { do: 'spill', n: 1 }, W('foot'), ST('footTamed', 3)]
  },
  {
    id: 'potionCleavage', members: ['cleavageWitch', 'stockingHonor'], name: '谷間の調合実習', attr: 'bust', shapes: ['bubble', 'star'], show: 'potionCleavage',
    ai: 'ambush', climax: true, syn: ['taste', 'soft'],
    intro: ['材料は、谷間であたためるの。……さあ、沈んで♡', 'かきまぜるのは、わたしの足で。……採点も、してあげるわ'],
    texts: ['とぷん♡', 'すり……', 'あたたかい？', '減点よ', 'もっと奥♡', '色が変わった', 'よくできました'],
    finish: '調合、完了。……あなたの濃さで、いい薬になったわ',
    chant: ['谷間で、ことこと♡', 'つま先で、ひとまぜ', '沈むの、じょうずね♡', '満点まで、あと少しよ', '戻れなくなっても、知らないけれど♡'],
    fx: [PINCH({ turns: 4, density: 7 }), W('bust'), W('foot', 7), ST('aphro', 3)],
    mark: '調合の材料にされる癖',
    event: {
      title: '夜の調合の仕上げ',
      see: '「最後の材料が、足りないの。……あなたから、もらうわね」',
      tease: ['魔女の谷間が、深いところまで、ゆっくり沈めていく', '「かきまぜるわよ。……ストッキングのつま先、わかる？」', '「あと一滴で、完成。……出せたら、満点をあげる」'],
      peak: '「「調合、完成……♡」」',
      after: '「この薬、あとで、あなたに飲ませてあげるわね♡」',
      fx: [{ do: 'density', n: 30 }, W('bust', 21), W('foot', 14)]
    }
  },
  {
    id: 'quietBosom', members: ['bosomMiko', 'heartbeatLibrarian'], name: '静かな懐', attr: 'bust', shapes: ['heart', 'moon'], show: 'quietBosom',
    ai: 'guard', climax: false, syn: ['soft', 'mend'],
    intro: ['おいで。……懐で、あたためてあげる♡', '……図書室では、お静かに。……音は、ここで聴いて'],
    texts: ['ぬく……♡', 'とくん', 'しー……', 'あったかい♡', 'とくん、とくん', 'ねむい？', 'もっと奥♡'],
    finish: '……静かに、濃くなったね。……神さまも、ゆるしてくれる♡',
    chant: ['しー……とくん', '懐の奥は、あったかいよ♡', '……鼓動、そろってきた', 'ねむっても、はさんだままだよ♡', '……声、出したら、だめ'],
    fx: [PINCH({ turns: 5, density: 5, mode: 'sync' }), W('bust'), ST('dreamFog', 4)]
  },
  {
    id: 'inkCandy', members: ['brushSensei', 'candyBunny'], name: 'お習字と飴玉', attr: 'mouth', shapes: ['lips', 'dot'], show: 'inkCandy',
    ai: 'bait', climax: true, syn: ['taste', 'gaze'],
    intro: ['筆を入れますよ。……動くと、字がゆがみます♡', 'そのあいだ、舐めてていい？ ……だめって言われても、舐めるけど♡'],
    texts: ['すー……', 'ころころ♡', 'とめ', 'ちゅぱ♡', 'はね', 'あまい♡', 'はらい♡'],
    finish: '書きあがりました。……「まけ」。お手本どおりですね♡',
    chant: ['一画目……すー', 'あめ、とけてきた♡', '動いたら、書き直しです', 'ねえ、もうちょっとだけ♡', '最後の一画、ほしいでしょう？'],
    fx: [ST('charmed', 3), W('mouth'), W('edge', 7), { do: 'density', n: 15 }],
    mark: '書かれて舐められる癖',
    event: {
      title: '最後の一画',
      see: '「最後の一画だけ、残してあります。……お願い、できますか？」',
      tease: ['筆の先が、ゆっくり、とめ・はね・はらいをなぞる', '「あめ玉みたいに、ころころしてあげる♡ ……とけるまで、ね」', '「はい、筆をおろしますよ。……いっしょに、出してごらんなさい」'],
      peak: '「「はらい……ぴゅっ♡」」',
      after: '「よく書けました。……廊下に、貼っておきますね♡」',
      fx: [W('mouth', 21), W('edge', 14), ST('charmed', 5)]
    }
  },
  {
    id: 'infirmaryStay', members: ['hipDropNurse', 'thighSensei'], name: '保健室の居残り', attr: 'hip', shapes: ['heart', 'heartLine'], show: 'infirmaryStay',
    ai: 'herd', climax: true, syn: ['soft', 'pincer'],
    intro: ['熱があるみたいね。……ベッドで、先生が診てあげる♡', '付き添いは、わたくしが。……太ももで、押さえておきます'],
    texts: ['どすん♡', 'きゅっ', 'ぐり……♡', 'あら、熱い', 'すり……', '安静に♡', '動かないで'],
    finish: 'お尻と太ももの間で、すっかり熱が上がったわね。……今日は、お泊まり♡',
    chant: ['はい、あーん……じゃなくて、どすん♡', 'きゅっ、と押さえますよ', '先生ふたりに、診られる気分は？', '下校の鐘は、聞こえません', 'お熱、まだ上がるわね♡'],
    fx: [PINCH({ turns: 4, density: 7 }), W('hip'), W('foot', 7), ST('limp', 3)],
    mark: '居残り診察の癖',
    event: {
      title: '放課後の検温',
      see: '「カーテン、閉めますね。……ここからは、先生たちだけの時間です」',
      tease: ['保健の先生のお尻が、ゆっくり、体重をあずけてくる', '「言えたら、きゅっ、としてあげます。……言えないのですね」', '「お熱、はかるわよ。……いちばん高いところで、出してね♡」'],
      peak: '「「はい、検温……ぴゅっ♡」」',
      after: '「明日の放課後も、保健室にいらっしゃい♡」',
      fx: [{ do: 'density', n: 25 }, W('hip', 21), W('foot', 14)]
    }
  },
  // ================= 学園の子どうし：3 人組 =================
  {
    id: 'maidFestival', members: ['pafuMaid', 'heartHandsMaid', 'padlockMaid'], name: '文化祭のメイド喫茶', attr: 'bust', shapes: ['heart', 'ribbon'], show: 'maidFestival',
    ai: 'surround', climax: true, syn: ['soft', 'gaze'],
    intro: ['いらっしゃいませ♡ 本日は、三人でおもてなしです', 'お手々のハート、いっぱい作りますね♡', '……出口の鍵、もう、かけちゃった♡'],
    texts: ['ぱふっ♡', 'にぎっ♡', 'かちゃ♡', 'もえもえ♡', 'おかわり♡', '逃げちゃだめ♡', 'きゅん♡'],
    finish: '閉店です♡ ……でも、ご主人さまは、お帰りになれませんね',
    chant: ['おいしくなぁれ♡', 'ぱふぱふ、追加です♡', '鍵は、わたしのここ♡', '三人がかりは、はじめてですか？', 'お会計は、まだですよ♡'],
    fx: [PINCH({ turns: 5, density: 7 }), { at: 'start', do: 'leash', who: 2, turns: 8, range: 3, drain: 0.04 }, W('bust'), W('hand', 7), ST('charmed', 3)],
    mark: 'メイド喫茶の常連癖',
    event: {
      title: '閉店後の特別メニュー',
      see: '「閉店後の特別メニュー、ご注文は……もう、決まっていますね♡」',
      tease: ['左から胸、右からお手々。……席の後ろで、鍵のかかる音がする', '「あけてほしい？ ……三人の前で、出せたらね♡」', '「「「おいしくなぁれ、もえもえ……」」」'],
      peak: '「「「きゅんっ♡」」」',
      after: '「常連さまの印、つけておきますね♡」',
      fx: [{ do: 'density', n: 35 }, W('bust', 21), W('hand', 14), W('tempt', 7)]
    }
  },
  {
    id: 'sportsDay', members: ['flickRunner', 'kneadKickSwimmer', 'toeGymnast'], name: '体育祭の三人四脚', attr: 'hand', shapes: ['star', 'drop'], show: 'sportsDay',
    ai: 'herd', climax: false, syn: ['hunt', 'soak'],
    intro: ['位置について！ ……よーい、ぴんっ', 'ほぐすのは、まかせて♡', '落ちたのは、足の指でひろうね♡'],
    texts: ['ぴんっ', 'もみっ', 'つまみ♡', 'ばしっ', 'こぼれた♡', 'ひろった♡', 'もう一周'],
    finish: 'ゴール！ ……あれ、ぜんぶ、こぼしちゃったね',
    chant: ['いち、に、いち、に', 'ほぐれたとこから、こぼれるよ♡', '足の指、器用でしょ♡', 'ペース、落ちてるよ？', '優勝は、あたしたち'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.5 }, { do: 'spill', n: 3, piece: true }, { do: 'pick', range: 7 }, W('hand'), W('foot', 7), ST('limp', 3)]
  },
  {
    id: 'facultyMeeting', members: ['thighSensei', 'hipDropNurse', 'brushSensei'], name: '職員室の三者面談', attr: 'foot', shapes: ['heartLine', 'lips'], show: 'facultyMeeting',
    ai: 'surround', climax: true, syn: ['gaze', 'pincer'],
    intro: ['面談を始めます。……まず、太ももで、姿勢を正しましょう', '先生は、こっちから。……お尻で、押さえてあげる♡', 'わたくしは、上から。……口で、評価を書きますね♡'],
    texts: ['きゅっ', 'どすん♡', 'ちゅ……', '姿勢がわるい', 'はい、安静♡', 'とめ、はね', '評価は「まけ」'],
    finish: '面談、終了です。……成績表は「よく濃くなりました」',
    chant: ['左から、太もも', '右から、お尻♡', '上から、くちびる♡', '三人の先生に、囲まれる気分は？', '進路は、もう決まっていますね'],
    fx: [PINCH({ turns: 5, density: 7, tip: 2 }), W('foot'), W('hip', 7), W('mouth', 7), ST('gazeLocked', 3)],
    mark: '三者面談の癖',
    event: {
      title: '進路指導',
      see: '「進路の希望は……書かなくても、顔に出ていますよ」',
      tease: ['太ももとお尻が、左右から、じわじわと寄ってくる', '「先っぽに、はなまる、書いてあげますね♡」', '「三人とも、同じ評価です。……さあ、提出なさい」'],
      peak: '「「「はい、提出……ぴゅっ♡」」」',
      after: '「来学期も、この三人が、担任です♡」',
      fx: [{ do: 'density', n: 35 }, W('foot', 21), W('hip', 14), W('mouth', 14)]
    }
  },
  // ================= 学園のゲストと =================
  {
    id: 'dressCheck', guest: 'academy', members: ['prefect', 'stockingHonor'], name: '風紀と優等生の服装検査', attr: 'foot', shapes: ['card', 'star'], show: 'dressCheck',
    ai: 'guard', climax: false, syn: ['gaze', 'guard'],
    intro: ['服装検査です。……動かないこと。違反は、口で取り締まります', '押さえておくのは、わたしの足で。……模範解答を、見せてあげるわ'],
    texts: ['違反です', 'すり……', 'ちゅ', '減点よ', '動かない', '再検査', 'よろしい'],
    finish: '検査、終了。……違反の数だけ、濃くなりましたね',
    chant: ['はい、気をつけ', '両足で、はさんでおくわね', '先っぽ、違反です。……没収', 'がまんは、校則です', '優等生の足、きもちいいでしょう？'],
    fx: [PINCH({ turns: 4, density: 6 }), W('foot'), W('mouth', 7), ST('weakExposed', 3)]
  },
  {
    id: 'witchLesson', guest: 'academy', members: ['seniorWitch', 'cleavageWitch'], name: '先輩魔女の谷間の手ほどき', attr: 'bust', shapes: ['star', 'bubble'], show: 'witchLesson',
    ai: 'pincer', climax: true, syn: ['soft', 'pincer'],
    intro: ['では、実演します。……はさむときは、こう', 'ふふ……先輩、わたしの谷間のほうが、深いわよ♡'],
    texts: ['むにゅ', 'とぷん♡', 'こうです', 'もっと奥♡', '復習', '沈んで♡', 'よくできました'],
    finish: '二人ぶんの谷間で、よく濃くなりました。……合格です',
    chant: ['左右から、むにゅっ', 'どちらが深いか、くらべてみる？', '授業中は、出してはいけません', '夜の魔法、かけてあげる♡', 'はい、もう一度、最初から'],
    fx: [PINCH({ turns: 4, density: 7 }), W('bust'), W('bustSlave', 5), ST('dreamFog', 3)],
    mark: '魔女の谷間くらべの癖',
    event: {
      title: '谷間くらべの判定',
      see: '「どちらの谷間が、よかったか。……体で、答えてもらいます」',
      tease: ['上級生の胸が、お手本どおりに、左から押しあてられる', '「わたしのほうは、もっと奥まで。……戻れなくしてあげる♡」', '「判定の時間です。……先に出たほうへ、負けですよ」'],
      peak: '「「判定……ぴゅっ♡」」',
      after: '「引き分けね。……明日も、くらべましょう♡」',
      fx: [{ do: 'density', n: 30 }, W('bust', 21), W('bustSlave', 10)]
    }
  },
  {
    id: 'libraryTutor', guest: 'academy', members: ['heartbeatLibrarian', 'dropoutMage'], name: '図書室の補習', attr: 'bust', shapes: ['moon', 'star'], show: 'libraryTutor',
    ai: 'guard', climax: false, syn: ['mend', 'breath'],
    intro: ['……補習、ここでやるの？ ……静かにね', 'あ、あの……えいっ。……あれ、また、ちがう魔法が……'],
    texts: ['とくん', 'えいっ', 'しー……', 'あれ？', 'とくん、とくん', 'ご、ごめんね', '……ねむい？'],
    finish: '……眠りの魔法に、なっちゃったね。……鼓動、聴いてて',
    chant: ['……ページ、めくるね', 'こんどこそ……えいっ', '……心音、はやくなってる', 'し、失敗じゃないもん……', '……起きなくて、いいよ'],
    fx: [ST('dreamFog', 4), W('bust'), W('ear', 7), { do: 'density', n: 14 }]
  },
  {
    id: 'nurseIntern', guest: 'academy', members: ['hipDropNurse', 'traineeSuccubus'], name: '保健室の教育実習', attr: 'hip', shapes: ['heart', 'star'], show: 'nurseIntern',
    ai: 'wave', climax: false, syn: ['mend', 'pincer'],
    intro: ['今日は、実習生が来ているの。……見本を見せるわね♡', 'は、はいっ。……わたしは、手で、お手伝いします！'],
    texts: ['どすん♡', 'にぎっ', 'こうよ♡', 'こ、こうですか？', 'ぐりぐり♡', 'しこ……', 'じょうず♡'],
    finish: '実習、おつかれさま。……ほら、こんなに濃くできたでしょう♡',
    chant: ['お尻は、こう乗せるの♡', '手は、こう……えいっ', 'いい顔。……実習生にも、見せてあげて', 'メモ、とってもいいですか？', 'もう一回、見本を見せるわね♡'],
    fx: [PINCH({ turns: 4, density: 6 }), W('hip'), W('hand', 7), ST('limp', 3)]
  },
  {
    id: 'idolUnit', guest: 'academy', members: ['fanserviceIdol', 'nigiIdol'], name: '放課後のアイドルユニット', attr: 'hand', shapes: ['star', 'heart'], show: 'idolUnit',
    ai: 'bait', climax: true, syn: ['gaze', 'power'],
    intro: ['今日は、ふたりで握手会♡ ……手、出して？', 'にぎにぎ♡ 左右から、にぎってあげるね'],
    texts: ['ぎゅっ♡', 'にぎにぎ♡', 'ウインク♡', 'はなさない♡', 'ファンサ♡', 'しこ……♡', 'もう一周♡'],
    finish: 'はがしの時間です♡ ……でも、きみだけ、延長してあげる',
    chant: ['せーの、にぎにぎ♡', '右手とわたし、左手とこの子♡', '推しは、どっち？ ……えらべないよね', '握手券、もう一枚♡', 'ずっと、にぎっててほしい顔♡'],
    fx: [PINCH({ turns: 4, density: 6 }), W('hand'), W('gaze', 7), ST('handLed', 3)],
    mark: 'ダブル握手会の癖',
    event: {
      title: 'きみだけの握手会',
      see: '「最後のひとりは、きみ。……時間、気にしなくていいよ♡」',
      tease: ['ふたりの手が、左右から、指をからめてくる', '「推しは、どっち？ ……答えは、手の中に出してね♡」', '「「せーの、にぎにぎ、にぎにぎ……」」'],
      peak: '「「ぎゅーっ……♡」」',
      after: '「次のライブも、最前列で、手を出しててね♡」',
      fx: [{ do: 'web', who: 0, points: 40 }, W('hand', 21), W('gaze', 14)]
    }
  },
  {
    id: 'patrolTrio', guest: 'academy', members: ['prefect', 'kissmarkCheer', 'flickRunner'], name: '見回りの三人', attr: 'mouth', shapes: ['lips', 'card'], show: 'patrolTrio',
    ai: 'surround', climax: false, syn: ['hunt', 'gaze'],
    intro: ['廊下を走らない。……見回り中です', '見つけたー！ 印、つけちゃうね♡ ちゅっ', '逃げたら、追いかけて、でこぴんね'],
    texts: ['違反です', 'ちゅっ♡', 'ぴんっ', '止まりなさい', 'もう一個♡', '追いついた', '記録します'],
    finish: '違反者の印、つけおわりました。……どこへ逃げても、わかります',
    chant: ['そこ、止まりなさい', 'キスマーク、目印だよ♡', '足なら、あたしのほうが速い', '違反の数、数えていますよ', '次の角にも、だれかいるよ♡'],
    fx: [{ do: 'trail', turns: 6, n: 1 }, ST('gazeLocked', 3), W('mouth'), W('hand', 7)]
  },
  // ================= ボス（生徒会長）と =================
  {
    id: 'councilWeigh', members: ['bustPresident', 'pafuMaid'], name: '生徒会の計量', attr: 'bust', shapes: ['heart', 'star'], show: 'councilWeigh',
    ai: 'guard', climax: true, syn: ['soft', 'power'],
    intro: ['計量を始めます。……公平に、量らせていただきますわ', '会長さま、お手伝いいたします♡ ぱふっ'],
    texts: ['むにゅ', 'ぱふっ♡', '傾きました', 'おかわり♡', '没収ですわ', 'ぱふぱふ♡', '釣り合いませんね'],
    finish: '計量、終了。……濃さは、こちらでお預かりいたしますわ',
    chant: ['右の胸に、のせて', 'ぱふっ、ぱふっ♡', '公平に、両方から', 'ご同意、いただけますわね？', 'おかわりは、会長さまのあとで♡'],
    fx: [PINCH({ turns: 5, density: 8, mode: 'sync' }), W('bust'), W('bustSlave', 5), ST('limp', 3)],
    mark: '計量される癖',
    event: {
      title: '最終計量',
      see: '「最後に、もう一度。……いちばん重いところを、量りますわ」',
      tease: ['会長の胸が、天秤のように、左右からゆっくり傾いてくる', '「会長さまの計量中は、お静かに。……ぱふっ♡」', '「釣り合うまで、出してくださる？ ……ご同意は、もう、いただきましたわね」'],
      peak: '「「計量……完了♡」」',
      after: '「生徒会の記録に、残しておきますわ」',
      fx: [{ do: 'density', n: 40 }, W('bust', 21), W('bustSlave', 10)]
    }
  },
  {
    id: 'councilAudit', members: ['bustPresident', 'stockingHonor', 'heartbeatLibrarian'], name: '生徒会の監査', attr: 'bust', shapes: ['star', 'heart'], show: 'councilAudit',
    ai: 'surround', climax: true, syn: ['gaze', 'power'],
    intro: ['監査を行います。……帳簿は、あなたの体ですわ', '採点は、わたしが。……上から、押さえておくわね', '……記録は、わたしが。……鼓動で、数えるから'],
    texts: ['むにゅ', 'ふみ……', 'とくん', '不足ですわ', '減点よ', '……はやい', '再提出'],
    finish: '監査、終了。……不足分は、濃さで納めていただきましたわ',
    chant: ['左右から、量りますわ', 'つま先で、はんこを押すわね', '……とくん、ひとつ', 'ごまかしは、ききません', '三人とも、見ていますわよ'],
    fx: [PINCH({ turns: 5, density: 8, tip: 1, mode: 'sync' }), W('bust'), W('foot', 7), ST('weakExposed', 3)],
    mark: '監査される癖',
    event: {
      title: '監査の結果',
      see: '「結果を申し上げます。……全額、没収ですわ」',
      tease: ['会長と図書委員の胸が、左右から、帳簿を閉じるように合わさる', '「上からは、わたしの足。……模範解答どおりに、出しなさい」', '「……鼓動、いちばん速い。……いま、だね」'],
      peak: '「「「没収……♡」」」',
      after: '「次の監査は、来週ですわ。……ためておいてくださいね」',
      fx: [{ do: 'density', n: 40 }, W('bust', 21), W('foot', 14), W('gaze', 7)]
    }
  }
];

/** ふたりはさみ（pinch）を持つ組の id */
export const ACADEMY_PINCH_COMBOS = ACADEMY_COMBOS.filter((c) => c.fx.some((f) => f.do === 'pinch')).map((c) => c.id);
