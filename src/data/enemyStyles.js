// File: src/data/enemyStyles.js
// 敵の「戦い方」：種族ごとの動き方と、技の選び方のくせ。似たり寄ったりにならないように、子ごとに 1 つ。
//   数値は balance.js の enemyStyle（動き・重み・打たれ強さ）。ここは名前・説明と、種族の割り当て。
//   動きは dungeon/exploration.js の actEnemy、技の選び方は battle/combatEnemy.js の enemyActions、打たれ強さは combatElite.js の damageTakenMul。
export const ENEMY_STYLES = {
  rush: { name: 'せっかち', icon: '»', desc: '離れていても、2 歩で駆け寄ってくる。殴る・捕まえるが多い。そのぶん打たれ弱い' },
  keep: { name: '間合い取り', icon: '◎', desc: '隣に寄られると下がって、離れたところから技を撃ってくる' },
  ambush: { name: '待ち伏せ', icon: '…', desc: '近くに来るまでじっとしている。踏み込むと一気に飛びつき、捕まえにくる' },
  cling: { name: 'べったり', icon: '♡', desc: '一度気づくと、遠くからでもついてくる。捕まえるのが大好き' },
  tease: { name: '気まぐれ', icon: '～', desc: 'ふらふらして、様子見と見せつけが多い。気が向くと技を多く使う' },
  tank: { name: 'どっしり', icon: '■', desc: 'とても打たれ強いが、足が遅い（ときどき歩くのを休む）。殴ってくる' },
  caster: { name: '術師', icon: '✦', desc: '技を多く使い、捕まえるのは少なめ。少し打たれ強い' },
  pack: { name: '群れたがり', icon: '∴', desc: '仲間のそばへ寄ってから来る。仲間が隣にいると打たれ強い' },
  stalker: { name: '背後取り', icon: '↺', desc: '近づくと、背中側へ回り込もうとする（背後からの技は強い）' },
  shy: { name: '恥ずかしがり', icon: '･･', desc: '弱ると距離をとって、遠くから技を使う' },
  tempter: { name: '誘い上手', icon: '♪', desc: '誘いの技と見せつけを、しつこく使ってくる' }
};

export const STYLE_OF = {
  kitten: 'tempter', blackRibbon: 'keep', pinkFox: 'rush', thiefGirl: 'stalker', mikuGirl: 'cling', pleadingBunny: 'ambush',
  angelGirl: 'caster', blondeBunny: 'tank', blueHairGal: 'rush', darkSister: 'caster', dreamLady: 'keep', kissHunter: 'stalker',
  littleDevilLady: 'tempter', pamperingLady: 'cling', powerBunny: 'tank', silverFoxMaid: 'ambush', velvetBunny: 'rush',
  whisperDevil: 'stalker', demonicChinaGirl: 'ambush', sakuraEnchantress: 'tease', tricksterDevil: 'ambush', blondeMaid: 'pack',
  sweetBunny: 'cling', yandereGirl: 'cling', littleDevilMaid: 'tempter', jiangshiGirl: 'rush', silverDevil: 'tempter',
  expressionlessSuccubus: 'tank', sweetCatMaid: 'cling', demonicLady: 'caster', mischievousDevil: 'stalker', shyIdol: 'shy',
  corruptionLady: 'tempter', pinkSuccubus: 'cling', curvyLittleDevil: 'tease', bluePrincess: 'tank', blackSister: 'caster',
  silverBunny: 'stalker', assertiveMaid: 'pack', amaamaOtete: 'stalker', muniMuni: 'cling', cosplayer: 'caster',
  chapatsuJD: 'tank', majo: 'keep', odoriko: 'tease', teisatu: 'rush', tia: 'pack', yellowHip: 'tank', silverBob: 'ambush',
  whipDemoness: 'tease', fangTwintail: 'rush', mercenary: 'ambush', backlessBeauty: 'tease', succubusNun: 'caster',
  heartEyeDevil: 'tank', nurse: 'tempter', latexGal: 'tease', bedroomDevil: 'shy', roseMaid: 'pack', angelSister: 'pack',
  indigoIdol: 'keep', pinkCat: 'rush',
  // 強敵・第5弾
  lilacNeko: 'cling', cautionHood: 'stalker', wetSilverLady: 'tempter', jitoTwintail: 'tank', tongueBunny: 'ambush', hornedEmpress: 'keep',
  fangPuppy: 'rush', heartHandBunny: 'tempter', crimsonDemonMaid: 'caster', ribbonMaid: 'pack', crimsonTwintail: 'caster', furWolf: 'ambush',
  beretDevil: 'tease', momoImp: 'tank', smirkSuccubus: 'stalker', shushCat: 'stalker', whisperTwins: 'stalker',
  // 強敵・第6弾
  shackleAne: 'keep', leashImo: 'stalker', peachHorn: 'cling', violetHorn: 'cling', tasteAo: 'stalker', tasteKii: 'rush', streamerGal: 'keep', kunoichi: 'ambush', casinoBunny: 'tank', whimCat: 'tease', secretaryBunny: 'caster', maskDJ: 'caster', bunChina: 'tempter', foxMiko: 'caster', clingyDevil: 'cling', poleBunny: 'tease', sheerFairy: 'keep', fallenTutor: 'caster', maskedNun: 'caster', barBunny: 'tank', nappingMaid: 'tempter', headMaid: 'keep'
};

/** その子の戦い方の id（割り当ての無い子は null） */
export const styleIdOf = (speciesId) => STYLE_OF[speciesId] ?? null;
/** その子の戦い方（名前・説明） */
export const styleOf = (speciesId) => {
  const id = styleIdOf(speciesId);
  return id ? { id, ...ENEMY_STYLES[id] } : null;
};
