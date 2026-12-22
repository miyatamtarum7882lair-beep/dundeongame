// File: src/data/girlWebExtras.js
// あとから足したしくみのノード（2026-12-11。docs/skill-web.md「その子らしい小さなノード」）。
//   その子のウェブに、まだ載っていなかったしくみ（あとから足した技・メーター・地形・数値）を伸ばすノード。
//   1 人 5 つまで。data/girlWebAuto.js の EXTRA_SLOTS の順に、小さなノードの席を置きかえる
//   （固有 4 →  魅了 4 → 系統 4 → 系統 2 → 魅了 2。どれも、全員おなじ形の小さなノードの席）
//   書き方は大きなノードと同じ（battle/skillTree.js の効果の種類）。cfg の path は balance の girls[子の ID] の中で、
//   数値がもう書かれているもの（無いものに add すると 0 から数えるので、そのときは set）。tools/test-web-extras.mjs が確かめる
const N = (name, desc, ...effects) => ({ name, desc, effects });
const skillMul = (skills, value) => ({ kind: 'skillMul', skills, value });
const onHit = (skills, status, turns, chance) => ({ kind: 'onHit', skills, status, turns, chance });
const cfgAdd = (path, add, lim = {}) => ({ kind: 'cfg', path, add, ...lim });
const cfgMul = (path, mul, lim = {}) => ({ kind: 'cfg', path, mul, ...lim });
const meterDrain = (meter, per, max) => ({ kind: 'meterDrain', meter, per, max });
const meterGain = (meter, value) => ({ kind: 'meterGain', meter, value });
const flag = (id) => ({ kind: 'flag', id });
const pickMul = (value) => ({ kind: 'pickMul', value });

export const GIRL_WEB_EXTRAS = {
  // ---- ステージ 1 ----
  thiefChan: [
    N('カモの重み', 'カモ度が多いほど吸う量が増える（いっぱいで ×1.15）', meterDrain('thiefChan.kamo', 0.15, 100)),
    N('抱えこみの手', '「背中からの抱えこみ」・こぼれ拘束の吸う量 ×1.15', skillMul(['thiefBackHold', 'thiefSpillHold'], 1.15)),
    N('カモからの取り立て', 'カモ度 100 で吸う量の上乗せ +10%（30% → 40%）', cfgAdd('kamo.drainMax', 0.1, { max: 0.6 }))
  ],
  kissDevil: [
    N('抱きしめキスの深み', '抱きしめキスの吸う量 ×1.2（遠距離の子なので、外周の拘束 ×1.3 が無いぶん）', skillMul(['kissHug'], 1.2)),
    N('印の重み', 'キスの印 1 つあたりの吸う量 +2%', cfgAdd('mark.drainPer', 0.02, { max: 0.2 }))
  ],
  peachGal: [
    N('仲良しの重み', 'ももちゃんの仲良し度が多いほど吸う量が増える（いっぱいで ×1.15）', meterDrain('peachGal.friend', 0.15, 100)),
    N('すぐ仲良し', '仲良し度の溜まり方 ×1.2', meterGain('peachGal.friend', 1.2)),
    N('ふりふりの霧', '「ふりふり」が当たると、3 割の確率で夢の霧に包まれる（1 ターン）', onHit(['peachSwing'], 'dreamFog', 1, 0.3))
  ],
  jitoMaid: [
    N('観察の重み', 'メイドさんの観察が多いほど吸う量が増える（いっぱいで ×1.2）', meterDrain('jitoMaid.watch', 0.2, 5)),
    N('報告の視線', '報告・宣言が当たると、3 割の確率で吸われやすくなる（2 ターン）', onHit(['maidReport', 'maidDeclare'], 'weakExposed', 2, 0.3)),
    N('見逃さない目', '観察の溜まる間隔 -1 ターン', cfgAdd('watch.everyTurns', -1, { min: 1 }))
  ],
  sweetOnee: [
    N('安心の重み', '安心が多いほど吸う量が増える（いっぱいで ×1.12）', meterDrain('sweetOnee.relief', 0.12, 100)),
    N('よしよしの脱力', 'なでなで・手招きが当たると、2.5 割の確率で骨抜きになる（1 ターン）', onHit(['sweetPat', 'sweetBeckon'], 'limp', 1, 0.25)),
    N('早めのつけこみ', '安心につけこむのが 10 早い', cfgAdd('relief.exploitAt', -10, { min: 30 }))
  ],
  fallenSister: [
    N('審判の重み', '審判・ひざまずかせの吸う量 ×1.15', skillMul(['sisterJudge', 'sisterKneel'], 1.15)),
    N('宣告のまなざし', '宣告が当たると、3 割の確率で見とれる（1 ターン）', onHit(['sisterDecree'], 'gazeLocked', 1, 0.3))
  ],
  fallenDancer: [
    N('熱狂の重み', '熱狂が多いほど吸う量が増える（いっぱいで ×1.12）', meterDrain('fallenDancer.fever', 0.12, 100)),
    N('回る腰つき', 'ターン・背中見せが当たると、3 割の確率で見とれる（1 ターン）', onHit(['dancerTurn', 'dancerBack'], 'gazeLocked', 1, 0.3)),
    N('舞台の熱', '舞台の床で熱狂の上がり方 +5', cfgAdd('fever.stage', 5, { max: 30 }))
  ],
  pinkBreathImp: [
    N('つながるもや', 'つながったもやの吸う量の上乗せ +3%', cfgAdd('mist.link.per', 0.03, { max: 0.3 })),
    N('もやの海', 'もやの海・吐息のキスの吸う量 ×1.15', skillMul(['impOcean', 'impKiss'], 1.15)),
    N('ふーっの霧', '「ふーっ」が当たると、3 割の確率で夢の霧に包まれる（1 ターン）', onHit(['impPuff'], 'dreamFog', 1, 0.3))
  ],
  bustSuccubus: [
    N('中毒の重み', 'おっぱい中毒が多いほど吸う量が増える（いっぱいで ×1.12）', meterDrain('bustSuccubus.addict', 0.12, 100)),
    N('どこでも谷間', '階のどこにいても胸の技で吸われる量 +10%', cfgAdd('bustAll', 0.1, { max: 0.8 }))
  ],
  plumpGal: [
    N('ときめきの重み', 'ギャルのときめきが多いほど吸う量が増える（いっぱいで ×1.12）', meterDrain('plumpGal.thrill', 0.12, 100)),
    N('むちむちの挟み', '太もも挟みの吸う量 ×1.2', skillMul(['plumpThigh'], 1.2)),
    N('引きとめの数', '「このままでいいの？」で引きとめる相手 +1', cfgAdd('stall.perTarget', 1, { max: 4 }))
  ],
  nekoMaid: [
    N('つまみ食いの重み', 'つまみ食いが多いほど吸う量が増える（いっぱいで ×1.15）', meterDrain('nekoMaid.snack', 0.15, 100)),
    N('ざらざら舌', 'ざらざら舐めの吸う量 ×1.2', skillMul(['nekoLick'], 1.2)),
    N('ねこパンチの手癖', 'ねこパンチで経験値を盗む確率 +10%', cfgAdd('steal.punchChance', 0.1, { max: 0.9 }))
  ],
  soleImp: [
    N('お花の上の足', 'お花の上では、ほぐれの溜まり方 ×2', flag('sole.flower')),
    N('くすくすの合図', '主人公が転ぶと、8 マス以内の子がみんな寄ってくる', flag('sole.giggle')),
    N('わたしだけの足', 'ほぐれ 50 以上で、吸う量 ×1.2', flag('sole.only')),
    N('いたずらの隙', '主人公が転んでいるあいだ、ほかの子の技 ×1.5', flag('sole.prank'))
  ],
  // ---- ステージ 2 ----
  sexyBunny: [
    N('お見送りの抱擁', 'お見送りの吸う量 ×1.2（遠距離の子なので、外周の拘束 ×1.3 が無いぶん）', skillMul(['bunnyEscort'], 1.2)),
    N('引き寄せの視線', '引き寄せが当たると、4 割の確率で見とれる（1 ターン）', onHit(['bunnyPull'], 'gazeLocked', 1, 0.4)),
    N('ゼロ距離の熱', 'ゼロ距離のビームの倍率 +0.5', cfgAdd('beam.zeroMul', 0.5, { max: 4 }))
  ],
  traineeSuccubus: [
    N('練習の成果', 'はじめての・見せる・お勉強の吸う量 ×1.15', skillMul(['trnFirst', 'trnShow', 'trnStudy'], 1.15)),
    N('自信の重み', '見習いの自信が多いほど吸う量が増える（いっぱいで ×1.12）', meterDrain('traineeSuccubus.conf', 0.12, 100)),
    N('まねっこ上手', 'ほかの子の技をまねる確率 +15%', cfgAdd('mimic.chance', 0.15, { max: 0.9 }))
  ],
  bustOnee: [
    N('子守唄の霧', '子守唄が当たると、4 割の確率で夢の霧に包まれる（1 ターン）', onHit(['boLullaby'], 'dreamFog', 1, 0.4)),
    N('甘えの重み', '甘えが多いほど吸う量が増える（いっぱいで ×1.12）', meterDrain('bustOnee.amae', 0.12, 100)),
    N('長いおやすみ', '眠りが 1 ターン長い', cfgAdd('sleepTurns', 1, { max: 6 }))
  ],
  hipOnee: [
    N('長い構え', '構えが長く続く', flag('ho.long')),
    N('お尻の座布団', 'お尻の座りこみの吸う量 ×1.3', flag('ho.sit')),
    N('構えの色気', '構えのあいだ、4 割の確率で見とれさせる', flag('ho.poise')),
    N('封印の鍵', '封印の鍵の倍率 +0.2', cfgAdd('seal.keyMul', 0.2, { max: 3 }))
  ],
  hipThief: [
    N('押しこみの隙', '押しこみが当たると、3 割の確率で吸われやすくなる（2 ターン）', onHit(['hthPush'], 'weakExposed', 2, 0.3)),
    N('壁際の重み', '壁際で吸う量の倍率 +0.2', cfgAdd('wall.wallMul', 0.2, { max: 3 }))
  ],
  nigiIdol: [
    N('離さない手', '手つなぎが当たると、4 割の確率で脱力する（1 ターン）', onHit(['idolHold'], 'handLed', 1, 0.4)),
    N('観察の重み', '観察が多いほど吸う量が増える（いっぱいで ×1.12）', meterDrain('nigiIdol.watch', 0.12, 100)),
    N('熱い視線', '観察の溜まり方 +2 / ターン', cfgAdd('watch.perTurn', 2, { max: 20 }))
  ],
  thighBunny: [
    N('刻みの重み', '刻みが多いほど吸う量が増える（いっぱいで ×1.2）', meterDrain('thighBunny.mark', 0.2, 5)),
    N('引きとめのもも', '離れようとすると、太ももで引きとめる確率 +10%', cfgAdd('hold.chance', 0.1, { max: 0.9 })),
    N('刻みの引きとめ', '刻み 1 つごとの引きとめる確率 +3%', cfgAdd('hold.perMark', 0.03, { max: 0.3 }))
  ],
  princess: [
    N('姫のごひいき', 'ごひいき 1 つあたりの上乗せ +5%', cfgAdd('favor.perFavor', 0.05, { max: 0.5 }))
  ],
  // ---- ステージ 3 ----
  witchSuccubus: [
    N('媚薬の道', '媚薬の道が当たると、4 割の確率で脱力する（1 ターン）', onHit(['wchRoad'], 'handLed', 1, 0.4)),
    N('大釜の拘束', '拘束・看板の技の吸う量 ×1.2', skillMul(['wchBind', 'wchSig'], 1.2))
  ],
  kissBunny: [
    N('連続の投げキッス', '投げキッスが続けて当たったときの上乗せ +10%', cfgAdd('throw.streakPer', 0.1, { max: 1 })),
    N('とぎれない唇', '続けて当たったと数える時間 +2 秒', cfgAdd('throw.streakSec', 2, { max: 12 })),
    N('こぼれる投げキッス', '投げキッスでこぼれる量 +1', cfgAdd('throw.spill', 1, { max: 4 })),
    N('唇の封じこめ', '拘束の吸う量 ×1.2（遠距離の子なので、外周の拘束 ×1.3 が無いぶん）', skillMul(['kbBind'], 1.2)),
    N('投げキッスの熱', '投げキッスの吸う量 ×1.2', cfgMul('throw.hitMul', 1.2, { max: 3 }))
  ],
  hypnoSister: [
    N('深まる催眠', '催眠の上がり方 +3', cfgAdd('hypno.hit', 3, { max: 30 })),
    N('早い自分から', '「自分から出す」が 10 早い', cfgAdd('hypno.eventAt', -10, { min: 70 }))
  ],
  twinAngel: [
    N('早いおやすみ', 'しつけ 20 早く、おやすみになる', cfgAdd('order.trainMax', -20, { min: 60 })),
    N('左耳の甘さ', '耳から振りほどくのに要る振り向き +1', cfgAdd('ear.shake', 1, { max: 8 }))
  ],
  twinDevil: [
    N('姉のしつけの重み', '天使のしつけが多いほど吸う量が増える（いっぱいで ×1.2）', meterDrain('twinAngel.train', 0.2, 100))
  ],
  meltBunny: [
    N('冷めないとろけ', 'とろけが下がりにくい（-3）', cfgAdd('melt.decay', -3, { min: 0 })),
    N('早いとろとろ', 'とろとろが 10 早い', cfgAdd('melt.fastAt', -10, { min: 20 })),
    N('揺れるお尻', 'お尻を揺らすと、とろけ +5', cfgAdd('melt.sway', 5, { max: 40 }))
  ],
  bigHipBunny: [
    N('揺れる大きなお尻', 'お尻ふり・看板の技が当たると、3 割の確率で見とれる（1 ターン）', onHit(['bhShake', 'bhSig'], 'gazeLocked', 1, 0.3))
  ],
  pleadBunny: [
    N('おねだりの甘さ', 'おねだりの吸う量 ×1.2', skillMul(['pldAsk'], 1.2))
  ],
  backBunny: [
    N('うしろからの脱力', '拘束が当たると、4 割の確率で脱力する（1 ターン）', onHit(['bkBind'], 'handLed', 1, 0.4))
  ],
  loveBunny: [
    N('高まる恋心', '恋心の上がり方 +3', cfgAdd('love.hit', 3, { max: 30 })),
    N('告白の押し', '告白の誘いで、恋心 +10', cfgAdd('love.ask', 10, { max: 60 }))
  ],
  gooGirl: [
    N('乾かない沼', '粘液の沼が 3 ターン長い', cfgAdd('swamp.turns', 3, { max: 20 })),
    N('足をとる沼', '沼で足をとられる確率 +15%', cfgAdd('swamp.stuckChance', 0.15, { max: 0.9 })),
    N('沼の吸いこみ', '沼で削られる我慢 ×1.5', cfgMul('swamp.mpRate', 1.5, { max: 0.2 })),
    N('広がる沼', '沼の広さ +15 マス', cfgAdd('swamp.maxTiles', 15, { max: 80 }))
  ],
  casinoBunny: [
    N('連勝の取り立て', 'コインの賭けで、連勝の取り立て +3%', cfgAdd('bet.kinds.coin.streakDrop', 0.03, { max: 0.3 })),
    N('カードの負け', 'カードの賭けで負けたときの倍率 +0.5', cfgAdd('bet.kinds.card.loseMul', 0.5, { max: 4 })),
    N('いかさまのサイコロ', 'サイコロの賭けで、主人公の勝つ確率 -5%', cfgAdd('bet.kinds.dice.win', -0.05, { min: 0.15 }))
  ],
  // ---- ステージ 4 ----
  headMaid: [
    N('言いつけの声', '呼び出し・言いつけの吸う量 ×1.2', skillMul(['hmCall', 'hmOrder'], 1.2))
  ],
  brattyMaid: [
    N('耳の奥まで', '耳とろけ 1 あたりの吸う量 +0.2%', cfgAdd('kit.earDrain', 0.002, { max: 0.012 })),
    N('早いざこ呼び', '「ざこ」と呼びはじめるのが 10 早い', cfgAdd('kit.zakoAt', -10, { min: 40 })),
    N('届く舌', '耳なめの魔法の届く距離 +1', cfgAdd('kit.lick.range', 1, { max: 9 })),
    N('両耳なめ', 'もう片方の耳へ、ほかの耳舐めの子を呼ぶのが 10 早い', cfgAdd('kit.lick.bothAt', -10, { min: 20 })),
    N('拘束の耳なめ', '拘束のあいだの耳とろけ +2', cfgAdd('kit.bindEar', 2, { max: 12 }))
  ],
  wetMaid: [
    N('しぼり上げ', '絞りの吸う量の倍率 +0.5', cfgAdd('wet.squeezeMul', 0.5, { max: 2.5 })),
    N('しぶきの技', '技が当たったときの濡れ度 +5', cfgAdd('wet.skillWet', 5, { max: 30 })),
    N('跳ねるしぶき', '跳ねる・曲がるキスの吸う量 ×1.2', skillMul(['wmBounce', 'wmCurve'], 1.2))
  ],
  skirtMaid: [
    N('太ももの締め', '太もも・押しつぶしの吸う量 ×1.2', skillMul(['smThigh', 'smCrush'], 1.2)),
    N('引き寄せのちら見せ', '引き寄せが当たると、半分の確率で見とれる（1 ターン）', onHit(['smPull'], 'gazeLocked', 1, 0.5))
  ],
  maskedNun: [
    N('見せつけの背中', 'お尻を見せつける確率 +15%', cfgAdd('kit.showBack', 0.15, { max: 0.8 })),
    N('のぞかせの距離', '見せつけに気づかせる距離 +1', cfgAdd('kit.lookRange', 1, { max: 6 })),
    N('罪のこぼれ', '罪 1 つあたりのこぼれ +0.5', cfgAdd('kit.spillPerSin', 0.5, { max: 2 }))
  ],
  glassSaint: [
    N('拘束の苗床', '拘束のあいだ、スライムの育ち +1 / 秒', cfgAdd('kit.bindFeedPerSec', 1, { max: 4 })),
    N('子守歌の苗床', '子守歌でのスライムの育ち +4', cfgAdd('kit.lullFeed', 4, { max: 20 })),
    N('離れて見守る', '離れて見守る確率 +20%', cfgAdd('kit.keepAway', 0.2, { max: 0.9 })),
    N('早い植えなおし', 'スライムの植えなおし -15 ターン', cfgAdd('kit.replantTurns', -15, { min: 30 }))
  ],
  tamer: [
    N('条件反射の深み', 'しつけの条件反射 +3%', cfgAdd('kit.trainPer', 0.03, { max: 0.15 })),
    N('おすわりの我慢', 'おすわりで削る我慢 +4%', cfgAdd('kit.sitMp', 0.04, { max: 0.2 })),
    N('ひざとごほうび', 'ひざの上・ごほうびの吸う量 ×1.2', skillMul(['tmLap', 'tmTreat'], 1.2))
  ],
  hoseOnee: [
    N('足裏の深み', '足裏の吸う量の上乗せ +10%', cfgAdd('kit.solePer', 0.1, { max: 0.6 })),
    N('早い伝線', '伝線するのが早い（HP の割合 +15%）', cfgAdd('kit.runAt', 0.15, { max: 0.8 })),
    N('地下室の主', '地下室の床で、技の倍率 +0.2', cfgAdd('kit.homeMul', 0.2, { max: 2.2 }))
  ],
  milkMama: [
    N('ばぶの吸い上げ', 'バブ度 1 あたりの吸う量 +0.2%', cfgAdd('kit.drainPer', 0.002, { max: 0.01 })),
    N('早いぐずり', 'ぐずりはじめが 10 早い', cfgAdd('kit.fussAt', -10, { min: 10 })),
    N('ちいさなおてて', '小さくなった主人公の攻撃 -10%', cfgAdd('kit.smallAttack', -0.1, { min: 0.3 })),
    N('長いゆりかご', 'ゆりかごが 2 ターン長い', cfgAdd('kit.cradleTurns', 2, { max: 12 })),
    N('抜けないバブ', '倒れたあとも残るバブ度 +15', cfgAdd('kit.fallKeep', 15, { max: 60 }))
  ],
  secretarySucc: [
    N('ためらいの谷間', '乳催眠で守りをためらう確率 +10%', cfgAdd('kit.hypno.hesitMax', 0.1, { max: 0.85 })),
    N('止まる足', '乳催眠で足が止まる確率 +10%', cfgAdd('kit.hypno.stallMax', 0.1, { max: 0.8 })),
    N('道具の封印', '道具が使えなくなるのが 15 早い', cfgAdd('kit.hypno.itemsAt', -15, { min: 30 })),
    N('抜けない催眠', '催眠が解けても残る +10', cfgAdd('kit.hypno.keep', 10, { max: 70 })),
    N('揺れる谷間の弾', '遠距離攻撃での乳催眠 +4', cfgAdd('kit.hypno.shot', 4, { max: 30 }))
  ],
  latexDoll: [
    N('同期のこぼれ', '同期したいちゃつきでこぼれる確率 +15%', cfgAdd('kit.flirtSpill', 0.15, { max: 0.8 })),
    N('同期の弱み', '同期したいちゃつきで弱くなる +0.25', cfgAdd('kit.flirtWeak', 0.25, { max: 1.5 })),
    N('同期の熱', '同期したいちゃつきの濃さ +6', cfgAdd('kit.flirtDensity', 6, { max: 40 })),
    N('誘いの距離', 'いちゃつきに誘う距離 +2', cfgAdd('kit.lureRange', 2, { max: 10 })),
    N('はがれない密着', '密着で削る我慢 +1%', cfgAdd('kit.stickMp', 0.01, { max: 0.08 }))
  ],
  smugAngel: [
    N('天使のかご', '天使のかごの倍率 +0.2', cfgAdd('kit.cageMul', 0.2, { max: 1.8 })),
    N('かごの中の採点', 'かごが当たると、半分の確率で吸われやすくなる（2 ターン）', onHit(['saCage'], 'weakExposed', 2, 0.5))
  ],
  veilDancer: [
    N('拍の踊り', '脚・ステップ・輪・看板の技の吸う量 ×1.15', skillMul(['vdLegs', 'vdStep', 'vdCircle', 'vdSig'], 1.15)),
    N('踊りの輪の収穫', '拾ったこぼれで育つ量 ×1.2', pickMul(1.2))
  ],
  bustFox: [
    N('分身の手の長さ', '分身がこぼれを拾う距離 +1', cfgAdd('fox.reach', 1, { max: 3 })),
    N('しぶとい分身', '分身の HP +15%', cfgAdd('fox.hpMul', 0.15, { max: 0.8 }))
  ],
  peonyFox: [
    N('長い行列', '分身の数 +1', cfgAdd('fox.max', 1, { max: 6 })),
    N('お供の手', 'お供がこぼれを拾う距離 +1', cfgAdd('fox.reach', 1, { max: 3 })),
    N('牡丹の収穫', '拾ったこぼれで育つ量 ×1.2', pickMul(1.2))
  ],
  oldFox: [
    N('尾の届く先', '分身がこぼれを拾う距離 +1（しっぽが早く増える）', cfgAdd('fox.reach', 1, { max: 3 })),
    N('千年の化かし', '分身の数 +1', cfgAdd('fox.max', 1, { max: 6 })),
    N('化かしの手管', '入れ替わり・化かし・のしかかりの吸う量 ×1.2', skillMul(['ofSwap', 'ofTrick', 'ofWeight'], 1.2))
  ],
  // ---- 最後のステージ ----
  queenSucc: [
    N('鞭の痛み', '逆らったときの鞭で削る我慢 +4%', cfgAdd('kit.whipMp', 0.04, { max: 0.25 })),
    N('足への従順', '従うたびの足の弱点 +1', cfgAdd('kit.obeyFootWeak', 1, { max: 3 })),
    N('女王の鞭', '鞭の吸う量 ×1.2', skillMul(['qsWhip'], 1.2))
  ],
  hushCat: [
    N('ないしょのまね', 'まねっこが当たると、4 割の確率で脱力する（1 ターン）', onHit(['hcMimic'], 'handLed', 1, 0.4))
  ],
  dragonMiko: [
    N('宝のさらい', '運び・狩りの吸う量 ×1.2', skillMul(['dmCarry', 'dmHunt'], 1.2))
  ],
  lickOnee: [
    N('早い想像', '大技の想像が 4 早く満ちる', cfgAdd('kit.imagineMax', -4, { min: 12 })),
    N('なめとりの舌', 'なめる技の吸う量 ×1.2', skillMul(['loLick'], 1.2))
  ],
  dropoutMage: [
    N('失敗の隙', '失敗の魔法が当たると、3 割の確率で吸われやすくなる（2 ターン）', onHit(['dpFail', 'dpAlt'], 'weakExposed', 2, 0.3)),
    N('魔力漏れ', '魔力漏れ・魔力補給の吸う量 ×1.2', skillMul(['dpLeak', 'dpFeed'], 1.2))
  ],
  crestGal: [
    N('うずく紋', '淫紋 1 段目の拘束の上乗せ +5%', cfgAdd('kit.drainAdd.0', 0.05, { max: 0.3 })),
    N('咲いた紋', '淫紋が満ちたときの拘束の上乗せ +15%', cfgAdd('kit.drainAdd.2', 0.15, { max: 0.8 })),
    N('紋の熱', '淫紋が満ちたときの濃さの倍率 +0.5', cfgAdd('kit.densityMul.2', 0.5, { max: 3.5 })),
    N('刻みの指', '刻み・なぞりの吸う量 ×1.2', skillMul(['cgCarve', 'cgTrace'], 1.2))
  ],
  fallingAngel: [
    N('借りの帳尻', '隠し・帳尻の吸う量 ×1.2', skillMul(['faHide', 'faTally'], 1.2))
  ],
  scentBunny: [
    N('香りの霧', '香りの道・とろかしが当たると、3 割の確率で夢の霧に包まれる（1 ターン）', onHit(['sbTrail', 'sbMelt'], 'dreamFog', 1, 0.3)),
    N('香りの抱擁', '抱擁・大技の吸う量 ×1.2', skillMul(['sbHug', 'sbBig'], 1.2))
  ],
  squatBunny: [
    N('お尻の重み', '座りこみ・腰落としの吸う量 ×1.2', skillMul(['sqSit', 'sqDrop'], 1.2)),
    N('つぎの子', '順番待ちの吸う量 ×1.2', skillMul(['sqNext'], 1.2))
  ],
  whiteSucc: [
    N('白い隙', '清めが当たると、3 割の確率で吸われやすくなる（2 ターン）', onHit(['wsPure'], 'weakExposed', 2, 0.3)),
    N('洗い流し', '洗い流しの吸う量 ×1.2', skillMul(['wsWash'], 1.2))
  ],
  bellGirl: [
    N('鈴の拍子', '鈴・拍子の吸う量 ×1.2', skillMul(['bgJingle', 'bgBeat'], 1.2))
  ],
  crowdOnee: [
    N('満員の押し', '押しくら・締めつけの吸う量 ×1.2', skillMul(['coPack', 'coSqueeze'], 1.2)),
    N('人の波', '追いこみが当たると、3 割の確率で骨抜きになる（1 ターン）', onHit(['coHerd'], 'limp', 1, 0.3))
  ],
  copyImp: [
    N('写し鏡', '写し・手の技の吸う量 ×1.15', skillMul(['ciMirror', 'ciHands'], 1.15))
  ],
  prefect: [
    N('早い停学', '停学になる違反 -1', cfgAdd('kit.suspendAt', -1, { min: 3 }))
  ],
  clawFiend: [
    N('足裏の献上', '足裏で削る我慢 +2%', cfgAdd('kit.soleMp', 0.02, { max: 0.08 })),
    N('太る玉座', '献上 1 つごとの最大 HP +1%', cfgAdd('kit.tributeHp', 0.01, { max: 0.06 }))
  ],
  collarImp: [
    N('しつけの首輪', 'しつけ・お散歩の吸う量 ×1.2', skillMul(['ckTrain', 'ckWalk'], 1.2))
  ],
  rainOnee: [
    N('乾かない服', '傘から出たあとの濡れが 2 ターン長い', cfgAdd('kit.wetTurns', 2, { max: 8 })),
    N('冷たい雨', '濡れの濃さ +6', cfgAdd('kit.wetDensity', 6, { max: 40 })),
    N('相合い傘', '雨宿り・相合い傘の吸う量 ×1.2', skillMul(['roStay', 'roShare'], 1.2))
  ],
  pirate: [
    N('早業の略奪', '略奪・身体検査の吸う量 ×1.2', skillMul(['piLoot', 'piFrisk'], 1.2))
  ],
  seniorWitch: [
    N('実演と実習', '実演・実習の吸う量 ×1.2', skillMul(['swDemo', 'swLab'], 1.2)),
    N('講義の弱点', '講義が当たると、4 割の確率で吸われやすくなる（2 ターン）', onHit(['swLecture'], 'weakExposed', 2, 0.4))
  ],
  bully: [
    N('あだ名と蹴り', 'あだ名・蹴りの吸う量 ×1.2', skillMul(['byNick', 'byKick'], 1.2))
  ],
  peachHorn: [
    N('甘やかしの腕', '抱っこ・運びの吸う量 ×1.2', skillMul(['phHold', 'phCarry'], 1.2)),
    N('ふかふかの霧', 'もう一つの技が当たると、3 割の確率で夢の霧に包まれる（1 ターン）', onHit(['phAlt'], 'dreamFog', 1, 0.3))
  ],
  violetHorn: [
    N('吸い上げの指', '吸い上げ・搾り・指先の吸う量 ×1.2', skillMul(['vhSiphon', 'vhWring', 'vhFinger'], 1.2)),
    N('紫のまなざし', 'まなざしが当たると、4 割の確率で脱力する（1 ターン）', onHit(['vhGaze'], 'handLed', 1, 0.4))
  ],
  pinkSaint: [
    N('早い帳簿', '帳簿の影を呼ぶのが早い（HP の割合 +10%）', cfgAdd('kit.phase.0', 0.1, { max: 0.9 })),
    N('早い礼拝堂', '礼拝堂をひらくのが早い（HP の割合 +10%）', cfgAdd('kit.phase.1', 0.1, { max: 0.6 })),
    N('懺悔の祈り', '償い・懺悔の吸う量 ×1.2', skillMul(['psPenance', 'psConfess'], 1.2))
  ]
};
