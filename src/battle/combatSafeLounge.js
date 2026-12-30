// File: src/battle/combatSafeLounge.js
// セーフティルームのエロ味方（2026-12-14）
//   場所は、ボス戦の前のセーフティルーム（2026-12-30。docs/safe-room.md。dungeon/explore/haven.js が、exp.safeRoom に島の上 { x, y, w, h } を入れる。ほかの階では null で、何も起きない）
//   主人公がセーフティルームに入ると、連れているエロ味方も部屋に入って、くつろぐ（ひとこと・しぐさ）。
//   しばらくいると、部屋ごとに 1 回、ひとりが誘ってくる（会話 → 選択肢）：
//     メイド＝膝枕・ギャル＝胸で添い寝・チャイナ＝マッサージ・恋人ねこちゃん＝いちゃいちゃ。
//   乗る：結界の中では果てられない。我慢をぜんぶほどかれて「限界」に入り（combatLimit.js の enterLimit）、絶頂ゲージも少し削られたまま、
//         冒険を続けることになる（限界のあいだ、セーフティルームでも我慢は戻らない）。自分から甘えた：堕ち度（fallSting）・その子のウェブ・印。
//   断る：すねるだけ（何も起きない）。……でも、本音を言い当てられて、惜しい。
//   黙っている：されるがまま（乗ったのと同じだけ失う。堕ち度は上がらない）。
//   拘束・その子のシーン・ほかの選択肢・果てる最中には始まらない。会話の途中で条件がくずれたら、取りやめ（あとで、もう一度）。
//   数値は balance.safeRoom.lounge
import { chebyshev } from '../dungeon/gridMath.js';
import { LEWD_ALLIES } from '../data/lewdAllies.js';
import { pickSafe } from '../core/util.js';

const LB = (c) => c.B.safeRoom?.lounge ?? {};
/** 部屋の中か（部屋が無ければ、いつも外） */
const inRoom = (ex, x, y) => { const r = ex?.safeRoom; return Boolean(r) && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h; };
const heroIn = (ex) => Boolean(ex?.hero) && inRoom(ex, ex.hero.tx, ex.hero.ty);
export const LOUNGE_ASK = 'allyLoungeAsk';

/**
 * その子ごとの、くつろぎとイベント（主人公は話さない。気持ちは女の子が代弁する）
 *   branch：進むウェブの枝（combatLewdAlly.js の BRANCH_OF と同じ名前）・se：乗ったときの音・after：乗ったあとの、果てさせない宣言
 */
export const LOUNGE = {
  maidAlly: {
    name: '膝枕', branch: 'doting', se: 'pamperPat', se2: 'sweetWhisper',
    lounge: ['（床にハンカチを広げて、ちょこんと正座している）', 'ふぅ……ここなら、だれにも邪魔されませんね♡', '（膝の上を、ぽんぽんと叩いている）', 'ご主人様、お茶をどうぞ。……少し、休みましょう？'],
    talk1: ['ご主人様、ずっと張りつめたお顔……。……ここなら、ゆるめても大丈夫ですよ？', '（膝の上のエプロンを、すっと整えた）', 'お疲れでしょう？ ……ここでは、肩の力を抜いてくださいね', '（ご主人様の髪の乱れを、そっと指で直した）', 'さっきまで、たくさん誘われていましたね。……見ていましたよ'],
    talk2: ['……ほんとうは、横になりたいって、お顔に書いてあります♡', '膝枕、いかがですか？ ……耳かきも、して差しあげます♡', '目が、わたしの膝に吸いよせられていますよ？ ……ふふ', '負けたくないのに、休みたい。……両方、お顔に出ています', '横になったら、もう起きたくなくなりますよ？ それでも、いいんです'],
    intro: ['ご主人様……わたしの膝、あいてますよ？ ……頭、のせてください♡', 'どうぞ、ご主人様。……ここに、頭を♡ 今日だけは、ぜんぶ甘えていいんです', '膝、あたためておきました。……ご主人様のための場所です', 'いい子は、ちゃんと休むものですよ？ ……さあ、こちらへ'],
    acceptLabel: '膝に頭をのせる', resistLabel: '断る（休まない）',
    accept: ['はい、いい子です♡ ……ゆっくり、ゆっくり、ほどいてさしあげますね', 'はい、よくできました♡ ……髪、撫でてさしあげますね', '頭、重たくて素敵です。……もう、ぜんぶ預けてください', 'ふふ、お耳まで真っ赤です。……もう、何も考えなくていいですよ'],
    after: ['……あ、だめですよ？ ここでは、出させてあげません♡ ……続きは、外で、ね？', 'お顔、とろとろです♡ ……このまま、冒険に戻りましょうね。我慢は、ぜんぶ、わたしの膝に置いていって♡', 'ほどけたお顔のまま、行ってらっしゃいませ。……外の子たちが、お待ちですよ', '我慢は、もうわたしの膝の上です。……取りに戻ってきても、いいんですよ？'],
    resist: ['むぅ……。せっかく、あたためておいたのに', '……わかりました。ご主人様は、がんばり屋さんですものね', 'そうですか……では、膝はあたためたまま、お待ちしていますね', '……かしこまりました。お顔は、少し残念そうですけれど'],
    regret: ['……ほんとは、のせたかったくせに。ご主人様の目、ずっと膝を見てましたよ？', '（膝の上を、さみしそうに撫でている）', '断ったあと、ため息をつきましたね？ ……聞こえていましたよ', '（ハンカチをたたみ直しながら、ちらちらとこちらを見ている）'],
    timeout: ['……黙っているのは、「はい」ですよね？ ……失礼します♡', 'お返事がないので……頭、のせてしまいますね♡', '迷っているお顔も、かわいいです。……では、失礼して'],
    chime: ['わたしの膝も、あとで……ですよ？', '（ちいさく、むぅ……とほおをふくらませている）', '……ご主人様、そのお顔、わたしの膝でも見せてくださいね', '（エプロンのすそを、きゅっとにぎっている）']
  },
  gyaruAlly: {
    name: '胸で添い寝', branch: 'bust', se: 'featherHug', se2: 'bustRub',
    lounge: ['（床にごろんと寝ころんで、足をぱたぱたさせている）', 'ここ、女の子入ってこないの？ 最高じゃん〜', '（胸を床にのせて、ほおづえをついている）', 'ねえおにーさん、こっち来て寝よ〜？'],
    talk1: ['おにーさん、肩ガチガチじゃん。……ずっと気ぃ張ってたんだ？', 'ふぁ〜……ねむ。……あ、おにーさんも眠い顔してる笑', 'ここ来ると、みんな顔ゆるむんだよね〜。おにーさんも笑', '（胸の上で腕を組んで、こっちをじーっと見ている）', 'さっき、めっちゃ吸われてたっしょ？ 見てたし'],
    talk2: ['ねえ、ここ（胸をぽよんと持ちあげて）、枕にしていいよ？ ……顔、もう向いてるし♡', '添い寝してあげる♡ ……ぎゅーって、はさんで寝かしてあげる', 'さっきから、視線ずっと下なんだけど笑 ……わかりやす', '負けたくないけど、うずまりたい〜って顔。かわいすぎ', 'ねむいなら、ここで寝ちゃえば？ ……ふかふかだよ？'],
    intro: ['ほら、おいで？ おっぱい枕、今日だけタダにしたげる♡', 'うずまっていいよ〜？ ……見てるだけで、もう顔とろけてるし♡', 'ほら、ぽふってしていいよ？ ……我慢とか、いらないし', '今だけ特別ね？ おっぱい枕、予約なしでどーぞ♡'],
    acceptLabel: '胸に顔をうずめる', resistLabel: '断る（起きている）',
    accept: ['はい、ぎゅ〜♡ ……あったかいでしょ？ 寝ていいよ〜', 'ん、いらっしゃ〜い♡ ……頭、重っ笑 でもいいよ', 'ほら、もっと奥まで顔うずめなって。……ふふ、素直', 'よしよし、がんばったね〜。……ここでは、なんもしなくていいよ'],
    after: ['……あ、ビクってした♡ でも、だーめ。ここで出したら、もったいないじゃん？ 外で、ね♡', 'ほら、とろけ顔のまま起きて〜♡ ……我慢ゼロで冒険とか、マジでウケる', '起きた？ ……顔、まだ真っ赤なんだけど笑 外で倒れないでね〜', 'うちの胸に、我慢ぜーんぶ置いてったね♡ ……外で、どうなるかな〜'],
    resist: ['え〜、ノリわる〜。……せっかくあっためといたのに', 'ふ〜ん。……ま、いいけど', 'は〜い、強がり〜。……顔はうずまりたいって言ってるけど', 'ちぇ〜。じゃ、うちひとりで寝よっと'],
    regret: ['……顔、ずっとこっち見てたくせに笑 ほんとは、うずまりたかったんでしょ？', '（胸を両腕でよせて、「もったいな〜」とつぶやいている）', '断ったあと、めっちゃこっち見てんじゃん笑', '（ごろんと寝返りをうって、「あーあ」と伸びをしている）'],
    timeout: ['返事ないってことは、OKってことね♡ ……えいっ', '黙ってる〜？ じゃ、うちから行っちゃお♡', 'はい時間切れ〜。ぎゅ〜っ♡'],
    chime: ['え〜いいな〜、次うちね♡', '（スマホみたいな手鏡で、こっそり撮っている）', 'いいな〜。おにーさん、うちにも同じ顔してね？', '（ほおをふくらませて、胸の前で腕を組んでいる）']
  },
  chinaAlly: {
    name: 'ほぐしのマッサージ', branch: 'massage', se: 'rub', se2: 'chinaGong',
    lounge: ['（床で開脚して、ぺたーっと胸を床につけている）', 'ふぁ〜あ……ここ、静かでいいね', '（指をぽきぽき鳴らして、こちらの背中を見ている）', '勇者くん、肩、カチカチでしょ。見ればわかる笑'],
    talk1: ['はい勇者くん、そこ座って。……顔、疲れきってるよ笑', '（こちらの肩を、指でつん、とつついた）', 'ほら、首まわして？ ……ぜんぜん回ってないじゃん笑', '（手のひらをこすり合わせて、あたためている）', 'あっちこっちで吸われて、体ガチガチだね〜'],
    talk2: ['ここなら邪魔、入らないし。……ほぐしてあげよっか？ 全身♡', '「ほぐされたい」って、背中に書いてある笑 ……知ってる知ってる', '断る理由、探してる顔だね〜。……見つからないでしょ笑', 'うつぶせになりたいって、腰が言ってるよ？', 'ほぐれたら、もう戻れないかもね〜。……それでもいいって顔してる'],
    intro: ['ほら、うつぶせ。……おねえさんの、とっておきのマッサージ♡', '寝ころがるだけでいいよ〜。……あとは、ぜんぶ、わたしの指がやったげる♡', 'はい、ここに寝そべって〜。……おねえさんの指、すごいよ？', 'ちょっとだけ、ほぐされてみない？ ……ちょっとで済むかは、知らないけど笑'],
    acceptLabel: 'うつぶせになる', resistLabel: '断る（起きている）',
    accept: ['はいは〜い、力抜いて〜♡ ……抜けちゃうね、全部', 'いい子いい子〜。……はい、背中から、じっくりね', 'うわ、ほんとにカチカチ。……おねえさんに任せて〜', 'ふふ、もう力が抜けてきた。早いね〜'],
    after: ['はい、そこまで〜♡ ……出させないよ？ ここ、結界の中だし笑 続きは外で、勝手にどうぞ', 'あ〜あ、とろっとろ。……我慢、ぜんぶほぐしちゃった♡ そのまま歩けるかな〜？', 'はい、とろとろ一丁あがり〜。外までもつかな〜？ 笑', '我慢、ぜんぶ指で溶かしちゃった♡ 続きは外の子に搾ってもらいな？'],
    resist: ['え〜、ケチ。……せっかく指、あっためたのに', 'はいはい、がんばれ〜。……ムダだけど笑', 'え〜、もったいな。……肩、あとで泣くよ？ 笑', 'ふーん、強がっちゃって。……ま、また来なよ'],
    regret: ['……背中、まだこっち向けたがってるよ？ 笑', '（指をわきわき動かして、「惜しいね〜」と笑っている）', '断ったわりに、首こきこき鳴らしてんじゃん笑', '（指をぽきっと鳴らして、「またね〜」と手をふっている）'],
    timeout: ['はい、無言は OK ね〜。……ぐいっ♡', '無言ってことは、おまかせコースね〜♡', 'はい、考える時間しゅーりょー。うつぶせ〜'],
    chime: ['お〜、いいね〜。見てよ', '（にやにやしながら、指を鳴らしている）', 'お、気持ちよさそ〜。次、わたしの番ね', '（ひじをつきながら、「ふ〜ん」と横目で見ている）']
  },
  loverAlly: {
    name: 'いちゃいちゃ', branch: 'love', se: 'catPurr', se2: 'kissAir',
    lounge: ['（ハートのクッションを抱いて、床にぺたんと座っている）', 'ふたりきり……じゃないけど、ふたりきりみたい♡', '（こちらの膝に、しっぽをくるりと巻きつけている）', 'ダーリン、ここ、安心する……にゃ♡'],
    talk1: ['ダーリン、ここなら、ほかの子に見られないね……♡', '（指をからめてきて、にぎにぎしている）', 'ダーリン、ずっとがんばってたね。……ここでは、わたしだけのダーリンだよ', '（ダーリンの肩に、ほおをすりすりしている）', 'ほかの子にいっぱい吸われて……ちょっと、やきもちだにゃ'],
    talk2: ['ずっと、ほかの子ばっかり見てたでしょ。……いまは、わたしだけ見て？', 'ダーリンの顔、「ぎゅってしたい」って言ってる♡ ……わたしも、だよ', '負けたくないって顔してるのに、手はわたしをつかんでるよ？', 'ねえ、ちゅーしたいって思ったでしょ。……わかるもん', 'くっつきたいの、ダーリンもでしょ？ ……隠さなくていいよ'],
    intro: ['ねえ、ダーリン……いちゃいちゃ、しよ？ 恋人なんだから♡', 'ぎゅって、して？ ……ちゅーも、いっぱい、しよ♡', 'こっち来て、ダーリン。……今だけ、ぜんぶわたしのもの', '恋人の時間だよ？ ……いっぱい、ぎゅってしよ♡'],
    acceptLabel: 'いちゃいちゃする', resistLabel: '断る（あとで）',
    accept: ['ほんと!? ……えへへ、すき、すき、だいすき♡', 'やった♡ ……ダーリン、ぎゅーってして？', 'えへへ、つかまえた。……もう、離さないにゃ', 'ダーリンの心臓、どきどきしてる。……わたしも、だよ'],
    after: ['……あ、だめ。ここでは、果てさせてあげない♡ ……続きは、外でね？ がまんしてるダーリン、いちばんすき', 'とろとろのまま、行こ？ ……我慢、もう残ってないね♡ わたしのせい♡', '……ここではおあずけ。でも、すきはいっぱいあげたからね', 'ダーリン、とろとろだね。……外の子に取られないように、早く帰ってきてね'],
    resist: ['……そっか。……恋人なのに', 'ふーん。……ダーリンの、いじわる', '……いいもん。ダーリンのばか', 'あとで、って言ったよね？ ……ちゃんと覚えておくからね'],
    regret: ['……うそ。ダーリンの手、まだ、わたしの指、離してないよ？', '（しっぽをしゅんと垂らして、こちらの袖をつまんでいる）', '断った手、まだわたしの袖つかんでるよ？ ……かわいい', '（クッションに顔をうずめて、「ばか……」とつぶやいている）'],
    timeout: ['黙ってるの、ずるい。……じゃあ、わたしから、するね♡', '何も言わないなら、恋人の特権。……ちゅっ♡', '答えてくれないの？ じゃあ、ぎゅってしちゃうね'],
    chime: ['……ダーリン、その子ばっかり……', '（クッションを抱きしめて、じっと見ている）', 'ダーリン……わたしにも、その顔して？', '（しっぽで、ぺしぺしと床を叩いている）']
  }
};

export const safeLoungeMethods = {
  /** いまの部屋の、くつろぎの記録（部屋ごと。階が変わると新しい部屋） */
  loungeState() {
    const r = this.exp?.safeRoom;
    if (!r) return null;
    r.lounge ??= { t: 0, turn: -1, phase: null, done: false, retryAt: 0, said: {}, idleAt: {}, seq: 0 };
    return r.lounge;
  },

  /**
   * エロ味方の番（lewdAllyTurn から）：主人公がセーフティルームにいるあいだは、部屋に入って、くつろぐ。戻り値：この番を使ったか
   */
  safeLoungeAct(a, skip = null) {
    const ex = this.exp;
    if (!heroIn(ex) || this.defeated) return false;
    const id = a.adv?.lewdAlly;
    const T = LOUNGE[id];
    if (!T) return false;
    const L = this.loungeState();
    const turn = ex.turnCount ?? 0;
    if (L.turn !== turn) { L.turn = turn; L.t += 1; this.safeLoungeTick(L, turn); }
    if (a === skip) return true;
    const hero = ex.hero;
    // 部屋の外：主人公のそばの、空いている部屋のマスへ
    if (!inRoom(ex, a.tx, a.ty)) {
      const spot = this.loungeSpot(a);
      const x0 = a.tx;
      const y0 = a.ty;
      if (!(spot && ex.stepTowardTile(a, spot.x, spot.y))) ex.stepTowardUnit(a, hero);
      // 2026-12-14：段差などで歩いて入れないと、部屋の外で止まったままだった。3 ターン動けなければ、部屋の空きマスへふわっと移る
      a.loungeStuck = a.tx === x0 && a.ty === y0 ? (a.loungeStuck ?? 0) + 1 : 0;
      if (spot && a.loungeStuck >= 3) {
        a.loungeStuck = 0;
        a.moveTo(spot.x, spot.y);
        ex.emit('unitStep', a);
        const b = this.body(a);
        this.fx({ type: 'burst', x: b.x, y: b.y, shapes: ['heart', 'dot'], colors: ['#ff9fd0', '#ffffff'], count: 8, speed: [20, 60], size: [3, 6], life: 0.8, gravity: -20 });
      }
      return true;
    }
    // 部屋の中：くつろぐ（イベントの最中は、主人公のほうを向いて待つ）
    a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
    if (L.phase) return true;
    if (!L.said[id]) {
      L.said[id] = true;
      L.idleAt[id] = turn;
      this.loungeIdle(a, T, true);
      return true;
    }
    const C = LB(this);
    if (turn - (L.idleAt[id] ?? -99) >= (C.idleGapTurns ?? 4) && Math.random() < (C.idleChance ?? 0.25)) {
      L.idleAt[id] = turn;
      this.loungeIdle(a, T, false);
    }
    return true;
  },

  /** 部屋の中の、主人公にいちばん近い空きマス */
  loungeSpot(a) {
    const ex = this.exp;
    const r = ex.safeRoom;
    const hero = ex.hero;
    let best = null;
    let bestD = 99;
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (x === hero.tx && y === hero.ty) continue;
        if (!ex.map.isWalkable(x, y)) continue;
        const u = ex.unitAt(x, y);
        if (u && u !== a) continue;
        const d = chebyshev(x, y, hero.tx, hero.ty) * 10 + chebyshev(x, y, a.tx, a.ty);
        if (d < bestD) { bestD = d; best = { x, y }; }
      }
    }
    return best;
  },

  /** くつろぐ：ゆるい台詞と、小さなハート */
  loungeIdle(a, T, first) {
    const C = LEWD_ALLIES[a.adv.lewdAlly];
    const vis = this.exp.map.isVisible(a.tx, a.ty);
    this.speak(a, pickSafe(T.lounge), { bubble: vis });
    if (!vis) return;
    const ab = this.body(a);
    const ah = this.head(a);
    if (first) this.emit('anim', { unit: a, tag: 'charm' });
    this.fx({ type: 'burst', delay: 0.1, x: ab.x, y: ah.y, shapes: ['heart', 'dot'], colors: [C?.ring ?? '#ff5fa8', C?.glow ?? '#ffe0ee', '#ffffff'], count: first ? 8 : 5, speed: [10, 40], size: [3, 6], life: 1.1, gravity: -30 });
    if (first) this.emit('se', { id: 'breathCalm', tx: a.tx, ty: a.ty, gain: 0.4, ally: true });
  },

  /** 1 ターンに 1 回：イベントの取りやめ・始まり */
  safeLoungeTick(L, turn) {
    const C = LB(this);
    if (C.enabled === false || L.done) return;
    // 誘いの画面が取りやめになった（前置きのあいだに捕まった など。答えは来ない）：あとで、もう一度
    if (L.phase === 'ask' && !this.choice && this.lewdAskPending?.skillId !== LOUNGE_ASK) this.loungeAbort(L, turn);
    if (L.phase === 'talk') {   // 会話が終わらないまま：必ず終わらせる。主人公が歩いて離れた：すぐ取りやめる
      const asker = this.exp.units.find((u) => u.adv?.lewdAlly === L.askerId), hero = this.exp.hero;
      const gone = !asker || (turn > L.startTurn && chebyshev(asker.tx, asker.ty, hero.tx, hero.ty) >= (C.leaveDist ?? 3));
      if (gone || turn - (L.startTurn ?? turn) > (C.talkTimeoutTurns ?? 40)) this.loungeAbort(L, turn);
    }
    if (L.phase || L.t < (C.askAfterTurns ?? 2) || turn < (L.retryAt ?? 0)) return;
    if (!this.loungeOk() || Math.random() >= (C.chance ?? 0.5)) return;
    const ex = this.exp;
    const here = this.lewdAllyUnits().filter((u) => inRoom(ex, u.tx, u.ty) && LOUNGE[u.adv.lewdAlly] && this.lewdRun(u.adv.lewdAlly));
    const a = pickSafe(here);
    if (a) this.safeLoungeStart(a, L, turn);
  },

  /** イベントを始められるか（拘束・シーン・ほかの選択肢・果てる最中は、しない） */
  loungeOk() {
    return heroIn(this.exp) && this.lewdCanTease() && !this.choice && !this.choiceBlocked?.() && !this.inviteSequence && !this.lewdAskPending;
  },

  loungeAbort(L, turn) {
    L.phase = null;
    L.askerId = null;
    L.seq += 1;   // 遅れて来る台詞を、無効にする
    L.retryAt = turn + (LB(this).retryTurns ?? 3);
  },

  /** 会話 → 選択肢 */
  safeLoungeStart(a, L, turn) {
    const ex = this.exp;
    const id = a.adv.lewdAlly;
    const T = LOUNGE[id];
    const C = LB(this);
    const seq = ++L.seq;
    L.phase = 'talk';
    L.startTurn = turn;
    L.askerId = id;
    // 主人公のとなりへ、道なりに 1 マスずつ歩いて来る（2026-12-31。前は、10 マス先からでも 1 手で滑ってきた）
    let walk = 0;
    if (chebyshev(a.tx, a.ty, ex.hero.tx, ex.hero.ty) > 1) {
      const near = this.loungeNear(a);
      if (near) walk = this.walkUnitTo(a, near.x, near.y);
    }
    const ok = () => L.seq === seq && L.phase === 'talk' && ex.units.includes(a) && this.loungeOk();
    const gap = C.talkGapSec ?? 1.6;
    // 打ち切りは、秒で（歩きつづけると、4 ターンは 1 秒ほどで過ぎて、最初の会話ばかりくり返していた）
    this.later(walk + gap * 2 + (C.talkSlackSec ?? 2.8), () => { if (L.seq === seq && L.phase === 'talk') this.loungeAbort(L, ex.turnCount ?? 0); });
    if (walk) this.later(walk, () => { if (ok()) this.safeLoungeOpen(a, T); }); else this.safeLoungeOpen(a, T);
    this.later(walk + gap, () => {
      if (!ok()) { if (L.seq === seq) this.loungeAbort(L, ex.turnCount ?? 0); return; }
      this.speak(a, pickSafe(T.talk2), { bubble: true });   // 主人公の気持ちを、言い当てる
      // ほかの子が部屋にいれば、ひとこと（やきもち・はやしたて）
      const other = this.lewdAllyUnits().find((u) => u !== a && inRoom(ex, u.tx, u.ty) && LOUNGE[u.adv.lewdAlly]);
      if (other) this.later(gap * 0.5, () => { if (L.seq === seq && ex.units.includes(other)) this.speak(other, pickSafe(LOUNGE[other.adv.lewdAlly].chime), { bubble: true }); });
      this.later(gap, () => {
        if (!ok()) { if (L.seq === seq) this.loungeAbort(L, ex.turnCount ?? 0); return; }
        a.choiceCooldown = 0;
        this.lewdAskPending = {
          skillId: LOUNGE_ASK, allyId: id, intro: pickSafe(T.intro), acceptLabel: T.acceptLabel, resistLabel: T.resistLabel,
          acceptLine: pickSafe(T.accept), resistLine: pickSafe(T.resist), timeoutLine: pickSafe(T.timeout)
        };
        if (!this.offerChoice(a, LOUNGE_ASK, (res) => this.safeLoungeAnswer(a, seq, res))) {
          this.lewdAskPending = null;
          this.loungeAbort(L, ex.turnCount ?? 0);
          return;
        }
        L.phase = 'ask';
      });
    });
    return true;
  },

  /** 会話の始まりのひとこと（主人公のほうを向いて） */
  safeLoungeOpen(a, T) {
    const hero = this.exp.hero, ab = this.body(a);
    a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
    this.speak(a, pickSafe(T.talk1), { bubble: true });
    this.emit('anim', { unit: a, tag: 'charm' });
    this.fx({ type: 'burst', delay: 0.1, x: ab.x, y: this.head(a).y, shapes: ['heart'], colors: [LEWD_ALLIES[a.adv.lewdAlly]?.ring ?? '#ff5fa8', '#ffffff'], count: 6, speed: [15, 50], size: [4, 7], life: 1.0, gravity: -40 });
  },

  /** 主人公のとなりの、部屋の中の空きマス */
  loungeNear(a) {
    const ex = this.exp;
    const hero = ex.hero;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = hero.tx + dx;
        const y = hero.ty + dy;
        if ((!dx && !dy) || !inRoom(ex, x, y) || !ex.map.isWalkable(x, y)) continue;
        const u = ex.unitAt(x, y);
        if (!u || u === a) return { x, y };
      }
    }
    return null;
  },

  /** 選択肢の説明（lewdChoiceNotes から） */
  safeLoungeNotes(a) {
    const id = a.adv.lewdAlly;
    const T = LOUNGE[id];
    const C = LB(this);
    const name = LEWD_ALLIES[id]?.name ?? '';
    const stackLabel = LEWD_ALLIES[id]?.sign?.stackLabel ?? '印';
    const cut = Math.round((C.gaugeCut ?? 0.3) * 100);
    const lim = this.limitOn?.();
    return {
      skill: `${name}の「${T?.name ?? ''}」（セーフティルーム）`,
      resist: 'すねるだけ（何も起きない）。……でも、本音は見透かされている',
      accept: `${lim ? '' : '我慢をぜんぶほどかれて「限界」に入る。'}ここでは果てられない：絶頂ゲージ -${cut}%（限界の底の手前まで）のまま、冒険を続ける。「${stackLabel}」+${C.stack ?? 1}・自分から甘えた：堕ち度が上がる`,
      deliberate: null,
      timeout: '答えないと、されるがまま（同じだけ失う。堕ち度は上がらない）'
    };
  },

  /** 答え */
  safeLoungeAnswer(a, seq, { answer }) {
    this.lewdAskPending = null;
    const L = this.loungeState();
    const ex = this.exp;
    if (L && L.seq === seq) { L.phase = null; L.done = true; L.askerId = null; }
    if (!ex.units.includes(a)) return;
    const id = a.adv.lewdAlly;
    const T = LOUNGE[id];
    const name = LEWD_ALLIES[id]?.name ?? '';
    if (answer === 'resist') {
      this.emit('se', { id: 'sulkySigh', tx: a.tx, ty: a.ty, gain: 0.8, ally: true });
      this.later(LB(this).talkGapSec ?? 1.6, () => { if (ex.units.includes(a)) this.speak(a, pickSafe(T.regret), { bubble: true }); });   // 断っても、本音を言い当てられる
      this.emit('log', 'girlNote', { text: `${name}の「${T.name}」を断った（すねている）` });
      return;
    }
    this.safeLoungeGive(a, answer === 'accept');
  },

  /**
   * 乗った（黙っていた）：結界の中では果てられない。我慢をほどかれて限界に入り、絶頂ゲージも削られたまま、冒険へ
   */
  safeLoungeGive(a, accepted) {
    const ex = this.exp;
    const id = a.adv.lewdAlly;
    const T = LOUNGE[id];
    const AL = LEWD_ALLIES[id];
    const C = LB(this);
    const hs = this.hs;
    const hero = ex.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.emit('anim', { unit: a, tag: 'skinship' });
    this.fx({ type: 'wash', color: AL?.ring ?? '#ff5fa8', alpha: 0.22, mode: 'full', life: 1.6, inSec: 0.5 });
    this.fx({ type: 'burst', delay: 0.2, x: hb.x, y: hy - 10, shapes: ['heart', 'dot'], colors: [AL?.ring ?? '#ff5fa8', AL?.glow ?? '#ffe0ee', '#ffffff'], count: 18, speed: [30, 110], size: [4, 8], life: 1.3, gravity: -50, glow: true });
    this.emit('se', { id: T.se, tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
    this.emit('se', { id: T.se2, delay: 0.7, tx: a.tx, ty: a.ty, gain: 0.7, ally: true });
    // 我慢をぜんぶほどかれる → 限界へ（限界がない設定なら、我慢を底まで）
    if (!this.limitOn?.() && this.B.limit?.enabled) {
      if (hs.mp > 1) this.fx({ type: 'damage', delay: 0.4, x: hb.x, y: hy - 30, text: `我慢 -${hs.mp - 1}`, style: 'mp' });
      hs.mp = 1;
      this.enterLimit?.();   // 我慢のゲージが、絶頂ゲージ（満タン）になる
    }
    let cutMp = 0;
    const lim = Boolean(this.limitOn?.());
    if (lim) {
      // 絶頂ゲージを削る。でも、結界の中では果てさせない（限界の底の手前で止める）
      const floor = this.limitFloor() + 1;
      cutMp = Math.max(0, Math.min(Math.round(hs.maxMp * (C.gaugeCut ?? 0.3)), hs.mp - floor));
    } else {
      // 限界の無い設定：我慢を、底（生殺し）まで
      cutMp = Math.max(0, hs.mp - Math.max(1, Math.round(hs.maxMp * (this.B.lewdAllies?.minMpPct ?? 0.02))));
    }
    hs.mp -= cutMp;
    if (cutMp > 0) this.emit('drainPulse', { strength: 0.5 });
    this.fx({ type: 'callout', delay: 1.0, x: hb.x, y: hy - 60, text: lim ? 'ここでは、果てられない……限界のまま' : 'ここでは、果てられない……', color: '#ffd6ec', size: 18, life: 2.2, rise: 6 });
    const n = C.stack ?? 1;
    if (n > 0) this.lewdStackAdd(id, n);
    this.lewdWebPoint(a, { [T.branch]: C.web ?? 2 });
    if (accepted) {
      this.fallSting?.(C.fall ?? 0.6, 'choice');
      this.allyBanterOnTempt?.(a, 'accept');
    }
    this.later(C.talkGapSec ?? 1.6, () => { if (ex.units.includes(a)) this.speak(a, pickSafe(T.after), { bubble: true }); });
    this.emit('log', 'girlNote', { text: `${AL?.name ?? ''}の「${T.name}」に${accepted ? '身をまかせた' : 'されるがままだった'}。結界の中では果てられず、限界のまま冒険を続ける（${cutMp > 0 ? `絶頂ゲージ -${cutMp}・` : ''}${AL?.sign?.stackLabel ?? '印'} +${n}）` });
    this.emit('persist');
  }
};
