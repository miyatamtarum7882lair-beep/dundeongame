// File: src/data/balance/growth.js
// balance.js の一部（2026-12-04 に分けた）：成長・癖・柔らかさ・弱さ・敵の学習。すべての暫定値は B に集まる（data/balance.js が組み立てて凍らせる）

export const GROWTH = {
  // ---- 成長・癖 ----
  // ---- 柔らかさ（v6.7）----
  softness: {
    default: 50,
    tiers: { normal: 25, soft: 50, melting: 75 },
    // ⑧ 柔らかさで、拘束の吸うリズムが変わる（1秒あたりの量はほぼ同じ）
    //   柔らかさ 0 で間隔 ×firmEvery（小刻み）、50 で ×1、100 で ×meltEvery（ゆっくり長く吸う）。1回の量も同じ倍率
    //   柔らかい子（soft 以上）で間隔が trickleMinSec 以上なら、吸ったあと trickleAt 後に小さな追加の吸収（1回ぶんの trickleShare）
    // パルスの間隔は柔らかさで変えない（間隔の短い子がいるため）。柔らかさは 1 回の吸い上げの波形で見せる（boundCharmMath.suckWave）
    rhythm: { firmEvery: 1.0, meltEvery: 1.0, trickleMinSec: 1.6, trickleAt: 0.45, trickleShare: 0.3 },
    // ③ 柔らかい子に吸われるたびに、画面の縁がとろけるように染まる（離れてもしばらく残る）
    edge: { minSoft: 50, gainPerPulse: 0.14, decayBoundSec: 14, decayFreeSec: 5, maxAlpha: 0.32 },
    drainBonus: 0.5,          // 柔らかさ 100 で、吸われる量 +50%
    critChance: 0.2,          // 柔らかさ 100 で、どの技でも 20% でクリティカル（フラッシュバック）。ほかの場面の確率も ×(1+柔らかさ)
    critPower: 0.4,           // 柔らかさ 100 で、クリティカルの威力 +40%
    escapeBonus: 0.20,
    touchBonus: 0.15
  },
  // 経験値の濃さの見た目（ui/densityAura.js）：段階ごとに、主人公のまわりのもや・泡・鼓動が強くなる
  //   dangerTier から：画面の縁が脈打ち、警告が出て、心音が鳴り、主人公がつぶやき、近くの子が匂いに気づく。捕まると、その場で宣言される
  densityAura: {
    tiers: [
      { at: 40, label: 'ほんのり甘い', sub: '', color: '#ffb347' },
      { at: 120, label: 'とろり', sub: '', color: '#ff9a5c' },
      { at: 300, label: 'とろとろ', sub: '甘い匂いが、ただよいはじめた', color: '#ff6f91' },
      { at: 700, label: '熟れごろ♡', sub: 'みんな、あなたの匂いに気づいてる', color: '#ff3f8e' },
      { at: 1500, label: '食べごろ♡', sub: '捕まったら……ぜんぶ、吸われちゃう', color: '#e0207a' }
    ],
    beatBase: 60,
    beatPerTier: 14,
    dropsPerTier: 4,
    dangerTier: 4,
    murmurEverySec: 9,      // 主人公のつぶやき
    sniffEverySec: 6,       // 近くの子が匂いに気づく
    sniffRange: 5
  },
  // あきらめる（メニュー。battle/combatGiveUp.js）：HP 1 になって拘束され、思いっきり濃くされてから搾り取られて倒れる
  giveUp: {
    mpKeep: 0.08,          // MP はここまで下がる（すぐに焦らしへ）
    maxBinders: 4,         // 寄ってくる子の数
    drainMul: 1.8,         // 吸われる量
    densityWaves: 4,       // 濃くされる回数
    firstWaveSec: 0.8,
    waveGapSec: 0.9,
    densityFlat: 60,       // 1回で濃くなる量：決まった量 ＋ いまの濃さの割合
    densityPct: 0.4,
    edgeDensityMul: 3,     // 焦らしの間も、濃くなるのが速い
    // あきらめた・倒れたあとの拘束で、スキルウェブのノードを吸い出される（2026-12-11。combatGiveUp.lostWebDrainUpdate）
    // 敗北では残りを defeatBeats 拍に分ける。短い演出は終わる直前に残りを渡す。
    // growMax：1 回の負けで、女の子のウェブと経験値が育つのは、ノードこの数ぶんまで（全部で 139 個を数えると、1 敗で 4 周も育つ）
    webDrain: { firstSec: 0.5, everySec: 0.75, defeatEverySec: 0.8, defeatBeats: 6, growMax: 8, points: { charm: 4, cruel: 4, tease: 4 } }
  },
  // 焦らしの腕前（battle/edgeMastery.js）：敵の種族ごと・永続。焦らすほど上手くなる
  //   経験：焦らし役 1秒 xpPerSec／見ている子 その watchShare 倍（上手な子のを見ると seniorMul 倍）／合図 cueXp／焦らしたあとの絶頂 climaxXp
  //   レベル L から上がるのに needBase + needPer × L。まわりの子より下手なら、1 Lv 差ごとに +catchUpPer（最大 catchUpMax 倍）
  //   L ごとに：焦らす時間 +secPer／焦らしの間に濃くなる速さ +densityPer／技で濃くする量 +hitDensityPer／凝縮の速さ +condensePer（それぞれ上限つき）
  edgeMastery: {
    max: 99,
    needBase: 6,
    needPer: 1.5,
    xpPerSec: 1,
    watchShare: 0.4,
    seniorMul: 2,
    cueXp: 2,
    climaxXp: 3,
    catchUpPer: 0.2,
    catchUpMax: 3,
    secPer: 0.03, secMax: 3,
    densityPer: 0.05, densityMax: 5,
    hitDensityPer: 0.03, hitDensityMax: 3,
    condensePer: 0.02, condenseMax: 2.5,
    announceFrom: 5,
    titles: [[0, '焦らし見習い'], [5, '焦らし上手'], [15, '寸止め名人'], [30, '焦らしの達人'], [60, '寸止めの女王']]
  },
  // 永続デバフの台帳（battle/permanentDebuffs.js）。resistStep：部位の耐性が 0 より下がった分を、この量ごとに 1 段と数える（消すときも 1 段ずつ戻る）
  // 永続デバフ「◯◯に弱い」（data/weaknesses.js・battle/weakness.js）。すべての女の子で共通
  //   step：果てる・負けるたびに増える弱さ（%。上限なし）／globalPer：弱さが step 増えるごとに、すべてのドレイン +この %
  weakness: { step: 7, globalPer: 1 },

  // ---- 敵の学習（v6.6）----
  learning: {
    markMax: 100,
    tiers: { familiar: 30, knowing: 65 },
    gain: {
      beatenDown: 8,
      climaxDefeat: 12,
      charmDefeat: 12,
      beggingDefeat: 12,
      betrayalDefeat: 14,
      charmSuccess: 5,
      beggingSuccess: 6,
      climax: 3
    },
    loss: { kill: 2, resistCharm: 1 },
    bystanderRate: 0.5,         // 同じ戦闘にいた他の種族への加算率
    clearDungeonLoss: 5,        // ダンジョンクリアで全種族から引く量
    weight: { attackCut: 0.6, bindGain: 1.0, tacticGain: 0.6, specialGain: 0.6 },
    rememberBoost: 0.6,         // 最後に負けた技の重みの上乗せ
    rememberTierBonus: { stranger: 0, familiar: 0.2, knowing: 0.4 },
    codexBase: { attack: 3, bind: 2, special: 1, tactic: 1 }   // 図鑑の「傾向」の基準
  }
};
