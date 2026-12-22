// File: src/data/girlBegs.js
// 限界のときの「おねだり」の、女の子ごとの固有の選択肢と、聞いてもらえないとき（2026-12-01。battle/combatLimit.js）
//   選択肢は 3 つ：① 拘束で ② チャームポイントで（その子の部位でイかせてほしい） ③ その子の固有（ここ）
//     2026-12-22：できるときだけ、④ 最上位技で（ウェブで覚えていれば） ⑤ ふたりで（組める相方が 3 マス以内にいれば）が足される
//   固有の選択肢：label（おねだりの言葉）・desc・kind（bind 拘束 / skill その子の技 / gaze 見とれて / declare 数えてもらう）・skillId・pre（先に起きる損：下の do）
//     tag：その子ならではの果て方（data/climaxKinds.js の beamed・countered・cornered・cloned）になる
//     declare：その場では果てない。その子の攻めが 3 回決まると、宣言どおりに果てる。離れて耐えれば、まだ取り消せる
//     pre の do：shrink { turns }（小さくされる）・meter { key, n, max }（その子のしくみの値）・gear { id }（付けられ物）・clone { n }（狐の分身）・gold { pct }（お金）
//   refuse：おねだりしても聞いてもらえない確率（chance）と、そのときにされること（mode：carry 運ばれる / spill こぼれ技の連発）・line（台詞）
//   ここに無い子は、系統（LINEAGE_BEG）の選択肢
export const GIRL_BEG = {
  // 2026-12-22：限界ができてから入り口の無かった果て方（撃ち抜かれて・返されて・追いつめられて・分身に・宣言どおり）
  sexyBunny: { label: 'ゼロ距離で、撃ち抜いて', desc: '逃げない距離で、ビームをまっすぐ受けて果てる', kind: 'skill', skillId: 'bunnyZero', tag: 'beamed' },
  hipOnee: { label: 'お仕置きで、果てさせて', desc: '手を出した罰として、お尻のお仕置きを返されて果てる', kind: 'skill', skillId: 'hoPunish', tag: 'countered',
    refuse: { chance: 0.3, mode: 'spill', line: 'お仕置きは、いい子へのごほうびじゃないの。……もう少し、こぼして反省なさい' } },
  hipThief: { label: '壁ぎわに追いつめて、果てさせて', desc: '逃げ場をなくされて、壁とお尻のあいだで果てる', kind: 'skill', skillId: 'hthWall', tag: 'cornered',
    refuse: { chance: 0.35, mode: 'spill', line: 'おねだり？ ……その前に、こぼれた分は、いただき♡' } },
  princess: { label: '分身に囲まれて、果てさせて', desc: '本物に触れてもらえないまま、分身に吸われて果てる', kind: 'skill', skillId: 'himeVacuum', tag: 'cloned' },
  jitoMaid: { label: 'あと何回で果てるか、数えて', desc: '宣言される。攻めが 3 回決まると、宣言どおりに果てる（離れて耐えれば、まだ取り消せる）', kind: 'declare' },
  queenSucc: { label: '踏まれる数を、数えさせて', desc: '宣言される。攻めが 3 回決まると、数えたとおりに果てる（離れて耐えれば、まだ取り消せる）', kind: 'declare',
    refuse: { chance: 0.35, mode: 'spill', line: '数えるのは、わたくしが許してから。……まずは、こぼしなさい' } },
  lickOnee: { label: '舌で、果てるまで数えて', desc: '宣言される。攻めが 3 回決まると、数えたとおりに果てる（離れて耐えれば、まだ取り消せる）', kind: 'declare' },
  kissmarkCheer: { label: '応援で、カウントダウンして', desc: '宣言される。攻めが 3 回決まると、声援どおりに果てる（離れて耐えれば、まだ取り消せる）', kind: 'declare' },
  headMaid: { label: 'お屋敷の召使いにして、果てさせて', desc: '召使いの首輪を付けられてから、メイド長の大技で果てる', kind: 'skill', skillId: 'hmBig', pre: [{ do: 'gear', id: 'servantCollar' }],
    refuse: { chance: 0.35, mode: 'carry', line: 'おねだりなど、召使いには十年早い。……まずは、お仕置きです' } },
  brattyMaid: { label: '耳だけで、ざこご主人さまに', desc: '耳とろけを 100 にされて、耳だけで果てさせられる', kind: 'skill', skillId: 'bmBig', pre: [{ do: 'meter', key: 'brattyMaid.ear', n: 100, max: 100 }],
    refuse: { chance: 0.45, mode: 'spill', line: 'え～？ ざこのおねだりなんて、聞くわけないじゃんｗ ……ほら、もっとこぼせ♡' } },
  wetMaid: { label: 'びしょ濡れのまま、絞りきって', desc: '濡れ度を満タンにされてから、絞りの拘束で果てる', kind: 'bind', skillId: 'wmSqueeze', pre: [{ do: 'meter', key: 'wetMaid.wet', n: 100, max: 100 }] },
  skirtMaid: { label: '太ももの間に、ぜんぶ落とさせて', desc: 'スカートをいちばん上までたくし上げられて、太ももの檻で果てる', kind: 'bind', skillId: 'smThigh', pre: [{ do: 'meter', key: 'skirtMaid.peek', n: 60, max: 60 }] },
  maskedNun: { label: '懺悔しながら、果てさせて', desc: '罪をいっぱいに刻まれて、お仕置きの拘束で果てる', kind: 'bind', skillId: 'mnPunish', pre: [{ do: 'meter', key: 'maskedNun.sin', n: 10, max: 10 }],
    refuse: { chance: 0.3, mode: 'spill', line: '……おねだりは、罪です。懺悔として、もっとこぼしなさい' } },
  glassSaint: { label: 'お腹のスライムを、早く咲かせて', desc: 'スライムの抱擁で、お腹の子といっしょに抱かれて果てる（スライムがいれば、ぐんと育つ）', kind: 'bind', skillId: 'gsHug',
    refuse: { chance: 0.3, mode: 'spill', line: 'まだよ。……お腹の子が、もっと大きくなってから♡ ほら、ごはんをこぼして' } },
  tamer: { label: 'しつけの「ふせ」で、果てさせて', desc: '首輪とリードを付けられてから、膝の上で果てる', kind: 'bind', skillId: 'tmLap', pre: [{ do: 'gear', id: 'collarLeash' }],
    refuse: { chance: 0.5, mode: 'carry', line: 'おねだり、じょうずだね～♡ ……でも、まだ「まて」だよ。おさんぽ行こっか' } },
  hoseOnee: { label: '足置きのまま、足の裏で', desc: '足の裏で、ぎゅうっと絞られて果てる', kind: 'bind', skillId: 'hsSqueeze',
    refuse: { chance: 0.4, mode: 'spill', line: 'おねだり？ ……ふふ、足の裏でこぼしてからね' } },
  milkMama: { label: 'ちいちゃくなって、ママの胸で', desc: '小さくされてから、胸でとろかされて果てる', kind: 'bind', skillId: 'mmMelt', pre: [{ do: 'shrink', turns: 6 }],
    refuse: { chance: 0.4, mode: 'carry', line: 'あらあら、おねだりでちゅか？ ……その前に、ママと一緒にお引っ越しね♡' } },
  secretarySucc: { label: '谷間に、埋めて', desc: 'ぱふぱふ埋めのまま、爆乳の谷間で果てる', kind: 'bind', skillId: 'scDesk' },
  latexDoll: { label: 'ラバーで、全身ぴったり包んで', desc: '全身を吸いつかれて、吸い出されて果てる', kind: 'bind', skillId: 'lxVacuum' },
  smugAngel: { label: 'ざこ認定のまま、果てさせて', desc: '点数を 0 点にされて、天使の大技で果てる', kind: 'skill', skillId: 'saBig', pre: [{ do: 'meter', key: 'smugAngel.score', n: 100, max: 100 }],
    refuse: { chance: 0.6, mode: 'spill', line: 'おねだり？ ぷぷっ、ざーこ♡ ……減点。こぼしてなさい' } },
  veilDancer: { label: '舞台の真ん中で、踊らされながら', desc: '金の足輪を付けられて、踊り子の大技で果てる', kind: 'skill', skillId: 'vdBig', pre: [{ do: 'gear', id: 'goldAnklet' }] },
  bustFox: { label: '分身みんなの胸で、もみくちゃに', desc: '分身を呼ばれて、みんなの胸に埋もれて果てる', kind: 'bind', skillId: 'bfMob', pre: [{ do: 'clone', n: 2 }],
    refuse: { chance: 0.4, mode: 'spill', line: 'こぼれてからじゃ♡ ……ほれ、分身たちも、拾いたがっておる' } },
  peonyFox: { label: '牡丹の花道で、見とれたまま', desc: '花道で流し目を送られ、触れられずに見とれたまま果てる', kind: 'gaze',
    refuse: { chance: 0.3, mode: 'carry', line: 'おねだりは、花道の先で聞きなんし♡ ……さ、お運びしんす' } },
  oldFox: { label: '千年の尾で、包まれたい', desc: 'しっぽを増やされてから、尾に包まれて果てる', kind: 'bind', skillId: 'ofTail', pre: [{ do: 'meter', key: 'oldFox.tails', n: 3, max: 9 }],
    refuse: { chance: 0.45, mode: 'carry', line: 'ほっほ、おねだりとは。……かわいいのう。まずは、わしの好きな所へ運ばれよ' } }
};

/** 系統ごとの固有の選択肢（GIRL_BEG に無い子） */
export const LINEAGE_BEG = {
  thief: { label: '盗まれながら、果てさせて', desc: 'お金を盗まれ、目の前で数えられながら、その子の大技で果てる', kind: 'skill', pre: [{ do: 'gold', pct: 0.25 }],
    refuse: { chance: 0.35, mode: 'spill', line: 'おねだり？ ……その前に、こぼれた分は、いただき♡' } },
  imp: { label: '意地悪されながら、果てさせて', desc: 'からかわれながら、触れられずに見とれて果てる', kind: 'gaze',
    refuse: { chance: 0.35, mode: 'spill', line: 'えー、やだ♡ ……もっと、こぼしてるとこ見せて' } },
  maid: { label: 'ご奉仕で、果てさせて', desc: 'メイドの拘束で、お世話されながら果てる', kind: 'bind' },
  succubus: { label: '経験値を、ぜんぶ吸って', desc: 'その子の大技で、吸い尽くされて果てる', kind: 'skill' },
  gal: { label: 'ギャルのノリで、果てさせて', desc: '軽いノリのまま、拘束されて果てる', kind: 'bind' },
  onee: { label: '甘えながら、果てさせて', desc: '甘やかされながら、拘束されて果てる', kind: 'bind' },
  fallen: { label: '堕ちたまま、果てさせて', desc: '堕ちた冒険者の大技で、果てる', kind: 'skill' },
  idol: { label: '推しのまま、果てさせて', desc: '見とれたまま、触れられずに果てる', kind: 'gaze' },
  bunny: { label: 'お客さまとして、果てさせて', desc: 'バニーの大技で、おもてなしされて果てる', kind: 'skill' },
  monster: { label: '魔物のまま、果てさせて', desc: '魔物娘の拘束で、果てる', kind: 'bind' }
};
export const DEFAULT_BEG = { label: 'あなたの好きなやり方で', desc: 'その子の好きなやり方（大技）で、果てる', kind: 'skill' };
