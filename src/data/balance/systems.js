// File: src/data/balance/systems.js
// balance.js の一部（2026-12-04 に分けた）：スキルウェブ・こぼれ・戦術・限界・収穫など。すべての暫定値は B に集まる（data/balance.js が組み立てて凍らせる）

export const SYSTEMS = {
  // スキルウェブ（docs/skill-web.md）：中央が開いたとき、同じ系統の子・同じステージの子のゾーンに入る点（ゾーンごと）
  // deeds（2026-11-21）：絶頂のほかにも、ウェブが進む（battle/combatTree.js の webDeed）。自分から誘惑に乗ったときほど、多い
  //   accept 誘いを受け入れた／deliberate わざと当たった／timeout 黙っていた（断らなかった）／lured 自分から食らいに行った
  //   showTouch 見せつけに触れた（invited：誘いに乗って触れた）／bindIdle 拘束中、もがかない（bindIdleAfter 秒から、毎秒）
  //   crit 女の子の攻めが、クリティカルに当たった
  //   climaxMul：絶頂のしかたで入る点の倍率／climaxBonus：絶頂させた子に、さらに（3 本とも）
  web: { spreadLineage: 6, spreadStage: 2,
    deeds: {
      accept: { charm: 4, tease: 2 },
      deliberate: { charm: 5, cruel: 2 },
      timeout: { charm: 2, tease: 2 },
      lured: { charm: 3, cruel: 2 },
      showTouch: { charm: 3 },
      showTouchInvited: { charm: 5, tease: 2 },
      bindIdle: { cruel: 0.6, tease: 0.6 },
      crit: { cruel: 3, charm: 1 }
    },
    bindIdleAfter: 2,
    climaxMul: 2.5,
    climaxBonus: { charm: 2, cruel: 2, tease: 2 } },
  // 拠点の「織り直しの祭壇」（battle/webTrade.js）：雪辱ポイントの出し入れ
  //   weakStepCost：永続デバフを 7% 消す値段／eraseBase + erasePerStep × 段：敵のウェブのノードを 1 つ消す値段（後ろほど高い）
  //   sellGain：敵のウェブのノードを 1 つ開いたときにもらえる雪辱ポイント（少なめ。消す値段より必ず安い）
  // 拠点の「補充の箱」：持っている数が、この数より少なければ、この数にする（補充の心得の段 0〜3）
  refill: [
    { manaVial: 1 },
    { manaVial: 2, purifyingDrop: 1 },
    { manaVial: 2, purifyingDrop: 2, trapSight: 1 },
    { manaVial: 3, purifyingDrop: 2, trapSight: 2 }
  ],
  spillBindWeightMul: 1.8,   // こぼれ拘束を持つ子は、拘束を選ぶとき、こぼれ拘束をこの倍選びやすい（2026-11-29）
  // リアルタイムの遠距離攻撃（2026-11-29。battle/combatShots.js・data/girlShots.js）
  //   collectEvery：1 ターンにこの回数受けるたびに、すべての子がこぼれた雫へ 1 歩（collectRange マス以内の雫）
  //   向き：正面 キスマーク ×frontMarkScale の大きさ／背後 まき散らし backSpill つぶん／左右「耳に弱い」+sideEarPct%・音がその耳に残る
  //   sideEarLockChance：左右から当たった投げキッス（耳拘束を持つ子）が、そのまま耳に吸い付く確率
  // 攻撃の向き（2026-11-29。battle/combatDirection.js・data/girlDirs.js）：技が当たると chance で、部位 × 向きの効果（mpRate・weakPct・spill・bindMul）。
  //   得意な向きなら必ず・×favPow。その子の吸う量 ×(favMul ＋ 周 × favLapK ＋ 開いたノードの割合 × favOpenK。ウェブのぶんは favWebMax まで)
  dirSkill: { chance: 0.4, favPow: 1.5, favMul: 1.2, favLapK: 0.05, favOpenK: 0.2, favWebMax: 0.5, mpRate: 0.015, weakPct: 2, spill: 1, bindMul: 1.6 },
  //   2026-11-29 直し：hitSpillChance・hitSpill：正面・横から当たっても、この確率で hitSpill つぶん、こぼれる（背後だけでは、ほとんど起きなかった）。
  //     multi：撃つ子が 2 人以上いると、ひとりの間隔 ×(1 + everyPer × (人数 - 1))（everyMax まで）・だれかが構えてから gapSec 秒は、ほかの子は構えない。
  //     遠距離攻撃から、耳拘束には移らない（sideEarLockChance・cross.earLockChance は、なくした）。キスマークは、frontMarkScale 1.8 → 1.2
  // 2026-12-01：speedMul（弾の速さ。全体に遅く）・streak（連続ヒット：つづけて当たるほど、溜め ×(1 + aimPer×k)・大きさ ×(1 + sizePer×k)・速さ ÷(1 + slowPer×k)。k は maxK まで。
  //   need：その子に streak.need が無いときの回数。行動は data/girlShots.js の streak）。collectEvery・collectRange は使っていない（前の「5 回でみんなが動く」）
  // 多段の技（2026-12-01。combatSkillKind.multiHitDebuff）：minHits 回以上当たる技は、perHits 回ごとの節目（最後を除く）で chance の確率で一時状態（turns ターン）。1 回の技で maxPerSkill まで
  multiHit: { minHits: 4, perHits: 3, maxPerSkill: 2, chance: 0.45, turns: 1 },
  // 大きな胸・お尻（2026-12-01。combatBigBody.js・docs/stage4/design.md 3-6）。どの子が持つかは girls[子].body
  //   growNeed：大きさが 1 つ上がる育ちの点（吸う drainPts・拾う pickPts）／max：大きさの上限（ここで、はち切れ）
  //   drainPer：大きさ 1 つごとの吸う量 ＋／burstTurns・burstDrainMul：はち切れたあと／afterBurst：はち切れたあとの大きさ
  //   bounceMul：弾力の側から叩いたときのダメージ ×／bounceSpill・bounceSpillPer：弾かれてこぼれる確率（＋大きさ 1 つごと）
  //   pressPer：胸・お尻の技 1 回でたまる圧（× 大きさ）／pressDecay：まわりに大きい子がいないターンに抜ける圧／pressSpillDiv：圧のこぼれの量
  // 付けられ物（デメリット装備。2026-12-01。combatGear.js・data/forcedGear.js）
  //   skillChance：付ける技が当たったとき／perGearMax：同じ物の上限／totalMax：全部の上限／floorsToLoosen：何階抜けるとゆるむか
  forcedGear: { skillChance: 0.35, perGearMax: 2, totalMax: 5, floorsToLoosen: 2 },
  bigBody: { growNeed: 5, drainPts: 1, pickPts: 2, max: 5, drainPer: 0.06, burstTurns: 3, burstDrainMul: 1.3, afterBurst: 3, burstShots: 4, buttonSpeed: 4,
    bounceMul: 0.5, bounceSpill: 0.25, bounceSpillPer: 0.08, pressPer: 7, pressDecay: 12, pressSpillDiv: 3,
    underTurns: 2, rippleAt: 3, ripplePer: 0.12, cleaveAt: 2 },   // 下敷きのターン（＋大きさ/2）・揺れの波紋・谷間にしまう大きさ
  // love（2026-12-01）：連続で当たるほど重い（streakMpPer × 連続。streakMax 倍まで）・恋わずらい（drainPer × 回数。max まで）・連続のこぼれ（spillPer × (連続-1)。spillMax まで）
  //   gazeAt 見とれ・weakAt その部位に弱く weakPct・captureAt とりこ（引き寄せられて捕まる。吸う量 ×captureDrainMul）
  // firstAimSec（2026-12-13）：射程に入ってから・拘束やシーンが終わってから、構えるまで待つ秒（3 → 5）。aimMul：構え（予告）の長さの倍率
  // self（2026-12-13）：自分から当たりにいった（into：落ちる場所へ歩いた・still：構えから着弾まで棒立ち）→ 我慢の減りが ×intoMul／×stillMul・堕ち度 fall。
  //   耳舐め：lickStillSec 秒より長く棒立ちでなめられていると「自分から」→ 我慢 ×lickMul・熱 lickHeatPerSec／秒
  // overload（2026-12-13）：当たるたび熱 +1（自分からは selfHeat）。climaxAt で、最後に当てた子のシーン（限界の外で果てる）。最後に当たって holdSec 秒たつと decaySec 秒に 1 ずつ冷める
  // density（2026-12-13）：当たるたび、経験値が gain × 威力 濃くなる（我慢が多くても）。自分からは ×selfMul。耳舐めは 1 秒に lickPerSec
  shots: { firstAimSec: 5, aimMul: 1.3,
    self: { intoMul: 2.2, stillMul: 1.6, stillSlack: 0.2, fall: 0.25, lickStillSec: 2.5, lickMul: 3.2, lickHeatPerSec: 0.9, lickEarMul: 1.4 },   // 2026-12-20：棒立ちの耳舐めを強く（前は ×2.0・熱 0.5）。lickEarMul：耳とろけ
    //   2026-12-14：limitOnly：熱がたまるのは限界のあいだだけ（限界に入るときは 0 から）。熱に弾の威力は掛けない。climaxAt 8 → 12・selfHeat 2 → 1.5
    overload: { limitOnly: true, climaxAt: 12, holdSec: 3, decaySec: 5, warnAt: 0.6, selfHeat: 1.5 },
    density: { gain: 6, selfMul: 1.8, lickPerSec: 1.5, lickSelfMul: 3.0 },
    love: { streakMpPer: 0.35, streakMax: 3, drainPer: 0.06, max: 0.9, spillPer: 0.2, spillMax: 0.8, gazeAt: 3, weakAt: 6, weakPct: 2, captureAt: 10, captureDrainMul: 1.3 }, speedMul: 0.7, streak: { need: 4, aimPer: 0.45, sizePer: 0.35, slowPer: 0.3, maxK: 4 }, frontMarkScale: 1.2, backSpill: 2, sideEarPct: 2, hitSpillChance: 0.45, hitSpill: 1,
    //   crowdGap（2026-12-30）：水の都のように、ほとんどの子が撃つ所での、構えの間（秒）。次から次へと飛んでこないように、長く
    multi: { gapSec: 0.9, crowdGap: 2.2, everyPer: 0.25, everyMax: 1.75 },
    // 移動を控えめに（2026-11-29。combatShots.shooterRest）：射程の内側では inRangeHold、外では outRangeHold の確率で、その番は歩かない
    move: { inRangeHold: 0.75, outRangeHold: 0.45 },
    // 挟み撃ち（2026-11-29。combatShots.shotCross）：反対側どうし（左と右・前と後ろ）の 2 人の弾が windowSec 秒のうちにそろって当たると、挟み撃ち。
    //   左右：「両耳キス」（耳に弱い +sideEarPct × earMul・両耳に音が残る）／前後：大きなキスマーク（markScale）と、まき散らし spill つぶん
    //   どちらも、我慢を drainMul 倍吸う。syncChance：撃つ子がいると、反対側の子が合わせて構える（予告「挟み撃ち」が出る）
    cross: { windowSec: 1.2, syncChance: 0.45, earMul: 4, drainMul: 2, markScale: 1.4, spill: 3 } },
  // 結界を張る子のウェブ（2026-11-29。combatGimmick.placeBarrier）：k = 開いたノードの割合 × openK ＋ 回り終えた周 × lapK（max まで）
  //   結界の硬さ ×(1 + k)・続くターン +3k・radiusAtLaps 周から囲いの輪 +1・k が bindFrom を超えたら、囲いの中にいると毎ターン bindPer × k の確率で足をとられる（bindMax まで。2026-12-29：前は、我慢が減っていた）
  barrierWeb: { openK: 1, lapK: 0.4, max: 4, radiusAtLaps: 3, bindFrom: 0.6, bindPer: 0.12, bindMax: 0.45 },
  // 直接は攻めない技（2026-12-29。data/indirectSkills.js・battle/combatIndirect.js）：使ったあと、この数のターンは、同じ技を選ばない（種類ごと）
  indirect: { cooldown: { clone: 3, swap: 3, barrier: 5, place: 4, call: 5, stance: 3, bless: 5 } },
  // 女の子の蜜室（2026-12-30。docs/girl-domains.md。battle/combatGirlDomain.js・dungeon/domainGround.js）：魔性になった子が、まわりのマップを自分の場所に変える
  //   r：まん中からのマス（4 なら 9×9）・minFloor：床がこれより少ない所では開けない・openRange：主人公がこの近さに来ると予告する・inset：開くとき、主人公がふちから何マス内側にいる所を選ぶか（ふちに置くと、1 歩で出られてしまう）・chance：開ける子がいるとき、1 ターンに予告を出す確率
  //   wait：主人公が外へ逃げたあと、中で待つターン。すぎると、たたんで追ってくる（休みは無く、追いつけば、かならずまた予告する）・veil：外からの攻撃の通り方（中へ入らないと、まともに効かない）・back：技で外へ飛び出しても、ふちからこのマス数までなら、中へもどる・cooldown：外へ押し出されて（縮んで）消えてから、その子がまた開けるまで・rest：だれの蜜室でも、消えてから、だれかが開くまで・broken：叩かれてほどけたあと・retry：せまくて開けなかったあと
  //   webBoost：開いているウェブのノードを、さらに何周ぶん強くするか・power：吸う量の倍率・cooldownMul：分身・結界など、直接は攻めない技の間隔
  //   guest：ほかの魔性の子が、開いてから wait ターンたつと、毎ターン chance の確率で、重ねる（仲よし）か、奪い合う（ちがう子）。1 つの蜜室で 1 回
  //   clash：奪い合いの強さ＝レベル ×（残り HP。0 でも hpFloor）×（ウェブの周 1 つごとに lapMul）× ボス級 eliteMul。開いているほうは homeMul・luck：運のはば・stun：負けた子が動けないターン・sec：ぶつかり合う秒
  //   traits：子ごとの効き目（data/girlDomains.js）。mire.share 濃い床の割合・hop.every 何ターンに 1 回・mend.hpRate 1 ターンの回復・guard.mul 受ける傷・reach.add 射程・hold.mul ほどく力
  //     gather.max 1 ターンに集めるこぼれ・crowd 何ターンごとに r マスまで呼ぶか・中の子の倍率・heat.density 1 ターンの濃さ・dice.mul 開いたときに振る賽の目 1〜6 の、吸う量の倍率（power のかわり。消えるまで変わらない）
  //     swell：半径 from（5×5）で開き、こぼれるたびに 1 マスずつ to（11×11）まで広がる・叩かれると縮む（hurtEvery ターンに 1 回）。minFloor 開くのに要る床・swift.steps 余分に動くマス・sure.crit 深く決まる（フラッシュバック）確率の上乗せ
  //   plan：蜜室の間取り（2026-12-31。data/domainPlans.js・battle/domainPlan.js）。数はぜんぶ仮。gain：その子の蜜室の中で、捕まる（caught）・外から自分で入る（enter。1 つの蜜室で 1 回）・こぼす（spill。1 ターンに 1 回）・果てる（climax。深ければ +deep）で入る点
  //     need：部屋がふえる点（戸口 door・床 floor・奥 inner）。戸口 1 pull 開いたとき引き寄せるマス／2 veil 外からの攻撃の通り方／3 soon また開くまでの間の倍率。奥 1 power 吸う量に足す／2 webBoost 上の webBoost のかわり／3 ひとまわり大きく開く
  //     ups：床の部屋。効き目の数値を、1 段目・2 段目（効き目が 1 つだけの子は、2 段目まで）でどこまでよくするか
  girlDomain: {
    r: 4, minFloor: 40, openRange: 4, inset: 2, chance: 0.35, wait: 5, veil: 0.4, back: 3, cooldown: 16, rest: 8, broken: 6, retry: 3, webBoost: 1, power: 1.25, cooldownMul: 0.5,
    guest: { wait: 3, chance: 0.4 }, clash: { hpFloor: 0.4, lapMul: 0.15, eliteMul: 1.5, homeMul: 1.1, luck: 0.25, stun: 2, sec: 1.1 },
    traits: {
      mire: { share: 0.34 }, hop: { every: 2 }, mend: { hpRate: 0.03 }, guard: { mul: 0.55 }, reach: { add: 2 }, hold: { mul: 1.35 }, swift: { steps: 1 }, sure: { crit: 0 },
      gather: { max: 3 }, crowd: { every: 4, r: 9, mul: 1.2 }, heat: { density: 14 }, dice: { mul: [0.8, 1, 1.2, 1.5, 2, 2.6] },
      swell: { from: 2, to: 5, minFloor: 14, hurtEvery: 1 }
    },
    plan: {
      gain: { caught: 1, enter: 1, spill: 1, climax: 3, deep: 1 },
      need: { door: [2, 5, 10], floor: [4, 10], inner: [3, 9, 18] },
      pull: 1, veil: 0.25, soon: 0.6, power: 0.1, webBoost: 1.5,
      ups: {
        mire: [{ share: 0.44 }, { share: 0.52 }], hop: [{ every: 1 }, { every: 1, behind: true }], swift: [{ steps: 2 }], mend: [{ hpRate: 0.045 }, { hpRate: 0.06 }], guard: [{ mul: 0.45 }, { mul: 0.38 }],
        reach: [{ add: 3 }, { add: 4 }], hold: [{ mul: 1.5 }, { mul: 1.65 }], gather: [{ max: 5 }, { max: 8 }], crowd: [{ every: 3, mul: 1.3 }, { every: 2, mul: 1.4 }], heat: [{ density: 20 }, { density: 26 }],
        sure: [{ crit: 0.15 }, { crit: 0.3 }], dice: [{ noOne: true }, { noOne: true, twice: true }], swell: [{ hurtEvery: 2 }, { hurtEvery: 3 }]
      }
    }
  },
  // 敵の意地悪な作戦（2026-11-29。battle/combatScheme.js）
  //   finishAt：我慢がこの割合以下で、こぼれのとどめ（こぼれ技 ×finishMul・ほかの技と拘束 ×finishOtherMul）
  //   keepBelow：この割合以下（finishAt より上）で、こぼし続ける（こぼれ技 ×keepMul・果てさせる技 ×keepOtherMul）
  //   growUntil：濃さがこれに届くまで、果てさせる技 ×growFinishMul・焦らしの技 ×growEdgeMul。届いたら、果てさせる技 ×ripeFinishMul
  scheme: { finishAt: 0.012, finishMul: 10, finishOtherMul: 0.3, keepBelow: 0.3, keepMul: 3, keepOtherMul: 0.3, growUntil: 400, growFinishMul: 0.15, growEdgeMul: 1.6, ripeFinishMul: 2.2 },
  webTrade: { weakStepCost: 30, eraseBase: 25, erasePerStep: 6, sellGain: 4, lapEraseMul: 0.8, socketCost: 80, planCost: [30, 60, 100] },   // planCost：蜜室の間取りを 1 部屋消す値段（その段の 1・2・3 番目）
    // socketCost：奪われた力を取り返す値段（段ごと。battle/girlSockets.js）   // lapEraseMul：一周分まとめて消すと、1 つずつ消す合計の、この倍（2026-11-29）
  // レアスキル（data/rareSkills.js・battle/rareSkill.js）。勇者のウェブのブリッジの先。冒険に持っていけるのは 1 つだけ
  //   cost：開く値段（雪辱ポイント）。bladeMul 剣気のダメージ・reasonMul 理性の吸われる量・sealMul 封印で残る弱さの割合・vowRpMul 誓いの雪辱ポイント
  // 女の子ごとの立ち回り（2026-11-19。docs/girls/tactics.md）：似たり寄ったりにならないよう、ひとりずつ違う役割
  //   thiefSteal：拘束されている主人公から、隣でスリを働く（every ターンに 1 回）
  //   kissSignal：キスの印が at になると、階の子みんなに居場所を知らせる（1 階に 1 回）
  //   peachShove：お尻で、ほかの子のいるほうへ押しやる（scan マス先に子がいるとき、chance）
  //   maidCoach：観察 at から、ほかの子に主人公の弱点を教える（その部位の技を mul 倍選びやすい）
  //   sweetNap：安心 at 以上で、彼女のそばで何もしないと「魔力漏出」（turns。力が抜けていく）
  //   sisterChorus：dist マス以内で、ほかの子の技が当たっても、審判のカウントが減る（1 ターンに 1 回）
  //   impSupport：ほかの子が拘束していると、離れたまま範囲の吐息で援護（範囲の技を mul 倍選びやすい）
  //   dancerCheer：まわり range マスの子に声援の舞（turns ターン、吸う量 ×mul。every ターンに 1 回）
  tactics: {
    thiefSteal: { every: 3 },
    kissSignal: { at: 3 },
    peachShove: { chance: 0.4, scan: 3 },
    maidCoach: { at: 2, mul: 1.6 },
    sweetNap: { at: 60, turns: 3, dist: 1 },
    sisterChorus: { dist: 3 },
    impSupport: { mul: 3 },
    dancerCheer: { range: 3, turns: 3, mul: 1.25, every: 5 }
  },
  // 床のトラップ（docs/traps.md・data/floorTraps.js・battle/combatFloorTraps.js）。踏むまで分からない（罠見の水晶で見える）
  //   perFloor：1 階あたりの数（perFloorAdd × (階 - 1) を足す）／onPath・onChoke：踏まれやすい所に置く／goodRate：良い効果の割合／minStartDist：来た階段からこのマス数より近くには置かない
  //   heal：癒やしの泉の MP（最大の割合）／buffTurns：加護・力・苔のターン／rpBase：雪辱の欠片（+ 階）
  //   fogTurns・leakTurns・pitTurns・exposeTurns：一時状態のターン／shackleSteps：近くの子が寄ってくる歩数
  //   memoryDensity：甘い記憶の床で濃くなる量（技 5 回ぶん）／slickN・slickTurns：ぬるぬるの床
  floorTraps: {
    perFloor: { min: 6, max: 8 }, perFloorAdd: 0.5, goodRate: 0.25, minStartDist: 4,   // 2026-12-01：少し多く・道の上に多く（前は 5〜7・goodRate 0.3・onPath 0.4）
    onPath: 0.55, onChoke: 4, mistMpRate: 0.12,   // 踏まれやすく：onPath の割合は階段までの道の上、残りは通路・出入り口が onChoke 倍選ばれやすい
    heal: 0.35, buffTurns: 8, rpBase: 3,
    fogTurns: 5, leakTurns: 3, pitTurns: 2, exposeTurns: 4, shackleSteps: 2,
    memoryDensity: 90, slickN: 6, slickTurns: 8
  },
  // ユニーク（docs/girls/unique.md）：ほかの子より少し出にくい（spawnMul）。HP・吸う量 ×1.3。倒すと雪辱ポイント +rp。中央が開いたときの系統への伝わり ×spreadMul
  unique: { spawnMul: 0.7, hpMul: 1.3, drainMul: 1.3, rp: 30, spreadMul: 2 },
  //   2026-11-24：金の宝箱（各ステージの中ほどの階に 1 つ・ほかの階に goldChance）から。offer 個から選ぶ。rpOnReturn：拠点に戻ったときのポイント。guideChest：導きの星の宝箱 +
  // 2026-11-29：外周のレアスキル（firstMul 先手の極意・breakTurns 解き放ち（抜け出したあと捕まらないターン）・comboMul 組み破り・spillMul こぼれぬ器・goldMul 黄金の夢）
  rareSkills: { cost: 500, bladeMul: 1.4, reasonMul: 0.85, sealMul: 0.5, vowRpMul: 1.5, goldChance: 0.08, offer: 2, rpOnReturn: 60, guideChest: 0.2,
    firstMul: 1.8, breakTurns: 3, comboMul: 0.6, spillMul: 0.5, goldMul: 2 },
  // 連携（battle/combatLink.js）：主人公のまわり 8 マスの同じ系統の子。ウェブで開いたノードが openNeed 以上の子だけ加われる
  //   perMember：2 人目から 1 人ごとに吸う量 +・formMul：系統の人数がそろった陣形（三角・菱形・環）の吸う量
  // 耳拘束（2026-11-28。battle/combatEarLock.js）：口の技が真横から当たると、その耳に吸い付いて離れない（拘束ではない。主人公は動ける）
  //   every：キスし直しの間隔（秒。リアルタイム。この範囲でくじ）／mpRate：1 回のキスで削れる我慢（最大値の割合。我慢だけ）
  //   shake：振りほどくのに要る、彼女の方へ振り向く回数／decaySec：振り向かないと、この秒ごとに 1 回ぶん戻る
  //   cooldownSec：振りほどかれてから、また吸い付けるまで／knock：はじき飛ばすマス数
  //   weakAfterSec：吸い付かれたまま、この秒数をこえると、キスのたびに「耳が弱い」+weakPct%
  //   vacuum（吸い付いたまま吸い続ける子。キス小悪魔）：every 秒ごと、1 回ごとに +ramp（max 倍まで）。振りほどきは +shakeAdd 回
  //   girls[子の ID].ear に書いた値で、子ごとに上書きする（スキルウェブの cfg でも変わる）
  earLock: {
    every: [1.3, 2.6], everyMul: 1, mpRate: 0.025, shake: 3, decaySec: 1.5, cooldownSec: 3.5, knock: 2,
    weakAfterSec: 6, weakPct: 0.5,
    //   我慢が尽きても、すぐには果てない。吸い付かれたまま、主人公の番に何もせず climaxIdleSec 秒たつと、耳キスで果てる
    //   （主人公の番のときだけ数える。女の子の技の最中・敵の番は数えない。動く・向きを変えると 0 に戻る）。果てると「耳が弱い」+climaxWeakPct%
    climaxIdleSec: 20, climaxWeakPct: 2,
    limitIdleSec: 40,   // 2026-12-02：限界のあいだは、耳キスで果てるまで長く（前は climaxIdleSec と同じ 20 秒で、耳で果てることが多すぎた）
    vacuum: { every: 1.0, ramp: 0.12, max: 2, shakeAdd: 1 },
    bothEdgeSec: 1.6
  },
  link: { openNeed: 8, perMember: 0.12, formMul: 1.5,
    // 結び（2026-12-11。全体図で隣り合う 2 人。battle/combatLink.js の bondDrainMul）：2 人とも開いたノードが openNeed 以上で開く。
    //   2 人とも主人公から range マス以内にいると、2 人の吸う量 ×mul（同じ部位なら ×sameAttrMul）。2 人そろって拘束していると、さらに ×bothBindMul
    bond: { range: 2, mul: 1.08, sameAttrMul: 1.12, bothBindMul: 1.15 },
    // 三つ結び（3 人のすき間）：3 人とも開くと、3 人の吸う量 +drainPer（いつでも。battle/skillTree.js の treeMul）
    knot: { drainPer: 0.02 } },   // 前後挟み撃ちは、行動予告の挟み撃ち（intentPlus.pincer）にまとめた
  skillTree: {
    stageNeed: [3, 6, 10, 15, 20, 12, 16],   // 各段に上がるのに要る点（1 段目から）。1〜4 段：ゾーン・5 段：ブリッジ・6〜7 段：外周（2026-11-29）。合計 82 点で 1 周
    completeAt: 5,                    // 3 本とも、この段に届くと魔性
    // 尖りと縁（2026-12-20。data/girlWebRim.js）：周の中の、そのゾーンの点が、ここに届くと開く（段は変えない。仮）
    //   尖り 3 つ：大きなノード 2・3・4 と、小さなノード 2・3・4 のあいだ／縁 4 つ：外周 1（66 点）と外周 2（82 点）のあいだ。4 つ目が「習得」
    edgeNeed: [11.5, 23, 39],
    rimNeed: [70, 74, 77, 80],
    // 周回（2026-11-28）：魔性のあとも、同じウェブを 2 周目・3 周目と育てる。周の点は 1 周目の needMul 倍。
    //   周で開いたノードは、1 周目の効果をもう一段（boost 倍ぶん）強くする。周の中央は、その周のごほうび（data/skillTrees.js の lapReward）
    //   2026-11-29：10 周まで。周で開いたノードの上乗せは、2〜3 周目 boost・4 周目から boostLate（少し低め）
    laps: { max: 10, needMul: [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5], boost: 0.5, boostLate: 0.3, lateFrom: 4 },
    favoriteMul: 2,                   // その子の得意な絶頂は、点がこの倍
    defeat: { giveUp: { charm: 3 }, exhausted: { cruel: 5 } },   // 負け方：あきらめた・経験値を吸い尽くされた
    // 育ちたがる：伸ばしたい枝（次の段にいちばん近い枝）のための攻めを選びやすい（battle/combatTree.js）
    //   行動の重み（attack 通常・bind 拘束・special 必殺技・tactic 手口・idle 様子見）・見せつけの出やすさ（showOff）・焦らす長さ（edgeSec）
    want: {
      charm: { special: 1.3, tactic: 1.2, showOff: 1.6 },
      cruel: { bind: 1.4, attack: 1.15 },
      tease: { special: 1.2, idle: 1.4, edgeSec: 1.4 },
      sayChance: 0.3            // 見えているとき、伸ばしたいことを口にする確率（1 つの階で 1 人 1 回）
    }
  },
  // 女の子どうしの相乗効果（battle/debuffSynergy.js）：chainGain＝連鎖発症で、ほかの子の蓄積ゲージが溜まる量
  debuffSynergy: { chainGain: 2 },
  // 技で果てる「その子のシーン」（battle/combatSolo.js・ui/soloSceneView.js）
  //   startMul：絶頂の瞬間のまとめての吸い上げ（拘束の絶頂に対する倍率）／expPerSec：絶頂中、毎秒吸われる量（経験値の基礎値に対する割合）
  //   shareMul：吸った分のうち、その子が育つ割合／ultimateMul：奥義で果てたときの倍率
  //   sceneSec：画面の段の長さ（見抜き・責め 3 つ・余韻）。クリックで次の段へ
  //   pulsesPerSec：絶頂中、1 秒を何回に分けて吸うか（そのたびに経験値のポップアップと音。音の最短間隔 levelHud.drainSeIntervalSec より間をあける）
  //   kindMul：果て方ごとの吸われる量の倍率（skill 必殺技・combo 連携技・ultimate 奥義・gaze 見とれて果てる・burst 暴発）
  //   burstTurns：焦らされたまま拘束から逃げたとき、「凝縮」が残るターン数（その間に何かが当たると暴発）
  //   burstKeep：暴発のあと（出し切れなかった）。MP は最大の mp までしか戻らない。濃さは最後のドレインが無いので、使い残しが残る
  //   burstSecMul：暴発の絶頂の長さ（ふつうの絶頂に対する倍率。短く、一気に吸われる）／sceneSec.afterBurst：暴発の余韻の段
  //   growMul：絶頂の瞬間の吸い上げのうち、その子が育つ分の倍率（拘束の絶頂に対する）
  //   finish：とどめ。必殺技で MP が最大の below（奥義は ultimate）を切ったら、焦らさずに残りも吸い切って果てさせる
  // 技で果てた絶頂（その子のシーン）：拘束の絶頂より少なく感じたので、毎秒の量（expPerSec 0.7 → 3.0）と、1 回の上限（capPulseSec：上限を決めるときの間隔。長いほど上限が大きい）を大きく
  // 暴発（2026-11-20。docs/burst.md）：経験値の濃さが ×minMul 以上で、ふつうの攻撃を受けると chance で暴発する。
  //   吸い上げは 1 回だけ（kindMul.burst 倍）。MP は burstKeep.mp まで戻り、余韻は afterglowTurns ターン
  //   暴発のあと mockTurns ターン「なめられ」：まわりの子が見下して焦らしを増やす（焦らしの長さ ×mockEdgeMul、MP が mockEdgeMpAt 以下で焦らし始める）。
  //   なめられているあいだ、拘束の焦らしの最中は、もがいても抜けられない
  burst: { minMul: 10, chance: 0.25, afterglowTurns: 2, mockTurns: 15, mockEdgeMul: 1.6, mockEdgeMpAt: 0.35,
    // 負けぐせ（2026-11-22。combatRelease.js）：その子に暴発させられるたびに +1（max まで・永続）。
    //   その子の前では、暴発に要る濃さ ÷(1 + minPer × 数)（floorMul まで）・確率 +chancePer × 数（chanceMax まで）・その子の技で吸われる量 ×(1 + drainPer × 数)
    habit: { max: 5, minPer: 0.2, floorMul: 2, chancePer: 0.08, chanceMax: 0.9, drainPer: 0.06 },
    // 出しきりの誘い（専用イベント）：暴発のあと inviteTurns ターンのうちに、濃さが minDensity 以上残っていれば、hostDist マス以内の子が寄ってきて誘う。
    //   断らなければ、3 回焦らし直す（技 dens 回分 ＋ いまの濃さの pct。回ごとに）。最後のドレインは finalMul 倍
    release: { inviteTurns: 8, minDensity: 60, hostDist: 8, dens: [1, 2, 3], pct: [0.15, 0.25, 0.35], finalMul: 3 } },
  // flow（流れの型。data/climaxFlows.js）：絶頂の長さ ×climaxMul（吸う量は同じ。1 秒あたりを濃く。短くても minSec 秒）・最後の溜め ×finalChargeMul・段で濃くなる量 ×densMul
  //   assist（加勢。まれ）：仲のいい子が dist マス以内にいると chance で、最後の段の前に加わる（sec 秒・技 dens 回分 ＋ いまの濃さの pct）
  // 絶頂のあと「主人公の力が、女の子に移る」（2026-11-23。battle/combatAftermath.js）
  //   shiftDelay：絶頂が終わってから「移る」まで／useDelay：拘束が解けて（シーンが閉じて）から使い道まで／auraTurns：勇者の力の印が残るターン
  //   強さ k = その子が上がったレベル ÷ refLevels（kMin〜1）。子ごとの使い道と確率は B.girls.<子>.after
  aftermath: { shiftDelay: 0.3, useDelay: 0.8, auraTurns: 6, refLevels: 30, kMin: 0.3 },
  // イベントの加勢（2026-11-22。girls/girlEvent.js の EVENT_FRIENDS）：イベントの 2 回目の始まりに、仲のいい子が dist マス以内にいれば chance で加勢。
  //   加勢のあいだ、吸う量のエスカレート ×mul・濃くなる量 ×densMul（その子は押さえ役。技は使わない）
  eventAssist: { chance: 0.35, dist: 8, mul: 1.3, densMul: 1.3 },
  solo: { flow: { climaxMul: 0.55, minSec: 5, finalChargeMul: 0.6, densMul: 1, assist: { chance: 0.12, dist: 6, sec: 3.4, dens: 2.5, pct: 0.06 } }, startMul: 1.5, expPerSec: 3.0, capPulseSec: 3.0, pulsesPerSec: 2, shareMul: 1.8, kindMul: { skill: 1, combo: 1, ultimate: 1.6, gaze: 1, burst: 2.0, release: 1.4 }, burstTurns: 6,
    burstKeep: { mp: 0.5 }, burstSecMul: 0.4,
    growMul: 2,
    drainLineSec: 3,        // 絶頂の最中の言葉責めが入れ替わる間隔（秒。拘束の絶頂も同じ）
    finish: { below: 0.3, ultimate: 0.5 },
    sceneSec: { see: 2.6, tease: 2.2, after: 3.0, afterBurst: 1.2 },
    // チャームポイントで吸う（ui/soloSceneView.js）：責め 1 段ごとの寄り tease・余韻の寄り after・いちばん寄ったときの拡大 zoom・部位を置く高さ centerY（画面の割合）
    charmFocus: { tease: 0.18, after: 0.4, zoom: 1.7, centerY: 0.42 } },
  // 演出の早送り：Ctrl を押している間、ゲームの時間が speed 倍で進む（拘束・選択肢の最中は等速）
  fastForward: { speed: 3 },
  defeatSkipSpeed: 8,     // 敗北の「目を閉じる」：真っ暗なまま、この倍の速さで演出を進める（吸われる量は同じ）
  // 拠点（雪辱ポイント）
  baseCamp: {
    rpOnDefeat: { base: 10, perFloor: 5, perClimax: 2 },
    rpOnClear: 60
  },
  // 拠点の強化（data/shopCatalog.js の BASE_UPGRADES）の 1 段あたり
  // 新しい手（2026-11-30。battle/combatTactics.js）
  //   carry：抱えて運ぶ（species の子・となりで chance・1 ターン予告・seek マス以内の仲間の子のそばまで、最大 steps マス・1 マス stepSec 秒・使ったら cdTurns 休む）
  //   bell：鈴をつける（range マスまで・turns ターン・歩くたびに hearRange マス以内の子が気づく）
  //   mimic：声真似（2〜range マスで chance・予告は「様子見」のふり・turns ターンのうちに、声のほうを向くと、背中を取られて次の番に拘束）
  //   surround：包囲（まわり 8 マスのうち at 人以上。吸われる量 ×(1 + drainAdd)・まき散らし +spillAdd つぶん）
  girlTactics: {   // 2026-11-30（既存の tactics とは別）
    carry: { species: ['bustSuccubus', 'plumpGal', 'bigHipBunny', 'bustOnee', 'hipOnee', 'pamperOnee', 'thighBunny'], chance: 0.22, stepSec: 0.32, maxSec: 4, cdTurns: 6 },   // 2026-12-01：距離の上限（seek・steps）は無し
    bell: { species: ['nigiIdol', 'loveBunny', 'pleadBunny', 'sexyBunny', 'casinoBunny', 'kissBunny'], chance: 0.22, range: 3, turns: 8, hearRange: 14, cdTurns: 10 },
    mimic: { species: ['kissDevil', 'pinkBreathImp', 'soleImp', 'twinAngel', 'twinDevil', 'jitoMaid', 'nekoMaid'], chance: 0.18, range: 6, turns: 1, cdTurns: 8,
      lines: ['「……たすけて……！」', '「こっち……来て……！」', '「お願い、見捨てないで……」', '「勇者さま……どこ……？」'] },
    surround: { at: 4, drainAdd: 0.3, spillAdd: 1 }
  },
  // 我慢の二重底「限界」（2026-12-01。battle/combatLimit.js・docs/limit.md）
  //   我慢が尽きると「限界」：我慢のゲージは絶頂ゲージ（満タンから）。0 で果てる
  //   floorRate：拘束の外では、絶頂ゲージはこれより下がらない（女の子はとどめを刺せない）／skillCap：女の子の技 1 回で削られる上限（最大の割合）
  //   bindRatePerSec：拘束の中で、1 秒に削ってよい量（焦らしながら、ゆっくり）。持ち分は bindBudgetMax まで貯まる
  //   density・spill：どんな技でも、濃くなり、こぼれる／bindSpillSec・bindDensity：拘束の中でも、この秒ごとに
  //   holdLineSec・holdLineChance：なかなか果てさせてくれない一言／zoom：画面の寄り
  //   beg：おねだり（rateMul：おねだりした拘束の削る速さ・drainPerSec：その子が自分から削る量（1 秒に最大の割合）・weakPct：その部位の弱さ・density：濃さ）
  //   finish（2026-12-22）：限界のとどめ。拘束の外でも、その技が始まったときの絶頂ゲージが最大の at 以下なら、連携・最上位技・宣言が決まると果てる。
  //     ultCap：最上位技 1 回で削られる上限（ふつうの技は skillCap）
  //   beg の ultDensityMul：最上位技をおねだりしたときの、濃くなる量の倍率・comboRange：ふたりでを頼めるとき、相方がいてよいマス・declareCount：数えてもらう回数
  limit: {
    finish: { enabled: true, at: 0.5, ultCap: 0.2 },
    enabled: true, floorRate: 0.3, skillCap: 0.05, bindRatePerSec: 0.03, bindBudgetMax: 0.08,
    density: 6, spill: 1, bindSpillSec: 3, bindDensity: 4, holdLineSec: 9, holdLineChance: 0.25, zoom: 1.06,
    stallSec: 8, stallDrainPerSec: 0.02,   // 拘束されたまま絶頂ゲージが stallSec 秒減らなければ、女の子が自分から削る（もがけないので、止まらないように）
    beg: { rateMul: 4, drainPerSec: 0.06, weakPct: 2, density: 20, charmWeakMul: 2, spamTurns: 3, refuseSpill: 2, ultDensityMul: 2, comboRange: 3, declareCount: 3 }   // 2026-12-01：charmWeakMul（チャームポイントで、を選ぶと、その部位に ×倍 弱く）・spamTurns（聞いてもらえないと、こぼれ技の連発）・refuseSpill（こぼれ技が無い子）
  },
  // ハメの追加と、いちばん嫌な行動（2026-11-30。battle/combatSpite.js・docs/hame-ideas.md）
  //   kick：蹴り飛ばし（主人公が heroNear マス以内に近づいた雫のそばの子が chance で予告。dist マス先へ蹴る。蹴った瞬間、主人公から spill つぶん。重なった雫は splitMax まで飛び散る）
  //   herd：追い込み漁（range マス以内に気づいた子が minGirls 人以上。まわり trapR マスで、逃げ場の無さ（壁・行き止まり・粘液）が minScore 以上の所へ追い込む。
  //         主人公が階段から stairsWatch マス以内に来ると、ひとりが階段の前をふさぐ）
  //   last：最後のひとつ（callRange マスの子が気づく。技が当たるたびに take の量を取る）／empty：空っぽ（技が当たるたびに「◯◯に弱い」+weakPct%）
  //   weights：いちばん嫌な行動の重み（弱い部位 ×(1 + 弱さ%/weakDiv)・上限 weakCap／我慢 lowMp 以下で拘束 ×lowMpBind／背中から ×behindMul／拾い戻しの最中のこぼれ技 ×collectSpillMul／レベルが低いとき、こぼれ技 ×lowSpillMul）
  //   denyRange・denyChance：主人公から denyRange マス以内の雫は、横取りしに行く確率が少なくとも denyChance
  spite: {
    herd: { range: 9, minGirls: 2, trapR: 5, minScore: 9, stairsWatch: 7 },
    last: { callRange: 12, take: { rp: { rate: 0.2, min: 1 }, mpMax: { rate: 0.2, min: 1 }, guard: { rate: 0.25, min: 1 }, resist: { flat: 2 } } },
    empty: { weakPct: 1 },
    // 保証人（2026-12-01 作り直し）：吸われる速さ ×slowMul（じっくり）。主人公が near マスより 1 マス遠いごとに k +1：
    //   こぼれ spillPer × k の確率で 1 + floor(k/2) つ（spillMax まで）・その子の部位の弱さ weakPer × k %（weakMax まで）・我慢 mpPer × k
    guarantor: { slowMul: 0.5, near: 2, spillPer: 0.15, spillMax: 3, weakPer: 0.3, weakMax: 3, mpPer: 0.004 },
    weights: { weakDiv: 40, weakCap: 2.5, lowMp: 0.3, lowMpBind: 1.6, behindMul: 1.4, collectSpillMul: 1.4, lowSpillMul: 1.4 },
    denyRange: 2, denyChance: 0.8
  },
  // ステージの特別な区画（2026-11-30。battle/combatAreas.js・docs/areas.md）
  //   club：地下のクラブの大ステージ。show＝ショータイム（every ターンごと・range マス以内・見とれ gazeTurns・我慢 mpRate×踊る人数・濃さ density×人数・notice マスの子が気づく・ステージの上の子の技 ×powerMul）
  //         onStage＝舞台に上げられる（notice マスの子が気づく・こぼれ +spillAdd・受ける技 ×takenMul）
  //   rain：雨の裏通りの粘液の溜まり場（上にいると我慢 mpRate・spillChance でこぼれる・こぼれ +spillAdd・上の子の技 ×powerMul・spawnRange マスに近づくと spawn が這い出る）
  areas: {
    club: { show: { every: 4, range: 7, gazeTurns: 1, mpRate: 0.03, density: 8, notice: 12, powerMul: 1.3 }, onStage: { notice: 20, spillAdd: 1, takenMul: 1.2 } },
    rain: { slime: { mpRate: 0.03, spillChance: 0.35, spillAdd: 1, powerMul: 1.25, spawnRange: 3, spawn: 'gooGirl' } }
  },
  // 子ごとの技のテコ入れ（2026-11-30。battle/combatEscalation.js・表は data/girlEscalation.js・docs/escalation.md）
  //   段：tier2Open・tier3Open（開いたノードの割合）・tier4Laps（回り終えた周）。段 3 は 1 周でも
  //   t2Chance：段 2 の副次効果のくじ／t3Chance：段 3 で、技が「育った技」（溜め＋新しいしくみ）になるくじ
  //   charge：溜め（秒・威力）。big＝大技（奥義・〜Big・溜めのある技）／t3＝育った技／hissatsu＝段 4 の大技（必殺化）
  //   reworkMpMul：我慢だけだった技の、我慢の量の倍率（'exp' に作り替えた技は reworkExpMpMul・expRate は reworkExpRate）
  escalation: {
    tier2Open: 0.3, tier3Open: 0.6, tier4Laps: 2, t2Chance: 0.45, t3Chance: 0.35,
    charge: { bigSec: 1.6, bigMul: 1.15, t3Sec: 1.0, t3Mul: 1.2, hissatsuSec: 2.6, hissatsuMul: 1.6 },
    reworkMpMul: 0.6, reworkExpMpMul: 0.6, reworkExpRate: 0.02,
    buffCap: 2.2, pamperCut: 0.02, nodeFallbackLevels: 2, sigilLevels: 3, jarLevels: 4,
    stat: { rp: { rate: 0.05, min: 1 }, mpMax: { rate: 0.04, min: 1 }, guard: { rate: 0.05, min: 1 }, resist: { flat: 2 } },
    call: { range: 9, stepSec: 0.3 },
    copy: { turns: 4, levels: 2 },
    promise: { brokeMpRate: 0.15, brokeLevels: 3, keptMul: 1.5 },
    reserve: { mpRate: 0.12, levels: 3 },
    mark: { turns: 6, mul: 1.25, grow: 1.08 },
    shoo: { turns: 3, mul: 1.5 },
    share: { levels: 1 }
  },
  // NPC（吸われている冒険者）との感覚共有（2026-11-30。battle/combatSenseShare.js・docs/sense-share.md）
  //   つながる：見入る watchSec 秒・nearRange マス以内に nearTurns ターン・吸っている部位の弱さが weakAt% 以上・前に助けた冒険者・誘いの印に乗る
  //   ほどける：breakRange マスより離れる・背を向けたまま backTurns ターン・冒険者が放される／倒れる
  //   ear：耳の共有（吸い上げの区切りごと。我慢 最大値×mpRate・耳が弱い +weakPct%・lineEvery 回ごとに一言）
  //   npcSpill：冒険者のまき散らし（区切りごとに chance。lateAt から 2 つ。1 つ = 冒険者のレベル×levelRate。
  //             女の子が拾う：growMul で育つ／主人公が拾う：冒険者の吸われ具合を drainSec×returnRate 戻す）。heroSpill：つながっていると主人公からも
  //   invite：誘いの印（区切りごとに chance。冒険者ひとりに 1 回まで。turns ターンで消える）
  senseShare: {
    watchSec: 3, nearRange: 2, nearTurns: 2, weakAt: 20, breakRange: 6, backTurns: 2, coolTurns: 3,   // coolTurns：自分でほどいたあと、そばにいる・同じ弱さでつながらないターン数
    ear: { mpRate: 0.006, weakPct: 0.25, gain: 0.6, lineEvery: 4 },
    npcSpill: { chance: 0.85, lateAt: 0.45, floodAt: 0.8, levelRate: 0.06, growMul: 2, returnRate: 0.06 },   // 2026-12-02：まき散らしを大きく（floodAt から 3 つぶん）
    heroSpill: 1, heroSpillChance: 0.35, heroSpillEveryTurns: 5,   // 2026-12-09：主人公のこぼれは、heroSpillEveryTurns ターンに 1 回まで（前は冒険者がこぼすたび＝歩くたびに、こぼれていた）
    invite: { chance: 0.2, turns: 5 }
  },
  // 最後まで搾り取る（2026-11-30。battle/combatHarvest.js）
  //   lowRate：レベルが、冒険を始めたレベルのこの割合以下で「低い」（身体検査・搾り出し）
  //   taste：系統ごとに、最後のドレインでいっしょに吸う能力（rp 雪辱ポイント・mpMax 我慢の最大値（鍛えた段）・guard その子の部位への抵抗（段）・resist その子の部位の耐性）
  //   final：最後のドレインで吸う量（いまの量 × rate。最低 min。耐性は flat）／norm：身体検査で「多い」を比べる、ふつうの量
  //   inspect：身体検査（everyTurns ターンごと・range マス以内のこぼせる子）
  //   squeeze：搾り出し（chance で構える・range マスまで届く・使ったら cdTurns 休む・能力を drops 種類 × amount、スキル・ノードを pieces こ。何も無ければ emptyTurns の骨抜きと弱点むき出し・こぼれ癖 +emptyHabit）
  // 絶頂のドレイン 1 回ごと（2026-12-04。battle/combatClimaxDrain.js）：直接吸われる演出と、デバフ・能力のドレイン（数値は仮）
  //   weakPct：吸われるたびに、その部位の「◯◯に弱い」が +weakPct%／statPerPulse：能力のドレインが貯まる量（1 を越えた回に吸う）・stat：1 回に吸う量（harvest.final と同じ形）
  //   kissMarkEvery：口で吸われると、この回数ごとに画面にキスマーク
  //   popupMergeSec：この秒数のうちに吸われた弱さは、部位ごとに 1 行へまとめて出す（何人にも吸われたとき）
  climaxDrain: { weakPct: 0.3, statPerPulse: 0.34, stat: { rp: { rate: 0.02, min: 3 }, mpMax: { rate: 0, min: 1 }, guard: { rate: 0, min: 1 }, resist: { flat: 2 } }, kissMarkEvery: 3, popupMergeSec: 0.2 },
  harvest: {
    lowRate: 0.05,
    // 2026-12-12：主人公の能力のドレインを強化（量を約 1.5 倍。鍛えた能力＝攻撃力・会心率・会心の威力・振りほどく力も吸える）
    taste: { thief: 'rp', idol: 'rp', succubus: 'mpMax', onee: 'mpMax', imp: 'guard', gal: 'critRate', bunny: 'guard', maid: 'resist', fallen: 'def', monster: 'atk', school: 'critMul' },
    final: { rp: { rate: 0.09, min: 15 }, mpMax: { rate: 0.12, min: 1 }, guard: { rate: 0.15, min: 1 }, resist: { flat: 12 }, atk: { rate: 0.15, min: 1 }, critRate: { rate: 0.15, min: 1 }, critMul: { rate: 0.15, min: 1 }, def: { rate: 0.15, min: 1 }, escape: { rate: 0.15, min: 1 } },
    norm: { rp: 500, mpMax: 20, guard: 20, resist: 20, skill: 3, node: 8, atk: 15, critRate: 8, critMul: 8, def: 8, escape: 5 },
    inspect: { everyTurns: 6, range: 8 },
    // 拘束のドレインパルスごとに吸う（2026-12-11。combatHarvest.pulseAbilityDrain。数値は仮）
    //   resistPerPulse：1 回で溜まる量（1 で毎回）・resistPerStep：耐性を 1 回で吸う量・guardPerStep：耐性が無いとき、部位への抵抗を吸う段
    //   webPerPulse：スキルウェブの糸がほどける量（1 になるとノードを 1 つ。1 人ずつ数える）・webMax：1 回の拘束で吸い出すノードの上限
    //   trainPerPulse（2026-12-12）：鍛えた能力（攻撃力など）が溜まる量（1 になると 1 段吸う）
    pulse: { resistPerPulse: 1, resistPerStep: 2, guardPerStep: 1, trainPerPulse: 0.2, webPerPulse: 0.35, webMax: 4, webPoints: { charm: 3, cruel: 3, tease: 3 } },
    squeeze: { chance: 0.6, range: 2, cdTurns: 3, drops: 3, pieces: 2, emptyTurns: 3, emptyHabit: 30,
      amount: { rp: { rate: 0.18, min: 30 }, mpMax: { rate: 0.22, min: 1 }, guard: { rate: 0.3, min: 1 }, resist: { flat: 15 }, atk: { rate: 0.25, min: 1 }, critRate: { rate: 0.25, min: 1 }, critMul: { rate: 0.25, min: 1 }, def: { rate: 0.25, min: 1 }, escape: { rate: 0.25, min: 1 } } }
  },
  // 鍛錬（2026-12-12 作り直し。battle/heroTrain.js・ui/heroTrainView.js・武闘家ちゃんの稽古は ui/companionView.js。数値は仮）
  //   1 周（冒険）に 1 回。per：1 段の上げ幅／max：段の上限／cap：割合の上限
  //   atk 攻撃力 +%・critRate 会心率・critMul 会心倍率（heroWebDeep.bladeMul に足す）・def 防御力・maxMp 我慢の最大値・escape 振りほどくのに要る回数 −%
  //   pillar：鍛錬の柱（武闘家ちゃんがいないとき）で、ひとつ選んだときの量（耐性は量・ほかは段）
  //   guard：部位への抵抗（旧仕様。もう鍛えられないが、持っている段は効く。吸われる量 ×100 / (100 + %)）
  heroTrain: {
    maxMp: { per: 50, max: 300 },
    atk: { per: 0.04, max: 100 },
    critRate: { per: 0.02, cap: 0.6, max: 30 },
    critMul: { per: 0.1, max: 40 },
    def: { per: 3, max: 40 },   // 防御力（2026-12-29。削られる我慢だけに効く。battle/defense.js）
    escape: { per: 0.03, cap: 0.45, max: 15 },
    pillar: { resist: 8, atk: 2, critRate: 2, critMul: 2, def: 3, maxMp: 2, escape: 2 },
    guard: { per: 2, max: 250 }
  },
  baseUpgradeValues: {
    maxMp: 50, maxHp: 10, expBonus: 0.08,
    entryPick: 1,          // 夢の選び手：入るときのスキルの候補 +1/段（0 段はランダムに 1 つ）
    battleSense: 1,        // 戦いの勘：技能を選べるまでの撃破数 -1/段
    merchantLuck: 0.1,     // 行商ちゃんとの縁：行商ちゃんがいる確率 +10%/段
    pickupLuck: 0.12,      // 落とし物の勘：装備が落ちている確率 +12%/段
    restoreUp: 0.1,        // 呼び戻しの心得：「力を呼び戻す」で戻るレベルの割合 +10%/段
    // 勇者のウェブの外周（2026-11-29。battle/heroUps.js）：1 段ごと
    attackUp: 0.06, bindGuard: 0.05, climaxGuard: 0.08, heartWard: 0.08, densityCool: 0.06, spillGuard: 0.12, goldSense: 0.12, rpBonus: 0.08,
    // 勇者のウェブの深層（2026-12-07。battle/heroUps.js）：1 段ごと
    finPower: 0.1, finCharge: 0.05, finRange: 1, finStart: 0.2, finKeep: 0.25, finResist: 0.25,
    eliteHunt: 0.08, skillOffer: 1, relicOffer: 1, statusWard: 1, patienceWard: 0.04, regenUp: 0.25, vialUp: 0.1, dreamDepth: 50, escapeGrace: 1,
    // 守り（2026-12-29。battle/defense.js・docs/defense.md）：1 段ごと。defLast 我慢が at を切ったとき・defWin 敵を倒したあとの turns ターン
    defUp: 6, defFirm: 1, defSteady: 0.25, defLast: 40, defGuard: 20, defWin: 20, defGear: 0.1, defMend: 0.3, defFit: 0.5
  },
  // 深層の要石・橋（2026-12-07。数値は仮）：会心の確率と倍率・余韻の追加ターン・階を降りたときに戻る割合・入ってすぐ捕まらないターン
  // 深呼吸（2026-12-09。battle/combatBreath.js。数値は仮）：戻る我慢の割合・クールダウン（主人公のターン）
  //   scent：香りの中で吸った（削られる我慢の倍率・濃さ・誘惑のターン）／bound：拘束中に吸った（もがいた分の残り・あきらめ・吸われる間隔が詰まる秒）
  // 泉・祭壇の中で果てた（2026-12-09。battle/combatSiteClimax.js。数値は仮）：fountainR 泉の水盤の広さ（マス）・treeMul ウェブの点の倍率・
  //   fountainBoost 泉：この階の子みんなが強くなる倍率・soakTurns ずぶ濡れ・altarWeakPct 祭壇：刻まれる弱さ
  siteClimax: { fountainR: 1, treeMul: 2, fountainBoost: 1.08, soakTurns: 3, altarWeakPct: 4 },
  deepBreath: { mpRate: 0.15, cooldown: 12, scent: { mpRate: 0.08, density: 25, temptTurns: 2 }, bound: { escapeKeep: 0.4, surrender: 0.1, surgeSec: 3 } },
  // エロ味方（2026-12-10。battle/combatLewdAlly.js・data/lewdAllies.js・docs/lewd-allies.md。数値は仮）
  //   every 誘惑の間（主人公のターン）・minMpPct 自分では、我慢をここまでしか削らない（生殺し）
  //   press 胸を当てる・whisper ささやき・collude 女の子と組む・boundJoin 捕まったとき後ろから
  //   sign：その子の誘い（every ターンごと・受けたときに戻る我慢 heal・重なる印の上限 max・1 つごとの吸われる量 drain）
  //     maid お世話（甘やかされ）・gyaru 感度の魔法（敏感。magicEvery ごとに勝手にかかる）と胸の誘い・china マッサージ（ほぐれ。escape：振りほどきの回数 +）
  //   home メイドの「帰りましょう」（甘やかされ need 以上・確率）
  //   rub 敵の女の子とのこすり合わせ（範囲・確率・ターン・1 ターンごとの強化・完遂の強化・見ている我慢の削れ）
  //   combo 相性のいい子との組み合わせ技（間のターン・拘束の吸う量）・affinity 相性のいい子を呼ぶ確率（階の始まり）
  //   webNeed ウェブの段に要る点（誘惑するたびに、その枝に 1。目の前で果てると、ぜんぶの枝に climaxPts）
  lewdAllies: {
    // 仲間との掛け合い（2026-12-11。battle/combatAllyBanter.js）：everyTurns ターンに walkChance で歩きながら・吸われている仲間には喘ぎ moanEvery 回ごと。
    //   fallenAt 穢れ以上の仲間は、エロ味方の側へ揺れる（揺れる掛け合いで穢れ +fallenKegare・受け入れたのを見て +acceptKegare）
    banter: { range: 5, everyTurns: 7, walkChance: 0.45, gapSec: 1.7, fallenAt: 60, fallenKegare: 1, watchRange: 7, moanEvery: 4, replyChance: 0.75, seeRange: 7, temptChance: 0.4, acceptChance: 0.8, retortChance: 0.6, acceptKegare: 1 },
    banterChance: 0.6,   // 拠点の掛け合い（2026-12-11。data/dialogue/campBanter.js）：拠点に戻ったとき、残っている仲間とエロ味方が 1 組話す割合
    every: 4, minMpPct: 0.02,
    press: { mpPct: 0.05, density: 6 },
    whisper: { range: 2, mpPct: 0.03, temptTurns: 1 },
    collude: { range: 5, chance: 0.4, boostMul: 1.1, holdTurns: 1 },
    boundJoin: { escapeKeep: 0.6, escapeKeepMore: 0.3, surrender: 0.06, surgeSec: 2, mpPct: 0.04 },
    sign: {
      every: 9, heal: 0.05, max: 5,
      // 2026-12-11 強化：誘いは受けるたびに次の段へ（courseHeal は段ごとの、えさの我慢の戻り）
      maid: {
        drain: 0.05, density: 10, courseHeal: [0.05, 0.06, 0.08, 0.1, 0.12],
        earWeak: 0.3, lapPin: 2, lapLure: 2, sleepPin: 2, sleepDensity: 25,
        jealousMax: 3, jealousDensity: 15, jealousPin: 1,   // やきもち：たまると、上書きのお世話（選べない）
        homeNeedBase: 4                                    // ウェブ無しでも、甘やかされがこれだけあれば「帰りましょう」
      },
      gyaru: {
        drain: 0.04, magicEvery: 7, bustDensity: 12, temptTurns: 1, courseHeal: [0.05, 0.07, 0.09, 0.12],
        faceGaze: 2, pafuGaze: 2, pafuBustWeak: 0.3, magicBustWeak: 0.5, magicEarWeak: 0.5,
        tiers: [2, 4], earWeak: 0.3, hotTurns: 3, hotMul: 1.3, hotDensity: 20,   // 感度の魔法：敏感 2 で耳・4 で全身びんかん
        urgeDensity: 8, poutTurns: 2, poutMul: 1.5, lickAt: 3, lickMul: 1.2       // 敏感 3 からは、ウェブ無しでも弱い耳なめ
      },
      china: {
        drain: 0.04, escape: 1, pinTurns: 1, courseHeal: [0.05, 0.06, 0.08, 0.1, 0.12],
        pointEscape: 2, pointTurns: 8, footPin: 1, footWeak: 0.3, bodyPin: 2, bonelessSurrender: 0.2,
        tenketsuChance: 0.35, tenketsuPin: 1, tauntMpPct: 0.02, escapeTauntMpPct: 0.03, blessedEscape: 2
      },
      // 恋人ねこちゃん（2026-12-12。battle/combatLewdAllyLover.js）：恋人の段（手つなぎ → 腕組み → ちゅー → 「すき」 → 恋人宣言）
      //   confessKegare：「すき」を見ていた仲間の穢れ・vowBuffDelay：恋人宣言で、この冒険の仲間の加護が遅れるターン・vowKegare：恋人宣言で仲間の穢れ
      lover: {
        drain: 0.05, courseHeal: [0.05, 0.06, 0.08, 0.1, 0.13],
        handTempt: 1, armPin: 1, armWeak: 0.3, kissWeak: 0.3, kissDensity: 14,
        confessKegare: 3, confessFall: 0.4, vowKegare: 4, vowBuffDelay: 3,
        cheatStack: 1   // 浮気（ほかの子の誘いに乗った）で重くなる恋心（ウェブ jealousStack で +）
      }
    },
    home: { need: 2, chance: 0.5 },
    rub: { range: 6, chance: 0.35, turns: 4, levelPer: 3, boostPer: 0.06, doneLevels: 10, doneBoost: 1.3, watchMpPct: 0.02, density: 5, cooldownTurns: 6 },
    combo: { cooldownTurns: 10, chance: 0.6, drainMul: 1.5, pinTurns: 1 },
    affinity: { callChance: 0.35, rubMul: 1.5 },
    webNeed: [3, 5, 8, 12, 16], climaxPts: 1,   // 2026-12-11：ウェブを 4 本 × 5 段に（5 段目に 16 点）
    // その子の技（2026-12-11。battle/combatLewdAllyTech.js）：every ターンごとに 1 つ（ウェブ techCut で縮む）。数は仮
    //   maid：report ご報告（呼ぶ人数 n・歩数 steps・範囲 range）・speakFor 代弁（強さ ×boost・範囲 range）・tea お茶会（えさ heal・座る pin・招く範囲 range・寄る歩数 steps・強さ ×boost）
    //   gyaru：selfie 自撮り（見せる人数 n・強さ ×boost・我慢 mpPct・拡散 spreadPer／spreadMax）・heartEye ハート目（目が離せない turns・寄る歩数 steps・見とれ癖 weak）・
    //          dare ゲーム（えさ heal・罰ゲーム 敏感 stack・胸に弱い bustWeak・目が離せない gaze）
    //   china：sweep 足払い（倒れている pin・我慢 mpPct）・qiDraw 気の吸い出し（我慢 mpPct・その子の Lv levels・強さ ×boost・HP heal・しみ出し leakPct）・
    //          spar 稽古（えさ heal・押さえこみ pin・ほぐれ relax・型を教わった子 teach 人）
    tech: {
      every: 7, askEvery: 16, deepAt: 10,   // askEvery：選択肢で聞いてくる技どうしの間（ターン）・deepAt：ウェブがこれだけ開くと、台詞が深くなる（〜Deep の台詞が混ざる）
      maid: {
        report: { n: 3, steps: 2, range: 18, mpPct: 0.02 },
        speakFor: { boost: 1.08, range: 4, tempt: 1 },
        tea: { heal: 0.08, pin: 2, range: 10, steps: 3, boost: 1.05, density: 18 }
      },
      gyaru: {
        selfie: { n: 3, perFloor: 2, boost: 1.04, mpPct: 0.03, density: 10, spreadPer: 0.03, spreadMax: 0.15, range: 9 },
        heartEye: { turns: 2, steps: 2, weak: 0.3, range: 5 },
        dare: { heal: 0.1, stack: 1, bustWeak: 0.3, gaze: 1, density: 14 }
      },
      china: {
        sweep: { pin: 1, mpPct: 0.02, range: 3 },
        qiDraw: { mpPct: 0.05, levels: 2, boost: 1.04, heal: 0.2, leakPct: 0.01, range: 6 },
        spar: { heal: 0.08, pin: 2, relax: 2, teach: 1, pointTurns: 6 },
        limpPoint: { turns: 3, limp: 2 }
      },
      // 恋人ねこちゃん（2026-12-12）：kissMark キスマーク（唇に弱い weak・燃える子 n 人 ×boost）・hugBack うしろからぎゅー（動けない pin・寄る歩数 steps）・
      //   shoo 泥棒猫（勇者から range マス以内の仲間：穢れ kegare・加護が buffDelay ターン遅れる）・date デート（えさ heal・座る pin・恋心 stack・招く範囲 range・寄る歩数 steps・強さ ×boost）
      lover: {
        kissMark: { weak: 0.3, n: 2, boost: 1.05, range: 7, density: 10 },
        hugBack: { pin: 1, steps: 2, range: 6, mpPct: 0.02 },
        shoo: { kegare: 2, buffDelay: 2, range: 2 },
        date: { heal: 0.1, pin: 2, stack: 2, range: 10, steps: 3, boost: 1.05, density: 18 }
      },
      maidBlind: { turns: 2, steps: 2, range: 6, exposed: 1 },
      gyaruLip: { aphro: 2, leak: 2, weak: 0.3 },
      // こっそり出しちゃお（2026-12-11）：我慢が mpPct 以下・階に 1 回（3 人で 1 回）。受けると拘束なしで果てる（durationMul）。
      //   経験値は expRate（絶頂の吸い上げに対して）をその子が受け止め、ウェブの全部の枝に pts。匂い：alertRange の女の子が steps 歩寄り、×boost
      release: { mpPct: 0.22, durationMul: 0.7, expRate: 1.0, pts: 2, alertRange: 24, steps: 4, boost: 1.06, density: 20, fall: 0.8, resistMpPct: 0.03 },
      gesture: { chance: 0.14, gapTurns: 6 }
    },
    // 恋人ねこちゃんの来る条件と、拠点での悪い影響（2026-12-12）：魔性の子が appearAt 人以上で、勇者の東屋の前に来る。
    //   会ったあとは、連れていかなくても、拠点に戻るたびに残っている仲間の穢れ +homeKegare（連れていったら +joinKegare・恋人宣言した冒険なら +vowKegare）
    lover: { appearAt: 3, homeKegare: 1, joinKegare: 1, vowKegare: 3 },
    lowMpPct: 0.25, stackMid: 3, compareChance: 0.3   // 2026-12-11：我慢がこれより少ないと、ひとこと（階に 1 回）・印がこの数で、ひとこと・ひとりごとの、あの子との比べ
  },
  heroWebDeep: { bladeChance: 0.15, bladeMul: 2, heartAfterglow: 1, roadMp: 0.2, mendHp: 0.2, quietTurns: 3 },
  // 勇者のウェブの周回（2026-11-29。battle/heroWeb.js）：ぜんぶ開くと 2 周目、その次が 3 周目（max で打ち止め）。
  //   周のノード：そのノードが上げる段を、1 周目の上げ幅の boost 倍ずつ上乗せ（段の上限は越える）。段で伸びない強化（武器の開放・索敵 など）は、ゾーンの alt。ブリッジは alt ×2
  //   値段：1 周目の値段 × costMul[周 - 1]。rewards[k]：k 周目を回り終えたごほうび（入るときのレベル・攻撃・防御力）
  heroWebLaps: {
    max: 3, costMul: [1, 1.5, 2], boost: 0.5, minCost: 60,
    alt: { charm: { attackUp: 1 }, cruel: { maxHp: 1, maxMp: 1 }, tease: { expBonus: 1, goldSense: 1 } },
    rewards: {
      2: { name: '勇者の力・改', desc: 'ダンジョンに入るときのレベル +300・攻撃のダメージ ×1.1', startLevel: 300, attackMul: 1.1, def: 0 },
      3: { name: '勇者の極み', desc: 'ダンジョンに入るときのレベル +600・攻撃のダメージ ×1.25・防御力 +15（2 周目のぶんと重ならない）', startLevel: 600, attackMul: 1.25, def: 15 }
    }
  },
  // その冒険だけの技能（data/runSkills.js）。敵を everyKills 体倒すごとに、offer 個から 1 つ選べる
  runSkills: {
    everyKills: 15,   // 2026-11-24：武器技のレベル上げが入って、選ぶ機会が増えたので 10 → 15
    offer: 3,
    values: {
      swordCombo: 0.2, fistCombo: 0.15, attackCap: 0.15,
      // 武器の能力（data/weapons.js）
      swordChain: 1, swordEdge: 0.15, fistPower: 0.15, spearReach: 0.2, spearPush: 0.25, spearEdge: 0.15,
      bowRange: 2, bowRapid: 0.15, bowPower: 0.15, staffThrift: 0.3, staffPower: 0.15, staffSplash: 0.25,
      mpUp: 60, drainGuard: 20, coolHead: 0.2, killHeal: 0.05, steadyHand: 0.15, heartGuard: 10,
      quickMind: 0.1,     // 早い立ち直り：スキルのクールダウン -10%/回
      keenEye: 0.05,      // 見切りの目：敵の技を避ける確率 +5%/回
      calmBreath: 0.01    // 静かな呼吸：毎ターン MP 最大値の 1%/回
    },
    // スキル（押して使う技能）。左上に maxActive 枠まで（武器のスキル weaponSlots 枠・ほかのスキル otherSlots 枠）。強いものほど cooldown（主人公のターン数）が長い
    //   power：攻撃のスキルの威力（攻撃力 power。敵の HP は enemy.hpBase ×階の増え幅）
    maxActive: 4,   // 武器技 2 ＋ 汎用スキル 2（2026-11-24）
    focusBuffMul: 1.6,   // イベントでかかる「集中」の、与えるダメージの倍率
    // スキルレベル（武器以外のスキル）。もう一度選ぶと 1 上がる（max まで）。
    //   1 レベルごとに grow の値を足し（ターン・マスは切り捨て）、クールダウンを cdCut ずつ縮める
    levels: {
      max: 3,            // 汎用スキル
      cdCut: 0.15,
      weaponMax: 5,      // 武器技
      // 2026-11-27：武器技は、使うほどレベルが上がる。使った回数（その冒険の合計）が useNeed に届くたびに +1（技能の「Lv+1」とは別に）
      useNeed: [6, 14, 26, 42],
      weaponCdCut: 0.08,
      // 整数の値（ターン・マス）は切り捨てるので、+0.5 は Lv3・Lv5 で 1 ずつ、+0.25 は Lv5 で 1 増える
      grow: {
        // 武器技
        lunge: { mul: 0.2, steps: 0.5, stun: 0.25 },
        whirl: { mul: 0.15, push: 0.5 },
        seiken: { mul: 0.4, stun: 0.5 },
        hakkei: { mul: 0.2, push: 0.5, stun: 0.25 },
        thrust: { mul: 0.2, len: 1, stun: 0.25 },
        sweep: { mul: 0.15, push: 0.5 },
        pierceShot: { mul: 0.2, range: 1, stun: 0.25 },
        spreadShot: { mul: 0.15, side: 0.5 },
        flamePillar: { mul: 0.2, range: 0.5, wide: 0.25 },
        purgeLight: { mul: 0.15, stun: 0.25 },
        // 汎用スキル
        backstep: { dist: 0.5 },
        sprint: { dist: 1 },
        vault: { dist: 0.5 },
        swap: { range: 1, stun: 0.5 },
        stealth: { turns: 2 },
        blink: {},                               // クールダウンだけ縮む
        heal: { mpRate: 0.1 },
        coolSplash: { densityMul: -0.12 },
        mikiri: { turns: 1, evade: 0.08 },
        steadfast: { turns: 1, gaugeDrop: 1 },
        barrier: { drainMul: -0.1, def: 60, turns: 1 },
        flash: { range: 1, stun: 0.5 },
        seal: { turns: 1, range: 1 },
        thunder: { rate: 0.15 }
      }
    },
    weaponSlots: 2,
    otherSlots: 2,
    active: {
      // ---- 汎用スキル ----
      pressSelf: { cooldown: 1, expRate: 0.1, boost: 0.05 },      // 押し付け自慰（負けの証）：経験値を自分から出す・彼女の強さ +boost
      backstep: { cooldown: 8, dist: 3 },                        // 飛び退き
      sprint: { cooldown: 10, dist: 6 },                         // 駆け抜け
      vault: { cooldown: 12, dist: 3 },                          // 跳躍（敵を越える）
      swap: { cooldown: 14, range: 4, stun: 1 },                 // 入れ替わり
      heal: { cooldown: 12, mpRate: 0.25 },                      // MP 回復
      coolSplash: { cooldown: 12, densityMul: 0.6 },             // 濃さを下げる
      mikiri: { cooldown: 16, turns: 4, evade: 0.25 },           // 敵の技を避けやすい
      seal: { cooldown: 18, range: 5, turns: 3 },                // 1 体の技・拘束を封じる
      flash: { cooldown: 18, range: 4, stun: 2 },                // 近くの敵をひるませる
      stealth: { cooldown: 20, turns: 6 },                       // 気づかれにくい
      blink: { cooldown: 22, minDist: 10, safeRange: 4 },        // 遠くへ跳ぶ
      steadfast: { cooldown: 22, turns: 4, gaugeDrop: 3 },       // 状態異常を消す・かからない（清めの息をまとめた）
      barrier: { cooldown: 24, turns: 5, drainMul: 0.4, def: 180 },   // 防御力 +def・吸われる経験値 ×drainMul
      thunder: { cooldown: 30, rate: 0.35 },                     // 見えている敵すべて
      // ---- 武器技（data/weapons.js）。[固有技, 範囲技] ----
      lunge: { cooldown: 8, steps: 2, mul: 1.5, stun: 0 },        // 剣：踏み込み斬り
      whirl: { cooldown: 14, mul: 0.9, push: 0 },                 // 剣：旋風斬り（まわり 8 マス）
      seiken: { cooldown: 8, mul: 2.5, stun: 0 },                 // 拳：正拳（触れない）
      hakkei: { cooldown: 12, push: 3, stun: 2, mul: 0.8 },       // 拳：発勁
      thrust: { cooldown: 10, len: 4, mul: 1.4, stun: 0 },        // 槍：突進突き（直線を貫く）
      sweep: { cooldown: 12, mul: 1.0, push: 0 },                 // 槍：薙ぎ払い（前 3 マス ＋ 2 マス先の 3 マス）
      pierceShot: { cooldown: 10, range: 8, mul: 1.2, stun: 0 },  // 弓：貫通矢
      spreadShot: { cooldown: 12, mul: 0.8, side: 1 },            // 弓：拡散矢（向きと、左右 side 本ずつ）
      flamePillar: { cooldown: 10, range: 5, mul: 1.3, wide: 0 }, // 杖：炎の柱（十字）
      purgeLight: { cooldown: 18, mul: 0.5, stun: 0 }             // 杖：浄化の光（見えている子すべて ＋ 状態異常を消す）
    }
  },
  // 堕ち度を操作するアイテム（堕落の蜜・清めの聖水）
  fallItems: { purityPts: 1 },   // 堕落の蜜・清めの聖水：堕ち度を 1 段上げる・下げる
  // 敗北の搾取（ゲームオーバー時）
  defeatHarvest: {
    range: 7,               // 見えていなくても、この距離の敵は集まってくる
    maxEnemies: 6,
    expRate: 8.0,           // 経験値の基礎値 × この値を、全員で吸い尽くす
    perEnemy: 0.5,          // まわりの敵1体ごとの上乗せ
    waves: 8,               // 何度にも分けて、じっくり吸い尽くす
    firstWaveSec: 1.2,
    waveGapSec: 1.0,
    shareMul: 2.5,          // 敵が得る経験値の倍率
    resistDrop: 6,
    tailSec: 2.6,
    // 拘束されたまま、絶頂が終わるまで吸われ続ける（拘束していた子がいるとき）
    bindShow: {
      startDelaySec: 1.4,   // 「敗北……」のあと、抱きすくめられるまで
      drainMul: 5.0,        // 吸われる量の倍率（ふだんの拘束・絶頂より大幅に多い）
      durationMul: 1.5,     // 絶頂の長さ（ふだんの絶頂の秒数に掛ける）
      condMul: 3.0          // 蓄積デバフの溜まり方
    }
  },
  erosion: {
    limit: 100,
    base: { beatenDown: 10, climaxDefeat: 20, charmDefeat: 20, beggingDefeat: 20, betrayalDefeat: 25 },
    allyCaptured: 5,
  },
  ally: {
    hp: 120,
    mp: 150,
    charmRate: { mage: 1.3, priest: 1.7 },
    stunTurns: 2,
    charmOnHit: 3,
    charmOnDrain: 5,
    witnessRange: 6,
    charmDecay: 2,
    healRate: 0.3,
    healRange: 4,
    mpRegenPerTurn: 2
  }
};
