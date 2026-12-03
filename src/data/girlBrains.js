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
  oldFox: { role: 'trickster', quirks: ['ripe', 'loner'], ripeAt: 1600, line: '化かして、九尾になってから' }
};

/** その子の AI（無ければ、役割の初期値） */
export function brainOf(speciesId) {
  const own = GIRL_BRAINS[speciesId] ?? { role: 'striker', quirks: [] };
  const R = BRAIN_ROLES[own.role] ?? BRAIN_ROLES.striker;
  return { ...R, ...own, quirks: own.quirks ?? [], limitBindAt: own.limitBindAt ?? R.limitBindAt };
}
