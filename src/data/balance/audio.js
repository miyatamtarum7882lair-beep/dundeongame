// File: src/data/balance/audio.js
// balance.js の一部（2026-12-04 に分けた）：音。すべての暫定値は B に集まる（data/balance.js が組み立てて凍らせる）

export const AUDIO = {
  // ---- 音 ----
  audio: {
    // 2026-12-25（音がぶつぶつする）：docs/se-master.md の「途切れ」
    //   latencySec：音をまとめて渡す長さ。短いほど早く鳴るが、少しの遅れで途切れる（'interactive' だと 0.01）
    //   bake：合成音の作り置き（core/seBake.js）。variants：1 つの音につき何通り作るか／maxSec：合計の上限（1 秒で約 0.35 MB）／maxLenSec：これより長い音は作り置かない
    //     liveMax：その場で組み立てて鳴らす部品の合計の上限。こえるときは、先に書き出してから鳴らす／gapMs：裏で書き出す間隔／idleTimeoutMs：作り足し（2 通り目から）を、手が空くまで待つ長さ
    latencySec: 0.025,
    bake: { enabled: true, variants: 3, maxSec: 260, maxLenSec: 6, liveMax: 150, gapMs: 25, idleTimeoutMs: 3000 },
    // 環境音（2026-12-28。core/ambience.js・data/ambience.js・docs/ambience.md）：録音は −30 LUFS にそろえてある（tools/ambience-build.mjs）。gain は全体の大きさ（設定の「環境音」のはじめの 80% で、曲より 10 デシベルほど小さい。測るのは tools/ambience-tour.mjs）
    //   inSec・outSec：場面が替わるときの、入り・消え／keep：いまの場面のほかに、覚えておく録音の数／drift*：大きさのゆっくりしたゆれ（every 秒ごとに、low〜1 倍）
    //   duck：拘束中・メニュー中の大きさ／shot*：単発の音の、高さのゆらぎ・左右の広さ／shotDuckMin：duck がこれより小さいあいだは、単発の音を足さない
    // place（2026-12-29。dungeon/ambienceSpots.js）：音の出どころの向き。enabled：false で、前のように、どこからともなく
    //   pan：左右の強さ（0〜1）・soft：すぐそばで左右に振れすぎない・ref：半分の近さになる距離（マス）・peak：すぐそばでの大きさ・wide：いつも聞こえている分
    //   hideHz：見えない所の音のこもり・everySec：置き直す間・glideSec：動くはやさ／shotRange：単発の音を鳴らす所の遠さ・shotFar・shotPeak：遠い／近い単発の大きさ／underMul・underHz：地下で聞く、地上の音
    ambience: { place: { enabled: true, pan: 0.85, soft: 2, ref: 4.5, near: 3, peak: 1.45, wide: 0.5, hideHz: 3600, everySec: 0.15, glideSec: 0.35, shotRange: 16, shotFar: 0.45, shotPeak: 1.25, underMul: 0.45, underHz: 900 },
      gain: 0.56, inSec: 3, outSec: 1.8, keep: 3, driftEvery: 6, driftLow: 0.72, duck: { bound: 0.4, paused: 0.55 }, duckSec: 0.9, shotSway: 0.03, shotPan: 0.75, shotDuckMin: 0.8 },
    maxVoices: 28,   // 2026-11-29：16 → 28（重なる SE が多く、古い音が途中で切れていた）
    // 2026-11-29（まき散らしなどで、音がぶつぶつになる）：
    //   sameMax：同じ音が同時に鳴る数の上限（SE_TABLE の maxSame で個別に）／sameSkipSec：同じ音が 2 つ以上鳴っていて、この秒数のうちにまた来たら、鳴らさない
    //   duckFrom：鳴っている数がこれをこえると、新しい音を √(duckFrom / 数) 倍に／maxSources：鳴っている音の部品（発振器・ノイズ）の合計の上限
    //   上限をこえたときに止めるのは、いちばん早く鳴り終わる音（古い順ではない）
    sameMax: 3, sameSkipSec: 0.06, duckFrom: 10, maxSources: 600,   // 2026-12-02：400 → 600（本物の録音の粒を使う音は、部品が多い）
    // 余韻の静けさ（2026-11-30。audio.setCalm）：BGM を gain 倍まで小さく・hz より高い音を落とす。sec 秒かけて
    calm: { gain: 0.45, hz: 1400, sec: 1.2 },
    // 効果音の仕上げ（2026-11-29。core/seMaster.js）：すべての SE を、ひとつの段でまとめる。enabled: false で、前の鳴り方に戻る
    //   reverbSend：ふつうの音の響きへの送り／reverbClear：耳元の音（乾いて近く）／behindReverbMul：背後の音（遠く）
    //   exciter：低音の倍音（小さなスピーカー向け）／drive：ゆるい飽和／shelfHighDb・mudCutDb：つや・濁り／comp・limiter：まとめる・割れない
    //   gainJitter：毎回の大きさの揺らぎ／dupWindowSec・dupGainMul：同じ音が同時に重なったら、あとの音を小さく／noiseCorr：ノイズの左右の似かた
    fx: { enabled: true, reverbSend: 0.14, reverbClear: 0.05, behindReverbMul: 1.8, reverbSec: 1.6, reverbDamp: 0.55, reverbReturn: 0.9,
      exciter: 0.3, drive: 1.4, shelfHighDb: 1.5, mudCutDb: -1.5, lowCutHz: 35, makeup: 1.1,
      comp: { threshold: -18, knee: 12, ratio: 3, attack: 0.004, release: 0.24 }, limiter: { threshold: -3, ratio: 20, attack: 0.001, release: 0.15 },   // 2026-11-29：release を長く（重なったとき、ざらつかない）
      gainJitter: 0.06, dupWindowSec: 0.035, dupGainMul: 0.55, noiseCorr: 0.7 },
    // 低音の譲り合い（2026-12-22。core/audio.js の yieldLow）：低い音が主の SE（data/seTrim.js の SE_LOW）が重なったら、弱いほうの、hz より下を db 下げる（低い音が響いているあいだだけ）。holdSec まで。recover：戻る速さ。distDb：1 マス離れるごとに、弱いとみなす
    lowYield: { enabled: true, hz: 240, db: -10, holdSec: 0.5, recover: 0.12, distDb: 0.8 },
    // 音の主役（2026-12-31。core/seFocus.js・data/seFocus.js）：主役の音が鳴っているあいだ、ほかの音を下げる。どの列も、主役の強さ 0〜3
    //   smallDb：小さな音（歩く・札・しずく）／midDb：ふつうの音／smallMax：小さな音が同時に鳴ってよい数／holdPart・holdMax：下げておく長さ（音の長さに対する割合・上限の秒）
    focus: { enabled: true, smallDb: [-3.5, -7, -11, -14], midDb: [-1.5, -3, -5, -7], smallMax: [9, 2, 1, 0], attack: 0.025, recover: 0.16, holdPart: 0.7, holdMax: 2.2 },
    // 吸われる音（2026-12-31。ui/drainAudio.js・data/drainSounds.js。どの列も、小・中・大・特大）
    //   tierAt：下がったレベル ÷ 下がる前のレベル が、これ以上で 中・大・特大／oneLevelMax：1 段だけ下がったときの、いちばん大きい段
    //   gain：役ごとの大きさ（squish：②③の最中の「ぐにっ」／manaUnder：大きなドレインと重なった魔力の音に、掛ける）／waitSec：つぎの吸い上げを待つ秒（来なければ、飲みこむ）／phraseSec：一続きの長さ（こえたら、その拍で飲みこむ）／longHits：これだけ続けて吸ったら、少なくても「中」の飲みこみ
    //   pullGapSec：吸い付きの最短の間（前からの「ぐにっ、ぐにっ」と同じ 0.12）／forgetSec：これだけ間があくと、深まりが、はじめに戻る／smallTakeSec：小さな「ごくっ」の最短の間・climaxTakeSec：絶頂の拍の中での間
    //   scene：見せ場（start 絶頂の瞬間・deep 深い絶頂・final 最後のドレイン）の、最低の段と、飲みこむまでの秒（射精音の録音が引くのを待つ）
    drain: { enabled: true, tierAt: [0.003, 0.012, 0.04], oneLevelMax: 2,
      gain: { pull: [2.1, 2.2, 2.22, 2.24], take: [1.3, 1.44, 1.46, 1.48], lose: [1.45, 1.7, 1.95, 2.2], mana: [0.55, 0.62, 0.7, 0.65], squish: 1.3, manaUnder: 0.55 },
      waitSec: 0.42, phraseSec: 1.15, longHits: 4, pullGapSec: 0.12, forgetSec: 3, smallTakeSec: 1.4, climaxTakeSec: 1.7, manaGapSec: 0.7,
      scene: { start: { tier: 2, wait: 1.3 }, deep: { tier: 3, wait: 1.3 }, final: { tier: 3, wait: 1.75 } } },
    seTrim: true,             // 2026-12-22：効果音の大きさをそろえる（data/seTrim.js）。false で、前の大きさに戻る
    muffleMinHz: 650,         // 両耳をふさがれたときに、周りの音がここまでこもる
    pitchJitter: 0.06,
    allyGain: 0.7,
    fileExts: ['ogg', 'mp3', 'wav'],
    kissBindGain: 2.6,      // 拘束中のキスの録音（大きめ）
    // 2026-12-06：耳舐め魔法・耳拘束の録音と、拘束中のボイス（assets/stream/voice/）。どれも左右の耳元に 1 人ずつの録音で、その側に子がいるチャンネルだけ鳴らす
    earLickGain: 2.4, earKissGain: 2.2,
    // 2026-12-20：耳舐めの録音を 7 本に（片耳 3 種 × 左右・ふたりがかりの W）。earLickMix：録音ごとの大きさ合わせ（測った大きさから）。段 earLickBreathDeep・earLickMoanDeep から、息まじり・あえぎへ
    earLickMix: { W: 1.5, Slow: 1.7, Breath: 1.0, Moan: 1.3 }, earLickBreathDeep: 2, earLickMoanDeep: 4,
    bindVoice: { gain: 1.7, fadeSec: 1.2, moanBelow: 0.4, centerMul: 0.6, behindHz: 2400 },   // moanBelow：我慢がこの割合より下で、あえぎ。centerMul：正面・背後の子は、左右とも、この大きさ。behindHz：真後ろの子の声のこもり（Hz。ui/bindVoiceMix.js）
    // 仲間の危機（2026-12-07。combatCompanion.companionPerilSe）：from より吸われると、喘ぎが moanBoost まで大きく・maxDist マスより遠くには聞こえない（聞き逃させない）。
    //   everySec ごと（深いほど短く）に、警報と鼓動と仲間の声。brinkAt で「果てる寸前」の声
    companionPeril: { from: 0.45, everySec: 3.4, minSec: 1.6, moanBoost: 0.9, maxDist: 3, brinkAt: 0.8, gain: 1.0 },
    kissSeMul: 1.8,         // キスの効果音（合成音・録音）全般の音量倍率
    // 投げキッスの鳴らし方（2026-12-25。battle/blownKiss.js・docs/shots.md）。「ちゅっ」の音そのものは変えない。enabled: false で、前の鳴り方に戻る
    //   sizePitch・pitchMin：キスが大きいほど、投げた音を低く（大きさの −sizePitch 乗。pitchMin まで）
    //   leftSec：近づく合図（kissDrift）を鳴らす、着くまでの残りの秒。nearGain：その大きさ／afterThrowSec：投げてからこの秒数までは鳴らさない／sideMul：一度に何個も飛ぶときの、まわりの弾
    //   hitGain：小さすぎる当たりの音だけ、持ち上げる倍率（耳に残る余韻にも）／missGain：よけた音の大きさ（前は 0.4）
    //   hitLead：「ちゅっ」の前に「ひゅっ」がある当たりの音と、その「ひゅっ」の長さ（秒）。着く hitLead 秒前に「ひゅっ」を鳴らし、着く瞬間に「ちゅっ」を合わせる
    blownKiss: { enabled: true, sizePitch: 0.2, pitchMin: 0.74, leftSec: [1.35, 0.8, 0.35], nearGain: [0.42, 0.6, 0.8], afterThrowSec: 0.3, sideMul: 0.6,
      hitGain: { hunterKiss: 3.5, heartPop: 2.2, deepDrainKiss: 1.2 }, hitLead: { hunterKiss: 0.28 }, missGain: 1.0 },
    muffleEnabled: false,    // 両耳ふさぎなどで周りの音をこもらせるか（こもらせない）       // 拘束中の左右のキスの録音の音量
    vacuumFadeSec: 1.4,      // バキュームの録音を、技の終わりにフェードで止める秒数
  },
  spatial: {
    panStrength: 0.9,
    panCurve: 0.5,      // 2026-12-06：左右の度合いのカーブ（1：そのまま。小さいほど、少しの横ずれでも、はっきり片側から）
    behindDot: -0.4,
    facingRelative: true,   // 2026-12-09：左右を主人公の向きから（false：画面の左右）
    behindLowpassHz: 2200,
    verticalPitch: 0.04,
    // 2026-12-02：立体定位（core/spatial3d.js・spatialPan.spatialFor）。enabled: false で、前の左右の音量差だけに戻る
    //   itdSec：両耳の時間差の最大／shadowHz：真横の音の、遠い耳に届く高さの上限（頭の影）／farGain：真横の音の、遠い耳の大きさ／nearEarGain：近い耳を少し大きく
    //   behindHz：真後ろの音のこもり／notchDb：背後の耳の形のくぼみ（8 kHz）／distK・distMin：距離での小ささ／airHzFar・airTiles：遠いほど高い音が消える
    //   reverbPerTile：遠いほど響く／width：真ん中の音に残す広がり
    //   near（耳元）：farCut（反対の耳をどれだけ消すか）・farHz（反対の耳に届く高さ）・nearBoost（近い耳を大きく）・lowDb/lowHz（近接効果の低音）・highDb/highHz（息の細部）・dry（響きを消す）
    //   nearBy：耳元の度合い（斜めの隣・前後の隣・2 マス横）
    ear3d: {
      enabled: true, itdSec: 0.00066, shadowHz: 1700, farGain: 0.12, nearEarGain: 0.18, behindHz: 3400, notchDb: -7,
      distK: 0.11, distMin: 0.42, airHzFar: 5200, airTiles: 12, reverbPerTile: 0.1, width: 0.1,
      near: { farCut: 0.9, farHz: 650, nearBoost: 0.35, lowDb: 5, lowHz: 230, highDb: 4.5, highHz: 5200, dry: 0.92 },
      nearBy: { nearDiag: 0.55, nearFront: 0.3, nearTwo: 0.22 }
    }
  }
};
