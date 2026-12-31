// File: src/data/strikeStyles.js
// 危険マスを予告して弾ける技（看板の攻め strike。battle/combatSignature.js）の、女の子ごとの見た目と効き目（2026-12-03 作り直し）
//   shape  ：予告の床に浮かぶ印・弾けるときの粒（ui/fxShapes.js の SHAPES）
//   impact ：弾け方（下の IMPACTS）。弾け方で、高低差の扱いも変わる（spread）
//   word   ：弾けたときの擬音 / hitText：当たったときの大きな文字 / se：弾ける音（data/seTable.js）
//   hit    ：当たったときの、その子ならではの効き目（battle/combatSignature.js の sigStyleHit）
//     { do: 'status', id, turns }  一時状態（data/conditioning.js の STATUSES・STATUS_ALIAS）
//     { do: 'pull', n } その子へ引き寄せる / { do: 'push', n } 突き飛ばす / { do: 'turn' } その子に背を向けさせる
//     { do: 'spill', n } 経験値がこぼれる / { do: 'weak', id, pct } 永続デバフ / { do: 'ear', n } 耳とろけ（耳舐めの子は、すぐなめる）
//     { do: 'lure', r } まわり r マスの子が寄ってくる / { do: 'mp', rate } 我慢がさらに削れる / { do: 'shrink', turns } 小さくされる
//     { do: 'seal', turns } 技の封印 / { do: 'clone', n } （狐）分身がとなりに出る
//   高低差（battle/combatSignature.js の strikeTerrain）
//     ground：床を伝う（その子の高さから 2 段以上ちがう床には届かない。手すりも越えない）
//     liquid：流れ落ちる（その子より高い床には届かない。低い床へは、こぼれて広がる）
//     air   ：空から降る（高さに関係なく届く。その子が高台にいると、ひとまわり広い）
//   どの弾け方でも：段・梯子の上で当たると転げ落ちる／その子より 2 段以上低い所で当たると、見下ろされて強い
export const IMPACTS = {
  stamp: { spread: 'air', label: '押印' },        // 大きな印が、上から押される（唇・肉球など）
  drop: { spread: 'air', label: '落下' },         // 上から、どすんと落ちてくる（お尻・胸）
  rain: { spread: 'air', label: '雨' },           // 降りそそぐ（キス・ハート）
  pillar: { spread: 'air', label: '光の柱' },     // 床から光の柱（祈り・魔法）
  foxfire: { spread: 'air', label: '狐火' },      // 狐火が舞い降りる
  feather: { spread: 'air', label: '羽' },        // 羽・ヴェールが舞い降りる
  notes: { spread: 'air', label: '音' },          // 音の粒（歌・鈴・子守唄）
  cards: { spread: 'air', label: 'カード' },      // トランプ・書類
  wave: { spread: 'ground', label: '波動' },      // 床を伝う、やわらかい波（胸）
  stomp: { spread: 'ground', label: '踏みつけ' },  // 足の裏が降ろされる
  grab: { spread: 'ground', label: '手' },        // 床から手が伸びる
  liquid: { spread: 'liquid', label: 'しぶき' },  // 水・ミルク・汗
  slime: { spread: 'liquid', label: '粘液' }      // 粘液・スライム
};

const S = (shape, impact, word, hitText, hit, se = null) => ({ shape, impact, word, hitText, hit, se });
const st = (id, turns = 2) => ({ do: 'status', id, turns });

export const STRIKE_STYLES = {
  // ---- ステージ 1 ----
  kissDevil: S('lips', 'rain', 'ちゅっ♡ ちゅっ♡', 'キスの雨に、打たれた', [{ do: 'ear', n: 12 }, st('gazeLocked', 1)], 'kissLayer'),
  peachGal: S('peach', 'drop', 'ぽよんっ♡', 'ももに、押しつぶされた', [st('pinned', 1), { do: 'spill', n: 1 }], 'dokkan'),
  jitoMaid: S('sole', 'stomp', 'ぺたっ', '本日の弱点、踏まれました', [st('footTamed', 2), { do: 'weak', id: 'foot', pct: 1 }], 'thud'),
  sweetOnee: S('hand', 'grab', 'よしよし……', 'よしよしに、包まれた', [st('handLed', 2), { do: 'pull', n: 1 }], 'heartPop'),
  fallenSister: S('cross', 'pillar', 'ごぉん……', '終課の鐘に、ひざまずいた', [st('limp', 2), { do: 'turn' }], 'sigStrike'),
  fallenDancer: S('bell', 'notes', 'しゃらん♪', '鈴の音に、見とれた', [st('gazeLocked', 2), { do: 'lure', r: 5 }], 'sigStrike'),
  pinkBreathImp: S('bubble', 'rain', 'ふぅ～っ♡', '桃色の吐息を、吸いこんだ', [st('dreamFog', 3), { do: 'mp', rate: 0.03 }], 'sigStrike'),
  bustSuccubus: S('heart', 'wave', 'むにゅんっ♡', 'おっぱいで、わからされた', [{ do: 'pull', n: 2 }, st('limp', 1)], 'pafuDrain'),
  plumpGal: S('heart', 'drop', 'どっすん♡', 'むちむちに、のしかかられた', [st('pinned', 1), { do: 'mp', rate: 0.03 }], 'dokkan'),
  // ---- ステージ 2 ----
  nekoMaid: S('paw', 'stamp', 'にゃっ♡', '肉球で、ぷにっと押された', [st('handLed', 2), { do: 'spill', n: 1 }], 'heartPop'),
  soleImp: S('sole', 'stomp', 'ふみっ♡', '足の裏で、踏みつけられた', [st('footTamed', 2), { do: 'spill', n: 1 }], 'thud'),
  sexyBunny: S('heart', 'pillar', 'きらーん♡', 'セクシービームに、焼かれた', [st('gazeLocked', 2), { do: 'weak', id: 'bust', pct: 1 }], 'sigStrike'),
  traineeSuccubus: S('hand', 'grab', 'えいっ♡', '練習台に、つかまった', [st('handLed', 1), { do: 'pull', n: 1 }], 'heartPop'),
  bustOnee: S('heart', 'wave', 'たぷんっ♡', '胸の子守唄に、沈んだ', [st('limp', 2), { do: 'pull', n: 1 }], 'pafuDrain'),
  hipOnee: S('peach', 'drop', 'ずんっ♡', 'お尻に、敷かれた', [st('pinned', 1), { do: 'weak', id: 'hip', pct: 1 }], 'dokkan'),
  hipThief: S('peach', 'drop', 'ぷりんっ♡', 'お尻に、ぶつかられた', [{ do: 'spill', n: 2 }, { do: 'turn' }], 'dokkan'),
  nigiIdol: S('hand', 'grab', 'にぎっ♡', '握手会に、つかまった', [st('handLed', 2), { do: 'lure', r: 4 }], 'heartPop'),
  thighBunny: S('sole', 'stomp', 'むぎゅっ♡', 'むちももに、挟まれた', [st('footTamed', 2), { do: 'pull', n: 1 }], 'thud'),
  princess: S('crown', 'stamp', 'ちゅっ♡', 'おひめさまの印を、押された', [st('gazeLocked', 2), { do: 'lure', r: 4 }], 'kissLayer'),
  // ---- ステージ 3 ----
  witchSuccubus: S('flame', 'liquid', 'じゅわぁ……', '媚薬を、浴びた', [st('aphro', 3), { do: 'mp', rate: 0.03 }], 'slimeCrawl'),
  kissBunny: S('lips', 'rain', 'ちゅっちゅっ♡', '投げキッスの嵐に、打たれた', [{ do: 'ear', n: 10 }, st('gazeLocked', 1)], 'kissLayer'),
  hypnoSister: S('eye', 'pillar', 'ゆらぁ……', '祈りの光に、とろけた', [st('dreamFog', 3), { do: 'turn' }], 'sigStrike'),
  twinAngel: S('feather', 'feather', 'ふわっ……', 'ささやきに、包まれた', [{ do: 'ear', n: 14 }, st('limp', 1)], 'sigStrike'),
  twinDevil: S('fang', 'rain', 'くすくす……', '意地悪なささやきに、刺された', [{ do: 'ear', n: 14 }, st('manaLeak', 2)], 'kissLayer'),
  meltBunny: S('drop', 'liquid', 'とろぉ……', 'とろとろに、溶かされた', [st('limp', 2), { do: 'spill', n: 1 }], 'slimeCrawl'),
  bigHipBunny: S('peach', 'drop', 'どぉんっ♡', '大きなお尻が、落ちてきた', [st('pinned', 2), { do: 'mp', rate: 0.03 }], 'dokkan'),
  pleadBunny: S('hand', 'grab', 'おねがい……♡', 'おねだりの手に、つかまれた', [st('handLed', 2), { do: 'pull', n: 2 }], 'heartPop'),
  backBunny: S('heart', 'wave', 'ぎゅっ♡', 'うしろから、胸で包まれた', [{ do: 'turn' }, st('limp', 1)], 'pafuDrain'),
  loveBunny: S('heart', 'pillar', 'どきんっ♡', '両想いの光に、射抜かれた', [st('gazeLocked', 2), { do: 'weak', id: 'bust', pct: 1 }], 'sigStrike'),
  pamperOnee: S('heart', 'wave', 'ぎゅ～っ♡', 'ひとりじめに、包まれた', [{ do: 'pull', n: 2 }, st('weakExposed', 2)], 'pafuDrain'),
  shrinkWitch: S('star', 'pillar', 'しゅるるっ', '縮む魔法を、浴びた', [{ do: 'shrink', turns: 3 }, st('weakExposed', 1)], 'sigStrike'),
  gooGirl: S('drop', 'slime', 'ぬちゃぁ……', '黒い粘液に、のまれた', [st('pinned', 1), { do: 'spill', n: 2 }], 'slimeCrawl'),
  clingBunny: S('hand', 'grab', 'ぴとっ♡', 'くっつかれて、離れない', [st('footTamed', 2), { do: 'pull', n: 1 }], 'heartPop'),
  casinoBunny: S('card', 'cards', 'ジャックポット♡', '大当たりに、のまれた', [{ do: 'spill', n: 2 }, { do: 'lure', r: 5 }], 'sigStrike'),
  // ---- ステージ 4 ----
  headMaid: S('crown', 'stamp', 'お待たせいたしました', 'フルコースの一品目にされた', [st('limp', 2), { do: 'lure', r: 5 }], 'sigStrike'),
  brattyMaid: S('paw', 'stamp', 'にゃっ♡ ぺろっ♡', 'ざらざら舌のしるしを、つけられた', [{ do: 'ear', n: 18 }, st('gazeLocked', 1)], 'kissLayer'),
  wetMaid: S('bubble', 'liquid', 'ぱしゃっ♡', 'びしょびしょに、濡らされた', [st('weakExposed', 2), { do: 'mp', rate: 0.03 }], 'slimeCrawl'),
  skirtMaid: S('ribbon', 'feather', 'ふわり……', 'スカートの影に、隠された', [st('gazeLocked', 2), { do: 'turn' }], 'sigStrike'),
  maskedNun: S('peach', 'drop', 'ずしっ', '罪のお尻に、裁かれた', [st('pinned', 1), { do: 'weak', id: 'hip', pct: 1 }], 'dokkan'),
  glassSaint: S('drop', 'slime', 'ぷるんっ', 'スライムの苗を、植えられた', [st('limp', 2), { do: 'mp', rate: 0.04 }], 'slimeCrawl'),
  tamer: S('paw', 'stamp', 'おすわり♡', 'しつけの印を、押された', [st('pinned', 1), { do: 'pull', n: 1 }], 'thud'),
  hoseOnee: S('sole', 'stomp', 'ぎゅむっ♡', 'パンストの足に、踏まれた', [st('footTamed', 2), { do: 'weak', id: 'foot', pct: 1 }], 'thud'),
  milkMama: S('drop', 'liquid', 'とぷんっ♡', 'ミルクを、浴びせられた', [{ do: 'shrink', turns: 2 }, st('limp', 1)], 'slimeCrawl'),
  secretarySucc: S('heart', 'wave', 'ばるんっ♡', '爆乳に、のみこまれた', [{ do: 'pull', n: 2 }, st('gazeLocked', 2), { do: 'weak', id: 'bust', pct: 1 }], 'pafuDrain'),
  latexDoll: S('heart', 'grab', 'きゅっ……', '同期の手に、つかまれた', [st('pinned', 1), { do: 'weak', id: 'bust', pct: 1 }], 'heartPop'),
  smugAngel: S('feather', 'feather', 'ぷぷっ♡', 'ざこ認定の羽が、降ってきた', [{ do: 'ear', n: 12 }, st('weakExposed', 2)], 'sigStrike'),
  veilDancer: S('ribbon', 'feather', 'しゃらり……', 'ヴェールに、からめとられた', [st('gazeLocked', 2), { do: 'lure', r: 5 }], 'sigStrike'),
  bustFox: S('heart', 'foxfire', 'ぼうっ……むにゅっ♡', '狐火と胸に、もみくちゃにされた', [{ do: 'clone', n: 1 }, st('limp', 1)], 'foxPoof'),
  peonyFox: S('petal', 'foxfire', 'ひらり……', '牡丹の狐火に、包まれた', [{ do: 'clone', n: 1 }, st('gazeLocked', 1)], 'foxPoof'),
  oldFox: S('flame', 'foxfire', 'こーん……', '千年の狐火に、化かされた', [{ do: 'turn' }, st('dreamFog', 2), { do: 'clone', n: 1 }], 'foxPoof'),
  // ---- 花ひらく水の都（2026-12-30）----  濃くする・こぼす・捕まえるは、その子のしくみの側（battle/girls/lagoon/）
  sweetsBunny: S('heart', 'wave', 'がらがら……♡', 'ワゴンの甘い匂いに、包まれた', [{ do: 'push', n: 1 }], 'hipBounce'),
  shoeCat: S('paw', 'grab', 'ちゃぷ……きゅっ', '足首を、つかまれた', [], 'waterRise'),
  beddingOnee: S('feather', 'feather', 'ふわっ……', 'カーテンの中へ、引き入れられた', [], 'curtainOut'),
  powderImp: S('bubble', 'rain', 'ぽんぽんっ♡', '粉まみれにされた', [], 'heartPop'),
  jewelSeer: S('star', 'pillar', 'きらり……', '宝石の光に、射抜かれた', [], 'sigStrike'),
  rougeVampire: S('bat', 'stamp', 'ばさっ……ちゅっ', '紅の跡を、つけられた', [], 'kissLayer'),
  tapeCat: S('ribbon', 'wave', 'しゅるるっ♡', 'くるっと、採寸された', [], 'curtainOut'),
  windupLady: S('ribbon', 'feather', 'くるくる……', 'おめかしされた', [], 'heartPop'),
  nailArtist: S('petal', 'grab', 'ぴとっ♡', '手を、取られた', [], 'heartPop'),
  ferryCaptain: S('bell', 'notes', 'ぼーっ……', '舟に、乗せられた', [], 'heartPop'),
  roseWitch: S('petal', 'feather', 'はらり……', '花びらに、包まれた', [], 'kissLayer'),
  wrapBunny: S('ribbon', 'grab', 'しゅるっ', 'リボンに、からまった', [], 'curtainOut'),
  railingGal: S('sole', 'stomp', 'ぶらん♡', '脚に、通せんぼされた', [], 'thud'),
  flowerWolf: S('paw', 'drop', 'がばっ♡', '飛びつかれた', [], 'landLight'),
  parasolSuccubus: S('moon', 'feather', 'くるり……', '手まねきに、引き寄せられた', [], 'sigStrike'),
  // ---- もと仲間の 4 人（2026-12-31）----  連れもどす・元気になる・ころぶ・引き寄せるは、その子のしくみの側（battle/girls/four/）
  maidAlly: S('ribbon', 'feather', 'きゅっ♡', '手を引かれて、来た道をもどった', [], 'curtainOut'),
  gyaruAlly: S('star', 'cards', 'パシャッ♡', '負け顔を、撮られた', [], 'heartPop'),
  chinaAlly: S('streak', 'stomp', 'ひゅっ', '足を、払われた', [], 'thud'),
  loverAlly: S('bell', 'notes', 'ちりん……', '鈴の音に、呼ばれた', [], 'heartPop')
};

// 部位ごとの、表に無い子の型
const BY_ATTR = {
  mouth: S('lips', 'rain', 'ちゅっ♡', 'キスに、打たれた', [st('gazeLocked', 1)], 'kissLayer'),
  bust: S('heart', 'wave', 'むにゅっ♡', '胸に、のまれた', [{ do: 'pull', n: 1 }], 'pafuDrain'),
  hip: S('peach', 'drop', 'どすんっ♡', 'お尻に、敷かれた', [st('pinned', 1)], 'dokkan'),
  foot: S('sole', 'stomp', 'ふみっ♡', '踏みつけられた', [st('footTamed', 2)], 'thud'),
  hand: S('hand', 'grab', 'きゅっ♡', 'つかまった', [st('handLed', 2)], 'heartPop')
};

/** その子の型（表に無ければ、部位から） */
export function strikeStyleOf(speciesId, attr = null) {
  return STRIKE_STYLES[speciesId] ?? BY_ATTR[attr] ?? BY_ATTR.bust;
}
