// File: src/data/duoPlays.js
// 二人の連携行動（チャームポイントの組み合わせごとの「段取り」）。battle/combatDuo.js が演じる。
//   組み合わせ技（combatCombo）のうち、固有・まとまりの技でないものは、この段取りで動く。
//   lead：気を引く役の部位／strike：本命の部位（同じ部位どうしは、どちらでもよい）
//   beats：本番の前の段取り。{ at：秒, who：'lead'|'strike'|'both', act：動き（combatDuo.duoBeat）, say：台詞 }
//     act：sway（胸を揺らす）・showHip（お尻を振る）・legShow（脚を組み替える）・blowKiss（投げキッス）・wave（指で手招き）
//          behind（背後へ回り込む）・front（正面へ）・sides（二人で左右へ）・frontBack（前と後ろへ）
//          blindfold（手で目隠し）・trip（足払い）・grabHand（伸ばした手をつかむ）・bury（胸に顔をうずめさせる）・sit（お尻で座り込む）
//   order：連撃の順番（L：気を引く役・S：本命）。motif：連撃の演出（battle/finisherFx.js の型）
//   texts：一撃ごとの言葉（順番どおり）／finish：決めの台詞
//   mark：成功させられたときに刻まれる永続デバフ（1〜5 段。balance.js の duo）
const P = (o) => o;

export const DUO_PLAYS = {
  // ---- 同じ部位どうし ----
  'mouth+mouth': P({
    name: '両耳ささやき責め', lead: 'mouth', strike: 'mouth', attr: 'mouth', shapes: ['lips', 'heartLine'],
    beats: [
      { at: 0.2, who: 'both', act: 'sides', say: 'みぎ、もーらい♡' },
      { at: 0.9, who: 'strike', act: null, say: 'ひだりは、わたし♡' },
      { at: 1.5, who: 'lead', act: null, say: '……ふぅ～っ♡' }
    ],
    order: 'LSLSLSLS', motif: { lead: 'whisper', strike: 'whisper' },
    texts: ['右から……ふぅ♡', '左から……ちゅ♡', 'ぞくぞくする？♡', '耳、まっかだよ♡', 'れろ……♡', 'ないしょ……♡', 'ふたりの声しか、聞こえないね♡', 'ちゅぷ……♡'],
    finish: '「「両耳、もう……わたしたちのもの♡」」',
    mark: { id: 'earAche', label: '両耳疼き', desc: '耳もとで囁かれると、体がうずいて力が抜ける' }
  }),
  'bust+bust': P({
    name: '前後ぱふぱふ・おっぱい牢獄', lead: 'bust', strike: 'bust', attr: 'bust', shapes: ['heart', 'bubble'],
    beats: [
      { at: 0.2, who: 'both', act: 'frontBack', say: '前から、いらっしゃい♡' },
      { at: 0.9, who: 'strike', act: null, say: '後ろからも、むにゅっ♡' },
      { at: 1.5, who: 'lead', act: 'bury', say: 'ほら、どこにも逃げ場はないよ♡' }
    ],
    order: 'LSLSLS', motif: { lead: 'squeeze', strike: 'hug' },
    texts: ['むにゅ♡', 'ぎゅむっ♡', '前から♡', '後ろから♡', '息、できる？♡', 'ぱふぱふ♡'],
    finish: '前も後ろも、おっぱいでいっぱい……♡',
    mark: { id: 'pafuPrison', label: 'おっぱい牢獄の記憶', desc: '胸に挟まれると、自分から沈み込んでしまう' }
  }),
  'hip+hip': P({
    name: '左右ヒップ・サンドプレス', lead: 'hip', strike: 'hip', attr: 'hip', shapes: ['heart', 'star'],
    beats: [
      { at: 0.2, who: 'both', act: 'sides', say: 'おしりで、はさんであげる♡' },
      { at: 1.0, who: 'lead', act: 'showHip', say: 'ほら、こっちのおしりも見て♡' },
      { at: 1.6, who: 'strike', act: 'showHip', say: 'こっちもだよ♡' }
    ],
    order: 'LSLSLS', motif: { lead: 'muchi', strike: 'crush' },
    texts: ['むぎゅっ♡', 'ずしっ♡', '右から♡', '左から♡', 'ぐりぐり♡', 'ぺちゃんこ♡'],
    finish: 'おしりとおしりで、ぺちゃんこ♡',
    mark: { id: 'hipSandwich', label: 'おしり挟まれ癖', desc: 'お尻に挟まれると、そのまま動けなくなる' }
  }),
  'foot+foot': P({
    name: '両足ふみふみ・脚かせ', lead: 'foot', strike: 'foot', attr: 'foot', shapes: ['heart', 'ribbon'],
    beats: [
      { at: 0.2, who: 'lead', act: 'trip', say: 'えいっ♡ 足もと、お留守～♡' },
      { at: 0.9, who: 'both', act: 'sides', say: '右足は、わたしね♡' },
      { at: 1.5, who: 'strike', act: 'legShow', say: '左足は、わたし♡ ……ほら、脚かせ♡' }
    ],
    order: 'LSLSLSL', motif: { lead: 'stomp', strike: 'stomp' },
    texts: ['ふみっ♡', 'ぐりっ♡', 'ふみふみ♡', 'すりすり♡', 'からめちゃう♡', 'ぎゅっ♡', 'ふたりで、ぐりぐり♡'],
    finish: 'ふたりの足で、とろとろ……♡',
    mark: { id: 'stompedHabit', label: '踏まれたがり', desc: '足で踏まれると、自分から体を差し出してしまう' }
  }),
  'hand+hand': P({
    name: '羽交い締め・四本の手', lead: 'hand', strike: 'hand', attr: 'hand', shapes: ['petal', 'heart', 'star'],
    beats: [
      { at: 0.2, who: 'lead', act: 'behind', say: 'うしろから、腕……つーかまえた♡' },
      { at: 0.9, who: 'strike', act: 'front', say: '動けないね？♡ じゃあ、わたしが触る番♡' },
      { at: 1.5, who: 'strike', act: 'wave', say: 'こちょこちょ……覚悟してね♡' }
    ],
    order: 'SSLSSLS', motif: { lead: 'hug', strike: 'fingers' },
    texts: ['こちょ♡', 'つー♡', 'くりっ♡', '腕、離さないよ♡', 'すりすり♡', 'にぎにぎ♡', 'ほらほら♡'],
    finish: '四本の手で、ぜんぶ搾りきった♡',
    mark: { id: 'tickleWeak', label: 'くすぐり弱り', desc: '体を押さえられると、くすぐったさで力が抜ける' }
  }),

  // ---- 違う部位どうし ----
  'bust+hand': P({
    name: 'ゆさゆさ陽動・背後の手', lead: 'bust', strike: 'hand', attr: 'hand', shapes: ['heart', 'star'],
    beats: [
      { at: 0.2, who: 'lead', act: 'sway', say: 'ねえ……こっち、見て？♡ ゆさっ、ゆさっ♡' },
      { at: 1.0, who: 'lead', act: 'sway', say: 'ふふ、目が離せないね♡' },
      { at: 1.7, who: 'strike', act: 'behind', say: '……その隙に、うしろから♡ つかまえた♡' }
    ],
    order: 'SSLSSS', motif: { lead: 'squeeze', strike: 'harvest' },
    texts: ['手で、すりすり♡', 'ここから吸っちゃう♡', 'ゆさゆさ♡ よそ見しないの♡', 'にぎにぎ♡', '指で、つー♡', 'ぜんぶ手のひらに♡'],
    finish: '胸に見とれてる間に、ぜんぶ手で搾っちゃった♡',
    mark: { id: 'swayTrap', label: '揺れに釘付け', desc: '胸が揺れると目を奪われ、背後の気配に気づけない' }
  }),
  'bust+mouth': P({
    name: '谷間の囁き', lead: 'bust', strike: 'mouth', attr: 'mouth', shapes: ['heart', 'lips', 'bubble'],
    beats: [
      { at: 0.2, who: 'lead', act: 'bury', say: 'はい、おっぱいの中にどうぞ♡' },
      { at: 1.0, who: 'strike', act: 'behind', say: '顔、うずめてる間に……耳、もらうね♡' },
      { at: 1.6, who: 'strike', act: null, say: 'ふぅ～……♡' }
    ],
    order: 'LSSLSS', motif: { lead: 'squeeze', strike: 'whisper' },
    texts: ['むにゅ♡', 'ふぅ……♡', 'ちゅ♡ 耳たぶ♡', 'ぎゅ～♡', 'れろ……♡', '何も見えない、何も聞こえない♡'],
    finish: '谷間と囁きで、とろとろ……♡',
    mark: { id: 'cleavageWhisper', label: '谷間の囁き癖', desc: '胸にうずもれると、耳もとの声に逆らえない' }
  }),
  'hip+mouth': P({
    name: '押さえ込み・上からのキス', lead: 'hip', strike: 'mouth', attr: 'mouth', shapes: ['heart', 'lips'],
    beats: [
      { at: 0.2, who: 'lead', act: 'sit', say: 'よいしょ……♡ おしりで、押さえちゃう♡' },
      { at: 1.0, who: 'strike', act: 'front', say: '動けないなら……ちゅー、し放題だね♡' }
    ],
    order: 'LSSLSS', motif: { lead: 'press', strike: 'kiss' },
    texts: ['ずしっ♡', 'ちゅっ♡', 'ちゅぅ♡', 'まだ重い？♡', 'んむ……♡', 'ちゅるっ♡'],
    finish: '下はおしり、上はキス……もう、逃げられないね♡',
    mark: { id: 'pinnedKiss', label: '押さえ込みキス癖', desc: '押さえつけられると、唇を差し出してしまう' }
  }),
  'foot+mouth': P({
    name: '踏まれながらの囁き', lead: 'foot', strike: 'mouth', attr: 'mouth', shapes: ['heart', 'heartLine', 'ribbon'],
    beats: [
      { at: 0.2, who: 'lead', act: 'trip', say: 'はい、転んで♡' },
      { at: 0.9, who: 'lead', act: 'legShow', say: '踏んであげる……ぐりっ♡' },
      { at: 1.5, who: 'strike', act: 'behind', say: '踏まれてる顔、すっごくかわいい……耳もとで、教えてあげる♡' }
    ],
    order: 'LSLSLS', motif: { lead: 'stomp', strike: 'whisper' },
    texts: ['ぐりっ♡', '踏まれて、うれしいの？♡', 'ふみふみ♡', 'ほら、もっと踏んでって♡', 'ぐりぐり♡', 'ないしょ……♡'],
    finish: '踏まれて、囁かれて……もう、どっちも気持ちいいね♡',
    mark: { id: 'stepWhisper', label: '踏まれ囁かれ癖', desc: '踏まれながら囁かれると、言いなりになる' }
  }),
  'hand+mouth': P({
    name: 'だーれだ・目隠しキッス', lead: 'hand', strike: 'mouth', attr: 'mouth', shapes: ['lips', 'heart'],
    beats: [
      { at: 0.2, who: 'lead', act: 'behind', say: '……うしろ、失礼♡' },
      { at: 0.7, who: 'lead', act: 'blindfold', say: 'だーれだ♡' },
      { at: 1.5, who: 'strike', act: 'front', say: '見えないなら……どこにキスされるか、わからないね♡' }
    ],
    order: 'SSLSSS', motif: { lead: 'fingers', strike: 'kiss' },
    texts: ['ちゅっ♡ ……どこだと思う？♡', 'ちゅ♡', 'こっちかも♡', '目隠し、外さないよ♡', 'ちゅぅ♡', 'んむっ♡'],
    finish: 'ぜんぶ見えないまま、キスで吸われちゃったね♡',
    mark: { id: 'blindKiss', label: '目隠しキスの疼き', desc: '目をふさがれると、どこからでも唇を待ってしまう' }
  }),
  'bust+hip': P({
    name: '埋もれて、潰されて', lead: 'bust', strike: 'hip', attr: 'hip', shapes: ['heart', 'bubble', 'star'],
    beats: [
      { at: 0.2, who: 'lead', act: 'bury', say: 'はい、前は見えません♡' },
      { at: 1.0, who: 'strike', act: 'behind', say: 'じゃあ、うしろから……♡' },
      { at: 1.6, who: 'strike', act: 'sit', say: 'どすんっ♡' }
    ],
    order: 'LSLSLS', motif: { lead: 'squeeze', strike: 'crush' },
    texts: ['むにゅ♡', 'ずしっ♡', '前は胸♡', 'うしろはおしり♡', 'ぎゅむっ♡', 'ぺちゃんこ♡'],
    finish: '胸に埋もれて、おしりに潰されて……しあわせだね♡',
    mark: { id: 'buriedCrushed', label: '埋もれ潰され癖', desc: '視界をふさがれると、うしろからの重みに抗えない' }
  }),
  'bust+foot': P({
    name: '抱きしめ・脚がらめ', lead: 'bust', strike: 'foot', attr: 'foot', shapes: ['heart', 'ribbon'],
    beats: [
      { at: 0.2, who: 'lead', act: 'front', say: 'ぎゅ～って、してあげる♡' },
      { at: 0.8, who: 'lead', act: 'bury', say: 'むにゅ……♡ あったかいでしょ？' },
      { at: 1.5, who: 'strike', act: 'behind', say: 'その間に、脚……からめとっちゃお♡' }
    ],
    order: 'LSLSSL', motif: { lead: 'hug', strike: 'stomp' },
    texts: ['ぎゅっ♡', 'すりっ♡', 'むにゅ♡', 'からめた♡', 'ほどけないね♡', 'ぎゅ～♡'],
    finish: '上は胸、下は脚……もう、ほどけないよ♡',
    mark: { id: 'entangled', label: '絡め取られ癖', desc: '抱きしめられると、脚まで絡め取られてしまう' }
  }),
  'foot+hip': P({
    name: '見せつけ・足払い・座り込み', lead: 'hip', strike: 'foot', attr: 'hip', shapes: ['heart', 'star', 'ribbon'],
    beats: [
      { at: 0.2, who: 'lead', act: 'showHip', say: 'ふりっ、ふりっ♡ ……見てるね？♡' },
      { at: 1.0, who: 'strike', act: 'trip', say: 'はい、足もと～♡' },
      { at: 1.6, who: 'lead', act: 'sit', say: '転んだところに……どすんっ♡' }
    ],
    order: 'LSLSLS', motif: { lead: 'crush', strike: 'stomp' },
    texts: ['ずしっ♡', 'ふみっ♡', 'むぎゅ♡', 'ぐりっ♡', '起き上がれない？♡', 'ぺちゃんこ♡'],
    finish: 'お尻に見とれて、転んで、潰されて……かわいい♡',
    mark: { id: 'trippedSat', label: '転ばされ癖', desc: 'お尻に見とれると、足もとがおろそかになる' }
  }),
  'hand+hip': P({
    name: '突き出し・伸びた手を捕まえて', lead: 'hip', strike: 'hand', attr: 'hand', shapes: ['heart', 'star'],
    beats: [
      { at: 0.2, who: 'lead', act: 'showHip', say: 'ほら……触りたいでしょ？♡ ふりっ♡' },
      { at: 1.0, who: 'strike', act: 'grabHand', say: '……あ、手が伸びた♡ つーかまえた♡' },
      { at: 1.6, who: 'strike', act: 'behind', say: 'その手から、ぜんぶ吸ってあげる♡' }
    ],
    order: 'SLSSLS', motif: { lead: 'muchi', strike: 'harvest' },
    texts: ['にぎにぎ♡', 'むちっ♡', '指から吸っちゃう♡', 'すりすり♡', '触りたかったんだよね♡', 'ぎゅっ♡'],
    finish: '伸ばしたその手……ぜんぶ、わたしたちのもの♡',
    mark: { id: 'reachRegret', label: '伸ばした手の疼き', desc: '見せつけられると、思わず手を伸ばしてしまう' }
  }),
  'foot+hand': P({
    name: 'つまずかせ・撫でまわし', lead: 'foot', strike: 'hand', attr: 'hand', shapes: ['heart', 'petal', 'ribbon'],
    beats: [
      { at: 0.2, who: 'lead', act: 'legShow', say: '脚、きれいでしょ？♡ ……よそ見した♡' },
      { at: 0.9, who: 'lead', act: 'trip', say: 'えいっ♡' },
      { at: 1.5, who: 'strike', act: 'behind', say: '転んだところを……なでなで♡' }
    ],
    order: 'LSSLSS', motif: { lead: 'stomp', strike: 'fingers' },
    texts: ['すりっ♡', 'なでなで♡', 'つー♡', 'ふみっ♡', 'こちょ♡', 'ぜんぶ撫でちゃう♡'],
    finish: '転んで、撫でられて……もう、立てないね♡',
    mark: { id: 'stumbleStroke', label: 'つまずき撫でられ癖', desc: '脚に見とれると転び、撫でられると立てなくなる' }
  })
};

/** 二人の部位から、段取りを選ぶ（部位は並べ替えて引く） */
export function duoPlayOf(attrA, attrB) {
  const key = [attrA, attrB].sort().join('+');
  const play = DUO_PLAYS[key];
  return play ? { ...play, id: play.mark.id, key } : null;
}

export const DUO_MARKS = Object.fromEntries(Object.values(DUO_PLAYS).map((p) => [p.mark.id, { ...p.mark, attrs: [p.lead, p.strike] }]));
