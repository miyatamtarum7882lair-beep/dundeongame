// File: src/data/girlBrains.js
// 2026-12-02：女の子ごとの AI（収穫を最大にする立ち回り。battle/combatBrain.js が使う）
//   どの子も目的は同じ「主人公から、できるだけ多く収穫する」。そのための手が、子ごとに違う（飽きがこないように）。
//
//   role（役割）：技の重みの土台
//     binder    拘束役   ：寄って捕まえる。我慢が減るほど、飛びかかる
//     striker   技の名手 ：必殺技・多段の技で削る。拘束は、熟してから
//     sniper    遠距離   ：離れて撃つ。ほかの子が張り付いていれば、なおさら
//     collector 拾い屋   ：こぼれた雫を拾い集める・主人公に拾い戻させない。こぼれ技も好き
//     teaser    焦らし役 ：誘い・見せつけで、経験値を濃くしてから収穫する
//     support   支援     ：組み合わせ技・ほかの子の拘束に合わせる。弱った所に技を重ねる
//     trickster くせ者   ：仕掛け・状態異常から崩す。弱ったら、一気に
//   quirks（くせ）：
//     pounce    我慢が少ない（30% 未満）と、拘束へ一気に（×2.5）
//     early     我慢が多いうちから、拘束で吸い始める
//     ripe      濃さが熟す（ripeAt）まで待って、熟したら拘束・大技で収穫しきる（限界の外でも）
//     loner     ほかの子が 2 人以上張り付いていると、離れて撃つ／こぼれを拾う
//     crowd     ほかの子が張り付いていると、自分も加わる（群がる）
//     opportunist 主人公が弱っている（体内のスライム・小さい・一時状態）と、技・拘束が増える
//     feeder    限界のあいだ、こぼれ技をさらに多く（どんどん、こぼさせる）
//     hunter    雫を拾いに行く範囲が広い
//     tease     濃さが足りないうちは、誘い・焦らしの技を選ぶ
//   limitBindAt：限界のあいだ、この濃さになるまでは拘束を控える（すぐ果てさせると、収穫の時間が終わるから）
//   ripeAt：ripe のくせの熟す濃さ／line：その子の考え（説明用）

export const BRAIN_ROLES = {
  binder: { bind: 1.7, special: 0.9, attack: 0.9, ranged: 0.7, spill: 1.0, tempt: 0.9, idle: 0.8, seek: 0.6, limitBindAt: 500 },
  striker: { bind: 0.8, special: 1.45, attack: 1.15, ranged: 1.0, spill: 1.15, tempt: 0.9, idle: 0.7, seek: 0.8, limitBindAt: 900 },
  sniper: { bind: 0.55, special: 1.2, attack: 0.8, ranged: 1.9, spill: 1.1, tempt: 1.0, idle: 0.9, seek: 1.0, limitBindAt: 1100 },
  collector: { bind: 0.75, special: 1.0, attack: 1.0, ranged: 1.1, spill: 1.8, tempt: 0.9, idle: 0.8, seek: 2.2, limitBindAt: 1200 },
  teaser: { bind: 0.7, special: 1.1, attack: 0.8, ranged: 1.1, spill: 1.0, tempt: 1.8, idle: 1.2, seek: 0.8, limitBindAt: 1500 },
  support: { bind: 0.9, special: 1.15, attack: 0.9, ranged: 1.2, spill: 1.1, tempt: 1.0, idle: 0.9, seek: 1.2, limitBindAt: 1000 },
  trickster: { bind: 0.9, special: 1.3, attack: 0.9, ranged: 1.1, spill: 1.2, tempt: 1.1, idle: 0.8, seek: 1.2, limitBindAt: 1000 }
};

export const GIRL_BRAINS = {
  // ---- ステージ 1 ----
  thiefChan: { role: 'collector', quirks: ['hunter', 'loner'], line: '落ちたものは、ぜんぶわたしのもの。拾い戻させない' },
  kissDevil: { role: 'teaser', quirks: ['tease', 'feeder'], line: 'キスマークを重ねて、とろけきってから吸う' },
  peachGal: { role: 'binder', quirks: ['early'], line: 'お尻で先回りして、さっさと座っちゃう' },
  jitoMaid: { role: 'teaser', quirks: ['ripe'], ripeAt: 1300, line: 'じっくり観察して、いちばん濃いところで踏む' },
  sweetOnee: { role: 'support', quirks: ['opportunist', 'ripe'], ripeAt: 1100, line: '甘やかして油断させて、弱ったところを包む' },
  fallenSister: { role: 'striker', quirks: ['ripe'], ripeAt: 1400, line: '数えて、数えて……ゼロで一気に' },
  fallenDancer: { role: 'sniper', quirks: ['loner', 'feeder'], line: '踊りながら、遠くからこぼさせる' },
  pinkBreathImp: { role: 'sniper', quirks: ['loner'], line: '離れたまま吐息を吹きかけて、まわりの子を手伝う' },
  bustSuccubus: { role: 'binder', quirks: ['pounce', 'crowd'], line: '我慢が切れた瞬間、胸に沈める' },
  plumpGal: { role: 'support', quirks: ['crowd', 'opportunist'], line: '時間を稼いで、みんなの吸う時間を延ばす' },
  // ---- ステージ 2 ----
  nekoMaid: { role: 'collector', quirks: ['hunter', 'feeder'], line: 'こぼれたおやつは、すぐに拾う' },
  soleImp: { role: 'striker', quirks: ['feeder'], line: 'ふみふみで、こぼし続けさせる' },
  sexyBunny: { role: 'sniper', quirks: ['ripe'], ripeAt: 1200, line: 'ビームで削って、濃くなったらゼロ距離' },
  traineeSuccubus: { role: 'teaser', quirks: ['tease', 'opportunist'], line: '実習を口実に、何度もおねだりさせる' },
  bustOnee: { role: 'binder', quirks: ['ripe', 'crowd'], ripeAt: 900, line: 'ねむくさせて、ゆっくり包みこむ' },
  hipOnee: { role: 'striker', quirks: ['pounce'], line: '構えて、弱ったところへお尻を落とす' },
  hipThief: { role: 'collector', quirks: ['hunter', 'loner'], line: '奪って、逃げて、追わせる' },
  nigiIdol: { role: 'support', quirks: ['crowd', 'tease'], line: 'にぎにぎして、ファンを集める' },
  thighBunny: { role: 'binder', quirks: ['early', 'crowd'], line: '太ももで挟んで、離さない' },
  princess: { role: 'teaser', quirks: ['ripe', 'tease'], ripeAt: 1600, line: '玉座で待って、跪かせてから吸う' },
  // ---- ステージ 3 ----
  witchSuccubus: { role: 'trickster', quirks: ['opportunist', 'feeder'], line: '媚薬で崩して、こぼれたところを吸う' },
  kissBunny: { role: 'sniper', quirks: ['feeder', 'loner'], line: '投げキッスの雨で、こぼさせ続ける' },
  hypnoSister: { role: 'teaser', quirks: ['ripe', 'opportunist'], ripeAt: 1400, line: '催眠で沈めて、深いところで吸う' },
  twinAngel: { role: 'support', quirks: ['crowd'], line: '妹と一緒に、耳元から' },
  twinDevil: { role: 'support', quirks: ['crowd', 'pounce'], line: '姉が囁いたら、こっちは噛む' },
  meltBunny: { role: 'teaser', quirks: ['tease', 'ripe'], ripeAt: 1200, line: 'とろけさせて、とろとろになってから' },
  bigHipBunny: { role: 'binder', quirks: ['pounce', 'early'], line: 'お尻の下に敷いて、押し出す' },
  pleadBunny: { role: 'teaser', quirks: ['tease', 'opportunist'], line: 'おねだりを断らせない' },
  backBunny: { role: 'striker', quirks: ['opportunist'], line: '背中から、気づかれないうちに' },
  loveBunny: { role: 'support', quirks: ['tease', 'ripe'], ripeAt: 1000, line: '両想いのふりで、ほかの子に向かわせない' },
  pamperOnee: { role: 'binder', quirks: ['crowd', 'ripe'], ripeAt: 1000, line: 'ひとりじめして、ゆっくり搾る' },
  shrinkWitch: { role: 'trickster', quirks: ['opportunist', 'pounce'], line: '小さくしてから、こぼれ拘束' },
  gooGirl: { role: 'collector', quirks: ['hunter', 'feeder'], line: '粘液で包んで、覚えたことまで吸う' },
  clingBunny: { role: 'binder', quirks: ['early', 'crowd'], line: 'くっついたら、離れない' },
  casinoBunny: { role: 'trickster', quirks: ['tease', 'opportunist'], line: '賭けに乗せて、負けた分を取り立てる' },
  // ---- ステージ 4 ----
  headMaid: { role: 'support', quirks: ['crowd', 'opportunist'], line: 'メイドたちを指揮して、弱点を教える' },
  brattyMaid: { role: 'sniper', quirks: ['tease', 'loner'], line: '間合いを保って、遠くから耳をなめ続ける。近づかれたら、胸でためらわせて下がる' },   // 2026-12-03
  wetMaid: { role: 'collector', quirks: ['feeder', 'hunter'], line: '濡らして滑らせて、こぼれたのを拾う' },
  skirtMaid: { role: 'teaser', quirks: ['ripe', 'loner'], ripeAt: 1300, line: 'たくし上げて見せつけて、濃くなるまで' },
  maskedNun: { role: 'trickster', quirks: ['ripe', 'opportunist'], ripeAt: 1500, line: '儀式と人形で、離れていても削る' },
  glassSaint: { role: 'trickster', quirks: ['loner', 'opportunist'], line: 'スライムを植えて、離れて待つ' },
  tamer: { role: 'support', quirks: ['tease', 'crowd'], line: 'しつけて、ごほうびで釣る' },
  hoseOnee: { role: 'binder', quirks: ['pounce', 'ripe'], ripeAt: 1100, line: '地下室へ運んで、牢でゆっくり' },
  milkMama: { role: 'teaser', quirks: ['opportunist', 'ripe'], ripeAt: 1200, line: '赤ちゃんにして、ミルクのお時間' },
  secretarySucc: { role: 'binder', quirks: ['tease', 'pounce'], line: '爆乳を揺らして催眠をかけ、封じて、引き寄せて、谷間に埋める' },
  latexDoll: { role: 'binder', quirks: ['crowd', 'early'], line: '吸い付いて、密着したまま' },
  smugAngel: { role: 'sniper', quirks: ['feeder', 'tease'], line: '減点して、ちいさくして、からかう' },
  veilDancer: { role: 'teaser', quirks: ['tease', 'feeder'], line: '拍に合わせて、見とれさせる' },
  bustFox: { role: 'binder', quirks: ['crowd', 'pounce'], line: '分身でもみくちゃにして、胸で' },
  peonyFox: { role: 'collector', quirks: ['hunter', 'crowd'], line: '分身の行列で、雫を拾い集める' },
  oldFox: { role: 'trickster', quirks: ['ripe', 'loner'], ripeAt: 1600, line: '化かして、九尾になってから' },
  // ---- 最後のステージ（2026-12-05。docs/final-girls/design.md）----
  queenSucc: { role: 'trickster', quirks: ['tease', 'opportunist'], line: '命令で縛って、従っても背いても証を刻む' },
  hushCat: { role: 'binder', quirks: ['pounce', 'loner'], line: '仲間の目の届かない所へ、連れ出す' },
  dragonMiko: { role: 'collector', quirks: ['hunter', 'feeder'], line: '息でこぼして、雫を巣の宝物庫に集める' },
  lickOnee: { role: 'sniper', quirks: ['tease', 'loner'], line: '離れたまま見せなめて、想像で削る' },
  dropoutMage: { role: 'trickster', quirks: ['opportunist', 'early'], line: '失敗魔法のくじで、技を奪う' },
  crestGal: { role: 'sniper', quirks: ['loner', 'tease'], line: '淫紋を刻んだら、遠くから見ている' },
  fallingAngel: { role: 'support', quirks: ['opportunist', 'crowd'], line: '助けて、借りを作って、取り立てる' },
  scentBunny: { role: 'teaser', quirks: ['tease', 'crowd'], line: '残り香で濃くして、みんなを呼ぶ' },
  squatBunny: { role: 'binder', quirks: ['crowd', 'pounce'], line: '座って、列に順番に吸わせる' },
  whiteSucc: { role: 'trickster', quirks: ['ripe', 'opportunist'], ripeAt: 1300, line: '清めるふりをして、白い器に移す' },
  bellGirl: { role: 'support', quirks: ['crowd', 'early'], line: '鈴をつけて、音で呼び寄せる' },
  crowdOnee: { role: 'binder', quirks: ['crowd', 'pounce'], line: '通路を人混みで埋めて、押しつける' },
  copyImp: { role: 'striker', quirks: ['hunter', 'opportunist'], line: '胸で見とれさせて、耳と唇で吸う' },
  prefect: { role: 'support', quirks: ['crowd', 'opportunist'], line: '違反を数えて、居残りさせる' },
  clawFiend: { role: 'trickster', quirks: ['loner', 'ripe'], ripeAt: 1600, line: '玉座から動かず、献上させて、爪で引き寄せる' },
  collarImp: { role: 'support', quirks: ['tease', 'crowd'], line: '首輪をつけて、ほかの子に貸し出す' },
  rainOnee: { role: 'collector', quirks: ['feeder', 'loner'], line: '傘で守るふりをして、閉じこめる' },
  pirate: { role: 'collector', quirks: ['hunter', 'pounce'], line: '奪って、次の階へ持ち去る' },
  seniorWitch: { role: 'support', quirks: ['crowd', 'ripe'], ripeAt: 1500, line: '授業で、ほかの子を育てる' },
  bully: { role: 'striker', quirks: ['tease', 'loner'], line: '主人公だけをいじめる。通せんぼして、あだ名で呼ぶ' },
  peachHorn: { role: 'binder', quirks: ['tease', 'crowd'], line: 'ベッドで甘やかして、溶かす' },
  violetHorn: { role: 'binder', quirks: ['opportunist', 'crowd'], line: '溶けたところを、吸い上げる' },
  pinkSaint: { role: 'trickster', quirks: ['ripe', 'crowd'], ripeAt: 1800, line: '冒険で失ったものを、ぜんぶ数え直す' },
  // 召喚の子（2026-12-12）
  tongueFiend: { role: 'striker', quirks: ['hunter', 'opportunist'], line: '舌の届く間合いから舐めて、レベルを目の前で移す' },
  hornNun: { role: 'trickster', quirks: ['ripe', 'tease'], ripeAt: 1400, line: '罪を数えて、赦すふりをして堕とす' },
  goldEmpress: { role: 'collector', quirks: ['pounce', 'opportunist'], line: '鎖でつないで、持ち物を買い叩く' },
  throneHips: { role: 'binder', quirks: ['pounce', 'loner'], line: '玉座に運んで、上から押しつぶす' },
  roseBride: { role: 'teaser', quirks: ['tease', 'early'], line: 'そばにいて、メロメロを溢れさせる' },
  moonWolf: { role: 'support', quirks: ['crowd', 'opportunist'], line: '負けた顔を撮って、階じゅうの子に配る' },
  tailMaw: { role: 'binder', quirks: ['pounce', 'hunter'], line: '遠くから尾の口で呑みこんで、時間で吸う' },
  // 東洋の町の子（2026-12-15）
  sealNymph: { role: 'teaser', quirks: ['ripe', 'tease'], ripeAt: 1200, line: '札でおあずけして、溜めきってから、はがして一気に' },
  yuFox: { role: 'support', quirks: ['crowd', 'pounce'], line: '分身で囲んで、どれが本物かわからないうちに抱きしめる' },
  fallenPaladin: { role: 'sniper', quirks: ['loner', 'tease'], line: '離れた所から指の輪でしごいて、濃くしてから口で受ける' },
  nurseImp: { role: 'trickster', quirks: ['opportunist', 'ripe'], ripeAt: 1000, line: 'ウェブに注射して、次の絶頂でノードごと搾る' },
  pandaMaid: { role: 'binder', quirks: ['opportunist', 'early'], line: '小さくして、抱っこして、足の裏でふみふみ' },
  goldBikini: { role: 'teaser', quirks: ['tease', 'early'], line: 'たまたまをもんでから、先っぽをカリカリしてゲージを上げる' },
  // サキュバス学園の子（2026-12-18）：みんな、搾り取りの名手
  hipSwayDancer: { role: 'collector', quirks: ['hunter', 'feeder'], line: '腰を振って雫を振り出させ、踊りながら拾い集める' },
  brushSensei: { role: 'teaser', quirks: ['ripe', 'tease'], ripeAt: 1000, line: '離れた所から淫紋を書き上げて、果てたときにウェブごと収穫' },
  cleavageWitch: { role: 'trickster', quirks: ['opportunist', 'ripe'], ripeAt: 1000, line: '見える所から濃さの管を谷間に沈めて、こすって濃くし、熟したら収穫する' },
  kissmarkCheer: { role: 'sniper', quirks: ['loner', 'tease'], line: '投げキッスでオーブに吸い口を残して、離れたまま吸いつづける' },
  toeGymnast: { role: 'binder', quirks: ['early', 'opportunist'], line: 'となりに張りついて、足の指でノードをひとつずつ抜く' },
  padlockMaid: { role: 'teaser', quirks: ['ripe', 'tease'], ripeAt: 1200, line: '錠をかけて溜めさせ、鍵を少しずつ回して、最後は自分の前であける' },
  heartHandsMaid: { role: 'support', quirks: ['ripe', 'crowd'], ripeAt: 1000, line: '管の先にハートの手を出して待ち、だれかに果てさせて、ぜんぶ受け止める' },
  hipDropNurse: { role: 'striker', quirks: ['pounce', 'ripe'], ripeAt: 1000, line: 'となりに来て、お尻でどすん。濃さの管に、ぐりぐりこすりつけて濃くし、熟したら収穫する' },
  lickClerk: { role: 'binder', quirks: ['early', 'opportunist'], line: 'となりに張りついて、紙袋ごと抱きよせ、ひと口ずつ味見する' },
  candyBunny: { role: 'binder', quirks: ['early', 'loner'], line: 'となりでレベルのオーブを口にふくみ、転がして溶かす' },
  stockingHonor: { role: 'trickster', quirks: ['opportunist', 'loner'], line: '見える所からウェブのオーブをストッキングで包み、網目からノードをこし出す' },
  flickRunner: { role: 'collector', quirks: ['hunter', 'pounce'], line: 'となりでオーブを弾いて雫を飛ばし、ダッシュで拾う' },
  fanserviceIdol: { role: 'sniper', quirks: ['tease', 'crowd'], line: '離れた所から、ペンライトと投げキッスで目を引く。近づかれると、ハグ会' },
  pressChemist: { role: 'striker', quirks: ['pounce', 'ripe'], ripeAt: 1000, line: 'となりに来て、濃さの管を胸ではさみ、段ごとに強くこすって濃くする。熟したら収穫する' },
  pafuMaid: { role: 'support', quirks: ['ripe', 'early'], ripeAt: 1000, line: 'となりで、濃さの管を胸ではさんで、ぱふぱふして濃くし、果てたときに、ぜんぶもらう' },
  thighSensei: { role: 'binder', quirks: ['early', 'loner'], line: 'となりで 2 つのオーブを太ももにはさみ、きゅっ、と閉じて、ノードを押し出す' },
  heartbeatLibrarian: { role: 'sniper', quirks: ['opportunist', 'loner'], line: '見える所から鼓動を重ねて、ひと打ちごとに経験値をくみ出す' },
  stringSensei: { role: 'binder', quirks: ['early', 'tease'], line: 'となりで、耳もとの解説とおでこのキス。気がゆるんだら、ひざの上の個別指導' },
  bustPresident: { role: 'trickster', quirks: ['opportunist', 'tease'], line: '見える所から濃さの管を胸ではさんで量り、重いほうを、谷間でしごき上げて没収する' },
  kneadKickSwimmer: { role: 'striker', quirks: ['pounce', 'feeder'], line: 'となりでオーブをもみほぐして、ほぐれたところを蹴り、こぼれた雫を泳ぐように拾う' },
  bosomMiko: { role: 'support', quirks: ['ripe', 'early'], ripeAt: 1000, line: 'となりで鈴を鳴らして力を抜かせ、袖に包んで、ゆっくりもらう' },
  thighClampAdventurer: { role: 'binder', quirks: ['ripe', 'early'], ripeAt: 1000, line: 'となりで濃さの管を太ももではさんで締め、濃くして、果てたときの上乗せをもらう' },
  liftGal: { role: 'collector', quirks: ['hunter', 'tease'], line: 'となりでオーブを足の甲ではずませて雫を飛ばし、あとで拾い集める' },
  // ---- 花ひらく水の都（2026-12-30。data/lagoonGirls.js） ----
  sweetsBunny: { role: 'collector', quirks: ['hunter', 'feeder'], line: 'ワゴンで押して雫をこぼさせ、お店に並べる' },
  shoeCat: { role: 'trickster', quirks: ['opportunist', 'pounce'], line: '橋や台の下をくぐって、背中に回ってから捕まえる' },
  beddingOnee: { role: 'binder', quirks: ['pounce', 'loner'], line: 'カーテンの中で待って、となりを通った所を引き入れる' },
  powderImp: { role: 'teaser', quirks: ['early', 'tease'], line: 'そばにいるだけで濃くして、粉でまとめてこぼさせる' },
  jewelSeer: { role: 'sniper', quirks: ['tease', 'opportunist'], line: '進む先を読んで、向こう岸から宝石の光を落とす' },
  rougeVampire: { role: 'binder', quirks: ['feeder', 'pounce'], line: '跡をつけて、だれが吸っても自分が元気になる' },
  tapeCat: { role: 'striker', quirks: ['early', 'hunter'], line: '駆けぬけて雫をこぼさせ、折り返して拾う' },
  windupLady: { role: 'support', quirks: ['crowd', 'tease'], line: 'ほかの子をおめかしして、2 回動かせる' },
  nailArtist: { role: 'support', quirks: ['crowd', 'opportunist'], line: '手を取って攻撃を弱め、まわりの子を治す' },
  ferryCaptain: { role: 'support', quirks: ['crowd', 'early'], line: '合図でみんなを寄せて、道をふさぐ' },
  roseWitch: { role: 'teaser', quirks: ['ripe', 'tease'], ripeAt: 900, line: '吸われるたびに薔薇を咲かせて、咲ききったら花びらの帯' },
  wrapBunny: { role: 'sniper', quirks: ['tease', 'loner'], line: '通り道にリボンを張って、離れて待つ' },
  railingGal: { role: 'striker', quirks: ['tease', 'feeder'], line: '欄干に座ったまま、脚で通せんぼ' },
  flowerWolf: { role: 'binder', quirks: ['hunter', 'pounce'], line: '濃い匂いに飛びついて、物も水路も跳びこえる' },
  parasolSuccubus: { role: 'teaser', quirks: ['ripe', 'opportunist'], ripeAt: 800, line: 'ゆっくり近づいて、手まねきで引き寄せてから、まとめて' },
  // ---- もと仲間の 4 人（2026-12-31。data/fourGirls.js） ----
  maidAlly: { role: 'support', quirks: ['tease', 'opportunist'], line: '来た道へ手を引いて、ベルでみんなを呼ぶ' },
  gyaruAlly: { role: 'teaser', quirks: ['tease', 'crowd'], line: '感度を上げて、ほかの子の誘いも受けさせる' },
  chinaAlly: { role: 'trickster', quirks: ['opportunist', 'early'], line: 'ツボで力を抜いて、ほぐれたところを仕上げる' },
  loverAlly: { role: 'binder', quirks: ['pounce', 'early'], line: 'となりの子を追い払って、うしろから抱きしめる' }
};

/** その子の AI（無ければ、役割の初期値） */
export function brainOf(speciesId) {
  const own = GIRL_BRAINS[speciesId] ?? { role: 'striker', quirks: [] };
  const R = BRAIN_ROLES[own.role] ?? BRAIN_ROLES.striker;
  return { ...R, ...own, quirks: own.quirks ?? [], limitBindAt: own.limitBindAt ?? R.limitBindAt };
}
