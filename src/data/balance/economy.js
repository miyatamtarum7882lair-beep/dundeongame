// File: src/data/balance/economy.js
// balance.js の一部（2026-12-04 に分けた）：お金・貢ぎ・装備・アイテム、そのほかのしくみ。すべての暫定値は B に集まる（data/balance.js が組み立てて凍らせる）

export const ECONOMY = {
  // ---- お金・貢ぎ・装備・アイテム ----
  economy: {
    killGold: { base: 0, perLevel: 0 },     // 敵を倒しても、お金は落とさない（床に落ちているのを拾う）
    // 盗む技：所持金の割合と、アイテムを1つ盗む確率
    steal: {
      thiefSlip: { gold: 0.08 },
      backstabSteal: { gold: 0.25, item: 0.35 },
      heartThief: { gold: 0.2, item: 0.2 },
      heartjackMaster: { gold: 0.4, item: 0.5 },
      sneakyTaste: { gold: 0.15 },
      quickPickpocket: { gold: 0.15, item: 0.3 },   // 海賊メイド
      plunderHands: { gold: 0.25, item: 0.4 },
      sweepPickpocket: { gold: 0.15, item: 0.3 },   // 盗賊お姉さん
      secretLevelDrain: { gold: 0.1 },
      thiefPick: { gold: 0.06, item: 0.25 },       // シーフちゃん：スリ
      thiefShadow: { gold: 0.1, item: 0.35 },      // シーフちゃん：忍び足の背後取り
      thiefSig: { gold: 0.15, item: 0.6 },         // シーフちゃん：胸の目隠しスリ
      thiefTribute: { gold: 0.08, item: 0.5 }      // シーフちゃん：手ずから貢がせ（拘束中、自分の手で差し出させる）
    },
    gearWearPerPulse: 1,         // 拘束の吸収1回ごとに、その部位の装備が溶かされる量
    manaVialRate: 0.4,
  },
  // 背後からの攻撃：避けにくく、強く、体勢を崩される。演出も大きい
  backAttack: {
    powerMul: 1.6,          // 吸われる量（技の backBonus とは別に掛かる）
    evadeMul: 0.3,          // 特殊技を避ける確率がこの倍率に下がる
    condMul: 1.6,           // その子の蓄積デバフ
    offBalanceTurns: 1,     // 体勢崩し（回避が下がり、次の尻の拘束は背面から）
    comboBindChance: 0.5,   // 背後から当てた子が、次の行動で拘束してくる確率
    flashbackChance: 0.5,   // 背後からの技でフラッシュバックが出る確率
    bindSurrender: 0.25     // 背後から拘束されたとき、最初から身を任せてしまう度合い
  },
  // 拘束しているチャームポイントの種類の数（拘束役みんなのチャームポイントを合わせる）で、特別に強くなる。脱出の回数には影響しない
  // 同じチャームポイントで複数人に拘束される（例：胸の拘束技が二人）と、その部位に大きな強化とデバフ。
  // 口・胸・足のように部位がばらばらなら何も起きない。起こりにくいので強め。脱出の回数には影響しない
  charmTiers: [
    null,
    null,
    // 名前と部位ごとの効果は charmTiers.js / sameAttrEffects。吸われる量は四人でも最大 2 倍
    { level: 1, drainMul: 1.3, condMul: 1.3, soakTurns: 4 },
    { level: 2, drainMul: 1.6, condMul: 1.6, soakTurns: 6 },
    { level: 3, drainMul: 2.0, condMul: 2.0, soakTurns: 8 }
  ],
  // 重ね責めの、部位ごとの効果（level は 1〜3：二人・三人・四人）
  sameAttrEffects: {
    mouth: { touchDrainPerLevel: 0.5 },                                // 唇の封印：触れたときに吸われる量 +50% × level
    bust: { sinkPulses: 6, forcePressSec: 1.5 },                       // (sinkPulses - level) 回で、forcePressSec × level 秒、勝手に押し付ける
    hand: { ledTurnsPerLevel: 3 },                                     // 解放後、攻撃のたびにチャームポイントへ触れてしまうターン数
    hip: { expSqueezePerLevel: 0.35, stunPerLevel: 1 },                // MP の代わりに経験値を搾る割合・解放後に立てないターン数
    foot: { tamedTurnsPerLevel: 4, stumbleChancePerLevel: 0.15, stumbleExpRate: 0.06 }   // 解放後の躾け
  },
  // 同じチャームポイントで拘束されているとき、加わる子も同じ部位で拘束してきやすい
  sameAttrJoin: {
    chanceMul: 2.0,         // その部位の拘束技を持つ子は、加わりやすい
    switchChance: 0.7       // その部位をチャームポイントに持つ子は、その部位で拘束してくる確率
  },
  // なめた擦り付け：主人公をカモだと思っている子が、目の前でチャームポイントをこすり合わせ始める。
  // 攻撃すればすぐやめさせられるのに、見入っていると代償が重くなっていく
  mockRub: {
    chance: 0.3,            // 行動の代わりに始める確率（主人公をなめている子：カモ度が「見慣れ」以上・負け癖・負けたことがある・MP が減っている）
    maxDist: 3,             // 主人公からこのマス以内（目の前）
    callDist: 2,            // この距離の仲間なら、隣まで呼び寄せて始める
    defeatsToMock: 1,       // これだけ負けたことがあると、誰でもなめてくる
    drainMul: 1.8,          // 見ているだけで吸われる量の倍率
    stackPerPulse: 0.5,     // 4 秒ごとに、見入るほど +50%
    condGain: 0.8,          // 4 秒ごとに、二人の蓄積デバフ
    stingAt: 2              // この回数見入ると、「見入ってしまった」
  },
  // フラッシュバックが出た技は「クリティカル」：その技がぐっと強くなる
  critical: {
    powerMul: 1.7,          // 吸われる MP・経験値
    condMul: 1.6,           // その子の蓄積デバフ
    bindMul: 1.5,           // 拘束の始まりで出たとき：その拘束の吸収（絶頂中も）
    touchMul: 1.4,          // チャームポイントに触れたとき：代償
    showOffMul: 1.5         // 見せつけ：抜ける MP・蓄積デバフ
  },
  // フラッシュバックが出る場面（技）
  flashbackScenes: {
    acceptChance: 0.6,      // 誘惑を自分から受け入れたとき
    evolvedChance: 0.35,    // 進化した技を受けたとき
    specialChance: 0.12     // それ以外の特殊技でも、ときどき
  },
  // 敵がチャームポイントを見せつけてくる（フラッシュバックの演出）
  // 経験値を嗅ぐ（combatScent.js）
  // カモ度「いいカモ」の子（combatKamo.js）：見つけると、積極的にすり寄って搾り取りにくる
  kamo: {
    senseRange: 12,         // 見えていなくても、この歩数まで主人公の居場所が分かる
    rushFrom: 3,            // この距離より離れていると、1 ターンに 2 歩すり寄る
    bindMul: 1.6,           // 拘束（搾り取り）の選ばれやすさ
    drainMul: 1.2           // 吸う量
  },
  // 敵どうしの教え合い（combatTeach.js）
  teach: {
    loseWeight: 10,         // 先輩度：負け癖1段 × これ
    minGap: 5,              // 先輩度がこれだけ違うと、教える／追いつく
    gapKPer: 20,            // 教える効き目：差 20 ごとに +1 倍（最大 gapKMax）
    gapKMax: 3,
    // 拘束中
    bindFirstSec: 2.5,      // 拘束されてから、最初に教えるまで
    bindEverySec: 5,
    bindMaxPer: 3,          // 1回の拘束で教える回数
    bindDrainUp: 0.2,       // 後輩の吸う量 +20%（1回ごと。差が大きいほど多い）
    bindDrainCap: 2.0,
    bindLoseChance: 0,      // （使わない：教え合いで負け癖は上がらない。先輩扱いはそのまま）
    // こすり合わせ中（4 秒ごとに深まるたび）
    rubChance: 0.6,
    rubLoseChance: 0
  },
  // 絶頂のあとのこすり合わせ（combatTeach.js）：拘束していた子たちが、二人ずつ組になって、吸った経験値を分け合う
  afterRub: {
    enabled: true,
    sec: 12,                // こすり合わせの長さ
    maxDist: 6,             // この距離までの子どうしで組む（隣り合うまで歩み寄る）
    firstShareSec: 1.6,     // 始まってから、最初に分け合うまで
    shares: 4,              // 分け合う回数（始まり ＋ 深まるたび）
    shareRate: 0.3,         // 1回に、相方が吸った分のこれだけをもらう
    minShare: 20            // 吸った分が少なくても、これだけはあることにする
  },
  // 誘いの印（combatLure.js）：必殺技・後ろを向いて♡。敵の目の前のマスに印を出し、自分から乗ると強く食らう
  lure: {
    enabled: true,
    maxDist: 4,             // この距離までの、見えている子
    finisherChance: 0.16,   // 必殺技を予告する確率（自分から食らいに行かれた回数で上がる）
    backChance: 0.14,       // 「後ろを向いて♡」とお願いしてくる確率（後ろから当てたい技があるとき）
    freqPerLure: 0.6,       // 自分から食らいに行かれた1回ごとに、その子の確率 +60%
    freqMax: 4,             // 最大 ×4
    finisherMul: 3.0,       // 自分から食らいに行った必殺技の威力（クリティカルに上乗せ）
    finisherCondGain: 2,    // その子の蓄積デバフ
    // 必殺技を自分から食らうと、最後の一撃で何かを吸い取られて、その子の力になる（どれか1つ・ときどき2つ）
    steal: {
      extraChance: 0.35,    // もう1つ吸い取られる確率
      rpRate: 0.25,         // 雪辱ポイント：持っている分のこれだけ（最低 rpMin）
      rpMin: 1,
      resist: 10,           // 耐性：その子の部位の耐性がこれだけ下がる（永続）。吸った子の永続能力が1段上がる
      levels: 50,           // レベル：これだけ下がる。吸った子は、その経験値を自分のものにする
      weights: { rp: 1, upgrade: 1, resist: 1.2, levels: 1.2 }
    },
    backMul: 2.5,           // お願いされて自分から背中を向けたときの、その技の威力（背後からの強さに上乗せ）
    backCondGain: 1.5       // その子の蓄積デバフ
  },
  // 経験値の濃さ（上限なし）：MP が少ないときに敵の技を受けると、経験値が濃くなっていく。
  //   濃さは絶頂のときにだけ使われる（ふだんのドレインには掛からない）。絶頂した瞬間の濃さを「溜め」にして、
  //   絶頂の間のドレインは、すべてその瞬間の倍率で吸われる。吸われるたびに溜めの climaxPulseUse ずつ濃さが減り、
  //   最後のドレインで残りの濃さを 0 にして、残っていた分 × finalPerDensity の特大のドレイン（暴発では起きない）。
  //   子によって味の好みが違う（data/expTaste.js）
  expDensity: {
    mpAt: 0.3,              // MP がこの割合以下のときに技を受けると、濃くなる
    hitGain: 18,            // 技1回で濃くなる量（多段の技は、段に分けて）
    highMpAt: 0.5,          // MP がこの割合以上なら、濃くなる量 ×highMpMul（どこから濃くなっても）
    highMpMul: 0.15,
    // 必殺技（自分から食らいに行った技・上位技・最上位技）：MP がいくつでも濃くなり、量は ×finisherMul
    finisherMul: 3,
    finisherMpAt: 1,
    lowMpBonus: 1.0,        // MP が少ないほど、さらに濃くなる（MP 0 で +100%）
    // 濃くなりやすい技（技の定義の densify が優先）
    kissMul: 2.5,           // キス
    pafuMul: 2.5,           // ぱふぱふ・抱擁
    blowKissMul: 3.5,       // 投げキッス
    rangedMul: 3.0,         // 遠くから届く技
    breathMul: 1.8,         // 甘い吐息
    specialMul: 1.3,        // そのほかの特殊技
    edgePerSec: 5,          // 焦らし（寸止め）の間も、1秒ごとに濃くなる（人数が多いほど速い）
    // 焦らしの技（予告に「焦らし」と出た技・寸止めの子の溜めている間の技）：果てさせず、ぎりぎりまで吸って、しっかり濃くする
    edgeKeepRate: 0.1,      // MP は最大の 1 割を残して止める（前は「とどめの線」= 3〜5 割で止まっていた）
    edgeHitMul: 2.5,        // 焦らしの技で濃くなる量の倍率（MP がいくつでも濃くなる。MP が多いときの減り方も無し）
    expPer: 0.01,           // 絶頂で吸われる経験値 ×(1 + 濃さ × expPer)（濃さ 100 で ×2）
    eventKeepRate: 0.1,    // イベントの責め（どんどん増える）でも、冒険を始めたレベルのこの割合より下までは吸わない（2026-11-22）
    finalLevelRate: 0.0167,   // 最後のドレイン（2026-11-22）：冒険を始めたレベルのこの割合の段数を、まとめて搾り取る。2026-11-30：0.05 → 3 分の 1（かわりに、ほかの能力も吸う：balance.harvest.final）
    // 2026-11-23：濃さが自然に減るのは、歩いたとき・攻撃したときだけ（前は、時間・階段でも減っていた）
    //   1 回ごとに、濃さの actionRate.<move|attack> の割合が抜ける。×decayAboveMul を超えた分は、さらに aboveRate.<move|attack> の割合が抜ける
    decayAboveMul: 20,      // この倍率（濃さ 1900 = ×20）を超えた分は、よけいに抜ける
    actionRate: { move: 0.01, attack: 0.02 },
    aboveRate: { move: 0.08, attack: 0.12 },
    softCapMul: 40,         // 倍率がこれを超えたところは、濃くなりにくい（濃さ 3900 = ×40）
    softCapGainMul: 0.25,   // 超えたところで濃くなる量の倍率
    finalCumGapSec: 0.55,   // 最後のドレインの、2 回の射精音の間
    climaxPulseUse: 0.05,   // 絶頂中、吸われるたびに減る濃さ（絶頂した瞬間の濃さに対する割合）
    finalLeadSec: 1,        // 最後のドレイン：絶頂の残りがこの秒数になったら始める（絶頂の時間は止めて待つ）
    finalChargeSec: 2.6,    // 溜めの長さ（その子の台詞・鼓動・チャームポイントへ集まる光）
    finalSqueezes: 4,       // そのあと、チャームポイントで絞る回数（最後の 1 回で、残りの濃さを特大で吸う）
    finalSqueezeGapSec: 0.6,
    finalAfterSec: 1.2,     // 出し切ったあと、絶頂を終えるまで（最短）
    finalReleaseSec: 2.4,   // 最後のドレインの演出（能力の吸い取り・吸った子のハート）が終わるまで、拘束を解かない（2026-12-11）
    finalReserve: 0.4,      // 絶頂中の吸い上げでは、絶頂した瞬間の濃さのこれだけは使わずに残す（最後のドレインの分）
    finalMinDensity: 40,    // 最後のドレインは、濃さがこれより薄くても、これだけの濃さとして吸う（濃さ 0 でも起きる）   // 最後のドレイン：残っていた濃さ 1 あたり、経験値の基礎値のこれだけ（さらに、絶頂した瞬間の倍率が掛かる）
    floorKeep: 1,           // 階段を降りても、濃さは減らない（2026-11-23。前は 0.4：歩く・攻撃するときだけ減る）
    layer: 1000,            // ゲージ1本ぶん（それを超えると、色が深くなって2本目に入る）。2026-12-16：100 → 1000（1 周を 10 倍に）
    cumSyncWaitSec: 0.6, cumBeatSec: 0.3, cumBeatMin: 0.5, cumCallGain: 0.8,   // 絶頂のあいだ、ぴゅっは射精音の拍に合わせる（2026-12-21）：拍が来ないまま待つ秒・音の頭から山までの秒（射精音1.wav を測った）・ためが無いときの勢い・自分で頼む音の大きさ
    feedBatch: 1,           // 濃さの小さな増えは、合わせてこれだけたまったら、演出 1 回ぶんにする（2026-12-21。app/wire/gaugeFeed.js の feedBatched）
    spurtRef: 50,           // ぴゅっの勢いを決める量（前の 1 周の半分。1 周を変えても、ぴゅっの見え方は変えない）
    // 濃さに混ざったウェブ（2026-12-15）：絶頂の最後のドレインで、倍率が perMul 上がるごとに 1 つ、勇者のウェブのノードも吸われる（max まで）。
    //   いくつ吸われるかは、濃さの管の中に、溶けたノードとして見えている（ui/densityGauge.js）。暴発では吸われない
    webMix: { perMul: 1.5, max: 6, points: { charm: 3, cruel: 3, tease: 3 } },
    popupMin: 3,            // これ以上濃くなったときだけ、主人公の上に出す
    // 濃くする専門の子：MP がいくつでも技で濃くする（mpAt）。技で濃くする量 ×hitMul・焦らしの間に濃くする速さ ×edgeMul
    //   例: <子のID>: { mpAt: 1, hitMul: 2.5, edgeMul: 2.5 } / 焦らしの名人: { edgeMul: 2.2, edgeSecMul: 1.8 }（焦らす時間 ×edgeSecMul）
    specialists: {},
    // 味の好み（焦らし方と、濃さのおいしさ）
    tastes: {
      // holdUntil：この濃さに届くまでは、MP が少なくても果てさせずに焦らす（holdChance で。0 なら焦らさない）
      rich: { againChance: 0.32, holdUntil: 160, holdChance: 0.55, edgeSecMul: 1.8, edgeAtAdd: 0.03, condenseMul: 1.5, edgeMpMul: 1.0, teaseBindMul: 0.4, showOffMul: 1.0, likePer: 0.004 },
      fresh: { againChance: 0.06, holdUntil: 0, holdChance: 0, edgeSecMul: 0.35, edgeAtAdd: -0.04, condenseMul: 0.6, edgeMpMul: 1.6, teaseBindMul: 3.0, showOffMul: 0.6, lightBonus: 0.4, lightUntil: 60 },
      aged: { againChance: 0.26, holdUntil: 120, holdChance: 0.5, edgeSecMul: 1.5, edgeAtAdd: 0.02, condenseMul: 1.2, edgeMpMul: 0.5, teaseBindMul: 0.7, showOffMul: 1.0, likePer: 0.002, perBinderMul: 2.0 },
      sweet: { againChance: 0.2, holdUntil: 90, holdChance: 0.4, edgeSecMul: 1.1, edgeAtAdd: 0, condenseMul: 1.0, edgeMpMul: 1.0, teaseBindMul: 0.8, showOffMul: 1.8, sweetBonus: 0.5, sweetCenter: 100, sweetWidth: 90 }
    }
  },
  scent: {
    mpWeight: 1.0,          // 気配の強さ：MP が減るほど（絶頂が近いほど）。経験値の量には左右されない
    edgeBonus: 0.3,         // 焦らされている間は、気配がいっそう強い
    minScent: 0.3,          // これより弱い気配は、届かない（MP が 7 割を切ると届き始める）
    baseRange: 4,           // 気配が届く距離（歩数）＝ baseRange + rangePerScent × 気配
    rangePerScent: 10,
    // 拘束されていないとき
    teaseAt: 0.5,           // MP がこの割合を切ると、感じ取った子は焦らす（すぐには捕まえず、見せつけや技で MP を削る）
    teaseBindMul: 0.35,     // 焦らすあいだの、拘束の選ばれやすさ
    teaseSpecialMul: 1.6,   // 焦らすあいだの、特殊技の選ばれやすさ
    teaseAttackMul: 0.6,
    teaseShowOffMul: 1.8,   // 焦らすあいだの、見せつけの起こりやすさ
    packAt: 0.2,            // MP がこの割合を切ると、目配せをして集まり、捕まえにくる
    packBindMul: 3.0,       // 集まったときの、拘束の選ばれやすさ
    packJoinRange: 3,       // 誰かが捕まえた瞬間に、そろって加わる距離
    fieldMinRange: 6,       // この距離までの子は、いつでも気配を感じ取る
    // 焦らし：拘束中に MP がこの割合を切ると、敵は経験値を凝縮させるために寸止めする
    forceEdge: true,        // 拘束されたら、絶頂の前に必ず焦らしを挟む（MP 0 で捕まっても、すぐには絶頂しない）
    edgeAt: 0.1,
    edgeAtMax: 0.14,        // 好み・焦らさせ癖で早まっても、ここまで
    edgeSec: 4.5,           // 焦らす秒数（拘束役が1人増えるごとに +edgeSecPerBinder）
    edgeSecPerBinder: 1.0,
    edgeMpMul: 0.18,        // 焦らし役の吸う MP（寸止め。MP は 1 より下がらない）
    edgeExpMul: 0.3,        // 焦らし役の吸う経験値（溜めておくので控えめ）
    roleSec: 1.8,           // 焦らし役を交代する間隔（連携）
    lineEverySec: 1.6,
    condensePerSec: 0.12,   // 凝縮：1秒ごとに、搾り取りで吸われる量 +12%（人数が多いほど速い）
    condensePerBinder: 0.3,
    condenseMax: 1.5,       // 凝縮の上限（×2.5）
    cueMpMul: 4.0,          // 合図のあと、全員そろって吸う MP の倍率（一気に絶頂させる）
    // もう一度、寸止め（2026-12-22。combatScent.edgeAgain）：合図の瞬間に、また止められる。max 回めまで。2 回以上で「寸止めの決壊」
    //   起きやすさ ＝（好みの againChance ×（寸止めの回廊・意地悪に育った子の倍率。mulMax まで）＋ 腕前 Lv × masterPer（masterMax まで））× decay ^（回数 − 1）。chanceMax まで
    //   secMul：2 回めからの長さ（1 回めの何倍か）
    again: { enabled: true, max: 3, decay: 0.5, secMul: 0.6, masterPer: 0.004, masterMax: 0.08, mulMax: 1.6, chanceMax: 0.5 }
  },
  // 絶頂の搾り取り（combatSqueeze.js）。MP が尽きると、拘束している子たちが感じ取って吸うのを止め、
  // ためのあと全員が技を繰り出す。最初の一撃で絶頂し、絶頂の間も技を重ねてくる
  squeeze: {
    enabled: true,
    senseSec: 1.5,          // 吸うのを止めて、ためる秒数
    strikeGapSec: 0.45,     // 拘束役が順に技を繰り出す間隔
    firstRate: 1.2,         // 最初の一撃（絶頂の瞬間）で吸われる量（経験値の基礎値 battle.expDrainBase の倍率）
    strikeRate: 0.7,        // 続く一撃
    duringEverySec: 1.4,    // 絶頂の間、技を重ねてくる間隔
    quietAfterReleaseSec: 1.6,   // 2026-12-07：弾けてから、この秒数は技を重ねない（絶頂の瞬間の演出と重ならないように）
    duringRate: 0.45,       // 絶頂の間の一撃（絶頂の倍率が上がるほど増える）
    shareMul: 1.0,          // 吸った経験値のうち、その子の経験値になる割合
    levelDownSeCdSec: 1.0   // 絶頂中にレベルが下がったときの音（射精音）を、続けて鳴らさない間隔
  },
  // 強さの設定（settings.tuning）の選択肢
  tuning: {
    drainMuls: [0.5, 0.75, 1.0, 1.5, 2.0, 3.0],        // 吸われる経験値の倍率
    showFreqs: { low: 0.5, normal: 1.0, high: 1.6 },   // 見せつけ・なめた擦り付けの起こりやすさ、1ターンの大きな演出の数
    bindLens: [0.6, 0.8, 1.0, 1.3, 1.6, 2.0]           // 拘束の長さ（MP が吸われる速さを割る）
  },
  // 堕ちるほど得るもの（fallBlessings.js）。堕ち度の段階 0〜5
  fall: {
    // 堕ち度（data/corruption.js）：ダンジョンに入るたびに 0、自分から負けに向かうたびに点がたまって上がる（上限 5。2026-12-06：絶頂では上がらない）。段ごとに：
    //   drainPerLevel：吸われる量（経験値・MP）+ / capPerLevel：一度に吸われる上限（段数）+
    //   climaxHp：絶頂で減る HP（最大HP比。堕ち度 0〜5）。HP が 0 になったら敗北
    drainPerLevel: 0.3,
    mpPerLevel: 0.15,
    capPerLevel: 0.4,
    selfPts: 2,             // 2026-12-06：自分から負けに向かったときの堕ち度の点（fallSting の k × これ。境は data/corruption.js の CORRUPTION.pts）
    climaxHp: [0.08, 0.11, 0.14, 0.17, 0.2, 0.23],   // 8% から 3% ずつ増える（堕ち度 5 は 23%）
    rpPerLevel: 0.15,       // 雪辱ポイント：段階ごとに +15%（堕落で +75%）
    breathMpRate: 0.05,     // 甘い呼吸：誘いに乗ると、最大MPのこれだけ戻る
    meltHpMul: 0.85,        // とろけ肌：絶頂で減る HP
    joyGoldPerExp: 0.08,    // 溺れる悦び：吸われた経験値 1 あたりの所持金
    joyMaxPerHit: 3,        // 2026-11-27：1 回の吸われで戻る所持金の上限（高いレベルでは、1 回で数万 G になっていた）
    joyMaxPerFloor: 40,     // 1 階で戻る所持金の上限
  },
  // 行動予告（敵の頭上に、次の行動を出す）
  intent: {
    maxDist: 7,             // この距離までの、見えている敵だけ
    hideMove: true          // 近づくだけ（移動）は出さない
  },
  // 大きな演出の交通整理（showStage.js）
  showStage: {
    perTurn: 1,             // 敵の1ターンに出る大きな演出（見せつけ・選択肢・最上位技・連携・なめた擦り付け）の数
    maxSec: 14,             // 何があっても、この秒数で舞台から降りる
    defaultSec: 2.0,
    gapSec: 0.3,            // 演出と演出のあいだの、ひと呼吸
    showOffSec: 2.2,        // 見せつけの一枚絵が浮かぶまで
    temptSec: 2.4,          // 誘いに乗った／わざと当たったあとの流れ
    mockRubSec: 1.4
  },
  // 見せつけ返し（battle/combatCounter.js）：主人公の番の始めに、近く（maxDist 以内）の子が構える（chance × 戦い方の styleMul）。同時に maxReady 人まで
  //   構えている子を reach マス以内から攻撃すると（背後からは来ない）、威力が damageMul 倍になり、チャームポイントが目に焼き付く（burnTurns ターン）
  //   焼き付いている間：その子の種族への攻撃 ×burnDamageMul・その子が構えやすい ×burnedMul
  counter: {
    enabled: false,   // 2026-12-02：見せつけ返しは削除（combatCounter.js は、時限の印・貸し付けの残りの更新だけ）
    chance: 0.28, maxDist: 2, reach: 1, maxReady: 2, cooldownTurns: 5,
    damageMul: 0.25,
    burnTurns: 5, burnDamageMul: 0.75, burnedMul: 1.8,
    burnDelaySec: 1.6,      // 部位のアップが引いてから、画面の端に残像が焼き付くまで
    mpMul: 1.5,             // 見せつけで抜ける MP（showOff.mpRate に対する倍率）
    styleMul: { tease: 2.2, tempter: 1.8, shy: 1.3, caster: 1.0, keep: 1.0, pack: 1.0, cling: 0.9, stalker: 0.8, ambush: 0.8, rush: 0.5, tank: 0.5 }
  },
  showOff: {
    proactive: false,       // 自分の番に見せつけてくる（いまは無し。見せつけ返しに変わった）
    chance: 0.12,           // 見えている敵が、行動の代わりに見せつけてくる確率（proactive のとき）
    maxDist: 6,
    cooldownTurns: 9,       // 同じ子が次に見せつけるまで
    condGain: 1.5,          // その子の蓄積デバフ
    mpRate: 0.06,           // 見とれて抜けていく MP（最大MP比）
    gazeTurns: 2,           // 「目が離せない」
    pullChance: 0.25,       // 見とれて、一歩その子のほうへ近づいてしまう確率
    // 見せつけは「触って？」の誘い：その子の一枚絵が浮かび、見せつけた部位が手招きする
    inviteSec: 5,           // 誘いの一枚絵が出ている秒数
    touchMul: 1.8,          // 誘いに乗って触れたときの、デメリットの倍率（MP・経験値・耐性・蓄積デバフ）
    touchCharmedTurns: 2,
    // 誘いの連鎖：誘いに乗るたび（この冒険の間）、次の見せつけが来やすく、誘いが長く、代償も重くなる
    chainChancePer: 0.4,    // 見せつけの確率 +40%/回（最大 chainMax 回ぶん）
    chainSecPer: 1.5,       // 誘いの時間 +1.5 秒/回
    chainTouchMulPer: 0.15, // 触れたときの代償 +0.15/回
    chainCooldownPer: 1,    // 同じ子が次に見せつけるまでのターン -1/回
    chainMax: 6,
    chainDelaySec: 1.4      // 誘いに乗ったあと、続けて見せつけてくるまでの秒数（その間、ほかの子は動かない）
  },
  // 見つめてしまう：マウスで敵の上にカーソルを乗せ続ける（gaze.js）
  gaze: {
    graceSec: 3.0,        // カーソルを合わせてから、この秒数は見つめたことにならない（猶予）
    startSec: 1.5,        // この秒数見つめると「目が離せない」
    tickSec: 1.0,         // その後、この秒数ごとに蓄積デバフが進む
    gainPerTick: 0.25,    // 1回に進む量（その子の蓄積デバフ）
    rampPerSec: 0.15,     // 見つめ続けるほど強くなる（1秒ごと +15%）
    rampMax: 2,           // 最大 +200%
    statusTurns: 2,       // 「目が離せない」のターン数（見つめている間は更新され続ける）
    lineChance: 0.3       // 1回ごとに、その子が何か言う確率
  },
  // 絶頂のあとの「おかわりの誘い」：解放した子たちがこちらを向いたまま、もう一度誘ってくる
  encore: {
    // 起こる確率：基本 + 拘束していた子への負け癖・その子の永続デバフの段階・誘いに乗った回数で上がる
    chance: { base: 0.35, perLose: 0.07, perInvite: 0.05, max: 0.95 },
    delaySec: 1.2,          // 解放されてから、誘いが来るまで
    timeoutSec: 11,         // 答えないと、受け入れたことになる（2026-12-11：段を見せるため 6 → 8。2026-12-27：台詞と失うものを読めるように 11）
    beatAt: [0.34, 0.67],   // 答えずにいると、制限時間のこの割合で次の段へ（寄り添い → とどめ）
    holdAt: 0.85,           // 制限時間を止めているとき（設定で 0）：ここまで進んで、答えを待つ
    pushPerBeat: 1,         // 離れるのに要る回数：1 + これ × 段（段が進むほど、何度もふりきる。2026-12-27）
    pushBackSec: 1.0,       // ふりきろうとするたび、取りもどす秒数
    lingerMpRate: 0.04,     // 段が進むたび、戻った我慢が最大のこの割合 × 段 だけ抜ける
    hoverTimeMul: 1.5,      // 受け入れる側へマウスを乗せているあいだ、時間が速く流れる
    zoom: 1.16,             // 誘いのあいだ、二人へ寄る倍率（段ごとに zoomPerBeat ずつ）
    zoomPerBeat: 0.07,
    hoverNoMul: 0.7,        // 離れる側へマウスを乗せているあいだは、ゆっくり
    joinSec: 1.2,           // 応じてから、抱かれるまで（ふたつの半分が、ひとつのハートになる）
    mpKeep: 0.35,           // 受け入れると、戻った MP のうちこれだけしか残らない（すぐ次の絶頂へ）
    drainMul: 1.4           // 受け入れたあとの拘束は、深く吸われる
  },
  // 敗北後の夢（dream.js）
  dream: {
    sweetMpMul: 1.3,        // 甘える：次の冒険の最大MP
    refuseEnemyLevel: 2,    // 拒む：その子の種族のレベル
    againGold: 150,         // また会いたい：次の冒険の所持金
    againVials: 2,          // また会いたい：魔力の小瓶
    againTribute: 500       // また会いたい：その子に、この額を貢いだのと同じ（吸われる量 +20%）
  },
  // 拘束中に「自分から押し付けてしまう」（selfPress.js）
  selfPress: {
    drainMul: 1.6,          // 押している間、吸われる量（デメリットしかない）
    escapeLossPerSec: 0.12, // 押している間、脱出の進みが毎秒これだけ戻る（必要数に対する割合）
    condPerSec: 0.3,        // 押している間、拘束役の蓄積デバフが毎秒進む
    fxEverySec: 0.45,
    pulseRateMul: 1.3,      // 押し付けている間、ドレインパルスの間隔が詰まる（1.3 倍の速さ）
    // 押し付け続けると、自分から離れられなくなる（絶頂するまで拘束が続く）
    lockSec: 3,             // この秒数、続けて押し付けると
    lockedDrainMul: 2.0,    // 離れられなくなったあとの、吸われる量の上乗せ倍率
    lockedCondMul: 2.5,     // 蓄積デバフの進みの上乗せ倍率
    lockedClimaxMul: 1.6,   // 絶頂の吸い上げの倍率
  },
  // 吸われた経験値の行き先（種族ごとの累計）
  drainedBy: {
    tiers: [300, 1500, 6000],                       // この量を超えるごとに、その子のオーラが濃くなる
    tierNames: ['ほんのり', 'たっぷり', 'あなたで育った子']
  },
  // 雪辱ポイントで得た拠点の強化（永続能力）を、吸われてしまう
  // カジノのゲーム（2026-11-28。battle/casino.js・ui/casinoView.js）。繁華街の最後の階「カジノの館」の台
  //   chipGold：チップ 1 枚のお金／expChips：1 レベルで、もらえるチップ（経験値で買うほうが割が良い）／cashRate：帰るとき、チップをお金に替える割合
  //   debtMax：ツケで遊べる枚数／debtMpPerChip：ツケを残して離れたときの取り立て（我慢の最大値 × 枚数）
  //   loseMpPerChip：負けたとき、責められて削れる我慢（我慢の最大値 × 賭けた枚数）／comeChance：負けたとき、その子がすぐそばへ来る確率
  //   slot.strip：リールの帯（ハートは 1 つだけ）／jackpotMul・tripleMul・pairMul：払い戻しの倍率／spinPerSec：リールの速さ（絵柄/秒）
  //   roulette.maxSectors：色の数（その階にいる子から）／payRate：当たったときの倍率（× 色の数）
  casino: {
    chipGold: 5, expChips: 6, cashRate: 0.8, debtMax: 30, debtMpPerChip: 0.01, loseMpPerChip: 0.02, comeChance: 0.5,
    bets: [1, 3, 5],
    slot: { strip: ['bust', 'hip', 'foot', 'hand', 'mouth', 'bust', 'hip', 'heart', 'foot', 'hand', 'mouth', 'bust'], jackpotMul: 30, tripleMul: 8, pairMul: 1.5, spinPerSec: 9 },
    roulette: { maxSectors: 6, payRate: 0.9, spinSec: 4 },
    highLow: { maxRounds: 8 }
  },
  // 負けの証（2026-11-27。data/defeatMarks.js）：織り直しの祭壇で 1 つ消す値段（雪辱ポイント）
  defeatMarks: { eraseCost: 150 },
  rpDrain: {
    climaxChance: 0.35,     // 絶頂の始まりに、拘束している子に吸われる確率
    defeatCount: 2,         // HP が 0 になって吸い尽くされるとき、吸われる段数
    expPerLevel: 80         // 吸った子が得る経験値（1段ごと）
  },
  // チャームポイントに触れる：見つめ続けると一枚絵が浮かび、チャームポイントをクリックすると触れてしまう（gaze.js / charmTouchView.js）
  charmTouch: {
    showSec: 1.0,          // この秒数見つめると、一枚絵が浮かび上がる
    hideSec: 0.45,         // カーソルが敵からも絵からも外れて、この秒数で消える
    zoneRatio: 0.32,       // チャームポイントの当たり判定の半径（切り抜きの大きさに対する割合）
    mpRate: 0.18,          // 触れた手から吸われる MP（最大MP比）
    expRate: 0.3,          // 吸われる経験値（経験値の基礎値に対する割合）
    resistDrop: 3,         // その部位の耐性が永続で下がる
    condGain: 2.0,         // その子の蓄積デバフ
    charmedTurns: 1,       // 魅了（1ターン動けない）
    loseChance: 0.35       // その子への負け癖が進む確率
  },
  // 敵にアイテムを奪われ、その場で使われてしまう
  // 拘束中のおねだりに「お金を差し出す」（貢ぎ）
  tribute: {
    rate: 0.3,                   // 所持金のこの割合を差し出す
    min: 10,
    escapeGain: 0.45,            // 脱出の進みがこの割合だけ進む
    expPerGold: 1.5,             // 貢いだ額 × この値の経験値を敵が得る（レベルが上がる）
    drainPerGold: 0.0004,        // 貢いだ累計 × この値だけ、その種族の吸収が強くなる
    drainCap: 0.6
  },
  // 拳のさわり率（battle/touchRate.js・data/touchTiers.js）：チャームポイントごとの段階の確率。その子の値は、チャームポイントの平均
  touch: { tierRate: { low: 0.02, mid: 0.04, high: 0.07 } },

  // 女の子それぞれの攻め方の、共通のしくみ（battle/combatSignature.js・ui/signatureView.js）
  //   技の setup に kind: 'strike' / 'terrain' / 'push' / 'dark' / 'declare' を書くと使える。種族ごとの常時の性質は data/signatures.js
  //   その子の力が目覚めていると（スキルツリーの魔性）、演出が豪華になり、setup.awake の数値に置き換わる
  signature: {
    // A 新しい予告：床に刻んで、delay ターン後（主人公の番の終わり）に弾ける。そのマスにいなければ外れ
    strike: {
      mpRate: 0.14,          // 当たったときに吸われる（技ごとに setup.mpRate で上書き）
      delay: 1,              // ふつうの予告：主人公が 1 回動いたら弾ける
      timedDelay: 3,         // 時限の床：3・2・1 で弾ける
      safeR: 3, safeHoles: 3, // 安全地帯：主人公のまわり safeR マスが全部塗られ、ハートの穴 safeHoles 個だけが安全
      waves: 3,              // 順に光る：波の数（1 ターンに 1 つずつ）
      rhythmR: 3,            // リズム（市松が交互に光る）の広さ
      bounceLen: 8, bounces: 1, // 跳ね返る直線：長さと、壁で跳ね返る回数
      landDelay: 2,          // 着地の予告：跳び上がって、2 ターン後に降ってくる
      maxPerOwner: 1,        // ひとりが同時に刻める予告の組の数
      lookDownMul: 1.25      // 2026-12-03：その子より 2 段以上低い所で当たると、見下ろされて強い（吸う量 ×）
    },
    // B 地形を変える
    terrain: {
      slick: { turns: 8, n: 7, r: 2, maxSlide: 3, bumpMpRate: 0.1, slideSec: 0.09 },          // ぬるぬる床：踏むと、その向きへ滑る（最大 maxSlide マス）。滑った先に女の子がいたら、胸に飛びこむ
      scent: { turns: 6, r: 1, mpRate: 0.05, temptChance: 0.3, temptTurns: 2 }, // 甘い香りの霧：毎ターン 1 マス主人公へ漂う。中にいると吸われ、誘惑される
      sofa: { turns: 14, n: 1, mpRate: 0.12, pinTurns: 1, rearm: 3 },         // 家具（ソファ・ベッド・膝枕）：踏むと座りこんで動けない
      light: { turns: 6, r: 1, mpRate: 0.05, gazeTurns: 1, speed: 1 },        // スポットライト：毎ターン主人公へ寄ってくる。中にいると見とれる
      stage: { turns: 8, r: 2, powerMul: 1.4 },                               // その子の舞台（カーペット・ステージ）：主人公が上にいると、その子の技 ×powerMul
      fence: { turns: 4, hp: 2 }                                              // ハートの柵：通路をふさぐ（叩けば壊せる）
    },
    push: { n: 2, wallMpRate: 0.12, wallPin: 1, bumpMpRate: 0.08 },   // 押し出し：壁に押しつけられたら、壁ドン（吸われて動けない）
    dark: { turns: 4, sight: 2 },                                     // 部屋を暗くする：主人公から sight マスより遠い子の予告が見えない
    // C 絶頂を誘う
    declare: { count: 3, range: 4, resistNeed: 2, cooldown: 14 },     // 絶頂の宣言：その子の技が count 回当たると、一気にとどめ。叩く・離れて耐えると抗える（resistNeed 回）
    lure: {
      edgeMax: 4, edgeHoldMul: 0.6, edgeReleasePer: 0.6,   // 寸止め：当たるたびに焦らしが積もり（そのあいだは弱め）、積もりきると解放（×(1 + per × 積もり)）
      permitPer: 1.2,                                      // 許しのささやき：MP が減るほど技が強い（MP 0 で ×(1 + permitPer)）
      afterglowMul: 1.8, afterglowDashEvery: 3,            // 余韻への追い打ち：余韻のあいだ技が強く、2〜3 マス先から詰めてくる
      syncMul: 1.35                                        // 合わせ技：同じ性質の子が、ふたりとも主人公の隣にいる
    },
    awake: { fxMul: 1.7 },   // 目覚めた子の演出の濃さ
    // チャームポイント技：当たったあとの、部位ごとの余韻（目覚めた子は、どれも 1 ターン長い）
    charm: {
      mouth: { label: 'キスの刻印（誘惑されやすい）', statuses: [{ id: 'tempted', turns: 2 }] },
      bust: { label: '谷間へ吸い寄せられた', pull: 2, statuses: [{ id: 'limp', turns: 2 }] },
      hip: { label: 'お尻に見とれて、腰くだけ', statuses: [{ id: 'gazeLocked', turns: 2 }, { id: 'pinned', turns: 1 }] },
      foot: { label: '踏みしだかれて、足がもつれる', statuses: [{ id: 'footTamed', turns: 3 }, { id: 'slowed', turns: 2 }] },
      hand: { label: '指を絡められた（攻撃すると触れてしまう）', statuses: [{ id: 'handLed', turns: 3 }] }
    },
    present: { turns: 2, mpRate: 0.18 },   // 見せつけ：そのあいだ叩くと、必ず触れてしまう（深く吸われる）   // 目覚めるまで、看板の攻めを pursueMul 倍選びやすい（目覚めたがって、それを狙ってくる）
  },
  // 行商ちゃん
  merchant: {
    floorChance: 0.7,
    // 品ぞろえ：階ごとに 5 枠（道具 2・回復・永続デバフの解除・スキル）。売り切れたら、その階はおしまい
    stock: { heal: 90, cure: 160, skill: 140 },
    // 力を呼び戻す：この冒険で吸われたレベルの share を戻す（階ごとに 1 回）
    restore: { share: 0.5, price: 100 }
  },
  // 寄り道：階段を降りるとき、offer 個の部屋から 1 つ選んで次の階へ（拠点の強化「道しるべ」で +1）
  detour: {
    offer: 3,
    spring: { mpRate: 1, hpRate: 1 },                       // 休憩の泉：HP・MP を回復
    merchant: {},                                            // 行商ちゃんの部屋：次の階に行商ちゃんが必ずいる
    temptation: { density: 120, extraEnemies: 2 },           // 誘惑の小部屋：その場でスキルを選べる。濃さ +density、次の階の敵 +extraEnemies
    treasure: { goldMul: 2, extraEnemies: 2 },               // 宝物の間：次の階のお金の山 ×goldMul、装備が必ず 1 つ。敵 +extraEnemies
    quiet: { enemyCut: 0.4, reinforceMul: 1.6 }              // 静かな回廊：次の階の敵 -40%、援軍が来るまで ×1.6
  },
  // 永続デバフ「重なる堕落」（battle/stackedFall.js）：ほかの永続デバフが at の数だけ重なるごとに 1 段。
  //   段ごとに、吸われる経験値が expMul 倍（レベルによる換算の代わり。堕ちているほど、一度に何万も吸われる）
  // 絶頂のしかたが、2 つ重なったとき（2026-12-22。battle/climaxKind.js）：吸い上げは、2 つのうち強いほう。
  //   points：2 つめの種類の点（隠れていても、その子の得意な果て方なら、同じだけ入る）／weak：2 つめの「◯◯に弱い」の付く量（どちらも、いちばん上の種類に対する割合。仮）
  climaxPair: { points: 0.5, weak: 0.5 },
  // 絶頂のしかた（battle/climaxKind.js・data/climaxKinds.js）。絶頂した瞬間に、どの種類かを決める
  //   drainMul：絶頂の瞬間の吸い上げの倍率 / points：絶頂させた子のスキルツリーに入る点（charm 魅力・cruel 凶悪・tease 意地悪）
  climaxKinds: {
    bind:       { drainMul: 1.0, points: { cruel: 2 } },                     // 拘束で果てる
    skill:      { drainMul: 1.0, points: { charm: 1, cruel: 1 } },           // 技で果てる
    combo:      { drainMul: 1.0, points: { charm: 1, cruel: 1 } },           // 組み合わせ技
    ultimate:   { drainMul: 1.0, points: { charm: 1, cruel: 1, tease: 1 } }, // 最上位技
    gaze:       { drainMul: 1.0, points: { charm: 2 } },                     // 見とれ
    burst:      { drainMul: 1.0, points: { tease: 2 } },                     // 暴発
    declared:   { drainMul: 1.2, points: { tease: 2 }, withinTurns: 1 },     // 宣言どおり（宣言が決まってから withinTurns ターン以内）
    edgeBreak:  { drainMul: 1.4, points: { tease: 3 }, rounds: 2 },          // 寸止めの決壊（果てる寸前で、これだけの回数、止められてから。2026-12-22：前は凝縮 1.2 以上で、囲む人数が多いと、ほとんどこれになった）
    showTouch:  { drainMul: 1.2, points: { charm: 2 }, withinTurns: 3 },     // 見せつけに触れて（触れてから withinTurns ターン以内）
    selfAccept: { drainMul: 1.6, points: { charm: 3 } },                     // 自分から（誘惑を受け入れて捕まった・あきらめた）
    crowd:      { drainMul: 1.3, points: { charm: 1, cruel: 2 }, binders: 3 }, // 何人かに同時に（binders 人以上に拘束されて）
    afterglow:  { drainMul: 1.6, points: { cruel: 2 } },                     // 追い絶頂（余韻のうちに・解放されて climax.chainTurns ターン以内に、また果てた）
    // 数えられて果てる（2026-11-20）：堕ちたシスターが dist マス以内で数えていて、カウント countAt 以下で彼女に拘束されている・審判と同じターン（judgeWithin）。
    //   溜めの 3 秒に「さん・に・いち」が重なり、弾けた瞬間に「ゼロ」。カウントは数え直し。弱さ「数えられると弱い」（カウント weakAt 以下で吸われる量）
    counted:    { drainMul: 1.2, points: { tease: 3 }, dist: 5, countAt: 0, judgeWithin: 0, weakAt: 2 },
    // 罠にかかって果てる（2026-11-20）：悪い効果・イベントの罠を踏んでから withinTurns ターン以内。
    //   果てたあと、女の子たちがまわりに罠を replant 個 仕掛け直す。弱さ「罠に弱い」（罠を踏んでから withinTurns ターンのあいだ吸われる量）
    trapped:    { drainMul: 1.2, points: { cruel: 1, tease: 2 }, withinTurns: 12, replant: 2 },
    // ステージ 2 の子の果て方（2026-11-21。docs/stage2/design.md 4 章）：その子の技のすぐあと（withinTurns ターン以内）に果てた。
    //   目印は save.currentRun.girlClimaxTag（battle/girls/<子のID>.js が付ける）
    beamed:     { drainMul: 1.2, points: { charm: 2, tease: 1 }, withinTurns: 1 },   // 撃ち抜かれて果てる（セクシーバニーのビーム・ゼロ距離）
    countered:  { drainMul: 1.25, points: { cruel: 2, tease: 1 }, withinTurns: 1 },  // 返されて果てる（お尻お姉さんのカウンター・お仕置き）
    allyHand:   { drainMul: 1.0, points: {} },                               // エロ味方の手で、こっそり（こっそり出しちゃお。2026-12-11）
    cornered:   { drainMul: 1.2, points: { cruel: 1, tease: 2 }, withinTurns: 1 },   // 追いつめられて果てる（お尻シーフ：壁ぎわ・行き止まり）
    cloned:     { drainMul: 1.15, points: { tease: 3 }, withinTurns: 1 }             // 分身に果てる（おひめさまの分身。寵愛のもと）
  },
  // チャームポイントの一瞬（2026-11-20）：一枚絵のチャームポイントのアップ（フラッシュバックの絵だけ。クリティカルや勃起は付かない）
  //   絶頂の瞬間（その子のシーン以外）・焦らしが始まったとき（edgeChance）・悪い罠を踏んだとき（trapDist マス以内に見える子がいれば）
  //   gapTurns：絶頂の瞬間のほかは、これだけターンをあける
  // チャームポイントで直接責められる演出（2026-11-21。ui/charmStrikeView.js）：見た目だけ
  //   拘束のリズムの間隔が bindMinSec 秒以上（押しつぶし・お尻の重み・踏みしめ）なら、吸われる 1 回ごとに 1 拍
  //   必殺技が当たったら skillBeats 拍（bySkill で技ごとに）。フラッシュバックが出たときは critDelay 秒あとに
  //   必殺技は、この演出がそのまま攻撃になる（2026-11-21）：拍の数 = 攻撃回数、拍ごとに音と経験値のポップアップ。もとの演出の時間は使わない
  //     lead：始まってから 1 拍目まで／beatLag：当たってから押し付けるまで（ポップアップと音が、押し付けた瞬間に出る）／tailSec：最後の拍のあと
  //   se：拍ごとの音（部位ごと）
  charmStrike: {
    bindMinSec: 2.4, skillBeats: 3, gapSec: 0.36, critDelay: 1.0, bindSize: 360, skillSize: 440,
    lead: 0.25, beatLag: 0.22, tailSec: 0.75,
    bySkill: { succWakarase: { beats: 4, gapSec: 0.48, size: 480, pattern: 'steady' } },
    // 子ごとの責め方（2026-11-27）：回数はそのままで、演出の型を変える（combatEnemy.styleStrike）。イベントの責めには使わない
    //   press：ゆっくり押し当てる。1 拍ずつ sinkSec かけて沈み込み、じわっと吸う（拍の間は gapMin 秒以上）。押し当て終わりに一時状態 status
    //   charge：溜めを長く。1 拍目の前に chargeSec 秒たっぷり溜めて、むわっ
    //   slam：振り下ろす。拍ごとに絵が上へ持ち上がり、raiseSec 秒かけてゆっくり振り下ろして、落ちた瞬間に「むわっ」（拍の間は gapMin 秒以上）
    //   2026-11-28：型は技ごと（data/strikeFx.js の motion）。byGirl は、押し当て終わりの一時状態（status）だけに使う。smother：圧迫感のある押し付け（沈み込みが長い）
    styles: {
      press: { gapMin: 0.95, sinkSec: 0.5 },
      smother: { sinkSec: 0.8 },
      charge: { chargeSec: 1.1 },
      slam: { gapMin: 1.2, raiseSec: 0.75 },
      sit: { raiseSec: 0.95 }   // ずっしり座る（2026-12-15）
    },
    byGirl: {
      bustSuccubus: { style: 'press', status: { id: 'limp', turns: 2 } },   // 胸に沈められて、骨抜き
      bustOnee: { style: 'press', status: { id: 'limp', turns: 2 } },
      plumpGal: { style: 'press', status: { id: 'limp', turns: 2 } },
      sweetOnee: { style: 'press', status: { id: 'limp', turns: 1 } },      // 甘やかしの手で、とろかされる
      princess: { style: 'press', status: { id: 'gazeLocked', turns: 2 } }, // 吸い付いて、離れない
      pinkBreathImp: { style: 'press', status: { id: 'dreamFog', turns: 2 } },   // ゆっくり吹きかける吐息
      peachGal: { style: 'slam' }, fallenDancer: { style: 'slam' }, hipOnee: { style: 'slam' }, hipThief: { style: 'slam' },   // お尻：上から、ゆっくり振り下ろして、ずしっ（むわっ）
      fallenSister: { style: 'charge' }, jitoMaid: { style: 'charge' },   // 足：溜めて、踏みしめる
      // ステージ 3（docs/stage3/design.md 5 章）
      witchSuccubus: { style: 'press' }, hypnoSister: { style: 'press' }, twinAngel: { style: 'press' }, pleadBunny: { style: 'press' },
      backBunny: { style: 'press' }, loveBunny: { style: 'press' }, pamperOnee: { style: 'press' }, gooGirl: { style: 'press' }, clingBunny: { style: 'press' },
      kissBunny: { style: 'charge' }, twinDevil: { style: 'charge' }, casinoBunny: { style: 'charge' },
      meltBunny: { style: 'slam' }, bigHipBunny: { style: 'slam' }, shrinkWitch: { style: 'slam' }
    },
    // リズムの型（2026-11-21）：at（1 拍目からの秒数）・bloom（溜めて「むわっ」と広がる拍）。回数の少ない型ほど、溜めが長い
    //   steady：同じ間隔（beats・gapSec）／heavy：1 回。たっぷり溜めて、むわっ／heavy2：1 回当てて、溜めて、むわっ
    //   double：二連打を 2 回／build：だんだん速くなって、最後にむわっ
    patterns: {
      heavy: { at: [0.95], bloom: [0], charge: 0.95 },
      heavy2: { at: [0, 1.15], bloom: [1], charge: 0.9 },
      double: { at: [0, 0.17, 0.72, 0.89] },
      build: { at: [0, 0.5, 0.9, 1.22, 1.46, 1.66, 2.36], bloom: [6], charge: 0.6 },
      // 2026-11-28：ドレインパルスの型を増やした（data/strikeFx.js）
      trickle: { at: [0, 0.26, 0.52, 0.78, 1.04, 1.3, 1.56, 1.82, 2.08] },              // 継続して、少しずつ
      longCharge: { at: [1.7], bloom: [0], charge: 1.7 },                                 // 長く溜めて、1 回
      heartbeat: { at: [0, 0.24, 1.0, 1.24, 2.0, 2.24] },                                 // とくん、とくん
      wave: { at: [0, 0.6, 1.0, 1.25, 1.45, 1.75, 2.25, 2.95] },                          // ゆっくり → 速く → ゆっくり
      linger: { at: [0, 0.3, 0.7, 1.25, 2.0, 2.95] },                                     // だんだん間があく
      sink: { at: [0, 1.0, 2.1], bloom: [2], charge: 0.7 },                               // ゆっくり 3 回、最後は溜めて
      chime: { at: [0, 0.16], tailSec: 0.3 }                                              // ちりん、ちりん（2026-12-08：鈴の子の遠くからの技。すばやく 2 回で終わる）
    },
    // 技ごとの型：最上位技 build／経験値を多く吸う大技 heavy2／遠くからの技 double／ほかは技ごとに決まった型（hashPatterns から）
    hashPatterns: ['steady', 'heavy', 'double', 'steady', 'heavy2'],
    skillSeGain: 0.75,   // 拍ごとの音に重ねる、その技の音（1 拍目と最後の拍）
    // 技の強さの段（2026-11-21）：強い技ほど、チャームポイントの絵を大きく・演出を派手に（combatEnemy.strikePower・ui/charmStrikeView.js）
    //   0 通常攻撃・軽い技 / 1 ふつうの技 / 2 大技（経験値を吸う） / 3 最上位技 / 4 中央の技（ウェブの中央で覚える。吸う量 centerMp 以上）
    powerSize: [0.8, 1.0, 1.25, 1.45, 1.65], lightMp: 0.06, centerMp: 0.55,
    se: { bust: 'pafuBounce', hip: 'hipBounce', foot: 'heelStep', hand: 'pamperPat', mouth: 'kissAir' }
  },
  charmGlimpse: {
    edgeChance: 0.5, trapDist: 8, gapTurns: 3,
    // 子ごとのチャームポイントのイベント（2026-11-20。docs/girls/charm-events.md）。gap：その子のイベントどうしの間（ターン）
    thief: { gap: 2, gazeAt: 3, gazeTurns: 1, maxLoot: 6 },   // 谷間の盗品：盗むたびに胸のアップ。盗品 gazeAt 個から、目が離せなくなる（gazeTurns）
    kiss: { gap: 1 },                                          // 近づく唇：印が増えるたびに、唇が一段ずつ迫る
    peach: { gap: 0 },                                         // 匂いの一枚絵：とろけ 30・60・90 でお尻が浮かぶ。断ると「ぷいっ」
    maid: { gap: 0 },                                          // 記録の頁：弱点を知られた・記録完了で、脚のアップに判が押される
    sweet: { gap: 3 },                                         // なでる手：付け込みの合図・骨抜き・魔力漏出で、手のアップ
    sister: { gap: 0 },                                        // 振り上げた脚：カウント 1 の鐘で掲げ、審判の踏みしめで踏み下ろす
    dancer: { gap: 3 },                                        // 舞台の幕：熱狂 40・100、踊りに目を奪われたとき
    imp: { gap: 2, washSec: 2.6, washAlpha: 0.38 },            // 吹きかけ：もやの上で見とれたとき、唇のアップと、桃色の視界
    succ: { gap: 0 },                                          // 育つ焼き付き：中毒 30・60・80・100 で胸が大きく。100 で画面の右下に焼き付く
    plump: { gap: 0, seenDelay: 1.8 }                          // 特等席：見物を始めると画面の右上に小さく。見られて果てると「見ーちゃった♡」
  },
  // 深い絶頂：経験値の濃さが densityAt 以上なら、どの絶頂でも深くなる（吸い上げ ×drainMul・ツリーの点 ×pointMul）
  deepClimax: { densityAt: 1200, drainMul: 1.5, pointMul: 1.5 },   // 自動プレイ（続けて遊ぶ）で、絶頂の瞬間の濃さの上位 1 割ほど
};
